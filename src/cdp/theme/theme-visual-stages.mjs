/**
 * @file 宿主主题运行时视觉舞台与前景层叠片段
 * 负责对话极光底层、前景层叠恢复、角落水印、提问舞台（ask_question）与首页 5 角色迎宾舞台同步。
 */

export function getThemeVisualStagesSnippet() {
  return `    function syncConvAurora() {
      if (!cfg.enabled || cfg.focusMode || cfg.themeIntensity === 'minimal' || (cfg.wallpaper?.mode && cfg.wallpaper.mode !== 'off')) {
        const old = document.getElementById(AURORA_HOST_ID);
        if (old) old.remove();
        return;
      }
      const hostView = document.querySelector('[data-testid="conversation-view"]:not([data-has-browser-hole="true"])')
        || document.querySelector('.agy-home:not([data-has-browser-hole="true"])');
      if (!hostView || hostView.getAttribute('data-has-browser-hole') === 'true') {
        const old = document.getElementById(AURORA_HOST_ID);
        if (old) old.remove();
        return;
      }
      let au = document.getElementById(AURORA_HOST_ID);
      if (!au) {
        au = document.createElement('div');
        au.id = AURORA_HOST_ID;
        hostView.prepend(au);
      } else if (au.parentElement !== hostView) {
        hostView.prepend(au);
      }
    }

    function syncForegroundStacking() {
      const views = document.querySelectorAll('[data-testid="conversation-view"]:not([data-has-browser-hole="true"]), .agy-home:not([data-has-browser-hole="true"])');
      views.forEach((view) => {
        for (const ch of view.children) {
          if (ch.id === AURORA_HOST_ID || ch.id === WATERMARK_ID || ch.tagName === 'STYLE' || ch.tagName === 'SCRIPT') {
            continue;
          }
          const curTag = ch.getAttribute('data-gk-fg');
          const pos = getComputedStyle(ch).position;
          if (curTag === 'static' && pos === 'relative') {
            continue;
          }
          if (pos === 'static') {
            ch.setAttribute('data-gk-fg', 'static');
          } else if (pos === 'relative') {
            ch.setAttribute('data-gk-fg', 'rel');
          } else if (curTag) {
            ch.removeAttribute('data-gk-fg');
          }
        }
      });
    }

    function syncCornerWatermark(activity, activeRoleId) {
      const wmCfg = cfg.watermark || {};
      const wmRenderer = resolveWidgetSlotRenderer('corner-watermark', 'crest-sprite');
      const shouldShow = Boolean(
        cfg.enabled &&
        !cfg.focusMode &&
        cfg.themeIntensity !== 'minimal' &&
        wmCfg.enabled !== false &&
        wmRenderer !== 'native'
      );
      if (!shouldShow) {
        const old = document.getElementById(WATERMARK_ID);
        if (old) old.remove();
        return;
      }
      const host = document.querySelector('[data-testid="conversation-view"]:not([data-has-browser-hole="true"])')
        || document.querySelector('.agy-home:not([data-has-browser-hole="true"])');
      if (!host) {
        const old = document.getElementById(WATERMARK_ID);
        if (old) old.remove();
        return;
      }

      const wmRole = (wmCfg.role && wmCfg.role !== 'follow-role' && ROLE_PALETTES[wmCfg.role])
        ? wmCfg.role
        : (activeRoleId || resolveActiveRoleId(activity));
      const pal = ROLE_PALETTES[wmRole] || ROLE_PALETTES.neon;
      const isCustom = wmCfg.role === 'custom' && wmCfg.customFilePath;
      const isHeroicLive = wmRenderer === 'heroic-live';
      const defaultAct = isHeroicLive ? 'idle' : 'thinking';
      const actName = activity?.active && /^(thinking|reading|editing|running|asking|idle)$/i.test(String(activity.action || ''))
        ? String(activity.action).toLowerCase()
        : defaultAct;
      const spriteQ = getSpriteQuality();
      const packSuffix = isHeroicLive ? '&pack=heroic' : '';
      const spriteUrl = isCustom
        ? \`\${ctx.server}/api/watermark/file?v=\${encodeURIComponent(String(cfg.updatedAt || 1))}\`
        : \`\${ctx.server}/gemineko-sprites/\${wmRole}-\${actName}.png?q=\${spriteQ}\${getSkinSuffix()}\${packSuffix}&v=0.9.7\`;
      const fallbackUrl = \`\${ctx.server}/gemineko-sprites/\${wmRole}-\${defaultAct}.png?q=\${spriteQ}\${getSkinSuffix()}\${packSuffix}&v=0.9.7\`;

      let wm = document.getElementById(WATERMARK_ID);
      if (!wm) {
        wm = document.createElement('div');
        wm.id = WATERMARK_ID;
        wm.innerHTML = '<div class="gk-wm-crest"></div><img class="gk-wm-sprite" alt="" /><div class="gk-wm-tag"></div>';
        host.prepend(wm);
      } else if (wm.parentElement !== host) {
        host.prepend(wm);
      }

      if (wm.getAttribute('data-gk-wm-mode') !== wmRenderer) {
        wm.setAttribute('data-gk-wm-mode', wmRenderer);
      }
      const crest = wm.querySelector('.gk-wm-crest');
      if (crest && crest.getAttribute('data-role') !== wmRole) {
        crest.setAttribute('data-role', wmRole);
        crest.innerHTML = ROLE_CREST_SVGS[wmRole] || ROLE_CREST_SVGS.neon;
      }
      const maodieActive = wm.classList.contains('gk-egg-maodie-active');
      const img = wm.querySelector('img.gk-wm-sprite');
      if (img && wmRenderer !== 'crest-only') {
        if (img.dataset.gkErrBound !== '1') {
          img.dataset.gkErrBound = '1';
          img.addEventListener('error', () => {
            if (img.dataset.gkFb === '1') return;
            img.dataset.gkFb = '1';
            img.src = img.dataset.gkFallbackSrc || \`\${ctx.server}/gemineko-sprites/neon-thinking.png?q=\${getSpriteQuality()}&v=0.8.1\`;
          });
        }
        img.dataset.gkFallbackSrc = fallbackUrl;
        const isBrokenNow = Boolean(img.complete && img.naturalWidth === 0 && img.src);
        const retryDue = isBrokenNow && (Date.now() - (Number(img.dataset.gkRetryAt) || 0) >= 5000);
        if (!maodieActive && (img.getAttribute('data-src') !== spriteUrl || retryDue)) {
          img.dataset.gkFb = '0';
          img.setAttribute('data-src', spriteUrl);
          if (retryDue) {
            img.dataset.gkRetryAt = String(Date.now());
            const sep = spriteUrl.indexOf('?') >= 0 ? '&' : '?';
            img.src = spriteUrl + sep + '_retry=' + img.dataset.gkRetryAt;
          } else {
            img.src = spriteUrl;
          }
        }
      }
      const tag = wm.querySelector('.gk-wm-tag');
      if (tag && !maodieActive) {
        const nextTitle = pal.crestTitle || \`\${wmRole.toUpperCase()} · GEMINEKO\`;
        if (tag.textContent !== nextTitle) tag.textContent = nextTitle;
      }
    }

    let askStageRef = null;
    let askOptListRef = null;
    let askLabelsSig = '';
    let askRouletteTimer = null;
    let askHoverCtrl = null;
    let askHoveredIdx = -1;
    let askLitIdx = 0;
    let askOptCount = 2;

    function clearAskStage() {
      if (askHoverCtrl) {
        try { askHoverCtrl.abort(); } catch {}
        askHoverCtrl = null;
      }
      if (askRouletteTimer) {
        clearInterval(askRouletteTimer);
        askRouletteTimer = null;
      }
      if (askStageRef && askStageRef.isConnected) {
        askStageRef.removeAttribute('data-gk-ask-stage');
        askStageRef.querySelectorAll('[data-gk-ask-hover]').forEach((el) => el.removeAttribute('data-gk-ask-hover'));
        askStageRef.querySelectorAll('.gk-ask-mascot-col').forEach((col) => col.remove());
        askStageRef.querySelectorAll('.gk-ask-split-row').forEach((row) => {
          row.classList.remove('gk-ask-split-row');
          row.style.removeProperty('--gk-ask-rows');
          row.style.removeProperty('--gk-ask-row-start');
        });
        askStageRef.querySelectorAll('.gk-ask-options-col').forEach((oc) => {
          oc.classList.remove('gk-ask-options-col');
        });
        askStageRef.querySelectorAll('.gk-ask-header-span').forEach((hs) => {
          hs.classList.remove('gk-ask-header-span');
        });
      }
      askStageRef = null;
      askOptListRef = null;
      askLabelsSig = '';
      askHoveredIdx = -1;
    }

    function findActiveAskQuestionPanel() {
      const scope = document.querySelector('[data-testid="conversation-view"]') || document.body;
      if (!scope) return null;
      const box = document.getElementById('antigravity.agentSidePanelInputBox');
      const boxBottom = box ? box.getBoundingClientRect().bottom : Infinity;

      const optSeeds = [...scope.querySelectorAll('[data-testid="ask-question-option"], [data-testid="ask-question-writein"]')];
      for (const seed of optSeeds) {
        if (seed.closest('[data-testid*="readonly"], #gemineko-home-stage, #gemineko-cdp-composer-dock')) continue;
        const r = seed.getBoundingClientRect();
        if (r.width < 80 || r.height < 14 || r.top > boxBottom) continue;
        let cur = seed.parentElement;
        let fallbackCard = null;
        while (cur && cur !== scope && cur !== document.body && cur !== document.documentElement) {
          if (box && cur.contains(box)) break;
          if (cur.matches?.('[data-testid="conversation-view"], [data-testid="autoscroll-viewport"]')) break;
          const hasHeader = Boolean(cur.querySelector('[data-testid="ask-question-header-text"]'));
          const cls = typeof cur.className === 'string' ? cur.className : '';
          if (hasHeader && /(?:border|rounded|shadow|card|bg-)/.test(cls)) {
            return cur;
          }
          if (hasHeader && !fallbackCard) fallbackCard = cur;
          cur = cur.parentElement;
        }
        if (fallbackCard) return fallbackCard;
      }

      const explicit = document.querySelector('[data-testid="question-panel"]:not([data-testid*="readonly"])');
      if (explicit && explicit.offsetHeight > 40) return explicit;

      const candGroups = scope.querySelectorAll('[role="radiogroup"]');
      for (const g of candGroups) {
        if (g.closest('[data-testid*="readonly"], #gemineko-home-stage, #gemineko-cdp-composer-dock')) continue;
        const r = g.getBoundingClientRect();
        if (r.width < 180 || r.height < 48) continue;
        if (box && r.top > boxBottom) continue;
        const btns = g.querySelectorAll('label[data-testid="ask-question-option"], button, [role="radio"], [role="option"]');
        if (btns.length >= 2) {
          return g.closest('form, section, [class*="card"], [class*="border"]') || g.parentElement || g;
        }
      }
      return null;
    }

    function updateAskBubbleLit(bubble, count) {
      if (!bubble) return;
      const total = Math.max(1, count || askOptCount);
      const idx = askHoveredIdx >= 0 && askHoveredIdx < total ? askHoveredIdx : (askLitIdx % total);
      bubble.querySelectorAll('.gk-ask-opt-letter').forEach((el, i) => {
        el.classList.toggle('is-lit', i === idx);
      });
    }

    function resolveAskOptionList(panel) {
      const rg = panel.querySelector('[role="radiogroup"]');
      if (rg) return rg;
      const firstOpt = panel.querySelector('label[data-testid="ask-question-option"]');
      if (firstOpt) {
        const allCount = panel.querySelectorAll('label[data-testid="ask-question-option"]').length;
        let cur = firstOpt.parentElement;
        while (cur && cur !== panel) {
          if (cur.querySelectorAll('label[data-testid="ask-question-option"]').length >= allCount) {
            return cur;
          }
          cur = cur.parentElement;
        }
      }
      return [...panel.children].find((ch) => ch.querySelectorAll('button, [role="radio"], [role="option"]').length >= 2) || null;
    }

    function renderAskBubbleLetters(bubble, labels) {
      if (!bubble) return;
      bubble.textContent = '';
      labels.forEach((label, i) => {
        const span = document.createElement('span');
        span.className = 'gk-ask-opt-letter' + (i === 0 ? ' is-lit' : '');
        span.setAttribute('data-idx', String(i));
        span.appendChild(document.createTextNode(label));
        const q = document.createElement('em');
        q.className = 'gk-ask-q';
        q.textContent = '?';
        span.appendChild(q);
        bubble.appendChild(span);
      });
    }

    function syncAskQuestionStage(roleId) {
      const askRenderer = resolveWidgetSlotRenderer('ask-stage', 'ponder-stage');
      if (!cfg.enabled || cfg.askStageEnabled === false || askRenderer === 'native') {
        clearAskStage();
        return;
      }
      const panel = findActiveAskQuestionPanel();
      if (!panel) {
        clearAskStage();
        return;
      }

      const activeRole = ROLE_PALETTES[roleId] ? roleId : 'neon';
      const optList = resolveAskOptionList(panel);
      if (!optList || !optList.parentElement) return;
      const splitParent = optList.parentElement;

      let optItems = [...splitParent.querySelectorAll('label[data-testid="ask-question-option"]')];
      const writeInLabel = splitParent.querySelector('[data-testid="ask-question-writein"]')?.closest('label');
      if (writeInLabel && !optItems.includes(writeInLabel)) {
        optItems.push(writeInLabel);
      }
      if (optItems.length === 0) {
        optItems = [...optList.querySelectorAll('button, [role="radio"], [role="option"]')]
          .filter((b) => !/^(?:submit|skip|cancel|continue|提交|继续|跳过|取消)$/i.test((b.textContent || '').trim()));
      }
      optItems = optItems.slice(0, 6);

      const rawLabels = optItems.map((el, i) => {
        const badge = el.querySelector('[data-testid="ask-question-shortcut-badge"], [data-testid="ask-question-writein-shortcut-badge"]');
        const txt = (badge?.textContent || '').trim();
        return txt || 'ABCDEF'[i] || String(i + 1);
      });
      const optLabels = rawLabels.length >= 2 ? rawLabels : ['A', 'B'];
      askOptCount = optLabels.length;
      const labelsSig = optLabels.join('|');

      let headerRowSpan = false;
      for (const ch of [...splitParent.children]) {
        if (ch.classList?.contains('gk-ask-mascot-col')) continue;
        if (ch.querySelector?.('[data-testid="ask-question-header-text"]')) {
          ch.classList.add('gk-ask-header-span');
          headerRowSpan = true;
        } else {
          ch.classList?.remove('gk-ask-header-span');
        }
      }
      const rightCols = [...splitParent.children].filter((ch) => (
        ch.tagName !== 'STYLE' &&
        !ch.classList?.contains('gk-ask-mascot-col') &&
        !ch.classList?.contains('gk-ask-header-span')
      ));
      splitParent.style.setProperty('--gk-ask-row-start', headerRowSpan ? '2' : '1');
      splitParent.style.setProperty('--gk-ask-rows', String(Math.max(1, rightCols.length)));

      const existingMascot = splitParent.querySelector(':scope > .gk-ask-mascot-col');
      const needsRemount = (
        askStageRef !== panel ||
        askOptListRef !== optList ||
        askLabelsSig !== labelsSig ||
        !existingMascot
      );

      if (needsRemount) {
        if (askStageRef && askStageRef !== panel) {
          clearAskStage();
        }
        askStageRef = panel;
        askOptListRef = optList;
        askLabelsSig = labelsSig;
        askHoveredIdx = -1;
        askLitIdx = 0;

        panel.setAttribute('data-gk-ask-stage', '1');
        splitParent.classList.add('gk-ask-split-row');
        optList.classList.add('gk-ask-options-col');

        let mascotCol = existingMascot;
        if (!mascotCol) {
          mascotCol = document.createElement('div');
          mascotCol.className = 'gk-ask-mascot-col';
          mascotCol.innerHTML = '<div class="gk-ask-thought-bubble"></div><img class="gk-ask-ponder-img" alt="pondering" />';
          splitParent.insertBefore(mascotCol, optList);
        }
        const bubble = mascotCol.querySelector('.gk-ask-thought-bubble');
        renderAskBubbleLetters(bubble, optLabels);
        updateAskBubbleLit(bubble, askOptCount);

        if (askHoverCtrl) {
          try {
            (askStageRef || panel)?.querySelectorAll?.('[data-gk-ask-hover]').forEach((el) => {
              delete el.dataset.gkAskHover;
            });
          } catch {}
          try { askHoverCtrl.abort(); } catch {}
        }
        optItems.forEach((btn) => {
          if (btn?.dataset?.gkAskHover) delete btn.dataset.gkAskHover;
        });
        askHoverCtrl = typeof AbortController === 'function' ? new AbortController() : null;
        const hoverOpts = askHoverCtrl ? { signal: askHoverCtrl.signal } : undefined;
        optItems.forEach((btn, idx) => {
          btn.dataset.gkAskIdx = String(idx);
          if (btn.dataset.gkAskHover === '1') return;
          btn.dataset.gkAskHover = '1';
          btn.addEventListener('mouseenter', () => {
            askHoveredIdx = Number(btn.dataset.gkAskIdx ?? -1);
            updateAskBubbleLit(askStageRef?.querySelector('.gk-ask-thought-bubble'), askOptCount);
          }, hoverOpts);
          btn.addEventListener('mouseleave', () => {
            askHoveredIdx = -1;
            updateAskBubbleLit(askStageRef?.querySelector('.gk-ask-thought-bubble'), askOptCount);
          }, hoverOpts);
          btn.addEventListener('focusin', () => {
            const nextIdx = Number(btn.dataset.gkAskIdx ?? -1);
            if (nextIdx >= 0) {
              askLitIdx = nextIdx;
              updateAskBubbleLit(askStageRef?.querySelector('.gk-ask-thought-bubble'), askOptCount);
            }
          }, hoverOpts);
        });

        if (!askRouletteTimer) {
          askRouletteTimer = setInterval(() => {
            if (!askStageRef || !askStageRef.isConnected) {
              clearAskStage();
              return;
            }
            if (askHoveredIdx < 0 && getMotionEnabled()) {
              askLitIdx = (askLitIdx + 1) % Math.max(1, askOptCount);
              updateAskBubbleLit(askStageRef.querySelector('.gk-ask-thought-bubble'), askOptCount);
            }
          }, 950);
        }
      }

      const img = panel.querySelector('img.gk-ask-ponder-img');
      if (img) {
        const spriteQ = getSpriteQuality();
        const ponderUrl = \`\${ctx.server}/gemineko-sprites/\${activeRole}-ponder.png?q=\${spriteQ}\${getSkinSuffix()}&v=0.9.0\`;
        const askingUrl = \`\${ctx.server}/gemineko-sprites/\${activeRole}-asking.png?q=\${spriteQ}\${getSkinSuffix()}&v=0.9.0\`;
        if (img.dataset.gkErrBound !== '1') {
          img.dataset.gkErrBound = '1';
          img.addEventListener('error', () => {
            if (img.dataset.gkFb === '2') return;
            if (img.dataset.gkFb === '1') {
              img.dataset.gkFb = '2';
              img.src = \`\${ctx.server}/gemineko-sprites/\${activeRole}-thinking.png?q=\${getSpriteQuality()}&v=0.7.10\`;
            } else {
              img.dataset.gkFb = '1';
              img.src = askingUrl;
            }
          });
        }
        if (img.getAttribute('data-src') !== ponderUrl) {
          img.dataset.gkFb = '0';
          img.setAttribute('data-src', ponderUrl);
          img.src = ponderUrl;
        }
      }
    }

    function resolveHomeStageMountTarget(inputBox) {
      let anchorEl = inputBox;
      let targetParent = inputBox?.parentElement || null;
      for (let step = 0; step < 3 && targetParent; step++) {
        const cs = getComputedStyle(targetParent);
        const isRowFlex = /flex/i.test(cs.display || '') && /^row/i.test(cs.flexDirection || '');
        if (!isRowFlex) {
          return { targetParent, anchorEl };
        }
        const nextParent = targetParent.parentElement;
        if (!nextParent || !nextParent.closest('.agy-home')) break;
        anchorEl = targetParent;
        targetParent = nextParent;
      }
      if (targetParent) {
        const cs = getComputedStyle(targetParent);
        const isRowFlex = /flex/i.test(cs.display || '') && /^row/i.test(cs.flexDirection || '');
        if (!isRowFlex) {
          return { targetParent, anchorEl };
        }
      }
      return null;
    }

    function syncHomeStage() {
      const hasTurns = document.querySelectorAll('[data-testid="user-input-step"], [data-testid="user-message-bubble"]').length > 0;
      const homeEl = document.querySelector('.agy-home, [data-testid="home-greeting"]');
      const convEl = document.querySelector('[data-testid="conversation-view"]');
      const inputBox = document.getElementById('antigravity.agentSidePanelInputBox');
      const isHomeView = Boolean(
        cfg.enabled &&
        !hasTurns &&
        (homeEl || (!convEl && inputBox && inputBox.getBoundingClientRect().top < window.innerHeight * 0.72))
      );

      let stage = document.getElementById(HOME_STAGE_ID);
      if (!isHomeView || !inputBox) {
        if (stage) stage.remove();
        closeHomeRightWorkshop(true);
        return;
      }
      const mountTarget = resolveHomeStageMountTarget(inputBox);
      if (!mountTarget) {
        if (stage) stage.remove();
        return;
      }
      const { targetParent, anchorEl } = mountTarget;
      // 切入空白首页舞台时立刻清理上一个会话残留的收工贴纸，防止压盖迎宾面板
      window.__GEMINEKO_MEME_API__?.dismissFinishSticker?.();

      const hsRenderer = resolveWidgetSlotRenderer('home-stage', 'five-cats');
      const isNativeBar = hsRenderer === 'native';

      // 当在完整立绘舞台与极简轻入口条之间切换时，重置 DOM 结构确保零残影
      if (stage && stage.classList.contains('is-native-bar') !== isNativeBar) {
        stage.remove();
        stage = null;
      }

      if (isNativeBar) {
        if (!stage) {
          stage = document.createElement('div');
          stage.id = HOME_STAGE_ID;
          stage.className = 'is-native-bar';
          stage.setAttribute('data-gk-hs-mode', 'native');
          stage.innerHTML = \`
            <button type="button" class="gk-home-theme-btn" title="基米窝主题与汉化快切">🎨 快切</button>
            <button type="button" class="gk-home-store-btn" title="打开主题商店、精细工坊与设置">🏪 主题商店</button>
            <button type="button" class="gk-home-widgets-btn" title="在控件商店重新启用或混搭哈基米立绘">🧩 控件商店</button>
          \`;
          stage.addEventListener('click', (e) => {
            const widgetsBtn = e.target.closest('.gk-home-widgets-btn');
            if (widgetsBtn) {
              e.stopPropagation();
              openNativeSidecarWorkshop('widgets');
              return;
            }
            const storeBtn = e.target.closest('.gk-home-store-btn');
            if (storeBtn) {
              e.stopPropagation();
              openNativeSidecarWorkshop('store');
              return;
            }
            const themeBtn = e.target.closest('.gk-home-theme-btn');
            if (themeBtn) {
              e.stopPropagation();
              toggleMiniBar(themeBtn);
            }
          });
          targetParent.insertBefore(stage, anchorEl.nextSibling);
        } else if (stage.parentElement !== targetParent || stage.previousElementSibling !== anchorEl) {
          targetParent.insertBefore(stage, anchorEl.nextSibling);
        }
        return;
      }

      if (!stage) {
        stage = document.createElement('div');
        stage.id = HOME_STAGE_ID;
        stage.setAttribute('data-gk-hs-mode', hsRenderer);
        stage.innerHTML = \`
          <div class="gk-home-stage-head">
            <div class="gk-home-stage-sub">✦ 欢迎回到基米窝 · 5 位哈基米已就位 ✦</div>
            <div class="gk-home-head-actions">
              <button type="button" class="gk-home-theme-btn" title="基米窝主题与汉化快切">🎨 快切</button>
              <button type="button" class="gk-home-store-btn" title="打开主题商店、精细工坊、控件商店与全部设置">🏪 主题商店 / 设置</button>
            </div>
          </div>
          <div class="gk-home-cast">
            \${HOME_ROLES.map((r) => \`
              <button type="button" class="gk-home-actor" data-home-role="\${r.id}" title="\${r.tip}">
                <img src="\${ctx.server}/gemineko-sprites/\${r.sprite}?q=\${getSpriteQuality()}&v=0.7.10" alt="\${r.name}" />
                <span>\${r.name}</span>
              </button>
            \`).join('')}
          </div>
          <div class="gk-home-brand-foot"></div>
        \`;
        stage.querySelectorAll('img').forEach((img, idx) => {
          const rId = HOME_ROLES[idx]?.id || 'neon';
          img.addEventListener('error', () => {
            if (img.dataset.gkFallback === '1') return;
            img.dataset.gkFallback = '1';
            img.src = \`\${ctx.server}/gemineko-sprites/\${rId}-thinking.png?q=\${getSpriteQuality()}&v=0.7.10\`;
          });
        });
        stage.addEventListener('click', (e) => {
          if (e.target.closest('.gk-home-brand-foot a')) return;
          const storeBtn = e.target.closest('.gk-home-store-btn');
          if (storeBtn) {
            e.stopPropagation();
            openNativeSidecarWorkshop('store');
            return;
          }
          const themeBtn = e.target.closest('.gk-home-theme-btn');
          if (themeBtn) {
            e.stopPropagation();
            toggleMiniBar(themeBtn);
            return;
          }
          const btn = e.target.closest('[data-home-role]');
          if (!btn) return;
          const rId = btn.getAttribute('data-home-role') || 'neon';
          const actors = [...stage.querySelectorAll('.gk-home-actor')];
          const idx = Math.max(0, actors.indexOf(btn));
          if (window.__GEMINEKO_EGG_API__?.onHomeStageActorClick) {
            window.__GEMINEKO_EGG_API__.onHomeStageActorClick(rId, idx, e.clientX, e.clientY, btn);
            return;
          }
          onDockPoke(rId, e.clientX, e.clientY, btn);
        });
        targetParent.insertBefore(stage, anchorEl);
      } else {
        if (stage.getAttribute('data-gk-hs-mode') !== hsRenderer) {
          stage.setAttribute('data-gk-hs-mode', hsRenderer);
        }
        if (stage.parentElement !== targetParent || stage.nextElementSibling !== anchorEl) {
          targetParent.insertBefore(stage, anchorEl);
        }
      }
      const homeQ = getSpriteQuality();
      stage.querySelectorAll('.gk-home-actor').forEach((btn, idx) => {
        const r = HOME_ROLES[idx];
        const im = btn.querySelector('img');
        if (r && im) {
          const nextUrl = \`\${ctx.server}/gemineko-sprites/\${r.sprite}?q=\${homeQ}\${getSkinSuffix()}&v=0.9.0\`;
          if (im.getAttribute('data-qsrc') !== nextUrl) {
            im.setAttribute('data-qsrc', nextUrl);
            if (im.src !== nextUrl) im.src = nextUrl;
          }
        }
      });

      const foot = stage.querySelector('.gk-home-brand-foot');
      if (foot) {
        const activePack = cfg.activeThemePack && cfg.activeThemePack.id !== 'official-gemineko' ? cfg.activeThemePack : null;
        foot.textContent = '';
        const txtSpan = document.createElement('span');
        txtSpan.textContent = activePack
          ? \`✦ Powered by \${BRAND.engineName} · by \${BRAND.author.name} · 当前主题：\${activePack.name} (\${activePack.author?.name || 'Community'})\`
          : \`✦ Powered by \${BRAND.engineName} · by \${BRAND.author.name}\`;
        const link = document.createElement('a');
        link.href = BRAND.repoUrl;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.textContent = '⭐ GitHub';
        foot.appendChild(txtSpan);
        foot.appendChild(link);
      }
    }
`;
}
