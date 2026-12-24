/**
 * @file 宿主主题运行时交互事件、原生菜单桥接与工坊直开片段
 * 负责事件上报、配置持久化、摸头彩蛋、脱敏按钮、迷你控制栏、Sidecar 桥接与原生菜单直开。
 */

export function getThemeBridgeInteractionsSnippet() {
  return `    function postEvent(payload) {
      fetch(\`\${ctx.server}/api/theme/event\`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Sidecar-Token': ctx.token,
        },
        body: JSON.stringify(payload),
      }).catch(() => {});
    }

    function persistPatch(patch) {
      if (patch?.typography && typeof patch.typography === 'object') {
        writeHostLocalTypo(patch.typography);
      }
      if (patch?.dock && typeof patch.dock === 'object') {
        writeHostDockCfg(patch.dock);
      }
      if (patch?.spriteQuality) {
        writeHostSpriteQ(patch.spriteQuality);
      }
      const optimisticTypo = patch?.typography || readHostLocalTypo();
      const optimisticDock = patch?.dock ? writeHostDockCfg(patch.dock) : readHostDockCfg();
      const optimisticQ = normSpriteQ(patch?.spriteQuality) || readHostSpriteQ();
      fetch(\`\${ctx.server}/api/theme/config\`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Sidecar-Token': ctx.token,
        },
        body: JSON.stringify(patch),
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d?.config) {
            let nextCfg = d.config.typography || !optimisticTypo
              ? d.config
              : { ...d.config, typography: optimisticTypo };
            if (!nextCfg.dock && optimisticDock) {
              nextCfg = { ...nextCfg, dock: optimisticDock };
            }
            if (!normSpriteQ(nextCfg.spriteQuality) && optimisticQ) {
              nextCfg = { ...nextCfg, spriteQuality: optimisticQ };
            }
            applyConfig(nextCfg);
          }
        })
        .catch(() => {});
    }

    function patchDockConfig(dockPatch, opts = null) {
      if (stopped) return null;
      const curDock = getDockConfig();
      const mergedInput = dockPatch && typeof dockPatch === 'object'
        ? { ...curDock, ...dockPatch }
        : curDock;
      const nextDock = writeHostDockCfg(mergedInput) || normDockCfg(mergedInput, curDock);
      applyConfig({ ...cfg, dock: nextDock });
      if (!opts || opts.persist !== false) {
        persistPatch({ dock: nextDock });
      }
      try {
        window.dispatchEvent(new CustomEvent('gemineko:dock-config-updated', { detail: nextDock }));
      } catch {}
      if (!opts || opts.skipDockApiSync !== true) {
        try { window.__GEMINEKO_DOCK_API__?.syncPosition?.(); } catch {}
      }
      return nextDock;
    }

    if (typeof window !== 'undefined') {
      window.__GEMINEKO_DOCK_CONFIG_BRIDGE__ = {
        patchDock: (dockPatch, opts) => patchDockConfig(dockPatch, opts),
        getDock: () => getDockConfig(),
      };
    }

    function onDockPoke(role, clientX, clientY, anchorEl = null) {
      const r = ROLE_PALETTES[role] ? role : 'neon';
      const pts = addIntimacy(r);
      const dockEl = document.getElementById(ctx.dockId);
      const isSpinoActive = Boolean(dockEl && dockEl.classList.contains('gk-egg-spino-active'));

      const now = Date.now();
      pokeTimestamps = pokeTimestamps.filter((t) => now - t <= 3000);
      pokeTimestamps.push(now);
      const willParadeBurst = pokeTimestamps.length >= 5 && cfg.linkages?.pokeBurst !== false;

      if (anchorEl && cfg.enabled !== false && !cfg.focusMode && !isSpinoActive) {
        try {
          anchorEl.classList.remove('gk-headpat-squish');
          void anchorEl.offsetWidth;
          anchorEl.classList.add('gk-headpat-squish');
          setTimeout(() => {
            try { anchorEl.classList.remove('gk-headpat-squish'); } catch {}
          }, 340);
        } catch {}
      }

      const patRes = window.__geminekoVoice?.playHeadpat?.(r, {
        isSpinosaurusActive: isSpinoActive,
        isParadeBurst: willParadeBurst,
      });

      const lines = ROLE_POKE_LINES[r] || ROLE_POKE_LINES.neon;
      const line = (!isSpinoActive && patRes?.subtitle) ? patRes.subtitle : lines[pts % lines.length];
      showSpeechBubble(\`\${line}（亲密值 \${pts}）\`, 2600, { el: anchorEl, x: clientX, y: clientY, role: r });
      window.__geminekoVoice?.reportEvent?.({ type: 'intimacy', delta: 1 });

      if (willParadeBurst) {
        pokeTimestamps = [];
        triggerHiveParadeBurst(r, 'host');
      } else {
        spawnStardust(clientX, clientY, 12, 'confetti', r);
      }
    }

    function onActivityUpdate(activity) {
      if (stopped || !activity) return;
      const effectiveRole = resolveActiveRoleId(activity);
      const isActive = Boolean(activity.active);
      if (effectiveRole !== lastAppliedRole || isActive !== lastAppliedActive) {
        applyThemeDom(activity, { activityOnly: true });
      } else if (cfg.enabled) {
        syncCornerWatermark(activity, effectiveRole);
        syncComposerBreath(activity);
      }

      const nextRole = activity.role || 'neon';
      if (lastRole && nextRole !== lastRole) {
        triggerAuroraSweep(nextRole);
      }
      lastRole = nextRole;

      if (isActive && !lastActive) {
        activeSinceMs = Date.now();
      } else if (!isActive && lastActive) {
        const elapsed = Date.now() - activeSinceMs;
        if (
          elapsed >= 4000 &&
          !activity.hasError &&
          cfg.enabled &&
          cfg.linkages?.taskFinishConfetti !== false &&
          activity.turnCompletedAt !== lastTurnSig
        ) {
          lastTurnSig = activity.turnCompletedAt || String(Date.now());
          const homeStageEl = document.getElementById(HOME_STAGE_ID);
          const homeRect = homeStageEl && homeStageEl.isConnected ? homeStageEl.getBoundingClientRect() : null;
          const isHomeVisible = Boolean(homeRect && homeRect.width > 40 && homeRect.height > 20);
          const askStageEl = document.querySelector('[data-gk-ask-stage="1"]');
          const isAskVisible = Boolean(askStageEl && askStageEl.isConnected && askStageEl.offsetHeight > 40);
          const hasConvTurns = document.querySelectorAll('[data-testid="agent-response"], [data-testid="planner-response-text"], [data-testid="user-input-step"], [data-testid="user-message-bubble"]').length > 0;
          if (isHomeVisible || isAskVisible || !hasConvTurns) {
            window.__GEMINEKO_MEME_API__?.dismissFinishSticker?.();
          } else {
            const dock = document.getElementById(ctx.dockId);
            const dr = dock && !dock.classList.contains('is-hidden') ? dock.getBoundingClientRect() : null;
            const rect = dr && dr.width > 0 ? dr : { left: window.innerWidth * 0.4, top: window.innerHeight - 120 };
            spawnStardust(rect.left + 80, rect.top, 20, 'confetti');
            if (cfg.memes?.enabled !== false && cfg.memes?.autoFinishSticker !== false) {
              ctx.onLongTaskFinished?.(nextRole);
            }
          }
        }
      }
      lastActive = isActive;

      if (
        activity.hasError &&
        activity.errorSeq &&
        activity.errorSeq !== lastErrorSeq &&
        cfg.enabled &&
        cfg.linkages?.errorHissShake !== false
      ) {
        lastErrorSeq = activity.errorSeq;
        const dock = document.getElementById(ctx.dockId);
        if (dock) {
          dock.classList.remove('gk-hiss-shake');
          void dock.offsetWidth;
          dock.classList.add('gk-hiss-shake');
        }
        showSpeechBubble('嘶哈——检测到工具报错啦，快来一起排查喵💢', 3200);
      }
    }

    const PRIVACY_EYE_OPEN_SVG = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.2 12s3.6-6.5 9.8-6.5 9.8 6.5 9.8 6.5-3.6 6.5-9.8 6.5S2.2 12 2.2 12Z"/><circle cx="12" cy="12" r="2.8"/></svg>';
    const PRIVACY_EYE_MASK_SVG = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5.5c6.2 0 9.8 6.5 9.8 6.5a16.8 16.8 0 0 1-3.32 4.1"/><path d="M6.61 6.61A13.5 13.5 0 0 0 2.2 12s3.6 6.5 9.8 6.5a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2.5" y1="2.5" x2="21.5" y2="21.5"/></svg>';
    const PRIVACY_FOLDER_SVG = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/></svg>';
    const PRIVACY_FILTER_SVG = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="3 5 21 5 14 13 14 19 10 21 10 13 3 5"/></svg>';
    const PRIVACY_REFRESH_SVG = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 11a8 8 0 0 0-14.5-4.7L3 9"/><polyline points="3 4 3 9 8 9"/><path d="M4 13a8 8 0 0 0 14.5 4.7L21 15"/><polyline points="21 20 21 15 16 15"/></svg>';

    function resolvePrivacyShowcaseLang() {
      const mode = String(cfg?.i18n?.mode || 'auto').toLowerCase();
      if (mode === 'off') return 'en';
      if (mode === 'zh') return 'zh';
      return 'neko';
    }

    function buildPrivacyShowcaseData(lang) {
      if (lang === 'en') {
        return {
          sectionTitle: 'Workspaces',
          moreLabel: 'See less',
          groups: [
            {
              name: 'gemineko-studio',
              more: true,
              rows: [
                { id: 'ps-1', title: 'Aurora Palette & Glass Layers', selected: true, star: true },
                { id: 'ps-2', title: 'Sidebar Blur & Contrast Tuning', time: '4m' },
                { id: 'ps-3', title: 'Light Cream Theme Typography', time: '21m' },
                { id: 'ps-4', title: 'Spring Motion Curve Polish', time: '1h' },
                { id: 'ps-5', title: 'Retina SVG Icon Alignment', time: '3h' },
              ],
            },
            {
              name: 'starlight-canvas',
              rows: [
                { id: 'ps-6', title: 'Fluid Refraction Shader Lab', spinning: true, star: true },
                { id: 'ps-7', title: 'Dual-Theme Token Generator', time: '1d' },
                { id: 'ps-8', title: 'Reduced Motion Accessibility', time: '2d' },
              ],
            },
            {
              name: 'nebula-notes',
              rows: [
                { id: 'ps-9', title: 'Tag Search Index Refactor', time: '3d' },
                { id: 'ps-10', title: 'Markdown Preview Card Styling', time: '5d' },
              ],
            },
            {
              name: 'playground',
              rows: [
                { id: 'ps-11', title: 'WebAudio Chime Synthesizer', time: '6d' },
                { id: 'ps-12', title: 'Minimal Pomodoro Widget', time: '1w' },
              ],
            },
          ],
        };
      }
      return {
        sectionTitle: lang === 'zh' ? '工作区' : '猫窝项目',
        moreLabel: '收起',
        groups: [
          {
            name: 'gemineko-studio',
            more: true,
            rows: [
              { id: 'ps-1', title: '星穹极光主题调色与微光层', selected: true, star: true },
              { id: 'ps-2', title: '侧栏毛玻璃层次与质感调优', time: '4分钟前' },
              { id: 'ps-3', title: '浅色奶油纸排版对比度校对', time: '21分钟前' },
              { id: 'ps-4', title: '弹窗微交互缓动曲线打磨', time: '1小时前' },
              { id: 'ps-5', title: '图标矢量规范与高分屏适配', time: '3小时前' },
            ],
          },
          {
            name: 'starlight-canvas',
            rows: [
              { id: 'ps-6', title: '流体折射着色器参数实验', spinning: true, star: true },
              { id: 'ps-7', title: '深浅双主题色阶自动化脚本', time: '昨天' },
              { id: 'ps-8', title: '动画帧率降级与无障碍适配', time: '2天前' },
            ],
          },
          {
            name: 'nebula-notes',
            rows: [
              { id: 'ps-9', title: '本地知识库标签检索重构', time: '3天前' },
              { id: 'ps-10', title: 'Markdown 预览卡片样式美化', time: '5天前' },
            ],
          },
          {
            name: 'playground',
            rows: [
              { id: 'ps-11', title: '轻音效 WebAudio 合成原型', time: '6天前' },
              { id: 'ps-12', title: '极简番茄钟桌面小组件', time: '1周前' },
            ],
          },
        ],
      };
    }

    function escPrivacyHtml(str) {
      return String(str == null ? '' : str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
    }

    function renderPrivacyShowcaseMarkup(lang) {
      const data = buildPrivacyShowcaseData(lang);
      const parts = [
        '<div class="gk-ps-sec">',
        '<span class="gk-ps-sec-title"><span class="gk-ps-sec-bar"></span><span>' + escPrivacyHtml(data.sectionTitle) + '</span></span>',
        '<span class="gk-ps-sec-icons" aria-hidden="true">' + PRIVACY_FILTER_SVG + PRIVACY_REFRESH_SVG + '</span>',
        '</div>',
      ];
      for (const grp of data.groups) {
        parts.push('<div class="gk-ps-group">');
        parts.push(
          '<button type="button" class="gk-ps-proj" aria-expanded="true">'
          + PRIVACY_FOLDER_SVG
          + '<span class="gk-ps-proj-name">' + escPrivacyHtml(grp.name) + '</span>'
          + '</button>'
        );
        parts.push('<div class="gk-ps-collapse"><div class="gk-ps-list">');
        for (const row of grp.rows) {
          const cls = ['gk-ps-row'];
          if (row.selected) cls.push('is-selected');
          if (row.spinning) cls.push('is-spinning');
          const rightPart = row.star
            ? '<span class="gk-ps-row-star" aria-hidden="true">✦</span>'
            : (row.time ? '<span class="gk-ps-row-time">' + escPrivacyHtml(row.time) + '</span>' : '');
          parts.push(
            '<button type="button" class="' + cls.join(' ') + '" data-ps-row="' + escPrivacyHtml(row.id) + '"'
            + (row.selected ? ' data-selected="true"' : '') + '>'
            + '<span class="gk-ps-row-title">' + escPrivacyHtml(row.title) + '</span>'
            + rightPart
            + '</button>'
          );
        }
        if (grp.more) {
          parts.push('<div class="gk-ps-more">' + escPrivacyHtml(data.moreLabel) + '</div>');
        }
        parts.push('</div></div></div>');
      }
      return parts.join('');
    }

    function syncPrivacyWsShowcase(sbRoot) {
      let el = document.getElementById(PRIVACY_WS_SHOWCASE_ID);
      if (!cfg.enabled) {
        if (el) el.remove();
        return;
      }
      if (!cfg.privacyHideWorkspaces) {
        if (el) {
          el.classList.remove('is-visible');
          el.style.display = 'none';
        }
        return;
      }
      const sb = sbRoot || document.querySelector('aside.bg-sidebar, div.h-full.bg-sidebar');
      const sbRect = sb?.getBoundingClientRect?.();
      if (!sb || !sbRect || sbRect.width < 110 || sbRect.height < 160) {
        if (el) {
          el.classList.remove('is-visible');
          el.style.display = 'none';
        }
        return;
      }
      let navBottom = 0;
      const topNavs = sb.querySelectorAll?.('[data-testid="new-conversation-button"], [data-testid="automations-button"], [data-testid="app-icon-new-conversation-button"], [data-gk-sb-nav-btn="1"]') || [];
      for (const nav of topNavs) {
        if (nav.matches?.('[data-testid="settings-button"]')) continue;
        const r = nav.getBoundingClientRect?.();
        if (!r || r.height < 14) continue;
        if (r.bottom > sbRect.top + 20 && r.bottom < sbRect.bottom - 80 && r.bottom > navBottom) {
          navBottom = r.bottom;
        }
      }
      let secTop = Infinity;
      const wsAnchors = sb.querySelectorAll?.('[data-testid="section-header"], [data-gk-privacy-ws-scroll="1"]') || [];
      for (const node of wsAnchors) {
        const r = node.getBoundingClientRect?.();
        if (!r || r.height < 10) continue;
        if (r.top >= sbRect.top + 36 && r.top < sbRect.bottom - 80 && r.top < secTop) {
          secTop = r.top;
        }
      }
      let topY = Math.round(sbRect.top + 148);
      if (Number.isFinite(secTop) && (!navBottom || secTop >= navBottom - 4)) {
        topY = Math.round(secTop);
      } else if (navBottom > 0) {
        topY = Math.round(navBottom + 8);
      }
      const setBtn = sb.querySelector?.('[data-testid="settings-button"]') || document.querySelector('[data-testid="settings-button"]');
      const setRect = setBtn?.getBoundingClientRect?.();
      const bottomY = (setRect && setRect.top > topY + 60 && setRect.top <= sbRect.bottom + 8)
        ? Math.round(setRect.top - 4)
        : Math.round(sbRect.bottom - 48);
      const availH = bottomY - topY;
      if (availH < 64) {
        if (el) {
          el.classList.remove('is-visible');
          el.style.display = 'none';
        }
        return;
      }
      if (!el) {
        el = document.createElement('div');
        el.id = PRIVACY_WS_SHOWCASE_ID;
        el.setAttribute('data-gemineko-own', '1');
        el.setAttribute('aria-label', '脱敏演示工作区列表');
        el.addEventListener('click', (ev) => {
          const projBtn = ev.target?.closest?.('.gk-ps-proj');
          if (projBtn) {
            const grp = projBtn.closest('.gk-ps-group');
            if (grp) {
              const nextCollapsed = !grp.classList.contains('is-collapsed');
              grp.classList.toggle('is-collapsed', nextCollapsed);
              projBtn.setAttribute('aria-expanded', nextCollapsed ? 'false' : 'true');
            }
            return;
          }
          const rowBtn = ev.target?.closest?.('.gk-ps-row');
          if (rowBtn) {
            el.querySelectorAll('.gk-ps-row.is-selected').forEach((n) => {
              n.classList.remove('is-selected');
              n.removeAttribute('data-selected');
            });
            rowBtn.classList.add('is-selected');
            rowBtn.setAttribute('data-selected', 'true');
          }
        });
        document.body?.appendChild(el);
      }
      const lang = resolvePrivacyShowcaseLang();
      if (el.getAttribute('data-gk-ps-lang') !== lang) {
        el.setAttribute('data-gk-ps-lang', lang);
        el.innerHTML = renderPrivacyShowcaseMarkup(lang);
      }
      el.style.left = Math.round(sbRect.left) + 'px';
      el.style.top = topY + 'px';
      el.style.width = Math.round(sbRect.width) + 'px';
      el.style.height = availH + 'px';
      el.style.display = 'flex';
      el.classList.add('is-visible');
    }

    function togglePrivacyHideWorkspaces() {
      const next = !Boolean(cfg.privacyHideWorkspaces);
      writeHostPrivacyWs(next);
      applyConfig({ ...cfg, privacyHideWorkspaces: next });
      persistPatch({ privacyHideWorkspaces: next });
    }

    function syncPrivacyWsHoverButton(sbRoot) {
      let btn = document.getElementById(PRIVACY_WS_BTN_ID);
      if (!cfg.enabled) {
        if (btn) btn.remove();
        syncPrivacyWsShowcase(sbRoot);
        return;
      }
      const sb = sbRoot || document.querySelector('aside.bg-sidebar, div.h-full.bg-sidebar');
      const setBtn = sb?.querySelector?.('[data-testid="settings-button"]') || document.querySelector('[data-testid="settings-button"]');
      const rect = setBtn?.getBoundingClientRect?.();
      if (!sb || !rect || rect.width < 40 || rect.height < 16) {
        if (btn) btn.style.display = 'none';
        syncPrivacyWsShowcase(sb);
        return;
      }
      if (!btn) {
        btn = document.createElement('button');
        btn.id = PRIVACY_WS_BTN_ID;
        btn.type = 'button';
        btn.setAttribute('data-gemineko-own', '1');
        btn.addEventListener('click', (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          togglePrivacyHideWorkspaces();
        });
        document.body?.appendChild(btn);
      }
      const masked = Boolean(cfg.privacyHideWorkspaces);
      const nextState = masked ? 'masked' : 'normal';
      btn.style.display = 'inline-flex';
      if (btn.getAttribute('data-gk-privacy-state') !== nextState) {
        btn.setAttribute('data-gk-privacy-state', nextState);
        btn.innerHTML = masked ? PRIVACY_EYE_MASK_SVG : PRIVACY_EYE_OPEN_SVG;
      }
      btn.setAttribute('aria-pressed', masked ? 'true' : 'false');
      btn.setAttribute('aria-label', masked ? '退出脱敏演示模式' : '开启侧边栏脱敏演示模式');
      btn.title = masked
        ? '脱敏演示中（已替换为假工作区与会话）· 点击恢复真实列表（快捷键 Alt+Shift+H）'
        : '一键脱敏（替换为演示工作区与假会话，方便截图晒主题 · 快捷键 Alt+Shift+H）';
      btn.classList.toggle('is-active', masked);
      btn.style.left = Math.max(8, Math.round(rect.right - 30)) + 'px';
      btn.style.top = Math.max(8, Math.round(rect.top + (rect.height - 26) / 2)) + 'px';
      syncPrivacyWsShowcase(sb);
    }

    function ensureMiniBar() {
      let bar = document.getElementById(MINI_BAR_ID);
      if (bar) return bar;
      bar = document.createElement('div');
      bar.id = MINI_BAR_ID;
      bar.innerHTML = \`
        <div style="display:flex;justify-content:space-between;align-items:center;font-weight:700;gap:6px;">
          <span data-egg-rave-title="1" style="cursor:pointer;" title="连点三次试试？🎧">🎨 基米窝主题与汉化快切</span>
          <span style="display:inline-flex;align-items:center;gap:4px;">
            <button class="gk-mini-chip" data-act="open-widgets" title="在右侧《基米窝》打开控件商店与交互微调">🧩 控件商店 ↗</button>
            <button class="gk-mini-chip is-active" data-act="open-workshop" title="在右侧《基米窝》打开完整主题商店与全部设置">🏪 商店 ↗</button>
          </span>
        </div>
        <div class="gk-mini-label">基底配色：</div>
        <div class="gk-mini-row" data-group="presets">
          <button class="gk-mini-chip" data-preset="auto">跟随宿主</button>
          <button class="gk-mini-chip" data-preset="nebula-day">星云冷白</button>
          <button class="gk-mini-chip" data-preset="cream-paper">奶油暖纸</button>
          <button class="gk-mini-chip" data-preset="starry-nest">星空猫窝</button>
          <button class="gk-mini-chip" data-preset="carbon-obsidian">碳晶黑曜</button>
        </div>
        <div class="gk-mini-label">视觉模式：</div>
        <div class="gk-mini-row">
          <button class="gk-mini-chip" data-intensity="optical-neko">光学高定</button>
          <button class="gk-mini-chip" data-intensity="vivid">浓郁二次元</button>
          <button class="gk-mini-chip" data-intensity="minimal">极简专注</button>
        </div>
        <div class="gk-mini-label">反重力宿主汉化：</div>
        <div class="gk-mini-row">
          <button class="gk-mini-chip" data-i18n="auto">跟随系统</button>
          <button class="gk-mini-chip" data-i18n="neko-zh">哈基米萌系</button>
          <button class="gk-mini-chip" data-i18n="zh">标准中文</button>
          <button class="gk-mini-chip" data-i18n="off">English</button>
        </div>
        <div class="gk-mini-row" style="margin-top:4px;">
          <button class="gk-mini-chip" data-act="open-skins" title="在右侧《基米窝》切换角色立绘皮肤、壁纸与自定义替换">👗 换装/壁纸</button>
          <button class="gk-mini-chip" data-act="meme-picker">😸 表情库</button>
          <button class="gk-mini-chip" data-act="toggle-privacy-ws" title="一键替换为演示工作区与假会话，方便脱敏截图晒主题（快捷键 Alt+Shift+H）">🎭 脱敏演示</button>
          <button class="gk-mini-chip" data-act="toggle-dock-lock" title="锁定或解锁主窗口小猫挂件拖动位置">🔓 解锁</button>
          <button class="gk-mini-chip" data-act="reset-dock-pos" title="清除自定义拖动位置，归位到输入框默认停靠">↺ 归位</button>
          <button class="gk-mini-chip" data-act="toggle-focus">专注 0fps</button>
          <button class="gk-mini-chip" data-act="toggle-enabled">总开关</button>
        </div>
      \`;
      bar.addEventListener('click', (e) => {
        const btn = e.target.closest('button');
        if (!btn) return;
        const preset = btn.getAttribute('data-preset');
        const intensity = btn.getAttribute('data-intensity');
        const i18nMode = btn.getAttribute('data-i18n');
        const act = btn.getAttribute('data-act');
        if (preset) {
          applyConfig({ ...cfg, enabled: true, preset, activeThemePackId: 'official-gemineko', activeThemePack: null });
          persistPatch({ enabled: true, preset, activeThemePackId: 'official-gemineko' });
        } else if (intensity) {
          applyConfig({ ...cfg, enabled: true, themeIntensity: intensity });
          persistPatch({ enabled: true, themeIntensity: intensity });
        } else if (i18nMode) {
          const nextI18n = { ...(cfg.i18n || {}), mode: i18nMode };
          applyConfig({ ...cfg, i18n: nextI18n });
          persistPatch({ i18n: nextI18n });
        } else if (act === 'toggle-focus') {
          const next = !cfg.focusMode;
          applyConfig({ ...cfg, focusMode: next });
          persistPatch({ focusMode: next });
        } else if (act === 'toggle-privacy-ws') {
          togglePrivacyHideWorkspaces();
        } else if (act === 'toggle-dock-lock') {
          const curDock = getDockConfig();
          patchDockConfig({ locked: !curDock.locked });
        } else if (act === 'reset-dock-pos') {
          patchDockConfig({ position: null });
          if (bar.classList.contains('is-open')) {
            const dockBtn = document.querySelector('#' + ctx.dockId + ' .gk-dock-theme-btn');
            positionMiniBar(dockBtn);
          }
        } else if (act === 'toggle-enabled') {
          const next = !cfg.enabled;
          applyConfig({ ...cfg, enabled: next });
          persistPatch({ enabled: next });
        } else if (act === 'meme-picker') {
          bar.classList.remove('is-open');
          ctx.openMemePicker?.(bar);
        } else if (act === 'open-widgets') {
          bar.classList.remove('is-open');
          openNativeSidecarWorkshop('widgets');
        } else if (act === 'open-workshop') {
          bar.classList.remove('is-open');
          openNativeSidecarWorkshop('store');
        } else if (act === 'open-skins') {
          bar.classList.remove('is-open');
          openNativeSidecarWorkshop('widgets');
        }
      });
      bar.addEventListener('mouseenter', () => {
        cancelCloseMiniBar();
      });
      bar.addEventListener('mouseleave', () => {
        scheduleCloseMiniBar(260);
      });
      document.body?.appendChild(bar);
      return bar;
    }

    function positionMiniBar(anchorBtn) {
      const bar = document.getElementById(MINI_BAR_ID);
      if (!bar || !bar.classList.contains('is-open')) return;
      const vw = window.innerWidth || 1280;
      const vh = window.innerHeight || 800;
      const pad = 12;
      const gap = 10;
      const barW = Math.min(bar.offsetWidth || 308, Math.max(120, vw - pad * 2));
      const barH = Math.min(bar.offsetHeight || 220, Math.max(120, vh - pad * 2));
      const rawRect = anchorBtn && typeof anchorBtn.getBoundingClientRect === 'function'
        ? anchorBtn.getBoundingClientRect()
        : null;
      const hasValidRect = Boolean(rawRect && (rawRect.width > 0 || rawRect.height > 0));
      const r = hasValidRect
        ? rawRect
        : { left: 16, right: 320, top: vh - 100, bottom: vh - 76, width: 304, height: 24 };

      const anchorCenterX = (r.left + r.right) / 2;
      const spaceRightAlignLeft = vw - pad - r.left;
      const spaceLeftAlignRight = r.right - pad;
      let preferRight = getDockConfig().side === 'right' || anchorCenterX > vw / 2 || r.left + barW > vw - pad;
      if (preferRight && spaceLeftAlignRight < barW && spaceRightAlignLeft > spaceLeftAlignRight) {
        preferRight = false;
      } else if (!preferRight && spaceRightAlignLeft < barW && spaceLeftAlignRight > spaceRightAlignLeft) {
        preferRight = true;
      }
      const rawLeft = preferRight ? Math.round(r.right - barW) : Math.round(r.left);
      const left = Math.max(pad, Math.min(Math.max(pad, vw - barW - pad), rawLeft));

      const spaceAbove = r.top - pad - gap;
      const spaceBelow = vh - pad - gap - r.bottom;
      const placeBelow = spaceAbove < barH && (spaceBelow >= barH || spaceBelow > spaceAbove);
      const rawTop = placeBelow ? Math.round(r.bottom + gap) : Math.round(r.top - barH - gap);
      const top = Math.max(pad, Math.min(Math.max(pad, vh - barH - pad), rawTop));

      bar.style.left = left + 'px';
      bar.style.top = top + 'px';
    }

    function syncMiniBarState() {
      const bar = document.getElementById(MINI_BAR_ID);
      if (!bar) return;
      bar.querySelectorAll('[data-preset]').forEach((b) => {
        b.classList.toggle('is-active', cfg.enabled && b.getAttribute('data-preset') === cfg.preset);
      });
      bar.querySelectorAll('[data-intensity]').forEach((b) => {
        const curInt = cfg.themeIntensity === 'balanced' ? 'optical-neko' : (cfg.themeIntensity || 'optical-neko');
        b.classList.toggle('is-active', cfg.enabled && b.getAttribute('data-intensity') === curInt);
      });
      bar.querySelectorAll('[data-i18n]').forEach((b) => {
        b.classList.toggle('is-active', b.getAttribute('data-i18n') === (cfg.i18n?.mode || 'auto'));
      });
      const focusBtn = bar.querySelector('[data-act="toggle-focus"]');
      if (focusBtn) focusBtn.classList.toggle('is-active', Boolean(cfg.focusMode));
      const privBtn = bar.querySelector('[data-act="toggle-privacy-ws"]');
      if (privBtn) privBtn.classList.toggle('is-active', Boolean(cfg.privacyHideWorkspaces));
      const dockCfg = getDockConfig();
      const lockBtn = bar.querySelector('[data-act="toggle-dock-lock"]');
      if (lockBtn) {
        const isLocked = Boolean(dockCfg.locked);
        lockBtn.classList.toggle('is-active', isLocked);
        lockBtn.setAttribute('aria-pressed', isLocked ? 'true' : 'false');
        lockBtn.textContent = isLocked ? '🔒 锁定位置' : '🔓 解锁';
      }
      const resetBtn = bar.querySelector('[data-act="reset-dock-pos"]');
      if (resetBtn) {
        resetBtn.setAttribute('data-has-custom-pos', dockCfg.position ? '1' : '0');
        resetBtn.title = dockCfg.position
          ? '清除自定义拖动位置，归位到输入框默认停靠'
          : '当前已在默认停靠位置（点击可重新对齐）';
      }
      const enBtn = bar.querySelector('[data-act="toggle-enabled"]');
      if (enBtn) enBtn.classList.toggle('is-active', Boolean(cfg.enabled));
    }

    function isFirstRunHintSeen() {
      if (cfg?.onboarding?.firstRunHintSeen === true) return true;
      try {
        return localStorage.getItem(FIRST_RUN_HINT_KEY) === '1';
      } catch {
        return false;
      }
    }

    function syncFirstRunHintToBackendOnce() {
      if (cfg?.onboarding?.firstRunHintSeen === true) {
        syncedFirstRunHintToBackend = true;
        return;
      }
      cfg = {
        ...cfg,
        onboarding: {
          ...(cfg.onboarding && typeof cfg.onboarding === 'object' ? cfg.onboarding : {}),
          firstRunHintSeen: true,
        },
      };
      if (syncedFirstRunHintToBackend) return;
      syncedFirstRunHintToBackend = true;
      persistPatch({ onboarding: { firstRunHintSeen: true } });
    }

    function dismissFirstRunHint(persist = true) {
      if (firstRunHintTimer) {
        clearTimeout(firstRunHintTimer);
        firstRunHintTimer = 0;
      }
      if (firstRunAutoHideTimer) {
        clearTimeout(firstRunAutoHideTimer);
        firstRunAutoHideTimer = 0;
      }
      if (persist) {
        try { localStorage.setItem(FIRST_RUN_HINT_KEY, '1'); } catch {}
        syncFirstRunHintToBackendOnce();
      }
      const hint = document.getElementById(FIRST_RUN_HINT_ID);
      if (hint) hint.remove();
    }

    function maybeShowFirstRunHint() {
      if (stopped || !cfg.enabled || cfg.focusMode) return;
      if (isFirstRunHintSeen()) {
        if (cfg?.onboarding?.firstRunHintSeen !== true) {
          syncFirstRunHintToBackendOnce();
        }
        return;
      }
      if (document.getElementById(FIRST_RUN_HINT_ID)) return;
      if (firstRunHintTimer) clearTimeout(firstRunHintTimer);
      firstRunHintTimer = setTimeout(() => {
        firstRunHintTimer = 0;
        if (stopped || !cfg.enabled || cfg.focusMode) return;
        if (isFirstRunHintSeen()) {
          if (cfg?.onboarding?.firstRunHintSeen !== true) {
            syncFirstRunHintToBackendOnce();
          }
          return;
        }
        if (!document.querySelector('[data-testid="sidecar-iframe"]')) {
          const hint = document.createElement('div');
          hint.id = FIRST_RUN_HINT_ID;
          hint.innerHTML = '<div>✨ 点击旁边 <strong>🎨</strong> 可快切主题；右侧原生 <strong>《基米窝》</strong> 侧边栏内有完整<strong>主题商店</strong>、<strong>控件换装</strong>与全部设置喵～</div><div class="gk-hint-actions"><button type="button" class="gk-hint-btn is-primary" data-hint-act="open-store">🏪 展开商店与设置</button><button type="button" class="gk-hint-btn" data-hint-act="dismiss">知道了</button></div>';
          hint.addEventListener('click', (ev) => {
            const btn = ev.target.closest('button');
            if (!btn) return;
            const act = btn.getAttribute('data-hint-act');
            dismissFirstRunHint(true);
            if (act === 'open-store') {
              openNativeSidecarWorkshop('store');
            }
          });
          document.body?.appendChild(hint);

          const dockBtn = document.querySelector('#' + ctx.dockId + ' .gk-dock-theme-btn');
          const box = document.getElementById('antigravity.agentSidePanelInputBox');
          const anchorEl = dockBtn || box;
          const r = anchorEl?.getBoundingClientRect?.();
          const hw = hint.offsetWidth || 300;
          const hh = hint.offsetHeight || 96;
          if (r && r.width > 0 && r.height > 0) {
            const vw = window.innerWidth || 1280;
            const vh = window.innerHeight || 800;
            const left = Math.max(12, Math.min(Math.max(12, vw - hw - 12), Math.round(r.left)));
            const aboveTop = Math.round(r.top - hh - 12);
            const belowTop = Math.round(r.bottom + 12);
            const rawTop = (aboveTop < 16 && belowTop + hh <= vh - 16) ? belowTop : aboveTop;
            const top = Math.max(16, Math.min(Math.max(16, vh - hh - 16), rawTop));
            hint.style.left = left + 'px';
            hint.style.top = top + 'px';
          } else {
            hint.style.right = '20px';
            hint.style.bottom = '24px';
          }
          firstRunAutoHideTimer = setTimeout(() => dismissFirstRunHint(true), 14000);
        }
      }, 3200);
    }

    function dismissSidecarGuide() {
      if (sidecarGuideTimer) {
        clearTimeout(sidecarGuideTimer);
        sidecarGuideTimer = 0;
      }
      const g = document.getElementById(SIDECAR_GUIDE_ID);
      if (g) g.remove();
    }

    function buildSidecarFallbackUrl(tab = 'store') {
      if (!ctx.server) return '';
      const raw = String(ctx.server).trim();
      if (!raw) return '';
      try {
        const u = new URL(raw);
        u.pathname = '/';
        u.search = '?embed=workshop&tab=' + encodeURIComponent(String(tab || 'store'));
        if (ctx.token) {
          u.searchParams.set('token', String(ctx.token));
        }
        return u.toString();
      } catch {
        return raw;
      }
    }

    function showSidecarGuide(tab = 'store') {
      const fallbackUrl = buildSidecarFallbackUrl(tab);
      dismissSidecarGuide();
      const tabLabel = tab === 'widgets' ? '控件商店 / 换装' : (tab === 'workshop' ? '精细工坊' : '主题商店 / 设置');
      const guide = document.createElement('div');
      guide.id = SIDECAR_GUIDE_ID;
      const openBtnHtml = fallbackUrl
        ? '<button type="button" class="gk-guide-btn gk-guide-open-btn" data-guide-open-panel="1">在浏览器打开</button>'
        : '';
      guide.innerHTML =
        '<div>🏪 未能在当前视图自动打开原生 <strong>「Swarm / 基米窝」</strong> 面板（可点击右上角 <code>⋯</code> → <strong>猫窝插件 / Plugins</strong> → <strong>哈基米蜂巢</strong>，或重启 Antigravity 自动重解包恢复）。' +
        (fallbackUrl
          ? '若仍需独立窗口查看 <strong>' + tabLabel + '</strong>，可手动点击下方按钮：'
          : '请切换回对话/主页视图后再试，或从右上角插件菜单打开 <strong>「Gemineko Hive · 基米窝」</strong>（' + tabLabel + '）。') +
        '</div><div class="gk-guide-actions">' +
        openBtnHtml +
        '<button type="button" class="gk-guide-btn" data-guide-dismiss="1">知道了</button></div>';
      guide.addEventListener('click', (ev) => {
        if (ev.target?.closest?.('[data-guide-open-panel]')) {
          if (fallbackUrl) {
            try {
              window.open?.(fallbackUrl, '_blank', 'noopener');
            } catch {}
          }
          return;
        }
        if (ev.target?.closest?.('[data-guide-dismiss]')) {
          dismissSidecarGuide();
        }
      });
      document.body?.appendChild(guide);
      sidecarGuideTimer = setTimeout(() => dismissSidecarGuide(), 8000);
    }

    const UNIFIED_SWARM_TAB_RE = /^(?:Swarm|Gemineko\\s*Hive(?:\\s*[·•\\-]\\s*(?:基米窝|Swarm))?|基米窝(?:\\s*[·•\\-]\\s*Swarm)?|哈基米蜂巢(?:\\s*[·•\\-]\\s*Swarm)?)$/i;
    let pendingWorkshopTab = '';

    function stripUiPrefixSymbol(raw) {
      return String(raw || '').replace(/^[\\s✦💎🐝⚡✨🎮]+/, '').replace(/\\s+/g, ' ').trim();
    }

    function isNativeTabSelected(el) {
      if (!el) return false;
      return (
        el.getAttribute('aria-selected') === 'true' ||
        el.getAttribute('data-state') === 'active' ||
        el.getAttribute('data-active') === 'true' ||
        el.classList?.contains?.('active')
      );
    }

    function findGeminekoSidecarIframe() {
      let serverOrigin = '';
      try { if (ctx.server) serverOrigin = new URL(ctx.server).origin; } catch {}
      const frames = [...document.querySelectorAll('iframe[data-testid="sidecar-iframe"], [data-testid="sidecar-iframe-slot"] iframe')];
      const visibleFrames = [];
      for (const fr of frames) {
        const src = String(fr.getAttribute('src') || fr.src || '');
        if (!src) continue;
        const r = fr.getBoundingClientRect();
        if (r.width <= 80 || r.height <= 80) continue;
        try {
          if (serverOrigin && new URL(src, window.location.href).origin === serverOrigin) {
            return fr;
          }
        } catch {}
        visibleFrames.push(fr);
      }
      // 二合一模式：优先识别当前已激活的合体 Swarm / 基米窝标签页对应的原生 sidecar-iframe
      if (visibleFrames.length > 0) {
        const bySidecar = visibleFrames.find((fr) => {
          const slotId = String(fr.closest?.('[data-sidecar-id]')?.getAttribute?.('data-sidecar-id') || '');
          const src = String(fr.getAttribute('src') || fr.src || '');
          return slotId === 'swarm/swarm_board' || /swarm--swarm_board/i.test(src);
        });
        if (bySidecar) return bySidecar;
        const tabBtn = findNativeGeminekoTabButton();
        if (tabBtn && (isNativeTabSelected(tabBtn) || visibleFrames.length === 1)) {
          return visibleFrames[0];
        }
        const titled = visibleFrames.find((fr) => {
          const hay = [
            fr.getAttribute('title'),
            fr.getAttribute('name'),
            fr.getAttribute('src') || fr.src,
            fr.closest?.('[data-sidecar-id]')?.getAttribute?.('data-sidecar-id'),
          ].filter(Boolean).join(' ');
          return /swarm|gemineko|基米窝|哈基米蜂巢/i.test(hay);
        });
        if (titled) return titled;
      }
      return null;
    }

    function flashNativeSidecarContainer(iframe) {
      const target = iframe?.closest?.('[data-testid="sidecar-iframe-slot"]') || iframe;
      if (!target) return;
      target.classList.remove('gk-sidecar-focus-flash');
      void target.offsetWidth;
      target.classList.add('gk-sidecar-focus-flash');
      setTimeout(() => target.classList.remove('gk-sidecar-focus-flash'), 780);
    }

    function isSelfOverlayEl(el) {
      return Boolean(el?.closest?.('#gemineko-home-stage, #gemineko-dock-minibar, #gemineko-privacy-ws-toggle, #gemineko-privacy-ws-showcase, #gemineko-context-menu, #gemineko-cdp-composer-dock, #' + SIDECAR_GUIDE_ID + ', #' + FIRST_RUN_HINT_ID + ', #' + HOME_WORKSHOP_ID));
    }

    function isExcludedHostRegion(el) {
      return Boolean(
        isSelfOverlayEl(el) ||
        el?.closest?.('[data-testid="conversation-view"], [data-testid="autoscroll-viewport"], aside.bg-sidebar'),
      );
    }

    function triggerMenuElement(el) {
      if (!el) return;
      for (const evtName of ['pointerenter', 'mouseenter', 'pointerdown', 'mousedown', 'mouseup']) {
        try {
          if (evtName.startsWith('pointer') && typeof PointerEvent === 'function') {
            el.dispatchEvent(new PointerEvent(evtName, { bubbles: true, cancelable: true, view: window }));
          } else {
            el.dispatchEvent(new MouseEvent(evtName, { bubbles: true, cancelable: true, view: window }));
          }
        } catch {}
      }
      try {
        el.click?.();
      } catch {
        try {
          el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window }));
        } catch {}
      }
    }

    function findNativeGeminekoTabButton() {
      const cands = [...document.querySelectorAll('button, [role="tab"]')];
      for (const el of cands) {
        if (
          isSelfOverlayEl(el)
          || el.getAttribute('data-gk-unified-entry') === '1'
          || el.getAttribute('data-gk-sidebar-hive-entry') === '1'
        ) continue;
        const txt = stripUiPrefixSymbol(el.textContent || el.getAttribute('aria-label') || el.getAttribute('title') || '');
        if (!txt || !UNIFIED_SWARM_TAB_RE.test(txt)) continue;
        const r = el.getBoundingClientRect();
        if (r.width > 20 && r.height > 14 && r.left > window.innerWidth * 0.42 && r.top < 110) {
          return el;
        }
      }
      return null;
    }

    function findPluginsMenuTrigger() {
      const submenuTrigger = [...document.querySelectorAll('[data-testid="plugins-submenu-trigger"]')].find((el) => {
        if (isExcludedHostRegion(el)) return false;
        const r = el.getBoundingClientRect();
        return r.width >= 32 && r.height >= 16;
      });
      if (submenuTrigger) return submenuTrigger;

      const matchTrigger = (el, requireRightSide = true) => {
        if (isExcludedHostRegion(el)) return false;
        if (el.children.length > 5) return false;
        const r = el.getBoundingClientRect();
        if (r.width < 32 || r.height < 18 || r.height > 64) return false;
        if (requireRightSide && r.left < window.innerWidth * 0.42 && !el.closest('[data-testid="overview-panel"]')) return false;
        const txt = stripUiPrefixSymbol(el.textContent || el.getAttribute('aria-label') || '');
        return /^(?:Plugins|插件|猫窝插件)(?:\\s*[›>▶])?$/i.test(txt);
      };

      // 优先右侧侧边栏中的 Plugins / 猫窝插件触发器，再回退到 Overview 面板
      const sideRoots = [...document.querySelectorAll('[data-side-panel-body], [data-testid="sidecar-iframe-slot"], aside')];
      for (const root of sideRoots) {
        if (root.matches('aside.bg-sidebar')) continue;
        for (const el of root.querySelectorAll('button, [role="button"], [role="menuitem"], a, li, div')) {
          if (matchTrigger(el, true)) return el;
        }
      }
      const overviewRoots = [...document.querySelectorAll('[data-testid="overview-panel"], main')];
      for (const root of overviewRoots) {
        for (const el of root.querySelectorAll('button, [role="button"], [role="menuitem"], a, li, div')) {
          if (matchTrigger(el, true)) return el;
        }
      }
      for (const el of document.querySelectorAll('button, [role="button"], [role="menuitem"], a, li, div')) {
        if (matchTrigger(el, true)) return el;
      }
      return null;
    }

    function findNativeSidePanelToggle() {
      const semantic = [
        ...document.querySelectorAll(
          'button[data-testid*="side-panel" i], button[data-testid*="aux-pane" i], button[aria-label*="Side Panel" i], button[aria-label*="侧边" i], button[title*="Side Panel" i], button[title*="侧边" i]',
        ),
      ].find((el) => {
        if (isSelfOverlayEl(el)) return false;
        const r = el.getBoundingClientRect();
        return r.width > 12 && r.height > 12 && r.top < 100 && r.left > window.innerWidth * 0.4;
      });
      if (semantic) return semantic;

      const bar = document.querySelector('[data-testid="pane-titlebar-toolbar"], [data-testid="title-menu-bar"]');
      if (!bar) return null;
      const btns = [...bar.querySelectorAll('button')].filter((b) => {
        if (isSelfOverlayEl(b) || b.getAttribute('aria-haspopup') === 'menu') return false;
        const r = b.getBoundingClientRect();
        return r.width >= 16 && r.height >= 16 && r.left > window.innerWidth * 0.65 && r.top < 100;
      });
      btns.sort((a, b) => b.getBoundingClientRect().left - a.getBoundingClientRect().left);
      return btns[0] || null;
    }

    function findTitlebarMoreActionsButton() {
      const candidates = [
        ...document.querySelectorAll('button[data-testid="titlebar-more-actions"], [data-testid="pane-titlebar-toolbar"] button[aria-haspopup="menu"]'),
      ];
      return candidates.find((el) => {
        if (isExcludedHostRegion(el)) return false;
        const r = el.getBoundingClientRect();
        return r.width >= 14 && r.height >= 14 && r.top < 120 && r.left > window.innerWidth * 0.4;
      }) || null;
    }

    function openSubmenuTriggerElement(el) {
      if (!el) return;
      for (const evtName of ['pointerover', 'pointerenter', 'pointermove']) {
        try {
          if (typeof PointerEvent === 'function') {
            el.dispatchEvent(new PointerEvent(evtName, { bubbles: evtName !== 'pointerenter', cancelable: true, view: window, pointerType: 'mouse' }));
          }
        } catch {}
      }
      for (const evtName of ['mouseover', 'mouseenter']) {
        try {
          el.dispatchEvent(new MouseEvent(evtName, { bubbles: evtName !== 'mouseenter', cancelable: true, view: window }));
        } catch {}
      }
      try { el.focus?.(); } catch {}
      try {
        if (typeof KeyboardEvent === 'function') {
          el.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', code: 'ArrowRight', bubbles: true, cancelable: true }));
        }
      } catch {}
      triggerMenuElement(el);
    }

    function pulseSidecarResizeIfHidden() {
      const slot = document.querySelector('[data-testid="sidecar-iframe-slot"][data-sidecar-id="swarm/swarm_board"]');
      const spBody = document.querySelector('[data-side-panel-body]');
      if (slot && spBody && slot.getAttribute('data-visible') !== 'true') {
        try {
          window.dispatchEvent(new Event('resize'));
        } catch {}
      }
    }

    function findGeminekoMenuEntry() {
      const sels = '[data-sidecar-id="swarm/swarm_board"], [data-testid="plugins-submenu-item"], [role="menuitem"], [role="option"], [data-radix-collection-item], .agy-overlay button, .agy-overlay [role="button"], button, a, li, div, span';
      const nodes = [...document.querySelectorAll(sels)];
      const matches = [];
      for (const el of nodes) {
        if (isExcludedHostRegion(el)) continue;
        if (el.children.length > 5) continue;
        const sidecarId = String(el.getAttribute('data-sidecar-id') || '').trim();
        const inFloatingMenu = Boolean(el.closest('[role="menu"], [role="listbox"], .agy-overlay, [data-radix-popper-content-wrapper]'));
        if (el.offsetParent === null && !inFloatingMenu) continue;
        const r = el.getBoundingClientRect();
        if (r.width < 40 || r.height < 12 || r.height > 76) continue;
        const txt = stripUiPrefixSymbol(el.textContent || el.getAttribute('aria-label') || '');
        const matchedBySidecarId = sidecarId === 'swarm/swarm_board';
        if (!matchedBySidecarId && (!txt || txt.length > 48 || !UNIFIED_SWARM_TAB_RE.test(txt))) continue;
        const target = el.closest('[data-sidecar-id="swarm/swarm_board"], [role="menuitem"], [role="option"], [data-radix-collection-item], button, a, li') || el;
        if (
          target.getAttribute('data-gk-unified-entry') === '1'
          || target.getAttribute('data-gk-sidebar-hive-entry') === '1'
          || target.closest?.('[data-gk-sidebar-hive-wrap="1"]')
        ) continue;
        const isInteractive = Boolean(target.matches?.('[role="menuitem"], [role="option"], [data-radix-collection-item], button, a, li'));
        const isNativeSwarm = matchedBySidecarId || /^(?:Swarm|哈基米蜂巢)$/i.test(txt);
        matches.push({ target, matchedBySidecarId, inFloatingMenu, isInteractive, isNativeSwarm, childCount: el.children.length });
      }
      if (!matches.length) return null;
      matches.sort((a, b) => Number(b.matchedBySidecarId) - Number(a.matchedBySidecarId) || Number(b.inFloatingMenu) - Number(a.inFloatingMenu) || Number(b.isNativeSwarm) - Number(a.isNativeSwarm) || Number(b.isInteractive) - Number(a.isInteractive) || a.childCount - b.childCount);
      return matches[0].target;
    }

    function clearUnifiedHiveMenuEntries() {
      document.querySelectorAll('[data-gk-unified-entry="1"], [data-gk-sidebar-hive-wrap="1"]').forEach((n) => n.remove());
    }

    function isTrustedHostOrigin(originStr) {
      const o = String(originStr || '').trim();
      if (!o || o === 'null') return false;
      if (ctx.server) {
        try {
          if (o === new URL(ctx.server).origin) return true;
        } catch {}
      }
      if (typeof window !== 'undefined' && window.location?.origin && window.location.origin !== 'null' && o === window.location.origin) {
        return true;
      }
      if (/^https?:\\/\\/(?:127\\.0\\.0\\.1|localhost)(?::\\d+)?$/i.test(o)) return true;
      if (/^(?:vscode-file|file|vscode-webview|sidecar|agy-sidecar|app|antigravity|plugin):/i.test(o)) return true;
      return false;
    }

    function resolveIframeTargetOrigin(frame) {
      if (!frame) return null;
      const src = String(frame.getAttribute?.('src') || frame.src || '').trim();
      if (src) {
        try {
          const parsed = new URL(src, window.location?.href || undefined);
          if (/^https?:$/i.test(parsed.protocol)) {
            if (/^(?:127\\.0\\.0\\.1|localhost)$/i.test(parsed.hostname)) {
              return parsed.origin;
            }
            return null;
          }
          if (/^(?:vscode-file|vscode-webview|sidecar|agy-sidecar|app|antigravity|plugin):$/i.test(parsed.protocol)) {
            return parsed.origin && parsed.origin !== 'null' ? parsed.origin : '*';
          }
          if (/^(?:file|about|blob):$/i.test(parsed.protocol)) {
            return '*';
          }
          return null;
        } catch {
          return null;
        }
      }
      if (ctx.server) {
        try {
          return new URL(ctx.server).origin;
        } catch {}
      }
      return null;
    }

    function findTrustedLocalSourceIframe(win) {
      if (!win) return null;
      const frames = document.querySelectorAll('iframe[data-testid="sidecar-iframe"], [data-testid="sidecar-iframe-slot"] iframe, iframe.gk-hw-frame');
      for (const fr of frames) {
        if (fr.contentWindow === win) return fr;
      }
      return null;
    }

    function pushBridgeToUnifiedIframes(force = false) {
      if (!ctx.server) return;
      const frames = document.querySelectorAll('iframe[data-testid="sidecar-iframe"], [data-testid="sidecar-iframe-slot"] iframe');
      for (const fr of frames) {
        if (!force && bridgedIframes && bridgedIframes.has(fr)) continue;
        const targetOrigin = resolveIframeTargetOrigin(fr);
        if (!targetOrigin) continue;
        try {
          fr.contentWindow?.postMessage({
            type: 'gemineko:bridge-endpoint',
            origin: String(ctx.server).replace(/\\/+$/, ''),
            token: String(ctx.token || ''),
          }, targetOrigin);
          bridgedIframes?.add(fr);
        } catch {}
      }
    }

    /** 在左侧边栏顶部导航区「猫窝插件」正下方注入常驻「基米窝」一级直达入口（独立挂载避免 React 列表协调冲突） */
    function syncSidebarHiveEntry(isZh, iconUrl) {
      const navBoxes = [...document.querySelectorAll('[data-testid="sidebar-navigation-items"]')];
      if (!navBoxes.length) {
        document.querySelectorAll('[data-gk-sidebar-hive-wrap="1"]').forEach((n) => n.remove());
        return;
      }
      const labelText = isZh ? '基米窝' : 'Gemineko Hive';
      const titleText = isZh
        ? '直达《基米窝》设置面板（主题商店 · 控件商店 · 精细工坊 · 观测台 · 手机互联）'
        : 'Open Gemineko Hive panel (Theme Store, Widget Store, Workshop & Mobile Connect)';
      const validWraps = new Set();

      for (const navBox of navBoxes) {
        const hostParent = navBox.parentElement;
        if (!hostParent) continue;
        const existingWraps = [...hostParent.querySelectorAll(':scope > [data-gk-sidebar-hive-wrap="1"]')];
        if (existingWraps.length > 1) {
          existingWraps.slice(1).forEach((dup) => dup.remove());
        }
        let wrap = existingWraps[0] || null;
        if (!wrap) {
          wrap = document.createElement('div');
          wrap.className = 'gk-sidebar-hive-entry-wrap';
          wrap.setAttribute('data-gk-sidebar-hive-wrap', '1');
          wrap.setAttribute('data-gemineko-own', '1');

          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'gk-sidebar-hive-entry agy-button agy-button-custom inline-flex items-center font-medium transition-colors select-none outline-none cursor-pointer rounded-lg py-1.5 w-full justify-start min-w-0 gap-2 px-2.5 overflow-hidden bg-transparent text-foreground hover:bg-sidebar-muted';
          btn.setAttribute('data-gk-sidebar-hive-entry', '1');
          btn.setAttribute('data-gk-sb-nav-btn', '1');
          btn.setAttribute('data-gemineko-own', '1');
          btn.title = titleText;

          const iconHtml = iconUrl
            ? '<img class="gk-sh-icon" src="' + iconUrl + '" alt="" draggable="false" />'
            : '<span class="gk-sh-icon-fallback" aria-hidden="true">✦</span>';
          btn.innerHTML =
            '<span class="shrink-0 flex items-center gk-sh-icon-box">' + iconHtml + '</span>'
            + '<span class="truncate gk-sh-label">' + labelText + '</span>'
            + '<span class="gk-sh-badge" aria-hidden="true">✦</span>';

          btn.addEventListener('click', (ev) => {
            ev.preventDefault();
            ev.stopPropagation();
            void openNativeSidecarWorkshop('store');
          });
          wrap.appendChild(btn);
          navBox.insertAdjacentElement('afterend', wrap);
        } else {
          // 确保始终紧贴在 sidebar-navigation-items 正下方，并同步中英文案与图标
          if (navBox.nextElementSibling !== wrap) {
            navBox.insertAdjacentElement('afterend', wrap);
          }
          const btn = wrap.querySelector('[data-gk-sidebar-hive-entry="1"]');
          if (btn) {
            if (btn.title !== titleText) btn.title = titleText;
            const lbl = btn.querySelector('.gk-sh-label');
            if (lbl && lbl.textContent !== labelText) lbl.textContent = labelText;
            if (iconUrl) {
              const img = btn.querySelector('.gk-sh-icon');
              if (img && img.getAttribute('src') !== iconUrl) {
                img.setAttribute('src', iconUrl);
              }
            }
          }
        }
        validWraps.add(wrap);
      }

      document.querySelectorAll('[data-gk-sidebar-hive-wrap="1"]').forEach((n) => {
        if (!validWraps.has(n)) n.remove();
      });
    }

    /** 在右侧「猫窝总览」、新建标签页与「+」面板菜单中紧贴「猫窝插件」正上方注入唯一的一级入口「基米窝 · Swarm」（严格排除会话三点菜单且杜绝重复行），同时在左侧边栏「猫窝插件」正下方挂载常驻「基米窝」一级直达入口 */
    function syncUnifiedHiveMenuEntry() {
      if (!cfg.enabled) {
        clearUnifiedHiveMenuEntries();
        return;
      }
      pushBridgeToUnifiedIframes();
      const containers = document.querySelectorAll('[data-testid="overview-panel"], [data-side-panel-body], [role="menu"], .agy-overlay');
      const isZh = cfg?.i18n?.mode !== 'off';
      const labelText = isZh ? '基米窝 · Swarm' : 'Gemineko Hive';
      const iconUrl = ctx.server ? (String(ctx.server).replace(/\\/+$/, '') + '/gemineko-sprites/reasoning-star-gem.png') : '';
      syncSidebarHiveEntry(isZh, iconUrl);

      for (const box of containers) {
        if (!box || isExcludedHostRegion(box)) continue;
        // 严禁把入口误插进「重命名 / 置顶 / 归档 / 复制」这类对话三点操作菜单
        const boxText = String(box.textContent || '');
        if (/(?:重命名|归档|Rename|Archive)/i.test(boxText) && !box.matches('[data-testid="overview-panel"], [data-side-panel-body]')) {
          box.querySelectorAll('[data-gk-unified-entry="1"]').forEach((n) => n.remove());
          continue;
        }
        // 对于非总览/非侧栏的普通弹层菜单，仅当包含工具入口（爪印审阅/终端/浏览器/Side Question）时才注入
        if (!box.matches('[data-testid="overview-panel"], [data-side-panel-body]') && !/(?:爪印审阅|审查变更|查看变更|Review Changes|喵令终端|终端|Terminal|浏览器|Browser|Side Question|支线提问|侧边提问)/i.test(boxText)) {
          continue;
        }
        // 防嵌套容器重复注入：先检查当前容器及其内部是否已有入口（若有超过 1 个顺手去重）
        const existingList = [...box.querySelectorAll('[data-gk-unified-entry="1"]')];
        if (existingList.length > 1) {
          existingList.slice(1).forEach((dup) => dup.remove());
        }
        if (existingList.length >= 1) {
          const lbl = existingList[0].querySelector('.gk-uh-label');
          if (lbl && lbl.textContent !== labelText) lbl.textContent = labelText;
          continue;
        }
        const rows = [...box.querySelectorAll('button, [role="button"], [role="menuitem"], [role="option"], [data-radix-collection-item], a, li, div')];
        let pluginsRow = null;
        for (const el of rows) {
          if (el.getAttribute('data-gk-unified-entry') === '1') continue;
          if (el.children.length > 5) continue;
          const txt = stripUiPrefixSymbol(el.textContent || el.getAttribute('aria-label') || '');
          if (!/^(?:Plugins|插件|猫窝插件)(?:\\s*[›>▶])?$/i.test(txt)) continue;
          const r = el.getBoundingClientRect();
          if (r.width < 48 || r.height < 18 || r.height > 64) continue;
          pluginsRow = el.closest('[role="menuitem"], [role="option"], [data-radix-collection-item], button, a, li') || el;
          break;
        }
        if (!pluginsRow || !pluginsRow.parentElement) continue;
        const parent = pluginsRow.parentElement;
        if (parent.querySelector('[data-gk-unified-entry="1"]')) continue;
        const entry = document.createElement('button');
        entry.type = 'button';
        entry.className = 'gk-unified-hive-entry';
        entry.setAttribute('data-gk-unified-entry', '1');
        entry.setAttribute('data-gemineko-own', '1');
        entry.setAttribute('role', pluginsRow.getAttribute('role') || 'menuitem');
        entry.title = isZh ? '直达合体「基米窝 · Swarm」面板（蜂巢 + 主题商店 + 控件商店 + 工坊，绝不双开）' : 'Open unified Gemineko Hive · Swarm panel';
        const iconHtml = iconUrl
          ? '<img class="gk-uh-icon" src="' + iconUrl + '" alt="" draggable="false" />'
          : '<span class="gk-uh-icon" aria-hidden="true">✦</span>';
        entry.innerHTML = iconHtml + '<span class="gk-uh-label">' + labelText + '</span><span class="gk-uh-badge">✦</span>';
        entry.addEventListener('click', (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          if (entry.closest('[role="menu"], .agy-overlay')) {
            try { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true })); } catch {}
          }
          void openNativeSidecarWorkshop('hive');
        });
        pluginsRow.insertAdjacentElement('beforebegin', entry);
      }
    }

    async function waitUntil(pred, timeoutMs = 800, intervalMs = 60) {
      const deadline = Date.now() + timeoutMs;
      while (!stopped) {
        const hit = pred();
        if (hit) return hit;
        if (Date.now() >= deadline) return null;
        await new Promise((r) => setTimeout(r, intervalMs));
      }
      return null;
    }

    function closeHomeRightWorkshop(removeNode = false) {
      const box = document.getElementById(HOME_WORKSHOP_ID);
      if (!box) return;
      box.classList.remove('is-open');
      if (removeNode) box.remove();
    }

    function openHomeRightWorkshop(tab = 'store') {
      const allowedTabs = new Set(['store', 'widgets', 'workshop']);
      const rawTab = String(tab || '').toLowerCase();
      const mappedTab = rawTab === 'achievements' ? 'widgets' : rawTab;
      const cleanTab = allowedTabs.has(mappedTab) ? mappedTab : 'store';
      if (!ctx.server) {
        showSpeechBubble('主题服务尚未就绪，请稍后再试✨', 2400);
        return;
      }
      let box = document.getElementById(HOME_WORKSHOP_ID);
      if (box && box.classList.contains('is-open') && box.dataset.gkTab === cleanTab) {
        closeHomeRightWorkshop(false);
        return;
      }
      if (!box) {
        box = document.createElement('div');
        box.id = HOME_WORKSHOP_ID;
        box.innerHTML = '<div class="gk-hw-shell"><iframe class="gk-hw-frame" title="Gemineko Hive 主题商店"></iframe></div>';
        document.body?.appendChild(box);
      }
      const frame = box.querySelector('iframe.gk-hw-frame');
      const targetUrl = String(ctx.server).replace(/\\/+$/, '') + '/?embed=workshop&tab=' + encodeURIComponent(cleanTab);
      if (frame) {
        if (!frame.getAttribute('src')) {
          frame.setAttribute('src', targetUrl);
        } else {
          try {
            const targetOrigin = resolveIframeTargetOrigin(frame) || new URL(targetUrl).origin;
            frame.contentWindow?.postMessage({ type: 'gemineko:open-workshop', tab: cleanTab }, targetOrigin);
          } catch {
            frame.setAttribute('src', targetUrl);
          }
        }
      }
      box.dataset.gkTab = cleanTab;
      box.classList.add('is-open');
    }

    function onHostWindowMessage(ev) {
      if (stopped) return;
      const msgOrigin = String(ev?.origin || '').trim();
      const trustedByOrigin = isTrustedHostOrigin(msgOrigin);
      const matchedLocalFrame = !trustedByOrigin ? findTrustedLocalSourceIframe(ev?.source) : null;
      const matchedTargetOrigin = matchedLocalFrame ? resolveIframeTargetOrigin(matchedLocalFrame) : null;
      if (!trustedByOrigin && !matchedTargetOrigin) return;

      if (ev?.data && ev.data.type === 'gemineko:close-workshop-modal') {
        closeHomeRightWorkshop(false);
      } else if (ev?.data && ev.data.type === 'gemineko:request-bridge' && ctx.server) {
        let replyOrigin = null;
        if (trustedByOrigin && msgOrigin !== 'null' && !/^file:/i.test(msgOrigin)) {
          replyOrigin = msgOrigin;
        } else if (matchedTargetOrigin) {
          replyOrigin = matchedTargetOrigin;
        } else if (trustedByOrigin && /^file:/i.test(msgOrigin)) {
          replyOrigin = '*';
        }
        if (!replyOrigin) return;
        try {
          ev.source?.postMessage({
            type: 'gemineko:bridge-endpoint',
            origin: String(ctx.server).replace(/\\/+$/, ''),
            token: String(ctx.token || ''),
          }, replyOrigin);
          if (pendingWorkshopTab) {
            const tabToSend = pendingWorkshopTab;
            pendingWorkshopTab = '';
            ev.source?.postMessage({ type: 'gemineko:open-workshop', tab: tabToSend }, replyOrigin);
          }
        } catch {}
      }
    }

    function onHomeWorkshopKeyDown(ev) {
      if (stopped || ev.key !== 'Escape' || ev.isComposing) return;
      const box = document.getElementById(HOME_WORKSHOP_ID);
      if (box && box.classList.contains('is-open')) {
        ev.preventDefault();
        ev.stopPropagation();
        closeHomeRightWorkshop(false);
      }
    }

    async function openNativeSidecarWorkshop(tab = 'store') {
      const allowedTabs = new Set(['hive', 'store', 'widgets', 'workshop']);
      const rawTab = String(tab || '').toLowerCase();
      const mappedTab = rawTab === 'achievements' ? 'widgets' : rawTab;
      const cleanTab = allowedTabs.has(mappedTab) ? mappedTab : 'store';
      pendingWorkshopTab = cleanTab;
      dismissFirstRunHint(true);
      const miniBar = document.getElementById(MINI_BAR_ID);
      if (miniBar) miniBar.classList.remove('is-open');

      postEvent({ type: 'open-workshop', tab: cleanTab, role: lastRole || 'neon', source: 'host' });

      // 彻底清理已淘汰的白色内嵌商店抽屉，始终直达原生《基米窝 · Swarm》Sidecar
      closeHomeRightWorkshop(true);

      const activateFrame = (fr) => {
        if (!fr) return false;
        dismissSidecarGuide();
        pendingWorkshopTab = '';
        const targetOrigin = resolveIframeTargetOrigin(fr);
        if (targetOrigin) {
          try {
            if (ctx.server) {
              fr.contentWindow?.postMessage({
                type: 'gemineko:bridge-endpoint',
                origin: String(ctx.server).replace(/\\/+$/, ''),
                token: String(ctx.token || ''),
              }, targetOrigin);
            }
            fr.contentWindow?.postMessage({ type: 'gemineko:open-workshop', tab: cleanTab }, targetOrigin);
          } catch {}
        }
        flashNativeSidecarContainer(fr);
        return true;
      };

      const waitAndActivateSidecarFrame = async (timeoutMs = 2400) => {
        const loadedFrame = await waitUntil(() => {
          pulseSidecarResizeIfHidden();
          return findGeminekoSidecarIframe();
        }, timeoutMs, 60);
        if (activateFrame(loadedFrame)) return true;
        return false;
      };

      const activeFrame = findGeminekoSidecarIframe();
      if (activeFrame) {
        activateFrame(activeFrame);
        return;
      }

      const tabBtn = findNativeGeminekoTabButton();
      if (tabBtn) {
        dismissSidecarGuide();
        tabBtn.click();
        await waitAndActivateSidecarFrame(900);
        return;
      }

      const directEntryBtn = findGeminekoMenuEntry();
      if (directEntryBtn) {
        try { directEntryBtn.scrollIntoView?.({ block: 'nearest' }); } catch {}
        triggerMenuElement(directEntryBtn);
        dismissSidecarGuide();
        if (await waitAndActivateSidecarFrame(2400)) return;
      }

      if (openingSidecarBusy) return;
      openingSidecarBusy = true;
      try {
        const openPluginEntryAndWait = async (entryEl) => {
          if (!entryEl) return false;
          try { entryEl.scrollIntoView?.({ block: 'nearest' }); } catch {}
          triggerMenuElement(entryEl);
          dismissSidecarGuide();
          if (await waitAndActivateSidecarFrame(2600)) return true;
          setTimeout(() => {
            pulseSidecarResizeIfHidden();
            const lateFrame = findGeminekoSidecarIframe();
            if (lateFrame) activateFrame(lateFrame);
          }, 500);
          return true;
        };

        let pluginTrigger = findPluginsMenuTrigger();
        if (pluginTrigger) {
          openSubmenuTriggerElement(pluginTrigger);
          const entryBtn = await waitUntil(findGeminekoMenuEntry, 1200, 60);
          if (await openPluginEntryAndWait(entryBtn)) return;
        }

        // Antigravity 2.39.0: 「猫窝插件 / Plugins」收拢至右上角 [data-testid="titlebar-more-actions"] -> [data-testid="plugins-submenu-trigger"]
        let moreBtn = findTitlebarMoreActionsButton();
        if (!moreBtn && /\\/customizations(?:\\/|$)/i.test(String(window.location?.pathname || ''))) {
          const returnWorkspaceBtn = document.querySelector('[data-testid="new-conversation-button"]');
          if (returnWorkspaceBtn) {
            returnWorkspaceBtn.click?.();
            moreBtn = await waitUntil(findTitlebarMoreActionsButton, 1000, 50);
          }
        }
        if (moreBtn) {
          triggerMenuElement(moreBtn);
          await waitUntil(() => findGeminekoMenuEntry() || document.querySelector('[data-testid="plugins-submenu-trigger"]') || findPluginsMenuTrigger(), 900, 50);
          const directFromMore = findGeminekoMenuEntry();
          if (await openPluginEntryAndWait(directFromMore)) return;
          const subTrigger = document.querySelector('[data-testid="plugins-submenu-trigger"]') || findPluginsMenuTrigger();
          if (subTrigger) {
            openSubmenuTriggerElement(subTrigger);
            const subEntry = await waitUntil(findGeminekoMenuEntry, 1200, 50);
            if (await openPluginEntryAndWait(subEntry)) return;
          }
        }

        const panelToggle = findNativeSidePanelToggle();
        if (panelToggle) {
          panelToggle.click();
          await waitUntil(() => findGeminekoSidecarIframe() || findNativeGeminekoTabButton() || findGeminekoMenuEntry() || findPluginsMenuTrigger(), 600, 60);
          const afterFrame = findGeminekoSidecarIframe();
          if (activateFrame(afterFrame)) return;
          const afterTab = findNativeGeminekoTabButton();
          if (afterTab) {
            afterTab.click();
            await waitAndActivateSidecarFrame(900);
            return;
          }
          const afterDirectEntry = findGeminekoMenuEntry();
          if (await openPluginEntryAndWait(afterDirectEntry)) return;
          pluginTrigger = findPluginsMenuTrigger();
          if (pluginTrigger) {
            openSubmenuTriggerElement(pluginTrigger);
            const entryBtn = await waitUntil(findGeminekoMenuEntry, 1200, 60);
            if (await openPluginEntryAndWait(entryBtn)) return;
          }
        }
      } finally {
        openingSidecarBusy = false;
      }

      // 彻底禁止自动弹出外部浏览器：仅在 Antigravity 应用内部显示引导提示
      showSidecarGuide(cleanTab);
    }
`;
}
