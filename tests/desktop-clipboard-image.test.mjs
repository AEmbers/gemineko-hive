import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  DESKTOP_CLIPBOARD_MAX_BYTES,
  captureDesktopImage,
  detectImageFormatFromBytes,
  normalizeCaptureSource,
  writeImageToDesktopClipboard,
} from '../src/sidecar/desktop-clipboard-image.mjs';
import {
  MOBILE_UPLOAD_MAX_BYTES,
  createMobileBridge,
} from '../src/sidecar/mobile-bridge.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');

/**
 * 确定性 Mulberry32 PRNG（关联 AEmbers/gemineko-hive#45 属性测试）。
 * @param {number} seed
 */
function createMulberry32(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6D2B79F5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildMinimalPng(width = 320, height = 240, extraTail = Buffer.alloc(0)) {
  const ihdrData = Buffer.alloc(13);
  ihdrData.writeUInt32BE(width >>> 0, 0);
  ihdrData.writeUInt32BE(height >>> 0, 4);
  ihdrData[8] = 8; // bit depth
  ihdrData[9] = 6; // RGBA
  const sig = Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]);
  const ihdrLen = Buffer.from([0x00, 0x00, 0x00, 0x0D]);
  const ihdrType = Buffer.from('IHDR', 'ascii');
  const ihdrCrc = Buffer.alloc(4);
  return Buffer.concat([sig, ihdrLen, ihdrType, ihdrData, ihdrCrc, extraTail]);
}

function isValidImagePrefix(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 2) return false;
  if (buf.length >= 4 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4E && buf[3] === 0x47) return true;
  if (buf.length >= 3 && buf[0] === 0xFF && buf[1] === 0xD8 && buf[2] === 0xFF) return true;
  if (
    buf.length >= 12
    && buf[0] === 0x52
    && buf[1] === 0x49
    && buf[2] === 0x46
    && buf[3] === 0x46
    && buf[8] === 0x57
    && buf[9] === 0x45
    && buf[10] === 0x42
    && buf[11] === 0x50
  ) return true;
  if (buf.length >= 4 && buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x38) return true;
  if (buf[0] === 0x42 && buf[1] === 0x4D) return true;
  return false;
}

test('PBT (#45): detectImageFormatFromBytes recognizes valid magic bytes and rejects malformed payloads (>=150 trials)', () => {
  const SEED = 20261206;
  const rng = createMulberry32(SEED);
  const specs = [
    { prefix: [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A], format: 'png', mime: 'image/png', ext: '.png' },
    { prefix: [0xFF, 0xD8, 0xFF, 0xE0], format: 'jpeg', mime: 'image/jpeg', ext: '.jpg' },
    { prefix: [0x52, 0x49, 0x46, 0x46, 0x10, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50], format: 'webp', mime: 'image/webp', ext: '.webp' },
    { prefix: [0x47, 0x49, 0x46, 0x38, 0x39, 0x61], format: 'gif', mime: 'image/gif', ext: '.gif' },
    { prefix: [0x42, 0x4D, 0x20, 0x00], format: 'bmp', mime: 'image/bmp', ext: '.bmp' },
  ];

  // 对抗边界样本（含短包、RIFF-AVI、空字节等，关联 #45）
  const adversarialInvalid = [
    Buffer.alloc(0),
    Buffer.from([0x89]),
    Buffer.from([0x89, 0x50, 0x4E]),
    Buffer.from([0xFF, 0xD8]),
    Buffer.from('RIFF\x00\x00\x00\x00AVI ', 'ascii'),
    Buffer.from('RIFF\x00\x00\x00\x00WEB', 'ascii'),
    Buffer.from('GIF9a', 'ascii'),
    Buffer.from('<svg></svg>', 'utf8'),
    Buffer.from('%PDF-1.7', 'utf8'),
  ];
  for (let i = 0; i < adversarialInvalid.length; i += 1) {
    const sample = adversarialInvalid[i];
    const res = detectImageFormatFromBytes(sample);
    assert.equal(
      res.ok,
      false,
      `seed=${SEED} adversarialIndex=${i} payload=${sample.toString('hex')} 应被拒绝`,
    );
  }

  for (let trial = 0; trial < 150; trial += 1) {
    const spec = specs[trial % specs.length];
    const tailLen = Math.floor(rng() * 48);
    const tail = Buffer.alloc(tailLen);
    for (let j = 0; j < tailLen; j += 1) {
      tail[j] = Math.floor(rng() * 256);
    }
    const validBuf = Buffer.concat([Buffer.from(spec.prefix), tail]);
    const validRes = detectImageFormatFromBytes(validBuf);
    assert.equal(validRes.ok, true, `seed=${SEED} trial=${trial} format=${spec.format} 应识别成功`);
    assert.equal(validRes.format, spec.format, `seed=${SEED} trial=${trial} format mismatch`);
    assert.equal(validRes.mime, spec.mime, `seed=${SEED} trial=${trial} mime mismatch`);
    assert.equal(validRes.ext, spec.ext, `seed=${SEED} trial=${trial} ext mismatch`);

    // 构造随机畸形字节（确保不意外撞中任何合法魔数）
    const badLen = Math.floor(rng() * 40);
    const badBuf = Buffer.alloc(badLen);
    for (let j = 0; j < badLen; j += 1) {
      badBuf[j] = Math.floor(rng() * 256);
    }
    if (isValidImagePrefix(badBuf)) {
      badBuf[0] = 0x00;
    }
    const badRes = detectImageFormatFromBytes(badBuf);
    assert.equal(
      badRes.ok,
      false,
      `seed=${SEED} trial=${trial} badHex=${badBuf.toString('hex')} 畸形字节应返回 ok=false`,
    );
  }
});

test('PBT (#45): normalizeCaptureSource enforces strict allowlist and idempotency (>=150 trials)', () => {
  const SEED = 45002026;
  const rng = createMulberry32(SEED);
  const allowed = new Set(['auto', 'clipboard', 'screen']);
  const alphabet = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 _-./?:';
  const knownVariants = ['clipboard', ' CLIPBOARD ', 'Screen\t', 'AUTO', '', '  ', 'desktop', 'window', '../clipboard'];

  for (let trial = 0; trial < 150; trial += 1) {
    let raw;
    if (trial < knownVariants.length) {
      raw = knownVariants[trial];
    } else if (trial % 7 === 0) {
      raw = trial % 14 === 0 ? null : { source: 'screen' };
    } else {
      const len = Math.floor(rng() * 18);
      let s = '';
      for (let i = 0; i < len; i += 1) {
        s += alphabet[Math.floor(rng() * alphabet.length)];
      }
      raw = s;
    }

    const normalized = normalizeCaptureSource(raw);
    assert.ok(
      allowed.has(normalized),
      `seed=${SEED} trial=${trial} raw=${JSON.stringify(raw)} got=${normalized}`,
    );
    const twice = normalizeCaptureSource(normalized);
    assert.equal(twice, normalized, `seed=${SEED} trial=${trial} 非幂等 raw=${JSON.stringify(raw)}`);
  }
});

test('PBT (#45): size limit gate rejects oversized or invalid payloads before running PowerShell (>=120 trials)', async () => {
  const SEED = 9945001;
  const rng = createMulberry32(SEED);

  for (let trial = 0; trial < 120; trial += 1) {
    const maxBytes = 64 + Math.floor(rng() * 1024);
    let runnerCalled = 0;
    const guardRunner = async () => {
      runnerCalled += 1;
      return { stdout: '{"ok":true,"width":1,"height":1}', stderr: '' };
    };

    // 1. 超限合法 PNG 应返回 413 且绝不触发 execRunner
    const overLen = maxBytes + 1 + Math.floor(rng() * 128);
    const overBuf = buildMinimalPng(10, 10, Buffer.alloc(Math.max(0, overLen - 33), 0xAB));
    const overRes = await writeImageToDesktopClipboard(overBuf, {
      maxBytes,
      execRunner: guardRunner,
    });
    assert.equal(overRes.ok, false, `seed=${SEED} trial=${trial} maxBytes=${maxBytes} len=${overBuf.length}`);
    assert.equal(overRes.statusCode, 413, `seed=${SEED} trial=${trial} 超限应返回 413`);
    assert.equal(runnerCalled, 0, `seed=${SEED} trial=${trial} 超限前不得调用 execRunner`);

    // 2. 边界内合法图片应调用 execRunner 并正常通过
    const okTailLen = Math.floor(rng() * Math.max(1, maxBytes - 33));
    const okBuf = buildMinimalPng(16, 16, Buffer.alloc(okTailLen, 0x11));
    assert.ok(okBuf.length <= maxBytes);
    const okRes = await writeImageToDesktopClipboard(okBuf, {
      maxBytes,
      execRunner: guardRunner,
    });
    assert.equal(okRes.ok, true, `seed=${SEED} trial=${trial} len=${okBuf.length} maxBytes=${maxBytes} 应成功`);
    assert.equal(okRes.sizeBytes, okBuf.length);
    assert.equal(runnerCalled, 1, `seed=${SEED} trial=${trial} 合法载荷应调用一次 execRunner`);

    // 3. 采集端超限也应返回 413
    const capOverRes = await captureDesktopImage({
      source: 'screen',
      maxBytes: 24,
      execRunner: async (_file, _args, opts) => {
        fs.writeFileSync(opts.env.GEMINEKO_CAPTURE_OUT_PATH, buildMinimalPng(20, 20));
        return { stdout: '{"ok":true,"source":"screen","width":20,"height":20}', stderr: '' };
      },
    });
    assert.equal(capOverRes.ok, false, `seed=${SEED} trial=${trial} 采集超限应返回 ok=false`);
    assert.equal(capOverRes.statusCode, 413, `seed=${SEED} trial=${trial} 采集超限应返回 413`);
  }
});

test('captureDesktopImage & writeImageToDesktopClipboard pass args via env without shell interpolation and clean temp files', async () => {
  const samplePng = buildMinimalPng(1920, 1080, Buffer.from([1, 2, 3, 4]));
  let capturedTmpPath = '';
  const mockCaptureRunner = async (file, args, opts) => {
    assert.equal(file, 'powershell.exe');
    assert.ok(args.includes('-NoProfile'));
    assert.ok(args.includes('-STA'));
    const cmdIdx = args.indexOf('-Command');
    assert.ok(cmdIdx >= 0);
    const script = args[cmdIdx + 1];
    assert.ok(script.includes('SetProcessDPIAware'));
    assert.ok(script.includes('$env:GEMINEKO_CAPTURE_OUT_PATH'));
    assert.ok(!script.includes('gemineko-cap-'), 'PowerShell 脚本不得拼接动态临时路径');

    capturedTmpPath = opts.env.GEMINEKO_CAPTURE_OUT_PATH;
    const mode = opts.env.GEMINEKO_CAPTURE_MODE;
    if (mode === 'clipboard') {
      return { stdout: '{"ok":false,"code":"NO_CLIPBOARD_IMAGE"}', stderr: '' };
    }
    fs.writeFileSync(capturedTmpPath, samplePng);
    return { stdout: '{"ok":true,"source":"screen","width":1920,"height":1080}', stderr: '' };
  };

  const missRes = await captureDesktopImage({
    source: 'clipboard',
    execRunner: mockCaptureRunner,
  });
  assert.equal(missRes.ok, false);
  assert.equal(missRes.statusCode, 404);
  assert.equal(missRes.error, '电脑剪贴板当前没有图片');
  assert.equal(fs.existsSync(path.dirname(capturedTmpPath)), false);

  const fallbackRes = await captureDesktopImage({
    source: 'auto',
    execRunner: mockCaptureRunner,
  });
  assert.equal(fallbackRes.ok, true);
  assert.equal(fallbackRes.source, 'screen');
  assert.equal(fallbackRes.width, 1920);
  assert.equal(fallbackRes.height, 1080);
  assert.equal(fallbackRes.mime, 'image/png');
  assert.ok(fallbackRes.fileName.startsWith('screen-') && fallbackRes.fileName.endsWith('.png'));
  assert.equal(Buffer.compare(fallbackRes.buffer, samplePng), 0);
  assert.equal(fs.existsSync(path.dirname(capturedTmpPath)), false);

  let writeTmpPath = '';
  const writeRes = await writeImageToDesktopClipboard(samplePng, {
    execRunner: async (file, args, opts) => {
      assert.equal(file, 'powershell.exe');
      assert.ok(args.includes('-NoProfile'));
      assert.ok(args.includes('-STA'));
      writeTmpPath = opts.env.GEMINEKO_CLIP_IN_PATH;
      assert.equal(opts.env.GEMINEKO_CLIP_FORMAT, 'png');
      assert.equal(Buffer.compare(fs.readFileSync(writeTmpPath), samplePng), 0);
      return { stdout: '{"ok":true,"width":1920,"height":1080}', stderr: '' };
    },
  });
  assert.equal(writeRes.ok, true);
  assert.equal(writeRes.format, 'png');
  assert.equal(writeRes.mime, 'image/png');
  assert.equal(writeRes.sizeBytes, samplePng.length);
  assert.equal(writeRes.width, 1920);
  assert.equal(writeRes.height, 1080);
  assert.equal(fs.existsSync(path.dirname(writeTmpPath)), false);
});

test('HTTP E2E (#45): /api/mobile/clipboard/image enforces auth, admin RBAC, headers, binary payloads and 15 MiB limit', async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gk-clip-http-'));
  const clipboardPng = buildMinimalPng(800, 600, Buffer.from([0xAA, 0xBB, 0xCC]));
  const screenPng = buildMinimalPng(2560, 1440, Buffer.from([0x10, 0x20, 0x30, 0x40]));
  let clipboardHasImage = true;
  let lastWrittenBytes = null;

  const mockExecRunner = async (_file, _args, opts) => {
    if (opts?.env?.GEMINEKO_CAPTURE_OUT_PATH) {
      const mode = opts.env.GEMINEKO_CAPTURE_MODE;
      const outPath = opts.env.GEMINEKO_CAPTURE_OUT_PATH;
      if (mode === 'clipboard') {
        if (!clipboardHasImage) {
          return { stdout: '{"ok":false,"code":"NO_CLIPBOARD_IMAGE"}', stderr: '' };
        }
        fs.writeFileSync(outPath, clipboardPng);
        return { stdout: '{"ok":true,"source":"clipboard","width":800,"height":600}', stderr: '' };
      }
      if (mode === 'auto' && clipboardHasImage) {
        fs.writeFileSync(outPath, clipboardPng);
        return { stdout: '{"ok":true,"source":"clipboard","width":800,"height":600}', stderr: '' };
      }
      fs.writeFileSync(outPath, screenPng);
      return { stdout: '{"ok":true,"source":"screen","width":2560,"height":1440}', stderr: '' };
    }

    if (opts?.env?.GEMINEKO_CLIP_IN_PATH) {
      lastWrittenBytes = fs.readFileSync(opts.env.GEMINEKO_CLIP_IN_PATH);
      return { stdout: '{"ok":true,"width":640,"height":480}', stderr: '' };
    }
    throw new Error('Unexpected execRunner invocation');
  };

  const bridge = createMobileBridge({
    storePath: path.join(tmp, 'mobile-bridge-state.json'),
    disableNetwork: true,
    assetsDir: tmp,
    desktopClipboardExecRunner: mockExecRunner,
  });

  const server = http.createServer(async (req, res) => {
    const urlObj = new URL(req.url || '/', 'http://127.0.0.1');
    const handled = await bridge.handleRequest(req, res, urlObj);
    if (!handled) {
      res.statusCode = 404;
      res.end('not found');
    }
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;

  async function pairDevice(deviceId, role) {
    const codeRes = await fetch(`${base}/api/mobile/pair/start`, { method: 'POST' });
    assert.equal(codeRes.status, 200);
    const { code } = await codeRes.json();
    const exRes = await fetch(`${base}/api/mobile/pair/exchange`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code, deviceId, deviceName: deviceId }),
    });
    assert.equal(exRes.status, 200);
    const { token } = await exRes.json();
    if (role !== 'admin') {
      const roleRes = await fetch(`${base}/api/mobile/devices/${encodeURIComponent(deviceId)}/role`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role }),
      });
      assert.equal(roleRes.status, 200);
    }
    return token;
  }

  try {
    const adminToken = await pairDevice('admin-phone', 'admin');
    const memberToken = await pairDevice('member-phone', 'member');

    // 1. 401 未认证
    const unauthGet = await fetch(`${base}/api/mobile/clipboard/image`);
    assert.equal(unauthGet.status, 401);
    const unauthPost = await fetch(`${base}/api/mobile/clipboard/image`, {
      method: 'POST',
      body: clipboardPng,
    });
    assert.equal(unauthPost.status, 401);

    // 2. 403 非 admin 设备
    const memberGet = await fetch(`${base}/api/mobile/clipboard/image`, {
      headers: { Authorization: `Bearer ${memberToken}` },
    });
    assert.equal(memberGet.status, 403);
    const memberPost = await fetch(`${base}/api/mobile/clipboard/image`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${memberToken}` },
      body: clipboardPng,
    });
    assert.equal(memberPost.status, 403);

    // 3. GET auto（命中剪贴板）
    clipboardHasImage = true;
    const getAutoClip = await fetch(`${base}/api/mobile/clipboard/image?source=auto`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(getAutoClip.status, 200);
    assert.equal(getAutoClip.headers.get('content-type'), 'image/png');
    assert.equal(getAutoClip.headers.get('x-image-source'), 'clipboard');
    assert.equal(getAutoClip.headers.get('x-image-width'), '800');
    assert.equal(getAutoClip.headers.get('x-image-height'), '600');
    assert.ok(getAutoClip.headers.get('x-file-name')?.startsWith('clipboard-'));
    const autoClipBuf = Buffer.from(await getAutoClip.arrayBuffer());
    assert.equal(Buffer.compare(autoClipBuf, clipboardPng), 0);

    // 4. GET clipboard 无图返回 404，GET auto 自动回退 screen
    clipboardHasImage = false;
    const getClipEmpty = await fetch(`${base}/api/mobile/clipboard/image?source=clipboard`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(getClipEmpty.status, 404);
    const emptyJson = await getClipEmpty.json();
    assert.equal(emptyJson.ok, false);
    assert.equal(emptyJson.error, '电脑剪贴板当前没有图片');

    const getAutoFallback = await fetch(`${base}/api/mobile/clipboard/image?source=auto`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(getAutoFallback.status, 200);
    assert.equal(getAutoFallback.headers.get('x-image-source'), 'screen');
    assert.equal(getAutoFallback.headers.get('x-image-width'), '2560');
    assert.equal(getAutoFallback.headers.get('x-image-height'), '1440');
    const fallbackBuf = Buffer.from(await getAutoFallback.arrayBuffer());
    assert.equal(Buffer.compare(fallbackBuf, screenPng), 0);

    // 5. GET screen 强制截屏
    clipboardHasImage = true;
    const getScreen = await fetch(`${base}/api/mobile/clipboard/image?source=screen`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(getScreen.status, 200);
    assert.equal(getScreen.headers.get('x-image-source'), 'screen');

    // 6. POST 合法图片（JPEG 与 WebP）返回 200 并写入临时文件供 PowerShell 加载
    const jpegBuf = Buffer.from([0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x10, 0x4A, 0x46, 0x49, 0x46]);
    const postJpeg = await fetch(`${base}/api/mobile/clipboard/image`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${adminToken}`,
        'Content-Type': 'application/octet-stream',
      },
      body: jpegBuf,
    });
    assert.equal(postJpeg.status, 200);
    const postJpegJson = await postJpeg.json();
    assert.deepEqual(postJpegJson, {
      ok: true,
      format: 'jpeg',
      mime: 'image/jpeg',
      sizeBytes: jpegBuf.length,
      width: 640,
      height: 480,
    });
    assert.equal(Buffer.compare(lastWrittenBytes, jpegBuf), 0);

    // 7. POST 畸形非图片字节返回 400
    const postInvalid = await fetch(`${base}/api/mobile/clipboard/image`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${adminToken}`,
        'Content-Type': 'application/octet-stream',
      },
      body: Buffer.from('not-an-image-payload', 'utf8'),
    });
    assert.equal(postInvalid.status, 400);
    const invalidJson = await postInvalid.json();
    assert.equal(invalidJson.ok, false);

    // 8. POST 超过 15 MiB 返回 413
    const oversizedBuf = Buffer.alloc(MOBILE_UPLOAD_MAX_BYTES + 1024, 0x41);
    oversizedBuf[0] = 0x89;
    oversizedBuf[1] = 0x50;
    oversizedBuf[2] = 0x4E;
    oversizedBuf[3] = 0x47;
    const postTooLarge = await fetch(`${base}/api/mobile/clipboard/image`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${adminToken}`,
        'Content-Type': 'application/octet-stream',
      },
      body: oversizedBuf,
    });
    assert.equal(postTooLarge.status, 413);
    assert.equal(DESKTOP_CLIPBOARD_MAX_BYTES, MOBILE_UPLOAD_MAX_BYTES);
  } finally {
    bridge.close();
    await new Promise((resolve) => server.close(resolve));
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('deployment manifests register desktop-clipboard-image.mjs in server.mjs and install-local.ps1', () => {
  const serverSrc = fs.readFileSync(path.join(REPO_ROOT, 'src', 'sidecar', 'server.mjs'), 'utf8');
  const installPs1 = fs.readFileSync(path.join(REPO_ROOT, 'scripts', 'install-local.ps1'), 'utf8');
  assert.ok(serverSrc.includes("'desktop-clipboard-image.mjs'"));
  assert.ok(installPs1.includes('src\\sidecar\\desktop-clipboard-image.mjs'));
});
