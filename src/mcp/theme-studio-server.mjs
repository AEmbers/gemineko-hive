#!/usr/bin/env node
/**
 * @file Gemineko Theme Studio MCP Server v1.0（零外部依赖 Node ESM Stdio JSON-RPC）
 * 让 Antigravity Agent 可根据用户自然语言或参考图，对《基米窝》14 个 UI 视觉控件与
 * 17 大「控件商店（Widget Store）」交互槽位执行实时热预览定制、安全校验、
 * GHIVE1/GWIDGET1 口令导出与官方社区墙一键投稿。
 */

import { execFile } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { getDefaultRuntimeEndpointPath } from '../host-asar-patcher.mjs';
import {
  LIFECYCLE_TOOLS,
  MOBILE_BRIDGE_TOOLS,
  createLifecycleToolsHandler,
  sanitizeEndpointForMcpOutput,
  validateLifecycleToolArgs,
} from './lifecycle-tools.mjs';

export { sanitizeEndpointForMcpOutput, validateLifecycleToolArgs };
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
import {
  ALLOWED_WIDGET_SLOTS,
  DEFAULT_WIDGET_SLOTS,
  OFFICIAL_BUILTIN_WIDGET_IDS,
  WIDGET_SLOT_CATALOG,
  WIDGET_SLOT_MAP,
  createWidgetPackManager,
  decodeWidgetShareCode,
  encodeWidgetShareCode,
  normalizeTelemetryDeckPackId,
  sanitizeWidgetPack,
} from '../theme/widget-store.mjs';

const execFileAsync = promisify(execFile);
const ALLOWED_SCHEMES = new Set(['light', 'dark', 'auto']);

function resolveStudioVersion() {
  try {
    const pkgPath = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'package.json');
    const raw = JSON.parse(readFileSync(pkgPath, 'utf8'));
    const ver = String(raw?.version || '').trim();
    if (ver) return ver;
  } catch {}
  return BRAND_META.version || '1.0.0';
}

const STUDIO_VERSION = resolveStudioVersion();

const THEME_STUDIO_TOOLS = [
  {
    name: 'theme_studio_get_spec',
    description: '获取《基米窝》v1.0 主题与控件商店完整规范：14 个 CSS 视觉控件槽位、17 大控件商店交互槽位（含立绘皮肤 character-skin、背景壁纸 stage-wallpaper、主题配色氛围 theme-atmosphere、数据观测台 telemetry-deck、可用渲染器与默认包）、CSS 属性白名单、基底预设/视觉模式枚举、安全红线及 Sidecar 实时热预览连接状态。创作皮肤或调整控件前应先调用此工具。',
    inputSchema: {
      type: 'object',
      properties: {},
    },
  },
  {
    name: 'theme_studio_inspect_current',
    description: '读取当前生效的《基米窝》主题配置、当前皮肤包详细参数（含已定制控件、强调色、极光与 CSS）、17 大控件商店槽位当前激活映射与挂载摘要，以及本地已安装主题列表。',
    inputSchema: {
      type: 'object',
      properties: {},
    },
  },
  {
    name: 'theme_studio_patch_theme',
    description: '创建或增量更新全控件主题草稿并实时热预览到 Antigravity 主窗口。支持定制 14 个 UI 视觉控件样式（传 null 可清除某控件覆写）及同步调整 widgetSlots（17 大控件商店槽位），自动执行防呆校验、安全消毒并持久化。',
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
        widgetSlots: {
          type: 'object',
          additionalProperties: { type: ['string', 'null'] },
          description: '可选，同步切换控件商店 17 大交互槽位（如 { "model-selector": "official-ms-galaxy-map", "telemetry-deck": "official-td-holo-prism", "character-skin": "official-skin-crown", "composer-dock": "native" }；传 null 可重置为该槽位官方默认）',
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
  {
    name: 'theme_studio_list_widgets',
    description: '查询《基米窝》控件商店（Widget Store）17 大交互控件槽位（WIDGET_SLOT_CATALOG，含立绘皮肤 character-skin、背景壁纸 stage-wallpaper、配色氛围 theme-atmosphere 与数据观测台 telemetry-deck）、内置与已安装控件包列表及各槽位当前激活状态。',
    inputSchema: {
      type: 'object',
      properties: {
        slot: { type: 'string', description: '可选，按槽位 ID 过滤（如 model-selector / character-skin / stage-wallpaper / theme-atmosphere / telemetry-deck）' },
        installedOnly: { type: 'boolean', default: false, description: '可选，仅返回官方内置与本地已安装控件包' },
        refresh: { type: 'boolean', default: false, description: '可选，Sidecar 在线时是否强制刷新远端控件商店目录' },
      },
    },
  },
  {
    name: 'theme_studio_set_widget_slot',
    description: '将《基米窝》控件商店指定槽位（17 大槽位之一）切换为目标控件包 ID 或 "native"（还原原生/隐藏）。严格校验槽位与目标控件存在性，Sidecar 在线时即时热生效，离线时安全回退落盘配置。',
    inputSchema: {
      type: 'object',
      required: ['slot'],
      properties: {
        slot: {
          type: 'string',
          description: '目标控件槽位 ID（model-selector / reasoning-control / turn-navigator / thinking-card / home-emblem / chrome-controls / composer-dock / inline-cat / home-stage / corner-watermark / ask-stage / startup-stage / voice-pack / telemetry-deck / character-skin / stage-wallpaper / theme-atmosphere）',
        },
        widgetId: {
          type: 'string',
          description: '目标控件包 ID（传 "native" 可还原原生或隐藏；留空则恢复为该槽位官方默认控件）',
        },
      },
    },
  },
  {
    name: 'theme_studio_validate_widget_pack',
    description: '对指定的控件商店单控件包（JSON 对象、JSON 字符串或 GWIDGET1:... 口令）调用 sanitizeWidgetPack 执行结构化安全校验与风险报告。',
    inputSchema: {
      type: 'object',
      properties: {
        pack: { type: 'object', description: '待校验的单控件包 JSON 对象（可选）' },
        shareCode: { type: 'string', description: '待校验的 GWIDGET1:... 单控件分享口令或含口令文本（可选）' },
        input: { type: 'string', description: '单控件包 JSON 字符串或 GWIDGET1:... 口令文本（可选，自动识别格式）' },
      },
    },
  },
  {
    name: 'theme_studio_export_widget_share',
    description: '将本地已安装或官方内置的指定单控件导出为「GWIDGET1:...」分享口令与控件商店引导文案（引导至「🧩 控件商店」），并可选保存 .gemineko-widget.json 文件。',
    inputSchema: {
      type: 'object',
      properties: {
        widgetId: { type: 'string', description: '要导出的控件包 ID（如 official-ms-galaxy-map 或已安装的自定义控件 ID）' },
        slot: { type: 'string', description: '可选，未传 widgetId 时可指定槽位 ID 自动导出该槽位当前挂载的控件' },
        name: { type: 'string', description: '覆盖导出时的控件名称（可选）' },
        authorName: { type: 'string', description: '覆盖导出时的作者署名（可选）' },
        description: { type: 'string', description: '覆盖导出时的简介文案（可选）' },
        saveToFile: { type: 'boolean', default: false, description: '是否同时保存 .gemineko-widget.json 到本地文件' },
        outputDir: { type: 'string', description: 'saveToFile=true 时的保存目录（默认用户下载目录）' },
      },
    },
  },
  ...LIFECYCLE_TOOLS,
  ...MOBILE_BRIDGE_TOOLS,
];

function isPlainObject(val) {
  return Boolean(val) && typeof val === 'object' && !Array.isArray(val);
}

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
  if (isPlainObject(baseControls)) {
    for (const [k, v] of Object.entries(baseControls)) {
      if (isPlainObject(v)) {
        next[k] = { ...v };
      }
    }
  }
  if (!isPlainObject(patchControls)) {
    return next;
  }
  for (const [ctrlId, propPatch] of Object.entries(patchControls)) {
    if (propPatch === null) {
      delete next[ctrlId];
      continue;
    }
    if (!isPlainObject(propPatch)) continue;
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

function summarizeWidgetPack(pack, activeId = '') {
  if (!pack) return null;
  return {
    id: pack.id,
    slot: pack.slot,
    name: pack.name,
    version: pack.version || '1.0.0',
    renderer: pack.renderer,
    scheme: pack.scheme || 'auto',
    official: Boolean(pack.official || OFFICIAL_BUILTIN_WIDGET_IDS.has(pack.id)),
    builtin: Boolean(pack.builtin || OFFICIAL_BUILTIN_WIDGET_IDS.has(pack.id)),
    installed: Boolean(pack.installed || pack.builtin || OFFICIAL_BUILTIN_WIDGET_IDS.has(pack.id)),
    active: activeId ? pack.id === activeId : Boolean(pack.active),
    source: pack.source || (OFFICIAL_BUILTIN_WIDGET_IDS.has(pack.id) ? 'official' : 'local'),
    description: pack.description || '',
    tags: Array.isArray(pack.tags) ? pack.tags : [],
    swatches: Array.isArray(pack.swatches) ? pack.swatches : [],
  };
}

/**
 * 创建可测试、可直连 Sidecar 或离线落盘的 Theme Studio MCP 工具处理器。
 * @param {{
 *   endpointPath?: string,
 *   themeConfigPath?: string,
 *   themePacksDir?: string,
 *   widgetsDir?: string,
 *   widgetRegistryPath?: string,
 *   fetchImpl?: typeof fetch,
 *   execGhImpl?: (args: string[]) => Promise<{ stdout: string, stderr: string }>,
 * }} [options]
 */
export function createThemeStudioHandler(options = {}) {
  const endpointPath = options.endpointPath || process.env.GEMINEKO_RUNTIME_ENDPOINT || getDefaultRuntimeEndpointPath();
  const fetchFn = options.fetchImpl || globalThis.fetch;
  const execGhFn = options.execGhImpl || (async (args) => execFileAsync('gh', args, { timeout: 15000, windowsHide: true }));
  const lifecycleTools = createLifecycleToolsHandler({ ...options, endpointPath, fetchImpl: fetchFn });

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
    const widgetPackManager = createWidgetPackManager({
      widgetsDir: options.widgetsDir,
      registryPath: options.widgetRegistryPath,
      disableNetwork: true,
    });
    return { configStore, packManager, widgetPackManager };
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
    const { configStore, packManager, widgetPackManager } = getLocalFallbackStores();
    const cfg = configStore.get();
    const pack = cfg.activeThemePackId && cfg.activeThemePackId !== 'official-gemineko'
      ? packManager.getPackById(cfg.activeThemePackId)
      : null;
    const reg = await packManager.getCommunityRegistry().catch(() => ({ registry: [] }));
    const activeWidgetPacks = widgetPackManager.resolveActiveWidgetPacks(cfg.widgetSlots || {});
    return {
      live: false,
      endpoint: null,
      config: { ...cfg, activeThemePack: pack || null, activeWidgetPacks },
      registry: reg.registry || [],
    };
  }

  async function loadWidgetRegistryState({ refresh = false } = {}) {
    const liveWidgetReg = await callLiveSidecar(`/api/widgets/registry${refresh ? '?refresh=1' : ''}`);
    if (liveWidgetReg.ok && Array.isArray(liveWidgetReg.data?.registry)) {
      const liveSlots = { ...DEFAULT_WIDGET_SLOTS, ...(liveWidgetReg.data.widgetSlots || {}) };
      if (liveSlots['telemetry-deck']) {
        liveSlots['telemetry-deck'] = normalizeTelemetryDeckPackId(liveSlots['telemetry-deck']);
      }
      return {
        live: true,
        source: liveWidgetReg.data.source || 'sidecar',
        registry: liveWidgetReg.data.registry,
        widgetSlots: liveSlots,
      };
    }
    const { configStore, widgetPackManager } = getLocalFallbackStores();
    const cfg = configStore.get();
    const reg = await widgetPackManager.getWidgetRegistry({ forceRefresh: false });
    const cfgSlots = { ...DEFAULT_WIDGET_SLOTS, ...(cfg.widgetSlots || {}) };
    if (cfgSlots['telemetry-deck']) {
      cfgSlots['telemetry-deck'] = normalizeTelemetryDeckPackId(cfgSlots['telemetry-deck']);
    }
    return {
      live: false,
      source: reg.source || 'bundled',
      registry: Array.isArray(reg.registry) ? reg.registry : [],
      widgetSlots: cfgSlots,
    };
  }

  function validateAndResolveWidgetSlot(rawSlot, rawWidgetId, liveRegistry = []) {
    const slot = String(rawSlot ?? '').trim().toLowerCase();
    const slotMeta = WIDGET_SLOT_MAP.get(slot);
    if (!slotMeta) {
      return {
        ok: false,
        error: `未知控件槽位 "${rawSlot || '(空)'}"，可选槽位：${[...ALLOWED_WIDGET_SLOTS].join(' / ')}`,
        allowedSlots: [...ALLOWED_WIDGET_SLOTS],
      };
    }

    const { widgetPackManager } = getLocalFallbackStores();
    const availableForSlot = [];
    const seenIds = new Set();
    for (const item of liveRegistry) {
      if (item && item.slot === slot && item.id && !seenIds.has(item.id)) {
        seenIds.add(item.id);
        availableForSlot.push(item);
      }
    }
    for (const item of widgetPackManager.listInstalled()) {
      if (item && item.slot === slot && item.id && !seenIds.has(item.id)) {
        seenIds.add(item.id);
        availableForSlot.push(item);
      }
    }

    const rawIdStr = rawWidgetId === null || rawWidgetId === undefined ? '' : String(rawWidgetId).trim().toLowerCase();
    const normalizedId = slot === 'telemetry-deck' && rawIdStr
      ? normalizeTelemetryDeckPackId(rawIdStr)
      : rawIdStr;
    const widgetId = normalizedId || slotMeta.defaultPackId;
    if (widgetId === 'native') {
      return { ok: true, slot, slotMeta, widgetId: 'native', pack: null, availableForSlot };
    }

    const foundLocal = widgetPackManager.getPackById(widgetId);
    const foundRegistry = availableForSlot.find((item) => item.id === widgetId)
      || liveRegistry.find((item) => item && item.id === widgetId)
      || null;
    const found = foundLocal || foundRegistry;

    const validChoices = [...new Set([...availableForSlot.map((w) => w.id), slotMeta.defaultPackId, 'native'])];
    if (!found) {
      return {
        ok: false,
        error: `未找到控件包 "${widgetId}"（已拦截以防止写入无效幽灵 ID）。槽位 "${slot}" 可选控件：${validChoices.join(', ')}`,
        slot,
        availableWidgetIds: validChoices,
      };
    }
    if (found.slot !== slot) {
      return {
        ok: false,
        error: `控件包 "${widgetId}" 属于槽位 "${found.slot}"，不能挂载到 "${slot}"。槽位 "${slot}" 可选控件：${validChoices.join(', ')}`,
        slot,
        availableWidgetIds: validChoices,
      };
    }
    return {
      ok: true,
      slot,
      slotMeta,
      widgetId,
      pack: found,
      needsInstallFromRegistry: !foundLocal && Boolean(foundRegistry),
      availableForSlot,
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
      studioVersion: STUDIO_VERSION,
      mcpServerVersion: STUDIO_VERSION,
      sidecarOnline,
      liveOrigin: sidecarOnline ? ep?.origin : null,
      controlCount: THEME_CONTROL_CATALOG.length,
      controls: THEME_CONTROL_CATALOG,
      widgetSlotCount: WIDGET_SLOT_CATALOG.length,
      widgetSlots: WIDGET_SLOT_CATALOG,
      themeSharePrefix: 'GHIVE1:',
      widgetSharePrefix: 'GWIDGET1:',
      allowedCssProps: [...ALLOWED_CONTROL_CSS_PROPS],
      allowedPresets: [...ALLOWED_PRESETS],
      allowedThemeIntensities: [...ALLOWED_THEME_INTENSITIES],
      safetyRules: [
        '禁止覆盖或隐藏 [data-has-browser-hole="true"] 透明挖孔节点，编译器已自动为危险区域添加 :not([data-has-browser-hole="true"]) 保护。',
        '所有 CSS 属性名自动转为短横线并须属于 allowedCssProps 白名单；禁止 ;、{、}、javascript:、@import 与非 https:// 的 url()。',
        'customCss 限制 12KB 以内且经服务端与宿主双端消毒；优先使用 controls 字典修改 14 个标准视觉控件槽位。',
        '控件商店 17 大交互槽位（widgetSlots，含 character-skin / stage-wallpaper / theme-atmosphere / telemetry-deck）与全局主题解耦，切换前须校验槽位 ID 与目标控件 ID（或 native），防止写入幽灵 ID。',
      ],
    };
  }

  async function handleInspectCurrent() {
    const cur = await loadCurrentState();
    const pack = cur.config?.activeThemePack || null;
    const widgetSlots = { ...DEFAULT_WIDGET_SLOTS, ...(cur.config?.widgetSlots || {}) };
    if (widgetSlots['telemetry-deck']) {
      widgetSlots['telemetry-deck'] = normalizeTelemetryDeckPackId(widgetSlots['telemetry-deck']);
    }
    const { widgetPackManager } = getLocalFallbackStores();
    const fallbackResolved = widgetPackManager.resolveActiveWidgetPacks(widgetSlots);
    const activeWidgetPacks = isPlainObject(cur.config?.activeWidgetPacks)
      ? cur.config.activeWidgetPacks
      : fallbackResolved;

    const mountedWidgetSlots = WIDGET_SLOT_CATALOG.map((slotMeta) => {
      const activeId = widgetSlots[slotMeta.id] || slotMeta.defaultPackId;
      const mountedPack = activeWidgetPacks?.[slotMeta.id] || fallbackResolved?.[slotMeta.id] || null;
      const isNative = activeId === 'native' || mountedPack?.renderer === 'native';
      return {
        slot: slotMeta.id,
        label: slotMeta.label,
        icon: slotMeta.icon,
        defaultPackId: slotMeta.defaultPackId,
        activeWidgetId: activeId,
        isNative,
        widget: isNative
          ? { id: 'native', slot: slotMeta.id, name: '原生 / 隐藏', renderer: 'native', official: true }
          : summarizeWidgetPack(mountedPack, activeId),
      };
    });

    return {
      ok: true,
      liveHotReload: cur.live,
      activeThemePackId: cur.config?.activeThemePackId || 'official-gemineko',
      preset: cur.config?.preset || 'auto',
      themeIntensity: cur.config?.themeIntensity || 'optical-neko',
      accentMode: cur.config?.accentMode || 'follow-role',
      widgetSlots,
      mountedWidgetSlots,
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
    if (args.scheme !== undefined && args.scheme !== null && args.scheme !== '') {
      if (typeof args.scheme !== 'string' || !ALLOWED_SCHEMES.has(args.scheme)) {
        return {
          ok: false,
          error: `无效的 scheme: "${args.scheme}"，可选值：${[...ALLOWED_SCHEMES].join(' / ')}`,
          allowedSchemes: [...ALLOWED_SCHEMES],
        };
      }
    }
    if (args.basePreset !== undefined && args.basePreset !== null && args.basePreset !== '') {
      if (typeof args.basePreset !== 'string' || !ALLOWED_PRESETS.has(args.basePreset)) {
        return {
          ok: false,
          error: `无效的 basePreset: "${args.basePreset}"，可选值：${[...ALLOWED_PRESETS].join(' / ')}`,
          allowedPresets: [...ALLOWED_PRESETS],
        };
      }
    }
    if (args.themeIntensity !== undefined && args.themeIntensity !== null && args.themeIntensity !== '') {
      if (typeof args.themeIntensity !== 'string' || !ALLOWED_THEME_INTENSITIES.has(args.themeIntensity)) {
        return {
          ok: false,
          error: `无效的 themeIntensity: "${args.themeIntensity}"，可选值：${[...ALLOWED_THEME_INTENSITIES].join(' / ')}`,
          allowedThemeIntensities: [...ALLOWED_THEME_INTENSITIES],
        };
      }
    }
    if (args.controls !== undefined && args.controls !== null && !isPlainObject(args.controls)) {
      return { ok: false, error: 'controls 必须是按控件 ID 索引的样式对象（例如 { "composer.card": { "border-radius": "20px" } }）' };
    }
    if (args.tokens !== undefined && args.tokens !== null && !isPlainObject(args.tokens)) {
      return { ok: false, error: 'tokens 必须是 CSS 变量名到字符串值的对象字典' };
    }
    if (args.accent !== undefined && args.accent !== null && !isPlainObject(args.accent)) {
      return { ok: false, error: 'accent 必须是对象（{ primary, accent2, accent3, glow, gradient }）' };
    }
    if (args.aurora !== undefined && args.aurora !== null && !Array.isArray(args.aurora)) {
      return { ok: false, error: 'aurora 必须是最多 3 个颜色字符串的数组' };
    }
    if (args.tags !== undefined && args.tags !== null && !Array.isArray(args.tags)) {
      return { ok: false, error: 'tags 必须是字符串数组' };
    }
    if (args.wallpaper !== undefined && args.wallpaper !== null && !isPlainObject(args.wallpaper)) {
      return { ok: false, error: 'wallpaper 必须是壁纸配置对象' };
    }
    if (args.widgetSlots !== undefined && args.widgetSlots !== null && !isPlainObject(args.widgetSlots)) {
      return {
        ok: false,
        error: `widgetSlots 必须是槽位映射对象，可选槽位：${[...ALLOWED_WIDGET_SLOTS].join(' / ')}`,
        allowedSlots: [...ALLOWED_WIDGET_SLOTS],
      };
    }

    const cur = await loadCurrentState();
    let validatedWidgetSlots = null;
    if (isPlainObject(args.widgetSlots) && Object.keys(args.widgetSlots).length > 0) {
      const widgetState = await loadWidgetRegistryState();
      const mergedSlots = { ...DEFAULT_WIDGET_SLOTS, ...(cur.config?.widgetSlots || {}) };
      for (const [rawSlot, rawVal] of Object.entries(args.widgetSlots)) {
        if (rawVal !== null && rawVal !== undefined && typeof rawVal !== 'string') {
          return {
            ok: false,
            error: `widgetSlots["${rawSlot}"] 的值必须是控件包 ID 字符串或 null（用于重置为官方默认）`,
          };
        }
        const check = validateAndResolveWidgetSlot(rawSlot, rawVal, widgetState.registry);
        if (!check.ok) return check;
        mergedSlots[check.slot] = check.widgetId;
      }
      validatedWidgetSlots = mergedSlots;
    }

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
      license: 'MITNC-1.0',
      description: String(args.description !== undefined ? args.description : (base.description || '由 Gemineko Theme Studio MCP 全控件精调生成')).trim(),
      tags: Array.isArray(args.tags) ? args.tags : (Array.isArray(base.tags) && base.tags.length ? base.tags : ['MCP精调', '全控件']),
      swatches: Array.isArray(args.swatches) ? args.swatches : (Array.isArray(base.swatches) ? base.swatches : presetObj?.swatches),
      basePreset: ALLOWED_PRESETS.has(args.basePreset) ? args.basePreset : (base.basePreset || (ALLOWED_PRESETS.has(cur.config?.preset) ? cur.config.preset : 'auto')),
      themeIntensity: ALLOWED_THEME_INTENSITIES.has(args.themeIntensity)
        ? args.themeIntensity
        : (base.themeIntensity || cur.config?.themeIntensity || 'optical-neko'),
      tokens: isPlainObject(args.tokens)
        ? { ...(base.tokens || {}), ...args.tokens }
        : (base.tokens || {}),
      aurora: Array.isArray(args.aurora)
        ? args.aurora
        : (Array.isArray(base.aurora) && base.aurora.length ? base.aurora : [activeRole.aurora1, activeRole.aurora2, activeRole.aurora3]),
      accent: isPlainObject(args.accent)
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
    let finalWidgetSlots = validatedWidgetSlots || { ...DEFAULT_WIDGET_SLOTS, ...(cur.config?.widgetSlots || {}) };

    if (liveInstall.ok) {
      liveHotReload = true;
      if (Array.isArray(liveInstall.data?.warnings)) {
        finalWarnings = [...new Set([...finalWarnings, ...liveInstall.data.warnings])];
      }
      const configPatch = {};
      if (isPlainObject(args.wallpaper)) configPatch.wallpaper = args.wallpaper;
      if (validatedWidgetSlots) configPatch.widgetSlots = validatedWidgetSlots;
      if (Object.keys(configPatch).length > 0) {
        const cfgRes = await callLiveSidecar('/api/theme/config', {
          method: 'POST',
          body: configPatch,
        });
        if (!cfgRes.ok) {
          return { ok: false, error: cfgRes.error || '同步更新壁纸或控件商店槽位失败' };
        }
        if (cfgRes.data?.config?.widgetSlots) {
          finalWidgetSlots = { ...DEFAULT_WIDGET_SLOTS, ...cfgRes.data.config.widgetSlots };
        }
      }
    } else if (!liveInstall.offline) {
      return { ok: false, error: liveInstall.error || 'Sidecar 安装主题失败' };
    } else {
      const { configStore, packManager } = getLocalFallbackStores();
      const saved = packManager.installPack(sanitized.pack);
      if (!saved.ok) return saved;
      if (activate || validatedWidgetSlots || isPlainObject(args.wallpaper)) {
        const patch = {};
        if (activate) {
          patch.enabled = true;
          patch.activeThemePackId = saved.pack.id;
          patch.preset = saved.pack.basePreset;
          patch.themeIntensity = saved.pack.themeIntensity;
        }
        if (isPlainObject(args.wallpaper)) {
          patch.wallpaper = args.wallpaper;
        }
        if (validatedWidgetSlots) {
          patch.widgetSlots = validatedWidgetSlots;
        }
        const updatedCfg = configStore.update(patch);
        if (updatedCfg?.widgetSlots) {
          finalWidgetSlots = { ...DEFAULT_WIDGET_SLOTS, ...updatedCfg.widgetSlots };
        }
      }
    }

    return {
      ok: true,
      liveHotReload,
      activated: activate,
      pack: sanitized.pack,
      customizedControlIds: Object.keys(sanitized.pack.controls || {}),
      compiledControlsCss,
      widgetSlots: finalWidgetSlots,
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
    } else if (args.pack !== undefined && args.pack !== null) {
      if (!isPlainObject(args.pack)) {
        return { ok: false, error: 'pack 参数必须是合法的主题包 JSON 对象' };
      }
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
      recommendations.push('当前尚未定制任何独立控件槽位，可用 theme_studio_patch_theme 精细调节 composer.card、message.userBubble 等 14 个视觉控件。');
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
      const lookupId = String(args.packId).trim().toLowerCase();
      const found = (cur.registry || []).find((item) => item.id === lookupId)
        || packManager.getPackById(lookupId);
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
      engineVersion: STUDIO_VERSION,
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
      try {
        const outDir = args.outputDir
          ? path.resolve(String(args.outputDir))
          : path.join(os.homedir(), 'Downloads');
        mkdirSync(outDir, { recursive: true });
        savedFilePath = path.join(outDir, filename);
        writeFileSync(savedFilePath, JSON.stringify(resolved.pack, null, 2), 'utf8');
      } catch (err) {
        return { ok: false, error: `导出主题文件失败: ${err?.message || err}` };
      }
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
    if (args.mode !== undefined && args.mode !== 'prepare' && args.mode !== 'gh_issue') {
      return { ok: false, error: `无效的 mode: "${args.mode}"，可选值：prepare / gh_issue` };
    }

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
      `- **独立定制控件 (${controlList.length}/${THEME_CONTROL_CATALOG.length})**：${controlList.length ? controlList.map((id) => `\`${id}\``).join('、') : '仅全局调色与预设'}`,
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
    if (args.packId !== undefined && typeof args.packId !== 'string') {
      return { ok: false, error: 'packId 必须是主题 ID 字符串（默认 official-gemineko）' };
    }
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
    const patch = { enabled: true, activeThemePackId: 'official-gemineko' };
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

  async function handleListWidgets(args = {}) {
    let filterSlot = '';
    if (args.slot !== undefined && args.slot !== null && String(args.slot).trim() !== '') {
      if (typeof args.slot !== 'string') {
        return { ok: false, error: 'slot 必须是字符串槽位 ID' };
      }
      filterSlot = args.slot.trim().toLowerCase();
      if (!ALLOWED_WIDGET_SLOTS.has(filterSlot)) {
        return {
          ok: false,
          error: `未知控件槽位 "${args.slot}"，可选槽位：${[...ALLOWED_WIDGET_SLOTS].join(' / ')}`,
          allowedSlots: [...ALLOWED_WIDGET_SLOTS],
        };
      }
    }

    const installedOnly = args.installedOnly === true;
    const state = await loadWidgetRegistryState({ refresh: args.refresh === true });
    const targetSlots = filterSlot ? [WIDGET_SLOT_MAP.get(filterSlot)] : WIDGET_SLOT_CATALOG;

    const filteredWidgets = state.registry
      .filter((item) => {
        if (filterSlot && item.slot !== filterSlot) return false;
        if (installedOnly && !item.installed && !item.builtin && !OFFICIAL_BUILTIN_WIDGET_IDS.has(item.id)) return false;
        return true;
      })
      .map((item) => summarizeWidgetPack(item, state.widgetSlots[item.slot]));

    const slots = targetSlots.map((slotMeta) => {
      const activeWidgetId = state.widgetSlots[slotMeta.id] || slotMeta.defaultPackId;
      const slotWidgets = filteredWidgets.filter((w) => w.slot === slotMeta.id);
      const activeWidget = slotWidgets.find((w) => w.id === activeWidgetId) || null;
      return {
        id: slotMeta.id,
        label: slotMeta.label,
        icon: slotMeta.icon,
        desc: slotMeta.desc,
        defaultPackId: slotMeta.defaultPackId,
        allowedRenderers: slotMeta.allowedRenderers,
        activeWidgetId,
        isNative: activeWidgetId === 'native',
        activeWidgetName: activeWidgetId === 'native' ? '原生 / 隐藏' : (activeWidget?.name || activeWidgetId),
        availableWidgetIds: [...slotWidgets.map((w) => w.id), 'native'],
      };
    });

    return {
      ok: true,
      storeName: '基米窝控件商店 (Widget Store)',
      liveHotReload: state.live,
      source: state.source,
      totalSlots: WIDGET_SLOT_CATALOG.length,
      slotCount: slots.length,
      widgetCount: filteredWidgets.length,
      activeWidgetSlots: filterSlot ? { [filterSlot]: state.widgetSlots[filterSlot] } : state.widgetSlots,
      slots,
      widgets: filteredWidgets,
    };
  }

  async function handleSetWidgetSlot(args = {}) {
    const rawSlot = args.slot !== undefined ? args.slot : args.slotId;
    const rawWidgetId = args.widgetId !== undefined ? args.widgetId : args.packId;
    if (rawSlot === undefined || rawSlot === null || String(rawSlot).trim() === '') {
      return {
        ok: false,
        error: `必须提供控件槽位 slot，可选槽位：${[...ALLOWED_WIDGET_SLOTS].join(' / ')}`,
        allowedSlots: [...ALLOWED_WIDGET_SLOTS],
      };
    }
    if (typeof rawSlot !== 'string') {
      return { ok: false, error: 'slot 必须是字符串槽位 ID' };
    }
    if (rawWidgetId !== undefined && rawWidgetId !== null && typeof rawWidgetId !== 'string') {
      return { ok: false, error: 'widgetId 必须是字符串控件 ID 或 "native"' };
    }

    const widgetState = await loadWidgetRegistryState();
    const check = validateAndResolveWidgetSlot(rawSlot, rawWidgetId, widgetState.registry);
    if (!check.ok) return check;

    const { slot, slotMeta, widgetId, pack, needsInstallFromRegistry } = check;
    const liveEndpointReady = Boolean(readLiveEndpoint());

    if (liveEndpointReady) {
      if (needsInstallFromRegistry && pack) {
        const preInstall = await callLiveSidecar('/api/widgets/install', {
          method: 'POST',
          body: { packId: widgetId, activate: true },
        });
        if (preInstall.ok) {
          const nextSlots = { ...DEFAULT_WIDGET_SLOTS, ...(preInstall.data?.config?.widgetSlots || {}) };
          return {
            ok: true,
            liveHotReload: true,
            slot,
            slotLabel: slotMeta.label,
            widgetId,
            widgetName: pack.name || widgetId,
            widgetSlots: nextSlots,
          };
        }
        if (!preInstall.offline) {
          return { ok: false, error: preInstall.error || `控件商店安装并激活 ${widgetId} 失败` };
        }
      }

      const liveAct = await callLiveSidecar('/api/widgets/activate', {
        method: 'POST',
        body: { slot, packId: widgetId },
      });
      if (liveAct.ok) {
        const nextSlots = { ...DEFAULT_WIDGET_SLOTS, ...(liveAct.data?.config?.widgetSlots || {}) };
        return {
          ok: true,
          liveHotReload: true,
          slot,
          slotLabel: slotMeta.label,
          widgetId,
          widgetName: widgetId === 'native' ? '原生 / 隐藏' : (pack?.name || widgetId),
          widgetSlots: nextSlots,
        };
      }
      if (!liveAct.offline) {
        return { ok: false, error: liveAct.error || `Sidecar 切换控件槽位 ${slot} 失败` };
      }
    }

    const { configStore, widgetPackManager } = getLocalFallbackStores();
    if (needsInstallFromRegistry && pack) {
      const saved = widgetPackManager.installPack(pack);
      if (!saved.ok) return saved;
    }
    const curCfg = configStore.get();
    const nextSlots = {
      ...DEFAULT_WIDGET_SLOTS,
      ...(curCfg.widgetSlots || {}),
      [slot]: widgetId,
    };
    const nextCfg = configStore.update({ widgetSlots: nextSlots });
    return {
      ok: true,
      liveHotReload: false,
      fallbackPersisted: true,
      message: 'Sidecar 当前离线，已安全回退落盘至 theme-config.json 的 widgetSlots，将在宿主或 Sidecar 下次加载时自动生效。',
      slot,
      slotLabel: slotMeta.label,
      widgetId,
      widgetName: widgetId === 'native' ? '原生 / 隐藏' : (pack?.name || widgetId),
      widgetSlots: { ...DEFAULT_WIDGET_SLOTS, ...(nextCfg.widgetSlots || {}) },
    };
  }

  async function handleValidateWidgetPack(args = {}) {
    let result = null;
    let sourceFormat = 'pack';

    if (typeof args.shareCode === 'string' && args.shareCode.trim()) {
      sourceFormat = 'GWIDGET1';
      result = decodeWidgetShareCode(args.shareCode);
    } else if (typeof args.input === 'string' && args.input.trim()) {
      const trimmed = args.input.trim();
      if (/GWIDGET1:/i.test(trimmed)) {
        sourceFormat = 'GWIDGET1';
        result = decodeWidgetShareCode(trimmed);
      } else {
        sourceFormat = 'json-string';
        let parsed;
        try {
          parsed = JSON.parse(trimmed);
        } catch (err) {
          return { ok: false, valid: false, error: `input JSON 解析失败: ${err?.message || err}` };
        }
        result = sanitizeWidgetPack(parsed, { allowOfficial: false });
      }
    } else if (args.pack !== undefined && args.pack !== null) {
      let rawPack = args.pack;
      if (typeof rawPack === 'string') {
        sourceFormat = 'json-string';
        try {
          rawPack = JSON.parse(rawPack);
        } catch (err) {
          return { ok: false, valid: false, error: `pack JSON 解析失败: ${err?.message || err}` };
        }
      }
      if (!isPlainObject(rawPack)) {
        return { ok: false, valid: false, error: 'pack 必须是单控件包 JSON 对象' };
      }
      result = sanitizeWidgetPack(rawPack, { allowOfficial: false });
    } else {
      return {
        ok: false,
        valid: false,
        error: '请提供待校验的单控件包 JSON 对象（pack）、JSON 字符串（input）或 GWIDGET1:... 分享口令（shareCode）。',
      };
    }

    if (!result?.ok) {
      return {
        ok: false,
        valid: false,
        sourceFormat,
        error: result?.error || '单控件包校验失败',
      };
    }

    const pack = result.pack;
    const warnings = result.warnings || [];
    const slotMeta = WIDGET_SLOT_MAP.get(pack.slot);
    const cssBytes = Buffer.byteLength(`${pack.customCss || ''}${pack.darkCss || ''}${pack.lightCss || ''}`, 'utf8');

    return {
      ok: true,
      valid: true,
      sourceFormat,
      id: pack.id,
      name: pack.name,
      slot: pack.slot,
      slotLabel: slotMeta?.label || pack.slot,
      renderer: pack.renderer,
      scheme: pack.scheme,
      allowedRenderersForSlot: slotMeta?.allowedRenderers || [],
      tokenCount: Object.keys(pack.tokens || {}).length,
      optionKeys: Object.keys(pack.options || {}),
      hasCustomCss: Boolean(pack.customCss),
      hasDarkCss: Boolean(pack.darkCss),
      hasLightCss: Boolean(pack.lightCss),
      warnings,
      securityReport: {
        sanitized: true,
        warningCount: warnings.length,
        cssBytes,
        notes: warnings.length > 0
          ? warnings
          : ['未发现危险 CSS 规则、非 HTTPS 资源或越权属性，可安全导入「🧩 控件商店」。'],
      },
      pack,
    };
  }

  async function handleExportWidgetShare(args = {}) {
    let targetWidgetId = typeof args.widgetId === 'string'
      ? args.widgetId.trim().toLowerCase()
      : (typeof args.packId === 'string' ? args.packId.trim().toLowerCase() : '');

    const { widgetPackManager } = getLocalFallbackStores();
    const widgetState = await loadWidgetRegistryState();

    if (
      targetWidgetId
      && !widgetPackManager.listInstalled().some((p) => p.id === targetWidgetId)
      && !widgetState.registry.some((item) => item && item.id === targetWidgetId)
    ) {
      const normalizedTd = normalizeTelemetryDeckPackId(targetWidgetId);
      if (normalizedTd !== targetWidgetId) targetWidgetId = normalizedTd;
    }

    if (!targetWidgetId && args.slot !== undefined && args.slot !== null && String(args.slot).trim() !== '') {
      if (typeof args.slot !== 'string') {
        return { ok: false, error: 'slot 必须是字符串槽位 ID' };
      }
      const slot = args.slot.trim().toLowerCase();
      const slotMeta = WIDGET_SLOT_MAP.get(slot);
      if (!slotMeta) {
        return {
          ok: false,
          error: `未知控件槽位 "${args.slot}"，可选槽位：${[...ALLOWED_WIDGET_SLOTS].join(' / ')}`,
          allowedSlots: [...ALLOWED_WIDGET_SLOTS],
        };
      }
      const rawSlotTarget = widgetState.widgetSlots[slot] || slotMeta.defaultPackId;
      targetWidgetId = slot === 'telemetry-deck' ? normalizeTelemetryDeckPackId(rawSlotTarget) : rawSlotTarget;
    }

    if (!targetWidgetId) {
      return {
        ok: false,
        error: '请提供要导出的 widgetId，或提供 slot 自动导出该槽位当前挂载的控件（可先调用 theme_studio_list_widgets 查询）。',
      };
    }
    if (targetWidgetId === 'native') {
      return {
        ok: false,
        error: '当前槽位为原生状态（native），没有可导出为 GWIDGET1: 口令的控件包。',
      };
    }

    const found = widgetPackManager.getPackById(targetWidgetId)
      || widgetState.registry.find((item) => item && item.id === targetWidgetId)
      || null;
    if (!found) {
      return {
        ok: false,
        error: `未找到控件包 "${targetWidgetId}"，请先调用 theme_studio_list_widgets 确认可用的控件 ID。`,
      };
    }

    const candidate = { ...found };
    if (args.name) candidate.name = String(args.name).trim().slice(0, 64);
    if (args.authorName) candidate.author = { ...(candidate.author || {}), name: String(args.authorName).trim().slice(0, 48) };
    if (args.description !== undefined) candidate.description = String(args.description).trim().slice(0, 240);

    const encoded = encodeWidgetShareCode(candidate);
    if (!encoded.ok) return encoded;

    const slotLabel = WIDGET_SLOT_MAP.get(encoded.pack.slot)?.label || encoded.pack.slot;
    const shareText = `🧩 分享一个基米窝「${slotLabel}」控件「${encoded.pack.name}」（跨主题通用）！复制整段到「基米窝 → 🧩 控件商店 → 导入控件」即可 1 秒装上：\n${encoded.shareCode}`;

    const filename = `${encoded.pack.id}.gemineko-widget.json`;
    let savedFilePath = '';
    if (args.saveToFile) {
      try {
        const outDir = args.outputDir
          ? path.resolve(String(args.outputDir))
          : path.join(os.homedir(), 'Downloads');
        mkdirSync(outDir, { recursive: true });
        savedFilePath = path.join(outDir, filename);
        writeFileSync(savedFilePath, JSON.stringify(encoded.pack, null, 2), 'utf8');
      } catch (err) {
        return { ok: false, error: `导出控件文件失败: ${err?.message || err}` };
      }
    }

    return {
      ok: true,
      sourceWidgetId: targetWidgetId,
      slot: encoded.pack.slot,
      slotLabel,
      filename,
      savedFilePath: savedFilePath || undefined,
      shareCode: encoded.shareCode,
      shareText,
      pack: encoded.pack,
    };
  }

  async function callTool(name, args = {}) {
    if (args !== null && args !== undefined && !isPlainObject(args)) {
      return { ok: false, error: '工具参数 arguments 必须是 JSON 对象' };
    }
    const safeArgs = args || {};
    try {
      if (name === 'theme_studio_get_spec') return await handleGetSpec();
      if (name === 'theme_studio_inspect_current') return await handleInspectCurrent();
      if (name === 'theme_studio_patch_theme') return await handlePatchTheme(safeArgs);
      if (name === 'theme_studio_validate_pack') return await handleValidatePack(safeArgs);
      if (name === 'theme_studio_export_share') return await handleExportShare(safeArgs);
      if (name === 'theme_studio_submit_to_wall') return await handleSubmitToWall(safeArgs);
      if (name === 'theme_studio_reset_or_switch') return await handleResetOrSwitch(safeArgs);
      if (name === 'theme_studio_list_widgets') return await handleListWidgets(safeArgs);
      if (name === 'theme_studio_set_widget_slot') return await handleSetWidgetSlot(safeArgs);
      if (name === 'theme_studio_validate_widget_pack') return await handleValidateWidgetPack(safeArgs);
      if (name === 'theme_studio_export_widget_share') return await handleExportWidgetShare(safeArgs);
      if (name === 'sidecar_ensure_running') return await lifecycleTools.handleSidecarEnsureRunning(safeArgs);
      if (name === 'antigravity_restart') return await lifecycleTools.handleAntigravityRestart(safeArgs);
      if (name === 'mobile_rpc') return await lifecycleTools.handleMobileRpc(safeArgs);
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) };
    }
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
              version: STUDIO_VERSION,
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
