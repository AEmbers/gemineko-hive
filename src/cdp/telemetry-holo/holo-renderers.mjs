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
 * 依赖宿主作用域中已定义的：escapeHtml, formatCompactTokens, formatDurationShort, resolveRibbonLiveSpeed, resolveDisplayPeakSpeed, getGroupLabel, PACK_META, ROLE_META, INSTANCE_ID, syncingQuota。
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
  function isHoloNeko(zh) {
    return Boolean(zh && typeof isNekoZh === 'function' && isNekoZh());
  }

  function buildInterferenceQuotaSvg(m, scheme, size, zh = true) {
    const sz = Number(size) || 118;
    const isDark = scheme !== 'light';
    const neko = isHoloNeko(zh);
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

    const centerVal = synced ? (q.effectiveRemainingPct + '%') : (zh ? '待同步' : 'Sync');
    const centerSub = synced
      ? (q.planLabel || (neko ? '双池猫粮' : (zh ? '双池余量' : 'Quota')))
      : (zh ? '相位失锁' : 'Unlocked');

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

  function formatPoolForecastChip(forecast, isWeekly, zh) {
    if (!forecast || typeof forecast !== 'object') return null;
    const rem = Number(forecast.remainingPct);
    if (Number.isFinite(rem) && rem <= 0) {
      return {
        tone: 'over',
        text: zh ? '⚠ 已用光 · 等待周期重置' : '⚠ Exhausted · Awaiting reset',
        title: zh ? '当前配额已耗尽' : 'Quota exhausted',
      };
    }
    const basis = String(forecast.basis || 'unknown');
    const projUsed = Math.max(0, Math.round(Number(forecast.projectedTotalUsedPct) || 0));
    const projRem = Math.max(0, Math.round(Number(forecast.projectedRemainingPct) || 0));
    const projOver = Math.max(0, Math.round(Number(forecast.projectedOverPct) || 0));
    const etaMs = Number(forecast.etaToEmptyMs) || 0;
    const rate = Number(forecast.burnRatePctPerHour) || 0;
    const rateLabel = rate > 0
      ? (isWeekly ? (Number((rate * 24).toFixed(1)) + '%/天') : (Number(rate.toFixed(1)) + '%/h'))
      : '';

    if (basis === 'idle' || rate <= 0.01) {
      return {
        tone: 'safe',
        text: zh
          ? ('✓ 不会用光 · 预计用 ' + projUsed + '%（余 ' + (100 - Math.min(100, projUsed)) + '%）')
          : ('✓ Safe · Est. ' + projUsed + '% used'),
        title: zh ? '当前消耗极低，按此节奏不会触及上限' : 'Minimal burn rate',
      };
    }

    if (forecast.willExhaust) {
      const etaPart = etaMs > 0
        ? (zh ? ('约 ' + formatDurationShort(etaMs) + ' 用光') : ('Empty in ~' + formatDurationShort(etaMs)))
        : (zh ? '预计会用光' : 'Will exhaust');
      const overPart = projOver > 0
        ? (zh ? (' · 超 +' + projOver + '%') : (' · +' + projOver + '% over'))
        : (zh ? ' · 将触顶 100%' : ' · hits 100%');
      return {
        tone: 'over',
        text: '⚠ ' + etaPart + overPart,
        title: zh
          ? ('按当前速率约 ' + rateLabel + '，周期末预计总耗 ' + projUsed + '%（超出 +' + projOver + '%）')
          : ('At ' + rateLabel + ', projected ' + projUsed + '% total usage'),
      };
    }

    return {
      tone: 'safe',
      text: zh
        ? ('✓ 不会用光 · 预计用 ' + projUsed + '%（余 ' + projRem + '%）')
        : ('✓ Safe · Est. ' + projUsed + '% (' + projRem + '% left)'),
      title: zh
        ? ('按当前速率约 ' + rateLabel + (etaMs > 0 ? ('，按此速用光需 ~' + formatDurationShort(etaMs)) : '') + '，本周期结束预计用掉 ' + projUsed + '%，剩余 ' + projRem + '%')
        : ('At ' + rateLabel + ', projected ' + projUsed + '% used, ' + projRem + '% left'),
    };
  }

  function buildQuotaBlockHtml(m, scheme, zh, ringSize) {
    const neko = isHoloNeko(zh);
    const q = m.quota || {};
    const synced = Boolean(q.synced && q.effectiveRemainingPct !== null);
    const isStale = Boolean(synced && q.stale);
    const hasOrchPool = Boolean(q.groups && q.groups.orchestrator && q.groups.orchestrator.synced);
    const qGroups = hasOrchPool ? ['gemini', 'claude_gpt', 'orchestrator'] : ['gemini', 'claude_gpt'];
    const groupTabsHtml = qGroups.map((g) => (
      \`<button type="button" class="gk-holo-gtab\${q.activeGroup === g ? ' is-on' : ''}" data-td-qgroup="\${g}">\${escapeHtml(getGroupLabel(g, zh))}</button>\`
    )).join('');

    const fhValText = synced
      ? (q.fiveHourRemainingPct !== null ? (q.fiveHourRemainingPct + '%') : (q.weeklyRemainingPct !== null ? (neko ? '周单池' : (zh ? '周单池' : 'Weekly')) : (zh ? '待同步' : 'Unsynced')))
      : (zh ? '待同步' : 'Unsynced');
    const wkValText = synced
      ? (q.weeklyRemainingPct !== null ? (q.weeklyRemainingPct + '%') : (q.fiveHourRemainingPct !== null ? '—' : (zh ? '待同步' : 'Unsynced')))
      : (zh ? '待同步' : 'Unsynced');

    const fhFc = synced ? q.fiveHourForecast : null;
    const wkFc = synced ? q.weeklyForecast : null;
    const fhRateStr = fhFc && Number(fhFc.burnRatePctPerHour) > 0.01 ? (Number(fhFc.burnRatePctPerHour).toFixed(1) + '%/h') : '';
    const wkRateStr = wkFc && Number(wkFc.burnRatePctPerHour) > 0.01 ? ((Number(wkFc.burnRatePctPerHour) * 24).toFixed(1) + (zh ? '%/天' : '%/d')) : '';

    const buildPoolCycleLine = (fc) => {
      if (!fc || typeof fc !== 'object') return '';
      const hasPoolTok = fc.poolTokensInWindow !== null && fc.poolTokensInWindow !== undefined && Number.isFinite(Number(fc.poolTokensInWindow));
      const poolTok = hasPoolTok ? Math.max(0, Number(fc.poolTokensInWindow)) : 0;
      const estFull = Number(fc.estimatedFullTokens) > 0 ? Number(fc.estimatedFullTokens) : 0;
      if (hasPoolTok && estFull > 0) {
        return zh
          ? ('周期用量 ' + formatCompactTokens(poolTok) + ' tok · 约 ' + formatCompactTokens(estFull) + ' 满额')
          : ('Cycle ' + formatCompactTokens(poolTok) + ' tok · ~' + formatCompactTokens(estFull) + ' full');
      }
      if (hasPoolTok) {
        return zh
          ? ('周期用量 ' + formatCompactTokens(poolTok) + ' tok')
          : ('Cycle ' + formatCompactTokens(poolTok) + ' tok');
      }
      if (estFull > 0) {
        return (zh ? '约 ' : '~') + formatCompactTokens(estFull) + (zh ? ' 满额' : ' full');
      }
      return '';
    };

    const fhCycleLine = buildPoolCycleLine(fhFc);
    const wkCycleLine = buildPoolCycleLine(wkFc);

    const fhMeta = [
      q.fiveHourResetInMs > 0 ? ((zh ? '重置 ' : 'Reset ') + formatDurationShort(q.fiveHourResetInMs)) : '',
      fhRateStr ? ((zh ? '速 ' : 'Rate ') + fhRateStr) : '',
      isStale ? (neko ? '旧快照·待刷新' : (zh ? '已过期·待刷新' : 'Stale')) : '',
    ].filter(Boolean).join(' · ') || (synced ? (neko ? '5h 滚动猫粮池' : (zh ? '5h 滚动配额池' : '5h Rolling Pool')) : (neko ? '相位失锁 · 还没嗅到喵' : (zh ? '相位失锁 · 尚未捕获' : 'Phase unlocked')));

    const wkMeta = [
      q.weeklyResetInMs > 0 ? ((zh ? '重置 ' : 'Reset ') + formatDurationShort(q.weeklyResetInMs)) : '',
      wkRateStr ? ((zh ? '速 ' : 'Rate ') + wkRateStr) : '',
    ].filter(Boolean).join(' · ') || (synced ? (isStale ? (neko ? '已过重置期，点下方刷新猫粮喵' : (zh ? '数据已过期，点下方刷新' : 'Snapshot stale, refresh below')) : (neko ? '本周猫粮池' : (zh ? '周周期配额池' : 'Weekly Pool'))) : (neko ? '点下方同步官方猫粮喵' : (zh ? '点击下方同步官方余量' : 'Click Sync below')));

    const fhChip = synced ? formatPoolForecastChip(fhFc, false, zh) : null;
    const wkChip = synced ? formatPoolForecastChip(wkFc, true, zh) : null;

    // 底部双池同屏副池速览（当前看 Gemini 时底部同屏显示 Claude/GPT，反之亦然，无需切 Tab）
    const peerGroupKey = q.activeGroup === 'claude_gpt' ? 'gemini' : 'claude_gpt';
    const peerPool = q.groups && q.groups[peerGroupKey] ? q.groups[peerGroupKey] : null;
    const peerSynced = Boolean(peerPool && peerPool.synced && peerPool.effectiveRemainingPct !== null);
    const peerFhStr = peerSynced && peerPool.fiveHourRemainingPct !== null ? (peerPool.fiveHourRemainingPct + '%') : '—';
    const peerWkStr = peerSynced && peerPool.weeklyRemainingPct !== null ? (peerPool.weeklyRemainingPct + '%') : '—';
    const peerPoolHtml = \`
      <div class="gk-holo-peer-pool" data-td-peer-pool="\${peerGroupKey}">
        <button type="button" class="gk-holo-peer-pool-btn" data-td-qgroup="\${peerGroupKey}" title="\${zh ? '点击切换至该模型配额池' : 'Switch to this quota pool'}">
          <span>\${escapeHtml(getGroupLabel(peerGroupKey, zh))}</span>
          <span class="gk-holo-mono" style="color:\${peerSynced ? 'var(--holo-ink)' : 'var(--holo-ink-dim)'};">5h \${peerFhStr} · \${zh ? '周' : 'Wk'} \${peerWkStr}</span>
        </button>
        \${peerSynced && peerPool.fiveHourForecast && Number(peerPool.fiveHourForecast.estimatedFullTokens) > 0
          ? \`<span class="gk-holo-est-full">\${zh ? '约 ' : '~'}\${formatCompactTokens(peerPool.fiveHourForecast.estimatedFullTokens)} \${zh ? '满额' : 'full'}</span>\`
          : \`<span class="gk-holo-sub">\${peerSynced ? (zh ? '同屏' : 'Live') : (zh ? '待同步' : 'Sync')}</span>\`}
      </div>
    \`;

    return \`
      <div class="gk-holo-kicker">
        <span class="gk-holo-kicker-title"><span class="gk-holo-kicker-dot"></span>\${neko ? '双池猫粮' : (zh ? '双池配额' : 'Dual-Pool Quota')}</span>
        <span class="gk-holo-gtabs">\${groupTabsHtml}</span>
      </div>
      <div class="gk-holo-ring-wrap">
        \${buildInterferenceQuotaSvg(m, scheme, ringSize || 96, zh)}
        <div class="gk-holo-pool-col">
          <div class="gk-holo-pool-line">
            <div class="gk-holo-pool-top">
              <div class="gk-holo-pool-head">
                <span class="gk-holo-label">\${neko ? '5h 猫粮环' : (zh ? '5h 滚动环' : '5h Rolling')}</span>
                <span class="gk-holo-sub gk-holo-mono">\${escapeHtml(fhMeta)}</span>
              </div>
              <div class="gk-holo-num-md" style="color:\${synced ? 'var(--holo-cyan)' : 'var(--holo-ink-dim)'};">\${fhValText}</div>
            </div>
          </div>
          <div class="gk-holo-pool-line is-week">
            <div class="gk-holo-pool-top">
              <div class="gk-holo-pool-head">
                <span class="gk-holo-label">\${neko ? '本周猫粮环' : (zh ? '周周期环' : 'Weekly Pool')}</span>
                <span class="gk-holo-sub gk-holo-mono">\${escapeHtml(wkMeta)}</span>
              </div>
              <div class="gk-holo-num-md" style="color:\${synced ? 'var(--holo-violet)' : 'var(--holo-ink-dim)'};">\${wkValText}</div>
            </div>
          </div>
        </div>
      </div>
      <div class="gk-holo-pool-details">
        \${(fhCycleLine || fhChip) ? \`
          <div class="gk-holo-pool-detail-row">
            \${fhCycleLine ? \`<span class="gk-holo-sub gk-holo-mono gk-holo-pool-cycle" data-td-pool-cycle="5h">5h · \${escapeHtml(fhCycleLine)}</span>\` : ''}
            \${fhChip ? \`<div class="gk-holo-forecast-pill is-\${fhChip.tone}" title="\${escapeHtml(fhChip.title)}">\${escapeHtml(fhChip.text)}</div>\` : ''}
          </div>
        \` : ''}
        \${(wkCycleLine || wkChip) ? \`
          <div class="gk-holo-pool-detail-row is-week">
            \${wkCycleLine ? \`<span class="gk-holo-sub gk-holo-mono gk-holo-pool-cycle" data-td-pool-cycle="weekly">\${zh ? '周' : 'Wk'} · \${escapeHtml(wkCycleLine)}</span>\` : ''}
            \${wkChip ? \`<div class="gk-holo-forecast-pill is-\${wkChip.tone}" title="\${escapeHtml(wkChip.title)}">\${escapeHtml(wkChip.text)}</div>\` : ''}
          </div>
        \` : ''}
        \${(!synced || isStale) ? \`
          <button type="button" class="gk-holo-sync-cta" data-td-sync-quota="1" style="align-self:flex-start;">
            \${syncingQuota
              ? (neko ? '⚡ 正在嗅探官方猫粮…' : (zh ? '⚡ 正在扫描官方配额…' : '⚡ Syncing quota…'))
              : (isStale
                  ? (neko ? '↻ 刷新过期猫粮' : (zh ? '↻ 刷新过期配额' : '↻ Refresh Stale Quota'))
                  : (neko ? '⚡ 一键同步官方猫粮' : (zh ? '⚡ 一键同步官方配额' : '⚡ Sync Official Quota')))}
          </button>
        \` : ''}
      </div>
      \${peerPoolHtml}
    \`;
  }

  function formatTokPerSecCompact(rawVal) {
    const v = Number(rawVal);
    if (!Number.isFinite(v) || v <= 0) return '—';
    if (v >= 1_000_000) return (v / 1_000_000).toFixed(1).replace(/\\.0$/, '') + 'M/s';
    if (v >= 1_000) return (v / 1_000).toFixed(1).replace(/\\.0$/, '') + 'K/s';
    if (v >= 10) return Math.round(v) + '/s';
    return v.toFixed(1).replace(/\\.0$/, '') + '/s';
  }

  function buildVelocityChartHtml(m, scheme, zh, velUnitArg) {
    const isDark = scheme !== 'light';
    const neko = isHoloNeko(zh);
    const rawUnit = typeof velUnitArg === 'object' && velUnitArg !== null ? velUnitArg.velUnit : velUnitArg;
    const unit = rawUnit === 'm' ? 'm' : 's';
    const vel = m.velocity || {};
    const series = Array.isArray(vel.series) && vel.series.length >= 2 ? vel.series : [];
    const curRate = Math.max(0, Number(vel.currentTokPerMin) || 0);
    const peakRate = Math.max(0, Number(vel.peakTokPerMin) || 0);
    const winMin = Math.max(30, Number(vel.windowMinutes) || 120);
    const winLabel = zh
      ? (winMin >= 120 ? ('近' + Math.round(winMin / 60) + 'h') : ('近' + winMin + 'm'))
      : (winMin >= 120 ? (Math.round(winMin / 60) + 'h') : (winMin + 'm'));

    const roleKey = String(m?.current?.role || 'neon');
    const roleStroke = {
      neon: isDark ? ['#38BDF8', '#C084FC'] : ['#0284C7', '#7C3AED'],
      hydrogen: isDark ? ['#38BDF8', '#67E8F9'] : ['#0284C7', '#0891B2'],
      carbon: isDark ? ['#60A5FA', '#818CF8'] : ['#2563EB', '#4F46E5'],
      claude: isDark ? ['#FB923C', '#F472B6'] : ['#EA580C', '#DB2777'],
      gpt: isDark ? ['#34D399', '#38BDF8'] : ['#059669', '#0284C7'],
    };
    const pal = m.isOffline
      ? ['#F59E0B', '#FBBF24']
      : (roleStroke[roleKey] || roleStroke.neon);

    const W = 320;
    const H = 56;
    const padX = 4;
    const padTop = 7;
    const padBot = 5;
    const plotW = W - padX * 2;
    const plotH = H - padTop - padBot;
    const maxVal = Math.max(1, peakRate, ...series.map((p) => Number(p.tokPerMin) || 0));

    const pts = series.map((p, idx) => {
      const ratio = series.length > 1 ? idx / (series.length - 1) : 1;
      const x = padX + ratio * plotW;
      const val = Math.max(0, Number(p.tokPerMin) || 0);
      const y = padTop + plotH - (val / maxVal) * plotH;
      return { x, y, val, raw: p };
    });

    // 平滑二次中点曲线，避免尖锐锯齿同时不产生过冲失真
    let lineD = '';
    let areaD = '';
    if (pts.length >= 2) {
      lineD = 'M ' + pts[0].x.toFixed(1) + ' ' + pts[0].y.toFixed(1);
      for (let i = 1; i < pts.length; i += 1) {
        const prev = pts[i - 1];
        const cur = pts[i];
        const midX = ((prev.x + cur.x) / 2).toFixed(1);
        const midY = ((prev.y + cur.y) / 2).toFixed(1);
        lineD += ' Q ' + prev.x.toFixed(1) + ' ' + prev.y.toFixed(1) + ' ' + midX + ' ' + midY;
      }
      const last = pts[pts.length - 1];
      lineD += ' L ' + last.x.toFixed(1) + ' ' + last.y.toFixed(1);
      areaD = lineD + ' L ' + last.x.toFixed(1) + ' ' + (H - padBot).toFixed(1) + ' L ' + pts[0].x.toFixed(1) + ' ' + (H - padBot).toFixed(1) + ' Z';
    } else {
      lineD = 'M ' + padX + ' ' + (H - padBot) + ' L ' + (W - padX) + ' ' + (H - padBot);
      areaD = '';
    }

    let peakPt = null;
    for (let i = 0; i < pts.length; i += 1) {
      if (pts[i].val > 0 && (!peakPt || pts[i].val >= peakPt.val)) peakPt = pts[i];
    }
    const lastPt = pts.length > 0 ? pts[pts.length - 1] : { x: W - padX, y: H - padBot, val: 0 };
    const gidLine = 'gk-vel-line-' + INSTANCE_ID;
    const gidFill = 'gk-vel-fill-' + INSTANCE_ID;
    const gridCol = isDark ? 'rgba(148,163,184,0.16)' : 'rgba(15,23,42,0.11)';

    const hitColsHtml = pts.map((pt, idx) => {
      const colW = (100 / Math.max(1, pts.length)).toFixed(3);
      const r = pt.raw || {};
      return \`<span class="gk-vel-hit-col" style="width:\${colW}%;" data-td-vel-label="\${escapeHtml(r.label || '')}" data-td-vel-rate="\${pt.val}" data-td-vel-tok="\${Number(r.tokens) || 0}" data-td-vel-turns="\${Number(r.turns) || 0}" data-td-vel-idx="\${idx}"></span>\`;
    }).join('');

    const startLbl = series[0]?.label || '';
    const midLbl = series[Math.floor(series.length / 2)]?.label || '';
    const endLbl = series[series.length - 1]?.label || (zh ? '现在' : 'Now');

    const sp = m?.current?.speed || {};
    const spAvg = Math.max(0, Number(sp.avgTokPerSec) || 0);
    const spLatest = typeof resolveRibbonLiveSpeed === 'function'
      ? resolveRibbonLiveSpeed(sp)
      : Math.max(0, Number(sp.latestTokPerSec) || spAvg);
    const spPeak = typeof resolveDisplayPeakSpeed === 'function'
      ? resolveDisplayPeakSpeed(sp)
      : Math.max(0, Number(sp.peakTokPerSec) || spLatest);
    const spTtft = Number(sp.latestTtftMs || sp.avgTtftMs) || 0;
    const spSamples = Number(sp.sampleCount) || 0;
    const spTurns = Number(sp.userTurns) || 0;
    const spSteps = Number(sp.modelSteps || m?.current?.sessionTurns) || 0;
    const bodyOutTok = Math.max(0, Number(sp.contentOutputTokens ?? m?.current?.outputTokens ?? 0));
    const thinkOutTok = Math.max(0, Number(sp.thinkingOutputTokens || 0));
    const speedTrioHtml = (spSamples > 0 || spSteps > 0 || bodyOutTok > 0 || thinkOutTok > 0) ? \`
      <div class="gk-holo-speed-trio" data-td-speed-metrics="1">
        <div class="gk-holo-speed-cell">
          <span class="gk-holo-speed-k">\${zh ? '实时 / 均值' : 'Live / Avg'}</span>
          <span class="gk-holo-speed-v" style="color:\${pal[0]};">\${spLatest > 0 ? formatTokPerSecCompact(spLatest) : '—'}</span>
          <span class="gk-holo-speed-sub">\${zh ? '均 ' : 'Avg '}\${spAvg > 0 ? formatTokPerSecCompact(spAvg) : '—'}</span>
        </div>
        <div class="gk-holo-speed-cell">
          <span class="gk-holo-speed-k">\${zh ? '首字 TTFT' : 'TTFT'}</span>
          <span class="gk-holo-speed-v" style="color:var(--holo-violet);">\${formatMsSec(spTtft)}</span>
        </div>
        <div class="gk-holo-speed-cell">
          <span class="gk-holo-speed-k">\${zh ? '输出峰值' : 'Peak tok/s'}</span>
          <span class="gk-holo-speed-v" style="color:var(--holo-amber);">\${spPeak > 0 ? formatTokPerSecCompact(spPeak) : '—'}</span>
        </div>
      </div>
      <div class="gk-holo-speed-foot">
        <span>\${zh ? '耗时 ' : 'Dur '}\${formatMsSec(sp.totalDurationMs)} · \${zh ? '正文 ' : 'Body '}\${formatMsSec(sp.contentDurationMs)}</span>
        <span>\${spTurns}\${zh ? '轮' : 't'} · \${spSteps}\${zh ? '步' : 's'} · \${spSamples}\${zh ? '样' : 'n'}</span>
      </div>
      <div class="gk-holo-speed-split gk-holo-mono" data-td-speed-split="1">
        <span>\${zh ? '正文输出 ' : 'Body Out '}<strong style="color:var(--holo-cyan);">\${formatCompactTokens(bodyOutTok)}</strong></span>
        <span>\${zh ? '思考输出 ' : 'Think Out '}<strong style="color:var(--holo-violet);">\${formatCompactTokens(thinkOutTok)}</strong></span>
      </div>
    \` : '';

    return \`
      <div class="gk-holo-kicker" style="margin-bottom:4px;">
        <span class="gk-holo-kicker-title"><span class="gk-holo-kicker-dot" style="background:\${pal[0]};"></span>\${neko ? '吞吐猫速' : (zh ? '近期 Tok 速率' : 'Token Velocity')}</span>
        <span class="gk-holo-vel-unit-tabs" role="group" aria-label="\${zh ? '速率单位' : 'Velocity unit'}">
          <button type="button" class="gk-holo-vtab\${unit === 'm' ? ' is-on' : ''}" data-td-vel-unit="m" title="\${zh ? '每分钟吞吐速率 (Tokens/min)' : 'Tokens per minute'}">/m</button>
          <button type="button" class="gk-holo-vtab\${unit === 's' ? ' is-on' : ''}" data-td-vel-unit="s" title="\${zh ? '每秒吞吐速率 (Tokens/sec)' : 'Tokens per second'}">/s</button>
        </span>
      </div>
      <div class="gk-holo-vel-meta-row gk-holo-mono">
        <strong style="color:\${pal[0]};">\${formatVelocityRate(curRate, unit)}</strong>
        <span class="gk-holo-sub">\${zh ? '峰值 ' : 'Peak '}\${formatVelocityRate(peakRate, unit)} · \${winLabel}</span>
      </div>
      <div class="gk-holo-vel-stage">
        <svg class="gk-holo-vel-svg" viewBox="0 0 \${W} \${H}" preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <linearGradient id="\${gidLine}" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stop-color="\${pal[0]}" />
              <stop offset="100%" stop-color="\${pal[1]}" />
            </linearGradient>
            <linearGradient id="\${gidFill}" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stop-color="\${pal[0]}" stop-opacity="\${isDark ? '0.36' : '0.24'}" />
              <stop offset="68%" stop-color="\${pal[1]}" stop-opacity="\${isDark ? '0.09' : '0.06'}" />
              <stop offset="100%" stop-color="\${pal[1]}" stop-opacity="0" />
            </linearGradient>
          </defs>
          <line x1="\${padX}" y1="\${padTop}" x2="\${W - padX}" y2="\${padTop}" stroke="\${gridCol}" stroke-width="0.8" stroke-dasharray="3 4" />
          <line x1="\${padX}" y1="\${(padTop + plotH * 0.5).toFixed(1)}" x2="\${W - padX}" y2="\${(padTop + plotH * 0.5).toFixed(1)}" stroke="\${gridCol}" stroke-width="0.8" stroke-dasharray="2 4" />
          <line x1="\${padX}" y1="\${H - padBot}" x2="\${W - padX}" y2="\${H - padBot}" stroke="\${gridCol}" stroke-width="1" />
          \${areaD ? \`<path d="\${areaD}" fill="url(#\${gidFill})" />\` : ''}
          <path d="\${lineD}" fill="none" stroke="url(#\${gidLine})" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round" opacity="\${isDark ? '0.24' : '0.16'}" />
          <path d="\${lineD}" fill="none" stroke="url(#\${gidLine})" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
          \${peakPt ? \`<circle cx="\${peakPt.x.toFixed(1)}" cy="\${peakPt.y.toFixed(1)}" r="2.6" fill="#FDE047" />\` : ''}
          <circle class="gk-holo-vel-pulse" cx="\${lastPt.x.toFixed(1)}" cy="\${lastPt.y.toFixed(1)}" r="4.8" fill="\${pal[1]}" opacity="0.28" />
          <circle cx="\${lastPt.x.toFixed(1)}" cy="\${lastPt.y.toFixed(1)}" r="2.4" fill="#FFFFFF" stroke="\${pal[1]}" stroke-width="1.4" />
        </svg>
        <div class="gk-vel-hit-layer">\${hitColsHtml}</div>
      </div>
      <div class="gk-holo-vel-axis gk-holo-mono">
        <span>\${escapeHtml(startLbl)}</span>
        <span>\${escapeHtml(midLbl)}</span>
        <span>\${escapeHtml(endLbl)}</span>
      </div>
      \${speedTrioHtml}
    \`;
  }

  function buildPrismBlockHtml(m, scheme, zh, opts) {
    const isDark = scheme !== 'light';
    const neko = isHoloNeko(zh);
    const isOfflineMode = Boolean(m?.isOffline);
    const ctxPct = Math.max(0, Math.min(100, Number(m.current.contextPct) || 0));
    const ctxScale = (Math.max(ctxPct > 0 ? 3 : 0, ctxPct) / 100).toFixed(4);
    const cacheMode = opts?.cacheHitMode === 'latest' ? 'latest' : 'avg';
    const avgCachePct = Math.max(0, Math.min(100, Number(m.current.avgCacheHitPct ?? m.current.cacheHitPct ?? m.today.cacheHitPct) || 0));
    const latestCachePct = Math.max(0, Math.min(100, Number(m.current.latestCacheHitPct ?? avgCachePct) || 0));
    const cachePct = cacheMode === 'latest' ? latestCachePct : avgCachePct;
    const cacheModeLabel = cacheMode === 'latest'
      ? (zh ? '最新一轮' : 'Latest')
      : (zh ? '会话均值' : 'Session Avg');
    const usedTokens = Number(m.current.usedTokens) || 0;
    const contextLimit = Math.max(10_000, Number(m.current.contextLimit) || 500_000);
    const windowLimit = Math.max(contextLimit, Number(m.current.contextWindowLimit) || contextLimit);
    const compressAtTokens = Math.round(contextLimit * 0.85);
    const headroomTokens = Math.max(0, compressAtTokens - usedTokens);
    const isNearCompact = ctxPct >= 85;
    const bd = m.current.contextBreakdown || {};
    const cacheShare = Math.max(0, Math.min(100, Number(bd.cacheSharePct) || 0));
    const uncachedShare = Math.max(0, Math.min(100 - cacheShare, Number(bd.uncachedSharePct) || 0));
    const split = m.current.agentSplit || {};
    const mainTok = Number(split.mainTokens ?? m.current.sessionTotalTokens ?? 0);
    const subTok = Number(split.subagentTokens || 0);
    const subCnt = Number(split.subagentCount || 0);
    const combinedTok = Math.max(mainTok + subTok, Number(m.current.sessionTotalTokens || 0));
    const mainShare = combinedTok > 0 ? Math.round((mainTok / combinedTok) * 100) : 100;
    const subShare = Math.max(0, 100 - mainShare);
    const tm = m.thisMonth || {};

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

    const compactCount = Math.max(0, Number(m.current.compactionCount ?? m.current.checkpointSteps ?? 0));
    const headroomText = isNearCompact
      ? (neko
          ? ('快触及压缩线啦 · 已压 ' + compactCount + ' 次喵')
          : (zh ? ('接近压缩线 · 已压 ' + compactCount + ' 次') : ('Near compaction · ' + compactCount + 'x')))
      : (neko
          ? ('距 85% 压缩剩 ~' + formatCompactTokens(headroomTokens) + ' · 已压 ' + compactCount + ' 次')
          : (zh
              ? ('距 85% 压缩剩 ~' + formatCompactTokens(headroomTokens) + ' · 已压 ' + compactCount + ' 次')
              : ('~' + formatCompactTokens(headroomTokens) + ' to 85% · ' + compactCount + 'x')));

    return \`
      <div class="gk-holo-kicker">
        <span class="gk-holo-kicker-title"><span class="gk-holo-kicker-dot" style="background:\${cCtx};"></span>\${neko ? '猫脑记忆槽' : (zh ? '上下文健康度' : 'Context Health')}</span>
        <span class="gk-holo-act-tools">
          <span class="gk-holo-sub gk-holo-mono">\${formatCompactTokens(usedTokens)} / \${formatCompactTokens(windowLimit)}</span>
          <button type="button" class="gk-holo-inline-link gk-holo-inspect-btn" data-td-open-inspector="1" title="\${zh ? '打开 9 类上下文构成明细与单会话压缩曲线' : 'Open context composition & compaction curve'}">\${zh ? '构成透视 ↗' : 'Inspect ↗'}</button>
        </span>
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
        \${(cacheShare > 0 || uncachedShare > 0) ? \`
          <div class="gk-holo-ctx-comp" data-td-ctx-breakdown="1">
            <div class="gk-holo-split-bar" title="\${zh ? '当前上下文构成：缓存命中 vs 新增输入' : 'Context composition: Cached vs New'}">
              <span class="gk-holo-split-seg" style="width:\${cacheShare}%;background:var(--holo-emerald);"></span>
              <span class="gk-holo-split-seg" style="width:\${uncachedShare}%;background:var(--holo-cyan);"></span>
            </div>
            <div class="gk-holo-split-meta gk-holo-mono">
              <span>\${zh ? '缓存构成 ' : 'Cached '}<strong style="color:var(--holo-emerald);">\${cacheShare}%</strong></span>
              <span>\${zh ? '新增 ' : 'New '}<strong style="color:var(--holo-cyan);">\${uncachedShare}%</strong></span>
            </div>
          </div>
        \` : ''}
        <div class="gk-holo-agent-strip" data-td-agent-split="1">
          <div class="gk-holo-split-meta gk-holo-mono">
            <span>\${neko ? '主猫 ' : (zh ? '主代理 ' : 'Main ')}<strong style="color:var(--holo-cyan);">\${formatCompactTokens(mainTok)}</strong></span>
            <span>\${neko ? '小分队(' + subCnt + ') ' : (zh ? '子代理(' + subCnt + ') ' : 'Sub(' + subCnt + ') ')}<strong style="color:var(--holo-violet);">\${formatCompactTokens(subTok)}</strong></span>
          </div>
          <div class="gk-holo-split-bar" title="\${zh ? '主代理 vs 子代理 Token 拆分' : 'Main vs Subagent Token split'}">
            <span class="gk-holo-split-seg" style="width:\${mainShare}%;background:var(--holo-cyan);"></span>
            <span class="gk-holo-split-seg" style="width:\${subShare}%;background:var(--holo-violet);"></span>
          </div>
        </div>
        <div class="gk-holo-ledger-4" data-td-token-ledger="1">
          <div class="gk-holo-ledger-cell" data-td-ledger-item="cache-read">
            <span class="gk-holo-speed-k">\${zh ? '缓存读取' : 'Cache Rd'}</span>
            <span class="gk-holo-speed-v" style="color:var(--holo-emerald);">\${formatCompactTokens(m.current.cacheReadTokens || 0)}</span>
          </div>
          <div class="gk-holo-ledger-cell" data-td-ledger-item="cache-write">
            <span class="gk-holo-speed-k">\${zh ? '缓存写入' : 'Cache Wr'}</span>
            <span class="gk-holo-speed-v" style="color:var(--holo-violet);">\${formatCompactTokens(m.current.cacheWriteTokens || 0)}</span>
          </div>
          <div class="gk-holo-ledger-cell" data-td-ledger-item="uncached">
            <span class="gk-holo-speed-k">\${zh ? '未缓存输入' : 'Uncached'}</span>
            <span class="gk-holo-speed-v" style="color:var(--holo-cyan);">\${formatCompactTokens(m.current.inputTokens || 0)}</span>
          </div>
          <div class="gk-holo-ledger-cell" data-td-ledger-item="output">
            <span class="gk-holo-speed-k">\${zh ? '输出' : 'Output'}</span>
            <span class="gk-holo-speed-v" style="color:var(--holo-amber);">\${formatCompactTokens(m.current.outputTokens || 0)}</span>
          </div>
        </div>
        <div class="gk-holo-ctx-grid">
          <button type="button" class="gk-holo-ctx-stat gk-holo-cache-toggle" data-td-cache-mode-toggle="1" data-cache-mode="\${cacheMode}" title="\${zh ? '点击切换：会话均值 / 最新一轮缓存命中率' : 'Click to toggle Session Avg / Latest Turn'}">
            <span class="gk-holo-sub gk-holo-cache-head">\${neko ? '缓存折射率' : (zh ? '缓存命中率' : 'Cache Hit')} <span class="gk-holo-cache-mode-pill">\${cacheModeLabel}</span></span>
            <div class="gk-holo-ctx-stat-row">
              <span class="gk-holo-num-md" data-td-cache-val="1" style="color:var(--holo-emerald);">\${cachePct}%</span>
              <span class="gk-holo-sub gk-holo-mono">\${neko ? '本月 ' : (zh ? '本月 ' : 'Mo ')}\${formatCompactTokens(tm.totalTokens || m.today.totalTokens || 0)}</span>
            </div>
          </button>
          <div class="gk-holo-ctx-stat is-throughput">
            <span class="gk-holo-sub">\${neko ? '今日干饭' : (zh ? '今日吞吐' : 'Today Total')}</span>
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
    const neko = isHoloNeko(zh);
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
          <div class="gk-holo-spec-val">\${r.turns}\${zh ? '轮' : 't'} · \${r.sharePct}%</div>
        </div>
      \`;
    }).join('');

    return \`
      <div class="gk-holo-kicker">
        <span class="gk-holo-kicker-title"><span class="gk-holo-kicker-dot" style="background:var(--holo-violet);"></span>\${neko ? '5 哈基米光谱' : (zh ? '5 角色光谱' : '5-Role Spectrum')}</span>
        \${m.mvpRole ? \`<span class="gk-holo-sub" style="color:var(--holo-amber);font-weight:700;">★ MVP \${escapeHtml(zh ? m.mvpRole.name : m.mvpRole.en)}</span>\` : ''}
      </div>
      <div class="gk-holo-spec-list">\${rolesHtml}</div>
    \`;
  }

  function normalizeActivityRange(rawRange) {
    return rawRange === 'week' || rawRange === 'quarter' ? rawRange : 'month';
  }

  function formatShortMd(dateStr) {
    const parts = String(dateStr || '').split('-');
    if (parts.length === 3) return Number(parts[1]) + '/' + Number(parts[2]);
    return String(dateStr || '');
  }

  function formatWeekdayLabel(dateStr, isToday, zh) {
    if (isToday) return zh ? '今' : 'Now';
    const d = new Date(String(dateStr || '') + 'T00:00:00');
    if (Number.isNaN(d.getTime())) return '';
    const mapZh = ['日', '一', '二', '三', '四', '五', '六'];
    const mapEn = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
    return (zh ? mapZh : mapEn)[d.getDay()] || '';
  }

  function buildNebulaTerrainHtml(m, scheme, mode, rangeInput, zh) {
    const isDark = scheme !== 'light';
    const isOfflineMode = Boolean(m?.isOffline);
    const range = normalizeActivityRange(rangeInput);
    const allCells = Array.isArray(m.heatmap18w) ? m.heatmap18w : [];
    const dayCount = range === 'week' ? 7 : (range === 'quarter' ? 91 : 30);
    const cells = allCells.slice(-dayCount);

    let sumTokens = 0;
    let activeDays = 0;
    let peakTokens = 0;
    for (let i = 0; i < cells.length; i += 1) {
      const tk = Math.max(0, Number(cells[i]?.tokens) || 0);
      sumTokens += tk;
      if (tk > peakTokens) peakTokens = tk;
      if (tk > 0 || (Number(cells[i]?.turns) || 0) > 0) activeDays += 1;
    }

    const colorForLevel = (lv) => {
      if (lv <= 0) return isDark ? 'rgba(148,163,184,0.22)' : 'rgba(15,23,42,0.13)';
      if (isOfflineMode) return ['#FCD34D', '#FBBF24', '#F59E0B', '#D97706'][lv - 1];
      return isDark
        ? ['#38BDF8', '#818CF8', '#C084FC', '#FDE047'][lv - 1]
        : ['#0284C7', '#4F46E5', '#9333EA', '#D97706'][lv - 1];
    };

    const rangeLabel = range === 'week'
      ? (zh ? '近7天' : '7d')
      : (range === 'quarter' ? (zh ? '近3月' : '90d') : (zh ? '近30天' : '30d'));
    const summaryHtml = \`
      <div class="gk-holo-act-summary gk-holo-mono">
        <span>\${rangeLabel}\${zh ? '累计 ' : ' Total '}<strong style="color:var(--holo-ink);">\${formatCompactTokens(sumTokens)}</strong></span>
        <span>\${zh ? '活跃 ' : 'Active '}\${activeDays}/\${cells.length}\${zh ? '天' : 'd'}</span>
        \${peakTokens > 0 ? \`<span>\${zh ? '峰值 ' : 'Peak '}\${formatCompactTokens(peakTokens)}/\${zh ? '日' : 'd'}</span>\` : ''}
      </div>
    \`;

    const maxTok = Math.max(1, peakTokens);

    const formatBarCompact = (val) => {
      const n = Math.max(0, Number(val) || 0);
      if (n >= 1_000_000_000) return (n >= 10_000_000_000 ? Math.round(n / 1_000_000_000) : Number((n / 1_000_000_000).toFixed(1))) + 'B';
      if (n >= 1_000_000) return (n >= 10_000_000 ? Math.round(n / 1_000_000) : Number((n / 1_000_000).toFixed(1))) + 'M';
      if (n >= 1_000) return (n >= 10_000 ? Math.round(n / 1_000) : Number((n / 1_000).toFixed(1))) + 'K';
      return String(Math.round(n));
    };

    // 1. 周视图（近 7 天）：7 根高清能量柱 + 顶部数值 + 底部星期
    if (range === 'week') {
      const barsHtml = cells.map((c, idx) => {
        const tk = Math.max(0, Number(c.tokens) || 0);
        const lv = Math.max(0, Math.min(4, Number(c.level) || 0));
        const pct = tk > 0 ? Math.max(16, Math.round((tk / maxTok) * 100)) : 6;
        const isToday = idx === cells.length - 1;
        const col = colorForLevel(tk > 0 ? Math.max(1, lv) : 0);
        return \`
          <div class="gk-holo-wbar-col\${isToday ? ' is-today' : ''}" data-td-star-date="\${escapeHtml(c.date)}" data-td-star-tok="\${tk}" data-td-star-turns="\${c.turns}" data-td-star-cache="\${c.cacheHitPct}" data-td-star-lv="\${lv}">
            <span class="gk-holo-wbar-val gk-holo-mono">\${tk > 0 ? formatBarCompact(tk) : '—'}</span>
            <span class="gk-holo-wbar-track">
              <span class="gk-holo-wbar-fill\${tk > 0 ? ' is-lit' : ''}" style="height:\${pct}%;background:\${col};"></span>
            </span>
            <span class="gk-holo-wbar-day">\${escapeHtml(formatWeekdayLabel(c.date, isToday, zh))}</span>
          </div>
        \`;
      }).join('');
      return \`\${summaryHtml}<div class="gk-holo-week-bars" data-act-view="week">\${barsHtml}</div>\`;
    }

    // 2. 月视图（近 30 天 · 默认）：30 根紧凑全息频谱能量柱 + 首/中/今日期标尺 + 热度图例
    if (range === 'month') {
      const barsHtml = cells.map((c, idx) => {
        const tk = Math.max(0, Number(c.tokens) || 0);
        const lv = Math.max(0, Math.min(4, Number(c.level) || 0));
        const pct = tk > 0 ? Math.max(15, Math.round((tk / maxTok) * 100)) : 6;
        const isToday = idx === cells.length - 1;
        const col = colorForLevel(tk > 0 ? Math.max(1, lv) : 0);
        return \`
          <span class="gk-holo-mbar-col\${isToday ? ' is-today' : ''}" data-td-star-date="\${escapeHtml(c.date)}" data-td-star-tok="\${tk}" data-td-star-turns="\${c.turns}" data-td-star-cache="\${c.cacheHitPct}" data-td-star-lv="\${lv}">
            <span class="gk-holo-mbar-fill\${tk > 0 ? ' is-lit' : ''}" style="height:\${pct}%;background:\${col};"></span>
          </span>
        \`;
      }).join('');
      const firstDate = formatShortMd(cells[0]?.date || '');
      const midDate = formatShortMd(cells[Math.floor(cells.length / 2)]?.date || '');
      return \`
        \${summaryHtml}
        <div class="gk-holo-month-stage" data-act-view="month">
          <div class="gk-holo-month-bars">\${barsHtml}</div>
          <div class="gk-holo-act-axis gk-holo-mono">
            <span>\${escapeHtml(firstDate)}</span>
            <span>\${escapeHtml(midDate)}</span>
            <span>\${zh ? '今日' : 'Today'}</span>
            <span class="gk-holo-act-legend">\${zh ? '低' : 'Lo'}<i style="background:\${colorForLevel(1)};"></i><i style="background:\${colorForLevel(2)};"></i><i style="background:\${colorForLevel(3)};"></i><i style="background:\${colorForLevel(4)};"></i>\${zh ? '高' : 'Hi'}</span>
          </div>
        </div>
      \`;
    }

    // 3. 3 月视图（近 91 天 = 13 周）：13 列 × 7 行紧凑星阵热力图 + 月份标尺 + 热度图例
    const cols = [];
    const isCloud = mode === 'nebula';
    const weekCols = Math.ceil(cells.length / 7);
    const monthMarks = [];
    let lastMonthTag = '';
    for (let w = 0; w < weekCols; w += 1) {
      const slice = cells.slice(w * 7, w * 7 + 7);
      const firstInCol = slice[0]?.date || '';
      const mParts = firstInCol.split('-');
      const mTag = mParts.length >= 2 ? (Number(mParts[1]) + (zh ? '月' : 'm')) : '';
      if (mTag && mTag !== lastMonthTag) {
        monthMarks.push(mTag);
        lastMonthTag = mTag;
      }
      const colNodes = slice.map((c) => {
        const lv = Math.max(0, Math.min(4, Number(c.level) || 0));
        const sz = [3.6, 5.2, 7, 8.8, 10.6][lv];
        const col = colorForLevel(lv);
        const starSvg = lv >= 2
          ? \`<svg width="12" height="12" viewBox="0 0 14 14" aria-hidden="true"><path d="M7 \${(7 - sz / 2).toFixed(1)} L\${(7 + sz * 0.18).toFixed(1)} \${(7 - sz * 0.18).toFixed(1)} L\${(7 + sz / 2).toFixed(1)} 7 L\${(7 + sz * 0.18).toFixed(1)} \${(7 + sz * 0.18).toFixed(1)} L7 \${(7 + sz / 2).toFixed(1)} L\${(7 - sz * 0.18).toFixed(1)} \${(7 + sz * 0.18).toFixed(1)} L\${(7 - sz / 2).toFixed(1)} 7 L\${(7 - sz * 0.18).toFixed(1)} \${(7 - sz * 0.18).toFixed(1)} Z" fill="\${col}" /></svg>\`
          : \`<span style="width:\${sz}px;height:\${sz}px;border-radius:999px;background:\${col};display:block;"></span>\`;

        if (isCloud) {
          return \`<span class="gk-hn-node" data-td-star-date="\${escapeHtml(c.date)}" data-td-star-tok="\${c.tokens}" data-td-star-turns="\${c.turns}" data-td-star-cache="\${c.cacheHitPct}" data-td-star-lv="\${lv}">\${starSvg}</span>\`;
        }
        return \`<span class="gk-holo-star-node" data-td-star-date="\${escapeHtml(c.date)}" data-td-star-tok="\${c.tokens}" data-td-star-turns="\${c.turns}" data-td-star-cache="\${c.cacheHitPct}" data-td-star-lv="\${lv}">\${starSvg}</span>\`;
      }).join('');
      cols.push(\`<div class="\${isCloud ? 'gk-hn-cloud-col' : 'gk-holo-terrain-col'}">\${colNodes}</div>\`);
    }

    const axisHtml = \`
      <div class="gk-holo-act-axis gk-holo-mono">
        <span>\${escapeHtml(monthMarks.slice(0, 4).join(' · '))}</span>
        <span class="gk-holo-act-legend">\${zh ? '低' : 'Lo'}<i style="background:\${colorForLevel(1)};"></i><i style="background:\${colorForLevel(2)};"></i><i style="background:\${colorForLevel(3)};"></i><i style="background:\${colorForLevel(4)};"></i>\${zh ? '高' : 'Hi'}</span>
      </div>
    \`;

    if (isCloud) {
      return \`\${summaryHtml}<div class="gk-hn-cloud" data-act-view="quarter">\${cols.join('')}</div>\${axisHtml}\`;
    }
    return \`\${summaryHtml}<div class="gk-holo-terrain-stage" data-act-view="quarter"><div class="gk-holo-terrain-plane is-quarter">\${cols.join('')}</div>\${axisHtml}</div>\`;
  }

  function buildActivityRangeTabsHtml(activeRange, zh) {
    const cur = normalizeActivityRange(activeRange);
    const items = [
      { id: 'week', label: zh ? '周' : '7D', title: zh ? '悬停切换：近 7 天每日能量柱' : 'Hover: 7-day bars' },
      { id: 'month', label: zh ? '月' : '30D', title: zh ? '悬停切换：近 30 天用量频谱' : 'Hover: 30-day spectrum' },
      { id: 'quarter', label: zh ? '3月' : '3M', title: zh ? '悬停切换：近 3 个月活跃星阵' : 'Hover: 3-month starfield' },
    ];
    return \`<span class="gk-holo-range-tabs" role="tablist" aria-label="\${zh ? '活跃周期切换' : 'Activity range'}">\${items.map((it) => (
      \`<button type="button" role="tab" aria-selected="\${cur === it.id ? 'true' : 'false'}" class="gk-holo-rtab\${cur === it.id ? ' is-on' : ''}" data-td-act-range="\${it.id}" title="\${escapeHtml(it.title)}">\${it.label}</button>\`
    )).join('')}</span>\`;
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

    return '';
  }

  function buildHoloFooterHtml(m, state, zh) {
    const neko = isHoloNeko(zh);
    const prefs = typeof normalizeRibbonSegmentPrefs === 'function'
      ? normalizeRibbonSegmentPrefs(state?.ribbonPrefs)
      : { speed: true, tokens: true, quota: true, context: true };
    const enabledCount = ['speed', 'tokens', 'quota', 'context'].filter((k) => prefs[k] !== false).length;
    const gearOpen = Boolean(state?.ribbonGearOpen);
    const sessUsd = Number(m?.current?.estimatedUsd) || 0;
    const usdTxt = sessUsd > 0 ? (' · ~$' + (sessUsd < 0.01 ? sessUsd.toFixed(4) : sessUsd.toFixed(2))) : '';
    const modelShort = String(m?.current?.model || 'gemini-4-neon');

    const segItems = [
      { key: 'speed', label: zh ? '速度' : 'Speed' },
      { key: 'tokens', label: zh ? '用量缓存' : 'Tokens & Cache' },
      { key: 'quota', label: zh ? '额度' : 'Quota' },
      { key: 'context', label: zh ? '上下文' : 'Context' },
    ];
    const popHtml = gearOpen ? \`
      <div class="gk-holo-gear-pop" data-td-ribbon-popover="1" role="dialog" aria-label="\${zh ? '条形显示卡显隐设置' : 'Status ribbon visibility'}">
        <div class="gk-holo-gear-pop-head">
          <span>\${zh ? '条形显示卡项' : 'Ribbon Segments'}</span>
          <span class="gk-holo-sub">\${zh ? '至少留 1 项' : 'Min 1'}</span>
        </div>
        <div class="gk-holo-gear-opts">
          \${segItems.map((it) => {
            const isOn = prefs[it.key] !== false;
            const lockedLast = isOn && enabledCount <= 1;
            return \`<button type="button" class="gk-holo-gear-opt\${isOn ? ' is-on' : ''}\${lockedLast ? ' is-locked' : ''}" data-td-ribbon-seg-toggle="\${it.key}" aria-pressed="\${isOn ? 'true' : 'false'}"\${lockedLast ? ' aria-disabled="true"' : ''}><span class="gk-holo-gear-chk">\${isOn ? '✓' : '○'}</span><span>\${escapeHtml(it.label)}</span></button>\`;
          }).join('')}
        </div>
      </div>
    \` : '';

    return \`
      <div class="gk-holo-foot-bar" data-td-panel-footer="1">
        <span class="gk-holo-sub gk-holo-mono gk-holo-foot-meta">\${escapeHtml(modelShort)}\${escapeHtml(usdTxt)}</span>
        <div class="gk-holo-foot-actions">
          <button type="button" class="gk-holo-inline-link" data-td-open-archive="1">\${neko ? '算力档案 ↗' : (zh ? '档案馆 ↗' : 'Archive ↗')}</button>
          <div class="gk-holo-gear-wrap">
            \${popHtml}
            <button type="button" class="gk-holo-gear-btn\${gearOpen ? ' is-open' : ''}" data-td-ribbon-gear="1" aria-expanded="\${gearOpen ? 'true' : 'false'}" title="\${zh ? '配置条形显示卡单项显隐' : 'Configure ribbon segments'}">⚙ \${zh ? '显示卡' : 'Ribbon'}</button>
          </div>
        </div>
      </div>
    \`;
  }

  function buildHoloLoadingHtml(scheme, zh) {
    const neko = isHoloNeko(zh);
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
        <div class="gk-holo-sub">\${neko ? '猫耳激光扫频显影中喵…' : (zh ? '相干激光扫频显影中…' : 'Coherent laser frequency sweep…')}</div>
      </div>
    \`;
  }

  /* ==================== 4. 范式 ① holo-cone（微曲带鱼屏全息显示器 + 3 列数据舱 + 破框立绘台） ==================== */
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
    const dMain = isTop ? 'M 10 2 Q 500 10 990 2' : 'M 10 10 Q 500 2 990 10';
    const dSub = isTop ? 'M 90 4.5 Q 500 11 910 4.5' : 'M 90 7.5 Q 500 1 910 7.5';
    const cy = isTop ? 6.0 : 6.0;
    const tickY1 = isTop ? 4.0 : 8.0;
    const tickY2 = isTop ? 8.2 : 3.8;
    const endY = isTop ? 2 : 10;
    return \`<svg class="gk-hc-curve-arc-svg" viewBox="0 0 1000 12" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="\${gid}" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="\${pal[0]}" stop-opacity="0" />
          <stop offset="12%" stop-color="\${pal[0]}" stop-opacity="0.72" />
          <stop offset="50%" stop-color="\${pal[1]}" stop-opacity="0.90" />
          <stop offset="88%" stop-color="\${pal[2]}" stop-opacity="0.70" />
          <stop offset="100%" stop-color="\${pal[2]}" stop-opacity="0" />
        </linearGradient>
      </defs>
      <path d="\${dMain}" fill="none" stroke="url(#\${gid})" stroke-width="1" stroke-linecap="round" />
      <path d="\${dSub}" fill="none" stroke="url(#\${gid})" stroke-width="0.65" stroke-dasharray="4 6" opacity="0.45" />
      <line x1="472" y1="\${tickY1}" x2="472" y2="\${tickY2}" stroke="\${pal[0]}" stroke-width="0.9" opacity="0.68" />
      <line x1="486" y1="\${tickY1}" x2="486" y2="\${tickY2}" stroke="\${pal[1]}" stroke-width="0.9" opacity="0.80" />
      <line x1="514" y1="\${tickY1}" x2="514" y2="\${tickY2}" stroke="\${pal[1]}" stroke-width="0.9" opacity="0.80" />
      <line x1="528" y1="\${tickY1}" x2="528" y2="\${tickY2}" stroke="\${pal[2]}" stroke-width="0.9" opacity="0.68" />
      <polygon points="500,\${(cy - 2.2).toFixed(1)} 503,\${cy.toFixed(1)} 500,\${(cy + 2.2).toFixed(1)} 497,\${cy.toFixed(1)}" fill="\${pal[1]}" />
      <circle cx="500" cy="\${cy.toFixed(1)}" r="1" fill="#FFFFFF" />
      <circle cx="22" cy="\${endY}" r="1.2" fill="\${pal[0]}" opacity="0.55" />
      <circle cx="978" cy="\${endY}" r="1.2" fill="\${pal[2]}" opacity="0.55" />
    </svg>\`;
  }

  function buildHolo3dStageHtml(m, state, zh) {
    if (state.pureOptics || !state.spriteUrl) return '';
    const curRoleMeta = ROLE_META[m.current.role] || ROLE_META.neon;
    const roleLabel = zh ? curRoleMeta.name : curRoleMeta.en;
    const hideTip = zh
      ? '切换为纯光学模式（隐藏全息星轨像）'
      : 'Switch to pure optics (hide holographic figure)';
    return \`
      <div class="gk-holo-3d-aura" aria-hidden="true"></div>
      <div class="gk-holo-3d-pop">
        <img class="gk-holo-3d-img" src="\${escapeHtml(state.spriteUrl)}" alt="" draggable="false" onerror="var s=this.closest('.gk-holo-3d-stage');if(s)s.classList.add('is-broken');var d=this.closest('.gk-hc-deck');if(d)d.classList.remove('has-3d-stage');" />
        <span class="gk-holo-3d-scanline" aria-hidden="true"></span>
      </div>
      <div class="gk-holo-3d-pedestal" aria-hidden="true">
        <span class="gk-holo-3d-pedestal-ring"></span>
      </div>
      <div class="gk-holo-3d-controls">
        <span class="gk-holo-3d-badge" style="color:\${curRoleMeta.c1};">✦ \${escapeHtml(roleLabel)} · \${escapeHtml(curRoleMeta.symbol)}</span>
        <button type="button" class="gk-holo-3d-hide-btn" data-td-pure-optics="1" title="\${hideTip}" aria-label="\${hideTip}">◌</button>
      </div>
    \`;
  }

  function buildHoloConeTerrainZoneHtml(m, scheme, zh, activeRange) {
    const neko = isHoloNeko(zh);
    return \`
      <div class="gk-holo-kicker" style="margin-bottom:5px;">
        <span class="gk-holo-kicker-title"><span class="gk-holo-kicker-dot" style="background:var(--holo-cyan);"></span>\${neko ? '每日猫爪活跃' : (zh ? '每日用量活跃' : 'Daily Usage')}</span>
        <span class="gk-holo-act-tools">
          \${buildActivityRangeTabsHtml(activeRange, zh)}
          <button type="button" class="gk-holo-inline-link" data-td-open-archive="1" title="\${zh ? '打开 Sidecar 完整星穹档案馆' : 'Open full Astral Archive in Sidecar'}">\${neko ? '星穹档案 ↗' : (zh ? '档案 ↗' : 'Archive ↗')}</button>
        </span>
      </div>
      \${buildNebulaTerrainHtml(m, scheme, 'cone', activeRange, zh)}
    \`;
  }

  function renderHoloConeHtml(m, scheme, state, zh) {
    const has3d = Boolean(!state.pureOptics && state.spriteUrl);
    const curRoleMeta = ROLE_META[m.current.role] || ROLE_META.neon;
    const actRange = normalizeActivityRange(state.activityRange);
    return \`
      <div class="gk-hc-stage">
        <canvas class="gk-holo-cone-canvas" aria-hidden="true"></canvas>
        <div class="gk-hc-layers">
          <div class="gk-hc-curved-grid" aria-hidden="true"></div>
          <div class="gk-hc-curve-arc-top" data-hc-slot="arc-top" aria-hidden="true">\${buildHoloCurveArcSvg('top', m, scheme)}</div>
          <div class="gk-hc-deck\${has3d ? ' has-3d-stage' : ''}" data-hc-deck="1">
            <div class="gk-hc-wing-left">
              <div class="gk-hc-zone" data-hc-slot="quota">\${buildQuotaBlockHtml(m, scheme, zh, 96)}</div>
              <div class="gk-hc-zone" data-hc-slot="roles">\${buildRoleSpectrumHtml(m, scheme, zh)}</div>
            </div>
            <div class="gk-hc-wing-center">
              <div class="gk-hc-zone gk-hc-zone-full" data-hc-slot="prism">\${buildPrismBlockHtml(m, scheme, zh, state)}</div>
            </div>
            <div class="gk-hc-wing-right">
              <div class="gk-hc-zone" data-hc-slot="velocity">\${buildVelocityChartHtml(m, scheme, zh, state?.velUnit)}</div>
              <div class="gk-hc-zone" data-hc-slot="terrain">\${buildHoloConeTerrainZoneHtml(m, scheme, zh, actRange)}</div>
            </div>
            <div class="gk-holo-3d-stage\${has3d ? '' : ' is-empty'}" data-hc-slot="stage3d" style="--ha-c1:\${curRoleMeta.c1};--ha-c2:\${curRoleMeta.c2};">\${buildHolo3dStageHtml(m, state, zh)}</div>
          </div>
          <div class="gk-hc-curve-arc-bot" data-hc-slot="arc-bot" aria-hidden="true">\${buildHoloCurveArcSvg('bot', m, scheme)}</div>
          <button type="button" class="gk-holo-3d-restore-btn" data-td-pure-optics="1" title="\${zh ? '唤回星轨全息像' : 'Restore holographic figure'}">✦ \${zh ? '星轨全息' : 'Holo Figure'}</button>
        </div>
      </div>
    \`;
  }

  /* ==================== 5. 范式 ② holo-prism（佩珀尔全息四面晶棱锥） ==================== */
  function buildPrismFacetHtml(idx, m, scheme, state, zh) {
    const curRoleMeta = ROLE_META[m.current.role] || ROLE_META.neon;
    const actRange = normalizeActivityRange(state.activityRange);
    if (idx === 0) return \`\${buildQuotaBlockHtml(m, scheme, zh, 112)}<div style="margin-top:8px;">\${buildVelocityChartHtml(m, scheme, zh, state?.velUnit)}</div>\`;
    if (idx === 1) {
      return \`\${buildPrismBlockHtml(m, scheme, zh, state)}<div class="gk-holo-sub" style="margin-top:8px;"><strong style="color:\${curRoleMeta.c1};">\${escapeHtml(curRoleMeta.name)}</strong> · \${escapeHtml(m.commentary)}</div>\`;
    }
    if (idx === 2) {
      const neko = isHoloNeko(zh);
      return \`
        <div class="gk-holo-kicker" style="margin-bottom:5px;">
          <span class="gk-holo-kicker-title"><span class="gk-holo-kicker-dot"></span>\${neko ? '每日猫爪活跃' : (zh ? '每日用量活跃' : 'Daily Usage')}</span>
          <span class="gk-holo-act-tools">
            \${buildActivityRangeTabsHtml(actRange, zh)}
            <button type="button" class="gk-holo-inline-link" data-td-open-archive="1">\${neko ? '星穹档案 ↗' : (zh ? '档案 ↗' : 'Archive ↗')}</button>
          </span>
        </div>
        \${buildNebulaTerrainHtml(m, scheme, 'prism', actRange, zh)}
      \`;
    }
    const ghostMini = (!state.pureOptics && state.spriteUrl)
      ? \`<div class="gk-holo-ghost-wrap" style="position:absolute;right:8px;bottom:6px;pointer-events:none;opacity:0.42;"><img class="gk-holo-ghost-img" style="width:66px;height:99px;" src="\${escapeHtml(state.spriteUrl)}" alt="" draggable="false" onerror="this.style.display='none'" /></div>\`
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

    const neko = isHoloNeko(zh);
    const facetLabels = neko
      ? ['猫粮与猫速', '猫脑与缓存', '猫爪活跃', '5 哈基米光谱']
      : (zh
          ? ['配额与速率', '上下文与缓存', '每日活跃', '5 角色光谱']
          : ['Quota & Speed', 'Context & Cache', 'Daily Usage', '5-Role Spectrum']);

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
    const neko = isHoloNeko(zh);
    const q = m.quota || {};
    const synced = Boolean(q.synced && q.effectiveRemainingPct !== null);
    const isStale = Boolean(synced && q.stale);
    const hasOrchPool = Boolean(q.groups && q.groups.orchestrator && q.groups.orchestrator.synced);
    const qGroups = hasOrchPool ? ['gemini', 'claude_gpt', 'orchestrator'] : ['gemini', 'claude_gpt'];
    const groupTabsHtml = qGroups.map((g) => (
      \`<button type="button" class="gk-holo-gtab\${q.activeGroup === g ? ' is-on' : ''}" data-td-qgroup="\${g}">\${escapeHtml(getGroupLabel(g, zh))}</button>\`
    )).join('');
    const fhVal = synced && q.fiveHourRemainingPct !== null ? (q.fiveHourRemainingPct + '%') : (zh ? '待同步' : 'Sync');
    const wkVal = synced && q.weeklyRemainingPct !== null ? (q.weeklyRemainingPct + '%') : (zh ? '待同步' : 'Sync');

    return \`
      <div class="gk-holo-gtabs">\${groupTabsHtml}</div>
      \${buildInterferenceQuotaSvg(m, scheme, 128, zh)}
      <div class="gk-holo-sub gk-holo-mono" style="display:flex;gap:12px;align-items:center;">
        <span>5h <strong style="color:\${synced ? 'var(--holo-cyan)' : 'var(--holo-ink-dim)'};">\${fhVal}</strong></span>
        <span>\${neko ? '本周' : (zh ? '周池' : 'Weekly')} <strong style="color:\${synced ? 'var(--holo-violet)' : 'var(--holo-ink-dim)'};">\${wkVal}</strong></span>
      </div>
      \${(!synced || isStale) ? \`
        <button type="button" class="gk-holo-sync-cta" data-td-sync-quota="1" style="padding:5px 10px;font-size:11px;">
          \${syncingQuota
            ? (neko ? '⚡ 嗅探中…' : (zh ? '⚡ 扫描中…' : '⚡ Syncing…'))
            : (isStale
                ? (neko ? '↻ 刷新过期猫粮' : (zh ? '↻ 刷新过期配额' : '↻ Refresh Stale'))
                : (neko ? '⚡ 一键同步官方猫粮' : (zh ? '⚡ 一键同步官方配额' : '⚡ Sync Official Quota')))}
        </button>
      \` : ''}
    \`;
  }

  function renderHoloNebulaHtml(m, scheme, state, zh) {
    const neko = isHoloNeko(zh);
    const actRange = normalizeActivityRange(state.activityRange);
    return \`
      <div class="gk-hn-stage">
        <svg class="gk-hn-tether-svg" aria-hidden="true">
          <line class="gk-hn-tether-line" x1="0" y1="0" x2="0" y2="0" />
          <circle class="gk-hn-tether-ring" cx="0" cy="0" r="8.5" />
        </svg>
        <div class="gk-hn-upper">
          <div class="gk-hn-wing-left" data-hn-slot="left">
            \${buildPrismBlockHtml(m, scheme, zh, state)}
          </div>
          <div class="gk-hn-center" data-hn-slot="center">
            \${buildNebulaCenterHtml(m, scheme, zh)}
          </div>
          <div class="gk-hn-wing-right" data-hn-slot="right">
            \${buildRoleSpectrumHtml(m, scheme, zh)}
          </div>
        </div>
        <div class="gk-hn-field-wrap">
          <div class="gk-hn-field-head" data-hn-slot="cloud-head">
            <span class="gk-holo-kicker" style="margin:0;"><span class="gk-holo-kicker-title"><span class="gk-holo-kicker-dot"></span>\${neko ? '每日猫爪活跃' : (zh ? '每日用量活跃' : 'Daily Usage')}</span></span>
            <span class="gk-holo-act-tools">
              \${buildActivityRangeTabsHtml(actRange, zh)}
              <button type="button" class="gk-holo-inline-link" data-td-open-archive="1">\${neko ? '星穹档案 ↗' : (zh ? '档案 ↗' : 'Archive ↗')}</button>
            </span>
          </div>
          <div data-hn-slot="cloud">\${buildNebulaTerrainHtml(m, scheme, 'nebula', actRange, zh)}</div>
        </div>
      </div>
    \`;
  }

  /* ==================== 7. 锁相微缩浮标 (Pin) 渲染与耗时格式化 ==================== */
  function formatMsSec(ms) {
    const n = Number(ms);
    if (!Number.isFinite(n) || n <= 0) return '—';
    if (n < 1000) return Math.round(n) + 'ms';
    if (n < 60_000) return Number((n / 1000).toFixed(1)) + 's';
    return formatDurationShort(n);
  }

  function renderHoloPinBeaconHtml(m, scheme, zh) {
    const neko = isHoloNeko(zh);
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
      <button type="button" class="gk-pin-close" data-td-pin-close="1" title="\${neko ? '解除锁相喵' : (zh ? '解除锁相' : 'Unpin')}">✕</button>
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
    let cachedGradSig = '';
    let cachedGrads = null;
    const FRAME_MIN_INTERVAL_MS = 32; // ~30fps 限帧，肉眼顺滑且将 GPU 合成开销减半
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
      const coreAx = ax + (bx - ax) * 0.22;
      const coreAy = ay + (by - ay) * 0.22;
      const coreBx = ax + (bx - ax) * 0.78;
      const coreBy = ay + (by - ay) * 0.78;

      // 渐变对象按几何/角色/主题签名缓存，避免每帧重复 createLinearGradient/createRadialGradient
      const gradSig = [Math.round(sx), Math.round(sy), Math.round(ax), Math.round(ay), Math.round(bx), Math.round(by), Math.round(cx), Math.round(cy), scheme, role, offline ? 1 : 0, streaming ? 1 : 0].join(':');
      if (gradSig !== cachedGradSig || !cachedGrads) {
        cachedGradSig = gradSig;
        const makeLaserGrad = (tx, ty, col) => {
          const lg = g.createLinearGradient(sx, sy, tx, ty);
          lg.addColorStop(0, col);
          lg.addColorStop(0.68, col);
          lg.addColorStop(1, 'rgba(56,189,248,0)');
          return lg;
        };
        const coneGrad = g.createLinearGradient(sx, sy, mx, my);
        coneGrad.addColorStop(0, pal.c0);
        coneGrad.addColorStop(0.45, pal.c1);
        coneGrad.addColorStop(1, pal.c2);

        const coreGrad = g.createLinearGradient(sx, sy, mx, my);
        coreGrad.addColorStop(0, scheme === 'light' ? 'rgba(14,165,233,0.34)' : 'rgba(125,211,252,0.44)');
        coreGrad.addColorStop(0.42, scheme === 'light' ? 'rgba(99,102,241,0.14)' : 'rgba(167,139,250,0.20)');
        coreGrad.addColorStop(1, 'rgba(56,189,248,0)');

        const bloom = g.createRadialGradient(sx, sy, 1, sx, sy, 30);
        bloom.addColorStop(0, scheme === 'light' ? 'rgba(255,255,255,0.96)' : 'rgba(240,249,255,0.96)');
        bloom.addColorStop(0.28, pal.c0);
        bloom.addColorStop(1, 'rgba(56,189,248,0)');

        const flareGrad = g.createLinearGradient(sx - 34, sy, sx + 34, sy);
        flareGrad.addColorStop(0, 'rgba(56,189,248,0)');
        flareGrad.addColorStop(0.5, scheme === 'light' ? 'rgba(14,165,233,0.62)' : 'rgba(224,242,254,0.78)');
        flareGrad.addColorStop(1, 'rgba(167,139,250,0)');

        cachedGrads = {
          coneGrad,
          coreGrad,
          bloom,
          flareGrad,
          lasers: [
            { tx: ax, ty: ay, grad: makeLaserGrad(ax, ay, pal.rayA), lw: 1.5 },
            { tx: bx, ty: by, grad: makeLaserGrad(bx, by, pal.rayB), lw: 1.35 },
            { tx: cx, ty: cy, grad: makeLaserGrad(cx, cy, pal.rayC), lw: 0.95 },
            { tx: ax + (bx - ax) * 0.28, ty: ay + (by - ay) * 0.28, grad: makeLaserGrad(ax + (bx - ax) * 0.28, ay + (by - ay) * 0.28, pal.rayC), lw: 0.75 },
            { tx: ax + (bx - ax) * 0.72, ty: ay + (by - ay) * 0.72, grad: makeLaserGrad(ax + (bx - ax) * 0.72, ay + (by - ay) * 0.72, pal.rayC), lw: 0.75 },
          ],
        };
      }

      // 1. 双层离轴体积光雾锥（外层宽幅柔和体积雾 + 内层高亮聚束光核）
      g.fillStyle = cachedGrads.coneGrad;
      g.beginPath();
      g.moveTo(perf.snapPixel(sx), perf.snapPixel(sy));
      g.lineTo(perf.snapPixel(ax), perf.snapPixel(ay));
      g.lineTo(perf.snapPixel(bx), perf.snapPixel(by));
      g.closePath();
      g.fill();

      g.fillStyle = cachedGrads.coreGrad;
      g.beginPath();
      g.moveTo(perf.snapPixel(sx), perf.snapPixel(sy));
      g.lineTo(perf.snapPixel(coreAx), perf.snapPixel(coreAy));
      g.lineTo(perf.snapPixel(coreBx), perf.snapPixel(coreBy));
      g.closePath();
      g.fill();

      // 2. 5 道不等权相干激光干涉射线（边界主光束 + 3 道内部相位光丝）
      for (let i = 0; i < cachedGrads.lasers.length; i += 1) {
        const l = cachedGrads.lasers[i];
        g.strokeStyle = l.grad;
        g.lineWidth = l.lw;
        g.beginPath();
        g.moveTo(perf.snapPixel(sx), perf.snapPixel(sy));
        g.lineTo(perf.snapPixel(l.tx), perf.snapPixel(l.ty));
        g.stroke();
      }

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

      // 5. 星源发射点透镜眩光与变形星芒（复用缓存渐变，零 shadowBlur）
      g.fillStyle = cachedGrads.bloom;
      g.beginPath();
      g.arc(perf.snapPixel(sx), perf.snapPixel(sy), 30, 0, Math.PI * 2);
      g.fill();

      g.strokeStyle = cachedGrads.flareGrad;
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
      if (lastTs && (ts - lastTs) < FRAME_MIN_INTERVAL_MS) {
        rafId = requestAnimationFrame(loop);
        return;
      }
      const rawDt = lastTs ? (ts - lastTs) / 1000 : 0.033;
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
    let cachedWashSig = '';
    let cachedWash = null;
    const FRAME_MIN_INTERVAL_MS = 32;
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

      // 极淡的右下->左上对角内部光学晕染（缓存渐变，避免每帧分配）
      const washSig = width + ':' + height + ':' + ox + ':' + (isLight ? 1 : 0) + ':' + (offline ? 1 : 0);
      if (washSig !== cachedWashSig || !cachedWash) {
        cachedWashSig = washSig;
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
        cachedWash = wash;
      }
      g.fillStyle = cachedWash;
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
      if (lastTs && (ts - lastTs) < FRAME_MIN_INTERVAL_MS) {
        rafId = requestAnimationFrame(loop);
        return;
      }
      const rawDt = lastTs ? (ts - lastTs) / 1000 : 0.033;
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

  /* ==================== 11. 上下文构成透视与单会话压缩曲线模态窗 ==================== */
  function buildContextInspectorModalHtml(ciState, scheme, zh) {
    const isDark = scheme !== 'light';
    const neko = isHoloNeko(zh);
    const data = ciState && ciState.data ? ciState.data : null;
    const loading = Boolean(ciState && ciState.loading && !data);
    const expanded = (ciState && ciState.expandedGroups) || {};

    const comp = data?.composition || {};
    const groups = Array.isArray(comp.groups) ? comp.groups : [];
    const usedTokens = Math.max(0, Number(data?.usedTokens ?? comp.usedTokens ?? 0));
    const maxTokens = Math.max(1, Number(data?.maxTokens ?? comp.maxTokens ?? 500_000));
    const remainingTokens = Math.max(0, Number(data?.remainingTokens ?? comp.remainingTokens ?? Math.max(0, maxTokens - usedTokens)));
    const usedPct = Math.min(100, Math.round((usedTokens / maxTokens) * 100));
    const remPct = Math.max(0, 100 - usedPct);
    const compactionCount = Math.max(0, Number(data?.compactionCount ?? data?.trend?.totalCompactions ?? 0));
    const srcTag = data?.source === 'ls-rpc'
      ? (zh ? 'LS 实时采样' : 'LS Live')
      : (data?.source === 'hybrid'
          ? (zh ? 'LS + 历史融合' : 'Hybrid')
          : (zh ? '本地轨迹估算' : 'Transcript Est.'));

    const spectrumHtml = groups.map((g) => {
      const wPct = maxTokens > 0 ? Math.max(0, (Number(g.tokens || 0) / maxTokens) * 100) : 0;
      if (wPct <= 0.1) return '';
      const lbl = zh ? (g.label || g.id) : (g.labelEn || g.label || g.id);
      return \`<span class="gk-ci-seg" style="width:\${wPct.toFixed(2)}%;background:\${g.color || '#38BDF8'};" title="\${escapeHtml(lbl + ': ' + formatCompactTokens(g.tokens) + ' (' + (g.pct || 0) + '%)')}"></span>\`;
    }).join('') + (remPct > 0.2 ? \`<span class="gk-ci-seg is-rem" style="width:\${remPct.toFixed(2)}%;"></span>\` : '');

    const groupsHtml = groups.map((g) => {
      const items = Array.isArray(g.items) ? g.items : [];
      const hasItems = items.length > 0;
      const isOpen = Boolean(expanded[g.id]);
      const tok = Math.max(0, Number(g.tokens) || 0);
      const barScale = Math.max(tok > 0 ? 0.03 : 0, Math.min(1, usedTokens > 0 ? tok / usedTokens : 0)).toFixed(4);
      const lbl = zh ? (g.label || g.id) : (g.labelEn || g.label || g.id);
      const itemRowsHtml = hasItems
        ? items.map((it, idx) => \`
            <div class="gk-ci-drill-row">
              <span class="gk-ci-drill-rank gk-holo-mono">#\${idx + 1}</span>
              <span class="gk-ci-drill-name" title="\${escapeHtml(it.name)}">\${escapeHtml(it.name)}</span>
              <span class="gk-ci-drill-tok gk-holo-mono">\${formatCompactTokens(it.tokens)}</span>
            </div>
          \`).join('')
        : '';

      if (!hasItems) {
        return \`
          <div class="gk-ci-group-row" data-td-ci-cat="\${escapeHtml(g.id)}">
            <div class="gk-ci-group-top">
              <span class="gk-ci-group-name"><span class="gk-ci-dot" style="background:\${g.color || '#38BDF8'};"></span>\${escapeHtml(lbl)}</span>
              <span class="gk-ci-group-val gk-holo-mono">\${formatCompactTokens(tok)} · \${Number(g.pct || 0).toFixed(1)}%</span>
            </div>
            <div class="gk-ci-bar-track"><span class="gk-ci-bar-fill" style="transform:scaleX(\${barScale});background:\${g.color || '#38BDF8'};"></span></div>
          </div>
        \`;
      }

      return \`
        <div class="gk-ci-group-card\${isOpen ? ' is-open' : ''}" data-td-ci-cat="\${escapeHtml(g.id)}">
          <button type="button" class="gk-ci-group-btn" data-td-ci-group="\${escapeHtml(g.id)}" aria-expanded="\${isOpen ? 'true' : 'false'}">
            <div class="gk-ci-group-top">
              <span class="gk-ci-group-name">
                <span class="gk-ci-dot" style="background:\${g.color || '#38BDF8'};"></span>
                \${escapeHtml(lbl)}
                <span class="gk-ci-item-badge gk-holo-mono">\${items.length}\${zh ? ' 项' : ''} \${isOpen ? '▾' : '▸'}</span>
              </span>
              <span class="gk-ci-group-val gk-holo-mono">\${formatCompactTokens(tok)} · \${Number(g.pct || 0).toFixed(1)}%</span>
            </div>
            <div class="gk-ci-bar-track"><span class="gk-ci-bar-fill" style="transform:scaleX(\${barScale});background:\${g.color || '#38BDF8'};"></span></div>
          </button>
          <div class="gk-collapse\${isOpen ? ' is-open' : ''}" data-open="\${isOpen ? 'true' : 'false'}">
            <div class="gk-collapse-inner">
              <div class="gk-ci-drill-list">\${itemRowsHtml}</div>
            </div>
          </div>
        </div>
      \`;
    }).join('') + \`
      <div class="gk-ci-group-row is-remaining" data-td-ci-cat="remaining">
        <div class="gk-ci-group-top">
          <span class="gk-ci-group-name"><span class="gk-ci-dot" style="background:var(--holo-emerald);"></span>\${zh ? '剩余空间' : 'Remaining Space'}</span>
          <span class="gk-ci-group-val gk-holo-mono">\${formatCompactTokens(remainingTokens)} · \${remPct}%</span>
        </div>
        <div class="gk-ci-bar-track"><span class="gk-ci-bar-fill" style="transform:scaleX(\${(remPct / 100).toFixed(4)});background:var(--holo-emerald);"></span></div>
      </div>
    \`;

    // 右侧：单会话上下文增长 & 压缩 SVG 趋势图
    const trend = data?.trend || {};
    const pts = Array.isArray(trend.points) ? trend.points : [];
    const compactions = Array.isArray(trend.compactions) ? trend.compactions : [];
    const W = 480;
    const H = 200;
    const padL = 38;
    const padR = 14;
    const padT = 16;
    const padB = 24;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    const chartMax = Math.max(maxTokens, ...pts.map((p) => Number(p.promptTokens || p.usedTokens || 0)), 1);

    const yForRatio = (r) => padT + plotH - Math.max(0, Math.min(1, r)) * plotH;
    const y50 = yForRatio(0.5);
    const y85 = yForRatio(0.85);

    const mappedPts = pts.map((p, idx) => {
      const tok = Math.max(0, Number(p.promptTokens ?? p.usedTokens ?? 0));
      const x = pts.length > 1 ? padL + (idx / (pts.length - 1)) * plotW : padL + plotW * 0.5;
      const y = yForRatio(tok / chartMax);
      const hitRate = p.cacheHitRate !== null && p.cacheHitRate !== undefined ? Number(p.cacheHitRate) : null;
      const yHit = hitRate !== null && Number.isFinite(hitRate) ? yForRatio(hitRate) : null;
      return { x, y, yHit, tok, hitRate, raw: p, idx };
    });

    const ctxPathD = mappedPts.length > 0
      ? mappedPts.map((pt, idx) => (idx === 0 ? 'M ' : 'L ') + pt.x.toFixed(1) + ' ' + pt.y.toFixed(1)).join(' ')
      : '';
    const ctxAreaD = mappedPts.length > 1
      ? ctxPathD + ' L ' + mappedPts[mappedPts.length - 1].x.toFixed(1) + ' ' + (padT + plotH).toFixed(1) + ' L ' + mappedPts[0].x.toFixed(1) + ' ' + (padT + plotH).toFixed(1) + ' Z'
      : '';

    const hitPts = mappedPts.filter((pt) => pt.yHit !== null);
    const hitPathD = hitPts.length > 1
      ? hitPts.map((pt, idx) => (idx === 0 ? 'M ' : 'L ') + pt.x.toFixed(1) + ' ' + pt.yHit.toFixed(1)).join(' ')
      : '';

    const compLinesHtml = compactions.map((c, idx) => {
      const pi = Math.max(0, Math.min(mappedPts.length, Number(c.pointIndex) || 0));
      let cxPos = padL + plotW * 0.5;
      if (mappedPts.length > 1) {
        if (pi <= 0) cxPos = mappedPts[0].x;
        else if (pi >= mappedPts.length) cxPos = mappedPts[mappedPts.length - 1].x;
        else cxPos = (mappedPts[pi - 1].x + mappedPts[pi].x) * 0.5;
      }
      return \`
        <g class="gk-ci-comp-mark">
          <line x1="\${cxPos.toFixed(1)}" y1="\${padT}" x2="\${cxPos.toFixed(1)}" y2="\${padT + plotH}" stroke="#FB7185" stroke-width="1.3" stroke-dasharray="3 3" />
          <text x="\${cxPos.toFixed(1)}" y="\${padT - 4}" text-anchor="middle" fill="#FB7185" font-size="11" font-weight="700">⚡#\${idx + 1}</text>
        </g>
      \`;
    }).join('');

    const hitRectsHtml = mappedPts.map((pt) => {
      const colW = Math.max(8, plotW / Math.max(1, mappedPts.length));
      const rx = Math.max(padL, Math.min(padL + plotW - colW, pt.x - colW / 2));
      const p = pt.raw || {};
      const pct = Math.round((pt.tok / chartMax) * 100);
      const cachePct = pt.hitRate !== null ? Math.round(pt.hitRate * 100) : '';
      return \`<rect class="gk-ci-hit-rect" x="\${rx.toFixed(1)}" y="\${padT}" width="\${colW.toFixed(1)}" height="\${plotH}" fill="transparent" data-td-ci-pt-idx="\${pt.idx + 1}" data-td-ci-pt-prompt="\${pt.tok}" data-td-ci-pt-pct="\${pct}" data-td-ci-pt-cache="\${cachePct}" data-td-ci-pt-dur="\${p.streamingDurationMs ?? ''}" data-td-ci-pt-ttft="\${p.timeToFirstTokenMs ?? ''}" data-td-ci-pt-think="\${p.thinkingOutputTokens ?? ''}" />\`;
    }).join('');

    const lastPt = mappedPts.length > 0 ? mappedPts[mappedPts.length - 1] : null;
    const lm = data?.latestMetrics || {};
    const defaultReadout = lastPt
      ? ((zh ? '最新请求 #' : 'Latest #') + (lastPt.idx + 1) + ' · ' + formatCompactTokens(lastPt.tok) + ' tok (' + Math.round((lastPt.tok / chartMax) * 100) + '%)' + (lastPt.hitRate !== null ? (' · 缓存 ' + Math.round(lastPt.hitRate * 100) + '%') : ''))
      : (zh ? '暂无逐请求趋势采样' : 'No request trend samples yet');

    const compListHtml = compactions.length > 0
      ? compactions.map((c, idx) => {
          const bStr = c.beforeTokens !== null && c.beforeTokens !== undefined ? formatCompactTokens(c.beforeTokens) : '—';
          const aStr = c.afterTokens !== null && c.afterTokens !== undefined ? formatCompactTokens(c.afterTokens) : '—';
          const fStr = c.freedTokens !== null && c.freedTokens !== undefined && c.freedTokens > 0
            ? ((zh ? '释放 -' : 'Freed -') + formatCompactTokens(c.freedTokens) + (c.freedPct ? (' (-' + c.freedPct + '%)') : ''))
            : (zh ? '已折叠' : 'Compacted');
          return \`
            <div class="gk-ci-comp-item">
              <span class="gk-ci-comp-tag gk-holo-mono">#\${idx + 1} · \${escapeHtml(c.type || 'COMPACTION')}</span>
              <span class="gk-ci-comp-flow gk-holo-mono">\${bStr} → \${aStr}</span>
              <span class="gk-ci-comp-freed gk-holo-mono">\${fStr}</span>
            </div>
          \`;
        }).join('')
      : \`<div class="gk-holo-sub" style="padding:6px 0;">\${zh ? ('当前会话尚未触发压缩 · 距 85% 压缩线还剩 ' + formatCompactTokens(Math.max(0, Math.round(maxTokens * 0.85) - usedTokens))) : 'No compaction events recorded in this session'}</div>\`;

    const gidCtxArea = 'gk-ci-area-' + INSTANCE_ID;
    const gridCol = isDark ? 'rgba(148,163,184,0.16)' : 'rgba(15,23,42,0.12)';
    const axisInk = isDark ? '#94A3B8' : '#475569';

    return \`
      <div class="gk-ci-dialog" role="dialog" aria-modal="true" aria-labelledby="gk-ci-title-\${INSTANCE_ID}" tabindex="-1">
        <div class="gk-ci-head">
          <div class="gk-ci-title-wrap">
            <span class="gk-ci-title" id="gk-ci-title-\${INSTANCE_ID}">✦ \${neko ? '猫脑上下文透视台' : (zh ? '上下文构成透视' : 'Context Composition Inspector')}</span>
            <span class="gk-ci-pill">\${escapeHtml(srcTag)}</span>
            \${data?.model ? \`<span class="gk-ci-pill gk-holo-mono">\${escapeHtml(data.model)}</span>\` : ''}
            <span class="gk-ci-pill is-warn gk-holo-mono">\${zh ? ('已压 ' + compactionCount + ' 次') : (compactionCount + 'x compacted')}</span>
          </div>
          <div class="gk-ci-actions">
            <button type="button" class="gk-holo-btn" data-td-ci-refresh="1" title="\${zh ? '重新拉取 LS 上下文与轨迹' : 'Refresh LS context & trajectory'}">↻ \${zh ? '刷新' : 'Refresh'}</button>
            <button type="button" class="gk-holo-btn" data-td-ci-close="1" aria-label="\${zh ? '关闭' : 'Close'}">✕</button>
          </div>
        </div>
        \${loading ? \`<div class="gk-ci-loading">\${zh ? '正在向本机 LanguageServer 采集上下文构成与轨迹…' : 'Inspecting LanguageServer context & trajectory…'}</div>\` : \`
          <div class="gk-ci-body">
            <div class="gk-ci-col-left" data-td-ci-left="1">
              <div class="gk-ci-sec-head">
                <span class="gk-ci-sec-title">\${zh ? '9 类上下文构成明细' : '9-Category Breakdown'}</span>
                <span class="gk-holo-mono gk-holo-sub">\${formatCompactTokens(usedTokens)} / \${formatCompactTokens(maxTokens)} (\${usedPct}%)</span>
              </div>
              <div class="gk-ci-spectrum" aria-hidden="true">\${spectrumHtml}</div>
              <div class="gk-ci-group-list">\${groupsHtml}</div>
            </div>
            <div class="gk-ci-col-right" data-td-ci-right="1">
              <div class="gk-ci-sec-head">
                <span class="gk-ci-sec-title">\${zh ? '单会话增长 & 压缩趋势' : 'Session Occupancy & Compactions'}</span>
                <span class="gk-ci-legend gk-holo-mono">
                  <span><i style="background:var(--holo-cyan);"></i>\${zh ? '上下文' : 'Prompt'}</span>
                  <span><i style="background:var(--holo-emerald);"></i>\${zh ? '缓存%' : 'Cache%'}</span>
                  <span><i style="background:var(--holo-rose);"></i>\${zh ? '压缩' : 'Compact'}</span>
                </span>
              </div>
              <div class="gk-ci-readout gk-holo-mono" data-td-ci-readout="1">\${escapeHtml(defaultReadout)}</div>
              <div class="gk-ci-chart-wrap">
                <svg class="gk-ci-trend-svg" viewBox="0 0 \${W} \${H}" preserveAspectRatio="xMidYMid meet">
                  <defs>
                    <linearGradient id="\${gidCtxArea}" x1="0%" y1="0%" x2="0%" y2="100%">
                      <stop offset="0%" stop-color="#38BDF8" stop-opacity="\${isDark ? '0.32' : '0.22'}" />
                      <stop offset="100%" stop-color="#38BDF8" stop-opacity="0.02" />
                    </linearGradient>
                  </defs>
                  <line x1="\${padL}" y1="\${padT}" x2="\${W - padR}" y2="\${padT}" stroke="\${gridCol}" stroke-width="0.8" />
                  <line x1="\${padL}" y1="\${padT + plotH}" x2="\${W - padR}" y2="\${padT + plotH}" stroke="\${gridCol}" stroke-width="1" />
                  <line x1="\${padL}" y1="\${y50.toFixed(1)}" x2="\${W - padR}" y2="\${y50.toFixed(1)}" stroke="#FBBF24" stroke-width="1" stroke-dasharray="4 4" opacity="0.72" />
                  <text x="\${padL - 4}" y="\${(y50 + 3).toFixed(1)}" text-anchor="end" fill="#FBBF24" font-size="11" font-weight="600">50%</text>
                  <line x1="\${padL}" y1="\${y85.toFixed(1)}" x2="\${W - padR}" y2="\${y85.toFixed(1)}" stroke="#FB7185" stroke-width="1.15" stroke-dasharray="5 3" opacity="0.88" />
                  <text x="\${padL - 4}" y="\${(y85 + 3).toFixed(1)}" text-anchor="end" fill="#FB7185" font-size="11" font-weight="700">85%</text>
                  <text x="\${padL - 4}" y="\${(padT + 8).toFixed(1)}" text-anchor="end" fill="\${axisInk}" font-size="11">\${formatCompactTokens(chartMax)}</text>
                  <text x="\${padL - 4}" y="\${(padT + plotH).toFixed(1)}" text-anchor="end" fill="\${axisInk}" font-size="11">0</text>
                  \${ctxAreaD ? \`<path d="\${ctxAreaD}" fill="url(#\${gidCtxArea})" />\` : ''}
                  \${hitPathD ? \`<path d="\${hitPathD}" fill="none" stroke="#34D399" stroke-width="1.5" stroke-dasharray="4 3" opacity="0.85" />\` : ''}
                  \${ctxPathD ? \`<path d="\${ctxPathD}" fill="none" stroke="#38BDF8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />\` : ''}
                  \${compLinesHtml}
                  \${mappedPts.map((pt) => \`<circle cx="\${pt.x.toFixed(1)}" cy="\${pt.y.toFixed(1)}" r="\${pt === lastPt ? 3.2 : 1.8}" fill="\${pt === lastPt ? '#FFFFFF' : '#38BDF8'}" stroke="#38BDF8" stroke-width="1.2" />\`).join('')}
                  \${hitRectsHtml}
                </svg>
              </div>
              <div class="gk-ci-metrics-strip" data-td-ci-metrics="1">
                <div class="gk-ci-metric-cell"><span>Prompt</span><strong class="gk-holo-mono">\${formatCompactTokens(lm.promptTokens || 0)}</strong></div>
                <div class="gk-ci-metric-cell"><span>Cache Wr</span><strong class="gk-holo-mono">\${formatCompactTokens(lm.cacheWriteTokens || 0)}</strong></div>
                <div class="gk-ci-metric-cell"><span>Thinking</span><strong class="gk-holo-mono">\${formatCompactTokens(lm.thinkingOutputTokens || 0)}</strong></div>
                <div class="gk-ci-metric-cell"><span>\${zh ? '耗时' : 'Dur'}</span><strong class="gk-holo-mono">\${formatMsSec(lm.streamingDurationMs)}</strong></div>
                <div class="gk-ci-metric-cell"><span>TTFT</span><strong class="gk-holo-mono">\${formatMsSec(lm.timeToFirstTokenMs)}</strong></div>
              </div>
              <div class="gk-ci-sec-head" style="margin-top:8px;">
                <span class="gk-ci-sec-title">\${zh ? '压缩前后对比清单' : 'Compaction History (Before → After)'}</span>
                <span class="gk-holo-mono gk-holo-sub">\${pts.length} \${zh ? '次请求' : 'reqs'}</span>
              </div>
              <div class="gk-ci-comp-list" data-td-ci-compactions="1">\${compListHtml}</div>
            </div>
          </div>
        \`}
      </div>
    \`;
  }
`;
}
