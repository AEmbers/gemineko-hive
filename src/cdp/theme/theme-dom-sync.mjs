/**
 * @file 宿主主题运行时 DOM 标记与两阶段防回流同步器片段
 * 负责 DOM 主题属性应用、晶面 Canvas 生命周期、两阶段（Phase 1 读 / Phase 2 写）宿主标记同步与首页星徽挂载。
 */

export function getThemeDomSyncSnippet() {
  return `    function applyThemeDom(activity, options = {}) {
      const activityOnly = Boolean(options?.activityOnly);
      const root = document.documentElement;
      if (!root) return;
      if (!cfg.enabled) {
        restoreBodyThemeClass();
        for (const attr of ['data-gk-theme','data-gk-scheme','data-gk-role','data-gk-intensity','data-gk-spinner','data-gk-nav','data-gk-model-style','data-gk-model-selector','data-gk-thinking-card','data-gk-home-emblem','data-gk-chrome-controls','data-gk-composer-dock','data-gk-inline-cat','data-gk-home-stage','data-gk-corner-watermark','data-gk-ask-stage-pack','data-gk-startup-stage','data-gk-voice-pack','data-gk-slot-model-selector','data-gk-slot-reasoning-control','data-gk-slot-turn-navigator','data-gk-slot-thinking-card','data-gk-slot-home-emblem','data-gk-slot-chrome-controls','data-gk-slot-composer-dock','data-gk-slot-inline-cat','data-gk-slot-home-stage','data-gk-slot-corner-watermark','data-gk-slot-ask-stage','data-gk-slot-startup-stage','data-gk-slot-voice-pack','data-gk-radius','data-gk-motion','data-gk-focus','data-gk-privacy-workspaces','data-gk-active','data-gk-smooth','data-gk-accent-on','data-gk-wallpaper','data-gk-pack','data-gk-font-scaled','data-gk-light-lab','data-gk-has-browser-hole','data-gk-overview-open']) {
          root.removeAttribute(attr);
        }
        root.style.removeProperty('--gk-host-font-scale');
        root.style.removeProperty('--gk-dock-cat-size');
        root.style.removeProperty('--gk-dock-badge-scale');
        teardownLightCrystalCanvas();
        for (const id of [THEME_STYLE_ID, 'gemineko-cold-theme-preview', COMMUNITY_PACK_STYLE_ID, WIDGET_PACKS_STYLE_ID, AURORA_HOST_ID, HOME_STAGE_ID, HOME_EMBLEM_ID, WATERMARK_ID, SIDECAR_GUIDE_ID, HOME_WORKSHOP_ID, FIRST_RUN_HINT_ID, LIGHT_GACHA_ID, LIGHT_CRYSTAL_CANVAS_ID, PRIVACY_WS_BTN_ID, PRIVACY_WS_SHOWCASE_ID]) {
          const n = document.getElementById(id);
          if (n) n.remove();
        }
        document.querySelectorAll('[data-gk-fg]').forEach((el) => el.removeAttribute('data-gk-fg'));
        clearHostMarkerClasses();
      clearUnifiedHiveMenuEntries();
        syncWallpaperLayer();
        syncNightLamp();
        return;
      }

      ensureThemeStyleTag();
      document.getElementById('gemineko-cold-theme-preview')?.remove();
      reportHostScheme(getHostScheme());
      const presetId = resolveEffectivePresetId();
      const presetObj = THEME_PRESETS[presetId] || THEME_PRESETS['nebula-day'];
      const roleId = resolveActiveRoleId(activity);
      const pal = ROLE_PALETTES[roleId] || ROLE_PALETTES.neon;
      const rawInt = cfg.themeIntensity || 'optical-neko';
      const intensity = rawInt === 'balanced' ? 'optical-neko' : rawInt;
      const spinnerStyle = cfg.spinnerStyle || 'role-motif';
      const navigatorStyle = cfg.navigatorStyle || 'prism-capsule';
      const localMrStyle = (() => {
        try { return localStorage.getItem('gemineko_model_reasoning_style_v2') || ''; } catch { return ''; }
      })();
      const validMrSet = new Set(['constellation', 'astrolabe-arc', 'gravity-core', 'crystal-array', 'native']);
      const rawMrStyle = validMrSet.has(cfg.modelReasoningStyle)
        ? cfg.modelReasoningStyle
        : (validMrSet.has(localMrStyle) ? localMrStyle : (cfg.modelReasoningStyle || 'constellation'));
      const legacyMrMap = {
        'neko-astral': 'constellation',
        'crystal-glass': 'gravity-core',
        'tactical-card': 'crystal-array',
        'horology-vernier': 'crystal-array',
      };
      const modelReasoningStyle = legacyMrMap[rawMrStyle] || rawMrStyle;

      setAttrIfChanged(root, 'data-gk-theme', presetId);
      setAttrIfChanged(root, 'data-gk-scheme', presetObj.scheme);
      setAttrIfChanged(root, 'data-gk-role', roleId);
      setAttrIfChanged(root, 'data-gk-intensity', intensity);
      setAttrIfChanged(root, 'data-gk-spinner', spinnerStyle);
      setAttrIfChanged(root, 'data-gk-nav', navigatorStyle);
      setAttrIfChanged(root, 'data-gk-model-style', modelReasoningStyle);
      setAttrIfChanged(root, 'data-gk-radius', cfg.cornerRadius || 'soft');
      setAttrIfChanged(root, 'data-gk-motion', cfg.motionLevel || 'standard');
      setAttrIfChanged(root, 'data-gk-focus', cfg.focusMode ? '1' : '0');
      setAttrIfChanged(root, 'data-gk-privacy-workspaces', cfg.privacyHideWorkspaces ? '1' : '0');
      setAttrIfChanged(root, 'data-gk-active', activity?.active ? '1' : '0');
      setAttrIfChanged(root, 'data-gk-smooth', cfg.workbench?.smoothScroll !== false && getMotionEnabled() ? '1' : '0');
      setAttrIfChanged(root, 'data-gk-accent-on', cfg.accentMode === 'off' ? '0' : '1');
      setAttrIfChanged(root, 'data-gk-wallpaper', cfg.wallpaper?.mode && cfg.wallpaper.mode !== 'off' ? 'on' : 'off');

      const amp = Math.max(0.2, Math.min(1.25, (Number(cfg.ambientIntensity) || 85) / 100));
      setCssVarIfChanged(root, '--gk-role-primary', pal.primary);
      setCssVarIfChanged(root, '--gk-role-accent2', pal.accent2);
      setCssVarIfChanged(root, '--gk-role-accent3', pal.accent3);
      setCssVarIfChanged(root, '--gk-role-glow', pal.glow);
      setCssVarIfChanged(root, '--gk-role-gradient', pal.gradient);
      setCssVarIfChanged(root, '--gk-role-spark', pal.sparkColor || pal.primary);
      setCssVarIfChanged(root, '--gk-role-tint', presetObj.scheme === 'dark' ? (pal.tintDark || 'rgba(99,102,241,0.16)') : (pal.tintLight || 'rgba(99,102,241,0.09)'));
      setCssVarIfChanged(root, '--gk-catnest-pattern', resolvePatternUrl(roleId, presetObj.scheme, intensity));
      setCssVarIfChanged(root, '--gk-spinner-role-svg', ROLE_SPINNERS[roleId] || ROLE_SPINNERS.neon);
      setCssVarIfChanged(root, '--gk-spinner-paw-svg', PAW_SPINNERS[roleId] || PAW_SPINNERS.neon);
      setCssVarIfChanged(root, '--gk-aurora-1', pal.aurora1);
      setCssVarIfChanged(root, '--gk-aurora-2', pal.aurora2);
      setCssVarIfChanged(root, '--gk-aurora-3', pal.aurora3);
      setCssVarIfChanged(root, '--gk-ambient-alpha', String(amp.toFixed(2)));
      setCssVarIfChanged(root, '--gk-watermark-opacity', String(cfg.watermark?.opacity ?? 0.14));
      const hostScale = Math.max(85, Math.min(135, Math.round(Number(cfg.typography?.hostFontScale) || 100)));
      if (hostScale !== 100) {
        setAttrIfChanged(root, 'data-gk-font-scaled', '1');
        setCssVarIfChanged(root, '--gk-host-font-scale', (hostScale / 100).toFixed(3));
      } else {
        if (typeof root.getAttribute !== 'function' || root.getAttribute('data-gk-font-scaled') !== null) {
          root.removeAttribute?.('data-gk-font-scaled');
        }
        if (typeof root.style?.getPropertyValue !== 'function' || root.style.getPropertyValue('--gk-host-font-scale')) {
          root.style?.removeProperty?.('--gk-host-font-scale');
        }
      }
      const dockCfg = getDockConfig();
      setCssVarIfChanged(root, '--gk-dock-cat-size', \`\${dockCfg.catSize}px\`);
      setCssVarIfChanged(root, '--gk-dock-badge-scale', (dockCfg.badgeScale / 100).toFixed(3));

      lastAppliedRole = roleId;
      lastAppliedActive = Boolean(activity?.active);

      syncBodyThemeClass(presetObj.scheme);
      if (!activityOnly) {
        syncBrowserHoleFlag(root);
        syncCommunityPackLayer(root);
        syncWidgetPacksLayer(root, presetObj.scheme);
        syncHostMarkerClasses();
        syncConvAurora();
        syncForegroundStacking();
      }
      syncCornerWatermark(activity, roleId);
      if (!activityOnly) {
        syncHomeBrandEmblem();
        syncHomeStage();
      }
      syncAskQuestionStage(roleId);
      if (!activityOnly) {
        syncWallpaperLayer();
        syncNightLamp();
        document.getElementById('gemineko-paw-outline-fab')?.remove();
        document.getElementById('gemineko-paw-outline-pop')?.remove();
        syncUnifiedHiveMenuEntry();
        syncLightCrystalStyle(root, presetObj.scheme);
      }
      syncComposerBreath(activity);
    }

    /** 动态生成光滑凸面玻璃位移法线贴图并注入 SVG feDisplacementMap（中央 68% 零畸变保字锐利，四周 16% 倒角真实液态物理折射） */
    function ensureLiquidRefractionSvg() {
      if (typeof document === 'undefined' || !document.body) return;
      if (document.getElementById(LIGHT_LENS_SVG_ID)) return;
      let dataUrl = '';
      try {
        const N = 128;
        const off = document.createElement('canvas');
        off.width = N;
        off.height = N;
        const ctx2 = off.getContext ? off.getContext('2d') : null;
        if (ctx2 && typeof ctx2.createImageData === 'function') {
          const img = ctx2.createImageData(N, N);
          const d = img.data;
          const rim = 0.16;
          for (let y = 0; y < N; y++) {
            const ny = (y + 0.5) / N;
            const tT = Math.max(0, 1 - ny / rim);
            const tB = Math.max(0, 1 - (1 - ny) / rim);
            const gy = (tT * tT * (3 - 2 * tT)) - (tB * tB * (3 - 2 * tB));
            for (let x = 0; x < N; x++) {
              const nx = (x + 0.5) / N;
              const tL = Math.max(0, 1 - nx / rim);
              const tR = Math.max(0, 1 - (1 - nx) / rim);
              const gx = (tL * tL * (3 - 2 * tL)) - (tR * tR * (3 - 2 * tR));
              const idx = (y * N + x) * 4;
              d[idx] = Math.max(0, Math.min(255, Math.round(128 + gx * 112)));
              d[idx + 1] = Math.max(0, Math.min(255, Math.round(128 + gy * 112)));
              d[idx + 2] = 128;
              d[idx + 3] = 255;
            }
          }
          ctx2.putImageData(img, 0, 0);
          dataUrl = off.toDataURL('image/png');
        }
      } catch {}
      if (!dataUrl) return;
      const ns = 'http://www.w3.org/2000/svg';
      const svg = document.createElementNS(ns, 'svg');
      svg.id = LIGHT_LENS_SVG_ID;
      svg.setAttribute('aria-hidden', 'true');
      svg.style.cssText = 'position:fixed;width:0;height:0;pointer-events:none;overflow:hidden;visibility:hidden;';
      svg.innerHTML =
        '<defs>' +
          '<filter id="gk-liquid-lens" x="0%" y="0%" width="100%" height="100%" color-interpolation-filters="sRGB">' +
            '<feImage preserveAspectRatio="none" result="dm" href="' + dataUrl + '"/>' +
            '<feDisplacementMap in="SourceGraphic" in2="dm" scale="16" xChannelSelector="R" yChannelSelector="G"/>' +
          '</filter>' +
          '<filter id="gk-liquid-lens-soft" x="0%" y="0%" width="100%" height="100%" color-interpolation-filters="sRGB">' +
            '<feImage preserveAspectRatio="none" result="dm2" href="' + dataUrl + '"/>' +
            '<feDisplacementMap in="SourceGraphic" in2="dm2" scale="9" xChannelSelector="R" yChannelSelector="G"/>' +
          '</filter>' +
        '</defs>';
      document.body.appendChild(svg);
    }

    /** 浅色光学晶面：销毁当前形态的 Canvas 与 SVG 液态折射滤镜（先 stop() 取消 RAF/监听，再移除节点） */
    function teardownLightCrystalCanvas() {
      const stopFn = lightCrystalStop;
      lightCrystalStop = null;
      lightCrystalActiveId = '';
      if (typeof stopFn === 'function') {
        try { stopFn(); } catch {}
      }
      const cv = document.getElementById(LIGHT_CRYSTAL_CANVAS_ID);
      if (cv) cv.remove();
      const svg = document.getElementById(LIGHT_LENS_SVG_ID);
      if (svg) svg.remove();
    }

    function syncBrowserHoleFlag(rootEl) {
      const root = rootEl || document.documentElement;
      const hasHole = !!document.querySelector('[data-has-browser-hole="true"]');
      lightCrystalHole = hasHole;
      lightCrystalHoleTs = Date.now();
      if (root) {
        const cur = typeof root.getAttribute === 'function' ? root.getAttribute('data-gk-has-browser-hole') : null;
        if (hasHole) {
          if (cur !== '1') root.setAttribute?.('data-gk-has-browser-hole', '1');
        } else if (cur !== null) {
          root.removeAttribute?.('data-gk-has-browser-hole');
        }
      }
      return hasHole;
    }

    function clearHostMarkerClasses() {
      document.querySelectorAll('.gk-overview-host').forEach((el) => el.classList.remove('gk-overview-host'));
      document.querySelectorAll('.gk-row-spinning').forEach((el) => el.classList.remove('gk-row-spinning'));
      document.querySelectorAll('.gk-nav-card-popup').forEach((el) => el.classList.remove('gk-nav-card-popup'));
      for (const attr of [
        'data-gk-side-panel-glass',
        'data-gk-crystal-pass',
        'data-gk-quick-launch',
        'data-gk-sp-search',
        'data-gk-sp-search-input',
        'data-gk-sp-item',
        'data-gk-pane-tab',
        'data-gk-pane-action-btn',
        'data-gk-overview-toggle-active',
        'data-gk-overview-item',
        'data-gk-msg-action-btn',
        'data-gk-msg-timestamp',
        'data-gk-file-pill',
        'data-gk-swarm-chip',
        'data-gk-swarm-slash-row',
        'data-gk-swarm-bee-hidden',
        'data-gk-title-brand',
        'data-gk-sb-top-group',
        'data-gk-sb-top-btn',
        'data-gk-sb-nav-btn',
        'data-gk-sb-section',
        'data-gk-sb-section-btn',
        'data-gk-privacy-ws',
        'data-gk-privacy-ws-scroll',
      ]) {
        document.querySelectorAll('[' + attr + ']').forEach((el) => el.removeAttribute(attr));
      }
      document.querySelectorAll('img.gk-swarm-chip-neko').forEach((img) => img.remove());
      document.querySelectorAll('img[data-gk-swarm-bee-swapped="1"]').forEach((img) => {
        if (img.dataset?.gkOrigSrc) img.src = img.dataset.gkOrigSrc;
        img.removeAttribute('data-gk-swarm-bee-swapped');
        if (img.dataset) delete img.dataset.gkOrigSrc;
      });
      document.documentElement?.removeAttribute?.('data-gk-overview-open');
    }

    function collectConversationMicroControls(convView, maxTailCount = 0) {
      const msgActionBtns = new Set();
      const msgTimestamps = new Set();
      const filePills = new Set();
      if (!convView || typeof convView.querySelectorAll !== 'function') {
        return { msgActionBtns, msgTimestamps, filePills };
      }
      const TIMESTAMP_RE = /^(?:刚刚|刚才喵?|\\d+\\s*(?:秒|分钟|小时|天)前喵?|just now|\\d+\\s*(?:s|m|h|d|sec|min|hr|day)s?\\s*ago)$/i;
      const ACTION_META_RE = /(?:copy|复制|good|bad|thumb|feedback|upvote|downvote|赞|踩|好评|差评)/i;
      const composerEl = document.getElementById('antigravity.agentSidePanelInputBox');
      const resps = convView.querySelectorAll('[data-testid="planner-response-text"], [data-testid="agent-response"]');
      const startIdx = maxTailCount > 0 ? Math.max(0, resps.length - maxTailCount) : 0;
      for (let i = startIdx; i < resps.length; i += 1) {
        const resp = resps[i];
        (resp.querySelectorAll?.('a[href^="file:"], a[data-testid*="file" i], button[data-testid*="file" i]') || []).forEach((fp) => {
          if (!fp.closest?.('.monaco-editor')) filePills.add(fp);
        });
        const footerCands = [];
        if (resp.nextElementSibling && (!composerEl || !resp.nextElementSibling.contains?.(composerEl))) {
          footerCands.push(resp.nextElementSibling);
        }
        const respParentNext = resp.parentElement?.nextElementSibling;
        if (respParentNext && (!composerEl || !respParentNext.contains?.(composerEl))) {
          footerCands.push(respParentNext);
        }
        if (resp.getAttribute?.('data-testid') === 'agent-response') {
          footerCands.push(resp);
        }
        for (const foot of footerCands) {
          const btns = [...(foot.querySelectorAll?.('button') || [])].filter((b) => {
            if (b.classList?.contains('gk-code-fold-btn') || b.closest?.('.monaco-editor, [id="antigravity.agentSidePanelInputBox"]')) return false;
            const meta = (b.getAttribute?.('aria-label') || '') + ' ' + (b.getAttribute?.('title') || '') + ' ' + (b.getAttribute?.('data-testid') || '');
            if (ACTION_META_RE.test(meta)) return true;
            if (foot === resp) return false;
            const r = b.getBoundingClientRect ? b.getBoundingClientRect() : { width: 0, height: 0 };
            const compact = r.width === 0 ? Boolean(b.querySelector?.('svg') && !(b.textContent || '').trim()) : (r.width <= 38 && r.height <= 36 && Boolean(b.querySelector?.('svg')));
            return compact;
          });
          if (btns.length === 0) continue;
          btns.forEach((b) => msgActionBtns.add(b));
          const barScope = btns[0].parentElement?.parentElement || btns[0].parentElement || foot;
          if (barScope && barScope !== convView) {
            (barScope.querySelectorAll?.('span, time, div') || []).forEach((t) => {
              if (t.children && t.children.length > 0) return;
              const txt = String(t.textContent || '').trim();
              if (txt.length >= 2 && txt.length <= 24 && TIMESTAMP_RE.test(txt)) {
                msgTimestamps.add(t);
              }
            });
          }
        }
      }
      return { msgActionBtns, msgTimestamps, filePills };
    }

    function syncHostMarkerClasses(opts = null) {
      // 流式纯正文更新增量路径：仅扫描末尾 3 条回复的微控件，完全跳过侧栏、隐私区、全量用户气泡与全页差量清扫
      if (opts && opts.convOnly === true) {
        const convView = document.querySelector('[data-testid="conversation-view"]');
        if (!convView) return;
        const { msgActionBtns, msgTimestamps, filePills } = collectConversationMicroControls(convView, 3);
        const addAttrOnly = (attr, activeSet, val = '1') => {
          activeSet.forEach((el) => {
            if (el && el.getAttribute?.(attr) !== val) el.setAttribute?.(attr, val);
          });
        };
        addAttrOnly('data-gk-msg-action-btn', msgActionBtns);
        addAttrOnly('data-gk-msg-timestamp', msgTimestamps);
        addAttrOnly('data-gk-file-pill', filePills);
        return;
      }
      // ==================== Phase 1: READ-ONLY（批量读取 DOM 与几何，禁止任何样式/属性/节点写入以消除布局抖动） ====================
      // 1. 猫窝总览宿主与展开状态
      const overviewHosts = new Set();
      const overviewPanels = [...document.querySelectorAll('[data-testid="overview-panel"]')];
      overviewPanels.forEach((panel) => {
        const p = panel.parentElement;
        if (p && p.tagName === 'DIV') {
          overviewHosts.add(p);
        }
      });
      const overviewOpen = overviewPanels.length > 0;

      // 2. 侧栏运行态会话行
      const spinningRows = new Set();
      document.querySelectorAll('[data-testid="status-loading-spinner"]').forEach((sp) => {
        const row = sp.closest?.('[data-testid="conversation-row-sidebar"]');
        if (row) spinningRows.add(row);
      });

      // 3. 轮次导航悬停预览卡片容器
      const navPopups = new Set();
      document.querySelectorAll('[data-testid="conversation-navigator-card"]').forEach((card) => {
        const host = card.closest?.('[data-hover-card-popup]') || (card.parentElement?.classList?.contains('agy-overlay') ? card.parentElement : null);
        if (host) navPopups.add(host);
      });

      // 4. 右侧安全玻璃面板与「+ 新建标签页 / 快捷启动面板」（严格避让 Browser Hole / Sidecar iframe / Monaco / Terminal）
      const sidePanelGlassSet = new Set();
      const quickLaunchPanels = new Set();
      const spSearchWraps = new Set();
      const spSearchInputs = new Set();
      const spItems = new Set();
      const QUICK_LAUNCH_RE = /(?:Review Changes|爪印审阅|审查变更|查看变更|Open File|打开文件|Side Question|支线快问|支线提问|侧边提问|Terminal|喵令终端|终端|Plugins|猫窝插件|插件|Browser|浏览器|Search or enter a URL|搜索工作区或输入网址|搜索或输入网址|搜索或输入 URL)/i;
      document.querySelectorAll('[data-side-panel-body]').forEach((sp) => {
        const unsafe = sp.getAttribute?.('data-has-browser-hole') === 'true'
          || Boolean(sp.querySelector?.('[data-has-browser-hole="true"], webview, iframe[data-testid="sidecar-iframe"]'));
        if (unsafe) return;
        sidePanelGlassSet.add(sp);
        const hasEmbeddedSurface = Boolean(sp.querySelector?.('.monaco-editor, iframe, webview, .xterm'));
        if (hasEmbeddedSurface) return;
        const searchInput = sp.querySelector?.('input[type="text"], input[type="search"], input[type="url"], input:not([type])');
        const hasQuickRows = Boolean(searchInput || sp.querySelector?.('.gk-unified-hive-entry') || QUICK_LAUNCH_RE.test(String(sp.textContent || '')));
        if (!hasQuickRows) return;
        quickLaunchPanels.add(sp);

        if (searchInput) {
          spSearchInputs.add(searchInput);
          let cur = searchInput.parentElement;
          let steps = 0;
          let pickedWrap = null;
          while (cur && cur !== sp && steps < 3) {
            const cls = typeof cur.className === 'string' ? cur.className : '';
            const r = cur.getBoundingClientRect ? cur.getBoundingClientRect() : { width: 0, height: 0 };
            const validH = r.height === 0 || (r.height >= 24 && r.height <= 64);
            const hasSvg = Boolean(cur.querySelector?.('svg'));
            if (validH && (hasSvg || /(?:rounded|border|flex|input|search)/i.test(cls))) {
              pickedWrap = cur;
              if (hasSvg) break;
            }
            cur = cur.parentElement;
            steps += 1;
          }
          if (pickedWrap) spSearchWraps.add(pickedWrap);
        }

        (sp.querySelectorAll?.('button, [role="button"], [role="menuitem"], [role="option"], [data-radix-collection-item], a') || []).forEach((row) => {
          if (row.classList?.contains('gk-unified-hive-entry') || isSelfOverlayEl(row)) return;
          if (row.closest?.('[data-gk-sp-search="1"]') || (spSearchWraps.size > 0 && [...spSearchWraps].some((w) => w.contains?.(row)))) return;
          if (row.children && row.children.length > 8) return;
          const r = row.getBoundingClientRect ? row.getBoundingClientRect() : { width: 0, height: 0 };
          if (r.width > 0 && (r.width < 90 || r.height < 20 || r.height > 72)) return;
          spItems.add(row);
        });
      });

      // 5. 方案 B 顶部「分屏标签栏」与顶栏操作图标 / 总览展开激活态（严格排除左侧边栏与自家浮层）
      const activeOverviewToggles = new Set();
      if (overviewOpen) {
        document.querySelectorAll('[data-testid="pane-titlebar-toolbar"]').forEach((bar) => {
          if (bar.closest?.('aside.bg-sidebar') || isSelfOverlayEl(bar)) return;
          const barBtns = [...(bar.querySelectorAll?.('button, [role="button"]') || [])];
          const semanticHits = barBtns.filter((btn) => {
            if (btn.getAttribute?.('aria-haspopup') === 'menu') return false;
            const meta = [
              btn.getAttribute?.('data-testid') || '',
              btn.getAttribute?.('aria-label') || '',
              btn.getAttribute?.('title') || '',
            ].join(' ');
            return /(?:overview|总览)/i.test(meta) || btn.getAttribute?.('aria-pressed') === 'true' || btn.getAttribute?.('data-state') === 'open';
          });
          if (semanticHits.length > 0) {
            semanticHits.forEach((b) => activeOverviewToggles.add(b));
            return;
          }
          const menuBtn = bar.querySelector?.('button[aria-haspopup="menu"]');
          if (menuBtn && menuBtn.nextElementSibling && menuBtn.nextElementSibling.matches?.('button, [role="button"]')) {
            activeOverviewToggles.add(menuBtn.nextElementSibling);
            return;
          }
          const iconBtns = barBtns.filter((b) => {
            if (b.getAttribute?.('aria-haspopup') === 'menu' || b.getAttribute?.('role') === 'tab') return false;
            const r = b.getBoundingClientRect ? b.getBoundingClientRect() : { width: 0, height: 0 };
            return r.width === 0 || (r.width >= 18 && r.width <= 44 && r.height >= 18 && r.height <= 40);
          });
          if (iconBtns.length > 0) activeOverviewToggles.add(iconBtns[iconBtns.length - 1]);
        });
      }

      const paneTabStates = new Map();
      const paneActionBtns = new Set();
      document.querySelectorAll('[role="tablist"]').forEach((tl) => {
        if (tl.closest?.('aside.bg-sidebar, [data-testid="conversation-view"], [data-testid="title-menu-bar"]') || isSelfOverlayEl(tl)) return;
        const scanScope = (tl.parentElement && (!tl.parentElement.getBoundingClientRect || tl.parentElement.getBoundingClientRect().height <= 64))
          ? tl.parentElement
          : tl;
        (scanScope.querySelectorAll?.('[role="tab"], button, [role="button"]') || []).forEach((btn) => {
          if (isSelfOverlayEl(btn)) return;
          if (btn.getAttribute?.('role') === 'tab' || isNativeTabSelected(btn)) {
            paneTabStates.set(btn, isNativeTabSelected(btn) ? 'active' : 'idle');
          } else {
            const r = btn.getBoundingClientRect ? btn.getBoundingClientRect() : { width: 0, height: 0 };
            if (r.width === 0 || (r.width >= 16 && r.width <= 44 && r.height >= 16 && r.height <= 40)) {
              paneActionBtns.add(btn);
            }
          }
        });
      });
      document.querySelectorAll('[data-side-panel-body]').forEach((sp) => {
        const paneHeader = sp.previousElementSibling;
        if (!paneHeader || paneHeader.closest?.('aside.bg-sidebar') || isSelfOverlayEl(paneHeader)) return;
        const hr = paneHeader.getBoundingClientRect ? paneHeader.getBoundingClientRect() : { height: 0 };
        if (hr.height > 64) return;
        (paneHeader.querySelectorAll?.('button, [role="tab"], [role="button"]') || []).forEach((btn) => {
          if (isSelfOverlayEl(btn)) return;
          const isTab = btn.getAttribute?.('role') === 'tab'
            || Boolean(btn.hasAttribute?.('aria-selected'))
            || btn.getAttribute?.('data-state') === 'active'
            || btn.getAttribute?.('data-active') === 'true'
            || Boolean(String(btn.textContent || '').trim().length >= 2 && !btn.matches?.('[aria-label*="Close" i], [aria-label*="关闭"]'));
          if (isTab && !paneTabStates.has(btn)) {
            paneTabStates.set(btn, isNativeTabSelected(btn) ? 'active' : 'idle');
          } else if (!isTab) {
            paneActionBtns.add(btn);
          }
        });
      });

      // 5.5 外框微控件包（chrome-controls）按需精准标记（默认 native 时跳过扫描并清空标记，零开销）
      const titleBrandItems = new Set();
      const sbTopGroups = new Set();
      const sbTopBtns = new Set();
      const sbNavBtns = new Set();
      const sbSections = new Set();
      const sbSectionBtns = new Set();
      const chromeAttr = String(document.documentElement?.getAttribute?.('data-gk-chrome-controls') || '').trim().toLowerCase();
      const activeChromePackId = String(cfg?.activeWidgetPacks?.['chrome-controls']?.id || cfg?.widgetSlots?.['chrome-controls'] || 'native').trim().toLowerCase();
      const chromeControlsOn = (chromeAttr && chromeAttr !== 'native') || activeChromePackId !== 'native';
      if (chromeControlsOn) {
        const firstTitleItem = document.querySelector('[data-testid="title-menu-bar"] [data-testid="title-menu-bar-item"]');
        if (firstTitleItem) titleBrandItems.add(firstTitleItem);
      }
      const sidebarAnchor = chromeControlsOn
        ? document.querySelector('[data-testid="new-conversation-button"], [data-testid="automations-button"], [data-testid="app-icon-new-conversation-button"]')
        : null;
      const sidebarRoot = chromeControlsOn
        ? (
          sidebarAnchor?.closest?.('aside, nav, .bg-sidebar')
          || document.querySelector('aside.bg-sidebar')
          || document.querySelector('div.h-full.bg-sidebar')
          || document.querySelector('aside')
        )
        : null;
      if (chromeControlsOn && sidebarRoot && typeof sidebarRoot.querySelectorAll === 'function') {
        const appLogoBtn = sidebarRoot.querySelector('[data-testid="app-icon-new-conversation-button"]')
          || document.querySelector('[data-testid="app-icon-new-conversation-button"]');
        if (appLogoBtn) {
          let row = appLogoBtn.parentElement;
          for (let depth = 0; depth < 5 && row && row !== document.body; depth++) {
            const r = row.getBoundingClientRect ? row.getBoundingClientRect() : { width: 0, height: 0 };
            const btns = [...(row.querySelectorAll?.('button, [role="button"]') || [])].filter((b) => {
              if (b === appLogoBtn || isSelfOverlayEl(b)) return false;
              const br = b.getBoundingClientRect ? b.getBoundingClientRect() : { width: 0, height: 0 };
              return br.width === 0 || (br.width <= 46 && br.height <= 46);
            });
            if (btns.length >= 2 && (r.height === 0 || r.height <= 64) && (r.width === 0 || r.width <= 440)) {
              btns.forEach((b) => sbTopBtns.add(b));
              const commonParent = btns[0]?.parentElement;
              if (commonParent && !commonParent.contains(appLogoBtn) && btns.every((b) => commonParent.contains(b))) {
                const gr = commonParent.getBoundingClientRect ? commonParent.getBoundingClientRect() : { height: 0 };
                if (gr.height === 0 || gr.height <= 44) sbTopGroups.add(commonParent);
              }
              break;
            }
            row = row.parentElement;
          }
        }

        const SB_NAV_RE = /(?:Automations|自动托管喵|自动任务|自动化|Customizations|猫窝装扮|定制|自定义设置|自定义|偏好设置|Settings|猫窝设置|设置)/i;
        const autoBtn = sidebarRoot.querySelector('[data-testid="automations-button"]');
        const setBtn = sidebarRoot.querySelector('[data-testid="settings-button"]');
        const sidebarHiveBtn = sidebarRoot.querySelector('[data-gk-sidebar-hive-entry="1"]');
        if (autoBtn) sbNavBtns.add(autoBtn);
        if (setBtn) sbNavBtns.add(setBtn);
        if (sidebarHiveBtn) sbNavBtns.add(sidebarHiveBtn);
        const tryAddNavCand = (el) => {
          if (!el || isSelfOverlayEl(el)) return;
          if (el.matches?.('[data-testid="new-conversation-button"], [data-testid="app-icon-new-conversation-button"], [data-testid="project-header"], [data-testid="conversation-row-sidebar"], .agy-sidebar-row')) return;
          if (el.querySelector?.('[data-testid="project-header"], [data-testid="conversation-row-sidebar"]')) return;
          const r = el.getBoundingClientRect ? el.getBoundingClientRect() : { height: 0 };
          if (r.height > 0 && (r.height < 22 || r.height > 48)) return;
          sbNavBtns.add(el);
        };
        if (autoBtn) {
          const sib = autoBtn.nextElementSibling;
          if (sib) {
            const target = sib.matches?.('button, a, [role="button"]') ? sib : (sib.querySelector?.('button, a, [role="button"]') || sib);
            if (target && !target.querySelector?.('[data-testid="project-header"], [data-testid="section-header"]')) {
              const stxt = String(target.textContent || '').trim();
              if (stxt.length >= 2 && stxt.length <= 28 && !/^(?:Projects|猫窝项目|项目|Workspaces|工作区)$/i.test(stxt)) {
                tryAddNavCand(target);
              }
            }
          }
          const parentSib = autoBtn.parentElement?.nextElementSibling;
          if (parentSib && sbNavBtns.size < 3) {
            const target = parentSib.matches?.('button, a, [role="button"]') ? parentSib : parentSib.querySelector?.('button, a, [role="button"]');
            if (target && SB_NAV_RE.test(String(target.textContent || '').trim())) {
              tryAddNavCand(target);
            }
          }
        }
        sidebarRoot.querySelectorAll('button, a, [role="button"], [tabindex="0"]').forEach((el) => {
          if (isSelfOverlayEl(el)) return;
          const tid = el.getAttribute?.('data-testid') || '';
          const txt = String(el.textContent || '').trim();
          if (tid === 'automations-button' || tid === 'settings-button' || /customization/i.test(tid) || (txt.length <= 24 && SB_NAV_RE.test(txt))) {
            tryAddNavCand(el);
          }
        });

        const isVirtualRowEl = (node) => {
          if (!node) return false;
          if (node.hasAttribute?.('data-index')) return true;
          const st = String(node.getAttribute?.('style') || '');
          return /position\\s*:\\s*absolute|translateY\\s*\\(/i.test(st);
        };
        const firstProjectHdr = sidebarRoot.querySelector('[data-testid="project-header"]');
        const secHeaders = new Set();
        sidebarRoot.querySelectorAll('[data-testid="section-header"]').forEach((el) => {
          if (!isVirtualRowEl(el) && !el.querySelector?.('[data-testid="project-header"], [data-testid="conversation-row-sidebar"]')) {
            secHeaders.add(el);
          }
        });
        const SEC_TXT_RE = /^(?:Projects|猫窝项目|项目列表|项目)$/i;
        sidebarRoot.querySelectorAll('div, span, h2, h3, p, label').forEach((el) => {
          if (isSelfOverlayEl(el) || el.closest?.('[data-testid="project-header"], [data-testid="conversation-row-sidebar"], button, a')) return;
          if (el.children && el.children.length > 1) return;
          if (firstProjectHdr && (firstProjectHdr.compareDocumentPosition(el) & 4)) return;
          const txt = String(el.textContent || '').trim();
          if (!SEC_TXT_RE.test(txt)) return;
          let hostRow = el;
          let cur = el.parentElement;
          for (let d = 0; d < 3 && cur && cur !== sidebarRoot; d++) {
            if (isVirtualRowEl(cur) || cur.querySelector?.('[data-testid="project-header"], [data-testid="conversation-row-sidebar"]')) break;
            const cr = cur.getBoundingClientRect ? cur.getBoundingClientRect() : { height: 0 };
            if (cr.height > 0 && cr.height > 46) break;
            if (cur.querySelector?.('button, [role="button"]')) {
              hostRow = cur;
              break;
            }
            cur = cur.parentElement;
          }
          if (!isVirtualRowEl(hostRow)) secHeaders.add(hostRow);
        });
        secHeaders.forEach((sec) => {
          if (isSelfOverlayEl(sec)) return;
          sbSections.add(sec);
          const btnScope = sec.querySelector?.('button, [role="button"]')
            ? sec
            : ((sec.parentElement && (!sec.parentElement.getBoundingClientRect || sec.parentElement.getBoundingClientRect().height <= 48)) ? sec.parentElement : sec);
          (btnScope.querySelectorAll?.('button, [role="button"]') || []).forEach((b) => {
            if (isSelfOverlayEl(b)) return;
            const br = b.getBoundingClientRect ? b.getBoundingClientRect() : { width: 0, height: 0 };
            if (br.width === 0 || (br.width <= 40 && br.height <= 40)) sbSectionBtns.add(b);
          });
        });
      }

      // 5.6 脱敏录屏模式：独立扫描侧边栏工作区、项目与会话列表（不依赖 chrome-controls 开关，零误伤顶部/底部常驻栏）
      const privacyWsEls = new Set();
      const privacyWsScrolls = new Set();
      const privacySbAnchor = document.querySelector('[data-testid="new-conversation-button"], [data-testid="automations-button"], [data-testid="settings-button"]');
      const privacySidebarRoot = sidebarRoot
        || privacySbAnchor?.closest?.('aside, nav, .bg-sidebar')
        || document.querySelector('aside.bg-sidebar')
        || document.querySelector('div.h-full.bg-sidebar')
        || document.querySelector('aside');
      if (privacySidebarRoot && typeof privacySidebarRoot.querySelectorAll === 'function') {
        const KEEP_SB_SEL = '[data-testid="new-conversation-button"], [data-testid="automations-button"], [data-testid="settings-button"], [data-testid="app-icon-new-conversation-button"], #' + PRIVACY_WS_BTN_ID + ', #' + PRIVACY_WS_SHOWCASE_ID;
        const SB_KEEP_TXT_RE = /^(?:New Conversation|开启新喵聊|新建对话|新对话|Automations|自动托管喵|自动任务|自动化|Customizations|猫窝装扮|定制|自定义设置|自定义|偏好设置|Settings|猫窝设置|设置|Plugins|猫窝插件|插件|Inbox|收件箱)$/i;
        const keepNavEls = new Set();
        privacySidebarRoot.querySelectorAll('button, a, [role="button"]').forEach((el) => {
          if (el.matches?.(KEEP_SB_SEL)) {
            keepNavEls.add(el);
            return;
          }
          const txt = String(el.textContent || '').trim();
          if (txt && txt.length <= 24 && SB_KEEP_TXT_RE.test(txt)) {
            keepNavEls.add(el);
          }
        });
        const isSafePrivacyNode = (el) => {
          if (!el || el === privacySidebarRoot || isSelfOverlayEl(el)) return false;
          if (el.matches?.(KEEP_SB_SEL) || el.querySelector?.(KEEP_SB_SEL)) return false;
          for (const keepEl of keepNavEls) {
            if (el === keepEl || el.contains?.(keepEl)) return false;
          }
          return true;
        };

        // (a) 所有 [data-testid="section-header"]（猫窝项目 / Projects / 工作区 / 对话列表）
        privacySidebarRoot.querySelectorAll('[data-testid="section-header"]').forEach((sec) => {
          if (!isSafePrivacyNode(sec)) return;
          privacyWsEls.add(sec);
          let highestSafe = sec;
          let cur = sec.parentElement;
          while (cur && cur !== privacySidebarRoot && isSafePrivacyNode(cur)) {
            highestSafe = cur;
            cur = cur.parentElement;
          }
          if (highestSafe) privacyWsEls.add(highestSafe);
        });

        // (b) 所有工作区项目头、会话行及虚拟滚动行所属的整块滚动列表容器（保持 flex 占位，底部「猫窝设置」不跑位）
        privacySidebarRoot.querySelectorAll('[data-testid="project-header"], [data-testid="conversation-row-sidebar"], .agy-sidebar-row, [data-index]').forEach((seed) => {
          if (isSafePrivacyNode(seed)) privacyWsEls.add(seed);
          let highestSafe = null;
          let cur = seed.parentElement;
          while (cur && cur !== privacySidebarRoot) {
            if (!isSafePrivacyNode(cur)) break;
            highestSafe = cur;
            cur = cur.parentElement;
          }
          if (highestSafe) {
            privacyWsScrolls.add(highestSafe);
            privacyWsEls.add(highestSafe);
          }
        });

        // (c) 兜底：匹配 Projects / Workspaces / Conversations / 猫窝项目 / 工作区 / 对话列表 / See all 等文本节点所在安全容器
        const PRIVACY_LABEL_RE = /^(?:Projects|Workspaces|Conversations|Add Project|See all|More|No conversations|猫窝项目|项目列表|项目|工作区|对话列表|对话|添加项目|新建项目|新添猫窝项目|查看全部|更多|暂无对话|还没有对话)$/i;
        privacySidebarRoot.querySelectorAll('div, section, ul, ol, button, span, h2, h3, p').forEach((el) => {
          if (!isSafePrivacyNode(el)) return;
          if (el.children && el.children.length > 3) return;
          const txt = String(el.textContent || '').trim();
          if (!txt || txt.length > 36 || !PRIVACY_LABEL_RE.test(txt)) return;
          privacyWsEls.add(el);
          let highestSafe = el;
          let cur = el.parentElement;
          while (cur && cur !== privacySidebarRoot && isSafePrivacyNode(cur)) {
            highestSafe = cur;
            cur = cur.parentElement;
          }
          if (highestSafe) privacyWsEls.add(highestSafe);
        });
      }

      // 6. 方案 B 猫窝总览行项统一标记
      const overviewItems = new Set();
      overviewPanels.forEach((panel) => {
        const headerEl = panel.firstElementChild;
        (panel.querySelectorAll?.('button, [role="button"], [role="menuitem"], a') || []).forEach((row) => {
          if (row.classList?.contains('gk-unified-hive-entry') || isSelfOverlayEl(row)) return;
          if (headerEl && headerEl.contains?.(row)) return;
          const r = row.getBoundingClientRect ? row.getBoundingClientRect() : { width: 0, height: 0 };
          if (r.width > 0 && (r.width < 90 || r.height < 20 || r.height > 64)) return;
          overviewItems.add(row);
        });
      });

      // 7. 方案 B 主对话区微控件标记
      const convView = document.querySelector('[data-testid="conversation-view"]');
      const { msgActionBtns, msgTimestamps, filePills } = collectConversationMicroControls(convView, 0);

      // 7.5 采集 /swarm 芯片与斜杠补全菜单行（延后到 Phase 2 统一替换图标与写属性）
      const swarmChips = new Set();
      const swarmSlashRows = new Set();
      document.querySelectorAll('[data-testid="user-message-bubble"], .agy-user-bubble, #antigravity\\\\.agentSidePanelInputBox').forEach((scope) => {
        if (!/swarm/i.test(scope.textContent || '')) return;
        (scope.querySelectorAll?.('span, button, a, code, div') || []).forEach((el) => {
          if (isSelfOverlayEl(el) || el.children.length > 4) return;
          const txt = String(el.textContent || '').trim();
          if (!/^\\/?swarm$/i.test(txt)) return;
          if (!el.querySelector?.('img, svg')) return;
          const r = el.getBoundingClientRect ? el.getBoundingClientRect() : { height: 0 };
          if (r.height > 0 && r.height > 40) return;
          swarmChips.add(el);
        });
      });
      document.querySelectorAll('[role="listbox"], [role="menu"], [role="dialog"], .agy-overlay, [cmdk-list], [data-radix-popper-content-wrapper], [data-floating-ui-portal]').forEach((ov) => {
        if (isSelfOverlayEl(ov) || ov.closest?.('.monaco-editor')) return;
        (ov.querySelectorAll?.('[role="option"], [role="menuitem"], [cmdk-item], button, li, div') || []).forEach((row) => {
          if (isSelfOverlayEl(row) || row.children.length > 6) return;
          const rr = row.getBoundingClientRect ? row.getBoundingClientRect() : { height: 0 };
          if (rr.height > 0 && (rr.height < 20 || rr.height > 56)) return;
          const fullTxt = String(row.textContent || '').trim();
          if (!/^\\/?swarm\\b/i.test(fullTxt) || /^\\/?swarm-/i.test(fullTxt)) return;
          if (!row.querySelector?.('img, svg')) return;
          if (/(?:Run a swarm|Preview\\s*&\\s*Quota|启动基米蜂巢|启动 Swarm 蜂巢|运行\\s*Swarm|启动\\s*Swarm)/i.test(fullTxt) || row.matches?.('[role="option"], [role="menuitem"], [cmdk-item], button')) {
            swarmSlashRows.add(row);
          }
        });
      });

      // 8. 浅色晶面主干透光链采集
      const crystalPassEls = new Set();
      const collectAncestorsToRoot = (startEl) => {
        let cur = startEl;
        while (cur && cur !== document.body && cur !== document.documentElement) {
          if (
            cur.getAttribute?.('data-has-browser-hole') !== 'true'
            && !cur.matches?.('aside.bg-sidebar, [data-testid="title-menu-bar"], [data-testid="pane-titlebar-toolbar"], [role="dialog"], [role="menu"], [data-side-panel-body]')
          ) {
            crystalPassEls.add(cur);
          }
          if (cur.id === 'root') break;
          cur = cur.parentElement;
        }
      };
      document.querySelectorAll('.agy-home, [data-testid="conversation-view"], [data-testid="autoscroll-viewport"], [data-main-content-body], [data-testid="sidebar-split"]').forEach((el) => {
        collectAncestorsToRoot(el);
      });
      document.querySelectorAll('aside.bg-sidebar, div.h-full.bg-sidebar').forEach((sb) => {
        if (sb.parentElement) collectAncestorsToRoot(sb.parentElement);
      });

      // ==================== Phase 2: WRITE-ONLY（集中落盘所有 class / attribute / 图标替换，零交错回流） ====================
      const syncClassSet = (clsName, activeSet) => {
        activeSet.forEach((el) => {
          if (el && !el.classList?.contains(clsName)) el.classList?.add(clsName);
        });
        document.querySelectorAll('.' + clsName).forEach((el) => {
          if (!activeSet.has(el)) el.classList?.remove(clsName);
        });
      };
      const syncAttrSet = (attr, activeSet, val = '1') => {
        activeSet.forEach((el) => {
          if (el && el.getAttribute?.(attr) !== val) el.setAttribute?.(attr, val);
        });
        document.querySelectorAll('[' + attr + ']').forEach((el) => {
          if (!activeSet.has(el)) el.removeAttribute(attr);
        });
      };

      syncClassSet('gk-overview-host', overviewHosts);
      if (document.documentElement) {
        const curOv = document.documentElement.getAttribute?.('data-gk-overview-open');
        if (overviewOpen) {
          if (curOv !== '1') document.documentElement.setAttribute?.('data-gk-overview-open', '1');
        } else if (curOv !== null) {
          document.documentElement.removeAttribute?.('data-gk-overview-open');
        }
      }
      syncClassSet('gk-row-spinning', spinningRows);
      syncClassSet('gk-nav-card-popup', navPopups);
      syncAttrSet('data-gk-side-panel-glass', sidePanelGlassSet);
      syncAttrSet('data-gk-quick-launch', quickLaunchPanels);
      syncAttrSet('data-gk-sp-search', spSearchWraps);
      syncAttrSet('data-gk-sp-search-input', spSearchInputs);
      syncAttrSet('data-gk-sp-item', spItems);
      syncAttrSet('data-gk-overview-toggle-active', activeOverviewToggles);
      paneTabStates.forEach((st, el) => {
        if (el.getAttribute?.('data-gk-pane-tab') !== st) el.setAttribute?.('data-gk-pane-tab', st);
      });
      document.querySelectorAll('[data-gk-pane-tab]').forEach((el) => {
        if (!paneTabStates.has(el)) el.removeAttribute('data-gk-pane-tab');
      });
      syncAttrSet('data-gk-pane-action-btn', paneActionBtns);
      syncAttrSet('data-gk-title-brand', titleBrandItems);
      syncAttrSet('data-gk-sb-top-group', sbTopGroups);
      syncAttrSet('data-gk-sb-top-btn', sbTopBtns);
      syncAttrSet('data-gk-sb-nav-btn', sbNavBtns);
      syncAttrSet('data-gk-sb-section', sbSections);
      syncAttrSet('data-gk-sb-section-btn', sbSectionBtns);
      syncAttrSet('data-gk-privacy-ws', privacyWsEls);
      syncAttrSet('data-gk-privacy-ws-scroll', privacyWsScrolls);
      syncPrivacyWsHoverButton(privacySidebarRoot);
      syncAttrSet('data-gk-overview-item', overviewItems);
      syncAttrSet('data-gk-msg-action-btn', msgActionBtns);
      syncAttrSet('data-gk-msg-timestamp', msgTimestamps);
      syncAttrSet('data-gk-file-pill', filePills);

      const nekoQueenIconUrl = ctx.server ? (String(ctx.server).replace(/\\/+$/, '') + '/gemineko-sprites/neko-queen.png?v=0.9.5') : '';
      const swapBeeIconToNeko = (hostEl) => {
        if (!hostEl || !nekoQueenIconUrl) return;
        const iconEl = hostEl.querySelector?.('img:not(.gk-swarm-chip-neko), svg');
        if (!iconEl) return;
        if (iconEl.tagName === 'IMG') {
          if (iconEl.getAttribute?.('data-gk-swarm-bee-swapped') !== '1') {
            if (iconEl.dataset && !iconEl.dataset.gkOrigSrc) iconEl.dataset.gkOrigSrc = iconEl.getAttribute('src') || iconEl.src || '';
            iconEl.setAttribute('data-gk-swarm-bee-swapped', '1');
            iconEl.src = nekoQueenIconUrl;
          }
        } else {
          if (iconEl.getAttribute?.('data-gk-swarm-bee-hidden') !== '1') {
            iconEl.setAttribute('data-gk-swarm-bee-hidden', '1');
          }
          const nextEl = iconEl.nextElementSibling;
          if (!nextEl || !nextEl.classList?.contains('gk-swarm-chip-neko')) {
            const nekoImg = document.createElement('img');
            nekoImg.className = 'gk-swarm-chip-neko';
            nekoImg.src = nekoQueenIconUrl;
            nekoImg.alt = '';
            nekoImg.setAttribute('aria-hidden', 'true');
            iconEl.insertAdjacentElement('afterend', nekoImg);
          }
        }
      };
      swarmChips.forEach((el) => swapBeeIconToNeko(el));
      swarmSlashRows.forEach((row) => swapBeeIconToNeko(row));
      syncAttrSet('data-gk-swarm-chip', swarmChips);
      syncAttrSet('data-gk-swarm-slash-row', swarmSlashRows);
      syncAttrSet('data-gk-crystal-pass', crystalPassEls);
    }

    function hasBrowserHoleNow() {
      const now = Date.now();
      if (now - lightCrystalHoleTs > 300) {
        return syncBrowserHoleFlag();
      }
      return lightCrystalHole;
    }

    function syncLightCrystalCanvas(root, cardId) {
      const renderer = LIGHT_CRYSTAL_RENDERERS[cardId];
      const allowed = !stopped && cfg.enabled && !cfg.focusMode
        && root.getAttribute('data-gk-scheme') === 'light'
        && root.getAttribute('data-gk-wallpaper') !== 'on'
        && typeof renderer === 'function' && !!document.body;
      if (!allowed) {
        teardownLightCrystalCanvas();
        return;
      }
      if (lightCrystalStop && lightCrystalActiveId === cardId && document.getElementById(LIGHT_CRYSTAL_CANVAS_ID)) {
        ensureLiquidRefractionSvg();
        return;
      }
      teardownLightCrystalCanvas();
      ensureLiquidRefractionSvg();
      const cv = document.createElement('canvas');
      cv.id = LIGHT_CRYSTAL_CANVAS_ID;
      cv.setAttribute('aria-hidden', 'true');
      cv.setAttribute('data-card', cardId);
      document.body.appendChild(cv);
      const g = cv.getContext('2d');
      if (!g) {
        cv.remove();
        return;
      }
      try {
        const stopFn = renderer(cv, g, {
          isHidden: () => document.hidden || hasBrowserHoleNow(),
          getMotionOff: () => !getMotionEnabled(),
        });
        lightCrystalStop = typeof stopFn === 'function' ? stopFn : () => {};
        lightCrystalActiveId = cardId;
      } catch {
        teardownLightCrystalCanvas();
      }
    }

    /** 浅色光学晶面：默认启用「液态棱镜」，其余形态（厚晶棱脊 / 极光晶柱 / 原版）统一在精细工坊切换；并自动清理旧版右上角抽卡浮条 */
    function syncLightCrystalStyle(root, scheme) {
      if (!root) return;
      const legacyBar = document.getElementById(LIGHT_GACHA_ID);
      if (legacyBar) legacyBar.remove();
      if (!cfg.enabled || scheme !== 'light') {
        root.removeAttribute('data-gk-light-lab');
        teardownLightCrystalCanvas();
        return;
      }
      const style = LIGHT_CRYSTAL_VALID.has(cfg.lightCrystalStyle) ? cfg.lightCrystalStyle : 'liquid';
      if (style === 'off') {
        root.removeAttribute('data-gk-light-lab');
        teardownLightCrystalCanvas();
        return;
      }
      root.setAttribute('data-gk-light-lab', style);
      syncLightCrystalCanvas(root, style);
    }

    function syncHomeBrandEmblem() {
      const intensity = cfg.themeIntensity === 'balanced' ? 'optical-neko' : (cfg.themeIntensity || 'optical-neko');
      if (!cfg.enabled || intensity === 'minimal') {
        const old = document.getElementById(HOME_EMBLEM_ID);
        if (old) old.remove();
        return;
      }
      const markEl = document.querySelector('.agy-home .home-greeting-mark, [data-testid="home-greeting"] .home-greeting-mark, [data-testid="home-greeting"] svg');
      const greetingEl = markEl?.closest?.('[data-testid="home-greeting"]')
        || document.querySelector('.agy-home [data-testid="home-greeting"], [data-testid="home-greeting"]')
        || document.querySelector('.agy-home .home-greeting-title, .agy-home h1')?.parentElement;
      if (!greetingEl && !markEl) {
        const old = document.getElementById(HOME_EMBLEM_ID);
        if (old) old.remove();
        return;
      }
      const host = greetingEl || markEl?.parentElement;
      if (!host) return;
      host.setAttribute('data-gk-home-greeting-host', '1');
      const titleEl = host.querySelector('.home-greeting-title, h1, h2, h3, p')
        || Array.from(host.children).find((el) => el.id !== HOME_EMBLEM_ID && el.tagName !== 'SVG' && (el.textContent || '').trim().length > 0);
      if (titleEl && titleEl.getAttribute('data-gk-home-title') !== '1') {
        titleEl.setAttribute('data-gk-home-title', '1');
      }

      let emblem = document.getElementById(HOME_EMBLEM_ID);
      if (!emblem) {
        emblem = document.createElement('div');
        emblem.id = HOME_EMBLEM_ID;
        emblem.title = 'Gemineko Hive · 基米窝';
        emblem.innerHTML = '<div class="gk-he-constellation" aria-hidden="true">' + HOME_CONSTELLATION_SVG + '</div><span class="gk-he-halo"></span><div class="gk-he-stage"><span class="gk-he-caustic"></span><span class="gk-he-gem"></span><span class="gk-he-sheen"></span><span class="gk-he-spark gk-he-spark-a">✦</span><span class="gk-he-spark gk-he-spark-b">✦</span></div>';
        emblem.addEventListener('click', (e) => {
          e.stopPropagation();
          emblem.classList.remove('is-sparkling');
          void emblem.offsetWidth;
          emblem.classList.add('is-sparkling');
          setTimeout(() => emblem.classList.remove('is-sparkling'), 520);
          if (window.__GEMINEKO_EGG_API__?.onHomeEmblemTap?.({ x: e.clientX, y: e.clientY, el: emblem })) {
            return;
          }
          spawnStardust(e.clientX, e.clientY, 18, 'confetti');
          onDockPoke(resolveActiveRoleId(ctx.getActivity()), e.clientX, e.clientY, emblem);
        });
      } else if (!emblem.querySelector('.gk-he-constellation')) {
        const cEl = document.createElement('div');
        cEl.className = 'gk-he-constellation';
        cEl.setAttribute('aria-hidden', 'true');
        cEl.innerHTML = HOME_CONSTELLATION_SVG;
        emblem.prepend(cEl);
      }
      if (emblem.parentElement !== host || host.firstElementChild !== emblem) {
        host.prepend(emblem);
      }
    }

    window.__GEMINEKO_CONSTELLATION_HANDOFF__ = () => {
      const cEl = document.querySelector('#' + HOME_EMBLEM_ID + ' .gk-he-constellation');
      if (!cEl) return;
      cEl.classList.add('is-handoff');
      setTimeout(() => {
        try { cEl.classList.remove('is-handoff'); } catch {}
      }, 680);
    };
`;
}
