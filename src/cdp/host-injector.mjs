/**
 * @file Antigravity 主窗口 CDP 运行时注入器（不修改 app.asar）
 * 检测 %APPDATA%\Antigravity\DevToolsActivePort 或 127.0.0.1:19222 调试端口，
 * 向主聊天界面挂载：
 * 1. 位置 A：主窗口动态透明猫娘 + 玻璃态模式徽章（支持全窗口自由拖动、双层磁吸、自动翻边与自适应缩放/字体变化）；
 * 2. 位置 B：聊天流最底部活跃状态行（Thinking/Working/Running 等）旁动态透明立绘（结束自动收起）；
 * 3. /api/live-activity?conversationId=... 按当前主窗口对话 ID 精准追踪，不串台。
 */

import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { buildHostAskQuestionDriverSnippet } from './ask-question-driver.mjs';
import {
  DEFAULT_CDP_DEBUG_PORT,
  discoverCdpPortCandidates,
  extractDebuggingPortFromCmdline,
  extractUserDataDirFromCmdline,
  isAntigravityProcessCmdline,
  parseListeningPortsFromLsof,
  parseListeningPortsFromSs,
  parsePsProcessListOutput,
  readDevToolsActivePort,
  readLinuxProcProcesses,
} from './cdp-port-discovery.mjs';
import { buildHostDockGeometrySnippet } from './dock-drag-geometry.mjs';
import { buildHostEasterEggsRuntimeSnippet } from './host-easter-eggs-runtime.mjs';
import { buildHostI18nRuntimeSnippet } from './host-i18n-runtime.mjs';
import { buildHostMemeRuntimeSnippet } from './host-meme-runtime.mjs';
import { buildHostModelReasoningRuntimeSnippet } from './host-model-reasoning-runtime.mjs';
import { buildHostStartupRuntimeSnippet } from './host-startup-runtime.mjs';
import { buildHostTelemetryDeckRuntimeSnippet } from './host-telemetry-deck-runtime.mjs';
import { buildHostThemeRuntimeSnippet } from './host-theme-runtime.mjs';
import { buildHostVoiceRuntimeSnippet } from './host-voice-runtime.mjs';
import { buildHostOverlayHelpersSnippet } from './theme/overlay-motion-tokens.mjs';

const DEFAULT_DEBUG_PORT = 19222;
const POLL_INTERVAL_MS = 1600;
const HEARTBEAT_INTERVAL_MS = 10_000;

/**
 * 规范化本地服务 origin（去除末尾斜杠）。
 * @param {string} raw
 * @returns {string}
 */
function normalizeOriginUrl(raw) {
  return String(raw || '').trim().replace(/\/+$/, '');
}

/**
 * 计算不可逆的 12 位 Sidecar Token 指纹，用于判定同端口重启换 Token 而不向 window 暴露明文凭证。
 * @param {string} token
 * @returns {string}
 */
export function computeHostTokenFingerprint(token) {
  const s = String(token || '').trim();
  if (!s) return '';
  return createHash('sha256').update(s).digest('hex').slice(0, 12);
}

/**
 * 探测 loopback 端口上的 Sidecar 服务是否存活（400ms 超时快速失败）。
 * @param {string} origin
 * @param {number} [timeoutMs]
 * @returns {Promise<boolean | null>}
 */
export async function probeLoopbackOriginAlive(origin, timeoutMs = 400) {
  const clean = normalizeOriginUrl(origin);
  if (!/^http:\/\/(127\.0\.0\.1|localhost):\d{1,5}$/i.test(clean)) return null;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), Math.max(80, Number(timeoutMs) || 400));
  try {
    const res = await fetch(`${clean}/api/theme/config`, {
      method: 'GET',
      cache: 'no-store',
      signal: ctrl.signal,
    });
    return Number(res?.status || 0) >= 100;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * 评估当前 Sidecar 是否应当向主窗口重新注入覆盖脚本。
 * 兼顾「死端口 / 同端口重启换 Token 秒级自愈」与「双活 Sidecar 不互相反复抢占」。
 * @param {{ overlayActive?: boolean, startupPlaying?: boolean, hostServer?: string, tokenFp?: string, connFails?: number } | null} probe
 * @param {{ origin: string, tokenFp?: string }} selfInfo
 * @param {{ endpointOrigin?: string, peerAlive?: boolean | null }} [options]
 * @returns {{ shouldInject: boolean, reason: string }}
 */
export function evaluateHostOverlayTakeover(probe, selfInfo, options = {}) {
  if (!probe || typeof probe !== 'object') {
    return { shouldInject: false, reason: 'probe-unavailable' };
  }
  if (probe.startupPlaying === true) {
    return { shouldInject: false, reason: 'startup-playing' };
  }
  if (!probe.overlayActive) {
    return { shouldInject: true, reason: 'overlay-missing' };
  }
  const myOrigin = normalizeOriginUrl(selfInfo?.origin);
  const curOrigin = normalizeOriginUrl(probe.hostServer);
  const epOrigin = normalizeOriginUrl(options?.endpointOrigin);
  const myTokenFp = String(selfInfo?.tokenFp || '').trim();
  const curTokenFp = String(probe.tokenFp || '').trim();
  const connFails = Number(probe.connFails || 0) || 0;

  if (curOrigin && myOrigin && curOrigin === myOrigin) {
    if (myTokenFp && curTokenFp && myTokenFp !== curTokenFp) {
      return { shouldInject: true, reason: 'token-mismatch' };
    }
    return { shouldInject: false, reason: 'same-server' };
  }

  if (options?.peerAlive === false) {
    if (!epOrigin || epOrigin === myOrigin || epOrigin === curOrigin) {
      return { shouldInject: true, reason: 'dead-server-takeover' };
    }
    if (connFails >= 3) {
      return { shouldInject: true, reason: 'dead-server-fallback' };
    }
    return { shouldInject: false, reason: 'defer-to-endpoint-owner' };
  }

  if (options?.peerAlive === true) {
    if (epOrigin && myOrigin && epOrigin === myOrigin && curOrigin !== epOrigin) {
      return { shouldInject: true, reason: 'endpoint-owner-reclaim' };
    }
    return { shouldInject: false, reason: 'peer-alive' };
  }

  if (connFails >= 3 && (!epOrigin || epOrigin === myOrigin)) {
    return { shouldInject: true, reason: 'stale-conn-takeover' };
  }
  return { shouldInject: false, reason: 'peer-unknown' };
}

/**
 * 将模型原始 ID 映射为简短友好的元素名 / X基米名称（支持中英双语切换）。
 * @param {string} modelStr
 * @param {string} [role]
 * @param {boolean} [isEnglish]
 * @returns {string}
 */
export function formatDockModelDisplay(modelStr, role = 'neon', isEnglish = false) {
  const m = String(modelStr || '').toLowerCase();
  const r = String(role || 'neon').toLowerCase();
  const rules = [
    ['neon', 'Neon', '氖基米'],
    ['hydrogen', 'Hydrogen', '氢基米'],
    ['carbon', 'Carbon', '碳基米'],
    ['argon', 'Argon', '氩基米'],
    ['helium', 'Helium', '氦基米'],
    ['lithium', 'Lithium', '锂基米'],
    ['flash', 'Flash', '闪基米'],
    ['claude', 'Claude', '克劳德'],
    ['gpt', 'GPT', 'GPT小龙'],
    ['sol', 'GPT Sol', 'GPT小龙'],
    ['astra', 'GPT Astra', 'GPT小龙'],
  ];
  for (const [kw, enName, zhName] of rules) {
    if (m.includes(kw)) return isEnglish ? enName : zhName;
  }
  const roleMap = {
    neon: ['Neon', '氖基米'],
    hydrogen: ['Hydrogen', '氢基米'],
    helium: ['Helium', '氦基米'],
    carbon: ['Carbon', '碳基米'],
    claude: ['Claude', '克劳德'],
    gpt: ['GPT', 'GPT小龙'],
  };
  const pair = roleMap[r] || roleMap.neon;
  return isEnglish ? pair[0] : pair[1];
}

/**
 * 将超长工具名（如 MCP 工具全称）精简为适合状态气泡展示的短语义名称。
 * @param {string} rawTool
 * @returns {string}
 */
export function formatDockToolDisplay(rawTool) {
  let s = String(rawTool || '').trim();
  if (!s) return '';
  if (s.startsWith('mcp_')) {
    s = s.slice(4);
    const segs = s.split('_').filter(Boolean);
    if (segs.length >= 3) {
      const tail2 = segs.slice(-2).join('_');
      s = tail2.length <= 16 ? tail2 : segs[segs.length - 1];
    } else if (segs.length === 2 && s.length > 16) {
      s = segs[1];
    }
  } else if (s.includes('--')) {
    const segs = s.split('_').filter(Boolean);
    if (segs.length >= 2) {
      const tail2 = segs.slice(-2).join('_');
      s = tail2.length <= 16 ? tail2 : segs[segs.length - 1];
    }
  }
  if (s.length > 16) {
    return `${s.slice(0, 15)}…`;
  }
  return s;
}

/**
 * 解析宿主底栏模型选择器文本，提取角色与归一化模型名（自包含纯函数，可供浏览器内联注入）。
 * @param {string} rawText
 * @returns {{ role: 'neon'|'hydrogen'|'helium'|'carbon'|'claude'|'gpt', model: string, isOrchestrator: boolean }|null}
 */
export function parseHostSelectedModel(rawText) {
  const cleaned = String(rawText || '').replace(/\s+/g, ' ').trim();
  if (!cleaned) return null;
  const isOrchestrator = /^(?:Orchestrator|总管编排喵|编排模式|编排器|协调器)(?:\s|$)/i.test(cleaned);
  const stripped = cleaned
    .replace(/^(?:Orchestrator|总管编排喵|编排模式|编排器|协调器|Planning|规划模式|规划|计划|军师规划中|Fast|快速模式|快速|极速|闪电冲刺)\s+/i, '')
    .trim();
  if (!stripped) return null;
  const lower = stripped.toLowerCase();
  let role = '';
  if (/claude|sonnet|opus|haiku|克劳德/.test(lower)) role = 'claude';
  else if (/gpt|codex|\bsol\b|\bastra\b|\bo1\b|\bo3\b|\bo4\b/.test(lower)) role = 'gpt';
  else if (/carbon|ultra|argon|碳基米|氩基米/.test(lower)) role = 'carbon';
  else if (/helium|氦基米/.test(lower)) role = 'helium';
  else if (/hydrogen|flash|lite|氢基米|闪基米/.test(lower)) role = 'hydrogen';
  else if (/neon|\bpro\b|gemini|氖基米/.test(lower)) role = 'neon';
  if (!role) return null;
  return {
    role,
    model: stripped,
    isOrchestrator,
  };
}

/**
 * 结合服务端 transcript 活动与宿主底栏选中模型，计算最终用于悬浮 Dock 渲染的有效状态（自包含纯函数）。
 * @param {object} activityState
 * @param {{ role: string, model: string, isOrchestrator?: boolean }|null} hostSelected
 * @param {{ hasDomCancelButton?: boolean, hostModelSwitchedAt?: number }} [options]
 * @returns {object}
 */
export function resolveEffectiveDockActivity(activityState, hostSelected, options) {
  const act = activityState && typeof activityState === 'object' ? activityState : {};
  const opts = options && typeof options === 'object' ? options : {};
  const hasDomCancelButton = Boolean(opts.hasDomCancelButton);
  const hostModelSwitchedAt = Number(opts.hostModelSwitchedAt) || 0;
  const actUpdatedAtMs = act.updatedAt ? Date.parse(act.updatedAt) : 0;
  const isTurnFinishedIdle = Boolean(act.turnCompleted) && !hasDomCancelButton;
  const isIdleNow = !act.active || isTurnFinishedIdle;

  if (isIdleNow) {
    const nextRole = hostSelected && hostSelected.role ? hostSelected.role : (act.role || 'neon');
    const nextModel = hostSelected && hostSelected.model ? hostSelected.model : (act.model || 'gemini-4-neon');
    return {
      ...act,
      active: false,
      phase: 'idle',
      phaseLabel: '待机中',
      action: 'idle',
      actionLabel: '打盹摸鱼',
      role: nextRole,
      model: nextModel,
      lastTool: '',
      spriteFile: nextRole + '-idle.png',
    };
  }

  const switchedAfterLog =
    !hasDomCancelButton &&
    Boolean(hostSelected && hostSelected.role) &&
    hostModelSwitchedAt > 0 &&
    (!Number.isFinite(actUpdatedAtMs) || hostModelSwitchedAt > actUpdatedAtMs);

  if (switchedAfterLog) {
    const nextRole = hostSelected.role;
    return {
      ...act,
      active: false,
      phase: 'idle',
      phaseLabel: '待机中',
      action: 'idle',
      actionLabel: '打盹摸鱼',
      role: nextRole,
      model: hostSelected.model,
      lastTool: '',
      spriteFile: nextRole + '-idle.png',
    };
  }

  return { ...act };
}

/**
 * 验证 Host 仅允许本地回环地址，杜绝远程连接。
 * @param {string} host
 * @returns {boolean}
 */
function isLoopbackHost(host) {
  return host === '127.0.0.1' || host === 'localhost' || host === '::1';
}

export {
  discoverCdpPortCandidates,
  extractDebuggingPortFromCmdline,
  extractUserDataDirFromCmdline,
  isAntigravityProcessCmdline,
  parseListeningPortsFromLsof,
  parseListeningPortsFromSs,
  parsePsProcessListOutput,
  readDevToolsActivePort,
  readLinuxProcProcesses,
};

/**
 * 探测本地 CDP 调试目标列表。
 * @param {number} port
 * @returns {Promise<Array<any>>}
 */
async function fetchCdpTargets(port) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 1200);
  try {
    const res = await fetch(`http://127.0.0.1:${port}/json/list`, { signal: ctrl.signal });
    if (!res.ok) return [];
    const list = await res.json();
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

/**
 * 判断 CDP target URL 是否属于托盘隐藏页、空白页或非宿主可注入调试页。
 * @param {string} rawUrl
 * @param {string[]} [excludeOrigins]
 * @returns {boolean}
 */
function isNonInjectableTargetUrl(rawUrl, excludeOrigins = []) {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return true;
  if (/^(data|about|devtools|chrome-extension|chrome):/i.test(trimmed)) return true;
  if (Array.isArray(excludeOrigins) && excludeOrigins.length > 0) {
    const curOrigin = normalizeOriginUrl(trimmed);
    if (curOrigin && excludeOrigins.some((ex) => normalizeOriginUrl(ex) === curOrigin)) {
      return true;
    }
  }
  return false;
}

/**
 * 挑选 Antigravity 主对话窗口对应的 CDP page target（Issue #50）：
 * 严格排除 `data:text/html`、`about:blank`、`devtools://` 及自身 Sidecar 页；
 * 当主窗口关闭至托盘、仅剩隐藏占位页时返回 `null` 以继续指数退避重连，绝不误绑隐藏页。
 * @param {Array<any>} targets
 * @param {{ excludeOrigins?: string[] }} [options]
 * @returns {any|null}
 */
export function pickPrimaryPageTarget(targets, options = {}) {
  if (!Array.isArray(targets) || targets.length === 0) return null;
  const excludeOrigins = Array.isArray(options?.excludeOrigins) ? options.excludeOrigins : [];
  const pages = targets.filter((t) => {
    if (!t || !t.webSocketDebuggerUrl) return false;
    if (t.type !== 'page' && t.type !== 'webview') return false;
    if (isNonInjectableTargetUrl(t.url || '', excludeOrigins)) return false;
    try {
      const u = new URL(t.webSocketDebuggerUrl);
      return isLoopbackHost(u.hostname);
    } catch {
      return false;
    }
  });
  if (pages.length === 0) return null;
  return (
    pages.find((t) => /\/c\//i.test(t.url || '')) ||
    pages.find((t) => /antigravity|workbench/i.test(`${t.title || ''} ${t.url || ''}`)) ||
    pages.find((t) => /^https?:\/\/(127\.0\.0\.1|localhost):\d+\//i.test(t.url || '')) ||
    pages[0]
  );
}

/**
 * 构造向主聊天窗口注入的自包含幂等脚本 v0.5.0（含实时看板 + 原生宿主主题与联动彩蛋引擎）。
 * 运行在宿主 Electron 渲染进程浏览器上下文中。
 * @param {string} serverBaseUrl 例如 http://127.0.0.1:19876
 * @param {string} [logoDataUri]
 * @param {{ sideToken?: string, themeConfig?: any, transport?: string }} [options]
 * @returns {string}
 */
export function buildCdpOverlayScript(serverBaseUrl, logoDataUri = '', options = {}) {
  const baseJson = JSON.stringify(serverBaseUrl.replace(/\/+$/, ''));
  const logoJson = JSON.stringify(logoDataUri || '');
  const tokenJson = JSON.stringify(String(options?.sideToken || ''));
  const tokenFpJson = JSON.stringify(computeHostTokenFingerprint(options?.sideToken || ''));
  const themeCfgJson = JSON.stringify(options?.themeConfig || null);
  const transportJson = JSON.stringify(String(options?.transport || 'cdp'));
  const themeSnippet = buildHostThemeRuntimeSnippet();
  const i18nSnippet = buildHostI18nRuntimeSnippet();
  const memeSnippet = buildHostMemeRuntimeSnippet();
  const eggsSnippet = buildHostEasterEggsRuntimeSnippet();
  const startupSnippet = buildHostStartupRuntimeSnippet();
  const voiceSnippet = buildHostVoiceRuntimeSnippet();
  const modelReasoningSnippet = buildHostModelReasoningRuntimeSnippet();
  const telemetryDeckSnippet = buildHostTelemetryDeckRuntimeSnippet();
  const overlayHelpersSnippet = buildHostOverlayHelpersSnippet();
  const dockGeometrySnippet = buildHostDockGeometrySnippet();
  const askQuestionDriverSnippet = buildHostAskQuestionDriverSnippet();
  return `(() => {
  const SERVER = ${baseJson};
  const LOGO_URI = ${logoJson};
  const SIDE_TOKEN = ${tokenJson};
  const TOKEN_FP = ${tokenFpJson};
  const INITIAL_THEME_CONFIG = ${themeCfgJson};
  const TRANSPORT = ${transportJson};
  const DOCK_ID = 'gemineko-cdp-composer-dock';
  const SNAP_OVERLAY_ID = 'gemineko-dock-snap-overlay';
  const DOCK_CTX_MENU_ID = 'gemineko-dock-context-menu';
  const LEGACY_CAPSULE_ID = 'gemineko-cdp-live-capsule';
  const INLINE_CLASS = 'gk-live-inline-wrap';
  const STYLE_ID = 'gemineko-cdp-style-v3';
  const COLLAPSE_PREF_KEY = 'gemineko_cdp_dock_collapsed_v3';

  if (typeof window.__GEMINEKO_CDP_UNMOUNT__ === 'function') {
    try { window.__GEMINEKO_CDP_UNMOUNT__(); } catch {}
  }

${overlayHelpersSnippet}
  const gkOverlayHelpers = createGkOverlayHelpers();
  window.__GEMINEKO_OVERLAY_HELPERS__ = gkOverlayHelpers;

${dockGeometrySnippet}
  const gkDockGeo = createGkDockGeometry();

${askQuestionDriverSnippet}
  const gkAskDriver = createGkAskQuestionDriver();

  function cleanupLegacyNodes() {
    const oldCapsule = document.getElementById(LEGACY_CAPSULE_ID);
    if (oldCapsule) oldCapsule.remove();
    const oldStyle = document.getElementById('gemineko-cdp-style');
    if (oldStyle) oldStyle.remove();
    const oldSnap = document.getElementById(SNAP_OVERLAY_ID);
    if (oldSnap) oldSnap.remove();
    const oldDockCtx = document.getElementById(DOCK_CTX_MENU_ID);
    if (oldDockCtx) oldDockCtx.remove();
    document.querySelectorAll('.gk-step-avatar').forEach((n) => n.remove());
    document.querySelectorAll('[data-gemineko-step]').forEach((el) => el.removeAttribute('data-gemineko-step'));
    document.querySelectorAll('.' + INLINE_CLASS).forEach((n) => n.remove());
    document.querySelectorAll('.gk-heart-pop').forEach((n) => n.remove());
  }
  cleanupLegacyNodes();

  let stopped = false;
  let pollTimer = null;
  let pollSeq = 0;
  let pollAbortCtrl = null;
  let hostConnFailCount = 0;
  let routeI18nTimer = null;
  let domSyncTimer = null;
  let domSyncNeedsFull = false;
  let syncRaf = null;
  let syncNeedsFull = false;
  let scrollDockRaf = null;
  let mutatingOwnDom = false;
  let swarmPillEl = null;
  let lastSwarmPillScanAt = 0;
  let hostEventSource = null;
  const HOST_WINDOW_ID = (() => {
    try {
      if (!window.__GEMINEKO_HOST_WINDOW_ID__) {
        const randPart = typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : (Math.random().toString(36).slice(2, 10) + '-' + Date.now().toString(36));
        window.__GEMINEKO_HOST_WINDOW_ID__ = 'hw-' + randPart;
      }
      return String(window.__GEMINEKO_HOST_WINDOW_ID__);
    } catch {
      return 'hw-' + Math.random().toString(36).slice(2, 10);
    }
  })();
  let domObserver = null;
  let anchorResizeObserver = null;
  let layoutResizeObserver = null;
  let dockResizeObserver = null;
  let reenteringResizeSync = false;
  let currentAnchor = null;
  let smoothFollowRaf = 0;
  let smoothFollowDeadline = 0;
  let smoothLastLeft = NaN;
  let smoothLastTop = NaN;
  let smoothLastWidth = NaN;
  let smoothStableFrames = 0;
  let lastBlockingOverlayCheckAt = 0;
  let cachedBlockingOverlay = false;
  let reloadAbortCtrl = null;
  let reloadInFlight = false;
  let lastDockW = 180;
  let lastDockH = 100;
  let lastPathname = location.pathname;
  let collapsed = false;
  try {
    collapsed = localStorage.getItem(COLLAPSE_PREF_KEY) === '1';
  } catch {}

  let rawActivityState = {
    conversationId: '',
    active: false,
    role: 'neon',
    action: 'idle',
    actionLabel: '打盹摸鱼',
    phase: 'idle',
    phaseLabel: '待机中',
    model: 'gemini-4-neon',
    lastTool: '',
    contextTokens: 0,
    contextLimit: 500000,
    tokenRatio: 0,
    contextRatio: 0,
    quotaGroup: 'gemini',
    quotaState: 'ok',
    quotaSource: 'none',
    quotaResetAt: '',
    turnCompleted: false,
    spriteFile: 'neon-idle.png'
  };
  let latestState = { ...rawActivityState };
  let lastObservedHostModel = '';
  let lastHostModelSwitchAt = 0;
  let hostModelInitialized = false;
  let lastEffectiveSig = '';

  function getCurrentConversationId() {
    const m = String(window.location.pathname || '').match(/\\/c\\/([0-9a-f-]{8,})/i);
    return m ? m[1] : '';
  }

  function isHostDarkTheme() {
    try {
      const bg = getComputedStyle(document.body).backgroundColor || '';
      const nums = bg.match(/\\d+/g);
      if (nums && nums.length >= 3) {
        const lum = (Number(nums[0]) * 299 + Number(nums[1]) * 587 + Number(nums[2]) * 114) / 1000;
        return lum < 135;
      }
    } catch {}
    return document.documentElement.classList.contains('dark');
  }

  function ensureStyle() {
    const prev = document.getElementById(STYLE_ID);
    if (prev) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = \`
      #\${DOCK_ID} {
        position: fixed;
        z-index: 25;
        display: flex;
        align-items: flex-end;
        gap: calc(7px * var(--gk-dock-badge-scale, 1.15));
        box-sizing: border-box;
        --gk-dock-fit-cat: var(--gk-dock-cat-size, 100px);
        pointer-events: none;
        user-select: none;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", sans-serif !important;
        font-size: calc(12px * var(--gk-host-font-scale, 1)) !important;
        line-height: 1.25 !important;
        transition: opacity 0.16s ease;
      }
      #\${DOCK_ID}[data-gk-composer-constrained="1"] {
        max-width: var(--gk-composer-w, 640px);
        --gk-dock-fit-cat: min(var(--gk-dock-cat-size, 100px), max(40px, calc(var(--gk-composer-w, 640px) - 72px)));
      }
      #\${DOCK_ID}.is-right {
        flex-direction: row-reverse;
      }
      #\${DOCK_ID}.is-right .gk-dock-badge {
        flex-direction: row-reverse;
      }
      #\${DOCK_ID}.is-hidden {
        opacity: 0 !important;
        visibility: hidden !important;
        pointer-events: none !important;
      }
      #\${DOCK_ID}.is-hidden * {
        pointer-events: none !important;
      }
      #\${DOCK_ID}.is-snoozed {
        opacity: 0 !important;
        visibility: hidden !important;
        pointer-events: none !important;
      }
      #\${DOCK_ID}.is-snoozed * {
        pointer-events: none !important;
      }
      #\${DOCK_ID} .gk-dock-cat {
        position: relative;
        width: var(--gk-dock-fit-cat, var(--gk-dock-cat-size, 100px));
        height: var(--gk-dock-fit-cat, var(--gk-dock-cat-size, 100px));
        flex-shrink: 0;
        pointer-events: auto;
        cursor: pointer;
        background: transparent !important;
        border: none !important;
        box-shadow: none !important;
        display: flex;
        align-items: flex-end;
        justify-content: center;
        contain: layout paint style;
        transform: translateZ(0);
      }
      #\${DOCK_ID} img.gk-dock-sprite {
        width: var(--gk-dock-fit-cat, var(--gk-dock-cat-size, 100px));
        height: var(--gk-dock-fit-cat, var(--gk-dock-cat-size, 100px));
        max-width: 100%;
        max-height: 100%;
        object-fit: contain;
        image-rendering: auto;
        background: transparent !important;
        border: none !important;
        box-shadow: none !important;
        display: block;
        transform-origin: center bottom;
        transition: transform 0.18s ease;
      }
      #\${DOCK_ID} .gk-dock-cat:hover img.gk-dock-sprite {
        transform: translateY(-2px);
      }
      @keyframes gkHeadpatSquish {
        0% { transform: scale(1, 1) translateY(0); }
        32% { transform: scale(1.08, 0.9) translateY(3px); }
        68% { transform: scale(0.97, 1.04) translateY(-2px); }
        100% { transform: scale(1, 1) translateY(0); }
      }
      #\${DOCK_ID} .gk-dock-cat.gk-headpat-squish img.gk-dock-sprite,
      .gk-headpat-squish {
        animation: gkHeadpatSquish 0.32s cubic-bezier(.22, 1.35, .36, 1);
      }
      @media (prefers-reduced-motion: reduce) {
        #\${DOCK_ID} .gk-dock-cat.gk-headpat-squish img.gk-dock-sprite,
        .gk-headpat-squish,
        .\${INLINE_CLASS} .gk-inline-spark,
        .gk-heart-pop {
          animation: none !important;
        }
        #\${DOCK_ID},
        #\${DOCK_ID} img.gk-dock-sprite {
          transition: none !important;
        }
      }
      #\${DOCK_ID} .gk-dock-badge {
        box-sizing: border-box;
        min-width: 0;
        pointer-events: auto;
        display: flex;
        align-items: center;
        gap: calc(7px * var(--gk-dock-badge-scale, 1.15));
        margin-bottom: 6px;
        padding: calc(5.5px * var(--gk-dock-badge-scale, 1.15)) calc(10px * var(--gk-dock-badge-scale, 1.15));
        border-radius: calc(14px * var(--gk-dock-badge-scale, 1.15));
        background: rgba(255, 252, 255, 0.96);
        border: 1px solid rgba(139, 92, 246, 0.38);
        box-shadow: 0 4px 14px rgba(103, 76, 178, 0.16);
        color: #261d3d;
        -webkit-font-smoothing: auto;
        text-rendering: geometricPrecision;
        max-width: min(calc(340px * var(--gk-dock-badge-scale, 1.15)), max(0px, calc(var(--gk-composer-w, 640px) - var(--gk-dock-fit-cat, var(--gk-dock-cat-size, 88px)) - 18px)), calc(100vw - 96px));
        overflow: hidden;
      }
      #\${DOCK_ID}.is-dark .gk-dock-badge {
        background: rgba(24, 20, 44, 0.94);
        border-color: rgba(167, 139, 250, 0.48);
        color: #f5f3ff;
        box-shadow: 0 4px 16px rgba(0, 0, 0, 0.42);
      }
      #\${DOCK_ID}.is-collapsed .gk-dock-badge-body {
        display: none;
      }
      #\${DOCK_ID}.is-collapsed .gk-dock-badge {
        padding: calc(3px * var(--gk-dock-badge-scale, 1.15));
        border-radius: 999px;
        margin-bottom: 8px;
      }
      #\${DOCK_ID} .gk-dock-badge-body {
        display: flex;
        flex-direction: column;
        justify-content: center;
        gap: calc(3px * var(--gk-dock-badge-scale, 1.15));
        min-width: 0;
        flex: 1 1 auto;
      }
      #\${DOCK_ID} .gk-top-row {
        display: flex;
        align-items: center;
        gap: calc(6px * var(--gk-dock-badge-scale, 1.15));
        font-size: calc(11.5px * var(--gk-dock-badge-scale, 1.15)) !important;
        font-weight: 700;
        line-height: 1.25;
        white-space: nowrap;
        min-width: 0;
      }
      #\${DOCK_ID} .gk-phase {
        padding: calc(1.5px * var(--gk-dock-badge-scale, 1.15)) calc(7px * var(--gk-dock-badge-scale, 1.15));
        border-radius: 999px;
        font-size: calc(10.5px * var(--gk-dock-badge-scale, 1.15)) !important;
        color: #fff;
        background: linear-gradient(135deg, #8b5cf6, #ec4899);
        flex-shrink: 0;
      }
      #\${DOCK_ID} .gk-phase.is-executor {
        background: linear-gradient(135deg, #06b6d4, #3b82f6);
      }
      #\${DOCK_ID} .gk-phase.is-idle {
        background: #94a3b8;
      }
      #\${DOCK_ID} .gk-title-chip {
        padding: calc(1px * var(--gk-dock-badge-scale, 1.15)) calc(6px * var(--gk-dock-badge-scale, 1.15));
        border-radius: 999px;
        font-size: calc(9.5px * var(--gk-dock-badge-scale, 1.15)) !important;
        font-weight: 700;
        line-height: 1.3;
        color: #92400e;
        background: linear-gradient(135deg, rgba(254, 243, 199, 0.95), rgba(253, 230, 138, 0.72));
        border: 1px solid rgba(217, 119, 6, 0.42);
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.75);
        white-space: nowrap;
        max-width: calc(185px * var(--gk-dock-badge-scale, 1.15));
        overflow: hidden;
        text-overflow: ellipsis;
        flex: 0 1 auto;
        display: none;
      }
      #\${DOCK_ID}.is-dark .gk-title-chip {
        color: #fde68a;
        background: linear-gradient(135deg, rgba(245, 158, 11, 0.22), rgba(217, 119, 6, 0.14));
        border-color: rgba(251, 191, 36, 0.46);
        box-shadow: inset 0 1px 0 rgba(254, 243, 199, 0.14), 0 0 8px rgba(245, 158, 11, 0.16);
      }
      #\${DOCK_ID} .gk-title-chip.is-visible {
        display: inline-flex;
        align-items: center;
      }
      #\${DOCK_ID} .gk-action {
        color: #6d28d9;
        font-size: calc(11.5px * var(--gk-dock-badge-scale, 1.15)) !important;
        min-width: 0;
        flex: 0 1 auto;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      #\${DOCK_ID}.is-dark .gk-action {
        color: #d8b4fe;
      }
      #\${DOCK_ID} .gk-sub-row {
        display: flex;
        align-items: center;
        gap: calc(5px * var(--gk-dock-badge-scale, 1.15));
        font-size: calc(10.5px * var(--gk-dock-badge-scale, 1.15)) !important;
        line-height: 1.25;
        color: #4c3e6b;
        white-space: nowrap;
        min-width: 0;
        overflow: hidden;
      }
      #\${DOCK_ID} .gk-sub-row.is-empty {
        display: none;
      }
      #\${DOCK_ID}.is-dark .gk-sub-row {
        color: #e2e8f0;
      }
      #\${DOCK_ID} .gk-model {
        font-weight: 700;
        flex-shrink: 0;
        white-space: nowrap;
      }
      #\${DOCK_ID}.has-title .gk-model {
        display: none;
      }
      #\${DOCK_ID} .gk-tool {
        min-width: 0;
        flex: 0 1 auto;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        opacity: 0.86;
      }
      #\${DOCK_ID} .gk-collapse-btn {
        border: none;
        background: rgba(139, 92, 246, 0.16);
        color: #6d28d9;
        width: calc(21px * var(--gk-dock-badge-scale, 1.15));
        height: calc(21px * var(--gk-dock-badge-scale, 1.15));
        border-radius: 999px;
        cursor: pointer;
        font-size: calc(12px * var(--gk-dock-badge-scale, 1.15)) !important;
        line-height: 1;
        padding: 0;
        flex-shrink: 0;
        display: inline-flex;
        align-items: center;
        justify-content: center;
      }
      #\${DOCK_ID}.is-dark .gk-collapse-btn {
        background: rgba(167, 139, 250, 0.24);
        color: #f5f3ff;
      }
      /* 聊天流最底部活跃行旁动态透明立绘 */
      .\${INLINE_CLASS} {
        position: relative;
        display: inline-flex !important;
        align-items: center;
        justify-content: center;
        width: calc(30px * var(--gk-host-font-scale, 1));
        height: calc(30px * var(--gk-host-font-scale, 1));
        margin-right: 4px;
        flex-shrink: 0;
        background: transparent !important;
        border: none !important;
        box-shadow: none !important;
        pointer-events: none;
        vertical-align: middle;
      }
      .\${INLINE_CLASS} img.gk-inline-sprite {
        width: calc(30px * var(--gk-host-font-scale, 1));
        height: calc(30px * var(--gk-host-font-scale, 1));
        object-fit: contain;
        image-rendering: auto;
        background: transparent !important;
        border: none !important;
        box-shadow: none !important;
        display: block;
        transform-origin: center bottom;
      }
      .\${INLINE_CLASS} .gk-inline-spark {
        position: absolute;
        top: -2px;
        right: -2px;
        font-size: 10px !important;
        line-height: 1;
        filter: drop-shadow(0 1px 2px rgba(0, 0, 0, 0.2));
        animation: gkSparkPulse 1.4s ease-in-out infinite;
      }
      /* 单控件包变体：纯迷你小猫挂件（composer-dock: mini-cat）与极简行内微头像（inline-cat: minimal-avatar） */
      #\${DOCK_ID}[data-gk-dock-mode="mini-cat"] .gk-dock-badge {
        display: none !important;
      }
      #\${DOCK_ID}[data-gk-dock-mode="mini-cat"][data-gk-composer-constrained="1"] {
        --gk-dock-fit-cat: min(var(--gk-dock-cat-size, 100px), max(40px, calc(var(--gk-composer-w, 640px) - 16px)));
      }
      #\${DOCK_ID}[data-gk-dock-mode="mini-cat"] .gk-dock-cat,
      #\${DOCK_ID}[data-gk-dock-mode="mini-cat"] img.gk-dock-sprite {
        width: calc(var(--gk-dock-fit-cat, var(--gk-dock-cat-size, 100px)) * 0.78);
        height: calc(var(--gk-dock-fit-cat, var(--gk-dock-cat-size, 100px)) * 0.78);
      }
      .\${INLINE_CLASS}[data-gk-inline-mode="minimal-avatar"] {
        width: calc(20px * var(--gk-host-font-scale, 1));
        height: calc(20px * var(--gk-host-font-scale, 1));
        margin-right: 4px;
      }
      .\${INLINE_CLASS}[data-gk-inline-mode="minimal-avatar"] img.gk-inline-sprite {
        width: calc(20px * var(--gk-host-font-scale, 1));
        height: calc(20px * var(--gk-host-font-scale, 1));
        animation: none !important;
      }
      .\${INLINE_CLASS}[data-gk-inline-mode="minimal-avatar"] .gk-inline-spark {
        display: none !important;
      }
      /* APNG 本身含 4 帧动作动画，去掉叠在立绘上的 CSS 小数位 scale/rotate 重采样避免小图发糊 */
      .gk-act-thinking,
      .gk-act-reading,
      .gk-act-editing,
      .gk-act-running,
      .gk-act-asking,
      .gk-act-idle {
        animation: none !important;
      }
      @keyframes gkSparkPulse {
        0%, 100% { opacity: 0.7; transform: scale(0.9); }
        50% { opacity: 1; transform: scale(1.16); }
      }
      .gk-heart-pop {
        position: fixed;
        z-index: var(--gk-z-popover, 2147483610);
        pointer-events: none;
        font-size: 16px !important;
        animation: gkFloatUp 0.85s ease-out forwards;
      }
      @keyframes gkFloatUp {
        0% { opacity: 1; transform: translateY(0) scale(0.9); }
        100% { opacity: 0; transform: translateY(-28px) scale(1.25); }
      }
      #\${DOCK_ID}.is-dragging {
        z-index: var(--gk-z-popover, 2147483610);
      }
      #\${DOCK_ID}:not(.is-locked) .gk-dock-cat,
      #\${DOCK_ID}:not(.is-locked) .gk-dock-badge {
        cursor: grab;
      }
      #\${DOCK_ID}.is-locked .gk-dock-cat {
        cursor: pointer;
      }
      #\${DOCK_ID}.is-locked .gk-dock-badge {
        cursor: default;
      }
      #\${DOCK_ID}.is-dragging .gk-dock-cat,
      #\${DOCK_ID}.is-dragging .gk-dock-badge {
        cursor: move !important;
      }
      #\${DOCK_ID}.is-dragging .gk-dock-cat:hover img.gk-dock-sprite {
        transform: none;
      }
      #\${DOCK_ID}.is-dragging .gk-dock-badge {
        border-color: color-mix(in srgb, var(--gk-role-primary, #8b5cf6) 68%, rgba(139, 92, 246, 0.5));
        box-shadow: 0 10px 26px color-mix(in srgb, var(--gk-role-primary, #8b5cf6) 28%, rgba(15, 23, 42, 0.24));
      }
      #\${DOCK_ID} .gk-dock-badge button {
        cursor: pointer;
      }
      #\${SNAP_OVERLAY_ID} {
        position: fixed;
        inset: 0;
        z-index: var(--gk-z-drawer, 2147483600);
        pointer-events: none;
        user-select: none;
        overflow: hidden;
        opacity: 0;
        visibility: hidden;
        transition: opacity var(--gk-dur-fast, 160ms) var(--gk-ease-out, cubic-bezier(0.22, 1, 0.36, 1)), visibility var(--gk-dur-fast, 160ms) linear;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", sans-serif !important;
      }
      #\${SNAP_OVERLAY_ID}.is-visible {
        opacity: 1;
        visibility: visible;
      }
      #\${SNAP_OVERLAY_ID} .gk-snap-grid {
        position: absolute;
        inset: 0;
        background-image:
          radial-gradient(circle, rgba(124, 58, 237, 0.19) 1px, transparent 1.15px),
          linear-gradient(to right, rgba(124, 58, 237, 0.04) 1px, transparent 1px),
          linear-gradient(to bottom, rgba(124, 58, 237, 0.04) 1px, transparent 1px);
        background-size: 16px 16px, 16px 16px, 16px 16px;
        opacity: 0.92;
        transition: opacity var(--gk-dur-fast, 160ms) var(--gk-ease-out, cubic-bezier(0.22, 1, 0.36, 1));
      }
      #\${SNAP_OVERLAY_ID}.is-dark .gk-snap-grid {
        background-image:
          radial-gradient(circle, rgba(196, 181, 253, 0.22) 1px, transparent 1.15px),
          linear-gradient(to right, rgba(196, 181, 253, 0.045) 1px, transparent 1px),
          linear-gradient(to bottom, rgba(196, 181, 253, 0.045) 1px, transparent 1px);
      }
      #\${SNAP_OVERLAY_ID}[data-snap-mode="free"] .gk-snap-grid {
        opacity: 0.28;
      }
      #\${SNAP_OVERLAY_ID} .gk-snap-cross {
        position: absolute;
        left: 0;
        top: 0;
        opacity: 0.55;
        will-change: transform;
      }
      #\${SNAP_OVERLAY_ID} .gk-snap-cross-x {
        width: 1px;
        height: 100vh;
        border-left: 1px dashed rgba(139, 92, 246, 0.36);
      }
      #\${SNAP_OVERLAY_ID} .gk-snap-cross-y {
        width: 100vw;
        height: 1px;
        border-top: 1px dashed rgba(139, 92, 246, 0.36);
      }
      #\${SNAP_OVERLAY_ID}.is-dark .gk-snap-cross-x {
        border-left-color: rgba(196, 181, 253, 0.34);
      }
      #\${SNAP_OVERLAY_ID}.is-dark .gk-snap-cross-y {
        border-top-color: rgba(196, 181, 253, 0.34);
      }
      #\${SNAP_OVERLAY_ID} .gk-snap-guide {
        position: absolute;
        left: 0;
        top: 0;
        opacity: 0;
        will-change: transform, opacity;
        transition: opacity var(--gk-dur-fast, 160ms) var(--gk-ease-out, cubic-bezier(0.22, 1, 0.36, 1));
      }
      #\${SNAP_OVERLAY_ID} .gk-snap-guide.is-active {
        opacity: 1;
      }
      #\${SNAP_OVERLAY_ID} .gk-snap-guide-v {
        width: 1.5px;
        height: 100vh;
        background: var(--gk-role-primary, #8b5cf6);
        box-shadow: 0 0 8px var(--gk-role-glow, rgba(139, 92, 246, 0.65));
      }
      #\${SNAP_OVERLAY_ID} .gk-snap-guide-h {
        width: 100vw;
        height: 1.5px;
        background: var(--gk-role-primary, #8b5cf6);
        box-shadow: 0 0 8px var(--gk-role-glow, rgba(139, 92, 246, 0.65));
      }
      #\${SNAP_OVERLAY_ID} .gk-snap-tag {
        position: absolute;
        left: 0;
        top: 0;
        padding: 2px 7px;
        border-radius: 999px;
        font-size: 10.5px !important;
        font-weight: 700;
        line-height: 1.3;
        white-space: nowrap;
        color: #ffffff;
        background: var(--gk-role-primary, #8b5cf6);
        box-shadow: 0 4px 12px var(--gk-role-glow, rgba(139, 92, 246, 0.42));
        opacity: 0;
        will-change: transform, opacity;
        transition: opacity var(--gk-dur-fast, 160ms) var(--gk-ease-out, cubic-bezier(0.22, 1, 0.36, 1));
      }
      #\${SNAP_OVERLAY_ID} .gk-snap-tag.is-active {
        opacity: 1;
      }
      #\${SNAP_OVERLAY_ID} .gk-snap-hud {
        position: fixed;
        left: 0;
        top: 0;
        z-index: var(--gk-z-tooltip, 2147483620);
        display: inline-flex;
        align-items: center;
        gap: 7px;
        padding: 4px 10px;
        border-radius: 999px;
        font-size: 11px !important;
        line-height: 1.25;
        white-space: nowrap;
        background: rgba(255, 252, 255, 0.94);
        color: #261d3d;
        border: 1px solid color-mix(in srgb, var(--gk-role-primary, #8b5cf6) 42%, rgba(139, 92, 246, 0.35));
        box-shadow: 0 6px 18px rgba(15, 23, 42, 0.16);
        backdrop-filter: blur(10px);
        will-change: transform;
      }
      #\${SNAP_OVERLAY_ID}.is-dark .gk-snap-hud {
        background: rgba(20, 17, 36, 0.92);
        color: #f5f3ff;
        border-color: color-mix(in srgb, var(--gk-role-primary, #a78bfa) 52%, rgba(167, 139, 250, 0.35));
        box-shadow: 0 8px 22px rgba(0, 0, 0, 0.45);
      }
      #\${SNAP_OVERLAY_ID} .gk-snap-hud-state {
        font-weight: 700;
        color: var(--gk-role-primary, #7c3aed);
      }
      #\${SNAP_OVERLAY_ID}.is-dark .gk-snap-hud-state {
        color: #ddd6fe;
      }
      #\${SNAP_OVERLAY_ID} .gk-snap-hud-coords {
        font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
        font-size: 10.5px !important;
        opacity: 0.86;
      }
      #\${SNAP_OVERLAY_ID} .gk-snap-hud-hint {
        font-size: 10px !important;
        opacity: 0.68;
        padding-left: 6px;
        border-left: 1px solid rgba(148, 163, 184, 0.32);
      }
      #\${DOCK_CTX_MENU_ID} {
        position: fixed;
        z-index: var(--gk-z-tooltip, 2147483620);
        min-width: 196px;
        padding: 6px;
        border-radius: 13px;
        background: var(--gk-popover-bg, rgba(255, 252, 255, 0.96));
        background-image: var(--gk-surface-sheen, none);
        color: var(--foreground, #261d3d);
        border: 1.5px solid color-mix(in srgb, var(--gk-role-primary, #8b5cf6) 32%, var(--glass-border, rgba(139, 92, 246, 0.32)));
        box-shadow: var(--glass-shadow, 0 12px 32px rgba(15, 23, 42, 0.22));
        backdrop-filter: blur(14px);
        display: flex;
        flex-direction: column;
        gap: 2px;
        opacity: 0;
        visibility: hidden;
        pointer-events: none;
        transform: scale(0.95);
        transform-origin: top left;
        transition: opacity var(--gk-dur-fast, 160ms) var(--gk-ease-out, cubic-bezier(0.22, 1, 0.36, 1)), transform var(--gk-dur-fast, 160ms) var(--gk-ease-out, cubic-bezier(0.22, 1, 0.36, 1)), visibility var(--gk-dur-fast, 160ms) linear;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", sans-serif !important;
      }
      #\${DOCK_CTX_MENU_ID}.is-dark {
        background: var(--gk-popover-bg, rgba(24, 20, 44, 0.96));
        color: var(--foreground, #f5f3ff);
        border-color: color-mix(in srgb, var(--gk-role-primary, #a78bfa) 42%, rgba(167, 139, 250, 0.38));
        box-shadow: var(--glass-shadow, 0 14px 36px rgba(0, 0, 0, 0.5));
      }
      #\${DOCK_CTX_MENU_ID}.is-open {
        opacity: 1;
        visibility: visible;
        pointer-events: auto;
        transform: scale(1);
      }
      #\${DOCK_CTX_MENU_ID} button {
        text-align: left;
        padding: 6px 10px;
        border: none;
        border-radius: 8px;
        background: transparent;
        color: inherit;
        font-size: calc(12px * var(--gk-host-font-scale, 1)) !important;
        line-height: 1.3;
        cursor: pointer;
        display: flex;
        align-items: center;
        gap: 7px;
        transition: background-color var(--gk-dur-fast, 160ms) ease;
      }
      #\${DOCK_CTX_MENU_ID} button:hover {
        background: var(--onyx-selected, rgba(139, 92, 246, 0.14));
      }
      #\${DOCK_CTX_MENU_ID} button[data-is-default="1"] {
        opacity: 0.72;
      }
      @media (prefers-reduced-motion: reduce) {
        #\${DOCK_ID},
        #\${SNAP_OVERLAY_ID},
        #\${SNAP_OVERLAY_ID} *,
        #\${DOCK_CTX_MENU_ID},
        #\${DOCK_CTX_MENU_ID} button,
        #\${DOCK_ID} .gk-dock-badge {
          transition: none !important;
          animation: none !important;
        }
      }
      html[data-gk-hidden="1"] *,
      html[data-gk-hidden="1"] *::before,
      html[data-gk-hidden="1"] *::after {
        animation-play-state: paused !important;
      }
    \`;
    document.head.appendChild(style);
  }

  function spawnHeart(x, y) {
    const h = document.createElement('div');
    h.className = 'gk-heart-pop';
    h.textContent = '💖';
    h.style.left = x + 'px';
    h.style.top = y + 'px';
    document.body.appendChild(h);
    setTimeout(() => h.remove(), 900);
  }

  function isElementVisible(el) {
    if (!el || !el.isConnected) return false;
    const r = el.getBoundingClientRect();
    if (r.width < 120 || r.height < 40) return false;
    const cs = getComputedStyle(el);
    return cs.display !== 'none' && cs.visibility !== 'hidden' && cs.opacity !== '0';
  }

  function findComposerAnchor() {
    const byId = document.getElementById('antigravity.agentSidePanelInputBox');
    if (isElementVisible(byId)) return byId;

    const composers = document.querySelectorAll('.surface-composer, .surface-composer-card');
    for (const c of composers) {
      if (isElementVisible(c)) {
        const r = c.getBoundingClientRect();
        if (r.top > window.innerHeight * 0.45 && r.width >= 260) return c;
      }
    }

    const inputs = document.querySelectorAll('textarea, [contenteditable="true"], [role="textbox"]');
    for (const inp of inputs) {
      if (!isElementVisible(inp)) continue;
      let cur = inp;
      let best = null;
      for (let i = 0; i < 8 && cur && cur !== document.body; i++) {
        const r = cur.getBoundingClientRect();
        if (r.width >= 260 && r.height >= 55 && r.height <= 360 && r.bottom > window.innerHeight - 160) {
          best = cur;
        }
        cur = cur.parentElement;
      }
      if (best) return best;
    }
    return null;
  }

  function ensureDock() {
    ensureStyle();
    let dock = document.getElementById(DOCK_ID);
    if (dock) return dock;

    dock = document.createElement('div');
    dock.id = DOCK_ID;
    dock.setAttribute('data-gk-dock-mode', resolveHostSlotRenderer('composer-dock', 'classic-dock'));
    dock.classList.add('is-hidden');
    if (collapsed) dock.classList.add('is-collapsed');

    dock.innerHTML = \`
      <div class="gk-dock-cat" title="点击摸头 💖 · 按住自由拖动（右键可锁定/归位）">
        <img class="gk-dock-sprite" alt="gemineko" />
      </div>
      <div class="gk-dock-badge">
        <div class="gk-dock-badge-body">
          <div class="gk-top-row">
            <span class="gk-phase">编排模式</span>
            <span class="gk-action">思考中</span>
          </div>
          <div class="gk-sub-row">
            <span class="gk-title-chip"></span>
            <span class="gk-model">gemini-4-neon</span>
            <span class="gk-tool"></span>
          </div>
        </div>
        <button type="button" class="gk-dock-theme-btn" title="基米窝主题与彩蛋快切">🎨</button>
        <button type="button" class="gk-collapse-btn" title="展开/收起状态标签">\${collapsed ? '›' : '‹'}</button>
      </div>
    \`;

    const catEl = dock.querySelector('.gk-dock-cat');
    const themeBtn = dock.querySelector('.gk-dock-theme-btn');
    const collapseBtn = dock.querySelector('.gk-collapse-btn');

    dock.addEventListener('click', (e) => {
      if (Date.now() < suppressNextClickUntil) {
        suppressNextClickUntil = 0;
        e.preventDefault();
        e.stopPropagation();
      }
    }, true);

    catEl.addEventListener('click', (e) => {
      if (Date.now() < suppressNextClickUntil) {
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      e.stopPropagation();
      spawnHeart(e.clientX - 8, e.clientY - 14);
      themeSuite?.onDockPoke?.(latestState.role || 'neon', e.clientX, e.clientY, catEl);
    });

    themeBtn?.addEventListener('mouseenter', () => {
      themeSuite?.openMiniBar?.(themeBtn);
    });
    themeBtn?.addEventListener('mouseleave', () => {
      themeSuite?.scheduleCloseMiniBar?.(260);
    });
    themeBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      themeSuite?.toggleMiniBar?.(themeBtn);
    });

    collapseBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      collapsed = !collapsed;
      dock.classList.toggle('is-collapsed', collapsed);
      const isRight = dock.classList.contains('is-right');
      collapseBtn.textContent = isRight ? (collapsed ? '‹' : '›') : (collapsed ? '›' : '‹');
      try { localStorage.setItem(COLLAPSE_PREF_KEY, collapsed ? '1' : '0'); } catch {}
      scheduleSync();
    });

    bindDockDragInteractions(dock);

    document.body.appendChild(dock);
    if (typeof ResizeObserver === 'function') {
      if (dockResizeObserver) dockResizeObserver.disconnect();
      dockResizeObserver = new ResizeObserver(() => scheduleSync());
      dockResizeObserver.observe(dock);
    }
    renderDockState();
    return dock;
  }

  function normalizeLocalDockConfig(raw) {
    const d = raw && typeof raw === 'object' ? raw : {};
    return {
      side: d.side === 'right' ? 'right' : 'left',
      catSize: Math.max(52, Math.min(140, Math.round(Number(d.catSize) || 100))),
      badgeScale: Math.max(85, Math.min(150, Math.round(Number(d.badgeScale) || 120))),
      sidecarAvatarSize: Math.max(44, Math.min(112, Math.round(Number(d.sidecarAvatarSize) || 64))),
      locked: Boolean(d.locked),
      position: gkDockGeo.normalizeDockPosition(d.position),
    };
  }

  function getHostDockConfig() {
    let localParsed = null;
    try {
      const raw = localStorage.getItem('gemineko_host_dock_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') localParsed = parsed;
      }
    } catch {}
    const fromApi = window.__GEMINEKO_THEME_API__?.getDockConfig?.();
    if (fromApi && typeof fromApi === 'object') {
      return normalizeLocalDockConfig({
        ...fromApi,
        locked: typeof fromApi.locked === 'boolean' ? fromApi.locked : Boolean(localParsed?.locked),
        position: fromApi.position !== undefined ? fromApi.position : (localParsed?.position ?? null),
      });
    }
    if (localParsed) return normalizeLocalDockConfig(localParsed);
    return normalizeLocalDockConfig(null);
  }

  function persistHostDockPatch(dockPatch) {
    const cur = getHostDockConfig();
    const nextDock = normalizeLocalDockConfig({
      ...cur,
      ...(dockPatch && typeof dockPatch === 'object' ? dockPatch : {}),
    });
    try {
      localStorage.setItem('gemineko_host_dock_v1', JSON.stringify(nextDock));
    } catch {}
    if (typeof window.__GEMINEKO_DOCK_CONFIG_BRIDGE__?.patchDock === 'function') {
      try {
        const patched = window.__GEMINEKO_DOCK_CONFIG_BRIDGE__.patchDock(nextDock, { skipDockApiSync: true });
        if (patched) return patched;
      } catch {}
    }
    try {
      const curCfg = window.__GEMINEKO_THEME_API__?.getConfig?.() || latestThemeConfig || INITIAL_THEME_CONFIG || {};
      window.__GEMINEKO_THEME_API__?.applyConfig?.({ ...curCfg, dock: nextDock });
    } catch {}
    try {
      fetch(SERVER + '/api/theme/config', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Sidecar-Token': SIDE_TOKEN,
        },
        body: JSON.stringify({ dock: nextDock }),
      }).catch(() => {});
    } catch {}
    try {
      window.dispatchEvent(new CustomEvent('gemineko:dock-config-updated', { detail: nextDock }));
    } catch {}
    return nextDock;
  }

  const DOCK_SNOOZE_DURATION_MS = 30000;
  let dragState = null;
  let dragMoveRaf = 0;
  let suppressNextClickUntil = 0;
  let dockCtxMenuOpen = false;
  let dockSnoozeUntilMs = 0;
  let dockSnoozeTimer = null;

  function isDockSnoozed(nowMs = Date.now()) {
    return dockSnoozeUntilMs > 0 && nowMs < dockSnoozeUntilMs;
  }

  function clearDockSnoozeState(resetStyles = false) {
    if (dockSnoozeTimer) {
      clearTimeout(dockSnoozeTimer);
      dockSnoozeTimer = null;
    }
    dockSnoozeUntilMs = 0;
    if (resetStyles) {
      const dock = document.getElementById(DOCK_ID);
      if (dock) {
        dock.classList.remove('is-snoozed');
        dock.style.removeProperty('pointer-events');
      }
    }
  }

  /**
   * 纯内存态暂避挂件（默认 30 秒），不修改任何持久化配置：
   * 立即隐藏挂件与状态胶囊并让出指针交互，收起关联气泡/贴纸并通知推理星穹重定位。
   */
  function snoozeDock(durationMs = DOCK_SNOOZE_DURATION_MS) {
    if (stopped) return false;
    const ms = Number.isFinite(Number(durationMs)) && Number(durationMs) > 0
      ? Math.round(Number(durationMs))
      : DOCK_SNOOZE_DURATION_MS;
    cancelActiveDrag(true);
    closeDockContextMenu();
    if (dockSnoozeTimer) {
      clearTimeout(dockSnoozeTimer);
      dockSnoozeTimer = null;
    }
    dockSnoozeUntilMs = Date.now() + ms;

    const dock = document.getElementById(DOCK_ID);
    if (dock) {
      dock.classList.add('is-hidden', 'is-snoozed');
      dock.style.pointerEvents = 'none';
    }
    themeSuite?.dismissSpeechBubble?.();
    try {
      document.querySelectorAll('.gk-speech-bubble').forEach((n) => n.remove());
    } catch {}
    memeEngine?.dismissFinishSticker?.(true);
    modelReasoningEngine?.reposition?.();

    dockSnoozeTimer = setTimeout(() => {
      dockSnoozeTimer = null;
      dockSnoozeUntilMs = 0;
      if (stopped) return;
      // 境界守护：若暂避期间已切换为 native/禁用或挂件已被销毁，到期绝不得强行复活
      if (resolveHostSlotRenderer('composer-dock', 'classic-dock') === 'native') {
        syncDockPosition();
        return;
      }
      const curDock = document.getElementById(DOCK_ID);
      if (!curDock || !curDock.isConnected) {
        return;
      }
      curDock.classList.remove('is-snoozed');
      curDock.style.removeProperty('pointer-events');
      syncDockPosition();
      modelReasoningEngine?.reposition?.();
    }, ms);
    return true;
  }

  function applyDockSideVisual(dock, isRight, isLocked) {
    if (!dock) return;
    dock.classList.toggle('is-right', Boolean(isRight));
    if (typeof isLocked === 'boolean') {
      dock.classList.toggle('is-locked', isLocked);
    }
    const lockedNow = typeof isLocked === 'boolean' ? isLocked : dock.classList.contains('is-locked');
    const catEl = dock.querySelector('.gk-dock-cat');
    if (catEl) {
      const nextTitle = lockedNow
        ? '点击摸头 💖（位置已锁定 · 右键可解锁）'
        : '点击摸头 💖 · 按住自由拖动（右键可锁定/归位）';
      if (catEl.title !== nextTitle) catEl.title = nextTitle;
    }
    const collapseBtn = dock.querySelector('.gk-collapse-btn');
    if (collapseBtn) {
      const nextGlyph = isRight ? (collapsed ? '‹' : '›') : (collapsed ? '›' : '‹');
      if (collapseBtn.textContent !== nextGlyph) collapseBtn.textContent = nextGlyph;
    }
  }

  function syncLinkedOverlaysToDock(dock) {
    modelReasoningEngine?.reposition?.();
    if (!dock || !dock.isConnected || dock.classList.contains('is-hidden')) return;
    const catEl = dock.querySelector('.gk-dock-cat') || dock;
    const cr = catEl.getBoundingClientRect ? catEl.getBoundingClientRect() : null;
    if (!cr || cr.width < 12 || cr.height < 12) return;
    const vw = window.innerWidth || 1280;
    const vh = window.innerHeight || 800;

    const bubble = document.querySelector('.gk-speech-bubble');
    if (bubble && bubble.isConnected) {
      const bw = Math.ceil(bubble.offsetWidth || bubble.getBoundingClientRect?.().width || 180);
      const bh = Math.ceil(bubble.offsetHeight || bubble.getBoundingClientRect?.().height || 40);
      const pos = gkOverlayHelpers.computeFloatingPosition({
        anchorRect: cr,
        floatingRect: { width: bw, height: bh },
        viewport: { width: vw, height: vh },
        preferredPlacement: 'top',
        offset: 12,
        padding: 12,
      });
      bubble.style.left = pos.left + 'px';
      bubble.style.top = pos.top + 'px';
      bubble.classList.toggle('is-below', pos.placement === 'bottom');
      const anchorX = Math.max(12, Math.min(vw - 12, cr.left + cr.width / 2));
      const tailX = Math.max(16, Math.min(Math.max(16, bw - 16), Math.round(anchorX - pos.left)));
      bubble.style.setProperty('--gk-tail-x', tailX + 'px');
    }

    const finishToast = document.getElementById('gemineko-meme-finish-toast');
    if (finishToast && finishToast.isConnected) {
      const tw = Math.ceil(finishToast.offsetWidth || finishToast.getBoundingClientRect?.().width || 180);
      const th = Math.ceil(finishToast.offsetHeight || finishToast.getBoundingClientRect?.().height || 120);
      const pos = gkOverlayHelpers.computeFloatingPosition({
        anchorRect: cr,
        floatingRect: { width: tw, height: th },
        viewport: { width: vw, height: vh },
        preferredPlacement: 'top',
        offset: 10,
        padding: 12,
      });
      finishToast.style.left = pos.left + 'px';
      finishToast.style.top = pos.top + 'px';
    }
  }

  function ensureSnapOverlay() {
    let overlay = document.getElementById(SNAP_OVERLAY_ID);
    if (overlay) return overlay;
    overlay = document.createElement('div');
    overlay.id = SNAP_OVERLAY_ID;
    overlay.setAttribute('data-gemineko-own', '1');
    overlay.setAttribute('aria-hidden', 'true');
    overlay.innerHTML =
      '<div class="gk-snap-grid"></div>' +
      '<div class="gk-snap-cross gk-snap-cross-x"></div>' +
      '<div class="gk-snap-cross gk-snap-cross-y"></div>' +
      '<div class="gk-snap-guide gk-snap-guide-v"></div>' +
      '<div class="gk-snap-guide gk-snap-guide-h"></div>' +
      '<div class="gk-snap-tag gk-snap-tag-v"></div>' +
      '<div class="gk-snap-tag gk-snap-tag-h"></div>' +
      '<div class="gk-snap-hud">' +
        '<span class="gk-snap-hud-state"></span>' +
        '<span class="gk-snap-hud-coords"></span>' +
        '<span class="gk-snap-hud-hint">Alt 微调 · Esc 取消</span>' +
      '</div>';
    document.body?.appendChild(overlay);
    return overlay;
  }

  function hideSnapOverlay() {
    const overlay = document.getElementById(SNAP_OVERLAY_ID);
    if (!overlay) return;
    overlay.classList.remove('is-visible');
    overlay.removeAttribute('data-snap-mode');
    overlay.querySelector('.gk-snap-guide-v')?.classList.remove('is-active');
    overlay.querySelector('.gk-snap-guide-h')?.classList.remove('is-active');
    overlay.querySelector('.gk-snap-tag-v')?.classList.remove('is-active');
    overlay.querySelector('.gk-snap-tag-h')?.classList.remove('is-active');
  }

  function updateSnapOverlay(snapped, drag) {
    if (!snapped || !drag) return;
    const overlay = ensureSnapOverlay();
    overlay.classList.toggle('is-dark', isHostDarkTheme());
    overlay.setAttribute('data-snap-mode', snapped.mode || 'grid');
    overlay.classList.add('is-visible');

    const vw = window.innerWidth || 1280;
    const vh = window.innerHeight || 800;
    const crossXPos = snapped.snappedX ? snapped.snappedX.linePos : Math.round(snapped.left + drag.dockW / 2);
    const crossYPos = snapped.snappedY ? snapped.snappedY.linePos : Math.round(snapped.top + drag.dockH / 2);

    const crossX = overlay.querySelector('.gk-snap-cross-x');
    const crossY = overlay.querySelector('.gk-snap-cross-y');
    if (crossX) crossX.style.transform = 'translate3d(' + crossXPos + 'px, 0, 0)';
    if (crossY) crossY.style.transform = 'translate3d(0, ' + crossYPos + 'px, 0)';

    const guideV = overlay.querySelector('.gk-snap-guide-v');
    const tagV = overlay.querySelector('.gk-snap-tag-v');
    if (guideV && tagV) {
      if (snapped.snappedX) {
        const gx = Math.round(snapped.snappedX.linePos);
        guideV.style.transform = 'translate3d(' + gx + 'px, 0, 0)';
        guideV.classList.add('is-active');
        tagV.textContent = snapped.snappedX.label || '';
        const tagW = tagV.offsetWidth || 72;
        const tagX = Math.max(8, Math.min(vw - tagW - 8, gx + 8 > vw - tagW - 8 ? gx - tagW - 8 : gx + 8));
        const tagY = Math.max(12, Math.min(vh - 34, snapped.top > 56 ? snapped.top - 26 : snapped.top + drag.dockH + 8));
        tagV.style.transform = 'translate3d(' + Math.round(tagX) + 'px, ' + Math.round(tagY) + 'px, 0)';
        tagV.classList.add('is-active');
      } else {
        guideV.classList.remove('is-active');
        tagV.classList.remove('is-active');
      }
    }

    const guideH = overlay.querySelector('.gk-snap-guide-h');
    const tagH = overlay.querySelector('.gk-snap-tag-h');
    if (guideH && tagH) {
      if (snapped.snappedY) {
        const gy = Math.round(snapped.snappedY.linePos);
        guideH.style.transform = 'translate3d(0, ' + gy + 'px, 0)';
        guideH.classList.add('is-active');
        tagH.textContent = snapped.snappedY.label || '';
        const tagW = tagH.offsetWidth || 72;
        const tagX = Math.max(8, Math.min(vw - tagW - 8, snapped.left + drag.dockW + 10 <= vw - tagW - 8 ? snapped.left + drag.dockW + 10 : snapped.left - tagW - 10));
        const tagY = Math.max(10, Math.min(vh - 30, gy - 24 < 10 ? gy + 6 : gy - 24));
        tagH.style.transform = 'translate3d(' + Math.round(tagX) + 'px, ' + Math.round(tagY) + 'px, 0)';
        tagH.classList.add('is-active');
      } else {
        guideH.classList.remove('is-active');
        tagH.classList.remove('is-active');
      }
    }

    const hud = overlay.querySelector('.gk-snap-hud');
    const hudState = overlay.querySelector('.gk-snap-hud-state');
    const hudCoords = overlay.querySelector('.gk-snap-hud-coords');
    if (hud && hudState && hudCoords) {
      if (snapped.mode === 'free') {
        hudState.textContent = '✨ 自由微调';
      } else if (snapped.mode === 'guide' && Array.isArray(snapped.activeGuides) && snapped.activeGuides.length > 0) {
        hudState.textContent = '🧲 ' + snapped.activeGuides.map((g) => g.label).join(' · ');
      } else {
        hudState.textContent = '🧲 16px 网格';
      }
      hudCoords.textContent = 'X:' + snapped.left + ' Y:' + snapped.top;
      const hudW = Math.ceil(hud.offsetWidth || 228);
      const hudH = Math.ceil(hud.offsetHeight || 28);
      const hudPos = gkOverlayHelpers.computeFloatingPosition({
        anchorRect: {
          left: snapped.left,
          top: snapped.top,
          width: drag.dockW,
          height: drag.dockH,
          right: snapped.left + drag.dockW,
          bottom: snapped.top + drag.dockH,
        },
        floatingRect: { width: hudW, height: hudH },
        viewport: { width: vw, height: vh },
        preferredPlacement: 'top',
        offset: 10,
        padding: 12,
      });
      hud.style.transform = 'translate3d(' + hudPos.left + 'px, ' + hudPos.top + 'px, 0)';
    }
  }

  function closeDockContextMenu() {
    if (!dockCtxMenuOpen) {
      const stale = document.getElementById(DOCK_CTX_MENU_ID);
      if (stale) stale.classList.remove('is-open');
      return;
    }
    dockCtxMenuOpen = false;
    window.removeEventListener('pointerdown', onDockCtxOutsidePointer, true);
    window.removeEventListener('keydown', onDockCtxKeyDown, true);
    window.removeEventListener('blur', closeDockContextMenu);
    window.removeEventListener('resize', closeDockContextMenu);
    const menu = document.getElementById(DOCK_CTX_MENU_ID);
    if (menu) menu.classList.remove('is-open');
  }

  function onDockCtxOutsidePointer(e) {
    const menu = document.getElementById(DOCK_CTX_MENU_ID);
    if (!menu || !e.target || typeof e.target.closest !== 'function' || !e.target.closest('#' + DOCK_CTX_MENU_ID)) {
      closeDockContextMenu();
    }
  }

  function onDockCtxKeyDown(e) {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      closeDockContextMenu();
    }
  }

  function openDockContextMenu(clientX, clientY) {
    const hostCtx = document.getElementById('gemineko-context-menu');
    if (hostCtx) hostCtx.classList.remove('is-open');
    let menu = document.getElementById(DOCK_CTX_MENU_ID);
    if (!menu) {
      menu = document.createElement('div');
      menu.id = DOCK_CTX_MENU_ID;
      menu.setAttribute('data-gemineko-own', '1');
      menu.setAttribute('aria-label', '立绘挂件菜单');
      menu.addEventListener('click', (ev) => {
        const btn = ev.target && typeof ev.target.closest === 'function' ? ev.target.closest('button[data-dock-act]') : null;
        if (!btn) return;
        ev.preventDefault();
        ev.stopPropagation();
        const act = btn.getAttribute('data-dock-act');
        closeDockContextMenu();
        if (act === 'toggle-lock') {
          const cur = getHostDockConfig();
          const nextLocked = !cur.locked;
          if (nextLocked) cancelActiveDrag(true);
          persistHostDockPatch({ locked: nextLocked });
          syncDockPosition();
          themeSuite?.showSpeechBubble?.(nextLocked ? '🔒 已锁定挂件位置，摸头彩蛋仍可用喵~' : '🔓 已解锁，按住挂件即可自由拖动并网格吸附喵~', 2200);
        } else if (act === 'reset-pos') {
          cancelActiveDrag(false);
          persistHostDockPatch({ position: null });
          syncDockPosition();
          themeSuite?.showSpeechBubble?.('↺ 已归位到输入栏默认停靠位置喵~', 2000);
        } else if (act === 'snooze-30s') {
          snoozeDock(DOCK_SNOOZE_DURATION_MS);
        }
      });
      document.body?.appendChild(menu);
    }

    const cfgNow = getHostDockConfig();
    const isLocked = Boolean(cfgNow.locked);
    const isDefault = !cfgNow.position;
    menu.classList.toggle('is-dark', isHostDarkTheme());
    menu.innerHTML =
      '<button type="button" data-dock-act="toggle-lock">' +
        (isLocked ? '🔓 解锁自由拖动' : '🔒 锁定当前位置') +
      '</button>' +
      '<button type="button" data-dock-act="reset-pos"' + (isDefault ? ' data-is-default="1"' : '') + '>' +
        '↺ 归位到默认停靠' +
      '</button>' +
      '<button type="button" data-dock-act="snooze-30s">' +
        '⏳ 暂时隐藏 30 秒' +
      '</button>';

    menu.classList.add('is-open');
    const vw = window.innerWidth || 1280;
    const vh = window.innerHeight || 800;
    const mw = Math.ceil(menu.offsetWidth || 200);
    const mh = Math.ceil(menu.offsetHeight || 116);
    const left = Math.max(8, Math.min(Math.max(8, vw - mw - 8), Math.round(clientX)));
    const top = Math.max(8, Math.min(Math.max(8, vh - mh - 8), Math.round(clientY)));
    menu.style.left = left + 'px';
    menu.style.top = top + 'px';

    if (!dockCtxMenuOpen) {
      dockCtxMenuOpen = true;
      window.addEventListener('pointerdown', onDockCtxOutsidePointer, true);
      window.addEventListener('keydown', onDockCtxKeyDown, true);
      window.addEventListener('blur', closeDockContextMenu);
      window.addEventListener('resize', closeDockContextMenu);
    }
  }

  function detachActiveDragListeners() {
    window.removeEventListener('pointermove', onDockDragPointerMove, true);
    window.removeEventListener('pointerup', onDockDragPointerUp, true);
    window.removeEventListener('pointercancel', onDockDragCancelEvent, true);
    window.removeEventListener('keydown', onDockDragKeyEvent, true);
    window.removeEventListener('keyup', onDockDragKeyEvent, true);
    window.removeEventListener('blur', onDockDragCancelEvent);
  }

  function updateActiveDragPosition() {
    if (!dragState || !dragState.dragging) return;
    const dock = document.getElementById(DOCK_ID);
    if (!dock || !dock.isConnected) {
      cancelActiveDrag(false);
      return;
    }
    const rawLeft = dragState.startDockLeft + (dragState.lastClientX - dragState.startClientX);
    const rawTop = dragState.startDockTop + (dragState.lastClientY - dragState.startClientY);
    const snapped = gkDockGeo.computeSnappedDockPosition({
      rawLeft,
      rawTop,
      dockSize: { width: dragState.dockW, height: dragState.dockH },
      viewport: { width: window.innerWidth || 1280, height: window.innerHeight || 800 },
      composerRect: dragState.composerRect,
      altKey: Boolean(dragState.altKey),
    });
    const nextIsRight = gkDockGeo.shouldDockFlipRight({
      left: snapped.left,
      dockWidth: dragState.dockW,
      viewportWidth: window.innerWidth || 1280,
      composerRect: dragState.composerRect,
      currentIsRight: dragState.currentIsRight,
    });
    dragState.currentLeft = snapped.left;
    dragState.currentTop = snapped.top;
    dragState.lastSnapped = snapped;
    if (dock.style.left !== snapped.left + 'px') dock.style.left = snapped.left + 'px';
    if (dock.style.top !== snapped.top + 'px') dock.style.top = snapped.top + 'px';
    if (nextIsRight !== dragState.currentIsRight) {
      dragState.currentIsRight = nextIsRight;
      applyDockSideVisual(dock, nextIsRight, false);
    }
    updateSnapOverlay(snapped, dragState);
    syncLinkedOverlaysToDock(dock);
  }

  function cancelActiveDrag(restorePos = true) {
    if (dragMoveRaf) {
      cancelAnimationFrame(dragMoveRaf);
      dragMoveRaf = 0;
    }
    if (!dragState) {
      hideSnapOverlay();
      return;
    }
    const st = dragState;
    dragState = null;
    detachActiveDragListeners();
    if (st.dragging) {
      suppressNextClickUntil = Date.now() + 260;
    }
    try {
      if (st.captureEl && typeof st.captureEl.hasPointerCapture === 'function' && st.captureEl.hasPointerCapture(st.pointerId)) {
        st.captureEl.releasePointerCapture(st.pointerId);
      }
    } catch {}
    hideSnapOverlay();
    const dock = document.getElementById(DOCK_ID);
    if (dock) {
      dock.classList.remove('is-dragging');
      if (restorePos && st.dragging) {
        dock.style.left = st.startDockLeft + 'px';
        dock.style.top = st.startDockTop + 'px';
        applyDockSideVisual(dock, st.startIsRight, Boolean(getHostDockConfig().locked));
        syncLinkedOverlaysToDock(dock);
      }
    }
  }

  function onDockDragPointerMove(e) {
    if (!dragState || e.pointerId !== dragState.pointerId) return;
    dragState.lastClientX = e.clientX;
    dragState.lastClientY = e.clientY;
    dragState.altKey = Boolean(e.altKey);

    if (!dragState.dragging) {
      if (!gkDockGeo.hasExceededDragThreshold(dragState.startClientX, dragState.startClientY, e.clientX, e.clientY, 6)) {
        return;
      }
      const dock = document.getElementById(DOCK_ID);
      if (!dock || dock.classList.contains('is-hidden')) {
        cancelActiveDrag(false);
        return;
      }
      dragState.dragging = true;
      dock.classList.add('is-dragging');
      document.getElementById('gemineko-dock-minibar')?.classList.remove('is-open');
      if (smoothFollowRaf) {
        cancelAnimationFrame(smoothFollowRaf);
        smoothFollowRaf = 0;
        smoothFollowDeadline = 0;
        smoothStableFrames = 0;
      }
      const dr = dock.getBoundingClientRect();
      if (dr.width > 20 && dr.height > 20) {
        dragState.dockW = Math.ceil(dr.width);
        dragState.dockH = Math.ceil(dr.height);
      }
      const anchor = findComposerAnchor();
      const cr = anchor ? anchor.getBoundingClientRect() : null;
      dragState.composerRect = (cr && cr.width >= 120 && cr.height >= 40)
        ? { left: cr.left, top: cr.top, right: cr.right, bottom: cr.bottom, width: cr.width, height: cr.height }
        : null;
      try {
        dragState.captureEl?.setPointerCapture?.(dragState.pointerId);
      } catch {}
    }

    e.preventDefault();
    if (!dragMoveRaf) {
      dragMoveRaf = requestAnimationFrame(() => {
        dragMoveRaf = 0;
        if (stopped || !dragState || !dragState.dragging) return;
        updateActiveDragPosition();
      });
    }
  }

  function onDockDragPointerUp(e) {
    if (!dragState || e.pointerId !== dragState.pointerId) return;
    if (!dragState.dragging) {
      cancelActiveDrag(false);
      return;
    }
    if (dragMoveRaf) {
      cancelAnimationFrame(dragMoveRaf);
      dragMoveRaf = 0;
    }
    dragState.lastClientX = e.clientX;
    dragState.lastClientY = e.clientY;
    dragState.altKey = Boolean(e.altKey);
    updateActiveDragPosition();

    suppressNextClickUntil = Date.now() + 260;
    const finalLeft = dragState.currentLeft;
    const finalTop = dragState.currentTop;
    const finalDockW = dragState.dockW;
    const finalDockH = dragState.dockH;
    const finalComposerRect = dragState.composerRect;
    const finalSnapped = dragState.lastSnapped;

    cancelActiveDrag(false);

    const encodedPos = gkDockGeo.encodeDockPosition({
      left: finalLeft,
      top: finalTop,
      dockSize: { width: finalDockW, height: finalDockH },
      viewport: { width: window.innerWidth || 1280, height: window.innerHeight || 800 },
      composerRect: finalComposerRect,
      snappedX: finalSnapped?.snappedX || null,
      snappedY: finalSnapped?.snappedY || null,
    });
    persistHostDockPatch({ position: encodedPos });
    syncDockPosition();
    const dock = document.getElementById(DOCK_ID);
    if (dock) syncLinkedOverlaysToDock(dock);
  }

  function onDockDragKeyEvent(e) {
    if (!dragState) return;
    if (e.type === 'keydown' && e.key === 'Escape') {
      if (dragState.dragging) {
        e.preventDefault();
        e.stopPropagation();
      }
      cancelActiveDrag(true);
      return;
    }
    if (e.key === 'Alt') {
      const nextAlt = e.type === 'keydown';
      if (dragState.altKey !== nextAlt) {
        dragState.altKey = nextAlt;
        if (dragState.dragging) {
          updateActiveDragPosition();
        }
      }
    }
  }

  function onDockDragCancelEvent() {
    if (dragState) {
      cancelActiveDrag(true);
    }
  }

  function bindDockDragInteractions(dock) {
    if (!dock || dock.dataset.gkDragBound === '1') return;
    dock.dataset.gkDragBound = '1';

    dock.addEventListener('pointerdown', (e) => {
      if (stopped || e.button !== 0) return;
      if (!e.target || typeof e.target.closest !== 'function') return;
      if (e.target.closest('button, a, input, textarea, select')) return;
      if (!e.target.closest('.gk-dock-cat, .gk-dock-badge')) return;
      if (dock.classList.contains('is-hidden')) return;
      const dockCfg = getHostDockConfig();
      if (dockCfg.locked) return;

      closeDockContextMenu();
      if (dragState) cancelActiveDrag(false);

      const dr = dock.getBoundingClientRect();
      const anchor = findComposerAnchor();
      const cr = anchor ? anchor.getBoundingClientRect() : null;
      const startLeft = Math.round(dr.left);
      const startTop = Math.round(dr.top);
      const startIsRight = dock.classList.contains('is-right');

      dragState = {
        pointerId: e.pointerId,
        captureEl: dock,
        startClientX: e.clientX,
        startClientY: e.clientY,
        lastClientX: e.clientX,
        lastClientY: e.clientY,
        startDockLeft: startLeft,
        startDockTop: startTop,
        startIsRight,
        currentLeft: startLeft,
        currentTop: startTop,
        currentIsRight: startIsRight,
        dockW: Math.ceil(dr.width || lastDockW || 180),
        dockH: Math.ceil(dr.height || lastDockH || 100),
        composerRect: (cr && cr.width >= 120 && cr.height >= 40)
          ? { left: cr.left, top: cr.top, right: cr.right, bottom: cr.bottom, width: cr.width, height: cr.height }
          : null,
        dragging: false,
        lastSnapped: null,
        altKey: Boolean(e.altKey),
      };

      window.addEventListener('pointermove', onDockDragPointerMove, true);
      window.addEventListener('pointerup', onDockDragPointerUp, true);
      window.addEventListener('pointercancel', onDockDragCancelEvent, true);
      window.addEventListener('keydown', onDockDragKeyEvent, true);
      window.addEventListener('keyup', onDockDragKeyEvent, true);
      window.addEventListener('blur', onDockDragCancelEvent);
    });

    dock.addEventListener('contextmenu', (e) => {
      if (stopped || e.shiftKey || e.altKey) return;
      if (!e.target || typeof e.target.closest !== 'function') return;
      if (!e.target.closest('.gk-dock-cat, .gk-dock-badge')) return;
      if (dragState) cancelActiveDrag(true);
      e.preventDefault();
      e.stopPropagation();
      openDockContextMenu(e.clientX, e.clientY);
    });
  }

  const onDockConfigUpdated = () => {
    if (!stopped) syncDockPosition();
  };

  window.__GEMINEKO_DOCK_API__ = {
    syncPosition: () => {
      if (!stopped) syncDockPosition();
    },
    resetPosition: () => {
      if (stopped) return;
      cancelActiveDrag(false);
      closeDockContextMenu();
      persistHostDockPatch({ position: null });
      syncDockPosition();
    },
    setLocked: (v) => {
      if (stopped) return false;
      const nextLocked = Boolean(v);
      if (nextLocked) cancelActiveDrag(true);
      persistHostDockPatch({ locked: nextLocked });
      syncDockPosition();
      return nextLocked;
    },
    isLocked: () => Boolean(getHostDockConfig().locked),
    snooze: (ms) => snoozeDock(ms),
    isSnoozed: () => isDockSnoozed(),
  };

  const NATIVE_OVERLAY_SEL = '[role="menu"], [role="listbox"], [role="dialog"], [role="alertdialog"], [aria-modal="true"], [data-radix-popper-content-wrapper], [data-floating-ui-portal], [data-state="open"][role]';
  const SELF_OVERLAY_SEL = '#' + DOCK_ID + ', #' + SNAP_OVERLAY_ID + ', #' + DOCK_CTX_MENU_ID + ', #gemineko-dock-minibar, #gemineko-privacy-ws-toggle, #gemineko-privacy-ws-showcase, #gemineko-context-menu, #gemineko-meme-picker, #gemineko-home-stage, #gemineko-corner-watermark, #gemineko-reasoning-slider-pop, #gemineko-telemetry-deck-trigger, #gemineko-telemetry-deck-panel, #gemineko-telemetry-home-bridge, #gemineko-telemetry-chrono-hud, #gemineko-telemetry-archive-drawer, #gemineko-telemetry-tooltip, [data-gk-td-injected="1"]';

  function hasBlockingNativeOverlay(dockBox) {
    const els = document.querySelectorAll(NATIVE_OVERLAY_SEL);
    for (let i = 0; i < els.length; i++) {
      const el = els[i];
      if (!el || !el.isConnected) continue;
      if (el.closest && el.closest(SELF_OVERLAY_SEL)) continue;
      if (el.querySelector && el.querySelector('#' + DOCK_ID)) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 24 || r.height < 24) continue;
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) < 0.05) continue;
      const role = el.getAttribute('role') || '';
      const isModal = role === 'dialog' || role === 'alertdialog' || el.getAttribute('aria-modal') === 'true';
      if (isModal && r.width > 200 && r.height > 120) return true;
      if (!(r.right < dockBox.left - 6 || r.left > dockBox.right + 6 || r.bottom < dockBox.top - 6 || r.top > dockBox.bottom + 6)) {
        return true;
      }
    }
    return false;
  }

  function resolveHostSlotRenderer(slotKey, fallbackRenderer) {
    const cfgObj = window.__GEMINEKO_THEME_API__?.getConfig?.() || latestThemeConfig || INITIAL_THEME_CONFIG || {};
    const pack = cfgObj?.activeWidgetPacks?.[slotKey];
    const rawId = String(cfgObj?.widgetSlots?.[slotKey] || pack?.id || '').trim().toLowerCase();
    if (rawId === 'native') return 'native';
    // 官方内置包 ID 优先映射，防止旧版 Sidecar 缓存将新渲染器降级回默认
    if (slotKey === 'composer-dock') {
      if (rawId === 'official-dock-mini-cat') return 'mini-cat';
      if (rawId === 'official-dock-classic') return 'classic-dock';
    }
    if (slotKey === 'inline-cat') {
      if (rawId === 'official-ic-minimal-avatar') return 'minimal-avatar';
      if (rawId === 'official-ic-sprite-badge') return 'sprite-badge';
    }
    if (slotKey === 'telemetry-deck') {
      if (rawId === 'official-td-holo-cone' || rawId === 'official-td-astral-orrery' || rawId === 'astral-orrery' || rawId === 'holo-cone') return 'holo-cone';
      if (rawId === 'official-td-holo-prism' || rawId === 'official-td-neko-bridge' || rawId === 'neko-bridge' || rawId === 'holo-prism') return 'holo-prism';
      if (rawId === 'official-td-holo-nebula' || rawId === 'official-td-chronograph-hud' || rawId === 'chronograph-hud' || rawId === 'holo-nebula') return 'holo-nebula';
      if (rawId === 'official-td-archive-console' || rawId === 'archive-console') return 'archive-console';
    }
    if (pack && typeof pack.renderer === 'string' && pack.renderer) {
      if (slotKey === 'telemetry-deck') {
        if (pack.renderer === 'astral-orrery') return 'holo-cone';
        if (pack.renderer === 'neko-bridge') return 'holo-prism';
        if (pack.renderer === 'chronograph-hud') return 'holo-nebula';
      }
      return pack.renderer;
    }
    return fallbackRenderer;
  }

  function syncDockPosition(opts = {}) {
    if (stopped) return;
    const fastFollow = Boolean(opts && opts.skipHeavyOverlayCheck);
    const dockRenderer = resolveHostSlotRenderer('composer-dock', 'classic-dock');
    if (dockRenderer === 'native') {
      cancelActiveDrag(false);
      closeDockContextMenu();
      const oldDock = document.getElementById(DOCK_ID);
      if (oldDock) {
        if (dockResizeObserver) {
          dockResizeObserver.disconnect();
          dockResizeObserver = null;
        }
        oldDock.remove();
      }
      lastDockW = 0;
      lastDockH = 0;
      modelReasoningEngine?.reposition?.();
      return;
    }
    if (isDockSnoozed()) {
      if (dragState) cancelActiveDrag(true);
      closeDockContextMenu();
      const snoozedDock = document.getElementById(DOCK_ID);
      if (snoozedDock) {
        snoozedDock.classList.add('is-hidden', 'is-snoozed');
        snoozedDock.style.pointerEvents = 'none';
      }
      modelReasoningEngine?.reposition?.();
      return;
    }
    const dock = ensureDock();
    const modeChanged = dock.getAttribute('data-gk-dock-mode') !== dockRenderer;
    if (modeChanged) {
      dock.setAttribute('data-gk-dock-mode', dockRenderer);
      lastDockW = 0;
      lastDockH = 0;
      renderDockState();
      scheduleSync();
    }
    const dockCfg = getHostDockConfig();
    if (!fastFollow) {
      dock.classList.toggle('is-dark', isHostDarkTheme());
    }
    dock.classList.toggle('is-locked', Boolean(dockCfg.locked));

    const anchor = (fastFollow && isElementVisible(currentAnchor)) ? currentAnchor : findComposerAnchor();
    if (anchor && anchor !== currentAnchor) {
      if (anchorResizeObserver) anchorResizeObserver.disconnect();
      if (layoutResizeObserver) layoutResizeObserver.disconnect();
      currentAnchor = anchor;
      if (typeof ResizeObserver === 'function') {
        const onPaneOrAnchorResized = (durationMs) => {
          if (stopped || document.hidden || reenteringResizeSync) return;
          reenteringResizeSync = true;
          try {
            syncDockPosition({ skipHeavyOverlayCheck: true });
          } finally {
            reenteringResizeSync = false;
          }
          startSmoothDockFollow(durationMs);
        };
        anchorResizeObserver = new ResizeObserver(() => onPaneOrAnchorResized(360));
        anchorResizeObserver.observe(anchor);
        layoutResizeObserver = new ResizeObserver(() => onPaneOrAnchorResized(520));
        const observed = new Set([anchor]);
        const observeSafe = (node) => {
          if (!node || node.nodeType !== 1 || node === document.body || node === document.documentElement || observed.has(node)) return;
          observed.add(node);
          layoutResizeObserver.observe(node);
        };
        const mainView = anchor.closest ? anchor.closest('[data-testid="conversation-view"], .agy-home, main') : null;
        if (mainView) observeSafe(mainView);
        let curLayout = anchor.parentElement;
        for (let lvl = 0; lvl < 12 && curLayout && curLayout !== document.body && curLayout !== document.documentElement; lvl += 1) {
          observeSafe(curLayout);
          const sibParent = curLayout.parentElement;
          if (sibParent && sibParent !== document.body && sibParent.children && sibParent.children.length > 1 && sibParent.children.length <= 8) {
            for (let si = 0; si < sibParent.children.length; si += 1) {
              observeSafe(sibParent.children[si]);
            }
          }
          curLayout = sibParent;
        }
      }
    } else if (!anchor && currentAnchor && !currentAnchor.isConnected) {
      if (anchorResizeObserver) anchorResizeObserver.disconnect();
      if (layoutResizeObserver) layoutResizeObserver.disconnect();
      currentAnchor = null;
    }

    if (!anchor) {
      if (dragState) cancelActiveDrag(true);
      closeDockContextMenu();
      dock.classList.add('is-hidden');
      modelReasoningEngine?.reposition?.();
      return;
    }

    // 空白首页迎宾舞台或活跃 ask_question 提问舞台出现时自动隐藏小猫 Dock，并同步清理残留收工贴纸，消除重叠
    // 当首页迎宾舞台处于 native 极简轻入口条模式（挂在输入框下方）时不遮挡输入框上方，允许小猫独立显示
    const homeStage = document.getElementById('gemineko-home-stage');
    if (homeStage && homeStage.isConnected && !homeStage.classList.contains('is-native-bar')) {
      const hr = homeStage.getBoundingClientRect();
      if (hr.width > 60 && hr.height > 20) {
        if (dragState) cancelActiveDrag(true);
        closeDockContextMenu();
        dock.classList.add('is-hidden');
        memeEngine?.dismissFinishSticker?.();
        modelReasoningEngine?.reposition?.();
        return;
      }
    }
    const askStage = document.querySelector('[data-gk-ask-stage="1"]');
    if (askStage && askStage.isConnected && askStage.offsetHeight > 40) {
      if (dragState) cancelActiveDrag(true);
      closeDockContextMenu();
      dock.classList.add('is-hidden');
      memeEngine?.dismissFinishSticker?.();
      modelReasoningEngine?.reposition?.();
      return;
    }

    const r = anchor.getBoundingClientRect();
    if (r.width < 120 || r.top < 80 || r.bottom > window.innerHeight + 40) {
      if (dragState) cancelActiveDrag(true);
      closeDockContextMenu();
      dock.classList.add('is-hidden');
      modelReasoningEngine?.reposition?.();
      return;
    }

    if (dragState && dragState.dragging) {
      return;
    }

    const isViewportAnchored = Boolean(dockCfg.position && dockCfg.position.anchor === 'viewport');
    dock.setAttribute('data-gk-composer-constrained', isViewportAnchored ? '0' : '1');
    dock.style.setProperty('--gk-composer-w', Math.round(r.width) + 'px');
    const dr = dock.getBoundingClientRect();
    const measuredW = Math.ceil(dr.width || dock.offsetWidth || 0);
    const measuredH = Math.ceil(dr.height || dock.offsetHeight || 0);
    const baseCatSize = dockCfg.catSize || 100;
    const fallbackDockH = dockRenderer === 'mini-cat' ? Math.ceil(baseCatSize * 0.78) : baseCatSize;
    const dockW = measuredW > 20 ? measuredW : lastDockW;
    const dockH = measuredH > 20 ? measuredH : (lastDockH || fallbackDockH);
    const vw = window.innerWidth || 1280;
    const vh = window.innerHeight || 800;
    const composerRect = {
      left: r.left,
      top: r.top,
      right: r.right,
      bottom: r.bottom,
      width: r.width,
      height: r.height,
    };
    const decoded = gkDockGeo.decodeDockPosition({
      position: dockCfg.position,
      side: dockCfg.side,
      dockSize: { width: dockW, height: dockH },
      viewport: { width: vw, height: vh },
      composerRect,
      padding: 8,
    });
    if (!decoded) {
      dock.classList.add('is-hidden');
      modelReasoningEngine?.reposition?.();
      return;
    }

    const left = decoded.left;
    const top = decoded.top;
    const isRight = decoded.isDefault
      ? (dockCfg.side === 'right' || (left + dockW >= vw - 16 && left > vw * 0.35))
      : gkDockGeo.shouldDockFlipRight({
          left,
          dockWidth: dockW,
          viewportWidth: vw,
          composerRect,
          currentIsRight: dock.classList.contains('is-right'),
        });
    applyDockSideVisual(dock, isRight, Boolean(dockCfg.locked));

    const dockBox = { left, top, right: left + dockW, bottom: top + dockH };

    const nowMs = Date.now();
    let blocked = cachedBlockingOverlay;
    if (!fastFollow || nowMs - lastBlockingOverlayCheckAt >= 120) {
      blocked = hasBlockingNativeOverlay(dockBox);
      cachedBlockingOverlay = blocked;
      lastBlockingOverlayCheckAt = nowMs;
    }
    if (blocked) {
      dock.classList.add('is-hidden');
      modelReasoningEngine?.reposition?.();
      return;
    }

    if (measuredW > 20 && measuredH > 20) {
      lastDockW = measuredW;
      lastDockH = measuredH;
    }
    if (dock.style.left !== left + 'px') dock.style.left = left + 'px';
    if (dock.style.top !== top + 'px') dock.style.top = top + 'px';
    dock.classList.remove('is-hidden');
    syncLinkedOverlaysToDock(dock);
  }

  function actionClassFor(action) {
    if (action === 'editing') return 'gk-act-editing';
    if (action === 'reading') return 'gk-act-reading';
    if (action === 'running') return 'gk-act-running';
    if (action === 'asking') return 'gk-act-asking';
    if (action === 'idle') return 'gk-act-idle';
    return 'gk-act-thinking';
  }

  function actionSparkFor(action) {
    if (action === 'editing') return '⌨️';
    if (action === 'reading') return '🔍';
    if (action === 'running') return '⚡';
    if (action === 'asking') return '❓';
    if (action === 'idle') return '💤';
    return '✨';
  }

  function sanitizeSpriteFile(rawFile, role, action) {
    const safeRole = /^(neon|hydrogen|helium|carbon|claude|gpt)$/.test(String(role || '')) ? String(role) : 'neon';
    const rawAct = String(action || '').toLowerCase();
    const safeAct = /^(thinking|reading|editing|running|asking|idle)$/.test(rawAct)
      ? rawAct
      : (latestState.active ? 'thinking' : 'idle');
    const clean = String(rawFile || '').trim();
    if (/^(neon|hydrogen|helium|carbon|claude|gpt)-(thinking|reading|editing|running|asking|idle)\.png$/i.test(clean)) {
      return clean.toLowerCase();
    }
    return \`\${safeRole}-\${safeAct}.png\`;
  }

  function getHostSpriteQuality() {
    const apiQ = String(window.__GEMINEKO_THEME_API__?.getSpriteQuality?.() || '');
    if (apiQ === '384' || apiQ === '512' || apiQ === '1024') return apiQ;
    try {
      const lsQ = String(localStorage.getItem('gemineko_host_sprite_q_v1') || '');
      if (lsQ === '384' || lsQ === '512' || lsQ === '1024') return lsQ;
    } catch {}
    return '1024';
  }

  function getHostSkinParam() {
    const cfgObj = window.__GEMINEKO_THEME_API__?.getConfig?.() || latestThemeConfig || INITIAL_THEME_CONFIG || {};
    const s = String(cfgObj?.voice?.activeSkin || 'default').trim().toLowerCase();
    if (!s || s === 'default') return '';
    const sv = s === 'custom' && Number(cfgObj?.updatedAt || 0) > 0 ? '&sv=' + encodeURIComponent(String(cfgObj.updatedAt)) : '';
    return '&skin=' + encodeURIComponent(s) + sv;
  }

  function bindImgFallback(imgEl, role) {
    if (!imgEl) return;
    const safeRole = /^(neon|hydrogen|helium|carbon|claude|gpt)$/.test(String(role || '')) ? String(role) : 'neon';
    imgEl.dataset.gkRole = safeRole;
    if (imgEl.dataset.gkErrBound === '1') return;
    imgEl.dataset.gkErrBound = '1';
    imgEl.addEventListener('error', () => {
      if (imgEl.dataset.gkFallback === '1') return;
      imgEl.dataset.gkFallback = '1';
      const curRole = /^(neon|hydrogen|helium|carbon|claude|gpt)$/.test(String(imgEl.dataset.gkRole || latestState.role || ''))
        ? String(imgEl.dataset.gkRole || latestState.role)
        : 'neon';
      imgEl.src = \`\${SERVER}/gemineko-sprites/\${curRole}-thinking.png?q=\${getHostSpriteQuality()}\${getHostSkinParam()}&v=0.9.0\`;
    });
  }

  function getActiveSpriteUrl() {
    const role = latestState.role || 'neon';
    const act = latestState.action || (latestState.active ? 'thinking' : 'idle');
    const spriteName = sanitizeSpriteFile(latestState.spriteFile, role, act);
    return \`\${SERVER}/gemineko-sprites/\${spriteName}?q=\${getHostSpriteQuality()}\${getHostSkinParam()}&v=0.9.0\`;
  }

  const formatDockModelDisplay = ${formatDockModelDisplay.toString()};
  const formatDockToolDisplay = ${formatDockToolDisplay.toString()};
  const parseHostSelectedModel = ${parseHostSelectedModel.toString()};
  const resolveEffectiveDockActivity = ${resolveEffectiveDockActivity.toString()};

  function hasHostCancelButton() {
    return Boolean(document.querySelector('[data-testid="input-cancel-button"], [data-testid="stop-button"]'));
  }

  function readHostSelectedModel() {
    const tryElement = (el) => {
      if (!el || !el.isConnected) return null;
      const candidates = [
        el.getAttribute && el.getAttribute('title'),
        el.getAttribute && el.getAttribute('aria-label'),
        el.textContent,
      ];
      for (let i = 0; i < candidates.length; i += 1) {
        const parsed = parseHostSelectedModel(candidates[i]);
        if (parsed) return parsed;
      }
      return null;
    };
    const trigger = document.querySelector('[data-testid="model-selector-trigger"]');
    const direct = tryElement(trigger);
    if (direct) return direct;
    const anchor = findComposerAnchor();
    if (anchor) {
      const nodes = anchor.querySelectorAll('button, [role="combobox"]');
      for (let i = 0; i < nodes.length; i += 1) {
        const el = nodes[i];
        if (!el || (el.closest && el.closest('#' + DOCK_ID))) continue;
        const parsed = tryElement(el);
        if (parsed) return parsed;
      }
    }
    return null;
  }

  function buildEffectiveSig(st) {
    return [
      st.conversationId || '',
      st.role || '',
      st.model || '',
      st.action || '',
      st.phase || '',
      st.active ? '1' : '0',
      st.lastTool || '',
      st.spriteFile || '',
      st.turnSignature || '',
      st.turnCompleted ? '1' : '0',
      st.errorSeq || '',
      String(st.contextRatio ?? ''),
      String(st.quotaState || ''),
      String(st.quotaResetAt || ''),
    ].join('|');
  }

  function reconcileDockActivity(forceNotify = false) {
    if (stopped) return;
    const hostSelected = readHostSelectedModel();
    const observedModel = hostSelected?.model || '';
    if (!hostModelInitialized) {
      if (observedModel) {
        lastObservedHostModel = observedModel;
        hostModelInitialized = true;
      }
    } else if (observedModel && observedModel !== lastObservedHostModel) {
      lastObservedHostModel = observedModel;
      lastHostModelSwitchAt = Date.now();
    }
    const nextState = resolveEffectiveDockActivity(rawActivityState, hostSelected, {
      hasDomCancelButton: hasHostCancelButton(),
      hostModelSwitchedAt: lastHostModelSwitchAt,
    });
    const wasActive = Boolean(latestState.active);
    const nextSig = buildEffectiveSig(nextState);
    const sigChanged = nextSig !== lastEffectiveSig;
    if (forceNotify || sigChanged) {
      lastEffectiveSig = nextSig;
      latestState = nextState;
      renderDockState();
      syncActiveStatusSprite();
      themeSuite?.onActivityUpdate?.(latestState);
      if (wasActive && !latestState.active) {
        // 本轮生成结束时补一次完整工作台同步，确保历史微控件/收尾状态 100% 对齐
        themeSuite?.onDomChanged?.({ convOnly: false });
      }
      if (sigChanged) {
        voiceEngine?.onActivity?.(latestState);
        telemetryDeckEngine?.onActivity?.(latestState);
      }
    }
  }

  function renderDockState() {
    if (resolveHostSlotRenderer('composer-dock', 'classic-dock') === 'native') return;
    const dock = document.getElementById(DOCK_ID);
    if (!dock) return;
    if (isDockSnoozed()) {
      dock.classList.add('is-hidden', 'is-snoozed');
      dock.style.pointerEvents = 'none';
    }
    const img = dock.querySelector('img.gk-dock-sprite');
    const phaseEl = dock.querySelector('.gk-phase');
    const actionEl = dock.querySelector('.gk-action');
    const modelEl = dock.querySelector('.gk-model');
    const toolEl = dock.querySelector('.gk-tool');

    bindImgFallback(img, latestState.role);
    const spinoActive = dock.classList.contains('gk-egg-spino-active');
    const nextSrc = getActiveSpriteUrl();
    if (!spinoActive && img.getAttribute('data-src') !== nextSrc) {
      img.dataset.gkFallback = '0';
      img.setAttribute('data-src', nextSrc);
      img.src = nextSrc;
    }
    const actCls = actionClassFor(latestState.action);
    const nextImgCls = 'gk-dock-sprite ' + actCls;
    if (!spinoActive && img.className !== nextImgCls) img.className = nextImgCls;

    const nextPhaseText = latestState.phaseLabel || '编排模式';
    if (!spinoActive && phaseEl.textContent !== nextPhaseText) phaseEl.textContent = nextPhaseText;
    const nextPhaseCls = 'gk-phase ' + (latestState.phase === 'executor' ? 'is-executor' : latestState.phase === 'idle' ? 'is-idle' : '');
    if (phaseEl.className !== nextPhaseCls) phaseEl.className = nextPhaseCls;

    const nextActText = latestState.actionLabel || '思考中';
    if (!spinoActive && actionEl.textContent !== nextActText) actionEl.textContent = nextActText;

    const titleEl = dock.querySelector('.gk-title-chip');
    const subRowEl = dock.querySelector('.gk-sub-row');
    const titleTxt = String((window.__GEMINEKO_THEME_API__?.getConfig?.() || latestThemeConfig || INITIAL_THEME_CONFIG)?.voice?.activeTitle || '').trim();
    const hasTitle = Boolean(titleTxt);
    dock.classList.toggle('has-title', hasTitle);
    if (titleEl) {
      titleEl.classList.toggle('is-visible', hasTitle);
      const nextTitleText = hasTitle ? '👑 ' + titleTxt : '';
      if (titleEl.textContent !== nextTitleText) {
        titleEl.textContent = nextTitleText;
      }
      if (titleEl.title !== titleTxt) titleEl.title = titleTxt;
    }

    const fullModel = String(latestState.model || 'gemini-4-neon').replace(/-preview$/i, '');
    const isEnglish = window.__GEMINEKO_I18N_API__?.resolveEffectiveStyle?.() === 'off';
    const displayModel = formatDockModelDisplay(fullModel, latestState.role, isEnglish);
    if (modelEl.textContent !== displayModel) modelEl.textContent = displayModel;
    if (modelEl.title !== fullModel) modelEl.title = fullModel;

    const rawTool = String(latestState.lastTool || '').trim();
    const shortTool = formatDockToolDisplay(rawTool);
    const nextTool = hasTitle
      ? (shortTool ? \`· \${shortTool}\` : (isEnglish ? '· Gemineko' : '· 基米窝'))
      : (shortTool ? \`· \${shortTool}\` : '');
    if (toolEl.textContent !== nextTool) toolEl.textContent = nextTool;
    const nextToolTitle = rawTool || (hasTitle ? fullModel : '');
    if (toolEl.title !== nextToolTitle) toolEl.title = nextToolTitle;
    if (subRowEl) {
      subRowEl.classList.toggle('is-empty', !hasTitle && !displayModel && !nextTool);
    }
  }

  function isInsideChecklistOrCard(el, scope) {
    if (!el) return false;
    if (el.closest('ol, ul, li, [role="list"], [role="listitem"], [data-testid="changed-files-card"], [data-testid="artifact-card"], [data-testid="bubble-artifact-card"]')) {
      return true;
    }
    if (el.closest('[data-testid="tool-group-collapsible"], [data-testid="thinking-collapsible-trigger"]')) {
      return false;
    }
    let cur = el.parentElement;
    for (let depth = 0; cur && cur !== scope && cur !== document.body && depth < 5; depth += 1) {
      try {
        const cs = getComputedStyle(cur);
        const bw = parseFloat(cs.borderTopWidth) || 0;
        const br = parseFloat(cs.borderRadius) || 0;
        if (bw >= 0.5 && cs.borderTopStyle !== 'none' && br >= 6) {
          const cr = cur.getBoundingClientRect();
          if (cr.height > 52) return true;
        }
      } catch {}
      cur = cur.parentElement;
    }
    return false;
  }

  function isHostCurrentlyGenerating() {
    return Boolean(
      latestState.active ||
      hasHostCancelButton()
    );
  }

  function getLatestTurnMinY(scope) {
    if (!scope) return 45;
    const bubbles = scope.querySelectorAll('[data-testid="user-message-bubble"], .agy-user-bubble');
    for (let i = bubbles.length - 1; i >= 0; i -= 1) {
      const br = bubbles[i].getBoundingClientRect();
      if (br.height > 0 && br.bottom >= 0) {
        return Math.max(45, br.bottom);
      }
    }
    return 45;
  }

  function syncActiveStatusSprite() {
    if (stopped) return;
    const inlineRenderer = resolveHostSlotRenderer('inline-cat', 'sprite-badge');
    if (inlineRenderer === 'native') {
      const stale = document.querySelectorAll('.' + INLINE_CLASS);
      if (stale.length > 0) {
        mutatingOwnDom = true;
        try {
          stale.forEach((el) => el.remove());
        } finally {
          try { domObserver?.takeRecords?.(); } catch {}
          mutatingOwnDom = false;
        }
      }
      return;
    }
    const scope = document.querySelector('[data-testid="conversation-view"]') || document.body;
    const anchor = findComposerAnchor();
    const maxY = anchor ? anchor.getBoundingClientRect().top - 4 : window.innerHeight - 60;
    const minActiveY = getLatestTurnMinY(scope);
    const generating = isHostCurrentlyGenerating();
    let bestCandidate = null;
    let bestTop = -Infinity;

    if (scope) {
      // 1. 强信号层：倒序扫描末尾最多 24 个原生加载指示器 / 流光文本（含收起态内嵌 shimmer 按钮，排除步骤清单与历史折叠条）
      const liveSignals = scope.querySelectorAll('[data-testid="status-loading-spinner"], [class*="animate-shimmer"]');
      const sigStart = Math.max(0, liveSignals.length - 24);
      for (let i = liveSignals.length - 1; i >= sigStart; i -= 1) {
        const sig = liveSignals[i];
        if (!sig || !sig.isConnected) continue;
        if (sig.closest('#' + DOCK_ID) || sig.closest('.' + INLINE_CLASS)) continue;
        if (sig.closest('code, pre, textarea, [contenteditable="true"], .monaco-editor')) continue;
        if (sig.closest('[data-testid="worked-for-collapsible"]')) continue;
        if (sig.closest('aside.bg-sidebar, [data-testid="conversation-row-sidebar"]')) continue;
        if (isInsideChecklistOrCard(sig, scope)) continue;

        const collapsibleBtn = sig.closest('[data-testid="tool-group-collapsible"], [data-testid="thinking-collapsible-trigger"]');
        const hostLine = sig.closest('div, span, p') || sig;
        const p = collapsibleBtn
          ? collapsibleBtn
          : (hostLine.parentElement && /flex/.test(getComputedStyle(hostLine.parentElement).display) && getComputedStyle(hostLine.parentElement).flexDirection !== 'column'
            ? hostLine.parentElement
            : hostLine);
        if (isInsideChecklistOrCard(p, scope)) continue;
        const pText = (p.textContent || '').trim();
        if (/[+-]\\d+\\s+[+-]\\d+/.test(pText)) continue;
        const r = p.getBoundingClientRect();
        if (r.width <= 0 || r.height <= 0 || r.height > 64) continue;
        if (r.bottom < 45 || r.top > maxY) continue;
        if (r.top > bestTop) {
          bestTop = r.top;
          bestCandidate = p;
        }
      }

      // 2. 专治收起态层：生成期间倒序直查最新一轮可见区内的活跃折叠按钮，越过最新一轮顶部立即早退（O(1)）
      if (!bestCandidate && generating) {
        const activeIngPattern = /^(?:(?:Thinking|Working|Running|Planning|Editing|Reading|Searching|Writing|Analyzing|Checking|Building|Testing|Installing|Fetching|Calling|Executing|Updating|Creating|Deleting|Inspecting|Listing|Viewing)\b|思考中|正在思考|猫脑|处理中|工作中|正在工作|认真干活|运行中|正在运行|飞速狂奔|规划中|正在规划|军师规划|分析中|正在分析|阅读中|正在读取|读取中|修改中|编辑中|正在编辑|改文件中|搜索中|正在搜索|查代码中|执行中|正在执行|构建中|正在构建|测试中|正在测试|安装中|正在安装|获取中|正在获取|更新中|正在更新|创建中|正在创建|删除中|正在删除|查看中|正在查看|列出中|正在列出)/i;
        const completedPastPattern = /^(?:(?:Thought|Worked|Edited|Read|Searched|Ran|Checked|Listed|Viewed|Created|Updated|Deleted|Finished|Completed)\b|猫猫打工|已工作|工作了|已思考|思考了|已修改|修改了|已编辑|编辑了|已读取|读取了|已搜索|搜索了|已运行|运行了|已检查|检查了|已列出|列出了|已查看|查看了|已创建|创建了|已更新|更新了|已删除|删除了|已完成|已探索|探索了|已分析|分析了)/i;
        const collapsibles = scope.querySelectorAll('[data-testid="tool-group-collapsible"], [data-testid="thinking-collapsible-trigger"]');
        let aboveLatestCount = 0;
        const colStart = Math.max(0, collapsibles.length - 32);
        for (let i = collapsibles.length - 1; i >= colStart; i -= 1) {
          const btn = collapsibles[i];
          if (!btn || !btn.isConnected) continue;
          if (btn.closest('#' + DOCK_ID) || btn.closest('.' + INLINE_CLASS)) continue;
          if (btn.closest('[data-testid="worked-for-collapsible"]')) continue;
          if (btn.closest('aside.bg-sidebar, [data-testid="conversation-row-sidebar"]')) continue;
          if (btn.closest('ol, ul, li, [role="list"], [role="listitem"]')) continue;

          const r = btn.getBoundingClientRect();
          if (r.width <= 0 || r.height <= 0 || r.height > 64) continue;
          if (r.bottom < Math.max(45, minActiveY - 12)) {
            aboveLatestCount += 1;
            if (aboveLatestCount >= 2) break;
            continue;
          }
          if (r.top < minActiveY - 12 || r.top > maxY) continue;

          const txt = (btn.textContent || '').trim();
          if (!txt || txt.length > 180) continue;
          if (/[+-]\\d+\\s+[+-]\\d+/.test(txt)) continue;

          const isOngoing = activeIngPattern.test(txt) || (!completedPastPattern.test(txt) && /(?:\\b\\d+[sm]\\b|\\d+\\s*(?:秒|分钟|分|小时))/.test(txt));
          if (!isOngoing) continue;

          if (r.top > bestTop) {
            bestTop = r.top;
            bestCandidate = btn;
            break;
          }
        }
      }

      // 3. 空闲期绝不滞留；生成期间做纯文本兜底并归并到外层折叠按钮（基于最新一轮 Y 区间，不做 220px 误杀）
      if (!bestCandidate && generating) {
        const activePattern = /^(?:Thinking(?:\\s+for\\s+\\d|\\s*\\d|$)|Working(?:\\b|\\s*$)|Running\\b|Planning\\b|Editing\\b|Reading\\b|Searching\\b|Writing\\b|思考中|正在思考|猫脑运转|猫脑高速运转|处理中|工作中|正在工作|认真干活|运行中|正在运行|飞速狂奔|规划中|正在规划|军师规划|分析中|正在分析|阅读中|正在读取|读取中|修改中|编辑中|正在编辑|改文件中|搜索中|正在搜索)/i;
        const walker = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT);
        const turnBubbles = scope.querySelectorAll('[data-testid="user-message-bubble"], .agy-user-bubble');
        if (turnBubbles.length > 0) {
          const lastTurnBubble = turnBubbles[turnBubbles.length - 1];
          if (lastTurnBubble && scope.contains(lastTurnBubble)) {
            walker.currentNode = lastTurnBubble;
          }
        }
        let node;
        let walkedNodes = 0;
        while ((node = walker.nextNode()) && walkedNodes < 600) {
          walkedNodes += 1;
          const txt = (node.nodeValue || '').trim();
          if (!txt || txt.length > 72 || !activePattern.test(txt)) continue;
          if (/[+-]\\d+\\s+[+-]\\d+/.test(txt)) continue;
          const p = node.parentElement;
          if (!p) continue;
          if (p.closest('#' + DOCK_ID) || p.closest('.' + INLINE_CLASS)) continue;
          if (p.closest('code, pre, textarea, [contenteditable="true"], .monaco-editor')) continue;
          if (p.closest('[data-testid="worked-for-collapsible"]')) continue;
          if (isInsideChecklistOrCard(p, scope)) continue;
          const btn = p.closest('button, summary');
          if (btn && /^(?:Worked for\\b|已工作|工作了|猫猫打工)/.test((btn.textContent || '').trim())) continue;

          const row = btn && btn.matches('[data-testid="tool-group-collapsible"], [data-testid="thinking-collapsible-trigger"]')
            ? btn
            : ((p.parentElement && /flex/.test(getComputedStyle(p.parentElement).display) && getComputedStyle(p.parentElement).flexDirection !== 'column')
              ? p.parentElement
              : p);
          const r = row.getBoundingClientRect();
          if (r.width <= 0 || r.height <= 0 || r.height > 64) continue;
          if (r.bottom < 45 || r.top < minActiveY - 12 || r.top > maxY) continue;

          if (r.top > bestTop) {
            bestTop = r.top;
            bestCandidate = row;
          }
        }
      }
    }

    // 防瞬态跳闪：若当前已挂载且仍处于活跃态，阻止因底部重绘瞬间向更上方历史区域大幅跳回（>90px）
    const existingWrap = document.querySelector('.' + INLINE_CLASS);
    if (generating && existingWrap && existingWrap.parentElement?.isConnected && bestCandidate && existingWrap.parentElement !== bestCandidate) {
      const prevTop = existingWrap.parentElement.getBoundingClientRect().top;
      if (bestTop < prevTop - 90) {
        return;
      }
    }

    // 清除不再活跃或非当前命中的历史挂件（加自变更保护，杜绝反馈触发 domObserver）
    mutatingOwnDom = true;
    try {
      document.querySelectorAll('.' + INLINE_CLASS).forEach((el) => {
        if (!bestCandidate || el.parentElement !== bestCandidate) {
          el.remove();
        }
      });

      if (!bestCandidate) return;

      let wrap = bestCandidate.querySelector('.' + INLINE_CLASS);
      if (!wrap) {
        wrap = document.createElement('span');
        wrap.className = INLINE_CLASS;
        wrap.setAttribute('data-gemineko-own', '1');
        wrap.innerHTML = '<img class="gk-inline-sprite" alt="" /><span class="gk-inline-spark"></span>';
        bestCandidate.prepend(wrap);
      }
      if (wrap.getAttribute('data-gk-inline-mode') !== inlineRenderer) {
        wrap.setAttribute('data-gk-inline-mode', inlineRenderer);
      }

      const spriteUrl = getActiveSpriteUrl();
      const effectiveAction = generating ? (latestState.action || 'thinking') : 'thinking';
      const img = wrap.querySelector('img.gk-inline-sprite');
      const spark = wrap.querySelector('.gk-inline-spark');
      bindImgFallback(img, latestState.role);
      if (img && img.getAttribute('data-src') !== spriteUrl) {
        img.dataset.gkFallback = '0';
        img.setAttribute('data-src', spriteUrl);
        img.src = spriteUrl;
      }
      const imgCls = 'gk-inline-sprite ' + actionClassFor(effectiveAction);
      if (img && img.className !== imgCls) img.className = imgCls;
      const sp = actionSparkFor(effectiveAction);
      if (spark && spark.textContent !== sp) spark.textContent = sp;
    } finally {
      try { domObserver?.takeRecords?.(); } catch {}
      mutatingOwnDom = false;
    }
  }

  function replaceOpenSwarmPillLogo(force = false) {
    if (!LOGO_URI) return;
    const now = Date.now();
    // 廉价复核：已命中的按钮仍连接且仍保留我们注入的 <img> 时直接 O(1) 返回；若 React 重渲染还原了 <svg> 则在冷却后自动重新替换
    const alreadyReplaced = Boolean(
      swarmPillEl && swarmPillEl.isConnected && swarmPillEl.querySelector('img[data-gemineko-own="1"]')
    );
    if (!force && (alreadyReplaced || now - lastSwarmPillScanAt < 1500)) return;
    lastSwarmPillScanAt = now;
    const roots = document.querySelectorAll('[data-testid="conversation-view"], [data-testid="title-menu-bar"], .agy-home');
    const containers = roots.length > 0 ? roots : [document];
    for (const root of containers) {
      const links = root.querySelectorAll('a, button');
      for (const node of links) {
        if (node.getAttribute('data-gemineko-pill') === '1' && node.querySelector('img[data-gemineko-own="1"]')) {
          swarmPillEl = node;
          return;
        }
        if (!/(?:Open the Swarm UI|打开基米窝面板|打开\\s*Swarm\\s*(?:界面|面板|UI)|打开蜂巢(?:界面|面板))/i.test(node.textContent || '')) continue;
        const svg = node.querySelector('svg');
        if (svg) {
          mutatingOwnDom = true;
          try {
            const img = document.createElement('img');
            img.src = LOGO_URI;
            img.setAttribute('data-gemineko-own', '1');
            img.style.width = '16px';
            img.style.height = '16px';
            img.style.borderRadius = '4px';
            img.style.verticalAlign = 'middle';
            img.style.marginRight = '4px';
            svg.replaceWith(img);
            node.setAttribute('data-gemineko-pill', '1');
            swarmPillEl = node;
          } finally {
            try { domObserver?.takeRecords?.(); } catch {}
            mutatingOwnDom = false;
          }
          return;
        }
      }
    }
    swarmPillEl = null;
  }

  function startSmoothDockFollow(durationMs = 520) {
    if (stopped || document.hidden) return;
    const now = typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now();
    smoothFollowDeadline = Math.max(smoothFollowDeadline, now + durationMs);
    smoothStableFrames = 0;
    if (smoothFollowRaf) return;
    const step = () => {
      smoothFollowRaf = 0;
      if (stopped || document.hidden) return;
      syncDockPosition({ skipHeavyOverlayCheck: true });
      if (currentAnchor && currentAnchor.isConnected) {
        const ar = currentAnchor.getBoundingClientRect();
        const sameRect =
          Math.abs(ar.left - smoothLastLeft) < 0.5 &&
          Math.abs(ar.top - smoothLastTop) < 0.5 &&
          Math.abs(ar.width - smoothLastWidth) < 0.5;
        smoothLastLeft = ar.left;
        smoothLastTop = ar.top;
        smoothLastWidth = ar.width;
        smoothStableFrames = sameRect ? smoothStableFrames + 1 : 0;
      } else {
        smoothStableFrames += 1;
      }
      const curNow = typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now();
      if (curNow < smoothFollowDeadline && smoothStableFrames < 4) {
        smoothFollowRaf = requestAnimationFrame(step);
      } else {
        smoothFollowDeadline = 0;
        smoothStableFrames = 0;
        syncDockPosition({ skipHeavyOverlayCheck: false });
      }
    };
    smoothFollowRaf = requestAnimationFrame(step);
  }

  const LAYOUT_TRANSITION_PROPS = new Set([
    'width',
    'min-width',
    'max-width',
    'flex-basis',
    'flex-grow',
    'margin-left',
    'margin-right',
    'padding-left',
    'padding-right',
    'left',
    'right',
    'transform',
    'grid-template-columns',
  ]);

  function onLayoutTransition(ev) {
    if (stopped || document.hidden) return;
    const prop = String(ev?.propertyName || '').toLowerCase();
    if (prop && !LAYOUT_TRANSITION_PROPS.has(prop)) return;
    const target = ev?.target;
    if (target && target.nodeType === 1) {
      if (target.id === DOCK_ID) return;
      if (typeof target.closest === 'function' && target.closest(SELF_OVERLAY_SEL)) return;
    }
    startSmoothDockFollow(520);
  }

  function scheduleSync(convOnly = false) {
    if (stopped) return;
    if (!convOnly) syncNeedsFull = true;
    if (syncRaf) return;
    syncRaf = requestAnimationFrame(() => {
      syncRaf = null;
      if (stopped) return;
      const runFull = syncNeedsFull;
      syncNeedsFull = false;
      reconcileDockActivity(false);
      syncDockPosition();
      syncActiveStatusSprite();
      if (runFull) {
        replaceOpenSwarmPillLogo(false);
        modelReasoningEngine?.refresh?.();
        telemetryDeckEngine?.refresh?.();
      }
    });
  }

  let livePreviewSeq = 0;
  let livePreviewTimer = null;
  let livePreviewPumpTimer = null;
  let lastLivePreviewSig = '';
  let lastLivePreviewStreaming = false;
  let lastLivePreviewSentAt = 0;

  function extractLiveAssistantPreviewText() {
    try {
      const scope = document.querySelector('[data-testid="conversation-view"]') || document.body;
      if (!scope) return { text: '', thinking: '' };

      // 定位最后一个用户气泡，只采集它之后的当前回复内容，避免混入上一轮旧回复
      const userBubbles = scope.querySelectorAll('[data-testid="user-message-bubble"], .agy-user-bubble');
      const lastUserBubble = userBubbles.length > 0 ? userBubbles[userBubbles.length - 1] : null;
      const isAfterLastUser = (el) => {
        if (!lastUserBubble) return true;
        if (lastUserBubble.contains(el)) return false;
        return Boolean(lastUserBubble.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING);
      };

      const excludedAncestorSelector =
        'aside.bg-sidebar, [data-testid="conversation-row-sidebar"], [data-testid="tool-group-collapsible"], [data-testid="thinking-collapsible-trigger"], [data-testid="worked-for-collapsible"], [data-testid="running-items-panel"], [data-testid="changed-files-card"], [data-testid*="tool-call"], [data-testid*="step-list"]';
      const pickLastValid = (selector) => {
        const list = scope.querySelectorAll(selector);
        for (let i = list.length - 1; i >= 0; i -= 1) {
          const el = list[i];
          if (!el || !el.isConnected) continue;
          if (typeof el.closest === 'function' && el.closest(SELF_MUTATION_SEL)) continue;
          if (typeof el.closest === 'function' && el.closest(excludedAncestorSelector)) continue;
          if (!isAfterLastUser(el)) continue;
          return el;
        }
        return null;
      };
      // 严禁直接选择顶层容器 [data-testid="agent-response"]（内含工具执行列表与步骤清单 DOM），只采真正的纯正文节点
      const targetEl =
        pickLastValid('[data-testid="planner-response-text"]') ||
        pickLastValid('[data-testid*="assistant"] .prose, .prose');
      if (!targetEl) return { text: '', thinking: '' };

      const clone = targetEl.cloneNode(true);
      clone.querySelectorAll(
        SELF_MUTATION_SEL +
          ', style, script, noscript, template, svg, button, [data-testid="tool-group-collapsible"], [data-testid="thinking-collapsible-trigger"], [data-testid="worked-for-collapsible"], [data-testid="running-items-panel"], [data-testid="changed-files-card"]',
      ).forEach((n) => n.remove());
      const rawText = String(clone.innerText || clone.textContent || '')
        .replace(/\\/\\*[\\s\\S]*?remark-github-blockquote-alert[\\s\\S]*?\\*\\/[\\s\\S]*$/i, '')
        .replace(/\\r\\n/g, '\\n')
        .replace(/\\n{3,}/g, '\\n\\n')
        .trim();
      if (
        !rawText ||
        /^@media\\s*\\(|^\\.markdown-alert\\b/i.test(rawText) ||
        /(?:AnalyzedAnalyzed|Edited[+-]\\d+[+-]\\d+|(?:Done|In progress|Not started)(?:Ran|Analyzed|Edited))/.test(rawText)
      ) {
        return { text: '', thinking: '' };
      }
      return { text: rawText.slice(0, 65000), thinking: '' };
    } catch {
      return { text: '', thinking: '' };
    }
  }

  function flushLiveStreamPreviewSync() {
    if (stopped || document.hidden) return;
    const convId = getCurrentConversationId();
    if (!convId || !/^[a-zA-Z0-9][a-zA-Z0-9_-]{7,79}$/.test(convId)) return;
    const generating = isHostCurrentlyGenerating();
    if (!generating && !lastLivePreviewStreaming) {
      return;
    }

    const { text, thinking } = extractLiveAssistantPreviewText();
    const streaming = Boolean(generating);
    const sig = convId + '|' + (streaming ? '1' : '0') + '|' + text + '|' + thinking;
    if (sig !== lastLivePreviewSig) {
      lastLivePreviewSig = sig;
      lastLivePreviewSentAt = Date.now();
      lastLivePreviewStreaming = streaming;
      livePreviewSeq += 1;
      try {
        fetch(SERVER + '/api/desktop/live-stream-chunk', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Sidecar-Token': SIDE_TOKEN,
          },
          body: JSON.stringify({
            conversationId: convId,
            text,
            thinking,
            streaming,
            seq: livePreviewSeq,
          }),
        }).catch(() => {});
      } catch {}
    } else if (!streaming) {
      lastLivePreviewStreaming = false;
    }

    if (streaming && !livePreviewPumpTimer) {
      livePreviewPumpTimer = setTimeout(() => {
        livePreviewPumpTimer = null;
        flushLiveStreamPreviewSync();
      }, 90);
    }
  }

  // ---- 桌面端「侧边栏快问（Side Question / 支线快问喵）」DOM 采集与手机续聊投递 ----
  let sideQuestionLastSyncAt = 0;

  function findSideQuestionPanelRoot() {
    try {
      const titleRe = /^(?:Side\s*Question|支线快问(?:喵)?|侧边快问|支线提问|侧边提问)$/i;
      const candidates = document.querySelectorAll('h1, h2, h3, h4, span, div, p');
      for (let i = 0; i < candidates.length; i += 1) {
        const el = candidates[i];
        if (!el || el.children.length > 2) continue;
        const txt = String(el.textContent || '').trim();
        if (!titleRe.test(txt)) continue;
        // 向上寻找包含输入框或消息流的独立侧栏根容器（绝不能命中主对话容器）
        let cur = el.parentElement;
        for (let depth = 0; depth < 8 && cur && cur !== document.body; depth += 1) {
          if (cur.querySelector('[data-testid="conversation-view"]')) break;
          const hasInput = Boolean(cur.querySelector('textarea, [contenteditable="true"], input[type="text"]'));
          const rect = cur.getBoundingClientRect?.();
          if (hasInput && rect && rect.width >= 220 && rect.width <= 760 && rect.height >= 160) {
            return cur;
          }
          cur = cur.parentElement;
        }
      }
    } catch {}
    return null;
  }

  function extractSideQuestionMessages(panel) {
    if (!panel) return [];
    const results = [];
    const seen = new Set();
    try {
      const blocks = panel.querySelectorAll(
        '[data-testid*="message"], [data-testid*="turn"], [data-message-role], .prose, .markdown-body, [class*="message"], [class*="bubble"]',
      );
      const list = blocks.length > 0 ? Array.from(blocks) : Array.from(panel.querySelectorAll('p, pre'));
      for (let i = 0; i < list.length; i += 1) {
        const node = list[i];
        if (!node || node.closest('textarea, [contenteditable="true"], button, header, nav')) continue;
        // 跳过包含其他命中块的外层父节点，防止重复采集
        if (blocks.length > 0 && Array.from(blocks).some((other) => other !== node && node.contains(other))) continue;
        const text = String(node.innerText || node.textContent || '').trim();
        if (!text || text.length < 2) continue;
        if (/^(?:Side\s*Question|支线快问(?:喵)?|侧边快问|支线提问|侧边提问|Ask a quick question.*|输入支线问题.*|New|Close|关闭)$/i.test(text)) continue;
        const sig = text.slice(0, 120);
        if (seen.has(sig)) continue;
        seen.add(sig);
        const attrRole = String(node.getAttribute('data-message-role') || node.getAttribute('data-testid') || node.className || '').toLowerCase();
        const role = /(?:user|human|prompt|question)/.test(attrRole) ? 'user' : 'assistant';
        results.push({ role, text: text.slice(0, 8000) });
      }
    } catch {}
    return results.slice(-40);
  }

  function dispatchTextToSideQuestionPanel(panel, text) {
    if (!panel || !text) return false;
    try {
      const input = panel.querySelector('textarea, [contenteditable="true"], input[type="text"]');
      if (!input) return false;
      input.focus();
      if (input.tagName === 'TEXTAREA' || input.tagName === 'INPUT') {
        const proto = input.tagName === 'TEXTAREA' ? window.HTMLTextAreaElement?.prototype : window.HTMLInputElement?.prototype;
        const setter = proto && Object.getOwnPropertyDescriptor(proto, 'value')?.set;
        if (setter) setter.call(input, text);
        else input.value = text;
        input.dispatchEvent(new Event('input', { bubbles: true }));
      } else {
        document.execCommand('selectAll', false);
        document.execCommand('insertText', false, text);
        input.dispatchEvent(new InputEvent('input', { bubbles: true, data: text }));
      }
      setTimeout(() => {
        try {
          const sendBtn = panel.querySelector('button[type="submit"], button[aria-label*="Send" i], button[aria-label*="发送"]');
          if (sendBtn && !sendBtn.disabled) {
            sendBtn.click();
          } else {
            input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true }));
          }
        } catch {}
      }, 60);
      return true;
    } catch {
      return false;
    }
  }

  function pollSideQuestionBridge() {
    if (stopped || document.hidden) return;
    const now = Date.now();
    if (now - sideQuestionLastSyncAt < 1100) return;
    const convId = getCurrentConversationId();
    if (!convId || !/^[a-zA-Z0-9][a-zA-Z0-9_-]{7,79}$/.test(convId)) return;
    sideQuestionLastSyncAt = now;
    const panel = findSideQuestionPanelRoot();
    const open = Boolean(panel);
    const messages = open ? extractSideQuestionMessages(panel) : [];
    const streaming = open && Boolean(panel.querySelector('[class*="spinner"], [class*="loading"], button[aria-label*="Stop" i], button[aria-label*="停止"]'));
    try {
      fetch(SERVER + '/api/desktop/side-question/sync', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Sidecar-Token': SIDE_TOKEN,
        },
        body: JSON.stringify({
          conversationId: convId,
          open,
          title: '支线快问喵',
          messages,
          streaming,
        }),
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          const pending = Array.isArray(data?.pendingSends) ? data.pendingSends : [];
          if (pending.length === 0) return;
          let targetPanel = findSideQuestionPanelRoot();
          if (!targetPanel) {
            // 若面板未打开，尝试自动点击「Side Question / 支线快问」按钮将其展开
            const btns = document.querySelectorAll('button, [role="button"]');
            for (let i = 0; i < btns.length; i += 1) {
              const t = String(btns[i].textContent || btns[i].getAttribute('aria-label') || '').trim();
              if (/^(?:Side\s*Question|支线快问(?:喵)?|侧边快问|支线提问|侧边提问)$/i.test(t)) {
                btns[i].click();
                break;
              }
            }
            setTimeout(() => {
              const p2 = findSideQuestionPanelRoot();
              if (p2) pending.forEach((item) => dispatchTextToSideQuestionPanel(p2, item.text));
            }, 260);
          } else {
            pending.forEach((item) => dispatchTextToSideQuestionPanel(targetPanel, item.text));
          }
        })
        .catch(() => {});
    } catch {}
  }

  const sideQuestionBridgeInterval = setInterval(pollSideQuestionBridge, 1400);

  function scheduleLiveStreamPreviewSync() {
    if (stopped || document.hidden) return;
    const generating = isHostCurrentlyGenerating();
    if (!generating && !lastLivePreviewStreaming) return;
    const elapsed = Date.now() - lastLivePreviewSentAt;
    if (elapsed >= 90) {
      if (livePreviewTimer) { clearTimeout(livePreviewTimer); livePreviewTimer = null; }
      flushLiveStreamPreviewSync();
      return;
    }
    if (livePreviewTimer) return;
    livePreviewTimer = setTimeout(() => {
      livePreviewTimer = null;
      flushLiveStreamPreviewSync();
    }, Math.max(16, 90 - elapsed));
  }

  function scheduleDomSync(convOnly = false) {
    if (stopped) return;
    if (convOnly || isHostCurrentlyGenerating() || lastLivePreviewStreaming) {
      scheduleLiveStreamPreviewSync();
    }
    if (!convOnly) domSyncNeedsFull = true;
    if (domSyncTimer) return;
    const delayMs = (convOnly && !domSyncNeedsFull && (latestState.active || isHostCurrentlyGenerating())) ? 360 : 180;
    domSyncTimer = setTimeout(() => {
      domSyncTimer = null;
      if (stopped) return;
      const isConvOnly = !domSyncNeedsFull;
      domSyncNeedsFull = false;
      scheduleSync(isConvOnly);
      themeSuite?.onDomChanged?.({ convOnly: isConvOnly });
      scheduleLiveStreamPreviewSync();
    }, delayMs);
  }

  function onScrollViewportChange(ev) {
    if (stopped || scrollDockRaf) return;
    const t = ev?.target;
    if (t && t !== document && t !== window && currentAnchor && typeof t.contains === 'function' && !t.contains(currentAnchor)) {
      return;
    }
    scrollDockRaf = requestAnimationFrame(() => {
      scrollDockRaf = null;
      if (!stopped) syncDockPosition();
    });
  }

  async function pollActivity() {
    if (stopped || document.hidden) return;
    if (pollTimer) { clearTimeout(pollTimer); pollTimer = null; }
    if (pollAbortCtrl) { try { pollAbortCtrl.abort(); } catch {} pollAbortCtrl = null; }
    const mySeq = ++pollSeq;
    const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
    pollAbortCtrl = ctrl;
    try {
      const convId = getCurrentConversationId();
      const qs = convId ? \`?conversationId=\${encodeURIComponent(convId)}\` : '';
      const res = await fetch(\`\${SERVER}/api/live-activity\${qs}\`, ctrl ? { signal: ctrl.signal } : undefined);
      if (stopped || mySeq !== pollSeq) return;
      if (res.ok) {
        hostConnFailCount = 0;
        window.__GEMINEKO_HOST_CONN_FAILS__ = 0;
        const data = await res.json();
        if (stopped || mySeq !== pollSeq) return;
        if (data && data.activity) {
          const nextConvId = String(data.activity.conversationId || '');
          const prevConvId = String(rawActivityState.conversationId || '');
          if (nextConvId !== prevConvId) {
            rawActivityState = {
              conversationId: nextConvId,
              active: false,
              role: 'neon',
              action: 'idle',
              actionLabel: '打盹摸鱼',
              phase: 'idle',
              phaseLabel: '待机中',
              model: 'gemini-4-neon',
              lastTool: '',
              contextTokens: 0,
              contextLimit: 500000,
              tokenRatio: 0,
              contextRatio: 0,
              quotaGroup: 'gemini',
              quotaState: 'ok',
              quotaSource: 'none',
              quotaResetAt: '',
              turnCompleted: false,
              spriteFile: 'neon-idle.png',
              ...data.activity,
            };
          } else {
            rawActivityState = { ...rawActivityState, ...data.activity };
          }
          reconcileDockActivity(true);
          scheduleLiveStreamPreviewSync();
        }
        recoverBrokenSprites();
      } else {
        hostConnFailCount = Math.min(hostConnFailCount + 1, 999);
        window.__GEMINEKO_HOST_CONN_FAILS__ = hostConnFailCount;
      }
    } catch (err) {
      if (!stopped && err?.name !== 'AbortError') {
        hostConnFailCount = Math.min(hostConnFailCount + 1, 999);
        window.__GEMINEKO_HOST_CONN_FAILS__ = hostConnFailCount;
      }
    }
    if (pollAbortCtrl === ctrl) pollAbortCtrl = null;
    if (stopped || mySeq !== pollSeq) return;
    syncDockPosition();
    if (!stopped && !document.hidden && mySeq === pollSeq) {
      pollTimer = setTimeout(pollActivity, ${POLL_INTERVAL_MS});
    }
  }

  const syncDocumentHiddenFlag = () => {
    try {
      document.documentElement.dataset.gkHidden = document.hidden ? '1' : '';
    } catch {}
  };
  const onVisibilityChange = () => {
    syncDocumentHiddenFlag();
    if (stopped) return;
    if (document.hidden) {
      cancelActiveDrag(true);
      closeDockContextMenu();
      pollSeq += 1;
      if (pollTimer) { clearTimeout(pollTimer); pollTimer = null; }
      if (pollAbortCtrl) { try { pollAbortCtrl.abort(); } catch {} pollAbortCtrl = null; }
      if (smoothFollowRaf) { cancelAnimationFrame(smoothFollowRaf); smoothFollowRaf = 0; }
      smoothFollowDeadline = 0;
      smoothStableFrames = 0;
    } else {
      if (!hostEventSource && typeof connectHostEventSource === 'function') {
        connectHostEventSource();
      }
      recoverBrokenSprites();
      pollActivity();
      scheduleSync();
    }
  };

  const onViewportChange = () => scheduleSync();
  const onOverlayTrigger = (ev) => {
    if (ev?.type === 'keydown' && ev.key !== 'Escape' && ev.key !== 'Enter') return;
    scheduleDomSync();
  };
  const onUrlCheck = () => {
    if (location.pathname !== lastPathname) {
      lastPathname = location.pathname;
      swarmPillEl = null;
      lastSwarmPillScanAt = 0;
      if (pollTimer) { clearTimeout(pollTimer); pollTimer = null; }
      pollActivity();
      i18nEngine?.rescan?.();
      themeSuite?.onRouteChange?.();
      telemetryDeckEngine?.onRouteChange?.();
      if (routeI18nTimer) clearTimeout(routeI18nTimer);
      routeI18nTimer = setTimeout(() => {
        routeI18nTimer = null;
        if (!stopped) i18nEngine?.rescan?.();
      }, 180);
      scheduleSync();
    }
  };

  ${i18nSnippet}
  ${memeSnippet}
  ${themeSnippet}
  ${eggsSnippet}
  ${startupSnippet}
  ${voiceSnippet}
  ${modelReasoningSnippet}
  ${telemetryDeckSnippet}

  let latestThemeConfig = INITIAL_THEME_CONFIG || {};
  let i18nEngine = null;
  let memeEngine = null;
  let eggEngine = null;
  let startupEngine = null;
  let voiceEngine = null;
  let modelReasoningEngine = null;
  let telemetryDeckEngine = null;
  let deferredBootTimer = null;
  let deferredMounted = false;
  const coldStartupRunning = Boolean(window.__GEMINEKO_COLD_STARTUP_ACTIVE__ && window.__GEMINEKO_STARTUP_PLAYING__);

  const themeSuite = initHostThemeSuite({
    server: SERVER,
    token: SIDE_TOKEN,
    dockId: DOCK_ID,
    getActivity: () => latestState,
    initialConfig: INITIAL_THEME_CONFIG,
    onConfigApplied: (nextCfg) => {
      if (nextCfg && typeof nextCfg === 'object') {
        latestThemeConfig = nextCfg;
      }
      i18nEngine?.applyConfig?.(nextCfg);
      memeEngine?.applyConfig?.(nextCfg);
      eggEngine?.applyConfig?.(nextCfg);
      startupEngine?.applyConfig?.(nextCfg);
      voiceEngine?.updateConfig?.(nextCfg);
      modelReasoningEngine?.applyConfig?.(nextCfg);
      telemetryDeckEngine?.applyConfig?.(nextCfg);
      if (deferredMounted) {
        renderDockState();
        syncActiveStatusSprite();
        syncDockPosition();
        scheduleSync();
      }
    },
    onLongTaskFinished: () => memeEngine?.triggerFinishSticker?.(),
    openMemePicker: (anchorEl) => memeEngine?.toggleMemePicker?.(anchorEl),
    replayStartup: (opts) => startupEngine?.replay?.({ ...(opts || {}), manual: true }),
  });

  startupEngine = initHostStartupEngine({
    server: SERVER,
    initialConfig: INITIAL_THEME_CONFIG,
    spawnStardust: themeSuite?.spawnStardust,
  });

  if (!coldStartupRunning) {
    startupEngine?.maybeAutoPlay?.();
  }

  const deferredSliceTimers = [];
  let visualMounted = false;
  let backgroundMounted = false;
  window.__GEMINEKO_HOST_VISUAL_READY__ = false;

  const scheduleDeferredSlice = (fn, delayMs) => {
    const tid = setTimeout(() => {
      if (!stopped) {
        try { fn(); } catch {}
      }
    }, delayMs);
    deferredSliceTimers.push(tid);
  };

  // 第一阶段（幕布下静默完成）：挂载全部用户可见 UI（主题已就位 -> 停靠小猫 -> 中文汉化 -> 模型/推理/表情控件）
  // 这样掀开幕布那一毫秒就是 100% 完整成品主题，绝不会出现“原版控件突然卡一下变形”
  const mountVisualEngines = (staggered = false) => {
    if (stopped || visualMounted) return;
    visualMounted = true;
    const step1 = () => {
      ensureStyle();
      if (resolveHostSlotRenderer('composer-dock', 'classic-dock') !== 'native') {
        ensureDock();
      }
      syncDockPosition();
      syncActiveStatusSprite();
      replaceOpenSwarmPillLogo(true);
    };
    const step2 = () => {
      const cfgNow = latestThemeConfig || INITIAL_THEME_CONFIG;
      i18nEngine = initHostI18nEngine(cfgNow);
    };
    const step3 = () => {
      const cfgNow = latestThemeConfig || INITIAL_THEME_CONFIG;
      memeEngine = initHostMemeEngine({
        server: SERVER,
        dockId: DOCK_ID,
        initialConfig: cfgNow,
      });
      modelReasoningEngine = initHostModelReasoningEngine({
        server: SERVER,
        token: SIDE_TOKEN,
        initialConfig: cfgNow,
        getActivity: () => latestState,
        showSpeechBubble: themeSuite?.showSpeechBubble,
        spawnStardust: themeSuite?.spawnStardust,
      });
      telemetryDeckEngine = initHostTelemetryDeckEngine({
        server: SERVER,
        token: SIDE_TOKEN,
        initialConfig: cfgNow,
        getActivity: () => latestState,
        getConversationId: getCurrentConversationId,
        showSpeechBubble: themeSuite?.showSpeechBubble,
      });
    };
    const markReady = () => {
      deferredMounted = true;
      window.__GEMINEKO_HOST_VISUAL_READY__ = true;
    };
    // 幕布下轻量首页图腾探测器：打破“动画等图腾 ↔ 图腾等 domObserver”的死锁，最多探 2.5s 自动销毁
    const startEmblemReadyProbe = () => {
      let probeTries = 0;
      const tickProbe = () => {
        if (stopped || !window.__GEMINEKO_STARTUP_PLAYING__) return;
        try { themeSuite?.onDomChanged?.(); } catch {}
        try { i18nEngine?.rescan?.(); } catch {}
        const hasEmblem = Boolean(document.getElementById('gemineko-home-emblem'));
        const hasConv = Boolean(document.querySelector('[data-testid="conversation-view"]'));
        if (hasEmblem || hasConv || ++probeTries >= 20) return;
        scheduleDeferredSlice(tickProbe, 120);
      };
      scheduleDeferredSlice(tickProbe, 80);
    };
    if (!staggered) {
      try { step1(); } catch {}
      try { step2(); } catch {}
      try { step3(); } catch {}
      markReady();
      return;
    }
    // 幕布盖着期间用 3 个 60ms 轻切片错峰装配，并用 finally 确保 __GEMINEKO_HOST_VISUAL_READY__ 100% 必达
    startEmblemReadyProbe();
    scheduleDeferredSlice(() => { try { step1(); } catch {} }, 50);
    scheduleDeferredSlice(() => { try { step2(); } catch {} }, 110);
    scheduleDeferredSlice(() => {
      try { step3(); } catch {}
      finally { markReady(); }
    }, 170);
  };

  // 第二阶段（涟漪特效结束后静默接入）：纯不可见的后台监听、语音、彩蛋与活动轮询，零视觉跳变、零帧抖动
  const mountBackgroundEngines = (delayMs = 0) => {
    if (stopped || backgroundMounted) return;
    backgroundMounted = true;
    if (deferredBootTimer) {
      clearTimeout(deferredBootTimer);
      deferredBootTimer = null;
    }
    const runBg = () => {
      const cfgNow = latestThemeConfig || INITIAL_THEME_CONFIG;
      voiceEngine = initHostVoiceRuntime({
        server: SERVER,
        sideToken: SIDE_TOKEN,
        initialConfig: cfgNow,
        showBubble: themeSuite?.showSpeechBubble,
      });
      eggEngine = initHostEasterEggs({
        server: SERVER,
        token: SIDE_TOKEN,
        dockId: DOCK_ID,
        initialConfig: cfgNow,
        getActivity: () => latestState,
        showSpeechBubble: themeSuite?.showSpeechBubble,
        spawnStardust: themeSuite?.spawnStardust,
        triggerHiveParadeBurst: themeSuite?.triggerHiveParadeBurst,
      });
      if (document.body && domObserver) {
        domObserver.observe(document.body, { childList: true, subtree: true });
      }
      if (!document.hidden) {
        pollActivity();
      }
    };
    if (delayMs > 0) {
      scheduleDeferredSlice(runBg, delayMs);
    } else {
      runBg();
    }
  };
  fetch(\`\${SERVER}/api/theme/config\`)
    .then((r) => (r.ok ? r.json() : null))
    .then((d) => { if (!stopped && d?.config) themeSuite.applyConfig(d.config); })
    .catch(() => {});

  let lastBrokenSpriteRecoverAt = 0;
  function recoverBrokenSprites() {
    const now = Date.now();
    if (now - lastBrokenSpriteRecoverAt < 1800) return;
    try {
      const imgs = document.querySelectorAll('#gemineko-cdp-composer-dock img.gk-dock-sprite, #gemineko-corner-watermark img.gk-wm-sprite, .' + INLINE_CLASS + ' img');
      const bust = String(now);
      let recovered = false;
      for (let i = 0; i < imgs.length; i += 1) {
        const im = imgs[i];
        if (!im || !im.src) continue;
        if (im.complete && im.naturalWidth === 0) {
          const base = String(im.getAttribute('data-src') || im.src).replace(/([?&])_retry=\d+/g, '').replace(/[?&]$/, '');
          const sep = base.indexOf('?') >= 0 ? '&' : '?';
          im.src = base + sep + '_retry=' + bust;
          recovered = true;
        }
      }
      if (recovered) lastBrokenSpriteRecoverAt = now;
    } catch {}
  }

  function closeHostEventSource() {
    if (hostEventSource) {
      try { hostEventSource.close(); } catch {}
      hostEventSource = null;
    }
  }

  function connectHostEventSource() {
    if (stopped || typeof window.EventSource !== 'function') return;
    closeHostEventSource();
    try {
      const sseUrl = \`\${SERVER}/api/host-events?token=\${encodeURIComponent(SIDE_TOKEN || '')}\`;
      hostEventSource = new window.EventSource(sseUrl);
      hostEventSource.addEventListener('hello', () => {
        hostConnFailCount = 0;
        window.__GEMINEKO_HOST_CONN_FAILS__ = 0;
        recoverBrokenSprites();
      });
      hostEventSource.addEventListener('error', () => {
        if (stopped) return;
        hostConnFailCount = Math.min(hostConnFailCount + 1, 999);
        window.__GEMINEKO_HOST_CONN_FAILS__ = hostConnFailCount;
      });
      hostEventSource.addEventListener('superseded', () => {
        // 已被更新的主窗口连接取代，主动关闭停止自动重连互踢
        closeHostEventSource();
      });
      hostEventSource.addEventListener('theme-config', (ev) => {
        try {
          const cfg = JSON.parse(String(ev.data || 'null'));
          if (cfg && typeof cfg === 'object') themeSuite.applyConfig(cfg);
        } catch {}
      });
      hostEventSource.addEventListener('theme-event', (ev) => {
        try {
          const evt = JSON.parse(String(ev.data || 'null'));
          if (evt && typeof evt === 'object') themeSuite.triggerEvent(evt);
        } catch {}
      });
      hostEventSource.addEventListener('host-toggle', (ev) => {
        try {
          const data = JSON.parse(String(ev.data || 'null'));
          if (data && data.enabled === false) {
            window.__GEMINEKO_CDP_UNMOUNT__?.();
          }
        } catch {}
      });
      hostEventSource.addEventListener('startup-replay', (ev) => {
        try {
          const data = JSON.parse(String(ev?.data || 'null'));
          startupEngine?.replay?.({
            manual: true,
            ...(data?.style ? { style: data.style } : {}),
            ...(data?.role ? { role: data.role } : {}),
          });
        } catch {
          try { startupEngine?.replay?.({ manual: true }); } catch {}
        }
      });
      hostEventSource.addEventListener('host-reload', (ev) => {
        if (stopped || reloadInFlight) return;
        try {
          const data = JSON.parse(String(ev?.data || 'null'));
          const nextUrl = String(
            data?.url ||
              (SERVER + '/api/host-bootstrap.js?token=' + encodeURIComponent(SIDE_TOKEN) + '&fresh=1&v=' + Date.now()),
          );
          const prevUnmount = window.__GEMINEKO_CDP_UNMOUNT__;
          reloadInFlight = true;
          reloadAbortCtrl = typeof AbortController === 'function' ? new AbortController() : null;
          fetch(nextUrl, { cache: 'no-store', ...(reloadAbortCtrl ? { signal: reloadAbortCtrl.signal } : {}) })
            .then((r) => (r.ok ? r.text() : Promise.reject(new Error('HTTP ' + r.status))))
            .then((code) => {
              if (stopped || !code || code.length < 100) return;
              try { prevUnmount?.(); } catch {}
              const runner = new Function(code);
              runner();
            })
            .catch(() => {
              if (stopped) return;
              try {
                const sc = document.createElement('script');
                sc.src = nextUrl;
                sc.async = false;
                (document.head || document.documentElement)?.appendChild(sc);
              } catch {}
            })
            .finally(() => {
              reloadInFlight = false;
              reloadAbortCtrl = null;
            });
        } catch {}
      });
      hostEventSource.addEventListener('sidecar-restarting', () => {
        try {
          const hw = document.getElementById('gemineko-home-workshop');
          if (hw && hw.classList.contains('is-open')) {
            sessionStorage.setItem('gemineko_reopen_workshop_at', String(Date.now()));
          }
        } catch {}
      });
      hostEventSource.addEventListener('voice-claim', (ev) => {
        try {
          const data = JSON.parse(String(ev.data || 'null'));
          window.__geminekoVoice?.onRemoteVoiceClaim?.(data?.clientId || '');
        } catch {}
      });
      hostEventSource.addEventListener('quota-updated', (ev) => {
        try {
          const data = JSON.parse(String(ev.data || 'null'));
          const nextQuota = data?.quota || data;
          if (nextQuota && typeof nextQuota === 'object') {
            telemetryDeckEngine?.onQuotaUpdated?.(nextQuota);
          }
        } catch {}
      });
      hostEventSource.addEventListener('desktop-ask-answer', (ev) => {
        try {
          const payload = JSON.parse(String(ev.data || 'null'));
          if (!payload || typeof payload !== 'object' || !payload.requestId) return;
          const activeConvId = getCurrentConversationId();
          Promise.resolve(
            gkAskDriver.executeAskQuestionAnswerInDom(document, payload, {
              currentConversationId: activeConvId,
              win: window,
            }),
          )
            .then((result) => {
              return fetch(SERVER + '/api/desktop/ask-question/ack', {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  'X-Sidecar-Token': SIDE_TOKEN,
                },
                body: JSON.stringify({
                  requestId: payload.requestId,
                  conversationId: payload.conversationId || activeConvId,
                  hostWindowId: HOST_WINDOW_ID,
                  ...(result && typeof result === 'object' ? result : { ok: false, error: 'ask_driver_empty_result' }),
                }),
              });
            })
            .catch((err) => {
              return fetch(SERVER + '/api/desktop/ask-question/ack', {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  'X-Sidecar-Token': SIDE_TOKEN,
                },
                body: JSON.stringify({
                  requestId: payload.requestId,
                  conversationId: payload.conversationId || activeConvId,
                  hostWindowId: HOST_WINDOW_ID,
                  ok: false,
                  error: 'ask_driver_exception',
                  reason: String(err?.message || err || 'unknown'),
                  action: payload.action === 'skip' ? 'skip' : 'submit',
                  submitted: false,
                  matchedQuestions: 0,
                }),
              });
            })
            .catch(() => {});
        } catch {}
      });
    } catch {
      hostEventSource = null;
    }
  }
  connectHostEventSource();
  const onHostPageHide = () => closeHostEventSource();
  window.addEventListener('pagehide', onHostPageHide);

  const SELF_MUTATION_SEL = '#gemineko-cdp-composer-dock, #' + SNAP_OVERLAY_ID + ', #' + DOCK_CTX_MENU_ID + ', .' + INLINE_CLASS + ', .gk-inline-meme-card, #gemineko-meme-picker-pop, #gemineko-meme-finish-toast, .gk-mr-gacha-bar, .gk-mr-usage-meter, #gemineko-reasoning-pill-trigger, #gemineko-reasoning-slider-pop, #gemineko-telemetry-deck-trigger, #gemineko-telemetry-deck-panel, #gemineko-telemetry-home-bridge, #gemineko-telemetry-chrono-hud, #gemineko-telemetry-archive-drawer, #gemineko-telemetry-tooltip, #gemineko-conv-aurora, #gemineko-corner-watermark, #gemineko-home-stage, #gemineko-home-emblem, #gemineko-light-crystal-canvas, #gemineko-liquid-refraction-svg, #gemineko-ask-cat-stage, #gemineko-dock-minibar, #gemineko-privacy-ws-toggle, #gemineko-privacy-ws-showcase, #gemineko-context-menu, .gk-speech-bubble, .gk-stardust-particle, .gk-send-spark, .gk-code-sticky-bar, [data-gemineko-own="1"], [data-gk-mr-injected="1"], [data-gk-td-injected="1"]';

  function isOwnMutationNode(node) {
    if (!node || node.nodeType !== 1) return false;
    if (typeof node.matches === 'function' && node.matches(SELF_MUTATION_SEL)) return true;
    if (typeof node.closest === 'function' && node.closest(SELF_MUTATION_SEL)) return true;
    const id = String(node.id || '');
    if (id.startsWith('gemineko-')) return true;
    if (node.getAttribute && (node.getAttribute('data-gemineko-own') === '1' || node.getAttribute('data-gk-mr-injected') === '1')) return true;
    return false;
  }

  function isOwnMutationRecord(m) {
    if (!m) return true;
    const t = m.target;
    const el = t && t.nodeType === 1 ? t : t?.parentElement;
    if (el && typeof el.closest === 'function' && el.closest(SELF_MUTATION_SEL)) return true;
    if (m.type === 'childList') {
      const added = m.addedNodes ? Array.from(m.addedNodes) : [];
      const removed = m.removedNodes ? Array.from(m.removedNodes) : [];
      const all = added.concat(removed).filter((n) => n && n.nodeType === 1);
      if (all.length > 0 && all.every(isOwnMutationNode)) return true;
    }
    return false;
  }

  const CONV_STREAM_SCOPE_SEL = '[data-testid="planner-response-text"], [data-testid="agent-response"]';

  function isConvStreamMutationRecord(m, parentCache) {
    if (!m) return true;
    const t = m.target;
    const el = t && t.nodeType === 1 ? t : t?.parentElement;
    if (!el || typeof el.closest !== 'function') return false;
    let cached = parentCache.get(el);
    if (cached === undefined) {
      cached = Boolean(el.closest(CONV_STREAM_SCOPE_SEL));
      parentCache.set(el, cached);
    }
    return cached;
  }

  domObserver = new MutationObserver((mutations) => {
    if (stopped || mutatingOwnDom) return;
    let convStreamOnly = true;
    if (Array.isArray(mutations) && mutations.length > 0) {
      if (mutations.every(isOwnMutationRecord)) return;
      const parentCache = new Map();
      for (let i = 0; i < mutations.length; i += 1) {
        const m = mutations[i];
        if (isOwnMutationRecord(m)) continue;
        if (!isConvStreamMutationRecord(m, parentCache)) {
          convStreamOnly = false;
          break;
        }
      }
    } else {
      convStreamOnly = false;
    }
    if (location.pathname !== lastPathname) {
      onUrlCheck();
    } else {
      scheduleDomSync(convStreamOnly);
    }
  });
  syncDocumentHiddenFlag();
  window.addEventListener('resize', onViewportChange);
  window.addEventListener('scroll', onScrollViewportChange, true);
  window.addEventListener('popstate', onUrlCheck);
  window.addEventListener('gemineko:dock-config-updated', onDockConfigUpdated);
  document.addEventListener('click', onOverlayTrigger, true);
  document.addEventListener('keydown', onOverlayTrigger, true);
  document.addEventListener('transitionrun', onLayoutTransition, true);
  document.addEventListener('transitionstart', onLayoutTransition, true);
  document.addEventListener('visibilitychange', onVisibilityChange);

  // 若开屏动画正在播放：趁幕布还盖着时用轻切片提前装完全部可见 UI，仅把无视觉变化的后台轮询/语音留到涟漪结束后挂载
  if (window.__GEMINEKO_STARTUP_PLAYING__) {
    mountVisualEngines(true);
    if (!Array.isArray(window.__GEMINEKO_ON_STARTUP_END_QUEUE__)) {
      window.__GEMINEKO_ON_STARTUP_END_QUEUE__ = [];
    }
    window.__GEMINEKO_ON_STARTUP_END_QUEUE__.push(() => {
      mountBackgroundEngines(3050);
    });
    deferredBootTimer = setTimeout(() => mountBackgroundEngines(0), 13500);
  } else {
    mountVisualEngines(false);
    mountBackgroundEngines(0);
  }

  window.__GEMINEKO_HOST_TRANSPORT__ = TRANSPORT;
  window.__GEMINEKO_HOST_SERVER__ = SERVER;
  window.__GEMINEKO_HOST_TOKEN_FP__ = TOKEN_FP;
  window.__GEMINEKO_HOST_CONN_FAILS__ = 0;
  window.__GEMINEKO_CDP_OVERLAY_V2__ = true;
  window.__GEMINEKO_CDP_OVERLAY_V3__ = true;
  window.__GEMINEKO_CDP_OVERLAY_V5__ = true;
  window.__GEMINEKO_CDP_OVERLAY_V6__ = true;
  window.__GEMINEKO_CDP_OVERLAY_V7__ = true;
  window.__GEMINEKO_CDP_UNMOUNT__ = () => {
    stopped = true;
    pollSeq += 1;
    if (pollAbortCtrl) { try { pollAbortCtrl.abort(); } catch {} pollAbortCtrl = null; }
    if (reloadAbortCtrl) { try { reloadAbortCtrl.abort(); } catch {} reloadAbortCtrl = null; }
    reloadInFlight = false;
    if (pollTimer) { clearTimeout(pollTimer); pollTimer = null; }
    if (deferredBootTimer) { clearTimeout(deferredBootTimer); deferredBootTimer = null; }
    while (deferredSliceTimers.length) { clearTimeout(deferredSliceTimers.pop()); }
    if (routeI18nTimer) { clearTimeout(routeI18nTimer); routeI18nTimer = null; }
    if (domSyncTimer) { clearTimeout(domSyncTimer); domSyncTimer = null; }
    if (livePreviewTimer) { clearTimeout(livePreviewTimer); livePreviewTimer = null; }
    if (livePreviewPumpTimer) { clearTimeout(livePreviewPumpTimer); livePreviewPumpTimer = null; }
    lastLivePreviewSig = '';
    lastLivePreviewStreaming = false;
    if (syncRaf) { cancelAnimationFrame(syncRaf); syncRaf = null; }
    if (scrollDockRaf) { cancelAnimationFrame(scrollDockRaf); scrollDockRaf = null; }
    if (smoothFollowRaf) { cancelAnimationFrame(smoothFollowRaf); smoothFollowRaf = 0; }
    if (dragMoveRaf) { cancelAnimationFrame(dragMoveRaf); dragMoveRaf = 0; }
    smoothFollowDeadline = 0;
    smoothStableFrames = 0;
    closeHostEventSource();
    if (domObserver) { domObserver.disconnect(); domObserver = null; }
    if (anchorResizeObserver) { anchorResizeObserver.disconnect(); anchorResizeObserver = null; }
    if (layoutResizeObserver) { layoutResizeObserver.disconnect(); layoutResizeObserver = null; }
    if (dockResizeObserver) { dockResizeObserver.disconnect(); dockResizeObserver = null; }
    currentAnchor = null;
    swarmPillEl = null;
    window.removeEventListener('resize', onViewportChange);
    window.removeEventListener('scroll', onScrollViewportChange, true);
    window.removeEventListener('popstate', onUrlCheck);
    window.removeEventListener('pagehide', onHostPageHide);
    window.removeEventListener('gemineko:dock-config-updated', onDockConfigUpdated);
    cancelActiveDrag(false);
    closeDockContextMenu();
    clearDockSnoozeState(true);
    document.removeEventListener('click', onOverlayTrigger, true);
    document.removeEventListener('keydown', onOverlayTrigger, true);
    document.removeEventListener('transitionrun', onLayoutTransition, true);
    document.removeEventListener('transitionstart', onLayoutTransition, true);
    document.removeEventListener('visibilitychange', onVisibilityChange);
    try { delete document.documentElement.dataset.gkHidden; } catch {}
    i18nEngine?.unmount?.();
    memeEngine?.unmount?.();
    eggEngine?.unmount?.();
    startupEngine?.unmount?.();
    voiceEngine?.unmount?.();
    modelReasoningEngine?.unmount?.();
    telemetryDeckEngine?.unmount?.();
    themeSuite?.unmount?.();
    cleanupLegacyNodes();
    const dock = document.getElementById(DOCK_ID);
    if (dock) dock.remove();
    const st = document.getElementById(STYLE_ID);
    if (st) st.remove();
    window.__GEMINEKO_HOST_TRANSPORT__ = '';
    window.__GEMINEKO_HOST_SERVER__ = '';
    window.__GEMINEKO_HOST_TOKEN_FP__ = '';
    window.__GEMINEKO_HOST_CONN_FAILS__ = 0;
    window.__GEMINEKO_OVERLAY_HELPERS__ = null;
    window.__GEMINEKO_DOCK_API__ = null;
    window.__GEMINEKO_HOST_VISUAL_READY__ = false;
    window.__GEMINEKO_CDP_OVERLAY_V2__ = false;
    window.__GEMINEKO_CDP_OVERLAY_V3__ = false;
    window.__GEMINEKO_CDP_OVERLAY_V5__ = false;
    window.__GEMINEKO_CDP_OVERLAY_V6__ = false;
    window.__GEMINEKO_CDP_OVERLAY_V7__ = false;
  };
})();`;
}

/**
 * Antigravity 主窗口 CDP 挂载管理器。
 */
export class CdpHostInjector {
  /**
   * @param {{ serverBaseUrl: string, logoDataUri?: string, debugPort?: number, sideToken?: string, getThemeConfig?: () => any }} options
   */
  constructor(options) {
    this.serverBaseUrl = normalizeOriginUrl(options.serverBaseUrl);
    this.logoDataUri = options.logoDataUri || '';
    this.debugPort = Number(options.debugPort) || DEFAULT_DEBUG_PORT;
    this.sideToken = options.sideToken || '';
    this.tokenFp = computeHostTokenFingerprint(this.sideToken);
    this.runtimeEndpointPath = options.runtimeEndpointPath || '';
    this.probeOriginAlive = typeof options.probeOriginAlive === 'function'
      ? options.probeOriginAlive
      : probeLoopbackOriginAlive;
    this.fetchTargets = typeof options.fetchTargets === 'function'
      ? options.fetchTargets
      : fetchCdpTargets;
    this.getThemeConfig = typeof options.getThemeConfig === 'function' ? options.getThemeConfig : () => null;
    this.enabled = true;
    this.state = 'idle';
    this.hint = '';
    this.lastError = '';
    this.connectedUrl = '';
    this.ws = null;
    this.retryTimer = null;
    this.heartbeatTimer = null;
    this.msgId = 1;
    this.pendingRpc = new Map();
  }

  /**
   * 读取当前 runtime-endpoint.json 中记录的主 Sidecar origin（仅用于防双活互抢）。
   * @returns {string}
   */
  readEndpointOrigin() {
    if (!this.runtimeEndpointPath || !existsSync(this.runtimeEndpointPath)) return '';
    try {
      const raw = JSON.parse(readFileSync(this.runtimeEndpointPath, 'utf8'));
      return normalizeOriginUrl(raw?.origin || '');
    } catch {
      return '';
    }
  }

  /**
   * 返回当前 CDP 挂载状态摘要。
   */
  getStatus() {
    return {
      enabled: this.enabled,
      state: this.state,
      debugPort: this.debugPort,
      connectedUrl: this.connectedUrl,
      hint: this.hint,
      lastError: this.lastError,
    };
  }

  /**
   * 启停 CDP 挂载，并在关闭时清理已注入的悬浮节点。
   * @param {boolean} enabled
   */
  async setEnabled(enabled) {
    this.enabled = Boolean(enabled);
    if (!this.enabled) {
      await this.evaluateOnTarget('if (window.__GEMINEKO_CDP_UNMOUNT__) window.__GEMINEKO_CDP_UNMOUNT__();');
      this.closeWs();
      this.state = 'disabled-by-user';
      this.hint = '已在开关中暂停主对话区猫娘固定挂载';
      return this.getStatus();
    }
    await this.tryAttach();
    return this.getStatus();
  }

  /**
   * 触发主窗口重播一次剧场级反重力启动动画。
   * @returns {Promise<{ ok: boolean, replayed: boolean }>}
   */
  async replayStartup(opts = {}) {
    if (!this.enabled) return { ok: false, replayed: false };
    if (this.state !== 'attached') {
      await this.tryAttach();
    }
    const payload = {
      manual: true,
      ...(opts?.style ? { style: opts.style } : {}),
      ...(opts?.role ? { role: opts.role } : {}),
    };
    const resp = await this.evaluateOnTarget(
      `Boolean(typeof window.__GEMINEKO_REPLAY_STARTUP__ === "function" && window.__GEMINEKO_REPLAY_STARTUP__(${JSON.stringify(payload)}))`,
      true,
    );
    const replayed = Boolean(resp?.result?.value);
    return { ok: replayed, replayed };
  }

  /**
   * 零重启原地热替换主窗口注入脚本（先安全卸载旧实例再求值最新脚本）。
   * @param {string} scriptText
   * @returns {Promise<{ ok: boolean, reloaded: boolean }>}
   */
  async reloadOverlay(scriptText) {
    if (!this.enabled || !scriptText) return { ok: false, reloaded: false };
    if (this.state !== 'attached') {
      await this.tryAttach();
    }
    if (this.state !== 'attached') return { ok: false, reloaded: false };
    await this.evaluateOnTarget(scriptText, false);
    return { ok: true, reloaded: true };
  }

  /**
   * 调度 CDP 快速指数退避重连（冷启前几次 0.4s~2s 快速试探，稳定后回落 15s）。
   */
  scheduleAttachRetry() {
    if (!this.enabled || this.state === 'stopped' || this.retryTimer) return;
    const delays = [400, 700, 1000, 1500, 2000, 3000, 5000, 8000, 15_000];
    const idx = Math.min(this.attachRetryAttempt || 0, delays.length - 1);
    const waitMs = delays[idx];
    this.retryTimer = setTimeout(async () => {
      this.retryTimer = null;
      if (!this.enabled || this.state === 'stopped') return;
      if (this.state !== 'attached') {
        this.attachRetryAttempt = Math.min((this.attachRetryAttempt || 0) + 1, delays.length - 1);
        try {
          await this.tryAttach();
        } catch {}
      }
      if (this.state === 'attached') {
        this.attachRetryAttempt = 0;
      } else {
        this.scheduleAttachRetry();
      }
    }, waitMs);
    this.retryTimer.unref?.();
  }

  /**
   * 启动快速指数退避重连探测与保活心跳。
   */
  start() {
    if (!this.enabled) return;
    this.attachRetryAttempt = 0;
    this.tryAttach()
      .then(() => {
        if (this.state === 'attached') {
          this.attachRetryAttempt = 0;
        } else {
          this.scheduleAttachRetry();
        }
      })
      .catch(() => {
        this.scheduleAttachRetry();
      });
    if (!this.heartbeatTimer) {
      this.heartbeatTimer = setInterval(() => {
        if (!this.enabled || this.state === 'stopped') return;
        if (this.state === 'attached') {
          this.verifyAndReinject().catch(() => {});
        } else if (!this.retryTimer) {
          this.tryAttach()
            .then(() => {
              if (this.state !== 'attached') {
                this.scheduleAttachRetry();
              }
            })
            .catch(() => {
              this.scheduleAttachRetry();
            });
        }
      }, HEARTBEAT_INTERVAL_MS);
      this.heartbeatTimer.unref?.();
    }
  }

  /**
   * 停止探测并断开连接。
   */
  stop() {
    if (this.retryTimer) {
      clearTimeout(this.retryTimer);
      this.retryTimer = null;
    }
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    this.closeWs();
    this.state = 'stopped';
  }

  closeWs() {
    for (const [, p] of this.pendingRpc) {
      clearTimeout(p.timer);
      p.resolve(null);
    }
    this.pendingRpc.clear();
    if (this.ws) {
      try { this.ws.close(); } catch {}
      this.ws = null;
    }
    this.connectedUrl = '';
  }

  /**
   * 发送 CDP 命令并等待结果。
   * @param {string} method
   * @param {object} params
   * @returns {Promise<any>}
   */
  sendRpc(method, params) {
    if (!this.ws || this.ws.readyState !== 1) return Promise.resolve(null);
    const id = this.msgId++;
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        this.pendingRpc.delete(id);
        resolve(null);
      }, 2500);
      this.pendingRpc.set(id, { resolve, timer });
      try {
        this.ws.send(JSON.stringify({ id, method, params }));
      } catch {
        clearTimeout(timer);
        this.pendingRpc.delete(id);
        resolve(null);
      }
    });
  }

  /**
   * 向已连接的 CDP 会话下发脚本求值。
   * @param {string} expression
   * @param {boolean} [waitResult]
   */
  async evaluateOnTarget(expression, waitResult = false) {
    if (!this.ws || this.ws.readyState !== 1) return false;
    if (!waitResult) {
      const id = this.msgId++;
      this.ws.send(JSON.stringify({
        id,
        method: 'Runtime.evaluate',
        params: { expression, awaitPromise: false },
      }));
      return true;
    }
    const resp = await this.sendRpc('Runtime.evaluate', {
      expression,
      awaitPromise: false,
      returnByValue: true,
    });
    return resp?.result?.result?.value;
  }

  /**
   * 向宿主即时推送最新主题配置（热刷新 <50ms）。
   * @param {any} config
   */
  async pushThemeConfig(config) {
    const expr = `window.__GEMINEKO_THEME_API__?.applyConfig?.(${JSON.stringify(config)})`;
    return this.evaluateOnTarget(expr, false);
  }

  /**
   * 向宿主即时推送互动彩蛋事件（如从侧边栏触发「捅了基米窝」或「星尘雨」）。
   * @param {any} event
   */
  async pushThemeEvent(event) {
    const expr = `window.__GEMINEKO_THEME_API__?.triggerEvent?.(${JSON.stringify(event)})`;
    return this.evaluateOnTarget(expr, false);
  }

  /**
   * 扫描当前可用 CDP 目标列表并挑选最佳主对话窗口 Target。
   * @returns {Promise<{ target: any|null, targets: Array<any>, triedPorts: number[] }>}
   */
  async discoverPrimaryTarget() {
    const candidates = discoverCdpPortCandidates({
      fallbackPort: this.debugPort || DEFAULT_CDP_DEBUG_PORT,
    });
    const triedPorts = [];
    let firstTargets = [];
    for (const cand of candidates) {
      triedPorts.push(cand.port);
      const targets = await this.fetchTargets(cand.port);
      if (firstTargets.length === 0 && Array.isArray(targets) && targets.length > 0) {
        firstTargets = targets;
      }
      const picked = pickPrimaryPageTarget(targets, {
        excludeOrigins: [this.serverBaseUrl].filter(Boolean),
      });
      if (picked) {
        return { target: picked, targets, triedPorts };
      }
    }
    return { target: null, targets: firstTargets, triedPorts };
  }

  /**
   * 探测主窗口当前挂载状态、绑定 SERVER 与连接健康度；若主窗口切新 Target、缺失、Token 失配或绑定了已死亡端口，则自动迁徙/重注接管。
   * @returns {Promise<{ reinjected: boolean, reason: string }>}
   */
  async verifyAndReinject() {
    if (!this.enabled || !this.ws || this.ws.readyState !== 1) {
      return { reinjected: false, reason: 'not-connected' };
    }
    // Issue #50: 若记录了已连接 Target URL，心跳期间同时核对 /json/list 是否出现更新的主窗口（如托盘关闭再重开）
    if (this.connectedUrl) {
      const { target: liveBest, targets } = await this.discoverPrimaryTarget();
      if (liveBest && liveBest.webSocketDebuggerUrl !== this.connectedUrl) {
        await this.tryAttach();
        return {
          reinjected: this.state === 'attached',
          reason: this.state === 'attached' ? 'reattached-primary-target' : 'primary-target-reattach-pending',
        };
      }
      if (!liveBest && Array.isArray(targets) && targets.length > 0) {
        this.closeWs();
        this.state = 'disconnected';
        this.attachRetryAttempt = 0;
        this.scheduleAttachRetry();
        return { reinjected: false, reason: 'primary-target-hidden' };
      }
    }
    const probe = await this.evaluateOnTarget(
      `(() => ({
        overlayActive: Boolean(window.__GEMINEKO_CDP_OVERLAY_V7__),
        startupPlaying: Boolean(window.__GEMINEKO_STARTUP_PLAYING__),
        hostServer: String(window.__GEMINEKO_HOST_SERVER__ || ''),
        tokenFp: String(window.__GEMINEKO_HOST_TOKEN_FP__ || ''),
        connFails: Number(window.__GEMINEKO_HOST_CONN_FAILS__ || 0) || 0,
      }))()`,
      true,
    );
    const curOrigin = normalizeOriginUrl(probe?.hostServer || '');
    let peerAlive = null;
    if (probe?.overlayActive && !probe?.startupPlaying && curOrigin && curOrigin !== this.serverBaseUrl) {
      peerAlive = await this.probeOriginAlive(curOrigin, 400);
    }
    const endpointOrigin = this.readEndpointOrigin();
    const decision = evaluateHostOverlayTakeover(
      probe,
      { origin: this.serverBaseUrl, tokenFp: this.tokenFp },
      { endpointOrigin, peerAlive },
    );
    if (decision.shouldInject) {
      const script = buildCdpOverlayScript(this.serverBaseUrl, this.logoDataUri, {
        sideToken: this.sideToken,
        themeConfig: this.getThemeConfig(),
        transport: 'cdp',
      });
      await this.evaluateOnTarget(script);
      return { reinjected: true, reason: decision.reason };
    }
    return { reinjected: false, reason: decision.reason };
  }

  /**
   * 尝试发现 Antigravity 调试端口并注入主对话区挂载脚本。
   */
  async tryAttach() {
    if (!this.enabled) return this.getStatus();

    const { target, triedPorts } = await this.discoverPrimaryTarget();

    if (!target) {
      this.state = 'debug-port-disabled';
      const triedDesc = triedPorts.length > 0 ? triedPorts.join(', ') : String(this.debugPort);
      this.hint = `未检测到本地 Antigravity CDP 调试端口（已尝试端口 ${triedDesc}）。以 --remote-debugging-port=${DEFAULT_DEBUG_PORT} 启动 Antigravity 后即可自动在输入栏上方显示透明动态猫娘`;
      return this.getStatus();
    }

    if (this.ws && this.ws.readyState === 1 && this.connectedUrl === target.webSocketDebuggerUrl) {
      this.state = 'attached';
      return this.getStatus();
    }

    this.closeWs();

    if (typeof WebSocket !== 'function') {
      this.state = 'unsupported-runtime';
      this.lastError = '当前 Node 运行时缺少原生 WebSocket';
      return this.getStatus();
    }

    await new Promise((resolve) => {
      let settled = false;
      const finish = () => {
        if (!settled) {
          settled = true;
          resolve();
        }
      };

      const ws = new WebSocket(target.webSocketDebuggerUrl);
      const timeout = setTimeout(() => {
        try { ws.close(); } catch {}
        this.state = 'debug-port-disabled';
        this.lastError = 'CDP WebSocket 连接超时';
        finish();
      }, 2500);

      ws.addEventListener('message', (ev) => {
        try {
          const msg = JSON.parse(String(ev.data || ''));
          if (msg && typeof msg.id === 'number' && this.pendingRpc.has(msg.id)) {
            const p = this.pendingRpc.get(msg.id);
            this.pendingRpc.delete(msg.id);
            clearTimeout(p.timer);
            p.resolve(msg);
          }
        } catch {}
      });

      ws.addEventListener('open', async () => {
        clearTimeout(timeout);
        this.ws = ws;
        this.connectedUrl = target.webSocketDebuggerUrl;
        this.state = 'attached';
        this.hint = '已固定挂载到主对话输入栏与底部活跃状态行';
        this.lastError = '';
        try {
          await this.verifyAndReinject();
        } catch {}
        finish();
      });

      ws.addEventListener('error', () => {
        clearTimeout(timeout);
        this.state = 'debug-port-disabled';
        this.lastError = 'CDP 连接被拒绝或调试端口未启用';
        finish();
      });

      ws.addEventListener('close', () => {
        if (this.ws === ws) {
          this.ws = null;
          this.connectedUrl = '';
          if (this.state === 'attached') {
            this.state = 'disconnected';
            this.attachRetryAttempt = 0;
            this.scheduleAttachRetry();
          }
        }
      });
    });

    return this.getStatus();
  }
}
