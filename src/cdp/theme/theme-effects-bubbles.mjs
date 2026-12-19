/**
 * @file 宿主主题运行时动效、光学棱镜追光与气泡系统片段
 * 负责发光微粒、发送火花、输入框呼吸态、壁纸层、光学棱镜追光倾斜（Phase 1/2）、夜灯、气泡锚点与游行彩带。
 */

export function getThemeEffectsBubblesSnippet() {
  return `    function makeGlowingSvgParticle(kind, sizePx, color, glowColor) {
      const wrap = document.createElement('span');
      let svg = '';
      if (kind === 'paw') {
        svg = \`<svg width="\${sizePx}" height="\${sizePx}" viewBox="0 0 36 36" fill="none"><g fill="\${color}"><ellipse cx="18" cy="23" rx="9" ry="6.5"/><circle cx="9.2" cy="14" r="3"/><circle cx="15" cy="10.5" r="3.2"/><circle cx="21" cy="10.5" r="3.2"/><circle cx="26.8" cy="14" r="3"/></g></svg>\`;
      } else if (kind === 'prism') {
        svg = \`<svg width="\${sizePx}" height="\${sizePx}" viewBox="0 0 32 32" fill="none"><polygon points="16,3 28,16 16,29 4,16" fill="\${color}" fill-opacity="0.88" stroke="#ffffff" stroke-width="1.2"/></svg>\`;
      } else {
        svg = \`<svg width="\${sizePx}" height="\${sizePx}" viewBox="0 0 32 32" fill="none"><path d="M16 2 Q18.8 13.2 30 16 Q18.8 18.8 16 30 Q13.2 18.8 2 16 Q13.2 13.2 16 2 Z" fill="\${color}"/></svg>\`;
      }
      wrap.innerHTML = svg;
      wrap.style.filter = \`drop-shadow(0 0 8px \${glowColor}) drop-shadow(0 2px 6px rgba(15,23,42,0.28))\`;
      return wrap;
    }

    function spawnSendSparks() {
      if (!cfg.enabled || cfg.focusMode || cfg.motionLevel === 'off') return;
      const now = Date.now();
      if (now - lastSendSparkAt < 420) return;
      lastSendSparkAt = now;
      const box = document.getElementById('antigravity.agentSidePanelInputBox');
      if (!box) return;
      const r = box.getBoundingClientRect();
      const pal = ROLE_PALETTES[resolveActiveRoleId(ctx.getActivity())] || ROLE_PALETTES.neon;
      const kinds = ['star', 'paw', 'prism', 'paw'];
      const colors = [pal.primary, pal.accent2, pal.accent3, pal.primary];
      for (let i = 0; i < 4; i++) {
        const sp = makeGlowingSvgParticle(kinds[i], 20 + (i % 2) * 4, colors[i], pal.glow);
        sp.className = 'gk-send-spark';
        sp.style.left = Math.round(r.right - 40 - i * 20) + 'px';
        sp.style.top = Math.round(r.top + 4) + 'px';
        sp.style.setProperty('--sx', Math.round((Math.random() - 0.5) * 34) + 'px');
        document.body?.appendChild(sp);
        setTimeout(() => { if (sp.isConnected) sp.remove(); }, 1000);
      }
    }

    function syncComposerBreath(activity) {
      const box = document.getElementById('antigravity.agentSidePanelInputBox');
      if (!box) return;
      const target = box.closest('.surface-composer, .surface-composer-card') || box;
      const shouldGlow = Boolean(
        cfg.enabled &&
        getMotionEnabled() &&
        cfg.linkages?.composerBreathGlow !== false &&
        activity?.active
      );
      target.classList.toggle('gk-composer-glow-active', shouldGlow);
    }

    function syncWallpaperLayer() {
      let layer = document.getElementById(WP_LAYER_ID);
      const wpSlotPack = cfg.activeWidgetPacks?.['stage-wallpaper'] || null;
      const remoteMediaUrl = wpSlotPack?.renderer === 'url-wallpaper' && typeof wpSlotPack?.options?.mediaUrl === 'string' && /^https:\\/\\//i.test(wpSlotPack.options.mediaUrl)
        ? wpSlotPack.options.mediaUrl.trim()
        : '';
      const mode = cfg.enabled ? (remoteMediaUrl ? 'remote-url' : (cfg.wallpaper?.mode || 'off')) : 'off';
      if (mode === 'off') {
        if (layer) layer.remove();
        return;
      }
      if (!layer) {
        layer = document.createElement('div');
        layer.id = WP_LAYER_ID;
        document.body?.prepend(layer);
      }
      layer.classList.add('is-visible');
      const op = Number(cfg.wallpaper?.opacity) || 0.22;
      const blur = Number(cfg.wallpaper?.blur) || 0;
      const scrim = Number(cfg.wallpaper?.scrim) || 0.35;
      const sig = \`\${mode}|\${remoteMediaUrl}|\${cfg.wallpaper?.filePath || ''}|\${cfg.updatedAt || 0}\`;

      if (layer.getAttribute('data-sig') !== sig) {
        layer.setAttribute('data-sig', sig);
        layer.innerHTML = '';
        if (mode === 'remote-url' && remoteMediaUrl) {
          const img = document.createElement('img');
          img.src = remoteMediaUrl;
          img.alt = '';
          img.referrerPolicy = 'no-referrer';
          layer.appendChild(img);
        } else if (mode === 'builtin-starry') {
          const d = document.createElement('div');
          d.className = 'gk-wp-builtin-starry';
          layer.appendChild(d);
        } else if (mode === 'builtin-aurora') {
          const d = document.createElement('div');
          d.className = 'gk-wp-builtin-aurora';
          layer.appendChild(d);
        } else if (mode === 'builtin-night-nest' || mode === 'builtin-five-rings' || mode === 'builtin-midnight-lamp' || mode === 'builtin-rose-gold') {
          const d = document.createElement('div');
          d.className = 'gk-wp-builtin-aurora';
          const gradMap = {
            'builtin-night-nest': 'radial-gradient(circle at 20% 25%, rgba(99,102,241,0.34), transparent 55%), radial-gradient(circle at 80% 75%, rgba(168,85,247,0.30), #090a14)',
            'builtin-five-rings': 'radial-gradient(circle at 20% 25%, rgba(59,130,246,0.28), transparent 45%), radial-gradient(circle at 50% 50%, rgba(249,115,22,0.20), transparent 55%), radial-gradient(circle at 82% 72%, rgba(168,85,247,0.28), transparent 55%)',
            'builtin-midnight-lamp': 'radial-gradient(circle at 25% 30%, rgba(251,191,36,0.22), transparent 48%), radial-gradient(circle at 75% 75%, rgba(99,102,241,0.22), #070811)',
            'builtin-rose-gold': 'radial-gradient(circle at 30% 20%, rgba(244,114,182,0.30), transparent 50%), radial-gradient(circle at 75% 80%, rgba(251,191,36,0.24), transparent 55%)',
          };
          d.style.cssText = 'position:absolute;inset:0;pointer-events:none;background:' + gradMap[mode] + ';';
          layer.appendChild(d);
        } else if (mode === 'custom' && cfg.wallpaper?.filePath) {
          const isVideo = /\.(mp4|webm)$/i.test(cfg.wallpaper.filePath);
          const url = \`\${ctx.server}/api/wallpaper/file?v=\${encodeURIComponent(String(cfg.updatedAt || Date.now()))}\`;
          if (isVideo) {
            const vid = document.createElement('video');
            vid.src = url;
            vid.autoplay = true;
            vid.loop = true;
            vid.muted = true;
            vid.playsInline = true;
            layer.appendChild(vid);
            if (document.hidden || !document.hasFocus()) {
              try { vid.pause(); } catch {}
            }
          } else {
            const img = document.createElement('img');
            img.src = url;
            img.alt = '';
            layer.appendChild(img);
          }
        }
        const scrimEl = document.createElement('div');
        scrimEl.className = 'gk-wp-scrim';
        layer.appendChild(scrimEl);
      }

      const media = layer.querySelector('img, video, .gk-wp-builtin-starry, .gk-wp-builtin-aurora');
      if (media) {
        media.style.opacity = String(op);
        media.style.filter = blur > 0 ? \`blur(\${blur}px) scale(1.03)\` : '';
      }
      const scrimEl = layer.querySelector('.gk-wp-scrim');
      if (scrimEl) {
        const isDark = document.documentElement.getAttribute('data-gk-scheme') === 'dark';
        scrimEl.style.background = isDark
          ? \`rgba(9, 10, 18, \${scrim})\`
          : \`rgba(248, 250, 252, \${scrim})\`;
      }
    }

    function onVisibilityOrFocus() {
      if (document.hidden) {
        clearAllOpticalRims();
      } else {
        scheduleWorkbenchSync(120);
      }
      const vid = document.querySelector('#' + WP_LAYER_ID + ' video');
      if (!vid) return;
      if (document.hidden || !document.hasFocus()) {
        try { vid.pause(); } catch {}
      } else {
        try { vid.play()?.catch?.(() => {}); } catch {}
      }
    }

    function isOpticalRimActive() {
      if (stopped || !cfg.enabled || cfg.focusMode || cfg.motionLevel === 'off') return false;
      if (typeof document !== 'undefined' && document.hidden) return false;
      const curInt = cfg.themeIntensity === 'balanced' ? 'optical-neko' : (cfg.themeIntensity || 'optical-neko');
      return curInt === 'optical-neko';
    }

    function clearRimProps(el) {
      if (!el?.style) return;
      el.style.removeProperty('--gk-rx');
      el.style.removeProperty('--gk-ry');
      el.style.removeProperty('--gk-rim-alpha');
    }

    function clearHomeGemTilt() {
      const stage = document.querySelector('#' + HOME_EMBLEM_ID + ' .gk-he-stage');
      if (!stage) return;
      stage.classList.remove('is-tilting');
      for (const prop of ['--gk-gem-rx', '--gk-gem-ry', '--gk-gem-cx', '--gk-gem-cy', '--gk-gem-gx', '--gk-gem-gy']) {
        stage.style.removeProperty(prop);
      }
    }

    function clearAllOpticalRims() {
      if (rimThrottleTimer) {
        clearTimeout(rimThrottleTimer);
        rimThrottleTimer = null;
      }
      if (rimRafId) {
        cancelAnimationFrame(rimRafId);
        rimRafId = 0;
      }
      activeRimTarget = null;
      for (const el of litRimEls) clearRimProps(el);
      litRimEls.clear();
      clearHomeGemTilt();
    }

    function flushOpticalRimFrame() {
      rimRafId = 0;
      if (!isOpticalRimActive()) {
        clearAllOpticalRims();
        return;
      }
      lastRimFlushAt = typeof performance !== 'undefined' ? performance.now() : Date.now();
      const px = lastPtrX;
      const py = lastPtrY;
      const vh = window.innerHeight || 900;
      const vw = window.innerWidth || 1440;
      const maxDist = 220;

      // 候选集合仅包含事件委托命中的当前卡片、已点亮卡片与主输入框（零全树 querySelectorAll）
      const candidates = new Set();
      if (activeRimTarget && activeRimTarget.isConnected) candidates.add(activeRimTarget);
      for (const prevEl of litRimEls) {
        if (prevEl && prevEl.isConnected) candidates.add(prevEl);
      }
      const composerBox = document.getElementById('antigravity.agentSidePanelInputBox');
      const composerCard = composerBox?.querySelector?.('.surface-composer-card') || composerBox?.closest?.('.surface-composer-card');
      if (composerCard && composerCard.isConnected) candidates.add(composerCard);

      const emblem = document.getElementById(HOME_EMBLEM_ID);
      const stage = emblem?.querySelector('.gk-he-stage');
      const measureEmblem = Boolean(emblem && stage && getMotionEnabled());

      // === Phase 1: 严格只读（统一测量 getBoundingClientRect，彻底杜绝 Read-Write-Read 布局抖动） ===
      const rimReads = [];
      for (const el of candidates) {
        const r = el.getBoundingClientRect();
        if (r.width < 8 || r.height < 8 || r.bottom < 0 || r.top > vh || r.right < 0 || r.left > vw) continue;
        rimReads.push({ el, r });
      }
      const emblemRect = measureEmblem ? emblem.getBoundingClientRect() : null;

      // === Phase 2: 严格只写（统一写入 CSS 变量） ===
      const nextLit = new Set();
      for (const item of rimReads) {
        const { el, r } = item;
        const dx = px < r.left ? r.left - px : (px > r.right ? px - r.right : 0);
        const dy = py < r.top ? r.top - py : (py > r.bottom ? py - r.bottom : 0);
        const dist = Math.hypot(dx, dy);
        if (dist <= maxDist) {
          const alpha = Math.pow(Math.max(0, 1 - dist / maxDist), 0.72);
          el.style.setProperty('--gk-rx', (px - r.left).toFixed(1) + 'px');
          el.style.setProperty('--gk-ry', (py - r.top).toFixed(1) + 'px');
          el.style.setProperty('--gk-rim-alpha', alpha.toFixed(3));
          nextLit.add(el);
        }
      }
      for (const prevEl of litRimEls) {
        if (!nextLit.has(prevEl)) clearRimProps(prevEl);
      }
      litRimEls.clear();
      for (const el of nextLit) litRimEls.add(el);

      // 首页中央 3D 晶透星钻鼠标视差（旋转晶体角度 + 焦散反向位移 + 镜面高光追踪）
      if (emblemRect && stage) {
        const cx = emblemRect.left + emblemRect.width / 2;
        const cy = emblemRect.top + emblemRect.height / 2;
        const gDist = Math.hypot(px - cx, py - cy);
        if (emblemRect.width > 16 && gDist <= 320) {
          const nx = Math.max(-1, Math.min(1, (px - cx) / 220));
          const ny = Math.max(-1, Math.min(1, (py - cy) / 220));
          stage.style.setProperty('--gk-gem-rx', (-ny * 8).toFixed(2) + 'deg');
          stage.style.setProperty('--gk-gem-ry', (nx * 10).toFixed(2) + 'deg');
          stage.style.setProperty('--gk-gem-cx', (-nx * 8).toFixed(1) + 'px');
          stage.style.setProperty('--gk-gem-cy', (-ny * 6).toFixed(1) + 'px');
          stage.style.setProperty('--gk-gem-gx', (50 + nx * 30).toFixed(1) + '%');
          stage.style.setProperty('--gk-gem-gy', (50 + ny * 30).toFixed(1) + '%');
          stage.classList.add('is-tilting');
        } else {
          clearHomeGemTilt();
        }
      } else if (stage) {
        clearHomeGemTilt();
      }
    }

    function onRimPointerMove(e) {
      if (!e || !Number.isFinite(e.clientX) || !Number.isFinite(e.clientY)) return;
      if (!isOpticalRimActive()) return;
      const dx = e.clientX - lastMovePtrX;
      const dy = e.clientY - lastMovePtrY;
      if (dx * dx + dy * dy < 16) return;
      lastMovePtrX = e.clientX;
      lastMovePtrY = e.clientY;
      lastPtrX = e.clientX;
      lastPtrY = e.clientY;
      const targetEl = e.target && typeof e.target.closest === 'function' ? e.target.closest(RIM_TARGETS_SEL) : null;
      if (targetEl) activeRimTarget = targetEl;
      const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
      const remain = 32 - (now - lastRimFlushAt);
      if (remain <= 0) {
        if (rimThrottleTimer) {
          clearTimeout(rimThrottleTimer);
          rimThrottleTimer = null;
        }
        if (!rimRafId) {
          rimRafId = requestAnimationFrame(flushOpticalRimFrame);
        }
      } else if (!rimThrottleTimer && !rimRafId) {
        // 节流窗口内补 trailing 调度，确保最后一次指针停留采样绝不丢失
        rimThrottleTimer = setTimeout(() => {
          rimThrottleTimer = null;
          if (!stopped && !rimRafId && isOpticalRimActive()) {
            rimRafId = requestAnimationFrame(flushOpticalRimFrame);
          }
        }, remain);
      }
    }

    function onRimPointerLeave() {
      lastPtrX = -9999;
      lastPtrY = -9999;
      lastMovePtrX = -9999;
      lastMovePtrY = -9999;
      clearAllOpticalRims();
    }

    function syncNightLamp() {
      let el = document.getElementById(NIGHT_LAYER_ID);
      const hr = new Date().getHours();
      const inNightWindow = hr >= 23 || hr < 5;
      const shouldShow = Boolean(
        cfg.enabled &&
        cfg.linkages?.nightLamp !== false &&
        (inNightWindow || cfg.linkages?.nightLampPreview)
      );
      if (!shouldShow) {
        if (el) el.classList.remove('is-visible');
        return;
      }
      if (!el) {
        el = document.createElement('div');
        el.id = NIGHT_LAYER_ID;
        document.body?.appendChild(el);
      }
      el.classList.add('is-visible');

      const todayKey = new Date().toISOString().slice(0, 10);
      let lastNightToastDay = '';
      try { lastNightToastDay = localStorage.getItem(NIGHT_TOAST_KEY) || ''; } catch {}
      if (inNightWindow && lastNightToastDay !== todayKey) {
        try { localStorage.setItem(NIGHT_TOAST_KEY, todayKey); } catch {}
        showSpeechBubble('夜深啦，基米窝小夜灯已温柔点亮，记得早点休息喵🌙', 4200);
      }
    }

    function triggerAuroraSweep(role) {
      if (!getMotionEnabled() || cfg.linkages?.roleSwitchAurora === false) return;
      const now = Date.now();
      if (now - lastSweepAt < 1200) return;
      lastSweepAt = now;
      let sweep = document.getElementById(AURORA_SWEEP_ID);
      if (!sweep) {
        sweep = document.createElement('div');
        sweep.id = AURORA_SWEEP_ID;
        document.body?.appendChild(sweep);
      }
      const pal = ROLE_PALETTES[role] || ROLE_PALETTES.neon;
      sweep.style.background = pal.gradient;
      sweep.classList.remove('is-sweeping');
      void sweep.offsetWidth;
      sweep.classList.add('is-sweeping');
    }

    function isBubbleAnchorVisible(el, vw, vh) {
      if (!el || !el.isConnected || typeof el.getBoundingClientRect !== 'function') return null;
      if (el.classList?.contains('is-hidden') || el.closest?.('.is-hidden')) return null;
      try {
        const cs = typeof getComputedStyle === 'function' ? getComputedStyle(el) : null;
        if (cs && (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0)) return null;
      } catch {}
      const r = el.getBoundingClientRect();
      if (!r || !Number.isFinite(r.left) || !Number.isFinite(r.top)) return null;
      if (r.width <= 4 || r.height <= 4) return null;
      if (r.right <= 2 || r.left >= vw - 2 || r.bottom <= 2 || r.top >= vh - 2) return null;
      return r;
    }

    function refineBubbleAnchorEl(el) {
      if (!el || !el.isConnected) return null;
      if (el.id === HOME_EMBLEM_ID) {
        return el.querySelector?.('.gk-he-stage') || el;
      }
      if (el.id === ctx.dockId) {
        return el.querySelector?.('.gk-dock-cat') || el;
      }
      return el;
    }

    function resolveBubbleAnchorTarget(anchor, roleKey, vw, vh) {
      const explicitEl = refineBubbleAnchorEl(
        anchor && typeof anchor.getBoundingClientRect === 'function' ? anchor : anchor?.el
      );
      const explicitRect = isBubbleAnchorVisible(explicitEl, vw, vh);
      if (explicitRect) {
        return {
          el: explicitEl,
          x: explicitRect.left + explicitRect.width / 2,
          top: explicitRect.top,
          bottom: explicitRect.bottom,
          dynamic: false,
        };
      }

      if (
        anchor &&
        typeof anchor.x === 'number' &&
        typeof anchor.y === 'number' &&
        Number.isFinite(anchor.x) &&
        Number.isFinite(anchor.y) &&
        (anchor.x > 4 || anchor.y > 4) &&
        anchor.x >= 0 && anchor.x <= vw &&
        anchor.y >= 0 && anchor.y <= vh
      ) {
        return {
          el: null,
          x: anchor.x,
          top: anchor.y - 14,
          bottom: anchor.y + 14,
          dynamic: false,
        };
      }

      // 1. 优先锁定可见 Dock 中的小猫本体（无论左/右停靠、任意尺寸均严格对准猫头中心）
      const dock = document.getElementById(ctx.dockId);
      if (dock && dock.isConnected && !dock.classList.contains('is-hidden')) {
        const cat = dock.querySelector?.('.gk-dock-cat') || dock;
        const dr = isBubbleAnchorVisible(cat, vw, vh);
        if (dr && !(Math.abs(dr.left) < 1 && Math.abs(dr.top) < 1)) {
          return {
            el: cat,
            x: dr.left + dr.width / 2,
            top: dr.top,
            bottom: dr.bottom,
            dynamic: true,
          };
        }
      }

      // 2. ask_question 提问舞台激活（Dock 隐藏）时，锁定思考小猫本体
      const askStage = document.querySelector?.('[data-gk-ask-stage="1"]');
      if (askStage && askStage.isConnected) {
        const askTarget = askStage.querySelector?.('.gk-ask-ponder-img') || askStage.querySelector?.('.gk-ask-thought-bubble') || askStage;
        const ar = isBubbleAnchorVisible(askTarget, vw, vh);
        if (ar) {
          return {
            el: askTarget,
            x: ar.left + ar.width / 2,
            top: ar.top,
            bottom: ar.bottom,
            dynamic: true,
          };
        }
      }

      // 3. 首页舞台激活时，锁定正在说话的对应角色小猫
      const homeStage = document.getElementById(HOME_STAGE_ID);
      if (homeStage && homeStage.isConnected) {
        const actor = (roleKey && homeStage.querySelector?.('.gk-home-actor[data-home-role="' + roleKey + '"]'))
          || homeStage.querySelector?.('.gk-home-actor')
          || homeStage;
        const hr = isBubbleAnchorVisible(actor, vw, vh);
        if (hr) {
          return {
            el: actor,
            x: hr.left + hr.width / 2,
            top: hr.top,
            bottom: hr.bottom,
            dynamic: true,
          };
        }
      }

      // 4. 首页星钻可见时，锁定星钻核心
      const emblem = document.getElementById(HOME_EMBLEM_ID);
      if (emblem && emblem.isConnected) {
        const gemStage = emblem.querySelector?.('.gk-he-stage') || emblem;
        const er = isBubbleAnchorVisible(gemStage, vw, vh);
        if (er) {
          return {
            el: gemStage,
            x: er.left + er.width / 2,
            top: er.top,
            bottom: er.bottom,
            dynamic: true,
          };
        }
      }

      // 5. 输入栏可见时，对齐输入栏安全上沿（跟随 Dock 左右习惯）
      const inputBox = document.getElementById('antigravity.agentSidePanelInputBox');
      const composer = inputBox?.closest?.('.surface-composer-card, .surface-composer') || inputBox;
      const cr = isBubbleAnchorVisible(composer, vw, vh);
      if (cr) {
        const dockCfg = getDockConfig();
        const cx = dockCfg.side === 'right'
          ? Math.max(cr.left + 48, cr.right - 72)
          : Math.min(cr.right - 48, cr.left + 72);
        return {
          el: composer,
          x: cx,
          top: cr.top,
          bottom: cr.bottom,
          dynamic: true,
          composerSide: dockCfg.side === 'right' ? 'right' : 'left',
        };
      }

      // 6. 最终兜底：优先使用主聊天/首页视口中心（避免因左侧边栏导致视觉偏左）
      const mainPane = document.querySelector?.('[data-testid="conversation-view"], .agy-home');
      const mr = isBubbleAnchorVisible(mainPane, vw, vh);
      const fallbackX = mr ? mr.left + mr.width / 2 : vw / 2;
      const fallbackTop = Math.max(96, vh - 120);
      return {
        el: null,
        x: fallbackX,
        top: fallbackTop,
        bottom: Math.min(vh - 24, fallbackTop + 32),
        dynamic: true,
      };
    }

    /** 立即收起当前头顶气泡并清理关联计时器与重定位监听器 */
    function dismissSpeechBubble() {
      if (typeof activeBubbleCleanup === 'function') {
        try { activeBubbleCleanup(); } catch {}
        activeBubbleCleanup = null;
      }
      try {
        document.querySelectorAll('.gk-speech-bubble').forEach((n) => n.remove());
      } catch {}
    }

    function showSpeechBubble(text, duration = 2600, anchor = null) {
      dismissSpeechBubble();
      const roleKey = anchor && typeof anchor === 'object' && anchor.role ? String(anchor.role) : '';

      const b = document.createElement('div');
      b.className = 'gk-speech-bubble';
      b.textContent = text;
      if (roleKey && ROLE_PALETTES[roleKey]) {
        b.style.setProperty('--gk-bubble-accent', ROLE_PALETTES[roleKey].primary);
      }
      b.style.visibility = 'hidden';
      b.style.left = '0px';
      b.style.top = '0px';
      document.body?.appendChild(b);

      let trackedEl = null;
      let isDynamicAnchor = false;
      let composerSide = '';
      let lastTarget = null;
      let disposed = false;
      let rafSyncId = 0;
      let settleRaf1 = 0;
      let settleRaf2 = 0;
      let hideTimer = 0;
      let ro = null;

      function applyBubblePosition(target) {
        if (disposed || !b.isConnected || !target) return;
        const vw = window.innerWidth || 1280;
        const vh = window.innerHeight || 800;
        const padX = 12;
        const topSafe = 44;
        const bottomSafe = 14;
        const gap = 12;

        // 先重置位置到原点以获取自然单行/多行宽度，再落地后二阶段校验防止靠边折行砸穿锚点
        b.style.left = '0px';
        b.style.top = '0px';
        const r1 = b.getBoundingClientRect ? b.getBoundingClientRect() : null;
        let bw = Math.ceil((r1 && r1.width) || b.offsetWidth || 200);
        let bh = Math.ceil((r1 && r1.height) || b.offsetHeight || 42);
        bw = Math.min(Math.max(48, bw), Math.max(48, vw - padX * 2));

        const anchorX = Math.max(padX, Math.min(vw - padX, target.x));
        let left = Math.max(padX, Math.min(Math.max(padX, vw - bw - padX), Math.round(anchorX - bw / 2)));
        b.style.left = left + 'px';

        // 二阶段防折行校验：写入目标 left 后重测真实宽高，保证靠右时不会因换行变高盖住锚点
        const r2 = b.getBoundingClientRect ? b.getBoundingClientRect() : null;
        const finalW = Math.ceil((r2 && r2.width) || b.offsetWidth || bw);
        const finalH = Math.ceil((r2 && r2.height) || b.offsetHeight || bh);
        if (finalW !== bw || left + finalW > vw - padX) {
          left = Math.max(padX, Math.min(Math.max(padX, vw - finalW - padX), Math.round(anchorX - finalW / 2)));
          b.style.left = left + 'px';
        }

        let top = Math.round(target.top - finalH - gap);
        let placeBelow = false;
        if (top < topSafe) {
          const belowTop = Math.round(target.bottom + gap);
          if (belowTop + finalH <= vh - bottomSafe || (vh - belowTop) >= (target.top - topSafe)) {
            top = Math.max(topSafe, Math.min(Math.max(topSafe, vh - finalH - bottomSafe), belowTop));
            placeBelow = true;
          } else {
            top = Math.max(topSafe, Math.min(Math.max(topSafe, vh - finalH - bottomSafe), top));
          }
        } else if (top + finalH > vh - bottomSafe) {
          top = Math.max(topSafe, vh - finalH - bottomSafe);
        }

        b.classList.toggle('is-below', placeBelow);
        const tailX = Math.max(16, Math.min(Math.max(16, finalW - 16), Math.round(anchorX - left)));
        b.style.top = top + 'px';
        b.style.setProperty('--gk-tail-x', tailX + 'px');
        lastTarget = target;
      }

      function computeLiveTarget() {
        const vw = window.innerWidth || 1280;
        const vh = window.innerHeight || 800;
        if (trackedEl) {
          const tr = isBubbleAnchorVisible(trackedEl, vw, vh);
          if (tr && !(trackedEl.classList?.contains('gk-dock-cat') && Math.abs(tr.left) < 1 && Math.abs(tr.top) < 1)) {
            const x = composerSide
              ? (composerSide === 'right' ? Math.max(tr.left + 48, tr.right - 72) : Math.min(tr.right - 48, tr.left + 72))
              : (tr.left + tr.width / 2);
            return { el: trackedEl, x, top: tr.top, bottom: tr.bottom, dynamic: isDynamicAnchor, composerSide };
          }
          if (isDynamicAnchor) {
            const next = resolveBubbleAnchorTarget(null, roleKey, vw, vh);
            if (next && next.el) {
              trackedEl = next.el;
              composerSide = next.composerSide || '';
              return next;
            }
          }
          return lastTarget;
        }
        if (isDynamicAnchor) {
          const next = resolveBubbleAnchorTarget(null, roleKey, vw, vh);
          if (next) {
            if (next.el) {
              trackedEl = next.el;
              composerSide = next.composerSide || '';
            }
            return next;
          }
        }
        return lastTarget;
      }

      function scheduleReposition() {
        if (disposed || rafSyncId) return;
        if (typeof requestAnimationFrame === 'function') {
          rafSyncId = requestAnimationFrame(() => {
            rafSyncId = 0;
            if (disposed || !b.isConnected) return;
            const next = computeLiveTarget();
            if (next) applyBubblePosition(next);
          });
        } else {
          const next = computeLiveTarget();
          if (next) applyBubblePosition(next);
        }
      }

      function cleanup() {
        if (disposed) return;
        disposed = true;
        if (hideTimer) clearTimeout(hideTimer);
        if (rafSyncId && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(rafSyncId);
        if (settleRaf1 && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(settleRaf1);
        if (settleRaf2 && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(settleRaf2);
        try { window.removeEventListener('resize', scheduleReposition); } catch {}
        try { window.removeEventListener('scroll', scheduleReposition, true); } catch {}
        try { ro?.disconnect?.(); } catch {}
        ro = null;
        if (b.isConnected) b.remove();
        if (activeBubbleCleanup === cleanup) activeBubbleCleanup = null;
      }

      activeBubbleCleanup = cleanup;
      b.addEventListener('click', cleanup);

      const vw0 = window.innerWidth || 1280;
      const vh0 = window.innerHeight || 800;
      const initialTarget = resolveBubbleAnchorTarget(anchor, roleKey, vw0, vh0);
      trackedEl = initialTarget.el || null;
      isDynamicAnchor = Boolean(initialTarget.dynamic);
      composerSide = initialTarget.composerSide || '';
      applyBubblePosition(initialTarget);
      b.style.visibility = '';

      try { window.addEventListener('resize', scheduleReposition, { passive: true }); } catch {}
      try { window.addEventListener('scroll', scheduleReposition, { capture: true, passive: true }); } catch {}
      if (typeof ResizeObserver === 'function' && trackedEl) {
        try {
          ro = new ResizeObserver(scheduleReposition);
          ro.observe(trackedEl);
          const dockParent = trackedEl.closest?.('#' + ctx.dockId);
          if (dockParent && dockParent !== trackedEl) ro.observe(dockParent);
        } catch {}
      }
      if (typeof requestAnimationFrame === 'function') {
        settleRaf1 = requestAnimationFrame(() => {
          settleRaf1 = 0;
          scheduleReposition();
          settleRaf2 = requestAnimationFrame(() => {
            settleRaf2 = 0;
            scheduleReposition();
          });
        });
      }

      hideTimer = setTimeout(cleanup, duration);
    }

    /** 释放高可见度彩色发光 SVG 爪印/星芒/晶棱星尘雨 */
    function spawnStardust(originX, originY, count = 32, mode = 'confetti', roleOverride = '') {
      if (cfg.focusMode && mode !== 'force') return;
      const pal = ROLE_PALETTES[roleOverride] || ROLE_PALETTES[resolveActiveRoleId(ctx.getActivity())] || ROLE_PALETTES.neon;
      const colors = [pal.primary, pal.accent2, pal.accent3, '#a855f7', '#ec4899'];
      const kinds = mode === 'paw' ? ['paw', 'paw', 'star', 'prism'] : ['star', 'paw', 'prism'];
      const actualCount = mode === 'paw' ? Math.max(32, count) : Math.max(16, count);
      for (let i = 0; i < actualCount; i++) {
        const sizePx = mode === 'paw' ? Math.round(24 + Math.random() * 14) : Math.round(20 + Math.random() * 10);
        const col = colors[i % colors.length];
        const p = makeGlowingSvgParticle(kinds[i % kinds.length], sizePx, col, pal.glow);
        p.className = 'gk-stardust-particle';
        const x = mode === 'paw'
          ? Math.round(Math.random() * (window.innerWidth - 48) + 24)
          : Math.round(originX + (Math.random() - 0.5) * 200);
        const y = mode === 'paw'
          ? Math.round(-28 - Math.random() * 60)
          : Math.round(originY - 14 - Math.random() * 26);
        const durSec = mode === 'paw' ? (2.8 + Math.random() * 1.5) : (1.1 + Math.random() * 0.5);
        p.style.left = x + 'px';
        p.style.top = y + 'px';
        p.style.setProperty('--dx', Math.round((Math.random() - 0.5) * 140) + 'px');
        p.style.setProperty('--dy', (mode === 'paw' ? Math.round(window.innerHeight * 0.85 + Math.random() * 160) : Math.round(-65 - Math.random() * 80)) + 'px');
        p.style.setProperty('--rot', Math.round((Math.random() - 0.5) * 340) + 'deg');
        p.style.setProperty('--dur', durSec.toFixed(2) + 's');
        document.body?.appendChild(p);
        setTimeout(() => { if (p.isConnected) p.remove(); }, Math.round(durSec * 1000) + 150);
      }
    }

    function triggerHiveParadeBurst(role, source = 'host') {
      const now = Date.now();
      if (now - lastBurstAt < 1800) return;
      lastBurstAt = now;
      if (cfg.focusMode && source === 'auto') return;

      document.querySelectorAll('.gk-parade-overlay, .gk-parade-banner').forEach((n) => n.remove());
      const banner = document.createElement('div');
      banner.className = 'gk-parade-banner';
      banner.textContent = '💥 捅了基米窝！5 位哈基米全员集结巡游喵~';
      document.body?.appendChild(banner);
      setTimeout(() => { if (banner.isConnected) banner.remove(); }, 3400);

      const overlay = document.createElement('div');
      overlay.className = 'gk-parade-overlay';
      const track = document.createElement('div');
      track.className = 'gk-parade-track';
      for (const r of ['neon', 'hydrogen', 'helium', 'carbon', 'claude', 'gpt']) {
        const img = document.createElement('img');
        img.src = \`\${ctx.server}/gemineko-sprites/\${r}-running.png?q=\${getSpriteQuality()}&v=0.7.10\`;
        img.alt = r;
        track.appendChild(img);
      }
      overlay.appendChild(track);
      document.body?.appendChild(overlay);
      setTimeout(() => { if (overlay.isConnected) overlay.remove(); }, 3700);

      spawnStardust(window.innerWidth / 2, window.innerHeight - 110, 26, 'force');
      if (source === 'host') {
        postEvent({ type: 'hive-poke-burst', role, combo: 5, source: 'host' });
      }
    }
`;
}
