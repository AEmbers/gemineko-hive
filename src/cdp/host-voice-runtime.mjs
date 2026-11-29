/**
 * @file Antigravity 主窗口 5 角色情境语音、关键词接话、时间/节日提醒与成就播报引擎（CDP 宿主侧注入，零占 dist/gemineko-hive.js 包体）。
 * 同时导出纯函数调度器 createVoiceScheduler，供 Node 单元测试直接断言 90 秒节流、10 分钟关键词冷却、四态门禁等核心逻辑。
 */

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
    if (triggerKind === 'swarm' && !isSwarmVisibleFn()) {
      return { allow: false, playAudio: false, showSubtitle: false, reason: 'swarm-hidden' };
    }

    const isPassive = triggerKind === 'event' || triggerKind === 'time' || triggerKind === 'swarm';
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
    const effectiveVolume = Number((rawVol * nightFactor).toFixed(2));
    const playAudio = Boolean(masterSoundOn && categoryOn && effectiveVolume > 0);
    const subtitle = isEnglish ? (lineObj.en || lineObj.zh) : lineObj.zh;

    return {
      allow: true,
      playAudio,
      showSubtitle: true,
      volume: effectiveVolume,
      role: safeRole,
      voiceId,
      subtitle,
      audioPath: `/gemineko-audio/voices/${safeRole}/${encodeURIComponent(voiceId)}.mp3`,
      reason: playAudio ? 'ok' : 'muted-subtitle-only',
    };
  }

  function reset() {
    lastPassiveAt = -Infinity;
    keywordLastAt.clear();
  }

  return { evaluate, reset };
}

/**
 * 构造注入 Antigravity 主窗口 Renderer 的语音与成就监听引擎片段。
 * @returns {string}
 */
export function buildHostVoiceRuntimeSnippet() {
  return `
  function initHostVoiceRuntime(ctx) {
    const VOICE_COOLDOWN_MS = ${GLOBAL_PASSIVE_COOLDOWN_MS};
    const KEYWORD_COOLDOWN_MS = ${KEYWORD_GROUP_COOLDOWN_MS};
    const HYDRATE_MS = ${HYDRATE_INTERVAL_MS};
    const LONG_THINK_MS = ${LONG_THINKING_MS};
    const STORAGE_KEY = 'gemineko_voice_runtime_v1';
    const DOWNLOAD_BAR_ID = 'gemineko-voice-download-alert';

    let cfg = ctx.initialConfig && typeof ctx.initialConfig === 'object' ? ctx.initialConfig : {};
    let stopped = false;
    let catalog = null;
    let activeRole = String(cfg.voice?.lastRole || 'neon');
    let lastErrorSeq = '';
    let lastTurnSig = '';
    let lastAskActive = false;
    let lastQuotaState = 'ok';
    let highCtxWarnedConv = '';
    let longThinkFiredKey = '';
    let prevActive = false;
    let activeStartMs = 0;
    let activeSessionStartMs = Date.now();
    let lastHydrateAt = Date.now();
    let activityBaselineSynced = false;
    const CLIENT_ID = 'host-' + Math.random().toString(36).slice(2, 10);
    let lastPassiveAt = -Infinity;
    let currentAudio = null;
    let isSpeaking = false;
    let speechToken = 0;
    let pendingNext = null;
    let finishTimer = null;
    let gapTimer = null;
    let timers = new Set();
    let intervals = new Set();
    const keywordCooldowns = new Map();
    const seenBubbleSigs = new Set();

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

      if (item.shouldPlayAudio && item.src) {
        try {
          const audio = new Audio(item.src);
          audio.volume = item.vol;
          currentAudio = audio;
          const onDone = () => finishCurrentSpeech(myToken);
          audio.addEventListener('ended', onDone, { once: true });
          audio.addEventListener('error', onDone, { once: true });
          finishTimer = setTimeout(onDone, 12_000);
          audio.play().catch(onDone);
          return;
        } catch {
          finishCurrentSpeech(myToken);
          return;
        }
      }

      // 静音仅出字幕：保留短暂阅读间隔再切下一句
      finishTimer = setTimeout(() => finishCurrentSpeech(myToken), pendingNext ? 2600 : 1200);
    }

    function playVoice({ triggerKind = 'event', role = activeRole, voiceId = '', groupKey = '', bypassCooldown = false, priority = false, mode = 'interrupt' } = {}) {
      if (stopped || cfg.enabled === false || cfg.focusMode === true) return null;
      const now = Date.now();
      const nowDate = new Date(now);
      const isPassive = triggerKind === 'event' || triggerKind === 'time' || triggerKind === 'swarm';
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
      const vol = Number((rawVol * (isLateNight(nowDate) ? 0.45 : 1)).toFixed(2));
      const subtitle = isHostEnglish() ? (lineObj.en || lineObj.zh) : lineObj.zh;
      const shouldPlayAudio = Boolean(masterOn && catOn && vol > 0);
      const src = ctx.server + '/gemineko-audio/voices/' + safeRole + '/' + encodeURIComponent(voiceId) + '.mp3?v=0.9';
      const item = { role: safeRole, voiceId, triggerKind, subtitle, shouldPlayAudio, src, vol };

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

    function reportAchievementEvent(payload) {
      if (stopped) return Promise.resolve(null);
      const headers = { 'Content-Type': 'application/json' };
      if (ctx.sideToken) headers['X-Sidecar-Token'] = ctx.sideToken;
      return fetch(ctx.server + '/api/achievements/event', {
        method: 'POST',
        headers,
        body: JSON.stringify(payload || {}),
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((res) => {
          if (res?.newlyUnlocked?.length) {
            const firstId = res.newlyUnlocked[0];
            const specificMap = {
              'ach-error-10': 'ach-error-10',
              'ach-night-owl': 'ach-night-owl',
              'ach-conv-1000': 'ach-conv-1000',
              'ach-streak-30': 'ach-streak-30',
              'ach-platinum': 'ach-all-chorus',
            };
            const voiceId = specificMap[firstId] || pickVariant('ach-unlock');
            playVoice({ triggerKind: 'achievement', role: activeRole, voiceId, bypassCooldown: true, mode: 'queue' });
          }
          return res;
        })
        .catch(() => null);
    }

    function matchAndHandleUserText(rawText) {
      const text = String(rawText || '').trim();
      if (!text) return;
      reportAchievementEvent({ type: 'conversation', hour: new Date().getHours() });
      const rules = catalog?.keywordRules || [];
      const low = text.toLowerCase();
      for (const rule of rules) {
        if (Array.isArray(rule.patterns) && rule.patterns.some((p) => p && low.includes(String(p).toLowerCase()))) {
          const hit = playVoice({ triggerKind: 'keyword', role: activeRole, voiceId: rule.id, groupKey: rule.groupKey });
          if (hit) {
            reportAchievementEvent({ type: 'keyword', groupKey: rule.groupKey });
          }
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

      // 1. 深夜 23:00-05:00 首次活动催睡（每晚 1 次）
      if (isLateNight(now)) {
        const nightKey = now.getHours() < 5 ? 'prev-' + todayKey : todayKey;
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

    function renderDownloadRetryBanner(st) {
      const existing = document.getElementById(DOWNLOAD_BAR_ID);
      if (!st || st.state !== 'error' || st.installed || cfg.enabled === false || cfg.focusMode === true) {
        if (existing) existing.remove();
        return;
      }
      if (existing) return;
      const bar = document.createElement('div');
      bar.id = DOWNLOAD_BAR_ID;
      bar.style.cssText = 'position:fixed;bottom:14px;right:18px;z-index:2147483640;display:flex;align-items:center;gap:8px;padding:7px 12px;border-radius:999px;background:rgba(16,18,34,0.92);color:#f8fafc;border:1px solid rgba(244,63,94,0.65);font-size:12px;box-shadow:0 8px 24px rgba(0,0,0,0.35);backdrop-filter:blur(12px);';
      bar.innerHTML = '<span>🎙️ 角色语音包下载失败，暂用 Neon 音色兜底</span><button type="button" data-act="retry" style="border:none;border-radius:999px;padding:3px 10px;background:#8b5cf6;color:#fff;cursor:pointer;font-size:11px;">重试下载</button><button type="button" data-act="close" style="border:none;background:transparent;color:#94a3b8;cursor:pointer;font-size:13px;">✕</button>';
      bar.querySelector('[data-act="retry"]').onclick = () => {
        bar.querySelector('[data-act="retry"]').textContent = '下载中...';
        const headers = { 'Content-Type': 'application/json' };
        if (ctx.sideToken) headers['X-Sidecar-Token'] = ctx.sideToken;
        fetch(ctx.server + '/api/voice/download', { method: 'POST', headers, body: JSON.stringify({ force: true }) })
          .then((r) => r.json())
          .then((d) => {
            if (d?.ok) bar.remove();
            else bar.querySelector('[data-act="retry"]').textContent = '重试下载';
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
        if (e.key !== 'Enter' || e.shiftKey || e.isComposing) return;
      }
      const box = document.querySelector('[data-testid="composer-input"], textarea, [contenteditable="true"].ProseMirror');
      const txt = box ? ('value' in box ? box.value : box.textContent) : '';
      if (txt && txt.trim()) {
        const clean = txt.trim();
        seenBubbleSigs.add(clean.slice(0, 120));
        setManagedTimeout(() => matchAndHandleUserText(clean), 60);
      }
    }

    document.addEventListener('keydown', onSendDomCapture, true);

    fetch(ctx.server + '/api/voice/catalog')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.ok) {
          catalog = data;
          renderDownloadRetryBanner(data.voiceStatus);
        }
      })
      .catch(() => {});

    reportAchievementEvent({ type: 'active', hour: new Date().getHours() });
    const festTimer = setInterval(checkTimeAndFestivals, 60_000);
    const statusTimer = setInterval(pollVoiceStatus, 30_000);
    intervals.add(festTimer);
    intervals.add(statusTimer);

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
        const v = Number(cfg.voice?.volume ?? 0.85);
        const vol = Math.max(0, Math.min(1, v * (isLateNight(new Date()) ? 0.45 : 1)));
        pendingNext = null;
        startSpeechItem({
          role: 'neon',
          voiceId: 'ach-all-chorus',
          subtitle: catalog?.lines?.['ach-all-chorus-1']?.roles?.neon?.zh || '',
          shouldPlayAudio: Boolean(cfg.easterEggs?.soundEnabled !== false && cfg.voice?.enabled !== false && vol > 0),
          src: ctx.server + '/gemineko-audio/voices/neon/ach-all-chorus.mp3?v=0.9',
          vol,
        });
      },
      stopAll() {
        stopCurrentAudio({ clearPending: true });
      },
      onRemoteVoiceClaim(remoteId) {
        if (remoteId && remoteId !== CLIENT_ID) {
          stopCurrentAudio({ clearPending: true });
        }
      },
      registerExternalAudio(audio) {
        if (!audio) return;
        stopCurrentAudio({ clearPending: true });
        claimGlobalVoice();
        const myToken = speechToken;
        currentAudio = audio;
        isSpeaking = true;
        const done = () => finishCurrentSpeech(myToken);
        try {
          audio.addEventListener?.('ended', done, { once: true });
          audio.addEventListener?.('error', done, { once: true });
        } catch {}
        finishTimer = setTimeout(done, 12_000);
      },
      reportEvent: reportAchievementEvent,
      getRole() {
        return activeRole;
      },
    };

    return {
      updateConfig(nextCfg) {
        if (nextCfg && typeof nextCfg === 'object') {
          cfg = nextCfg;
        }
      },
      onActivity(activity) {
        if (stopped || !activity) return;
        const nextRole = activity.role || 'neon';
        const isActive = Boolean(activity.active);
        const askNow = Boolean(activity.hasAskQuestion || activity.action === 'asking');

        if (!activityBaselineSynced || isHomePageView()) {
          activityBaselineSynced = true;
          activeRole = nextRole;
          prevActive = isActive;
          lastAskActive = askNow;
          lastQuotaState = activity.quotaState || 'ok';
          if (activity.errorSeq) lastErrorSeq = activity.errorSeq;
          if (activity.turnSignature) lastTurnSig = activity.turnSignature;
          if (Number(activity.contextRatio) > 0.85 && activity.conversationId) {
            highCtxWarnedConv = activity.conversationId;
          }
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
          reportAchievementEvent({ type: 'role', role: nextRole });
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
          reportAchievementEvent({ type: 'error' });
        }

        if (askNow && !lastAskActive) {
          playVoice({ triggerKind: 'event', role: activeRole, voiceId: pickVariant('ask-question') });
          reportAchievementEvent({ type: 'ask' });
        }
        lastAskActive = askNow;

        if (isActive && !prevActive) {
          activeStartMs = Date.now();
        } else if (!isActive && prevActive) {
          const elapsed = Date.now() - activeStartMs;
          if (elapsed >= 4000 && !activity.hasError && activity.turnSignature && activity.turnSignature !== lastTurnSig) {
            lastTurnSig = activity.turnSignature;
            playVoice({ triggerKind: 'event', role: activeRole, voiceId: pickVariant('task-done') });
            reportAchievementEvent({ type: 'error-reset' });
          }
        }
        prevActive = isActive;

        const thinkKey = activity.conversationId + ':' + (activity.thinkingStartedAt || '');
        if (isActive && Number(activity.thinkingDurationMs) >= LONG_THINK_MS && activity.thinkingStartedAt && thinkKey !== longThinkFiredKey) {
          longThinkFiredKey = thinkKey;
          playVoice({ triggerKind: 'event', role: activeRole, voiceId: pickVariant('long-thinking'), mode: 'drop-if-busy' });
        }

        if (Number(activity.contextRatio) > 0.85 && activity.conversationId && activity.conversationId !== highCtxWarnedConv) {
          highCtxWarnedConv = activity.conversationId;
          playVoice({ triggerKind: 'event', role: activeRole, voiceId: pickVariant('context-high'), mode: 'drop-if-busy' });
        }

        const qState = activity.quotaState || 'ok';
        if (qState !== lastQuotaState) {
          lastQuotaState = qState;
          if (qState === 'low') {
            playVoice({ triggerKind: 'event', role: activeRole, voiceId: pickVariant('quota-low'), mode: 'drop-if-busy' });
          } else if (qState === 'reset') {
            playVoice({ triggerKind: 'event', role: activeRole, voiceId: pickVariant('quota-reset'), mode: 'drop-if-busy' });
          }
        }
      },
      unmount() {
        stopped = true;
        document.removeEventListener('keydown', onSendDomCapture, true);
        for (const id of timers) clearTimeout(id);
        for (const id of intervals) clearInterval(id);
        timers.clear();
        intervals.clear();
        stopCurrentAudio({ clearPending: true });
        const bar = document.getElementById(DOWNLOAD_BAR_ID);
        if (bar) bar.remove();
        delete window.__geminekoVoice;
      },
    };
  }
`;
}
