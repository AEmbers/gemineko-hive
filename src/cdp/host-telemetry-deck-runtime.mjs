/**
 * @file Antigravity 主窗口第 14 号开放控件槽位「数据观测台 (`telemetry-deck`)」4 套反套路控件包运行时引擎。
 * 彻底拒绝“玻璃液体试管”和“碳黑运维后台”，以星穹天文光学 × 5 位哈基米宇宙打造 4 套截然不同的空间形态：
 * 1. `astral-orrery`（默认）：发送栏旁「悬浮双轨星核 / 月相盈亏」SVG 微仪 + 点击展开居中「星穹全息大看板」浮层；
 * 2. `neko-bridge`：发送栏旁「星钻猫耳棱镜充能徽章」 + 空白首页铺开「哈基米指挥官战报大看板」，进对话后自动收敛为底栏微仪；
 * 3. `chronograph-hud`：折叠态「蓝宝石微型星象陀飞轮双指针」微仪 + 一键贴顶/贴侧吸附常驻的瑞士制表 × 浑天仪光学遥测带/浮舱；
 * 4. `archive-console`：极简星晶微入口，点击直达 Sidecar 独立「📊 星穹观测台」档案馆页签；
 * 5. `native`：一键完整移除所有注入 DOM/样式并无损还原原生指示器。
 * 严格零新增 EventSource/SSE 连接（仅轻量定时拉取 + 按需刷新 + 隐藏暂停），纯前端 Canvas 2D 无跨域污染导出 PNG 战报晒图卡。
 */

import { buildCanvasPerfHelpersSnippet } from './theme/canvas-perf-helpers.mjs';

export const TELEMETRY_DECK_PACK_META = Object.freeze([
  { id: 'astral-orrery', packId: 'official-td-astral-orrery', icon: '✦', label: '星穹天体观测台', short: '星穹台' },
  { id: 'neko-bridge', packId: 'official-td-neko-bridge', icon: '🐱', label: '哈基米舰桥战报', short: '舰桥报' },
  { id: 'chronograph-hud', packId: 'official-td-chronograph-hud', icon: '◎', label: '星象天文钟 HUD', short: '天文钟' },
  { id: 'archive-console', packId: 'official-td-archive-console', icon: '📜', label: '猫窝星穹档案馆', short: '档案馆' },
  { id: 'native', packId: 'native', icon: '↺', label: '原版原生', short: '原生' },
]);

export const TELEMETRY_ROLE_META = Object.freeze({
  neon: { id: 'neon', name: '氖基米', en: 'Neon', symbol: 'Ne', c1: '#8B5CF6', c2: '#38BDF8', sprite: 'neon-idle.png' },
  hydrogen: { id: 'hydrogen', name: '氢基米', en: 'Hydrogen', symbol: 'H', c1: '#0EA5E9', c2: '#67E8F9', sprite: 'hydrogen-idle.png' },
  carbon: { id: 'carbon', name: '碳基米', en: 'Carbon', symbol: 'C', c1: '#3B82F6', c2: '#818CF8', sprite: 'carbon-idle.png' },
  claude: { id: 'claude', name: '克劳德', en: 'Claude', symbol: 'Cl', c1: '#F97316', c2: '#FBBF24', sprite: 'claude-idle.png' },
  gpt: { id: 'gpt', name: 'GPT小龙', en: 'GPT', symbol: 'G', c1: '#10B981', c2: '#34D399', sprite: 'gpt-idle.png' },
});

/**
 * 规范化 telemetry-deck 控件包渲染形态 ID（兼容官方包 ID 与直接渲染器名）。
 * @param {string} raw
 * @returns {'astral-orrery'|'neko-bridge'|'chronograph-hud'|'archive-console'|'native'}
 */
export function normalizeTelemetryDeckRenderer(raw) {
  const s = String(raw || '').trim().toLowerCase();
  const map = {
    'official-td-astral-orrery': 'astral-orrery',
    'astral-orrery': 'astral-orrery',
    'official-td-neko-bridge': 'neko-bridge',
    'neko-bridge': 'neko-bridge',
    'official-td-chronograph-hud': 'chronograph-hud',
    'chronograph-hud': 'chronograph-hud',
    'official-td-archive-console': 'archive-console',
    'archive-console': 'archive-console',
    native: 'native',
  };
  return map[s] || 'astral-orrery';
}

/**
 * 将 Token 数量格式化为紧凑可读字符串（如 842 / 12.4K / 1.85M）。
 * @param {number} n
 * @returns {string}
 */
export function formatCompactTokens(n) {
  const v = Number(n);
  if (!Number.isFinite(v) || v <= 0) return '0';
  if (v >= 1_000_000_000) return (v / 1_000_000_000).toFixed(2).replace(/\.00$/, '') + 'B';
  if (v >= 1_000_000) return (v / 1_000_000).toFixed(v >= 10_000_000 ? 1 : 2).replace(/\.0+$/, '') + 'M';
  if (v >= 1_000) return (v / 1_000).toFixed(v >= 100_000 ? 0 : 1).replace(/\.0$/, '') + 'K';
  return String(Math.round(v));
}

/**
 * 将剩余重置时间或耗尽 ETA（毫秒）格式化为简明倒计时。
 * @param {number|null|undefined} ms
 * @returns {string}
 */
export function formatDurationShort(ms) {
  if (ms === null || ms === undefined || !Number.isFinite(Number(ms))) return '';
  const val = Number(ms);
  if (val <= 0) return '即将刷新';
  const totalSec = Math.floor(val / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  if (days > 0) return days + 'd ' + hours + 'h';
  if (hours > 0) return hours + 'h ' + mins + 'm';
  if (mins > 0) return mins + 'm';
  return '<1m';
}

/**
 * 根据当前活跃角色与遥测指标动态生成简短高情商的猫娘战报点评。
 * @param {any} model
 * @param {string} [roleId]
 * @param {boolean} [isZh]
 * @returns {string}
 */
export function pickNekoCommentary(model, roleId = 'neon', isZh = true) {
  const role = /^(neon|hydrogen|carbon|claude|gpt)$/.test(String(roleId || '')) ? String(roleId) : 'neon';
  const ctxPct = Number(model?.current?.contextPct) || 0;
  const cachePct = Number(model?.today?.cacheHitPct || model?.current?.cacheHitPct) || 0;
  const quota = model?.quota || {};
  const isLowQuota = quota.state === 'low' || (quota.synced && quota.effectiveRemainingPct !== null && quota.effectiveRemainingPct <= 20);
  const unsynced = !quota.synced;
  const todayTokens = Number(model?.today?.totalTokens) || 0;

  if (!isZh) {
    if (ctxPct >= 85) return 'Context window is nearing compaction — consider summarizing or starting a fresh thread soon.';
    if (isLowQuota) return 'Quota pool is running tight; switching to a lighter model keeps your streak smooth.';
    if (unsynced) return 'Local metrics are live; click Sync to capture your official 5h & weekly quota pools.';
    if (cachePct >= 65) return 'Stellar cache refraction (' + cachePct + '%) — your prompts are reusing context efficiently.';
    if (todayTokens >= 1_000_000) return 'Heavy cosmic throughput today (' + formatCompactTokens(todayTokens) + ' tokens) — remember to stretch.';
    return 'All orbital instruments nominal. Ready for the next mission.';
  }

  const linesByRole = {
    neon: {
      ctxHigh: '上下文星核已经逼近 ' + ctxPct + '% 压缩线啦，趁现在收个尾或开新会话更稳喵～',
      quotaLow: '5h/周猫粮仓有点见底预警啦，切氢基米轻装跑两轮能省下不少配额喵！',
      unsynced: '本地上下文和星海数据已就绪！点一下「同步配额」就能把官方 5h/周池也接进来喵✦',
      cacheHigh: '今天缓存折射率冲到 ' + cachePct + '% 了耶！少花好多冤枉 Token，会过日子喵～',
      heavy: '今日算力航程突破 ' + formatCompactTokens(todayTokens) + '，霓虹星核全速运转中，记得喝口水喵！',
      normal: '星穹轨道风平浪静，霓虹猫耳随时待命接管复杂工程喵✦',
    },
    hydrogen: {
      ctxHigh: '哇呀！记忆舱飙到 ' + ctxPct + '% 了，快给本喵腾点空间不然要自动折叠啦！',
      quotaLow: '报告指挥官！主炮猫粮告急，不如派敏捷满分的氢基米上场顶一顶喵⚡',
      unsynced: '本地星图已经亮起来啦～点一下同步把 5h 和周配额也一起点亮吧！',
      cacheHigh: '缓存命中 ' + cachePct + '%！嗖嗖复用上下文，又快又省电喵～',
      heavy: '今天一起冲了 ' + formatCompactTokens(todayTokens) + ' tokens！这手速简直带风喵！',
      normal: '燃料满格、延迟轻盈，随时可以开启下一轮极速切片喵⚡',
    },
    carbon: {
      ctxHigh: '上下文占用已达 ' + ctxPct + '%，接近自动压缩阈值，建议适时归档当前阶段结论。',
      quotaLow: '配额余量进入警戒区，建议优先收敛变更范围、减少无效重试。',
      unsynced: '本地会话与 18 周星海记录已汇总，点击「同步配额」即可校准官方双池余量。',
      cacheHigh: '缓存命中率稳定在 ' + cachePct + '%，提示词结构相当干净利落。',
      heavy: '今日累计吞吐 ' + formatCompactTokens(todayTokens) + ' tokens，节奏沉稳扎实。',
      normal: '各项遥测指标均在合理区间，按计划稳步推进即可。',
    },
    claude: {
      ctxHigh: '上下文已经堆到 ' + ctxPct + '% 了哦，再塞下去细节容易被压缩掉，整理一下再继续吧。',
      quotaLow: '额度有点紧张呢，把好钢用在关键审查和架构推演上会更划算～',
      unsynced: '本地统计已经整理好了；想看 5h 和周配额的话，点一下同步就能捕获回来。',
      cacheHigh: '高达 ' + cachePct + '% 的缓存命中率，上下文复用得非常优雅呢✨',
      heavy: '今天已经并肩处理了 ' + formatCompactTokens(todayTokens) + ' tokens，辛苦了，歇口气吧。',
      normal: '观测仪表一切平稳，有需要审校或推演的地方随时叫我。',
    },
    gpt: {
      ctxHigh: '龙息预警！上下文已达 ' + ctxPct + '%，差不多该提炼摘要开新副本了～',
      quotaLow: '配额槽亮黄灯啦，挑重点任务发力，别把宝贵额度烧在重复试错上！',
      unsynced: '本地战绩已经入库，顺手点一下同步就能把官方 5h / 周池也连上线～',
      cacheHigh: '缓存折射率 ' + cachePct + '%，这波省流操作属实拉满！',
      heavy: '今日火力全开已输出 ' + formatCompactTokens(todayTokens) + ' tokens，战绩颇丰！',
      normal: '星穹遥测在线，随时准备配合你攻克下一个硬骨头！',
    },
  };

  const bank = linesByRole[role] || linesByRole.neon;
  if (ctxPct >= 85) return bank.ctxHigh;
  if (isLowQuota) return bank.quotaLow;
  if (unsynced) return bank.unsynced;
  if (cachePct >= 65) return bank.cacheHigh;
  if (todayTokens >= 500_000) return bank.heavy;
  return bank.normal;
}

/**
 * 构造注入到 Antigravity 主窗口的「数据观测台 (`telemetry-deck`) × 4 套反套路控件包 × Canvas PNG 战报卡」运行时脚本。
 * @returns {string}
 */
export function buildHostTelemetryDeckRuntimeSnippet() {
  const packMetaJson = JSON.stringify(TELEMETRY_DECK_PACK_META);
  const roleMetaJson = JSON.stringify(TELEMETRY_ROLE_META);
  const normalizeRendererCode = normalizeTelemetryDeckRenderer.toString();
  const formatCompactTokensCode = formatCompactTokens.toString();
  const formatDurationShortCode = formatDurationShort.toString();
  const pickNekoCommentaryCode = pickNekoCommentary.toString();
  const canvasPerfSnippet = buildCanvasPerfHelpersSnippet();

  return `
function initHostTelemetryDeckEngine(options) {
  const ctx = options || {};
${canvasPerfSnippet}
  const canvasPerf = createGkCanvasPerfHelpers();
  const INSTANCE_ID = 'td-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);
  const STYLE_ID = 'gemineko-telemetry-deck-style';
  const TRIGGER_ID = 'gemineko-telemetry-deck-trigger';
  const PANEL_ID = 'gemineko-telemetry-deck-panel';
  const HOME_BRIDGE_ID = 'gemineko-telemetry-home-bridge';
  const CHRONO_HUD_ID = 'gemineko-telemetry-chrono-hud';
  const ARCHIVE_DRAWER_ID = 'gemineko-telemetry-archive-drawer';
  const TOOLTIP_ID = 'gemineko-telemetry-tooltip';

  const CACHE_KEY = 'gemineko_telemetry_overview_cache_v1';
  const LOCAL_RENDERER_KEY = 'gemineko_telemetry_deck_renderer_v1';
  const CHRONO_DOCK_KEY = 'gemineko_telemetry_chrono_dock_v1';
  const CHRONO_OPEN_KEY = 'gemineko_telemetry_chrono_open_v1';

  const PACK_META = ${packMetaJson};
  const ROLE_META = ${roleMetaJson};
  const ROLE_ORDER = ['neon', 'hydrogen', 'carbon', 'claude', 'gpt'];

  ${normalizeRendererCode}
  ${formatCompactTokensCode}
  ${formatDurationShortCode}
  ${pickNekoCommentaryCode}

  let cfg = ctx.initialConfig && typeof ctx.initialConfig === 'object' ? { ...ctx.initialConfig } : {};
  let stopped = false;
  let currentScheme = 'dark';
  let loadState = 'loading'; // 'loading' | 'ready' | 'offline'
  let isOffline = false;
  let lastFetchAt = 0;
  let overviewRaw = null;
  let normalizedModel = null;
  let panelOpen = false;
  let archiveDrawerOpen = false;
  let chronoDock = 'top'; // 'top' | 'side'
  let chronoOpen = false;
  let selectedQuotaGroup = ''; // '' -> follow active model group
  let syncingQuota = false;
  let pollTimer = null;
  let fetchAbortCtrl = null;
  let mountCheckTimer = null;
  let schemeObserver = null;
  let turnDebounceTimer = null;
  let capturedNativeIndicator = null;
  let lastActivity = ctx.getActivity?.() || {};
  let prevActiveStreaming = false;
  let copyFeedbackTimer = null;
  const TOOLTIP_OPEN_DELAY_MS = 260;
  let tooltipOpenTimer = 0;
  let activeTooltipCell = null;
  let lastTooltipPointer = { x: 0, y: 0 };

  try {
    const savedDock = localStorage.getItem(CHRONO_DOCK_KEY);
    if (savedDock === 'top' || savedDock === 'side') chronoDock = savedDock;
    chronoOpen = localStorage.getItem(CHRONO_OPEN_KEY) === '1';
  } catch {}

  try {
    const cachedStr = localStorage.getItem(CACHE_KEY);
    if (cachedStr) {
      const parsed = JSON.parse(cachedStr);
      if (parsed && typeof parsed === 'object') {
        overviewRaw = parsed;
      }
    }
  } catch {}

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function isFinitePct(v) {
    return v !== null && v !== undefined && v !== '' && Number.isFinite(Number(v));
  }

  function resolveServerOrigin() {
    try {
      const live = typeof window !== 'undefined' ? String(window.__GEMINEKO_HOST_SERVER__ || '').trim() : '';
      if (live) return live.replace(/\\/+$/, '');
    } catch {}
    return String(ctx.server || '').trim().replace(/\\/+$/, '');
  }

  function resolveScheme() {
    const root = document.documentElement;
    const s = String(root?.getAttribute?.('data-gk-scheme') || '').toLowerCase();
    if (s === 'light' || s === 'dark') return s;
    const bodyTheme = String(document.body?.getAttribute?.('data-theme') || '').toLowerCase();
    if (bodyTheme === 'light' || bodyTheme === 'dark') return bodyTheme;
    if (root?.classList?.contains?.('dark') || document.body?.classList?.contains?.('dark')) return 'dark';
    try {
      if (window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches) return 'light';
    } catch {}
    return 'dark';
  }

  function isZhUi() {
    const mode = String(cfg?.i18n?.mode || 'auto');
    if (mode === 'off') return false;
    if (mode === 'neko-zh' || mode === 'zh') return true;
    try {
      const eff = window.__GEMINEKO_I18N_API__?.resolveEffectiveStyle?.();
      if (eff === 'off') return false;
      if (eff === 'zh' || eff === 'neko-zh') return true;
    } catch {}
    const nav = String(navigator?.language || '').toLowerCase();
    return nav.startsWith('zh') || !nav;
  }

  function isHomePage() {
    const hasConv = Boolean(document.querySelector('[data-testid="conversation-view"]'));
    if (hasConv) return false;
    return Boolean(document.querySelector('.agy-home, [data-testid="home-greeting"]')) || !hasConv;
  }

  function resolveRenderer() {
    if (cfg && cfg.enabled === false) return 'native';
    const activePack = cfg?.activeWidgetPacks?.['telemetry-deck'];
    const slotId = cfg?.widgetSlots?.['telemetry-deck'];
    const rawId = String(slotId || activePack?.id || '').trim().toLowerCase();
    if (rawId === 'native' || activePack?.renderer === 'native') return 'native';
    if (rawId) {
      const mapped = normalizeTelemetryDeckRenderer(rawId);
      if (mapped) return mapped;
    }
    if (activePack && typeof activePack.renderer === 'string' && activePack.renderer) {
      return normalizeTelemetryDeckRenderer(activePack.renderer);
    }
    try {
      const local = localStorage.getItem(LOCAL_RENDERER_KEY);
      if (local) return normalizeTelemetryDeckRenderer(local);
    } catch {}
    return 'astral-orrery';
  }

  function getPlanLabel(tier) {
    const t = String(tier || '').toLowerCase();
    const map = {
      'ultra-20x': 'Ultra 20x',
      'ultra-5x': 'Ultra 5x',
      ultra: 'Ultra',
      pro: 'Pro',
      plus: 'Plus',
      business: 'Business',
      free: 'Free',
    };
    return map[t] || '';
  }

  function getGroupLabel(g, zh) {
    if (g === 'claude_gpt') return 'Claude & GPT';
    if (g === 'orchestrator') return zh ? '编排路由' : 'Orchestrator';
    return 'Gemini';
  }

  function buildNormalizedModel() {
    const raw = overviewRaw && typeof overviewRaw === 'object' ? overviewRaw : {};
    const act = lastActivity && typeof lastActivity === 'object' ? lastActivity : {};
    let voiceQ = null;
    try { voiceQ = window.__geminekoVoice?.getQuotaContextState?.() || null; } catch {}

    // 1. Current conversation context & cache
    const rawCur = raw.current && typeof raw.current === 'object' ? raw.current : {};
    const contextLimit = Math.max(10_000, Number(rawCur.contextLimit || act.contextLimit || 500_000));
    const usedTokens = Math.max(0, Number(rawCur.usedTokens ?? rawCur.contextTokens ?? act.contextTokens ?? 0));
    let contextRatio = 0;
    if (Number.isFinite(Number(rawCur.contextRatio)) && Number(rawCur.contextRatio) > 0) {
      contextRatio = Number(rawCur.contextRatio);
    } else if (usedTokens > 0) {
      contextRatio = usedTokens / contextLimit;
    } else if (Number.isFinite(Number(voiceQ?.contextRatio)) && Number(voiceQ.contextRatio) > 0) {
      contextRatio = Number(voiceQ.contextRatio);
    } else if (Number.isFinite(Number(act.tokenRatio)) && Number(act.tokenRatio) > 0) {
      contextRatio = Number(act.tokenRatio);
    }
    contextRatio = Math.max(0, Math.min(1, contextRatio));
    const contextPct = Number.isFinite(Number(rawCur.contextPct)) && Number(rawCur.contextPct) > 0
      ? Math.max(0, Math.min(100, Math.round(Number(rawCur.contextPct))))
      : Math.round(contextRatio * 100);

    const curCacheRead = Math.max(0, Number(rawCur.cacheReadTokens || rawCur.cachedTokens || 0));
    const curInput = Math.max(0, Number(rawCur.inputTokens || rawCur.promptTokens || 0));
    let curCacheHitRatio = 0;
    const rawCurHit = rawCur.cacheHitRate ?? rawCur.cacheHitRatio;
    if (rawCurHit !== undefined && rawCurHit !== null && Number.isFinite(Number(rawCurHit)) && Number(rawCurHit) >= 0) {
      curCacheHitRatio = Math.max(0, Math.min(1, Number(rawCurHit)));
    } else if (Number.isFinite(Number(rawCur.cacheHitPct)) && Number(rawCur.cacheHitPct) > 0) {
      curCacheHitRatio = Math.max(0, Math.min(1, Number(rawCur.cacheHitPct) / 100));
    } else if (curCacheRead + curInput > 0) {
      curCacheHitRatio = curCacheRead / (curCacheRead + curInput);
    }

    const activeRole = /^(neon|hydrogen|carbon|claude|gpt)$/.test(String(act.role || rawCur.role || ''))
      ? String(act.role || rawCur.role)
      : 'neon';

    const current = {
      conversationId: String(rawCur.conversationId || act.conversationId || ctx.getConversationId?.() || ''),
      model: String(act.model || rawCur.model || 'gemini-4-neon'),
      role: activeRole,
      usedTokens: usedTokens || Math.round(contextRatio * contextLimit),
      contextLimit,
      contextRatio,
      contextPct,
      checkpointSteps: Math.max(0, Number(rawCur.checkpointCount ?? rawCur.checkpointSteps ?? rawCur.compactionCount ?? rawCur.checkpointStep ?? 0)),
      lastTurnTokens: Math.max(0, Number(rawCur.lastTurnTokens ?? rawCur.turnDeltaTokens ?? rawCur.deltaTokens ?? 0)),
      cacheReadTokens: curCacheRead,
      inputTokens: curInput,
      outputTokens: Math.max(0, Number(rawCur.outputTokens || 0)),
      cacheHitRatio: curCacheHitRatio,
      cacheHitPct: Math.round(curCacheHitRatio * 100),
      savedPct: Number.isFinite(Number(rawCur.savedPct)) ? Math.round(Number(rawCur.savedPct)) : Math.round(curCacheHitRatio * 75),
      streaming: Boolean(act.active || document.querySelector('[data-testid="input-cancel-button"], [data-testid="stop-button"]')),
    };

    // 2. Dual-pool Quota (STRICT: never fake 0% when unsynced!)
    const rawQ = raw.quota && typeof raw.quota === 'object' ? raw.quota : {};
    const defaultActiveGroup = String(rawQ.activeGroup || rawQ.quotaGroup || voiceQ?.quotaGroup || act.quotaGroup || 'gemini');
    const activeGroup = selectedQuotaGroup && /^(gemini|claude_gpt|orchestrator)$/.test(selectedQuotaGroup)
      ? selectedQuotaGroup
      : defaultActiveGroup;

    const groupsMap = {};
    const srcGroups = (rawQ.groups && typeof rawQ.groups === 'object' && Object.keys(rawQ.groups).length > 0)
      ? rawQ.groups
      : (voiceQ?.groups && typeof voiceQ.groups === 'object' ? voiceQ.groups : {});

    for (const gk of ['gemini', 'claude_gpt', 'orchestrator', 'default']) {
      const g = srcGroups[gk];
      if (!g || typeof g !== 'object') continue;
      const fh = isFinitePct(g.fiveHourRemainingPct ?? g.fiveHour?.remainingPct)
        ? Math.max(0, Math.min(100, Math.round(Number(g.fiveHourRemainingPct ?? g.fiveHour?.remainingPct))))
        : null;
      const wk = isFinitePct(g.weeklyRemainingPct ?? g.weekly?.remainingPct)
        ? Math.max(0, Math.min(100, Math.round(Number(g.weeklyRemainingPct ?? g.weekly?.remainingPct))))
        : null;
      const eff = isFinitePct(g.effectiveRemainingPct ?? g.remainingPct)
        ? Math.max(0, Math.min(100, Math.round(Number(g.effectiveRemainingPct ?? g.remainingPct))))
        : (fh !== null && wk !== null ? Math.min(fh, wk) : (fh !== null ? fh : wk));
      groupsMap[gk] = {
        fiveHourRemainingPct: fh,
        weeklyRemainingPct: wk,
        effectiveRemainingPct: eff,
        fiveHourResetAtMs: Number(g.fiveHourResetAtMs ?? g.fiveHour?.resetAtMs ?? (g.bottleneck === '5h' ? g.resetAtMs : 0)) || 0,
        weeklyResetAtMs: Number(g.weeklyResetAtMs ?? g.weekly?.resetAtMs ?? (g.bottleneck === 'weekly' ? g.resetAtMs : 0)) || 0,
        resetAtMs: Number(g.resetAtMs || 0),
        fiveHourEtaMs: Number.isFinite(Number(g.fiveHourEtaMs ?? g.fiveHour?.etaMs)) && (g.fiveHourEtaMs ?? g.fiveHour?.etaMs) !== null
          ? Number(g.fiveHourEtaMs ?? g.fiveHour?.etaMs) : null,
        weeklyEtaMs: Number.isFinite(Number(g.weeklyEtaMs ?? g.weekly?.etaMs)) && (g.weeklyEtaMs ?? g.weekly?.etaMs) !== null
          ? Number(g.weeklyEtaMs ?? g.weekly?.etaMs) : null,
        etaMs: Number.isFinite(Number(g.etaMs)) && g.etaMs !== null ? Number(g.etaMs) : null,
        bottleneck: String(g.bottleneck || 'unknown'),
      };
    }

    const selPool = groupsMap[activeGroup] || groupsMap.default || null;
    const isDefaultGroupSelected = activeGroup === defaultActiveGroup;

    let fiveHourPct = selPool ? selPool.fiveHourRemainingPct : null;
    let weeklyPct = selPool ? selPool.weeklyRemainingPct : null;
    let effectivePct = selPool ? selPool.effectiveRemainingPct : null;

    if (isDefaultGroupSelected) {
      if (fiveHourPct === null && isFinitePct(rawQ.fiveHour?.remainingPct ?? rawQ.fiveHourRemainingPct)) {
        fiveHourPct = Math.max(0, Math.min(100, Math.round(Number(rawQ.fiveHour?.remainingPct ?? rawQ.fiveHourRemainingPct))));
      }
      if (weeklyPct === null && isFinitePct(rawQ.weekly?.remainingPct ?? rawQ.weeklyRemainingPct)) {
        weeklyPct = Math.max(0, Math.min(100, Math.round(Number(rawQ.weekly?.remainingPct ?? rawQ.weeklyRemainingPct))));
      }
      if (fiveHourPct === null && isFinitePct(voiceQ?.fiveHourRemainingPct)) {
        fiveHourPct = Math.max(0, Math.min(100, Math.round(Number(voiceQ.fiveHourRemainingPct))));
      }
      if (weeklyPct === null && isFinitePct(voiceQ?.weeklyRemainingPct)) {
        weeklyPct = Math.max(0, Math.min(100, Math.round(Number(voiceQ.weeklyRemainingPct))));
      }
      if (effectivePct === null) {
        if (isFinitePct(rawQ.effectiveRemainingPct ?? rawQ.remainingPct)) {
          effectivePct = Math.max(0, Math.min(100, Math.round(Number(rawQ.effectiveRemainingPct ?? rawQ.remainingPct))));
        } else if (fiveHourPct !== null && weeklyPct !== null) {
          effectivePct = Math.min(fiveHourPct, weeklyPct);
        } else if (fiveHourPct !== null) {
          effectivePct = fiveHourPct;
        } else if (weeklyPct !== null) {
          effectivePct = weeklyPct;
        } else if (isFinitePct(voiceQ?.quotaRemainingPct)) {
          effectivePct = Math.max(0, Math.min(100, Math.round(Number(voiceQ.quotaRemainingPct))));
        }
      }
    }

    const planTier = String(
      (rawQ.planTier && rawQ.planTier !== 'unknown' ? rawQ.planTier : '') ||
      (voiceQ?.planTier && voiceQ.planTier !== 'unknown' ? voiceQ.planTier : '') ||
      'unknown'
    );
    const aiCredits = rawQ.aiCredits !== undefined && rawQ.aiCredits !== null
      ? Number(rawQ.aiCredits)
      : (voiceQ?.aiCredits !== undefined && voiceQ?.aiCredits !== null ? Number(voiceQ.aiCredits) : null);

    const anyPoolSynced = fiveHourPct !== null || weeklyPct !== null || effectivePct !== null;
    const synced = Boolean(anyPoolSynced);

    const nowMs = Date.now();
    const fhResetMs = Number(selPool?.fiveHourResetAtMs || (isDefaultGroupSelected ? (rawQ.fiveHour?.resetAtMs ?? rawQ.fiveHourResetAtMs ?? voiceQ?.fiveHourResetAtMs) : 0)) || 0;
    const wkResetMs = Number(selPool?.weeklyResetAtMs || (isDefaultGroupSelected ? (rawQ.weekly?.resetAtMs ?? rawQ.weeklyResetAtMs ?? voiceQ?.weeklyResetAtMs) : 0)) || 0;
    const anyResetMs = Number(selPool?.resetAtMs || (isDefaultGroupSelected ? (rawQ.resetAtMs ?? voiceQ?.quotaResetAtMs) : 0)) || 0;

    const fhEtaRaw = selPool?.fiveHourEtaMs ?? (isDefaultGroupSelected ? (rawQ.fiveHour?.etaMs ?? rawQ.fiveHourEtaMs ?? rawQ.etaMs) : null);
    const wkEtaRaw = selPool?.weeklyEtaMs ?? (isDefaultGroupSelected ? (rawQ.weekly?.etaMs ?? rawQ.weeklyEtaMs) : null);

    const quotaState = String(
      (synced && effectivePct !== null && effectivePct <= 20)
        ? 'low'
        : (rawQ.state || voiceQ?.quotaState || act.quotaState || 'ok')
    );

    const quota = {
      synced,
      planTier,
      planLabel: getPlanLabel(planTier),
      aiCredits: Number.isFinite(aiCredits) ? aiCredits : null,
      activeGroup,
      defaultActiveGroup,
      fiveHourRemainingPct: synced ? fiveHourPct : null,
      weeklyRemainingPct: synced ? weeklyPct : null,
      effectiveRemainingPct: synced ? effectivePct : null,
      fiveHourResetInMs: fhResetMs > nowMs ? (fhResetMs - nowMs) : (anyResetMs > nowMs && selPool?.bottleneck === '5h' ? anyResetMs - nowMs : 0),
      weeklyResetInMs: wkResetMs > nowMs ? (wkResetMs - nowMs) : (anyResetMs > nowMs && selPool?.bottleneck === 'weekly' ? anyResetMs - nowMs : 0),
      fiveHourEtaMs: fhEtaRaw !== null && fhEtaRaw !== undefined && Number.isFinite(Number(fhEtaRaw)) && Number(fhEtaRaw) > 0 ? Number(fhEtaRaw) : null,
      weeklyEtaMs: wkEtaRaw !== null && wkEtaRaw !== undefined && Number.isFinite(Number(wkEtaRaw)) && Number(wkEtaRaw) > 0 ? Number(wkEtaRaw) : null,
      state: quotaState,
      groups: groupsMap,
      observedAtMs: Number(rawQ.observedAtMs || voiceQ?.observedAtMs || 0),
    };

    // 3. Today stats
    const rawToday = raw.today && typeof raw.today === 'object' ? raw.today : {};
    const tCacheRead = Math.max(0, Number(rawToday.cacheReadTokens || rawToday.cachedTokens || 0));
    const tInput = Math.max(0, Number(rawToday.inputTokens || 0));
    const tOutput = Math.max(0, Number(rawToday.outputTokens || 0));
    const tTotal = Math.max(0, Number(rawToday.totalTokens ?? (tInput + tOutput + tCacheRead)));
    let tCacheHitRatio = 0;
    const rawTodayHit = rawToday.cacheHitRate ?? rawToday.cacheHitRatio;
    if (rawTodayHit !== undefined && rawTodayHit !== null && Number.isFinite(Number(rawTodayHit)) && Number(rawTodayHit) >= 0) {
      tCacheHitRatio = Math.max(0, Math.min(1, Number(rawTodayHit)));
    } else if (Number.isFinite(Number(rawToday.cacheHitPct)) && Number(rawToday.cacheHitPct) > 0) {
      tCacheHitRatio = Math.max(0, Math.min(1, Number(rawToday.cacheHitPct) / 100));
    } else if (tCacheRead + tInput > 0) {
      tCacheHitRatio = tCacheRead / (tCacheRead + tInput);
    }
    const today = {
      totalTokens: tTotal,
      inputTokens: tInput,
      outputTokens: tOutput,
      cacheReadTokens: tCacheRead,
      cacheHitRatio: tCacheHitRatio,
      cacheHitPct: Math.round(tCacheHitRatio * 100),
      savedTokens: Math.max(0, Number(rawToday.savedTokens ?? Math.round(tCacheRead * 0.75))),
      turns: Math.max(0, Number(rawToday.turns ?? rawToday.requests ?? 0)),
      sessions: Math.max(0, Number(rawToday.sessions ?? 0)),
    };

    // 4. 5-Cat MVP Roster
    const rawRoles = raw.roles;
    const roleMap = {};
    if (Array.isArray(rawRoles)) {
      for (const r of rawRoles) {
        if (!r || typeof r !== 'object') continue;
        const rk = String(r.role || r.id || '').toLowerCase();
        if (ROLE_META[rk]) roleMap[rk] = r;
      }
    } else if (rawRoles && typeof rawRoles === 'object') {
      const src = rawRoles.items || rawRoles.list || rawRoles.byRole || rawRoles;
      if (Array.isArray(src)) {
        for (const r of src) {
          const rk = String(r?.role || r?.id || '').toLowerCase();
          if (ROLE_META[rk]) roleMap[rk] = r;
        }
      } else {
        for (const rk of ROLE_ORDER) {
          if (src[rk] && typeof src[rk] === 'object') roleMap[rk] = src[rk];
        }
      }
    }
    let rolesSumTokens = 0;
    let rolesSumTurns = 0;
    const roleList = ROLE_ORDER.map((rk) => {
      const m = ROLE_META[rk];
      const d = roleMap[rk] || {};
      const tokens = Math.max(0, Number(d.totalTokens ?? d.tokens ?? 0));
      const turns = Math.max(0, Number(d.turns ?? d.calls ?? d.requests ?? 0));
      rolesSumTokens += tokens;
      rolesSumTurns += turns;
      const topTool = String(d.topTool || d.favoriteTool || (Array.isArray(d.topTools) && d.topTools[0]?.name) || (Array.isArray(d.topTools) && d.topTools[0]) || '');
      return {
        ...m,
        tokens,
        turns,
        sharePct: Number.isFinite(Number(d.sharePct)) ? Math.round(Number(d.sharePct)) : (Number.isFinite(Number(d.tokenShare)) ? Math.round(Number(d.tokenShare) * 100) : -1),
        topTool,
        isMvp: Boolean(d.isMvp),
      };
    });
    for (const item of roleList) {
      if (item.sharePct < 0) {
        if (rolesSumTokens > 0) item.sharePct = Math.round((item.tokens / rolesSumTokens) * 100);
        else if (rolesSumTurns > 0) item.sharePct = Math.round((item.turns / rolesSumTurns) * 100);
        else item.sharePct = 0;
      }
    }
    roleList.sort((a, b) => (b.tokens - a.tokens) || (b.turns - a.turns));
    let mvpRole = roleList.find((r) => r.isMvp && (r.tokens > 0 || r.turns > 0)) || null;
    if (!mvpRole && (roleList[0]?.tokens > 0 || roleList[0]?.turns > 0)) {
      mvpRole = roleList[0];
      mvpRole.isMvp = true;
    }

    // 5. 18-week starfield (126 days) — 兼容数组形态与后端 { cells, days, weeks } 对象形态
    const rawHeat = Array.isArray(raw.heatmap18w)
      ? raw.heatmap18w
      : (Array.isArray(raw.heatmap18w?.cells)
          ? raw.heatmap18w.cells
          : (Array.isArray(raw.heatmap18w?.days)
              ? raw.heatmap18w.days
              : (Array.isArray(raw.heatmap18w?.weeks) ? raw.heatmap18w.weeks.flat() : [])));
    const heatmap18w = [];
    if (rawHeat.length > 0) {
      const slice = rawHeat.slice(-126);
      let maxTok = 1;
      for (const h of slice) {
        const tk = Number(h?.totalTokens ?? h?.tokens ?? 0);
        if (tk > maxTok) maxTok = tk;
      }
      for (const h of slice) {
        const tk = Math.max(0, Number(h?.totalTokens ?? h?.tokens ?? 0));
        const turns = Math.max(0, Number(h?.turns ?? h?.requests ?? 0));
        const hHit = h?.cacheHitRate ?? h?.cacheHitRatio;
        const cr = Number.isFinite(Number(h?.cacheHitPct))
          ? Math.round(Number(h.cacheHitPct))
          : (hHit !== undefined && hHit !== null && Number.isFinite(Number(hHit)) ? Math.round(Number(hHit) * 100) : 0);
        let lv = Number.isFinite(Number(h?.level)) ? Math.max(0, Math.min(4, Math.round(Number(h.level)))) : 0;
        if (!Number.isFinite(Number(h?.level)) && tk > 0) {
          const r = tk / maxTok;
          lv = r >= 0.75 ? 4 : (r >= 0.45 ? 3 : (r >= 0.18 ? 2 : 1));
        }
        heatmap18w.push({
          date: String(h?.date || ''),
          tokens: tk,
          turns,
          cacheHitPct: cr,
          level: lv,
        });
      }
    } else {
      const todayD = new Date();
      for (let i = 125; i >= 0; i -= 1) {
        const d = new Date(todayD.getTime() - i * 86_400_000);
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        heatmap18w.push({ date: y + '-' + m + '-' + day, tokens: 0, turns: 0, cacheHitPct: 0, level: 0 });
      }
    }

    const isAlert = current.contextPct >= 85 || quota.state === 'low' || (quota.synced && quota.effectiveRemainingPct !== null && quota.effectiveRemainingPct <= 20);
    const out = {
      generatedAt: Number(raw.generatedAt) || Date.now(),
      current,
      quota,
      today,
      roles: roleList,
      mvpRole,
      heatmap18w,
      daily30d: Array.isArray(raw.daily30d) ? raw.daily30d : [],
      topSessions: Array.isArray(raw.topSessions) ? raw.topSessions : [],
      isAlert,
      isOffline,
      loadState,
    };
    out.commentary = pickNekoCommentary(out, activeRole, isZhUi());
    normalizedModel = out;
    return out;
  }

  /* ==================== 浏览器空洞避让 & 视口安全坐标 ==================== */
  function getBrowserHoleRect() {
    const hole = document.querySelector('[data-has-browser-hole="true"], [data-has-browser-hole="1"]');
    if (!hole || !hole.isConnected) return null;
    const r = hole.getBoundingClientRect();
    if (r.width < 40 || r.height < 40) return null;
    return r;
  }

  function getSafeViewportRect() {
    const vw = window.innerWidth || 1280;
    const vh = window.innerHeight || 800;
    const conv = document.querySelector('[data-testid="conversation-view"], .agy-home, main');
    const cr = conv?.getBoundingClientRect?.();
    let left = cr && cr.width > 240 ? Math.max(8, Math.round(cr.left)) : 16;
    let right = cr && cr.width > 240 ? Math.min(vw - 8, Math.round(cr.right)) : vw - 16;
    let top = cr && cr.height > 200 ? Math.max(40, Math.round(cr.top)) : 44;
    let bottom = cr && cr.height > 200 ? Math.min(vh - 12, Math.round(cr.bottom)) : vh - 16;

    const hole = getBrowserHoleRect();
    if (hole) {
      // 如果浏览器空洞在右侧，将安全右边界钳位在空洞左侧；若在左侧，钳位在空洞右侧
      const holeCenter = (hole.left + hole.right) / 2;
      if (holeCenter > (left + right) / 2) {
        right = Math.min(right, Math.max(left + 260, Math.round(hole.left) - 10));
      } else {
        left = Math.max(left, Math.min(right - 260, Math.round(hole.right) + 10));
      }
    }
    return { left, right, top, bottom, width: Math.max(240, right - left), height: Math.max(180, bottom - top), vw, vh, hasHole: Boolean(hole) };
  }

  /* ==================== 样式表注入（深空暗夜 & 浅色液态晶面双态） ==================== */
  function ensureStyle() {
    let st = document.getElementById(STYLE_ID);
    if (st) return st;
    st = document.createElement('style');
    st.id = STYLE_ID;
    st.textContent = \`
/* Gemineko Hive · Telemetry Deck 14th Widget Slot (4 Optical Morphologies) */
[data-gk-td-native-hidden="1"] {
  display: none !important;
}

@keyframes gkTdOrbitSpin {
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
}
@keyframes gkTdPulseGlow {
  0%, 100% { opacity: 0.72; transform: scale(1); }
  50% { opacity: 1; transform: scale(1.06); }
}
@keyframes gkTdEarTremble {
  0%, 100% { transform: rotate(0deg); }
  22% { transform: rotate(-4deg); }
  50% { transform: rotate(3.5deg); }
  78% { transform: rotate(-2.5deg); }
}
@keyframes gkTdShimmer {
  0% { background-position: -180% 0; }
  100% { background-position: 180% 0; }
}
@keyframes gkTdSyncPulse {
  0%, 100% { box-shadow: 0 0 0 0 rgba(56, 189, 248, 0.36); }
  50% { box-shadow: 0 0 0 5px rgba(56, 189, 248, 0); }
}
@keyframes gkTdOverlayEnter {
  from { opacity: 0; transform: scale(0.95); }
  to { opacity: 1; transform: scale(1); }
}
@keyframes gkTdTipIn {
  from { opacity: 0; transform: scale(0.95); }
  to { opacity: 1; transform: scale(1); }
}

html[data-gk-hidden="1"] #gemineko-telemetry-deck-trigger *,
html[data-gk-hidden="1"] #gemineko-telemetry-deck-panel *,
html[data-gk-hidden="1"] #gemineko-telemetry-home-bridge *,
html[data-gk-hidden="1"] #gemineko-telemetry-chrono-hud * {
  animation-play-state: paused !important;
}
@media (prefers-reduced-motion: reduce) {
  #gemineko-telemetry-deck-trigger *,
  #gemineko-telemetry-deck-panel,
  #gemineko-telemetry-deck-panel *,
  #gemineko-telemetry-home-bridge *,
  #gemineko-telemetry-chrono-hud *,
  #gemineko-telemetry-archive-drawer,
  #gemineko-telemetry-archive-drawer *,
  #gemineko-telemetry-tooltip {
    animation: none !important;
    transition: none !important;
  }
}

/* ---------- 1. 底栏微仪触发器 ---------- */
#\${TRIGGER_ID} {
  --td-accent: var(--gk-role-primary, #8B5CF6);
  --td-cyan: #38BDF8;
  --td-gold: #FBBF24;
  --td-rose: #FB7185;
  --td-bg: rgba(14, 18, 38, 0.78);
  --td-border: rgba(165, 180, 252, 0.30);
  --td-text: #EEF2FF;
  --td-muted: rgba(203, 213, 225, 0.72);
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 28px;
  padding: 0 8px 0 4px;
  margin: 0 4px;
  border-radius: 999px;
  border: 1px solid var(--td-border);
  background: var(--td-bg);
  color: var(--td-text);
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", sans-serif;
  font-size: 11px;
  font-weight: 700;
  line-height: 1;
  cursor: pointer;
  user-select: none;
  flex-shrink: 0;
  vertical-align: middle;
  backdrop-filter: blur(12px) saturate(145%);
  -webkit-backdrop-filter: blur(12px) saturate(145%);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.14), 0 4px 12px -6px rgba(56, 189, 248, 0.45);
  transition: transform var(--gk-dur-fast, 160ms) var(--gk-ease-out, cubic-bezier(0.22, 1, 0.36, 1)), border-color var(--gk-dur-fast, 160ms) ease, box-shadow var(--gk-dur-fast, 160ms) ease, background var(--gk-dur-fast, 160ms) ease;
}
#\${TRIGGER_ID}[data-gk-td-scheme="light"] {
  --td-bg: linear-gradient(135deg, rgba(255, 255, 255, 0.94), rgba(238, 244, 255, 0.90));
  --td-border: rgba(99, 102, 241, 0.28);
  --td-text: #1E1B4B;
  --td-muted: rgba(71, 85, 105, 0.78);
  box-shadow: inset 0 1px 0 #FFFFFF, 0 4px 12px -6px rgba(99, 102, 241, 0.24);
}
#\${TRIGGER_ID}:hover {
  transform: translateY(-1px);
  border-color: rgba(103, 232, 249, 0.65);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.22), 0 6px 16px -6px rgba(139, 92, 246, 0.52);
}
#\${TRIGGER_ID}[data-gk-td-renderer="archive-console"] {
  padding: 0 7px 0 5px;
}
#\${TRIGGER_ID}.is-alert {
  border-color: rgba(251, 113, 133, 0.78) !important;
  box-shadow: 0 0 0 1px rgba(251, 113, 133, 0.32), 0 0 16px -3px rgba(251, 113, 133, 0.64) !important;
}
#\${TRIGGER_ID}.is-alert .gk-td-trig-svg {
  animation: gkTdPulseGlow 1.5s ease-in-out infinite;
}
#\${TRIGGER_ID}[data-gk-td-renderer="neko-bridge"].is-alert .gk-td-trig-svg {
  animation: gkTdEarTremble 0.85s ease-in-out infinite;
}
#\${TRIGGER_ID}.is-streaming .gk-td-orbit-spin {
  transform-origin: 14px 14px;
  animation: gkTdOrbitSpin 2.8s linear infinite;
}
#\${TRIGGER_ID} .gk-td-trig-svg {
  width: 22px;
  height: 22px;
  display: block;
  flex-shrink: 0;
}
#\${TRIGGER_ID} .gk-td-trig-txt {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  letter-spacing: -0.01em;
}
#\${TRIGGER_ID} .gk-td-trig-sub {
  font-size: 9.5px;
  font-weight: 600;
  color: var(--td-muted);
  white-space: nowrap;
}
#\${TRIGGER_ID}.is-loading .gk-td-trig-txt {
  opacity: 0.7;
}
#\${TRIGGER_ID} .gk-td-offline-dot {
  width: 6px;
  height: 6px;
  border-radius: 999px;
  background: #F59E0B;
  box-shadow: 0 0 6px #F59E0B;
  flex-shrink: 0;
}

/* ---------- 2. 共享光学面板 Token ---------- */
#\${PANEL_ID},
#\${HOME_BRIDGE_ID},
#\${CHRONO_HUD_ID},
#\${ARCHIVE_DRAWER_ID} {
  --td-surface: linear-gradient(155deg, rgba(10, 14, 34, 0.94) 0%, rgba(20, 18, 52, 0.94) 55%, rgba(12, 22, 46, 0.94) 100%);
  --td-card: rgba(255, 255, 255, 0.048);
  --td-card-hover: rgba(255, 255, 255, 0.08);
  --td-border: rgba(165, 180, 252, 0.22);
  --td-border-strong: rgba(125, 211, 252, 0.42);
  --td-text: #F1F5F9;
  --td-sub: rgba(203, 213, 225, 0.72);
  --td-accent: var(--gk-role-primary, #8B5CF6);
  --td-cyan: #38BDF8;
  --td-gold: #FBBF24;
  --td-emerald: #34D399;
  --td-rose: #FB7185;
  --td-shadow: 0 24px 64px -16px rgba(2, 6, 23, 0.78), inset 0 1px 0 rgba(255, 255, 255, 0.14);
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
  color: var(--td-text);
  box-sizing: border-box;
}
#\${PANEL_ID} *,
#\${HOME_BRIDGE_ID} *,
#\${CHRONO_HUD_ID} *,
#\${ARCHIVE_DRAWER_ID} * {
  box-sizing: border-box;
}
#\${PANEL_ID}[data-gk-td-scheme="light"],
#\${HOME_BRIDGE_ID}[data-gk-td-scheme="light"],
#\${CHRONO_HUD_ID}[data-gk-td-scheme="light"],
#\${ARCHIVE_DRAWER_ID}[data-gk-td-scheme="light"] {
  --td-surface: linear-gradient(155deg, rgba(252, 253, 255, 0.96) 0%, rgba(240, 245, 255, 0.95) 55%, rgba(246, 240, 255, 0.95) 100%);
  --td-card: rgba(255, 255, 255, 0.76);
  --td-card-hover: rgba(255, 255, 255, 0.96);
  --td-border: rgba(99, 102, 241, 0.20);
  --td-border-strong: rgba(79, 70, 229, 0.42);
  --td-text: #1E1B4B;
  --td-sub: rgba(71, 85, 105, 0.80);
  --td-cyan: #0284C7;
  --td-gold: #D97706;
  --td-emerald: #059669;
  --td-rose: #E11D48;
  --td-shadow: 0 24px 56px -18px rgba(79, 70, 229, 0.24), inset 0 1px 0 #FFFFFF;
}

/* ---------- 3. 居中星穹全息大看板浮层 ---------- */
#\${PANEL_ID} {
  position: fixed;
  z-index: var(--gk-z-popover, 2147483610);
  width: min(860px, calc(100vw - 32px));
  max-height: calc(100vh - 56px);
  overflow-y: auto;
  overflow-x: hidden;
  overscroll-behavior: contain;
  border-radius: 20px;
  background: var(--td-surface);
  border: 1px solid var(--td-border);
  box-shadow: var(--td-shadow);
  backdrop-filter: blur(22px) saturate(160%);
  -webkit-backdrop-filter: blur(22px) saturate(160%);
  padding: 16px 18px 16px;
  display: none;
}
#\${PANEL_ID}.is-open {
  display: block;
  animation: gkTdOverlayEnter var(--gk-dur-base, 220ms) var(--gk-ease-out, cubic-bezier(0.22, 1, 0.36, 1)) both;
}
#\${PANEL_ID}::before {
  content: "";
  position: absolute;
  inset: 0;
  pointer-events: none;
  border-radius: inherit;
  background:
    radial-gradient(48% 36% at 12% 8%, rgba(139, 92, 246, 0.16), transparent 72%),
    radial-gradient(42% 34% at 88% 12%, rgba(56, 189, 248, 0.14), transparent 70%);
}
.gk-td-head {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 12px;
  flex-wrap: wrap;
}
.gk-td-brand {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  font-weight: 800;
  letter-spacing: 0.01em;
}
.gk-td-pill {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 10.5px;
  font-weight: 700;
  background: rgba(139, 92, 246, 0.16);
  border: 1px solid rgba(139, 92, 246, 0.34);
  color: var(--td-text);
}
.gk-td-pill.is-warn {
  background: rgba(251, 113, 133, 0.18);
  border-color: rgba(251, 113, 133, 0.50);
  color: var(--td-rose);
}
.gk-td-pill.is-offline {
  background: rgba(245, 158, 11, 0.16);
  border-color: rgba(245, 158, 11, 0.44);
  color: var(--td-gold);
}
.gk-td-toolbar {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex-wrap: wrap;
}
.gk-td-btn {
  border: 1px solid var(--td-border);
  background: var(--td-card);
  color: var(--td-text);
  border-radius: 8px;
  padding: 4px 8px;
  font-size: 11px;
  font-weight: 700;
  line-height: 1.2;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  white-space: nowrap;
  transition: background 0.15s ease, border-color 0.15s ease, transform 0.14s ease;
}
.gk-td-btn:hover {
  background: var(--td-card-hover);
  border-color: var(--td-border-strong);
  transform: translateY(-0.5px);
}
.gk-td-btn.is-active {
  background: linear-gradient(135deg, rgba(139, 92, 246, 0.32), rgba(56, 189, 248, 0.26));
  border-color: var(--td-border-strong);
  box-shadow: 0 0 12px -4px rgba(139, 92, 246, 0.65);
}
.gk-td-btn.is-primary {
  background: linear-gradient(135deg, #6366F1, #0EA5E9);
  border-color: transparent;
  color: #FFFFFF;
}
.gk-td-btn.is-primary:hover {
  filter: brightness(1.08);
}
.gk-td-btn.is-sync-pulse {
  background: linear-gradient(135deg, rgba(14, 165, 233, 0.24), rgba(139, 92, 246, 0.24));
  border-color: rgba(56, 189, 248, 0.56);
  animation: gkTdSyncPulse 2.2s ease-in-out infinite;
}

.gk-td-grid-2 {
  position: relative;
  z-index: 2;
  display: grid;
  grid-template-columns: 1.15fr 1fr;
  gap: 12px;
  margin-bottom: 12px;
}
@media (max-width: 720px) {
  .gk-td-grid-2 { grid-template-columns: 1fr; }
}
.gk-td-card {
  position: relative;
  border-radius: 14px;
  padding: 12px 14px;
  background: var(--td-card);
  border: 1px solid var(--td-border);
}
.gk-td-card-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 11.5px;
  font-weight: 800;
  color: var(--td-sub);
  margin-bottom: 10px;
  letter-spacing: 0.02em;
}

/* 双轨引力星盘 */
.gk-td-orrery-body {
  display: flex;
  align-items: center;
  gap: 14px;
}
.gk-td-orrery-svg {
  width: 116px;
  height: 116px;
  flex-shrink: 0;
}
.gk-td-orrery-stats {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 7px;
}
.gk-td-pool-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 6px 9px;
  border-radius: 10px;
  background: rgba(148, 163, 184, 0.08);
  border: 1px solid rgba(148, 163, 184, 0.14);
}
.gk-td-pool-val {
  font-size: 15px;
  font-weight: 900;
  font-variant-numeric: tabular-nums;
}
.gk-td-group-tabs {
  display: inline-flex;
  gap: 3px;
}
.gk-td-group-tab {
  border: 1px solid var(--td-border);
  background: transparent;
  color: var(--td-sub);
  border-radius: 6px;
  padding: 2px 6px;
  font-size: 10px;
  font-weight: 700;
  cursor: pointer;
}
.gk-td-group-tab.is-on {
  background: rgba(139, 92, 246, 0.22);
  color: var(--td-text);
  border-color: var(--td-border-strong);
}

/* 上下文奇点 & 缓存折射 */
.gk-td-metric-big {
  font-size: 22px;
  font-weight: 900;
  font-variant-numeric: tabular-nums;
  line-height: 1.1;
}
.gk-td-prism-track {
  height: 8px;
  border-radius: 999px;
  background: rgba(148, 163, 184, 0.18);
  overflow: hidden;
  margin: 6px 0;
}
.gk-td-prism-fill {
  width: 100%;
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, #38BDF8, #8B5CF6, #EC4899);
  transform-origin: left center;
  transition: transform var(--gk-dur-base, 220ms) var(--gk-ease-out, cubic-bezier(0.22, 1, 0.36, 1));
}
.gk-td-prism-fill.is-warn {
  background: linear-gradient(90deg, #F59E0B, #FB7185);
}
.gk-td-kv-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 6px;
  margin-top: 8px;
}
.gk-td-kv {
  padding: 6px 8px;
  border-radius: 9px;
  background: rgba(148, 163, 184, 0.08);
}
.gk-td-kv-k {
  font-size: 9.5px;
  color: var(--td-sub);
}
.gk-td-kv-v {
  font-size: 12.5px;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
  margin-top: 2px;
}

/* 5 哈基米 MVP 榜 */
.gk-td-role-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.gk-td-role-row {
  display: grid;
  grid-template-columns: 96px 1fr 48px;
  align-items: center;
  gap: 8px;
  font-size: 11px;
}
.gk-td-role-bar-bg {
  height: 7px;
  border-radius: 999px;
  background: rgba(148, 163, 184, 0.16);
  overflow: hidden;
}
.gk-td-role-bar-fg {
  width: 100%;
  height: 100%;
  border-radius: 999px;
  transform-origin: left center;
  transition: transform var(--gk-dur-base, 220ms) var(--gk-ease-out, cubic-bezier(0.22, 1, 0.36, 1));
}

/* 猫娘战报点评 + 晒图 */
.gk-td-neko-box {
  display: flex;
  align-items: center;
  gap: 10px;
}
.gk-td-neko-sprite {
  width: 72px;
  height: 72px;
  object-fit: contain;
  flex-shrink: 0;
  filter: drop-shadow(0 6px 12px rgba(139, 92, 246, 0.28));
}
.gk-td-comment-bubble {
  flex: 1 1 auto;
  min-width: 0;
  padding: 9px 11px;
  border-radius: 12px;
  background: rgba(139, 92, 246, 0.10);
  border: 1px solid rgba(139, 92, 246, 0.26);
  font-size: 11.5px;
  line-height: 1.48;
}
.gk-td-share-row {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 9px;
  flex-wrap: wrap;
}

/* 18 周星海活跃图 */
.gk-td-starfield-wrap {
  position: relative;
  z-index: 2;
}
.gk-td-starfield-grid {
  display: grid;
  grid-template-columns: repeat(18, minmax(0, 1fr));
  gap: 3px;
  padding: 6px 4px 2px;
}
.gk-td-star-col {
  display: flex;
  flex-direction: column;
  gap: 3px;
  align-items: center;
}
.gk-td-star-cell {
  width: 14px;
  height: 14px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 999px;
  cursor: pointer;
  transition: transform 0.14s ease;
}
.gk-td-star-cell:hover {
  transform: scale(1.38);
}

/* 骨架星辉加载态 */
.gk-td-skel {
  border-radius: 8px;
  background: linear-gradient(90deg, rgba(148, 163, 184, 0.10) 25%, rgba(125, 211, 252, 0.24) 50%, rgba(148, 163, 184, 0.10) 75%);
  background-size: 240% 100%;
  animation: gkTdShimmer 1.6s ease-in-out infinite;
}

/* ---------- 4. 哈基米舰桥首页战报大看板 ---------- */
#\${HOME_BRIDGE_ID} {
  position: relative;
  z-index: 12;
  width: min(760px, 94%);
  margin: 12px auto 4px;
  border-radius: 18px;
  padding: 12px 14px;
  background: var(--td-surface);
  border: 1px solid var(--td-border);
  box-shadow: var(--td-shadow);
  backdrop-filter: blur(18px) saturate(150%);
  -webkit-backdrop-filter: blur(18px) saturate(150%);
}
.gk-td-bridge-grid {
  display: grid;
  grid-template-columns: 1.25fr 1fr 0.95fr;
  gap: 10px;
  align-items: center;
}
@media (max-width: 760px) {
  .gk-td-bridge-grid { grid-template-columns: 1fr; }
}

/* ---------- 5. 星象天文钟 HUD（贴顶 / 贴侧） ---------- */
#\${CHRONO_HUD_ID} {
  position: fixed;
  z-index: var(--gk-z-drawer, 2147483600);
  background: var(--td-surface);
  border: 1px solid var(--td-border-strong);
  box-shadow: var(--td-shadow);
  backdrop-filter: blur(18px) saturate(155%);
  -webkit-backdrop-filter: blur(18px) saturate(155%);
  display: none;
}
#\${CHRONO_HUD_ID}.is-open {
  display: flex;
}
#\${CHRONO_HUD_ID}[data-dock="top"] {
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  height: 40px;
  padding: 0 10px;
  border-radius: 999px;
}
#\${CHRONO_HUD_ID}[data-dock="side"] {
  flex-direction: column;
  align-items: stretch;
  gap: 8px;
  width: 196px;
  padding: 10px 10px 11px;
  border-radius: 16px;
}
.gk-td-vernier-item {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 11px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.gk-td-vernier-bar {
  width: 44px;
  height: 5px;
  border-radius: 999px;
  background: rgba(148, 163, 184, 0.22);
  overflow: hidden;
  display: inline-block;
}
.gk-td-vernier-fill {
  width: 100%;
  height: 100%;
  display: block;
  border-radius: 999px;
  background: linear-gradient(90deg, #38BDF8, #8B5CF6);
  transform-origin: left center;
  transition: transform var(--gk-dur-base, 220ms) var(--gk-ease-out, cubic-bezier(0.22, 1, 0.36, 1));
}

/* ---------- 6. 档案馆兜底抽屉 ---------- */
#\${ARCHIVE_DRAWER_ID} {
  position: fixed;
  top: 44px;
  right: 12px;
  bottom: 12px;
  width: min(560px, calc(100vw - 48px));
  z-index: var(--gk-z-drawer, 2147483600);
  border-radius: 16px;
  background: var(--td-surface);
  border: 1px solid var(--td-border-strong);
  box-shadow: var(--td-shadow);
  display: none;
  flex-direction: column;
  overflow: hidden;
  overscroll-behavior: contain;
}
#\${ARCHIVE_DRAWER_ID}.is-open {
  display: flex;
  animation: gkTdOverlayEnter var(--gk-dur-base, 220ms) var(--gk-ease-out, cubic-bezier(0.22, 1, 0.36, 1)) both;
}
.gk-td-drawer-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 12px;
  border-bottom: 1px solid var(--td-border);
  font-size: 12px;
  font-weight: 800;
}
#\${ARCHIVE_DRAWER_ID} iframe {
  flex: 1 1 auto;
  width: 100%;
  border: none;
  background: transparent;
  overscroll-behavior: contain;
}

/* ---------- 7. 悬浮星图 Tooltip ---------- */
#\${TOOLTIP_ID} {
  position: fixed;
  z-index: var(--gk-z-tooltip, 2147483620);
  pointer-events: none;
  padding: 6px 10px;
  border-radius: 9px;
  background: rgba(10, 14, 34, 0.95);
  border: 1px solid rgba(125, 211, 252, 0.42);
  color: #F8FAFC;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", sans-serif;
  font-size: 11px;
  line-height: 1.4;
  box-shadow: 0 10px 26px rgba(0, 0, 0, 0.48);
  display: none;
  width: max-content;
  max-width: min(320px, calc(100vw - 16px));
  white-space: normal;
  animation: gkTdTipIn var(--gk-dur-fast, 160ms) var(--gk-ease-out, cubic-bezier(0.22, 1, 0.36, 1)) both;
}
\`;
    document.head?.appendChild(st);
    return st;
  }

  /* ==================== 4 套底栏微仪 SVG 渲染 ==================== */
  function buildTriggerSvg(renderer, m, scheme) {
    const isDark = scheme !== 'light';
    const ctxRatio = Math.max(0, Math.min(1, Number(m?.current?.contextRatio) || 0));
    const qSynced = Boolean(m?.quota?.synced && m?.quota?.effectiveRemainingPct !== null);
    const qRatio = qSynced ? Math.max(0, Math.min(1, Number(m.quota.effectiveRemainingPct) / 100)) : 0.72;
    const isAlert = Boolean(m?.isAlert);
    const colPrimary = isAlert ? '#FB7185' : (isDark ? '#38BDF8' : '#0284C7');
    const colAccent = isAlert ? '#F59E0B' : (isDark ? '#A78BFA' : '#6366F1');
    const trackCol = isDark ? 'rgba(148,163,184,0.22)' : 'rgba(99,102,241,0.18)';

    if (renderer === 'neko-bridge') {
      // 星钻猫耳棱镜充能徽章（折射切面液位）
      const fillH = Math.round(6 + ctxRatio * 14);
      const yTop = 23 - fillH;
      const clipId = 'gk-td-cat-clip-' + INSTANCE_ID;
      return \`<svg class="gk-td-trig-svg" viewBox="0 0 28 28" aria-hidden="true">
        <defs>
          <clipPath id="\${clipId}">
            <path d="M5 12 L7.5 4.5 L12.2 9.2 L15.8 9.2 L20.5 4.5 L23 12 L21.5 21.5 L14 25 L6.5 21.5 Z" />
          </clipPath>
          <linearGradient id="gk-td-prism-g" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="\${colPrimary}" />
            <stop offset="100%" stop-color="\${colAccent}" />
          </linearGradient>
        </defs>
        <path d="M5 12 L7.5 4.5 L12.2 9.2 L15.8 9.2 L20.5 4.5 L23 12 L21.5 21.5 L14 25 L6.5 21.5 Z" fill="\${trackCol}" stroke="\${colAccent}" stroke-width="1.4" stroke-linejoin="round" />
        <g clip-path="url(#\${clipId})">
          <rect x="3" y="\${yTop}" width="22" height="\${fillH + 3}" fill="url(#gk-td-prism-g)" opacity="0.82" />
          <path d="M4 \${yTop + 2} L24 \${Math.max(4, yTop - 3)} L24 \${yTop + 1} L4 \${yTop + 6} Z" fill="#FFFFFF" opacity="0.32" />
        </g>
        <path d="M14 11 L15.4 14 L18.4 15.2 L15.4 16.4 L14 19.4 L12.6 16.4 L9.6 15.2 L12.6 14 Z" fill="#FFFFFF" opacity="0.92" />
      </svg>\`;
    }

    if (renderer === 'chronograph-hud') {
      // 蓝宝石微型星象陀飞轮双指针（短针上下文、长针配额）
      const ctxDeg = Math.round(-90 + ctxRatio * 300);
      const qDeg = Math.round(-90 + qRatio * 300);
      const ticks = [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((a) => {
        const rad = (a * Math.PI) / 180;
        const x1 = (14 + Math.cos(rad) * 10).toFixed(1);
        const y1 = (14 + Math.sin(rad) * 10).toFixed(1);
        const x2 = (14 + Math.cos(rad) * 11.6).toFixed(1);
        const y2 = (14 + Math.sin(rad) * 11.6).toFixed(1);
        return \`<line x1="\${x1}" y1="\${y1}" x2="\${x2}" y2="\${y2}" stroke="\${isDark ? 'rgba(226,232,240,0.48)' : 'rgba(51,65,85,0.46)'}" stroke-width="\${a % 90 === 0 ? 1.4 : 0.8}" />\`;
      }).join('');
      return \`<svg class="gk-td-trig-svg" viewBox="0 0 28 28" aria-hidden="true">
        <circle cx="14" cy="14" r="12" fill="\${isDark ? 'rgba(10,16,38,0.85)' : 'rgba(255,255,255,0.92)'}" stroke="\${colPrimary}" stroke-width="1.35" />
        \${ticks}
        <g class="gk-td-orbit-spin">
          <circle cx="14" cy="14" r="4.2" fill="none" stroke="\${colAccent}" stroke-width="0.9" stroke-dasharray="2 2" />
        </g>
        <line x1="14" y1="14" x2="14" y2="8" stroke="#FBBF24" stroke-width="1.7" stroke-linecap="round" transform="rotate(\${ctxDeg + 90} 14 14)" />
        <line x1="14" y1="14" x2="14" y2="5.5" stroke="\${qSynced ? colPrimary : '#94A3B8'}" stroke-width="1.35" stroke-linecap="round" stroke-dasharray="\${qSynced ? '' : '1.5 1.5'}" transform="rotate(\${qDeg + 90} 14 14)" />
        <circle cx="14" cy="14" r="1.9" fill="#FFFFFF" stroke="\${colAccent}" stroke-width="0.8" />
      </svg>\`;
    }

    if (renderer === 'archive-console') {
      // 极简星晶微入口
      return \`<svg class="gk-td-trig-svg" viewBox="0 0 28 28" aria-hidden="true">
        <polygon points="14,3 23,14 14,25 5,14" fill="\${isDark ? 'rgba(139,92,246,0.22)' : 'rgba(99,102,241,0.14)'}" stroke="\${colPrimary}" stroke-width="1.4" stroke-linejoin="round" />
        <polygon points="14,7.5 19,14 14,20.5 9,14" fill="\${colAccent}" opacity="0.72" />
        <circle cx="14" cy="14" r="2.2" fill="#FFFFFF" />
      </svg>\`;
    }

    // 默认 astral-orrery：悬浮双轨星核 / 月相盈亏
    const outerR = 11.2;
    const outerC = 2 * Math.PI * outerR;
    const outerDash = qSynced ? (outerC * qRatio).toFixed(1) + ' ' + outerC.toFixed(1) : '3.5 3.5';
    const innerR = 6.6;
    const innerC = 2 * Math.PI * innerR;
    const innerDash = (innerC * Math.max(0.06, ctxRatio)).toFixed(1) + ' ' + innerC.toFixed(1);
    return \`<svg class="gk-td-trig-svg" viewBox="0 0 28 28" aria-hidden="true">
      <circle cx="14" cy="14" r="\${outerR}" fill="none" stroke="\${trackCol}" stroke-width="1.8" />
      <circle cx="14" cy="14" r="\${outerR}" fill="none" stroke="\${qSynced ? colPrimary : '#94A3B8'}" stroke-width="2" stroke-linecap="round" stroke-dasharray="\${outerDash}" transform="rotate(-90 14 14)" />
      <circle cx="14" cy="14" r="\${innerR}" fill="none" stroke="\${trackCol}" stroke-width="1.8" />
      <circle cx="14" cy="14" r="\${innerR}" fill="none" stroke="\${colAccent}" stroke-width="2" stroke-linecap="round" stroke-dasharray="\${innerDash}" transform="rotate(-90 14 14)" />
      <g class="gk-td-orbit-spin">
        <circle cx="14" cy="2.8" r="1.6" fill="#FFFFFF" />
      </g>
      <circle cx="14" cy="14" r="3" fill="\${isAlert ? '#FB7185' : colAccent}" />
      <circle cx="15.3" cy="13.2" r="2.3" fill="\${isDark ? '#0E1226' : '#F4F7FF'}" opacity="\${Math.max(0.1, (1 - ctxRatio) * 0.92).toFixed(2)}" />
    </svg>\`;
  }

  /* ==================== 原生指示器柔和接管与无损还原 ==================== */
  function restoreNativeIndicator() {
    document.querySelectorAll('[data-gk-td-native-hidden="1"]').forEach((el) => {
      el.removeAttribute('data-gk-td-native-hidden');
    });
    capturedNativeIndicator = null;
  }

  function findComposerContainer() {
    const byId = document.getElementById('antigravity.agentSidePanelInputBox');
    if (byId && byId.isConnected) {
      return byId.closest('.surface-composer-card, .surface-composer, form') || byId;
    }
    const card = document.querySelector('.surface-composer-card, .surface-composer');
    if (card && card.isConnected) return card;
    const ms = document.querySelector('[data-testid="model-selector-trigger"]');
    return ms?.closest?.('form, div') || null;
  }

  function findNativeQuotaIndicator(composer) {
    if (!composer) return null;
    const nodes = composer.querySelectorAll('button, [role="button"], [role="progressbar"]');
    for (let i = 0; i < nodes.length; i += 1) {
      const el = nodes[i];
      if (!el || el.id === TRIGGER_ID || el.closest?.('[data-gk-td-injected="1"], [data-gk-mr-injected="1"]')) continue;
      const tid = String(el.getAttribute?.('data-testid') || '');
      if (tid === 'model-selector-trigger' || tid === 'send-button' || tid === 'input-cancel-button') continue;
      const label = String(el.getAttribute?.('aria-label') || '') + ' ' + String(el.getAttribute?.('title') || '') + ' ' + tid;
      if (/(?:context\s*(?:and|&)?\s*quota|quota\s*indicator|context\s*indicator|context\s*window|上下文.*配额|记忆容量)/i.test(label)) {
        return el;
      }
    }
    return null;
  }

  function ensureTriggerMounted() {
    const renderer = resolveRenderer();
    if (renderer === 'native') {
      teardownAllInjectedUi();
      return;
    }
    ensureStyle();
    const composer = findComposerContainer();
    if (!composer) return;

    const nativeInd = findNativeQuotaIndicator(composer);
    if (nativeInd) {
      capturedNativeIndicator = nativeInd;
      if (nativeInd.getAttribute('data-gk-td-native-hidden') !== '1') {
        nativeInd.setAttribute('data-gk-td-native-hidden', '1');
      }
    }

    let trigger = document.getElementById(TRIGGER_ID);
    if (!trigger) {
      trigger = document.createElement('button');
      trigger.id = TRIGGER_ID;
      trigger.type = 'button';
      trigger.setAttribute('data-gk-td-injected', '1');
      trigger.setAttribute('data-gemineko-own', '1');
      trigger.addEventListener('click', (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        const curR = resolveRenderer();
        if (curR === 'archive-console') {
          void openSidecarTelemetryArchive();
        } else if (curR === 'chronograph-hud') {
          toggleChronoHud();
        } else {
          toggleMainPanel();
        }
      });
      trigger.addEventListener('contextmenu', (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        toggleMainPanel(true);
      });
    }

    // 锚定位置：优先紧贴原生指示器原位；其次紧贴发送/停止按钮左侧；最后兜底模型选择器右侧
    let desiredParent = null;
    let insertMode = 'beforebegin';
    let refNode = null;

    if (nativeInd && nativeInd.parentElement) {
      desiredParent = nativeInd.parentElement;
      refNode = nativeInd;
      insertMode = 'beforebegin';
    } else {
      const sendBtn = composer.querySelector('[data-testid="send-button"], [data-testid="input-cancel-button"], [data-testid="stop-button"]');
      if (sendBtn && sendBtn.parentElement) {
        let anchor = sendBtn;
        const p = sendBtn.parentElement;
        if (p && p.children.length === 1 && p.parentElement && p.parentElement !== composer) {
          anchor = p;
        }
        desiredParent = anchor.parentElement;
        refNode = anchor;
        insertMode = 'beforebegin';
      } else {
        const msBtn = composer.querySelector('[data-testid="model-selector-trigger"]');
        if (msBtn && msBtn.parentElement) {
          desiredParent = msBtn.parentElement;
          refNode = msBtn;
          insertMode = 'afterend';
        }
      }
    }

    if (desiredParent && refNode && refNode.isConnected) {
      const alreadyPlaced = insertMode === 'beforebegin'
        ? (trigger.parentElement === desiredParent && trigger.nextElementSibling === refNode)
        : (trigger.parentElement === desiredParent && trigger.previousElementSibling === refNode);
      if (!alreadyPlaced) {
        try { refNode.insertAdjacentElement(insertMode, trigger); } catch {}
      }
    }

    renderTriggerContent(trigger);
  }

  function renderTriggerContent(triggerEl) {
    const trigger = triggerEl || document.getElementById(TRIGGER_ID);
    if (!trigger) return;
    const renderer = resolveRenderer();
    const scheme = resolveScheme();
    currentScheme = scheme;
    const m = normalizedModel || buildNormalizedModel();
    const zh = isZhUi();

    trigger.setAttribute('data-gk-td-renderer', renderer);
    trigger.setAttribute('data-gk-td-scheme', scheme);
    trigger.classList.toggle('is-alert', Boolean(m.isAlert));
    trigger.classList.toggle('is-streaming', Boolean(m.current.streaming));
    trigger.classList.toggle('is-loading', loadState === 'loading' && !overviewRaw);

    const svgHtml = buildTriggerSvg(renderer, m, scheme);
    let textHtml = '';
    if (renderer === 'archive-console') {
      textHtml = \`<span class="gk-td-trig-txt">\${zh ? '档案馆' : 'Archive'}</span>\`;
    } else {
      const ctxStr = m.current.contextPct + '%';
      const qStr = m.quota.synced && m.quota.effectiveRemainingPct !== null
        ? (m.quota.effectiveRemainingPct + '%')
        : (zh ? '待同步' : 'Sync');
      textHtml = \`<span class="gk-td-trig-txt">\${ctxStr}</span><span class="gk-td-trig-sub">· \${qStr}</span>\`;
    }
    const offlineDot = isOffline ? '<span class="gk-td-offline-dot" title="Sidecar 离线，展示本地缓存快照"></span>' : '';
    const html = svgHtml + textHtml + offlineDot;
    if (trigger.dataset.sig !== html) {
      trigger.innerHTML = html;
      trigger.dataset.sig = html;
    }
    const qTip = m.quota.synced && m.quota.effectiveRemainingPct !== null
      ? ('配额余量 ' + m.quota.effectiveRemainingPct + '%')
      : '官方配额待同步（点击一键拉取）';
    trigger.title = 'Gemineko 数据观测台 · 上下文 ' + m.current.contextPct + '% · ' + qTip + (isOffline ? ' · 离线缓存' : '');
  }

  /* ==================== 4 枚形态快切 + 原生 + 档案馆工具栏 ==================== */
  function buildMorphSwitcherHtml(activeRenderer, zh, compact = false) {
    const packBtns = PACK_META.filter((p) => p.id !== 'native').map((p) => (
      \`<button type="button" class="gk-td-btn\${p.id === activeRenderer ? ' is-active' : ''}" data-td-switch="\${p.id}" title="热切形态：\${p.label}">\${p.icon}\${compact ? '' : '<span>' + p.short + '</span>'}</button>\`
    )).join('');
    return \`
      \${packBtns}
      <button type="button" class="gk-td-btn" data-td-switch="native" title="切回原版原生指示器">↺\${compact ? '' : (zh ? ' 原生' : ' Native')}</button>
      <button type="button" class="gk-td-btn" data-td-open-archive="1" title="在 Sidecar 打开完整星穹档案馆">↗\${compact ? '' : (zh ? ' 档案馆' : ' Archive')}</button>
    \`;
  }

  /* ==================== 双轨引力星盘 SVG ==================== */
  function buildOrrerySvg(m, scheme) {
    const isDark = scheme !== 'light';
    const q = m.quota;
    const synced = q.synced;
    const wkPct = synced && q.weeklyRemainingPct !== null ? q.weeklyRemainingPct : (synced ? q.effectiveRemainingPct : null);
    const fhPct = synced && q.fiveHourRemainingPct !== null ? q.fiveHourRemainingPct : (synced ? q.effectiveRemainingPct : null);
    const track = isDark ? 'rgba(148,163,184,0.18)' : 'rgba(99,102,241,0.16)';
    const rOut = 48;
    const cOut = 2 * Math.PI * rOut;
    const rIn = 34;
    const cIn = 2 * Math.PI * rIn;

    const wkDash = wkPct !== null ? ((cOut * wkPct) / 100).toFixed(1) + ' ' + cOut.toFixed(1) : '5 6';
    const fhDash = fhPct !== null ? ((cIn * fhPct) / 100).toFixed(1) + ' ' + cIn.toFixed(1) : '4 5';
    const wkCol = wkPct !== null && wkPct <= 20 ? '#FB7185' : (isDark ? '#818CF8' : '#4F46E5');
    const fhCol = fhPct !== null && fhPct <= 20 ? '#F59E0B' : (isDark ? '#38BDF8' : '#0284C7');
    const centerMain = synced && q.effectiveRemainingPct !== null ? (q.effectiveRemainingPct + '%') : '待同步';
    const centerSub = synced ? (q.planLabel || '双池星轨') : '点击拉取';

    return \`<svg class="gk-td-orrery-svg" viewBox="0 0 116 116">
      <circle cx="58" cy="58" r="\${rOut}" fill="none" stroke="\${track}" stroke-width="6.5" />
      <circle cx="58" cy="58" r="\${rOut}" fill="none" stroke="\${wkPct !== null ? wkCol : '#94A3B8'}" stroke-width="6.5" stroke-linecap="round" stroke-dasharray="\${wkDash}" transform="rotate(-90 58 58)" />
      <circle cx="58" cy="58" r="\${rIn}" fill="none" stroke="\${track}" stroke-width="6" />
      <circle cx="58" cy="58" r="\${rIn}" fill="none" stroke="\${fhPct !== null ? fhCol : '#94A3B8'}" stroke-width="6" stroke-linecap="round" stroke-dasharray="\${fhDash}" transform="rotate(-90 58 58)" />
      <circle cx="58" cy="58" r="22" fill="\${isDark ? 'rgba(15,23,42,0.72)' : 'rgba(255,255,255,0.88)'}" stroke="\${isDark ? 'rgba(165,180,252,0.28)' : 'rgba(99,102,241,0.24)'}" stroke-width="1" />
      <text x="58" y="56" text-anchor="middle" fill="\${isDark ? '#F8FAFC' : '#1E1B4B'}" font-size="\${synced ? 15 : 11}" font-weight="900">\${centerMain}</text>
      <text x="58" y="70" text-anchor="middle" fill="\${isDark ? '#94A3B8' : '#64748B'}" font-size="8.5" font-weight="700">\${escapeHtml(centerSub)}</text>
    </svg>\`;
  }

  /* ==================== 18 周星海活跃图 HTML ==================== */
  function buildStarfieldHtml(m, scheme) {
    const isDark = scheme !== 'light';
    const cells = m.heatmap18w || [];
    const cols = [];
    for (let w = 0; w < 18; w += 1) {
      const slice = cells.slice(w * 7, w * 7 + 7);
      const colCells = slice.map((c) => {
        const lv = Math.max(0, Math.min(4, Number(c.level) || 0));
        const starSizes = [3, 4.4, 6.2, 8, 10.5];
        const sz = starSizes[lv];
        const col = lv === 0
          ? (isDark ? 'rgba(148,163,184,0.24)' : 'rgba(148,163,184,0.34)')
          : lv === 1
            ? (isDark ? '#60A5FA' : '#3B82F6')
            : lv === 2
              ? (isDark ? '#818CF8' : '#6366F1')
              : lv === 3
                ? (isDark ? '#C084FC' : '#9333EA')
                : (isDark ? '#FDE047' : '#D97706');
        const glow = lv >= 3 ? \`filter:drop-shadow(0 0 \${lv === 4 ? 4 : 2.5}px \${col});\` : '';
        const shape = lv >= 2
          ? \`<svg width="14" height="14" viewBox="0 0 14 14" style="\${glow}"><path d="M7 \${(7 - sz / 2).toFixed(1)} L\${(7 + sz * 0.16).toFixed(1)} \${(7 - sz * 0.16).toFixed(1)} L\${(7 + sz / 2).toFixed(1)} 7 L\${(7 + sz * 0.16).toFixed(1)} \${(7 + sz * 0.16).toFixed(1)} L7 \${(7 + sz / 2).toFixed(1)} L\${(7 - sz * 0.16).toFixed(1)} \${(7 + sz * 0.16).toFixed(1)} L\${(7 - sz / 2).toFixed(1)} 7 L\${(7 - sz * 0.16).toFixed(1)} \${(7 - sz * 0.16).toFixed(1)} Z" fill="\${col}" /></svg>\`
          : \`<span style="width:\${sz}px;height:\${sz}px;border-radius:999px;background:\${col};display:block;"></span>\`;
        return \`<span class="gk-td-star-cell" data-td-star-date="\${escapeHtml(c.date)}" data-td-star-tok="\${c.tokens}" data-td-star-turns="\${c.turns}" data-td-star-cache="\${c.cacheHitPct}">\${shape}</span>\`;
      }).join('');
      cols.push(\`<div class="gk-td-star-col">\${colCells}</div>\`);
    }
    return \`<div class="gk-td-starfield-grid">\${cols.join('')}</div>\`;
  }

  /* ==================== 居中全息大看板（astral-orrery & neko-bridge 弹层） ==================== */
  function ensureMainPanel() {
    let panel = document.getElementById(PANEL_ID);
    if (panel) return panel;
    panel = document.createElement('div');
    panel.id = PANEL_ID;
    panel.setAttribute('data-gk-td-injected', '1');
    panel.setAttribute('data-gemineko-own', '1');

    panel.addEventListener('click', (ev) => {
      const btn = ev.target?.closest?.('button');
      if (!btn) return;
      ev.preventDefault();
      ev.stopPropagation();
      const sw = btn.getAttribute('data-td-switch');
      if (sw) {
        activateTelemetryPack(sw);
        return;
      }
      if (btn.getAttribute('data-td-close') === '1') {
        closeMainPanel();
        return;
      }
      if (btn.getAttribute('data-td-refresh') === '1') {
        void fetchOverview(true);
        return;
      }
      if (btn.getAttribute('data-td-sync-quota') === '1') {
        void triggerNativeQuotaSync();
        return;
      }
      if (btn.getAttribute('data-td-open-archive') === '1') {
        closeMainPanel();
        void openSidecarTelemetryArchive();
        return;
      }
      const grp = btn.getAttribute('data-td-qgroup');
      if (grp) {
        selectedQuotaGroup = grp;
        buildNormalizedModel();
        renderAllVisibleViews();
        return;
      }
      if (btn.getAttribute('data-td-png-download') === '1') {
        exportBattleReportPng('download', btn);
        return;
      }
      if (btn.getAttribute('data-td-png-copy') === '1') {
        void exportBattleReportPng('copy', btn);
      }
    });

    panel.addEventListener('pointerover', onStarHover);
    panel.addEventListener('pointermove', onStarMove);
    panel.addEventListener('pointerout', onStarLeave);

    document.body?.appendChild(panel);
    return panel;
  }

  function positionMainPanel(panelEl) {
    const panel = panelEl || document.getElementById(PANEL_ID);
    if (!panel || !panelOpen) return;
    const safe = getSafeViewportRect();
    const maxW = Math.min(860, Math.max(300, safe.width - 20));
    panel.style.width = maxW + 'px';
    const pw = panel.offsetWidth || maxW;
    const ph = panel.offsetHeight || 520;
    const left = Math.max(safe.left + 8, Math.round(safe.left + (safe.width - pw) / 2));
    const top = Math.max(safe.top + 8, Math.round(safe.top + Math.max(0, (safe.height - ph) / 2)));
    panel.style.left = left + 'px';
    panel.style.top = top + 'px';
  }

  function renderMainPanel() {
    const panel = document.getElementById(PANEL_ID);
    if (!panel || !panelOpen) return;
    const renderer = resolveRenderer();
    const scheme = resolveScheme();
    const zh = isZhUi();
    const m = normalizedModel || buildNormalizedModel();
    panel.setAttribute('data-gk-td-scheme', scheme);
    panel.setAttribute('data-gk-td-renderer', renderer);

    const serverOrigin = resolveServerOrigin();
    const curRoleMeta = ROLE_META[m.current.role] || ROLE_META.neon;
    const spriteUrl = serverOrigin ? (serverOrigin + '/gemineko-sprites/' + curRoleMeta.sprite + '?q=384') : '';

    const q = m.quota;
    const fhValText = q.synced
      ? (q.fiveHourRemainingPct !== null ? (q.fiveHourRemainingPct + '%') : (q.weeklyRemainingPct !== null ? (zh ? '周单池' : 'Weekly') : (zh ? '待同步' : 'Unsynced')))
      : (zh ? '待同步' : 'Unsynced');
    const wkValText = q.synced
      ? (q.weeklyRemainingPct !== null ? (q.weeklyRemainingPct + '%') : (q.fiveHourRemainingPct !== null ? '—' : (zh ? '待同步' : 'Unsynced')))
      : (zh ? '待同步' : 'Unsynced');
    const fhMeta = [
      q.fiveHourResetInMs > 0 ? ('重置 ' + formatDurationShort(q.fiveHourResetInMs)) : '',
      q.fiveHourEtaMs ? ('ETA ~' + formatDurationShort(q.fiveHourEtaMs)) : '',
    ].filter(Boolean).join(' · ') || (q.synced ? (zh ? '5h 滚动池' : '5h Rolling') : (zh ? '未捕获官方快照' : 'Not synced yet'));
    const wkMeta = [
      q.weeklyResetInMs > 0 ? ('重置 ' + formatDurationShort(q.weeklyResetInMs)) : '',
      q.weeklyEtaMs ? ('ETA ~' + formatDurationShort(q.weeklyEtaMs)) : '',
    ].filter(Boolean).join(' · ') || (q.synced ? (zh ? '每周配额池' : 'Weekly Pool') : (zh ? '不会假报 0%' : 'Never fakes 0%'));

    const qGroups = ['gemini', 'claude_gpt', 'orchestrator'];
    const groupTabsHtml = qGroups.map((g) => (
      \`<button type="button" class="gk-td-group-tab\${q.activeGroup === g ? ' is-on' : ''}" data-td-qgroup="\${g}">\${escapeHtml(getGroupLabel(g, zh))}</button>\`
    )).join('');

    const rolesHtml = (m.roles || []).map((r) => \`
      <div class="gk-td-role-row">
        <div style="display:flex;align-items:center;gap:5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
          <span style="width:8px;height:8px;border-radius:999px;background:\${r.c1};flex-shrink:0;"></span>
          <strong style="overflow:hidden;text-overflow:ellipsis;">\${escapeHtml(zh ? r.name : r.en)}</strong>
          \${r.isMvp ? '<span title="本周劳模 MVP">👑</span>' : ''}
        </div>
        <div class="gk-td-role-bar-bg">
          <div class="gk-td-role-bar-fg" style="transform:scaleX(\${(Math.max(r.tokens > 0 || r.turns > 0 ? 6 : 0, Math.min(100, Number(r.sharePct) || 0)) / 100).toFixed(4)});background:linear-gradient(90deg,\${r.c1},\${r.c2});"></div>
        </div>
        <div style="text-align:right;font-variant-numeric:tabular-nums;color:var(--td-sub);">\${r.turns}轮 · \${r.sharePct}%</div>
      </div>
    \`).join('');

    const isLoadingInitial = loadState === 'loading' && !overviewRaw;
    const titleLabel = renderer === 'neko-bridge'
      ? (zh ? '🐱 哈基米舰桥战报大看板' : '🐱 Neko Bridge Telemetry')
      : (zh ? '✦ 星穹天体观测台' : '✦ Astral Orrery Deck');

    panel.innerHTML = \`
      <div class="gk-td-head">
        <div class="gk-td-brand">
          <span>\${titleLabel}</span>
          \${q.planLabel ? \`<span class="gk-td-pill">\${escapeHtml(q.planLabel)}</span>\` : ''}
          \${q.aiCredits !== null ? \`<span class="gk-td-pill">⚡ \${escapeHtml(String(q.aiCredits))} Credits</span>\` : ''}
          \${m.isAlert ? \`<span class="gk-td-pill is-warn">⚠ \${m.current.contextPct >= 85 ? '上下文逼近压缩线' : '配额余量预警'}</span>\` : ''}
          \${isOffline ? '<span class="gk-td-pill is-offline">⚡ 离线缓存</span>' : ''}
        </div>
        <div class="gk-td-toolbar">
          <button type="button" class="gk-td-btn" data-td-refresh="1" title="手动刷新本地与配额数据">↻</button>
          \${buildMorphSwitcherHtml(renderer, zh, false)}
          <button type="button" class="gk-td-btn" data-td-close="1" title="关闭 (Esc)">✕</button>
        </div>
      </div>

      \${isLoadingInitial ? \`
        <div class="gk-td-grid-2">
          <div class="gk-td-card"><div class="gk-td-skel" style="height:126px;"></div></div>
          <div class="gk-td-card"><div class="gk-td-skel" style="height:126px;"></div></div>
        </div>
      \` : \`
        <div class="gk-td-grid-2">
          <div class="gk-td-card">
            <div class="gk-td-card-title">
              <span>◎ \${zh ? '双轨引力星盘 · 5h / 周配额' : 'Dual-Orbit Quota Pools'}</span>
              <span class="gk-td-group-tabs">\${groupTabsHtml}</span>
            </div>
            <div class="gk-td-orrery-body">
              \${buildOrrerySvg(m, scheme)}
              <div class="gk-td-orrery-stats">
                <div class="gk-td-pool-row">
                  <div>
                    <div style="font-size:11px;font-weight:800;">5h 滚动轨道</div>
                    <div style="font-size:10px;color:var(--td-sub);">\${escapeHtml(fhMeta)}</div>
                  </div>
                  <div class="gk-td-pool-val" style="color:\${q.synced ? 'var(--td-cyan)' : 'var(--td-sub)'};">\${fhValText}</div>
                </div>
                <div class="gk-td-pool-row">
                  <div>
                    <div style="font-size:11px;font-weight:800;">Weekly 周轨道</div>
                    <div style="font-size:10px;color:var(--td-sub);">\${escapeHtml(wkMeta)}</div>
                  </div>
                  <div class="gk-td-pool-val" style="color:\${q.synced ? 'var(--td-accent)' : 'var(--td-sub)'};">\${wkValText}</div>
                </div>
                \${!q.synced ? \`
                  <button type="button" class="gk-td-btn is-sync-pulse" data-td-sync-quota="1" style="justify-content:center;padding:6px 10px;">
                    \${syncingQuota ? '✦ 正在尝试捕获原生配额页…' : '✦ 待同步 · 点此一键拉取官方配额'}
                  </button>
                \` : ''}
              </div>
            </div>
          </div>

          <div class="gk-td-card">
            <div class="gk-td-card-title">
              <span>✧ \${zh ? '上下文奇点 & 缓存折射率' : 'Context Singularity & Cache'}</span>
              <span style="font-variant-numeric:tabular-nums;">\${formatCompactTokens(m.current.usedTokens)} / \${formatCompactTokens(m.current.contextLimit)}</span>
            </div>
            <div style="display:flex;align-items:baseline;justify-content:space-between;gap:8px;">
              <div class="gk-td-metric-big" style="color:\${m.current.contextPct >= 85 ? 'var(--td-rose)' : 'var(--td-text)'};">\${m.current.contextPct}%</div>
              <div style="font-size:11px;color:var(--td-sub);">自动压缩 <strong>\${m.current.checkpointSteps}</strong> 次 · 本轮 +\${formatCompactTokens(m.current.lastTurnTokens)}</div>
            </div>
            <div class="gk-td-prism-track">
              <div class="gk-td-prism-fill\${m.current.contextPct >= 85 ? ' is-warn' : ''}" style="transform:scaleX(\${(Math.max(0, Math.min(100, Number(m.current.contextPct) || 0)) / 100).toFixed(4)});"></div>
            </div>
            <div class="gk-td-kv-grid">
              <div class="gk-td-kv">
                <div class="gk-td-kv-k">缓存折射命中率</div>
                <div class="gk-td-kv-v" style="color:var(--td-emerald);">\${m.today.cacheHitPct || m.current.cacheHitPct}%</div>
              </div>
              <div class="gk-td-kv">
                <div class="gk-td-kv-k">今日总吞吐</div>
                <div class="gk-td-kv-v">\${formatCompactTokens(m.today.totalTokens)}</div>
              </div>
              <div class="gk-td-kv">
                <div class="gk-td-kv-k">今日轮次 / 省流</div>
                <div class="gk-td-kv-v">\${m.today.turns}轮 · \${formatCompactTokens(m.today.savedTokens)}</div>
              </div>
            </div>
          </div>
        </div>

        <div class="gk-td-grid-2">
          <div class="gk-td-card">
            <div class="gk-td-card-title">
              <span>🐾 \${zh ? '5 哈基米战队 MVP 出勤榜' : '5-Neko Squad MVP Board'}</span>
              \${m.mvpRole ? \`<span style="color:var(--td-gold);">👑 MVP · \${escapeHtml(zh ? m.mvpRole.name : m.mvpRole.en)}\${m.mvpRole.topTool ? ' (' + escapeHtml(m.mvpRole.topTool) + ')' : ''}</span>\` : ''}
            </div>
            <div class="gk-td-role-list">\${rolesHtml}</div>
          </div>

          <div class="gk-td-card">
            <div class="gk-td-card-title">
              <span>💬 \${escapeHtml(curRoleMeta.name)} 实时战报点评</span>
              <span style="color:var(--td-sub);">Canvas PNG 战报卡</span>
            </div>
            <div class="gk-td-neko-box">
              \${spriteUrl ? \`<img class="gk-td-neko-sprite" src="\${escapeHtml(spriteUrl)}" alt="" draggable="false" onerror="this.style.display='none'" />\` : ''}
              <div class="gk-td-comment-bubble">\${escapeHtml(m.commentary)}</div>
            </div>
            <div class="gk-td-share-row">
              <button type="button" class="gk-td-btn is-primary" data-td-png-download="1">📸 下载战报 PNG</button>
              <button type="button" class="gk-td-btn" data-td-png-copy="1">📋 复制战报图</button>
              \${!q.synced ? '' : '<button type="button" class="gk-td-btn" data-td-sync-quota="1" title="重新捕获官方配额快照">🔄 同步配额</button>'}
            </div>
          </div>
        </div>

        <div class="gk-td-card gk-td-starfield-wrap">
          <div class="gk-td-card-title" style="margin-bottom:4px;">
            <span>✨ \${zh ? '18 周星海活跃图（悬浮星辰查看每日 Token 与缓存率）' : '18-Week Starfield Activity'}</span>
            <span style="font-size:10px;color:var(--td-sub);">暗星 → 耀星（星等 0~4）</span>
          </div>
          \${buildStarfieldHtml(m, scheme)}
        </div>
      \`}
    \`;
    positionMainPanel(panel);
  }

  function toggleMainPanel(forceOpen) {
    const next = typeof forceOpen === 'boolean' ? forceOpen : !panelOpen;
    if (next) {
      panelOpen = true;
      const panel = ensureMainPanel();
      panel.classList.add('is-open');
      renderMainPanel();
      void fetchOverview(false);
    } else {
      closeMainPanel();
    }
  }

  function closeMainPanel() {
    panelOpen = false;
    hideTooltip();
    const panel = document.getElementById(PANEL_ID);
    if (panel) panel.classList.remove('is-open');
  }

  /* ==================== 形态 2：哈基米舰桥空白首页战报大看板 ==================== */
  function syncHomeBridgeBoard() {
    const renderer = resolveRenderer();
    const existing = document.getElementById(HOME_BRIDGE_ID);
    if (renderer !== 'neko-bridge' || !isHomePage()) {
      if (existing) existing.remove();
      return;
    }
    ensureStyle();
    const composer = findComposerContainer();
    if (!composer || !composer.parentElement) return;

    let board = existing;
    if (!board) {
      board = document.createElement('div');
      board.id = HOME_BRIDGE_ID;
      board.setAttribute('data-gk-td-injected', '1');
      board.setAttribute('data-gemineko-own', '1');
      board.addEventListener('click', (ev) => {
        const btn = ev.target?.closest?.('button');
        if (!btn) return;
        ev.preventDefault();
        ev.stopPropagation();
        const sw = btn.getAttribute('data-td-switch');
        if (sw) { activateTelemetryPack(sw); return; }
        if (btn.getAttribute('data-td-sync-quota') === '1') { void triggerNativeQuotaSync(); return; }
        if (btn.getAttribute('data-td-open-archive') === '1') { void openSidecarTelemetryArchive(); return; }
        if (btn.getAttribute('data-td-expand') === '1') { toggleMainPanel(true); return; }
        if (btn.getAttribute('data-td-png-download') === '1') { exportBattleReportPng('download', btn); return; }
        if (btn.getAttribute('data-td-png-copy') === '1') { void exportBattleReportPng('copy', btn); }
      });
    }
    // 挂在输入框（或首页迎宾舞台）下方，不遮挡首页输入区与迎宾舞台，同时尊重浏览器空洞宽度
    if (!board.isConnected) {
      const anchorAfter = composer.nextElementSibling?.id === 'gemineko-home-stage'
        ? composer.nextElementSibling
        : composer;
      anchorAfter.insertAdjacentElement('afterend', board);
    }
    const safe = getSafeViewportRect();
    if (safe.hasHole) {
      board.style.maxWidth = Math.max(300, safe.width - 28) + 'px';
    } else {
      board.style.maxWidth = '';
    }

    const scheme = resolveScheme();
    const zh = isZhUi();
    const m = normalizedModel || buildNormalizedModel();
    board.setAttribute('data-gk-td-scheme', scheme);
    const roleMeta = ROLE_META[m.current.role] || ROLE_META.neon;
    const serverOrigin = resolveServerOrigin();
    const spriteUrl = serverOrigin ? (serverOrigin + '/gemineko-sprites/' + roleMeta.sprite + '?q=384') : '';
    const q = m.quota;
    const fhStr = q.synced && q.fiveHourRemainingPct !== null ? (q.fiveHourRemainingPct + '%') : '待同步';
    const wkStr = q.synced && q.weeklyRemainingPct !== null ? (q.weeklyRemainingPct + '%') : '待同步';
    const squadChips = (m.roles || []).slice(0, 5).map((r) => (
      \`<span style="display:inline-flex;align-items:center;gap:3px;padding:2px 6px;border-radius:999px;font-size:10px;font-weight:700;background:\${r.c1}20;border:1px solid \${r.c1}44;">\${r.isMvp ? '👑' : ''}\${escapeHtml(r.name)} \${r.turns}</span>\`
    )).join('');

    board.innerHTML = \`
      <div class="gk-td-head" style="margin-bottom:8px;">
        <div class="gk-td-brand" style="font-size:12.5px;">
          <span>🐱 哈基米指挥官战报舰桥</span>
          \${q.planLabel ? \`<span class="gk-td-pill">\${escapeHtml(q.planLabel)}</span>\` : ''}
          \${isOffline ? '<span class="gk-td-pill is-offline">⚡ 离线缓存</span>' : ''}
        </div>
        <div class="gk-td-toolbar">
          <button type="button" class="gk-td-btn" data-td-expand="1" title="展开完整星海大看板">✦ 详情</button>
          <button type="button" class="gk-td-btn is-primary" data-td-png-download="1">📸 晒图卡</button>
          \${buildMorphSwitcherHtml('neko-bridge', zh, true)}
        </div>
      </div>
      <div class="gk-td-bridge-grid">
        <div class="gk-td-neko-box">
          \${spriteUrl ? \`<img class="gk-td-neko-sprite" style="width:62px;height:62px;" src="\${escapeHtml(spriteUrl)}" alt="" draggable="false" onerror="this.style.display='none'" />\` : ''}
          <div class="gk-td-comment-bubble" style="font-size:11px;">\${escapeHtml(m.commentary)}</div>
        </div>
        <div style="display:flex;flex-direction:column;gap:5px;">
          <div class="gk-td-pool-row" style="padding:4px 8px;">
            <span style="font-size:10.5px;font-weight:700;">5h / Weekly 配额</span>
            <strong style="font-size:12px;color:\${q.synced ? 'var(--td-cyan)' : 'var(--td-sub)'};">\${fhStr} · \${wkStr}</strong>
          </div>
          \${!q.synced ? '<button type="button" class="gk-td-btn is-sync-pulse" data-td-sync-quota="1" style="justify-content:center;font-size:10.5px;">✦ 待同步 · 点此一键拉取</button>' : \`
            <div class="gk-td-pool-row" style="padding:4px 8px;">
              <span style="font-size:10.5px;color:var(--td-sub);">今日吞吐 / 缓存命中</span>
              <strong style="font-size:11.5px;color:var(--td-emerald);">\${formatCompactTokens(m.today.totalTokens)} · \${m.today.cacheHitPct}%</strong>
            </div>
          \`}
        </div>
        <div style="display:flex;flex-direction:column;gap:6px;">
          <div style="font-size:10px;font-weight:700;color:var(--td-sub);">5 哈基米出勤战队</div>
          <div style="display:flex;flex-wrap:wrap;gap:4px;">\${squadChips}</div>
        </div>
      </div>
    \`;
  }

  /* ==================== 形态 3：星象天文钟 HUD（贴顶/贴侧吸附） ==================== */
  function ensureChronoHud() {
    let hud = document.getElementById(CHRONO_HUD_ID);
    if (hud) return hud;
    hud = document.createElement('div');
    hud.id = CHRONO_HUD_ID;
    hud.setAttribute('data-gk-td-injected', '1');
    hud.setAttribute('data-gemineko-own', '1');
    hud.addEventListener('click', (ev) => {
      const btn = ev.target?.closest?.('button');
      if (!btn) return;
      ev.preventDefault();
      ev.stopPropagation();
      const sw = btn.getAttribute('data-td-switch');
      if (sw) { activateTelemetryPack(sw); return; }
      if (btn.getAttribute('data-td-dock-toggle') === '1') {
        chronoDock = chronoDock === 'top' ? 'side' : 'top';
        try { localStorage.setItem(CHRONO_DOCK_KEY, chronoDock); } catch {}
        renderChronoHud();
        return;
      }
      if (btn.getAttribute('data-td-hud-close') === '1') {
        chronoOpen = false;
        try { localStorage.setItem(CHRONO_OPEN_KEY, '0'); } catch {}
        hud.classList.remove('is-open');
        return;
      }
      if (btn.getAttribute('data-td-sync-quota') === '1') { void triggerNativeQuotaSync(); return; }
      if (btn.getAttribute('data-td-open-archive') === '1') { void openSidecarTelemetryArchive(); return; }
      if (btn.getAttribute('data-td-expand') === '1') { toggleMainPanel(true); return; }
      if (btn.getAttribute('data-td-png-download') === '1') { exportBattleReportPng('download', btn); }
    });
    document.body?.appendChild(hud);
    return hud;
  }

  function toggleChronoHud(forceState) {
    chronoOpen = typeof forceState === 'boolean' ? forceState : !chronoOpen;
    try { localStorage.setItem(CHRONO_OPEN_KEY, chronoOpen ? '1' : '0'); } catch {}
    renderChronoHud();
    if (chronoOpen) void fetchOverview(false);
  }

  function renderChronoHud() {
    const renderer = resolveRenderer();
    const existing = document.getElementById(CHRONO_HUD_ID);
    if (renderer !== 'chronograph-hud' || !chronoOpen) {
      if (existing) existing.classList.remove('is-open');
      return;
    }
    ensureStyle();
    const hud = ensureChronoHud();
    const scheme = resolveScheme();
    const zh = isZhUi();
    const m = normalizedModel || buildNormalizedModel();
    const q = m.quota;
    const safe = getSafeViewportRect();

    hud.setAttribute('data-gk-td-scheme', scheme);
    hud.setAttribute('data-dock', chronoDock);
    hud.classList.add('is-open');

    const fhText = q.synced && q.fiveHourRemainingPct !== null ? (q.fiveHourRemainingPct + '%') : '待同步';
    const wkText = q.synced && q.weeklyRemainingPct !== null ? (q.weeklyRemainingPct + '%') : '待同步';
    const fhW = q.synced && q.fiveHourRemainingPct !== null ? q.fiveHourRemainingPct : 0;
    const wkW = q.synced && q.weeklyRemainingPct !== null ? q.weeklyRemainingPct : 0;
    const mvpText = m.mvpRole ? ('👑 ' + (zh ? m.mvpRole.name : m.mvpRole.en)) : '✦ 观测中';

    if (chronoDock === 'top') {
      const stripW = Math.min(780, Math.max(320, safe.width - 24));
      hud.style.width = stripW + 'px';
      hud.style.left = Math.round(safe.left + (safe.width - stripW) / 2) + 'px';
      hud.style.top = (safe.top + 8) + 'px';
      hud.style.right = '';
      hud.innerHTML = \`
        <div style="display:flex;align-items:center;gap:10px;min-width:0;overflow:hidden;">
          \${buildTriggerSvg('chronograph-hud', m, scheme)}
          <span class="gk-td-vernier-item" title="5h 滚动配额">
            <span style="color:var(--td-sub);">5h</span>
            \${q.synced ? \`<span class="gk-td-vernier-bar"><span class="gk-td-vernier-fill" style="transform:scaleX(\${(Math.max(0, Math.min(100, Number(fhW) || 0)) / 100).toFixed(4)});"></span></span><strong>\${fhText}</strong>\` : '<button type="button" class="gk-td-btn is-sync-pulse" data-td-sync-quota="1" style="padding:2px 6px;font-size:10px;">待同步·拉取</button>'}
          </span>
          <span class="gk-td-vernier-item" title="周配额">
            <span style="color:var(--td-sub);">周</span>
            <span class="gk-td-vernier-bar"><span class="gk-td-vernier-fill" style="transform:scaleX(\${(Math.max(0, Math.min(100, Number(wkW) || 0)) / 100).toFixed(4)});"></span></span>
            <strong>\${wkText}</strong>
          </span>
          <span class="gk-td-vernier-item" style="color:\${m.current.contextPct >= 85 ? 'var(--td-rose)' : 'var(--td-text)'};">
            <span style="color:var(--td-sub);">CTX</span>
            <strong>\${m.current.contextPct}%</strong>
          </span>
          <span class="gk-td-vernier-item" style="color:var(--td-emerald);">
            <span style="color:var(--td-sub);">缓存</span>
            <strong>\${m.today.cacheHitPct || m.current.cacheHitPct}%</strong>
          </span>
          <span class="gk-td-vernier-item" style="color:var(--td-gold);">\${escapeHtml(mvpText)}</span>
        </div>
        <div class="gk-td-toolbar" style="flex-shrink:0;">
          <button type="button" class="gk-td-btn" data-td-dock-toggle="1" title="切换为右侧战术浮舱">➡ 贴侧</button>
          <button type="button" class="gk-td-btn" data-td-png-download="1" title="导出战报 PNG">📸</button>
          <button type="button" class="gk-td-btn" data-td-expand="1" title="展开大看板">✦</button>
          \${buildMorphSwitcherHtml('chronograph-hud', zh, true)}
          <button type="button" class="gk-td-btn" data-td-hud-close="1" title="收起 HUD">✕</button>
        </div>
      \`;
    } else {
      hud.style.width = '196px';
      hud.style.left = Math.max(safe.left + 8, safe.right - 206) + 'px';
      hud.style.top = Math.max(safe.top + 14, Math.round(safe.top + Math.min(80, safe.height * 0.14))) + 'px';
      hud.style.right = '';
      hud.innerHTML = \`
        <div style="display:flex;align-items:center;justify-content:space-between;gap:4px;">
          <span style="display:inline-flex;align-items:center;gap:5px;font-size:11.5px;font-weight:800;">◎ 星象天文钟</span>
          <span style="display:inline-flex;gap:3px;">
            <button type="button" class="gk-td-btn" data-td-dock-toggle="1" title="切换为顶部吸附带" style="padding:2px 5px;font-size:10px;">⬆</button>
            <button type="button" class="gk-td-btn" data-td-hud-close="1" title="收起" style="padding:2px 5px;font-size:10px;">✕</button>
          </span>
        </div>
        <div style="display:flex;justify-content:center;">\${buildOrrerySvg(m, scheme)}</div>
        <div class="gk-td-pool-row" style="padding:4px 7px;font-size:10.5px;">
          <span>5h / 周</span>
          <strong>\${fhText} / \${wkText}</strong>
        </div>
        \${!q.synced ? '<button type="button" class="gk-td-btn is-sync-pulse" data-td-sync-quota="1" style="justify-content:center;font-size:10px;">✦ 待同步 · 点此拉取</button>' : ''}
        <div class="gk-td-pool-row" style="padding:4px 7px;font-size:10.5px;">
          <span>CTX / 缓存</span>
          <strong>\${m.current.contextPct}% · \${m.today.cacheHitPct || m.current.cacheHitPct}%</strong>
        </div>
        <div style="font-size:10px;color:var(--td-sub);line-height:1.4;">\${escapeHtml(m.commentary.slice(0, 48))}</div>
        <div style="display:flex;flex-wrap:wrap;gap:3px;justify-content:space-between;">
          <button type="button" class="gk-td-btn is-primary" data-td-png-download="1" style="flex:1;justify-content:center;font-size:10px;">📸 战报</button>
          <button type="button" class="gk-td-btn" data-td-expand="1" style="font-size:10px;">✦ 大盘</button>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:3px;">\${buildMorphSwitcherHtml('chronograph-hud', zh, true)}</div>
      \`;
    }
  }

  /* ==================== 形态 4：Sidecar 星穹档案馆唤起 ==================== */
  async function openSidecarTelemetryArchive() {
    const serverOrigin = resolveServerOrigin();
    // 1. 派发 Sidecar 主题事件（供已连接的 Sidecar 实例监听）
    if (serverOrigin) {
      const headers = { 'Content-Type': 'application/json' };
      if (ctx.token) headers['X-Sidecar-Token'] = ctx.token;
      fetch(serverOrigin + '/api/theme/event', {
        method: 'POST',
        headers,
        body: JSON.stringify({ type: 'open-telemetry-archive', tab: 'telemetry', source: 'host' }),
      }).catch(() => {});
    }

    const notifyIframe = (fr) => {
      if (!fr || !fr.contentWindow) return false;
      const r = fr.getBoundingClientRect?.();
      if (!r || r.width < 80 || r.height < 80) return false;
      try {
        fr.contentWindow.postMessage({ type: 'gemineko:open-workshop', tab: 'telemetry' }, '*');
        fr.contentWindow.postMessage({ type: 'gemineko:open-telemetry', tab: 'telemetry' }, '*');
        fr.contentWindow.postMessage({ type: 'gemineko:open-telemetry-archive', tab: 'telemetry' }, '*');
        return true;
      } catch {
        return false;
      }
    };

    // 2. 优先唤起已存在的原生 Sidecar iframe
    const frames = document.querySelectorAll('iframe[data-testid="sidecar-iframe"], [data-testid="sidecar-iframe-slot"] iframe');
    for (const fr of frames) {
      if (notifyIframe(fr)) return;
    }

    // 3. 尝试点击右侧已挂载的原生 Gemineko / Swarm 标签页
    const tabBtns = document.querySelectorAll('button, [role="tab"]');
    for (const el of tabBtns) {
      if (el.closest?.('[data-gk-td-injected="1"]')) continue;
      const txt = String(el.textContent || el.getAttribute?.('aria-label') || '').trim();
      if (/^(?:Swarm|Gemineko\\s*Hive|基米窝)/i.test(txt)) {
        const r = el.getBoundingClientRect();
        if (r.width > 20 && r.left > window.innerWidth * 0.42 && r.top < 110) {
          try { el.click(); } catch {}
          await new Promise((res) => setTimeout(res, 380));
          const laterFrames = document.querySelectorAll('iframe[data-testid="sidecar-iframe"], [data-testid="sidecar-iframe-slot"] iframe');
          for (const lf of laterFrames) {
            if (notifyIframe(lf)) return;
          }
          break;
        }
      }
    }

    // 4. 兜底：无感展开内嵌档案馆抽屉（指向 ?embed=workshop&tab=telemetry，严格避让浏览器空洞）
    if (!serverOrigin) return;
    openArchiveDrawer(serverOrigin + '/?embed=workshop&tab=telemetry', serverOrigin + '/?tab=telemetry');
  }

  function openArchiveDrawer(embedUrl, fullUrl) {
    ensureStyle();
    let drawer = document.getElementById(ARCHIVE_DRAWER_ID);
    if (!drawer) {
      drawer = document.createElement('div');
      drawer.id = ARCHIVE_DRAWER_ID;
      drawer.setAttribute('data-gk-td-injected', '1');
      drawer.setAttribute('data-gemineko-own', '1');
      drawer.innerHTML = \`
        <div class="gk-td-drawer-bar">
          <span>📊 星穹观测台 · 完整档案馆</span>
          <span class="gk-td-toolbar">
            \${buildMorphSwitcherHtml('archive-console', isZhUi(), true)}
            <a class="gk-td-btn" data-td-ext-link="1" target="_blank" rel="noopener noreferrer" style="text-decoration:none;">↗ 独立窗口</a>
            <button type="button" class="gk-td-btn" data-td-drawer-close="1">✕</button>
          </span>
        </div>
        <iframe title="Gemineko 星穹观测台"></iframe>
      \`;
      drawer.addEventListener('click', (ev) => {
        const btn = ev.target?.closest?.('button');
        if (!btn) return;
        const sw = btn.getAttribute('data-td-switch');
        if (sw) {
          ev.preventDefault();
          ev.stopPropagation();
          closeArchiveDrawer();
          activateTelemetryPack(sw);
          return;
        }
        if (btn.getAttribute('data-td-drawer-close') === '1') {
          closeArchiveDrawer();
        }
      });
      document.body?.appendChild(drawer);
    }
    drawer.setAttribute('data-gk-td-scheme', resolveScheme());
    const safe = getSafeViewportRect();
    const w = Math.min(560, Math.max(320, safe.width - 24));
    drawer.style.width = w + 'px';
    drawer.style.right = Math.max(12, safe.vw - safe.right + 8) + 'px';
    const ext = drawer.querySelector('[data-td-ext-link]');
    if (ext) ext.setAttribute('href', fullUrl);
    const fr = drawer.querySelector('iframe');
    if (fr && fr.getAttribute('src') !== embedUrl) {
      fr.setAttribute('src', embedUrl);
    }
    archiveDrawerOpen = true;
    drawer.classList.add('is-open');
  }

  function closeArchiveDrawer() {
    archiveDrawerOpen = false;
    const drawer = document.getElementById(ARCHIVE_DRAWER_ID);
    if (drawer) drawer.classList.remove('is-open');
  }

  /* ==================== 悬浮星图 Tooltip ==================== */
  function ensureTooltip() {
    let tip = document.getElementById(TOOLTIP_ID);
    if (!tip) {
      tip = document.createElement('div');
      tip.id = TOOLTIP_ID;
      tip.setAttribute('data-gk-td-injected', '1');
      tip.setAttribute('data-gemineko-own', '1');
      document.body?.appendChild(tip);
    }
    return tip;
  }

  function showTooltipForCell(cell, x, y) {
    if (!cell || !cell.isConnected) return;
    const tip = ensureTooltip();
    const date = cell.getAttribute('data-td-star-date') || '';
    const tok = Number(cell.getAttribute('data-td-star-tok') || 0);
    const turns = Number(cell.getAttribute('data-td-star-turns') || 0);
    const cache = Number(cell.getAttribute('data-td-star-cache') || 0);
    tip.textContent = date + ' · ' + formatCompactTokens(tok) + ' tok · ' + turns + ' 轮 · 缓存 ' + cache + '%';
    tip.style.visibility = 'hidden';
    tip.style.display = 'block';
    positionTooltip(x, y, tip, cell);
    tip.style.visibility = 'visible';
  }

  function onStarHover(ev) {
    const cell = ev.target?.closest?.('[data-td-star-date]');
    if (!cell) return;
    if (activeTooltipCell === cell && ev.relatedTarget && cell.contains(ev.relatedTarget)) return;
    if (tooltipOpenTimer) {
      clearTimeout(tooltipOpenTimer);
      tooltipOpenTimer = 0;
    }
    activeTooltipCell = cell;
    lastTooltipPointer = { x: ev.clientX, y: ev.clientY };
    tooltipOpenTimer = setTimeout(() => {
      tooltipOpenTimer = 0;
      if (activeTooltipCell !== cell || !cell.isConnected) return;
      showTooltipForCell(cell, lastTooltipPointer.x, lastTooltipPointer.y);
    }, TOOLTIP_OPEN_DELAY_MS);
  }

  function onStarMove(ev) {
    lastTooltipPointer = { x: ev.clientX, y: ev.clientY };
    const tip = document.getElementById(TOOLTIP_ID);
    if (!tip || tip.style.display === 'none') return;
    positionTooltip(ev.clientX, ev.clientY, tip, activeTooltipCell);
  }

  function onStarLeave(ev) {
    const cell = ev.target?.closest?.('[data-td-star-date]');
    if (!cell) return;
    if (ev.relatedTarget && cell.contains(ev.relatedTarget)) return;
    hideTooltip();
  }

  function positionTooltip(x, y, tip, anchorEl) {
    const tipRect = tip.getBoundingClientRect ? tip.getBoundingClientRect() : null;
    const tw = (tipRect && tipRect.width) || tip.offsetWidth || 180;
    const th = (tipRect && tipRect.height) || tip.offsetHeight || 28;
    const vw = window.innerWidth || document.documentElement?.clientWidth || 1280;
    const vh = window.innerHeight || document.documentElement?.clientHeight || 720;
    const pad = 8;
    const gap = 8;
    const anchorRect = anchorEl && typeof anchorEl.getBoundingClientRect === 'function'
      ? anchorEl.getBoundingClientRect()
      : null;

    let left;
    let top;
    if (anchorRect && anchorRect.width > 0) {
      left = Math.round(anchorRect.left + anchorRect.width / 2 - tw / 2);
      top = Math.round(anchorRect.top - th - gap);
      // 顶部贴边自动翻面到底部
      if (top < pad) {
        const flippedTop = Math.round(anchorRect.bottom + gap);
        top = flippedTop + th <= vh - pad ? flippedTop : Math.max(pad, vh - th - pad);
      }
      // 底部溢出兜底钳制
      if (top + th > vh - pad) {
        top = Math.max(pad, vh - th - pad);
      }
    } else {
      left = Math.round(x + 12);
      if (left + tw > vw - pad) {
        left = Math.round(x - tw - 12);
      }
      top = Math.round(y - th - 10);
      if (top < pad) {
        top = Math.round(y + 16);
      }
      if (top + th > vh - pad) {
        top = Math.max(pad, vh - th - pad);
      }
    }
    // 左右边界自动 shift 回视口安全区
    left = Math.max(pad, Math.min(vw - tw - pad, left));
    tip.style.left = left + 'px';
    tip.style.top = top + 'px';
  }

  function hideTooltip() {
    if (tooltipOpenTimer) {
      clearTimeout(tooltipOpenTimer);
      tooltipOpenTimer = 0;
    }
    activeTooltipCell = null;
    const tip = document.getElementById(TOOLTIP_ID);
    if (tip) tip.style.display = 'none';
  }

  /* ==================== 0 离屏热切换形态 ==================== */
  function activateTelemetryPack(nextRendererRaw) {
    const nextR = normalizeTelemetryDeckRenderer(nextRendererRaw);
    const meta = PACK_META.find((p) => p.id === nextR) || PACK_META[0];
    const packId = meta.packId || 'official-td-astral-orrery';
    try { localStorage.setItem(LOCAL_RENDERER_KEY, nextR); } catch {}

    const nextSlots = { ...(cfg.widgetSlots || {}), 'telemetry-deck': packId };
    const nextPacks = { ...(cfg.activeWidgetPacks || {}) };
    nextPacks['telemetry-deck'] = { ...(nextPacks['telemetry-deck'] || {}), id: packId, slot: 'telemetry-deck', renderer: nextR };
    cfg = { ...cfg, widgetSlots: nextSlots, activeWidgetPacks: nextPacks };

    const root = document.documentElement;
    if (root) {
      root.setAttribute('data-gk-telemetry-deck', nextR);
      root.setAttribute('data-gk-slot-telemetry-deck', packId);
    }

    const serverOrigin = resolveServerOrigin();
    if (serverOrigin) {
      const headers = { 'Content-Type': 'application/json' };
      if (ctx.token) headers['X-Sidecar-Token'] = ctx.token;
      fetch(serverOrigin + '/api/widgets/activate', {
        method: 'POST',
        headers,
        body: JSON.stringify({ slot: 'telemetry-deck', packId }),
      }).catch(() => {});
    }

    if (nextR === 'native') {
      teardownAllInjectedUi();
      return;
    }
    if (nextR === 'chronograph-hud') {
      closeMainPanel();
      closeArchiveDrawer();
      chronoOpen = true;
      try { localStorage.setItem(CHRONO_OPEN_KEY, '1'); } catch {}
    } else if (nextR === 'archive-console') {
      closeMainPanel();
      chronoOpen = false;
      void openSidecarTelemetryArchive();
    } else if (nextR === 'neko-bridge') {
      chronoOpen = false;
      if (isHomePage()) closeMainPanel();
    } else {
      chronoOpen = false;
    }
    ensureTriggerMounted();
    renderAllVisibleViews();
  }

  /* ==================== 未同步配额一键拉取引导 ==================== */
  function hasSyncedQuotaPct(snap) {
    return Boolean(
      snap && (
        isFinitePct(snap.fiveHourRemainingPct) ||
        isFinitePct(snap.weeklyRemainingPct) ||
        isFinitePct(snap.quotaRemainingPct)
      )
    );
  }

  async function triggerNativeQuotaSync() {
    if (syncingQuota || stopped) return;
    syncingQuota = true;
    renderAllVisibleViews();
    try {
      // 1. 先尝试直接扫描当前 DOM（万一配额弹窗或设置页已打开）
      let snap = window.__geminekoVoice?.scanQuotaNow?.();
      if (hasSyncedQuotaPct(snap)) {
        await fetchOverview(true);
        ctx.showSpeechBubble?.('✨ 已成功同步官方 5h / 周配额快照喵！', 2400);
        return;
      }

      // 2. 尝试点击被柔和接管的原生指示器，或点击设置按钮唤出原生配额面板
      let triggeredNative = false;
      if (capturedNativeIndicator && capturedNativeIndicator.isConnected) {
        capturedNativeIndicator.removeAttribute('data-gk-td-native-hidden');
        try { capturedNativeIndicator.click(); triggeredNative = true; } catch {}
        setTimeout(() => {
          if (!stopped && resolveRenderer() !== 'native' && capturedNativeIndicator?.isConnected) {
            capturedNativeIndicator.setAttribute('data-gk-td-native-hidden', '1');
          }
        }, 120);
      } else {
        const settingsBtn = document.querySelector('[data-testid="settings-button"]');
        if (settingsBtn) {
          try { settingsBtn.click(); triggeredNative = true; } catch {}
        }
      }

      if (!triggeredNative) {
        ctx.showSpeechBubble?.('✦ 打开 Antigravity「Models & Usage」或配额弹窗即可自动捕获并持久化快照喵~', 3600);
      }

      // 3. 在短窗口内多点静默复扫并刷新服务端聚合数据
      for (const waitMs of [420, 950, 1750]) {
        await new Promise((r) => setTimeout(r, waitMs));
        if (stopped) return;
        snap = window.__geminekoVoice?.scanQuotaNow?.();
        if (hasSyncedQuotaPct(snap)) {
          await fetchOverview(true);
          ctx.showSpeechBubble?.('✨ 官方双池配额已捕获入库喵！', 2400);
          return;
        }
      }
      await fetchOverview(true);
    } finally {
      syncingQuota = false;
      renderAllVisibleViews();
    }
  }

  /* ==================== 纯前端 Canvas PNG 战报晒图卡（零跨域污染） ==================== */
  function drawRoundRect(c, x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + rad, y);
    c.arcTo(x + w, y, x + w, y + h, rad);
    c.arcTo(x + w, y + h, x, y + h, rad);
    c.arcTo(x, y + h, x, y, rad);
    c.arcTo(x, y, x + w, y, rad);
    c.closePath();
  }

  function renderBattleReportCanvas(m, scheme) {
    const W = 1200;
    const H = 680;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const c = canvas.getContext('2d');
    if (!c) return null;

    const isDark = scheme !== 'light';
    const fontSans = '-apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif';

    // 1. 背景渐变（深空星穹 / 浅色液态晶面）
    const bgGrad = c.createLinearGradient(0, 0, W, H);
    if (isDark) {
      bgGrad.addColorStop(0, '#070B1E');
      bgGrad.addColorStop(0.52, '#131136');
      bgGrad.addColorStop(1, '#0A1934');
    } else {
      bgGrad.addColorStop(0, '#F5F7FF');
      bgGrad.addColorStop(0.52, '#ECEFFF');
      bgGrad.addColorStop(1, '#F6EEFF');
    }
    c.fillStyle = bgGrad;
    c.fillRect(0, 0, W, H);

    // 星云柔光
    const neb1 = c.createRadialGradient(220, 120, 10, 220, 120, 360);
    neb1.addColorStop(0, isDark ? 'rgba(139,92,246,0.28)' : 'rgba(139,92,246,0.16)');
    neb1.addColorStop(1, 'rgba(139,92,246,0)');
    c.fillStyle = neb1;
    c.fillRect(0, 0, W, H);

    const neb2 = c.createRadialGradient(980, 150, 10, 980, 150, 340);
    neb2.addColorStop(0, isDark ? 'rgba(56,189,248,0.24)' : 'rgba(14,165,233,0.14)');
    neb2.addColorStop(1, 'rgba(56,189,248,0)');
    c.fillStyle = neb2;
    c.fillRect(0, 0, W, H);

    // 点缀星辰（确定性伪随机分布，无外部资源依赖）
    for (let i = 0; i < 68; i += 1) {
      const sx = ((i * 197 + 43) % (W - 60)) + 30;
      const sy = ((i * 113 + 29) % (H - 60)) + 30;
      const sr = (i % 4 === 0) ? 2.1 : 1.1;
      c.fillStyle = isDark ? 'rgba(226,232,240,' + (0.18 + (i % 5) * 0.11).toFixed(2) + ')' : 'rgba(99,102,241,' + (0.12 + (i % 4) * 0.06).toFixed(2) + ')';
      c.beginPath();
      c.arc(sx, sy, sr, 0, Math.PI * 2);
      c.fill();
    }

    // 外层光学双边框
    drawRoundRect(c, 26, 26, W - 52, H - 52, 26);
    c.strokeStyle = isDark ? 'rgba(165,180,252,0.30)' : 'rgba(99,102,241,0.26)';
    c.lineWidth = 1.6;
    c.stroke();

    const textMain = isDark ? '#F8FAFC' : '#1E1B4B';
    const textSub = isDark ? '#94A3B8' : '#475569';
    const cardBg = isDark ? 'rgba(255,255,255,0.055)' : 'rgba(255,255,255,0.82)';
    const cardStroke = isDark ? 'rgba(165,180,252,0.22)' : 'rgba(99,102,241,0.20)';

    // 2. 顶部标题区
    c.fillStyle = textMain;
    c.font = '800 28px ' + fontSans;
    c.fillText('✦ GEMINEKO HIVE · 哈基米星穹算力战报', 56, 82);

    const nowD = new Date();
    const dateStr = nowD.getFullYear() + '-' + String(nowD.getMonth() + 1).padStart(2, '0') + '-' + String(nowD.getDate()).padStart(2, '0') + ' ' + String(nowD.getHours()).padStart(2, '0') + ':' + String(nowD.getMinutes()).padStart(2, '0');
    c.fillStyle = textSub;
    c.font = '600 15px ' + fontSans;
    const planBadge = m.quota.planLabel ? (' · ' + m.quota.planLabel) : '';
    c.fillText('本地只读星穹遥测 · ' + dateStr + planBadge, 58, 110);

    // 3. 左卡：双轨配额星盘（5h & Weekly）
    drawRoundRect(c, 54, 136, 332, 366, 20);
    c.fillStyle = cardBg;
    c.fill();
    c.strokeStyle = cardStroke;
    c.lineWidth = 1.2;
    c.stroke();

    c.fillStyle = textSub;
    c.font = '700 15px ' + fontSans;
    c.fillText('◎ 双轨引力星盘 · 5h / 周配额', 76, 170);

    const cx = 220;
    const cy = 286;
    const drawArcRing = (radius, width, pct, color, dashed) => {
      c.save();
      c.beginPath();
      c.arc(cx, cy, radius, 0, Math.PI * 2);
      c.strokeStyle = isDark ? 'rgba(148,163,184,0.18)' : 'rgba(99,102,241,0.14)';
      c.lineWidth = width;
      c.stroke();

      c.beginPath();
      if (dashed) c.setLineDash([8, 8]);
      const ratio = pct !== null ? Math.max(0.03, Math.min(1, pct / 100)) : 1;
      c.arc(cx, cy, radius, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ratio);
      c.strokeStyle = color;
      c.lineWidth = width;
      c.lineCap = 'round';
      c.stroke();
      c.restore();
    };

    const q = m.quota;
    const wkVal = q.synced && q.weeklyRemainingPct !== null ? q.weeklyRemainingPct : (q.synced ? q.effectiveRemainingPct : null);
    const fhVal = q.synced && q.fiveHourRemainingPct !== null ? q.fiveHourRemainingPct : (q.synced ? q.effectiveRemainingPct : null);
    drawArcRing(82, 12, wkVal, wkVal !== null ? (wkVal <= 20 ? '#FB7185' : '#818CF8') : '#94A3B8', wkVal === null);
    drawArcRing(58, 11, fhVal, fhVal !== null ? (fhVal <= 20 ? '#F59E0B' : '#38BDF8') : '#94A3B8', fhVal === null);

    c.fillStyle = textMain;
    c.textAlign = 'center';
    c.font = '900 ' + (q.synced ? '28px ' : '20px ') + fontSans;
    c.fillText(q.synced && q.effectiveRemainingPct !== null ? (q.effectiveRemainingPct + '%') : '待同步', cx, cy + 4);
    c.fillStyle = textSub;
    c.font = '600 13px ' + fontSans;
    c.fillText(q.synced ? '综合短板余量' : '未捕获官方快照', cx, cy + 26);
    c.textAlign = 'left';

    c.font = '700 15px ' + fontSans;
    c.fillStyle = '#38BDF8';
    c.fillText('5h 滚动池：' + (fhVal !== null ? (fhVal + '%') : '待同步'), 78, 434);
    c.fillStyle = '#A78BFA';
    c.fillText('Weekly 周池：' + (wkVal !== null ? (wkVal + '%') : '待同步'), 78, 466);

    // 4. 中卡：上下文奇点 + 缓存折射 + 18 周迷你星海
    drawRoundRect(c, 408, 136, 376, 366, 20);
    c.fillStyle = cardBg;
    c.fill();
    c.strokeStyle = cardStroke;
    c.stroke();

    c.fillStyle = textSub;
    c.font = '700 15px ' + fontSans;
    c.fillText('✧ 上下文奇点 & 缓存折射率', 430, 170);

    c.fillStyle = m.current.contextPct >= 85 ? '#FB7185' : textMain;
    c.font = '900 40px ' + fontSans;
    c.fillText(m.current.contextPct + '%', 430, 224);

    c.fillStyle = textSub;
    c.font = '600 14px ' + fontSans;
    c.fillText(formatCompactTokens(m.current.usedTokens) + ' / ' + formatCompactTokens(m.current.contextLimit) + ' tokens · 压缩 ' + m.current.checkpointSteps + ' 次', 536, 218);

    // 进度棱镜条
    drawRoundRect(c, 430, 240, 332, 12, 6);
    c.fillStyle = isDark ? 'rgba(148,163,184,0.18)' : 'rgba(99,102,241,0.14)';
    c.fill();
    const barW = Math.max(8, Math.round((332 * Math.min(100, m.current.contextPct)) / 100));
    drawRoundRect(c, 430, 240, barW, 12, 6);
    const pGrad = c.createLinearGradient(430, 0, 762, 0);
    pGrad.addColorStop(0, '#38BDF8');
    pGrad.addColorStop(0.55, '#8B5CF6');
    pGrad.addColorStop(1, '#EC4899');
    c.fillStyle = pGrad;
    c.fill();

    // 三格核心 KPI
    const kpis = [
      { k: '缓存折射命中', v: (m.today.cacheHitPct || m.current.cacheHitPct) + '%', col: isDark ? '#34D399' : '#059669' },
      { k: '今日总吞吐', v: formatCompactTokens(m.today.totalTokens), col: textMain },
      { k: '今日轮次', v: m.today.turns + ' 轮', col: isDark ? '#FBBF24' : '#D97706' },
    ];
    kpis.forEach((kp, idx) => {
      const kx = 430 + idx * 112;
      drawRoundRect(c, kx, 272, 104, 72, 12);
      c.fillStyle = isDark ? 'rgba(148,163,184,0.09)' : 'rgba(99,102,241,0.06)';
      c.fill();
      c.fillStyle = textSub;
      c.font = '600 12px ' + fontSans;
      c.fillText(kp.k, kx + 10, 296);
      c.fillStyle = kp.col;
      c.font = '800 20px ' + fontSans;
      c.fillText(kp.v, kx + 10, 328);
    });

    // 迷你 18 周星海条带（坐标 Pixel Snap 对齐整数像素）
    c.fillStyle = textSub;
    c.font = '700 13px ' + fontSans;
    c.fillText('✨ 18 周星海航迹', 430, 376);
    const hm = m.heatmap18w || [];
    for (let w = 0; w < 18; w += 1) {
      for (let d = 0; d < 7; d += 1) {
        const item = hm[w * 7 + d];
        const lv = item ? Number(item.level) || 0 : 0;
        const px = canvasPerf.snapPixel(438 + w * 18.2);
        const py = canvasPerf.snapPixel(396 + d * 14.5);
        const rad = [2.1, 3.0, 3.9, 4.7, 5.6][lv] || 2.1;
        const col = lv === 0
          ? (isDark ? 'rgba(148,163,184,0.22)' : 'rgba(148,163,184,0.34)')
          : ['#60A5FA', '#818CF8', '#C084FC', '#FDE047'][lv - 1];
        c.fillStyle = col;
        c.beginPath();
        c.arc(px, py, rad, 0, Math.PI * 2);
        c.fill();
      }
    }

    // 5. 右卡：5 哈基米 MVP 战队榜 + 矢量猫耳星钻徽章
    drawRoundRect(c, 806, 136, 340, 366, 20);
    c.fillStyle = cardBg;
    c.fill();
    c.strokeStyle = cardStroke;
    c.stroke();

    const mvp = m.mvpRole || m.roles?.[0] || ROLE_META.neon;
    c.fillStyle = textSub;
    c.font = '700 15px ' + fontSans;
    c.fillText('🐾 5 哈基米战队 MVP 榜', 828, 170);

    // 矢量猫耳晶徽（零外链图片，绝不 taint）
    c.save();
    c.translate(828, 186);
    c.beginPath();
    c.moveTo(8, 30);
    c.lineTo(16, 6);
    c.lineTo(31, 20);
    c.lineTo(43, 20);
    c.lineTo(58, 6);
    c.lineTo(66, 30);
    c.lineTo(60, 58);
    c.lineTo(37, 68);
    c.lineTo(14, 58);
    c.closePath();
    const crestG = c.createLinearGradient(0, 6, 70, 68);
    crestG.addColorStop(0, mvp.c1 || '#8B5CF6');
    crestG.addColorStop(1, mvp.c2 || '#38BDF8');
    c.fillStyle = crestG;
    c.fill();
    c.fillStyle = '#FFFFFF';
    c.font = '900 18px ' + fontSans;
    c.textAlign = 'center';
    c.fillText(mvp.symbol || 'Ne', 37, 45);
    c.textAlign = 'left';
    c.restore();

    c.fillStyle = '#FBBF24';
    c.font = '800 14px ' + fontSans;
    c.fillText('👑 本周劳模 MVP', 912, 214);
    c.fillStyle = textMain;
    c.font = '900 22px ' + fontSans;
    c.fillText(mvp.name + ' · ' + mvp.en, 912, 244);

    const roleRows = m.roles || [];
    roleRows.forEach((r, idx) => {
      const ry = 286 + idx * 40;
      c.fillStyle = textMain;
      c.font = '700 13px ' + fontSans;
      c.fillText((r.isMvp ? '👑 ' : '') + r.name, 828, ry);
      c.fillStyle = textSub;
      c.textAlign = 'right';
      c.fillText(r.turns + '轮 · ' + r.sharePct + '%', 1122, ry);
      c.textAlign = 'left';

      drawRoundRect(c, 828, ry + 8, 294, 8, 4);
      c.fillStyle = isDark ? 'rgba(148,163,184,0.16)' : 'rgba(99,102,241,0.12)';
      c.fill();
      const rw = Math.max(r.tokens > 0 || r.turns > 0 ? 10 : 0, Math.round((294 * Math.min(100, r.sharePct)) / 100));
      if (rw > 0) {
        drawRoundRect(c, 828, ry + 8, rw, 8, 4);
        const rg = c.createLinearGradient(828, 0, 1122, 0);
        rg.addColorStop(0, r.c1);
        rg.addColorStop(1, r.c2);
        c.fillStyle = rg;
        c.fill();
      }
    });

    // 6. 底部猫娘实时点评横幅
    drawRoundRect(c, 54, 524, W - 108, 92, 18);
    c.fillStyle = isDark ? 'rgba(139,92,246,0.15)' : 'rgba(99,102,241,0.10)';
    c.fill();
    c.strokeStyle = isDark ? 'rgba(167,139,250,0.40)' : 'rgba(99,102,241,0.32)';
    c.stroke();

    const curRole = ROLE_META[m.current.role] || ROLE_META.neon;
    c.fillStyle = curRole.c1;
    c.font = '800 15px ' + fontSans;
    c.fillText('💬 ' + curRole.name + ' 战报点评：', 78, 558);
    c.fillStyle = textMain;
    c.font = '600 18px ' + fontSans;
    const commentTxt = String(m.commentary || '');
    c.fillText(commentTxt.length > 54 ? commentTxt.slice(0, 53) + '…' : commentTxt, 78, 592);

    c.fillStyle = textSub;
    c.font = '600 12px ' + fontSans;
    c.textAlign = 'right';
    c.fillText('Gemineko Hive · Telemetry Deck (Pure Local Canvas)', W - 60, 642);
    c.textAlign = 'left';

    return canvas;
  }

  async function exportBattleReportPng(mode, btnEl) {
    const m = normalizedModel || buildNormalizedModel();
    const canvas = renderBattleReportCanvas(m, resolveScheme());
    if (!canvas) return;
    const d = new Date();
    const fname = 'gemineko-telemetry-' + d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0') + '.png';

    const flashBtn = (label) => {
      if (!btnEl) return;
      const orig = btnEl.dataset.origLabel || btnEl.textContent;
      btnEl.dataset.origLabel = orig;
      btnEl.textContent = label;
      if (copyFeedbackTimer) clearTimeout(copyFeedbackTimer);
      copyFeedbackTimer = setTimeout(() => {
        if (btnEl && btnEl.isConnected) btnEl.textContent = orig;
      }, 2000);
    };

    const triggerDownload = (blobOrUrl, isBlob) => {
      const url = isBlob ? URL.createObjectURL(blobOrUrl) : blobOrUrl;
      const a = document.createElement('a');
      a.href = url;
      a.download = fname;
      document.body?.appendChild(a);
      a.click();
      a.remove();
      if (isBlob) setTimeout(() => { try { URL.revokeObjectURL(url); } catch {} }, 1500);
    };

    if (mode === 'copy' && navigator.clipboard && typeof window.ClipboardItem === 'function') {
      try {
        const blob = await new Promise((resolve) => canvas.toBlob((b) => resolve(b), 'image/png'));
        if (blob) {
          await navigator.clipboard.write([new window.ClipboardItem({ 'image/png': blob })]);
          flashBtn('✓ 已复制 PNG');
          ctx.showSpeechBubble?.('📋 哈基米星穹战报图已复制到剪贴板，去群里晒图吧喵～', 2400);
          return;
        }
      } catch {}
    }

    try {
      const blob = await new Promise((resolve) => canvas.toBlob((b) => resolve(b), 'image/png'));
      if (blob) {
        triggerDownload(blob, true);
      } else {
        triggerDownload(canvas.toDataURL('image/png'), false);
      }
      flashBtn(mode === 'copy' ? '✓ 已改存 PNG' : '✓ 已下载 PNG');
      ctx.showSpeechBubble?.('📸 战报晒图卡已导出 PNG 喵～', 2200);
    } catch {}
  }

  /* ==================== 轻量数据拉取（零新增 SSE，隐藏自动暂停） ==================== */
  function scheduleNextPoll() {
    if (pollTimer) { clearTimeout(pollTimer); pollTimer = null; }
    if (stopped || document.hidden || resolveRenderer() === 'native') return;
    const intervalMs = (panelOpen || chronoOpen || (resolveRenderer() === 'neko-bridge' && isHomePage())) ? 12_000 : 25_000;
    pollTimer = setTimeout(() => {
      pollTimer = null;
      void fetchOverview(false);
    }, intervalMs);
  }

  async function fetchOverview(force = false) {
    if (stopped || resolveRenderer() === 'native') return;
    if (!force && document.hidden) return;
    const now = Date.now();
    if (!force && now - lastFetchAt < 2500) {
      scheduleNextPoll();
      return;
    }
    const serverOrigin = resolveServerOrigin();
    if (!serverOrigin) {
      isOffline = true;
      loadState = 'offline';
      buildNormalizedModel();
      renderAllVisibleViews();
      scheduleNextPoll();
      return;
    }

    if (fetchAbortCtrl) {
      try { fetchAbortCtrl.abort(); } catch {}
    }
    const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
    fetchAbortCtrl = ctrl;
    const timeoutId = ctrl ? setTimeout(() => { try { ctrl.abort(); } catch {} }, 4000) : null;

    try {
      const convId = String(ctx.getConversationId?.() || lastActivity?.conversationId || '');
      const qs = convId ? ('?conversationId=' + encodeURIComponent(convId)) : '';
      const headers = {};
      if (ctx.token) headers['X-Sidecar-Token'] = ctx.token;
      const res = await fetch(serverOrigin + '/api/telemetry/overview' + qs, {
        method: 'GET',
        headers,
        ...(ctrl ? { signal: ctrl.signal } : {}),
      });
      if (stopped) return;
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      if (stopped) return;
      if (data && typeof data === 'object') {
        overviewRaw = data;
        isOffline = false;
        loadState = 'ready';
        lastFetchAt = Date.now();
        try {
          const rawHeatCells = Array.isArray(data.heatmap18w)
            ? data.heatmap18w
            : (Array.isArray(data.heatmap18w?.cells) ? data.heatmap18w.cells : (Array.isArray(data.heatmap18w?.days) ? data.heatmap18w.days : []));
          const compactCache = {
            ok: true,
            generatedAt: data.generatedAt || Date.now(),
            current: data.current || null,
            quota: data.quota || null,
            today: data.today || null,
            roles: data.roles || null,
            heatmap18w: rawHeatCells.slice(-126),
          };
          localStorage.setItem(CACHE_KEY, JSON.stringify(compactCache));
        } catch {}
      }
    } catch {
      if (stopped) return;
      isOffline = true;
      loadState = overviewRaw ? 'offline' : 'offline';
    } finally {
      if (timeoutId) clearTimeout(timeoutId);
      if (fetchAbortCtrl === ctrl) fetchAbortCtrl = null;
      if (!stopped) {
        buildNormalizedModel();
        renderAllVisibleViews();
        scheduleNextPoll();
      }
    }
  }

  function renderAllVisibleViews() {
    if (stopped) return;
    if (resolveRenderer() === 'native') {
      teardownAllInjectedUi();
      return;
    }
    ensureTriggerMounted();
    if (panelOpen) renderMainPanel();
    syncHomeBridgeBoard();
    renderChronoHud();
  }

  function teardownAllInjectedUi() {
    panelOpen = false;
    archiveDrawerOpen = false;
    hideTooltip();
    restoreNativeIndicator();
    for (const id of [TRIGGER_ID, PANEL_ID, HOME_BRIDGE_ID, CHRONO_HUD_ID, ARCHIVE_DRAWER_ID, TOOLTIP_ID, STYLE_ID]) {
      const el = document.getElementById(id);
      if (el) el.remove();
    }
    if (pollTimer) { clearTimeout(pollTimer); pollTimer = null; }
  }

  /* ==================== 全局事件监听 ==================== */
  function onDocClickOutside(ev) {
    if (stopped || !panelOpen) return;
    const t = ev.target;
    if (!t || typeof t.closest !== 'function') return;
    if (t.closest('#' + PANEL_ID) || t.closest('#' + TRIGGER_ID)) return;
    closeMainPanel();
  }

  function onKeyDown(ev) {
    if (stopped || ev.key !== 'Escape') return;
    if (panelOpen) {
      closeMainPanel();
    } else if (archiveDrawerOpen) {
      closeArchiveDrawer();
    }
  }

  function onVisibilityChange() {
    if (stopped) return;
    if (document.hidden) {
      if (pollTimer) { clearTimeout(pollTimer); pollTimer = null; }
      if (fetchAbortCtrl) { try { fetchAbortCtrl.abort(); } catch {} fetchAbortCtrl = null; }
    } else if (resolveRenderer() !== 'native') {
      void fetchOverview(false);
    }
  }

  function onResize() {
    if (stopped || resolveRenderer() === 'native') return;
    if (panelOpen) positionMainPanel();
    if (chronoOpen) renderChronoHud();
    if (resolveRenderer() === 'neko-bridge') syncHomeBridgeBoard();
  }

  document.addEventListener('click', onDocClickOutside, true);
  window.addEventListener('keydown', onKeyDown, true);
  document.addEventListener('visibilitychange', onVisibilityChange);
  window.addEventListener('resize', onResize);

  let lastHasBrowserHole = Boolean(document.documentElement?.getAttribute?.('data-gk-has-browser-hole') === '1');
  if (typeof MutationObserver === 'function' && document.documentElement) {
    schemeObserver = new MutationObserver(() => {
      if (stopped) return;
      const next = resolveScheme();
      const nextHole = document.documentElement?.getAttribute?.('data-gk-has-browser-hole') === '1';
      if (next !== currentScheme || nextHole !== lastHasBrowserHole) {
        currentScheme = next;
        lastHasBrowserHole = nextHole;
        renderAllVisibleViews();
        if (archiveDrawerOpen) {
          const drawer = document.getElementById(ARCHIVE_DRAWER_ID);
          if (drawer) {
            const safe = getSafeViewportRect();
            drawer.style.width = Math.min(560, Math.max(320, safe.width - 24)) + 'px';
            drawer.style.right = Math.max(12, safe.vw - safe.right + 8) + 'px';
          }
        }
      }
    });
    schemeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-gk-scheme', 'data-gk-has-browser-hole', 'class'],
    });
  }

  // 初次挂载与轻拉取
  buildNormalizedModel();
  if (resolveRenderer() !== 'native') {
    ensureTriggerMounted();
    syncHomeBridgeBoard();
    renderChronoHud();
    mountCheckTimer = setTimeout(() => {
      mountCheckTimer = null;
      if (!stopped && resolveRenderer() !== 'native') {
        ensureTriggerMounted();
        syncHomeBridgeBoard();
        void fetchOverview(true);
      }
    }, 320);
  }

  return {
    applyConfig(nextCfg) {
      if (stopped || !nextCfg || typeof nextCfg !== 'object') return;
      cfg = { ...nextCfg };
      const r = resolveRenderer();
      if (r === 'native') {
        teardownAllInjectedUi();
        return;
      }
      buildNormalizedModel();
      renderAllVisibleViews();
      if (!pollTimer && !document.hidden) scheduleNextPoll();
    },
    onActivity(act) {
      if (stopped || !act) return;
      lastActivity = act;
      const nowStreaming = Boolean(act.active);
      buildNormalizedModel();
      if (resolveRenderer() !== 'native') {
        renderTriggerContent();
        if (panelOpen) renderMainPanel();
        if (chronoOpen) renderChronoHud();
      }
      // 一轮对话完成时防抖 1.5s 拉取一次最新本地遥测聚合
      if (prevActiveStreaming && !nowStreaming) {
        if (turnDebounceTimer) clearTimeout(turnDebounceTimer);
        turnDebounceTimer = setTimeout(() => {
          turnDebounceTimer = null;
          if (!stopped && !document.hidden && resolveRenderer() !== 'native') {
            void fetchOverview(true);
          }
        }, 1500);
      }
      prevActiveStreaming = nowStreaming;
    },
    refresh() {
      if (stopped || resolveRenderer() === 'native') return;
      ensureTriggerMounted();
      syncHomeBridgeBoard();
      if (chronoOpen) renderChronoHud();
      if (panelOpen) positionMainPanel();
    },
    onRouteChange() {
      if (stopped || resolveRenderer() === 'native') return;
      ensureTriggerMounted();
      syncHomeBridgeBoard();
      renderChronoHud();
      void fetchOverview(true);
    },
    unmount() {
      stopped = true;
      if (pollTimer) { clearTimeout(pollTimer); pollTimer = null; }
      if (mountCheckTimer) { clearTimeout(mountCheckTimer); mountCheckTimer = null; }
      if (turnDebounceTimer) { clearTimeout(turnDebounceTimer); turnDebounceTimer = null; }
      if (copyFeedbackTimer) { clearTimeout(copyFeedbackTimer); copyFeedbackTimer = null; }
      if (fetchAbortCtrl) { try { fetchAbortCtrl.abort(); } catch {} fetchAbortCtrl = null; }
      if (schemeObserver) { schemeObserver.disconnect(); schemeObserver = null; }
      document.removeEventListener('click', onDocClickOutside, true);
      window.removeEventListener('keydown', onKeyDown, true);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('resize', onResize);
      teardownAllInjectedUi();
      try {
        document.documentElement?.removeAttribute?.('data-gk-telemetry-deck');
        document.documentElement?.removeAttribute?.('data-gk-slot-telemetry-deck');
      } catch {}
    },
  };
}
`;
}
