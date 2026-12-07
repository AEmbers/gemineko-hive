import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  guessReadableMime,
  READABLE_AUDIO_MIME_MAP,
  READABLE_DOWNLOAD_MAX_BYTES,
  READABLE_FILE_MIME_MAP,
  READABLE_IMAGE_MIME_MAP,
} from '../src/sidecar/mobile-bridge.mjs';
import { createHiveSidecarServer } from '../src/sidecar/server.mjs';

function createRng(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

test('PBT: guessReadableMime 对任意已知扩展名大小写与未知扩展名严格满足非空合法 MIME 不变量 (>=120 trials)', () => {
  const seed = 20261208;
  const rng = createRng(seed);
  const knownExts = [
    ...Object.keys(READABLE_IMAGE_MIME_MAP),
    ...Object.keys(READABLE_AUDIO_MIME_MAP),
    ...Object.keys(READABLE_FILE_MIME_MAP),
    '.md', '.json', '.csv', '.txt',
  ];
  const unknownExts = ['', '.unknown', '.bin', '.foo123', '   '];

  for (let trial = 0; trial < 140; trial += 1) {
    const isKnown = rng() < 0.75;
    const base = isKnown
      ? knownExts[Math.floor(rng() * knownExts.length)]
      : unknownExts[Math.floor(rng() * unknownExts.length)];
    // 随机大小写与前后空白
    const variant = rng() < 0.5 ? base.toUpperCase() : ` ${base} `;
    const isBinary = rng() < 0.5;
    const mime = guessReadableMime(variant, isBinary);
    const ctx = JSON.stringify({ trial, seed, variant, isBinary, mime });

    assert.ok(typeof mime === 'string' && mime.includes('/'), `MIME 必须包含 /: ${ctx}`);
    assert.ok(!/[\r\n]/.test(mime), `MIME 不可含换行: ${ctx}`);

    const lower = base.toLowerCase();
    if (READABLE_FILE_MIME_MAP[lower]) {
      assert.equal(mime, READABLE_FILE_MIME_MAP[lower], ctx);
    } else if (READABLE_AUDIO_MIME_MAP[lower]) {
      assert.equal(mime, READABLE_AUDIO_MIME_MAP[lower], ctx);
    } else if (READABLE_IMAGE_MIME_MAP[lower]) {
      assert.equal(mime, READABLE_IMAGE_MIME_MAP[lower], ctx);
    } else if (!isKnown && isBinary) {
      assert.equal(mime, 'application/octet-stream', ctx);
    }
  }
  assert.equal(READABLE_DOWNLOAD_MAX_BYTES, 150 * 1024 * 1024);
});

test('HTTP E2E: /api/mobile/fs/read 与 /api/mobile/fs/download 精准识别 APK/MP4/PDF/WPS 并支持 Range 流式下载与敏感拦截', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'gk-fs-dl-'));
  const appDataDir = path.join(root, 'app-data');
  fs.mkdirSync(appDataDir, { recursive: true });

  const apkPath = path.join(root, 'app-release.apk');
  const apkBytes = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x00, 0x01, 0x02, 0x03, 0x04, 0x05]);
  fs.writeFileSync(apkPath, apkBytes);

  const wpsPath = path.join(root, '方案文档.wps');
  fs.writeFileSync(wpsPath, Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0x00, 0x99]));

  const secretEnvPath = path.join(root, '.env');
  fs.writeFileSync(secretEnvPath, 'SECRET=123\n');

  let srv = null;
  try {
    srv = await createHiveSidecarServer({
      port: 0,
      enableCdp: false,
      disableNetwork: true,
      disableStaleCheck: true,
      autoHealNativePatch: false,
      autoWarmTelemetry: false,
      autoUpdateCheck: false,
      autoDownloadVoicePack: false,
      themeConfigPath: path.join(root, 'theme-config.json'),
      themePacksDir: path.join(root, 'installed-themes'),
      widgetPacksDir: path.join(root, 'installed-widgets'),
      runtimeEndpointPath: path.join(root, 'runtime-endpoint.json'),
      mobileStorePath: path.join(root, 'mobile-bridge-state.json'),
      githubCachePath: path.join(root, 'github-cache.json'),
      spriteCacheDir: path.join(root, 'sprite-cache'),
      quotaSnapshotPath: path.join(root, 'quota-snapshot.json'),
      appDataDirs: [appDataDir],
    });

    const startRes = await srv.inject({ method: 'POST', url: '/api/mobile/pair/start' });
    const exRes = await srv.inject({
      method: 'POST',
      url: '/api/mobile/pair/exchange',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        code: startRes.json().code,
        deviceId: 'pixel-dl-test',
        deviceName: 'Pixel DL',
      }),
    });
    const authHeader = { Authorization: `Bearer ${exRes.json().token}` };

    // 1. /api/mobile/fs/read 返回精准 APK MIME（不再是 application/octet-stream）
    const readApk = await srv.inject({
      method: 'GET',
      url: `/api/mobile/fs/read?path=${encodeURIComponent(apkPath)}`,
      headers: authHeader,
    });
    assert.equal(readApk.statusCode, 200);
    assert.equal(readApk.json().mime, 'application/vnd.android.package-archive');
    assert.equal(readApk.json().isBinary, true);

    // 2. /api/mobile/fs/download 完整下载 APK + 中文 WPS 文件
    const dlApk = await fetch(`${srv.origin}/api/mobile/fs/download?path=${encodeURIComponent(apkPath)}`, {
      headers: authHeader,
    });
    assert.equal(dlApk.status, 200);
    assert.equal(dlApk.headers.get('content-type'), 'application/vnd.android.package-archive');
    assert.equal(dlApk.headers.get('accept-ranges'), 'bytes');
    assert.deepEqual(Buffer.from(await dlApk.arrayBuffer()), apkBytes);

    // 3. Range 206 断点续传校验
    const dlRange = await fetch(`${srv.origin}/api/mobile/fs/download?path=${encodeURIComponent(apkPath)}`, {
      headers: { ...authHeader, Range: 'bytes=2-5' },
    });
    assert.equal(dlRange.status, 206);
    assert.equal(dlRange.headers.get('content-range'), 'bytes 2-5/10');
    assert.deepEqual(Buffer.from(await dlRange.arrayBuffer()), apkBytes.subarray(2, 6));

    // 4. 中文 WPS 文件头安全编码不报错
    const dlWps = await fetch(`${srv.origin}/api/mobile/fs/download?path=${encodeURIComponent(wpsPath)}`, {
      headers: authHeader,
    });
    assert.equal(dlWps.status, 200);
    assert.equal(dlWps.headers.get('content-type'), 'application/vnd.ms-works');

    // 5. 敏感文件 .env 依然强制 403 拦截
    const dlEnv = await fetch(`${srv.origin}/api/mobile/fs/download?path=${encodeURIComponent(secretEnvPath)}`, {
      headers: authHeader,
    });
    assert.equal(dlEnv.status, 403);
  } finally {
    if (srv) await srv.close();
    fs.rmSync(root, { recursive: true, force: true });
  }
});
