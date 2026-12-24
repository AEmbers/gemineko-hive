/**
 * @file Antigravity 主窗口第 14 号开放控件槽位「全息光学数据观测台 (`telemetry-deck`)」运行时引擎。
 * 推翻旧版矩形卡片看板，打造 3 套无框光学全息范式 + 档案馆入口 + 原生无损还原：
 * 1. `holo-cone`（光锥悬浮投影仪）：底部锚定发射晶座 + Canvas 2D 体积光锥与对象池光子 + 3 层 Z 轴视差景深；
 * 2. `holo-prism`（佩珀尔全息棱锥）：立体透明四面晶棱锥 + 拖拽/滚轮/棱点旋转切换 4 个折射切面；
 * 3. `holo-nebula`（激光干涉星云场）：中央同心干涉双环 + 左侧棱镜分光 + 右侧 5 角色光谱 + 18 周星云激光牵引读数；
 * 4. `archive-console`（猫窝星穹档案馆）：轻量晶钻微标直达 Sidecar 独立观测台；
 * 5. `native`（原版原生）：一键移除全部注入节点并无损还原原生指示器。
 */

import { buildCanvasPerfHelpersSnippet } from './theme/canvas-perf-helpers.mjs';
import { computeFloatingPosition } from './theme/overlay-motion-tokens.mjs';
import { buildHoloOpticsCss } from './telemetry-holo/holo-optics-css.mjs';
import { buildHoloRenderersSnippet } from './telemetry-holo/holo-renderers.mjs';

export const TELEMETRY_DECK_PACK_META = Object.freeze([
  { id: 'holo-cone', packId: 'official-td-holo-cone', icon: '△', label: '光锥悬浮投影仪', short: '光锥' },
  { id: 'holo-prism', packId: 'official-td-holo-prism', icon: '◇', label: '佩珀尔全息棱锥', short: '棱锥' },
  { id: 'holo-nebula', packId: 'official-td-holo-nebula', icon: '✦', label: '激光干涉星云场', short: '星云' },
  { id: 'archive-console', packId: 'official-td-archive-console', icon: '📜', label: '猫窝星穹档案馆', short: '档案馆' },
  { id: 'native', packId: 'native', icon: '↺', label: '原版原生', short: '原生' },
]);

export const TELEMETRY_ROLE_META = Object.freeze({
  neon: { id: 'neon', name: '氖基米', en: 'Neon', symbol: 'Ne', c1: '#8B5CF6', c2: '#38BDF8', sprite: 'neon-idle.png' },
  hydrogen: { id: 'hydrogen', name: '氢基米', en: 'Hydrogen', symbol: 'H', c1: '#0EA5E9', c2: '#67E8F9', sprite: 'hydrogen-idle.png' },
  helium: { id: 'helium', name: '氦基米', en: 'Helium', symbol: 'He', c1: '#22D3EE', c2: '#A78BFA', sprite: 'helium-idle.png' },
  carbon: { id: 'carbon', name: '碳基米', en: 'Carbon', symbol: 'C', c1: '#3B82F6', c2: '#818CF8', sprite: 'carbon-idle.png' },
  claude: { id: 'claude', name: '克劳德', en: 'Claude', symbol: 'Cl', c1: '#F97316', c2: '#FBBF24', sprite: 'claude-idle.png' },
  gpt: { id: 'gpt', name: 'GPT小龙', en: 'GPT', symbol: 'G', c1: '#10B981', c2: '#34D399', sprite: 'gpt-idle.png' },
});

export const TELEMETRY_LEGACY_ALIASES = Object.freeze({
  'official-td-astral-orrery': 'holo-cone',
  'astral-orrery': 'holo-cone',
  'official-td-neko-bridge': 'holo-prism',
  'neko-bridge': 'holo-prism',
  'official-td-chronograph-hud': 'holo-nebula',
  'chronograph-hud': 'holo-nebula',
});

/**
 * 规范化 telemetry-deck 控件包渲染形态 ID（兼容新一代全息包 ID、直接渲染器名及历史别名）。
 * @param {string} raw
 * @returns {'holo-cone'|'holo-prism'|'holo-nebula'|'archive-console'|'native'}
 */
export function normalizeTelemetryDeckRenderer(raw) {
  const s = String(raw || '').trim().toLowerCase();
  if (TELEMETRY_LEGACY_ALIASES[s]) {
    return TELEMETRY_LEGACY_ALIASES[s];
  }
  const map = {
    'official-td-holo-cone': 'holo-cone',
    'holo-cone': 'holo-cone',
    'official-td-holo-prism': 'holo-prism',
    'holo-prism': 'holo-prism',
    'official-td-holo-nebula': 'holo-nebula',
    'holo-nebula': 'holo-nebula',
    'official-td-archive-console': 'archive-console',
    'archive-console': 'archive-console',
    native: 'native',
  };
  return map[s] || 'holo-cone';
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
 * 按单位（每分钟 '/m' 或每秒 '/s'）格式化吞吐速率。
 * @param {number} tokPerMin
 * @param {'m'|'s'} [unit='m']
 * @returns {string}
 */
export function formatVelocityRate(tokPerMin, unit = 'm') {
  const raw = Math.max(0, Number(tokPerMin) || 0);
  if (unit === 's') {
    const perSec = raw / 60;
    if (!Number.isFinite(perSec) || perSec <= 0) return '0/s';
    if (perSec >= 1_000_000_000) return (perSec / 1_000_000_000).toFixed(2).replace(/\.00$/, '') + 'B/s';
    if (perSec >= 1_000_000) return (perSec / 1_000_000).toFixed(perSec >= 10_000_000 ? 1 : 2).replace(/\.0+$/, '') + 'M/s';
    if (perSec >= 1_000) return (perSec / 1_000).toFixed(perSec >= 100_000 ? 0 : 1).replace(/\.0$/, '') + 'K/s';
    if (perSec >= 10) return Math.round(perSec) + '/s';
    return perSec.toFixed(1).replace(/\.0$/, '') + '/s';
  }
  return formatCompactTokens(raw) + '/m';
}

/**
 * 解析顶部 Holo Status Ribbon 展示的可靠瞬时速率（tok/s）：
 * 若最近一次采样来自短耗时脉冲（< 2s 或 < 250 tokens）且明显高于会话均值（> 2.5x），
 * 回退至稳定会话均速，避免工具脉冲或落盘抖动导致条形卡数字虚高。
 * @param {any} sp
 * @returns {number}
 */
export function resolveRibbonLiveSpeed(sp) {
  const src = sp && typeof sp === 'object' ? sp : {};
  const latest = Math.max(0, Number(src.latestTokPerSec) || 0);
  const avg = Math.max(0, Number(src.avgTokPerSec) || 0);
  const sampleCount = Math.max(0, Number(src.sampleCount) || 0);
  const series = Array.isArray(src.series) ? src.series : [];
  const lastSample = series.length > 0 ? series[series.length - 1] : null;
  if (avg > 0 && latest > 0) {
    const lastDur = Number(lastSample?.durationMs) || 0;
    const lastOut = Number(lastSample?.outputTokens) || 0;
    const isShortStep = (lastDur > 0 && lastDur < 2000) || (lastOut > 0 && lastOut < 250);
    if (isShortStep && latest > avg * 2.5) {
      return avg;
    }
    if (sampleCount >= 2 && latest > avg * 3.5) {
      return avg;
    }
  }
  return latest > 0 ? latest : avg;
}

/**
 * 解析全息面板展示的可靠输出峰值速率（tok/s）：
 * 过滤短耗时脉冲与极端离群尖峰（与 resolveRibbonLiveSpeed 同源过滤规则），
 * 优先取有效稳态采样序列最高值，确保全息面板内外速度口径完全一致。
 * @param {any} sp
 * @returns {number}
 */
export function resolveDisplayPeakSpeed(sp) {
  const src = sp && typeof sp === 'object' ? sp : {};
  const avg = Math.max(0, Number(src.avgTokPerSec) || 0);
  const rawPeak = Math.max(0, Number(src.peakTokPerSec) || 0);
  const sampleCount = Math.max(0, Number(src.sampleCount) || 0);
  const live = resolveRibbonLiveSpeed(src);
  const series = Array.isArray(src.series) ? src.series : [];
  if (avg > 0) {
    let reliableSeriesPeak = 0;
    for (let i = 0; i < series.length; i += 1) {
      const item = series[i];
      const val = Math.max(0, Number(item?.tokPerSec) || 0);
      if (!(val > 0)) continue;
      const dur = Number(item?.durationMs) || 0;
      const out = Number(item?.outputTokens) || 0;
      const isShortStep = (dur > 0 && dur < 2000) || (out > 0 && out < 250);
      if (isShortStep && val > avg * 2.5) continue;
      if (sampleCount >= 2 && val > avg * 3.5) continue;
      if (val > reliableSeriesPeak) reliableSeriesPeak = val;
    }
    if (reliableSeriesPeak > 0) {
      return Math.max(reliableSeriesPeak, live);
    }
    if (sampleCount >= 2 && rawPeak > avg * 3.5) {
      return Math.max(live, avg);
    }
  }
  return Math.max(rawPeak, live);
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
 * 根据当前活跃角色与遥测指标动态生成简短猫娘战报点评。
 * @param {any} model
 * @param {string} [roleId]
 * @param {boolean} [isZh]
 * @returns {string}
 */
export function pickNekoCommentary(model, roleId = 'neon', isZh = true) {
  const role = /^(neon|hydrogen|helium|carbon|claude|gpt)$/.test(String(roleId || '')) ? String(roleId) : 'neon';
  const ctxPct = Number(model?.current?.contextPct) || 0;
  const cachePct = Number(model?.today?.cacheHitPct || model?.current?.cacheHitPct) || 0;
  const quota = model?.quota || {};
  const isLowQuota = Boolean(quota.synced) && (quota.state === 'low' || (quota.effectiveRemainingPct !== null && quota.effectiveRemainingPct <= 20));
  const unsynced = !quota.synced;
  const todayTokens = Number(model?.today?.totalTokens) || 0;

  if (!isZh) {
    if (ctxPct >= 85) return 'Context window is nearing compaction — consider summarizing or starting a fresh thread soon.';
    if (isLowQuota) return 'Quota pool is running tight; switching to a lighter model keeps your streak smooth.';
    if (unsynced) return 'Local metrics are live; click Sync to capture your official 5h & weekly quota pools.';
    if (cachePct >= 65) return 'Strong cache refraction (' + cachePct + '%) — your prompts are reusing context efficiently.';
    if (todayTokens >= 1_000_000) return 'High throughput today (' + formatCompactTokens(todayTokens) + ' tokens) — remember to take a short break.';
    return 'All optical instruments nominal. Ready for the next mission.';
  }

  const linesByRole = {
    neon: {
      ctxHigh: '上下文光核已逼近 ' + ctxPct + '% 压缩线，趁现在收个尾或开新会话更稳喵～',
      quotaLow: '5h/周配额进入低余量预警，切氢基米轻装跑两轮能省下不少配额喵！',
      unsynced: '本地上下文与星云数据已就绪，点一下「同步」即可接入官方 5h/周配额环喵✦',
      cacheHigh: '今天缓存折射率达到 ' + cachePct + '%，省下不少重复 Token 喵～',
      heavy: '今日累计吞吐突破 ' + formatCompactTokens(todayTokens) + '，记得稍微歇口气喵！',
      normal: '全息光学轨道平稳运行，霓虹猫耳随时待命喵✦',
    },
    hydrogen: {
      ctxHigh: '记忆舱飙到 ' + ctxPct + '% 了，给本喵腾点空间免得自动折叠啦！',
      quotaLow: '配额仓余量偏紧，不如派轻快的氢基米先上场顶一顶喵⚡',
      unsynced: '本地星云已经点亮啦，点一下同步把 5h 和周配额环也锁上相位吧！',
      cacheHigh: '缓存命中 ' + cachePct + '%！上下文复用轻快又省流量喵～',
      heavy: '今天一起处理了 ' + formatCompactTokens(todayTokens) + ' tokens，节奏很稳喵！',
      normal: '光束稳定、响应轻盈，随时准备下一轮推进喵⚡',
    },
    helium: {
      ctxHigh: '上下文气泡已经膨胀到 ' + ctxPct + '% 啦，再不收尾就要自动压缩漂走咯～',
      quotaLow: '配额余量见底提醒，先切轻量档稳稳省下能量吧🫧',
      unsynced: '本地星云轨线已就绪，点一下「同步」就能校准 5h / 周双池状态啦✦',
      cacheHigh: '缓存命中率达到 ' + cachePct + '%，青紫光束折射超顺滑！',
      heavy: '今日已轻盈吞吐 ' + formatCompactTokens(todayTokens) + ' tokens，注意让猫耳歇口气哦～',
      normal: '零重力全息轨线平稳巡航中，氦基米随时待命🫧',
    },
    carbon: {
      ctxHigh: '上下文占用已达 ' + ctxPct + '%，接近自动压缩阈值，建议适时整理阶段结论。',
      quotaLow: '配额余量进入警戒区，建议收敛改动范围、减少重复尝试。',
      unsynced: '本地会话与 18 周星云记录已汇总，点击「同步」即可校准官方双池余量。',
      cacheHigh: '缓存命中率保持在 ' + cachePct + '%，上下文结构清晰高效。',
      heavy: '今日累计吞吐 ' + formatCompactTokens(todayTokens) + ' tokens，推进沉稳扎实。',
      normal: '各项遥测读数均在正常区间，按计划继续即可。',
    },
    claude: {
      ctxHigh: '上下文已经累积到 ' + ctxPct + '%，继续堆叠容易触发压缩，整理一下再继续吧。',
      quotaLow: '额度略显紧张，把算力集中在关键审校与架构推演上会更划算～',
      unsynced: '本地数据已汇总完毕；需要查看 5h 和周配额的话，点击同步即可捕获。',
      cacheHigh: '缓存折射率达到 ' + cachePct + '%，上下文复用得很顺畅✨',
      heavy: '今天已经并肩处理了 ' + formatCompactTokens(todayTokens) + ' tokens，辛苦了，休息片刻吧。',
      normal: '光学仪表一切平稳，需要审校或推演时随时叫我。',
    },
    gpt: {
      ctxHigh: '上下文已达 ' + ctxPct + '%，差不多该提炼摘要开新对话了～',
      quotaLow: '配额环余量偏低，优先把额度留给核心难点任务！',
      unsynced: '本地战绩已入库，顺手点一下同步即可接通官方 5h / 周配额池～',
      cacheHigh: '缓存折射率 ' + cachePct + '%，省流表现相当不错！',
      heavy: '今日已累计输出 ' + formatCompactTokens(todayTokens) + ' tokens，战绩扎实！',
      normal: '全息遥测在线，随时配合攻克下一个问题！',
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

export const RIBBON_SEGMENT_KEYS = Object.freeze(['speed', 'tokens', 'quota', 'context']);

/**
 * 归一化条形显示卡单项显隐偏好，严格保证至少 1 项为 true（不可全关）。
 * @param {any} raw
 * @returns {{ speed: boolean, tokens: boolean, quota: boolean, context: boolean }}
 */
export function normalizeRibbonSegmentPrefs(raw) {
  const keys = ['speed', 'tokens', 'quota', 'context'];
  const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const out = {
    speed: src.speed !== false,
    tokens: src.tokens !== false,
    quota: src.quota !== false,
    context: src.context !== false,
  };
  let enabledCount = 0;
  for (let i = 0; i < keys.length; i += 1) {
    if (out[keys[i]]) enabledCount += 1;
  }
  if (enabledCount === 0) {
    out.context = true;
  }
  return out;
}

/**
 * 切换条形显示卡单项显隐开关；若当前仅剩最后 1 项开启且尝试关闭它，则拦截保持不变。
 * @param {any} currentPrefs
 * @param {string} key
 * @returns {{ speed: boolean, tokens: boolean, quota: boolean, context: boolean }}
 */
export function toggleRibbonSegmentPref(currentPrefs, key) {
  const keys = ['speed', 'tokens', 'quota', 'context'];
  const norm = normalizeRibbonSegmentPrefs(currentPrefs);
  if (!keys.includes(key)) return norm;
  if (norm[key]) {
    let enabledCount = 0;
    for (let i = 0; i < keys.length; i += 1) {
      if (norm[keys[i]]) enabledCount += 1;
    }
    if (enabledCount <= 1) return norm;
    return { ...norm, [key]: false };
  }
  return { ...norm, [key]: true };
}

/**
 * 归一化缓存命中率展示模式（'avg' 会话均值 | 'latest' 最新一轮）。
 * @param {any} raw
 * @returns {'avg'|'latest'}
 */
export function normalizeCacheHitMode(raw) {
  return String(raw || '').trim().toLowerCase() === 'latest' ? 'latest' : 'avg';
}

const RUNTIME_DOM_IDS = Object.freeze({
  TRIGGER_ID: 'gemineko-telemetry-deck-trigger',
  PANEL_ID: 'gemineko-telemetry-deck-panel',
  PIN_ID: 'gemineko-telemetry-pin-beacon',
  ARCHIVE_DRAWER_ID: 'gemineko-telemetry-archive-drawer',
  INSPECTOR_MODAL_ID: 'gemineko-telemetry-context-inspector',
  TOOLTIP_ID: 'gemineko-telemetry-tooltip',
  BEAM_CANVAS_ID: 'gemineko-telemetry-beam-canvas',
});

/**
 * 构造注入到 Antigravity 主窗口的「全息光学数据观测台 (`telemetry-deck`) × 3 套无框全息范式 × 锁相微缩浮标 × PNG 战报卡」运行时脚本。
 * @returns {string}
 */
export function buildHostTelemetryDeckRuntimeSnippet() {
  const packMetaJson = JSON.stringify(TELEMETRY_DECK_PACK_META);
  const roleMetaJson = JSON.stringify(TELEMETRY_ROLE_META);
  const legacyAliasesJson = JSON.stringify(TELEMETRY_LEGACY_ALIASES);
  const normalizeRendererCode = normalizeTelemetryDeckRenderer.toString();
  const formatCompactTokensCode = formatCompactTokens.toString();
  const formatVelocityRateCode = formatVelocityRate.toString();
  const resolveRibbonLiveSpeedCode = resolveRibbonLiveSpeed.toString();
  const resolveDisplayPeakSpeedCode = resolveDisplayPeakSpeed.toString();
  const formatDurationShortCode = formatDurationShort.toString();
  const pickNekoCommentaryCode = pickNekoCommentary.toString();
  const computeFloatingPositionCode = computeFloatingPosition.toString();
  const normalizeRibbonSegmentPrefsCode = normalizeRibbonSegmentPrefs.toString();
  const toggleRibbonSegmentPrefCode = toggleRibbonSegmentPref.toString();
  const normalizeCacheHitModeCode = normalizeCacheHitMode.toString();
  const canvasPerfSnippet = buildCanvasPerfHelpersSnippet();
  const holoRenderersSnippet = buildHoloRenderersSnippet();
  const holoOpticsCssJson = JSON.stringify(buildHoloOpticsCss(RUNTIME_DOM_IDS));

  return `
function initHostTelemetryDeckEngine(options) {
  const ctx = options || {};
${canvasPerfSnippet}
  const canvasPerf = createGkCanvasPerfHelpers();
  const INSTANCE_ID = 'td-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);
  const STYLE_ID = 'gemineko-telemetry-deck-style';
  const TRIGGER_ID = '${RUNTIME_DOM_IDS.TRIGGER_ID}';
  const PANEL_ID = '${RUNTIME_DOM_IDS.PANEL_ID}';
  const PIN_ID = '${RUNTIME_DOM_IDS.PIN_ID}';
  const ARCHIVE_DRAWER_ID = '${RUNTIME_DOM_IDS.ARCHIVE_DRAWER_ID}';
  const INSPECTOR_MODAL_ID = '${RUNTIME_DOM_IDS.INSPECTOR_MODAL_ID}';
  const TOOLTIP_ID = '${RUNTIME_DOM_IDS.TOOLTIP_ID}';
  const BEAM_CANVAS_ID = '${RUNTIME_DOM_IDS.BEAM_CANVAS_ID}';
  const LEGACY_IDS = ['gemineko-telemetry-home-bridge', 'gemineko-telemetry-chrono-hud', 'gemineko-telemetry-micro-bar', 'gemineko-telemetry-focus-pop'];

  const CACHE_KEY = 'gemineko_telemetry_overview_cache_v1';
  const LOCAL_RENDERER_KEY = 'gemineko_telemetry_deck_renderer_v1';
  const PURE_OPTICS_KEY = 'gemineko_telemetry_pure_optics_v1';
  const PIN_OPEN_KEY = 'gemineko_telemetry_pin_open_v1';
  const PIN_POS_KEY = 'gemineko_telemetry_pin_pos_v1';
  const ACTIVITY_RANGE_KEY = 'gemineko_telemetry_act_range_v1';
  const VEL_UNIT_KEY = 'gemineko_telemetry_vel_unit_v1';
  const CACHE_MODE_KEY = 'gemineko_telemetry_cache_mode_v1';
  const RIBBON_PREFS_KEY = 'gemineko_telemetry_ribbon_prefs_v1';

  const PACK_META = ${packMetaJson};
  const ROLE_META = ${roleMetaJson};
  const TELEMETRY_LEGACY_ALIASES = ${legacyAliasesJson};
  const ROLE_ORDER = ['neon', 'hydrogen', 'helium', 'carbon', 'claude', 'gpt'];
  const HOLO_OPTICS_CSS = ${holoOpticsCssJson};

  ${normalizeRendererCode}
  ${formatCompactTokensCode}
  ${formatVelocityRateCode}
  ${resolveRibbonLiveSpeedCode}
  ${resolveDisplayPeakSpeedCode}
  ${formatDurationShortCode}
  ${pickNekoCommentaryCode}
  ${computeFloatingPositionCode}
  ${normalizeRibbonSegmentPrefsCode}
  ${toggleRibbonSegmentPrefCode}
  ${normalizeCacheHitModeCode}

  let cfg = ctx.initialConfig && typeof ctx.initialConfig === 'object' ? { ...ctx.initialConfig } : {};
  let stopped = false;
  let currentScheme = 'dark';
  let loadState = 'loading'; // 'loading' | 'ready' | 'offline'
  let isOffline = false;
  let lastFetchAt = 0;
  let overviewRaw = null;
  let normalizedModel = null;
  let panelOpen = false;
  let panelPinned = false;
  let panelCloseTimer = 0;
  let hoverOpenTimer = 0;
  let hoverCloseTimer = 0;
  let triggerWheelCooldownUntil = 0;
  let lastBeamGeom = null;
  let archiveDrawerOpen = false;
  let inspectorOpen = false;
  let inspectorState = {
    loading: false,
    data: null,
    expandedGroups: {},
    hasUserToggledGroup: false,
    prevOverflow: null,
    focusCtrl: null,
  };
  let inspectorAbortCtrl = null;
  let pureOptics = false;
  let pinOpen = false;
  let pinPos = null; // { left, top } | null
  let selectedQuotaGroup = ''; // '' -> follow active model group
  let activityRange = 'month'; // 'week' | 'month' | 'quarter'（默认 1 月）
  let velUnit = 's'; // 'm' (/min) | 's' (/sec)（默认 /s TPS）
  let cacheHitMode = 'avg'; // 'avg' | 'latest'
  let ribbonPrefs = normalizeRibbonSegmentPrefs(null);
  let ribbonGearOpen = false;
  let syncingQuota = false;
  let pollTimer = null;
  let fetchAbortCtrl = null;
  let mountCheckTimer = null;
  let schemeObserver = null;
  let ribbonResizeObserver = null;
  let ribbonObservedEl = null;
  let turnDebounceTimer = null;
  let capturedNativeIndicator = null;
  let lastActivity = ctx.getActivity?.() || {};
  let prevActiveStreaming = false;
  let copyFeedbackTimer = null;
  let prismDragResetTimer = 0;
  let pinDragResetTimer = 0;
  let lastPersistedCacheSig = '';

  // holo-cone 3D 视差状态（±4.5deg 曲幕倾斜 + 4 层景深位移系数）
  let parallaxRaf = 0;
  let targetParallax = { rx: 0, ry: 0, px: 0, py: 0 };
  let lastOriginRatio = 0.5;
  let lastPositionedGeom = null;

  // holo-prism 四面棱锥交互旋转状态
  let prismFacet = 0;
  let prismAngleDeg = 0;
  let prismDragging = false;
  let prismDragMoved = false;
  let prismDragStartX = 0;
  let prismDragBaseAngle = 0;
  let prismDragLastX = 0;
  let prismDragLastT = 0;
  let prismVelocity = 0;
  let prismWheelCooldownUntil = 0;

  // 锁相浮标拖拽状态
  let pinDragging = false;
  let pinDragMoved = false;
  let pinDragStartX = 0;
  let pinDragStartY = 0;
  let pinBaseLeft = 0;
  let pinBaseTop = 0;

  // Tooltip 延迟防抖 & 增量渲染状态
  const TOOLTIP_OPEN_DELAY_MS = 260;
  let tooltipOpenTimer = 0;
  let activeTooltipCell = null;
  let activeNebulaNode = null;
  let lastTooltipPointer = { x: 0, y: 0 };
  let lastPanelModeKey = '';
  let lastPanelRenderSig = '';

  try {
    pureOptics = localStorage.getItem(PURE_OPTICS_KEY) === '1';
    pinOpen = localStorage.getItem(PIN_OPEN_KEY) === '1';
    const savedActRange = String(localStorage.getItem(ACTIVITY_RANGE_KEY) || '');
    if (savedActRange === 'week' || savedActRange === 'month' || savedActRange === 'quarter') {
      activityRange = savedActRange;
    }
    const savedVelUnit = String(localStorage.getItem(VEL_UNIT_KEY) || '');
    if (savedVelUnit === 's' || savedVelUnit === 'm') {
      velUnit = savedVelUnit;
    }
    const savedCacheMode = localStorage.getItem(CACHE_MODE_KEY);
    if (savedCacheMode) {
      cacheHitMode = normalizeCacheHitMode(savedCacheMode);
    }
    const savedRibbonPrefs = localStorage.getItem(RIBBON_PREFS_KEY);
    if (savedRibbonPrefs) {
      ribbonPrefs = normalizeRibbonSegmentPrefs(JSON.parse(savedRibbonPrefs));
    }
    const rawPos = localStorage.getItem(PIN_POS_KEY);
    if (rawPos) {
      const parsedPos = JSON.parse(rawPos);
      if (parsedPos && Number.isFinite(Number(parsedPos.left)) && Number.isFinite(Number(parsedPos.top))) {
        pinPos = { left: Number(parsedPos.left), top: Number(parsedPos.top) };
      }
    }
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

  function isReducedMotion() {
    try {
      if (document.documentElement?.getAttribute('data-gk-motion') === 'off') return true;
      return Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    } catch {
      return false;
    }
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

  function isNekoZh() {
    if (!isZhUi()) return false;
    const mode = String(cfg?.i18n?.mode || 'auto');
    if (mode === 'off' || mode === 'zh') return false;
    if (mode === 'neko-zh') return true;
    try {
      const eff = window.__GEMINEKO_I18N_API__?.resolveEffectiveStyle?.();
      if (eff === 'off' || eff === 'zh') return false;
      if (eff === 'neko-zh') return true;
    } catch {}
    const autoStyle = String(cfg?.i18n?.autoChineseStyle || cfg?.i18n?.autoStyle || 'neko-zh');
    return autoStyle !== 'zh';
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
    return 'holo-cone';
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
    if (g === 'orchestrator') return zh ? (isNekoZh() ? '总管路由' : '编排路由') : 'Orchestrator';
    return 'Gemini';
  }

  ${holoRenderersSnippet}

  const coneCanvasEngine = createHoloConeCanvasEngine(canvasPerf);
  const beamCanvasEngine = createHoloBeamCanvasEngine(canvasPerf);
  const HOLO_CYCLE_IDS = ['holo-cone', 'holo-prism', 'holo-nebula'];

  function buildNormalizedModel() {
    const raw = overviewRaw && typeof overviewRaw === 'object' ? overviewRaw : {};
    const act = lastActivity && typeof lastActivity === 'object' ? lastActivity : {};
    let voiceQ = null;
    try { voiceQ = window.__geminekoVoice?.getQuotaContextState?.() || null; } catch {}

    // 1. 当前会话上下文与缓存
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

    const activeRole = /^(neon|hydrogen|helium|carbon|claude|gpt)$/.test(String(act.role || rawCur.role || ''))
      ? String(act.role || rawCur.role)
      : 'neon';

    const rawSpeed = rawCur.speed && typeof rawCur.speed === 'object' ? rawCur.speed : {};
    const rawSplit = rawCur.agentSplit && typeof rawCur.agentSplit === 'object' ? rawCur.agentSplit : null;
    const rawBd = rawCur.contextBreakdown && typeof rawCur.contextBreakdown === 'object' ? rawCur.contextBreakdown : null;
    const contextWindowLimit = Math.max(contextLimit, Number(rawCur.contextWindowLimit) || contextLimit);
    const contextWindowPct = Number.isFinite(Number(rawCur.contextWindowPct))
      ? Math.max(0, Math.min(100, Math.round(Number(rawCur.contextWindowPct))))
      : Math.round(Math.max(0, Math.min(1, (usedTokens || 0) / contextWindowLimit)) * 100);
    const curOutput = Math.max(0, Number(rawCur.outputTokens || 0));
    const curCacheWrite = Math.max(0, Number(rawCur.cacheWriteTokens ?? rawCur.sessionCacheWriteTokens ?? 0));
    const lastCacheWrite = Math.max(0, Number(rawCur.lastTurnCacheWriteTokens || 0));
    const lastTurnIn = Math.max(0, Number(rawCur.lastTurnInputTokens || 0));
    const lastTurnCacheRd = Math.max(0, Number(rawCur.lastTurnCacheReadTokens || 0));
    const curSessionTotal = Math.max(0, Number(rawCur.sessionTotalTokens ?? (curInput + curCacheRead + curCacheWrite + curOutput)));
    const avgCacheHitPct = Number.isFinite(Number(rawCur.avgCacheHitPct))
      ? Math.max(0, Math.min(100, Math.round(Number(rawCur.avgCacheHitPct))))
      : (Number.isFinite(Number(rawCur.avgCacheHitRate))
          ? Math.max(0, Math.min(100, Math.round(Number(rawCur.avgCacheHitRate) * 100)))
          : Math.round(curCacheHitRatio * 100));
    let latestCacheHitPct = avgCacheHitPct;
    if (Number.isFinite(Number(rawCur.latestCacheHitPct))) {
      latestCacheHitPct = Math.max(0, Math.min(100, Math.round(Number(rawCur.latestCacheHitPct))));
    } else if (Number.isFinite(Number(rawCur.latestCacheHitRate))) {
      latestCacheHitPct = Math.max(0, Math.min(100, Math.round(Number(rawCur.latestCacheHitRate) * 100)));
    } else if (lastTurnIn + lastTurnCacheRd + lastCacheWrite > 0) {
      latestCacheHitPct = Math.round((lastTurnCacheRd / (lastTurnIn + lastTurnCacheRd + lastCacheWrite)) * 100);
    }
    const current = {
      conversationId: String(rawCur.conversationId || act.conversationId || ctx.getConversationId?.() || ''),
      model: String(act.model || rawCur.model || 'gemini-4-neon'),
      role: activeRole,
      usedTokens: usedTokens || Math.round(contextRatio * contextLimit),
      contextLimit,
      contextWindowLimit,
      contextRatio,
      contextPct,
      contextWindowPct,
      contextBreakdown: rawBd || {
        cacheReadTokens: Math.max(0, Number(rawCur.lastTurnCacheReadTokens || curCacheRead)),
        cacheWriteTokens: lastCacheWrite,
        uncachedInputTokens: Math.max(0, Number(rawCur.lastTurnInputTokens || curInput)),
        outputTokens: Math.max(0, Number(rawCur.lastTurnOutputTokens || curOutput)),
        totalContextTokens: Math.max(0, Number(rawCur.lastTurnCacheReadTokens || curCacheRead)) + lastCacheWrite + Math.max(0, Number(rawCur.lastTurnInputTokens || curInput)),
        cacheSharePct: Math.round(curCacheHitRatio * 100),
        uncachedSharePct: Math.max(0, 100 - Math.round(curCacheHitRatio * 100)),
      },
      checkpointSteps: Math.max(0, Number(rawCur.compactionCount ?? rawCur.checkpointCount ?? rawCur.checkpointSteps ?? rawCur.checkpointStep ?? 0)),
      compactionCount: Math.max(0, Number(rawCur.compactionCount ?? rawCur.checkpointCount ?? rawCur.checkpointSteps ?? rawCur.checkpointStep ?? 0)),
      contextCompositionSummary: Array.isArray(rawCur.contextCompositionSummary) ? rawCur.contextCompositionSummary : null,
      lastTurnTokens: Math.max(0, Number(rawCur.lastTurnTokens ?? rawCur.turnDeltaTokens ?? rawCur.deltaTokens ?? 0)),
      cacheReadTokens: curCacheRead,
      cacheWriteTokens: curCacheWrite,
      lastTurnCacheWriteTokens: lastCacheWrite,
      inputTokens: curInput,
      outputTokens: curOutput,
      sessionTotalTokens: curSessionTotal,
      sessionTurns: Math.max(0, Number(rawCur.sessionTurns || 0)),
      estimatedUsd: Math.max(0, Number(rawCur.estimatedUsd) || 0),
      cacheHitRatio: curCacheHitRatio,
      cacheHitPct: Math.round(curCacheHitRatio * 100),
      avgCacheHitPct,
      latestCacheHitPct,
      savedPct: Number.isFinite(Number(rawCur.savedPct)) ? Math.round(Number(rawCur.savedPct)) : Math.round(curCacheHitRatio * 75),
      agentSplit: rawSplit || {
        mainTokens: curSessionTotal,
        subagentTokens: 0,
        subagentCount: 0,
        combinedTotalTokens: curSessionTotal,
        subagents: [],
      },
      speed: {
        latestTokPerSec: Math.max(0, Number(rawSpeed.latestTokPerSec) || 0),
        avgTokPerSec: Math.max(0, Number(rawSpeed.avgTokPerSec) || 0),
        peakTokPerSec: Math.max(0, Number(rawSpeed.peakTokPerSec) || 0),
        latestTtftMs: Math.max(0, Number(rawSpeed.latestTtftMs) || 0),
        avgTtftMs: Math.max(0, Number(rawSpeed.avgTtftMs) || 0),
        ttftSource: String(rawSpeed.ttftSource || 'none'),
        totalDurationMs: Math.max(0, Number(rawSpeed.totalDurationMs) || 0),
        contentDurationMs: Math.max(0, Number(rawSpeed.contentDurationMs) || 0),
        totalOutputTokens: Math.max(0, Number(rawSpeed.totalOutputTokens ?? curOutput)),
        contentOutputTokens: Math.max(0, Number(rawSpeed.contentOutputTokens ?? curOutput)),
        thinkingOutputTokens: Math.max(0, Number(rawSpeed.thinkingOutputTokens || 0)),
        userTurns: Math.max(0, Number(rawSpeed.userTurns || 0)),
        modelSteps: Math.max(0, Number(rawSpeed.modelSteps ?? rawCur.sessionTurns ?? 0)),
        sampleCount: Math.max(0, Number(rawSpeed.sampleCount || 0)),
        series: Array.isArray(rawSpeed.series) ? rawSpeed.series.slice(-16) : [],
      },
      streaming: Boolean(act.active || document.querySelector('[data-testid="input-cancel-button"], [data-testid="stop-button"]')),
    };

    // 2. 双池配额（严格守卫：未同步时严禁假报 0% 或触发误报预警）
    const rawQ = raw.quota && typeof raw.quota === 'object' ? raw.quota : {};
    const rawQExplicitUnsynced = rawQ.synced === false;
    const rawQExplicitSynced = rawQ.synced === true;
    const voiceQExplicitUnsynced = voiceQ?.synced === false;
    const voiceQExplicitSynced = voiceQ?.synced === true;
    const voiceQTrustedPct = !voiceQExplicitUnsynced && isFinitePct(voiceQ?.quotaRemainingPct) && Number(voiceQ.quotaRemainingPct) > 0;

    const defaultActiveGroup = String(rawQ.activeGroup || rawQ.quotaGroup || voiceQ?.quotaGroup || act.quotaGroup || 'gemini');
    const activeGroup = selectedQuotaGroup && /^(gemini|claude_gpt|orchestrator)$/.test(selectedQuotaGroup)
      ? selectedQuotaGroup
      : defaultActiveGroup;

    const groupsMap = {};
    const useRawGroups = Boolean(!rawQExplicitUnsynced && rawQ.groups && typeof rawQ.groups === 'object' && Object.keys(rawQ.groups).length > 0);
    const srcGroups = useRawGroups
      ? rawQ.groups
      : (!voiceQExplicitUnsynced && voiceQ?.groups && typeof voiceQ.groups === 'object' ? voiceQ.groups : {});

    for (const gk of ['gemini', 'claude_gpt', 'orchestrator', 'default']) {
      const g = srcGroups[gk];
      if (!g || typeof g !== 'object') continue;
      const gExplicitUnsynced = g.synced === false || (useRawGroups && rawQExplicitUnsynced);
      const gExplicitSynced = g.synced === true || (useRawGroups ? rawQExplicitSynced : voiceQExplicitSynced);
      if (gExplicitUnsynced) continue;

      const fh = isFinitePct(g.fiveHourRemainingPct ?? g.fiveHour?.remainingPct)
        ? Math.max(0, Math.min(100, Math.round(Number(g.fiveHourRemainingPct ?? g.fiveHour?.remainingPct))))
        : null;
      const wk = isFinitePct(g.weeklyRemainingPct ?? g.weekly?.remainingPct)
        ? Math.max(0, Math.min(100, Math.round(Number(g.weeklyRemainingPct ?? g.weekly?.remainingPct))))
        : null;
      const rawGroupEff = g.effectiveRemainingPct ?? g.remainingPct;
      let eff = null;
      if (fh !== null && wk !== null) {
        eff = Math.min(fh, wk);
      } else if (fh !== null) {
        eff = fh;
      } else if (wk !== null) {
        eff = wk;
      } else if (gExplicitSynced && isFinitePct(rawGroupEff) && Number(rawGroupEff) > 0) {
        eff = Math.max(0, Math.min(100, Math.round(Number(rawGroupEff))));
      }

      const gSynced = Boolean(fh !== null || wk !== null || (gExplicitSynced && eff !== null && eff > 0));
      groupsMap[gk] = {
        synced: gSynced,
        fiveHourRemainingPct: gSynced ? fh : null,
        weeklyRemainingPct: gSynced ? wk : null,
        effectiveRemainingPct: gSynced ? eff : null,
        fiveHourResetAtMs: Number(g.fiveHourResetAtMs ?? g.fiveHour?.resetAtMs ?? (g.bottleneck === '5h' ? g.resetAtMs : 0)) || 0,
        weeklyResetAtMs: Number(g.weeklyResetAtMs ?? g.weekly?.resetAtMs ?? (g.bottleneck === 'weekly' ? g.resetAtMs : 0)) || 0,
        resetAtMs: Number(g.resetAtMs || 0),
        fiveHourEtaMs: Number.isFinite(Number(g.fiveHourEtaMs ?? g.fiveHour?.etaMs)) && (g.fiveHourEtaMs ?? g.fiveHour?.etaMs) !== null
          ? Number(g.fiveHourEtaMs ?? g.fiveHour?.etaMs) : null,
        weeklyEtaMs: Number.isFinite(Number(g.weeklyEtaMs ?? g.weekly?.etaMs)) && (g.weeklyEtaMs ?? g.weekly?.etaMs) !== null
          ? Number(g.weeklyEtaMs ?? g.weekly?.etaMs) : null,
        etaMs: Number.isFinite(Number(g.etaMs)) && g.etaMs !== null ? Number(g.etaMs) : null,
        fiveHourForecast: g.fiveHourForecast && typeof g.fiveHourForecast === 'object' ? g.fiveHourForecast : null,
        weeklyForecast: g.weeklyForecast && typeof g.weeklyForecast === 'object' ? g.weeklyForecast : null,
        bottleneck: String(g.bottleneck || 'unknown'),
      };
    }

    const resolvedActiveGroup = (activeGroup === 'orchestrator' && (!groupsMap.orchestrator || !groupsMap.orchestrator.synced) && groupsMap.gemini && groupsMap.gemini.synced)
      ? 'gemini'
      : activeGroup;
    const isDefaultGroupSelected = resolvedActiveGroup === defaultActiveGroup;
    const selPool = groupsMap[resolvedActiveGroup] || (isDefaultGroupSelected ? groupsMap.default : null) || null;

    let fiveHourPct = selPool ? selPool.fiveHourRemainingPct : null;
    let weeklyPct = selPool ? selPool.weeklyRemainingPct : null;
    let effectivePct = selPool ? selPool.effectiveRemainingPct : null;

    if (isDefaultGroupSelected) {
      if (!rawQExplicitUnsynced) {
        if (fiveHourPct === null && isFinitePct(rawQ.fiveHour?.remainingPct ?? rawQ.fiveHourRemainingPct)) {
          fiveHourPct = Math.max(0, Math.min(100, Math.round(Number(rawQ.fiveHour?.remainingPct ?? rawQ.fiveHourRemainingPct))));
        }
        if (weeklyPct === null && isFinitePct(rawQ.weekly?.remainingPct ?? rawQ.weeklyRemainingPct)) {
          weeklyPct = Math.max(0, Math.min(100, Math.round(Number(rawQ.weekly?.remainingPct ?? rawQ.weeklyRemainingPct))));
        }
      }
      if (!voiceQExplicitUnsynced) {
        if (fiveHourPct === null && isFinitePct(voiceQ?.fiveHourRemainingPct)) {
          fiveHourPct = Math.max(0, Math.min(100, Math.round(Number(voiceQ.fiveHourRemainingPct))));
        }
        if (weeklyPct === null && isFinitePct(voiceQ?.weeklyRemainingPct)) {
          weeklyPct = Math.max(0, Math.min(100, Math.round(Number(voiceQ.weeklyRemainingPct))));
        }
      }

      if (fiveHourPct !== null && weeklyPct !== null) {
        effectivePct = Math.min(fiveHourPct, weeklyPct);
      } else if (fiveHourPct !== null) {
        effectivePct = fiveHourPct;
      } else if (weeklyPct !== null) {
        effectivePct = weeklyPct;
      } else if (effectivePct === null) {
        // fiveHourPct === null && weeklyPct === null：单值兜底仅在 >0 时采信，残余 0 一律按未同步噪声丢弃
        const rawEff = rawQ.effectiveRemainingPct ?? rawQ.remainingPct;
        if (rawQExplicitSynced && isFinitePct(rawEff) && Number(rawEff) > 0) {
          effectivePct = Math.max(0, Math.min(100, Math.round(Number(rawEff))));
        } else if (voiceQTrustedPct) {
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

    const hasExplicitSyncedSource = Boolean(
      (rawQExplicitSynced && isDefaultGroupSelected) ||
      (voiceQExplicitSynced && isDefaultGroupSelected) ||
      (selPool && selPool.synced) ||
      (isDefaultGroupSelected && voiceQTrustedPct)
    );
    const synced = Boolean(
      fiveHourPct !== null ||
      weeklyPct !== null ||
      (hasExplicitSyncedSource && effectivePct !== null && effectivePct > 0)
    );
    if (!synced) {
      fiveHourPct = null;
      weeklyPct = null;
      effectivePct = null;
    }

    const nowMs = Date.now();
    const fhResetMs = Number(selPool?.fiveHourResetAtMs || (isDefaultGroupSelected ? (rawQ.fiveHour?.resetAtMs ?? rawQ.fiveHourResetAtMs ?? voiceQ?.fiveHourResetAtMs) : 0)) || 0;
    const wkResetMs = Number(selPool?.weeklyResetAtMs || (isDefaultGroupSelected ? (rawQ.weekly?.resetAtMs ?? rawQ.weeklyResetAtMs ?? voiceQ?.weeklyResetAtMs) : 0)) || 0;
    const anyResetMs = Number(selPool?.resetAtMs || (isDefaultGroupSelected ? (rawQ.resetAtMs ?? voiceQ?.quotaResetAtMs) : 0)) || 0;

    const fhEtaRaw = selPool?.fiveHourEtaMs ?? (isDefaultGroupSelected ? (rawQ.fiveHour?.etaMs ?? rawQ.fiveHourEtaMs ?? rawQ.etaMs) : null);
    const wkEtaRaw = selPool?.weeklyEtaMs ?? (isDefaultGroupSelected ? (rawQ.weekly?.etaMs ?? rawQ.weeklyEtaMs) : null);

    const quotaState = !synced
      ? 'unsynced'
      : String(
          (effectivePct !== null && effectivePct <= 20)
            ? 'low'
            : ((rawQ.state && rawQ.state !== 'unsynced' ? rawQ.state : '') || (voiceQ?.quotaState && voiceQ.quotaState !== 'unsynced' ? voiceQ.quotaState : '') || 'ok')
        );

    const rawVel = raw.velocity && typeof raw.velocity === 'object' ? raw.velocity : {};
    const velSeries = Array.isArray(rawVel.series)
      ? rawVel.series.slice(-24).map((p) => ({
          ts: Number(p?.ts) || 0,
          label: String(p?.label || ''),
          tokens: Math.max(0, Number(p?.tokens) || 0),
          turns: Math.max(0, Number(p?.turns) || 0),
          tokPerMin: Math.max(0, Math.round(Number(p?.tokPerMin) || 0)),
        }))
      : [];
    const velocity = {
      bucketMinutes: Math.max(1, Number(rawVel.bucketMinutes) || 5),
      windowMinutes: Math.max(30, Number(rawVel.windowMinutes) || 120),
      currentTokPerMin: Math.max(0, Math.round(Number(rawVel.currentTokPerMin) || 0)),
      peakTokPerMin: Math.max(0, Math.round(Number(rawVel.peakTokPerMin) || 0)),
      avgTokPerMin: Math.max(0, Math.round(Number(rawVel.avgTokPerMin) || 0)),
      tokensLast1h: Math.max(0, Number(rawVel.tokensLast1h) || 0),
      tokensLast5h: Math.max(0, Number(rawVel.tokensLast5h) || 0),
      tokensLast24h: Math.max(0, Number(rawVel.tokensLast24h) || 0),
      tokensLast7d: Math.max(0, Number(rawVel.tokensLast7d) || 0),
      series: velSeries,
    };

    const buildFallbackForecast = (remPct, resetInMs, windowMs, etaMs, winTok, tok1h) => {
      if (remPct === null || remPct === undefined) return null;
      const usedPct = Math.max(0, Math.min(100, 100 - remPct));
      if (remPct <= 0) {
        return { remainingPct: 0, usedPct: 100, burnRatePctPerHour: null, etaToEmptyMs: 0, remainingWindowMs: resetInMs > 0 ? resetInMs : null, willExhaust: true, projectedTotalUsedPct: 100, projectedRemainingPct: 0, projectedOverPct: 0, basis: 'exhausted' };
      }
      if (usedPct <= 0) {
        return { remainingPct: remPct, usedPct: 0, burnRatePctPerHour: 0, etaToEmptyMs: null, remainingWindowMs: resetInMs > 0 ? resetInMs : null, willExhaust: false, projectedTotalUsedPct: 0, projectedRemainingPct: 100, projectedOverPct: 0, basis: 'idle' };
      }
      let rate = null;
      let basis = 'unknown';
      if (etaMs && etaMs > 0) {
        rate = remPct / (etaMs / 3_600_000);
        basis = 'samples';
      } else if (resetInMs > 0 && resetInMs < windowMs) {
        const elapsedMs = windowMs - resetInMs;
        if (elapsedMs >= (windowMs >= 86_400_000 ? 30 * 60_000 : 10 * 60_000)) {
          rate = usedPct / (elapsedMs / 3_600_000);
          basis = 'window-avg';
        }
      }
      if (rate === null && tok1h > 0 && winTok > 0) {
        rate = usedPct * Math.max(0.05, Math.min(1, tok1h / Math.max(tok1h, winTok)));
        basis = 'token-pace';
      }
      if (rate === null || !(rate > 0.01)) {
        return { remainingPct: remPct, usedPct, burnRatePctPerHour: null, etaToEmptyMs: null, remainingWindowMs: resetInMs > 0 ? resetInMs : null, willExhaust: false, projectedTotalUsedPct: Math.round(usedPct), projectedRemainingPct: Math.round(remPct), projectedOverPct: 0, basis: 'idle' };
      }
      const effEta = etaMs && etaMs > 0 ? etaMs : Math.round((remPct / rate) * 3_600_000);
      const evalMs = resetInMs > 0 ? resetInMs : (windowMs <= 6 * 3_600_000 ? Math.max(2 * 3_600_000, windowMs - 3_600_000) : windowMs * 0.5);
      const projUsed = Math.min(999, Math.round(usedPct + rate * (evalMs / 3_600_000)));
      const willExhaust = projUsed > 100 || (resetInMs > 0 && effEta < resetInMs);
      return {
        remainingPct: remPct,
        usedPct,
        burnRatePctPerHour: Number(rate.toFixed(2)),
        etaToEmptyMs: effEta <= 30 * 86_400_000 ? effEta : null,
        remainingWindowMs: resetInMs > 0 ? resetInMs : null,
        willExhaust,
        projectedTotalUsedPct: projUsed,
        projectedRemainingPct: willExhaust ? 0 : Math.max(0, 100 - projUsed),
        projectedOverPct: willExhaust ? Math.max(1, projUsed - 100) : 0,
        basis,
      };
    };

    const fhResetInMs = fhResetMs > nowMs ? (fhResetMs - nowMs) : (anyResetMs > nowMs && selPool?.bottleneck === '5h' ? anyResetMs - nowMs : 0);
    const wkResetInMs = wkResetMs > nowMs ? (wkResetMs - nowMs) : (anyResetMs > nowMs && selPool?.bottleneck === 'weekly' ? anyResetMs - nowMs : 0);
    const fhEtaFinal = fhEtaRaw !== null && fhEtaRaw !== undefined && Number.isFinite(Number(fhEtaRaw)) && Number(fhEtaRaw) > 0 ? Number(fhEtaRaw) : null;
    const wkEtaFinal = wkEtaRaw !== null && wkEtaRaw !== undefined && Number.isFinite(Number(wkEtaRaw)) && Number(wkEtaRaw) > 0 ? Number(wkEtaRaw) : null;
    const rawFhFc = selPool?.fiveHourForecast || (isDefaultGroupSelected && rawQ.fiveHourForecast && typeof rawQ.fiveHourForecast === 'object' ? rawQ.fiveHourForecast : null);
    const rawWkFc = selPool?.weeklyForecast || (isDefaultGroupSelected && rawQ.weeklyForecast && typeof rawQ.weeklyForecast === 'object' ? rawQ.weeklyForecast : null);

    const observedAtMs = Number(rawQ.observedAtMs || voiceQ?.observedAtMs || 0);
    const STALE_QUOTA_THRESHOLD_MS = 6 * 3_600_000;
    const resetPassed = Boolean(
      (anyResetMs > 0 && nowMs >= anyResetMs) ||
      (fhResetMs > 0 && nowMs >= fhResetMs) ||
      (wkResetMs > 0 && nowMs >= wkResetMs)
    );
    const quotaStale = Boolean(
      synced && (
        rawQ.stale === true ||
        (observedAtMs > 0 && nowMs - observedAtMs > STALE_QUOTA_THRESHOLD_MS) ||
        resetPassed
      )
    );

    const quota = {
      synced,
      stale: quotaStale,
      planTier,
      planLabel: getPlanLabel(planTier),
      aiCredits: Number.isFinite(aiCredits) ? aiCredits : null,
      activeGroup: resolvedActiveGroup,
      defaultActiveGroup,
      fiveHourRemainingPct: synced ? fiveHourPct : null,
      weeklyRemainingPct: synced ? weeklyPct : null,
      effectiveRemainingPct: synced ? effectivePct : null,
      fiveHourResetInMs: fhResetInMs,
      weeklyResetInMs: wkResetInMs,
      fiveHourEtaMs: fhEtaFinal,
      weeklyEtaMs: wkEtaFinal,
      fiveHourForecast: synced ? (rawFhFc || buildFallbackForecast(fiveHourPct, fhResetInMs, 5 * 3_600_000, fhEtaFinal, velocity.tokensLast5h, velocity.tokensLast1h)) : null,
      weeklyForecast: synced ? (rawWkFc || buildFallbackForecast(weeklyPct, wkResetInMs, 7 * 86_400_000, wkEtaFinal, velocity.tokensLast7d, velocity.tokensLast1h)) : null,
      state: quotaState,
      groups: groupsMap,
      observedAtMs,
    };

    // 3. 今日统计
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

    // 4. 5 角色光谱出勤统计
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

    // 5. 18 周星云矩阵（126 天）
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

    const rawMonth = raw.thisMonth && typeof raw.thisMonth === 'object' ? raw.thisMonth : {};
    const thisMonth = {
      month: String(rawMonth.month || ''),
      totalTokens: Math.max(0, Number(rawMonth.totalTokens ?? tTotal)),
      inputTokens: Math.max(0, Number(rawMonth.inputTokens ?? tInput)),
      outputTokens: Math.max(0, Number(rawMonth.outputTokens ?? tOutput)),
      cacheReadTokens: Math.max(0, Number(rawMonth.cacheReadTokens ?? tCacheRead)),
      cacheHitPct: Number.isFinite(Number(rawMonth.cacheHitPct)) ? Math.round(Number(rawMonth.cacheHitPct)) : today.cacheHitPct,
      turns: Math.max(0, Number(rawMonth.turns ?? today.turns)),
    };

    const isQuotaLow = Boolean(quota.synced && (quota.state === 'low' || (quota.effectiveRemainingPct !== null && quota.effectiveRemainingPct <= 20)));
    const isAlert = current.contextPct >= 85 || isQuotaLow;
    const out = {
      generatedAt: Number(raw.generatedAt) || Date.now(),
      current,
      quota,
      today,
      thisMonth,
      roles: roleList,
      mvpRole,
      heatmap18w,
      daily30d: Array.isArray(raw.daily30d) ? raw.daily30d : [],
      topSessions: Array.isArray(raw.topSessions) ? raw.topSessions : [],
      velocity,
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
      const holeCenter = (hole.left + hole.right) / 2;
      if (holeCenter > (left + right) / 2) {
        right = Math.min(right, Math.max(left + 260, Math.round(hole.left) - 10));
      } else {
        left = Math.max(left, Math.min(right - 260, Math.round(hole.right) + 10));
      }
    }
    return { left, right, top, bottom, width: Math.max(240, right - left), height: Math.max(180, bottom - top), vw, vh, hasHole: Boolean(hole) };
  }

  /* ==================== 样式表注入（全息光学双明暗底座） ==================== */
  function ensureStyle() {
    let st = document.getElementById(STYLE_ID);
    if (st) return st;
    st = document.createElement('style');
    st.id = STYLE_ID;
    // 叠加浮层滚动隔离与语义层级令牌兜底（确保宿主注入遵循 --gk-z-* 与 prefers-reduced-motion）
    const overlaySafetyCss = \`
#\${PANEL_ID} { z-index: var(--gk-z-popover, 2147483610); overscroll-behavior: contain; }
#\${ARCHIVE_DRAWER_ID} { z-index: var(--gk-z-drawer, 2147483600); overscroll-behavior: contain; }
#\${TOOLTIP_ID} { z-index: var(--gk-z-tooltip, 2147483620); }
@media (prefers-reduced-motion: reduce) { #\${PANEL_ID}, #\${PIN_ID} { animation: none !important; transition: none !important; } }
\`;
    st.textContent = HOLO_OPTICS_CSS + overlaySafetyCss;
    document.head?.appendChild(st);
    return st;
  }

  /* ==================== 原生指示器柔和接管、右上角星芒接管与无损还原 ==================== */
  function restoreNativeIndicator() {
    document.querySelectorAll('[data-gk-td-native-hidden="1"]').forEach((el) => {
      el.removeAttribute('data-gk-td-native-hidden');
    });
    document.querySelectorAll('[data-gk-td-pos-patched="1"]').forEach((el) => {
      el.style.position = '';
      el.removeAttribute('data-gk-td-pos-patched');
    });
    document.querySelectorAll('[data-gk-td-overflow-patched="1"]').forEach((el) => {
      el.style.overflow = '';
      el.removeAttribute('data-gk-td-overflow-patched');
    });
    try {
      document.documentElement?.removeAttribute?.('data-gk-td-corner-star');
    } catch {}
    capturedNativeIndicator = null;
  }

  function findComposerCard() {
    const isVisibleCard = (el) => {
      if (!el || !el.isConnected) return false;
      try {
        const r = el.getBoundingClientRect?.();
        return Boolean(r && r.width > 0);
      } catch {
        return false;
      }
    };
    const byId = document.getElementById('antigravity.agentSidePanelInputBox');
    let firstConnected = null;
    if (byId && byId.isConnected) {
      if (byId.classList?.contains?.('surface-composer-card')) {
        if (isVisibleCard(byId)) return byId;
        firstConnected = firstConnected || byId;
      }
      const directList = byId.querySelectorAll?.('.surface-composer-card') || [];
      for (let i = 0; i < directList.length; i += 1) {
        const el = directList[i];
        if (!el || !el.isConnected) continue;
        if (isVisibleCard(el)) return el;
        firstConnected = firstConnected || el;
      }
      const ancestor = byId.closest?.('.surface-composer-card');
      if (ancestor && ancestor.isConnected) {
        if (isVisibleCard(ancestor)) return ancestor;
        firstConnected = firstConnected || ancestor;
      }
    }
    const cards = document.querySelectorAll?.('.surface-composer-card') || [];
    for (let i = 0; i < cards.length; i += 1) {
      const el = cards[i];
      if (!el || !el.isConnected) continue;
      if (isVisibleCard(el)) return el;
      firstConnected = firstConnected || el;
    }
    return firstConnected;
  }

  function findComposerContainer() {
    const card = findComposerCard();
    if (card) return card;
    const byId = document.getElementById('antigravity.agentSidePanelInputBox');
    if (byId && byId.isConnected) {
      return byId.closest('.surface-composer, form') || byId;
    }
    const fallbackCard = document.querySelector('.surface-composer');
    if (fallbackCard && fallbackCard.isConnected) return fallbackCard;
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
      if (/(?:context\s*(?:and|&)?\s*quota|quota\s*indicator|context\s*indicator|context\s*window|上下文.*配额|上下文指示器|配额指示器|用量指示器|记忆容量)/i.test(label)) {
        return el;
      }
    }
    return null;
  }

  /* ==================== 推理条同款悬停展开 / 过桥宽限 / 点击锁定防死锁节拍 ==================== */
  function cancelHoverOpen() {
    if (hoverOpenTimer) {
      clearTimeout(hoverOpenTimer);
      hoverOpenTimer = 0;
    }
  }

  function cancelHoverClose() {
    if (hoverCloseTimer) {
      clearTimeout(hoverCloseTimer);
      hoverCloseTimer = 0;
    }
  }

  function scheduleHoverOpen() {
    cancelHoverClose();
    const r = resolveRenderer();
    if (panelOpen || r === 'native' || r === 'archive-console') return;
    cancelHoverOpen();
    hoverOpenTimer = setTimeout(() => {
      hoverOpenTimer = 0;
      const curR = resolveRenderer();
      if (!stopped && !panelOpen && curR !== 'native' && curR !== 'archive-console') {
        openMainPanel(false);
      }
    }, 110);
  }

  function scheduleHoverClose(delayMs = 320) {
    cancelHoverOpen();
    if (!panelOpen || panelPinned) return;
    cancelHoverClose();
    hoverCloseTimer = setTimeout(() => {
      hoverCloseTimer = 0;
      if (!stopped && panelOpen && !panelPinned && !prismDragging) {
        closeMainPanel();
      }
    }, delayMs);
  }

  function isPointInBeamCorridor(px, py) {
    if (!lastBeamGeom) return false;
    const { sx, sy, ax, ay, bx, by } = lastBeamGeom;
    const pad = 18;
    const minX = Math.min(sx, ax, bx) - pad;
    const maxX = Math.max(sx, ax, bx) + pad;
    const minY = Math.min(sy, ay, by) - pad;
    const maxY = Math.max(sy, ay, by) + pad;
    if (px < minX || px > maxX || py < minY || py > maxY) return false;

    const sign = (x1, y1, x2, y2, x3, y3) => (x1 - x3) * (y2 - y3) - (x2 - x3) * (y1 - y3);
    const edgeTol = (x1, y1, x2, y2) => Math.max(1, Math.hypot(x2 - x1, y2 - y1)) * 18;
    const d1 = sign(px, py, sx, sy, ax, ay);
    const d2 = sign(px, py, ax, ay, bx, by);
    const d3 = sign(px, py, bx, by, sx, sy);
    const t1 = edgeTol(sx, sy, ax, ay);
    const t2 = edgeTol(ax, ay, bx, by);
    const t3 = edgeTol(bx, by, sx, sy);
    const hasNeg = (d1 < -t1) || (d2 < -t2) || (d3 < -t3);
    const hasPos = (d1 > t1) || (d2 > t2) || (d3 > t3);
    return !(hasNeg && hasPos);
  }

  function handleTriggerWheel(ev) {
    const curR = resolveRenderer();
    if (curR === 'native' || curR === 'archive-console') return;
    const delta = Math.abs(ev.deltaY) >= Math.abs(ev.deltaX) ? ev.deltaY : ev.deltaX;
    if (Math.abs(delta) < 4) return;
    ev.preventDefault();
    ev.stopPropagation();
    const now = Date.now();
    if (now < triggerWheelCooldownUntil) return;
    triggerWheelCooldownUntil = now + 220;
    const curIdx = Math.max(0, HOLO_CYCLE_IDS.indexOf(curR));
    const nextIdx = (curIdx + (delta > 0 ? 1 : -1) + HOLO_CYCLE_IDS.length) % HOLO_CYCLE_IDS.length;
    activateTelemetryPack(HOLO_CYCLE_IDS[nextIdx]);
  }

  function ensureBeamCanvas() {
    let beam = document.getElementById(BEAM_CANVAS_ID);
    if (!beam) {
      beam = document.createElement('canvas');
      beam.id = BEAM_CANVAS_ID;
      beam.setAttribute('data-gk-td-injected', '1');
      beam.setAttribute('data-gemineko-own', '1');
      beam.setAttribute('aria-hidden', 'true');
      document.body?.appendChild(beam);
    }
    return beam;
  }

  function ensureTriggerMounted() {
    const renderer = resolveRenderer();
    if (renderer === 'native') {
      teardownAllInjectedUi();
      return;
    }
    // 清理上一代遗留节点
    for (const oldId of LEGACY_IDS) {
      const oldEl = document.getElementById(oldId);
      if (oldEl) oldEl.remove();
    }
    ensureStyle();
    const composerCard = findComposerCard();
    const composer = composerCard || findComposerContainer();
    if (!composer) {
      try { document.documentElement?.removeAttribute?.('data-gk-td-corner-star'); } catch {}
      return;
    }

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
      trigger.addEventListener('mouseenter', () => {
        scheduleHoverOpen();
      });
      trigger.addEventListener('mouseleave', () => {
        cancelHoverOpen();
        if (panelOpen && !panelPinned) {
          scheduleHoverClose(320);
        }
      });
      trigger.addEventListener('wheel', handleTriggerWheel, { passive: false });
      trigger.addEventListener('click', (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        cancelHoverOpen();
        cancelHoverClose();
        const curR = resolveRenderer();
        if (curR === 'archive-console') {
          void openSidecarTelemetryArchive();
          return;
        }
        // 防死锁点击闭环：未开->常驻开；悬停预览态->立即转为常驻锁定绝不反关；已常驻再点->关闭
        if (!panelOpen) {
          openMainPanel(true);
        } else if (!panelPinned) {
          panelPinned = true;
          renderTriggerContent();
          renderMainPanel();
        } else {
          closeMainPanel();
        }
      });
      trigger.addEventListener('contextmenu', (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        cancelHoverOpen();
        cancelHoverClose();
        if (panelOpen && panelPinned) {
          closeMainPanel();
        } else {
          openMainPanel(true);
        }
      });
    }

    if (composerCard && composerCard.isConnected) {
      try {
        const cs = window.getComputedStyle?.(composerCard);
        if (cs && cs.position === 'static') {
          composerCard.style.position = 'relative';
          composerCard.setAttribute('data-gk-td-pos-patched', '1');
        }
      } catch {}
      if (trigger.parentElement !== composerCard) {
        try { composerCard.appendChild(trigger); } catch {}
      }
      trigger.setAttribute('data-gk-td-mount', 'corner-star');
      try { document.documentElement?.setAttribute?.('data-gk-td-corner-star', '1'); } catch {}
    } else {
      try { document.documentElement?.removeAttribute?.('data-gk-td-corner-star'); } catch {}
      trigger.setAttribute('data-gk-td-mount', 'fallback');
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
    }

    syncRibbonTier(trigger, composerCard);
    renderTriggerContent(trigger);
  }

  function resolveRibbonTier(availWidth) {
    const w = Number(availWidth);
    if (!Number.isFinite(w) || w <= 0) return 'full';
    if (w < 320) return 'minimal';
    if (w < 460) return 'compact';
    if (w < 650) return 'narrow';
    if (w < 730) return 'tight';
    return 'full';
  }

  function syncRibbonTier(triggerEl, hostCardEl = null) {
    const trigger = triggerEl || document.getElementById(TRIGGER_ID);
    if (!trigger) return;
    const isCorner = trigger.getAttribute('data-gk-td-mount') === 'corner-star';
    const hostCard = hostCardEl || (isCorner ? trigger.parentElement : null) || findComposerCard();
    let availW = Number(window?.innerWidth) || 1280;
    if (isCorner && hostCard && hostCard.isConnected) {
      let cw = 0;
      try { cw = Number(hostCard.getBoundingClientRect?.()?.width) || 0; } catch {}
      if (!(cw > 0)) cw = Number(hostCard.clientWidth) || 0;
      if (cw > 0) availW = Math.min(availW, cw);
      if (typeof ResizeObserver === 'function' && ribbonObservedEl !== hostCard) {
        if (ribbonResizeObserver) { try { ribbonResizeObserver.disconnect(); } catch {} }
        ribbonObservedEl = hostCard;
        try {
          ribbonResizeObserver = new ResizeObserver(() => {
            if (stopped) return;
            const curTrig = document.getElementById(TRIGGER_ID);
            if (curTrig) syncRibbonTier(curTrig, hostCard);
          });
          ribbonResizeObserver.observe(hostCard);
        } catch {
          ribbonResizeObserver = null;
          ribbonObservedEl = null;
        }
      }
    }
    const nextTier = resolveRibbonTier(availW);
    if (trigger.getAttribute('data-gk-td-ribbon-tier') !== nextTier) {
      trigger.setAttribute('data-gk-td-ribbon-tier', nextTier);
    }
  }

  function formatRibbonTokPerSecValue(rawVal) {
    const v = Number(rawVal);
    if (!Number.isFinite(v) || v <= 0) return '--';
    if (v >= 1_000_000) return (v / 1_000_000).toFixed(1).replace(/\.0$/, '') + 'M';
    if (v >= 1_000) return (v / 1_000).toFixed(1).replace(/\.0$/, '') + 'K';
    if (v >= 10) return String(Math.round(v));
    return v.toFixed(1).replace(/\.0$/, '');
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
    trigger.setAttribute('data-gk-td-role', String(m.current.role || 'neon'));
    trigger.classList.toggle('is-alert', Boolean(m.isAlert));
    trigger.classList.toggle('is-streaming', Boolean(m.current.streaming));
    trigger.classList.toggle('is-open', Boolean(panelOpen));
    trigger.classList.toggle('is-pinned', Boolean(panelOpen && panelPinned));
    syncRibbonTier(trigger);

    const svgHtml = buildHoloTriggerSvg(renderer, m, scheme);

    // 1. 实时速率：⚡ <数值|--> tok/s（短脉冲虚高自动平滑回稳态速率）
    const sp = m.current.speed || {};
    const liveSpeed = resolveRibbonLiveSpeed(sp);
    const speedValText = formatRibbonTokPerSecValue(liveSpeed);
    const speedIdleCls = liveSpeed > 0 ? '' : ' is-idle';
    const speedDisplay = speedValText + ' tok/s';
    const speedSegTip = liveSpeed > 0
      ? ('实时输出速度（Tokens/秒）：' + speedDisplay)
      : '实时输出速度（Tokens/秒）：暂无活动输出';

    // 2. 本会话用量与缓存命中率：用量 <total> · 缓存 <cache%>
    const splitCombined = Number(m.current.agentSplit?.combinedTotalTokens);
    const sessTotalTok = Number.isFinite(splitCombined) && splitCombined > 0
      ? splitCombined
      : (Number(m.current.sessionTotalTokens) > 0 ? Number(m.current.sessionTotalTokens) : Number(m.current.usedTokens || 0));
    const sessTokText = formatCompactTokens(sessTotalTok);
    const sessCachePct = Math.max(0, Math.min(100, Math.round(Number(m.current.cacheHitPct) || 0)));
    const tokCacheDisplay = '用量 ' + sessTokText + ' · 缓存 ' + sessCachePct + '%';
    const tokSegTip = '当前会话总 Token 用量与缓存命中率：用量 ' + sessTokText + ' · 缓存 ' + sessCachePct + '%';

    // 3. 剩余额度：额度 <pct>%（未同步时显示 额度 --，严禁使用晦涩 Q 缩写或假报 0%）
    const q = m.quota || {};
    const qSynced = Boolean(q.synced && q.effectiveRemainingPct !== null);
    const quotaValText = qSynced ? (q.effectiveRemainingPct + '%') : '--';
    const isQuotaWarn = Boolean(qSynced && (q.state === 'low' || q.effectiveRemainingPct <= 20));
    const quotaCls = 'gk-td-seg gk-td-seg-quota' + (isQuotaWarn ? ' is-warn' : '') + (qSynced ? '' : ' is-unsynced');
    const qDetails = [];
    if (qSynced && q.fiveHourRemainingPct !== null && q.fiveHourRemainingPct !== undefined) {
      qDetails.push('5h ' + q.fiveHourRemainingPct + '%');
    }
    if (qSynced && q.weeklyRemainingPct !== null && q.weeklyRemainingPct !== undefined) {
      qDetails.push('周 ' + q.weeklyRemainingPct + '%');
    }
    const quotaSegTip = qSynced
      ? ('当前剩余额度：' + q.effectiveRemainingPct + '%' + (qDetails.length ? '（' + qDetails.join(' / ') + '）' : '') + (q.stale ? ' · 快照已过期建议刷新' : ''))
      : '当前剩余额度待同步（5h / 周额度）';

    // 4. 上下文占用：上下文 <ctx%>（>=85% 高亮预警色；archive-console 模式保留档案标识）
    const ctxPct = Math.max(0, Math.min(100, Number(m.current.contextPct) || 0));
    const isArchive = renderer === 'archive-console';
    const isCtxWarn = !isArchive && ctxPct >= 85;
    const ctxCls = 'gk-td-seg gk-td-seg-ctx gk-td-trig-num' + (isCtxWarn ? ' is-warn' : '');
    const ctxInnerHtml = isArchive
      ? '<span class="gk-td-trig-val gk-td-val-ctx">' + (zh ? '档案' : 'Arc') + '</span>'
      : '<span class="gk-td-trig-lbl">上下文</span> <span class="gk-td-trig-val gk-td-val-ctx">' + ctxPct + '%</span>';
    const ctxUsedCompact = formatCompactTokens(m.current.usedTokens || 0);
    const ctxLimitCompact = formatCompactTokens(m.current.contextLimit || 0);
    const ctxSegTip = isArchive
      ? '星穹档案馆：点击直达历史趋势与会话台账'
      : ('当前上下文窗口占用：' + ctxPct + '%' + (Number(m.current.contextLimit) > 0 ? '（' + ctxUsedCompact + ' / ' + ctxLimitCompact + '）' : ''));

    const offlineDot = isOffline ? '<span class="gk-td-offline-dot" title="Sidecar 离线 · 低功耗缓存光束"></span>' : '';
    const activePrefs = normalizeRibbonSegmentPrefs(ribbonPrefs);
    const segmentEntries = [
      {
        key: 'speed',
        sepCls: 'gk-td-sep-speed',
        html: \`<span class="gk-td-seg gk-td-seg-speed\${speedIdleCls}" data-td-seg="speed" title="\${escapeHtml(speedSegTip)}"><span class="gk-td-seg-ico" aria-hidden="true">⚡</span> <span class="gk-td-trig-val gk-td-val-speed">\${speedValText}</span> <span class="gk-td-trig-lbl gk-td-trig-unit">tok/s</span></span>\`,
      },
      {
        key: 'tokens',
        sepCls: 'gk-td-sep-tok',
        html: \`<span class="gk-td-seg gk-td-seg-tok" data-td-seg="tokens" title="\${escapeHtml(tokSegTip)}"><span class="gk-td-trig-lbl">用量</span> <span class="gk-td-trig-val gk-td-val-tok">\${sessTokText}</span> <span class="gk-td-trig-dot" aria-hidden="true">·</span> <span class="gk-td-trig-lbl">缓存</span> <span class="gk-td-trig-val gk-td-val-cache">\${sessCachePct}%</span></span>\`,
      },
      {
        key: 'quota',
        sepCls: 'gk-td-sep-quota',
        html: \`<span class="\${quotaCls}" data-td-seg="quota" title="\${escapeHtml(quotaSegTip)}"><span class="gk-td-trig-lbl">额度</span> <span class="gk-td-trig-val gk-td-val-quota">\${quotaValText}</span></span>\`,
      },
      {
        key: 'context',
        sepCls: 'gk-td-sep-ctx',
        html: \`<span class="\${ctxCls}" data-td-seg="context" title="\${escapeHtml(ctxSegTip)}">\${ctxInnerHtml}</span>\`,
      },
    ].filter((seg) => activePrefs[seg.key]);

    const segsJoinedHtml = segmentEntries.map((seg, idx) => (
      idx > 0
        ? (\`<span class="gk-td-sep \${segmentEntries[idx - 1].sepCls}" aria-hidden="true"></span>\` + seg.html)
        : seg.html
    )).join('');

    trigger.setAttribute('data-gk-td-visible-segs', segmentEntries.map((s) => s.key).join(','));
    const html = \`<span class="gk-td-trig-ribbon">\${offlineDot}<span class="gk-td-trig-segs">\${segsJoinedHtml}</span><span class="gk-td-trig-emitter"><span class="gk-td-trig-beam" aria-hidden="true"></span>\${svgHtml}</span></span>\`;

    if (trigger.dataset.sig !== html) {
      trigger.innerHTML = html;
      trigger.dataset.sig = html;
    }

    const qTip = qSynced
      ? ('额度 ' + q.effectiveRemainingPct + '%' + (qDetails.length ? '（' + qDetails.join(' / ') + '）' : ''))
      : '官方额度待同步';
    const spTip = liveSpeed > 0 ? (' · 速度 ' + speedDisplay) : '';
    const stateTip = panelOpen && panelPinned ? '（已常驻 · 再点关闭）' : '（悬停预览 · 点击常驻 · 滚轮切范式）';
    trigger.title = 'Gemineko 全息数据观测台' + spTip + ' · ' + tokCacheDisplay + ' · ' + qTip + ' · 上下文 ' + ctxPct + '%' + stateTip + (isOffline ? ' · 离线缓存' : '');
  }

  /* ==================== 全息主舞台（holo-cone / holo-prism / holo-nebula） ==================== */
  function applyPrismTransform(angleDeg, activeIdx) {
    const panel = document.getElementById(PANEL_ID);
    if (!panel) return;
    const carousel = panel.querySelector('.gk-hp-carousel');
    if (carousel) {
      carousel.style.setProperty('--prism-rot', angleDeg.toFixed(2) + 'deg');
    }
    const stage = panel.querySelector('.gk-hp-stage');
    if (stage) stage.setAttribute('data-prism-active', String(activeIdx));
    panel.querySelectorAll('.gk-hp-facet').forEach((f) => {
      const idx = Number(f.getAttribute('data-facet-idx'));
      f.classList.toggle('is-front', idx === activeIdx);
      f.classList.toggle('is-back', ((idx - activeIdx + 4) % 4) === 2);
    });
    panel.querySelectorAll('.gk-hp-dot').forEach((d) => {
      const idx = Number(d.getAttribute('data-td-prism-facet'));
      d.classList.toggle('is-active', idx === activeIdx);
    });
  }

  function rotatePrismToFacet(targetIdx) {
    const normTarget = ((Number(targetIdx) || 0) % 4 + 4) % 4;
    const curNorm = (((-Math.round(prismAngleDeg / 90)) % 4) + 4) % 4;
    let delta = normTarget - curNorm;
    if (delta > 2) delta -= 4;
    if (delta < -2) delta += 4;
    prismAngleDeg = Math.round(prismAngleDeg / 90) * 90 - delta * 90;
    prismFacet = normTarget;
    applyPrismTransform(prismAngleDeg, prismFacet);
  }

  function stepPrismFacet(dir) {
    prismAngleDeg = Math.round(prismAngleDeg / 90) * 90 + (dir > 0 ? -90 : 90);
    prismFacet = (((-Math.round(prismAngleDeg / 90)) % 4) + 4) % 4;
    applyPrismTransform(prismAngleDeg, prismFacet);
  }

  function updateNebulaTether(nodeEl) {
    const panel = document.getElementById(PANEL_ID);
    if (!panel || resolveRenderer() !== 'holo-nebula') return;
    const stage = panel.querySelector('.gk-hn-stage');
    const line = panel.querySelector('.gk-hn-tether-line');
    const ring = panel.querySelector('.gk-hn-tether-ring');
    const reticle = panel.querySelector('[data-hn-reticle="1"]');
    if (!stage || !line || !ring || !reticle) return;

    stage.querySelectorAll('.gk-hn-node.is-locked').forEach((n) => n.classList.remove('is-locked'));
    if (!nodeEl || !nodeEl.isConnected) {
      activeNebulaNode = null;
      line.classList.remove('is-live');
      ring.classList.remove('is-live');
      return;
    }
    activeNebulaNode = nodeEl;

    const sRect = stage.getBoundingClientRect();
    const nRect = nodeEl.getBoundingClientRect();
    const rRect = reticle.getBoundingClientRect();
    const x1 = (nRect.left + nRect.width / 2 - sRect.left).toFixed(1);
    const y1 = (nRect.top + nRect.height / 2 - sRect.top).toFixed(1);
    const x2 = (rRect.left + rRect.width / 2 - sRect.left).toFixed(1);
    const y2 = (rRect.bottom - sRect.top).toFixed(1);

    line.setAttribute('x1', x1);
    line.setAttribute('y1', y1);
    line.setAttribute('x2', x2);
    line.setAttribute('y2', y2);
    ring.setAttribute('cx', x1);
    ring.setAttribute('cy', y1);
    line.classList.add('is-live');
    ring.classList.add('is-live');
    nodeEl.classList.add('is-locked');

    const date = nodeEl.getAttribute('data-td-star-date') || '';
    const tok = Number(nodeEl.getAttribute('data-td-star-tok') || 0);
    const turns = Number(nodeEl.getAttribute('data-td-star-turns') || 0);
    const cache = Number(nodeEl.getAttribute('data-td-star-cache') || 0);
    reticle.textContent = date + ' · ' + formatCompactTokens(tok) + ' tok · ' + turns + ' 轮 · 缓存 ' + cache + '%';
  }

  function flushParallaxFrame() {
    parallaxRaf = 0;
    const panel = document.getElementById(PANEL_ID);
    if (!panel || !panelOpen) return;
    const reduced = isReducedMotion();
    const rx = reduced ? 0 : targetParallax.rx;
    const ry = reduced ? 0 : targetParallax.ry;
    const px = reduced ? 0 : targetParallax.px;
    const py = reduced ? 0 : targetParallax.py;
    panel.style.setProperty('--holo-rx', rx.toFixed(2) + 'deg');
    panel.style.setProperty('--holo-ry', ry.toFixed(2) + 'deg');
    panel.style.setProperty('--holo-px', px.toFixed(3));
    panel.style.setProperty('--holo-py', py.toFixed(3));
    const layers = panel.querySelector('.gk-hc-layers');
    if (layers) {
      layers.style.setProperty('--holo-rx', rx.toFixed(2) + 'deg');
      layers.style.setProperty('--holo-ry', ry.toFixed(2) + 'deg');
    }
  }

  function ensureMainPanel() {
    let panel = document.getElementById(PANEL_ID);
    if (panel) return panel;
    panel = document.createElement('div');
    panel.id = PANEL_ID;
    panel.setAttribute('data-gk-td-injected', '1');
    panel.setAttribute('data-gemineko-own', '1');

    panel.addEventListener('mouseenter', () => {
      cancelHoverClose();
    });
    panel.addEventListener('mouseleave', () => {
      if (panelOpen && !panelPinned && !prismDragging) {
        scheduleHoverClose(320);
      }
    });

    panel.addEventListener('click', (ev) => {
      const btn = ev.target?.closest?.('button');
      if (btn) {
        ev.preventDefault();
        ev.stopPropagation();
        const sw = btn.getAttribute('data-td-switch');
        if (sw) {
          if (sw !== 'native' && sw !== 'archive-console') panelPinned = true;
          activateTelemetryPack(sw);
          return;
        }
        if (btn.getAttribute('data-td-close') === '1') { closeMainPanel(); return; }
        if (btn.getAttribute('data-td-lock-toggle') === '1') {
          panelPinned = !panelPinned;
          cancelHoverClose();
          renderTriggerContent();
          renderMainPanel();
          return;
        }
        if (btn.getAttribute('data-td-refresh') === '1') { void fetchOverview(true); return; }
        if (btn.getAttribute('data-td-sync-quota') === '1') {
          panelPinned = true;
          cancelHoverClose();
          renderTriggerContent();
          void triggerNativeQuotaSync();
          return;
        }
        if (btn.getAttribute('data-td-open-archive') === '1') {
          closeMainPanel();
          void openSidecarTelemetryArchive();
          return;
        }
        if (btn.getAttribute('data-td-open-inspector') === '1') {
          panelPinned = true;
          cancelHoverClose();
          void openContextInspectorModal(false);
          return;
        }
        if (btn.getAttribute('data-td-pure-optics') === '1') {
          panelPinned = true;
          cancelHoverClose();
          pureOptics = !pureOptics;
          try { localStorage.setItem(PURE_OPTICS_KEY, pureOptics ? '1' : '0'); } catch {}
          renderTriggerContent();
          renderMainPanel();
          positionMainPanel(panel, true);
          return;
        }
        if (btn.getAttribute('data-td-pin-toggle') === '1') {
          pinOpen = !pinOpen;
          try { localStorage.setItem(PIN_OPEN_KEY, pinOpen ? '1' : '0'); } catch {}
          if (pinOpen) {
            closeMainPanel();
            renderPinBeacon();
          } else {
            renderPinBeacon();
            renderMainPanel();
          }
          return;
        }
        const facetBtn = btn.getAttribute('data-td-prism-facet');
        if (facetBtn !== null) {
          panelPinned = true;
          rotatePrismToFacet(Number(facetBtn));
          renderTriggerContent();
          renderMainPanel();
          return;
        }
        const grp = btn.getAttribute('data-td-qgroup');
        if (grp) {
          switchQuotaGroup(grp, { pin: true });
          return;
        }
        const actRange = btn.getAttribute('data-td-act-range');
        if (actRange) {
          switchActivityRange(actRange);
          return;
        }
        const nextVelUnit = btn.getAttribute('data-td-vel-unit');
        if (nextVelUnit) {
          panelPinned = true;
          cancelHoverClose();
          switchVelocityUnit(nextVelUnit, { forceSync: true });
          return;
        }
        if (btn.getAttribute('data-td-cache-mode-toggle') === '1') {
          panelPinned = true;
          cancelHoverClose();
          cacheHitMode = cacheHitMode === 'latest' ? 'avg' : 'latest';
          try { localStorage.setItem(CACHE_MODE_KEY, cacheHitMode); } catch {}
          renderMainPanel();
          return;
        }
        if (btn.getAttribute('data-td-ribbon-gear') === '1') {
          panelPinned = true;
          cancelHoverClose();
          ribbonGearOpen = !ribbonGearOpen;
          renderMainPanel();
          return;
        }
        const segToggleKey = btn.getAttribute('data-td-ribbon-seg-toggle');
        if (segToggleKey) {
          panelPinned = true;
          cancelHoverClose();
          ribbonPrefs = toggleRibbonSegmentPref(ribbonPrefs, segToggleKey);
          try { localStorage.setItem(RIBBON_PREFS_KEY, JSON.stringify(ribbonPrefs)); } catch {}
          renderTriggerContent();
          renderMainPanel();
          return;
        }
        if (btn.getAttribute('data-td-png-download') === '1') {
          void exportBattleReportPng(ev.shiftKey ? 'copy' : 'download', btn);
          return;
        }
        if (btn.getAttribute('data-td-png-copy') === '1') {
          void exportBattleReportPng('copy', btn);
          return;
        }
        if (ribbonGearOpen) {
          ribbonGearOpen = false;
          renderMainPanel();
        }
        return;
      }

      if (ribbonGearOpen && !ev.target?.closest?.('[data-td-ribbon-popover="1"]')) {
        ribbonGearOpen = false;
        renderMainPanel();
      }

      // 棱锥模式：点击侧方可见切面时旋转至正面
      if (resolveRenderer() === 'holo-prism' && !prismDragMoved) {
        const sideFacet = ev.target?.closest?.('.gk-hp-facet:not(.is-front)');
        if (sideFacet) {
          ev.preventDefault();
          ev.stopPropagation();
          panelPinned = true;
          rotatePrismToFacet(Number(sideFacet.getAttribute('data-facet-idx') || 0));
          renderTriggerContent();
        }
      }
    });

    // 光锥曲面 3D 视差倾斜（±4.5deg 平滑微倾 + 4 层景深错位）& 星云激光牵引
    panel.addEventListener('pointermove', (ev) => {
      onStarMove(ev);
      const r = resolveRenderer();
      if (r === 'holo-cone' && panelOpen && !isReducedMotion()) {
        // 指针停留在交互按钮/切换标签上时冻结 3D 倾角，避免按钮表面微动造成指针抖动或漏点
        if (ev.target?.closest?.('button, a, [data-td-open-archive], [data-td-open-inspector], [data-td-act-range], [data-td-qgroup], [data-td-vel-unit]')) return;
        const rect = (lastPositionedGeom && lastPositionedGeom.pw > 40 && lastPositionedGeom.ph > 40)
          ? { left: lastPositionedGeom.left, top: lastPositionedGeom.top, width: lastPositionedGeom.pw, height: lastPositionedGeom.ph }
          : panel.getBoundingClientRect();
        if (rect.width > 40 && rect.height > 40) {
          const nx = Math.max(-1, Math.min(1, ((ev.clientX - rect.left) / rect.width) * 2 - 1));
          const ny = Math.max(-1, Math.min(1, ((ev.clientY - rect.top) / rect.height) * 2 - 1));
          targetParallax = { rx: -ny * 3.6, ry: nx * 4.5, px: nx, py: ny };
          if (!parallaxRaf) parallaxRaf = requestAnimationFrame(flushParallaxFrame);
        }
      }
    });

    panel.addEventListener('pointerleave', () => {
      if (resolveRenderer() === 'holo-cone') {
        targetParallax = { rx: 0, ry: 0, px: 0, py: 0 };
        if (!parallaxRaf) parallaxRaf = requestAnimationFrame(flushParallaxFrame);
      }
      if (resolveRenderer() === 'holo-nebula') {
        updateNebulaTether(null);
      }
    });

    // 棱锥拖拽旋转（带物理惯性吸附）
    panel.addEventListener('pointerdown', (ev) => {
      if (resolveRenderer() !== 'holo-prism' || ev.button !== 0) return;
      if (ev.target?.closest?.('button, a, input, [data-td-star-date]')) return;
      const stage = ev.target?.closest?.('.gk-hp-stage');
      if (!stage) return;
      prismDragging = true;
      prismDragMoved = false;
      prismDragStartX = ev.clientX;
      prismDragBaseAngle = prismAngleDeg;
      prismDragLastX = ev.clientX;
      prismDragLastT = performance.now();
      prismVelocity = 0;
      stage.classList.add('is-dragging');
      try { stage.setPointerCapture?.(ev.pointerId); } catch {}
    });

    panel.addEventListener('pointermove', (ev) => {
      if (!prismDragging) return;
      const dx = ev.clientX - prismDragStartX;
      if (Math.abs(dx) > 5) prismDragMoved = true;
      const now = performance.now();
      const dt = Math.max(1, now - prismDragLastT);
      prismVelocity = ((ev.clientX - prismDragLastX) * 0.44) / dt;
      prismDragLastX = ev.clientX;
      prismDragLastT = now;
      prismAngleDeg = prismDragBaseAngle + dx * 0.44;
      const nearIdx = (((-Math.round(prismAngleDeg / 90)) % 4) + 4) % 4;
      applyPrismTransform(prismAngleDeg, nearIdx);
    });

    const endPrismDrag = () => {
      if (!prismDragging) return;
      prismDragging = false;
      const stage = panel.querySelector('.gk-hp-stage');
      if (stage) stage.classList.remove('is-dragging');
      const projected = prismAngleDeg + Math.max(-60, Math.min(60, prismVelocity * 160));
      prismAngleDeg = Math.round(projected / 90) * 90;
      prismFacet = (((-Math.round(prismAngleDeg / 90)) % 4) + 4) % 4;
      applyPrismTransform(prismAngleDeg, prismFacet);
      if (prismDragResetTimer) clearTimeout(prismDragResetTimer);
      prismDragResetTimer = setTimeout(() => { prismDragResetTimer = 0; prismDragMoved = false; }, 30);
    };
    panel.addEventListener('pointerup', endPrismDrag);
    panel.addEventListener('pointercancel', endPrismDrag);

    // 棱锥滚轮切面旋转
    panel.addEventListener('wheel', (ev) => {
      if (resolveRenderer() !== 'holo-prism') return;
      if (!ev.target?.closest?.('.gk-hp-stage')) return;
      const delta = Math.abs(ev.deltaX) > Math.abs(ev.deltaY) ? ev.deltaX : ev.deltaY;
      if (Math.abs(delta) < 6) return;
      ev.preventDefault();
      const now = Date.now();
      if (now < prismWheelCooldownUntil) return;
      prismWheelCooldownUntil = now + 220;
      stepPrismFacet(delta > 0 ? 1 : -1);
    }, { passive: false });

    // 星云节点 / 折线点悬停（激光牵引 + 260ms Tooltip）& 配额分组 / 周月3月 鼠标放上去自动无缝切换
    panel.addEventListener('pointerover', (ev) => {
      const qTab = ev.target?.closest?.('[data-td-qgroup]');
      if (qTab) {
        switchQuotaGroup(qTab.getAttribute('data-td-qgroup'), { pin: false });
      }
      const rangeTab = ev.target?.closest?.('[data-td-act-range]');
      if (rangeTab) {
        switchActivityRange(rangeTab.getAttribute('data-td-act-range'));
      }
      const velTab = ev.target?.closest?.('[data-td-vel-unit]');
      if (velTab) {
        switchVelocityUnit(velTab.getAttribute('data-td-vel-unit'));
      }
      const node = ev.target?.closest?.('[data-td-star-date]');
      if (node && resolveRenderer() === 'holo-nebula') {
        updateNebulaTether(node);
      }
      onStarHover(ev);
    });
    panel.addEventListener('pointerout', (ev) => {
      const node = ev.target?.closest?.('[data-td-star-date]');
      if (node && resolveRenderer() === 'holo-nebula') {
        if (!ev.relatedTarget || !ev.relatedTarget.closest?.('[data-td-star-date]')) {
          updateNebulaTether(null);
        }
      }
      onStarLeave(ev);
    });

    document.body?.appendChild(panel);
    return panel;
  }

  function syncBeamOverlay(panel, left, top, pw, ph) {
    const trig = document.getElementById(TRIGGER_ID);
    const emitterEl = trig?.querySelector?.('.gk-td-trig-emitter') || trig;
    const emitterRect = emitterEl && emitterEl.isConnected ? emitterEl.getBoundingClientRect() : null;
    if (!panelOpen || !emitterRect || emitterRect.width <= 0) {
      lastBeamGeom = null;
      beamCanvasEngine.stop();
      const beamEl = document.getElementById(BEAM_CANVAS_ID);
      if (beamEl) beamEl.classList.remove('is-open', 'is-closing');
      return;
    }

    const sx = emitterRect.left + emitterRect.width / 2;
    const sy = emitterRect.top + emitterRect.height / 2;
    const pLeft = left;
    const pTop = top;
    const pRight = left + pw;
    const pBottom = top + ph;

    // 从右下角星源向左上斜角投影到面板下缘/右缘角点
    const ax = pLeft + Math.min(22, pw * 0.08);
    const ay = pBottom - 2;
    let bx = pRight - Math.min(18, pw * 0.06);
    let by = pBottom - 2;
    let cx = pLeft + pw * 0.44;
    let cy = pBottom - 2;
    if (sx > pRight + 10) {
      bx = pRight - 2;
      by = pTop + Math.min(44, ph * 0.22);
      cx = pRight - 14;
      cy = pBottom - 2;
    }

    lastBeamGeom = { sx, sy, ax, ay, bx, by, cx, cy };
    const beamCanvas = ensureBeamCanvas();
    beamCanvas.classList.remove('is-closing');
    beamCanvas.classList.add('is-open');
    const r = resolveRenderer();
    const effectiveParadigm = (r === 'holo-prism' || r === 'holo-nebula') ? r : 'holo-cone';
    const curM = normalizedModel || buildNormalizedModel();
    beamCanvasEngine.start(beamCanvas, lastBeamGeom, {
      scheme: resolveScheme(),
      paradigm: effectiveParadigm,
      role: String(curM?.current?.role || 'neon'),
      streaming: Boolean(curM?.current?.streaming),
      offline: isOffline,
    });
  }

  function findRightMascotLeftEdge(safe) {
    let mascotLeft = Infinity;
    const midX = (safe.left + safe.right) / 2;
    const nodes = document.querySelectorAll?.('#gemineko-cdp-composer-dock, #gemineko-corner-watermark') || [];
    for (let i = 0; i < nodes.length; i += 1) {
      const el = nodes[i];
      if (!el || !el.isConnected) continue;
      let r = null;
      try { r = el.getBoundingClientRect?.(); } catch {}
      if (!r || r.width <= 40 || r.height <= 40) continue;
      const cx = (r.left + r.right) / 2;
      if (cx <= midX) continue;
      try {
        const cs = window.getComputedStyle?.(el);
        if (cs && (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity || '1') <= 0.2)) {
          continue;
        }
      } catch {}
      mascotLeft = Math.min(mascotLeft, Math.round(r.left));
    }
    return mascotLeft < Infinity ? mascotLeft : 0;
  }

  function findComposerDockTopEdge() {
    const dock = document.getElementById('gemineko-cdp-composer-dock');
    if (!dock || !dock.isConnected || dock.classList?.contains?.('is-hidden')) return 0;
    try {
      const cs = window.getComputedStyle?.(dock);
      if (cs && (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity || '1') <= 0.1)) {
        return 0;
      }
    } catch {}
    let topEdge = Infinity;
    const considerEl = (el) => {
      if (!el || !el.isConnected) return;
      try {
        const cs = window.getComputedStyle?.(el);
        if (cs && (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity || '1') <= 0.05)) {
          return;
        }
        const r = el.getBoundingClientRect?.();
        if (r && r.width > 4 && r.height > 4 && r.top > 0) {
          topEdge = Math.min(topEdge, Math.round(r.top));
        }
      } catch {}
    };
    considerEl(dock);
    const subNodes = dock.querySelectorAll?.('img, .gk-dock-sprite, .gk-dock-card, .gk-dock-pill, .gk-dock-status, [class*="dock"], [class*="capsule"], [class*="badge"], [class*="pill"]') || [];
    for (let i = 0; i < subNodes.length; i += 1) {
      considerEl(subNodes[i]);
    }
    const directChildren = dock.children || [];
    for (let i = 0; i < directChildren.length; i += 1) {
      considerEl(directChildren[i]);
    }
    return topEdge < Infinity ? topEdge : 0;
  }

  function positionMainPanel(panelEl, forceReposition = false) {
    const panel = panelEl || document.getElementById(PANEL_ID);
    if (!panel || !panelOpen) return;
    const safe = getSafeViewportRect();

    // 空中正面成像：自动抬高避让输入栏小猫立绘与状态胶囊，宽屏继续避让右侧大立绘，拉大离轴光锥仰角
    const trig = document.getElementById(TRIGGER_ID);
    const emitterEl = trig?.querySelector?.('.gk-td-trig-emitter') || trig;
    const trigRect = emitterEl && emitterEl.isConnected ? emitterEl.getBoundingClientRect() : null;
    const composerCard = findComposerCard();
    const composerRect = composerCard && composerCard.isConnected ? composerCard.getBoundingClientRect() : null;
    const mascotLeft = findRightMascotLeftEdge(safe);
    const dockTop = findComposerDockTopEdge();

    const vw = Math.max(320, Number(safe.vw || window?.innerWidth || 1280));
    const vh = Math.max(200, Number(safe.vh || window?.innerHeight || 800));
    const minPad = 18;
    const boundLeft = safe.hasHole ? Math.max(minPad, safe.left + 8) : minPad;
    const boundRight = safe.hasHole ? Math.min(vw - minPad, safe.right - 8) : (vw - minPad);
    const availSafeW = Math.max(260, boundRight - boundLeft);

    const activeR = resolveRenderer();
    const has3dLane = (activeR !== 'holo-prism' && activeR !== 'holo-nebula') && !pureOptics && Boolean(resolveServerOrigin());
    const idealMaxW = has3dLane ? 1160 : 1000;

    let maxW = Math.min(idealMaxW, availSafeW);
    let wideTargetRight = 0;
    if (trigRect && trigRect.width > 0 && safe.hasHole) {
      const trigCx = trigRect.left + trigRect.width / 2;
      const candidateRight = Math.min(
        Math.round(trigCx - 48),
        mascotLeft > 0 ? (mascotLeft - 12) : Infinity
      );
      const availLeftSpan = candidateRight - boundLeft;
      if (availLeftSpan >= idealMaxW) {
        wideTargetRight = candidateRight;
        maxW = idealMaxW;
      } else if (mascotLeft > 0 && (mascotLeft - 12 - boundLeft) >= 760) {
        wideTargetRight = mascotLeft - 12;
        maxW = Math.min(idealMaxW, wideTargetRight - boundLeft);
      }
    }

    const maxPanelH = Math.max(160, vh - 28);

    panel.style.width = maxW + 'px';
    const pw = panel.offsetWidth || maxW;
    const layoutTier = pw >= 760 ? 'ultrawide' : (pw >= 580 ? 'medium' : 'narrow');
    panel.setAttribute('data-gk-td-layout', layoutTier);
    panel.setAttribute('data-gk-td-compact', pw < 580 ? '1' : '0');
    const rawPh = Math.max(Number(panel.scrollHeight) || 0, Number(panel.offsetHeight) || 0) || 420;
    const prevVCompact = panel.getAttribute('data-gk-td-vcompact') === '1';
    const nextVCompact = prevVCompact ? (rawPh > maxPanelH - 48) : (rawPh > maxPanelH);
    panel.setAttribute('data-gk-td-vcompact', nextVCompact ? '1' : '0');
    const measuredPh = Number(panel.offsetHeight) || rawPh || 420;
    const ph = Math.min(measuredPh, maxPanelH);

    let left;
    let top;
    if (trigRect && trigRect.width > 0) {
      const trigCx = trigRect.left + trigRect.width / 2;
      let preferredLeft;
      if (wideTargetRight > 0) {
        // 浏览器空洞避让场景：让出星源左侧与右侧立绘，保持离轴斜角光束
        preferredLeft = Math.round(wideTargetRight - pw);
      } else if (layoutTier === 'ultrawide' && !safe.hasHole) {
        // 无浏览器空洞带鱼屏：优先在整个可视窗口水平居中，避免被窄对话流或右下角发射器挤压
        preferredLeft = Math.round(boundLeft + (availSafeW - pw) * 0.5);
      } else if (layoutTier === 'ultrawide') {
        const centeredLeft = Math.round(boundLeft + (availSafeW - pw) * 0.5);
        const trigBiasLeft = Math.round(trigCx - pw * 0.88);
        preferredLeft = Math.max(centeredLeft, Math.min(boundRight - pw, trigBiasLeft));
      } else {
        preferredLeft = composerRect && composerRect.width > 0
          ? Math.min(Math.round(trigCx - pw * 0.88), Math.round(composerRect.left + (composerRect.width - pw) * 0.42))
          : Math.round(trigCx - pw * 0.86);
      }
      left = Math.max(boundLeft, Math.min(boundRight - pw, preferredLeft));
      const composerTop = composerRect && composerRect.top > 0 ? Math.min(trigRect.top, composerRect.top) : trigRect.top;
      const hasVisibleDock = dockTop > 0 && dockTop < safe.bottom;
      const anchorBottomLine = hasVisibleDock ? Math.min(composerTop, dockTop) : composerTop;
      const desiredBottom = hasVisibleDock
        ? Math.min(anchorBottomLine - 20, composerTop - 44)
        : (composerTop - 44);
      const desiredTop = Math.round(desiredBottom - ph);
      top = Math.max(12, Math.min(desiredTop, vh - ph - 12));
      lastOriginRatio = Math.max(0.14, Math.min(0.96, (trigCx - left) / Math.max(120, pw)));
    } else {
      left = Math.max(boundLeft, Math.round(boundLeft + (availSafeW - pw) / 2));
      const desiredTop = Math.round(safe.top + Math.max(0, (safe.height - ph) / 2));
      top = Math.max(12, Math.min(desiredTop, vh - ph - 12));
      lastOriginRatio = 0.82;
    }

    // 面板打开态期间忽略小猫呼吸弹跳或高度微动引发的 <=32px 上下微抖，彻底稳住投影板坐标
    if (!forceReposition && lastPositionedGeom) {
      const dTop = Math.abs(top - lastPositionedGeom.top);
      const dLeft = Math.abs(left - lastPositionedGeom.left);
      const dW = Math.abs(pw - lastPositionedGeom.pw);
      const dH = Math.abs(ph - (lastPositionedGeom.ph || 0));
      if (dTop <= 32 && dLeft <= 24 && dW <= 12 && dH <= 24) {
        return;
      }
    }

    lastPositionedGeom = { left, top, pw, ph };
    panel.style.left = left + 'px';
    panel.style.top = top + 'px';
    panel.style.setProperty('--holo-origin-x', (lastOriginRatio * 100).toFixed(1) + '%');
    syncBeamOverlay(panel, left, top, pw, ph);
    coneCanvasEngine.updateOpts({ originRatio: lastOriginRatio, scheme: resolveScheme(), offline: isOffline });
    coneCanvasEngine.resize();
  }

  function setSlotHtml(el, html) {
    if (!el) return;
    if (el.dataset.gkSig !== html) {
      el.innerHTML = html;
      el.dataset.gkSig = html;
    }
  }

  function switchQuotaGroup(nextRaw, opts) {
    const next = /^(gemini|claude_gpt|orchestrator)$/.test(String(nextRaw || '')) ? String(nextRaw) : '';
    if (!next) return;
    const shouldPin = Boolean(opts && opts.pin);
    if (shouldPin) {
      panelPinned = true;
      cancelHoverClose();
    }
    const curGroup = normalizedModel?.quota?.activeGroup || selectedQuotaGroup || 'gemini';
    if (next === curGroup && selectedQuotaGroup === next) {
      if (shouldPin) renderTriggerContent();
      return;
    }
    selectedQuotaGroup = next;
    const m = buildNormalizedModel();
    const panel = document.getElementById(PANEL_ID);
    if (!panel || !panelOpen) {
      renderAllVisibleViews();
      return;
    }
    const renderer = resolveRenderer();
    const effectiveRenderer = (renderer === 'holo-prism' || renderer === 'holo-nebula') ? renderer : 'holo-cone';
    const scheme = resolveScheme();
    const zh = isZhUi();
    const bodySlot = panel.querySelector(':scope > .gk-holo-body-slot');
    if (bodySlot) {
      if (effectiveRenderer === 'holo-cone') {
        const quotaEl = bodySlot.querySelector('[data-hc-slot="quota"]');
        if (quotaEl) {
          setSlotHtml(quotaEl, buildQuotaBlockHtml(m, scheme, zh, 96));
          lastPanelRenderSig = '';
          renderTriggerContent();
          return;
        }
      } else if (effectiveRenderer === 'holo-nebula') {
        const centerEl = bodySlot.querySelector('[data-hn-slot="center"]');
        if (centerEl) {
          setSlotHtml(centerEl, buildNebulaCenterHtml(m, scheme, zh));
          lastPanelRenderSig = '';
          renderTriggerContent();
          return;
        }
      } else if (effectiveRenderer === 'holo-prism') {
        const facet0 = bodySlot.querySelector('.gk-hp-facet[data-facet-idx="0"]');
        if (facet0) {
          setSlotHtml(facet0, buildPrismFacetHtml(0, m, scheme, { activityRange, velUnit, pureOptics }, zh));
          lastPanelRenderSig = '';
          renderTriggerContent();
          return;
        }
      }
    }
    renderAllVisibleViews();
  }

  function switchVelocityUnit(nextRaw, opts) {
    if (nextRaw !== 'm' && nextRaw !== 's') return;
    const next = nextRaw;
    const changed = next !== velUnit;
    if (!changed && !opts?.forceSync) return;
    velUnit = next;
    try { localStorage.setItem(VEL_UNIT_KEY, velUnit); } catch {}
    if (activeTooltipCell && activeTooltipCell.hasAttribute?.('data-td-vel-label')) {
      showTooltipForCell(activeTooltipCell, lastTooltipPointer.x, lastTooltipPointer.y);
    }
    const panel = document.getElementById(PANEL_ID);
    if (!panel || !panelOpen) return;
    const renderer = resolveRenderer();
    const effectiveRenderer = (renderer === 'holo-prism' || renderer === 'holo-nebula') ? renderer : 'holo-cone';
    const scheme = resolveScheme();
    const zh = isZhUi();
    const m = normalizedModel || buildNormalizedModel();
    const bodySlot = panel.querySelector(':scope > .gk-holo-body-slot');
    if (changed && bodySlot) {
      if (effectiveRenderer === 'holo-cone') {
        const velEl = bodySlot.querySelector('[data-hc-slot="velocity"]');
        if (velEl) {
          setSlotHtml(velEl, buildVelocityChartHtml(m, scheme, zh, velUnit));
          lastPanelRenderSig = '';
          renderTriggerContent();
          if (opts?.forceSync) {
            const barSlot = panel.querySelector(':scope > .gk-holo-bar-slot');
            if (barSlot) {
              const curRoleMeta = ROLE_META[m.current.role] || ROLE_META.neon;
              const serverOrigin = resolveServerOrigin();
              const spriteUrl = (serverOrigin && !pureOptics)
                ? (serverOrigin + '/gemineko-sprites/holo/' + curRoleMeta.id + '.png?v=1.0.3')
                : '';
              setSlotHtml(barSlot, buildHoloToolbarHtml(effectiveRenderer, { pureOptics, pinOpen, panelPinned, spriteUrl, prismFacet, prismAngleDeg, activityRange, velUnit }, m, zh));
            }
          }
          return;
        }
      } else if (effectiveRenderer === 'holo-prism') {
        const facet0 = bodySlot.querySelector('.gk-hp-facet[data-facet-idx="0"]');
        if (facet0) {
          setSlotHtml(facet0, buildPrismFacetHtml(0, m, scheme, { activityRange, velUnit, pureOptics }, zh));
          lastPanelRenderSig = '';
          renderTriggerContent();
          if (opts?.forceSync) {
            const barSlot = panel.querySelector(':scope > .gk-holo-bar-slot');
            if (barSlot) {
              const curRoleMeta = ROLE_META[m.current.role] || ROLE_META.neon;
              const serverOrigin = resolveServerOrigin();
              const spriteUrl = (serverOrigin && !pureOptics)
                ? (serverOrigin + '/gemineko-sprites/holo/' + curRoleMeta.id + '.png?v=1.0.3')
                : '';
              setSlotHtml(barSlot, buildHoloToolbarHtml(effectiveRenderer, { pureOptics, pinOpen, panelPinned, spriteUrl, prismFacet, prismAngleDeg, activityRange, velUnit }, m, zh));
            }
          }
          return;
        }
      }
    }
    if (opts?.forceSync) {
      renderTriggerContent();
      lastPanelRenderSig = '';
    }
    renderMainPanel();
  }

  function switchActivityRange(nextRaw) {
    const next = nextRaw === 'week' || nextRaw === 'quarter' ? nextRaw : 'month';
    if (next === activityRange) return;
    activityRange = next;
    try { localStorage.setItem(ACTIVITY_RANGE_KEY, activityRange); } catch {}
    hideTooltip();
    const panel = document.getElementById(PANEL_ID);
    if (!panel || !panelOpen) return;
    const renderer = resolveRenderer();
    const effectiveRenderer = (renderer === 'holo-prism' || renderer === 'holo-nebula') ? renderer : 'holo-cone';
    const scheme = resolveScheme();
    const zh = isZhUi();
    const m = normalizedModel || buildNormalizedModel();
    const bodySlot = panel.querySelector(':scope > .gk-holo-body-slot');
    if (!bodySlot) {
      renderMainPanel();
      return;
    }
    if (effectiveRenderer === 'holo-cone') {
      const terrainEl = bodySlot.querySelector('[data-hc-slot="terrain"]');
      if (terrainEl) {
        setSlotHtml(terrainEl, buildHoloConeTerrainZoneHtml(m, scheme, zh, activityRange));
        lastPanelRenderSig = '';
        return;
      }
    } else if (effectiveRenderer === 'holo-nebula') {
      const headEl = bodySlot.querySelector('[data-hn-slot="cloud-head"]');
      const cloudEl = bodySlot.querySelector('[data-hn-slot="cloud"]');
      if (headEl && cloudEl) {
        const neko = zh && isNekoZh();
        setSlotHtml(
          headEl,
          \`<span class="gk-holo-kicker" style="margin:0;"><span class="gk-holo-kicker-title"><span class="gk-holo-kicker-dot"></span>\${neko ? '每日猫爪活跃' : (zh ? '每日用量活跃' : 'Daily Usage')}</span></span><span class="gk-holo-act-tools">\${buildActivityRangeTabsHtml(activityRange, zh)}<button type="button" class="gk-holo-inline-link" data-td-open-archive="1">\${neko ? '星穹档案 ↗' : (zh ? '档案 ↗' : 'Archive ↗')}</button></span>\`,
        );
        setSlotHtml(cloudEl, buildNebulaTerrainHtml(m, scheme, 'nebula', activityRange, zh));
        lastPanelRenderSig = '';
        return;
      }
    }
    renderMainPanel();
  }

  function buildPanelRenderSig(effectiveRenderer, scheme, m, state, zh) {
    const q = m.quota || {};
    const hm = m.heatmap18w || [];
    const lastDay = hm.length > 0 ? hm[hm.length - 1] : null;
    const vel = m.velocity || {};
    const roleSig = (m.roles || []).map((r) => r.id + ':' + r.turns + ':' + r.sharePct + ':' + (r.isMvp ? 1 : 0)).join(',');
    return [
      effectiveRenderer,
      scheme,
      zh ? (isNekoZh() ? 2 : 1) : 0,
      state.pureOptics ? 1 : 0,
      state.pinOpen ? 1 : 0,
      state.panelPinned ? 1 : 0,
      state.activityRange || 'month',
      state.velUnit || 's',
      state.cacheHitMode || 'avg',
      state.ribbonGearOpen ? 1 : 0,
      ['speed', 'tokens', 'quota', 'context'].map((k) => (state.ribbonPrefs?.[k] !== false ? '1' : '0')).join(''),
      isOffline ? 1 : 0,
      loadState,
      syncingQuota ? 1 : 0,
      state.spriteUrl,
      m.current.role,
      m.current.contextPct,
      m.current.usedTokens,
      m.current.contextLimit,
      m.current.cacheWriteTokens || 0,
      m.current.avgCacheHitPct ?? m.current.cacheHitPct ?? 0,
      m.current.latestCacheHitPct ?? 0,
      m.current.estimatedUsd || 0,
      m.current.checkpointSteps,
      m.current.compactionCount ?? 0,
      m.current.lastTurnTokens,
      m.today.totalTokens,
      m.today.cacheHitPct,
      m.today.savedTokens,
      m.today.turns,
      q.synced ? 1 : 0,
      q.activeGroup,
      q.planLabel,
      q.aiCredits ?? '',
      q.fiveHourRemainingPct ?? '',
      q.weeklyRemainingPct ?? '',
      q.effectiveRemainingPct ?? '',
      q.fiveHourForecast?.projectedTotalUsedPct ?? '',
      q.fiveHourForecast?.poolTokensInWindow ?? '',
      q.fiveHourForecast?.estimatedFullTokens ?? '',
      q.weeklyForecast?.projectedTotalUsedPct ?? '',
      q.weeklyForecast?.poolTokensInWindow ?? '',
      q.weeklyForecast?.estimatedFullTokens ?? '',
      Math.floor((q.fiveHourResetInMs || 0) / 60000),
      Math.floor((q.weeklyResetInMs || 0) / 60000),
      vel.currentTokPerMin || 0,
      vel.peakTokPerMin || 0,
      vel.series ? vel.series.length : 0,
      m.current.speed?.latestTokPerSec || 0,
      m.current.speed?.avgTokPerSec || 0,
      m.current.speed?.peakTokPerSec || 0,
      m.current.speed?.contentOutputTokens || 0,
      m.current.speed?.thinkingOutputTokens || 0,
      m.current.speed?.sampleCount || 0,
      roleSig,
      hm.length,
      lastDay ? (lastDay.date + ':' + lastDay.tokens + ':' + lastDay.level) : '',
      m.commentary,
    ].join('|');
  }

  function ensurePanelSkeleton(panel) {
    let barSlot = panel.querySelector(':scope > .gk-holo-bar-slot');
    let bodySlot = panel.querySelector(':scope > .gk-holo-body-slot');
    let footSlot = panel.querySelector(':scope > .gk-holo-foot-slot');
    if (!barSlot || !bodySlot || !footSlot) {
      panel.innerHTML = '<div class="gk-holo-bar-slot"></div><div class="gk-holo-body-slot"></div><div class="gk-holo-foot-slot"></div>';
      barSlot = panel.querySelector(':scope > .gk-holo-bar-slot');
      bodySlot = panel.querySelector(':scope > .gk-holo-body-slot');
      footSlot = panel.querySelector(':scope > .gk-holo-foot-slot');
      lastPanelModeKey = '';
      lastPanelRenderSig = '';
    }
    return { barSlot, bodySlot, footSlot };
  }

  function renderMainPanel() {
    const panel = document.getElementById(PANEL_ID);
    if (!panel || !panelOpen || prismDragging) return;
    const renderer = resolveRenderer();
    const effectiveRenderer = (renderer === 'holo-prism' || renderer === 'holo-nebula') ? renderer : 'holo-cone';
    const scheme = resolveScheme();
    const zh = isZhUi();
    const m = normalizedModel || buildNormalizedModel();

    panel.setAttribute('data-gk-td-scheme', scheme);
    panel.setAttribute('data-gk-td-renderer', effectiveRenderer);
    panel.setAttribute('data-gk-td-role', String(m.current.role || 'neon'));
    panel.setAttribute('data-gk-pure-optics', pureOptics ? '1' : '0');
    panel.setAttribute('data-gk-td-offline', isOffline ? '1' : '0');

    const serverOrigin = resolveServerOrigin();
    const curRoleMeta = ROLE_META[m.current.role] || ROLE_META.neon;
    const spriteUrl = (serverOrigin && !pureOptics)
      ? (serverOrigin + '/gemineko-sprites/holo/' + curRoleMeta.id + '.png?v=1.0.3')
      : '';
    const state = {
      pureOptics,
      pinOpen,
      panelPinned,
      spriteUrl,
      prismFacet,
      prismAngleDeg,
      activityRange,
      velUnit,
      cacheHitMode,
      ribbonPrefs: normalizeRibbonSegmentPrefs(ribbonPrefs),
      ribbonGearOpen,
    };

    const isLoadingInitial = loadState === 'loading' && !overviewRaw;
    const modeKey = isLoadingInitial ? 'loading' : effectiveRenderer;
    const renderSig = buildPanelRenderSig(modeKey, scheme, m, state, zh);
    const { barSlot, bodySlot, footSlot } = ensurePanelSkeleton(panel);

    // 关键展示状态与数据摘要无变化时直接跳过 DOM 重绘，杜绝流式刷新抖动
    if (lastPanelModeKey === modeKey && lastPanelRenderSig === renderSig) {
      beamCanvasEngine.update(lastBeamGeom, {
        scheme,
        paradigm: effectiveRenderer,
        role: String(m.current.role || 'neon'),
        streaming: Boolean(m.current.streaming),
        offline: isOffline,
      });
      if (modeKey === 'holo-cone') {
        coneCanvasEngine.updateOpts({ originRatio: lastOriginRatio, scheme, offline: isOffline });
      }
      return;
    }

    setSlotHtml(barSlot, buildHoloToolbarHtml(effectiveRenderer, state, m, zh));
    setSlotHtml(footSlot, isLoadingInitial ? '' : buildHoloFooterHtml(m, state, zh));

    const sameMode = lastPanelModeKey === modeKey;
    if (sameMode && modeKey === 'holo-cone' && bodySlot.querySelector('.gk-holo-cone-canvas')) {
      // 保留持久 Canvas、.gk-hc-layers（含当前 3D 视差）与曲幕骨架，仅局部更新弧轨、数据区与 3D 破框立绘台
      const has3d = Boolean(!state.pureOptics && state.spriteUrl);
      const deckEl = bodySlot.querySelector('[data-hc-deck="1"]');
      if (deckEl) deckEl.classList.toggle('has-3d-stage', has3d);
      const stage3dEl = bodySlot.querySelector('[data-hc-slot="stage3d"]');
      if (stage3dEl) {
        stage3dEl.classList.toggle('is-empty', !has3d);
        stage3dEl.classList.remove('is-broken');
        stage3dEl.style.setProperty('--ha-c1', curRoleMeta.c1);
        stage3dEl.style.setProperty('--ha-c2', curRoleMeta.c2);
        setSlotHtml(stage3dEl, buildHolo3dStageHtml(m, state, zh));
      }
      setSlotHtml(bodySlot.querySelector('[data-hc-slot="arc-top"]'), buildHoloCurveArcSvg('top', m, scheme));
      setSlotHtml(bodySlot.querySelector('[data-hc-slot="arc-bot"]'), buildHoloCurveArcSvg('bot', m, scheme));
      setSlotHtml(bodySlot.querySelector('[data-hc-slot="quota"]'), buildQuotaBlockHtml(m, scheme, zh, 96));
      setSlotHtml(bodySlot.querySelector('[data-hc-slot="velocity"]'), buildVelocityChartHtml(m, scheme, zh, velUnit));
      setSlotHtml(bodySlot.querySelector('[data-hc-slot="prism"]'), buildPrismBlockHtml(m, scheme, zh, state));
      if (!activeTooltipCell) {
        setSlotHtml(bodySlot.querySelector('[data-hc-slot="terrain"]'), buildHoloConeTerrainZoneHtml(m, scheme, zh, activityRange));
      }
      setSlotHtml(bodySlot.querySelector('[data-hc-slot="roles"]'), buildRoleSpectrumHtml(m, scheme, zh));
      const coneCanvas = bodySlot.querySelector('.gk-holo-cone-canvas');
      if (coneCanvas) {
        coneCanvasEngine.attach(coneCanvas, { originRatio: lastOriginRatio, scheme, offline: isOffline });
      }
      beamCanvasEngine.update(lastBeamGeom, {
        scheme,
        paradigm: effectiveRenderer,
        role: String(m.current.role || 'neon'),
        streaming: Boolean(m.current.streaming),
        offline: isOffline,
      });
      positionMainPanel(panel, false);
    } else if (sameMode && modeKey === 'holo-prism' && bodySlot.querySelector('.gk-hp-carousel')) {
      // 保留 3D 棱锥当前旋转角与切面状态，仅增量刷新 4 个切面内部数据
      bodySlot.querySelectorAll('.gk-hp-facet').forEach((facetEl) => {
        const idx = Number(facetEl.getAttribute('data-facet-idx'));
        if (idx === 2 && activeTooltipCell) return;
        setSlotHtml(facetEl, buildPrismFacetHtml(idx, m, scheme, state, zh));
      });
      applyPrismTransform(prismAngleDeg, prismFacet);
      beamCanvasEngine.update(lastBeamGeom, {
        scheme,
        paradigm: effectiveRenderer,
        role: String(m.current.role || 'neon'),
        streaming: Boolean(m.current.streaming),
        offline: isOffline,
      });
      positionMainPanel(panel, false);
    } else if (sameMode && modeKey === 'holo-nebula' && bodySlot.querySelector('.gk-hn-stage')) {
      // 保留星云点阵悬停牵引线，悬停期间绝不重建星云节点
      setSlotHtml(bodySlot.querySelector('[data-hn-slot="left"]'), buildPrismBlockHtml(m, scheme, zh, state));
      setSlotHtml(bodySlot.querySelector('[data-hn-slot="center"]'), buildNebulaCenterHtml(m, scheme, zh));
      setSlotHtml(bodySlot.querySelector('[data-hn-slot="right"]'), buildRoleSpectrumHtml(m, scheme, zh));
      if (!activeNebulaNode && !activeTooltipCell) {
        const neko = zh && isNekoZh();
        setSlotHtml(
          bodySlot.querySelector('[data-hn-slot="cloud-head"]'),
          \`<span class="gk-holo-kicker" style="margin:0;"><span class="gk-holo-kicker-title"><span class="gk-holo-kicker-dot"></span>\${neko ? '每日猫爪活跃' : (zh ? '每日用量活跃' : 'Daily Usage')}</span></span><span class="gk-holo-act-tools">\${buildActivityRangeTabsHtml(activityRange, zh)}<button type="button" class="gk-holo-inline-link" data-td-open-archive="1">\${neko ? '星穹档案 ↗' : (zh ? '档案 ↗' : 'Archive ↗')}</button></span>\`,
        );
        setSlotHtml(bodySlot.querySelector('[data-hn-slot="cloud"]'), buildNebulaTerrainHtml(m, scheme, 'nebula', activityRange, zh));
        const reticle = bodySlot.querySelector('[data-hn-reticle="1"]');
        if (reticle) reticle.textContent = curRoleMeta.name + ' · ' + m.commentary.slice(0, 40);
      }
      beamCanvasEngine.update(lastBeamGeom, {
        scheme,
        paradigm: effectiveRenderer,
        role: String(m.current.role || 'neon'),
        streaming: Boolean(m.current.streaming),
        offline: isOffline,
      });
      positionMainPanel(panel, false);
    } else {
      activeNebulaNode = null;
      let bodyHtml = '';
      if (isLoadingInitial) {
        bodyHtml = buildHoloLoadingHtml(scheme, zh);
      } else if (effectiveRenderer === 'holo-prism') {
        bodyHtml = renderHoloPrismHtml(m, scheme, state, zh);
      } else if (effectiveRenderer === 'holo-nebula') {
        bodyHtml = renderHoloNebulaHtml(m, scheme, state, zh);
      } else {
        bodyHtml = renderHoloConeHtml(m, scheme, state, zh);
      }
      bodySlot.innerHTML = bodyHtml;
      positionMainPanel(panel, true);
      if (modeKey === 'holo-cone') {
        const coneCanvas = bodySlot.querySelector('.gk-holo-cone-canvas');
        if (coneCanvas) {
          coneCanvasEngine.attach(coneCanvas, { originRatio: lastOriginRatio, scheme, offline: isOffline });
        }
      } else {
        coneCanvasEngine.stop();
      }
    }

    lastPanelModeKey = modeKey;
    lastPanelRenderSig = renderSig;
  }

  function openMainPanel(pinned) {
    cancelHoverOpen();
    cancelHoverClose();
    if (panelCloseTimer) { clearTimeout(panelCloseTimer); panelCloseTimer = 0; }
    panelOpen = true;
    panelPinned = Boolean(pinned);
    lastPanelRenderSig = '';
    lastPositionedGeom = null;
    buildNormalizedModel();
    const panel = ensureMainPanel();
    panel.classList.remove('is-closing');
    panel.classList.add('is-open');
    const brokenStage = panel.querySelector('.gk-holo-3d-stage.is-broken');
    if (brokenStage) brokenStage.classList.remove('is-broken');
    renderTriggerContent();
    renderMainPanel();
    positionMainPanel(panel, true);
    void fetchOverview(false);
  }

  function toggleMainPanel(forceOpen) {
    const next = typeof forceOpen === 'boolean' ? forceOpen : !panelOpen;
    if (next) {
      openMainPanel(true);
    } else {
      closeMainPanel();
    }
  }

  function closeMainPanel() {
    cancelHoverOpen();
    cancelHoverClose();
    if (!panelOpen && !panelCloseTimer) return;
    panelOpen = false;
    panelPinned = false;
    ribbonGearOpen = false;
    lastPositionedGeom = null;
    activeNebulaNode = null;
    lastBeamGeom = null;
    lastPanelRenderSig = '';
    hideTooltip();
    coneCanvasEngine.stop();
    if (!pinOpen && pollTimer) { clearTimeout(pollTimer); pollTimer = null; }
    renderTriggerContent();
    const panel = document.getElementById(PANEL_ID);
    const beam = document.getElementById(BEAM_CANVAS_ID);
    if (panelCloseTimer) { clearTimeout(panelCloseTimer); panelCloseTimer = 0; }
    if (isReducedMotion()) {
      beamCanvasEngine.stop();
      if (beam) beam.classList.remove('is-open', 'is-closing');
      if (panel) panel.classList.remove('is-open', 'is-closing');
      return;
    }
    if (beam) {
      beam.classList.remove('is-open');
      beam.classList.add('is-closing');
    }
    if (panel) {
      panel.classList.remove('is-open');
      panel.classList.add('is-closing');
    }
    panelCloseTimer = setTimeout(() => {
      panelCloseTimer = 0;
      if (!panelOpen) {
        beamCanvasEngine.stop();
        if (beam && beam.isConnected) beam.classList.remove('is-closing');
        if (panel && panel.isConnected) panel.classList.remove('is-closing');
      }
    }, 175);
  }

  /* ==================== 锁相微缩浮标 (Pin) ==================== */
  function ensurePinBeacon() {
    let pin = document.getElementById(PIN_ID);
    if (pin) return pin;
    pin = document.createElement('div');
    pin.id = PIN_ID;
    pin.setAttribute('data-gk-td-injected', '1');
    pin.setAttribute('data-gemineko-own', '1');

    pin.addEventListener('click', (ev) => {
      const closeBtn = ev.target?.closest?.('[data-td-pin-close="1"]');
      if (closeBtn) {
        ev.preventDefault();
        ev.stopPropagation();
        pinOpen = false;
        try { localStorage.setItem(PIN_OPEN_KEY, '0'); } catch {}
        pin.classList.remove('is-open');
        return;
      }
      if (pinDragMoved) return;
      ev.preventDefault();
      ev.stopPropagation();
      toggleMainPanel(true);
    });

    pin.addEventListener('pointerdown', (ev) => {
      if (ev.button !== 0 || ev.target?.closest?.('[data-td-pin-close="1"]')) return;
      pinDragging = true;
      pinDragMoved = false;
      pinDragStartX = ev.clientX;
      pinDragStartY = ev.clientY;
      const r = pin.getBoundingClientRect();
      pinBaseLeft = r.left;
      pinBaseTop = r.top;
      pin.classList.add('is-dragging');
      try { pin.setPointerCapture?.(ev.pointerId); } catch {}
    });

    pin.addEventListener('pointermove', (ev) => {
      if (!pinDragging) return;
      const dx = ev.clientX - pinDragStartX;
      const dy = ev.clientY - pinDragStartY;
      if (Math.hypot(dx, dy) > 5) pinDragMoved = true;
      const safe = getSafeViewportRect();
      const pw = pin.offsetWidth || 156;
      const ph = pin.offsetHeight || 42;
      const left = Math.round(Math.max(safe.left + 6, Math.min(safe.right - pw - 6, pinBaseLeft + dx)));
      const top = Math.round(Math.max(safe.top + 6, Math.min(safe.bottom - ph - 68, pinBaseTop + dy)));
      pin.style.left = left + 'px';
      pin.style.top = top + 'px';
      pinPos = { left, top };
    });

    const endPinDrag = () => {
      if (!pinDragging) return;
      pinDragging = false;
      pin.classList.remove('is-dragging');
      if (pinPos) {
        try { localStorage.setItem(PIN_POS_KEY, JSON.stringify(pinPos)); } catch {}
      }
      if (pinDragResetTimer) clearTimeout(pinDragResetTimer);
      pinDragResetTimer = setTimeout(() => { pinDragResetTimer = 0; pinDragMoved = false; }, 30);
    };
    pin.addEventListener('pointerup', endPinDrag);
    pin.addEventListener('pointercancel', endPinDrag);

    document.body?.appendChild(pin);
    return pin;
  }

  function renderPinBeacon() {
    const renderer = resolveRenderer();
    const existing = document.getElementById(PIN_ID);
    if (!pinOpen || renderer === 'native' || renderer === 'archive-console') {
      if (existing) existing.classList.remove('is-open');
      return;
    }
    ensureStyle();
    const pin = ensurePinBeacon();
    const scheme = resolveScheme();
    const zh = isZhUi();
    const m = normalizedModel || buildNormalizedModel();
    const safe = getSafeViewportRect();

    pin.setAttribute('data-gk-td-scheme', scheme);
    pin.setAttribute('data-gk-td-role', String(m.current.role || 'neon'));
    pin.setAttribute('data-gk-td-offline', isOffline ? '1' : '0');
    pin.innerHTML = renderHoloPinBeaconHtml(m, scheme, zh);
    pin.classList.add('is-open');

    const pw = pin.offsetWidth || 158;
    const ph = pin.offsetHeight || 40;
    const defLeft = Math.max(safe.left + 8, safe.right - pw - 14);
    const defTop = safe.top + 10;
    const left = Math.round(Math.max(safe.left + 6, Math.min(safe.right - pw - 6, pinPos ? pinPos.left : defLeft)));
    const top = Math.round(Math.max(safe.top + 6, Math.min(safe.bottom - ph - 68, pinPos ? pinPos.top : defTop)));
    pin.style.left = left + 'px';
    pin.style.top = top + 'px';
  }

  /* ==================== Sidecar 星穹档案馆唤起 ==================== */
  async function openSidecarTelemetryArchive() {
    const serverOrigin = resolveServerOrigin();
    if (serverOrigin) {
      const headers = { 'Content-Type': 'application/json' };
      if (ctx.token) headers['X-Sidecar-Token'] = ctx.token;
      fetch(serverOrigin + '/api/theme/event', {
        method: 'POST',
        headers,
        body: JSON.stringify({ type: 'open-telemetry-archive', tab: 'telemetry', source: 'host' }),
      }).catch(() => {});
    }

    const isGeminekoFrame = (fr) => {
      const src = String(fr?.getAttribute?.('src') || fr?.src || '').toLowerCase();
      if (!src) return false;
      if (serverOrigin && src.startsWith(serverOrigin.toLowerCase())) return true;
      return /(?:gemineko|hive_board|swarm)/i.test(src);
    };

    const notifyIframe = (fr) => {
      if (!fr || !fr.contentWindow || !isGeminekoFrame(fr)) return false;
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

    const frames = document.querySelectorAll('iframe[data-testid="sidecar-iframe"], [data-testid="sidecar-iframe-slot"] iframe');
    for (const fr of frames) {
      if (notifyIframe(fr)) return;
    }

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
      const switchBtns = PACK_META.filter((p) => p.id === 'holo-cone' || p.id === 'holo-prism' || p.id === 'holo-nebula').map((p) => (
        \`<button type="button" class="gk-holo-btn" data-td-switch="\${p.id}" title="切换：\${p.label}">\${p.icon} \${p.short}</button>\`
      )).join('');
      drawer.innerHTML = \`
        <div class="gk-td-drawer-bar">
          <span>📜 猫窝星穹档案馆</span>
          <span class="gk-holo-tools">
            \${switchBtns}
            <a class="gk-holo-btn" data-td-ext-link="1" target="_blank" rel="noopener noreferrer" style="text-decoration:none;">↗ 独立窗口</a>
            <button type="button" class="gk-holo-btn" data-td-drawer-close="1">✕</button>
          </span>
        </div>
        <iframe title="Gemineko 星穹档案馆"></iframe>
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

  /* ==================== 上下文构成透视与单会话压缩曲线 Modal（Esc / trapFocus / restoreFocus） ==================== */
  function createModalFocusController(dialogEl, onClose) {
    let prevFocused = null;
    function getFocusableElements() {
      if (!dialogEl) return [];
      const selector = 'a[href], button, input, select, textarea, [tabindex]';
      return Array.from(dialogEl.querySelectorAll(selector)).filter((node) => {
        if (node.disabled || node.hasAttribute?.('disabled')) return false;
        if (node.getAttribute?.('tabindex') === '-1') return false;
        const collapse = node.closest?.('.gk-collapse');
        if (collapse && !collapse.classList?.contains?.('is-open')) return false;
        return node.offsetParent !== null || node === document.activeElement;
      });
    }
    function handleKeydown(event) {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onClose?.();
        return;
      }
      if (event.key !== 'Tab') return;
      const focusables = getFocusableElements();
      if (!focusables.length) {
        event.preventDefault();
        return;
      }
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus?.();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus?.();
      }
    }
    return {
      trapFocus() {
        prevFocused = document.activeElement || null;
        dialogEl?.addEventListener('keydown', handleKeydown);
        const focusables = getFocusableElements();
        (focusables[0] || dialogEl)?.focus?.();
      },
      restoreFocus() {
        dialogEl?.removeEventListener('keydown', handleKeydown);
        if (prevFocused && typeof prevFocused.focus === 'function' && prevFocused.isConnected !== false) {
          try { prevFocused.focus(); } catch {}
        }
        prevFocused = null;
      },
    };
  }

  function buildLocalInspectorFallback(m) {
    const cur = m?.current || {};
    const used = Math.max(0, Number(cur.usedTokens) || 0);
    const maxTok = Math.max(10_000, Number(cur.contextWindowLimit || cur.contextLimit || 500_000));
    const rem = Math.max(0, maxTok - used);
    const compCount = Math.max(0, Number(cur.compactionCount ?? cur.checkpointSteps ?? 0));
    const summaryArr = Array.isArray(cur.contextCompositionSummary) ? cur.contextCompositionSummary : null;
    const defs = [
      ['chatMessages', '对话消息', 'Chat Messages', '#38BDF8'],
      ['tools', '系统工具', 'System Tools', '#60A5FA'],
      ['systemPrompt', '系统提示词', 'System Prompt', '#818CF8'],
      ['mcpTools', 'MCP 工具', 'MCP Tools', '#C084FC'],
      ['skills', 'Skills', 'Skills', '#F472B6'],
      ['rules', '规则与记忆', 'Rules & Memory', '#FBBF24'],
      ['subagents', '子代理', 'Subagents', '#34D399'],
      ['plugins', '插件', 'Plugins', '#2DD4BF'],
      ['other', '其他', 'Other', '#94A3B8'],
    ];
    const sumById = new Map((summaryArr || []).map((g) => [g.id, g]));
    const groups = defs.map(([id, label, labelEn, color]) => {
      const hit = sumById.get(id);
      const tok = hit ? Math.max(0, Number(hit.tokens) || 0) : (id === 'chatMessages' ? used : 0);
      return {
        id,
        label,
        labelEn,
        color,
        tokens: tok,
        pct: used > 0 ? Math.round((tok / used) * 1000) / 10 : 0,
        items: [],
      };
    });
    return {
      ok: true,
      conversationId: cur.conversationId || '',
      model: cur.model || '',
      source: 'transcript-fallback',
      usedTokens: used,
      maxTokens: maxTok,
      remainingTokens: rem,
      compactionCount: compCount,
      composition: { available: used > 0, estimated: true, groups },
      trend: {
        totalRequests: used > 0 ? 1 : 0,
        totalCompactions: compCount,
        points: used > 0 ? [{ index: 0, promptTokens: used, usedTokens: used, maxTokens: maxTok, cacheHitRate: cur.cacheHitRatio ?? null }] : [],
        compactions: [],
      },
      latestMetrics: {
        promptTokens: used,
        cacheWriteTokens: 0,
        thinkingOutputTokens: Number(cur.speed?.thinkingOutputTokens || 0),
        streamingDurationMs: Number(cur.speed?.totalDurationMs || 0) || null,
        timeToFirstTokenMs: Number(cur.speed?.latestTtftMs || 0) || null,
      },
    };
  }

  function renderContextInspectorModal() {
    const modal = document.getElementById(INSPECTOR_MODAL_ID);
    if (!modal || !inspectorOpen) return;
    const scheme = resolveScheme();
    const zh = isZhUi();
    modal.setAttribute('data-gk-td-scheme', scheme);
    const prevCtrl = inspectorState.focusCtrl;
    if (prevCtrl) {
      try { prevCtrl.restoreFocus(); } catch {}
      inspectorState.focusCtrl = null;
    }
    modal.innerHTML = buildContextInspectorModalHtml(inspectorState, scheme, zh);
    const dialog = modal.querySelector('.gk-ci-dialog');
    if (dialog) {
      const ctrl = createModalFocusController(dialog, closeContextInspectorModal);
      inspectorState.focusCtrl = ctrl;
      ctrl.trapFocus();
    }
  }

  async function fetchContextInspectorData(forceRefresh = false) {
    const serverOrigin = resolveServerOrigin();
    if (!serverOrigin) {
      inspectorState.loading = false;
      inspectorState.data = buildLocalInspectorFallback(normalizedModel || buildNormalizedModel());
      renderContextInspectorModal();
      return;
    }
    if (inspectorAbortCtrl) {
      try { inspectorAbortCtrl.abort(); } catch {}
    }
    const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
    inspectorAbortCtrl = ctrl;
    const timeoutId = ctrl ? setTimeout(() => { try { ctrl.abort(); } catch {} }, 4000) : null;
    try {
      const convId = String(normalizedModel?.current?.conversationId || ctx.getConversationId?.() || lastActivity?.conversationId || '');
      const params = [];
      if (convId) params.push('conversationId=' + encodeURIComponent(convId));
      if (forceRefresh) params.push('refresh=1');
      const qs = params.length ? ('?' + params.join('&')) : '';
      const headers = {};
      if (ctx.token) headers['X-Sidecar-Token'] = ctx.token;
      const res = await fetch(serverOrigin + '/api/telemetry/context-inspector' + qs, {
        method: 'GET',
        headers,
        ...(ctrl ? { signal: ctrl.signal } : {}),
      });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      if (stopped || !inspectorOpen) return;
      if (data && typeof data === 'object') {
        inspectorState.data = data;
        if (!inspectorState.hasUserToggledGroup && Array.isArray(data.composition?.groups)) {
          const firstWithItems =
            data.composition.groups.find((g) => g.id === 'mcpTools' && Array.isArray(g.items) && g.items.length > 0) ||
            data.composition.groups.find((g) => Array.isArray(g.items) && g.items.length > 0);
          if (firstWithItems) {
            inspectorState.expandedGroups = { [firstWithItems.id]: true };
          }
        }
      }
    } catch {
      if (!inspectorState.data) {
        inspectorState.data = buildLocalInspectorFallback(normalizedModel || buildNormalizedModel());
      }
    } finally {
      if (timeoutId) clearTimeout(timeoutId);
      if (inspectorAbortCtrl === ctrl) inspectorAbortCtrl = null;
      inspectorState.loading = false;
      if (!stopped && inspectorOpen) {
        renderContextInspectorModal();
      }
    }
  }

  function ensureContextInspectorModal() {
    let modal = document.getElementById(INSPECTOR_MODAL_ID);
    if (modal) return modal;
    modal = document.createElement('div');
    modal.id = INSPECTOR_MODAL_ID;
    modal.setAttribute('data-gk-td-injected', '1');
    modal.setAttribute('data-gemineko-own', '1');

    modal.addEventListener('click', (ev) => {
      if (ev.target === modal) {
        ev.preventDefault();
        ev.stopPropagation();
        closeContextInspectorModal();
        return;
      }
      const btn = ev.target?.closest?.('button');
      if (!btn) return;
      ev.preventDefault();
      ev.stopPropagation();
      if (btn.getAttribute('data-td-ci-close') === '1') {
        closeContextInspectorModal();
        return;
      }
      if (btn.getAttribute('data-td-ci-refresh') === '1') {
        inspectorState.loading = true;
        renderContextInspectorModal();
        void fetchContextInspectorData(true);
        return;
      }
      const grpId = btn.getAttribute('data-td-ci-group');
      if (grpId) {
        inspectorState.hasUserToggledGroup = true;
        const nextOpen = !inspectorState.expandedGroups[grpId];
        inspectorState.expandedGroups = { ...inspectorState.expandedGroups, [grpId]: nextOpen };
        btn.setAttribute('aria-expanded', nextOpen ? 'true' : 'false');
        const card = btn.closest('.gk-ci-group-card');
        if (card) {
          card.classList.toggle('is-open', nextOpen);
          const collapse = card.querySelector('.gk-collapse');
          if (collapse) {
            collapse.classList.toggle('is-open', nextOpen);
            collapse.setAttribute('data-open', nextOpen ? 'true' : 'false');
          }
          const badge = btn.querySelector('.gk-ci-item-badge');
          if (badge) {
            badge.textContent = String(badge.textContent || '').replace(/[▸▾]/, nextOpen ? '▾' : '▸');
          }
        } else {
          renderContextInspectorModal();
        }
      }
    });

    modal.addEventListener('pointerover', (ev) => {
      const hit = ev.target?.closest?.('[data-td-ci-pt-idx]');
      if (!hit) return;
      const readout = modal.querySelector('[data-td-ci-readout="1"]');
      if (!readout) return;
      const zh = isZhUi();
      const idx = hit.getAttribute('data-td-ci-pt-idx') || '1';
      const prompt = Number(hit.getAttribute('data-td-ci-pt-prompt') || 0);
      const pct = hit.getAttribute('data-td-ci-pt-pct') || '0';
      const cache = hit.getAttribute('data-td-ci-pt-cache');
      const dur = hit.getAttribute('data-td-ci-pt-dur');
      const ttft = hit.getAttribute('data-td-ci-pt-ttft');
      const parts = [
        (zh ? '请求 #' : 'Req #') + idx,
        formatCompactTokens(prompt) + ' tok (' + pct + '%)',
      ];
      if (cache !== '' && cache !== null) parts.push((zh ? '缓存 ' : 'Cache ') + cache + '%');
      if (dur !== '' && dur !== null && Number(dur) > 0) parts.push((zh ? '耗时 ' : 'Dur ') + formatMsSec(Number(dur)));
      if (ttft !== '' && ttft !== null && Number(ttft) > 0) parts.push('TTFT ' + formatMsSec(Number(ttft)));
      readout.textContent = parts.join(' · ');
    });

    document.body?.appendChild(modal);
    return modal;
  }

  async function openContextInspectorModal(forceRefresh = false) {
    if (stopped) return;
    ensureStyle();
    const modal = ensureContextInspectorModal();
    if (!inspectorOpen && document.body && document.body.style) {
      inspectorState.prevOverflow = document.body.style.overflow || '';
      document.body.style.overflow = 'hidden';
    }
    inspectorOpen = true;
    if (!inspectorState.data || forceRefresh) {
      inspectorState.loading = true;
    }
    modal.classList.add('is-open');
    renderContextInspectorModal();
    await fetchContextInspectorData(forceRefresh);
  }

  function closeContextInspectorModal() {
    if (!inspectorOpen) return;
    inspectorOpen = false;
    if (inspectorAbortCtrl) {
      try { inspectorAbortCtrl.abort(); } catch {}
      inspectorAbortCtrl = null;
    }
    if (inspectorState.focusCtrl) {
      try { inspectorState.focusCtrl.restoreFocus(); } catch {}
      inspectorState.focusCtrl = null;
    }
    if (document.body && document.body.style && inspectorState.prevOverflow !== null) {
      document.body.style.overflow = inspectorState.prevOverflow;
      inspectorState.prevOverflow = null;
    }
    const modal = document.getElementById(INSPECTOR_MODAL_ID);
    if (modal) modal.classList.remove('is-open');
  }

  /* ==================== 悬浮星图 Tooltip（260ms 延迟 + 视口避让） ==================== */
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
    const zh = isZhUi();
    const neko = zh && isNekoZh();
    tip.setAttribute('data-gk-td-scheme', resolveScheme());
    if (cell.hasAttribute('data-td-vel-label')) {
      const lbl = cell.getAttribute('data-td-vel-label') || '';
      const rate = Number(cell.getAttribute('data-td-vel-rate') || 0);
      const tok = Number(cell.getAttribute('data-td-vel-tok') || 0);
      const turns = Number(cell.getAttribute('data-td-vel-turns') || 0);
      const rateStr = formatVelocityRate(rate, velUnit);
      tip.textContent = zh
        ? (lbl + (neko ? ' · 猫速 ' : ' · 速率 ') + rateStr + ' · 消耗 ' + formatCompactTokens(tok) + ' tok · ' + turns + ' 轮')
        : (lbl + ' · Rate ' + rateStr + ' · ' + formatCompactTokens(tok) + ' tok · ' + turns + ' turns');
    } else {
      const date = cell.getAttribute('data-td-star-date') || '';
      const tok = Number(cell.getAttribute('data-td-star-tok') || 0);
      const turns = Number(cell.getAttribute('data-td-star-turns') || 0);
      const cache = Number(cell.getAttribute('data-td-star-cache') || 0);
      tip.textContent = zh
        ? (date + ' · ' + formatCompactTokens(tok) + ' tok · ' + turns + ' 轮 · ' + (neko ? '缓存折射 ' : '缓存 ') + cache + '%')
        : (date + ' · ' + formatCompactTokens(tok) + ' tok · ' + turns + ' turns · Cache ' + cache + '%');
    }
    tip.style.visibility = 'hidden';
    tip.style.display = 'block';
    positionTooltip(x, y, tip, cell);
    tip.style.visibility = 'visible';
  }

  function onStarHover(ev) {
    const cell = ev.target?.closest?.('[data-td-star-date], [data-td-vel-label]');
    if (!cell) return;
    if (activeTooltipCell === cell && ev.relatedTarget && cell.contains(ev.relatedTarget)) return;
    if (tooltipOpenTimer) {
      clearTimeout(tooltipOpenTimer);
      tooltipOpenTimer = 0;
    }
    activeTooltipCell = cell;
    lastTooltipPointer = { x: ev.clientX, y: ev.clientY };
    const delayMs = cell.hasAttribute('data-td-vel-label') ? 80 : TOOLTIP_OPEN_DELAY_MS;
    tooltipOpenTimer = setTimeout(() => {
      tooltipOpenTimer = 0;
      if (activeTooltipCell !== cell || !cell.isConnected) return;
      showTooltipForCell(cell, lastTooltipPointer.x, lastTooltipPointer.y);
    }, delayMs);
  }

  function onStarMove(ev) {
    lastTooltipPointer = { x: ev.clientX, y: ev.clientY };
    const tip = document.getElementById(TOOLTIP_ID);
    if (!tip || tip.style.display === 'none') return;
    positionTooltip(ev.clientX, ev.clientY, tip, activeTooltipCell);
  }

  function onStarLeave(ev) {
    const cell = ev.target?.closest?.('[data-td-star-date], [data-td-vel-label]');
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
    const rawAnchor = anchorEl && anchorEl.isConnected && anchorEl.getBoundingClientRect ? anchorEl.getBoundingClientRect() : null;
    const anchorRect = rawAnchor && rawAnchor.width > 0
      ? rawAnchor
      : { left: x, top: y, right: x, bottom: y, width: 0, height: 0 };
    const posFn = window.__GEMINEKO_OVERLAY_HELPERS__?.computeFloatingPosition || computeFloatingPosition;
    const pos = posFn({
      anchorRect,
      floatingRect: { width: tw, height: th },
      viewport: { width: vw, height: vh },
      preferredPlacement: 'top',
      offset: 8,
      padding: 8,
    });
    tip.style.left = pos.left + 'px';
    tip.style.top = pos.top + 'px';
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

  /* ==================== 范式实时热切 ==================== */
  function activateTelemetryPack(nextRendererRaw) {
    const nextR = normalizeTelemetryDeckRenderer(nextRendererRaw);
    const meta = PACK_META.find((p) => p.id === nextR) || PACK_META[0];
    const packId = meta.packId || 'official-td-holo-cone';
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
    if (nextR === 'archive-console') {
      closeMainPanel();
      void openSidecarTelemetryArchive();
    }
    ensureTriggerMounted();
    renderAllVisibleViews();
  }

  /* ==================== 未同步配额一键拉取引导 ==================== */
  function hasSyncedQuotaPct(snap) {
    if (!snap || typeof snap !== 'object') return false;
    if (snap.synced === false) return false;
    if (isFinitePct(snap.fiveHourRemainingPct) || isFinitePct(snap.weeklyRemainingPct)) return true;
    if (isFinitePct(snap.quotaRemainingPct) && Number(snap.quotaRemainingPct) > 0) return true;
    return false;
  }

  function findSettingsDialogEl() {
    const dialogs = document.querySelectorAll('[role="dialog"], .agy-overlay');
    for (let i = dialogs.length - 1; i >= 0; i -= 1) {
      const el = dialogs[i];
      if (!el || el.closest?.('[data-gk-td-injected="1"]')) continue;
      const txt = String(el.textContent || '');
      if (/(?:Search\s+settings|General|Models|搜索设置|偏好设置|常规|外观|归档管理|运行环境|通用|猫窝设置|提交反馈|提供反馈)/i.test(txt)) {
        return el;
      }
    }
    return null;
  }

  function clickModelsNavInSettings(dialogEl) {
    if (!dialogEl) return false;
    const candidates = dialogEl.querySelectorAll('button, [role="tab"], [role="button"], a, li');
    let fallbackModelEl = null;
    for (let i = 0; i < candidates.length; i += 1) {
      const el = candidates[i];
      if (!el || el.closest?.('[data-gk-td-injected="1"]')) continue;
      const t = String(el.textContent || '').replace(/\s+/g, ' ').trim();
      if (/^(?:模型与配额|模型与用量|用量与配额|用量|Models\s*&\s*Usage|Usage)$/i.test(t)) {
        try { el.click(); return true; } catch {}
      }
      if (!fallbackModelEl && /^(?:模型|Models)$/i.test(t)) {
        fallbackModelEl = el;
      }
    }
    if (fallbackModelEl) {
      try { fallbackModelEl.click(); return true; } catch {}
    }
    return false;
  }

  function closeSettingsDialog(dialogEl) {
    if (!dialogEl || !dialogEl.isConnected) return;
    const closeBtns = dialogEl.querySelectorAll('button');
    for (let i = 0; i < closeBtns.length; i += 1) {
      const b = closeBtns[i];
      const aria = String(b.getAttribute?.('aria-label') || '');
      const txt = String(b.textContent || '').trim();
      const hasXSvg = Boolean(b.querySelector?.('svg') && !txt);
      const rect = b.getBoundingClientRect?.();
      const dRect = dialogEl.getBoundingClientRect?.();
      const isTopRight = Boolean(rect && dRect && rect.right >= dRect.right - 64 && rect.top <= dRect.top + 64);
      if (/close|关闭/i.test(aria) || txt === '✕' || txt === '×' || (hasXSvg && isTopRight)) {
        try { b.click(); return; } catch {}
      }
    }
    try {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true }));
    } catch {}
  }

  async function triggerNativeQuotaSync() {
    if (syncingQuota || stopped) return;
    syncingQuota = true;
    renderAllVisibleViews();
    let openedSettingsByUs = false;
    let settingsDialog = null;
    try {
      // 1. 优先通过 Sidecar 后台直连 LanguageServer RPC 拉取最新配额（无需强弹设置窗口）
      const serverOrigin = resolveServerOrigin();
      if (serverOrigin) {
        try {
          const headers = { 'Content-Type': 'application/json' };
          if (ctx.token) headers['X-Sidecar-Token'] = ctx.token;
          const rpcRes = await fetch(serverOrigin + '/api/telemetry/quota/refresh', {
            method: 'POST',
            headers,
            body: '{}',
          });
          if (rpcRes.ok) {
            const rpcJson = await rpcRes.json().catch(() => null);
            if (rpcJson?.refreshed && rpcJson?.quota?.synced) {
              await fetchOverview(false);
              ctx.showSpeechBubble?.('✨ 已通过后台 RPC 实时同步官方双池配额喵！', 2400);
              return;
            }
          }
        } catch {}
      }

      // 2. 后台 RPC 暂不可用时，回退到本地 DOM 扫描与原生设置弹窗抓取
      let snap = window.__geminekoVoice?.scanQuotaNow?.();
      if (hasSyncedQuotaPct(snap)) {
        await fetchOverview(true);
        ctx.showSpeechBubble?.('✨ 已成功同步官方 5h / 周配额快照喵！', 2400);
        return;
      }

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
        settingsDialog = findSettingsDialogEl();
        if (!settingsDialog) {
          const settingsBtn = document.querySelector('[data-testid="settings-button"]');
          if (settingsBtn) {
            try {
              settingsBtn.click();
              triggeredNative = true;
              openedSettingsByUs = true;
            } catch {}
          }
        } else {
          triggeredNative = true;
        }
      }

      if (!triggeredNative) {
        ctx.showSpeechBubble?.('✦ 打开 Antigravity「设置 → 模型」或配额弹窗即可自动捕获快照喵~', 3600);
      }

      let clickedModels = false;
      for (const waitMs of [220, 380, 750, 1200]) {
        await new Promise((r) => setTimeout(r, waitMs));
        if (stopped) return;
        if (!clickedModels) {
          settingsDialog = findSettingsDialogEl() || settingsDialog;
          if (settingsDialog) {
            clickedModels = clickModelsNavInSettings(settingsDialog);
            if (clickedModels) continue;
          }
        }
        snap = window.__geminekoVoice?.scanQuotaNow?.();
        if (hasSyncedQuotaPct(snap)) {
          if (openedSettingsByUs && settingsDialog) {
            closeSettingsDialog(settingsDialog);
          }
          await fetchOverview(true);
          ctx.showSpeechBubble?.('✨ 官方双池配额已同步入库喵！', 2400);
          return;
        }
      }
      if (openedSettingsByUs && settingsDialog) {
        closeSettingsDialog(settingsDialog);
      }
      await fetchOverview(true);
    } finally {
      syncingQuota = false;
      renderAllVisibleViews();
    }
  }

  /* ==================== 全息光学战报 PNG 导出 ==================== */
  function renderBattleReportCanvas(m, scheme) {
    return renderHoloBattleReportCanvas(m, scheme, canvasPerf);
  }

  async function exportBattleReportPng(mode, btnEl) {
    const m = normalizedModel || buildNormalizedModel();
    const canvas = renderBattleReportCanvas(m, resolveScheme());
    if (!canvas) return;
    const d = new Date();
    const fname = 'gemineko-holo-telemetry-' + d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0') + '.png';

    const flashBtn = (label) => {
      if (!btnEl) return;
      const orig = btnEl.dataset.origLabel || btnEl.textContent;
      btnEl.dataset.origLabel = orig;
      btnEl.textContent = btnEl.classList?.contains?.('is-icon') ? '✓' : label;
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
          flashBtn('✓ 已复制');
          ctx.showSpeechBubble?.('📋 全息光学战报图已复制到剪贴板喵～', 2400);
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
      flashBtn(mode === 'copy' ? '✓ 已存PNG' : '✓ 已下载');
      ctx.showSpeechBubble?.('📸 全息战报 PNG 已导出喵～', 2200);
    } catch {}
  }

  /* ==================== 轻量数据拉取（仅展开/锁相时轮询，后台零空转） ==================== */
  function scheduleNextPoll() {
    if (pollTimer) { clearTimeout(pollTimer); pollTimer = null; }
    if (stopped || document.hidden || resolveRenderer() === 'native') return;
    if (!panelOpen && !pinOpen) return;
    pollTimer = setTimeout(() => {
      pollTimer = null;
      void fetchOverview(false);
    }, 15_000);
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
      const params = [];
      if (convId) params.push('conversationId=' + encodeURIComponent(convId));
      if (force) params.push('refresh=1');
      const qs = params.length ? ('?' + params.join('&')) : '';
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
          const cacheSig = String(data.generatedAt || '') + '|' + String(data.today?.totalTokens || 0) + '|' + String(data.quota?.observedAtMs || 0);
          if (cacheSig !== lastPersistedCacheSig) {
            lastPersistedCacheSig = cacheSig;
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
              velocity: data.velocity || null,
            };
            localStorage.setItem(CACHE_KEY, JSON.stringify(compactCache));
          }
        } catch {}
      }
    } catch {
      if (stopped) return;
      isOffline = true;
      loadState = 'offline';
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
    renderPinBeacon();
  }

  function teardownAllInjectedUi() {
    cancelHoverOpen();
    cancelHoverClose();
    closeContextInspectorModal();
    panelOpen = false;
    panelPinned = false;
    ribbonGearOpen = false;
    archiveDrawerOpen = false;
    activeNebulaNode = null;
    lastBeamGeom = null;
    lastPanelModeKey = '';
    lastPanelRenderSig = '';
    if (panelCloseTimer) { clearTimeout(panelCloseTimer); panelCloseTimer = 0; }
    if (parallaxRaf) { cancelAnimationFrame(parallaxRaf); parallaxRaf = 0; }
    coneCanvasEngine.stop();
    beamCanvasEngine.destroy();
    hideTooltip();
    restoreNativeIndicator();
    if (ribbonResizeObserver) { try { ribbonResizeObserver.disconnect(); } catch {} ribbonResizeObserver = null; }
    ribbonObservedEl = null;
    for (const id of [TRIGGER_ID, PANEL_ID, BEAM_CANVAS_ID, PIN_ID, ARCHIVE_DRAWER_ID, INSPECTOR_MODAL_ID, TOOLTIP_ID, STYLE_ID, ...LEGACY_IDS]) {
      const el = document.getElementById(id);
      if (el) el.remove();
    }
    if (pollTimer) { clearTimeout(pollTimer); pollTimer = null; }
  }

  /* ==================== 全局事件监听 ==================== */
  function onDocPointerMove(ev) {
    if (stopped || !panelOpen || panelPinned || prismDragging) return;
    const t = ev.target;
    if (t && typeof t.closest === 'function') {
      if (t.closest('#' + PANEL_ID) || t.closest('#' + TRIGGER_ID)) {
        cancelHoverClose();
        return;
      }
    }
    if (isPointInBeamCorridor(ev.clientX, ev.clientY)) {
      cancelHoverClose();
    } else if (!hoverCloseTimer) {
      scheduleHoverClose(320);
    }
  }

  function onDocClickOutside(ev) {
    if (stopped || !panelOpen || inspectorOpen) return;
    const t = ev.target;
    if (!t || typeof t.closest !== 'function') return;
    if (t.closest('#' + PANEL_ID) || t.closest('#' + TRIGGER_ID) || t.closest('#' + PIN_ID) || t.closest('#' + INSPECTOR_MODAL_ID)) return;
    closeMainPanel();
  }

  function onKeyDown(ev) {
    if (stopped || ev.key !== 'Escape') return;
    if (inspectorOpen) {
      closeContextInspectorModal();
    } else if (panelOpen) {
      closeMainPanel();
    } else if (archiveDrawerOpen) {
      closeArchiveDrawer();
    }
  }

  function onVisibilityChange() {
    if (stopped) return;
    coneCanvasEngine.syncRun();
    beamCanvasEngine.syncRun();
    if (document.hidden) {
      if (pollTimer) { clearTimeout(pollTimer); pollTimer = null; }
      if (fetchAbortCtrl) { try { fetchAbortCtrl.abort(); } catch {} fetchAbortCtrl = null; }
    } else if (resolveRenderer() !== 'native') {
      void fetchOverview(false);
    }
  }

  function onWindowFocusChange() {
    if (stopped) return;
    coneCanvasEngine.syncRun();
    beamCanvasEngine.syncRun();
  }

  function onResize() {
    if (stopped || resolveRenderer() === 'native') return;
    const trig = document.getElementById(TRIGGER_ID);
    if (trig) syncRibbonTier(trig);
    if (panelOpen) {
      beamCanvasEngine.resize();
      positionMainPanel(null, true);
    }
    if (pinOpen) renderPinBeacon();
  }

  document.addEventListener('pointermove', onDocPointerMove, { passive: true });
  document.addEventListener('click', onDocClickOutside, true);
  window.addEventListener('keydown', onKeyDown, true);
  document.addEventListener('visibilitychange', onVisibilityChange);
  window.addEventListener('focus', onWindowFocusChange);
  window.addEventListener('blur', onWindowFocusChange);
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
      attributeFilter: ['data-gk-scheme', 'data-gk-has-browser-hole', 'data-gk-motion', 'class'],
    });
  }

  // 初次挂载与轻拉取
  buildNormalizedModel();
  if (resolveRenderer() !== 'native') {
    ensureTriggerMounted();
    renderPinBeacon();
    mountCheckTimer = setTimeout(() => {
      mountCheckTimer = null;
      if (!stopped && resolveRenderer() !== 'native') {
        ensureTriggerMounted();
        renderPinBeacon();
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
      if (resolveRenderer() !== 'native') {
        if (!panelOpen && !pinOpen && normalizedModel && normalizedModel.current) {
          // 面板与浮标均关闭时走轻量快速路径：只更新右上角百分比、角色与流式态，跳过全量热力图/角色排序重算
          const nextRole = String(act.role || normalizedModel.current.role || 'neon').toLowerCase();
          normalizedModel.current.role = ROLE_META[nextRole] ? nextRole : normalizedModel.current.role;
          normalizedModel.current.streaming = nowStreaming;
          const actUsed = Number(act.contextTokens ?? act.usedTokens);
          const actLimit = Number(act.contextLimit);
          if (Number.isFinite(actLimit) && actLimit > 0) normalizedModel.current.contextLimit = actLimit;
          if (Number.isFinite(actUsed) && actUsed >= 0) normalizedModel.current.usedTokens = actUsed;
          let ratio = Number(act.tokenRatio ?? act.contextRatio);
          if (!Number.isFinite(ratio) || ratio < 0) {
            ratio = normalizedModel.current.contextLimit > 0 ? (normalizedModel.current.usedTokens / normalizedModel.current.contextLimit) : 0;
          }
          ratio = Math.max(0, Math.min(1, ratio));
          normalizedModel.current.contextRatio = ratio;
          normalizedModel.current.contextPct = Math.round(ratio * 100);
          const q = normalizedModel.quota || {};
          normalizedModel.isAlert = Boolean(
            normalizedModel.current.contextPct >= 85 ||
            (q.synced && q.effectiveRemainingPct !== null && q.effectiveRemainingPct <= 20)
          );
          renderTriggerContent();
        } else {
          buildNormalizedModel();
          renderTriggerContent();
          if (panelOpen) renderMainPanel();
          if (pinOpen) renderPinBeacon();
        }
      }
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
      if (pinOpen) renderPinBeacon();
      if (panelOpen) positionMainPanel();
    },
    onQuotaUpdated(nextQuota) {
      if (stopped || !nextQuota || typeof nextQuota !== 'object') return;
      overviewRaw = {
        ...(overviewRaw && typeof overviewRaw === 'object' ? overviewRaw : {}),
        quota: nextQuota,
        generatedAt: Date.now(),
      };
      isOffline = false;
      loadState = 'ready';
      buildNormalizedModel();
      if (resolveRenderer() !== 'native') {
        renderAllVisibleViews();
      }
    },
    onRouteChange() {
      if (stopped || resolveRenderer() === 'native') return;
      ensureTriggerMounted();
      renderPinBeacon();
      void fetchOverview(true);
    },
    unmount() {
      stopped = true;
      if (pollTimer) { clearTimeout(pollTimer); pollTimer = null; }
      if (mountCheckTimer) { clearTimeout(mountCheckTimer); mountCheckTimer = null; }
      if (turnDebounceTimer) { clearTimeout(turnDebounceTimer); turnDebounceTimer = null; }
      if (copyFeedbackTimer) { clearTimeout(copyFeedbackTimer); copyFeedbackTimer = null; }
      if (prismDragResetTimer) { clearTimeout(prismDragResetTimer); prismDragResetTimer = 0; }
      if (pinDragResetTimer) { clearTimeout(pinDragResetTimer); pinDragResetTimer = 0; }
      if (tooltipOpenTimer) { clearTimeout(tooltipOpenTimer); tooltipOpenTimer = 0; }
      if (panelCloseTimer) { clearTimeout(panelCloseTimer); panelCloseTimer = 0; }
      lastPositionedGeom = null;
      cancelHoverOpen();
      cancelHoverClose();
      if (parallaxRaf) { cancelAnimationFrame(parallaxRaf); parallaxRaf = 0; }
      if (fetchAbortCtrl) { try { fetchAbortCtrl.abort(); } catch {} fetchAbortCtrl = null; }
      if (schemeObserver) { schemeObserver.disconnect(); schemeObserver = null; }
      if (ribbonResizeObserver) { try { ribbonResizeObserver.disconnect(); } catch {} ribbonResizeObserver = null; }
      ribbonObservedEl = null;
      document.removeEventListener('pointermove', onDocPointerMove);
      document.removeEventListener('click', onDocClickOutside, true);
      window.removeEventListener('keydown', onKeyDown, true);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('focus', onWindowFocusChange);
      window.removeEventListener('blur', onWindowFocusChange);
      window.removeEventListener('resize', onResize);
      teardownAllInjectedUi();
      try {
        document.documentElement?.removeAttribute?.('data-gk-telemetry-deck');
        document.documentElement?.removeAttribute?.('data-gk-slot-telemetry-deck');
        document.documentElement?.removeAttribute?.('data-gk-td-corner-star');
      } catch {}
    },
  };
}
`;
}
