import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  GLOBAL_RULES_MAX_BYTES,
  compareSemver,
  parseAppUpdateFeedUrl,
  parseElectronUpdateYaml,
} from '../src/sidecar/desktop-control.mjs';
import { createHiveSidecarServer } from '../src/sidecar/server.mjs';

function makeControlSandbox() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'gemineko-desktop-ctl-test-'));
  const assetsDir = path.join(root, 'assets');
  const voicePackDir = path.join(root, 'voice-pack');
  fs.mkdirSync(path.join(assetsDir, 'sprites', 'heroic'), { recursive: true });
  fs.mkdirSync(path.join(assetsDir, 'triviews'), { recursive: true });
  fs.mkdirSync(path.join(assetsDir, 'audio', 'voices', 'neon'), { recursive: true });
  fs.mkdirSync(path.join(assetsDir, 'audio', 'headpat'), { recursive: true });
  fs.mkdirSync(voicePackDir, { recursive: true });
  fs.writeFileSync(path.join(assetsDir, 'sprites', 'heroic', 'neon-idle.png'), Buffer.alloc(64));

  const homeDir = path.join(root, 'home');
  const sidecarDataDir = path.join(homeDir, '.gemini', 'antigravity', 'sidecar_data', 'gemineko-hive');
  const antigravityDir = path.join(root, 'Programs', 'antigravity');
  const updaterCacheDir = path.join(root, 'antigravity-updater');
  fs.mkdirSync(sidecarDataDir, { recursive: true });
  fs.mkdirSync(path.join(antigravityDir, 'resources'), { recursive: true });
  fs.mkdirSync(updaterCacheDir, { recursive: true });

  const keyPath = path.join(sidecarDataDir, 'relay_mobile_ed25519');
  fs.writeFileSync(keyPath, '-----BEGIN OPENSSH PRIVATE KEY-----\ntest-relay-key\n-----END OPENSSH PRIVATE KEY-----\n');
  fs.writeFileSync(
    path.join(sidecarDataDir, 'relay-config.json'),
    JSON.stringify({
      enabled: true,
      host: '118.89.153.195',
      port: 22,
      username: 'ubuntu',
      remotePort: 28016,
      hostFingerprint: 'SHA256:TestServerFp123456',
      privateKeyPath: keyPath,
    }),
  );

  const exePath = path.join(antigravityDir, 'Antigravity.exe');
  fs.writeFileSync(exePath, 'MZ-mock-binary');
  fs.writeFileSync(
    path.join(antigravityDir, 'resources', 'app-update.yml'),
    'provider: generic\nurl: https://updater.example.test/manifest/\nupdaterCacheDirName: antigravity-updater\n',
  );

  return {
    root,
    assetsDir,
    voicePackDir,
    homeDir,
    sidecarDataDir,
    antigravityDir,
    exePath,
    updaterCacheDir,
    rulesPath: path.join(homeDir, '.gemini', 'AGENTS.md'),
    themeConfigPath: path.join(root, 'theme-config.json'),
    themePacksDir: path.join(root, 'installed-themes'),
    widgetPacksDir: path.join(root, 'installed-widgets'),
    runtimeEndpointPath: path.join(root, 'runtime-endpoint.json'),
    storePath: path.join(root, 'mobile-bridge-state.json'),
    githubCachePath: path.join(root, 'github-cache.json'),
    spriteCacheDir: path.join(root, 'sprite-cache'),
    quotaSnapshotPath: path.join(root, 'quota-snapshot.json'),
    appDataDir: path.join(root, 'app-data'),
  };
}

async function pairDevice(srv, deviceId, deviceName) {
  const startRes = await srv.inject({ method: 'POST', url: '/api/mobile/pair/start' });
  assert.equal(startRes.statusCode, 200);
  const startData = startRes.json();

  const exRes = await srv.inject({
    method: 'POST',
    url: '/api/mobile/pair/exchange',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code: startData.code, deviceId, deviceName }),
  });
  assert.equal(exRes.statusCode, 200);
  return exRes.json();
}

test('pure semver and updater YAML manifest parsers handle official schema accurately', () => {
  assert.equal(compareSemver('2.38.0', '2.37.0'), 1);
  assert.equal(compareSemver('v2.37.0', '2.37.0'), 0);
  assert.equal(compareSemver('2.36.9', '2.37.0'), -1);

  assert.equal(
    parseAppUpdateFeedUrl('provider: generic\nurl: https://example.com/manifest/\n'),
    'https://example.com/manifest/',
  );

  const parsed = parseElectronUpdateYaml(
    [
      'version: 2.38.0',
      'files:',
      '  - url: https://storage.googleapis.com/antigravity-public/antigravity-hub/2.38.0/Antigravity-x64.exe',
      '    sha512: abc123==',
      '    size: 171682064',
      'path: Antigravity-x64.exe',
      'sha512: abc123==',
    ].join('\n'),
  );
  assert.equal(parsed.version, '2.38.0');
  assert.equal(parsed.sizeBytes, 171682064);
  assert.equal(parsed.sha512, 'abc123==');
  assert.equal(parsed.fileName, 'Antigravity-x64.exe');

  // 官方接口当已为最新版时仅精简返回 `version: x.y.z`
  const minimal = parseElectronUpdateYaml('version: 2.37.0\n');
  assert.equal(minimal.version, '2.37.0');
  assert.equal(minimal.url, '');
  assert.equal(minimal.sha512, '');
});

test('desktop-control enforces admin RBAC, AGENTS.md backup + 409/413 guards, relay config, launch and SHA-512 upgrade', async (t) => {
  const sb = makeControlSandbox();
  t.after(() => fs.rmSync(sb.root, { recursive: true, force: true }));

  let running = false;
  let currentVersion = '2.37.0';
  const installerPayload = Buffer.from('official-antigravity-2.38.0-installer');
  const expectedInstallerSha = createHash('sha512').update(installerPayload).digest('base64');
  let installerShouldFailHash = false;
  const spawnedCommands = [];

  const mockFetch = async (url, init = {}) => {
    const s = String(url);
    if (s.includes('latest-')) {
      const appVer = String(init?.headers?.['x-app-version'] || '');
      if (appVer === '2.38.0') {
        return new Response('version: 2.38.0\n', { status: 200 });
      }
      const yaml = [
        'version: 2.38.0',
        'files:',
        '  - url: https://updater.example.test/files/Antigravity-x64.exe',
        `    sha512: ${expectedInstallerSha}`,
        `    size: ${installerPayload.length}`,
        'path: Antigravity-x64.exe',
      ].join('\n');
      return new Response(yaml, { status: 200 });
    }
    if (s.includes('Antigravity-x64.exe')) {
      const data = installerShouldFailHash ? Buffer.from('corrupted-tampered-bytes') : installerPayload;
      return new Response(data, {
        status: 200,
        headers: { 'content-length': String(data.length) },
      });
    }
    return new Response('not found', { status: 404 });
  };

  const mockSpawn = (cmd, args) => {
    spawnedCommands.push({ cmd, args });
    const emitter = new EventEmitter();
    emitter.unref = () => {};
    if (args.includes('/S')) {
      currentVersion = '2.38.0';
      setTimeout(() => emitter.emit('exit', 0), 10);
    } else {
      running = true;
    }
    return emitter;
  };

  const srv = await createHiveSidecarServer({
    port: 0,
    enableCdp: false,
    disableNetwork: true,
    disableStaleCheck: true,
    autoHealNativePatch: false,
    autoWarmTelemetry: false,
    autoUpdateCheck: false,
    autoDownloadVoicePack: false,
    themeConfigPath: sb.themeConfigPath,
    themePacksDir: sb.themePacksDir,
    widgetPacksDir: sb.widgetPacksDir,
    runtimeEndpointPath: sb.runtimeEndpointPath,
    mobileStorePath: sb.storePath,
    githubCachePath: sb.githubCachePath,
    spriteCacheDir: sb.spriteCacheDir,
    quotaSnapshotPath: sb.quotaSnapshotPath,
    mobileAssetsDir: sb.assetsDir,
    voicePackDir: sb.voicePackDir,
    appDataDirs: [sb.appDataDir],
    fetchImpl: mockFetch,
    desktopControlOptions: {
      homeDir: sb.homeDir,
      sidecarDataDir: sb.sidecarDataDir,
      antigravityDir: sb.antigravityDir,
      antigravityExePath: sb.exePath,
      updaterCacheDir: sb.updaterCacheDir,
      platform: 'win32',
      arch: 'x64',
      readVersionFn: () => currentVersion,
      isRunningFn: async () => running,
      spawnFn: mockSpawn,
      fetchFn: mockFetch,
      disableNetwork: false,
      launchPollTimeoutMs: 500,
      launchPollIntervalMs: 25,
      awaitUpgradeCompletion: true,
    },
  });
  t.after(async () => {
    await srv.close();
  });

  // 1. 配对首台设备（默认 admin）与第二台设备（默认 member）
  const adminPair = await pairDevice(srv, 'phone-admin-01', 'REDMI K80 Ultra');
  assert.equal(adminPair.deviceRole, 'admin');
  assert.equal(adminPair.isAdmin, true);

  const memberPair = await pairDevice(srv, 'phone-member-02', 'Guest Phone');
  assert.equal(memberPair.deviceRole, 'member');
  assert.equal(memberPair.isAdmin, false);

  const adminHeaders = { Authorization: `Bearer ${adminPair.token}`, 'Content-Type': 'application/json' };
  const memberHeaders = { Authorization: `Bearer ${memberPair.token}`, 'Content-Type': 'application/json' };

  // 2. status 返回管理员标记、relayConfigured 与 antigravity 摘要
  const stAdminRes = await srv.inject({ method: 'GET', url: '/api/mobile/status', headers: adminHeaders });
  assert.equal(stAdminRes.statusCode, 200);
  const stAdmin = stAdminRes.json();
  assert.equal(stAdmin.isAdmin, true);
  assert.equal(stAdmin.relayConfigured, true);
  assert.equal(stAdmin.antigravity.version, '2.37.0');
  assert.equal(stAdmin.antigravity.running, false);

  // 3. member 设备只读可放行，任何写入/特权路由全部返回 403
  const readMemberRes = await srv.inject({ method: 'GET', url: '/api/mobile/desktop/rules', headers: memberHeaders });
  assert.equal(readMemberRes.statusCode, 200);
  const readMemberJson = readMemberRes.json();
  assert.equal(readMemberJson.exists, false);

  for (const [method, endpoint, body] of [
    ['PUT', '/api/mobile/desktop/rules', { content: '# rule' }],
    ['GET', '/api/mobile/relay/config', null],
    ['POST', '/api/mobile/desktop/antigravity/launch', null],
    ['GET', '/api/mobile/desktop/antigravity/update/check', null],
    ['POST', '/api/mobile/desktop/antigravity/update/apply', {}],
  ]) {
    const r = await srv.inject({
      method,
      url: endpoint,
      headers: memberHeaders,
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    assert.equal(r.statusCode, 403, `member should get 403 on ${method} ${endpoint}`);
  }

  // 4. AGENTS.md 首次创建、二次写入自动备份 .bak、乐观锁 409 与 256 KiB 超限 413
  const createRuleRes = await srv.inject({
    method: 'PUT',
    url: '/api/mobile/desktop/rules',
    headers: adminHeaders,
    body: JSON.stringify({ content: '# Global Rules v1\nUse Rust & Kotlin.\n' }),
  });
  assert.equal(createRuleRes.statusCode, 200);
  const v1 = createRuleRes.json();
  assert.equal(v1.backupCreated, false);
  assert.ok(v1.sha256);

  const conflictRes = await srv.inject({
    method: 'PUT',
    url: '/api/mobile/desktop/rules',
    headers: adminHeaders,
    body: JSON.stringify({ content: '# Bad overwrite', expectedSha256: 'deadbeef' }),
  });
  assert.equal(conflictRes.statusCode, 409);

  const updateRuleRes = await srv.inject({
    method: 'PUT',
    url: '/api/mobile/desktop/rules',
    headers: adminHeaders,
    body: JSON.stringify({ content: '# Global Rules v2\nUpdated!\n', expectedSha256: v1.sha256 }),
  });
  assert.equal(updateRuleRes.statusCode, 200);
  const v2 = updateRuleRes.json();
  assert.equal(v2.backupCreated, true);
  assert.equal(fs.readFileSync(`${sb.rulesPath}.bak`, 'utf8'), '# Global Rules v1\nUse Rust & Kotlin.\n');
  assert.equal(fs.readFileSync(sb.rulesPath, 'utf8'), '# Global Rules v2\nUpdated!\n');

  const bigRes = await srv.inject({
    method: 'PUT',
    url: '/api/mobile/desktop/rules',
    headers: adminHeaders,
    body: JSON.stringify({ content: 'a'.repeat(GLOBAL_RULES_MAX_BYTES + 100) }),
  });
  assert.equal(bigRes.statusCode, 413);

  // 5. relay/config 正确下发服务器隧道信息与私钥
  const relayRes = await srv.inject({ method: 'GET', url: '/api/mobile/relay/config', headers: adminHeaders });
  assert.equal(relayRes.statusCode, 200);
  const relayCfg = relayRes.json();
  assert.equal(relayCfg.configured, true);
  assert.equal(relayCfg.host, '118.89.153.195');
  assert.equal(relayCfg.remotePort, 28016);
  assert.ok(relayCfg.privateKeyPem.includes('OPENSSH PRIVATE KEY'));

  // 6. 管理员唤醒电脑端 Antigravity（首次拉起，第二次幂等 alreadyRunning）
  const launch1 = (
    await srv.inject({ method: 'POST', url: '/api/mobile/desktop/antigravity/launch', headers: adminHeaders })
  ).json();
  assert.equal(launch1.launched, true);
  assert.equal(launch1.running, true);
  assert.equal(launch1.alreadyRunning, false);

  const launch2 = (
    await srv.inject({ method: 'POST', url: '/api/mobile/desktop/antigravity/launch', headers: adminHeaders })
  ).json();
  assert.equal(launch2.launched, false);
  assert.equal(launch2.alreadyRunning, true);

  // 7. 检查更新 + 篡改包 SHA-512 阻断删文件 + 正常包完成升级
  const checkJson = (
    await srv.inject({ method: 'GET', url: '/api/mobile/desktop/antigravity/update/check', headers: adminHeaders })
  ).json();
  assert.equal(checkJson.updateAvailable, true);
  assert.equal(checkJson.currentVersion, '2.37.0');
  assert.equal(checkJson.latestVersion, '2.38.0');

  installerShouldFailHash = true;
  const badUpgradeRes = await srv.inject({
    method: 'POST',
    url: '/api/mobile/desktop/antigravity/update/apply',
    headers: adminHeaders,
    body: '{}',
  });
  assert.equal(badUpgradeRes.statusCode, 202);
  const badJob = badUpgradeRes.json();
  assert.equal(badJob.job.state, 'error');
  assert.match(badJob.job.error, /SHA-512/i);
  assert.equal(fs.existsSync(path.join(sb.updaterCacheDir, 'mobile-staged', 'Antigravity-x64.exe')), false);

  installerShouldFailHash = false;
  const okUpgradeRes = await srv.inject({
    method: 'POST',
    url: '/api/mobile/desktop/antigravity/update/apply',
    headers: adminHeaders,
    body: '{}',
  });
  assert.equal(okUpgradeRes.statusCode, 202);
  const okJob = okUpgradeRes.json();
  assert.equal(okJob.job.state, 'done');
  assert.equal(okJob.job.progressPercent, 100);
  assert.equal(okJob.job.currentVersion, '2.38.0');
  assert.ok(spawnedCommands.some((c) => c.args.includes('/S')));

  // 7b. 已升级至 2.38.0 后，官方精简返回 `version: 2.38.0\n` 时应识别为已是最新版
  const recheckJson = (
    await srv.inject({ method: 'GET', url: '/api/mobile/desktop/antigravity/update/check', headers: adminHeaders })
  ).json();
  assert.equal(recheckJson.ok, true);
  assert.equal(recheckJson.currentVersion, '2.38.0');
  assert.equal(recheckJson.latestVersion, '2.38.0');
  assert.equal(recheckJson.updateAvailable, false);

  // 8. 本机回环接口支持把 member 提升为 admin，且伪造非回环 Host / 跨源 Origin 被 403 拒绝
  const spoofHostStatus = await new Promise((resolve, reject) => {
    const req = http.request(
      {
        host: '127.0.0.1',
        port: srv.port,
        method: 'POST',
        path: `/api/mobile/devices/${memberPair.deviceId}/role`,
        headers: { 'Content-Type': 'application/json', Host: 'evil.example.com' },
      },
      (res) => {
        res.resume();
        resolve(res.statusCode);
      },
    );
    req.on('error', reject);
    req.end(JSON.stringify({ role: 'admin' }));
  });
  assert.equal(spoofHostStatus, 403);

  const evilOriginRes = await srv.inject({
    method: 'POST',
    url: `/api/mobile/devices/${memberPair.deviceId}/role`,
    headers: { 'content-type': 'application/json', origin: 'http://evil.example.com' },
    body: JSON.stringify({ role: 'admin' }),
  });
  assert.equal(evilOriginRes.statusCode, 403);

  const promoteRes = await srv.inject({
    method: 'POST',
    url: `/api/mobile/devices/${memberPair.deviceId}/role`,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ role: 'admin' }),
  });
  assert.equal(promoteRes.statusCode, 200);
  const promotedAfterRes = await srv.inject({
    method: 'GET',
    url: '/api/mobile/relay/config',
    headers: memberHeaders,
  });
  assert.equal(promotedAfterRes.statusCode, 200);
});
