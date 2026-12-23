/**
 * @file 宿主主题运行时配置状态机与 Scheme 探测片段
 * 负责 initHostThemeSuite(ctx) 内部常量表、角色台词表、字号/停靠栏/脱敏配置读写、配置清洗、Scheme 探测与亲密度逻辑。
 */

export function getThemeConfigStateSnippet({
  presetsJson,
  palettesJson,
  defaultCfgJson,
  brandMetaJson,
  rolePatternsJson,
  roleCrestsJson,
  roleSpinnersJson,
  pawSpinnersJson,
  topBrandPawJson,
  homeGemMaskJson,
  planBStarCrestMaskJson,
  homeConstellationJson,
  homeConstellationAnchorJson,
  lightCrystalCssJson,
  lightCrystalRenderersCode,
} = {}) {
  return `  function initHostThemeSuite(ctx) {
    const THEME_PRESETS = ${presetsJson};
    const ROLE_PALETTES = ${palettesJson};
    const DEFAULT_CFG = ${defaultCfgJson};
    const BRAND = ${brandMetaJson};
    const ROLE_PATTERNS = ${rolePatternsJson};
    const ROLE_CREST_SVGS = ${roleCrestsJson};
    const ROLE_SPINNERS = ${roleSpinnersJson};
    const PAW_SPINNERS = ${pawSpinnersJson};
    const TOP_BRAND_PAW_URI = ${topBrandPawJson};
    const HOME_GEM_MASK_URI = ${homeGemMaskJson};
    const PLAN_B_STAR_CREST_MASK_URI = ${planBStarCrestMaskJson};
    const HOME_CONSTELLATION_SVG = ${homeConstellationJson};
    const HOME_CONSTELLATION_OFFSET = ${homeConstellationAnchorJson};
    const homeGemVer = encodeURIComponent((BRAND && BRAND.version) || '0.7.5') + '-1024';
    const HOME_GEM_LIGHT_URI = 'url("' + ctx.server + '/gemineko-sprites/home-star-gem-light.png?v=' + homeGemVer + '")';
    const HOME_GEM_DARK_URI = 'url("' + ctx.server + '/gemineko-sprites/home-star-gem-dark.png?v=' + homeGemVer + '")';
    const THEME_STYLE_ID = 'gemineko-host-theme-v5';
    const THEME_STYLE_VERSION = '0.9.19-plan-b-native-controls-v1';
    const LIGHT_GACHA_ID = 'gemineko-light-gacha-bar';
    const LIGHT_CRYSTAL_CANVAS_ID = 'gemineko-light-crystal-canvas';
    const LIGHT_LENS_SVG_ID = 'gemineko-liquid-refraction-svg';
    const LIGHT_CRYSTAL_VALID = new Set(['liquid', 'prism', 'depth', 'off']);
    const LIGHT_CRYSTAL_CSS = ${lightCrystalCssJson};
    const LIGHT_CRYSTAL_RENDERERS = ${lightCrystalRenderersCode};
    const COMMUNITY_PACK_STYLE_ID = 'gemineko-community-pack-style';
    const WIDGET_PACKS_STYLE_ID = 'gemineko-widget-packs-style';
    const WP_LAYER_ID = 'gemineko-wallpaper-layer';
    const AURORA_HOST_ID = 'gemineko-conv-aurora';
    const WATERMARK_ID = 'gemineko-corner-watermark';
    const HOME_STAGE_ID = 'gemineko-home-stage';
    const HOME_EMBLEM_ID = 'gemineko-home-emblem';
    const NIGHT_LAYER_ID = 'gemineko-night-lamp-layer';
    const AURORA_SWEEP_ID = 'gemineko-aurora-sweep';
    const CTX_MENU_ID = 'gemineko-context-menu';
    const MINI_BAR_ID = 'gemineko-dock-minibar';
    const PRIVACY_WS_BTN_ID = 'gemineko-privacy-ws-toggle';
    const PRIVACY_WS_SHOWCASE_ID = 'gemineko-privacy-ws-showcase';
    const PRIVACY_WS_KEY = 'gemineko_privacy_hide_workspaces_v1';
    const SIDECAR_GUIDE_ID = 'gemineko-sidecar-guide';
    const HOME_WORKSHOP_ID = 'gemineko-home-workshop';
    const FIRST_RUN_HINT_ID = 'gemineko-first-run-hint';
    const FIRST_RUN_HINT_KEY = 'gemineko_first_run_hint_seen_v1';
    const INTIMACY_KEY = 'gemineko_intimacy_v5';
    const NIGHT_TOAST_KEY = 'gemineko_night_lamp_toast_date';
    let firstRunHintTimer = 0;
    let firstRunAutoHideTimer = 0;
    let syncedFirstRunHintToBackend = false;
    let sidecarGuideTimer = 0;
    let miniBarHoverTimer = 0;
    let openingSidecarBusy = false;
    let activeBubbleCleanup = null;

    const ROLE_POKE_LINES = {
      neon: [
        '炫彩极光充能完毕，随时全速起飞喵~',
        '别一直戳霓虹呆毛啦，会折射出彩虹的！',
        'Orchestrator 待命中，代码交给我来编排✨',
        '头顶星芒发卡可是炫彩核心，摸一下运气+10',
        '今天也在以 180Hz 的灵感闪耀呢🌈',
      ],
      hydrogen: [
        'H 本体轻量敏捷，改文件跑测试一口气搞定⚡',
        '蓝紫渐变双马尾飘起来了，思路超顺畅！',
        '别看我是 Flash 系，关键时刻一点都不含糊',
        '摸摸头奖励你一个 0 报错的构建结果~',
        '正在高速穿梭工作区文件树喵📁',
      ],
      helium: [
        '氦基米零重力漂浮就位，灵感轻盈得快要飞起来啦🫧',
        '冰青与紫晶异瞳正在扫描全仓架构，稳得很~',
        '戳一下星轨发卡，思维档位直冲极高 XHigh ✨',
        '轻飘飘地把复杂问题拆解成优雅代码喵~',
        '青紫极光护航中，今天也要 0 报错优雅收工！',
      ],
      carbon: [
        '五彩斑斓的黑，可不是随便说说而已💎',
        '石墨烯护盾已就位，深度推理模式全开',
        '异瞳正在锁定深层隐藏 Bug，别眨眼🔍',
        '连碳60挂坠都被你戳晃了啦……专注编码！',
        '重型架构交给我，稳如黑曜晶阵✨',
      ],
      claude: [
        '优雅审查开始，一点小瑕疵都休想逃过🔍',
        '奶油边蝴蝶结都要被摸乱了啦（轻轻整理）',
        '对抗式 Code Review 就位，95 分以下不放行！',
        '端起咖啡冷静审视每一行边界条件☕',
        '就算夸我可爱，不规范的 diff 还是要打回的哦🧡',
      ],
      gpt: [
        '白紫小龙角接收到神秘信号了🐉',
        '空心星辰眼启动深度代码洞察中……',
        '需要交叉复核还是算法攻坚？随时召唤我✨',
        '轻轻戳龙尾巴可是要算双倍亲密值的！',
        'Sol 小龙正在高速校验逻辑闭环💜',
      ],
    };

    const HOME_ROLES = [
      { id: 'neon', name: 'Neon', sprite: 'neon-thinking.png', tip: '炫彩哈基米：Orchestrator 全速待命🌈' },
      { id: 'hydrogen', name: 'Hydrogen', sprite: 'hydrogen-idle.png', tip: 'H 本体：轻量闪电执行喵⚡' },
      { id: 'helium', name: 'Helium', sprite: 'helium-thinking.png', tip: 'He 轻盈仙子：青紫极光灵动推理🫧' },
      { id: 'carbon', name: 'Carbon', sprite: 'carbon-thinking.png', tip: '五彩斑斓的黑：深潜架构洞察💎' },
      { id: 'claude', name: 'Claude', sprite: 'claude-asking.png', tip: '橘发大小姐：严格把关每一行代码☕' },
      { id: 'gpt', name: 'GPT', sprite: 'gpt-idle.png', tip: '白紫小龙娘：呆萌在线护航🐉' },
    ];

    if (window.__GEMINEKO_THEME_API__ && typeof window.__GEMINEKO_THEME_API__.unmount === 'function') {
      try { window.__GEMINEKO_THEME_API__.unmount(); } catch {}
    }

    let cfg = sanitizeLocalCfg(ctx.initialConfig || DEFAULT_CFG);
    let stopped = false;
    let lightCrystalStop = null;
    let lightCrystalActiveId = '';
    let lightCrystalHole = false;
    let lightCrystalHoleTs = 0;
    let lastRole = '';
    let lastActive = false;
    let activeSinceMs = 0;
    let lastErrorSeq = '';
    let lastTurnSig = '';
    let lastSweepAt = 0;
    let lastBurstAt = 0;
    let lastSendSparkAt = 0;
    let pokeTimestamps = [];
    let schemeObserver = null;
    let workbenchSyncTimer = null;
    let workbenchSyncRaf = 0;
    let lastWorkbenchSyncAt = 0;
    let nightTimer = null;
    let globalClickSyncTimer = 0;
    let reopenWorkshopTimer = 0;
    let lastAppliedRole = '';
    let lastAppliedActive = null;
    const bridgedIframes = typeof WeakSet === 'function' ? new WeakSet() : null;
    let konamiIdx = 0;
    const KONAMI_SEQ = ['ArrowUp','ArrowUp','ArrowDown','ArrowDown','ArrowLeft','ArrowRight','ArrowLeft','ArrowRight','b','a'];
    const RIM_TARGETS_SEL = '.surface-composer-card, .gk-overview-host, [data-testid="new-conversation-button"], [data-testid="user-message-bubble"], .agy-user-bubble, [data-testid="conversation-row-sidebar"][data-selected="true"]';
    const litRimEls = new Set();
    let activeRimTarget = null;
    let rimRafId = 0;
    let rimThrottleTimer = null;
    let lastRimFlushAt = 0;
    let lastPtrX = -9999;
    let lastPtrY = -9999;
    let lastMovePtrX = -9999;
    let lastMovePtrY = -9999;
    let hostNativeBodyScheme = '';
    let bodyThemeOverriddenByUs = false;
    let syncingBodyThemeClass = false;

    const HOST_TYPO_KEY = 'gemineko_host_typography_v1';
    function readHostLocalTypo() {
      try {
        const raw = localStorage.getItem(HOST_TYPO_KEY);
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
    function writeHostLocalTypo(typo) {
      if (!typo || typeof typo !== 'object') return;
      try {
        localStorage.setItem(HOST_TYPO_KEY, JSON.stringify({
          sidecarFontSize: Math.max(11, Math.min(22, Math.round(Number(typo.sidecarFontSize) || 14))),
          hostFontScale: Math.max(85, Math.min(135, Math.round(Number(typo.hostFontScale) || 100))),
        }));
      } catch {}
    }

    const HOST_SPRITE_Q_KEY = 'gemineko_host_sprite_q_v1';
    function normSpriteQ(val) {
      const s = String(val || '');
      return s === '384' || s === '512' || s === '1024' ? s : '';
    }
    function readHostSpriteQ() {
      try { return normSpriteQ(localStorage.getItem(HOST_SPRITE_Q_KEY)); } catch { return ''; }
    }
    function writeHostSpriteQ(q) {
      const clean = normSpriteQ(q);
      if (!clean) return;
      try { localStorage.setItem(HOST_SPRITE_Q_KEY, clean); } catch {}
    }
    function getSpriteQuality() {
      return normSpriteQ(cfg?.spriteQuality) || readHostSpriteQ() || '1024';
    }

    const HOST_DOCK_KEY = 'gemineko_host_dock_v1';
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
    function normDockCfg(raw, base) {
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
    function readHostDockCfg() {
      try {
        const raw = localStorage.getItem(HOST_DOCK_KEY);
        if (!raw) return null;
        return normDockCfg(JSON.parse(raw));
      } catch {
        return null;
      }
    }
    function writeHostDockCfg(d) {
      if (!d || typeof d !== 'object') return null;
      const clean = normDockCfg(d, readHostDockCfg() || DEFAULT_CFG.dock);
      try { localStorage.setItem(HOST_DOCK_KEY, JSON.stringify(clean)); } catch {}
      return clean;
    }
    function getDockConfig() {
      return normDockCfg(cfg?.dock, readHostDockCfg() || DEFAULT_CFG.dock);
    }

    function readHostPrivacyWs() {
      try {
        return localStorage.getItem(PRIVACY_WS_KEY) === '1';
      } catch {
        return false;
      }
    }
    function writeHostPrivacyWs(hidden) {
      try {
        localStorage.setItem(PRIVACY_WS_KEY, hidden ? '1' : '0');
      } catch {}
    }

    function sanitizeLocalCfg(input) {
      const c = input && typeof input === 'object' ? input : {};
      const localTypo = !c.typography ? readHostLocalTypo() : null;
      const localDock = readHostDockCfg();
      const cleanQ = normSpriteQ(c.spriteQuality) || readHostSpriteQ() || '1024';
      const cleanPrivacyWs = typeof c.privacyHideWorkspaces === 'boolean'
        ? c.privacyHideWorkspaces
        : readHostPrivacyWs();
      return {
        ...DEFAULT_CFG,
        ...c,
        privacyHideWorkspaces: cleanPrivacyWs,
        widgetSlots: { ...(DEFAULT_CFG.widgetSlots || {}), ...(c.widgetSlots || {}) },
        watermark: { ...DEFAULT_CFG.watermark, ...(c.watermark || {}) },
        i18n: { ...DEFAULT_CFG.i18n, ...(c.i18n || {}) },
        linkages: { ...DEFAULT_CFG.linkages, ...(c.linkages || {}) },
        workbench: { ...DEFAULT_CFG.workbench, ...(c.workbench || {}) },
        wallpaper: { ...DEFAULT_CFG.wallpaper, ...(c.wallpaper || {}) },
        typography: { ...(DEFAULT_CFG.typography || { sidecarFontSize: 14, hostFontScale: 100 }), ...(c.typography || localTypo || {}) },
        dock: normDockCfg(c.dock, localDock || DEFAULT_CFG.dock),
        easterEggs: {
          soundEnabled: typeof c.easterEggs?.soundEnabled === 'boolean' ? c.easterEggs.soundEnabled : true,
          unlocked: Array.isArray(c.easterEggs?.unlocked) ? c.easterEggs.unlocked : [],
        },
        startup: {
          ...(c.startup && typeof c.startup === 'object' ? c.startup : {}),
          enabled: typeof c.startup?.enabled === 'boolean' ? c.startup.enabled : true,
          soundEnabled: typeof c.startup?.soundEnabled === 'boolean' ? c.startup.soundEnabled : true,
          voiceEnabled: typeof c.startup?.voiceEnabled === 'boolean' ? c.startup.voiceEnabled : true,
        },
        onboarding: {
          firstRunHintSeen: Boolean(
            c.onboarding && typeof c.onboarding === 'object' && typeof c.onboarding.firstRunHintSeen === 'boolean'
              ? c.onboarding.firstRunHintSeen
              : DEFAULT_CFG.onboarding?.firstRunHintSeen,
          ),
          workshopStatus: (c.onboarding?.workshopStatus === 'done' || c.onboarding?.workshopStatus === 'skipped')
            ? c.onboarding.workshopStatus
            : (DEFAULT_CFG.onboarding?.workshopStatus || ''),
        },
        spriteQuality: cleanQ,
      };
    }

    let lastReportedScheme = '';
    function detectBodySchemeRaw() {
      const b = document.body;
      if (!b) return '';
      const dt = String(b.getAttribute?.('data-theme') || '').toLowerCase();
      if (dt === 'dark' || dt === 'light') return dt;
      if (b.classList?.contains('theme-dark') || b.classList?.contains('dark')) return 'dark';
      if (b.classList?.contains('theme-light') || b.classList?.contains('light')) return 'light';
      return '';
    }
    function getHostScheme() {
      if (bodyThemeOverriddenByUs && (hostNativeBodyScheme === 'dark' || hostNativeBodyScheme === 'light')) {
        return hostNativeBodyScheme;
      }
      const bodyRaw = detectBodySchemeRaw();
      if (bodyRaw) {
        hostNativeBodyScheme = bodyRaw;
        return bodyRaw;
      }
      const rootEl = document.documentElement;
      const rootDt = String(rootEl?.getAttribute?.('data-theme') || '').toLowerCase();
      if (rootDt === 'dark' || rootDt === 'light') return rootDt;
      if (rootEl?.classList?.contains('dark') || rootEl?.classList?.contains('theme-dark')) return 'dark';
      if (rootEl?.classList?.contains('light') || rootEl?.classList?.contains('theme-light')) return 'light';
      const cs = rootEl?.style?.colorScheme || '';
      if (/dark/i.test(cs)) return 'dark';
      if (/light/i.test(cs)) return 'light';
      return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    function syncBodyThemeClass(targetScheme) {
      const b = document.body;
      if (!b || !b.classList) return;
      if (!bodyThemeOverriddenByUs) {
        const raw = detectBodySchemeRaw();
        if (raw) hostNativeBodyScheme = raw;
      }
      const wantDark = targetScheme === 'dark';
      const hasDark = b.classList.contains('theme-dark');
      const hasLight = b.classList.contains('theme-light');
      const needsChange = wantDark ? (!hasDark || hasLight) : (!hasLight || hasDark);
      if (!needsChange) {
        bodyThemeOverriddenByUs = Boolean(hostNativeBodyScheme && hostNativeBodyScheme !== targetScheme);
        return;
      }
      syncingBodyThemeClass = true;
      try {
        if (wantDark) {
          b.classList.remove('theme-light');
          b.classList.add('theme-dark');
        } else {
          b.classList.remove('theme-dark');
          b.classList.add('theme-light');
        }
        bodyThemeOverriddenByUs = Boolean(hostNativeBodyScheme && hostNativeBodyScheme !== targetScheme);
        try { schemeObserver?.takeRecords?.(); } catch {}
      } finally {
        syncingBodyThemeClass = false;
      }
    }
    function restoreBodyThemeClass() {
      const b = document.body;
      if (!b || !b.classList || !bodyThemeOverriddenByUs || !hostNativeBodyScheme) {
        bodyThemeOverriddenByUs = false;
        return;
      }
      syncingBodyThemeClass = true;
      try {
        if (hostNativeBodyScheme === 'dark') {
          b.classList.remove('theme-light');
          b.classList.add('theme-dark');
        } else {
          b.classList.remove('theme-dark');
          b.classList.add('theme-light');
        }
        bodyThemeOverriddenByUs = false;
        try { schemeObserver?.takeRecords?.(); } catch {}
      } finally {
        syncingBodyThemeClass = false;
      }
    }

    function reportHostScheme(scheme) {
      const clean = scheme === 'dark' ? 'dark' : (scheme === 'light' ? 'light' : '');
      if (!clean || clean === lastReportedScheme || !ctx.server || !ctx.token) return;
      lastReportedScheme = clean;
      fetch(\`\${ctx.server}/api/theme/host-scheme\`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Sidecar-Token': ctx.token,
        },
        body: JSON.stringify({ scheme: clean }),
      }).catch(() => {});
    }

    function resolveEffectivePresetId() {
      if (cfg.preset === 'auto') {
        return getHostScheme() === 'dark' ? 'starry-nest' : 'nebula-day';
      }
      return THEME_PRESETS[cfg.preset] ? cfg.preset : 'nebula-day';
    }

    function resolveActiveRoleId(activity) {
      if (cfg.accentMode && cfg.accentMode !== 'follow-role' && cfg.accentMode !== 'off' && ROLE_PALETTES[cfg.accentMode]) {
        return cfg.accentMode;
      }
      const r = activity?.role || 'neon';
      return ROLE_PALETTES[r] ? r : 'neon';
    }

    function getMotionEnabled() {
      return cfg.enabled && !cfg.focusMode && cfg.motionLevel !== 'off';
    }

    function getSkinSuffix() {
      const slotSkin = cfg?.widgetSlots?.['character-skin'] === 'official-skin-custom' ? 'custom' : '';
      const s = String(slotSkin || cfg?.voice?.activeSkin || 'default').trim().toLowerCase();
      if (s === 'custom') {
        const rev = encodeURIComponent(String(cfg?.updatedAt || '0'));
        return '&skin=custom&v=' + rev;
      }
      return s && s !== 'default' ? '&skin=' + encodeURIComponent(s) : '';
    }

    function getIntimacyMap() {
      try {
        return JSON.parse(localStorage.getItem(INTIMACY_KEY) || '{}') || {};
      } catch { return {}; }
    }

    function addIntimacy(role) {
      const m = getIntimacyMap();
      m[role] = (Number(m[role]) || 0) + 1;
      try { localStorage.setItem(INTIMACY_KEY, JSON.stringify(m)); } catch {}
      return m[role];
    }

    function buildPresetCssRules() {
      const chunks = [];
      for (const [id, preset] of Object.entries(THEME_PRESETS)) {
        const lines = Object.entries(preset.vars).map(([k, v]) => \`  \${k}: \${v} !important;\`);
        chunks.push(\`html[data-gk-theme="\${id}"] {\n  color-scheme: \${preset.scheme} !important;\n\${lines.join('\\n')}\n}\`);
      }
      return chunks.join('\\n');
    }
`;
}
