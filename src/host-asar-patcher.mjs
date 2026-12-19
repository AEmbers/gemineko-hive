/**
 * @file Gemineko Hive v0.8.3 极薄 app.asar 主进程引导钩子引擎（免 19222 端口 + 0ms 防白屏）。
 * 核心安全与共存准则：
 * 1. 仅使用独立标记块 (__GEMINEKO_HOST_LOADER_START__ / __GEMINEKO_HOST_LOADER_END__) 增量注入 dist/main.js；
 * 2. 不修改 dist/preload.js（避开沙箱/上下文隔离限制），所有业务逻辑、主题、彩蛋与汉化词典留在 Sidecar 热引擎；
 * 3. 始终从当前 app.asar 增量读取并写回，绝对保留第三方补丁（如 chinese-toolkit、agy-meme）；已有 app.asar.bak 绝不覆写；
 * 4. 写入前通过 vm.Script 严格语法校验；宿主运行锁定时绝不强杀自身进程，优雅返回独立终端一键命令。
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

export const HOST_ASAR_MARK_START = "'__GEMINEKO_HOST_LOADER_START__';";
export const HOST_ASAR_MARK_END = "'__GEMINEKO_HOST_LOADER_END__';";
export const HOST_ASAR_VERSION = '0.8.7';

/**
 * 剥离文本中成对出现的标记块及其紧邻前导换行与空白。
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
 * 返回默认 Sidecar 运行时端点名片路径。
 * @returns {string}
 */
export function getDefaultRuntimeEndpointPath() {
  return path.join(os.homedir(), '.gemini', 'antigravity', 'sidecar_data', 'gemineko-hive', 'runtime-endpoint.json');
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

/**
 * 生成写入 dist/main.js 末尾的极薄主进程引导脚本。
 * 全程运行在 Electron 主进程中，直连 127.0.0.1 Sidecar 并向 Hub webContents 注入主世界脚本。
 */
export function buildMainHostLoaderBlock() {
  const fn = function __geminekoInstallMainHostLoader() {
    if (globalThis.__GEMINEKO_MAIN_LOADER_INSTALLED__) return;
    globalThis.__GEMINEKO_MAIN_LOADER_INSTALLED__ = true;

    const electron = require('electron');
    const cryptoMod = require('crypto');
    const fsMod = require('fs');
    const httpMod = require('http');
    const osMod = require('os');
    const pathMod = require('path');

    const { app, webContents } = electron || {};
    if (!app || !webContents) return;

    // 解锁主世界冷启音频自动播放策略，避免重播有声但冷启无手势被静音拦截
    try {
      if (typeof app.isReady !== 'function' || !app.isReady()) {
        app.commandLine?.appendSwitch?.('autoplay-policy', 'no-user-gesture-required');
      }
    } catch {}

    const sidecarDataDir = pathMod.join(osMod.homedir(), '.gemini', 'antigravity', 'sidecar_data', 'gemineko-hive');
    const endpointFile = pathMod.join(sidecarDataDir, 'runtime-endpoint.json');
    const coldCacheScriptFile = pathMod.join(sidecarDataDir, 'cold-startup-cache.js');
    const coldCacheMetaFile = pathMod.join(sidecarDataDir, 'cold-startup-meta.json');
    const coldThemeCacheFile = pathMod.join(sidecarDataDir, 'cold-theme-cache.json');
    const configFiles = [
      pathMod.join(sidecarDataDir, 'hive_board', 'data', 'theme-config.json'),
      pathMod.join(sidecarDataDir, 'theme-config.json'),
    ];
    const RETRY_DELAYS = [120, 180, 220, 250, 250, 250, 300, 300, 300, 350, 350, 400, 400, 400, 500, 500, 500, 600, 800, 1000, 1500, 2000, 3000];

    const tracked = new Set();
    const retryTimers = new Map();
    const retryCounts = new Map();
    const inFlightWc = new WeakSet();
    const inFlightAbort = new WeakMap();
    const pendingForceWc = new WeakSet();
    const coldAttemptedWc = new WeakSet();
    const coldThemeInjectedWc = new WeakSet();
    let dirWatcher = null;
    let watchDebounce = null;
    let lastObservedSig = '';
    let coldAssetSrv = null;
    let coldAssetBaseUrl = '';
    let coldAssetCloseTimer = null;

    const closeColdAssetServer = () => {
      if (coldAssetCloseTimer) {
        clearTimeout(coldAssetCloseTimer);
        coldAssetCloseTimer = null;
      }
      if (coldAssetSrv) {
        try { coldAssetSrv.close(); } catch {}
        coldAssetSrv = null;
      }
      coldAssetBaseUrl = '';
    };

    const ensureColdAssetServer = (meta) =>
      new Promise((resolve) => {
        if (coldAssetSrv && coldAssetBaseUrl) {
          resolve(coldAssetBaseUrl);
          return;
        }
        try {
          const token = cryptoMod.randomBytes(12).toString('hex');
          const prefix = `/__gk_cold/${token}`;
          const spritesRoot = meta?.spritesDir ? pathMod.resolve(String(meta.spritesDir)) : '';
          const audioRoot = meta?.audioDir ? pathMod.resolve(String(meta.audioDir)) : '';
          const customVideoFile = meta?.customVideoPath ? pathMod.resolve(String(meta.customVideoPath)) : '';
          const MIME = {
            '.png': 'image/png',
            '.webp': 'image/webp',
            '.jpg': 'image/jpeg',
            '.jpeg': 'image/jpeg',
            '.svg': 'image/svg+xml',
            '.mp3': 'audio/mpeg',
            '.wav': 'audio/wav',
            '.ogg': 'audio/ogg',
            '.mp4': 'video/mp4',
            '.webm': 'video/webm',
          };
          const safeResolveUnder = (baseDir, relPath) => {
            if (!baseDir || !relPath || relPath.includes('..') || relPath.includes('\0')) return '';
            const full = pathMod.resolve(baseDir, relPath);
            const rel = pathMod.relative(baseDir, full);
            if (!rel || rel.startsWith('..') || pathMod.isAbsolute(rel)) return '';
            return full;
          };
          const srv = httpMod.createServer((req, res) => {
            try {
              const rawUrl = String(req.url || '');
              const pathname = rawUrl.split('?')[0];
              if (req.method !== 'GET' || !pathname.startsWith(prefix + '/')) {
                res.writeHead(404);
                res.end();
                return;
              }
              const sub = decodeURIComponent(pathname.slice(prefix.length));
              const queryStr = rawUrl.includes('?') ? rawUrl.slice(rawUrl.indexOf('?') + 1) : '';
              const queryParams = queryStr ? new URLSearchParams(queryStr) : null;
              let filePath = '';
              if (sub.startsWith('/gemineko-sprites/')) {
                const spriteSub = sub.slice('/gemineko-sprites/'.length);
                const reqPack = queryParams ? String(queryParams.get('pack') || '').trim().toLowerCase() : '';
                if (reqPack === 'holo') {
                  const mRole = /^(neon|hydrogen|helium|carbon|claude|gpt)(?:-[a-z0-9_-]+)?\.png$/i.exec(spriteSub);
                  const roleKey = mRole ? mRole[1].toLowerCase() : 'neon';
                  const cands = [
                    safeResolveUnder(spritesRoot, 'holo/' + roleKey + '.png'),
                    safeResolveUnder(spritesRoot, 'holo/neon.png'),
                  ];
                  filePath = cands.find((p) => p && fsMod.existsSync(p)) || '';
                } else {
                  filePath = safeResolveUnder(spritesRoot, spriteSub);
                }
              } else if (sub.startsWith('/gemineko-audio/')) {
                filePath = safeResolveUnder(audioRoot, sub.slice('/gemineko-audio/'.length));
              } else if (sub === '/api/startup/custom-video' && customVideoFile && fsMod.existsSync(customVideoFile)) {
                filePath = customVideoFile;
              }
              if (!filePath || !fsMod.existsSync(filePath)) {
                res.writeHead(404, { 'Access-Control-Allow-Origin': '*' });
                res.end();
                return;
              }
              const stat = fsMod.statSync(filePath);
              if (!stat.isFile()) {
                res.writeHead(404, { 'Access-Control-Allow-Origin': '*' });
                res.end();
                return;
              }
              const ext = pathMod.extname(filePath).toLowerCase();
              const mime = MIME[ext] || 'application/octet-stream';
              const range = String(req.headers?.range || '');
              if (range && range.startsWith('bytes=')) {
                const m = /^bytes=(\d*)-(\d*)$/.exec(range);
                const start = m && m[1] ? Number(m[1]) : 0;
                const end = m && m[2] ? Math.min(stat.size - 1, Number(m[2])) : stat.size - 1;
                if (Number.isFinite(start) && Number.isFinite(end) && start <= end && start < stat.size) {
                  res.writeHead(206, {
                    'Access-Control-Allow-Origin': '*',
                    'Content-Type': mime,
                    'Accept-Ranges': 'bytes',
                    'Content-Range': `bytes ${start}-${end}/${stat.size}`,
                    'Content-Length': end - start + 1,
                    'Cache-Control': 'public, max-age=60',
                  });
                  fsMod.createReadStream(filePath, { start, end }).pipe(res);
                  return;
                }
              }
              res.writeHead(200, {
                'Access-Control-Allow-Origin': '*',
                'Content-Type': mime,
                'Content-Length': stat.size,
                'Accept-Ranges': 'bytes',
                'Cache-Control': 'public, max-age=60',
              });
              fsMod.createReadStream(filePath).pipe(res);
            } catch {
              try { res.writeHead(500); res.end(); } catch {}
            }
          });
          srv.on('error', () => {
            closeColdAssetServer();
            resolve('');
          });
          srv.listen(0, '127.0.0.1', () => {
            const addr = srv.address();
            const port = typeof addr === 'object' && addr ? addr.port : 0;
            if (!port) {
              closeColdAssetServer();
              resolve('');
              return;
            }
            coldAssetSrv = srv;
            coldAssetBaseUrl = `http://127.0.0.1:${port}${prefix}`;
            srv.unref?.();
            coldAssetCloseTimer = setTimeout(closeColdAssetServer, 30000);
            coldAssetCloseTimer.unref?.();
            resolve(coldAssetBaseUrl);
          });
        } catch {
          resolve('');
        }
      });

    const tryColdStartupInject = async (wc) => {
      if (!wc || wc.isDestroyed?.() || coldAttemptedWc.has(wc)) return false;
      if (!isTargetHubWebContents(wc, '')) return false;
      coldAttemptedWc.add(wc);
      try {
        const meta = readJsonSafe(coldCacheMetaFile);
        if (!meta || meta.canAutoPlay !== true) return false;
        if (!fsMod.existsSync(coldCacheScriptFile)) return false;
        const canRun = await wc.executeJavaScript(
          `(() => {
            if (window.__GEMINEKO_SIDECAR_MODE__ || window.__GEMINEKO_CDP_OVERLAY_V7__ || window.__GEMINEKO_STARTUP_PLAYING__ || window.__GEMINEKO_COLD_STARTUP_BOOTED__) return false;
            try { if (window.sessionStorage && window.sessionStorage.getItem('__gemineko_startup_played_v1__') === '1') return false; } catch {}
            return true;
          })()`,
          false,
        );
        if (!canRun) return false;
        const assetBase = await ensureColdAssetServer(meta);
        if (!assetBase || wc.isDestroyed?.()) return false;
        const coldScript = fsMod.readFileSync(coldCacheScriptFile, 'utf8');
        if (!coldScript || coldScript.length < 100) return false;
        await wc.executeJavaScript(
          `window.__GEMINEKO_COLD_ASSET_SERVER__ = ${JSON.stringify(assetBase)};\n${coldScript}`,
          false,
        );
        return true;
      } catch {
        return false;
      }
    };

    const readJsonSafe = (fp) => {
      try {
        if (!fsMod.existsSync(fp)) return null;
        return JSON.parse(fsMod.readFileSync(fp, 'utf8'));
      } catch {
        return null;
      }
    };

    const computeTokenFp = (tok) => {
      const s = String(tok || '').trim();
      if (!s) return '';
      try {
        return cryptoMod.createHash('sha256').update(s).digest('hex').slice(0, 12);
      } catch {
        return '';
      }
    };

    const isPidAlive = (pid) => {
      if (!Number.isInteger(pid) || pid <= 0) return true;
      try {
        process.kill(pid, 0);
        return true;
      } catch (err) {
        return Boolean(err && err.code === 'EPERM');
      }
    };

    const readValidEndpoint = () => {
      const ep = readJsonSafe(endpointFile);
      if (!ep || typeof ep !== 'object') return null;
      const origin = String(ep.origin || '').trim().replace(/\/+$/, '');
      const m = /^http:\/\/127\.0\.0\.1:(\d{1,5})$/.exec(origin);
      if (!m) return null;
      const port = Number(m[1]);
      if (!Number.isInteger(port) || port < 1 || port > 65535) return null;
      const token = String(ep.token || '').trim();
      const tokenFp = computeTokenFp(token);
      const pid = Number(ep.pid || 0) || 0;
      const updatedAt = Number(ep.updatedAt || 0) || 0;
      return { origin, port, token, tokenFp, pid, updatedAt, sig: `${origin}|${pid}|${tokenFp}|${updatedAt}` };
    };

    const readColdThemeCache = () => {
      const cached = readJsonSafe(coldThemeCacheFile);
      if (!cached || typeof cached !== 'object' || cached.enabled === false) return null;
      const css = typeof cached.css === 'string' ? cached.css : '';
      const earlyCss = typeof cached.earlyCss === 'string' ? cached.earlyCss : '';
      const bgColor = typeof cached.bgColor === 'string' ? cached.bgColor.trim() : '';
      const attrs = cached.htmlAttrs && typeof cached.htmlAttrs === 'object' ? cached.htmlAttrs : {};
      if (!css && !earlyCss && !bgColor) return null;
      return { css, earlyCss, bgColor, attrs };
    };

    const readThemeEarlyBg = () => {
      const meta = readJsonSafe(coldCacheMetaFile);
      if (meta && meta.canAutoPlay === true) return '#060812';
      const coldTheme = readColdThemeCache();
      if (coldTheme && coldTheme.bgColor) return coldTheme.bgColor;
      for (const cf of configFiles) {
        const cfg = readJsonSafe(cf);
        if (!cfg || typeof cfg !== 'object') continue;
        if (cfg.enabled === false) return '';
        if (cfg.preset === 'starry-nest') return '#0B0E1C';
        if (cfg.preset === 'carbon-obsidian') return '#090B12';
        if (cfg.preset === 'emerald-matrix') return '#071310';
        const packMode = String(cfg.activeThemePack?.mode || '').toLowerCase();
        if (packMode === 'dark') return '#0B0E1C';
        return '';
      }
      return '';
    };

    const applyEarlyWindowChrome = (win) => {
      try {
        if (!win || win.isDestroyed?.()) return;
        const bg = readThemeEarlyBg();
        if (!bg) return;
        if (typeof win.setBackgroundColor === 'function') {
          win.setBackgroundColor(bg);
        }
        if (typeof win.setTitleBarOverlay === 'function') {
          try {
            const isLight = /^#[def]/i.test(bg);
            win.setTitleBarOverlay({ color: bg, symbolColor: isLight ? '#1e293b' : '#e2e8f0' });
          } catch {}
        }
      } catch {}
    };

    const isTargetHubWebContents = (wc, endpointOrigin) => {
      if (!wc || wc.isDestroyed?.()) return false;
      const wcType = typeof wc.getType === 'function' ? wc.getType() : '';
      if (wcType === 'webview' || wcType === 'devtools' || wcType === 'backgroundPage') return false;
      const urlStr = String(typeof wc.getURL === 'function' ? wc.getURL() : '');
      if (!/^https?:\/\/(127\.0\.0\.1|localhost):\d+(\/|$)/i.test(urlStr)) return false;
      if (endpointOrigin && (urlStr === endpointOrigin || urlStr.startsWith(`${endpointOrigin}/`))) return false;
      return true;
    };

    const applyEarlySurfaceCss = (wc) => {
      if (!wc || wc.isDestroyed?.()) return;
      const urlStr = String(typeof wc.getURL === 'function' ? wc.getURL() : '');
      if (!/^https?:\/\/(127\.0\.0\.1|localhost):\d+(\/|$)/i.test(urlStr)) return;
      if (typeof wc.insertCSS !== 'function') return;
      const coldTheme = readColdThemeCache();
      if (coldTheme && coldTheme.earlyCss) {
        wc.insertCSS(coldTheme.earlyCss).catch(() => {});
        return;
      }
      const bg = readThemeEarlyBg();
      if (!bg) return;
      wc.insertCSS(`html,body{background-color:${bg} !important;}`).catch(() => {});
    };

    const tryColdThemeInject = async (wc) => {
      if (!wc || wc.isDestroyed?.() || coldThemeInjectedWc.has(wc)) return false;
      if (!isTargetHubWebContents(wc, '')) return false;
      const coldTheme = readColdThemeCache();
      if (!coldTheme || !coldTheme.css) return false;
      coldThemeInjectedWc.add(wc);
      try {
        await wc.executeJavaScript(
          `(() => {
            if (window.__GEMINEKO_SIDECAR_MODE__ || window.__GEMINEKO_CDP_OVERLAY_V7__ || document.getElementById('gemineko-host-theme-v5')) return false;
            const root = document.documentElement;
            if (!root) return false;
            const attrs = ${JSON.stringify(coldTheme.attrs)};
            for (const [k, v] of Object.entries(attrs)) {
              if (k && typeof v === 'string' && !root.hasAttribute(k)) root.setAttribute(k, v);
            }
            let st = document.getElementById('gemineko-cold-theme-preview');
            if (!st) {
              st = document.createElement('style');
              st.id = 'gemineko-cold-theme-preview';
              (document.head || root).appendChild(st);
            }
            st.textContent = ${JSON.stringify(coldTheme.css)};
            return true;
          })()`,
          false,
        );
        return true;
      } catch {
        return false;
      }
    };

    const fetchBootstrapScript = (ep, timeoutMs = 600, registerAbort = null) =>
      new Promise((resolve) => {
        let settled = false;
        const done = (val) => {
          if (settled) return;
          settled = true;
          resolve(val);
        };
        const reqPath = `/api/host-bootstrap.js?token=${encodeURIComponent(ep.token || '')}`;
        const req = httpMod.request(
          {
            hostname: '127.0.0.1',
            port: ep.port,
            path: reqPath,
            method: 'GET',
            timeout: timeoutMs,
          },
          (res) => {
            res.on('error', () => done(''));
            res.on('aborted', () => done(''));
            if (res.statusCode !== 200) {
              res.resume();
              done('');
              return;
            }
            const chunks = [];
            res.on('data', (c) => chunks.push(c));
            res.on('end', () => done(Buffer.concat(chunks).toString('utf8')));
          },
        );
        if (typeof registerAbort === 'function') {
          registerAbort(() => {
            try { req.destroy(); } catch {}
            done('');
          });
        }
        req.on('timeout', () => {
          try { req.destroy(); } catch {}
          done('');
        });
        req.on('error', () => done(''));
        req.end();
      });

    const clearRetry = (wc) => {
      const t = retryTimers.get(wc);
      if (t) clearTimeout(t);
      retryTimers.delete(wc);
    };

    const ensureEndpointWatcher = () => {
      if (dirWatcher || !fsMod.existsSync(sidecarDataDir)) return;
      try {
        dirWatcher = fsMod.watch(sidecarDataDir, (_evt, fname) => {
          if (fname && !String(fname).startsWith('runtime-endpoint.json')) return;
          if (watchDebounce) clearTimeout(watchDebounce);
          watchDebounce = setTimeout(() => {
            watchDebounce = null;
            const ep = readValidEndpoint();
            if (!ep || ep.sig === lastObservedSig || !isPidAlive(ep.pid)) return;
            for (const wc of tracked) {
              if (!wc || wc.isDestroyed?.()) {
                tracked.delete(wc);
                continue;
              }
              clearRetry(wc);
              retryCounts.delete(wc);
              const abortCur = inFlightAbort.get(wc);
              if (typeof abortCur === 'function') {
                pendingForceWc.add(wc);
                try { abortCur(); } catch {}
              } else {
                void tryInject(wc, true);
              }
            }
          }, 25);
          watchDebounce.unref?.();
        });
        dirWatcher.on('error', () => {
          try { dirWatcher?.close?.(); } catch {}
          dirWatcher = null;
        });
        dirWatcher.unref?.();
      } catch {
        dirWatcher = null;
      }
    };

    const scheduleRetry = (wc, delayMs = null) => {
      if (!wc || wc.isDestroyed?.() || retryTimers.has(wc)) return;
      const attempt = retryCounts.get(wc) || 0;
      if (attempt >= RETRY_DELAYS.length) return;
      if (delayMs === null) retryCounts.set(wc, attempt + 1);
      const wait = typeof delayMs === 'number' ? delayMs : RETRY_DELAYS[attempt];
      const timer = setTimeout(() => {
        retryTimers.delete(wc);
        void tryInject(wc, delayMs !== null);
      }, wait);
      timer.unref?.();
      retryTimers.set(wc, timer);
    };

    const tryInject = async (wc, forceRefresh = false) => {
      if (!wc || wc.isDestroyed?.()) return false;
      if (inFlightWc.has(wc)) {
        if (forceRefresh) pendingForceWc.add(wc);
        return false;
      }
      inFlightWc.add(wc);
      try {
        ensureEndpointWatcher();
        const ep = readValidEndpoint();
        if (!ep || !isPidAlive(ep.pid)) {
          applyEarlySurfaceCss(wc);
          void tryColdThemeInject(wc);
          void tryColdStartupInject(wc);
          scheduleRetry(wc);
          return false;
        }
        if (!isTargetHubWebContents(wc, ep.origin)) return false;
        applyEarlySurfaceCss(wc);

        const probeExpr = `(() => {
          if (window.__GEMINEKO_SIDECAR_MODE__) return 'sidecar';
          if (window.__GEMINEKO_STARTUP_PLAYING__) {
            return window.__GEMINEKO_CDP_OVERLAY_V7__ ? 'playing-full' : 'playing-cold';
          }
          const curTokenFp = String(window.__GEMINEKO_HOST_TOKEN_FP__ || '');
          const tokenMatches = !${JSON.stringify(ep.tokenFp)} || !curTokenFp || curTokenFp === ${JSON.stringify(ep.tokenFp)};
          if (window.__GEMINEKO_CDP_OVERLAY_V7__ && window.__GEMINEKO_HOST_SERVER__ === ${JSON.stringify(ep.origin)} && tokenMatches) return 'same';
          return 'need';
        })()`;
        const probe = await wc.executeJavaScript(probeExpr, false);
        if (probe === 'sidecar') return false;
        if (probe === 'playing-full') {
          if (forceRefresh) {
            scheduleRetry(wc, 1200);
          } else {
            clearRetry(wc);
            retryCounts.delete(wc);
          }
          return true;
        }
        if (probe === 'same' && !forceRefresh) {
          lastObservedSig = ep.sig;
          clearRetry(wc);
          retryCounts.delete(wc);
          return true;
        }
        // 冷启动阶段使用短超时，Sidecar 尚未就绪时先秒挂离线主题快照与开屏，绝不干等 1.8s 死端口超时
        const isFirstColdProbe = !forceRefresh && !coldAttemptedWc.has(wc);
        const script = await fetchBootstrapScript(
          ep,
          isFirstColdProbe ? 260 : (forceRefresh ? 1800 : 650),
          (abortFn) => inFlightAbort.set(wc, abortFn),
        );
        inFlightAbort.delete(wc);
        if (!script) {
          void tryColdThemeInject(wc);
          if (probe !== 'playing-cold') {
            void tryColdStartupInject(wc);
          }
          scheduleRetry(wc);
          return false;
        }
        await wc.executeJavaScript(script, false);
        lastObservedSig = ep.sig;
        clearRetry(wc);
        retryCounts.delete(wc);
        return true;
      } catch {
        inFlightAbort.delete(wc);
        scheduleRetry(wc);
        return false;
      } finally {
        inFlightAbort.delete(wc);
        inFlightWc.delete(wc);
        if (pendingForceWc.has(wc)) {
          pendingForceWc.delete(wc);
          if (wc && !wc.isDestroyed?.()) {
            void tryInject(wc, true);
          }
        }
      }
    };

    const attachWebContents = (wc) => {
      if (!wc || wc.isDestroyed?.() || tracked.has(wc)) return;
      const wcType = typeof wc.getType === 'function' ? wc.getType() : '';
      if (wcType === 'webview' || wcType === 'devtools' || wcType === 'backgroundPage') return;
      tracked.add(wc);

      wc.on('did-start-loading', () => {
        coldThemeInjectedWc.delete(wc);
        applyEarlySurfaceCss(wc);
      });
      wc.on('dom-ready', () => {
        retryCounts.delete(wc);
        void tryInject(wc, false);
      });
      wc.on('did-finish-load', () => {
        void tryInject(wc, false);
      });
      wc.once('destroyed', () => {
        clearRetry(wc);
        retryCounts.delete(wc);
        tracked.delete(wc);
      });
    };

    app.on('browser-window-created', (_event, win) => {
      applyEarlyWindowChrome(win);
    });
    app.on('web-contents-created', (_event, wc) => {
      attachWebContents(wc);
    });
    try {
      const BrowserWindow = electron.BrowserWindow;
      if (BrowserWindow && typeof BrowserWindow.getAllWindows === 'function') {
        for (const win of BrowserWindow.getAllWindows() || []) {
          applyEarlyWindowChrome(win);
        }
      }
    } catch {}
    try {
      for (const wc of webContents.getAllWebContents() || []) {
        attachWebContents(wc);
        void tryInject(wc, false);
      }
    } catch {}
    ensureEndpointWatcher();

    // 低频兜底健康巡检：防止 Windows fs.watch 漏事件或外部进程劫持至死端口后长期裂图
    const healthCheckTimer = setInterval(() => {
      ensureEndpointWatcher();
      const ep = readValidEndpoint();
      if (!ep || !isPidAlive(ep.pid)) return;
      for (const wc of Array.from(tracked)) {
        if (!wc || wc.isDestroyed?.()) {
          tracked.delete(wc);
          continue;
        }
        if (!isTargetHubWebContents(wc, ep.origin) || inFlightWc.has(wc)) continue;
        wc.executeJavaScript(
          `(() => {
            if (window.__GEMINEKO_SIDECAR_MODE__ || window.__GEMINEKO_STARTUP_PLAYING__) return 'skip';
            if (!window.__GEMINEKO_CDP_OVERLAY_V7__) return 'missing';
            const srv = String(window.__GEMINEKO_HOST_SERVER__ || '').replace(/\\/+$/, '');
            const fp = String(window.__GEMINEKO_HOST_TOKEN_FP__ || '');
            const fails = Number(window.__GEMINEKO_HOST_CONN_FAILS__ || 0) || 0;
            if (srv === ${JSON.stringify(ep.origin)}) {
              if (${JSON.stringify(ep.tokenFp)} && fp && fp !== ${JSON.stringify(ep.tokenFp)}) return 'token-mismatch';
              return 'ok';
            }
            return fails >= 2 ? 'stale-server' : 'other-alive';
          })()`,
          false,
        )
          .then((status) => {
            if (status === 'missing' || status === 'token-mismatch' || status === 'stale-server') {
              void tryInject(wc, true);
            }
          })
          .catch(() => {});
      }
    }, 20000);
    healthCheckTimer.unref?.();
  };

  return [
    '',
    HOST_ASAR_MARK_START,
    '(() => {',
    '  try {',
    `    (${fn.toString()})();`,
    '  } catch (e) {}',
    '})();',
    HOST_ASAR_MARK_END,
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
  return `node "${cliScript}" host-asar ${action}`;
}

/**
 * 只读检查原生 app.asar 当前极薄主进程引导补丁状态与第三方补丁共存信息。
 * @param {object} [opts]
 */
export function getHostAsarStatus(opts = {}) {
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
    const mainBuf = AsarArchive.readFile(asarPath, 'dist/main.js');
    const preloadBuf = AsarArchive.readFile(asarPath, 'dist/preload.js');
    const mainText = mainBuf ? mainBuf.toString('utf8') : '';
    const preloadText = preloadBuf ? preloadBuf.toString('utf8') : '';
    patched = mainText.includes(HOST_ASAR_MARK_START) && mainText.includes(HOST_ASAR_MARK_END);
    hasLocalization =
      mainText.includes('__ANTIGRAVITY_CHINESE_LOCALIZATION_START__') ||
      preloadText.includes('__ANTIGRAVITY_CHINESE_LOCALIZATION_START__');
    hasMemeRenderer =
      mainText.includes('__ANTIGRAVITY_MEME_RENDERER_START__') ||
      preloadText.includes('__ANTIGRAVITY_MEME_RENDERER_START__');
  } catch {}
  return {
    ok: true,
    found: true,
    resourcesDir,
    asarPath,
    bakExists: rawFs.existsSync(bakPath),
    patched,
    version: patched ? HOST_ASAR_VERSION : '',
    hasLocalization,
    hasMemeRenderer,
    lockedByRunningApp: opts.skipProcessCheck ? false : isAntigravityProcessRunning(),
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
  const tmpAsar = `${targetAsar}.gkh.tmp.${process.pid}`;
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
 * 增量写入或升级 app.asar 极薄主进程引导钩子（绝不覆盖汉化/表情包补丁与既有 .bak）。
 * @param {object} [opts]
 */
export function applyHostAsarPatch(opts = {}) {
  const { resourcesDir, asarPath, bakPath } = resolveAntigravityResources(opts);
  const cliApplyCmd = buildCliCommandHint('apply');
  if (!resourcesDir || !rawFs.existsSync(asarPath)) {
    throw new Error('未检测到 Antigravity 客户端 app.asar 目录，仅可使用 CDP 兼容模式');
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
      message: 'Antigravity 正在运行中并占用 app.asar；请关闭客户端后在独立终端运行一键引导命令',
      status: getHostAsarStatus(opts),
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
        status: getHostAsarStatus(opts),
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

  const mainBuf = AsarArchive.readFile(asarPath, 'dist/main.js');
  if (!mainBuf) {
    throw new Error('app.asar 中未找到 dist/main.js，已安全中止');
  }
  const rawMain = mainBuf.toString('utf8');
  const cleaned = stripAsarMarkedBlock(rawMain, HOST_ASAR_MARK_START, HOST_ASAR_MARK_END).trimEnd();
  const nextMain = `${cleaned}\n${buildMainHostLoaderBlock()}`;
  new vm.Script(nextMain);

  const writeRes = commitPatchedAsar(asarPath, asarPath, { 'dist/main.js': nextMain }, allowKillRunning);
  if (!writeRes.written) {
    return {
      ok: false,
      locked: true,
      needsExternalRestart: true,
      cliApplyCmd,
      message: 'app.asar 当前被系统锁定，请关闭 Antigravity 后在独立终端执行一键引导命令',
      status: getHostAsarStatus(opts),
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
    status: getHostAsarStatus(opts),
  };
}

/**
 * 无损剥离 app.asar 中的极薄主进程引导钩子（完整保留汉化、表情包与既有 .bak）。
 * @param {object} [opts]
 */
export function restoreHostAsarPatch(opts = {}) {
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
      status: getHostAsarStatus(opts),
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
        status: getHostAsarStatus(opts),
      };
    }
    if (process.platform === 'win32') {
      execFileSync('taskkill', ['/F', '/IM', 'Antigravity.exe'], { stdio: 'ignore', timeout: 8000 });
      waitForAsarHandleRelease(asarPath, 3000);
      closedForPatch = true;
    }
  }

  const mainBuf = AsarArchive.readFile(asarPath, 'dist/main.js');
  if (!mainBuf) {
    throw new Error('app.asar 中未找到 dist/main.js');
  }
  const rawMain = mainBuf.toString('utf8');
  const nextMain = stripAsarMarkedBlock(rawMain, HOST_ASAR_MARK_START, HOST_ASAR_MARK_END);
  if (nextMain === rawMain) {
    return {
      ok: true,
      action: 'noop',
      status: getHostAsarStatus(opts),
    };
  }
  new vm.Script(nextMain);

  const writeRes = commitPatchedAsar(asarPath, asarPath, { 'dist/main.js': nextMain }, allowKillRunning);
  if (!writeRes.written) {
    return {
      ok: false,
      locked: true,
      needsExternalRestart: true,
      cliRestoreCmd,
      message: 'app.asar 当前被系统锁定，请关闭 Antigravity 后在独立终端执行移除命令',
      status: getHostAsarStatus(opts),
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
    status: getHostAsarStatus(opts),
  };
}
