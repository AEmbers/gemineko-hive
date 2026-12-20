/**
 * @file Gemineko Hive 开放控件商店（Widget Store）与单控件安全消毒引擎（零外部依赖）。
 * 核心设计：将「全局主题包（氛围/配色）」与「单控件（单个交互槽位的独立形态与样式替换）」彻底解耦，
 * 支持全量 17 大槽位（含立绘皮肤、背景壁纸、专属配色氛围）独立装卸、跨主题自由混搭、深/浅色双态自适配、
 * GitHub Raw 远程拉取与 GWIDGET1: 分享口令。
 */

import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateRawSync, inflateRawSync } from 'node:zlib';
import { BRAND_META } from '../meta/brand.mjs';
import { buildGithubMirrorCandidates, proxyFetch, redactProxyError } from '../sidecar/proxy-fetch.mjs';
import { isSafeTokenOrCssValue, normalizeRemoteThemeUrl, sanitizeCustomCss } from './theme-store.mjs';

const STORE_DIR = dirname(fileURLToPath(import.meta.url));
const DEFAULT_BUNDLED_WIDGET_REGISTRY_PATH = resolve(STORE_DIR, '..', '..', 'widgets', 'registry.json');
const WIDGET_ID_RE = /^[a-z0-9][a-z0-9-]{1,55}$/;
const TOKEN_KEY_RE = /^--[a-zA-Z0-9-]{1,48}$/;
const SAFE_COLOR_RE = /^(?:#[0-9a-fA-F]{3,8}|rgba?\(\s*[\d.\s,%\/]+\)|hsla?\(\s*[\d.\s,%deg\/]+\))$/;
const ALLOWED_SCHEMES = new Set(['light', 'dark', 'auto']);
const MAX_REMOTE_JSON_BYTES = 192 * 1024;
const REGISTRY_CACHE_TTL_MS = 6 * 3600 * 1000;
const WIDGET_SHARE_PREFIX = 'GWIDGET1:';
const WIDGET_SHARE_RE = /GWIDGET1:([A-Za-z0-9_-]{16,16000})/;
const MAX_SHARE_INFLATE_BYTES = 48 * 1024;

/** @type {ReadonlyArray<{ id: string, label: string, icon: string, desc: string, defaultPackId: string, allowedRenderers: readonly string[] }>} */
export const WIDGET_SLOT_CATALOG = Object.freeze([
  {
    id: 'model-selector',
    label: '模型选择器',
    icon: '🤖',
    desc: '底栏模型按钮点击弹出的交互式模型选择面板（支持北斗共鸣与一步切档）',
    defaultPackId: 'official-ms-constellation-tree',
    allowedRenderers: Object.freeze(['constellation-tree', 'celestial-arc', 'floating-silk', 'orbital-halo', 'aurora-stream', 'character-roster', 'element-matrix', 'galaxy-map', 'prism-fan', 'custom-css', 'native']),
  },
  {
    id: 'reasoning-control',
    label: '推理档位仪',
    icon: '✧',
    desc: '输入框左侧悬浮与底栏联动触发的思考深度 / 推理星等控件',
    defaultPackId: 'official-rc-constellation',
    allowedRenderers: Object.freeze(['constellation', 'astrolabe-arc', 'gravity-core', 'crystal-array', 'custom-css', 'native']),
  },
  {
    id: 'turn-navigator',
    label: '轮次导航栏',
    icon: '🧭',
    desc: '对话流左侧快速跳转轮次的悬浮轨迹与预览卡外观',
    defaultPackId: 'official-nav-prism-capsule',
    allowedRenderers: Object.freeze(['prism-capsule', 'subtle-tint', 'minimal-line', 'custom-css', 'native']),
  },
  {
    id: 'thinking-card',
    label: '思考折叠卡',
    icon: '💭',
    desc: '对话流内模型思考 / 推理过程的折叠触发条与展开面板质感',
    defaultPackId: 'official-tc-astral-ribbon',
    allowedRenderers: Object.freeze(['astral-ribbon', 'crystal-vault', 'terminal-log', 'custom-css', 'native']),
  },
  {
    id: 'home-emblem',
    label: '首页星钻图腾',
    icon: '💎',
    desc: '主窗口首页迎宾星钻图腾、轨环光晕与极简星徽形态',
    defaultPackId: 'official-he-cat-crystal',
    allowedRenderers: Object.freeze(['cat-crystal', 'orbital-halo', 'minimal-crest', 'custom-css', 'native']),
  },
  {
    id: 'chrome-controls',
    label: '外框微控件',
    icon: '🎛️',
    desc: '顶栏菜单芯片、侧栏工具键帽、功能入口条、项目分栏头与右上角操作微键（默认保持原生，不主动纳入主题）',
    defaultPackId: 'native',
    allowedRenderers: Object.freeze(['micro-crystal', 'custom-css', 'native']),
  },
  {
    id: 'composer-dock',
    label: '输入栏小猫',
    icon: '🐱',
    desc: '停靠在输入框上方的主窗口实时状态哈基米立绘与交互徽章（支持经典萌态 / 星穹飒影全身态 / 纯迷你小猫 / 还原原生隐藏）',
    defaultPackId: 'official-dock-classic',
    allowedRenderers: Object.freeze(['classic-dock', 'mini-cat', 'custom-css', 'native']),
  },
  {
    id: 'inline-cat',
    label: '行内活跃小猫',
    icon: '🐾',
    desc: 'AI 思考或执行工具时伴随当前活跃状态行浮现的行内哈基米动态小猫',
    defaultPackId: 'official-ic-sprite-badge',
    allowedRenderers: Object.freeze(['sprite-badge', 'minimal-avatar', 'custom-css', 'native']),
  },
  {
    id: 'home-stage',
    label: '首页迎宾舞台',
    icon: '🎭',
    desc: '空白首页输入框上方的 5 位哈基米集结迎宾立绘舞台（停用时仍保留极简快切与商店入口条）',
    defaultPackId: 'official-hs-five-cats',
    allowedRenderers: Object.freeze(['five-cats', 'compact-roster', 'custom-css', 'native']),
  },
  {
    id: 'corner-watermark',
    label: '角落立绘水印',
    icon: '🌸',
    desc: '对话区与首页右下角半透明柔焦角色立绘与矢量纹章（支持完整立绘 / 纯纹章 / 隐藏）',
    defaultPackId: 'official-wm-crest-sprite',
    allowedRenderers: Object.freeze(['crest-sprite', 'heroic-live', 'crest-only', 'custom-css', 'native']),
  },
  {
    id: 'ask-stage',
    label: '提问沉思舞台',
    icon: '❓',
    desc: '多选提问面板左侧抱臂沉思的哈基米动态立绘与 A?/B?/C? 轮盘思考气泡',
    defaultPackId: 'official-as-ponder-stage',
    allowedRenderers: Object.freeze(['ponder-stage', 'compact-bubble', 'custom-css', 'native']),
  },
  {
    id: 'startup-stage',
    label: '开屏启动立绘',
    icon: '🌌',
    desc: '冷启动时的星穹双子星座觉醒与无损立绘显影开屏动画（支持剧场版 / 极速星辉 / 关闭）',
    defaultPackId: 'official-ss-starlight-sketch',
    allowedRenderers: Object.freeze(['starlight-sketch', 'quick-flash', 'custom-css', 'native']),
  },
  {
    id: 'voice-pack',
    label: '哈基米语音包',
    icon: '🎙️',
    desc: '5 角色情境语音、关键词接话、成就/节日播报与彩蛋声音总控（支持完整版 / 仅互动轻声 / 仅双语字幕 / 社区自定义音频源 / 原生静默）',
    defaultPackId: 'official-vp-full-cast',
    allowedRenderers: Object.freeze(['full-cast', 'interactive-only', 'subtitle-only', 'custom-audio', 'custom-css', 'native']),
  },
  {
    id: 'telemetry-deck',
    label: '数据观测台',
    icon: '📊',
    desc: '底栏微缩全息发射晶座与无框光学观测台（光锥悬浮投影仪 / 佩珀尔全息棱锥 / 激光干涉星云场 / 档案馆 / 原生）',
    defaultPackId: 'official-td-holo-cone',
    allowedRenderers: Object.freeze(['holo-cone', 'holo-prism', 'holo-nebula', 'archive-console', 'custom-css', 'native']),
  },
  {
    id: 'character-skin',
    label: '立绘皮肤',
    icon: '👗',
    desc: '全窗口 5 角色×7 动作立绘换装皮肤包（经典日常 / 星冕礼服 / 居家睡衣派对 / 星钻形态 / 自定义本地目录与贴图替换）',
    defaultPackId: 'official-skin-default',
    allowedRenderers: Object.freeze(['default', 'crown', 'pajama', 'ultimate', 'custom-skin', 'custom-css', 'native']),
  },
  {
    id: 'stage-wallpaper',
    label: '背景壁纸',
    icon: '🖼️',
    desc: '主窗口全局背景壁纸控件（星夜猫窝 / 五星星环 / 子夜小夜灯 / 粉金流心星海 / 星轨猫窝 / 极光雾幕 / 本地图片视频与 HTTPS 壁纸）',
    defaultPackId: 'native',
    allowedRenderers: Object.freeze(['builtin-night-nest', 'builtin-five-rings', 'builtin-midnight-lamp', 'builtin-rose-gold', 'builtin-starry', 'builtin-aurora', 'custom-media', 'custom-css', 'native']),
  },
  {
    id: 'theme-atmosphere',
    label: '专属配色氛围',
    icon: '🎨',
    desc: '开放自由切换的 6 套专属配色氛围控件（极光奶霜 / 星轨暮紫 / 琥珀提问珀 / 草莓牛奶桃粉 / 红温警报红 / 赛博霓虹青）与自定义调色板',
    defaultPackId: 'native',
    allowedRenderers: Object.freeze(['neon-cream', 'star-twilight', 'amber-stage', 'berry-milk', 'red-alert', 'cyber-cyan', 'custom-palette', 'custom-css', 'native']),
  },
]);

export const WIDGET_SLOT_MAP = new Map(WIDGET_SLOT_CATALOG.map((item) => [item.id, item]));
export const ALLOWED_WIDGET_SLOTS = new Set(WIDGET_SLOT_CATALOG.map((item) => item.id));
export const DEFAULT_WIDGET_SLOTS = Object.freeze(
  Object.fromEntries(WIDGET_SLOT_CATALOG.map((item) => [item.id, item.defaultPackId])),
);

/** 官方内置保留控件包 ID（不可被第三方覆盖或卸载） */
export const OFFICIAL_BUILTIN_WIDGET_IDS = new Set([
  'official-ms-constellation-tree',
  'official-ms-celestial-arc',
  'official-ms-floating-silk',
  'official-ms-orbital-halo',
  'official-ms-aurora-stream',
  'official-ms-character-roster',
  'official-ms-element-matrix',
  'official-ms-galaxy-map',
  'official-ms-prism-fan',
  'official-rc-constellation',
  'official-rc-astrolabe-arc',
  'official-rc-gravity-core',
  'official-rc-crystal-array',
  'official-nav-prism-capsule',
  'official-nav-subtle-tint',
  'official-nav-minimal-line',
  'official-tc-astral-ribbon',
  'official-tc-crystal-vault',
  'official-tc-terminal-log',
  'official-he-cat-crystal',
  'official-he-orbital-halo',
  'official-he-minimal-crest',
  'official-cc-micro-crystal',
  'official-dock-classic',
  'official-dock-mini-cat',
  'official-ic-sprite-badge',
  'official-ic-minimal-avatar',
  'official-hs-five-cats',
  'official-hs-compact-roster',
  'official-wm-crest-sprite',
  'official-wm-heroic-live',
  'official-wm-crest-only',
  'official-as-ponder-stage',
  'official-as-compact-bubble',
  'official-ss-starlight-sketch',
  'official-ss-quick-flash',
  'official-vp-full-cast',
  'official-vp-interactive-only',
  'official-vp-subtitle-only',
  'official-td-holo-cone',
  'official-td-holo-prism',
  'official-td-holo-nebula',
  'official-td-archive-console',
  'official-skin-default',
  'official-skin-crown',
  'official-skin-pajama',
  'official-skin-ultimate',
  'official-skin-custom',
  'official-wp-night-nest',
  'official-wp-five-rings',
  'official-wp-midnight-lamp',
  'official-wp-rose-gold',
  'official-wp-starry',
  'official-wp-aurora',
  'official-wp-custom',
  'official-at-neon-cream',
  'official-at-star-twilight',
  'official-at-amber-stage',
  'official-at-berry-milk',
  'official-at-red-alert',
  'official-at-cyber-cyan',
]);

/** 数据观测台旧版 ID 与渲染器无损别名映射 */
export const TELEMETRY_DECK_LEGACY_PACK_ALIASES = Object.freeze({
  'official-td-astral-orrery': 'official-td-holo-cone',
  'astral-orrery': 'official-td-holo-cone',
  'holo-cone': 'official-td-holo-cone',
  'official-td-neko-bridge': 'official-td-holo-prism',
  'neko-bridge': 'official-td-holo-prism',
  'holo-prism': 'official-td-holo-prism',
  'official-td-chronograph-hud': 'official-td-holo-nebula',
  'chronograph-hud': 'official-td-holo-nebula',
  'holo-nebula': 'official-td-holo-nebula',
  'archive-console': 'official-td-archive-console',
});

export const TELEMETRY_DECK_LEGACY_RENDERER_ALIASES = Object.freeze({
  'official-td-astral-orrery': 'holo-cone',
  'astral-orrery': 'holo-cone',
  'official-td-holo-cone': 'holo-cone',
  'official-td-neko-bridge': 'holo-prism',
  'neko-bridge': 'holo-prism',
  'official-td-holo-prism': 'holo-prism',
  'official-td-chronograph-hud': 'holo-nebula',
  'chronograph-hud': 'holo-nebula',
  'official-td-holo-nebula': 'holo-nebula',
  'official-td-archive-console': 'archive-console',
});

const TELEMETRY_DECK_LEGACY_OFFICIAL_IDS = new Set([
  'official-td-astral-orrery',
  'official-td-neko-bridge',
  'official-td-chronograph-hud',
]);

/**
 * 将 telemetry-deck 槽位包 ID（含旧版官方包 ID 与裸渲染器名）归一化为现行标准包 ID。
 * @param {string} rawId
 * @returns {string}
 */
export function normalizeTelemetryDeckPackId(rawId) {
  const clean = String(rawId || '').trim().toLowerCase();
  if (!clean) return '';
  return TELEMETRY_DECK_LEGACY_PACK_ALIASES[clean] || clean;
}

/**
 * 将 telemetry-deck 渲染器标识（含旧版渲染器或包 ID）归一化为现行渲染器名。
 * @param {string} rawRenderer
 * @returns {string}
 */
export function normalizeTelemetryDeckRenderer(rawRenderer) {
  const clean = String(rawRenderer || '').trim().toLowerCase();
  if (!clean) return '';
  return TELEMETRY_DECK_LEGACY_RENDERER_ALIASES[clean] || clean;
}

/** 槽位默认官方包与历史单一枚举配置字段的双向映射 */
export const REASONING_PACK_TO_LEGACY_STYLE = Object.freeze({
  'official-rc-constellation': 'constellation',
  'official-rc-astrolabe-arc': 'astrolabe-arc',
  'official-rc-gravity-core': 'gravity-core',
  'official-rc-crystal-array': 'crystal-array',
  native: 'native',
});
export const LEGACY_STYLE_TO_REASONING_PACK = Object.freeze({
  constellation: 'official-rc-constellation',
  'astrolabe-arc': 'official-rc-astrolabe-arc',
  'gravity-core': 'official-rc-gravity-core',
  'crystal-array': 'official-rc-crystal-array',
  native: 'native',
});
export const NAV_PACK_TO_LEGACY_STYLE = Object.freeze({
  'official-nav-prism-capsule': 'prism-capsule',
  'official-nav-subtle-tint': 'subtle-tint',
  'official-nav-minimal-line': 'minimal-line',
  native: 'native',
});
export const LEGACY_STYLE_TO_NAV_PACK = Object.freeze({
  'prism-capsule': 'official-nav-prism-capsule',
  'subtle-tint': 'official-nav-subtle-tint',
  'minimal-line': 'official-nav-minimal-line',
  native: 'native',
});

/** 开放立绘皮肤、壁纸与配色氛围控件包 <-> 宿主核心配置字段双向映射 */
export const CHARACTER_SKIN_PACK_TO_ID = Object.freeze({
  'official-skin-default': 'default',
  'official-skin-crown': 'crown',
  'official-skin-pajama': 'pajama',
  'official-skin-ultimate': 'ultimate',
  'official-skin-custom': 'custom',
  native: 'default',
});
export const CHARACTER_SKIN_ID_TO_PACK = Object.freeze({
  default: 'official-skin-default',
  crown: 'official-skin-crown',
  pajama: 'official-skin-pajama',
  ultimate: 'official-skin-ultimate',
  custom: 'official-skin-custom',
});

export const WALLPAPER_PACK_TO_MODE = Object.freeze({
  'official-wp-night-nest': 'builtin-night-nest',
  'official-wp-five-rings': 'builtin-five-rings',
  'official-wp-midnight-lamp': 'builtin-midnight-lamp',
  'official-wp-rose-gold': 'builtin-rose-gold',
  'official-wp-starry': 'builtin-starry',
  'official-wp-aurora': 'builtin-aurora',
  'official-wp-custom': 'custom',
  native: 'off',
});
export const WALLPAPER_MODE_TO_PACK = Object.freeze({
  'builtin-night-nest': 'official-wp-night-nest',
  'builtin-five-rings': 'official-wp-five-rings',
  'builtin-midnight-lamp': 'official-wp-midnight-lamp',
  'builtin-rose-gold': 'official-wp-rose-gold',
  'builtin-starry': 'official-wp-starry',
  'builtin-aurora': 'official-wp-aurora',
  custom: 'official-wp-custom',
  off: 'native',
});

export const ATMOSPHERE_PACK_TO_PRESET = Object.freeze({
  'official-at-neon-cream': 'neon-cream',
  'official-at-star-twilight': 'star-twilight',
  'official-at-amber-stage': 'amber-stage',
  'official-at-berry-milk': 'berry-milk',
  'official-at-red-alert': 'red-alert',
  'official-at-cyber-cyan': 'cyber-cyan',
});
export const PRESET_TO_ATMOSPHERE_PACK = Object.freeze({
  'neon-cream': 'official-at-neon-cream',
  'star-twilight': 'official-at-star-twilight',
  'amber-stage': 'official-at-amber-stage',
  'berry-milk': 'official-at-berry-milk',
  'red-alert': 'official-at-red-alert',
  'cyber-cyan': 'official-at-cyber-cyan',
});

function sanitizeHttpsUrl(rawUrl) {
  const s = String(rawUrl || '').trim();
  if (!s) return '';
  try {
    const u = new URL(s);
    if (u.protocol !== 'https:') return '';
    if (u.username || u.password) return '';
    return u.toString();
  } catch {
    return '';
  }
}

function sanitizeSafeOptions(rawOptions, warnings = []) {
  const out = {};
  if (!rawOptions || typeof rawOptions !== 'object' || Array.isArray(rawOptions)) return out;
  let count = 0;
  for (const [k, v] of Object.entries(rawOptions)) {
    if (count >= 16) break;
    if (!/^[a-zA-Z0-9_-]{1,32}$/.test(k)) continue;
    if (k === 'audioBaseUrl' || k === 'mediaUrl' || k === 'spriteBaseUrl') {
      const safeUrl = sanitizeHttpsUrl(v);
      if (safeUrl && safeUrl.length <= 260) {
        out[k] = safeUrl.replace(/\/+$/, '');
        count += 1;
      } else if (String(v || '').trim()) {
        warnings.push(`options.${k} 必须是无凭据的有效 HTTPS 链接（<=260 字符），已忽略`);
      }
      continue;
    }
    if (k === 'customSkinDir' || k === 'customSkinFilePath' || k === 'filePath' || k === 'customFilePath') {
      if (String(v || '').trim()) {
        warnings.push(`出于安全隔离限制，远程/口令控件包不允许携带本机路径 options.${k}，已忽略`);
      }
      continue;
    }
    if (k === 'volumeScale') {
      const n = Number(v);
      if (Number.isFinite(n)) {
        out[k] = Number(Math.max(0.1, Math.min(1.5, n)).toFixed(2));
        count += 1;
      }
      continue;
    }
    if (typeof v === 'boolean') {
      out[k] = v;
      count += 1;
    } else if (typeof v === 'number' && Number.isFinite(v)) {
      out[k] = Math.max(-10000, Math.min(10000, v));
      count += 1;
    } else if (typeof v === 'string') {
      out[k] = v.replace(/[\r\n\t\0]/g, ' ').trim().slice(0, 120);
      count += 1;
    }
  }
  return out;
}

/**
 * 校验并消毒单控件包 JSON（Schema v1）。
 * @param {any} rawPack
 * @param {{ allowOfficial?: boolean }} [options]
 * @returns {{ ok: boolean, pack?: any, warnings?: string[], error?: string }}
 */
export function sanitizeWidgetPack(rawPack, options = {}) {
  const { allowOfficial = false } = options;
  if (!rawPack || typeof rawPack !== 'object' || Array.isArray(rawPack)) {
    return { ok: false, error: '控件包必须是合法 JSON 对象' };
  }

  const schemaVer = rawPack.schemaVersion === undefined ? 1 : Number(rawPack.schemaVersion);
  if (schemaVer !== 1) {
    return { ok: false, error: `不支持的 schemaVersion: ${rawPack.schemaVersion}（当前仅支持 1）` };
  }

  if (rawPack.kind && String(rawPack.kind) !== 'widget-pack') {
    return { ok: false, error: `不支持的包类型 kind: ${rawPack.kind}（应为 widget-pack）` };
  }

  const slot = String(rawPack.slot || '').trim().toLowerCase();
  const slotMeta = WIDGET_SLOT_MAP.get(slot);
  if (!slotMeta) {
    return { ok: false, error: `未知控件槽位 slot: ${rawPack.slot || '(空)'}，仅支持 ${[...ALLOWED_WIDGET_SLOTS].join(' / ')}` };
  }

  let id = String(rawPack.id || '').trim().toLowerCase();
  if (!WIDGET_ID_RE.test(id) || id === 'native') {
    return { ok: false, error: '控件包 ID 须为 2~56 位小写字母、数字或连字符，且不可为 native' };
  }
  const isReservedOfficial = OFFICIAL_BUILTIN_WIDGET_IDS.has(id) || TELEMETRY_DECK_LEGACY_OFFICIAL_IDS.has(id);
  if (!allowOfficial && isReservedOfficial) {
    return { ok: false, error: `${id} 为官方保留控件包 ID，请更换自定义 ID` };
  }
  if (allowOfficial && slot === 'telemetry-deck') {
    id = normalizeTelemetryDeckPackId(id);
  }

  const name = String(rawPack.name || '').replace(/[\r\n\t]/g, ' ').trim().slice(0, 64);
  if (!name) {
    return { ok: false, error: '控件包缺少有效的 name 名称' };
  }

  const warnings = [];
  const scheme = ALLOWED_SCHEMES.has(rawPack.scheme) ? rawPack.scheme : 'auto';
  const rawRenderer = String(rawPack.renderer || '').trim().toLowerCase();
  const resolvedRawRenderer = slot === 'telemetry-deck' ? normalizeTelemetryDeckRenderer(rawRenderer) : rawRenderer;
  const defaultRenderer = slotMeta.allowedRenderers[0] || 'custom-css';
  let renderer = defaultRenderer;
  if (resolvedRawRenderer) {
    if (slotMeta.allowedRenderers.includes(resolvedRawRenderer) && resolvedRawRenderer !== 'native') {
      renderer = resolvedRawRenderer;
    } else {
      warnings.push(`未识别的 renderer "${rawRenderer}"，已安全回退为 ${defaultRenderer}`);
    }
  }

  let authorName = BRAND_META.author.name;
  let authorUrl = '';
  if (typeof rawPack.author === 'string') {
    authorName = rawPack.author.trim().slice(0, 48) || 'Community';
  } else if (rawPack.author && typeof rawPack.author === 'object') {
    authorName = String(rawPack.author.name || '').trim().slice(0, 48) || 'Community';
    if (rawPack.author.url) {
      authorUrl = sanitizeHttpsUrl(rawPack.author.url);
      if (!authorUrl) warnings.push('author.url 非有效 HTTPS 链接，已忽略');
    }
  }

  const tags = Array.isArray(rawPack.tags)
    ? rawPack.tags.map((t) => String(t || '').trim().slice(0, 20)).filter(Boolean).slice(0, 6)
    : [];

  const swatches = Array.isArray(rawPack.swatches)
    ? rawPack.swatches.map((c) => String(c || '').trim()).filter((c) => SAFE_COLOR_RE.test(c)).slice(0, 5)
    : [];

  const tokens = {};
  if (rawPack.tokens && typeof rawPack.tokens === 'object' && !Array.isArray(rawPack.tokens)) {
    for (const [k, v] of Object.entries(rawPack.tokens)) {
      if (!TOKEN_KEY_RE.test(k)) {
        warnings.push(`已跳过非法 CSS 变量名: ${k}`);
        continue;
      }
      if (!isSafeTokenOrCssValue(String(v ?? ''))) {
        warnings.push(`已拦截不安全的变量值: ${k}`);
        continue;
      }
      tokens[k] = String(v).trim();
    }
  }

  const cssRes = sanitizeCustomCss(rawPack.customCss || '');
  const darkCssRes = sanitizeCustomCss(rawPack.darkCss || '');
  const lightCssRes = sanitizeCustomCss(rawPack.lightCss || '');
  warnings.push(...cssRes.warnings, ...darkCssRes.warnings, ...lightCssRes.warnings);

  const homepage = rawPack.homepage ? sanitizeHttpsUrl(rawPack.homepage) : '';
  if (rawPack.homepage && !homepage) {
    warnings.push('homepage 非有效 HTTPS 链接，已忽略');
  }

  const pack = {
    schemaVersion: 1,
    kind: 'widget-pack',
    id,
    slot,
    name,
    version: String(rawPack.version || '1.0.0').trim().slice(0, 24) || '1.0.0',
    scheme,
    renderer,
    ...(allowOfficial && rawPack.builtin ? { builtin: true } : {}),
    ...(allowOfficial && rawPack.official ? { official: true } : {}),
    author: {
      name: authorName,
      ...(authorUrl ? { url: authorUrl } : {}),
    },
    license: String(rawPack.license || 'MITNC-1.0').trim().slice(0, 32) || 'MITNC-1.0',
    description: String(rawPack.description || '').replace(/[\r\n\t]+/g, ' ').trim().slice(0, 240),
    tags,
    swatches: swatches.length > 0 ? swatches : ['#8B5CF6', '#38BDF8', '#EC4899'],
    tokens,
    customCss: cssRes.css,
    darkCss: darkCssRes.css,
    lightCss: lightCssRes.css,
    options: sanitizeSafeOptions(rawPack.options, warnings),
    ...(homepage ? { homepage } : {}),
  };

  return { ok: true, pack, warnings };
}

/**
 * 将单控件包安全编码为「GWIDGET1:...」短口令，供零门槛社交分享与一键装卸。
 * @param {any} rawPack
 * @returns {{ ok: boolean, shareCode?: string, shareText?: string, pack?: any, error?: string }}
 */
export function encodeWidgetShareCode(rawPack) {
  const rawId = String(rawPack?.id || '').trim().toLowerCase();
  const isOfficialInput = Boolean(
    rawPack && (OFFICIAL_BUILTIN_WIDGET_IDS.has(rawId) || TELEMETRY_DECK_LEGACY_OFFICIAL_IDS.has(rawId)),
  );
  const normalizedIdForRemix = rawPack?.slot === 'telemetry-deck'
    ? normalizeTelemetryDeckPackId(rawId)
    : rawId;
  const res = sanitizeWidgetPack(
    isOfficialInput
      ? { ...rawPack, id: `${String(normalizedIdForRemix).replace(/^official-/, 'remix-')}`, builtin: false, official: false }
      : rawPack,
    { allowOfficial: false },
  );
  if (!res.ok) return { ok: false, error: res.error };

  const p = res.pack;
  const compact = {
    schemaVersion: 1,
    kind: 'widget-pack',
    id: p.id,
    slot: p.slot,
    name: p.name,
    version: p.version,
    scheme: p.scheme,
    renderer: p.renderer,
    author: p.author,
  };
  if (p.description) compact.description = p.description;
  if (p.tags.length > 0) compact.tags = p.tags;
  if (p.swatches.length > 0) compact.swatches = p.swatches;
  if (Object.keys(p.tokens).length > 0) compact.tokens = p.tokens;
  if (p.customCss) compact.customCss = p.customCss;
  if (p.darkCss) compact.darkCss = p.darkCss;
  if (p.lightCss) compact.lightCss = p.lightCss;
  if (Object.keys(p.options).length > 0) compact.options = p.options;

  const compressed = deflateRawSync(Buffer.from(JSON.stringify(compact), 'utf8'), { level: 9 }).toString('base64url');
  const shareCode = `${WIDGET_SHARE_PREFIX}${compressed}`;
  const slotLabel = WIDGET_SLOT_MAP.get(p.slot)?.label || p.slot;
  const shareText = `🧩 分享一个基米窝「${slotLabel}」控件「${p.name}」（跨主题通用）！复制整段到「基米窝 → 🧩 控件商店 → 导入控件」即可 1 秒装上：\n${shareCode}`;

  return { ok: true, shareCode, shareText, pack: p };
}

/**
 * 从任意文本中提取并安全解码、消毒「GWIDGET1:...」单控件包口令。
 * @param {string} rawInput
 * @returns {{ ok: boolean, pack?: any, warnings?: string[], error?: string }}
 */
export function decodeWidgetShareCode(rawInput) {
  const input = String(rawInput || '').trim();
  const matched = input.match(WIDGET_SHARE_RE);
  if (!matched) {
    return { ok: false, error: '未识别到有效的基米窝控件包口令（应包含 GWIDGET1: 开头字符）' };
  }

  let jsonText = '';
  try {
    const rawBuf = Buffer.from(matched[1], 'base64url');
    const inflated = inflateRawSync(rawBuf, { maxOutputLength: MAX_SHARE_INFLATE_BYTES });
    jsonText = inflated.toString('utf8');
  } catch {
    return { ok: false, error: '控件包口令已损坏或被截断，请重新完整复制整段口令' };
  }

  let parsed;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    return { ok: false, error: '控件包口令解析失败：JSON 格式无效' };
  }

  return sanitizeWidgetPack(parsed, { allowOfficial: false });
}

/**
 * 解析已安装社区单控件包本地持久化目录。
 * @param {string} [customDir]
 * @returns {string}
 */
export function resolveWidgetPacksDir(customDir) {
  if (customDir) return path.resolve(customDir);
  const envData = process.env.ANTIGRAVITY_EXECUTABLE_DATA_DIR;
  if (envData) {
    return path.join(path.resolve(envData), 'installed-widgets');
  }
  return path.join(os.homedir(), '.gemini', 'antigravity', 'sidecar_data', 'gemineko-hive', 'installed-widgets');
}

/**
 * 创建单控件包社区市场与本地包管理器。
 * @param {{ widgetsDir?: string, registryPath?: string, remoteRegistryUrl?: string, fetchImpl?: Function, disableNetwork?: boolean }} [options]
 */
export function createWidgetPackManager(options = {}) {
  const widgetsDir = resolveWidgetPacksDir(options.widgetsDir);
  const registryPath = options.registryPath ? path.resolve(options.registryPath) : DEFAULT_BUNDLED_WIDGET_REGISTRY_PATH;
  const remoteRegistryUrl = options.remoteRegistryUrl || BRAND_META.widgetRegistryRawUrl || '';
  const fetchFn = options.fetchImpl || proxyFetch;
  const disableNetwork = Boolean(options.disableNetwork);

  let remoteCache = {
    fetchedAt: 0,
    widgets: null,
    source: 'bundled',
  };

  function loadBundledRegistry() {
    if (!existsSync(registryPath)) return [];
    try {
      const raw = JSON.parse(readFileSync(registryPath, 'utf8'));
      const list = Array.isArray(raw?.widgets) ? raw.widgets : [];
      const out = [];
      for (const item of list) {
        const res = sanitizeWidgetPack(item, { allowOfficial: true });
        if (res.ok) out.push(res.pack);
      }
      return out;
    } catch {
      return [];
    }
  }

  function listInstalled() {
    if (!existsSync(widgetsDir)) return [];
    const out = [];
    for (const fileName of readdirSync(widgetsDir)) {
      if (!fileName.endsWith('.json')) continue;
      const fullPath = path.join(widgetsDir, fileName);
      try {
        const raw = JSON.parse(readFileSync(fullPath, 'utf8'));
        const res = sanitizeWidgetPack(raw, { allowOfficial: false });
        if (res.ok) {
          out.push({ ...res.pack, installed: true, source: 'local' });
        }
      } catch {
        continue;
      }
    }
    return out;
  }

  async function getWidgetRegistry({ forceRefresh = false } = {}) {
    const bundled = loadBundledRegistry();
    const now = Date.now();
    let remoteWidgets = null;
    let source = 'bundled';

    if (!disableNetwork && fetchFn && remoteRegistryUrl) {
      const fresh = !forceRefresh && remoteCache.widgets && (now - remoteCache.fetchedAt < REGISTRY_CACHE_TTL_MS);
      if (fresh) {
        remoteWidgets = remoteCache.widgets;
        source = 'github-cache';
      } else {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 8000);
        try {
          for (const candidateUrl of buildGithubMirrorCandidates(remoteRegistryUrl)) {
            if (ctrl.signal.aborted) break;
            try {
              const resp = await fetchFn(candidateUrl, {
                signal: ctrl.signal,
                headers: {
                  Accept: 'application/json',
                  'User-Agent': `gemineko-hive/${BRAND_META.version}`,
                },
              });
              if (resp && resp.ok) {
                const text = await resp.text();
                if (Buffer.byteLength(text, 'utf8') <= MAX_REMOTE_JSON_BYTES * 2) {
                  const parsed = JSON.parse(text);
                  const rawList = Array.isArray(parsed?.widgets) ? parsed.widgets : [];
                  const validated = [];
                  for (const item of rawList) {
                    const res = sanitizeWidgetPack(item, { allowOfficial: true });
                    if (res.ok) validated.push(res.pack);
                  }
                  if (validated.length > 0) {
                    remoteWidgets = validated;
                    source = 'github-live';
                    remoteCache = { fetchedAt: now, widgets: validated, source };
                    break;
                  }
                }
              }
            } catch {
              /* 继续尝试下一条镜像 */
            }
          }
          if (!remoteWidgets && remoteCache.widgets) {
            remoteWidgets = remoteCache.widgets;
            source = 'github-stale-cache';
          }
        } finally {
          clearTimeout(timer);
        }
      }
    }

    const baseList = remoteWidgets || bundled;
    const installedList = listInstalled();
    const installedMap = new Map(installedList.map((p) => [p.id, p]));
    const mergedMap = new Map();

    // 永远确保本地内置官方包优先存在，不因远端注册表滞后而丢失或覆盖新增官方包
    const bundledOfficialIds = new Set(
      bundled.filter((item) => OFFICIAL_BUILTIN_WIDGET_IDS.has(item.id)).map((item) => item.id),
    );
    for (const item of [...bundled, ...baseList]) {
      if (mergedMap.has(item.id) && bundledOfficialIds.has(item.id)) continue;
      const isOfficial = OFFICIAL_BUILTIN_WIDGET_IDS.has(item.id);
      const installedLocal = installedMap.get(item.id);
      mergedMap.set(item.id, {
        ...(installedLocal || item),
        official: Boolean(item.official || isOfficial),
        builtin: Boolean(item.builtin || isOfficial),
        installed: Boolean(isOfficial || installedLocal),
        inRegistry: true,
        source: isOfficial ? 'official' : (installedLocal ? 'installed' : source),
      });
    }

    for (const localItem of installedList) {
      if (!mergedMap.has(localItem.id)) {
        mergedMap.set(localItem.id, {
          ...localItem,
          official: false,
          builtin: false,
          installed: true,
          inRegistry: false,
          source: 'local',
        });
      }
    }

    return {
      ok: true,
      source,
      slots: WIDGET_SLOT_CATALOG,
      registry: [...mergedMap.values()],
      installed: installedList,
    };
  }

  function getPackById(packId) {
    const rawId = String(packId || '').trim().toLowerCase();
    if (!rawId || rawId === 'native') return null;
    const id = TELEMETRY_DECK_LEGACY_PACK_ALIASES[rawId] || rawId;
    const localHit = listInstalled().find((p) => p.id === id || p.id === rawId);
    if (localHit) return localHit;
    const bundledHit = loadBundledRegistry().find((p) => p.id === id);
    if (bundledHit) return { ...bundledHit, installed: Boolean(bundledHit.builtin), source: bundledHit.builtin ? 'official' : 'bundled' };
    if (Array.isArray(remoteCache.widgets)) {
      const remoteHit = remoteCache.widgets.find((p) => p.id === id);
      if (remoteHit) return { ...remoteHit, installed: false, source: remoteCache.source };
    }
    return null;
  }

  function installPack(rawPack) {
    const res = sanitizeWidgetPack(rawPack, { allowOfficial: false });
    if (!res.ok) return res;
    mkdirSync(widgetsDir, { recursive: true });
    const targetPath = path.join(widgetsDir, `${res.pack.id}.json`);
    const tmpPath = `${targetPath}.${process.pid}.${Date.now()}.tmp`;
    writeFileSync(tmpPath, `${JSON.stringify(res.pack, null, 2)}\n`, 'utf8');
    renameSync(tmpPath, targetPath);
    return {
      ok: true,
      pack: { ...res.pack, installed: true, source: 'local' },
      warnings: res.warnings || [],
    };
  }

  async function installFromUrl(rawUrl) {
    if (!fetchFn) {
      return { ok: false, error: '当前运行环境不支持 fetch 网络拉取' };
    }
    const norm = normalizeRemoteThemeUrl(rawUrl);
    if (!norm.ok) return norm;

    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 8000);
    let lastError = '';
    try {
      for (const candidateUrl of buildGithubMirrorCandidates(norm.url)) {
        try {
          const resp = await fetchFn(candidateUrl, {
            signal: ctrl.signal,
            headers: {
              Accept: 'application/json',
              'User-Agent': `gemineko-hive/${BRAND_META.version}`,
            },
          });
          if (!resp || !resp.ok) {
            lastError = `拉取远端控件包失败（HTTP ${resp?.status || 0}）`;
            continue;
          }
          const text = await resp.text();
          if (Buffer.byteLength(text, 'utf8') > MAX_REMOTE_JSON_BYTES) {
            return { ok: false, error: `控件包体积超过 ${Math.round(MAX_REMOTE_JSON_BYTES / 1024)}KB 安全上限` };
          }
          let parsed;
          try {
            parsed = JSON.parse(text);
          } catch {
            return { ok: false, error: '远端返回内容不是合法 JSON' };
          }
          return installPack(parsed);
        } catch (err) {
          lastError = `拉取远端控件包异常：${redactProxyError(err)}`;
        }
      }
      return { ok: false, error: lastError || '拉取远端控件包失败' };
    } finally {
      clearTimeout(timer);
    }
  }

  function uninstallPack(packId) {
    const id = String(packId || '').trim().toLowerCase();
    if (!WIDGET_ID_RE.test(id)) {
      return { ok: false, error: '无效的控件包 ID' };
    }
    if (OFFICIAL_BUILTIN_WIDGET_IDS.has(id) || TELEMETRY_DECK_LEGACY_OFFICIAL_IDS.has(id)) {
      return { ok: false, error: '官方内置控件包不可卸载（可直接切换为原生或其他包）' };
    }
    const targetPath = path.join(widgetsDir, `${id}.json`);
    if (existsSync(targetPath)) {
      rmSync(targetPath, { force: true });
    }
    return { ok: true, id };
  }

  /**
   * 将当前持久化配置中的 widgetSlots 展开为运行时完整包对象映射（供主窗口热注入）。
   * @param {Record<string, string>} widgetSlots
   * @returns {Record<string, any>}
   */
  function resolveActiveWidgetPacks(widgetSlots = {}) {
    const out = {};
    for (const slotMeta of WIDGET_SLOT_CATALOG) {
      const rawActiveId = String(widgetSlots?.[slotMeta.id] || slotMeta.defaultPackId).trim().toLowerCase();
      const activeId = slotMeta.id === 'telemetry-deck'
        ? normalizeTelemetryDeckPackId(rawActiveId)
        : rawActiveId;
      if (!activeId || activeId === 'native') {
        out[slotMeta.id] = { id: 'native', slot: slotMeta.id, renderer: 'native', tokens: {}, customCss: '', darkCss: '', lightCss: '', options: {} };
        continue;
      }
      const found = getPackById(activeId) || getPackById(slotMeta.defaultPackId);
      if (found && found.slot === slotMeta.id) {
        out[slotMeta.id] = found;
      } else {
        const fallback = getPackById(slotMeta.defaultPackId);
        out[slotMeta.id] = fallback || { id: 'native', slot: slotMeta.id, renderer: 'native', tokens: {}, customCss: '', darkCss: '', lightCss: '', options: {} };
      }
    }
    return out;
  }

  return {
    widgetsDir,
    registryPath,
    slots: WIDGET_SLOT_CATALOG,
    getWidgetRegistry,
    listInstalled,
    getPackById,
    installPack,
    installFromUrl,
    uninstallPack,
    resolveActiveWidgetPacks,
    encodeWidgetShareCode,
    decodeWidgetShareCode,
  };
}
