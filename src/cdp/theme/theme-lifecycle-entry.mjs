/**
 * @file 宿主主题运行时快捷键、工作台监听与生命周期收口片段
 * 负责迷你栏开关、长代码块折叠、全局快捷键、编辑器同步、MutationObserver 调度、卸载清理与 API 返回。
 */

export function getThemeLifecycleSnippet() {
  return `    function cancelCloseMiniBar() {
      if (miniBarHoverTimer) {
        clearTimeout(miniBarHoverTimer);
        miniBarHoverTimer = 0;
      }
    }

    function openMiniBar(anchorBtn) {
      cancelCloseMiniBar();
      dismissFirstRunHint(true);
      const bar = ensureMiniBar();
      syncMiniBarState();
      if (!bar.classList.contains('is-open')) {
        bar.classList.add('is-open');
      }
      positionMiniBar(anchorBtn);
    }

    function scheduleCloseMiniBar(delayMs = 260) {
      cancelCloseMiniBar();
      miniBarHoverTimer = setTimeout(() => {
        miniBarHoverTimer = 0;
        if (stopped) return;
        const bar = document.getElementById(MINI_BAR_ID);
        if (bar) bar.classList.remove('is-open');
      }, Math.max(80, Number(delayMs) || 260));
    }

    function toggleMiniBar(anchorBtn) {
      cancelCloseMiniBar();
      dismissFirstRunHint(true);
      const bar = ensureMiniBar();
      syncMiniBarState();
      const open = !bar.classList.contains('is-open');
      bar.classList.toggle('is-open', open);
      if (open) {
        positionMiniBar(anchorBtn);
      }
    }

    function decorateLongCodeBlocks(opts = null) {
      if (!cfg.enabled || cfg.workbench?.codeBlockFold === false) return;
      const pres = document.querySelectorAll('pre');
      const startIdx = opts && opts.convOnly === true ? Math.max(0, pres.length - 6) : 0;
      for (let i = startIdx; i < pres.length; i += 1) {
        const pre = pres[i];
        if (pre.getAttribute('data-gk-folded-ready') === '1') continue;
        if (pre.closest('.monaco-editor')) continue;
        const rawText = pre.textContent || '';
        const textLenSig = String(rawText.length);
        if (pre.getAttribute('data-gk-code-len') === textLenSig) continue;
        const lines = rawText.split('\\n').length;
        if (lines < 32) {
          pre.setAttribute('data-gk-code-len', textLenSig);
          continue;
        }
        pre.removeAttribute('data-gk-code-len');
        pre.setAttribute('data-gk-folded-ready', '1');
        const bar = document.createElement('div');
        bar.className = 'gk-code-sticky-bar';
        const info = document.createElement('span');
        info.textContent = \`📜 代码片段 · \${lines} 行\`;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'gk-code-fold-btn';
        btn.textContent = '收起代码';
        btn.addEventListener('click', () => {
          const curLines = Math.max(lines, (pre.textContent || '').split('\\n').length - 1);
          info.textContent = \`📜 代码片段 · \${curLines} 行\`;
          const collapsed = pre.classList.toggle('gk-code-collapsed');
          btn.textContent = collapsed ? \`展开全部 (\${curLines} 行)\` : '收起代码';
        });
        bar.appendChild(info);
        bar.appendChild(btn);
        pre.prepend(bar);
      }
    }

    function fillComposerText(snippet, append = false) {
      const box = document.getElementById('antigravity.agentSidePanelInputBox');
      if (!box) return;
      const editable = box.querySelector('[contenteditable="true"], textarea, input') || box;
      editable.focus();
      const cur = (editable.value !== undefined ? editable.value : editable.textContent) || '';
      const next = append && cur ? \`\${cur.trimEnd()} \${snippet}\` : snippet + cur;
      if (editable.value !== undefined) {
        editable.value = next;
        editable.dispatchEvent(new Event('input', { bubbles: true }));
      } else {
        document.execCommand?.('insertText', false, append ? (' ' + snippet) : snippet);
      }
    }

    function onDocumentContextMenu(e) {
      if (!cfg.enabled || cfg.workbench?.contextMenu === false) return;
      if (e.shiftKey) return;
      const target = e.target;
      if (!target || target.closest('input, textarea, [contenteditable="true"], .monaco-editor')) return;

      if (e.altKey) {
        e.preventDefault();
        window.__GEMINEKO_EGG_API__?.triggerById?.('ctx-dingdong-box', { x: e.clientX, y: e.clientY });
        return;
      }
      e.preventDefault();
      let menu = document.getElementById(CTX_MENU_ID);
      if (!menu) {
        menu = document.createElement('div');
        menu.id = CTX_MENU_ID;
        document.body?.appendChild(menu);
      }
      const selText = String(window.getSelection?.()?.toString() || '').trim();
      const candText = selText || (target.innerText || target.textContent || '').trim().slice(0, 160);
      const pathMatch = candText.match(/([A-Za-z]:\\\\[^\\s"'<>]+|\\/[A-Za-z0-9._\\/-]+\\.[A-Za-z0-9]+)/);
      const pickedPath = pathMatch ? pathMatch[1] : '';

      menu.innerHTML = \`
        <button type="button" data-c="btw">💬 /btw 侧边快问</button>
        <button type="button" data-c="copy">📋 \${selText ? '复制选中内容' : (pickedPath ? '复制识别路径' : '复制当前片段')}</button>
        <button type="button" data-c="ref">📎 作为 @引用填入输入框</button>
        <button type="button" data-c="store">🏪 打开主题商店与完整设置</button>
        <button type="button" data-c="theme">🎨 切换基米窝皮肤 / 浓度 / 汉化</button>
        <button type="button" data-c="egg-box" style="opacity:0.72;border-top:1px dashed rgba(148,163,184,0.22);margin-top:2px;padding-top:6px;">🥚 ???（叮咚鸡盲盒）</button>
      \`;
      menu.onclick = (ev) => {
        const b = ev.target.closest('button');
        if (!b) return;
        const c = b.getAttribute('data-c');
        if (c === 'btw') {
          fillComposerText('/btw ', false);
        } else if (c === 'copy') {
          const val = selText || pickedPath || candText;
          if (val) navigator.clipboard?.writeText(val).catch(() => {});
          showSpeechBubble('已复制到剪贴板📋', 1600);
        } else if (c === 'ref') {
          const refVal = pickedPath ? \`@\${pickedPath}\` : (selText ? \`"\${selText.slice(0, 80)}"\` : '');
          if (refVal) fillComposerText(refVal, true);
        } else if (c === 'store') {
          openNativeSidecarWorkshop('store');
        } else if (c === 'theme') {
          const dockBtn = document.querySelector('#' + ctx.dockId + ' .gk-dock-theme-btn');
          toggleMiniBar(dockBtn);
        } else if (c === 'egg-box') {
          window.__GEMINEKO_EGG_API__?.triggerById?.('ctx-dingdong-box', { x: ev.clientX, y: ev.clientY });
        }
        menu.classList.remove('is-open');
      };
      menu.classList.add('is-open');
      menu.style.left = Math.max(8, Math.min(window.innerWidth - 220, e.clientX)) + 'px';
      menu.style.top = Math.max(8, Math.min(window.innerHeight - 165, e.clientY)) + 'px';
    }

    function onGlobalClickCloseMenus(e) {
      if (e.target && e.target.closest('[data-testid="send-button"]')) {
        spawnSendSparks();
      }
      const menu = document.getElementById(CTX_MENU_ID);
      if (menu && !e.target.closest('#' + CTX_MENU_ID)) {
        menu.classList.remove('is-open');
      }
      const bar = document.getElementById(MINI_BAR_ID);
      if (bar && !e.target.closest('#' + MINI_BAR_ID) && !e.target.closest('.gk-dock-theme-btn')) {
        bar.classList.remove('is-open');
      }
      const interactiveEl = e.target && typeof e.target.closest === 'function'
        ? e.target.closest('button, [role="tab"], [role="button"], [aria-haspopup], summary, a, [data-testid="pane-titlebar-toolbar"], [data-testid="overview-panel"]')
        : null;
      if (interactiveEl) {
        scheduleWorkbenchSync(240);
      }
      if (e.target && typeof e.target.closest === 'function' && e.target.closest('[data-testid="pane-titlebar-toolbar"], [data-testid="overview-panel"], [aria-haspopup="menu"], [role="tablist"], [role="tab"]')) {
        if (globalClickSyncTimer) clearTimeout(globalClickSyncTimer);
        globalClickSyncTimer = setTimeout(() => {
          globalClickSyncTimer = 0;
          if (!stopped) {
            syncHostMarkerClasses();
            syncUnifiedHiveMenuEntry();
          }
        }, 70);
      }
    }

    function onKeyDownComposerOrEgg(e) {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
        const box = document.getElementById('antigravity.agentSidePanelInputBox');
        if (box && e.target && box.contains(e.target)) {
          spawnSendSparks();
        }
      }
      if (e.altKey && e.shiftKey && !e.ctrlKey && !e.metaKey && String(e.key || '').toLowerCase() === 'h') {
        e.preventDefault();
        e.stopPropagation();
        togglePrivacyHideWorkspaces();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && String(e.key || '').toLowerCase() === 'p') {
        e.preventDefault();
        spawnStardust(window.innerWidth / 2, 0, 34, 'paw');
        showSpeechBubble('🐾 炫彩爪印星尘雨降临基米窝！', 2200);
        return;
      }
      if (e.key === KONAMI_SEQ[konamiIdx]) {
        konamiIdx += 1;
        if (konamiIdx >= KONAMI_SEQ.length) {
          konamiIdx = 0;
          triggerHiveParadeBurst(lastRole || 'neon', 'host');
        }
      } else {
        konamiIdx = 0;
      }
    }

    function applyConfig(nextCfg) {
      if (nextCfg?.typography && typeof nextCfg.typography === 'object') {
        writeHostLocalTypo(nextCfg.typography);
      }
      if (nextCfg?.dock && typeof nextCfg.dock === 'object') {
        writeHostDockCfg(nextCfg.dock);
      }
      if (nextCfg?.spriteQuality) {
        writeHostSpriteQ(nextCfg.spriteQuality);
      }
      if (typeof nextCfg?.modelReasoningAlwaysOn === 'boolean') {
        try {
          localStorage.setItem('gemineko_model_reasoning_always_on_v1', nextCfg.modelReasoningAlwaysOn ? '1' : '0');
        } catch {}
      }
      if (typeof nextCfg?.privacyHideWorkspaces === 'boolean') {
        writeHostPrivacyWs(nextCfg.privacyHideWorkspaces);
      }
      cfg = sanitizeLocalCfg(nextCfg);
      if (cfg?.onboarding?.firstRunHintSeen === true) {
        try { localStorage.setItem(FIRST_RUN_HINT_KEY, '1'); } catch {}
        syncedFirstRunHintToBackend = true;
        dismissFirstRunHint(false);
      }
      if (!isOpticalRimActive()) clearAllOpticalRims();
      const act = ctx.getActivity();
      applyThemeDom(act);
      syncMiniBarState();
      syncPrivacyWsHoverButton();
      ctx.onConfigApplied?.(cfg);
    }

    const DEFAULT_MCP_PROMPT = '请使用 Gemineko Theme Studio MCP（先调 theme_studio_get_spec）帮我定制一套全控件皮肤并实时热预览，我想要的风格是：';

    function findComposerEditable() {
      const box = document.getElementById('antigravity.agentSidePanelInputBox');
      if (box) {
        const hit = box.querySelector('[contenteditable="true"], textarea, input');
        if (hit) return hit;
      }
      return document.querySelector('.surface-composer-card [contenteditable="true"], .surface-composer-card textarea, [data-testid="composer-input"]');
    }

    function placeCaretAtEnd(el) {
      try {
        el.focus?.();
        if (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT') {
          const len = String(el.value || '').length;
          el.setSelectionRange?.(len, len);
          return;
        }
        const sel = window.getSelection?.();
        if (sel) {
          const range = document.createRange();
          range.selectNodeContents(el);
          range.collapse(false);
          sel.removeAllRanges();
          sel.addRange(range);
        }
      } catch {}
    }

    async function handleLaunchMcpStudio(evt) {
      const prefix = String(evt?.prompt || '').trim() || DEFAULT_MCP_PROMPT;
      try { closeHomeRightWorkshop(false); } catch {}
      try { window.focus?.(); } catch {}

      const inConversation = Boolean(document.querySelector('[data-testid="conversation-view"]'));
      if (evt?.newChat !== false && inConversation) {
        const newChatBtn = document.querySelector('[data-testid="new-conversation-button"], [data-testid="app-icon-new-conversation-button"]');
        if (newChatBtn) {
          newChatBtn.click?.();
          await waitUntil(
            () => !document.querySelector('[data-testid="conversation-view"]') || document.querySelector('.agy-home, [data-testid="home-greeting"]'),
            950,
            50,
          );
          await new Promise((r) => setTimeout(r, 160));
        }
      }

      const editable = (await waitUntil(findComposerEditable, 900, 60)) || findComposerEditable();
      if (!editable) {
        try { await navigator.clipboard?.writeText?.(prefix); } catch {}
        showSpeechBubble('📋 已复制 AI 捏皮肤前缀，请点击左下角新对话并直接粘贴发送喵~', 3400);
        return;
      }

      editable.focus?.();
      if (editable.tagName === 'TEXTAREA' || editable.tagName === 'INPUT') {
        const curVal = String(editable.value || '');
        if (!curVal.includes(prefix)) {
          const nextVal = curVal ? (curVal + ' ' + prefix) : prefix;
          const proto = editable.tagName === 'TEXTAREA' ? window.HTMLTextAreaElement?.prototype : window.HTMLInputElement?.prototype;
          const setter = proto && Object.getOwnPropertyDescriptor(proto, 'value')?.set;
          if (setter) setter.call(editable, nextVal);
          else editable.value = nextVal;
          editable.dispatchEvent(new Event('input', { bubbles: true }));
        }
        placeCaretAtEnd(editable);
      } else {
        const curText = String(editable.textContent || '');
        if (!curText.includes(prefix)) {
          placeCaretAtEnd(editable);
          const toInsert = curText.trim() ? (' ' + prefix) : prefix;
          let inserted = false;
          try {
            inserted = Boolean(document.execCommand?.('insertText', false, toInsert));
          } catch {}
          if (!inserted && !String(editable.textContent || '').includes(prefix)) {
            try {
              editable.dispatchEvent(new InputEvent('beforeinput', { inputType: 'insertText', data: toInsert, bubbles: true, cancelable: true }));
            } catch {}
            if (!String(editable.textContent || '').includes(prefix)) {
              editable.textContent = curText + toInsert;
              editable.dispatchEvent(new Event('input', { bubbles: true }));
            }
          }
        }
        placeCaretAtEnd(editable);
      }

      showSpeechBubble('✨ 已开启新会话并填好 AI 捏皮肤前缀，直接在后面描述风格或贴图发送就行喵~', 3400);
    }

    function triggerEvent(evt) {
      if (!evt || !evt.type) return;
      if (evt.type === 'hive-poke-burst') {
        triggerHiveParadeBurst(evt.role || 'neon', 'sidecar');
      } else if (evt.type === 'stardust-rain') {
        spawnStardust(window.innerWidth / 2, 0, 36, 'paw');
        showSpeechBubble('✨ 来自基米窝的炫彩爪印星尘雨~', 2200);
      } else if (evt.type === 'replay-egg' && evt.eggId) {
        window.__GEMINEKO_EGG_API__?.triggerById?.(evt.eggId);
      } else if (evt.type === 'supreme-maodie-parade') {
        window.__GEMINEKO_EGG_API__?.triggerSupremeParade?.('sidecar');
      } else if (evt.type === 'launch-mcp-studio') {
        void handleLaunchMcpStudio(evt);
      }
    }

    let pendingFullWorkbenchSync = false;
    let privacyGeoRaf = 0;
    let privacySbResizeObs = null;
    let observedPrivacySb = null;
    function runPrivacyGeoSync() {
      privacyGeoRaf = 0;
      if (stopped) return;
      const sb = document.querySelector('aside.bg-sidebar, div.h-full.bg-sidebar');
      if (typeof ResizeObserver === 'function' && sb && sb !== observedPrivacySb) {
        try { privacySbResizeObs?.disconnect?.(); } catch {}
        privacySbResizeObs = new ResizeObserver(() => schedulePrivacyGeoSync());
        privacySbResizeObs.observe(sb);
        observedPrivacySb = sb;
      }
      syncPrivacyWsHoverButton(sb);
    }
    function schedulePrivacyGeoSync() {
      if (stopped || privacyGeoRaf) return;
      if (typeof requestAnimationFrame === 'function') {
        privacyGeoRaf = requestAnimationFrame(runPrivacyGeoSync);
      } else {
        runPrivacyGeoSync();
      }
    }

    function runWorkbenchSync(convOnly = false) {
      if (stopped) return;
      lastWorkbenchSyncAt = Date.now();
      if (convOnly) {
        syncHostMarkerClasses({ convOnly: true });
        decorateLongCodeBlocks({ convOnly: true });
        return;
      }
      syncBrowserHoleFlag();
      syncHostMarkerClasses();
      decorateLongCodeBlocks();
      schedulePrivacyGeoSync();
      if (cfg.enabled) {
        const act = ctx.getActivity();
        syncConvAurora();
        syncCornerWatermark(act, resolveActiveRoleId(act));
        syncHomeBrandEmblem();
        syncHomeStage();
        syncAskQuestionStage(resolveActiveRoleId(act));
        syncUnifiedHiveMenuEntry();
      }
    }

    function scheduleWorkbenchSync(delayMs = 240, opts = null) {
      if (stopped) return;
      if (!opts || opts.convOnly !== true) pendingFullWorkbenchSync = true;
      if (workbenchSyncTimer) return;
      const elapsed = Date.now() - lastWorkbenchSyncAt;
      const wait = Math.max(delayMs, elapsed < 360 ? 360 - elapsed : 0);
      workbenchSyncTimer = setTimeout(() => {
        workbenchSyncTimer = null;
        if (stopped || workbenchSyncRaf) return;
        const runConvOnly = !pendingFullWorkbenchSync;
        pendingFullWorkbenchSync = false;
        workbenchSyncRaf = requestAnimationFrame(() => {
          workbenchSyncRaf = 0;
          runWorkbenchSync(runConvOnly);
        });
      }, wait);
    }

    schemeObserver = new MutationObserver((mutations) => {
      if (stopped || syncingBodyThemeClass) return;
      const bodyTouched = Array.isArray(mutations) && mutations.some((m) => m?.target === document.body);
      if (bodyTouched) {
        const rawBodyScheme = detectBodySchemeRaw();
        if (rawBodyScheme) {
          hostNativeBodyScheme = rawBodyScheme;
          bodyThemeOverriddenByUs = false;
        }
      }
      reportHostScheme(getHostScheme());
      if (cfg.enabled) {
        if (cfg.preset === 'auto') {
          const nextPreset = resolveEffectivePresetId();
          if (document.documentElement.getAttribute('data-gk-theme') !== nextPreset) {
            applyThemeDom(ctx.getActivity());
          }
        } else if (bodyTouched) {
          const presetObj = THEME_PRESETS[resolveEffectivePresetId()] || THEME_PRESETS['nebula-day'];
          syncBodyThemeClass(presetObj.scheme);
        }
      }
    });
    if (document.documentElement) {
      schemeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['style', 'class', 'data-theme'] });
    }
    if (document.body) {
      schemeObserver.observe(document.body, { attributes: true, attributeFilter: ['class', 'data-theme'] });
    }
    const schemeMedia = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
    const onSchemeMediaChange = () => {
      if (stopped) return;
      reportHostScheme(getHostScheme());
      if (cfg.enabled && cfg.preset === 'auto') {
        applyThemeDom(ctx.getActivity());
      }
    };
    schemeMedia?.addEventListener?.('change', onSchemeMediaChange);

    nightTimer = setInterval(() => {
      if (!stopped) syncNightLamp();
    }, 60_000);

    document.addEventListener('visibilitychange', onVisibilityOrFocus);
    window.addEventListener('focus', onVisibilityOrFocus);
    window.addEventListener('blur', onVisibilityOrFocus);
    document.addEventListener('pointermove', onRimPointerMove, { passive: true });
    window.addEventListener('resize', schedulePrivacyGeoSync, { passive: true });
    schedulePrivacyGeoSync();
    document.documentElement?.addEventListener('pointerleave', onRimPointerLeave, { passive: true });
    document.addEventListener('contextmenu', onDocumentContextMenu);
    document.addEventListener('click', onGlobalClickCloseMenus, true);
    window.addEventListener('keydown', onKeyDownComposerOrEgg, true);
    window.addEventListener('keydown', onHomeWorkshopKeyDown, true);
    window.addEventListener('message', onHostWindowMessage);

    applyConfig(cfg);
    decorateLongCodeBlocks();
    maybeShowFirstRunHint();
    pushBridgeToUnifiedIframes(true);

    const api = {
      applyConfig,
      onActivityUpdate,
      onDockPoke,
      triggerEvent,
      openMiniBar,
      scheduleCloseMiniBar,
      cancelCloseMiniBar,
      toggleMiniBar,
      togglePrivacyHideWorkspaces,
      openNativeSidecarWorkshop,
      syncAskQuestionStage,
      onRouteChange: () => scheduleWorkbenchSync(120),
      onDomChanged: (opts = null) => scheduleWorkbenchSync(opts && opts.convOnly === true ? 520 : 420, opts),
      getConfig: () => cfg,
      getHostScheme,
      getSpriteQuality,
      getDockConfig,
      showSpeechBubble,
      dismissSpeechBubble,
      spawnStardust,
      triggerHiveParadeBurst,
      unmount,
    };
    window.__GEMINEKO_THEME_API__ = api;
    try {
      const reopenTs = Number(sessionStorage.getItem('gemineko_reopen_workshop_at') || 0);
      if (reopenTs > 0 && Date.now() - reopenTs < 12000) {
        sessionStorage.removeItem('gemineko_reopen_workshop_at');
        reopenWorkshopTimer = setTimeout(() => {
          reopenWorkshopTimer = 0;
          if (!stopped) openNativeSidecarWorkshop('widgets');
        }, 180);
      }
    } catch {}

    function unmount() {
      stopped = true;
      if (firstRunHintTimer) { clearTimeout(firstRunHintTimer); firstRunHintTimer = 0; }
      if (firstRunAutoHideTimer) { clearTimeout(firstRunAutoHideTimer); firstRunAutoHideTimer = 0; }
      if (sidecarGuideTimer) { clearTimeout(sidecarGuideTimer); sidecarGuideTimer = 0; }
      if (miniBarHoverTimer) { clearTimeout(miniBarHoverTimer); miniBarHoverTimer = 0; }
      if (workbenchSyncTimer) { clearTimeout(workbenchSyncTimer); workbenchSyncTimer = 0; }
      if (workbenchSyncRaf) { cancelAnimationFrame(workbenchSyncRaf); workbenchSyncRaf = 0; }
      if (globalClickSyncTimer) { clearTimeout(globalClickSyncTimer); globalClickSyncTimer = 0; }
      if (reopenWorkshopTimer) { clearTimeout(reopenWorkshopTimer); reopenWorkshopTimer = 0; }
      clearAskStage();
      clearAllOpticalRims();
      if (schemeObserver) { schemeObserver.disconnect(); schemeObserver = null; }
      schemeMedia?.removeEventListener?.('change', onSchemeMediaChange);
      schemeMedia?.removeListener?.(onSchemeMediaChange);
      if (nightTimer) { clearInterval(nightTimer); nightTimer = null; }
      teardownLightCrystalCanvas();
      restoreBodyThemeClass();
      clearHostMarkerClasses();
      clearUnifiedHiveMenuEntries();
      document.removeEventListener('visibilitychange', onVisibilityOrFocus);
      window.removeEventListener('focus', onVisibilityOrFocus);
      window.removeEventListener('blur', onVisibilityOrFocus);
      document.removeEventListener('pointermove', onRimPointerMove);
      window.removeEventListener('resize', schedulePrivacyGeoSync);
      if (privacyGeoRaf && typeof cancelAnimationFrame === 'function') { cancelAnimationFrame(privacyGeoRaf); }
      privacyGeoRaf = 0;
      try { privacySbResizeObs?.disconnect?.(); } catch {}
      privacySbResizeObs = null;
      observedPrivacySb = null;
      document.documentElement?.removeEventListener('pointerleave', onRimPointerLeave);
      document.removeEventListener('contextmenu', onDocumentContextMenu);
      document.removeEventListener('click', onGlobalClickCloseMenus, true);
      window.removeEventListener('keydown', onKeyDownComposerOrEgg, true);
      window.removeEventListener('keydown', onHomeWorkshopKeyDown, true);
      window.removeEventListener('message', onHostWindowMessage);

      for (const id of [THEME_STYLE_ID, 'gemineko-cold-theme-preview', COMMUNITY_PACK_STYLE_ID, WIDGET_PACKS_STYLE_ID, WP_LAYER_ID, AURORA_HOST_ID, WATERMARK_ID, HOME_STAGE_ID, HOME_EMBLEM_ID, NIGHT_LAYER_ID, AURORA_SWEEP_ID, 'gemineko-paw-outline-fab', 'gemineko-paw-outline-pop', CTX_MENU_ID, MINI_BAR_ID, PRIVACY_WS_BTN_ID, PRIVACY_WS_SHOWCASE_ID, SIDECAR_GUIDE_ID, HOME_WORKSHOP_ID, FIRST_RUN_HINT_ID, LIGHT_GACHA_ID, LIGHT_CRYSTAL_CANVAS_ID]) {
        const el = document.getElementById(id);
        if (el) el.remove();
      }
      document.querySelectorAll('[data-gk-home-greeting-host]').forEach((n) => n.removeAttribute('data-gk-home-greeting-host'));
      document.querySelectorAll('[data-gk-home-title]').forEach((n) => n.removeAttribute('data-gk-home-title'));
      document.querySelectorAll('[data-gk-fg]').forEach((n) => n.removeAttribute('data-gk-fg'));
      document.querySelectorAll('.gk-code-sticky-bar').forEach((n) => n.remove());
      document.querySelectorAll('[data-gk-folded-ready]').forEach((n) => n.removeAttribute('data-gk-folded-ready'));
      document.querySelectorAll('.gk-code-collapsed').forEach((n) => n.classList.remove('gk-code-collapsed'));
      if (typeof activeBubbleCleanup === 'function') {
        try { activeBubbleCleanup(); } catch {}
        activeBubbleCleanup = null;
      }
      document.querySelectorAll('.gk-speech-bubble, .gk-stardust-particle, .gk-send-spark, .gk-parade-overlay, .gk-parade-banner, .gk-heart-pop').forEach((n) => n.remove());
      const box = document.getElementById('antigravity.agentSidePanelInputBox');
      if (box) {
        const target = box.closest('.surface-composer, .surface-composer-card') || box;
        target.classList.remove('gk-composer-glow-active');
      }
      const root = document.documentElement;
      if (root) {
        for (const attr of ['data-gk-theme','data-gk-scheme','data-gk-role','data-gk-intensity','data-gk-spinner','data-gk-nav','data-gk-model-style','data-gk-model-selector','data-gk-thinking-card','data-gk-home-emblem','data-gk-chrome-controls','data-gk-composer-dock','data-gk-inline-cat','data-gk-home-stage','data-gk-corner-watermark','data-gk-ask-stage-pack','data-gk-startup-stage','data-gk-voice-pack','data-gk-telemetry-deck','data-gk-slot-model-selector','data-gk-slot-reasoning-control','data-gk-slot-turn-navigator','data-gk-slot-thinking-card','data-gk-slot-home-emblem','data-gk-slot-chrome-controls','data-gk-slot-composer-dock','data-gk-slot-inline-cat','data-gk-slot-home-stage','data-gk-slot-corner-watermark','data-gk-slot-ask-stage','data-gk-slot-startup-stage','data-gk-slot-voice-pack','data-gk-slot-telemetry-deck','data-gk-radius','data-gk-motion','data-gk-focus','data-gk-privacy-workspaces','data-gk-active','data-gk-smooth','data-gk-accent-on','data-gk-wallpaper','data-gk-pack','data-gk-font-scaled','data-gk-light-lab','data-gk-has-browser-hole','data-gk-overview-open']) {
          root.removeAttribute(attr);
        }
        for (const prop of ['--gk-role-primary','--gk-role-accent2','--gk-role-accent3','--gk-role-glow','--gk-role-gradient','--gk-role-spark','--gk-role-tint','--gk-catnest-pattern','--gk-spinner-role-svg','--gk-spinner-paw-svg','--gk-aurora-1','--gk-aurora-2','--gk-aurora-3','--gk-ambient-alpha','--gk-watermark-opacity','--gk-host-font-scale','--gk-dock-cat-size','--gk-dock-badge-scale']) {
          root.style.removeProperty(prop);
        }
      }
      window.__GEMINEKO_THEME_API__ = null;
      try { delete window.__GEMINEKO_CONSTELLATION_HANDOFF__; } catch {}
    }

    return api;
  }
  `;
}
