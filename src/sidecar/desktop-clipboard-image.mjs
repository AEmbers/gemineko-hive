/**
 * @file Gemineko Hive · 桌面端跨端双向截图 / 剪贴板图片通道（零外部依赖，#45）。
 *
 * 能力：
 * 1. `detectImageFormatFromBytes(buf)`：魔数精确识别 PNG / JPEG / WebP / GIF / BMP；
 * 2. `normalizeCaptureSource(raw)`：归一化截图来源（`auto | clipboard | screen`）；
 * 3. `captureDesktopImage({ source, maxBytes, execRunner })`：Windows 剪贴板取图与 DPI 感知主屏截屏；
 * 4. `writeImageToDesktopClipboard(buffer, { maxBytes, execRunner })`：安全写入 Windows 剪贴板。
 *
 * 安全红线：
 * - 绝不向 PowerShell `-Command` 拼接任何动态参数或用户可控字符串，所有文件路径与模式均通过受控环境变量传入；
 * - 临时目录使用 `fs.mkdtempSync`，`finally` 阶段强制清理，不残留缓存图像文件。
 */

import { execFile as execFileCb } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFileCb);

export const DESKTOP_CLIPBOARD_MAX_BYTES = 15 * 1024 * 1024;
export const CAPTURE_TIMEOUT_MS = 15_000;

export const IMAGE_FORMAT_SPECS = Object.freeze({
  png: Object.freeze({ format: 'png', mime: 'image/png', ext: '.png' }),
  jpeg: Object.freeze({ format: 'jpeg', mime: 'image/jpeg', ext: '.jpg' }),
  webp: Object.freeze({ format: 'webp', mime: 'image/webp', ext: '.webp' }),
  gif: Object.freeze({ format: 'gif', mime: 'image/gif', ext: '.gif' }),
  bmp: Object.freeze({ format: 'bmp', mime: 'image/bmp', ext: '.bmp' }),
});

// 静态 PowerShell 采集脚本：所有路径与模式均通过环境变量读取，绝不做字符串插值。
const CAPTURE_PS_SCRIPT = [
  "$ErrorActionPreference = 'Stop'",
  'try {',
  '  Add-Type -AssemblyName System.Drawing, System.Windows.Forms',
  '  $mode = $env:GEMINEKO_CAPTURE_MODE',
  '  $outPath = $env:GEMINEKO_CAPTURE_OUT_PATH',
  '  if ([string]::IsNullOrWhiteSpace($outPath)) { throw "Missing GEMINEKO_CAPTURE_OUT_PATH" }',
  '  $img = $null',
  '  $usedSource = $null',
  "  if ($mode -eq 'clipboard' -or $mode -eq 'auto') {",
  '    if ([System.Windows.Forms.Clipboard]::ContainsImage()) {',
  '      $img = [System.Windows.Forms.Clipboard]::GetImage()',
  "      if ($null -ne $img) { $usedSource = 'clipboard' }",
  '    }',
  "    if ($null -eq $img -and $mode -eq 'clipboard') {",
  '      @{ ok = $false; code = "NO_CLIPBOARD_IMAGE" } | ConvertTo-Json -Compress',
  '      exit 0',
  '    }',
  '  }',
  '  if ($null -eq $img) {',
  "    Add-Type -TypeDefinition 'using System; using System.Runtime.InteropServices; public static class GeminekoDpi { [DllImport(\"user32.dll\")] public static extern bool SetProcessDPIAware(); }' -ErrorAction SilentlyContinue",
  '    try { [void][GeminekoDpi]::SetProcessDPIAware() } catch {}',
  '    $bounds = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds',
  '    $bmp = New-Object System.Drawing.Bitmap($bounds.Width, $bounds.Height)',
  '    $gfx = [System.Drawing.Graphics]::FromImage($bmp)',
  '    try {',
  '      $gfx.CopyFromScreen($bounds.Location, [System.Drawing.Point]::Empty, $bounds.Size)',
  '    } finally {',
  '      $gfx.Dispose()',
  '    }',
  '    $img = $bmp',
  "    $usedSource = 'screen'",
  '  }',
  '  try {',
  '    $w = [int]$img.Width',
  '    $h = [int]$img.Height',
  '    $img.Save($outPath, [System.Drawing.Imaging.ImageFormat]::Png)',
  '    @{ ok = $true; source = $usedSource; width = $w; height = $h } | ConvertTo-Json -Compress',
  '  } finally {',
  '    if ($null -ne $img) { $img.Dispose() }',
  '  }',
  '} catch {',
  '  @{ ok = $false; error = $_.Exception.Message } | ConvertTo-Json -Compress',
  '}',
].join('\n');

// 静态 PowerShell 剪贴板写入脚本：读取内存字节流并创建独立 Bitmap 写入剪贴板，避免锁住临时文件。
const SET_CLIPBOARD_PS_SCRIPT = [
  "$ErrorActionPreference = 'Stop'",
  'Add-Type -AssemblyName System.Drawing, System.Windows.Forms',
  '$inPath = $env:GEMINEKO_CLIP_IN_PATH',
  '$fmt = $env:GEMINEKO_CLIP_FORMAT',
  'if ([string]::IsNullOrWhiteSpace($inPath)) { throw "Missing GEMINEKO_CLIP_IN_PATH" }',
  '$rawBytes = [System.IO.File]::ReadAllBytes($inPath)',
  '$ms = New-Object System.IO.MemoryStream(, $rawBytes)',
  '$srcImg = $null',
  '$bmp = $null',
  'try {',
  '  try {',
  "    if ($fmt -eq 'webp') { throw 'Use WIC decoder for WebP' }",
  '    $srcImg = [System.Drawing.Image]::FromStream($ms)',
  '  } catch {',
  '    Add-Type -AssemblyName PresentationCore',
  '    $ms.Position = 0',
  '    $decoder = [System.Windows.Media.Imaging.BitmapDecoder]::Create($ms, [System.Windows.Media.Imaging.BitmapCreateOptions]::PreservePixelFormat, [System.Windows.Media.Imaging.BitmapCacheOption]::OnLoad)',
  '    $encoder = New-Object System.Windows.Media.Imaging.PngBitmapEncoder',
  '    $encoder.Frames.Add($decoder.Frames[0])',
  '    $pngMs = New-Object System.IO.MemoryStream',
  '    try {',
  '      $encoder.Save($pngMs)',
  '      $pngMs.Position = 0',
  '      $srcImg = [System.Drawing.Image]::FromStream($pngMs)',
  '    } finally {',
  '      $pngMs.Dispose()',
  '    }',
  '  }',
  '  $bmp = New-Object System.Drawing.Bitmap($srcImg)',
  '  [System.Windows.Forms.Clipboard]::SetImage($bmp)',
  '  @{ ok = $true; width = [int]$bmp.Width; height = [int]$bmp.Height } | ConvertTo-Json -Compress',
  '} catch {',
  '  @{ ok = $false; code = "INVALID_IMAGE"; error = $_.Exception.Message } | ConvertTo-Json -Compress',
  '} finally {',
  '  if ($null -ne $bmp) { $bmp.Dispose() }',
  '  if ($null -ne $srcImg) { $srcImg.Dispose() }',
  '  $ms.Dispose()',
  '}',
].join('\n');

function toBuffer(raw) {
  if (!raw) return null;
  if (Buffer.isBuffer(raw)) return raw;
  if (raw instanceof Uint8Array) {
    return Buffer.from(raw.buffer, raw.byteOffset, raw.byteLength);
  }
  return null;
}

function normalizeMaxBytes(maxBytes) {
  const n = Number(maxBytes);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : DESKTOP_CLIPBOARD_MAX_BYTES;
}

function parseJsonLineFromStdout(stdout) {
  const lines = String(stdout || '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  for (let i = lines.length - 1; i >= 0; i -= 1) {
    const line = lines[i];
    if (!line.startsWith('{') || !line.endsWith('}')) continue;
    try {
      return JSON.parse(line);
    } catch {
      // 继续尝试前一行
    }
  }
  return null;
}

function parsePngDimensions(buf) {
  // 标准 PNG IHDR 块前 24 字节结构：8 字节签名 + 4 字节长度 + "IHDR" + 4 字节 width + 4 字节 height
  if (
    Buffer.isBuffer(buf)
    && buf.length >= 24
    && buf[0] === 0x89
    && buf[1] === 0x50
    && buf[2] === 0x4E
    && buf[3] === 0x47
    && buf[12] === 0x49
    && buf[13] === 0x48
    && buf[14] === 0x44
    && buf[15] === 0x52
  ) {
    return {
      width: buf.readUInt32BE(16),
      height: buf.readUInt32BE(20),
    };
  }
  return { width: 0, height: 0 };
}

function formatCompactTimestamp(date = new Date()) {
  const pad = (n, len = 2) => String(n).padStart(len, '0');
  return [
    date.getFullYear(),
    pad(date.getMonth() + 1),
    pad(date.getDate()),
    '-',
    pad(date.getHours()),
    pad(date.getMinutes()),
    pad(date.getSeconds()),
  ].join('');
}

async function defaultExecRunner(file, args, options) {
  return execFileAsync(file, args, options);
}

/**
 * 通过文件魔数精确识别图片格式：PNG / JPEG / WebP / GIF / BMP。
 * @param {Buffer|Uint8Array} buf
 * @returns {{ ok: true, format: 'png'|'jpeg'|'webp'|'gif'|'bmp', mime: string, ext: string } | { ok: false, error: string }}
 */
export function detectImageFormatFromBytes(buf) {
  const bytes = toBuffer(buf);
  if (!bytes) {
    return { ok: false, error: 'Image buffer is required' };
  }
  if (bytes.length < 2) {
    return { ok: false, error: 'Empty or truncated image bytes' };
  }

  // PNG: 89 50 4E 47
  if (
    bytes.length >= 4
    && bytes[0] === 0x89
    && bytes[1] === 0x50
    && bytes[2] === 0x4E
    && bytes[3] === 0x47
  ) {
    return { ok: true, ...IMAGE_FORMAT_SPECS.png };
  }

  // JPEG: FF D8 FF
  if (
    bytes.length >= 3
    && bytes[0] === 0xFF
    && bytes[1] === 0xD8
    && bytes[2] === 0xFF
  ) {
    return { ok: true, ...IMAGE_FORMAT_SPECS.jpeg };
  }

  // WebP: RIFF....WEBP
  if (
    bytes.length >= 12
    && bytes[0] === 0x52
    && bytes[1] === 0x49
    && bytes[2] === 0x46
    && bytes[3] === 0x46
    && bytes[8] === 0x57
    && bytes[9] === 0x45
    && bytes[10] === 0x42
    && bytes[11] === 0x50
  ) {
    return { ok: true, ...IMAGE_FORMAT_SPECS.webp };
  }

  // GIF: 47 49 46 38 (GIF8)
  if (
    bytes.length >= 4
    && bytes[0] === 0x47
    && bytes[1] === 0x49
    && bytes[2] === 0x46
    && bytes[3] === 0x38
  ) {
    return { ok: true, ...IMAGE_FORMAT_SPECS.gif };
  }

  // BMP: 42 4D (BM)
  if (bytes[0] === 0x42 && bytes[1] === 0x4D) {
    return { ok: true, ...IMAGE_FORMAT_SPECS.bmp };
  }

  return { ok: false, error: 'Unsupported or invalid image magic bytes' };
}

/**
 * 归一化截屏/取图来源参数：仅允许 `auto` | `clipboard` | `screen`，默认 `auto`。
 * @param {unknown} raw
 * @returns {'auto'|'clipboard'|'screen'}
 */
export function normalizeCaptureSource(raw) {
  const s = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  if (s === 'clipboard' || s === 'screen') return s;
  return 'auto';
}

/**
 * 从 Windows 桌面剪贴板或主屏采集图片（输出 PNG）。
 * @param {{ source?: string, maxBytes?: number, execRunner?: Function }} [options]
 */
export async function captureDesktopImage(options = {}) {
  const {
    source = 'auto',
    maxBytes = DESKTOP_CLIPBOARD_MAX_BYTES,
    execRunner = null,
  } = options || {};

  const normalizedSource = normalizeCaptureSource(source);
  const limit = normalizeMaxBytes(maxBytes);
  const hasCustomRunner = typeof execRunner === 'function';

  if (!hasCustomRunner && process.platform !== 'win32') {
    return {
      ok: false,
      statusCode: 501,
      error: 'Desktop clipboard/screen capture is only supported on Windows',
    };
  }

  const runner = hasCustomRunner ? execRunner : defaultExecRunner;
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gemineko-cap-'));
  const outPath = path.join(tmpDir, 'capture.png');

  try {
    let runRes;
    try {
      runRes = await runner(
        'powershell.exe',
        ['-NoProfile', '-NonInteractive', '-STA', '-Command', CAPTURE_PS_SCRIPT],
        {
          env: {
            ...process.env,
            GEMINEKO_CAPTURE_MODE: normalizedSource,
            GEMINEKO_CAPTURE_OUT_PATH: outPath,
          },
          timeout: CAPTURE_TIMEOUT_MS,
          windowsHide: true,
          maxBuffer: 1024 * 1024,
        },
      );
    } catch (err) {
      return {
        ok: false,
        statusCode: 500,
        error: err instanceof Error ? err.message : String(err || '桌面截图采集失败'),
      };
    }

    const meta = parseJsonLineFromStdout(runRes?.stdout);
    if (!meta || meta.ok === false) {
      if (meta?.code === 'NO_CLIPBOARD_IMAGE') {
        return {
          ok: false,
          statusCode: 404,
          error: '电脑剪贴板当前没有图片',
        };
      }
      return {
        ok: false,
        statusCode: 500,
        error: String(meta?.error || '桌面截图或剪贴板读取失败'),
      };
    }

    if (!fs.existsSync(outPath)) {
      return {
        ok: false,
        statusCode: 500,
        error: '桌面截图输出文件缺失',
      };
    }

    const stat = fs.statSync(outPath);
    if (stat.size <= 0) {
      return {
        ok: false,
        statusCode: 500,
        error: '桌面截图输出为空文件',
      };
    }
    if (stat.size > limit) {
      return {
        ok: false,
        statusCode: 413,
        error: `Desktop image exceeds limit of ${limit} bytes`,
      };
    }

    const buffer = fs.readFileSync(outPath);
    const detected = detectImageFormatFromBytes(buffer);
    if (!detected.ok || detected.format !== 'png') {
      return {
        ok: false,
        statusCode: 500,
        error: '桌面截图输出并非有效 PNG 图片',
      };
    }

    const actualSource = meta.source === 'clipboard'
      ? 'clipboard'
      : (meta.source === 'screen'
          ? 'screen'
          : (normalizedSource === 'clipboard' ? 'clipboard' : 'screen'));
    const ihdr = parsePngDimensions(buffer);
    const width = Number.isFinite(Number(meta.width)) && Number(meta.width) > 0
      ? Math.trunc(Number(meta.width))
      : ihdr.width;
    const height = Number.isFinite(Number(meta.height)) && Number(meta.height) > 0
      ? Math.trunc(Number(meta.height))
      : ihdr.height;
    const fileName = `${actualSource}-${formatCompactTimestamp()}.png`;

    return {
      ok: true,
      source: actualSource,
      buffer,
      mime: 'image/png',
      width,
      height,
      fileName,
    };
  } finally {
    try {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    } catch {
      // 忽略清理异常
    }
  }
}

/**
 * 校验并写入图片二进制到 Windows 桌面剪贴板。
 * @param {Buffer|Uint8Array} buffer
 * @param {{ maxBytes?: number, execRunner?: Function }} [options]
 */
export async function writeImageToDesktopClipboard(buffer, options = {}) {
  const {
    maxBytes = DESKTOP_CLIPBOARD_MAX_BYTES,
    execRunner = null,
  } = options || {};

  const limit = normalizeMaxBytes(maxBytes);
  const buf = toBuffer(buffer);
  if (!buf || buf.length === 0) {
    return {
      ok: false,
      statusCode: 400,
      error: 'Image payload is empty',
    };
  }
  if (buf.length > limit) {
    return {
      ok: false,
      statusCode: 413,
      error: `Image payload exceeds limit of ${limit} bytes`,
    };
  }

  const detected = detectImageFormatFromBytes(buf);
  if (!detected.ok) {
    return {
      ok: false,
      statusCode: 400,
      error: detected.error,
    };
  }

  const hasCustomRunner = typeof execRunner === 'function';
  if (!hasCustomRunner && process.platform !== 'win32') {
    return {
      ok: false,
      statusCode: 501,
      error: 'Desktop clipboard write is only supported on Windows',
    };
  }

  const runner = hasCustomRunner ? execRunner : defaultExecRunner;
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gemineko-putclip-'));
  const inPath = path.join(tmpDir, `upload${detected.ext}`);

  try {
    fs.writeFileSync(inPath, buf);
    let runRes;
    try {
      runRes = await runner(
        'powershell.exe',
        ['-NoProfile', '-NonInteractive', '-STA', '-Command', SET_CLIPBOARD_PS_SCRIPT],
        {
          env: {
            ...process.env,
            GEMINEKO_CLIP_IN_PATH: inPath,
            GEMINEKO_CLIP_FORMAT: detected.format,
          },
          timeout: CAPTURE_TIMEOUT_MS,
          windowsHide: true,
          maxBuffer: 1024 * 1024,
        },
      );
    } catch (err) {
      return {
        ok: false,
        statusCode: 500,
        error: err instanceof Error ? err.message : String(err || '写入桌面剪贴板失败'),
      };
    }

    const meta = parseJsonLineFromStdout(runRes?.stdout);
    if (!meta || meta.ok === false) {
      if (meta?.code === 'INVALID_IMAGE') {
        return {
          ok: false,
          statusCode: 400,
          error: String(meta.error || '图片内容损坏或无法解码'),
        };
      }
      return {
        ok: false,
        statusCode: 500,
        error: String(meta?.error || '写入桌面剪贴板失败'),
      };
    }

    const width = Number.isFinite(Number(meta.width)) && Number(meta.width) > 0
      ? Math.trunc(Number(meta.width))
      : 0;
    const height = Number.isFinite(Number(meta.height)) && Number(meta.height) > 0
      ? Math.trunc(Number(meta.height))
      : 0;

    return {
      ok: true,
      format: detected.format,
      mime: detected.mime,
      sizeBytes: buf.length,
      width,
      height,
    };
  } finally {
    try {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    } catch {
      // 忽略清理异常
    }
  }
}
