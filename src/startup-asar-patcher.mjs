/**
 * @file Gemineko Hive v0.9.0 可选 0ms 原生 app.asar 无损强化补丁引擎。
 * 核心安全与共存准则：
 * 1. 仅使用独立标记块 (__GEMINEKO_STARTUP_0MS_START__ / __GEMINEKO_STARTUP_0MS_END__) 注入 dist/preload.js；
 * 2. 始终从当前 app.asar 增量读取并写回，绝对保留第三方补丁（如 chinese-toolkit、agy-meme、gemini-neko-hud）；
 * 3. 若已有 app.asar.bak 则绝不覆写；写入前通过 vm.Script 严格语法校验；
 * 4. 仅针对系统默认安装路径探测宿主运行锁；对显式指定 resourcesDir 的离线/沙箱目录绝不触发 taskkill。
 */

import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');

function resolveRawFs() {
  if (process.versions?.electron) {
    try {
      const req = createRequire(import.meta.url);
      const origFs = req('original-fs');
      if (origFs && typeof origFs.openSync === 'function') {
        return origFs;
      }
    } catch {}
  }
  return fs;
}

const rawFs = resolveRawFs();

export const STARTUP_ASAR_MARK_START = "'__GEMINEKO_STARTUP_0MS_START__';";
export const STARTUP_ASAR_MARK_END = "'__GEMINEKO_STARTUP_0MS_END__';";
export const STARTUP_ASAR_VERSION = '0.9.5';

/**
 * 剥离文本中成对出现的标记块及其紧邻前导空白。
 * @param {string} text
 * @param {string} startMark
 * @param {string} endMark
 * @returns {string}
 */
export function stripAsarMarkedBlock(text, startMark, endMark) {
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`(?:\\r?\\n)?[ \\t]*${esc(startMark)}[\\s\\S]*?${esc(endMark)}[ \\t]*`, 'g');
  return String(text || '').replace(re, '');
}

/**
 * 标准 Electron ASAR 轻量级无依赖读写与增量修补器。
 */
export class AsarArchive {
  static align4(n) {
    return (n + 3) & ~3;
  }

  static readExactSync(fd, buf, offset, length, position) {
    let total = 0;
    while (total < length) {
      const n = rawFs.readSync(fd, buf, offset + total, length - total, position + total);
      if (n <= 0) {
        throw new Error(`Unexpected EOF while reading ASAR at offset ${position + total} (read ${total}/${length})`);
      }
      total += n;
    }
    return total;
  }

  static writeExactSync(fd, buf, offset, length, position) {
    let total = 0;
    while (total < length) {
      const n = rawFs.writeSync(fd, buf, offset + total, length - total, position + total);
      if (n <= 0) {
        throw new Error(`Short write while writing ASAR at offset ${position + total} (wrote ${total}/${length})`);
      }
      total += n;
    }
    return total;
  }

  static readHeader(asarPath) {
    const fd = rawFs.openSync(asarPath, 'r');
    try {
      const sizeBuf = Buffer.alloc(8);
      this.readExactSync(fd, sizeBuf, 0, 8, 0);
      const headerSize = sizeBuf.readUInt32LE(4);
      const headerBuf = Buffer.alloc(headerSize);
      this.readExactSync(fd, headerBuf, 0, headerSize, 8);
      const jsonLen = headerBuf.readUInt32LE(4);
      const jsonStr = headerBuf.subarray(8, 8 + jsonLen).toString('utf8');
      const header = JSON.parse(jsonStr);
      const baseOffset = 8 + headerSize;
      return { header, baseOffset, headerSize, jsonLen };
    } finally {
      rawFs.closeSync(fd);
    }
  }

  static createHeaderBuffer(headerJson) {
    const jsonBuf = Buffer.from(headerJson, 'utf8');
    const jsonLen = jsonBuf.length;
    const alignedJsonLen = this.align4(jsonLen);
    const headerPayloadSize = 4 + alignedJsonLen;
    const headerBuf = Buffer.alloc(4 + headerPayloadSize);
    headerBuf.writeUInt32LE(headerPayloadSize, 0);
    headerBuf.writeUInt32LE(jsonLen, 4);
    jsonBuf.copy(headerBuf, 8);

    const sizeBuf = Buffer.alloc(8);
    sizeBuf.writeUInt32LE(4, 0);
    sizeBuf.writeUInt32LE(headerBuf.length, 4);
    return Buffer.concat([sizeBuf, headerBuf]);
  }

  static readFile(sourceAsar, relPath) {
    const { header, baseOffset } = this.readHeader(sourceAsar);
    const parts = String(relPath || '').replace(/\\/g, '/').split('/').filter(Boolean);
    let cur = header.files;
    for (const p of parts) {
      if (!cur || !cur[p]) return null;
      cur = cur[p].files ? cur[p].files : cur[p];
    }
    if (cur.unpacked) {
      const unpackedPath = path.join(`${sourceAsar}.unpacked`, ...parts);
      return rawFs.existsSync(unpackedPath) ? rawFs.readFileSync(unpackedPath) : null;
    }
    if (cur.offset === undefined || cur.size === undefined) return null;
    const fd = rawFs.openSync(sourceAsar, 'r');
    try {
      const buf = Buffer.alloc(cur.size);
      if (cur.size > 0) {
        this.readExactSync(fd, buf, 0, cur.size, baseOffset + parseInt(cur.offset, 10));
      }
      return buf;
    } finally {
      rawFs.closeSync(fd);
    }
  }

  static patchArchive(sourceAsar, targetAsar, filePatches) {
    const { header, baseOffset } = this.readHeader(sourceAsar);
    const srcFd = rawFs.openSync(sourceAsar, 'r');
    let destFd = null;
    try {
      const fileEntries = [];
      const walk = (dir, prefix) => {
        for (const [name, entry] of Object.entries(dir || {})) {
          const fp = prefix ? `${prefix}/${name}` : name;
          if (entry.files) walk(entry.files, fp);
          else fileEntries.push({ path: fp, entry });
        }
      };
      walk(header.files, '');

      const existing = new Set(fileEntries.map((f) => f.path));
      const packed = fileEntries.filter((f) => !f.entry.unpacked && f.entry.offset !== undefined);
      packed.sort((a, b) => parseInt(a.entry.offset, 10) - parseInt(b.entry.offset, 10));

      for (const item of packed) {
        item.oldOffset = parseInt(item.entry.offset, 10);
        item.oldSize = item.entry.size;
        const patch = filePatches[item.path];
        if (patch !== undefined && patch !== null) {
          const patchBuf = Buffer.isBuffer(patch) ? patch : Buffer.from(patch, 'utf8');
          item.patchBuffer = patchBuf;
          item.entry.size = patchBuf.length;
          if ('integrity' in item.entry) {
            delete item.entry.integrity;
          }
        }
      }

      for (const [rawPath, patch] of Object.entries(filePatches)) {
        const cleanPath = String(rawPath).replace(/\\/g, '/').replace(/^\/+/, '');
        if (!cleanPath || existing.has(cleanPath) || patch === undefined || patch === null) continue;
        const parts = cleanPath.split('/');
        let dir = header.files;
        for (let i = 0; i < parts.length - 1; i++) {
          const seg = parts[i];
          if (!dir[seg] || !dir[seg].files) dir[seg] = { files: {} };
          dir = dir[seg].files;
        }
        const fileName = parts[parts.length - 1];
        const patchBuf = Buffer.isBuffer(patch) ? patch : Buffer.from(patch, 'utf8');
        const newEntry = { size: patchBuf.length, offset: '0' };
        dir[fileName] = newEntry;
        existing.add(cleanPath);
        packed.push({ path: cleanPath, entry: newEntry, oldOffset: 0, oldSize: 0, patchBuffer: patchBuf });
      }

      let curOffset = 0n;
      for (const item of packed) {
        item.entry.offset = curOffset.toString();
        curOffset += BigInt(item.entry.size);
      }

      const newHeaderBuf = this.createHeaderBuffer(JSON.stringify(header));
      destFd = rawFs.openSync(targetAsar, 'w');
      this.writeExactSync(destFd, newHeaderBuf, 0, newHeaderBuf.length, 0);

      let writePos = newHeaderBuf.length;
      const copyChunk = 256 * 1024;
      const copyBuf = Buffer.alloc(copyChunk);
      for (const item of packed) {
        if (item.patchBuffer) {
          if (item.patchBuffer.length > 0) {
            this.writeExactSync(destFd, item.patchBuffer, 0, item.patchBuffer.length, writePos);
            writePos += item.patchBuffer.length;
          }
        } else {
          let remaining = item.oldSize;
          let readPos = baseOffset + item.oldOffset;
          while (remaining > 0) {
            const toRead = Math.min(remaining, copyChunk);
            this.readExactSync(srcFd, copyBuf, 0, toRead, readPos);
            this.writeExactSync(destFd, copyBuf, 0, toRead, writePos);
            readPos += toRead;
            writePos += toRead;
            remaining -= toRead;
          }
        }
      }
    } finally {
      if (destFd !== null) try { rawFs.closeSync(destFd); } catch {}
      try { rawFs.closeSync(srcFd); } catch {}
    }
  }
}

/**
 * 解析 Antigravity 安装目录与 resources/app.asar 路径。
 * @param {object} [opts]
 */
export function resolveAntigravityResources(opts = {}) {
  const candidates = [];
  if (opts.resourcesDir) candidates.push(path.resolve(opts.resourcesDir));
  if (opts.installDir) {
    const idir = path.resolve(opts.installDir);
    candidates.push(path.join(idir, 'resources'));
    candidates.push(path.join(idir, 'Contents', 'Resources'));
    candidates.push(idir);
  }

  const home = os.homedir();
  const localApp = process.env.LOCALAPPDATA || path.join(home, 'AppData', 'Local');
  const progFiles = process.env.ProgramFiles || 'C:\\Program Files';
  if (process.platform === 'win32') {
    candidates.push(
      path.join(localApp, 'Programs', 'antigravity', 'resources'),
      path.join(localApp, 'Programs', 'Antigravity', 'resources'),
      path.join(progFiles, 'Antigravity', 'resources'),
    );
  } else if (process.platform === 'darwin') {
    candidates.push(
      '/Applications/Antigravity.app/Contents/Resources',
      path.join(home, 'Applications', 'Antigravity.app', 'Contents', 'Resources'),
    );
  } else {
    candidates.push(
      '/usr/share/antigravity/resources',
      '/opt/Antigravity/resources',
      path.join(home, '.local', 'share', 'antigravity', 'resources'),
    );
  }

  let resourcesDir = '';
  for (const dir of candidates) {
    if (!dir) continue;
    if (rawFs.existsSync(path.join(dir, 'app.asar'))) {
      resourcesDir = dir;
      break;
    }
  }
  const asarPath = resourcesDir ? path.join(resourcesDir, 'app.asar') : '';
  const bakPath = resourcesDir ? path.join(resourcesDir, 'app.asar.bak') : '';
  return { resourcesDir, asarPath, bakPath };
}

function buildZeroMsSplashBlock() {
  const fn = function __geminekoSetup0msSplash() {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    const proto = String(window.location?.protocol || '').toLowerCase();
    if (proto === 'plugin:' || proto === 'devtools:') return;

    let enabled = true;
    let focusMode = false;
    let motionOff = false;
    let startupEnabled = true;
    let preset = 'auto';

    try {
      const fsMod = typeof require === 'function' ? require('fs') : null;
      const pathMod = typeof require === 'function' ? require('path') : null;
      const osMod = typeof require === 'function' ? require('os') : null;
      if (fsMod && pathMod && osMod) {
        const sidecarDataDir = pathMod.join(osMod.homedir(), '.gemini', 'antigravity', 'sidecar_data', 'gemineko-hive');
        const cfgFiles = [
          pathMod.join(sidecarDataDir, 'hive_board', 'data', 'theme-config.json'),
          pathMod.join(sidecarDataDir, 'theme-config.json'),
        ];
        for (const cfgFile of cfgFiles) {
          if (!fsMod.existsSync(cfgFile)) continue;
          const parsed = JSON.parse(fsMod.readFileSync(cfgFile, 'utf8'));
          if (parsed && typeof parsed === 'object') {
            if (parsed.enabled === false) enabled = false;
            if (parsed.focusMode === true) focusMode = true;
            if (parsed.motionLevel === 'off') motionOff = true;
            if (parsed.startup && parsed.startup.enabled === false) startupEnabled = false;
            if (typeof parsed.preset === 'string' && parsed.preset.trim()) preset = parsed.preset.trim();
            break;
          }
        }
      }
    } catch {}

    if (!enabled || focusMode || motionOff || !startupEnabled) return;

    const resolveSplashPalette = (rawPreset) => {
      let effective = String(rawPreset || 'auto').toLowerCase();
      if (effective === 'auto') {
        try {
          const isLight = Boolean(window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches);
          effective = isLight ? 'nebula-day' : 'starry-nest';
        } catch {
          effective = 'starry-nest';
        }
      }
      if (effective === 'nebula-day' || effective === 'light') {
        return {
          preset: effective,
          bgColor: '#eef2fc',
          bgImage: 'radial-gradient(1.6px 1.6px at 18% 24%,rgba(99,102,241,.42) 0,transparent 100%),radial-gradient(1.3px 1.3px at 78% 28%,rgba(124,58,237,.36) 0,transparent 100%),radial-gradient(1.5px 1.5px at 32% 74%,rgba(236,72,153,.34) 0,transparent 100%),radial-gradient(1.3px 1.3px at 84% 68%,rgba(59,130,246,.36) 0,transparent 100%),radial-gradient(66% 62% at 50% 44%,#ffffff 0%,#eef2fc 62%,#dde6fa 100%)',
          color: '#1e1b4b',
          starGlow: 'rgba(99,102,241,0.34)',
        };
      }
      if (effective === 'cream-paper') {
        return {
          preset: effective,
          bgColor: '#f5ede1',
          bgImage: 'radial-gradient(1.6px 1.6px at 18% 24%,rgba(217,119,6,.36) 0,transparent 100%),radial-gradient(1.3px 1.3px at 78% 28%,rgba(180,83,9,.3) 0,transparent 100%),radial-gradient(1.5px 1.5px at 32% 74%,rgba(234,88,12,.28) 0,transparent 100%),radial-gradient(1.3px 1.3px at 84% 68%,rgba(245,158,11,.34) 0,transparent 100%),radial-gradient(66% 62% at 50% 44%,#fffdf8 0%,#f5ede1 62%,#eadcc8 100%)',
          color: '#231c16',
          starGlow: 'rgba(217,119,6,0.34)',
        };
      }
      if (effective === 'carbon-obsidian') {
        return {
          preset: effective,
          bgColor: '#05060a',
          bgImage: 'radial-gradient(1.5px 1.5px at 18% 24%,rgba(226,232,240,.5) 0,transparent 100%),radial-gradient(1.2px 1.2px at 78% 28%,rgba(148,163,184,.45) 0,transparent 100%),radial-gradient(1.5px 1.5px at 32% 74%,rgba(99,102,241,.42) 0,transparent 100%),radial-gradient(1.2px 1.2px at 84% 68%,rgba(56,189,248,.42) 0,transparent 100%),radial-gradient(64% 60% at 50% 44%,#141720 0%,#090b12 62%,#05060a 100%)',
          color: '#F8FAFC',
          starGlow: 'rgba(129,140,248,0.36)',
        };
      }
      return {
        preset: effective,
        bgColor: '#060812',
        bgImage: 'radial-gradient(66% 58% at 50% 44%,#141a38 0%,#080c1e 56%,#060812 100%)',
        color: '#F8FAFC',
        starGlow: 'rgba(139,92,246,0.45)',
      };
    };

    const SPLASH_ID = 'gemineko-0ms-splash';
    const STYLE_ID = 'gemineko-0ms-splash-style';
    const SESSION_KEY = '__gemineko_startup_played_v1__';
    try {
      if (window.sessionStorage && window.sessionStorage.getItem(SESSION_KEY) === '1') return;
    } catch {}
    if (document.getElementById(SPLASH_ID)) return;

    const palette = resolveSplashPalette(preset);
    try {
      if (document.documentElement) {
        document.documentElement.style.backgroundColor = palette.bgColor;
      }
    } catch {}
    const mountedAt = Date.now();
    let handedOff = false;
    let activeKeyHandler = null;
    let autoCloseTimer = null;

    const cleanupListeners = () => {
      if (activeKeyHandler) {
        try { window.removeEventListener('keydown', activeKeyHandler); } catch {}
        activeKeyHandler = null;
      }
      if (autoCloseTimer) {
        try { clearTimeout(autoCloseTimer); } catch {}
        autoCloseTimer = null;
      }
    };

    const mountNow = () => {
      if (handedOff || document.getElementById(SPLASH_ID)) return;
      const parent = document.body || document.documentElement;
      if (!parent) return;

      if (!document.getElementById(STYLE_ID) && (document.head || document.documentElement)) {
        const st = document.createElement('style');
        st.id = STYLE_ID;
        st.textContent = [
          `#${SPLASH_ID}{position:fixed;inset:0;z-index:2147482900;display:flex;align-items:center;justify-content:center;pointer-events:auto;cursor:pointer;user-select:none;opacity:1;transition:opacity 180ms ease;background-color:${palette.bgColor};background-image:${palette.bgImage};color:${palette.color};}`,
          `#${SPLASH_ID} .gk0-beacon{width:14px;height:14px;border-radius:999px;background:radial-gradient(circle,#ffffff 0%,#e0e7ff 38%,rgba(167,139,250,0) 76%);box-shadow:0 0 24px 8px ${palette.starGlow};animation:gk0Beacon 1.6s ease-in-out infinite;}`,
          '@keyframes gk0Beacon{0%,100%{transform:scale(0.82);opacity:0.55;}50%{transform:scale(1.18);opacity:0.95;}}',
        ].join('');
        (document.head || document.documentElement).appendChild(st);
      }

      const el = document.createElement('div');
      el.id = SPLASH_ID;
      el.dataset.preset = palette.preset;
      el.innerHTML = '<div class="gk0-beacon"></div>';
      const closeSplash = () => {
        if (handedOff) return;
        handedOff = true;
        cleanupListeners();
        el.style.opacity = '0';
        el.style.pointerEvents = 'none';
        setTimeout(() => {
          try { el.remove(); } catch {}
          try { document.getElementById(STYLE_ID)?.remove(); } catch {}
        }, 250);
      };
      activeKeyHandler = (e) => {
        if (e.key === 'Escape') closeSplash();
      };
      el.addEventListener('pointerdown', closeSplash);
      window.addEventListener('keydown', activeKeyHandler);
      parent.appendChild(el);
      autoCloseTimer = setTimeout(closeSplash, 4800);
    };

    window.__GEMINEKO_0MS_SPLASH__ = {
      mountedAt,
      handoff() {
        handedOff = true;
        cleanupListeners();
        const el = document.getElementById(SPLASH_ID);
        if (el) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          setTimeout(() => {
            try { el.remove(); } catch {}
            try { document.getElementById(STYLE_ID)?.remove(); } catch {}
          }, 220);
        }
        return { hadSplash: true, elapsedMs: Math.max(0, Date.now() - mountedAt) };
      },
    };

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', mountNow, { once: true });
    } else {
      mountNow();
    }
  };

  return [
    '',
    STARTUP_ASAR_MARK_START,
    '(() => {',
    '  try {',
    `    (${fn.toString()})();`,
    '  } catch (e) {}',
    '})();',
    STARTUP_ASAR_MARK_END,
    '',
  ].join('\n');
}

function isAntigravityProcessRunning() {
  try {
    if (process.platform === 'win32') {
      const out = execFileSync('tasklist', ['/FI', 'IMAGENAME eq Antigravity.exe', '/NH'], { encoding: 'utf8', timeout: 5000 });
      return /Antigravity\.exe/i.test(out);
    }
    const out = execFileSync('pgrep', ['-f', 'Antigravity'], { encoding: 'utf8', timeout: 5000 });
    return Boolean(out.trim());
  } catch {
    return false;
  }
}

function isRunningInsideAntigravityTree() {
  try {
    const terms = [process.env.TERM_PROGRAM, process.env.VSCODE_GIT_ASKPASS_NODE, process.execPath].join(' ');
    return /antigravity/i.test(terms) || Boolean(process.env.ANTIGRAVITY_CLI_ALIAS);
  } catch {
    return false;
  }
}

function buildCliCommandHint(action) {
  const cliScript = path.join(REPO_ROOT, 'bin', 'gemineko-hive.mjs');
  return `node "${cliScript}" startup-asar ${action}`;
}

/**
 * 只读检查原生 app.asar 当前 0ms 启动强化补丁状态与第三方补丁共存信息。
 * @param {object} [opts]
 */
export function getStartupAsarStatus(opts = {}) {
  const { resourcesDir, asarPath, bakPath } = resolveAntigravityResources(opts);
  const cliApplyCmd = buildCliCommandHint('apply');
  const cliRestoreCmd = buildCliCommandHint('restore');
  if (!resourcesDir || !rawFs.existsSync(asarPath)) {
    return {
      ok: true,
      found: false,
      resourcesDir: '',
      asarPath: '',
      bakExists: false,
      patched: false,
      version: '',
      hasLocalization: false,
      hasMemeRenderer: false,
      lockedByRunningApp: false,
      cliApplyCmd,
      cliRestoreCmd,
    };
  }
  let patched = false;
  let hasLocalization = false;
  let hasMemeRenderer = false;
  try {
    const preloadBuf = AsarArchive.readFile(asarPath, 'dist/preload.js');
    const mainBuf = AsarArchive.readFile(asarPath, 'dist/main.js');
    const preloadText = preloadBuf ? preloadBuf.toString('utf8') : '';
    const mainText = mainBuf ? mainBuf.toString('utf8') : '';
    patched = preloadText.includes(STARTUP_ASAR_MARK_START) && preloadText.includes(STARTUP_ASAR_MARK_END);
    hasLocalization =
      preloadText.includes('__ANTIGRAVITY_CHINESE_LOCALIZATION_START__') ||
      mainText.includes('__ANTIGRAVITY_CHINESE_LOCALIZATION_START__');
    hasMemeRenderer =
      preloadText.includes('__ANTIGRAVITY_MEME_RENDERER_START__') ||
      mainText.includes('__ANTIGRAVITY_MEME_RENDERER_START__');
  } catch {}
  return {
    ok: true,
    found: true,
    resourcesDir,
    asarPath,
    bakExists: rawFs.existsSync(bakPath),
    patched,
    version: patched ? STARTUP_ASAR_VERSION : '',
    hasLocalization,
    hasMemeRenderer,
    lockedByRunningApp: !opts.resourcesDir && !opts.skipProcessCheck ? isAntigravityProcessRunning() : false,
    cliApplyCmd,
    cliRestoreCmd,
  };
}

function sleepSync(ms) {
  const waitMs = Math.max(1, Math.floor(ms));
  try {
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, waitMs);
  } catch {
    const end = Date.now() + waitMs;
    while (Date.now() < end) {}
  }
}

function waitForAsarHandleRelease(asarPath, maxWaitMs = 3000) {
  const deadline = Date.now() + maxWaitMs;
  let delayMs = 80;
  while (Date.now() < deadline) {
    let unlocked = !isAntigravityProcessRunning();
    if (unlocked && rawFs.existsSync(asarPath)) {
      try {
        const fd = rawFs.openSync(asarPath, 'r+');
        rawFs.closeSync(fd);
      } catch {
        unlocked = false;
      }
    }
    if (unlocked) return true;
    const remaining = deadline - Date.now();
    if (remaining <= 0) break;
    sleepSync(Math.min(delayMs, remaining));
    delayMs = Math.min(800, Math.round(delayMs * 1.8));
  }
  return false;
}

function commitPatchedAsar(sourceAsar, targetAsar, filePatches, allowKillRunning) {
  const tmpAsar = `${targetAsar}.gk0ms.tmp.${process.pid}`;
  const prevAsar = `${targetAsar}.gkh.prev`;
  let movedPrev = false;
  try {
    AsarArchive.patchArchive(sourceAsar, tmpAsar, filePatches);
    try {
      if (rawFs.existsSync(targetAsar)) {
        try {
          if (rawFs.existsSync(prevAsar)) rawFs.unlinkSync(prevAsar);
        } catch {}
        rawFs.renameSync(targetAsar, prevAsar);
        movedPrev = true;
      }
      try {
        rawFs.renameSync(tmpAsar, targetAsar);
      } catch (renameErr) {
        if (renameErr?.code !== 'EBUSY' && renameErr?.code !== 'EPERM' && renameErr?.code !== 'EACCES' && allowKillRunning) {
          rawFs.copyFileSync(tmpAsar, targetAsar);
        } else {
          throw renameErr;
        }
      }
      if (movedPrev) {
        try {
          if (rawFs.existsSync(prevAsar)) rawFs.unlinkSync(prevAsar);
        } catch {}
        movedPrev = false;
      }
      return { written: true };
    } catch (err) {
      if (movedPrev && rawFs.existsSync(prevAsar)) {
        try {
          if (rawFs.existsSync(targetAsar)) {
            try { rawFs.unlinkSync(targetAsar); } catch {}
          }
          rawFs.renameSync(prevAsar, targetAsar);
          movedPrev = false;
        } catch {
          try {
            rawFs.copyFileSync(prevAsar, targetAsar);
            try { rawFs.unlinkSync(prevAsar); } catch {}
            movedPrev = false;
          } catch {}
        }
      }
      if (err?.code === 'EBUSY' || err?.code === 'EPERM' || err?.code === 'EACCES' || !allowKillRunning) {
        return { written: false, locked: true, error: err?.message || String(err) };
      }
      throw err;
    }
  } finally {
    try { if (rawFs.existsSync(tmpAsar)) rawFs.unlinkSync(tmpAsar); } catch {}
  }
}

/**
 * 增量写入或升级 app.asar 0ms 启动强化补丁（绝不覆盖汉化/表情包补丁与既有 .bak）。
 * @param {object} [opts]
 */
export function applyStartupAsarPatch(opts = {}) {
  const { resourcesDir, asarPath, bakPath } = resolveAntigravityResources(opts);
  const cliApplyCmd = buildCliCommandHint('apply');
  if (!resourcesDir || !rawFs.existsSync(asarPath)) {
    throw new Error('未检测到 Antigravity 客户端 app.asar 目录，仅可使用 CDP 默认启动动画');
  }
  const allowKillRunning = Boolean(opts.allowKillRunning);
  const checkHostRunning = !opts.resourcesDir && !opts.skipProcessCheck;
  const hostRunning = checkHostRunning && isAntigravityProcessRunning();
  if (!allowKillRunning && hostRunning) {
    return {
      ok: false,
      locked: true,
      needsExternalRestart: true,
      cliApplyCmd,
      message: 'Antigravity 正在运行中并占用 app.asar；请关闭客户端后在独立终端运行一键补丁命令',
      status: getStartupAsarStatus(opts),
    };
  }

  let closedForPatch = false;
  if (allowKillRunning && hostRunning) {
    if (!opts.forceSelf && isRunningInsideAntigravityTree()) {
      return {
        ok: false,
        locked: true,
        needsExternalRestart: true,
        cliApplyCmd,
        message: '检测到当前命令运行在 Antigravity 内置终端中；为防止中断会话，请关闭 Antigravity 后在系统终端运行该命令',
        status: getStartupAsarStatus(opts),
      };
    }
    if (process.platform === 'win32') {
      execFileSync('taskkill', ['/F', '/IM', 'Antigravity.exe'], { stdio: 'ignore', timeout: 8000 });
      waitForAsarHandleRelease(asarPath, 3000);
      closedForPatch = true;
    }
  }

  if (!rawFs.existsSync(bakPath)) {
    rawFs.copyFileSync(asarPath, bakPath);
  }

  const preloadBuf = AsarArchive.readFile(asarPath, 'dist/preload.js');
  if (!preloadBuf) {
    throw new Error('app.asar 中未找到 dist/preload.js，已安全中止');
  }
  const rawPreload = preloadBuf.toString('utf8');
  const cleaned = stripAsarMarkedBlock(rawPreload, STARTUP_ASAR_MARK_START, STARTUP_ASAR_MARK_END).trimEnd();
  const nextPreload = `${cleaned}\n${buildZeroMsSplashBlock()}`;
  new vm.Script(nextPreload);

  const writeRes = commitPatchedAsar(asarPath, asarPath, { 'dist/preload.js': nextPreload }, allowKillRunning);
  if (!writeRes.written) {
    return {
      ok: false,
      locked: true,
      needsExternalRestart: true,
      cliApplyCmd,
      message: 'app.asar 当前被系统锁定，请关闭 Antigravity 后在独立终端执行一键补丁命令',
      status: getStartupAsarStatus(opts),
    };
  }

  if (closedForPatch && !opts.noRestart && process.platform === 'win32') {
    const exePath = path.join(path.dirname(resourcesDir), 'Antigravity.exe');
    if (rawFs.existsSync(exePath)) {
      spawn(exePath, [], { detached: true, stdio: 'ignore' }).unref();
    }
  }

  return {
    ok: true,
    action: 'applied',
    restarted: closedForPatch && !opts.noRestart,
    status: getStartupAsarStatus(opts),
  };
}

/**
 * 无损剥离 app.asar 中的 0ms 启动强化补丁（完整保留汉化与 agy-meme）。
 * @param {object} [opts]
 */
export function restoreStartupAsarPatch(opts = {}) {
  const { resourcesDir, asarPath } = resolveAntigravityResources(opts);
  const cliRestoreCmd = buildCliCommandHint('restore');
  if (!resourcesDir || !rawFs.existsSync(asarPath)) {
    throw new Error('未检测到 Antigravity 客户端 app.asar 目录');
  }
  const allowKillRunning = Boolean(opts.allowKillRunning);
  const checkHostRunning = !opts.resourcesDir && !opts.skipProcessCheck;
  const hostRunning = checkHostRunning && isAntigravityProcessRunning();
  if (!allowKillRunning && hostRunning) {
    return {
      ok: false,
      locked: true,
      needsExternalRestart: true,
      cliRestoreCmd,
      message: 'Antigravity 正在运行中并占用 app.asar；请关闭客户端后在独立终端运行无损移除命令',
      status: getStartupAsarStatus(opts),
    };
  }

  let closedForPatch = false;
  if (allowKillRunning && hostRunning) {
    if (!opts.forceSelf && isRunningInsideAntigravityTree()) {
      return {
        ok: false,
        locked: true,
        needsExternalRestart: true,
        cliRestoreCmd,
        message: '请在关闭 Antigravity 后于系统独立终端运行移除命令',
        status: getStartupAsarStatus(opts),
      };
    }
    if (process.platform === 'win32') {
      execFileSync('taskkill', ['/F', '/IM', 'Antigravity.exe'], { stdio: 'ignore', timeout: 8000 });
      waitForAsarHandleRelease(asarPath, 3000);
      closedForPatch = true;
    }
  }

  const preloadBuf = AsarArchive.readFile(asarPath, 'dist/preload.js');
  if (!preloadBuf) {
    throw new Error('app.asar 中未找到 dist/preload.js');
  }
  const rawPreload = preloadBuf.toString('utf8');
  const nextPreload = stripAsarMarkedBlock(rawPreload, STARTUP_ASAR_MARK_START, STARTUP_ASAR_MARK_END);
  if (nextPreload === rawPreload) {
    return {
      ok: true,
      action: 'noop',
      status: getStartupAsarStatus(opts),
    };
  }
  new vm.Script(nextPreload);

  const writeRes = commitPatchedAsar(asarPath, asarPath, { 'dist/preload.js': nextPreload }, allowKillRunning);
  if (!writeRes.written) {
    return {
      ok: false,
      locked: true,
      needsExternalRestart: true,
      cliRestoreCmd,
      message: 'app.asar 当前被系统锁定，请关闭 Antigravity 后在独立终端执行移除命令',
      status: getStartupAsarStatus(opts),
    };
  }

  if (closedForPatch && !opts.noRestart && process.platform === 'win32') {
    const exePath = path.join(path.dirname(resourcesDir), 'Antigravity.exe');
    if (rawFs.existsSync(exePath)) {
      spawn(exePath, [], { detached: true, stdio: 'ignore' }).unref();
    }
  }

  return {
    ok: true,
    action: 'restored',
    restarted: closedForPatch && !opts.noRestart,
    status: getStartupAsarStatus(opts),
  };
}
