/**
 * @file Gemineko Hive 侧边栏「高定光学主题商店 × 精细主题工坊」前端控制器。
 * 在打包阶段通过 build-bundle.mjs 内联至 dist/gemineko-hive.js。
 */

function escWorkshopHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * 初始化侧边栏双 Tab 主题商店/工坊控制器。
 * @param {{ hostApi: Function, sidecarBanner: (text: string) => void, onThemeConfigChange?: (cfg: any) => void }} deps
 */
export function createThemeWorkshopController(deps) {
  const urlParams = typeof window !== 'undefined' ? new URLSearchParams(window.location.search || '') : new URLSearchParams();
  const isEmbedWorkshop = urlParams.get('embed') === 'workshop';
  const ALLOWED_TABS = new Set(['store', 'workshop', 'achievements']);
  const initTabParam = String(urlParams.get('tab') || '').trim().toLowerCase();
  let userClosedManually = false;

  const state = {
    open: false,
    tab: ALLOWED_TABS.has(initTabParam) ? initTabParam : 'store',
    config: null,
    presets: {},
    rolePalettes: {},
    eggCatalog: [],
    brand: null,
    registry: [],
    registrySource: 'bundled',
    github: null,
    startupAsar: null,
    startupCmdHint: '',
    lastEventSeq: 0,
    loading: false,
    warning: '',
    exportedPack: null,
    exportDraft: { name: '', authorName: '', description: '' },
    alchemy: null,
    hostAsar: null,
    hostAsarCmdHint: '',
    achievementsData: null,
    voiceStatus: null,
  };

  const TYPO_STORAGE_KEY = 'gemineko_typography_v1';
  const SPRITE_Q_KEY = 'gemineko_sprite_quality_v1';
  const DOCK_STORAGE_KEY = 'gemineko_dock_prefs_v1';

  function normDockPrefs(val, base) {
    const d = val && typeof val === 'object' ? val : {};
    const b = base && typeof base === 'object' ? base : { side: 'left', catSize: 100, badgeScale: 120, sidecarAvatarSize: 64 };
    const clampInt = (v, min, max, fb) => {
      const n = Number(v);
      return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : fb;
    };
    const side = d.side === 'right' || d.side === 'left'
      ? d.side
      : (b.side === 'right' ? 'right' : 'left');
    return {
      side,
      catSize: clampInt(d.catSize, 52, 140, b.catSize ?? 100),
      badgeScale: clampInt(d.badgeScale, 85, 150, b.badgeScale ?? 120),
      sidecarAvatarSize: clampInt(d.sidecarAvatarSize, 44, 112, b.sidecarAvatarSize ?? 64),
    };
  }

  function readLocalDock() {
    try {
      const raw = localStorage.getItem(DOCK_STORAGE_KEY);
      if (!raw) return null;
      return normDockPrefs(JSON.parse(raw));
    } catch {
      return null;
    }
  }

  function writeLocalDock(dock) {
    if (!dock || typeof dock !== 'object') return null;
    const clean = normDockPrefs(dock, readLocalDock());
    try { localStorage.setItem(DOCK_STORAGE_KEY, JSON.stringify(clean)); } catch {}
    return clean;
  }

  function normalizeSpriteQ(val) {
    const s = String(val || '');
    return s === '384' || s === '512' || s === '1024' ? s : '';
  }

  function readLocalSpriteQ() {
    try {
      return normalizeSpriteQ(localStorage.getItem(SPRITE_Q_KEY));
    } catch {
      return '';
    }
  }

  function writeLocalSpriteQ(q) {
    const clean = normalizeSpriteQ(q);
    if (!clean) return '';
    try { localStorage.setItem(SPRITE_Q_KEY, clean); } catch {}
    return clean;
  }

  function readLocalTypo() {
    try {
      const raw = localStorage.getItem(TYPO_STORAGE_KEY);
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

  function writeLocalTypo(typo) {
    if (!typo || typeof typo !== 'object') return null;
    const clean = {
      sidecarFontSize: Math.max(11, Math.min(22, Math.round(Number(typo.sidecarFontSize) || 14))),
      hostFontScale: Math.max(85, Math.min(135, Math.round(Number(typo.hostFontScale) || 100))),
    };
    try { localStorage.setItem(TYPO_STORAGE_KEY, JSON.stringify(clean)); } catch {}
    return clean;
  }

  function withLocalTypo(cfg, fallbackTypo, fallbackSpriteQ, fallbackDock) {
    if (!cfg || typeof cfg !== 'object') return cfg;
    const out = { ...cfg };
    if (out.typography && typeof out.typography === 'object') {
      writeLocalTypo(out.typography);
    } else {
      out.typography = fallbackTypo || readLocalTypo() || { sidecarFontSize: 14, hostFontScale: 100 };
    }
    if (out.dock && typeof out.dock === 'object') {
      out.dock = writeLocalDock(out.dock);
    } else {
      out.dock = normDockPrefs(fallbackDock || readLocalDock());
    }
    const cfgQ = normalizeSpriteQ(out.spriteQuality);
    if (cfgQ) {
      writeLocalSpriteQ(cfgQ);
      out.spriteQuality = cfgQ;
    } else {
      out.spriteQuality = normalizeSpriteQ(fallbackSpriteQ) || readLocalSpriteQ() || '1024';
    }
    return out;
  }

  function notifyHostTheme(cfg, hostScheme) {
    if (cfg && typeof deps.onThemeConfigChange === 'function') {
      deps.onThemeConfigChange(cfg, hostScheme);
    }
  }

  function getRoot() {
    let el = document.getElementById('gn-theme-workshop');
    if (el) return el;
    el = document.createElement('section');
    el.id = 'gn-theme-workshop';
    el.className = 'gn-workshop-drawer hidden';
    const sidecarShell = document.getElementById('gemineko-sidecar-shell');
    if (sidecarShell) {
      sidecarShell.appendChild(el);
      return el;
    }
    const hdr = document.querySelector('#board > header.header') || document.body.firstChild;
    if (hdr && hdr.parentElement) {
      hdr.parentElement.insertBefore(el, hdr.nextSibling);
    } else {
      document.body.prepend(el);
    }
    return el;
  }

  function showWorkshopToast(msg, isWarn = false) {
    state.warning = msg || '';
    const el = getRoot().querySelector('.gn-ws-status');
    if (el) {
      el.textContent = msg || '';
      el.classList.toggle('is-warn', Boolean(isWarn));
    }
  }

  async function openExternal(url) {
    const safeUrl = String(url || state.brand?.repoUrl || 'https://github.com/AEmbers/gemineko-hive');
    try {
      const res = await deps.hostApi('/api/open-external', {
        method: 'POST',
        body: JSON.stringify({ url: safeUrl }),
      });
      if (res?.ok) return true;
    } catch {
      /* fallback */
    }
    try { window.open(safeUrl, '_blank', 'noopener,noreferrer'); } catch {}
    return false;
  }

  async function loadConfig(forceRefresh = false) {
    if (state.loading) return;
    state.loading = true;
    try {
      const suffix = forceRefresh ? '?refresh=1' : '';
      const [cfgRes, regRes, ghRes, hostAsarRes, startupAsarRes, achRes, voiceRes] = await Promise.all([
        deps.hostApi('/api/theme/config'),
        deps.hostApi(`/api/store/registry${suffix}`),
        deps.hostApi(`/api/github/status${suffix}`),
        deps.hostApi('/api/host-asar/status').catch(() => null),
        deps.hostApi('/api/startup-asar/status').catch(() => null),
        deps.hostApi('/api/achievements').catch(() => null),
        deps.hostApi('/api/voice/status').catch(() => null),
      ]);
      if (cfgRes?.ok) {
        state.config = withLocalTypo(cfgRes.config);
        state.presets = cfgRes.presets || {};
        state.rolePalettes = cfgRes.rolePalettes || {};
        if (Array.isArray(cfgRes.eggCatalog)) state.eggCatalog = cfgRes.eggCatalog;
        if (cfgRes.brand) state.brand = cfgRes.brand;
        notifyHostTheme(state.config, cfgRes.hostScheme);
      }
      if (achRes?.ok) state.achievementsData = achRes;
      if (voiceRes?.ok) state.voiceStatus = voiceRes;
      if (regRes?.ok) {
        state.registry = Array.isArray(regRes.registry) ? regRes.registry : [];
        state.registrySource = regRes.source || 'bundled';
        if (regRes.brand) state.brand = regRes.brand;
      }
      if (ghRes?.ok) {
        state.github = ghRes;
      }
      if (hostAsarRes?.ok) {
        state.hostAsar = hostAsarRes;
      }
      if (startupAsarRes?.ok) {
        state.startupAsar = startupAsarRes;
      }
      render();
    } catch {
      /* ignore */
    } finally {
      state.loading = false;
    }
  }

  async function savePatch(patch) {
    let optimisticTypo = null;
    let optimisticQ = '';
    let optimisticDock = null;
    if (patch?.typography && typeof patch.typography === 'object') {
      optimisticTypo = writeLocalTypo({ ...(state.config?.typography || readLocalTypo() || { sidecarFontSize: 14, hostFontScale: 100 }), ...patch.typography });
      if (state.config && optimisticTypo) {
        state.config = { ...state.config, typography: optimisticTypo };
        notifyHostTheme(state.config);
      }
    }
    if (patch?.dock && typeof patch.dock === 'object') {
      optimisticDock = writeLocalDock({ ...(state.config?.dock || readLocalDock()), ...patch.dock });
      if (state.config && optimisticDock) {
        state.config = { ...state.config, dock: optimisticDock };
        notifyHostTheme(state.config);
      }
    }
    if (patch?.spriteQuality) {
      optimisticQ = writeLocalSpriteQ(patch.spriteQuality);
      if (state.config && optimisticQ) {
        state.config = { ...state.config, spriteQuality: optimisticQ };
        notifyHostTheme(state.config);
        render();
      }
    }
    try {
      const data = await deps.hostApi('/api/theme/config', {
        method: 'POST',
        body: JSON.stringify(patch),
      });
      if (data?.ok && data.config) {
        state.config = withLocalTypo(data.config, optimisticTypo, optimisticQ, optimisticDock);
        notifyHostTheme(state.config);
        render();
        showWorkshopToast(data.warning ? `已保存，壁纸提示：${data.warning}` : '✨ 已即时同步到主窗口与基米窝', Boolean(data.warning));
      }
    } catch (err) {
      showWorkshopToast(`同步失败: ${err?.message || err}`, true);
    }
  }

  async function resetConfig() {
    try { localStorage.removeItem(TYPO_STORAGE_KEY); localStorage.removeItem(SPRITE_Q_KEY); localStorage.removeItem(DOCK_STORAGE_KEY); } catch {}
    try {
      const data = await deps.hostApi('/api/theme/reset', { method: 'POST', body: '{}' });
      if (data?.ok && data.config) {
        state.config = {
          ...data.config,
          typography: data.config.typography || { sidecarFontSize: 14, hostFontScale: 100 },
          dock: normDockPrefs(data.config.dock),
          spriteQuality: normalizeSpriteQ(data.config.spriteQuality) || '512',
        };
        notifyHostTheme(state.config);
        render();
        showWorkshopToast('已恢复默认《基米窝》官方旗舰配置');
      }
    } catch {}
  }

  async function activatePack(packId) {
    try {
      const data = await deps.hostApi('/api/store/activate', {
        method: 'POST',
        body: JSON.stringify({ packId, syncBasePreset: true }),
      });
      if (data?.ok && data.config) {
        state.config = data.config;
        notifyHostTheme(state.config);
        await loadConfig();
        showWorkshopToast(`✨ 已应用主题「${data.config.activeThemePack?.name || '基米窝官方旗舰'}」`);
      } else {
        showWorkshopToast(data?.error || '启用主题失败', true);
      }
    } catch (err) {
      showWorkshopToast(`启用失败: ${err?.message || err}`, true);
    }
  }

  async function installAndActivate(payload) {
    showWorkshopToast('正在校验并安装社区主题包...');
    try {
      const data = await deps.hostApi('/api/store/install', {
        method: 'POST',
        body: JSON.stringify({ ...payload, activate: true }),
      });
      if (data?.ok) {
        state.config = data.config || state.config;
        notifyHostTheme(state.config);
        await loadConfig();
        const warnTxt = data.warnings?.length ? `（已安全清洗 ${data.warnings.length} 项）` : '';
        showWorkshopToast(`🎉 已安装并启用「${data.pack?.name || data.pack?.id}」${warnTxt}`);
      } else {
        showWorkshopToast(data?.error || '安装失败', true);
      }
    } catch (err) {
      showWorkshopToast(`安装失败: ${err?.message || err}`, true);
    }
  }

  async function uninstallPack(packId) {
    try {
      const data = await deps.hostApi('/api/store/uninstall', {
        method: 'POST',
        body: JSON.stringify({ packId }),
      });
      if (data?.ok) {
        state.config = data.config || state.config;
        notifyHostTheme(state.config);
        await loadConfig();
        showWorkshopToast(`已卸载本地主题 ${packId}`);
      } else {
        showWorkshopToast(data?.error || '卸载失败', true);
      }
    } catch (err) {
      showWorkshopToast(`卸载失败: ${err?.message || err}`, true);
    }
  }

  async function copyClipboardSafe(text) {
    if (!text) return false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch {}
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0;';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return Boolean(ok);
    } catch {
      return false;
    }
  }

  async function installFromSmartInput(rawInput) {
    const raw = String(rawInput || '').trim();
    if (!raw) {
      showWorkshopToast('请先粘贴好友分享的皮肤口令（GHIVE1:...）或主题链接', true);
      return;
    }
    if (/GHIVE1:[A-Za-z0-9_-]{16,16000}/.test(raw)) {
      await installAndActivate({ shareCode: raw });
      return;
    }
    if (/^https:\/\//i.test(raw)) {
      await installAndActivate({ url: raw });
      return;
    }
    if (raw.startsWith('{')) {
      try {
        const parsed = JSON.parse(raw);
        await installAndActivate({ pack: parsed });
      } catch {
        showWorkshopToast('主题内容格式无法识别，请确认是否复制完整', true);
      }
      return;
    }
    showWorkshopToast('请粘贴好友分享的 GHIVE1 皮肤口令，或点击下方选择皮肤文件', true);
  }

  function focusEngineCard(cardId) {
    const card = document.getElementById(cardId);
    if (!card) return;
    card.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
    card.classList.remove('is-focus-pulse');
    void card.offsetWidth;
    card.classList.add('is-focus-pulse');
    setTimeout(() => card.classList.remove('is-focus-pulse'), 1400);
    const focusField = card.querySelector('textarea, input');
    try { focusField?.focus?.({ preventScroll: true }); } catch {}
  }

  function readShareDraftFromDom() {
    const root = document.getElementById('gn-theme-workshop');
    if (!root) return { ...(state.exportDraft || {}) };
    const getVal = (k) => String(root.querySelector(`[data-ws-exp="${k}"]`)?.value || '').trim();
    const draft = {
      name: getVal('name'),
      authorName: getVal('authorName'),
      description: getVal('description'),
    };
    state.exportDraft = draft;
    return draft;
  }

  async function exportCurrentPack(meta, mode = 'file') {
    try {
      const payload = meta && typeof meta === 'object' ? { ...meta } : readShareDraftFromDom();
      state.exportDraft = {
        name: String(payload.name || ''),
        authorName: String(payload.authorName || ''),
        description: String(payload.description || ''),
      };
      const data = await deps.hostApi('/api/store/export', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      if (data?.ok && data.pack) {
        state.exportedPack = data;
        if (mode === 'code') {
          const copyText = data.shareText || data.shareCode || JSON.stringify(data.pack, null, 2);
          await copyClipboardSafe(copyText);
          render();
          showWorkshopToast('🎉 皮肤口令已复制！直接发给微信好友、小红书或评论区，别人一粘就能穿上~');
          return;
        }
        if (mode === 'submit') {
          await copyClipboardSafe(JSON.stringify(data.pack, null, 2));
          render();
          showWorkshopToast('🚀 皮肤配置已自动复制到剪贴板，正在打开投稿页，直接粘贴提交即可！');
          void openExternal(data.submitUrl || state.brand?.submitThemeUrl || 'https://github.com/AEmbers/gemineko-hive/issues/new?template=theme-submission.yml');
          return;
        }
        const jsonStr = JSON.stringify(data.pack, null, 2);
        const blob = new Blob([jsonStr], { type: 'application/json' });
        const blobUrl = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = blobUrl;
        a.download = data.filename || `${data.pack.id}.gemineko-theme.json`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(blobUrl), 1500);
        await copyClipboardSafe(jsonStr);
        render();
        showWorkshopToast(`💾 已保存皮肤文件 ${data.filename}（可发给好友拖入即用）`);
      } else {
        showWorkshopToast(data?.error || '生成皮肤失败', true);
      }
    } catch (err) {
      showWorkshopToast(`生成皮肤失败: ${err?.message || err}`, true);
    }
  }

  const MCP_STUDIO_PROMPT_PREFIX = '请使用 Gemineko Theme Studio MCP（先调 theme_studio_get_spec）帮我定制一套全控件皮肤并实时热预览，我想要的风格是：';

  async function launchMcpStudioChat() {
    await copyClipboardSafe(MCP_STUDIO_PROMPT_PREFIX);
    try {
      await deps.hostApi('/api/theme/event', {
        method: 'POST',
        body: JSON.stringify({
          type: 'launch-mcp-studio',
          role: 'neon',
          source: 'sidecar',
          newChat: true,
          prompt: MCP_STUDIO_PROMPT_PREFIX,
        }),
      });
      showWorkshopToast('✨ 正在主窗口开启新会话并预填 AI 捏皮肤前缀，直接在后面描述风格或贴图即可！');
    } catch {
      showWorkshopToast('📋 已复制 AI 捏皮肤调用前缀，在新会话输入框粘贴即可开始定制！');
    }
  }

  async function triggerSidecarEgg(type, extra = {}) {
    try {
      await deps.hostApi('/api/theme/event', {
        method: 'POST',
        body: JSON.stringify({ type, role: 'neon', source: 'sidecar', ...extra }),
      });
      deps.sidecarBanner(
        type === 'hive-poke-burst'
          ? '💥 已从基米窝发出全员集结信号，快看主窗口下方 5 只哈基米巡游！'
          : (type === 'replay-egg'
            ? '▶ 已在主对话区召唤该哈基米彩蛋重温 ✨'
            : (type === 'supreme-maodie-parade'
              ? '👑 至尊圆头耄耋星河大阅兵双端开启！'
              : '🐾 爪印星尘雨已在主对话区飘落喵~')),
      );
    } catch {}
  }

  let alchemyTimer = null;
  function clearAlchemyTimer() {
    if (alchemyTimer) {
      clearTimeout(alchemyTimer);
      alchemyTimer = null;
    }
  }
  function triggerAlchemy() {
    if (!state.config || state.config.enabled === false || state.config.focusMode === true) return;
    clearAlchemyTimer();
    const cur = state.config;
    if (!state.alchemy?.snapshot) {
      state.alchemy = {
        snapshot: {
          preset: cur.preset,
          themeIntensity: cur.themeIntensity,
          accentMode: cur.accentMode,
        },
        label: '',
      };
    }
    const presetChoices = ['nebula-day', 'cream-paper', 'starry-nest', 'carbon-obsidian'];
    const intChoices = ['optical-neko', 'vivid'];
    const roleChoices = ['neon', 'hydrogen', 'carbon', 'claude', 'gpt'];
    const pick = (arr, curVal) => {
      const alt = arr.filter((x) => x !== curVal);
      return (alt.length ? alt : arr)[Math.floor(Math.random() * (alt.length ? alt.length : arr.length))];
    };
    const nextPatch = {
      enabled: true,
      activeThemePackId: 'official-gemineko',
      preset: pick(presetChoices, cur.preset),
      themeIntensity: pick(intChoices, cur.themeIntensity),
      accentMode: pick(roleChoices, cur.accentMode),
    };
    state.alchemy.label = `${nextPatch.preset} × ${nextPatch.accentMode}`;
    state.config = { ...cur, ...nextPatch };
    notifyHostTheme(state.config);
    const root = document.getElementById('gn-theme-workshop');
    if (root) {
      root.classList.remove('gn-egg-alchemy-glow');
      void root.offsetWidth;
      root.classList.add('gn-egg-alchemy-glow');
    }
    render();
    deps.onWorkshopEggUnlock?.('workshop-alchemy', '哈基米炼丹盲盒试妆');
    alchemyTimer = setTimeout(() => {
      void revertAlchemy();
    }, 6200);
  }
  async function keepAlchemy() {
    clearAlchemyTimer();
    const cur = state.config;
    state.alchemy = null;
    if (cur) {
      await savePatch({
        enabled: true,
        activeThemePackId: 'official-gemineko',
        preset: cur.preset,
        themeIntensity: cur.themeIntensity,
        accentMode: cur.accentMode,
      });
    }
  }
  function revertAlchemy() {
    clearAlchemyTimer();
    const snap = state.alchemy?.snapshot;
    state.alchemy = null;
    if (snap && state.config) {
      state.config = { ...state.config, ...snap };
      notifyHostTheme(state.config);
    }
    render();
  }
  async function resetEggProgress() {
    try {
      const data = await deps.hostApi('/api/theme/egg/reset', { method: 'POST', body: '{}' });
      if (data?.ok && data.config) {
        state.config = withLocalTypo(data.config);
        notifyHostTheme(state.config);
        render();
        showWorkshopToast('已重置 12 枚彩蛋图鉴，重新探索吧 🥚');
      }
    } catch {}
  }

  async function pickLocalWallpaper() {
    showWorkshopToast('正在打开系统媒体选择器...');
    try {
      const res = await deps.hostApi('/api/wallpaper/pick', { method: 'POST', body: '{}' });
      if (res?.ok && !res.canceled && res.path) {
        await savePatch({ wallpaper: { ...(state.config?.wallpaper || {}), mode: 'custom', filePath: res.path } });
      } else if (res?.error) {
        showWorkshopToast(res.error, true);
      } else {
        showWorkshopToast('已取消选择文件');
      }
    } catch {
      showWorkshopToast('选择失败，请检查文件格式与权限', true);
    }
  }

  async function pickLocalWatermark() {
    showWorkshopToast('正在选择角落透明二次元立绘...');
    try {
      const res = await deps.hostApi('/api/watermark/pick', { method: 'POST', body: '{}' });
      if (res?.ok && !res.canceled && res.path) {
        await savePatch({ watermark: { ...(state.config?.watermark || {}), enabled: true, role: 'custom', customFilePath: res.path } });
      } else if (res?.error) {
        showWorkshopToast(res.error, true);
      } else {
        showWorkshopToast('已取消选择立绘');
      }
    } catch {
      showWorkshopToast('选择失败，请检查图片格式', true);
    }
  }

  function renderPreviewMini(t) {
    const sw = Array.isArray(t.swatches) && t.swatches.length ? t.swatches : ['#FFFFFF', '#6366F1', '#EC4899', '#38BDF8'];
    const isDark = t.scheme === 'dark' || t.basePreset === 'carbon-obsidian' || t.basePreset === 'starry-nest';
    const bgCanvas = escWorkshopHtml(sw[0] || (isDark ? '#0B0D14' : '#FFFFFF'));
    const c1 = escWorkshopHtml(t.accent?.primary || sw[1] || '#6366F1');
    const c2 = escWorkshopHtml(t.accent?.accent2 || sw[2] || '#EC4899');
    const c3 = escWorkshopHtml(t.accent?.accent3 || sw[3] || '#38BDF8');
    const sbBg = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.06)';
    const cardBg = isDark ? 'rgba(255,255,255,0.11)' : 'rgba(255,255,255,0.92)';
    const grad = escWorkshopHtml(t.accent?.gradient || `linear-gradient(90deg, ${c1}, ${c2}, ${c3})`);
    return `
      <div class="gn-store-preview" style="background:${bgCanvas};">
        <div class="gn-pv-aurora" style="background:radial-gradient(circle at 24% 92%, ${c1}55, transparent 58%), radial-gradient(circle at 78% 88%, ${c2}50, transparent 56%), radial-gradient(circle at 52% 100%, ${c3}44, transparent 62%);"></div>
        <div class="gn-pv-sidebar" style="background:${sbBg};">
          <span class="gn-pv-dot" style="background:${grad};"></span>
          <span class="gn-pv-bar" style="background:${c1}55;"></span>
          <span class="gn-pv-bar"></span>
        </div>
        <div class="gn-pv-main">
          <div class="gn-pv-gem" style="color:${c1};">✦</div>
          <div class="gn-pv-composer" style="background:${cardBg};border-top:2px solid ${c1};box-shadow:0 4px 12px ${c2}33;"></div>
        </div>
      </div>
    `;
  }

  function renderSwitchRow(label, attrsHtml, checked) {
    return `
      <label class="gn-switch-row">
        <span>${label}</span>
        <input type="checkbox" class="gn-switch" ${attrsHtml} ${checked ? 'checked' : ''} />
      </label>
    `;
  }

  function renderStoreTabHtml(c) {
    const activePackId = c.activeThemePackId || 'official-gemineko';
    const gh = state.github || {};
    const starTxt = Number.isFinite(Number(gh.stars)) ? `⭐ ${gh.stars} Star` : '⭐ 点 Star 支持';
    const verTxt = gh.hasUpdate
      ? `🚀 发现新版 v${escWorkshopHtml(gh.latestVersion)}（当前 v${escWorkshopHtml(gh.currentVersion)}）`
      : `v${escWorkshopHtml(gh.currentVersion || state.brand?.version || (typeof GEMINEKO_VERSION === 'string' ? GEMINEKO_VERSION : '0.9.4'))} · 源 ${escWorkshopHtml(state.registrySource)}`;

    const cardsHtml = state.registry.map((t) => {
      const isActive = activePackId === t.id;
      const authorName = escWorkshopHtml(t.author?.name || 'Community');
      const authorUrl = t.author?.url ? escWorkshopHtml(t.author.url) : '';
      const badgeCls = t.official ? 'is-official' : (t.inRegistry === false ? 'is-local' : '');
      const badgeLabel = t.official ? '官方' : (t.inRegistry === false ? '本地' : '社区');
      const actBtn = isActive
        ? '<button type="button" class="gn-pill is-primary" disabled>✓ 当前使用中</button>'
        : (t.installed || t.official
            ? `<button type="button" class="gn-pill is-primary" data-ws-activate="${escWorkshopHtml(t.id)}">应用主题</button>`
            : `<button type="button" class="gn-pill is-primary" data-ws-install-id="${escWorkshopHtml(t.id)}">安装启用</button>`);
      const uninstBtn = (!t.official && t.installed)
        ? `<button type="button" class="gn-pill" data-ws-uninstall="${escWorkshopHtml(t.id)}">卸载</button>`
        : '';

      return `
        <article class="gn-store-card ${isActive ? 'is-active' : ''}">
          ${renderPreviewMini(t)}
          <div class="gn-store-body">
            <div class="gn-store-head-row">
              <div class="gn-store-name">${escWorkshopHtml(t.name)}</div>
              <span class="gn-store-tag ${badgeCls}">${badgeLabel}</span>
            </div>
            <div class="gn-store-author">
              by ${authorUrl ? `<a href="#" data-ws-ext="${authorUrl}">${authorName}</a>` : authorName} · ${(t.tags || []).slice(0, 2).map((tag) => escWorkshopHtml(tag)).join(' · ')}
            </div>
            <div class="gn-store-desc">${escWorkshopHtml(t.description || '开放式社区主题包')}</div>
            <div class="gn-store-card-actions">${actBtn}${uninstBtn}</div>
          </div>
        </article>
      `;
    }).join('');

    const draftName = state.exportDraft?.name || state.exportedPack?.pack?.name || '';
    const draftAuthor = state.exportDraft?.authorName || state.exportedPack?.pack?.author?.name || '';
    const draftDesc = state.exportDraft?.description || state.exportedPack?.pack?.description || '';
    const generatedShareCode = state.exportedPack?.shareCode || '';
    const generatedShareName = state.exportedPack?.pack?.name || '当前皮肤';

    return `
      <div class="gn-store-hero">
        <div class="gn-store-hero-meta">
          <span class="gn-store-hero-title">✨ 开放主题引擎 · 社区画廊</span>
          <span class="gn-store-hero-sub">${verTxt} · 人人都能 30 秒捏皮肤、发口令给好友一键穿上</span>
        </div>
        <div class="gn-store-hero-btns">
          <button type="button" class="gn-pill gn-mcp-cta" data-ws-act="launch-mcp-studio" title="自动打开 Antigravity 新会话并预填 AI 捏皮肤指令前缀">🤖 AI 帮我捏皮肤</button>
          <button type="button" class="gn-pill" data-ws-act="focus-import" title="粘贴好友口令或拖入皮肤文件 1 秒穿上">🎁 装好友皮肤</button>
          <button type="button" class="gn-pill is-primary" data-ws-act="focus-share" title="零代码生成皮肤口令发给好友或投稿">✨ 分享我的皮肤</button>
          <button type="button" class="gn-pill gn-star-pill" data-ws-ext="${escWorkshopHtml(gh.repoUrl || state.brand?.repoUrl || 'https://github.com/AEmbers/gemineko-hive')}">${starTxt}</button>
          <button type="button" class="gn-pill" data-ws-act="refresh-store">🔄 刷新</button>
          <button type="button" class="gn-pill" data-ws-act="submit-theme" title="自动打包配置后打开官方主题投稿页">🚀 投稿</button>
        </div>
      </div>

      <div class="gn-store-grid">${cardsHtml || '<div class="gn-ws-sub">暂无主题条目</div>'}</div>

      <section class="gn-mcp-banner" aria-label="AI 主题工坊 MCP 一键启动">
        <div class="gn-mcp-banner-copy">
          <div class="gn-mcp-banner-title">
            <span>🤖 AI 主题工坊 MCP · 对话定制 14 个界面控件</span>
            <span class="gn-mcp-banner-badge">0ms 实时热预览</span>
          </div>
          <div class="gn-mcp-banner-sub">不用懂 CSS 或 JSON！点击右侧按钮自动开启新会话并写好调用前缀，你只需在后面描述风格或贴一张参考图</div>
        </div>
        <button type="button" class="gn-pill gn-mcp-cta gn-mcp-cta-lg" data-ws-act="launch-mcp-studio">✨ 一键开新会话 · 召唤 AI 捏皮肤 ↗</button>
      </section>

      <div class="gn-engine-hub">
        <section id="gn-engine-import-card" class="gn-engine-card is-import">
          <div class="gn-engine-head">
            <div class="gn-engine-title">🎁 穿上好友 / 社区皮肤</div>
            <span class="gn-engine-badge">零代码导入</span>
          </div>
          <div class="gn-engine-sub">复制好友发的皮肤口令贴进来，或直接挑/拖入皮肤文件，1 秒换上</div>
          <textarea class="gn-engine-textarea" rows="2" data-ws-import-smart="1" placeholder="直接把好友发来的整段聊天/口令（GHIVE1:...）粘这里就行，也支持皮肤链接"></textarea>
          <div class="gn-engine-actions">
            <button type="button" class="gn-pill is-primary" data-ws-act="import-smart">✨ 立即穿上</button>
            <label class="gn-pill" style="cursor:pointer;">
              📂 从电脑选皮肤文件
              <input type="file" accept=".json,application/json" data-ws-import-file="1" style="display:none;" />
            </label>
          </div>
          <div class="gn-engine-tip">💡 支持整段聊天文字直接粘贴，或把 .json 皮肤文件拖进这张卡片</div>
        </section>

        <section id="gn-engine-share-card" class="gn-engine-card is-share">
          <div class="gn-engine-head">
            <div class="gn-engine-title">✨ 打包分享我的皮肤</div>
            <span class="gn-engine-badge is-share">零代码创作</span>
          </div>
          <div class="gn-engine-sub">在「精细工坊」调好壁纸配色后，起个名字就能生成口令发到群里或投稿</div>
          <div class="gn-engine-fields">
            <input type="text" data-ws-exp="name" placeholder="给皮肤起个好听的名字（如：草莓奶霜玻璃）" value="${escWorkshopHtml(draftName)}" />
            <div class="gn-engine-fields-row">
              <input type="text" data-ws-exp="authorName" placeholder="你的昵称（选填）" value="${escWorkshopHtml(draftAuthor)}" />
              <input type="text" data-ws-exp="description" placeholder="一句话介绍亮点（选填）" value="${escWorkshopHtml(draftDesc)}" />
            </div>
          </div>
          <div class="gn-engine-actions">
            <button type="button" class="gn-pill is-primary" data-ws-act="share-code">📋 一键生成并复制皮肤口令</button>
            <button type="button" class="gn-pill" data-ws-act="export-pack">💾 存为皮肤文件</button>
            <button type="button" class="gn-pill" data-ws-act="submit-theme">🚀 投稿上官方墙 ↗</button>
          </div>
          ${generatedShareCode ? `
            <div class="gn-share-preview">
              <div class="gn-share-preview-head">
                <span>已生成「${escWorkshopHtml(generatedShareName)}」分享口令</span>
                <button type="button" class="gn-pill" data-ws-act="copy-share-code">📋 再次复制口令</button>
              </div>
              <code class="gn-share-code-box">${escWorkshopHtml(generatedShareCode.slice(0, 88))}${generatedShareCode.length > 88 ? '...' : ''}</code>
            </div>
          ` : ''}
        </section>
      </div>
    `;
  }

  function renderWorkshopTabHtml(c) {
    const achUnlockedSet = new Set(Array.isArray(c.achievements?.unlocked) ? c.achievements.unlocked : (state.achievementsData?.unlocked || []));
    const presetItems = [
      { id: 'auto', name: '跟随宿主', swatches: ['#FFFFFF', '#0B0D14', '#8B5CF6', '#EC4899'], badge: '自动日夜' },
      ...Object.values(state.presets || {}),
    ];
    const roles = [
      { id: 'follow-role', label: '跟随活跃角色（推荐）' },
      ...Object.values(state.rolePalettes || {}),
      { id: 'off', label: '原生强调色' },
    ];

    return `
      <div class="gn-ws-grid">
        <div class="gn-ws-card">
          <div class="gn-ws-card-title">1. 基底画布、角色母题与视觉浓度</div>
          <div class="gn-ws-presets">
            ${presetItems.map((p) => {
              const sw = p.swatches || ['#fff', '#000', '#8b5cf6', '#ec4899'];
              const locked = Boolean(p.unlockAchievementId && !achUnlockedSet.has(p.unlockAchievementId));
              return `
                <button type="button" class="gn-ws-preset-btn ${c.preset === p.id ? 'is-active' : ''} ${locked ? 'is-locked' : ''}" data-ws-preset="${p.id}" ${locked ? 'disabled title="解锁对应成就后开启"' : ''}>
                  <div class="gn-preset-thumb" style="background:linear-gradient(135deg, ${sw[0]} 48%, ${sw[1] || sw[0]} 52%);">
                    <span class="gn-preset-dot" style="background:${sw[2] || '#8b5cf6'};"></span>
                    <span class="gn-preset-dot" style="background:${sw[3] || '#ec4899'};"></span>
                  </div>
                  <div class="gn-ws-preset-name">${locked ? '🔒 ' : ''}${p.name}</div>
                  <div class="gn-ws-preset-badge">${p.badge || ''}</div>
                </button>
              `;
            }).join('')}
          </div>
          <div class="gn-ws-row" style="margin-top:6px;">
            <span>视觉模式</span>
            <select data-ws-field="themeIntensity">
              <option value="optical-neko" ${(c.themeIntensity === 'optical-neko' || c.themeIntensity === 'balanced' || !c.themeIntensity) ? 'selected' : ''}>光学高定哈基米（推荐 · 高透流光）</option>
              <option value="vivid" ${c.themeIntensity === 'vivid' ? 'selected' : ''}>浓郁二次元（全屏纹样×星环）</option>
              <option value="minimal" ${c.themeIntensity === 'minimal' ? 'selected' : ''}>极简专注（纯净配色）</option>
            </select>
          </div>
          <div class="gn-ws-row">
            <span>角色母题</span>
            <select data-ws-field="accentMode">
              ${roles.map((r) => `<option value="${r.id}" ${c.accentMode === r.id ? 'selected' : ''}>${r.label}</option>`).join('')}
            </select>
          </div>
          <div class="gn-ws-row">
            <span>动效圆角</span>
            <select data-ws-field="motionLevel">
              <option value="standard" ${c.motionLevel === 'standard' ? 'selected' : ''}>标准丝滑</option>
              <option value="subtle" ${c.motionLevel === 'subtle' ? 'selected' : ''}>轻柔微动</option>
              <option value="off" ${c.motionLevel === 'off' ? 'selected' : ''}>完全静态</option>
            </select>
            <select data-ws-field="cornerRadius">
              <option value="compact" ${c.cornerRadius === 'compact' ? 'selected' : ''}>紧凑圆角</option>
              <option value="soft" ${c.cornerRadius === 'soft' ? 'selected' : ''}>柔和圆角</option>
              <option value="round" ${c.cornerRadius === 'round' ? 'selected' : ''}>圆润胶囊</option>
            </select>
          </div>
          <div class="gn-ws-row">
            <span>加载星徽</span>
            <select data-ws-field="spinnerStyle">
              <option value="role-motif" ${(c.spinnerStyle || 'role-motif') === 'role-motif' ? 'selected' : ''}>5角色专属星徽</option>
              <option value="paw-bounce" ${c.spinnerStyle === 'paw-bounce' ? 'selected' : ''}>弹跳发光猫肉垫</option>
              <option value="prism-dots" ${c.spinnerStyle === 'prism-dots' ? 'selected' : ''}>炫彩四色旋转点</option>
              <option value="native" ${c.spinnerStyle === 'native' ? 'selected' : ''}>原版灰点</option>
            </select>
          </div>
          <div class="gn-ws-row">
            <span>轮次导航</span>
            <select data-ws-field="navigatorStyle">
              <option value="prism-capsule" ${(c.navigatorStyle || 'prism-capsule') === 'prism-capsule' ? 'selected' : ''}>星轨胶囊（悬浮玻璃轨）</option>
              <option value="star-motif" ${c.navigatorStyle === 'star-motif' ? 'selected' : ''}>星芒符号（✦ 发光星标）</option>
              <option value="subtle-tint" ${c.navigatorStyle === 'subtle-tint' ? 'selected' : ''}>极简微调（原版比例配色）</option>
              <option value="native" ${c.navigatorStyle === 'native' ? 'selected' : ''}>原版原生</option>
            </select>
          </div>
          <div class="gn-font-box">
            <div class="gn-font-box-head">🔤 字体大小与阅读舒适度</div>
            <div class="gn-font-presets">
              <button type="button" class="gn-pill ${(c.typography?.sidecarFontSize ?? 14) <= 12 ? 'is-primary' : ''}" data-ws-font-preset="compact">紧凑 (12px)</button>
              <button type="button" class="gn-pill ${(c.typography?.sidecarFontSize ?? 14) >= 13 && (c.typography?.sidecarFontSize ?? 14) <= 14 ? 'is-primary' : ''}" data-ws-font-preset="normal">标准 (14px)</button>
              <button type="button" class="gn-pill ${(c.typography?.sidecarFontSize ?? 14) >= 15 && (c.typography?.sidecarFontSize ?? 14) <= 16 ? 'is-primary' : ''}" data-ws-font-preset="comfort">护眼 (16px)</button>
              <button type="button" class="gn-pill ${(c.typography?.sidecarFontSize ?? 14) >= 17 ? 'is-primary' : ''}" data-ws-font-preset="large">大字 (18px)</button>
            </div>
            <label class="gn-range-label">
              <span>侧栏与插件字号 <strong data-ws-typo-val="sidecarFontSize">${c.typography?.sidecarFontSize ?? 14}px</strong></span>
              <input type="range" min="11" max="22" step="1" value="${c.typography?.sidecarFontSize ?? 14}" data-ws-typo-range="sidecarFontSize" />
            </label>
            <label class="gn-range-label">
              <span>主窗口字号缩放 <strong data-ws-typo-val="hostFontScale">${c.typography?.hostFontScale ?? 100}%</strong></span>
              <input type="range" min="85" max="135" step="5" value="${c.typography?.hostFontScale ?? 100}" data-ws-typo-range="hostFontScale" />
            </label>
            <div class="gn-font-box-head" style="margin-top:4px;">🖼️ 立绘清晰度</div>
            <div class="gn-font-presets">
              <button type="button" class="gn-pill ${(c.spriteQuality || '1024') === '384' ? 'is-primary' : ''}" data-ws-sprite-q="384">轻量 384px</button>
              <button type="button" class="gn-pill ${(c.spriteQuality || '1024') === '512' ? 'is-primary' : ''}" data-ws-sprite-q="512">超清 512px</button>
              <button type="button" class="gn-pill ${(c.spriteQuality || '1024') === '1024' ? 'is-primary' : ''}" data-ws-sprite-q="1024">极致 1024px</button>
            </div>
            <div class="gn-font-box-head" style="margin-top:6px;">🐱 悬浮小猫停靠与大小</div>
            <div class="gn-font-presets">
              <button type="button" class="gn-pill ${(c.dock?.side || 'left') === 'left' ? 'is-primary' : ''}" data-ws-dock-side="left">⬅ 输入框左侧</button>
              <button type="button" class="gn-pill ${c.dock?.side === 'right' ? 'is-primary' : ''}" data-ws-dock-side="right">输入框右侧 ➡</button>
            </div>
            <label class="gn-range-label">
              <span>主窗口小猫大小 <strong data-ws-dock-val="catSize">${c.dock?.catSize ?? 100}px</strong></span>
              <input type="range" min="52" max="140" step="4" value="${c.dock?.catSize ?? 100}" data-ws-dock-range="catSize" />
            </label>
            <label class="gn-range-label">
              <span>状态气泡大小 <strong data-ws-dock-val="badgeScale">${c.dock?.badgeScale ?? 120}%</strong></span>
              <input type="range" min="85" max="150" step="5" value="${c.dock?.badgeScale ?? 120}" data-ws-dock-range="badgeScale" />
            </label>
            <label class="gn-range-label">
              <span>侧栏与消息板头像 <strong data-ws-dock-val="sidecarAvatarSize">${c.dock?.sidecarAvatarSize ?? 64}px</strong></span>
              <input type="range" min="44" max="112" step="4" value="${c.dock?.sidecarAvatarSize ?? 64}" data-ws-dock-range="sidecarAvatarSize" />
            </label>
          </div>
        </div>

        <div class="gn-ws-card">
          <div class="gn-ws-card-title">2. 角落立绘水印与 5 角色联动彩蛋</div>
          <div class="gn-ws-switches">
            ${renderSwitchRow('角落角色立绘水印', 'data-ws-wm-bool="enabled"', c.watermark?.enabled !== false)}
            ${renderSwitchRow('提问舞台抱臂思考', 'data-ws-bool="askStageEnabled"', c.askStageEnabled !== false)}
            ${renderSwitchRow('免ASAR贴纸内联', 'data-ws-meme="inlineRender"', c.memes?.inlineRender !== false)}
            ${renderSwitchRow('长任务收工贴纸', 'data-ws-meme="autoFinishSticker"', c.memes?.autoFinishSticker !== false)}
            ${renderSwitchRow('切模型极光扫屏', 'data-ws-link="roleSwitchAurora"', Boolean(c.linkages?.roleSwitchAurora))}
            ${renderSwitchRow('思考呼吸流光框', 'data-ws-link="composerBreathGlow"', Boolean(c.linkages?.composerBreathGlow))}
            ${renderSwitchRow('报错「哈气」微抖', 'data-ws-link="errorHissShake"', Boolean(c.linkages?.errorHissShake))}
            ${renderSwitchRow('捅基米窝全员巡游', 'data-ws-link="pokeBurst"', Boolean(c.linkages?.pokeBurst))}
            ${renderSwitchRow('深夜模式小夜灯', 'data-ws-link="nightLamp"', Boolean(c.linkages?.nightLamp))}
            ${renderSwitchRow('彩蛋专属合成音效', 'data-ws-egg-sound="1"', c.easterEggs?.soundEnabled !== false)}
          </div>
          <div class="gn-ws-row" style="margin-top:4px;">
            <span>水印角色</span>
            <select data-ws-wm="role">
              <option value="follow-role" ${(c.watermark?.role || 'follow-role') === 'follow-role' ? 'selected' : ''}>跟随当前模型角色</option>
              <option value="neon" ${c.watermark?.role === 'neon' ? 'selected' : ''}>Neon · 炫彩哈基米</option>
              <option value="hydrogen" ${c.watermark?.role === 'hydrogen' ? 'selected' : ''}>Hydrogen · 本体</option>
              <option value="carbon" ${c.watermark?.role === 'carbon' ? 'selected' : ''}>Carbon · 五彩黑</option>
              <option value="claude" ${c.watermark?.role === 'claude' ? 'selected' : ''}>Claude · 大小姐</option>
              <option value="gpt" ${c.watermark?.role === 'gpt' ? 'selected' : ''}>GPT · 白紫小龙娘</option>
              ${c.watermark?.customFilePath ? `<option value="custom" ${c.watermark?.role === 'custom' ? 'selected' : ''}>自定义透明立绘</option>` : ''}
            </select>
            <button type="button" class="gn-pill" data-ws-act="pick-wm">🖼️ 换立绘</button>
          </div>
          <div class="gn-ws-row">
            <label class="gn-range-label">水印显眼度 ${Math.round((c.watermark?.opacity ?? 0.14) * 100)}% <input type="range" min="4" max="38" value="${Math.round((c.watermark?.opacity ?? 0.14) * 100)}" data-ws-wm-range="opacity" /></label>
          </div>
          <div class="gn-ws-row" style="margin-top:2px;">
            <button type="button" class="gn-pill is-primary" data-ws-egg="hive-poke-burst">💥 捅基米窝巡游</button>
            <button type="button" class="gn-pill" data-ws-egg="stardust-rain">🐾 爪印雨 (Ctrl+Shift+P)</button>
          </div>
        </div>

        <div class="gn-ws-card">
          <div class="gn-ws-card-title">3. 工作台增强与自定义壁纸</div>
          <div class="gn-ws-switches">
            ${renderSwitchRow('悬浮猫爪大纲', 'data-ws-wb="pawOutline"', Boolean(c.workbench?.pawOutline))}
            ${renderSwitchRow('代码块吸顶折叠', 'data-ws-wb="codeBlockFold"', Boolean(c.workbench?.codeBlockFold))}
            ${renderSwitchRow('毛玻璃右键菜单', 'data-ws-wb="contextMenu"', Boolean(c.workbench?.contextMenu))}
            ${renderSwitchRow('滚底平滑动效', 'data-ws-wb="smoothScroll"', Boolean(c.workbench?.smoothScroll))}
          </div>
          <div class="gn-ws-row" style="margin-top:6px;">
            <span>壁纸模式</span>
            <select data-ws-wp="mode">
              <option value="off" ${c.wallpaper?.mode === 'off' ? 'selected' : ''}>关闭（零占用）</option>
              <option value="builtin-starry" ${c.wallpaper?.mode === 'builtin-starry' ? 'selected' : ''}>内置星轨猫窝</option>
              <option value="builtin-aurora" ${c.wallpaper?.mode === 'builtin-aurora' ? 'selected' : ''}>内置极光雾幕</option>
              ${Object.values(state.achievementsData?.wallpapers || {}).map((wp) => {
                const locked = wp.unlockAchievementId && !achUnlockedSet.has(wp.unlockAchievementId);
                return `<option value="${escWorkshopHtml(wp.id)}" ${c.wallpaper?.mode === wp.id ? 'selected' : ''} ${locked ? 'disabled' : ''}>${locked ? '🔒 ' : '🏆 '}${escWorkshopHtml(wp.name)}</option>`;
              }).join('')}
              <option value="custom" ${c.wallpaper?.mode === 'custom' ? 'selected' : ''}>本机图片 / 视频</option>
            </select>
            <button type="button" class="gn-pill" data-ws-act="pick-wp">📁 选文件</button>
          </div>
          <div class="gn-ws-row">
            <input type="text" data-ws-wp-path="1" placeholder="粘贴本地图片/视频绝对路径..." value="${escWorkshopHtml(c.wallpaper?.filePath || '')}" />
            <button type="button" class="gn-pill" data-ws-act="apply-wp-path">应用</button>
          </div>
          <div class="gn-ws-row">
            <label class="gn-range-label">透明 ${Math.round((c.wallpaper?.opacity ?? 0.22) * 100)}% <input type="range" min="5" max="65" value="${Math.round((c.wallpaper?.opacity ?? 0.22) * 100)}" data-ws-wp-range="opacity" /></label>
            <label class="gn-range-label">模糊 ${c.wallpaper?.blur ?? 4}px <input type="range" min="0" max="24" value="${c.wallpaper?.blur ?? 4}" data-ws-wp-range="blur" /></label>
            <label class="gn-range-label">遮罩 ${Math.round((c.wallpaper?.scrim ?? 0.35) * 100)}% <input type="range" min="0" max="85" value="${Math.round((c.wallpaper?.scrim ?? 0.35) * 100)}" data-ws-wp-range="scrim" /></label>
          </div>
        </div>

        <div class="gn-ws-card">
          <div class="gn-ws-card-title">4. 内置 Antigravity 全量汉化（面向国际用户可选）</div>
          <div class="gn-ws-row">
            <span>汉化模式</span>
            <select data-ws-i18n="mode">
              <option value="auto" ${(c.i18n?.mode || 'auto') === 'auto' ? 'selected' : ''}>跟随系统（中文自动开 / 海外英文）</option>
              <option value="neko-zh" ${c.i18n?.mode === 'neko-zh' ? 'selected' : ''}>哈基米萌系中文</option>
              <option value="zh" ${c.i18n?.mode === 'zh' ? 'selected' : ''}>标准专业中文</option>
              <option value="off" ${c.i18n?.mode === 'off' ? 'selected' : ''}>关闭 · 保留原版英文</option>
            </select>
          </div>
          <div class="gn-ws-row">
            <span>默认词库</span>
            <select data-ws-i18n="autoChineseStyle">
              <option value="neko-zh" ${(c.i18n?.autoChineseStyle || 'neko-zh') === 'neko-zh' ? 'selected' : ''}>哈基米萌系中文（推荐）</option>
              <option value="zh" ${c.i18n?.autoChineseStyle === 'zh' ? 'selected' : ''}>标准专业中文</option>
            </select>
          </div>
          <div class="gn-ws-sub" style="margin-top:4px;">保留 Antigravity / Gemini 品牌与代码正文原样，切回「关闭」无损还原英文。</div>
        </div>

        ${renderHostAsarCardHtml()}

        ${renderStartupCardHtml(c)}

        ${renderEggDexCardHtml(c)}

        ${renderVoiceSettingsCardHtml(c)}
      </div>
    `;
  }

  function renderVoiceSettingsCardHtml(c) {
    const v = c.voice || {};
    const vst = state.voiceStatus;
    let packBadge = '检测语音包状态中…';
    if (vst) {
      if (vst.installed || vst.state === 'ready') packBadge = '✅ 5 角色完整中文语音包已就绪';
      else if (vst.state === 'downloading') packBadge = `⬇️ 后台下载 4 角色语音包中（${vst.progress || 0}% · 暂用 Neon 原音兜底）`;
      else if (vst.state === 'error') packBadge = `⚠️ 下载失败（${escWorkshopHtml(vst.error || '网络异常')} · 当前 Neon 音色兜底中）`;
      else packBadge = '⏳ 尚未下载 4 角色拓展语音包（Neon 音色兜底中）';
    }
    const volPct = Math.round((Number.isFinite(Number(v.volume)) ? Number(v.volume) : 0.85) * 100);
    return `
      <div class="gn-ws-card">
        <div class="gn-ws-card-title" style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
          <span>🎙️ 8. 5 角色语音与防打扰提醒</span>
          <button type="button" class="gn-pill" data-ws-act="download-voice-pack">${vst?.installed ? '↻ 校验/重下语音包' : '⬇ 下载 4 角色语音包'}</button>
        </div>
        <div class="gn-ws-sub">${packBadge}</div>
        <div class="gn-ws-switches">
          ${renderSwitchRow('语音总开关（含彩蛋）', 'data-ws-voice-bool="enabled"', v.enabled !== false && c.easterEggs?.soundEnabled !== false)}
          ${renderSwitchRow('12 彩蛋语音', 'data-ws-voice-bool="easterEggs"', v.easterEggs !== false)}
          ${renderSwitchRow('情境事件播报', 'data-ws-voice-bool="events"', v.events !== false)}
          ${renderSwitchRow('时间节日与成就', 'data-ws-voice-bool="timeAndAchievements"', v.timeAndAchievements !== false)}
          ${renderSwitchRow('Swarm 成员搭话', 'data-ws-voice-bool="swarm"', v.swarm !== false)}
          ${renderSwitchRow('开机角色问候', 'data-ws-voice-bool="startup"', v.startup !== false)}
        </div>
        <div class="gn-ws-row">
          <label class="gn-range-label" style="flex:1;">
            <span>总音量 <strong data-ws-voice-vol-val="1">${volPct}%</strong>（深夜自动降音）</span>
            <input type="range" min="0" max="100" step="5" value="${volPct}" data-ws-voice-vol="1" />
          </label>
        </div>
        <div class="gn-ws-row">
          <span>🎂 生日彩蛋日期 (MM-DD)</span>
          <input type="text" maxlength="5" placeholder="例如 08-18" value="${escWorkshopHtml(v.birthday || '')}" data-ws-voice-birthday="1" style="max-width:110px;" />
          <span class="gn-ws-sub">全局被动语音频次 ≤ 90s/条，英文界面自动切英文字幕</span>
        </div>
      </div>
    `;
  }

  function renderAchievementsTabHtml(c) {
    const achData = state.achievementsData || {};
    const catalog = Array.isArray(achData.catalog) ? achData.catalog : [];
    const unlockedSet = new Set(Array.isArray(c.achievements?.unlocked) ? c.achievements.unlocked : (achData.unlocked || []));
    const stats = c.achievements?.stats || achData.stats || {};
    const rewards = achData.rewards || { skins: ['default'], titles: [], secretLines: [] };
    const total = catalog.length || 17;
    const doneCount = catalog.filter((a) => unlockedSet.has(a.id)).length;
    const pct = Math.min(100, Math.round((doneCount / Math.max(1, total)) * 100));
    const platinumUnlocked = unlockedSet.has('ach-platinum');
    const activeSkin = c.voice?.activeSkin || 'default';
    const activeTitle = c.voice?.activeTitle || '';
    const skinsMap = achData.skinsCatalog || {};
    const skinsSt = achData.skinsStatus || {};

    const metricProgress = (a) => {
      if (unlockedSet.has(a.id)) return `${a.target}/${a.target}`;
      const m = a.metric;
      if (m === 'seenRoles') return `${Array.isArray(stats.seenRoles) ? stats.seenRoles.length : 0}/${a.target}`;
      if (m === 'seenKeywords') return `${Array.isArray(stats.seenKeywords) ? stats.seenKeywords.length : 0}/${a.target}`;
      if (m === 'hasSwarm') return `${stats.hasSwarm ? 1 : 0}/1`;
      if (m === 'hasAskQuestion') return `${stats.hasAskQuestion ? 1 : 0}/1`;
      if (m === 'hasNightOwl') return `${stats.hasNightOwl ? 1 : 0}/1`;
      if (m === 'baseUnlockedCount') return `${catalog.filter((x) => x.id !== 'ach-platinum' && unlockedSet.has(x.id)).length}/16`;
      return `${Math.min(a.target, Number(stats[m]) || 0)}/${a.target}`;
    };

    const skinCards = Object.values(skinsMap).map((sk) => {
      const isDefault = sk.id === 'default';
      const unlocked = isDefault || !sk.unlockAchievementId || unlockedSet.has(sk.unlockAchievementId);
      const st = skinsSt[sk.id] || { installed: isDefault };
      const installed = isDefault || Boolean(st.installed);
      const equipped = activeSkin === sk.id;
      let btnHtml = '<span class="gn-ws-sub">🔒 未解锁</span>';
      if (unlocked) {
        if (equipped) btnHtml = '<span class="gn-pill is-primary">✓ 穿戴中</span>';
        else if (installed) btnHtml = `<button type="button" class="gn-pill" data-ws-equip-skin="${escWorkshopHtml(sk.id)}">换装此皮肤</button>`;
        else btnHtml = `<button type="button" class="gn-pill is-primary" data-ws-dl-skin="${escWorkshopHtml(sk.id)}">${st.state === 'downloading' ? '下载中...' : '⬇ 下载皮肤包'}</button>`;
      }
      return `
        <div class="gn-egg-card ${unlocked ? 'is-unlocked' : ''}">
          <div class="gn-egg-card-top">
            <span>${unlocked ? '✨' : '🔒'} ${escWorkshopHtml(sk.name)}</span>
            ${btnHtml}
          </div>
          <div class="gn-egg-card-hint">${escWorkshopHtml(sk.description || '')}</div>
        </div>
      `;
    }).join('');

    const achCards = catalog.map((a) => {
      const done = unlockedSet.has(a.id);
      let actionBtn = '';
      if (done) {
        if (a.rewardType === 'title' || a.rewardTitle) {
          const tVal = a.rewardTitle || a.rewardValue;
          const wearing = activeTitle === tVal;
          actionBtn = `<button type="button" class="gn-pill ${wearing ? 'is-primary' : ''}" data-ws-equip-title="${escWorkshopHtml(wearing ? '' : tVal)}">${wearing ? '✓ 佩戴中' : '佩戴称号'}</button>`;
        } else if (a.rewardType === 'secret-line') {
          actionBtn = `<button type="button" class="gn-pill" data-ws-play-secret="${escWorkshopHtml(a.rewardValue)}">▶ 听私房话</button>`;
        }
      }
      return `
        <div class="gn-egg-card ${done ? 'is-unlocked' : ''}">
          <div class="gn-egg-card-top">
            <span>${a.icon || '🏆'} ${escWorkshopHtml(a.title)}</span>
            <span class="gn-ws-sub">${done ? '✅ 已达成' : metricProgress(a)}</span>
          </div>
          <div class="gn-egg-card-widget">${escWorkshopHtml(a.desc)}</div>
          <div class="gn-egg-card-hint">🎁 奖励：${escWorkshopHtml(a.rewardText)}</div>
          ${actionBtn ? `<div style="margin-top:4px;display:flex;gap:6px;">${actionBtn}</div>` : ''}
        </div>
      `;
    }).join('');

    return `
      <div class="gn-ws-grid">
        <div class="gn-ws-card" style="grid-column:1 / -1;">
          <div class="gn-ws-card-title" style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
            <span>🏆 基米窝成就殿堂（已达成 ${doneCount} / ${total} · 独立于 12 彩蛋图鉴）</span>
            <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
              ${activeTitle ? `<button type="button" class="gn-pill" data-ws-equip-title="">卸下称号「${escWorkshopHtml(activeTitle)}」</button>` : ''}
              ${platinumUnlocked ? '<button type="button" class="gn-pill is-primary" data-ws-act="play-chorus">🎵 播放 5 角色全成就大合唱</button>' : '<span class="gn-ws-sub">集齐 16 项解锁终极全成就皮肤与合唱</span>'}
            </div>
          </div>
          <div class="gn-egg-progress-track"><div class="gn-egg-progress-fill" style="width:${pct}%"></div></div>
          <div class="gn-ws-card-title" style="margin-top:4px;">👗 5 角色×7 动作全套立绘皮肤变体</div>
          <div class="gn-egg-grid">${skinCards}</div>
          <div class="gn-ws-card-title" style="margin-top:6px;">🏅 全部成就（${doneCount}/${total}）</div>
          <div class="gn-egg-grid">${achCards || '<div class="gn-ws-sub">成就目录加载中…</div>'}</div>
        </div>
      </div>
    `;
  }

  function renderStartupCardHtml(c) {
    const st = c.startup || {};
    const legacyAsar = state.startupAsar;
    const hostAsar = state.hostAsar;
    const modeHint = hostAsar?.nativeConnected || hostAsar?.patched
      ? '✨ 当前已接入上方「原生 0ms 沉浸引导」：支持 0ms 防白屏 + 冷启免点击自动播音 + 重启稳定触发'
      : '💡 推荐启用上方「5. 原生 0ms 沉浸引导」以解锁冷启免点击自动播音与零白屏体验';

    const curStyle = ['starlight-sketch', 'rhine-terminal', 'custom-video'].includes(st.style) ? st.style : 'starlight-sketch';
    const customVidName = st.customVideoPath ? String(st.customVideoPath).split(/[\\/]/).pop() : '';
    return `
      <div class="gn-ws-card">
        <div class="gn-ws-card-title" style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
          <span>🌌 6. 启动动画（三大爆款预设 + 自定义 MP4）</span>
          <button type="button" class="gn-pill is-primary" data-ws-act="replay-startup">✨ 立即重播预览</button>
        </div>
        <div class="gn-ws-row" style="margin:6px 0 8px;flex-wrap:wrap;gap:6px;">
          <button type="button" class="gn-pill ${curStyle === 'starlight-sketch' ? 'is-active' : ''}" data-ws-act="preview-startup-style" data-style="starlight-sketch">✨ 纯黑星穹·线稿点亮</button>
          <button type="button" class="gn-pill ${curStyle === 'rhine-terminal' ? 'is-active' : ''}" data-ws-act="preview-startup-style" data-style="rhine-terminal">🏛️ 莱茵生命科研终端</button>
          <button type="button" class="gn-pill ${curStyle === 'custom-video' ? 'is-active' : ''}" data-ws-act="preview-startup-style" data-style="custom-video">🎬 自定义开机视频</button>
        </div>
        <div class="gn-ws-row" style="margin-bottom:8px;flex-wrap:wrap;gap:6px;align-items:center;">
          <button type="button" class="gn-pill" data-ws-act="pick-startup-video">📁 选择本地 MP4/WebM 视频</button>
          ${customVidName ? `<span class="gn-ws-sub" style="margin:0;">已选：${escWorkshopHtml(customVidName)}</span><button type="button" class="gn-pill" data-ws-act="clear-startup-video">✕ 清除</button>` : '<span class="gn-ws-sub" style="margin:0;">支持任意本机有声 MP4/WebM（播完丝滑淡出）</span>'}
        </div>
        <div class="gn-ws-sub" style="margin-bottom:6px;">🎙️ 5 角色专属开机语音快速点播：</div>
        <div class="gn-ws-row" style="margin-bottom:8px;flex-wrap:wrap;gap:5px;">
          <button type="button" class="gn-pill" data-ws-act="preview-startup-role" data-role="neon">💙 Neon</button>
          <button type="button" class="gn-pill" data-ws-act="preview-startup-role" data-role="hydrogen">🩵 Hydrogen</button>
          <button type="button" class="gn-pill" data-ws-act="preview-startup-role" data-role="carbon">🖤 Carbon</button>
          <button type="button" class="gn-pill" data-ws-act="preview-startup-role" data-role="claude">🧡 Claude</button>
          <button type="button" class="gn-pill" data-ws-act="preview-startup-role" data-role="gpt">🤍 GPT</button>
        </div>
        <div class="gn-ws-row" style="margin-bottom:8px;flex-wrap:wrap;gap:6px;">
          <button type="button" class="gn-pill" data-ws-act="reload-host" title="无需重启 Antigravity，直接原地热重载主窗口动画与皮肤脚本">♻️ 热重载主窗口</button>
          <button type="button" class="gn-pill" data-ws-act="open-startup-preview" title="在独立浏览器页打开实时读盘启动动画预览台">🎬 打开独立预览页</button>
        </div>
        <div class="gn-ws-switches">
          ${renderSwitchRow('冷启自动播放启动动画', 'data-ws-startup="enabled"', st.enabled !== false)}
          ${renderSwitchRow('启动音效与机械提示音', 'data-ws-startup="soundEnabled"', st.soundEnabled !== false)}
          ${renderSwitchRow('角色专属开机问候语音', 'data-ws-startup="voiceEnabled"', st.voiceEnabled !== false)}
        </div>
        <div class="gn-ws-sub" style="margin-top:6px;">${escWorkshopHtml(modeHint)}</div>
        ${legacyAsar?.found && legacyAsar.patched ? `
          <div class="gn-ws-row" style="margin-top:6px;flex-wrap:wrap;gap:6px;">
            <button type="button" class="gn-pill" data-ws-act="restore-startup-asar">↺ 移除旧版 preload 0ms 补丁（推荐改用上方 5 号卡原生引导）</button>
          </div>
        ` : ''}
      </div>
    `;
  }

  function renderHostAsarCardHtml() {
    const asar = state.hostAsar;
    let badgeText = '检测中…';
    if (asar) {
      if (!asar.found) {
        badgeText = '仅 CDP 模式（未检测到本地 app.asar）';
      } else if (asar.nativeConnected) {
        badgeText = `⚡ 原生 0ms 已直连（v${escWorkshopHtml(asar.version || '0.8.4')} · 免 19222 端口 + 自动播音）`;
      } else if (asar.patched) {
        badgeText = `✅ 已写入引导钩子 v${escWorkshopHtml(asar.version || '0.8.4')}（重启 Antigravity 生效）`;
      } else {
        badgeText = '⚪ 当前走 19222 CDP 兜底通道（可一键开启原生 0ms 引导）';
      }
    }
    const coexistHint = asar?.found
      ? `共存检测：汉化 ${asar.hasLocalization ? '✅' : '—'} · 表情包 ${asar.hasMemeRenderer ? '✅' : '—'} · 原版备份 ${asar.bakExists ? '✅' : '自动创建'}（含 0ms 防白屏、冷启免手势播音与免 19222 直连；热改色/词典/皮肤零重启）`
      : '未找到本地客户端安装包，插件保持纯 CDP 兼容运行';
    const cmdText = state.hostAsarCmdHint || (asar?.patched ? asar?.cliRestoreCmd : asar?.cliApplyCmd) || '';

    return `
      <div class="gn-ws-card">
        <div class="gn-ws-card-title">⚡ 5. 原生 0ms 沉浸引导（免 19222 端口）</div>
        <div class="gn-ws-sub">当前连接模式：<strong>${badgeText}</strong></div>
        <div class="gn-ws-sub" style="margin-top:4px;">${escWorkshopHtml(coexistHint)}</div>
        ${asar?.found ? `
          <div class="gn-ws-row" style="margin-top:6px;flex-wrap:wrap;gap:6px;">
            <button type="button" class="gn-pill is-primary" data-ws-act="apply-host-asar">⚡ ${asar.patched ? '更新原生引导钩子' : '启用原生 0ms 引导'}</button>
            ${asar.patched ? '<button type="button" class="gn-pill" data-ws-act="restore-host-asar">↺ 无损移除引导钩子</button>' : ''}
            ${cmdText ? '<button type="button" class="gn-pill" data-ws-act="copy-host-asar-cmd">📋 复制终端一键命令</button>' : ''}
          </div>
        ` : ''}
        ${state.hostAsarCmdHint ? `<div class="gn-ws-sub" style="margin-top:4px;word-break:break-all;">关闭 Antigravity 后在终端执行：<code>${escWorkshopHtml(state.hostAsarCmdHint)}</code></div>` : ''}
      </div>
    `;
  }

  function renderEggDexCardHtml(c) {
    const catalog = Array.isArray(state.eggCatalog) ? state.eggCatalog : [];
    const unlockedSet = new Set(Array.isArray(c.easterEggs?.unlocked) ? c.easterEggs.unlocked : []);
    const publicCatalog = catalog.filter((e) => !e.secret);
    const total = publicCatalog.length || 12;
    const found = publicCatalog.filter((e) => unlockedSet.has(e.id)).length;
    const pct = Math.min(100, Math.round((found / Math.max(1, total)) * 100));
    const allDone = found >= total && total > 0;

    const visibleEggs = catalog.filter((egg) => !egg.secret || unlockedSet.has(egg.id));
    const cardsHtml = visibleEggs.map((egg) => {
      const done = unlockedSet.has(egg.id);
      const isSecret = Boolean(egg.secret);
      const replayLabel = '▶ 重温';
      const hintLine = done
        ? (isSecret ? (egg.meme || '隐藏彩蛋') : `${egg.gesture}（${egg.meme}）`)
        : egg.hint;
      return `
        <div class="gn-egg-card ${done ? 'is-unlocked' : ''}">
          <div class="gn-egg-card-top">
            <span>${done ? (isSecret ? '💎' : '✨') : '🔒'} ${escWorkshopHtml(done ? egg.title : '？？？待发掘')}</span>
            ${done ? `<button type="button" class="gn-pill" data-ws-replay-egg="${escWorkshopHtml(egg.id)}" data-ws-replay-scope="${escWorkshopHtml(egg.scope)}">${replayLabel}</button>` : ''}
          </div>
          <div class="gn-egg-card-widget">${escWorkshopHtml(egg.widget)} · ${egg.scope === 'sidecar' ? '侧边栏' : '主窗口'}</div>
          <div class="gn-egg-card-hint">${escWorkshopHtml(hintLine)}</div>
        </div>
      `;
    }).join('');

    return `
      <div class="gn-ws-card">
        <div class="gn-ws-card-title" style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
          <span>🥚 7. 哈基米彩蛋图鉴（已发现 ${found} / ${total}）</span>
          <div style="display:flex;gap:6px;align-items:center;">
            ${allDone ? `<button type="button" class="gn-pill is-primary" data-ws-act="supreme-parade">👑 召唤至尊圆头耄耋阅兵</button>` : '<span class="gn-ws-sub">集齐 12 枚解锁终极隐藏彩蛋</span>'}
            <button type="button" class="gn-pill" data-ws-act="reset-eggs" title="清空收集记录">↺ 重置图鉴</button>
          </div>
        </div>
        <div class="gn-egg-progress-track"><div class="gn-egg-progress-fill" style="width:${pct}%"></div></div>
        <div class="gn-egg-grid">${cardsHtml || '<div class="gn-ws-sub">图鉴目录加载中…</div>'}</div>
      </div>
    `;
  }

  function render() {
    const root = getRoot();
    root.classList.toggle('hidden', !state.open);
    if (!state.open) return;
    if (!state.config) {
      root.innerHTML = '<div class="gn-ws-card">正在连接 Gemineko Hive 主题引擎...</div>';
      return;
    }
    const c = state.config;
    const copyrightText = escWorkshopHtml(state.brand?.copyrightLine || 'Powered by Gemineko Hive · by AEmbers (Code: MIT · Artwork: CC BY-NC-SA 4.0)');
    const repoUrl = escWorkshopHtml(state.brand?.repoUrl || 'https://github.com/AEmbers/gemineko-hive');
    const afdianUrl = escWorkshopHtml(state.brand?.sponsor?.afdianUrl || 'https://ifdian.net/a/sophialin');
    const customUrl = escWorkshopHtml(state.brand?.sponsor?.customUrl || 'https://github.com/AEmbers/gemineko-hive#sponsor-and-custom');
    const qqGroup = escWorkshopHtml(state.brand?.sponsor?.qqGroup || '973540084');
    const qqNumber = escWorkshopHtml(state.brand?.sponsor?.qq || '1262190593');
    const contactEmail = escWorkshopHtml(state.brand?.sponsor?.email || '1262190593@qq.com');

    const achDoneCount = Array.isArray(c.achievements?.unlocked) ? c.achievements.unlocked.length : (state.achievementsData?.unlocked?.length || 0);
    root.innerHTML = `
      <div class="gn-ws-head">
        <div>
          <div class="gn-ws-title" title="双击试试炼丹炉盲盒试妆 ⚗️">✦ Gemineko Hive · 高定光学主题引擎</div>
          <div class="gn-ws-sub">社区主题热插拔 × 5 角色流光联动 × 一键打包投稿</div>
        </div>
        <div class="gn-ws-actions">
          <div class="gn-ws-tabs">
            <button type="button" class="gn-tab-btn ${state.tab === 'store' ? 'is-active' : ''}" data-ws-tab="store">🏪 主题商店</button>
            <button type="button" class="gn-tab-btn ${state.tab === 'workshop' ? 'is-active' : ''}" data-ws-tab="workshop">🎨 精细工坊</button>
            <button type="button" class="gn-tab-btn ${state.tab === 'achievements' ? 'is-active' : ''}" data-ws-tab="achievements">🏆 成就 (${achDoneCount}/17)</button>
          </div>
          <button type="button" class="gn-pill" data-ws-act="toggle-enabled">${c.enabled ? '✅ 已启用' : '⚪ 已停用'}</button>
          <button type="button" class="gn-pill ${c.focusMode ? 'is-primary' : ''}" data-ws-act="toggle-focus">🧘 专注</button>
          <button type="button" class="gn-pill" data-ws-act="reset" title="恢复默认配置">↺</button>
          <button type="button" class="gn-pill" data-ws-act="close" title="收起面板返回蜂巢实况">${isEmbedWorkshop ? '✕' : '✕ 返回蜂巢'}</button>
        </div>
      </div>

      <div class="gn-ws-status ${state.warning ? 'is-warn' : ''}">${escWorkshopHtml(state.warning || '调整或启用主题后实时无损作用于主窗口与基米窝侧栏')}</div>
      ${state.alchemy ? `
        <div class="gn-alchemy-bar">
          <span>⚗️ 哈基米炼丹炉限时盲盒试妆：<strong>${escWorkshopHtml(state.alchemy.label)}</strong>（6 秒未保留将自动还原）</span>
          <div style="display:flex;gap:6px;">
            <button type="button" class="gn-pill is-primary" data-ws-act="keep-alchemy">保留这套</button>
            <button type="button" class="gn-pill" data-ws-act="revert-alchemy">立即还原</button>
          </div>
        </div>
      ` : ''}

      ${state.tab === 'store' ? renderStoreTabHtml(c) : (state.tab === 'achievements' ? renderAchievementsTabHtml(c) : renderWorkshopTabHtml(c))}

      <div class="gn-store-footer">
        <span>${copyrightText}</span>
        <div class="gn-store-footer-actions">
          <button type="button" class="gn-pill" data-ws-ext="${afdianUrl}" title="纯自愿赞助开源主题引擎维护（爱发电）">💖 爱发电</button>
          <button type="button" class="gn-pill" data-ws-ext="${customUrl}" title="支持 Google Antigravity / DSH 原创主题定制与双码赞赏 · QQ群 ${qqGroup} · QQ ${qqNumber} · ${contactEmail}">🎨 主题定制 / 赞赏</button>
          <button type="button" class="gn-pill" data-ws-ext="${repoUrl}">⭐ GitHub · AEmbers/gemineko-hive</button>
        </div>
      </div>
    `;

    root.onclick = (e) => {
      const tabBtn = e.target.closest('[data-ws-tab]');
      if (tabBtn) {
        state.tab = tabBtn.getAttribute('data-ws-tab') || 'store';
        render();
        deps.onWorkshopStateChange?.({ open: state.open, tab: state.tab });
        return;
      }
      const extBtn = e.target.closest('[data-ws-ext]');
      if (extBtn) {
        e.preventDefault();
        void openExternal(extBtn.getAttribute('data-ws-ext'));
        return;
      }
      const actBtn = e.target.closest('[data-ws-act]');
      if (actBtn) {
        const act = actBtn.getAttribute('data-ws-act');
        if (act === 'close') setOpen(false, { userAction: true });
        else if (act === 'reset') void resetConfig();
        else if (act === 'refresh-store') {
          showWorkshopToast('正在连接 GitHub 刷新主题目录与最新版本号...');
          void loadConfig(true);
        }
        else if (act === 'toggle-enabled') void savePatch({ enabled: !c.enabled });
        else if (act === 'toggle-focus') void savePatch({ focusMode: !c.focusMode });
        else if (act === 'pick-wp') void pickLocalWallpaper();
        else if (act === 'pick-wm') void pickLocalWatermark();
        else if (act === 'launch-mcp-studio') void launchMcpStudioChat();
        else if (act === 'focus-import') focusEngineCard('gn-engine-import-card');
        else if (act === 'focus-share') focusEngineCard('gn-engine-share-card');
        else if (act === 'import-smart') {
          const inp = root.querySelector('[data-ws-import-smart="1"]');
          void installFromSmartInput(inp?.value || '');
        }
        else if (act === 'import-url') {
          const inp = root.querySelector('[data-ws-import-url="1"]');
          void installAndActivate({ url: String(inp?.value || '').trim() });
        }
        else if (act === 'share-code') {
          void exportCurrentPack(readShareDraftFromDom(), 'code');
        }
        else if (act === 'copy-share-code') {
          const copyText = state.exportedPack?.shareText || state.exportedPack?.shareCode || '';
          void copyClipboardSafe(copyText).then((ok) => {
            showWorkshopToast(ok ? '📋 皮肤口令已再次复制到剪贴板！' : '复制失败，请点击重新生成口令', !ok);
          });
        }
        else if (act === 'submit-theme') {
          void exportCurrentPack(readShareDraftFromDom(), 'submit');
        }
        else if (act === 'export-pack') {
          void exportCurrentPack(readShareDraftFromDom(), 'file');
        }
        else if (act === 'apply-wp-path') {
          const inp = root.querySelector('[data-ws-wp-path="1"]');
          const fp = String(inp?.value || '').trim();
          void savePatch({ wallpaper: { ...(c.wallpaper || {}), mode: fp ? 'custom' : 'off', filePath: fp } });
        }
        else if (act === 'keep-alchemy') void keepAlchemy();
        else if (act === 'revert-alchemy') revertAlchemy();
        else if (act === 'reset-eggs') void resetEggProgress();
        else if (act === 'replay-startup') {
          void deps.hostApi('/api/startup/replay', { method: 'POST', body: '{}' }).then((r) => {
            showWorkshopToast(r?.replayed ? '✨ 已在主窗口播放反重力觉醒启动动画！' : '主窗口尚未附着，请确认 Antigravity 已打开', !r?.replayed);
          }).catch(() => showWorkshopToast('重播请求失败', true));
        }
        else if (act === 'preview-startup-style') {
          const rawS = String(actBtn.getAttribute('data-style') || 'starlight-sketch');
          const style = ['starlight-sketch', 'rhine-terminal', 'custom-video'].includes(rawS) ? rawS : 'starlight-sketch';
          const labelMap = {
            'starlight-sketch': '✨ 已切换并试播：纯黑星穹·线稿点亮',
            'rhine-terminal': '🏛️ 已切换并试播：莱茵生命科研终端',
            'custom-video': '🎬 已切换并试播：自定义 MP4 视频',
          };
          void savePatch({ startup: { ...(c.startup || {}), style } }).then(() =>
            deps.hostApi('/api/startup/replay', { method: 'POST', body: JSON.stringify({ style }) }),
          ).then((r) => {
            showWorkshopToast(r?.replayed ? labelMap[style] : '已保存风格，主窗口尚未附着', !r?.replayed);
          }).catch(() => showWorkshopToast('试播请求失败', true));
        }
        else if (act === 'pick-startup-video') {
          showWorkshopToast('正在打开系统视频选择器...');
          void deps.hostApi('/api/startup/pick-video', { method: 'POST', body: '{}' }).then((res) => {
            if (!res?.ok || !res?.path) {
              if (!res?.canceled) showWorkshopToast(res?.error || '未选择有效视频', true);
              return;
            }
            return savePatch({ startup: { ...(c.startup || {}), style: 'custom-video', customVideoPath: res.path } })
              .then(() => deps.hostApi('/api/startup/replay', { method: 'POST', body: JSON.stringify({ style: 'custom-video' }) }))
              .then((r) => showWorkshopToast(r?.replayed ? '🎬 已保存并开始试播自定义开机视频！' : '✅ 已保存自定义开机视频'));
          }).catch(() => showWorkshopToast('选择视频失败', true));
        }
        else if (act === 'clear-startup-video') {
          void savePatch({ startup: { ...(c.startup || {}), customVideoPath: '', style: 'starlight-sketch' } })
            .then(() => showWorkshopToast('已清除自定义开机视频并切回「纯黑星穹·线稿点亮」'));
        }
        else if (act === 'preview-startup-role') {
          const role = String(actBtn.getAttribute('data-role') || 'neon');
          const style = ['starlight-sketch', 'rhine-terminal'].includes(c.startup?.style) ? c.startup.style : 'starlight-sketch';
          void deps.hostApi('/api/startup/replay', { method: 'POST', body: JSON.stringify({ style, role }) }).then((r) => {
            showWorkshopToast(r?.replayed ? `🎙️ 正在试播 ${role.toUpperCase()} 专属开机演出！` : '主窗口尚未附着，请确认 Antigravity 已打开', !r?.replayed);
          }).catch(() => showWorkshopToast('角色开机试播失败', true));
        }
        else if (act === 'reload-host') {
          showWorkshopToast('♻️ 正在编译并原地热重载主窗口脚本...');
          void deps.hostApi('/api/dev/reload-host', { method: 'POST', body: '{}' }).then((r) => {
            showWorkshopToast(
              r?.reloaded
                ? '✅ 主窗口脚本已 0 秒热重载生效（无需重启 Antigravity）！'
                : (r?.message || '已编译最新脚本，主窗口尚未附着'),
              !r?.ok,
            );
          }).catch(() => showWorkshopToast('热重载失败，请检查 Sidecar 日志', true));
        }
        else if (act === 'open-startup-preview') {
          const baseOrigin = (typeof window !== 'undefined' && window.location && window.location.origin && /^https?:/i.test(window.location.origin))
            ? window.location.origin
            : '';
          const previewUrl = baseOrigin ? `${baseOrigin}/startup-preview` : '/startup-preview';
          void openExternal(previewUrl);
          showWorkshopToast('🎬 已打开本地实时启动动画预览页');
        }
        else if (act === 'apply-startup-asar') {
          showWorkshopToast('正在检测并写入 0ms app.asar 启动强化...');
          void deps.hostApi('/api/startup-asar/apply', { method: 'POST', body: '{}' }).then((r) => {
            if (r?.status) state.startupAsar = r.status;
            if (r?.ok) {
              state.startupCmdHint = '';
              showWorkshopToast('✅ 0ms 启动强化补丁写入成功（重启 Antigravity 生效）');
            } else {
              state.startupCmdHint = r?.cliApplyCmd || state.startupAsar?.cliApplyCmd || '';
              showWorkshopToast(r?.message || '客户端运行中无法热覆盖，请关闭后在独立终端运行下方命令', true);
            }
            render();
          }).catch(() => showWorkshopToast('0ms 补丁写入失败', true));
        }
        else if (act === 'restore-startup-asar') {
          void deps.hostApi('/api/startup-asar/restore', { method: 'POST', body: '{}' }).then((r) => {
            if (r?.status) state.startupAsar = r.status;
            if (r?.ok) {
              state.startupCmdHint = '';
              showWorkshopToast('↺ 已无损剥离 0ms 启动强化补丁（汉化与表情包完整保留）');
            } else {
              state.startupCmdHint = r?.cliRestoreCmd || state.startupAsar?.cliRestoreCmd || '';
              showWorkshopToast(r?.message || '客户端运行中占用文件，请关闭后在独立终端运行移除命令', true);
            }
            render();
          }).catch(() => showWorkshopToast('移除失败', true));
        }
        else if (act === 'copy-startup-cmd') {
          const cmd = state.startupCmdHint || (state.startupAsar?.patched ? state.startupAsar?.cliRestoreCmd : state.startupAsar?.cliApplyCmd) || '';
          if (cmd && navigator.clipboard?.writeText) {
            void navigator.clipboard.writeText(cmd).then(() => showWorkshopToast('📋 已复制终端命令，关闭客户端后粘贴执行即可'));
          } else {
            showWorkshopToast(cmd || '暂无命令');
          }
        }
        else if (act === 'apply-host-asar') {
          showWorkshopToast('正在检测并写入极薄 app.asar 主进程引导钩子...');
          void deps.hostApi('/api/host-asar/apply', { method: 'POST', body: '{}' }).then((r) => {
            if (r?.status) state.hostAsar = r.status;
            if (r?.ok) {
              state.hostAsarCmdHint = '';
              showWorkshopToast('✅ 原生 0ms 引导钩子写入成功（重启 Antigravity 后免 19222 端口生效）');
            } else {
              state.hostAsarCmdHint = r?.cliApplyCmd || state.hostAsar?.cliApplyCmd || '';
              showWorkshopToast(r?.message || '客户端运行中占用文件，请完全退出后在独立终端执行下方命令', true);
            }
            render();
          }).catch(() => showWorkshopToast('原生引导写入请求失败', true));
        }
        else if (act === 'restore-host-asar') {
          void deps.hostApi('/api/host-asar/restore', { method: 'POST', body: '{}' }).then((r) => {
            if (r?.status) state.hostAsar = r.status;
            if (r?.ok) {
              state.hostAsarCmdHint = '';
              showWorkshopToast('↺ 已无损剥离原生引导钩子（汉化、表情包与原版备份完整保留）');
            } else {
              state.hostAsarCmdHint = r?.cliRestoreCmd || state.hostAsar?.cliRestoreCmd || '';
              showWorkshopToast(r?.message || '客户端运行中占用文件，请完全退出后在独立终端执行移除命令', true);
            }
            render();
          }).catch(() => showWorkshopToast('移除引导钩子请求失败', true));
        }
        else if (act === 'copy-host-asar-cmd') {
          const cmd = state.hostAsarCmdHint || (state.hostAsar?.patched ? state.hostAsar?.cliRestoreCmd : state.hostAsar?.cliApplyCmd) || '';
          if (cmd && navigator.clipboard?.writeText) {
            void navigator.clipboard.writeText(cmd).then(() => showWorkshopToast('📋 已复制终端命令，完全退出 Antigravity 后粘贴执行即可'));
          } else {
            showWorkshopToast(cmd || '暂无命令');
          }
        }
        else if (act === 'supreme-parade') {
          deps.onReplaySidecarEgg?.('supreme');
          void triggerSidecarEgg('supreme-maodie-parade');
        }
        else if (act === 'download-voice-pack') {
          showWorkshopToast('正在连接 GitHub Release 下载 4 角色语音包...');
          void deps.hostApi('/api/voice/download', { method: 'POST', body: JSON.stringify({ force: true }) }).then((r) => {
            if (r?.status) state.voiceStatus = r.status;
            showWorkshopToast(r?.ok ? '🎉 5 角色语音包已准备就绪！' : `语音包下载失败（当前由 Neon 音色兜底）：${r?.status?.error || ''}`, !r?.ok);
            render();
          }).catch(() => showWorkshopToast('下载请求异常', true));
        }
        else if (act === 'play-chorus') {
          try {
            const a = new Audio('/gemineko-audio/voices/neon/ach-all-chorus.mp3?v=0.9');
            a.volume = Math.max(0, Math.min(1, Number(c.voice?.volume ?? 0.85)));
            a.play().catch(() => {});
          } catch {}
        }
        return;
      }
      const equipSkinBtn = e.target.closest('[data-ws-equip-skin]');
      if (equipSkinBtn) {
        const activeSkin = equipSkinBtn.getAttribute('data-ws-equip-skin') || 'default';
        void deps.hostApi('/api/achievements/equip', { method: 'POST', body: JSON.stringify({ activeSkin }) }).then((r) => {
          if (r?.ok && r.config) {
            state.config = withLocalTypo(r.config);
            notifyHostTheme(state.config);
            render();
            showWorkshopToast(`👗 已切换立绘皮肤：${activeSkin}`);
          } else showWorkshopToast(r?.error || '切换皮肤失败', true);
        });
        return;
      }
      const dlSkinBtn = e.target.closest('[data-ws-dl-skin]');
      if (dlSkinBtn) {
        const skinId = dlSkinBtn.getAttribute('data-ws-dl-skin') || '';
        showWorkshopToast(`正在下载皮肤包 ${skinId}...`);
        void deps.hostApi('/api/skins/download', { method: 'POST', body: JSON.stringify({ skinId }) }).then((r) => {
          if (state.achievementsData && r?.skins) state.achievementsData.skinsStatus = r.skins;
          showWorkshopToast(r?.ok ? `🎉 皮肤包 ${skinId} 下载完成，可立即穿戴！` : `皮肤包下载失败：${r?.skin?.error || ''}`, !r?.ok);
          render();
        });
        return;
      }
      const equipTitleBtn = e.target.closest('[data-ws-equip-title]');
      if (equipTitleBtn) {
        const activeTitle = equipTitleBtn.getAttribute('data-ws-equip-title') || '';
        void deps.hostApi('/api/achievements/equip', { method: 'POST', body: JSON.stringify({ activeTitle }) }).then((r) => {
          if (r?.ok && r.config) {
            state.config = withLocalTypo(r.config);
            notifyHostTheme(state.config);
            render();
            showWorkshopToast(activeTitle ? `👑 已佩戴称号「${activeTitle}」` : '已卸下佩戴称号');
          } else showWorkshopToast(r?.error || '称号切换失败', true);
        });
        return;
      }
      const playSecretBtn = e.target.closest('[data-ws-play-secret]');
      if (playSecretBtn) {
        const lineId = playSecretBtn.getAttribute('data-ws-play-secret') || 'secret-line-1';
        const role = c.voice?.lastRole || 'neon';
        try {
          const a = new Audio(`/gemineko-audio/voices/${encodeURIComponent(role)}/${encodeURIComponent(lineId)}.mp3?v=0.9`);
          a.volume = Math.max(0, Math.min(1, Number(c.voice?.volume ?? 0.85)));
          a.play().catch(() => {});
        } catch {}
        return;
      }
      const actPackBtn = e.target.closest('[data-ws-activate]');
      if (actPackBtn) {
        void activatePack(actPackBtn.getAttribute('data-ws-activate'));
        return;
      }
      const instPackBtn = e.target.closest('[data-ws-install-id]');
      if (instPackBtn) {
        void installAndActivate({ packId: instPackBtn.getAttribute('data-ws-install-id') });
        return;
      }
      const uninstBtn = e.target.closest('[data-ws-uninstall]');
      if (uninstBtn) {
        void uninstallPack(uninstBtn.getAttribute('data-ws-uninstall'));
        return;
      }
      const presetBtn = e.target.closest('[data-ws-preset]');
      if (presetBtn) {
        void savePatch({ enabled: true, preset: presetBtn.getAttribute('data-ws-preset'), activeThemePackId: 'official-gemineko' });
        return;
      }
      const fontPresetBtn = e.target.closest('[data-ws-font-preset]');
      if (fontPresetBtn) {
        const key = fontPresetBtn.getAttribute('data-ws-font-preset');
        const map = { compact: { sidecarFontSize: 12, hostFontScale: 95 }, normal: { sidecarFontSize: 14, hostFontScale: 100 }, comfort: { sidecarFontSize: 16, hostFontScale: 110 }, large: { sidecarFontSize: 18, hostFontScale: 120 } };
        void savePatch({ typography: map[key] || map.normal });
        return;
      }
      const spriteQBtn = e.target.closest('[data-ws-sprite-q]');
      if (spriteQBtn) {
        const q = spriteQBtn.getAttribute('data-ws-sprite-q') || '512';
        writeLocalSpriteQ(q);
        void savePatch({ spriteQuality: q });
        return;
      }
      const dockSideBtn = e.target.closest('[data-ws-dock-side]');
      if (dockSideBtn) {
        const side = dockSideBtn.getAttribute('data-ws-dock-side') === 'right' ? 'right' : 'left';
        const nextDock = writeLocalDock({ ...(c.dock || readLocalDock()), side });
        void savePatch({ dock: nextDock });
        return;
      }
      const eggBtn = e.target.closest('[data-ws-egg]');
      if (eggBtn) {
        void triggerSidecarEgg(eggBtn.getAttribute('data-ws-egg'));
        return;
      }
      const replayBtn = e.target.closest('[data-ws-replay-egg]');
      if (replayBtn) {
        const eggId = replayBtn.getAttribute('data-ws-replay-egg');
        const scope = replayBtn.getAttribute('data-ws-replay-scope');
        if (scope === 'sidecar') {
          deps.onReplaySidecarEgg?.(eggId);
        } else {
          void triggerSidecarEgg('replay-egg', { eggId });
        }
      }
    };

    root.oninput = (e) => {
      const target = e.target;
      if (target.getAttribute('data-ws-voice-vol') === '1') {
        const valEl = root.querySelector('[data-ws-voice-vol-val="1"]');
        if (valEl) valEl.textContent = `${target.value}%`;
        return;
      }
      const typoKey = target?.getAttribute?.('data-ws-typo-range');
      if (typoKey) {
        const num = Number(target.value);
        const valEl = root.querySelector(`[data-ws-typo-val="${typoKey}"]`);
        if (valEl) valEl.textContent = typoKey === 'hostFontScale' ? `${num}%` : `${num}px`;
        const curTypo = state.config?.typography || readLocalTypo() || { sidecarFontSize: 14, hostFontScale: 100 };
        const nextTypo = writeLocalTypo({ ...curTypo, [typoKey]: num }) || curTypo;
        if (state.config) {
          state.config = { ...state.config, typography: nextTypo };
        }
        if (typoKey === 'sidecarFontSize' && state.config) {
          notifyHostTheme(state.config);
        }
        return;
      }
      const dockKey = target?.getAttribute?.('data-ws-dock-range');
      if (!dockKey) return;
      const num = Number(target.value);
      const valEl = root.querySelector(`[data-ws-dock-val="${dockKey}"]`);
      if (valEl) valEl.textContent = dockKey === 'badgeScale' ? `${num}%` : `${num}px`;
      const curDock = state.config?.dock || readLocalDock();
      const nextDock = writeLocalDock({ ...curDock, [dockKey]: num });
      if (state.config && nextDock) {
        state.config = { ...state.config, dock: nextDock };
        if (dockKey === 'sidecarAvatarSize') {
          notifyHostTheme(state.config);
        }
      }
    };

    root.onchange = (e) => {
      const target = e.target;
      if (!target) return;
      if (target.getAttribute('data-ws-import-file') === '1' && target.files?.[0]) {
        const reader = new FileReader();
        reader.onload = () => {
          try {
            const parsed = JSON.parse(String(reader.result || ''));
            void installAndActivate({ pack: parsed });
          } catch {
            showWorkshopToast('导入失败：文件不是合法 JSON', true);
          }
        };
        reader.readAsText(target.files[0], 'utf8');
        return;
      }
      const field = target.getAttribute('data-ws-field');
      if (field) {
        void savePatch({ [field]: target.value });
        return;
      }
      const boolField = target.getAttribute('data-ws-bool');
      if (boolField) {
        void savePatch({ [boolField]: Boolean(target.checked) });
        return;
      }
      if (target.getAttribute('data-ws-egg-sound') === '1') {
        void savePatch({ easterEggs: { ...(c.easterEggs || {}), soundEnabled: Boolean(target.checked) } });
        return;
      }
      const voiceBoolKey = target.getAttribute('data-ws-voice-bool');
      if (voiceBoolKey) {
        const val = Boolean(target.checked);
        const patch = { voice: { ...(c.voice || {}), [voiceBoolKey]: val } };
        if (voiceBoolKey === 'enabled') patch.easterEggs = { ...(c.easterEggs || {}), soundEnabled: val };
        void savePatch(patch);
        return;
      }
      if (target.getAttribute('data-ws-voice-vol') === '1') {
        void savePatch({ voice: { ...(c.voice || {}), volume: Number((Number(target.value) / 100).toFixed(2)) } });
        return;
      }
      if (target.getAttribute('data-ws-voice-birthday') === '1') {
        void savePatch({ voice: { ...(c.voice || {}), birthday: String(target.value || '').trim() } });
        return;
      }
      const startupKey = target.getAttribute('data-ws-startup');
      if (startupKey) {
        void savePatch({ startup: { ...(c.startup || {}), [startupKey]: Boolean(target.checked) } });
        return;
      }
      const memeKey = target.getAttribute('data-ws-meme');
      if (memeKey) {
        void savePatch({ memes: { ...(c.memes || {}), [memeKey]: Boolean(target.checked) } });
        return;
      }
      const i18nKey = target.getAttribute('data-ws-i18n');
      if (i18nKey) {
        void savePatch({ i18n: { ...(c.i18n || {}), [i18nKey]: target.value } });
        return;
      }
      const wmBool = target.getAttribute('data-ws-wm-bool');
      if (wmBool) {
        void savePatch({ watermark: { ...(c.watermark || {}), [wmBool]: Boolean(target.checked) } });
        return;
      }
      const wmKey = target.getAttribute('data-ws-wm');
      if (wmKey) {
        void savePatch({ watermark: { ...(c.watermark || {}), [wmKey]: target.value } });
        return;
      }
      const wmRange = target.getAttribute('data-ws-wm-range');
      if (wmRange) {
        void savePatch({ watermark: { ...(c.watermark || {}), [wmRange]: Number((Number(target.value) / 100).toFixed(2)) } });
        return;
      }
      const linkKey = target.getAttribute('data-ws-link');
      if (linkKey) {
        void savePatch({ linkages: { ...(c.linkages || {}), [linkKey]: Boolean(target.checked) } });
        return;
      }
      const wbKey = target.getAttribute('data-ws-wb');
      if (wbKey) {
        void savePatch({ workbench: { ...(c.workbench || {}), [wbKey]: Boolean(target.checked) } });
        return;
      }
      const wpKey = target.getAttribute('data-ws-wp');
      if (wpKey) {
        void savePatch({ wallpaper: { ...(c.wallpaper || {}), [wpKey]: target.value } });
        return;
      }
      const rangeKey = target.getAttribute('data-ws-wp-range');
      if (rangeKey) {
        const rawVal = Number(target.value);
        const val = rangeKey === 'blur' ? rawVal : Number((rawVal / 100).toFixed(2));
        void savePatch({ wallpaper: { ...(c.wallpaper || {}), [rangeKey]: val } });
        return;
      }
      const typoKey = target.getAttribute('data-ws-typo-range');
      if (typoKey) {
        void savePatch({ typography: { ...(c.typography || {}), [typoKey]: Number(target.value) } });
        return;
      }
      const dockKey = target.getAttribute('data-ws-dock-range');
      if (dockKey) {
        const nextDock = writeLocalDock({ ...(c.dock || readLocalDock()), [dockKey]: Number(target.value) });
        void savePatch({ dock: nextDock });
      }
    };

    const importCard = document.getElementById('gn-engine-import-card');
    if (importCard) {
      importCard.ondragover = (e) => {
        e.preventDefault();
        importCard.classList.add('is-dragover');
      };
      importCard.ondragleave = () => {
        importCard.classList.remove('is-dragover');
      };
      importCard.ondrop = (e) => {
        e.preventDefault();
        importCard.classList.remove('is-dragover');
        const file = e.dataTransfer?.files?.[0];
        if (file) {
          const reader = new FileReader();
          reader.onload = () => {
            try {
              const parsed = JSON.parse(String(reader.result || ''));
              void installAndActivate({ pack: parsed });
            } catch {
              showWorkshopToast('导入失败：拖入的文件不是有效皮肤文件', true);
            }
          };
          reader.readAsText(file, 'utf8');
          return;
        }
        const droppedText = e.dataTransfer?.getData?.('text/plain') || '';
        if (droppedText.trim()) {
          const inp = root.querySelector('[data-ws-import-smart="1"]');
          if (inp) inp.value = droppedText;
          void installFromSmartInput(droppedText);
        }
      };
    }
  }

  if (isEmbedWorkshop && typeof document !== 'undefined') {
    document.documentElement?.setAttribute('data-gn-embed', 'workshop');
  }

  function setTab(nextTab) {
    const cleanTab = ALLOWED_TABS.has(String(nextTab || '').trim().toLowerCase())
      ? String(nextTab).trim().toLowerCase()
      : 'store';
    state.tab = cleanTab;
    userClosedManually = false;
    if (!state.open) {
      setOpen(true);
    } else {
      render();
      deps.onWorkshopStateChange?.({ open: state.open, tab: state.tab });
    }
  }

  function setOpen(nextOpen, opts = {}) {
    if (isEmbedWorkshop && !nextOpen) {
      state.open = true;
      try { window.parent?.postMessage({ type: 'gemineko:close-workshop-modal' }, '*'); } catch {}
      return;
    }
    const next = Boolean(nextOpen);
    if (!next && opts.userAction) {
      userClosedManually = true;
    } else if (next) {
      userClosedManually = false;
    }
    state.open = next;
    const btn = document.getElementById('gn-workshop-toggle-btn');
    if (btn) btn.classList.toggle('is-active', state.open);
    if (state.open && (!state.config || !state.registry.length)) {
      void loadConfig();
    }
    render();
    deps.onWorkshopStateChange?.({ open: state.open, tab: state.tab });
  }

  if (typeof window !== 'undefined') {
    window.addEventListener('message', (ev) => {
      const msg = ev?.data;
      if (msg && msg.type === 'gemineko:open-workshop') {
        setTab(msg.tab || 'store');
      }
    });
    if (isEmbedWorkshop) {
      window.addEventListener('keydown', (ev) => {
        if (ev.key === 'Escape' && !ev.isComposing) {
          try { window.parent?.postMessage({ type: 'gemineko:close-workshop-modal' }, '*'); } catch {}
        }
      });
    }
  }

  async function pollEvents() {
    try {
      const data = await deps.hostApi('/api/theme/event');
      if (data?.ok && data.seq > state.lastEventSeq && data.latest) {
        const prev = state.lastEventSeq;
        state.lastEventSeq = data.seq;
        const ev = data.latest;
        if (prev > 0) {
          if (ev.type === 'hive-poke-burst' && ev.source === 'host') {
            deps.sidecarBanner('💥 主对话区捅了基米窝！5 位哈基米全员集结欢呼喵~');
          } else if (ev.type === 'open-workshop' && ev.source === 'host') {
            if (ev.tab && ALLOWED_TABS.has(ev.tab)) {
              setTab(ev.tab);
            } else {
              setOpen(true);
            }
          }
        } else if (
          ev.type === 'open-workshop' &&
          ev.source === 'host' &&
          (!ev.ts || (Date.now() - Number(ev.ts)) <= 10000)
        ) {
          // 首次挂载 iframe 时，自动消费主窗口 10 秒内发出的跳转指令，防止新开侧栏被忽略
          if (ev.tab && ALLOWED_TABS.has(ev.tab)) {
            setTab(ev.tab);
          } else {
            setOpen(true);
          }
        }
      }
    } catch {}
  }

  function syncExternalTypography(typo) {
    if (!typo || typeof typo !== 'object') return;
    const clean = writeLocalTypo({ ...(state.config?.typography || readLocalTypo() || { sidecarFontSize: 14, hostFontScale: 100 }), ...typo });
    if (state.config && clean) {
      state.config = { ...state.config, typography: clean };
    }
    const root = document.getElementById('gn-theme-workshop');
    if (root && !root.classList.contains('hidden') && clean) {
      const sRange = root.querySelector('[data-ws-typo-range="sidecarFontSize"]');
      const sVal = root.querySelector('[data-ws-typo-val="sidecarFontSize"]');
      if (sRange) sRange.value = String(clean.sidecarFontSize);
      if (sVal) sVal.textContent = `${clean.sidecarFontSize}px`;
      const hRange = root.querySelector('[data-ws-typo-range="hostFontScale"]');
      const hVal = root.querySelector('[data-ws-typo-val="hostFontScale"]');
      if (hRange) hRange.value = String(clean.hostFontScale);
      if (hVal) hVal.textContent = `${clean.hostFontScale}%`;
    }
  }

  function syncExternalConfig(extCfg) {
    if (!extCfg || typeof extCfg !== 'object') return;
    state.config = withLocalTypo(extCfg, state.config?.typography, state.config?.spriteQuality, state.config?.dock);
    if (!state.open) return;
    const root = document.getElementById('gn-theme-workshop');
    if (root && !root.classList.contains('hidden')) {
      const ae = document.activeElement;
      if (ae && root.contains(ae) && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA' || ae.tagName === 'SELECT')) {
        return;
      }
      render();
    }
  }

  return {
    isOpen: () => state.open,
    getTab: () => state.tab,
    hasUserClosed: () => userClosedManually,
    setOpen,
    setTab,
    toggle: () => setOpen(!state.open, { userAction: true }),
    loadConfig,
    pollEvents,
    triggerSidecarEgg,
    triggerAlchemy,
    syncExternalTypography,
    syncExternalConfig,
  };
}
