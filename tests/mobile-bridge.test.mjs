import assert from 'node:assert/strict';
import { spawn as spawnChild } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  MAX_ACP_TUNNELS,
  MAX_WIDGET_DOWNLOAD_BYTES,
  PAIR_EXCHANGE_MAX_BODY_BYTES,
  READABLE_IMAGE_MAX_BYTES,
  READABLE_TEXT_MAX_BYTES,
  READABLE_TEXT_TRUNCATED_BYTES,
  discoverLanIpv4Addresses,
  isAllowedLoopbackOriginHeader,
  isLoopbackAddress,
  isLoopbackHostHeader,
  isSensitiveReadablePath,
  isValidAcpAppDataDir,
  isValidWidgetDownloadId,
  normalizeReadableFilePath,
  parseByteRangeHeader,
  resolveAgyBinary,
  resolvePairExchangeDeviceId,
  spawnAgyProcess,
} from '../src/sidecar/mobile-bridge.mjs';
import { createHiveSidecarServer } from '../src/sidecar/server.mjs';
import { encodeThemeShareCode } from '../src/theme/theme-store.mjs';
import { decodeWidgetShareCode, encodeWidgetShareCode } from '../src/theme/widget-store.mjs';

function makeTempSandbox() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'gemineko-mobile-bridge-test-'));
  const assetsDir = path.join(root, 'assets');
  const voicePackDir = path.join(root, 'voice-pack');
  fs.mkdirSync(path.join(assetsDir, 'sprites', 'heroic'), { recursive: true });
  fs.mkdirSync(path.join(assetsDir, 'triviews'), { recursive: true });
  fs.mkdirSync(path.join(assetsDir, 'audio', 'voices', 'neon'), { recursive: true });
  fs.mkdirSync(path.join(assetsDir, 'audio', 'headpat'), { recursive: true });
  fs.mkdirSync(path.join(voicePackDir, 'claude'), { recursive: true });

  const heroicBuf = Buffer.alloc(4096);
  for (let i = 0; i < heroicBuf.length; i += 1) heroicBuf[i] = i % 251;
  fs.writeFileSync(path.join(assetsDir, 'sprites', 'heroic', 'neon-idle.png'), heroicBuf);
  fs.writeFileSync(path.join(assetsDir, 'sprites', 'neon-thinking.png'), Buffer.from('PNG_SPRITE_TEST_DATA_0123456789'));
  fs.writeFileSync(path.join(assetsDir, 'triviews', 'q-neon.png'), Buffer.from('TRIVIEW_PNG_PAYLOAD'));
  fs.writeFileSync(path.join(assetsDir, 'audio', 'voices', 'neon', 'switch-in-1.mp3'), Buffer.from('ID3_NEON_VOICE_PAYLOAD'));
  fs.writeFileSync(path.join(assetsDir, 'audio', 'headpat', 'neon-1.mp3'), Buffer.from('ID3_HEADPAT_PAYLOAD'));
  fs.writeFileSync(path.join(voicePackDir, 'claude', 'switch-in-1.mp3'), Buffer.from('ID3_CLAUDE_VP_PAYLOAD'));
  // 不允许的扩展名（用于测试拦截）
  fs.writeFileSync(path.join(assetsDir, 'secret.env'), 'TOKEN=do-not-leak\n', 'utf8');
  fs.writeFileSync(path.join(root, 'outside.png'), Buffer.from('OUTSIDE_SECRET_IMAGE'));

  return {
    root,
    assetsDir,
    voicePackDir,
    heroicBuf,
    themeConfigPath: path.join(root, 'theme-config.json'),
    themePacksDir: path.join(root, 'installed-themes'),
    widgetPacksDir: path.join(root, 'installed-widgets'),
    runtimeEndpointPath: path.join(root, 'runtime-endpoint.json'),
    mobileStorePath: path.join(root, 'mobile-bridge-state.json'),
    githubCachePath: path.join(root, 'github-cache.json'),
    spriteCacheDir: path.join(root, 'sprite-cache'),
    quotaSnapshotPath: path.join(root, 'quota-snapshot.json'),
    appDataDir: path.join(root, 'app-data'),
    cleanup() {
      fs.rmSync(root, { recursive: true, force: true });
    },
  };
}

async function startIsolatedServer(sandbox, extraOptions = {}) {
  return createHiveSidecarServer({
    port: 0,
    enableCdp: false,
    disableNetwork: true,
    disableStaleCheck: true,
    autoHealNativePatch: false,
    autoWarmTelemetry: false,
    autoUpdateCheck: false,
    autoDownloadVoicePack: false,
    themeConfigPath: sandbox.themeConfigPath,
    themePacksDir: sandbox.themePacksDir,
    widgetPacksDir: sandbox.widgetPacksDir,
    runtimeEndpointPath: sandbox.runtimeEndpointPath,
    mobileStorePath: sandbox.mobileStorePath,
    githubCachePath: sandbox.githubCachePath,
    spriteCacheDir: sandbox.spriteCacheDir,
    quotaSnapshotPath: sandbox.quotaSnapshotPath,
    mobileAssetsDir: sandbox.assetsDir,
    voicePackDir: sandbox.voicePackDir,
    appDataDirs: [sandbox.appDataDir],
    ...extraOptions,
  });
}

async function pairMobileClient(srv, device = { deviceId: 'pixel-9-test', deviceName: 'Pixel 9 Pro' }) {
  const startRes = await srv.inject({ method: 'POST', url: '/api/mobile/pair/start' });
  assert.equal(startRes.statusCode, 200);
  const startJson = startRes.json();
  assert.equal(startJson.ok, true);
  assert.match(startJson.code, /^\d{6}$/);

  const exRes = await srv.inject({
    method: 'POST',
    url: '/api/mobile/pair/exchange',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      code: startJson.code,
      deviceId: device.deviceId,
      deviceName: device.deviceName,
    }),
  });
  assert.equal(exRes.statusCode, 200);
  const exJson = exRes.json();
  assert.equal(exJson.ok, true);
  assert.match(exJson.token, /^[0-9a-f]{64}$/);
  assert.equal(exJson.bridgeProtocol, 1);
  return { start: startJson, exchange: exJson, authHeader: { Authorization: `Bearer ${exJson.token}` } };
}

function openSseStream(url, headers = {}) {
  return new Promise((resolve, reject) => {
    const req = http.get(url, { headers }, (res) => {
      const events = [];
      let buffer = '';
      const waiters = [];

      const flushWaiters = () => {
        for (let i = waiters.length - 1; i >= 0; i -= 1) {
          const w = waiters[i];
          const found = events.find(w.predicate);
          if (found) {
            clearTimeout(w.timer);
            waiters.splice(i, 1);
            w.resolve(found);
          }
        }
      };

      res.setEncoding('utf8');
      res.on('data', (chunk) => {
        buffer += chunk;
        let idx;
        while ((idx = buffer.indexOf('\n\n')) !== -1) {
          const block = buffer.slice(0, idx);
          buffer = buffer.slice(idx + 2);
          let eventName = 'message';
          const dataLines = [];
          for (const line of block.split('\n')) {
            if (line.startsWith('event:')) eventName = line.slice(6).trim();
            else if (line.startsWith('data:')) dataLines.push(line.slice(5).trim());
          }
          if (dataLines.length > 0) {
            let parsed = null;
            try { parsed = JSON.parse(dataLines.join('\n')); } catch { parsed = dataLines.join('\n'); }
            events.push({ event: eventName, data: parsed });
            flushWaiters();
          }
        }
      });

      const waitForEvent = (predicate, timeoutMs = 4000) => {
        const existing = events.find(predicate);
        if (existing) return Promise.resolve(existing);
        return new Promise((resWait, rejWait) => {
          const timer = setTimeout(() => {
            rejWait(new Error(`Timed out waiting for SSE event. Received: ${JSON.stringify(events)}`));
          }, timeoutMs);
          waiters.push({ predicate, resolve: resWait, timer });
        });
      };

      resolve({
        statusCode: res.statusCode,
        headers: res.headers,
        events,
        waitForEvent,
        close() {
          req.destroy();
          res.destroy();
        },
      });
    });
    req.on('error', reject);
  });
}

test('mobile-bridge 纯函数：回环判定、LAN IP 发现与 RFC9110 Range 解析', () => {
  assert.equal(isLoopbackAddress('127.0.0.1'), true);
  assert.equal(isLoopbackAddress('::1'), true);
  assert.equal(isLoopbackAddress('::ffff:127.0.0.1'), true);
  assert.equal(isLoopbackAddress('192.168.1.25'), false);
  assert.equal(isLoopbackAddress('::ffff:192.168.1.25'), false);
  assert.equal(isLoopbackAddress('10.0.0.8'), false);
  assert.equal(isLoopbackAddress(''), false);

  const discovered = discoverLanIpv4Addresses(() => ({
    Loopback: [{ address: '127.0.0.1', family: 'IPv4', internal: true }],
    'vEthernet (WSL)': [{ address: '172.24.0.1', family: 'IPv4', internal: false }],
    'Wi-Fi': [
      { address: 'fe80::1', family: 'IPv6', internal: false },
      { address: '169.254.12.3', family: 'IPv4', internal: false },
      { address: '192.168.31.88', family: 'IPv4', internal: false },
    ],
    Ethernet: [{ address: '10.0.0.5', family: 'IPv4', internal: false }],
  }));
  assert.deepEqual(discovered, ['192.168.31.88', '10.0.0.5', '172.24.0.1']);

  assert.deepEqual(parseByteRangeHeader('bytes=0-1023', 4096), { ok: true, start: 0, end: 1023 });
  assert.deepEqual(parseByteRangeHeader('bytes=1024-', 4096), { ok: true, start: 1024, end: 4095 });
  assert.deepEqual(parseByteRangeHeader('bytes=-256', 4096), { ok: true, start: 3840, end: 4095 });
  assert.deepEqual(parseByteRangeHeader('bytes=4000-9999', 4096), { ok: true, start: 4000, end: 4095 });
  assert.equal(parseByteRangeHeader('bytes=4096-', 4096).ok, false);
  assert.equal(parseByteRangeHeader('bytes=500-100', 4096).ok, false);
  assert.equal(parseByteRangeHeader('bytes=-0', 4096).ok, false);
  assert.equal(parseByteRangeHeader('bytes=0-1,2-3', 4096).ok, false);
  assert.equal(parseByteRangeHeader('items=0-10', 4096).ok, false);
});

test('mobile-bridge 绑定策略：默认严格 127.0.0.1，GEMINEKO_MOBILE_LAN=1 时绑定 0.0.0.0', async () => {
  const sb = makeTempSandbox();
  const prevEnv = process.env.GEMINEKO_MOBILE_LAN;
  try {
    delete process.env.GEMINEKO_MOBILE_LAN;
    const srvDefault = await startIsolatedServer(sb);
    try {
      assert.equal(srvDefault.bindHost, '127.0.0.1');
      assert.equal(srvDefault.lanBound, false);
    } finally {
      await srvDefault.close();
    }

    process.env.GEMINEKO_MOBILE_LAN = '1';
    const srvLan = await startIsolatedServer(sb);
    try {
      assert.equal(srvLan.bindHost, '0.0.0.0');
      assert.equal(srvLan.lanBound, true);
    } finally {
      await srvLan.close();
    }
  } finally {
    if (prevEnv === undefined) delete process.env.GEMINEKO_MOBILE_LAN;
    else process.env.GEMINEKO_MOBILE_LAN = prevEnv;
    sb.cleanup();
  }
});

test('mobile-bridge 配对权限隔离、一次性配对码、防爆破作废、401 鉴权拦截与吊销闭环', async () => {
  const sb = makeTempSandbox();
  let simulatedIp = '127.0.0.1';
  let fakeNow = 1_750_000_000_000;
  const srv = await startIsolatedServer(sb, {
    mobileBridgeOptions: {
      resolveClientIp: () => simulatedIp,
      nowFn: () => fakeNow,
      pairCodeTtlMs: 300_000,
      maxPairFailures: 5,
    },
  });
  try {
    // 1. 远端局域网 IP 严禁调用 pair/start 与 pair/devices
    simulatedIp = '192.168.1.42';
    const remoteStart = await srv.inject({ method: 'POST', url: '/api/mobile/pair/start' });
    assert.equal(remoteStart.statusCode, 403);
    assert.equal(remoteStart.json().ok, false);

    const remoteDevices = await srv.inject({ method: 'GET', url: '/api/mobile/pair/devices' });
    assert.equal(remoteDevices.statusCode, 403);

    const remoteRevokeNoAuth = await srv.inject({ method: 'POST', url: '/api/mobile/pair/revoke' });
    assert.equal(remoteRevokeNoAuth.statusCode, 401);

    // 2. 本机调用 pair/start 成功返回 6 位码、lanUrls 与 pairUri
    simulatedIp = '127.0.0.1';
    const start1 = await srv.inject({ method: 'POST', url: '/api/mobile/pair/start' });
    assert.equal(start1.statusCode, 200);
    const s1 = start1.json();
    assert.equal(s1.ok, true);
    assert.match(s1.code, /^\d{6}$/);
    assert.equal(s1.expiresAt, fakeNow + 300_000);
    assert.ok(Array.isArray(s1.lanUrls) && s1.lanUrls.length >= 1);
    assert.ok(s1.pairUri.startsWith('gemineko-bridge://pair?'));
    assert.ok(s1.pairUri.includes(`code=${s1.code}`));

    // 3. 防暴力破解：远端连续失败 5 次自动作废当前配对码
    simulatedIp = '192.168.1.99';
    const wrongCode = s1.code === '000000' ? '999999' : '000000';
    for (let i = 1; i <= 4; i += 1) {
      const bad = await srv.inject({
        method: 'POST',
        url: '/api/mobile/pair/exchange',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: wrongCode, deviceName: 'Attacker', deviceId: 'bad-1' }),
      });
      assert.equal(bad.statusCode, 401);
      assert.equal(bad.json().remainingAttempts, 5 - i);
    }
    const fifthBad = await srv.inject({
      method: 'POST',
      url: '/api/mobile/pair/exchange',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: wrongCode, deviceName: 'Attacker', deviceId: 'bad-1' }),
    });
    assert.equal(fifthBad.statusCode, 429);
    assert.equal(fifthBad.json().invalidated, true);

    // 即使随后提供正确配对码，也因已作废而拒绝
    const afterLock = await srv.inject({
      method: 'POST',
      url: '/api/mobile/pair/exchange',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: s1.code, deviceName: 'Late', deviceId: 'late-1' }),
    });
    assert.equal(afterLock.statusCode, 401);

    // 4. 过期配对码拒绝
    simulatedIp = '127.0.0.1';
    const startExp = (await srv.inject({ method: 'POST', url: '/api/mobile/pair/start' })).json();
    fakeNow += 300_001;
    const expRes = await srv.inject({
      method: 'POST',
      url: '/api/mobile/pair/exchange',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: startExp.code, deviceName: 'ExpiredPhone', deviceId: 'exp-1' }),
    });
    assert.equal(expRes.statusCode, 401);

    // 5. 正常交换（允许局域网）且配对码一次性用过即作废
    simulatedIp = '127.0.0.1';
    const start2 = (await srv.inject({ method: 'POST', url: '/api/mobile/pair/start' })).json();
    simulatedIp = '192.168.1.50';
    const ex2 = await srv.inject({
      method: 'POST',
      url: '/api/mobile/pair/exchange',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: start2.code, deviceName: 'Xiaomi 15', deviceId: 'mi-15' }),
    });
    assert.equal(ex2.statusCode, 200);
    const token2 = ex2.json().token;
    assert.match(token2, /^[0-9a-f]{64}$/);

    // 重放同一配对码失败
    const replay = await srv.inject({
      method: 'POST',
      url: '/api/mobile/pair/exchange',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: start2.code, deviceName: 'Replay', deviceId: 'replay-1' }),
    });
    assert.equal(replay.statusCode, 401);

    // 6. 全部业务接口无鉴权或错误鉴权一律 401
    const protectedEndpoints = [
      ['GET', '/api/mobile/status'],
      ['GET', '/api/mobile/events'],
      ['GET', '/api/mobile/sync/theme'],
      ['PUT', '/api/mobile/sync/theme'],
      ['GET', '/api/mobile/sync/widgets'],
      ['PUT', '/api/mobile/sync/widgets'],
      ['GET', '/api/mobile/widgets/catalog'],
      ['GET', '/api/mobile/widgets/download/official-ms-element-matrix'],
      ['GET', '/api/mobile/sync/achievements'],
      ['POST', '/api/mobile/sync/achievements'],
      ['GET', '/api/mobile/assets/manifest'],
      ['GET', '/api/mobile/assets/file?path=sprites/neon-thinking.png'],
      ['GET', '/api/mobile/fs/read?path=C:/test.md'],
      ['GET', '/api/mobile/fs/raw?path=C:/test.png'],
    ];
    for (const [method, url] of protectedEndpoints) {
      const noTok = await srv.inject({ method, url });
      assert.equal(noTok.statusCode, 401, `${method} ${url} without token must return 401`);
      const badTok = await srv.inject({
        method,
        url,
        headers: { Authorization: `Bearer ${'a'.repeat(64)}` },
      });
      assert.equal(badTok.statusCode, 401, `${method} ${url} with invalid token must return 401`);
    }

    // 7. 持有有效 token 可访问 /status，且本机可查设备清单（不含 token 明文）
    const stRes = await srv.inject({
      method: 'GET',
      url: '/api/mobile/status',
      headers: { Authorization: `Bearer ${token2}` },
    });
    assert.equal(stRes.statusCode, 200);
    const stJson = stRes.json();
    assert.equal(stJson.ok, true);
    assert.equal(stJson.activeCharacter, 'neon');
    assert.equal(stJson.activeThemeId, 'official-gemineko');
    assert.equal(stJson.widgetSlotCount, 17);
    assert.ok(Array.isArray(stJson.activeSessions));
    assert.ok(!JSON.stringify(stJson).includes(token2));

    simulatedIp = '127.0.0.1';
    const devList = (await srv.inject({ method: 'GET', url: '/api/mobile/pair/devices' })).json();
    assert.equal(devList.ok, true);
    assert.equal(devList.devices.length, 1);
    assert.equal(devList.devices[0].deviceId, 'mi-15');
    assert.equal('token' in devList.devices[0], false);
    assert.equal('tokenHash' in devList.devices[0], false);

    // 8. 远端持 token 不可吊销其他设备或全部设备（403），但可吊销自身（200）
    simulatedIp = '192.168.1.50';
    const remoteRevokeAll = await srv.inject({
      method: 'POST',
      url: '/api/mobile/pair/revoke',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token2}` },
      body: JSON.stringify({ all: true }),
    });
    assert.equal(remoteRevokeAll.statusCode, 403);

    const selfRevoke = await srv.inject({
      method: 'POST',
      url: '/api/mobile/pair/revoke',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token2}` },
      body: JSON.stringify({ deviceId: 'mi-15' }),
    });
    assert.equal(selfRevoke.statusCode, 200);
    assert.equal(selfRevoke.json().revokedCount, 1);

    // 吊销后旧 token 立即 401
    const afterRevoke = await srv.inject({
      method: 'GET',
      url: '/api/mobile/status',
      headers: { Authorization: `Bearer ${token2}` },
    });
    assert.equal(afterRevoke.statusCode, 401);
  } finally {
    await srv.close();
    sb.cleanup();
  }
});

test('mobile-bridge 独立移动 SSE 池：hello/实时广播、桌面池彻底隔离、16 连接上限与吊销断连', async () => {
  const sb = makeTempSandbox();
  const srv = await startIsolatedServer(sb);
  const openStreams = [];
  try {
    const paired = await pairMobileClient(srv, { deviceId: 'sse-phone-1', deviceName: 'SSE Phone' });

    // 同时建立桌面 SSE 与移动 SSE，验证彻底隔离
    const desktopSse = await openSseStream(
      `${srv.origin}/api/host-events?token=${encodeURIComponent(srv.sideToken)}&role=host`,
    );
    openStreams.push(desktopSse);
    await desktopSse.waitForEvent((e) => e.event === 'hello');

    const mobileSse = await openSseStream(`${srv.origin}/api/mobile/events`, paired.authHeader);
    openStreams.push(mobileSse);
    const helloEvt = await mobileSse.waitForEvent((e) => e.event === 'hello');
    assert.equal(helloEvt.data.ok, true);
    assert.equal(helloEvt.data.deviceId, 'sse-phone-1');
    assert.equal(srv.mobileBridge.getSseClientCount(), 1);

    // 桌面更新主题配置 -> 移动 SSE 实时收到 theme 事件
    const deskThemeRes = await srv.inject({
      method: 'POST',
      url: '/api/theme/config',
      headers: { 'Content-Type': 'application/json', 'X-Sidecar-Token': srv.sideToken },
      body: JSON.stringify({ preset: 'starry-nest', accentMode: 'claude' }),
    });
    assert.equal(deskThemeRes.statusCode, 200);
    const themeEvt = await mobileSse.waitForEvent((e) => e.event === 'theme' && e.data?.preset === 'starry-nest');
    assert.equal(themeEvt.data.accentMode, 'claude');

    // 成就系统已下线：/api/achievements/event 不再发新解锁；触发公开彩蛋或切换皮肤控件时移动 SSE 实时收到更新
    const deskAchRes = await srv.inject({
      method: 'POST',
      url: '/api/achievements/event',
      headers: { 'Content-Type': 'application/json', 'X-Sidecar-Token': srv.sideToken },
      body: JSON.stringify({ type: 'conversation', delta: 1 }),
    });
    assert.equal(deskAchRes.statusCode, 200);
    assert.equal(deskAchRes.json().retired, true);
    assert.deepEqual(deskAchRes.json().newlyUnlocked, []);

    const deskEggRes = await srv.inject({
      method: 'POST',
      url: '/api/theme/egg/unlock',
      headers: { 'Content-Type': 'application/json', 'X-Sidecar-Token': srv.sideToken },
      body: JSON.stringify({ id: 'dock-spinosaurus' }),
    });
    assert.equal(deskEggRes.statusCode, 200);
    const achEvt = await mobileSse.waitForEvent(
      (e) => e.event === 'achievements' && e.data?.achievements?.easterEggs?.unlocked?.includes('dock-spinosaurus'),
    );
    assert.equal(achEvt.data.retired, true);
    assert.ok(achEvt.data.achievements.easterEggs.unlocked.includes('dock-spinosaurus'));

    // ?token=... 查询参数方式也支持纯 SSE 客户端
    const queryMobileSse = await openSseStream(
      `${srv.origin}/api/mobile/events?token=${encodeURIComponent(paired.exchange.token)}`,
    );
    openStreams.push(queryMobileSse);
    await queryMobileSse.waitForEvent((e) => e.event === 'hello');

    // 灌满 16 个移动连接上限后，再连第 17 个只淘汰最老的移动连接，不影响桌面 SSE
    for (let i = 0; i < 15; i += 1) {
      const s = await openSseStream(`${srv.origin}/api/mobile/events`, paired.authHeader);
      openStreams.push(s);
      await s.waitForEvent((e) => e.event === 'hello');
    }
    const superseded = await mobileSse.waitForEvent((e) => e.event === 'superseded');
    assert.equal(superseded.data.reason, 'max-mobile-clients');
    assert.equal(srv.mobileBridge.getSseClientCount(), 16);

    // 桌面 SSE 依然存活不受移动连接池影响
    const hostAsarSt = (await srv.inject({ method: 'GET', url: '/api/host-asar/status' })).json();
    assert.equal(hostAsarSt.nativeClientCount, 1);

    // 吊销设备后，对应移动 SSE 收到 revoked 事件
    const revokeRes = await srv.inject({
      method: 'POST',
      url: '/api/mobile/pair/revoke',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ deviceId: 'sse-phone-1' }),
    });
    assert.equal(revokeRes.statusCode, 200);
    const revokedEvt = await queryMobileSse.waitForEvent((e) => e.event === 'revoked');
    assert.equal(revokedEvt.data.reason, 'token-revoked');
  } finally {
    for (const s of openStreams) s.close();
    await srv.close();
    sb.cleanup();
  }
});

test('mobile-bridge 双向同步：theme (GHIVE1/patch)、widgets (GWIDGET1/slotId/slots) 与 achievements 幂等合并', async () => {
  const sb = makeTempSandbox();
  const srv = await startIsolatedServer(sb);
  try {
    const paired = await pairMobileClient(srv, { deviceId: 'sync-phone', deviceName: 'Sync Phone' });
    const jsonHeaders = { 'Content-Type': 'application/json', ...paired.authHeader };

    // ---------- 1. Theme Sync ----------
    const getTheme0 = (await srv.inject({ method: 'GET', url: '/api/mobile/sync/theme', headers: paired.authHeader })).json();
    assert.equal(getTheme0.ok, true);
    assert.equal(getTheme0.activeThemeId, 'official-gemineko');
    assert.ok(getTheme0.shareCode.startsWith('GHIVE1:'));

    // patch 更新并验证危险桌面本地路径（壁纸与自定义皮肤路径）被剥离
    const putThemePatch = await srv.inject({
      method: 'PUT',
      url: '/api/mobile/sync/theme',
      headers: jsonHeaders,
      body: JSON.stringify({
        patch: {
          preset: 'cream-paper',
          accentMode: 'hydrogen',
          ambientIntensity: 66,
          wallpaper: { mode: 'custom', filePath: 'C:\\Windows\\System32\\drivers\\etc\\hosts' },
          voice: { activeSkin: 'custom', customSkinDir: 'C:\\Windows\\System32', customSkinFilePath: 'C:\\secret.png' },
        },
      }),
    });
    assert.equal(putThemePatch.statusCode, 200);
    assert.equal(putThemePatch.json().preset, 'cream-paper');
    const desktopCfgAfterPatch = (await srv.inject({ method: 'GET', url: '/api/theme/config' })).json().config;
    assert.equal(desktopCfgAfterPatch.preset, 'cream-paper');
    assert.equal(desktopCfgAfterPatch.accentMode, 'hydrogen');
    assert.equal(desktopCfgAfterPatch.ambientIntensity, 66);
    assert.equal(desktopCfgAfterPatch.wallpaper.filePath, '');
    assert.equal(desktopCfgAfterPatch.wallpaper.mode, 'off');
    assert.equal(desktopCfgAfterPatch.voice.customSkinDir, '');
    assert.equal(desktopCfgAfterPatch.voice.customSkinFilePath, '');
    assert.notEqual(desktopCfgAfterPatch.voice.activeSkin, 'custom');

    // GHIVE1 分享口令同步安装并激活
    const encodedTheme = encodeThemeShareCode({
      schemaVersion: 1,
      id: 'mobile-sakura-sync',
      name: '移动端樱花玻璃',
      scheme: 'light',
      basePreset: 'nebula-day',
      themeIntensity: 'vivid',
      tokens: { '--accent-test': '#EC4899' },
    });
    assert.equal(encodedTheme.ok, true);
    const putThemeCode = await srv.inject({
      method: 'PUT',
      url: '/api/mobile/sync/theme',
      headers: jsonHeaders,
      body: JSON.stringify({ shareCode: encodedTheme.shareCode }),
    });
    assert.equal(putThemeCode.statusCode, 200);
    assert.equal(putThemeCode.json().activeThemeId, 'mobile-sakura-sync');
    assert.ok(putThemeCode.json().shareCode.startsWith('GHIVE1:'));

    // ---------- 2. Widgets Sync ----------
    const getWidgets0 = (await srv.inject({ method: 'GET', url: '/api/mobile/sync/widgets', headers: paired.authHeader })).json();
    assert.equal(getWidgets0.ok, true);
    assert.equal(getWidgets0.slotCount, 17);
    assert.ok(getWidgets0.shareCode.startsWith('GWIDGET1:'));

    // 单槽位切换
    const putSlot = await srv.inject({
      method: 'PUT',
      url: '/api/mobile/sync/widgets',
      headers: jsonHeaders,
      body: JSON.stringify({ slotId: 'model-selector', packId: 'official-ms-galaxy-map' }),
    });
    assert.equal(putSlot.statusCode, 200);
    assert.equal(putSlot.json().slots['model-selector'], 'official-ms-galaxy-map');

    // 多槽位批量切换 + 非法槽位/不存在包校验
    const badSlot = await srv.inject({
      method: 'PUT',
      url: '/api/mobile/sync/widgets',
      headers: jsonHeaders,
      body: JSON.stringify({ slotId: 'no-such-slot', packId: 'native' }),
    });
    assert.equal(badSlot.statusCode, 400);

    const badPack = await srv.inject({
      method: 'PUT',
      url: '/api/mobile/sync/widgets',
      headers: jsonHeaders,
      body: JSON.stringify({ slots: { 'turn-navigator': 'ghost-pack-404' } }),
    });
    assert.equal(badPack.statusCode, 404);

    // GWIDGET1 口令导入并激活
    const encodedWidget = encodeWidgetShareCode({
      schemaVersion: 1,
      kind: 'widget-pack',
      id: 'mobile-custom-nav',
      slot: 'turn-navigator',
      name: '移动端星轨导航',
      scheme: 'auto',
      renderer: 'prism-capsule',
      tokens: { '--gk-nav-accent': '#22D3EE' },
    });
    assert.equal(encodedWidget.ok, true);
    const putWidgetCode = await srv.inject({
      method: 'PUT',
      url: '/api/mobile/sync/widgets',
      headers: jsonHeaders,
      body: JSON.stringify({ shareCode: encodedWidget.shareCode }),
    });
    assert.equal(putWidgetCode.statusCode, 200);
    assert.equal(putWidgetCode.json().slots['turn-navigator'], 'mobile-custom-nav');

    // ---------- 3. Retired Achievements Compatibility & EasterEggs Idempotent Merge ----------
    // 桌面侧即使上报成就事件也不会解锁新成就；仅彩蛋收集与亲密度兼容计数保留幂等合并
    const evtRes = (await srv.inject({
      method: 'POST',
      url: '/api/achievements/event',
      headers: { 'Content-Type': 'application/json', 'X-Sidecar-Token': srv.sideToken },
      body: JSON.stringify({ type: 'conversation', delta: 5, nowIso: '2026-11-28T10:00:00Z' }),
    })).json();
    assert.equal(evtRes.retired, true);
    assert.deepEqual(evtRes.newlyUnlocked, []);

    await srv.inject({
      method: 'POST',
      url: '/api/theme/egg/unlock',
      headers: { 'Content-Type': 'application/json', 'X-Sidecar-Token': srv.sideToken },
      body: JSON.stringify({ id: 'dock-spinosaurus' }),
    });

    const firstMobilePayload = {
      stats: {
        intimacyTotal: 55,
      },
      easterEggs: {
        unlocked: ['stage-mambo-choir'],
        unlockedAt: {
          'stage-mambo-choir': 1_650_000_000_000,
        },
      },
    };

    const merge1 = await srv.inject({
      method: 'POST',
      url: '/api/mobile/sync/achievements',
      headers: jsonHeaders,
      body: JSON.stringify(firstMobilePayload),
    });
    assert.equal(merge1.statusCode, 200);
    assert.equal(merge1.json().retired, true);
    assert.deepEqual(merge1.json().newlyUnlocked, []);
    const snap1 = merge1.json().achievements;
    assert.equal(snap1.retired, true);
    assert.equal(snap1.total, 17);
    assert.equal(snap1.stats.intimacyTotal, 55);
    assert.ok(snap1.rewards.skins.includes('crown'));
    assert.ok(snap1.rewards.skins.includes('pajama'));
    assert.ok(snap1.rewards.skins.includes('ultimate'));
    assert.ok(snap1.easterEggs.unlocked.includes('dock-spinosaurus'));
    assert.ok(snap1.easterEggs.unlocked.includes('stage-mambo-choir'));
    assert.equal(snap1.easterEggs.unlockedAt['stage-mambo-choir'], 1_650_000_000_000);

    // 再次提交较低亲密度与较晚时间戳 -> 严格保留较早彩蛋时间与较大兼容计数
    const merge2 = await srv.inject({
      method: 'POST',
      url: '/api/mobile/sync/achievements',
      headers: jsonHeaders,
      body: JSON.stringify({
        stats: { intimacyTotal: 1 },
        easterEggs: {
          unlocked: ['stage-mambo-choir'],
          unlockedAt: { 'stage-mambo-choir': 1_999_999_999_999 },
        },
      }),
    });
    assert.equal(merge2.statusCode, 200);
    const snap2 = merge2.json().achievements;
    assert.equal(snap2.stats.intimacyTotal, 55);
    assert.equal(snap2.easterEggs.unlockedAt['stage-mambo-choir'], 1_650_000_000_000);
    assert.deepEqual(snap2.easterEggs.unlocked.slice().sort(), snap1.easterEggs.unlocked.slice().sort());
  } finally {
    await srv.close();
    sb.cleanup();
  }
});

test('mobile-bridge 资产分发：manifest 分类与缓存刷新、206 Range 断点续传、304 ETag、416 与路径穿越拦截', async () => {
  const sb = makeTempSandbox();
  const srv = await startIsolatedServer(sb);
  try {
    const paired = await pairMobileClient(srv, { deviceId: 'asset-phone', deviceName: 'Asset Phone' });

    // 1. manifest 扫描全部目标分类（含 voicePackDir 额外角色语音），并过滤非白名单 secret.env
    const mfRes = await srv.inject({
      method: 'GET',
      url: '/api/mobile/assets/manifest',
      headers: paired.authHeader,
    });
    assert.equal(mfRes.statusCode, 200);
    const mf = mfRes.json();
    assert.equal(mf.ok, true);
    assert.ok(mf.totalBytes > 4096);
    const byPath = new Map(mf.items.map((it) => [it.path, it]));
    assert.ok(byPath.has('sprites/heroic/neon-idle.png'));
    assert.equal(byPath.get('sprites/heroic/neon-idle.png').category, 'sprites/heroic');
    assert.equal(byPath.get('sprites/heroic/neon-idle.png').size, 4096);
    assert.equal(byPath.get('sprites/heroic/neon-idle.png').mime, 'image/png');
    assert.equal(
      byPath.get('sprites/heroic/neon-idle.png').sha256,
      createHash('sha256').update(sb.heroicBuf).digest('hex'),
    );
    assert.ok(byPath.has('sprites/neon-thinking.png'));
    assert.ok(byPath.has('triviews/q-neon.png'));
    assert.ok(byPath.has('audio/voices/neon/switch-in-1.mp3'));
    assert.ok(byPath.has('audio/voices/claude/switch-in-1.mp3'));
    assert.ok(byPath.has('audio/headpat/neon-1.mp3'));
    assert.equal(byPath.has('secret.env'), false);

    // 2. 全量下载 + ETag / 304
    const fullResp = await fetch(`${srv.origin}/api/mobile/assets/file?path=sprites/heroic/neon-idle.png`, {
      headers: paired.authHeader,
    });
    assert.equal(fullResp.status, 200);
    assert.equal(fullResp.headers.get('accept-ranges'), 'bytes');
    const etag = fullResp.headers.get('etag');
    assert.equal(etag, `"${byPath.get('sprites/heroic/neon-idle.png').sha256}"`);
    const fullBytes = Buffer.from(await fullResp.arrayBuffer());
    assert.ok(fullBytes.equals(sb.heroicBuf));

    const notModResp = await fetch(`${srv.origin}/api/mobile/assets/file?path=sprites/heroic/neon-idle.png`, {
      headers: { ...paired.authHeader, 'If-None-Match': etag },
    });
    assert.equal(notModResp.status, 304);

    // 3. HTTP 206 Partial Content 分片断点续传：bytes=0-1023 + bytes=1024- 拼接与原文逐字节一致
    const part1Resp = await fetch(`${srv.origin}/api/mobile/assets/file?path=sprites/heroic/neon-idle.png`, {
      headers: { ...paired.authHeader, Range: 'bytes=0-1023' },
    });
    assert.equal(part1Resp.status, 206);
    assert.equal(part1Resp.headers.get('content-range'), 'bytes 0-1023/4096');
    assert.equal(part1Resp.headers.get('content-length'), '1024');
    assert.equal(part1Resp.headers.get('accept-ranges'), 'bytes');
    const part1Buf = Buffer.from(await part1Resp.arrayBuffer());
    assert.equal(part1Buf.length, 1024);

    const part2Resp = await fetch(`${srv.origin}/api/mobile/assets/file?path=sprites/heroic/neon-idle.png`, {
      headers: { ...paired.authHeader, Range: 'bytes=1024-' },
    });
    assert.equal(part2Resp.status, 206);
    assert.equal(part2Resp.headers.get('content-range'), 'bytes 1024-4095/4096');
    assert.equal(part2Resp.headers.get('content-length'), '3072');
    const part2Buf = Buffer.from(await part2Resp.arrayBuffer());
    assert.equal(part2Buf.length, 3072);
    assert.ok(Buffer.concat([part1Buf, part2Buf]).equals(sb.heroicBuf));

    // 后缀 Range (bytes=-256)
    const suffixResp = await fetch(`${srv.origin}/api/mobile/assets/file?path=sprites/heroic/neon-idle.png`, {
      headers: { ...paired.authHeader, Range: 'bytes=-256' },
    });
    assert.equal(suffixResp.status, 206);
    assert.equal(suffixResp.headers.get('content-range'), 'bytes 3840-4095/4096');
    assert.ok(Buffer.from(await suffixResp.arrayBuffer()).equals(sb.heroicBuf.subarray(3840)));

    // 4. voicePackDir 额外角色配音同样支持 206 Range 分发
    const vpResp = await fetch(`${srv.origin}/api/mobile/assets/file?path=audio/voices/claude/switch-in-1.mp3`, {
      headers: { ...paired.authHeader, Range: 'bytes=0-9' },
    });
    assert.equal(vpResp.status, 206);
    assert.equal(Buffer.from(await vpResp.arrayBuffer()).toString('utf8'), 'ID3_CLAUDE');

    // 5. 非法 Range -> 416 Range Not Satisfiable
    for (const badRange of ['bytes=999999-', 'bytes=2000-1000', 'bytes=abc-def', 'bytes=0-1,2-3']) {
      const r416 = await fetch(`${srv.origin}/api/mobile/assets/file?path=sprites/heroic/neon-idle.png`, {
        headers: { ...paired.authHeader, Range: badRange },
      });
      assert.equal(r416.status, 416, `Range ${badRange} must return 416`);
      assert.equal(r416.headers.get('content-range'), 'bytes */4096');
    }

    // 6. 路径穿越与非法扩展名拦截 -> 403
    const traversalTargets = [
      '../outside.png',
      'sprites/../../outside.png',
      '..%2Foutside.png',
      'sprites\\..\\..\\outside.png',
      '/etc/passwd.png',
      'C:/Windows/win.png',
      'secret.env',
      '../package.json',
    ];
    for (const badPath of traversalTargets) {
      const resBad = await srv.inject({
        method: 'GET',
        url: `/api/mobile/assets/file?path=${encodeURIComponent(badPath)}`,
        headers: paired.authHeader,
      });
      assert.equal(resBad.statusCode, 403, `path=${badPath} must be blocked with 403`);
    }

    // 7. 文件变更后 manifest 缓存自动刷新
    const updatedBuf = Buffer.from('UPDATED_TRIVIEW_PNG_CONTENT_V2');
    fs.writeFileSync(path.join(sb.assetsDir, 'triviews', 'q-neon.png'), updatedBuf);
    const mf2 = (await srv.inject({ method: 'GET', url: '/api/mobile/assets/manifest', headers: paired.authHeader })).json();
    const updatedItem = mf2.items.find((it) => it.path === 'triviews/q-neon.png');
    assert.equal(updatedItem.size, updatedBuf.length);
    assert.equal(updatedItem.sha256, createHash('sha256').update(updatedBuf).digest('hex'));
  } finally {
    await srv.close();
    sb.cleanup();
  }
});

function rawHttpRequest({ host = '127.0.0.1', port, method = 'GET', path: reqPath = '/', headers = {}, body = null, chunked = false }) {
  return new Promise((resolve, reject) => {
    const reqHeaders = { ...headers };
    if (chunked) {
      reqHeaders['Transfer-Encoding'] = 'chunked';
    }
    const req = http.request({ host, port, method, path: reqPath, headers: reqHeaders }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => {
        const text = Buffer.concat(chunks).toString('utf8');
        resolve({
          statusCode: res.statusCode,
          headers: res.headers,
          text,
          json() {
            return JSON.parse(text);
          },
        });
      });
    });
    let settled = false;
    const finishErr = (err) => {
      if (!settled) {
        settled = true;
        reject(err);
      }
    };
    req.on('error', finishErr);
    if (body !== null && body !== undefined) {
      const buf = Buffer.isBuffer(body) ? body : Buffer.from(String(body), 'utf8');
      if (chunked) {
        const step = 4096;
        for (let off = 0; off < buf.length; off += step) {
          if (req.destroyed) break;
          req.write(buf.subarray(off, off + step));
        }
        if (!req.destroyed) req.end();
      } else {
        req.end(buf);
      }
    } else {
      req.end();
    }
  });
}

test('安全回归 1 (Blocker 2)：非回环访问桌面 Sidecar 路由一律 403 且绝不泄露 __SIDECAR_TOKEN__', async () => {
  const sb = makeTempSandbox();
  let simulatedIp = '192.168.1.100';
  const srv = await startIsolatedServer(sb, {
    enableMobileLan: true,
    resolveClientIp: () => simulatedIp,
  });
  try {
    // 非回环访问 /、/index.html、/api/host-bootstrap.js、/api/open-external、/api/host-asar/status 一律 403
    const desktopTargets = [
      { method: 'GET', url: '/' },
      { method: 'GET', url: '/index.html' },
      { method: 'GET', url: `/api/host-bootstrap.js?token=${encodeURIComponent(srv.sideToken)}` },
      {
        method: 'POST',
        url: '/api/open-external',
        headers: { 'Content-Type': 'application/json', 'X-Sidecar-Token': srv.sideToken },
        body: JSON.stringify({ url: 'https://example.com' }),
      },
      { method: 'GET', url: '/api/host-asar/status' },
      { method: 'OPTIONS', url: '/api/open-external' },
    ];
    for (const target of desktopTargets) {
      const res = await srv.inject(target);
      assert.equal(res.statusCode, 403, `${target.method} ${target.url} must return 403 for non-loopback`);
      assert.equal(res.text.includes('__SIDECAR_TOKEN__'), false, `${target.url} must never leak __SIDECAR_TOKEN__`);
      assert.equal(res.text.includes(srv.sideToken), false, `${target.url} must never leak sideToken`);
      assert.equal(res.json().ok, false);
      assert.equal(res.json().error, 'Desktop Sidecar routes require loopback access');
    }

    // /healthz 与 /api/mobile/* 对非回环保持可达（mobile 路由仍由 mobileBridge 自身鉴权）
    const healthRes = await srv.inject({ method: 'GET', url: '/healthz' });
    assert.equal(healthRes.statusCode, 200);
    assert.equal(healthRes.json().ok, true);

    const mobileExRes = await srv.inject({
      method: 'POST',
      url: '/api/mobile/pair/exchange',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: '000000', deviceId: 'lan-probe' }),
    });
    assert.equal(mobileExRes.statusCode, 401);

    // 切回本机回环后 / 正常 200 并注入桌面 token
    simulatedIp = '127.0.0.1';
    const localRoot = await srv.inject({ method: 'GET', url: '/' });
    assert.equal(localRoot.statusCode, 200);
    assert.equal(localRoot.text.includes('__SIDECAR_TOKEN__'), true);
  } finally {
    await srv.close();
  }

  // 若宿主机存在真实非回环局域网 IPv4，追加真实 TCP 套接字访问验证
  const lanIps = discoverLanIpv4Addresses();
  if (lanIps.length > 0) {
    const srvRealLan = await startIsolatedServer(sb, { enableMobileLan: true });
    try {
      const lanIp = lanIps[0];
      const realRoot = await fetch(`http://${lanIp}:${srvRealLan.port}/`);
      const realRootText = await realRoot.text();
      assert.equal(realRoot.status, 403);
      assert.equal(realRootText.includes('__SIDECAR_TOKEN__'), false);
      assert.equal(realRootText.includes(srvRealLan.sideToken), false);

      const realHealth = await fetch(`http://${lanIp}:${srvRealLan.port}/healthz`);
      assert.equal(realHealth.status, 200);
    } finally {
      await srvRealLan.close();
    }
  }
  sb.cleanup();
});

test('安全回归 2 (Major)：本机配对管理接口严格校验 Host/Origin 防 CSRF 且严禁返回 Access-Control-Allow-Origin: *', async () => {
  // 纯函数校验
  assert.equal(isLoopbackHostHeader('127.0.0.1'), true);
  assert.equal(isLoopbackHostHeader('127.0.0.1:48291'), true);
  assert.equal(isLoopbackHostHeader('localhost:3000'), true);
  assert.equal(isLoopbackHostHeader('[::1]:3000'), true);
  assert.equal(isLoopbackHostHeader('evil.example'), false);
  assert.equal(isLoopbackHostHeader('192.168.1.5:3000'), false);
  assert.equal(isLoopbackHostHeader('127.0.0.1.evil.example'), false);
  assert.equal(isLoopbackHostHeader(''), false);

  assert.equal(isAllowedLoopbackOriginHeader(undefined), true);
  assert.equal(isAllowedLoopbackOriginHeader('http://127.0.0.1:48291'), true);
  assert.equal(isAllowedLoopbackOriginHeader('http://localhost:3000'), true);
  assert.equal(isAllowedLoopbackOriginHeader('http://[::1]:3000'), true);
  assert.equal(isAllowedLoopbackOriginHeader('http://evil.example'), false);
  assert.equal(isAllowedLoopbackOriginHeader('null'), false);
  assert.equal(isAllowedLoopbackOriginHeader(''), false);
  assert.equal(isAllowedLoopbackOriginHeader('https://127.0.0.1:48291'), false);
  assert.equal(isAllowedLoopbackOriginHeader('http://127.0.0.1.evil.example'), false);

  const sb = makeTempSandbox();
  const srv = await startIsolatedServer(sb);
  try {
    // 1. 跨源 Origin: http://evil.example 访问 pair/start、pair/devices、pair/revoke（无 Bearer）、OPTIONS 均 403 且无 CORS *
    const evilOriginCases = [
      { method: 'POST', url: '/api/mobile/pair/start' },
      { method: 'GET', url: '/api/mobile/pair/devices' },
      { method: 'POST', url: '/api/mobile/pair/revoke' },
      { method: 'OPTIONS', url: '/api/mobile/pair/start' },
    ];
    for (const c of evilOriginCases) {
      const res = await srv.inject({
        method: c.method,
        url: c.url,
        headers: { Origin: 'http://evil.example' },
      });
      assert.equal(res.statusCode, 403, `${c.method} ${c.url} with evil Origin must return 403`);
      assert.equal(res.headers['access-control-allow-origin'], undefined, `${c.url} must not return ACAO header`);
    }

    // Origin: null（沙盒 iframe / data: URL）也必须拦截
    const nullOriginRes = await srv.inject({
      method: 'POST',
      url: '/api/mobile/pair/start',
      headers: { Origin: 'null' },
    });
    assert.equal(nullOriginRes.statusCode, 403);
    assert.equal(nullOriginRes.headers['access-control-allow-origin'], undefined);

    // 2. 伪造非回环 Host 头（DNS Rebinding 场景）必须 403 且无 CORS *
    const spoofedHostRes = await rawHttpRequest({
      port: srv.port,
      method: 'POST',
      path: '/api/mobile/pair/start',
      headers: { Host: 'evil.example' },
    });
    assert.equal(spoofedHostRes.statusCode, 403);
    assert.equal(spoofedHostRes.headers['access-control-allow-origin'], undefined);

    // 3. 合法本机回环 Origin 访问 pair/start、pair/devices、pair/revoke 均 200 且不带 Access-Control-Allow-Origin: *
    const okStart = await srv.inject({
      method: 'POST',
      url: '/api/mobile/pair/start',
      headers: { Origin: `http://127.0.0.1:${srv.port}` },
    });
    assert.equal(okStart.statusCode, 200);
    assert.equal(okStart.headers['access-control-allow-origin'], undefined);

    const okDevices = await srv.inject({
      method: 'GET',
      url: '/api/mobile/pair/devices',
      headers: { Origin: `http://localhost:${srv.port}` },
    });
    assert.equal(okDevices.statusCode, 200);
    assert.equal(okDevices.headers['access-control-allow-origin'], undefined);

    const okRevoke = await srv.inject({
      method: 'POST',
      url: '/api/mobile/pair/revoke',
      headers: { 'Content-Type': 'application/json', Origin: `http://127.0.0.1:${srv.port}` },
      body: JSON.stringify({ all: true }),
    });
    assert.equal(okRevoke.statusCode, 200);
    assert.equal(okRevoke.headers['access-control-allow-origin'], undefined);
  } finally {
    await srv.close();
    sb.cleanup();
  }
});

test('安全回归 3 (Minor)：readJsonBody 请求体硬上限拦截（pair/exchange 超 16 KiB 与桌面接口超 1 MiB 均返回 413）', async () => {
  const sb = makeTempSandbox();
  const srv = await startIsolatedServer(sb);
  try {
    // 1. /api/mobile/pair/exchange 超 16 KiB（带 Content-Length）-> 413
    const oversizedExchangePayload = JSON.stringify({
      code: '123456',
      deviceId: 'oom-probe',
      pad: 'A'.repeat(PAIR_EXCHANGE_MAX_BODY_BYTES + 4096),
    });
    const ex413 = await srv.inject({
      method: 'POST',
      url: '/api/mobile/pair/exchange',
      headers: { 'Content-Type': 'application/json' },
      body: oversizedExchangePayload,
    });
    assert.equal(ex413.statusCode, 413);
    assert.equal(ex413.json().ok, false);

    // 2. /api/mobile/pair/exchange 分块流式（无 Content-Length）超 16 KiB -> 同样即时中断并返回 413
    const chunked413 = await rawHttpRequest({
      port: srv.port,
      method: 'POST',
      path: '/api/mobile/pair/exchange',
      headers: { 'Content-Type': 'application/json' },
      body: oversizedExchangePayload,
      chunked: true,
    });
    assert.equal(chunked413.statusCode, 413);
    assert.equal(chunked413.json().ok, false);

    // 3. 桌面路由默认 1 MiB 上限超限 -> 413
    const overOneMib = JSON.stringify({ pad: 'B'.repeat(1024 * 1024 + 4096) });
    const desktop413 = await srv.inject({
      method: 'POST',
      url: '/api/theme/config',
      headers: { 'Content-Type': 'application/json', 'X-Sidecar-Token': srv.sideToken },
      body: overOneMib,
    });
    assert.equal(desktop413.statusCode, 413);
    assert.equal(desktop413.json().ok, false);
  } finally {
    await srv.close();
    sb.cleanup();
  }
});

function openRawUpgradeSocket({ host = '127.0.0.1', port, reqPath = '/api/mobile/acp/tunnel', headers = {}, headBytes = '' }) {
  return new Promise((resolve, reject) => {
    const socket = net.connect({ host, port });
    let buf = Buffer.alloc(0);
    let settled = false;
    let eofReached = false;
    const waiters = [];

    const checkWaiters = () => {
      for (let i = waiters.length - 1; i >= 0; i -= 1) {
        const w = waiters[i];
        if (w.predicate(buf, eofReached)) {
          clearTimeout(w.timer);
          waiters.splice(i, 1);
          w.resolve(buf);
        }
      }
    };

    socket.on('data', (chunk) => {
      buf = Buffer.concat([buf, chunk]);
      checkWaiters();
    });

    socket.on('end', () => {
      eofReached = true;
      checkWaiters();
    });

    socket.on('close', () => {
      eofReached = true;
      checkWaiters();
    });

    socket.on('error', (err) => {
      if (!settled) {
        settled = true;
        reject(err);
      }
    });

    const waitUntil = (predicate, timeoutMs = 4000) => {
      if (predicate(buf, eofReached)) return Promise.resolve(buf);
      return new Promise((resWait, rejWait) => {
        const timer = setTimeout(() => {
          rejWait(new Error(`Timed out waiting on upgrade socket. Buffered: ${buf.toString('utf8')}`));
        }, timeoutMs);
        waiters.push({ predicate, resolve: resWait, timer });
      });
    };

    socket.once('connect', async () => {
      const headerLines = [
        `GET ${reqPath} HTTP/1.1`,
        `Host: ${host}:${port}`,
        ...Object.entries(headers).map(([k, v]) => `${k}: ${v}`),
        '',
        '',
      ].join('\r\n');
      const payload = headBytes ? Buffer.concat([Buffer.from(headerLines, 'utf8'), Buffer.from(headBytes, 'utf8')]) : Buffer.from(headerLines, 'utf8');
      socket.write(payload);

      try {
        await waitUntil((b, ended) => b.indexOf('\r\n\r\n') !== -1 || ended);
        const sepIdx = buf.indexOf('\r\n\r\n');
        const headText = sepIdx >= 0 ? buf.subarray(0, sepIdx).toString('utf8') : buf.toString('utf8');
        const bodyStart = sepIdx >= 0 ? sepIdx + 4 : buf.length;
        const firstLine = headText.split('\r\n')[0] || '';
        const statusCode = Number((/^HTTP\/1\.1\s+(\d{3})/.exec(firstLine) || [])[1] || 0);
        settled = true;
        resolve({
          socket,
          statusCode,
          headText,
          getBodyBuffer: () => buf.subarray(bodyStart),
          waitForText: async (substr, timeoutMs = 4000) => {
            await waitUntil((b) => b.subarray(bodyStart).toString('utf8').includes(substr), timeoutMs);
            return buf.subarray(bodyStart).toString('utf8');
          },
          waitForClose: (timeoutMs = 4000) => waitUntil((_b, ended) => ended, timeoutMs),
          close: () => {
            try { socket.destroy(); } catch {}
          },
        });
      } catch (err) {
        if (!settled) {
          settled = true;
          try { socket.destroy(); } catch {}
          reject(err);
        }
      }
    });
  });
}

test('ACP 隧道纯函数：app_data_dir 白名单校验、resolveAgyBinary 查找顺序与 spawnAgyProcess 参数校验', () => {
  assert.equal(MAX_ACP_TUNNELS, 4);

  assert.equal(isValidAcpAppDataDir('antigravity'), true);
  assert.equal(isValidAcpAppDataDir('antigravity-beta_1.0'), true);
  assert.equal(isValidAcpAppDataDir('a'.repeat(64)), true);

  for (const bad of ['', '.', '..', '../evil', 'a..b', 'a;calc', 'a b', 'a/b', 'a\\b', 'a&calc', 'a'.repeat(65)]) {
    assert.equal(isValidAcpAppDataDir(bad), false, `app_data_dir=${bad} must be rejected`);
  }

  // 1. AGY_BIN 优先
  assert.equal(
    resolveAgyBinary({ AGY_BIN: 'C:\\custom\\agy.exe', LOCALAPPDATA: 'C:\\Users\\Demo\\AppData\\Local' }, () => true, 'win32'),
    'C:\\custom\\agy.exe',
  );
  // 2. Windows %LOCALAPPDATA%\agy\bin\agy.exe 存在则用
  const expectedWin = path.win32.join('C:\\Users\\Demo\\AppData\\Local', 'agy', 'bin', 'agy.exe');
  assert.equal(
    resolveAgyBinary(
      { LOCALAPPDATA: 'C:\\Users\\Demo\\AppData\\Local' },
      (p) => p === expectedWin,
      'win32',
    ),
    expectedWin,
  );
  // 3. 均不存在退回 'agy'
  assert.equal(
    resolveAgyBinary({ LOCALAPPDATA: 'C:\\Users\\Demo\\AppData\\Local' }, () => false, 'win32'),
    'agy',
  );

  // spawnAgyProcess 严格 shell:false / windowsHide:true / stdio pipe
  let capturedCall = null;
  spawnAgyProcess('antigravity', {
    env: { AGY_BIN: 'D:\\tools\\agy.exe' },
    spawnFn: (bin, args, opts) => {
      capturedCall = { bin, args, opts };
      return { pid: 1 };
    },
  });
  assert.deepEqual(capturedCall, {
    bin: 'D:\\tools\\agy.exe',
    args: ['acp', '--stdio', '--app-data-dir', 'antigravity'],
    opts: {
      shell: false,
      windowsHide: true,
      stdio: ['pipe', 'pipe', 'pipe'],
    },
  });
});

test('ACP 隧道安全契约与全双工通信：401/403/400/429/503、101 + head 粘包 + NDJSON 双向收发 + 零僵尸清理', async () => {
  const sb = makeTempSandbox();
  const mockAcpScript = path.join(sb.root, 'mock-acp.mjs');
  fs.writeFileSync(
    mockAcpScript,
    [
      "import readline from 'node:readline';",
      "const args = process.argv.slice(2);",
      "process.stderr.write('MOCK_ACP_STDERR_MUST_NOT_LEAK\\n');",
      "const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });",
      "rl.on('line', (line) => {",
      "  if (!line.trim()) return;",
      "  try {",
      "    const msg = JSON.parse(line);",
      "    if (msg.method === 'shutdown_now') { process.exit(0); }",
      "    process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: msg.id ?? null, result: { echoMethod: msg.method, argv: args } }) + '\\n');",
      "  } catch (e) {",
      "    process.stdout.write(JSON.stringify({ jsonrpc: '2.0', error: { message: e.message } }) + '\\n');",
      "  }",
      "});",
      "setInterval(() => {}, 60000);",
    ].join('\n'),
    'utf8',
  );

  const spawnedChildren = [];
  let simulatedMissingAgy = false;

  const srv = await startIsolatedServer(sb, {
    enableMobileLan: true,
    mobileBridgeOptions: {
      maxAcpTunnels: 2,
      resolveAgyBinary: () => 'definitely-nonexistent-agy-binary-xyz-999',
      spawnAgyProcess: (appDataDir) => {
        if (simulatedMissingAgy) {
          return spawnChild('definitely-nonexistent-agy-binary-xyz-999', ['acp', '--stdio', '--app-data-dir', appDataDir], {
            shell: false,
            windowsHide: true,
            stdio: ['pipe', 'pipe', 'pipe'],
          });
        }
        const child = spawnChild(process.execPath, [mockAcpScript, 'acp', '--stdio', '--app-data-dir', appDataDir], {
          shell: false,
          windowsHide: true,
          stdio: ['pipe', 'pipe', 'pipe'],
        });
        spawnedChildren.push(child);
        return child;
      },
    },
  });

  try {
    // 0. /healthz、/api/mobile/pair/exchange 与 /api/mobile/status 携带 acpTunnelSupported: true
    const healthRes = await srv.inject({ method: 'GET', url: '/healthz' });
    assert.equal(healthRes.statusCode, 200);
    assert.equal(healthRes.json().acpTunnelSupported, true);

    const paired = await pairMobileClient(srv, { deviceId: 'acp-phone-1', deviceName: 'ACP Phone' });
    assert.equal(paired.exchange.acpTunnelSupported, true);

    const stRes = await srv.inject({ method: 'GET', url: '/api/mobile/status', headers: paired.authHeader });
    assert.equal(stRes.statusCode, 200);
    assert.equal(stRes.json().acpTunnelSupported, true);

    // 1. 未鉴权 / 错误鉴权 / query token 均返回 401
    for (const badAuth of [
      {},
      { Authorization: `Bearer ${'f'.repeat(64)}` },
    ]) {
      const r401 = await openRawUpgradeSocket({
        port: srv.port,
        reqPath: `/api/mobile/acp/tunnel?token=${encodeURIComponent(paired.exchange.token)}`,
        headers: {
          Connection: 'Upgrade',
          Upgrade: 'gemineko-acp',
          ...badAuth,
        },
      });
      assert.equal(r401.statusCode, 401);
      await r401.waitForClose();
      assert.equal(r401.getBodyBuffer().toString('utf8'), 'Unauthorized');
      r401.close();
    }

    // 2. 非 /api/mobile/acp/tunnel 路径的 Upgrade 一律 403 Forbidden（即使带合法 Token）
    for (const forbiddenPath of ['/', '/ws', '/api/host-events', '/api/mobile/events', '/api/mobile/acp/tunnel/extra']) {
      const r403 = await openRawUpgradeSocket({
        port: srv.port,
        reqPath: forbiddenPath,
        headers: {
          ...paired.authHeader,
          Connection: 'Upgrade',
          Upgrade: 'gemineko-acp',
        },
      });
      assert.equal(r403.statusCode, 403, `Upgrade ${forbiddenPath} must return 403`);
      await r403.waitForClose();
      assert.equal(r403.getBodyBuffer().toString('utf8'), 'Forbidden');
      r403.close();
    }

    // 3. Upgrade 头不匹配 -> 400 Bad Upgrade
    const badUpgrade = await openRawUpgradeSocket({
      port: srv.port,
      reqPath: '/api/mobile/acp/tunnel',
      headers: {
        ...paired.authHeader,
        Connection: 'Upgrade',
        Upgrade: 'websocket',
      },
    });
    assert.equal(badUpgrade.statusCode, 400);
    await badUpgrade.waitForClose();
    assert.equal(badUpgrade.getBodyBuffer().toString('utf8'), 'Bad Upgrade');
    badUpgrade.close();

    // 4. 非法 app_data_dir（如 ../evil、a;calc、..）-> 400 Invalid app_data_dir
    for (const badDir of ['../evil', 'a;calc', '..', '.', 'foo..bar', 'dir with space']) {
      const badDirRes = await openRawUpgradeSocket({
        port: srv.port,
        reqPath: `/api/mobile/acp/tunnel?app_data_dir=${encodeURIComponent(badDir)}`,
        headers: {
          ...paired.authHeader,
          Connection: 'Upgrade',
          Upgrade: 'gemineko-acp',
        },
      });
      assert.equal(badDirRes.statusCode, 400, `app_data_dir=${badDir} must return 400`);
      await badDirRes.waitForClose();
      assert.equal(badDirRes.getBodyBuffer().toString('utf8'), 'Invalid app_data_dir');
      badDirRes.close();
    }

    // 5. 缺少 agy 二进制（ENOENT）-> 尚未写 101 时返回 503 Service Unavailable
    simulatedMissingAgy = true;
    const r503 = await openRawUpgradeSocket({
      port: srv.port,
      reqPath: '/api/mobile/acp/tunnel',
      headers: {
        ...paired.authHeader,
        Connection: 'Upgrade',
        Upgrade: 'gemineko-acp',
      },
    });
    assert.equal(r503.statusCode, 503);
    await r503.waitForClose();
    assert.equal(r503.getBodyBuffer().toString('utf8'), 'agy binary unavailable');
    assert.equal(srv.mobileBridge.getActiveAcpTunnelCount(), 0);
    r503.close();
    simulatedMissingAgy = false;

    // 6. 合法鉴权 + 大小写不敏感 Upgrade + head 粘包透传 + 双向 NDJSON JSON-RPC + stderr 不混入
    const initHeadFrame = `${JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize' })}\n`;
    const tunnel1 = await openRawUpgradeSocket({
      port: srv.port,
      reqPath: '/api/mobile/acp/tunnel?app_data_dir=custom-profile_1',
      headers: {
        ...paired.authHeader,
        Connection: 'Upgrade',
        Upgrade: 'GeMiNeKo-ACP',
      },
      headBytes: initHeadFrame,
    });
    assert.equal(tunnel1.statusCode, 101);
    assert.match(tunnel1.headText, /^HTTP\/1\.1 101 Switching Protocols/i);
    assert.match(tunnel1.headText, /Upgrade: gemineko-acp/i);
    assert.match(tunnel1.headText, /Connection: Upgrade/i);
    assert.equal(srv.mobileBridge.getActiveAcpTunnelCount(), 1);

    const bodyAfterHead = await tunnel1.waitForText('"id":1');
    const firstResp = JSON.parse(bodyAfterHead.trim().split('\n')[0]);
    assert.equal(firstResp.id, 1);
    assert.equal(firstResp.result.echoMethod, 'initialize');
    assert.deepEqual(firstResp.result.argv, ['acp', '--stdio', '--app-data-dir', 'custom-profile_1']);
    assert.equal(bodyAfterHead.includes('MOCK_ACP_STDERR_MUST_NOT_LEAK'), false);

    // 继续双向收发第 2 条 NDJSON 消息
    tunnel1.socket.write(`${JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'session/list' })}\n`);
    const bodyAfterSecond = await tunnel1.waitForText('"id":2');
    const lines2 = bodyAfterSecond.trim().split('\n');
    const secondResp = JSON.parse(lines2[lines2.length - 1]);
    assert.equal(secondResp.id, 2);
    assert.equal(secondResp.result.echoMethod, 'session/list');
    assert.equal(bodyAfterSecond.includes('MOCK_ACP_STDERR_MUST_NOT_LEAK'), false);

    // 7. 并发上限控制（maxAcpTunnels = 2）：第 2 条成功 101，第 3 条返回 429
    const tunnel2 = await openRawUpgradeSocket({
      port: srv.port,
      reqPath: '/api/mobile/acp/tunnel',
      headers: {
        ...paired.authHeader,
        Connection: 'Upgrade',
        Upgrade: 'gemineko-acp',
      },
      headBytes: `${JSON.stringify({ jsonrpc: '2.0', id: 10, method: 'ping' })}\n`,
    });
    assert.equal(tunnel2.statusCode, 101);
    assert.equal(srv.mobileBridge.getActiveAcpTunnelCount(), 2);
    const t2Body = await tunnel2.waitForText('"id":10');
    assert.deepEqual(JSON.parse(t2Body.trim()).result.argv, ['acp', '--stdio', '--app-data-dir', 'antigravity']);

    const r429 = await openRawUpgradeSocket({
      port: srv.port,
      reqPath: '/api/mobile/acp/tunnel',
      headers: {
        ...paired.authHeader,
        Connection: 'Upgrade',
        Upgrade: 'gemineko-acp',
      },
    });
    assert.equal(r429.statusCode, 429);
    await r429.waitForClose();
    assert.equal(r429.getBodyBuffer().toString('utf8'), 'Too many active ACP tunnels');
    r429.close();

    // 8. 客户端断连自动杀子进程（零僵尸）并释放并发槽位
    const child1 = spawnedChildren[0];
    const child1Exited = new Promise((resExit) => {
      if (child1.exitCode !== null || child1.signalCode !== null) return resExit(true);
      child1.once('exit', () => resExit(true));
    });
    tunnel1.close();
    await child1Exited;
    await new Promise((r) => setTimeout(r, 30));
    assert.equal(srv.mobileBridge.getActiveAcpTunnelCount(), 1);

    // 释放槽位后可再次建立第 3 条隧道，且 server.close() 自动关闭全部活跃隧道并杀子进程
    const tunnel3 = await openRawUpgradeSocket({
      port: srv.port,
      reqPath: '/api/mobile/acp/tunnel',
      headers: {
        ...paired.authHeader,
        Connection: 'Upgrade',
        Upgrade: 'gemineko-acp',
      },
    });
    assert.equal(tunnel3.statusCode, 101);
    assert.equal(srv.mobileBridge.getActiveAcpTunnelCount(), 2);

    const remainingChildren = spawnedChildren.slice(1);
    const remainingExited = Promise.all(
      remainingChildren.map(
        (ch) =>
          new Promise((resExit) => {
            if (ch.exitCode !== null || ch.signalCode !== null) return resExit(true);
            ch.once('exit', () => resExit(true));
          }),
      ),
    );
    await srv.close();
    await remainingExited;
    assert.equal(srv.mobileBridge.getActiveAcpTunnelCount(), 0);
    tunnel2.close();
    tunnel3.close();
  } finally {
    for (const ch of spawnedChildren) {
      try { ch.kill(); } catch {}
    }
    await srv.close();
    sb.cleanup();
  }
});

test('ACP 隧道：默认 spawn 路径 ENOENT 503 与设备吊销联动断连', async () => {
  const sb = makeTempSandbox();
  // 1. 仅注入 resolveAgyBinary（走默认 spawnChild 路径），验证找不到二进制时返回 503
  const srvNoSpawnOverride = await startIsolatedServer(sb, {
    mobileBridgeOptions: {
      resolveAgyBinary: () => 'definitely-missing-agy-default-path-999',
    },
  });
  try {
    const paired = await pairMobileClient(srvNoSpawnOverride, { deviceId: 'revoke-acp-phone', deviceName: 'Revoke Phone' });
    const r503 = await openRawUpgradeSocket({
      port: srvNoSpawnOverride.port,
      reqPath: '/api/mobile/acp/tunnel',
      headers: {
        ...paired.authHeader,
        Connection: 'Upgrade',
        Upgrade: 'gemineko-acp',
      },
    });
    assert.equal(r503.statusCode, 503);
    await r503.waitForClose();
    assert.equal(r503.getBodyBuffer().toString('utf8'), 'agy binary unavailable');
    assert.equal(srvNoSpawnOverride.mobileBridge.getActiveAcpTunnelCount(), 0);
    r503.close();
  } finally {
    await srvNoSpawnOverride.close();
  }

  // 2. 吊销已配对设备令牌时，活跃 ACP 隧道立即被断开且子进程被杀
  const mockAcpScript = path.join(sb.root, 'mock-acp-revoke.mjs');
  fs.writeFileSync(mockAcpScript, 'setInterval(() => {}, 60000);\n', 'utf8');
  let spawned = null;
  const srvRevoke = await startIsolatedServer(sb, {
    mobileBridgeOptions: {
      spawnAgyProcess: (appDataDir) => {
        spawned = spawnChild(process.execPath, [mockAcpScript, appDataDir], {
          shell: false,
          windowsHide: true,
          stdio: ['pipe', 'pipe', 'pipe'],
        });
        return spawned;
      },
    },
  });
  try {
    const paired = await pairMobileClient(srvRevoke, { deviceId: 'revoke-acp-phone-2', deviceName: 'Revoke Phone 2' });
    const tunnel = await openRawUpgradeSocket({
      port: srvRevoke.port,
      reqPath: '/api/mobile/acp/tunnel',
      headers: {
        ...paired.authHeader,
        Connection: 'Upgrade',
        Upgrade: 'gemineko-acp',
      },
    });
    assert.equal(tunnel.statusCode, 101);
    assert.equal(srvRevoke.mobileBridge.getActiveAcpTunnelCount(), 1);

    const exitedPromise = new Promise((resExit) => {
      if (spawned.exitCode !== null || spawned.signalCode !== null) return resExit(true);
      spawned.once('exit', () => resExit(true));
    });

    const revokeRes = await srvRevoke.inject({
      method: 'POST',
      url: '/api/mobile/pair/revoke',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ deviceId: 'revoke-acp-phone-2' }),
    });
    assert.equal(revokeRes.statusCode, 200);
    await exitedPromise;
    await tunnel.waitForClose();
    assert.equal(srvRevoke.mobileBridge.getActiveAcpTunnelCount(), 0);
    tunnel.close();
  } finally {
    try { spawned?.kill(); } catch {}
    await srvRevoke.close();
    sb.cleanup();
  }
});

test('远程文件只读纯函数：normalizeReadableFilePath 跨格式规范化与 isSensitiveReadablePath 硬黑名单拦截', () => {
  // 1. file:// URI、前导斜杠盘符、反斜杠与 UTF-8 %20 解码
  assert.equal(
    normalizeReadableFilePath('file:///d:/dev/Gemineko%20app/README.md', 'win32'),
    'd:\\dev\\Gemineko app\\README.md',
  );
  assert.equal(
    normalizeReadableFilePath('file:///C:/Users/Test/%E4%B8%AD%E6%96%87%20file.png', 'win32'),
    'C:\\Users\\Test\\中文 file.png',
  );
  assert.equal(
    normalizeReadableFilePath('file://localhost/d:/dev/plan.md', 'win32'),
    'd:\\dev\\plan.md',
  );
  assert.equal(
    normalizeReadableFilePath('/d:/dev/notes%20v1.md', 'win32'),
    'd:\\dev\\notes v1.md',
  );
  assert.equal(
    normalizeReadableFilePath('D:\\dev\\notes.md', 'win32'),
    'D:\\dev\\notes.md',
  );
  assert.equal(
    normalizeReadableFilePath('file:///home/user/my%20docs/plan.md', 'linux'),
    '/home/user/my docs/plan.md',
  );

  // 非法/相对/空字节/换行/UNC/混合斜杠/设备命名空间/远程主机 file:// 一律拒绝
  for (const bad of [
    '',
    '   ',
    'relative/file.md',
    '../.env',
    '/Users/foo/bar.txt',
    'C:relative.txt',
    'd:/foo\0bar.txt',
    'd:/foo%00bar.txt',
    'd:/foo\nbar.txt',
    'd:/foo%0abar.txt',
    'd:/foo%0dbar.txt',
    '\\\\evil-server\\share\\secret.txt',
    '//evil-server/share/secret.txt',
    '/\\evil-server\\share\\a.txt',
    '\\/evil-server/share/a.txt',
    'file:///\\evil-server\\share\\a.txt',
    '/%5cevil-server/share/a.txt',
    'file://localhost/%5cevil-server/share/a.txt',
    '\\\\?\\C:\\foo.txt',
    '\\\\.\\PhysicalDrive0',
    'file://evil-server/share/secret.txt',
  ]) {
    assert.equal(normalizeReadableFilePath(bad, 'win32'), '', `Expected rejection for: ${bad}`);
  }

  // 2. 敏感文件与系统目录黑名单
  const sensitiveCases = [
    'D:\\dev\\proj\\.env',
    'D:\\dev\\proj\\.env.local',
    'D:\\dev\\proj\\.env.production',
    '~/.ssh/config',
    '~/.ssh/custom_key',
    '/home/user/.ssh/id_rsa',
    '/home/user/.ssh/id_ed25519',
    '/home/user/.ssh/id_ecdsa',
    '/home/user/.ssh/id_dsa',
    'C:\\Users\\me\\.ssh\\config',
    'C:\\Users\\me\\.ssh\\custom_key',
    'C:\\Users\\me\\.aws\\credentials',
    '/home/user/.gnupg/secring.gpg',
    '/home/user/.kube/config',
    'D:\\certs\\server.pem',
    'D:\\certs\\private.key',
    'D:\\certs\\client.p12',
    'D:\\certs\\cert.pfx',
    'D:\\vault\\main.kdbx',
    'D:\\vault\\trust.jks',
    'C:\\Users\\me\\.gemini\\antigravity-oauth-token',
    'C:\\Users\\me\\.gemini\\antigravity-oauth-token.json',
    'C:\\Users\\me\\runtime-endpoint.json',
    'C:\\Users\\me\\mobile-bridge-state.json',
    'C:\\Users\\me\\auth.json',
    'C:\\Users\\me\\credentials.json',
    'C:\\Users\\me\\.credentials.json',
    'C:\\Users\\me\\oauth_creds.json',
    'C:\\Users\\me\\secrets.json',
    'C:\\Users\\me\\AppData\\Roaming\\Antigravity\\User\\globalStorage\\state.vscdb',
    '/home/user/.netrc',
    '/home/user/.npmrc',
    '/home/user/.pypirc',
    '/home/user/.git-credentials',
    'C:\\Users\\me\\AppData\\Local\\Google\\Chrome\\User Data\\Default\\Cookies',
    'C:\\Users\\me\\AppData\\Local\\Google\\Chrome\\User Data\\Default\\Login Data',
    'C:\\Users\\me\\AppData\\Local\\Google\\Chrome\\User Data\\Default\\Web Data',
    'C:\\Users\\me\\AppData\\Local\\Google\\Chrome\\User Data\\Local State',
    'D:\\backup\\.env\\readme.txt',
    'C:\\Windows\\System32\\drivers\\etc\\hosts',
    'C:\\Windows\\SysWOW64\\cmd.exe',
    'C:\\Windows\\NTDS\\ntds.dit',
    '/etc/shadow',
    '/etc/gshadow',
    '/etc/sudoers',
    '/etc/sudoers.d/wheel',
    '/proc/self/environ',
    '/sys/class/net/eth0/address',
  ];
  for (const p of sensitiveCases) {
    assert.equal(isSensitiveReadablePath(p), true, `Expected sensitive block for: ${p}`);
  }

  const safeCases = [
    'D:\\dev\\Gemineko app\\README.md',
    'D:\\dev\\Gemineko app\\src\\auth-helper.ts',
    'D:\\dev\\Gemineko app\\docs\\cookies-policy.md',
    'D:\\dev\\Gemineko app\\env-example.txt',
    'D:\\dev\\Gemineko app\\src\\sys\\helper.rs',
  ];
  for (const p of safeCases) {
    assert.equal(isSensitiveReadablePath(p), false, `Expected safe allow for: ${p}`);
  }
});

test('远程只读文件与图片接口 (/api/mobile/fs/read & /raw)：鉴权、解码、行切片、截断、二进制、ETag 流式与敏感/符号链接拦截', async () => {
  const sb = makeTempSandbox();
  const docsDir = path.join(sb.root, 'my docs');
  fs.mkdirSync(docsDir, { recursive: true });

  const mdPath = path.join(docsDir, '设计 方案.md');
  fs.writeFileSync(mdPath, '# 标题\n第2行内容\n第3行内容\n第4行内容\n', 'utf8');

  const pngPath = path.join(docsDir, 'preview image.png');
  const pngBytes = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52]);
  fs.writeFileSync(pngPath, pngBytes);

  const svgPath = path.join(docsDir, 'diagram.svg');
  fs.writeFileSync(svgPath, '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"></svg>', 'utf8');

  const binPath = path.join(docsDir, 'blob.bin');
  fs.writeFileSync(binPath, Buffer.from([0x41, 0x42, 0x00, 0x43, 0x44]));

  const hugeTextPath = path.join(docsDir, 'huge.log');
  const hugeLine = `${'A'.repeat(1023)}\n`;
  fs.writeFileSync(hugeTextPath, hugeLine.repeat(2100), 'utf8'); // > 2 MiB

  const hugePngPath = path.join(docsDir, 'huge.png');
  fs.writeFileSync(hugePngPath, Buffer.alloc(0));
  fs.truncateSync(hugePngPath, READABLE_IMAGE_MAX_BYTES + 1);

  // 敏感文件与指向敏感文件的符号链接
  const envPath = path.join(docsDir, '.env');
  fs.writeFileSync(envPath, 'SECRET=123456\n', 'utf8');
  const sshKeyPath = path.join(docsDir, 'id_ed25519');
  fs.writeFileSync(sshKeyPath, 'PRIVATE KEY\n', 'utf8');
  const oauthPath = path.join(docsDir, 'antigravity-oauth-token');
  fs.writeFileSync(oauthPath, 'oauth-secret\n', 'utf8');
  const authJsonPath = path.join(docsDir, 'auth.json');
  fs.writeFileSync(authJsonPath, '{"token":"x"}\n', 'utf8');
  const runtimeEndpointPath = path.join(docsDir, 'runtime-endpoint.json');
  fs.writeFileSync(runtimeEndpointPath, '{"token":"desktop-admin"}\n', 'utf8');
  const mobileBridgeStatePath = path.join(docsDir, 'mobile-bridge-state.json');
  fs.writeFileSync(mobileBridgeStatePath, '{"devices":{}}\n', 'utf8');
  const dotCredsPath = path.join(docsDir, '.credentials.json');
  fs.writeFileSync(dotCredsPath, '{"secret":"x"}\n', 'utf8');
  const oauthCredsPath = path.join(docsDir, 'oauth_creds.json');
  fs.writeFileSync(oauthCredsPath, '{"refresh_token":"x"}\n', 'utf8');
  const stateVscdbPath = path.join(docsDir, 'state.vscdb');
  fs.writeFileSync(stateVscdbPath, 'SQLite format 3\n', 'utf8');
  const sshDir = path.join(sb.root, '.ssh');
  fs.mkdirSync(sshDir, { recursive: true });
  const sshConfigPath = path.join(sshDir, 'config');
  fs.writeFileSync(sshConfigPath, 'Host prod\n', 'utf8');
  const sshCustomKeyPath = path.join(sshDir, 'custom_key');
  fs.writeFileSync(sshCustomKeyPath, 'CUSTOM PRIVATE KEY\n', 'utf8');
  const awsDir = path.join(sb.root, '.aws');
  fs.mkdirSync(awsDir, { recursive: true });
  const awsCredsPath = path.join(awsDir, 'credentials');
  fs.writeFileSync(awsCredsPath, '[default]\n', 'utf8');
  const gnupgDir = path.join(sb.root, '.gnupg');
  fs.mkdirSync(gnupgDir, { recursive: true });
  const gnupgRingPath = path.join(gnupgDir, 'secring.gpg');
  fs.writeFileSync(gnupgRingPath, 'gpg-secret\n', 'utf8');
  const kubeDir = path.join(sb.root, '.kube');
  fs.mkdirSync(kubeDir, { recursive: true });
  const kubeConfigPath = path.join(kubeDir, 'config');
  fs.writeFileSync(kubeConfigPath, 'apiVersion: v1\n', 'utf8');

  let envSymlinkPath = '';
  let envSymlinkCreated = false;
  try {
    envSymlinkPath = path.join(docsDir, 'innocent-readme.md');
    fs.symlinkSync(envPath, envSymlinkPath, 'file');
    envSymlinkCreated = true;
  } catch {
    // 若无文件符号链接权限，退化使用 Windows directory junction（无需管理员权限）测试目录符号链接逃逸
    const secretSubDir = path.join(sb.root, 'secret-holder');
    fs.mkdirSync(secretSubDir, { recursive: true });
    fs.writeFileSync(path.join(secretSubDir, 'nested.txt'), 'SECRET=1\n', 'utf8');
    const junctionDir = path.join(docsDir, 'safe-alias');
    try {
      fs.symlinkSync(secretSubDir, junctionDir, 'junction');
      // junction 目标不在黑名单中时仅验证 realpath 解析；再测指向 .env 同目录内的 file symlink 若失败则跳过文件符号链接
      fs.rmSync(junctionDir, { recursive: true, force: true });
    } catch {}
  }

  const srv = await startIsolatedServer(sb);
  try {
    const paired = await pairMobileClient(srv, { deviceId: 'fs-phone-1', deviceName: 'FS Phone' });

    // 1. 未带 Token 与 query token（非 /events）一律 401
    for (const ep of [
      `/api/mobile/fs/read?path=${encodeURIComponent(mdPath)}`,
      `/api/mobile/fs/read?path=${encodeURIComponent(mdPath)}&token=${encodeURIComponent(paired.exchange.token)}`,
      `/api/mobile/fs/raw?path=${encodeURIComponent(pngPath)}`,
      `/api/mobile/fs/raw?path=${encodeURIComponent(pngPath)}&token=${encodeURIComponent(paired.exchange.token)}`,
    ]) {
      const r401 = await srv.inject({ method: 'GET', url: ep });
      assert.equal(r401.statusCode, 401, `${ep} without Bearer header must return 401`);
    }

    // 2. 正常读取 .md（file:///d:/... + %20 与 UTF-8 中文编码）+ 行号切片与越界 clamp
    const mdFileUri = `file:///${mdPath.replace(/\\/g, '/').replace(/^\/+/, '').split('/').map(encodeURIComponent).join('/').replace(/^([a-zA-Z])%3A/i, '$1:')}`;
    const readFull = await srv.inject({
      method: 'GET',
      url: `/api/mobile/fs/read?path=${encodeURIComponent(mdFileUri)}`,
      headers: paired.authHeader,
    });
    assert.equal(readFull.statusCode, 200);
    const fullJson = readFull.json();
    assert.equal(fullJson.ok, true);
    assert.equal(fullJson.path, fs.realpathSync(mdPath));
    assert.equal(fullJson.name, '设计 方案.md');
    assert.equal(fullJson.isMarkdown, true);
    assert.equal(fullJson.isImage, false);
    assert.equal(fullJson.isBinary, false);
    assert.equal(fullJson.mime, 'text/markdown; charset=utf-8');
    assert.equal(fullJson.totalLines, 4);
    assert.equal(fullJson.startLine, 1);
    assert.equal(fullJson.endLine, 4);
    assert.equal(fullJson.truncated, false);
    assert.equal(fullJson.content, '# 标题\n第2行内容\n第3行内容\n第4行内容');

    const readSlice = await srv.inject({
      method: 'GET',
      url: `/api/mobile/fs/read?path=${encodeURIComponent(mdPath)}&startLine=2&endLine=3`,
      headers: paired.authHeader,
    });
    assert.equal(readSlice.statusCode, 200);
    assert.equal(readSlice.json().startLine, 2);
    assert.equal(readSlice.json().endLine, 3);
    assert.equal(readSlice.json().content, '第2行内容\n第3行内容');

    const slashPrefixedMdPath = mdPath.replace(/\\/g, '/').replace(/^(?!\/)/, '/');
    const readClamp = await srv.inject({
      method: 'GET',
      url: `/api/mobile/fs/read?path=${encodeURIComponent(slashPrefixedMdPath)}&startLine=0&endLine=999`,
      headers: paired.authHeader,
    });
    assert.equal(readClamp.statusCode, 200);
    assert.equal(readClamp.json().startLine, 1);
    assert.equal(readClamp.json().endLine, 4);
    assert.equal(readClamp.json().totalLines, 4);

    // 3. 超 2 MiB 文本文件截断为前 512 KiB 且 truncated: true
    const readHuge = await srv.inject({
      method: 'GET',
      url: `/api/mobile/fs/read?path=${encodeURIComponent(hugeTextPath)}`,
      headers: paired.authHeader,
    });
    assert.equal(readHuge.statusCode, 200);
    const hugeJson = readHuge.json();
    assert.equal(hugeJson.ok, true);
    assert.ok(hugeJson.size > READABLE_TEXT_MAX_BYTES);
    assert.equal(hugeJson.truncated, true);
    assert.equal(Buffer.byteLength(hugeJson.content, 'utf8') <= READABLE_TEXT_TRUNCATED_BYTES, true);
    assert.ok(hugeJson.totalLines >= 500);

    // 4. 二进制文件与图片元信息（/fs/read 不吐图片或二进制正文）
    const readBin = await srv.inject({
      method: 'GET',
      url: `/api/mobile/fs/read?path=${encodeURIComponent(binPath)}`,
      headers: paired.authHeader,
    });
    assert.equal(readBin.statusCode, 200);
    assert.equal(readBin.json().isBinary, true);
    assert.equal(readBin.json().isImage, false);
    assert.equal(readBin.json().content, '');
    assert.equal(readBin.json().totalLines, 0);

    const readPngMeta = await srv.inject({
      method: 'GET',
      url: `/api/mobile/fs/read?path=${encodeURIComponent(pngPath)}`,
      headers: paired.authHeader,
    });
    assert.equal(readPngMeta.statusCode, 200);
    assert.equal(readPngMeta.json().isImage, true);
    assert.equal(readPngMeta.json().isBinary, true);
    assert.equal(readPngMeta.json().mime, 'image/png');
    assert.equal(readPngMeta.json().content, '');
    assert.equal(readPngMeta.json().totalLines, 0);

    const readSvgMeta = await srv.inject({
      method: 'GET',
      url: `/api/mobile/fs/read?path=${encodeURIComponent(svgPath)}`,
      headers: paired.authHeader,
    });
    assert.equal(readSvgMeta.statusCode, 200);
    assert.equal(readSvgMeta.json().isImage, false);
    assert.equal(readSvgMeta.json().isBinary, false);
    assert.equal(readSvgMeta.json().totalLines, 1);
    assert.equal(readSvgMeta.json().startLine, 1);
    assert.equal(readSvgMeta.json().endLine, 1);
    assert.equal(readSvgMeta.json().content, '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"></svg>');

    // 5. /api/mobile/fs/raw 图片流式读取 + ETag/304 + 415 非图片(.md/.svg) + 413 超 15 MiB
    const pngFileUri = `file:///${pngPath.replace(/\\/g, '/').replace(/^\/+/, '').split('/').map(encodeURIComponent).join('/').replace(/^([a-zA-Z])%3A/i, '$1:')}`;
    const rawResp = await fetch(`${srv.origin}/api/mobile/fs/raw?path=${encodeURIComponent(pngFileUri)}`, {
      headers: paired.authHeader,
    });
    assert.equal(rawResp.status, 200);
    assert.equal(rawResp.headers.get('content-type'), 'image/png');
    assert.equal(rawResp.headers.get('content-length'), String(pngBytes.length));
    assert.equal(rawResp.headers.get('cache-control'), 'private, max-age=60');
    const rawEtag = rawResp.headers.get('etag');
    assert.match(rawEtag, /^"[0-9a-f]{64}"$/);
    assert.ok(Buffer.from(await rawResp.arrayBuffer()).equals(pngBytes));

    const raw304 = await fetch(`${srv.origin}/api/mobile/fs/raw?path=${encodeURIComponent(pngPath)}`, {
      headers: { ...paired.authHeader, 'If-None-Match': rawEtag },
    });
    assert.equal(raw304.status, 304);

    const raw415 = await srv.inject({
      method: 'GET',
      url: `/api/mobile/fs/raw?path=${encodeURIComponent(mdPath)}`,
      headers: paired.authHeader,
    });
    assert.equal(raw415.statusCode, 415);

    const rawSvg415 = await srv.inject({
      method: 'GET',
      url: `/api/mobile/fs/raw?path=${encodeURIComponent(svgPath)}`,
      headers: paired.authHeader,
    });
    assert.equal(rawSvg415.statusCode, 415);

    const raw413 = await srv.inject({
      method: 'GET',
      url: `/api/mobile/fs/raw?path=${encodeURIComponent(hugePngPath)}`,
      headers: paired.authHeader,
    });
    assert.equal(raw413.statusCode, 413);

    // 6. 目录 400 / 不存在 404 / 相对路径 400 / 混合斜杠与编码 UNC 绕过 400
    const dirRes = await srv.inject({
      method: 'GET',
      url: `/api/mobile/fs/read?path=${encodeURIComponent(docsDir)}`,
      headers: paired.authHeader,
    });
    assert.equal(dirRes.statusCode, 400);

    const missingRes = await srv.inject({
      method: 'GET',
      url: `/api/mobile/fs/read?path=${encodeURIComponent(path.join(docsDir, 'does-not-exist.md'))}`,
      headers: paired.authHeader,
    });
    assert.equal(missingRes.statusCode, 404);

    const relRes = await srv.inject({
      method: 'GET',
      url: '/api/mobile/fs/read?path=relative%2Ffile.md',
      headers: paired.authHeader,
    });
    assert.equal(relRes.statusCode, 400);

    for (const uncBypass of [
      '/\\evil-server\\share\\a.txt',
      '\\/evil-server/share/a.txt',
      'file:///\\evil-server\\share\\a.txt',
      '/%5cevil-server/share/a.txt',
      'file://localhost/%5cevil-server/share/a.txt',
      '\\\\?\\C:\\foo.txt',
    ]) {
      const uncRes = await srv.inject({
        method: 'GET',
        url: `/api/mobile/fs/read?path=${encodeURIComponent(uncBypass)}`,
        headers: paired.authHeader,
      });
      assert.equal(uncRes.statusCode, 400, `Expected 400 rejection for UNC bypass: ${uncBypass}`);
    }

    // 7. 硬性敏感文件与系统目录黑名单拦截（403）
    const forbiddenTargets = [
      envPath,
      sshKeyPath,
      oauthPath,
      authJsonPath,
      runtimeEndpointPath,
      mobileBridgeStatePath,
      dotCredsPath,
      oauthCredsPath,
      stateVscdbPath,
      sshConfigPath,
      sshCustomKeyPath,
      '~/.ssh/config',
      '~/.ssh/custom_key',
      awsCredsPath,
      gnupgRingPath,
      kubeConfigPath,
      'C:\\Windows\\System32\\drivers\\etc\\hosts',
      '/etc/shadow',
      '/proc/self/environ',
      ...(envSymlinkCreated ? [envSymlinkPath] : []),
    ];
    for (const target of forbiddenTargets) {
      for (const endpoint of ['/api/mobile/fs/read', '/api/mobile/fs/raw']) {
        const res403 = await srv.inject({
          method: 'GET',
          url: `${endpoint}?path=${encodeURIComponent(target)}`,
          headers: paired.authHeader,
        });
        assert.equal(res403.statusCode, 403, `${endpoint} must deny ${target} with 403`);
        assert.deepEqual(res403.json(), {
          ok: false,
          error: 'Access denied: sensitive file or system path',
        });
      }
    }

    // 明确断言符号链接指向 .env 在本机已真实执行校验（或用 junction 兜底验证 realpathSync 拦截）
    if (!envSymlinkCreated) {
      const junctionTargetDir = path.join(sb.root, 'real-secrets');
      const junctionEnvDir = path.join(junctionTargetDir, '.env');
      fs.mkdirSync(junctionEnvDir, { recursive: true });
      const nestedFile = path.join(junctionEnvDir, 'token.txt');
      fs.writeFileSync(nestedFile, 'SECRET=1\n', 'utf8');
      const safeLinkDir = path.join(docsDir, 'innocent-link-dir');
      fs.symlinkSync(junctionEnvDir, safeLinkDir, 'junction');
      const viaJunction = await srv.inject({
        method: 'GET',
        url: `/api/mobile/fs/read?path=${encodeURIComponent(path.join(safeLinkDir, 'token.txt'))}`,
        headers: paired.authHeader,
      });
      assert.equal(viaJunction.statusCode, 403);
      assert.deepEqual(viaJunction.json(), {
        ok: false,
        error: 'Access denied: sensitive file or system path',
      });
    }
  } finally {
    await srv.close();
    sb.cleanup();
  }
});

test('mobile-bridge 控件商店目录与单体下载接口 (/api/mobile/widgets/catalog & download/:id)：鉴权、精准体积、GWIDGET1 无损还原与防穿越', async () => {
  assert.equal(isValidWidgetDownloadId('official-ms-element-matrix'), true);
  assert.equal(isValidWidgetDownloadId('Custom_Widget-v1'), true);
  assert.equal(isValidWidgetDownloadId('a'.repeat(64)), true);
  assert.equal(isValidWidgetDownloadId('a'.repeat(65)), false);
  assert.equal(isValidWidgetDownloadId('Custom.Widget_v1'), false);
  assert.equal(isValidWidgetDownloadId('a.b'), false);
  assert.equal(isValidWidgetDownloadId('a'), false);
  assert.equal(isValidWidgetDownloadId('..'), false);
  assert.equal(isValidWidgetDownloadId('a..b'), false);
  assert.equal(isValidWidgetDownloadId('../etc/passwd'), false);
  assert.equal(isValidWidgetDownloadId('foo/bar'), false);
  assert.equal(isValidWidgetDownloadId('bad$id'), false);

  const sb = makeTempSandbox();
  const srv = await startIsolatedServer(sb);
  try {
    // 1. 未鉴权与 query token 均返回 401（禁 query token）
    for (const url of [
      '/api/mobile/widgets/catalog',
      '/api/mobile/widgets/download/official-ms-element-matrix',
    ]) {
      const noAuth = await srv.inject({ method: 'GET', url });
      assert.equal(noAuth.statusCode, 401);
    }

    const paired = await pairMobileClient(srv, { deviceId: 'widget-store-phone', deviceName: 'Pixel Widget' });
    const qTok = paired.exchange.token;
    for (const url of [
      `/api/mobile/widgets/catalog?token=${encodeURIComponent(qTok)}`,
      `/api/mobile/widgets/download/official-ms-element-matrix?token=${encodeURIComponent(qTok)}`,
    ]) {
      const queryAuth = await srv.inject({ method: 'GET', url });
      assert.equal(queryAuth.statusCode, 401, `${url} must reject query token`);
    }

    // 安装一个用户自定义扩展控件，验证目录会合并官方 + 用户已安装包
    const customPack = {
      schemaVersion: 1,
      kind: 'widget-pack',
      id: 'mobile-custom-download',
      slot: 'turn-navigator',
      name: '移动端下载验证导航',
      version: '1.2.3',
      scheme: 'auto',
      renderer: 'prism-capsule',
      description: '用于验证目录查询与 GWIDGET1 无损下载还原的测试包',
      tokens: { '--gk-nav-accent': '#38BDF8' },
      customCss: '.gk-turn-nav { border-radius: 14px; }',
    };
    const encodedCustom = encodeWidgetShareCode(customPack);
    assert.equal(encodedCustom.ok, true);
    const installRes = await srv.inject({
      method: 'PUT',
      url: '/api/mobile/sync/widgets',
      headers: { ...paired.authHeader, 'Content-Type': 'application/json' },
      body: JSON.stringify({ shareCode: encodedCustom.shareCode }),
    });
    assert.equal(installRes.statusCode, 200);

    // 2. GET /api/mobile/widgets/catalog 合法返回非空 packages 与准确 sizeBytes
    const catalogRes = await srv.inject({
      method: 'GET',
      url: '/api/mobile/widgets/catalog',
      headers: paired.authHeader,
    });
    assert.equal(catalogRes.statusCode, 200);
    const catalogJson = catalogRes.json();
    assert.equal(catalogJson.ok, true);
    assert.ok(Array.isArray(catalogJson.packages));
    assert.ok(catalogJson.packages.length >= 39);

    const officialCatalogItem = catalogJson.packages.find((p) => p.id === 'official-ms-element-matrix');
    assert.ok(officialCatalogItem, 'catalog must include official-ms-element-matrix');
    assert.equal(officialCatalogItem.slot, 'model-selector');
    assert.equal(typeof officialCatalogItem.name, 'string');
    assert.equal(typeof officialCatalogItem.description, 'string');
    assert.equal(typeof officialCatalogItem.version, 'string');
    assert.ok(Number.isInteger(officialCatalogItem.sizeBytes) && officialCatalogItem.sizeBytes > 0);

    const customCatalogItem = catalogJson.packages.find((p) => p.id === 'mobile-custom-download');
    assert.ok(customCatalogItem, 'catalog must include user-installed custom widget pack');
    assert.equal(customCatalogItem.slot, 'turn-navigator');
    assert.equal(customCatalogItem.version, '1.2.3');
    assert.ok(Number.isInteger(customCatalogItem.sizeBytes) && customCatalogItem.sizeBytes > 0);

    // 3. GET /api/mobile/widgets/download/:id 单体下载（官方包 + 用户包）与 GWIDGET1 无损还原
    const dlOfficialRes = await srv.inject({
      method: 'GET',
      url: '/api/mobile/widgets/download/official-ms-element-matrix',
      headers: paired.authHeader,
    });
    assert.equal(dlOfficialRes.statusCode, 200);
    const dlOfficial = dlOfficialRes.json();
    assert.equal(dlOfficial.ok, true);
    assert.equal(dlOfficial.package.id, 'official-ms-element-matrix');
    assert.equal(dlOfficial.package.slot, 'model-selector');
    assert.equal(dlOfficial.package.sizeBytes, officialCatalogItem.sizeBytes);
    assert.equal(
      dlOfficial.package.sizeBytes,
      Buffer.byteLength(JSON.stringify(dlOfficial.package.pack), 'utf8'),
    );
    assert.ok(dlOfficial.package.sizeBytes <= MAX_WIDGET_DOWNLOAD_BYTES);
    assert.ok(dlOfficial.package.shareCode.startsWith('GWIDGET1:'));
    const decodedOfficial = decodeWidgetShareCode(dlOfficial.package.shareCode);
    assert.equal(decodedOfficial.ok, true);
    assert.equal(decodedOfficial.pack.slot, dlOfficial.package.pack.slot);
    assert.equal(decodedOfficial.pack.name, dlOfficial.package.pack.name);
    assert.equal(decodedOfficial.pack.renderer, dlOfficial.package.pack.renderer);

    const dlCustomRes = await srv.inject({
      method: 'GET',
      url: '/api/mobile/widgets/download/mobile-custom-download',
      headers: paired.authHeader,
    });
    assert.equal(dlCustomRes.statusCode, 200);
    const dlCustom = dlCustomRes.json();
    assert.equal(dlCustom.ok, true);
    assert.equal(dlCustom.package.id, 'mobile-custom-download');
    assert.equal(dlCustom.package.slot, 'turn-navigator');
    assert.equal(dlCustom.package.version, '1.2.3');
    assert.equal(dlCustom.package.sizeBytes, customCatalogItem.sizeBytes);
    assert.equal(
      dlCustom.package.sizeBytes,
      Buffer.byteLength(JSON.stringify(dlCustom.package.pack), 'utf8'),
    );
    assert.ok(dlCustom.package.shareCode.startsWith('GWIDGET1:'));
    const decodedCustom = decodeWidgetShareCode(dlCustom.package.shareCode);
    assert.equal(decodedCustom.ok, true);
    assert.deepEqual(decodedCustom.pack, dlCustom.package.pack);

    // 4. 非法 ID 返回 400（防路径穿越与格式校验，使用 rawHttpRequest 避免 fetch 客户端预先消解 ..）
    const invalidPaths = [
      '/api/mobile/widgets/download/',
      '/api/mobile/widgets/download/x',
      '/api/mobile/widgets/download/a.b',
      '/api/mobile/widgets/download/Custom.Widget_v1',
      '/api/mobile/widgets/download/a..b',
      '/api/mobile/widgets/download/..%2Fetc%2Fpasswd',
      '/api/mobile/widgets/download/%2e%2e',
      '/api/mobile/widgets/download/../../etc/passwd',
      '/api/mobile/widgets/download/foo/bar',
      '/api/mobile/widgets/download/bad$id',
      `/api/mobile/widgets/download/${'a'.repeat(65)}`,
    ];
    for (const invalidUrl of invalidPaths) {
      const badRes = await rawHttpRequest({
        port: srv.port,
        method: 'GET',
        path: invalidUrl,
        headers: paired.authHeader,
      });
      assert.equal(badRes.statusCode, 400, `Expected 400 for invalid widget id path: ${invalidUrl}`);
      assert.equal(badRes.json().ok, false);
    }

    // 5. 不存在 ID（含 native）返回 404 widget_pack_not_found
    for (const missingId of ['nonexistent-widget-404', 'native']) {
      const missingRes = await srv.inject({
        method: 'GET',
        url: `/api/mobile/widgets/download/${missingId}`,
        headers: paired.authHeader,
      });
      assert.equal(missingRes.statusCode, 404);
      assert.deepEqual(missingRes.json(), {
        ok: false,
        error: 'widget_pack_not_found',
      });
    }

    // 6. 超 64 KiB 异常巨包返回 413 widget_pack_too_large
    const hugeTokens = {};
    for (let i = 0; i < 450; i += 1) {
      hugeTokens[`--gk-huge-token-${i}`] = `var(--base-${'x'.repeat(140)})`;
    }
    const hugePackPath = path.join(sb.widgetPacksDir, 'huge-widget-pack.json');
    fs.mkdirSync(sb.widgetPacksDir, { recursive: true });
    fs.writeFileSync(
      hugePackPath,
      JSON.stringify({
        schemaVersion: 1,
        kind: 'widget-pack',
        id: 'huge-widget-pack',
        slot: 'turn-navigator',
        name: '异常巨包测试',
        version: '1.0.0',
        scheme: 'auto',
        renderer: 'prism-capsule',
        tokens: hugeTokens,
      }),
      'utf8',
    );
    const hugeRes = await srv.inject({
      method: 'GET',
      url: '/api/mobile/widgets/download/huge-widget-pack',
      headers: paired.authHeader,
    });
    assert.equal(hugeRes.statusCode, 413);
    assert.deepEqual(hugeRes.json(), {
      ok: false,
      error: 'widget_pack_too_large',
    });
  } finally {
    await srv.close();
    sb.cleanup();
  }
});

test('多设备兼容 (Issue #52)：两台旧版占位 deviceId=gemineko-android 同时配对互不踢掉线，独立 deviceId 重配仍原地刷新', async () => {
  const sb = makeTempSandbox();
  const srv = await startIsolatedServer(sb);
  let sse1 = null;
  let sse2 = null;
  try {
    // 1. 第一台设备用历史默认 gemineko-android 配对并建立 SSE
    const dev1 = await pairMobileClient(srv, { deviceId: 'gemineko-android', deviceName: 'Gemineko Android' });
    assert.equal(dev1.exchange.deviceId, 'gemineko-android');
    assert.equal(dev1.exchange.isAdmin, true);
    sse1 = await openSseStream(`${srv.origin}/api/mobile/events`, dev1.authHeader);
    const hello1 = await sse1.waitForEvent((e) => e.event === 'hello');
    assert.equal(hello1.data.deviceId, 'gemineko-android');

    // 2. 第二台设备（未升级旧版）同样发 gemineko-android 配对 -> 自动分配独立 ID，绝不覆盖/踢掉设备 1
    const dev2 = await pairMobileClient(srv, { deviceId: 'gemineko-android', deviceName: 'Gemineko Android' });
    assert.notEqual(dev2.exchange.deviceId, 'gemineko-android');
    assert.match(dev2.exchange.deviceId, /^mob-[0-9a-f]+$/);
    assert.equal(dev2.exchange.isAdmin, false);

    // 3. 验证设备 1 的令牌与 SSE 均未失效，设备 2 也可同时建连
    const status1 = await srv.inject({
      method: 'GET',
      url: '/api/mobile/status',
      headers: dev1.authHeader,
    });
    assert.equal(status1.statusCode, 200);
    assert.equal(status1.json().isAdmin, true);

    const status2 = await srv.inject({
      method: 'GET',
      url: '/api/mobile/status',
      headers: dev2.authHeader,
    });
    assert.equal(status2.statusCode, 200);
    assert.equal(status2.json().isAdmin, false);

    sse2 = await openSseStream(`${srv.origin}/api/mobile/events`, dev2.authHeader);
    const hello2 = await sse2.waitForEvent((e) => e.event === 'hello');
    assert.equal(hello2.data.deviceId, dev2.exchange.deviceId);

    const listRes = await srv.inject({ method: 'GET', url: '/api/mobile/pair/devices' });
    assert.equal(listRes.statusCode, 200);
    assert.equal(listRes.json().devices.length, 2);

    // 4. 独立唯一 ID（如新版客户端 UUID）重复配对同一台设备时，仍原地刷新并踢掉自己的旧连接
    const uniqueA = await pairMobileClient(srv, { deviceId: 'gemineko-unique-uuid-1', deviceName: 'Xiaomi Pad' });
    assert.equal(uniqueA.exchange.deviceId, 'gemineko-unique-uuid-1');
    const uniqueARefresh = await pairMobileClient(srv, { deviceId: 'gemineko-unique-uuid-1', deviceName: 'Xiaomi Pad' });
    assert.equal(uniqueARefresh.exchange.deviceId, 'gemineko-unique-uuid-1');
    assert.notEqual(uniqueARefresh.exchange.token, uniqueA.exchange.token);
    const staleStatus = await srv.inject({
      method: 'GET',
      url: '/api/mobile/status',
      headers: uniqueA.authHeader,
    });
    assert.equal(staleStatus.statusCode, 401);
  } finally {
    sse1?.close();
    sse2?.close();
    await srv.close();
    sb.cleanup();
  }
});

test('属性测试 (Issue #52)：resolvePairExchangeDeviceId 永不覆盖已占用的历史占位 ID 且保留独立合法 ID', () => {
  // 确定性 Mulberry32 PRNG（种子固定，失败可精确复现）
  let seed = 0x52a1c907;
  const nextU32 = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return (t ^ (t >>> 14)) >>> 0;
  };
  const nextInt = (max) => nextU32() % max;

  const placeholders = ['gemineko-android', 'gemineko-mobile', 'GEMINEKO-ANDROID'];
  const badIds = ['', '  ', 'a', 'bad id with space', 'bad/slash', 'x'.repeat(81)];
  const alphabet = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789._:-';

  for (let round = 0; round < 120; round += 1) {
    const existingCount = nextInt(5);
    const existing = [];
    for (let i = 0; i < existingCount; i += 1) {
      if (i === 0 && nextInt(2) === 0) {
        existing.push({ deviceId: placeholders[nextInt(placeholders.length)] });
      } else {
        existing.push({ deviceId: `gemineko-dev-${round}-${i}` });
      }
    }
    const existingSet = new Set(existing.map((d) => d.deviceId));

    const kind = nextInt(3);
    let candidate = '';
    if (kind === 0) {
      candidate = placeholders[nextInt(placeholders.length)];
    } else if (kind === 1) {
      candidate = badIds[nextInt(badIds.length)];
    } else {
      const len = 4 + nextInt(20);
      for (let k = 0; k < len; k += 1) {
        candidate += alphabet[nextInt(alphabet.length)];
      }
      if (placeholders.includes(candidate.toLowerCase())) {
        candidate = `uniq-${candidate}`;
      }
    }

    let seq = 0;
    const out = resolvePairExchangeDeviceId(
      candidate,
      existing,
      () => `mob-seed-${round}-${++seq}`,
    );

    assert.match(out, /^[a-zA-Z0-9._:-]{2,80}$/, `seed=${seed} candidate=${candidate} out=${out}`);
    if (kind === 0) {
      const hasSameExact = existingSet.has(candidate);
      if (hasSameExact) {
        assert.equal(existingSet.has(out), false, `占位 ID 已被占用时绝不可碰撞覆盖 (out=${out})`);
      } else {
        assert.equal(out, candidate);
      }
    } else if (kind === 1) {
      assert.equal(existingSet.has(out), false);
    } else {
      assert.equal(out, candidate);
    }
  }
});
