/**
 * @file Gemineko Hive 侧边栏「高定光学主题商店 × 精细主题工坊」前端控制器。
 * 在打包阶段通过 build-bundle.mjs 内联至 dist/gemineko-hive.js。
 */
import { ONBOARDING_DEFAULTS, ONBOARDING_STATES, createOnboardingFsm } from './onboarding-fsm.mjs';

function escWorkshopHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const TELEMETRY_CACHE_KEY = 'gemineko_telemetry_cache_v1';

const TELEMETRY_ROLE_META = {
  neon: { id: 'neon', name: 'Neon', title: '霓虹喵', color: '#38BDF8', icon: '✦' },
  hydrogen: { id: 'hydrogen', name: 'Hydrogen', title: '氢氢喵', color: '#A78BFA', icon: '⚛' },
  helium: { id: 'helium', name: 'Helium', title: '氦气喵', color: '#22D3EE', icon: '🫧' },
  carbon: { id: 'carbon', name: 'Carbon', title: '碳碳喵', color: '#F59E0B', icon: '◈' },
  claude: { id: 'claude', name: 'Claude', title: '克劳德喵', color: '#F472B6', icon: '✿' },
  gpt: { id: 'gpt', name: 'GPT', title: '索尔喵', color: '#10B981', icon: '◎' },
};
const TELEMETRY_ROLE_ORDER = ['neon', 'hydrogen', 'helium', 'carbon', 'claude', 'gpt'];

function formatCompactTokens(val) {
  const n = Number(val);
  if (!Number.isFinite(n) || n < 0) return '—';
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}k`;
  return String(Math.round(n));
}

function formatUsd(val, fallbackText = '—') {
  if (val === null || val === undefined || val === '') return fallbackText;
  const n = Number(val);
  if (!Number.isFinite(n) || n < 0) return fallbackText;
  if (n === 0) return '$0.00';
  if (n < 0.01) return `$${n.toFixed(4)}`;
  if (n < 1000) return `$${n.toFixed(2)}`;
  return `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function formatThinkingBadge(level) {
  const k = String(level || '').toLowerCase();
  const map = {
    minimal: '极低',
    low: '低',
    medium: '中',
    high: '高',
    xhigh: '极高',
    max: '最高',
    none: '关闭',
    default: '标准',
  };
  return map[k] || (k ? k : '标准');
}

function formatDurationShort(ms) {
  const n = Number(ms);
  if (!Number.isFinite(n) || n <= 0) return '—';
  const totalMin = Math.max(1, Math.round(n / 60_000));
  const days = Math.floor(totalMin / 1440);
  const hrs = Math.floor((totalMin % 1440) / 60);
  const mins = totalMin % 60;
  if (days > 0) return `${days}d ${hrs}h`;
  if (hrs > 0) return `${hrs}h ${mins}m`;
  return `${mins}m`;
}

function formatPctOrPending(pct, synced) {
  if (!synced || pct === null || pct === undefined || !Number.isFinite(Number(pct))) return '待同步';
  return `${Math.max(0, Math.min(100, Math.round(Number(pct))))}%`;
}

function toFiniteOrNull(val) {
  if (val === null || val === undefined || val === '') return null;
  const n = Number(val);
  return Number.isFinite(n) ? n : null;
}

function normalizePctValue(raw) {
  const n = toFiniteOrNull(raw);
  if (n === null) return null;
  return Math.max(0, Math.min(100, Math.round(n > 0 && n <= 1 ? n * 100 : n)));
}

export function normalizeTelemetryOverview(overview, dailyRes, archiveRes = null) {
  const ov = overview && typeof overview === 'object' ? overview : {};
  const cur = ov.current && typeof ov.current === 'object' ? ov.current : {};
  const q = ov.quota && typeof ov.quota === 'object' ? ov.quota : {};
  const td = ov.today && typeof ov.today === 'object' ? ov.today : {};
  const tw = ov.thisWeek && typeof ov.thisWeek === 'object' ? ov.thisWeek : {};
  const tm = ov.thisMonth && typeof ov.thisMonth === 'object' ? ov.thisMonth : {};
  const at = ov.allTime && typeof ov.allTime === 'object' ? ov.allTime : {};
  const kpiRaw = ov.summaryKpis && typeof ov.summaryKpis === 'object' ? ov.summaryKpis : {};

  const usedTok = Math.max(0, Number(cur.contextTokens ?? cur.usedTokens ?? 0) || 0);
  const limitTok = Math.max(1, Number(cur.contextLimit ?? cur.limitTokens ?? 500_000) || 500_000);
  const rawRatio = toFiniteOrNull(cur.contextRatio ?? cur.tokenRatio);
  const ctxPct = cur.contextPct !== undefined && cur.contextPct !== null
    ? Math.max(0, Math.min(100, Math.round(Number(cur.contextPct) || 0)))
    : Math.max(0, Math.min(100, Math.round((rawRatio !== null ? rawRatio : usedTok / limitTok) * 100)));
  const curInput = Math.max(0, Number(cur.inputTokens ?? 0) || 0);
  const curCache = Math.max(0, Number(cur.cacheReadTokens ?? 0) || 0);
  const curHitPct = normalizePctValue(cur.cacheHitPct ?? cur.cacheHitRate ?? cur.cacheRatio)
    ?? (curInput + curCache > 0 ? Math.round((curCache / (curInput + curCache)) * 100) : 0);
  const curSavedPct = normalizePctValue(cur.savedPct ?? cur.savedRatio) ?? curHitPct;

  const activeGroup = String(q.activeGroup || cur.quotaGroup || 'gemini');
  const groups = q.groups && typeof q.groups === 'object' ? q.groups : {};
  const activePool = (groups[activeGroup] && typeof groups[activeGroup] === 'object')
    ? groups[activeGroup]
    : (Object.values(groups)[0] || {});
  const fiveHourRaw = toFiniteOrNull(q.fiveHourRemainingPct ?? activePool.fiveHourRemainingPct);
  const weeklyRaw = toFiniteOrNull(q.weeklyRemainingPct ?? activePool.weeklyRemainingPct);
  const effRaw = toFiniteOrNull(q.effectiveRemainingPct ?? activePool.effectiveRemainingPct);
  const hasAnyPct = fiveHourRaw !== null || weeklyRaw !== null || effRaw !== null;
  const synced = q.synced === true && hasAnyPct;
  const fiveHourPct = synced && fiveHourRaw !== null ? Math.max(0, Math.min(100, Math.round(fiveHourRaw))) : null;
  const weeklyPct = synced && weeklyRaw !== null ? Math.max(0, Math.min(100, Math.round(weeklyRaw))) : null;
  const effectivePct = synced && effRaw !== null
    ? Math.max(0, Math.min(100, Math.round(effRaw)))
    : (synced ? Math.min(...[fiveHourPct, weeklyPct].filter((v) => v !== null)) : null);
  const nowMs = Date.now();
  const fiveHourResetAtMs = Number(q.fiveHourResetAtMs ?? activePool.fiveHourResetAtMs ?? 0) || 0;
  const weeklyResetAtMs = Number(q.weeklyResetAtMs ?? activePool.weeklyResetAtMs ?? 0) || 0;
  const resetAtMs = Number(q.resetAtMs ?? activePool.resetAtMs ?? (fiveHourResetAtMs || weeklyResetAtMs)) || 0;
  const etaMs = toFiniteOrNull(q.etaMs ?? activePool.etaMs);
  const fiveHourEtaMs = toFiniteOrNull(q.fiveHourEtaMs ?? activePool.fiveHourEtaMs);
  const weeklyEtaMs = toFiniteOrNull(q.weeklyEtaMs ?? activePool.weeklyEtaMs);
  const quotaLow = synced && (q.state === 'low' || (effectivePct !== null && effectivePct <= 20));

  const tdInput = Math.max(0, Number(td.inputTokens ?? 0) || 0);
  const tdOutput = Math.max(0, Number(td.outputTokens ?? 0) || 0);
  const tdCache = Math.max(0, Number(td.cacheReadTokens ?? 0) || 0);
  const tdCacheWrite = Math.max(0, Number(td.cacheWriteTokens ?? 0) || 0);
  const tdTotal = Math.max(0, Number(td.totalTokens ?? (tdInput + tdOutput + tdCache + tdCacheWrite)) || 0);
  const tdHitPct = normalizePctValue(td.cacheHitPct ?? td.cacheHitRate ?? td.cacheRatio)
    ?? (tdInput + tdCache + tdCacheWrite > 0 ? Math.round((tdCache / (tdInput + tdCache + tdCacheWrite)) * 100) : 0);

  const rawRoles = Array.isArray(ov.roles)
    ? ov.roles
    : TELEMETRY_ROLE_ORDER.map((id) => ({ role: id, ...(ov.roles && typeof ov.roles === 'object' ? ov.roles[id] : {}) }));
  const roleMap = new Map();
  for (const id of TELEMETRY_ROLE_ORDER) {
    roleMap.set(id, { ...TELEMETRY_ROLE_META[id], turns: 0, tokens: 0, cacheReadTokens: 0, favoriteTool: '', isMvp: false });
  }
  for (const item of rawRoles) {
    if (!item || typeof item !== 'object') continue;
    const id = String(item.role || item.id || '').toLowerCase();
    const meta = TELEMETRY_ROLE_META[id] || { id, name: item.name || id, title: item.title || id, color: '#8B5CF6', icon: '✦' };
    roleMap.set(id, {
      ...meta,
      turns: Math.max(0, Number(item.turns ?? item.rounds ?? 0) || 0),
      tokens: Math.max(0, Number(item.tokens ?? item.totalTokens ?? 0) || 0),
      cacheReadTokens: Math.max(0, Number(item.cacheReadTokens ?? 0) || 0),
      favoriteTool: String(item.favoriteTool || item.topTool || ''),
      sharePct: toFiniteOrNull(item.sharePct),
      isMvp: Boolean(item.isMvp),
    });
  }
  const roles = [...roleMap.values()].sort((a, b) => (b.tokens - a.tokens) || (b.turns - a.turns));
  const totalRoleTokens = roles.reduce((s, r) => s + r.tokens, 0);
  const totalRoleTurns = roles.reduce((s, r) => s + r.turns, 0);
  for (const r of roles) {
    if (r.sharePct === null) {
      r.sharePct = totalRoleTokens > 0
        ? Math.round((r.tokens / totalRoleTokens) * 100)
        : (totalRoleTurns > 0 ? Math.round((r.turns / totalRoleTurns) * 100) : 0);
    }
  }
  const hasExplicitMvp = roles.some((r) => r.isMvp);
  if (!hasExplicitMvp && roles[0] && (roles[0].tokens > 0 || roles[0].turns > 0)) {
    roles[0].isMvp = true;
  }
  const mvpRole = roles.find((r) => r.isMvp) || (roles[0] && (roles[0].tokens > 0 || roles[0].turns > 0) ? roles[0] : null);

  const dailyRaw = Array.isArray(dailyRes?.days)
    ? dailyRes.days
    : (Array.isArray(dailyRes?.daily)
      ? dailyRes.daily
      : (Array.isArray(dailyRes?.daily30d)
        ? dailyRes.daily30d
        : (Array.isArray(dailyRes) ? dailyRes : (Array.isArray(ov.daily30d) ? ov.daily30d : []))));
  const daily30d = dailyRaw.slice(-30).map((d) => {
    const inp = Math.max(0, Number(d?.inputTokens ?? 0) || 0);
    const outp = Math.max(0, Number(d?.outputTokens ?? 0) || 0);
    const cr = Math.max(0, Number(d?.cacheReadTokens ?? 0) || 0);
    const cw = Math.max(0, Number(d?.cacheWriteTokens ?? 0) || 0);
    const tot = Math.max(0, Number(d?.totalTokens ?? (inp + outp + cr + cw)) || 0);
    const hit = normalizePctValue(d?.cacheHitPct ?? d?.cacheHitRate)
      ?? (inp + cr + cw > 0 ? Math.round((cr / (inp + cr + cw)) * 100) : 0);
    return {
      key: String(d?.date || ''),
      label: String(d?.date?.slice(5) || d?.date || ''),
      date: String(d?.date || ''),
      startDate: String(d?.date || ''),
      endDate: String(d?.date || ''),
      totalTokens: tot,
      cacheReadTokens: cr,
      cacheWriteTokens: cw,
      estimatedUsd: Math.max(0, Number(d?.estimatedUsd ?? 0) || 0),
      turns: Math.max(0, Number(d?.turns ?? d?.rounds ?? 0) || 0),
      cacheHitPct: hit,
    };
  });

  const rawArc = (archiveRes && typeof archiveRes === 'object' ? archiveRes : null) ||
    (ov.historyBuckets && typeof ov.historyBuckets === 'object' ? ov.historyBuckets : null);
  const archiveBucketsRaw = Array.isArray(rawArc?.buckets) ? rawArc.buckets : daily30d;
  const archiveBuckets = archiveBucketsRaw.map((b) => {
    const inp = Math.max(0, Number(b?.inputTokens ?? 0) || 0);
    const outp = Math.max(0, Number(b?.outputTokens ?? 0) || 0);
    const cr = Math.max(0, Number(b?.cacheReadTokens ?? 0) || 0);
    const cw = Math.max(0, Number(b?.cacheWriteTokens ?? 0) || 0);
    const tot = Math.max(0, Number(b?.totalTokens ?? (inp + outp + cr + cw)) || 0);
    const hit = normalizePctValue(b?.cacheHitPct ?? b?.cacheHitRate)
      ?? (inp + cr + cw > 0 ? Math.round((cr / (inp + cr + cw)) * 100) : 0);
    return {
      key: String(b?.key || b?.date || ''),
      label: String(b?.label || b?.date?.slice(5) || b?.date || ''),
      date: String(b?.date || b?.startDate || ''),
      startDate: String(b?.startDate || b?.date || ''),
      endDate: String(b?.endDate || b?.date || ''),
      totalTokens: tot,
      cacheReadTokens: cr,
      cacheWriteTokens: cw,
      turns: Math.max(0, Number(b?.turns ?? 0) || 0),
      cacheHitPct: hit,
      estimatedUsd: Math.max(0, Number(b?.estimatedUsd ?? 0) || 0),
    };
  });

  const modelBreakdownRaw = Array.isArray(rawArc?.modelBreakdown)
    ? rawArc.modelBreakdown
    : (Array.isArray(ov.modelBreakdown) ? ov.modelBreakdown : []);
  const modelBreakdown = modelBreakdownRaw.map((item) => {
    const uncachedInput = Math.max(0, Number(item?.uncachedInput ?? item?.inputTokens ?? 0) || 0);
    const cacheRead = Math.max(0, Number(item?.cacheRead ?? item?.cacheReadTokens ?? 0) || 0);
    const cacheWrite = Math.max(0, Number(item?.cacheWrite ?? item?.cacheWriteTokens ?? 0) || 0);
    const output = Math.max(0, Number(item?.output ?? item?.outputTokens ?? 0) || 0);
    const totalTokens = Math.max(0, Number(item?.totalTokens ?? (uncachedInput + cacheRead + cacheWrite + output)) || 0);
    const totalIn = uncachedInput + cacheRead + cacheWrite;
    const hitPct = normalizePctValue(item?.cacheHitPct ?? item?.cacheHitRate)
      ?? (totalIn > 0 ? Math.round((cacheRead / totalIn) * 100) : 0);
    const modelId = String(item?.modelId || 'unknown');
    const thinkingLevel = String(item?.thinkingLevel || 'default');
    return {
      modelId,
      displayName: String(item?.displayName || modelId),
      thinkingLevel,
      filterKey: `${modelId}::${thinkingLevel}`,
      role: String(item?.role || 'neon'),
      turns: Math.max(0, Number(item?.turns ?? 0) || 0),
      uncachedInput,
      cacheRead,
      cacheWrite,
      output,
      totalTokens,
      cacheHitPct: hitPct,
      estimatedUsd: Math.max(0, Number(item?.estimatedUsd ?? 0) || 0),
    };
  });

  const summaryKpis = {
    todayTokens: Math.max(0, Number(kpiRaw.todayTokens ?? tdTotal) || 0),
    todayUsd: Math.max(0, Number(kpiRaw.todayUsd ?? td.estimatedUsd ?? 0) || 0),
    weekTokens: Math.max(0, Number(kpiRaw.weekTokens ?? tw.totalTokens ?? 0) || 0),
    weekUsd: Math.max(0, Number(kpiRaw.weekUsd ?? tw.estimatedUsd ?? 0) || 0),
    monthTokens: Math.max(0, Number(kpiRaw.monthTokens ?? tm.totalTokens ?? 0) || 0),
    monthUsd: Math.max(0, Number(kpiRaw.monthUsd ?? tm.estimatedUsd ?? 0) || 0),
    totalTokens: Math.max(0, Number(kpiRaw.totalTokens ?? at.totalTokens ?? 0) || 0),
    totalUsd: Math.max(0, Number(kpiRaw.totalUsd ?? at.estimatedUsd ?? 0) || 0),
    totalCacheWriteTokens: Math.max(0, Number(kpiRaw.totalCacheWriteTokens ?? at.cacheWriteTokens ?? 0) || 0),
    weightedUsdPerMillion: Math.max(0, Number(kpiRaw.weightedUsdPerMillion ?? 0) || 0),
    predictedWeeklyQuotaUsd: toFiniteOrNull(kpiRaw.predictedWeeklyQuotaUsd),
  };

  const rawHeat = ov.heatmap18w;
  const flatHeat = Array.isArray(rawHeat?.weeks)
    ? rawHeat.weeks.flat()
    : (Array.isArray(rawHeat?.days)
      ? rawHeat.days
      : (Array.isArray(rawHeat) ? (Array.isArray(rawHeat[0]) ? rawHeat.flat() : rawHeat) : []));
  const heatDays = flatHeat.slice(-126).map((cell) => ({
    date: String(cell?.date || ''),
    totalTokens: Math.max(0, Number(cell?.totalTokens ?? cell?.tokens ?? 0) || 0),
    turns: Math.max(0, Number(cell?.turns ?? cell?.count ?? 0) || 0),
    cacheHitPct: normalizePctValue(cell?.cacheHitPct ?? cell?.cacheHitRate) ?? 0,
    level: Math.max(0, Math.min(4, Math.round(Number(cell?.level ?? 0) || 0))),
  }));
  while (heatDays.length < 126) {
    heatDays.unshift({ date: '', totalTokens: 0, turns: 0, cacheHitPct: 0, level: 0 });
  }
  const maxHeatTok = Math.max(1, ...heatDays.map((d) => d.totalTokens));
  for (const d of heatDays) {
    if (d.level === 0 && d.totalTokens > 0) {
      const ratio = d.totalTokens / maxHeatTok;
      d.level = ratio >= 0.72 ? 4 : (ratio >= 0.44 ? 3 : (ratio >= 0.18 ? 2 : 1));
    }
  }

  const topSessions = (Array.isArray(ov.topSessions) ? ov.topSessions : []).slice(0, 8).map((s) => {
    const sUsed = Math.max(0, Number(s?.contextTokens ?? s?.usedTokens ?? 0) || 0);
    const sLim = Math.max(1, Number(s?.contextLimit ?? s?.limitTokens ?? 500_000) || 500_000);
    const sPct = s?.contextPct !== undefined && s?.contextPct !== null
      ? Math.max(0, Math.min(100, Math.round(Number(s.contextPct) || 0)))
      : Math.max(0, Math.min(100, Math.round((sUsed / sLim) * 100)));
    const sRole = String(s?.role || 'neon').toLowerCase();
    return {
      conversationId: String(s?.conversationId || s?.id || ''),
      title: String(s?.title || s?.label || s?.conversationId || '未命名星轨会话'),
      model: String(s?.model || 'gemini-4-neon'),
      role: TELEMETRY_ROLE_META[sRole] ? sRole : 'neon',
      contextTokens: sUsed,
      contextLimit: sLim,
      contextPct: sPct,
      totalTokens: Math.max(0, Number(s?.totalTokens ?? sUsed) || 0),
      turns: Math.max(0, Number(s?.turns ?? 0) || 0),
      checkpointStep: Math.max(0, Number(s?.checkpointStep ?? 0) || 0),
    };
  });

  return {
    generatedAt: ov.generatedAt || new Date().toISOString(),
    current: {
      conversationId: String(cur.conversationId || ''),
      model: String(cur.model || 'gemini-4-neon'),
      role: TELEMETRY_ROLE_META[String(cur.role || '').toLowerCase()] ? String(cur.role).toLowerCase() : 'neon',
      contextTokens: usedTok,
      contextLimit: limitTok,
      contextPct: ctxPct,
      checkpointStep: Math.max(0, Number(cur.checkpointStep ?? 0) || 0),
      lastTurnTokens: Math.max(0, Number(cur.lastTurnTokens ?? cur.turnDeltaTokens ?? 0) || 0),
      cacheReadTokens: curCache,
      cacheHitPct: curHitPct,
      savedPct: curSavedPct,
      active: Boolean(cur.active),
    },
    quota: {
      synced,
      planTier: String(q.planTier || 'unknown'),
      aiCredits: toFiniteOrNull(q.aiCredits),
      activeGroup,
      fiveHourPct,
      weeklyPct,
      effectivePct,
      fiveHourResetInMs: fiveHourResetAtMs > nowMs ? fiveHourResetAtMs - nowMs : 0,
      weeklyResetInMs: weeklyResetAtMs > nowMs ? weeklyResetAtMs - nowMs : 0,
      resetInMs: resetAtMs > nowMs ? resetAtMs - nowMs : 0,
      etaMs,
      fiveHourEtaMs,
      weeklyEtaMs,
      low: quotaLow,
      groups,
      observedAtMs: Number(q.observedAtMs || 0) || 0,
    },
    today: {
      turns: Math.max(0, Number(td.turns ?? td.rounds ?? 0) || 0),
      totalTokens: tdTotal,
      cacheReadTokens: tdCache,
      cacheWriteTokens: tdCacheWrite,
      cacheHitPct: tdHitPct,
      estimatedUsd: Math.max(0, Number(td.estimatedUsd ?? 0) || 0),
      sessionsCount: Math.max(0, Number(td.sessionsCount ?? td.activeSessions ?? 0) || 0),
    },
    summaryKpis,
    modelBreakdown,
    archive: {
      granularity: String(rawArc?.granularity || 'day'),
      offset: Math.max(0, Number(rawArc?.offset ?? 0) || 0),
      year: Number(rawArc?.year || new Date().getFullYear()),
      availableYears: Array.isArray(rawArc?.availableYears) && rawArc.availableYears.length
        ? rawArc.availableYears
        : [new Date().getFullYear()],
      canGoNewer: Boolean(rawArc?.canGoNewer),
      canGoOlder: Boolean(rawArc?.canGoOlder),
      windowStartDate: String(rawArc?.windowStartDate || archiveBuckets[0]?.startDate || ''),
      windowEndDate: String(rawArc?.windowEndDate || archiveBuckets[archiveBuckets.length - 1]?.endDate || ''),
      modelFilter: String(rawArc?.modelFilter || ''),
      buckets: archiveBuckets,
      summary: rawArc?.summary || {
        totalTokens: archiveBuckets.reduce((s, b) => s + b.totalTokens, 0),
        cacheReadTokens: archiveBuckets.reduce((s, b) => s + b.cacheReadTokens, 0),
        cacheWriteTokens: archiveBuckets.reduce((s, b) => s + b.cacheWriteTokens, 0),
        turns: archiveBuckets.reduce((s, b) => s + b.turns, 0),
        estimatedUsd: archiveBuckets.reduce((s, b) => s + b.estimatedUsd, 0),
        activeBuckets: archiveBuckets.filter((b) => b.totalTokens > 0 || b.turns > 0).length,
      },
      yearHeatmap: rawArc?.yearHeatmap || null,
    },
    roles,
    mvpRole,
    daily30d,
    heatDays,
    topSessions,
    highPressure: ctxPct >= 85 || quotaLow,
  };
}

function pickCatgirlCommentary(norm) {
  const roleMeta = TELEMETRY_ROLE_META[norm.current.role] || TELEMETRY_ROLE_META.neon;
  if (norm.current.contextPct >= 85) {
    return `${roleMeta.title}：上下文已达 ${norm.current.contextPct}% 临界区，建议准备压缩或开新对话防失忆喵~`;
  }
  if (norm.quota.low) {
    return `${roleMeta.title}：当前配额余量仅 ${formatPctOrPending(norm.quota.effectivePct, norm.quota.synced)}，省着点投喂猫粮喵！`;
  }
  if (!norm.quota.synced) {
    return `${roleMeta.title}：本地战报已就绪，点击「同步官方配额」即可把 5h 与周猫粮余量接进来~`;
  }
  if (norm.today.cacheHitPct >= 65) {
    return `${roleMeta.title}：今日缓存折射率 ${norm.today.cacheHitPct}%，复用了大量记忆块，相当会过日子喵！`;
  }
  if (norm.today.turns === 0) {
    return `${roleMeta.title}：星穹观测台校准完成，随时待命陪你开写第一行代码喵~`;
  }
  return `${roleMeta.title}：今日已推进 ${norm.today.turns} 轮协作，星轨稳健运行中~`;
}

function buildTrend30dSvg(buckets, granularity = 'day') {
  const list = Array.isArray(buckets) ? buckets : [];
  if (!list.length) {
    return '<div class="gn-tm-empty">暂无对应周期本地对话消耗记录</div>';
  }
  const w = 640;
  const h = 160;
  const padL = 12;
  const padR = 12;
  const padT = 14;
  const padB = 22;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const maxTok = Math.max(1, ...list.map((d) => d.totalTokens));
  const stepX = list.length > 1 ? plotW / (list.length - 1) : plotW;

  const tokPts = list.map((d, idx) => {
    const x = list.length === 1 ? padL + plotW / 2 : padL + idx * stepX;
    const y = padT + plotH - (d.totalTokens / maxTok) * plotH;
    return { x, y, d };
  });
  const hitPts = list.map((d, idx) => {
    const x = list.length === 1 ? padL + plotW / 2 : padL + idx * stepX;
    const y = padT + plotH - (Math.max(0, Math.min(100, d.cacheHitPct)) / 100) * plotH;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });

  const linePath = tokPts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const areaPath = `${linePath} L${tokPts[tokPts.length - 1].x.toFixed(1)},${(padT + plotH).toFixed(1)} L${tokPts[0].x.toFixed(1)},${(padT + plotH).toFixed(1)} Z`;
  const dotsHtml = tokPts.map((p) => {
    const rangeTxt = p.d.startDate && p.d.endDate && p.d.startDate !== p.d.endDate
      ? `${p.d.startDate} ~ ${p.d.endDate}`
      : (p.d.date || p.d.label || '未知周期');
    const usdTxt = p.d.estimatedUsd > 0 ? ` · ${formatUsd(p.d.estimatedUsd)}` : '';
    const tip = `${rangeTxt} · ${formatCompactTokens(p.d.totalTokens)} tokens · 缓存 ${p.d.cacheHitPct}%${usdTxt} · ${p.d.turns} 轮`;
    return `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="3.2" class="gn-tm-svg-dot"><title>${escWorkshopHtml(tip)}</title></circle>`;
  }).join('');

  const fmtAxis = (item) => {
    if (!item) return '';
    if (granularity === 'month') return item.key || item.label || '';
    if (granularity === 'week') return item.label || item.startDate?.slice(5) || '';
    return item.date?.slice(5) || item.label || '';
  };
  const firstDate = escWorkshopHtml(fmtAxis(list[0]));
  const midDate = escWorkshopHtml(fmtAxis(list[Math.floor(list.length / 2)]));
  const lastDate = escWorkshopHtml(fmtAxis(list[list.length - 1]));

  return `
    <svg class="gn-tm-trend-svg" viewBox="0 0 ${w} ${h}" width="100%" height="160" preserveAspectRatio="none" role="img" aria-label="算力消耗与缓存趋势图">
      <defs>
        <linearGradient id="gnTmAreaGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#38BDF8" stop-opacity="0.42" />
          <stop offset="58%" stop-color="#8B5CF6" stop-opacity="0.18" />
          <stop offset="100%" stop-color="#8B5CF6" stop-opacity="0.01" />
        </linearGradient>
        <linearGradient id="gnTmLineGrad" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#38BDF8" />
          <stop offset="55%" stop-color="#8B5CF6" />
          <stop offset="100%" stop-color="#EC4899" />
        </linearGradient>
      </defs>
      <line x1="${padL}" y1="${padT}" x2="${w - padR}" y2="${padT}" class="gn-tm-grid-line" />
      <line x1="${padL}" y1="${(padT + plotH / 2).toFixed(1)}" x2="${w - padR}" y2="${(padT + plotH / 2).toFixed(1)}" class="gn-tm-grid-line" />
      <line x1="${padL}" y1="${padT + plotH}" x2="${w - padR}" y2="${padT + plotH}" class="gn-tm-grid-line" />
      <path d="${areaPath}" fill="url(#gnTmAreaGrad)" />
      <path d="${linePath}" fill="none" stroke="url(#gnTmLineGrad)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />
      <polyline points="${hitPts.join(' ')}" fill="none" stroke="#F472B6" stroke-width="1.5" stroke-dasharray="4 3" opacity="0.86" />
      ${dotsHtml}
      <text x="${padL}" y="${h - 5}" class="gn-tm-axis-lbl">${firstDate}</text>
      <text x="${w / 2}" y="${h - 5}" text-anchor="middle" class="gn-tm-axis-lbl">${midDate}</text>
      <text x="${w - padR}" y="${h - 5}" text-anchor="end" class="gn-tm-axis-lbl">${lastDate}</text>
    </svg>
  `;
}

function buildHeatmap18wSvg(heatDays, yearHeatmap = null) {
  if (yearHeatmap && Array.isArray(yearHeatmap.weeks) && yearHeatmap.weeks.length > 0) {
    const weeks = yearHeatmap.weeks;
    const cols = weeks.length;
    const rows = 7;
    const cell = 12;
    const padX = 10;
    const padY = 10;
    const w = padX * 2 + cols * cell;
    const h = padY * 2 + rows * cell;
    const colors = ['rgba(148,163,184,0.28)', '#38BDF8', '#818CF8', '#C084FC', '#FBBF24'];
    const radii = [1.4, 2.3, 3.1, 3.8, 4.5];
    const nodes = [];

    for (let col = 0; col < cols; col += 1) {
      const week = weeks[col] || [];
      for (let row = 0; row < rows; row += 1) {
        const cellData = week[row];
        if (!cellData || cellData.inYear === false) continue;
        const cx = padX + col * cell + cell / 2;
        const cy = padY + row * cell + cell / 2;
        const lv = Math.max(0, Math.min(4, Number(cellData.level) || 0));
        const fill = colors[lv] || colors[0];
        const r = radii[lv] || radii[0];
        const usdPart = cellData.estimatedUsd > 0 ? ` · ${formatUsd(cellData.estimatedUsd)}` : '';
        const tip = cellData.date
          ? `${cellData.date} · ${formatCompactTokens(cellData.totalTokens)} tokens${usdPart} · ${cellData.turns} 轮 · 缓存 ${cellData.cacheHitPct}%`
          : '无活动记录';

        if (lv >= 3) {
          const flare = r + 1.4;
          nodes.push(
            `<g class="gn-tm-star-cell"><title>${escWorkshopHtml(tip)}</title><circle cx="${cx}" cy="${cy}" r="${(r + 1.2).toFixed(1)}" fill="${fill}" opacity="0.24" /><polygon points="${cx},${cy - flare} ${cx + 1.1},${cy - 1.1} ${cx + flare},${cy} ${cx + 1.1},${cy + 1.1} ${cx},${cy + flare} ${cx - 1.1},${cy + 1.1} ${cx - flare},${cy} ${cx - 1.1},${cy - 1.1}" fill="${fill}" /><circle cx="${cx}" cy="${cy}" r="${(r * 0.42).toFixed(1)}" fill="#FFFFFF" opacity="0.9" /></g>`,
          );
        } else {
          nodes.push(
            `<circle cx="${cx}" cy="${cy}" r="${r.toFixed(1)}" fill="${fill}" opacity="${lv === 0 ? '0.45' : '0.9'}"><title>${escWorkshopHtml(tip)}</title></circle>`,
          );
        }
      }
    }

    return `
      <svg class="gn-tm-heat-svg is-year" viewBox="0 0 ${w} ${h}" width="100%" height="128" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${escWorkshopHtml(String(yearHeatmap.year || ''))}年星海活跃图">
        ${nodes.join('')}
      </svg>
    `;
  }

  const cols = 18;
  const rows = 7;
  const cell = 18;
  const padX = 12;
  const padY = 12;
  const w = padX * 2 + cols * cell;
  const h = padY * 2 + rows * cell;
  const colors = ['rgba(148,163,184,0.28)', '#38BDF8', '#818CF8', '#C084FC', '#FBBF24'];
  const radii = [1.7, 3.1, 4.3, 5.4, 6.4];
  const nodes = [];

  for (let i = 0; i < Math.min(126, heatDays.length); i++) {
    const col = Math.floor(i / rows);
    const row = i % rows;
    const cx = padX + col * cell + cell / 2;
    const cy = padY + row * cell + cell / 2;
    const cellData = heatDays[i];
    const lv = cellData.level;
    const fill = colors[lv] || colors[0];
    const r = radii[lv] || radii[0];
    const tip = cellData.date
      ? `${cellData.date} · ${formatCompactTokens(cellData.totalTokens)} tokens · ${cellData.turns} 轮 · 缓存 ${cellData.cacheHitPct}%`
      : '无活动记录';

    if (lv >= 3) {
      const flare = r + 2.2;
      nodes.push(
        `<g class="gn-tm-star-cell"><title>${escWorkshopHtml(tip)}</title><circle cx="${cx}" cy="${cy}" r="${(r + 1.8).toFixed(1)}" fill="${fill}" opacity="0.24" /><polygon points="${cx},${cy - flare} ${cx + 1.4},${cy - 1.4} ${cx + flare},${cy} ${cx + 1.4},${cy + 1.4} ${cx},${cy + flare} ${cx - 1.4},${cy + 1.4} ${cx - flare},${cy} ${cx - 1.4},${cy - 1.4}" fill="${fill}" /><circle cx="${cx}" cy="${cy}" r="${(r * 0.45).toFixed(1)}" fill="#FFFFFF" opacity="0.9" /></g>`,
      );
    } else {
      nodes.push(
        `<circle cx="${cx}" cy="${cy}" r="${r.toFixed(1)}" fill="${fill}" opacity="${lv === 0 ? '0.45' : '0.9'}"><title>${escWorkshopHtml(tip)}</title></circle>`,
      );
    }
  }

  return `
    <svg class="gn-tm-heat-svg" viewBox="0 0 ${w} ${h}" width="100%" height="146" preserveAspectRatio="xMidYMid meet" role="img" aria-label="18周星海活跃图">
      ${nodes.join('')}
    </svg>
  `;
}

async function renderTelemetryCardCanvas(norm, logoSrc) {
  const canvas = document.createElement('canvas');
  canvas.width = 960;
  canvas.height = 540;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D unavailable');

  const bg = ctx.createLinearGradient(0, 0, 960, 540);
  bg.addColorStop(0, '#090D1F');
  bg.addColorStop(0.52, '#131836');
  bg.addColorStop(1, '#1A1130');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 960, 540);

  const glow1 = ctx.createRadialGradient(180, 120, 10, 180, 120, 320);
  glow1.addColorStop(0, 'rgba(56, 189, 248, 0.24)');
  glow1.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = glow1;
  ctx.fillRect(0, 0, 960, 540);

  const glow2 = ctx.createRadialGradient(800, 420, 10, 800, 420, 340);
  glow2.addColorStop(0, 'rgba(236, 72, 153, 0.20)');
  glow2.addColorStop(1, 'rgba(236, 72, 153, 0)');
  ctx.fillStyle = glow2;
  ctx.fillRect(0, 0, 960, 540);

  // Subtle starfield
  for (let i = 0; i < 42; i++) {
    const sx = (i * 197 + 43) % 940 + 10;
    const sy = (i * 131 + 29) % 520 + 10;
    ctx.fillStyle = i % 5 === 0 ? 'rgba(251,191,36,0.55)' : 'rgba(226,232,240,0.35)';
    ctx.beginPath();
    ctx.arc(sx, sy, i % 4 === 0 ? 1.8 : 1.1, 0, Math.PI * 2);
    ctx.fill();
  }

  const drawRoundedCard = (x, y, w, h, r, strokeCol) => {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.56)';
    ctx.fill();
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = strokeCol || 'rgba(148, 163, 184, 0.24)';
    ctx.stroke();
    ctx.restore();
  };

  // Header
  ctx.fillStyle = '#F8FAFC';
  ctx.font = '700 28px system-ui, -apple-system, "Segoe UI", sans-serif';
  ctx.fillText('✦ Gemineko Hive · 星穹算力战报', 42, 62);
  const dateStr = new Date().toISOString().slice(0, 10);
  ctx.fillStyle = '#94A3B8';
  ctx.font = '500 15px ui-monospace, SFMono-Regular, monospace';
  ctx.fillText(`${dateStr} · Plan: ${norm.quota.planTier.toUpperCase()}`, 44, 90);

  // 3 main metric cards
  drawRoundedCard(40, 114, 280, 178, 16, 'rgba(56, 189, 248, 0.36)');
  drawRoundedCard(340, 114, 280, 178, 16, 'rgba(167, 139, 250, 0.36)');
  drawRoundedCard(640, 114, 280, 178, 16, 'rgba(244, 114, 182, 0.36)');

  // Card 1: Quota 5h & Weekly
  ctx.fillStyle = '#7DD3FC';
  ctx.font = '700 14px system-ui, sans-serif';
  ctx.fillText('双轨猫粮配额', 62, 146);
  ctx.fillStyle = '#F8FAFC';
  ctx.font = '700 26px ui-monospace, monospace';
  ctx.fillText(`5h: ${formatPctOrPending(norm.quota.fiveHourPct, norm.quota.synced)}`, 62, 188);
  ctx.fillText(`周: ${formatPctOrPending(norm.quota.weeklyPct, norm.quota.synced)}`, 62, 226);
  ctx.fillStyle = '#94A3B8';
  ctx.font = '500 13px system-ui, sans-serif';
  ctx.fillText(norm.quota.synced ? `预估续航 ETA: ${formatDurationShort(norm.quota.etaMs)}` : '待从 Models & Usage 同步', 62, 266);

  // Card 2: Today & Cache
  ctx.fillStyle = '#C4B5FD';
  ctx.font = '700 14px system-ui, sans-serif';
  ctx.fillText('今日算力与缓存折射', 362, 146);
  ctx.fillStyle = '#F8FAFC';
  ctx.font = '700 28px ui-monospace, monospace';
  ctx.fillText(formatCompactTokens(norm.today.totalTokens), 362, 188);
  ctx.fillStyle = '#34D399';
  ctx.font = '700 20px ui-monospace, monospace';
  ctx.fillText(`缓存命中 ${norm.today.cacheHitPct}%`, 362, 226);
  ctx.fillStyle = '#94A3B8';
  ctx.font = '500 13px system-ui, sans-serif';
  ctx.fillText(`今日 ${norm.today.turns} 轮 · 上下文 ${norm.current.contextPct}%`, 362, 266);

  // Card 3: MVP Hakimi
  const mvp = norm.mvpRole || norm.roles[0];
  ctx.fillStyle = '#F9A8D4';
  ctx.font = '700 14px system-ui, sans-serif';
  ctx.fillText('本周劳模 MVP 哈基米', 662, 146);
  ctx.fillStyle = mvp?.color || '#38BDF8';
  ctx.font = '700 26px system-ui, sans-serif';
  ctx.fillText(`${mvp?.icon || '✦'} ${mvp?.title || '霓虹喵'}`, 662, 190);
  ctx.fillStyle = '#E2E8F0';
  ctx.font = '600 16px ui-monospace, monospace';
  ctx.fillText(`${mvp?.turns || 0} 轮 · ${formatCompactTokens(mvp?.tokens || 0)}`, 662, 226);
  ctx.fillStyle = '#94A3B8';
  ctx.font = '500 13px system-ui, sans-serif';
  ctx.fillText(`占比 ${mvp?.sharePct || 0}%${mvp?.favoriteTool ? ` · 常用 ${mvp.favoriteTool}` : ''}`, 662, 266);

  // Role distribution strip
  drawRoundedCard(40, 310, 880, 108, 16, 'rgba(148, 163, 184, 0.24)');
  ctx.fillStyle = '#CBD5E1';
  ctx.font = '700 14px system-ui, sans-serif';
  ctx.fillText('5 哈基米出勤星阵', 62, 340);
  norm.roles.slice(0, 5).forEach((r, idx) => {
    const rx = 62 + idx * 170;
    ctx.fillStyle = r.color;
    ctx.beginPath();
    ctx.arc(rx + 6, 368, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#F8FAFC';
    ctx.font = '600 14px system-ui, sans-serif';
    ctx.fillText(r.title, rx + 18, 373);
    ctx.fillStyle = '#94A3B8';
    ctx.font = '500 12px ui-monospace, monospace';
    ctx.fillText(`${r.turns}轮 · ${r.sharePct}%`, rx + 18, 395);
  });

  // Catgirl commentary banner
  drawRoundedCard(40, 434, 880, 62, 14, 'rgba(167, 139, 250, 0.34)');
  ctx.fillStyle = '#F1F5F9';
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.fillText(`💬 ${pickCatgirlCommentary(norm).slice(0, 56)}`, 62, 470);

  if (logoSrc && /^data:image\//i.test(logoSrc)) {
    try {
      const img = new Image();
      await new Promise((resolve) => {
        img.onload = resolve;
        img.onerror = resolve;
        img.src = logoSrc;
      });
      if (img.naturalWidth > 0) {
        ctx.drawImage(img, 868, 42, 48, 48);
      }
    } catch {}
  }

  const blob = await new Promise((resolve) => {
    if (typeof canvas.toBlob === 'function') {
      canvas.toBlob((b) => resolve(b), 'image/png');
    } else {
      resolve(null);
    }
  });
  const dataUrl = canvas.toDataURL('image/png');
  return { blob, dataUrl };
}

/**
 * 初始化侧边栏双 Tab 主题商店/工坊控制器。
 * @param {{ hostApi: Function, sidecarBanner: (text: string) => void, onThemeConfigChange?: (cfg: any) => void }} deps
 */
export function createThemeWorkshopController(deps) {
  const urlParams = typeof window !== 'undefined' ? new URLSearchParams(window.location.search || '') : new URLSearchParams();
  const isEmbedWorkshop = urlParams.get('embed') === 'workshop';
  const ALLOWED_TABS = new Set(['store', 'widgets', 'workshop', 'telemetry', 'mobile']);
  const initTabParam = String(urlParams.get('tab') || '').trim().toLowerCase();
  const mappedInitTab = initTabParam === 'achievements' ? 'widgets' : initTabParam;
  let userClosedManually = false;

  const state = {
    open: false,
    tab: ALLOWED_TABS.has(mappedInitTab) ? mappedInitTab : 'store',
    config: null,
    presets: {},
    rolePalettes: {},
    eggCatalog: [],
    brand: null,
    registry: [],
    registrySource: 'bundled',
    widgetSlotsCatalog: [],
    widgetRegistry: [],
    widgetRegistrySource: 'bundled',
    widgetFilterSlot: initTabParam === 'achievements' ? 'character-skin' : 'all',
    widgetSearchQuery: '',
    widgetShareResult: null,
    github: null,
    startupAsar: null,
    startupCmdHint: '',
    lastEventSeq: 0,
    loading: false,
    actionPending: false,
    actionPendingLabel: '',
    confirmKey: '',
    toast: '',
    toastIsWarn: false,
    warning: '',
    exportedPack: null,
    exportDraft: { name: '', authorName: '', description: '' },
    alchemy: null,
    hostAsar: null,
    hostAsarCmdHint: '',
    skinsStatus: null,
    voiceStatus: null,
    backendStale: false,
    sidecarRestarting: false,
    selfUpdate: null,
    selfUpdatePending: false,
    telemetryData: null,
    telemetryDaily: null,
    telemetryArchive: null,
    telemetryGranularity: 'day',
    telemetryOffset: 0,
    telemetryYear: new Date().getFullYear(),
    telemetryModelFilter: '',
    telemetryLoading: false,
    telemetryError: '',
    telemetryOffline: false,
    telemetryUpdatedAt: 0,
    telemetryCardUrl: '',
    telemetryCardGenerating: false,
    mobileConnect: null,
    mobileConnectLoading: false,
    mobileConnectError: '',
    mobileConnectPending: '',
    mobilePairSession: null,
    mobileDraft: {
      bridgePort: '',
      host: '',
      port: '',
      username: '',
      remotePort: '',
      hostFingerprint: '',
    },
    collapsedGroups: {},
    staggerPass: false,
  };

  let confirmResetTimer = null;
  let widgetSearchDebounceTimer = null;
  let telemetryCardBlob = null;
  let telemetryPollTimer = null;
  let telemetrySyncBound = false;
  let selfUpdatePollTimer = null;
  let selfUpdateRestartSince = 0;
  let selfUpdatePollSeq = 0;
  let selfUpdateConsecutiveFailures = 0;
  const SELF_UPDATE_POLL_MAX_FAILURES = 3;
  const SELF_UPDATE_RESTART_TIMEOUT_MS = 20_000;
  const ACTIVE_SELF_UPDATE_STATES = new Set(['checking', 'downloading', 'verifying', 'applying', 'restarting']);
  function isSelfUpdateActive(st) {
    return Boolean(st && ACTIVE_SELF_UPDATE_STATES.has(String(st.state || '')));
  }
  function resolveRestartedIdleStatus(prev, incoming) {
    const ver = String(incoming?.currentVersion || prev?.targetVersion || '').trim();
    const hint = String(incoming?.asarUpdateHint || prev?.asarUpdateHint || '').trim();
    const files = Number(prev?.updatedFiles) > 0 ? Number(prev.updatedFiles) : 1;
    const verLabel = ver ? `v${ver}` : '最新版本';
    return {
      ...(incoming || {}),
      state: 'done',
      progress: 100,
      restarting: false,
      targetVersion: ver,
      updatedFiles: files,
      asarUpdateHint: hint,
      message: `🎉 已更新至 ${verLabel}！后台已完成热重启并生效。${hint ? ` ${hint}` : ''}`,
    };
  }
  function stopSelfUpdatePolling() {
    if (selfUpdatePollTimer) {
      clearInterval(selfUpdatePollTimer);
      selfUpdatePollTimer = null;
    }
    selfUpdateRestartSince = 0;
    selfUpdateConsecutiveFailures = 0;
  }
  function applySelfUpdateTerminalToast(st) {
    if (!st || typeof st !== 'object') return;
    if (st.state === 'done') {
      if (st.updatedFiles > 0 && st.targetVersion) {
        if (state.github) {
          state.github = {
            ...state.github,
            hasUpdate: false,
            currentVersion: st.targetVersion,
            latestVersion: st.targetVersion,
          };
        }
        const extra = st.asarUpdateHint ? ` ${st.asarUpdateHint}` : '';
        showWorkshopToast(st.message || `🎉 已更新至 v${st.targetVersion}！${extra}`);
      } else {
        showWorkshopToast(st.message || `✅ 当前已是最新版本 v${st.currentVersion || state.github?.currentVersion || '1.0.0'}`);
      }
    } else if (st.state === 'error') {
      showWorkshopToast(st.message || st.lastError || '自动更新失败，请检查网络连接后重试', true);
    }
  }
  async function pollSelfUpdateStatusOnce() {
    const seq = ++selfUpdatePollSeq;
    try {
      const res = await deps.hostApi('/api/system/update-status', { method: 'GET', noRetryOnError: true });
      if (seq !== selfUpdatePollSeq) return;
      const upd = res?.updater;
      if (upd && typeof upd === 'object') {
        selfUpdateConsecutiveFailures = 0;
        if (res?.github && typeof res.github === 'object') state.github = res.github;
        const prev = state.selfUpdate;
        const wasActive = state.selfUpdatePending || isSelfUpdateActive(prev);
        let nextSt = prev?.state === 'restarting' && upd.state === 'idle'
          ? resolveRestartedIdleStatus(prev, upd)
          : { ...(prev || {}), ...upd };
        if (nextSt.state === 'restarting') {
          if (!selfUpdateRestartSince) selfUpdateRestartSince = Date.now();
          if (Date.now() - selfUpdateRestartSince > SELF_UPDATE_RESTART_TIMEOUT_MS) {
            nextSt = resolveRestartedIdleStatus(prev, upd);
          }
        } else {
          selfUpdateRestartSince = 0;
        }
        state.selfUpdate = nextSt;
        state.selfUpdatePending = isSelfUpdateActive(nextSt);
        if (state.selfUpdatePending) {
          startSelfUpdatePolling();
        } else {
          stopSelfUpdatePolling();
          if (wasActive) applySelfUpdateTerminalToast(state.selfUpdate);
        }
        render();
        return;
      }
    } catch {}
    if (seq !== selfUpdatePollSeq) return;
    if (state.selfUpdate?.state === 'restarting') {
      if (!selfUpdateRestartSince) selfUpdateRestartSince = Date.now();
      if (Date.now() - selfUpdateRestartSince <= SELF_UPDATE_RESTART_TIMEOUT_MS) return;
      state.selfUpdate = resolveRestartedIdleStatus(state.selfUpdate, {});
      state.selfUpdatePending = false;
      stopSelfUpdatePolling();
      applySelfUpdateTerminalToast(state.selfUpdate);
      render();
      return;
    }
    selfUpdateConsecutiveFailures += 1;
    if (selfUpdateConsecutiveFailures < SELF_UPDATE_POLL_MAX_FAILURES) {
      return;
    }
    state.selfUpdatePending = false;
    state.selfUpdate = {
      ...(state.selfUpdate || {}),
      state: 'error',
      progress: 0,
      lastError: '连接本地 Sidecar 同步更新状态失败，请稍后重试',
      message: '更新失败：连接本地 Sidecar 同步更新状态失败',
    };
    stopSelfUpdatePolling();
    showWorkshopToast(state.selfUpdate.message, true);
    render();
  }
  function startSelfUpdatePolling() {
    if (selfUpdatePollTimer) return;
    selfUpdatePollTimer = setInterval(() => {
      if (!state.selfUpdatePending && !isSelfUpdateActive(state.selfUpdate)) {
        stopSelfUpdatePolling();
        return;
      }
      void pollSelfUpdateStatusOnce();
    }, 900);
  }
  let lastFocusedElement = null;
  let savedScrollY = null;
  let bodyScrollLocked = false;
  let pendingCardStagger = false;
  let pendingFocusEntry = false;
  let closeTransitionTimer = null;
  let keydownTrapBound = false;

  const onboardingCfg = ONBOARDING_DEFAULTS;
  let lastSyncedWorkshopStatus = '';
  function persistWorkshopOnboardingStatus(status) {
    if (status !== 'done' && status !== 'skipped') return;
    if (state.config && typeof state.config === 'object') {
      state.config = {
        ...state.config,
        onboarding: {
          ...(state.config.onboarding && typeof state.config.onboarding === 'object' ? state.config.onboarding : {}),
          workshopStatus: status,
        },
      };
    }
    if (lastSyncedWorkshopStatus === status) return;
    lastSyncedWorkshopStatus = status;
    Promise.resolve()
      .then(() => deps.hostApi('/api/theme/config', {
        method: 'POST',
        body: JSON.stringify({ onboarding: { workshopStatus: status } }),
      }))
      .then((data) => {
        if (data?.ok && data.config) {
          state.config = withLocalTypo(data.config, state.config?.typography, state.config?.spriteQuality, state.config?.dock);
          notifyHostTheme(state.config);
        }
      })
      .catch(() => {
        if (lastSyncedWorkshopStatus === status) lastSyncedWorkshopStatus = '';
      });
  }
  function syncWorkshopOnboardingFromConfig(cfgObj) {
    const remoteStatus = cfgObj?.onboarding?.workshopStatus;
    if (remoteStatus === 'done' || remoteStatus === 'skipped') {
      lastSyncedWorkshopStatus = remoteStatus;
      onboardingFsm.syncPersistedStatus(remoteStatus);
      return;
    }
    const localStatus = onboardingFsm.getState().persistedStatus;
    if (localStatus === 'done' || localStatus === 'skipped') {
      persistWorkshopOnboardingStatus(localStatus);
    }
  }
  const onboardingFsm = createOnboardingFsm({
    storageKey: onboardingCfg.storageKey,
    onPersist: (status) => {
      persistWorkshopOnboardingStatus(status);
    },
    steps: [
      {
        id: 'workshop-primary-entry',
        title: '一键预设 / 控件商店',
        hint: '点此一键套用预设',
      },
    ],
  });

  let onboardingIdleTimer = null;
  let onboardingHintAutoTimer = null;
  let onboardingHintExitTimer = null;
  let onboardingOverlayExitTimer = null;
  let onboardingRepositionRaf = null;
  let onboardingListenersBound = false;
  let onboardingRootListenersTarget = null;
  let onboardingTargetEl = null;

  function ensureOnboardingStyleTag() {
    if (typeof document === 'undefined' || !document.head) return;
    const styleId = 'gn-ws-onboarding-styles';
    if (document.getElementById(styleId)) return;
    const dimAlpha = Number.isFinite(Number(onboardingCfg.spotlightDimAlpha))
      ? Math.max(0.1, Math.min(0.95, Number(onboardingCfg.spotlightDimAlpha)))
      : 0.7;
    const style = document.createElement('style');
    style.id = styleId;
    style.textContent = `
      .gn-onb-overlay {
        position: fixed;
        inset: 0;
        pointer-events: none;
        z-index: var(--gk-z-modal, 2147483640);
        opacity: 1;
        transition: opacity var(--gk-dur-base, 220ms) var(--gk-ease-out, cubic-bezier(0.22, 1, 0.36, 1));
      }
      .gn-onb-overlay.is-entering,
      .gn-onb-overlay.is-exiting {
        opacity: 0;
      }
      .gn-onb-spotlight-ring {
        position: fixed;
        border-radius: 12px;
        pointer-events: none;
        border: 2px solid rgba(167, 139, 250, 0.92);
        box-shadow: 0 0 0 9999px rgba(6, 8, 18, ${dimAlpha}), 0 0 0 4px rgba(56, 189, 248, 0.28);
        opacity: 1;
        transform: scale(1);
        transition:
          opacity var(--gk-dur-base, 220ms) var(--gk-ease-out, cubic-bezier(0.22, 1, 0.36, 1)),
          transform var(--gk-dur-base, 220ms) var(--gk-ease-out, cubic-bezier(0.22, 1, 0.36, 1));
      }
      .gn-onb-overlay.is-entering .gn-onb-spotlight-ring,
      .gn-onb-overlay.is-exiting .gn-onb-spotlight-ring {
        opacity: 0;
        transform: scale(0.95);
      }
      .gn-onb-skip-btn {
        position: fixed;
        top: 16px;
        right: 16px;
        pointer-events: auto;
        z-index: var(--gk-z-popover, 2147483610);
        padding: 6px 12px;
        border-radius: 999px;
        border: 1px solid rgba(148, 163, 184, 0.38);
        background: rgba(15, 23, 42, 0.9);
        color: #F8FAFC;
        font-size: 12px;
        font-weight: 700;
        cursor: pointer;
        box-shadow: 0 8px 22px rgba(2, 6, 23, 0.42);
        opacity: 1;
        transform: translate3d(0, 0, 0);
        transition:
          opacity var(--gk-dur-fast, 160ms) var(--gk-ease-out, cubic-bezier(0.22, 1, 0.36, 1)),
          transform var(--gk-dur-fast, 160ms) var(--gk-ease-out, cubic-bezier(0.22, 1, 0.36, 1));
      }
      .gn-onb-skip-btn:hover {
        transform: translate3d(0, -1px, 0);
      }
      .gn-onb-card {
        position: fixed;
        pointer-events: auto;
        z-index: var(--gk-z-popover, 2147483610);
        width: min(272px, calc(100vw - 24px));
        padding: 11px 13px;
        border-radius: 12px;
        border: 1px solid rgba(167, 139, 250, 0.45);
        background: rgba(15, 23, 42, 0.95);
        color: #F8FAFC;
        box-shadow: 0 14px 32px rgba(2, 6, 23, 0.5);
        opacity: 1;
        transform: translate3d(0, 0, 0) scale(1);
        transition:
          opacity var(--gk-dur-base, 220ms) var(--gk-ease-out, cubic-bezier(0.22, 1, 0.36, 1)),
          transform var(--gk-dur-base, 220ms) var(--gk-ease-out, cubic-bezier(0.22, 1, 0.36, 1));
      }
      .gn-onb-overlay.is-entering .gn-onb-card,
      .gn-onb-overlay.is-exiting .gn-onb-card {
        opacity: 0;
        transform: translate3d(0, 6px, 0) scale(0.95);
      }
      .gn-onb-card-title {
        font-size: 12.5px;
        font-weight: 800;
        color: #E0E7FF;
        margin-bottom: 4px;
      }
      .gn-onb-card-desc {
        font-size: 11.5px;
        line-height: 1.45;
        color: #CBD5E1;
        margin-bottom: 9px;
      }
      .gn-onb-card-actions {
        display: flex;
        align-items: center;
        justify-content: flex-end;
        gap: 6px;
      }
      .gn-onb-done-btn {
        padding: 5px 11px;
        border-radius: 999px;
        border: 1px solid rgba(139, 92, 246, 0.65);
        background: linear-gradient(135deg, #6366F1, #8B5CF6);
        color: #FFFFFF;
        font-size: 11.5px;
        font-weight: 700;
        cursor: pointer;
      }
      .gn-onb-hint {
        position: fixed;
        pointer-events: none;
        z-index: var(--gk-z-tooltip, 2147483620);
        padding: 6px 11px;
        border-radius: 999px;
        border: 1px solid rgba(56, 189, 248, 0.48);
        background: rgba(15, 23, 42, 0.95);
        color: #E0F2FE;
        font-size: 11.5px;
        font-weight: 700;
        white-space: nowrap;
        box-shadow: 0 8px 20px rgba(2, 6, 23, 0.45);
        opacity: 1;
        transform: translate3d(0, 0, 0) scale(1);
        transition:
          opacity var(--gk-dur-fast, 160ms) var(--gk-ease-out, cubic-bezier(0.22, 1, 0.36, 1)),
          transform var(--gk-dur-fast, 160ms) var(--gk-ease-out, cubic-bezier(0.22, 1, 0.36, 1));
      }
      .gn-onb-hint.is-entering,
      .gn-onb-hint.is-exiting {
        opacity: 0;
        transform: translate3d(0, 4px, 0) scale(0.95);
      }
      @media (prefers-reduced-motion: reduce) {
        .gn-onb-overlay,
        .gn-onb-spotlight-ring,
        .gn-onb-skip-btn,
        .gn-onb-card,
        .gn-onb-hint {
          transition-duration: 0.01ms !important;
          animation-duration: 0.01ms !important;
        }
      }
    `;
    document.head.appendChild(style);
  }

  function clearOnboardingTimers() {
    if (onboardingIdleTimer) {
      clearTimeout(onboardingIdleTimer);
      onboardingIdleTimer = null;
    }
    if (onboardingHintAutoTimer) {
      clearTimeout(onboardingHintAutoTimer);
      onboardingHintAutoTimer = null;
    }
    if (onboardingHintExitTimer) {
      clearTimeout(onboardingHintExitTimer);
      onboardingHintExitTimer = null;
    }
    if (onboardingOverlayExitTimer) {
      clearTimeout(onboardingOverlayExitTimer);
      onboardingOverlayExitTimer = null;
    }
    if (onboardingRepositionRaf && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(onboardingRepositionRaf);
      onboardingRepositionRaf = null;
    }
  }

  function removeOnboardingLayerImmediate() {
    if (typeof document === 'undefined') return;
    const layer = document.getElementById('gn-ws-onboarding-layer');
    if (layer && layer.parentNode) {
      layer.remove();
    }
    onboardingTargetEl = null;
  }

  function findOnboardingTargetEl() {
    if (typeof document === 'undefined') return null;
    const rootEl = document.getElementById('gn-theme-workshop');
    if (!rootEl || rootEl.classList.contains('hidden')) return null;
    const selectors = [
      '[data-ws-preset]',
      '[data-ws-activate]',
      '[data-ws-tab="widgets"]',
      '[data-ws-tab="store"]',
    ];
    for (const sel of selectors) {
      const candidates = rootEl.querySelectorAll(sel);
      for (const node of candidates) {
        if (!node || node.disabled) continue;
        const rect = typeof node.getBoundingClientRect === 'function' ? node.getBoundingClientRect() : null;
        if (!rect || (rect.width > 0 && rect.height > 0)) {
          return node;
        }
      }
    }
    return null;
  }

  function positionOnboardingElements() {
    if (typeof document === 'undefined' || typeof window === 'undefined') return;
    const layer = document.getElementById('gn-ws-onboarding-layer');
    if (!layer) return;
    const target = onboardingTargetEl && onboardingTargetEl.isConnected
      ? onboardingTargetEl
      : findOnboardingTargetEl();
    if (!target || typeof target.getBoundingClientRect !== 'function') {
      clearOnboardingTimers();
      removeOnboardingLayerImmediate();
      return;
    }
    onboardingTargetEl = target;
    const rect = target.getBoundingClientRect();
    const vw = window.innerWidth || 1280;
    const vh = window.innerHeight || 800;
    const pad = 4;
    const ringLeft = Math.max(4, Math.round(rect.left - pad));
    const ringTop = Math.max(4, Math.round(rect.top - pad));
    const ringW = Math.max(24, Math.round(rect.width + pad * 2));
    const ringH = Math.max(20, Math.round(rect.height + pad * 2));

    const ringEl = layer.querySelector('.gn-onb-spotlight-ring');
    if (ringEl) {
      ringEl.style.left = `${ringLeft}px`;
      ringEl.style.top = `${ringTop}px`;
      ringEl.style.width = `${ringW}px`;
      ringEl.style.height = `${ringH}px`;
    }

    const cardEl = layer.querySelector('.gn-onb-card');
    let placedCardTop = null;
    let placedCardH = 0;
    if (cardEl) {
      const cardW = Math.min(272, Math.max(180, vw - 24));
      const cardH = cardEl.offsetHeight || 104;
      const belowTop = ringTop + ringH + 10;
      const aboveTop = ringTop - cardH - 10;
      const cardTop = belowTop + cardH <= vh - 12
        ? belowTop
        : Math.max(12, aboveTop >= 12 ? aboveTop : vh - cardH - 12);
      const cardLeft = Math.max(12, Math.min(vw - cardW - 12, ringLeft));
      cardEl.style.left = `${Math.round(cardLeft)}px`;
      cardEl.style.top = `${Math.round(cardTop)}px`;
      placedCardTop = Math.round(cardTop);
      placedCardH = cardH;
    }

    const hintEl = layer.querySelector('.gn-onb-hint');
    if (hintEl) {
      const hintW = hintEl.offsetWidth || 140;
      const hintH = hintEl.offsetHeight || 30;
      const preferTop = ringTop - hintH - 8;
      const cardBelowTarget = placedCardTop !== null && placedCardTop >= ringTop;
      const cardAboveTarget = placedCardTop !== null && placedCardTop < ringTop;
      let hintTop;
      if (preferTop >= 12 && !cardAboveTarget) {
        hintTop = preferTop;
      } else if (cardBelowTarget) {
        hintTop = Math.min(vh - hintH - 12, placedCardTop + placedCardH + 8);
      } else if (ringTop + ringH + 8 + hintH <= vh - 12) {
        hintTop = ringTop + ringH + 8;
      } else if (cardAboveTarget) {
        hintTop = Math.max(12, placedCardTop - hintH - 8);
      } else {
        hintTop = Math.min(vh - hintH - 12, ringTop + ringH + 8);
      }
      const hintLeft = Math.max(12, Math.min(vw - hintW - 12, ringLeft + ringW / 2 - hintW / 2));
      hintEl.style.left = `${Math.round(hintLeft)}px`;
      hintEl.style.top = `${Math.round(hintTop)}px`;
    }
  }

  function scheduleOnboardingReposition() {
    if (onboardingRepositionRaf) return;
    if (typeof requestAnimationFrame === 'function') {
      onboardingRepositionRaf = requestAnimationFrame(() => {
        onboardingRepositionRaf = null;
        positionOnboardingElements();
      });
    } else {
      positionOnboardingElements();
    }
  }

  function scheduleOnboardingIdleHint() {
    if (onboardingIdleTimer) {
      clearTimeout(onboardingIdleTimer);
      onboardingIdleTimer = null;
    }
    if (!state.open) return;
    const snap = onboardingFsm.getState();
    if (snap.state !== 'SPOTLIGHT') return;
    const idleMs = Number(onboardingCfg.contextualIdleMs) > 0 ? Number(onboardingCfg.contextualIdleMs) : 5000;
    onboardingIdleTimer = setTimeout(() => {
      onboardingIdleTimer = null;
      if (!state.open) return;
      onboardingFsm.triggerContextualHint();
    }, idleMs);
  }

  function hideContextualHintSmoothly() {
    if (onboardingHintAutoTimer) {
      clearTimeout(onboardingHintAutoTimer);
      onboardingHintAutoTimer = null;
    }
    if (typeof document === 'undefined') return;
    const hintEl = document.querySelector('#gn-ws-onboarding-layer .gn-onb-hint');
    if (!hintEl) return;
    if (isReducedMotionPreferred()) {
      hintEl.remove();
      return;
    }
    if (hintEl.classList.contains('is-exiting')) return;
    hintEl.classList.add('is-exiting');
    if (onboardingHintExitTimer) clearTimeout(onboardingHintExitTimer);
    onboardingHintExitTimer = setTimeout(() => {
      onboardingHintExitTimer = null;
      if (hintEl.parentNode) hintEl.remove();
    }, 200);
  }

  function handleOnboardingUserActivity(ev) {
    const snap = onboardingFsm.getState();
    if (!snap.spotlightVisible) return;
    if (ev && (ev.type === 'scroll' || ev.type === 'wheel')) {
      scheduleOnboardingReposition();
    }
    if (snap.state === 'CONTEXTUAL_HINT') {
      onboardingFsm.dismissHint();
      return;
    }
    if (snap.state === 'SPOTLIGHT') {
      scheduleOnboardingIdleHint();
    }
  }

  function handleOnboardingResize() {
    scheduleOnboardingReposition();
  }

  function bindOnboardingListeners() {
    if (onboardingListenersBound || typeof window === 'undefined' || typeof document === 'undefined') return;
    const rootEl = document.getElementById('gn-theme-workshop');
    if (!rootEl) return;
    onboardingListenersBound = true;
    onboardingRootListenersTarget = rootEl;
    rootEl.addEventListener('pointerdown', handleOnboardingUserActivity, true);
    rootEl.addEventListener('wheel', handleOnboardingUserActivity, { passive: true });
    rootEl.addEventListener('scroll', handleOnboardingUserActivity, { passive: true });
    rootEl.addEventListener('keydown', handleOnboardingUserActivity, true);
    rootEl.addEventListener('input', handleOnboardingUserActivity, true);
    rootEl.addEventListener('touchstart', handleOnboardingUserActivity, { passive: true });
    window.addEventListener('resize', handleOnboardingResize);
  }

  function unbindOnboardingListeners() {
    if (!onboardingListenersBound) return;
    onboardingListenersBound = false;
    if (onboardingRootListenersTarget) {
      onboardingRootListenersTarget.removeEventListener('pointerdown', handleOnboardingUserActivity, true);
      onboardingRootListenersTarget.removeEventListener('wheel', handleOnboardingUserActivity);
      onboardingRootListenersTarget.removeEventListener('scroll', handleOnboardingUserActivity);
      onboardingRootListenersTarget.removeEventListener('keydown', handleOnboardingUserActivity, true);
      onboardingRootListenersTarget.removeEventListener('input', handleOnboardingUserActivity, true);
      onboardingRootListenersTarget.removeEventListener('touchstart', handleOnboardingUserActivity);
      onboardingRootListenersTarget = null;
    }
    if (typeof window !== 'undefined') {
      window.removeEventListener('resize', handleOnboardingResize);
    }
  }

  function cleanupOnboardingRuntime() {
    clearOnboardingTimers();
    unbindOnboardingListeners();
    removeOnboardingLayerImmediate();
    stopSelfUpdatePolling();
  }

  function teardownOnboardingLayerSmoothly() {
    clearOnboardingTimers();
    unbindOnboardingListeners();
    if (typeof document === 'undefined') return;
    const layer = document.getElementById('gn-ws-onboarding-layer');
    if (!layer) return;
    if (isReducedMotionPreferred()) {
      removeOnboardingLayerImmediate();
      return;
    }
    layer.classList.remove('is-entering');
    layer.classList.add('is-exiting');
    onboardingOverlayExitTimer = setTimeout(() => {
      onboardingOverlayExitTimer = null;
      removeOnboardingLayerImmediate();
    }, 230);
  }

  function syncOnboardingOverlay() {
    try {
      if (typeof document === 'undefined' || !document.body) return;
      const snap = onboardingFsm.getState();
      if (!state.open || !state.config || !snap.spotlightVisible) {
        if (!state.open) {
          cleanupOnboardingRuntime();
        } else if (!snap.spotlightVisible) {
          teardownOnboardingLayerSmoothly();
        }
        return;
      }

      const target = findOnboardingTargetEl();
      if (!target) {
        clearOnboardingTimers();
        unbindOnboardingListeners();
        removeOnboardingLayerImmediate();
        return;
      }
      onboardingTargetEl = target;
      ensureOnboardingStyleTag();
      bindOnboardingListeners();

      if (onboardingOverlayExitTimer) {
        clearTimeout(onboardingOverlayExitTimer);
        onboardingOverlayExitTimer = null;
      }

      let layer = document.getElementById('gn-ws-onboarding-layer');
      if (!layer) {
        layer = document.createElement('div');
        layer.id = 'gn-ws-onboarding-layer';
        layer.className = isReducedMotionPreferred() ? 'gn-onb-overlay' : 'gn-onb-overlay is-entering';
        layer.setAttribute('data-gk-overlay', 'onboarding');
        layer.innerHTML = `
          <div class="gn-onb-spotlight-ring" aria-hidden="true"></div>
          <button type="button" class="gn-onb-skip-btn" data-ws-onb-skip="1">跳过引导</button>
          <div class="gn-onb-card" role="dialog" aria-label="主题工坊快速引导">
            <div class="gn-onb-card-title">✦ ${escWorkshopHtml(snap.currentStep?.title || '一键预设 / 控件商店')}</div>
            <div class="gn-onb-card-desc">点此即可一键应用预设皮肤，或前往控件商店自由切换各处组件。</div>
            <div class="gn-onb-card-actions">
              <button type="button" class="gn-onb-done-btn" data-ws-onb-done="1">知道了</button>
            </div>
          </div>
        `;
        layer.addEventListener('click', (ev) => {
          if (ev.target?.closest?.('[data-ws-onb-skip="1"]')) {
            ev.preventDefault();
            onboardingFsm.skip();
            return;
          }
          if (ev.target?.closest?.('[data-ws-onb-done="1"]')) {
            ev.preventDefault();
            onboardingFsm.complete();
          }
        });
        document.body.appendChild(layer);
        if (layer.classList.contains('is-entering')) {
          if (typeof requestAnimationFrame === 'function') {
            requestAnimationFrame(() => layer.classList.remove('is-entering'));
          } else {
            layer.classList.remove('is-entering');
          }
        }
      }

      if (snap.hintVisible) {
        if (onboardingHintExitTimer) {
          clearTimeout(onboardingHintExitTimer);
          onboardingHintExitTimer = null;
        }
        let hintEl = layer.querySelector('.gn-onb-hint');
        if (!hintEl) {
          hintEl = document.createElement('div');
          hintEl.className = isReducedMotionPreferred() ? 'gn-onb-hint' : 'gn-onb-hint is-entering';
          hintEl.setAttribute('role', 'status');
          hintEl.textContent = snap.currentStep?.hint || '点此一键套用预设';
          layer.appendChild(hintEl);
          if (hintEl.classList.contains('is-entering')) {
            if (typeof requestAnimationFrame === 'function') {
              requestAnimationFrame(() => hintEl.classList.remove('is-entering'));
            } else {
              hintEl.classList.remove('is-entering');
            }
          }
        }
        if (onboardingHintAutoTimer) clearTimeout(onboardingHintAutoTimer);
        onboardingHintAutoTimer = setTimeout(() => {
          onboardingHintAutoTimer = null;
          onboardingFsm.dismissHint();
        }, 6000);
      } else {
        hideContextualHintSmoothly();
        scheduleOnboardingIdleHint();
      }

      positionOnboardingElements();
    } catch (err) {
      onboardingFsm.recover(err);
      cleanupOnboardingRuntime();
    }
  }

  onboardingFsm.subscribe(() => {
    syncOnboardingOverlay();
  });

  function isReducedMotionPreferred() {
    try {
      if (typeof document !== 'undefined' && document.documentElement?.getAttribute('data-gk-motion') === 'off') return true;
      return Boolean(typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);
    } catch {
      return false;
    }
  }

  function isFocusableVisible(el) {
    if (!el || el.disabled || el.hasAttribute?.('hidden')) return false;
    if (el.closest?.('.gn-ws-collapse-panel:not(.is-open)')) return false;
    try {
      const cs = typeof window !== 'undefined' ? window.getComputedStyle?.(el) : null;
      if (cs && (cs.display === 'none' || cs.visibility === 'hidden')) return false;
      if (typeof el.getClientRects === 'function' && typeof el.offsetWidth === 'number') {
        if (el.offsetWidth === 0 && el.offsetHeight === 0 && el.getClientRects().length === 0) return false;
      }
    } catch {}
    return true;
  }

  function getFocusableElements(container) {
    if (!container || typeof container.querySelectorAll !== 'function') return [];
    const selector = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])';
    return Array.from(container.querySelectorAll(selector)).filter(isFocusableVisible);
  }

  function captureFocusBeforeOpen() {
    if (typeof document === 'undefined') return;
    const active = document.activeElement;
    const rootEl = document.getElementById('gn-theme-workshop');
    if (active && (!rootEl || !rootEl.contains(active))) {
      lastFocusedElement = active;
    }
  }

  function moveFocusIntoWorkshop() {
    const rootEl = document.getElementById('gn-theme-workshop');
    if (!rootEl || rootEl.classList.contains('hidden')) return;
    if (typeof document !== 'undefined' && document.activeElement && document.activeElement !== rootEl && rootEl.contains(document.activeElement)) return;
    const focusables = getFocusableElements(rootEl);
    const target = focusables[0] || rootEl;
    try { target?.focus?.({ preventScroll: true }); } catch {}
  }

  function restoreFocus() {
    const target = lastFocusedElement;
    lastFocusedElement = null;
    if (target && target.isConnected && typeof target.focus === 'function') {
      try { target.focus({ preventScroll: true }); } catch {}
    }
  }

  function trapFocus(ev) {
    if (!state.open || ev.key !== 'Tab') return;
    const rootEl = document.getElementById('gn-theme-workshop');
    if (!rootEl || rootEl.classList.contains('hidden')) return;
    const onbLayer = typeof document !== 'undefined' ? document.getElementById('gn-ws-onboarding-layer') : null;
    const active = typeof document !== 'undefined' ? document.activeElement : null;
    const inDialog = Boolean(active && (rootEl.contains(active) || onbLayer?.contains(active)));
    const isModalMode = isEmbedWorkshop || rootEl.getAttribute('aria-modal') === 'true' || rootEl.classList.contains('is-modal');
    if (!inDialog && !isModalMode) return;
    const focusables = [
      ...getFocusableElements(rootEl),
      ...(onbLayer ? getFocusableElements(onbLayer) : []),
    ];
    if (!focusables.length) {
      ev.preventDefault();
      try { rootEl.focus({ preventScroll: true }); } catch {}
      return;
    }
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (ev.shiftKey) {
      if (!inDialog || active === first || active === rootEl) {
        ev.preventDefault();
        try { last.focus({ preventScroll: true }); } catch {}
      }
    } else if (!inDialog || active === last) {
      ev.preventDefault();
      try { first.focus({ preventScroll: true }); } catch {}
    }
  }

  function lockBackgroundScroll() {
    if (isEmbedWorkshop || bodyScrollLocked || typeof window === 'undefined' || typeof document === 'undefined' || !document.body) return;
    savedScrollY = window.scrollY || window.pageYOffset || document.documentElement?.scrollTop || 0;
    bodyScrollLocked = true;
    document.body.classList.add('gn-ws-scroll-locked');
    document.body.style.top = `-${savedScrollY}px`;
    document.body.style.position = 'fixed';
    document.body.style.width = '100%';
  }

  function unlockBackgroundScroll() {
    if (!bodyScrollLocked || typeof document === 'undefined' || !document.body) return;
    const prevY = Number(savedScrollY) || 0;
    bodyScrollLocked = false;
    savedScrollY = null;
    document.body.classList.remove('gn-ws-scroll-locked');
    document.body.style.top = '';
    document.body.style.position = '';
    document.body.style.width = '';
    if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
      try { window.scrollTo(0, prevY); } catch {}
    }
  }

  function wrapCollapsibleCard(groupId, titleHtml, bodyHtml, extraClass = '') {
    const isCollapsed = Boolean(state.collapsedGroups?.[groupId]);
    const panelId = `gn-ws-grp-${groupId}`;
    return `
      <div class="gn-ws-card ${isCollapsed ? 'is-collapsed' : ''} ${extraClass}" data-ws-group="${escWorkshopHtml(groupId)}">
        <div class="gn-ws-card-title gn-ws-collapse-head">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;flex:1;min-width:0;">${titleHtml}</div>
          <button type="button" class="gn-ws-collapse-btn" data-ws-collapse-toggle="${escWorkshopHtml(groupId)}" aria-expanded="${isCollapsed ? 'false' : 'true'}" aria-controls="${panelId}" title="${isCollapsed ? '展开此配置区块' : '折叠此配置区块'}">
            <span class="gn-ws-collapse-chevron" aria-hidden="true">▾</span>
          </button>
        </div>
        <div id="${panelId}" class="gn-ws-collapse-panel ${isCollapsed ? '' : 'is-open'}" aria-hidden="${isCollapsed ? 'true' : 'false'}">
          <div class="gn-ws-collapse-inner">
            ${bodyHtml}
          </div>
        </div>
      </div>
    `;
  }

  function clearPendingConfirm(shouldRender = false) {
    if (confirmResetTimer) {
      clearTimeout(confirmResetTimer);
      confirmResetTimer = null;
    }
    if (state.confirmKey) {
      state.confirmKey = '';
      if (shouldRender) render();
    }
  }

  function requireInlineConfirm(key, promptMessage) {
    if (state.confirmKey === key) {
      clearPendingConfirm(false);
      return true;
    }
    clearPendingConfirm(false);
    state.confirmKey = key;
    showWorkshopToast(promptMessage, true);
    render();
    confirmResetTimer = setTimeout(() => {
      confirmResetTimer = null;
      if (state.confirmKey === key) {
        state.confirmKey = '';
        if (state.toast === promptMessage) {
          state.toast = '';
          state.toastIsWarn = false;
          state.warning = '';
        }
        render();
      }
    }, 3500);
    return false;
  }

  async function withActionLock(label, fn) {
    if (state.actionPending) {
      showWorkshopToast(`⏳ 正在执行「${state.actionPendingLabel || '上一项操作'}」，请稍候...`, true);
      return null;
    }
    state.actionPending = true;
    state.actionPendingLabel = label || '处理中';
    render();
    try {
      return await fn();
    } finally {
      state.actionPending = false;
      state.actionPendingLabel = '';
      render();
    }
  }

  const OFFICIAL_EXPECTED_RENDERERS = {
    'official-ms-character-roster': 'character-roster',
    'official-ms-element-matrix': 'element-matrix',
    'official-ms-galaxy-map': 'galaxy-map',
    'official-ms-prism-fan': 'prism-fan',
    'official-ms-celestial-arc': 'celestial-arc',
    'official-ms-constellation-tree': 'constellation-tree',
    'official-ms-floating-silk': 'floating-silk',
    'official-ms-orbital-halo': 'orbital-halo',
    'official-ms-aurora-stream': 'aurora-stream',
    'official-rc-constellation': 'constellation',
    'official-rc-astrolabe-arc': 'astrolabe-arc',
    'official-rc-gravity-core': 'gravity-core',
    'official-rc-crystal-array': 'crystal-array',
    'official-nav-prism-capsule': 'prism-capsule',
    'official-nav-subtle-tint': 'subtle-tint',
    'official-nav-minimal-line': 'minimal-line',
    'official-tc-astral-ribbon': 'astral-ribbon',
    'official-tc-crystal-vault': 'crystal-vault',
    'official-tc-terminal-log': 'terminal-log',
    'official-he-cat-crystal': 'cat-crystal',
    'official-he-orbital-halo': 'orbital-halo',
    'official-he-minimal-crest': 'minimal-crest',
    'official-dock-classic': 'classic-dock',
    'official-dock-mini-cat': 'mini-cat',
    'official-cc-micro-crystal': 'micro-crystal',
    'official-ic-sprite-badge': 'sprite-badge',
    'official-ic-minimal-avatar': 'minimal-avatar',
    'official-hs-five-cats': 'five-cats',
    'official-hs-compact-roster': 'compact-roster',
    'official-wm-crest-sprite': 'crest-sprite',
    'official-wm-heroic-live': 'heroic-live',
    'official-wm-crest-only': 'crest-only',
    'official-as-ponder-stage': 'ponder-stage',
    'official-as-compact-bubble': 'compact-bubble',
    'official-ss-starlight-sketch': 'starlight-sketch',
    'official-ss-quick-flash': 'quick-flash',
    'official-vp-full-cast': 'full-cast',
    'official-vp-interactive-only': 'interactive-only',
    'official-vp-subtitle-only': 'subtitle-only',
    'official-td-holo-cone': 'holo-cone',
    'official-td-holo-prism': 'holo-prism',
    'official-td-holo-nebula': 'holo-nebula',
    'official-td-archive-console': 'archive-console',
    'official-td-astral-orrery': 'holo-cone',
    'official-td-neko-bridge': 'holo-prism',
    'official-td-chronograph-hud': 'holo-nebula',
    'official-skin-default': 'default',
    'official-skin-crown': 'crown',
    'official-skin-pajama': 'pajama',
    'official-skin-ultimate': 'ultimate',
    'official-skin-custom': 'custom-skin',
    'official-wp-starry': 'builtin-starry',
    'official-wp-aurora': 'builtin-aurora',
    'official-wp-night-nest': 'builtin-night-nest',
    'official-wp-five-rings': 'builtin-five-rings',
    'official-wp-midnight-lamp': 'builtin-midnight-lamp',
    'official-wp-rose-gold': 'builtin-rose-gold',
    'official-wp-custom': 'custom-media',
    'official-at-neon-cream': 'neon-cream',
    'official-at-star-twilight': 'star-twilight',
    'official-at-amber-stage': 'amber-stage',
    'official-at-berry-milk': 'berry-milk',
    'official-at-red-alert': 'red-alert',
    'official-at-cyber-cyan': 'cyber-cyan',
  };

  const TELEMETRY_DECK_LEGACY_PACK_ALIAS = {
    'official-td-astral-orrery': 'official-td-holo-cone',
    'astral-orrery': 'official-td-holo-cone',
    'holo-cone': 'official-td-holo-cone',
    'official-td-neko-bridge': 'official-td-holo-prism',
    'neko-bridge': 'official-td-holo-prism',
    'holo-prism': 'official-td-holo-prism',
    'official-td-chronograph-hud': 'official-td-holo-nebula',
    'chronograph-hud': 'official-td-holo-nebula',
    'holo-nebula': 'official-td-holo-nebula',
    'archive-console': 'official-td-archive-console',
  };

  const TYPO_STORAGE_KEY = 'gemineko_typography_v1';
  const SPRITE_Q_KEY = 'gemineko_sprite_quality_v1';
  const DOCK_STORAGE_KEY = 'gemineko_dock_prefs_v1';

  function normDockPos(rawPos) {
    if (!rawPos || typeof rawPos !== 'object' || Array.isArray(rawPos)) return null;
    const anchor = rawPos.anchor === 'composer'
      ? 'composer'
      : (rawPos.anchor === 'viewport' ? 'viewport' : 'default');
    if (anchor === 'default') return null;
    const clampInt = (v, min, max, fb) => {
      const n = Number(v);
      if (!Number.isFinite(n)) return fb;
      const r = Math.min(max, Math.max(min, Math.round(n)));
      return r === 0 ? 0 : r;
    };
    return {
      anchor,
      offsetX: clampInt(rawPos.offsetX, -4000, 4000, 0),
      offsetY: clampInt(rawPos.offsetY, -4000, 4000, 0),
      edgeX: rawPos.edgeX === 'right' ? 'right' : 'left',
      edgeY: rawPos.edgeY === 'top' ? 'top' : 'bottom',
      marginX: clampInt(rawPos.marginX, 0, 4000, 0),
      marginY: clampInt(rawPos.marginY, 0, 4000, 0),
    };
  }

  function normDockPrefs(val, base) {
    const d = val && typeof val === 'object' ? val : {};
    const b = base && typeof base === 'object'
      ? base
      : { side: 'left', catSize: 100, badgeScale: 120, sidecarAvatarSize: 64, locked: false, position: null };
    const clampInt = (v, min, max, fb) => {
      const n = Number(v);
      if (!Number.isFinite(n)) return fb;
      const r = Math.min(max, Math.max(min, Math.round(n)));
      return r === 0 ? 0 : r;
    };
    const side = d.side === 'right' || d.side === 'left'
      ? d.side
      : (b.side === 'right' ? 'right' : 'left');
    const locked = typeof d.locked === 'boolean' ? d.locked : Boolean(b.locked);
    const position = d.position !== undefined ? normDockPos(d.position) : normDockPos(b.position);
    return {
      side,
      catSize: clampInt(d.catSize, 52, 140, clampInt(b.catSize, 52, 140, 100)),
      badgeScale: clampInt(d.badgeScale, 85, 150, clampInt(b.badgeScale, 85, 150, 120)),
      sidecarAvatarSize: clampInt(d.sidecarAvatarSize, 44, 112, clampInt(b.sidecarAvatarSize, 44, 112, 64)),
      locked,
      position,
    };
  }

  function readLocalDock() {
    try {
      const raw = localStorage.getItem(DOCK_STORAGE_KEY);
      if (!raw) return null;
      return normDockPrefs(JSON.parse(raw));
    } catch {
      return null;
    }
  }

  function writeLocalDock(dock) {
    if (!dock || typeof dock !== 'object') return null;
    const clean = normDockPrefs(dock, readLocalDock());
    try { localStorage.setItem(DOCK_STORAGE_KEY, JSON.stringify(clean)); } catch {}
    return clean;
  }

  function normalizeSpriteQ(val) {
    const s = String(val || '');
    return s === '384' || s === '512' || s === '1024' ? s : '';
  }

  function readLocalSpriteQ() {
    try {
      return normalizeSpriteQ(localStorage.getItem(SPRITE_Q_KEY));
    } catch {
      return '';
    }
  }

  function writeLocalSpriteQ(q) {
    const clean = normalizeSpriteQ(q);
    if (!clean) return '';
    try { localStorage.setItem(SPRITE_Q_KEY, clean); } catch {}
    return clean;
  }

  function readLocalTypo() {
    try {
      const raw = localStorage.getItem(TYPO_STORAGE_KEY);
      if (!raw) return null;
      const obj = JSON.parse(raw);
      if (!obj || typeof obj !== 'object') return null;
      return {
        sidecarFontSize: Math.max(11, Math.min(22, Math.round(Number(obj.sidecarFontSize) || 14))),
        hostFontScale: Math.max(85, Math.min(135, Math.round(Number(obj.hostFontScale) || 100))),
      };
    } catch {
      return null;
    }
  }

  function writeLocalTypo(typo) {
    if (!typo || typeof typo !== 'object') return null;
    const clean = {
      sidecarFontSize: Math.max(11, Math.min(22, Math.round(Number(typo.sidecarFontSize) || 14))),
      hostFontScale: Math.max(85, Math.min(135, Math.round(Number(typo.hostFontScale) || 100))),
    };
    try { localStorage.setItem(TYPO_STORAGE_KEY, JSON.stringify(clean)); } catch {}
    return clean;
  }

  function withLocalTypo(cfg, fallbackTypo, fallbackSpriteQ, fallbackDock) {
    if (!cfg || typeof cfg !== 'object') return cfg;
    const out = { ...cfg };
    if (out.typography && typeof out.typography === 'object') {
      writeLocalTypo(out.typography);
    } else {
      out.typography = fallbackTypo || readLocalTypo() || { sidecarFontSize: 14, hostFontScale: 100 };
    }
    if (out.dock && typeof out.dock === 'object') {
      out.dock = writeLocalDock(out.dock);
    } else {
      out.dock = normDockPrefs(fallbackDock || readLocalDock());
    }
    const cfgQ = normalizeSpriteQ(out.spriteQuality);
    if (cfgQ) {
      writeLocalSpriteQ(cfgQ);
      out.spriteQuality = cfgQ;
    } else {
      out.spriteQuality = normalizeSpriteQ(fallbackSpriteQ) || readLocalSpriteQ() || '1024';
    }
    return out;
  }

  function notifyHostTheme(cfg, hostScheme) {
    if (cfg && typeof deps.onThemeConfigChange === 'function') {
      deps.onThemeConfigChange(cfg, hostScheme);
    }
  }

  function getRoot() {
    let el = document.getElementById('gn-theme-workshop');
    if (el) return el;
    el = document.createElement('section');
    el.id = 'gn-theme-workshop';
    el.className = 'gn-workshop-drawer hidden';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', isEmbedWorkshop ? 'true' : 'false');
    el.setAttribute('aria-label', 'Gemineko Hive 主题工坊');
    el.setAttribute('tabindex', '-1');
    const sidecarShell = document.getElementById('gemineko-sidecar-shell');
    if (sidecarShell) {
      sidecarShell.appendChild(el);
      return el;
    }
    const hdr = document.querySelector('#board > header.header') || document.body.firstChild;
    if (hdr && hdr.parentElement) {
      hdr.parentElement.insertBefore(el, hdr.nextSibling);
    } else {
      document.body.prepend(el);
    }
    return el;
  }

  function showWorkshopToast(msg, isWarn = false) {
    state.toast = msg || '';
    state.toastIsWarn = Boolean(msg && isWarn);
    state.warning = state.toastIsWarn ? state.toast : '';
    const el = getRoot().querySelector('.gn-ws-status');
    if (el) {
      el.textContent = state.toast || '调整或启用主题后实时无损作用于主窗口与基米窝侧栏';
      el.classList.toggle('is-warn', state.toastIsWarn);
    }
  }

  async function openExternal(url) {
    const safeUrl = String(url || state.brand?.repoUrl || 'https://github.com/AEmbers/gemineko-hive');
    try {
      const res = await deps.hostApi('/api/open-external', {
        method: 'POST',
        body: JSON.stringify({ url: safeUrl }),
      });
      if (res?.ok) return true;
    } catch {
      /* fallback */
    }
    try { window.open(safeUrl, '_blank', 'noopener,noreferrer'); } catch {}
    return false;
  }

  async function loadConfig(forceRefresh = false) {
    if (state.loading) return;
    state.loading = true;
    try {
      const suffix = forceRefresh ? '?refresh=1' : '';
      const [cfgRes, regRes, widgetRegRes, ghRes, hostAsarRes, startupAsarRes, skinsRes, voiceRes] = await Promise.all([
        deps.hostApi('/api/theme/config'),
        deps.hostApi(`/api/store/registry${suffix}`),
        deps.hostApi(`/api/widgets/registry${suffix}`).catch(() => null),
        deps.hostApi(`/api/github/status${suffix}`),
        deps.hostApi('/api/host-asar/status').catch(() => null),
        deps.hostApi('/api/startup-asar/status').catch(() => null),
        deps.hostApi('/api/skins/status').catch(() => null),
        deps.hostApi('/api/voice/status').catch(() => null),
      ]);
      if (cfgRes?.ok) {
        state.config = withLocalTypo(cfgRes.config);
        state.presets = cfgRes.presets || {};
        state.rolePalettes = cfgRes.rolePalettes || {};
        if (Array.isArray(cfgRes.eggCatalog)) state.eggCatalog = cfgRes.eggCatalog;
        if (cfgRes.brand) state.brand = cfgRes.brand;
        if (typeof cfgRes.backendStale === 'boolean') state.backendStale = cfgRes.backendStale;
        notifyHostTheme(state.config, cfgRes.hostScheme);
        syncWorkshopOnboardingFromConfig(state.config);
        if (state.open && onboardingFsm.getState().state === ONBOARDING_STATES.IDLE) {
          onboardingFsm.start();
        }
      }
      if (skinsRes?.ok && skinsRes.skins) state.skinsStatus = skinsRes.skins;
      if (voiceRes?.ok) state.voiceStatus = voiceRes;
      if (regRes?.ok) {
        state.registry = Array.isArray(regRes.registry) ? regRes.registry : [];
        state.registrySource = regRes.source || 'bundled';
        if (regRes.brand) state.brand = regRes.brand;
      }
      if (widgetRegRes?.ok) {
        state.widgetSlotsCatalog = Array.isArray(widgetRegRes.slots) ? widgetRegRes.slots : [];
        state.widgetRegistry = Array.isArray(widgetRegRes.registry) ? widgetRegRes.registry : [];
        state.widgetRegistrySource = widgetRegRes.source || 'bundled';
        if (typeof widgetRegRes.backendStale === 'boolean') state.backendStale = widgetRegRes.backendStale;
      }
      if (ghRes?.ok) {
        state.github = ghRes;
        if (ghRes.selfUpdate && typeof ghRes.selfUpdate === 'object') {
          state.selfUpdate = ghRes.selfUpdate;
          state.selfUpdatePending = isSelfUpdateActive(ghRes.selfUpdate);
          if (state.selfUpdatePending) startSelfUpdatePolling();
          else stopSelfUpdatePolling();
        }
      }
      if (hostAsarRes?.ok) {
        state.hostAsar = hostAsarRes;
      }
      if (startupAsarRes?.ok) {
        state.startupAsar = startupAsarRes;
      }
      render();
    } catch {
      /* ignore */
    } finally {
      state.loading = false;
    }
  }

  async function savePatchCore(patch) {
    let optimisticTypo = null;
    let optimisticQ = '';
    let optimisticDock = null;
    if (patch?.typography && typeof patch.typography === 'object') {
      optimisticTypo = writeLocalTypo({ ...(state.config?.typography || readLocalTypo() || { sidecarFontSize: 14, hostFontScale: 100 }), ...patch.typography });
      if (state.config && optimisticTypo) {
        state.config = { ...state.config, typography: optimisticTypo };
        notifyHostTheme(state.config);
      }
    }
    if (patch?.dock && typeof patch.dock === 'object') {
      optimisticDock = writeLocalDock({ ...(state.config?.dock || readLocalDock()), ...patch.dock });
      if (state.config && optimisticDock) {
        state.config = { ...state.config, dock: optimisticDock };
        notifyHostTheme(state.config);
      }
    }
    if (patch?.spriteQuality) {
      optimisticQ = writeLocalSpriteQ(patch.spriteQuality);
      if (state.config && optimisticQ) {
        state.config = { ...state.config, spriteQuality: optimisticQ };
        notifyHostTheme(state.config);
        render();
      }
    }
    try {
      const data = await deps.hostApi('/api/theme/config', {
        method: 'POST',
        body: JSON.stringify(patch),
      });
      if (data?.ok && data.config) {
        state.config = withLocalTypo(data.config, optimisticTypo, optimisticQ, optimisticDock);
        notifyHostTheme(state.config);
        render();
        showWorkshopToast(data.warning ? `已保存，壁纸提示：${data.warning}` : '✨ 已即时同步到主窗口与基米窝', Boolean(data.warning));
      }
    } catch (err) {
      render();
      showWorkshopToast(`同步失败: ${err?.message || err}`, true);
    }
  }

  async function savePatch(patch, opts = {}) {
    if (opts?.insideLock) {
      return savePatchCore(patch);
    }
    return withActionLock('保存配置', () => savePatchCore(patch));
  }

  async function resetConfig() {
    if (!requireInlineConfirm('reset', '⚠️ 再次点击「确认重置？」将恢复默认官方旗舰配置（3.5 秒后自动取消）')) {
      return;
    }
    await withActionLock('重置配置', async () => {
      try { localStorage.removeItem(TYPO_STORAGE_KEY); localStorage.removeItem(SPRITE_Q_KEY); localStorage.removeItem(DOCK_STORAGE_KEY); } catch {}
      try {
        const data = await deps.hostApi('/api/theme/reset', { method: 'POST', body: '{}' });
        if (data?.ok && data.config) {
          state.config = {
            ...data.config,
            typography: data.config.typography || { sidecarFontSize: 14, hostFontScale: 100 },
            dock: normDockPrefs(data.config.dock),
            spriteQuality: normalizeSpriteQ(data.config.spriteQuality) || '512',
          };
          notifyHostTheme(state.config);
          showWorkshopToast('已恢复默认《基米窝》官方旗舰配置');
        } else {
          showWorkshopToast(data?.error || '重置配置失败', true);
        }
      } catch (err) {
        showWorkshopToast(`重置配置失败: ${err?.message || err}`, true);
      }
    });
  }

  async function activatePack(packId) {
    await withActionLock('切换主题', async () => {
      try {
        const data = await deps.hostApi('/api/store/activate', {
          method: 'POST',
          body: JSON.stringify({ packId, syncBasePreset: true }),
        });
        if (data?.ok && data.config) {
          state.config = data.config;
          notifyHostTheme(state.config);
          await loadConfig();
          showWorkshopToast(`✨ 已应用主题「${data.config.activeThemePack?.name || '基米窝官方旗舰'}」`);
        } else {
          showWorkshopToast(data?.error || '启用主题失败', true);
        }
      } catch (err) {
        showWorkshopToast(`启用失败: ${err?.message || err}`, true);
      }
    });
  }

  async function installAndActivate(payload) {
    await withActionLock('安装主题包', async () => {
      showWorkshopToast('正在校验并安装社区主题包...');
      try {
        const data = await deps.hostApi('/api/store/install', {
          method: 'POST',
          body: JSON.stringify({ ...payload, activate: true }),
        });
        if (data?.ok) {
          state.config = data.config || state.config;
          notifyHostTheme(state.config);
          await loadConfig();
          const warnTxt = data.warnings?.length ? `（已安全清洗 ${data.warnings.length} 项）` : '';
          showWorkshopToast(`🎉 已安装并启用「${data.pack?.name || data.pack?.id}」${warnTxt}`);
        } else {
          showWorkshopToast(data?.error || '安装失败', true);
        }
      } catch (err) {
        showWorkshopToast(`安装失败: ${err?.message || err}`, true);
      }
    });
  }

  async function uninstallPack(packId) {
    const cleanId = String(packId || '').trim();
    if (!cleanId) return;
    if (!requireInlineConfirm(`uninstall-pack:${cleanId}`, `⚠️ 再次点击「确认卸载？」将移除本地主题包「${cleanId}」（3.5 秒后自动取消）`)) {
      return;
    }
    await withActionLock('卸载主题包', async () => {
      try {
        const data = await deps.hostApi('/api/store/uninstall', {
          method: 'POST',
          body: JSON.stringify({ packId: cleanId }),
        });
        if (data?.ok) {
          state.config = data.config || state.config;
          notifyHostTheme(state.config);
          await loadConfig();
          showWorkshopToast(`已卸载本地主题 ${cleanId}`);
        } else {
          showWorkshopToast(data?.error || '卸载失败', true);
        }
      } catch (err) {
        showWorkshopToast(`卸载失败: ${err?.message || err}`, true);
      }
    });
  }

  async function copyClipboardSafe(text) {
    if (!text) return false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch {}
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0;';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return Boolean(ok);
    } catch {
      return false;
    }
  }

  async function installFromSmartInput(rawInput) {
    const raw = String(rawInput || '').trim();
    if (!raw) {
      showWorkshopToast('请先粘贴好友分享的皮肤口令（GHIVE1:...）、GitHub Raw HTTPS 链接或主题 JSON', true);
      return;
    }
    if (/GWIDGET1:/i.test(raw)) {
      showWorkshopToast('检测到这是单控件口令（GWIDGET1:），请切换到「🧩 控件商店」导入', true);
      return;
    }
    if (/GHIVE1:[A-Za-z0-9_-]{16,16000}/.test(raw)) {
      await installAndActivate({ shareCode: raw });
      return;
    }
    if (/GHIVE1:/i.test(raw)) {
      showWorkshopToast('GHIVE1 皮肤口令不完整或包含非法字符，请重新完整复制整段口令', true);
      return;
    }
    if (/^http:\/\//i.test(raw)) {
      showWorkshopToast('出于安全限制，仅支持 HTTPS 链接（推荐 GitHub Raw URL），不支持明文 http://', true);
      return;
    }
    if (/^https:\/\//i.test(raw)) {
      try {
        new URL(raw);
      } catch {
        showWorkshopToast('远程主题链接格式无效，请检查 URL 是否完整', true);
        return;
      }
      await installAndActivate({ url: raw });
      return;
    }
    if (raw.startsWith('{') || raw.startsWith('[')) {
      let parsed;
      try {
        parsed = JSON.parse(raw);
      } catch {
        showWorkshopToast('主题 JSON 语法解析失败：请检查括号、引号或逗号是否完整', true);
        return;
      }
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        showWorkshopToast('主题 JSON 格式无效：必须是 JSON 对象（{ ... }）', true);
        return;
      }
      await installAndActivate({ pack: parsed });
      return;
    }
    showWorkshopToast('无法识别的导入内容：请粘贴 GHIVE1: 皮肤口令、HTTPS 主题链接或完整 JSON', true);
  }

  function focusEngineCard(cardId) {
    const card = document.getElementById(cardId);
    if (!card) return;
    card.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
    card.classList.remove('is-focus-pulse');
    void card.offsetWidth;
    card.classList.add('is-focus-pulse');
    setTimeout(() => card.classList.remove('is-focus-pulse'), 1400);
    const focusField = card.querySelector('textarea, input');
    try { focusField?.focus?.({ preventScroll: true }); } catch {}
  }

  function readShareDraftFromDom() {
    const root = document.getElementById('gn-theme-workshop');
    if (!root) return { ...(state.exportDraft || {}) };
    const getVal = (k) => String(root.querySelector(`[data-ws-exp="${k}"]`)?.value || '').trim();
    const draft = {
      name: getVal('name'),
      authorName: getVal('authorName'),
      description: getVal('description'),
    };
    state.exportDraft = draft;
    return draft;
  }

  async function exportCurrentPack(meta, mode = 'file') {
    await withActionLock('导出主题包', async () => {
      try {
        const payload = meta && typeof meta === 'object' ? { ...meta } : readShareDraftFromDom();
        state.exportDraft = {
          name: String(payload.name || ''),
          authorName: String(payload.authorName || ''),
          description: String(payload.description || ''),
        };
        const data = await deps.hostApi('/api/store/export', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        if (data?.ok && data.pack) {
          state.exportedPack = data;
          if (mode === 'code') {
            const copyText = data.shareText || data.shareCode || JSON.stringify(data.pack, null, 2);
            await copyClipboardSafe(copyText);
            showWorkshopToast('🎉 皮肤口令已复制！直接发给微信好友、小红书或评论区，别人一粘就能穿上~');
            return;
          }
          if (mode === 'submit') {
            await copyClipboardSafe(JSON.stringify(data.pack, null, 2));
            showWorkshopToast('🚀 皮肤配置已自动复制到剪贴板，正在打开投稿页，直接粘贴提交即可！');
            void openExternal(data.submitUrl || state.brand?.submitThemeUrl || 'https://github.com/AEmbers/gemineko-hive/issues/new?template=theme-submission.yml');
            return;
          }
          const jsonStr = JSON.stringify(data.pack, null, 2);
          const blob = new Blob([jsonStr], { type: 'application/json' });
          const blobUrl = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = blobUrl;
          a.download = data.filename || `${data.pack.id}.gemineko-theme.json`;
          document.body.appendChild(a);
          a.click();
          a.remove();
          setTimeout(() => URL.revokeObjectURL(blobUrl), 1500);
          await copyClipboardSafe(jsonStr);
          showWorkshopToast(`💾 已保存皮肤文件 ${data.filename}（可发给好友拖入即用）`);
        } else {
          showWorkshopToast(data?.error || '生成皮肤失败', true);
        }
      } catch (err) {
        showWorkshopToast(`生成皮肤失败: ${err?.message || err}`, true);
      }
    });
  }

  const MCP_STUDIO_PROMPT_PREFIX = '请使用 Gemineko Theme Studio MCP（先调 theme_studio_get_spec）帮我定制一套全控件皮肤并实时热预览，我想要的风格是：';

  async function launchMcpStudioChat() {
    await copyClipboardSafe(MCP_STUDIO_PROMPT_PREFIX);
    try {
      await deps.hostApi('/api/theme/event', {
        method: 'POST',
        body: JSON.stringify({
          type: 'launch-mcp-studio',
          role: 'neon',
          source: 'sidecar',
          newChat: true,
          prompt: MCP_STUDIO_PROMPT_PREFIX,
        }),
      });
      showWorkshopToast('✨ 正在主窗口开启新会话并预填 AI 捏皮肤前缀，直接在后面描述风格或贴图即可！');
    } catch {
      showWorkshopToast('📋 已复制 AI 捏皮肤调用前缀，在新会话输入框粘贴即可开始定制！');
    }
  }

  async function triggerSidecarEgg(type, extra = {}) {
    try {
      await deps.hostApi('/api/theme/event', {
        method: 'POST',
        body: JSON.stringify({ type, role: 'neon', source: 'sidecar', ...extra }),
      });
      deps.sidecarBanner(
        type === 'hive-poke-burst'
          ? '💥 已从基米窝发出全员集结信号，快看主窗口下方 5 只哈基米巡游！'
          : (type === 'replay-egg'
            ? '▶ 已在主对话区召唤该哈基米彩蛋重温 ✨'
            : (type === 'supreme-maodie-parade'
              ? '👑 至尊圆头耄耋星河大阅兵双端开启！'
              : '🐾 爪印星尘雨已在主对话区飘落喵~')),
      );
    } catch {}
  }

  let alchemyTimer = null;
  function clearAlchemyTimer() {
    if (alchemyTimer) {
      clearTimeout(alchemyTimer);
      alchemyTimer = null;
    }
  }
  function triggerAlchemy() {
    if (!state.config || state.config.enabled === false || state.config.focusMode === true) return;
    clearAlchemyTimer();
    const cur = state.config;
    if (!state.alchemy?.snapshot) {
      state.alchemy = {
        snapshot: {
          preset: cur.preset,
          themeIntensity: cur.themeIntensity,
          accentMode: cur.accentMode,
        },
        label: '',
      };
    }
    const presetChoices = ['nebula-day', 'cream-paper', 'starry-nest', 'carbon-obsidian'];
    const intChoices = ['optical-neko', 'vivid'];
    const roleChoices = ['neon', 'hydrogen', 'helium', 'carbon', 'claude', 'gpt'];
    const pick = (arr, curVal) => {
      const alt = arr.filter((x) => x !== curVal);
      return (alt.length ? alt : arr)[Math.floor(Math.random() * (alt.length ? alt.length : arr.length))];
    };
    const nextPatch = {
      enabled: true,
      activeThemePackId: 'official-gemineko',
      preset: pick(presetChoices, cur.preset),
      themeIntensity: pick(intChoices, cur.themeIntensity),
      accentMode: pick(roleChoices, cur.accentMode),
    };
    state.alchemy.label = `${nextPatch.preset} × ${nextPatch.accentMode}`;
    state.config = { ...cur, ...nextPatch };
    notifyHostTheme(state.config);
    const root = document.getElementById('gn-theme-workshop');
    if (root) {
      root.classList.remove('gn-egg-alchemy-glow');
      void root.offsetWidth;
      root.classList.add('gn-egg-alchemy-glow');
    }
    render();
    deps.onWorkshopEggUnlock?.('workshop-alchemy', '哈基米炼丹盲盒试妆');
    alchemyTimer = setTimeout(() => {
      void revertAlchemy();
    }, 6200);
  }
  async function keepAlchemy() {
    clearAlchemyTimer();
    const cur = state.config;
    state.alchemy = null;
    if (cur) {
      await savePatch({
        enabled: true,
        activeThemePackId: 'official-gemineko',
        preset: cur.preset,
        themeIntensity: cur.themeIntensity,
        accentMode: cur.accentMode,
      });
    }
  }
  function revertAlchemy() {
    clearAlchemyTimer();
    const snap = state.alchemy?.snapshot;
    state.alchemy = null;
    if (snap && state.config) {
      state.config = { ...state.config, ...snap };
      notifyHostTheme(state.config);
    }
    render();
  }
  async function resetEggProgress() {
    if (!requireInlineConfirm('reset-eggs', '⚠️ 再次点击「确认重置？」将清空已收集的 12 枚彩蛋记录（3.5 秒后自动取消）')) {
      return;
    }
    await withActionLock('重置彩蛋图鉴', async () => {
      try {
        const data = await deps.hostApi('/api/theme/egg/reset', { method: 'POST', body: '{}' });
        if (data?.ok && data.config) {
          state.config = withLocalTypo(data.config);
          notifyHostTheme(state.config);
          showWorkshopToast('已重置 12 枚彩蛋图鉴，重新探索吧 🥚');
        }
      } catch {}
    });
  }

  async function pickLocalWallpaper() {
    await withActionLock('选择本地壁纸', async () => {
      showWorkshopToast('正在打开系统媒体选择器...');
      try {
        const res = await deps.hostApi('/api/wallpaper/pick', { method: 'POST', body: '{}' });
        if (res?.ok && !res.canceled && res.path) {
          await savePatch({ wallpaper: { ...(state.config?.wallpaper || {}), mode: 'custom', filePath: res.path } }, { insideLock: true });
        } else if (res?.error) {
          showWorkshopToast(res.error, true);
        } else {
          showWorkshopToast('已取消选择文件');
        }
      } catch {
        showWorkshopToast('选择失败，请检查文件格式与权限', true);
      }
    });
  }

  async function pickLocalWatermark() {
    await withActionLock('选择角落立绘', async () => {
      showWorkshopToast('正在选择角落透明二次元立绘...');
      try {
        const res = await deps.hostApi('/api/watermark/pick', { method: 'POST', body: '{}' });
        if (res?.ok && !res.canceled && res.path) {
          await savePatch({ watermark: { ...(state.config?.watermark || {}), enabled: true, role: 'custom', customFilePath: res.path } }, { insideLock: true });
        } else if (res?.error) {
          showWorkshopToast(res.error, true);
        } else {
          showWorkshopToast('已取消选择立绘');
        }
      } catch {
        showWorkshopToast('选择失败，请检查图片格式', true);
      }
    });
  }

  async function pickCustomSkin(mode = 'file') {
    await withActionLock('替换角色立绘', async () => {
      showWorkshopToast(mode === 'dir' ? '正在打开本机立绘目录选择器...' : '正在打开本机立绘图片选择器...');
      try {
        const res = await deps.hostApi('/api/skins/pick', {
          method: 'POST',
          body: JSON.stringify({ mode }),
        });
        if (res?.ok && res.config) {
          state.config = withLocalTypo(res.config);
          notifyHostTheme(state.config);
        }
        if (res?.ok && !res.canceled) {
          showWorkshopToast(mode === 'dir' ? '📁 已挂载自定义立绘目录并生效！' : '🖼️ 已挂载自定义立绘图片并生效！');
        } else if (res?.error) {
          showWorkshopToast(res.error, true);
        } else {
          showWorkshopToast('已取消选择自定义立绘');
        }
      } catch {
        showWorkshopToast('选择自定义立绘失败，请检查权限与文件格式', true);
      }
    });
  }

  async function resetCustomSkin() {
    await withActionLock('恢复默认立绘', async () => {
      try {
        const res = await deps.hostApi('/api/skins/pick', {
          method: 'POST',
          body: JSON.stringify({ reset: true }),
        });
        if (res?.ok && res.config) {
          state.config = withLocalTypo(res.config);
          notifyHostTheme(state.config);
          showWorkshopToast('↺ 已清除自定义立绘并恢复官方原版立绘');
        } else {
          showWorkshopToast(res?.error || '恢复默认立绘失败', true);
        }
      } catch {
        showWorkshopToast('恢复默认立绘失败', true);
      }
    });
  }

  function renderPreviewMini(t) {
    const sw = Array.isArray(t.swatches) && t.swatches.length ? t.swatches : ['#FFFFFF', '#6366F1', '#EC4899', '#38BDF8'];
    const isDark = t.scheme === 'dark' || t.basePreset === 'carbon-obsidian' || t.basePreset === 'starry-nest';
    const bgCanvas = escWorkshopHtml(sw[0] || (isDark ? '#0B0D14' : '#FFFFFF'));
    const c1 = escWorkshopHtml(t.accent?.primary || sw[1] || '#6366F1');
    const c2 = escWorkshopHtml(t.accent?.accent2 || sw[2] || '#EC4899');
    const c3 = escWorkshopHtml(t.accent?.accent3 || sw[3] || '#38BDF8');
    const sbBg = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.06)';
    const cardBg = isDark ? 'rgba(255,255,255,0.11)' : 'rgba(255,255,255,0.92)';
    const grad = escWorkshopHtml(t.accent?.gradient || `linear-gradient(90deg, ${c1}, ${c2}, ${c3})`);
    return `
      <div class="gn-store-preview" style="background:${bgCanvas};">
        <div class="gn-pv-aurora" style="background:radial-gradient(circle at 24% 92%, ${c1}55, transparent 58%), radial-gradient(circle at 78% 88%, ${c2}50, transparent 56%), radial-gradient(circle at 52% 100%, ${c3}44, transparent 62%);"></div>
        <div class="gn-pv-sidebar" style="background:${sbBg};">
          <span class="gn-pv-dot" style="background:${grad};"></span>
          <span class="gn-pv-bar" style="background:${c1}55;"></span>
          <span class="gn-pv-bar"></span>
        </div>
        <div class="gn-pv-main">
          <div class="gn-pv-gem" style="color:${c1};">✦</div>
          <div class="gn-pv-composer" style="background:${cardBg};border-top:2px solid ${c1};box-shadow:0 4px 12px ${c2}33;"></div>
        </div>
      </div>
    `;
  }

  function renderSwitchRow(label, attrsHtml, checked) {
    return `
      <label class="gn-switch-row">
        <span>${label}</span>
        <input type="checkbox" class="gn-switch" ${attrsHtml} ${checked ? 'checked' : ''} />
      </label>
    `;
  }

  async function triggerSelfUpdate(trigger = 'workshop-panel') {
    if (state.selfUpdatePending || isSelfUpdateActive(state.selfUpdate)) return;
    selfUpdatePollSeq += 1;
    selfUpdateConsecutiveFailures = 0;
    state.selfUpdatePending = true;
    state.selfUpdate = {
      ...(state.selfUpdate || {}),
      state: 'checking',
      progress: 5,
      message: '正在连接 GitHub 获取最新版更新包...',
      lastError: '',
    };
    showWorkshopToast('⚡ 正在检查并下载最新版 Gemineko Hive...');
    render();
    try {
      const res = await deps.hostApi('/api/system/self-update', {
        method: 'POST',
        noRetryOnError: true,
        body: JSON.stringify({ trigger, async: true }),
      });
      selfUpdatePollSeq += 1;
      if (res?.status) state.selfUpdate = res.status;
      if (res?.accepted) {
        state.selfUpdatePending = isSelfUpdateActive(state.selfUpdate) || true;
        if (state.selfUpdate?.message) showWorkshopToast(state.selfUpdate.message);
        startSelfUpdatePolling();
        render();
        return;
      }
      state.selfUpdatePending = false;
      stopSelfUpdatePolling();
      if (res?.ok) {
        if (res.alreadyLatest) {
          state.selfUpdate = { ...(state.selfUpdate || {}), state: 'done', progress: 100 };
          showWorkshopToast(`✅ 当前已是最新版本 v${res.currentVersion || state.github?.currentVersion || '1.0.0'}`);
        } else {
          if (state.github) {
            state.github = {
              ...state.github,
              hasUpdate: false,
              currentVersion: res.toVersion,
              latestVersion: res.toVersion,
            };
          }
          const extra = res.asarUpdateHint ? ` ${res.asarUpdateHint}` : '';
          showWorkshopToast(
            res.restarting
              ? `🎉 已更新至 v${res.toVersion}，正在自动热重启后台并刷新主窗口（约 2 秒）...${extra}`
              : `🎉 已更新至 v${res.toVersion}！请重新开关插件或重启 Antigravity 生效。${extra}`,
          );
        }
      } else {
        const errText = res?.error || '自动更新失败，请检查网络连接后重试';
        state.selfUpdate = { ...(state.selfUpdate || {}), state: 'error', progress: 0, lastError: errText, message: `更新失败：${errText}` };
        showWorkshopToast(errText, true);
      }
      render();
    } catch (err) {
      let reconciled = false;
      try {
        const stRes = await deps.hostApi('/api/system/update-status', { method: 'GET', noRetryOnError: true });
        if (stRes?.updater && typeof stRes.updater === 'object') {
          state.selfUpdate = stRes.updater;
          state.selfUpdatePending = isSelfUpdateActive(stRes.updater);
          reconciled = true;
          if (state.selfUpdatePending) {
            startSelfUpdatePolling();
          } else {
            stopSelfUpdatePolling();
            applySelfUpdateTerminalToast(state.selfUpdate);
          }
        }
      } catch {}
      if (!reconciled) {
        const errMsg = err?.message || String(err);
        state.selfUpdatePending = false;
        stopSelfUpdatePolling();
        state.selfUpdate = {
          ...(state.selfUpdate || {}),
          state: 'error',
          progress: 0,
          lastError: errMsg,
          message: `自动更新失败：${errMsg}`,
        };
        showWorkshopToast(`自动更新失败：${errMsg}`, true);
      }
      render();
    }
  }

  async function triggerSidecarRestart(reason = 'workshop-upgrade') {
    if (state.sidecarRestarting) return { ok: true, restarting: true };
    state.sidecarRestarting = true;
    showWorkshopToast('♻️ 检测到新版后台控件引擎，正在自动热重启后台服务并刷新主窗口（约 2 秒）...');
    render();
    try {
      const res = await deps.hostApi('/api/dev/restart-sidecar', {
        method: 'POST',
        body: JSON.stringify({ reason }),
      });
      if (res?.ok && res?.restarting) {
        showWorkshopToast('♻️ 后台服务正在自动热重启，主窗口将于 2 秒内自动切到新版并生效，无需手动操作！');
        setTimeout(() => {
          state.sidecarRestarting = false;
          state.backendStale = false;
        }, 4500);
        return { ok: true, restarting: true };
      }
      state.sidecarRestarting = false;
      render();
      return { ok: false, unsupported: true };
    } catch {
      state.sidecarRestarting = false;
      render();
      return { ok: false, unsupported: true };
    }
  }

  async function activateWidgetPack(slot, packId) {
    await withActionLock('切换控件', async () => {
      try {
        const res = await deps.hostApi('/api/widgets/activate', {
          method: 'POST',
          body: JSON.stringify({ slot, packId }),
        });
        if (!res?.ok) {
          const errMsg = String(res?.error || '未知错误');
          if (/未知控件槽位|未找到控件包/.test(errMsg)) {
            const rst = await triggerSidecarRestart('activate-widget-missing');
            if (rst.ok) return;
            showWorkshopToast('提示：后台 Sidecar 仍运行在旧版缓存中，在插件列表重新开关一次「Gemineko Hive」（或重启 Antigravity）即可一键启用最新控件！', true);
          } else {
            showWorkshopToast(`切换控件失败：${errMsg}`, true);
          }
          return;
        }
        state.config = withLocalTypo(res.config);
        notifyHostTheme(state.config);
        if (typeof res.backendStale === 'boolean') state.backendStale = res.backendStale;
        const expectedRenderer = OFFICIAL_EXPECTED_RENDERERS[packId] || '';
        const actualRenderer = String(res.config?.activeWidgetPacks?.[slot]?.renderer || '').trim().toLowerCase();
        const wasDowngraded = Boolean(expectedRenderer && actualRenderer && actualRenderer !== expectedRenderer);
        if (wasDowngraded || res.backendStale === true) {
          const rst = await triggerSidecarRestart(wasDowngraded ? 'renderer-downgraded' : 'backend-stale');
          if (rst.ok) return;
          showWorkshopToast('⚠️ 控件配置已保存，但后台 Sidecar 仍运行在旧版进程中（已拦截静默降级）。请在插件列表重开一次「Gemineko Hive」或重启 Antigravity 即刻生效！', true);
          return;
        }
        const slotMeta = (state.widgetSlotsCatalog || []).find((s) => s.id === slot);
        const packMeta = (state.widgetRegistry || []).find((p) => p.id === packId);
        const label = packId === 'native' ? '原版原生' : (packMeta?.name || packId);
        showWorkshopToast(`🧩 槽位「${slotMeta?.label || slot}」已热切换为：${label}`);
      } catch {
        showWorkshopToast(
          state.sidecarRestarting
            ? '♻️ 后台 Sidecar 正在恢复连接，请 2 秒后再试'
            : '切换控件失败：无法连接 Sidecar（若刚更新过插件，请稍候 2 秒重试或重新开关插件）',
          true,
        );
      }
    });
  }

  async function installWidgetFromSmartInput(rawInput) {
    const text = String(rawInput || '').trim();
    if (!text) {
      showWorkshopToast('请先粘贴 GWIDGET1: 口令、GitHub Raw HTTPS 链接或控件 JSON', true);
      return;
    }
    if (/GHIVE1:/i.test(text)) {
      showWorkshopToast('检测到这是全局主题包口令（GHIVE1:），请切换到「🏪 主题商店」导入；控件商店请使用 GWIDGET1: 口令', true);
      return;
    }
    const payload = { activate: true };
    if (/GWIDGET1:[A-Za-z0-9_-]{16,16000}/.test(text)) {
      payload.shareCode = text;
    } else if (/GWIDGET1:/i.test(text)) {
      showWorkshopToast('GWIDGET1 控件口令不完整或包含非法字符，请重新完整复制整段口令', true);
      return;
    } else if (/^http:\/\//i.test(text)) {
      showWorkshopToast('出于安全限制，仅支持 HTTPS 远程链接（推荐 GitHub Raw URL），不支持明文 http://', true);
      return;
    } else if (/^https:\/\//i.test(text)) {
      try {
        new URL(text);
      } catch {
        showWorkshopToast('远程控件链接格式无效，请检查 URL 是否完整', true);
        return;
      }
      payload.url = text;
    } else if (text.startsWith('{') || text.startsWith('[')) {
      let parsed;
      try {
        parsed = JSON.parse(text);
      } catch {
        showWorkshopToast('JSON 语法解析失败：请检查括号、引号或逗号是否复制完整', true);
        return;
      }
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        showWorkshopToast('JSON 格式无效：单控件定义必须是 JSON 对象（{ ... }）', true);
        return;
      }
      if (!parsed.id || !parsed.slot) {
        showWorkshopToast('控件 JSON 缺少必填字段（至少需包含 id、slot 与 name）', true);
        return;
      }
      payload.pack = parsed;
    } else {
      showWorkshopToast('无法识别的导入内容：请粘贴 GWIDGET1:... 口令、HTTPS JSON 链接或以 { 开头的控件 JSON', true);
      return;
    }

    await withActionLock('安装控件', async () => {
      try {
        const res = await deps.hostApi('/api/widgets/install', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        if (!res?.ok) {
          showWorkshopToast(`导入控件失败：${res?.error || '安全校验未通过'}`, true);
          return;
        }
        if (res.config) {
          state.config = withLocalTypo(res.config);
          notifyHostTheme(state.config);
        }
        const regRes = await deps.hostApi('/api/widgets/registry').catch(() => null);
        if (regRes?.ok) {
          state.widgetSlotsCatalog = Array.isArray(regRes.slots) ? regRes.slots : state.widgetSlotsCatalog;
          state.widgetRegistry = Array.isArray(regRes.registry) ? regRes.registry : state.widgetRegistry;
        }
        const warnHint = Array.isArray(res.warnings) && res.warnings.length > 0 ? `（安全清洗 ${res.warnings.length} 项）` : '';
        showWorkshopToast(`🧩 已安装并启用控件「${res.pack?.name || res.pack?.id}」${warnHint}`);
      } catch {
        showWorkshopToast('导入控件失败：网络连接异常，请检查 Sidecar 状态', true);
      }
    });
  }

  async function uninstallWidgetPack(packId) {
    const cleanId = String(packId || '').trim();
    if (!cleanId) return;
    if (!requireInlineConfirm(`uninstall-widget:${cleanId}`, `⚠️ 再次点击「确认卸载？」将移除本地控件「${cleanId}」（3.5 秒后自动取消）`)) {
      return;
    }
    await withActionLock('卸载控件', async () => {
      try {
        const res = await deps.hostApi('/api/widgets/uninstall', {
          method: 'POST',
          body: JSON.stringify({ packId: cleanId }),
        });
        if (!res?.ok) {
          showWorkshopToast(`卸载控件失败：${res?.error || '未知错误'}`, true);
          return;
        }
        if (res.config) {
          state.config = withLocalTypo(res.config);
          notifyHostTheme(state.config);
        }
        const regRes = await deps.hostApi('/api/widgets/registry').catch(() => null);
        if (regRes?.ok) {
          state.widgetRegistry = Array.isArray(regRes.registry) ? regRes.registry : state.widgetRegistry;
        }
        showWorkshopToast(`🗑 已卸载本地控件 ${cleanId}`);
      } catch {
        showWorkshopToast('卸载控件失败：网络异常', true);
      }
    });
  }

  async function shareWidgetPackCode(packId) {
    await withActionLock('生成控件口令', async () => {
      try {
        const res = await deps.hostApi('/api/widgets/share-code', {
          method: 'POST',
          body: JSON.stringify({ packId }),
        });
        if (!res?.ok) {
          showWorkshopToast(`生成控件口令失败：${res?.error || '未知错误'}`, true);
          return;
        }
        state.widgetShareResult = res;
        const copied = await copyClipboardSafe(res.shareText || res.shareCode || '');
        showWorkshopToast(copied ? `📋 「${res.pack?.name || packId}」口令已复制到剪贴板，发给好友即可 1 秒装上！` : '口令已生成，可手动全选复制');
      } catch {
        showWorkshopToast('生成控件口令失败：网络异常', true);
      }
    });
  }

  function renderWidgetPreviewMini(p, slotMeta, isDarkUi = false) {
    const sw = Array.isArray(p.swatches) && p.swatches.length ? p.swatches : ['#8B5CF6', '#38BDF8', '#EC4899'];
    const c1 = escWorkshopHtml(sw[0] || '#8B5CF6');
    const c2 = escWorkshopHtml(sw[1] || '#38BDF8');
    const c3 = escWorkshopHtml(sw[2] || '#EC4899');
    const renderer = String(p.renderer || '').toLowerCase();
    const slot = String(p.slot || '').toLowerCase();
    const slotBadge = slotMeta ? `${slotMeta.icon} ${escWorkshopHtml(slotMeta.label)}` : escWorkshopHtml(p.slot || '');
    const gid = `gkwp_${String(p.id || 'x').replace(/[^a-zA-Z0-9]/g, '_')}`;
    const darkScene = isDarkUi || renderer === 'terminal-log' || renderer === 'starlight-sketch' || renderer === 'quick-flash';
    const stageBg = darkScene
      ? `linear-gradient(135deg, ${c1}26 0%, #0F1529 52%, ${c2}22 100%)`
      : `linear-gradient(135deg, ${c1}14 0%, #F7F9FF 48%, ${c2}18 100%)`;
    const stageBorder = darkScene ? 'rgba(148,163,184,0.22)' : `${c1}2e`;
    const badgeStyle = darkScene
      ? 'background:rgba(15,23,42,0.74);color:#F8FAFC;border:1px solid rgba(255,255,255,0.16);'
      : `background:rgba(255,255,255,0.90);color:#1E293B;border:1px solid ${c1}34;box-shadow:0 2px 6px rgba(15,23,42,0.06);`;
    const surf = darkScene ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.92)';
    const surfSoft = darkScene ? 'rgba(255,255,255,0.045)' : 'rgba(255,255,255,0.68)';
    const strokeSub = darkScene ? 'rgba(255,255,255,0.14)' : 'rgba(15,23,42,0.10)';
    const ink = darkScene ? '#F8FAFC' : '#1E293B';
    const inkSub = darkScene ? '#CBD5E1' : '#64748B';
    const inkFade = darkScene ? '#94A3B8' : '#94A3B8';

    if (p.previewUrl && /^https:\/\//i.test(p.previewUrl)) {
      return `<div class="gn-widget-preview" style="position:relative;height:106px;border-radius:11px;overflow:hidden;border:1px solid ${stageBorder};background:${stageBg};"><img src="${escWorkshopHtml(p.previewUrl)}" alt="${escWorkshopHtml(p.name)}" style="width:100%;height:100%;object-fit:cover;display:block;" /><span style="position:absolute;top:6px;left:7px;font-size:10px;font-weight:700;padding:2px 8px;border-radius:999px;${badgeStyle}backdrop-filter:blur(6px);">${slotBadge}</span></div>`;
    }

    let scene = '';
    if (renderer === 'character-roster') {
      scene = `<rect x="14" y="12" width="76" height="62" rx="9" fill="url(#${gid}g)" opacity="0.22" stroke="${c1}" stroke-opacity="0.55"/><circle cx="52" cy="34" r="13" fill="${c1}" opacity="0.88"/><path d="M40 24 L44 14 L50 22 M64 24 L60 14 L54 22" stroke="${c3}" stroke-width="2" fill="none" stroke-linecap="round"/><rect x="24" y="54" width="56" height="4" rx="2" fill="${c2}" opacity="0.88"/><rect x="24" y="61" width="40" height="3" rx="1.5" fill="${c3}" opacity="0.72"/><rect x="98" y="14" width="128" height="16" rx="6" fill="${surf}" stroke="${c1}" stroke-opacity="0.75"/><circle cx="110" cy="22" r="3.5" fill="${c2}"/><rect x="119" y="19" width="56" height="5" rx="2.5" fill="${ink}" opacity="0.9"/><circle cx="212" cy="22" r="3" fill="${c3}"/><rect x="98" y="35" width="128" height="16" rx="6" fill="${surfSoft}" stroke="${strokeSub}"/><circle cx="110" cy="43" r="3.5" fill="${c1}" opacity="0.8"/><rect x="119" y="40" width="68" height="5" rx="2.5" fill="${inkSub}" opacity="0.8"/><rect x="98" y="56" width="128" height="16" rx="6" fill="${surfSoft}" stroke="${strokeSub}"/><circle cx="110" cy="64" r="3.5" fill="${c3}" opacity="0.75"/><rect x="119" y="61" width="48" height="5" rx="2.5" fill="${inkFade}" opacity="0.75"/>`;
    } else if (renderer === 'element-matrix') {
      scene = `<rect x="24" y="10" width="192" height="14" rx="7" fill="url(#${gid}g)" opacity="0.28" stroke="${c2}" stroke-opacity="0.65"/><text x="120" y="20" text-anchor="middle" font-size="8" font-weight="700" fill="${ink}">ORCHESTRATOR BRIDGE</text><g font-family="ui-monospace,monospace" font-weight="800" font-size="11" text-anchor="middle"><rect x="24" y="30" width="42" height="44" rx="8" fill="${c2}" fill-opacity="0.24" stroke="${c2}"/><text x="45" y="52" fill="${ink}">Ne</text><circle cx="45" cy="64" r="2.2" fill="${c2}"/><rect x="74" y="30" width="42" height="44" rx="8" fill="${c1}" fill-opacity="0.18" stroke="${c1}" stroke-opacity="0.65"/><text x="95" y="52" fill="${ink}">H</text><circle cx="95" cy="64" r="2.2" fill="${c1}"/><rect x="124" y="30" width="42" height="44" rx="8" fill="${c3}" fill-opacity="0.16" stroke="${c3}" stroke-opacity="0.6"/><text x="145" y="52" fill="${ink}">C</text><circle cx="145" cy="64" r="2.2" fill="${c3}"/><rect x="174" y="30" width="42" height="44" rx="8" fill="${surf}" stroke="${strokeSub}"/><text x="195" y="52" fill="${inkSub}">Fl</text><circle cx="195" cy="64" r="2.2" fill="#F59E0B"/></g>`;
    } else if (renderer === 'galaxy-map') {
      scene = `<line x1="26" y1="68" x2="214" y2="68" stroke="rgba(148,163,184,0.34)" stroke-dasharray="3 3"/><line x1="26" y1="14" x2="26" y2="68" stroke="rgba(148,163,184,0.34)" stroke-dasharray="3 3"/><polyline points="48,54 84,36 122,42 158,24 196,20" fill="none" stroke="url(#${gid}g)" stroke-width="1.8" stroke-opacity="0.85"/><circle cx="48" cy="54" r="4" fill="${c1}"/><circle cx="84" cy="36" r="4.8" fill="${c2}"/><circle cx="122" cy="42" r="4.2" fill="${c1}"/><circle cx="158" cy="24" r="5.5" fill="${c3}"/><circle cx="196" cy="20" r="7" fill="${c2}" stroke="#FFFFFF" stroke-width="1.5"/><circle cx="110" cy="22" r="3" fill="#F59E0B" opacity="0.88"/><circle cx="168" cy="50" r="3.2" fill="#10B981" opacity="0.88"/><rect x="142" y="58" width="70" height="16" rx="8" fill="${surf}" stroke="${c2}" stroke-opacity="0.65"/><text x="177" y="69" text-anchor="middle" font-size="7.5" font-weight="700" fill="${ink}">Gemini 4 Neon</text>`;
    } else if (renderer === 'prism-fan') {
      scene = `<g transform="translate(120,56)"><rect x="-86" y="-26" width="38" height="48" rx="7" transform="rotate(-22)" fill="${c1}" fill-opacity="0.20" stroke="${c1}" stroke-opacity="0.55"/><rect x="-48" y="-30" width="40" height="52" rx="7" transform="rotate(-10)" fill="${c2}" fill-opacity="0.24" stroke="${c2}" stroke-opacity="0.62"/><rect x="10" y="-30" width="40" height="52" rx="7" transform="rotate(10)" fill="${c3}" fill-opacity="0.24" stroke="${c3}" stroke-opacity="0.62"/><rect x="48" y="-26" width="38" height="48" rx="7" transform="rotate(22)" fill="${c1}" fill-opacity="0.20" stroke="${c1}" stroke-opacity="0.55"/><rect x="-24" y="-38" width="48" height="60" rx="9" fill="url(#${gid}g)" fill-opacity="0.34" stroke="${c1}" stroke-opacity="0.82" stroke-width="1.3"/><circle cx="0" cy="-16" r="9" fill="${c3}" opacity="0.92"/><rect x="-15" y="2" width="30" height="4" rx="2" fill="${ink}" opacity="0.92"/><rect x="-11" y="10" width="22" height="3" rx="1.5" fill="${inkSub}" opacity="0.75"/></g>`;
    } else if (renderer === 'constellation') {
      scene = `<polyline points="42,30 78,44 108,26 142,40 172,56 202,42" fill="none" stroke="url(#${gid}g)" stroke-width="2" stroke-linecap="round"/><polygon points="42,19 46,27 54,30 46,33 42,41 38,33 30,30 38,27" fill="${c3}" stroke="#FFFFFF" stroke-width="1.1"/><circle cx="78" cy="44" r="5" fill="${c3}"/><circle cx="108" cy="26" r="4.8" fill="${c2}"/><circle cx="142" cy="40" r="4.5" fill="${c1}"/><circle cx="172" cy="56" r="3.5" fill="${c1}" opacity="0.76"/><circle cx="202" cy="42" r="3" fill="${c2}" opacity="0.62"/><text x="42" y="56" text-anchor="middle" font-size="7.5" font-weight="700" fill="${c3}">极高</text><text x="108" y="45" text-anchor="middle" font-size="7.5" font-weight="700" fill="${c2}">中</text><text x="142" y="58" text-anchor="middle" font-size="7.5" font-weight="700" fill="${c1}">低</text>`;
    } else if (renderer === 'astrolabe-arc') {
      scene = `<path d="M 46 66 A 76 76 0 0 1 194 66" fill="none" stroke="url(#${gid}g)" stroke-width="2.8" stroke-linecap="round"/><path d="M 64 66 A 58 58 0 0 1 176 66" fill="none" stroke="${c2}" stroke-opacity="0.42" stroke-dasharray="3 4"/><polygon points="120,42 128,54 120,66 112,54" fill="${c1}" stroke="#FFFFFF" stroke-width="1.4"/><circle cx="62" cy="44" r="4.2" fill="#10B981"/><circle cx="96" cy="22" r="4.6" fill="${c1}"/><circle cx="144" cy="22" r="5" fill="${c2}"/><circle cx="178" cy="44" r="5.5" fill="${c3}" stroke="#FFFFFF" stroke-width="1"/>`;
    } else if (renderer === 'gravity-core') {
      scene = `<circle cx="120" cy="44" r="32" fill="none" stroke="${c1}" stroke-opacity="0.38" stroke-dasharray="4 3"/><circle cx="120" cy="44" r="23" fill="none" stroke="${c2}" stroke-opacity="0.70" stroke-width="1.8"/><circle cx="120" cy="44" r="14" fill="none" stroke="${c3}" stroke-opacity="0.92" stroke-width="2.2"/><polygon points="120,36 126,44 120,52 114,44" fill="${c1}" stroke="#FFFFFF" stroke-width="1.2"/><circle cx="143" cy="44" r="3.5" fill="${c2}"/><circle cx="94" cy="28" r="3" fill="${c3}"/>`;
    } else if (renderer === 'crystal-array') {
      scene = `<line x1="48" y1="68" x2="192" y2="68" stroke="url(#${gid}g)" stroke-width="2.2" stroke-linecap="round"/><polygon points="68,66 76,48 84,66" fill="#10B981" fill-opacity="0.86"/><polygon points="96,66 106,36 116,66" fill="${c1}" fill-opacity="0.88"/><polygon points="128,66 138,26 148,66" fill="${c2}" fill-opacity="0.92"/><polygon points="160,66 172,14 184,66" fill="${c3}" stroke="#FFFFFF" stroke-width="1.1"/>`;
    } else if (renderer === 'prism-capsule') {
      scene = `<rect x="44" y="12" width="12" height="62" rx="6" fill="url(#${gid}g)" fill-opacity="0.28" stroke="${c1}" stroke-opacity="0.72"/><circle cx="50" cy="24" r="2.2" fill="${inkSub}" opacity="0.65"/><circle cx="50" cy="36" r="2.2" fill="${inkSub}" opacity="0.65"/><rect x="47" y="45" width="6" height="14" rx="3" fill="${c3}"/><rect x="68" y="28" width="124" height="34" rx="9" fill="${surf}" stroke="${c2}" stroke-opacity="0.6"/><rect x="78" y="38" width="64" height="5" rx="2.5" fill="${ink}" opacity="0.9"/><rect x="78" y="48" width="96" height="4" rx="2" fill="${inkSub}" opacity="0.68"/>`;
    } else if (renderer === 'subtle-tint') {
      scene = `<rect x="52" y="14" width="6" height="58" rx="3" fill="${c1}" fill-opacity="0.26"/><circle cx="55" cy="26" r="2.5" fill="${c2}" opacity="0.7"/><circle cx="55" cy="40" r="3.6" fill="${c1}"/><circle cx="55" cy="56" r="2.5" fill="${c2}" opacity="0.55"/><rect x="74" y="31" width="112" height="20" rx="10" fill="${surf}" stroke="${c1}" stroke-opacity="0.4"/><rect x="86" y="39" width="72" height="4" rx="2" fill="${ink}" opacity="0.82"/>`;
    } else if (renderer === 'minimal-line') {
      scene = `<line x1="60" y1="14" x2="60" y2="72" stroke="rgba(148,163,184,0.48)" stroke-width="1.5"/><line x1="60" y1="36" x2="60" y2="50" stroke="${c2}" stroke-width="2.6" stroke-linecap="round"/><line x1="66" y1="43" x2="80" y2="43" stroke="${c2}" stroke-width="1.5"/><rect x="86" y="35" width="94" height="16" rx="6" fill="${surf}" stroke="${strokeSub}"/><rect x="95" y="41" width="58" height="3.5" rx="1.75" fill="${ink}" opacity="0.78"/>`;
    } else if (renderer === 'astral-ribbon') {
      scene = `<rect x="26" y="16" width="188" height="22" rx="11" fill="url(#${gid}g)" fill-opacity="0.22" stroke="url(#${gid}g)" stroke-width="1.4"/><text x="42" y="30" font-size="11" fill="${c1}">✦</text><rect x="56" y="24" width="76" height="5" rx="2.5" fill="${ink}" opacity="0.9"/><rect x="34" y="44" width="172" height="28" rx="8" fill="${surf}" stroke="${c1}" stroke-opacity="0.34"/><rect x="46" y="52" width="118" height="4" rx="2" fill="${inkSub}" opacity="0.78"/><rect x="46" y="61" width="84" height="3.5" rx="1.75" fill="${inkFade}" opacity="0.65"/>`;
    } else if (renderer === 'crystal-vault') {
      scene = `<rect x="26" y="14" width="188" height="20" rx="8" fill="${surf}" stroke="${c1}" stroke-opacity="0.68"/><rect x="38" y="21" width="84" height="5" rx="2.5" fill="${ink}" opacity="0.9"/><rect x="26" y="40" width="188" height="32" rx="9" fill="${surfSoft}" stroke="${c2}" stroke-opacity="0.52"/><rect x="26" y="40" width="3.5" height="32" rx="1.5" fill="${c1}"/><rect x="40" y="50" width="128" height="4" rx="2" fill="${ink}" opacity="0.78"/><rect x="40" y="59" width="92" height="3.5" rx="1.75" fill="${inkSub}" opacity="0.68"/>`;
    } else if (renderer === 'terminal-log') {
      scene = `<rect x="24" y="14" width="192" height="58" rx="6" fill="#070D14" stroke="#10B981" stroke-opacity="0.55"/><rect x="24" y="14" width="4" height="58" rx="1" fill="#10B981"/><text x="36" y="30" font-family="ui-monospace,monospace" font-size="8.5" font-weight="700" fill="#34D399">&gt; THINKING_TRACE [0.8s]</text><text x="36" y="45" font-family="ui-monospace,monospace" font-size="7.5" fill="#A7F3D0" opacity="0.86">  [ok] parse intent &amp; plan</text><text x="36" y="58" font-family="ui-monospace,monospace" font-size="7.5" fill="#6EE7B7" opacity="0.68">  [run] verify invariants_</text>`;
    } else if (renderer === 'cat-crystal') {
      scene = `<circle cx="120" cy="44" r="30" fill="url(#${gid}g)" opacity="0.22"/><polygon points="120,16 142,42 120,70 98,42" fill="url(#${gid}g)" fill-opacity="0.86" stroke="#FFFFFF" stroke-width="1.2"/><path d="M104 28 L108 14 L117 24 M136 28 L132 14 L123 24" fill="${c3}" fill-opacity="0.78" stroke="#FFFFFF" stroke-width="1"/><polygon points="120,26 128,42 120,56 112,42" fill="#FFFFFF" opacity="0.6"/>`;
    } else if (renderer === 'orbital-halo') {
      scene = `<circle cx="120" cy="44" r="34" fill="none" stroke="${c1}" stroke-opacity="0.58" stroke-dasharray="4 3"/><ellipse cx="120" cy="44" rx="44" ry="16" transform="rotate(-18 120 44)" fill="none" stroke="${c2}" stroke-opacity="0.82" stroke-width="1.6"/><polygon points="120,24 134,44 120,64 106,44" fill="url(#${gid}g)" stroke="#FFFFFF" stroke-width="1.2"/><circle cx="159" cy="31" r="3.2" fill="${c3}"/>`;
    } else if (renderer === 'minimal-crest') {
      scene = `<polygon points="120,26 131,44 120,62 109,44" fill="url(#${gid}g)" fill-opacity="0.78" stroke="#FFFFFF" stroke-opacity="0.8" stroke-width="1"/><circle cx="120" cy="44" r="24" fill="none" stroke="${c2}" stroke-opacity="0.34"/>`;
    } else if (renderer === 'micro-crystal' || slot === 'chrome-controls') {
      const winBg = darkScene ? '#141B34' : '#FFFFFF';
      const sbFill = darkScene ? '#1B2342' : '#F2F5FC';
      const pillFill = darkScene ? 'rgba(255,255,255,0.08)' : '#FFFFFF';
      const navIconBg = darkScene ? `${c1}44` : `${c1}22`;
      scene = `<rect x="14" y="10" width="212" height="72" rx="10" fill="${winBg}" stroke="${strokeSub}" stroke-width="1"/><rect x="14" y="10" width="212" height="16" rx="10" fill="${sbFill}"/><rect x="14" y="18" width="212" height="8" fill="${sbFill}"/><line x1="14" y1="26" x2="226" y2="26" stroke="${strokeSub}" stroke-width="0.8"/><rect x="20" y="13.5" width="38" height="9" rx="4.5" fill="url(#${gid}g)" fill-opacity="0.22" stroke="${c1}" stroke-opacity="0.45" stroke-width="0.8"/><rect x="26" y="16.8" width="26" height="2.4" rx="1.2" fill="${c1}"/><rect x="64" y="16.8" width="16" height="2.4" rx="1.2" fill="${inkSub}" opacity="0.78"/><rect x="86" y="16.8" width="16" height="2.4" rx="1.2" fill="${inkSub}" opacity="0.78"/><rect x="180" y="13.5" width="10" height="9" rx="3" fill="${pillFill}" stroke="${c1}" stroke-opacity="0.26" stroke-width="0.8"/><rect x="193" y="13.5" width="10" height="9" rx="3" fill="${pillFill}" stroke="${c2}" stroke-opacity="0.32" stroke-width="0.8"/><rect x="206" y="13.5" width="14" height="9" rx="3" fill="${c1}" fill-opacity="0.18" stroke="${c1}" stroke-opacity="0.45" stroke-width="0.8"/><rect x="14" y="26" width="84" height="56" fill="${sbFill}" opacity="0.72"/><line x1="98" y1="26" x2="98" y2="82" stroke="${strokeSub}" stroke-width="0.8"/><circle cx="24" cy="34.5" r="4.5" fill="url(#${gid}g)"/><rect x="33" y="30" width="58" height="9" rx="4.5" fill="${pillFill}" stroke="${c1}" stroke-opacity="0.24" stroke-width="0.8"/><circle cx="42" cy="34.5" r="2" fill="${inkSub}"/><circle cx="54" cy="34.5" r="2" fill="${inkSub}"/><circle cx="66" cy="34.5" r="2" fill="${c1}"/><circle cx="78" cy="34.5" r="2" fill="${inkSub}"/><rect x="20" y="43" width="72" height="10" rx="4" fill="${c1}" fill-opacity="0.08"/><rect x="23" y="45" width="6" height="6" rx="2" fill="${navIconBg}" stroke="${c1}" stroke-opacity="0.38" stroke-width="0.7"/><rect x="33" y="46.8" width="38" height="2.6" rx="1.3" fill="${ink}" opacity="0.85"/><rect x="20" y="55" width="72" height="10" rx="4" fill="${c2}" fill-opacity="0.08"/><rect x="23" y="57" width="6" height="6" rx="2" fill="${navIconBg}" stroke="${c2}" stroke-opacity="0.42" stroke-width="0.7"/><rect x="33" y="58.8" width="32" height="2.6" rx="1.3" fill="${ink}" opacity="0.85"/><rect x="21" y="70" width="2.5" height="7" rx="1.25" fill="url(#${gid}g)"/><rect x="26" y="72.2" width="24" height="2.6" rx="1.3" fill="${c1}" opacity="0.78"/><circle cx="78" cy="73.5" r="3" fill="${pillFill}" stroke="${c1}" stroke-opacity="0.24" stroke-width="0.7"/><circle cx="87" cy="73.5" r="3" fill="${pillFill}" stroke="${c2}" stroke-opacity="0.28" stroke-width="0.7"/><rect x="108" y="34" width="62" height="5" rx="2.5" fill="${ink}" opacity="0.18"/><rect x="108" y="44" width="96" height="14" rx="6" fill="${c1}" fill-opacity="0.08" stroke="${c1}" stroke-opacity="0.20" stroke-width="0.8"/><rect x="115" y="49.5" width="54" height="3" rx="1.5" fill="${inkSub}" opacity="0.55"/><rect x="108" y="63" width="108" height="12" rx="6" fill="${pillFill}" stroke="${c2}" stroke-opacity="0.32" stroke-width="0.8"/><circle cx="209" cy="69" r="3.5" fill="url(#${gid}g)"/>`;
    } else if (renderer === 'classic-dock') {
      scene = `<rect x="24" y="56" width="192" height="22" rx="9" fill="${surf}" stroke="${strokeSub}"/><rect x="34" y="64" width="88" height="5" rx="2.5" fill="${inkFade}" opacity="0.55"/><circle cx="54" cy="36" r="15" fill="url(#${gid}g)" opacity="0.92"/><path d="M41 26 L44 13 L52 22 M67 26 L64 13 L56 22" fill="${c2}" stroke="#FFFFFF" stroke-width="1"/><circle cx="49" cy="35" r="2" fill="#0F172A"/><circle cx="59" cy="35" r="2" fill="#0F172A"/><rect x="76" y="23" width="128" height="26" rx="13" fill="${surf}" stroke="${c1}" stroke-opacity="0.72"/><rect x="88" y="30" width="38" height="5" rx="2.5" fill="${c3}"/><rect x="131" y="30" width="32" height="5" rx="2.5" fill="${ink}" opacity="0.88"/><rect x="88" y="39" width="72" height="4" rx="2" fill="${inkSub}" opacity="0.72"/><circle cx="190" cy="36" r="6" fill="${c1}" fill-opacity="0.24" stroke="${c2}"/>`;
    } else if (renderer === 'mini-cat' || slot === 'composer-dock') {
      scene = `<rect x="24" y="56" width="192" height="22" rx="9" fill="${surf}" stroke="${strokeSub}"/><rect x="34" y="64" width="96" height="5" rx="2.5" fill="${inkFade}" opacity="0.55"/><circle cx="58" cy="39" r="14" fill="url(#${gid}g)" opacity="0.92"/><path d="M46 30 L49 18 L56 26 M70 30 L67 18 L60 26" fill="${c2}" stroke="#FFFFFF" stroke-width="1"/><circle cx="53" cy="38" r="1.9" fill="#0F172A"/><circle cx="63" cy="38" r="1.9" fill="#0F172A"/><circle cx="82" cy="24" r="3" fill="${c3}" opacity="0.85"/>`;
    } else if (renderer === 'sprite-badge') {
      scene = `<rect x="26" y="22" width="188" height="42" rx="10" fill="${surf}" stroke="${strokeSub}"/><circle cx="52" cy="43" r="12" fill="url(#${gid}g)" opacity="0.92"/><path d="M42 34 L45 25 L50 31 M62 34 L59 25 L54 31" fill="${c1}" stroke="#FFFFFF" stroke-width="0.9"/><polygon points="66,28 68,32 72,34 68,36 66,40 64,36 60,34 64,32" fill="${c3}"/><rect x="80" y="34" width="94" height="6" rx="3" fill="${ink}" opacity="0.88"/><rect x="80" y="45" width="64" height="4.5" rx="2.25" fill="${c2}" opacity="0.78"/>`;
    } else if (renderer === 'minimal-avatar' || slot === 'inline-cat') {
      scene = `<rect x="28" y="26" width="184" height="34" rx="9" fill="${surf}" stroke="${strokeSub}"/><circle cx="48" cy="43" r="8.5" fill="url(#${gid}g)" opacity="0.9"/><path d="M41 37 L43 31 L47 35 M55 37 L53 31 L49 35" fill="${c2}"/><rect x="66" y="38" width="110" height="5" rx="2.5" fill="${ink}" opacity="0.82"/><rect x="66" y="47" width="68" height="3.5" rx="1.75" fill="${inkSub}" opacity="0.65"/>`;
    } else if (renderer === 'five-cats') {
      scene = `<rect x="16" y="14" width="208" height="60" rx="12" fill="${surf}" stroke="url(#${gid}g)" stroke-opacity="0.72"/><rect x="62" y="20" width="116" height="4" rx="2" fill="${c1}" opacity="0.78"/><g><circle cx="44" cy="46" r="10" fill="${c1}"/><circle cx="82" cy="46" r="10" fill="${c2}"/><circle cx="120" cy="44" r="11.5" fill="url(#${gid}g)" stroke="#FFFFFF" stroke-width="1"/><circle cx="158" cy="46" r="10" fill="${c3}"/><circle cx="196" cy="46" r="10" fill="#A78BFA"/></g><rect x="34" y="61" width="20" height="4" rx="2" fill="${inkSub}" opacity="0.75"/><rect x="72" y="61" width="20" height="4" rx="2" fill="${inkSub}" opacity="0.75"/><rect x="110" y="61" width="20" height="4" rx="2" fill="${ink}" opacity="0.9"/><rect x="148" y="61" width="20" height="4" rx="2" fill="${inkSub}" opacity="0.75"/><rect x="186" y="61" width="20" height="4" rx="2" fill="${inkSub}" opacity="0.75"/>`;
    } else if (renderer === 'compact-roster' || slot === 'home-stage') {
      scene = `<rect x="18" y="28" width="204" height="30" rx="15" fill="${surf}" stroke="url(#${gid}g)" stroke-opacity="0.65"/><circle cx="42" cy="43" r="7.5" fill="${c1}"/><circle cx="78" cy="43" r="7.5" fill="${c2}"/><circle cx="114" cy="43" r="8" fill="${c3}"/><circle cx="150" cy="43" r="7.5" fill="#A78BFA"/><circle cx="186" cy="43" r="7.5" fill="#10B981"/><rect x="52" y="41" width="16" height="4" rx="2" fill="${inkSub}" opacity="0.75"/><rect x="88" y="41" width="16" height="4" rx="2" fill="${inkSub}" opacity="0.75"/><rect x="125" y="41" width="16" height="4" rx="2" fill="${ink}" opacity="0.88"/>`;
    } else if (renderer === 'crest-sprite') {
      scene = `<rect x="18" y="12" width="204" height="64" rx="10" fill="${surfSoft}" stroke="${strokeSub}"/><rect x="30" y="24" width="84" height="5" rx="2.5" fill="${inkSub}" opacity="0.45"/><rect x="30" y="35" width="66" height="4.5" rx="2.25" fill="${inkFade}" opacity="0.38"/><circle cx="176" cy="46" r="24" fill="none" stroke="${c1}" stroke-opacity="0.42" stroke-dasharray="4 3"/><circle cx="176" cy="48" r="15" fill="url(#${gid}g)" opacity="0.62"/><path d="M164 38 L167 27 L174 35 M188 38 L185 27 L178 35" fill="${c2}" fill-opacity="0.72"/><rect x="150" y="66" width="52" height="4" rx="2" fill="${c3}" opacity="0.7"/>`;
    } else if (renderer === 'heroic-live') {
      scene = `<rect x="16" y="10" width="208" height="68" rx="10" fill="${surfSoft}" stroke="${strokeSub}"/><rect x="28" y="22" width="82" height="5" rx="2.5" fill="${inkSub}" opacity="0.42"/><rect x="28" y="33" width="64" height="4.5" rx="2.25" fill="${inkFade}" opacity="0.34"/><rect x="28" y="54" width="68" height="14" rx="7" fill="${surf}" stroke="${strokeSub}" opacity="0.88"/><circle cx="40" cy="56" r="7" fill="${c2}" opacity="0.82"/><ellipse cx="178" cy="43" rx="20" ry="27" fill="url(#${gid}g)" opacity="0.22"/><path d="M184 18 Q197 20 194 37 Q189 30 184 28 Z" fill="url(#${gid}g)" opacity="0.94"/><path d="M170 17 L172 10 L177 15 M184 17 L182 10 L177 15" fill="${c2}" stroke="#FFFFFF" stroke-width="0.9"/><circle cx="177" cy="21" r="6.5" fill="${darkScene ? '#E2E8F0' : '#FFFFFF'}" stroke="${c1}" stroke-width="1"/><path d="M171 28 L183 28 L186 45 L168 45 Z" fill="url(#${gid}g)" opacity="0.96"/><path d="M172 45 L171 63 L175 63 L177 49 L179 63 L183 63 L182 45 Z" fill="${darkScene ? '#0F172A' : '#1E293B'}" stroke="${c1}" stroke-width="0.7"/><polygon points="157,21 158.6,24.6 162.2,26.2 158.6,27.8 157,31.4 155.4,27.8 151.8,26.2 155.4,24.6" fill="${c1}" stroke="#FFFFFF" stroke-width="0.6"/><polygon points="198,42 199.2,44.8 202,46 199.2,47.2 198,50 196.8,47.2 194,46 196.8,44.8" fill="${c3}" stroke="#FFFFFF" stroke-width="0.5"/><rect x="152" y="66" width="50" height="5" rx="2.5" fill="url(#${gid}g)" opacity="0.92"/>`;
    } else if (renderer === 'crest-only' || slot === 'corner-watermark') {
      scene = `<rect x="18" y="12" width="204" height="64" rx="10" fill="${surfSoft}" stroke="${strokeSub}"/><rect x="30" y="24" width="92" height="5" rx="2.5" fill="${inkSub}" opacity="0.45"/><rect x="30" y="35" width="72" height="4.5" rx="2.25" fill="${inkFade}" opacity="0.38"/><polygon points="176,22 194,46 176,70 158,46" fill="none" stroke="url(#${gid}g)" stroke-width="1.8" stroke-opacity="0.78"/><circle cx="176" cy="46" r="16" fill="none" stroke="${c2}" stroke-opacity="0.48" stroke-dasharray="3 3"/><circle cx="176" cy="46" r="4.5" fill="${c3}" opacity="0.82"/>`;
    } else if (renderer === 'ponder-stage') {
      scene = `<rect x="14" y="12" width="212" height="64" rx="10" fill="${surf}" stroke="${c1}" stroke-opacity="0.45"/><rect x="24" y="18" width="60" height="14" rx="7" fill="${c1}" fill-opacity="0.16" stroke="${c2}" stroke-opacity="0.7"/><text x="54" y="28" text-anchor="middle" font-size="8" font-weight="800" fill="${ink}">A?  B?  C?</text><circle cx="54" cy="52" r="14" fill="url(#${gid}g)" opacity="0.92"/><path d="M43 43 L46 33 L52 40 M65 43 L62 33 L56 40" fill="${c3}"/><rect x="96" y="20" width="118" height="14" rx="5" fill="${c1}" fill-opacity="0.22" stroke="${c1}"/><rect x="96" y="38" width="118" height="14" rx="5" fill="${surfSoft}" stroke="${strokeSub}"/><rect x="96" y="56" width="118" height="14" rx="5" fill="${surfSoft}" stroke="${strokeSub}"/>`;
    } else if (renderer === 'compact-bubble' || slot === 'ask-stage') {
      scene = `<rect x="14" y="12" width="212" height="64" rx="10" fill="${surf}" stroke="${c2}" stroke-opacity="0.42"/><rect x="22" y="20" width="44" height="12" rx="6" fill="${c2}" fill-opacity="0.18" stroke="${c2}"/><text x="44" y="29" text-anchor="middle" font-size="7" font-weight="700" fill="${ink}">A? B?</text><circle cx="44" cy="52" r="10.5" fill="url(#${gid}g)" opacity="0.9"/><rect x="78" y="20" width="136" height="14" rx="5" fill="${c1}" fill-opacity="0.22" stroke="${c1}"/><rect x="78" y="38" width="136" height="14" rx="5" fill="${surfSoft}" stroke="${strokeSub}"/><rect x="78" y="56" width="136" height="14" rx="5" fill="${surfSoft}" stroke="${strokeSub}"/>`;
    } else if (renderer === 'starlight-sketch') {
      scene = `<rect x="12" y="10" width="216" height="66" rx="10" fill="#070B1E" stroke="${c1}" stroke-opacity="0.48"/><polyline points="42,56 76,30 120,22 164,30 198,56" fill="none" stroke="url(#${gid}g)" stroke-width="1.4" stroke-opacity="0.78"/><circle cx="76" cy="30" r="2.8" fill="#FFFFFF"/><circle cx="164" cy="30" r="2.8" fill="#FFFFFF"/><polygon points="120,16 125,35 144,40 125,45 120,64 115,45 96,40 115,35" fill="url(#${gid}g)" stroke="#FFFFFF" stroke-width="1"/><circle cx="120" cy="40" r="20" fill="none" stroke="${c2}" stroke-opacity="0.35" stroke-dasharray="3 3"/><text x="120" y="71" text-anchor="middle" font-size="7.5" fill="#E0F2FE" opacity="0.86">双星，再临。</text>`;
    } else if (renderer === 'quick-flash' || slot === 'startup-stage') {
      scene = `<rect x="12" y="10" width="216" height="66" rx="10" fill="#091026" stroke="${c2}" stroke-opacity="0.52"/><path d="M 30 58 Q 120 12 210 58" fill="none" stroke="url(#${gid}g)" stroke-width="2.4" stroke-linecap="round"/><polygon points="120,22 126,38 142,43 126,48 120,62 114,48 98,43 114,38" fill="#FFFFFF" stroke="${c3}" stroke-width="1.2"/><circle cx="64" cy="42" r="2.5" fill="${c1}"/><circle cx="176" cy="42" r="2.5" fill="${c3}"/>`;
    } else if (renderer === 'full-cast') {
      scene = `<rect x="16" y="14" width="208" height="58" rx="12" fill="${surf}" stroke="url(#${gid}g)" stroke-opacity="0.6"/><rect x="34" y="26" width="14" height="24" rx="7" fill="url(#${gid}g)"/><path d="M29 41 A12 12 0 0 0 53 41 M41 53 L41 60 M35 60 L47 60" fill="none" stroke="${ink}" stroke-width="1.5" stroke-linecap="round"/><g stroke="url(#${gid}g)" stroke-width="3" stroke-linecap="round"><line x1="72" y1="36" x2="72" y2="50"/><line x1="84" y1="24" x2="84" y2="62"/><line x1="96" y1="31" x2="96" y2="55"/><line x1="108" y1="20" x2="108" y2="66"/><line x1="120" y1="29" x2="120" y2="57"/><line x1="132" y1="36" x2="132" y2="50"/></g><rect x="148" y="24" width="64" height="16" rx="8" fill="${c1}" fill-opacity="0.16" stroke="${c1}"/><text x="180" y="35" text-anchor="middle" font-size="7.5" font-weight="700" fill="${ink}">5 角色全配音</text><rect x="148" y="46" width="64" height="14" rx="7" fill="${surfSoft}" stroke="${strokeSub}"/><text x="180" y="56" text-anchor="middle" font-size="7" fill="${inkSub}">中 / EN 字幕</text>`;
    } else if (renderer === 'interactive-only') {
      scene = `<rect x="16" y="14" width="208" height="58" rx="12" fill="${surf}" stroke="${c1}" stroke-opacity="0.5"/><circle cx="52" cy="43" r="16" fill="${c1}" fill-opacity="0.18" stroke="${c1}"/><text x="52" y="47" text-anchor="middle" font-size="14">🔔</text><path d="M84 43 Q96 30 108 43 T132 43" fill="none" stroke="url(#${gid}g)" stroke-width="2.2" stroke-linecap="round"/><rect x="144" y="26" width="68" height="15" rx="7.5" fill="${c2}" fill-opacity="0.20" stroke="${c2}"/><text x="178" y="36" text-anchor="middle" font-size="7.5" font-weight="700" fill="${ink}">仅主动互动</text><rect x="144" y="46" width="68" height="14" rx="7" fill="${surfSoft}" stroke="${strokeSub}"/><text x="178" y="56" text-anchor="middle" font-size="7" fill="${inkSub}">零被动打扰</text>`;
    } else if (renderer === 'subtitle-only' || slot === 'voice-pack') {
      scene = `<rect x="16" y="14" width="208" height="58" rx="12" fill="${surf}" stroke="${c2}" stroke-opacity="0.45"/><circle cx="48" cy="43" r="14" fill="${surfSoft}" stroke="${c2}" stroke-opacity="0.55"/><line x1="39" y1="34" x2="57" y2="52" stroke="#EF4444" stroke-width="2" stroke-linecap="round"/><rect x="74" y="24" width="136" height="18" rx="9" fill="${c2}" fill-opacity="0.14" stroke="${c2}" stroke-opacity="0.65"/><text x="142" y="36" text-anchor="middle" font-size="8" font-weight="700" fill="${ink}">“主人，任务顺利搞定喵~”</text><rect x="90" y="47" width="104" height="14" rx="7" fill="${surfSoft}" stroke="${strokeSub}"/><text x="142" y="57" text-anchor="middle" font-size="7" fill="${inkSub}">0 声音 · 仅双语字幕</text>`;
    } else if (renderer === 'holo-cone' || renderer === 'astral-orrery') {
      scene = `<polygon points="108,76 132,76 196,10 44,10" fill="url(#${gid}g)" opacity="0.16"/><line x1="112" y1="76" x2="54" y2="12" stroke="${c1}" stroke-opacity="0.45" stroke-width="1"/><line x1="128" y1="76" x2="186" y2="12" stroke="${c2}" stroke-opacity="0.45" stroke-width="1"/><polygon points="104,76 120,71 136,76 120,81" fill="url(#${gid}g)" stroke="#FFFFFF" stroke-width="0.7" opacity="0.95"/><ellipse cx="86" cy="40" rx="20" ry="15" fill="none" stroke="${c1}" stroke-opacity="0.45" stroke-width="1.2" stroke-dasharray="3 2.5"/><path d="M86 25 A20 15 0 1 1 68 46" fill="none" stroke="url(#${gid}g)" stroke-width="2.4" stroke-linecap="round"/><ellipse cx="86" cy="40" rx="10" ry="7.5" fill="none" stroke="${c3}" stroke-opacity="0.78" stroke-width="1.4"/><text x="86" y="42.5" text-anchor="middle" font-family="ui-monospace,monospace" font-size="6.8" font-weight="800" fill="${ink}">5H · WK</text><path d="M126 30 L176 22 M126 36 L184 36 M126 42 L168 48" stroke="url(#${gid}g)" stroke-width="2" stroke-linecap="round" opacity="0.88"/><circle cx="144" cy="56" r="1.8" fill="${c1}"/><circle cx="156" cy="53" r="2.2" fill="${c2}"/><circle cx="168" cy="57" r="1.6" fill="${c3}"/><text x="155" y="67" text-anchor="middle" font-size="6.5" font-weight="700" fill="${inkSub}">△ 光锥视差投影</text>`;
    } else if (renderer === 'holo-prism' || renderer === 'neko-bridge') {
      scene = `<ellipse cx="120" cy="70" rx="34" ry="5.5" fill="url(#${gid}g)" opacity="0.22" stroke="${c1}" stroke-opacity="0.48" stroke-width="0.9"/><polygon points="120,10 82,48 120,62" fill="${c1}" fill-opacity="0.18" stroke="${c1}" stroke-width="1.3"/><polygon points="120,10 158,48 120,62" fill="${c2}" fill-opacity="0.20" stroke="${c2}" stroke-width="1.3"/><polygon points="82,48 120,36 158,48 120,62" fill="none" stroke="${c3}" stroke-opacity="0.72" stroke-width="1" stroke-dasharray="2.5 2"/><line x1="120" y1="10" x2="120" y2="62" stroke="#FFFFFF" stroke-opacity="0.55" stroke-width="1"/><circle cx="52" cy="34" r="11" fill="none" stroke="${c1}" stroke-opacity="0.48" stroke-width="1.4" stroke-dasharray="3 2"/><circle cx="52" cy="34" r="5" fill="${c3}" opacity="0.85"/><line x1="172" y1="24" x2="206" y2="24" stroke="#38BDF8" stroke-width="2" stroke-linecap="round"/><line x1="176" y1="33" x2="212" y2="33" stroke="#A78BFA" stroke-width="2" stroke-linecap="round"/><line x1="174" y1="42" x2="200" y2="42" stroke="#F472B6" stroke-width="2" stroke-linecap="round"/><circle cx="105" cy="79" r="2" fill="${c1}"/><circle cx="115" cy="79" r="2.6" fill="#FFFFFF" stroke="${c2}" stroke-width="0.9"/><circle cx="125" cy="79" r="2" fill="${c3}"/><circle cx="135" cy="79" r="2" fill="${c2}"/>`;
    } else if (renderer === 'holo-nebula' || renderer === 'chronograph-hud') {
      scene = `<circle cx="120" cy="43" r="23" fill="none" stroke="${c1}" stroke-opacity="0.32" stroke-width="1.2" stroke-dasharray="3 3"/><path d="M120 20 A23 23 0 1 1 100 55" fill="none" stroke="url(#${gid}g)" stroke-width="2.6" stroke-linecap="round"/><circle cx="120" cy="43" r="14" fill="none" stroke="${c3}" stroke-opacity="0.75" stroke-width="1.4"/><text x="120" y="46" text-anchor="middle" font-family="ui-monospace,monospace" font-size="7.2" font-weight="800" fill="${ink}">88%</text><path d="M24 38 L58 26 M24 43 L62 43 M24 48 L56 58" stroke="url(#${gid}g)" stroke-width="1.8" stroke-linecap="round" opacity="0.85"/><circle cx="34" cy="24" r="2" fill="${c1}"/><circle cx="48" cy="60" r="2.2" fill="${c2}"/><circle cx="168" cy="24" r="2.4" fill="${c1}"/><circle cx="184" cy="30" r="3" fill="${c2}"/><circle cx="176" cy="48" r="2.2" fill="${c3}"/><circle cx="198" cy="40" r="2.5" fill="${c1}"/><circle cx="192" cy="58" r="2" fill="${c3}"/><polyline points="184,30 198,17 224,17" fill="none" stroke="${c2}" stroke-width="1" stroke-opacity="0.85"/><text x="211" y="14.5" text-anchor="middle" font-family="ui-monospace,monospace" font-size="6.5" font-weight="700" fill="${ink}">42.8K</text><text x="120" y="76" text-anchor="middle" font-size="6.5" font-weight="700" fill="${inkSub}">✦ 无框星云激光场</text>`;
    } else if (renderer === 'archive-console' || slot === 'telemetry-deck') {
      scene = `<polygon points="36,30 48,42 36,54 24,42" fill="url(#${gid}g)" fill-opacity="0.28" stroke="${c1}" stroke-width="1.4"/><circle cx="36" cy="42" r="3.5" fill="#FFFFFF" stroke="${c2}" stroke-width="0.9"/><text x="58" y="45" font-size="7.5" font-weight="800" fill="${ink}">档案馆↗</text><line x1="36" y1="58" x2="36" y2="20" stroke="${c1}" stroke-opacity="0.32" stroke-dasharray="2 2"/><polyline points="104,42 124,33 144,37 166,22 188,27 216,16" fill="none" stroke="url(#${gid}g)" stroke-width="1.9" stroke-linecap="round"/><g opacity="0.9"><circle cx="108" cy="54" r="2.2" fill="${c1}"/><circle cx="120" cy="54" r="2.6" fill="${c2}"/><circle cx="132" cy="54" r="2" fill="${inkFade}"/><circle cx="144" cy="54" r="3" fill="${c3}"/><circle cx="156" cy="54" r="2.4" fill="${c1}"/><circle cx="108" cy="64" r="2.4" fill="${c2}"/><circle cx="120" cy="64" r="3" fill="#FBBF24"/><circle cx="132" cy="64" r="2.2" fill="${c1}"/><circle cx="144" cy="64" r="2" fill="${inkFade}"/><circle cx="156" cy="64" r="2.6" fill="${c3}"/></g><text x="194" y="61" text-anchor="middle" font-size="6.8" font-weight="700" fill="${inkSub}">30d+星海</text>`;
    } else if (renderer === 'custom-skin' || renderer === 'builtin-skin' || renderer === 'custom-local-skin' || slot === 'character-skin') {
      const isCustomSkin = renderer === 'custom-skin' || renderer === 'custom-local-skin';
      scene = `<rect x="20" y="12" width="200" height="62" rx="12" fill="url(#${gid}g)" fill-opacity="0.16" stroke="${c1}" stroke-opacity="0.55"/><circle cx="72" cy="43" r="18" fill="url(#${gid}g)" fill-opacity="0.88" stroke="#FFFFFF" stroke-width="1.2"/><path d="M58 31 L62 18 L70 27 M86 31 L82 18 L74 27" fill="${c2}" stroke="#FFFFFF" stroke-width="1"/><circle cx="67" cy="42" r="2" fill="#0F172A"/><circle cx="77" cy="42" r="2" fill="#0F172A"/><rect x="102" y="25" width="96" height="8" rx="4" fill="${ink}" opacity="0.88"/><rect x="102" y="38" width="70" height="5" rx="2.5" fill="${c2}" opacity="0.82"/><rect x="102" y="48" width="84" height="5" rx="2.5" fill="${c3}" opacity="0.72"/><text x="150" y="65" text-anchor="middle" font-size="7" font-weight="700" fill="${inkSub}">${isCustomSkin ? '📁 本机目录 / 单图替换' : '👗 5 角色换装套组'}</text>`;
    } else if (renderer === 'custom-media' || renderer === 'builtin-wallpaper' || renderer === 'url-wallpaper' || renderer === 'custom-local-wallpaper' || slot === 'stage-wallpaper') {
      const isCustomWp = renderer === 'custom-media' || renderer === 'custom-local-wallpaper';
      scene = `<rect x="18" y="12" width="204" height="62" rx="10" fill="url(#${gid}g)" fill-opacity="0.28" stroke="${c2}" stroke-opacity="0.65"/><circle cx="58" cy="30" r="9" fill="${c3}" opacity="0.9"/><path d="M22 68 L74 34 L118 54 L162 28 L218 68 Z" fill="url(#${gid}g)" fill-opacity="0.62"/><rect x="148" y="18" width="64" height="14" rx="7" fill="${surf}" stroke="${c1}" stroke-opacity="0.6"/><text x="180" y="28" text-anchor="middle" font-size="7" font-weight="700" fill="${ink}">${isCustomWp ? '本机壁纸' : '氛围背景'}</text>`;
    } else if (renderer === 'preset-atmosphere' || slot === 'theme-atmosphere') {
      scene = `<rect x="18" y="14" width="204" height="58" rx="12" fill="${surf}" stroke="${c1}" stroke-opacity="0.55"/><circle cx="54" cy="43" r="14" fill="${c1}"/><circle cx="94" cy="43" r="14" fill="${c2}"/><circle cx="134" cy="43" r="14" fill="${c3}"/><rect x="158" y="28" width="52" height="10" rx="5" fill="url(#${gid}g)"/><rect x="158" y="43" width="44" height="6" rx="3" fill="${ink}" opacity="0.78"/><rect x="158" y="53" width="32" height="5" rx="2.5" fill="${inkSub}" opacity="0.65"/>`;
    } else {
      scene = `<rect x="34" y="18" width="172" height="50" rx="12" fill="url(#${gid}g)" fill-opacity="0.22" stroke="${c1}" stroke-opacity="0.65"/><circle cx="62" cy="43" r="12" fill="${c2}" fill-opacity="0.82"/><rect x="84" y="34" width="96" height="6" rx="3" fill="${ink}" opacity="0.88"/><rect x="84" y="46" width="66" height="4.5" rx="2.25" fill="${c3}" opacity="0.78"/>`;
    }

    return `
      <div class="gn-widget-preview" data-ws-widget-preview="${escWorkshopHtml(p.id)}" style="position:relative;height:106px;border-radius:11px;overflow:hidden;border:1px solid ${stageBorder};background:${stageBg};">
        <svg viewBox="0 0 240 86" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" style="display:block;">
          <defs>
            <linearGradient id="${gid}g" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="${c1}" />
              <stop offset="52%" stop-color="${c2}" />
              <stop offset="100%" stop-color="${c3}" />
            </linearGradient>
          </defs>
          ${scene}
        </svg>
        <span style="position:absolute;top:6px;left:7px;font-size:9.5px;font-weight:700;padding:1.5px 7.5px;border-radius:999px;${badgeStyle}backdrop-filter:blur(4px);">${slotBadge}</span>
      </div>
    `;
  }

  const PORTRAIT_WIDGET_DEFAULTS = {
    'composer-dock': 'official-dock-classic',
    'inline-cat': 'official-ic-sprite-badge',
    'home-stage': 'official-hs-five-cats',
    'corner-watermark': 'official-wm-crest-sprite',
    'ask-stage': 'official-as-ponder-stage',
    'startup-stage': 'official-ss-starlight-sketch',
  };
  const PORTRAIT_WIDGET_SLOT_SET = new Set(Object.keys(PORTRAIT_WIDGET_DEFAULTS));

  const WIDGET_FALLBACK_SLOTS = [
    { id: 'model-selector', label: '模型选择器', icon: '🤖', desc: '底栏模型按钮弹出形态' },
    { id: 'reasoning-control', label: '推理档位仪', icon: '✧', desc: '推理深度星穹控件' },
    { id: 'turn-navigator', label: '轮次导航栏', icon: '🧭', desc: '对话流左侧轮次跳转' },
    { id: 'thinking-card', label: '思考折叠卡', icon: '💭', desc: '思考过程折叠与展开卡片' },
    { id: 'home-emblem', label: '首页星钻图腾', icon: '💎', desc: '首页迎宾星钻与星冕' },
    { id: 'chrome-controls', label: '外框微控件', icon: '🎛️', desc: '顶栏/侧栏/右上角可选微晶键帽（默认保持原生）' },
    { id: 'composer-dock', label: '输入栏小猫', icon: '🐱', desc: '输入框上方实时哈基米立绘与状态气泡' },
    { id: 'inline-cat', label: '行内活跃小猫', icon: '🐾', desc: '思考/工具活跃行旁动态小猫立绘' },
    { id: 'home-stage', label: '首页迎宾舞台', icon: '🎭', desc: '首页 5 位哈基米集结迎宾立绘舞台' },
    { id: 'corner-watermark', label: '角落立绘水印', icon: '🌸', desc: '对话区右下角柔焦角色立绘与纹章' },
    { id: 'ask-stage', label: '提问沉思舞台', icon: '❓', desc: '多选提问左侧抱臂沉思立绘与轮盘气泡' },
    { id: 'startup-stage', label: '开屏启动立绘', icon: '🌌', desc: '星穹双子星座觉醒与双子立绘开屏动画' },
    { id: 'voice-pack', label: '哈基米语音包', icon: '🎙️', desc: '5 角色语音、防打扰轻声、纯字幕与社区音频源' },
    { id: 'telemetry-deck', label: '数据观测台', icon: '📊', desc: '全息光锥 / 棱锥 / 星云场观测台、双池配额干涉仪、18 周星海与 5 角色光谱' },
    { id: 'character-skin', label: '角色立绘皮肤', icon: '👗', desc: '5 角色×7 动作换装皮肤套组（全套零门槛直用，支持本机目录或单张立图自由替换）' },
    { id: 'stage-wallpaper', label: '背景壁纸', icon: '🖼️', desc: '宿主工作区背景壁纸与光影质感（原成就壁纸零门槛启用，支持本机图片/视频或 HTTPS 链接）' },
    { id: 'theme-atmosphere', label: '专属配色氛围', icon: '🌈', desc: '6 套开放配色预设（零门槛随控件切换并支持 GWIDGET1 分享）' },
  ];

  function resolveWidgetStoreCatalogData() {
    const slots = Array.isArray(state.widgetSlotsCatalog) && state.widgetSlotsCatalog.length > 0
      ? [...state.widgetSlotsCatalog]
      : [...WIDGET_FALLBACK_SLOTS];
    for (const fb of WIDGET_FALLBACK_SLOTS) {
      if (!slots.some((s) => s.id === fb.id)) slots.push(fb);
    }
    const registryList = Array.isArray(state.widgetRegistry) ? [...state.widgetRegistry] : [];
    if (!registryList.some((p) => p.id === 'official-cc-micro-crystal')) {
      registryList.push({
        id: 'official-cc-micro-crystal',
        slot: 'chrome-controls',
        name: '星穹微晶键帽套件',
        version: '1.0.0',
        renderer: 'micro-crystal',
        builtin: true,
        official: true,
        installed: true,
        author: { name: 'AEmbers', url: 'https://github.com/AEmbers' },
        description: '可选全窗口外框微控件套件：顶栏零裁切无框柔光胶囊、侧栏顶部聚合微玻璃图标轨、彩色微图标底托轻导航行（自动托管/猫窝装扮/猫窝设置）、渐变短柱分栏眉题与右上角清透微晶键（默认不纳入主题，按需启用）。',
        tags: ['可选外框', '微晶键帽', '深浅双态'],
        swatches: ['#6366F1', '#38BDF8', '#EC4899'],
      });
    }
    return { slots, registryList };
  }

  function renderWidgetStoreGridContent(c, slots, registryList) {
    const activeSlots = c.widgetSlots || {};
    const filterSlot = state.widgetFilterSlot || 'all';
    const rawQuery = String(state.widgetSearchQuery || '');
    const searchQuery = rawQuery.trim().toLowerCase();
    const slotMap = new Map(slots.map((s) => [s.id, s]));
    const slotFiltered = registryList.filter((p) => {
      if (filterSlot === 'all') return true;
      if (filterSlot === 'portraits') return PORTRAIT_WIDGET_SLOT_SET.has(p.slot);
      return p.slot === filterSlot;
    });
    const items = searchQuery
      ? slotFiltered.filter((p) => {
          const slotMeta = slotMap.get(p.slot);
          const haystack = [
            p.name,
            p.id,
            p.description,
            p.author?.name,
            p.slot,
            slotMeta?.label,
            p.renderer,
            ...(Array.isArray(p.tags) ? p.tags : []),
          ].filter(Boolean).join(' ').toLowerCase();
          return haystack.includes(searchQuery);
        })
      : slotFiltered;

    const isDarkUi = c.preset === 'carbon-obsidian' || c.preset === 'starry-nest'
      || (c.preset === 'follow-host' && typeof window !== 'undefined' && Boolean(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches));
    const pendingAttr = state.actionPending ? 'disabled' : '';

    if (items.length === 0) {
      if (searchQuery) {
        return `
          <div class="gn-ws-card" style="grid-column:1 / -1;text-align:center;padding:24px 16px;display:flex;flex-direction:column;align-items:center;gap:10px;">
            <div style="font-size:22px;line-height:1;">🔍</div>
            <div style="font-size:13px;font-weight:700;">未找到与「${escWorkshopHtml(rawQuery.trim())}」匹配的控件</div>
            <div style="font-size:11.5px;opacity:0.74;">可尝试搜索槽位名（如“模型选择器”“输入栏小猫”“开屏”）、作者名或标签，或清空搜索查看全部。</div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center;margin-top:2px;">
              <button type="button" class="gn-pill is-primary" data-ws-act="clear-widget-search">✕ 清空搜索</button>
              ${filterSlot !== 'all' ? '<button type="button" class="gn-pill" data-ws-act="clear-widget-search-all">🧩 切回全部槽位</button>' : ''}
            </div>
          </div>
        `;
      }
      return `
        <div class="gn-ws-card" style="grid-column:1 / -1;text-align:center;padding:22px 16px;display:flex;flex-direction:column;align-items:center;gap:8px;">
          <div style="font-size:20px;line-height:1;">🧩</div>
          <div style="font-size:12.5px;font-weight:700;">当前槽位暂无已收录控件</div>
          <div style="font-size:11.5px;opacity:0.74;">你可以在下方粘贴社区分享的 <code>GWIDGET1:</code> 口令、GitHub Raw 链接或 JSON 一键安装。</div>
          ${filterSlot !== 'all' ? '<button type="button" class="gn-pill" data-ws-act="clear-widget-search-all">🧩 查看全部槽位</button>' : ''}
        </div>
      `;
    }

    return items.map((p, idx) => {
      const slotMeta = slotMap.get(p.slot);
      const rawActiveSlotId = String(activeSlots[p.slot] || '').trim().toLowerCase();
      const activeSlotId = p.slot === 'telemetry-deck'
        ? (TELEMETRY_DECK_LEGACY_PACK_ALIAS[rawActiveSlotId] || rawActiveSlotId)
        : rawActiveSlotId;
      const isCurrent = activeSlotId === p.id;
      const isOfficial = Boolean(p.official || p.builtin);
      const isInstalledLocal = !isOfficial && Boolean(p.installed);
      const authorName = escWorkshopHtml(p.author?.name || (isOfficial ? 'AEmbers' : 'Community'));
      const authorUrl = p.author?.url ? escWorkshopHtml(p.author.url) : '';
      const swatches = (Array.isArray(p.swatches) ? p.swatches : ['#8B5CF6', '#38BDF8', '#EC4899'])
        .slice(0, 4)
        .map((col) => `<span style="width:9px;height:9px;border-radius:999px;background:${escWorkshopHtml(col)};border:1px solid rgba(255,255,255,0.35);display:inline-block;"></span>`)
        .join('');
      const tagsHtml = (Array.isArray(p.tags) ? p.tags : []).slice(0, 3)
        .map((t) => `<span style="font-size:10px;padding:1px 6px;border-radius:999px;background:rgba(139,92,246,0.14);color:inherit;opacity:0.86;">${escWorkshopHtml(t)}</span>`)
        .join('');
      const originBadge = isOfficial
        ? '<span style="font-size:9.5px;padding:1px 6px;border-radius:999px;background:rgba(16,185,129,0.18);color:#34D399;flex-shrink:0;font-weight:700;">官方内置</span>'
        : (isInstalledLocal
          ? '<span style="font-size:9.5px;padding:1px 6px;border-radius:999px;background:rgba(56,189,248,0.18);color:#38BDF8;flex-shrink:0;font-weight:700;">已安装</span>'
          : '<span style="font-size:9.5px;padding:1px 6px;border-radius:999px;background:rgba(244,114,182,0.18);color:#F472B6;flex-shrink:0;font-weight:700;">社区</span>');
      const mountedBadge = isCurrent
        ? '<span style="font-size:9.5px;padding:1px 6px;border-radius:999px;background:rgba(139,92,246,0.24);color:#C4B5FD;border:1px solid rgba(167,139,250,0.45);flex-shrink:0;font-weight:700;">已挂载</span>'
        : '';
      const confirmUninst = state.confirmKey === `uninstall-widget:${p.id}`;
      const staggerIdx = Math.min(idx, 7);
      const skinId = p.slot === 'character-skin' ? String(p.options?.skinId || '').trim().toLowerCase() : '';
      const isRemoteSkin = Boolean(skinId && skinId !== 'default' && skinId !== 'custom');
      const skinInstalled = !isRemoteSkin || Boolean(state.skinsStatus?.[skinId]?.installed);
      const isCustomSkinPack = p.id === 'official-skin-custom';
      const isCustomWpPack = p.id === 'official-wp-custom';
      const customSkinChosen = c.voice?.customSkinDir || c.voice?.customSkinFilePath || '';
      const customSkinName = customSkinChosen ? String(customSkinChosen).split(/[\\/]/).pop() : '';
      const customWpName = c.wallpaper?.filePath ? String(c.wallpaper.filePath).split(/[\\/]/).pop() : '';

      let primaryBtnHtml = `
        <button type="button" class="gn-pill ${isCurrent ? 'is-primary' : ''}" data-ws-widget-activate="${escWorkshopHtml(p.id)}" data-ws-widget-slot="${escWorkshopHtml(p.slot)}" ${pendingAttr}>
          ${isCurrent ? '✅ 已挂载到槽位' : '✨ 启用此控件'}
        </button>
      `;
      if (isRemoteSkin && !skinInstalled) {
        const dlState = state.skinsStatus?.[skinId]?.state;
        primaryBtnHtml = `
          <button type="button" class="gn-pill is-primary" data-ws-dl-skin="${escWorkshopHtml(skinId)}" ${pendingAttr}>
            ${dlState === 'downloading' ? '⬇️ 下载中...' : '⬇ 下载并穿戴'}
          </button>
        `;
      }

      const customToolsHtml = isCustomSkinPack
        ? `
          <div style="display:flex;flex-wrap:wrap;gap:4px;margin-top:6px;align-items:center;">
            <button type="button" class="gn-pill" data-ws-act="pick-skin-dir" title="选择含多张角色立绘的本机文件夹" ${pendingAttr}>📁 选立绘目录</button>
            <button type="button" class="gn-pill" data-ws-act="pick-skin-file" title="选择单张 PNG/WebP/GIF 替换全部立绘" ${pendingAttr}>🖼️ 选单张贴图</button>
            ${customSkinChosen ? `<button type="button" class="gn-pill" data-ws-act="reset-skin" ${pendingAttr}>↺ 恢复默认</button>` : ''}
          </div>
          <div style="font-size:10.5px;opacity:0.72;margin-top:4px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${customSkinName ? `当前已选：${escWorkshopHtml(customSkinName)}` : '未指定路径时暂用官方默认立绘'}</div>
        `
        : (isCustomWpPack
          ? `
            <div style="display:flex;flex-wrap:wrap;gap:4px;margin-top:6px;align-items:center;">
              <button type="button" class="gn-pill" data-ws-act="pick-wp" title="从本机选取图片或 MP4/WebM 壁纸并立即生效" ${pendingAttr}>📁 选图片 / 视频</button>
            </div>
            <div style="font-size:10.5px;opacity:0.72;margin-top:4px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${customWpName ? `当前已选：${escWorkshopHtml(customWpName)}` : '暂未选择本地壁纸文件'}</div>
          `
          : '');

      return `
        <div class="gn-ws-card" style="--gk-stagger-i:${staggerIdx};display:flex;flex-direction:column;justify-content:space-between;gap:8px;${isCurrent ? 'border-color:rgba(167,139,250,0.68);box-shadow:0 0 0 1px rgba(167,139,250,0.28);' : ''}">
          <div>
            ${renderWidgetPreviewMini(p, slotMeta, isDarkUi)}
            <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-top:8px;">
              <div style="font-size:13px;font-weight:800;display:flex;align-items:center;gap:5px;min-width:0;flex-wrap:wrap;">
                <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:160px;">${escWorkshopHtml(p.name)}</span>
                ${mountedBadge}
                ${originBadge}
              </div>
              <span style="display:inline-flex;align-items:center;gap:3px;flex-shrink:0;">${swatches}</span>
            </div>
            <div class="gn-store-author" style="margin-top:2px;">
              by ${authorUrl ? `<a href="#" data-ws-ext="${authorUrl}">${authorName}</a>` : authorName} · v${escWorkshopHtml(p.version || '1.0.0')}
            </div>
            <div style="font-size:11.5px;opacity:0.74;margin-top:4px;line-height:1.45;">${escWorkshopHtml(p.description || '跨主题通用的独立单控件形态')}</div>
            <div style="display:flex;flex-wrap:wrap;gap:4px;margin-top:6px;">${tagsHtml}</div>
            ${customToolsHtml}
          </div>
          <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;padding-top:6px;border-top:1px solid rgba(148,163,184,0.14);">
            <div style="display:flex;align-items:center;gap:4px;">
              ${primaryBtnHtml}
              ${isCurrent ? `<button type="button" class="gn-pill" data-ws-widget-activate="native" data-ws-widget-slot="${escWorkshopHtml(p.slot)}" title="停用当前控件并还原原生" ${pendingAttr}>↺ 停用</button>` : ''}
            </div>
            <div style="display:flex;align-items:center;gap:4px;">
              <button type="button" class="gn-pill" data-ws-widget-share="${escWorkshopHtml(p.id)}" title="复制 GWIDGET1 分享口令" ${pendingAttr}>📋 口令</button>
              ${!p.builtin ? `<button type="button" class="gn-pill" data-ws-widget-uninstall="${escWorkshopHtml(p.id)}" title="${confirmUninst ? '再次点击确认卸载' : '卸载本地自定义控件'}" style="${confirmUninst ? 'border-color:#F87171;color:#FCA5A5;background:rgba(239,68,68,0.18);' : ''}" ${pendingAttr}>${confirmUninst ? '⚠️ 确认卸载？' : '🗑'}</button>` : ''}
            </div>
          </div>
        </div>
      `;
    }).join('');
  }

  function refreshWidgetStoreSearchDom() {
    const root = document.getElementById('gn-theme-workshop');
    if (!root || state.tab !== 'widgets' || !state.config) return;
    const grid = root.querySelector('[data-ws-widget-grid="1"]');
    if (!grid) return;
    grid.removeAttribute('data-ws-stagger');
    const { slots, registryList } = resolveWidgetStoreCatalogData();
    grid.innerHTML = renderWidgetStoreGridContent(state.config, slots, registryList);
    const clearSlot = root.querySelector('[data-ws-widget-search-clear="1"]');
    if (clearSlot) {
      const hasQuery = Boolean(String(state.widgetSearchQuery || '').trim());
      clearSlot.innerHTML = hasQuery
        ? '<button type="button" class="gn-pill" data-ws-act="clear-widget-search" title="清空搜索关键词">✕ 清空</button>'
        : '';
    }
  }

  function renderWidgetsTabHtml(c) {
    const { slots, registryList } = resolveWidgetStoreCatalogData();
    const activeSlots = c.widgetSlots || {};
    const filterSlot = state.widgetFilterSlot || 'all';
    const rawSearchQuery = String(state.widgetSearchQuery || '');
    const hasSearchQuery = Boolean(rawSearchQuery.trim());
    const portraitCount = registryList.filter((p) => PORTRAIT_WIDGET_SLOT_SET.has(p.slot)).length;
    const anyPortraitOn = Object.keys(PORTRAIT_WIDGET_DEFAULTS).some((k) => (activeSlots[k] || PORTRAIT_WIDGET_DEFAULTS[k]) !== 'native');
    const anyPortraitOff = Object.keys(PORTRAIT_WIDGET_DEFAULTS).some((k) => activeSlots[k] === 'native');
    const pendingAttr = state.actionPending ? 'disabled' : '';

    const slotPills = [
      `<button type="button" class="gn-pill ${filterSlot === 'all' ? 'is-primary' : ''}" data-ws-widget-filter="all">🧩 全部槽位 (${registryList.length})</button>`,
      `<button type="button" class="gn-pill ${filterSlot === 'portraits' ? 'is-primary' : ''}" data-ws-widget-filter="portraits">🐱 哈基米立绘 (${portraitCount})</button>`,
      ...slots.map((s) => {
        const cnt = registryList.filter((p) => p.slot === s.id).length;
        return `<button type="button" class="gn-pill ${filterSlot === s.id ? 'is-primary' : ''}" data-ws-widget-filter="${escWorkshopHtml(s.id)}">${s.icon} ${escWorkshopHtml(s.label)} (${cnt})</button>`;
      }),
    ].join('');

    const activeSlotMeta = (filterSlot !== 'all' && filterSlot !== 'portraits')
      ? slots.find((s) => s.id === filterSlot)
      : null;
    const activeIsNative = activeSlotMeta && (activeSlots[activeSlotMeta.id] === 'native' || (!activeSlots[activeSlotMeta.id] && activeSlotMeta.id === 'chrome-controls'));

    const cardsHtml = renderWidgetStoreGridContent(c, slots, registryList);

    const curSpinner = c.spinnerStyle || 'role-motif';
    const curScale = Math.round(Number(c.typography?.hostFontScale) || 100);
    const curFontKey = curScale <= 96 ? 'compact' : (curScale >= 118 ? 'large' : (curScale >= 107 ? 'comfort' : 'normal'));
    const curQ = String(c.spriteQuality || readLocalSpriteQ() || '512');
    const curDock = normDockPrefs(c.dock || readLocalDock());
    const curDockSide = curDock.side === 'right' ? 'right' : 'left';
    const curCatSize = curDock.catSize;
    const curBadgeScale = curDock.badgeScale;
    const curDockLocked = Boolean(curDock.locked);
    const curDockPos = curDock.position;

    const staleBannerHtml = state.backendStale
      ? `
        <div class="gn-ws-card" style="margin-bottom:10px;border-color:rgba(251,191,36,0.58);background:linear-gradient(135deg,rgba(251,191,36,0.14),rgba(56,189,248,0.10));display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
          <div style="font-size:12px;line-height:1.45;">
            <strong>♻️ 检测到后台引擎已更新</strong>：当前后台 Sidecar 仍在运行旧版进程，点击右侧按钮 2 秒无感自动拉起新版，所有新控件与立绘立即生效。
          </div>
          <button type="button" class="gn-pill is-primary" data-ws-act="restart-sidecar" ${state.sidecarRestarting ? 'disabled' : ''}>${state.sidecarRestarting ? '正在热重启...' : '♻️ 立即热拉新版后台'}</button>
        </div>
      `
      : '';

    return `
      ${staleBannerHtml}
      <div class="gn-ws-card" style="margin-bottom:10px;">
        <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;">
          <div>
            <div style="font-size:13.5px;font-weight:800;">🧩 控件商店 / Widget Store（跨主题自由混搭 · ${slots.length || 17} 大交互槽位）</div>
            <div style="font-size:11.5px;opacity:0.74;margin-top:2px;">主题包管氛围与配色，控件商店按槽位独立装卸形态与交互；创作者可只写单个控件并分享 <code>GWIDGET1:</code> 口令。</div>
          </div>
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
            ${anyPortraitOn ? `<button type="button" class="gn-pill" data-ws-act="portraits-all-native" title="将全部 6 个哈基米立绘控件槽位一键切为原生隐藏（保留首页轻入口）" ${pendingAttr}>🙈 停用全部立绘</button>` : ''}
            ${anyPortraitOff ? `<button type="button" class="gn-pill is-primary" data-ws-act="portraits-all-default" title="一键恢复全部 6 个哈基米官方默认立绘控件" ${pendingAttr}>🐱 恢复全部立绘</button>` : ''}
            <button type="button" class="gn-pill" data-ws-act="refresh-store" ${pendingAttr}>🔄 刷新目录</button>
          </div>
        </div>
        <div style="display:flex;align-items:center;gap:6px;margin-top:10px;flex-wrap:wrap;">
          <input type="search" class="gn-ws-input" data-ws-widget-search="1" value="${escWorkshopHtml(rawSearchQuery)}" placeholder="🔍 搜索控件名称、描述、作者、槽位或标签..." style="flex:1;min-width:200px;" autocomplete="off" />
          <span data-ws-widget-search-clear="1" style="display:inline-flex;align-items:center;gap:4px;">${hasSearchQuery ? '<button type="button" class="gn-pill" data-ws-act="clear-widget-search" title="清空搜索关键词">✕ 清空</button>' : ''}</span>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:10px;align-items:center;">
          ${slotPills}
          ${activeSlotMeta ? `<button type="button" class="gn-pill ${activeIsNative ? 'is-primary' : ''}" data-ws-widget-activate="native" data-ws-widget-slot="${escWorkshopHtml(activeSlotMeta.id)}" style="margin-left:auto;" ${pendingAttr}>↺ ${escWorkshopHtml(activeSlotMeta.label)}还原原生</button>` : ''}
        </div>
      </div>

      <div class="gn-ws-grid" data-ws-widget-grid="1"${state.staggerPass ? ' data-ws-stagger="1"' : ''} style="margin-bottom:10px;grid-template-columns:repeat(auto-fill,minmax(268px,1fr));">
        ${cardsHtml}
      </div>

      <div class="gn-ws-card" style="margin-bottom:10px;" data-ws-widget-controls="1">
        <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:6px;margin-bottom:8px;">
          <div style="font-size:12.5px;font-weight:800;">🎛️ 交互控件微调（从主窗口快切归位，0ms 实时生效）</div>
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
            <button type="button" class="gn-pill" data-ws-act="roll-model-style" ${pendingAttr}>🎲 推理形态抽卡</button>
            <button type="button" class="gn-pill" data-ws-act="replay-startup">✨ 重播片头</button>
          </div>
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:10px;">
          <div style="display:flex;flex-direction:column;gap:6px;">
            <div style="font-size:11.5px;font-weight:700;opacity:0.86;">⏳ 运行加载动效 & 推理常驻</div>
            <div style="display:flex;flex-wrap:wrap;gap:5px;">
              <button type="button" class="gn-pill ${curSpinner === 'role-motif' ? 'is-primary' : ''}" data-ws-spinner="role-motif" ${pendingAttr}>角色星徽</button>
              <button type="button" class="gn-pill ${curSpinner === 'paw-bounce' ? 'is-primary' : ''}" data-ws-spinner="paw-bounce" ${pendingAttr}>弹跳肉垫</button>
              <button type="button" class="gn-pill ${curSpinner === 'prism-dots' ? 'is-primary' : ''}" data-ws-spinner="prism-dots" ${pendingAttr}>炫彩四点</button>
              <button type="button" class="gn-pill ${curSpinner === 'native' ? 'is-primary' : ''}" data-ws-spinner="native" ${pendingAttr}>原生灰点</button>
            </div>
            ${renderSwitchRow('📌 推理星穹常驻显示（悬浮在输入框左侧）', 'data-ws-bool="modelReasoningAlwaysOn"', Boolean(c.modelReasoningAlwaysOn))}
            ${renderSwitchRow('🔊 彩蛋专属合成音效', 'data-ws-egg-sound="1"', c.easterEggs?.soundEnabled !== false)}
          </div>
          <div style="display:flex;flex-direction:column;gap:6px;">
            <div style="font-size:11.5px;font-weight:700;opacity:0.86;">🐱 小猫停靠与大小</div>
            <div style="display:flex;flex-wrap:wrap;gap:5px;">
              <button type="button" class="gn-pill ${curDockSide === 'left' ? 'is-primary' : ''}" data-ws-dock-side="left" ${pendingAttr}>⬅ 输入框左侧</button>
              <button type="button" class="gn-pill ${curDockSide === 'right' ? 'is-primary' : ''}" data-ws-dock-side="right" ${pendingAttr}>输入框右侧 ➡</button>
              <button type="button" class="gn-pill ${curDockLocked ? 'is-primary' : ''}" data-ws-dock-lock="1" aria-pressed="${curDockLocked ? 'true' : 'false'}" ${pendingAttr}>${curDockLocked ? '🔒 锁定位置' : '🔓 已解锁'}</button>
              <button type="button" class="gn-pill" data-ws-dock-reset="1" title="${curDockPos ? '清除自定义拖动偏移并归位到默认停靠' : '当前已处于默认停靠位置（点击可重新对齐）'}" ${pendingAttr}>↺ 归位默认</button>
            </div>
            <div style="font-size:11px;opacity:0.68;line-height:1.35;">支持在主窗口直接拖动并自动网格吸附${curDockPos ? (curDockPos.anchor === 'viewport' ? ' · 视口自由定位' : ' · 输入框自定义偏移') : ''}</div>
            <label style="display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:11.5px;">
              <span>小猫立绘 <strong data-ws-dock-val="catSize">${curCatSize}px</strong></span>
              <input type="range" min="52" max="140" step="4" value="${curCatSize}" data-ws-dock-range="catSize" style="flex:1;max-width:160px;" />
            </label>
            <label style="display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:11.5px;">
              <span>状态气泡 <strong data-ws-dock-val="badgeScale">${curBadgeScale}%</strong></span>
              <input type="range" min="85" max="150" step="5" value="${curBadgeScale}" data-ws-dock-range="badgeScale" style="flex:1;max-width:160px;" />
            </label>
          </div>
          <div style="display:flex;flex-direction:column;gap:6px;">
            <div style="font-size:11.5px;font-weight:700;opacity:0.86;">🔤 字体大小 · 立绘画质 · 互动彩蛋</div>
            <div style="display:flex;flex-wrap:wrap;gap:5px;">
              <button type="button" class="gn-pill ${curFontKey === 'compact' ? 'is-primary' : ''}" data-ws-font-preset="compact" ${pendingAttr}>紧凑 12</button>
              <button type="button" class="gn-pill ${curFontKey === 'normal' ? 'is-primary' : ''}" data-ws-font-preset="normal" ${pendingAttr}>标准 14</button>
              <button type="button" class="gn-pill ${curFontKey === 'comfort' ? 'is-primary' : ''}" data-ws-font-preset="comfort" ${pendingAttr}>护眼 16</button>
              <button type="button" class="gn-pill ${curFontKey === 'large' ? 'is-primary' : ''}" data-ws-font-preset="large" ${pendingAttr}>大字 18</button>
            </div>
            <div style="display:flex;flex-wrap:wrap;gap:5px;">
              <button type="button" class="gn-pill ${curQ === '384' ? 'is-primary' : ''}" data-ws-sprite-q="384" ${pendingAttr}>轻量 384</button>
              <button type="button" class="gn-pill ${curQ === '512' ? 'is-primary' : ''}" data-ws-sprite-q="512" ${pendingAttr}>超清 512</button>
              <button type="button" class="gn-pill ${curQ === '1024' ? 'is-primary' : ''}" data-ws-sprite-q="1024" ${pendingAttr}>极致 1024</button>
            </div>
            <div style="display:flex;flex-wrap:wrap;gap:5px;">
              <button type="button" class="gn-pill" data-ws-egg="stardust-rain">🐾 爪印雨</button>
              <button type="button" class="gn-pill" data-ws-egg="hive-poke-burst">💥 捅基米窝</button>
            </div>
          </div>
        </div>
      </div>

      <div class="gn-ws-card">
        <div style="font-size:12.5px;font-weight:800;margin-bottom:6px;">📥 安装社区单控件（支持 <code>GWIDGET1:</code> 口令 / GitHub Raw URL / JSON）</div>
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
          <input type="text" class="gn-ws-input" data-ws-widget-import="1" placeholder="粘贴 GWIDGET1:... 口令、https://raw.githubusercontent.com/...json 或单控件 JSON" style="flex:1;min-width:240px;" />
          <button type="button" class="gn-pill is-primary" data-ws-act="import-widget-smart" ${pendingAttr}>✨ 安全消毒并立即装上</button>
        </div>
        ${state.widgetShareResult?.shareCode ? `
          <div style="margin-top:8px;padding:8px 10px;border-radius:10px;background:rgba(139,92,246,0.12);font-size:11px;word-break:break-all;">
            <div style="font-weight:700;margin-bottom:4px;">📋 最新生成的控件商店口令（已复制）：</div>
            <code>${escWorkshopHtml(state.widgetShareResult.shareCode)}</code>
          </div>
        ` : ''}
      </div>
    `;
  }

  function renderStoreTabHtml(c) {
    const activePackId = c.activeThemePackId || 'official-gemineko';
    const gh = state.github || {};
    const starTxt = Number.isFinite(Number(gh.stars)) ? `⭐ ${gh.stars} Star` : '⭐ 点 Star 支持';
    const verTxt = gh.hasUpdate
      ? `🚀 发现新版 v${escWorkshopHtml(gh.latestVersion)}（当前 v${escWorkshopHtml(gh.currentVersion)}）`
      : `v${escWorkshopHtml(gh.currentVersion || state.brand?.version || (typeof GEMINEKO_VERSION === 'string' ? GEMINEKO_VERSION : '0.9.5'))} · 源 ${escWorkshopHtml(state.registrySource)}`;

    const pendingAttr = state.actionPending ? 'disabled' : '';
    const cardsHtml = state.registry.map((t, idx) => {
      const isActive = activePackId === t.id;
      const authorName = escWorkshopHtml(t.author?.name || 'Community');
      const authorUrl = t.author?.url ? escWorkshopHtml(t.author.url) : '';
      const badgeCls = t.official ? 'is-official' : (t.inRegistry === false ? 'is-local' : '');
      const badgeLabel = t.official ? '官方' : (t.inRegistry === false ? '本地' : '社区');
      const actBtn = isActive
        ? '<button type="button" class="gn-pill is-primary" disabled>✓ 当前使用中</button>'
        : (t.installed || t.official
            ? `<button type="button" class="gn-pill is-primary" data-ws-activate="${escWorkshopHtml(t.id)}" ${pendingAttr}>应用主题</button>`
            : `<button type="button" class="gn-pill is-primary" data-ws-install-id="${escWorkshopHtml(t.id)}" ${pendingAttr}>安装启用</button>`);
      const confirmUninst = state.confirmKey === `uninstall-pack:${t.id}`;
      const uninstBtn = (!t.official && t.installed)
        ? `<button type="button" class="gn-pill" data-ws-uninstall="${escWorkshopHtml(t.id)}" style="${confirmUninst ? 'border-color:#F87171;color:#FCA5A5;background:rgba(239,68,68,0.18);' : ''}" ${pendingAttr}>${confirmUninst ? '⚠️ 确认卸载？' : '卸载'}</button>`
        : '';

      return `
        <article class="gn-store-card ${isActive ? 'is-active' : ''}" style="--gk-stagger-i:${Math.min(idx, 7)};">
          ${renderPreviewMini(t)}
          <div class="gn-store-body">
            <div class="gn-store-head-row">
              <div class="gn-store-name">${escWorkshopHtml(t.name)}</div>
              <span class="gn-store-tag ${badgeCls}">${badgeLabel}</span>
            </div>
            <div class="gn-store-author">
              by ${authorUrl ? `<a href="#" data-ws-ext="${authorUrl}">${authorName}</a>` : authorName} · ${(t.tags || []).slice(0, 2).map((tag) => escWorkshopHtml(tag)).join(' · ')}
            </div>
            <div class="gn-store-desc">${escWorkshopHtml(t.description || '开放式社区主题包')}</div>
            <div class="gn-store-card-actions">${actBtn}${uninstBtn}</div>
          </div>
        </article>
      `;
    }).join('');

    const draftName = state.exportDraft?.name || state.exportedPack?.pack?.name || '';
    const draftAuthor = state.exportDraft?.authorName || state.exportedPack?.pack?.author?.name || '';
    const draftDesc = state.exportDraft?.description || state.exportedPack?.pack?.description || '';
    const generatedShareCode = state.exportedPack?.shareCode || '';
    const generatedShareName = state.exportedPack?.pack?.name || '当前皮肤';

    return `
      <div class="gn-store-hero">
        <div class="gn-store-hero-meta">
          <span class="gn-store-hero-title">✨ 开放主题引擎 · 社区画廊</span>
          <span class="gn-store-hero-sub">${verTxt} · 人人都能 30 秒捏皮肤、发口令给好友一键穿上</span>
        </div>
        <div class="gn-store-hero-btns">
          ${gh.hasUpdate && state.selfUpdate?.canSelfUpdate !== false ? `<button type="button" class="gn-pill is-primary" data-ws-act="self-update" ${state.selfUpdatePending ? 'disabled' : ''}>${state.selfUpdatePending ? '⏳ 更新中...' : `⚡ 一键更新 v${escWorkshopHtml(gh.latestVersion)}`}</button>` : ''}
          <button type="button" class="gn-pill gn-mcp-cta" data-ws-act="launch-mcp-studio" title="自动打开 Antigravity 新会话并预填 AI 捏皮肤指令前缀">🤖 AI 帮我捏皮肤</button>
          <button type="button" class="gn-pill" data-ws-act="focus-import" title="粘贴好友口令或拖入皮肤文件 1 秒穿上">🎁 装好友皮肤</button>
          <button type="button" class="gn-pill is-primary" data-ws-act="focus-share" title="零代码生成皮肤口令发给好友或投稿">✨ 分享我的皮肤</button>
          <button type="button" class="gn-pill gn-star-pill" data-ws-ext="${escWorkshopHtml(gh.repoUrl || state.brand?.repoUrl || 'https://github.com/AEmbers/gemineko-hive')}">${starTxt}</button>
          <button type="button" class="gn-pill" data-ws-act="refresh-store">🔄 刷新</button>
          <button type="button" class="gn-pill" data-ws-act="submit-theme" title="自动打包配置后打开官方主题投稿页">🚀 投稿</button>
        </div>
      </div>

      <div class="gn-store-grid"${state.staggerPass ? ' data-ws-stagger="1"' : ''}>${cardsHtml || '<div class="gn-ws-sub">暂无主题条目</div>'}</div>

      <section class="gn-mcp-banner" aria-label="AI 主题工坊 MCP 一键启动">
        <div class="gn-mcp-banner-copy">
          <div class="gn-mcp-banner-title">
            <span>🤖 AI 主题工坊 MCP · 对话定制 14 个界面控件</span>
            <span class="gn-mcp-banner-badge">0ms 实时热预览</span>
          </div>
          <div class="gn-mcp-banner-sub">不用懂 CSS 或 JSON！点击右侧按钮自动开启新会话并写好调用前缀，你只需在后面描述风格或贴一张参考图</div>
        </div>
        <button type="button" class="gn-pill gn-mcp-cta gn-mcp-cta-lg" data-ws-act="launch-mcp-studio">✨ 一键开新会话 · 召唤 AI 捏皮肤 ↗</button>
      </section>

      <div class="gn-engine-hub">
        <section id="gn-engine-import-card" class="gn-engine-card is-import">
          <div class="gn-engine-head">
            <div class="gn-engine-title">🎁 穿上好友 / 社区皮肤</div>
            <span class="gn-engine-badge">零代码导入</span>
          </div>
          <div class="gn-engine-sub">复制好友发的皮肤口令贴进来，或直接挑/拖入皮肤文件，1 秒换上</div>
          <textarea class="gn-engine-textarea" rows="2" data-ws-import-smart="1" placeholder="直接把好友发来的整段聊天/口令（GHIVE1:...）粘这里就行，也支持皮肤链接"></textarea>
          <div class="gn-engine-actions">
            <button type="button" class="gn-pill is-primary" data-ws-act="import-smart">✨ 立即穿上</button>
            <label class="gn-pill" style="cursor:pointer;">
              📂 从电脑选皮肤文件
              <input type="file" accept=".json,application/json" data-ws-import-file="1" style="display:none;" />
            </label>
          </div>
          <div class="gn-engine-tip">💡 支持整段聊天文字直接粘贴，或把 .json 皮肤文件拖进这张卡片</div>
        </section>

        <section id="gn-engine-share-card" class="gn-engine-card is-share">
          <div class="gn-engine-head">
            <div class="gn-engine-title">✨ 打包分享我的皮肤</div>
            <span class="gn-engine-badge is-share">零代码创作</span>
          </div>
          <div class="gn-engine-sub">在「精细工坊」调好壁纸配色后，起个名字就能生成口令发到群里或投稿</div>
          <div class="gn-engine-fields">
            <input type="text" data-ws-exp="name" placeholder="给皮肤起个好听的名字（如：草莓奶霜玻璃）" value="${escWorkshopHtml(draftName)}" />
            <div class="gn-engine-fields-row">
              <input type="text" data-ws-exp="authorName" placeholder="你的昵称（选填）" value="${escWorkshopHtml(draftAuthor)}" />
              <input type="text" data-ws-exp="description" placeholder="一句话介绍亮点（选填）" value="${escWorkshopHtml(draftDesc)}" />
            </div>
          </div>
          <div class="gn-engine-actions">
            <button type="button" class="gn-pill is-primary" data-ws-act="share-code">📋 一键生成并复制皮肤口令</button>
            <button type="button" class="gn-pill" data-ws-act="export-pack">💾 存为皮肤文件</button>
            <button type="button" class="gn-pill" data-ws-act="submit-theme">🚀 投稿上官方墙 ↗</button>
          </div>
          ${generatedShareCode ? `
            <div class="gn-share-preview">
              <div class="gn-share-preview-head">
                <span>已生成「${escWorkshopHtml(generatedShareName)}」分享口令</span>
                <button type="button" class="gn-pill" data-ws-act="copy-share-code">📋 再次复制口令</button>
              </div>
              <code class="gn-share-code-box">${escWorkshopHtml(generatedShareCode.slice(0, 88))}${generatedShareCode.length > 88 ? '...' : ''}</code>
            </div>
          ` : ''}
        </section>
      </div>
    `;
  }

  function renderWorkshopTabHtml(c) {
    const presetItems = [
      { id: 'auto', name: '跟随宿主', swatches: ['#FFFFFF', '#0B0D14', '#8B5CF6', '#EC4899'], badge: '自动日夜' },
      ...Object.values(state.presets || {}),
    ];
    const roles = [
      { id: 'follow-role', label: '跟随活跃角色（推荐）' },
      ...Object.values(state.rolePalettes || {}),
      { id: 'off', label: '原生强调色' },
    ];

    return `
      <div class="gn-ws-grid">
        ${wrapCollapsibleCard('base-theme', '1. 基底画布、角色母题与视觉浓度', `
          <div class="gn-ws-presets">
            ${presetItems.map((p) => {
              const sw = p.swatches || ['#fff', '#000', '#8b5cf6', '#ec4899'];
              return `
                <button type="button" class="gn-ws-preset-btn ${c.preset === p.id ? 'is-active' : ''}" data-ws-preset="${p.id}">
                  <div class="gn-preset-thumb" style="background:linear-gradient(135deg, ${sw[0]} 48%, ${sw[1] || sw[0]} 52%);">
                    <span class="gn-preset-dot" style="background:${sw[2] || '#8b5cf6'};"></span>
                    <span class="gn-preset-dot" style="background:${sw[3] || '#ec4899'};"></span>
                  </div>
                  <div class="gn-ws-preset-name">${p.name}</div>
                  <div class="gn-ws-preset-badge">${p.badge || ''}</div>
                </button>
              `;
            }).join('')}
          </div>
          <div class="gn-ws-row" style="margin-top:6px;">
            <span>视觉模式</span>
            <select data-ws-field="themeIntensity">
              <option value="optical-neko" ${(c.themeIntensity === 'optical-neko' || c.themeIntensity === 'balanced' || !c.themeIntensity) ? 'selected' : ''}>光学高定哈基米（推荐 · 高透流光）</option>
              <option value="vivid" ${c.themeIntensity === 'vivid' ? 'selected' : ''}>浓郁二次元（全屏纹样×星环）</option>
              <option value="minimal" ${c.themeIntensity === 'minimal' ? 'selected' : ''}>极简专注（纯净配色）</option>
            </select>
          </div>
          <div class="gn-ws-row">
            <span>角色母题</span>
            <select data-ws-field="accentMode">
              ${roles.map((r) => `<option value="${r.id}" ${c.accentMode === r.id ? 'selected' : ''}>${r.label}</option>`).join('')}
            </select>
          </div>
          <div class="gn-ws-row">
            <span>动效圆角</span>
            <select data-ws-field="motionLevel">
              <option value="standard" ${c.motionLevel === 'standard' ? 'selected' : ''}>标准丝滑</option>
              <option value="subtle" ${c.motionLevel === 'subtle' ? 'selected' : ''}>轻柔微动</option>
              <option value="off" ${c.motionLevel === 'off' ? 'selected' : ''}>完全静态</option>
            </select>
            <select data-ws-field="cornerRadius">
              <option value="compact" ${c.cornerRadius === 'compact' ? 'selected' : ''}>紧凑圆角</option>
              <option value="soft" ${c.cornerRadius === 'soft' ? 'selected' : ''}>柔和圆角</option>
              <option value="round" ${c.cornerRadius === 'round' ? 'selected' : ''}>圆润胶囊</option>
            </select>
          </div>
          <div class="gn-ws-row">
            <span>加载星徽</span>
            <select data-ws-field="spinnerStyle">
              <option value="role-motif" ${(c.spinnerStyle || 'role-motif') === 'role-motif' ? 'selected' : ''}>5角色专属星徽</option>
              <option value="paw-bounce" ${c.spinnerStyle === 'paw-bounce' ? 'selected' : ''}>弹跳发光猫肉垫</option>
              <option value="prism-dots" ${c.spinnerStyle === 'prism-dots' ? 'selected' : ''}>炫彩四色旋转点</option>
              <option value="native" ${c.spinnerStyle === 'native' ? 'selected' : ''}>原版灰点</option>
            </select>
          </div>
          <div class="gn-ws-row">
            <span>轮次导航</span>
            <select data-ws-field="navigatorStyle">
              <option value="prism-capsule" ${(c.navigatorStyle || 'prism-capsule') === 'prism-capsule' ? 'selected' : ''}>星轨胶囊（悬浮玻璃轨）</option>
              <option value="star-motif" ${c.navigatorStyle === 'star-motif' ? 'selected' : ''}>星芒符号（✦ 发光星标）</option>
              <option value="subtle-tint" ${c.navigatorStyle === 'subtle-tint' ? 'selected' : ''}>极简微调（原版比例配色）</option>
              <option value="native" ${c.navigatorStyle === 'native' ? 'selected' : ''}>原版原生</option>
            </select>
          </div>
          <div class="gn-ws-row">
            <span>推理新形态</span>
            <div style="display:flex;align-items:center;gap:6px;flex:1;justify-content:flex-end;">
              <select data-ws-field="modelReasoningStyle" style="flex:1;min-width:0;">
                <option value="constellation" ${(c.modelReasoningStyle || 'constellation') === 'constellation' ? 'selected' : ''}>✧ 北斗星穹（7星纯单链×3暗星逐亮×天枢升华）</option>
                <option value="astrolabe-arc" ${c.modelReasoningStyle === 'astrolabe-arc' ? 'selected' : ''}>✦ 星穹星盘弧（无背板全息星弧×激光连线）</option>
                <option value="gravity-core" ${c.modelReasoningStyle === 'gravity-core' ? 'selected' : ''}>◎ 引力共振环（无背板同心星轨引力场）</option>
                <option value="crystal-array" ${c.modelReasoningStyle === 'crystal-array' ? 'selected' : ''}>❖ 算力晶簇阵（悬浮多钻×光桥滑扫）</option>
                <option value="native" ${c.modelReasoningStyle === 'native' ? 'selected' : ''}>↺ 原版原生（关闭美化）</option>
              </select>
              <button type="button" class="gn-pill" data-ws-act="roll-model-style" title="4 连抽卡切换全息推理新形态">🎲 抽卡</button>
            </div>
          </div>
          <div class="gn-ws-switches" style="margin-top:4px;margin-bottom:6px;">
            ${renderSwitchRow('推理星穹常驻显示（悬浮在输入框左侧）', 'data-ws-bool="modelReasoningAlwaysOn"', Boolean(c.modelReasoningAlwaysOn))}
          </div>
          <div class="gn-ws-row">
            <span>浅色晶面</span>
            <select data-ws-field="lightCrystalStyle" title="浅色模式下的光学液态晶面质感（深色与自定义壁纸自动避让）">
              <option value="liquid" ${(c.lightCrystalStyle || 'liquid') === 'liquid' ? 'selected' : ''}>◈ 液态棱镜（默认 · 折射色散×悬浮晶舱）</option>
              <option value="prism" ${c.lightCrystalStyle === 'prism' ? 'selected' : ''}>◇ 厚晶棱脊（整切玻璃×立体折射脊）</option>
              <option value="depth" ${c.lightCrystalStyle === 'depth' ? 'selected' : ''}>❖ 极光晶柱（冷玉极光侧栏×交互涟漪）</option>
              <option value="off" ${c.lightCrystalStyle === 'off' ? 'selected' : ''}>↺ 原版留白（关闭浅色光学晶面）</option>
            </select>
          </div>
          <div class="gn-font-box">
            <div class="gn-font-box-head">🔤 字体大小与阅读舒适度</div>
            <div class="gn-font-presets">
              <button type="button" class="gn-pill ${(c.typography?.sidecarFontSize ?? 14) <= 12 ? 'is-primary' : ''}" data-ws-font-preset="compact">紧凑 (12px)</button>
              <button type="button" class="gn-pill ${(c.typography?.sidecarFontSize ?? 14) >= 13 && (c.typography?.sidecarFontSize ?? 14) <= 14 ? 'is-primary' : ''}" data-ws-font-preset="normal">标准 (14px)</button>
              <button type="button" class="gn-pill ${(c.typography?.sidecarFontSize ?? 14) >= 15 && (c.typography?.sidecarFontSize ?? 14) <= 16 ? 'is-primary' : ''}" data-ws-font-preset="comfort">护眼 (16px)</button>
              <button type="button" class="gn-pill ${(c.typography?.sidecarFontSize ?? 14) >= 17 ? 'is-primary' : ''}" data-ws-font-preset="large">大字 (18px)</button>
            </div>
            <label class="gn-range-label">
              <span>侧栏与插件字号 <strong data-ws-typo-val="sidecarFontSize">${c.typography?.sidecarFontSize ?? 14}px</strong></span>
              <input type="range" min="11" max="22" step="1" value="${c.typography?.sidecarFontSize ?? 14}" data-ws-typo-range="sidecarFontSize" />
            </label>
            <label class="gn-range-label">
              <span>主窗口字号缩放 <strong data-ws-typo-val="hostFontScale">${c.typography?.hostFontScale ?? 100}%</strong></span>
              <input type="range" min="85" max="135" step="5" value="${c.typography?.hostFontScale ?? 100}" data-ws-typo-range="hostFontScale" />
            </label>
            <div class="gn-font-box-head" style="margin-top:4px;">🖼️ 立绘清晰度</div>
            <div class="gn-font-presets">
              <button type="button" class="gn-pill ${(c.spriteQuality || '1024') === '384' ? 'is-primary' : ''}" data-ws-sprite-q="384">轻量 384px</button>
              <button type="button" class="gn-pill ${(c.spriteQuality || '1024') === '512' ? 'is-primary' : ''}" data-ws-sprite-q="512">超清 512px</button>
              <button type="button" class="gn-pill ${(c.spriteQuality || '1024') === '1024' ? 'is-primary' : ''}" data-ws-sprite-q="1024">极致 1024px</button>
            </div>
            <div class="gn-font-box-head" style="margin-top:6px;">🐱 悬浮小猫停靠与大小</div>
            <div class="gn-font-presets">
              <button type="button" class="gn-pill ${(c.dock?.side || 'left') === 'left' ? 'is-primary' : ''}" data-ws-dock-side="left">⬅ 输入框左侧</button>
              <button type="button" class="gn-pill ${c.dock?.side === 'right' ? 'is-primary' : ''}" data-ws-dock-side="right">输入框右侧 ➡</button>
              <button type="button" class="gn-pill ${c.dock?.locked ? 'is-primary' : ''}" data-ws-dock-lock="1" aria-pressed="${c.dock?.locked ? 'true' : 'false'}">${c.dock?.locked ? '🔒 锁定位置' : '🔓 已解锁'}</button>
              <button type="button" class="gn-pill" data-ws-dock-reset="1">↺ 归位默认</button>
            </div>
            <div style="font-size:11px;opacity:0.68;line-height:1.35;">支持在主窗口直接拖动并自动网格吸附</div>
            <label class="gn-range-label">
              <span>主窗口小猫大小 <strong data-ws-dock-val="catSize">${c.dock?.catSize ?? 100}px</strong></span>
              <input type="range" min="52" max="140" step="4" value="${c.dock?.catSize ?? 100}" data-ws-dock-range="catSize" />
            </label>
            <label class="gn-range-label">
              <span>状态气泡大小 <strong data-ws-dock-val="badgeScale">${c.dock?.badgeScale ?? 120}%</strong></span>
              <input type="range" min="85" max="150" step="5" value="${c.dock?.badgeScale ?? 120}" data-ws-dock-range="badgeScale" />
            </label>
            <label class="gn-range-label">
              <span>侧栏与消息板头像 <strong data-ws-dock-val="sidecarAvatarSize">${c.dock?.sidecarAvatarSize ?? 64}px</strong></span>
              <input type="range" min="44" max="112" step="4" value="${c.dock?.sidecarAvatarSize ?? 64}" data-ws-dock-range="sidecarAvatarSize" />
            </label>
          </div>
        `)}

        ${wrapCollapsibleCard('watermark-eggs', '2. 角落立绘水印与 5 角色联动彩蛋', `
          <div class="gn-ws-switches">
            ${renderSwitchRow('角落角色立绘水印', 'data-ws-wm-bool="enabled"', c.watermark?.enabled !== false)}
            ${renderSwitchRow('提问舞台抱臂思考', 'data-ws-bool="askStageEnabled"', c.askStageEnabled !== false)}
            ${renderSwitchRow('免ASAR贴纸内联', 'data-ws-meme="inlineRender"', c.memes?.inlineRender !== false)}
            ${renderSwitchRow('长任务收工贴纸', 'data-ws-meme="autoFinishSticker"', c.memes?.autoFinishSticker !== false)}
            ${renderSwitchRow('切模型极光扫屏', 'data-ws-link="roleSwitchAurora"', Boolean(c.linkages?.roleSwitchAurora))}
            ${renderSwitchRow('思考呼吸流光框', 'data-ws-link="composerBreathGlow"', Boolean(c.linkages?.composerBreathGlow))}
            ${renderSwitchRow('报错「哈气」微抖', 'data-ws-link="errorHissShake"', Boolean(c.linkages?.errorHissShake))}
            ${renderSwitchRow('捅基米窝全员巡游', 'data-ws-link="pokeBurst"', Boolean(c.linkages?.pokeBurst))}
            ${renderSwitchRow('深夜模式小夜灯', 'data-ws-link="nightLamp"', Boolean(c.linkages?.nightLamp))}
            ${renderSwitchRow('彩蛋专属合成音效', 'data-ws-egg-sound="1"', c.easterEggs?.soundEnabled !== false)}
          </div>
          <div class="gn-ws-row" style="margin-top:4px;">
            <span>水印角色</span>
            <select data-ws-wm="role">
              <option value="follow-role" ${(c.watermark?.role || 'follow-role') === 'follow-role' ? 'selected' : ''}>跟随当前模型角色</option>
              <option value="neon" ${c.watermark?.role === 'neon' ? 'selected' : ''}>Neon · 炫彩哈基米</option>
              <option value="hydrogen" ${c.watermark?.role === 'hydrogen' ? 'selected' : ''}>Hydrogen · 本体</option>
              <option value="helium" ${c.watermark?.role === 'helium' ? 'selected' : ''}>Helium · 轻盈仙子</option>
              <option value="carbon" ${c.watermark?.role === 'carbon' ? 'selected' : ''}>Carbon · 五彩黑</option>
              <option value="claude" ${c.watermark?.role === 'claude' ? 'selected' : ''}>Claude · 大小姐</option>
              <option value="gpt" ${c.watermark?.role === 'gpt' ? 'selected' : ''}>GPT · 白紫小龙娘</option>
              ${c.watermark?.customFilePath ? `<option value="custom" ${c.watermark?.role === 'custom' ? 'selected' : ''}>自定义透明立绘</option>` : ''}
            </select>
            <button type="button" class="gn-pill" data-ws-act="pick-wm">🖼️ 换立绘</button>
          </div>
          <div class="gn-ws-row">
            <label class="gn-range-label">水印显眼度 ${Math.round((c.watermark?.opacity ?? 0.14) * 100)}% <input type="range" min="4" max="38" value="${Math.round((c.watermark?.opacity ?? 0.14) * 100)}" data-ws-wm-range="opacity" /></label>
          </div>
          <div class="gn-ws-row" style="margin-top:2px;">
            <button type="button" class="gn-pill is-primary" data-ws-egg="hive-poke-burst">💥 捅基米窝巡游</button>
            <button type="button" class="gn-pill" data-ws-egg="stardust-rain">🐾 爪印雨 (Ctrl+Shift+P)</button>
          </div>
        `)}

        ${wrapCollapsibleCard('workbench-wallpaper', '3. 工作台增强与自定义壁纸', `
          <div class="gn-ws-switches">
            ${renderSwitchRow('代码块吸顶折叠', 'data-ws-wb="codeBlockFold"', Boolean(c.workbench?.codeBlockFold))}
            ${renderSwitchRow('毛玻璃右键菜单', 'data-ws-wb="contextMenu"', Boolean(c.workbench?.contextMenu))}
            ${renderSwitchRow('滚底平滑动效', 'data-ws-wb="smoothScroll"', Boolean(c.workbench?.smoothScroll))}
          </div>
          <div class="gn-ws-row" style="margin-top:6px;">
            <span>壁纸模式</span>
            <select data-ws-wp="mode">
              <option value="off" ${c.wallpaper?.mode === 'off' ? 'selected' : ''}>关闭（零占用）</option>
              <option value="builtin-starry" ${c.wallpaper?.mode === 'builtin-starry' ? 'selected' : ''}>内置星轨猫窝</option>
              <option value="builtin-aurora" ${c.wallpaper?.mode === 'builtin-aurora' ? 'selected' : ''}>内置极光雾幕</option>
              <option value="builtin-night-nest" ${c.wallpaper?.mode === 'builtin-night-nest' ? 'selected' : ''}>内置星夜猫窝</option>
              <option value="builtin-five-rings" ${c.wallpaper?.mode === 'builtin-five-rings' ? 'selected' : ''}>内置五色星环</option>
              <option value="builtin-midnight-lamp" ${c.wallpaper?.mode === 'builtin-midnight-lamp' ? 'selected' : ''}>内置深夜台灯</option>
              <option value="builtin-rose-gold" ${c.wallpaper?.mode === 'builtin-rose-gold' ? 'selected' : ''}>内置玫瑰星金</option>
              <option value="custom" ${c.wallpaper?.mode === 'custom' ? 'selected' : ''}>本机图片 / 视频</option>
            </select>
            <button type="button" class="gn-pill" data-ws-act="pick-wp">📁 选文件</button>
          </div>
          <div class="gn-ws-row">
            <input type="text" data-ws-wp-path="1" placeholder="粘贴本地图片/视频绝对路径..." value="${escWorkshopHtml(c.wallpaper?.filePath || '')}" />
            <button type="button" class="gn-pill" data-ws-act="apply-wp-path">应用</button>
          </div>
          <div class="gn-ws-row">
            <label class="gn-range-label">透明 ${Math.round((c.wallpaper?.opacity ?? 0.22) * 100)}% <input type="range" min="5" max="65" value="${Math.round((c.wallpaper?.opacity ?? 0.22) * 100)}" data-ws-wp-range="opacity" /></label>
            <label class="gn-range-label">模糊 ${c.wallpaper?.blur ?? 4}px <input type="range" min="0" max="24" value="${c.wallpaper?.blur ?? 4}" data-ws-wp-range="blur" /></label>
            <label class="gn-range-label">遮罩 ${Math.round((c.wallpaper?.scrim ?? 0.35) * 100)}% <input type="range" min="0" max="85" value="${Math.round((c.wallpaper?.scrim ?? 0.35) * 100)}" data-ws-wp-range="scrim" /></label>
          </div>
        `)}

        ${wrapCollapsibleCard('i18n', '4. 内置 Antigravity 全量汉化（面向国际用户可选）', `
          <div class="gn-ws-row">
            <span>汉化模式</span>
            <select data-ws-i18n="mode">
              <option value="auto" ${(c.i18n?.mode || 'auto') === 'auto' ? 'selected' : ''}>跟随系统与宿主（中文自动开 / 纯英文关闭）</option>
              <option value="neko-zh" ${c.i18n?.mode === 'neko-zh' ? 'selected' : ''}>哈基米萌系中文</option>
              <option value="zh" ${c.i18n?.mode === 'zh' ? 'selected' : ''}>标准专业中文</option>
              <option value="off" ${c.i18n?.mode === 'off' ? 'selected' : ''}>关闭 · 保留宿主原生语言</option>
            </select>
          </div>
          <div class="gn-ws-row">
            <span>默认词库</span>
            <select data-ws-i18n="autoChineseStyle">
              <option value="neko-zh" ${(c.i18n?.autoChineseStyle || 'neko-zh') === 'neko-zh' ? 'selected' : ''}>哈基米萌系中文（推荐）</option>
              <option value="zh" ${c.i18n?.autoChineseStyle === 'zh' ? 'selected' : ''}>标准专业中文</option>
            </select>
          </div>
          <div class="gn-ws-sub" style="margin-top:4px;">保留 Antigravity / Gemini 品牌与代码正文原样，切回「关闭」无损还原宿主原生语言。</div>
        `)}

        ${renderHostAsarCardHtml()}

        ${renderStartupCardHtml(c)}

        ${renderEggDexCardHtml(c)}

        ${renderVoiceSettingsCardHtml(c)}

        ${renderAutoUpdateCardHtml(c)}
      </div>
    `;
  }

  function renderAutoUpdateCardHtml(c) {
    const updCfg = c.updater || { autoCheck: true, autoInstall: false };
    const gh = state.github || {};
    const st = state.selfUpdate || {};
    const curVer = escWorkshopHtml(gh.currentVersion || state.brand?.version || '1.0.0');
    const latestVer = escWorkshopHtml(gh.latestVersion || curVer);
    const hasUpdate = Boolean(gh.hasUpdate);
    const canSelfUpdate = st.canSelfUpdate !== false;
    const busy = state.selfUpdatePending || isSelfUpdateActive(st);
    const pct = Math.max(0, Math.min(100, Math.round(Number(st.progress) || 0)));
    const stageBtnLabel = busy
      ? (st.state === 'restarting'
          ? '♻️ 正在重启...'
          : (st.state === 'applying'
              ? `📦 安装中 ${pct}%`
              : (st.state === 'verifying'
                  ? `🔍 校验中 ${pct}%`
                  : `⏳ 下载中 ${pct}%`)))
      : `⚡ 一键更新到 v${latestVer}`;
    let statusLine = `当前版本 v${curVer}（已是最新正式版）`;
    if (busy && st.message) statusLine = escWorkshopHtml(st.message);
    else if (st.state === 'done' && st.updatedFiles > 0 && st.message) statusLine = escWorkshopHtml(st.message);
    else if (st.state === 'error' && (st.lastError || st.message)) statusLine = `⚠️ ${escWorkshopHtml(st.lastError || st.message)}`;
    else if (hasUpdate) statusLine = `🚀 发现新版本 v${latestVer}（当前 v${curVer}），支持一键原地升级并完整保留你的壁纸、配置与已装皮肤`;
    else if (!canSelfUpdate) statusLine = `当前版本 v${curVer} · 检测到 Git 开发源码仓库，自动覆盖已保护性关闭`;

    return wrapCollapsibleCard(
      'auto-update',
      `<span>🚀 9. 自动更新与版本推送</span>
       <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
         <button type="button" class="gn-pill" data-ws-act="check-update" ${busy ? 'disabled' : ''}>🔍 立即检查</button>
         ${hasUpdate && canSelfUpdate ? `<button type="button" class="gn-pill is-primary" data-ws-act="self-update" ${busy ? 'disabled' : ''}>${stageBtnLabel}</button>` : ''}
         <button type="button" class="gn-pill" data-ws-ext="${escWorkshopHtml(gh.releaseUrl || gh.releasesUrl || 'https://github.com/AEmbers/gemineko-hive/releases')}">📋 发行日志 ↗</button>
       </div>`,
      `
        <div class="gn-ws-sub">${statusLine}</div>
        ${busy ? `<div class="gn-egg-progress-track" style="margin:6px 0;"><div class="gn-egg-progress-fill" style="transform:scaleX(${(Math.max(8, pct) / 100).toFixed(4)})"></div></div>` : ''}
        <div class="gn-ws-switches" style="margin-top:6px;">
          ${renderSwitchRow('启动与定时检查新版本（每 6 小时）', 'data-ws-updater-bool="autoCheck"', updCfg.autoCheck !== false)}
          ${renderSwitchRow('发现新版时自动后台静默更新并热生效', 'data-ws-updater-bool="autoInstall"', updCfg.autoInstall === true)}
        </div>
        ${st.asarUpdateHint ? `<div class="gn-ws-sub" style="margin-top:4px;color:var(--gn-hive-gold);">${escWorkshopHtml(st.asarUpdateHint)}</div>` : ''}
      `,
    );
  }

  function renderVoiceSettingsCardHtml(c) {
    const v = c.voice || {};
    const vst = state.voiceStatus;
    let packBadge = '检测语音包状态中…';
    if (vst) {
      if (vst.installed || vst.state === 'ready') packBadge = '✅ 5 角色完整中文语音包已就绪';
      else if (vst.state === 'downloading') packBadge = `⬇️ 后台下载 4 角色语音包中（${vst.progress || 0}% · 暂用 Neon 原音兜底）`;
      else if (vst.state === 'error') packBadge = `⚠️ 下载失败（${escWorkshopHtml(vst.error || '网络异常')} · 当前 Neon 音色兜底中）`;
      else packBadge = '⏳ 尚未下载 4 角色拓展语音包（Neon 音色兜底中）';
    }
    const volPct = Math.round((Number.isFinite(Number(v.volume)) ? Number(v.volume) : 0.85) * 100);
    return wrapCollapsibleCard(
      'voice-settings',
      `<span>🎙️ 8. 5 角色语音与防打扰提醒</span>
       <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
         <button type="button" class="gn-pill" data-ws-act="open-voice-widgets" title="在「🧩 控件商店」中切换语音包模式或导入社区语音控件">🧩 前往控件商店 ↗</button>
         <button type="button" class="gn-pill" data-ws-act="download-voice-pack">${vst?.installed ? '↻ 校验/重下语音包' : '⬇ 下载 4 角色语音包'}</button>
       </div>`,
      `
        <div class="gn-ws-sub">${packBadge}</div>
        <div class="gn-ws-switches">
          ${renderSwitchRow('语音总开关（含彩蛋）', 'data-ws-voice-bool="enabled"', v.enabled !== false && c.easterEggs?.soundEnabled !== false)}
          ${renderSwitchRow('12 彩蛋语音', 'data-ws-voice-bool="easterEggs"', v.easterEggs !== false)}
          ${renderSwitchRow('情境事件播报', 'data-ws-voice-bool="events"', v.events !== false)}
          ${renderSwitchRow('时间节日问候', 'data-ws-voice-bool="timeAndAchievements"', v.timeAndAchievements !== false)}
          ${renderSwitchRow('Swarm 成员搭话', 'data-ws-voice-bool="swarm"', v.swarm !== false)}
          ${renderSwitchRow('开机角色问候', 'data-ws-voice-bool="startup"', v.startup !== false)}
        </div>
        <div class="gn-ws-row">
          <label class="gn-range-label" style="flex:1;">
            <span>总音量 <strong data-ws-voice-vol-val="1">${volPct}%</strong>（深夜自动降音）</span>
            <input type="range" min="0" max="100" step="5" value="${volPct}" data-ws-voice-vol="1" />
          </label>
        </div>
        <div class="gn-ws-row">
          <span>🎂 生日彩蛋日期 (MM-DD)</span>
          <input type="text" maxlength="5" placeholder="例如 08-18" value="${escWorkshopHtml(v.birthday || '')}" data-ws-voice-birthday="1" style="max-width:110px;" />
          <span class="gn-ws-sub">全局被动语音频次 ≤ 90s/条，英文界面自动切英文字幕</span>
        </div>
        <div class="gn-ws-row" style="flex-wrap:wrap;gap:5px;margin-top:4px;">
          <span class="gn-ws-sub" style="width:100%;">💬 5 角色私房话与合唱试听（已全部开放，无需门槛直接试听）</span>
          <button type="button" class="gn-pill" data-ws-play-secret="secret-line-1">▶ 私房话 ①</button>
          <button type="button" class="gn-pill" data-ws-play-secret="secret-line-2">▶ 私房话 ②</button>
          <button type="button" class="gn-pill" data-ws-play-secret="secret-line-3">▶ 私房话 ③</button>
          <button type="button" class="gn-pill" data-ws-play-secret="secret-line-4">▶ 私房话 ④</button>
          <button type="button" class="gn-pill is-primary" data-ws-act="play-chorus">🎵 5 角色大合唱</button>
        </div>
      `,
    );
  }

  function renderStartupCardHtml(c) {
    const st = c.startup || {};
    const legacyAsar = state.startupAsar;
    const hostAsar = state.hostAsar;
    const modeHint = hostAsar?.nativeConnected || hostAsar?.patched
      ? '✨ 当前已接入上方「原生 0ms 沉浸引导」：支持 0ms 防白屏 + 冷启免点击自动播音 + 重启稳定触发'
      : '💡 推荐启用上方「5. 原生 0ms 沉浸引导」以解锁冷启免点击自动播音与零白屏体验';

    const curStyle = ['starlight-sketch', 'custom-video'].includes(st.style) ? st.style : 'starlight-sketch';
    const customVidName = st.customVideoPath ? String(st.customVideoPath).split(/[\\/]/).pop() : '';
    return wrapCollapsibleCard(
      'startup',
      `<span>🌌 6. 启动动画（巨型哈基米星座觉醒 + 自定义 MP4）</span>
       <button type="button" class="gn-pill is-primary" data-ws-act="replay-startup">✨ 立即重播预览</button>`,
      `
        <div class="gn-ws-row" style="margin:6px 0 8px;flex-wrap:wrap;gap:6px;">
          <button type="button" class="gn-pill ${curStyle === 'starlight-sketch' ? 'is-active' : ''}" data-ws-act="preview-startup-style" data-style="starlight-sketch">🌌 巨型哈基米星座觉醒</button>
          <button type="button" class="gn-pill ${curStyle === 'custom-video' ? 'is-active' : ''}" data-ws-act="preview-startup-style" data-style="custom-video">🎬 自定义开机视频</button>
        </div>
        <div class="gn-ws-row" style="margin-bottom:8px;flex-wrap:wrap;gap:6px;align-items:center;">
          <button type="button" class="gn-pill" data-ws-act="pick-startup-video">📁 选择本地 MP4/WebM 视频</button>
          ${customVidName ? `<span class="gn-ws-sub" style="margin:0;">已选：${escWorkshopHtml(customVidName)}</span><button type="button" class="gn-pill" data-ws-act="clear-startup-video">✕ 清除</button>` : '<span class="gn-ws-sub" style="margin:0;">支持任意本机有声 MP4/WebM（播完丝滑淡出）</span>'}
        </div>
        <div class="gn-ws-row" style="margin-bottom:8px;flex-wrap:wrap;gap:6px;">
          <button type="button" class="gn-pill" data-ws-act="reload-host" title="无需重启 Antigravity，直接原地热重载主窗口动画与皮肤脚本">♻️ 热重载主窗口</button>
          <button type="button" class="gn-pill" data-ws-act="open-startup-preview" title="在独立浏览器页打开实时读盘启动动画预览台">🎬 打开独立预览页</button>
        </div>
        <div class="gn-ws-switches">
          ${renderSwitchRow('冷启自动播放启动动画', 'data-ws-startup="enabled"', st.enabled !== false)}
          ${renderSwitchRow('启动音效与机械提示音', 'data-ws-startup="soundEnabled"', st.soundEnabled !== false)}
          ${renderSwitchRow('角色专属开机问候语音', 'data-ws-startup="voiceEnabled"', st.voiceEnabled !== false)}
        </div>
        <div class="gn-ws-sub" style="margin-top:6px;">${escWorkshopHtml(modeHint)}</div>
        ${legacyAsar?.found && legacyAsar.patched ? `
          <div class="gn-ws-row" style="margin-top:6px;flex-wrap:wrap;gap:6px;">
            <button type="button" class="gn-pill" data-ws-act="restore-startup-asar">↺ 移除旧版 preload 0ms 补丁（推荐改用上方 5 号卡原生引导）</button>
          </div>
        ` : ''}
      `,
    );
  }

  function renderHostAsarCardHtml() {
    const asar = state.hostAsar;
    let badgeText = '检测中…';
    if (asar) {
      if (!asar.found) {
        badgeText = '仅 CDP 模式（未检测到本地 app.asar）';
      } else if (asar.nativeConnected) {
        badgeText = `⚡ 原生 0ms 已直连（v${escWorkshopHtml(asar.version || '0.8.4')} · 免 19222 端口 + 自动播音）`;
      } else if (asar.patched) {
        badgeText = `✅ 已写入引导钩子 v${escWorkshopHtml(asar.version || '0.8.4')}（重启 Antigravity 生效）`;
      } else {
        badgeText = '⚪ 当前走 19222 CDP 兜底通道（可一键开启原生 0ms 引导）';
      }
    }
    const coexistHint = asar?.found
      ? `共存检测：汉化 ${asar.hasLocalization ? '✅' : '—'} · 表情包 ${asar.hasMemeRenderer ? '✅' : '—'} · 原版备份 ${asar.bakExists ? '✅' : '自动创建'}（含 0ms 防白屏、冷启免手势播音与免 19222 直连；热改色/词典/皮肤零重启）`
      : '未找到本地客户端安装包，插件保持纯 CDP 兼容运行';
    const cmdText = state.hostAsarCmdHint || (asar?.patched ? asar?.cliRestoreCmd : asar?.cliApplyCmd) || '';

    return wrapCollapsibleCard(
      'host-asar',
      '⚡ 5. 原生 0ms 沉浸引导（免 19222 端口）',
      `
        <div class="gn-ws-sub">当前连接模式：<strong>${badgeText}</strong></div>
        <div class="gn-ws-sub" style="margin-top:4px;">${escWorkshopHtml(coexistHint)}</div>
        ${asar?.found ? `
          <div class="gn-ws-row" style="margin-top:6px;flex-wrap:wrap;gap:6px;">
            <button type="button" class="gn-pill is-primary" data-ws-act="apply-host-asar">⚡ ${asar.patched ? '更新原生引导钩子' : '启用原生 0ms 引导'}</button>
            ${asar.patched ? '<button type="button" class="gn-pill" data-ws-act="restore-host-asar">↺ 无损移除引导钩子</button>' : ''}
            ${cmdText ? '<button type="button" class="gn-pill" data-ws-act="copy-host-asar-cmd">📋 复制终端一键命令</button>' : ''}
          </div>
        ` : ''}
        ${state.hostAsarCmdHint ? `<div class="gn-ws-sub" style="margin-top:4px;word-break:break-all;">关闭 Antigravity 后在终端执行：<code>${escWorkshopHtml(state.hostAsarCmdHint)}</code></div>` : ''}
      `,
    );
  }

  function renderEggDexCardHtml(c) {
    const catalog = Array.isArray(state.eggCatalog) ? state.eggCatalog : [];
    const unlockedSet = new Set(Array.isArray(c.easterEggs?.unlocked) ? c.easterEggs.unlocked : []);
    const publicCatalog = catalog.filter((e) => !e.secret);
    const total = publicCatalog.length || 12;
    const found = publicCatalog.filter((e) => unlockedSet.has(e.id)).length;
    const pct = Math.min(100, Math.round((found / Math.max(1, total)) * 100));
    const allDone = found >= total && total > 0;

    const visibleEggs = catalog.filter((egg) => !egg.secret || unlockedSet.has(egg.id));
    const cardsHtml = visibleEggs.map((egg) => {
      const done = unlockedSet.has(egg.id);
      const isSecret = Boolean(egg.secret);
      const replayLabel = '▶ 重温';
      const hintLine = done
        ? (isSecret ? (egg.meme || '隐藏彩蛋') : `${egg.gesture}（${egg.meme}）`)
        : egg.hint;
      return `
        <div class="gn-egg-card ${done ? 'is-unlocked' : ''}">
          <div class="gn-egg-card-top">
            <span>${done ? (isSecret ? '💎' : '✨') : '🔒'} ${escWorkshopHtml(done ? egg.title : '？？？待发掘')}</span>
            ${done ? `<button type="button" class="gn-pill" data-ws-replay-egg="${escWorkshopHtml(egg.id)}" data-ws-replay-scope="${escWorkshopHtml(egg.scope)}">${replayLabel}</button>` : ''}
          </div>
          <div class="gn-egg-card-widget">${escWorkshopHtml(egg.widget)} · ${egg.scope === 'sidecar' ? '侧边栏' : '主窗口'}</div>
          <div class="gn-egg-card-hint">${escWorkshopHtml(hintLine)}</div>
        </div>
      `;
    }).join('');

    return wrapCollapsibleCard(
      'egg-dex',
      `<span>🥚 7. 哈基米彩蛋图鉴（已发现 ${found} / ${total}）</span>
       <div style="display:flex;gap:6px;align-items:center;">
         ${allDone ? `<button type="button" class="gn-pill is-primary" data-ws-act="supreme-parade">👑 召唤至尊圆头耄耋阅兵</button>` : '<span class="gn-ws-sub">集齐 12 枚解锁终极隐藏彩蛋</span>'}
         <button type="button" class="gn-pill" data-ws-act="reset-eggs" title="清空收集记录" style="${state.confirmKey === 'reset-eggs' ? 'border-color:#F87171;color:#FCA5A5;background:rgba(239,68,68,0.18);' : ''}" ${state.actionPending ? 'disabled' : ''}>${state.confirmKey === 'reset-eggs' ? '⚠️ 确认重置？' : '↺ 重置图鉴'}</button>
       </div>`,
      `
        <div class="gn-egg-progress-track"><div class="gn-egg-progress-fill" style="transform:scaleX(${(Math.max(0, Math.min(100, pct)) / 100).toFixed(4)})"></div></div>
        <div class="gn-egg-grid">${cardsHtml || '<div class="gn-ws-sub">图鉴目录加载中…</div>'}</div>
      `,
    );
  }

  function readTelemetryLocalCache() {
    try {
      const raw = localStorage.getItem(TELEMETRY_CACHE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : null;
    } catch {
      return null;
    }
  }

  function writeTelemetryLocalCache(overview, daily, archive) {
    try {
      localStorage.setItem(TELEMETRY_CACHE_KEY, JSON.stringify({ overview, daily, archive: archive || null, cachedAt: Date.now() }));
    } catch {}
  }

  function buildArchiveQueryUrl(force = false) {
    const params = new URLSearchParams();
    params.set('granularity', state.telemetryGranularity || 'day');
    params.set('offset', String(Math.max(0, Number(state.telemetryOffset) || 0)));
    params.set('year', String(Number(state.telemetryYear) || new Date().getFullYear()));
    if (state.telemetryModelFilter) {
      params.set('model', state.telemetryModelFilter);
    }
    if (force) params.set('refresh', '1');
    return `/api/telemetry/archive?${params.toString()}`;
  }

  async function loadTelemetryArchive(force = false) {
    try {
      const arcRes = await deps.hostApi(buildArchiveQueryUrl(force));
      if (arcRes && arcRes.ok) {
        state.telemetryArchive = arcRes;
        writeTelemetryLocalCache(state.telemetryData, state.telemetryDaily, arcRes);
      }
    } catch {}
    if (state.open && state.tab === 'telemetry') render();
  }

  async function loadTelemetry(force = false) {
    if (state.telemetryLoading) return;
    if (!force && state.telemetryData && (Date.now() - state.telemetryUpdatedAt) < 4000) return;
    state.telemetryLoading = true;
    state.telemetryError = '';
    if (state.open && state.tab === 'telemetry') render();
    try {
      const [ovRes, dailyRes, arcRes] = await Promise.all([
        deps.hostApi('/api/telemetry/overview'),
        deps.hostApi('/api/telemetry/daily?days=30').catch(() => null),
        deps.hostApi(buildArchiveQueryUrl(force)).catch(() => null),
      ]);
      if (ovRes && (ovRes.ok || ovRes.current || ovRes.today || ovRes.quota)) {
        state.telemetryData = ovRes;
        if (dailyRes) state.telemetryDaily = dailyRes;
        if (arcRes && arcRes.ok) state.telemetryArchive = arcRes;
        state.telemetryOffline = false;
        state.telemetryUpdatedAt = Date.now();
        writeTelemetryLocalCache(ovRes, dailyRes || state.telemetryDaily, arcRes || state.telemetryArchive);
      } else {
        throw new Error(ovRes?.error || '遥测接口暂未就绪');
      }
    } catch (err) {
      const cached = readTelemetryLocalCache();
      if (cached?.overview) {
        state.telemetryData = cached.overview;
        state.telemetryDaily = cached.daily || state.telemetryDaily;
        state.telemetryArchive = cached.archive || state.telemetryArchive;
        state.telemetryOffline = true;
        state.telemetryError = String(err?.message || 'Sidecar 离线，展示本地缓存快照');
      } else {
        state.telemetryOffline = true;
        state.telemetryError = String(err?.message || '无法读取遥测数据');
      }
    } finally {
      state.telemetryLoading = false;
      if (state.open && state.tab === 'telemetry') render();
    }
  }

  function stopTelemetryPolling() {
    if (telemetryPollTimer) {
      clearInterval(telemetryPollTimer);
      telemetryPollTimer = null;
    }
  }

  function syncTelemetryPolling() {
    const shouldPoll = Boolean(state.open && state.tab === 'telemetry' && (typeof document === 'undefined' || !document.hidden));
    if (!shouldPoll) {
      stopTelemetryPolling();
      return;
    }
    if (!telemetrySyncBound && typeof document !== 'undefined') {
      telemetrySyncBound = true;
      document.addEventListener('visibilitychange', () => {
        syncTelemetryPolling();
        if (!document.hidden && state.open && state.tab === 'telemetry') {
          void loadTelemetry(false);
        }
      });
    }
    if (!telemetryPollTimer) {
      telemetryPollTimer = setInterval(() => {
        if (state.open && state.tab === 'telemetry' && (typeof document === 'undefined' || !document.hidden)) {
          void loadTelemetry(false);
        }
      }, 15000);
    }
  }

  async function triggerTelemetryQuotaSync() {
    showWorkshopToast('正在向主窗口请求捕获官方配额快照（Models & Usage）...');
    try {
      await deps.hostApi('/api/theme/event', {
        method: 'POST',
        body: JSON.stringify({ type: 'telemetry-sync-quota', source: 'sidecar', role: 'neon' }),
      });
      setTimeout(() => void loadTelemetry(true), 1200);
    } catch {
      showWorkshopToast('发送同步信号失败：请检查 Sidecar 连接', true);
    }
  }

  function triggerBlobDownload(url, filename) {
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  async function generateTelemetryCard(mode = 'download') {
    if (state.telemetryCardGenerating) return;
    state.telemetryCardGenerating = true;
    render();
    try {
      const norm = normalizeTelemetryOverview(state.telemetryData, state.telemetryDaily);
      const logoSrc = typeof GEMINEKO_ASSETS === 'object' && GEMINEKO_ASSETS?.logo ? GEMINEKO_ASSETS.logo : '';
      const { blob, dataUrl } = await renderTelemetryCardCanvas(norm, logoSrc);
      telemetryCardBlob = blob;
      state.telemetryCardUrl = dataUrl;
      const filename = `gemineko-telemetry-${new Date().toISOString().slice(0, 10)}.png`;
      if (mode === 'download') {
        if (blob) {
          const objUrl = URL.createObjectURL(blob);
          triggerBlobDownload(objUrl, filename);
          setTimeout(() => URL.revokeObjectURL(objUrl), 2000);
        } else {
          triggerBlobDownload(dataUrl, filename);
        }
        showWorkshopToast(`📸 已生成并下载算力战报 PNG：${filename}`);
      } else if (mode === 'copy') {
        await copyTelemetryCardImage();
      }
    } catch (err) {
      showWorkshopToast(`生成战报图片失败：${err?.message || err}`, true);
    } finally {
      state.telemetryCardGenerating = false;
      if (state.open && state.tab === 'telemetry') render();
    }
  }

  async function copyTelemetryCardImage() {
    if (!telemetryCardBlob && !state.telemetryCardUrl) {
      await generateTelemetryCard('copy');
      return;
    }
    try {
      if (telemetryCardBlob && typeof ClipboardItem === 'function' && navigator.clipboard?.write) {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': telemetryCardBlob })]);
        showWorkshopToast('📋 算力战报 PNG 已复制到剪贴板，可直接粘贴晒图！');
        return;
      }
    } catch {}
    showWorkshopToast('当前浏览器环境不支持直接写入图片剪贴板，请点击「下载 PNG」保存', true);
  }

  function renderTelemetryTabHtml(c) {
    if (state.telemetryLoading && !state.telemetryData) {
      return `
        <div class="gn-tm-shell">
          <div class="gn-tm-head gn-ws-card">
            <div>
              <div class="gn-tm-title">📊 星穹观测台 · 算力档案馆</div>
              <div class="gn-ws-sub">正在扫描本地对话星轨与配额快照...</div>
            </div>
          </div>
          <div class="gn-tm-bento">
            <div class="gn-ws-card gn-tm-skeleton"></div>
            <div class="gn-ws-card gn-tm-skeleton"></div>
            <div class="gn-ws-card gn-tm-skeleton"></div>
          </div>
        </div>
      `;
    }

    const norm = normalizeTelemetryOverview(state.telemetryData, state.telemetryDaily, state.telemetryArchive);
    const q = norm.quota;
    const cur = norm.current;
    const td = norm.today;
    const kpis = norm.summaryKpis;
    const arc = norm.archive;
    const curRole = TELEMETRY_ROLE_META[cur.role] || TELEMETRY_ROLE_META.neon;
    const comment = pickCatgirlCommentary(norm);
    const trendBuckets = Array.isArray(arc.buckets) && arc.buckets.length ? arc.buckets : norm.daily30d;
    const trendTotalTok = Number(arc.summary?.totalTokens ?? trendBuckets.reduce((s, d) => s + d.totalTokens, 0));
    const trendTotalCache = Number(arc.summary?.cacheReadTokens ?? trendBuckets.reduce((s, d) => s + d.cacheReadTokens, 0));
    const trendTotalUsd = Number(arc.summary?.estimatedUsd ?? trendBuckets.reduce((s, d) => s + (d.estimatedUsd || 0), 0));
    const trendActiveCount = Number(arc.summary?.activeBuckets ?? trendBuckets.filter((d) => d.turns > 0 || d.totalTokens > 0).length);
    const granLabel = arc.granularity === 'week' ? '周' : (arc.granularity === 'month' ? '月' : '天');
    const yearHm = arc.yearHeatmap;
    const activeFilterKey = state.telemetryModelFilter || '';
    const activeFilterModel = activeFilterKey
      ? norm.modelBreakdown.find((m) => m.filterKey === activeFilterKey)
      : null;

    const statusBadge = state.telemetryOffline
      ? '<span class="gn-tm-pill is-warn">⚠️ 离线缓存快照</span>'
      : (norm.highPressure
        ? '<span class="gn-tm-pill is-alert">⚡ 高压脉冲预警</span>'
        : '<span class="gn-tm-pill is-ok">✦ 本地只读实时态</span>');

    const unsyncedBanner = !q.synced
      ? `<div class="gn-tm-banner is-unsynced">
          <div>
            <strong>🛰️ 官方配额待同步</strong>：本地上下文、星海与 5 哈基米排行已就绪；为避免误导，未捕获官方快照前绝不假报 0%。
          </div>
          <button type="button" class="gn-pill is-primary" data-ws-act="tm-sync-quota">📡 同步官方配额</button>
        </div>`
      : '';

    const offlineBanner = state.telemetryOffline
      ? `<div class="gn-tm-banner is-offline">
          <span>⚠️ 无法连接遥测聚合接口（${escWorkshopHtml(state.telemetryError || '离线')}），当前显示最近一次本地缓存快照。</span>
          <button type="button" class="gn-pill" data-ws-act="tm-refresh">↻ 重试连接</button>
        </div>`
      : '';

    const poolRows = [
      { label: '5h 滚动池', pct: q.fiveHourPct, resetMs: q.fiveHourResetInMs, etaMs: q.fiveHourEtaMs },
      { label: 'Weekly 周池', pct: q.weeklyPct, resetMs: q.weeklyResetInMs, etaMs: q.etaMs ?? q.weeklyEtaMs },
    ];

    const quotaCardsHtml = poolRows.map((row) => {
      const pctTxt = formatPctOrPending(row.pct, q.synced);
      const fillW = q.synced && row.pct !== null ? row.pct : 0;
      const isLow = q.synced && row.pct !== null && row.pct <= 20;
      return `
        <div class="gn-tm-quota-row ${!q.synced ? 'is-pending' : (isLow ? 'is-low' : '')}">
          <div class="gn-tm-quota-top">
            <span>${row.label}</span>
            <strong>${pctTxt}</strong>
          </div>
          <div class="gn-tm-bar-track"><div class="gn-tm-bar-fill ${isLow ? 'is-low' : ''}" style="transform:scaleX(${(Math.max(0, Math.min(100, Number(fillW) || 0)) / 100).toFixed(4)})"></div></div>
          <div class="gn-tm-quota-meta">
            <span>重置: ${formatDurationShort(row.resetMs)}</span>
            <span>ETA: ${q.synced ? formatDurationShort(row.etaMs) : '待同步'}</span>
          </div>
        </div>
      `;
    }).join('');

    const rolesHtml = norm.roles.map((r) => `
      <div class="gn-tm-role-row ${r.isMvp ? 'is-mvp' : ''}">
        <div class="gn-tm-role-head">
          <span class="gn-tm-role-name">
            <span class="gn-tm-role-dot" style="background:${r.color};"></span>
            <span>${r.icon} ${escWorkshopHtml(r.title)}</span>
            ${r.isMvp ? '<span class="gn-tm-mvp-tag">👑 MVP</span>' : ''}
          </span>
          <span class="gn-tm-mono">${r.turns} 轮 · ${formatCompactTokens(r.tokens)} (${r.sharePct}%)</span>
        </div>
        <div class="gn-tm-bar-track"><div class="gn-tm-bar-fill" style="transform:scaleX(${(Math.max(0, Math.min(100, Number(r.sharePct) || 0)) / 100).toFixed(4)});background:${r.color};"></div></div>
        ${r.favoriteTool ? `<div class="gn-tm-role-sub">偏好工具：<code>${escWorkshopHtml(r.favoriteTool)}</code></div>` : ''}
      </div>
    `).join('');

    const sessionsHtml = norm.topSessions.length
      ? norm.topSessions.map((s, idx) => {
          const rm = TELEMETRY_ROLE_META[s.role] || TELEMETRY_ROLE_META.neon;
          const warnCls = s.contextPct >= 85 ? 'is-low' : '';
          return `
            <div class="gn-tm-sess-row">
              <div class="gn-tm-sess-top">
                <span class="gn-tm-sess-title">#${idx + 1} ${rm.icon} ${escWorkshopHtml(s.title.slice(0, 32))}</span>
                <span class="gn-tm-mono ${s.contextPct >= 85 ? 'is-alert-text' : ''}">${s.contextPct}% · ${formatCompactTokens(s.contextTokens)}/${formatCompactTokens(s.contextLimit)}</span>
              </div>
              <div class="gn-tm-bar-track"><div class="gn-tm-bar-fill ${warnCls}" style="transform:scaleX(${(Math.max(0, Math.min(100, Number(s.contextPct) || 0)) / 100).toFixed(4)});${s.contextPct < 85 ? `background:${rm.color};` : ''}"></div></div>
              <div class="gn-tm-sess-sub">${escWorkshopHtml(s.model)} · ${s.turns} 轮 · 压缩 ${s.checkpointStep} 次</div>
            </div>
          `;
        }).join('')
      : '<div class="gn-tm-empty">暂无历史对话上下文记录</div>';

    const kpiCardsHtml = `
      <div class="gn-tm-kpi-grid" data-ws-tm-kpis="1">
        <div class="gn-tm-kpi-card">
          <span class="gn-tm-kpi-lbl">今日消耗</span>
          <strong class="gn-tm-kpi-val">${formatCompactTokens(kpis.todayTokens)}</strong>
          <span class="gn-tm-kpi-sub">${formatUsd(kpis.todayUsd)} · ${td.turns} 轮</span>
        </div>
        <div class="gn-tm-kpi-card">
          <span class="gn-tm-kpi-lbl">本周消耗</span>
          <strong class="gn-tm-kpi-val">${formatCompactTokens(kpis.weekTokens)}</strong>
          <span class="gn-tm-kpi-sub">${formatUsd(kpis.weekUsd)} · 近 7 天</span>
        </div>
        <div class="gn-tm-kpi-card">
          <span class="gn-tm-kpi-lbl">本月消耗</span>
          <strong class="gn-tm-kpi-val">${formatCompactTokens(kpis.monthTokens)}</strong>
          <span class="gn-tm-kpi-sub">${formatUsd(kpis.monthUsd)} · 本自然月</span>
        </div>
        <div class="gn-tm-kpi-card">
          <span class="gn-tm-kpi-lbl">累计总 Token</span>
          <strong class="gn-tm-kpi-val">${formatCompactTokens(kpis.totalTokens)}</strong>
          <span class="gn-tm-kpi-sub">缓存写 ${formatCompactTokens(kpis.totalCacheWriteTokens)}</span>
        </div>
        <div class="gn-tm-kpi-card">
          <span class="gn-tm-kpi-lbl">累计等效 USD</span>
          <strong class="gn-tm-kpi-val is-usd">${formatUsd(kpis.totalUsd)}</strong>
          <span class="gn-tm-kpi-sub">均价 ${formatUsd(kpis.weightedUsdPerMillion)}/1M</span>
        </div>
        <div class="gn-tm-kpi-card">
          <span class="gn-tm-kpi-lbl">预测周额度价值</span>
          <strong class="gn-tm-kpi-val is-quota">${kpis.predictedWeeklyQuotaUsd !== null ? formatUsd(kpis.predictedWeeklyQuotaUsd) : (q.synced ? '样本不足' : '待同步')}</strong>
          <span class="gn-tm-kpi-sub">${q.synced && q.weeklyPct !== null ? `周池余 ${q.weeklyPct}%` : '同步官方配额后估算'}</span>
        </div>
      </div>
    `;

    const modelRowsHtml = norm.modelBreakdown.length
      ? norm.modelBreakdown.map((m) => {
          const isSel = activeFilterKey && activeFilterKey === m.filterKey;
          const rm = TELEMETRY_ROLE_META[m.role] || TELEMETRY_ROLE_META.neon;
          return `
            <tr class="gn-tm-model-row${isSel ? ' is-selected' : ''}" data-ws-act="tm-model-filter" data-model-key="${escWorkshopHtml(m.filterKey)}" tabindex="0" title="点击按「${escWorkshopHtml(m.displayName)} (${formatThinkingBadge(m.thinkingLevel)})」筛选上方图表">
              <td>
                <div class="gn-tm-model-cell">
                  <span class="gn-tm-role-dot" style="background:${rm.color};"></span>
                  <span class="gn-tm-model-name">${escWorkshopHtml(m.displayName)}</span>
                  <span class="gn-tm-thinking-badge">${escWorkshopHtml(formatThinkingBadge(m.thinkingLevel))}</span>
                </div>
              </td>
              <td class="gn-tm-num">${formatCompactTokens(m.totalTokens)}</td>
              <td class="gn-tm-num">${formatCompactTokens(m.uncachedInput)}</td>
              <td class="gn-tm-num">${formatCompactTokens(m.cacheRead)}</td>
              <td class="gn-tm-num">${formatCompactTokens(m.cacheWrite)}</td>
              <td class="gn-tm-num">${formatCompactTokens(m.output)}</td>
              <td>
                <div class="gn-tm-rate-cell">
                  <div class="gn-tm-rate-track"><div class="gn-tm-rate-fill" style="transform:scaleX(${(Math.max(0, Math.min(100, m.cacheHitPct)) / 100).toFixed(4)})"></div></div>
                  <span class="gn-tm-num">${m.cacheHitPct}%</span>
                </div>
              </td>
              <td class="gn-tm-num is-usd">${formatUsd(m.estimatedUsd)}</td>
              <td class="gn-tm-num">${m.turns}</td>
            </tr>
          `;
        }).join('')
      : '<tr><td colspan="9" class="gn-tm-empty">暂无模型与思考档位消耗明细</td></tr>';

    const yearOptsHtml = (arc.availableYears || [new Date().getFullYear()]).map((yr) => (
      `<option value="${yr}" ${Number(yr) === Number(state.telemetryYear || arc.year) ? 'selected' : ''}>${yr} 年</option>`
    )).join('');

    return `
      <div class="gn-tm-shell">
        <div class="gn-ws-card gn-tm-head">
          <div class="gn-tm-head-info">
            <div class="gn-tm-title">📊 星穹观测台 · 算力档案馆 ${statusBadge}</div>
            <div class="gn-ws-sub">纯本地只读扫描 transcript.jsonl + 持久化配额快照 · 当前激活控件：<code>${escWorkshopHtml(TELEMETRY_DECK_LEGACY_PACK_ALIAS[String(c.widgetSlots?.['telemetry-deck'] || '').trim().toLowerCase()] || c.widgetSlots?.['telemetry-deck'] || 'official-td-holo-cone')}</code></div>
          </div>
          <div class="gn-tm-head-actions">
            <button type="button" class="gn-pill" data-ws-act="tm-open-slot" title="在控件商店切换主窗口观测台全息形态">🧩 切换控件形态</button>
            <button type="button" class="gn-pill" data-ws-act="tm-refresh" ${state.telemetryLoading ? 'disabled' : ''}>${state.telemetryLoading ? '⏳ 刷新中...' : '🔄 手动刷新'}</button>
            <button type="button" class="gn-pill is-primary" data-ws-act="tm-gen-card" ${state.telemetryCardGenerating ? 'disabled' : ''}>${state.telemetryCardGenerating ? '⏳ 绘制中...' : '📸 下载战报 PNG'}</button>
          </div>
        </div>

        ${unsyncedBanner}
        ${offlineBanner}
        ${kpiCardsHtml}

        <div class="gn-tm-bento">
          <section class="gn-ws-card gn-tm-card ${q.low ? 'is-pulse-warn' : ''}">
            <div class="gn-tm-card-head">
              <span>🛰️ 双轨配额 & 耗尽 ETA</span>
              <span class="gn-tm-tag">${escWorkshopHtml(q.planTier.toUpperCase())} · ${escWorkshopHtml(q.activeGroup)}</span>
            </div>
            ${quotaCardsHtml}
            <div class="gn-tm-kv-row">
              <span>AI Credits</span>
              <strong>${q.aiCredits !== null ? escWorkshopHtml(String(q.aiCredits)) : '—'}</strong>
            </div>
          </section>

          <section class="gn-ws-card gn-tm-card ${cur.contextPct >= 85 ? 'is-pulse-warn' : ''}">
            <div class="gn-tm-card-head">
              <span>🌌 上下文奇点 & 缓存折射率</span>
              <span class="gn-tm-tag">${curRole.icon} ${escWorkshopHtml(cur.model)}</span>
            </div>
            <div class="gn-tm-big-row">
              <strong class="gn-tm-big-val ${cur.contextPct >= 85 ? 'is-alert-text' : ''}">${cur.contextPct}%</strong>
              <span class="gn-tm-mono">${formatCompactTokens(cur.contextTokens)} / ${formatCompactTokens(cur.contextLimit)}</span>
            </div>
            <div class="gn-tm-bar-track"><div class="gn-tm-bar-fill ${cur.contextPct >= 85 ? 'is-low' : ''}" style="transform:scaleX(${(Math.max(0, Math.min(100, Number(cur.contextPct) || 0)) / 100).toFixed(4)})"></div></div>
            <div class="gn-tm-metrics-grid">
              <div class="gn-tm-mini-stat"><span>自动压缩</span><strong>${cur.checkpointStep} 次</strong></div>
              <div class="gn-tm-mini-stat"><span>本轮新增</span><strong>${formatCompactTokens(cur.lastTurnTokens)}</strong></div>
              <div class="gn-tm-mini-stat"><span>缓存命中率</span><strong>${cur.cacheHitPct}%</strong></div>
              <div class="gn-tm-mini-stat"><span>估算省流</span><strong>${cur.savedPct}%</strong></div>
            </div>
          </section>

          <section class="gn-ws-card gn-tm-card">
            <div class="gn-tm-card-head">
              <span>⚡ 今日算力脉冲 & 猫娘点评</span>
              <span class="gn-tm-tag">${td.turns} 轮 · ${td.sessionsCount} 会话</span>
            </div>
            <div class="gn-tm-big-row">
              <strong class="gn-tm-big-val">${formatCompactTokens(td.totalTokens)}</strong>
              <span class="gn-tm-mono">缓存命中 ${td.cacheHitPct}%</span>
            </div>
            <div class="gn-tm-comment-bubble">💬 ${escWorkshopHtml(comment)}</div>
            <div class="gn-tm-card-foot">
              <button type="button" class="gn-pill" data-ws-act="tm-copy-card" ${state.telemetryCardGenerating ? 'disabled' : ''}>📋 复制战报图</button>
              <button type="button" class="gn-pill" data-ws-act="tm-gen-card" ${state.telemetryCardGenerating ? 'disabled' : ''}>💾 导出 PNG</button>
            </div>
          </section>
        </div>

        ${state.telemetryCardUrl ? `
          <div class="gn-ws-card gn-tm-card-preview">
            <div class="gn-tm-card-head">
              <span>🎴 最新生成的「哈基米算力战报 PNG 卡片」</span>
              <div style="display:flex;gap:6px;">
                <button type="button" class="gn-pill" data-ws-act="tm-copy-card">📋 复制图片</button>
                <button type="button" class="gn-pill is-primary" data-ws-act="tm-gen-card">💾 重新下载</button>
              </div>
            </div>
            <img src="${state.telemetryCardUrl}" alt="哈基米算力战报预览" class="gn-tm-preview-img" />
          </div>
        ` : ''}

        <div class="gn-tm-charts-grid">
          <section class="gn-ws-card gn-tm-card">
            <div class="gn-tm-card-head">
              <span>📈 算力消耗 & 缓存折射趋势</span>
              <div class="gn-tm-subcontrols">
                <div class="gn-tm-seg" role="tablist" aria-label="趋势时间粒度">
                  <button type="button" class="gn-tm-seg-btn${arc.granularity === 'day' ? ' is-on' : ''}" data-ws-act="tm-granularity" data-granularity="day">天</button>
                  <button type="button" class="gn-tm-seg-btn${arc.granularity === 'week' ? ' is-on' : ''}" data-ws-act="tm-granularity" data-granularity="week">周</button>
                  <button type="button" class="gn-tm-seg-btn${arc.granularity === 'month' ? ' is-on' : ''}" data-ws-act="tm-granularity" data-granularity="month">月</button>
                </div>
                <div class="gn-tm-pager">
                  <button type="button" class="gn-tm-page-btn" data-ws-act="tm-page-older" ${!arc.canGoOlder ? 'disabled' : ''} title="查看更早历史周期">&lt;</button>
                  <button type="button" class="gn-tm-page-btn" data-ws-act="tm-page-newer" ${!arc.canGoNewer ? 'disabled' : ''} title="查看较近周期">&gt;</button>
                </div>
              </div>
            </div>
            <div class="gn-tm-submeta">
              <span class="gn-tm-mono">${escWorkshopHtml(arc.windowStartDate || '—')} ~ ${escWorkshopHtml(arc.windowEndDate || '—')} · 累计 ${formatCompactTokens(trendTotalTok)} · ${formatUsd(trendTotalUsd)} · 缓存 ${formatCompactTokens(trendTotalCache)} · 活跃 ${trendActiveCount} ${granLabel}</span>
              ${activeFilterKey ? `<button type="button" class="gn-tm-filter-pill" data-ws-act="tm-clear-model" title="清除模型筛选">筛选：${escWorkshopHtml(activeFilterModel ? `${activeFilterModel.displayName} (${formatThinkingBadge(activeFilterModel.thinkingLevel)})` : activeFilterKey)} ✕</button>` : ''}
            </div>
            ${buildTrend30dSvg(trendBuckets, arc.granularity)}
            <div class="gn-tm-legend">
              <span><i style="background:#38BDF8;"></i>总消耗 Token</span>
              <span><i style="background:#F472B6;"></i>缓存命中率 (%)</span>
            </div>
          </section>

          <section class="gn-ws-card gn-tm-card">
            <div class="gn-tm-card-head">
              <span>✨ ${escWorkshopHtml(String(yearHm?.year || state.telemetryYear || new Date().getFullYear()))} 年星海活跃阵</span>
              <div class="gn-tm-subcontrols">
                <select class="gn-tm-year-select" data-ws-tm-year="1" aria-label="选择年份">
                  ${yearOptsHtml}
                </select>
              </div>
            </div>
            <div class="gn-tm-submeta">
              <span class="gn-tm-mono">${yearHm ? `全年 ${formatCompactTokens(yearHm.totalTokens)} · ${formatUsd(yearHm.estimatedUsd)} · 活跃 ${yearHm.activeDays} 天 · 最长连击 ${yearHm.longestStreakDays} 天` : '悬浮星点查看当日明细'}</span>
            </div>
            ${buildHeatmap18wSvg(norm.heatDays, yearHm)}
            <div class="gn-tm-legend">
              <span>暗星</span>
              <span><i style="background:#38BDF8;"></i>微光</span>
              <span><i style="background:#818CF8;"></i>一等</span>
              <span><i style="background:#C084FC;"></i>亮星</span>
              <span><i style="background:#FBBF24;"></i>超新星</span>
            </div>
          </section>
        </div>

        <section class="gn-ws-card gn-tm-card" data-ws-tm-models="1">
          <div class="gn-tm-card-head">
            <span>🧮 按模型 & Thinking 档位统计明细</span>
            <div class="gn-tm-subcontrols">
              ${activeFilterKey ? `<button type="button" class="gn-pill" data-ws-act="tm-clear-model">显示全部模型</button>` : ''}
              <span class="gn-tm-tag">${norm.modelBreakdown.length} 项组合 · 点击行筛选图表</span>
            </div>
          </div>
          <div class="gn-tm-model-table-wrap">
            <table class="gn-tm-model-table">
              <thead>
                <tr>
                  <th>模型 / Thinking 档位</th>
                  <th>总 Token</th>
                  <th>未缓存</th>
                  <th>缓存读</th>
                  <th>缓存写</th>
                  <th>输出</th>
                  <th>缓存率</th>
                  <th>等效 USD</th>
                  <th>轮次</th>
                </tr>
              </thead>
              <tbody>${modelRowsHtml}</tbody>
            </table>
          </div>
        </section>

        <div class="gn-tm-charts-grid">
          <section class="gn-ws-card gn-tm-card">
            <div class="gn-tm-card-head">
              <span>🐱 5 哈基米出勤深度榜</span>
              <span class="gn-tm-tag">${norm.mvpRole ? `MVP: ${norm.mvpRole.title}` : '待统计'}</span>
            </div>
            <div class="gn-tm-list">${rolesHtml}</div>
          </section>

          <section class="gn-ws-card gn-tm-card">
            <div class="gn-tm-card-head">
              <span>🧭 Top 会话上下文排行</span>
              <span class="gn-tm-tag">按上下文深度</span>
            </div>
            <div class="gn-tm-list">${sessionsHtml}</div>
          </section>
        </div>
      </div>
    `;
  }

  function syncMobileDraftFromStatus(data) {
    const b = data?.bridge || {};
    const r = data?.relay || {};
    state.mobileDraft = {
      bridgePort: String(b.port || 28016),
      host: String(r.host || ''),
      port: String(r.port || 22),
      username: String(r.username || 'ubuntu'),
      remotePort: String(r.remotePort || 28016),
      hostFingerprint: String(r.hostFingerprint || ''),
    };
  }

  async function loadMobileConnectStatus(silent = false) {
    if (!silent) {
      state.mobileConnectLoading = true;
      state.mobileConnectError = '';
      if (state.open && state.tab === 'mobile') render();
    }
    try {
      const res = await deps.hostApi('/api/mobile-connect/status');
      if (res?.ok) {
        state.mobileConnect = res;
        state.mobileConnectError = '';
        if (!silent || !state.mobileDraft.host) {
          syncMobileDraftFromStatus(res);
        }
      } else {
        state.mobileConnectError = res?.error || '读取桌面直连状态失败';
      }
    } catch (err) {
      state.mobileConnectError = err?.message || '无法连接 Sidecar 后端';
    } finally {
      state.mobileConnectLoading = false;
      if (state.open && state.tab === 'mobile') {
        const ae = typeof document !== 'undefined' ? document.activeElement : null;
        const root = document.getElementById('gn-theme-workshop');
        const editingInput = Boolean(ae && root && root.contains(ae) && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA'));
        if (!editingInput) render();
      }
    }
  }

  async function runMobileConnectAction(pendingKey, url, payload = {}, opts = {}) {
    state.mobileConnectPending = pendingKey;
    render();
    try {
      const res = await deps.hostApi(url, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      if (!res?.ok) {
        showWorkshopToast(res?.error || '操作失败', true);
        return null;
      }
      if (res.bridge && res.relay) {
        state.mobileConnect = res;
        syncMobileDraftFromStatus(res);
      } else if (res.relay) {
        state.mobileConnect = { ...(state.mobileConnect || {}), relay: res.relay };
      } else if (opts.reload !== false) {
        await loadMobileConnectStatus(true);
      }
      if (opts.toast) {
        showWorkshopToast(typeof opts.toast === 'function' ? opts.toast(res) : opts.toast);
      }
      return res;
    } catch (err) {
      showWorkshopToast(`操作失败：${err?.message || err}`, true);
      return null;
    } finally {
      state.mobileConnectPending = '';
      render();
    }
  }

  function formatRelayStateBadge(relay) {
    const st = String(relay?.state || 'stopped');
    if (st === 'connected') return { label: '🟢 已连接服务器', cls: 'is-ok' };
    if (st === 'external') return { label: '🟢 常驻守护托管中', cls: 'is-ok' };
    if (st === 'connecting') return { label: '🟡 正在握手...', cls: 'is-warn' };
    if (st === 'reconnecting') return { label: '🟠 断线自动重连中', cls: 'is-warn' };
    if (st === 'error') return { label: '🔴 连接异常', cls: 'is-err' };
    return { label: '⚪ 未连接', cls: 'is-idle' };
  }

  function formatBridgeStateBadge(bridge) {
    const mode = String(bridge?.mode || 'disabled');
    if (mode === 'companion') return { label: `🟢 内置桥接就绪 (:${bridge?.effectivePort || 28016})`, cls: 'is-ok' };
    if (mode === 'external-daemon') return { label: `🟢 常驻守护运行中 (:${bridge?.effectivePort || 28016})`, cls: 'is-ok' };
    if (mode === 'port-conflict') return { label: '🔴 端口冲突', cls: 'is-err' };
    if (mode === 'disabled') return { label: '⚪ 已停用直连', cls: 'is-idle' };
    return { label: '🟡 待启动', cls: 'is-warn' };
  }

  function renderMobileConnectTabHtml() {
    const mc = state.mobileConnect;
    if (state.mobileConnectLoading && !mc) {
      return '<div class="gn-ws-card">⏳ 正在读取桌面直连与中继隧道状态...</div>';
    }
    if (state.mobileConnectError && !mc) {
      return `
        <div class="gn-ws-card">
          <div style="font-size:12.5px;color:#FCA5A5;margin-bottom:8px;">⚠️ ${escWorkshopHtml(state.mobileConnectError)}</div>
          <button type="button" class="gn-pill is-primary" data-ws-mc-act="refresh">↻ 重新探测</button>
        </div>
      `;
    }

    const bridge = mc?.bridge || {};
    const relay = mc?.relay || {};
    const daemon = mc?.daemon || {};
    const devices = Array.isArray(mc?.devices) ? mc.devices : [];
    const pending = state.mobileConnectPending;
    const disabledAttr = pending ? 'disabled' : '';
    const bBadge = formatBridgeStateBadge(bridge);
    const rBadge = formatRelayStateBadge(relay);
    const draft = state.mobileDraft || {};

    const lanUrls = Array.isArray(bridge.lanUrls) ? bridge.lanUrls : [];
    const lanUrlsHtml = lanUrls.length
      ? lanUrls.map((u) => `
          <div class="gn-mc-url-item">
            <code>${escWorkshopHtml(u)}</code>
            <button type="button" class="gn-pill" data-ws-mc-copy="${escWorkshopHtml(u)}">复制</button>
          </div>
        `).join('')
      : '<div class="gn-mc-hint">未检测到活跃局域网 IPv4 地址（仅本机 127.0.0.1 可达）</div>';

    const pair = state.mobilePairSession;
    const pairValid = pair && Number(pair.expiresAt) > Date.now();
    const pairRemSec = pairValid ? Math.max(1, Math.round((Number(pair.expiresAt) - Date.now()) / 1000)) : 0;
    const pairHtml = pairValid
      ? `
        <div class="gn-mc-pair-box">
          <div class="gn-mc-pair-code">${escWorkshopHtml(pair.code)}</div>
          <div class="gn-mc-pair-meta">
            <span>一次性配对码 · 约 ${Math.floor(pairRemSec / 60)}分${String(pairRemSec % 60).padStart(2, '0')}秒后失效</span>
            <div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:center;margin-top:6px;">
              <button type="button" class="gn-pill" data-ws-mc-copy="${escWorkshopHtml(pair.code)}">复制配对码</button>
              <button type="button" class="gn-pill" data-ws-mc-copy="${escWorkshopHtml(pair.pairUri || '')}">复制配对链接</button>
            </div>
          </div>
        </div>
      `
      : '<div class="gn-mc-hint">点击下方按钮生成 6 位一次性配对码，在 Gemineko 手机端「添加主机 → 电脑桌面直连」输入即可。</div>';

    const daemonSupported = daemon.supported !== false;
    const daemonStatusText = !daemonSupported
      ? '当前操作系统不支持 Windows 计划任务（可直接运行 scripts/start-desktop-relay.ps1）'
      : daemon.installed
        ? (daemon.running ? '🟢 已安装并正在后台常驻运行（关闭 Antigravity 后手机依然可连接与远程唤醒）' : '🟡 已安装开机自启，当前未运行')
        : '⚪ 未安装开机常驻守护（关闭当前 Antigravity 窗口后桌面直连会断开）';

    const devicesHtml = devices.length
      ? devices.map((d) => {
          const isAdmin = d.role !== 'member';
          const lastSeen = d.lastSeenAt ? new Date(d.lastSeenAt).toLocaleString() : '未知';
          return `
            <div class="gn-mc-device-row">
              <div class="gn-mc-device-info">
                <div class="gn-mc-device-name">
                  <span>${escWorkshopHtml(d.deviceName || d.deviceId)}</span>
                  <span class="gn-mc-role-pill ${isAdmin ? 'is-admin' : ''}">${isAdmin ? '管理员' : '普通成员'}</span>
                </div>
                <div class="gn-mc-hint">ID: ${escWorkshopHtml(d.deviceId)} · 最近活跃: ${escWorkshopHtml(lastSeen)}</div>
              </div>
              <div class="gn-mc-device-actions">
                <button type="button" class="gn-pill" data-ws-mc-role="${escWorkshopHtml(d.deviceId)}" data-next-role="${isAdmin ? 'member' : 'admin'}" ${disabledAttr}>${isAdmin ? '降为成员' : '设为管理员'}</button>
                <button type="button" class="gn-pill" data-ws-mc-revoke="${escWorkshopHtml(d.deviceId)}" ${disabledAttr}>吊销</button>
              </div>
            </div>
          `;
        }).join('')
      : '<div class="gn-mc-hint">暂无已配对的手机设备</div>';

    return `
      <div class="gn-mc-wrap">
        <section class="gn-ws-card gn-mc-card">
          <div class="gn-mc-card-head">
            <div>
              <div class="gn-ws-card-title">🖥️ 桌面直连总控（固定桥接端口）</div>
              <div class="gn-mc-hint">由基米窝引擎内置托管，支持手机局域网直连、USB 转发与远程唤醒电脑</div>
            </div>
            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
              <span class="gn-mc-badge ${bBadge.cls}">${escWorkshopHtml(bBadge.label)}</span>
              <button type="button" class="gn-pill" data-ws-mc-act="refresh" ${disabledAttr}>↻ 刷新</button>
            </div>
          </div>

          ${bridge.error ? `<div class="gn-mc-err">⚠️ ${escWorkshopHtml(bridge.error)}</div>` : ''}

          <div class="gn-ws-switches" style="margin-top:8px;">
            <label class="gn-switch-row">
              <span>启用桌面直连桥接</span>
              <input type="checkbox" class="gn-switch" data-ws-mc-bool="bridgeEnabled" ${bridge.enabled !== false ? 'checked' : ''} ${disabledAttr} />
            </label>
            <label class="gn-switch-row">
              <span>允许局域网设备直连 (0.0.0.0)</span>
              <input type="checkbox" class="gn-switch" data-ws-mc-bool="lanEnabled" ${bridge.lanEnabled !== false ? 'checked' : ''} ${disabledAttr} />
            </label>
          </div>

          <div class="gn-ws-row" style="margin-top:8px;">
            <span>桥接端口</span>
            <input type="text" data-ws-mc-input="bridgePort" value="${escWorkshopHtml(draft.bridgePort || String(bridge.port || 28016))}" placeholder="28016" style="max-width:110px;" />
            <button type="button" class="gn-pill is-primary" data-ws-mc-act="save-bridge-port" ${disabledAttr}>应用端口</button>
          </div>

          <div style="margin-top:10px;">
            <div class="gn-mc-sublabel">局域网直连地址（手机与电脑同 Wi-Fi 时自动优先使用）：</div>
            <div class="gn-mc-url-list">${lanUrlsHtml}</div>
          </div>

          <div class="gn-mc-daemon-box">
            <div class="gn-mc-sublabel">🛡️ 开机后台常驻守护（防重启或关闭 Antigravity 后断连）：</div>
            <div class="gn-mc-hint" style="margin:4px 0 8px;">${escWorkshopHtml(daemonStatusText)}</div>
            ${daemonSupported ? `
              <div style="display:flex;gap:6px;flex-wrap:wrap;">
                ${!daemon.installed
                  ? `<button type="button" class="gn-pill is-primary" data-ws-mc-daemon="install" ${disabledAttr}>⚡ 一键安装并启动常驻守护</button>`
                  : `
                    ${!daemon.running ? `<button type="button" class="gn-pill is-primary" data-ws-mc-daemon="start" ${disabledAttr}>▶ 立即启动守护</button>` : `<button type="button" class="gn-pill" data-ws-mc-daemon="stop" ${disabledAttr}>■ 停止守护</button>`}
                    <button type="button" class="gn-pill" data-ws-mc-daemon="install" ${disabledAttr}>↻ 重装/更新任务</button>
                    <button type="button" class="gn-pill" data-ws-mc-daemon="uninstall" ${disabledAttr}>卸载守护</button>
                  `}
              </div>
            ` : ''}
          </div>
        </section>

        <section class="gn-ws-card gn-mc-card">
          <div class="gn-mc-card-head">
            <div>
              <div class="gn-ws-card-title">🔗 手机快速配对</div>
              <div class="gn-mc-hint">配对码 5 分钟内单次有效，连续输错 5 次自动作废</div>
            </div>
            <button type="button" class="gn-pill is-primary" data-ws-mc-act="pair-start" ${disabledAttr}>${pending === 'pair' ? '生成中...' : '✨ 生成 6 位配对码'}</button>
          </div>
          ${pairHtml}
        </section>

        <section class="gn-ws-card gn-mc-card">
          <div class="gn-mc-card-head">
            <div>
              <div class="gn-ws-card-title">🌐 远程服务器零暴露中继（SSH 反向隧道）</div>
              <div class="gn-mc-hint">出门在外无局域网时，通过自有云服务器 127.0.0.1 回环加密穿透，公网零暴露端口</div>
            </div>
            <span class="gn-mc-badge ${rBadge.cls}">${escWorkshopHtml(rBadge.label)}</span>
          </div>

          ${relay.error ? `<div class="gn-mc-err">⚠️ ${escWorkshopHtml(relay.error)}</div>` : ''}

          <div class="gn-ws-switches" style="margin-top:8px;">
            <label class="gn-switch-row">
              <span>启用远程服务器中继</span>
              <input type="checkbox" class="gn-switch" data-ws-mc-relay-enabled="1" ${relay.enabled ? 'checked' : ''} ${disabledAttr} />
            </label>
          </div>

          <div class="gn-mc-form-grid">
            <label class="gn-mc-field">
              <span>服务器公网 IP / 域名</span>
              <input type="text" data-ws-mc-input="host" value="${escWorkshopHtml(draft.host ?? relay.host ?? '')}" placeholder="例如 203.0.113.10 或 relay.example.com" />
            </label>
            <label class="gn-mc-field">
              <span>SSH 端口</span>
              <input type="text" data-ws-mc-input="port" value="${escWorkshopHtml(draft.port ?? String(relay.port || 22))}" placeholder="22" />
            </label>
            <label class="gn-mc-field">
              <span>SSH 登录用户名</span>
              <input type="text" data-ws-mc-input="username" value="${escWorkshopHtml(draft.username ?? relay.username ?? 'ubuntu')}" placeholder="ubuntu" />
            </label>
            <label class="gn-mc-field">
              <span>远端回环端口</span>
              <input type="text" data-ws-mc-input="remotePort" value="${escWorkshopHtml(draft.remotePort ?? String(relay.remotePort || 28016))}" placeholder="28016" />
            </label>
          </div>

          <div class="gn-ws-row" style="margin-top:6px;">
            <span>主机指纹</span>
            <input type="text" data-ws-mc-input="hostFingerprint" value="${escWorkshopHtml(draft.hostFingerprint ?? relay.hostFingerprint ?? '')}" placeholder="SHA256:...（可点击右侧自动探测）" />
            <button type="button" class="gn-pill" data-ws-mc-act="probe-fp" ${disabledAttr}>${pending === 'fp' ? '探测中...' : '🔍 自动获取指纹'}</button>
          </div>

          <div class="gn-mc-key-box">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
              <span class="gn-mc-sublabel">🔑 专用 Ed25519 中继密钥：${relay.hasPrivateKey ? '✅ 已就绪（私钥仅存本机安全目录）' : '⚪ 尚未生成'}</span>
              <div style="display:flex;gap:6px;flex-wrap:wrap;">
                <button type="button" class="gn-pill" data-ws-mc-act="keygen" ${disabledAttr}>${relay.hasPrivateKey ? '↻ 重新生成密钥' : '🔑 一键生成专用密钥'}</button>
                ${relay.deployCommand ? `<button type="button" class="gn-pill is-primary" data-ws-mc-copy="${escWorkshopHtml(relay.deployCommand)}">📋 复制服务器一键部署命令</button>` : ''}
              </div>
            </div>
            ${relay.publicKey ? `
              <div class="gn-mc-hint" style="margin-top:6px;">首次连接请把下方命令粘贴到远程 Linux 服务器终端执行一次（仅允许回环端口转发，最小权限）：</div>
              <pre class="gn-mc-cmd-pre">${escWorkshopHtml(relay.deployCommand)}</pre>
            ` : '<div class="gn-mc-hint" style="margin-top:4px;">先点击「一键生成专用密钥」，再复制生成的命令到云服务器执行即可完成免密安全授权。</div>'}
          </div>

          <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:10px;">
            <button type="button" class="gn-pill is-primary" data-ws-mc-act="save-relay" ${disabledAttr}>${pending === 'save-relay' ? '保存并连接中...' : '💾 保存配置并连接隧道'}</button>
            <button type="button" class="gn-pill" data-ws-mc-act="reconnect-relay" ${disabledAttr}>↻ 立即重连</button>
            <button type="button" class="gn-pill" data-ws-mc-act="disconnect-relay" ${disabledAttr}>■ 断开隧道</button>
          </div>
        </section>

        <section class="gn-ws-card gn-mc-card">
          <div class="gn-mc-card-head">
            <div>
              <div class="gn-ws-card-title">📱 已配对手机设备（${devices.length}）</div>
              <div class="gn-mc-hint">仅「管理员」角色可远程修改桌面规则、拉取中继配置或唤醒升级桌面 Antigravity</div>
            </div>
            ${devices.length ? `<button type="button" class="gn-pill" data-ws-mc-act="revoke-all" ${disabledAttr}>全部吊销</button>` : ''}
          </div>
          <div class="gn-mc-devices-list">${devicesHtml}</div>
        </section>
      </div>
    `;
  }

  function render() {
    const root = getRoot();
    if (!state.open) {
      if (!root.classList.contains('hidden')) {
        if (isReducedMotionPreferred() || typeof requestAnimationFrame !== 'function') {
          root.classList.remove('is-entering', 'is-closing');
          root.classList.add('hidden');
        } else if (!root.classList.contains('is-closing')) {
          root.classList.remove('is-entering');
          root.classList.add('is-closing');
          if (closeTransitionTimer) clearTimeout(closeTransitionTimer);
          closeTransitionTimer = setTimeout(() => {
            closeTransitionTimer = null;
            if (!state.open) {
              root.classList.add('hidden');
              root.classList.remove('is-closing');
            }
          }, 230);
        }
      }
      return;
    }
    if (closeTransitionTimer) {
      clearTimeout(closeTransitionTimer);
      closeTransitionTimer = null;
    }
    const wasClosed = root.classList.contains('hidden') || root.classList.contains('is-closing');
    root.classList.remove('hidden', 'is-closing');
    if (wasClosed && !isReducedMotionPreferred()) {
      root.classList.add('is-entering');
      void root.offsetWidth;
      if (typeof requestAnimationFrame === 'function') {
        requestAnimationFrame(() => root.classList.remove('is-entering'));
      } else {
        root.classList.remove('is-entering');
      }
    }
    if (!state.config) {
      root.innerHTML = '<div class="gn-ws-card">正在连接 Gemineko Hive 主题引擎...</div>';
      if (pendingFocusEntry) {
        try { root.focus?.({ preventScroll: true }); } catch {}
      }
      return;
    }
    state.staggerPass = pendingCardStagger;
    pendingCardStagger = false;
    const c = state.config;
    const copyrightText = escWorkshopHtml(state.brand?.copyrightLine || 'Powered by Gemineko Hive · by AEmbers (Code: MITNC-1.0 · Artwork: CC BY-NC-SA 4.0)');
    const repoUrl = escWorkshopHtml(state.brand?.repoUrl || 'https://github.com/AEmbers/gemineko-hive');
    const afdianUrl = escWorkshopHtml(state.brand?.sponsor?.afdianUrl || 'https://ifdian.net/a/sophialin');
    const customUrl = escWorkshopHtml(state.brand?.sponsor?.customUrl || 'https://github.com/AEmbers/gemineko-hive#sponsor-and-custom');
    const qqGroup = escWorkshopHtml(state.brand?.sponsor?.qqGroup || '973540084');
    const qqNumber = escWorkshopHtml(state.brand?.sponsor?.qq || '1262190593');
    const contactEmail = escWorkshopHtml(state.brand?.sponsor?.email || '1262190593@qq.com');

    const activeEl = typeof document !== 'undefined' ? document.activeElement : null;
    const preserveSearchFocus = Boolean(activeEl && root.contains(activeEl) && activeEl.getAttribute?.('data-ws-widget-search') === '1');
    const prevSelStart = preserveSearchFocus ? activeEl.selectionStart : null;
    const prevSelEnd = preserveSearchFocus ? activeEl.selectionEnd : null;
    const prevRenderedTab = root.getAttribute?.('data-ws-rendered-tab') || '';
    const prevScrollTop = prevRenderedTab === state.tab
      ? Math.max(Number(root.scrollTop || 0), Number(typeof window !== 'undefined' ? window.scrollY : 0) || 0)
      : 0;

    const pendingAttr = state.actionPending ? 'disabled' : '';
    const confirmReset = state.confirmKey === 'reset';
    // 侧边栏模式已有顶部 #gemineko-toolbar 主导航卡片，仅在无顶栏的 embed=workshop 独立内嵌模式下渲染第二排 Tab 切换，避免双层重复导航
    const hasOuterPrimaryNav = !isEmbedWorkshop && Boolean(typeof window !== 'undefined' && window.__GEMINEKO_SIDECAR_MODE__);
    const wsTabsHtml = hasOuterPrimaryNav
      ? ''
      : `
          <div class="gn-ws-tabs">
            <button type="button" class="gn-tab-btn ${state.tab === 'store' ? 'is-active' : ''}" data-ws-tab="store">🏪 主题商店</button>
            <button type="button" class="gn-tab-btn ${state.tab === 'widgets' ? 'is-active' : ''}" data-ws-tab="widgets">🧩 控件商店</button>
            <button type="button" class="gn-tab-btn ${state.tab === 'workshop' ? 'is-active' : ''}" data-ws-tab="workshop">🎨 精细工坊</button>
            <button type="button" class="gn-tab-btn ${state.tab === 'telemetry' ? 'is-active' : ''}" data-ws-tab="telemetry">📊 观测台</button>
            <button type="button" class="gn-tab-btn ${state.tab === 'mobile' ? 'is-active' : ''}" data-ws-tab="mobile">📱 手机互联</button>
          </div>
      `;
    root.innerHTML = `
      <div class="gn-ws-head ${hasOuterPrimaryNav ? 'is-compact' : ''}">
        <div>
          <div class="gn-ws-title" title="双击试试炼丹炉盲盒试妆 ⚗️">${hasOuterPrimaryNav ? '✦ 开放光学主题引擎' : '✦ Gemineko Hive · 开放光学主题引擎'}</div>
          ${hasOuterPrimaryNav ? '' : '<div class="gn-ws-sub">社区主题热插拔 × 5 角色流光联动 × 一键打包投稿</div>'}
        </div>
        <div class="gn-ws-actions">
          ${wsTabsHtml}
          <button type="button" class="gn-pill" data-ws-act="toggle-enabled" ${pendingAttr}>${c.enabled ? '✅ 已启用' : '⚪ 已停用'}</button>
          <button type="button" class="gn-pill ${c.focusMode ? 'is-primary' : ''}" data-ws-act="toggle-focus" ${pendingAttr}>🧘 专注</button>
          <button type="button" class="gn-pill ${c.privacyHideWorkspaces ? 'is-primary' : ''}" data-ws-act="toggle-privacy-ws" title="一键替换为演示工作区与假会话，方便脱敏截图晒主题（快捷键 Alt+Shift+H）" ${pendingAttr}>🎭 脱敏演示</button>
          <button type="button" class="gn-pill" data-ws-act="reset" title="${confirmReset ? '再次点击确认恢复默认配置' : '恢复默认配置'}" style="${confirmReset ? 'border-color:#F87171;color:#FCA5A5;background:rgba(239,68,68,0.18);' : ''}" ${pendingAttr}>${confirmReset ? '⚠️ 确认重置？' : '↺'}</button>
          <button type="button" class="gn-pill" data-ws-act="close" title="收起面板返回蜂巢实况">${isEmbedWorkshop ? '✕' : '✕ 返回蜂巢'}</button>
        </div>
      </div>

      <div class="gn-ws-status ${state.toastIsWarn ? 'is-warn' : ''}">${escWorkshopHtml(state.toast || '调整或启用主题后实时无损作用于主窗口与基米窝侧栏')}</div>
      ${state.alchemy ? `
        <div class="gn-alchemy-bar">
          <span>⚗️ 哈基米炼丹炉限时盲盒试妆：<strong>${escWorkshopHtml(state.alchemy.label)}</strong>（6 秒未保留将自动还原）</span>
          <div style="display:flex;gap:6px;">
            <button type="button" class="gn-pill is-primary" data-ws-act="keep-alchemy">保留这套</button>
            <button type="button" class="gn-pill" data-ws-act="revert-alchemy">立即还原</button>
          </div>
        </div>
      ` : ''}

      ${state.tab === 'store' ? renderStoreTabHtml(c) : (state.tab === 'widgets' ? renderWidgetsTabHtml(c) : (state.tab === 'telemetry' ? renderTelemetryTabHtml(c) : (state.tab === 'mobile' ? renderMobileConnectTabHtml() : renderWorkshopTabHtml(c))))}

      <div class="gn-store-footer">
        <span>${copyrightText}</span>
        <div class="gn-store-footer-actions">
          <button type="button" class="gn-pill" data-ws-ext="${afdianUrl}" title="纯自愿赞助开源主题引擎维护（爱发电）">💖 爱发电</button>
          <button type="button" class="gn-pill" data-ws-ext="${customUrl}" title="支持 Google Antigravity / DSH 原创主题定制与双码赞赏 · QQ群 ${qqGroup} · QQ ${qqNumber} · ${contactEmail}">🎨 主题定制 / 赞赏</button>
          <button type="button" class="gn-pill" data-ws-ext="${repoUrl}">⭐ GitHub · AEmbers/gemineko-hive</button>
        </div>
      </div>
    `;
    root.setAttribute?.('data-ws-rendered-tab', state.tab);
    if (prevRenderedTab === state.tab && prevScrollTop > 0) {
      root.scrollTop = prevScrollTop;
      if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
        try { window.scrollTo(0, prevScrollTop); } catch {}
      }
    } else if (prevRenderedTab && prevRenderedTab !== state.tab) {
      root.scrollTop = 0;
      if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
        try { window.scrollTo(0, 0); } catch {}
      }
    }

    if (preserveSearchFocus) {
      const nextSearchInp = root.querySelector('[data-ws-widget-search="1"]');
      if (nextSearchInp) {
        try {
          nextSearchInp.focus({ preventScroll: true });
          if (typeof prevSelStart === 'number' && typeof prevSelEnd === 'number') {
            nextSearchInp.setSelectionRange(prevSelStart, prevSelEnd);
          }
        } catch {}
      }
    } else if (pendingFocusEntry) {
      pendingFocusEntry = false;
      moveFocusIntoWorkshop();
    }

    syncOnboardingOverlay();

    root.onclick = (e) => {
      if (onboardingFsm.getState().spotlightVisible) {
        const hitPrimaryTarget = e.target.closest('[data-ws-preset], [data-ws-activate], [data-ws-tab="widgets"], [data-ws-tab="store"]');
        if (hitPrimaryTarget) {
          onboardingFsm.complete();
        } else if (onboardingFsm.getState().hintVisible) {
          onboardingFsm.dismissHint();
        }
      }
      const collapseBtn = e.target.closest('[data-ws-collapse-toggle]');
      if (collapseBtn) {
        const gid = collapseBtn.getAttribute('data-ws-collapse-toggle');
        if (gid) {
          const nextCollapsed = !state.collapsedGroups[gid];
          state.collapsedGroups[gid] = nextCollapsed;
          const card = collapseBtn.closest('[data-ws-group]');
          const panel = document.getElementById(`gn-ws-grp-${gid}`);
          if (card) card.classList.toggle('is-collapsed', nextCollapsed);
          if (panel) {
            panel.classList.toggle('is-open', !nextCollapsed);
            panel.setAttribute('aria-hidden', nextCollapsed ? 'true' : 'false');
          }
          collapseBtn.setAttribute('aria-expanded', nextCollapsed ? 'false' : 'true');
          collapseBtn.setAttribute('title', nextCollapsed ? '展开此配置区块' : '折叠此配置区块');
        }
        return;
      }
      const tabBtn = e.target.closest('[data-ws-tab]');
      if (tabBtn) {
        const nextTab = tabBtn.getAttribute('data-ws-tab') || 'store';
        setTab(nextTab);
        return;
      }
      const widgetFilterBtn = e.target.closest('[data-ws-widget-filter]');
      if (widgetFilterBtn) {
        state.widgetFilterSlot = widgetFilterBtn.getAttribute('data-ws-widget-filter') || 'all';
        pendingCardStagger = true;
        render();
        return;
      }
      const widgetActivateBtn = e.target.closest('[data-ws-widget-activate]');
      if (widgetActivateBtn) {
        const packId = widgetActivateBtn.getAttribute('data-ws-widget-activate');
        const slot = widgetActivateBtn.getAttribute('data-ws-widget-slot');
        if (slot && packId) void activateWidgetPack(slot, packId);
        return;
      }
      const widgetShareBtn = e.target.closest('[data-ws-widget-share]');
      if (widgetShareBtn) {
        const packId = widgetShareBtn.getAttribute('data-ws-widget-share');
        if (packId) void shareWidgetPackCode(packId);
        return;
      }
      const widgetUninstallBtn = e.target.closest('[data-ws-widget-uninstall]');
      if (widgetUninstallBtn) {
        const packId = widgetUninstallBtn.getAttribute('data-ws-widget-uninstall');
        if (packId) void uninstallWidgetPack(packId);
        return;
      }
      const extBtn = e.target.closest('[data-ws-ext]');
      if (extBtn) {
        e.preventDefault();
        void openExternal(extBtn.getAttribute('data-ws-ext'));
        return;
      }
      const actBtn = e.target.closest('[data-ws-act]');
      if (actBtn) {
        const act = actBtn.getAttribute('data-ws-act');
        if (act === 'close') setOpen(false, { userAction: true });
        else if (act === 'reset') void resetConfig();
        else if (act === 'refresh-store') {
          showWorkshopToast('正在连接 GitHub 刷新主题目录与最新版本号...');
          void loadConfig(true);
        }
        else if (act === 'check-update') {
          showWorkshopToast('🔍 正在连接 GitHub 检查最新版本...');
          void loadConfig(true).then(() => {
            if (state.github?.hasUpdate) {
              showWorkshopToast(`🚀 发现新版本 v${state.github.latestVersion}（当前 v${state.github.currentVersion}），可点击「⚡ 一键更新」原地升级！`);
            } else {
              showWorkshopToast(`✅ 当前已是最新版本 v${state.github?.currentVersion || state.brand?.version || '1.0.0'}`);
            }
          });
        }
        else if (act === 'self-update') void triggerSelfUpdate('workshop-panel');
        else if (act === 'restart-sidecar') void triggerSidecarRestart('manual-banner');
        else if (act === 'toggle-enabled') void savePatch({ enabled: !c.enabled });
        else if (act === 'toggle-focus') void savePatch({ focusMode: !c.focusMode });
        else if (act === 'toggle-privacy-ws') void savePatch({ privacyHideWorkspaces: !c.privacyHideWorkspaces });
        else if (act === 'pick-wp') void pickLocalWallpaper();
        else if (act === 'pick-wm') void pickLocalWatermark();
        else if (act === 'pick-skin-dir') void pickCustomSkin('dir');
        else if (act === 'pick-skin-file') void pickCustomSkin('file');
        else if (act === 'reset-skin') void resetCustomSkin();
        else if (act === 'launch-mcp-studio') void launchMcpStudioChat();
        else if (act === 'focus-import') focusEngineCard('gn-engine-import-card');
        else if (act === 'focus-share') focusEngineCard('gn-engine-share-card');
        else if (act === 'import-smart') {
          const inp = root.querySelector('[data-ws-import-smart="1"]');
          void installFromSmartInput(inp?.value || '');
        }
        else if (act === 'import-widget-smart') {
          const inp = root.querySelector('[data-ws-widget-import="1"]');
          void installWidgetFromSmartInput(inp?.value || '');
        }
        else if (act === 'clear-widget-search') {
          state.widgetSearchQuery = '';
          const inp = root.querySelector('[data-ws-widget-search="1"]');
          if (inp) {
            inp.value = '';
            refreshWidgetStoreSearchDom();
            try { inp.focus({ preventScroll: true }); } catch {}
          } else {
            render();
          }
        }
        else if (act === 'clear-widget-search-all') {
          state.widgetSearchQuery = '';
          state.widgetFilterSlot = 'all';
          render();
        }
        else if (act === 'portraits-all-native') {
          const nextSlots = { ...(c.widgetSlots || {}) };
          for (const k of Object.keys(PORTRAIT_WIDGET_DEFAULTS)) nextSlots[k] = 'native';
          void savePatch({ widgetSlots: nextSlots });
          showWorkshopToast('🙈 已停用全部 6 处哈基米立绘控件（首页保留极简快切入口）');
        }
        else if (act === 'portraits-all-default') {
          const nextSlots = { ...(c.widgetSlots || {}) };
          for (const [k, defId] of Object.entries(PORTRAIT_WIDGET_DEFAULTS)) nextSlots[k] = defId;
          void savePatch({ widgetSlots: nextSlots });
          showWorkshopToast('🐱 已恢复全部 6 处官方哈基米立绘控件');
        }
        else if (act === 'open-voice-widgets') {
          state.tab = 'widgets';
          state.widgetFilterSlot = 'voice-pack';
          render();
          deps.onWorkshopStateChange?.({ open: state.open, tab: state.tab });
        }
        else if (act === 'import-url') {
          const inp = root.querySelector('[data-ws-import-url="1"]');
          void installAndActivate({ url: String(inp?.value || '').trim() });
        }
        else if (act === 'share-code') {
          void exportCurrentPack(readShareDraftFromDom(), 'code');
        }
        else if (act === 'copy-share-code') {
          const copyText = state.exportedPack?.shareText || state.exportedPack?.shareCode || '';
          void copyClipboardSafe(copyText).then((ok) => {
            showWorkshopToast(ok ? '📋 皮肤口令已再次复制到剪贴板！' : '复制失败，请点击重新生成口令', !ok);
          });
        }
        else if (act === 'submit-theme') {
          void exportCurrentPack(readShareDraftFromDom(), 'submit');
        }
        else if (act === 'export-pack') {
          void exportCurrentPack(readShareDraftFromDom(), 'file');
        }
        else if (act === 'apply-wp-path') {
          const inp = root.querySelector('[data-ws-wp-path="1"]');
          const fp = String(inp?.value || '').trim();
          void savePatch({ wallpaper: { ...(c.wallpaper || {}), mode: fp ? 'custom' : 'off', filePath: fp } });
        }
        else if (act === 'keep-alchemy') void keepAlchemy();
        else if (act === 'revert-alchemy') revertAlchemy();
        else if (act === 'reset-eggs') void resetEggProgress();
        else if (act === 'replay-startup') {
          void deps.hostApi('/api/startup/replay', { method: 'POST', body: '{}' }).then((r) => {
            showWorkshopToast(r?.replayed ? '✨ 已在主窗口播放反重力觉醒启动动画！' : '主窗口尚未附着，请确认 Antigravity 已打开', !r?.replayed);
          }).catch(() => showWorkshopToast('重播请求失败', true));
        }
        else if (act === 'preview-startup-style') {
          const rawS = String(actBtn.getAttribute('data-style') || 'starlight-sketch');
          const style = ['starlight-sketch', 'custom-video'].includes(rawS) ? rawS : 'starlight-sketch';
          const labelMap = {
            'starlight-sketch': '🌌 已切换并试播：巨型哈基米星座觉醒',
            'custom-video': '🎬 已切换并试播：自定义 MP4 视频',
          };
          void savePatch({ startup: { ...(c.startup || {}), style } }).then(() =>
            deps.hostApi('/api/startup/replay', { method: 'POST', body: JSON.stringify({ style }) }),
          ).then((r) => {
            showWorkshopToast(r?.replayed ? labelMap[style] : '已保存风格，主窗口尚未附着', !r?.replayed);
          }).catch(() => showWorkshopToast('试播请求失败', true));
        }
        else if (act === 'pick-startup-video') {
          showWorkshopToast('正在打开系统视频选择器...');
          void deps.hostApi('/api/startup/pick-video', { method: 'POST', body: '{}' }).then((res) => {
            if (!res?.ok || !res?.path) {
              if (!res?.canceled) showWorkshopToast(res?.error || '未选择有效视频', true);
              return;
            }
            return savePatch({ startup: { ...(c.startup || {}), style: 'custom-video', customVideoPath: res.path } })
              .then(() => deps.hostApi('/api/startup/replay', { method: 'POST', body: JSON.stringify({ style: 'custom-video' }) }))
              .then((r) => showWorkshopToast(r?.replayed ? '🎬 已保存并开始试播自定义开机视频！' : '✅ 已保存自定义开机视频'));
          }).catch(() => showWorkshopToast('选择视频失败', true));
        }
        else if (act === 'clear-startup-video') {
          void savePatch({ startup: { ...(c.startup || {}), customVideoPath: '', style: 'starlight-sketch' } })
            .then(() => showWorkshopToast('已清除自定义开机视频并切回「巨型哈基米星座觉醒」'));
        }
        else if (act === 'preview-startup-role') {
          const role = String(actBtn.getAttribute('data-role') || 'neon');
          void deps.hostApi('/api/startup/replay', { method: 'POST', body: JSON.stringify({ style: 'starlight-sketch', role }) }).then((r) => {
            showWorkshopToast(r?.replayed ? '🌌 正在试播巨型哈基米星座觉醒！' : '主窗口尚未附着，请确认 Antigravity 已打开', !r?.replayed);
          }).catch(() => showWorkshopToast('开机试播失败', true));
        }
        else if (act === 'reload-host') {
          showWorkshopToast('♻️ 正在编译并原地热重载主窗口脚本...');
          void deps.hostApi('/api/dev/reload-host', { method: 'POST', body: '{}' }).then((r) => {
            showWorkshopToast(
              r?.reloaded
                ? '✅ 主窗口脚本已 0 秒热重载生效（无需重启 Antigravity）！'
                : (r?.message || '已编译最新脚本，主窗口尚未附着'),
              !r?.ok,
            );
          }).catch(() => showWorkshopToast('热重载失败，请检查 Sidecar 日志', true));
        }
        else if (act === 'open-startup-preview') {
          const baseOrigin = (typeof window !== 'undefined' && window.location && window.location.origin && /^https?:/i.test(window.location.origin))
            ? window.location.origin
            : '';
          const previewUrl = baseOrigin ? `${baseOrigin}/startup-preview` : '/startup-preview';
          void openExternal(previewUrl);
          showWorkshopToast('🎬 已打开本地实时启动动画预览页');
        }
        else if (act === 'apply-startup-asar') {
          showWorkshopToast('正在检测并写入 0ms app.asar 启动强化...');
          void deps.hostApi('/api/startup-asar/apply', { method: 'POST', body: '{}' }).then((r) => {
            if (r?.status) state.startupAsar = r.status;
            if (r?.ok) {
              state.startupCmdHint = '';
              showWorkshopToast('✅ 0ms 启动强化补丁写入成功（重启 Antigravity 生效）');
            } else {
              state.startupCmdHint = r?.cliApplyCmd || state.startupAsar?.cliApplyCmd || '';
              showWorkshopToast(r?.message || '客户端运行中无法热覆盖，请关闭后在独立终端运行下方命令', true);
            }
            render();
          }).catch(() => showWorkshopToast('0ms 补丁写入失败', true));
        }
        else if (act === 'restore-startup-asar') {
          void deps.hostApi('/api/startup-asar/restore', { method: 'POST', body: '{}' }).then((r) => {
            if (r?.status) state.startupAsar = r.status;
            if (r?.ok) {
              state.startupCmdHint = '';
              showWorkshopToast('↺ 已无损剥离 0ms 启动强化补丁（汉化与表情包完整保留）');
            } else {
              state.startupCmdHint = r?.cliRestoreCmd || state.startupAsar?.cliRestoreCmd || '';
              showWorkshopToast(r?.message || '客户端运行中占用文件，请关闭后在独立终端运行移除命令', true);
            }
            render();
          }).catch(() => showWorkshopToast('移除失败', true));
        }
        else if (act === 'copy-startup-cmd') {
          const cmd = state.startupCmdHint || (state.startupAsar?.patched ? state.startupAsar?.cliRestoreCmd : state.startupAsar?.cliApplyCmd) || '';
          if (cmd && navigator.clipboard?.writeText) {
            void navigator.clipboard.writeText(cmd).then(() => showWorkshopToast('📋 已复制终端命令，关闭客户端后粘贴执行即可'));
          } else {
            showWorkshopToast(cmd || '暂无命令');
          }
        }
        else if (act === 'apply-host-asar') {
          showWorkshopToast('正在检测并写入极薄 app.asar 主进程引导钩子...');
          void deps.hostApi('/api/host-asar/apply', { method: 'POST', body: '{}' }).then((r) => {
            if (r?.status) state.hostAsar = r.status;
            if (r?.ok) {
              state.hostAsarCmdHint = '';
              showWorkshopToast('✅ 原生 0ms 引导钩子写入成功（重启 Antigravity 后免 19222 端口生效）');
            } else {
              state.hostAsarCmdHint = r?.cliApplyCmd || state.hostAsar?.cliApplyCmd || '';
              showWorkshopToast(r?.message || '客户端运行中占用文件，请完全退出后在独立终端执行下方命令', true);
            }
            render();
          }).catch(() => showWorkshopToast('原生引导写入请求失败', true));
        }
        else if (act === 'restore-host-asar') {
          void deps.hostApi('/api/host-asar/restore', { method: 'POST', body: '{}' }).then((r) => {
            if (r?.status) state.hostAsar = r.status;
            if (r?.ok) {
              state.hostAsarCmdHint = '';
              showWorkshopToast('↺ 已无损剥离原生引导钩子（汉化、表情包与原版备份完整保留）');
            } else {
              state.hostAsarCmdHint = r?.cliRestoreCmd || state.hostAsar?.cliRestoreCmd || '';
              showWorkshopToast(r?.message || '客户端运行中占用文件，请完全退出后在独立终端执行移除命令', true);
            }
            render();
          }).catch(() => showWorkshopToast('移除引导钩子请求失败', true));
        }
        else if (act === 'copy-host-asar-cmd') {
          const cmd = state.hostAsarCmdHint || (state.hostAsar?.patched ? state.hostAsar?.cliRestoreCmd : state.hostAsar?.cliApplyCmd) || '';
          if (cmd && navigator.clipboard?.writeText) {
            void navigator.clipboard.writeText(cmd).then(() => showWorkshopToast('📋 已复制终端命令，完全退出 Antigravity 后粘贴执行即可'));
          } else {
            showWorkshopToast(cmd || '暂无命令');
          }
        }
        else if (act === 'supreme-parade') {
          deps.onReplaySidecarEgg?.('supreme');
          void triggerSidecarEgg('supreme-maodie-parade');
        }
        else if (act === 'download-voice-pack') {
          showWorkshopToast('正在连接 GitHub Release 下载 4 角色语音包...');
          void deps.hostApi('/api/voice/download', { method: 'POST', body: JSON.stringify({ force: true }) }).then((r) => {
            if (r?.status) state.voiceStatus = r.status;
            showWorkshopToast(r?.ok ? '🎉 5 角色语音包已准备就绪！' : `语音包下载失败（当前由 Neon 音色兜底）：${r?.status?.error || ''}`, !r?.ok);
            render();
          }).catch(() => showWorkshopToast('下载请求异常', true));
        }
        else if (act === 'play-chorus') {
          try {
            const a = new Audio(deps.assetUrl ? deps.assetUrl('/gemineko-audio/voices/neon/ach-all-chorus.mp3?v=0.9') : '/gemineko-audio/voices/neon/ach-all-chorus.mp3?v=0.9');
            a.volume = Math.max(0, Math.min(1, Number(c.voice?.volume ?? 0.85)));
            a.play().catch(() => {});
          } catch {}
        }
        else if (act === 'roll-model-style') {
          const cur = c.modelReasoningStyle || 'constellation';
          const pool = [
            { id: 'constellation', label: '✧ 北斗星穹' },
            { id: 'astrolabe-arc', label: '✦ 星穹星盘弧' },
            { id: 'gravity-core', label: '◎ 引力共振环' },
            { id: 'crystal-array', label: '❖ 算力晶簇阵' },
          ].filter((item) => item.id !== cur);
          const pick = pool[Math.floor(Math.random() * pool.length)] || { id: 'constellation', label: '✧ 织星猫座' };
          void savePatch({ modelReasoningStyle: pick.id }).then(() => {
            showWorkshopToast(`🎲 推理新形态抽卡：已切换「${pick.label}」`);
          });
        }
        else if (act === 'tm-refresh') {
          void loadTelemetry(true);
        }
        else if (act === 'tm-sync-quota') {
          void triggerTelemetryQuotaSync();
        }
        else if (act === 'tm-gen-card') {
          void generateTelemetryCard('download');
        }
        else if (act === 'tm-copy-card') {
          void generateTelemetryCard('copy');
        }
        else if (act === 'tm-open-slot') {
          state.widgetFilterSlot = 'telemetry-deck';
          setTab('widgets');
        }
        else if (act === 'tm-granularity') {
          const nextGran = actBtn.getAttribute('data-granularity');
          if (nextGran === 'day' || nextGran === 'week' || nextGran === 'month') {
            state.telemetryGranularity = nextGran;
            state.telemetryOffset = 0;
            void loadTelemetryArchive(false);
          }
        }
        else if (act === 'tm-page-older') {
          state.telemetryOffset = Math.max(0, Number(state.telemetryOffset) || 0) + 1;
          void loadTelemetryArchive(false);
        }
        else if (act === 'tm-page-newer') {
          state.telemetryOffset = Math.max(0, (Number(state.telemetryOffset) || 0) - 1);
          void loadTelemetryArchive(false);
        }
        else if (act === 'tm-model-filter') {
          const nextKey = actBtn.getAttribute('data-model-key') || '';
          state.telemetryModelFilter = state.telemetryModelFilter === nextKey ? '' : nextKey;
          state.telemetryOffset = 0;
          void loadTelemetryArchive(false);
        }
        else if (act === 'tm-clear-model') {
          state.telemetryModelFilter = '';
          state.telemetryOffset = 0;
          void loadTelemetryArchive(false);
        }
        return;
      }
      const mcCopyBtn = e.target.closest('[data-ws-mc-copy]');
      if (mcCopyBtn) {
        const text = mcCopyBtn.getAttribute('data-ws-mc-copy') || '';
        void copyClipboardSafe(text).then((ok) => {
          showWorkshopToast(ok ? '📋 已复制到剪贴板' : '复制失败，请手动选中复制', !ok);
        });
        return;
      }
      const mcDaemonBtn = e.target.closest('[data-ws-mc-daemon]');
      if (mcDaemonBtn) {
        const action = mcDaemonBtn.getAttribute('data-ws-mc-daemon');
        void runMobileConnectAction(`daemon-${action}`, '/api/mobile-connect/daemon', { action }, {
          toast: action === 'install'
            ? '🛡️ 开机常驻守护已安装并启动，关闭桌面或重启也不会掉线啦'
            : (action === 'uninstall' ? '已卸载开机常驻守护' : (action === 'start' ? '▶ 常驻守护已启动' : '■ 常驻守护已停止')),
        });
        return;
      }
      const mcRoleBtn = e.target.closest('[data-ws-mc-role]');
      if (mcRoleBtn) {
        const deviceId = mcRoleBtn.getAttribute('data-ws-mc-role');
        const role = mcRoleBtn.getAttribute('data-next-role') || 'member';
        void runMobileConnectAction(`role-${deviceId}`, '/api/mobile-connect/devices/role', { deviceId, role }, {
          toast: `已将该设备角色切换为「${role === 'admin' ? '管理员' : '普通成员'}」`,
        });
        return;
      }
      const mcRevokeBtn = e.target.closest('[data-ws-mc-revoke]');
      if (mcRevokeBtn) {
        const deviceId = mcRevokeBtn.getAttribute('data-ws-mc-revoke');
        void runMobileConnectAction(`revoke-${deviceId}`, '/api/mobile-connect/devices/revoke', { deviceId }, {
          toast: '已吊销该手机设备的访问令牌',
        });
        return;
      }
      const mcActBtn = e.target.closest('[data-ws-mc-act]');
      if (mcActBtn) {
        const mcAct = mcActBtn.getAttribute('data-ws-mc-act');
        if (mcAct === 'refresh') {
          void loadMobileConnectStatus(false);
        } else if (mcAct === 'save-bridge-port') {
          const portVal = Number.parseInt(String(root.querySelector('[data-ws-mc-input="bridgePort"]')?.value || '28016'), 10);
          if (!Number.isFinite(portVal) || portVal < 1 || portVal > 65535) {
            showWorkshopToast('请输入 1~65535 之间的有效端口号', true);
            return;
          }
          void runMobileConnectAction('save-port', '/api/mobile-connect/bridge/config', { bridgePort: portVal }, {
            toast: `✅ 桌面直连桥接端口已更新为 ${portVal}`,
          });
        } else if (mcAct === 'pair-start') {
          state.mobileConnectPending = 'pair';
          render();
          void deps.hostApi('/api/mobile-connect/pair/start', { method: 'POST', body: '{}' }).then((res) => {
            if (res?.ok && res.code) {
              state.mobilePairSession = res;
              showWorkshopToast(`✨ 已生成 6 位配对码：${res.code}`);
            } else {
              showWorkshopToast(res?.error || '生成配对码失败', true);
            }
          }).catch((err) => {
            showWorkshopToast(`生成配对码失败：${err?.message || err}`, true);
          }).finally(() => {
            state.mobileConnectPending = '';
            render();
          });
        } else if (mcAct === 'probe-fp') {
          const host = String(root.querySelector('[data-ws-mc-input="host"]')?.value || '').trim();
          const port = Number.parseInt(String(root.querySelector('[data-ws-mc-input="port"]')?.value || '22'), 10) || 22;
          state.mobileConnectPending = 'fp';
          render();
          void deps.hostApi('/api/mobile-connect/relay/fingerprint', {
            method: 'POST',
            body: JSON.stringify({ host, port }),
          }).then((res) => {
            if (res?.ok && res.fingerprint) {
              state.mobileDraft.host = host;
              state.mobileDraft.port = String(port);
              state.mobileDraft.hostFingerprint = res.fingerprint;
              showWorkshopToast(`🔍 已自动获取服务器指纹：${res.fingerprint}`);
            } else {
              showWorkshopToast(res?.error || '获取指纹失败', true);
            }
          }).catch((err) => {
            showWorkshopToast(`获取指纹失败：${err?.message || err}`, true);
          }).finally(() => {
            state.mobileConnectPending = '';
            render();
          });
        } else if (mcAct === 'keygen') {
          const hasKey = Boolean(state.mobileConnect?.relay?.hasPrivateKey);
          void runMobileConnectAction('keygen', '/api/mobile-connect/relay/keygen', { force: hasKey }, {
            reload: false,
            toast: '🔑 已生成专用 Ed25519 中继密钥，请复制下方命令到云服务器执行授权',
          });
        } else if (mcAct === 'save-relay') {
          const host = String(root.querySelector('[data-ws-mc-input="host"]')?.value || '').trim();
          const port = Number.parseInt(String(root.querySelector('[data-ws-mc-input="port"]')?.value || '22'), 10) || 22;
          const username = String(root.querySelector('[data-ws-mc-input="username"]')?.value || 'ubuntu').trim() || 'ubuntu';
          const remotePort = Number.parseInt(String(root.querySelector('[data-ws-mc-input="remotePort"]')?.value || '28016'), 10) || 28016;
          const hostFingerprint = String(root.querySelector('[data-ws-mc-input="hostFingerprint"]')?.value || '').trim();
          const enabledSwitch = root.querySelector('[data-ws-mc-relay-enabled="1"]');
          const enabled = enabledSwitch ? Boolean(enabledSwitch.checked) : Boolean(host);
          void runMobileConnectAction('save-relay', '/api/mobile-connect/relay/config', {
            enabled: Boolean(enabled && host),
            host,
            port,
            username,
            remotePort,
            hostFingerprint,
          }, {
            toast: host ? '💾 中继配置已保存并尝试建立隧道' : '💾 中继配置已清空并停用',
          });
        } else if (mcAct === 'reconnect-relay') {
          void runMobileConnectAction('reconnect-relay', '/api/mobile-connect/relay/action', { action: 'reconnect' }, {
            toast: '↻ 已触发 SSH 反向隧道重连',
          });
        } else if (mcAct === 'disconnect-relay') {
          void runMobileConnectAction('disconnect-relay', '/api/mobile-connect/relay/action', { action: 'disconnect' }, {
            toast: '■ 已断开 SSH 反向隧道',
          });
        } else if (mcAct === 'revoke-all') {
          void runMobileConnectAction('revoke-all', '/api/mobile-connect/devices/revoke', { all: true }, {
            toast: '已吊销全部手机设备的访问令牌',
          });
        }
        return;
      }
      const equipSkinBtn = e.target.closest('[data-ws-equip-skin]');
      if (equipSkinBtn) {
        const activeSkin = equipSkinBtn.getAttribute('data-ws-equip-skin') || 'default';
        void deps.hostApi('/api/achievements/equip', { method: 'POST', body: JSON.stringify({ activeSkin }) }).then((r) => {
          if (r?.ok && r.config) {
            state.config = withLocalTypo(r.config);
            notifyHostTheme(state.config);
            render();
            showWorkshopToast(`👗 已切换立绘皮肤：${activeSkin}`);
          } else showWorkshopToast(r?.error || '切换皮肤失败', true);
        });
        return;
      }
      const dlSkinBtn = e.target.closest('[data-ws-dl-skin]');
      if (dlSkinBtn) {
        const skinId = dlSkinBtn.getAttribute('data-ws-dl-skin') || '';
        showWorkshopToast(`正在下载皮肤包 ${skinId}...`);
        void deps.hostApi('/api/skins/download', { method: 'POST', body: JSON.stringify({ skinId, activate: true }) }).then((r) => {
          if (r?.skins) state.skinsStatus = r.skins;
          if (r?.ok && r.config) {
            state.config = withLocalTypo(r.config);
            notifyHostTheme(state.config);
          }
          showWorkshopToast(r?.ok ? `🎉 皮肤包 ${skinId} 下载完成并已自动穿戴！` : `皮肤包下载失败：${r?.skin?.error || ''}`, !r?.ok);
          render();
        });
        return;
      }
      const playSecretBtn = e.target.closest('[data-ws-play-secret]');
      if (playSecretBtn) {
        const lineId = playSecretBtn.getAttribute('data-ws-play-secret') || 'secret-line-1';
        const role = c.voice?.lastRole || 'neon';
        try {
          const a = new Audio(deps.assetUrl ? deps.assetUrl(`/gemineko-audio/voices/${encodeURIComponent(role)}/${encodeURIComponent(lineId)}.mp3?v=0.9`) : `/gemineko-audio/voices/${encodeURIComponent(role)}/${encodeURIComponent(lineId)}.mp3?v=0.9`);
          a.volume = Math.max(0, Math.min(1, Number(c.voice?.volume ?? 0.85)));
          a.play().catch(() => {});
        } catch {}
        return;
      }
      const actPackBtn = e.target.closest('[data-ws-activate]');
      if (actPackBtn) {
        void activatePack(actPackBtn.getAttribute('data-ws-activate'));
        return;
      }
      const instPackBtn = e.target.closest('[data-ws-install-id]');
      if (instPackBtn) {
        void installAndActivate({ packId: instPackBtn.getAttribute('data-ws-install-id') });
        return;
      }
      const uninstBtn = e.target.closest('[data-ws-uninstall]');
      if (uninstBtn) {
        void uninstallPack(uninstBtn.getAttribute('data-ws-uninstall'));
        return;
      }
      const spinnerBtn = e.target.closest('[data-ws-spinner]');
      if (spinnerBtn) {
        const sp = spinnerBtn.getAttribute('data-ws-spinner') || 'role-motif';
        void savePatch({ enabled: true, spinnerStyle: sp });
        return;
      }
      const presetBtn = e.target.closest('[data-ws-preset]');
      if (presetBtn) {
        void savePatch({ enabled: true, preset: presetBtn.getAttribute('data-ws-preset'), activeThemePackId: 'official-gemineko' });
        return;
      }
      const fontPresetBtn = e.target.closest('[data-ws-font-preset]');
      if (fontPresetBtn) {
        const key = fontPresetBtn.getAttribute('data-ws-font-preset');
        const map = { compact: { sidecarFontSize: 12, hostFontScale: 95 }, normal: { sidecarFontSize: 14, hostFontScale: 100 }, comfort: { sidecarFontSize: 16, hostFontScale: 110 }, large: { sidecarFontSize: 18, hostFontScale: 120 } };
        void savePatch({ typography: map[key] || map.normal });
        return;
      }
      const spriteQBtn = e.target.closest('[data-ws-sprite-q]');
      if (spriteQBtn) {
        const q = spriteQBtn.getAttribute('data-ws-sprite-q') || '512';
        writeLocalSpriteQ(q);
        void savePatch({ spriteQuality: q });
        return;
      }
      const dockSideBtn = e.target.closest('[data-ws-dock-side]');
      if (dockSideBtn) {
        const side = dockSideBtn.getAttribute('data-ws-dock-side') === 'right' ? 'right' : 'left';
        const nextDock = writeLocalDock({ ...(c.dock || readLocalDock()), side, position: null });
        void savePatch({ dock: nextDock });
        return;
      }
      const dockLockBtn = e.target.closest('[data-ws-dock-lock]');
      if (dockLockBtn) {
        const curDock = normDockPrefs(c.dock || readLocalDock());
        const nextDock = writeLocalDock({ ...curDock, locked: !curDock.locked });
        void savePatch({ dock: nextDock });
        return;
      }
      const dockResetBtn = e.target.closest('[data-ws-dock-reset]');
      if (dockResetBtn) {
        const curDock = normDockPrefs(c.dock || readLocalDock());
        const nextDock = writeLocalDock({ ...curDock, position: null });
        void savePatch({ dock: nextDock });
        return;
      }
      const eggBtn = e.target.closest('[data-ws-egg]');
      if (eggBtn) {
        void triggerSidecarEgg(eggBtn.getAttribute('data-ws-egg'));
        return;
      }
      const replayBtn = e.target.closest('[data-ws-replay-egg]');
      if (replayBtn) {
        const eggId = replayBtn.getAttribute('data-ws-replay-egg');
        const scope = replayBtn.getAttribute('data-ws-replay-scope');
        if (scope === 'sidecar') {
          deps.onReplaySidecarEgg?.(eggId);
        } else {
          void triggerSidecarEgg('replay-egg', { eggId });
        }
      }
    };

    root.oninput = (e) => {
      const target = e.target;
      const mcField = target?.getAttribute?.('data-ws-mc-input');
      if (mcField) {
        state.mobileDraft[mcField] = String(target.value || '');
        return;
      }
      if (target?.getAttribute?.('data-ws-widget-search') === '1') {
        state.widgetSearchQuery = String(target.value || '');
        if (widgetSearchDebounceTimer) clearTimeout(widgetSearchDebounceTimer);
        widgetSearchDebounceTimer = setTimeout(() => {
          widgetSearchDebounceTimer = null;
          refreshWidgetStoreSearchDom();
        }, 120);
        return;
      }
      if (target.getAttribute('data-ws-voice-vol') === '1') {
        const valEl = root.querySelector('[data-ws-voice-vol-val="1"]');
        if (valEl) valEl.textContent = `${target.value}%`;
        return;
      }
      const typoKey = target?.getAttribute?.('data-ws-typo-range');
      if (typoKey) {
        const num = Number(target.value);
        const valEl = root.querySelector(`[data-ws-typo-val="${typoKey}"]`);
        if (valEl) valEl.textContent = typoKey === 'hostFontScale' ? `${num}%` : `${num}px`;
        const curTypo = state.config?.typography || readLocalTypo() || { sidecarFontSize: 14, hostFontScale: 100 };
        const nextTypo = writeLocalTypo({ ...curTypo, [typoKey]: num }) || curTypo;
        if (state.config) {
          state.config = { ...state.config, typography: nextTypo };
        }
        if (typoKey === 'sidecarFontSize' && state.config) {
          notifyHostTheme(state.config);
        }
        return;
      }
      const dockKey = target?.getAttribute?.('data-ws-dock-range');
      if (!dockKey) return;
      const num = Number(target.value);
      const valEl = root.querySelector(`[data-ws-dock-val="${dockKey}"]`);
      if (valEl) valEl.textContent = dockKey === 'badgeScale' ? `${num}%` : `${num}px`;
      const curDock = state.config?.dock || readLocalDock();
      const nextDock = writeLocalDock({ ...curDock, [dockKey]: num });
      if (state.config && nextDock) {
        state.config = { ...state.config, dock: nextDock };
        if (dockKey === 'sidecarAvatarSize') {
          notifyHostTheme(state.config);
        }
      }
    };

    root.onchange = (e) => {
      const target = e.target;
      if (!target) return;
      if (target.getAttribute('data-ws-tm-year') === '1') {
        const nextYear = Number.parseInt(String(target.value || ''), 10);
        if (Number.isFinite(nextYear) && nextYear >= 1970 && nextYear <= 2100) {
          state.telemetryYear = nextYear;
          void loadTelemetryArchive(false);
        }
        return;
      }
      if (target.getAttribute('data-ws-import-file') === '1' && target.files?.[0]) {
        const reader = new FileReader();
        reader.onload = () => {
          try {
            const parsed = JSON.parse(String(reader.result || ''));
            void installAndActivate({ pack: parsed });
          } catch {
            showWorkshopToast('导入失败：文件不是合法 JSON', true);
          }
        };
        reader.readAsText(target.files[0], 'utf8');
        return;
      }
      const mcBoolKey = target.getAttribute('data-ws-mc-bool');
      if (mcBoolKey) {
        void runMobileConnectAction(`mc-${mcBoolKey}`, '/api/mobile-connect/bridge/config', {
          [mcBoolKey]: Boolean(target.checked),
        }, {
          toast: mcBoolKey === 'bridgeEnabled'
            ? (target.checked ? '✅ 已开启桌面直连桥接' : '⚪ 已停用桌面直连桥接')
            : (target.checked ? '✅ 已允许局域网设备直连' : '🔒 已限制仅本机回环监听'),
        });
        return;
      }
      if (target.getAttribute('data-ws-mc-relay-enabled') === '1') {
        const host = String(root.querySelector('[data-ws-mc-input="host"]')?.value || state.mobileDraft.host || '').trim();
        const port = Number.parseInt(String(root.querySelector('[data-ws-mc-input="port"]')?.value || state.mobileDraft.port || '22'), 10) || 22;
        const username = String(root.querySelector('[data-ws-mc-input="username"]')?.value || state.mobileDraft.username || 'ubuntu').trim() || 'ubuntu';
        const remotePort = Number.parseInt(String(root.querySelector('[data-ws-mc-input="remotePort"]')?.value || state.mobileDraft.remotePort || '28016'), 10) || 28016;
        const hostFingerprint = String(root.querySelector('[data-ws-mc-input="hostFingerprint"]')?.value || state.mobileDraft.hostFingerprint || '').trim();
        const checked = Boolean(target.checked);
        if (checked && !host) {
          target.checked = false;
          showWorkshopToast('请先填写远程服务器公网 IP / 域名后再启用中继', true);
          return;
        }
        void runMobileConnectAction('toggle-relay', '/api/mobile-connect/relay/config', {
          enabled: checked,
          host,
          port,
          username,
          remotePort,
          hostFingerprint,
        }, {
          toast: checked ? '🌐 已启用远程服务器零暴露中继' : '⚪ 已停用远程服务器中继',
        });
        return;
      }
      const field = target.getAttribute('data-ws-field');
      if (field) {
        void savePatch({ [field]: target.value });
        return;
      }
      const boolField = target.getAttribute('data-ws-bool');
      if (boolField) {
        void savePatch({ [boolField]: Boolean(target.checked) });
        return;
      }
      if (target.getAttribute('data-ws-egg-sound') === '1') {
        void savePatch({ easterEggs: { ...(c.easterEggs || {}), soundEnabled: Boolean(target.checked) } });
        return;
      }
      const voiceBoolKey = target.getAttribute('data-ws-voice-bool');
      if (voiceBoolKey) {
        const val = Boolean(target.checked);
        const patch = { voice: { ...(c.voice || {}), [voiceBoolKey]: val } };
        if (voiceBoolKey === 'enabled') patch.easterEggs = { ...(c.easterEggs || {}), soundEnabled: val };
        void savePatch(patch);
        return;
      }
      const updaterBoolKey = target.getAttribute('data-ws-updater-bool');
      if (updaterBoolKey) {
        const val = Boolean(target.checked);
        void savePatch({ updater: { ...(c.updater || { autoCheck: true, autoInstall: false }), [updaterBoolKey]: val } });
        return;
      }
      if (target.getAttribute('data-ws-voice-vol') === '1') {
        void savePatch({ voice: { ...(c.voice || {}), volume: Number((Number(target.value) / 100).toFixed(2)) } });
        return;
      }
      if (target.getAttribute('data-ws-voice-birthday') === '1') {
        void savePatch({ voice: { ...(c.voice || {}), birthday: String(target.value || '').trim() } });
        return;
      }
      const startupKey = target.getAttribute('data-ws-startup');
      if (startupKey) {
        void savePatch({ startup: { ...(c.startup || {}), [startupKey]: Boolean(target.checked) } });
        return;
      }
      const memeKey = target.getAttribute('data-ws-meme');
      if (memeKey) {
        void savePatch({ memes: { ...(c.memes || {}), [memeKey]: Boolean(target.checked) } });
        return;
      }
      const i18nKey = target.getAttribute('data-ws-i18n');
      if (i18nKey) {
        void savePatch({ i18n: { ...(c.i18n || {}), [i18nKey]: target.value } });
        return;
      }
      const wmBool = target.getAttribute('data-ws-wm-bool');
      if (wmBool) {
        void savePatch({ watermark: { ...(c.watermark || {}), [wmBool]: Boolean(target.checked) } });
        return;
      }
      const wmKey = target.getAttribute('data-ws-wm');
      if (wmKey) {
        void savePatch({ watermark: { ...(c.watermark || {}), [wmKey]: target.value } });
        return;
      }
      const wmRange = target.getAttribute('data-ws-wm-range');
      if (wmRange) {
        void savePatch({ watermark: { ...(c.watermark || {}), [wmRange]: Number((Number(target.value) / 100).toFixed(2)) } });
        return;
      }
      const linkKey = target.getAttribute('data-ws-link');
      if (linkKey) {
        void savePatch({ linkages: { ...(c.linkages || {}), [linkKey]: Boolean(target.checked) } });
        return;
      }
      const wbKey = target.getAttribute('data-ws-wb');
      if (wbKey) {
        void savePatch({ workbench: { ...(c.workbench || {}), [wbKey]: Boolean(target.checked) } });
        return;
      }
      const wpKey = target.getAttribute('data-ws-wp');
      if (wpKey) {
        void savePatch({ wallpaper: { ...(c.wallpaper || {}), [wpKey]: target.value } });
        return;
      }
      const rangeKey = target.getAttribute('data-ws-wp-range');
      if (rangeKey) {
        const rawVal = Number(target.value);
        const val = rangeKey === 'blur' ? rawVal : Number((rawVal / 100).toFixed(2));
        void savePatch({ wallpaper: { ...(c.wallpaper || {}), [rangeKey]: val } });
        return;
      }
      const typoKey = target.getAttribute('data-ws-typo-range');
      if (typoKey) {
        void savePatch({ typography: { ...(c.typography || {}), [typoKey]: Number(target.value) } });
        return;
      }
      const dockKey = target.getAttribute('data-ws-dock-range');
      if (dockKey) {
        const nextDock = writeLocalDock({ ...(c.dock || readLocalDock()), [dockKey]: Number(target.value) });
        void savePatch({ dock: nextDock });
      }
    };

    const importCard = document.getElementById('gn-engine-import-card');
    if (importCard) {
      importCard.ondragover = (e) => {
        e.preventDefault();
        importCard.classList.add('is-dragover');
      };
      importCard.ondragleave = () => {
        importCard.classList.remove('is-dragover');
      };
      importCard.ondrop = (e) => {
        e.preventDefault();
        importCard.classList.remove('is-dragover');
        const file = e.dataTransfer?.files?.[0];
        if (file) {
          const reader = new FileReader();
          reader.onload = () => {
            try {
              const parsed = JSON.parse(String(reader.result || ''));
              void installAndActivate({ pack: parsed });
            } catch {
              showWorkshopToast('导入失败：拖入的文件不是有效皮肤文件', true);
            }
          };
          reader.readAsText(file, 'utf8');
          return;
        }
        const droppedText = e.dataTransfer?.getData?.('text/plain') || '';
        if (droppedText.trim()) {
          const inp = root.querySelector('[data-ws-import-smart="1"]');
          if (inp) inp.value = droppedText;
          void installFromSmartInput(droppedText);
        }
      };
    }
  }

  if (isEmbedWorkshop && typeof document !== 'undefined') {
    document.documentElement?.setAttribute('data-gn-embed', 'workshop');
  }

  function setTab(nextTab) {
    const raw = String(nextTab || '').trim().toLowerCase();
    const mapped = raw === 'achievements' ? 'widgets' : raw;
    if (raw === 'achievements') {
      state.widgetFilterSlot = 'character-skin';
    }
    const cleanTab = ALLOWED_TABS.has(mapped) ? mapped : 'store';
    const tabChanged = state.tab !== cleanTab;
    state.tab = cleanTab;
    userClosedManually = false;
    if (!state.open) {
      setOpen(true);
    } else {
      if (tabChanged) pendingCardStagger = true;
      if (state.tab === 'telemetry') {
        void loadTelemetry(false);
      } else if (state.tab === 'mobile') {
        void loadMobileConnectStatus(false);
      }
      syncTelemetryPolling();
      render();
      deps.onWorkshopStateChange?.({ open: state.open, tab: state.tab });
    }
  }

  function setOpen(nextOpen, opts = {}) {
    if (isEmbedWorkshop && !nextOpen) {
      state.open = true;
      try { window.parent?.postMessage({ type: 'gemineko:close-workshop-modal' }, '*'); } catch {}
      return;
    }
    const wasOpen = state.open;
    const next = Boolean(nextOpen);
    if (!next && opts.userAction) {
      userClosedManually = true;
    } else if (next) {
      userClosedManually = false;
    }
    if (next && !wasOpen) {
      captureFocusBeforeOpen();
      pendingFocusEntry = true;
      pendingCardStagger = true;
      if (state.config) {
        syncWorkshopOnboardingFromConfig(state.config);
        onboardingFsm.start();
      }
    }
    state.open = next;
    const root = getRoot();
    const isModal = Boolean(
      isEmbedWorkshop
      || opts.modal
      || root.classList.contains('is-modal')
      || (typeof document !== 'undefined' && document.documentElement?.getAttribute('data-gn-ws-modal') === '1'),
    );
    root.setAttribute('aria-modal', isModal ? 'true' : 'false');
    if (next && !wasOpen && isModal) {
      lockBackgroundScroll();
    } else if (!next && wasOpen) {
      unlockBackgroundScroll();
      cleanupOnboardingRuntime();
    }
    const btn = document.getElementById('gn-workshop-toggle-btn');
    if (btn) btn.classList.toggle('is-active', state.open);
    if (state.open && (!state.config || !state.registry.length)) {
      void loadConfig();
    }
    if (state.open && state.tab === 'telemetry') {
      void loadTelemetry(false);
    } else if (state.open && state.tab === 'mobile') {
      void loadMobileConnectStatus(false);
    }
    syncTelemetryPolling();
    if (state.open && (state.selfUpdatePending || isSelfUpdateActive(state.selfUpdate))) {
      startSelfUpdatePolling();
    }
    render();
    if (!next && wasOpen) {
      restoreFocus();
    }
    deps.onWorkshopStateChange?.({ open: state.open, tab: state.tab });
  }

  if (typeof window !== 'undefined') {
    window.addEventListener('message', (ev) => {
      const msg = ev?.data;
      if (!msg || typeof msg !== 'object') return;
      if (msg.type === 'gemineko:open-workshop' || msg.type === 'gemineko:switch-tab') {
        if (msg.tab === 'hive') {
          setOpen(false);
        } else {
          setTab(msg.tab || 'store');
        }
      } else if (msg.type === 'gemineko:open-telemetry' || msg.type === 'gemineko:open-telemetry-archive') {
        setTab('telemetry');
      }
    });
    if (!keydownTrapBound) {
      keydownTrapBound = true;
      window.addEventListener('keydown', (ev) => {
        if (!state.open) return;
        if (ev.key === 'Tab') {
          trapFocus(ev);
          return;
        }
        if (ev.key === 'Escape' && !ev.isComposing) {
          if (onboardingFsm.getState().spotlightVisible) {
            ev.preventDefault();
            onboardingFsm.skip();
            return;
          }
          if (isEmbedWorkshop) {
            try { window.parent?.postMessage({ type: 'gemineko:close-workshop-modal' }, '*'); } catch {}
          } else {
            const rootEl = document.getElementById('gn-theme-workshop');
            if (rootEl && (rootEl.contains(document.activeElement) || rootEl.getAttribute('aria-modal') === 'true')) {
              ev.preventDefault();
              setOpen(false, { userAction: true });
            }
          }
        }
      });
    }
  }

  function applyHostNavigationEvent(ev) {
    if (ev.type === 'open-telemetry-archive') {
      setTab('telemetry');
      return;
    }
    if (ev.tab === 'hive') {
      setOpen(false);
    } else if (ev.tab === 'achievements') {
      setTab('achievements');
    } else if (ev.tab && ALLOWED_TABS.has(ev.tab)) {
      setTab(ev.tab);
    } else {
      setOpen(true);
    }
  }

  async function pollEvents() {
    try {
      const data = await deps.hostApi('/api/theme/event');
      if (data?.ok && data.seq > state.lastEventSeq && data.latest) {
        const prev = state.lastEventSeq;
        state.lastEventSeq = data.seq;
        const ev = data.latest;
        const isNavEvt = (ev.type === 'open-workshop' || ev.type === 'open-telemetry-archive') && ev.source === 'host';
        if (prev > 0) {
          if (ev.type === 'hive-poke-burst' && ev.source === 'host') {
            deps.sidecarBanner('💥 主对话区捅了基米窝！5 位哈基米全员集结欢呼喵~');
          } else if (isNavEvt) {
            applyHostNavigationEvent(ev);
          }
        } else if (isNavEvt && (!ev.ts || (Date.now() - Number(ev.ts)) <= 10000)) {
          // 首次挂载 iframe 时，自动消费主窗口 10 秒内发出的跳转指令，防止新开侧栏被忽略
          applyHostNavigationEvent(ev);
        }
      }
    } catch {}
  }

  function syncExternalTypography(typo) {
    if (!typo || typeof typo !== 'object') return;
    const clean = writeLocalTypo({ ...(state.config?.typography || readLocalTypo() || { sidecarFontSize: 14, hostFontScale: 100 }), ...typo });
    if (state.config && clean) {
      state.config = { ...state.config, typography: clean };
    }
    const root = document.getElementById('gn-theme-workshop');
    if (root && !root.classList.contains('hidden') && clean) {
      const sRange = root.querySelector('[data-ws-typo-range="sidecarFontSize"]');
      const sVal = root.querySelector('[data-ws-typo-val="sidecarFontSize"]');
      if (sRange) sRange.value = String(clean.sidecarFontSize);
      if (sVal) sVal.textContent = `${clean.sidecarFontSize}px`;
      const hRange = root.querySelector('[data-ws-typo-range="hostFontScale"]');
      const hVal = root.querySelector('[data-ws-typo-val="hostFontScale"]');
      if (hRange) hRange.value = String(clean.hostFontScale);
      if (hVal) hVal.textContent = `${clean.hostFontScale}%`;
    }
  }

  function syncExternalConfig(extCfg) {
    if (!extCfg || typeof extCfg !== 'object') return;
    state.config = withLocalTypo(extCfg, state.config?.typography, state.config?.spriteQuality, state.config?.dock);
    syncWorkshopOnboardingFromConfig(state.config);
    if (state.open && onboardingFsm.getState().state === ONBOARDING_STATES.IDLE) {
      onboardingFsm.start();
    }
    if (!state.open) return;
    const root = document.getElementById('gn-theme-workshop');
    if (root && !root.classList.contains('hidden')) {
      const ae = document.activeElement;
      if (ae && root.contains(ae) && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA' || ae.tagName === 'SELECT')) {
        return;
      }
      render();
    }
  }

  function syncSelfUpdateStatus(st, opts = {}) {
    if (!st || typeof st !== 'object') return;
    selfUpdatePollSeq += 1;
    selfUpdateConsecutiveFailures = 0;
    const prev = state.selfUpdate;
    const wasActive = state.selfUpdatePending || isSelfUpdateActive(prev);
    const nextSt = prev?.state === 'restarting' && st.state === 'idle'
      ? resolveRestartedIdleStatus(prev, st)
      : { ...(prev || {}), ...st };
    state.selfUpdate = nextSt;
    state.selfUpdatePending = isSelfUpdateActive(nextSt);
    if (nextSt.state === 'restarting') {
      if (!selfUpdateRestartSince) selfUpdateRestartSince = Date.now();
    } else {
      selfUpdateRestartSince = 0;
    }
    if (state.selfUpdatePending) {
      if (opts?.allowPolling !== false && state.open) {
        startSelfUpdatePolling();
      }
    } else {
      stopSelfUpdatePolling();
      if (wasActive) applySelfUpdateTerminalToast(state.selfUpdate);
    }
    if (state.open) render();
  }

  return {
    isOpen: () => state.open,
    getTab: () => state.tab,
    hasUserClosed: () => userClosedManually,
    getOnboardingState: () => onboardingFsm.getState(),
    setOpen,
    setTab,
    toggle: () => setOpen(!state.open, { userAction: true }),
    destroy: cleanupOnboardingRuntime,
    loadConfig,
    pollEvents,
    triggerSidecarEgg,
    triggerAlchemy,
    syncExternalTypography,
    syncExternalConfig,
    syncSelfUpdateStatus,
  };
}
