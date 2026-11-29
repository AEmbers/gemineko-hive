#!/usr/bin/env node
/**
 * @file Gemineko Theme Studio MCP Server（零外部依赖 Node ESM Stdio JSON-RPC）
 * 让 Antigravity Agent 可根据用户自然语言或参考图，对《基米窝》14 个 UI 控件执行
 * 0ms 实时热预览定制、安全校验、GHIVE1 皮肤口令导出与官方社区墙一键投稿。
 */

import { execFile } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { getDefaultRuntimeEndpointPath } from '../host-asar-patcher.mjs';
import { BRAND_META } from '../meta/brand.mjs';
import {
  ALLOWED_PRESETS,
  ALLOWED_THEME_INTENSITIES,
  ROLE_PALETTES,
  THEME_PRESETS,
  createThemeConfigStore,
  resolveThemeConfigPath,
} from '../theme/host-theme-config.mjs';
import {
  ALLOWED_CONTROL_CSS_PROPS,
  THEME_CONTROL_CATALOG,
  compileControlsToCss,
} from '../theme/theme-controls.mjs';
import {
  createThemePackManager,
  decodeThemeShareCode,
  encodeThemeShareCode,
  sanitizeThemePack,
} from '../theme/theme-store.mjs';

const execFileAsync = promisify(execFile);

const THEME_STUDIO_TOOLS = [
  {
    name: 'theme_studio_get_spec',
    description: '获取《基米窝》全控件主题引擎规范：14 个可自定义 UI 控件槽位清单、CSS 属性白名单、基底预设/视觉模式枚举、安全红线及 Sidecar 实时热预览连接状态。创作或修改皮肤前应先调用此工具。',
    inputSchema: {
      type: 'object',
      properties: {},
    },
  },
  {
    name: 'theme_studio_inspect_current',
    description: '读取当前生效的《基米窝》主题配置、当前皮肤包详细参数（含已定制控件、强调色、极光与 CSS）以及本地已安装主题列表。',
    inputSchema: {
      type: 'object',
      properties: {},
    },
  },
  {
    name: 'theme_studio_patch_theme',
    description: '创建或增量更新全控件主题草稿并实时热预览到 Antigravity 主窗口。支持定制 14 个 UI 控件的样式（传 null 可清除某控件覆写），自动执行安全消毒并持久化。',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string', description: '主题包英文 ID（2~48位小写字母/数字/连字符；留空时优先复用当前自定义皮肤或按 name 自动生成）' },
        name: { type: 'string', description: '皮肤名称（支持中文，如「霓虹樱花玻璃」）' },
        authorName: { type: 'string', description: '创作者署名' },
        description: { type: 'string', description: '皮肤亮点简介' },
        scheme: { type: 'string', enum: ['light', 'dark', 'auto'], description: '浅色 / 深色 / 自动配色倾向' },
        basePreset: { type: 'string', description: '基底预设：auto / nebula-day / cream-paper / starry-nest / carbon-obsidian 等' },
        themeIntensity: { type: 'string', enum: ['optical-neko', 'vivid', 'minimal'], description: '视觉浓度模式' },
        accent: {
          type: 'object',
          description: '主强调色系：{ primary, accent2, accent3, glow, gradient }',
          properties: {
            primary: { type: 'string' },
            accent2: { type: 'string' },
            accent3: { type: 'string' },
            glow: { type: 'string' },
            gradient: { type: 'string' },
          },
        },
        aurora: {
          type: 'array',
          items: { type: 'string' },
          description: '最多 3 个底部极光氛围色（RGBA/Hex）',
        },
        tokens: {
          type: 'object',
          additionalProperties: { type: 'string' },
          description: '额外覆写的 CSS 变量（键名须以 -- 开头）',
        },
        controls: {
          type: 'object',
          description: '按控件 ID 定制样式（如 { "composer.card": { "border-radius": "20px", "border": "1.5px solid rgba(56,189,248,0.5)" } }；控件值设为 null 可移除该控件覆写）',
        },
        mergeControls: {
          type: 'boolean',
          default: true,
          description: '是否与已有定制控件增量合并（默认 true；设为 false 将整套替换 controls）',
        },
        customCss: { type: 'string', description: '补充高级作用域 CSS（自动经过安全消毒拦截危险规则）' },
        watermarkText: { type: 'string', description: '角落角标水印文字（最多 48 字符）' },
        tags: { type: 'array', items: { type: 'string' }, description: '主题标签列表（最多 6 个）' },
        wallpaper: {
          type: 'object',
          description: '可选同步调整壁纸参数（mode: off/custom/preset, blur, opacity 等）',
        },
        activate: { type: 'boolean', default: true, description: '保存后是否立即激活并热预览（默认 true）' },
      },
    },
  },
  {
    name: 'theme_studio_validate_pack',
    description: '对指定的主题包对象、GHIVE1 皮肤口令码或当前已激活皮肤执行安全消毒校验、控件覆盖报告与可读性建议。',
    inputSchema: {
      type: 'object',
      properties: {
        pack: { type: 'object', description: '待校验的主题包 JSON 对象（可选）' },
        shareCode: { type: 'string', description: '待校验的 GHIVE1:... 皮肤口令码或含口令文本（可选）' },
      },
    },
  },
  {
    name: 'theme_studio_export_share',
    description: '将指定或当前皮肤打包生成可直接发给好友/社群粘贴试穿的「GHIVE1:...」皮肤口令码与中文安利文案，并可选导出 .gemineko-theme.json 文件。',
    inputSchema: {
      type: 'object',
      properties: {
        packId: { type: 'string', description: '要导出的主题 ID（默认使用当前激活皮肤或按当前配置打包）' },
        name: { type: 'string', description: '覆盖导出时的皮肤名称（可选）' },
        authorName: { type: 'string', description: '覆盖导出时的作者署名（可选）' },
        description: { type: 'string', description: '覆盖导出时的简介（可选）' },
        saveToFile: { type: 'boolean', default: false, description: '是否同时保存 .gemineko-theme.json 到本地文件' },
        outputDir: { type: 'string', description: 'saveToFile=true 时的保存目录（默认用户下载目录）' },
      },
    },
  },
  {
    name: 'theme_studio_submit_to_wall',
    description: '为作品生成官方社区墙投稿包、预览摘要与预填 GitHub Issue 链接；仅当用户明确确认且传入 confirmPublish=true、mode="gh_issue" 时才会调用本地 gh CLI 创建投稿 Issue。',
    inputSchema: {
      type: 'object',
      properties: {
        packId: { type: 'string', description: '要投稿的皮肤 ID（默认当前皮肤）' },
        authorName: { type: 'string', description: '投稿作者署名（可选）' },
        highlights: { type: 'string', description: '投稿展示亮点说明（可选）' },
        mode: { type: 'string', enum: ['prepare', 'gh_issue'], default: 'prepare', description: 'prepare=生成投稿包与预填链接（默认）；gh_issue=通过本地 gh CLI 实际提交 Issue' },
        confirmPublish: { type: 'boolean', default: false, description: '当 mode="gh_issue" 时必须明确设为 true 才会执行远端提交' },
      },
    },
  },
  {
    name: 'theme_studio_reset_or_switch',
    description: '将主窗口一键切换回官方旗舰主题（official-gemineko）、官方暗黑（official-carbon-obsidian）或任意已安装的社区皮肤包，支持 0ms 热切换。',
    inputSchema: {
      type: 'object',
      properties: {
        packId: { type: 'string', default: 'official-gemineko', description: '目标主题 ID，默认 official-gemineko' },
        syncBasePreset: { type: 'boolean', default: true, description: '切换时是否同步套用主题包推荐的基底预设与视觉浓度' },
      },
    },
  },
];

function slugifyThemeId(rawName, fallbackPrefix = 'studio-theme') {
  const ascii = String(rawName || '')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 36);
  const suffix = Date.now().toString(36).slice(-4);
  if (ascii.length >= 3 && /^[a-z0-9]/.test(ascii)) {
    return `${ascii}-${suffix}`.slice(0, 48);
  }
  return `${fallbackPrefix}-${suffix}`;
}

function mergeControlDicts(baseControls, patchControls) {
  const next = {};
  if (baseControls && typeof baseControls === 'object') {
    for (const [k, v] of Object.entries(baseControls)) {
      if (v && typeof v === 'object' && !Array.isArray(v)) {
        next[k] = { ...v };
      }
    }
  }
  if (!patchControls || typeof patchControls !== 'object' || Array.isArray(patchControls)) {
    return next;
  }
  for (const [ctrlId, propPatch] of Object.entries(patchControls)) {
    if (propPatch === null) {
      delete next[ctrlId];
      continue;
    }
    if (!propPatch || typeof propPatch !== 'object' || Array.isArray(propPatch)) continue;
    const mergedProps = { ...(next[ctrlId] || {}) };
    for (const [pKey, pVal] of Object.entries(propPatch)) {
      if (pVal === null || pVal === undefined || String(pVal).trim() === '') {
        delete mergedProps[pKey];
      } else {
        mergedProps[pKey] = String(pVal).trim();
      }
    }
    if (Object.keys(mergedProps).length > 0) {
      next[ctrlId] = mergedProps;
    } else {
      delete next[ctrlId];
    }
  }
  return next;
}

/**
 * 创建可测试、可直连 Sidecar 或离线落盘的 Theme Studio MCP 工具处理器。
 * @param {{
 *   endpointPath?: string,
 *   themeConfigPath?: string,
 *   themePacksDir?: string,
 *   fetchImpl?: typeof fetch,
 *   execGhImpl?: (args: string[]) => Promise<{ stdout: string, stderr: string }>,
 * }} [options]
 */
export function createThemeStudioHandler(options = {}) {
  const endpointPath = options.endpointPath || process.env.GEMINEKO_RUNTIME_ENDPOINT || getDefaultRuntimeEndpointPath();
  const fetchFn = options.fetchImpl || globalThis.fetch;
  const execGhFn = options.execGhImpl || (async (args) => execFileAsync('gh', args, { timeout: 15000, windowsHide: true }));

  function readLiveEndpoint() {
    try {
      if (!existsSync(endpointPath)) return null;
      const parsed = JSON.parse(readFileSync(endpointPath, 'utf8'));
      if (parsed && typeof parsed.origin === 'string' && parsed.origin.startsWith('http://127.0.0.1:')) {
        return {
          origin: parsed.origin.replace(/\/+$/, ''),
          token: String(parsed.token || ''),
          version: String(parsed.version || ''),
        };
      }
    } catch {}
    return null;
  }

  async function callLiveSidecar(pathname, { method = 'GET', body } = {}) {
    const ep = readLiveEndpoint();
    if (!ep || typeof fetchFn !== 'function') return { ok: false, offline: true };
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 2500);
    try {
      const headers = {};
      if (ep.token) headers['x-sidecar-token'] = ep.token;
      if (body !== undefined) headers['Content-Type'] = 'application/json';
      const resp = await fetchFn(`${ep.origin}${pathname}`, {
        method,
        headers,
        signal: ctrl.signal,
        ...(body !== undefined ? { body: typeof body === 'string' ? body : JSON.stringify(body) } : {}),
      });
      const data = await resp.json().catch(() => null);
      if (!resp.ok) {
        return { ok: false, offline: false, status: resp.status, error: data?.error || `HTTP ${resp.status}`, data };
      }
      return { ok: true, offline: false, endpoint: ep, data };
    } catch {
      return { ok: false, offline: true };
    } finally {
      clearTimeout(timer);
    }
  }

  function getLocalFallbackStores() {
    const configStore = createThemeConfigStore(options.themeConfigPath || resolveThemeConfigPath());
    const packManager = createThemePackManager({
      packsDir: options.themePacksDir,
      disableNetwork: true,
    });
    return { configStore, packManager };
  }

  async function loadCurrentState() {
    const liveCfg = await callLiveSidecar('/api/theme/config');
    const liveReg = await callLiveSidecar('/api/store/registry');
    if (liveCfg.ok && liveCfg.data?.config) {
      return {
        live: true,
        endpoint: liveCfg.endpoint,
        config: liveCfg.data.config,
        registry: liveReg.ok && Array.isArray(liveReg.data?.registry) ? liveReg.data.registry : [],
      };
    }
    const { configStore, packManager } = getLocalFallbackStores();
    const cfg = configStore.get();
    const pack = cfg.activeThemePackId && cfg.activeThemePackId !== 'official-gemineko'
      ? packManager.getPackById(cfg.activeThemePackId)
      : null;
    const reg = await packManager.getCommunityRegistry().catch(() => ({ registry: [] }));
    return {
      live: false,
      endpoint: null,
      config: { ...cfg, activeThemePack: pack || null },
      registry: reg.registry || [],
    };
  }

  async function handleGetSpec() {
    const ep = readLiveEndpoint();
    let sidecarOnline = false;
    if (ep) {
      const ping = await callLiveSidecar('/api/theme/config');
      sidecarOnline = ping.ok;
    }
    return {
      ok: true,
      studioVersion: BRAND_META.version,
      sidecarOnline,
      liveOrigin: sidecarOnline ? ep?.origin : null,
      controlCount: THEME_CONTROL_CATALOG.length,
      controls: THEME_CONTROL_CATALOG,
      allowedCssProps: [...ALLOWED_CONTROL_CSS_PROPS],
      allowedPresets: [...ALLOWED_PRESETS],
      allowedThemeIntensities: [...ALLOWED_THEME_INTENSITIES],
      safetyRules: [
        '禁止覆盖或隐藏 [data-has-browser-hole="true"] 透明挖孔节点，编译器已自动为危险区域添加 :not([data-has-browser-hole="true"]) 保护。',
        '所有 CSS 属性名自动转为短横线并须属于 allowedCssProps 白名单；禁止 ;、{、}、javascript:、@import 与非 https:// 的 url()。',
        'customCss 限制 12KB 以内且经服务端与宿主双端消毒；优先使用 controls 字典修改 14 个标准控件槽位。',
      ],
    };
  }

  async function handleInspectCurrent() {
    const cur = await loadCurrentState();
    const pack = cur.config?.activeThemePack || null;
    return {
      ok: true,
      liveHotReload: cur.live,
      activeThemePackId: cur.config?.activeThemePackId || 'official-gemineko',
      preset: cur.config?.preset || 'auto',
      themeIntensity: cur.config?.themeIntensity || 'optical-neko',
      accentMode: cur.config?.accentMode || 'follow-role',
      activePack: pack
        ? {
            id: pack.id,
            name: pack.name,
            scheme: pack.scheme,
            author: pack.author,
            description: pack.description,
            accent: pack.accent,
            aurora: pack.aurora,
            tokens: pack.tokens || {},
            controls: pack.controls || {},
            customizedControlIds: Object.keys(pack.controls || {}),
            customCss: pack.customCss || '',
            watermarkText: pack.watermarkText || '',
          }
        : null,
      installedOrCatalogPacks: (cur.registry || []).map((p) => ({
        id: p.id,
        name: p.name,
        official: Boolean(p.official),
        installed: Boolean(p.installed),
        active: p.id === (cur.config?.activeThemePackId || 'official-gemineko'),
        customizedControlCount: Object.keys(p.controls || {}).length,
      })),
    };
  }

  async function handlePatchTheme(args = {}) {
    const cur = await loadCurrentState();
    const curPack = cur.config?.activeThemePack && cur.config.activeThemePack.id !== 'official-gemineko'
      ? cur.config.activeThemePack
      : null;

    let targetId = String(args.id || '').trim().toLowerCase();
    if (!targetId) {
      if (curPack && curPack.id && curPack.id !== 'official-carbon-obsidian') {
        targetId = curPack.id;
      } else {
        targetId = slugifyThemeId(args.name, 'studio-skin');
      }
    }
    if (targetId === 'official-gemineko' || targetId === 'official-carbon-obsidian') {
      targetId = slugifyThemeId(args.name || `${targetId}-custom`, 'studio-skin');
    }

    const base = curPack && curPack.id === targetId ? curPack : (curPack || {});
    const mergeCtrls = args.mergeControls !== false;
    const nextControls = mergeCtrls
      ? mergeControlDicts(base.controls || {}, args.controls)
      : mergeControlDicts({}, args.controls);

    const activeRole = ROLE_PALETTES[cur.config?.accentMode] || ROLE_PALETTES.neon;
    const presetObj = THEME_PRESETS[args.basePreset || cur.config?.preset] || THEME_PRESETS['nebula-day'];
    const rawScheme = args.scheme || base.scheme || (cur.config?.preset === 'auto' ? 'auto' : presetObj?.scheme) || 'auto';

    const candidate = {
      schemaVersion: 1,
      id: targetId,
      name: String(args.name || base.name || 'AI 定制专属皮肤').trim(),
      version: String(args.version || base.version || '1.0.0').trim(),
      scheme: rawScheme,
      author: {
        name: String(args.authorName || base.author?.name || 'Antigravity Creator').trim(),
      },
      license: 'MIT',
      description: String(args.description !== undefined ? args.description : (base.description || '由 Gemineko Theme Studio MCP 全控件精调生成')).trim(),
      tags: Array.isArray(args.tags) ? args.tags : (Array.isArray(base.tags) && base.tags.length ? base.tags : ['MCP精调', '全控件']),
      swatches: Array.isArray(args.swatches) ? args.swatches : (Array.isArray(base.swatches) ? base.swatches : presetObj?.swatches),
      basePreset: ALLOWED_PRESETS.has(args.basePreset) ? args.basePreset : (base.basePreset || (ALLOWED_PRESETS.has(cur.config?.preset) ? cur.config.preset : 'auto')),
      themeIntensity: ALLOWED_THEME_INTENSITIES.has(args.themeIntensity)
        ? args.themeIntensity
        : (base.themeIntensity || cur.config?.themeIntensity || 'optical-neko'),
      tokens: args.tokens && typeof args.tokens === 'object'
        ? { ...(base.tokens || {}), ...args.tokens }
        : (base.tokens || {}),
      aurora: Array.isArray(args.aurora)
        ? args.aurora
        : (Array.isArray(base.aurora) && base.aurora.length ? base.aurora : [activeRole.aurora1, activeRole.aurora2, activeRole.aurora3]),
      accent: args.accent && typeof args.accent === 'object'
        ? { ...(base.accent || {}), ...args.accent }
        : (base.accent && Object.keys(base.accent).length
            ? base.accent
            : {
                primary: activeRole.primary,
                accent2: activeRole.accent2,
                accent3: activeRole.accent3,
                glow: activeRole.glow,
                gradient: activeRole.gradient,
              }),
      controls: nextControls,
      customCss: typeof args.customCss === 'string' ? args.customCss : (base.customCss || ''),
      watermarkText: typeof args.watermarkText === 'string' ? args.watermarkText : (base.watermarkText || ''),
      homepage: BRAND_META.repoUrl,
    };

    const sanitized = sanitizeThemePack(candidate, { allowOfficial: false });
    if (!sanitized.ok) {
      return { ok: false, error: sanitized.error };
    }

    const activate = args.activate !== false;
    const compiledControlsCss = compileControlsToCss(sanitized.pack.id, sanitized.pack.controls);
    const liveInstall = await callLiveSidecar('/api/store/install', {
      method: 'POST',
      body: { pack: sanitized.pack, activate },
    });

    let liveHotReload = false;
    let finalWarnings = [...(sanitized.warnings || [])];
    if (liveInstall.ok) {
      liveHotReload = true;
      if (Array.isArray(liveInstall.data?.warnings)) {
        finalWarnings = [...new Set([...finalWarnings, ...liveInstall.data.warnings])];
      }
      if (args.wallpaper && typeof args.wallpaper === 'object') {
        await callLiveSidecar('/api/theme/config', {
          method: 'POST',
          body: { wallpaper: args.wallpaper },
        });
      }
    } else if (!liveInstall.offline) {
      return { ok: false, error: liveInstall.error || 'Sidecar 安装主题失败' };
    } else {
      const { configStore, packManager } = getLocalFallbackStores();
      const saved = packManager.installPack(sanitized.pack);
      if (!saved.ok) return saved;
      if (activate) {
        const patch = {
          enabled: true,
          activeThemePackId: saved.pack.id,
          preset: saved.pack.basePreset,
          themeIntensity: saved.pack.themeIntensity,
        };
        if (args.wallpaper && typeof args.wallpaper === 'object') {
          patch.wallpaper = args.wallpaper;
        }
        configStore.update(patch);
      }
    }

    return {
      ok: true,
      liveHotReload,
      activated: activate,
      pack: sanitized.pack,
      customizedControlIds: Object.keys(sanitized.pack.controls || {}),
      compiledControlsCss,
      warnings: finalWarnings,
    };
  }

  async function handleValidatePack(args = {}) {
    let targetPack = null;
    let decodeWarnings = [];
    if (typeof args.shareCode === 'string' && args.shareCode.trim()) {
      const dec = decodeThemeShareCode(args.shareCode);
      if (!dec.ok) return dec;
      targetPack = dec.pack;
      decodeWarnings = dec.warnings || [];
    } else if (args.pack && typeof args.pack === 'object') {
      const res = sanitizeThemePack(args.pack, { allowOfficial: false });
      if (!res.ok) return res;
      targetPack = res.pack;
      decodeWarnings = res.warnings || [];
    } else {
      const cur = await loadCurrentState();
      if (!cur.config?.activeThemePack) {
        const { packManager } = getLocalFallbackStores();
        const exported = packManager.exportThemePack(cur.config || {});
        if (!exported.ok) return exported;
        targetPack = exported.pack;
      } else {
        targetPack = cur.config.activeThemePack;
      }
    }

    const customizedIds = Object.keys(targetPack.controls || {});
    const recommendations = [];
    if (customizedIds.length === 0 && !targetPack.customCss) {
      recommendations.push('当前尚未定制任何独立控件槽位，可用 theme_studio_patch_theme 精细调节 composer.card、message.userBubble 等 14 个控件。');
    }
    if (targetPack.controls?.['window.canvas']?.background && !targetPack.controls?.['window.canvas']?.color && !targetPack.controls?.['message.userBubble']?.color) {
      recommendations.push('提示：自定义画布背景色时，建议同步确认文字与气泡颜色保持清晰对比度。');
    }

    return {
      ok: true,
      id: targetPack.id,
      name: targetPack.name,
      customizedControlCount: customizedIds.length,
      customizedControlIds: customizedIds,
      totalCatalogControls: THEME_CONTROL_CATALOG.length,
      warnings: decodeWarnings,
      recommendations,
      compiledControlsCssPreview: compileControlsToCss(targetPack.id, targetPack.controls || {}),
    };
  }

  async function resolvePackForExport(args = {}) {
    const cur = await loadCurrentState();
    const { packManager } = getLocalFallbackStores();
    let pack = null;

    if (args.packId) {
      const found = (cur.registry || []).find((item) => item.id === String(args.packId).trim().toLowerCase())
        || packManager.getPackById(args.packId);
      if (!found) {
        return { ok: false, error: `未找到主题包 ${args.packId}` };
      }
      pack = { ...found };
    } else if (cur.config?.activeThemePack && cur.config.activeThemePack.id !== 'official-gemineko') {
      pack = { ...cur.config.activeThemePack };
    } else {
      const exported = packManager.exportThemePack(cur.config || {}, {
        name: args.name,
        authorName: args.authorName,
        description: args.description,
      });
      if (!exported.ok) return exported;
      pack = exported.pack;
    }

    if (pack.id === 'official-gemineko' || pack.id === 'official-carbon-obsidian') {
      pack.id = slugifyThemeId(args.name || `${pack.id}-remix`, 'remix-skin');
      delete pack.official;
      delete pack.builtin;
    }
    if (args.name) pack.name = String(args.name).trim().slice(0, 64);
    if (args.authorName) pack.author = { ...(pack.author || {}), name: String(args.authorName).trim().slice(0, 48) };
    if (args.description) pack.description = String(args.description).trim().slice(0, 240);

    const sanitized = sanitizeThemePack(pack, { allowOfficial: false });
    if (!sanitized.ok) return sanitized;
    const finalPack = {
      ...sanitized.pack,
      engine: BRAND_META.engineName,
      engineVersion: BRAND_META.version,
      engineUrl: BRAND_META.repoUrl,
      copyright: BRAND_META.copyrightLine,
    };
    return { ok: true, pack: finalPack };
  }

  async function handleExportShare(args = {}) {
    const resolved = await resolvePackForExport(args);
    if (!resolved.ok) return resolved;

    const encoded = encodeThemeShareCode(resolved.pack);
    if (!encoded.ok) return encoded;

    const filename = `${resolved.pack.id}.gemineko-theme.json`;
    let savedFilePath = '';
    if (args.saveToFile) {
      const outDir = args.outputDir
        ? path.resolve(String(args.outputDir))
        : path.join(os.homedir(), 'Downloads');
      mkdirSync(outDir, { recursive: true });
      savedFilePath = path.join(outDir, filename);
      writeFileSync(savedFilePath, JSON.stringify(resolved.pack, null, 2), 'utf8');
    }

    return {
      ok: true,
      filename,
      savedFilePath: savedFilePath || undefined,
      shareCode: encoded.shareCode,
      shareText: encoded.shareText,
      pack: resolved.pack,
      customizedControlIds: Object.keys(resolved.pack.controls || {}),
    };
  }

  async function handleSubmitToWall(args = {}) {
    const resolved = await resolvePackForExport({
      packId: args.packId,
      authorName: args.authorName,
    });
    if (!resolved.ok) return resolved;

    const pack = resolved.pack;
    const encoded = encodeThemeShareCode(pack);
    const controlList = Object.keys(pack.controls || {});
    const title = `[Theme Submission] ${pack.name} (${pack.id}) by ${pack.author?.name || 'Community'}`;
    const issueBody = [
      `## 🎨 皮肤基本信息`,
      `- **皮肤名称**：${pack.name}`,
      `- **主题 ID**：\`${pack.id}\``,
      `- **作者署名**：${pack.author?.name || 'Community'}`,
      `- **明暗基底**：\`${pack.scheme}\` / \`${pack.basePreset}\` / \`${pack.themeIntensity}\``,
      `- **色板预览**：${(pack.swatches || []).map((c) => `\`${c}\``).join(' ')}`,
      `- **亮点说明**：${args.highlights || pack.description || '基于 Gemineko Theme Studio MCP 打造的全控件主题'}`,
      `- **独立定制控件 (${controlList.length}/14)**：${controlList.length ? controlList.map((id) => `\`${id}\``).join('、') : '仅全局调色与预设'}`,
      ``,
      `## ✨ 1 秒试穿口令（直接粘贴进基米窝主题商店即可穿上）`,
      '```text',
      encoded.ok ? encoded.shareCode : '',
      '```',
      ``,
      `## 📦 完整主题包 JSON`,
      '```json',
      JSON.stringify(pack, null, 2),
      '```',
    ].join('\n');

    const prefillUrl = `${BRAND_META.submitThemeUrl}&title=${encodeURIComponent(title)}`;
    const mode = args.mode === 'gh_issue' ? 'gh_issue' : 'prepare';

    if (mode === 'gh_issue') {
      if (args.confirmPublish !== true) {
        return {
          ok: false,
          error: '为避免误发公开 Issue，调用 mode="gh_issue" 前必须向用户确认并传 confirmPublish: true。',
          prefillUrl,
          issueTitle: title,
          issueBody,
          shareCode: encoded.ok ? encoded.shareCode : '',
        };
      }
      try {
        const res = await execGhFn([
          'issue',
          'create',
          '--repo',
          BRAND_META.repoSlug,
          '--title',
          title,
          '--body',
          issueBody,
          '--label',
          'theme-submission',
        ]);
        const issueUrl = String(res?.stdout || '').trim().split(/\s+/).find((s) => /^https?:\/\//.test(s)) || String(res?.stdout || '').trim();
        return {
          ok: true,
          published: true,
          issueUrl,
          issueTitle: title,
          shareCode: encoded.ok ? encoded.shareCode : '',
        };
      } catch (err) {
        return {
          ok: false,
          published: false,
          error: `调用 gh CLI 投稿失败（请确认已登录 gh auth login 且网络可达）: ${err?.message || err}`,
          prefillUrl,
          issueTitle: title,
          issueBody,
          shareCode: encoded.ok ? encoded.shareCode : '',
        };
      }
    }

    return {
      ok: true,
      published: false,
      mode: 'prepare',
      prefillUrl,
      issueTitle: title,
      issueBody,
      shareCode: encoded.ok ? encoded.shareCode : '',
      shareText: encoded.ok ? encoded.shareText : '',
      customizedControlIds: controlList,
    };
  }

  async function handleResetOrSwitch(args = {}) {
    const targetId = String(args.packId || 'official-gemineko').trim().toLowerCase() || 'official-gemineko';
    const syncBasePreset = args.syncBasePreset !== false;
    const liveSwitch = await callLiveSidecar('/api/store/activate', {
      method: 'POST',
      body: { packId: targetId, syncBasePreset },
    });

    if (liveSwitch.ok) {
      return {
        ok: true,
        liveHotReload: true,
        activeThemePackId: liveSwitch.data?.config?.activeThemePackId || targetId,
      };
    }
    if (!liveSwitch.offline) {
      return { ok: false, error: liveSwitch.error || `切换主题 ${targetId} 失败` };
    }

    const { configStore, packManager } = getLocalFallbackStores();
    let patch = { enabled: true, activeThemePackId: 'official-gemineko' };
    if (targetId !== 'official-gemineko') {
      const found = packManager.getPackById(targetId);
      if (!found) return { ok: false, error: `未找到主题包 ${targetId}` };
      patch.activeThemePackId = found.id;
      if (syncBasePreset) {
        if (found.basePreset) patch.preset = found.basePreset;
        if (found.themeIntensity) patch.themeIntensity = found.themeIntensity;
      }
    } else if (syncBasePreset) {
      patch.preset = 'auto';
      patch.themeIntensity = 'optical-neko';
    }
    const nextCfg = configStore.update(patch);
    return {
      ok: true,
      liveHotReload: false,
      activeThemePackId: nextCfg.activeThemePackId,
    };
  }

  async function callTool(name, args = {}) {
    if (name === 'theme_studio_get_spec') return handleGetSpec();
    if (name === 'theme_studio_inspect_current') return handleInspectCurrent();
    if (name === 'theme_studio_patch_theme') return handlePatchTheme(args);
    if (name === 'theme_studio_validate_pack') return handleValidatePack(args);
    if (name === 'theme_studio_export_share') return handleExportShare(args);
    if (name === 'theme_studio_submit_to_wall') return handleSubmitToWall(args);
    if (name === 'theme_studio_reset_or_switch') return handleResetOrSwitch(args);
    throw new Error(`Unknown tool: ${name}`);
  }

  return {
    tools: THEME_STUDIO_TOOLS,
    callTool,
  };
}

function startStdioServer() {
  const handler = createThemeStudioHandler();
  let useContentLength = false;

  const sendRpc = (obj) => {
    const json = JSON.stringify(obj);
    if (useContentLength) {
      const bytes = Buffer.byteLength(json, 'utf8');
      process.stdout.write(`Content-Length: ${bytes}\r\n\r\n${json}`);
    } else {
      process.stdout.write(`${json}\n`);
    }
  };

  async function handleMessage(msg) {
    if (!msg || typeof msg !== 'object') return;
    const { id, method, params } = msg;
    if (method === 'notifications/initialized' || id === undefined || id === null) return;

    try {
      if (method === 'initialize') {
        const clientProto = typeof params?.protocolVersion === 'string'
          ? params.protocolVersion
          : '2024-11-05';
        sendRpc({
          jsonrpc: '2.0',
          id,
          result: {
            protocolVersion: clientProto,
            capabilities: { tools: {} },
            serverInfo: {
              name: 'gemineko-theme-studio',
              version: BRAND_META.version,
            },
          },
        });
        return;
      }

      if (method === 'ping') {
        sendRpc({ jsonrpc: '2.0', id, result: {} });
        return;
      }

      if (method === 'tools/list') {
        sendRpc({
          jsonrpc: '2.0',
          id,
          result: { tools: handler.tools },
        });
        return;
      }

      if (method === 'tools/call') {
        const toolName = String(params?.name || '');
        const toolArgs = params?.arguments && typeof params.arguments === 'object' ? params.arguments : {};
        try {
          const resultObj = await handler.callTool(toolName, toolArgs);
          const isError = resultObj && resultObj.ok === false;
          sendRpc({
            jsonrpc: '2.0',
            id,
            result: {
              ...(isError ? { isError: true } : {}),
              content: [{ type: 'text', text: JSON.stringify(resultObj, null, 2) }],
            },
          });
        } catch (err) {
          sendRpc({
            jsonrpc: '2.0',
            id,
            result: {
              isError: true,
              content: [{ type: 'text', text: err instanceof Error ? err.message : String(err) }],
            },
          });
        }
        return;
      }

      sendRpc({
        jsonrpc: '2.0',
        id,
        error: { code: -32601, message: `Method not found: ${method}` },
      });
    } catch (err) {
      sendRpc({
        jsonrpc: '2.0',
        id,
        error: { code: -32603, message: err instanceof Error ? err.message : String(err) },
      });
    }
  }

  let rawBuf = Buffer.alloc(0);
  const queue = [];
  let draining = false;

  const drainQueue = async () => {
    if (draining) return;
    draining = true;
    while (queue.length > 0) {
      const msg = queue.shift();
      await handleMessage(msg);
    }
    draining = false;
  };

  const tryParseBuffer = () => {
    while (rawBuf.length > 0) {
      const headerProbe = rawBuf.slice(0, 64).toString('utf8');
      if (/^Content-Length:\s*\d+/i.test(headerProbe)) {
        const sepIdx = rawBuf.indexOf('\r\n\r\n');
        const sepLen = sepIdx !== -1 ? 4 : 0;
        const altIdx = sepIdx === -1 ? rawBuf.indexOf('\n\n') : -1;
        const headerEnd = sepIdx !== -1 ? sepIdx : altIdx;
        const gap = sepIdx !== -1 ? sepLen : (altIdx !== -1 ? 2 : 0);
        if (headerEnd === -1) break;

        const headerStr = rawBuf.slice(0, headerEnd).toString('utf8');
        const lenMatch = headerStr.match(/Content-Length:\s*(\d+)/i);
        if (!lenMatch) break;
        const bodyLen = Number(lenMatch[1]);
        const bodyStart = headerEnd + gap;
        if (rawBuf.length < bodyStart + bodyLen) break;

        useContentLength = true;
        const bodyStr = rawBuf.slice(bodyStart, bodyStart + bodyLen).toString('utf8');
        rawBuf = rawBuf.slice(bodyStart + bodyLen);
        try {
          queue.push(JSON.parse(bodyStr));
        } catch {}
        continue;
      }

      const nlIdx = rawBuf.indexOf('\n');
      if (nlIdx === -1) break;
      const line = rawBuf.slice(0, nlIdx).toString('utf8').trim();
      rawBuf = rawBuf.slice(nlIdx + 1);
      if (!line) continue;
      try {
        queue.push(JSON.parse(line));
      } catch {}
    }
    if (queue.length > 0) {
      void drainQueue();
    }
  };

  process.stdin.on('data', (chunk) => {
    const nextChunk = Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk), 'utf8');
    rawBuf = Buffer.concat([rawBuf, nextChunk]);
    tryParseBuffer();
  });

  process.stdin.on('end', () => {
    const rest = rawBuf.toString('utf8').trim();
    if (rest && !/^Content-Length:/i.test(rest)) {
      try { queue.push(JSON.parse(rest)); } catch {}
    }
    void drainQueue().then(() => process.exit(0));
  });
}

const isEntrypoint = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isEntrypoint) {
  startStdioServer();
}
