/**
 * Gemineko Hive · 基米窝独立伴生 Sidecar HTTP 服务（零外部依赖）。
 * 1. 只读扫描本地 ~/.gemini/<product>/brain/<conv>/ 提供兼容官方的 /api/swarm（并实时注入 25 态动作）；
 * 2. 提供 /gemineko-sprites/*.png 本地静态精灵图路由（带跨域头，支持主对话 CDP 挂件直接读取）；
 * 3. 提供 /api/live-activity 实时解析主对话区当前是编排模式还是执行模式及具体工具动作；
 * 4. 提供 /api/cdp/{status,toggle} 启停 Antigravity 主窗口 CDP 实时悬浮挂载；
 * 5. 提供 /api/native-patch/{status,apply,restore} 供侧边栏一键换肤与无损还原。
 */

import { execFile } from 'node:child_process';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import fs from 'node:fs';
import { createServer } from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { enrichSwarmMembersWithActivity, findActiveConversationActivity } from '../activity-tracker.mjs';
import { CdpHostInjector, buildCdpOverlayScript } from '../cdp/host-injector.mjs';
import { buildColdStartupCacheScript } from '../cdp/host-startup-runtime.mjs';
import {
  applyHostAsarPatch,
  getDefaultRuntimeEndpointPath,
  getHostAsarStatus,
  restoreHostAsarPatch,
} from '../host-asar-patcher.mjs';
import { BRAND_META } from '../meta/brand.mjs';
import {
  applyNativePatch,
  getNativePatchStatus,
  healEmptySwarmBuiltinChecksum,
  resolveSwarmPaths,
  restoreNativePatch,
  syncNativePatchIntent,
} from '../native-patcher.mjs';
import { applyStartupAsarPatch, getStartupAsarStatus, restoreStartupAsarPatch } from '../startup-asar-patcher.mjs';
import { buildDemoSwarmSnapshot } from '../theme/demo-data.js';
import {
  ALLOWED_EASTER_EGG_IDS,
  ALLOWED_PRESETS,
  ALLOWED_SPRITE_QUALITIES,
  ALLOWED_WALLPAPER_MODES,
  EASTER_EGG_CATALOG,
  PUBLIC_EASTER_EGG_IDS,
  ROLE_PALETTES,
  THEME_PRESETS,
  createThemeConfigStore,
  validateSkinDirPath,
  validateSkinImagePath,
  validateStartupVideoPath,
  validateWallpaperFilePath,
  validateWatermarkImagePath,
} from '../theme/host-theme-config.mjs';
import {
  ACHIEVEMENT_CATALOG,
  ACHIEVEMENT_PRESETS,
  ACHIEVEMENT_SKINS,
  ACHIEVEMENT_WALLPAPERS,
  ALLOWED_ACHIEVEMENT_IDS,
  SECRET_VOICE_LINES,
  collectUnlockedRewards,
} from '../theme/achievement-catalog.mjs';
import {
  VOICE_FESTIVAL_DATES,
  VOICE_KEYWORD_RULES,
  VOICE_LINES,
  VOICE_ROLES,
} from '../theme/voice-catalog.mjs';
import { compileControlsToCss } from '../theme/theme-controls.mjs';
import { createThemePackManager, decodeThemeShareCode } from '../theme/theme-store.mjs';
import {
  WIDGET_SLOT_MAP,
  createWidgetPackManager,
  decodeWidgetShareCode,
  encodeWidgetShareCode,
} from '../theme/widget-store.mjs';
import { createAssetPackManager } from './asset-pack-manager.mjs';
import {
  buildStartupPreviewHtml,
  compileFreshHostBootstrap,
  compileFreshStartupPreviewData,
} from './dev-hot-reload.mjs';
import { createGithubPulseService } from './github-pulse.mjs';
import { createMobileBridge, isLoopbackAddress } from './mobile-bridge.mjs';
import { createLiveQuotaPoller } from '../telemetry/ls-quota-poller.mjs';
import { createLsContextInspector } from '../telemetry/ls-context-inspector.mjs';
import { createMobileConnectManager } from './mobile-connect-manager.mjs';
import { createSelfUpdaterService, isSelfUpdateActiveState } from './self-updater.mjs';
import { createTelemetryAggregator } from '../telemetry/telemetry-aggregator.mjs';

const execFileAsync = promisify(execFile);
const PY_RESIZE_APNG = String.raw`
import os, sys, json
from PIL import Image, ImageFilter, ImageSequence

src_path, dst_path, size_str = sys.argv[1], sys.argv[2], sys.argv[3]
target = int(size_str)
os.makedirs(os.path.dirname(os.path.abspath(dst_path)), exist_ok=True)
tmp_path = f"{dst_path}.{os.getpid()}.tmp"

def resize_rgba_crisp(img_rgba, sz):
    rgba = img_rgba.convert("RGBA")
    w, h = rgba.size
    if w == h:
        out_w, out_h = sz, sz
    elif w > h:
        out_w = sz
        out_h = max(1, round(h * sz / w))
    else:
        out_h = sz
        out_w = max(1, round(w * sz / h))
    if rgba.size == (out_w, out_h):
        return rgba
    r, g, b, a = rgba.split()
    rgb_pre = Image.new("RGB", rgba.size, (0, 0, 0))
    rgb_pre.paste(Image.merge("RGB", (r, g, b)), mask=a)
    rgb_scaled = rgb_pre.resize((out_w, out_h), Image.Resampling.LANCZOS)
    a_scaled = a.resize((out_w, out_h), Image.Resampling.LANCZOS)
    r_s, g_s, b_s = rgb_scaled.split()
    px_r, px_g, px_b, px_a = r_s.load(), g_s.load(), b_s.load(), a_scaled.load()
    for y in range(out_h):
        for x in range(out_w):
            av = px_a[x, y]
            if av == 0:
                px_r[x, y] = 0
                px_g[x, y] = 0
                px_b[x, y] = 0
            elif av < 255:
                px_r[x, y] = min(255, (px_r[x, y] * 255 + (av >> 1)) // av)
                px_g[x, y] = min(255, (px_g[x, y] * 255 + (av >> 1)) // av)
                px_b[x, y] = min(255, (px_b[x, y] * 255 + (av >> 1)) // av)
    rgb_unpre = Image.merge("RGB", (r_s, g_s, b_s)).filter(
        ImageFilter.UnsharpMask(radius=0.9, percent=60, threshold=2)
    )
    ru, gu, bu = rgb_unpre.split()
    return Image.merge("RGBA", (ru, gu, bu, a_scaled))

im = Image.open(src_path)
frames = []
durations = []
for f in ImageSequence.Iterator(im):
    frames.append(resize_rgba_crisp(f, target))
    durations.append(int(f.info.get("duration", 210) or 210))

if len(frames) > 1:
    frames[0].save(
        tmp_path,
        format="PNG",
        save_all=True,
        append_images=frames[1:],
        duration=durations,
        loop=0,
        disposal=2,
        compress_level=6,
    )
else:
    frames[0].save(tmp_path, format="PNG", compress_level=6)
os.replace(tmp_path, dst_path)
`;

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..', '..');

const NATIVE_STATIC_TYPES = {
  '/styles.css': ['styles.css', 'text/css; charset=utf-8'],
  '/hive.css': ['hive.css', 'text/css; charset=utf-8'],
  '/app.js': ['app.js', 'application/javascript; charset=utf-8'],
  '/hive.js': ['hive.js', 'application/javascript; charset=utf-8'],
  '/gif.js': ['gif.js', 'application/javascript; charset=utf-8'],
  '/narrator_bootstrap.js': ['narrator_bootstrap.js', 'text/plain; charset=utf-8'],
};

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, X-Sidecar-Token, Authorization, Range',
};

const ALLOWED_SPRITE_PACKS = new Set(['heroic', 'holo']);

function safeTokenCompare(a, b) {
  const ba = Buffer.from(String(a || ''), 'utf8');
  const bb = Buffer.from(String(b || ''), 'utf8');
  if (ba.length === 0 || ba.length !== bb.length) return false;
  return timingSafeEqual(ba, bb);
}

/**
 * 查找所有可能包含 appData（如 bin/、brain/）的候选目录。
 * @param {string[]} [overrideAppDataDirs]
 */
function findCandidateAppDataDirs(overrideAppDataDirs) {
  if (Array.isArray(overrideAppDataDirs) && overrideAppDataDirs.length) {
    return overrideAppDataDirs.map((d) => path.resolve(d));
  }
  const envAppData = typeof process.env.ANTIGRAVITY_APP_DATA_DIR === 'string' ? process.env.ANTIGRAVITY_APP_DATA_DIR.trim() : '';
  const out = [];
  const seen = new Set();
  const pushDir = (dir) => {
    if (!dir) return;
    const resolved = path.resolve(dir);
    if (seen.has(resolved)) return;
    seen.add(resolved);
    out.push(resolved);
  };

  const envData = process.env.ANTIGRAVITY_EXECUTABLE_DATA_DIR;
  if (envData) {
    for (let d = path.resolve(envData); d !== path.dirname(d); d = path.dirname(d)) {
      if (path.basename(d) === 'sidecar_data') {
        pushDir(path.dirname(d));
        break;
      }
    }
  }
  if (envAppData) {
    pushDir(envAppData);
  }
  const root = path.join(os.homedir(), '.gemini');
  if (fs.existsSync(root)) {
    for (const ent of fs.readdirSync(root, { withFileTypes: true })) {
      if (!ent.isDirectory()) continue;
      const candidate = path.join(root, ent.name);
      if (fs.existsSync(path.join(candidate, 'brain')) || fs.existsSync(path.join(candidate, 'bin'))) {
        pushDir(candidate);
      }
    }
  }
  return out;
}

/**
 * 查找所有可能包含 brain/ 的 appData 目录（优先使用 ANTIGRAVITY_EXECUTABLE_DATA_DIR）。
 * @param {string[]} [overrideAppDataDirs]
 */
function findAppDataDirs(overrideAppDataDirs) {
  return findCandidateAppDataDirs(overrideAppDataDirs).filter((d) => fs.existsSync(path.join(d, 'brain')));
}

/**
 * 扫描或定位最近活跃的本地 Swarm 目录，并组装只读快照（补充实时动作）。
 * @param {string} requestedConv
 * @param {string[]} [overrideAppDataDirs]
 */
function readReadOnlySwarmSnapshot(requestedConv, overrideAppDataDirs) {
  const dirs = findAppDataDirs(overrideAppDataDirs);
  let chosen = null;
  let matchedDirect = false;

  const hasExplicitConv = Boolean(requestedConv && /^[0-9a-f-]{8,}$/i.test(requestedConv));

  for (const appData of dirs) {
    const brainDir = path.join(appData, 'brain');
    if (hasExplicitConv) {
      const direct = path.join(brainDir, requestedConv, '.system_generated', 'swarm');
      if (fs.existsSync(path.join(direct, 'members.json'))) {
        chosen = { conv: requestedConv, swarmDir: direct, mtimeMs: fs.statSync(path.join(direct, 'members.json')).mtimeMs };
        matchedDirect = true;
        break;
      }
      // 显式指定了会话 ID 时，若该会话本身未开启 Swarm，严禁跨会话扫描其他会话的 Swarm 串台展示
      continue;
    }
    for (const ent of fs.readdirSync(brainDir, { withFileTypes: true })) {
      if (!ent.isDirectory()) continue;
      const swarmSub = path.join(brainDir, ent.name, '.system_generated', 'swarm');
      const memFile = path.join(swarmSub, 'members.json');
      if (!fs.existsSync(memFile)) continue;
      const boardFile = path.join(swarmSub, 'board.jsonl');
      const mtimeMs = Math.max(
        fs.statSync(memFile).mtimeMs,
        fs.existsSync(boardFile) ? fs.statSync(boardFile).mtimeMs : 0,
      );
      if (!chosen || mtimeMs > chosen.mtimeMs) {
        chosen = { conv: ent.name, swarmDir: swarmSub, mtimeMs };
      }
    }
  }

  if (!chosen) {
    return { conversationId: requestedConv || null, swarm: null, member: null };
  }

  let membersDoc = {};
  try {
    membersDoc = JSON.parse(fs.readFileSync(path.join(chosen.swarmDir, 'members.json'), 'utf8'));
  } catch {
    membersDoc = {};
  }

  const rawMembers = membersDoc.members || {};
  const members = Object.entries(rawMembers).map(([name, m]) => ({
    name,
    role: m?.role || (name === 'coordinator' ? 'coordinator' : 'worker'),
    model: m?.model || '',
    status: m?.killed ? 'retired' : m?.status || 'idle',
    killed: Boolean(m?.killed),
    conversationId: m?.conversation_id || m?.conversationId || '',
    conversation_id: m?.conversation_id || m?.conversationId || '',
    currentTask: m?.currentTask || m?.task || '',
    note: m?.note || '',
    posts: 0,
    local: true,
  }));

  const messages = [];
  const boardPath = path.join(chosen.swarmDir, 'board.jsonl');
  if (fs.existsSync(boardPath)) {
    const lines = fs.readFileSync(boardPath, 'utf8').split(/\r?\n/);
    for (const line of lines) {
      if (!line.trim()) continue;
      try {
        const msg = JSON.parse(line);
        const agent = msg.agent || msg.from || 'coordinator';
        const mentions = Array.isArray(msg.mentions) ? msg.mentions : Array.isArray(msg.to) ? msg.to.filter((x) => x !== '*') : [];
        const all = Boolean(msg.all || (Array.isArray(msg.to) && msg.to.includes('*')));
        messages.push({
          seq: Number(msg.seq) || messages.length + 1,
          agent,
          mentions,
          all,
          channel: msg.channel || 'main',
          time: msg.time || msg.ts || new Date().toISOString(),
          ts: typeof msg.ts === 'number' ? msg.ts : Date.parse(msg.time || '') || Date.now(),
          text: String(msg.text || ''),
        });
      } catch {
        /* 跳过损坏单行 */
      }
    }
  }

  let view = null;
  const viewPath = path.join(chosen.swarmDir, 'view.json');
  if (fs.existsSync(viewPath)) {
    try {
      view = JSON.parse(fs.readFileSync(viewPath, 'utf8'));
    } catch {
      view = null;
    }
  }

  const snapshot = {
    conversationId: requestedConv || chosen.conv,
    swarm: chosen.conv,
    id: chosen.conv,
    isFallbackSwarm: Boolean(requestedConv && !matchedDirect),
    sourceConversationId: chosen.conv,
    member: 'coordinator',
    title: membersDoc.title || 'Gemineko Hive · 基米窝',
    finished: Boolean(membersDoc.finished),
    head: messages.length,
    members,
    messages,
    edges: [],
    view,
    graphTab: true,
    builtinOverview: true,
    etag: `${chosen.conv}|${Math.floor(chosen.mtimeMs)}|${messages.length}`,
  };

  const enriched = enrichSwarmMembersWithActivity(snapshot, dirs);
  const memberSig = Array.isArray(enriched.members)
    ? enriched.members.map((m) => `${m.name}:${m.status}:${m.action || ''}`).join(',')
    : '';
  enriched.etag = `${chosen.conv}|${Math.floor(chosen.mtimeMs)}|${messages.length}|${memberSig}`;
  return enriched;
}

const DEFAULT_MAX_JSON_BODY_BYTES = 1024 * 1024;

function createPayloadTooLargeError(maxBytes) {
  const err = new Error(`Request body exceeds limit of ${maxBytes} bytes`);
  err.code = 'PAYLOAD_TOO_LARGE';
  err.statusCode = 413;
  err.limit = maxBytes;
  return err;
}

/**
 * 读取 POST/PUT 请求体 JSON，带严格字节大小上限保护（防免鉴权大包 OOM）。
 * 超限时立即暂停流并抛出 statusCode=413 错误。
 * @param {import('node:http').IncomingMessage} req
 * @param {number} [maxBytes=1048576]
 */
export function readJsonBody(req, maxBytes = DEFAULT_MAX_JSON_BODY_BYTES) {
  const limit = Number.isFinite(maxBytes) && maxBytes > 0 ? Math.floor(maxBytes) : DEFAULT_MAX_JSON_BODY_BYTES;
  const contentLength = Number(req?.headers?.['content-length']);
  if (Number.isFinite(contentLength) && contentLength > limit) {
    req?.pause?.();
    return Promise.reject(createPayloadTooLargeError(limit));
  }

  return new Promise((resolve, reject) => {
    const chunks = [];
    let totalBytes = 0;
    let settled = false;

    const cleanup = () => {
      req.off?.('data', onData);
      req.off?.('end', onEnd);
      req.off?.('error', onError);
      req.off?.('aborted', onAborted);
    };

    const onData = (chunk) => {
      if (settled) return;
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      totalBytes += buf.length;
      if (totalBytes > limit) {
        settled = true;
        chunks.length = 0;
        cleanup();
        req.pause?.();
        reject(createPayloadTooLargeError(limit));
        return;
      }
      chunks.push(buf);
    };

    const onEnd = () => {
      if (settled) return;
      settled = true;
      cleanup();
      if (!chunks.length) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        resolve({});
      }
    };

    const onError = (err) => {
      if (settled) return;
      settled = true;
      chunks.length = 0;
      cleanup();
      reject(err);
    };

    const onAborted = () => {
      if (settled) return;
      settled = true;
      chunks.length = 0;
      cleanup();
      resolve({});
    };

    req.on('data', onData);
    req.on('end', onEnd);
    req.on('error', onError);
    req.on('aborted', onAborted);
  });
}

/**
 * 解析并返回真实的 sidecar_sdk/preload.js（提供 window.sidecar API 与主题变量同步）。
 * 若宿主不存在该模块，则提供最小可用 Polyfill，保证独立面板不因缺少 window.sidecar 而卡死。
 */
let cachedPreloadJs = null;
function resolveSidecarPreloadJs() {
  if (cachedPreloadJs) return cachedPreloadJs;
  const sdkPreload = path.join(os.homedir(), '.gemini', 'antigravity', 'lib', 'node_modules', 'sidecar_sdk', 'preload.js');
  if (fs.existsSync(sdkPreload)) {
    try {
      cachedPreloadJs = fs.readFileSync(sdkPreload, 'utf8');
      return cachedPreloadJs;
    } catch {
      /* fallback below */
    }
  }
  cachedPreloadJs = `(() => {
  const params = new URLSearchParams(window.location.search);
  const conversationId = params.get('conversationId') || '';
  const token = params.get('token') || '';
  window.sidecar = {
    conversationId,
    fetch(input, init = {}) {
      const headers = new Headers(init.headers || {});
      if (token && !headers.has('x-sidecar-token')) headers.set('x-sidecar-token', token);
      return window.fetch(input, { ...init, headers });
    },
    async getWorkspaceUris() { return []; },
    onWorkspaceChange() { return () => {}; },
    ui: {
      toggleAuxPane(p) { window.parent?.postMessage({ type: 'toggle-aux-pane', payload: p }, '*'); },
      toggleConversation(c, o) { window.parent?.postMessage({ type: 'toggle-conversation', payload: { conversationId: c, ...o } }, '*'); },
    },
  };
})();`;
  return cachedPreloadJs;
}

/**
 * 如果宿主未部署官方 swarm_board 静态前端，则回退输出轻量化独立页。
 */
function renderStandaloneFallbackHtml(sideToken) {
  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <title>Gemineko Hive · 基米窝</title>
  <script>window.__GEMINEKO_SIDECAR_MODE__=true;window.__SIDECAR_TOKEN__=${JSON.stringify(sideToken)};</script>
</head>
<body>
  <div id="board" class="board"><header class="header"><div class="header-row"><h1 id="swarm-title" class="swarm-title">Gemineko Hive · 基米窝</h1></div></header></div>
  <section id="empty" class="empty"><div class="empty-card"><h2 id="empty-title" class="empty-title">当前未找到官方 Swarm 前端或活跃协作</h2><p id="empty-body" class="empty-body">点击下方体验按钮预览模拟基米窝，或检查顶部原生换肤状态。</p></div></section>
  <script src="/gemineko-hive.js"></script>
</body>
</html>`;
}

/**
 * 判定当前 Sidecar 实例是否允许自动连接桌面 CDP 注入主窗口。
 * 规则：
 * 1. 显式传入 enableCdp: true / false 时严格按入参执行；
 * 2. 未显式指定时，若运行在 Node 测试上下文（NODE_TEST_CONTEXT）或传入了非默认沙盒 runtimeEndpointPath，
 *    默认禁用 CDP，防止自动化测试或临时实例劫持用户真实 Antigravity 主窗口导致关闭后裂图。
 * @param {Record<string, any>} [options]
 * @param {Record<string, string | undefined>} [env]
 * @returns {boolean}
 */
export function shouldEnableCdpInjector(options = {}, env = process.env) {
  if (options?.enableCdp === false) return false;
  if (options?.enableCdp === true) return true;
  if (env && typeof env.NODE_TEST_CONTEXT === 'string' && env.NODE_TEST_CONTEXT.trim()) {
    return false;
  }
  if (options?.runtimeEndpointPath) {
    const resolved = path.resolve(String(options.runtimeEndpointPath));
    const defaultPath = path.resolve(getDefaultRuntimeEndpointPath());
    const samePath = process.platform === 'win32'
      ? resolved.toLowerCase() === defaultPath.toLowerCase()
      : resolved === defaultPath;
    if (!samePath) return false;
  }
  return true;
}

export async function createHiveSidecarServer(options = {}) {
  const bundlePath = options.bundlePath
    ? path.resolve(options.bundlePath)
    : path.join(REPO_ROOT, 'dist', 'gemineko-hive.js');
  const spritesSourceDir = options.spritesSourceDir
    ? path.resolve(options.spritesSourceDir)
    : path.join(REPO_ROOT, 'assets', 'sprites');
  const audioSourceDir = options.audioSourceDir
    ? path.resolve(options.audioSourceDir)
    : path.join(REPO_ROOT, 'assets', 'audio');
  const logoPngPath = options.logoPngPath
    ? path.resolve(options.logoPngPath)
    : path.join(REPO_ROOT, 'assets', 'logo.png');

  const swarmPaths = resolveSwarmPaths({
    swarmDir: options.swarmDir,
    bundlePath,
    spritesSourceDir,
    logoPngPath,
    ...(options.nativePatchStatePath ? { stateFilePath: options.nativePatchStatePath } : {}),
  });
  const nativePatchOpts = {
    swarmDir: swarmPaths.swarmBoardDir,
    bundlePath: swarmPaths.bundlePath,
    spritesSourceDir: swarmPaths.spritesSourceDir,
    logoPngPath: swarmPaths.logoPngPath,
    stateFilePath: swarmPaths.stateFilePath,
  };

  const generatedToken = options.sideToken || randomBytes(24).toString('hex');
  const hostEnvToken = String(
    process.env.ANTIGRAVITY_SIDECAR_UI_TOKEN ||
      process.env.ANTIGRAVITY_SIDECAR_AUTH_TOKEN ||
      process.env.ANTIGRAVITY_SIDECAR_WEB_TOKEN ||
      '',
  ).trim();
  const validTokens = [generatedToken, hostEnvToken].filter(Boolean);

  const envPort = parseInt(
    process.env.ANTIGRAVITY_SIDECAR_WEB_PORT || process.env.ANTIGRAVITY_SIDECAR_PORT || process.env.PORT || '',
    10,
  );
  const listenPort = options.port !== undefined ? Number(options.port) : Number.isFinite(envPort) ? envPort : 0;
  const envMobileLan = String(process.env.GEMINEKO_MOBILE_LAN || '').trim().toLowerCase();
  const lanRequested = options.enableMobileLan === true || envMobileLan === '1' || envMobileLan === 'true';
  const bindHost = typeof options.bindHost === 'string' && options.bindHost.trim()
    ? options.bindHost.trim()
    : (lanRequested ? '0.0.0.0' : '127.0.0.1');
  const lanBound = bindHost === '0.0.0.0' || bindHost === '::' || (bindHost !== '127.0.0.1' && bindHost !== '::1' && bindHost !== 'localhost');
  let actualPort = listenPort;

  let logoDataUri = '';
  if (fs.existsSync(logoPngPath)) {
    logoDataUri = `data:image/png;base64,${fs.readFileSync(logoPngPath).toString('base64')}`;
  }
  let hotReloadVersion = 0;

  function sendJson(res, status, data) {
    const body = JSON.stringify(data);
    res.writeHead(status, {
      ...CORS_HEADERS,
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    });
    res.end(body);
  }

  function verifyAuth(req, urlObj = null) {
    const reqTok = typeof req.headers['x-sidecar-token'] === 'string' ? req.headers['x-sidecar-token'].trim() : '';
    const queryTok = urlObj ? String(urlObj.searchParams.get('token') || '').trim() : '';
    const tok = reqTok || queryTok;
    return validTokens.some((tk) => safeTokenCompare(tok, tk));
  }

  let cdpInjector = null;
  let hostOverlayEnabled = true;
  let nativePatchAutoHealed = false;
  const runNativePatchAutoHeal = () => {
    try {
      const preHealSt = getNativePatchStatus(nativePatchOpts);
      if (!preHealSt.swarmExists) {
        const checksumHeal = healEmptySwarmBuiltinChecksum(nativePatchOpts);
        if (checksumHeal?.healed) {
          console.warn(`[gemineko-hive] 自愈提示：检测到空 swarm_board，已清理 ${checksumHeal.checksumPath}，重启 Antigravity 后将自动重解包恢复原生 Swarm 面板。`);
        }
        return;
      }
    } catch {}
    try {
      const nativeSt = getNativePatchStatus(nativePatchOpts);
      if (nativeSt.shouldAutoHeal) {
        applyNativePatch(nativePatchOpts);
        nativePatchAutoHealed = true;
      } else if (
        nativeSt.swarmExists &&
        !nativeSt.stateFileExists &&
        (nativeSt.patched || nativeSt.logoBackupExists)
      ) {
        syncNativePatchIntent(nativePatchOpts);
      }
    } catch {
      /* 自愈失败不阻断 Sidecar 启动 */
    }
  };
  // 测试显式要求同步自愈时保持同步契约；生产启动延后至监听端口与名片落盘之后异步执行，缩短冷启首屏等待
  if (options.autoHealNativePatch === true) {
    runNativePatchAutoHeal();
  }

  const BACKEND_CORE_FILES = [
    path.join(REPO_ROOT, 'package.json'),
    path.join(REPO_ROOT, 'src', 'sidecar', 'server.mjs'),
    path.join(REPO_ROOT, 'src', 'sidecar', 'asset-pack-manager.mjs'),
    path.join(REPO_ROOT, 'src', 'sidecar', 'dev-hot-reload.mjs'),
    path.join(REPO_ROOT, 'src', 'sidecar', 'github-pulse.mjs'),
    path.join(REPO_ROOT, 'src', 'sidecar', 'desktop-live.mjs'),
    path.join(REPO_ROOT, 'src', 'sidecar', 'desktop-clipboard-image.mjs'),
    path.join(REPO_ROOT, 'src', 'sidecar', 'mobile-bridge.mjs'),
    path.join(REPO_ROOT, 'src', 'sidecar', 'mobile-commands.mjs'),
    path.join(REPO_ROOT, 'src', 'sidecar', 'plugin-marketplace.mjs'),
    path.join(REPO_ROOT, 'src', 'sidecar', 'proxy-fetch.mjs'),
    path.join(REPO_ROOT, 'src', 'sidecar', 'mobile-connect-manager.mjs'),
    path.join(REPO_ROOT, 'src', 'sidecar', 'self-updater.mjs'),
    path.join(REPO_ROOT, 'src', 'activity-tracker.mjs'),
    path.join(REPO_ROOT, 'src', 'host-asar-patcher.mjs'),
    path.join(REPO_ROOT, 'src', 'startup-asar-patcher.mjs'),
    path.join(REPO_ROOT, 'src', 'cdp', 'host-startup-runtime.mjs'),
    path.join(REPO_ROOT, 'src', 'cdp', 'cdp-port-discovery.mjs'),
    path.join(REPO_ROOT, 'src', 'native-patcher.mjs'),
    path.join(REPO_ROOT, 'src', 'meta', 'brand.mjs'),
    path.join(REPO_ROOT, 'src', 'mcp', 'lifecycle-tools.mjs'),
    path.join(REPO_ROOT, 'src', 'mcp', 'theme-studio-server.mjs'),
    path.join(REPO_ROOT, 'src', 'theme', 'host-theme-config.mjs'),
    path.join(REPO_ROOT, 'src', 'theme', 'theme-store.mjs'),
    path.join(REPO_ROOT, 'src', 'theme', 'widget-store.mjs'),
    path.join(REPO_ROOT, 'src', 'theme', 'theme-controls.mjs'),
    path.join(REPO_ROOT, 'src', 'theme', 'quota-context-monitor.mjs'),
    path.join(REPO_ROOT, 'src', 'theme', 'achievement-catalog.mjs'),
    path.join(REPO_ROOT, 'src', 'theme', 'voice-catalog.mjs'),
    path.join(REPO_ROOT, 'src', 'telemetry', 'model-pricing.mjs'),
    path.join(REPO_ROOT, 'src', 'telemetry', 'telemetry-aggregator.mjs'),
    path.join(REPO_ROOT, 'src', 'telemetry', 'ls-quota-poller.mjs'),
    path.join(REPO_ROOT, 'src', 'telemetry', 'ls-context-inspector.mjs'),
  ];
  function computeBackendFingerprint() {
    return BACKEND_CORE_FILES.map((fp) => {
      try {
        const st = fs.statSync(fp);
        return `${Math.round(st.mtimeMs)}:${st.size}`;
      } catch {
        return 'missing';
      }
    }).join('|');
  }
  const bootBackendFingerprint = computeBackendFingerprint();
  function isBackendCodeStale() {
    if (options.disableStaleCheck) return false;
    return computeBackendFingerprint() !== bootBackendFingerprint;
  }
  let restartScheduled = false;
  function scheduleSidecarRestart(reason = 'manual') {
    if (restartScheduled) return { scheduled: false, alreadyScheduled: true };
    restartScheduled = true;
    broadcastSse('sidecar-restarting', { reason, previousPid: process.pid, at: Date.now() });
    const handler = typeof options.onRestartRequested === 'function' ? options.onRestartRequested : null;
    if (handler) {
      const t = setTimeout(() => {
        try {
          handler(reason);
        } catch {}
      }, 120);
      t.unref?.();
    }
    return { scheduled: true, hasRestartHandler: Boolean(handler) };
  }

  // 限制同源 SSE 并发槽位（远低于 Chromium HTTP/1.1 每源 6 连接上限），杜绝图片/API 饿死裂图
  const MAX_HOST_SSE_CLIENTS = 2;
  const MAX_SIDECAR_SSE_CLIENTS = 1;
  const sseClients = new Set();
  const sidecarVoiceSseClients = new Set();
  function evictExcessSseClients(clientSet, maxAllowed) {
    while (clientSet.size >= maxAllowed) {
      const oldest = clientSet.values().next().value;
      if (!oldest) break;
      clientSet.delete(oldest);
      try {
        if (!oldest.destroyed && !oldest.writableEnded) {
          oldest.write('event: superseded\ndata: {"reason":"max-clients"}\n\n');
          oldest.end();
        }
      } catch {}
    }
  }
  function writeSseFrame(clientSet, frame) {
    let delivered = 0;
    for (const client of Array.from(clientSet)) {
      if (client.destroyed || client.writableEnded) {
        clientSet.delete(client);
        continue;
      }
      try {
        client.write(frame);
        delivered += 1;
      } catch {
        clientSet.delete(client);
      }
    }
    return delivered;
  }
  function broadcastSse(eventName, payload) {
    if (sseClients.size === 0 && sidecarVoiceSseClients.size === 0) return 0;
    const frame = `event: ${eventName}\ndata: ${JSON.stringify(payload ?? {})}\n\n`;
    const hostDelivered = writeSseFrame(sseClients, frame);
    if (eventName === 'voice-claim' || eventName === 'theme-config' || eventName === 'self-update-progress') {
      writeSseFrame(sidecarVoiceSseClients, frame);
    }
    return hostDelivered;
  }
  async function handleVoiceClaimRequest(req, res) {
    const body = await readJsonBody(req);
    const clientId = String(body?.clientId || '').trim().slice(0, 64);
    broadcastSse('voice-claim', { clientId, at: Date.now() });
    sendJson(res, 200, { ok: true, clientId });
  }
  let mobileBridge = null;
  let writeColdStartupCache = () => {};
  function broadcastThemeConfig(cfg) {
    broadcastSse('theme-config', cfg);
    try { mobileBridge?.notifyDesktopConfigChange(cfg); } catch {}
    try { writeColdStartupCache(cfg); } catch {}
    if (cdpInjector) {
      cdpInjector.pushThemeConfig(cfg).catch(() => {});
    }
  }
  function broadcastThemeEvent(evt) {
    broadcastSse('theme-event', evt);
    try { mobileBridge?.notifyDesktopEvent(evt); } catch {}
    if (cdpInjector) {
      cdpInjector.pushThemeEvent(evt).catch(() => {});
    }
  }
  function buildHostStatusSummary() {
    const base = cdpInjector
      ? cdpInjector.getStatus()
      : { enabled: hostOverlayEnabled, state: hostOverlayEnabled ? 'disabled' : 'disabled-by-user', hint: '当前模式未启用 CDP 注入' };
    const nativeClientCount = sseClients.size;
    const nativeConnected = nativeClientCount > 0;
    const transport = nativeConnected ? 'native-asar' : (base.state === 'attached' ? 'cdp' : 'none');
    return {
      ...base,
      enabled: hostOverlayEnabled,
      state: !hostOverlayEnabled ? 'disabled-by-user' : (nativeConnected ? 'attached' : base.state),
      hint: nativeConnected
        ? '已通过极薄 app.asar 引导钩子直连渲染，无需 19222 调试端口'
        : base.hint,
      nativeClientCount,
      nativeConnected,
      transport,
    };
  }
  const ssePingTimer = setInterval(() => {
    writeSseFrame(sseClients, ': ping\n\n');
    writeSseFrame(sidecarVoiceSseClients, ': ping\n\n');
  }, 25_000);
  ssePingTimer.unref?.();
  const themeStore = createThemeConfigStore(options.themeConfigPath);
  const packManager = createThemePackManager({
    packsDir: options.themePacksDir,
    registryPath: options.themeRegistryPath,
    fetchImpl: options.fetchImpl,
    disableNetwork: options.disableNetwork,
  });
  const widgetPackManager = createWidgetPackManager({
    widgetsDir: options.widgetPacksDir,
    registryPath: options.widgetRegistryPath,
    fetchImpl: options.fetchImpl,
    disableNetwork: options.disableNetwork,
  });
  const telemetryAggregator = createTelemetryAggregator({
    resolveBrainDirs: () => {
      if (typeof options.brainDir === 'string' && options.brainDir.trim()) {
        return [path.resolve(options.brainDir)];
      }
      if (Array.isArray(options.brainDirs) && options.brainDirs.length) {
        return options.brainDirs.map((d) => path.resolve(d));
      }
      return findAppDataDirs(options.appDataDirs).map((d) => path.join(d, 'brain'));
    },
    quotaSnapshotPath: options.quotaSnapshotPath,
    cacheTtlMs: options.telemetryCacheTtlMs,
    ...(typeof options.telemetryNowFn === 'function' ? { nowFn: options.telemetryNowFn } : {}),
  });
  let telemetryWarmTimer = null;
  let telemetryWarmJob = null;
  const autoWarmTelemetryAllowed =
    options.autoWarmTelemetry === true ||
    (options.autoWarmTelemetry !== false && options.port === undefined && !process.env.NODE_TEST_CONTEXT);
  if (autoWarmTelemetryAllowed) {
    telemetryWarmTimer = setTimeout(() => {
      telemetryWarmTimer = null;
      try {
        telemetryWarmJob = telemetryAggregator.warmUpAsync({ batchSize: 6 });
      } catch {
        /* 后台预热异常不阻断主循环 */
      }
    }, 1500);
    telemetryWarmTimer.unref?.();
  }
  const githubPulse = createGithubPulseService({
    cachePath: options.githubCachePath,
    currentVersion: options.currentVersion || BRAND_META.version,
    fetchImpl: options.fetchImpl,
    disableNetwork: options.disableNetwork,
  });
  const selfUpdater = createSelfUpdaterService({
    repoRoot: options.selfUpdateTargetDir ? path.resolve(options.selfUpdateTargetDir) : REPO_ROOT,
    currentVersion: options.currentVersion || BRAND_META.version,
    githubPulse,
    fetchFn: options.fetchImpl,
    extractFn: options.selfUpdateExtractFn,
    allowGitRepo: options.allowSelfUpdateInGitRepo === true,
    onProgress: (st) => {
      broadcastSse('self-update-progress', st);
    },
    onAfterFilesUpdated: async () => {
      const out = { nativePatched: false, asarUpdateHint: '' };
      try {
        const nativeSt = getNativePatchStatus(nativePatchOpts);
        if (nativeSt.swarmExists && nativeSt.bundleBuilt && nativeSt.desiredEnabled) {
          applyNativePatch(nativePatchOpts);
          out.nativePatched = true;
        }
      } catch {
        /* 忽略原生 Swarm 同步异常 */
      }
      try {
        const hAsar = getHostAsarStatus(options.hostAsarOpts);
        if (hAsar?.patched && !hAsar?.upToDate) {
          out.asarUpdateHint = '检测到新版 0ms 宿主引导补丁，可在「精细工坊」一键同步刷新 app.asar。';
        }
      } catch {
        /* ignore */
      }
      return out;
    },
    scheduleRestart: (reason) => scheduleSidecarRestart(reason),
  });
  let autoUpdateTimer = null;
  const autoUpdateCheckAllowed =
    options.autoUpdateCheck === true ||
    (options.disableNetwork !== true && options.port === undefined && !process.env.NODE_TEST_CONTEXT);
  if (autoUpdateCheckAllowed && themeStore.get()?.updater?.autoCheck !== false) {
    autoUpdateTimer = setTimeout(async () => {
      autoUpdateTimer = null;
      try {
        const curCfg = themeStore.get();
        if (curCfg?.updater?.autoCheck === false) return;
        const gh = await githubPulse.getStatus({ forceRefresh: false });
        if (gh?.hasUpdate && curCfg?.updater?.autoInstall === true && selfUpdater.getStatus().canSelfUpdate) {
          await selfUpdater.runUpdate({ trigger: 'auto-startup', targetVersion: gh.latestVersion });
        }
      } catch {
        /* 静默检查异常不影响主流程 */
      }
    }, 9000);
    autoUpdateTimer.unref?.();
  }
  const assetPackManager = createAssetPackManager({
    voicePackDir: options.voicePackDir,
    skinsDir: options.skinsDir,
    releaseBaseUrl: options.releaseBaseUrl,
    fetchImpl: options.fetchImpl,
    extractZipFn: options.extractZipFn,
  });
  const autoDownloadAllowed =
    options.autoDownloadVoicePack === true ||
    (options.disableNetwork !== true && options.port === undefined && !process.env.NODE_TEST_CONTEXT);
  if (
    autoDownloadAllowed &&
    themeStore.get()?.voice?.enabled !== false &&
    !assetPackManager.getVoicePackStatus().installed
  ) {
    void assetPackManager.ensureVoicePackDownloaded().catch(() => {});
  }
  const resolveServerClientIp = typeof options.resolveClientIp === 'function'
    ? options.resolveClientIp
    : (req) => req?.socket?.remoteAddress || '';
  const mobileAssetsDir = options.mobileAssetsDir
    ? path.resolve(options.mobileAssetsDir)
    : path.join(REPO_ROOT, 'assets');
  const defaultProductionMobileStorePath = (!options.mobileStorePath && !options.themeConfigPath)
    ? path.join(os.homedir(), '.gemini', 'antigravity', 'sidecar_data', 'gemineko-hive', 'mobile-bridge-state.json')
    : options.mobileStorePath;
  let mobileConnectManager = null;
  const liveQuotaPoller = createLiveQuotaPoller({
    telemetryAggregator,
    ...(options.daemonDir ? { daemonDir: options.daemonDir } : {}),
    ...(options.quotaEnv ? { env: options.quotaEnv } : {}),
    ...(options.quotaPollIntervalMs !== undefined ? { pollIntervalMs: options.quotaPollIntervalMs } : {}),
    ...(options.quotaMinIntervalMs !== undefined ? { minIntervalMs: options.quotaMinIntervalMs } : {}),
    ...(options.quotaMaxBackoffMs !== undefined ? { maxBackoffMs: options.quotaMaxBackoffMs } : {}),
    ...(options.quotaTickIntervalMs !== undefined ? { tickIntervalMs: options.quotaTickIntervalMs } : {}),
    ...(typeof options.quotaRpcTransport === 'function' ? { rpcTransport: options.quotaRpcTransport } : {}),
    disableNetwork: options.disableNetwork === true,
    onQuotaUpdated: (quotaView) => {
      if (quotaView) {
        broadcastSse('quota-updated', { quota: quotaView, at: Date.now() });
      }
    },
  });
  const lsContextInspector = createLsContextInspector({
    resolveBrainDirs: () => {
      if (typeof options.brainDir === 'string' && options.brainDir.trim()) {
        return [path.resolve(options.brainDir)];
      }
      if (Array.isArray(options.brainDirs) && options.brainDirs.length) {
        return options.brainDirs.map((d) => path.resolve(d));
      }
      return findAppDataDirs(options.appDataDirs).map((d) => path.join(d, 'brain'));
    },
    daemonDir: options.daemonDir,
    disableNetwork: options.disableNetwork === true,
    rpcTransport: options.lsInspectorRpcTransport,
  });
  if (options.disableNetwork !== true && options.enableQuotaPoller !== false) {
    liveQuotaPoller.start({
      ...(options.quotaInitialDelayMs !== undefined ? { initialDelayMs: options.quotaInitialDelayMs } : {}),
    });
  }
  const runtimeEndpointPath = options.runtimeEndpointPath
    ? path.resolve(options.runtimeEndpointPath)
    : getDefaultRuntimeEndpointPath();

  function resolveActiveRuntimeHost() {
    try {
      if (!runtimeEndpointPath || !fs.existsSync(runtimeEndpointPath)) return null;
      const raw = JSON.parse(fs.readFileSync(runtimeEndpointPath, 'utf8'));
      const epPid = Number(raw?.pid);
      const epOrigin = typeof raw?.origin === 'string' ? raw.origin.trim().replace(/\/+$/, '') : '';
      const epToken = typeof raw?.token === 'string' ? raw.token.trim() : '';
      if (!epOrigin || !epToken) return null;
      if (Number.isInteger(epPid) && epPid === process.pid) return null;
      if (Number.isInteger(epPid) && epPid > 0) {
        try {
          process.kill(epPid, 0);
        } catch {
          return null;
        }
      }
      return { origin: epOrigin, token: epToken, pid: epPid };
    } catch {
      return null;
    }
  }

  mobileBridge = createMobileBridge({
    themeStore,
    packManager,
    widgetPackManager,
    getEnrichedThemeConfig,
    broadcastThemeConfig,
    getLiveActivity: () => findActiveConversationActivity(findAppDataDirs(options.appDataDirs), Date.now()),
    getSwarmSnapshot: (convId = '') => readReadOnlySwarmSnapshot(convId, options.appDataDirs),
    getQuotaOverview: () => telemetryAggregator.getOverview({})?.quota || null,
    getTelemetryOverview: (convId = '') => telemetryAggregator.getOverview({ conversationId: convId }) || null,
    refreshQuotaNow: () => liveQuotaPoller.refresh(false),
    getAppDataDirs: () => findAppDataDirs(options.appDataDirs),
    getCandidateAppDataDirs: () => findCandidateAppDataDirs(options.appDataDirs),
    getActiveConversationId: () => options.activeConversationId || '',
    fetchImpl: options.fetchImpl,
    disableNetwork: options.disableNetwork === true,
    desktopLiveOptions: {
      broadcastHostEvent: (eventName, payload) => broadcastSse(eventName, payload),
      getHostClientCount: () => sseClients.size,
      resolveActiveRuntimeHost,
      ...(options.desktopLiveOptions && typeof options.desktopLiveOptions === 'object'
        ? options.desktopLiveOptions
        : {}),
    },
    desktopControlOptions: options.desktopControlOptions,
    getPort: () => mobileConnectManager?.getEffectiveBridgePort?.() || actualPort,
    isLanBound: () => (mobileConnectManager ? mobileConnectManager.isEffectiveLanBound() : lanBound),
    serverVersion: options.currentVersion || BRAND_META.version,
    assetsDir: mobileAssetsDir,
    voicePackDir: options.voicePackDir !== undefined ? options.voicePackDir : assetPackManager.voicePackDir,
    storePath: defaultProductionMobileStorePath,
    resolveClientIp: resolveServerClientIp,
    readJsonBody,
    ...(options.mobileBridgeOptions && typeof options.mobileBridgeOptions === 'object'
      ? options.mobileBridgeOptions
      : {}),
  });
  mobileConnectManager = createMobileConnectManager({
    repoRoot: REPO_ROOT,
    mobileBridge,
    getFallbackPort: () => actualPort,
    isFallbackLanBound: () => lanBound,
    getHostClientCount: () => sseClients.size,
    runtimeEndpointPath,
    getServerVersion: () => options.currentVersion || BRAND_META.version,
    fetchFn: options.fetchImpl,
    ...(options.mobileConnectOptions && typeof options.mobileConnectOptions === 'object'
      ? options.mobileConnectOptions
      : {}),
  });
  const themeEvents = { seq: 0, latest: null };
  let reportedHostScheme = '';
  const spriteCacheDir = options.spriteCacheDir
    ? path.resolve(options.spriteCacheDir)
    : path.join(os.homedir(), '.gemini', 'gemineko-hive', 'sprite-cache');
  const spriteResizeJobs = new Map();
  const spriteMemCache = new Map();
  const SPRITE_MEM_CACHE_MAX = 24;

  function getMemCachedSprite(key) {
    const hit = spriteMemCache.get(key);
    if (!hit) return null;
    spriteMemCache.delete(key);
    spriteMemCache.set(key, hit);
    return hit;
  }

  function setMemCachedSprite(key, val) {
    if (!val || !val.buf) return;
    if (spriteMemCache.has(key)) spriteMemCache.delete(key);
    while (spriteMemCache.size >= SPRITE_MEM_CACHE_MAX) {
      const oldestKey = spriteMemCache.keys().next().value;
      if (oldestKey === undefined) break;
      spriteMemCache.delete(oldestKey);
    }
    spriteMemCache.set(key, val);
  }

  async function resolveTieredSpriteBuffer(absFile, fileName, requestedQ, skinTag = 'default') {
    const q = ALLOWED_SPRITE_QUALITIES.has(String(requestedQ || '')) ? String(requestedQ) : '512';
    let st = null;
    try {
      st = fs.statSync(absFile);
    } catch {
      st = null;
    }
    const rawSkinTag = String(skinTag || 'default').trim().toLowerCase();
    const safeSkinTag = /^[a-z0-9:_-]+$/i.test(rawSkinTag)
      ? rawSkinTag.replace(/:/g, '__')
      : 'default';
    const memKey = st ? `${absFile}|${q}|${safeSkinTag}|${st.size}|${Math.trunc(st.mtimeMs)}` : '';
    if (memKey) {
      const memHit = getMemCachedSprite(memKey);
      if (memHit) return memHit.cache === 'master' ? memHit : { ...memHit, cache: 'hit' };
    }
    if (
      q === '512' ||
      fileName.startsWith('home-star-gem-') ||
      (q === '1024' && (rawSkinTag === 'pack:heroic' || rawSkinTag === 'pack:holo'))
    ) {
      const entry = { buf: fs.readFileSync(absFile), quality: q === '1024' ? '1024' : '512', cache: 'master' };
      if (memKey) setMemCachedSprite(memKey, entry);
      return entry;
    }
    if (!st) {
      return { buf: fs.readFileSync(absFile), quality: '512', cache: 'master' };
    }
    const tierDir = path.join(spriteCacheDir, q);
    const stem = path.parse(fileName).name;
    const cacheFile = path.join(tierDir, `${safeSkinTag}-${stem}-${st.size}-${Math.trunc(st.mtimeMs)}-v2.png`);
    if (fs.existsSync(cacheFile)) {
      const entry = { buf: fs.readFileSync(cacheFile), quality: q, cache: 'hit' };
      if (memKey) setMemCachedSprite(memKey, entry);
      return entry;
    }
    const jobKey = `${q}:${cacheFile}`;
    let job = spriteResizeJobs.get(jobKey);
    if (!job) {
      job = (async () => {
        try {
          fs.mkdirSync(tierDir, { recursive: true });
          const pyBins = process.platform === 'win32' ? ['python', 'python3'] : ['python3', 'python'];
          for (const pyBin of pyBins) {
            try {
              await execFileAsync(pyBin, ['-c', PY_RESIZE_APNG, absFile, cacheFile, q], {
                timeout: 30_000,
                windowsHide: true,
              });
              if (fs.existsSync(cacheFile)) break;
            } catch {
              /* 尝试下一个 Python 可执行名 */
            }
          }
          if (fs.existsSync(cacheFile)) {
            const entry = { buf: fs.readFileSync(cacheFile), quality: q, cache: 'miss' };
            if (memKey) setMemCachedSprite(memKey, entry);
            return entry;
          }
        } catch {
          /* fallback to master 512 */
        }
        return { buf: fs.readFileSync(absFile), quality: '512', cache: 'fallback' };
      })().finally(() => {
        spriteResizeJobs.delete(jobKey);
      });
      spriteResizeJobs.set(jobKey, job);
    }
    return job;
  }

  function getEnrichedThemeConfig(baseCfg = themeStore.get()) {
    const packId = String(baseCfg?.activeThemePackId || 'official-gemineko');
    const pack = packId && packId !== 'official-gemineko' ? packManager.getPackById(packId) : null;
    const activeWidgetPacks = widgetPackManager.resolveActiveWidgetPacks(baseCfg?.widgetSlots || {});
    if (pack) {
      const compiledControlsCss = pack.controls && Object.keys(pack.controls).length > 0
        ? compileControlsToCss(pack.id, pack.controls)
        : '';
      return {
        ...baseCfg,
        activeThemePack: compiledControlsCss ? { ...pack, compiledControlsCss } : pack,
        activeWidgetPacks,
      };
    }
    return { ...baseCfg, activeThemePackId: 'official-gemineko', activeThemePack: null, activeWidgetPacks };
  }

  function openExternalHttpsUrl(rawUrl) {
    let parsed;
    try {
      parsed = new URL(String(rawUrl || '').trim());
    } catch {
      return { ok: false, error: '无效的 URL' };
    }
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password) {
      return { ok: false, error: '仅允许打开安全的 HTTPS 外部链接' };
    }
    const safeUrl = parsed.toString();
    try {
      if (process.platform === 'win32') {
        execFile('cmd.exe', ['/c', 'start', '', safeUrl], { windowsHide: true }, () => {});
      } else if (process.platform === 'darwin') {
        execFile('open', [safeUrl], () => {});
      } else {
        execFile('xdg-open', [safeUrl], () => {});
      }
      return { ok: true, url: safeUrl };
    } catch (err) {
      return { ok: false, error: err?.message || String(err) };
    }
  }

  const MEME_MIME_MAP = {
    '.webp': 'image/webp',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.gif': 'image/gif',
  };

  /** 定位本机已安装的 Gemini 猫娘贴纸库（支持单测覆盖 memePackDirs） */
  function resolveMemePackRoot() {
    const candidates = Array.isArray(options.memePackDirs) && options.memePackDirs.length
      ? options.memePackDirs.map((d) => path.resolve(d))
      : [
          path.join(os.homedir(), '.gemini', 'meme-packs', 'gemini-neko'),
          path.join(os.homedir(), '.gemini', 'config', 'plugins', 'jiangnanquan--agy-meme', 'packs', 'gemini-neko'),
        ];
    for (const dir of candidates) {
      if (fs.existsSync(path.join(dir, 'memes.json'))) {
        return fs.realpathSync(dir);
      }
    }
    return '';
  }

  function loadMemeCatalog() {
    const packRoot = resolveMemePackRoot();
    if (!packRoot) {
      return { ok: true, available: false, packName: '', count: 0, memes: [] };
    }
    try {
      const raw = JSON.parse(fs.readFileSync(path.join(packRoot, 'memes.json'), 'utf8'));
      const list = Array.isArray(raw?.memes) ? raw.memes : [];
      const memes = list
        .filter((m) => m && typeof m.path === 'string' && typeof m.caption === 'string')
        .map((m) => {
          const cleanRel = String(m.path).replace(/\\/g, '/').replace(/^\/+/, '');
          return {
            caption: String(m.caption).trim(),
            tag: String(m.tag || 'daily').trim(),
            keywords: String(m.keywords || ''),
            scene: String(m.scene || ''),
            relPath: cleanRel,
            url: `${origin}/api/memes/file/${cleanRel.split('/').map(encodeURIComponent).join('/')}`,
          };
        });
      return {
        ok: true,
        available: true,
        packName: String(raw?.manifest?.name || 'Gemini猫娘'),
        count: memes.length,
        memes,
      };
    } catch {
      return { ok: true, available: false, packName: '', count: 0, memes: [] };
    }
  }

  function handleMemeFileStream(relPathRaw, res) {
    const packRoot = resolveMemePackRoot();
    if (!packRoot) {
      res.writeHead(404, { ...CORS_HEADERS, 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Meme pack not installed');
      return;
    }
    let decoded = '';
    try {
      decoded = decodeURIComponent(String(relPathRaw || ''));
    } catch {
      res.writeHead(400, { ...CORS_HEADERS, 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Bad meme path encoding');
      return;
    }
    const clean = decoded.replace(/\\/g, '/').replace(/^\/+/, '');
    if (!clean || clean.includes('..') || clean.includes('\0') || /^[a-z]:/i.test(clean)) {
      res.writeHead(403, { ...CORS_HEADERS, 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Forbidden meme path');
      return;
    }
    const target = path.resolve(packRoot, clean);
    if (!target.startsWith(packRoot + path.sep)) {
      res.writeHead(403, { ...CORS_HEADERS, 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Forbidden meme path');
      return;
    }
    if (!fs.existsSync(target)) {
      res.writeHead(404, { ...CORS_HEADERS, 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Meme file not found');
      return;
    }
    let realTarget = '';
    try {
      realTarget = fs.realpathSync(target);
    } catch {
      res.writeHead(404, { ...CORS_HEADERS, 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Meme file inaccessible');
      return;
    }
    if (!realTarget.startsWith(packRoot + path.sep)) {
      res.writeHead(403, { ...CORS_HEADERS, 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Forbidden symlink escape');
      return;
    }
    const ext = path.extname(realTarget).toLowerCase();
    const mime = MEME_MIME_MAP[ext];
    if (!mime) {
      res.writeHead(403, { ...CORS_HEADERS, 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Unsupported meme image format');
      return;
    }
    const st = fs.statSync(realTarget);
    res.writeHead(200, {
      ...CORS_HEADERS,
      'Content-Type': mime,
      'Content-Length': st.size,
      'Cache-Control': 'public, max-age=3600',
    });
    fs.createReadStream(realTarget).pipe(res);
  }

  /**
   * 弹出本机系统文件选择对话框挑选壁纸或角色水印图片（仅 Windows 支持，超时保护）。
   */
  function openNativeMediaDialog(title, filter, validator) {
    if (process.platform !== 'win32') {
      return Promise.resolve({ ok: false, canceled: true, error: '当前系统请直接填写本机文件绝对路径' });
    }
    const psScript = [
      'Add-Type -AssemblyName System.Windows.Forms',
      '$d = New-Object System.Windows.Forms.OpenFileDialog',
      `$d.Title = '${title}'`,
      `$d.Filter = '${filter}'`,
      '$r = $d.ShowDialog()',
      "if ($r -eq [System.Windows.Forms.DialogResult]::OK) { Write-Output $d.FileName }",
    ].join('; ');
    return new Promise((resolve) => {
      execFile(
        'powershell.exe',
        ['-NoProfile', '-STA', '-Command', psScript],
        { timeout: 60_000, windowsHide: true },
        (err, stdout) => {
          if (err) {
            resolve({ ok: false, canceled: true, error: err.message });
            return;
          }
          const chosen = String(stdout || '').trim();
          if (!chosen) {
            resolve({ ok: true, canceled: true, filePath: '' });
            return;
          }
          const check = validator(chosen);
          resolve(check.ok ? { ok: true, canceled: false, ...check } : { ok: false, canceled: false, error: check.error });
        },
      );
    });
  }

  /**
   * 弹出本机系统目录选择对话框挑选自定义角色立绘目录（仅 Windows 支持，超时保护）。
   */
  function openNativeFolderDialog(title, validator) {
    if (process.platform !== 'win32') {
      return Promise.resolve({ ok: false, canceled: true, error: '当前系统请直接填写本机目录绝对路径' });
    }
    const safeTitle = String(title || '').replace(/'/g, "''");
    const psScript = [
      'Add-Type -AssemblyName System.Windows.Forms',
      '$d = New-Object System.Windows.Forms.FolderBrowserDialog',
      `$d.Description = '${safeTitle}'`,
      '$d.ShowNewFolderButton = $false',
      '$r = $d.ShowDialog()',
      "if ($r -eq [System.Windows.Forms.DialogResult]::OK) { Write-Output $d.SelectedPath }",
    ].join('; ');
    return new Promise((resolve) => {
      execFile(
        'powershell.exe',
        ['-NoProfile', '-STA', '-Command', psScript],
        { timeout: 60_000, windowsHide: true },
        (err, stdout) => {
          if (err) {
            resolve({ ok: false, canceled: true, error: err.message });
            return;
          }
          const chosen = String(stdout || '').trim();
          if (!chosen) {
            resolve({ ok: true, canceled: true, dirPath: '' });
            return;
          }
          const check = validator(chosen);
          resolve(
            check.ok
              ? { ok: true, canceled: false, dirPath: check.path, ...check }
              : { ok: false, canceled: false, error: check.error },
          );
        },
      );
    });
  }

  function handleWatermarkImageStream(res) {
    const cfg = themeStore.get();
    if (!cfg?.watermark?.customFilePath) {
      res.writeHead(404, { ...CORS_HEADERS, 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('No custom watermark configured');
      return;
    }
    const check = validateWatermarkImagePath(cfg.watermark.customFilePath);
    if (!check.ok) {
      res.writeHead(403, { ...CORS_HEADERS, 'Content-Type': 'text/plain; charset=utf-8' });
      res.end(check.error || 'Watermark path rejected');
      return;
    }
    res.writeHead(200, {
      ...CORS_HEADERS,
      'Content-Type': check.mime,
      'Content-Length': check.size || 0,
      'Cache-Control': 'no-cache',
    });
    fs.createReadStream(check.path).pipe(res);
  }

  /**
   * 仅从已校验并保存的 config.wallpaper.filePath 读取媒体流，严格支持 206 Range。
   */
  function handleWallpaperStream(req, res) {
    const cfg = themeStore.get();
    if (!cfg?.wallpaper?.filePath) {
      res.writeHead(404, { ...CORS_HEADERS, 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('No custom wallpaper configured');
      return;
    }
    const check = validateWallpaperFilePath(cfg.wallpaper.filePath);
    if (!check.ok) {
      res.writeHead(403, { ...CORS_HEADERS, 'Content-Type': 'text/plain; charset=utf-8' });
      res.end(check.error || 'Wallpaper path rejected');
      return;
    }
    const totalSize = check.size || 0;
    const rangeHeader = String(req.headers.range || '').trim();
    if (rangeHeader && totalSize > 0) {
      const m = /^bytes=(\d*)-(\d*)$/i.exec(rangeHeader);
      if (!m) {
        res.writeHead(416, { ...CORS_HEADERS, 'Content-Range': `bytes */${totalSize}` });
        res.end();
        return;
      }
      const start = m[1] ? Number(m[1]) : Math.max(0, totalSize - Number(m[2] || 0));
      const end = m[1] && m[2] ? Math.min(totalSize - 1, Number(m[2])) : totalSize - 1;
      if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || start > end || start >= totalSize) {
        res.writeHead(416, { ...CORS_HEADERS, 'Content-Range': `bytes */${totalSize}` });
        res.end();
        return;
      }
      res.writeHead(206, {
        ...CORS_HEADERS,
        'Content-Type': check.mime,
        'Content-Length': end - start + 1,
        'Content-Range': `bytes ${start}-${end}/${totalSize}`,
        'Accept-Ranges': 'bytes',
        'Cache-Control': 'no-cache',
      });
      fs.createReadStream(check.path, { start, end }).pipe(res);
      return;
    }
    res.writeHead(200, {
      ...CORS_HEADERS,
      'Content-Type': check.mime,
      'Content-Length': totalSize,
      'Accept-Ranges': 'bytes',
      'Cache-Control': 'no-cache',
    });
    fs.createReadStream(check.path).pipe(res);
  }

  /**
   * 从已校验保存的 config.startup.customVideoPath 读取自定义有声开机视频流（支持 206 Range）。
   */
  function handleStartupVideoStream(req, res) {
    const cfg = themeStore.get();
    if (!cfg?.startup?.customVideoPath) {
      res.writeHead(404, { ...CORS_HEADERS, 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('No custom startup video configured');
      return;
    }
    const check = validateStartupVideoPath(cfg.startup.customVideoPath);
    if (!check.ok) {
      res.writeHead(403, { ...CORS_HEADERS, 'Content-Type': 'text/plain; charset=utf-8' });
      res.end(check.error || 'Startup video path rejected');
      return;
    }
    const totalSize = check.size || 0;
    const rangeHeader = String(req.headers.range || '').trim();
    if (rangeHeader && totalSize > 0) {
      const m = /^bytes=(\d*)-(\d*)$/i.exec(rangeHeader);
      if (!m) {
        res.writeHead(416, { ...CORS_HEADERS, 'Content-Range': `bytes */${totalSize}` });
        res.end();
        return;
      }
      const start = m[1] ? Number(m[1]) : Math.max(0, totalSize - Number(m[2] || 0));
      const end = m[1] && m[2] ? Math.min(totalSize - 1, Number(m[2])) : totalSize - 1;
      if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || start > end || start >= totalSize) {
        res.writeHead(416, { ...CORS_HEADERS, 'Content-Range': `bytes */${totalSize}` });
        res.end();
        return;
      }
      res.writeHead(206, {
        ...CORS_HEADERS,
        'Content-Type': check.mime,
        'Content-Length': end - start + 1,
        'Content-Range': `bytes ${start}-${end}/${totalSize}`,
        'Accept-Ranges': 'bytes',
        'Cache-Control': 'no-cache',
      });
      fs.createReadStream(check.path, { start, end }).pipe(res);
      return;
    }
    res.writeHead(200, {
      ...CORS_HEADERS,
      'Content-Type': check.mime,
      'Content-Length': totalSize,
      'Accept-Ranges': 'bytes',
      'Cache-Control': 'no-cache',
    });
    fs.createReadStream(check.path).pipe(res);
  }

  async function dispatch(req, res) {
    const urlObj = new URL(req.url || '/', 'http://127.0.0.1');
    const pathname = urlObj.pathname;

    if (pathname.startsWith('/api/mobile/')) {
      await mobileBridge.handleRequest(req, res, urlObj);
      return;
    }

    if (pathname === '/healthz' || pathname === '/api/health') {
      if (req.method === 'OPTIONS') {
        res.writeHead(204, CORS_HEADERS);
        res.end();
        return;
      }
      if (req.method === 'GET') {
        sendJson(res, 200, {
          ok: true,
          plugin: 'gemineko-hive',
          version: BRAND_META.version,
          sidecar: 'hive_board',
          pid: process.pid,
          uptimeSec: Math.floor(process.uptime()),
          acpTunnelSupported: true,
        });
        return;
      }
    }

    // LAN 模式下严防非回环设备访问任何桌面 Sidecar 路由（含 /、/index.html、/api/host-bootstrap.js 等）泄露桌面全权限 token
    const remoteAddr = resolveServerClientIp(req);
    if (!isLoopbackAddress(remoteAddr)) {
      res.writeHead(403, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
      });
      res.end(JSON.stringify({ ok: false, error: 'Desktop Sidecar routes require loopback access' }));
      return;
    }

    if (req.method === 'OPTIONS') {
      res.writeHead(204, CORS_HEADERS);
      res.end();
      return;
    }

    if (req.method === 'GET' && pathname === '/preload.js') {
      res.writeHead(200, { 'Content-Type': 'application/javascript; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(resolveSidecarPreloadJs());
      return;
    }

    if (req.method === 'GET' && pathname === '/gemineko-hive.js') {
      if (!fs.existsSync(swarmPaths.bundlePath)) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('dist/gemineko-hive.js not built');
        return;
      }
      res.writeHead(200, { 'Content-Type': 'application/javascript; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(fs.readFileSync(swarmPaths.bundlePath));
      return;
    }

    const AUDIO_MIME_MAP = {
      '.mp3': 'audio/mpeg',
      '.wav': 'audio/wav',
      '.ogg': 'audio/ogg',
    };

    // 彩蛋语音与多角色语音包静态路由（仅允许安全文件名/角色路径，禁止路径穿越，缺失非 Neon 角色自动 Neon 兜底）
    if (req.method === 'GET' && pathname.startsWith('/gemineko-audio/')) {
      const rel = pathname.slice('/gemineko-audio/'.length);
      if (rel.startsWith('voices/')) {
        const vm = /^voices\/([a-z0-9_-]+)\/([a-z0-9][a-z0-9_-]{0,60})\.mp3$/i.exec(rel);
        if (!vm || rel.includes('..')) {
          res.writeHead(400, { ...CORS_HEADERS, 'Content-Type': 'text/plain; charset=utf-8' });
          res.end('Invalid role voice path');
          return;
        }
        const resolvedVoice = assetPackManager.resolveVoiceAudioFile(vm[1], vm[2], audioSourceDir);
        if (!resolvedVoice.ok) {
          res.writeHead(404, { ...CORS_HEADERS, 'Content-Type': 'text/plain; charset=utf-8' });
          res.end('Voice audio not found');
          return;
        }
        const buf = fs.readFileSync(resolvedVoice.absPath);
        res.writeHead(200, {
          ...CORS_HEADERS,
          'Content-Type': 'audio/mpeg',
          'Content-Length': buf.length,
          'Accept-Ranges': 'bytes',
          'Cache-Control': 'no-cache',
          ...(resolvedVoice.fallbackRole ? { 'X-Gemineko-Voice-Fallback': resolvedVoice.fallbackRole } : {}),
        });
        res.end(buf);
        return;
      }
      if (rel.startsWith('startup-relay/')) {
        const sm = /^startup-relay\/(neon|hydrogen|helium|carbon|claude|gpt)\.mp3$/i.exec(rel);
        if (!sm || rel.includes('..')) {
          res.writeHead(400, { ...CORS_HEADERS, 'Content-Type': 'text/plain; charset=utf-8' });
          res.end('Invalid startup relay audio path');
          return;
        }
        const role = sm[1].toLowerCase();
        let absRelay = path.join(audioSourceDir, 'startup-relay', `${role}.mp3`);
        let fallbackRole = '';
        if (!fs.existsSync(absRelay) && role !== 'neon') {
          const neonFallback = path.join(audioSourceDir, 'startup-relay', 'neon.mp3');
          if (fs.existsSync(neonFallback)) {
            absRelay = neonFallback;
            fallbackRole = 'neon';
          }
        }
        if (!fs.existsSync(absRelay)) {
          res.writeHead(404, { ...CORS_HEADERS, 'Content-Type': 'text/plain; charset=utf-8' });
          res.end('Startup relay audio not found');
          return;
        }
        const buf = fs.readFileSync(absRelay);
        res.writeHead(200, {
          ...CORS_HEADERS,
          'Content-Type': 'audio/mpeg',
          'Content-Length': buf.length,
          'Accept-Ranges': 'bytes',
          'Cache-Control': 'no-cache',
          ...(fallbackRole ? { 'X-Gemineko-Voice-Fallback': fallbackRole } : {}),
        });
        res.end(buf);
        return;
      }
      if (rel.startsWith('headpat/')) {
        const hm = /^headpat\/(neon|hydrogen|helium|carbon|claude|gpt)-([1-3])\.mp3$/i.exec(rel);
        if (!hm || rel.includes('..')) {
          res.writeHead(400, { ...CORS_HEADERS, 'Content-Type': 'text/plain; charset=utf-8' });
          res.end('Invalid headpat audio path');
          return;
        }
        const role = hm[1].toLowerCase();
        const variant = hm[2];
        let absPat = path.join(audioSourceDir, 'headpat', `${role}-${variant}.mp3`);
        let fallbackTag = '';
        if (!fs.existsSync(absPat) && variant !== '1') {
          const sameRoleFirst = path.join(audioSourceDir, 'headpat', `${role}-1.mp3`);
          if (fs.existsSync(sameRoleFirst)) {
            absPat = sameRoleFirst;
            fallbackTag = `${role}-1`;
          }
        }
        if (!fs.existsSync(absPat) && role !== 'neon') {
          const neonFirst = path.join(audioSourceDir, 'headpat', 'neon-1.mp3');
          if (fs.existsSync(neonFirst)) {
            absPat = neonFirst;
            fallbackTag = 'neon-1';
          }
        }
        if (!fs.existsSync(absPat)) {
          res.writeHead(404, { ...CORS_HEADERS, 'Content-Type': 'text/plain; charset=utf-8' });
          res.end('Headpat audio not found');
          return;
        }
        const buf = fs.readFileSync(absPat);
        res.writeHead(200, {
          ...CORS_HEADERS,
          'Content-Type': 'audio/mpeg',
          'Content-Length': buf.length,
          'Accept-Ranges': 'bytes',
          'Cache-Control': 'no-cache',
          ...(fallbackTag ? { 'X-Gemineko-Voice-Fallback': fallbackTag } : {}),
        });
        res.end(buf);
        return;
      }
      if (!/^[a-z0-9][a-z0-9_-]{0,60}\.(mp3|wav|ogg)$/i.test(rel)) {
        res.writeHead(400, { ...CORS_HEADERS, 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Invalid audio name');
        return;
      }
      const absAudio = path.join(audioSourceDir, rel);
      if (!fs.existsSync(absAudio)) {
        res.writeHead(404, { ...CORS_HEADERS, 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Audio not found');
        return;
      }
      const ext = path.extname(rel).toLowerCase();
      const buf = fs.readFileSync(absAudio);
      res.writeHead(200, {
        ...CORS_HEADERS,
        'Content-Type': AUDIO_MIME_MAP[ext] || 'application/octet-stream',
        'Content-Length': buf.length,
        'Accept-Ranges': 'bytes',
        'Cache-Control': 'no-cache',
      });
      res.end(buf);
      return;
    }

    // 精灵 PNG 图片路由（支持成就皮肤热切换 ?skin=...，禁止路径穿越；缺失动作精灵自动回退默认精灵）
    if (req.method === 'GET' && pathname.startsWith('/gemineko-sprites/')) {
      const fileName = pathname.slice('/gemineko-sprites/'.length);
      const holoDirectMatch = /^holo\/(neon|hydrogen|helium|carbon|claude|gpt)\.png$/i.exec(fileName);
      if (holoDirectMatch) {
        const reqRole = holoDirectMatch[1].toLowerCase();
        const holoDir = path.join(swarmPaths.spritesSourceDir, 'holo');
        const directFile = path.join(holoDir, `${reqRole}.png`);
        const fallbackFile = path.join(holoDir, 'neon.png');
        const hitDirect = fs.existsSync(directFile);
        const absHolo = hitDirect ? directFile : (fs.existsSync(fallbackFile) ? fallbackFile : '');
        if (!absHolo) {
          res.writeHead(404, { ...CORS_HEADERS, 'Content-Type': 'text/plain; charset=utf-8' });
          res.end('Holo sprite not found');
          return;
        }
        const resolved = await resolveTieredSpriteBuffer(absHolo, path.basename(absHolo), '512', 'pack:holo');
        res.writeHead(200, {
          ...CORS_HEADERS,
          'Content-Type': 'image/png',
          'Cache-Control': hitDirect ? 'public, max-age=300' : 'no-cache',
          'X-Gemineko-Sprite-Quality': resolved.quality,
          'X-Gemineko-Sprite-Cache': resolved.cache,
          'X-Gemineko-Sprite-Pack': 'holo',
          ...(!hitDirect ? { 'X-Gemineko-Fallback': '1' } : {}),
        });
        res.end(resolved.buf);
        return;
      }
      const heroicDirectMatch = /^heroic\/(neon|hydrogen|helium|carbon|claude|gpt)-(heroic|[a-z0-9_-]+)\.png$/i.exec(fileName);
      if (heroicDirectMatch) {
        const reqRole = heroicDirectMatch[1].toLowerCase();
        const reqAct = heroicDirectMatch[2].toLowerCase();
        const heroicDir = path.join(swarmPaths.spritesSourceDir, 'heroic');
        const directFile = path.join(heroicDir, `${reqRole}-${reqAct}.png`);
        const roleHeroicFile = path.join(heroicDir, `${reqRole}-heroic.png`);
        const fallbackFile = path.join(heroicDir, 'neon-thinking.png');
        const hitDirect = fs.existsSync(directFile);
        const absHeroic = hitDirect
          ? directFile
          : (fs.existsSync(roleHeroicFile) ? roleHeroicFile : (fs.existsSync(fallbackFile) ? fallbackFile : ''));
        if (!absHeroic) {
          res.writeHead(404, { ...CORS_HEADERS, 'Content-Type': 'text/plain; charset=utf-8' });
          res.end('Heroic sprite not found');
          return;
        }
        const rawQ = String(urlObj.searchParams.get('q') || themeStore.get()?.spriteQuality || '1024');
        const requestedQ = ALLOWED_SPRITE_QUALITIES.has(rawQ) ? rawQ : '1024';
        const resolved = await resolveTieredSpriteBuffer(absHeroic, path.basename(absHeroic), requestedQ, 'pack:heroic');
        res.writeHead(200, {
          ...CORS_HEADERS,
          'Content-Type': 'image/png',
          'Cache-Control': hitDirect ? 'public, max-age=300' : 'no-cache',
          'X-Gemineko-Sprite-Quality': resolved.quality,
          'X-Gemineko-Sprite-Cache': resolved.cache,
          'X-Gemineko-Sprite-Pack': 'heroic',
          ...(!hitDirect ? { 'X-Gemineko-Fallback': '1' } : {}),
        });
        res.end(resolved.buf);
        return;
      }
      if (!/^[a-z0-9_-]+\.png$/i.test(fileName)) {
        res.writeHead(400, { ...CORS_HEADERS, 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Invalid sprite name');
        return;
      }
      const isStaticStartupAsset =
        fileName === 'startup-twin-sister.png' ||
        fileName === 'startup-twin-sister-lineart.png' ||
        fileName === 'home-star-gem-dark.png' ||
        fileName === 'home-star-gem-light.png' ||
        fileName === 'reasoning-star-gem.png';
      if (isStaticStartupAsset) {
        const absStatic = path.join(swarmPaths.spritesSourceDir, fileName);
        if (!fs.existsSync(absStatic)) {
          res.writeHead(404, { ...CORS_HEADERS, 'Content-Type': 'text/plain; charset=utf-8' });
          res.end('Startup sprite not found');
          return;
        }
        res.writeHead(200, {
          ...CORS_HEADERS,
          'Content-Type': 'image/png',
          'Cache-Control': 'no-cache',
          'X-Gemineko-Sprite-Quality': '1024',
          'X-Gemineko-Sprite-Cache': 'static-startup',
        });
        res.end(fs.readFileSync(absStatic));
        return;
      }
      const isEggAsset = fileName.startsWith('egg-');
      const rawPack = String(urlObj.searchParams.get('pack') || '').trim().toLowerCase();
      const requestedPack = ALLOWED_SPRITE_PACKS.has(rawPack) ? rawPack : '';
      const requestedSkin = String(urlObj.searchParams.get('skin') || themeStore.get()?.voice?.activeSkin || 'default')
        .trim()
        .toLowerCase();
      let skinHit = null;
      let packHit = '';
      let absFile = '';
      let isFallback = false;

      if (requestedPack && !isEggAsset) {
        if (requestedPack === 'holo') {
          const holoDir = path.join(swarmPaths.spritesSourceDir, 'holo');
          const roleMatch = /^(neon|hydrogen|helium|carbon|claude|gpt)(?:-[a-z0-9_-]+)?\.png$/i.exec(fileName);
          const reqRole = roleMatch ? roleMatch[1].toLowerCase() : 'neon';
          const directRoleFile = path.join(holoDir, `${reqRole}.png`);
          const fallbackNeonFile = path.join(holoDir, 'neon.png');
          if (fs.existsSync(directRoleFile)) {
            absFile = directRoleFile;
            packHit = 'holo';
          } else if (fs.existsSync(fallbackNeonFile)) {
            absFile = fallbackNeonFile;
            packHit = 'holo';
            isFallback = true;
          }
        } else {
          const packDir = path.join(swarmPaths.spritesSourceDir, requestedPack);
          const roleActMatch = /^(neon|hydrogen|helium|carbon|claude|gpt)-([a-z0-9_-]+)\.png$/i.exec(fileName);
          const reqRole = roleActMatch ? roleActMatch[1].toLowerCase() : '';
          const reqAct = roleActMatch ? roleActMatch[2].toLowerCase() : '';
          const directPackFile = path.join(packDir, fileName);
          const roleHeroicFile = reqRole ? path.join(packDir, `${reqRole}-heroic.png`) : '';
          const neonActFile = reqAct ? path.join(packDir, `neon-${reqAct}.png`) : '';
          const neonIdleFile = path.join(packDir, 'neon-idle.png');
          if (fs.existsSync(directPackFile)) {
            absFile = directPackFile;
            packHit = requestedPack;
          } else if (roleHeroicFile && fs.existsSync(roleHeroicFile)) {
            absFile = roleHeroicFile;
            packHit = requestedPack;
            isFallback = true;
          } else if (neonActFile && fs.existsSync(neonActFile)) {
            absFile = neonActFile;
            packHit = requestedPack;
            isFallback = true;
          } else if (fs.existsSync(neonIdleFile)) {
            absFile = neonIdleFile;
            packHit = requestedPack;
            isFallback = true;
          }
        }
      }

      if (!absFile && !isEggAsset && requestedSkin === 'custom') {
        const curCfg = themeStore.get();
        const customDirRaw = String(curCfg?.voice?.customSkinDir || '').trim();
        const customFileRaw = String(curCfg?.voice?.customSkinFilePath || '').trim();
        const SKIN_EXTS = ['.png', '.webp', '.jpg', '.jpeg', '.gif', '.avif'];

        if (customDirRaw) {
          const dirCheck = validateSkinDirPath(customDirRaw);
          if (dirCheck.ok) {
            const baseDir = dirCheck.path;
            const stem = path.parse(fileName).name;
            const roleMatch = /^(neon|hydrogen|helium|carbon|claude|gpt)-/i.exec(fileName);
            const reqRole = roleMatch ? roleMatch[1].toLowerCase() : '';
            const candidates = [];
            for (const ext of SKIN_EXTS) {
              candidates.push(path.join(baseDir, `${stem}${ext}`));
            }
            if (reqRole) {
              for (const baseName of [`${reqRole}-thinking`, `${reqRole}-idle`, reqRole]) {
                for (const ext of SKIN_EXTS) {
                  candidates.push(path.join(baseDir, `${baseName}${ext}`));
                }
              }
            }
            for (const cand of candidates) {
              if (!fs.existsSync(cand)) continue;
              try {
                const realCand = fs.realpathSync(cand);
                if (!realCand.startsWith(baseDir + path.sep)) continue;
                if (fs.statSync(realCand).isFile()) {
                  absFile = realCand;
                  skinHit = { skin: 'custom', absPath: realCand };
                  isFallback = path.basename(realCand).toLowerCase() !== fileName.toLowerCase();
                  break;
                }
              } catch {}
            }
            if (!absFile) {
              try {
                const entries = fs.readdirSync(baseDir).sort((a, b) => a.localeCompare(b));
                for (const name of entries) {
                  const ext = path.extname(name).toLowerCase();
                  if (!SKIN_EXTS.includes(ext)) continue;
                  const cand = path.join(baseDir, name);
                  const realCand = fs.realpathSync(cand);
                  if (!realCand.startsWith(baseDir + path.sep)) continue;
                  if (fs.statSync(realCand).isFile()) {
                    absFile = realCand;
                    skinHit = { skin: 'custom', absPath: realCand };
                    isFallback = true;
                    break;
                  }
                }
              } catch {}
            }
          }
        }

        if (!absFile && customFileRaw) {
          const fileCheck = validateSkinImagePath(customFileRaw);
          if (fileCheck.ok) {
            absFile = fileCheck.path;
            skinHit = { skin: 'custom', absPath: fileCheck.path };
            isFallback = true;
          }
        }
      }

      if (!absFile) {
        skinHit = assetPackManager.resolveSkinSpriteFile(requestedSkin, fileName);
        absFile = skinHit ? skinHit.absPath : path.join(swarmPaths.spritesSourceDir, fileName);
        if (!fs.existsSync(absFile)) {
          const m = /^(neon|hydrogen|helium|carbon|claude|gpt)-[a-z0-9_-]+\.png$/i.exec(fileName);
          const roleFallback = m ? path.join(swarmPaths.spritesSourceDir, `${m[1].toLowerCase()}-thinking.png`) : '';
          const defaultFallback = path.join(swarmPaths.spritesSourceDir, 'neon-thinking.png');
          if (roleFallback && fs.existsSync(roleFallback)) {
            absFile = roleFallback;
            isFallback = true;
          } else if (fs.existsSync(defaultFallback)) {
            absFile = defaultFallback;
            isFallback = true;
          } else {
            res.writeHead(404, { ...CORS_HEADERS, 'Content-Type': 'text/plain; charset=utf-8' });
            res.end('Sprite not found');
            return;
          }
        }
      }
      if (isEggAsset) {
        res.writeHead(200, {
          ...CORS_HEADERS,
          'Content-Type': 'image/png',
          'Cache-Control': 'no-cache',
          'X-Gemineko-Sprite-Quality': '512',
          'X-Gemineko-Sprite-Cache': 'static-egg',
        });
        res.end(fs.readFileSync(absFile));
        return;
      }
      const customExt = path.extname(absFile).toLowerCase();
      if (skinHit?.skin === 'custom' && customExt !== '.png') {
        const CUSTOM_SKIN_MIME_MAP = {
          '.webp': 'image/webp',
          '.jpg': 'image/jpeg',
          '.jpeg': 'image/jpeg',
          '.gif': 'image/gif',
          '.avif': 'image/avif',
        };
        res.writeHead(200, {
          ...CORS_HEADERS,
          'Content-Type': CUSTOM_SKIN_MIME_MAP[customExt] || 'image/png',
          'Cache-Control': 'no-cache',
          'X-Gemineko-Sprite-Skin': 'custom',
          ...(isFallback ? { 'X-Gemineko-Fallback': '1' } : {}),
        });
        res.end(fs.readFileSync(absFile));
        return;
      }
      const rawQ = String(urlObj.searchParams.get('q') || themeStore.get()?.spriteQuality || '1024');
      const requestedQ = ALLOWED_SPRITE_QUALITIES.has(rawQ) ? rawQ : '1024';
      const cacheScopeTag = packHit ? `pack:${packHit}` : (skinHit ? skinHit.skin : 'default');
      const resolved = await resolveTieredSpriteBuffer(
        absFile,
        path.basename(absFile),
        requestedQ,
        cacheScopeTag,
      );
      res.writeHead(200, {
        ...CORS_HEADERS,
        'Content-Type': 'image/png',
        'Cache-Control': isFallback || skinHit?.skin === 'custom' ? 'no-cache' : 'public, max-age=300',
        'X-Gemineko-Sprite-Quality': resolved.quality,
        'X-Gemineko-Sprite-Cache': resolved.cache,
        ...(packHit ? { 'X-Gemineko-Sprite-Pack': packHit } : {}),
        ...(!packHit && skinHit ? { 'X-Gemineko-Sprite-Skin': skinHit.skin } : {}),
        ...(isFallback ? { 'X-Gemineko-Fallback': '1' } : {}),
      });
      res.end(resolved.buf);
      return;
    }

    if (req.method === 'GET' && pathname === '/api/live-activity') {
      const dirs = findAppDataDirs(options.appDataDirs);
      const preferredConvId = String(urlObj.searchParams.get('conversationId') || '').trim();
      const activity = findActiveConversationActivity(dirs, Date.now(), undefined, preferredConvId);
      sendJson(res, 200, {
        ok: true,
        activity: activity || {
          conversationId: preferredConvId || '',
          active: false,
          phase: 'idle',
          phaseLabel: '待机中',
          model: 'gemini-4-neon',
          role: 'neon',
          action: 'idle',
          actionLabel: '打盹摸鱼',
          lastTool: '',
          contextTokens: 0,
          contextLimit: 500_000,
          tokenRatio: 0,
          contextRatio: 0,
          checkpointStep: 0,
          quotaGroup: 'gemini',
          quotaState: 'ok',
          quotaSource: 'none',
          quotaResetAt: '',
          spriteFile: 'neon-idle.png',
        },
        spriteBaseUrl: `${origin}/gemineko-sprites`,
      });
      return;
    }

    if (req.method === 'GET' && (pathname === '/api/telemetry/overview' || pathname === '/api/telemetry')) {
      if (!verifyAuth(req, urlObj)) {
        sendJson(res, 403, { ok: false, error: 'Missing or invalid X-Sidecar-Token' });
        return;
      }
      const preferredConvId = String(urlObj.searchParams.get('conversationId') || '').trim();
      const forceRefresh = urlObj.searchParams.get('refresh') === '1';
      if (forceRefresh && options.disableNetwork !== true) {
        await Promise.race([
          liveQuotaPoller.refresh(true).catch(() => false),
          new Promise((resolve) => setTimeout(resolve, 800)),
        ]);
      }
      const granularityParam = urlObj.searchParams.get('granularity');
      const offsetParam = urlObj.searchParams.get('offset');
      const yearParam = urlObj.searchParams.get('year');
      const limitParam = urlObj.searchParams.get('limit');
      const modelParam = urlObj.searchParams.get('model');
      const overview = telemetryAggregator.getOverview({
        conversationId: preferredConvId,
        forceRefresh,
        ...(granularityParam !== null ? { granularity: granularityParam } : {}),
        ...(offsetParam !== null ? { offset: Number(offsetParam) } : {}),
        ...(yearParam !== null ? { year: Number(yearParam) } : {}),
        ...(limitParam !== null ? { limit: Number(limitParam) } : {}),
        ...(modelParam !== null ? { model: modelParam } : {}),
      });
      const targetConvId = preferredConvId || overview?.current?.conversationId || '';
      let inspectorSummary = lsContextInspector.getOverviewSummary(targetConvId);
      if (!inspectorSummary || forceRefresh) {
        await Promise.race([
          lsContextInspector.inspectContext({ conversationId: targetConvId, forceRefresh }).catch(() => null),
          new Promise((resolve) => setTimeout(resolve, options.disableNetwork ? 1500 : 450)),
        ]);
        inspectorSummary = lsContextInspector.getOverviewSummary(targetConvId);
      }
      const effCompactionCount = Math.max(
        Number(overview?.current?.compactionCount ?? overview?.current?.checkpointCount ?? 0),
        Number(inspectorSummary?.compactionCount ?? 0),
      );
      const enrichedOverview = {
        ...overview,
        current: {
          ...(overview?.current || {}),
          compactionCount: effCompactionCount,
          checkpointCount: Math.max(Number(overview?.current?.checkpointCount || 0), effCompactionCount),
          contextCompositionSummary: inspectorSummary?.groups || null,
          latestMetrics: inspectorSummary?.latestMetrics || null,
        },
        contextInspectorSummary: inspectorSummary || null,
      };
      sendJson(res, 200, enrichedOverview);
      return;
    }

    if (req.method === 'GET' && pathname === '/api/telemetry/archive') {
      if (!verifyAuth(req, urlObj)) {
        sendJson(res, 403, { ok: false, error: 'Missing or invalid X-Sidecar-Token' });
        return;
      }
      const granularity = String(urlObj.searchParams.get('granularity') || 'day').trim();
      const offset = Number(urlObj.searchParams.get('offset') || '0');
      const yearRaw = urlObj.searchParams.get('year');
      const year = yearRaw !== null && yearRaw !== '' ? Number(yearRaw) : undefined;
      const limitRaw = urlObj.searchParams.get('limit');
      const limit = limitRaw !== null && limitRaw !== '' ? Number(limitRaw) : undefined;
      const model = String(urlObj.searchParams.get('model') || '').trim();
      const forceRefresh = urlObj.searchParams.get('refresh') === '1';
      const archive = telemetryAggregator.getArchive({
        granularity,
        offset,
        year,
        limit,
        model,
        forceRefresh,
      });
      sendJson(res, 200, archive);
      return;
    }

    if (req.method === 'GET' && pathname === '/api/telemetry/context-inspector') {
      if (!verifyAuth(req, urlObj)) {
        sendJson(res, 403, { ok: false, error: 'Missing or invalid X-Sidecar-Token' });
        return;
      }
      const preferredConvId = String(urlObj.searchParams.get('conversationId') || '').trim();
      const forceRefresh = urlObj.searchParams.get('refresh') === '1';
      const report = await lsContextInspector.inspectContext({
        conversationId: preferredConvId,
        forceRefresh,
      });
      sendJson(res, 200, report);
      return;
    }

    if (req.method === 'GET' && pathname === '/api/telemetry/daily') {
      if (!verifyAuth(req, urlObj)) {
        sendJson(res, 403, { ok: false, error: 'Missing or invalid X-Sidecar-Token' });
        return;
      }
      const rawDays = Number(urlObj.searchParams.get('days') || '30');
      const days = Number.isFinite(rawDays) && rawDays > 0 ? Math.min(180, Math.max(1, Math.round(rawDays))) : 30;
      const forceRefresh = urlObj.searchParams.get('refresh') === '1';
      const daily = telemetryAggregator.getDaily({ days, forceRefresh });
      sendJson(res, 200, daily);
      return;
    }

    if (req.method === 'POST' && pathname === '/api/desktop/live-stream-chunk') {
      if (!verifyAuth(req)) {
        sendJson(res, 403, { ok: false, error: 'Missing or invalid X-Sidecar-Token' });
        return;
      }
      const body = await readJsonBody(req);
      const pubRes = mobileBridge?.desktopLive?.publishLivePreview?.(body) || { ok: false, delivered: 0 };
      sendJson(res, 200, pubRes);
      return;
    }

    if (req.method === 'POST' && pathname === '/api/desktop/side-question/sync') {
      if (!verifyAuth(req)) {
        sendJson(res, 403, { ok: false, error: 'Missing or invalid X-Sidecar-Token' });
        return;
      }
      const body = await readJsonBody(req);
      const syncRes = mobileBridge?.desktopLive?.syncSideQuestionFromHost?.(body) || { ok: false, pendingSends: [] };
      sendJson(res, 200, syncRes);
      return;
    }

    if (req.method === 'POST' && pathname === '/api/desktop/ask-question/ack') {
      if (!verifyAuth(req)) {
        sendJson(res, 403, { ok: false, error: 'Missing or invalid X-Sidecar-Token' });
        return;
      }
      const body = await readJsonBody(req);
      const ackRes = mobileBridge?.desktopLive?.resolveAskQuestionAck?.(body) || { ok: false, error: 'desktop_live_unavailable' };
      sendJson(res, 200, ackRes);
      return;
    }

    if (req.method === 'POST' && pathname === '/api/desktop/ask-question/delegate') {
      if (!verifyAuth(req)) {
        sendJson(res, 403, { ok: false, error: 'Missing or invalid X-Sidecar-Token' });
        return;
      }
      const body = await readJsonBody(req);
      const convId = typeof body?.conversationId === 'string' ? body.conversationId.trim() : '';
      const requestId = typeof body?.requestId === 'string' ? body.requestId.trim() : '';
      const action = body?.action === 'skip' ? 'skip' : 'submit';
      const answers = Array.isArray(body?.answers) ? body.answers : [];
      if (!convId || !requestId) {
        sendJson(res, 400, { ok: false, error: 'invalid_delegate_payload' });
        return;
      }
      if (typeof mobileBridge?.desktopLive?.dispatchAskQuestionViaDom !== 'function') {
        sendJson(res, 503, { ok: false, error: 'desktop_live_unavailable' });
        return;
      }
      const outcome = await mobileBridge.desktopLive.dispatchAskQuestionViaDom(convId, {
        requestId,
        action,
        answers,
      });
      sendJson(res, outcome.statusCode, outcome.body);
      return;
    }

    if (req.method === 'GET' && pathname === '/api/desktop/mobile/devices') {
      if (!verifyAuth(req)) {
        sendJson(res, 403, { ok: false, error: 'Missing or invalid X-Sidecar-Token' });
        return;
      }
      const devices = mobileBridge?.listOnlineMobileDevices?.() || [];
      sendJson(res, 200, { ok: true, devices });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/desktop/mobile/rpc') {
      if (!verifyAuth(req)) {
        sendJson(res, 403, { ok: false, error: 'Missing or invalid X-Sidecar-Token' });
        return;
      }
      const body = await readJsonBody(req);
      const rpcRes = await mobileBridge.invokeReverseRpc(body, {
        onAbort: (cancel) => {
          res.on('close', () => {
            if (!res.writableEnded) cancel();
          });
        },
      });
      if (!res.writableEnded) {
        sendJson(res, rpcRes.statusCode, rpcRes.payload);
      }
      return;
    }

    if (req.method === 'POST' && pathname === '/api/desktop/mobile/push-apk') {
      if (!verifyAuth(req)) {
        sendJson(res, 403, { ok: false, error: 'Missing or invalid X-Sidecar-Token' });
        return;
      }
      const body = await readJsonBody(req);
      const pushRes = await mobileBridge.pushApkToMobile(body, {
        onAbort: (cancel) => {
          res.on('close', () => {
            if (!res.writableEnded) cancel();
          });
        },
      });
      if (!res.writableEnded) {
        sendJson(res, pushRes.statusCode, pushRes.payload);
      }
      return;
    }

    if (req.method === 'POST' && pathname === '/api/telemetry/quota-snapshot') {
      if (!verifyAuth(req)) {
        sendJson(res, 403, { ok: false, error: 'Missing or invalid X-Sidecar-Token' });
        return;
      }
      const body = await readJsonBody(req);
      const saveRes = telemetryAggregator.saveQuotaSnapshot(body);
      if (saveRes.ok && saveRes.quota) {
        broadcastSse('quota-updated', { quota: saveRes.quota, at: Date.now() });
      }
      sendJson(res, saveRes.ok ? 200 : 400, saveRes);
      return;
    }

    if (req.method === 'POST' && pathname === '/api/telemetry/quota/refresh') {
      if (!verifyAuth(req)) {
        sendJson(res, 403, { ok: false, error: 'Missing or invalid X-Sidecar-Token' });
        return;
      }
      const refreshed = await liveQuotaPoller.refresh(true);
      const quota = telemetryAggregator.getOverview({ forceRefresh: true })?.quota || null;
      sendJson(res, 200, {
        ok: true,
        refreshed,
        quota,
        pollerState: liveQuotaPoller.getState(),
      });
      return;
    }

    if (req.method === 'GET' && pathname === '/api/theme/config') {
      const cfg = getEnrichedThemeConfig();
      const unlockedSet = new Set(Array.isArray(cfg?.easterEggs?.unlocked) ? cfg.easterEggs.unlocked : []);
      const visibleCatalog = EASTER_EGG_CATALOG
        .filter((egg) => !egg.secret || unlockedSet.has(egg.id))
        .map((egg) => {
          if (!egg.secret) return egg;
          return {
            id: egg.id,
            scope: egg.scope,
            secret: true,
            widget: egg.widget,
            title: egg.title,
            meme: egg.meme,
            gesture: egg.gesture,
            hint: egg.hint,
          };
        });
      sendJson(res, 200, {
        ok: true,
        config: cfg,
        hostScheme: reportedHostScheme || null,
        presets: THEME_PRESETS,
        rolePalettes: ROLE_PALETTES,
        eggCatalog: visibleCatalog,
        brand: BRAND_META,
        backendStale: isBackendCodeStale(),
        sidecarPid: process.pid,
      });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/theme/host-scheme') {
      if (!verifyAuth(req)) {
        sendJson(res, 403, { ok: false, error: 'Missing or invalid X-Sidecar-Token' });
        return;
      }
      const body = await readJsonBody(req);
      const scheme = body?.scheme === 'dark' ? 'dark' : (body?.scheme === 'light' ? 'light' : '');
      if (!scheme) {
        sendJson(res, 400, { ok: false, error: 'Invalid host scheme' });
        return;
      }
      reportedHostScheme = scheme;
      sendJson(res, 200, { ok: true, hostScheme: reportedHostScheme });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/theme/config') {
      if (!verifyAuth(req)) {
        sendJson(res, 403, { ok: false, error: 'Missing or invalid X-Sidecar-Token' });
        return;
      }
      const body = await readJsonBody(req);
      let warningMsg = '';
      if (body?.wallpaper && typeof body.wallpaper.filePath === 'string' && body.wallpaper.filePath.trim()) {
        const check = validateWallpaperFilePath(body.wallpaper.filePath);
        if (!check.ok) warningMsg = check.error || '壁纸路径无效';
      }
      if (body?.watermark && typeof body.watermark.customFilePath === 'string' && body.watermark.customFilePath.trim()) {
        const wmCheck = validateWatermarkImagePath(body.watermark.customFilePath);
        if (!wmCheck.ok) warningMsg = wmCheck.error || '水印图片路径无效';
      }
      const next = getEnrichedThemeConfig(themeStore.update(body));
      broadcastThemeConfig(next);
      sendJson(res, 200, {
        ok: true,
        config: next,
        ...(warningMsg ? { warning: warningMsg } : {}),
      });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/theme/reset') {
      if (!verifyAuth(req)) {
        sendJson(res, 403, { ok: false, error: 'Missing or invalid X-Sidecar-Token' });
        return;
      }
      const next = getEnrichedThemeConfig(themeStore.reset());
      broadcastThemeConfig(next);
      sendJson(res, 200, { ok: true, config: next });
      return;
    }

    if (req.method === 'GET' && pathname === '/api/voice/catalog') {
      sendJson(res, 200, {
        ok: true,
        roles: VOICE_ROLES,
        lines: VOICE_LINES,
        keywordRules: VOICE_KEYWORD_RULES,
        festivalDates: VOICE_FESTIVAL_DATES,
        voiceStatus: assetPackManager.getVoicePackStatus(),
      });
      return;
    }

    if (req.method === 'GET' && pathname === '/api/voice/status') {
      sendJson(res, 200, {
        ok: true,
        ...assetPackManager.getVoicePackStatus(),
      });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/voice/claim') {
      await handleVoiceClaimRequest(req, res);
      return;
    }

    if (req.method === 'POST' && pathname === '/api/voice/download') {
      if (!verifyAuth(req)) {
        sendJson(res, 403, { ok: false, error: 'Missing or invalid X-Sidecar-Token' });
        return;
      }
      const body = await readJsonBody(req);
      const st = await assetPackManager.ensureVoicePackDownloaded(Boolean(body?.force));
      sendJson(res, st.installed ? 200 : 502, {
        ok: Boolean(st.installed),
        status: st,
      });
      return;
    }

    if (req.method === 'GET' && pathname === '/api/skins/status') {
      const curCfg = themeStore.get();
      sendJson(res, 200, {
        ok: true,
        skins: assetPackManager.getSkinsStatus(),
        activeSkin: curCfg?.voice?.activeSkin || 'default',
        customSkinDir: curCfg?.voice?.customSkinDir || '',
        customSkinFilePath: curCfg?.voice?.customSkinFilePath || '',
      });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/skins/pick') {
      if (!verifyAuth(req)) {
        sendJson(res, 403, { ok: false, error: 'Missing or invalid X-Sidecar-Token' });
        return;
      }
      const body = await readJsonBody(req);
      const curCfg = themeStore.get();
      if (body?.reset === true) {
        const nextCfg = getEnrichedThemeConfig(
          themeStore.update({
            voice: {
              ...(curCfg?.voice || {}),
              activeSkin: 'default',
              customSkinDir: '',
              customSkinFilePath: '',
            },
            widgetSlots: {
              ...(curCfg?.widgetSlots || {}),
              'character-skin': 'official-skin-default',
            },
          }),
        );
        broadcastThemeConfig(nextCfg);
        sendJson(res, 200, { ok: true, reset: true, config: nextCfg });
        return;
      }

      if (typeof body?.dirPath === 'string' && body.dirPath.trim()) {
        const check = validateSkinDirPath(body.dirPath);
        if (!check.ok) {
          sendJson(res, 400, { ok: false, error: check.error || '自定义立绘目录无效' });
          return;
        }
        const nextCfg = getEnrichedThemeConfig(
          themeStore.update({
            voice: {
              ...(curCfg?.voice || {}),
              activeSkin: 'custom',
              customSkinDir: check.path,
            },
            widgetSlots: {
              ...(curCfg?.widgetSlots || {}),
              'character-skin': 'official-skin-custom',
            },
          }),
        );
        broadcastThemeConfig(nextCfg);
        sendJson(res, 200, { ok: true, canceled: false, dirPath: check.path, config: nextCfg });
        return;
      }

      if (typeof body?.filePath === 'string' && body.filePath.trim()) {
        const check = validateSkinImagePath(body.filePath);
        if (!check.ok) {
          sendJson(res, 400, { ok: false, error: check.error || '自定义立绘图片无效' });
          return;
        }
        const nextCfg = getEnrichedThemeConfig(
          themeStore.update({
            voice: {
              ...(curCfg?.voice || {}),
              activeSkin: 'custom',
              customSkinDir: '',
              customSkinFilePath: check.path,
            },
            widgetSlots: {
              ...(curCfg?.widgetSlots || {}),
              'character-skin': 'official-skin-custom',
            },
          }),
        );
        broadcastThemeConfig(nextCfg);
        sendJson(res, 200, { ok: true, canceled: false, filePath: check.path, config: nextCfg });
        return;
      }

      const mode = String(body?.mode || 'file').trim().toLowerCase();
      if (mode === 'dir') {
        const picked = await openNativeFolderDialog(
          '选择自定义角色立绘目录（支持按角色与动作命名图片）',
          validateSkinDirPath,
        );
        if (!picked.ok || picked.canceled || !picked.dirPath) {
          sendJson(res, 200, { ...picked, config: getEnrichedThemeConfig() });
          return;
        }
        const nextCfg = getEnrichedThemeConfig(
          themeStore.update({
            voice: {
              ...(curCfg?.voice || {}),
              activeSkin: 'custom',
              customSkinDir: picked.dirPath,
            },
            widgetSlots: {
              ...(curCfg?.widgetSlots || {}),
              'character-skin': 'official-skin-custom',
            },
          }),
        );
        broadcastThemeConfig(nextCfg);
        sendJson(res, 200, { ...picked, config: nextCfg });
        return;
      }

      const picked = await openNativeMediaDialog(
        '选择自定义角色立绘图片（PNG/WebP/GIF/JPG）',
        '立绘图片 (*.png;*.webp;*.gif;*.avif;*.jpg;*.jpeg)|*.png;*.webp;*.gif;*.avif;*.jpg;*.jpeg',
        validateSkinImagePath,
      );
      if (!picked.ok || picked.canceled || !picked.path) {
        sendJson(res, 200, { ...picked, config: getEnrichedThemeConfig() });
        return;
      }
      const nextCfg = getEnrichedThemeConfig(
        themeStore.update({
          voice: {
            ...(curCfg?.voice || {}),
            activeSkin: 'custom',
            customSkinDir: '',
            customSkinFilePath: picked.path,
          },
          widgetSlots: {
            ...(curCfg?.widgetSlots || {}),
            'character-skin': 'official-skin-custom',
          },
        }),
      );
      broadcastThemeConfig(nextCfg);
      sendJson(res, 200, { ...picked, filePath: picked.path, config: nextCfg });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/skins/download') {
      if (!verifyAuth(req)) {
        sendJson(res, 403, { ok: false, error: 'Missing or invalid X-Sidecar-Token' });
        return;
      }
      const body = await readJsonBody(req);
      const skinId = String(body?.skinId || '').trim().toLowerCase();
      const skinMeta = ACHIEVEMENT_SKINS[skinId];
      if (!skinMeta || skinId === 'default' || skinId === 'custom') {
        sendJson(res, 400, { ok: false, error: `Invalid skin id: ${skinId}` });
        return;
      }
      const resDl = await assetPackManager.downloadSkinPack(skinId, Boolean(body?.force));
      let nextCfg = getEnrichedThemeConfig();
      if (resDl.ok && body?.activate === true) {
        const curCfg = themeStore.get();
        nextCfg = getEnrichedThemeConfig(
          themeStore.update({
            voice: {
              ...(curCfg?.voice || {}),
              activeSkin: skinId,
            },
          }),
        );
        broadcastThemeConfig(nextCfg);
      }
      sendJson(res, resDl.ok ? 200 : 502, {
        ok: Boolean(resDl.ok),
        skin: resDl.skin,
        skins: assetPackManager.getSkinsStatus(),
        config: nextCfg,
      });
      return;
    }

    if (req.method === 'GET' && pathname === '/api/achievements') {
      const cur = getEnrichedThemeConfig();
      const unlocked = Array.from(ALLOWED_ACHIEVEMENT_IDS);
      sendJson(res, 200, {
        ok: true,
        retired: true,
        catalog: ACHIEVEMENT_CATALOG,
        presets: ACHIEVEMENT_PRESETS,
        wallpapers: ACHIEVEMENT_WALLPAPERS,
        skinsCatalog: ACHIEVEMENT_SKINS,
        secretLines: SECRET_VOICE_LINES,
        unlocked,
        stats: cur?.achievements?.stats || {},
        rewards: collectUnlockedRewards(unlocked),
        skinsStatus: assetPackManager.getSkinsStatus(),
        activeSkin: cur?.voice?.activeSkin || 'default',
        activeTitle: cur?.voice?.activeTitle || '',
        customSkinDir: cur?.voice?.customSkinDir || '',
        customSkinFilePath: cur?.voice?.customSkinFilePath || '',
      });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/achievements/event') {
      if (!verifyAuth(req)) {
        sendJson(res, 403, { ok: false, error: 'Missing or invalid X-Sidecar-Token' });
        return;
      }
      const curCfg = getEnrichedThemeConfig();
      const unlocked = Array.from(ALLOWED_ACHIEVEMENT_IDS);
      sendJson(res, 200, {
        ok: true,
        retired: true,
        newlyUnlocked: [],
        unlocked,
        total: ACHIEVEMENT_CATALOG.length,
        stats: curCfg?.achievements?.stats || {},
        rewards: collectUnlockedRewards(unlocked),
        config: curCfg,
      });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/achievements/equip') {
      if (!verifyAuth(req)) {
        sendJson(res, 403, { ok: false, error: 'Missing or invalid X-Sidecar-Token' });
        return;
      }
      const body = await readJsonBody(req);
      const curCfg = themeStore.get();
      const rewards = collectUnlockedRewards();
      const patch = {};
      const voicePatch = { ...(curCfg?.voice || {}) };
      let touchedVoice = false;

      if (typeof body?.activeSkin === 'string') {
        const skin = body.activeSkin.trim().toLowerCase();
        if (skin !== 'custom' && !ACHIEVEMENT_SKINS[skin]) {
          sendJson(res, 400, { ok: false, error: `无效皮肤 ID: ${skin}` });
          return;
        }
        voicePatch.activeSkin = skin;
        touchedVoice = true;
      }
      if (typeof body?.activeTitle === 'string') {
        const title = body.activeTitle.trim().slice(0, 24);
        voicePatch.activeTitle = title;
        touchedVoice = true;
      }
      if (typeof body?.preset === 'string') {
        const pId = body.preset.trim();
        if (!ALLOWED_PRESETS.has(pId)) {
          sendJson(res, 400, { ok: false, error: `无效主题配色: ${pId}` });
          return;
        }
        patch.preset = pId;
      }
      if (typeof body?.wallpaperMode === 'string') {
        const wm = body.wallpaperMode.trim();
        if (!ALLOWED_WALLPAPER_MODES.has(wm)) {
          sendJson(res, 400, { ok: false, error: `无效壁纸模式: ${wm}` });
          return;
        }
        patch.wallpaper = { ...(curCfg?.wallpaper || {}), mode: wm };
      }

      if (touchedVoice) {
        patch.voice = voicePatch;
      }
      const nextCfg = getEnrichedThemeConfig(themeStore.update(patch));
      broadcastThemeConfig(nextCfg);
      sendJson(res, 200, { ok: true, config: nextCfg, rewards });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/theme/egg/unlock') {
      if (!verifyAuth(req)) {
        sendJson(res, 403, { ok: false, error: 'Missing or invalid X-Sidecar-Token' });
        return;
      }
      const body = await readJsonBody(req);
      const eggId = String(body?.id || '').trim();
      if (!ALLOWED_EASTER_EGG_IDS.has(eggId)) {
        sendJson(res, 400, { ok: false, error: `Invalid easter egg id: ${eggId}` });
        return;
      }
      const curCfg = themeStore.get();
      const curUnlocked = Array.isArray(curCfg?.easterEggs?.unlocked) ? curCfg.easterEggs.unlocked : [];
      const set = new Set(curUnlocked.filter((x) => ALLOWED_EASTER_EGG_IDS.has(x)));
      const newlyUnlocked = !set.has(eggId);
      set.add(eggId);
      const nextUnlocked = Array.from(set);
      const completedAll = Array.from(PUBLIC_EASTER_EGG_IDS).every((id) => set.has(id));
      let next = getEnrichedThemeConfig(curCfg);
      if (newlyUnlocked) {
        next = getEnrichedThemeConfig(
          themeStore.update({
            easterEggs: {
              ...(curCfg?.easterEggs || {}),
              unlocked: nextUnlocked,
            },
          }),
        );
        broadcastThemeConfig(next);
      }
      sendJson(res, 200, {
        ok: true,
        id: eggId,
        newlyUnlocked,
        completedAll,
        unlocked: nextUnlocked,
        total: PUBLIC_EASTER_EGG_IDS.size,
        config: next,
      });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/theme/egg/reset') {
      if (!verifyAuth(req)) {
        sendJson(res, 403, { ok: false, error: 'Missing or invalid X-Sidecar-Token' });
        return;
      }
      const curCfg = themeStore.get();
      const next = getEnrichedThemeConfig(
        themeStore.update({
          easterEggs: {
            ...(curCfg?.easterEggs || {}),
            unlocked: [],
          },
        }),
      );
      broadcastThemeConfig(next);
      sendJson(res, 200, { ok: true, config: next });
      return;
    }

    if (req.method === 'GET' && pathname === '/api/github/status') {
      const refresh = urlObj.searchParams.get('refresh') === '1';
      const status = await githubPulse.getStatus({ forceRefresh: refresh });
      sendJson(res, 200, {
        ...status,
        selfUpdate: selfUpdater.getStatus(),
      });
      return;
    }

    if (req.method === 'GET' && pathname === '/api/system/update-status') {
      const refresh = urlObj.searchParams.get('refresh') === '1';
      const gh = await githubPulse.getStatus({ forceRefresh: refresh });
      sendJson(res, 200, {
        ok: true,
        updater: selfUpdater.getStatus(),
        github: gh,
        config: themeStore.get()?.updater || { autoCheck: true, autoInstall: false },
      });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/system/self-update') {
      if (!verifyAuth(req)) {
        sendJson(res, 403, { ok: false, error: 'Missing or invalid X-Sidecar-Token' });
        return;
      }
      const body = await readJsonBody(req);
      const runOpts = {
        force: body?.force === true,
        targetVersion: typeof body?.targetVersion === 'string' ? body.targetVersion : '',
        trigger: typeof body?.trigger === 'string' ? body.trigger.slice(0, 32) : 'manual',
      };
      if (body?.async === true) {
        const runPromise = selfUpdater.runUpdate(runOpts);
        const curStatus = selfUpdater.getStatus();
        if (curStatus.state === 'error' && curStatus.isGitRepo && !options.allowSelfUpdateInGitRepo) {
          const syncErrRes = await runPromise;
          sendJson(res, 400, syncErrRes);
          return;
        }
        void runPromise.catch(() => {});
        sendJson(res, 202, {
          ok: true,
          accepted: true,
          status: curStatus,
        });
        return;
      }
      const result = await selfUpdater.runUpdate(runOpts);
      sendJson(res, result?.ok ? 200 : 400, result);
      return;
    }

    if (req.method === 'GET' && pathname === '/api/store/registry') {
      const refresh = urlObj.searchParams.get('refresh') === '1';
      const data = await packManager.getCommunityRegistry({ forceRefresh: refresh });
      sendJson(res, 200, {
        ...data,
        officialId: 'official-gemineko',
        activeThemePackId: themeStore.get().activeThemePackId || 'official-gemineko',
        brand: BRAND_META,
      });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/store/install') {
      if (!verifyAuth(req)) {
        sendJson(res, 403, { ok: false, error: 'Missing or invalid X-Sidecar-Token' });
        return;
      }
      const body = await readJsonBody(req);
      let installRes;
      if (typeof body?.shareCode === 'string' && body.shareCode.trim()) {
        const decoded = decodeThemeShareCode(body.shareCode);
        if (!decoded.ok) {
          sendJson(res, 400, decoded);
          return;
        }
        installRes = packManager.installPack(decoded.pack);
        if (installRes?.ok && Array.isArray(decoded.warnings) && decoded.warnings.length > 0) {
          installRes = { ...installRes, warnings: [...decoded.warnings, ...(installRes.warnings || [])] };
        }
      } else if (typeof body?.url === 'string' && body.url.trim()) {
        installRes = await packManager.installFromUrl(body.url);
      } else if (body?.pack && typeof body.pack === 'object') {
        installRes = packManager.installPack(body.pack);
      } else if (typeof body?.packId === 'string' && body.packId.trim()) {
        const found = packManager.getPackById(body.packId);
        installRes = found
          ? (found.id === 'official-gemineko' || found.id === 'official-carbon-obsidian'
              ? { ok: true, pack: found, warnings: [] }
              : packManager.installPack(found))
          : { ok: false, error: `商店目录中未找到主题 ${body.packId}` };
      } else {
        installRes = { ok: false, error: '请提供 shareCode、url、pack 或 packId' };
      }
      if (!installRes?.ok) {
        sendJson(res, 400, installRes || { ok: false, error: '安装主题失败' });
        return;
      }
      let nextCfg = getEnrichedThemeConfig();
      if (body?.activate === true) {
        const pack = installRes.pack;
        const patch = { enabled: true, activeThemePackId: pack.id };
        if (pack.basePreset) patch.preset = pack.basePreset;
        if (pack.themeIntensity) patch.themeIntensity = pack.themeIntensity;
        nextCfg = getEnrichedThemeConfig(themeStore.update(patch));
        broadcastThemeConfig(nextCfg);
      }
      sendJson(res, 200, { ...installRes, config: nextCfg });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/store/activate') {
      if (!verifyAuth(req)) {
        sendJson(res, 403, { ok: false, error: 'Missing or invalid X-Sidecar-Token' });
        return;
      }
      const body = await readJsonBody(req);
      const packId = String(body?.packId || 'official-gemineko').trim().toLowerCase() || 'official-gemineko';
      let nextPatch = { enabled: true, activeThemePackId: 'official-gemineko' };
      if (packId !== 'official-gemineko') {
        const found = packManager.getPackById(packId);
        if (!found) {
          sendJson(res, 404, { ok: false, error: `未找到主题包 ${packId}` });
          return;
        }
        nextPatch.activeThemePackId = found.id;
        if (body?.syncBasePreset !== false) {
          if (found.basePreset) nextPatch.preset = found.basePreset;
          if (found.themeIntensity) nextPatch.themeIntensity = found.themeIntensity;
        }
      } else if (body?.syncBasePreset !== false) {
        nextPatch.preset = 'auto';
        nextPatch.themeIntensity = 'optical-neko';
      }
      const nextCfg = getEnrichedThemeConfig(themeStore.update(nextPatch));
      broadcastThemeConfig(nextCfg);
      sendJson(res, 200, { ok: true, config: nextCfg });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/store/uninstall') {
      if (!verifyAuth(req)) {
        sendJson(res, 403, { ok: false, error: 'Missing or invalid X-Sidecar-Token' });
        return;
      }
      const body = await readJsonBody(req);
      const resUninstall = packManager.uninstallPack(body?.packId);
      if (!resUninstall.ok) {
        sendJson(res, 400, resUninstall);
        return;
      }
      let nextCfg = getEnrichedThemeConfig();
      if (themeStore.get().activeThemePackId === resUninstall.id) {
        nextCfg = getEnrichedThemeConfig(themeStore.update({ activeThemePackId: 'official-gemineko' }));
        broadcastThemeConfig(nextCfg);
      }
      sendJson(res, 200, { ok: true, id: resUninstall.id, config: nextCfg });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/store/export') {
      if (!verifyAuth(req)) {
        sendJson(res, 403, { ok: false, error: 'Missing or invalid X-Sidecar-Token' });
        return;
      }
      const body = await readJsonBody(req);
      const exported = packManager.exportThemePack(getEnrichedThemeConfig(), body || {});
      sendJson(res, exported.ok ? 200 : 400, exported);
      return;
    }

    // ==================== 全槽位开放控件商店（Widget Store）API（保留 /api/widgets/* 兼容并列提供 /api/widget-store/* 别名） ====================
    if (req.method === 'GET' && (pathname === '/api/widgets/registry' || pathname === '/api/widget-store/registry')) {
      const refresh = urlObj.searchParams.get('refresh') === '1';
      const data = await widgetPackManager.getWidgetRegistry({ forceRefresh: refresh });
      sendJson(res, 200, {
        ...data,
        widgetSlots: themeStore.get().widgetSlots || {},
        brand: BRAND_META,
        backendStale: isBackendCodeStale(),
        sidecarPid: process.pid,
      });
      return;
    }

    if (req.method === 'POST' && (pathname === '/api/widgets/install' || pathname === '/api/widget-store/install')) {
      if (!verifyAuth(req)) {
        sendJson(res, 403, { ok: false, error: 'Missing or invalid X-Sidecar-Token' });
        return;
      }
      const body = await readJsonBody(req);
      let installRes;
      if (typeof body?.shareCode === 'string' && body.shareCode.trim()) {
        const decoded = decodeWidgetShareCode(body.shareCode);
        if (!decoded.ok) {
          sendJson(res, 400, decoded);
          return;
        }
        installRes = widgetPackManager.installPack(decoded.pack);
        if (installRes?.ok && Array.isArray(decoded.warnings) && decoded.warnings.length > 0) {
          installRes = { ...installRes, warnings: [...decoded.warnings, ...(installRes.warnings || [])] };
        }
      } else if (typeof body?.url === 'string' && body.url.trim()) {
        installRes = await widgetPackManager.installFromUrl(body.url);
      } else if (body?.pack && typeof body.pack === 'object') {
        installRes = widgetPackManager.installPack(body.pack);
      } else if (typeof body?.packId === 'string' && body.packId.trim()) {
        const found = widgetPackManager.getPackById(body.packId);
        installRes = found
          ? (found.builtin ? { ok: true, pack: found, warnings: [] } : widgetPackManager.installPack(found))
          : { ok: false, error: `控件包目录中未找到 ${body.packId}` };
      } else {
        installRes = { ok: false, error: '请提供 shareCode、url、pack 或 packId' };
      }
      if (!installRes?.ok) {
        sendJson(res, 400, installRes || { ok: false, error: '安装控件包失败' });
        return;
      }
      let nextCfg = getEnrichedThemeConfig();
      if (body?.activate === true && installRes.pack?.slot) {
        const curSlots = { ...(themeStore.get().widgetSlots || {}) };
        curSlots[installRes.pack.slot] = installRes.pack.id;
        nextCfg = getEnrichedThemeConfig(themeStore.update({ widgetSlots: curSlots }));
        broadcastThemeConfig(nextCfg);
      }
      sendJson(res, 200, { ...installRes, config: nextCfg });
      return;
    }

    if (req.method === 'POST' && (pathname === '/api/widgets/activate' || pathname === '/api/widget-store/activate')) {
      if (!verifyAuth(req)) {
        sendJson(res, 403, { ok: false, error: 'Missing or invalid X-Sidecar-Token' });
        return;
      }
      const body = await readJsonBody(req);
      const slot = String(body?.slot || '').trim().toLowerCase();
      const slotMeta = WIDGET_SLOT_MAP.get(slot);
      if (!slotMeta) {
        sendJson(res, 400, { ok: false, error: `未知控件槽位 ${slot || '(空)'}` });
        return;
      }
      const packId = String(body?.packId || slotMeta.defaultPackId).trim().toLowerCase() || slotMeta.defaultPackId;
      if (packId !== 'native') {
        const found = widgetPackManager.getPackById(packId);
        if (!found || found.slot !== slot) {
          sendJson(res, 404, { ok: false, error: `槽位 ${slot} 未找到对应控件包 ${packId}` });
          return;
        }
      }
      const curSlots = { ...(themeStore.get().widgetSlots || {}) };
      curSlots[slot] = packId;
      const nextCfg = getEnrichedThemeConfig(themeStore.update({ widgetSlots: curSlots }));
      broadcastThemeConfig(nextCfg);
      sendJson(res, 200, {
        ok: true,
        slot,
        packId,
        config: nextCfg,
        backendStale: isBackendCodeStale(),
        sidecarPid: process.pid,
      });
      return;
    }

    if (req.method === 'POST' && (pathname === '/api/widgets/uninstall' || pathname === '/api/widget-store/uninstall')) {
      if (!verifyAuth(req)) {
        sendJson(res, 403, { ok: false, error: 'Missing or invalid X-Sidecar-Token' });
        return;
      }
      const body = await readJsonBody(req);
      const resUninstall = widgetPackManager.uninstallPack(body?.packId);
      if (!resUninstall.ok) {
        sendJson(res, 400, resUninstall);
        return;
      }
      let nextCfg = getEnrichedThemeConfig();
      const curSlots = { ...(themeStore.get().widgetSlots || {}) };
      let slotReset = false;
      for (const [slotKey, activeId] of Object.entries(curSlots)) {
        if (activeId === resUninstall.id) {
          curSlots[slotKey] = WIDGET_SLOT_MAP.get(slotKey)?.defaultPackId || 'native';
          slotReset = true;
        }
      }
      if (slotReset) {
        nextCfg = getEnrichedThemeConfig(themeStore.update({ widgetSlots: curSlots }));
        broadcastThemeConfig(nextCfg);
      }
      sendJson(res, 200, { ok: true, id: resUninstall.id, config: nextCfg });
      return;
    }

    if (req.method === 'POST' && (pathname === '/api/widgets/share-code' || pathname === '/api/widget-store/share-code')) {
      if (!verifyAuth(req)) {
        sendJson(res, 403, { ok: false, error: 'Missing or invalid X-Sidecar-Token' });
        return;
      }
      const body = await readJsonBody(req);
      const targetPack = body?.pack && typeof body.pack === 'object'
        ? body.pack
        : (typeof body?.packId === 'string' ? widgetPackManager.getPackById(body.packId) : null);
      if (!targetPack) {
        sendJson(res, 404, { ok: false, error: '未找到要生成口令的控件包' });
        return;
      }
      const encoded = encodeWidgetShareCode(targetPack);
      sendJson(res, encoded.ok ? 200 : 400, encoded);
      return;
    }

    if (req.method === 'POST' && pathname === '/api/open-external') {
      if (!verifyAuth(req)) {
        sendJson(res, 403, { ok: false, error: 'Missing or invalid X-Sidecar-Token' });
        return;
      }
      const body = await readJsonBody(req);
      const openRes = openExternalHttpsUrl(body?.url);
      sendJson(res, openRes.ok ? 200 : 400, openRes);
      return;
    }

    if (req.method === 'GET' && pathname === '/api/theme/event') {
      sendJson(res, 200, {
        ok: true,
        seq: themeEvents.seq,
        latest: themeEvents.latest,
      });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/theme/event') {
      if (!verifyAuth(req)) {
        sendJson(res, 403, { ok: false, error: 'Missing or invalid X-Sidecar-Token' });
        return;
      }
      const body = await readJsonBody(req);
      const evtType = String(body?.type || '').trim();
      if (!evtType) {
        sendJson(res, 400, { ok: false, error: 'Missing event type' });
        return;
      }
      themeEvents.seq += 1;
      themeEvents.latest = {
        seq: themeEvents.seq,
        type: evtType,
        tab: String(body?.tab || '').trim(),
        prompt: typeof body?.prompt === 'string' ? body.prompt.slice(0, 600) : '',
        newChat: body?.newChat !== false,
        eggId: String(body?.eggId || '').trim(),
        role: String(body?.role || 'neon'),
        combo: Number(body?.combo) || 0,
        source: String(body?.source || 'unknown'),
        ts: Date.now(),
      };
      if (evtType === 'open-workshop' && body?.source === 'host') {
        themeEvents.latest.openWorkshop = true;
      }
      if (evtType === 'open-telemetry-archive' && body?.source === 'host') {
        themeEvents.latest.tab = themeEvents.latest.tab || 'telemetry';
      }
      if (body?.source === 'sidecar') {
        broadcastThemeEvent(themeEvents.latest);
      }
      sendJson(res, 200, { ok: true, seq: themeEvents.seq, event: themeEvents.latest });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/wallpaper/pick') {
      if (!verifyAuth(req)) {
        sendJson(res, 403, { ok: false, error: 'Missing or invalid X-Sidecar-Token' });
        return;
      }
      const body = await readJsonBody(req);
      if (typeof body?.filePath === 'string' && body.filePath.trim()) {
        const check = validateWallpaperFilePath(body.filePath);
        sendJson(res, check.ok ? 200 : 400, check.ok ? { ok: true, ...check } : { ok: false, error: check.error });
        return;
      }
      const picked = await openNativeMediaDialog(
        '选择基米窝宿主壁纸（图片或 MP4/WebM 视频）',
        '媒体文件 (*.png;*.jpg;*.jpeg;*.webp;*.gif;*.avif;*.mp4;*.webm)|*.png;*.jpg;*.jpeg;*.webp;*.gif;*.avif;*.mp4;*.webm',
        validateWallpaperFilePath,
      );
      sendJson(res, 200, picked);
      return;
    }

    if (req.method === 'GET' && pathname === '/api/wallpaper/file') {
      handleWallpaperStream(req, res);
      return;
    }

    if (req.method === 'POST' && pathname === '/api/watermark/pick') {
      if (!verifyAuth(req)) {
        sendJson(res, 403, { ok: false, error: 'Missing or invalid X-Sidecar-Token' });
        return;
      }
      const picked = await openNativeMediaDialog(
        '选择角落透明二次元立绘水印（PNG/WebP/GIF）',
        '透明立绘图片 (*.png;*.webp;*.gif;*.avif;*.jpg)|*.png;*.webp;*.gif;*.avif;*.jpg',
        validateWatermarkImagePath,
      );
      sendJson(res, 200, picked);
      return;
    }

    if (req.method === 'GET' && pathname === '/api/watermark/file') {
      handleWatermarkImageStream(res);
      return;
    }

    if (req.method === 'GET' && pathname === '/api/memes/list') {
      sendJson(res, 200, loadMemeCatalog());
      return;
    }

    if (req.method === 'GET' && pathname.startsWith('/api/memes/file/')) {
      handleMemeFileStream(pathname.slice('/api/memes/file/'.length), res);
      return;
    }

    if (req.method === 'GET' && pathname === '/startup-preview') {
      try {
        const previewData = await compileFreshStartupPreviewData(REPO_ROOT);
        const curCfg = getEnrichedThemeConfig();
        const reqStyle = String(urlObj.searchParams.get('style') || curCfg?.startup?.style || 'starlight-sketch');
        const reqRole = String(urlObj.searchParams.get('role') || curCfg?.voice?.lastRole || 'neon');
        const html = buildStartupPreviewHtml({
          origin,
          startupSnippet: previewData.startupSnippet,
          astroSvg: previewData.astroSvg,
          initialStyle: reqStyle,
          initialRole: reqRole,
          customVideoPath: curCfg?.startup?.customVideoPath || '',
        });
        res.writeHead(200, {
          ...CORS_HEADERS,
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'no-store',
        });
        res.end(html);
      } catch (err) {
        res.writeHead(500, { ...CORS_HEADERS, 'Content-Type': 'text/plain; charset=utf-8' });
        res.end(`Startup preview build failed: ${err?.message || String(err)}`);
      }
      return;
    }

    if (req.method === 'POST' && pathname === '/api/dev/restart-sidecar') {
      if (!verifyAuth(req)) {
        sendJson(res, 403, { ok: false, error: 'Missing or invalid X-Sidecar-Token' });
        return;
      }
      const body = await readJsonBody(req);
      const reason = String(body?.reason || 'workshop-upgrade').trim().slice(0, 64) || 'workshop-upgrade';
      const st = scheduleSidecarRestart(reason);
      sendJson(res, 200, {
        ok: true,
        restarting: true,
        alreadyScheduled: Boolean(st.alreadyScheduled),
        hasRestartHandler: Boolean(st.hasRestartHandler),
        previousPid: process.pid,
        reason,
      });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/dev/shutdown') {
      if (!verifyAuth(req)) {
        sendJson(res, 403, { ok: false, error: 'Missing or invalid X-Sidecar-Token' });
        return;
      }
      const body = await readJsonBody(req);
      const reason = String(body?.reason || 'lifecycle-shutdown').trim().slice(0, 64) || 'lifecycle-shutdown';
      const handler = typeof options.onShutdownRequested === 'function' ? options.onShutdownRequested : null;
      sendJson(res, 200, {
        ok: true,
        shuttingDown: true,
        hasShutdownHandler: Boolean(handler),
        pid: process.pid,
        reason,
      });
      if (handler) {
        const t = setTimeout(() => {
          try {
            handler(reason);
          } catch {}
        }, 80);
        t.unref?.();
      }
      return;
    }

    if (req.method === 'POST' && pathname === '/api/dev/reload-host') {
      if (!verifyAuth(req)) {
        sendJson(res, 403, { ok: false, error: 'Missing or invalid X-Sidecar-Token' });
        return;
      }
      try {
        const body = await readJsonBody(req);
        const wantAutoRestart = body?.restartSidecarIfStale !== false;
        const forceRestart = body?.forceRestartSidecar === true;
        const stale = isBackendCodeStale();
        if ((forceRestart || (wantAutoRestart && stale)) && typeof options.onRestartRequested === 'function') {
          const reason = forceRestart ? 'force-restart' : 'stale-backend-code';
          scheduleSidecarRestart(reason);
          sendJson(res, 200, {
            ok: true,
            reloaded: true,
            restartedSidecar: true,
            backendStale: stale,
            previousPid: process.pid,
            transport: 'sidecar-restart',
            message: '检测到后端源码更新，已自动优雅重启 Sidecar 拉起新版并同步刷新主窗口',
          });
          return;
        }
        const activeToken = validTokens[0] || generatedToken;
        const transport = sseClients.size > 0 ? 'native-asar' : 'cdp';
        const freshScript = await compileFreshHostBootstrap(REPO_ROOT, {
          origin,
          logoDataUri,
          sideToken: activeToken,
          themeConfig: getEnrichedThemeConfig(),
          transport,
        });
        hotReloadVersion = Date.now();
        const freshUrl = `${origin}/api/host-bootstrap.js?token=${encodeURIComponent(activeToken)}&fresh=1&v=${hotReloadVersion}`;
        if (sseClients.size > 0) {
          broadcastSse('host-reload', { ts: hotReloadVersion, url: freshUrl });
          sendJson(res, 200, {
            ok: true,
            reloaded: true,
            restartedSidecar: false,
            backendStale: stale,
            transport: 'native-asar',
            clients: sseClients.size,
            version: hotReloadVersion,
            bytes: Buffer.byteLength(freshScript, 'utf8'),
          });
          return;
        }
        if (cdpInjector && typeof cdpInjector.reloadOverlay === 'function') {
          const cdpRes = await cdpInjector.reloadOverlay(freshScript);
          sendJson(res, 200, {
            ...cdpRes,
            restartedSidecar: false,
            backendStale: stale,
            transport: 'cdp',
            version: hotReloadVersion,
            bytes: Buffer.byteLength(freshScript, 'utf8'),
          });
          return;
        }
        sendJson(res, 200, {
          ok: true,
          reloaded: false,
          restartedSidecar: false,
          backendStale: stale,
          transport: 'cached',
          version: hotReloadVersion,
          bytes: Buffer.byteLength(freshScript, 'utf8'),
          message: '最新主窗口脚本已编译就绪，当前未检测到在线主窗口客户端',
        });
      } catch (err) {
        sendJson(res, 500, { ok: false, reloaded: false, error: err?.message || String(err) });
      }
      return;
    }

    if (req.method === 'GET' && pathname === '/api/host-bootstrap.js') {
      if (!verifyAuth(req, urlObj)) {
        sendJson(res, 403, { ok: false, error: 'Missing or invalid sidecar token' });
        return;
      }
      if (!hostOverlayEnabled) {
        res.writeHead(200, { ...CORS_HEADERS, 'Content-Type': 'application/javascript; charset=utf-8', 'Cache-Control': 'no-store' });
        res.end('if (window.__GEMINEKO_CDP_UNMOUNT__) { try { window.__GEMINEKO_CDP_UNMOUNT__(); } catch {} }');
        return;
      }
      const bootstrapOpts = {
        sideToken: validTokens[0] || generatedToken,
        themeConfig: getEnrichedThemeConfig(),
        transport: 'native-asar',
      };
      let bodyBuf = null;
      if (urlObj.searchParams.get('fresh') === '1' || hotReloadVersion > 0) {
        try {
          const freshScript = await compileFreshHostBootstrap(REPO_ROOT, { origin, logoDataUri, ...bootstrapOpts });
          bodyBuf = Buffer.from(freshScript, 'utf8');
        } catch {
          bodyBuf = getCachedHostBootstrapBuffer(bootstrapOpts);
        }
      } else {
        bodyBuf = getCachedHostBootstrapBuffer(bootstrapOpts);
      }
      res.writeHead(200, {
        ...CORS_HEADERS,
        'Content-Type': 'application/javascript; charset=utf-8',
        'Content-Length': bodyBuf.length,
        'Cache-Control': 'no-store',
      });
      res.end(bodyBuf);
      return;
    }

    if (req.method === 'GET' && pathname === '/api/host-events') {
      if (!verifyAuth(req, urlObj)) {
        sendJson(res, 403, { ok: false, error: 'Missing or invalid sidecar token' });
        return;
      }
      const sseRole = String(urlObj.searchParams.get('role') || 'host').trim();
      const targetSet = sseRole === 'sidecar' ? sidecarVoiceSseClients : sseClients;
      const maxClients = sseRole === 'sidecar' ? MAX_SIDECAR_SSE_CLIENTS : MAX_HOST_SSE_CLIENTS;
      evictExcessSseClients(targetSet, maxClients);
      res.writeHead(200, {
        ...CORS_HEADERS,
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-store, no-transform',
        Connection: 'keep-alive',
        'X-Accel-Buffering': 'no',
      });
      targetSet.add(res);
      res.write(`event: hello\ndata: ${JSON.stringify({ ok: true, origin, seq: themeEvents.seq, role: sseRole })}\n\n`);
      if (sseRole === 'sidecar') {
        const updSt = selfUpdater.getStatus();
        const isActive = isSelfUpdateActiveState(updSt?.state);
        const stateAt = Number(updSt?.lastStateAt || updSt?.lastUpdatedAt || updSt?.lastCheckedAt) || 0;
        const isRecentTerminal = Boolean(
          updSt &&
          (updSt.state === 'done' || updSt.state === 'error') &&
          stateAt > 0 &&
          Date.now() - stateAt <= 60_000,
        );
        if (isActive || isRecentTerminal) {
          res.write(`event: self-update-progress\ndata: ${JSON.stringify(updSt)}\n\n`);
        }
      }
      const cleanupClient = () => targetSet.delete(res);
      req.on('close', cleanupClient);
      res.on('close', cleanupClient);
      res.on('error', cleanupClient);
      return;
    }

    if (req.method === 'GET' && pathname === '/api/host-asar/status') {
      sendJson(res, 200, {
        ...getHostAsarStatus(options.hostAsarOpts),
        nativeClientCount: sseClients.size,
        sidecarClientCount: sidecarVoiceSseClients.size,
        nativeConnected: sseClients.size > 0,
        nativePatchAutoHealed,
      });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/host-asar/apply') {
      if (!verifyAuth(req)) {
        sendJson(res, 403, { ok: false, error: 'Missing or invalid X-Sidecar-Token' });
        return;
      }
      try {
        sendJson(res, 200, applyHostAsarPatch({ ...(options.hostAsarOpts || {}), allowKillRunning: false }));
      } catch (err) {
        sendJson(res, 500, { ok: false, error: err?.message || String(err) });
      }
      return;
    }

    if (req.method === 'POST' && pathname === '/api/host-asar/restore') {
      if (!verifyAuth(req)) {
        sendJson(res, 403, { ok: false, error: 'Missing or invalid X-Sidecar-Token' });
        return;
      }
      try {
        sendJson(res, 200, restoreHostAsarPatch({ ...(options.hostAsarOpts || {}), allowKillRunning: false }));
      } catch (err) {
        sendJson(res, 500, { ok: false, error: err?.message || String(err) });
      }
      return;
    }

    if (req.method === 'GET' && pathname === '/api/cdp/status') {
      sendJson(res, 200, {
        ok: true,
        cdp: buildHostStatusSummary(),
      });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/cdp/toggle') {
      if (!verifyAuth(req)) {
        sendJson(res, 403, { ok: false, error: 'Missing or invalid X-Sidecar-Token' });
        return;
      }
      const body = await readJsonBody(req);
      const nextEnabled = typeof body.enabled === 'boolean' ? body.enabled : !hostOverlayEnabled;
      hostOverlayEnabled = nextEnabled;
      if (cdpInjector) {
        await cdpInjector.setEnabled(nextEnabled);
      }
      broadcastSse('host-toggle', { enabled: nextEnabled });
      sendJson(res, 200, { ok: true, cdp: buildHostStatusSummary() });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/startup/pick-video') {
      if (!verifyAuth(req)) {
        sendJson(res, 403, { ok: false, error: 'Missing or invalid X-Sidecar-Token' });
        return;
      }
      const picked = await openNativeMediaDialog(
        '选择自定义开机动画视频（MP4/WebM/MOV）',
        '视频文件 (*.mp4;*.webm;*.mov;*.m4v)|*.mp4;*.webm;*.mov;*.m4v',
        validateStartupVideoPath,
      );
      sendJson(res, 200, picked);
      return;
    }

    if (req.method === 'GET' && pathname === '/api/startup/video') {
      handleStartupVideoStream(req, res);
      return;
    }

    if (req.method === 'POST' && pathname === '/api/startup/replay') {
      if (!verifyAuth(req)) {
        sendJson(res, 403, { ok: false, error: 'Missing or invalid X-Sidecar-Token' });
        return;
      }
      const body = await readJsonBody(req);
      const rawStyle = String(body?.style || '').trim();
      const style = ['twin-goddess', 'role-awakening', 'rhine-terminal'].includes(rawStyle)
        ? 'starlight-sketch'
        : (['starlight-sketch', 'custom-video'].includes(rawStyle) ? rawStyle : undefined);
      const role = ['neon', 'hydrogen', 'helium', 'carbon', 'claude', 'gpt'].includes(body?.role) ? body.role : undefined;
      const replayPayload = { manual: true, ...(style ? { style } : {}), ...(role ? { role } : {}), ts: Date.now() };
      if (sseClients.size > 0) {
        broadcastSse('startup-replay', replayPayload);
        sendJson(res, 200, { ok: true, replayed: true, transport: 'native-asar' });
        return;
      }
      if (!cdpInjector) {
        sendJson(res, 200, { ok: false, replayed: false, error: '主窗口尚未附着（CDP 与原生引导均未连接）' });
        return;
      }
      try {
        const result = await cdpInjector.replayStartup({ style, role });
        sendJson(res, 200, result);
      } catch (err) {
        sendJson(res, 500, { ok: false, replayed: false, error: err?.message || String(err) });
      }
      return;
    }

    if (req.method === 'GET' && pathname === '/api/startup-asar/status') {
      sendJson(res, 200, getStartupAsarStatus(options.startupAsarOpts));
      return;
    }

    if (req.method === 'POST' && pathname === '/api/startup-asar/apply') {
      if (!verifyAuth(req)) {
        sendJson(res, 403, { ok: false, error: 'Missing or invalid X-Sidecar-Token' });
        return;
      }
      try {
        sendJson(res, 200, applyStartupAsarPatch({ ...(options.startupAsarOpts || {}), allowKillRunning: false }));
      } catch (err) {
        sendJson(res, 500, { ok: false, error: err?.message || String(err) });
      }
      return;
    }

    if (req.method === 'POST' && pathname === '/api/startup-asar/restore') {
      if (!verifyAuth(req)) {
        sendJson(res, 403, { ok: false, error: 'Missing or invalid X-Sidecar-Token' });
        return;
      }
      try {
        sendJson(res, 200, restoreStartupAsarPatch({ ...(options.startupAsarOpts || {}), allowKillRunning: false }));
      } catch (err) {
        sendJson(res, 500, { ok: false, error: err?.message || String(err) });
      }
      return;
    }

    if (req.method === 'GET' && pathname === '/api/native-patch/status') {
      sendJson(res, 200, getNativePatchStatus(nativePatchOpts));
      return;
    }

    if (req.method === 'POST' && pathname === '/api/native-patch/apply') {
      if (!verifyAuth(req)) {
        sendJson(res, 403, { ok: false, error: 'Missing or invalid X-Sidecar-Token' });
        return;
      }
      try {
        sendJson(res, 200, applyNativePatch(nativePatchOpts));
      } catch (err) {
        sendJson(res, 500, { ok: false, error: err?.message || String(err) });
      }
      return;
    }

    if (req.method === 'POST' && pathname === '/api/native-patch/restore') {
      if (!verifyAuth(req)) {
        sendJson(res, 403, { ok: false, error: 'Missing or invalid X-Sidecar-Token' });
        return;
      }
      try {
        sendJson(res, 200, restoreNativePatch(nativePatchOpts));
      } catch (err) {
        sendJson(res, 500, { ok: false, error: err?.message || String(err) });
      }
      return;
    }

    if (pathname.startsWith('/api/mobile-connect/')) {
      if (!verifyAuth(req)) {
        sendJson(res, 403, { ok: false, error: 'Missing or invalid X-Sidecar-Token' });
        return;
      }
      try {
        if (req.method === 'GET' && pathname === '/api/mobile-connect/status') {
          sendJson(res, 200, await mobileConnectManager.getStatus());
          return;
        }
        if (req.method === 'POST' && pathname === '/api/mobile-connect/bridge/config') {
          const body = await readJsonBody(req);
          sendJson(res, 200, await mobileConnectManager.updateBridgeConfig(body));
          return;
        }
        if (req.method === 'POST' && pathname === '/api/mobile-connect/relay/config') {
          const body = await readJsonBody(req);
          sendJson(res, 200, await mobileConnectManager.updateRelayConfig(body));
          return;
        }
        if (req.method === 'POST' && pathname === '/api/mobile-connect/relay/keygen') {
          const body = await readJsonBody(req);
          const relay = await mobileConnectManager.generateRelayKeypair({ force: body?.force === true });
          sendJson(res, 200, { ok: true, relay });
          return;
        }
        if (req.method === 'POST' && pathname === '/api/mobile-connect/relay/fingerprint') {
          const body = await readJsonBody(req);
          sendJson(res, 200, await mobileConnectManager.probeHostFingerprint(body?.host, body?.port));
          return;
        }
        if (req.method === 'POST' && pathname === '/api/mobile-connect/relay/action') {
          const body = await readJsonBody(req);
          const act = String(body?.action || '').trim();
          if (act === 'connect') mobileConnectManager.connectRelay();
          else if (act === 'disconnect') mobileConnectManager.disconnectRelay();
          else if (act === 'reconnect') mobileConnectManager.reconnectRelay();
          else {
            sendJson(res, 400, { ok: false, error: 'Invalid relay action' });
            return;
          }
          sendJson(res, 200, await mobileConnectManager.getStatus());
          return;
        }
        if (req.method === 'POST' && pathname === '/api/mobile-connect/daemon') {
          const body = await readJsonBody(req);
          const act = String(body?.action || '').trim();
          if (act === 'install') sendJson(res, 200, await mobileConnectManager.installDaemon());
          else if (act === 'uninstall') sendJson(res, 200, await mobileConnectManager.uninstallDaemon());
          else if (act === 'start') sendJson(res, 200, await mobileConnectManager.startDaemon());
          else if (act === 'stop') sendJson(res, 200, await mobileConnectManager.stopDaemon());
          else sendJson(res, 400, { ok: false, error: 'Invalid daemon action' });
          return;
        }
        if (req.method === 'POST' && pathname === '/api/mobile-connect/pair/start') {
          const out = await mobileConnectManager.proxyLocalMobileRequest('POST', '/api/mobile/pair/start', {});
          sendJson(res, out.status, out.json);
          return;
        }
        if (req.method === 'POST' && pathname === '/api/mobile-connect/devices/revoke') {
          const body = await readJsonBody(req);
          const out = await mobileConnectManager.proxyLocalMobileRequest('POST', '/api/mobile/pair/revoke', body);
          sendJson(res, out.status, out.json);
          return;
        }
        if (req.method === 'POST' && pathname === '/api/mobile-connect/devices/role') {
          const body = await readJsonBody(req);
          const deviceId = String(body?.deviceId || '').trim();
          const role = body?.role === 'admin' || body?.role === 'member' ? body.role : '';
          if (!deviceId || !role) {
            sendJson(res, 400, { ok: false, error: 'Missing deviceId or role' });
            return;
          }
          const out = await mobileConnectManager.proxyLocalMobileRequest(
            'POST',
            `/api/mobile/devices/${encodeURIComponent(deviceId)}/role`,
            { role },
          );
          sendJson(res, out.status, out.json);
          return;
        }
      } catch (err) {
        const status = Number(err?.statusCode) || 500;
        sendJson(res, status, { ok: false, error: err?.message || String(err) });
        return;
      }
      sendJson(res, 404, { ok: false, error: 'Unknown mobile-connect endpoint' });
      return;
    }

    if (req.method === 'GET' && pathname === '/api/swarm') {
      if (urlObj.searchParams.get('demo') === '1') {
        sendJson(res, 200, buildDemoSwarmSnapshot());
        return;
      }
      const conv = String(urlObj.searchParams.get('conversationId') || '').trim();
      const reqEtag = String(urlObj.searchParams.get('etag') || '').trim();
      const snap = readReadOnlySwarmSnapshot(conv, options.appDataDirs);
      if (reqEtag && snap.etag && reqEtag === snap.etag) {
        sendJson(res, 200, {
          conversationId: snap.conversationId,
          swarm: snap.swarm,
          member: snap.member,
          unchanged: true,
          etag: snap.etag,
        });
        return;
      }
      sendJson(res, 200, snap);
      return;
    }

    if (req.method === 'GET' && (pathname === '/' || pathname === '/index.html')) {
      const nativeIndex = path.join(swarmPaths.swarmBoardDir, 'index.html');
      const tok = hostEnvToken || generatedToken;
      if (fs.existsSync(nativeIndex)) {
        let html = fs.readFileSync(nativeIndex, 'utf8');
        html = html.replace(/<!-- GEMINEKO_HIVE_START -->[\s\S]*?<!-- GEMINEKO_HIVE_END -->/g, '');
        // 移除 Google Fonts 外部阻塞链接，避免离线或弱网环境下卡住 Sidecar iframe load 事件
        html = html.replace(/<link[^>]+fonts\.googleapis\.com[^>]*>/gi, '');
        html = html.replace(/<link[^>]+fonts\.gstatic\.com[^>]*>/gi, '');
        const injectBoot = `<script>window.__GEMINEKO_SIDECAR_MODE__=true;window.__SIDECAR_TOKEN__=${JSON.stringify(tok)};</script><script src="/gemineko-hive.js"></script>`;
        html = html.includes('</body>') ? html.replace('</body>', `${injectBoot}\n</body>`) : html + injectBoot;
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
        res.end(html);
        return;
      }
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(renderStandaloneFallbackHtml(tok));
      return;
    }

    if (req.method === 'GET' && NATIVE_STATIC_TYPES[pathname]) {
      const [fileName, contentType] = NATIVE_STATIC_TYPES[pathname];
      const filePath = path.join(swarmPaths.swarmBoardDir, fileName);
      if (fs.existsSync(filePath)) {
        res.writeHead(200, { 'Content-Type': contentType, 'Cache-Control': 'no-store' });
        res.end(fs.readFileSync(filePath));
        return;
      }
    }

    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not Found');
  }

  const server = createServer((req, res) => {
    void dispatch(req, res).catch((err) => {
      if (!res.headersSent) {
        if (err?.statusCode === 413 || err?.code === 'PAYLOAD_TOO_LARGE') {
          res.writeHead(413, {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'no-store',
            Connection: 'close',
          });
          res.end(JSON.stringify({ ok: false, error: 'Payload Too Large' }));
          const t = setTimeout(() => {
            try { req.destroy(); } catch {}
          }, 500);
          t.unref?.();
          return;
        }
        sendJson(res, 500, { ok: false, error: err?.message || String(err) });
      }
    });
  });

  server.on('upgrade', (req, socket, head) => {
    try {
      socket.on('error', () => {});
      const urlObj = new URL(req.url || '/', 'http://127.0.0.1');
      if (urlObj.pathname !== '/api/mobile/acp/tunnel') {
        socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\nForbidden', () => {
          try { socket.destroy(); } catch {}
        });
        const t = setTimeout(() => {
          try { if (!socket.destroyed) socket.destroy(); } catch {}
        }, 200);
        t.unref?.();
        return;
      }
      mobileBridge.handleUpgrade(req, socket, head, urlObj);
    } catch {
      try {
        socket.end('HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\nBad Request', () => {
          try { socket.destroy(); } catch {}
        });
      } catch {
        try { socket.destroy(); } catch {}
      }
    }
  });

  await new Promise((resolveListen, rejectListen) => {
    const onInitialError = (err) => {
      if (err?.code === 'EADDRINUSE' && listenPort !== 0) {
        server.once('error', rejectListen);
        server.listen(0, bindHost, () => {
          server.off('error', rejectListen);
          resolveListen();
        });
        return;
      }
      rejectListen(err);
    };
    server.once('error', onInitialError);
    server.listen(listenPort, bindHost, () => {
      server.off('error', onInitialError);
      resolveListen();
    });
  });

  const addr = server.address();
  actualPort = typeof addr === 'object' && addr ? addr.port : listenPort;
  const origin = `http://127.0.0.1:${actualPort}`;

  const isProcessAlive = (pid) => {
    const n = Number(pid);
    if (!Number.isInteger(n) || n <= 0) return false;
    try {
      process.kill(n, 0);
      return true;
    } catch (err) {
      return err && err.code === 'EPERM';
    }
  };

  const cleanupStaleRuntimeEndpoint = () => {
    try {
      if (!runtimeEndpointPath || !fs.existsSync(runtimeEndpointPath)) return false;
      const cur = JSON.parse(fs.readFileSync(runtimeEndpointPath, 'utf8'));
      const ownerPid = Number(cur?.pid);
      if (ownerPid > 0 && ownerPid !== process.pid && !isProcessAlive(ownerPid)) {
        fs.unlinkSync(runtimeEndpointPath);
        return true;
      }
    } catch {
      /* 忽略损坏或无权限的旧名片清理异常 */
    }
    return false;
  };

  const writeRuntimeEndpoint = () => {
    cleanupStaleRuntimeEndpoint();
    try {
      const dir = path.dirname(runtimeEndpointPath);
      fs.mkdirSync(dir, { recursive: true });
      const tmp = `${runtimeEndpointPath}.tmp.${process.pid}`;
      const payload = {
        origin,
        port: actualPort,
        token: validTokens[0] || generatedToken,
        pid: process.pid,
        version: BRAND_META.version,
        updatedAt: Date.now(),
      };
      fs.writeFileSync(tmp, JSON.stringify(payload, null, 2), 'utf8');
      fs.renameSync(tmp, runtimeEndpointPath);
    } catch {
      /* 忽略名片写入异常，不影响 Sidecar 主循环 */
    }
  };
  let cachedHostBootstrap = { key: '', buf: null };
  function getCachedHostBootstrapBuffer(bootstrapOpts) {
    const key = `${origin}|${hotReloadVersion}|${JSON.stringify(bootstrapOpts?.themeConfig || {})}`;
    if (cachedHostBootstrap.key === key && cachedHostBootstrap.buf) {
      return cachedHostBootstrap.buf;
    }
    const script = buildCdpOverlayScript(origin, logoDataUri, bootstrapOpts);
    const buf = Buffer.from(script, 'utf8');
    cachedHostBootstrap = { key, buf };
    return buf;
  }

  function buildColdThemeCachePayload(cfg) {
    if (!cfg || typeof cfg !== 'object' || cfg.enabled === false) {
      return { version: BRAND_META.version, enabled: false, updatedAt: Date.now() };
    }
    const pack = cfg.activeThemePack && typeof cfg.activeThemePack === 'object' ? cfg.activeThemePack : null;
    const rawPreset = String(cfg.preset || 'auto').trim();
    const isAuto = rawPreset === 'auto' && !pack;
    const presetKey = isAuto
      ? 'nebula-day'
      : (THEME_PRESETS[rawPreset]
        ? rawPreset
        : (pack?.basePreset && THEME_PRESETS[pack.basePreset] ? pack.basePreset : 'nebula-day'));
    const presetObj = THEME_PRESETS[presetKey] || THEME_PRESETS['nebula-day'];
    const darkPresetObj = THEME_PRESETS['starry-nest'] || presetObj;
    const accentRole = cfg.accentMode && ROLE_PALETTES[cfg.accentMode] ? cfg.accentMode : 'neon';
    const pal = ROLE_PALETTES[accentRole] || ROLE_PALETTES.neon;

    const formatVars = (varsObj) =>
      Object.entries(varsObj || {})
        .filter(([k, v]) => typeof k === 'string' && k.startsWith('--') && typeof v === 'string' && v.trim())
        .map(([k, v]) => `  ${k}: ${v} !important;`)
        .join('\n');

    const roleVarsBlock = [
      `  --gk-role-primary: ${pal.primary};`,
      `  --gk-role-accent2: ${pal.accent2};`,
      `  --gk-role-accent3: ${pal.accent3};`,
      `  --gk-role-glow: ${pal.glow};`,
      `  --gk-role-gradient: ${pal.gradient};`,
      ...(cfg.accentMode === 'off' ? [] : [`  --primary: ${pal.primary} !important;`]),
    ].join('\n');

    let earlyCss = '';
    let bgColor = '';
    const htmlAttrs = {
      'data-gk-radius': String(cfg.cornerRadius || 'soft'),
      'data-gk-accent-on': cfg.accentMode === 'off' ? '0' : '1',
      ...(pack?.id ? { 'data-gk-pack': String(pack.id) } : {}),
    };

    if (isAuto) {
      earlyCss = [
        `:root {\n  color-scheme: light !important;\n${formatVars(presetObj.vars)}\n${roleVarsBlock}\n}`,
        `@media (prefers-color-scheme: dark) {\n  :root {\n    color-scheme: dark !important;\n${formatVars(darkPresetObj.vars)}\n  }\n}`,
        `html, body { background-color: var(--body-background, var(--background)) !important; color: var(--foreground) !important; }`,
      ].join('\n');
    } else {
      const scheme = pack?.scheme === 'dark' || pack?.scheme === 'light' ? pack.scheme : presetObj.scheme;
      const mergedVars = { ...(presetObj.vars || {}), ...(pack?.tokens || {}) };
      bgColor = String(mergedVars['--body-background'] || mergedVars['--background'] || (scheme === 'dark' ? '#0B0E1C' : '#EBF0FC')).trim();
      if (!/^#[0-9a-fA-F]{6}$/.test(bgColor)) {
        bgColor = scheme === 'dark' ? '#0B0E1C' : '#EBF0FC';
      }
      htmlAttrs['data-gk-theme'] = presetKey;
      htmlAttrs['data-gk-scheme'] = scheme;
      earlyCss = [
        `:root {\n  color-scheme: ${scheme} !important;\n${formatVars(mergedVars)}\n${roleVarsBlock}\n}`,
        `html, body { background-color: ${bgColor} !important; color: var(--foreground) !important; }`,
      ].join('\n');
    }

    const extraPackCss = [];
    if (pack?.controls && typeof pack.controls === 'object') {
      try {
        const compiled = compileControlsToCss(pack.id || 'custom', pack.controls);
        if (compiled) extraPackCss.push(compiled);
      } catch {}
    }
    if (typeof pack?.customCss === 'string' && pack.customCss.trim()) {
      extraPackCss.push(pack.customCss.trim());
    }
    const surfaceRules = [
      'aside.bg-sidebar, div.h-full.bg-sidebar, [data-testid="sidebar"] { background-color: var(--sidebar) !important; }',
      '.surface-composer-card, .surface-composer { background-color: var(--gk-composer-bg, var(--card)) !important; border-color: var(--card-border, var(--border)) !important; }',
    ].join('\n');
    const css = [earlyCss, surfaceRules, ...extraPackCss].filter(Boolean).join('\n');

    return {
      version: BRAND_META.version,
      enabled: true,
      preset: rawPreset,
      bgColor,
      htmlAttrs,
      earlyCss,
      css,
      updatedAt: Date.now(),
    };
  }

  writeColdStartupCache = (overrideCfg = null) => {
    try {
      const dir = path.dirname(runtimeEndpointPath);
      fs.mkdirSync(dir, { recursive: true });
      const cfg = overrideCfg && typeof overrideCfg === 'object' ? overrideCfg : getEnrichedThemeConfig();
      const startupRenderer = String(
        cfg?.activeWidgetPacks?.['startup-stage']?.renderer ||
        (cfg?.widgetSlots?.['startup-stage'] === 'native' ? 'native' : '') ||
        'starlight-sketch',
      ).trim().toLowerCase();
      const canAutoPlay = Boolean(
        cfg?.enabled !== false &&
        cfg?.focusMode !== true &&
        cfg?.motionLevel !== 'off' &&
        cfg?.startup?.enabled !== false &&
        startupRenderer !== 'native',
      );
      const cacheScriptPath = path.join(dir, 'cold-startup-cache.js');
      const cacheMetaPath = path.join(dir, 'cold-startup-meta.json');
      const cacheThemePath = path.join(dir, 'cold-theme-cache.json');
      const meta = {
        version: BRAND_META.version,
        canAutoPlay,
        pluginRoot: REPO_ROOT,
        spritesDir: path.join(REPO_ROOT, 'assets', 'sprites'),
        audioDir: path.join(REPO_ROOT, 'assets', 'audio'),
        customVideoPath: String(cfg?.startup?.customVideoPath || '').trim(),
        preset: String(cfg?.preset || 'auto'),
        style: String(cfg?.startup?.style || 'starlight-sketch'),
        updatedAt: Date.now(),
      };
      const scriptContent = buildColdStartupCacheScript({ themeConfig: cfg });
      const themeCachePayload = buildColdThemeCachePayload(cfg);
      const tmpScript = `${cacheScriptPath}.tmp.${process.pid}`;
      const tmpMeta = `${cacheMetaPath}.tmp.${process.pid}`;
      const tmpTheme = `${cacheThemePath}.tmp.${process.pid}`;
      fs.writeFileSync(tmpScript, scriptContent, 'utf8');
      fs.renameSync(tmpScript, cacheScriptPath);
      fs.writeFileSync(tmpMeta, JSON.stringify(meta, null, 2), 'utf8');
      fs.renameSync(tmpMeta, cacheMetaPath);
      fs.writeFileSync(tmpTheme, JSON.stringify(themeCachePayload), 'utf8');
      fs.renameSync(tmpTheme, cacheThemePath);
    } catch {
      /* 忽略冷启动缓存写入异常，不影响 Sidecar 主循环 */
    }
  };
  writeRuntimeEndpoint();
  const isProdAutoBoot = options.port === undefined && !process.env.NODE_TEST_CONTEXT;
  if (isProdAutoBoot) {
    setImmediate(() => {
      try {
        // 先预热 /api/host-bootstrap.js 内存缓冲，让主进程 fs.watch 拉取即时命中，再异步落盘冷启缓存与自愈补丁
        getCachedHostBootstrapBuffer({
          sideToken: validTokens[0] || generatedToken,
          themeConfig: getEnrichedThemeConfig(),
          transport: 'native-asar',
        });
      } catch {}
      writeColdStartupCache();
      if (options.autoHealNativePatch === undefined) {
        runNativePatchAutoHeal();
      }
    });
  } else {
    writeColdStartupCache();
    if (options.autoHealNativePatch === undefined) {
      runNativePatchAutoHeal();
    }
  }

  // 运行期轻量低频守护：Antigravity 在 Sidecar 常驻期间热更新内置插件目录后，自动补回原生换肤
  const nativePatchWatchIntervalMs = Number.isFinite(Number(options.nativePatchWatchIntervalMs))
    ? Math.max(0, Number(options.nativePatchWatchIntervalMs))
    : 60_000;
  let nativePatchWatchTimer = null;
  if (options.autoHealNativePatch !== false && nativePatchWatchIntervalMs > 0) {
    nativePatchWatchTimer = setInterval(runNativePatchAutoHeal, nativePatchWatchIntervalMs);
    nativePatchWatchTimer.unref?.();
  }

  if (shouldEnableCdpInjector(options)) {
    cdpInjector = new CdpHostInjector({
      serverBaseUrl: origin,
      logoDataUri,
      debugPort: options.cdpPort,
      sideToken: validTokens[0] || generatedToken,
      runtimeEndpointPath,
      getThemeConfig: () => getEnrichedThemeConfig(),
    });
    cdpInjector.start();
  }

  const inject = async ({ method = 'GET', url = '/', headers = {}, body = '' } = {}) => {
    const upperMethod = String(method || 'GET').toUpperCase();
    const res = await fetch(`${origin}${url}`, {
      method: upperMethod,
      headers,
      ...(['POST', 'PUT', 'PATCH', 'DELETE'].includes(upperMethod) ? { body } : {}),
    });
    const text = await res.text();
    return {
      statusCode: res.status,
      headers: Object.fromEntries(res.headers.entries()),
      text,
      json() {
        return JSON.parse(text);
      },
    };
  };

  if (options.waitMobileConnectStart) {
    await mobileConnectManager.start();
  } else {
    void mobileConnectManager.start().catch(() => {});
  }

  return {
    server,
    port: actualPort,
    origin,
    bindHost,
    lanBound,
    sideToken: generatedToken,
    runtimeEndpointPath,
    cdpInjector,
    mobileBridge,
    mobileConnectManager,
    inject,
    close: async () => {
      try { liveQuotaPoller?.stop?.(); } catch {}
      try { await mobileConnectManager?.close(); } catch {}
      try { mobileBridge?.close(); } catch {}
      if (nativePatchWatchTimer) {
        clearInterval(nativePatchWatchTimer);
        nativePatchWatchTimer = null;
      }
      if (autoUpdateTimer) {
        clearTimeout(autoUpdateTimer);
        autoUpdateTimer = null;
      }
      if (telemetryWarmTimer) {
        clearTimeout(telemetryWarmTimer);
        telemetryWarmTimer = null;
      }
      if (telemetryWarmJob) {
        telemetryWarmJob.cancel();
        telemetryWarmJob = null;
      }
      clearInterval(ssePingTimer);
      for (const client of Array.from(sseClients)) {
        try { client.end(); } catch {}
      }
      sseClients.clear();
      for (const client of Array.from(sidecarVoiceSseClients)) {
        try { client.end(); } catch {}
      }
      sidecarVoiceSseClients.clear();
      try {
        if (fs.existsSync(runtimeEndpointPath)) {
          const cur = JSON.parse(fs.readFileSync(runtimeEndpointPath, 'utf8'));
          if (cur && Number(cur.pid) === process.pid) {
            fs.unlinkSync(runtimeEndpointPath);
          }
        }
      } catch {}
      if (cdpInjector) cdpInjector.stop();
      return new Promise((resolveClose) => {
        server.closeAllConnections?.();
        server.close(() => resolveClose());
      });
    },
  };
}
