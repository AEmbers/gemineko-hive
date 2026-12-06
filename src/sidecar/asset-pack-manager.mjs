/**
 * @file Gemineko Hive 语音包与开放角色立绘皮肤下载管理及零 404 兜底路由。
 */

import { accessSync, constants as fsConstants, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { inflateRawSync } from 'node:zlib';
import { CHARACTER_SKINS } from '../theme/achievement-catalog.mjs';
import { EXISTING_NEON_AUDIO_MAP } from '../theme/voice-catalog.mjs';

const DEFAULT_RELEASE_BASE = 'https://github.com/AEmbers/gemineko-hive/releases/download/v0.9.0';
const EXTRA_VOICE_ROLES = new Set(['hydrogen', 'carbon', 'claude', 'gpt']);
const SPRITE_FILE_RE = /^(neon|hydrogen|carbon|claude|gpt)-(thinking|reading|editing|running|asking|ponder|idle)\.png$/i;

export const POSIX_ZIP_EXTRACTOR_ORDER = Object.freeze(['unzip', 'bsdtar', 'python3', 'busybox']);

/**
 * 校验单个 ZIP 条目相对路径是否安全（拦截盘符、NUL 字节、绝对路径与 `..` 目录穿越）。
 * 返回规范化后的相对路径；若应跳过该条目则 `skip: true`，若恶意越界则 `unsafe: true`。
 * @param {string} rawName
 * @returns {{ normRel: string, skip: boolean, unsafe: boolean, isDir: boolean }}
 */
export function sanitizeZipEntryPath(rawName) {
  const raw = String(rawName || '');
  if (!raw || raw.includes('\0')) {
    return { normRel: '', skip: true, unsafe: Boolean(raw), isDir: false };
  }
  const slashNorm = raw.replace(/\\/g, '/');
  if (/^[a-zA-Z]:/.test(slashNorm)) {
    return { normRel: '', skip: true, unsafe: true, isDir: false };
  }
  const normRel = slashNorm.replace(/^\/+/, '');
  if (!normRel) {
    return { normRel: '', skip: true, unsafe: false, isDir: false };
  }
  const parts = normRel.split('/').filter(Boolean);
  if (parts.includes('..')) {
    return { normRel: '', skip: true, unsafe: true, isDir: false };
  }
  const isDir = raw.endsWith('/') || raw.endsWith('\\');
  return { normRel, skip: false, unsafe: false, isDir };
}

/**
 * 零外部依赖内置 ZIP 解压（支持 Stored=0 与 Deflate=8，含 EOCD 校验与路径穿越安全校验）。
 * 当系统缺少 unzip / bsdtar / python3 / busybox 时作为最终兜底。
 * @param {Buffer} buf
 * @param {string} destDir
 */
export function extractZipBufferWithNode(buf, destDir) {
  if (!Buffer.isBuffer(buf) || buf.length < 22) {
    throw new Error('无效的 ZIP 压缩包：文件长度过短');
  }
  const absDest = path.resolve(destDir);
  mkdirSync(absDest, { recursive: true });

  // 从末尾向前查找有效的 End of Central Directory (0x06054b50)
  const minOff = Math.max(0, buf.length - 65557);
  let eocdOffset = -1;
  for (let i = buf.length - 22; i >= minOff; i -= 1) {
    if (buf.readUInt32LE(i) !== 0x06054b50) continue;
    const commentLen = buf.readUInt16LE(i + 20);
    const totalEntries = buf.readUInt16LE(i + 10);
    const cdOffset = buf.readUInt32LE(i + 16);
    if (i + 22 + commentLen > buf.length) continue;
    if (cdOffset > i) continue;
    if (totalEntries > 0 && (cdOffset + 46 > i || buf.readUInt32LE(cdOffset) !== 0x02014b50)) continue;
    eocdOffset = i;
    break;
  }
  if (eocdOffset < 0) {
    throw new Error('无效的 ZIP 压缩包：未找到目录结束标记 (EOCD)');
  }

  const totalEntries = buf.readUInt16LE(eocdOffset + 10);
  const cdOffset = buf.readUInt32LE(eocdOffset + 16);
  let cursor = cdOffset;
  let extractedCount = 0;

  for (let idx = 0; idx < totalEntries; idx += 1) {
    if (cursor + 46 > buf.length || buf.readUInt32LE(cursor) !== 0x02014b50) {
      throw new Error('无效的 ZIP 中央目录头');
    }
    const method = buf.readUInt16LE(cursor + 10);
    const compSize = buf.readUInt32LE(cursor + 20);
    const uncompSize = buf.readUInt32LE(cursor + 24);
    const nameLen = buf.readUInt16LE(cursor + 28);
    const extraLen = buf.readUInt16LE(cursor + 30);
    const commentLen = buf.readUInt16LE(cursor + 32);
    const localHeaderOffset = buf.readUInt32LE(cursor + 42);
    const rawName = buf.subarray(cursor + 46, cursor + 46 + nameLen).toString('utf8');
    cursor += 46 + nameLen + extraLen + commentLen;

    const checked = sanitizeZipEntryPath(rawName);
    if (checked.skip) {
      continue;
    }
    const targetPath = path.resolve(absDest, checked.normRel);
    if (targetPath !== absDest && !targetPath.startsWith(absDest + path.sep)) {
      throw new Error(`ZIP 条目路径越界：${rawName}`);
    }
    if (checked.isDir) {
      mkdirSync(targetPath, { recursive: true });
      continue;
    }

    if (localHeaderOffset + 30 > buf.length || buf.readUInt32LE(localHeaderOffset) !== 0x04034b50) {
      throw new Error(`无效的 ZIP 本地文件头：${rawName}`);
    }
    const lNameLen = buf.readUInt16LE(localHeaderOffset + 26);
    const lExtraLen = buf.readUInt16LE(localHeaderOffset + 28);
    const dataStart = localHeaderOffset + 30 + lNameLen + lExtraLen;
    const dataEnd = dataStart + compSize;
    if (dataEnd > buf.length) {
      throw new Error(`ZIP 条目数据越界：${rawName}`);
    }
    const compressed = buf.subarray(dataStart, dataEnd);
    let outBuf;
    if (method === 0) {
      outBuf = compressed;
    } else if (method === 8) {
      outBuf = inflateRawSync(compressed);
    } else {
      throw new Error(`暂不支持的 ZIP 压缩方式 (${method})：${rawName}`);
    }
    if (uncompSize > 0 && outBuf.length !== uncompSize) {
      throw new Error(`ZIP 条目解压长度不匹配：${rawName}`);
    }

    mkdirSync(path.dirname(targetPath), { recursive: true });
    writeFileSync(targetPath, outBuf);
    extractedCount += 1;
  }

  return extractedCount;
}

/**
 * 在 PATH 中探测可用的 POSIX 解压外部命令集合（纯文件可执行探测，无子进程开销）。
 * @param {{ env?: NodeJS.ProcessEnv, existsFn?: Function }} [opts]
 * @returns {Set<string>}
 */
export function detectAvailableZipTools({ env = process.env, existsFn } = {}) {
  const found = new Set();
  const pathRaw = String(env?.PATH || env?.Path || '');
  if (!pathRaw) return found;
  const checkExec = typeof existsFn === 'function'
    ? existsFn
    : (fp) => {
        try {
          accessSync(fp, fsConstants.X_OK);
          return true;
        } catch {
          return false;
        }
      };
  const dirs = pathRaw.split(path.delimiter).filter(Boolean);
  for (const tool of POSIX_ZIP_EXTRACTOR_ORDER) {
    for (const dir of dirs) {
      if (checkExec(path.join(dir, tool))) {
        found.add(tool);
        break;
      }
    }
  }
  return found;
}

/**
 * 生成跨平台 ZIP 解压器回退执行计划（纯函数，可用于单测与属性测试）。
 * Linux/macOS 优先级：unzip -> bsdtar -> python3 -m zipfile -> busybox unzip -> node:zlib 内置兜底。
 * @param {{ platform?: string, zipPath: string, destDir: string, availableTools?: Set<string>|string[]|Record<string, boolean>|null }} opts
 * @returns {Array<{ kind: 'spawn'|'node-zlib', id: string, cmd: string, args: string[] }>}
 */
export function selectZipExtractionPlan({
  platform = process.platform,
  zipPath,
  destDir,
  availableTools = null,
} = {}) {
  if (platform === 'win32') {
    const cmd = `Expand-Archive -LiteralPath '${String(zipPath || '').replace(/'/g, "''")}' -DestinationPath '${String(destDir || '').replace(/'/g, "''")}' -Force`;
    return [
      {
        kind: 'spawn',
        id: 'powershell',
        cmd: 'powershell',
        args: ['-NoProfile', '-NonInteractive', '-Command', cmd],
      },
    ];
  }

  let allowTool = () => true;
  if (availableTools instanceof Set) {
    allowTool = (t) => availableTools.has(t);
  } else if (Array.isArray(availableTools)) {
    const s = new Set(availableTools.map(String));
    allowTool = (t) => s.has(t);
  } else if (availableTools && typeof availableTools === 'object') {
    allowTool = (t) => Boolean(availableTools[t]);
  }

  const builders = {
    unzip: () => ({ kind: 'spawn', id: 'unzip', cmd: 'unzip', args: ['-o', '-q', zipPath, '-d', destDir] }),
    bsdtar: () => ({ kind: 'spawn', id: 'bsdtar', cmd: 'bsdtar', args: ['-xf', zipPath, '-C', destDir] }),
    python3: () => ({ kind: 'spawn', id: 'python3', cmd: 'python3', args: ['-m', 'zipfile', '-e', zipPath, destDir] }),
    busybox: () => ({ kind: 'spawn', id: 'busybox', cmd: 'busybox', args: ['unzip', '-o', '-q', zipPath, '-d', destDir] }),
  };

  const plan = [];
  for (const tool of POSIX_ZIP_EXTRACTOR_ORDER) {
    if (allowTool(tool)) {
      plan.push(builders[tool]());
    }
  }
  plan.push({ kind: 'node-zlib', id: 'node:zlib', cmd: 'node:zlib', args: [] });
  return plan;
}

function runSpawnExtractor(cmd, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { windowsHide: true });
    let errText = '';
    child.stderr?.on('data', (d) => { errText += String(d); });
    child.on('error', (err) => reject(err));
    child.on('exit', (code) => {
      if (code === 0) resolve();
      else reject(new Error(errText.trim() || `${cmd} exited with ${code}`));
    });
  });
}

/**
 * 跨平台解压 ZIP 资源包。
 * Windows 使用 PowerShell Expand-Archive；Linux/macOS 依次尝试 unzip -> bsdtar -> python3 -m zipfile -> busybox unzip -> Node 内置 node:zlib 解压。
 * @param {string} zipPath
 * @param {string} destDir
 * @param {{ platform?: string, spawnFn?: Function, readFileFn?: Function, availableTools?: Set<string>|string[]|Record<string, boolean>|null }} [opts]
 */
export async function defaultExtractZip(zipPath, destDir, opts = {}) {
  mkdirSync(destDir, { recursive: true });
  const platform = opts.platform || process.platform;
  const runCmd = opts.spawnFn || runSpawnExtractor;
  const readZip = opts.readFileFn || readFileSync;

  const resolvedAvailableTools =
    opts.availableTools !== undefined
      ? opts.availableTools
      : (typeof opts.spawnFn === 'function' || platform === 'win32'
          ? null
          : detectAvailableZipTools());

  const plan = selectZipExtractionPlan({
    platform,
    zipPath,
    destDir,
    availableTools: resolvedAvailableTools,
  });

  if (platform === 'win32') {
    const step = plan[0];
    await runCmd(step.cmd, step.args);
    return { method: step.id };
  }

  const missingCmds = [];
  let lastCmdError = null;
  for (const step of plan) {
    if (step.kind === 'node-zlib') break;
    try {
      await runCmd(step.cmd, step.args);
      return { method: step.id };
    } catch (err) {
      if (err && err.code === 'ENOENT') {
        missingCmds.push(step.cmd);
        continue;
      }
      lastCmdError = err;
    }
  }

  // 所有外部解压命令不可用或失败时，兜底使用零外部依赖 Node.js node:zlib 解压
  try {
    const buf = readZip(zipPath);
    const extractedCount = extractZipBufferWithNode(buf, destDir);
    return { method: 'node:zlib', extractedCount };
  } catch (nodeErr) {
    const missingTip = missingCmds.length > 0
      ? `（系统未安装 ${missingCmds.join(' / ')}，可先安装 unzip，内置 node:zlib 解压也失败：${nodeErr?.message || nodeErr}）`
      : `（内置 node:zlib 解压也失败：${nodeErr?.message || nodeErr}）`;
    const prefix = lastCmdError ? `${lastCmdError.message} ` : '未检测到可用的系统 ZIP 解压工具 ';
    throw new Error(`${prefix}${missingTip}`.trim());
  }
}

function defaultHomeDataDir() {
  return path.join(os.homedir(), '.gemineko-hive');
}

/**
 * 创建语音包与开放皮肤资源包管理器。
 * @param {{ voicePackDir?: string, skinsDir?: string, releaseBaseUrl?: string, fetchImpl?: Function, extractZipFn?: Function }} [options]
 */
export function createAssetPackManager(options = {}) {
  const baseDataDir = defaultHomeDataDir();
  const voicePackDir = options.voicePackDir
    ? path.resolve(options.voicePackDir)
    : path.join(baseDataDir, 'voice-packs', 'v0.9');
  const skinsDir = options.skinsDir
    ? path.resolve(options.skinsDir)
    : path.join(baseDataDir, 'skins');
  const releaseBaseUrl = String(options.releaseBaseUrl || DEFAULT_RELEASE_BASE).replace(/\/+$/, '');
  const fetchFn = options.fetchImpl || globalThis.fetch;
  const extractZip = options.extractZipFn || defaultExtractZip;

  let voiceState = {
    state: 'idle',
    installed: false,
    progress: 0,
    downloadedBytes: 0,
    totalBytes: 0,
    error: '',
    updatedAt: 0,
  };
  let voicePromise = null;

  const skinStates = {
    crown: { state: 'idle', installed: false, error: '', updatedAt: 0 },
    pajama: { state: 'idle', installed: false, error: '', updatedAt: 0 },
    ultimate: { state: 'idle', installed: false, error: '', updatedAt: 0 },
  };
  const skinPromises = new Map();

  function isVoicePackInstalled() {
    if (existsSync(path.join(voicePackDir, 'manifest.json'))) return true;
    const probe = ['hydrogen', 'carbon', 'claude', 'gpt'].every((r) =>
      existsSync(path.join(voicePackDir, r, 'switch-in-1.mp3')),
    );
    return probe;
  }

  function isSkinInstalled(skinId) {
    if (!CHARACTER_SKINS[skinId] || skinId === 'default') return true;
    const dir = path.join(skinsDir, skinId);
    return existsSync(path.join(dir, 'neon-thinking.png')) || existsSync(path.join(dir, 'manifest.json'));
  }

  function getVoicePackStatus() {
    const installed = isVoicePackInstalled();
    if (installed && voiceState.state !== 'downloading') {
      return {
        ...voiceState,
        state: 'ready',
        installed: true,
        progress: 100,
        error: '',
      };
    }
    return {
      ...voiceState,
      installed,
    };
  }

  function getSkinsStatus() {
    const out = {};
    for (const skinId of ['crown', 'pajama', 'ultimate']) {
      const meta = CHARACTER_SKINS[skinId];
      const installed = isSkinInstalled(skinId);
      const cur = skinStates[skinId] || { state: 'idle', error: '', updatedAt: 0 };
      out[skinId] = {
        ...meta,
        state: installed && cur.state !== 'downloading' ? 'ready' : cur.state,
        installed,
        error: installed ? '' : cur.error,
        updatedAt: cur.updatedAt,
      };
    }
    return out;
  }

  async function downloadAndExtractArchive(assetName, targetDir, onProgress) {
    if (typeof fetchFn !== 'function') {
      throw new Error('当前运行环境不支持 fetch 下载资源包');
    }
    const url = `${releaseBaseUrl}/${encodeURIComponent(assetName)}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 180_000);
    let res;
    try {
      res = await fetchFn(url, { signal: controller.signal, redirect: 'follow' });
    } finally {
      clearTimeout(timer);
    }
    if (!res || !res.ok) {
      throw new Error(`下载失败 HTTP ${res?.status || 0}: ${assetName}`);
    }
    const ab = await res.arrayBuffer();
    const buf = Buffer.from(ab);
    if (buf.length < 64) {
      throw new Error(`资源包体积异常: ${assetName}`);
    }
    if (typeof onProgress === 'function') {
      onProgress(buf.length, buf.length);
    }
    mkdirSync(targetDir, { recursive: true });
    const tmpZip = path.join(targetDir, `.tmp-${Date.now()}-${process.pid}.zip`);
    try {
      writeFileSync(tmpZip, buf);
      await extractZip(tmpZip, targetDir);
      // 校验解压结果不含目录穿越或空目录
      const items = readdirSync(targetDir).filter((n) => !n.startsWith('.tmp-'));
      if (items.length === 0) {
        throw new Error(`资源包解压后为空: ${assetName}`);
      }
    } finally {
      try { rmSync(tmpZip, { force: true }); } catch {}
    }
  }

  async function ensureVoicePackDownloaded(force = false) {
    if (!force && isVoicePackInstalled()) {
      voiceState = { ...voiceState, state: 'ready', installed: true, progress: 100, error: '', updatedAt: Date.now() };
      return getVoicePackStatus();
    }
    if (voicePromise) return voicePromise;

    voiceState = {
      state: 'downloading',
      installed: false,
      progress: 10,
      downloadedBytes: 0,
      totalBytes: 0,
      error: '',
      updatedAt: Date.now(),
    };
    voicePromise = (async () => {
      try {
        await downloadAndExtractArchive('gemineko-voice-pack-v0.9.zip', voicePackDir, (dl, tot) => {
          voiceState = {
            ...voiceState,
            downloadedBytes: dl,
            totalBytes: tot,
            progress: 80,
            updatedAt: Date.now(),
          };
        });
        voiceState = {
          state: 'ready',
          installed: true,
          progress: 100,
          downloadedBytes: voiceState.downloadedBytes,
          totalBytes: voiceState.totalBytes,
          error: '',
          updatedAt: Date.now(),
        };
      } catch (err) {
        voiceState = {
          state: 'error',
          installed: isVoicePackInstalled(),
          progress: 0,
          downloadedBytes: 0,
          totalBytes: 0,
          error: err?.message || '语音包下载失败',
          updatedAt: Date.now(),
        };
      } finally {
        voicePromise = null;
      }
      return getVoicePackStatus();
    })();
    return voicePromise;
  }

  async function downloadSkinPack(skinId, force = false) {
    const meta = CHARACTER_SKINS[skinId];
    if (!meta || !meta.releaseAsset) {
      return { ok: false, error: `未知皮肤包: ${skinId}` };
    }
    if (!force && isSkinInstalled(skinId)) {
      skinStates[skinId] = { state: 'ready', installed: true, error: '', updatedAt: Date.now() };
      return { ok: true, skin: getSkinsStatus()[skinId] };
    }
    if (skinPromises.has(skinId)) {
      await skinPromises.get(skinId);
      return { ok: isSkinInstalled(skinId), skin: getSkinsStatus()[skinId] };
    }
    skinStates[skinId] = { state: 'downloading', installed: false, error: '', updatedAt: Date.now() };
    const p = (async () => {
      try {
        await downloadAndExtractArchive(meta.releaseAsset, path.join(skinsDir, skinId));
        skinStates[skinId] = { state: 'ready', installed: true, error: '', updatedAt: Date.now() };
      } catch (err) {
        skinStates[skinId] = {
          state: 'error',
          installed: isSkinInstalled(skinId),
          error: err?.message || '皮肤包下载失败',
          updatedAt: Date.now(),
        };
      } finally {
        skinPromises.delete(skinId);
      }
    })();
    skinPromises.set(skinId, p);
    await p;
    const st = getSkinsStatus()[skinId];
    return { ok: st.installed, skin: st };
  }

  /**
   * 解析指定角色 + 语音 ID 的真实本地音频文件；
   * 当非 Neon 角色语音包未安装或缺失单条音频时，无缝回退 Neon 对应音轨并返回 fallbackRole='neon'。
   * @param {string} rawRole
   * @param {string} rawVoiceId
   * @param {string} repoAudioDir
   * @returns {{ ok: boolean, absPath: string, fallbackRole: string }}
   */
  function resolveVoiceAudioFile(rawRole, rawVoiceId, repoAudioDir) {
    const role = String(rawRole || '').trim().toLowerCase();
    const voiceId = String(rawVoiceId || '').trim().replace(/\.mp3$/i, '');
    if (!/^(neon|hydrogen|carbon|claude|gpt)$/.test(role) || !/^[a-z0-9][a-z0-9_-]{0,60}$/i.test(voiceId)) {
      return { ok: false, absPath: '', fallbackRole: '' };
    }

    const legacyNeonFile = EXISTING_NEON_AUDIO_MAP[voiceId];
    const neonPrimary = legacyNeonFile
      ? path.join(repoAudioDir, legacyNeonFile)
      : path.join(repoAudioDir, 'voices', 'neon', `${voiceId}.mp3`);
    const neonAlt = path.join(repoAudioDir, 'voices', 'neon', `${voiceId}.mp3`);
    const resolvedNeon = existsSync(neonPrimary) && statSync(neonPrimary).isFile()
      ? neonPrimary
      : (existsSync(neonAlt) && statSync(neonAlt).isFile() ? neonAlt : '');

    if (role === 'neon') {
      return resolvedNeon
        ? { ok: true, absPath: resolvedNeon, fallbackRole: '' }
        : { ok: false, absPath: '', fallbackRole: '' };
    }

    if (EXTRA_VOICE_ROLES.has(role)) {
      const roleFile = path.join(voicePackDir, role, `${voiceId}.mp3`);
      if (existsSync(roleFile) && statSync(roleFile).isFile()) {
        return { ok: true, absPath: roleFile, fallbackRole: '' };
      }
      // 合唱分句（例如 ach-all-chorus-2）也可能存在本地 neon 测试或直接回退 neon 合唱/同 ID
      if (resolvedNeon) {
        return { ok: true, absPath: resolvedNeon, fallbackRole: 'neon' };
      }
    }
    return { ok: false, absPath: '', fallbackRole: '' };
  }

  /**
   * 按当前佩戴皮肤解析立绘文件路径；未安装或缺失某动作时自动回退默认精灵。
   * @param {string} rawSkin
   * @param {string} fileName
   * @returns {{ absPath: string, skin: string, isSkin: boolean }|null}
   */
  function resolveSkinSpriteFile(rawSkin, fileName) {
    const skin = String(rawSkin || '').trim().toLowerCase();
    if (!skin || skin === 'default' || !CHARACTER_SKINS[skin]) return null;
    if (!SPRITE_FILE_RE.test(String(fileName || ''))) return null;
    const candidate = path.join(skinsDir, skin, fileName.toLowerCase());
    if (existsSync(candidate) && statSync(candidate).isFile()) {
      return { absPath: candidate, skin, isSkin: true };
    }
    return null;
  }

  return {
    voicePackDir,
    skinsDir,
    getVoicePackStatus,
    ensureVoicePackDownloaded,
    getSkinsStatus,
    downloadSkinPack,
    resolveVoiceAudioFile,
    resolveSkinSpriteFile,
  };
}
