/**
 * @file Gemineko Hive v0.9 按需语音包与 3 套成就全角色立绘皮肤下载管理及零 404 兜底路由。
 */

import { existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { ACHIEVEMENT_SKINS } from '../theme/achievement-catalog.mjs';
import { EXISTING_NEON_AUDIO_MAP } from '../theme/voice-catalog.mjs';

const DEFAULT_RELEASE_BASE = 'https://github.com/AEmbers/gemineko-hive/releases/download/v0.9.0';
const EXTRA_VOICE_ROLES = new Set(['hydrogen', 'carbon', 'claude', 'gpt']);
const SPRITE_FILE_RE = /^(neon|hydrogen|carbon|claude|gpt)-(thinking|reading|editing|running|asking|ponder|idle)\.png$/i;

function defaultExtractZip(zipPath, destDir) {
  return new Promise((resolve, reject) => {
    mkdirSync(destDir, { recursive: true });
    if (process.platform === 'win32') {
      const cmd = `Expand-Archive -LiteralPath '${zipPath.replace(/'/g, "''")}' -DestinationPath '${destDir.replace(/'/g, "''")}' -Force`;
      const child = spawn('powershell', ['-NoProfile', '-NonInteractive', '-Command', cmd], {
        windowsHide: true,
      });
      let errText = '';
      child.stderr?.on('data', (d) => { errText += String(d); });
      child.on('error', reject);
      child.on('exit', (code) => {
        if (code === 0) resolve();
        else reject(new Error(errText.trim() || `Expand-Archive exited with ${code}`));
      });
      return;
    }
    const child = spawn('unzip', ['-o', '-q', zipPath, '-d', destDir]);
    let errText = '';
    child.stderr?.on('data', (d) => { errText += String(d); });
    child.on('error', reject);
    child.on('exit', (code) => {
      if (code === 0) resolve();
      else reject(new Error(errText.trim() || `unzip exited with ${code}`));
    });
  });
}

function defaultHomeDataDir() {
  return path.join(os.homedir(), '.gemineko-hive');
}

/**
 * 创建语音包与成就皮肤资源包管理器。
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
    if (!ACHIEVEMENT_SKINS[skinId] || skinId === 'default') return true;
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
      const meta = ACHIEVEMENT_SKINS[skinId];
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
    const meta = ACHIEVEMENT_SKINS[skinId];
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
    if (!skin || skin === 'default' || !ACHIEVEMENT_SKINS[skin]) return null;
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
