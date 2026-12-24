/**
 * @file Antigravity 主窗口 5 角色情境语音、关键词接话、时间/节日提醒与成就播报引擎（CDP 宿主侧注入，零占 dist/gemineko-hive.js 包体）。
 * 同时导出纯函数调度器 createVoiceScheduler，供 Node 单元测试直接断言 90 秒节流、10 分钟关键词冷却、四态门禁等核心逻辑。
 */

import { buildQuotaContextMonitorSnippet } from '../theme/quota-context-monitor.mjs';
import { buildHostAudioHelpersSnippet } from './theme/audio-engine-helpers.mjs';

export const GLOBAL_PASSIVE_COOLDOWN_MS = 90_000;
export const KEYWORD_GROUP_COOLDOWN_MS = 600_000;
export const HYDRATE_INTERVAL_MS = 7_200_000;
export const LONG_THINKING_MS = 60_000;

/**
 * 判断本地时间是否处于深夜降音量时段（23:00–05:00）。
 * @param {Date} [nowDate]
 * @returns {boolean}
 */
export function isLateNightHour(nowDate = new Date()) {
  const h = nowDate instanceof Date ? nowDate.getHours() : new Date(nowDate).getHours();
  return h >= 23 || h < 5;
}

/**
 * 匹配发送消息中的关键词组。
 * @param {string} text
 * @param {Array<{ id: string, groupKey: string, patterns: string[] }>} rules
 */
export function matchKeywordRule(text = '', rules = []) {
  const s = String(text || '').trim();
  if (!s) return null;
  const low = s.toLowerCase();
  for (const rule of rules) {
    if (!rule || !Array.isArray(rule.patterns)) continue;
    if (rule.patterns.some((pat) => pat && low.includes(String(pat).toLowerCase()))) {
      return rule;
    }
  }
  return null;
}

/**
 * 计算当天命中的节日或周末/周一语音 ID（如有）。
 * @param {Date} nowDate
 * @param {string} birthdayMmDd
 * @param {{ solar?: Record<string,string>, lunarByYear?: Record<string,Record<string,string>> }} festivalDates
 * @returns {string}
 */
export function resolveTimeFestivalVoiceId(nowDate = new Date(), birthdayMmDd = '', festivalDates = {}) {
  const yyyy = String(nowDate.getFullYear());
  const mm = String(nowDate.getMonth() + 1).padStart(2, '0');
  const dd = String(nowDate.getDate()).padStart(2, '0');
  const mmdd = `${mm}-${dd}`;
  if (birthdayMmDd && birthdayMmDd === mmdd) return 'fest-birthday';
  const lunarMap = festivalDates?.lunarByYear?.[yyyy] || {};
  if (lunarMap[mmdd]) return lunarMap[mmdd];
  const solarMap = festivalDates?.solar || {};
  if (solarMap[mmdd]) return solarMap[mmdd];
  const day = nowDate.getDay();
  const hour = nowDate.getHours();
  const minute = nowDate.getMinutes();
  if (day === 5 && (hour > 17 || (hour === 17 && minute >= 30))) return 'time-friday';
  if (day === 1 && hour >= 8 && hour < 12) return 'time-monday';
  return '';
}

/**
 * 解析当前生效的语音单控件包（voice-pack）模式、社区 HTTPS 远程音频源与音量缩放。
 * @param {any} cfg
 * @returns {{ renderer: string, audioBaseUrl: string, volumeScale: number }}
 */
export function resolveVoicePackMode(cfg = {}) {
  const pack = cfg?.activeWidgetPacks?.['voice-pack'];
  const rawId = String(pack?.id || cfg?.widgetSlots?.['voice-pack'] || '').trim().toLowerCase();
  let renderer = 'full-cast';
  if (rawId === 'native') {
    renderer = 'native';
  } else if (pack && typeof pack.renderer === 'string' && pack.renderer) {
    renderer = pack.renderer;
  } else if (rawId === 'official-vp-interactive-only') {
    renderer = 'interactive-only';
  } else if (rawId === 'official-vp-subtitle-only') {
    renderer = 'subtitle-only';
  }
  const rawUrl = typeof pack?.options?.audioBaseUrl === 'string' ? pack.options.audioBaseUrl.trim() : '';
  const audioBaseUrl = /^https:\/\/[^@\s]{3,212}$/i.test(rawUrl) ? rawUrl.replace(/\/+$/, '') : '';
  const rawScale = Number(pack?.options?.volumeScale);
  const volumeScale = Number.isFinite(rawScale) ? Math.max(0.1, Math.min(1.5, rawScale)) : 1;
  return { renderer, audioBaseUrl, volumeScale };
}

/**
 * 创建可单测的语音播放调度纯决策器（节流、关键词冷却、静默门禁、音量与双语字幕）。
 */
export function createVoiceScheduler({
  linesMap = {},
  nowFn = () => Date.now(),
  isSwarmVisibleFn = () => false,
} = {}) {
  let lastPassiveAt = -Infinity;
  const keywordLastAt = new Map();

  function evaluate({
    cfg = {},
    triggerKind = 'event', // 'event' | 'easterEgg' | 'keyword' | 'time' | 'achievement' | 'swarm' | 'startup'
    role = 'neon',
    voiceId = '',
    groupKey = '',
    isEnglish = false,
    bypassCooldown = false,
    nowMs = nowFn(),
    nowDate = new Date(nowMs),
  } = {}) {
    if (cfg?.enabled === false || cfg?.focusMode === true) {
      return { allow: false, playAudio: false, showSubtitle: false, reason: 'focus-or-disabled' };
    }
    const vp = resolveVoicePackMode(cfg);
    if (vp.renderer === 'native') {
      return { allow: false, playAudio: false, showSubtitle: false, reason: 'voice-pack-native' };
    }
    if (triggerKind === 'swarm' && !isSwarmVisibleFn()) {
      return { allow: false, playAudio: false, showSubtitle: false, reason: 'swarm-hidden' };
    }

    const isPassive = triggerKind === 'event' || triggerKind === 'time' || triggerKind === 'swarm';
    if (vp.renderer === 'interactive-only' && isPassive) {
      return { allow: false, playAudio: false, showSubtitle: false, reason: 'voice-pack-interactive-only' };
    }
    if (isPassive && !bypassCooldown && nowMs - lastPassiveAt < GLOBAL_PASSIVE_COOLDOWN_MS) {
      return { allow: false, playAudio: false, showSubtitle: false, reason: 'global-cooldown' };
    }

    if (triggerKind === 'keyword' && groupKey) {
      const prevKwAt = keywordLastAt.get(groupKey) ?? -Infinity;
      if (!bypassCooldown && nowMs - prevKwAt < KEYWORD_GROUP_COOLDOWN_MS) {
        return { allow: false, playAudio: false, showSubtitle: false, reason: 'keyword-cooldown' };
      }
    }

    const entry = linesMap[voiceId];
    if (!entry) {
      return { allow: false, playAudio: false, showSubtitle: false, reason: 'missing-line' };
    }
    const safeRole = entry.roles?.[role] ? role : 'neon';
    const lineObj = entry.roles?.[safeRole] || entry.roles?.neon;
    if (!lineObj) {
      return { allow: false, playAudio: false, showSubtitle: false, reason: 'missing-role-line' };
    }

    if (isPassive && !bypassCooldown) {
      lastPassiveAt = nowMs;
    }
    if (triggerKind === 'keyword' && groupKey && !bypassCooldown) {
      keywordLastAt.set(groupKey, nowMs);
    }

    const voiceCfg = cfg.voice || {};
    const masterSoundOn = cfg.easterEggs?.soundEnabled !== false && voiceCfg.enabled !== false;
    let categoryOn = true;
    if (triggerKind === 'easterEgg') categoryOn = voiceCfg.easterEggs !== false;
    else if (triggerKind === 'event') categoryOn = voiceCfg.events !== false;
    else if (triggerKind === 'time' || triggerKind === 'achievement') categoryOn = voiceCfg.timeAndAchievements !== false;
    else if (triggerKind === 'swarm') categoryOn = voiceCfg.swarm !== false;
    else if (triggerKind === 'startup') categoryOn = voiceCfg.startup !== false;

    const rawVol = Number.isFinite(Number(voiceCfg.volume)) ? Math.max(0, Math.min(1, Number(voiceCfg.volume))) : 0.85;
    const nightFactor = isLateNightHour(nowDate) ? 0.45 : 1;
    const effectiveVolume = Number(Math.max(0, Math.min(1, rawVol * nightFactor * vp.volumeScale)).toFixed(2));
    const playAudio = vp.renderer === 'subtitle-only' ? false : Boolean(masterSoundOn && categoryOn && effectiveVolume > 0);
    const subtitle = isEnglish ? (lineObj.en || lineObj.zh) : lineObj.zh;
    const audioPath = vp.audioBaseUrl
      ? `${vp.audioBaseUrl}/${safeRole}/${encodeURIComponent(voiceId)}.mp3`
      : `/gemineko-audio/voices/${safeRole}/${encodeURIComponent(voiceId)}.mp3`;

    return {
      allow: true,
      playAudio,
      showSubtitle: true,
      volume: effectiveVolume,
      role: safeRole,
      voiceId,
      subtitle,
      audioPath,
      reason: playAudio ? 'ok' : (vp.renderer === 'subtitle-only' ? 'voice-pack-subtitle-only' : 'muted-subtitle-only'),
    };
  }

  function reset() {
    lastPassiveAt = -Infinity;
    keywordLastAt.clear();
  }

  return { evaluate, reset };
}

/**
 * 5 角色「点击摸头」短促反应语库（每角色 3 条，与 assets/audio/headpat/<role>-<1|2|3>.mp3 一一对应）。
 * Gemini 三猫娘为惬意猫叫，Claude 与 GPT 为符合各自人设的非猫叫专属反应。
 */
export const HEADPAT_LINES = {
  neon: [
    { zh: '喵呜~ 呼噜噜……', en: 'Mew~ purrrr...' },
    { zh: '嗯喵~ 好舒服喵~', en: 'Mmm-meow~ that feels so cozy~' },
    { zh: '喵~ 再摸一下嘛~', en: 'Meow~ one more headpat please~' },
  ],
  hydrogen: [
    { zh: '喵哇~ 好舒服呀！', en: 'Myaa~ that feels amazing!' },
    { zh: '呼噜噜~ 元气满格喵！', en: 'Purrrr~ energy bar 100% full, meow!' },
    { zh: '呜喵~ 耳朵都要揉软啦！', en: 'Nyaa~ my ears are melting!' },
  ],
  carbon: [
    { zh: '唔喵……哼，就摸一下。', en: 'Mrr-nya... hmph, just one pat.' },
    { zh: '呼噜……别、别太得意了喵。', en: 'Purr... d-don\'t get carried away, meow.' },
    { zh: '喵呜……仅限三秒钟。', en: 'Mew... three seconds max.' },
  ],
  claude: [
    { zh: '……别把蝴蝶结弄歪了。', en: '...Don\'t mess up my ribbon.' },
    { zh: '嗯……真拿你没办法。', en: 'Mm... I really can\'t with you.' },
    { zh: '好啦，就允许摸一下。', en: 'Alright, just one gentle pat.' },
  ],
  gpt: [
    { zh: '咳，龙角可别乱揉~', en: 'Ahem, easy on the dragon horns~' },
    { zh: '唔嗯……勉强准你摸一下~', en: 'Mmm... I\'ll allow one pat~' },
    { zh: '哼，看你这么诚恳，准了~', en: 'Hmph, since you\'re so earnest, granted~' },
  ],
};

/**
 * 为指定角色随机抽取一条不与上一次连续重复的摸头变体序号（1..3）。
 * @param {string} role
 * @param {Record<string, number>} [lastByRole]
 * @param {() => number} [rng]
 * @returns {number}
 */
export function pickHeadpatVariant(role = 'neon', lastByRole = null, rng = Math.random) {
  const safeRole = HEADPAT_LINES[role] ? role : 'neon';
  const count = HEADPAT_LINES[safeRole].length;
  const prev = lastByRole && typeof lastByRole === 'object' ? Number(lastByRole[safeRole] || 0) : 0;
  const candidates = [];
  for (let i = 1; i <= count; i += 1) {
    if (i !== prev) candidates.push(i);
  }
  const pool = candidates.length > 0 ? candidates : [1];
  const r = typeof rng === 'function' ? rng() : Math.random();
  const safeR = Number.isFinite(r) ? Math.max(0, Math.min(0.999999, r)) : 0;
  const picked = pool[Math.floor(safeR * pool.length)] || 1;
  if (lastByRole && typeof lastByRole === 'object') {
    lastByRole[safeRole] = picked;
  }
  return picked;
}

/**
 * 裁决一次「点击摸头」的语音播放参数、字幕与门禁状态（纯函数，可直接用于单测与宿主注入）。
 * @param {any} cfg
 * @param {{ role?: string, variant?: number, nowDate?: Date, isEnglish?: boolean, isSpinosaurusActive?: boolean, isParadeBurst?: boolean }} [opts]
 */
export function resolveHeadpatPlayback(cfg = {}, opts = {}) {
  const safeRole = HEADPAT_LINES[opts.role] ? opts.role : 'neon';
  const list = HEADPAT_LINES[safeRole];
  const rawVariant = Number(opts.variant);
  const variant = Number.isFinite(rawVariant) && rawVariant >= 1 && rawVariant <= list.length ? Math.round(rawVariant) : 1;
  const lineObj = list[variant - 1] || list[0];
  const subtitle = opts.isEnglish ? (lineObj.en || lineObj.zh) : lineObj.zh;
  const audioPath = `/gemineko-audio/headpat/${safeRole}-${variant}.mp3`;

  if (cfg?.enabled === false || cfg?.focusMode === true) {
    return { allow: false, shouldPlayAudio: false, volume: 0, role: safeRole, variant, subtitle, audioPath, reason: 'focus-or-disabled' };
  }
  if (opts.isSpinosaurusActive) {
    return { allow: false, shouldPlayAudio: false, volume: 0, role: safeRole, variant, subtitle, audioPath, reason: 'spinosaurus-active' };
  }
  if (opts.isParadeBurst) {
    return { allow: false, shouldPlayAudio: false, volume: 0, role: safeRole, variant, subtitle, audioPath, reason: 'parade-burst' };
  }

  const vp = resolveVoicePackMode(cfg);
  if (vp.renderer === 'native') {
    return { allow: true, shouldPlayAudio: false, volume: 0, role: safeRole, variant, subtitle, audioPath, reason: 'voice-pack-native' };
  }

  const voiceCfg = cfg?.voice || {};
  const masterSoundOn = cfg?.easterEggs?.soundEnabled !== false && voiceCfg.enabled !== false;
  const rawVol = Number.isFinite(Number(voiceCfg.volume)) ? Math.max(0, Math.min(1, Number(voiceCfg.volume))) : 0.85;
  const nightFactor = isLateNightHour(opts.nowDate || new Date()) ? 0.45 : 1;
  const volume = Number(Math.max(0, Math.min(1, rawVol * nightFactor * vp.volumeScale)).toFixed(2));
  const shouldPlayAudio = vp.renderer === 'subtitle-only' ? false : Boolean(masterSoundOn && volume > 0);
  const reason = shouldPlayAudio
    ? 'ok'
    : (vp.renderer === 'subtitle-only' ? 'voice-pack-subtitle-only' : 'muted-subtitle-only');

  return { allow: true, shouldPlayAudio, volume, role: safeRole, variant, subtitle, audioPath, reason };
}

export function formatVoiceDownloadErrorSummary(rawError) {
  const cleaned = String(rawError || '')
    .replace(/([a-zA-Z][a-zA-Z0-9+.-]*:\/\/)([^\s/@:]+):([^\s/@]*)@/g, '$1***:***@')
    .replace(/([a-zA-Z][a-zA-Z0-9+.-]*:\/\/)([^\s/@]+)@/g, '$1***@')
    .replace(/[\r\n\t\s]+/g, ' ')
    .trim();
  if (!cleaned) {
    return { shortText: '', tooltipText: '' };
  }
  const tooltipText = cleaned.length > 160 ? cleaned.slice(0, 157) + '...' : cleaned;
  const shortText = cleaned.length > 44 ? cleaned.slice(0, 41) + '...' : cleaned;
  return { shortText, tooltipText };
}

/**
 * 构造注入 Antigravity 主窗口 Renderer 的语音与成就监听引擎片段。
 * @returns {string}
 */
export function buildHostVoiceRuntimeSnippet() {
  const quotaContextHelpers = buildQuotaContextMonitorSnippet();
  const audioHelpersSnippet = buildHostAudioHelpersSnippet();
  return `
  function initHostVoiceRuntime(ctx) {
    const VOICE_COOLDOWN_MS = ${GLOBAL_PASSIVE_COOLDOWN_MS};
    const KEYWORD_COOLDOWN_MS = ${KEYWORD_GROUP_COOLDOWN_MS};
    const HYDRATE_MS = ${HYDRATE_INTERVAL_MS};
    const LONG_THINK_MS = ${LONG_THINKING_MS};
    const STORAGE_KEY = 'gemineko_voice_runtime_v1';
    const QUOTA_STORAGE_KEY = 'gemineko_quota_context_state_v2';
    const LEGACY_QUOTA_STORAGE_KEY = 'gemineko_quota_context_state_v1';
    const DOWNLOAD_BAR_ID = 'gemineko-voice-download-alert';

    ${quotaContextHelpers}
${audioHelpersSnippet}
    const audioHelpers = (window.__GEMINEKO_AUDIO_HELPERS__ || createGkAudioHelpers()).retain('host-voice-runtime');

    const resolveVoicePackMode = ${resolveVoicePackMode.toString()};
    const isLateNightHour = ${isLateNightHour.toString()};
    const HEADPAT_LINES = ${JSON.stringify(HEADPAT_LINES)};
    const pickHeadpatVariant = ${pickHeadpatVariant.toString()};
    const resolveHeadpatPlayback = ${resolveHeadpatPlayback.toString()};
    const formatVoiceDownloadErrorSummary = ${formatVoiceDownloadErrorSummary.toString()};
    const lastHeadpatVariantByRole = {};

    let cfg = ctx.initialConfig && typeof ctx.initialConfig === 'object' ? ctx.initialConfig : {};
    audioHelpers.syncConfig(cfg);
    let stopped = false;
    let catalog = null;
    let activeRole = String(cfg.voice?.lastRole || 'neon');
    let lastErrorSeq = '';
    let lastTurnSig = '';
    let lastAskActive = false;
    let lastActivitySnapshot = null;
    let latestQuotaContext = {
      contextRatio: 0,
      contextPct: 0,
      contextSource: 'none',
      quotaGroup: 'gemini',
      planTier: 'unknown',
      aiCredits: null,
      quotaState: 'ok',
      quotaRemainingPct: null,
      quotaLimitWindow: 'unknown',
      quotaResetAtMs: 0,
      quotaSource: 'none',
      fiveHourRemainingPct: null,
      weeklyRemainingPct: null,
      fiveHourResetAtMs: 0,
      weeklyResetAtMs: 0,
      bottleneck: 'unknown',
      groups: null,
      observedAtMs: 0,
      synced: false,
    };
    let lastDomQuotaSnapshot = null;
    let lastReportedQuotaSig = '';
    let lastReportedQuotaAt = 0;
    let persistedQuotaInit = null;
    let lastPersistedQuotaJson = '';
    try {
      // 清理 v1 旧键（历史版本曾因设置页静态说明文案误将剩余配额持久化为 0%）
      try { localStorage.removeItem(LEGACY_QUOTA_STORAGE_KEY); } catch {}
      const rawInit = localStorage.getItem(QUOTA_STORAGE_KEY) || '';
      if (rawInit) {
        lastPersistedQuotaJson = rawInit;
        persistedQuotaInit = JSON.parse(rawInit);
      }
    } catch {}
    const quotaContextEval = createContextQuotaEvaluator({
      contextWarnRatio: 0.85,
      contextResetRatio: 0.65,
      quotaLowPct: 20,
      quotaResetPct: 80,
      initialPersisted: persistedQuotaInit,
    });
    let longThinkFiredKey = '';
    let prevActive = false;
    let activeStartMs = 0;
    let activeSessionStartMs = Date.now();
    let lastHydrateAt = Date.now();
    let activityBaselineSynced = false;
    const CLIENT_ID = 'host-' + Math.random().toString(36).slice(2, 10);
    let lastPassiveAt = -Infinity;
    let currentAudio = null;
    let currentAudioPoolHandle = null;
    let currentDuckToken = null;
    let currentVoiceUntrack = null;
    let currentExternalStop = null;
    let isSpeaking = false;
    let speechToken = 0;
    let pendingNext = null;
    let finishTimer = null;
    let gapTimer = null;
    let timers = new Set();
    let intervals = new Set();
    let quotaClickTimer1 = null;
    let quotaClickTimer2 = null;
    const keywordCooldowns = new Map();
    const seenBubbleSigs = new Set();
    const MAX_SEEN_BUBBLE_SIGS = 128;

    function rememberBubbleSig(sig) {
      if (!sig) return;
      if (seenBubbleSigs.has(sig)) seenBubbleSigs.delete(sig);
      seenBubbleSigs.add(sig);
      while (seenBubbleSigs.size > MAX_SEEN_BUBBLE_SIGS) {
        const oldest = seenBubbleSigs.values().next().value;
        if (oldest === undefined) break;
        seenBubbleSigs.delete(oldest);
      }
    }

    function setManagedTimeout(fn, ms) {
      const id = setTimeout(() => {
        timers.delete(id);
        if (!stopped) fn();
      }, ms);
      timers.add(id);
      return id;
    }

    function readDailyMarks() {
      try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}') || {}; } catch { return {}; }
    }
    function writeDailyMarks(obj) {
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(obj)); } catch {}
    }

    function persistQuotaContextState() {
      try {
        const nextJson = JSON.stringify(quotaContextEval.serializeState());
        if (nextJson !== lastPersistedQuotaJson) {
          localStorage.setItem(QUOTA_STORAGE_KEY, nextJson);
          lastPersistedQuotaJson = nextJson;
        }
      } catch {}
    }

    function isOwnInjectedNode(el) {
      if (!el || !el.closest) return false;
      return Boolean(el.closest('#gemineko-cdp-composer-dock, #gemineko-home-right-workshop, #gemineko-meme-picker-pop, #gemineko-reasoning-pill-trigger, #gemineko-model-selector-pop, #gemineko-reasoning-slider-pop, #gemineko-telemetry-deck-trigger, #gemineko-telemetry-deck-panel, #gemineko-telemetry-home-bridge, #gemineko-telemetry-chrono-hud, #gemineko-telemetry-archive-drawer, [data-gk-mr-injected="1"], [data-gk-td-injected="1"]'));
    }

    function scanHostContextIndicator() {
      if (isHomePageView()) return null;
      try {
        const composer = document.querySelector('.surface-composer-card, .surface-composer, #antigravity\\\\.agentSidePanelInputBox, form');
        const scopes = [];
        if (composer) scopes.push(composer);
        const dialogs = document.querySelectorAll('[role="dialog"], [data-radix-popper-content-wrapper], [role="tooltip"]');
        for (let d = 0; d < dialogs.length; d += 1) {
          if (!isOwnInjectedNode(dialogs[d])) scopes.push(dialogs[d]);
        }
        for (let s = 0; s < scopes.length; s += 1) {
          const root = scopes[s];
          const nodes = root.querySelectorAll('button, [role="button"], [role="progressbar"], [aria-label], [title], [data-testid="context-usage-indicator"], [data-testid="context-usage-panel"]');
          for (let i = 0; i < nodes.length; i += 1) {
            const el = nodes[i];
            if (!el || isOwnInjectedNode(el)) continue;
            const label = String((el.getAttribute && (el.getAttribute('aria-label') || el.getAttribute('title'))) || '');
            const roleAttr = el.getAttribute && el.getAttribute('role');
            if (roleAttr === 'progressbar' && /context|上下文|记忆|記憶|window/i.test(label || root.textContent || '')) {
              const vNow = Number(el.getAttribute('aria-valuenow'));
              const vMax = Number(el.getAttribute('aria-valuemax')) || 100;
              if (Number.isFinite(vNow) && vMax > 0 && vNow >= 0) {
                const ratio = Number(Math.max(0, Math.min(1, vNow / vMax)).toFixed(2));
                return { ratio, pct: Math.round(ratio * 100), usedTokens: 0, limitTokens: 0, source: 'dom-indicator' };
              }
            }
            const txt = String(el.textContent || '').trim();
            const probe = (label + ' ' + (txt.length <= 80 ? txt : '')).trim();
            if (!probe) continue;
            const parsed = parseContextIndicatorText(probe);
            if (parsed) return parsed;
          }
        }
      } catch {}
      return null;
    }

    function isSettingsOrUsageRoute() {
      try {
        const route = String((window.location?.pathname || '') + ' ' + (window.location?.hash || ''));
        return /(?:settings|usage|billing|quota|plan|account)/i.test(route);
      } catch {
        return false;
      }
    }

    function scanHostQuotaPanel() {
      try {
        const sel = '[role="dialog"], [data-radix-popper-content-wrapper], [role="menu"], [data-testid*="settings" i], [data-testid*="usage" i], [data-testid="model-quota-panel"], [data-testid="context-usage-panel"]';
        const candidates = Array.from(document.querySelectorAll(sel));
        if (isSettingsOrUsageRoute() && !document.querySelector('[data-testid="conversation-view"]')) {
          const mainEl = document.querySelector('main');
          if (mainEl && !isOwnInjectedNode(mainEl)) candidates.push(mainEl);
        }
        for (let i = 0; i < candidates.length; i += 1) {
          const el = candidates[i];
          if (!el || !el.isConnected || isOwnInjectedNode(el)) continue;
          if (el.hidden || el.getAttribute?.('aria-hidden') === 'true') continue;
          if (el.matches?.('[data-testid="conversation-view"]') || el.querySelector?.('[data-testid="conversation-view"]')) continue;
          // 优先 innerText 保留块级换行，防止整页粘成单行导致分组标题失效与文案误判
          const raw = String((typeof el.innerText === 'string' && el.innerText.trim()) ? el.innerText : (el.textContent || ''));
          if (raw.length < 24 || raw.length > 14000) continue;
          if (!/(?:Models\\s*&\\s*Usage|Model\\s+Quota|Weekly\\s+Limit|Five\\s+Hour\\s+Limit|5[\\s-]?hour\\s+limit|Your\\s+plan:|Available\\s+AI\\s+credits|\\bUsage\\b[\\s\\S]{0,160}\\d{1,3}(?:\\.\\d+)?\\s*%\\s*left\\b|(?:Gemini\\s+Models|Claude\\s+and\\s+GPT\\s+models|Orchestrator)[\\s\\S]{0,120}\\d{1,3}(?:\\.\\d+)?\\s*%\\s*(?:left|remaining)|模型与配额|模型与用量|模型与猫粮配额|模型配额|每周剩余|本周剩余|每周限额|每周上限|5\\s*小时剩余|5\\s*小时限额|5\\s*小时上限|五小时限额|当前方案：|当前猫窝方案：|您的方案[:：]|您的计划[:：]|当前计划[:：]|可用\\s*AI\\s*(?:额度|积分|点数)[:：]|(?:用量|Gemini\\s*模型|Claude\\s*(?:与|和|&)\\s*GPT\\s*模型|编排器)[\\s\\S]{0,140}(?:剩余\\s*\\d{1,3}(?:\\.\\d+)?\\s*%|\\d{1,3}(?:\\.\\d+)?\\s*%\\s*剩余))/i.test(raw)) {
            continue;
          }
          const snap = parseQuotaPanelSnapshot(raw, Date.now());
          if (snap) return snap;
        }
      } catch {}
      return null;
    }

    function isValidFinitePct(v) {
      return v !== null && v !== undefined && v !== '' && Number.isFinite(Number(v));
    }

    function reportQuotaSnapshotToSidecar(snap, activeGroup) {
      if (stopped || !ctx?.server || !snap || typeof snap !== 'object') return;
      const groups = snap.groups && typeof snap.groups === 'object' ? snap.groups : {};
      const groupKeys = Object.keys(groups);
      const hasValidGroup = groupKeys.some((k) => {
        const g = groups[k];
        return Boolean(
          g && (
            isValidFinitePct(g.effectiveRemainingPct) ||
            isValidFinitePct(g.fiveHourRemainingPct) ||
            isValidFinitePct(g.weeklyRemainingPct)
          )
        );
      });
      const hasMeta = (snap.planTier && snap.planTier !== 'unknown') || (snap.aiCredits !== null && snap.aiCredits !== undefined && snap.aiCredits !== '');
      if (!hasValidGroup && !hasMeta) return;
      const now = Date.now();
      const sig = JSON.stringify({
        planTier: snap.planTier || 'unknown',
        aiCredits: snap.aiCredits ?? null,
        groups,
      });
      if (sig === lastReportedQuotaSig && now - lastReportedQuotaAt < 60_000) return;
      lastReportedQuotaSig = sig;
      lastReportedQuotaAt = now;
      const primaryPool = groups[activeGroup] || groups.gemini || groups.default || (groupKeys[0] ? groups[groupKeys[0]] : null);
      try {
        const headers = { 'Content-Type': 'application/json' };
        if (ctx.sideToken) headers['X-Sidecar-Token'] = ctx.sideToken;
        fetch(ctx.server + '/api/telemetry/quota-snapshot', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            observedAtMs: Number(snap.observedAtMs) || now,
            planTier: snap.planTier || 'unknown',
            aiCredits: snap.aiCredits ?? null,
            activeGroup: activeGroup || 'gemini',
            groups,
            effectiveRemainingPct: isValidFinitePct(primaryPool?.effectiveRemainingPct) ? Number(primaryPool.effectiveRemainingPct) : null,
            fiveHourRemainingPct: isValidFinitePct(primaryPool?.fiveHourRemainingPct) ? Number(primaryPool.fiveHourRemainingPct) : null,
            weeklyRemainingPct: isValidFinitePct(primaryPool?.weeklyRemainingPct) ? Number(primaryPool.weeklyRemainingPct) : null,
            resetAtMs: Number(primaryPool?.resetAtMs) || 0,
            source: snap.source || 'dom-panel',
          }),
        }).catch(() => {});
      } catch {}
    }

    function evaluateAndDispatchQuotaContext(activity, { allowSpeak = true } = {}) {
      const domContext = scanHostContextIndicator();
      const domQuota = scanHostQuotaPanel();
      if (domQuota && typeof domQuota === 'object') {
        const prevGroups = lastDomQuotaSnapshot?.groups && typeof lastDomQuotaSnapshot.groups === 'object' ? lastDomQuotaSnapshot.groups : {};
        const mergedGroups = { ...prevGroups, ...(domQuota.groups || {}) };
        lastDomQuotaSnapshot = {
          observedAtMs: Number(domQuota.observedAtMs) || Date.now(),
          planTier: (domQuota.planTier && domQuota.planTier !== 'unknown') ? domQuota.planTier : (lastDomQuotaSnapshot?.planTier || 'unknown'),
          aiCredits: domQuota.aiCredits !== undefined && domQuota.aiCredits !== null ? domQuota.aiCredits : (lastDomQuotaSnapshot?.aiCredits ?? null),
          groups: mergedGroups,
          source: domQuota.source || 'dom-panel',
        };
      }
      const res = quotaContextEval.evaluate({
        activity: activity || lastActivitySnapshot || {},
        domContext,
        domQuota,
        isHomePage: isHomePageView(),
        nowMs: Date.now(),
      });
      if (domQuota && lastDomQuotaSnapshot) {
        reportQuotaSnapshotToSidecar(lastDomQuotaSnapshot, res.quotaGroup);
      }
      const snapGroups = lastDomQuotaSnapshot?.groups && typeof lastDomQuotaSnapshot.groups === 'object' ? lastDomQuotaSnapshot.groups : null;
      const activePool = snapGroups ? (snapGroups[res.quotaGroup] || snapGroups.default || null) : null;
      const fiveHourPct = isValidFinitePct(activePool?.fiveHourRemainingPct) ? Number(activePool.fiveHourRemainingPct) : null;
      const weeklyPct = isValidFinitePct(activePool?.weeklyRemainingPct) ? Number(activePool.weeklyRemainingPct) : null;
      const bottleneck = activePool?.bottleneck || 'unknown';
      const poolResetAtMs = Number(activePool?.resetAtMs) || Number(res.quotaResetAtMs) || 0;
      const synced = Boolean(
        fiveHourPct !== null ||
        weeklyPct !== null ||
        isValidFinitePct(res.quotaRemainingPct)
      );
      latestQuotaContext = {
        ...res,
        fiveHourRemainingPct: fiveHourPct,
        weeklyRemainingPct: weeklyPct,
        fiveHourResetAtMs: bottleneck === '5h' ? poolResetAtMs : 0,
        weeklyResetAtMs: bottleneck === 'weekly' ? poolResetAtMs : 0,
        bottleneck,
        groups: snapGroups ? { ...snapGroups } : null,
        observedAtMs: Number(lastDomQuotaSnapshot?.observedAtMs) || 0,
        synced,
      };
      persistQuotaContextState();

      if (allowSpeak) {
        if (res.shouldSpeakContextHigh) {
          playVoice({ triggerKind: 'event', role: activeRole, voiceId: pickVariant('context-high'), mode: 'drop-if-busy' });
        }
        if (res.shouldSpeakQuotaLow) {
          playVoice({ triggerKind: 'event', role: activeRole, voiceId: pickVariant('quota-low'), mode: 'drop-if-busy' });
        } else if (res.shouldSpeakQuotaReset) {
          playVoice({ triggerKind: 'event', role: activeRole, voiceId: pickVariant('quota-reset'), mode: 'drop-if-busy' });
        }
      }
      return latestQuotaContext;
    }

    function isHostEnglish() {
      const mode = cfg.i18n?.mode || 'auto';
      if (mode === 'off') return true;
      if (mode === 'neko-zh' || mode === 'zh') return false;
      try {
        const effective = window.__GEMINEKO_I18N_API__?.resolveEffectiveStyle?.();
        if (effective === 'off') return true;
        if (effective === 'zh' || effective === 'neko-zh') return false;
      } catch {}
      const navLang = String(typeof navigator !== 'undefined' ? (navigator.language || '') : '');
      return !/^zh/i.test(navLang);
    }

    function isHomePageView() {
      return Boolean(
        document.querySelector('.agy-home, [data-testid="home-greeting"]') ||
        !document.querySelector('[data-testid="conversation-view"]')
      );
    }

    function pickVariant(baseId) {
      const idx = 1 + Math.floor(Math.random() * 3);
      return baseId + '-' + idx;
    }

    function isLateNight(d) {
      const h = d.getHours();
      return h >= 23 || h < 5;
    }

    function clearPlaybackTimers() {
      if (finishTimer) {
        clearTimeout(finishTimer);
        finishTimer = null;
      }
      if (gapTimer) {
        clearTimeout(gapTimer);
        gapTimer = null;
      }
    }

    function releaseVoiceAudioResources() {
      const extStop = currentExternalStop;
      currentExternalStop = null;
      if (typeof extStop === 'function') {
        try { extStop(); } catch {}
      }
      if (typeof currentVoiceUntrack === 'function') {
        try { currentVoiceUntrack(); } catch {}
        currentVoiceUntrack = null;
      }
      if (currentAudioPoolHandle) {
        try { audioHelpers.pool.release(currentAudioPoolHandle); } catch {}
        currentAudioPoolHandle = null;
      }
      if (currentDuckToken) {
        try { audioHelpers.endVoiceDuck(currentDuckToken); } catch {}
        currentDuckToken = null;
      }
    }

    function stopCurrentAudio({ clearPending = true } = {}) {
      speechToken += 1;
      clearPlaybackTimers();
      if (clearPending) pendingNext = null;
      if (currentAudio) {
        try {
          currentAudio.pause();
          currentAudio.currentTime = 0;
        } catch {}
        currentAudio = null;
      }
      releaseVoiceAudioResources();
      isSpeaking = false;
    }

    function claimGlobalVoice() {
      if (!ctx?.server) return;
      try {
        const headers = { 'Content-Type': 'application/json' };
        if (ctx.sideToken) headers['X-Sidecar-Token'] = ctx.sideToken;
        fetch(ctx.server + '/api/voice/claim', {
          method: 'POST',
          headers,
          body: JSON.stringify({ clientId: CLIENT_ID }),
        }).catch(() => {});
      } catch {}
    }

    function finishCurrentSpeech(myToken) {
      if (myToken !== speechToken) return;
      clearPlaybackTimers();
      currentAudio = null;
      releaseVoiceAudioResources();
      isSpeaking = false;
      const next = pendingNext;
      pendingNext = null;
      if (next && !stopped && cfg.enabled !== false && cfg.focusMode !== true) {
        gapTimer = setTimeout(() => {
          gapTimer = null;
          if (!stopped) startSpeechItem(next);
        }, 240);
      }
    }

    function startSpeechItem(item) {
      if (!item || stopped) return;
      const voiceKey = 'voice:' + String(item.voiceId || 'speech');
      const wantsAudio = Boolean(
        item.shouldPlayAudio &&
        item.src &&
        !document.hidden &&
        audioHelpers.isTrackEnabled('voice')
      );
      // 同一语音 50ms 冷却期内连点直接防抖，不误掐正在播报的前一条人声
      if (wantsAudio && isSpeaking && currentAudioPoolHandle?.key === voiceKey && !audioHelpers.pool.canPlay(voiceKey)) {
        return;
      }
      stopCurrentAudio({ clearPending: false });
      claimGlobalVoice();
      const myToken = speechToken;
      isSpeaking = true;

      if (item.subtitle && typeof ctx.showBubble === 'function') {
        const isPassiveKind = item.triggerKind === 'event' || item.triggerKind === 'time' || item.triggerKind === 'swarm';
        const dockEl = document.getElementById('gemineko-cdp-composer-dock');
        const hasVisibleDock = Boolean(dockEl && !dockEl.classList.contains('is-hidden'));
        if (!isPassiveKind || !isHomePageView() || hasVisibleDock) {
          try { ctx.showBubble(item.subtitle, 4500, { role: item.role }); } catch {}
        }
      }

      if (wantsAudio) {
        const poolHandle = { kind: 'voice', key: voiceKey, token: myToken };
        if (audioHelpers.pool.acquire(voiceKey, poolHandle)) {
          currentAudioPoolHandle = poolHandle;
          currentDuckToken = audioHelpers.beginVoiceDuck('voice-' + myToken);
          try {
            let fallbackTried = false;
            const playUrl = (url) => {
              const audio = new Audio(url);
              // 真人/角色语音台词严禁变调，恒定原调 1.0
              audio.playbackRate = 1;
              audio.volume = item.vol;
              if (typeof currentVoiceUntrack === 'function') {
                try { currentVoiceUntrack(); } catch {}
              }
              currentVoiceUntrack = audioHelpers.registerVoiceAudio(audio);
              currentAudio = audio;
              const onDone = () => finishCurrentSpeech(myToken);
              const onErr = () => {
                if (!fallbackTried && item.fallbackSrc && item.fallbackSrc !== url && myToken === speechToken && !stopped) {
                  fallbackTried = true;
                  playUrl(item.fallbackSrc);
                  return;
                }
                onDone();
              };
              audio.addEventListener('ended', onDone, { once: true });
              audio.addEventListener('pause', onDone, { once: true });
              audio.addEventListener('error', onErr, { once: true });
              if (!finishTimer) finishTimer = setTimeout(onDone, 12_000);
              audio.play().catch(onErr);
            };
            playUrl(item.src);
            return;
          } catch {
            finishCurrentSpeech(myToken);
            return;
          }
        }
      }

      // 静音或通道冷却期间仅出字幕：保留短暂阅读间隔再切下一句
      finishTimer = setTimeout(() => finishCurrentSpeech(myToken), pendingNext ? 2600 : 1200);
    }

    function playVoice({ triggerKind = 'event', role = activeRole, voiceId = '', groupKey = '', bypassCooldown = false, priority = false, mode = 'interrupt' } = {}) {
      if (stopped || cfg.enabled === false || cfg.focusMode === true) return null;
      const vp = resolveVoicePackMode(cfg);
      if (vp.renderer === 'native') return null;
      const now = Date.now();
      const nowDate = new Date(now);
      const isPassive = triggerKind === 'event' || triggerKind === 'time' || triggerKind === 'swarm';
      if (vp.renderer === 'interactive-only' && isPassive) return null;
      if (isPassive && !bypassCooldown && now - lastPassiveAt < VOICE_COOLDOWN_MS) return null;
      if (triggerKind === 'keyword' && groupKey) {
        const prev = keywordCooldowns.get(groupKey) || -Infinity;
        if (!bypassCooldown && now - prev < KEYWORD_COOLDOWN_MS) return null;
      }

      const linesMap = catalog?.lines || {};
      const entry = linesMap[voiceId];
      if (!entry) return null;
      const safeRole = entry.roles?.[role] ? role : 'neon';
      const lineObj = entry.roles?.[safeRole] || entry.roles?.neon;
      if (!lineObj) return null;

      if (mode === 'drop-if-busy' && isSpeaking) {
        return null;
      }

      if (isPassive && !bypassCooldown) lastPassiveAt = now;
      if (triggerKind === 'keyword' && groupKey) keywordCooldowns.set(groupKey, now);

      const vCfg = cfg.voice || {};
      const masterOn = cfg.easterEggs?.soundEnabled !== false && vCfg.enabled !== false;
      let catOn = true;
      if (triggerKind === 'easterEgg') catOn = vCfg.easterEggs !== false;
      else if (triggerKind === 'event') catOn = vCfg.events !== false;
      else if (triggerKind === 'time' || triggerKind === 'achievement') catOn = vCfg.timeAndAchievements !== false;
      else if (triggerKind === 'swarm') catOn = vCfg.swarm !== false;
      else if (triggerKind === 'startup') catOn = vCfg.startup !== false;

      const rawVol = Number.isFinite(Number(vCfg.volume)) ? Math.max(0, Math.min(1, Number(vCfg.volume))) : 0.85;
      const vol = Number(Math.max(0, Math.min(1, rawVol * (isLateNight(nowDate) ? 0.45 : 1) * vp.volumeScale)).toFixed(2));
      const subtitle = isHostEnglish() ? (lineObj.en || lineObj.zh) : lineObj.zh;
      const shouldPlayAudio = vp.renderer === 'subtitle-only' ? false : Boolean(masterOn && catOn && vol > 0);
      const localSrc = ctx.server + '/gemineko-audio/voices/' + safeRole + '/' + encodeURIComponent(voiceId) + '.mp3?v=0.9';
      const src = vp.audioBaseUrl ? (vp.audioBaseUrl + '/' + safeRole + '/' + encodeURIComponent(voiceId) + '.mp3') : localSrc;
      const fallbackSrc = vp.audioBaseUrl ? localSrc : '';
      const item = { role: safeRole, voiceId, triggerKind, subtitle, shouldPlayAudio, src, fallbackSrc, vol };

      if (mode === 'queue' && isSpeaking) {
        pendingNext = item;
        return { role: safeRole, voiceId, subtitle, queued: true };
      }

      if (mode === 'interrupt' || priority) {
        pendingNext = null;
      }
      startSpeechItem(item);
      return { role: safeRole, voiceId, subtitle };
    }

    // 成就系统已下线：保留向后兼容空方法，不再上报解锁事件或弹窗广播
    function reportAchievementEvent() {
      return Promise.resolve(null);
    }

    function matchAndHandleUserText(rawText) {
      const text = String(rawText || '').trim();
      if (!text) return;
      const rules = catalog?.keywordRules || [];
      const low = text.toLowerCase();
      for (const rule of rules) {
        if (Array.isArray(rule.patterns) && rule.patterns.some((p) => p && low.includes(String(p).toLowerCase()))) {
          playVoice({ triggerKind: 'keyword', role: activeRole, voiceId: rule.id, groupKey: rule.groupKey });
          break;
        }
      }
    }

    function checkTimeAndFestivals() {
      if (stopped || !catalog || cfg.enabled === false || cfg.focusMode === true) return;
      const now = new Date();
      const marks = readDailyMarks();
      const yyyy = String(now.getFullYear());
      const mm = String(now.getMonth() + 1).padStart(2, '0');
      const dd = String(now.getDate()).padStart(2, '0');
      const todayKey = yyyy + '-' + mm + '-' + dd;

      // 1. 深夜 23:00-05:00 首次活动催睡（每晚 1 次，跨午夜归属同一晚起始日期）
      if (isLateNight(now)) {
        const nightDate = now.getHours() < 5
          ? new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1)
          : now;
        const nightKey = String(nightDate.getFullYear()) + '-' + String(nightDate.getMonth() + 1).padStart(2, '0') + '-' + String(nightDate.getDate()).padStart(2, '0');
        if (marks.lastNightReminder !== nightKey) {
          const played = playVoice({ triggerKind: 'time', role: activeRole, voiceId: 'time-late-night', mode: 'drop-if-busy' });
          if (played) {
            marks.lastNightReminder = nightKey;
            writeDailyMarks(marks);
            return;
          }
        }
      }

      // 2. 连续使用 2 小时提醒喝水
      if (Date.now() - lastHydrateAt >= HYDRATE_MS) {
        const played = playVoice({ triggerKind: 'time', role: activeRole, voiceId: 'time-hydrate', mode: 'drop-if-busy' });
        if (played) {
          lastHydrateAt = Date.now();
          return;
        }
      }

      // 3. 生日 / 节日 / 周五下班 / 周一早上（每日 1 次）
      if (marks.lastFestDate !== todayKey) {
        let festId = '';
        const mmdd = mm + '-' + dd;
        if (cfg.voice?.birthday && cfg.voice.birthday === mmdd) festId = 'fest-birthday';
        else festId = catalog.festivalDates?.lunarByYear?.[yyyy]?.[mmdd] || catalog.festivalDates?.solar?.[mmdd] || '';
        if (!festId) {
          const dow = now.getDay();
          const h = now.getHours();
          const m = now.getMinutes();
          if (dow === 5 && (h > 17 || (h === 17 && m >= 30))) festId = 'time-friday';
          else if (dow === 1 && h >= 8 && h < 12) festId = 'time-monday';
        }
        if (festId) {
          const played = playVoice({ triggerKind: 'time', role: activeRole, voiceId: festId, mode: 'drop-if-busy' });
          if (played) {
            marks.lastFestDate = todayKey;
            writeDailyMarks(marks);
          }
        }
      }
    }

    function applyDownloadBannerError(barEl, rawErr) {
      const labelEl = barEl && barEl.querySelector ? barEl.querySelector('[data-role="err-label"]') : null;
      if (!labelEl) return;
      const summary = formatVoiceDownloadErrorSummary(rawErr);
      labelEl.textContent = summary.shortText
        ? '🎙️ 角色语音包下载失败（' + summary.shortText + '），暂用 Neon 音色兜底'
        : '🎙️ 角色语音包下载失败，暂用 Neon 音色兜底';
      if (summary.tooltipText) {
        labelEl.title = summary.tooltipText;
        barEl.title = summary.tooltipText;
      } else {
        labelEl.removeAttribute('title');
        barEl.removeAttribute('title');
      }
    }

    function renderDownloadRetryBanner(st) {
      const existing = document.getElementById(DOWNLOAD_BAR_ID);
      const vpMode = resolveVoicePackMode(cfg).renderer;
      if (!st || st.state !== 'error' || st.installed || cfg.enabled === false || cfg.focusMode === true || vpMode === 'native' || vpMode === 'subtitle-only') {
        if (existing) existing.remove();
        return;
      }
      if (existing) {
        applyDownloadBannerError(existing, st.error);
        return;
      }
      const bar = document.createElement('div');
      bar.id = DOWNLOAD_BAR_ID;
      bar.style.cssText = 'position:fixed;bottom:14px;right:18px;z-index:var(--gk-z-toast,2147483640);display:flex;align-items:center;gap:8px;padding:7px 12px;border-radius:999px;background:rgba(16,18,34,0.92);color:#f8fafc;border:1px solid rgba(244,63,94,0.65);font-size:12px;box-shadow:0 8px 24px rgba(0,0,0,0.35);backdrop-filter:blur(12px);';
      bar.innerHTML = '<span data-role="err-label"></span><button type="button" data-act="retry" style="border:none;border-radius:999px;padding:3px 10px;background:#8b5cf6;color:#fff;cursor:pointer;font-size:11px;">重试下载</button><button type="button" data-act="close" style="border:none;background:transparent;color:#94a3b8;cursor:pointer;font-size:13px;">✕</button>';
      applyDownloadBannerError(bar, st.error);
      bar.querySelector('[data-act="retry"]').onclick = () => {
        bar.querySelector('[data-act="retry"]').textContent = '下载中...';
        const headers = { 'Content-Type': 'application/json' };
        if (ctx.sideToken) headers['X-Sidecar-Token'] = ctx.sideToken;
        fetch(ctx.server + '/api/voice/download', { method: 'POST', headers, body: JSON.stringify({ force: true }) })
          .then((r) => r.json())
          .then((d) => {
            if (d && d.ok) bar.remove();
            else {
              bar.querySelector('[data-act="retry"]').textContent = '重试下载';
              if (d && d.status && d.status.error) applyDownloadBannerError(bar, d.status.error);
            }
          })
          .catch(() => {
            const btn = bar.querySelector('[data-act="retry"]');
            if (btn) btn.textContent = '重试下载';
          });
      };
      bar.querySelector('[data-act="close"]').onclick = () => bar.remove();
      document.body?.appendChild(bar);
    }

    function pollVoiceStatus() {
      fetch(ctx.server + '/api/voice/status')
        .then((r) => (r.ok ? r.json() : null))
        .then((st) => renderDownloadRetryBanner(st))
        .catch(() => {});
    }

    function onSendDomCapture(e) {
      if (e.type === 'keydown') {
        if (e.key !== 'Enter' || e.shiftKey || e.isComposing || e.ctrlKey || e.metaKey || e.altKey) return;
        const target = e.target;
        if (!target || target.nodeType !== 1 || isOwnInjectedNode(target)) return;
        const isEditable = Boolean(
          target.matches?.('textarea, [contenteditable="true"]') ||
          target.closest?.('[contenteditable="true"]')
        );
        const inComposer = Boolean(
          target.closest?.('[data-testid="composer-input"], [id="antigravity.agentSidePanelInputBox"], .surface-composer-card, .surface-composer')
        );
        if (!isEditable || !inComposer) return;
      }
      const box = (e.target && e.target.closest?.('[data-testid="composer-input"], textarea, [contenteditable="true"].ProseMirror, [contenteditable="true"]')) ||
        document.querySelector('[data-testid="composer-input"], [id="antigravity.agentSidePanelInputBox"] textarea, [id="antigravity.agentSidePanelInputBox"] [contenteditable="true"], [contenteditable="true"].ProseMirror');
      const txt = box ? ('value' in box ? box.value : box.textContent) : '';
      if (txt && txt.trim()) {
        const clean = txt.trim();
        rememberBubbleSig(clean.slice(0, 120));
        setManagedTimeout(() => matchAndHandleUserText(clean), 60);
      }
    }

    document.addEventListener('keydown', onSendDomCapture, true);
    function clearQuotaClickTimers() {
      if (quotaClickTimer1) { clearTimeout(quotaClickTimer1); timers.delete(quotaClickTimer1); quotaClickTimer1 = null; }
      if (quotaClickTimer2) { clearTimeout(quotaClickTimer2); timers.delete(quotaClickTimer2); quotaClickTimer2 = null; }
    }
    function onQuotaPanelInteraction(ev) {
      if (stopped || document.hidden) return;
      const target = ev?.target;
      if (target && target.nodeType === 1 && isOwnInjectedNode(target)) return;
      clearQuotaClickTimers();
      quotaClickTimer1 = setManagedTimeout(() => {
        quotaClickTimer1 = null;
        if (!stopped && !document.hidden && activityBaselineSynced) {
          evaluateAndDispatchQuotaContext(lastActivitySnapshot, { allowSpeak: true });
        }
      }, 360);
      quotaClickTimer2 = setManagedTimeout(() => {
        quotaClickTimer2 = null;
        if (!stopped && !document.hidden && activityBaselineSynced) {
          evaluateAndDispatchQuotaContext(lastActivitySnapshot, { allowSpeak: true });
        }
      }, 1250);
    }
    document.addEventListener('click', onQuotaPanelInteraction, true);

    fetch(ctx.server + '/api/voice/catalog')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.ok) {
          catalog = data;
          renderDownloadRetryBanner(data.voiceStatus);
        }
      })
      .catch(() => {});

    let festTimer = null;
    let statusTimer = null;
    let quotaWatchTimer = null;
    function stopBackgroundTimers() {
      if (festTimer) { clearInterval(festTimer); intervals.delete(festTimer); festTimer = null; }
      if (statusTimer) { clearInterval(statusTimer); intervals.delete(statusTimer); statusTimer = null; }
      if (quotaWatchTimer) { clearInterval(quotaWatchTimer); intervals.delete(quotaWatchTimer); quotaWatchTimer = null; }
    }
    function startBackgroundTimers() {
      if (stopped || document.hidden) return;
      if (!festTimer) {
        festTimer = setInterval(checkTimeAndFestivals, 60_000);
        intervals.add(festTimer);
      }
      if (!statusTimer) {
        statusTimer = setInterval(pollVoiceStatus, 30_000);
        intervals.add(statusTimer);
      }
      if (!quotaWatchTimer) {
        quotaWatchTimer = setInterval(() => {
          if (!stopped && !document.hidden && activityBaselineSynced) {
            evaluateAndDispatchQuotaContext(lastActivitySnapshot, { allowSpeak: true });
          }
        }, 15_000);
        intervals.add(quotaWatchTimer);
      }
    }
    function onVoiceVisibilityChange() {
      if (stopped) return;
      if (document.hidden) {
        stopBackgroundTimers();
        clearQuotaClickTimers();
        stopCurrentAudio({ clearPending: true });
      } else {
        startBackgroundTimers();
      }
    }
    document.addEventListener('visibilitychange', onVoiceVisibilityChange);
    startBackgroundTimers();

    window.__geminekoVoice = {
      playEgg(eggId) {
        return playVoice({ triggerKind: 'easterEgg', role: activeRole, voiceId: eggId, bypassCooldown: true, priority: true, mode: 'interrupt' });
      },
      playAchievement(achId, fallbackVoiceId = '') {
        const voiceId = fallbackVoiceId || pickVariant('ach-unlock');
        return playVoice({ triggerKind: 'achievement', role: activeRole, voiceId, bypassCooldown: true, mode: 'queue' });
      },
      playChorus() {
        if (stopped || cfg.enabled === false || cfg.focusMode === true) return;
        const vp = resolveVoicePackMode(cfg);
        if (vp.renderer === 'native') return;
        const v = Number(cfg.voice?.volume ?? 0.85);
        const vol = Math.max(0, Math.min(1, v * (isLateNight(new Date()) ? 0.45 : 1) * vp.volumeScale));
        const localSrc = ctx.server + '/gemineko-audio/voices/neon/ach-all-chorus.mp3?v=0.9';
        const src = vp.audioBaseUrl ? (vp.audioBaseUrl + '/neon/ach-all-chorus.mp3') : localSrc;
        pendingNext = null;
        startSpeechItem({
          role: 'neon',
          voiceId: 'ach-all-chorus',
          subtitle: catalog?.lines?.['ach-all-chorus-1']?.roles?.neon?.zh || '',
          shouldPlayAudio: vp.renderer === 'subtitle-only' ? false : Boolean(cfg.easterEggs?.soundEnabled !== false && cfg.voice?.enabled !== false && vol > 0),
          src,
          fallbackSrc: vp.audioBaseUrl ? localSrc : '',
          vol,
        });
      },
      playHeadpat(role = activeRole, opts = {}) {
        if (stopped) return null;
        const safeRole = HEADPAT_LINES[role] ? role : (HEADPAT_LINES[activeRole] ? activeRole : 'neon');
        const variant = pickHeadpatVariant(safeRole, lastHeadpatVariantByRole);
        const decision = resolveHeadpatPlayback(cfg, {
          role: safeRole,
          variant,
          nowDate: new Date(),
          isEnglish: isHostEnglish(),
          isSpinosaurusActive: Boolean(opts?.isSpinosaurusActive),
          isParadeBurst: Boolean(opts?.isParadeBurst),
        });
        let played = false;
        let playReason = decision.reason;
        if (decision.shouldPlayAudio && ctx?.server) {
          const headpatKey = 'headpat:' + safeRole;
          if (document.hidden || !audioHelpers.isTrackEnabled('voice')) {
            playReason = document.hidden ? 'page-hidden' : 'voice-track-muted';
          } else if (!audioHelpers.pool.canPlay(headpatKey)) {
            playReason = 'audio-cooldown-or-busy';
          } else {
            stopCurrentAudio({ clearPending: true });
            claimGlobalVoice();
            const myToken = speechToken;
            const poolHandle = { kind: 'headpat', key: headpatKey, token: myToken };
            if (audioHelpers.pool.acquire(headpatKey, poolHandle)) {
              currentAudioPoolHandle = poolHandle;
              currentDuckToken = audioHelpers.beginVoiceDuck('headpat-' + myToken);
              isSpeaking = true;
              played = true;
              try {
                const audio = new Audio(ctx.server + decision.audioPath + '?v=0.9.6');
                // 摸头角色语音保持原调，严禁微变调
                audio.playbackRate = 1;
                audio.volume = decision.volume;
                currentVoiceUntrack = audioHelpers.registerVoiceAudio(audio);
                currentAudio = audio;
                const done = () => finishCurrentSpeech(myToken);
                audio.addEventListener('ended', done, { once: true });
                audio.addEventListener('pause', done, { once: true });
                audio.addEventListener('error', done, { once: true });
                finishTimer = setTimeout(done, 6000);
                audio.play().catch(done);
              } catch {
                finishCurrentSpeech(myToken);
                played = false;
              }
            } else {
              playReason = 'audio-cooldown-or-busy';
            }
          }
        }
        return {
          role: decision.role,
          variant: decision.variant,
          subtitle: decision.subtitle,
          played,
          reason: playReason,
        };
      },
      stopHeadpat() {
        stopCurrentAudio({ clearPending: true });
      },
      stopAll() {
        stopCurrentAudio({ clearPending: true });
      },
      onRemoteVoiceClaim(remoteId) {
        if (remoteId && remoteId !== CLIENT_ID) {
          stopCurrentAudio({ clearPending: true });
        }
      },
      registerExternalAudio(audio, onStop) {
        if (!audio) return;
        stopCurrentAudio({ clearPending: true });
        claimGlobalVoice();
        const myToken = speechToken;
        currentAudio = audio;
        currentExternalStop = typeof onStop === 'function' ? onStop : null;
        currentDuckToken = audioHelpers.beginVoiceDuck('ext-' + myToken);
        currentVoiceUntrack = audioHelpers.registerVoiceAudio(audio);
        isSpeaking = true;
        const done = () => finishCurrentSpeech(myToken);
        try {
          audio.addEventListener?.('ended', done, { once: true });
          audio.addEventListener?.('pause', done, { once: true });
          audio.addEventListener?.('error', done, { once: true });
        } catch {}
        finishTimer = setTimeout(done, 12_000);
      },
      reportEvent: reportAchievementEvent,
      getRole() {
        return activeRole;
      },
      getQuotaContextState() {
        return latestQuotaContext;
      },
      scanQuotaNow() {
        if (stopped) return latestQuotaContext;
        return evaluateAndDispatchQuotaContext(lastActivitySnapshot, { allowSpeak: false });
      },
    };

    return {
      updateConfig(nextCfg) {
        if (nextCfg && typeof nextCfg === 'object') {
          cfg = nextCfg;
          audioHelpers.syncConfig(cfg);
          const vpMode = resolveVoicePackMode(cfg).renderer;
          if (vpMode === 'native' || vpMode === 'subtitle-only' || cfg.enabled === false || cfg.focusMode === true || !audioHelpers.isTrackEnabled('voice')) {
            stopCurrentAudio({ clearPending: true });
            const bar = document.getElementById(DOWNLOAD_BAR_ID);
            if (bar) bar.remove();
          }
        }
      },
      onActivity(activity) {
        if (stopped || !activity) return;
        lastActivitySnapshot = activity;
        const nextRole = activity.role || 'neon';
        const isActive = Boolean(activity.active);
        const askNow = Boolean(activity.hasAskQuestion || activity.action === 'asking');

        if (!activityBaselineSynced || isHomePageView()) {
          activityBaselineSynced = true;
          activeRole = nextRole;
          prevActive = isActive;
          activeStartMs = isActive ? Date.now() : 0;
          lastAskActive = askNow;
          if (activity.errorSeq) lastErrorSeq = activity.errorSeq;
          if (activity.turnSignature) lastTurnSig = activity.turnSignature;
          evaluateAndDispatchQuotaContext(activity, { allowSpeak: false });
          return;
        }

        if (activeRole && nextRole !== activeRole) {
          const oldRole = activeRole;
          activeRole = nextRole;
          const headers = { 'Content-Type': 'application/json' };
          if (ctx.sideToken) headers['X-Sidecar-Token'] = ctx.sideToken;
          fetch(ctx.server + '/api/theme/config', {
            method: 'POST',
            headers,
            body: JSON.stringify({ voice: { lastRole: nextRole } }),
          }).catch(() => {});
          const outPlayed = playVoice({ triggerKind: 'event', role: oldRole, voiceId: pickVariant('switch-out'), mode: 'interrupt' });
          if (outPlayed) {
            playVoice({ triggerKind: 'event', role: nextRole, voiceId: pickVariant('switch-in'), bypassCooldown: true, mode: 'queue' });
          }
        } else {
          activeRole = nextRole;
        }

        if (activity.hasError && activity.errorSeq && activity.errorSeq !== lastErrorSeq) {
          lastErrorSeq = activity.errorSeq;
          playVoice({ triggerKind: 'event', role: activeRole, voiceId: pickVariant('tool-error') });
        }

        if (askNow && !lastAskActive) {
          playVoice({ triggerKind: 'event', role: activeRole, voiceId: pickVariant('ask-question') });
        }
        lastAskActive = askNow;

        if (isActive && !prevActive) {
          activeStartMs = Date.now();
        } else if (!isActive && prevActive) {
          const elapsed = activeStartMs > 0 ? (Date.now() - activeStartMs) : 0;
          activeStartMs = 0;
          if (elapsed >= 4000 && !activity.hasError && activity.turnSignature && activity.turnSignature !== lastTurnSig) {
            lastTurnSig = activity.turnSignature;
            playVoice({ triggerKind: 'event', role: activeRole, voiceId: pickVariant('task-done') });
          }
        }
        prevActive = isActive;

        const thinkKey = activity.conversationId + ':' + (activity.thinkingStartedAt || '');
        if (isActive && Number(activity.thinkingDurationMs) >= LONG_THINK_MS && activity.thinkingStartedAt && thinkKey !== longThinkFiredKey) {
          longThinkFiredKey = thinkKey;
          playVoice({ triggerKind: 'event', role: activeRole, voiceId: pickVariant('long-thinking'), mode: 'drop-if-busy' });
        }

        evaluateAndDispatchQuotaContext(activity, { allowSpeak: true });
      },
      unmount() {
        stopped = true;
        document.removeEventListener('keydown', onSendDomCapture, true);
        document.removeEventListener('click', onQuotaPanelInteraction, true);
        document.removeEventListener('visibilitychange', onVoiceVisibilityChange);
        stopBackgroundTimers();
        clearQuotaClickTimers();
        for (const id of timers) clearTimeout(id);
        for (const id of intervals) clearInterval(id);
        timers.clear();
        intervals.clear();
        seenBubbleSigs.clear();
        stopCurrentAudio({ clearPending: true });
        audioHelpers.releaseOwner('host-voice-runtime');
        const bar = document.getElementById(DOWNLOAD_BAR_ID);
        if (bar) bar.remove();
        delete window.__geminekoVoice;
      },
    };
  }
`;
}
