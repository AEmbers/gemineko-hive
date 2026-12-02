/**
 * @file Gemineko Hive 第 14 号槽位 `telemetry-deck` 离轴全息光学渲染与体积光束引擎。
 * 提供：
 * 1. 输入框右上角四角星芒光学发射源 SVG（随范式微变：光锥星源 / 棱锥星源 / 干涉星源）；
 * 2. 离轴体积光束投影层 Canvas 2D 引擎（右上角星源 -> 左上斜角光锥 + 相干激光线 + 对象池微光子）；
 * 3. 3 套空中正面成像范式：`holo-cone` / `holo-prism` / `holo-nebula`，字号底线 >=11px；
 * 4. 锁相微缩浮标 (Pin) 与全息光学战报 PNG 导出。
 */

export const HOLO_PARADIGM_IDS = Object.freeze(['holo-cone', 'holo-prism', 'holo-nebula']);

/**
 * 构建可内联至宿主浏览器的全息渲染辅助代码片段（零外部依赖）。
 * 依赖宿主作用域中已定义的：escapeHtml, formatCompactTokens, formatDurationShort, getGroupLabel, PACK_META, ROLE_META, INSTANCE_ID, syncingQuota。
 * @returns {string}
 */
export function buildHoloRenderersSnippet() {
  return `
  /* ==================== 1. 输入框右上角四角星芒光学发射源 SVG ==================== */
  function buildHoloTriggerSvg(renderer, m, scheme) {
    const isDark = scheme !== 'light';
    const isOfflineMode = Boolean(m?.isOffline);
    const ctxRatio = Math.max(0, Math.min(1, Number(m?.current?.contextRatio) || 0));
    const qSynced = Boolean(m?.quota?.synced && m?.quota?.effectiveRemainingPct !== null);
    const qRatio = qSynced ? Math.max(0, Math.min(1, Number(m.quota.effectiveRemainingPct) / 100)) : 0.65;
    const isAlert = Boolean(m?.isAlert);

    const roleKey = String(m?.current?.role || 'neon');
    const roleColors = {
      neon: isDark ? ['#A855F7', '#38BDF8', '#F472B6'] : ['#7C3AED', '#0284C7', '#DB2777'],
      hydrogen: isDark ? ['#38BDF8', '#67E8F9', '#818CF8'] : ['#0284C7', '#0891B2', '#6366F1'],
      carbon: isDark ? ['#60A5FA', '#818CF8', '#38BDF8'] : ['#2563EB', '#4F46E5', '#0284C7'],
      claude: isDark ? ['#FB923C', '#FBBF24', '#F472B6'] : ['#EA580C', '#D97706', '#E11D48'],
      gpt: isDark ? ['#34D399', '#2DD4BF', '#38BDF8'] : ['#059669', '#0D9488', '#0284C7'],
    };
    const rc = roleColors[roleKey] || roleColors.neon;

    const cPrimary = isAlert
      ? '#FB7185'
      : (isOfflineMode ? '#F59E0B' : rc[0]);
    const cAccent = isAlert
      ? '#F59E0B'
      : (isOfflineMode ? '#FBBF24' : rc[1]);
    const cWarm = rc[2];
    const cTrack = isDark ? 'rgba(148,163,184,0.22)' : 'rgba(15,23,42,0.14)';

    const rArc = 9.8;
    const cArc = 2 * Math.PI * rArc;
    const ctxDash = (cArc * Math.max(0.08, ctxRatio)).toFixed(1) + ' ' + cArc.toFixed(1);
    const starPath = 'M12 4.6 L13.45 10.55 L19.4 12 L13.45 13.45 L12 19.4 L10.55 13.45 L4.6 12 L10.55 10.55 Z';

    if (renderer === 'holo-prism') {
      // 棱锥星源：晶面菱框 + 四角发光星核 + 进度微光弧
      const gid = 'gk-hp-trig-' + INSTANCE_ID;
      return \`<svg class="gk-td-trig-svg" viewBox="0 0 24 24" aria-hidden="true">
        <defs>
          <linearGradient id="\${gid}" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="\${cPrimary}" />
            <stop offset="60%" stop-color="\${cAccent}" />
            <stop offset="100%" stop-color="\${cWarm}" />
          </linearGradient>
        </defs>
        <circle cx="12" cy="12" r="\${rArc}" fill="none" stroke="\${cTrack}" stroke-width="1.2" />
        <circle cx="12" cy="12" r="\${rArc}" fill="none" stroke="url(#\${gid})" stroke-width="1.5" stroke-linecap="round" stroke-dasharray="\${ctxDash}" transform="rotate(-90 12 12)" />
        <polygon points="12,3.4 20.6,12 12,20.6 3.4,12" fill="none" stroke="\${cAccent}" stroke-width="0.95" opacity="0.65" />
        <path d="\${starPath}" fill="url(#\${gid})" />
        <circle cx="12" cy="12" r="1.5" fill="#FFFFFF" />
      </svg>\`;
    }

    if (renderer === 'holo-nebula') {
      // 干涉星源：双环干涉轨道 + 轨道微光子 + 四角发光星核
      const rIn = 6.8;
      const cIn = 2 * Math.PI * rIn;
      const qDash = qSynced ? ((cArc * Math.max(0.08, qRatio)).toFixed(1) + ' ' + cArc.toFixed(1)) : '2.8 2.8';
      const inDash = (cIn * Math.max(0.10, ctxRatio)).toFixed(1) + ' ' + cIn.toFixed(1);
      return \`<svg class="gk-td-trig-svg" viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="\${rArc}" fill="none" stroke="\${cTrack}" stroke-width="1.15" />
        <circle cx="12" cy="12" r="\${rArc}" fill="none" stroke="\${qSynced ? cPrimary : '#94A3B8'}" stroke-width="1.45" stroke-linecap="round" stroke-dasharray="\${qDash}" transform="rotate(-90 12 12)" />
        <circle cx="12" cy="12" r="\${rIn}" fill="none" stroke="\${cAccent}" stroke-width="1.25" stroke-linecap="round" stroke-dasharray="\${inDash}" transform="rotate(-90 12 12)" opacity="0.86" />
        <g class="gk-holo-spin">
          <circle cx="12" cy="2.2" r="1.35" fill="\${cWarm}" />
        </g>
        <path d="M12 6.2 L13.2 10.8 L17.8 12 L13.2 13.2 L12 17.8 L10.8 13.2 L6.2 12 L10.8 10.8 Z" fill="\${cPrimary}" />
        <circle cx="12" cy="12" r="1.3" fill="#FFFFFF" />
      </svg>\`;
    }

    if (renderer === 'archive-console') {
      return \`<svg class="gk-td-trig-svg" viewBox="0 0 24 24" aria-hidden="true">
        <polygon points="12,2.5 21.5,12 12,21.5 2.5,12" fill="\${isDark ? 'rgba(139,92,246,0.18)' : 'rgba(99,102,241,0.14)'}" stroke="\${cPrimary}" stroke-width="1.25" stroke-linejoin="round" />
        <path d="M12 6.6 L13.2 10.8 L17.4 12 L13.2 13.2 L12 17.4 L10.8 13.2 L6.6 12 L10.8 10.8 Z" fill="\${cAccent}" />
        <circle cx="12" cy="12" r="1.4" fill="#FFFFFF" />
      </svg>\`;
    }

    // 默认 holo-cone（光锥星源）：发光四角星芒 + 上左斜向微射羽 + 上下文微光弧
    const gid = 'gk-hc-trig-' + INSTANCE_ID;
    return \`<svg class="gk-td-trig-svg" viewBox="0 0 24 24" aria-hidden="true">
      <defs>
        <linearGradient id="\${gid}" x1="1" y1="1" x2="0" y2="0">
          <stop offset="0%" stop-color="\${cAccent}" />
          <stop offset="55%" stop-color="\${cPrimary}" />
          <stop offset="100%" stop-color="#FFFFFF" />
        </linearGradient>
      </defs>
      <circle cx="12" cy="12" r="\${rArc}" fill="none" stroke="\${cTrack}" stroke-width="1.2" />
      <circle cx="12" cy="12" r="\${rArc}" fill="none" stroke="\${cPrimary}" stroke-width="1.5" stroke-linecap="round" stroke-dasharray="\${ctxDash}" transform="rotate(-90 12 12)" />
      <line x1="10.2" y1="10.2" x2="4.6" y2="4.6" stroke="\${cPrimary}" stroke-width="1" opacity="0.62" stroke-linecap="round" />
      <g class="gk-holo-spin">
        <circle cx="5.2" cy="5.2" r="1.15" fill="\${cAccent}" opacity="0.88" />
      </g>
      <path d="\${starPath}" fill="url(#\${gid})" />
      <circle cx="12" cy="12" r="1.55" fill="#FFFFFF" />
    </svg>\`;
  }

  /* ==================== 2. 共享高对比度数据组件（字号底线 >=11px） ==================== */
  function buildInterferenceQuotaSvg(m, scheme, size) {
    const sz = Number(size) || 118;
    const isDark = scheme !== 'light';
    const isOfflineMode = Boolean(m?.isOffline);
    const q = m.quota || {};
    const synced = Boolean(q.synced && q.effectiveRemainingPct !== null);
    const wkPct = synced && q.weeklyRemainingPct !== null ? q.weeklyRemainingPct : (synced ? q.effectiveRemainingPct : null);
    const fhPct = synced && q.fiveHourRemainingPct !== null ? q.fiveHourRemainingPct : (synced ? q.effectiveRemainingPct : null);

    const track = isDark ? 'rgba(148,163,184,0.18)' : 'rgba(15,23,42,0.11)';
    const c5h = isOfflineMode ? '#F59E0B' : (fhPct !== null && fhPct <= 20 ? '#F59E0B' : (isDark ? '#38BDF8' : '#0284C7'));
    const cWk = isOfflineMode ? '#D97706' : (wkPct !== null && wkPct <= 20 ? '#FB7185' : (isDark ? '#A78BFA' : '#6366F1'));
    const cFringe = isDark ? 'rgba(148,163,184,0.24)' : 'rgba(2,132,199,0.22)';
    const inkMain = isDark ? '#F8FAFC' : '#0F172A';
    const inkSub = isDark ? '#94A3B8' : '#475569';
    const monoFont = "'JetBrains Mono', 'Cascadia Mono', 'Consolas', ui-monospace, monospace";
    const sansFont = "'Inter', 'PingFang SC', 'Microsoft YaHei UI', 'Segoe UI', system-ui, sans-serif";

    const rOut = 51;
    const cOut = 2 * Math.PI * rOut;
    const rIn = 38;
    const cIn = 2 * Math.PI * rIn;

    // 未同步时保持相位失锁虚线干涉环，严禁假报 0%
    const wkDash = wkPct !== null ? ((cOut * Math.max(0.03, wkPct / 100)).toFixed(1) + ' ' + cOut.toFixed(1)) : '5 6';
    const fhDash = fhPct !== null ? ((cIn * Math.max(0.03, fhPct / 100)).toFixed(1) + ' ' + cIn.toFixed(1)) : '4 5';

    const centerVal = synced ? (q.effectiveRemainingPct + '%') : '待同步';
    const centerSub = synced ? (q.planLabel || '双池余量') : '相位失锁';

    const ticks = [0, 45, 90, 135, 180, 225, 270, 315].map((deg) => {
      const rad = (deg * Math.PI) / 180;
      const x1 = (64 + Math.cos(rad) * 57).toFixed(1);
      const y1 = (64 + Math.sin(rad) * 57).toFixed(1);
      const x2 = (64 + Math.cos(rad) * 60.5).toFixed(1);
      const y2 = (64 + Math.sin(rad) * 60.5).toFixed(1);
      return \`<line x1="\${x1}" y1="\${y1}" x2="\${x2}" y2="\${y2}" stroke="\${cFringe}" stroke-width="1" />\`;
    }).join('');

    return \`<svg class="gk-holo-ring-svg" style="width:\${sz}px;height:\${sz}px;" viewBox="0 0 128 128" aria-hidden="true">
      \${ticks}
      <circle cx="64" cy="64" r="\${rOut}" fill="none" stroke="\${track}" stroke-width="4.8" />
      <circle cx="64" cy="64" r="\${rOut}" fill="none" stroke="\${wkPct !== null ? cWk : '#94A3B8'}" stroke-width="4.8" stroke-linecap="round" stroke-dasharray="\${wkDash}" transform="rotate(-90 64 64)" class="\${wkPct === null ? 'gk-holo-phase-drift' : ''}" />
      <circle cx="64" cy="64" r="\${rIn}" fill="none" stroke="\${track}" stroke-width="4.5" />
      <circle cx="64" cy="64" r="\${rIn}" fill="none" stroke="\${fhPct !== null ? c5h : '#94A3B8'}" stroke-width="4.5" stroke-linecap="round" stroke-dasharray="\${fhDash}" transform="rotate(-90 64 64)" class="\${fhPct === null ? 'gk-holo-phase-rev' : ''}" />
      <text x="64" y="61" text-anchor="middle" fill="\${inkMain}" font-family="\${synced ? monoFont : sansFont}" font-size="\${synced ? 20 : 14}" font-weight="700">\${centerVal}</text>
      <text x="64" y="79" text-anchor="middle" fill="\${synced ? inkSub : '#F59E0B'}" font-family="\${sansFont}" font-size="11" font-weight="600">\${escapeHtml(centerSub)}</text>
    </svg>\`;
  }

  function buildQuotaBlockHtml(m, scheme, zh, ringSize) {
    const q = m.quota || {};
    const synced = Boolean(q.synced && q.effectiveRemainingPct !== null);
    const qGroups = ['gemini', 'claude_gpt', 'orchestrator'];
    const groupTabsHtml = qGroups.map((g) => (
      \`<button type="button" class="gk-holo-gtab\${q.activeGroup === g ? ' is-on' : ''}" data-td-qgroup="\${g}">\${escapeHtml(getGroupLabel(g, zh))}</button>\`
    )).join('');

    const fhValText = synced
      ? (q.fiveHourRemainingPct !== null ? (q.fiveHourRemainingPct + '%') : (q.weeklyRemainingPct !== null ? (zh ? '周单池' : 'Weekly') : (zh ? '待同步' : 'Unsynced')))
      : (zh ? '待同步' : 'Unsynced');
    const wkValText = synced
      ? (q.weeklyRemainingPct !== null ? (q.weeklyRemainingPct + '%') : (q.fiveHourRemainingPct !== null ? '—' : (zh ? '待同步' : 'Unsynced')))
      : (zh ? '待同步' : 'Unsynced');

    const fhMeta = [
      q.fiveHourResetInMs > 0 ? ('重置 ' + formatDurationShort(q.fiveHourResetInMs)) : '',
      q.fiveHourEtaMs ? ('ETA ~' + formatDurationShort(q.fiveHourEtaMs)) : '',
    ].filter(Boolean).join(' · ') || (synced ? (zh ? '5h 滚动配额池' : '5h Rolling Pool') : (zh ? '相位失锁 · 尚未捕获' : 'Phase unlocked'));

    const wkMeta = [
      q.weeklyResetInMs > 0 ? ('重置 ' + formatDurationShort(q.weeklyResetInMs)) : '',
      q.weeklyEtaMs ? ('ETA ~' + formatDurationShort(q.weeklyEtaMs)) : '',
    ].filter(Boolean).join(' · ') || (synced ? (zh ? '周周期配额池' : 'Weekly Pool') : (zh ? '点击下方同步官方余量' : 'Click Sync below'));

    return \`
      <div class="gk-holo-kicker">
        <span class="gk-holo-kicker-title"><span class="gk-holo-kicker-dot"></span>\${zh ? '双池配额' : 'Dual-Pool Quota'}</span>
        <span class="gk-holo-gtabs">\${groupTabsHtml}</span>
      </div>
      <div class="gk-holo-ring-wrap">
        \${buildInterferenceQuotaSvg(m, scheme, ringSize || 118)}
        <div class="gk-holo-pool-col">
          <div class="gk-holo-pool-line">
            <div>
              <div class="gk-holo-label">5h 滚动环</div>
              <div class="gk-holo-sub">\${escapeHtml(fhMeta)}</div>
            </div>
            <div class="gk-holo-num-md" style="color:\${synced ? 'var(--holo-cyan)' : 'var(--holo-ink-dim)'};">\${fhValText}</div>
          </div>
          <div class="gk-holo-pool-line is-week">
            <div>
              <div class="gk-holo-label">Weekly 周环</div>
              <div class="gk-holo-sub">\${escapeHtml(wkMeta)}</div>
            </div>
            <div class="gk-holo-num-md" style="color:\${synced ? 'var(--holo-violet)' : 'var(--holo-ink-dim)'};">\${wkValText}</div>
          </div>
          \${!synced ? \`
            <button type="button" class="gk-holo-sync-cta" data-td-sync-quota="1" style="align-self:flex-start;">
              \${syncingQuota ? '⚡ 正在扫描官方配额…' : '⚡ 一键同步官方配额'}
            </button>
          \` : ''}
        </div>
      </div>
    \`;
  }

  function buildPrismBlockHtml(m, scheme, zh) {
    const isDark = scheme !== 'light';
    const isOfflineMode = Boolean(m?.isOffline);
    const ctxPct = Math.max(0, Math.min(100, Number(m.current.contextPct) || 0));
    const ctxScale = (Math.max(ctxPct > 0 ? 3 : 0, ctxPct) / 100).toFixed(4);
    const cachePct = Math.max(0, Math.min(100, Number(m.today.cacheHitPct || m.current.cacheHitPct) || 0));
    const usedTokens = Number(m.current.usedTokens) || 0;
    const contextLimit = Math.max(10_000, Number(m.current.contextLimit) || 500_000);
    const compressAtTokens = Math.round(contextLimit * 0.85);
    const headroomTokens = Math.max(0, compressAtTokens - usedTokens);
    const isNearCompact = ctxPct >= 85;

    const cCtx = isNearCompact
      ? '#FB7185'
      : (isOfflineMode ? '#F59E0B' : (isDark ? '#38BDF8' : '#0284C7'));
    const segCount = 24;
    const litCount = ctxPct <= 0 ? 0 : Math.max(1, Math.round((ctxPct / 100) * segCount));
    const segsHtml = Array.from({ length: segCount }, (_, i) => {
      const lit = i < litCount;
      const ratio = (i + 1) / segCount;
      let col = '';
      let cls = 'gk-holo-ctx-seg';
      if (lit) {
        cls += ' is-lit';
        if (isOfflineMode) {
          col = ratio > 0.7 ? '#FBBF24' : '#F59E0B';
        } else if (ratio >= 0.85 || isNearCompact) {
          cls += ' is-hot';
          col = '#FB7185';
        } else if (ratio >= 0.55) {
          cls += ' is-mid';
          col = isDark ? '#A78BFA' : '#6366F1';
        } else {
          col = isDark ? '#38BDF8' : '#0284C7';
        }
      }
      return \`<span class="\${cls}"\${col ? \` style="background:\${col};"\` : ''}></span>\`;
    }).join('');

    const headroomText = isNearCompact
      ? (zh ? ('接近压缩线 · 已压 ' + m.current.checkpointSteps + ' 次') : ('Near compaction · ' + m.current.checkpointSteps + 'x'))
      : (zh
          ? ('距 85% 压缩剩 ~' + formatCompactTokens(headroomTokens) + ' · 压 ' + m.current.checkpointSteps + ' 次')
          : ('~' + formatCompactTokens(headroomTokens) + ' to 85% · ' + m.current.checkpointSteps + 'x'));

    return \`
      <div class="gk-holo-kicker">
        <span class="gk-holo-kicker-title"><span class="gk-holo-kicker-dot" style="background:\${cCtx};"></span>\${zh ? '上下文健康度' : 'Context Health'}</span>
        <span class="gk-holo-sub gk-holo-mono">\${formatCompactTokens(usedTokens)} / \${formatCompactTokens(contextLimit)}</span>
      </div>
      <div class="gk-holo-ctx-wrap">
        <div class="gk-holo-ctx-hero">
          <div class="gk-holo-num-xl" style="color:\${cCtx};">\${ctxPct}%</div>
          <div class="gk-holo-ctx-headroom\${isNearCompact ? ' is-warn' : ''}">\${escapeHtml(headroomText)}</div>
        </div>
        <div class="gk-holo-ctx-segs" title="\${zh ? '激光脉冲分光刻度 · 红线标示 85% 自动压缩警戒区' : 'Optical pulse scale · 85% compaction mark'}">
          \${segsHtml}
          <span class="gk-holo-ctx-mark" aria-hidden="true"></span>
        </div>
        <div class="gk-holo-ctx-grid">
          <div class="gk-holo-ctx-stat">
            <span class="gk-holo-sub">\${zh ? '缓存命中率' : 'Cache Hit'}</span>
            <div class="gk-holo-ctx-stat-row">
              <span class="gk-holo-num-md" style="color:var(--holo-emerald);">\${cachePct}%</span>
              <span class="gk-holo-sub gk-holo-mono">\${zh ? '省流 ' : 'Saved '}\${formatCompactTokens(m.today.savedTokens)}</span>
            </div>
          </div>
          <div class="gk-holo-ctx-stat is-throughput">
            <span class="gk-holo-sub">\${zh ? '今日吞吐' : 'Today Total'}</span>
            <div class="gk-holo-ctx-stat-row">
              <span class="gk-holo-num-md" style="color:var(--holo-amber);">\${formatCompactTokens(m.today.totalTokens)}</span>
              <span class="gk-holo-sub gk-holo-mono">\${m.today.turns}\${zh ? '轮' : 't'} · +\${formatCompactTokens(m.current.lastTurnTokens)}</span>
            </div>
          </div>
        </div>
      </div>
    \`;
  }

  function buildRoleSpectrumHtml(m, scheme, zh) {
    const isDark = scheme !== 'light';
    const rolesHtml = (m.roles || []).map((r) => {
      const scale = Math.max(r.tokens > 0 || r.turns > 0 ? 0.08 : 0.02, Math.min(1, (Number(r.sharePct) || 0) / 100));
      const glow = isDark ? \`0 0 8px \${r.c1}88\` : \`0 1px 3px \${r.c1}55\`;
      return \`
        <div class="gk-holo-spec-ray">
          <div class="gk-holo-spec-name">
            <span style="width:7px;height:7px;border-radius:999px;background:\${r.c1};box-shadow:\${glow};flex-shrink:0;"></span>
            <span>\${escapeHtml(zh ? r.name : r.en)}</span>
            \${r.isMvp ? '<span style="color:var(--holo-amber);" title="MVP">★</span>' : ''}
          </div>
          <div class="gk-holo-spec-beam-wrap">
            <span class="gk-holo-spec-rail"></span>
            <span class="gk-holo-spec-laser" style="transform:scaleX(\${scale.toFixed(4)});background:linear-gradient(90deg,\${r.c1},\${r.c2});">
              <span class="gk-holo-spec-bead" style="background:\${r.c2};box-shadow:\${glow};"></span>
            </span>
          </div>
          <div class="gk-holo-spec-val">\${r.turns}轮 · \${r.sharePct}%</div>
        </div>
      \`;
    }).join('');

    return \`
      <div class="gk-holo-kicker">
        <span class="gk-holo-kicker-title"><span class="gk-holo-kicker-dot" style="background:var(--holo-violet);"></span>\${zh ? '5 角色光谱' : '5-Role Spectrum'}</span>
        \${m.mvpRole ? \`<span class="gk-holo-sub" style="color:var(--holo-amber);font-weight:700;">★ MVP \${escapeHtml(zh ? m.mvpRole.name : m.mvpRole.en)}</span>\` : ''}
      </div>
      <div class="gk-holo-spec-list">\${rolesHtml}</div>
    \`;
  }

  function buildNebulaTerrainHtml(m, scheme, mode) {
    const isDark = scheme !== 'light';
    const isOfflineMode = Boolean(m?.isOffline);
    const cells = m.heatmap18w || [];
    const cols = [];
    const isCloud = mode === 'nebula';

    for (let w = 0; w < 18; w += 1) {
      const slice = cells.slice(w * 7, w * 7 + 7);
      const colNodes = slice.map((c) => {
        const lv = Math.max(0, Math.min(4, Number(c.level) || 0));
        const sz = [3.2, 5, 7, 8.8, 11][lv];
        const col = lv === 0
          ? (isDark ? 'rgba(148,163,184,0.22)' : 'rgba(15,23,42,0.14)')
          : isOfflineMode
            ? ['#FCD34D', '#FBBF24', '#F59E0B', '#D97706'][lv - 1]
            : (isDark
                ? ['#38BDF8', '#818CF8', '#C084FC', '#FDE047'][lv - 1]
                : ['#0284C7', '#4F46E5', '#9333EA', '#D97706'][lv - 1]);

        const starSvg = lv >= 2
          ? \`<svg width="13" height="13" viewBox="0 0 14 14" aria-hidden="true"><path d="M7 \${(7 - sz / 2).toFixed(1)} L\${(7 + sz * 0.18).toFixed(1)} \${(7 - sz * 0.18).toFixed(1)} L\${(7 + sz / 2).toFixed(1)} 7 L\${(7 + sz * 0.18).toFixed(1)} \${(7 + sz * 0.18).toFixed(1)} L7 \${(7 + sz / 2).toFixed(1)} L\${(7 - sz * 0.18).toFixed(1)} \${(7 + sz * 0.18).toFixed(1)} L\${(7 - sz / 2).toFixed(1)} 7 L\${(7 - sz * 0.18).toFixed(1)} \${(7 - sz * 0.18).toFixed(1)} Z" fill="\${col}" /></svg>\`
          : \`<span style="width:\${sz}px;height:\${sz}px;border-radius:999px;background:\${col};display:block;"></span>\`;

        if (isCloud) {
          return \`<span class="gk-hn-node" data-td-star-date="\${escapeHtml(c.date)}" data-td-star-tok="\${c.tokens}" data-td-star-turns="\${c.turns}" data-td-star-cache="\${c.cacheHitPct}" data-td-star-lv="\${lv}">\${starSvg}</span>\`;
        }
        return \`<span class="gk-holo-star-node" data-td-star-date="\${escapeHtml(c.date)}" data-td-star-tok="\${c.tokens}" data-td-star-turns="\${c.turns}" data-td-star-cache="\${c.cacheHitPct}" data-td-star-lv="\${lv}">\${starSvg}</span>\`;
      }).join('');
      cols.push(\`<div class="\${isCloud ? 'gk-hn-cloud-col' : 'gk-holo-terrain-col'}">\${colNodes}</div>\`);
    }

    if (isCloud) {
      return \`<div class="gk-hn-cloud">\${cols.join('')}</div>\`;
    }
    return \`<div class="gk-holo-terrain-stage"><div class="gk-holo-terrain-plane">\${cols.join('')}</div></div>\`;
  }

  /* ==================== 3. 顶部极简去噪光束工具栏 ==================== */
  function buildHoloToolbarHtml(activeRenderer, state, m, zh) {
    const q = m.quota || {};
    const qSynced = Boolean(q.synced && q.effectiveRemainingPct !== null);
    const activeMeta = PACK_META.find((p) => p.id === activeRenderer) || PACK_META[0];

    // 左侧仅保留简洁标题 + 最多 1 个必要状态徽章
    let statusBadgeHtml = '';
    if (m.isAlert) {
      statusBadgeHtml = \`<span class="gk-holo-tag is-warn">⚠ \${m.current.contextPct >= 85 ? (zh ? '上下文偏高' : 'High Context') : (zh ? '配额偏低' : 'Low Quota')}</span>\`;
    } else if (m.isOffline) {
      statusBadgeHtml = \`<span class="gk-holo-tag is-offline">\${zh ? '离线缓存' : 'Cached'}</span>\`;
    } else if (q.planLabel) {
      statusBadgeHtml = \`<span class="gk-holo-tag">\${escapeHtml(q.planLabel)}</span>\`;
    } else if (!qSynced) {
      statusBadgeHtml = \`<span class="gk-holo-tag">\${zh ? '待同步' : 'Unsynced'}</span>\`;
    }

    const segBtns = PACK_META.filter((p) => p.id === 'holo-cone' || p.id === 'holo-prism' || p.id === 'holo-nebula').map((p) => (
      \`<button type="button" class="gk-holo-seg-btn\${p.id === activeRenderer ? ' is-active' : ''}" data-td-switch="\${p.id}" title="\${zh ? '切换范式：' : 'Switch mode: '}\${p.label}">\${p.short}</button>\`
    )).join('');

    const pinned = Boolean(state.panelPinned);
    const lockHtml = \`<button type="button" class="gk-holo-lock-badge\${pinned ? ' is-locked' : ''}" data-td-lock-toggle="1" title="\${pinned ? (zh ? '已常驻锁定，点击解除' : 'Pinned, click to unpin') : (zh ? '悬停预览态，点击星源或此处常驻锁定' : 'Hover preview, click star to pin')}">\${pinned ? (zh ? '🔒 已常驻' : '🔒 Pinned') : (zh ? '点击星源常驻' : 'Click star to pin')}</button>\`;

    return \`
      <div class="gk-holo-bar">
        <div class="gk-holo-brand">
          <span class="gk-holo-title">\${activeMeta.icon} \${zh ? activeMeta.label : activeMeta.id}</span>
          \${statusBadgeHtml}
        </div>
        <div class="gk-holo-tools">
          \${lockHtml}
          <div class="gk-holo-seg" role="tablist" aria-label="\${zh ? '全息范式切换' : 'Hologram Modes'}">\${segBtns}</div>
          <span class="gk-holo-sep" aria-hidden="true"></span>
          <div class="gk-holo-icon-group">
            <button type="button" class="gk-holo-btn is-icon\${state.pureOptics ? ' is-active' : ''}" data-td-pure-optics="1" title="\${state.pureOptics ? '当前纯光学模式（点击显示 3D 破框立绘）' : '切换纯光学模式（隐藏 3D 破框立绘）'}" aria-label="纯光学切换">\${state.pureOptics ? '✧' : '🐾'}</button>
            <button type="button" class="gk-holo-btn is-icon\${!qSynced ? ' is-sync-pulse' : ''}" data-td-sync-quota="1" title="\${zh ? '一键同步官方 5h / 周配额' : 'Sync Official Quota'}" aria-label="一键同步">⚡</button>
            <button type="button" class="gk-holo-btn is-icon" data-td-png-download="1" title="\${zh ? '导出全息战报 PNG（按住 Shift 点击复制到剪贴板）' : 'Export PNG (Shift+Click to copy)'}" aria-label="战报导出">📸</button>
            <button type="button" class="gk-holo-btn is-icon" data-td-open-archive="1" title="\${zh ? '打开星穹档案馆' : 'Open Archive'}" aria-label="星穹档案馆">📜</button>
            <button type="button" class="gk-holo-btn is-icon\${state.pinOpen ? ' is-active' : ''}" data-td-pin-toggle="1" title="\${zh ? '锁相微缩浮标（缩小并钉在角落）' : 'Pin Micro Beacon'}" aria-label="锁相微缩">📌</button>
            <button type="button" class="gk-holo-btn is-icon" data-td-close="1" title="\${zh ? '关闭 (Esc)' : 'Close (Esc)'}" aria-label="关闭">✕</button>
          </div>
        </div>
      </div>
    \`;
  }

  function buildHoloLoadingHtml(scheme, zh) {
    const c1 = scheme === 'light' ? '#0284C7' : '#38BDF8';
    const c2 = scheme === 'light' ? '#6366F1' : '#A78BFA';
    return \`
      <div class="gk-holo-loading">
        <div class="gk-holo-sweep-line"></div>
        <svg width="220" height="110" viewBox="0 0 220 110" aria-hidden="true">
          <polygon points="110,104 34,14 186,14" fill="none" stroke="\${c1}" stroke-width="1" stroke-dasharray="4 4" opacity="0.58" />
          <ellipse cx="110" cy="44" rx="52" ry="15" fill="none" stroke="\${c2}" stroke-width="1.2" stroke-dasharray="6 4" opacity="0.72" />
          <circle cx="110" cy="102" r="3.5" fill="\${c1}" />
        </svg>
        <div class="gk-holo-sub">\${zh ? '相干激光扫频显影中…' : 'Coherent laser frequency sweep…'}</div>
      </div>
    \`;
  }

  /* ==================== 4. 范式 ① holo-cone（微曲环幕全息屏 + 4 层裸眼 3D + 破框立绘台） ==================== */
  function buildHoloCurveArcSvg(pos, m, scheme) {
    const isDark = scheme !== 'light';
    const isOfflineMode = Boolean(m?.isOffline);
    const roleKey = String(m?.current?.role || 'neon');
    const rolePalette = {
      neon: isDark ? ['#A855F7', '#38BDF8', '#F472B6'] : ['#7C3AED', '#0284C7', '#DB2777'],
      hydrogen: isDark ? ['#38BDF8', '#67E8F9', '#818CF8'] : ['#0284C7', '#0891B2', '#6366F1'],
      carbon: isDark ? ['#60A5FA', '#818CF8', '#38BDF8'] : ['#2563EB', '#4F46E5', '#0284C7'],
      claude: isDark ? ['#FB923C', '#FBBF24', '#F472B6'] : ['#EA580C', '#D97706', '#E11D48'],
      gpt: isDark ? ['#34D399', '#2DD4BF', '#38BDF8'] : ['#059669', '#0D9488', '#0284C7'],
    };
    const pal = isOfflineMode
      ? (isDark ? ['#F59E0B', '#FBBF24', '#FDE047'] : ['#D97706', '#F59E0B', '#CA8A04'])
      : (rolePalette[roleKey] || rolePalette.neon);
    const gid = 'gk-hc-arc-' + pos + '-' + INSTANCE_ID;
    const isTop = pos === 'top';
    const dMain = isTop ? 'M 10 3 Q 360 18 710 3' : 'M 10 15 Q 360 0 710 15';
    const dSub = isTop ? 'M 68 6.5 Q 360 19.5 652 6.5' : 'M 68 11.5 Q 360 -1.5 652 11.5';
    const cy = isTop ? 10.5 : 7.5;
    const tickY1 = isTop ? 8.2 : 9.8;
    const tickY2 = isTop ? 13.0 : 5.0;
    const endY = isTop ? 3 : 15;
    return \`<svg class="gk-hc-curve-arc-svg" viewBox="0 0 720 18" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="\${gid}" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="\${pal[0]}" stop-opacity="0" />
          <stop offset="16%" stop-color="\${pal[0]}" stop-opacity="0.86" />
          <stop offset="50%" stop-color="\${pal[1]}" stop-opacity="0.96" />
          <stop offset="84%" stop-color="\${pal[2]}" stop-opacity="0.78" />
          <stop offset="100%" stop-color="\${pal[2]}" stop-opacity="0" />
        </linearGradient>
      </defs>
      <path d="\${dMain}" fill="none" stroke="url(#\${gid})" stroke-width="4.2" opacity="\${isDark ? '0.24' : '0.18'}" stroke-linecap="round" />
      <path d="\${dMain}" fill="none" stroke="url(#\${gid})" stroke-width="1.35" stroke-linecap="round" />
      <path d="\${dSub}" fill="none" stroke="url(#\${gid})" stroke-width="0.75" stroke-dasharray="4 6" opacity="0.56" />
      <line x1="336" y1="\${tickY1}" x2="336" y2="\${tickY2}" stroke="\${pal[0]}" stroke-width="1" opacity="0.72" />
      <line x1="348" y1="\${tickY1}" x2="348" y2="\${tickY2}" stroke="\${pal[1]}" stroke-width="1" opacity="0.84" />
      <line x1="372" y1="\${tickY1}" x2="372" y2="\${tickY2}" stroke="\${pal[1]}" stroke-width="1" opacity="0.84" />
      <line x1="384" y1="\${tickY1}" x2="384" y2="\${tickY2}" stroke="\${pal[2]}" stroke-width="1" opacity="0.72" />
      <polygon points="360,\${(cy - 2.6).toFixed(1)} 363.2,\${cy.toFixed(1)} 360,\${(cy + 2.6).toFixed(1)} 356.8,\${cy.toFixed(1)}" fill="\${pal[1]}" />
      <circle cx="360" cy="\${cy.toFixed(1)}" r="1.15" fill="#FFFFFF" />
      <circle cx="18" cy="\${endY}" r="1.4" fill="\${pal[0]}" opacity="0.65" />
      <circle cx="702" cy="\${endY}" r="1.4" fill="\${pal[2]}" opacity="0.65" />
    </svg>\`;
  }

  function buildHolo3dStageHtml(m, state, zh) {
    if (state.pureOptics || !state.spriteUrl) return '';
    const curRoleMeta = ROLE_META[m.current.role] || ROLE_META.neon;
    const roleLabel = zh ? curRoleMeta.name : curRoleMeta.en;
    return \`
      <div class="gk-holo-3d-aura" aria-hidden="true"></div>
      <div class="gk-holo-3d-pop">
        <img class="gk-holo-3d-img" src="\${escapeHtml(state.spriteUrl)}" alt="" draggable="false" onerror="var s=this.closest('.gk-holo-3d-stage');if(s)s.classList.add('is-broken');var d=this.closest('.gk-hc-deck');if(d)d.classList.remove('has-3d-stage');" />
      </div>
      <div class="gk-holo-3d-pedestal" aria-hidden="true">
        <span class="gk-holo-3d-pedestal-ring"></span>
      </div>
      <div class="gk-holo-3d-badge" style="color:\${curRoleMeta.c1};">✦ \${escapeHtml(roleLabel)} · \${escapeHtml(curRoleMeta.symbol)}</div>
    \`;
  }

  function buildHoloConeTerrainZoneHtml(m, scheme, zh) {
    return \`
      <div class="gk-holo-kicker">
        <span class="gk-holo-kicker-title"><span class="gk-holo-kicker-dot" style="background:var(--holo-cyan);"></span>\${zh ? '18 周活跃星云' : '18-Week Activity'}</span>
        <span class="gk-holo-sub">\${zh ? '悬停查看日吞吐' : 'Hover for details'}</span>
      </div>
      \${buildNebulaTerrainHtml(m, scheme, 'cone')}
    \`;
  }

  function renderHoloConeHtml(m, scheme, state, zh) {
    const curRoleMeta = ROLE_META[m.current.role] || ROLE_META.neon;
    const has3d = Boolean(!state.pureOptics && state.spriteUrl);
    return \`
      <div class="gk-hc-stage">
        <canvas class="gk-holo-cone-canvas" aria-hidden="true"></canvas>
        <div class="gk-hc-layers">
          <div class="gk-hc-curved-grid" aria-hidden="true"></div>
          <div class="gk-hc-curve-arc-top" data-hc-slot="arc-top" aria-hidden="true">\${buildHoloCurveArcSvg('top', m, scheme)}</div>
          <div class="gk-hc-deck\${has3d ? ' has-3d-stage' : ''}" data-hc-deck="1">
            <div class="gk-hc-wing-left">
              <div class="gk-hc-zone" data-hc-slot="quota">\${buildQuotaBlockHtml(m, scheme, zh, 118)}</div>
              <div class="gk-hc-zone" data-hc-slot="terrain">\${buildHoloConeTerrainZoneHtml(m, scheme, zh)}</div>
            </div>
            <div class="gk-hc-wing-right">
              <div class="gk-hc-zone" data-hc-slot="prism">\${buildPrismBlockHtml(m, scheme, zh)}</div>
              <div class="gk-hc-zone" data-hc-slot="roles">\${buildRoleSpectrumHtml(m, scheme, zh)}</div>
            </div>
            <div class="gk-holo-3d-stage\${has3d ? '' : ' is-empty'}" data-hc-slot="stage3d" aria-hidden="true">\${buildHolo3dStageHtml(m, state, zh)}</div>
          </div>
          <div class="gk-hc-curve-arc-bot" data-hc-slot="arc-bot" aria-hidden="true">\${buildHoloCurveArcSvg('bot', m, scheme)}</div>
        </div>
        <div class="gk-hc-pedestal">
          <div class="gk-hc-comment" data-hc-slot="comment"><strong style="color:\${curRoleMeta.c1};">\${escapeHtml(curRoleMeta.name)}</strong> · \${escapeHtml(m.commentary)}</div>
        </div>
      </div>
    \`;
  }

  /* ==================== 5. 范式 ② holo-prism（佩珀尔全息四面晶棱锥） ==================== */
  function buildPrismFacetHtml(idx, m, scheme, state, zh) {
    const curRoleMeta = ROLE_META[m.current.role] || ROLE_META.neon;
    if (idx === 0) return buildQuotaBlockHtml(m, scheme, zh, 120);
    if (idx === 1) {
      return \`\${buildPrismBlockHtml(m, scheme, zh)}<div class="gk-holo-sub" style="margin-top:8px;"><strong style="color:\${curRoleMeta.c1};">\${escapeHtml(curRoleMeta.name)}</strong> · \${escapeHtml(m.commentary)}</div>\`;
    }
    if (idx === 2) {
      return \`
        <div class="gk-holo-kicker">
          <span class="gk-holo-kicker-title"><span class="gk-holo-kicker-dot"></span>\${zh ? '18 周星云矩阵' : '18-Week Nebula'}</span>
          <span class="gk-holo-sub gk-holo-mono">\${zh ? '今日 ' : 'Today '}\${formatCompactTokens(m.today.totalTokens)}</span>
        </div>
        \${buildNebulaTerrainHtml(m, scheme, 'prism')}
      \`;
    }
    const ghostMini = (!state.pureOptics && state.spriteUrl)
      ? \`<div class="gk-holo-ghost-wrap" style="position:absolute;right:10px;bottom:8px;pointer-events:none;opacity:0.20;"><img class="gk-holo-ghost-img" style="width:68px;height:68px;" src="\${escapeHtml(state.spriteUrl)}" alt="" draggable="false" onerror="this.style.display='none'" /></div>\`
      : '';
    return \`\${buildRoleSpectrumHtml(m, scheme, zh)}\${ghostMini}\`;
  }

  function renderHoloPrismHtml(m, scheme, state, zh) {
    const isDark = scheme !== 'light';
    const activeIdx = ((Number(state.prismFacet) || 0) % 4 + 4) % 4;
    const rotDeg = Number.isFinite(Number(state.prismAngleDeg)) ? Number(state.prismAngleDeg) : (-activeIdx * 90);
    const cCyan = m.isOffline ? '#F59E0B' : (isDark ? '#38BDF8' : '#0284C7');
    const cViolet = m.isOffline ? '#D97706' : (isDark ? '#A78BFA' : '#6366F1');
    const cAmber = isDark ? '#FBBF24' : '#D97706';

    const facetLabels = zh
      ? ['双池配额', '上下文与缓存', '18 周星云', '5 角色光谱']
      : ['Quota', 'Context & Cache', '18w Nebula', '5-Role Spectrum'];

    const dotsHtml = facetLabels.map((lbl, idx) => (
      \`<button type="button" class="gk-hp-dot\${idx === activeIdx ? ' is-active' : ''}" data-td-prism-facet="\${idx}">
        <span class="gk-hp-dot-gem"></span>
        <span>\${lbl}</span>
      </button>\`
    )).join('');

    const facetClass = (idx) => {
      if (idx === activeIdx) return 'gk-hp-facet is-front';
      if (((idx - activeIdx + 4) % 4) === 2) return 'gk-hp-facet is-back';
      return 'gk-hp-facet';
    };

    return \`
      <div class="gk-hp-stage" data-prism-active="\${activeIdx}">
        <div class="gk-hp-viewport">
          <svg class="gk-hp-pyramid-core" viewBox="0 0 240 240" aria-hidden="true">
            <polygon points="120,16 218,176 120,222 22,176" fill="none" stroke="\${cCyan}" stroke-width="1.15" opacity="0.55" />
            <line x1="120" y1="16" x2="120" y2="222" stroke="\${cViolet}" stroke-width="1.1" opacity="0.58" />
            <line x1="22" y1="176" x2="218" y2="176" stroke="\${cAmber}" stroke-width="0.95" stroke-dasharray="4 4" opacity="0.48" />
          </svg>
          <div class="gk-hp-carousel" style="--prism-rot:\${rotDeg}deg;">
            <div class="\${facetClass(0)}" data-facet-idx="0">\${buildPrismFacetHtml(0, m, scheme, state, zh)}</div>
            <div class="\${facetClass(1)}" data-facet-idx="1">\${buildPrismFacetHtml(1, m, scheme, state, zh)}</div>
            <div class="\${facetClass(2)}" data-facet-idx="2">\${buildPrismFacetHtml(2, m, scheme, state, zh)}</div>
            <div class="\${facetClass(3)}" data-facet-idx="3">\${buildPrismFacetHtml(3, m, scheme, state, zh)}</div>
          </div>
        </div>
        <div class="gk-hp-reflection" aria-hidden="true"></div>
        <div class="gk-hp-controls">
          \${dotsHtml}
          <span class="gk-holo-sub" style="margin-left:4px;">\${zh ? '拖拽 / 滚轮切面' : 'Drag / Wheel'}</span>
        </div>
      </div>
    \`;
  }

  /* ==================== 6. 范式 ③ holo-nebula（激光干涉星云场） ==================== */
  function buildNebulaCenterHtml(m, scheme, zh) {
    const q = m.quota || {};
    const synced = Boolean(q.synced && q.effectiveRemainingPct !== null);
    const qGroups = ['gemini', 'claude_gpt', 'orchestrator'];
    const groupTabsHtml = qGroups.map((g) => (
      \`<button type="button" class="gk-holo-gtab\${q.activeGroup === g ? ' is-on' : ''}" data-td-qgroup="\${g}">\${escapeHtml(getGroupLabel(g, zh))}</button>\`
    )).join('');
    const fhVal = synced && q.fiveHourRemainingPct !== null ? (q.fiveHourRemainingPct + '%') : (zh ? '待同步' : 'Sync');
    const wkVal = synced && q.weeklyRemainingPct !== null ? (q.weeklyRemainingPct + '%') : (zh ? '待同步' : 'Sync');

    return \`
      <div class="gk-holo-gtabs">\${groupTabsHtml}</div>
      \${buildInterferenceQuotaSvg(m, scheme, 128)}
      <div class="gk-holo-sub gk-holo-mono" style="display:flex;gap:12px;align-items:center;">
        <span>5h <strong style="color:\${synced ? 'var(--holo-cyan)' : 'var(--holo-ink-dim)'};">\${fhVal}</strong></span>
        <span>Weekly <strong style="color:\${synced ? 'var(--holo-violet)' : 'var(--holo-ink-dim)'};">\${wkVal}</strong></span>
      </div>
      \${!synced ? \`
        <button type="button" class="gk-holo-sync-cta" data-td-sync-quota="1" style="padding:5px 10px;font-size:11px;">
          \${syncingQuota ? '⚡ 扫描中…' : '⚡ 一键同步官方配额'}
        </button>
      \` : ''}
    \`;
  }

  function renderHoloNebulaHtml(m, scheme, state, zh) {
    const curRoleMeta = ROLE_META[m.current.role] || ROLE_META.neon;
    return \`
      <div class="gk-hn-stage">
        <svg class="gk-hn-tether-svg" aria-hidden="true">
          <line class="gk-hn-tether-line" x1="0" y1="0" x2="0" y2="0" />
          <circle class="gk-hn-tether-ring" cx="0" cy="0" r="8.5" />
        </svg>
        <div class="gk-hn-upper">
          <div class="gk-hn-wing-left" data-hn-slot="left">
            \${buildPrismBlockHtml(m, scheme, zh)}
          </div>
          <div class="gk-hn-center" data-hn-slot="center">
            \${buildNebulaCenterHtml(m, scheme, zh)}
          </div>
          <div class="gk-hn-wing-right" data-hn-slot="right">
            \${buildRoleSpectrumHtml(m, scheme, zh)}
          </div>
        </div>
        <div class="gk-hn-field-wrap">
          <div class="gk-hn-field-head">
            <span class="gk-holo-kicker" style="margin:0;"><span class="gk-holo-kicker-title"><span class="gk-holo-kicker-dot"></span>\${zh ? '18 周星云点阵 · 悬停牵引读数' : '18-Week Nebula · Hover Tether'}</span></span>
            <span class="gk-hn-reticle" data-hn-reticle="1">\${escapeHtml(curRoleMeta.name)} · \${escapeHtml(m.commentary.slice(0, 40))}</span>
          </div>
          <div data-hn-slot="cloud">\${buildNebulaTerrainHtml(m, scheme, 'nebula')}</div>
        </div>
      </div>
    \`;
  }

  /* ==================== 7. 锁相微缩浮标 (Pin) 渲染 ==================== */
  function renderHoloPinBeaconHtml(m, scheme, zh) {
    const q = m.quota || {};
    const qSynced = Boolean(q.synced && q.effectiveRemainingPct !== null);
    const qStr = qSynced ? (q.effectiveRemainingPct + '%') : (zh ? '待同步' : 'Sync');
    const ctxScale = (Math.max(4, Math.min(100, Number(m.current.contextPct) || 0)) / 100).toFixed(4);
    return \`
      \${buildHoloTriggerSvg('holo-nebula', m, scheme)}
      <div class="gk-pin-metrics">
        <div>
          <strong style="color:var(--holo-cyan);">CTX \${m.current.contextPct}%</strong>
          <span style="margin-left:6px;color:\${qSynced ? 'var(--holo-violet)' : 'var(--holo-ink-dim)'};">Q \${qStr}</span>
        </div>
        <div class="gk-pin-ray">
          <span class="gk-pin-ray-fill" style="transform:scaleX(\${ctxScale});"></span>
        </div>
      </div>
      <button type="button" class="gk-pin-close" data-td-pin-close="1" title="解除锁相">✕</button>
    \`;
  }

  /* ==================== 8. 离轴斜角体积光束投影 Canvas 2D 引擎（3 套范式全覆盖） ==================== */
  function createHoloBeamCanvasEngine(perf) {
    let canvas = null;
    let g = null;
    let rafId = 0;
    let lastTs = 0;
    let simTime = 0;
    let width = 0;
    let height = 0;
    let dpr = 1;
    let scheme = 'dark';
    let paradigm = 'holo-cone';
    let role = 'neon';
    let streaming = false;
    let offline = false;
    let active = false;
    let staticDrawn = false;
    let geom = null; // { sx, sy, ax, ay, bx, by, cx, cy }
    const activePhotons = [];

    const photonPool = perf.createObjectPool(
      () => ({ u: 0, t: 0, speed: 0.4, r: 1.4, tint: 0, drift: 0 }),
      (p) => { p.u = 0; p.t = 0; p.speed = 0.4; p.r = 1.4; p.tint = 0; p.drift = 0; },
      48
    );

    function isMotionReduced() {
      try {
        if (document.documentElement?.getAttribute('data-gk-motion') === 'off') return true;
        return Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
      } catch {
        return false;
      }
    }

    function isPausedEnv() {
      if (!active || !canvas || !canvas.isConnected || !geom) return true;
      if (document.hidden || document.documentElement?.getAttribute('data-gk-hidden') === '1') return true;
      if (typeof document.hasFocus === 'function' && !document.hasFocus()) return true;
      return false;
    }

    function spawnBeamPhoton(initialT) {
      if (activePhotons.length >= 28) return;
      const p = photonPool.acquire();
      p.u = 0.06 + Math.random() * 0.88;
      p.t = typeof initialT === 'number' ? initialT : (0.02 + Math.random() * 0.08);
      p.speed = 0.28 + Math.random() * 0.34;
      p.r = 1.05 + Math.random() * 1.35;
      p.tint = Math.random() > 0.46 ? 0 : (Math.random() > 0.5 ? 1 : 2);
      p.drift = (Math.random() * 2 - 1) * 5;
      activePhotons.push(p);
    }

    function resize() {
      if (!canvas) return;
      width = Math.max(240, Math.round(window.innerWidth || document.documentElement?.clientWidth || 1280));
      height = Math.max(180, Math.round(window.innerHeight || document.documentElement?.clientHeight || 800));
      dpr = perf.clampCanvasDpr(window.devicePixelRatio || 1);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      staticDrawn = false;
    }

    function getPalette() {
      const isLight = scheme === 'light';
      if (offline) {
        return {
          c0: isLight ? 'rgba(217,119,6,0.30)' : 'rgba(245,158,11,0.36)',
          c1: isLight ? 'rgba(245,158,11,0.12)' : 'rgba(251,191,36,0.14)',
          c2: 'rgba(245,158,11,0)',
          rayA: isLight ? 'rgba(217,119,6,0.60)' : 'rgba(251,191,36,0.68)',
          rayB: isLight ? 'rgba(245,158,11,0.44)' : 'rgba(245,158,11,0.50)',
          rayC: isLight ? 'rgba(217,119,6,0.30)' : 'rgba(253,224,71,0.36)',
          p0: '251,191,36',
          p1: '245,158,11',
          p2: '253,224,71',
        };
      }
      const byRole = {
        neon: isLight
          ? { p0: '124,58,237', p1: '2,132,199', p2: '219,39,119' }
          : { p0: '168,85,247', p1: '56,189,248', p2: '244,114,182' },
        hydrogen: isLight
          ? { p0: '2,132,199', p1: '8,145,178', p2: '99,102,241' }
          : { p0: '56,189,248', p1: '103,232,249', p2: '129,140,248' },
        carbon: isLight
          ? { p0: '37,99,235', p1: '79,70,229', p2: '2,132,199' }
          : { p0: '96,165,250', p1: '129,140,248', p2: '56,189,248' },
        claude: isLight
          ? { p0: '234,88,12', p1: '217,119,6', p2: '225,29,72' }
          : { p0: '251,146,60', p1: '251,191,36', p2: '244,114,182' },
        gpt: isLight
          ? { p0: '5,150,105', p1: '13,148,136', p2: '2,132,199' }
          : { p0: '52,211,153', p1: '45,212,191', p2: '56,189,248' },
      };
      const base = byRole[role] || byRole.neon;
      const boost = streaming ? (0.14 + 0.12 * Math.sin(simTime * 3.4)) : 0;
      const a0 = Math.min(0.62, (isLight ? 0.28 : 0.40) + boost);
      const a1 = Math.min(0.32, (isLight ? 0.13 : 0.18) + boost * 0.45);
      const rA = Math.min(0.95, (isLight ? 0.64 : 0.82) + boost * 0.5);
      const rB = Math.min(0.88, (isLight ? 0.52 : 0.70) + boost * 0.45);
      const rC = Math.min(0.68, (isLight ? 0.38 : 0.48) + boost * 0.35);
      return {
        c0: 'rgba(' + base.p0 + ',' + a0.toFixed(3) + ')',
        c1: 'rgba(' + base.p1 + ',' + a1.toFixed(3) + ')',
        c2: 'rgba(' + base.p0 + ',0)',
        rayA: 'rgba(' + base.p0 + ',' + rA.toFixed(3) + ')',
        rayB: 'rgba(' + base.p1 + ',' + rB.toFixed(3) + ')',
        rayC: 'rgba(' + base.p2 + ',' + rC.toFixed(3) + ')',
        p0: base.p0,
        p1: base.p1,
        p2: base.p2,
      };
    }

    function drawFrame(dt) {
      if (!g || !width || !height || !geom) return;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, width, height);

      const { sx, sy, ax, ay, bx, by, cx, cy } = geom;
      const mx = (ax + bx) * 0.5;
      const my = (ay + by) * 0.5;
      const pal = getPalette();

      // 1. 双层离轴体积光雾锥（外层宽幅柔和体积雾 + 内层高亮聚束光核）
      const coneGrad = g.createLinearGradient(sx, sy, mx, my);
      coneGrad.addColorStop(0, pal.c0);
      coneGrad.addColorStop(0.45, pal.c1);
      coneGrad.addColorStop(1, pal.c2);
      g.fillStyle = coneGrad;
      g.beginPath();
      g.moveTo(perf.snapPixel(sx), perf.snapPixel(sy));
      g.lineTo(perf.snapPixel(ax), perf.snapPixel(ay));
      g.lineTo(perf.snapPixel(bx), perf.snapPixel(by));
      g.closePath();
      g.fill();

      const coreAx = ax + (bx - ax) * 0.22;
      const coreAy = ay + (by - ay) * 0.22;
      const coreBx = ax + (bx - ax) * 0.78;
      const coreBy = ay + (by - ay) * 0.78;
      const coreGrad = g.createLinearGradient(sx, sy, mx, my);
      coreGrad.addColorStop(0, scheme === 'light' ? 'rgba(14,165,233,0.34)' : 'rgba(125,211,252,0.44)');
      coreGrad.addColorStop(0.42, scheme === 'light' ? 'rgba(99,102,241,0.14)' : 'rgba(167,139,250,0.20)');
      coreGrad.addColorStop(1, 'rgba(56,189,248,0)');
      g.fillStyle = coreGrad;
      g.beginPath();
      g.moveTo(perf.snapPixel(sx), perf.snapPixel(sy));
      g.lineTo(perf.snapPixel(coreAx), perf.snapPixel(coreAy));
      g.lineTo(perf.snapPixel(coreBx), perf.snapPixel(coreBy));
      g.closePath();
      g.fill();

      // 2. 5 道不等权相干激光干涉射线（边界主光束 + 3 道内部相位光丝）
      const drawLaser = (tx, ty, col, lw) => {
        const lg = g.createLinearGradient(sx, sy, tx, ty);
        lg.addColorStop(0, col);
        lg.addColorStop(0.68, col);
        lg.addColorStop(1, 'rgba(56,189,248,0)');
        g.strokeStyle = lg;
        g.lineWidth = lw;
        g.beginPath();
        g.moveTo(perf.snapPixel(sx), perf.snapPixel(sy));
        g.lineTo(perf.snapPixel(tx), perf.snapPixel(ty));
        g.stroke();
      };
      drawLaser(ax, ay, pal.rayA, 1.5);
      drawLaser(bx, by, pal.rayB, 1.35);
      drawLaser(cx, cy, pal.rayC, 0.95);
      drawLaser(ax + (bx - ax) * 0.28, ay + (by - ay) * 0.28, pal.rayC, 0.75);
      drawLaser(ax + (bx - ax) * 0.72, ay + (by - ay) * 0.72, pal.rayC, 0.75);

      // 3. 3 道沿离轴光束推进的弯曲衍射波前弧
      const wavePhase = (simTime * 0.36) % 1;
      for (let i = 0; i < 3; i += 1) {
        const f = (wavePhase + i / 3) % 1;
        const p1x = sx + (ax - sx) * f;
        const p1y = sy + (ay - sy) * f;
        const p2x = sx + (bx - sx) * f;
        const p2y = sy + (by - sy) * f;
        const midX = (p1x + p2x) * 0.5 + (mx - sx) * 0.045;
        const midY = (p1y + p2y) * 0.5 + (my - sy) * 0.045;
        const alpha = Math.sin(Math.PI * f) * (scheme === 'light' ? 0.26 : 0.34);
        g.strokeStyle = 'rgba(' + (i % 2 === 0 ? pal.p0 : pal.p1) + ',' + alpha.toFixed(3) + ')';
        g.lineWidth = 1.05;
        g.beginPath();
        g.moveTo(perf.snapPixel(p1x), perf.snapPixel(p1y));
        g.quadraticCurveTo(perf.snapPixel(midX), perf.snapPixel(midY), perf.snapPixel(p2x), perf.snapPixel(p2y));
        g.stroke();
      }

      // 4. 沿斜角光束向面板飘升的对象池微光子（O(1) swap-pop，无 .splice；流式思考期自动提速）
      if (dt > 0) {
        const speedMul = streaming ? 1.55 : 1;
        const spawnChance = streaming ? 0.68 : 0.52;
        if (activePhotons.length < 34 && Math.random() < spawnChance) {
          spawnBeamPhoton();
        }
        for (let i = activePhotons.length - 1; i >= 0; i -= 1) {
          const p = activePhotons[i];
          p.t += p.speed * speedMul * dt;
          if (p.t >= 0.98) {
            const lastIdx = activePhotons.length - 1;
            if (i !== lastIdx) activePhotons[i] = activePhotons[lastIdx];
            activePhotons.pop();
            photonPool.release(p);
          }
        }
      }

      for (let i = 0; i < activePhotons.length; i += 1) {
        const p = activePhotons[i];
        const tx = ax + (bx - ax) * p.u;
        const ty = ay + (by - ay) * p.u;
        const px = perf.snapPixel(sx + (tx - sx) * p.t + p.drift * p.t);
        const py = perf.snapPixel(sy + (ty - sy) * p.t);
        const env = Math.sin(Math.PI * Math.min(1, p.t));
        const alpha = Math.max(0.08, env * (scheme === 'light' ? 0.70 : 0.90));
        const rgb = p.tint === 0 ? pal.p0 : (p.tint === 1 ? pal.p1 : pal.p2);
        const pr = p.r * (0.72 + p.t * 0.52);
        g.fillStyle = 'rgba(' + rgb + ',' + alpha.toFixed(3) + ')';
        g.beginPath();
        g.arc(px, py, pr, 0, Math.PI * 2);
        g.fill();
      }

      // 5. 星源发射点透镜眩光与变形星芒（纯 radialGradient + 细光刃，零 shadowBlur）
      const bloom = g.createRadialGradient(sx, sy, 1, sx, sy, 30);
      bloom.addColorStop(0, scheme === 'light' ? 'rgba(255,255,255,0.96)' : 'rgba(240,249,255,0.96)');
      bloom.addColorStop(0.28, pal.c0);
      bloom.addColorStop(1, 'rgba(56,189,248,0)');
      g.fillStyle = bloom;
      g.beginPath();
      g.arc(perf.snapPixel(sx), perf.snapPixel(sy), 30, 0, Math.PI * 2);
      g.fill();

      const flareGrad = g.createLinearGradient(sx - 34, sy, sx + 34, sy);
      flareGrad.addColorStop(0, 'rgba(56,189,248,0)');
      flareGrad.addColorStop(0.5, scheme === 'light' ? 'rgba(14,165,233,0.62)' : 'rgba(224,242,254,0.78)');
      flareGrad.addColorStop(1, 'rgba(167,139,250,0)');
      g.strokeStyle = flareGrad;
      g.lineWidth = 1.4;
      g.beginPath();
      g.moveTo(perf.snapPixel(sx - 34), perf.snapPixel(sy));
      g.lineTo(perf.snapPixel(sx + 34), perf.snapPixel(sy));
      g.stroke();
    }

    function loop(ts) {
      rafId = 0;
      if (!active || isPausedEnv()) return;
      if (isMotionReduced()) {
        if (!staticDrawn) {
          drawFrame(0);
          staticDrawn = true;
        }
        return;
      }
      const rawDt = lastTs ? (ts - lastTs) / 1000 : 0.016;
      const dt = perf.clampFrameDt(rawDt);
      lastTs = ts;
      simTime += dt;
      drawFrame(dt);
      rafId = requestAnimationFrame(loop);
    }

    function syncRun() {
      if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
      if (!active || !canvas || !canvas.isConnected || !geom) return;
      if (isPausedEnv()) return;
      if (isMotionReduced()) {
        if (!staticDrawn) {
          drawFrame(0);
          staticDrawn = true;
        }
        return;
      }
      lastTs = 0;
      rafId = requestAnimationFrame(loop);
    }

    return {
      start(nextCanvas, nextGeom, opts) {
        if (!nextCanvas || !nextGeom) return;
        const o = opts || {};
        scheme = o.scheme || 'dark';
        paradigm = o.paradigm || 'holo-cone';
        role = o.role || 'neon';
        streaming = Boolean(o.streaming);
        offline = Boolean(o.offline);
        geom = nextGeom;
        if (canvas !== nextCanvas) {
          canvas = nextCanvas;
          g = canvas.getContext('2d');
          while (activePhotons.length > 0) photonPool.release(activePhotons.pop());
          resize();
          for (let i = 0; i < 16; i += 1) spawnBeamPhoton(Math.random() * 0.9);
        } else if (!width || !height) {
          resize();
        }
        active = true;
        staticDrawn = false;
        syncRun();
      },
      update(nextGeom, opts) {
        if (nextGeom) geom = nextGeom;
        const o = opts || {};
        if (o.scheme) scheme = o.scheme;
        if (o.paradigm) paradigm = o.paradigm;
        if (o.role) role = o.role;
        if (typeof o.streaming === 'boolean') streaming = o.streaming;
        if (typeof o.offline === 'boolean') offline = o.offline;
        staticDrawn = false;
        if (active && isMotionReduced()) {
          drawFrame(0);
          staticDrawn = true;
        }
      },
      resize() {
        if (!active || !canvas) return;
        resize();
        if (isMotionReduced()) {
          drawFrame(0);
          staticDrawn = true;
        }
      },
      syncRun,
      stop() {
        active = false;
        if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
        while (activePhotons.length > 0) photonPool.release(activePhotons.pop());
        if (g && width && height) {
          g.setTransform(dpr, 0, 0, dpr, 0, 0);
          g.clearRect(0, 0, width, height);
        }
      },
      destroy() {
        this.stop();
        canvas = null;
        g = null;
        geom = null;
      },
    };
  }

  /* ==================== 9. holo-cone 内部微妙干涉光场 Canvas 引擎 ==================== */
  function createHoloConeCanvasEngine(perf) {
    let canvas = null;
    let g = null;
    let rafId = 0;
    let lastTs = 0;
    let simTime = 0;
    let width = 0;
    let height = 0;
    let dpr = 1;
    let originRatio = 0.82;
    let scheme = 'dark';
    let offline = false;
    let active = false;
    let staticDrawn = false;
    const activePhotons = [];

    const photonPool = perf.createObjectPool(
      () => ({ x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, r: 1.3, tint: 0 }),
      (p) => { p.x = 0; p.y = 0; p.vx = 0; p.vy = 0; p.life = 0; p.maxLife = 1; p.r = 1.3; p.tint = 0; },
      40
    );

    function isMotionReduced() {
      try {
        if (document.documentElement?.getAttribute('data-gk-motion') === 'off') return true;
        return Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
      } catch {
        return false;
      }
    }

    function isPausedEnv() {
      if (!active || !canvas || !canvas.isConnected) return true;
      if (document.hidden || document.documentElement?.getAttribute('data-gk-hidden') === '1') return true;
      if (typeof document.hasFocus === 'function' && !document.hasFocus()) return true;
      return false;
    }

    function spawnPhoton(initialYRatio) {
      if (activePhotons.length >= 22) return;
      const p = photonPool.acquire();
      const baseX = width * originRatio;
      const yFrac = typeof initialYRatio === 'number' ? initialYRatio : (0.04 + Math.random() * 0.14);
      p.x = baseX - yFrac * (width * 0.45) + (Math.random() * 2 - 1) * (width * 0.28);
      p.y = height - 8 - yFrac * (height - 20);
      p.vx = -(8 + Math.random() * 14);
      p.vy = -(14 + Math.random() * 18);
      p.life = typeof initialYRatio === 'number' ? Math.random() * 2.5 : 0;
      p.maxLife = 3.0 + Math.random() * 2.4;
      p.r = 1.0 + Math.random() * 1.1;
      p.tint = Math.random() > 0.5 ? 0 : 1;
      activePhotons.push(p);
    }

    function resize() {
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      width = Math.max(120, Math.round(rect.width || 680));
      height = Math.max(120, Math.round(rect.height || 360));
      dpr = perf.clampCanvasDpr(window.devicePixelRatio || 1);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      staticDrawn = false;
    }

    function drawFrame(dt) {
      if (!g || !width || !height) return;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, width, height);

      const isLight = scheme === 'light';
      const ox = perf.snapPixel(width * originRatio);
      const oy = perf.snapPixel(height);

      // 极淡的右下->左上对角内部光学晕染（不干扰前景文字对比度）
      const wash = g.createLinearGradient(ox, oy, width * 0.15, 0);
      if (offline) {
        wash.addColorStop(0, isLight ? 'rgba(217,119,6,0.12)' : 'rgba(245,158,11,0.14)');
        wash.addColorStop(0.55, 'rgba(245,158,11,0.04)');
        wash.addColorStop(1, 'rgba(245,158,11,0)');
      } else if (isLight) {
        wash.addColorStop(0, 'rgba(2,132,199,0.10)');
        wash.addColorStop(0.5, 'rgba(99,102,241,0.05)');
        wash.addColorStop(1, 'rgba(255,255,255,0)');
      } else {
        wash.addColorStop(0, 'rgba(56,189,248,0.13)');
        wash.addColorStop(0.5, 'rgba(139,92,246,0.06)');
        wash.addColorStop(1, 'rgba(56,189,248,0)');
      }
      g.fillStyle = wash;
      g.fillRect(0, 0, width, height);

      if (dt > 0) {
        if (activePhotons.length < 18 && Math.random() < 0.25) {
          spawnPhoton();
        }
        for (let i = activePhotons.length - 1; i >= 0; i -= 1) {
          const p = activePhotons[i];
          p.life += dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          if (p.life >= p.maxLife || p.y < 6 || p.x < 6) {
            const lastIdx = activePhotons.length - 1;
            if (i !== lastIdx) activePhotons[i] = activePhotons[lastIdx];
            activePhotons.pop();
            photonPool.release(p);
          }
        }
      }

      for (let i = 0; i < activePhotons.length; i += 1) {
        const p = activePhotons[i];
        const env = Math.sin(Math.PI * Math.min(1, p.life / p.maxLife));
        const alpha = Math.max(0.03, env * (isLight ? 0.34 : 0.44));
        g.fillStyle = offline
          ? 'rgba(251,191,36,' + alpha.toFixed(3) + ')'
          : (p.tint === 0
              ? (isLight ? 'rgba(2,132,199,' + alpha.toFixed(3) + ')' : 'rgba(125,211,252,' + alpha.toFixed(3) + ')')
              : (isLight ? 'rgba(99,102,241,' + alpha.toFixed(3) + ')' : 'rgba(196,181,253,' + alpha.toFixed(3) + ')'));
        g.beginPath();
        g.arc(perf.snapPixel(p.x), perf.snapPixel(p.y), p.r, 0, Math.PI * 2);
        g.fill();
      }
    }

    function loop(ts) {
      rafId = 0;
      if (!active || isPausedEnv()) return;
      if (isMotionReduced()) {
        if (!staticDrawn) {
          drawFrame(0);
          staticDrawn = true;
        }
        return;
      }
      const rawDt = lastTs ? (ts - lastTs) / 1000 : 0.016;
      const dt = perf.clampFrameDt(rawDt);
      lastTs = ts;
      simTime += dt;
      drawFrame(dt);
      rafId = requestAnimationFrame(loop);
    }

    function syncRun() {
      if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
      if (!active || !canvas || !canvas.isConnected) return;
      if (isPausedEnv()) return;
      if (isMotionReduced()) {
        if (!staticDrawn) {
          drawFrame(0);
          staticDrawn = true;
        }
        return;
      }
      lastTs = 0;
      rafId = requestAnimationFrame(loop);
    }

    return {
      attach(nextCanvas, opts) {
        if (!nextCanvas) return;
        const o = opts || {};
        originRatio = Math.max(0.12, Math.min(0.92, Number(o.originRatio ?? 0.82)));
        scheme = o.scheme || 'dark';
        offline = Boolean(o.offline);
        if (canvas === nextCanvas && active && rafId) {
          staticDrawn = false;
          return;
        }
        if (canvas !== nextCanvas) {
          canvas = nextCanvas;
          g = canvas.getContext('2d');
          while (activePhotons.length > 0) photonPool.release(activePhotons.pop());
          resize();
          for (let i = 0; i < 14; i += 1) spawnPhoton(Math.random());
        }
        active = true;
        staticDrawn = false;
        syncRun();
      },
      updateOpts(opts) {
        const o = opts || {};
        if (Number.isFinite(Number(o.originRatio))) originRatio = Math.max(0.12, Math.min(0.92, Number(o.originRatio)));
        if (o.scheme) scheme = o.scheme;
        if (typeof o.offline === 'boolean') offline = o.offline;
        staticDrawn = false;
        if (active && isMotionReduced()) drawFrame(0);
      },
      resize() {
        if (!active || !canvas) return;
        resize();
        if (isMotionReduced()) {
          drawFrame(0);
          staticDrawn = true;
        }
      },
      syncRun,
      stop() {
        active = false;
        if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
        while (activePhotons.length > 0) photonPool.release(activePhotons.pop());
        canvas = null;
        g = null;
      },
    };
  }

  /* ==================== 10. 全息光学战报 PNG 导出（纯前端 Canvas 2D） ==================== */
  function renderHoloBattleReportCanvas(m, scheme, perf) {
    const W = 1200;
    const H = 680;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const c = canvas.getContext('2d');
    if (!c) return null;

    const isDark = scheme !== 'light';
    const isOfflineMode = Boolean(m?.isOffline);
    const fontSans = "'Inter', 'PingFang SC', 'Microsoft YaHei UI', 'Segoe UI', system-ui, sans-serif";
    const fontMono = "'JetBrains Mono', 'Cascadia Mono', 'Consolas', ui-monospace, monospace";

    const bgGrad = c.createLinearGradient(0, 0, W, H);
    if (isDark) {
      bgGrad.addColorStop(0, '#070D1F');
      bgGrad.addColorStop(0.55, '#0D1530');
      bgGrad.addColorStop(1, '#081226');
    } else {
      bgGrad.addColorStop(0, '#F8FBFF');
      bgGrad.addColorStop(0.55, '#EEF5FF');
      bgGrad.addColorStop(1, '#F5F2FF');
    }
    c.fillStyle = bgGrad;
    c.fillRect(0, 0, W, H);

    // 右下向左上投射离轴体积光锥
    const coneG = c.createLinearGradient(W - 64, H - 36, 120, 60);
    if (isOfflineMode) {
      coneG.addColorStop(0, isDark ? 'rgba(245,158,11,0.28)' : 'rgba(217,119,6,0.20)');
      coneG.addColorStop(0.5, 'rgba(245,158,11,0.08)');
      coneG.addColorStop(1, 'rgba(245,158,11,0)');
    } else if (isDark) {
      coneG.addColorStop(0, 'rgba(56,189,248,0.26)');
      coneG.addColorStop(0.48, 'rgba(139,92,246,0.12)');
      coneG.addColorStop(1, 'rgba(56,189,248,0)');
    } else {
      coneG.addColorStop(0, 'rgba(2,132,199,0.18)');
      coneG.addColorStop(0.45, 'rgba(99,102,241,0.10)');
      coneG.addColorStop(1, 'rgba(255,255,255,0)');
    }
    c.fillStyle = coneG;
    c.beginPath();
    c.moveTo(W - 44, H - 24);
    c.lineTo(60, 48);
    c.lineTo(W - 60, 48);
    c.closePath();
    c.fill();

    for (let i = 0; i < 64; i += 1) {
      const sx = perf.snapPixel(((i * 197 + 43) % (W - 80)) + 40);
      const sy = perf.snapPixel(((i * 113 + 29) % (H - 80)) + 40);
      const sr = i % 4 === 0 ? 1.8 : 1.1;
      c.fillStyle = isDark
        ? 'rgba(186,230,253,' + (0.14 + (i % 5) * 0.08).toFixed(2) + ')'
        : 'rgba(14,165,233,' + (0.10 + (i % 4) * 0.05).toFixed(2) + ')';
      c.beginPath();
      c.arc(sx, sy, sr, 0, Math.PI * 2);
      c.fill();
    }

    const inkMain = isDark ? '#F8FAFC' : '#0F172A';
    const inkSub = isDark ? '#94A3B8' : '#475569';
    const cCyan = isOfflineMode ? '#F59E0B' : (isDark ? '#38BDF8' : '#0284C7');
    const cViolet = isOfflineMode ? '#D97706' : (isDark ? '#A78BFA' : '#6366F1');
    const cEmerald = isDark ? '#34D399' : '#059669';
    const cAmber = isDark ? '#FBBF24' : '#D97706';

    const railG = c.createLinearGradient(56, 0, W - 56, 0);
    railG.addColorStop(0, 'rgba(56,189,248,0)');
    railG.addColorStop(0.25, cCyan);
    railG.addColorStop(0.55, cViolet);
    railG.addColorStop(0.85, cAmber);
    railG.addColorStop(1, 'rgba(245,158,11,0)');
    c.fillStyle = railG;
    c.fillRect(56, 114, W - 112, 1.5);

    c.fillStyle = inkMain;
    c.font = '700 28px ' + fontSans;
    c.fillText('✦ GEMINEKO HIVE · 全息光学算力战报', 56, 72);

    const nowD = new Date();
    const dateStr = nowD.getFullYear() + '-' + String(nowD.getMonth() + 1).padStart(2, '0') + '-' + String(nowD.getDate()).padStart(2, '0') + ' ' + String(nowD.getHours()).padStart(2, '0') + ':' + String(nowD.getMinutes()).padStart(2, '0');
    c.fillStyle = inkSub;
    c.font = '500 14px ' + fontSans;
    const planBadge = m.quota.planLabel ? (' · ' + m.quota.planLabel) : '';
    c.fillText('全息光学遥测投影 · ' + dateStr + planBadge + (isOfflineMode ? ' · 离线缓存模式' : ''), 58, 100);

    // 左区：双池配额环
    const cx = 216;
    const cy = 286;
    c.fillStyle = cCyan;
    c.font = '700 15px ' + fontSans;
    c.fillText('◎ 双池配额干涉环', 72, 154);

    const q = m.quota || {};
    const qSynced = Boolean(q.synced && q.effectiveRemainingPct !== null);
    const wkVal = qSynced && q.weeklyRemainingPct !== null ? q.weeklyRemainingPct : (qSynced ? q.effectiveRemainingPct : null);
    const fhVal = qSynced && q.fiveHourRemainingPct !== null ? q.fiveHourRemainingPct : (qSynced ? q.effectiveRemainingPct : null);

    const drawRing = (r, lw, pct, col, dashed) => {
      c.save();
      c.beginPath();
      c.arc(cx, cy, r, 0, Math.PI * 2);
      c.strokeStyle = isDark ? 'rgba(148,163,184,0.16)' : 'rgba(15,23,42,0.12)';
      c.lineWidth = lw;
      c.stroke();

      c.beginPath();
      if (dashed) c.setLineDash([8, 8]);
      const ratio = pct !== null ? Math.max(0.03, Math.min(1, pct / 100)) : 1;
      c.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ratio);
      c.strokeStyle = col;
      c.lineWidth = lw;
      c.lineCap = 'round';
      c.stroke();
      c.restore();
    };
    drawRing(90, 9, wkVal, wkVal !== null ? (wkVal <= 20 ? '#FB7185' : cViolet) : '#94A3B8', wkVal === null);
    drawRing(64, 8, fhVal, fhVal !== null ? (fhVal <= 20 ? '#F59E0B' : cCyan) : '#94A3B8', fhVal === null);

    c.fillStyle = inkMain;
    c.textAlign = 'center';
    c.font = qSynced ? ('700 32px ' + fontMono) : ('700 22px ' + fontSans);
    c.fillText(qSynced ? (q.effectiveRemainingPct + '%') : '待同步', cx, cy + 6);
    c.fillStyle = qSynced ? inkSub : '#F59E0B';
    c.font = '600 13px ' + fontSans;
    c.fillText(qSynced ? '双池余量' : '相位失锁', cx, cy + 30);
    c.textAlign = 'left';

    c.font = '600 14px ' + fontSans;
    c.fillStyle = cCyan;
    c.fillText('5h 滚动环：' + (fhVal !== null ? (fhVal + '%') : '待同步'), 92, 424);
    c.fillStyle = cViolet;
    c.fillText('Weekly 周环：' + (wkVal !== null ? (wkVal + '%') : '待同步'), 92, 452);

    // 中区上：上下文健康度与缓存省流
    c.fillStyle = cCyan;
    c.font = '700 15px ' + fontSans;
    c.fillText('◇ 上下文健康度与缓存', 416, 154);

    const ctxPct = Math.max(0, Math.min(100, Number(m.current.contextPct) || 0));
    const cachePct = Math.max(0, Math.min(100, Number(m.today.cacheHitPct || m.current.cacheHitPct) || 0));
    c.fillStyle = ctxPct >= 85 ? '#FB7185' : cCyan;
    c.font = '700 40px ' + fontMono;
    c.fillText(ctxPct + '%', 416, 214);
    c.fillStyle = inkSub;
    c.font = '500 14px ' + fontMono;
    c.fillText(formatCompactTokens(m.current.usedTokens) + ' / ' + formatCompactTokens(m.current.contextLimit), 532, 208);

    c.fillStyle = isDark ? 'rgba(148,163,184,0.20)' : 'rgba(15,23,42,0.12)';
    c.fillRect(416, 232, 380, 8);
    c.fillStyle = ctxPct >= 85 ? '#FB7185' : cCyan;
    c.fillRect(416, 232, Math.max(8, Math.round(380 * (ctxPct / 100))), 8);

    c.fillStyle = cEmerald;
    c.font = '700 18px ' + fontMono;
    c.fillText('缓存 ' + cachePct + '%', 416, 276);
    c.fillStyle = inkSub;
    c.font = '500 13px ' + fontSans;
    c.fillText('今日省流 ' + formatCompactTokens(m.today.savedTokens), 416, 298);

    c.fillStyle = cAmber;
    c.font = '700 18px ' + fontMono;
    c.fillText('吞吐 ' + formatCompactTokens(m.today.totalTokens), 616, 276);
    c.fillStyle = inkSub;
    c.font = '500 13px ' + fontSans;
    c.fillText(m.today.turns + ' 轮 · 上轮 +' + formatCompactTokens(m.current.lastTurnTokens), 616, 298);

    // 中区下：18 周星云活跃矩阵
    c.fillStyle = cViolet;
    c.font = '700 15px ' + fontSans;
    c.fillText('✦ 18 周星云活跃点阵', 416, 344);
    const hm = m.heatmap18w || [];
    for (let w = 0; w < 18; w += 1) {
      for (let d = 0; d < 7; d += 1) {
        const item = hm[w * 7 + d];
        const lv = item ? Number(item.level) || 0 : 0;
        const baseX = perf.snapPixel(424 + w * 21);
        const baseY = perf.snapPixel(376 + d * 18);
        const col = lv === 0
          ? (isDark ? 'rgba(148,163,184,0.22)' : 'rgba(15,23,42,0.16)')
          : isOfflineMode
            ? ['#FCD34D', '#FBBF24', '#F59E0B', '#D97706'][lv - 1]
            : ['#38BDF8', '#818CF8', '#C084FC', '#FDE047'][lv - 1];
        c.fillStyle = col;
        c.beginPath();
        c.arc(baseX, baseY, [2, 3, 4, 5, 6][lv] || 2, 0, Math.PI * 2);
        c.fill();
      }
    }

    // 右区：5 角色光谱轨道
    c.fillStyle = cCyan;
    c.font = '700 15px ' + fontSans;
    c.fillText('⚡ 5 角色光谱轨道', 862, 154);

    const roleRows = m.roles || [];
    roleRows.forEach((r, idx) => {
      const ry = 204 + idx * 54;
      c.fillStyle = inkMain;
      c.font = '700 14px ' + fontSans;
      c.fillText((r.isMvp ? '★ ' : '') + r.name, 862, ry);
      c.fillStyle = inkSub;
      c.textAlign = 'right';
      c.font = '600 13px ' + fontMono;
      c.fillText(r.turns + '轮 · ' + r.sharePct + '%', 1138, ry);
      c.textAlign = 'left';

      c.strokeStyle = isDark ? 'rgba(148,163,184,0.22)' : 'rgba(15,23,42,0.14)';
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(862, ry + 14);
      c.lineTo(1138, ry + 14);
      c.stroke();

      const rw = Math.max(r.tokens > 0 || r.turns > 0 ? 18 : 6, Math.round((276 * Math.min(100, r.sharePct)) / 100));
      const rg = c.createLinearGradient(862, 0, 862 + rw, 0);
      rg.addColorStop(0, r.c1);
      rg.addColorStop(1, r.c2);
      c.strokeStyle = rg;
      c.lineWidth = 4;
      c.beginPath();
      c.moveTo(862, ry + 14);
      c.lineTo(862 + rw, ry + 14);
      c.stroke();
      c.fillStyle = r.c2;
      c.beginPath();
      c.arc(862 + rw, ry + 14, 4.5, 0, Math.PI * 2);
      c.fill();
    });

    // 底部点评激光带
    c.fillStyle = railG;
    c.fillRect(56, 540, W - 112, 1.2);
    const curRole = ROLE_META[m.current.role] || ROLE_META.neon;
    c.fillStyle = curRole.c1;
    c.font = '700 15px ' + fontSans;
    c.fillText('✦ ' + curRole.name + ' 遥测建议', 66, 576);
    c.fillStyle = inkMain;
    c.font = '500 16px ' + fontSans;
    const commentTxt = String(m.commentary || '');
    c.fillText(commentTxt.length > 58 ? commentTxt.slice(0, 57) + '…' : commentTxt, 66, 610);

    c.fillStyle = inkSub;
    c.font = '500 12px ' + fontMono;
    c.textAlign = 'right';
    c.fillText('Gemineko Hive · Holographic Telemetry Deck', W - 62, 646);
    c.textAlign = 'left';

    return canvas;
  }
`;
}
