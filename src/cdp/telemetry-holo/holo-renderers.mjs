/**
 * @file Gemineko Hive 第 14 号槽位 `telemetry-deck` 3 套全息光学范式渲染引擎。
 * 提供：
 * 1. 反胶囊底栏微缩发射晶座 SVG（随范式自动变形）；
 * 2. 3 套独立空间范式：`holo-cone`（光锥悬浮投影仪）/ `holo-prism`（佩珀尔全息棱锥）/ `holo-nebula`（激光干涉星云场）；
 * 3. 锁相微缩浮标（Pin）渲染、光锥 Canvas 2D 体积光与对象池光子引擎、全息光学战报 PNG 导出。
 */

export const HOLO_PARADIGM_IDS = Object.freeze(['holo-cone', 'holo-prism', 'holo-nebula']);

/**
 * 构建可内联至宿主浏览器的全息渲染辅助代码片段（零外部依赖）。
 * 依赖宿主作用域中已定义的：escapeHtml, formatCompactTokens, formatDurationShort, getGroupLabel, PACK_META, ROLE_META, INSTANCE_ID。
 * @returns {string}
 */
export function buildHoloRenderersSnippet() {
  return `
  /* ==================== 1. 反胶囊底栏微型发射晶座 SVG ==================== */
  function buildHoloTriggerSvg(renderer, m, scheme) {
    const isDark = scheme !== 'light';
    const isOfflineMode = Boolean(m?.isOffline);
    const ctxRatio = Math.max(0, Math.min(1, Number(m?.current?.contextRatio) || 0));
    const qSynced = Boolean(m?.quota?.synced && m?.quota?.effectiveRemainingPct !== null);
    const qRatio = qSynced ? Math.max(0, Math.min(1, Number(m.quota.effectiveRemainingPct) / 100)) : 0.72;
    const isAlert = Boolean(m?.isAlert);

    const cPrimary = isAlert
      ? '#FB7185'
      : (isOfflineMode ? '#F59E0B' : (isDark ? '#38BDF8' : '#0284C7'));
    const cAccent = isAlert
      ? '#F59E0B'
      : (isOfflineMode ? '#FBBF24' : (isDark ? '#A78BFA' : '#6366F1'));
    const cWarm = isDark ? '#F472B6' : '#D97706';
    const cTrack = isDark ? 'rgba(148,163,184,0.22)' : 'rgba(99,102,241,0.20)';

    if (renderer === 'holo-prism') {
      // 微型四面晶棱锥（带 RGB 色散棱脊）
      const gid = 'gk-hp-trig-' + INSTANCE_ID;
      return \`<svg class="gk-td-trig-svg" viewBox="0 0 28 28" aria-hidden="true">
        <defs>
          <linearGradient id="\${gid}" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="\${cPrimary}" stop-opacity="0.34" />
            <stop offset="55%" stop-color="\${cAccent}" stop-opacity="0.22" />
            <stop offset="100%" stop-color="\${cWarm}" stop-opacity="0.28" />
          </linearGradient>
        </defs>
        <polygon points="14,3 24,18.5 14,24.5 4,18.5" fill="url(#\${gid})" stroke="\${cPrimary}" stroke-width="1.3" stroke-linejoin="round" />
        <line x1="14" y1="3" x2="14" y2="24.5" stroke="\${cAccent}" stroke-width="1.15" opacity="0.88" />
        <line x1="4" y1="18.5" x2="24" y2="18.5" stroke="\${cWarm}" stroke-width="0.9" opacity="0.65" />
        <polygon points="14,9.5 18.5,16.5 14,20.5 9.5,16.5" fill="\${cPrimary}" opacity="\${(0.32 + ctxRatio * 0.55).toFixed(2)}" />
        <circle cx="14" cy="14.5" r="1.7" fill="#FFFFFF" />
      </svg>\`;
    }

    if (renderer === 'holo-nebula') {
      // 微型相干激光干涉双环
      const rOut = 11;
      const cOut = 2 * Math.PI * rOut;
      const dashOut = qSynced ? (cOut * Math.max(0.06, qRatio)).toFixed(1) + ' ' + cOut.toFixed(1) : '3.2 3.2';
      const rIn = 6.5;
      const cIn = 2 * Math.PI * rIn;
      const dashIn = (cIn * Math.max(0.08, ctxRatio)).toFixed(1) + ' ' + cIn.toFixed(1);
      return \`<svg class="gk-td-trig-svg" viewBox="0 0 28 28" aria-hidden="true">
        <circle cx="14" cy="14" r="\${rOut}" fill="none" stroke="\${cTrack}" stroke-width="1.4" />
        <circle cx="14" cy="14" r="\${rOut}" fill="none" stroke="\${qSynced ? cPrimary : '#94A3B8'}" stroke-width="1.8" stroke-linecap="round" stroke-dasharray="\${dashOut}" transform="rotate(-90 14 14)" />
        <circle cx="14" cy="14" r="\${rIn}" fill="none" stroke="\${cTrack}" stroke-width="1.3" />
        <circle cx="14" cy="14" r="\${rIn}" fill="none" stroke="\${cAccent}" stroke-width="1.7" stroke-linecap="round" stroke-dasharray="\${dashIn}" transform="rotate(-90 14 14)" />
        <g class="gk-holo-spin">
          <circle cx="14" cy="3" r="1.5" fill="\${cWarm}" />
          <circle cx="25" cy="14" r="1.2" fill="\${cPrimary}" />
        </g>
        <path d="M14 10.6 L15 13 L17.4 14 L15 15 L14 17.4 L13 15 L10.6 14 L13 13 Z" fill="\${cPrimary}" />
      </svg>\`;
    }

    if (renderer === 'archive-console') {
      // 星穹档案馆晶钻微标
      return \`<svg class="gk-td-trig-svg" viewBox="0 0 28 28" aria-hidden="true">
        <polygon points="14,3 23,14 14,25 5,14" fill="\${isDark ? 'rgba(139,92,246,0.20)' : 'rgba(99,102,241,0.14)'}" stroke="\${cPrimary}" stroke-width="1.35" stroke-linejoin="round" />
        <polygon points="14,8 19,14 14,20 9,14" fill="\${cAccent}" opacity="0.68" />
        <circle cx="14" cy="14" r="2" fill="#FFFFFF" />
      </svg>\`;
    }

    // 默认 holo-cone：微型光学发射晶座 + 上射全息光锥
    const gid = 'gk-hc-trig-' + INSTANCE_ID;
    const coneTopY = (16 - ctxRatio * 9).toFixed(1);
    return \`<svg class="gk-td-trig-svg" viewBox="0 0 28 28" aria-hidden="true">
      <defs>
        <linearGradient id="\${gid}" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0%" stop-color="\${cPrimary}" stop-opacity="0.72" />
          <stop offset="55%" stop-color="\${cAccent}" stop-opacity="0.34" />
          <stop offset="100%" stop-color="\${cWarm}" stop-opacity="0.06" />
        </linearGradient>
      </defs>
      <polygon points="14,20 4.5,4.5 23.5,4.5" fill="url(#\${gid})" />
      <line x1="14" y1="20" x2="5.5" y2="5.5" stroke="\${cPrimary}" stroke-width="1" opacity="0.78" />
      <line x1="14" y1="20" x2="22.5" y2="5.5" stroke="\${cAccent}" stroke-width="1" opacity="0.72" />
      <ellipse cx="14" cy="\${coneTopY}" rx="\${(4.2 + ctxRatio * 3.8).toFixed(1)}" ry="1.8" fill="none" stroke="\${qSynced ? cPrimary : '#94A3B8'}" stroke-width="1.3" stroke-dasharray="\${qSynced ? '' : '2.2 2'}" />
      <g class="gk-holo-spin">
        <circle cx="14" cy="8.5" r="1.4" fill="#FFFFFF" opacity="0.92" />
      </g>
      <polygon points="8,22.5 14,19.2 20,22.5 14,25.5" fill="\${cAccent}" stroke="\${cPrimary}" stroke-width="1.2" stroke-linejoin="round" />
    </svg>\`;
  }

  /* ==================== 2. 共享光学数据图形组件 ==================== */
  function buildInterferenceQuotaSvg(m, scheme, size) {
    const sz = Number(size) || 124;
    const isDark = scheme !== 'light';
    const isOfflineMode = Boolean(m?.isOffline);
    const q = m.quota || {};
    const synced = Boolean(q.synced);
    const wkPct = synced && q.weeklyRemainingPct !== null ? q.weeklyRemainingPct : (synced ? q.effectiveRemainingPct : null);
    const fhPct = synced && q.fiveHourRemainingPct !== null ? q.fiveHourRemainingPct : (synced ? q.effectiveRemainingPct : null);

    const track = isDark ? 'rgba(148,163,184,0.16)' : 'rgba(99,102,241,0.16)';
    const c5h = isOfflineMode ? '#F59E0B' : (fhPct !== null && fhPct <= 20 ? '#F59E0B' : (isDark ? '#38BDF8' : '#0284C7'));
    const cWk = isOfflineMode ? '#D97706' : (wkPct !== null && wkPct <= 20 ? '#FB7185' : (isDark ? '#A78BFA' : '#6366F1'));
    const cFringe = isDark ? 'rgba(125,211,252,0.28)' : 'rgba(2,132,199,0.26)';
    const cFringe2 = isDark ? 'rgba(196,181,253,0.24)' : 'rgba(124,58,237,0.22)';
    const inkMain = isDark ? '#F0F9FF' : '#1E1B4B';
    const inkSub = isDark ? '#94A3B8' : '#475569';

    const rOut = 51;
    const cOut = 2 * Math.PI * rOut;
    const rIn = 37;
    const cIn = 2 * Math.PI * rIn;

    // 严禁未同步时假报 0%：使用相位失锁虚线干涉环
    const wkDash = wkPct !== null ? ((cOut * Math.max(0.03, wkPct / 100)).toFixed(1) + ' ' + cOut.toFixed(1)) : '5 6';
    const fhDash = fhPct !== null ? ((cIn * Math.max(0.03, fhPct / 100)).toFixed(1) + ' ' + cIn.toFixed(1)) : '4 5';

    const centerVal = synced && q.effectiveRemainingPct !== null ? (q.effectiveRemainingPct + '%') : '待同步';
    const centerSub = synced ? (q.planLabel || '双池干涉') : '相位失锁';

    // 细密相干干涉波纹刻度
    const ticks = [0, 45, 90, 135, 180, 225, 270, 315].map((deg) => {
      const rad = (deg * Math.PI) / 180;
      const x1 = (64 + Math.cos(rad) * 56.5).toFixed(1);
      const y1 = (64 + Math.sin(rad) * 56.5).toFixed(1);
      const x2 = (64 + Math.cos(rad) * 60.5).toFixed(1);
      const y2 = (64 + Math.sin(rad) * 60.5).toFixed(1);
      return \`<line x1="\${x1}" y1="\${y1}" x2="\${x2}" y2="\${y2}" stroke="\${cFringe}" stroke-width="1" />\`;
    }).join('');

    return \`<svg class="gk-holo-ring-svg" style="width:\${sz}px;height:\${sz}px;" viewBox="0 0 128 128" aria-hidden="true">
      \${ticks}
      <circle cx="64" cy="64" r="57" fill="none" stroke="\${cFringe2}" stroke-width="0.7" stroke-dasharray="2 4" class="gk-holo-phase-rev" />
      <circle cx="64" cy="64" r="\${rOut}" fill="none" stroke="\${track}" stroke-width="4.5" />
      <circle cx="64" cy="64" r="\${rOut}" fill="none" stroke="\${wkPct !== null ? cWk : '#94A3B8'}" stroke-width="4.5" stroke-linecap="round" stroke-dasharray="\${wkDash}" transform="rotate(-90 64 64)" class="\${wkPct === null ? 'gk-holo-phase-drift' : ''}" />
      <circle cx="64" cy="64" r="44" fill="none" stroke="\${cFringe}" stroke-width="0.75" stroke-dasharray="1.5 3.5" />
      <circle cx="64" cy="64" r="\${rIn}" fill="none" stroke="\${track}" stroke-width="4.2" />
      <circle cx="64" cy="64" r="\${rIn}" fill="none" stroke="\${fhPct !== null ? c5h : '#94A3B8'}" stroke-width="4.2" stroke-linecap="round" stroke-dasharray="\${fhDash}" transform="rotate(-90 64 64)" class="\${fhPct === null ? 'gk-holo-phase-rev' : ''}" />
      <circle cx="64" cy="64" r="28" fill="none" stroke="\${cFringe}" stroke-width="0.9" stroke-dasharray="3 3" />
      <text x="64" y="61" text-anchor="middle" fill="\${inkMain}" font-size="\${synced ? 18 : 12.5}" font-weight="900">\${centerVal}</text>
      <text x="64" y="76" text-anchor="middle" fill="\${synced ? inkSub : '#F59E0B'}" font-size="9" font-weight="700">\${escapeHtml(centerSub)}</text>
    </svg>\`;
  }

  function buildQuotaBlockHtml(m, scheme, zh, ringSize) {
    const q = m.quota || {};
    const qGroups = ['gemini', 'claude_gpt', 'orchestrator'];
    const groupTabsHtml = qGroups.map((g) => (
      \`<button type="button" class="gk-holo-gtab\${q.activeGroup === g ? ' is-on' : ''}" data-td-qgroup="\${g}">\${escapeHtml(getGroupLabel(g, zh))}</button>\`
    )).join('');

    const fhValText = q.synced
      ? (q.fiveHourRemainingPct !== null ? (q.fiveHourRemainingPct + '%') : (q.weeklyRemainingPct !== null ? (zh ? '周单池' : 'Weekly') : (zh ? '待同步' : 'Unsynced')))
      : (zh ? '待同步' : 'Unsynced');
    const wkValText = q.synced
      ? (q.weeklyRemainingPct !== null ? (q.weeklyRemainingPct + '%') : (q.fiveHourRemainingPct !== null ? '—' : (zh ? '待同步' : 'Unsynced')))
      : (zh ? '待同步' : 'Unsynced');

    const fhMeta = [
      q.fiveHourResetInMs > 0 ? ('重置 ' + formatDurationShort(q.fiveHourResetInMs)) : '',
      q.fiveHourEtaMs ? ('ETA ~' + formatDurationShort(q.fiveHourEtaMs)) : '',
    ].filter(Boolean).join(' · ') || (q.synced ? (zh ? '5h 滚动干涉池' : '5h Rolling Pool') : (zh ? '相位失锁 · 未捕获' : 'Phase unlocked'));

    const wkMeta = [
      q.weeklyResetInMs > 0 ? ('重置 ' + formatDurationShort(q.weeklyResetInMs)) : '',
      q.weeklyEtaMs ? ('ETA ~' + formatDurationShort(q.weeklyEtaMs)) : '',
    ].filter(Boolean).join(' · ') || (q.synced ? (zh ? '周周期干涉池' : 'Weekly Pool') : (zh ? '绝不假报 0%' : 'Never fakes 0%'));

    return \`
      <div class="gk-holo-kicker">
        <span>◎ \${zh ? '激光干涉双池配额' : 'Interference Quota'}</span>
        <span class="gk-holo-gtabs">\${groupTabsHtml}</span>
      </div>
      <div class="gk-holo-ring-wrap">
        \${buildInterferenceQuotaSvg(m, scheme, ringSize || 120)}
        <div class="gk-holo-pool-col">
          <div class="gk-holo-pool-line">
            <div>
              <div style="font-size:11px;font-weight:800;">5h 滚动环</div>
              <div class="gk-holo-sub">\${escapeHtml(fhMeta)}</div>
            </div>
            <div class="gk-holo-num-md" style="color:\${q.synced ? 'var(--holo-cyan)' : 'var(--holo-ink-dim)'};">\${fhValText}</div>
          </div>
          <div class="gk-holo-pool-line is-week">
            <div>
              <div style="font-size:11px;font-weight:800;">Weekly 周环</div>
              <div class="gk-holo-sub">\${escapeHtml(wkMeta)}</div>
            </div>
            <div class="gk-holo-num-md" style="color:\${q.synced ? 'var(--holo-violet)' : 'var(--holo-ink-dim)'};">\${wkValText}</div>
          </div>
          \${!q.synced ? \`
            <button type="button" class="gk-holo-btn is-sync-pulse" data-td-sync-quota="1" style="align-self:flex-start;">
              \${syncingQuota ? '✦ 正在扫描原生配额相位…' : '✦ 相位失锁 · 点此同步官方配额'}
            </button>
          \` : ''}
        </div>
      </div>
    \`;
  }

  function buildPrismRefractionSvg(m, scheme, zh) {
    const isDark = scheme !== 'light';
    const isOfflineMode = Boolean(m?.isOffline);
    const ctxPct = Math.max(0, Math.min(100, Number(m.current.contextPct) || 0));
    const cachePct = Math.max(0, Math.min(100, Number(m.today.cacheHitPct || m.current.cacheHitPct) || 0));
    const savedPct = Math.max(0, Math.min(100, Number(m.current.savedPct) || Math.round(cachePct * 0.75)));

    const cCtx = ctxPct >= 85 ? '#FB7185' : (isOfflineMode ? '#F59E0B' : (isDark ? '#38BDF8' : '#0284C7'));
    const cCache = isDark ? '#34D399' : '#059669';
    const cSave = isDark ? '#FBBF24' : '#D97706';
    const cPrismEdge = isDark ? 'rgba(165,243,252,0.82)' : 'rgba(2,132,199,0.74)';
    const cPrismFill = isDark ? 'rgba(56,189,248,0.12)' : 'rgba(224,242,254,0.62)';
    const ink = isDark ? '#F0F9FF' : '#1E1B4B';
    const sub = isDark ? '#94A3B8' : '#475569';

    // 三条折射光束末端的有效长度映射（x: 92 -> 244）
    const xCtx = Math.round(108 + (136 * Math.max(8, ctxPct)) / 100);
    const xCache = Math.round(108 + (136 * Math.max(8, cachePct)) / 100);
    const xSave = Math.round(108 + (136 * Math.max(8, savedPct)) / 100);
    const gid = 'gk-pr-ref-' + INSTANCE_ID;

    return \`<svg class="gk-holo-prism-svg" viewBox="0 0 340 112" aria-hidden="true">
      <defs>
        <linearGradient id="\${gid}-in" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="\${cCtx}" stop-opacity="0.15" />
          <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0.92" />
        </linearGradient>
        <linearGradient id="\${gid}-r1" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="\${cCtx}" stop-opacity="0.95" />
          <stop offset="100%" stop-color="\${cCtx}" stop-opacity="0.24" />
        </linearGradient>
        <linearGradient id="\${gid}-r2" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="\${cCache}" stop-opacity="0.95" />
          <stop offset="100%" stop-color="\${cCache}" stop-opacity="0.24" />
        </linearGradient>
        <linearGradient id="\${gid}-r3" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="\${cSave}" stop-opacity="0.95" />
          <stop offset="100%" stop-color="\${cSave}" stop-opacity="0.24" />
        </linearGradient>
      </defs>

      <!-- 入射相干激光束 -->
      <line x1="2" y1="58" x2="45" y2="54" stroke="url(#\${gid}-in)" stroke-width="2.6" stroke-linecap="round" />

      <!-- 光学三棱镜体（雪泉/相干玻璃折射棱脊） -->
      <polygon points="62,16 94,88 30,88" fill="\${cPrismFill}" stroke="\${cPrismEdge}" stroke-width="1.4" stroke-linejoin="round" />
      <line x1="62" y1="16" x2="62" y2="88" stroke="\${isDark ? 'rgba(196,181,253,0.42)' : 'rgba(99,102,241,0.35)'}" stroke-width="1" />
      <polygon points="45,54 78,44 83,68 45,54" fill="\${isDark ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.58)'}" />

      <!-- 折射基准虚线 -->
      <line x1="78" y1="45" x2="246" y2="22" stroke="\${cCtx}" stroke-width="0.9" stroke-dasharray="2 3" opacity="0.32" />
      <line x1="81" y1="56" x2="246" y2="56" stroke="\${cCache}" stroke-width="0.9" stroke-dasharray="2 3" opacity="0.32" />
      <line x1="83" y1="67" x2="246" y2="90" stroke="\${cSave}" stroke-width="0.9" stroke-dasharray="2 3" opacity="0.32" />

      <!-- 实际折射光束（长度映射百分比） -->
      <polygon points="78,43 \${xCtx},\${(43 - (xCtx - 78) * 0.14).toFixed(1)} \${xCtx},\${(47 - (xCtx - 78) * 0.14).toFixed(1)} 78,47" fill="url(#\${gid}-r1)" />
      <circle cx="\${xCtx}" cy="\${(45 - (xCtx - 78) * 0.14).toFixed(1)}" r="3.4" fill="\${cCtx}" />

      <polygon points="81,54 \${xCache},54 \${xCache},58 81,58" fill="url(#\${gid}-r2)" />
      <circle cx="\${xCache}" cy="56" r="3.4" fill="\${cCache}" />

      <polygon points="83,65 \${xSave},\${(65 + (xSave - 83) * 0.14).toFixed(1)} \${xSave},\${(69 + (xSave - 83) * 0.14).toFixed(1)} 83,69" fill="url(#\${gid}-r3)" />
      <circle cx="\${xSave}" cy="\${(67 + (xSave - 83) * 0.14).toFixed(1)}" r="3.4" fill="\${cSave}" />

      <!-- 右侧浮空光学读数 -->
      <text x="254" y="20" fill="\${cCtx}" font-size="14" font-weight="900">\${ctxPct}%</text>
      <text x="254" y="33" fill="\${sub}" font-size="9.5" font-weight="700">\${zh ? '上下文' : 'Context'} · 压 \${m.current.checkpointSteps}次</text>

      <text x="254" y="54" fill="\${cCache}" font-size="14" font-weight="900">\${cachePct}%</text>
      <text x="254" y="67" fill="\${sub}" font-size="9.5" font-weight="700">\${zh ? '缓存折射率' : 'Cache Hit'}</text>

      <text x="254" y="88" fill="\${cSave}" font-size="13.5" font-weight="900">\${formatCompactTokens(m.today.savedTokens)}</text>
      <text x="254" y="101" fill="\${sub}" font-size="9.5" font-weight="700">\${zh ? '省流' : 'Saved'} · 吞吐 \${formatCompactTokens(m.today.totalTokens)}</text>
      <text x="6" y="102" fill="\${ink}" font-size="9.5" font-weight="700" opacity="0.82">\${formatCompactTokens(m.current.usedTokens)}/\${formatCompactTokens(m.current.contextLimit)}</text>
    </svg>\`;
  }

  function buildPrismBlockHtml(m, scheme, zh) {
    return \`
      <div class="gk-holo-kicker">
        <span>◇ \${zh ? '棱镜分光折射束 · 上下文 / 缓存' : 'Prism Spectral Refraction'}</span>
        <span class="gk-holo-sub">\${m.today.turns}\${zh ? '轮' : 't'} · +\${formatCompactTokens(m.current.lastTurnTokens)}</span>
      </div>
      \${buildPrismRefractionSvg(m, scheme, zh)}
    \`;
  }

  function buildRoleSpectrumHtml(m, scheme, zh) {
    const isDark = scheme !== 'light';
    const rolesHtml = (m.roles || []).map((r) => {
      const scale = Math.max(r.tokens > 0 || r.turns > 0 ? 0.08 : 0.02, Math.min(1, (Number(r.sharePct) || 0) / 100));
      const glow = isDark ? \`0 0 8px \${r.c1}\` : \`0 1px 4px \${r.c1}66\`;
      return \`
        <div class="gk-holo-spec-ray">
          <div class="gk-holo-spec-name">
            <span style="width:6px;height:6px;border-radius:999px;background:\${r.c1};box-shadow:\${glow};flex-shrink:0;"></span>
            <span>\${escapeHtml(zh ? r.name : r.en)}</span>
            \${r.isMvp ? '<span style="color:var(--holo-amber);" title="MVP 劳模">★</span>' : ''}
          </div>
          <div class="gk-holo-spec-beam-wrap">
            <span class="gk-holo-spec-rail"></span>
            <span class="gk-holo-spec-laser" style="transform:scaleX(\${scale.toFixed(4)});background:linear-gradient(90deg,\${r.c1},\${r.c2});box-shadow:\${glow};">
              <span class="gk-holo-spec-bead" style="background:\${r.c2};box-shadow:\${glow};"></span>
            </span>
          </div>
          <div class="gk-holo-spec-val">\${r.turns}轮 · \${r.sharePct}%</div>
        </div>
      \`;
    }).join('');

    return \`
      <div class="gk-holo-kicker">
        <span>⚡ \${zh ? '5 角色光谱轨道' : '5-Role Spectral Orbits'}</span>
        \${m.mvpRole ? \`<span style="color:var(--holo-amber);">★ MVP \${escapeHtml(zh ? m.mvpRole.name : m.mvpRole.en)}</span>\` : ''}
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
        const sz = [3, 4.8, 6.8, 8.6, 11][lv];
        const stemH = [0, 5, 10, 16, 23][lv];
        const col = lv === 0
          ? (isDark ? 'rgba(148,163,184,0.22)' : 'rgba(99,102,241,0.24)')
          : isOfflineMode
            ? ['#FCD34D', '#FBBF24', '#F59E0B', '#D97706'][lv - 1]
            : (isDark
                ? ['#38BDF8', '#818CF8', '#C084FC', '#FDE047'][lv - 1]
                : ['#0284C7', '#4F46E5', '#9333EA', '#D97706'][lv - 1]);

        const starSvg = lv >= 2
          ? \`<svg width="13" height="13" viewBox="0 0 14 14" aria-hidden="true"><path d="M7 \${(7 - sz / 2).toFixed(1)} L\${(7 + sz * 0.16).toFixed(1)} \${(7 - sz * 0.16).toFixed(1)} L\${(7 + sz / 2).toFixed(1)} 7 L\${(7 + sz * 0.16).toFixed(1)} \${(7 + sz * 0.16).toFixed(1)} L7 \${(7 + sz / 2).toFixed(1)} L\${(7 - sz * 0.16).toFixed(1)} \${(7 + sz * 0.16).toFixed(1)} L\${(7 - sz / 2).toFixed(1)} 7 L\${(7 - sz * 0.16).toFixed(1)} \${(7 - sz * 0.16).toFixed(1)} Z" fill="\${col}" /></svg>\`
          : \`<span style="width:\${sz}px;height:\${sz}px;border-radius:999px;background:\${col};display:block;"></span>\`;

        if (isCloud) {
          return \`<span class="gk-hn-node" data-td-star-date="\${escapeHtml(c.date)}" data-td-star-tok="\${c.tokens}" data-td-star-turns="\${c.turns}" data-td-star-cache="\${c.cacheHitPct}" data-td-star-lv="\${lv}">\${starSvg}</span>\`;
        }
        const elev = lv > 0 ? \`transform:translateZ(\${lv * 4}px);\` : '';
        const stemHtml = stemH > 0 ? \`<span class="gk-holo-star-stem" style="height:\${stemH}px;background:linear-gradient(180deg,\${col},transparent);"></span>\` : '';
        return \`<span class="gk-holo-star-node" style="\${elev}" data-td-star-date="\${escapeHtml(c.date)}" data-td-star-tok="\${c.tokens}" data-td-star-turns="\${c.turns}" data-td-star-cache="\${c.cacheHitPct}" data-td-star-lv="\${lv}">\${stemHtml}\${starSvg}</span>\`;
      }).join('');
      cols.push(\`<div class="\${isCloud ? 'gk-hn-cloud-col' : 'gk-holo-terrain-col'}">\${colNodes}</div>\`);
    }

    if (isCloud) {
      return \`<div class="gk-hn-cloud">\${cols.join('')}</div>\`;
    }
    return \`<div class="gk-holo-terrain-stage"><div class="gk-holo-terrain-plane">\${cols.join('')}</div></div>\`;
  }

  /* ==================== 3. 顶部极简悬浮光学工具条 & 加载扫频态 ==================== */
  function buildHoloToolbarHtml(activeRenderer, state, m, zh) {
    const q = m.quota || {};
    const morphBtns = PACK_META.filter((p) => p.id === 'holo-cone' || p.id === 'holo-prism' || p.id === 'holo-nebula').map((p) => (
      \`<button type="button" class="gk-holo-btn\${p.id === activeRenderer ? ' is-active' : ''}" data-td-switch="\${p.id}" title="切换光学范式：\${p.label}">\${p.icon}<span>\${p.short}</span></button>\`
    )).join('');

    const activeMeta = PACK_META.find((p) => p.id === activeRenderer) || PACK_META[0];
    return \`
      <div class="gk-holo-bar">
        <div class="gk-holo-brand">
          <span>\${activeMeta.icon} \${zh ? activeMeta.label : activeMeta.id}</span>
          \${q.planLabel ? \`<span class="gk-holo-tag">\${escapeHtml(q.planLabel)}</span>\` : ''}
          \${q.aiCredits !== null ? \`<span class="gk-holo-tag">⚡ \${escapeHtml(String(q.aiCredits))}</span>\` : ''}
          \${m.isAlert ? \`<span class="gk-holo-tag is-warn">⚠ \${m.current.contextPct >= 85 ? '上下文逼近阈值' : '配额低余量'}</span>\` : ''}
          \${m.isOffline ? '<span class="gk-holo-tag is-offline">低功耗缓存光束</span>' : ''}
        </div>
        <div class="gk-holo-tools">
          \${morphBtns}
          <span class="gk-holo-sep" aria-hidden="true"></span>
          <button type="button" class="gk-holo-btn\${state.pureOptics ? ' is-active' : ''}" data-td-pure-optics="1" title="切换纯光学模式（隐藏角色全息虚影）">\${state.pureOptics ? '✧ 纯光学' : '🐾 虚影'}</button>
          <button type="button" class="gk-holo-btn\${state.pinOpen ? ' is-active' : ''}" data-td-pin-toggle="1" title="锁相微缩：收起大投影并在角落驻留无框光学浮标">📌 锁相</button>
          <button type="button" class="gk-holo-btn\${!q.synced ? ' is-sync-pulse' : ''}" data-td-sync-quota="1" title="同步官方 5h / 周配额快照">⚡ \${zh ? '同步' : 'Sync'}</button>
          <button type="button" class="gk-holo-btn" data-td-png-download="1" title="导出全息光学战报 PNG">📸 \${zh ? '战报' : 'PNG'}</button>
          <button type="button" class="gk-holo-btn" data-td-png-copy="1" title="复制战报 PNG 至剪贴板">📋</button>
          <button type="button" class="gk-holo-btn" data-td-open-archive="1" title="打开 Sidecar 完整星穹档案馆">📜</button>
          <button type="button" class="gk-holo-btn" data-td-refresh="1" title="刷新遥测数据">↻</button>
          <button type="button" class="gk-holo-btn" data-td-switch="native" title="切回原版原生指示器">↺</button>
          <button type="button" class="gk-holo-btn" data-td-close="1" title="收束关闭 (Esc)">✕</button>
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
        <svg width="240" height="128" viewBox="0 0 240 128" aria-hidden="true">
          <polygon points="120,120 36,14 204,14" fill="none" stroke="\${c1}" stroke-width="1" stroke-dasharray="4 4" opacity="0.58" />
          <ellipse cx="120" cy="48" rx="56" ry="18" fill="none" stroke="\${c2}" stroke-width="1.2" stroke-dasharray="6 4" opacity="0.72" />
          <ellipse cx="120" cy="78" rx="34" ry="11" fill="none" stroke="\${c1}" stroke-width="1.1" stroke-dasharray="3 3" opacity="0.62" />
          <circle cx="120" cy="118" r="4" fill="\${c1}" />
        </svg>
        <div class="gk-holo-sub">\${zh ? '相干激光扫频显影中…' : 'Coherent laser frequency sweep…'}</div>
      </div>
    \`;
  }

  /* ==================== 4. 范式 ① holo-cone（光锥悬浮投影仪） ==================== */
  function buildHoloConeGhostHtml(state) {
    if (state.pureOptics || !state.spriteUrl) return '';
    return \`<img class="gk-holo-ghost-img" src="\${escapeHtml(state.spriteUrl)}" alt="" draggable="false" onerror="this.style.display='none'" />\`;
  }

  function buildHoloConeTerrainZoneHtml(m, scheme, zh) {
    return \`
      <div class="gk-holo-kicker">
        <span>✦ \${zh ? '18 周 3D 全息星云地形' : '18-Week 3D Nebula Terrain'}</span>
        <span class="gk-holo-sub">\${zh ? '悬停星峰查看日吞吐' : 'Hover spikes'}</span>
      </div>
      \${buildNebulaTerrainHtml(m, scheme, 'cone')}
    \`;
  }

  function renderHoloConeHtml(m, scheme, state, zh) {
    const isDark = scheme !== 'light';
    const c1 = m.isOffline ? '#F59E0B' : (isDark ? '#38BDF8' : '#0284C7');
    const c2 = m.isOffline ? '#D97706' : (isDark ? '#A78BFA' : '#6366F1');
    const curRoleMeta = ROLE_META[m.current.role] || ROLE_META.neon;

    return \`
      <div class="gk-hc-stage">
        <canvas class="gk-holo-cone-canvas" aria-hidden="true"></canvas>
        <div class="gk-hc-layers">
          <div class="gk-hc-layer-back" data-hc-slot="back">\${buildHoloConeGhostHtml(state)}</div>
          <div class="gk-hc-layer-front">
            <div class="gk-hc-zone" data-hc-slot="quota">\${buildQuotaBlockHtml(m, scheme, zh, 120)}</div>
            <div class="gk-hc-zone" data-hc-slot="prism">\${buildPrismBlockHtml(m, scheme, zh)}</div>
          </div>
          <div class="gk-hc-layer-mid">
            <div class="gk-hc-zone" data-hc-slot="terrain">\${buildHoloConeTerrainZoneHtml(m, scheme, zh)}</div>
            <div class="gk-hc-zone" data-hc-slot="roles">\${buildRoleSpectrumHtml(m, scheme, zh)}</div>
          </div>
        </div>
        <div class="gk-hc-pedestal">
          <div class="gk-hc-comment" data-hc-slot="comment">\${escapeHtml(curRoleMeta.name)} · \${escapeHtml(m.commentary)}</div>
          <svg class="gk-hc-emitter-base" viewBox="0 0 136 22" aria-hidden="true">
            <ellipse cx="68" cy="14" rx="58" ry="5" fill="none" stroke="\${c1}" stroke-width="1" opacity="0.45" />
            <polygon points="44,16 68,5 92,16 68,21" fill="\${c2}" fill-opacity="0.28" stroke="\${c1}" stroke-width="1.3" />
            <circle cx="68" cy="12" r="3" fill="#FFFFFF" />
          </svg>
        </div>
      </div>
    \`;
  }

  /* ==================== 5. 范式 ② holo-prism（佩珀尔全息四面晶棱锥） ==================== */
  function buildPrismFacetHtml(idx, m, scheme, state, zh) {
    const curRoleMeta = ROLE_META[m.current.role] || ROLE_META.neon;
    if (idx === 0) return buildQuotaBlockHtml(m, scheme, zh, 126);
    if (idx === 1) {
      return \`\${buildPrismBlockHtml(m, scheme, zh)}<div class="gk-holo-sub" style="margin-top:6px;">\${escapeHtml(curRoleMeta.name)} · \${escapeHtml(m.commentary)}</div>\`;
    }
    if (idx === 2) {
      return \`
        <div class="gk-holo-kicker">
          <span>✦ \${zh ? '18 周全息星云活跃矩阵' : '18-Week Nebula Matrix'}</span>
          <span class="gk-holo-sub">\${formatCompactTokens(m.today.totalTokens)} 今日</span>
        </div>
        \${buildNebulaTerrainHtml(m, scheme, 'prism')}
      \`;
    }
    const ghostMini = (!state.pureOptics && state.spriteUrl)
      ? \`<div class="gk-holo-ghost-wrap" style="position:absolute;right:10px;bottom:8px;pointer-events:none;"><img class="gk-holo-ghost-img" style="width:76px;height:76px;" src="\${escapeHtml(state.spriteUrl)}" alt="" draggable="false" onerror="this.style.display='none'" /></div>\`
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
      ? ['双池配额干涉', '棱镜上下文分光', '18 周星云矩阵', '5 角色光谱战绩']
      : ['Quota Interferometer', 'Prism Refraction', '18w Nebula Matrix', '5-Role Spectrum'];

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
            <polygon points="120,16 218,176 120,222 22,176" fill="none" stroke="\${cCyan}" stroke-width="1.15" opacity="0.58" />
            <line x1="120" y1="16" x2="120" y2="222" stroke="\${cViolet}" stroke-width="1.1" opacity="0.62" />
            <line x1="22" y1="176" x2="218" y2="176" stroke="\${cAmber}" stroke-width="0.95" stroke-dasharray="4 4" opacity="0.52" />
            <polygon points="120,56 184,164 56,164" fill="none" stroke="\${cViolet}" stroke-width="0.9" opacity="0.42" />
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
          <span class="gk-holo-sub" style="margin-left:4px;">\${zh ? '拖拽 / 滚轮旋转切面' : 'Drag / Wheel to rotate'}</span>
        </div>
      </div>
    \`;
  }

  /* ==================== 6. 范式 ③ holo-nebula（激光干涉星云场） ==================== */
  function buildNebulaCenterHtml(m, scheme, zh) {
    const q = m.quota || {};
    const qGroups = ['gemini', 'claude_gpt', 'orchestrator'];
    const groupTabsHtml = qGroups.map((g) => (
      \`<button type="button" class="gk-holo-gtab\${q.activeGroup === g ? ' is-on' : ''}" data-td-qgroup="\${g}">\${escapeHtml(getGroupLabel(g, zh))}</button>\`
    )).join('');
    const fhVal = q.synced && q.fiveHourRemainingPct !== null ? (q.fiveHourRemainingPct + '%') : (zh ? '待同步' : 'Sync');
    const wkVal = q.synced && q.weeklyRemainingPct !== null ? (q.weeklyRemainingPct + '%') : (zh ? '待同步' : 'Sync');

    return \`
      <div class="gk-holo-gtabs">\${groupTabsHtml}</div>
      \${buildInterferenceQuotaSvg(m, scheme, 138)}
      <div class="gk-holo-sub" style="display:flex;gap:10px;align-items:center;">
        <span>5h <strong style="color:var(--holo-cyan);">\${fhVal}</strong></span>
        <span>Weekly <strong style="color:var(--holo-violet);">\${wkVal}</strong></span>
      </div>
      \${!q.synced ? \`
        <button type="button" class="gk-holo-btn is-sync-pulse" data-td-sync-quota="1" style="font-size:10.5px;">
          \${syncingQuota ? '✦ 扫描相位中…' : '✦ 相位失锁 · 同步配额'}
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
          <circle class="gk-hn-tether-ring" cx="0" cy="0" r="9" />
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
            <span class="gk-holo-kicker" style="margin:0;">✦ \${zh ? '18 周 3D 全息星云点阵 · 悬停触发激光牵引读数' : '18-Week Holographic Nebula · Hover for Laser Tether'}</span>
            <span class="gk-hn-reticle" data-hn-reticle="1">\${escapeHtml(curRoleMeta.name)} · \${escapeHtml(m.commentary.slice(0, 36))}</span>
          </div>
          <div data-hn-slot="cloud">\${buildNebulaTerrainHtml(m, scheme, 'nebula')}</div>
        </div>
      </div>
    \`;
  }

  /* ==================== 7. 锁相微缩浮标 (Pin) 渲染 ==================== */
  function renderHoloPinBeaconHtml(m, scheme, zh) {
    const q = m.quota || {};
    const qStr = q.synced && q.effectiveRemainingPct !== null ? (q.effectiveRemainingPct + '%') : (zh ? '失锁' : 'Sync');
    const ctxScale = (Math.max(4, Math.min(100, Number(m.current.contextPct) || 0)) / 100).toFixed(4);
    return \`
      \${buildHoloTriggerSvg('holo-nebula', m, scheme)}
      <div class="gk-pin-metrics">
        <div>
          <strong style="color:var(--holo-cyan);">CTX \${m.current.contextPct}%</strong>
          <span style="margin-left:5px;color:var(--holo-violet);">Q \${qStr}</span>
        </div>
        <div class="gk-pin-ray">
          <span class="gk-pin-ray-fill" style="transform:scaleX(\${ctxScale});"></span>
        </div>
      </div>
      <button type="button" class="gk-pin-close" data-td-pin-close="1" title="解除锁相">✕</button>
    \`;
  }

  /* ==================== 8. 光锥 Canvas 2D 体积光 + 对象池光子引擎 ==================== */
  function createHoloConeCanvasEngine(perf) {
    let canvas = null;
    let g = null;
    let rafId = 0;
    let lastTs = 0;
    let simTime = 0;
    let width = 0;
    let height = 0;
    let dpr = 1;
    let originRatio = 0.5;
    let scheme = 'dark';
    let offline = false;
    let active = false;
    let staticDrawn = false;
    const activePhotons = [];

    const photonPool = perf.createObjectPool(
      () => ({ x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, r: 1.5, tint: 0 }),
      (p) => { p.x = 0; p.y = 0; p.vx = 0; p.vy = 0; p.life = 0; p.maxLife = 1; p.r = 1.5; p.tint = 0; },
      64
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
      if (activePhotons.length >= 44) return;
      const p = photonPool.acquire();
      const baseX = width * originRatio;
      const yFrac = typeof initialYRatio === 'number' ? initialYRatio : (0.04 + Math.random() * 0.12);
      const spread = (width * 0.44) * yFrac + 18;
      p.x = baseX + (Math.random() * 2 - 1) * spread;
      p.y = height - 20 - yFrac * (height - 40);
      p.vx = ((p.x - baseX) / Math.max(40, width)) * (14 + Math.random() * 14);
      p.vy = -(22 + Math.random() * 26);
      p.life = typeof initialYRatio === 'number' ? Math.random() * 2.5 : 0;
      p.maxLife = 2.6 + Math.random() * 2.4;
      p.r = 1.1 + Math.random() * 1.4;
      p.tint = Math.random() > 0.48 ? 0 : (Math.random() > 0.5 ? 1 : 2);
      activePhotons.push(p);
    }

    function resize() {
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      width = Math.max(120, Math.round(rect.width || 680));
      height = Math.max(120, Math.round(rect.height || 410));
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
      const oy = perf.snapPixel(height - 16);
      const topLeftX = perf.snapPixel(Math.max(12, ox - width * 0.48));
      const topRightX = perf.snapPixel(Math.min(width - 12, ox + width * 0.48));

      // 1. 体积光锥主体渐变（纯渐变无模糊滤镜开销）
      const coneGrad = g.createLinearGradient(ox, oy, ox, 10);
      if (offline) {
        coneGrad.addColorStop(0, isLight ? 'rgba(217,119,6,0.28)' : 'rgba(245,158,11,0.34)');
        coneGrad.addColorStop(0.45, isLight ? 'rgba(245,158,11,0.12)' : 'rgba(245,158,11,0.13)');
        coneGrad.addColorStop(1, 'rgba(245,158,11,0)');
      } else if (isLight) {
        coneGrad.addColorStop(0, 'rgba(2,132,199,0.26)');
        coneGrad.addColorStop(0.38, 'rgba(99,102,241,0.14)');
        coneGrad.addColorStop(0.72, 'rgba(217,119,6,0.08)');
        coneGrad.addColorStop(1, 'rgba(255,255,255,0)');
      } else {
        coneGrad.addColorStop(0, 'rgba(56,189,248,0.34)');
        coneGrad.addColorStop(0.42, 'rgba(139,92,246,0.15)');
        coneGrad.addColorStop(0.78, 'rgba(56,189,248,0.05)');
        coneGrad.addColorStop(1, 'rgba(56,189,248,0)');
      }
      g.fillStyle = coneGrad;
      g.beginPath();
      g.moveTo(ox - 16, oy);
      g.lineTo(topLeftX, 8);
      g.lineTo(topRightX, 8);
      g.lineTo(ox + 16, oy);
      g.closePath();
      g.fill();

      // 2. 光锥边界相干激光丝 + RGB 微色散边
      g.lineWidth = 1;
      g.strokeStyle = offline
        ? 'rgba(245,158,11,0.44)'
        : (isLight ? 'rgba(2,132,199,0.36)' : 'rgba(56,189,248,0.42)');
      g.beginPath();
      g.moveTo(ox - 14, oy);
      g.lineTo(topLeftX, 10);
      g.moveTo(ox + 14, oy);
      g.lineTo(topRightX, 10);
      g.stroke();

      g.strokeStyle = offline
        ? 'rgba(251,191,36,0.26)'
        : (isLight ? 'rgba(124,58,237,0.26)' : 'rgba(167,139,250,0.30)');
      g.beginPath();
      g.moveTo(ox - 12, oy);
      g.lineTo(topLeftX + 8, 12);
      g.moveTo(ox + 12, oy);
      g.lineTo(topRightX - 8, 12);
      g.stroke();

      // 3. 3 道慢速漂移全息干涉波弧
      const wavePhase = (simTime * 0.24) % 1;
      for (let i = 0; i < 3; i += 1) {
        const f = (wavePhase + i / 3) % 1;
        const wy = perf.snapPixel(oy - 24 - f * (height - 70));
        const rx = Math.max(24, Math.round(18 + f * (width * 0.36)));
        const alpha = Math.sin(Math.PI * f) * (isLight ? 0.22 : 0.24);
        g.strokeStyle = offline
          ? 'rgba(245,158,11,' + alpha.toFixed(3) + ')'
          : (i % 2 === 0
              ? (isLight ? 'rgba(2,132,199,' + alpha.toFixed(3) + ')' : 'rgba(56,189,248,' + alpha.toFixed(3) + ')')
              : (isLight ? 'rgba(124,58,237,' + alpha.toFixed(3) + ')' : 'rgba(167,139,250,' + alpha.toFixed(3) + ')'));
        g.beginPath();
        g.ellipse(ox, wy, rx, Math.max(4, Math.round(rx * 0.085)), 0, 0, Math.PI * 2);
        g.stroke();
      }

      // 4. 对象池上浮微光子（无热循环滤镜开销，零对象分配）
      if (dt > 0) {
        if (activePhotons.length < 36 && Math.random() < 0.45) {
          spawnPhoton();
        }
        for (let i = activePhotons.length - 1; i >= 0; i -= 1) {
          const p = activePhotons[i];
          p.life += dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          if (p.life >= p.maxLife || p.y < 10) {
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
        const alpha = Math.max(0.05, env * (isLight ? 0.62 : 0.78));
        g.fillStyle = offline
          ? 'rgba(251,191,36,' + alpha.toFixed(3) + ')'
          : (p.tint === 0
              ? (isLight ? 'rgba(2,132,199,' + alpha.toFixed(3) + ')' : 'rgba(125,211,252,' + alpha.toFixed(3) + ')')
              : (p.tint === 1
                  ? (isLight ? 'rgba(99,102,241,' + alpha.toFixed(3) + ')' : 'rgba(196,181,253,' + alpha.toFixed(3) + ')')
                  : (isLight ? 'rgba(217,119,6,' + alpha.toFixed(3) + ')' : 'rgba(244,114,182,' + alpha.toFixed(3) + ')')));
        const px = perf.snapPixel(p.x);
        const py = perf.snapPixel(p.y);
        g.beginPath();
        g.arc(px, py, p.r, 0, Math.PI * 2);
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
        originRatio = Math.max(0.12, Math.min(0.88, Number(o.originRatio ?? 0.5)));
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
          for (let i = 0; i < 24; i += 1) spawnPhoton(Math.random());
        }
        active = true;
        staticDrawn = false;
        syncRun();
      },
      updateOpts(opts) {
        const o = opts || {};
        if (Number.isFinite(Number(o.originRatio))) originRatio = Math.max(0.12, Math.min(0.88, Number(o.originRatio)));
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

  /* ==================== 9. 全息光学战报 PNG 导出（纯前端 Canvas 2D，无跨域污染） ==================== */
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
    const fontSans = '-apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif';

    // 1. 光学虚空 / 雪泉晶面底色（无矩形卡片框）
    const bgGrad = c.createLinearGradient(0, 0, W, H);
    if (isDark) {
      bgGrad.addColorStop(0, '#050918');
      bgGrad.addColorStop(0.5, '#0D102D');
      bgGrad.addColorStop(1, '#07142A');
    } else {
      bgGrad.addColorStop(0, '#F7FAFF');
      bgGrad.addColorStop(0.5, '#EEF4FF');
      bgGrad.addColorStop(1, '#F6F0FF');
    }
    c.fillStyle = bgGrad;
    c.fillRect(0, 0, W, H);

    // 底部发射晶座向上投射体积光锥
    const coneG = c.createLinearGradient(W / 2, H - 24, W / 2, 40);
    if (isOfflineMode) {
      coneG.addColorStop(0, isDark ? 'rgba(245,158,11,0.30)' : 'rgba(217,119,6,0.22)');
      coneG.addColorStop(0.5, 'rgba(245,158,11,0.08)');
      coneG.addColorStop(1, 'rgba(245,158,11,0)');
    } else if (isDark) {
      coneG.addColorStop(0, 'rgba(56,189,248,0.28)');
      coneG.addColorStop(0.45, 'rgba(139,92,246,0.14)');
      coneG.addColorStop(1, 'rgba(56,189,248,0)');
    } else {
      coneG.addColorStop(0, 'rgba(2,132,199,0.20)');
      coneG.addColorStop(0.42, 'rgba(99,102,241,0.12)');
      coneG.addColorStop(0.75, 'rgba(217,119,6,0.06)');
      coneG.addColorStop(1, 'rgba(255,255,255,0)');
    }
    c.fillStyle = coneG;
    c.beginPath();
    c.moveTo(W / 2 - 42, H - 18);
    c.lineTo(70, 36);
    c.lineTo(W - 70, 36);
    c.lineTo(W / 2 + 42, H - 18);
    c.closePath();
    c.fill();

    // 确定性微光子点缀
    for (let i = 0; i < 72; i += 1) {
      const sx = perf.snapPixel(((i * 197 + 43) % (W - 80)) + 40);
      const sy = perf.snapPixel(((i * 113 + 29) % (H - 80)) + 40);
      const sr = i % 4 === 0 ? 2 : 1.1;
      c.fillStyle = isDark
        ? 'rgba(186,230,253,' + (0.16 + (i % 5) * 0.1).toFixed(2) + ')'
        : 'rgba(14,165,233,' + (0.12 + (i % 4) * 0.06).toFixed(2) + ')';
      c.beginPath();
      c.arc(sx, sy, sr, 0, Math.PI * 2);
      c.fill();
    }

    const inkMain = isDark ? '#F0F9FF' : '#1E1B4B';
    const inkSub = isDark ? '#94A3B8' : '#475569';
    const cCyan = isOfflineMode ? '#F59E0B' : (isDark ? '#38BDF8' : '#0284C7');
    const cViolet = isOfflineMode ? '#D97706' : (isDark ? '#A78BFA' : '#6366F1');
    const cEmerald = isDark ? '#34D399' : '#059669';
    const cAmber = isDark ? '#FBBF24' : '#D97706';

    // 顶部光学激光分界线（无边框盒）
    const railG = c.createLinearGradient(56, 0, W - 56, 0);
    railG.addColorStop(0, 'rgba(56,189,248,0)');
    railG.addColorStop(0.25, cCyan);
    railG.addColorStop(0.55, cViolet);
    railG.addColorStop(0.85, cAmber);
    railG.addColorStop(1, 'rgba(245,158,11,0)');
    c.fillStyle = railG;
    c.fillRect(56, 114, W - 112, 1.5);

    c.fillStyle = inkMain;
    c.font = '800 28px ' + fontSans;
    c.fillText('△ GEMINEKO HIVE · 全息光学算力战报', 56, 72);

    const nowD = new Date();
    const dateStr = nowD.getFullYear() + '-' + String(nowD.getMonth() + 1).padStart(2, '0') + '-' + String(nowD.getDate()).padStart(2, '0') + ' ' + String(nowD.getHours()).padStart(2, '0') + ':' + String(nowD.getMinutes()).padStart(2, '0');
    c.fillStyle = inkSub;
    c.font = '600 14px ' + fontSans;
    const planBadge = m.quota.planLabel ? (' · ' + m.quota.planLabel) : '';
    c.fillText('全息光学遥测投影 · ' + dateStr + planBadge + (isOfflineMode ? ' · 低功耗缓存光束' : ''), 58, 100);

    // 左区：双层激光干涉配额环（无矩形框）
    const cx = 216;
    const cy = 286;
    c.fillStyle = cCyan;
    c.font = '800 14px ' + fontSans;
    c.fillText('◎ 双层激光干涉配额环', 72, 154);

    const q = m.quota;
    const wkVal = q.synced && q.weeklyRemainingPct !== null ? q.weeklyRemainingPct : (q.synced ? q.effectiveRemainingPct : null);
    const fhVal = q.synced && q.fiveHourRemainingPct !== null ? q.fiveHourRemainingPct : (q.synced ? q.effectiveRemainingPct : null);

    const drawRing = (r, lw, pct, col, dashed) => {
      c.save();
      c.beginPath();
      c.arc(cx, cy, r, 0, Math.PI * 2);
      c.strokeStyle = isDark ? 'rgba(148,163,184,0.16)' : 'rgba(99,102,241,0.14)';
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
    drawRing(92, 9, wkVal, wkVal !== null ? (wkVal <= 20 ? '#FB7185' : cViolet) : '#94A3B8', wkVal === null);
    drawRing(66, 8, fhVal, fhVal !== null ? (fhVal <= 20 ? '#F59E0B' : cCyan) : '#94A3B8', fhVal === null);

    c.fillStyle = inkMain;
    c.textAlign = 'center';
    c.font = '900 ' + (q.synced ? '32px ' : '22px ') + fontSans;
    c.fillText(q.synced && q.effectiveRemainingPct !== null ? (q.effectiveRemainingPct + '%') : '待同步', cx, cy + 6);
    c.fillStyle = q.synced ? inkSub : '#F59E0B';
    c.font = '700 13px ' + fontSans;
    c.fillText(q.synced ? '相干余量' : '相位失锁', cx, cy + 28);
    c.textAlign = 'left';

    c.font = '700 14px ' + fontSans;
    c.fillStyle = cCyan;
    c.fillText('5h 滚动环：' + (fhVal !== null ? (fhVal + '%') : '待同步'), 92, 424);
    c.fillStyle = cViolet;
    c.fillText('Weekly 周环：' + (wkVal !== null ? (wkVal + '%') : '待同步'), 92, 452);

    // 中区上：三棱镜分光折射束（上下文 / 缓存 / 省流）
    c.fillStyle = cCyan;
    c.font = '800 14px ' + fontSans;
    c.fillText('◇ 棱镜分光折射束 · 上下文 / 缓存', 416, 154);

    // 三棱镜本体
    c.beginPath();
    c.moveTo(474, 182);
    c.lineTo(524, 286);
    c.lineTo(424, 286);
    c.closePath();
    c.fillStyle = isDark ? 'rgba(56,189,248,0.14)' : 'rgba(224,242,254,0.68)';
    c.fill();
    c.strokeStyle = cCyan;
    c.lineWidth = 1.6;
    c.stroke();

    const ctxPct = Math.max(0, Math.min(100, Number(m.current.contextPct) || 0));
    const cachePct = Math.max(0, Math.min(100, Number(m.today.cacheHitPct || m.current.cacheHitPct) || 0));
    const rays = [
      { y1: 214, y2: 194, pct: ctxPct, col: ctxPct >= 85 ? '#FB7185' : cCyan, label: '上下文 ' + ctxPct + '%' },
      { y1: 238, y2: 238, pct: cachePct, col: cEmerald, label: '缓存折射 ' + cachePct + '%' },
      { y1: 262, y2: 282, pct: Math.min(100, Math.round(cachePct * 0.75 + 15)), col: cAmber, label: '今日吞吐 ' + formatCompactTokens(m.today.totalTokens) },
    ];
    rays.forEach((ray) => {
      const endX = perf.snapPixel(536 + (162 * Math.max(12, ray.pct)) / 100);
      c.strokeStyle = ray.col;
      c.lineWidth = 4;
      c.beginPath();
      c.moveTo(498, ray.y1);
      c.lineTo(endX, ray.y2);
      c.stroke();
      c.fillStyle = ray.col;
      c.beginPath();
      c.arc(endX, ray.y2, 4.5, 0, Math.PI * 2);
      c.fill();
      c.font = '800 14px ' + fontSans;
      c.fillText(ray.label, 712, ray.y2 + 5);
    });

    // 中区下：18 周 3D 透视全息星云地形
    c.fillStyle = cViolet;
    c.font = '800 14px ' + fontSans;
    c.fillText('✦ 18 周 3D 全息星云地形', 416, 344);
    const hm = m.heatmap18w || [];
    for (let w = 0; w < 18; w += 1) {
      for (let d = 0; d < 7; d += 1) {
        const item = hm[w * 7 + d];
        const lv = item ? Number(item.level) || 0 : 0;
        const baseX = perf.snapPixel(424 + w * 20.5 + d * 4.5);
        const baseY = perf.snapPixel(376 + d * 14.5);
        const lift = lv * 5.5;
        const col = lv === 0
          ? (isDark ? 'rgba(148,163,184,0.22)' : 'rgba(99,102,241,0.24)')
          : ['#38BDF8', '#818CF8', '#C084FC', '#FDE047'][lv - 1];
        if (lift > 0) {
          c.strokeStyle = col;
          c.lineWidth = 1.2;
          c.beginPath();
          c.moveTo(baseX, baseY);
          c.lineTo(baseX, perf.snapPixel(baseY - lift));
          c.stroke();
        }
        c.fillStyle = col;
        c.beginPath();
        c.arc(baseX, perf.snapPixel(baseY - lift), [1.8, 2.6, 3.4, 4.3, 5.2][lv] || 1.8, 0, Math.PI * 2);
        c.fill();
      }
    }

    // 右区：5 角色光谱波长射线
    c.fillStyle = cCyan;
    c.font = '800 14px ' + fontSans;
    c.fillText('⚡ 5 角色光谱轨道', 862, 154);

    const roleRows = m.roles || [];
    roleRows.forEach((r, idx) => {
      const ry = 204 + idx * 54;
      c.fillStyle = inkMain;
      c.font = '800 14px ' + fontSans;
      c.fillText((r.isMvp ? '★ ' : '') + r.name, 862, ry);
      c.fillStyle = inkSub;
      c.textAlign = 'right';
      c.font = '700 13px ' + fontSans;
      c.fillText(r.turns + '轮 · ' + r.sharePct + '%', 1138, ry);
      c.textAlign = 'left';

      c.strokeStyle = isDark ? 'rgba(148,163,184,0.22)' : 'rgba(99,102,241,0.18)';
      c.lineWidth = 1.2;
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

    // 底部浮空点评激光带 + 发射晶座矢量标
    c.fillStyle = railG;
    c.fillRect(56, 540, W - 112, 1.2);
    const curRole = ROLE_META[m.current.role] || ROLE_META.neon;
    c.fillStyle = curRole.c1;
    c.font = '800 15px ' + fontSans;
    c.fillText('✦ ' + curRole.name + ' 全息战报点评', 66, 576);
    c.fillStyle = inkMain;
    c.font = '600 17px ' + fontSans;
    const commentTxt = String(m.commentary || '');
    c.fillText(commentTxt.length > 56 ? commentTxt.slice(0, 55) + '…' : commentTxt, 66, 610);

    c.fillStyle = inkSub;
    c.font = '600 12px ' + fontSans;
    c.textAlign = 'right';
    c.fillText('Gemineko Hive · Holographic Telemetry Deck', W - 62, 646);
    c.textAlign = 'left';

    return canvas;
  }
`;
}
