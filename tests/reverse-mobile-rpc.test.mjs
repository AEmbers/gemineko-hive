import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  APK_PUSH_MAX_DOWNLOADS,
  APK_PUSH_TOKEN_TTL_MS,
  MAX_APK_PUSH_BYTES,
  createReverseRpcPayload,
  resolveTargetMobileDevice,
  validateApkPushFileMeta,
} from '../src/sidecar/mobile-bridge.mjs';
import { createHiveSidecarServer } from '../src/sidecar/server.mjs';

/**
 * 确定性 Mulberry32 PRNG，用于可复现的属性测试。
 */
function createSeededPrng(seed = 0x5f3759df) {
  let state = seed >>> 0;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    seed,
    next,
    int(min, max) {
      return Math.floor(next() * (max - min + 1)) + min;
    },
    pick(arr) {
      return arr[Math.floor(next() * arr.length)];
    },
    bool() {
      return next() < 0.5;
    },
    ident(len = 8) {
      const chars = 'abcdefghijklmnopqrstuvwxyz0123456789_-';
      let out = '';
      for (let i = 0; i < len; i += 1) out += chars[Math.floor(next() * chars.length)];
      return out;
    },
  };
}

function makeTempSandbox() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'gemineko-reverse-rpc-test-'));
  const assetsDir = path.join(root, 'assets');
  fs.mkdirSync(path.join(assetsDir, 'sprites'), { recursive: true });
  fs.writeFileSync(path.join(assetsDir, 'sprites', 'neon-thinking.png'), Buffer.from('PNG_TEST'));
  return {
    root,
    assetsDir,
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
    appDataDirs: [sandbox.appDataDir],
    ...extraOptions,
  });
}

async function pairMobileClient(srv, device = { deviceId: 'pixel-9-rpc', deviceName: 'Pixel 9 RPC' }) {
  const startRes = await srv.inject({ method: 'POST', url: '/api/mobile/pair/start' });
  assert.equal(startRes.statusCode, 200);
  const { code } = startRes.json();

  const exRes = await srv.inject({
    method: 'POST',
    url: '/api/mobile/pair/exchange',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code, deviceId: device.deviceId, deviceName: device.deviceName }),
  });
  assert.equal(exRes.statusCode, 200);
  const exJson = exRes.json();
  return {
    deviceId: exJson.deviceId,
    deviceName: exJson.deviceName,
    token: exJson.token,
    authHeader: { Authorization: `Bearer ${exJson.token}` },
  };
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

// ============================================================================
// 1. 属性测试（120 组确定性种子 PRNG + 对抗边界样本）
// ============================================================================

test('属性测试 (120 组): validateApkPushFileMeta 放行合法 .apk 且拦截非 .apk/超限/空路径', () => {
  const rng = createSeededPrng(0x20261207);
  const validDirs = ['D:\\builds\\release', '/tmp/apk', 'C:/Users/admin/Downloads', 'app/outputs'];
  const validExts = ['.apk', '.APK', '.Apk'];
  const badExts = ['', '.exe', '.zip', '.aab', '.apks', '.apk.bak', '.txt', '.jar'];

  for (let i = 0; i < 120; i += 1) {
    const dir = rng.pick(validDirs);
    const stem = `gemineko-${rng.ident(6)}-${i}`;
    const ext = rng.pick(validExts);
    const sep = dir.includes('\\') ? '\\' : '/';
    const filePath = `${dir}${sep}${stem}${ext}`;
    const size = i === 0 ? 0 : (i === 1 ? MAX_APK_PUSH_BYTES : rng.int(1, MAX_APK_PUSH_BYTES));
    const res = validateApkPushFileMeta({ filePath, size });
    assert.equal(res.ok, true, `seed=${rng.seed} iter=${i} path=${filePath} size=${size} error=${res.error}`);
    assert.equal(res.fileName, `${stem}${ext}`);
    assert.equal(res.size, size);
  }

  const adversarialCases = [
    { filePath: '', size: 1024 },
    { filePath: '   \t  ', size: 1024 },
    { filePath: null, size: 1024 },
    { filePath: 'D:\\builds\\.apk', size: 1024 },
    { filePath: '/tmp/foo.apk\0.png', size: 1024 },
    { filePath: '/tmp/foo.apk\n', size: 1024 },
    { filePath: '/tmp/dir.apk/', size: 1024 },
    { filePath: 'D:\\dir.apk\\', size: 1024 },
    { filePath: 'D:\\builds\\app.apk', size: MAX_APK_PUSH_BYTES + 1 },
    { filePath: 'D:\\builds\\app.apk', size: -1 },
    { filePath: 'D:\\builds\\app.apk', size: Number.NaN },
    { filePath: 'D:\\builds\\app.apk', size: Number.POSITIVE_INFINITY },
  ];

  for (let i = 0; i < 120; i += 1) {
    let payload;
    if (i < adversarialCases.length) {
      payload = adversarialCases[i];
    } else if (i % 3 === 0) {
      payload = { filePath: `/tmp/${rng.ident(6)}${rng.pick(badExts)}`, size: rng.int(1, 100_000) };
    } else if (i % 3 === 1) {
      payload = { filePath: `/tmp/${rng.ident(6)}.apk`, size: MAX_APK_PUSH_BYTES + rng.int(1, 50_000_000) };
    } else {
      const badSep = rng.pick(['\0', '\r', '\n']);
      payload = { filePath: rng.bool() ? '' : `/tmp/${rng.ident(4)}${badSep}app.apk`, size: rng.int(0, 1024) };
    }
    const res = validateApkPushFileMeta(payload);
    assert.equal(
      res.ok,
      false,
      `seed=${rng.seed} iter=${i} expected reject for payload=${JSON.stringify(payload)}`,
    );
  }
});

test('属性测试 (120 组): resolveTargetMobileDevice 自动选最新在线、过滤 desktop-stream 与已关闭流', () => {
  const rng = createSeededPrng(0x7a319c01);

  for (let i = 0; i < 120; i += 1) {
    const clientMap = new Map();
    const validRecords = [];
    const totalCount = rng.int(0, 12);

    for (let j = 0; j < totalCount; j += 1) {
      const kind = rng.next() < 0.25 ? 'desktop-stream' : 'mobile-events';
      const destroyed = rng.next() < 0.2;
      const writableEnded = !destroyed && rng.next() < 0.15;
      const deviceId = `dev-${rng.int(1, 5)}-${rng.ident(3)}`;
      const deviceName = `Phone ${j}`;
      const connectedAt = rng.int(1_700_000_000_000, 1_800_000_000_000);
      const fakeClient = { id: `${i}-${j}`, destroyed, writableEnded };
      const meta = { deviceId, deviceName, connectedAt, kind };
      clientMap.set(fakeClient, meta);
      if (kind !== 'desktop-stream' && !destroyed && !writableEnded) {
        validRecords.push({ client: fakeClient, deviceId, connectedAt });
      }
    }

    // 不指定 deviceId：应选 connectedAt 最大的有效在线设备（同时间戳取后者）
    const autoPicked = resolveTargetMobileDevice(clientMap);
    if (validRecords.length === 0) {
      assert.equal(autoPicked, null, `seed=${rng.seed} iter=${i} expected null when no valid mobile device`);
    } else {
      let expected = validRecords[0];
      for (const rec of validRecords) {
        if (rec.connectedAt >= expected.connectedAt) expected = rec;
      }
      assert.ok(autoPicked, `seed=${rng.seed} iter=${i} expected valid target`);
      assert.equal(autoPicked.deviceId, expected.deviceId, `seed=${rng.seed} iter=${i}`);
      assert.equal(autoPicked.client, expected.client, `seed=${rng.seed} iter=${i}`);
      assert.notEqual(autoPicked.meta.kind, 'desktop-stream');
    }

    // 指定存在的 deviceId：必须精准返回该 deviceId；指定不存在的则返回 null
    if (validRecords.length > 0) {
      const targetRec = rng.pick(validRecords);
      const picked = resolveTargetMobileDevice(clientMap, targetRec.deviceId);
      assert.ok(picked, `seed=${rng.seed} iter=${i} expected target=${targetRec.deviceId}`);
      assert.equal(picked.deviceId, targetRec.deviceId);
    }
    assert.equal(resolveTargetMobileDevice(clientMap, 'non-existent-device-id'), null);
  }
});

test('属性测试 (120 组): createReverseRpcPayload 结构规范化与唯一 requestId 生成不变量', () => {
  const rng = createSeededPrng(0x9911aa22);
  const seenIds = new Set();

  for (let i = 0; i < 120; i += 1) {
    if (i % 2 === 0) {
      const badArgs = rng.pick([undefined, null, 'bad', [1, 2], 42, { path: '/sdcard/a.png', n: i }]);
      const p = createReverseRpcPayload({
        kind: 'mcp_tool',
        toolName: `  tool_${rng.ident(5)}  `,
        arguments: badArgs,
      });
      assert.equal(p.kind, 'mcp_tool');
      assert.ok(!seenIds.has(p.requestId), `seed=${rng.seed} duplicate generated requestId=${p.requestId}`);
      seenIds.add(p.requestId);
      assert.equal(typeof p.toolName, 'string');
      assert.equal(p.toolName.trim(), p.toolName);
      assert.equal(typeof p.arguments, 'object');
      assert.equal(Array.isArray(p.arguments), false);
      assert.notEqual(p.arguments, null);
    } else {
      const p = createReverseRpcPayload({
        requestId: `apk-req-${i}-${rng.ident(4)}`,
        kind: 'install_apk',
        downloadPath: `/api/mobile/apk-push/${rng.ident(64)}`,
        fileName: `app-${i}.apk`,
        sha256: rng.ident(64),
        size: rng.int(100, MAX_APK_PUSH_BYTES),
        silentInstall: rng.bool(),
      });
      assert.equal(p.kind, 'install_apk');
      assert.equal(typeof p.silentInstall, 'boolean');
      assert.ok(p.downloadPath.startsWith('/api/mobile/apk-push/'));
    }
  }
});

// ============================================================================
// 2. 端到端集成测试（鉴权、反向 RPC、超时清理、多设备防串单、推包与 SHA-256 校验）
// ============================================================================

test('端到端鉴权门禁: 桌面接口校验本机来源 + X-Sidecar-Token，手机接口校验 Bearer Token', async () => {
  const sb = makeTempSandbox();
  let simulatedIp = '127.0.0.1';
  const srv = await startIsolatedServer(sb, {
    resolveClientIp: () => simulatedIp,
  });

  try {
    // 1. 缺少或错误 X-Sidecar-Token -> 403
    for (const [method, url] of [
      ['GET', '/api/desktop/mobile/devices'],
      ['POST', '/api/desktop/mobile/rpc'],
      ['POST', '/api/desktop/mobile/push-apk'],
    ]) {
      const noTok = await srv.inject({ method, url });
      assert.equal(noTok.statusCode, 403, `${method} ${url} without token`);
      const badTok = await srv.inject({
        method,
        url,
        headers: { 'X-Sidecar-Token': 'wrong-token' },
      });
      assert.equal(badTok.statusCode, 403, `${method} ${url} wrong token`);
    }

    // 2. 非回环来源即使带正确 token 也返回 403
    simulatedIp = '192.168.1.88';
    const nonLoopback = await srv.inject({
      method: 'GET',
      url: '/api/desktop/mobile/devices',
      headers: { 'X-Sidecar-Token': srv.sideToken },
    });
    assert.equal(nonLoopback.statusCode, 403);
    simulatedIp = '127.0.0.1';

    // 3. 手机端点无 Bearer Token -> 401
    const noAuthReply = await srv.inject({
      method: 'POST',
      url: '/api/mobile/rpc/reply',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ requestId: 'req-1', ok: true }),
    });
    assert.equal(noAuthReply.statusCode, 401);

    const noAuthApk = await srv.inject({
      method: 'GET',
      url: `/api/mobile/apk-push/${'a'.repeat(64)}`,
    });
    assert.equal(noAuthApk.statusCode, 401);

    // 4. 无在线手机时 -> devices 返回空数组，rpc 返回 503 no_mobile_device_online
    const emptyDevs = await srv.inject({
      method: 'GET',
      url: '/api/desktop/mobile/devices',
      headers: { 'X-Sidecar-Token': srv.sideToken },
    });
    assert.equal(emptyDevs.statusCode, 200);
    assert.deepEqual(emptyDevs.json(), { ok: true, devices: [] });

    const offlineRpc = await srv.inject({
      method: 'POST',
      url: '/api/desktop/mobile/rpc',
      headers: { 'Content-Type': 'application/json', 'X-Sidecar-Token': srv.sideToken },
      body: JSON.stringify({ kind: 'mcp_tool', toolName: 'root_get_status' }),
    });
    assert.equal(offlineRpc.statusCode, 503);
    assert.equal(offlineRpc.json().error, 'no_mobile_device_online');
  } finally {
    await srv.close();
    sb.cleanup();
  }
});

test('端到端反向 RPC: 手机连接 SSE -> 桌面调 root_get_status -> 手机回执 -> 桌面 200 OK，并验证超时与并发防串单', async () => {
  const sb = makeTempSandbox();
  const srv = await startIsolatedServer(sb);
  const streams = [];

  try {
    const devA = await pairMobileClient(srv, { deviceId: 'cloud-phone-a', deviceName: 'Galaxy Fold4 A' });
    const devB = await pairMobileClient(srv, { deviceId: 'cloud-phone-b', deviceName: 'Pixel 9 B' });

    const sseA = await openSseStream(`${srv.origin}/api/mobile/events`, devA.authHeader);
    streams.push(sseA);
    await sseA.waitForEvent((e) => e.event === 'hello');

    const sseB = await openSseStream(`${srv.origin}/api/mobile/events`, devB.authHeader);
    streams.push(sseB);
    await sseB.waitForEvent((e) => e.event === 'hello');

    // 1. 查询在线设备列表
    const devsRes = await srv.inject({
      method: 'GET',
      url: '/api/desktop/mobile/devices',
      headers: { 'X-Sidecar-Token': srv.sideToken },
    });
    assert.equal(devsRes.statusCode, 200);
    const devList = devsRes.json().devices;
    assert.equal(devList.length, 2);
    assert.ok(devList.some((d) => d.deviceId === 'cloud-phone-a' && d.deviceName === 'Galaxy Fold4 A' && d.connectedAt > 0));
    assert.ok(devList.some((d) => d.deviceId === 'cloud-phone-b' && d.deviceName === 'Pixel 9 B' && d.connectedAt > 0));

    // 2. 桌面发起反向 RPC 至指定设备 A（同时验证设备 B 无法冒领回复）
    const desktopRpcPromise = srv.inject({
      method: 'POST',
      url: '/api/desktop/mobile/rpc',
      headers: { 'Content-Type': 'application/json', 'X-Sidecar-Token': srv.sideToken },
      body: JSON.stringify({
        deviceId: 'cloud-phone-a',
        kind: 'mcp_tool',
        toolName: 'root_get_status',
        arguments: { verbose: true },
        timeoutMs: 5000,
      }),
    });

    const rpcReqEvt = await sseA.waitForEvent(
      (e) => e.event === 'mobile_rpc_request' && e.data?.toolName === 'root_get_status',
    );
    assert.equal(rpcReqEvt.data.kind, 'mcp_tool');
    assert.deepEqual(rpcReqEvt.data.arguments, { verbose: true });
    const requestId = rpcReqEvt.data.requestId;
    assert.ok(requestId);

    // 串单攻击测试：设备 B 尝试抢先回执设备 A 的 requestId -> 403，且不消耗挂起请求
    const spoofReply = await srv.inject({
      method: 'POST',
      url: '/api/mobile/rpc/reply',
      headers: { 'Content-Type': 'application/json', ...devB.authHeader },
      body: JSON.stringify({ requestId, ok: true, result: { spoofed: true } }),
    });
    assert.equal(spoofReply.statusCode, 403);
    assert.equal(srv.mobileBridge.getPendingRpcCount(), 1);

    // 真实设备 A 回执 -> 200 OK
    const realReply = await srv.inject({
      method: 'POST',
      url: '/api/mobile/rpc/reply',
      headers: { 'Content-Type': 'application/json', ...devA.authHeader },
      body: JSON.stringify({
        requestId,
        ok: true,
        result: { rooted: true, magiskVersion: '27.0', model: 'SM-F9360' },
      }),
    });
    assert.equal(realReply.statusCode, 200);
    assert.deepEqual(realReply.json(), { ok: true });

    const desktopRpcRes = await desktopRpcPromise;
    assert.equal(desktopRpcRes.statusCode, 200);
    assert.deepEqual(desktopRpcRes.json(), {
      ok: true,
      requestId,
      deviceId: 'cloud-phone-a',
      result: { rooted: true, magiskVersion: '27.0', model: 'SM-F9360' },
    });
    assert.equal(srv.mobileBridge.getPendingRpcCount(), 0);

    // 3. 不传 deviceId 时自动选中最新在线设备（devB 较晚连入）
    const autoRpcPromise = srv.inject({
      method: 'POST',
      url: '/api/desktop/mobile/rpc',
      headers: { 'Content-Type': 'application/json', 'X-Sidecar-Token': srv.sideToken },
      body: JSON.stringify({ kind: 'mcp_tool', toolName: 'ping_device' }),
    });
    const autoEvt = await sseB.waitForEvent(
      (e) => e.event === 'mobile_rpc_request' && e.data?.toolName === 'ping_device',
    );
    await srv.inject({
      method: 'POST',
      url: '/api/mobile/rpc/reply',
      headers: { 'Content-Type': 'application/json', ...devB.authHeader },
      body: JSON.stringify({ requestId: autoEvt.data.requestId, ok: true, result: { pong: 1 } }),
    });
    const autoRes = await autoRpcPromise;
    assert.equal(autoRes.statusCode, 200);
    assert.equal(autoRes.json().deviceId, 'cloud-phone-b');

    // 4. 超时清理测试 -> 504 mobile_rpc_timeout，迟到回执返回 404
    const timeoutRes = await srv.inject({
      method: 'POST',
      url: '/api/desktop/mobile/rpc',
      headers: { 'Content-Type': 'application/json', 'X-Sidecar-Token': srv.sideToken },
      body: JSON.stringify({
        deviceId: 'cloud-phone-a',
        kind: 'mcp_tool',
        toolName: 'slow_op',
        timeoutMs: 120,
      }),
    });
    assert.equal(timeoutRes.statusCode, 504);
    const timeoutJson = timeoutRes.json();
    assert.equal(timeoutJson.ok, false);
    assert.equal(timeoutJson.error, 'mobile_rpc_timeout');
    assert.ok(timeoutJson.requestId);
    assert.equal(srv.mobileBridge.getPendingRpcCount(), 0);

    const lateReply = await srv.inject({
      method: 'POST',
      url: '/api/mobile/rpc/reply',
      headers: { 'Content-Type': 'application/json', ...devA.authHeader },
      body: JSON.stringify({ requestId: timeoutJson.requestId, ok: true }),
    });
    assert.equal(lateReply.statusCode, 404);
  } finally {
    for (const s of streams) s.close();
    await srv.close();
    sb.cleanup();
  }
});

test('端到端远程推 APK: push-apk -> 手机下载流式校验 SHA-256 -> 回传安装成功，含 TTL/次数/非法的安全拦截', async () => {
  const sb = makeTempSandbox();
  let fakeNow = 1_750_000_000_000;
  const srv = await startIsolatedServer(sb, {
    mobileBridgeOptions: {
      nowFn: () => fakeNow,
      apkPushTokenTtlMs: APK_PUSH_TOKEN_TTL_MS,
      apkPushMaxDownloads: APK_PUSH_MAX_DOWNLOADS,
    },
  });
  const streams = [];

  try {
    const devA = await pairMobileClient(srv, { deviceId: 'apk-phone-a', deviceName: 'APK Phone A' });
    const devB = await pairMobileClient(srv, { deviceId: 'apk-phone-b', deviceName: 'APK Phone B' });

    const sseA = await openSseStream(`${srv.origin}/api/mobile/events`, devA.authHeader);
    streams.push(sseA);
    await sseA.waitForEvent((e) => e.event === 'hello');

    // 准备合法 APK 与非法文件
    const apkBytes = Buffer.concat([
      Buffer.from('PK\x03\x04'),
      Buffer.from('GEMINEKO_ANDROID_RELEASE_APK_BINARY_CONTENT_2026'.repeat(128)),
    ]);
    const expectedSha256 = createHash('sha256').update(apkBytes).digest('hex');
    const apkPath = path.join(sb.root, 'gemineko-app-release.apk');
    fs.writeFileSync(apkPath, apkBytes);

    const badExtPath = path.join(sb.root, 'not-an-apk.zip');
    fs.writeFileSync(badExtPath, Buffer.from('PK\x03\x04'));

    // 1. 拦截非 .apk / 不存在 / 路径穿越尝试
    const badExtRes = await srv.inject({
      method: 'POST',
      url: '/api/desktop/mobile/push-apk',
      headers: { 'Content-Type': 'application/json', 'X-Sidecar-Token': srv.sideToken },
      body: JSON.stringify({ apkPath: badExtPath }),
    });
    assert.equal(badExtRes.statusCode, 400);

    const missingApkRes = await srv.inject({
      method: 'POST',
      url: '/api/desktop/mobile/push-apk',
      headers: { 'Content-Type': 'application/json', 'X-Sidecar-Token': srv.sideToken },
      body: JSON.stringify({ apkPath: path.join(sb.root, 'missing.apk') }),
    });
    assert.equal(missingApkRes.statusCode, 404);

    // 2. 同步模式推包：桌面推包 -> 手机 SSE 收到 install_apk -> 下载并校验 SHA-256 -> 回传安装成功
    const pushPromise = srv.inject({
      method: 'POST',
      url: '/api/desktop/mobile/push-apk',
      headers: { 'Content-Type': 'application/json', 'X-Sidecar-Token': srv.sideToken },
      body: JSON.stringify({
        deviceId: 'apk-phone-a',
        apkPath,
        silentInstall: true,
        timeoutMs: 8000,
      }),
    });

    const installEvt = await sseA.waitForEvent(
      (e) => e.event === 'mobile_rpc_request' && e.data?.kind === 'install_apk',
    );
    assert.equal(installEvt.data.fileName, 'gemineko-app-release.apk');
    assert.equal(installEvt.data.sha256, expectedSha256);
    assert.equal(installEvt.data.size, apkBytes.length);
    assert.equal(installEvt.data.silentInstall, true);
    assert.match(installEvt.data.downloadPath, /^\/api\/mobile\/apk-push\/[0-9a-f]{64}$/);

    // 越权设备 B 尝试下载 -> 403
    const otherDevDl = await fetch(`${srv.origin}${installEvt.data.downloadPath}`, {
      headers: devB.authHeader,
    });
    assert.equal(otherDevDl.status, 403);

    // 非法格式 downloadToken（防路径穿越）-> 400
    const traversalDl = await fetch(`${srv.origin}/api/mobile/apk-push/..%2F..%2Fetc%2Fpasswd`, {
      headers: devA.authHeader,
    });
    assert.equal(traversalDl.status, 400);

    // 目标设备 A 下载并校验 SHA-256 与响应头（第 1 次下载）
    const dlRes1 = await fetch(`${srv.origin}${installEvt.data.downloadPath}`, {
      headers: devA.authHeader,
    });
    assert.equal(dlRes1.status, 200);
    assert.equal(dlRes1.headers.get('content-type'), 'application/vnd.android.package-archive');
    assert.equal(dlRes1.headers.get('content-length'), String(apkBytes.length));
    assert.equal(dlRes1.headers.get('x-apk-sha256'), expectedSha256);
    const dlBuf = Buffer.from(await dlRes1.arrayBuffer());
    assert.equal(createHash('sha256').update(dlBuf).digest('hex'), expectedSha256);

    // 第 2、3 次允许下载，第 4 次超过 3 次限制立即失效 (404)
    const dlRes2 = await fetch(`${srv.origin}${installEvt.data.downloadPath}`, { headers: devA.authHeader });
    assert.equal(dlRes2.status, 200);
    const dlRes3 = await fetch(`${srv.origin}${installEvt.data.downloadPath}`, { headers: devA.authHeader });
    assert.equal(dlRes3.status, 200);
    const dlRes4 = await fetch(`${srv.origin}${installEvt.data.downloadPath}`, { headers: devA.authHeader });
    assert.equal(dlRes4.status, 404);

    // 手机回传安装成功回执
    const replyRes = await srv.inject({
      method: 'POST',
      url: '/api/mobile/rpc/reply',
      headers: { 'Content-Type': 'application/json', ...devA.authHeader },
      body: JSON.stringify({
        requestId: installEvt.data.requestId,
        ok: true,
        result: { installed: true, packageName: 'com.aembers.gemineko', method: 'su_pm_install' },
      }),
    });
    assert.equal(replyRes.statusCode, 200);

    const pushRes = await pushPromise;
    assert.equal(pushRes.statusCode, 200);
    const pushJson = pushRes.json();
    assert.equal(pushJson.ok, true);
    assert.equal(pushJson.sha256, expectedSha256);
    assert.equal(pushJson.size, apkBytes.length);
    assert.equal(pushJson.result.installed, true);

    // 3. async: true 立即返回模式 + TTL 5 分钟过期验证
    const asyncPushRes = await srv.inject({
      method: 'POST',
      url: '/api/desktop/mobile/push-apk',
      headers: { 'Content-Type': 'application/json', 'X-Sidecar-Token': srv.sideToken },
      body: JSON.stringify({
        deviceId: 'apk-phone-a',
        apkPath,
        async: true,
      }),
    });
    assert.equal(asyncPushRes.statusCode, 200);
    const asyncJson = asyncPushRes.json();
    assert.equal(asyncJson.ok, true);
    assert.match(asyncJson.downloadToken, /^[0-9a-f]{64}$/);
    assert.equal(asyncJson.sha256, expectedSha256);
    assert.equal(asyncJson.size, apkBytes.length);

    // 推进时钟超过 5 分钟 TTL -> 下载返回 410 Gone
    fakeNow += APK_PUSH_TOKEN_TTL_MS + 1000;
    const expiredDl = await fetch(`${srv.origin}/api/mobile/apk-push/${asyncJson.downloadToken}`, {
      headers: devA.authHeader,
    });
    assert.equal(expiredDl.status, 410);
  } finally {
    for (const s of streams) s.close();
    await srv.close();
    sb.cleanup();
  }
});
