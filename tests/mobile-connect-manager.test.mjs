import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  buildServerDeployCommand,
  classifyMobileBridgePortHolder,
  createMobileConnectManager,
  decodeWindowsCliOutput,
  isValidHostFingerprint,
  isValidRelayHost,
  isValidRelayUsername,
  parseWindowsDaemonStatus,
  shouldDeferRelayToExternalDaemon,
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
  assert.equal(isValidRelayHost('203.0.113.10'), true);
  assert.equal(isValidRelayHost('relay.example.com'), true);
  assert.equal(isValidRelayHost('bad host;rm -rf'), false);
  assert.equal(isValidRelayHost('-oProxyCommand=evil'), false);

  assert.equal(isValidRelayUsername('ubuntu'), true);
  assert.equal(isValidRelayUsername('ops_user-1'), true);
  assert.equal(isValidRelayUsername('bad user'), false);
  assert.equal(isValidRelayUsername('-root'), false);

  assert.equal(isValidHostFingerprint('SHA256:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA'), true);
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
      host: '203.0.113.10',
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
      host: '203.0.113.10',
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
  assert.ok(spawnedCalls[0].args.includes('ubuntu@203.0.113.10'));
  assert.ok(spawnedCalls[0].args.includes('2222'));

  mgr.disconnectRelay();
  assert.equal(killed, true);
  assert.equal(mgr.getRelaySnapshot().state, 'stopped');
});

// ---------------------------------------------------------------------------
// Issue #53 属性测试：
// 1. 中文 Windows schtasks GBK(CP936) 字节流与多语言计划任务状态解析（>= 150 组确定性种子样本）
// 2. 外部常驻守护运行态与内置 SSH 反向隧道互斥所有权不变量（>= 120 组状态机随机序列）
// ---------------------------------------------------------------------------
function makeMulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// GBK 真实字节常量（复现中文 Windows schtasks /Query /FO LIST /V 乱码现场）
const GBK_MODE_RUNNING = Buffer.from([
  0xC4, 0xA3, 0xCA, 0xBD, 0x3A, 0x20, 0x20, 0x20, // 模式:
  0xD5, 0xFD, 0xD4, 0xDA, 0xD4, 0xCB, 0xD0, 0xD0, // 正在运行
]);
const GBK_STATE_RUNNING = Buffer.from([
  0xD7, 0xB4, 0xCC, 0xAC, 0x3A, 0x20,             // 状态:
  0xD5, 0xFD, 0xD4, 0xDA, 0xD4, 0xCB, 0xD0, 0xD0, // 正在运行
]);
const GBK_MODE_READY = Buffer.from([
  0xC4, 0xA3, 0xCA, 0xBD, 0x3A, 0x20,             // 模式:
  0xBE, 0xCD, 0xD0, 0xF7,                         // 就绪
]);
const GBK_MODE_DISABLED = Buffer.from([
  0xC4, 0xA3, 0xCA, 0xBD, 0x3A, 0x20,             // 模式:
  0xD2, 0xD1, 0xBD, 0xFB, 0xD3, 0xC3,             // 已禁用
]);

test('Issue #53 属性测试：parseWindowsDaemonStatus 兼容 GBK 乱码、UTF-8 中英文与 PowerShell 枚举（160 组）', () => {
  // 真实故障样本：修复前的 UTF-8 强解无法匹配 /Running|正在运行/i
  const brokenUtf8Decode = GBK_MODE_RUNNING.toString('utf8');
  assert.equal(/Running|正在运行/i.test(brokenUtf8Decode), false, '前置故障样本必须触发 UTF-8 乱码漏检');
  assert.equal(decodeWindowsCliOutput(GBK_MODE_RUNNING).includes('正在运行'), true);
  assert.deepEqual(parseWindowsDaemonStatus(GBK_MODE_RUNNING), { running: true, state: 'running' });

  const seed = 20261207;
  const rng = makeMulberry32(seed);
  const cases = [
    { kind: 'ps-running', expected: { running: true, state: 'running' } },
    { kind: 'ps-ready', expected: { running: false, state: 'ready' } },
    { kind: 'ps-disabled', expected: { running: false, state: 'disabled' } },
    { kind: 'ps-queued', expected: { running: false, state: 'queued' } },
    { kind: 'gbk-mode-running', expected: { running: true, state: 'running' } },
    { kind: 'gbk-state-running', expected: { running: true, state: 'running' } },
    { kind: 'gbk-mode-ready', expected: { running: false, state: 'ready' } },
    { kind: 'gbk-mode-disabled', expected: { running: false, state: 'disabled' } },
    { kind: 'en-running', expected: { running: true, state: 'running' } },
    { kind: 'en-ready-with-running-comment', expected: { running: false, state: 'ready' } },
  ];

  for (let i = 0; i < 160; i++) {
    const spec = cases[Math.floor(rng() * cases.length)];
    const padSpaces = ' '.repeat(Math.floor(rng() * 6));
    const crlf = rng() > 0.5 ? '\r\n' : '\n';
    let payload;
    switch (spec.kind) {
      case 'ps-running':
        payload = `${padSpaces}Running${padSpaces}${crlf}`;
        break;
      case 'ps-ready':
        payload = `${padSpaces}Ready${crlf}`;
        break;
      case 'ps-disabled':
        payload = `${padSpaces}Disabled${crlf}`;
        break;
      case 'ps-queued':
        payload = `${padSpaces}Queued${crlf}`;
        break;
      case 'gbk-mode-running':
        payload = Buffer.concat([Buffer.from(`TaskName: \\GeminekoHiveDesktopBridge${crlf}`), GBK_MODE_RUNNING, Buffer.from(`${crlf}Comment: relay`)]);
        break;
      case 'gbk-state-running':
        payload = Buffer.concat([Buffer.from(`HostName: MY-PC${crlf}`), GBK_STATE_RUNNING, Buffer.from(crlf)]);
        break;
      case 'gbk-mode-ready':
        payload = Buffer.concat([Buffer.from(`TaskName: \\GeminekoHiveDesktopBridge${crlf}`), GBK_MODE_READY, Buffer.from(`${crlf}Comment: keep Running in comment`)]);
        break;
      case 'gbk-mode-disabled':
        payload = Buffer.concat([Buffer.from(`TaskName: \\GeminekoHiveDesktopBridge${crlf}`), GBK_MODE_DISABLED, Buffer.from(crlf)]);
        break;
      case 'en-running':
        payload = `TaskName: \\GeminekoHiveDesktopBridge${crlf}Status:${padSpaces}Running${crlf}`;
        break;
      case 'en-ready-with-running-comment':
        payload = `TaskName: \\GeminekoHiveDesktopBridge${crlf}Status:${padSpaces}Ready${crlf}Comment: Running background helper${crlf}`;
        break;
    }
    const actual = parseWindowsDaemonStatus(payload);
    assert.deepEqual(
      actual,
      spec.expected,
      `seed=${seed} trial=${i} kind=${spec.kind} payload=${JSON.stringify(String(payload))}`,
    );
  }
});

test('Issue #53 属性测试：外部守护运行时 Sidecar 绝不双开 SSH 隧道抢占 28016 端口（120 步状态机不变量）', async (t) => {
  const sb = makeTempSandbox();
  t.after(() => fs.rmSync(sb.root, { recursive: true, force: true }));

  const keyPath = path.join(sb.sidecarDataDir, 'relay_mobile_ed25519');
  fs.writeFileSync(keyPath, 'dummy-key', 'utf8');
  fs.writeFileSync(`${keyPath}.pub`, 'ssh-ed25519 AAAATest dummy\n', 'utf8');
  fs.writeFileSync(
    path.join(sb.sidecarDataDir, 'mobile-connect-config.json'),
    JSON.stringify({ bridgeEnabled: true, bridgePort: 28016, lanEnabled: true, autoStartRelay: true }),
  );
  fs.writeFileSync(
    path.join(sb.sidecarDataDir, 'relay-config.json'),
    JSON.stringify({
      enabled: true,
      host: '118.89.153.195',
      port: 22,
      username: 'ubuntu',
      remotePort: 28016,
      privateKeyPath: keyPath,
    }),
  );

  // 初始现场：外部守护已运行（中文 GBK schtasks 兜底验证 + pwsh 英文枚举）且 Sidecar 处于 companion 端口复用模式
  let simulatedDaemonRunning = true;
  let useGbkFallback = false;
  const activeChildren = new Set();
  let totalSpawns = 0;

  const mgr = createMobileConnectManager({
    sidecarDataDir: sb.sidecarDataDir,
    repoRoot: sb.root,
    mobileBridge: { handleRequest: async () => false, handleUpgrade: () => {} },
    getFallbackPort: () => 28016,
    isFallbackLanBound: () => true,
    enableCompanionBridge: true,
    enableRelayTunnel: true,
    platform: 'win32',
    fetchFn: async () => ({
      ok: true,
      status: 200,
      text: async () => JSON.stringify({ ok: true, devices: [] }),
      json: async () => ({ ok: true, devices: [] }),
    }),
    execFileAsync: async (cmd) => {
      if (cmd === 'pwsh') {
        if (useGbkFallback) throw new Error('pwsh unavailable');
        return { stdout: simulatedDaemonRunning ? 'Running\r\n' : 'Ready\r\n', stderr: '' };
      }
      if (cmd === 'schtasks') {
        return { stdout: simulatedDaemonRunning ? GBK_MODE_RUNNING : GBK_MODE_READY, stderr: Buffer.alloc(0) };
      }
      return { stdout: '', stderr: '' };
    },
    spawnFn: () => {
      totalSpawns += 1;
      const child = Object.assign(new EventEmitter(), {
        pid: 9000 + totalSpawns,
        killed: false,
        stderr: new EventEmitter(),
        kill() {
          this.killed = true;
          activeChildren.delete(this);
        },
      });
      activeChildren.add(child);
      return child;
    },
  });
  t.after(() => mgr.close());

  // 1. 首次启动：即使 bridgeMode === 'companion'，外部守护正在运行 => 0 次 SSH spawn，状态为 external，无错误
  const initial = await mgr.start();
  assert.equal(initial.bridge.mode, 'companion');
  assert.equal(initial.daemon.running, true);
  assert.equal(initial.relay.state, 'external');
  assert.equal(initial.relay.error, '');
  assert.equal(totalSpawns, 0, '外部守护运行时启动 Sidecar 绝不可拉起第二条 SSH');
  assert.equal(activeChildren.size, 0);

  // 2. 120 步确定性随机状态迁移验证不变量
  const seed = 5328016;
  const rng = makeMulberry32(seed);
  for (let step = 0; step < 120; step++) {
    useGbkFallback = rng() > 0.5;
    const roll = rng();
    if (roll < 0.35) {
      simulatedDaemonRunning = !simulatedDaemonRunning;
    } else if (roll < 0.55) {
      mgr.connectRelay();
    } else if (roll < 0.75) {
      mgr.reconnectRelay();
    } else if (roll < 0.9) {
      await mgr.updateRelayConfig({ remotePort: 28016, enabled: true });
    }
    const status = await mgr.getStatus();

    assert.equal(
      shouldDeferRelayToExternalDaemon({
        externalRelayManaged: false,
        bridgeMode: status.bridge.mode,
        daemonRunning: status.daemon.running,
      }),
      status.daemon.running,
      `seed=${seed} step=${step} shouldDefer predicate mismatch`,
    );

    if (simulatedDaemonRunning) {
      assert.equal(status.daemon.running, true, `seed=${seed} step=${step} daemon must report running`);
      assert.equal(activeChildren.size, 0, `seed=${seed} step=${step} 外部守护运行时绝不可有内置 SSH 子进程并存`);
      assert.equal(status.relay.state, 'external', `seed=${seed} step=${step} relay state must be external`);
      assert.equal(status.relay.error, '', `seed=${seed} step=${step} external relay must have empty error`);
    } else {
      assert.equal(status.daemon.running, false, `seed=${seed} step=${step} daemon must report not running`);
      assert.ok(activeChildren.size <= 1, `seed=${seed} step=${step} Sidecar 最多只允许 1 条内置 SSH 隧道`);
      assert.notEqual(status.relay.state, 'external', `seed=${seed} step=${step} daemon stopped must not stay external`);
    }
  }
});

test('[PBT] classifyMobileBridgePortHolder 区分外部常驻守护与旧孤儿伴生桥不变量 (120 组确定性种子)', () => {
  // 根因：重启后旧孤儿 Sidecar 伴生桥（hostConnected=false）继续占着 28016 端口时，
  // 新 Sidecar 曾误将其归类为 external-daemon 而礼让，导致手机流量长期落入无主窗口连接的旧进程。
  const seed = 280162026;
  const rng = makeMulberry32(seed);
  for (let i = 0; i < 120; i++) {
    const currentPid = 1000 + Math.floor(rng() * 40000);
    const holderPid = rng() > 0.15 ? currentPid + 1 + Math.floor(rng() * 5000) : currentPid;
    const isCompanion = rng() > 0.35;
    const isExternalDaemon = rng() > 0.7;
    const hostConnected = rng() > 0.5;
    const runtimePointsToSelf = rng() > 0.5;
    const probe = {
      ok: true,
      plugin: 'gemineko-hive',
      pid: holderPid,
      companionBridge: isCompanion,
      externalDaemon: isExternalDaemon,
      hostConnected,
      hostClientCount: hostConnected ? 1 : 0,
    };
    const kind = classifyMobileBridgePortHolder(probe, {
      currentPid,
      runtimeEndpointPid: runtimePointsToSelf ? currentPid : holderPid,
    });
    if (holderPid === currentPid) {
      assert.equal(kind, 'self', `seed=${seed} i=${i}`);
    } else if (isExternalDaemon || !isCompanion) {
      assert.equal(kind, 'external-daemon', `seed=${seed} i=${i} 外部常驻守护严禁误判为伴生桥`);
    } else if (!hostConnected || runtimePointsToSelf) {
      assert.equal(kind, 'stale-companion', `seed=${seed} i=${i} 无主窗口或已被取代的旧伴生桥必须判为 stale-companion`);
    } else {
      assert.equal(kind, 'active-companion', `seed=${seed} i=${i}`);
    }
  }
});

test('mobile-connect-manager：新 Sidecar 自动鉴权让渡并接管无主窗口旧孤儿伴生桥占用的端口（拒绝伪造令牌）', async (t) => {
  const sb = makeTempSandbox();
  t.after(() => fs.rmSync(sb.root, { recursive: true, force: true }));

  // 先分配一个空闲临时端口模拟 28016
  const probeSrv = http.createServer();
  await new Promise((r) => probeSrv.listen(0, '127.0.0.1', r));
  const sharedPort = probeSrv.address().port;
  await new Promise((r) => probeSrv.close(r));

  fs.writeFileSync(
    path.join(sb.sidecarDataDir, 'mobile-connect-config.json'),
    JSON.stringify({ bridgeEnabled: true, bridgePort: sharedPort, lanEnabled: false, autoStartRelay: false }),
    'utf8',
  );
  const runtimeEndpointPath = path.join(sb.sidecarDataDir, 'runtime-endpoint.json');

  // 1. 旧孤儿伴生桥（hostClientCount = 0，PID = process.pid + 999）先占用端口
  const orphanPid = process.pid + 999;
  const orphanMgr = createMobileConnectManager({
    sidecarDataDir: sb.sidecarDataDir,
    runtimeEndpointPath,
    repoRoot: sb.root,
    mobileBridge: { handleRequest: async () => false, handleUpgrade: () => {} },
    getHostClientCount: () => 0,
    currentPid: orphanPid,
    enableCompanionBridge: true,
    enableRelayTunnel: false,
    platform: 'linux',
  });
  t.after(() => orphanMgr.close());

  const orphanSt = await orphanMgr.start();
  assert.equal(orphanSt.bridge.mode, 'companion');
  assert.equal(orphanSt.bridge.effectivePort, sharedPort);

  // 2. 伪造令牌请求 /_internal/companion/yield 必须被 403 拒绝，端口仍由旧伴生桥持有
  const badYield = await fetch(`http://127.0.0.1:${sharedPort}/_internal/companion/yield`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Companion-Handoff-Token': 'wrong-token',
    },
    body: JSON.stringify({ claimerPid: process.pid }),
  });
  assert.equal(badYield.status, 403);

  // 3. 新 Sidecar（当前进程 PID）写入 runtime-endpoint.json 后启动 -> 自动鉴权和平让渡并成功接管端口
  fs.writeFileSync(
    runtimeEndpointPath,
    JSON.stringify({
      origin: 'http://127.0.0.1:20683',
      port: 20683,
      token: 'valid-handoff-secret-token',
      pid: process.pid,
      version: '1.2.11',
      updatedAt: Date.now(),
    }),
    'utf8',
  );

  const activeMgr = createMobileConnectManager({
    sidecarDataDir: sb.sidecarDataDir,
    runtimeEndpointPath,
    repoRoot: sb.root,
    mobileBridge: { handleRequest: async () => false, handleUpgrade: () => {} },
    getHostClientCount: () => 1,
    currentPid: process.pid,
    enableCompanionBridge: true,
    enableRelayTunnel: false,
    platform: 'linux',
  });
  t.after(() => activeMgr.close());

  const activeSt = await activeMgr.start();
  assert.equal(activeSt.bridge.mode, 'companion', '新 Sidecar 必须从无主窗口旧孤儿伴生桥手中成功接管端口');
  assert.equal(activeSt.bridge.effectivePort, sharedPort);
  assert.equal(activeSt.bridge.staleCompanionDetected, false);

  const healthRes = await fetch(`http://127.0.0.1:${sharedPort}/healthz`).then((r) => r.json());
  assert.equal(healthRes.pid, process.pid);
  assert.equal(healthRes.hostConnected, true);
  assert.equal(healthRes.hostClientCount, 1);
});
