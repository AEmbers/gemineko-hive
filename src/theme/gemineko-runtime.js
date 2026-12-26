/**
 * Gemineko Hive · 基米窝核心前端运行时 v0.4.0（原生 Swarm 与独立 Sidecar 共用）。
 * 依赖同作用域中的 GEMINEKO_ASSETS, GEMINEKO_CSS, resolveMemeNickname, drawPixelSprite, getPixelSpriteDataUri, buildDemoSwarmSnapshot。
 */

/**
 * 解析原生蜂巢图谱的平顶六边形路径，提取中心坐标与外接半径。
 * 对含曲线或非标准正六边形的路径返回 null。
 * @param {string} d
 * @returns {{ cx: number, cy: number, r: number } | null}
 */
export function parseHexPathGeometry(d) {
  if (typeof d !== 'string' || !d.trim() || /[CQTAS]/i.test(d)) return null;
  const nums = d.match(/-?\d+(?:\.\d+)?/g);
  if (!nums || nums.length !== 12) return null;

  const pts = [];
  let sx = 0;
  let sy = 0;
  for (let i = 0; i < 12; i += 2) {
    const x = Number(nums[i]);
    const y = Number(nums[i + 1]);
    if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
    pts.push([x, y]);
    sx += x;
    sy += y;
  }

  const cx = sx / 6;
  const cy = sy / 6;
  const rs = pts.map(([px, py]) => Math.hypot(px - cx, py - cy));
  const r = rs.reduce((a, b) => a + b, 0) / 6;
  if (!Number.isFinite(r) || r <= 1) return null;
  if (rs.some((ri) => Math.abs(ri - r) >= 1.5)) return null;
  return { cx, cy, r };
}

/**
 * 构建圆润可爱的猫耳软垫猫窝闭合 SVG Path（严格约束在原六边形安全包络内）。
 * @param {number} cx
 * @param {number} cy
 * @param {number} r
 * @returns {string}
 */
export function buildCatNestPath(cx, cy, r) {
  const px = (nx) => (cx + nx * r).toFixed(1);
  const py = (ny) => (cy + ny * r).toFixed(1);
  const c = (x1, y1, x2, y2, x, y) => `C${px(x1)} ${py(y1)} ${px(x2)} ${py(y2)} ${px(x)} ${py(y)}`;
  return [
    `M${px(0)} ${py(-0.76)}`,
    c(0.09, -0.76, 0.18, -0.77, 0.25, -0.76),
    c(0.34, -0.82, 0.44, -0.93, 0.54, -0.90),
    c(0.65, -0.87, 0.73, -0.71, 0.75, -0.54),
    c(0.90, -0.34, 0.98, -0.10, 0.92, 0.14),
    c(0.84, 0.54, 0.46, 0.84, 0, 0.84),
    c(-0.46, 0.84, -0.84, 0.54, -0.92, 0.14),
    c(-0.98, -0.10, -0.90, -0.34, -0.75, -0.54),
    c(-0.73, -0.71, -0.65, -0.87, -0.54, -0.90),
    c(-0.44, -0.93, -0.34, -0.82, -0.25, -0.76),
    c(-0.18, -0.77, -0.09, -0.76, 0, -0.76),
    'Z',
  ].join(' ');
}

/**
 * 构建猫窝内部细节装饰 SVG 片段（内耳粉垫、虚线缝线、软垫高光、蝴蝶结或小猫爪）。
 * @param {number} cx
 * @param {number} cy
 * @param {number} r
 * @param {{ isCoord?: boolean }} [opts]
 * @returns {string}
 */
export function buildCatNestDecoSvg(cx, cy, r, opts = {}) {
  if (!Number.isFinite(r) || r < 36) return '';
  const isCoord = Boolean(opts.isCoord);
  const px = (nx) => (cx + nx * r).toFixed(1);
  const py = (ny) => (cy + ny * r).toFixed(1);

  const parts = [];
  // 左右粉嫩圆角内耳
  parts.push(
    `<path class="gn-nest-ear-inner" d="M${px(0.41)} ${py(-0.74)} Q${px(0.51)} ${py(-0.83)} ${px(0.59)} ${py(-0.71)} Q${px(0.65)} ${py(-0.59)} ${px(0.57)} ${py(-0.57)} Q${px(0.45)} ${py(-0.58)} ${px(0.37)} ${py(-0.67)} Q${px(0.35)} ${py(-0.72)} ${px(0.41)} ${py(-0.74)} Z"/>`,
    `<path class="gn-nest-ear-inner" d="M${px(-0.41)} ${py(-0.74)} Q${px(-0.51)} ${py(-0.83)} ${px(-0.59)} ${py(-0.71)} Q${px(-0.65)} ${py(-0.59)} ${px(-0.57)} ${py(-0.57)} Q${px(-0.45)} ${py(-0.58)} ${px(-0.37)} ${py(-0.67)} Q${px(-0.35)} ${py(-0.72)} ${px(-0.41)} ${py(-0.74)} Z"/>`,
  );

  // 内圈虚线毛绒缝线
  if (r >= 44) {
    parts.push(`<path class="gn-nest-stitch" d="${buildCatNestPath(cx, cy, r * 0.905)}"/>`);
  }

  // 底部柔软软垫弧影
  if (r >= 52) {
    parts.push(
      `<path class="gn-nest-cushion" d="M${px(-0.62)} ${py(0.50)} Q${px(0)} ${py(0.76)} ${px(0.62)} ${py(0.50)} Q${px(0)} ${py(0.65)} ${px(-0.62)} ${py(0.50)} Z"/>`,
    );
  }

  // 协调喵主窝专属额头小蝴蝶结
  if (isCoord && r >= 48) {
    parts.push(
      `<path class="gn-nest-bow-wing" d="M${px(-0.02)} ${py(-0.76)} C${px(-0.09)} ${py(-0.83)} ${px(-0.14)} ${py(-0.81)} ${px(-0.13)} ${py(-0.76)} C${px(-0.14)} ${py(-0.71)} ${px(-0.09)} ${py(-0.69)} ${px(-0.02)} ${py(-0.76)} Z"/>`,
      `<path class="gn-nest-bow-wing" d="M${px(0.02)} ${py(-0.76)} C${px(0.09)} ${py(-0.83)} ${px(0.14)} ${py(-0.81)} ${px(0.13)} ${py(-0.76)} C${px(0.14)} ${py(-0.71)} ${px(0.09)} ${py(-0.69)} ${px(0.02)} ${py(-0.76)} Z"/>`,
      `<circle class="gn-nest-bow-knot" cx="${px(0)}" cy="${py(-0.76)}" r="${(0.032 * r).toFixed(1)}"/>`,
    );
  } else if (!isCoord && r >= 60) {
    // 普通任务窝底缘小猫爪印
    parts.push(
      `<g class="gn-nest-paw">`,
      `<ellipse cx="${px(0)}" cy="${py(0.745)}" rx="${(0.048 * r).toFixed(1)}" ry="${(0.034 * r).toFixed(1)}"/>`,
      `<circle cx="${px(-0.045)}" cy="${py(0.695)}" r="${(0.017 * r).toFixed(1)}"/>`,
      `<circle cx="${px(0)}" cy="${py(0.682)}" r="${(0.018 * r).toFixed(1)}"/>`,
      `<circle cx="${px(0.045)}" cy="${py(0.695)}" r="${(0.017 * r).toFixed(1)}"/>`,
      `</g>`,
    );
  }

  return `<g class="gn-nest-deco${isCoord ? ' is-coord' : ''}">${parts.join('')}</g>`;
}

export function bootGeminekoHive() {
  const PREFS_KEY = 'gemineko_hive_prefs_v3';
  const DEFAULT_PREFS = {
    roleMode: 'ai-girls', // 'ai-girls' | 'all-hachimi'
    artStyle: 'chibi', // 'chibi' | 'pixel'
    themeMode: 'starry-hive', // 'starry-hive' | 'avatar-only'
    memeNicknames: true, // 默认开启哈基米高浓度梗名
    locale: 'neko-zh', // 'neko-zh' | 'zh' | 'en'
    sound: false,
    collapsed: false,
    settingsOpen: false,
  };

  let prefs = { ...DEFAULT_PREFS };
  try {
    const saved =
      JSON.parse(localStorage.getItem(PREFS_KEY) || 'null') ||
      JSON.parse(localStorage.getItem('gemineko_hive_prefs_v2') || 'null');
    if (saved && typeof saved === 'object') {
      prefs = { ...DEFAULT_PREFS, ...saved };
    }
  } catch {
    /* ignore */
  }

  function savePrefs() {
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
    } catch {
      /* ignore */
    }
  }

  // 注入样式表
  let styleEl = document.getElementById('gemineko-hive-styles');
  if (!styleEl) {
    styleEl = document.createElement('style');
    styleEl.id = 'gemineko-hive-styles';
    document.head.appendChild(styleEl);
  }
  if (styleEl.textContent !== GEMINEKO_CSS) {
    styleEl.textContent = GEMINEKO_CSS;
  }

  const ACTION_EMOJI = {
    thinking: '💭',
    reading: '🔍',
    editing: '⌨️',
    running: '⚡',
    asking: '❓',
    idle: '💤',
  };

  const ACTION_LABELS = {
    thinking: '思考中',
    reading: '读代码中',
    editing: '改文件中',
    running: '跑终端中',
    asking: '等你拍板',
    idle: '打盹摸鱼',
  };

  // 成员元信息缓存：name -> { model, role, status, geminekoRole, action, actionLabel, phase, lastTool }
  const memberInfoMap = new Map();
  let demoActive = false;
  let lastNativeStatus = null;
  let lastLiveActivity = null;
  let lastCdpStatus = null;
  let cdpTogglePending = false;
  let nativePatchPending = false;
  let lastGithubPulse = null;
  let updateBannerDismissed = false;
  let lastSelfUpdateStatus = null;
  let selfUpdatePending = false;
  let selfUpdatePollTimer = null;
  let selfUpdateRestartSince = 0;
  let selfUpdateToastPending = false;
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
  function showSelfUpdateOutcomeBubble(st) {
    if (!st || typeof st !== 'object') return;
    const anchor = document.querySelector('#gemineko-toolbar [data-gn-act="self-update"]')
      || document.querySelector('#gemineko-toolbar .gn-update-banner')
      || document.querySelector('#gemineko-toolbar');
    const rect = anchor?.getBoundingClientRect ? anchor.getBoundingClientRect() : { left: 40, bottom: 32 };
    let msg = '';
    if (st.state === 'done') {
      msg = st.updatedFiles > 0 && st.targetVersion
        ? (st.message || `🎉 已更新至 v${st.targetVersion}！重新开关插件即可生效~`)
        : (st.message || `✨ 当前已是最新版本 v${st.currentVersion || lastGithubPulse?.currentVersion || ''}`);
    } else if (st.state === 'restarting') {
      msg = st.message || `🎉 已更新至 v${st.targetVersion || ''}，后台正在热重启并自动刷新主窗口！`;
    } else if (st.state === 'error') {
      msg = st.message || st.lastError || '自动更新失败，请稍后重试';
    }
    if (msg) spawnBubbleAt(rect.left + 30, rect.bottom + 20, msg);
  }
  function applySelfUpdateStatus(st, { notifyWorkshop = true, fromPoll = false } = {}) {
    if (!st || typeof st !== 'object') return;
    if (!fromPoll) {
      selfUpdatePollSeq += 1;
    }
    selfUpdateConsecutiveFailures = 0;
    const prev = lastSelfUpdateStatus;
    const wasActive = selfUpdatePending || isSelfUpdateActive(prev);
    const nextSt = prev?.state === 'restarting' && st.state === 'idle'
      ? resolveRestartedIdleStatus(prev, st)
      : { ...(prev || {}), ...st };
    lastSelfUpdateStatus = nextSt;
    selfUpdatePending = isSelfUpdateActive(nextSt);
    if (nextSt.state === 'restarting') {
      if (!selfUpdateRestartSince) selfUpdateRestartSince = Date.now();
    } else {
      selfUpdateRestartSince = 0;
    }
    if (nextSt.state === 'done' && nextSt.updatedFiles > 0 && nextSt.targetVersion) {
      lastGithubPulse = {
        ...(lastGithubPulse || {}),
        hasUpdate: false,
        currentVersion: nextSt.targetVersion,
        latestVersion: nextSt.targetVersion,
      };
    }
    if (selfUpdatePending) {
      startSelfUpdatePolling();
    } else {
      stopSelfUpdatePolling();
      if (selfUpdateToastPending && (wasActive || nextSt.state === 'error' || nextSt.state === 'done')) {
        selfUpdateToastPending = false;
        showSelfUpdateOutcomeBubble(nextSt);
      }
    }
    renderToolbar();
    if (notifyWorkshop && workshop) {
      workshop.syncSelfUpdateStatus?.(nextSt, { allowPolling: Boolean(workshop.isOpen?.()) });
    }
  }
  async function reconcileSelfUpdateStatus({ fromError = false } = {}) {
    if (!window.__GEMINEKO_SIDECAR_MODE__) return;
    const seq = ++selfUpdatePollSeq;
    try {
      const r = await originalFetch(resolveApiUrl('/api/system/update-status'), { cache: 'no-store' });
      if (seq !== selfUpdatePollSeq) return;
      if (r.ok) {
        const d = await r.json().catch(() => null);
        if (seq !== selfUpdatePollSeq) return;
        if (d?.github && typeof d.github === 'object') lastGithubPulse = d.github;
        if (d?.updater && typeof d.updater === 'object') {
          if (d.updater.state === 'restarting') {
            if (!selfUpdateRestartSince) selfUpdateRestartSince = Date.now();
            if (Date.now() - selfUpdateRestartSince > SELF_UPDATE_RESTART_TIMEOUT_MS) {
              applySelfUpdateStatus(resolveRestartedIdleStatus(lastSelfUpdateStatus, d.updater), { fromPoll: true });
              return;
            }
          }
          applySelfUpdateStatus(d.updater, { fromPoll: true });
          return;
        }
      }
    } catch {}
    if (seq !== selfUpdatePollSeq) return;
    if (lastSelfUpdateStatus?.state === 'restarting') {
      if (!selfUpdateRestartSince) selfUpdateRestartSince = Date.now();
      if (Date.now() - selfUpdateRestartSince <= SELF_UPDATE_RESTART_TIMEOUT_MS) {
        if (window.__GEMINEKO_UNIFIED_SWARM__ && typeof refreshUnifiedBridgeEndpoint === 'function') {
          void refreshUnifiedBridgeEndpoint(true);
        }
        return;
      }
      applySelfUpdateStatus(resolveRestartedIdleStatus(lastSelfUpdateStatus, {}), { fromPoll: true });
      return;
    }
    selfUpdateConsecutiveFailures += 1;
    if (fromError || (isSelfUpdateActive(lastSelfUpdateStatus) && selfUpdateConsecutiveFailures >= SELF_UPDATE_POLL_MAX_FAILURES)) {
      applySelfUpdateStatus({
        ...(lastSelfUpdateStatus || {}),
        state: 'error',
        progress: 0,
        lastError: '连接本地 Sidecar 同步更新状态失败，请稍后重试',
        message: '更新失败：连接本地 Sidecar 同步更新状态失败',
      }, { fromPoll: true });
    }
  }
  function startSelfUpdatePolling() {
    if (selfUpdatePollTimer || !window.__GEMINEKO_SIDECAR_MODE__) return;
    selfUpdatePollTimer = setInterval(() => {
      if (!selfUpdatePending && !isSelfUpdateActive(lastSelfUpdateStatus)) {
        stopSelfUpdatePolling();
        return;
      }
      if (selfUpdateRestartSince && Date.now() - selfUpdateRestartSince > SELF_UPDATE_RESTART_TIMEOUT_MS) {
        void reconcileSelfUpdateStatus();
        return;
      }
      if (document.hidden) return;
      void reconcileSelfUpdateStatus();
    }, 900);
  }
  let lastSidecarThemeConfig = null;
  let lastSidecarThemeTs = 0;
  let lastReportedHostScheme = '';
  let lastSidecarThemeSig = '';

  function resolveHostNativeDark(_root, reportedScheme = lastReportedHostScheme) {
    if (reportedScheme === 'dark') return true;
    if (reportedScheme === 'light') return false;
    try {
      return Boolean(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
    } catch {
      return false;
    }
  }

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

  function normDockPrefs(raw, base) {
    const d = raw && typeof raw === 'object' ? raw : {};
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

  function readLocalDockPrefs() {
    try {
      const raw = localStorage.getItem(DOCK_STORAGE_KEY);
      if (!raw) return null;
      return normDockPrefs(JSON.parse(raw));
    } catch {
      return null;
    }
  }

  function writeLocalDockPrefs(dock) {
    if (!dock || typeof dock !== 'object') return null;
    const clean = normDockPrefs(dock, readLocalDockPrefs());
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

  function getActiveSpriteQuality() {
    return normalizeSpriteQ(lastSidecarThemeConfig?.spriteQuality) || readLocalSpriteQ() || '1024';
  }

  let lastSpriteQuality = getActiveSpriteQuality();

  function readLocalTypography() {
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

  function writeLocalTypography(typo) {
    try {
      if (typo === null) {
        localStorage.removeItem(TYPO_STORAGE_KEY);
        return;
      }
      if (!typo || typeof typo !== 'object') return;
      const clean = {
        sidecarFontSize: Math.max(11, Math.min(22, Math.round(Number(typo.sidecarFontSize) || 14))),
        hostFontScale: Math.max(85, Math.min(135, Math.round(Number(typo.hostFontScale) || 100))),
      };
      localStorage.setItem(TYPO_STORAGE_KEY, JSON.stringify(clean));
    } catch {}
  }

  function mergeTypographyConfig(cfg) {
    if (!cfg || typeof cfg !== 'object') return cfg;
    let out = cfg;
    if (out.typography && typeof out.typography === 'object') {
      writeLocalTypography(out.typography);
    } else {
      const localTypo = readLocalTypography();
      if (localTypo) out = { ...out, typography: localTypo };
    }
    const cfgQ = normalizeSpriteQ(out.spriteQuality);
    if (cfgQ) {
      writeLocalSpriteQ(cfgQ);
    } else {
      const localQ = readLocalSpriteQ();
      if (localQ) out = { ...out, spriteQuality: localQ };
    }
    if (out.dock && typeof out.dock === 'object') {
      out = { ...out, dock: writeLocalDockPrefs(out.dock) };
    } else {
      const localDock = readLocalDockPrefs();
      if (localDock) out = { ...out, dock: localDock };
    }
    return out;
  }

  function computeThemeSyncSig(cfg, hostScheme) {
    if (!cfg || typeof cfg !== 'object') return '';
    return JSON.stringify([
      hostScheme || '',
      Number(cfg.updatedAt || 0),
      Boolean(cfg.enabled),
      cfg.preset || '',
      cfg.activeThemePackId || '',
      cfg.themeIntensity || '',
      cfg.spinnerStyle || '',
      cfg.spriteQuality || '',
      cfg.voice?.activeSkin || 'default',
      cfg.voice?.activeTitle || '',
      cfg.voice?.enabled ?? true,
      cfg.voice?.volume ?? 0.85,
      cfg.dock || null,
      cfg.typography || null,
      cfg.easterEggs || null,
    ]);
  }

  function syncSidecarHostTheme(cfg, hostScheme) {
    if (hostScheme === 'light' || hostScheme === 'dark') {
      lastReportedHostScheme = hostScheme;
    }
    const prevQ = lastSpriteQuality;
    const prevSkin = lastSidecarThemeConfig?.voice?.activeSkin || 'default';
    const prevTitle = lastSidecarThemeConfig?.voice?.activeTitle || '';
    if (cfg && typeof cfg === 'object') {
      lastSidecarThemeConfig = mergeTypographyConfig(cfg);
      lastSidecarThemeTs = Number(cfg.updatedAt || 0);
      lastSidecarThemeSig = computeThemeSyncSig(lastSidecarThemeConfig, lastReportedHostScheme);
    }
    const nextQ = getActiveSpriteQuality();
    const nextSkin = lastSidecarThemeConfig?.voice?.activeSkin || 'default';
    const nextTitle = lastSidecarThemeConfig?.voice?.activeTitle || '';
    if (nextQ !== prevQ || nextSkin !== prevSkin) {
      lastSpriteQuality = nextQ;
      try { chibiAvatarCache.clear(); chibiRawImgCache.clear(); } catch {}
      try { refreshAllSprites(); } catch {}
      const liveImg = document.querySelector('.gn-live-avatar');
      if (liveImg && typeof resolveLiveSpriteUrl === 'function') {
        const nextUrl = resolveLiveSpriteUrl(lastLiveActivity || {});
        liveImg.dataset.gnFallback = '0';
        liveImg.setAttribute('data-src', nextUrl);
        liveImg.src = nextUrl;
      }
    }
    if (nextTitle !== prevTitle) {
      try { renderToolbar(); } catch {}
    }
    const cur = lastSidecarThemeConfig;
    const root = document.documentElement;
    if (!root) return;
    if (!cur || cur.enabled === false) {
      root.removeAttribute('data-gn-preset');
      root.removeAttribute('data-gn-scheme');
      root.style.removeProperty('--gn-hive-accent');
      root.style.removeProperty('--gn-hive-accent-2');
      for (const fp of ['--gn-font-scale', '--gn-font-size', '--gn-avatar-size', '--text-2xs', '--text-xs', '--text-sm', '--text-base']) {
        root.style.removeProperty(fp);
      }
      return;
    }

    const pack = cur.activeThemePack && typeof cur.activeThemePack === 'object' ? cur.activeThemePack : null;
    const preset = cur.preset || 'auto';
    const hostDark = resolveHostNativeDark(root, lastReportedHostScheme);

    let scheme = hostDark ? 'dark' : 'light';
    if (pack && (pack.scheme === 'light' || pack.scheme === 'dark')) {
      scheme = pack.scheme;
    } else if (preset === 'nebula-day' || preset === 'cream-paper') {
      scheme = 'light';
    } else if (preset === 'starry-nest' || preset === 'carbon-obsidian') {
      scheme = 'dark';
    }

    const effPreset = preset === 'auto' ? (scheme === 'dark' ? 'starry-nest' : 'nebula-day') : preset;
    setAttrIfChanged(root, 'data-gn-scheme', scheme);
    setAttrIfChanged(root, 'data-gn-preset', effPreset);

    const acc = pack?.accent || {};
    root.style.setProperty('--gn-hive-accent', acc.primary || '#7c6cf6');
    root.style.setProperty('--gn-hive-accent-2', acc.accent2 || '#ec4899');

    const sidecarFontSize = Math.max(11, Math.min(22, Math.round(Number(cur?.typography?.sidecarFontSize) || 14)));
    const fontScale = Number((sidecarFontSize / 13).toFixed(3));
    const avatarSize = Math.max(44, Math.min(112, Math.round(Number(cur?.dock?.sidecarAvatarSize) || 64)));
    root.style.setProperty('--gn-avatar-size', `${avatarSize}px`);
    root.style.setProperty('--gn-font-scale', String(fontScale));
    root.style.setProperty('--gn-font-size', `${sidecarFontSize}px`);
    root.style.setProperty('--text-2xs', `${(11 * fontScale).toFixed(1)}px`);
    root.style.setProperty('--text-xs', `${(12 * fontScale).toFixed(1)}px`);
    root.style.setProperty('--text-sm', `${(13 * fontScale).toFixed(1)}px`);
    root.style.setProperty('--text-base', `${(14 * fontScale).toFixed(1)}px`);
    const fontValEl = document.querySelector('#gemineko-toolbar .gn-font-val');
    if (fontValEl) fontValEl.textContent = `${sidecarFontSize}px`;
    const fontGroupEl = document.querySelector('#gemineko-toolbar .gn-font-step-group');
    if (fontGroupEl) fontGroupEl.setAttribute('title', `当前侧栏字号 ${sidecarFontSize}px`);
  }

  function resolveApiUrl(p) {
    const raw = String(p || '');
    const base = typeof window !== 'undefined' && typeof window.__GEMINEKO_API_BASE__ === 'string'
      ? window.__GEMINEKO_API_BASE__.replace(/\/+$/, '')
      : '';
    if (base && raw.startsWith('/')) return `${base}${raw}`;
    return raw;
  }

  async function openExternalSafe(url) {
    const target = String(url || lastGithubPulse?.repoUrl || 'https://github.com/AEmbers/gemineko-hive');
    if (window.__GEMINEKO_SIDECAR_MODE__) {
      try {
        const headers = { 'Content-Type': 'application/json' };
        if (window.__SIDECAR_TOKEN__) headers['x-sidecar-token'] = window.__SIDECAR_TOKEN__;
        const r = await originalFetch(resolveApiUrl('/api/open-external'), {
          method: 'POST',
          headers,
          body: JSON.stringify({ url: target }),
        });
        if (r.ok) return true;
      } catch {
        /* fallback */
      }
    }
    try { window.open(target, '_blank', 'noopener,noreferrer'); } catch {}
    return false;
  }

  const SIDECAR_VOICE_CLIENT_ID = 'sidecar-' + Math.random().toString(36).slice(2, 10);
  let sidecarVoiceCatalog = null;
  let lastSidecarPassiveVoiceAt = -Infinity;
  let swarmVoiceInitialized = false;
  let lastSwarmVoiceSeq = 0;
  let prevSwarmFinished = null;
  let reportedFirstSwarm = false;
  let sidecarCurrentAudio = null;
  let sidecarIsSpeaking = false;
  let sidecarSpeechToken = 0;
  let sidecarPendingVoice = null;
  let sidecarFinishTimer = null;
  let sidecarGapTimer = null;
  let sidecarVoiceSse = null;
  let sidecarSseReconnectTimer = null;
  let triggerSidecarThemeSync = null;
  const prevSwarmMemberStatus = new Map();

  function clearSidecarVoiceTimers() {
    if (sidecarFinishTimer) {
      clearTimeout(sidecarFinishTimer);
      sidecarFinishTimer = null;
    }
    if (sidecarGapTimer) {
      clearTimeout(sidecarGapTimer);
      sidecarGapTimer = null;
    }
  }

  function stopSidecarVoice({ clearPending = true } = {}) {
    sidecarSpeechToken += 1;
    clearSidecarVoiceTimers();
    if (clearPending) sidecarPendingVoice = null;
    if (sidecarCurrentAudio) {
      try {
        sidecarCurrentAudio.pause();
        sidecarCurrentAudio.currentTime = 0;
      } catch {}
      sidecarCurrentAudio = null;
    }
    sidecarIsSpeaking = false;
  }

  function claimSidecarVoice() {
    if (!window.__GEMINEKO_SIDECAR_MODE__) return;
    try {
      const headers = { 'Content-Type': 'application/json' };
      if (window.__SIDECAR_TOKEN__) headers['x-sidecar-token'] = window.__SIDECAR_TOKEN__;
      originalFetch(resolveApiUrl('/api/voice/claim'), {
        method: 'POST',
        headers,
        body: JSON.stringify({ clientId: SIDECAR_VOICE_CLIENT_ID }),
      }).catch(() => {});
    } catch {}
  }

  function closeSidecarVoiceSync() {
    if (sidecarSseReconnectTimer) {
      clearTimeout(sidecarSseReconnectTimer);
      sidecarSseReconnectTimer = null;
    }
    if (sidecarVoiceSse) {
      try { sidecarVoiceSse.close(); } catch {}
      sidecarVoiceSse = null;
    }
  }

  function ensureSidecarVoiceSync(forceReconnect = false) {
    if (!window.__GEMINEKO_SIDECAR_MODE__ || typeof window.EventSource !== 'function') return;
    if (!window.__GEMINEKO_SIDECAR_SSE_UNLOAD_BOUND__) {
      window.__GEMINEKO_SIDECAR_SSE_UNLOAD_BOUND__ = true;
      const releaseOnUnload = () => {
        closeSidecarVoiceSync();
        stopSidecarVoice({ clearPending: true });
        stopSelfUpdatePolling();
      };
      window.addEventListener('beforeunload', releaseOnUnload, { once: true });
      window.addEventListener('pagehide', releaseOnUnload);
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
          // 后台隐藏面板立即释放 SSE 槽位，避免多会话/抽屉堆积打满 Chromium 同源 6 连接池
          closeSidecarVoiceSync();
        } else {
          if (sidecarSseReconnectTimer) clearTimeout(sidecarSseReconnectTimer);
          sidecarSseReconnectTimer = setTimeout(() => {
            sidecarSseReconnectTimer = null;
            if (!document.hidden) ensureSidecarVoiceSync(false);
          }, 120);
          if (selfUpdatePending || isSelfUpdateActive(lastSelfUpdateStatus)) {
            void reconcileSelfUpdateStatus();
          }
        }
      });
    }
    if (document.hidden) {
      closeSidecarVoiceSync();
      return;
    }
    if (sidecarVoiceSse) {
      if (!forceReconnect) return;
      closeSidecarVoiceSync();
    }
    try {
      const tok = encodeURIComponent(window.__SIDECAR_TOKEN__ || '');
      sidecarVoiceSse = new window.EventSource(resolveApiUrl(`/api/host-events?role=sidecar&token=${tok}`));
      sidecarVoiceSse.addEventListener('superseded', () => {
        // 已被更新的活跃面板取代，主动关闭停止浏览器原生 EventSource 自动重连互踢
        closeSidecarVoiceSync();
      });
      sidecarVoiceSse.addEventListener('voice-claim', (ev) => {
        try {
          const data = JSON.parse(String(ev.data || 'null'));
          if (data?.clientId && data.clientId !== SIDECAR_VOICE_CLIENT_ID) {
            stopSidecarVoice({ clearPending: true });
          }
        } catch {}
      });
      sidecarVoiceSse.addEventListener('theme-config', (ev) => {
        try {
          const payload = JSON.parse(String(ev.data || 'null'));
          const cfg = payload?.config && typeof payload.config === 'object' ? payload.config : payload;
          if (!cfg || typeof cfg !== 'object') return;
          const hostScheme = payload?.hostScheme || lastReportedHostScheme;
          const nextSig = computeThemeSyncSig(cfg, hostScheme);
          if (nextSig !== lastSidecarThemeSig) {
            syncSidecarHostTheme(cfg, hostScheme);
            workshop?.syncExternalConfig?.(cfg);
          }
        } catch {}
      });
      sidecarVoiceSse.addEventListener('open', () => {
        if (selfUpdatePending || isSelfUpdateActive(lastSelfUpdateStatus)) {
          void reconcileSelfUpdateStatus();
        }
      });
      sidecarVoiceSse.addEventListener('self-update-progress', (ev) => {
        try {
          const st = JSON.parse(String(ev.data || 'null'));
          if (!st || typeof st !== 'object') return;
          applySelfUpdateStatus(st);
        } catch {}
      });
      sidecarVoiceSse.onerror = () => {
        if (document.hidden) {
          closeSidecarVoiceSync();
          return;
        }
        if (!window.__GEMINEKO_UNIFIED_SWARM__ || typeof refreshUnifiedBridgeEndpoint !== 'function') return;
        if (sidecarSseReconnectTimer) return;
        sidecarSseReconnectTimer = setTimeout(() => {
          sidecarSseReconnectTimer = null;
          if (!document.hidden) void refreshUnifiedBridgeEndpoint(true);
        }, 380);
      };
    } catch {
      sidecarVoiceSse = null;
    }
  }

  function finishSidecarSpeech(myToken) {
    if (myToken !== sidecarSpeechToken) return;
    clearSidecarVoiceTimers();
    sidecarCurrentAudio = null;
    sidecarIsSpeaking = false;
    const next = sidecarPendingVoice;
    sidecarPendingVoice = null;
    if (next) {
      sidecarGapTimer = setTimeout(() => {
        sidecarGapTimer = null;
        startSidecarSpeechItem(next);
      }, 240);
    }
  }

  function startSidecarSpeechItem(item) {
    if (!item) return;
    stopSidecarVoice({ clearPending: false });
    claimSidecarVoice();
    ensureSidecarVoiceSync();
    const myToken = sidecarSpeechToken;
    sidecarIsSpeaking = true;

    if (item.subtitle && !item.suppressBubble) {
      const vw = window.innerWidth || 400;
      const vh = window.innerHeight || 600;
      let targetEl = item.anchorEl && item.anchorEl.isConnected ? item.anchorEl : null;
      let anchor = targetEl && typeof targetEl.getBoundingClientRect === 'function' ? targetEl.getBoundingClientRect() : null;
      const validRect = (r) => Boolean(r && r.width > 4 && r.height > 4 && r.right > 2 && r.left < vw - 2 && r.bottom > 2 && r.top < vh - 2);
      if (!validRect(anchor)) {
        const hostSprite = document.querySelector(`.gn-sprite-host[data-role="${item.role}"], .gn-sprite-host`);
        const sr = hostSprite && hostSprite.getBoundingClientRect ? hostSprite.getBoundingClientRect() : null;
        anchor = validRect(sr) ? sr : null;
      }
      const bx = anchor ? anchor.left + anchor.width / 2 : vw / 2;
      const by = anchor ? anchor.top : 96;
      spawnBubbleAt(bx, by, item.subtitle);
    }
    if (item.soundOn && item.vol > 0 && item.audioUrl) {
      try {
        const a = new Audio(item.audioUrl);
        a.volume = item.vol;
        sidecarCurrentAudio = a;
        const done = () => finishSidecarSpeech(myToken);
        a.addEventListener('ended', done, { once: true });
        a.addEventListener('error', () => {
          if (myToken === sidecarSpeechToken && item.fallbackVariant) playMeow(item.fallbackVariant);
          done();
        }, { once: true });
        sidecarFinishTimer = setTimeout(done, 12_000);
        a.play().catch(() => {
          if (myToken === sidecarSpeechToken && item.fallbackVariant) playMeow(item.fallbackVariant);
          done();
        });
        return;
      } catch {
        if (item.fallbackVariant) playMeow(item.fallbackVariant);
        finishSidecarSpeech(myToken);
        return;
      }
    }
    sidecarFinishTimer = setTimeout(() => finishSidecarSpeech(myToken), sidecarPendingVoice ? 2600 : 1200);
  }

  function loadSidecarVoiceCatalog() {
    if (!window.__GEMINEKO_SIDECAR_MODE__ || sidecarVoiceCatalog) return;
    ensureSidecarVoiceSync();
    originalFetch(resolveApiUrl('/api/voice/catalog'))
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (d?.ok) sidecarVoiceCatalog = d; })
      .catch(() => {});
  }

  function playSidecarRoleVoice(role = 'neon', voiceId = '', categoryKey = 'swarm', opts = {}) {
    const c = lastSidecarThemeConfig;
    if (c && (c.enabled === false || c.focusMode === true)) return false;
    if (categoryKey === 'swarm' && document.visibilityState !== 'visible') return false;
    const now = Date.now();
    const mode = opts.mode || 'interrupt';
    if ((categoryKey === 'swarm' || categoryKey === 'events') && !opts.bypassCooldown && now - lastSidecarPassiveVoiceAt < 90_000) {
      return false;
    }
    const lines = sidecarVoiceCatalog?.lines || {};
    const entry = lines[voiceId];
    const safeRole = ['neon', 'hydrogen', 'helium', 'carbon', 'claude', 'gpt'].includes(role) ? role : 'neon';
    const lineObj = entry?.roles?.[safeRole] || entry?.roles?.neon;
    if (!lineObj && !opts.fallbackAudio) return false;
    if (mode === 'drop-if-busy' && sidecarIsSpeaking) return false;

    if (categoryKey === 'swarm' && !opts.bypassCooldown) {
      lastSidecarPassiveVoiceAt = now;
    }

    const vCfg = c?.voice || {};
    const soundOn = prefs.sound && c?.easterEggs?.soundEnabled !== false && vCfg.enabled !== false && (categoryKey === 'swarm' ? vCfg.swarm !== false : vCfg.easterEggs !== false);
    const h = new Date().getHours();
    const vol = Math.max(0, Math.min(1, Number(vCfg.volume ?? 0.85) * (h >= 23 || h < 5 ? 0.45 : 1)));
    const isEn = prefs.locale === 'en' || c?.i18n?.mode === 'off';
    const subtitle = lineObj ? (isEn ? (lineObj.en || lineObj.zh) : lineObj.zh) : '';
    const audioUrl = entry ? resolveApiUrl(`/gemineko-audio/voices/${safeRole}/${encodeURIComponent(voiceId)}.mp3?v=0.9`) : (opts.fallbackAudio ? resolveApiUrl(`/gemineko-audio/${encodeURIComponent(opts.fallbackAudio)}?v=0.9`) : '');
    const item = {
      role: safeRole,
      voiceId,
      subtitle,
      suppressBubble: Boolean(opts.suppressBubble),
      anchorEl: opts.anchorEl || null,
      soundOn,
      vol,
      audioUrl,
      fallbackVariant: opts.fallbackVariant || '',
    };

    if (mode === 'queue' && sidecarIsSpeaking) {
      sidecarPendingVoice = item;
      return true;
    }
    if (mode === 'interrupt') {
      sidecarPendingVoice = null;
    }
    startSidecarSpeechItem(item);
    return true;
  }

  function processSwarmVoiceSignals(snap) {
    if (!snap || demoActive || !window.__GEMINEKO_SIDECAR_MODE__) return;
    loadSidecarVoiceCatalog();
    const msgs = Array.isArray(snap.messages) ? snap.messages : [];
    const maxSeq = msgs.reduce((mx, m) => Math.max(mx, Number(m?.seq) || 0), 0);
    const membersArr = Array.isArray(snap.members) ? snap.members : Object.entries(snap.members || {}).map(([name, m]) => ({ name, ...(m || {}) }));

    if (!swarmVoiceInitialized) {
      swarmVoiceInitialized = true;
      lastSwarmVoiceSeq = maxSeq;
      prevSwarmFinished = Boolean(snap.finished);
      membersArr.forEach((m) => { if (m?.name) prevSwarmMemberStatus.set(m.name, String(m.status || '')); });
      return;
    }

    if (Boolean(snap.finished) && prevSwarmFinished === false) {
      prevSwarmFinished = true;
      playSidecarRoleVoice(lastLiveActivity?.role || 'neon', 'swarm-all-done', 'swarm');
    } else {
      prevSwarmFinished = Boolean(snap.finished);
    }

    for (const m of membersArr) {
      if (!m?.name) continue;
      const prevSt = prevSwarmMemberStatus.get(m.name);
      const curSt = String(m.status || '');
      prevSwarmMemberStatus.set(m.name, curSt);
      if (prevSt && prevSt !== 'retired' && prevSt !== 'killed' && (curSt === 'retired' || curSt === 'killed')) {
        const ch = resolveMemberCharacter(m.name);
        playSidecarRoleVoice(ch.kind, 'swarm-kill', 'swarm', { mode: 'drop-if-busy' });
      }
    }

    const newMsgs = msgs.filter((m) => (Number(m?.seq) || 0) > lastSwarmVoiceSeq);
    if (maxSeq > lastSwarmVoiceSeq) lastSwarmVoiceSeq = maxSeq;
    for (const msg of newMsgs) {
      const sender = resolveMemberCharacter(msg.agent || 'coordinator');
      const txt = String(msg.text || '');
      const mentions = Array.isArray(msg.mentions) ? msg.mentions : [];
      if (/打回|返工|不通过|reject|修改重提/i.test(txt) && mentions.length > 0) {
        const criticPlayed = playSidecarRoleVoice(sender.kind, 'swarm-reject-critic', 'swarm');
        if (criticPlayed) {
          const targetRole = resolveMemberCharacter(mentions[0]).kind;
          playSidecarRoleVoice(targetRole, 'swarm-reject-reply', 'swarm', { bypassCooldown: true, mode: 'queue' });
        }
        break;
      }
      if (sender.name === 'coordinator' && mentions.length > 0) {
        const targetRole = resolveMemberCharacter(mentions[0]).kind;
        if (playSidecarRoleVoice(targetRole, 'swarm-assign', 'swarm', { mode: 'drop-if-busy' })) break;
      }
      if (sender.name !== 'coordinator' && /交付|已完成|已合入|all green|delivered|pass/i.test(txt)) {
        if (playSidecarRoleVoice(sender.kind, 'swarm-deliver', 'swarm', { mode: 'drop-if-busy' })) break;
      }
    }
  }

  function ingestMembersFromSnap(snap) {
    if (!snap || !snap.members) return;
    if (Array.isArray(snap.members)) {
      for (const m of snap.members) {
        if (!m || !m.name) continue;
        memberInfoMap.set(m.name, {
          model: String(m.model || ''),
          role: String(m.role || ''),
          status: String(m.status || ''),
          geminekoRole: String(m.geminekoRole || ''),
          action: String(m.action || ''),
          actionLabel: String(m.actionLabel || ''),
          phase: String(m.phase || ''),
          lastTool: String(m.lastTool || ''),
        });
      }
    } else if (typeof snap.members === 'object') {
      for (const [k, m] of Object.entries(snap.members)) {
        if (!m) continue;
        memberInfoMap.set(k, {
          model: String(m.model || ''),
          role: String(m.role || ''),
          status: String(m.status || ''),
          geminekoRole: String(m.geminekoRole || ''),
          action: String(m.action || ''),
          actionLabel: String(m.actionLabel || ''),
          phase: String(m.phase || ''),
          lastTool: String(m.lastTool || ''),
        });
      }
    }
    if (Array.isArray(snap.messages)) {
      for (const msg of snap.messages) {
        const names = [msg?.agent, ...(Array.isArray(msg?.mentions) ? msg.mentions : [])];
        for (const rawName of names) {
          const clean = String(rawName || '').replace(/^@/, '').trim();
          if (clean && clean !== 'all' && !memberInfoMap.has(clean)) {
            memberInfoMap.set(clean, {
              model: '',
              role: clean === 'coordinator' ? 'coordinator' : 'worker',
              status: 'retired',
              geminekoRole: '',
              action: '',
              actionLabel: '',
              phase: '',
              lastTool: '',
            });
          }
        }
      }
    }
    processSwarmVoiceSignals(snap);
  }

  const RING_PALETTE = [
    '#8B5CF6',
    '#EC4899',
    '#06B6D4',
    '#F59E0B',
    '#10B981',
    '#3B82F6',
    '#F43F5E',
    '#A855F7',
  ];

  function hashMember(s) {
    let h = 13;
    for (const ch of String(s || '')) h = (h * 33 + ch.charCodeAt(0)) >>> 0;
    return h;
  }

  function normalizeAgentName(name) {
    const leadName = window.SwarmHive?.leadName || 'coordinator';
    if (name === leadName || name === 'coordinator') return 'coordinator';
    return String(name || 'worker');
  }

  function classifyModelKind(modelStr, lowName) {
    const s = `${modelStr} ${lowName}`.toLowerCase();
    if (/claude|sonnet|opus|haiku/.test(s)) return 'claude';
    if (/gpt|codex|\bsol\b|\bastra\b|\bo1\b|\bo3\b|\bo4\b/.test(s)) return 'gpt';
    if (/carbon|ultra|argon/.test(s)) return 'carbon';
    if (/helium/.test(s)) return 'helium';
    if (/hydrogen|flash|lite/.test(s)) return 'hydrogen';
    return 'neon';
  }

  function normalizeSpriteAction(explicitAction, explicitState, info) {
    const raw = String(explicitAction || info?.action || '').toLowerCase();
    if (raw === 'thinking' || raw === 'reading' || raw === 'editing' || raw === 'running' || raw === 'asking' || raw === 'idle') {
      return raw;
    }
    const st = String(explicitState || info?.status || 'working').toLowerCase();
    if (st === 'parked' || st === 'landed' || st === 'done' || st === 'idle' || st === 'waiting' || st === 'retired') {
      return 'idle';
    }
    return 'thinking';
  }

  /**
   * 从关系图 SVG `<g class="node">` 的 `<title>` 解析完整无截断成员 ID，并自动补全缺失的元信息缓存。
   * 格式如：`audit-acct · worker · gemini-4-hydrogen-high · retired · ...`
   */
  function extractFullNodeIdFromGroup(g) {
    if (!g) return '';
    if (g.dataset && g.dataset.gnNodeId) return g.dataset.gnNodeId;
    const titleText = g.querySelector('title')?.textContent || '';
    const firstLine = titleText.split(/\r?\n/)[0].trim();
    if (firstLine) {
      let fullId = '';
      const dotIdx = firstLine.indexOf(' · ');
      const parenIdx = firstLine.indexOf(' (');
      if (dotIdx > 0) fullId = firstLine.slice(0, dotIdx).trim();
      else if (parenIdx > 0) fullId = firstLine.slice(0, parenIdx).trim();
      else fullId = firstLine;

      fullId = fullId.replace(/^@/, '').trim();
      if (fullId) {
        if (g.dataset) g.dataset.gnNodeId = fullId;
        if (!memberInfoMap.has(fullId) && dotIdx > 0) {
          const parts = firstLine.split(' · ').map((s) => s.trim());
          const role = parts[1] || (fullId === 'coordinator' ? 'coordinator' : 'worker');
          const model = parts[2] || '';
          const status = parts[3] || '';
          memberInfoMap.set(fullId, {
            model,
            role,
            status,
            geminekoRole: classifyModelKind(model, fullId),
            action: '',
            actionLabel: '',
            phase: role === 'coordinator' ? 'planner' : 'executor',
            lastTool: '',
          });
        }
        return fullId;
      }
    }
    const textEl = g.querySelector('text.node-label, text');
    return (textEl?.dataset?.gnRawLabel || textEl?.textContent || '').replace(/^@/, '').trim();
  }

  function resolveMemberCharacter(rawName, explicitState) {
    const name = normalizeAgentName(rawName);
    const info = memberInfoMap.get(name);
    const state = explicitState || info?.status || 'working';
    const isCoordinator = name === 'coordinator' || info?.role === 'coordinator';
    const asleep = state === 'parked' || state === 'landed' || state === 'done' || state === 'idle' || state === 'waiting' || state === 'retired';

    let spriteRole = info?.geminekoRole || classifyModelKind(info?.model || '', name);
    if (prefs.roleMode === 'all-hachimi') {
      const hachimiCats = ['neon', 'hydrogen', 'helium', 'carbon'];
      spriteRole = isCoordinator ? 'neon' : hachimiCats[hashMember(name) % hachimiCats.length];
    }

    const action = normalizeSpriteAction(info?.action, state, info);
    const pixelKind = isCoordinator && prefs.artStyle === 'pixel' ? 'queen' : spriteRole;
    const ringColor = isCoordinator ? '#F59E0B' : RING_PALETTE[hashMember(name) % RING_PALETTE.length];

    return {
      name,
      isCoordinator,
      kind: spriteRole,
      pixelKind,
      action,
      displayAction: info?.action || action,
      actionLabel: info?.actionLabel || ACTION_LABELS[action] || '思考中',
      state,
      asleep: action === 'idle' || asleep,
      ringColor,
      model: info?.model || '',
    };
  }

  function getSpriteBaseUrl() {
    if (typeof window.__GEMINEKO_SPRITE_BASE__ === 'string' && window.__GEMINEKO_SPRITE_BASE__) {
      return window.__GEMINEKO_SPRITE_BASE__.replace(/\/+$/, '');
    }
    return '/gemineko-sprites';
  }

  function getSidecarSkinSuffix() {
    const s = String(lastSidecarThemeConfig?.voice?.activeSkin || 'default').trim().toLowerCase();
    return s && s !== 'default' ? `&skin=${encodeURIComponent(s)}` : '';
  }

  function getChibiSpriteUrl(role, action) {
    const r = ['neon', 'hydrogen', 'helium', 'carbon', 'claude', 'gpt'].includes(role) ? role : 'neon';
    const a = ['thinking', 'reading', 'editing', 'running', 'asking', 'idle'].includes(action) ? action : 'thinking';
    return `${getSpriteBaseUrl()}/${r}-${a}.png?q=${getActiveSpriteQuality()}${getSidecarSkinSuffix()}&v=0.9.0`;
  }

  function resolveLiveSpriteUrl(act) {
    const r = ['neon', 'hydrogen', 'helium', 'carbon', 'claude', 'gpt'].includes(act?.role) ? act.role : 'neon';
    const a = ['thinking', 'reading', 'editing', 'running', 'asking', 'idle'].includes(act?.action) ? act.action : 'thinking';
    const rawFile = String(act?.spriteFile || '').trim();
    const validFile = /^(neon|hydrogen|helium|carbon|claude|gpt)-(thinking|reading|editing|running|asking|idle)\.png$/i.test(rawFile)
      ? rawFile.toLowerCase()
      : `${r}-${a}.png`;
    return `${getSpriteBaseUrl()}/${validFile}?q=${getActiveSpriteQuality()}${getSidecarSkinSuffix()}&v=0.9.0`;
  }

  function attachSpriteFallback(imgEl, role) {
    if (!imgEl || imgEl.dataset.gnErrBound === '1') return;
    imgEl.dataset.gnErrBound = '1';
    imgEl.addEventListener('error', () => {
      if (imgEl.dataset.gnFallback === '1') return;
      imgEl.dataset.gnFallback = '1';
      const r = ['neon', 'hydrogen', 'helium', 'carbon', 'claude', 'gpt'].includes(role) ? role : 'neon';
      imgEl.src = `${getSpriteBaseUrl()}/${r}-thinking.png?q=${getActiveSpriteQuality()}${getSidecarSkinSuffix()}&v=0.9.0`;
    });
  }

  // 离屏透明底圆环精灵缓存（仅绘轻盈彩色光环，绝不填充白色底）
  const chibiAvatarCache = new Map();
  const chibiRawImgCache = new Map();

  function warmChibiImg(srcUrl, onReady) {
    if (chibiRawImgCache.has(srcUrl)) {
      const entry = chibiRawImgCache.get(srcUrl);
      if (entry.loaded && onReady) onReady(entry.img);
      return entry.img;
    }
    const img = new Image();
    const rec = { img, loaded: false };
    chibiRawImgCache.set(srcUrl, rec);
    img.onload = () => {
      rec.loaded = true;
      chibiAvatarCache.clear();
      if (onReady) onReady(img);
    };
    img.src = srcUrl;
    return img;
  }

  for (const r of ['neon', 'hydrogen', 'helium', 'carbon', 'claude', 'gpt']) {
    warmChibiImg(getChibiSpriteUrl(r, r === 'gpt' ? 'idle' : 'thinking'));
  }

  function getSpriteSrcForGifOrMsg(rawName, explicitState) {
    const ch = resolveMemberCharacter(rawName, explicitState);
    if (prefs.artStyle === 'pixel') {
      return getPixelSpriteDataUri({
        kind: ch.pixelKind,
        memberName: ch.name,
        roleMode: prefs.roleMode,
        action: ch.displayAction,
        state: ch.state,
        frame: 0,
      });
    }
    const rawUrl = getChibiSpriteUrl(ch.kind, ch.action);
    warmChibiImg(rawUrl);
    // 直接返回原生透明 4 帧 APNG，避免 canvas.toDataURL 压扁动效
    return rawUrl;
  }

  // Web Audio 轻量喵呜/叮咚/侧栏彩蛋合成音效
  let audioCtx = null;
  function isSidecarEggAllowed() {
    const c = lastSidecarThemeConfig;
    if (c && (c.enabled === false || c.focusMode === true)) return false;
    return true;
  }
  function isSidecarEggSoundOn() {
    if (!prefs.sound || !isSidecarEggAllowed()) return false;
    if (lastSidecarThemeConfig?.easterEggs?.soundEnabled === false) return false;
    return true;
  }
  function playSidecarEggVoice(fileName, fallbackVariant = 'crunch') {
    if (!isSidecarEggSoundOn()) return;
    stopSidecarVoice({ clearPending: true });
    claimSidecarVoice();
    ensureSidecarVoiceSync();
    const myToken = sidecarSpeechToken;
    sidecarIsSpeaking = true;
    try {
      const audio = new Audio(resolveApiUrl(`/gemineko-audio/${encodeURIComponent(fileName)}?v=0.8.2`));
      audio.volume = 0.9;
      sidecarCurrentAudio = audio;
      const done = () => finishSidecarSpeech(myToken);
      audio.addEventListener('ended', done, { once: true });
      audio.addEventListener('error', () => {
        if (myToken === sidecarSpeechToken) playMeow(fallbackVariant);
        done();
      }, { once: true });
      sidecarFinishTimer = setTimeout(done, 12_000);
      const p = audio.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => {
          if (myToken === sidecarSpeechToken) playMeow(fallbackVariant);
          done();
        });
      }
    } catch {
      playMeow(fallbackVariant);
      finishSidecarSpeech(myToken);
    }
  }
  function playMeow(variant = 'pat') {
    if (!prefs.sound) return;
    if ((variant === 'zoomies' || variant === 'crunch' || variant === 'alchemy') && !isSidecarEggSoundOn()) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const now = audioCtx.currentTime;
      const playFreq = (type, f0, f1, dur, peak = 0.08, delay = 0) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        const t0 = now + delay;
        osc.type = type;
        osc.frequency.setValueAtTime(f0, t0);
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
        gain.gain.setValueAtTime(0.001, t0);
        gain.gain.exponentialRampToValueAtTime(peak, t0 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(t0);
        osc.stop(t0 + dur + 0.02);
      };
      if (variant === 'zoomies') {
        [0, 0.16, 0.34].forEach((d, i) => playFreq('sawtooth', 420 + i * 110, 1180, 0.14, 0.055, d));
      } else if (variant === 'crunch') {
        [0, 0.11, 0.22].forEach((d) => playFreq('square', 780, 260, 0.07, 0.06, d));
        playFreq('triangle', 880, 1174, 0.16, 0.06, 0.32);
      } else if (variant === 'alchemy') {
        [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => playFreq('triangle', f, f * 1.03, 0.18, 0.06, i * 0.07));
      } else if (variant === 'poke') {
        playFreq('triangle', 520, 920, 0.08, 0.08, 0);
        playFreq('triangle', 920, 640, 0.14, 0.07, 0.08);
      } else {
        playFreq('sine', 680, 880, 0.08, 0.08, 0);
        playFreq('sine', 880, 740, 0.09, 0.07, 0.07);
      }
    } catch {
      /* ignore */
    }
  }

  const POKE_LINES = {
    'neko-zh': [
      '坏了，捅了基米窝了喵！',
      '喵呜！谁戳了本喵的猫耳！',
      '快干活喵！不许摸鱼！',
      '哈基米能量溢出啦～',
      '再戳一口 95 分严审圣女要打回重写了哼！',
      '别晃猫窝呀，小龙娘的算力要掉出来啦～',
    ],
    zh: [
      '触发猫窝振动！全体成员加速中',
      '协调者正在重新对齐全部任务！',
      '成员动作与立绘全检刷新完成',
      '检测到互动点击，团队士气 +10%',
    ],
    en: [
      'Oops, poked the Gemineko Hive!',
      'Neko squad startled — full speed ahead!',
      'Heads up! Coordinator is checking the nest!',
      'Headpat received! Morale +100%!',
    ],
  };

  function spawnBubbleAt(x, y, text) {
    const el = document.createElement('div');
    el.className = 'gn-float-bubble';
    el.textContent = text;
    el.style.visibility = 'hidden';
    el.style.left = '0px';
    el.style.top = '0px';
    document.body.appendChild(el);
    const vw = window.innerWidth || 400;
    const vh = window.innerHeight || 600;
    const padX = 10;
    const topSafe = 14;
    const bottomSafe = 14;
    const r1 = el.getBoundingClientRect ? el.getBoundingClientRect() : null;
    const bw = Math.min(Math.max(48, vw - padX * 2), Math.ceil((r1 && r1.width) || el.offsetWidth || 200));
    const bh = Math.ceil((r1 && r1.height) || el.offsetHeight || 34);
    const half = Math.ceil(bw / 2);
    const minLeft = Math.min(vw - padX, half + padX);
    const maxLeft = Math.max(minLeft, vw - half - padX);
    const safeX = Number.isFinite(x) ? x : vw / 2;
    const safeY = Number.isFinite(y) ? y : 96;
    let safeLeft = Math.max(minLeft, Math.min(maxLeft, Math.round(safeX)));
    el.style.left = `${safeLeft}px`;
    const r2 = el.getBoundingClientRect ? el.getBoundingClientRect() : null;
    const finalW = Math.ceil((r2 && r2.width) || el.offsetWidth || bw);
    const finalH = Math.ceil((r2 && r2.height) || el.offsetHeight || bh);
    if (finalW !== bw) {
      const half2 = Math.ceil(finalW / 2);
      const minL2 = Math.min(vw - padX, half2 + padX);
      const maxL2 = Math.max(minL2, vw - half2 - padX);
      safeLeft = Math.max(minL2, Math.min(maxL2, Math.round(safeX)));
      el.style.left = `${safeLeft}px`;
    }
    const aboveTop = Math.round(safeY - finalH - 8);
    const safeTop = aboveTop >= topSafe
      ? Math.min(Math.max(topSafe, vh - finalH - bottomSafe), aboveTop)
      : Math.max(topSafe, Math.min(Math.max(topSafe, vh - finalH - bottomSafe), Math.round(safeY + 8)));
    el.style.top = `${safeTop}px`;
    el.style.visibility = '';
    setTimeout(() => el.remove(), 2350);
  }

  function triggerPokeHive() {
    playMeow('poke');
    document.body.classList.remove('gn-poked');
    void document.body.offsetWidth;
    document.body.classList.add('gn-poked');
    setTimeout(() => document.body.classList.remove('gn-poked'), 1150);
    if (window.__GEMINEKO_SIDECAR_MODE__ && workshop?.triggerSidecarEgg) {
      workshop.triggerSidecarEgg('hive-poke-burst');
    }

    const pool = POKE_LINES[prefs.locale] || POKE_LINES['neko-zh'];
    const sprites = [...document.querySelectorAll('.gn-sprite-host')];
    const picks = sprites.slice(0, 5);
    if (!picks.length) {
      spawnBubbleAt(window.innerWidth / 2, 120, pool[0]);
      return;
    }
    picks.forEach((node, idx) => {
      const rect = node.getBoundingClientRect();
      const line = pool[(idx + Math.floor(Math.random() * pool.length)) % pool.length];
      setTimeout(() => {
        spawnBubbleAt(rect.left + rect.width / 2, rect.top, line);
      }, idx * 90);
    });
  }

  async function unlockSidecarEgg(eggId, label) {
    if (!isSidecarEggAllowed() || !window.__GEMINEKO_SIDECAR_MODE__) return;
    try {
      const headers = { 'Content-Type': 'application/json' };
      if (window.__SIDECAR_TOKEN__) headers['X-Sidecar-Token'] = window.__SIDECAR_TOKEN__;
      const resp = await originalFetch(resolveApiUrl('/api/theme/egg/unlock'), {
        method: 'POST',
        headers,
        body: JSON.stringify({ id: eggId }),
      });
      if (!resp.ok) return;
      const data = await resp.json();
      if (data?.config) {
        syncSidecarHostTheme(data.config);
        workshop?.syncExternalConfig?.(data.config);
      }
      if (data?.newlyUnlocked) {
        const count = Array.isArray(data.unlocked) ? data.unlocked.length : 1;
        spawnBubbleAt(window.innerWidth / 2, 74, `🥚 解锁彩蛋（${count}/${data.total || 13}）：${label}`);
      }
      if (data?.completedAll && data?.newlyUnlocked) {
        setTimeout(() => {
          triggerSidecarSupremeShowcase();
          originalFetch(resolveApiUrl('/api/theme/event'), {
            method: 'POST',
            headers,
            body: JSON.stringify({ type: 'supreme-maodie-parade', source: 'sidecar' }),
          }).catch(() => {});
        }, 700);
      }
    } catch {
      /* ignore */
    }
  }

  function triggerSidecarZoomies() {
    if (!isSidecarEggAllowed()) return;
    const avatar = document.querySelector('.gn-live-avatar');
    const banner = avatar?.closest('.gn-live-banner');
    if (avatar && banner) {
      avatar.classList.remove('gn-egg-zoomies-run');
      void avatar.offsetWidth;
      avatar.classList.add('gn-egg-zoomies-run');
      const ghost = document.createElement('img');
      ghost.src = avatar.src;
      ghost.className = 'gn-zoomies-ghost';
      banner.appendChild(ghost);
      setTimeout(() => {
        avatar.classList.remove('gn-egg-zoomies-run');
        if (ghost.isConnected) ghost.remove();
      }, 2650);
      const r = avatar.getBoundingClientRect();
      spawnBubbleAt(r.left + 80, r.top, '喵嗷——！基米窝凌晨三点跑酷模式启动！！💨');
    } else {
      spawnBubbleAt(window.innerWidth / 2, 92, '喵嗷——！基米窝凌晨三点跑酷模式启动！！💨');
    }
    if (!playSidecarRoleVoice(lastLiveActivity?.role || 'neon', 'sidecar-zoomies', 'easterEggs', { bypassCooldown: true, fallbackVariant: 'zoomies', suppressBubble: true })) {
      playMeow('zoomies');
    }
    void unlockSidecarEgg('sidecar-zoomies', '凌晨三点·哈基米跑酷');
  }

  function triggerSidecarDriedFish(targetEl) {
    if (!isSidecarEggAllowed()) return;
    const picked = targetEl || document.querySelector('.gn-sprite-host, .gn-msg-avatar');
    const r = picked && picked.getBoundingClientRect ? picked.getBoundingClientRect() : { left: window.innerWidth / 2, top: 180, width: 48, height: 48 };
    const cx = r.left + r.width / 2;
    const cy = r.top;

    const fish = document.createElement('div');
    fish.className = 'gn-egg-fish-drop';
    fish.textContent = '🐟';
    fish.style.left = `${Math.round(cx - 12)}px`;
    fish.style.top = `${Math.round(cy - 8)}px`;
    document.body.appendChild(fish);
    setTimeout(() => { if (fish.isConnected) fish.remove(); }, 1400);

    spawnBubbleAt(cx, cy, '咔嚓！美味烤小鱼干收到喵 ✨');

    const others = [...document.querySelectorAll('.gn-sprite-host, .gn-msg-avatar')].filter((n) => n !== picked);
    const onlookers = others.slice(0, 3);
    const lines = ['盯——分我一口喵！🐟', '居然是绿豆味小鱼干？', '哈基米闻香赶来围观~'];
    onlookers.forEach((node, idx) => {
      const nr = node.getBoundingClientRect();
      if (nr.width > 0 && nr.top >= 0 && nr.bottom <= (window.innerHeight || 900)) {
        setTimeout(() => spawnBubbleAt(nr.left + nr.width / 2, nr.top, lines[idx % lines.length]), 160 + idx * 140);
      }
    });

    const driedRole = picked?.getAttribute?.('data-gn-agent') ? resolveMemberCharacter(picked.getAttribute('data-gn-agent')).kind : (lastLiveActivity?.role || 'neon');
    if (!playSidecarRoleVoice(driedRole, 'sidecar-dried-fish', 'easterEggs', { bypassCooldown: true, fallbackAudio: 'egg-dried-fish.mp3', fallbackVariant: 'crunch', suppressBubble: true })) {
      playSidecarEggVoice('egg-dried-fish.mp3', 'crunch');
    }
    void unlockSidecarEgg('sidecar-dried-fish', '投喂小鱼干·全窝围观');
  }

  function triggerSidecarSupremeShowcase() {
    document.querySelectorAll('.gn-egg-supreme-banner').forEach((n) => n.remove());
    const el = document.createElement('div');
    el.className = 'gn-egg-supreme-banner';
    el.innerHTML = `<img src="${getSpriteBaseUrl()}/egg-maodie-boss.png?v=0.8.1" alt="至尊圆头耄耋" /><div>👑 12/12 全彩蛋收集完成 · 至尊圆头耄耋降临基米窝！</div>`;
    document.body.appendChild(el);
    setTimeout(() => { if (el.isConnected) el.remove(); }, 4600);
    playMeow('alchemy');
  }

  const LOCALE_TEXT = {
    'neko-zh': {
      overview: '猫窝总览',
      feed: '喵呜消息板',
      members: '基米成员',
      graph: '关系猫窝',
      raw: '原始数据',
      live: '实时窝态',
      emptyTitle: '这个对话里还没有搭起基米窝喵',
      emptyHint: '正在蹲守基米窝启动喵…',
      loadingCaption: '正在寻觅当前对话的基米窝喵…',
      exportGif: '导出猫窝 GIF',
      poke: '捅一捅',
      settingsBtn: '模式设置',
      roleAi: 'AI娘宇宙',
      roleHachimi: '全员哈基米',
      artChibi: '25态Q版',
      artPixel: '32px像素',
      themeHive: '星空猫窝',
      themeMin: '仅换头像',
      nickOn: '哈基米花名',
      nickOff: '原名 @ID',
      locLabel: '萌系中文',
      demoBtn: '🐾 一键体验模拟基米窝（5角色25态Demo）',
      exitDemo: '退出 Demo',
      // Graph & Replay
      graphHive: '猫窝图谱',
      graphMentions: '传话连线',
      hideInactive: '隐藏摸鱼猫',
      expandAll: '展开 @all',
      paceEven: '匀速回放',
      paceReal: '真实间隔',
      replayLive: '实时追更',
      legendMention: '点名传话（线宽=次数）',
      legendViaAll: '经 @all 广播',
      legendNoMention: '仅发帖未点名',
      legendAllNote: '@all 广播数，开启“展开 @all”可连线',
      hiveLegendDone: '已完成猫窝',
      hiveLegendSent: '刚刚传话',
      hiveLegendWait: '等待回复',
      // Board & Overview & Modal
      searchPlaceholder: '搜索喵讯',
      fromAnyone: '所有发帖喵',
      toAnyone: '所有被点名喵',
      allChannels: '全部频道',
      follow: '跟随最新',
      jumpLatest: '跳到最新',
      openCoord: '打开协调喵对话',
      copyBtn: '复制',
      gifHint: '右键图片即可保存，或在新标签页打开。',
      gifOpenTab: '在新标签页打开',
      postWord: '条喵讯',
      overWord: '跨度',
      // 新版内置总览（.o2-*）与多频道/时间线三语字典
      ovFooterHint: '想调整总览排布？直接告诉协调喵即可。',
      ovNarratorNote: '猫窝总览 · 来自旁白笔记',
      ovNarratorPage: '旁白视图',
      ovPlainView: '标准总览',
      channelAll: '全部频道',
      channelMain: '主频道',
      memberSearchPlaceholder: '搜索基米成员…',
      o2Ui: {
        goal: '蜂巢目标',
        threads: '任务脉络',
        team: '基米阵营',
        lead: '总管协调喵',
        running: '正在忙碌',
        done: '已完工',
        blocked: '受阻待解',
        planned: '待安排',
        now: '此刻',
        progress: '视觉进度',
        compare: '与此刻对比',
        hideCompare: '收起对比',
        expand: '展开完整时间线',
        more: '展开其余 {n} 项',
        needs: '等你拍板',
        waiting: '等待协调喵',
        stuck: '卡住了',
        none_blocked: '暂无阻塞',
        none_waiting: '暂无等待',
        none_stuck: '暂无卡顿',
        none_needs: '暂无待确认',
        none_running: '暂无进行中任务',
        none_planned: '暂无后续计划',
        inReview: '审阅中',
        upNext: '接下来',
        noDoneYet: '还没有完工的任务喵',
        tasksDoneFmt: '已完成 {done} / {total} 项任务',
        threadsOpenFmt: '{n} 条脉络进行中',
        activeFmt: '{n} 项进行中',
        inReviewFmt: '{n} 项审阅中',
        needsYouFmt: '{n} 项等你拍板',
        stuckFmt: '{n} 项卡住',
        waitingOnFmt: '{n} 项等待 @{who}',
        retired: '已退场喵',
        activeGroup: '活跃打工喵',
        standbyGroup: '待命打盹喵',
        teamGroup: '基米团队',
        workingStat: '干活中',
        coordWorkingStat: '总管协调喵 · 忙碌中',
        errorStat: '报错哈气',
        allWorkers: '全员',
        showMore: '展开全文',
        showLess: '收起',
        notOnRoster: '已离巢',
        doneRatioFmt: '已完成 {done}/{total}',
        onbTitle: '基米蜂巢正在集结喵…',
        onbGoalTitle: '同一目标',
        onbGoalDesc: '基米窝总管正在将目标拆解为并行子任务喵。',
        onbWorkersTitle: '多猫并行',
        onbWorkersDesc: '每只哈基米各认领一项任务，全速并发开工。',
        onbBoardTitle: '共享猫窝看板',
        onbBoardDesc: '战报实时汇集于此，仅在需要拍板时才呼唤主人。',
        onbWaiting: '正在蹲守首条战报回传喵…',
        stallMonitorLine: '正在全场巡逻盯梢，严防哪只猫摸鱼卡顿喵~',
      },
    },
    zh: {
      overview: '概览',
      feed: '消息板',
      members: '成员',
      graph: '关系图',
      raw: '原始数据',
      live: '实时',
      emptyTitle: '当前对话暂无 Swarm 协作',
      emptyHint: '正在监听当前对话的 Swarm 协作…',
      loadingCaption: '正在查找当前对话的 Swarm 协作…',
      exportGif: '导出 GIF',
      poke: '互动晃动',
      settingsBtn: '模式设置',
      roleAi: 'AI娘模式',
      roleHachimi: '全员哈基米',
      artChibi: '25态立绘',
      artPixel: '像素风',
      themeHive: '星空猫窝',
      themeMin: '仅换头像',
      nickOn: '玩梗花名',
      nickOff: '原始ID',
      locLabel: '正常中文',
      demoBtn: '🐾 一键体验模拟基米窝（Demo）',
      exitDemo: '退出 Demo',
      graphHive: '分区蜂窝',
      graphMentions: '提及关系',
      hideInactive: '隐藏已停止',
      expandAll: '展开 @all',
      paceEven: '均匀节奏',
      paceReal: '真实时间差',
      replayLive: '实时',
      legendMention: '@提及，线宽 = 次数',
      legendViaAll: '经由 @all 触发',
      legendNoMention: '未点名他人',
      legendAllNote: '@all 广播帖数，勾选展开可连线',
      hiveLegendDone: '已完成任务',
      hiveLegendSent: '刚发送消息',
      hiveLegendWait: '等待响应',
      searchPlaceholder: '搜索消息',
      fromAnyone: '来自任意成员',
      toAnyone: '提及任意成员',
      allChannels: '全部频道',
      follow: '自动跟随',
      jumpLatest: '跳至最新',
      openCoord: '打开协调者对话',
      copyBtn: '复制',
      gifHint: '右键即可保存动图，或在新标签页打开。',
      gifOpenTab: '新标签页打开',
      postWord: '条消息',
      overWord: '跨度',
      ovFooterHint: '想调整总览展示？直接告知协调者即可。',
      ovNarratorNote: '概览 · 来自旁白记录',
      ovNarratorPage: '旁白页面',
      ovPlainView: '概览视图',
      channelAll: '全部频道',
      channelMain: '主频道',
      memberSearchPlaceholder: '搜索成员…',
      o2Ui: {
        goal: '目标',
        threads: '任务分组',
        team: '团队成员',
        lead: '协调者',
        running: '进行中',
        done: '已完成',
        blocked: '已阻塞',
        planned: '计划中',
        now: '当前',
        progress: '进度回放',
        compare: '与当前对比',
        hideCompare: '隐藏对比',
        expand: '打开完整时间线',
        more: '还有 {n} 项',
        needs: '需你处理',
        waiting: '等待协调者',
        stuck: '已卡住',
        none_blocked: '无阻塞项',
        none_waiting: '无等待项',
        none_stuck: '无卡住项',
        none_needs: '无需处理',
        none_running: '暂无进行中',
        none_planned: '暂无计划项',
        inReview: '审查中',
        upNext: '待开始',
        noDoneYet: '暂无已完成任务',
        tasksDoneFmt: '已完成 {done} / {total} 项任务',
        threadsOpenFmt: '{n} 个分组进行中',
        activeFmt: '{n} 项进行中',
        inReviewFmt: '{n} 项审查中',
        needsYouFmt: '{n} 项需你处理',
        stuckFmt: '{n} 项已卡住',
        waitingOnFmt: '{n} 项等待 @{who}',
        retired: '已结束成员',
        activeGroup: '活跃中',
        standbyGroup: '待命中',
        teamGroup: '团队成员',
        workingStat: '工作中',
        coordWorkingStat: '协调者 · 工作中',
        errorStat: '出错',
        allWorkers: '全部',
        showMore: '展开更多',
        showLess: '收起',
        notOnRoster: '不在花名册',
        doneRatioFmt: '已完成 {done}/{total}',
        onbTitle: 'Swarm 蜂巢正在启动',
        onbGoalTitle: '单一目标',
        onbGoalDesc: '协调者会将总目标拆分为多个子任务。',
        onbWorkersTitle: '多成员并行',
        onbWorkersDesc: '每位成员认领各自任务并同步推进。',
        onbBoardTitle: '统一消息看板',
        onbBoardDesc: '所有进展实时汇总于此，仅在需要决策时提醒你。',
        onbWaiting: '正在等待首条进展更新…',
        stallMonitorLine: '正在巡检当前蜂巢状态，防止任务停滞',
      },
    },
    en: {
      overview: 'Overview',
      feed: 'Board',
      members: 'Members',
      graph: 'Graph',
      raw: 'Raw',
      live: 'Live',
      emptyTitle: 'No swarm in this conversation',
      emptyHint: 'Watching for a swarm',
      loadingCaption: "Looking for this conversation's swarm…",
      exportGif: 'Export GIF',
      poke: 'Poke Hive',
      settingsBtn: 'Settings',
      roleAi: 'AI Girls',
      roleHachimi: 'All Hachimi',
      artChibi: '25-Pose Chibi',
      artPixel: '32px Pixel',
      themeHive: 'Starry Catnest',
      themeMin: 'Avatar Only',
      nickOn: 'Meme Names',
      nickOff: 'Raw @ID',
      locLabel: 'EN',
      demoBtn: '🐾 Try Demo Gemineko Hive',
      exitDemo: 'Exit Demo',
      graphHive: 'Hive',
      graphMentions: 'Mentions',
      hideInactive: 'Hide inactive',
      expandAll: 'Expand @all',
      paceEven: 'Even pacing',
      paceReal: 'Real-time gaps',
      replayLive: 'Live',
      legendMention: '@mention, width = count',
      legendViaAll: 'via @all',
      legendNoMention: 'posted with no mention',
      legendAllNote: '@all posts, drawn by Expand @all',
      hiveLegendDone: 'Tasks done',
      hiveLegendSent: 'Message just sent',
      hiveLegendWait: 'Waiting on',
      searchPlaceholder: 'Search',
      fromAnyone: 'From anyone',
      toAnyone: 'To anyone',
      allChannels: 'All channels',
      follow: 'Follow',
      jumpLatest: 'Latest',
      openCoord: 'Open coordinator chat',
      copyBtn: 'Copy',
      gifHint: 'Right-click image to save, or open in a new tab.',
      gifOpenTab: 'Open in new tab',
      postWord: 'posts',
      overWord: 'over',
      ovFooterHint: 'Want this view different? Tell the coordinator.',
      ovNarratorNote: 'overview · from the narrator’s notes',
      ovNarratorPage: 'Narrator’s page',
      ovPlainView: 'Overview',
      channelAll: 'All',
      channelMain: 'main',
      memberSearchPlaceholder: 'Search members',
      o2Ui: {
        goal: 'Goal',
        threads: 'Threads',
        team: 'The team',
        lead: 'Coordinator',
        running: 'Running',
        done: 'Done',
        blocked: 'Blocked',
        planned: 'Planned next',
        now: 'Now',
        progress: 'Progress',
        compare: 'Compare with now',
        hideCompare: 'Hide compare',
        expand: 'Open full timeline',
        more: '+{n} more',
        needs: 'Needs you',
        waiting: 'Waiting on @coordinator',
        stuck: 'Stuck',
        none_blocked: 'Nothing blocked',
        none_waiting: 'Nothing waiting',
        none_stuck: 'Nothing stuck',
        none_needs: 'Nothing needs you',
        none_running: 'Nothing running',
        none_planned: 'Nothing planned',
        inReview: 'In review',
        upNext: 'Up next',
        noDoneYet: 'No tasks completed yet.',
        tasksDoneFmt: '{done} of {total} tasks done',
        threadsOpenFmt: '{n} threads open',
        activeFmt: '{n} active',
        inReviewFmt: '{n} in review',
        needsYouFmt: '{n} needs you',
        stuckFmt: '{n} stuck',
        waitingOnFmt: '{n} waiting on @{who}',
        retired: 'Retired',
        activeGroup: 'Active',
        standbyGroup: 'Standing by',
        teamGroup: 'Team',
        workingStat: 'Working',
        coordWorkingStat: 'Coordinator · Working',
        errorStat: 'Error',
        allWorkers: 'All',
        showMore: 'Show more',
        showLess: 'Show less',
        notOnRoster: 'not on roster',
        doneRatioFmt: '{done} of {total} done',
        onbTitle: 'Your swarm is starting',
        onbGoalTitle: 'One goal',
        onbGoalDesc: 'The coordinator splits it into tasks.',
        onbWorkersTitle: 'Many workers',
        onbWorkersDesc: 'Each takes a task, and they run in parallel.',
        onbBoardTitle: 'One board',
        onbBoardDesc: 'Updates land here. You step in only when asked.',
        onbWaiting: 'Waiting for the first update',
        stallMonitorLine: "You are this swarm's stall monitor",
      },
    },
  };

  function setTextIfChanged(el, nextText) {
    if (!el || nextText == null) return;
    if (el.textContent !== nextText) {
      el.textContent = nextText;
    }
  }

  function setAttrIfChanged(el, attr, val) {
    if (!el) return;
    if (el.getAttribute(attr) !== val) {
      el.setAttribute(attr, val);
    }
  }

  /**
   * 仅替换元素里的最后一个（或首个）非空纯文本节点，不动里面的 svg / span。
   */
  function setNodeTextEdge(el, nextText, fromEnd = true) {
    if (!el || nextText == null) return;
    const textNodes = [...el.childNodes].filter((n) => n.nodeType === 3);
    if (textNodes.length > 0) {
      const target = fromEnd ? textNodes[textNodes.length - 1] : textNodes[0];
      if (target.nodeValue !== nextText) {
        target.nodeValue = nextText;
      }
      return;
    }
    if (!el.children.length && el.textContent !== nextText) {
      el.textContent = nextText;
    }
  }

  function setButtonLeadText(el, nextText) {
    setNodeTextEdge(el, nextText, false);
  }

  function formatDurationCn(dur) {
    return String(dur || '')
      .replace(/(\d+)d\b/g, '$1天')
      .replace(/(\d+)h\b/g, '$1小时')
      .replace(/(\d+)m\b/g, '$1分')
      .replace(/(\d+)s\b/g, '$1秒')
      .replace(/\s+/g, '');
  }

  function applyThemeAndLocale() {
    if (lastSidecarThemeConfig) {
      syncSidecarHostTheme();
    }
    const nextMinimal = prefs.themeMode === 'avatar-only' ? '1' : '0';
    setAttrIfChanged(document.body, 'data-gemineko-minimal', nextMinimal);

    const L = LOCALE_TEXT[prefs.locale] || LOCALE_TEXT['neko-zh'];
    setButtonLeadText(document.getElementById('tabbtn-overview'), L.overview);
    setButtonLeadText(document.getElementById('tabbtn-feed'), L.feed);
    setButtonLeadText(document.getElementById('tabbtn-members'), L.members);
    setButtonLeadText(document.getElementById('tabbtn-graph'), L.graph);
    setButtonLeadText(document.getElementById('tabbtn-raw'), L.raw);
    setTextIfChanged(document.getElementById('live-label'), L.live);
    setTextIfChanged(document.getElementById('empty-title'), L.emptyTitle);
    setNodeTextEdge(document.querySelector('#empty .empty-hint'), L.emptyHint, true);
    const loadingEl = document.getElementById('loading');
    if (loadingEl && /Looking for/i.test(loadingEl.textContent || '')) {
      loadingEl.textContent = prefs.locale === 'en' ? 'Scanning for conversation swarm…' : '正在扫描当前对话的基米窝…';
    }

    // Graph 控件 & 选项汉化
    setTextIfChanged(document.getElementById('gview-hive'), L.graphHive);
    setTextIfChanged(document.getElementById('gview-mentions'), L.graphMentions);
    setTextIfChanged(document.getElementById('g-hide-inactive')?.closest('label')?.querySelector('span:last-child'), L.hideInactive);
    setTextIfChanged(document.getElementById('g-all')?.closest('label')?.querySelector('span:last-child'), L.expandAll);
    setNodeTextEdge(document.getElementById('replay-live'), L.replayLive, true);
    setTextIfChanged(document.getElementById('graph-export-gif-label'), L.exportGif);

    const timingSel = document.getElementById('replay-timing');
    if (timingSel) {
      const optEven = timingSel.querySelector('option[value="even"]');
      const optReal = timingSel.querySelector('option[value="real"]');
      setTextIfChanged(optEven, L.paceEven);
      setTextIfChanged(optReal, L.paceReal);
    }

    // Graph 回放数量与跨度标签（保留原数据做动态无损重排）
    const replayLabel = document.getElementById('replay-label');
    if (replayLabel) {
      const curText = (replayLabel.textContent || '').trim();
      const rawSaved = replayLabel.dataset.gnRawReplay || '';
      const looksEnglish = /^\d+\s+posts?(?:\s+over\s+.+)?$|^\d+\s+of\s+\d+/.test(curText);
      if (looksEnglish) {
        replayLabel.dataset.gnRawReplay = curText;
      }
      const base = looksEnglish ? curText : rawSaved;
      if (base) {
        if (prefs.locale === 'en') {
          if (curText !== base) replayLabel.textContent = base;
        } else {
          const mAll = base.match(/^(\d+)\s+posts?(?:\s+over\s+(.+))?$/i);
          const mStep = base.match(/^(\d+)\s+of\s+(\d+)(.*)$/i);
          if (mAll) {
            const durText = mAll[2] ? ` · ${L.overWord} ${formatDurationCn(mAll[2])}` : '';
            const nextTxt = `共 ${mAll[1]} ${L.postWord}${durText}`;
            setTextIfChanged(replayLabel, nextTxt);
          } else if (mStep) {
            const rest = mStep[3] ? mStep[3].replace(/\bat\b/i, '·').trim() : '';
            const nextTxt = `第 ${mStep[1]} / ${mStep[2]} 条${rest ? ' ' + rest : ''}`;
            setTextIfChanged(replayLabel, nextTxt);
          }
        }
      }
    }

    // Graph 底部 4 条图例汉化
    const legendItems = document.querySelectorAll('.graph-legend .legend-item');
    const legendTexts = [L.legendMention, L.legendViaAll, L.legendNoMention, L.legendAllNote];
    legendItems.forEach((item, idx) => {
      if (legendTexts[idx]) {
        setNodeTextEdge(item, legendTexts[idx], true);
      }
    });

    // Board 搜索与筛选栏汉化
    const fSearch = document.getElementById('f-search');
    if (fSearch) setAttrIfChanged(fSearch, 'placeholder', L.searchPlaceholder);
    setTextIfChanged(document.querySelector('#f-agent option[value=""]'), L.fromAnyone);
    setTextIfChanged(document.querySelector('#f-mention option[value=""]'), L.toAnyone);
    setTextIfChanged(document.querySelector('#f-channel option[value=""]'), L.allChannels);
    setTextIfChanged(document.getElementById('f-autoscroll')?.closest('label')?.querySelector('span:last-child'), L.follow);
    setNodeTextEdge(document.getElementById('jump-latest'), L.jumpLatest, true);

    // Overview / Raw / GIF Modal 汉化
    setTextIfChanged(document.getElementById('ov-open-coord'), L.openCoord);
    setTextIfChanged(document.getElementById('raw-copy-label'), L.copyBtn);
    setTextIfChanged(document.querySelector('.gif-modal-hint'), L.gifHint);
    setTextIfChanged(document.getElementById('gif-modal-open'), L.gifOpenTab);

    // 猫窝图谱底部图例三语汉化（保留 <i> 色标）
    for (const keyBar of document.querySelectorAll('.hv-key')) {
      setNodeTextEdge(keyBar.querySelector('i.hv-kd')?.parentElement, L.hiveLegendDone, true);
      setNodeTextEdge(keyBar.querySelector('i.hv-km')?.parentElement, L.hiveLegendSent, true);
      setNodeTextEdge(keyBar.querySelector('i.hv-kw')?.parentElement, L.hiveLegendWait, true);
    }

    syncSwarmHiveViewCopy(L);
    localizeOverviewAndNewUi(L);
    transformHiveCellsToCatNests();
  }

  /**
   * 同步注入原生 hive.js 官方文案扩展槽 window.SwarmHive.viewCopy.ui，支持萌系中文/正常中文/英文无损热切。
   */
  function syncSwarmHiveViewCopy(L) {
    if (!L?.o2Ui || !window.SwarmHive) return;
    const prev = window.SwarmHive.viewCopy && typeof window.SwarmHive.viewCopy === 'object' ? window.SwarmHive.viewCopy : {};
    window.SwarmHive.viewCopy = {
      ...prev,
      ui: {
        ...(prev.ui && typeof prev.ui === 'object' ? prev.ui : {}),
        goal: L.o2Ui.goal,
        threads: L.o2Ui.threads,
        team: L.o2Ui.team,
        lead: L.o2Ui.lead,
        running: L.o2Ui.running,
        done: L.o2Ui.done,
        blocked: L.o2Ui.blocked,
        planned: L.o2Ui.planned,
        now: L.o2Ui.now,
        progress: L.o2Ui.progress,
        compare: L.o2Ui.compare,
        expand: L.o2Ui.expand,
        more: L.o2Ui.more,
        needs: L.o2Ui.needs,
        waiting: L.o2Ui.waiting,
        stuck: L.o2Ui.stuck,
        none_blocked: L.o2Ui.none_blocked,
        none_waiting: L.o2Ui.none_waiting,
        none_stuck: L.o2Ui.none_stuck,
        none_needs: L.o2Ui.none_needs,
        none_running: L.o2Ui.none_running,
        none_planned: L.o2Ui.none_planned,
      },
    };
  }

  /**
   * 无损汉化原生 Swarm 新版内置总览（.o2-*）、多频道栏（#channel-tabs）与截图时间线光箱（.o2-tv）。
   * 所有改写均通过 dataset.gnRawText 缓存原文，切回英文 100% 原样恢复。
   */
  function localizeOverviewAndNewUi(L) {
    const ui = L?.o2Ui;
    if (!ui) return;
    const isEn = prefs.locale === 'en';
    const captureRaw = (el) => {
      if (!el) return '';
      if (!el.dataset.gnRawText) {
        const t = String(el.textContent || '').trim();
        if (t) el.dataset.gnRawText = t;
      }
      return el.dataset.gnRawText || '';
    };
    const exactMap = {
      goal: ui.goal,
      progress: ui.progress,
      threads: ui.threads,
      'the team': ui.team,
      running: ui.running,
      done: ui.done,
      blocked: ui.blocked,
      'planned next': ui.planned,
      now: ui.now,
      'needs you': ui.needs,
      'waiting on @coordinator': ui.waiting,
      stuck: ui.stuck,
      'in review': ui.inReview,
      'compare with now': ui.compare,
      'hide compare': ui.hideCompare,
      'no tasks completed yet.': ui.noDoneYet,
      'nothing blocked': ui.none_blocked,
      'nothing waiting': ui.none_waiting,
      'nothing stuck': ui.none_stuck,
      'nothing needs you': ui.none_needs,
      'nothing running': ui.none_running,
      'nothing planned': ui.none_planned,
      retired: ui.retired,
      all: L.channelAll,
      main: L.channelMain,
    };

    // 1. 总览静态标签、分组头、状态副标与按钮
    for (const el of document.querySelectorAll('.o2-glbl, .o2-threads > .o2-h, .o2-team > .o2-h, .o2-runh > b, .o2-tht > em, .o2-tprog.rev, .o2-doneempty, .o2-rcmp, .o2-rtag, .o2-none')) {
      const raw = captureRaw(el);
      if (!raw) continue;
      if (isEn) {
        setTextIfChanged(el, raw);
        continue;
      }
      const mapped = exactMap[raw.toLowerCase()];
      if (mapped) setTextIfChanged(el, mapped);
    }

    // 2. "N of M tasks done"（进度折叠头 + 截图时间线 + 全屏光箱）
    for (const el of document.querySelectorAll('.o2-progt, .o2-rmeta, .o2-tvmeta')) {
      const raw = captureRaw(el);
      const m = raw.match(/^(\d+)\s+of\s+(\d+)\s+tasks?\s+done$/i);
      if (!m) continue;
      if (isEn) {
        if (el.classList.contains('o2-progt')) {
          const html = `<b>${m[1]} of ${m[2]}</b> tasks done`;
          if (el.innerHTML !== html) el.innerHTML = html;
        } else {
          setTextIfChanged(el, raw);
        }
      } else if (el.classList.contains('o2-progt')) {
        const html = `已完成 <b>${m[1]} / ${m[2]}</b> 项任务`;
        if (el.innerHTML !== html) el.innerHTML = html;
      } else {
        setTextIfChanged(el, ui.tasksDoneFmt.replace('{done}', m[1]).replace('{total}', m[2]));
      }
    }

    // 3. 进度状态芯片（保留 <i> 小圆点）
    for (const chip of document.querySelectorAll('.o2-pchip')) {
      const raw = captureRaw(chip);
      if (!raw) continue;
      if (isEn) {
        setNodeTextEdge(chip, raw, true);
        continue;
      }
      let next = '';
      let m = raw.match(/^(\d+)\s+threads?\s+open$/i);
      if (m) next = ui.threadsOpenFmt.replace('{n}', m[1]);
      else if ((m = raw.match(/^(\d+)\s+active$/i))) next = ui.activeFmt.replace('{n}', m[1]);
      else if ((m = raw.match(/^(\d+)\s+in\s+review$/i))) next = ui.inReviewFmt.replace('{n}', m[1]);
      else if ((m = raw.match(/^(\d+)\s+needs?\s+you$/i))) next = ui.needsYouFmt.replace('{n}', m[1]);
      else if ((m = raw.match(/^(\d+)\s+stuck$/i))) next = ui.stuckFmt.replace('{n}', m[1]);
      else if ((m = raw.match(/^(\d+)\s+waiting\s+on\s+@?(.+)$/i))) next = ui.waitingOnFmt.replace('{n}', m[1]).replace('{who}', m[2]);
      if (next) setNodeTextEdge(chip, next, true);
    }

    // 4. "Up next · N" 与 "+N more" 按钮
    for (const el of document.querySelectorAll('.o2-qhdr')) {
      const raw = captureRaw(el);
      const m = raw.match(/^Up next\s*·\s*(\d+)$/i);
      if (m) setTextIfChanged(el, isEn ? raw : `${ui.upNext} · ${m[1]}`);
    }
    for (const el of document.querySelectorAll('.o2-more')) {
      const raw = captureRaw(el);
      const m = raw.match(/^\+(\d+)\s+more$/i);
      if (m) setTextIfChanged(el, isEn ? raw : ui.more.replace('{n}', m[1]));
    }

    // 5. Overview 顶底栏文案与成员搜索框/退场折叠栏
    const ovHintSpan = document.querySelector('#ov-footer .ov-hint > span:nth-of-type(2)');
    if (ovHintSpan) {
      const raw = captureRaw(ovHintSpan);
      if (/want this view different/i.test(raw)) {
        setTextIfChanged(ovHintSpan, isEn ? raw : L.ovFooterHint);
      }
    }
    const ovModeBtn = document.getElementById('ov-mode');
    if (ovModeBtn) {
      const raw = captureRaw(ovModeBtn);
      if (/narrator/i.test(raw)) setTextIfChanged(ovModeBtn, isEn ? raw : L.ovNarratorPage);
      else if (/^overview$/i.test(raw)) setTextIfChanged(ovModeBtn, isEn ? raw : L.ovPlainView);
    }
    const ovLabelText = document.querySelector('#ov-label .ov-label-text');
    if (ovLabelText) {
      const raw = captureRaw(ovLabelText);
      if (/from the narrator/i.test(raw)) setTextIfChanged(ovLabelText, isEn ? raw : L.ovNarratorNote);
    }
    for (const inp of document.querySelectorAll('.o2-msin')) {
      setAttrIfChanged(inp, 'placeholder', L.memberSearchPlaceholder);
    }
    for (const btn of document.querySelectorAll('.o2-mret')) {
      const spanEl = btn.querySelector(':scope > span:first-child');
      if (spanEl) {
        const raw = captureRaw(spanEl);
        if (/^retired$/i.test(raw)) setTextIfChanged(spanEl, isEn ? raw : ui.retired);
      } else {
        const firstTxt = [...btn.childNodes].find((n) => n.nodeType === 3 && n.nodeValue.trim());
        if (firstTxt) {
          if (!btn.dataset.gnRawLead) btn.dataset.gnRawLead = firstTxt.nodeValue.trim();
          if (/^retired$/i.test(btn.dataset.gnRawLead)) {
            firstTxt.nodeValue = isEn ? btn.dataset.gnRawLead : ui.retired;
          }
        }
      }
    }

    // 5b. 成员页分组标题、状态标签、成员标签与全员按钮
    for (const el of document.querySelectorAll('.o2-msec > span')) {
      const raw = captureRaw(el);
      if (!raw) continue;
      if (isEn) { setTextIfChanged(el, raw); continue; }
      const low = raw.toLowerCase();
      if (low === 'active') setTextIfChanged(el, ui.activeGroup);
      else if (low === 'standing by') setTextIfChanged(el, ui.standbyGroup);
      else if (low === 'team') setTextIfChanged(el, ui.teamGroup);
    }
    for (const el of document.querySelectorAll('.o2-mstat, .hv-rs')) {
      const raw = captureRaw(el);
      if (!raw) continue;
      if (isEn) { setTextIfChanged(el, raw); continue; }
      const low = raw.toLowerCase();
      if (low === 'coordinator · working') setTextIfChanged(el, ui.coordWorkingStat);
      else if (low === 'coordinator') setTextIfChanged(el, ui.lead);
      else if (low === 'working') setTextIfChanged(el, ui.workingStat);
      else if (low === 'retired') setTextIfChanged(el, ui.retired);
      else if (low === 'stuck') setTextIfChanged(el, ui.stuck);
      else if (low === 'error') setTextIfChanged(el, ui.errorStat);
      else if (low === 'done') setTextIfChanged(el, ui.done);
      else if (low === 'needs you') setTextIfChanged(el, ui.needs);
      else {
        const wm = raw.match(/^Waiting\s+on\s+@?(.+)$/i);
        if (wm) setTextIfChanged(el, `${prefs.locale === 'neko-zh' ? '等待' : '等待'} @${wm[1]}`);
      }
    }
    for (const el of document.querySelectorAll('.o2-mtag')) {
      const raw = captureRaw(el);
      if (/^all channels$/i.test(raw)) setTextIfChanged(el, isEn ? raw : L.channelAll);
    }
    for (const el of document.querySelectorAll('.o2-m.all > span:last-child')) {
      const raw = captureRaw(el);
      if (/^all$/i.test(raw)) setTextIfChanged(el, isEn ? raw : ui.allWorkers);
    }

    // 5c. 消息板展开/收起按钮与离巢提示
    for (const el of document.querySelectorAll('.msg-more')) {
      const cur = String(el.textContent || '').trim();
      const expanded = el.getAttribute('aria-expanded') === 'true' || /^show less$/i.test(cur);
      setTextIfChanged(el, expanded ? ui.showLess : ui.showMore);
    }
    for (const el of document.querySelectorAll('.msg-note')) {
      const raw = captureRaw(el);
      if (/^not on roster$/i.test(raw)) setTextIfChanged(el, isEn ? raw : ui.notOnRoster);
    }

    // 5d. 关系猫窝 SVG 中央标签与顶部统计条（.hv-t / .hv-n / .hv-sum）
    for (const el of document.querySelectorAll('text.hv-t')) {
      const raw = captureRaw(el);
      if (/^coordinator$/i.test(raw)) setTextIfChanged(el, isEn ? raw : ui.lead);
    }
    for (const el of document.querySelectorAll('text.hv-n')) {
      const raw = captureRaw(el);
      const m = raw.match(/^(\d+)\s+of\s+(\d+)\s+done$/i);
      if (m) setTextIfChanged(el, isEn ? raw : ui.doneRatioFmt.replace('{done}', m[1]).replace('{total}', m[2]));
    }
    for (const sp of document.querySelectorAll('.hv-sum span')) {
      const raw = captureRaw(sp);
      if (!raw) continue;
      if (isEn) { setNodeTextEdge(sp, raw, true); continue; }
      let m = raw.match(/^(\d+)\s+working$/i);
      if (m) setNodeTextEdge(sp, `${m[1]} ${ui.workingStat}`, true);
      else if ((m = raw.match(/^(\d+)\s+done$/i))) setNodeTextEdge(sp, `${m[1]} ${ui.done}`, true);
      else if ((m = raw.match(/^(\d+)\s+waiting$/i))) setNodeTextEdge(sp, `${m[1]} ${ui.waiting}`, true);
      else if ((m = raw.match(/^(\d+)\s+stuck$/i))) setNodeTextEdge(sp, `${m[1]} ${ui.stuck}`, true);
    }

    // 5e. 启动骨架提示、首次启动引导页（.o2-onb）与常见系统英文状态摘要
    const loadCap = document.querySelector('#loading .loading-caption');
    if (loadCap && L.loadingCaption) {
      const raw = captureRaw(loadCap);
      if (/looking for this conversation/i.test(raw)) {
        setTextIfChanged(loadCap, isEn ? raw : L.loadingCaption);
      }
    }
    for (const h of document.querySelectorAll('.o2-onb-h')) {
      const raw = captureRaw(h);
      if (/your swarm is starting/i.test(raw)) {
        setTextIfChanged(h, isEn ? raw : ui.onbTitle);
      }
    }
    const onbTitleMap = {
      'one goal': ui.onbGoalTitle,
      'many workers': ui.onbWorkersTitle,
      'one board': ui.onbBoardTitle,
    };
    const onbDescMap = {
      'the coordinator splits it into tasks.': ui.onbGoalDesc,
      'each takes a task, and they run in parallel.': ui.onbWorkersDesc,
      'updates land here. you step in only when asked.': ui.onbBoardDesc,
    };
    for (const b of document.querySelectorAll('.o2-onb-steps li b')) {
      const raw = captureRaw(b);
      const mapped = onbTitleMap[raw.toLowerCase()];
      if (mapped) setTextIfChanged(b, isEn ? raw : mapped);
    }
    for (const sp of document.querySelectorAll('.o2-onb-steps li > div > span')) {
      const raw = captureRaw(sp);
      const mapped = onbDescMap[raw.toLowerCase()];
      if (mapped) setTextIfChanged(sp, isEn ? raw : mapped);
    }
    for (const w of document.querySelectorAll('.o2-onb-wait .animate-shimmer-text, .o2-onb-wait')) {
      if (w.classList.contains('o2-onb-wait') && w.querySelector('.animate-shimmer-text')) continue;
      const raw = captureRaw(w);
      if (/waiting for the first update/i.test(raw)) {
        setTextIfChanged(w, isEn ? raw : ui.onbWaiting);
      }
    }
    for (const p of document.querySelectorAll('.o2-lead .o2-lb p, .o2-mnow')) {
      const raw = captureRaw(p);
      if (!raw) continue;
      if (isEn) {
        setTextIfChanged(p, raw);
        continue;
      }
      if (/^you are this swarm['’]s stall monitor\.?$/i.test(raw)) {
        setTextIfChanged(p, ui.stallMonitorLine);
      } else if (/^standing by\.?$/i.test(raw)) {
        setTextIfChanged(p, ui.standbyGroup);
      } else if (/^working on\s+(.+)$/i.test(raw)) {
        setTextIfChanged(p, raw.replace(/^working on\s+/i, '正在处理 '));
      } else if (/^waiting on\s+@?(.+)$/i.test(raw)) {
        setTextIfChanged(p, raw.replace(/^waiting on\s+@?/i, '等待 @'));
      }
    }

    // 6. 多频道标签栏（#channel-tabs）
    for (const chBtn of document.querySelectorAll('#channel-tabs button')) {
      const firstTxt = [...chBtn.childNodes].find((n) => n.nodeType === 3 && n.nodeValue.trim());
      if (!firstTxt) continue;
      if (!chBtn.dataset.gnRawChannel) chBtn.dataset.gnRawChannel = firstTxt.nodeValue.trim();
      const rawCh = chBtn.dataset.gnRawChannel;
      if (isEn) {
        if (firstTxt.nodeValue.trim() !== rawCh) firstTxt.nodeValue = rawCh;
      } else if (/^all$/i.test(rawCh)) {
        firstTxt.nodeValue = L.channelAll;
      } else if (/^#?main$/i.test(rawCh)) {
        firstTxt.nodeValue = L.channelMain;
      }
    }
  }

  /**
   * 计算紧凑版 SVG 文本视觉宽度（字号 9.8px 下，中文约 9.8px/字，ASCII 约 6px/字）。
   */
  function estimateSvgTextWidth(str) {
    let w = 0;
    for (const ch of String(str || '')) {
      w += ch.charCodeAt(0) > 127 ? 9.8 : 6.0;
    }
    return w;
  }

  /**
   * 更新成员可见名称（含成员卡/消息头 & SVG 关系图 100% 完整花名展示 + 自适应扩宽胶囊），并可一键无损还原原 ID。
   */
  function applyMemeNicknamesToDom() {
    if (typeof resolveMemeNickname !== 'function') return;
    const used = new Set();
    const nickCache = new Map();
    const resolveFor = (rawId) => {
      const clean = String(rawId || '').replace(/^@/, '').trim();
      if (!clean || clean === 'all') return null;
      if (nickCache.has(clean)) return nickCache.get(clean);
      const info = memberInfoMap.get(clean);
      const ch = resolveMemberCharacter(clean);
      const res = resolveMemeNickname(
        {
          id: clean,
          agent: clean,
          model: info?.model || '',
          role: info?.role || '',
          geminekoRole: ch.kind,
          isCoordinator: ch.isCoordinator,
          actionLabel: ch.actionLabel,
        },
        { enabled: prefs.memeNicknames, usedNames: used },
      );
      nickCache.set(clean, res);
      return res;
    };

    // 1. 全量成员名称标签（消息板发帖人 .msg-author / 接收人 .msg-to>span / 正文 @mention / 新版总览团队卡 / 成员列表 / 蜂巢图与详情卡 / 筛选器）
    const plainNameEls = document.querySelectorAll(
      '.msg-author, .msg-to > span, .mention:not(.channel), .o2-mname, .o2-mauth, .o2-lb > b, .o2-m:not(.all) > span:last-child, .o2-wchip > span:last-child, .hv-rh > b, .hv-nm, .bee-name, #f-agent option:not([value=""]), #f-mention option:not([value=""]), #agents button',
    );
    for (const el of plainNameEls) {
      if (el.closest('#gemineko-toolbar')) continue;
      if (!el.dataset.gnRawLabel) {
        const txt = (el.textContent || '').trim();
        if (!txt || txt.length > 48) continue;
        el.dataset.gnRawLabel = txt;
      }
      const raw = el.dataset.gnRawLabel;
      const hadAt = raw.startsWith('@');
      const cleanRaw = raw.replace(/^@/, '').trim();
      if (!cleanRaw || cleanRaw === 'all' || /^#/.test(cleanRaw)) continue;
      const clean = /^coordinator$/i.test(cleanRaw) ? 'coordinator' : cleanRaw;
      const isKnownMember = memberInfoMap.has(clean) || memberInfoMap.has(raw) || clean === 'coordinator' || el.matches('.msg-author, .msg-to > span, .o2-mauth, .hv-nm');
      if (!isKnownMember) continue;
      const nick = resolveFor(clean);
      if (!nick) continue;
      const fallbackLead = clean === 'coordinator' && prefs.locale !== 'en'
        ? ((hadAt ? '@' : '') + (LOCALE_TEXT[prefs.locale]?.o2Ui?.lead || cleanRaw))
        : raw;
      const displayWithAt = hadAt ? `@${nick.displayName}` : nick.displayName;
      const targetText = prefs.memeNicknames ? displayWithAt : fallbackLead;
      if (el.textContent !== targetText) el.textContent = targetText;
      if (el.getAttribute('title') !== nick.tooltip) el.setAttribute('title', nick.tooltip);
    }

    // 2. SVG 关系图节点：通过 <g.node > title> 解析完整 ID，绕开截断的 audit-a...，并对称调整胶囊宽度完整展示花名
    const graphNodes = document.querySelectorAll('svg.graph g.node');
    for (const g of graphNodes) {
      const fullId = extractFullNodeIdFromGroup(g);
      const textEl = g.querySelector('text.node-label') || g.querySelector('text');
      const boxRect = g.querySelector('rect.node-box');
      if (!fullId || !textEl) continue;

      if (!textEl.dataset.gnRawLabel) {
        textEl.dataset.gnRawLabel = (textEl.textContent || '').trim();
      }
      if (boxRect && !boxRect.dataset.gnOrigBox) {
        const ox = Number(boxRect.getAttribute('x') || 0);
        const ow = Number(boxRect.getAttribute('width') || 100);
        const olx = Number(textEl.getAttribute('x') || 0);
        const imgEl = g.querySelector('image.node-bee');
        const dotEl = g.querySelector('circle.status-dot');
        const ringEl = g.querySelector('rect.ring');
        boxRect.dataset.gnOrigBox = JSON.stringify({
          x: ox,
          w: ow,
          lx: olx,
          bx: imgEl ? Number(imgEl.getAttribute('x') || 0) : null,
          dx: dotEl ? Number(dotEl.getAttribute('cx') || 0) : null,
          rx: ringEl ? Number(ringEl.getAttribute('x') || 0) : null,
          rw: ringEl ? Number(ringEl.getAttribute('width') || ow + 8) : null,
        });
      }

      const nick = resolveFor(fullId);
      if (!nick) continue;
      const targetLabel = prefs.memeNicknames ? nick.displayName : textEl.dataset.gnRawLabel;
      if (textEl.textContent !== targetLabel) {
        textEl.textContent = targetLabel;
      }

      if (boxRect && boxRect.dataset.gnOrigBox) {
        try {
          const orig = JSON.parse(boxRect.dataset.gnOrigBox);
          const centerX = orig.x + orig.w / 2;
          const hasImg = Boolean(g.querySelector('image.node-bee'));
          const leftPad = hasImg ? 32 : 16;
          const neededW = prefs.memeNicknames
            ? Math.max(orig.w, Math.min(106, Math.ceil(leftPad + estimateSvgTextWidth(targetLabel) + 8)))
            : orig.w;
          const delta = neededW - orig.w;
          const newX = orig.x - delta / 2;

          if (prefs.memeNicknames && targetLabel.length >= 5) {
            textEl.style.fontSize = '9.8px';
          } else {
            textEl.style.fontSize = '';
          }

          boxRect.setAttribute('x', newX.toFixed(1));
          boxRect.setAttribute('width', neededW.toFixed(1));

          const ringEl = g.querySelector('rect.ring');
          if (ringEl && orig.rx !== null) {
            ringEl.setAttribute('x', (orig.rx - delta / 2).toFixed(1));
            ringEl.setAttribute('width', (orig.rw + delta).toFixed(1));
          }
          const imgEl = g.querySelector('image.node-bee');
          if (imgEl && orig.bx !== null) {
            imgEl.setAttribute('x', (orig.bx - delta / 2).toFixed(1));
          }
          const dotEl = g.querySelector('circle.status-dot');
          if (dotEl && orig.dx !== null) {
            dotEl.setAttribute('cx', (orig.dx - delta / 2).toFixed(1));
          }
          textEl.setAttribute('x', (orig.lx - delta / 2).toFixed(1));
        } catch {
          /* ignore */
        }
      }
    }
  }

  function actionAnimClass(action) {
    if (action === 'reading') return 'gn-act-reading';
    if (action === 'editing') return 'gn-act-editing';
    if (action === 'running') return 'gn-act-running';
    return '';
  }

  /**
   * 将原生「猫窝图谱」svg.hv-svg 内的平顶六边形单元格无损变形为可爱猫耳软垫猫窝；
   * 当切换为「仅换头像（avatar-only）」时自动还原为原始六边形路径。
   */
  function transformHiveCellsToCatNests() {
    const svgs = document.querySelectorAll('svg.hv-svg');
    if (!svgs.length) return;
    const minimal = prefs.themeMode === 'avatar-only';
    const SVG_NS = 'http://www.w3.org/2000/svg';

    for (const svg of svgs) {
      const paths = svg.querySelectorAll('path.hv-cell, path.hv-prog, path.hv-selring');
      if (minimal) {
        for (const p of paths) {
          if (p.dataset.gnOrigD) {
            setAttrIfChanged(p, 'd', p.dataset.gnOrigD);
          }
          p.classList.remove('gn-nest-coord', 'gn-nest-coord-prog');
          delete p.dataset.gnCatnestApplied;
        }
        const existingLayer = svg.querySelector('g.gn-catnest-layer');
        if (existingLayer) existingLayer.remove();
        delete svg.dataset.gnDecoSig;
        continue;
      }

      const decoChunks = [];
      const sigParts = [];

      for (const p of paths) {
        let geom = null;
        if (p.dataset.gnGeom) {
          const [gx, gy, gr] = p.dataset.gnGeom.split(',').map(Number);
          if (Number.isFinite(gx) && Number.isFinite(gy) && Number.isFinite(gr)) {
            geom = { cx: gx, cy: gy, r: gr };
          }
        }
        if (!geom) {
          const rawD = p.dataset.gnOrigD || p.getAttribute('d') || '';
          const parsed = parseHexPathGeometry(rawD);
          if (parsed) {
            p.dataset.gnOrigD = rawD;
            p.dataset.gnGeom = `${parsed.cx.toFixed(1)},${parsed.cy.toFixed(1)},${parsed.r.toFixed(1)}`;
            geom = parsed;
          }
        }
        if (!geom) continue;

        const isSelRing = p.classList.contains('hv-selring');
        if (p.dataset.gnCatnestApplied !== '1') {
          const nextD = buildCatNestPath(geom.cx, geom.cy, isSelRing ? geom.r + 1 : geom.r);
          setAttrIfChanged(p, 'd', nextD);
          p.dataset.gnCatnestApplied = '1';
        }

        if (p.classList.contains('hv-cell')) {
          const isCoord = p.getAttribute('data-c') === '-1';
          p.classList.toggle('gn-nest-coord', isCoord);
          const nextEl = p.nextElementSibling;
          if (nextEl && nextEl.classList.contains('hv-prog')) {
            nextEl.classList.toggle('gn-nest-coord-prog', isCoord);
          }
          sigParts.push(`${p.dataset.gnGeom}:${isCoord ? 1 : 0}`);
          const chunk = buildCatNestDecoSvg(geom.cx, geom.cy, geom.r, { isCoord });
          if (chunk) decoChunks.push(chunk);
        }
      }

      const decoSig = sigParts.join('|');
      let layer = svg.querySelector('g.gn-catnest-layer');
      if (!decoChunks.length) {
        if (layer) layer.remove();
        delete svg.dataset.gnDecoSig;
        continue;
      }

      if (!layer || svg.dataset.gnDecoSig !== decoSig) {
        if (!layer) {
          layer = document.createElementNS(SVG_NS, 'g');
          layer.setAttribute('class', 'gn-catnest-layer');
          layer.setAttribute('pointer-events', 'none');
        }
        layer.innerHTML = decoChunks.join('');
        svg.dataset.gnDecoSig = decoSig;
      }

      const anchor = svg.querySelector('.hv-ln, .hv-ah, .hv-bd, text.hv-t, text.hv-n');
      if (anchor) {
        if (layer.parentNode !== svg || layer.nextElementSibling !== anchor) {
          svg.insertBefore(layer, anchor);
        }
      } else if (layer.parentNode !== svg) {
        svg.appendChild(layer);
      }
    }
  }

  // 把页面上所有 .beebox 与关系图/消息头像同步为透明 25 态《基米窝》精灵
  function enhanceDomSprites() {
    const boxes = document.querySelectorAll('.beebox');
    for (const box of boxes) {
      const wrap = box.querySelector('.beewrap');
      const rawName = wrap?.dataset?.bee || 'worker';
      const state = box.dataset.state || wrap?.dataset?.state || 'working';
      const ch = resolveMemberCharacter(rawName, state);
      const renderKey = `${ch.kind}|${ch.action}|${ch.name}|${ch.asleep ? 1 : 0}|${prefs.artStyle}|${prefs.roleMode}`;

      if (wrap) wrap.style.display = 'none';
      const gsh = box.querySelector('.gsh');
      if (gsh) gsh.style.display = 'none';

      let host = box.querySelector('.gn-sprite-host');
      if (!host) {
        host = document.createElement('span');
        host.className = 'gn-sprite-host';
        host.addEventListener('click', (ev) => {
          ev.stopPropagation();
          playMeow('pat');
          const curWrap = box.querySelector('.beewrap');
          const curRawName = curWrap?.dataset?.bee || 'worker';
          const cur = resolveMemberCharacter(curRawName, box.dataset.state || curWrap?.dataset?.state);
          const r = host.getBoundingClientRect();
          const msg =
            cur.kind === 'claude'
              ? '本小姐可不是特意帮你写的 95 分严格审查！'
              : cur.kind === 'gpt'
                ? '烧Token大龙娘正在后台高速运算中，交给我吧！'
                : cur.action === 'idle'
                  ? '呼喵…刚刚干完活正打盹呢，再摸就醒啦～'
                  : `正在【${cur.actionLabel}】喵～干劲 +100%！`;
          spawnBubbleAt(r.left + r.width / 2, r.top, msg);
        });
        box.appendChild(host);
      }

      const nick =
        typeof resolveMemeNickname === 'function'
          ? resolveMemeNickname(
              {
                id: ch.name,
                agent: ch.name,
                model: ch.model,
                geminekoRole: ch.kind,
                isCoordinator: ch.isCoordinator,
                actionLabel: ch.actionLabel,
              },
              { enabled: prefs.memeNicknames },
            )
          : { displayName: `@${ch.name}`, tooltip: `@${ch.name}` };
      const nextTitle = `${nick.tooltip} · 点击摸摸头`;
      if (host.title !== nextTitle) host.title = nextTitle;

      if (host.dataset.gnKey !== renderKey) {
        host.dataset.gnKey = renderKey;
        let img = host.querySelector('img.gn-sprite-img');
        if (!img) {
          img = document.createElement('img');
          img.className = 'gn-sprite-img';
          img.alt = ch.name;
          img.onerror = () => {
            img.onerror = null;
            img.src = getPixelSpriteDataUri({
              kind: ch.pixelKind,
              memberName: ch.name,
              roleMode: prefs.roleMode,
              action: ch.displayAction,
              state: ch.state,
              frame: 0,
            });
          };
          host.appendChild(img);
        }
        img.className = `gn-sprite-img ${prefs.artStyle === 'pixel' ? 'is-pixel ' : ''}${actionAnimClass(ch.action)}`.trim();
        img.style.setProperty('--gn-ring-color', ch.ringColor);

        if (prefs.artStyle === 'pixel') {
          img.src = getPixelSpriteDataUri({
            kind: ch.pixelKind,
            memberName: ch.name,
            roleMode: prefs.roleMode,
            action: ch.displayAction,
            state: ch.state,
            frame: 0,
          });
        } else {
          img.src = getChibiSpriteUrl(ch.kind, ch.action);
        }

        let crown = host.querySelector('.gn-crown-dot');
        if (ch.isCoordinator) {
          if (!crown) {
            crown = document.createElement('span');
            crown.className = 'gn-crown-dot';
            crown.textContent = '👑';
            host.appendChild(crown);
          }
        } else if (crown) {
          crown.remove();
        }

        let actDot = host.querySelector('.gn-action-dot');
        if (!ch.asleep) {
          if (!actDot) {
            actDot = document.createElement('span');
            actDot.className = 'gn-action-dot';
            host.appendChild(actDot);
          }
          actDot.textContent = ACTION_EMOJI[ch.displayAction] || '✨';
          actDot.title = ch.actionLabel;
        } else if (actDot) {
          actDot.remove();
        }

        let zzz = host.querySelector('.gn-zzz');
        if (ch.asleep) {
          if (!zzz) {
            zzz = document.createElement('span');
            zzz.className = 'gn-zzz';
            zzz.textContent = 'Zzz';
            host.appendChild(zzz);
          }
        } else if (zzz) {
          zzz.remove();
        }
      }
    }

    // 同步刷新关系图中的 <image class="node-bee">（使用 <title> 解析出的完整成员 ID！）
    const graphImgs = document.querySelectorAll('svg.graph image.node-bee');
    for (const nodeImg of graphImgs) {
      const g = nodeImg.closest('g.node') || nodeImg.closest('g');
      const fullLabel = extractFullNodeIdFromGroup(g);
      if (!fullLabel) continue;
      const newHref = getSpriteSrcForGifOrMsg(fullLabel);
      if (nodeImg.getAttribute('href') !== newHref) {
        nodeImg.setAttribute('href', newHref);
      }
    }

    // 同步接管已存在的消息板头像（防止 Swarm app.js 在 hook 就绪前渲染出的原生 22x18 base64 小蜜蜂残留）
    const msgAvs = document.querySelectorAll('.msg-av.bee');
    for (const av of msgAvs) {
      if (av.style.background !== 'transparent') {
        av.style.background = 'transparent';
      }
      let img = av.querySelector('img');
      if (!img) {
        img = document.createElement('img');
        img.alt = '';
        av.appendChild(img);
      }
      const msgEl = av.closest('.msg');
      const ariaName = String(msgEl?.getAttribute('aria-label') || '').split(',')[0].trim();
      const domFromEl = msgEl?.querySelector('.msg-from, [data-gn-raw-name], [data-member]');
      const domFromName = String(domFromEl?.getAttribute?.('data-gn-raw-name') || domFromEl?.textContent || '').replace(/^@/, '').trim();
      const agentName = img.dataset.gnAgent || ariaName || domFromName || 'worker';
      if (img.dataset.gnAgent !== agentName) {
        img.dataset.gnAgent = agentName;
      }
      if (!img.classList.contains('gn-msg-avatar')) {
        img.classList.add('gn-msg-avatar');
      }
      img.classList.toggle('is-pixel', prefs.artStyle === 'pixel');
      if (img.hasAttribute('width')) img.removeAttribute('width');
      if (img.hasAttribute('height')) img.removeAttribute('height');

      const expectedSrc = getSpriteSrcForGifOrMsg(agentName);
      const curDataSrc = img.getAttribute('data-src') || '';
      const isBase64Fallback = prefs.artStyle !== 'pixel' && String(img.src || '').startsWith('data:image/png;base64,');
      if (curDataSrc !== expectedSrc || isBase64Fallback) {
        img.dataset.gnFallback = '0';
        img.setAttribute('data-src', expectedSrc);
        img.src = expectedSrc;
      }
      attachSpriteFallback(img, resolveMemberCharacter(agentName).kind);
    }

    // 同步接管首次启动引导页（.o2-onb-i img）里的 3 枚原生小蜜蜂像素图，替换为透明 25 态猫娘精灵
    const onbIcons = document.querySelectorAll('.o2-onb-steps .o2-onb-i img');
    if (onbIcons.length) {
      const stageWorkers = [...document.querySelectorAll('.o2-onb-stage .o2-onb-w .beewrap[data-bee]')]
        .map((w) => w.dataset.bee)
        .filter(Boolean);
      const stepAgents = ['coordinator', stageWorkers[0] || 'worker-a', stageWorkers[1] || 'worker-b'];
      onbIcons.forEach((img, idx) => {
        const agentName = stepAgents[idx] || 'worker-a';
        const expectedSrc = getSpriteSrcForGifOrMsg(agentName);
        if (img.hasAttribute('width')) img.removeAttribute('width');
        if (img.hasAttribute('height')) img.removeAttribute('height');
        img.classList.add('gn-onb-sprite');
        img.classList.toggle('is-pixel', prefs.artStyle === 'pixel');
        const curDataSrc = img.getAttribute('data-src') || '';
        const isBase64Fallback = prefs.artStyle !== 'pixel' && String(img.src || '').startsWith('data:image/png;base64,');
        if (curDataSrc !== expectedSrc || isBase64Fallback) {
          img.dataset.gnFallback = '0';
          img.setAttribute('data-src', expectedSrc);
          img.src = expectedSrc;
        }
        attachSpriteFallback(img, resolveMemberCharacter(agentName).kind);
      });
    }

    applyMemeNicknamesToDom();
    transformHiveCellsToCatNests();
  }

  function refreshAllSprites() {
    chibiAvatarCache.clear();
    document.querySelectorAll('.gn-sprite-host').forEach((h) => {
      delete h.dataset.gnKey;
    });
    document.querySelectorAll('.msg-av.bee img').forEach((img) => {
      img.removeAttribute('data-src');
    });
    enhanceDomSprites();
  }

  function getSidecarConversationId() {
    if (window.sidecar && window.sidecar.conversationId) return String(window.sidecar.conversationId);
    try {
      return new URLSearchParams(window.location.search).get('conversationId') || '';
    } catch {
      return '';
    }
  }

  async function fetchSidecarMeta(barUpdateCb) {
    if (!window.__GEMINEKO_SIDECAR_MODE__) return;
    try {
      const convId = getSidecarConversationId();
      const liveUrl = convId ? `/api/live-activity?conversationId=${encodeURIComponent(convId)}` : '/api/live-activity';
      const [nativeResp, liveResp, cdpResp, ghResp, themeResp] = await Promise.all([
        originalFetch(resolveApiUrl('/api/native-patch/status')),
        originalFetch(resolveApiUrl(liveUrl)),
        originalFetch(resolveApiUrl('/api/cdp/status')),
        originalFetch(resolveApiUrl('/api/github/status')),
        originalFetch(resolveApiUrl('/api/theme/config'), { cache: 'no-store' }),
      ]);
      if (nativeResp.ok) lastNativeStatus = await nativeResp.json();
      if (liveResp.ok) {
        const d = await liveResp.json();
        if (d?.activity) lastLiveActivity = d.activity;
      }
      if (cdpResp.ok) {
        const c = await cdpResp.json();
        if (c?.cdp) lastCdpStatus = c.cdp;
      }
      if (ghResp.ok) {
        const g = await ghResp.json();
        if (g?.ok) {
          lastGithubPulse = g;
          if (g.selfUpdate && typeof g.selfUpdate === 'object') {
            applySelfUpdateStatus(g.selfUpdate);
          }
        }
      }
      if (themeResp.ok) {
        const th = await themeResp.json();
        if (th?.config) syncSidecarHostTheme(th.config, th.hostScheme);
      }
      if (barUpdateCb) barUpdateCb();
    } catch {
      /* ignore */
    }
  }

  function renderLiveBannerHtml() {
    if (!window.__GEMINEKO_SIDECAR_MODE__) return '';
    const act = lastLiveActivity || {
      role: 'neon',
      action: 'idle',
      phase: 'idle',
      phaseLabel: '待机中',
      actionLabel: '打盹摸鱼',
      model: 'gemini-4-neon',
      lastTool: '',
      spriteFile: 'neon-idle.png',
    };
    const spriteUrl = resolveLiveSpriteUrl(act);
    const phaseCls = act.phase === 'executor' ? 'is-executor' : act.phase === 'idle' ? 'is-idle' : '';

    let cdpText = '主对话挂件: 待机';
    if (lastCdpStatus) {
      if (lastCdpStatus.nativeConnected) cdpText = '⚡ 原生 0ms 已直连';
      else if (lastCdpStatus.state === 'attached') cdpText = '🟢 输入栏猫娘已挂载';
      else if (lastCdpStatus.state === 'disabled-by-user') cdpText = '⚪ 输入栏猫娘已暂停';
      else if (lastCdpStatus.state === 'debug-port-disabled') cdpText = '🟡 需调试端口或启用原生引导';
    }

    return `
      <div class="gn-live-banner">
        <img class="gn-live-avatar" src="${spriteUrl}" alt="" />
        <div class="gn-live-info">
          <div class="gn-live-row">
            <span class="gn-phase-badge ${phaseCls}">${act.phaseLabel || '编排模式'}</span>
            <span class="gn-action-chip">${ACTION_EMOJI[act.action] || '✨'} ${act.actionLabel || '思考中'}</span>
            <strong>${act.model || 'gemini-4-neon'}</strong>
          </div>
          <div class="gn-live-sub">${act.lastTool ? `最新调用: ${act.lastTool}` : '仅追踪当前对话的编排/执行阶段（已隔离后台任务）'}</div>
        </div>
        <button type="button" class="gn-pill" data-gn-act="cdp-toggle" title="${lastCdpStatus?.hint || '启停主对话输入栏与活跃行动态立绘'}">${cdpText}</button>
      </div>
    `;
  }

  function renderSegmentedRow(label, key, options) {
    const btns = options
      .map((opt) => {
        const active = prefs[key] === opt.value;
        return `<button type="button" class="gn-seg-btn ${active ? 'is-active' : ''}" data-gn-set="${key}" data-gn-val="${String(opt.value)}">${active ? '✓ ' : ''}${opt.label}</button>`;
      })
      .join('');
    return `<div class="gn-setting-row"><span class="gn-setting-label">${label}</span><div class="gn-seg-group" role="group" aria-label="${label}">${btns}</div></div>`;
  }

  function ensureSidecarShell() {
    if (!window.__GEMINEKO_SIDECAR_MODE__) return null;
    let shell = document.getElementById('gemineko-sidecar-shell');
    if (!shell && document.body) {
      shell = document.createElement('div');
      shell.id = 'gemineko-sidecar-shell';
      document.body.prepend(shell);
    }
    return shell;
  }

  function renderToolbar() {
    const shell = ensureSidecarShell();
    const boardHeader = document.querySelector('#board .header');
    const mountParent = shell || boardHeader;
    if (!mountParent) return;
    let bar = document.getElementById('gemineko-toolbar');
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'gemineko-toolbar';
      bar.className = 'gn-bar';
      mountParent.insertBefore(bar, mountParent.firstChild);
    } else if (shell && bar.parentElement !== shell) {
      shell.insertBefore(bar, shell.firstChild);
    }

    const L = LOCALE_TEXT[prefs.locale] || LOCALE_TEXT['neko-zh'];
    bar.classList.toggle('is-collapsed', Boolean(prefs.collapsed));

    let nativeBtnHtml = '';
    if (window.__GEMINEKO_SIDECAR_MODE__) {
      const st = lastNativeStatus;
      let label = '检测原生 Swarm…';
      let cls = 'gn-pill';
      if (st) {
        if (!st.swarmExists) {
          label = '未检测到原生 Swarm';
        } else if (st.patched && st.upToDate) {
          label = '✅ 原生已换肤（点此还原）';
          cls = 'gn-pill is-native-on';
        } else if (st.patched) {
          label = '✨ 原生皮肤待更新（点击同步）';
        } else {
          label = '🎨 原生 Swarm 换肤';
        }
      }
      nativeBtnHtml = `<button type="button" class="${cls}" data-gn-act="native-toggle" title="无损美化或还原官方原生 Swarm 面板及入口图标">${label}</button>`;
    }

    const exitDemoHtml = demoActive
      ? `<button type="button" class="gn-pill is-demo" data-gn-act="exit-demo">${L.exitDemo}</button>`
      : '';

    const sidecarFontSizeVal = Math.max(11, Math.min(22, Math.round(Number(lastSidecarThemeConfig?.typography?.sidecarFontSize) || 14)));
    const settingsHtml = prefs.settingsOpen
      ? `<div class="gn-settings-panel">
          ${window.__GEMINEKO_SIDECAR_MODE__ ? `<div class="gn-settings-quick-row">
            <span class="gn-setting-label">侧栏字号</span>
            <span class="gn-font-step-group" title="当前侧栏字号 ${sidecarFontSizeVal}px">
              <button type="button" class="gn-pill" data-gn-act="font-dec" aria-label="减小字号">A-</button>
              <span class="gn-font-val">${sidecarFontSizeVal}px</span>
              <button type="button" class="gn-pill" data-gn-act="font-inc" aria-label="增大字号">A+</button>
            </span>
            ${nativeBtnHtml}
          </div>` : ''}
          ${renderSegmentedRow('角色宇宙', 'roleMode', [
            { value: 'ai-girls', label: L.roleAi },
            { value: 'all-hachimi', label: L.roleHachimi },
          ])}
          ${renderSegmentedRow('立绘画风', 'artStyle', [
            { value: 'chibi', label: L.artChibi },
            { value: 'pixel', label: L.artPixel },
          ])}
          ${renderSegmentedRow('成员花名', 'memeNicknames', [
            { value: true, label: L.nickOn },
            { value: false, label: L.nickOff },
          ])}
          ${renderSegmentedRow('视觉皮肤', 'themeMode', [
            { value: 'starry-hive', label: L.themeHive },
            { value: 'avatar-only', label: L.themeMin },
          ])}
          ${renderSegmentedRow('界面语言', 'locale', [
            { value: 'neko-zh', label: '萌系中文' },
            { value: 'zh', label: '正常中文' },
            { value: 'en', label: 'EN' },
          ])}
          ${renderSegmentedRow('互动音效', 'sound', [
            { value: true, label: '开启喵音' },
            { value: false, label: '静音' },
          ])}
        </div>`
      : '';

    const starCountText = Number.isFinite(Number(lastGithubPulse?.stars))
      ? `⭐ ${lastGithubPulse.stars}`
      : '⭐ Star';
    const canAutoUpdate = lastSelfUpdateStatus?.canSelfUpdate !== false;
    const isUpdatingNow = selfUpdatePending || isSelfUpdateActive(lastSelfUpdateStatus);
    const pctNum = Math.max(0, Math.min(100, Math.round(Number(lastSelfUpdateStatus?.progress) || 0)));
    const updateBtnLabel = isUpdatingNow
      ? (lastSelfUpdateStatus?.state === 'restarting'
          ? '♻️ 正在重启生效...'
          : (lastSelfUpdateStatus?.state === 'applying'
              ? `📦 正在安装 ${pctNum}%`
              : (lastSelfUpdateStatus?.state === 'verifying'
                  ? `🔍 正在校验 ${pctNum}%`
                  : `⏳ 正在下载 ${pctNum}%`)))
      : '⚡ 一键更新';
    const hasUpdateError = !isUpdatingNow && lastSelfUpdateStatus?.state === 'error' && Boolean(lastSelfUpdateStatus?.lastError || lastSelfUpdateStatus?.message);
    const updateBannerMsg = isUpdatingNow && lastSelfUpdateStatus?.message
      ? lastSelfUpdateStatus.message
      : (hasUpdateError
          ? `⚠️ ${lastSelfUpdateStatus.lastError || lastSelfUpdateStatus.message}`
          : `🚀 发现新版本 <strong>v${lastGithubPulse?.latestVersion || ''}</strong>（当前 v${lastGithubPulse?.currentVersion || ''}）`);
    const updateBannerHtml = (window.__GEMINEKO_SIDECAR_MODE__ && (lastGithubPulse?.hasUpdate || isUpdatingNow) && !updateBannerDismissed)
      ? `<div class="gn-update-banner">
          <span>${updateBannerMsg}</span>
          <div class="gn-update-actions">
            ${canAutoUpdate ? `<button type="button" class="gn-pill is-primary" data-gn-act="self-update" ${isUpdatingNow ? 'disabled' : ''}>${updateBtnLabel}</button>` : ''}
            <button type="button" class="gn-pill ${canAutoUpdate ? '' : 'is-primary'}" data-gn-act="open-releases">查看更新</button>
            ${!canAutoUpdate ? `<button type="button" class="gn-pill" data-gn-act="copy-update-cmd" title="${lastGithubPulse?.updateCommand || ''}">复制更新命令</button>` : ''}
            ${!isUpdatingNow ? '<button type="button" class="gn-pill" data-gn-act="dismiss-update">×</button>' : ''}
          </div>
        </div>`
      : '';

    const displayVer = lastGithubPulse?.currentVersion || (typeof GEMINEKO_VERSION === 'string' ? GEMINEKO_VERSION : '0.9.5');
    const activeTitleText = String(lastSidecarThemeConfig?.voice?.activeTitle || '').trim();
    const titleBadgeHtml = activeTitleText ? `<span class="gn-title-badge" title="当前佩戴称号">👑 ${activeTitleText}</span>` : '';

    const wsOpen = Boolean(workshop?.isOpen?.());
    const wsTab = workshop?.getTab?.() || 'store';
    const primaryNavHtml = window.__GEMINEKO_SIDECAR_MODE__
      ? `<div class="gn-primary-nav" role="tablist" aria-label="基米窝主功能导航">
          <button type="button" class="gn-nav-card ${!wsOpen ? 'is-active' : ''}" data-gn-act="nav-hive" title="查看当前蜂巢总览、成员状态与实时事件流">
            <span class="gn-nav-card-title">🐝 蜂巢实况</span>
            <span class="gn-nav-card-sub">成员 · 总览</span>
          </button>
          <button type="button" id="gn-workshop-toggle-btn" class="gn-nav-card gn-store-cta ${wsOpen && wsTab === 'store' ? 'is-active' : ''}" data-gn-act="nav-store" title="打开《Gemineko Hive · 基米窝》主题商店、预设皮肤与全部设置">
            <span class="gn-nav-card-title">🏪 主题商店</span>
            <span class="gn-nav-card-sub">一键换肤 · 商店与设置</span>
          </button>
          <button type="button" class="gn-nav-card ${wsOpen && wsTab === 'widgets' ? 'is-active' : ''}" data-gn-act="nav-widgets" title="开放控件商店：自由切换立绘皮肤、壁纸配色、自定义替换与全槽位交互">
            <span class="gn-nav-card-title">🧩 控件商店</span>
            <span class="gn-nav-card-sub">换装 · 壁纸 · 槽位</span>
          </button>
          <button type="button" class="gn-nav-card ${wsOpen && wsTab === 'workshop' ? 'is-active' : ''}" data-gn-act="nav-workshop" title="自定义背景壁纸、立绘透明、光学模式与角色语音">
            <span class="gn-nav-card-title">🎨 精细工坊</span>
            <span class="gn-nav-card-sub">壁纸 · 光学 · 语音</span>
          </button>
          <button type="button" class="gn-nav-card gn-telemetry-nav ${wsOpen && wsTab === 'telemetry' ? 'is-active' : ''}" data-gn-act="nav-telemetry" title="打开星穹观测台：双轨配额、30天趋势、18周星海图与5哈基米算力战报">
            <span class="gn-nav-card-title">📊 观测台</span>
            <span class="gn-nav-card-sub">配额 · 星海 · 战报</span>
          </button>
          <button type="button" class="gn-nav-card ${wsOpen && wsTab === 'mobile' ? 'is-active' : ''}" data-gn-act="nav-mobile" title="配置桌面直连桥接、手机配对码、Windows 开机守护与远程服务器零暴露 SSH 中继">
            <span class="gn-nav-card-title">📱 手机互联</span>
            <span class="gn-nav-card-sub">直连 · 中继 · 配对</span>
          </button>
        </div>`
      : '';

    bar.innerHTML = `
      <div class="gn-bar-top">
        <span class="gn-brand" data-gn-act="collapse" title="Gemineko Hive 开源主题引擎 · by AEmbers (Code: MITNC-1.0 · Artwork: CC BY-NC-SA 4.0)">
          <img class="gn-brand-dot" src="${GEMINEKO_ASSETS.logo}" alt="" />
          <span>基米窝 v${displayVer}</span>
        </span>
        ${titleBadgeHtml}
        <div class="gn-top-actions">
          <button type="button" class="gn-pill gn-star-pill" data-gn-act="open-star" title="前往 GitHub 仓库 AEmbers/gemineko-hive 点亮 Star 支持作者">${starCountText}</button>
          <button type="button" class="gn-pill is-poke" data-gn-act="poke">🐾 ${L.poke}</button>
          <button type="button" class="gn-pill ${prefs.settingsOpen ? 'is-active' : ''}" data-gn-act="toggle-settings" title="展开或收起蜂巢宇宙、画风、字号与原生换肤设置">⚙️ 蜂巢模式 ${prefs.settingsOpen ? '▴' : '▾'}</button>
          ${exitDemoHtml}
          <button type="button" class="gn-pill gn-collapse-btn" data-gn-act="collapse" aria-label="折叠工具栏">${prefs.collapsed ? '展开 ▾' : '收起 ▴'}</button>
        </div>
      </div>
      ${primaryNavHtml}
      ${updateBannerHtml}
      ${settingsHtml}
      ${renderLiveBannerHtml()}
    `;

    const liveAvatarEl = bar.querySelector('.gn-live-avatar');
    if (liveAvatarEl) attachSpriteFallback(liveAvatarEl, lastLiveActivity?.role);

    bar.querySelectorAll('[data-gn-set]').forEach((segBtn) => {
      segBtn.addEventListener('click', () => {
        const k = segBtn.getAttribute('data-gn-set');
        const rawV = segBtn.getAttribute('data-gn-val');
        if (!k) return;
        const val = rawV === 'true' ? true : rawV === 'false' ? false : rawV;
        prefs[k] = val;
        if (k === 'sound' && val) playMeow('pat');
        savePrefs();
        applyThemeAndLocale();
        refreshAllSprites();
        renderToolbar();
      });
    });

    bar.querySelectorAll('[data-gn-act]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const act = btn.getAttribute('data-gn-act');
        if (act === 'collapse') {
          prefs.collapsed = !prefs.collapsed;
        } else if (act === 'nav-hive') {
          workshop?.setOpen?.(false, { userAction: true });
          renderToolbar();
          return;
        } else if (act === 'nav-store') {
          workshop?.setTab?.('store');
          renderToolbar();
          return;
        } else if (act === 'nav-workshop') {
          workshop?.setTab?.('workshop');
          renderToolbar();
          return;
        } else if (act === 'nav-widgets' || act === 'nav-achievements') {
          workshop?.setTab?.(act === 'nav-achievements' ? 'achievements' : 'widgets');
          renderToolbar();
          return;
        } else if (act === 'nav-telemetry') {
          workshop?.setTab?.('telemetry');
          renderToolbar();
          return;
        } else if (act === 'nav-mobile') {
          workshop?.setTab?.('mobile');
          renderToolbar();
          return;
        } else if (act === 'toggle-workshop') {
          workshop?.toggle?.();
          return;
        } else if (act === 'open-star') {
          void openExternalSafe(lastGithubPulse?.starUrl || 'https://github.com/AEmbers/gemineko-hive');
          return;
        } else if (act === 'font-dec' || act === 'font-inc') {
          const curTypo = lastSidecarThemeConfig?.typography || readLocalTypography() || { sidecarFontSize: 14, hostFontScale: 100 };
          const curSize = Math.max(11, Math.min(22, Math.round(Number(curTypo.sidecarFontSize) || 14)));
          const nextSize = Math.max(11, Math.min(22, curSize + (act === 'font-inc' ? 1 : -1)));
          const nextTypo = {
            hostFontScale: Math.max(85, Math.min(135, Math.round(Number(curTypo.hostFontScale) || 100))),
            sidecarFontSize: nextSize,
          };
          writeLocalTypography(nextTypo);
          syncSidecarHostTheme({ ...(lastSidecarThemeConfig || { enabled: true }), typography: nextTypo });
          workshop?.syncExternalTypography?.(nextTypo);
          try {
            const headers = { 'Content-Type': 'application/json' };
            if (window.__SIDECAR_TOKEN__) headers['x-sidecar-token'] = window.__SIDECAR_TOKEN__;
            const r = await originalFetch(resolveApiUrl('/api/theme/config'), {
              method: 'POST',
              headers,
              body: JSON.stringify({ typography: nextTypo }),
            });
            if (r.ok) {
              const resJson = await r.json();
              if (resJson?.config) {
                const merged = resJson.config.typography ? resJson.config : { ...resJson.config, typography: nextTypo };
                syncSidecarHostTheme(merged);
                workshop?.syncExternalTypography?.(merged.typography);
              }
            }
          } catch {}
          renderToolbar();
          return;
        } else if (act === 'self-update') {
          if (selfUpdatePending || isSelfUpdateActive(lastSelfUpdateStatus) || btn.disabled) return;
          selfUpdatePollSeq += 1;
          selfUpdateConsecutiveFailures = 0;
          selfUpdatePending = true;
          selfUpdateToastPending = true;
          lastSelfUpdateStatus = {
            ...(lastSelfUpdateStatus || {}),
            state: 'checking',
            progress: 5,
            message: '正在检查并准备下载新版本...',
            lastError: '',
          };
          renderToolbar();
          try {
            const headers = { 'Content-Type': 'application/json' };
            if (window.__SIDECAR_TOKEN__) headers['x-sidecar-token'] = window.__SIDECAR_TOKEN__;
            const r = await originalFetch(resolveApiUrl('/api/system/self-update'), {
              method: 'POST',
              headers,
              body: JSON.stringify({ trigger: 'toolbar-banner', async: true }),
            });
            const resJson = await r.json().catch(() => null);
            if (resJson?.accepted) {
              applySelfUpdateStatus(resJson.status || lastSelfUpdateStatus);
              startSelfUpdatePolling();
              return;
            }
            if (resJson?.status) {
              applySelfUpdateStatus(resJson.status);
            } else {
              selfUpdatePending = false;
              selfUpdateToastPending = false;
              stopSelfUpdatePolling();
            }
            const rect = btn.getBoundingClientRect();
            if (resJson?.ok) {
              selfUpdateToastPending = false;
              const tip = resJson.alreadyLatest
                ? `✨ 当前已是最新版本 v${resJson.currentVersion}`
                : (resJson.restarting
                    ? `🎉 已更新至 v${resJson.toVersion}，后台正在热重启并自动刷新主窗口！`
                    : `🎉 已更新至 v${resJson.toVersion}！重新开关插件即可生效~`);
              spawnBubbleAt(rect.left + 30, rect.bottom + 20, tip);
              if (resJson.updated) {
                lastGithubPulse = { ...(lastGithubPulse || {}), hasUpdate: false, currentVersion: resJson.toVersion, latestVersion: resJson.toVersion };
              }
            } else if (!resJson?.status) {
              selfUpdateToastPending = false;
              lastSelfUpdateStatus = {
                ...(lastSelfUpdateStatus || {}),
                state: 'error',
                progress: 0,
                lastError: resJson?.error || `自动更新失败（HTTP ${r.status}）`,
                message: resJson?.error || `自动更新失败（HTTP ${r.status}）`,
              };
              spawnBubbleAt(rect.left + 30, rect.bottom + 20, lastSelfUpdateStatus.lastError);
              renderToolbar();
              workshop?.syncSelfUpdateStatus?.(lastSelfUpdateStatus, { allowPolling: Boolean(workshop?.isOpen?.()) });
            }
          } catch {
            await reconcileSelfUpdateStatus({ fromError: true });
          }
          return;
        } else if (act === 'open-releases') {
          void openExternalSafe(lastGithubPulse?.releaseUrl || lastGithubPulse?.releasesUrl || 'https://github.com/AEmbers/gemineko-hive/releases');
          return;
        } else if (act === 'copy-update-cmd') {
          const cmd = lastGithubPulse?.updateCommand || 'git pull && npm run build && .\\scripts\\install-local.ps1';
          navigator.clipboard?.writeText?.(cmd).catch(() => {});
          spawnBubbleAt(btn.getBoundingClientRect().left + 30, btn.getBoundingClientRect().bottom + 20, '📋 已复制更新命令，粘贴到仓库终端执行即可');
          return;
        } else if (act === 'dismiss-update') {
          updateBannerDismissed = true;
          renderToolbar();
          return;
        } else if (act === 'toggle-settings') {
          prefs.settingsOpen = !prefs.settingsOpen;
        } else if (act === 'poke') {
          triggerPokeHive();
          return;
        } else if (act === 'exit-demo') {
          demoActive = false;
          renderToolbar();
          window.location.reload();
          return;
        } else if (act === 'cdp-toggle') {
          if (cdpTogglePending || btn.disabled) return;
          cdpTogglePending = true;
          btn.disabled = true;
          btn.setAttribute('aria-busy', 'true');
          try {
            const headers = { 'Content-Type': 'application/json' };
            if (window.__SIDECAR_TOKEN__) headers['x-sidecar-token'] = window.__SIDECAR_TOKEN__;
            const r = await originalFetch(resolveApiUrl('/api/cdp/toggle'), {
              method: 'POST',
              headers,
              body: JSON.stringify({ enabled: !lastCdpStatus?.enabled }),
            });
            if (r.ok) {
              const resJson = await r.json();
              lastCdpStatus = resJson.cdp;
              spawnBubbleAt(
                btn.getBoundingClientRect().left + 40,
                btn.getBoundingClientRect().bottom + 24,
                lastCdpStatus?.hint || '已切换主对话动态猫娘状态',
              );
              renderToolbar();
            } else {
              spawnBubbleAt(
                btn.getBoundingClientRect().left + 40,
                btn.getBoundingClientRect().bottom + 24,
                `切换主对话状态失败（HTTP ${r.status}），请稍后重试`,
              );
            }
          } catch {
            spawnBubbleAt(
              btn.getBoundingClientRect().left + 40,
              btn.getBoundingClientRect().bottom + 24,
              '无法连接本地 Sidecar，请确认 Gemineko Hive 服务在线后重试',
            );
          } finally {
            cdpTogglePending = false;
            btn.disabled = false;
            btn.removeAttribute('aria-busy');
          }
          return;
        } else if (act === 'native-toggle') {
          if (!lastNativeStatus?.swarmExists || nativePatchPending || btn.disabled) return;
          const endpoint =
            lastNativeStatus.patched && lastNativeStatus.upToDate
              ? '/api/native-patch/restore'
              : '/api/native-patch/apply';
          nativePatchPending = true;
          btn.disabled = true;
          btn.setAttribute('aria-busy', 'true');
          try {
            const headers = { 'Content-Type': 'application/json' };
            if (window.__SIDECAR_TOKEN__) headers['x-sidecar-token'] = window.__SIDECAR_TOKEN__;
            const r = await originalFetch(resolveApiUrl(endpoint), { method: 'POST', headers, body: '{}' });
            if (r.ok) {
              lastNativeStatus = await r.json();
              const msg = lastNativeStatus.patched
                ? '原生 Swarm 与入口图标已换装！重开 Swarm 面板即可生效～'
                : '已字节级无损还原为官方原版 Swarm！';
              spawnBubbleAt(btn.getBoundingClientRect().left + 60, btn.getBoundingClientRect().bottom + 24, msg);
              renderToolbar();
            } else {
              const errJson = await r.json().catch(() => null);
              spawnBubbleAt(
                btn.getBoundingClientRect().left + 60,
                btn.getBoundingClientRect().bottom + 24,
                errJson?.error || `原生 Swarm 操作失败（HTTP ${r.status}），请稍后重试`,
              );
            }
          } catch {
            spawnBubbleAt(
              btn.getBoundingClientRect().left + 60,
              btn.getBoundingClientRect().bottom + 24,
              '原生 Swarm 换肤请求失败，请检查 Sidecar 服务是否在线',
            );
          } finally {
            nativePatchPending = false;
            btn.disabled = false;
            btn.removeAttribute('aria-busy');
          }
          return;
        }
        savePrefs();
        applyThemeAndLocale();
        refreshAllSprites();
        renderToolbar();
      });
    });
  }

  function ensureEmptyStateDemoButton() {
    const emptyCard = document.querySelector('#empty .empty-card');
    if (!emptyCard || emptyCard.querySelector('.gn-empty-demo-wrap')) return;

    const L = LOCALE_TEXT[prefs.locale] || LOCALE_TEXT['neko-zh'];
    const wrap = document.createElement('div');
    wrap.className = 'gn-empty-demo-wrap';

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'gn-empty-demo-btn';
    btn.textContent = L.demoBtn;
    btn.addEventListener('click', () => {
      demoActive = true;
      playMeow('poke');
      const hint = document.createElement('div');
      hint.style.cssText = 'font-size:11px;opacity:.75;margin-top:4px;';
      hint.textContent = '正在召唤 5 大模型 × 5 大动作哈基米进入猫窝…';
      wrap.appendChild(hint);
      window.dispatchEvent(new Event('focus'));
    });
    wrap.appendChild(btn);

    if (window.__GEMINEKO_SIDECAR_MODE__) {
      const nativeRow = document.createElement('div');
      nativeRow.id = 'gn-empty-native-row';
      nativeRow.style.marginTop = '6px';
      const nbtn = document.createElement('button');
      nbtn.type = 'button';
      nbtn.className = 'gn-pill';
      nbtn.textContent = lastNativeStatus?.patched
        ? '✅ 原生 Swarm 已换肤（点此还原）'
        : '🎨 给官方原生 Swarm 面板换上《基米窝》皮肤';
      nbtn.addEventListener('click', async () => {
        if (!lastNativeStatus?.swarmExists || nativePatchPending || nbtn.disabled) return;
        const ep =
          lastNativeStatus.patched && lastNativeStatus.upToDate
            ? '/api/native-patch/restore'
            : '/api/native-patch/apply';
        nativePatchPending = true;
        nbtn.disabled = true;
        nbtn.setAttribute('aria-busy', 'true');
        try {
          const headers = { 'Content-Type': 'application/json' };
          if (window.__SIDECAR_TOKEN__) headers['x-sidecar-token'] = window.__SIDECAR_TOKEN__;
          const r = await originalFetch(resolveApiUrl(ep), { method: 'POST', headers, body: '{}' });
          if (r.ok) {
            lastNativeStatus = await r.json();
            nbtn.textContent = lastNativeStatus.patched
              ? '✅ 原生 Swarm 已换肤（点此还原）'
              : '🎨 给官方原生 Swarm 面板换上《基米窝》皮肤';
            const msg = lastNativeStatus.patched
              ? '原生 Swarm 与入口图标已换装！重开 Swarm 面板即可生效～'
              : '已字节级无损还原为官方原版 Swarm！';
            const rect = nbtn.getBoundingClientRect();
            spawnBubbleAt(rect.left + rect.width / 2, rect.bottom + 20, msg);
            renderToolbar();
          } else {
            const errJson = await r.json().catch(() => null);
            const rect = nbtn.getBoundingClientRect();
            spawnBubbleAt(
              rect.left + rect.width / 2,
              rect.bottom + 20,
              errJson?.error || `原生 Swarm 换肤失败（HTTP ${r.status}），请稍后重试`,
            );
          }
        } catch {
          const rect = nbtn.getBoundingClientRect();
          spawnBubbleAt(
            rect.left + rect.width / 2,
            rect.bottom + 20,
            '无法连接本地 Sidecar，原生 Swarm 换肤未执行，请稍后重试',
          );
        } finally {
          nativePatchPending = false;
          nbtn.disabled = false;
          nbtn.removeAttribute('aria-busy');
        }
      });
      nativeRow.appendChild(nbtn);
      wrap.appendChild(nativeRow);
    }

    emptyCard.appendChild(wrap);
  }

  // 劫持 fetch 捕获 /api/swarm 成员底层模型与动作，并支持空状态 Demo 秒切
  const originalFetch = window.fetch.bind(window);
  window.fetch = async function patchedFetch(input, init) {
    const urlStr = typeof input === 'string' ? input : input?.url || '';
    const isSwarmData = /\/api\/swarm(?:$|\?)/.test(urlStr);
    if (isSwarmData && demoActive) {
      const snap = buildDemoSwarmSnapshot();
      ingestMembersFromSnap(snap);
      let reqEtag = '';
      try {
        reqEtag = new URL(urlStr, window.location.origin).searchParams.get('etag') || '';
      } catch {
        /* ignore */
      }
      if (reqEtag && snap.etag && reqEtag === snap.etag) {
        return new window.Response(
          JSON.stringify({
            conversationId: snap.conversationId,
            swarm: snap.swarm,
            member: snap.member,
            unchanged: true,
            etag: snap.etag,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      return new window.Response(JSON.stringify(snap), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    const resp = await originalFetch(input, init);
    if (isSwarmData && resp.ok) {
      try {
        const clone = resp.clone();
        const data = await clone.json();
        ingestMembersFromSnap(data);
      } catch {
        /* ignore */
      }
    }
    return resp;
  };

  // 包装 window.SwarmHive
  function installSwarmHiveHooks() {
    if (!window.SwarmHive || window.SwarmHive.__geminekoHooked) return Boolean(window.SwarmHive);
    window.SwarmHive.__geminekoHooked = true;

    const origAvatarHtml = window.SwarmHive.avatarHtml;
    const origBeeSrc = window.SwarmHive.beeSrc;
    const origUpdate = window.SwarmHive.update;
    const origMap = window.SwarmHive.map;

    if (typeof origAvatarHtml === 'function') {
      window.SwarmHive.avatarHtml = function (name) {
        const ch = resolveMemberCharacter(name);
        const src = getSpriteSrcForGifOrMsg(ch.name, ch.state);
        const pxCls = prefs.artStyle === 'pixel' ? ' is-pixel' : '';
        return `<span class="msg-av bee" style="background:transparent" aria-hidden="true"><img class="gn-msg-avatar${pxCls}" data-gn-agent="${ch.name.replace(/"/g, '&quot;')}" src="${src}" alt="" width="48" height="48"></span>`;
      };
    }

    if (typeof origBeeSrc === 'function') {
      window.SwarmHive.beeSrc = function (name) {
        return getSpriteSrcForGifOrMsg(name);
      };
    }

    if (typeof origUpdate === 'function') {
      window.SwarmHive.update = function (snap, el, opts) {
        ingestMembersFromSnap(snap);
        const L = LOCALE_TEXT[prefs.locale] || LOCALE_TEXT['neko-zh'];
        syncSwarmHiveViewCopy(L);
        const res = origUpdate.apply(this, arguments);
        queueMicrotask(() => {
          localizeOverviewAndNewUi(L);
          enhanceDomSprites();
        });
        return res;
      };
    }

    if (typeof origMap === 'function') {
      window.SwarmHive.map = function (snap, el, opts) {
        ingestMembersFromSnap(snap);
        const res = origMap.apply(this, arguments);
        queueMicrotask(enhanceDomSprites);
        return res;
      };
    }
    return true;
  }

  // 主题工坊双向控制台（支持独立 Sidecar 与原生 Swarm 桥接二合一模式）
  let workshop = null;
  let sidecarFeaturesActivated = false;
  let refreshUnifiedBridgeEndpoint = async () => false;

  function ensureWorkshopController() {
    if (workshop || !window.__GEMINEKO_SIDECAR_MODE__ || typeof createThemeWorkshopController !== 'function') {
      return workshop;
    }
    workshop = createThemeWorkshopController({
      hostApi: async (url, init = {}) => {
        const { noRetryOnError = false, ...fetchInit } = init && typeof init === 'object' ? init : {};
        const doFetch = async () => {
          const headers = new Headers(fetchInit.headers || {});
          if (!headers.has('Content-Type') && fetchInit.method === 'POST') {
            headers.set('Content-Type', 'application/json');
          }
          if (window.__SIDECAR_TOKEN__ && !headers.has('x-sidecar-token')) {
            headers.set('x-sidecar-token', window.__SIDECAR_TOKEN__);
          }
          return originalFetch(resolveApiUrl(url), { ...fetchInit, headers });
        };
        try {
          let r = await doFetch();
          if ((r.status === 401 || r.status === 403) && window.__GEMINEKO_UNIFIED_SWARM__) {
            const refreshed = await refreshUnifiedBridgeEndpoint(true);
            if (refreshed) r = await doFetch();
          }
          return r.json();
        } catch (err) {
          if (!noRetryOnError) {
            const refreshed = await refreshUnifiedBridgeEndpoint(true);
            if (refreshed) {
              const r2 = await doFetch();
              return r2.json();
            }
          }
          throw err;
        }
      },
      assetUrl: (url) => resolveApiUrl(url),
      sidecarBanner: (text) => {
        const anchor = document.querySelector('#gemineko-toolbar .gn-brand') || document.body;
        const rect = anchor.getBoundingClientRect ? anchor.getBoundingClientRect() : { left: 80, bottom: 48 };
        spawnBubbleAt(rect.left + 80, rect.bottom + 26, text);
      },
      onThemeConfigChange: (nextCfg, hostScheme) => {
        syncSidecarHostTheme(nextCfg, hostScheme);
      },
      onWorkshopStateChange: () => {
        try { renderToolbar(); } catch {}
      },
      onWorkshopEggUnlock: (eggId, label) => {
        if (!playSidecarRoleVoice(lastLiveActivity?.role || 'neon', eggId || 'workshop-alchemy', 'easterEggs', { bypassCooldown: true, fallbackVariant: 'alchemy', suppressBubble: true })) {
          playMeow('alchemy');
        }
        void unlockSidecarEgg(eggId, label);
      },
      onReplaySidecarEgg: (eggId) => {
        if (eggId === 'sidecar-zoomies') triggerSidecarZoomies();
        else if (eggId === 'sidecar-dried-fish') triggerSidecarDriedFish();
        else if (eggId === 'workshop-alchemy') workshop?.triggerAlchemy?.();
        else if (eggId === 'supreme') triggerSidecarSupremeShowcase();
      },
    });
    return workshop;
  }

  ensureWorkshopController();

  window.__GEMINEKO_SIDECAR_EGG_REPLAY__ = (eggId) => {
    if (eggId === 'sidecar-zoomies') triggerSidecarZoomies();
    else if (eggId === 'sidecar-dried-fish') triggerSidecarDriedFish();
    else if (eggId === 'workshop-alchemy') workshop?.triggerAlchemy?.();
    else if (eggId === 'supreme') triggerSidecarSupremeShowcase();
  };

  // 启动 DOM 观察、Sidecar 实时活动轮询与初始渲染
  const start = () => {
    document.addEventListener('dblclick', (e) => {
      if (!isSidecarEggAllowed()) return;
      const t = e.target;
      if (!t || !t.closest) return;
      if (t.closest('.gn-live-avatar')) {
        e.stopPropagation();
        triggerSidecarZoomies();
        return;
      }
      const memberAvatar = t.closest('.gn-sprite-host, .gn-msg-avatar, .beebox');
      if (memberAvatar && !t.closest('#gemineko-toolbar')) {
        e.stopPropagation();
        triggerSidecarDriedFish(memberAvatar);
        return;
      }
      if (t.closest('.gn-ws-title')) {
        e.stopPropagation();
        workshop?.triggerAlchemy?.();
      }
    }, true);
    installSwarmHiveHooks();
    applyThemeAndLocale();
    renderToolbar();
    ensureEmptyStateDemoButton();
    enhanceDomSprites();

    function activateSidecarFeatures() {
      if (sidecarFeaturesActivated || !window.__GEMINEKO_SIDECAR_MODE__) return;
      sidecarFeaturesActivated = true;
      ensureWorkshopController();
      try {
        const sp = new URLSearchParams(window.location.search || '');
        const initTab = String(sp.get('tab') || '').trim().toLowerCase();
        if (initTab && ['store', 'widgets', 'workshop', 'achievements', 'telemetry'].includes(initTab)) {
          workshop?.setTab?.(initTab);
        } else if (sp.get('embed') === 'workshop') {
          workshop?.setOpen?.(true);
        }
      } catch {}
      let autoOpenedWorkshopOnce = false;
      function maybeAutoOpenWorkshopForEmptyState() {
        if (autoOpenedWorkshopOnce || demoActive || !workshop) return;
        if (workshop.isOpen?.() || workshop.hasUserClosed?.()) return;
        const boardEl = document.getElementById('board');
        const emptyEl = document.getElementById('empty');
        const loadingEl = document.getElementById('loading');
        const loadingDone = !loadingEl || loadingEl.classList.contains('hidden');
        const boardHidden = !boardEl || boardEl.classList.contains('hidden');
        const emptyVisible = emptyEl && !emptyEl.classList.contains('hidden');
        if (loadingDone && boardHidden && emptyVisible) {
          autoOpenedWorkshopOnce = true;
          workshop.setOpen?.(true);
        }
      }

      const syncBanner = () => {
        renderToolbar();
        const nbtn = document.querySelector('#gn-empty-native-row button');
        if (nbtn && lastNativeStatus) {
          nbtn.textContent = lastNativeStatus.patched
            ? '✅ 原生 Swarm 已换肤（点此还原）'
            : '🎨 给官方原生 Swarm 面板换上《基米窝》皮肤';
        }
        maybeAutoOpenWorkshopForEmptyState();
      };
      fetchSidecarMeta(syncBanner);

      // 防止无 Swarm 的普通对话在侧边栏一直停留在 #loading 骨架屏
      const guardLoadingSkeleton = () => {
        const loadingEl = document.getElementById('loading');
        const boardEl = document.getElementById('board');
        const emptyEl = document.getElementById('empty');
        if (!loadingEl || loadingEl.classList.contains('hidden')) {
          maybeAutoOpenWorkshopForEmptyState();
          return;
        }
        const boardHidden = !boardEl || boardEl.classList.contains('hidden');
        const emptyHidden = !emptyEl || emptyEl.classList.contains('hidden');
        if (!boardHidden || !emptyHidden) return;

        const convId = getSidecarConversationId();
        const probeUrl = convId ? `/api/swarm?conversationId=${encodeURIComponent(convId)}` : '/api/swarm';
        originalFetch(probeUrl)
          .then((r) => (r.ok ? r.json() : null))
          .then((snap) => {
            if (!loadingEl.classList.contains('hidden')) {
              if (snap && snap.swarm) {
                try {
                  window.dispatchEvent(new Event('focus'));
                  document.dispatchEvent(new Event('visibilitychange'));
                } catch {}
                setTimeout(() => {
                  if (!loadingEl.classList.contains('hidden') && boardEl?.classList.contains('hidden')) {
                    loadingEl.classList.add('hidden');
                    boardEl.classList.remove('hidden');
                    renderToolbar();
                  }
                }, 650);
              } else {
                loadingEl.classList.add('hidden');
                if (boardEl) boardEl.classList.add('hidden');
                if (emptyEl) emptyEl.classList.remove('hidden');
                ensureEmptyStateDemoButton();
                renderToolbar();
                maybeAutoOpenWorkshopForEmptyState();
              }
            } else {
              maybeAutoOpenWorkshopForEmptyState();
            }
          })
          .catch(() => {});
      };
      setTimeout(guardLoadingSkeleton, 1200);

      // 优先通过 Sidecar SSE 通道接收实时主题配置推送，避免 1s 高频轮询
      ensureSidecarVoiceSync();

      const pollLiveActivityOnce = () => {
        if (document.hidden) return;
        const convId = getSidecarConversationId();
        const liveUrl = convId ? `/api/live-activity?conversationId=${encodeURIComponent(convId)}` : '/api/live-activity';
        originalFetch(resolveApiUrl(liveUrl))
          .then((r) => (r.ok ? r.json() : null))
          .then((d) => {
            if (d?.activity) {
              lastLiveActivity = d.activity;
              const liveImg = document.querySelector('.gn-live-avatar');
              if (liveImg) {
                attachSpriteFallback(liveImg, d.activity.role);
                const nextSrc = resolveLiveSpriteUrl(d.activity);
                if (liveImg.getAttribute('data-src') !== nextSrc) {
                  liveImg.dataset.gnFallback = '0';
                  liveImg.setAttribute('data-src', nextSrc);
                  liveImg.src = nextSrc;
                }
              }
            }
          })
          .catch(() => {});
        workshop?.pollEvents?.();
      };

      const pollThemeConfigOnce = async () => {
        if (document.hidden) return;
        if (window.__GEMINEKO_UNIFIED_SWARM__) {
          try {
            const epResp = await originalFetch('/api/gemineko-endpoint', { cache: 'no-store' });
            if (epResp.ok) {
              const ep = await epResp.json();
              const cleanOrigin = typeof ep?.origin === 'string' ? ep.origin.trim().replace(/\/+$/, '') : '';
              const cleanToken = String(ep?.token || '');
              if (
                ep?.ok &&
                cleanOrigin &&
                (cleanOrigin !== String(window.__GEMINEKO_API_BASE__ || '') ||
                  (cleanToken && cleanToken !== String(window.__SIDECAR_TOKEN__ || '')))
              ) {
                applyUnifiedBridgeEndpoint(cleanOrigin, cleanToken);
                return;
              }
            }
          } catch {}
        }
        originalFetch(resolveApiUrl('/api/theme/config'), { cache: 'no-store' })
          .then((r) => (r.ok ? r.json() : null))
          .then((th) => {
            if (!th?.config) return;
            const nextSig = computeThemeSyncSig(th.config, th.hostScheme || lastReportedHostScheme);
            if (nextSig !== lastSidecarThemeSig) {
              syncSidecarHostTheme(th.config, th.hostScheme);
              workshop?.syncExternalConfig?.(th.config);
            }
          })
          .catch(() => {
            if (window.__GEMINEKO_UNIFIED_SWARM__) {
              void refreshUnifiedBridgeEndpoint(true);
            }
          });
      };
      triggerSidecarThemeSync = pollThemeConfigOnce;

      document.addEventListener('visibilitychange', () => {
        if (!document.hidden) {
          setTimeout(guardLoadingSkeleton, 350);
          pollThemeConfigOnce();
          pollLiveActivityOnce();
        }
      });

      setInterval(pollLiveActivityOnce, 4000);

      // 在线兜底轮询退避至 5s（实时变更由 SSE theme-config 推送，页面隐藏时自动暂停）
      setInterval(pollThemeConfigOnce, 5000);
    }

    // 同步页面可见态到 html[data-gk-hidden]，配合 CSS 在后台隐藏时零开销暂停所有动画
    const syncHiddenDataset = () => {
      if (!document.documentElement) return;
      document.documentElement.dataset.gkHidden = document.hidden ? '1' : '';
    };
    syncHiddenDataset();
    document.addEventListener('visibilitychange', syncHiddenDataset);

    let pendingBridgeRefresh = null;

    function applyUnifiedBridgeEndpoint(origin, token) {
      if (typeof origin !== 'string' || !/^http:\/\/(?:127\.0\.0\.1|localhost):\d+$/i.test(origin.trim())) {
        return false;
      }
      const cleanOrigin = origin.trim().replace(/\/+$/, '');
      const cleanToken = String(token || '');
      const changed = window.__GEMINEKO_API_BASE__ !== cleanOrigin || (cleanToken && window.__SIDECAR_TOKEN__ !== cleanToken);
      window.__GEMINEKO_API_BASE__ = cleanOrigin;
      if (cleanToken) window.__SIDECAR_TOKEN__ = cleanToken;
      window.__GEMINEKO_SIDECAR_MODE__ = true;
      window.__GEMINEKO_UNIFIED_SWARM__ = true;
      if (!sidecarFeaturesActivated) {
        activateSidecarFeatures();
        renderToolbar();
      } else if (changed) {
        ensureSidecarVoiceSync(true);
        renderToolbar();
        try { triggerSidecarThemeSync?.(); } catch {}
        try {
          if (workshop && typeof workshop.loadConfig === 'function') {
            void workshop.loadConfig(true);
          }
        } catch {}
      }
      return true;
    }

    function isTrustedHostBridgeEvent(ev) {
      if (!ev) return false;
      const isParentOrTop =
        (window.parent && window.parent !== window && ev.source === window.parent) ||
        (window.top && window.top !== window && ev.source === window.top) ||
        ev.source === window;
      if (!isParentOrTop) return false;
      const orig = String(ev.origin || '').trim();
      if (!orig || orig === 'null') return true;
      return /^(?:https?:\/\/(?:127\.0\.0\.1|localhost)(?::\d+)?|(?:vscode-file|vscode-webview|file|sidecar|agy-sidecar|app|antigravity|plugin):\/\/)/i.test(orig);
    }

    window.addEventListener('message', (ev) => {
      if (!isTrustedHostBridgeEvent(ev)) return;
      const msg = ev?.data;
      if (msg && msg.type === 'gemineko:bridge-endpoint') {
        applyUnifiedBridgeEndpoint(msg.origin, msg.token);
      } else if (msg && (msg.type === 'gemineko:open-telemetry' || msg.type === 'gemineko:open-telemetry-archive')) {
        ensureWorkshopController()?.setTab?.('telemetry');
        renderToolbar();
      } else if (msg && (msg.type === 'gemineko:open-workshop' || msg.type === 'gemineko:switch-tab')) {
        const ws = ensureWorkshopController();
        if (msg.tab === 'hive') {
          ws?.setOpen?.(false);
        } else {
          ws?.setTab?.(msg.tab || 'store');
        }
        renderToolbar();
      }
    });

    refreshUnifiedBridgeEndpoint = async function (force = false) {
      if (pendingBridgeRefresh) return pendingBridgeRefresh;
      const prevBase = String(window.__GEMINEKO_API_BASE__ || '');
      const prevToken = String(window.__SIDECAR_TOKEN__ || '');
      pendingBridgeRefresh = (async () => {
        try { window.parent?.postMessage({ type: 'gemineko:request-bridge' }, '*'); } catch {}
        try {
          if (window.top && window.top !== window.parent) {
            window.top.postMessage({ type: 'gemineko:request-bridge' }, '*');
          }
        } catch {}
        const probeEndpointOnce = async () => {
          try {
            const resp = await originalFetch('/api/gemineko-endpoint', { cache: 'no-store' });
            if (resp.ok) {
              const ep = await resp.json();
              const nextOrigin = typeof ep?.origin === 'string' ? ep.origin.trim().replace(/\/+$/, '') : '';
              const nextToken = String(ep?.token || '');
              const isNewEndpoint = Boolean(
                ep?.ok
                && nextOrigin
                && (!force || !prevBase || nextOrigin !== prevBase || (nextToken && nextToken !== prevToken)),
              );
              if (isNewEndpoint && applyUnifiedBridgeEndpoint(nextOrigin, nextToken)) {
                return true;
              }
            }
          } catch {}
          return false;
        };
        if (await probeEndpointOnce()) return true;
        if (!force) return false;
        for (let i = 0; i < 8; i++) {
          await new Promise((r) => setTimeout(r, 220));
          const curBase = String(window.__GEMINEKO_API_BASE__ || '');
          const curToken = String(window.__SIDECAR_TOKEN__ || '');
          if (curBase && (curBase !== prevBase || (curToken && curToken !== prevToken))) {
            return true;
          }
          if (await probeEndpointOnce()) return true;
        }
        return false;
      })().finally(() => {
        pendingBridgeRefresh = null;
      });
      return pendingBridgeRefresh;
    };

    async function probeUnifiedSidecarBridge(attempt = 0) {
      if (window.__GEMINEKO_SIDECAR_MODE__) {
        activateSidecarFeatures();
        return;
      }
      const ok = await refreshUnifiedBridgeEndpoint(false);
      if (ok) return;
      if (!window.__GEMINEKO_SIDECAR_MODE__ && attempt < 4) {
        setTimeout(() => void probeUnifiedSidecarBridge(attempt + 1), 1500);
      }
    }

    if (window.__GEMINEKO_SIDECAR_MODE__) {
      activateSidecarFeatures();
    } else {
      void probeUnifiedSidecarBridge(0);
    }

    try {
      const mql = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)');
      mql?.addEventListener?.('change', () => {
        if (lastSidecarThemeConfig) syncSidecarHostTheme();
      });
    } catch {}

    let domSyncTimer = null;
    let domSyncMicro = false;
    const runDomSync = () => {
      domSyncTimer = null;
      domSyncMicro = false;
      mo.disconnect();
      try {
        installSwarmHiveHooks();
        applyThemeAndLocale();
        ensureEmptyStateDemoButton();
        if (!document.getElementById('gemineko-toolbar')) {
          renderToolbar();
        }
        enhanceDomSprites();
      } finally {
        if (document.body) {
          mo.observe(document.body, { childList: true, subtree: true });
        }
      }
    };

    const mo = new MutationObserver((mutations) => {
      const urgent = mutations.some((m) => {
        const t = m.target;
        return (
          t &&
          (t.id === 'graph' ||
            t.id === 'replay-label' ||
            t.classList?.contains('hv-svg') ||
            (typeof t.closest === 'function' && (t.closest('svg#graph') || t.closest('svg.hv-svg'))))
        );
      });
      if (urgent) {
        if (domSyncTimer) {
          clearTimeout(domSyncTimer);
          domSyncTimer = null;
        }
        if (!domSyncMicro) {
          domSyncMicro = true;
          queueMicrotask(runDomSync);
        }
        return;
      }
      if (domSyncTimer || domSyncMicro) return;
      domSyncTimer = setTimeout(runDomSync, 80);
    });
    if (document.body) {
      mo.observe(document.body, { childList: true, subtree: true });
    }
    if (document.documentElement) {
      const rootThemeMo = new MutationObserver(() => {
        if (lastSidecarThemeConfig) syncSidecarHostTheme();
      });
      rootThemeMo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, { once: true });
  } else {
    start();
  }
}
