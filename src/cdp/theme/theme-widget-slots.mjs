/**
 * @file 宿主主题运行时社区主题包与 17 控件槽位渲染分发片段
 * 负责社区主题包样式注入（syncCommunityPackLayer）及 17 个单控件槽位（Widget Slots）渲染分发。
 */

export function getThemeWidgetSlotsSnippet() {
  return `    function resolvePatternUrl(roleId, scheme, intensity) {
      if (intensity !== 'vivid' || cfg.focusMode) return 'none';
      const patPack = ROLE_PATTERNS[roleId] || ROLE_PATTERNS.neon;
      return scheme === 'dark' ? patPack.vividDark : patPack.vividLight;
    }

    function syncCommunityPackLayer(root) {
      const pack = cfg.enabled && cfg.activeThemePack && typeof cfg.activeThemePack === 'object' ? cfg.activeThemePack : null;
      const existingStyle = document.getElementById(COMMUNITY_PACK_STYLE_ID);
      if (!pack || !pack.id || pack.id === 'official-gemineko') {
        if (root) root.removeAttribute('data-gk-pack');
        if (existingStyle) existingStyle.remove();
        return;
      }

      if (root) {
        root.setAttribute('data-gk-pack', pack.id);
        const acc = pack.accent && typeof pack.accent === 'object' ? pack.accent : {};
        if (acc.primary) root.style.setProperty('--gk-role-primary', acc.primary);
        if (acc.accent2) root.style.setProperty('--gk-role-accent2', acc.accent2);
        if (acc.accent3) root.style.setProperty('--gk-role-accent3', acc.accent3);
        if (acc.glow) root.style.setProperty('--gk-role-glow', acc.glow);
        if (acc.gradient) root.style.setProperty('--gk-role-gradient', acc.gradient);
        if (Array.isArray(pack.aurora)) {
          if (pack.aurora[0]) root.style.setProperty('--gk-aurora-1', pack.aurora[0]);
          if (pack.aurora[1]) root.style.setProperty('--gk-aurora-2', pack.aurora[1]);
          if (pack.aurora[2]) root.style.setProperty('--gk-aurora-3', pack.aurora[2]);
        }
      }

      const tokenEntries = pack.tokens && typeof pack.tokens === 'object'
        ? Object.entries(pack.tokens)
            .filter(([k, v]) => /^--[a-zA-Z0-9-]{1,48}$/.test(k) && typeof v === 'string' && !/[;{}]/.test(v))
            .map(([k, v]) => \`\${k}: \${v.replace(/\\s*!important\\s*$/i, '')} !important;\`)
            .join(' ')
        : '';
      const safeCssText = [
        tokenEntries ? \`html[data-gk-theme][data-gk-pack="\${pack.id}"] { \${tokenEntries} }\` : '',
        typeof pack.compiledControlsCss === 'string' ? pack.compiledControlsCss : '',
        typeof pack.customCss === 'string' ? pack.customCss : '',
      ].filter(Boolean).join('\\n');

      if (!safeCssText) {
        if (existingStyle) existingStyle.remove();
        return;
      }
      let packSt = existingStyle;
      if (!packSt) {
        packSt = document.createElement('style');
        packSt.id = COMMUNITY_PACK_STYLE_ID;
        document.head.appendChild(packSt);
      } else if (!packSt.parentNode) {
        document.head.appendChild(packSt);
      }
      if (packSt.textContent !== safeCssText) {
        packSt.textContent = safeCssText;
      }
    }

    function resolveWidgetSlotRenderer(slotKey, fallbackRenderer) {
      const activeMap = cfg.activeWidgetPacks && typeof cfg.activeWidgetPacks === 'object' ? cfg.activeWidgetPacks : {};
      const slotIds = cfg.widgetSlots && typeof cfg.widgetSlots === 'object' ? cfg.widgetSlots : {};
      const pack = activeMap[slotKey];
      const rawId = String(slotIds[slotKey] || pack?.id || '').trim().toLowerCase();
      if (rawId === 'native') return 'native';
      // 官方内置包 ID 优先映射，防止旧版 Sidecar 清洗降级覆盖前端样式
      if (slotKey === 'model-selector') {
        if (rawId === 'official-ms-constellation-tree') return 'constellation-tree';
        if (rawId === 'official-ms-celestial-arc') return 'celestial-arc';
        if (rawId === 'official-ms-floating-silk') return 'floating-silk';
        if (rawId === 'official-ms-orbital-halo') return 'orbital-halo';
        if (rawId === 'official-ms-aurora-stream') return 'aurora-stream';
        if (rawId === 'official-ms-element-matrix') return 'element-matrix';
        if (rawId === 'official-ms-galaxy-map') return 'galaxy-map';
        if (rawId === 'official-ms-prism-fan') return 'prism-fan';
        if (rawId === 'official-ms-character-roster') return 'character-roster';
      } else if (slotKey === 'thinking-card') {
        if (rawId === 'official-tc-crystal-vault') return 'crystal-vault';
        if (rawId === 'official-tc-terminal-log') return 'terminal-log';
        if (rawId === 'official-tc-astral-ribbon') return 'astral-ribbon';
      } else if (slotKey === 'home-emblem') {
        if (rawId === 'official-he-orbital-halo') return 'orbital-halo';
        if (rawId === 'official-he-minimal-crest') return 'minimal-crest';
        if (rawId === 'official-he-cat-crystal') return 'cat-crystal';
      } else if (slotKey === 'chrome-controls') {
        if (rawId === 'official-cc-micro-crystal') return 'micro-crystal';
      } else if (slotKey === 'composer-dock') {
        if (rawId === 'official-dock-mini-cat') return 'mini-cat';
        if (rawId === 'official-dock-classic') return 'classic-dock';
      } else if (slotKey === 'inline-cat') {
        if (rawId === 'official-ic-minimal-avatar') return 'minimal-avatar';
        if (rawId === 'official-ic-sprite-badge') return 'sprite-badge';
      } else if (slotKey === 'home-stage') {
        if (rawId === 'official-hs-compact-roster') return 'compact-roster';
        if (rawId === 'official-hs-five-cats') return 'five-cats';
      } else if (slotKey === 'corner-watermark') {
        if (rawId === 'official-wm-heroic-live') return 'heroic-live';
        if (rawId === 'official-wm-crest-only') return 'crest-only';
        if (rawId === 'official-wm-crest-sprite') return 'crest-sprite';
      } else if (slotKey === 'ask-stage') {
        if (rawId === 'official-as-compact-bubble') return 'compact-bubble';
        if (rawId === 'official-as-ponder-stage') return 'ponder-stage';
      } else if (slotKey === 'startup-stage') {
        if (rawId === 'official-ss-quick-flash') return 'quick-flash';
        if (rawId === 'official-ss-starlight-sketch') return 'starlight-sketch';
      } else if (slotKey === 'voice-pack') {
        if (rawId === 'official-vp-interactive-only') return 'interactive-only';
        if (rawId === 'official-vp-subtitle-only') return 'subtitle-only';
        if (rawId === 'official-vp-full-cast') return 'full-cast';
      } else if (slotKey === 'telemetry-deck') {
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

    function setAttrIfChanged(el, attr, val) {
      if (!el || typeof el.setAttribute !== 'function') return;
      const next = String(val);
      if (typeof el.getAttribute !== 'function' || el.getAttribute(attr) !== next) el.setAttribute(attr, next);
    }

    function setCssVarIfChanged(el, prop, val) {
      if (!el || !el.style || typeof el.style.setProperty !== 'function') return;
      const next = String(val);
      if (typeof el.style.getPropertyValue !== 'function' || el.style.getPropertyValue(prop) !== next) el.style.setProperty(prop, next);
    }

    function syncWidgetPacksLayer(root, scheme) {
      const existingStyle = document.getElementById(WIDGET_PACKS_STYLE_ID);
      if (!cfg.enabled) {
        if (existingStyle) existingStyle.remove();
        return;
      }
      const activeMap = cfg.activeWidgetPacks && typeof cfg.activeWidgetPacks === 'object' ? cfg.activeWidgetPacks : {};
      const slotIds = cfg.widgetSlots && typeof cfg.widgetSlots === 'object' ? cfg.widgetSlots : {};
      const allSlotKeys = [
        'model-selector',
        'reasoning-control',
        'turn-navigator',
        'thinking-card',
        'home-emblem',
        'chrome-controls',
        'composer-dock',
        'inline-cat',
        'home-stage',
        'corner-watermark',
        'ask-stage',
        'startup-stage',
        'voice-pack',
        'telemetry-deck',
        'character-skin',
        'stage-wallpaper',
        'theme-atmosphere',
      ];
      const cssChunks = [];

      const msRenderer = resolveWidgetSlotRenderer('model-selector', 'constellation-tree');
      const tcRenderer = resolveWidgetSlotRenderer('thinking-card', 'astral-ribbon');
      const heRenderer = resolveWidgetSlotRenderer('home-emblem', 'cat-crystal');
      const ccRenderer = resolveWidgetSlotRenderer('chrome-controls', 'native');
      const dockRenderer = resolveWidgetSlotRenderer('composer-dock', 'classic-dock');
      const inlineCatRenderer = resolveWidgetSlotRenderer('inline-cat', 'sprite-badge');
      const homeStageRenderer = resolveWidgetSlotRenderer('home-stage', 'five-cats');
      const wmRenderer = resolveWidgetSlotRenderer('corner-watermark', 'crest-sprite');
      const askStageRenderer = resolveWidgetSlotRenderer('ask-stage', 'ponder-stage');
      const startupStageRenderer = resolveWidgetSlotRenderer('startup-stage', 'starlight-sketch');
      const voicePackRenderer = resolveWidgetSlotRenderer('voice-pack', 'full-cast');
      const telemetryDeckRenderer = resolveWidgetSlotRenderer('telemetry-deck', 'holo-cone');
      const characterSkinRenderer = resolveWidgetSlotRenderer('character-skin', 'builtin-skin');
      const stageWallpaperRenderer = resolveWidgetSlotRenderer('stage-wallpaper', 'native');
      const themeAtmosphereRenderer = resolveWidgetSlotRenderer('theme-atmosphere', 'native');
      if (root) {
        setAttrIfChanged(root, 'data-gk-model-selector', msRenderer);
        setAttrIfChanged(root, 'data-gk-thinking-card', tcRenderer);
        setAttrIfChanged(root, 'data-gk-home-emblem', heRenderer);
        setAttrIfChanged(root, 'data-gk-chrome-controls', ccRenderer);
        setAttrIfChanged(root, 'data-gk-composer-dock', dockRenderer);
        setAttrIfChanged(root, 'data-gk-inline-cat', inlineCatRenderer);
        setAttrIfChanged(root, 'data-gk-home-stage', homeStageRenderer);
        setAttrIfChanged(root, 'data-gk-corner-watermark', wmRenderer);
        setAttrIfChanged(root, 'data-gk-ask-stage-pack', askStageRenderer);
        setAttrIfChanged(root, 'data-gk-startup-stage', startupStageRenderer);
        setAttrIfChanged(root, 'data-gk-voice-pack', voicePackRenderer);
        setAttrIfChanged(root, 'data-gk-telemetry-deck', telemetryDeckRenderer);
        setAttrIfChanged(root, 'data-gk-character-skin', characterSkinRenderer);
        setAttrIfChanged(root, 'data-gk-stage-wallpaper', stageWallpaperRenderer);
        setAttrIfChanged(root, 'data-gk-theme-atmosphere', themeAtmosphereRenderer);
      }

      // 内置全槽位变体样式（思考折叠卡 3 形态 + 首页星钻图腾 3 形态，支持跨主题与深浅双态）
      if (tcRenderer === 'crystal-vault') {
        cssChunks.push(\`
html[data-gk-theme][data-gk-thinking-card="crystal-vault"] body [data-testid="thinking-collapsible-trigger"] {
  border-radius: 10px !important;
  background: linear-gradient(135deg, rgba(16, 22, 46, 0.78), rgba(34, 28, 68, 0.72)) !important;
  border: 1px solid rgba(165, 180, 252, 0.34) !important;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.16), 0 8px 22px -12px rgba(103, 232, 249, 0.45) !important;
  backdrop-filter: blur(16px) saturate(145%) !important;
}
html[data-gk-theme][data-gk-scheme="light"][data-gk-thinking-card="crystal-vault"] body [data-testid="thinking-collapsible-trigger"] {
  background: linear-gradient(135deg, rgba(255, 255, 255, 0.92), rgba(238, 242, 255, 0.88)) !important;
  border: 1px solid rgba(139, 92, 246, 0.30) !important;
  box-shadow: inset 0 1px 0 #FFFFFF, 0 8px 20px -12px rgba(99, 102, 241, 0.24) !important;
}
html[data-gk-theme][data-gk-thinking-card="crystal-vault"] body [data-testid="thinking-collapsible-trigger"][aria-expanded="true"] + div {
  border-radius: 12px !important;
  border: 1px solid rgba(165, 180, 252, 0.28) !important;
  border-left: 2px solid #67E8F9 !important;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.12), 0 12px 28px -16px rgba(99, 102, 241, 0.36) !important;
  backdrop-filter: blur(18px) saturate(150%) !important;
}
        \`);
      } else if (tcRenderer === 'terminal-log') {
        cssChunks.push(\`
html[data-gk-theme][data-gk-thinking-card="terminal-log"] body [data-testid="thinking-collapsible-trigger"] {
  border-radius: 6px !important;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace !important;
  letter-spacing: 0.02em !important;
  background: rgba(9, 14, 24, 0.84) !important;
  border: 1px solid rgba(16, 185, 129, 0.34) !important;
  border-left: 3px solid #10B981 !important;
  box-shadow: none !important;
}
html[data-gk-theme][data-gk-scheme="light"][data-gk-thinking-card="terminal-log"] body [data-testid="thinking-collapsible-trigger"] {
  background: rgba(240, 253, 250, 0.92) !important;
  border-color: rgba(16, 185, 129, 0.36) !important;
  color: #065F46 !important;
}
html[data-gk-theme][data-gk-thinking-card="terminal-log"] body [data-testid="thinking-collapsible-trigger"][aria-expanded="true"] + div {
  border-radius: 6px !important;
  border: 1px solid rgba(16, 185, 129, 0.24) !important;
  border-left: 3px solid #10B981 !important;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace !important;
}
        \`);
      }

      if (heRenderer === 'orbital-halo') {
        cssChunks.push(\`
html[data-gk-theme][data-gk-home-emblem="orbital-halo"] #\${HOME_EMBLEM_ID}::after {
  content: "";
  position: absolute;
  left: 50%;
  top: 50%;
  width: 126px;
  height: 126px;
  transform: translate(-50%, -50%);
  border-radius: 999px;
  border: 1px dashed rgba(103, 232, 249, 0.44);
  box-shadow: 0 0 24px -6px rgba(129, 140, 248, 0.50);
  pointer-events: none;
}
html[data-gk-theme][data-gk-home-emblem="orbital-halo"] #\${HOME_EMBLEM_ID} .gk-he-halo {
  box-shadow: 0 0 0 1px rgba(167, 139, 250, 0.36), 0 0 36px -6px rgba(103, 232, 249, 0.42) !important;
}
        \`);
      } else if (heRenderer === 'minimal-crest') {
        cssChunks.push(\`
html[data-gk-theme][data-gk-home-emblem="minimal-crest"] #\${HOME_EMBLEM_ID} .gk-he-caustic,
html[data-gk-theme][data-gk-home-emblem="minimal-crest"] #\${HOME_EMBLEM_ID} .gk-he-constellation {
  opacity: 0.12 !important;
}
html[data-gk-theme][data-gk-home-emblem="minimal-crest"] #\${HOME_EMBLEM_ID} .gk-he-gem {
  transform: scale(0.78) !important;
  filter: none !important;
}
        \`);
      } else if (heRenderer === 'native') {
        cssChunks.push(\`
html[data-gk-theme][data-gk-home-emblem="native"] #\${HOME_EMBLEM_ID} {
  display: none !important;
}
        \`);
      }

      /* 可选外框微控件包（chrome-controls）：默认 native 不主动纳入主题，仅在用户主动激活 official-cc-micro-crystal 时按需注入 */
      if (ccRenderer === 'micro-crystal') {
        cssChunks.push(\`
/* 1) 顶栏菜单：严禁覆盖宿主 height/display/max-height 以免破坏 Electron 顶栏与下拉菜单点击；显式 no-drag，仅首项 Antigravity 为轻品牌徽标，其余默认清透无框 */
html[data-gk-theme][data-gk-chrome-controls="micro-crystal"] body [data-testid="title-menu-bar"] [data-testid="title-menu-bar-item"] {
  -webkit-app-region: no-drag !important;
  pointer-events: auto !important;
  border-radius: 6px !important;
  border: none !important;
  background: transparent !important;
  box-shadow: none !important;
  font-weight: 500 !important;
  transition: background 0.15s ease, color 0.15s ease, box-shadow 0.15s ease !important;
}
html[data-gk-theme][data-gk-scheme="light"][data-gk-chrome-controls="micro-crystal"] body [data-testid="title-menu-bar"] [data-testid="title-menu-bar-item"] {
  color: color-mix(in srgb, var(--foreground, #0F172A) 78%, var(--gk-role-primary, #4F46E5) 22%) !important;
}
html[data-gk-theme][data-gk-scheme="light"][data-gk-chrome-controls="micro-crystal"] body [data-testid="title-menu-bar"] [data-testid="title-menu-bar-item"][data-gk-title-brand="1"] {
  font-weight: 700 !important;
  color: color-mix(in srgb, var(--gk-role-primary, #4F46E5) 82%, #0F172A 18%) !important;
  background: color-mix(in srgb, var(--gk-role-primary, #6366F1) 10%, transparent) !important;
}
html[data-gk-theme][data-gk-scheme="dark"][data-gk-chrome-controls="micro-crystal"] body [data-testid="title-menu-bar"] [data-testid="title-menu-bar-item"] {
  color: color-mix(in srgb, var(--foreground, #E2E8F0) 84%, var(--gk-role-primary, #A78BFA) 16%) !important;
}
html[data-gk-theme][data-gk-scheme="dark"][data-gk-chrome-controls="micro-crystal"] body [data-testid="title-menu-bar"] [data-testid="title-menu-bar-item"][data-gk-title-brand="1"] {
  font-weight: 700 !important;
  color: color-mix(in srgb, var(--gk-role-primary, #A78BFA) 52%, #FFFFFF 48%) !important;
  background: color-mix(in srgb, var(--gk-role-primary, #8B5CF6) 20%, transparent) !important;
}
html[data-gk-theme][data-gk-scheme="light"][data-gk-chrome-controls="micro-crystal"] body [data-testid="title-menu-bar"] [data-testid="title-menu-bar-item"]:is(:hover, [data-state="open"], [aria-expanded="true"]) {
  background: color-mix(in srgb, var(--gk-role-primary, #6366F1) 14%, rgba(255, 255, 255, 0.80)) !important;
  color: var(--gk-role-primary, #4F46E5) !important;
}
html[data-gk-theme][data-gk-scheme="dark"][data-gk-chrome-controls="micro-crystal"] body [data-testid="title-menu-bar"] [data-testid="title-menu-bar-item"]:is(:hover, [data-state="open"], [aria-expanded="true"]) {
  background: color-mix(in srgb, var(--gk-role-primary, #8B5CF6) 26%, rgba(255, 255, 255, 0.06)) !important;
  color: #FFFFFF !important;
}

/* 2) 侧栏顶部 4 枚工具图标：聚合为通透微玻璃胶囊轨（无琐碎硬框）+ 单个圆润柔光悬停（显式 no-drag 保点击） */
html[data-gk-theme][data-gk-chrome-controls="micro-crystal"] body [data-gk-sb-top-group="1"] {
  -webkit-app-region: no-drag !important;
  pointer-events: auto !important;
  border-radius: 999px !important;
  padding: 1px 4px !important;
  gap: 2px !important;
  transition: background 0.18s ease, box-shadow 0.18s ease !important;
}
html[data-gk-theme][data-gk-scheme="light"][data-gk-chrome-controls="micro-crystal"] body [data-gk-sb-top-group="1"] {
  background: color-mix(in srgb, var(--gk-role-primary, #6366F1) 7%, rgba(255, 255, 255, 0.72)) !important;
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--gk-role-primary, #6366F1) 14%, rgba(15, 23, 42, 0.05)), inset 0 1px 0 rgba(255, 255, 255, 0.90) !important;
}
html[data-gk-theme][data-gk-scheme="dark"][data-gk-chrome-controls="micro-crystal"] body [data-gk-sb-top-group="1"] {
  background: rgba(255, 255, 255, 0.048) !important;
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.085), inset 0 1px 0 rgba(255, 255, 255, 0.06) !important;
}
html[data-gk-theme][data-gk-chrome-controls="micro-crystal"] body :is([data-gk-sb-top-btn="1"], [data-gk-sb-section-btn="1"]) {
  -webkit-app-region: no-drag !important;
  pointer-events: auto !important;
  border-radius: 999px !important;
  border: none !important;
  background: transparent !important;
  box-shadow: none !important;
  transition: background 0.16s ease, color 0.16s ease, box-shadow 0.16s ease, opacity 0.16s ease !important;
}
html[data-gk-theme][data-gk-scheme="light"][data-gk-chrome-controls="micro-crystal"] body :is([data-gk-sb-top-btn="1"], [data-gk-sb-section-btn="1"]) {
  color: color-mix(in srgb, var(--foreground, #0F172A) 70%, var(--gk-role-primary, #4F46E5) 30%) !important;
}
html[data-gk-theme][data-gk-scheme="dark"][data-gk-chrome-controls="micro-crystal"] body :is([data-gk-sb-top-btn="1"], [data-gk-sb-section-btn="1"]) {
  color: color-mix(in srgb, var(--foreground, #E2E8F0) 78%, var(--gk-role-primary, #A78BFA) 22%) !important;
}
html[data-gk-theme][data-gk-chrome-controls="micro-crystal"] body :is([data-gk-sb-top-btn="1"], [data-gk-sb-section-btn="1"]):disabled {
  opacity: 0.34 !important;
}
html[data-gk-theme][data-gk-scheme="light"][data-gk-chrome-controls="micro-crystal"] body :is([data-gk-sb-top-btn="1"], [data-gk-sb-section-btn="1"]):hover:not(:disabled) {
  background: linear-gradient(145deg, rgba(255, 255, 255, 0.96) 0%, color-mix(in srgb, var(--gk-role-primary, #6366F1) 14%, #FFFFFF) 100%) !important;
  color: var(--gk-role-primary, #4F46E5) !important;
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--gk-role-primary, #6366F1) 28%, transparent), 0 3px 8px -4px color-mix(in srgb, var(--gk-role-primary, #6366F1) 42%, transparent) !important;
}
html[data-gk-theme][data-gk-scheme="dark"][data-gk-chrome-controls="micro-crystal"] body :is([data-gk-sb-top-btn="1"], [data-gk-sb-section-btn="1"]):hover:not(:disabled) {
  background: color-mix(in srgb, var(--gk-role-primary, #8B5CF6) 26%, rgba(255, 255, 255, 0.08)) !important;
  color: #FFFFFF !important;
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--gk-role-primary, #A78BFA) 44%, rgba(255, 255, 255, 0.14)), 0 0 10px -3px var(--gk-role-glow) !important;
}

/* 3) 侧栏功能导航行（自动托管喵 / 猫窝装扮 / 猫窝设置）：彻底消除割裂白框，统一为轻盈通透导航行 + 精致圆角主题微光图标底托 */
html[data-gk-theme][data-gk-chrome-controls="micro-crystal"] body :is([data-testid="automations-button"], [data-testid="settings-button"], [data-gk-sb-nav-btn="1"]) {
  border-radius: 10px !important;
  border: 1px solid transparent !important;
  backdrop-filter: none !important;
  -webkit-backdrop-filter: none !important;
  transition: background 0.18s ease, border-color 0.18s ease, color 0.18s ease, box-shadow 0.18s ease, transform 0.16s var(--gk-ease-spring) !important;
}
html[data-gk-theme][data-gk-scheme="light"][data-gk-chrome-controls="micro-crystal"] body :is([data-testid="automations-button"], [data-testid="settings-button"], [data-gk-sb-nav-btn="1"]) {
  background: color-mix(in srgb, var(--gk-role-primary, #6366F1) 4.5%, transparent) !important;
  box-shadow: none !important;
  color: color-mix(in srgb, var(--foreground, #0F172A) 88%, var(--gk-role-primary, #4F46E5) 12%) !important;
  font-weight: 500 !important;
}
html[data-gk-theme][data-gk-scheme="light"][data-gk-chrome-controls="micro-crystal"] body [data-testid="settings-button"] {
  background: color-mix(in srgb, var(--gk-role-primary, #6366F1) 6.5%, rgba(255, 255, 255, 0.55)) !important;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.88) !important;
}
html[data-gk-theme][data-gk-scheme="dark"][data-gk-chrome-controls="micro-crystal"] body :is([data-testid="automations-button"], [data-testid="settings-button"], [data-gk-sb-nav-btn="1"]) {
  background: rgba(255, 255, 255, 0.028) !important;
  box-shadow: none !important;
  color: color-mix(in srgb, var(--foreground, #E2E8F0) 90%, #FFFFFF 10%) !important;
  font-weight: 500 !important;
}
html[data-gk-theme][data-gk-scheme="dark"][data-gk-chrome-controls="micro-crystal"] body [data-testid="settings-button"] {
  background: rgba(255, 255, 255, 0.045) !important;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.07) !important;
}
html[data-gk-theme][data-gk-chrome-controls="micro-crystal"] body :is([data-testid="automations-button"], [data-testid="settings-button"], [data-gk-sb-nav-btn="1"]) svg {
  padding: 3px !important;
  box-sizing: content-box !important;
  border-radius: 7px !important;
  flex-shrink: 0 !important;
  transition: background 0.18s ease, color 0.18s ease, box-shadow 0.18s ease !important;
}
html[data-gk-theme][data-gk-scheme="light"][data-gk-chrome-controls="micro-crystal"] body :is([data-testid="automations-button"], [data-testid="settings-button"], [data-gk-sb-nav-btn="1"]) svg {
  background: linear-gradient(145deg, color-mix(in srgb, var(--gk-role-primary, #6366F1) 14%, #FFFFFF) 0%, color-mix(in srgb, var(--gk-role-accent2, #38BDF8) 12%, #FFFFFF) 100%) !important;
  color: color-mix(in srgb, var(--gk-role-primary, #4F46E5) 86%, #0F172A 14%) !important;
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--gk-role-primary, #6366F1) 20%, transparent), 0 1px 2px rgba(15, 23, 42, 0.05) !important;
}
html[data-gk-theme][data-gk-scheme="dark"][data-gk-chrome-controls="micro-crystal"] body :is([data-testid="automations-button"], [data-testid="settings-button"], [data-gk-sb-nav-btn="1"]) svg {
  background: linear-gradient(145deg, color-mix(in srgb, var(--gk-role-primary, #8B5CF6) 24%, rgba(255, 255, 255, 0.06)) 0%, color-mix(in srgb, var(--gk-role-accent2, #38BDF8) 16%, rgba(255, 255, 255, 0.03)) 100%) !important;
  color: color-mix(in srgb, var(--gk-role-primary, #A78BFA) 68%, #FFFFFF 32%) !important;
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--gk-role-primary, #A78BFA) 30%, rgba(255, 255, 255, 0.08)) !important;
}
html[data-gk-theme][data-gk-scheme="light"][data-gk-chrome-controls="micro-crystal"] body :is([data-testid="automations-button"], [data-testid="settings-button"], [data-gk-sb-nav-btn="1"]):hover {
  background: linear-gradient(120deg, rgba(255, 255, 255, 0.92) 0%, color-mix(in srgb, var(--gk-role-primary, #6366F1) 11%, rgba(255, 255, 255, 0.85)) 100%) !important;
  border-color: color-mix(in srgb, var(--gk-role-primary, #6366F1) 22%, transparent) !important;
  color: color-mix(in srgb, var(--gk-role-primary, #4F46E5) 78%, #0F172A 22%) !important;
  box-shadow: inset 0 1px 0 #FFFFFF, 0 4px 12px -7px color-mix(in srgb, var(--gk-role-primary, #6366F1) 36%, transparent) !important;
  transform: translateX(2px);
}
html[data-gk-theme][data-gk-scheme="light"][data-gk-chrome-controls="micro-crystal"] body :is([data-testid="automations-button"], [data-testid="settings-button"], [data-gk-sb-nav-btn="1"]):hover svg {
  background: var(--gk-role-gradient) !important;
  color: #FFFFFF !important;
  box-shadow: 0 2px 8px -3px var(--gk-role-glow) !important;
}
html[data-gk-theme][data-gk-scheme="dark"][data-gk-chrome-controls="micro-crystal"] body :is([data-testid="automations-button"], [data-testid="settings-button"], [data-gk-sb-nav-btn="1"]):hover {
  background: linear-gradient(120deg, color-mix(in srgb, var(--gk-role-primary, #8B5CF6) 18%, rgba(255, 255, 255, 0.05)) 0%, color-mix(in srgb, var(--gk-role-accent2, #38BDF8) 10%, rgba(255, 255, 255, 0.03)) 100%) !important;
  border-color: color-mix(in srgb, var(--gk-role-primary, #A78BFA) 34%, rgba(255, 255, 255, 0.08)) !important;
  color: #FFFFFF !important;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.10), 0 4px 14px -8px var(--gk-role-glow) !important;
  transform: translateX(2px);
}
html[data-gk-theme][data-gk-scheme="dark"][data-gk-chrome-controls="micro-crystal"] body :is([data-testid="automations-button"], [data-testid="settings-button"], [data-gk-sb-nav-btn="1"]):hover svg {
  background: var(--gk-role-gradient) !important;
  color: #FFFFFF !important;
  box-shadow: 0 0 10px -2px var(--gk-role-glow) !important;
}

/* 4) 猫窝项目分栏眉题：细腻 3px 渐变短柱呼应下方工作区光条（绝不使用 position: relative !important 以防破坏虚拟滚动行绝对定位） */
html[data-gk-theme][data-gk-chrome-controls="micro-crystal"] body :is(aside.bg-sidebar [data-testid="section-header"], [data-gk-sb-section="1"]) {
  position: relative;
  padding-top: 5px !important;
  padding-bottom: 5px !important;
  padding-left: 12px !important;
  margin-top: 6px !important;
  margin-bottom: 2px !important;
  border-bottom: none !important;
}
html[data-gk-theme][data-gk-scheme="light"][data-gk-chrome-controls="micro-crystal"] body :is(aside.bg-sidebar [data-testid="section-header"], [data-gk-sb-section="1"]) {
  color: color-mix(in srgb, var(--gk-role-primary, #4F46E5) 48%, #334155 52%) !important;
  font-weight: 700 !important;
  letter-spacing: 0.04em !important;
}
html[data-gk-theme][data-gk-scheme="dark"][data-gk-chrome-controls="micro-crystal"] body :is(aside.bg-sidebar [data-testid="section-header"], [data-gk-sb-section="1"]) {
  color: color-mix(in srgb, var(--gk-role-primary, #A78BFA) 44%, #CBD5E1 56%) !important;
  font-weight: 700 !important;
  letter-spacing: 0.04em !important;
}
html[data-gk-theme][data-gk-chrome-controls="micro-crystal"] body :is(aside.bg-sidebar [data-testid="section-header"], [data-gk-sb-section="1"])::before {
  content: "";
  position: absolute;
  left: 3px;
  top: 50%;
  width: 3px;
  height: 11px;
  border-radius: 999px;
  transform: translateY(-50%);
  background: linear-gradient(180deg, #0EA5E9 0%, var(--gk-role-primary, #6366F1) 52%, #EC4899 100%);
  box-shadow: 0 0 6px color-mix(in srgb, var(--gk-role-primary, #6366F1) 36%, transparent);
  pointer-events: none;
}

/* 5) 右上角 4 枚工具按钮（⋮ / 总览 / ⛶ / 侧栏开关）：清透无硬边框柔和微晶键，悬停/激活流光点亮 */
html[data-gk-theme][data-gk-chrome-controls="micro-crystal"] body :is([data-testid="pane-titlebar-toolbar"] button, [data-testid="pane-titlebar-toolbar"] [role="button"], [data-gk-pane-action-btn="1"]):not([role="tab"]):not([data-gk-pane-tab]) {
  border-radius: 8px !important;
  border: none !important;
  transition: background 0.16s ease, color 0.16s ease, box-shadow 0.16s ease, transform 0.15s var(--gk-ease-spring) !important;
}
html[data-gk-theme][data-gk-scheme="dark"][data-gk-chrome-controls="micro-crystal"] body :is([data-testid="pane-titlebar-toolbar"] button, [data-testid="pane-titlebar-toolbar"] [role="button"], [data-gk-pane-action-btn="1"]):not([role="tab"]):not([data-gk-pane-tab]) {
  background: rgba(255, 255, 255, 0.042) !important;
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.075) !important;
  color: color-mix(in srgb, var(--foreground, #E2E8F0) 84%, var(--gk-role-primary, #38BDF8) 16%) !important;
}
html[data-gk-theme][data-gk-scheme="light"][data-gk-chrome-controls="micro-crystal"] body :is([data-testid="pane-titlebar-toolbar"] button, [data-testid="pane-titlebar-toolbar"] [role="button"], [data-gk-pane-action-btn="1"]):not([role="tab"]):not([data-gk-pane-tab]) {
  background: color-mix(in srgb, var(--gk-role-primary, #6366F1) 6%, rgba(255, 255, 255, 0.72)) !important;
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--gk-role-primary, #6366F1) 13%, rgba(15, 23, 42, 0.05)), inset 0 1px 0 rgba(255, 255, 255, 0.88) !important;
  color: color-mix(in srgb, var(--foreground, #0F172A) 76%, var(--gk-role-primary, #4F46E5) 24%) !important;
}
html[data-gk-theme][data-gk-scheme="dark"][data-gk-chrome-controls="micro-crystal"] body :is([data-testid="pane-titlebar-toolbar"] button, [data-testid="pane-titlebar-toolbar"] [role="button"], [data-gk-pane-action-btn="1"]):not([role="tab"]):not([data-gk-pane-tab]):is(:hover, :focus-visible, [aria-expanded="true"], [data-state="open"]) {
  background: color-mix(in srgb, var(--gk-role-primary, #38BDF8) 24%, rgba(255, 255, 255, 0.08)) !important;
  color: #FFFFFF !important;
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--gk-role-primary, #38BDF8) 44%, rgba(255, 255, 255, 0.14)), 0 0 12px -4px var(--gk-role-glow, rgba(56, 189, 248, 0.48)) !important;
  transform: translateY(-0.5px);
}
html[data-gk-theme][data-gk-scheme="light"][data-gk-chrome-controls="micro-crystal"] body :is([data-testid="pane-titlebar-toolbar"] button, [data-testid="pane-titlebar-toolbar"] [role="button"], [data-gk-pane-action-btn="1"]):not([role="tab"]):not([data-gk-pane-tab]):is(:hover, :focus-visible, [aria-expanded="true"], [data-state="open"]) {
  background: linear-gradient(145deg, #FFFFFF 0%, color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 14%, #FFFFFF) 100%) !important;
  color: var(--gk-role-primary, #4F46E5) !important;
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 34%, transparent), 0 4px 10px -5px color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 42%, transparent) !important;
  transform: translateY(-0.5px);
}
        \`);
      }

      /* 哈基米立绘单控件包变体与 native 轻入口样式 */
      if (homeStageRenderer === 'compact-roster') {
        cssChunks.push(\`
html[data-gk-theme][data-gk-home-stage="compact-roster"] #\${HOME_STAGE_ID} {
  padding: 7px 14px 8px !important;
  gap: 4px !important;
  border-radius: 14px !important;
}
html[data-gk-theme][data-gk-home-stage="compact-roster"] #\${HOME_STAGE_ID} .gk-home-cast {
  gap: 8px !important;
}
html[data-gk-theme][data-gk-home-stage="compact-roster"] #\${HOME_STAGE_ID} .gk-home-actor {
  flex-direction: row !important;
  gap: 5px !important;
  padding: 2px 8px 2px 4px !important;
  border-radius: 999px !important;
  background: color-mix(in srgb, var(--gk-role-primary, #8b5cf6) 8%, transparent) !important;
}
html[data-gk-theme][data-gk-home-stage="compact-roster"] #\${HOME_STAGE_ID} .gk-home-actor img {
  width: calc(30px * var(--gk-host-font-scale, 1)) !important;
  height: calc(30px * var(--gk-host-font-scale, 1)) !important;
}
html[data-gk-theme][data-gk-home-stage="compact-roster"] #\${HOME_STAGE_ID} .gk-home-actor span {
  background: transparent !important;
  border: none !important;
  padding: 0 !important;
}
html[data-gk-theme][data-gk-home-stage="compact-roster"] #\${HOME_STAGE_ID} .gk-home-brand-foot {
  display: none !important;
}
        \`);
      } else if (homeStageRenderer === 'native') {
        cssChunks.push(\`
html[data-gk-theme][data-gk-home-stage="native"] #\${HOME_STAGE_ID}.is-native-bar {
  margin: 10px auto 0 !important;
  padding: 4px 8px !important;
  width: fit-content !important;
  max-width: 96% !important;
  border-radius: 999px !important;
  flex-direction: row !important;
  gap: 6px !important;
  background: color-mix(in srgb, var(--glass, rgba(15, 23, 42, 0.56)) 76%, transparent) !important;
  border: 1px solid color-mix(in srgb, var(--gk-role-primary, #8b5cf6) 24%, rgba(148, 163, 184, 0.22)) !important;
  box-shadow: 0 6px 18px -12px rgba(15, 23, 42, 0.42) !important;
  backdrop-filter: blur(10px) !important;
}
html[data-gk-theme][data-gk-home-stage="native"] #\${HOME_STAGE_ID}.is-native-bar::before {
  display: none !important;
}
html[data-gk-theme][data-gk-home-stage="native"] #\${HOME_STAGE_ID}.is-native-bar .gk-home-widgets-btn {
  border: 1px solid color-mix(in srgb, var(--gk-role-primary) 28%, transparent);
  background: color-mix(in srgb, var(--gk-role-primary) 11%, var(--card));
  color: var(--gk-role-primary, #8b5cf6);
  border-radius: 999px;
  padding: 2px 9px;
  font-size: calc(10.5px * var(--gk-host-font-scale, 1)) !important;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
  transition: transform 0.16s var(--gk-ease-spring), background-color 0.16s ease;
}
html[data-gk-theme][data-gk-home-stage="native"] #\${HOME_STAGE_ID}.is-native-bar .gk-home-widgets-btn:hover {
  transform: scale(1.04);
  background: color-mix(in srgb, var(--gk-role-primary) 22%, var(--card));
}
        \`);
      }

      if (wmRenderer === 'heroic-live') {
        cssChunks.push(\`
html[data-gk-theme][data-gk-corner-watermark="heroic-live"] #\${WATERMARK_ID},
html[data-gk-theme][data-gk-intensity="optical-neko"][data-gk-corner-watermark="heroic-live"] #\${WATERMARK_ID},
html[data-gk-theme][data-gk-intensity="optical-neko"][data-gk-scheme="light"][data-gk-corner-watermark="heroic-live"] #\${WATERMARK_ID} {
  right: 16px !important;
  bottom: 92px !important;
  width: clamp(164px, 16vw, 218px) !important;
  height: clamp(268px, 28vw, 356px) !important;
  opacity: 0.9 !important;
  align-items: flex-end !important;
  justify-content: center !important;
  padding-bottom: 22px !important;
  z-index: 1 !important;
  contain: layout paint style !important;
  transform: translateZ(0) !important;
}
html[data-gk-theme][data-gk-corner-watermark="heroic-live"] #\${WATERMARK_ID}::before {
  content: "";
  position: absolute;
  inset: 14% 8% 8%;
  pointer-events: none;
  background: radial-gradient(54% 48% at 50% 62%, color-mix(in srgb, var(--gk-role-glow, rgba(139,92,246,0.22)) 24%, transparent), transparent 74%);
}
html[data-gk-theme][data-gk-corner-watermark="heroic-live"] #\${WATERMARK_ID} .gk-wm-crest {
  display: none !important;
}
html[data-gk-theme][data-gk-corner-watermark="heroic-live"] #\${WATERMARK_ID} img.gk-wm-sprite,
html[data-gk-theme][data-gk-intensity="optical-neko"][data-gk-corner-watermark="heroic-live"] #\${WATERMARK_ID} img.gk-wm-sprite,
html[data-gk-theme][data-gk-intensity="optical-neko"][data-gk-scheme="light"][data-gk-corner-watermark="heroic-live"] #\${WATERMARK_ID} img.gk-wm-sprite {
  width: 100% !important;
  height: 100% !important;
  object-fit: contain !important;
  object-position: center bottom !important;
  mask-image: none !important;
  -webkit-mask-image: none !important;
  filter: none !important;
}
html[data-gk-theme][data-gk-corner-watermark="heroic-live"] #\${WATERMARK_ID} .gk-wm-tag,
html[data-gk-theme][data-gk-intensity="optical-neko"][data-gk-corner-watermark="heroic-live"] #\${WATERMARK_ID} .gk-wm-tag,
html[data-gk-theme][data-gk-intensity="optical-neko"][data-gk-scheme="light"][data-gk-corner-watermark="heroic-live"] #\${WATERMARK_ID} .gk-wm-tag {
  bottom: 0 !important;
  opacity: 0.94 !important;
  background: color-mix(in srgb, var(--card, rgba(15, 23, 42, 0.92)) 92%, transparent) !important;
  border: 1px solid color-mix(in srgb, var(--gk-role-primary, #8b5cf6) 44%, transparent) !important;
  box-shadow: 0 4px 12px -4px color-mix(in srgb, var(--gk-role-glow, rgba(139,92,246,0.35)) 52%, transparent) !important;
  backdrop-filter: none !important;
  -webkit-backdrop-filter: none !important;
}
        \`);
      } else if (wmRenderer === 'crest-only') {
        cssChunks.push(\`
html[data-gk-theme][data-gk-corner-watermark="crest-only"] #\${WATERMARK_ID} img.gk-wm-sprite {
  display: none !important;
}
html[data-gk-theme][data-gk-corner-watermark="crest-only"] #\${WATERMARK_ID} .gk-wm-crest {
  opacity: 0.92 !important;
}
        \`);
      }

      if (askStageRenderer === 'compact-bubble') {
        cssChunks.push(\`
html[data-gk-theme][data-gk-ask-stage-pack="compact-bubble"] .gk-ask-split-row > .gk-ask-mascot-col {
  width: 108px !important;
  min-width: 108px !important;
  padding: 4px 4px 2px !important;
}
html[data-gk-theme][data-gk-ask-stage-pack="compact-bubble"] .gk-ask-mascot-col img.gk-ask-ponder-img {
  width: 78px !important;
  height: 78px !important;
}
html[data-gk-theme][data-gk-ask-stage-pack="compact-bubble"] .gk-ask-thought-bubble {
  padding: 3px 8px !important;
  font-size: 11px !important;
  gap: 5px !important;
}
        \`);
      }

      for (const slotKey of allSlotKeys) {
        const pack = activeMap[slotKey];
        const packId = String(pack?.id || slotIds[slotKey] || 'native').trim().toLowerCase() || 'native';
        if (root) {
          setAttrIfChanged(root, 'data-gk-slot-' + slotKey, packId);
        }
        if (!pack || packId === 'native') continue;

        if (pack.tokens && typeof pack.tokens === 'object') {
          const tokenDecls = Object.entries(pack.tokens)
            .filter(([k, v]) => /^--[a-zA-Z0-9-]{1,48}$/.test(k) && typeof v === 'string' && !/[;{}]/.test(v))
            .map(([k, v]) => \`\${k}: \${v.replace(/\\s*!important\\s*$/i, '')} !important;\`)
            .join(' ');
          if (tokenDecls) {
            cssChunks.push(\`html[data-gk-theme][data-gk-slot-\${slotKey}="\${packId}"] { \${tokenDecls} }\`);
          }
        }
        if (typeof pack.customCss === 'string' && pack.customCss.trim()) {
          cssChunks.push(pack.customCss.trim());
        }
        if (scheme === 'dark' && typeof pack.darkCss === 'string' && pack.darkCss.trim()) {
          cssChunks.push(pack.darkCss.trim());
        }
        if (scheme === 'light' && typeof pack.lightCss === 'string' && pack.lightCss.trim()) {
          cssChunks.push(pack.lightCss.trim());
        }
      }

      const fullCss = cssChunks.filter(Boolean).join('\\n');
      if (!fullCss) {
        if (existingStyle) existingStyle.remove();
        return;
      }
      let st = existingStyle;
      if (!st) {
        st = document.createElement('style');
        st.id = WIDGET_PACKS_STYLE_ID;
        document.head.appendChild(st);
      } else if (!st.parentNode) {
        document.head.appendChild(st);
      }
      if (st.textContent !== fullCss) {
        st.textContent = fullCss;
      }
    }
`;
}
