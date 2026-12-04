import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  buildServerDeployCommand,
  createMobileConnectManager,
  isValidHostFingerprint,
  isValidRelayHost,
  isValidRelayUsername,
} from '../src/sidecar/mobile-connect-manager.mjs';
import { createHiveSidecarServer } from '../src/sidecar/server.mjs';

function makeTempSandbox() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'gemineko-mobile-connect-test-'));
  const assetsDir = path.join(root, 'assets');
  const voicePackDir = path.join(root, 'voice-pack');
  fs.mkdirSync(path.join(assetsDir, 'sprites', 'heroic'), { recursive: true });
  fs.mkdirSync(path.join(assetsDir, 'triviews'), { recursive: true });
  fs.mkdirSync(path.join(assetsDir, 'audio', 'voices', 'neon'), { recursive: true });
  fs.mkdirSync(path.join(assetsDir, 'audio', 'headpat'), { recursive: true });
  fs.mkdirSync(voicePackDir, { recursive: true });
  fs.writeFileSync(path.join(assetsDir, 'sprites', 'heroic', 'neon-idle.png'), Buffer.alloc(32));
  const sidecarDataDir = path.join(root, 'sidecar_data');
  fs.mkdirSync(sidecarDataDir, { recursive: true });
  return { root, assetsDir, voicePackDir, sidecarDataDir };
}

test('校验函数与服务器一键部署命令防注入与最小权限拼接', () => {
  assert.equal(isValidRelayHost('118.89.153.195'), true);
  assert.equal(isValidRelayHost('relay.example.com'), true);
  assert.equal(isValidRelayHost('bad host;rm -rf'), false);
  assert.equal(isValidRelayHost('-oProxyCommand=evil'), false);

  assert.equal(isValidRelayUsername('ubuntu'), true);
  assert.equal(isValidRelayUsername('ops_user-1'), true);
  assert.equal(isValidRelayUsername('bad user'), false);
  assert.equal(isValidRelayUsername('-root'), false);

  assert.equal(isValidHostFingerprint('SHA256:VR7U/sTRpQRDwDhqQm442c9WkCiZkJE08xjCyITFolc'), true);
  assert.equal(isValidHostFingerprint(''), true);
  assert.equal(isValidHostFingerprint('MD5:bad'), false);

  const cmd = buildServerDeployCommand({
    publicKey: 'ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAITestKey gemineko-mobile-relay\n',
    remotePort: 28016,
  });
  assert.match(cmd, /restrict,port-forwarding,permitopen="127\.0\.0\.1:28016"/);
  assert.match(cmd, /ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAITestKey/);
  assert.match(cmd, />> ~\/\.ssh\/authorized_keys/);
  assert.equal(cmd.includes('\n'), false);
});

test('mobile-connect-manager：持久化配置、伴生固定端口桥接与私钥脱敏', async (t) => {
  const sb = makeTempSandbox();
  t.after(() => fs.rmSync(sb.root, { recursive: true, force: true }));

  // 预先占用一个随机端口探知可用空闲端口，随后释放交给伴生桥接绑定
  const probeSrv = http.createServer();
  await new Promise((r) => probeSrv.listen(0, '127.0.0.1', r));
  const freePort = probeSrv.address().port;
  await new Promise((r) => probeSrv.close(r));

  const srv = await createHiveSidecarServer({
    port: 0,
    assetsDir: sb.assetsDir,
    voicePackDir: sb.voicePackDir,
    runtimeEndpointPath: path.join(sb.root, 'runtime-endpoint.json'),
    themeConfigPath: path.join(sb.root, 'theme-config.json'),
    mobileStorePath: path.join(sb.sidecarDataDir, 'mobile-bridge-state.json'),
    autoHealNativePatch: false,
    disableNetwork: true,
    waitMobileConnectStart: true,
    mobileBridgeOptions: {
      getNetworkInterfaces: () => ({
        eth0: [{ family: 'IPv4', internal: false, address: '192.168.50.88' }],
      }),
    },
    mobileConnectOptions: {
      sidecarDataDir: sb.sidecarDataDir,
      enableCompanionBridge: true,
      enableRelayTunnel: false,
      platform: 'linux',
      getNetworkInterfaces: () => ({
        eth0: [{ family: 'IPv4', internal: false, address: '192.168.50.88' }],
      }),
    },
  });
  t.after(() => srv.close());

  // 默认测试中未配置端口时先改到动态 freePort，验证伴生监听器真正启动
  const authHdr = { 'x-sidecar-token': srv.sideToken, 'Content-Type': 'application/json' };

  // 未带 token 拦截
  const unauthRes = await srv.inject({ method: 'GET', url: '/api/mobile-connect/status' });
  assert.equal(unauthRes.statusCode, 403);

  const cfgRes = await srv.inject({
    method: 'POST',
    url: '/api/mobile-connect/bridge/config',
    headers: authHdr,
    body: JSON.stringify({ bridgeEnabled: true, bridgePort: freePort, lanEnabled: true }),
  });
  assert.equal(cfgRes.statusCode, 200);
  const cfgJson = cfgRes.json();
  assert.equal(cfgJson.ok, true);
  assert.equal(cfgJson.bridge.mode, 'companion');
  assert.equal(cfgJson.bridge.effectivePort, freePort);
  assert.ok(cfgJson.bridge.lanUrls.includes(`http://192.168.50.88:${freePort}`));

  // 直接请求伴生端口 /healthz 验证端口确已监听
  const hzRes = await fetch(`http://127.0.0.1:${freePort}/healthz`);
  assert.equal(hzRes.status, 200);
  const hzJson = await hzRes.json();
  assert.equal(hzJson.plugin, 'gemineko-hive');
  assert.equal(hzJson.companionBridge, true);

  // 通过 /api/mobile-connect/pair/start 生成配对码，验证返回的 lanUrls 指向伴生固定端口 freePort
  const pairRes = await srv.inject({
    method: 'POST',
    url: '/api/mobile-connect/pair/start',
    headers: authHdr,
    body: '{}',
  });
  assert.equal(pairRes.statusCode, 200);
  const pairJson = pairRes.json();
  assert.equal(pairJson.ok, true);
  assert.match(pairJson.code, /^\d{6}$/);
  assert.ok(pairJson.lanUrls.includes(`http://192.168.50.88:${freePort}`));
  assert.ok(pairJson.pairUri.includes(`port=${freePort}`));

  // 生成中继密钥并保存中继配置，确认返回绝不含 privateKeyPem
  const keyPath = path.join(sb.sidecarDataDir, 'relay_mobile_ed25519');
  fs.writeFileSync(keyPath, 'PRIVATE-KEY-SECRET-DO-NOT-LEAK', 'utf8');
  fs.writeFileSync(`${keyPath}.pub`, 'ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIMockKey test\n', 'utf8');

  const relayRes = await srv.inject({
    method: 'POST',
    url: '/api/mobile-connect/relay/config',
    headers: authHdr,
    body: JSON.stringify({
      enabled: true,
      host: '118.89.153.195',
      port: 22,
      username: 'ubuntu',
      remotePort: 28016,
      hostFingerprint: 'SHA256:MockFingerprint123456',
    }),
  });
  assert.equal(relayRes.statusCode, 200);
  const relayBodyText = relayRes.text;
  assert.equal(relayBodyText.includes('PRIVATE-KEY-SECRET-DO-NOT-LEAK'), false);
  const relayJson = relayRes.json();
  assert.equal(relayJson.relay.hasPrivateKey, true);
  assert.match(relayJson.relay.deployCommand, /restrict,port-forwarding,permitopen="127\.0\.0\.1:28016"/);
});

test('mobile-connect-manager：识别外部守护进程 external-daemon 并透传配对请求', async (t) => {
  const sb = makeTempSandbox();
  t.after(() => fs.rmSync(sb.root, { recursive: true, force: true }));

  // 模拟一个已存在的外部常驻守护（/healthz + /api/mobile/pair/devices + /api/mobile/pair/start）
  const extSrv = http.createServer((req, res) => {
    if (req.url === '/healthz') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true, plugin: 'gemineko-hive', sidecar: 'hive_board' }));
      return;
    }
    if (req.url === '/api/mobile/pair/devices') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true, devices: [{ deviceId: 'dev-ext-1', deviceName: 'Xiaomi 15', role: 'admin' }] }));
      return;
    }
    if (req.method === 'POST' && req.url === '/api/mobile/pair/start') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true, code: '654321', pairUri: 'gemineko-bridge://pair?code=654321' }));
      return;
    }
    res.writeHead(404);
    res.end();
  });
  await new Promise((r) => extSrv.listen(0, '127.0.0.1', r));
  const extPort = extSrv.address().port;
  t.after(() => new Promise((r) => extSrv.close(r)));

  fs.writeFileSync(
    path.join(sb.sidecarDataDir, 'mobile-connect-config.json'),
    JSON.stringify({ bridgeEnabled: true, bridgePort: extPort, lanEnabled: true, autoStartRelay: true }),
  );

  const mgr = createMobileConnectManager({
    sidecarDataDir: sb.sidecarDataDir,
    repoRoot: sb.root,
    mobileBridge: { handleRequest: async () => false, handleUpgrade: () => {} },
    enableCompanionBridge: true,
    enableRelayTunnel: false,
    platform: 'linux',
  });
  t.after(() => mgr.close());

  const status = await mgr.start();
  assert.equal(status.bridge.mode, 'external-daemon');
  assert.equal(status.bridge.active, true);
  assert.equal(status.bridge.effectivePort, extPort);
  assert.equal(status.devices.length, 1);
  assert.equal(status.devices[0].deviceId, 'dev-ext-1');

  const pairProxy = await mgr.proxyLocalMobileRequest('POST', '/api/mobile/pair/start', {});
  assert.equal(pairProxy.status, 200);
  assert.equal(pairProxy.json.code, '654321');
});

test('mobile-connect-manager：内置 SSH 反向隧道参数构造（shell: false）与断开控制', async (t) => {
  const sb = makeTempSandbox();
  t.after(() => fs.rmSync(sb.root, { recursive: true, force: true }));

  const keyPath = path.join(sb.sidecarDataDir, 'relay_mobile_ed25519');
  fs.writeFileSync(keyPath, 'dummy-key', 'utf8');
  fs.writeFileSync(`${keyPath}.pub`, 'ssh-ed25519 AAAATest dummy\n', 'utf8');

  const spawnedCalls = [];
  let killed = false;
  const fakeChild = Object.assign(new EventEmitter(), {
    pid: 4242,
    killed: false,
    stderr: new EventEmitter(),
    kill() {
      killed = true;
      this.killed = true;
    },
  });

  fs.writeFileSync(
    path.join(sb.sidecarDataDir, 'mobile-connect-config.json'),
    JSON.stringify({ bridgeEnabled: true, bridgePort: 28016, lanEnabled: true, autoStartRelay: true }),
  );
  fs.writeFileSync(
    path.join(sb.sidecarDataDir, 'relay-config.json'),
    JSON.stringify({
      enabled: true,
      host: '118.89.153.195',
      port: 2222,
      username: 'ubuntu',
      remotePort: 28016,
      privateKeyPath: keyPath,
    }),
  );

  const mgr = createMobileConnectManager({
    sidecarDataDir: sb.sidecarDataDir,
    repoRoot: sb.root,
    mobileBridge: { handleRequest: async () => false, handleUpgrade: () => {} },
    getFallbackPort: () => 28016,
    isFallbackLanBound: () => true,
    enableCompanionBridge: true,
    enableRelayTunnel: true,
    platform: 'linux',
    spawnFn: (cmd, args, opts) => {
      spawnedCalls.push({ cmd, args, opts });
      return fakeChild;
    },
  });
  t.after(() => mgr.close());

  await mgr.start();
  assert.equal(spawnedCalls.length, 1);
  assert.equal(spawnedCalls[0].cmd, 'ssh');
  assert.equal(spawnedCalls[0].opts.shell, false);
  assert.ok(spawnedCalls[0].args.includes('127.0.0.1:28016:127.0.0.1:28016'));
  assert.ok(spawnedCalls[0].args.includes('ubuntu@118.89.153.195'));
  assert.ok(spawnedCalls[0].args.includes('2222'));

  mgr.disconnectRelay();
  assert.equal(killed, true);
  assert.equal(mgr.getRelaySnapshot().state, 'stopped');
});
