/**
 * @file Antigravity 主窗口「反胶囊化下一代推理交互 × 4 版颠覆性范式大抽卡」高定运行时引擎。
 * 核心突破：彻底告别千篇一律的横向进度条胶囊，以「暗夜星空 + 去人物纯彩钻」为统一灵魂，打造 4 套截然不同的空间交互新范式：
 * 1. `astrolabe-arc`（① 星穹星盘弧）：无矩形框半圆天文星盘 + 中央悬浮纯彩钻 + 124° 弧线激光星轨连线 + 底栏迷你弧星钻；
 * 2. `gravity-core`（② 引力共振环）：Antigravity 同心暗夜星空引力环 + 中央纯彩钻奇点 + 半径精确环带点击 + 底栏小圆引力核；
 * 3. `crystal-array`（③ 算力晶簇阵）：3~5 枚尺寸递增悬浮纯彩钻晶簇 + 流光光桥 + 横向滑扫点亮 + 底栏迷你多钻点数；
 * 4. `horology-vernier`（④ 精密光学游标）：瑞士高级制表蓝宝石视窗 + 37 道激光微刻度 + 彩钻光学准星游标 + 底栏精密刻度铭牌；
 * 5. `native`（↺ 原版原生）：一键无损清空全部增强 DOM 与样式；
 * 支持：悬停滚轮直接切档（240ms 防抖 + 静音磁吸光波反馈）、弹层顶部 0ms 4 连抽卡实时变形、静默驱动原生二级菜单真实切档、固定档位/编排模式锁定边界、模型菜单 & 对话思考卡全联动。
 */

import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

/** @type {ReadonlyArray<{ id: 'constellation' | 'astrolabe-arc' | 'gravity-core' | 'crystal-array' | 'native', label: string, shortLabel: string, icon: string, triggerHint: string, desc: string }>} */
export const MODEL_REASONING_STYLE_META = Object.freeze([
  {
    id: 'constellation',
    label: '北斗星穹',
    shortLabel: '北斗星',
    icon: '✧',
    triggerHint: '迷你北斗七星',
    desc: '经典北斗七星纯单链（一颗连一颗）：3 颗暗星逐级点亮 × 天枢常亮升华主星',
  },
  {
    id: 'astrolabe-arc',
    label: '星穹星盘弧',
    shortLabel: '星盘弧',
    icon: '✦',
    triggerHint: '迷你弧星钻',
    desc: '0 背板全息星盘弧 × 124° 弧线激光直连中央冰透彩钻',
  },
  {
    id: 'gravity-core',
    label: '引力共振环',
    shortLabel: '引力环',
    icon: '◎',
    triggerHint: '小圆引力核',
    desc: 'Antigravity 同心全息星轨引力环 × 居中冰透彩钻逐层充能',
  },
  {
    id: 'crystal-array',
    label: '算力晶簇阵',
    shortLabel: '晶簇阵',
    icon: '❖',
    triggerHint: '迷你多钻点数',
    desc: '彻底无轨道：3~5 枚尺寸递增悬浮冰透彩钻 × 流光光桥滑扫点亮',
  },
  {
    id: 'native',
    label: '原版原生',
    shortLabel: '原生',
    icon: '↺',
    triggerHint: '原版单按钮',
    desc: '不注入推理新形态、菜单与思考卡美化，保持 Antigravity 原生界面',
  },
]);

export const GACHA_MODEL_REASONING_POOL = Object.freeze([
  'constellation',
  'astrolabe-arc',
  'gravity-core',
  'crystal-array',
]);

export const LEGACY_MODEL_STYLE_ALIASES = Object.freeze({
  'neko-astral': 'constellation',
  'crystal-glass': 'gravity-core',
  'tactical-card': 'crystal-array',
  'horology-vernier': 'crystal-array',
});

/** 经典北斗七星严格水平镜像：原第 5、4、3、2 颗镜像作为 4 档推理星（低 -> 中 -> 高 -> 极高一路升高，第 4 颗为全北斗最高点，最右末梢星略低） */
export const CONSTELLATION_SLOT_POINTS = Object.freeze([
  { x: 106, y: 92 },
  { x: 122, y: 66 },
  { x: 162, y: 48 },
  { x: 208, y: 32 },
]);

export const EFFORT_ORDER = Object.freeze(['minimal', 'low', 'medium', 'high', 'xhigh', 'max']);

let cachedStarGemDataUri = '';
let cachedBrandLogoDataUri = '';

/**
 * 读取去人物纯彩钻透明 PNG 并转为 Data URI（供主窗口 0ms 零网络加载，避免旧 Sidecar 未重启时 404）。
 * @returns {string}
 */
export function loadReasoningStarGemDataUri() {
  if (cachedStarGemDataUri) return cachedStarGemDataUri;
  try {
    const absPath = fileURLToPath(new URL('../../assets/sprites/reasoning-star-gem.png', import.meta.url));
    const buf = fs.readFileSync(absPath);
    if (buf && buf.length > 0) {
      cachedStarGemDataUri = `data:image/png;base64,${buf.toString('base64')}`;
      return cachedStarGemDataUri;
    }
  } catch {}
  return '';
}

/**
 * 读取 Gemineko Hive 品牌四芒星钻 Logo（assets/logo.png）并转为 Data URI，供无容器模型选择器中央视觉焦点复用。
 * @returns {string}
 */
export function loadBrandLogoDataUri() {
  if (cachedBrandLogoDataUri) return cachedBrandLogoDataUri;
  try {
    const absPath = fileURLToPath(new URL('../../assets/logo.png', import.meta.url));
    const buf = fs.readFileSync(absPath);
    if (buf && buf.length > 0) {
      cachedBrandLogoDataUri = `data:image/png;base64,${buf.toString('base64')}`;
      return cachedBrandLogoDataUri;
    }
  } catch {}
  return '';
}

/**
 * 规范化模型推理范式 ID（自动兼容历史 3 版别名）。
 * @param {string} raw
 * @returns {'astrolabe-arc'|'gravity-core'|'crystal-array'|'horology-vernier'|'native'}
 */
export function normalizeModelReasoningStyle(raw) {
  const mapped = LEGACY_MODEL_STYLE_ALIASES[raw] || raw;
  if (
    mapped === 'constellation' ||
    mapped === 'astrolabe-arc' ||
    mapped === 'gravity-core' ||
    mapped === 'crystal-array' ||
    mapped === 'native'
  ) {
    return mapped;
  }
  return 'constellation';
}

/**
 * 识别模型菜单条目或按钮所属的模型家族（自包含纯函数，同时供浏览器内联与单测复用）。
 * @param {string} rawText
 * @returns {'orchestrator'|'neon'|'carbon'|'argon'|'helium'|'hydrogen'|'flash'|'claude'|'gpt'|''}
 */
export function classifyModelFamily(rawText) {
  const s = String(rawText || '').trim();
  if (!s) return '';
  const low = s.toLowerCase();
  if (/(?:using\s+your\b.*\bapi\s+key|manage\s+api\s+key|upgrade\s+for\s+access|upgrade\s+to\s+ai\s+(?:pro|ultra)|view\s+plans|not\s+available\s+on\s+your\s+plan|\bview\s+usage\b|context\s+window)/i.test(low)) {
    return '';
  }
  if (/(?:orchestrator|总管编排|编排模式|编排喵|编排器|协调器)/i.test(s)) return 'orchestrator';
  if (/\bneon\b|氖基米/i.test(low)) return 'neon';
  if (/\bcarbon\b|碳基米/i.test(low)) return 'carbon';
  if (/\bargon\b|氩基米/i.test(low)) return 'argon';
  if (/\bhelium\b|氦基米/i.test(low)) return 'helium';
  if (/\bhydrogen\b|氢基米/i.test(low)) return 'hydrogen';
  if (/\bflash\b|闪基米/i.test(low)) return 'flash';
  if (/\bclaude\b|\bopus\b|\bsonnet\b|\bhaiku\b|克劳德/i.test(low)) return 'claude';
  if (/\bgpt\b|\bo1\b|\bo3\b|\bo4\b|\bsol\b|\bastra\b|小龙/i.test(low)) return 'gpt';
  if (/\bgemini\b/i.test(low)) return 'neon';
  return '';
}

/**
 * 识别单个徽章或菜单项文本中的推理强度档位（优先识别 Extra High / Extra / xhigh，避免被 high 误截获）。
 * @param {string} rawText
 * @param {boolean} [exactOnly=false]
 * @returns {'max'|'xhigh'|'high'|'medium'|'low'|'minimal'|''}
 */
export function classifyEffortLevel(rawText, exactOnly = false) {
  const s = String(rawText || '').replace(/\s+/g, ' ').trim();
  if (!s) return '';
  if (exactOnly) {
    if (/^(?:extra\s*high|extra|xhigh|x-high|极高|超高|非常高)$/i.test(s)) return 'xhigh';
    if (/^(?:max|maximum|最高|满血)$/i.test(s)) return 'max';
    if (/^(?:high|高|深度)$/i.test(s)) return 'high';
    if (/^(?:medium|med|中|中等|适中|标准|均衡)$/i.test(s)) return 'medium';
    if (/^(?:low|低|轻量)$/i.test(s)) return 'low';
    if (/^(?:minimal|min|极低|最低|关闭|无)$/i.test(s)) return 'minimal';
    return '';
  }
  if (/(?:extra\s*high|\bextra\b|\bxhigh\b|\bx-high\b|[(（]\s*(?:极高|超高|非常高)\s*[)）]|(?:\s|^)(?:极高|超高|非常高)(?:\s|$))/i.test(s)) return 'xhigh';
  if (/(?:\bmax\b|\bmaximum\b|[(（]\s*最高\s*[)）]|(?:\s|^)最高(?:\s|$))/i.test(s)) return 'max';
  if (/(?:\bhigh\b|\(high\)|[(（]\s*高\s*[)）]|(?:\s|^)高(?:\s|$))/i.test(s)) return 'high';
  if (/(?:\bmedium\b|\(medium\)|[(（]\s*(?:中|中等|适中)\s*[)）]|(?:\s|^)(?:中|中等|适中)(?:\s|$))/i.test(s)) return 'medium';
  if (/(?:\bminimal\b|\(minimal\)|[(（]\s*(?:极低|最低)\s*[)）]|(?:\s|^)(?:极低|最低)(?:\s|$))/i.test(s)) return 'minimal';
  if (/(?:\blow\b|\(low\)|[(（]\s*低\s*[)）]|(?:\s|^)低(?:\s|$))/i.test(s)) return 'low';
  return '';
}

/**
 * 识别模型列表里的状态标签（New / Leaving Soon / Notice 等）。
 * @param {string} rawText
 * @returns {'new'|'leaving'|'notice'|''}
 */
export function classifyModelStatusTag(rawText) {
  const s = String(rawText || '').replace(/\s+/g, ' ').trim();
  if (!s || s.length > 24) return '';
  if (/^(?:new|上新|新|新品|新增|最新)$/i.test(s)) return 'new';
  if (/^(?:leaving soon|deprecated|即将下线|即将退场|即将停用|即将移除|即将弃用|已弃用)$/i.test(s)) return 'leaving';
  if (/^(?:notice|beta|preview|提示|说明|注意|测试版|预览版)$/i.test(s)) return 'notice';
  return '';
}

/**
 * 将推理档位格式化为跟随主窗口语言的紧凑展示文本。
 * @param {string} level
 * @param {boolean} isZh
 * @returns {string}
 */
export function formatEffortLabel(level, isZh = true) {
  const mapZh = { minimal: '极低', low: '低', medium: '中', high: '高', xhigh: '极高', max: '最高' };
  const mapEn = { minimal: 'Minimal', low: 'Low', medium: 'Medium', high: 'High', xhigh: 'Extra High', max: 'Max' };
  const k = String(level || '').toLowerCase();
  if (isZh) return mapZh[k] || '中';
  return mapEn[k] || 'Medium';
}

/**
 * 解析底栏模型按钮文案，拆出模型基名、家族、推理档位与固定档位锁定边界。
 * @param {string} rawText
 * @returns {{ modelBaseName: string, family: string, effort: string, locked: boolean, isOrchestrator: boolean, lockReason: string }}
 */
export function parseModelTriggerInfo(rawText) {
  const clean = String(rawText || '').replace(/\s+/g, ' ').trim();
  // 先剥离开头 Mode: / Fast · / Planning · 前缀与末尾上下文窗口后缀（如 · 1M / · 200k / · 128k）
  const preStripped = clean
    .replace(/^mode\s*:\s*/i, '')
    .replace(/^(?:fast|planning|快速模式|快速|极速|规划模式|规划)\s*[·•|/-]\s*(?=\S)/i, '')
    .trim();
  const stripContextSuffix = (s) => String(s || '')
    .replace(/\s*(?:[·•|/]\s*\d+(?:\.\d+)?\s*[kmgb](?:\s*(?:context|上下文))?|\(\s*\d+(?:\.\d+)?\s*[kmgb]\s*\))\s*$/i, '')
    .trim();
  const coreText = stripContextSuffix(preStripped);
  const family = classifyModelFamily(coreText || clean);
  let effort = classifyEffortLevel(coreText, false);
  const isOrchestrator = family === 'orchestrator';
  const isFixedParenModel = /\b(?:gpt-oss|o1-mini|o3-mini)\b/i.test(coreText) || /[(（]\s*(?:minimal|low|medium|high|xhigh|extra(?:\s*high)?|max|极低|最低|低|中|中等|适中|高|极高|超高|最高)\s*[)）]/i.test(coreText);

  // 兼容原生行内 <span> 无空格拼接（如 "Gemini 4 Neon高上新" -> 先剥离尾部状态词与上下文窗口再识别紧贴档位）
  let stripped = coreText;
  for (let i = 0; i < 4; i++) {
    const before = stripped;
    stripped = stripContextSuffix(stripped);
    stripped = stripped
      .replace(/\s*(?:leaving\s+soon|即将下线|即将退场|即将停用|即将移除|即将弃用|已弃用|上新|新品|新增|最新|notice|提示|注意|\bnew\b)\s*$/i, '')
      .trim();
    if (!effort) {
      const mTail = stripped.match(/(?:extra(?:\s*high)?|xhigh|x-high|minimal|low|medium|high|max|极高|超高|非常高|极低|最低|最高|中等|适中|高|中|低)$/i);
      if (mTail) {
        const hit = classifyEffortLevel(mTail[0], true);
        if (hit) effort = hit;
      }
    }
    stripped = stripped
      .replace(/\s*(?:[(（]\s*(?:minimal|low|medium|high|extra(?:\s*high)?|xhigh|max|极低|最低|低|中|中等|适中|高|极高|超高|最高)\s*[)）]|(?:extra(?:\s*high)?|xhigh|minimal|low|medium|high|max)|(?:极低|最低|低|中等|适中|中|极高|超高|高|最高))\s*$/i, '')
      .trim();
    if (stripped === before) break;
  }

  const locked = isOrchestrator || isFixedParenModel;
  let lockReason = '';
  if (isOrchestrator) {
    lockReason = '编排模式自动调度推理，请点左侧切规划模型';
  } else if (isFixedParenModel) {
    lockReason = '该模型为固定推理档位';
  }
  const modelBaseName = stripped || coreText || clean;
  return {
    modelBaseName,
    family,
    effort: effort || 'medium',
    effortInferred: !effort,
    locked,
    isOrchestrator,
    lockReason,
  };
}

/**
 * 根据模型信息返回其真实支持的默认推理档位列表：
 * Gemini Neon（含 Gemini 4 Neon）、Gemini Hydrogen 与 Gemini Helium（非编排）原生支持 4 档（低/中/高/极高），其余可调模型为 3 档（低/中/高）。
 * @param {{ modelBaseName?: string, family?: string, effort?: string, isOrchestrator?: boolean }} info
 * @returns {string[]}
 */
export function resolveDefaultModelLevels(info) {
  const key = String(info?.modelBaseName || '').toLowerCase();
  const isFourLevelModel = !info?.isOrchestrator && /\b(?:neon|hydrogen|helium)\b|氖基米|氢基米|氦基米/i.test(key);
  const base = isFourLevelModel ? ['low', 'medium', 'high', 'xhigh'] : ['low', 'medium', 'high'];
  if (info?.effort && !base.includes(info.effort) && EFFORT_ORDER.includes(info.effort)) {
    return [...base, info.effort].sort((a, b) => EFFORT_ORDER.indexOf(a) - EFFORT_ORDER.indexOf(b));
  }
  return base;
}

/**
 * 计算当前档位在 0..100 范围内的归一化比例。
 * @param {ReadonlyArray<string>} levels
 * @param {string} currentLevel
 * @returns {number}
 */
export function resolveSliderRatio(levels, currentLevel) {
  const list = Array.isArray(levels) && levels.length > 0 ? levels : ['low', 'medium', 'high'];
  if (list.length === 1) return 100;
  const idx = list.indexOf(currentLevel);
  const safeIdx = idx >= 0 ? idx : Math.min(list.length - 1, Math.floor(list.length / 2));
  return Math.round((safeIdx / (list.length - 1)) * 1000) / 10;
}

/**
 * 将拖拽/滑扫比例（0..1）精准吸附到最近的可用档位。
 * @param {ReadonlyArray<string>} levels
 * @param {number} ratio
 * @returns {string}
 */
export function resolveEffortFromRatio(levels, ratio) {
  const list = Array.isArray(levels) && levels.length > 0 ? levels : ['low', 'medium', 'high'];
  const clamped = Math.max(0, Math.min(1, Number.isFinite(ratio) ? ratio : 0.5));
  const idx = Math.round(clamped * (list.length - 1));
  return list[Math.max(0, Math.min(list.length - 1, idx))] || list[0];
}

/**
 * 计算滚轮或方向键步进后的下一个档位（不越界循环）。
 * @param {ReadonlyArray<string>} levels
 * @param {string} currentLevel
 * @param {number} delta +1 升档 / -1 降档
 * @returns {string}
 */
export function stepEffortLevel(levels, currentLevel, delta) {
  const list = Array.isArray(levels) && levels.length > 0 ? levels : ['low', 'medium', 'high'];
  const idx = list.indexOf(currentLevel);
  const baseIdx = idx >= 0 ? idx : Math.min(list.length - 1, Math.floor(list.length / 2));
  const nextIdx = Math.max(0, Math.min(list.length - 1, baseIdx + (delta >= 0 ? 1 : -1)));
  return list[nextIdx] || list[baseIdx];
}

/**
 * 计算鼠标相对星盘圆心的极角（-180..0）并映射到最接近的星盘档位。
 * @param {ReadonlyArray<string>} levels
 * @param {number} dx 相对圆心水平偏移
 * @param {number} dy 相对圆心垂直偏移
 * @returns {string}
 */
export function resolveAstrolabeEffortFromPoint(levels, dx, dy) {
  const list = Array.isArray(levels) && levels.length > 0 ? levels : ['low', 'medium', 'high'];
  if (list.length === 1) return list[0];
  let deg = (Math.atan2(dy, dx) * 180) / Math.PI;
  if (deg > 0) deg = dx < 0 ? -180 : 0;
  const startDeg = -152;
  const endDeg = -28;
  const ratio = (deg - startDeg) / (endDeg - startDeg);
  return resolveEffortFromRatio(list, ratio);
}

/**
 * 计算鼠标在经典镜像北斗七星（268×108 归一化坐标系）中离哪颗推理星欧氏距离最近。
 * @param {ReadonlyArray<string>} levels
 * @param {number} x 0..268
 * @param {number} y 0..108
 * @returns {string}
 */
export function resolveConstellationEffortFromPoint(levels, x, y) {
  const list = Array.isArray(levels) && levels.length > 0 ? levels : ['low', 'medium', 'high'];
  const pts = [
    { x: 106, y: 92 },
    { x: 122, y: 66 },
    { x: 162, y: 48 },
    { x: 208, y: 32 },
  ];
  const activePts = list.length <= 3 ? pts.slice(0, list.length) : pts;
  let bestIdx = 0;
  let bestDist = Infinity;
  for (let i = 0; i < Math.min(list.length, activePts.length); i++) {
    const dx = x - activePts[i].x;
    const dy = y - activePts[i].y;
    const d2 = dx * dx + dy * dy;
    if (d2 < bestDist) {
      bestDist = d2;
      bestIdx = i;
    }
  }
  return list[bestIdx] || list[0];
}

/**
 * 在 4 套颠覆性新范式中抽卡：保证绝不抽到与当前重复的范式。
 * @param {string} currentStyle
 * @param {() => number} [rng=Math.random]
 * @returns {'astrolabe-arc'|'gravity-core'|'crystal-array'|'horology-vernier'}
 */
export function pickNextGachaModelStyle(currentStyle, rng = Math.random) {
  const norm = normalizeModelReasoningStyle(currentStyle);
  const pool = GACHA_MODEL_REASONING_POOL.filter((id) => id !== norm);
  const candidates = pool.length > 0 ? pool : GACHA_MODEL_REASONING_POOL;
  const r = Number(typeof rng === 'function' ? rng() : Math.random());
  const idx = Math.max(0, Math.min(candidates.length - 1, Math.floor((Number.isFinite(r) ? r : 0) * candidates.length)));
  return candidates[idx] || 'astrolabe-arc';
}

/**
 * 计算推理弹层（如北斗星穹）相对真实聊天主内容区 convRect 与输入框 compRect 的安全停靠坐标：
 * 1. 优先左停靠（仅当真实聊天区左侧可用宽度 leftSpace >= popW + 16，绝不把左侧会话栏算作空白）；
 * 2. 左侧不足但右侧够宽（rightSpace >= popW + 16）时自动换边停靠输入框右侧；
 * 3. 超窄分屏左右都放不下时，安全停靠输入框上方并严格 clamp 在 [convLeft + 8, convRight - popW - 8]；
 *    若输入框上方存在可见猫娘状态挂件（dockRect），优先水平避让至其对侧（一左一右同一行不遮挡），
 *    仅当极窄分屏同一行放不下时才垂直抬升至猫娘挂件上方。
 * @param {{ compRect: {left:number,top:number,right:number,bottom:number}, convRect?: {left:number,right:number}|null, pillRect?: {left:number}|null, dockRect?: {left:number,top:number,right:number,bottom:number}|null, popW?: number, popH?: number, vh?: number, vw?: number, style?: string }} params
 * @returns {{ left: number, bottom: number, dock: 'left'|'right'|'top' }}
 */
export function computeSliderPopoverLayout(params) {
  const p = params || {};
  const compRect = p.compRect || { left: 0, top: 0, right: 0, bottom: 0 };
  const vw = Number(p.vw) || 1280;
  const vh = Number(p.vh) || 800;
  const popW = Number(p.popW) || 272;
  const popH = Number(p.popH) || 128;
  const convLeft = p.convRect && Number.isFinite(p.convRect.left) ? Math.max(0, p.convRect.left) : 0;
  const convRight = p.convRect && Number.isFinite(p.convRect.right) ? Math.min(vw, p.convRect.right) : vw;
  const leftSpace = compRect.left - convLeft;
  const rightSpace = convRight - compRect.right;
  const extraDrop = p.style === 'gravity-core' ? 14 : 4;
  const sideBottom = Math.max(4, vh - compRect.bottom - extraDrop);

  if (leftSpace >= popW + 16) {
    return {
      left: Math.round(Math.max(convLeft + 8, compRect.left - popW - 12)),
      bottom: Math.round(sideBottom),
      dock: 'left',
    };
  }
  if (rightSpace >= popW + 16) {
    return {
      left: Math.round(Math.min(convRight - popW - 8, compRect.right + 12)),
      bottom: Math.round(sideBottom),
      dock: 'right',
    };
  }
  const minLeft = convLeft + 8;
  const maxLeft = Math.max(minLeft, convRight - popW - 8);
  const baseBottom = Math.max(14, vh - compRect.top + 10);
  const dockRect = p.dockRect;
  const hasVisibleDock = Boolean(
    dockRect &&
    Number.isFinite(dockRect.left) &&
    Number.isFinite(dockRect.right) &&
    Number.isFinite(dockRect.top) &&
    Number.isFinite(dockRect.bottom) &&
    (dockRect.right - dockRect.left) > 20 &&
    (dockRect.bottom - dockRect.top) > 16 &&
    dockRect.bottom >= compRect.top - 48 &&
    dockRect.top <= compRect.bottom
  );

  if (hasVisibleDock) {
    const gap = 10;
    const compMid = (compRect.left + compRect.right) / 2;
    const dockMid = (dockRect.left + dockRect.right) / 2;
    const dockOnRight = dockMid > compMid;
    const rightSlotMin = Math.max(minLeft, dockRect.right + gap);
    const leftSlotMax = Math.min(maxLeft, dockRect.left - popW - gap);
    const canFitRightOfDock = rightSlotMin <= maxLeft;
    const canFitLeftOfDock = leftSlotMax >= minLeft;

    if (!dockOnRight && canFitRightOfDock) {
      const targetLeft = Math.min(maxLeft, Math.max(rightSlotMin, compRect.right - popW));
      return {
        left: Math.round(targetLeft),
        bottom: Math.round(baseBottom),
        dock: 'top',
      };
    }
    if (dockOnRight && canFitLeftOfDock) {
      const targetLeft = Math.max(minLeft, Math.min(leftSlotMax, compRect.left));
      return {
        left: Math.round(targetLeft),
        bottom: Math.round(baseBottom),
        dock: 'top',
      };
    }
    if (canFitRightOfDock) {
      const targetLeft = Math.min(maxLeft, Math.max(rightSlotMin, compRect.right - popW));
      return {
        left: Math.round(targetLeft),
        bottom: Math.round(baseBottom),
        dock: 'top',
      };
    }
    if (canFitLeftOfDock) {
      const targetLeft = Math.max(minLeft, Math.min(leftSlotMax, compRect.left));
      return {
        left: Math.round(targetLeft),
        bottom: Math.round(baseBottom),
        dock: 'top',
      };
    }
    // 极端超窄分屏：同一行左右两侧都放不下，垂直抬升到猫娘挂件正上方并做视口顶部保护
    const maxSafeBottom = Math.max(baseBottom, vh - popH - 12);
    const liftedBottom = Math.min(maxSafeBottom, Math.max(baseBottom, vh - dockRect.top + 8));
    const fallbackLeft = dockOnRight ? compRect.left : Math.max(compRect.left, compRect.right - popW);
    return {
      left: Math.round(Math.max(minLeft, Math.min(maxLeft, fallbackLeft))),
      bottom: Math.round(liftedBottom),
      dock: 'top',
    };
  }

  const anchorLeft = p.pillRect && Number.isFinite(p.pillRect.left) ? p.pillRect.left : compRect.left;
  return {
    left: Math.round(Math.max(minLeft, Math.min(maxLeft, anchorLeft))),
    bottom: Math.round(baseBottom),
    dock: 'top',
  };
}

/**
 * 计算模型选择器浮层相对聊天主区 convRect、输入框 compRect、底栏模型按钮 triggerRect
 * 以及当前可见推理档位器 sliderRect 的安全坐标，确保两者在宽屏/分屏/窄屏下均零重叠、零遮挡。
 * @param {{
 *   compRect?: {left:number,top:number,right:number,bottom:number}|null,
 *   convRect?: {left:number,right:number}|null,
 *   triggerRect?: {left:number,top:number,right:number,bottom:number}|null,
 *   dockRect?: {left:number,top:number,right:number,bottom:number}|null,
 *   sliderRect?: {left:number,top:number,right:number,bottom:number}|null,
 *   sliderDock?: 'left'|'right'|'top'|'',
 *   popW?: number,
 *   popH?: number,
 *   vw?: number,
 *   vh?: number,
 * }} params
 * @returns {{ left: number, bottom: number, avoided: boolean }}
 */
export function computeModelSelectorLayout(params) {
  const p = params || {};
  const vw = Number(p.vw) || 1280;
  const vh = Number(p.vh) || 800;
  const popW = Number(p.popW) || 556;
  const popH = Number(p.popH) || 420;
  const triggerRect = p.triggerRect || p.compRect || { left: 120, top: vh - 60, right: 260, bottom: vh - 24 };
  const compRect = p.compRect || triggerRect;
  const convLeft = p.convRect && Number.isFinite(p.convRect.left) ? Math.max(0, p.convRect.left) : 0;
  const convRight = p.convRect && Number.isFinite(p.convRect.right) ? Math.min(vw, p.convRect.right) : vw;
  const minSafeLeft = Math.max(12, convLeft + 10);
  const maxSafeLeft = Math.max(minSafeLeft, Math.min(vw - popW - 12, convRight - popW - 10));

  // 默认左边缘贴齐输入框左侧，底边严格悬浮在输入框顶边（compRect.top）与触发器顶边较高者之上，绝不砸进输入框
  const anchorTop = Math.min(
    Number.isFinite(Number(triggerRect.top)) ? Number(triggerRect.top) : vh,
    Number.isFinite(Number(compRect.top)) ? Number(compRect.top) : vh,
  );
  let left = Math.max(minSafeLeft, Math.min(maxSafeLeft, compRect.left));
  let bottom = Math.max(16, vh - anchorTop + 12);
  let avoided = false;

  // 若输入栏小猫（#gemineko-cdp-composer-dock）与浮层水平重叠且侵入其高度，自动向上抬升避让
  const dr = p.dockRect;
  const hasVisibleDock = Boolean(
    dr &&
    Number.isFinite(dr.left) &&
    Number.isFinite(dr.right) &&
    Number.isFinite(dr.top) &&
    Number.isFinite(dr.bottom) &&
    (dr.right - dr.left) > 20 &&
    (dr.bottom - dr.top) > 16 &&
    dr.top < anchorTop + 40
  );
  if (hasVisibleDock) {
    const dockOverlapsH = (left < dr.right + 8) && (left + popW > dr.left - 8);
    const popBottomY = vh - bottom;
    if (dockOverlapsH && popBottomY > dr.top - 8) {
      bottom = Math.max(bottom, vh - dr.top + 10);
      avoided = true;
    }
  }

  const sr = p.sliderRect;
  const hasVisibleSlider = Boolean(
    sr &&
    Number.isFinite(sr.left) &&
    Number.isFinite(sr.right) &&
    Number.isFinite(sr.top) &&
    Number.isFinite(sr.bottom) &&
    (sr.right - sr.left) > 20 &&
    (sr.bottom - sr.top) > 16
  );

  if (hasVisibleSlider) {
    const gap = 12;
    const dock = p.sliderDock || '';
    const overlapsHorizontally = (l) => (l < sr.right + 4) && (l + popW > sr.left - 4);
    const overlapsVertically = (b) => {
      const popBottomY = vh - b;
      const popTopY = popBottomY - popH;
      return popBottomY > sr.top - 4 && popTopY < sr.bottom + 4;
    };

    if (dock === 'left') {
      const avoidLeft = sr.right + gap;
      if (left < avoidLeft) {
        const pushed = Math.min(maxSafeLeft, avoidLeft);
        if (pushed !== left) {
          left = pushed;
          avoided = true;
        }
      }
      if (overlapsHorizontally(left) && overlapsVertically(bottom)) {
        bottom = Math.max(bottom, vh - sr.top + gap);
        avoided = true;
      }
    } else if (dock === 'right') {
      const avoidMaxLeft = sr.left - popW - gap;
      if (left > avoidMaxLeft) {
        const pulled = Math.max(minSafeLeft, avoidMaxLeft);
        if (pulled !== left) {
          left = pulled;
          avoided = true;
        }
      }
      if (overlapsHorizontally(left) && overlapsVertically(bottom)) {
        bottom = Math.max(bottom, vh - sr.top + gap);
        avoided = true;
      }
    } else if (dock === 'top') {
      // 超窄分屏推理档位器停靠输入框上方：优先水平错开，放不下则自动抬升至档位器正上方
      if (overlapsHorizontally(left) && overlapsVertically(bottom)) {
        const rightCandidate = sr.right + gap;
        const leftCandidate = sr.left - popW - gap;
        if (rightCandidate <= maxSafeLeft) {
          left = rightCandidate;
          avoided = true;
        } else if (leftCandidate >= minSafeLeft) {
          left = leftCandidate;
          avoided = true;
        } else {
          bottom = Math.max(bottom, vh - sr.top + gap);
          avoided = true;
        }
      }
    } else if (overlapsHorizontally(left) && overlapsVertically(bottom)) {
      const rightCandidate = sr.right + gap;
      const leftCandidate = sr.left - popW - gap;
      if (rightCandidate <= maxSafeLeft) {
        left = rightCandidate;
        avoided = true;
      } else if (leftCandidate >= minSafeLeft) {
        left = leftCandidate;
        avoided = true;
      } else {
        bottom = Math.max(bottom, vh - sr.top + gap);
        avoided = true;
      }
    }
  }

  // 防止极端矮屏导致弹窗顶部越出视口上缘
  const maxSafeBottom = Math.max(16, vh - Math.min(popH, vh - 24) - 12);
  if (bottom > maxSafeBottom) {
    bottom = maxSafeBottom;
  }

  return {
    left: Math.round(left),
    bottom: Math.round(bottom),
    avoided,
  };
}

/**
 * 探测当前主窗口的有效明暗配色方案（'dark' | 'light'）：
 * 优先遵循 Gemineko 主题写入的 html[data-gk-scheme]，其次回退宿主 body/html 主题类名与 data-theme，
 * 最后回落 colorScheme 与系统 prefers-color-scheme，保证主题关闭或动态切色时也能精准自适配。
 * @param {{ rootEl?: any, bodyEl?: any, matchMedia?: ((q: string) => { matches?: boolean }) | null }} [env]
 * @returns {'dark' | 'light'}
 */
export function detectReasoningColorScheme(env) {
  const ctxEnv = env || {};
  const rootEl = ctxEnv.rootEl || (typeof document !== 'undefined' ? document.documentElement : null);
  const bodyEl = ctxEnv.bodyEl || (typeof document !== 'undefined' ? document.body : null);
  const gkScheme = String(rootEl?.getAttribute?.('data-gk-scheme') || '').toLowerCase();
  if (gkScheme === 'dark' || gkScheme === 'light') return gkScheme;

  const bodyTheme = String(bodyEl?.getAttribute?.('data-theme') || '').toLowerCase();
  if (bodyTheme === 'dark' || bodyTheme === 'light') return bodyTheme;
  if (bodyEl?.classList?.contains?.('theme-dark') || bodyEl?.classList?.contains?.('dark')) return 'dark';
  if (bodyEl?.classList?.contains?.('theme-light') || bodyEl?.classList?.contains?.('light')) return 'light';

  const rootTheme = String(rootEl?.getAttribute?.('data-theme') || '').toLowerCase();
  if (rootTheme === 'dark' || rootTheme === 'light') return rootTheme;
  if (rootEl?.classList?.contains?.('theme-dark') || rootEl?.classList?.contains?.('dark')) return 'dark';
  if (rootEl?.classList?.contains?.('theme-light') || rootEl?.classList?.contains?.('light')) return 'light';

  const cs = String(rootEl?.style?.colorScheme || '').toLowerCase();
  if (cs.includes('dark') && !cs.includes('light')) return 'dark';
  if (cs.includes('light') && !cs.includes('dark')) return 'light';

  const mm = typeof ctxEnv.matchMedia === 'function'
    ? ctxEnv.matchMedia
    : (typeof window !== 'undefined' && typeof window.matchMedia === 'function' ? window.matchMedia.bind(window) : null);
  if (mm) {
    try {
      const darkRes = mm('(prefers-color-scheme: dark)');
      if (darkRes && typeof darkRes.matches === 'boolean') {
        return darkRes.matches ? 'dark' : 'light';
      }
      if (mm('(prefers-color-scheme: light)')?.matches) return 'light';
    } catch {}
  }
  return 'dark';
}

/** 模型选择器单控件包内置 9 套高保真形态（含 5 套无容器形态）+ 原生回退 */
export const MODEL_SELECTOR_RENDERER_META = Object.freeze([
  { id: 'constellation-tree', packId: 'official-ms-constellation-tree', icon: '✶', label: '星座跃迁光树', short: '星光树', frameless: true },
  { id: 'celestial-arc', packId: 'official-ms-celestial-arc', icon: '⌒', label: '星穹光弧扇', short: '光弧扇', frameless: true },
  { id: 'floating-silk', packId: 'official-ms-floating-silk', icon: '〰', label: '悬浮光丝阶梯', short: '光丝梯', frameless: true },
  { id: 'orbital-halo', packId: 'official-ms-orbital-halo', icon: '◎', label: '环轨星穹舞台', short: '环轨台', frameless: true },
  { id: 'aurora-stream', packId: 'official-ms-aurora-stream', icon: '≈', label: '横向极光光羽带', short: '极光带', frameless: true },
  { id: 'character-roster', packId: 'official-ms-character-roster', icon: '🐾', label: '猫娘点将编队台', short: '点将台' },
  { id: 'element-matrix', packId: 'official-ms-element-matrix', icon: '◈', label: '星穹元素晶格舱', short: '元素舱' },
  { id: 'galaxy-map', packId: 'official-ms-galaxy-map', icon: '✦', label: '宇宙星系跃迁图', short: '星系图' },
  { id: 'prism-fan', packId: 'official-ms-prism-fan', icon: '🃏', label: '棱镜光卡扇', short: '光卡扇' },
  { id: 'native', packId: 'native', icon: '↺', label: '原版原生列表', short: '原生' },
]);

/**
 * 规范化模型选择器控件包渲染形态 ID（兼容官方包 ID 与直接渲染器名）。
 * @param {string} raw
 * @returns {'character-roster'|'element-matrix'|'galaxy-map'|'prism-fan'|'celestial-arc'|'constellation-tree'|'floating-silk'|'orbital-halo'|'aurora-stream'|'custom-css'|'native'}
 */
export function normalizeModelSelectorRenderer(raw) {
  const s = String(raw || '').trim().toLowerCase();
  const map = {
    'official-ms-character-roster': 'character-roster',
    'character-roster': 'character-roster',
    'official-ms-element-matrix': 'element-matrix',
    'element-matrix': 'element-matrix',
    'official-ms-galaxy-map': 'galaxy-map',
    'galaxy-map': 'galaxy-map',
    'official-ms-prism-fan': 'prism-fan',
    'prism-fan': 'prism-fan',
    'official-ms-celestial-arc': 'celestial-arc',
    'celestial-arc': 'celestial-arc',
    'official-ms-constellation-tree': 'constellation-tree',
    'constellation-tree': 'constellation-tree',
    'official-ms-floating-silk': 'floating-silk',
    'floating-silk': 'floating-silk',
    'official-ms-orbital-halo': 'orbital-halo',
    'orbital-halo': 'orbital-halo',
    'official-ms-aurora-stream': 'aurora-stream',
    'aurora-stream': 'aurora-stream',
    'custom-css': 'custom-css',
    native: 'native',
  };
  return map[s] || 'constellation-tree';
}

/**
 * 构造模型选择器猫娘立绘 URL（规范化端口后缀，强制使用 Sidecar 支持的有效档位 384/512/1024，避免无效 q=256 回退 5MB 原图）。
 * @param {string} serverOrigin
 * @param {string} spriteFile
 * @param {'384'|'512'|'1024'|string} [quality='384']
 * @returns {string}
 */
export function resolveModelSpriteUrl(serverOrigin, spriteFile, quality = '384') {
  const origin = String(serverOrigin || '').trim().replace(/\/+$/, '');
  const file = String(spriteFile || '').trim().replace(/^\/+/, '');
  if (!origin || !file) return '';
  const qStr = String(quality || '384').trim();
  const q = (qStr === '384' || qStr === '512' || qStr === '1024') ? qStr : '384';
  return `${origin}/gemineko-sprites/${file}?q=${q}`;
}

/**
 * 在原生模型菜单行列表中精准匹配目标模型条目：
 * 1. 优先读取 Antigravity 原生 [data-model-base] 属性（完全不受汉化/徽章/上新标签拼接干扰）；
 * 2. 其次按规范化基名、短名、家族唯一项多级回退匹配，且严格隔离编排总管行与普通模型行。
 * @param {Array<{ el?: any, dataModelBase?: string, text?: string }>} rows
 * @param {{ baseName?: string, rawName?: string, short?: string, family?: string, isOrchestrator?: boolean }} targetItem
 * @returns {any|null}
 */
export function matchNativeModelRow(rows, targetItem) {
  if (!Array.isArray(rows) || rows.length === 0 || !targetItem) return null;
  const norm = (v) => String(v || '').replace(/\s+/g, ' ').trim().toLowerCase();
  const wantBase = norm(targetItem.baseName);
  const wantRaw = norm(targetItem.rawName);
  const wantShort = norm(targetItem.short);
  const wantFam = norm(targetItem.family);
  const isOrch = Boolean(targetItem.isOrchestrator || wantFam === 'orchestrator');

  const entries = rows.map((r) => {
    const rawEl = r && r.el ? r.el : r;
    const baseAttr = typeof r?.dataModelBase === 'string'
      ? r.dataModelBase
      : String(
          rawEl?.getAttribute?.('data-model-label') ||
          rawEl?.querySelector?.('[data-model-label]')?.getAttribute?.('data-model-label') ||
          rawEl?.querySelector?.('[data-testid="model-selector-row-label"]')?.textContent ||
          rawEl?.getAttribute?.('data-model-base') ||
          rawEl?.querySelector?.('[data-model-base]')?.getAttribute?.('data-model-base') ||
          ''
        );
    const txt = typeof r?.text === 'string'
      ? r.text
      : String(rawEl?.textContent || '').replace(/\s+/g, ' ').trim();
    return {
      raw: rawEl,
      baseLow: norm(baseAttr),
      txtLow: norm(txt),
      fam: classifyModelFamily(baseAttr || txt),
    };
  });

  if (isOrch) {
    const orchRows = entries.filter((e) => e.fam === 'orchestrator' || /(?:orchestrator|总管编排|编排模式|编排器|协调器)/i.test(e.txtLow));
    if (orchRows.length === 0) return null;
    if (orchRows.length > 1) {
      if (wantBase || wantRaw) {
        const exactOrch = orchRows.find((e) => e.baseLow && (e.baseLow === wantBase || (wantRaw && e.baseLow === wantRaw)));
        if (exactOrch) return exactOrch.raw;
      }
      if (wantBase) {
        const incOrch = orchRows.find((e) => (e.baseLow && (e.baseLow.includes(wantBase) || wantBase.includes(e.baseLow))) || e.txtLow.includes(wantBase));
        if (incOrch) return incOrch.raw;
      }
      if (wantRaw && wantRaw !== wantBase) {
        const incRawOrch = orchRows.find((e) => (e.baseLow && (e.baseLow.includes(wantRaw) || wantRaw.includes(e.baseLow))) || e.txtLow.includes(wantRaw));
        if (incRawOrch) return incRawOrch.raw;
      }
      const variantMatch = `${wantBase} ${wantRaw} ${wantShort}`.match(/\b(neon|carbon|helium|hydrogen)\b/i);
      if (variantMatch) {
        const vLow = variantMatch[1].toLowerCase();
        const varHit = orchRows.find((e) => e.baseLow.includes(vLow) || e.txtLow.includes(vLow));
        if (varHit) return varHit.raw;
      }
    }
    return orchRows[0].raw;
  }

  const nonOrch = entries.filter((e) => e.fam !== 'orchestrator');
  if (nonOrch.length === 0) return null;

  // 1. 精确命中 [data-model-base]
  if (wantBase || wantRaw) {
    const exactBase = nonOrch.find((e) => e.baseLow && (e.baseLow === wantBase || (wantRaw && e.baseLow === wantRaw)));
    if (exactBase) return exactBase.raw;
  }
  // 2. 包含命中 [data-model-base] 或文本
  if (wantBase) {
    const incBase = nonOrch.find((e) => (e.baseLow && (e.baseLow.includes(wantBase) || wantBase.includes(e.baseLow))) || e.txtLow.includes(wantBase));
    if (incBase) return incBase.raw;
  }
  if (wantRaw && wantRaw !== wantBase) {
    const incRaw = nonOrch.find((e) => (e.baseLow && (e.baseLow.includes(wantRaw) || wantRaw.includes(e.baseLow))) || e.txtLow.includes(wantRaw));
    if (incRaw) return incRaw.raw;
  }
  // 3. 短名命中（如 opus 5.5 / sonnet 5.5 / carbon / hydrogen / 3.8 flash / gpt-oss）
  if (wantShort && wantShort.length >= 2) {
    const incShort = nonOrch.find((e) => (e.baseLow && e.baseLow.includes(wantShort)) || e.txtLow.includes(wantShort));
    if (incShort) return incShort.raw;
  }
  // 4. 同家族唯一无歧义回退
  if (wantFam) {
    const famHits = nonOrch.filter((e) => e.fam === wantFam);
    if (famHits.length === 1) return famHits[0].raw;
  }
  return null;
}

/**
 * 构建注入到 Antigravity 主窗口的「4 版反胶囊化推理新范式 × 4 套模型选择器控件包 × 同步变形触发器 × 模型菜单 × 思考卡」自包含运行时脚本。
 * @returns {string}
 */
export function buildHostModelReasoningRuntimeSnippet() {
  const metaJson = JSON.stringify(MODEL_REASONING_STYLE_META);
  const msMetaJson = JSON.stringify(MODEL_SELECTOR_RENDERER_META);
  const poolJson = JSON.stringify(GACHA_MODEL_REASONING_POOL);
  const aliasJson = JSON.stringify(LEGACY_MODEL_STYLE_ALIASES);
  const orderJson = JSON.stringify(EFFORT_ORDER);
  const starGemDataUriJson = JSON.stringify(loadReasoningStarGemDataUri());
  const brandLogoDataUriJson = JSON.stringify(loadBrandLogoDataUri());
  const normalizeStyleCode = normalizeModelReasoningStyle.toString();
  const normalizeMsRendererCode = normalizeModelSelectorRenderer.toString();
  const resolveModelSpriteUrlCode = resolveModelSpriteUrl.toString();
  const matchNativeModelRowCode = matchNativeModelRow.toString();
  const classifyFamilyCode = classifyModelFamily.toString();
  const classifyEffortCode = classifyEffortLevel.toString();
  const classifyTagCode = classifyModelStatusTag.toString();
  const formatEffortCode = formatEffortLabel.toString();
  const parseTriggerCode = parseModelTriggerInfo.toString();
  const resolveDefaultLevelsCode = resolveDefaultModelLevels.toString();
  const resolveRatioCode = resolveSliderRatio.toString();
  const resolveEffortCode = resolveEffortFromRatio.toString();
  const resolveAstrolabeCode = resolveAstrolabeEffortFromPoint.toString();
  const resolveConstellationCode = resolveConstellationEffortFromPoint.toString();
  const stepEffortCode = stepEffortLevel.toString();
  const pickNextCode = pickNextGachaModelStyle.toString();
  const computeLayoutCode = computeSliderPopoverLayout.toString();
  const computeMsLayoutCode = computeModelSelectorLayout.toString();
  const detectSchemeCode = detectReasoningColorScheme.toString();

  return `
function initHostModelReasoningEngine(options) {
  const ctx = options || {};
  const INSTANCE_ID = 'mr-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);
  const STYLE_ID = 'gemineko-host-model-reasoning-style';
  const STYLE_VER = '0.9.20-frameless-arc-orbital-distinct';
  const LOCAL_STYLE_KEY = 'gemineko_model_reasoning_style_v2';
  const LOCAL_ALWAYS_ON_KEY = 'gemineko_model_reasoning_always_on_v1';
  const LOCAL_MS_RENDERER_KEY = 'gemineko_model_selector_renderer_v1';
  const PILL_TRIGGER_ID = 'gemineko-reasoning-pill-trigger';
  const SLIDER_POP_ID = 'gemineko-reasoning-slider-pop';
  const MODEL_POP_ID = 'gemineko-model-selector-pop';
  const USAGE_METER_CLASS = 'gk-mr-usage-meter';
  const STYLE_META = ${metaJson};
  const MS_RENDERER_META = ${msMetaJson};
  const FRAMELESS_MS_RENDERERS = new Set(['celestial-arc', 'constellation-tree', 'floating-silk', 'orbital-halo', 'aurora-stream']);
  const GACHA_MODEL_REASONING_POOL = ${poolJson};
  const LEGACY_MODEL_STYLE_ALIASES = ${aliasJson};
  const EFFORT_ORDER = ${orderJson};
  const STAR_GEM_INLINE_URI = ${starGemDataUriJson};
  const BRAND_LOGO_INLINE_URI = ${brandLogoDataUriJson};
  const STYLE_META_MAP = Object.fromEntries(STYLE_META.map((m) => [m.id, m]));
  const VALID_STYLES = new Set(STYLE_META.map((m) => m.id));

  ${normalizeStyleCode}
  ${normalizeMsRendererCode}
  ${resolveModelSpriteUrlCode}
  ${matchNativeModelRowCode}
  ${classifyFamilyCode}
  ${classifyEffortCode}
  ${classifyTagCode}
  ${formatEffortCode}
  ${parseTriggerCode}
  ${resolveDefaultLevelsCode}
  ${resolveRatioCode}
  ${resolveEffortCode}
  ${resolveAstrolabeCode}
  ${resolveConstellationCode}
  ${stepEffortCode}
  ${pickNextCode}
  ${computeLayoutCode}
  ${computeMsLayoutCode}
  ${detectSchemeCode}

  let cfg = ctx.initialConfig && typeof ctx.initialConfig === 'object' ? { ...ctx.initialConfig } : {};
  let stopped = false;
  let observer = null;
  let schemeObserver = null;
  let schemeMedia = null;
  let onSchemeMediaChange = null;
  let currentScheme = 'dark';
  let layoutRo = null;
  let layoutRoRaf = 0;
  let roObservedConv = null;
  let roObservedComp = null;
  let roObservedDock = null;
  let roObservedTrigger = null;
  let geomCacheDirty = true;
  let cachedGeom = {
    triggerEl: null,
    composerEl: null,
    convEl: null,
    dockEl: null,
    pillEl: null,
    compRect: null,
    convRect: null,
    dockRect: null,
    pillRect: null,
    popW: 272,
    popH: 128,
    vw: 1280,
    vh: 800,
  };
  let boundTriggerEl = null;
  let scanRaf = null;
  let scanTimer = null;
  let pendingMenuScan = true;
  let nativeMenuQueue = Promise.resolve();
  let nativeMenuBusy = false;
  let gachaToastTimer = null;
  let hoverCloseTimer = null;
  let wheelAutoCloseTimer = null;
  let lastWheelAt = 0;
  let sliderPopOpen = false;
  let sliderPinned = false;
  let sliderAutoOpenedByModelPop = false;
  let sliderCloseAfterPickUntil = 0;
  let alwaysOnLocalWriteUntil = 0;
  let scrubbing = false;
  let hoveredEffort = '';
  let previewEffort = '';
  let switchingEffort = false;
  let silentSwitchFuse = null;
  let lastPopoverLayoutSig = '';
  let modelPopOpen = false;
  let modelPopPinned = false;
  let modelHoverCloseTimer = null;
  let modelCloseAfterPickUntil = 0;
  let bypassNativeTriggerClick = false;
  let nativeFallbackBypass = false;
  let nativeFallbackBypassUntil = 0;
  let nativeFallbackFailCount = 0;
  const NATIVE_FALLBACK_BYPASS_COOLDOWN_MS = 8000;
  const NATIVE_FALLBACK_MAX_FAILS = 3;
  let harvestingModels = false;
  let hoveredModelKey = '';
  let resonanceModelInfo = null;
  let msShowLeaving = false;
  let msFanIndex = 1;
  let msOrbitalIndex = 1;
  let cachedNativeModels = [];
  let cachedOrchestratorOptions = [];
  let cachedApiKeyMode = false;
  let lastHarvestAt = 0;
  const modelEffortCache = new Map();
  let lastTriggerInfo = {
    modelBaseName: 'Gemini 4 Neon',
    family: 'neon',
    effort: 'high',
    locked: false,
    isOrchestrator: false,
    lockReason: '',
  };

  function resolveLiveServerOrigin() {
    try {
      const live = typeof window !== 'undefined' ? String(window.__GEMINEKO_HOST_SERVER__ || '').trim() : '';
      if (live) return live.replace(/\\/+$/, '');
    } catch {}
    return String(ctx.server || '').trim().replace(/\\/+$/, '');
  }

  function getStarGemSrc() {
    // 优先使用 Sidecar 轻量静态资源 URL，避免将 ~80KB base64 内嵌进全局 <style> 引发解析膨胀；离线/无 Sidecar 时无缝回落内联 Data URI
    const origin = resolveLiveServerOrigin();
    if (origin) return origin + '/gemineko-sprites/reasoning-star-gem.png?v=0.9.7';
    if (STAR_GEM_INLINE_URI) return STAR_GEM_INLINE_URI;
    return '';
  }

  function getBrandLogoSrc() {
    const passed = typeof ctx.logo === 'string' ? ctx.logo.trim() : '';
    if (passed) return passed;
    if (BRAND_LOGO_INLINE_URI) return BRAND_LOGO_INLINE_URI;
    return getStarGemSrc();
  }

  function attachGemFallback(container) {
    if (!container || !STAR_GEM_INLINE_URI || container.dataset?.gkGemFallbackBound === '1') return;
    if (container.dataset) container.dataset.gkGemFallbackBound = '1';
    container.addEventListener('error', (ev) => {
      const img = ev?.target;
      if (img && img.tagName === 'IMG' && img.dataset?.gkGemFb !== '1' && img.src !== STAR_GEM_INLINE_URI) {
        if (img.dataset) img.dataset.gkGemFb = '1';
        img.src = STAR_GEM_INLINE_URI;
      }
    }, true);
  }

  function readLocalStylePref() {
    try {
      const saved = localStorage.getItem(LOCAL_STYLE_KEY);
      if (saved && VALID_STYLES.has(saved)) return saved;
    } catch {}
    return '';
  }

  function writeLocalStylePref(styleId) {
    try {
      if (styleId && VALID_STYLES.has(styleId)) localStorage.setItem(LOCAL_STYLE_KEY, styleId);
    } catch {}
  }

  function readLocalAlwaysOnPref() {
    try {
      const saved = localStorage.getItem(LOCAL_ALWAYS_ON_KEY);
      if (saved === '1' || saved === 'true') return true;
      if (saved === '0' || saved === 'false') return false;
    } catch {}
    return null;
  }

  function writeLocalAlwaysOnPref(flag) {
    try {
      localStorage.setItem(LOCAL_ALWAYS_ON_KEY, flag ? '1' : '0');
    } catch {}
  }

  function resolveAlwaysOn() {
    if (cfg && cfg.enabled === false) return false;
    if (resolveStyle() === 'native') return false;
    if (typeof cfg?.modelReasoningAlwaysOn === 'boolean') {
      return cfg.modelReasoningAlwaysOn;
    }
    return readLocalAlwaysOnPref() === true;
  }

  function resolveStyle() {
    if (cfg && cfg.enabled === false) return 'native';
    const rcPack = cfg?.activeWidgetPacks?.['reasoning-control'];
    if (rcPack && typeof rcPack === 'object' && (rcPack.id === 'native' || rcPack.renderer === 'native')) {
      return 'native';
    }
    const rcSlot = String(cfg?.widgetSlots?.['reasoning-control'] || '').trim().toLowerCase();
    if (rcSlot === 'native') return 'native';
    const local = readLocalStylePref();
    const rawCfg = String(cfg?.modelReasoningStyle || '');
    // 若服务端传入明确的新时代枚举值则遵循配置；若旧 Sidecar 传空值或历史别名，优先保留用户通过快切保存的 localStorage 样式防止弹回老默认
    if (rawCfg && VALID_STYLES.has(rawCfg)) {
      if (local && local !== rawCfg && rawCfg === 'constellation' && !cfg.__explicitModelStyle) {
        return local;
      }
      return rawCfg;
    }
    if (local) return local;
    return normalizeModelReasoningStyle(rawCfg || 'constellation');
  }

  function clearNativeMenuHideAttrs() {
    const root = typeof document !== 'undefined' ? document.documentElement : null;
    if (root) {
      root.removeAttribute('data-gk-mr-silent-switch');
      root.removeAttribute('data-gk-ms-open');
    }
  }

  function clearNativeFallbackBypass() {
    nativeFallbackBypass = false;
    nativeFallbackBypassUntil = 0;
    nativeFallbackFailCount = 0;
  }

  function triggerNativeFallbackBypass() {
    nativeFallbackFailCount += 1;
    nativeFallbackBypass = true;
    if (nativeFallbackFailCount >= NATIVE_FALLBACK_MAX_FAILS) {
      nativeFallbackBypassUntil = Infinity;
      if (nativeFallbackFailCount === NATIVE_FALLBACK_MAX_FAILS && typeof ctx.showSpeechBubble === 'function') {
        const zh = isZhUi();
        ctx.showSpeechBubble(
          zh
            ? '原生模型菜单连续适配失败，本会话已自动回退原生选择器（重新应用配置后可恢复）'
            : 'Native model menu fallback locked for this session after repeated failures (re-apply config to retry)',
          3600,
        );
      }
    } else {
      const backoffMs = NATIVE_FALLBACK_BYPASS_COOLDOWN_MS * (2 ** (nativeFallbackFailCount - 1));
      nativeFallbackBypassUntil = Date.now() + backoffMs;
    }
    clearNativeMenuHideAttrs();
    if (modelPopOpen) {
      try { closeModelSelectorPopover({ cooldown: false }); } catch {}
      clearNativeMenuHideAttrs();
    }
    if (sliderPopOpen && (!resolveAlwaysOn() || !Number.isFinite(nativeFallbackBypassUntil))) {
      try { closeSliderPopover(); } catch {}
    }
  }

  function isNativeFallbackBypassActive() {
    if (!nativeFallbackBypass) return false;
    if (Number.isFinite(nativeFallbackBypassUntil) && nativeFallbackBypassUntil > 0 && Date.now() >= nativeFallbackBypassUntil) {
      // 冷却到期仅解除当前放行态，保留连续失败计数以便持续不兼容时指数退避并在达阈值后锁定本会话
      nativeFallbackBypass = false;
      nativeFallbackBypassUntil = 0;
      return false;
    }
    return true;
  }

  function shouldBypassToNativeTrigger() {
    if (isNativeFallbackBypassActive()) return true;
    const renderer = resolveModelSelectorRenderer();
    if (renderer === 'native' || renderer === 'custom-css') return true;
    if (resolveStyle() === 'native') return true;
    return false;
  }

  function isZhUi() {
    const mode = String(cfg?.i18n?.mode || 'auto');
    if (mode === 'off') return false;
    if (mode === 'neko-zh' || mode === 'zh') return true;
    try {
      const eff = window.__GEMINEKO_I18N_API__?.resolveEffectiveStyle?.();
      if (eff === 'off') return false;
      if (eff === 'zh' || eff === 'neko-zh') return true;
    } catch {}
    const docLang = String(document.documentElement?.getAttribute?.('lang') || '').toLowerCase();
    if (docLang.startsWith('zh')) return true;
    const navLang = String((navigator && (navigator.language || (navigator.languages && navigator.languages[0]))) || '').toLowerCase();
    return navLang.startsWith('zh') || /[\\u4e00-\\u9fff]/.test(String(document.querySelector('[data-testid="model-selector-trigger"], [data-testid="settings-button"], [data-testid="new-conversation-button"]')?.textContent || ''));
  }

  function isNekoZh() {
    const mode = String(cfg?.i18n?.mode || 'auto');
    if (mode === 'off' || mode === 'zh') return false;
    if (mode === 'neko-zh') return true;
    const autoStyle = String(cfg?.i18n?.autoChineseStyle || cfg?.i18n?.autoStyle || 'neko-zh');
    return autoStyle === 'neko-zh' && isZhUi();
  }

  function setAttrIfChanged(el, name, value) {
    if (!el || typeof el.setAttribute !== 'function') return;
    const next = value === null || value === undefined || value === '' ? null : String(value);
    const prev = el.getAttribute(name);
    if (next === null) {
      if (prev !== null) el.removeAttribute(name);
    } else if (prev !== next) {
      el.setAttribute(name, next);
    }
  }

  function resolveColorScheme() {
    return detectReasoningColorScheme({
      rootEl: typeof document !== 'undefined' ? document.documentElement : null,
      bodyEl: typeof document !== 'undefined' ? document.body : null,
      matchMedia: typeof window !== 'undefined' && typeof window.matchMedia === 'function' ? window.matchMedia.bind(window) : null,
    });
  }

  function syncColorScheme(forceRender = false) {
    if (stopped) return currentScheme;
    const next = resolveColorScheme();
    const changed = next !== currentScheme;
    currentScheme = next;
    const pill = document.getElementById(PILL_TRIGGER_ID);
    const pop = document.getElementById(SLIDER_POP_ID);
    const msPop = document.getElementById(MODEL_POP_ID);
    if (pill) setAttrIfChanged(pill, 'data-gk-mr-scheme', next);
    if (pop) setAttrIfChanged(pop, 'data-gk-mr-scheme', next);
    if (msPop) setAttrIfChanged(msPop, 'data-gk-mr-scheme', next);
    if ((changed || forceRender) && resolveStyle() !== 'native') {
      const trigger = document.querySelector('[data-testid="model-selector-trigger"]');
      if (trigger) ensureBottomReasoningTrigger(trigger, lastTriggerInfo);
      if (sliderPopOpen || resolveAlwaysOn()) {
        renderParadigmPopoverContent(false);
      }
      if (modelPopOpen) {
        renderModelSelectorContent();
      }
    }
    return next;
  }

  function getAvailableLevelsForModel(info) {
    const key = String(info?.modelBaseName || '').toLowerCase();
    const cached = modelEffortCache.get(key);
    if (Array.isArray(cached) && cached.length >= 2) {
      if (info?.effort && !cached.includes(info.effort)) {
        return [...new Set([...cached, info.effort])].sort((a, b) => EFFORT_ORDER.indexOf(a) - EFFORT_ORDER.indexOf(b));
      }
      return cached;
    }
    return resolveDefaultModelLevels(info);
  }

  function buildCss() {
    const gemUrl = getStarGemSrc();
    const gemBgDecl = gemUrl ? \`url("\${gemUrl}")\` : 'none';
    return \`
/* =====================================================================
 * Gemineko Hive · 反胶囊化下一代推理交互（4 版空间范式大抽卡）
 * ===================================================================== */

@keyframes gkMrPrismFlow {
  0%, 100% { opacity: 0.80; }
  50% { opacity: 1; }
}
@keyframes gkMrStarTwinkle {
  0%, 100% { transform: translate(-50%, -50%) scale(0.94); opacity: 0.68; }
  30% { transform: translate(-50%, -50%) scale(1.12); opacity: 1; }
  56% { transform: translate(-50%, -50%) scale(0.98); opacity: 0.78; }
  78% { transform: translate(-50%, -50%) scale(1.06); opacity: 0.92; }
}
@keyframes gkMrRingSpin {
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
}
@keyframes gkMrThinkingSweep {
  0% { transform: translateX(-120%); }
  100% { transform: translateX(240%); }
}
@keyframes gkMrGachaPop {
  0% { transform: scale(0.84) rotate(-14deg); }
  55% { transform: scale(1.16) rotate(8deg); }
  100% { transform: scale(1) rotate(0deg); }
}
@keyframes gkMrMagWave {
  0% { transform: translate(-50%, -50%) scale(0.42); opacity: 0.92; }
  100% { transform: translate(-50%, -50%) scale(2.15); opacity: 0; }
}
@keyframes gkMrVernierScan {
  0% { opacity: 0.95; transform: scaleY(1.18); }
  100% { opacity: 0; transform: scaleY(1); }
}
@keyframes gkMrGemFloat {
  0%, 100% { transform: translateY(0px); }
  50% { transform: translateY(-2px); }
}
@keyframes gkMrStarBreathe {
  0%, 100% { transform: scale(0.94); opacity: 0.66; }
  30% { transform: scale(1.07); opacity: 1; }
  56% { transform: scale(0.97); opacity: 0.76; }
  76% { transform: scale(1.04); opacity: 0.94; }
}
@keyframes gkMrStarDimTwinkle {
  0%, 100% { transform: scale(0.94); opacity: 0.54; }
  34% { transform: scale(1.05); opacity: 0.96; }
  62% { transform: scale(0.97); opacity: 0.64; }
}
@keyframes gkMrStarActivePulse {
  0%, 100% { transform: scale(0.95); opacity: 0.74; }
  28% { transform: scale(1.09); opacity: 1; }
  54% { transform: scale(0.98); opacity: 0.82; }
  76% { transform: scale(1.05); opacity: 0.96; }
}
@keyframes gkMrStarHaloBlink {
  0%, 100% { transform: translate(-50%, -50%) scale(0.82); opacity: 0.16; }
  30% { transform: translate(-50%, -50%) scale(1.18); opacity: 0.62; }
  56% { transform: translate(-50%, -50%) scale(0.90); opacity: 0.26; }
  76% { transform: translate(-50%, -50%) scale(1.08); opacity: 0.48; }
}
@keyframes gkMrFocusRingBreathe {
  0%, 100% { transform: translate(-50%, -50%) scale(0.94); opacity: 0.34; }
  34% { transform: translate(-50%, -50%) scale(1.12); opacity: 0.84; }
  66% { transform: translate(-50%, -50%) scale(0.99); opacity: 0.50; }
}
@keyframes gkMrDormantGemBreathe {
  0%, 100% { transform: scale(0.97); opacity: 0.88; }
  32% { transform: scale(1.04); opacity: 1; }
  60% { transform: scale(0.99); opacity: 0.93; }
}
@keyframes gkMrAscendedGemTwinkle {
  0%, 100% { transform: translateY(0px) scale(0.98); opacity: 0.92; }
  30% { transform: translateY(-1.8px) scale(1.06); opacity: 1; }
  60% { transform: translateY(-0.6px) scale(1.01); opacity: 0.96; }
}
@keyframes gkMrCrossFlareX {
  0%, 100% { transform: translate(-50%, -50%) scaleX(0.84); opacity: 0.62; }
  30% { transform: translate(-50%, -50%) scaleX(1.08); opacity: 1; }
  60% { transform: translate(-50%, -50%) scaleX(0.92); opacity: 0.76; }
}
@keyframes gkMrCrossFlareY {
  0%, 100% { transform: translate(-50%, -50%) scaleY(0.84); opacity: 0.62; }
  30% { transform: translate(-50%, -50%) scaleY(1.08); opacity: 1; }
  60% { transform: translate(-50%, -50%) scaleY(0.92); opacity: 0.76; }
}
@keyframes gkMrAmbStarTwinkle {
  0%, 100% { transform: scale(0.90); opacity: 0.56; }
  32% { transform: scale(1.10); opacity: 1; }
  60% { transform: scale(0.95); opacity: 0.68; }
}
@keyframes gkMrAmbSparkTwinkle {
  0%, 100% { transform: scale(0.62); opacity: 0.08; }
  32% { transform: scale(1.04); opacity: 0.74; }
  60% { transform: scale(0.74); opacity: 0.18; }
}
@keyframes gkMrMiniStarBlink {
  0%, 100% { opacity: 0.66; }
  34% { opacity: 1; }
  66% { opacity: 0.76; }
}

/* 静默驱动原生二级菜单期间 & 模型选择器控件包打开期间 0 闪烁隐藏原版菜单（保留可聚焦态防止 Base UI 丢弃 focus/ArrowRight，严防叠层重影，零 :has()） */
html[data-gk-mr-silent-switch="1"] :is([role="menu"], [role="listbox"], .agy-overlay, [data-gk-mr-menu], [data-radix-popper-content-wrapper], [data-floating-ui-portal], [data-testid="model-selector-panel"]):not(#\${MODEL_POP_ID}):not(#\${SLIDER_POP_ID}),
html[data-gk-ms-open="1"] :is([data-gk-mr-menu], [role="menu"], [role="listbox"], [data-radix-popper-content-wrapper], [data-floating-ui-portal], [data-testid="model-selector-panel"]):not(#\${MODEL_POP_ID}):not(#\${SLIDER_POP_ID}) {
  opacity: 0 !important;
  pointer-events: none !important;
  transition: none !important;
  animation: none !important;
}

/* ---------- 模型家族色标注册表 ---------- */
[data-gk-mr-family="neon"] { --gk-mr-fc: #8B5CF6; --gk-mr-fc2: #38BDF8; --gk-mr-fglow: rgba(139, 92, 246, 0.44); }
[data-gk-mr-family="carbon"] { --gk-mr-fc: #3B82F6; --gk-mr-fc2: #06B6D4; --gk-mr-fglow: rgba(59, 130, 246, 0.40); }
[data-gk-mr-family="argon"] { --gk-mr-fc: #14B8A6; --gk-mr-fc2: #34D399; --gk-mr-fglow: rgba(20, 184, 166, 0.38); }
[data-gk-mr-family="helium"] { --gk-mr-fc: #22D3EE; --gk-mr-fc2: #A78BFA; --gk-mr-fglow: rgba(34, 211, 238, 0.42); }
[data-gk-mr-family="hydrogen"] { --gk-mr-fc: #0EA5E9; --gk-mr-fc2: #60A5FA; --gk-mr-fglow: rgba(14, 165, 233, 0.40); }
[data-gk-mr-family="flash"] { --gk-mr-fc: #F59E0B; --gk-mr-fc2: #FDE047; --gk-mr-fglow: rgba(245, 158, 11, 0.40); }
[data-gk-mr-family="orchestrator"] { --gk-mr-fc: #EC4899; --gk-mr-fc2: #38BDF8; --gk-mr-fglow: rgba(236, 72, 153, 0.46); }
[data-gk-mr-family="claude"] { --gk-mr-fc: #F97316; --gk-mr-fc2: #FBBF24; --gk-mr-fglow: rgba(249, 115, 22, 0.40); }
[data-gk-mr-family="gpt"] { --gk-mr-fc: #10B981; --gk-mr-fc2: #34D399; --gk-mr-fglow: rgba(16, 185, 129, 0.40); }

/* ---------- 0. 左侧原生模型触发按钮（隐藏冗余档位字 + 迷你彩钻标） ---------- */
html[data-gk-theme]:not([data-gk-model-style="native"]) [data-testid="model-selector-trigger"] {
  position: relative !important;
  display: inline-flex !important;
  align-items: center !important;
  gap: 5px !important;
  border-radius: 999px !important;
  transition: transform 0.18s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.2s ease, border-color 0.2s ease !important;
}
html[data-gk-theme]:not([data-gk-model-style="native"]) [data-testid="model-selector-trigger"] [data-gk-mr-trigger-effort-leaf="1"] {
  display: none !important;
}
html[data-gk-theme]:not([data-gk-model-style="native"]) [data-testid="model-selector-trigger"][data-gk-mr-family]::before {
  content: "";
  display: inline-block;
  width: 14px;
  height: 14px;
  flex-shrink: 0;
  background-image: \${gemBgDecl};
  background-size: contain;
  background-repeat: no-repeat;
  background-position: center;
  filter: drop-shadow(0 0 5px var(--gk-mr-fglow, rgba(139, 92, 246, 0.48)));
}
html[data-gk-theme][data-gk-model-style="horology-vernier"] [data-testid="model-selector-trigger"] {
  border-radius: 8px !important;
}

/* ---------- 1. 底栏左侧「4 版同步变形触发器」(#gemineko-reasoning-pill-trigger) ---------- */
#\${PILL_TRIGGER_ID} {
  appearance: none !important;
  position: relative !important;
  display: inline-flex !important;
  align-items: center !important;
  justify-content: center !important;
  gap: 5px !important;
  height: 27px !important;
  padding: 0 10px !important;
  margin-left: 0 !important;
  margin-right: 6px !important;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", sans-serif !important;
  font-size: 11.5px !important;
  font-weight: 700 !important;
  line-height: 1 !important;
  white-space: nowrap !important;
  cursor: pointer !important;
  flex-shrink: 0 !important;
  user-select: none !important;
  overflow: visible !important;
  transition: transform var(--gk-dur-base, 220ms) var(--gk-ease-out, cubic-bezier(0.22, 1, 0.36, 1)), opacity var(--gk-dur-fast, 160ms) ease, background var(--gk-dur-fast, 160ms) ease, border-color var(--gk-dur-fast, 160ms) ease, box-shadow var(--gk-dur-fast, 160ms) ease, color var(--gk-dur-fast, 160ms) ease !important;
}
#\${PILL_TRIGGER_ID}:hover,
#\${PILL_TRIGGER_ID}.is-open {
  transform: translateY(-1px) !important;
}
#\${PILL_TRIGGER_ID}[data-locked="1"] {
  opacity: 0.72 !important;
}
#\${PILL_TRIGGER_ID} .gk-mt-wave {
  position: absolute !important;
  left: 50% !important;
  top: 50% !important;
  width: 22px !important;
  height: 22px !important;
  border-radius: 999px !important;
  border: 1.5px solid rgba(196, 181, 253, 0.92) !important;
  pointer-events: none !important;
  animation: gkMrMagWave 0.48s cubic-bezier(0.16, 1, 0.3, 1) forwards !important;
}

/* 1z. ✧ 迷你连线星座触发器（constellation · 深空曜石玻璃 / 浅色星紫晶囊双态高定） */
#\${PILL_TRIGGER_ID}[data-gk-paradigm="constellation"] {
  border-radius: 999px !important;
  padding: 0 10px 0 8px !important;
  gap: 6px !important;
  background: linear-gradient(135deg, rgba(15, 20, 38, 0.78), rgba(24, 24, 52, 0.72)) !important;
  border: 1px solid rgba(165, 180, 252, 0.24) !important;
  color: #E2E8F0 !important;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.09), 0 2px 10px -4px rgba(2, 6, 23, 0.62) !important;
  backdrop-filter: blur(10px) saturate(130%) !important;
}
#\${PILL_TRIGGER_ID}[data-gk-paradigm="constellation"]:is(:hover, .is-open) {
  background: linear-gradient(135deg, rgba(24, 30, 58, 0.88), rgba(42, 32, 82, 0.80)) !important;
  border-color: rgba(167, 139, 250, 0.54) !important;
  color: #F8FAFC !important;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.14), 0 0 14px -4px rgba(139, 92, 246, 0.52) !important;
}
:is(html[data-gk-scheme="light"] #\${PILL_TRIGGER_ID}, #\${PILL_TRIGGER_ID}[data-gk-mr-scheme="light"])[data-gk-paradigm="constellation"] {
  background: linear-gradient(135deg, rgba(255, 255, 255, 0.94), rgba(243, 238, 255, 0.88)) !important;
  border: 1px solid rgba(139, 92, 246, 0.32) !important;
  color: #4C1D95 !important;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.98), 0 4px 12px -5px rgba(124, 58, 237, 0.22) !important;
}
:is(html[data-gk-scheme="light"] #\${PILL_TRIGGER_ID}, #\${PILL_TRIGGER_ID}[data-gk-mr-scheme="light"])[data-gk-paradigm="constellation"]:is(:hover, .is-open) {
  background: linear-gradient(135deg, #FFFFFF, rgba(237, 233, 254, 0.96)) !important;
  border-color: rgba(124, 58, 237, 0.52) !important;
  color: #3B0764 !important;
  box-shadow: inset 0 1px 0 #FFFFFF, 0 6px 14px -5px rgba(124, 58, 237, 0.30) !important;
}
#\${PILL_TRIGGER_ID} .gk-mt-const-svg {
  width: 34px !important;
  height: 16px !important;
  overflow: visible !important;
  pointer-events: none !important;
  flex-shrink: 0 !important;
}
#\${PILL_TRIGGER_ID} .gk-mt-const-dot.is-twinkle {
  animation: gkMrMiniStarBlink 3.6s ease-in-out infinite;
}
#\${PILL_TRIGGER_ID} .gk-mt-const-dot.gk-mt-d1 { animation-duration: 3.4s; animation-delay: -0.6s; }
#\${PILL_TRIGGER_ID} .gk-mt-const-dot.gk-mt-d2 { animation-duration: 4.1s; animation-delay: -1.8s; }
#\${PILL_TRIGGER_ID} .gk-mt-const-dot.gk-mt-d3 { animation-duration: 3.2s; animation-delay: -1.1s; }
#\${PILL_TRIGGER_ID} .gk-mt-const-dot.gk-mt-d4 { animation-duration: 3.9s; animation-delay: -2.4s; }
#\${PILL_TRIGGER_ID} .gk-mt-const-dot.gk-mt-d5 { animation-duration: 3.5s; animation-delay: -0.9s; }
#\${PILL_TRIGGER_ID} .gk-mt-const-dot.gk-mt-d6 { animation-duration: 3.1s; animation-delay: -1.5s; }
html[data-gk-motion="off"] #\${PILL_TRIGGER_ID} .gk-mt-const-dot {
  animation: none !important;
}

/* 1a. ① 迷你弧星钻（astrolabe-arc） */
#\${PILL_TRIGGER_ID}[data-gk-paradigm="astrolabe-arc"] {
  border-radius: 14px 14px 7px 7px !important;
  padding: 0 11px !important;
  background: linear-gradient(180deg, rgba(18, 22, 44, 0.80), rgba(32, 26, 68, 0.78)) !important;
  border: 1px solid rgba(167, 139, 250, 0.30) !important;
  color: #E2E8F0 !important;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.10), 0 3px 12px -5px rgba(2, 6, 23, 0.65) !important;
  backdrop-filter: blur(10px) saturate(130%) !important;
}
#\${PILL_TRIGGER_ID}[data-gk-paradigm="astrolabe-arc"]:is(:hover, .is-open) {
  background: linear-gradient(180deg, rgba(28, 32, 64, 0.90), rgba(56, 38, 108, 0.86)) !important;
  border-color: rgba(192, 132, 252, 0.58) !important;
  color: #F8FAFC !important;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.16), 0 0 14px -4px rgba(139, 92, 246, 0.54) !important;
}
:is(html[data-gk-scheme="light"] #\${PILL_TRIGGER_ID}, #\${PILL_TRIGGER_ID}[data-gk-mr-scheme="light"])[data-gk-paradigm="astrolabe-arc"] {
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.92), rgba(243, 238, 255, 0.88)) !important;
  border: 1px solid rgba(139, 92, 246, 0.34) !important;
  color: #4C1D95 !important;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.96), 0 4px 12px -5px rgba(124, 58, 237, 0.26) !important;
}
#\${PILL_TRIGGER_ID} .gk-mt-arc-bar {
  position: absolute !important;
  left: 6px !important;
  right: 6px !important;
  bottom: 2px !important;
  height: 2px !important;
  border-radius: 999px !important;
  background: rgba(148, 163, 184, 0.22) !important;
  overflow: hidden !important;
  pointer-events: none !important;
}
#\${PILL_TRIGGER_ID} .gk-mt-arc-fill {
  height: 100% !important;
  border-radius: 999px !important;
  background: linear-gradient(90deg, #38BDF8, #818CF8, #C084FC) !important;
  box-shadow: 0 0 6px rgba(129, 140, 248, 0.72) !important;
}
#\${PILL_TRIGGER_ID} .gk-mt-gem {
  width: 14px !important;
  height: 14px !important;
  object-fit: contain !important;
  pointer-events: none !important;
  filter: brightness(0.98) saturate(1.15) drop-shadow(0 0 4px rgba(129, 140, 248, 0.58)) !important;
}
:is(html[data-gk-scheme="light"] #\${PILL_TRIGGER_ID}, #\${PILL_TRIGGER_ID}[data-gk-mr-scheme="light"]) .gk-mt-gem {
  width: 15px !important;
  height: 15px !important;
  filter: drop-shadow(0 0 5px rgba(139, 92, 246, 0.65)) !important;
}

/* 1b. ② 小圆引力核（gravity-core） */
#\${PILL_TRIGGER_ID}[data-gk-paradigm="gravity-core"] {
  border-radius: 999px !important;
  padding: 0 10px 0 4px !important;
  background: linear-gradient(135deg, rgba(13, 21, 44, 0.80), rgba(22, 36, 74, 0.74)) !important;
  border: 1px solid rgba(125, 211, 252, 0.26) !important;
  color: #E0F2FE !important;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.09), 0 3px 12px -5px rgba(2, 6, 23, 0.65) !important;
  backdrop-filter: blur(10px) saturate(130%) !important;
}
#\${PILL_TRIGGER_ID}[data-gk-paradigm="gravity-core"]:is(:hover, .is-open) {
  background: linear-gradient(135deg, rgba(18, 32, 66, 0.88), rgba(30, 54, 110, 0.82)) !important;
  border-color: rgba(96, 165, 250, 0.56) !important;
  color: #F8FAFC !important;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.14), 0 0 14px -4px rgba(56, 189, 248, 0.48) !important;
}
:is(html[data-gk-scheme="light"] #\${PILL_TRIGGER_ID}, #\${PILL_TRIGGER_ID}[data-gk-mr-scheme="light"])[data-gk-paradigm="gravity-core"] {
  background: rgba(255, 255, 255, 0.90) !important;
  border: 1px solid rgba(59, 130, 246, 0.30) !important;
  color: #1E3A8A !important;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.96), 0 4px 12px -5px rgba(37, 99, 235, 0.22) !important;
}
#\${PILL_TRIGGER_ID} .gk-mt-orb {
  position: relative !important;
  width: 19px !important;
  height: 19px !important;
  border-radius: 999px !important;
  display: inline-flex !important;
  align-items: center !important;
  justify-content: center !important;
  background: radial-gradient(circle, rgba(56, 189, 248, 0.26), rgba(9, 14, 34, 0.88) 74%) !important;
  border: 1px solid rgba(125, 211, 252, 0.44) !important;
  box-shadow: 0 0 7px rgba(56, 189, 248, 0.36) !important;
}
:is(html[data-gk-scheme="light"] #\${PILL_TRIGGER_ID}, #\${PILL_TRIGGER_ID}[data-gk-mr-scheme="light"]) .gk-mt-orb {
  background: radial-gradient(circle, rgba(239, 246, 255, 0.98), rgba(219, 234, 254, 0.90)) !important;
  border: 1px solid rgba(59, 130, 246, 0.40) !important;
  box-shadow: 0 0 8px rgba(96, 165, 250, 0.32) !important;
}
#\${PILL_TRIGGER_ID} .gk-mt-orb::after {
  content: "";
  position: absolute;
  inset: -3px;
  border-radius: 999px;
  border: 1px dashed rgba(125, 211, 252, 0.46);
  animation: gkMrRingSpin 9s linear infinite;
}

/* 1c. ③ 迷你多钻点数（crystal-array） */
#\${PILL_TRIGGER_ID}[data-gk-paradigm="crystal-array"] {
  border-radius: 10px !important;
  padding: 0 8px !important;
  gap: 3px !important;
  background: linear-gradient(135deg, rgba(16, 18, 38, 0.78), rgba(32, 22, 62, 0.74)) !important;
  border: 1px solid rgba(167, 139, 250, 0.26) !important;
  color: #E9D5FF !important;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.09), 0 3px 12px -5px rgba(2, 6, 23, 0.65) !important;
  backdrop-filter: blur(10px) saturate(130%) !important;
}
#\${PILL_TRIGGER_ID}[data-gk-paradigm="crystal-array"]:is(:hover, .is-open) {
  background: linear-gradient(135deg, rgba(26, 24, 58, 0.88), rgba(50, 28, 92, 0.84)) !important;
  border-color: rgba(192, 132, 252, 0.54) !important;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.14), 0 0 14px -4px rgba(168, 85, 247, 0.48) !important;
}
:is(html[data-gk-scheme="light"] #\${PILL_TRIGGER_ID}, #\${PILL_TRIGGER_ID}[data-gk-mr-scheme="light"])[data-gk-paradigm="crystal-array"] {
  background: linear-gradient(135deg, rgba(255, 255, 255, 0.94), rgba(245, 240, 255, 0.90)) !important;
  border: 1px solid rgba(139, 92, 246, 0.30) !important;
  color: #5B21B6 !important;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.96), 0 4px 12px -5px rgba(139, 92, 246, 0.22) !important;
}
#\${PILL_TRIGGER_ID} .gk-mt-mini-gem {
  width: 13px !important;
  height: 13px !important;
  object-fit: contain !important;
  pointer-events: none !important;
  opacity: 0.22;
  filter: grayscale(0.70) brightness(0.68);
  transition: opacity 0.2s ease, transform 0.2s ease, filter 0.2s ease !important;
}
#\${PILL_TRIGGER_ID} .gk-mt-mini-gem.is-lit {
  opacity: 0.96 !important;
  transform: scale(1.10);
  filter: brightness(1.02) saturate(1.22) drop-shadow(0 0 4px rgba(167, 139, 250, 0.72)) !important;
}
:is(html[data-gk-scheme="light"] #\${PILL_TRIGGER_ID}, #\${PILL_TRIGGER_ID}[data-gk-mr-scheme="light"]) .gk-mt-mini-gem {
  opacity: 0.28;
  filter: grayscale(0.55) brightness(0.84);
}
:is(html[data-gk-scheme="light"] #\${PILL_TRIGGER_ID}, #\${PILL_TRIGGER_ID}[data-gk-mr-scheme="light"]) .gk-mt-mini-gem.is-lit {
  opacity: 1 !important;
  filter: drop-shadow(0 0 5px rgba(139, 92, 246, 0.85)) !important;
}

/* 3 版新形态全息抽卡 */

/* ---------- 2. 向上/左侧展开的「0 背板凌空全息 4 范式推理仪」(#gemineko-reasoning-slider-pop) ---------- */
#\${SLIDER_POP_ID} {
  position: fixed !important;
  z-index: var(--gk-z-popover, 2147483610) !important;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", sans-serif !important;
  user-select: none !important;
  color: #F1F5F9 !important;
  background: transparent !important;
  border: 0 !important;
  box-shadow: none !important;
  backdrop-filter: none !important;
  padding: 2px 6px 2px !important;
  overflow: visible !important;
  opacity: 0;
  transform: translateY(6px) scale(0.96);
  pointer-events: none;
  transition: opacity var(--gk-dur-fast, 160ms) ease, transform var(--gk-dur-base, 220ms) var(--gk-ease-out, cubic-bezier(0.22, 1, 0.36, 1)) !important;
}
#\${SLIDER_POP_ID}.is-open {
  opacity: 1 !important;
  transform: translateY(0) scale(1) !important;
  pointer-events: auto !important;
}
/* 顶部超精简 16px 隐形悬浮 4 连抽卡微标（不占高度、不抢戏，悬停清晰显现） */
#\${SLIDER_POP_ID} .gk-rn-bar {
  display: flex !important;
  align-items: center !important;
  justify-content: center !important;
  gap: 5px !important;
  height: 17px !important;
  margin-bottom: 1px !important;
  position: relative !important;
  z-index: 4 !important;
  opacity: 0.48;
  transition: opacity 0.18s ease !important;
}
#\${SLIDER_POP_ID}:hover .gk-rn-bar {
  opacity: 1 !important;
}
#\${SLIDER_POP_ID} .gk-rn-name {
  display: none !important;
}
#\${SLIDER_POP_ID} .gk-rn-switcher {
  display: inline-flex !important;
  align-items: center !important;
  gap: 3px !important;
}
#\${SLIDER_POP_ID} .gk-rn-switcher button {
  appearance: none !important;
  border: 1px solid rgba(148, 163, 184, 0.28) !important;
  background: rgba(15, 23, 42, 0.38) !important;
  color: rgba(226, 232, 240, 0.85) !important;
  border-radius: 999px !important;
  height: 16px !important;
  min-width: 18px !important;
  padding: 0 4px !important;
  font-size: 9.5px !important;
  line-height: 1 !important;
  font-weight: 700 !important;
  cursor: pointer !important;
  transition: color var(--gk-dur-fast, 160ms) ease, border-color var(--gk-dur-fast, 160ms) ease, background var(--gk-dur-fast, 160ms) ease, box-shadow var(--gk-dur-fast, 160ms) ease, transform var(--gk-dur-fast, 160ms) var(--gk-ease-out, cubic-bezier(0.22, 1, 0.36, 1)) !important;
}
#\${SLIDER_POP_ID} .gk-rn-switcher button:hover {
  color: #fff !important;
  border-color: rgba(196, 181, 253, 0.72) !important;
  background: rgba(99, 102, 241, 0.45) !important;
}
#\${SLIDER_POP_ID} .gk-rn-switcher button.is-active {
  color: #fff !important;
  border-color: transparent !important;
  background: linear-gradient(135deg, #6366F1, #A855F7) !important;
  box-shadow: 0 0 8px rgba(139, 92, 246, 0.65) !important;
}
#\${SLIDER_POP_ID} .gk-rn-switcher button.gk-rn-roll {
  background: linear-gradient(135deg, rgba(139, 92, 246, 0.34), rgba(236, 72, 153, 0.34)) !important;
  border-color: rgba(216, 180, 254, 0.52) !important;
}
#\${SLIDER_POP_ID} .gk-rn-switcher button.gk-rn-roll.is-rolling {
  animation: gkMrGachaPop 0.36s cubic-bezier(0.22, 1, 0.36, 1) !important;
}
#\${SLIDER_POP_ID} .gk-rn-starfield {
  display: none !important;
}
#\${SLIDER_POP_ID} .gk-rn-wave {
  position: absolute !important;
  left: 50% !important;
  top: 56% !important;
  width: 34px !important;
  height: 34px !important;
  border-radius: 999px !important;
  border: 1.5px solid rgba(192, 132, 252, 0.92) !important;
  box-shadow: 0 0 14px rgba(139, 92, 246, 0.72) !important;
  pointer-events: none !important;
  animation: gkMrMagWave 0.52s cubic-bezier(0.16, 1, 0.3, 1) forwards !important;
}
#\${SLIDER_POP_ID} .gk-rn-foot:empty {
  display: none !important;
}
#\${SLIDER_POP_ID} .gk-rn-lock-banner {
  margin-top: 2px !important;
  padding: 2px 8px !important;
  border-radius: 999px !important;
  background: rgba(15, 23, 42, 0.58) !important;
  border: 1px solid rgba(251, 191, 36, 0.36) !important;
  color: #FDE68A !important;
  font-size: 10px !important;
  font-weight: 600 !important;
  text-align: center !important;
}

/* 浅色全息自适配：0 背板完全透明，高对比清晰星轨与深星紫字色（同时兼容 html[data-gk-scheme="light"] 与弹层自有 data-gk-mr-scheme="light"） */
:is(html[data-gk-scheme="light"] #\${SLIDER_POP_ID}, #\${SLIDER_POP_ID}[data-gk-mr-scheme="light"]) {
  color: #312E81 !important;
  background: transparent !important;
  border: 0 !important;
  box-shadow: none !important;
}
:is(html[data-gk-scheme="light"] #\${SLIDER_POP_ID}, #\${SLIDER_POP_ID}[data-gk-mr-scheme="light"]) .gk-rn-switcher button {
  border-color: rgba(139, 92, 246, 0.24) !important;
  background: rgba(255, 255, 255, 0.58) !important;
  color: #4C1D95 !important;
}
:is(html[data-gk-scheme="light"] #\${SLIDER_POP_ID}, #\${SLIDER_POP_ID}[data-gk-mr-scheme="light"]) .gk-rn-switcher button:hover {
  background: rgba(139, 92, 246, 0.16) !important;
  border-color: rgba(139, 92, 246, 0.50) !important;
  color: #3B0764 !important;
}
:is(html[data-gk-scheme="light"] #\${SLIDER_POP_ID}, #\${SLIDER_POP_ID}[data-gk-mr-scheme="light"]) .gk-rn-switcher button.is-active {
  color: #fff !important;
  background: linear-gradient(135deg, #6366F1, #A855F7) !important;
}
:is(html[data-gk-scheme="light"] #\${SLIDER_POP_ID}, #\${SLIDER_POP_ID}[data-gk-mr-scheme="light"]) .gk-rn-switcher button.gk-rn-roll {
  background: linear-gradient(135deg, rgba(139, 92, 246, 0.16), rgba(236, 72, 153, 0.16)) !important;
  border-color: rgba(168, 85, 247, 0.36) !important;
}
:is(html[data-gk-scheme="light"] #\${SLIDER_POP_ID}, #\${SLIDER_POP_ID}[data-gk-mr-scheme="light"]) .gk-rn-lock-banner {
  background: rgba(254, 243, 199, 0.85) !important;
  border-color: rgba(217, 119, 6, 0.32) !important;
  color: #92400E !important;
}
:is(html[data-gk-scheme="light"] #\${SLIDER_POP_ID}, #\${SLIDER_POP_ID}[data-gk-mr-scheme="light"]) .gk-astro-star-btn { color: #64748B !important; }
:is(html[data-gk-scheme="light"] #\${SLIDER_POP_ID}, #\${SLIDER_POP_ID}[data-gk-mr-scheme="light"]) .gk-astro-lbl { text-shadow: 0 0 6px rgba(255, 255, 255, 0.96), 0 1px 2px rgba(255, 255, 255, 0.96) !important; }
:is(html[data-gk-scheme="light"] #\${SLIDER_POP_ID}, #\${SLIDER_POP_ID}[data-gk-mr-scheme="light"]) .gk-astro-star-btn:is(.is-active, .is-hover-target) .gk-astro-lbl {
  color: #5B21B6 !important;
  text-shadow: 0 0 8px rgba(255, 255, 255, 0.98), 0 0 10px rgba(167, 139, 250, 0.55) !important;
}
:is(html[data-gk-scheme="light"] #\${SLIDER_POP_ID}, #\${SLIDER_POP_ID}[data-gk-mr-scheme="light"]) .gk-astro-readout {
  color: #5B21B6 !important;
  text-shadow: 0 0 6px rgba(255, 255, 255, 0.96) !important;
}
:is(html[data-gk-scheme="light"] #\${SLIDER_POP_ID}, #\${SLIDER_POP_ID}[data-gk-mr-scheme="light"]) .gk-grav-ring { border-color: rgba(100, 116, 139, 0.34) !important; }
:is(html[data-gk-scheme="light"] #\${SLIDER_POP_ID}, #\${SLIDER_POP_ID}[data-gk-mr-scheme="light"]) .gk-grav-ring.is-lit {
  border-color: rgba(59, 130, 246, 0.65) !important;
  box-shadow: 0 0 12px -3px rgba(59, 130, 246, 0.34) !important;
}
:is(html[data-gk-scheme="light"] #\${SLIDER_POP_ID}, #\${SLIDER_POP_ID}[data-gk-mr-scheme="light"]) .gk-grav-ring.is-active {
  border-color: #2563EB !important;
  box-shadow: 0 0 16px -2px rgba(37, 99, 235, 0.44) !important;
}
:is(html[data-gk-scheme="light"] #\${SLIDER_POP_ID}, #\${SLIDER_POP_ID}[data-gk-mr-scheme="light"]) .gk-grav-tag {
  background: rgba(255, 255, 255, 0.86) !important;
  border-color: rgba(100, 116, 139, 0.28) !important;
  color: #334155 !important;
}
:is(html[data-gk-scheme="light"] #\${SLIDER_POP_ID}, #\${SLIDER_POP_ID}[data-gk-mr-scheme="light"]) .gk-crys-node { color: #64748B !important; }
:is(html[data-gk-scheme="light"] #\${SLIDER_POP_ID}, #\${SLIDER_POP_ID}[data-gk-mr-scheme="light"]) .gk-crys-lbl { text-shadow: 0 0 6px rgba(255, 255, 255, 0.96) !important; }
:is(html[data-gk-scheme="light"] #\${SLIDER_POP_ID}, #\${SLIDER_POP_ID}[data-gk-mr-scheme="light"]) .gk-crys-node:is(.is-active, .is-hover-target) .gk-crys-lbl {
  color: #5B21B6 !important;
}
:is(html[data-gk-scheme="light"] #\${SLIDER_POP_ID}, #\${SLIDER_POP_ID}[data-gk-mr-scheme="light"]) .gk-crys-gem {
  opacity: 0.30;
  filter: grayscale(0.50) brightness(0.86);
}
:is(html[data-gk-scheme="light"] #\${SLIDER_POP_ID}, #\${SLIDER_POP_ID}[data-gk-mr-scheme="light"]) .gk-crys-node.is-lit .gk-crys-gem {
  opacity: 1 !important;
  filter: drop-shadow(0 0 10px rgba(139, 92, 246, 0.65)) !important;
}
:is(html[data-gk-scheme="light"] #\${SLIDER_POP_ID}, #\${SLIDER_POP_ID}[data-gk-mr-scheme="light"]) .gk-vern-telemetry { color: #475569 !important; }
:is(html[data-gk-scheme="light"] #\${SLIDER_POP_ID}, #\${SLIDER_POP_ID}[data-gk-mr-scheme="light"]) .gk-vern-readout { color: #0F766E !important; text-shadow: none !important; }
:is(html[data-gk-scheme="light"] #\${SLIDER_POP_ID}, #\${SLIDER_POP_ID}[data-gk-mr-scheme="light"]) .gk-vern-tick { background: rgba(100, 116, 139, 0.36) !important; }
:is(html[data-gk-scheme="light"] #\${SLIDER_POP_ID}, #\${SLIDER_POP_ID}[data-gk-mr-scheme="light"]) .gk-vern-tick.is-major { background: rgba(51, 65, 85, 0.74) !important; }
:is(html[data-gk-scheme="light"] #\${SLIDER_POP_ID}, #\${SLIDER_POP_ID}[data-gk-mr-scheme="light"]) .gk-vern-tick.is-active { background: #0D9488 !important; }
:is(html[data-gk-scheme="light"] #\${SLIDER_POP_ID}, #\${SLIDER_POP_ID}[data-gk-mr-scheme="light"]) .gk-vern-step-btn { color: #64748B !important; text-shadow: 0 0 5px rgba(255, 255, 255, 0.96) !important; }
:is(html[data-gk-scheme="light"] #\${SLIDER_POP_ID}, #\${SLIDER_POP_ID}[data-gk-mr-scheme="light"]) .gk-vern-step-btn:is(:hover, .is-active, .is-hover-target) {
  color: #0F766E !important;
  background: rgba(20, 184, 166, 0.14) !important;
}

/* 磁吸邻近预选高亮（靠近即亮，点一下舞台任意位置直接切到亮起档位） */
#\${SLIDER_POP_ID} .gk-astro-star-btn.is-hover-target {
  transform: translate(-50%, -50%) scale(1.16) !important;
}
#\${SLIDER_POP_ID} .gk-astro-star-btn.is-hover-target .gk-astro-dot {
  width: 11px !important;
  height: 11px !important;
  background: radial-gradient(circle, #FFFFFF 30%, #A78BFA 70%, #38BDF8 100%) !important;
  border-color: #F8FAFC !important;
  box-shadow: 0 0 0 3px rgba(129, 140, 248, 0.24), 0 0 11px rgba(167, 139, 250, 0.78) !important;
}
#\${SLIDER_POP_ID} .gk-grav-ring.is-hover-target {
  border-style: solid !important;
  border-width: 1.8px !important;
  border-color: #38BDF8 !important;
  box-shadow: 0 0 14px rgba(56, 189, 248, 0.45) !important;
}
#\${SLIDER_POP_ID} .gk-crys-node.is-hover-target .gk-crys-gem-wrap {
  transform: translateY(-5px) scale(1.12) !important;
}
#\${SLIDER_POP_ID} .gk-crys-node.is-hover-target .gk-crys-gem {
  opacity: 1 !important;
  filter: brightness(1.06) saturate(1.26) drop-shadow(0 0 9px rgba(167, 139, 250, 0.75)) drop-shadow(0 0 4px rgba(56, 189, 248, 0.62)) !important;
}

/* ==================== 范式 ✧：北斗星穹（真 3D 空间坐标投影 × 近粗远细透视星轨 × 深浅双态） ==================== */
#\${SLIDER_POP_ID}[data-gk-paradigm="constellation"] {
  width: 280px !important;
}
#\${SLIDER_POP_ID} .gk-const-stage {
  position: relative !important;
  width: 268px !important;
  height: 108px !important;
  margin: 0 auto !important;
  touch-action: none !important;
  cursor: pointer !important;
  overflow: visible !important;
}
#\${SLIDER_POP_ID} .gk-const-svg {
  position: absolute !important;
  inset: 0 !important;
  width: 100% !important;
  height: 100% !important;
  overflow: visible !important;
  pointer-events: none !important;
}
#\${SLIDER_POP_ID} .gk-const-star-btn {
  appearance: none !important;
  position: absolute !important;
  --gk-p-scale: 1;
  --gk-p-alpha: 1;
  transform: translate(-50%, -50%) scale(var(--gk-p-scale, 1)) !important;
  opacity: var(--gk-p-alpha, 1);
  border: 0 !important;
  background: transparent !important;
  padding: 6px !important;
  display: flex !important;
  flex-direction: column !important;
  align-items: center !important;
  gap: 3px !important;
  cursor: pointer !important;
  will-change: left, top, transform !important;
}
/* 前 3 颗可调四芒星：深空模式采用晶莹棱面冷星辉 + 聚焦星环；浅色模式保持柔和冰蓝-星紫-微粉虹彩 */
#\${SLIDER_POP_ID} .gk-const-star-core {
  position: relative !important;
  display: inline-flex !important;
  align-items: center !important;
  justify-content: center !important;
  width: 10px !important;
  height: 10px !important;
  border: 0 !important;
  border-radius: 0 !important;
  background: transparent !important;
  box-shadow: none !important;
  opacity: 0.58 !important;
  filter: saturate(0.28) brightness(0.84) !important;
  transition: opacity var(--gk-dur-base, 220ms) ease, transform var(--gk-dur-base, 220ms) var(--gk-ease-out, cubic-bezier(0.22, 1, 0.36, 1)), filter var(--gk-dur-base, 220ms) ease !important;
}
#\${SLIDER_POP_ID} .gk-const-star-core::before {
  content: "";
  position: absolute;
  left: 50%;
  top: 50%;
  z-index: 1;
  width: calc(100% + 9px);
  height: calc(100% + 9px);
  transform: translate(-50%, -50%);
  border-radius: 999px;
  background: radial-gradient(circle, rgba(226, 232, 240, 0.28) 0%, rgba(129, 140, 248, 0.14) 48%, transparent 76%);
  pointer-events: none;
  will-change: transform, opacity;
  animation: gkMrStarHaloBlink 4.0s ease-in-out -1.1s infinite;
}
#\${SLIDER_POP_ID} .gk-const-star-svg {
  position: relative !important;
  z-index: 2 !important;
  width: 100% !important;
  height: 100% !important;
  display: block !important;
  overflow: visible !important;
  pointer-events: none !important;
  transform-origin: center center;
  will-change: transform, opacity;
}
:is(html[data-gk-scheme="light"] #\${SLIDER_POP_ID}, #\${SLIDER_POP_ID}[data-gk-mr-scheme="light"]) .gk-const-star-core {
  opacity: 0.52 !important;
  filter: saturate(0.26) brightness(0.90) !important;
}
:is(html[data-gk-scheme="light"] #\${SLIDER_POP_ID}, #\${SLIDER_POP_ID}[data-gk-mr-scheme="light"]) .gk-const-star-core::before {
  background: radial-gradient(circle, rgba(255, 255, 255, 0.72) 0%, rgba(167, 139, 250, 0.24) 48%, transparent 76%);
}
/* 1. 低档点亮：14px 轻盈清冽星青起步 */
#\${SLIDER_POP_ID} .gk-const-star-btn[data-effort="low"].is-lit .gk-const-star-core,
#\${SLIDER_POP_ID} .gk-const-star-btn[data-effort="minimal"].is-lit .gk-const-star-core {
  width: 14px !important;
  height: 14px !important;
  opacity: 0.90 !important;
  filter: saturate(1.04) brightness(1.01) drop-shadow(0 0 3px rgba(56, 189, 248, 0.58)) !important;
}
#\${SLIDER_POP_ID} .gk-const-star-btn[data-effort="low"].is-lit .gk-const-star-core::before,
#\${SLIDER_POP_ID} .gk-const-star-btn[data-effort="minimal"].is-lit .gk-const-star-core::before {
  background: radial-gradient(circle, rgba(224, 242, 254, 0.50) 0%, rgba(56, 189, 248, 0.28) 46%, transparent 76%);
}
:is(html[data-gk-scheme="light"] #\${SLIDER_POP_ID}, #\${SLIDER_POP_ID}[data-gk-mr-scheme="light"]) .gk-const-star-btn[data-effort="low"].is-lit .gk-const-star-core,
:is(html[data-gk-scheme="light"] #\${SLIDER_POP_ID}, #\${SLIDER_POP_ID}[data-gk-mr-scheme="light"]) .gk-const-star-btn[data-effort="minimal"].is-lit .gk-const-star-core {
  opacity: 0.86 !important;
  filter: saturate(0.94) brightness(1.01) drop-shadow(0 0 3.5px rgba(125, 211, 252, 0.54)) drop-shadow(0 0 7px rgba(192, 132, 252, 0.28)) !important;
}
/* 2. 中档点亮：18px 电光星蓝紫 */
#\${SLIDER_POP_ID} .gk-const-star-btn[data-effort="medium"].is-lit .gk-const-star-core {
  width: 18px !important;
  height: 18px !important;
  opacity: 0.95 !important;
  filter: saturate(1.08) brightness(1.03) drop-shadow(0 0 4.5px rgba(129, 140, 248, 0.66)) drop-shadow(0 0 2px rgba(103, 232, 249, 0.46)) !important;
}
#\${SLIDER_POP_ID} .gk-const-star-btn[data-effort="medium"].is-lit .gk-const-star-core::before {
  background: radial-gradient(circle, rgba(238, 242, 255, 0.56) 0%, rgba(129, 140, 248, 0.32) 46%, rgba(56, 189, 248, 0.14) 66%, transparent 78%);
}
:is(html[data-gk-scheme="light"] #\${SLIDER_POP_ID}, #\${SLIDER_POP_ID}[data-gk-mr-scheme="light"]) .gk-const-star-btn[data-effort="medium"].is-lit .gk-const-star-core {
  opacity: 0.93 !important;
  filter: saturate(1.10) brightness(1.05) drop-shadow(0 0 5px rgba(139, 92, 246, 0.60)) drop-shadow(0 0 10px rgba(125, 211, 252, 0.38)) !important;
}
/* 3. 高档点亮：23px 锐利星曜紫晶 */
#\${SLIDER_POP_ID} .gk-const-star-btn[data-effort="high"].is-lit .gk-const-star-core {
  width: 23px !important;
  height: 23px !important;
  opacity: 1 !important;
  filter: saturate(1.14) brightness(1.05) drop-shadow(0 0 6px rgba(192, 132, 252, 0.72)) drop-shadow(0 0 2.5px rgba(103, 232, 249, 0.52)) !important;
}
#\${SLIDER_POP_ID} .gk-const-star-btn[data-effort="high"].is-lit .gk-const-star-core::before {
  background: radial-gradient(circle, rgba(255, 255, 255, 0.60) 0%, rgba(192, 132, 252, 0.36) 44%, rgba(103, 232, 249, 0.16) 66%, transparent 78%);
}
:is(html[data-gk-scheme="light"] #\${SLIDER_POP_ID}, #\${SLIDER_POP_ID}[data-gk-mr-scheme="light"]) .gk-const-star-btn[data-effort="high"].is-lit .gk-const-star-core {
  filter: saturate(1.26) brightness(1.10) drop-shadow(0 0 7px rgba(168, 85, 247, 0.72)) drop-shadow(0 0 13px rgba(244, 114, 182, 0.44)) drop-shadow(0 0 4px rgba(125, 211, 252, 0.58)) !important;
}
/* 当前选中 / 磁吸悬停：克制轻盈放大 + 深空星轨聚焦微环（一眼锁定当前档位） */
#\${SLIDER_POP_ID} .gk-const-star-btn:is(.is-current, .is-hover-target) .gk-const-star-core {
  opacity: 1 !important;
  transform: scale(1.10) !important;
  filter: saturate(1.22) brightness(1.08) drop-shadow(0 0 7px rgba(167, 139, 250, 0.78)) drop-shadow(0 0 3px rgba(103, 232, 249, 0.68)) !important;
}
#\${SLIDER_POP_ID} .gk-const-star-btn.is-current .gk-const-star-core::before {
  width: calc(100% + 13px);
  height: calc(100% + 13px);
  animation-duration: 3.1s !important;
}
#\${SLIDER_POP_ID} .gk-const-star-btn.is-current .gk-const-star-core::after {
  content: "";
  position: absolute;
  left: 50%;
  top: 50%;
  z-index: 3;
  width: calc(100% + 9px);
  height: calc(100% + 9px);
  transform: translate(-50%, -50%);
  border-radius: 999px;
  border: 1px solid rgba(196, 181, 253, 0.56);
  box-shadow: 0 0 12px -2px rgba(129, 140, 248, 0.58);
  pointer-events: none;
  will-change: transform, opacity;
  animation: gkMrFocusRingBreathe 3.4s ease-in-out infinite;
}
/* 北斗七星极简纯 GPU 合成层异步微闪呼吸（7 星错峰舒缓节奏，克制静谧，0 卡顿） */
#\${SLIDER_POP_ID} .gk-const-edges {
  animation: gkMrPrismFlow 4.4s ease-in-out infinite;
}
#\${SLIDER_POP_ID} .gk-const-amb-star {
  will-change: transform, opacity;
  animation: gkMrAmbStarTwinkle 3.6s ease-in-out -0.6s infinite;
}
#\${SLIDER_POP_ID} .gk-const-amb-spark {
  will-change: transform, opacity;
  animation: gkMrAmbSparkTwinkle 3.6s ease-in-out -0.6s infinite;
}
#\${SLIDER_POP_ID} .gk-const-amb-1,
#\${SLIDER_POP_ID} .gk-const-amb-1 .gk-const-amb-spark {
  animation-duration: 4.3s;
  animation-delay: -2.2s;
}
#\${SLIDER_POP_ID} .gk-const-amb-2,
#\${SLIDER_POP_ID} .gk-const-amb-2 .gk-const-amb-spark {
  animation-duration: 3.3s;
  animation-delay: -1.4s;
}
#\${SLIDER_POP_ID} .gk-const-star-btn.is-dim .gk-const-star-svg {
  animation: gkMrStarDimTwinkle 4.0s ease-in-out -1.1s infinite;
}
#\${SLIDER_POP_ID} .gk-const-star-btn.is-lit .gk-const-star-svg {
  animation: gkMrStarBreathe 3.7s ease-in-out -0.35s infinite;
}
#\${SLIDER_POP_ID} .gk-const-star-btn[data-effort="low"] .gk-const-star-core::before,
#\${SLIDER_POP_ID} .gk-const-star-btn[data-effort="minimal"] .gk-const-star-core::before {
  animation-duration: 3.7s;
  animation-delay: -0.35s;
}
#\${SLIDER_POP_ID} .gk-const-star-btn[data-effort="medium"] .gk-const-star-svg,
#\${SLIDER_POP_ID} .gk-const-star-btn[data-effort="medium"] .gk-const-star-core::before {
  animation-duration: 3.25s;
  animation-delay: -1.85s;
}
#\${SLIDER_POP_ID} .gk-const-star-btn[data-effort="high"] .gk-const-star-svg,
#\${SLIDER_POP_ID} .gk-const-star-btn[data-effort="high"] .gk-const-star-core::before {
  animation-duration: 4.05s;
  animation-delay: -1.05s;
}
#\${SLIDER_POP_ID} .gk-const-star-btn.is-current .gk-const-star-svg {
  animation: gkMrStarActivePulse 3.1s ease-in-out -0.25s infinite !important;
}
#\${SLIDER_POP_ID} .gk-const-star-btn.is-anchor-star:not(.is-primary-ascended) .gk-const-gem {
  will-change: transform, opacity;
  animation: gkMrDormantGemBreathe 3.85s ease-in-out -1.5s infinite;
}
html[data-gk-motion="off"] #\${SLIDER_POP_ID} .gk-const-edges,
html[data-gk-motion="off"] #\${SLIDER_POP_ID} .gk-const-amb-star,
html[data-gk-motion="off"] #\${SLIDER_POP_ID} .gk-const-amb-spark,
html[data-gk-motion="off"] #\${SLIDER_POP_ID} .gk-const-star-svg,
html[data-gk-motion="off"] #\${SLIDER_POP_ID} .gk-const-star-core::before,
html[data-gk-motion="off"] #\${SLIDER_POP_ID} .gk-const-star-core::after,
html[data-gk-motion="off"] #\${SLIDER_POP_ID} .gk-const-gem,
html[data-gk-motion="off"] #\${SLIDER_POP_ID} .gk-const-gem-wrap::before,
html[data-gk-motion="off"] #\${SLIDER_POP_ID} .gk-const-gem-wrap::after,
html[data-gk-motion="off"] #\${SLIDER_POP_ID} .gk-const-primary-flare {
  animation: none !important;
}
:is(html[data-gk-scheme="light"] #\${SLIDER_POP_ID}, #\${SLIDER_POP_ID}[data-gk-mr-scheme="light"]) .gk-const-star-btn:is(.is-current, .is-hover-target) .gk-const-star-core {
  transform: scale(1.12) !important;
  filter: saturate(1.36) brightness(1.14) drop-shadow(0 0 8px rgba(168, 85, 247, 0.84)) drop-shadow(0 0 15px rgba(244, 114, 182, 0.50)) drop-shadow(0 0 4px rgba(125, 211, 252, 0.72)) !important;
}
:is(html[data-gk-scheme="light"] #\${SLIDER_POP_ID}, #\${SLIDER_POP_ID}[data-gk-mr-scheme="light"]) .gk-const-star-btn.is-current .gk-const-star-core::after {
  border-color: rgba(124, 58, 237, 0.34);
  box-shadow: 0 0 8px -2px rgba(139, 92, 246, 0.28);
}
/* 档位标签透明度递进 */
#\${SLIDER_POP_ID} .gk-const-star-btn[data-effort="low"].is-lit .gk-const-lbl,
#\${SLIDER_POP_ID} .gk-const-star-btn[data-effort="minimal"].is-lit .gk-const-lbl { opacity: 0.84 !important; }
#\${SLIDER_POP_ID} .gk-const-star-btn[data-effort="medium"].is-lit .gk-const-lbl { opacity: 0.92 !important; }
#\${SLIDER_POP_ID} .gk-const-star-btn[data-effort="high"].is-lit .gk-const-lbl { opacity: 1 !important; }
#\${SLIDER_POP_ID} .gk-const-star-btn:is(.is-current, .is-hover-target) .gk-const-lbl { opacity: 1 !important; }

/* 第 4 颗星（极高 / 天枢主星钻）：
 * 深色模式下未点亮待命态亦保持璀璨通透星辉（30px 晶钻 + 饱满星晕 + 纤细微十字星芒，绝不发灰）；
 * 选中升华（is-primary-ascended）后光焰再跃升一档至 40px 炽亮星钻 + 64px 星冕环 + 66px 强十字衍射星芒！ */
#\${SLIDER_POP_ID} .gk-const-star-btn.is-anchor-star .gk-const-gem-wrap {
  position: relative !important;
  width: 32px !important;
  height: 32px !important;
  display: flex !important;
  align-items: center !important;
  justify-content: center !important;
  opacity: 1 !important;
  transition: transform var(--gk-dur-slow, 280ms) var(--gk-ease-out, cubic-bezier(0.22, 1, 0.36, 1)), opacity var(--gk-dur-slow, 280ms) ease !important;
}
#\${SLIDER_POP_ID} .gk-const-star-btn.is-anchor-star .gk-const-gem {
  position: relative !important;
  z-index: 2 !important;
  width: 28px !important;
  height: 28px !important;
  object-fit: contain !important;
  filter: brightness(1.16) saturate(1.38) contrast(1.06) drop-shadow(0 0 8px rgba(167, 139, 250, 0.78)) drop-shadow(0 0 16px rgba(99, 102, 241, 0.48)) drop-shadow(0 0 3.5px rgba(125, 211, 252, 0.74)) !important;
  transition: transform var(--gk-dur-slow, 280ms) var(--gk-ease-out, cubic-bezier(0.22, 1, 0.36, 1)), filter var(--gk-dur-slow, 280ms) ease !important;
}
#\${SLIDER_POP_ID} .gk-const-primary-flare {
  display: block !important;
  position: absolute !important;
  left: 50% !important;
  top: 50% !important;
  z-index: 1 !important;
  transform: translate(-50%, -50%);
  width: 44px !important;
  height: 44px !important;
  border-radius: 999px !important;
  background: radial-gradient(circle, rgba(255, 255, 255, 0.56) 0%, rgba(196, 181, 253, 0.36) 28%, rgba(129, 140, 248, 0.24) 52%, rgba(56, 189, 248, 0.10) 70%, transparent 84%) !important;
  pointer-events: none !important;
  will-change: transform, opacity;
  animation: gkMrStarTwinkle 3.85s ease-in-out -1.5s infinite;
  transition: opacity var(--gk-dur-slow, 280ms) ease, background var(--gk-dur-slow, 280ms) ease, box-shadow var(--gk-dur-slow, 280ms) ease !important;
}
/* 天枢主星纤细微十字星芒（待命态已自带高级星芒质感，点亮升华后大幅拉长爆发） */
#\${SLIDER_POP_ID} .gk-const-star-btn.is-anchor-star .gk-const-gem-wrap::before,
#\${SLIDER_POP_ID} .gk-const-star-btn.is-anchor-star .gk-const-gem-wrap::after {
  content: "";
  position: absolute;
  left: 50%;
  top: 50%;
  z-index: 3;
  transform: translate(-50%, -50%);
  border-radius: 999px;
  pointer-events: none;
  will-change: transform, opacity;
}
#\${SLIDER_POP_ID} .gk-const-star-btn.is-anchor-star .gk-const-gem-wrap::before {
  width: 36px;
  height: 1.1px;
  background: linear-gradient(90deg, transparent 0%, rgba(167, 139, 250, 0.52) 28%, rgba(255, 255, 255, 0.88) 50%, rgba(103, 232, 249, 0.52) 72%, transparent 100%);
  box-shadow: 0 0 5px rgba(167, 139, 250, 0.48);
  animation: gkMrCrossFlareX 3.85s ease-in-out -1.5s infinite;
}
#\${SLIDER_POP_ID} .gk-const-star-btn.is-anchor-star .gk-const-gem-wrap::after {
  width: 1.1px;
  height: 36px;
  background: linear-gradient(180deg, transparent 0%, rgba(103, 232, 249, 0.52) 28%, rgba(255, 255, 255, 0.88) 50%, rgba(167, 139, 250, 0.52) 72%, transparent 100%);
  box-shadow: 0 0 5px rgba(129, 140, 248, 0.48);
  animation: gkMrCrossFlareY 3.85s ease-in-out -1.5s infinite;
}
#\${SLIDER_POP_ID} .gk-const-star-btn.is-anchor-star.is-hover-target:not(.is-primary-ascended) .gk-const-gem-wrap {
  opacity: 1 !important;
}
#\${SLIDER_POP_ID} .gk-const-star-btn.is-anchor-star.is-hover-target:not(.is-primary-ascended) .gk-const-gem {
  animation: none !important;
  transform: scale(1.22) !important;
  filter: brightness(1.24) saturate(1.48) contrast(1.08) drop-shadow(0 0 11px rgba(192, 132, 252, 0.86)) drop-shadow(0 0 20px rgba(129, 140, 248, 0.58)) drop-shadow(0 0 5px rgba(125, 211, 252, 0.84)) !important;
}
#\${SLIDER_POP_ID} .gk-const-star-btn.is-primary-ascended .gk-const-gem-wrap {
  width: 42px !important;
  height: 42px !important;
  opacity: 1 !important;
}
#\${SLIDER_POP_ID} .gk-const-star-btn.is-primary-ascended .gk-const-gem {
  width: 40px !important;
  height: 40px !important;
  will-change: transform, opacity !important;
  animation: gkMrAscendedGemTwinkle 3.0s ease-in-out -0.4s infinite !important;
  filter: brightness(1.28) saturate(1.54) contrast(1.08) drop-shadow(0 0 12px rgba(232, 121, 249, 0.90)) drop-shadow(0 0 24px rgba(139, 92, 246, 0.72)) drop-shadow(0 0 6px rgba(125, 211, 252, 0.94)) !important;
}
#\${SLIDER_POP_ID} .gk-const-star-btn.is-primary-ascended .gk-const-primary-flare {
  width: 64px !important;
  height: 64px !important;
  border: 1px solid rgba(216, 180, 254, 0.52) !important;
  background: radial-gradient(circle, rgba(255, 255, 255, 0.78) 0%, rgba(232, 121, 249, 0.42) 26%, rgba(168, 85, 247, 0.28) 48%, rgba(56, 189, 248, 0.14) 68%, transparent 84%) !important;
  box-shadow: 0 0 24px -2px rgba(192, 132, 252, 0.68), inset 0 0 14px rgba(224, 242, 254, 0.34) !important;
  animation: gkMrStarTwinkle 3.0s ease-in-out -0.4s infinite !important;
}
/* 升华主星四向爆发天文十字衍射星芒 */
#\${SLIDER_POP_ID} .gk-const-star-btn.is-primary-ascended .gk-const-gem-wrap::before {
  width: 66px;
  height: 1.8px;
  background: linear-gradient(90deg, transparent 0%, rgba(232, 121, 249, 0.78) 24%, rgba(255, 255, 255, 0.98) 50%, rgba(103, 232, 249, 0.80) 76%, transparent 100%);
  box-shadow: 0 0 10px rgba(232, 121, 249, 0.82), 0 0 4px rgba(255, 255, 255, 0.90);
  animation: gkMrCrossFlareX 3.0s ease-in-out -0.4s infinite;
}
#\${SLIDER_POP_ID} .gk-const-star-btn.is-primary-ascended .gk-const-gem-wrap::after {
  width: 1.8px;
  height: 66px;
  background: linear-gradient(180deg, transparent 0%, rgba(103, 232, 249, 0.80) 24%, rgba(255, 255, 255, 0.98) 50%, rgba(232, 121, 249, 0.78) 76%, transparent 100%);
  box-shadow: 0 0 10px rgba(139, 92, 246, 0.82), 0 0 4px rgba(255, 255, 255, 0.90);
  animation: gkMrCrossFlareY 3.0s ease-in-out -0.4s infinite;
}

/* 浅色模式下第 4 颗星保留柔和冰透彩钻与清透白晕，确保浅底质感丰盈且不锁死闪烁动画 */
:is(html[data-gk-scheme="light"] #\${SLIDER_POP_ID}, #\${SLIDER_POP_ID}[data-gk-mr-scheme="light"]) .gk-const-star-btn.is-anchor-star .gk-const-gem-wrap {
  width: 34px !important;
  height: 34px !important;
  opacity: 1 !important;
}
:is(html[data-gk-scheme="light"] #\${SLIDER_POP_ID}, #\${SLIDER_POP_ID}[data-gk-mr-scheme="light"]) .gk-const-star-btn.is-anchor-star .gk-const-gem {
  width: 32px !important;
  height: 32px !important;
  filter: brightness(1.14) saturate(1.42) contrast(1.06) drop-shadow(0 0 8px rgba(139, 92, 246, 0.78)) drop-shadow(0 0 4px rgba(56, 189, 248, 0.72)) !important;
}
:is(html[data-gk-scheme="light"] #\${SLIDER_POP_ID}, #\${SLIDER_POP_ID}[data-gk-mr-scheme="light"]) .gk-const-primary-flare {
  width: 38px !important;
  height: 38px !important;
  background: radial-gradient(circle, rgba(255, 255, 255, 0.92) 0%, rgba(167, 139, 250, 0.44) 40%, rgba(56, 189, 248, 0.22) 66%, transparent 84%) !important;
}
:is(html[data-gk-scheme="light"] #\${SLIDER_POP_ID}, #\${SLIDER_POP_ID}[data-gk-mr-scheme="light"]) .gk-const-star-btn.is-primary-ascended .gk-const-gem-wrap {
  width: 44px !important;
  height: 44px !important;
}
:is(html[data-gk-scheme="light"] #\${SLIDER_POP_ID}, #\${SLIDER_POP_ID}[data-gk-mr-scheme="light"]) .gk-const-star-btn.is-primary-ascended .gk-const-gem {
  width: 42px !important;
  height: 42px !important;
  filter: brightness(1.22) saturate(1.54) contrast(1.06) !important;
}
:is(html[data-gk-scheme="light"] #\${SLIDER_POP_ID}, #\${SLIDER_POP_ID}[data-gk-mr-scheme="light"]) .gk-const-star-btn.is-primary-ascended .gk-const-primary-flare {
  width: 68px !important;
  height: 68px !important;
  border: 0 !important;
  box-shadow: none !important;
  background: radial-gradient(circle, rgba(255, 255, 255, 0.98) 0%, rgba(232, 121, 249, 0.62) 28%, rgba(139, 92, 246, 0.44) 52%, rgba(56, 189, 248, 0.22) 72%, transparent 88%) !important;
}
:is(html[data-gk-scheme="light"] #\${SLIDER_POP_ID}, #\${SLIDER_POP_ID}[data-gk-mr-scheme="light"]) .gk-const-star-btn.is-primary-ascended .gk-const-gem-wrap::before {
  width: 58px;
  height: 2.2px;
  background: linear-gradient(90deg, transparent 0%, rgba(192, 132, 252, 0.85) 26%, #FFFFFF 50%, rgba(56, 189, 248, 0.85) 74%, transparent 100%);
  box-shadow: 0 0 10px rgba(232, 121, 249, 0.95);
}
:is(html[data-gk-scheme="light"] #\${SLIDER_POP_ID}, #\${SLIDER_POP_ID}[data-gk-mr-scheme="light"]) .gk-const-star-btn.is-primary-ascended .gk-const-gem-wrap::after {
  width: 2.2px;
  height: 58px;
  background: linear-gradient(180deg, transparent 0%, rgba(56, 189, 248, 0.85) 26%, #FFFFFF 50%, rgba(192, 132, 252, 0.85) 74%, transparent 100%);
  box-shadow: 0 0 10px rgba(139, 92, 246, 0.95);
}

/* 档位标签：深空清晰锐利银灰 -> 冰白 -> 聚焦纯星白 */
#\${SLIDER_POP_ID} .gk-const-lbl {
  position: absolute !important;
  left: 50% !important;
  top: calc(100% - 3px) !important;
  transform: translateX(-50%) !important;
  pointer-events: none !important;
  font-size: 10.5px !important;
  font-weight: 600 !important;
  line-height: 1.15 !important;
  letter-spacing: 0.02em !important;
  white-space: nowrap !important;
  color: rgba(148, 163, 184, 0.56) !important;
  text-shadow: 0 1px 2px rgba(2, 6, 23, 0.82) !important;
}
:is(html[data-gk-scheme="light"] #\${SLIDER_POP_ID}, #\${SLIDER_POP_ID}[data-gk-mr-scheme="light"]) .gk-const-lbl {
  font-weight: 700 !important;
  color: rgba(71, 85, 105, 0.74) !important;
  text-shadow: 0 0 6px rgba(255, 255, 255, 0.98), 0 1px 2px rgba(255, 255, 255, 0.98) !important;
}
#\${SLIDER_POP_ID} .gk-const-star-btn.is-lit .gk-const-lbl {
  color: rgba(203, 213, 225, 0.88) !important;
  font-weight: 700 !important;
}
#\${SLIDER_POP_ID} .gk-const-star-btn.is-anchor-star:not(.is-primary-ascended) .gk-const-lbl {
  color: rgba(165, 180, 252, 0.66) !important;
  font-weight: 600 !important;
}
:is(html[data-gk-scheme="light"] #\${SLIDER_POP_ID}, #\${SLIDER_POP_ID}[data-gk-mr-scheme="light"]) .gk-const-star-btn:is(.is-lit, .is-anchor-star) .gk-const-lbl {
  color: #5B21B6 !important;
  font-weight: 700 !important;
}
#\${SLIDER_POP_ID} .gk-const-star-btn:is(.is-current, .is-hover-target, .is-primary-ascended) .gk-const-lbl {
  color: #F8FAFC !important;
  font-weight: 800 !important;
  text-shadow: 0 0 8px rgba(129, 140, 248, 0.58), 0 1px 2px rgba(2, 6, 23, 0.92) !important;
}
:is(html[data-gk-scheme="light"] #\${SLIDER_POP_ID}, #\${SLIDER_POP_ID}[data-gk-mr-scheme="light"]) .gk-const-star-btn:is(.is-current, .is-hover-target, .is-primary-ascended) .gk-const-lbl {
  color: #4C1D95 !important;
  text-shadow: 0 0 8px rgba(255, 255, 255, 0.98), 0 0 10px rgba(167, 139, 250, 0.65) !important;
}

/* ==================== 范式 ①：0 背板宏大全息星盘弧（大彩钻压低在输入框顶边内，星轨向上大气舒展） ==================== */
#\${SLIDER_POP_ID}[data-gk-paradigm="astrolabe-arc"] {
  width: 272px !important;
}
#\${SLIDER_POP_ID} .gk-astro-stage {
  position: relative !important;
  width: 260px !important;
  height: 146px !important;
  margin: 0 auto !important;
  touch-action: none !important;
  cursor: pointer !important;
}
#\${SLIDER_POP_ID} .gk-astro-svg {
  position: absolute !important;
  inset: 0 !important;
  width: 100% !important;
  height: 100% !important;
  overflow: visible !important;
  pointer-events: none !important;
}
#\${SLIDER_POP_ID} .gk-astro-star-btn {
  appearance: none !important;
  position: absolute !important;
  transform: translate(-50%, -50%) !important;
  border: 0 !important;
  background: transparent !important;
  padding: 6px !important;
  cursor: pointer !important;
  display: flex !important;
  flex-direction: column !important;
  align-items: center !important;
  gap: 3px !important;
  color: rgba(203, 213, 225, 0.82) !important;
  transition: transform 0.16s cubic-bezier(0.22, 1, 0.36, 1), color 0.16s ease !important;
}
#\${SLIDER_POP_ID} .gk-astro-dot {
  width: 9.5px !important;
  height: 9.5px !important;
  border-radius: 999px !important;
  background: rgba(148, 163, 184, 0.32) !important;
  border: 1.4px solid rgba(203, 213, 225, 0.45) !important;
  transition: transform var(--gk-dur-fast, 160ms) var(--gk-ease-out, cubic-bezier(0.22, 1, 0.36, 1)), background var(--gk-dur-fast, 160ms) ease, border-color var(--gk-dur-fast, 160ms) ease, box-shadow var(--gk-dur-fast, 160ms) ease !important;
}
#\${SLIDER_POP_ID} .gk-astro-star-btn.is-passed .gk-astro-dot {
  background: #818CF8 !important;
  border-color: #E0E7FF !important;
  box-shadow: 0 0 8px rgba(129, 140, 248, 0.65) !important;
}
#\${SLIDER_POP_ID} .gk-astro-star-btn.is-active .gk-astro-dot {
  transform: scale(1.32) !important;
  background: radial-gradient(circle, #FFFFFF 24%, #A78BFA 66%, #38BDF8 100%) !important;
  border-color: #F8FAFC !important;
  box-shadow: 0 0 0 3px rgba(129, 140, 248, 0.22), 0 0 12px rgba(167, 139, 250, 0.82) !important;
}
#\${SLIDER_POP_ID} .gk-astro-lbl {
  font-size: 11px !important;
  font-weight: 700 !important;
  line-height: 1.1 !important;
  white-space: nowrap !important;
  color: rgba(148, 163, 184, 0.72) !important;
  text-shadow: 0 1px 3px rgba(2, 6, 23, 0.86) !important;
}
#\${SLIDER_POP_ID} .gk-astro-star-btn:is(.is-active, .is-hover-target) .gk-astro-lbl {
  color: #F8FAFC !important;
  text-shadow: 0 0 8px rgba(129, 140, 248, 0.62), 0 1px 2px rgba(2, 6, 23, 0.92) !important;
}
#\${SLIDER_POP_ID} .gk-astro-core {
  position: absolute !important;
  left: 130px !important;
  top: 114px !important;
  transform: translate(-50%, -50%) !important;
  display: flex !important;
  flex-direction: column !important;
  align-items: center !important;
  pointer-events: none !important;
}
#\${SLIDER_POP_ID} .gk-astro-gem {
  width: 44px !important;
  height: 44px !important;
  object-fit: contain !important;
  animation: gkMrGemFloat 3.2s ease-in-out infinite !important;
  transition: filter 0.22s ease, transform 0.22s cubic-bezier(0.22, 1, 0.36, 1) !important;
}
#\${SLIDER_POP_ID} .gk-astro-readout {
  margin-top: 2px !important;
  font-size: 11.5px !important;
  font-weight: 800 !important;
  line-height: 1.1 !important;
  letter-spacing: 0.04em !important;
  color: #E2E8F0 !important;
  white-space: nowrap !important;
  text-shadow: 0 0 8px rgba(129, 140, 248, 0.56), 0 1px 2px rgba(2, 6, 23, 0.92) !important;
}

/* ==================== 范式 ②：0 背板大气全息同心引力环（居中大彩钻严控在输入框顶边内） ==================== */
#\${SLIDER_POP_ID}[data-gk-paradigm="gravity-core"] {
  width: 214px !important;
}
#\${SLIDER_POP_ID} .gk-grav-stage {
  position: relative !important;
  width: 172px !important;
  height: 172px !important;
  margin: 2px auto 0 !important;
  border-radius: 999px !important;
  cursor: pointer !important;
  touch-action: none !important;
}
#\${SLIDER_POP_ID} .gk-grav-ring {
  position: absolute !important;
  left: 50% !important;
  top: 50% !important;
  transform: translate(-50%, -50%) !important;
  border-radius: 999px !important;
  border: 1.25px dashed rgba(148, 163, 184, 0.24) !important;
  background: transparent !important;
  pointer-events: none !important;
  transition: transform var(--gk-dur-base, 220ms) var(--gk-ease-out, cubic-bezier(0.22, 1, 0.36, 1)), border-color var(--gk-dur-base, 220ms) ease, box-shadow var(--gk-dur-base, 220ms) ease !important;
}
#\${SLIDER_POP_ID} .gk-grav-ring.is-lit {
  border-style: solid !important;
  border-color: rgba(96, 165, 250, 0.52) !important;
  box-shadow: 0 0 10px -3px rgba(56, 189, 248, 0.32) !important;
}
#\${SLIDER_POP_ID} .gk-grav-ring.is-active {
  border-width: 1.8px !important;
  border-color: #38BDF8 !important;
  box-shadow: 0 0 15px -2px rgba(56, 189, 248, 0.54) !important;
}
#\${SLIDER_POP_ID} .gk-grav-tag {
  position: absolute !important;
  left: 50% !important;
  top: -8px !important;
  transform: translateX(-50%) !important;
  padding: 1px 6px !important;
  border-radius: 999px !important;
  font-size: 9.5px !important;
  font-weight: 700 !important;
  line-height: 1.35 !important;
  background: rgba(11, 17, 34, 0.84) !important;
  border: 1px solid rgba(148, 163, 184, 0.26) !important;
  color: rgba(203, 213, 225, 0.82) !important;
  white-space: nowrap !important;
}
#\${SLIDER_POP_ID} .gk-grav-ring:is(.is-active, .is-hover-target) .gk-grav-tag {
  border-color: rgba(125, 211, 252, 0.78) !important;
  color: #F8FAFC !important;
  background: linear-gradient(135deg, rgba(30, 64, 175, 0.92), rgba(79, 70, 229, 0.92)) !important;
  box-shadow: 0 0 10px -1px rgba(56, 189, 248, 0.58) !important;
}
#\${SLIDER_POP_ID} .gk-grav-core {
  position: absolute !important;
  left: 50% !important;
  top: 50% !important;
  transform: translate(-50%, -50%) !important;
  width: 44px !important;
  height: 44px !important;
  display: flex !important;
  align-items: center !important;
  justify-content: center !important;
  pointer-events: none !important;
}
#\${SLIDER_POP_ID} .gk-grav-gem {
  width: 40px !important;
  height: 40px !important;
  object-fit: contain !important;
  animation: gkMrGemFloat 3s ease-in-out infinite !important;
  transition: transform 0.22s cubic-bezier(0.22, 1, 0.36, 1), filter 0.22s ease !important;
}

/* ==================== 范式 ③：0 背板大气悬浮算力晶簇阵 ==================== */
#\${SLIDER_POP_ID}[data-gk-paradigm="crystal-array"] {
  width: 278px !important;
}
#\${SLIDER_POP_ID} .gk-crys-stage {
  position: relative !important;
  display: flex !important;
  align-items: flex-end !important;
  justify-content: space-between !important;
  gap: 8px !important;
  padding: 8px 6px 2px !important;
  height: 78px !important;
  touch-action: none !important;
  cursor: pointer !important;
}
#\${SLIDER_POP_ID} .gk-crys-bridge {
  position: absolute !important;
  left: 24px !important;
  right: 24px !important;
  bottom: 30px !important;
  height: 2.5px !important;
  border-radius: 999px !important;
  background: rgba(148, 163, 184, 0.18) !important;
  overflow: hidden !important;
  pointer-events: none !important;
}
#\${SLIDER_POP_ID} .gk-crys-bridge-fill {
  width: 100% !important;
  height: 100% !important;
  border-radius: 999px !important;
  background: linear-gradient(90deg, #38BDF8, #818CF8, #C084FC, #F472B6) !important;
  background-size: 200% 100% !important;
  animation: gkMrPrismFlow 3.6s linear infinite !important;
  box-shadow: 0 0 8px rgba(129, 140, 248, 0.68) !important;
  transform-origin: left center !important;
  transition: transform var(--gk-dur-base, 220ms) var(--gk-ease-out, cubic-bezier(0.22, 1, 0.36, 1)) !important;
}
#\${SLIDER_POP_ID} .gk-crys-node {
  appearance: none !important;
  position: relative !important;
  z-index: 2 !important;
  flex: 1 !important;
  border: 0 !important;
  background: transparent !important;
  padding: 2px !important;
  display: flex !important;
  flex-direction: column !important;
  align-items: center !important;
  justify-content: flex-end !important;
  gap: 5px !important;
  cursor: pointer !important;
  color: rgba(148, 163, 184, 0.62) !important;
}
#\${SLIDER_POP_ID} .gk-crys-gem-wrap {
  position: relative !important;
  display: flex !important;
  align-items: center !important;
  justify-content: center !important;
  transition: transform 0.22s cubic-bezier(0.22, 1, 0.36, 1) !important;
}
#\${SLIDER_POP_ID} .gk-crys-gem {
  object-fit: contain !important;
  opacity: 0.22;
  filter: grayscale(0.72) brightness(0.62);
  transition: opacity var(--gk-dur-base, 220ms) ease, filter var(--gk-dur-base, 220ms) ease, transform var(--gk-dur-base, 220ms) var(--gk-ease-out, cubic-bezier(0.22, 1, 0.36, 1)) !important;
}
#\${SLIDER_POP_ID} .gk-crys-node.is-lit .gk-crys-gem {
  opacity: 0.94 !important;
  filter: brightness(0.98) saturate(1.18) contrast(1.06) drop-shadow(0 0 7px rgba(129, 140, 248, 0.58)) !important;
}
#\${SLIDER_POP_ID} .gk-crys-node.is-lit .gk-crys-gem-wrap {
  transform: translateY(-4px) !important;
}
#\${SLIDER_POP_ID} .gk-crys-node.is-active .gk-crys-gem-wrap {
  transform: translateY(-6px) scale(1.08) !important;
}
#\${SLIDER_POP_ID} .gk-crys-node.is-active .gk-crys-gem {
  opacity: 1 !important;
  filter: brightness(1.06) saturate(1.28) contrast(1.08) drop-shadow(0 0 9px rgba(192, 132, 252, 0.72)) drop-shadow(0 0 4px rgba(56, 189, 248, 0.62)) !important;
}
#\${SLIDER_POP_ID} .gk-crys-lbl {
  font-size: 11px !important;
  font-weight: 700 !important;
  line-height: 1.1 !important;
  white-space: nowrap !important;
  text-shadow: 0 1px 2px rgba(2, 6, 23, 0.86) !important;
}
#\${SLIDER_POP_ID} .gk-crys-node.is-lit .gk-crys-lbl {
  color: rgba(203, 213, 225, 0.88) !important;
}
#\${SLIDER_POP_ID} .gk-crys-node:is(.is-active, .is-hover-target) .gk-crys-lbl {
  color: #F8FAFC !important;
  text-shadow: 0 0 8px rgba(129, 140, 248, 0.62), 0 1px 2px rgba(2, 6, 23, 0.92) !important;
}

/* 结束 3 套凌空全息范式样式 */

/* ---------- 3. 原生模型主菜单 / 二级子菜单 / 配额条 / 思考折叠卡全联动 ---------- */
html[data-gk-theme]:not([data-gk-model-style="native"]) [data-gk-mr-menu="main"] {
  min-width: 332px !important;
  max-width: min(420px, calc(100vw - 24px)) !important;
  padding: 8px !important;
  overflow: visible !important;
  position: relative !important;
  border-radius: 16px !important;
  background: color-mix(in srgb, var(--gk-popover-bg, var(--glass)) 92%, #0F172A 8%) !important;
  border: 1px solid color-mix(in srgb, var(--gk-role-primary) 34%, var(--glass-border, var(--border))) !important;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.12), 0 20px 48px -14px var(--gk-role-glow), 0 12px 32px rgba(2, 6, 23, 0.42) !important;
  backdrop-filter: blur(22px) saturate(155%) !important;
}
html[data-gk-theme][data-gk-scheme="light"]:not([data-gk-model-style="native"]) [data-gk-mr-menu="main"] {
  background: color-mix(in srgb, var(--gk-popover-bg, var(--glass)) 96%, #FFFFFF 4%) !important;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.92), 0 16px 38px -14px var(--gk-role-glow), 0 10px 26px rgba(15, 23, 42, 0.14) !important;
}
html[data-gk-theme]:not([data-gk-model-style="native"]) [data-gk-mr-menu="submenu"] {
  min-width: 232px !important;
  max-width: min(336px, calc(100vw - 24px)) !important;
  padding: 7px !important;
  border-radius: 14px !important;
  background: color-mix(in srgb, var(--gk-popover-bg, var(--glass)) 92%, #0F172A 8%) !important;
  border: 1px solid color-mix(in srgb, var(--gk-role-primary) 32%, var(--glass-border, var(--border))) !important;
  backdrop-filter: blur(22px) saturate(155%) !important;
}
html[data-gk-theme][data-gk-scheme="light"]:not([data-gk-model-style="native"]) [data-gk-mr-menu="submenu"] {
  background: color-mix(in srgb, var(--gk-popover-bg, var(--glass)) 96%, #FFFFFF 4%) !important;
}
html[data-gk-theme][data-gk-model-style="horology-vernier"] [data-gk-mr-menu] {
  border-radius: 10px !important;
  border-color: rgba(45, 212, 191, 0.36) !important;
}
html[data-gk-theme]:not([data-gk-model-style="native"]) [data-gk-mr-menu] [data-gk-mr-item="1"] {
  position: relative !important;
  display: flex !important;
  align-items: center !important;
  gap: 7px !important;
  min-height: 34px !important;
  padding: 6px 10px !important;
  margin: 2px 0 !important;
  border-radius: 10px !important;
  border: 1px solid transparent !important;
  line-height: 1.35 !important;
  white-space: nowrap !important;
  transition: background 0.16s ease, border-color 0.16s ease, transform 0.16s ease !important;
}
html[data-gk-theme]:not([data-gk-model-style="native"]) [data-gk-mr-menu] [data-gk-mr-item="1"] > * {
  min-width: 0;
  white-space: nowrap !important;
}
html[data-gk-theme]:not([data-gk-model-style="native"]) [data-gk-mr-menu] [data-gk-mr-item="1"] [data-gk-mr-effort-badge],
html[data-gk-theme]:not([data-gk-model-style="native"]) [data-gk-mr-menu] [data-gk-mr-item="1"] [data-gk-mr-tag],
html[data-gk-theme]:not([data-gk-model-style="native"]) [data-gk-mr-menu] [data-gk-mr-item="1"] svg {
  flex-shrink: 0 !important;
}
html[data-gk-theme]:not([data-gk-model-style="native"]) [data-gk-mr-item="1"][data-gk-mr-family]::before {
  content: "";
  display: inline-block;
  width: 7px;
  height: 7px;
  border-radius: 999px;
  flex-shrink: 0;
  margin-right: 2px;
  background: linear-gradient(135deg, var(--gk-mr-fc, var(--gk-role-primary)), var(--gk-mr-fc2, var(--gk-role-accent2)));
  box-shadow: 0 0 9px var(--gk-mr-fglow, var(--gk-role-glow));
}
html[data-gk-theme]:not([data-gk-model-style="native"]) [data-gk-mr-item="1"][data-gk-mr-family="orchestrator"]::before {
  width: 9px;
  height: 9px;
  border-radius: 3px;
  transform: rotate(45deg);
  background: linear-gradient(135deg, #EC4899, #8B5CF6, #38BDF8);
}
html[data-gk-theme]:not([data-gk-model-style="native"]) [data-gk-mr-item="1"]:is(:hover, [data-highlighted], [data-active="true"]) {
  background: linear-gradient(95deg, color-mix(in srgb, var(--gk-mr-fc, var(--gk-role-primary)) 18%, transparent), color-mix(in srgb, var(--gk-mr-fc2, var(--gk-role-accent2)) 8%, transparent) 72%, transparent) !important;
  border-color: color-mix(in srgb, var(--gk-mr-fc, var(--gk-role-primary)) 34%, transparent) !important;
  transform: translateX(2px) !important;
}
html[data-gk-theme]:not([data-gk-model-style="native"]) [data-gk-mr-item="1"][data-gk-mr-selected="1"] {
  background: linear-gradient(95deg, color-mix(in srgb, var(--gk-mr-fc, var(--gk-role-primary)) 22%, transparent), color-mix(in srgb, var(--gk-mr-fc2, var(--gk-role-accent2)) 11%, transparent) 78%, transparent) !important;
  border-color: color-mix(in srgb, var(--gk-mr-fc, var(--gk-role-primary)) 46%, transparent) !important;
  box-shadow: inset 3px 0 0 var(--gk-mr-fc, var(--gk-role-primary)) !important;
}
/* 菜单内推理档位徽章与状态标签 */
html[data-gk-theme]:not([data-gk-model-style="native"]) [data-gk-mr-effort-badge] {
  display: inline-flex !important;
  align-items: center !important;
  padding: 1px 7px !important;
  border-radius: 999px !important;
  font-size: 10.5px !important;
  font-weight: 700 !important;
  border: 1px solid transparent !important;
}
html[data-gk-theme]:not([data-gk-model-style="native"]) [data-gk-mr-effort-badge="max"],
html[data-gk-theme]:not([data-gk-model-style="native"]) [data-gk-mr-effort-badge="xhigh"],
html[data-gk-theme]:not([data-gk-model-style="native"]) [data-gk-mr-effort-badge="high"] {
  background: linear-gradient(135deg, rgba(168, 85, 247, 0.24), rgba(236, 72, 153, 0.22)) !important;
  border-color: rgba(192, 132, 252, 0.48) !important;
  color: #E9D5FF !important;
}
html[data-gk-theme][data-gk-scheme="light"]:not([data-gk-model-style="native"]) [data-gk-mr-effort-badge="max"],
html[data-gk-theme][data-gk-scheme="light"]:not([data-gk-model-style="native"]) [data-gk-mr-effort-badge="xhigh"],
html[data-gk-theme][data-gk-scheme="light"]:not([data-gk-model-style="native"]) [data-gk-mr-effort-badge="high"] {
  background: linear-gradient(135deg, rgba(139, 92, 246, 0.16), rgba(236, 72, 153, 0.14)) !important;
  color: #6D28D9 !important;
}
html[data-gk-theme]:not([data-gk-model-style="native"]) [data-gk-mr-effort-badge="medium"] {
  background: rgba(56, 189, 248, 0.16) !important;
  border-color: rgba(56, 189, 248, 0.38) !important;
  color: #BAE6FD !important;
}
html[data-gk-theme][data-gk-scheme="light"]:not([data-gk-model-style="native"]) [data-gk-mr-effort-badge="medium"] {
  color: #0369A1 !important;
}
html[data-gk-theme]:not([data-gk-model-style="native"]) [data-gk-mr-effort-badge="low"],
html[data-gk-theme]:not([data-gk-model-style="native"]) [data-gk-mr-effort-badge="minimal"] {
  background: rgba(45, 212, 191, 0.13) !important;
  border-color: rgba(45, 212, 191, 0.32) !important;
  color: #99F6E4 !important;
}
html[data-gk-theme][data-gk-scheme="light"]:not([data-gk-model-style="native"]) [data-gk-mr-effort-badge="low"],
html[data-gk-theme][data-gk-scheme="light"]:not([data-gk-model-style="native"]) [data-gk-mr-effort-badge="minimal"] {
  color: #0F766E !important;
}
html[data-gk-theme]:not([data-gk-model-style="native"]) [data-gk-mr-tag] {
  display: inline-flex !important;
  align-items: center !important;
  padding: 1px 6px !important;
  border-radius: 999px !important;
  font-size: 10px !important;
  font-weight: 700 !important;
  border: 1px solid transparent !important;
}
html[data-gk-theme]:not([data-gk-model-style="native"]) [data-gk-mr-tag="new"] {
  background: rgba(16, 185, 129, 0.16) !important; border-color: rgba(52, 211, 153, 0.42) !important; color: #6EE7B7 !important;
}
html[data-gk-theme][data-gk-scheme="light"]:not([data-gk-model-style="native"]) [data-gk-mr-tag="new"] { color: #047857 !important; }
html[data-gk-theme]:not([data-gk-model-style="native"]) [data-gk-mr-tag="leaving"] {
  background: rgba(245, 158, 11, 0.16) !important; border-color: rgba(251, 191, 36, 0.42) !important; color: #FDE68A !important;
}
html[data-gk-theme][data-gk-scheme="light"]:not([data-gk-model-style="native"]) [data-gk-mr-tag="leaving"] { color: #B45309 !important; }
html[data-gk-theme]:not([data-gk-model-style="native"]) [data-gk-mr-tag="notice"] {
  background: rgba(99, 102, 241, 0.16) !important; border-color: rgba(129, 140, 248, 0.38) !important; color: #C7D2FE !important;
}
html[data-gk-theme][data-gk-scheme="light"]:not([data-gk-model-style="native"]) [data-gk-mr-tag="notice"] { color: #4338CA !important; }

/* Tooltip & View Usage 配额卡片条 */
html[data-gk-theme]:not([data-gk-model-style="native"]) [data-gk-mr-tooltip="1"] {
  border-radius: 12px !important;
  padding: 8px 11px !important;
  background: color-mix(in srgb, var(--gk-popover-bg, var(--glass)) 94%, var(--gk-role-primary) 6%) !important;
  border: 1px solid color-mix(in srgb, var(--gk-role-primary) 38%, var(--glass-border, var(--border))) !important;
  box-shadow: 0 14px 32px -10px var(--gk-role-glow), 0 8px 20px rgba(0, 0, 0, 0.28) !important;
  backdrop-filter: blur(20px) saturate(150%) !important;
  color: var(--foreground) !important;
}
html[data-gk-theme]:not([data-gk-model-style="native"]) [data-gk-mr-usage-row="1"] {
  margin-top: 6px !important;
  padding: 8px 10px !important;
  border-radius: 11px !important;
  background: linear-gradient(125deg, color-mix(in srgb, var(--gk-role-primary) 13%, var(--secondary)), color-mix(in srgb, var(--gk-role-accent2, #38bdf8) 9%, var(--card))) !important;
  border: 1px solid color-mix(in srgb, var(--gk-role-primary) 30%, var(--border)) !important;
  display: flex !important;
  flex-direction: column !important;
  align-items: stretch !important;
  gap: 5px !important;
}
html[data-gk-theme]:not([data-gk-model-style="native"]) .\${USAGE_METER_CLASS} {
  display: flex !important;
  flex-direction: column !important;
  gap: 4px !important;
  width: 100% !important;
  pointer-events: none !important;
}
html[data-gk-theme]:not([data-gk-model-style="native"]) .\${USAGE_METER_CLASS} .gk-mr-um-row {
  display: flex !important;
  align-items: center !important;
  justify-content: space-between !important;
  font-size: 10.5px !important;
  color: var(--muted-foreground) !important;
}
html[data-gk-theme]:not([data-gk-model-style="native"]) .\${USAGE_METER_CLASS} .gk-mr-um-state.is-low { color: #F59E0B !important; font-weight: 700 !important; }
html[data-gk-theme]:not([data-gk-model-style="native"]) .\${USAGE_METER_CLASS} .gk-mr-um-state.is-reset { color: #10B981 !important; font-weight: 700 !important; }
html[data-gk-theme]:not([data-gk-model-style="native"]) .\${USAGE_METER_CLASS} .gk-mr-um-track {
  width: 100% !important; height: 5px !important; border-radius: 999px !important; overflow: hidden !important;
  background: color-mix(in srgb, var(--foreground) 12%, transparent) !important;
}
html[data-gk-theme]:not([data-gk-model-style="native"]) .\${USAGE_METER_CLASS} .gk-mr-um-fill {
  width: 100% !important;
  height: 100% !important; border-radius: 999px !important;
  background: var(--gk-role-gradient, linear-gradient(90deg, #38BDF8, #8B5CF6, #EC4899)) !important;
  transform-origin: left center !important;
  transition: transform var(--gk-dur-slow, 280ms) var(--gk-ease-out, cubic-bezier(0.22, 1, 0.36, 1)) !important;
}
html[data-gk-theme]:not([data-gk-model-style="native"]) .\${USAGE_METER_CLASS}[data-quota="low"] .gk-mr-um-fill {
  background: linear-gradient(90deg, #F59E0B, #EF4444) !important;
}

/* 对话流「思考/推理过程」折叠卡同步 4 套范式配色 */
html[data-gk-theme]:not([data-gk-model-style="native"]) body [data-testid="thinking-collapsible-trigger"] {
  position: relative !important;
  overflow: hidden !important;
  display: inline-flex !important;
  align-items: center !important;
  gap: 6px !important;
  padding: 5px 12px !important;
  border-radius: 999px !important;
  background: linear-gradient(120deg, color-mix(in srgb, var(--gk-role-primary) 14%, var(--card)), color-mix(in srgb, var(--gk-role-accent2, #38bdf8) 8%, var(--card))) !important;
  border: 1px solid color-mix(in srgb, var(--gk-role-primary) 34%, var(--border)) !important;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.14), 0 4px 14px -8px var(--gk-role-glow) !important;
}
html[data-gk-theme][data-gk-model-style="horology-vernier"] body [data-testid="thinking-collapsible-trigger"] {
  border-radius: 7px !important;
  border-color: rgba(45, 212, 191, 0.40) !important;
  box-shadow: inset 3px 0 0 #2DD4BF !important;
}
html[data-gk-theme]:not([data-gk-model-style="native"]):not([data-gk-motion="off"]) body [data-testid="thinking-collapsible-trigger"][data-gk-mr-thinking-live="1"]::after {
  content: "";
  position: absolute;
  inset: 0;
  width: 48%;
  pointer-events: none;
  background: linear-gradient(90deg, transparent, color-mix(in srgb, var(--gk-role-primary) 26%, rgba(255, 255, 255, 0.22)), transparent);
  animation: gkMrThinkingSweep 1.85s ease-in-out infinite;
}
html[data-gk-theme]:not([data-gk-model-style="native"]) body [data-testid="thinking-collapsible-trigger"][aria-expanded="true"] + div {
  margin: 8px 0 12px 4px !important;
  padding: 12px 16px !important;
  border-radius: 14px !important;
  border: 1px solid color-mix(in srgb, var(--gk-role-primary) 26%, var(--border)) !important;
  border-left: 3px solid var(--gk-role-primary) !important;
  border-image: none !important;
  background: linear-gradient(150deg, color-mix(in srgb, var(--card) 92%, var(--gk-role-primary) 8%), color-mix(in srgb, var(--card) 95%, var(--gk-role-accent2, #38bdf8) 5%)) !important;
}
html[data-gk-theme][data-gk-model-style="horology-vernier"] body [data-testid="thinking-collapsible-trigger"][aria-expanded="true"] + div {
  border-radius: 9px !important;
  border-left-color: #2DD4BF !important;
}

/* ==================== 4. 独立单控件包：4 套高保真「模型选择器」浮层 (#gemineko-model-selector-pop) ==================== */
@keyframes gkMsFloatSprite {
  0%, 100% { transform: translateY(0px); }
  50% { transform: translateY(-4px); }
}
@keyframes gkMsPulsarRing {
  0% { transform: translate(-50%, -50%) scale(0.84); opacity: 0.72; }
  100% { transform: translate(-50%, -50%) scale(1.64); opacity: 0; }
}
#\${SLIDER_POP_ID} .gk-const-res-badge {
  text-align: center !important;
  font-size: 10px !important;
  font-weight: 700 !important;
  line-height: 1.2 !important;
  margin-bottom: 2px !important;
  letter-spacing: 0.02em !important;
  pointer-events: none !important;
  text-shadow: 0 1px 4px rgba(2, 6, 23, 0.85) !important;
}
:is(html[data-gk-scheme="light"] #\${SLIDER_POP_ID}, #\${SLIDER_POP_ID}[data-gk-mr-scheme="light"]) .gk-const-res-badge {
  text-shadow: 0 0 6px rgba(255, 255, 255, 0.96) !important;
}
#\${MODEL_POP_ID} {
  position: fixed !important;
  z-index: var(--gk-z-popover, 2147483610) !important;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif !important;
  user-select: none !important;
  color: #E2E8F0 !important;
  opacity: 0;
  transform: translateY(8px) scale(0.97);
  pointer-events: none;
  transition: opacity var(--gk-dur-fast, 160ms) ease, transform var(--gk-dur-base, 220ms) var(--gk-ease-out, cubic-bezier(0.22, 1, 0.36, 1)) !important;
}
#\${MODEL_POP_ID}.is-open {
  opacity: 1 !important;
  transform: translateY(0) scale(1) !important;
  pointer-events: auto !important;
}
#\${MODEL_POP_ID}[data-gk-mr-scheme="light"] {
  color: #1E293B !important;
}
#\${MODEL_POP_ID} .gk-ms-glass {
  border-radius: 18px !important;
  padding: 12px !important;
  background: linear-gradient(160deg, rgba(14, 19, 38, 0.92), rgba(10, 14, 29, 0.96)) !important;
  border: 1px solid rgba(165, 180, 252, 0.24) !important;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.10), 0 26px 58px -16px rgba(2, 6, 23, 0.85), 0 0 34px -14px var(--ms-glow, rgba(139, 92, 246, 0.42)) !important;
  backdrop-filter: blur(26px) saturate(160%) !important;
}
#\${MODEL_POP_ID}[data-gk-mr-scheme="light"] .gk-ms-glass {
  background: linear-gradient(160deg, rgba(255, 255, 255, 0.93), rgba(246, 247, 255, 0.96)) !important;
  border: 1px solid rgba(139, 92, 246, 0.22) !important;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.98), 0 22px 48px -16px rgba(79, 70, 229, 0.22), 0 6px 16px -6px rgba(15, 23, 42, 0.08) !important;
}
#\${MODEL_POP_ID} .gk-ms-topbar {
  display: flex !important;
  align-items: center !important;
  justify-content: space-between !important;
  gap: 8px !important;
  margin-bottom: 10px !important;
  padding: 0 2px !important;
}
#\${MODEL_POP_ID} .gk-ms-title {
  display: inline-flex !important;
  align-items: center !important;
  gap: 6px !important;
  font-size: 12px !important;
  font-weight: 800 !important;
  letter-spacing: 0.01em !important;
}
#\${MODEL_POP_ID} .gk-ms-tools {
  display: inline-flex !important;
  align-items: center !important;
  gap: 4px !important;
}
#\${MODEL_POP_ID} .gk-ms-mini-btn {
  appearance: none !important;
  border: 1px solid rgba(148, 163, 184, 0.22) !important;
  background: rgba(15, 23, 42, 0.56) !important;
  color: rgba(203, 213, 225, 0.84) !important;
  border-radius: 999px !important;
  height: 20px !important;
  padding: 0 7px !important;
  font-size: 10.5px !important;
  font-weight: 700 !important;
  cursor: pointer !important;
  display: inline-flex !important;
  align-items: center !important;
  gap: 3px !important;
  transition: color var(--gk-dur-fast, 160ms) ease, border-color var(--gk-dur-fast, 160ms) ease, background var(--gk-dur-fast, 160ms) ease, box-shadow var(--gk-dur-fast, 160ms) ease, transform var(--gk-dur-fast, 160ms) var(--gk-ease-out, cubic-bezier(0.22, 1, 0.36, 1)) !important;
}
#\${MODEL_POP_ID}[data-gk-mr-scheme="light"] .gk-ms-mini-btn {
  background: rgba(255, 255, 255, 0.84) !important;
  border-color: rgba(139, 92, 246, 0.22) !important;
  color: #475569 !important;
}
#\${MODEL_POP_ID} .gk-ms-mini-btn:hover {
  border-color: rgba(167, 139, 250, 0.62) !important;
  color: #FFFFFF !important;
  background: rgba(99, 102, 241, 0.36) !important;
}
#\${MODEL_POP_ID}[data-gk-mr-scheme="light"] .gk-ms-mini-btn:hover {
  color: #4C1D95 !important;
  background: rgba(139, 92, 246, 0.14) !important;
}
#\${MODEL_POP_ID} .gk-ms-mini-btn.is-active {
  color: #FFFFFF !important;
  border-color: transparent !important;
  background: linear-gradient(135deg, #6366F1, #A855F7) !important;
  box-shadow: 0 0 10px -2px rgba(139, 92, 246, 0.72) !important;
}
#\${MODEL_POP_ID} .gk-ms-eff-pill {
  appearance: none !important;
  font-size: 10px !important;
  font-weight: 700 !important;
  padding: 1.5px 6.5px !important;
  border-radius: 999px !important;
  border: 1px solid rgba(148, 163, 184, 0.18) !important;
  background: rgba(15, 23, 42, 0.56) !important;
  color: rgba(148, 163, 184, 0.82) !important;
  cursor: pointer !important;
  transition: color var(--gk-dur-fast, 160ms) ease, border-color var(--gk-dur-fast, 160ms) ease, background var(--gk-dur-fast, 160ms) ease, box-shadow var(--gk-dur-fast, 160ms) ease !important;
}
#\${MODEL_POP_ID}[data-gk-mr-scheme="light"] .gk-ms-eff-pill {
  background: rgba(241, 245, 249, 0.90) !important;
  border-color: rgba(148, 163, 184, 0.26) !important;
  color: #64748B !important;
}
#\${MODEL_POP_ID} .gk-ms-eff-pill:hover {
  color: #FFFFFF !important;
  border-color: var(--c1, #8B5CF6) !important;
}
#\${MODEL_POP_ID}[data-gk-mr-scheme="light"] .gk-ms-eff-pill:hover {
  color: #312E81 !important;
}
#\${MODEL_POP_ID} .gk-ms-eff-pill.is-on {
  color: #FFFFFF !important;
  border-color: transparent !important;
  background: linear-gradient(135deg, var(--c1, #8B5CF6), var(--c2, #38BDF8)) !important;
  box-shadow: 0 0 10px -2px var(--c1, rgba(139, 92, 246, 0.7)) !important;
}
#\${MODEL_POP_ID} .gk-ms-quota {
  margin-top: 9px !important;
  padding: 7px 10px !important;
  border-radius: 11px !important;
  display: flex !important;
  align-items: center !important;
  justify-content: space-between !important;
  gap: 10px !important;
  font-size: 11px !important;
  background: rgba(15, 23, 42, 0.56) !important;
  border: 1px solid rgba(148, 163, 184, 0.15) !important;
  cursor: pointer !important;
  transition: border-color 0.16s ease, background 0.16s ease !important;
}
#\${MODEL_POP_ID}[data-gk-mr-scheme="light"] .gk-ms-quota {
  background: rgba(241, 245, 249, 0.84) !important;
  border-color: rgba(139, 92, 246, 0.16) !important;
}
#\${MODEL_POP_ID} .gk-ms-quota:hover {
  border-color: rgba(167, 139, 250, 0.52) !important;
}
#\${MODEL_POP_ID} .gk-ms-quota-bar {
  flex: 1 !important;
  height: 5px !important;
  border-radius: 999px !important;
  overflow: hidden !important;
  background: rgba(148, 163, 184, 0.20) !important;
}
#\${MODEL_POP_ID} .gk-ms-quota-fill {
  height: 100% !important;
  border-radius: 999px !important;
  background: linear-gradient(90deg, #38BDF8, #8B5CF6, #EC4899) !important;
}

/* 形态 A：🐾 猫娘点将编队台（character-roster · 官方默认） */
#\${MODEL_POP_ID} .gk-ms-roster-grid {
  display: grid !important;
  grid-template-columns: 204px 1fr !important;
  gap: 11px !important;
  width: 556px !important;
  max-width: calc(100vw - 44px) !important;
  align-items: stretch !important;
}
#\${MODEL_POP_ID} .gk-ms-stage-card {
  position: relative !important;
  box-sizing: border-box !important;
  height: 348px !important;
  min-height: 348px !important;
  max-height: 348px !important;
  overflow: hidden !important;
  border-radius: 14px !important;
  padding: 10px !important;
  display: flex !important;
  flex-direction: column !important;
  justify-content: space-between !important;
  background: radial-gradient(85% 68% at 50% 34%, color-mix(in srgb, var(--c1, #8B5CF6) 24%, transparent), transparent 72%), rgba(12, 17, 35, 0.72) !important;
  border: 1px solid color-mix(in srgb, var(--c1, #8B5CF6) 38%, transparent) !important;
}
#\${MODEL_POP_ID}[data-gk-mr-scheme="light"] .gk-ms-stage-card {
  background: radial-gradient(85% 68% at 50% 34%, color-mix(in srgb, var(--c1, #8B5CF6) 15%, transparent), transparent 72%), rgba(248, 250, 255, 0.90) !important;
}
#\${MODEL_POP_ID} .gk-ms-stage-header {
  display: flex !important;
  align-items: center !important;
  justify-content: space-between !important;
  gap: 6px !important;
  font-size: 10px !important;
  flex-shrink: 0 !important;
}
#\${MODEL_POP_ID} .gk-ms-sprite-wrap {
  position: relative !important;
  height: 122px !important;
  flex-shrink: 0 !important;
  display: flex !important;
  align-items: center !important;
  justify-content: center !important;
  margin: 0 !important;
}
#\${MODEL_POP_ID} .gk-ms-sprite-halo {
  position: absolute !important;
  width: 104px !important;
  height: 104px !important;
  border-radius: 999px !important;
  background: var(--c1, #8B5CF6) !important;
  filter: blur(28px) !important;
  opacity: 0.36 !important;
  pointer-events: none !important;
}
#\${MODEL_POP_ID} .gk-ms-sprite-img {
  position: relative !important;
  z-index: 2 !important;
  display: block !important;
  width: 118px !important;
  height: 118px !important;
  opacity: 1 !important;
  visibility: visible !important;
  object-fit: contain !important;
  animation: gkMsFloatSprite 3.4s ease-in-out infinite !important;
  filter: drop-shadow(0 10px 16px rgba(2, 6, 23, 0.42)) !important;
}
#\${MODEL_POP_ID} .gk-ms-sprite-img[data-ms-broken="1"] {
  display: none !important;
}
#\${MODEL_POP_ID} .gk-ms-sprite-fallback {
  position: relative !important;
  z-index: 2 !important;
  display: none !important;
  align-items: center !important;
  justify-content: center !important;
}
#\${MODEL_POP_ID} .gk-ms-sprite-fallback.is-visible {
  display: flex !important;
}
#\${MODEL_POP_ID} .gk-ms-stat-row {
  display: flex !important;
  align-items: center !important;
  gap: 6px !important;
  font-size: 10px !important;
  margin-top: 3px !important;
}
#\${MODEL_POP_ID} .gk-ms-stat-track {
  flex: 1 !important;
  height: 4px !important;
  border-radius: 999px !important;
  overflow: hidden !important;
  background: rgba(148, 163, 184, 0.18) !important;
}
#\${MODEL_POP_ID} .gk-ms-stage-body {
  flex: 1 1 auto !important;
  min-height: 0 !important;
  display: flex !important;
  flex-direction: column !important;
  justify-content: flex-end !important;
  overflow: hidden !important;
}
#\${MODEL_POP_ID} .gk-ms-stage-info {
  flex: 0 0 auto !important;
}
#\${MODEL_POP_ID} .gk-ms-stage-name {
  font-size: 13px !important;
  font-weight: 900 !important;
  line-height: 1.2 !important;
  overflow: hidden !important;
  text-overflow: ellipsis !important;
  white-space: nowrap !important;
}
#\${MODEL_POP_ID} .gk-ms-stage-tagline {
  font-size: 10px !important;
  opacity: 0.68 !important;
  margin-top: 2px !important;
  line-height: 1.3 !important;
  max-height: 40px !important;
  overflow-y: auto !important;
  overscroll-behavior: contain !important;
  scrollbar-width: none !important;
}
#\${MODEL_POP_ID} .gk-ms-stage-tagline::-webkit-scrollbar {
  display: none !important;
}
#\${MODEL_POP_ID} .gk-ms-stage-controls {
  flex: 0 1 auto !important;
  min-height: 32px !important;
  max-height: 108px !important;
  overflow-y: auto !important;
  overscroll-behavior: contain !important;
  padding: 0 3px 2px 0 !important;
  scrollbar-width: thin !important;
  scrollbar-color: rgba(167, 139, 250, 0.48) transparent !important;
}
#\${MODEL_POP_ID} .gk-ms-stage-controls::-webkit-scrollbar {
  width: 5px !important;
}
#\${MODEL_POP_ID} .gk-ms-stage-controls::-webkit-scrollbar-track {
  background: transparent !important;
}
#\${MODEL_POP_ID} .gk-ms-stage-controls::-webkit-scrollbar-thumb {
  border-radius: 999px !important;
  background: rgba(167, 139, 250, 0.48) !important;
}
#\${MODEL_POP_ID}[data-gk-mr-scheme="light"] .gk-ms-stage-controls {
  scrollbar-color: rgba(124, 58, 237, 0.38) transparent !important;
}
#\${MODEL_POP_ID}[data-gk-mr-scheme="light"] .gk-ms-stage-controls::-webkit-scrollbar-thumb {
  background: rgba(124, 58, 237, 0.38) !important;
}
#\${MODEL_POP_ID} .gk-ms-roster-list {
  display: flex !important;
  flex-direction: column !important;
  gap: 3px !important;
  max-height: 306px !important;
  overflow-y: auto !important;
  overscroll-behavior: contain !important;
  padding-right: 2px !important;
}
#\${MODEL_POP_ID} .gk-ms-group-lbl {
  font-size: 9.5px !important;
  font-weight: 800 !important;
  opacity: 0.48 !important;
  letter-spacing: 0.06em !important;
  padding: 4px 6px 1px !important;
}
#\${MODEL_POP_ID} .gk-ms-roster-row {
  display: flex !important;
  align-items: center !important;
  gap: 7px !important;
  padding: 5.5px 8px !important;
  border-radius: 9px !important;
  border: 1px solid transparent !important;
  cursor: pointer !important;
  transition: background var(--gk-dur-fast, 160ms) ease, border-color var(--gk-dur-fast, 160ms) ease, box-shadow var(--gk-dur-fast, 160ms) ease !important;
}
#\${MODEL_POP_ID} .gk-ms-roster-row:hover {
  background: rgba(30, 41, 59, 0.56) !important;
}
#\${MODEL_POP_ID}[data-gk-mr-scheme="light"] .gk-ms-roster-row:hover {
  background: rgba(139, 92, 246, 0.08) !important;
}
#\${MODEL_POP_ID} .gk-ms-roster-row.is-selected {
  background: linear-gradient(90deg, color-mix(in srgb, var(--c1, #8B5CF6) 22%, transparent), rgba(15, 23, 42, 0.20)) !important;
  border-color: color-mix(in srgb, var(--c1, #8B5CF6) 46%, transparent) !important;
  box-shadow: inset 3px 0 0 var(--c1, #8B5CF6) !important;
}
#\${MODEL_POP_ID}[data-gk-mr-scheme="light"] .gk-ms-roster-row.is-selected {
  background: linear-gradient(90deg, color-mix(in srgb, var(--c1, #8B5CF6) 14%, transparent), rgba(255, 255, 255, 0.72)) !important;
}
#\${MODEL_POP_ID} .gk-ms-sym {
  width: 22px !important;
  height: 22px !important;
  border-radius: 6px !important;
  display: inline-flex !important;
  align-items: center !important;
  justify-content: center !important;
  font-size: 10px !important;
  font-weight: 900 !important;
  flex-shrink: 0 !important;
  background: color-mix(in srgb, var(--c1, #8B5CF6) 18%, transparent) !important;
  border: 1px solid color-mix(in srgb, var(--c1, #8B5CF6) 42%, transparent) !important;
  color: var(--c1, #A78BFA) !important;
}

/* 形态 B：◈ 星穹元素晶格舱（element-matrix） */
#\${MODEL_POP_ID} .gk-ms-elem-wrap {
  width: 520px !important;
  max-width: calc(100vw - 44px) !important;
}
#\${MODEL_POP_ID} .gk-ms-elem-grid {
  display: grid !important;
  grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
  gap: 8px !important;
}
#\${MODEL_POP_ID} .gk-ms-elem-tile {
  position: relative !important;
  overflow: hidden !important;
  border-radius: 12px !important;
  padding: 9px 10px 8px !important;
  background: linear-gradient(145deg, rgba(24, 31, 56, 0.68), rgba(15, 20, 38, 0.74)) !important;
  border: 1px solid rgba(148, 163, 184, 0.15) !important;
  cursor: pointer !important;
  transition: transform var(--gk-dur-fast, 160ms) var(--gk-ease-out, cubic-bezier(0.22, 1, 0.36, 1)), border-color var(--gk-dur-fast, 160ms) ease, background var(--gk-dur-fast, 160ms) ease, box-shadow var(--gk-dur-fast, 160ms) ease !important;
}
#\${MODEL_POP_ID}[data-gk-mr-scheme="light"] .gk-ms-elem-tile {
  background: linear-gradient(145deg, rgba(255, 255, 255, 0.92), rgba(245, 247, 255, 0.86)) !important;
  border-color: rgba(148, 163, 184, 0.24) !important;
}
#\${MODEL_POP_ID} .gk-ms-elem-tile:hover {
  transform: translateY(-1.5px) !important;
  border-color: color-mix(in srgb, var(--c1, #8B5CF6) 56%, transparent) !important;
}
#\${MODEL_POP_ID} .gk-ms-elem-tile.is-selected {
  border-color: color-mix(in srgb, var(--c1, #8B5CF6) 72%, #fff 12%) !important;
  background: linear-gradient(145deg, color-mix(in srgb, var(--c1, #8B5CF6) 20%, rgba(20, 26, 48, 0.92)), rgba(15, 20, 38, 0.94)) !important;
  box-shadow: 0 10px 24px -12px color-mix(in srgb, var(--c1, #8B5CF6) 58%, transparent) !important;
}
#\${MODEL_POP_ID}[data-gk-mr-scheme="light"] .gk-ms-elem-tile.is-selected {
  background: linear-gradient(145deg, color-mix(in srgb, var(--c1, #8B5CF6) 11%, #FFFFFF), rgba(248, 246, 255, 0.96)) !important;
}
#\${MODEL_POP_ID} .gk-ms-elem-wm {
  position: absolute !important;
  right: 7px !important;
  top: -2px !important;
  font-size: 28px !important;
  font-weight: 900 !important;
  line-height: 1 !important;
  color: var(--c1, #8B5CF6) !important;
  opacity: 0.09 !important;
  pointer-events: none !important;
}

/* 形态 C：✦ 宇宙星系跃迁图（galaxy-map · 0 背板凌空星图） */
#\${MODEL_POP_ID} .gk-ms-galaxy-wrap {
  width: 590px !important;
  max-width: calc(100vw - 36px) !important;
}
#\${MODEL_POP_ID} .gk-ms-galaxy-stage {
  position: relative !important;
  width: 100% !important;
  height: 248px !important;
  border-radius: 18px !important;
  background: radial-gradient(75% 75% at 50% 50%, rgba(15, 23, 48, 0.56), rgba(9, 13, 28, 0.18) 72%, transparent 100%) !important;
}
#\${MODEL_POP_ID}[data-gk-mr-scheme="light"] .gk-ms-galaxy-stage {
  background: radial-gradient(75% 75% at 50% 50%, rgba(255, 255, 255, 0.72), rgba(243, 240, 255, 0.24) 72%, transparent 100%) !important;
}
#\${MODEL_POP_ID} .gk-ms-star-node {
  appearance: none !important;
  border: 0 !important;
  background: transparent !important;
  position: absolute !important;
  transform: translate(-50%, -50%) !important;
  display: flex !important;
  flex-direction: column !important;
  align-items: center !important;
  cursor: pointer !important;
  transition: transform 0.2s cubic-bezier(0.22, 1, 0.36, 1) !important;
}
#\${MODEL_POP_ID} .gk-ms-star-node:is(:hover, .is-selected) {
  transform: translate(-50%, -50%) scale(1.16) !important;
  z-index: 12 !important;
}
#\${MODEL_POP_ID} .gk-ms-pulsar {
  position: absolute !important;
  left: 50% !important;
  top: 50% !important;
  width: 30px !important;
  height: 30px !important;
  border-radius: 999px !important;
  border: 1px solid var(--c1, #EC4899) !important;
  animation: gkMsPulsarRing 2.4s ease-out infinite !important;
  pointer-events: none !important;
}

/* 形态 D：🃏 棱镜光卡扇（prism-fan · 弧形光学牌堆 + 滚轮切卡） */
#\${MODEL_POP_ID} .gk-ms-fan-wrap {
  width: 580px !important;
  max-width: calc(100vw - 36px) !important;
}
#\${MODEL_POP_ID} .gk-ms-fan-stage {
  position: relative !important;
  width: 100% !important;
  height: 224px !important;
}
#\${MODEL_POP_ID} .gk-ms-fan-card {
  position: absolute !important;
  left: 50% !important;
  bottom: 14px !important;
  width: 128px !important;
  height: 172px !important;
  border-radius: 15px !important;
  padding: 9px !important;
  display: flex !important;
  flex-direction: column !important;
  justify-content: space-between !important;
  background: linear-gradient(155deg, rgba(20, 26, 49, 0.90), rgba(11, 15, 32, 0.95)) !important;
  border: 1px solid rgba(165, 180, 252, 0.22) !important;
  box-shadow: 0 16px 32px -14px rgba(2, 6, 23, 0.85) !important;
  backdrop-filter: blur(18px) saturate(155%) !important;
  cursor: pointer !important;
  transform-origin: center 228px !important;
  transition: transform 0.30s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.24s ease, border-color 0.24s ease, box-shadow 0.24s ease !important;
}
#\${MODEL_POP_ID}[data-gk-mr-scheme="light"] .gk-ms-fan-card {
  background: linear-gradient(155deg, rgba(255, 255, 255, 0.94), rgba(243, 240, 255, 0.95)) !important;
  border-color: rgba(139, 92, 246, 0.22) !important;
  box-shadow: 0 14px 28px -12px rgba(99, 102, 241, 0.20) !important;
}
#\${MODEL_POP_ID} .gk-ms-fan-card.is-focus {
  border-color: color-mix(in srgb, var(--c1, #8B5CF6) 76%, #fff 16%) !important;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.20), 0 22px 44px -14px color-mix(in srgb, var(--c1, #8B5CF6) 64%, transparent) !important;
}

/* 无容器模型选择器共通与 5 套新形态（彻底零背板黑盒 · 柔边溶底星钻 Logo · 纯净无工具栏） */
#\${MODEL_POP_ID}[data-gk-ms-frameless="1"] {
  background: transparent !important;
  border: 0 !important;
  box-shadow: none !important;
  backdrop-filter: none !important;
  padding: 0 !important;
}
#\${MODEL_POP_ID}[data-gk-ms-frameless="1"] .gk-ms-fl-stage {
  position: relative !important;
  background: transparent !important;
  border: 0 !important;
  box-shadow: none !important;
  overflow: visible !important;
}
#\${MODEL_POP_ID}[data-gk-ms-frameless="1"] .gk-ms-fl-stage::before {
  content: "" !important;
  position: absolute !important;
  inset: -52px -68px !important;
  z-index: 0 !important;
  pointer-events: none !important;
  background: radial-gradient(ellipse 54% 52% at 50% 50%, rgba(7, 9, 22, 0.94) 0%, rgba(9, 12, 28, 0.82) 44%, rgba(9, 12, 28, 0.36) 68%, transparent 96%) !important;
  backdrop-filter: blur(16px) saturate(135%) !important;
  -webkit-backdrop-filter: blur(16px) saturate(135%) !important;
  -webkit-mask-image: radial-gradient(ellipse 50% 50% at 50% 50%, #000 0%, #000 44%, rgba(0, 0, 0, 0.72) 66%, transparent 94%) !important;
  mask-image: radial-gradient(ellipse 50% 50% at 50% 50%, #000 0%, #000 44%, rgba(0, 0, 0, 0.72) 66%, transparent 94%) !important;
}
#\${MODEL_POP_ID}[data-gk-ms-frameless="1"][data-gk-mr-scheme="light"] .gk-ms-fl-stage::before {
  background: radial-gradient(ellipse 54% 52% at 50% 50%, rgba(248, 250, 255, 0.94) 0%, rgba(246, 244, 255, 0.82) 44%, rgba(244, 240, 255, 0.34) 68%, transparent 96%) !important;
}
#\${MODEL_POP_ID}[data-gk-ms-frameless="1"] .gk-ms-fl-stage.gk-ms-fl-aurora::before {
  inset: -34px -52px !important;
}
#\${MODEL_POP_ID}[data-gk-ms-frameless="1"] .gk-ms-fl-stage > * {
  position: relative !important;
  z-index: 2 !important;
}
#\${MODEL_POP_ID} .gk-ms-fl-corner-actions {
  display: flex !important;
  align-items: center !important;
  justify-content: flex-end !important;
  gap: 8px !important;
  margin-top: 2px !important;
  opacity: 0.42 !important;
  transition: opacity var(--gk-dur-fast, 160ms) ease !important;
}
#\${MODEL_POP_ID}:hover .gk-ms-fl-corner-actions,
#\${MODEL_POP_ID} .gk-ms-fl-corner-actions:focus-within {
  opacity: 0.96 !important;
}
#\${MODEL_POP_ID} .gk-ms-fl-native-link {
  appearance: none !important;
  border: 0 !important;
  background: transparent !important;
  color: rgba(148, 163, 184, 0.85) !important;
  font-size: 10px !important;
  font-weight: 700 !important;
  padding: 2px 5px !important;
  cursor: pointer !important;
  white-space: nowrap !important;
  text-shadow: 0 1px 8px rgba(2, 6, 23, 0.96) !important;
  transition: color var(--gk-dur-fast, 160ms) ease !important;
}
#\${MODEL_POP_ID} .gk-ms-fl-native-link:hover {
  color: #FFFFFF !important;
}
#\${MODEL_POP_ID}[data-gk-mr-scheme="light"] .gk-ms-fl-native-link {
  color: rgba(71, 85, 105, 0.82) !important;
  text-shadow: 0 1px 8px rgba(255, 255, 255, 0.96) !important;
}
#\${MODEL_POP_ID}[data-gk-mr-scheme="light"] .gk-ms-fl-native-link:hover {
  color: #312E81 !important;
}
#\${MODEL_POP_ID} .gk-ms-brand-logo-wrap {
  position: relative !important;
  display: inline-flex !important;
  align-items: center !important;
  justify-content: center !important;
  pointer-events: none !important;
}
#\${MODEL_POP_ID} .gk-ms-brand-logo-halo {
  position: absolute !important;
  inset: -18% !important;
  border-radius: 999px !important;
  background: radial-gradient(circle, color-mix(in srgb, var(--c1, #8B5CF6) 52%, transparent), color-mix(in srgb, var(--c2, #38BDF8) 20%, transparent) 46%, transparent 72%) !important;
  filter: blur(18px) !important;
  opacity: 0.72 !important;
  pointer-events: none !important;
}
#\${MODEL_POP_ID} .gk-ms-brand-logo {
  position: relative !important;
  z-index: 2 !important;
  display: block !important;
  object-fit: contain !important;
  -webkit-mask-image: radial-gradient(circle at 50% 50%, #000 44%, rgba(0, 0, 0, 0.72) 60%, transparent 78%) !important;
  mask-image: radial-gradient(circle at 50% 50%, #000 44%, rgba(0, 0, 0, 0.72) 60%, transparent 78%) !important;
  mix-blend-mode: lighten !important;
  filter: drop-shadow(0 0 14px color-mix(in srgb, var(--c1, #8B5CF6) 64%, transparent)) saturate(1.12) !important;
  animation: gkMsFloatSprite 3.8s ease-in-out infinite !important;
}
#\${MODEL_POP_ID}[data-gk-mr-scheme="light"] .gk-ms-brand-logo {
  mix-blend-mode: normal !important;
  filter: drop-shadow(0 4px 12px color-mix(in srgb, var(--c1, #8B5CF6) 36%, transparent)) !important;
}
#\${MODEL_POP_ID} .gk-ms-fl-eff-row {
  display: inline-flex !important;
  align-items: center !important;
  gap: 8px !important;
  white-space: nowrap !important;
}
#\${MODEL_POP_ID} .gk-ms-fl-eff-dot {
  appearance: none !important;
  border: 0 !important;
  background: transparent !important;
  color: rgba(203, 213, 225, 0.70) !important;
  font-size: 10.5px !important;
  font-weight: 700 !important;
  padding: 2px 4px !important;
  cursor: pointer !important;
  display: inline-flex !important;
  align-items: center !important;
  gap: 4px !important;
  white-space: nowrap !important;
  text-shadow: 0 1px 4px rgba(2, 6, 23, 0.98), 0 0 12px rgba(2, 6, 23, 0.92) !important;
  transition: color var(--gk-dur-fast, 160ms) ease, transform var(--gk-dur-fast, 160ms) var(--gk-ease-out, cubic-bezier(0.22, 1, 0.36, 1)), text-shadow var(--gk-dur-fast, 160ms) ease !important;
}
#\${MODEL_POP_ID}[data-gk-mr-scheme="light"] .gk-ms-fl-eff-dot {
  color: rgba(51, 65, 85, 0.80) !important;
  text-shadow: 0 1px 8px rgba(255, 255, 255, 0.98) !important;
}
#\${MODEL_POP_ID} .gk-ms-fl-eff-dot:hover {
  color: #FFFFFF !important;
  transform: translateY(-1px) !important;
}
#\${MODEL_POP_ID}[data-gk-mr-scheme="light"] .gk-ms-fl-eff-dot:hover {
  color: #312E81 !important;
}
#\${MODEL_POP_ID} .gk-ms-fl-eff-dot.is-on {
  color: #FFFFFF !important;
  text-shadow: 0 0 12px var(--c1, #A78BFA), 0 0 4px #FFFFFF !important;
}
#\${MODEL_POP_ID}[data-gk-mr-scheme="light"] .gk-ms-fl-eff-dot.is-on {
  color: #5B21B6 !important;
  text-shadow: 0 0 10px color-mix(in srgb, var(--c1, #8B5CF6) 45%, transparent) !important;
}
#\${MODEL_POP_ID} .gk-ms-fl-pip {
  width: 6px !important;
  height: 6px !important;
  border-radius: 999px !important;
  background: currentColor !important;
  opacity: 0.45 !important;
  flex-shrink: 0 !important;
  transition: transform var(--gk-dur-fast, 160ms) ease, opacity var(--gk-dur-fast, 160ms) ease !important;
}
#\${MODEL_POP_ID} .gk-ms-fl-eff-dot.is-on .gk-ms-fl-pip {
  opacity: 1 !important;
  transform: scale(1.32) !important;
  background: linear-gradient(135deg, var(--c1, #8B5CF6), var(--c2, #38BDF8)) !important;
  box-shadow: 0 0 10px var(--c1, #8B5CF6) !important;
}
#\${MODEL_POP_ID} .gk-ms-fl-quota-pill {
  appearance: none !important;
  border: 0 !important;
  background: transparent !important;
  display: inline-flex !important;
  align-items: center !important;
  gap: 5px !important;
  padding: 2px 4px !important;
  font-size: 10px !important;
  font-weight: 700 !important;
  white-space: nowrap !important;
  cursor: pointer !important;
  color: rgba(203, 213, 225, 0.78) !important;
  text-shadow: 0 1px 4px rgba(2, 6, 23, 0.98), 0 0 12px rgba(2, 6, 23, 0.92) !important;
  transition: color var(--gk-dur-fast, 160ms) ease !important;
}
#\${MODEL_POP_ID}[data-gk-mr-scheme="light"] .gk-ms-fl-quota-pill {
  color: rgba(51, 65, 85, 0.84) !important;
  text-shadow: 0 1px 8px rgba(255, 255, 255, 0.98) !important;
}
#\${MODEL_POP_ID} .gk-ms-fl-quota-pill:hover {
  color: #FFFFFF !important;
}
#\${MODEL_POP_ID}[data-gk-mr-scheme="light"] .gk-ms-fl-quota-pill:hover {
  color: #4C1D95 !important;
}

/* 新形态 1：⌒ 星穹光弧扇（celestial-arc · 开放式半圆日晷折扇 + 放射扇骨光束） */
#\${MODEL_POP_ID} .gk-ms-fl-arc {
  width: 560px !important;
  max-width: calc(100vw - 36px) !important;
}
#\${MODEL_POP_ID} .gk-ms-fl-arc-canvas {
  position: relative !important;
  width: 100% !important;
  height: 252px !important;
  background: transparent !important;
}
#\${MODEL_POP_ID} .gk-ms-fl-arc-node {
  appearance: none !important;
  border: 0 !important;
  background: transparent !important;
  position: absolute !important;
  display: inline-flex !important;
  align-items: center !important;
  gap: 6px !important;
  padding: 2px 4px !important;
  color: rgba(226, 232, 240, 0.88) !important;
  font-size: 11.5px !important;
  font-weight: 700 !important;
  white-space: nowrap !important;
  cursor: pointer !important;
  text-shadow: 0 1px 4px rgba(2, 6, 23, 0.98), 0 0 14px rgba(2, 6, 23, 0.95) !important;
  transition: transform var(--gk-dur-fast, 160ms) var(--gk-ease-out, cubic-bezier(0.22, 1, 0.36, 1)), color var(--gk-dur-fast, 160ms) ease, text-shadow var(--gk-dur-fast, 160ms) ease !important;
}
#\${MODEL_POP_ID}[data-gk-mr-scheme="light"] .gk-ms-fl-arc-node {
  color: #1E293B !important;
  text-shadow: 0 1px 10px rgba(255, 255, 255, 0.98) !important;
}
#\${MODEL_POP_ID} .gk-ms-fl-arc-node:is(:hover, .is-focus, .is-selected) {
  color: #FFFFFF !important;
  text-shadow: 0 0 14px var(--c1, #A78BFA), 0 1px 4px rgba(2, 6, 23, 0.98) !important;
}
#\${MODEL_POP_ID}[data-gk-mr-scheme="light"] .gk-ms-fl-arc-node:is(:hover, .is-focus, .is-selected) {
  color: #4C1D95 !important;
}
#\${MODEL_POP_ID} .gk-ms-fl-orb {
  width: 20px !important;
  height: 20px !important;
  border-radius: 999px !important;
  display: inline-flex !important;
  align-items: center !important;
  justify-content: center !important;
  font-size: 9px !important;
  font-weight: 900 !important;
  color: #FFFFFF !important;
  background: radial-gradient(circle at 32% 32%, #FFFFFF 0%, var(--c1, #8B5CF6) 54%, var(--c2, #38BDF8) 100%) !important;
  box-shadow: 0 0 12px color-mix(in srgb, var(--c1, #8B5CF6) 76%, transparent) !important;
  flex-shrink: 0 !important;
}

/* 新形态 2：✶ 星座跃迁光树（constellation-tree） */
#\${MODEL_POP_ID} .gk-ms-fl-tree {
  width: 530px !important;
  max-width: calc(100vw - 36px) !important;
}
#\${MODEL_POP_ID} .gk-ms-fl-tree-canvas {
  position: relative !important;
  width: 100% !important;
  height: 266px !important;
  background: transparent !important;
}
#\${MODEL_POP_ID} .gk-ms-fl-tree-node {
  appearance: none !important;
  border: 0 !important;
  background: transparent !important;
  position: absolute !important;
  transform: translate(-50%, -50%) !important;
  display: inline-flex !important;
  align-items: center !important;
  gap: 6px !important;
  padding: 3px 6px !important;
  font-size: 11.5px !important;
  font-weight: 700 !important;
  color: rgba(226, 232, 240, 0.88) !important;
  white-space: nowrap !important;
  cursor: pointer !important;
  text-shadow: 0 1px 4px rgba(2, 6, 23, 0.98), 0 0 14px rgba(2, 6, 23, 0.95) !important;
  transition: transform var(--gk-dur-fast, 160ms) var(--gk-ease-out, cubic-bezier(0.22, 1, 0.36, 1)), color var(--gk-dur-fast, 160ms) ease !important;
}
#\${MODEL_POP_ID}[data-gk-mr-scheme="light"] .gk-ms-fl-tree-node {
  color: #1E293B !important;
  text-shadow: 0 1px 10px rgba(255, 255, 255, 0.98) !important;
}
#\${MODEL_POP_ID} .gk-ms-fl-tree-node:is(:hover, .is-focus, .is-selected) {
  color: #FFFFFF !important;
  transform: translate(-50%, -50%) scale(1.08) !important;
  text-shadow: 0 0 14px var(--c1, #A78BFA), 0 1px 4px rgba(2, 6, 23, 0.98) !important;
}
#\${MODEL_POP_ID}[data-gk-mr-scheme="light"] .gk-ms-fl-tree-node:is(:hover, .is-focus, .is-selected) {
  color: #4C1D95 !important;
}

/* 新形态 3：〰 悬浮光丝阶梯（floating-silk） */
#\${MODEL_POP_ID} .gk-ms-fl-silk {
  width: 500px !important;
  max-width: calc(100vw - 36px) !important;
}
#\${MODEL_POP_ID} .gk-ms-fl-silk-stage {
  position: relative !important;
  display: grid !important;
  grid-template-columns: 142px 1fr !important;
  gap: 20px !important;
  align-items: center !important;
  padding: 6px 4px !important;
  background: transparent !important;
}
#\${MODEL_POP_ID} .gk-ms-fl-silk-row {
  position: relative !important;
  padding: 6px 4px 7px !important;
  cursor: pointer !important;
  color: rgba(203, 213, 225, 0.80) !important;
  text-shadow: 0 1px 4px rgba(2, 6, 23, 0.98), 0 0 14px rgba(2, 6, 23, 0.95) !important;
  transition: color var(--gk-dur-fast, 160ms) ease, transform var(--gk-dur-fast, 160ms) var(--gk-ease-out, cubic-bezier(0.22, 1, 0.36, 1)) !important;
}
#\${MODEL_POP_ID}[data-gk-mr-scheme="light"] .gk-ms-fl-silk-row {
  color: #334155 !important;
  text-shadow: 0 1px 10px rgba(255, 255, 255, 0.98) !important;
}
#\${MODEL_POP_ID} .gk-ms-fl-silk-row:is(:hover, .is-focus, .is-selected) {
  color: #FFFFFF !important;
  transform: translateX(4px) !important;
}
#\${MODEL_POP_ID}[data-gk-mr-scheme="light"] .gk-ms-fl-silk-row:is(:hover, .is-focus, .is-selected) {
  color: #3B0764 !important;
}
#\${MODEL_POP_ID} .gk-ms-fl-silk-row.is-focus::after {
  content: "" !important;
  position: absolute !important;
  left: 4px !important;
  right: 12px !important;
  bottom: 0 !important;
  height: 1.5px !important;
  border-radius: 999px !important;
  background: linear-gradient(90deg, var(--c1, #EC4899), var(--c2, #38BDF8), transparent) !important;
  box-shadow: 0 0 12px var(--c1, #EC4899) !important;
}

/* 新形态 4：◎ 环轨星穹舞台（orbital-halo · 强 3D -14° 倾斜土星双环 + 前后穿插景深公转） */
#\${MODEL_POP_ID} .gk-ms-fl-orbital {
  width: 560px !important;
  max-width: calc(100vw - 36px) !important;
}
#\${MODEL_POP_ID} .gk-ms-fl-orbital-canvas {
  position: relative !important;
  width: 100% !important;
  height: 258px !important;
  background: transparent !important;
}
#\${MODEL_POP_ID} .gk-ms-fl-sat {
  appearance: none !important;
  border: 0 !important;
  background: transparent !important;
  position: absolute !important;
  display: flex !important;
  flex-direction: column !important;
  align-items: center !important;
  gap: 3px !important;
  cursor: pointer !important;
  color: rgba(226, 232, 240, 0.90) !important;
  font-size: 11px !important;
  font-weight: 700 !important;
  white-space: nowrap !important;
  text-shadow: 0 1px 4px rgba(2, 6, 23, 0.98), 0 0 14px rgba(2, 6, 23, 0.95) !important;
  transition: transform var(--gk-dur-base, 220ms) var(--gk-ease-out, cubic-bezier(0.22, 1, 0.36, 1)), opacity var(--gk-dur-fast, 160ms) ease, color var(--gk-dur-fast, 160ms) ease !important;
}
#\${MODEL_POP_ID}[data-gk-mr-scheme="light"] .gk-ms-fl-sat {
  color: #1E293B !important;
  text-shadow: 0 1px 10px rgba(255, 255, 255, 0.98) !important;
}
#\${MODEL_POP_ID} .gk-ms-fl-sat:is(:hover, .is-focus, .is-selected) {
  color: #FFFFFF !important;
  text-shadow: 0 0 14px var(--c1, #A78BFA), 0 1px 4px rgba(2, 6, 23, 0.98) !important;
}
#\${MODEL_POP_ID}[data-gk-mr-scheme="light"] .gk-ms-fl-sat:is(:hover, .is-focus, .is-selected) {
  color: #4C1D95 !important;
}
#\${MODEL_POP_ID} .gk-ms-fl-step-btn {
  appearance: none !important;
  border: 0 !important;
  background: transparent !important;
  color: rgba(203, 213, 225, 0.72) !important;
  font-size: 15px !important;
  font-weight: 800 !important;
  line-height: 1 !important;
  padding: 2px 6px !important;
  cursor: pointer !important;
  transition: color var(--gk-dur-fast, 160ms) ease, transform var(--gk-dur-fast, 160ms) ease !important;
}
#\${MODEL_POP_ID} .gk-ms-fl-step-btn:hover {
  color: #FFFFFF !important;
  transform: scale(1.18) !important;
}
#\${MODEL_POP_ID}[data-gk-mr-scheme="light"] .gk-ms-fl-step-btn {
  color: #475569 !important;
}
#\${MODEL_POP_ID}[data-gk-mr-scheme="light"] .gk-ms-fl-step-btn:hover {
  color: #4C1D95 !important;
}

/* 新形态 5：≈ 横向极光光羽带（aurora-stream） */
#\${MODEL_POP_ID} .gk-ms-fl-aurora {
  width: 580px !important;
  max-width: calc(100vw - 28px) !important;
}
#\${MODEL_POP_ID} .gk-ms-fl-aurora-canvas {
  position: relative !important;
  padding: 2px 4px 4px !important;
  background: transparent !important;
}
#\${MODEL_POP_ID} .gk-ms-fl-aurora-bloom {
  display: flex !important;
  align-items: center !important;
  justify-content: center !important;
  gap: 14px !important;
  margin-bottom: 6px !important;
}
#\${MODEL_POP_ID} .gk-ms-fl-aurora-wave {
  position: relative !important;
  display: flex !important;
  align-items: center !important;
  justify-content: center !important;
  flex-wrap: wrap !important;
  gap: 8px !important;
  padding: 10px 4px 2px !important;
}
#\${MODEL_POP_ID} .gk-ms-fl-aurora-wave::before {
  content: "" !important;
  position: absolute !important;
  left: 4% !important;
  right: 4% !important;
  top: 2px !important;
  height: 1.5px !important;
  border-radius: 999px !important;
  background: linear-gradient(90deg, transparent, #38BDF8, var(--c1, #A855F7), #EC4899, transparent) !important;
  box-shadow: 0 0 14px color-mix(in srgb, var(--c1, #A855F7) 68%, transparent) !important;
  pointer-events: none !important;
}
#\${MODEL_POP_ID} .gk-ms-fl-aurora-chip {
  appearance: none !important;
  border: 0 !important;
  background: transparent !important;
  color: rgba(226, 232, 240, 0.82) !important;
  font-size: 11.5px !important;
  font-weight: 700 !important;
  padding: 4px 9px !important;
  border-radius: 999px !important;
  cursor: pointer !important;
  display: inline-flex !important;
  align-items: center !important;
  gap: 5px !important;
  white-space: nowrap !important;
  text-shadow: 0 1px 4px rgba(2, 6, 23, 0.98), 0 0 12px rgba(2, 6, 23, 0.94) !important;
  transition: transform var(--gk-dur-fast, 160ms) var(--gk-ease-out, cubic-bezier(0.22, 1, 0.36, 1)), color var(--gk-dur-fast, 160ms) ease, text-shadow var(--gk-dur-fast, 160ms) ease !important;
}
#\${MODEL_POP_ID}[data-gk-mr-scheme="light"] .gk-ms-fl-aurora-chip {
  color: #334155 !important;
  text-shadow: 0 1px 10px rgba(255, 255, 255, 0.98) !important;
}
#\${MODEL_POP_ID} .gk-ms-fl-aurora-chip:is(:hover, .is-focus, .is-selected) {
  color: #FFFFFF !important;
  transform: translateY(-2px) !important;
  text-shadow: 0 0 14px var(--c1, #38BDF8), 0 1px 4px rgba(2, 6, 23, 0.98) !important;
}
#\${MODEL_POP_ID}[data-gk-mr-scheme="light"] .gk-ms-fl-aurora-chip:is(:hover, .is-focus, .is-selected) {
  color: #3B0764 !important;
}

/* 动效关闭收敛 */
html[data-gk-motion="off"] #\${SLIDER_POP_ID} .gk-rn-starfield,
html[data-gk-motion="off"] #\${SLIDER_POP_ID} .gk-astro-gem,
html[data-gk-motion="off"] #\${SLIDER_POP_ID} .gk-grav-gem,
html[data-gk-motion="off"] #\${SLIDER_POP_ID} .gk-crys-bridge-fill,
html[data-gk-motion="off"] #\${PILL_TRIGGER_ID} .gk-mt-orb::after,
html[data-gk-motion="off"] #\${MODEL_POP_ID} .gk-ms-sprite-img,
html[data-gk-motion="off"] #\${MODEL_POP_ID} .gk-ms-brand-logo,
html[data-gk-motion="off"] #\${MODEL_POP_ID} .gk-ms-pulsar {
  animation: none !important;
}
@media (prefers-reduced-motion: reduce) {
  #\${PILL_TRIGGER_ID},
  #\${PILL_TRIGGER_ID} *,
  #\${SLIDER_POP_ID},
  #\${SLIDER_POP_ID} *,
  #\${SLIDER_POP_ID} *::before,
  #\${SLIDER_POP_ID} *::after,
  #\${MODEL_POP_ID},
  #\${MODEL_POP_ID} *,
  .\${USAGE_METER_CLASS} *,
  [data-testid="model-selector-trigger"],
  [data-testid="thinking-collapsible-trigger"]::after {
    animation: none !important;
    transition: none !important;
  }
}
\`;
  }

  function ensureStyleTag() {
    if (!document.head) return;
    let st = document.getElementById(STYLE_ID);
    if (!st) {
      st = document.createElement('style');
      st.id = STYLE_ID;
      st.setAttribute('data-gk-mr-ver', STYLE_VER);
      st.textContent = buildCss();
      document.head.appendChild(st);
    } else if (st.getAttribute('data-gk-mr-ver') !== STYLE_VER) {
      st.setAttribute('data-gk-mr-ver', STYLE_VER);
      st.textContent = buildCss();
    }
  }

  function clearDecorations() {
    const root = document.documentElement;
    if (root) {
      root.removeAttribute('data-gk-model-style');
      root.removeAttribute('data-gk-mr-silent-switch');
      root.removeAttribute('data-gk-ms-open');
    }
    const st = document.getElementById(STYLE_ID);
    if (st) st.remove();
    const removeAllById = (id) => {
      try {
        document.querySelectorAll('#' + id).forEach((el) => { try { el.remove(); } catch {} });
      } catch {}
      const single = document.getElementById(id);
      if (single) {
        try { single.remove(); } catch {}
      }
    };
    removeAllById(PILL_TRIGGER_ID);
    removeAllById(SLIDER_POP_ID);
    removeAllById(MODEL_POP_ID);
    sliderPopOpen = false;
    sliderPinned = false;
    sliderAutoOpenedByModelPop = false;
    modelPopOpen = false;
    modelPopPinned = false;
    if (modelHoverCloseTimer) {
      clearTimeout(modelHoverCloseTimer);
      modelHoverCloseTimer = null;
    }
    resonanceModelInfo = null;
    hoveredModelKey = '';
    lastPopoverLayoutSig = '';
    if (boundTriggerEl) {
      try {
        boundTriggerEl.removeEventListener('pointerdown', onModelTriggerCapturePointerDown, true);
        boundTriggerEl.removeEventListener('mousedown', onModelTriggerCapturePointerDown, true);
        boundTriggerEl.removeEventListener('click', onModelTriggerCaptureClick, true);
        boundTriggerEl.removeEventListener('click', onBoundTriggerClick);
        boundTriggerEl.removeEventListener('mouseenter', onModelTriggerMouseEnter);
        boundTriggerEl.removeEventListener('mouseleave', onModelTriggerMouseLeave);
        boundTriggerEl.removeAttribute('data-gk-mr-trigger-bound');
        boundTriggerEl.removeAttribute('data-gk-mr-bypass');
      } catch {}
      boundTriggerEl = null;
    }
    document.querySelectorAll('.gk-mr-gacha-bar, .' + USAGE_METER_CLASS).forEach((el) => el.remove());
    const attrs = [
      'data-gk-mr-menu',
      'data-gk-mr-item',
      'data-gk-mr-family',
      'data-gk-mr-effort',
      'data-gk-mr-effort-badge',
      'data-gk-mr-tag',
      'data-gk-mr-selected',
      'data-gk-mr-usage-row',
      'data-gk-mr-tooltip',
      'data-gk-mr-thinking-live',
      'data-gk-mr-trigger-effort-leaf',
      'data-gk-mr-trigger-bound',
    ];
    document.querySelectorAll(attrs.map((a) => '[' + a + ']').join(',')).forEach((el) => {
      for (const a of attrs) el.removeAttribute(a);
    });
  }

  function emitMagneticWave(container, xPct = 50, yPct = 50) {
    if (!container) return;
    const wave = document.createElement('span');
    wave.className = container.id === PILL_TRIGGER_ID ? 'gk-mt-wave' : 'gk-rn-wave';
    wave.style.left = xPct + '%';
    wave.style.top = yPct + '%';
    container.appendChild(wave);
    setTimeout(() => wave.remove(), 580);
  }

  function persistModelStyle(nextStyle, fromGacha = false) {
    const clean = normalizeModelReasoningStyle(nextStyle);
    writeLocalStylePref(clean);
    cfg = { ...cfg, modelReasoningStyle: clean, __explicitModelStyle: true };
    applyStyleAttr();
    const meta = STYLE_META_MAP[clean] || STYLE_META[0];
    if (fromGacha && typeof ctx.showSpeechBubble === 'function') {
      ctx.showSpeechBubble(\`🎲 新形态抽卡：\${meta.icon} \${meta.label}（\${meta.triggerHint}）！\`, 2800);
    }
    if (typeof ctx.spawnStardust === 'function' && fromGacha) {
      try {
        const anchor = document.getElementById(SLIDER_POP_ID) || document.getElementById(PILL_TRIGGER_ID);
        const r = anchor?.getBoundingClientRect?.();
        if (r) ctx.spawnStardust(r.left + r.width / 2, r.top + Math.min(48, r.height / 2), 14);
      } catch {}
    }
    const serverOrigin = resolveLiveServerOrigin();
    if (serverOrigin) {
      const headers = { 'Content-Type': 'application/json' };
      if (ctx.token) headers['X-Sidecar-Token'] = ctx.token;
      fetch(\`\${serverOrigin}/api/theme/config\`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ modelReasoningStyle: clean }),
      }).catch(() => {});
    }
  }

  function persistAlwaysOn(nextFlag, notify = true) {
    const flag = Boolean(nextFlag);
    alwaysOnLocalWriteUntil = Date.now() + 1600;
    writeLocalAlwaysOnPref(flag);
    cfg = { ...cfg, modelReasoningAlwaysOn: flag, __explicitAlwaysOn: true };
    if (flag) {
      syncAlwaysOnVisibility(document.querySelector('[data-testid="model-selector-trigger"]'), true);
    } else {
      closeSliderPopover();
    }
    const pill = document.getElementById(PILL_TRIGGER_ID);
    if (pill) setAttrIfChanged(pill, 'data-always-on', flag ? '1' : '');
    if (notify && typeof ctx.showSpeechBubble === 'function') {
      ctx.showSpeechBubble(
        flag
          ? '📌 推理星穹已开启常驻，稳稳悬浮在输入框左侧随时点亮！'
          : '✨ 推理星穹已关闭常驻，恢复悬停/点击按需展开~',
        2600,
      );
    }
    const serverOrigin = resolveLiveServerOrigin();
    if (serverOrigin) {
      const headers = { 'Content-Type': 'application/json' };
      if (ctx.token) headers['X-Sidecar-Token'] = ctx.token;
      fetch(\`\${serverOrigin}/api/theme/config\`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ modelReasoningAlwaysOn: flag }),
      }).catch(() => {});
    }
  }

  function isTriggerVisible(trigger) {
    if (!trigger) return false;
    try {
      const r = trigger.getBoundingClientRect();
      return Boolean(r && r.width > 0 && r.height > 0);
    } catch {
      return false;
    }
  }

  function onBoundTriggerClick() {
    if (stopped) return;
    if (isNativeFallbackBypassActive()) return;
    if (!switchingEffort && !harvestingModels && resolveStyle() !== 'native') {
      openSliderPopover(true);
    }
  }

  function resolveChatViewportEl(trigger, composer) {
    return (
      trigger?.closest?.('[data-testid="conversation-view"], .agy-home, main') ||
      composer?.closest?.('[data-testid="conversation-view"], .agy-home, main') ||
      document.querySelector('[data-testid="conversation-view"]') ||
      null
    );
  }

  function resolveVisibleComposerDockEl() {
    const dock = document.getElementById('gemineko-cdp-composer-dock');
    if (!dock || dock.classList?.contains?.('is-hidden')) return null;
    try {
      const r = dock.getBoundingClientRect();
      if (!r || r.width <= 20 || r.height <= 16) return null;
      return dock;
    } catch {
      return null;
    }
  }

  function invalidateGeomCache() {
    geomCacheDirty = true;
  }

  function isBothNativeMode() {
    const st = resolveStyle();
    const ms = resolveModelSelectorRenderer();
    return st === 'native' && (ms === 'native' || ms === 'custom-css');
  }

  function syncLayoutResizeObserver(trigger, composer, convEl, dockEl = null) {
    if (stopped || typeof ResizeObserver !== 'function') return;
    const nextTrigger = trigger || null;
    const nextConv = convEl || null;
    const nextComp = composer || null;
    const nextDock = dockEl || document.getElementById('gemineko-cdp-composer-dock') || null;
    if (layoutRo && roObservedTrigger === nextTrigger && roObservedConv === nextConv && roObservedComp === nextComp && roObservedDock === nextDock) return;
    invalidateGeomCache();
    if (!layoutRo) {
      layoutRo = new ResizeObserver(() => {
        invalidateGeomCache();
        if (stopped || (!sliderPopOpen && !modelPopOpen && !resolveAlwaysOn())) return;
        if (layoutRoRaf) return;
        layoutRoRaf = requestAnimationFrame(() => {
          layoutRoRaf = 0;
          if (!stopped && sliderPopOpen) positionSliderPopover(true);
          if (!stopped && modelPopOpen) positionModelSelectorPopover();
        });
      });
    } else {
      try { layoutRo.disconnect(); } catch {}
    }
    roObservedTrigger = nextTrigger;
    roObservedConv = nextConv;
    roObservedComp = nextComp;
    roObservedDock = nextDock;
    if (nextTrigger) {
      try { layoutRo.observe(nextTrigger); } catch {}
    }
    if (nextConv && nextConv !== nextTrigger) {
      try { layoutRo.observe(nextConv); } catch {}
    }
    if (nextComp && nextComp !== nextConv && nextComp !== nextTrigger) {
      try { layoutRo.observe(nextComp); } catch {}
    }
    if (nextDock && nextDock !== nextConv && nextDock !== nextComp && nextDock !== nextTrigger) {
      try { layoutRo.observe(nextDock); } catch {}
    }
  }

  function syncAlwaysOnVisibility(triggerEl, forceReposition = false) {
    const alwaysOn = resolveAlwaysOn();
    const pill = document.getElementById(PILL_TRIGGER_ID);
    if (pill) setAttrIfChanged(pill, 'data-always-on', alwaysOn ? '1' : '');
    if (!alwaysOn || (isNativeFallbackBypassActive() && !Number.isFinite(nativeFallbackBypassUntil))) {
      const pop = document.getElementById(SLIDER_POP_ID);
      if (pop) setAttrIfChanged(pop, 'data-always-on', '');
      if (sliderPopOpen && isNativeFallbackBypassActive() && !Number.isFinite(nativeFallbackBypassUntil)) {
        closeSliderPopover();
      }
      return;
    }
    const trigger = triggerEl || document.querySelector('[data-testid="model-selector-trigger"]');
    if (!isTriggerVisible(trigger)) {
      if (sliderPopOpen) closeSliderPopover();
      return;
    }
    if (!sliderPopOpen) {
      openSliderPopover(false);
    } else {
      renderParadigmPopoverContent(false);
      positionSliderPopover(Boolean(forceReposition));
    }
    const pop = document.getElementById(SLIDER_POP_ID);
    if (pop) setAttrIfChanged(pop, 'data-always-on', '1');
  }

  function syncActiveStyleButtons() {}

  function bindModelTriggerCaptureOnly(trigger) {
    if (!trigger) return;
    if (trigger.getAttribute('data-gk-mr-trigger-bound') !== '1' || boundTriggerEl !== trigger) {
      if (boundTriggerEl && boundTriggerEl !== trigger) {
        try {
          boundTriggerEl.removeEventListener('pointerdown', onModelTriggerCapturePointerDown, true);
          boundTriggerEl.removeEventListener('mousedown', onModelTriggerCapturePointerDown, true);
          boundTriggerEl.removeEventListener('click', onModelTriggerCaptureClick, true);
          boundTriggerEl.removeEventListener('click', onBoundTriggerClick);
          boundTriggerEl.removeEventListener('mouseenter', onModelTriggerMouseEnter);
          boundTriggerEl.removeEventListener('mouseleave', onModelTriggerMouseLeave);
        } catch {}
      }
      trigger.setAttribute('data-gk-mr-trigger-bound', '1');
      trigger.addEventListener('pointerdown', onModelTriggerCapturePointerDown, true);
      trigger.addEventListener('mousedown', onModelTriggerCapturePointerDown, true);
      trigger.addEventListener('click', onModelTriggerCaptureClick, true);
      trigger.addEventListener('click', onBoundTriggerClick);
      trigger.addEventListener('mouseenter', onModelTriggerMouseEnter);
      trigger.addEventListener('mouseleave', onModelTriggerMouseLeave);
      boundTriggerEl = trigger;
    }
  }

  function applyStyleAttr() {
    const style = resolveStyle();
    const msRenderer = resolveModelSelectorRenderer();
    const root = document.documentElement;
    if (!root) return;
    if (style === 'native' && (msRenderer === 'native' || msRenderer === 'custom-css')) {
      clearDecorations();
      root.setAttribute('data-gk-model-style', 'native');
      return;
    }
    ensureStyleTag();
    setAttrIfChanged(root, 'data-gk-model-style', style);
    syncActiveStyleButtons(style);
    const trigger = document.querySelector('[data-testid="model-selector-trigger"]');
    if (style === 'native') {
      const pill = document.getElementById(PILL_TRIGGER_ID);
      if (pill) pill.remove();
      const pop = document.getElementById(SLIDER_POP_ID);
      if (pop) pop.remove();
      sliderPopOpen = false;
      sliderPinned = false;
      if (trigger) bindModelTriggerCaptureOnly(trigger);
      return;
    }
    if (trigger) ensureBottomReasoningTrigger(trigger, lastTriggerInfo);
    if (resolveAlwaysOn()) {
      syncAlwaysOnVisibility(trigger, true);
    } else if (sliderPopOpen) {
      renderParadigmPopoverContent(false);
      positionSliderPopover(true);
    }
  }

  function cancelHoverClose() {
    if (hoverCloseTimer) { clearTimeout(hoverCloseTimer); hoverCloseTimer = null; }
    if (wheelAutoCloseTimer) { clearTimeout(wheelAutoCloseTimer); wheelAutoCloseTimer = null; }
  }

  function scheduleHoverClose(delayMs = 700) {
    cancelHoverClose();
    if (scrubbing || sliderPinned || resolveAlwaysOn()) return;
    hoverCloseTimer = setTimeout(() => {
      hoverCloseTimer = null;
      if (!scrubbing && !sliderPinned && !modelPopOpen && !resolveAlwaysOn()) closeSliderPopover();
    }, delayMs);
  }

  function positionSliderPopover(force = false) {
    const pop = document.getElementById(SLIDER_POP_ID);
    const trigger = document.querySelector('[data-testid="model-selector-trigger"]');
    const pill = document.getElementById(PILL_TRIGGER_ID) || trigger;
    if (!pop || !pill) return;
    const composer = trigger?.closest?.('.surface-composer-card, .surface-composer, [id="antigravity.agentSidePanelInputBox"], form') || pill.parentElement;
    const convEl = resolveChatViewportEl(trigger, composer);
    const dockEl = resolveVisibleComposerDockEl();
    syncLayoutResizeObserver(trigger, composer, convEl, dockEl);
    const targetsSame =
      cachedGeom.triggerEl === trigger &&
      cachedGeom.composerEl === composer &&
      cachedGeom.convEl === convEl &&
      cachedGeom.dockEl === dockEl &&
      cachedGeom.pillEl === pill &&
      Boolean(cachedGeom.compRect);
    if (!force && !geomCacheDirty && targetsSame && lastPopoverLayoutSig) {
      return;
    }
    const compRect = composer?.getBoundingClientRect?.() || pill.getBoundingClientRect();
    const convRect = convEl?.getBoundingClientRect?.() || null;
    const pillRect = pill.getBoundingClientRect ? pill.getBoundingClientRect() : compRect;
    const dockRect = dockEl?.getBoundingClientRect?.() || null;
    const popW = pop.offsetWidth || 272;
    const popH = pop.offsetHeight || 128;
    const vh = window.innerHeight || 800;
    const vw = window.innerWidth || 1280;
    cachedGeom = {
      triggerEl: trigger,
      composerEl: composer,
      convEl,
      dockEl,
      pillEl: pill,
      compRect,
      convRect,
      dockRect,
      pillRect,
      popW,
      popH,
      vw,
      vh,
    };
    geomCacheDirty = false;
    const style = resolveStyle();
    const layout = computeSliderPopoverLayout({ compRect, convRect, pillRect, dockRect, popW, popH, vh, vw, style });
    // 缓存停靠布局签名，避免坐标未变化时重复写入 style 与 data-dock 属性
    const sig = \`\${layout.dock}:\${layout.left}:\${layout.bottom}\`;
    if (!force && sig === lastPopoverLayoutSig) return;
    lastPopoverLayoutSig = sig;
    pop.style.left = layout.left + 'px';
    pop.style.bottom = layout.bottom + 'px';
    setAttrIfChanged(pop, 'data-dock', layout.dock);
  }

  // 北斗星穹真 3D 空间坐标（以舞台中心 134,58 为原点；z > 0 更靠近观察者，z < 0 深入深空）
  // 7 颗星沿空间前后折返穿梭，使连线呈现真实的 3D 空间路径而非 2D 平面折线
  const CONST_3D_CENTER = { x: 134, y: 58 };
  const CONST_3D_FOCAL = 280;
  const CONST_3D_NODES = [
    { x: 30, y: 62, z: -48, kind: 'amb', ambIdx: 0 },
    { x: 48, y: 96, z: -20, kind: 'amb', ambIdx: 1 },
    { x: 106, y: 92, z: -4, kind: 'slot', slotIdx: 0 },
    { x: 122, y: 66, z: 26, kind: 'slot', slotIdx: 1 },
    { x: 162, y: 48, z: -24, kind: 'slot', slotIdx: 2 },
    { x: 208, y: 32, z: 42, kind: 'slot', slotIdx: 3 },
    { x: 248, y: 46, z: -38, kind: 'amb', ambIdx: 2 },
  ];
  const CONST_3D_DUST = [
    { x: 16, y: 24, z: -88, r: 0.9, op: 0.34 },
    { x: 76, y: 32, z: -72, r: 1.1, op: 0.42 },
    { x: 94, y: 18, z: -92, r: 0.8, op: 0.28 },
    { x: 146, y: 88, z: -68, r: 1.0, op: 0.36 },
    { x: 194, y: 80, z: -84, r: 0.85, op: 0.32 },
    { x: 254, y: 22, z: -76, r: 1.15, op: 0.44 },
  ];
  const const3dCam = {
    yaw: 0,
    pitch: 0,
    targetYaw: 0,
    targetPitch: 0,
    hovering: false,
    rafId: 0,
  };

  function isConst3dReducedMotion() {
    try {
      if (document.documentElement?.getAttribute?.('data-gk-motion') === 'off') return true;
      return Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);
    } catch {
      return false;
    }
  }

  function projectConst3dPoint(pt, yawDeg, pitchDeg) {
    const yaw = (yawDeg * Math.PI) / 180;
    const pitch = (pitchDeg * Math.PI) / 180;
    const cy = Math.cos(yaw);
    const sy = Math.sin(yaw);
    const cp = Math.cos(pitch);
    const sp = Math.sin(pitch);

    const dx0 = pt.x - CONST_3D_CENTER.x;
    const dy0 = pt.y - CONST_3D_CENTER.y;
    const dz0 = pt.z || 0;

    const x1 = dx0 * cy + dz0 * sy;
    const z1 = -dx0 * sy + dz0 * cy;
    const y2 = dy0 * cp - z1 * sp;
    const z2 = dy0 * sp + z1 * cp;

    const scale = CONST_3D_FOCAL / Math.max(120, CONST_3D_FOCAL - z2);
    const x = CONST_3D_CENTER.x + x1 * scale;
    const y = CONST_3D_CENTER.y + y2 * scale;
    const depthNorm = Math.max(0, Math.min(1, (z2 + 60) / 110));
    return { x, y, z: z2, scale, depthNorm };
  }

  function buildTaperedEdgePoints(p0, p1, halfW) {
    const dx = p1.x - p0.x;
    const dy = p1.y - p0.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const w0 = halfW * Math.pow(p0.scale, 1.7);
    const w1 = halfW * Math.pow(p1.scale, 1.7);
    return \`\${(p0.x + nx * w0).toFixed(1)},\${(p0.y + ny * w0).toFixed(1)} \${(p1.x + nx * w1).toFixed(1)},\${(p1.y + ny * w1).toFixed(1)} \${(p1.x - nx * w1).toFixed(1)},\${(p1.y - ny * w1).toFixed(1)} \${(p0.x - nx * w0).toFixed(1)},\${(p0.y - ny * w0).toFixed(1)}\`;
  }

  function syncConst3dDom(pop, yawDeg, pitchDeg) {
    if (!pop) return;
    const stage = pop.querySelector?.('.gk-const-stage');
    if (!stage) return;
    const projNodes = CONST_3D_NODES.map((n) => projectConst3dPoint(n, yawDeg, pitchDeg));

    const edgeEls = stage.querySelectorAll?.('[data-const-edge-idx]') || [];
    for (const el of edgeEls) {
      const idx = Number(el.getAttribute('data-const-edge-idx'));
      if (!Number.isFinite(idx) || idx < 0 || idx >= projNodes.length - 1) continue;
      const p0 = projNodes[idx];
      const p1 = projNodes[idx + 1];
      const hw = Number(el.getAttribute('data-const-edge-hw'));
      if (el.tagName && el.tagName.toLowerCase() === 'polygon' && Number.isFinite(hw) && hw > 0) {
        el.setAttribute('points', buildTaperedEdgePoints(p0, p1, hw));
      } else {
        el.setAttribute('x1', p0.x.toFixed(1));
        el.setAttribute('y1', p0.y.toFixed(1));
        el.setAttribute('x2', p1.x.toFixed(1));
        el.setAttribute('y2', p1.y.toFixed(1));
      }
    }

    const ambEls = stage.querySelectorAll?.('[data-const-amb]') || [];
    for (const el of ambEls) {
      const aIdx = Number(el.getAttribute('data-const-amb'));
      const nodeIdx = aIdx === 0 ? 0 : (aIdx === 1 ? 1 : 6);
      const p = projNodes[nodeIdx];
      if (!p) continue;
      el.setAttribute('transform', \`translate(\${p.x.toFixed(1)}, \${p.y.toFixed(1)}) scale(\${p.scale.toFixed(3)})\`);
      el.setAttribute('opacity', (0.52 + p.depthNorm * 0.48).toFixed(2));
    }

    const dustEls = stage.querySelectorAll?.('[data-const-dust]') || [];
    for (const el of dustEls) {
      const dIdx = Number(el.getAttribute('data-const-dust'));
      const d = CONST_3D_DUST[dIdx];
      if (!d) continue;
      const p = projectConst3dPoint(d, yawDeg, pitchDeg);
      el.setAttribute('cx', p.x.toFixed(1));
      el.setAttribute('cy', p.y.toFixed(1));
    }

    const slotEls = stage.querySelectorAll?.('[data-const-slot]') || [];
    for (const el of slotEls) {
      const sIdx = Number(el.getAttribute('data-const-slot'));
      const p = projNodes[sIdx + 2];
      if (!p) continue;
      if (el.style) {
        el.style.left = \`\${p.x.toFixed(1)}px\`;
        el.style.top = \`\${p.y.toFixed(1)}px\`;
        el.style.zIndex = String(Math.round(p.z + 100));
        if (typeof el.style.setProperty === 'function') {
          el.style.setProperty('--gk-p-scale', p.scale.toFixed(3));
          el.style.setProperty('--gk-p-alpha', (0.76 + p.depthNorm * 0.24).toFixed(2));
        }
      }
    }
  }

  function stopConst3dLoop() {
    if (const3dCam.rafId && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(const3dCam.rafId);
    }
    const3dCam.rafId = 0;
  }

  function startConst3dLoop() {
    if (const3dCam.rafId || typeof requestAnimationFrame !== 'function') return;
    const tick = (now) => {
      const3dCam.rafId = 0;
      const pop = document.getElementById(SLIDER_POP_ID);
      if (stopped || !sliderPopOpen || !pop || !pop.isConnected || resolveStyle() !== 'constellation') {
        return;
      }
      if (isConst3dReducedMotion()) {
        if (const3dCam.yaw !== 0 || const3dCam.pitch !== 0) {
          const3dCam.yaw = 0;
          const3dCam.pitch = 0;
          syncConst3dDom(pop, 0, 0);
        }
        return;
      }
      if (!const3dCam.hovering) {
        const t = (now || Date.now()) * 0.001;
        // 极度克制的宇宙空间微呼吸（仅 ±3.2° / ±2.0°），让 3D 路径自然呈现纵深视差
        const3dCam.targetYaw = Math.sin(t * 0.62) * 3.2;
        const3dCam.targetPitch = Math.cos(t * 0.44) * 2.0;
      }
      const ease = const3dCam.hovering ? 0.13 : 0.06;
      const3dCam.yaw += (const3dCam.targetYaw - const3dCam.yaw) * ease;
      const3dCam.pitch += (const3dCam.targetPitch - const3dCam.pitch) * ease;
      syncConst3dDom(pop, const3dCam.yaw, const3dCam.pitch);
      const3dCam.rafId = requestAnimationFrame(tick);
    };
    const3dCam.rafId = requestAnimationFrame(tick);
  }

  function buildConstellationHtml(levels, activeIdx, activeEffort, hoverIdx, zh, gemSrc, scheme = 'dark') {
    const isDark = scheme !== 'light';
    const count = Math.max(1, levels.length);
    const displayIdx = hoverIdx >= 0 ? hoverIdx : activeIdx;
    const isFourSlot = count >= 4;
    // 首帧按基准视角 (0, 0) 生成确定性模板以保证 stageSig 稳定，写入 DOM 后由 syncConst3dDom 瞬时对齐当前 3D 视角
    const curYaw = 0;
    const curPitch = 0;
    const projNodes = CONST_3D_NODES.map((n) => projectConst3dPoint(n, curYaw, curPitch));
    const ambRad = [isDark ? 2.1 : 3.2, isDark ? 2.3 : 3.5, isDark ? 2.1 : 3.2];
    const ambNodes = [
      { ...projNodes[0], r: ambRad[0], ambIdx: 0 },
      { ...projNodes[1], r: ambRad[1], ambIdx: 1 },
      { ...projNodes[6], r: ambRad[2], ambIdx: 2 },
    ];
    const slots = [projNodes[2], projNodes[3], projNodes[4], projNodes[5]];
    const isPrimaryAscended = isFourSlot && displayIdx >= 3;
    const allThreeLit = displayIdx >= 2;

    // 6 段真 3D 空间星轨：点亮边采用近粗远细的透视梯形光束，一眼呈现 Z 轴前后穿梭路径
    const edgesSvg = projNodes.slice(0, -1).map((p0, i) => {
      const p1 = projNodes[i + 1];
      const isAmbientEdge = i === 0 || i === 5;
      const lit = isAmbientEdge
        ? true
        : (i === 4 ? (isFourSlot ? displayIdx >= 3 : allThreeLit) : displayIdx >= i - 1);
      const avgDepth = (p0.depthNorm + p1.depthNorm) * 0.5;

      if (isDark) {
        if (!lit) {
          const dimOp = (0.18 + avgDepth * 0.16).toFixed(2);
          return \`<line data-const-edge-idx="\${i}" x1="\${p0.x.toFixed(1)}" y1="\${p0.y.toFixed(1)}" x2="\${p1.x.toFixed(1)}" y2="\${p1.y.toFixed(1)}" stroke="rgba(148, 163, 184, \${dimOp})" stroke-width="\${(0.95 * ((p0.scale + p1.scale) * 0.5)).toFixed(2)}" stroke-dasharray="2.4 3.4" stroke-linecap="round" />\`;
        }
        if (isAmbientEdge && !isPrimaryAscended) {
          const ambHw = 0.62;
          return \`<polygon data-const-edge-idx="\${i}" data-const-edge-hw="\${ambHw}" points="\${buildTaperedEdgePoints(p0, p1, ambHw)}" fill="rgba(129, 140, 248, 0.36)" opacity="\${(0.58 + avgDepth * 0.30).toFixed(2)}" />\`;
        }
        const coreGrad = isPrimaryAscended ? 'url(#gkConstSuperDark)' : 'url(#gkConstLitDark)';
        const glowOp = isPrimaryAscended ? '0.32' : '0.22';
        const glowHw = 2.05;
        const coreHw = isPrimaryAscended ? 0.92 : 0.78;
        return \`
          <polygon data-const-edge-idx="\${i}" data-const-edge-hw="\${glowHw}" points="\${buildTaperedEdgePoints(p0, p1, glowHw)}" fill="\${coreGrad}" opacity="\${glowOp}" />
          <polygon data-const-edge-idx="\${i}" data-const-edge-hw="\${coreHw}" points="\${buildTaperedEdgePoints(p0, p1, coreHw)}" fill="\${coreGrad}" opacity="0.96" />
        \`;
      }

      if (!lit) {
        return \`<line data-const-edge-idx="\${i}" x1="\${p0.x.toFixed(1)}" y1="\${p0.y.toFixed(1)}" x2="\${p1.x.toFixed(1)}" y2="\${p1.y.toFixed(1)}" stroke="rgba(124, 58, 237, 0.22)" stroke-width="1.2" opacity="0.50" stroke-linecap="round" />\`;
      }
      const fill = isPrimaryAscended ? 'url(#gkConstSuperLight)' : (isAmbientEdge ? 'rgba(124, 58, 237, 0.48)' : 'url(#gkConstLitLight)');
      const hw = isPrimaryAscended ? 1.2 : (isAmbientEdge ? 0.78 : 1.05);
      const op = isAmbientEdge && !isPrimaryAscended ? '0.78' : '0.96';
      return \`<polygon data-const-edge-idx="\${i}" data-const-edge-hw="\${hw}" points="\${buildTaperedEdgePoints(p0, p1, hw)}" fill="\${fill}" opacity="\${op}" />\`;
    }).join('');

    const dustCol = isDark ? '#C7D2FE' : '#8B5CF6';
    const depthDustSvg = CONST_3D_DUST.map((d, idx) => {
      const p = projectConst3dPoint(d, curYaw, curPitch);
      return \`<circle data-const-dust="\${idx}" cx="\${p.x.toFixed(1)}" cy="\${p.y.toFixed(1)}" r="\${d.r}" fill="\${dustCol}" opacity="\${d.op}" />\`;
    }).join('');

    const ambientSvg = ambNodes.map((a, idx) => {
      const op = (0.52 + a.depthNorm * 0.48).toFixed(2);
      return isDark
        ? \`
          <g data-const-amb="\${idx}" transform="translate(\${a.x.toFixed(1)}, \${a.y.toFixed(1)}) scale(\${a.scale.toFixed(3)})" opacity="\${op}">
            <g class="gk-const-amb-star gk-const-amb-\${idx}">
              <circle class="gk-const-amb-halo" cx="0" cy="0" r="\${a.r + 3.0}" fill="rgba(129, 140, 248, 0.16)" />
              <path class="gk-const-amb-spark" d="M 0 -5.2 L 0.55 -0.55 L 5.2 0 L 0.55 0.55 L 0 5.2 L -0.55 0.55 L -5.2 0 L -0.55 -0.55 Z" fill="rgba(224, 242, 254, 0.78)" />
              <circle class="gk-const-amb-core" cx="0" cy="0" r="\${a.r}" fill="url(#gkConstAmbDark)" />
              <circle cx="0" cy="0" r="0.75" fill="#FFFFFF" opacity="0.90" />
            </g>
          </g>
        \`
        : \`
          <g data-const-amb="\${idx}" transform="translate(\${a.x.toFixed(1)}, \${a.y.toFixed(1)}) scale(\${a.scale.toFixed(3)})" opacity="\${op}">
            <g class="gk-const-amb-star gk-const-amb-\${idx}">
              <circle class="gk-const-amb-halo" cx="0" cy="0" r="\${a.r + 3.4}" fill="rgba(167, 139, 250, 0.20)" />
              <path class="gk-const-amb-spark" d="M 0 -5.6 L 0.65 -0.65 L 5.6 0 L 0.65 0.65 L 0 5.6 L -0.65 0.65 L -5.6 0 L -0.65 -0.65 Z" fill="rgba(139, 92, 246, 0.62)" />
              <circle class="gk-const-amb-core" cx="0" cy="0" r="\${a.r}" fill="url(#gkConstAmbLight)" />
              <circle cx="0" cy="0" r="0.85" fill="#FFFFFF" opacity="0.95" />
            </g>
          </g>
        \`;
    }).join('');

    // 深色模式按星等梯度分配专属冷星青 -> 电光星蓝紫 -> 星曜紫晶；未点亮态收敛为静谧冷钢蓝
    const darkPalettes = [
      ['#E0F2FE', '#67E8F9', '#38BDF8', '#6366F1'], // 低：清冽星青
      ['#EEF2FF', '#93C5FD', '#818CF8', '#A855F7'], // 中：电光星蓝紫
      ['#FFFFFF', '#C4B5FD', '#A855F7', '#E879F9'], // 高：星曜紫晶
    ];
    const darkDimStops = ['#94A3B8', '#64748B', '#475569', '#334155'];
    const lightStops = ['#7DD3FC', '#93C5FD', '#C084FC', '#F9A8D4'];

    const dimCount = Math.min(3, count);
    const dimStarsHtml = Array.from({ length: dimCount }, (_, idx) => {
      const lv = levels[idx];
      const pt = slots[idx];
      const lit = idx <= displayIdx;
      const isCur = idx === activeIdx;
      const isHov = idx === hoverIdx;
      const cls = [
        lit ? 'is-lit' : 'is-dim',
        isCur ? 'is-current' : '',
        isHov ? 'is-hover-target' : '',
      ].filter(Boolean).join(' ');
      const prismId = \`gkConstStarPrism\${isDark ? 'D' : 'L'}\${idx}\`;
      const coreId = \`gkConstStarCore\${isDark ? 'D' : 'L'}\${idx}\`;
      const stops = isDark ? (lit ? (darkPalettes[idx] || darkPalettes[2]) : darkDimStops) : lightStops;
      const strokeCol = isDark ? (lit ? 'rgba(241, 245, 249, 0.62)' : 'rgba(148, 163, 184, 0.34)') : 'rgba(255, 255, 255, 0.88)';
      const coreOp = isDark ? (lit ? '0.92' : '0.32') : '0.98';
      const pScale = pt.scale.toFixed(3);
      const pAlpha = (0.76 + pt.depthNorm * 0.24).toFixed(2);
      const zIdx = Math.round(pt.z + 100);
      return \`
        <button type="button" class="gk-const-star-btn \${cls}" data-effort="\${lv}" data-const-slot="\${idx}" style="left:\${pt.x.toFixed(1)}px;top:\${pt.y.toFixed(1)}px;z-index:\${zIdx};--gk-p-scale:\${pScale};--gk-p-alpha:\${pAlpha};">
          <span class="gk-const-star-core">
            <svg class="gk-const-star-svg" viewBox="0 0 32 32" aria-hidden="true">
              <defs>
                <linearGradient id="\${prismId}" x1="12%" y1="8%" x2="88%" y2="92%">
                  <stop offset="0%" stop-color="\${stops[0]}" />
                  <stop offset="34%" stop-color="\${stops[1]}" />
                  <stop offset="68%" stop-color="\${stops[2]}" />
                  <stop offset="100%" stop-color="\${stops[3]}" />
                </linearGradient>
                <radialGradient id="\${coreId}" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stop-color="#FFFFFF" stop-opacity="\${coreOp}" />
                  <stop offset="48%" stop-color="#FFFFFF" stop-opacity="\${isDark && !lit ? '0.12' : '0.46'}" />
                  <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0" />
                </radialGradient>
              </defs>
              <path d="M16 1.2 C16.9 10.6 21.4 15.1 30.8 16 C21.4 16.9 16.9 21.4 16 30.8 C15.1 21.4 10.6 16.9 1.2 16 C10.6 15.1 15.1 10.6 16 1.2 Z" fill="url(#\${prismId})" stroke="\${strokeCol}" stroke-width="\${isDark ? '0.55' : '0.7'}" stroke-linejoin="round" />
              <path d="M16 4.8 C16.7 11.4 20.6 15.3 27.2 16 L16 16 Z" fill="rgba(255,255,255,\${isDark ? '0.22' : '0.28'})" />
              <path d="M16 27.2 C15.3 20.6 11.4 16.7 4.8 16 L16 16 Z" fill="rgba(\${isDark ? '99,102,241,0.22' : '244,114,182,0.22'})" />
              <circle cx="16" cy="16" r="\${isDark ? '4.0' : '4.8'}" fill="url(#\${coreId})" />
            </svg>
          </span>
          <span class="gk-const-lbl">\${formatEffortLabel(lv, zh)}</span>
        </button>
      \`;
    }).join('');

    // 第 4 颗星（原第 2 颗镜像，全北斗最高点且位于最前景 Z=+42）：深色待命态克制收晕不抢焦点；点亮极高后升华为璀璨深空主星！
    const anchorPt = slots[3];
    const anchorEffort = isFourSlot ? levels[3] : '';
    const anchorCls = [
      'is-anchor-star',
      isPrimaryAscended ? 'is-primary-ascended' : '',
      (isFourSlot && hoverIdx === 3) ? 'is-hover-target' : '',
    ].filter(Boolean).join(' ');
    const anchorLabel = isFourSlot ? formatEffortLabel(anchorEffort, zh) : '';
    const anchorScale = anchorPt.scale.toFixed(3);
    const anchorAlpha = (0.76 + anchorPt.depthNorm * 0.24).toFixed(2);
    const anchorZIdx = Math.round(anchorPt.z + 100);
    const anchorHtml = isFourSlot
      ? \`
        <button type="button" class="gk-const-star-btn \${anchorCls}" data-effort="\${anchorEffort}" data-const-slot="3" style="left:\${anchorPt.x.toFixed(1)}px;top:\${anchorPt.y.toFixed(1)}px;z-index:\${anchorZIdx};--gk-p-scale:\${anchorScale};--gk-p-alpha:\${anchorAlpha};">
          <span class="gk-const-gem-wrap">
            <span class="gk-const-primary-flare"></span>
            <img class="gk-const-gem" src="\${gemSrc}" alt="" draggable="false" />
          </span>
          <span class="gk-const-lbl">\${anchorLabel}</span>
        </button>
      \`
      : \`
        <span class="gk-const-star-btn is-anchor-star" data-const-slot="3" style="left:\${anchorPt.x.toFixed(1)}px;top:\${anchorPt.y.toFixed(1)}px;z-index:\${anchorZIdx};--gk-p-scale:\${anchorScale};--gk-p-alpha:\${anchorAlpha};pointer-events:none;">
          <span class="gk-const-gem-wrap">
            <span class="gk-const-primary-flare"></span>
            <img class="gk-const-gem" src="\${gemSrc}" alt="" draggable="false" />
          </span>
        </span>
      \`;

    const resInfo = resonanceModelInfo;
    const resC1 = resInfo?.c1 || '';
    const resC2 = resInfo?.c2 || '';
    const resC3 = resInfo?.c3 || '';
    const defsSvg = isDark
      ? \`
        <linearGradient id="gkConstLitDark" gradientUnits="userSpaceOnUse" x1="30" y1="96" x2="248" y2="32">
          <stop offset="0%" stop-color="\${resC2 || '#67E8F9'}" />
          <stop offset="45%" stop-color="\${resC1 || '#818CF8'}" />
          <stop offset="80%" stop-color="\${resC1 || '#C084FC'}" />
          <stop offset="100%" stop-color="\${resC3 || '#E879F9'}" />
        </linearGradient>
        <linearGradient id="gkConstSuperDark" gradientUnits="userSpaceOnUse" x1="30" y1="96" x2="248" y2="32">
          <stop offset="0%" stop-color="\${resC2 || '#67E8F9'}" />
          <stop offset="38%" stop-color="\${resC1 || '#A5B4FC'}" />
          <stop offset="72%" stop-color="\${resC1 || '#C084FC'}" />
          <stop offset="100%" stop-color="\${resC3 || '#F5D0FE'}" />
        </linearGradient>
        <radialGradient id="gkConstAmbDark" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#F8FAFC" />
          <stop offset="56%" stop-color="\${resC2 || '#93C5FD'}" />
          <stop offset="100%" stop-color="\${resC1 || '#6366F1'}" />
        </radialGradient>
      \`
      : \`
        <linearGradient id="gkConstLitLight" gradientUnits="userSpaceOnUse" x1="30" y1="96" x2="248" y2="32">
          <stop offset="0%" stop-color="\${resC2 || '#60A5FA'}" />
          <stop offset="44%" stop-color="\${resC1 || '#7C3AED'}" />
          <stop offset="78%" stop-color="\${resC1 || '#A855F7'}" />
          <stop offset="100%" stop-color="\${resC3 || '#EC4899'}" />
        </linearGradient>
        <linearGradient id="gkConstSuperLight" gradientUnits="userSpaceOnUse" x1="30" y1="96" x2="248" y2="32">
          <stop offset="0%" stop-color="\${resC2 || '#38BDF8'}" />
          <stop offset="40%" stop-color="\${resC1 || '#7C3AED'}" />
          <stop offset="74%" stop-color="\${resC1 || '#A855F7'}" />
          <stop offset="100%" stop-color="\${resC3 || '#EC4899'}" />
        </linearGradient>
        <radialGradient id="gkConstAmbLight" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#FFFFFF" />
          <stop offset="62%" stop-color="\${resC2 || '#C4B5FD'}" />
          <stop offset="100%" stop-color="\${resC1 || '#818CF8'}" />
        </radialGradient>
      \`;

    const resBadgeHtml = resInfo
      ? \`<div class="gk-const-res-badge" style="color:\${resC1 || '#A78BFA'};">✦ 共鸣 · \${resInfo.short || resInfo.modelBaseName}\${resInfo.locked ? ' (锁定)' : \` (\${count}档)\`}</div>\`
      : '';

    return \`
      \${resBadgeHtml}
      <div class="gk-const-stage" data-stage="constellation" data-scheme="\${isDark ? 'dark' : 'light'}">
        <svg class="gk-const-svg" viewBox="0 0 268 108">
          <defs>\${defsSvg}</defs>
          <g class="gk-const-dust">\${depthDustSvg}</g>
          <g class="gk-const-edges">\${edgesSvg}</g>
          \${ambientSvg}
        </svg>
        \${dimStarsHtml}
        \${anchorHtml}
      </div>
    \`;
  }

  function buildAstrolabeHtml(levels, activeIdx, activeEffort, hoverIdx, zh, gemSrc, scheme = 'dark') {
    const isDark = scheme !== 'light';
    const cx = 130;
    const cy = 114;
    const R = 84;
    const startDeg = -152;
    const endDeg = -28;
    const polar = (deg, radius) => {
      const rad = (deg * Math.PI) / 180;
      return { x: cx + radius * Math.cos(rad), y: cy + radius * Math.sin(rad) };
    };
    const arcPath = (d0, d1, radius) => {
      const p0 = polar(d0, radius);
      const p1 = polar(d1, radius);
      return \`M \${p0.x.toFixed(1)} \${p0.y.toFixed(1)} A \${radius} \${radius} 0 0 1 \${p1.x.toFixed(1)} \${p1.y.toFixed(1)}\`;
    };
    const count = Math.max(1, levels.length);
    const degAt = (i) => (count === 1 ? -90 : startDeg + (i / (count - 1)) * (endDeg - startDeg));
    const displayIdx = hoverIdx >= 0 ? hoverIdx : activeIdx;
    const displayEffort = levels[displayIdx] || activeEffort;
    const activeDeg = degAt(displayIdx);
    const activePt = polar(activeDeg, R);
    const glowPx = isDark ? (6 + displayIdx * 2.5) : (8 + displayIdx * 4);
    const gemScale = (0.94 + (displayIdx / Math.max(1, count - 1)) * 0.16).toFixed(2);
    const gradId = isDark ? 'gkAstroGradDark' : 'gkAstroGradLight';
    const beamId = isDark ? 'gkAstroBeamDark' : 'gkAstroBeamLight';
    const activeArc = displayIdx > 0
      ? (isDark
          ? \`<path d="\${arcPath(startDeg, activeDeg, R)}" fill="none" stroke="url(#\${gradId})" stroke-width="5.2" opacity="0.22" stroke-linecap="round" /><path d="\${arcPath(startDeg, activeDeg, R)}" fill="none" stroke="url(#\${gradId})" stroke-width="2.1" stroke-linecap="round" />\`
          : \`<path d="\${arcPath(startDeg, activeDeg, R)}" fill="none" stroke="url(#\${gradId})" stroke-width="3.2" stroke-linecap="round" />\`)
      : '';

    const starsHtml = levels.map((lv, idx) => {
      const pt = polar(degAt(idx), R);
      const cls = [
        idx === activeIdx ? 'is-active' : '',
        idx <= displayIdx ? 'is-passed' : '',
        idx === hoverIdx ? 'is-hover-target' : '',
      ].filter(Boolean).join(' ');
      return \`
        <button type="button" class="gk-astro-star-btn \${cls}" data-effort="\${lv}" style="left:\${pt.x.toFixed(1)}px;top:\${pt.y.toFixed(1)}px;">
          <span class="gk-astro-dot"></span>
          <span class="gk-astro-lbl">\${formatEffortLabel(lv, zh)}</span>
        </button>
      \`;
    }).join('');

    const gemFilter = isDark
      ? \`brightness(0.98) saturate(1.18) contrast(1.06) drop-shadow(0 0 \${glowPx}px rgba(129,140,248,0.62))\`
      : \`drop-shadow(0 0 \${glowPx}px rgba(139,92,246,0.78))\`;

    return \`
      <div class="gk-astro-stage" data-stage="astrolabe" data-scheme="\${isDark ? 'dark' : 'light'}">
        <svg class="gk-astro-svg" viewBox="0 0 260 146">
          <defs>
            <linearGradient id="\${gradId}" x1="0%" y1="50%" x2="100%" y2="50%">
              <stop offset="0%" stop-color="\${isDark ? '#67E8F9' : '#38BDF8'}" />
              <stop offset="52%" stop-color="\${isDark ? '#818CF8' : '#7C3AED'}" />
              <stop offset="100%" stop-color="\${isDark ? '#E879F9' : '#EC4899'}" />
            </linearGradient>
            <linearGradient id="\${beamId}" x1="50%" y1="100%" x2="50%" y2="0%">
              <stop offset="0%" stop-color="\${isDark ? 'rgba(129,140,248,0.68)' : 'rgba(124,58,237,0.82)'}" />
              <stop offset="100%" stop-color="\${isDark ? 'rgba(103,232,249,0.82)' : 'rgba(56,189,248,0.92)'}" />
            </linearGradient>
          </defs>
          <path d="\${arcPath(startDeg - 5, endDeg + 5, R + 12)}" fill="none" stroke="\${isDark ? 'rgba(148,163,184,0.20)' : 'rgba(139,92,246,0.28)'}" stroke-width="1" stroke-dasharray="2 5" />
          <path d="\${arcPath(startDeg, endDeg, R)}" fill="none" stroke="\${isDark ? 'rgba(148,163,184,0.24)' : 'rgba(148,163,184,0.42)'}" stroke-width="\${isDark ? '1.6' : '2.2'}" stroke-linecap="round" />
          \${activeArc}
          <line x1="\${cx}" y1="\${cy}" x2="\${activePt.x.toFixed(1)}" y2="\${activePt.y.toFixed(1)}" stroke="url(#\${beamId})" stroke-width="\${isDark ? '1.35' : '1.8'}" stroke-dasharray="3 3" opacity="\${isDark ? '0.84' : '0.92'}" />
        </svg>
        \${starsHtml}
        <div class="gk-astro-core">
          <img class="gk-astro-gem" src="\${gemSrc}" alt="" draggable="false" style="transform:scale(\${gemScale});filter:\${gemFilter};" />
          <span class="gk-astro-readout">\${formatEffortLabel(displayEffort, zh)}</span>
        </div>
      </div>
    \`;
  }

  function buildGravityHtml(levels, activeIdx, activeEffort, hoverIdx, zh, gemSrc, scheme = 'dark') {
    const isDark = scheme !== 'light';
    const count = Math.max(1, levels.length);
    const displayIdx = hoverIdx >= 0 ? hoverIdx : activeIdx;
    const minD = 76;
    const maxD = 166;
    const ringsHtml = levels.map((lv, idx) => {
      const d = count === 1 ? 132 : Math.round(minD + (idx / (count - 1)) * (maxD - minD));
      const cls = [
        idx === activeIdx ? 'is-active' : '',
        idx <= displayIdx ? 'is-lit' : '',
        idx === hoverIdx ? 'is-hover-target' : '',
      ].filter(Boolean).join(' ');
      return \`
        <div class="gk-grav-ring \${cls}" data-ring-idx="\${idx}" style="width:\${d}px;height:\${d}px;">
          <span class="gk-grav-tag">\${formatEffortLabel(lv, zh)}</span>
        </div>
      \`;
    }).reverse().join('');
    const gemScale = (0.94 + (displayIdx / Math.max(1, count - 1)) * 0.18).toFixed(2);
    const glowPx = isDark ? (6 + displayIdx * 2.5) : (8 + displayIdx * 4);
    const gemFilter = isDark
      ? \`brightness(0.98) saturate(1.18) contrast(1.06) drop-shadow(0 0 \${glowPx}px rgba(56,189,248,0.58))\`
      : \`drop-shadow(0 0 \${glowPx}px rgba(59,130,246,0.78))\`;
    return \`
      <div class="gk-grav-stage" data-stage="gravity" data-scheme="\${isDark ? 'dark' : 'light'}">
        \${ringsHtml}
        <div class="gk-grav-core">
          <img class="gk-grav-gem" src="\${gemSrc}" alt="" draggable="false" style="transform:scale(\${gemScale});filter:\${gemFilter};" />
        </div>
      </div>
    \`;
  }

  function buildCrystalArrayHtml(levels, activeIdx, _activeEffort, hoverIdx, zh, gemSrc, scheme = 'dark') {
    const isDark = scheme !== 'light';
    const count = Math.max(1, levels.length);
    const displayIdx = hoverIdx >= 0 ? hoverIdx : activeIdx;
    const bridgePct = count <= 1 ? 100 : (displayIdx / (count - 1)) * 100;
    const nodesHtml = levels.map((lv, idx) => {
      const size = Math.round(24 + (idx / Math.max(1, count - 1)) * 22);
      const cls = [
        idx === activeIdx ? 'is-active' : '',
        idx <= displayIdx ? 'is-lit' : '',
        idx === hoverIdx ? 'is-hover-target' : '',
      ].filter(Boolean).join(' ');
      return \`
        <button type="button" class="gk-crys-node \${cls}" data-effort="\${lv}">
          <span class="gk-crys-gem-wrap" style="width:\${size}px;height:\${size}px;">
            <img class="gk-crys-gem" src="\${gemSrc}" alt="" draggable="false" style="width:\${size}px;height:\${size}px;" />
          </span>
          <span class="gk-crys-lbl">\${formatEffortLabel(lv, zh)}</span>
        </button>
      \`;
    }).join('');
    return \`
      <div class="gk-crys-stage" data-stage="crystal" data-scheme="\${isDark ? 'dark' : 'light'}">
        <div class="gk-crys-bridge"><div class="gk-crys-bridge-fill" style="transform:scaleX(\${(Math.max(0, Math.min(100, bridgePct)) / 100).toFixed(4)})"></div></div>
        \${nodesHtml}
      </div>
    \`;
  }

  function renderParadigmPopoverContent(forceWave = false) {
    const pop = document.getElementById(SLIDER_POP_ID);
    if (!pop) return;
    const style = resolveStyle();
    const scheme = resolveColorScheme();
    currentScheme = scheme;
    setAttrIfChanged(pop, 'data-gk-paradigm', style);
    setAttrIfChanged(pop, 'data-gk-mr-scheme', scheme);
    const meta = STYLE_META_MAP[style] || STYLE_META[0];
    const info = resonanceModelInfo || lastTriggerInfo;
    const zh = isZhUi();
    const levels = resonanceModelInfo && Array.isArray(resonanceModelInfo.levels) && resonanceModelInfo.levels.length > 0
      ? resonanceModelInfo.levels
      : getAvailableLevelsForModel(info);
    const activeEffort = resonanceModelInfo ? (resonanceModelInfo.effort || levels[levels.length - 1] || 'medium') : (previewEffort || info.effort || 'medium');
    const rawIdx = levels.indexOf(activeEffort);
    const activeIdx = rawIdx >= 0 ? rawIdx : Math.min(levels.length - 1, Math.floor(levels.length / 2));
    const hoverIdx = hoveredEffort ? levels.indexOf(hoveredEffort) : -1;
    const gemSrc = getStarGemSrc();

    const nameEl = pop.querySelector('.gk-rn-name');
    const bodyEl = pop.querySelector('.gk-rn-body');
    const footEl = pop.querySelector('.gk-rn-foot');
    if (nameEl) nameEl.textContent = \`\${meta.icon} \${meta.label}\`;

    let stageHtml = '';
    if (style === 'constellation') stageHtml = buildConstellationHtml(levels, activeIdx, activeEffort, hoverIdx, zh, gemSrc, scheme);
    else if (style === 'gravity-core') stageHtml = buildGravityHtml(levels, activeIdx, activeEffort, hoverIdx, zh, gemSrc, scheme);
    else if (style === 'crystal-array') stageHtml = buildCrystalArrayHtml(levels, activeIdx, activeEffort, hoverIdx, zh, gemSrc, scheme);
    else stageHtml = buildAstrolabeHtml(levels, activeIdx, activeEffort, hoverIdx, zh, gemSrc, scheme);

    const stageSig = scheme + '|' + stageHtml;
    if (bodyEl && bodyEl.dataset.sig !== stageSig) {
      bodyEl.innerHTML = stageHtml;
      bodyEl.dataset.sig = stageSig;
      if (style === 'constellation') {
        const reduced = isConst3dReducedMotion();
        syncConst3dDom(pop, reduced ? 0 : const3dCam.yaw, reduced ? 0 : const3dCam.pitch);
      }
    }

    if (footEl) {
      const footHtml = info.locked
        ? \`<div class="gk-rn-lock-banner">🔒 \${info.lockReason || (zh ? '该模型为固定推理档位' : 'Fixed reasoning effort')}</div>\`
        : '';
      if (footEl.dataset.sig !== footHtml) {
        footEl.innerHTML = footHtml;
        footEl.dataset.sig = footHtml;
      }
    }

    syncActiveStyleButtons(style);
    if (sliderPopOpen && style === 'constellation') startConst3dLoop();
    else stopConst3dLoop();
    if (forceWave) emitMagneticWave(pop, 50, 56);
  }

  function openSliderPopover(pin = false) {
    if (resolveStyle() === 'native' || isNativeFallbackBypassActive()) return;
    cancelHoverClose();
    ensureParadigmPopover();
    const pop = document.getElementById(SLIDER_POP_ID);
    const pill = document.getElementById(PILL_TRIGGER_ID);
    if (!pop) return;
    attachGemFallback(pop);
    sliderPopOpen = true;
    if (pin) sliderPinned = true;
    renderParadigmPopoverContent(false);
    positionSliderPopover(true);
    pop.classList.add('is-open');
    if (pill) pill.classList.add('is-open');
    if (resolveStyle() === 'constellation') startConst3dLoop();
  }

  function closeSliderPopover() {
    cancelHoverClose();
    stopConst3dLoop();
    const3dCam.hovering = false;
    sliderPopOpen = false;
    sliderPinned = false;
    sliderAutoOpenedByModelPop = false;
    scrubbing = false;
    hoveredEffort = '';
    previewEffort = '';
    const pop = document.getElementById(SLIDER_POP_ID);
    const pill = document.getElementById(PILL_TRIGGER_ID);
    if (pop) {
      pop.classList.remove('is-open');
      pop.classList.remove('is-scrubbing');
    }
    if (pill) pill.classList.remove('is-open');
  }

  function handleEffortSelection(targetEffort, sourceEl) {
    if (!targetEffort) return;
    if (isNativeFallbackBypassActive()) {
      if (sliderPopOpen && (!resolveAlwaysOn() || !Number.isFinite(nativeFallbackBypassUntil))) {
        closeSliderPopover();
      }
      delegateToVisibleNativeTrigger();
      return;
    }
    if (lastTriggerInfo.locked) {
      if (typeof ctx.showSpeechBubble === 'function') {
        ctx.showSpeechBubble(lastTriggerInfo.lockReason || '该模型为固定推理档位', 2400);
      }
      return;
    }
    previewEffort = targetEffort;
    renderParadigmPopoverContent(true);
    const pill = document.getElementById(PILL_TRIGGER_ID);
    if (pill) emitMagneticWave(pill, 50, 50);
    if (sourceEl && sourceEl.id === SLIDER_POP_ID) emitMagneticWave(sourceEl, 50, 56);
    if (lastTriggerInfo.effortInferred || targetEffort !== lastTriggerInfo.effort) {
      void applyEffortViaNativeMenu(targetEffort);
    }
  }

  function handleWheelStep(ev, fromTrigger = false) {
    if (resolveStyle() === 'native' || isNativeFallbackBypassActive()) return;
    ev.preventDefault();
    ev.stopPropagation();
    const now = Date.now();
    if (now - lastWheelAt < 240) return;
    lastWheelAt = now;
    if (!sliderPopOpen) {
      openSliderPopover();
    }
    if (lastTriggerInfo.locked) {
      if (typeof ctx.showSpeechBubble === 'function') {
        ctx.showSpeechBubble(lastTriggerInfo.lockReason || '该模型为固定推理档位', 2200);
      }
      return;
    }
    const levels = getAvailableLevelsForModel(lastTriggerInfo);
    const cur = previewEffort || lastTriggerInfo.effort || 'medium';
    const delta = (ev.deltaY < 0 || ev.deltaX > 0) ? 1 : -1;
    const next = stepEffortLevel(levels, cur, delta);
    if (next !== cur) {
      handleEffortSelection(next, document.getElementById(SLIDER_POP_ID));
    } else {
      emitMagneticWave(document.getElementById(SLIDER_POP_ID), 50, 56);
    }
    if (fromTrigger) {
      if (wheelAutoCloseTimer) clearTimeout(wheelAutoCloseTimer);
      wheelAutoCloseTimer = setTimeout(() => {
        wheelAutoCloseTimer = null;
        if (!scrubbing) scheduleHoverClose();
      }, 1500);
    }
  }

  function sleepMs(ms) {
    return new Promise((r) => setTimeout(r, ms));
  }

  async function waitForMatch(fn, timeoutMs = 360, stepMs = 24, isAborted = null) {
    const end = Date.now() + timeoutMs;
    while (!stopped && !(isAborted && isAborted())) {
      const res = fn();
      if (res) return res;
      if (Date.now() >= end) return null;
      await sleepMs(stepMs);
      if (stopped || (isAborted && isAborted())) return null;
    }
    return null;
  }

  function isElContainedIn(container, node) {
    if (!container || !node) return false;
    if (container === node) return true;
    if (typeof container.contains === 'function') {
      try { return Boolean(container.contains(node)); } catch {}
    }
    let cur = node.parentElement || node.parentNode;
    while (cur) {
      if (cur === container) return true;
      cur = cur.parentElement || cur.parentNode;
    }
    return false;
  }

  function isOwnMenuRole(el) {
    if (!el || el.nodeType !== 1) return false;
    const role = String(el.getAttribute?.('role') || '').toLowerCase();
    return role === 'menu' || role === 'listbox';
  }

  function isHiddenOrClosedMenuEl(el) {
    if (!el || el.nodeType !== 1) return true;
    let cur = el;
    while (cur && cur.nodeType === 1) {
      if (
        cur.tagName === 'BODY' ||
        cur.tagName === 'HTML' ||
        (typeof document !== 'undefined' && (cur === document.body || cur === document.documentElement))
      ) {
        break;
      }
      if (
        cur.getAttribute?.('aria-hidden') === 'true' ||
        cur.hasAttribute?.('hidden') ||
        cur.hidden === true ||
        (cur.hasAttribute?.('data-closed') && cur.getAttribute?.('data-closed') !== 'false') ||
        cur.getAttribute?.('data-state') === 'closed'
      ) {
        return true;
      }
      cur = cur.parentElement || cur.parentNode;
    }
    return false;
  }

  function belongsToMenuEl(row, menuEl) {
    if (!row || !menuEl || row === menuEl) return false;
    let cur = row.parentElement || row.parentNode;
    // row 已来自 menuEl.querySelectorAll(...)；mock 行无父链或 DOM 重渲染短暂脱树时直接放行
    if (!cur) return true;
    while (cur && cur !== menuEl) {
      if (isOwnMenuRole(cur)) return false;
      if (
        cur.nodeType === 9 ||
        cur.tagName === 'BODY' ||
        cur.tagName === 'HTML' ||
        (typeof document !== 'undefined' && (cur === document || cur === document.body || cur === document.documentElement))
      ) {
        return false;
      }
      cur = cur.parentElement || cur.parentNode;
    }
    return true;
  }

  function isDistinctMenu(candidate, refMenu) {
    if (!candidate || !candidate.el || !refMenu || !refMenu.el) return false;
    if (candidate.el === refMenu.el) return false;
    if (isElContainedIn(candidate.el, refMenu.el)) return false;
    if (isElContainedIn(refMenu.el, candidate.el)) {
      // Antigravity 原生二级/三级子菜单（jM）无 Portal，直接嵌套渲染在主菜单 DOM 内；
      // 仅当其自身为独立 [role="menu"] / [role="listbox"] 且非主面板容器时视为合法独立子菜单
      return isOwnMenuRole(candidate.el) && String(candidate.el.getAttribute?.('data-testid') || '') !== 'model-selector-panel';
    }
    return true;
  }

  function isNonOptionMenuButton(el) {
    if (!el || el.nodeType !== 1) return true;
    const tid = String(el.getAttribute?.('data-testid') || '');
    if (
      tid === 'model-selector-header-refresh' ||
      tid === 'model-selector-refresh' ||
      tid === 'model-selector-effort-info' ||
      tid === 'model-selector-mode-back' ||
      tid === 'model-selector-add-custom-model' ||
      tid === 'model-selector-edit-custom-model' ||
      /^model-selector-header-/.test(tid) ||
      /^model-selector-(?:.*-)?(?:info|refresh|help|close|back)$/.test(tid)
    ) {
      return true;
    }
    const role = String(el.getAttribute?.('role') || '').toLowerCase();
    if (role === 'menuitem' || role === 'menuitemradio' || role === 'option') return false;
    if (el.tagName === 'BUTTON' && !tid && !role) {
      const ariaLabel = String(el.getAttribute?.('aria-label') || '').trim();
      if (/^(?:refresh|reload|close|info|help|back|刷新|关闭|说明|详情|帮助|返回)$/i.test(ariaLabel)) {
        return true;
      }
    }
    return false;
  }

  function isNativeModelMenuLoading(scopeEl = null) {
    try {
      if (scopeEl && typeof scopeEl.querySelector === 'function') {
        if (scopeEl.querySelector('[data-testid="model-selector-loading"], [data-testid="model-selector-empty"]')) {
          return true;
        }
      }
      if (typeof document !== 'undefined' && typeof document.querySelector === 'function') {
        return Boolean(document.querySelector('[data-testid="model-selector-loading"], [data-testid="model-selector-empty"]'));
      }
    } catch {}
    return false;
  }

  function extractEffortSubmenuRowLevel(row) {
    if (!row || isNonOptionMenuButton(row)) return '';
    const tid = String(row.getAttribute?.('data-testid') || '');
    if (
      tid === 'model-selector-item' ||
      tid === 'model-selector-effort-group-row' ||
      tid === 'model-selector-orchestrator' ||
      tid === 'model-selector-plan-locked-item' ||
      tid === 'model-selector-view-usage' ||
      tid === 'model-selector-manage-api-key' ||
      tid === 'model-selector-mode-row' ||
      tid === 'model-selector-mode-pill' ||
      tid === 'model-selector-picker-row'
    ) {
      return '';
    }
    if (
      row.hasAttribute?.('data-model-base') ||
      row.hasAttribute?.('data-model-label') ||
      row.querySelector?.('[data-model-base], [data-model-label], [data-testid="model-selector-row-label"]')
    ) {
      return '';
    }
    if (tid === 'model-selector-effort-option' || row.hasAttribute?.('data-effort') || row.querySelector?.('[data-effort]')) {
      return extractNativeRowEffort(row, true) || extractNativeRowEffort(row, false);
    }
    const txt = extractSpacedText(row);
    if (!txt || classifyModelFamily(txt)) return '';
    const exact = extractNativeRowEffort(row, true);
    if (exact) return exact;
    const role = String(row.getAttribute?.('role') || '').toLowerCase();
    if (role === 'menuitemradio' || role === 'option') {
      const leaves = row.querySelectorAll?.('span, div, p') || [];
      for (const leaf of leaves) {
        if (leaf.children && leaf.children.length > 0) continue;
        const hit = classifyEffortLevel(String(leaf.textContent || '').trim(), true);
        if (hit) return hit;
      }
      return extractNativeRowEffort(row, false);
    }
    return '';
  }

  function isEffortSubMenu(m, mainMenu) {
    if (!m || !m.el || !Array.isArray(m.rows) || m.rows.length === 0) return false;
    if (mainMenu && !isDistinctMenu(m, mainMenu)) return false;
    const selfTid = String(m.el.getAttribute?.('data-testid') || '');
    if (selfTid === 'model-selector-panel') return false;
    if (m.el.querySelector?.('[data-testid="model-selector-panel"], [data-testid="model-selector-effort-group-row"], [data-testid="model-selector-item"], [data-testid="model-selector-orchestrator"], [data-testid="model-selector-view-usage"], [data-testid="model-selector-mode-row"], [data-testid="model-selector-picker-row"]')) {
      return false;
    }
    return m.rows.some((r) => Boolean(extractEffortSubmenuRowLevel(r)));
  }

  function isPlannerSubMenu(m, mainMenu) {
    if (!m || !m.el || !Array.isArray(m.rows) || m.rows.length === 0) return false;
    if (mainMenu && !isDistinctMenu(m, mainMenu)) return false;
    const selfTid = String(m.el.getAttribute?.('data-testid') || '');
    if (selfTid === 'model-selector-panel') return false;
    if (m.el.querySelector?.('[data-testid="model-selector-panel"], [data-testid="model-selector-effort-group-row"], [data-testid="model-selector-orchestrator"], [data-testid="model-selector-view-usage"], [data-testid="model-selector-mode-row"], [data-testid="model-selector-picker-row"]')) {
      return false;
    }
    return m.rows.some((r) => {
      if (isNonOptionMenuButton(r)) return false;
      const fam = classifyModelFamily(extractNativeRowBaseName(r) || extractSpacedText(r));
      return Boolean(fam && fam !== 'orchestrator');
    });
  }

  function findOpenMenus() {
    const out = [];
    const seen = new Set();
    const candidates = [];
    try {
      const trigger = document.querySelector('[data-testid="model-selector-trigger"]');
      const ctrlId = trigger?.getAttribute?.('aria-controls');
      if (ctrlId) {
        const ctrlEl = document.getElementById(ctrlId);
        if (ctrlEl) candidates.push(ctrlEl);
      }
    } catch {}
    const nodes = document.querySelectorAll('[role="menu"], [role="listbox"], .agy-overlay, [data-testid="model-selector-panel"], [data-radix-popper-content-wrapper] > *, [data-floating-ui-portal] > *, [data-base-ui-portal] [role="menu"]');
    for (const el of nodes) candidates.push(el);
    for (const el of candidates) {
      if (!el || el.nodeType !== 1 || seen.has(el)) continue;
      seen.add(el);
      if (el.id === SLIDER_POP_ID || el.id === MODEL_POP_ID || el.closest('#gemineko-cdp-composer-dock, #gemineko-home-right-workshop, #gemineko-meme-picker-pop, #' + SLIDER_POP_ID + ', #' + MODEL_POP_ID)) continue;
      if (isHiddenOrClosedMenuEl(el)) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 90 || r.height < 36) continue;
      const selfRole = el.getAttribute('role');
      const selfTid = el.getAttribute('data-testid');
      if (
        el.querySelector('[role="menu"], [role="listbox"], [data-testid="model-selector-panel"]') &&
        selfRole !== 'menu' &&
        selfRole !== 'listbox' &&
        selfTid !== 'model-selector-panel'
      ) continue;
      const rows = [...el.querySelectorAll('[role="menuitem"], [role="menuitemradio"], [role="option"], [data-radix-collection-item], [data-testid="model-selector-item"], [data-testid="model-selector-effort-group-row"], [data-testid="model-selector-orchestrator"], [data-testid="model-selector-effort-option"], [data-testid="model-selector-plan-locked-item"], [data-testid="model-selector-mode-row"], [data-testid="model-selector-mode-pill"], [data-testid="model-selector-picker-row"], [data-testid="model-selector-picker-effort-box"], [data-testid="model-selector-picker-effort-pill"], button')]
        .filter((row) => !isNonOptionMenuButton(row) && belongsToMenuEl(row, el));
      if (rows.length < 1) continue;
      const elIsMenuRole = isOwnMenuRole(el);
      if (!elIsMenuRole && out.some((existing) => isElContainedIn(existing.el, el))) continue;
      for (let i = out.length - 1; i >= 0; i--) {
        if (isElContainedIn(el, out[i].el) && !isOwnMenuRole(out[i].el)) out.splice(i, 1);
      }
      out.push({ el, rows, rect: r });
    }
    return out;
  }

  function findOpenModelMenus() {
    const all = findOpenMenus();
    if (all.length <= 1) return all;
    const isModelMenu = (m) => (
      m.el?.getAttribute?.('data-testid') === 'model-selector-panel' ||
      Boolean(m.el?.querySelector?.('[data-testid="model-selector-panel"]')) ||
      m.rows.some((r) => {
        const tid = r.getAttribute?.('data-testid');
        return Boolean(
          r.hasAttribute?.('data-model-label') ||
          r.querySelector?.('[data-model-label], [data-model-base]') ||
          tid === 'model-selector-item' ||
          tid === 'model-selector-effort-group-row' ||
          tid === 'model-selector-orchestrator' ||
          tid === 'model-selector-mode-row' ||
          tid === 'model-selector-mode-pill' ||
          tid === 'model-selector-picker-row' ||
          tid === 'model-selector-picker-effort-box' ||
          tid === 'model-selector-picker-effort-pill' ||
          classifyModelFamily(extractSpacedText(r))
        );
      })
    );
    const matched = all.filter(isModelMenu);
    return matched.length > 0 ? matched : all;
  }

  function extractNativeRowBaseName(row) {
    if (!row) return '';
    try {
      const selfLabel = String(row.getAttribute?.('data-model-label') || '').trim();
      if (selfLabel) return selfLabel;
      const labelEl = row.querySelector?.('[data-model-label]');
      const labelAttr = String(labelEl?.getAttribute?.('data-model-label') || '').trim();
      if (labelAttr) return labelAttr;
      const rowLabelEl = row.querySelector?.('[data-testid="model-selector-row-label"]');
      const rowLabelTxt = String(rowLabelEl?.textContent || '').replace(/\\s+/g, ' ').trim();
      if (rowLabelTxt) return rowLabelTxt;
      const selfBase = String(row.getAttribute?.('data-model-base') || '').trim();
      if (selfBase) return selfBase;
      const baseEl = row.querySelector?.('[data-model-base]');
      const attr = String(baseEl?.getAttribute?.('data-model-base') || '').trim();
      if (attr) return attr;
    } catch {}
    return '';
  }

  function extractNativeRowEffort(row, exactOnly = false) {
    if (!row) return '';
    try {
      const selfEff = String(row.getAttribute?.('data-effort') || '').trim();
      if (selfEff) {
        const hit = classifyEffortLevel(selfEff, true);
        if (hit) return hit;
      }
      const nestedEff = String(row.querySelector?.('[data-effort]')?.getAttribute?.('data-effort') || '').trim();
      if (nestedEff) {
        const hit = classifyEffortLevel(nestedEff, true);
        if (hit) return hit;
      }
    } catch {}
    return classifyEffortLevel(extractSpacedText(row), exactOnly);
  }

  function activateNativeMenuRow(row) {
    if (!row) return false;
    try {
      if (typeof row.click === 'function') {
        row.click();
        return true;
      }
      if (typeof MouseEvent === 'function' && typeof row.dispatchEvent === 'function') {
        row.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 }));
        return true;
      }
    } catch {}
    return false;
  }

  function clickNativeTriggerSilently(trigger) {
    if (!trigger) return;
    if (trigger.getAttribute?.('aria-expanded') === 'true' && findOpenModelMenus().length > 0) return;
    bypassNativeTriggerClick = true;
    try { trigger.setAttribute?.('data-gk-mr-bypass', '1'); } catch {}
    try {
      const evOpts = { bubbles: true, cancelable: true, button: 0, buttons: 1 };
      if (typeof PointerEvent === 'function') {
        try { trigger.dispatchEvent(new PointerEvent('pointerdown', { ...evOpts, pointerType: 'mouse', isPrimary: true })); } catch {}
      }
      if (typeof MouseEvent === 'function') {
        try { trigger.dispatchEvent(new MouseEvent('mousedown', evOpts)); } catch {}
      }
      // Base UI 与 Radix Trigger 常在 mousedown/pointerdown 阶段即展开菜单；仅当尚未展开时再补 click，防止双击瞬间反关
      const openedByDown = trigger.getAttribute?.('aria-expanded') === 'true' || findOpenModelMenus().length > 0;
      if (!openedByDown) {
        if (typeof MouseEvent === 'function') {
          try { trigger.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true, button: 0, buttons: 0 })); } catch {}
        }
        if (typeof trigger.click === 'function') trigger.click();
      }
    } finally {
      setTimeout(() => {
        bypassNativeTriggerClick = false;
        try { trigger.removeAttribute?.('data-gk-mr-bypass'); } catch {}
      }, 48);
    }
  }

  function delegateToVisibleNativeTrigger() {
    if (stopped || switchingEffort || harvestingModels) return false;
    clearNativeMenuHideAttrs();
    const trigger = typeof document !== 'undefined'
      ? document.querySelector('[data-testid="model-selector-trigger"]')
      : null;
    if (!trigger) return false;
    clickNativeTriggerSilently(trigger);
    return true;
  }

  async function openNativeSubMenuForRow(mainMenu, targetRow, subPredicate, isAborted = null) {
    if (!mainMenu || !targetRow || (isAborted && isAborted())) return null;
    const preExistingEls = new Set(findOpenMenus().map((m) => m.el));
    const evOpts = { bubbles: true, cancelable: true };
    const dispatchOpenSignals = () => {
      try {
        if (typeof PointerEvent === 'function') {
          targetRow.dispatchEvent(new PointerEvent('pointerenter', evOpts));
          targetRow.dispatchEvent(new PointerEvent('pointermove', evOpts));
        }
        if (typeof MouseEvent === 'function') {
          targetRow.dispatchEvent(new MouseEvent('mouseenter', evOpts));
          targetRow.dispatchEvent(new MouseEvent('mouseover', evOpts));
        }
        targetRow.focus?.();
        if (typeof KeyboardEvent === 'function') {
          // Antigravity 使用 Base UI Menu：悬停模拟在静默态下不会立即展开二级菜单，ArrowRight 可 0ms 稳定展开
          targetRow.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', code: 'ArrowRight', bubbles: true, cancelable: true }));
        }
      } catch {}
    };
    const pickBestSubMenu = (matched) => {
      if (!matched || matched.length === 0) return null;
      if (matched.length === 1) return matched[0];
      const ctrlAttr = String(targetRow.getAttribute?.('aria-controls') || '').trim();
      if (ctrlAttr) {
        const ctrlIds = ctrlAttr.split(/\\s+/).filter(Boolean);
        const byExactId = matched.find((m) => {
          const id = String(m.el?.id || m.el?.getAttribute?.('id') || '');
          return Boolean(id && ctrlIds.includes(id));
        });
        if (byExactId) return byExactId;
        if (typeof document !== 'undefined' && typeof document.getElementById === 'function') {
          for (const cid of ctrlIds) {
            const ctrlEl = document.getElementById(cid);
            if (!ctrlEl) continue;
            const byCtrlEl = matched.find((m) => ctrlEl === m.el || isElContainedIn(ctrlEl, m.el) || isElContainedIn(m.el, ctrlEl));
            if (byCtrlEl) return byCtrlEl;
          }
        }
      }
      const isMenuOptionRow = (node) => {
        if (!node || node.nodeType !== 1) return false;
        const r = String(node.getAttribute?.('role') || '').toLowerCase();
        if (r === 'menuitem' || r === 'menuitemradio' || r === 'option') return true;
        const tid = String(node.getAttribute?.('data-testid') || '');
        return (
          tid === 'model-selector-item' ||
          tid === 'model-selector-effort-group-row' ||
          tid === 'model-selector-orchestrator' ||
          tid === 'model-selector-plan-locked-item' ||
          tid === 'model-selector-effort-option' ||
          tid === 'orchestrator-picker-row' ||
          tid === 'orchestrator-picker-effort'
        );
      };
      const isAdjacentSiblingMenu = (row, menuEl) => {
        const nextSib = row?.nextElementSibling;
        if (!nextSib || !menuEl) return false;
        if (nextSib === menuEl) return true;
        if (isMenuOptionRow(nextSib)) return false;
        return isElContainedIn(nextSib, menuEl);
      };
      const byContained = matched.find((m) => isElContainedIn(targetRow, m.el));
      if (byContained) return byContained;
      const freshList = matched.filter((m) => !preExistingEls.has(m.el));
      if (freshList.length === 1) return freshList[0];
      if (freshList.length > 1) {
        const freshSibling = freshList.find((m) => isAdjacentSiblingMenu(targetRow, m.el));
        return freshSibling || freshList[0];
      }
      const byAdjacentSibling = matched.find((m) => isAdjacentSiblingMenu(targetRow, m.el));
      if (byAdjacentSibling) return byAdjacentSibling;
      const byExplicitOpen = matched.find((m) => m.el?.hasAttribute?.('data-open') || m.el?.getAttribute?.('data-state') === 'open');
      if (byExplicitOpen) return byExplicitOpen;
      return matched[0];
    };
    const matchSub = () => {
      if (isAborted && isAborted()) return null;
      const matched = findOpenMenus().filter((m) => isDistinctMenu(m, mainMenu) && subPredicate(m));
      return pickBestSubMenu(matched);
    };
    dispatchOpenSignals();
    let subMenu = await waitForMatch(matchSub, 240, 20, isAborted);
    if (isAborted && isAborted()) return null;
    if (!subMenu) {
      try {
        targetRow.focus?.();
        if (typeof KeyboardEvent === 'function') {
          targetRow.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', code: 'ArrowRight', bubbles: true, cancelable: true }));
        }
      } catch {}
      subMenu = await waitForMatch(matchSub, 200, 20, isAborted);
      if (isAborted && isAborted()) return null;
    }
    return subMenu;
  }

  function isModePresetsPanel(panelEl) {
    if (!panelEl) return false;
    return Boolean(
      panelEl.querySelector?.('[data-testid="model-selector-mode-row"], [data-testid="model-selector-mode-pill"], [data-testid="model-selector-mode-back"], [data-testid="model-selector-picker-row"], [data-testid="model-selector-picker-effort-box"], [data-testid="model-selector-picker-effort-pill"]')
    );
  }

  function collectModePresetsPickerRows(panelEl) {
    if (!panelEl) return [];
    const pickerRows = [...(panelEl.querySelectorAll?.('[data-testid="model-selector-picker-row"]') || [])];
    if (pickerRows.length > 0) return pickerRows;
    return [...(panelEl.querySelectorAll?.('[data-testid="model-selector-item"], [data-testid="model-selector-orchestrator"], [data-testid="model-selector-plan-locked-item"]') || [])];
  }

  async function ensureModePresetsPickerView(menu, isAborted = null) {
    if (!menu || !menu.el || (isAborted && isAborted())) return null;
    const panelEl = menu.el;
    const existingRows = collectModePresetsPickerRows(panelEl);
    if (existingRows.length > 0) {
      return { el: panelEl, rows: existingRows };
    }
    const modePill = panelEl.querySelector?.('[data-testid="model-selector-mode-pill"]') ||
      menu.rows?.find((r) => r.getAttribute?.('data-testid') === 'model-selector-mode-pill');
    if (!modePill) return null;
    activateNativeMenuRow(modePill);
    return waitForMatch(() => {
      if (isAborted && isAborted()) return null;
      const curMenus = findOpenModelMenus();
      const curPanel = curMenus.find((m) => isModePresetsPanel(m.el))?.el || panelEl;
      const rows = collectModePresetsPickerRows(curPanel);
      return rows.length > 0 ? { el: curPanel, rows } : null;
    }, 420, 20, isAborted);
  }

  function findPickerEffortBoxForRow(row, panelEl) {
    if (!row) return null;
    const inside = row.querySelector?.('[data-testid="model-selector-picker-effort-box"]');
    if (inside) return inside;
    const next = row.nextElementSibling;
    if (next) {
      if (next.getAttribute?.('data-testid') === 'model-selector-picker-effort-box') return next;
      const inNext = next.querySelector?.('[data-testid="model-selector-picker-effort-box"]');
      if (inNext) return inNext;
    }
    const parent = row.parentElement;
    if (parent && parent !== panelEl) {
      const inParent = parent.querySelector?.('[data-testid="model-selector-picker-effort-box"]');
      if (inParent) return inParent;
    }
    return null;
  }

  async function applyEffortInModePresetsPanel(menu, targetItem, targetEffort, isAborted = null) {
    const modePillEl = menu?.el?.querySelector?.('[data-testid="model-selector-mode-pill"]') ||
      menu?.rows?.find((r) => r.getAttribute?.('data-testid') === 'model-selector-mode-pill');
    const modePillText = modePillEl ? extractSpacedText(modePillEl) : '';
    const modePillInfo = modePillText && !/choose\s*model|选择模型/i.test(modePillText) ? parseModelTriggerInfo(modePillText) : null;
    const pickerView = await ensureModePresetsPickerView(menu, isAborted);
    if ((isAborted && isAborted()) || !pickerView || !pickerView.rows.length) {
      return { ok: false, reason: 'no-picker-view' };
    }
    const panelEl = pickerView.el;
    const rowEntries = pickerView.rows.map((row) => ({
      el: row,
      dataModelBase: extractNativeRowBaseName(row),
      text: extractSpacedText(row),
    }));
    let targetRow = matchNativeModelRow(rowEntries, targetItem);
    if (!targetRow && modePillInfo && modePillInfo.family) {
      targetRow = matchNativeModelRow(rowEntries, {
        baseName: modePillInfo.modelBaseName,
        family: modePillInfo.family,
        isOrchestrator: modePillInfo.isOrchestrator,
      });
    }
    if (!targetRow && (!targetItem?.family || targetItem?.effortInferred)) {
      targetRow = pickerView.rows.find((row) =>
        row.getAttribute?.('aria-checked') === 'true' ||
        row.getAttribute?.('aria-selected') === 'true' ||
        row.getAttribute?.('data-selected') === 'true' ||
        row.getAttribute?.('data-state') === 'checked' ||
        row.hasAttribute?.('data-checked') ||
        Boolean(findPickerEffortBoxForRow(row, panelEl))
      ) || null;
    }
    if (!targetRow) {
      return { ok: false, reason: 'no-target-row' };
    }
    if (!targetEffort) {
      activateNativeMenuRow(targetRow);
      await sleepMs(40);
      if (isAborted && isAborted()) return { ok: false, reason: 'aborted' };
      if (findOpenMenus().length === 0) return { ok: true };
      const boxAfter = findPickerEffortBoxForRow(targetRow, panelEl) || panelEl.querySelector?.('[data-testid="model-selector-picker-effort-box"]');
      if (boxAfter) {
        const pills = [...(boxAfter.querySelectorAll?.('[data-testid="model-selector-picker-effort-pill"]') || [])];
        const wantEff = targetItem?.effort || 'medium';
        const hit = pills.find((p) => (extractNativeRowEffort(p, true) || extractNativeRowEffort(p, false)) === wantEff) ||
          pills.find((p) => p.getAttribute?.('aria-pressed') === 'true' || p.getAttribute?.('aria-checked') === 'true' || p.getAttribute?.('data-selected') === 'true') ||
          pills[0];
        if (hit) activateNativeMenuRow(hit);
      }
      return { ok: true };
    }

    let effortBox = findPickerEffortBoxForRow(targetRow, panelEl);
    let pills = effortBox ? [...(effortBox.querySelectorAll?.('[data-testid="model-selector-picker-effort-pill"]') || [])] : [];
    if (pills.length === 0) {
      activateNativeMenuRow(targetRow);
      const expanded = await waitForMatch(() => {
        if (isAborted && isAborted()) return null;
        const box = findPickerEffortBoxForRow(targetRow, panelEl) || panelEl.querySelector?.('[data-testid="model-selector-picker-effort-box"]');
        if (!box) return null;
        const list = [...(box.querySelectorAll?.('[data-testid="model-selector-picker-effort-pill"]') || [])];
        return list.length > 0 ? { box, pills: list } : null;
      }, 360, 20, isAborted);
      if (isAborted && isAborted()) return { ok: false, reason: 'aborted' };
      if (expanded) {
        effortBox = expanded.box;
        pills = expanded.pills;
      }
    }
    if (pills.length === 0) {
      return { ok: false, reason: 'no-effort-pills' };
    }
    const detected = [];
    let hitPill = null;
    for (const p of pills) {
      const lv = extractNativeRowEffort(p, true) || extractNativeRowEffort(p, false);
      if (lv) {
        if (!detected.includes(lv)) detected.push(lv);
        if (lv === targetEffort) hitPill = p;
      }
    }
    const baseLower = String(targetItem?.baseName || '').toLowerCase();
    if (detected.length >= 2 && baseLower) {
      detected.sort((a, b) => EFFORT_ORDER.indexOf(a) - EFFORT_ORDER.indexOf(b));
      modelEffortCache.set(baseLower, detected);
    }
    if (hitPill) {
      activateNativeMenuRow(hitPill);
      return { ok: true, detected };
    }
    return { ok: false, reason: 'effort-not-supported', detected };
  }

  async function confirmEffortRowWithOptionalContextWindow(mainMenu, effortMenu, hitRow, isAborted = null) {
    if (!hitRow || (isAborted && isAborted())) return false;
    if (hitRow.getAttribute?.('aria-haspopup') === 'menu') {
      const ctxSubMenu = await openNativeSubMenuForRow(
        effortMenu,
        hitRow,
        (m) => (!mainMenu || isDistinctMenu(m, mainMenu)) && isDistinctMenu(m, effortMenu) && m.rows.length > 0 && !m.el?.querySelector?.('[data-testid="model-selector-panel"], [data-testid="model-selector-effort-group-row"]'),
        isAborted,
      );
      if (isAborted && isAborted()) return false;
      if (ctxSubMenu && ctxSubMenu.rows.length > 0) {
        const ctxHit = ctxSubMenu.rows.find((r) =>
          r.getAttribute?.('aria-checked') === 'true' ||
          r.getAttribute?.('aria-selected') === 'true' ||
          r.getAttribute?.('data-state') === 'checked' ||
          r.hasAttribute?.('data-checked') ||
          Boolean(r.querySelector?.('svg[class*="check" i], path[d*="20 6 9 17 4 12"], path[d*="M5 13l4 4L19 7"]'))
        ) || ctxSubMenu.rows[0];
        if (ctxHit) {
          return activateNativeMenuRow(ctxHit);
        }
      }
    }
    return activateNativeMenuRow(hitRow);
  }

  /** 按叶子文本节点用空格拼接行文本，避免 <span>Gemini 4 Neon</span><span>高</span> 粘连导致档位误判 */
  function extractSpacedText(el) {
    if (!el) return '';
    try {
      if (typeof el.querySelectorAll === 'function') {
        const leaves = [];
        const walk = (node) => {
          if (!node) return;
          if (node.nodeType === 3) {
            const t = String(node.nodeValue || '').trim();
            if (t) leaves.push(t);
            return;
          }
          if (node.nodeType === 1 && node.childNodes && node.childNodes.length > 0) {
            for (const c of node.childNodes) walk(c);
          }
        };
        walk(el);
        if (leaves.length > 0) return leaves.join(' ').replace(/\\s+/g, ' ').trim();
      }
    } catch {}
    return String(el.textContent || '').replace(/\\s+/g, ' ').trim();
  }

  /**
   * 原生菜单自动化单串行互斥队列 + 超时熔断器：
   * 确保 harvestNativeModelCatalog / applyEffortViaNativeMenu / applyModelAndEffortViaNativeMenu / openNativeUsagePanel
   * 绝不并发争抢原生菜单，并在任意异常或超时后强制复位 switchingEffort / harvestingModels 与清理残留菜单。
   */
  function enqueueNativeMenuOp(kind, taskFn, timeoutMs = 2400) {
    const runOp = async () => {
      if (stopped) return;
      nativeMenuBusy = true;
      let aborted = false;
      let fuseTimer = null;
      const root = document.documentElement;
      try {
        const timeoutPromise = new Promise((_, reject) => {
          fuseTimer = setTimeout(() => {
            aborted = true;
            if (kind === 'effort' || kind === 'model-effort') {
              triggerNativeFallbackBypass();
            } else {
              clearNativeMenuHideAttrs();
            }
            switchingEffort = false;
            harvestingModels = false;
            if (findOpenMenus().length > 0) {
              try { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true })); } catch {}
            }
            reject(new Error('native-menu-timeout:' + kind));
          }, timeoutMs);
        });
        await Promise.race([
          Promise.resolve().then(() => taskFn(() => aborted || stopped)),
          timeoutPromise,
        ]);
      } catch {
        if (findOpenMenus().length > 0) {
          try { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true })); } catch {}
        }
      } finally {
        if (fuseTimer) { clearTimeout(fuseTimer); fuseTimer = null; }
        if (silentSwitchFuse) { clearTimeout(silentSwitchFuse); silentSwitchFuse = null; }
        if (root) root.removeAttribute('data-gk-mr-silent-switch');
        switchingEffort = false;
        harvestingModels = false;
        nativeMenuBusy = false;
      }
    };
    const next = nativeMenuQueue.then(runOp, runOp);
    nativeMenuQueue = next.catch(() => {});
    return next;
  }

  /**
   * 静默驱动 Antigravity 原生模型菜单及其二级推理档位子菜单完成真实后端切档。
   * @param {string} targetEffort
   */
  function applyEffortViaNativeMenu(targetEffort) {
    if (stopped || !targetEffort) return Promise.resolve();
    return enqueueNativeMenuOp('effort', async (isAborted) => {
      if (isAborted()) return;
      const info = lastTriggerInfo;
      if (info.locked || (!info.effortInferred && targetEffort === info.effort)) return;
      const trigger = document.querySelector('[data-testid="model-selector-trigger"]');
      if (!trigger) return;

      switchingEffort = true;
      const root = document.documentElement;
      if (root) root.setAttribute('data-gk-mr-silent-switch', '1');
      if (silentSwitchFuse) clearTimeout(silentSwitchFuse);
      silentSwitchFuse = setTimeout(() => {
        if (root) root.removeAttribute('data-gk-mr-silent-switch');
        switchingEffort = false;
      }, 1500);

      try {
        let menus = findOpenModelMenus();
        if (menus.length === 0) {
          clickNativeTriggerSilently(trigger);
          menus = await waitForMatch(() => {
            if (isAborted()) return null;
            const m = findOpenModelMenus();
            return m.length > 0 ? m : null;
          }, 420, 20, isAborted);
        }
        if (isAborted()) return;
        if (!menus || menus.length === 0) {
          if (!isNativeModelMenuLoading()) triggerNativeFallbackBypass();
          return;
        }

        const mainMenu = menus[0];
        const baseLower = String(info.modelBaseName || '').toLowerCase();
        if (isModePresetsPanel(mainMenu.el)) {
          const res = await applyEffortInModePresetsPanel(
            mainMenu,
            {
              baseName: info.modelBaseName,
              family: info.family,
              isOrchestrator: info.isOrchestrator,
              effort: info.effort,
              effortInferred: info.effortInferred,
            },
            targetEffort,
            isAborted,
          );
          if (isAborted()) return;
          if (res.ok) {
            clearNativeFallbackBypass();
          } else if (res.reason === 'effort-not-supported' && Array.isArray(res.detected) && res.detected.length > 0) {
            const zh = isZhUi();
            if (typeof ctx.showSpeechBubble === 'function') {
              ctx.showSpeechBubble(\`该模型仅支持：\${res.detected.map((d) => formatEffortLabel(d, zh)).join(' / ')}\`, 2400);
            }
          } else {
            triggerNativeFallbackBypass();
          }
          return;
        }

        const targetRow = matchNativeModelRow(
          mainMenu.rows.map((row) => ({ el: row, dataModelBase: extractNativeRowBaseName(row), text: extractSpacedText(row) })),
          { baseName: info.modelBaseName, family: info.family, isOrchestrator: info.isOrchestrator },
        );
        if (!targetRow) {
          triggerNativeFallbackBypass();
          return;
        }

        const subMenu = await openNativeSubMenuForRow(
          mainMenu,
          targetRow,
          (m) => isEffortSubMenu(m, mainMenu),
          isAborted,
        );
        if (isAborted()) return;
        if (!subMenu) {
          triggerNativeFallbackBypass();
          return;
        }

        const detected = [];
        let hitRow = null;
        for (const r of subMenu.rows) {
          const lv = extractEffortSubmenuRowLevel(r);
          if (lv) {
            if (!detected.includes(lv)) detected.push(lv);
            if (lv === targetEffort && !hitRow) hitRow = r;
          }
        }
        if (detected.length >= 2 && baseLower) {
          detected.sort((a, b) => EFFORT_ORDER.indexOf(a) - EFFORT_ORDER.indexOf(b));
          modelEffortCache.set(baseLower, detected);
        }

        if (isAborted()) return;
        if (hitRow) {
          await confirmEffortRowWithOptionalContextWindow(mainMenu, subMenu, hitRow, isAborted);
          clearNativeFallbackBypass();
        } else if (detected.length > 0) {
          const zh = isZhUi();
          if (typeof ctx.showSpeechBubble === 'function') {
            ctx.showSpeechBubble(\`该模型仅支持：\${detected.map((d) => formatEffortLabel(d, zh)).join(' / ')}\`, 2400);
          }
        } else {
          triggerNativeFallbackBypass();
        }
      } catch {} finally {
        if (isAborted()) return;
        await sleepMs(40);
        if (isAborted()) return;
        if (findOpenMenus().length > 0) {
          try { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true })); } catch {}
        }
        if (silentSwitchFuse) { clearTimeout(silentSwitchFuse); silentSwitchFuse = null; }
        if (root) root.removeAttribute('data-gk-mr-silent-switch');
        switchingEffort = false;
        previewEffort = '';
        pendingMenuScan = true;
        scheduleScan();
        setTimeout(() => {
          if (!stopped) {
            scanModelMenusAndThinking();
            if (sliderPopOpen) renderParadigmPopoverContent(false);
            if (modelPopOpen) renderModelSelectorContent();
          }
        }, 120);
      }
    }, 2400);
  }

  /* ==================== 独立单控件包：4 套高保真「模型选择器」引擎 × 北斗实时共鸣 ==================== */
  function resolveModelSelectorRenderer() {
    if (cfg && cfg.enabled === false) return 'native';
    const activePack = cfg?.activeWidgetPacks?.['model-selector'];
    if (activePack && typeof activePack.id === 'string') {
      if (activePack.id === 'native' || activePack.renderer === 'native') return 'native';
      if (typeof activePack.renderer === 'string' && activePack.renderer) {
        return normalizeModelSelectorRenderer(activePack.renderer);
      }
      return normalizeModelSelectorRenderer(activePack.id);
    }
    const slotId = cfg?.widgetSlots?.['model-selector'];
    if (typeof slotId === 'string' && slotId) {
      return normalizeModelSelectorRenderer(slotId);
    }
    try {
      const local = localStorage.getItem(LOCAL_MS_RENDERER_KEY);
      if (local) return normalizeModelSelectorRenderer(local);
    } catch {}
    return 'constellation-tree';
  }

  function persistModelSelectorRenderer(nextRenderer) {
    const clean = normalizeModelSelectorRenderer(nextRenderer);
    try { localStorage.setItem(LOCAL_MS_RENDERER_KEY, clean); } catch {}
    const meta = MS_RENDERER_META.find((m) => m.id === clean) || MS_RENDERER_META[0];
    const nextPackId = meta.packId || 'official-ms-constellation-tree';
    const curSlots = { ...(cfg.widgetSlots || {}), 'model-selector': nextPackId };
    const curPacks = { ...(cfg.activeWidgetPacks || {}) };
    curPacks['model-selector'] = { ...(curPacks['model-selector'] || {}), id: nextPackId, slot: 'model-selector', renderer: clean };
    cfg = { ...cfg, widgetSlots: curSlots, activeWidgetPacks: curPacks };
    const root = document.documentElement;
    if (root) {
      root.setAttribute('data-gk-model-selector', clean);
      root.setAttribute('data-gk-slot-model-selector', nextPackId);
    }
    if (clean === 'native') {
      closeModelSelectorPopover();
    } else if (modelPopOpen) {
      renderModelSelectorContent();
      positionModelSelectorPopover();
    }
    const serverOrigin = resolveLiveServerOrigin();
    if (serverOrigin) {
      const headers = { 'Content-Type': 'application/json' };
      if (ctx.token) headers['X-Sidecar-Token'] = ctx.token;
      fetch(\`\${serverOrigin}/api/widgets/activate\`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ slot: 'model-selector', packId: nextPackId }),
      }).catch(() => {});
    }
  }

  function escapeMsHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function getMsSpriteUrl(spriteFile, quality = '384') {
    return resolveModelSpriteUrl(resolveLiveServerOrigin(), spriteFile, quality);
  }

  const DEFAULT_MODEL_CATALOG = [
    { baseName: '总管编排喵 (Neon)', rawName: 'Orchestrator (Neon)', family: 'orchestrator', effort: 'high', tag: 'new', locked: true },
    { baseName: '总管编排喵 (Carbon)', rawName: 'Orchestrator (Carbon)', family: 'orchestrator', effort: 'medium', tag: 'new', locked: true },
    { baseName: 'Gemini Neon', rawName: 'Gemini Neon', family: 'neon', effort: 'high', tag: 'new', locked: false },
    { baseName: 'Gemini Helium', rawName: 'Gemini Helium', family: 'helium', effort: 'high', tag: 'new', locked: false },
    { baseName: 'Gemini Carbon', rawName: 'Gemini Carbon', family: 'carbon', effort: 'medium', tag: 'new', locked: false },
    { baseName: 'Gemini Hydrogen', rawName: 'Gemini Hydrogen', family: 'hydrogen', effort: 'medium', tag: 'new', locked: false },
    { baseName: 'Claude Opus 5.5', rawName: 'Claude Opus 5.5', family: 'claude', effort: 'medium', tag: 'new', locked: false },
    { baseName: 'Claude Sonnet 5.5', rawName: 'Claude Sonnet 5.5', family: 'claude', effort: 'medium', tag: 'new', locked: false },
    { baseName: 'GPT-OSS 120B (Medium)', rawName: 'GPT-OSS 120B (Medium)', family: 'gpt', effort: 'medium', tag: 'notice', locked: true },
    { baseName: 'Gemini 4 Argon', rawName: 'Gemini 4 Argon', family: 'argon', effort: 'medium', tag: 'leaving', locked: false },
    { baseName: 'Gemini 3.8 Flash', rawName: 'Gemini 3.8 Flash', family: 'flash', effort: 'medium', tag: 'leaving', locked: false },
  ];

  function enrichModelCatalogItem(raw, idx) {
    const baseName = String(raw?.baseName || raw?.rawName || 'Gemini 4 Neon').trim();
    const low = baseName.toLowerCase();
    const rawLow = String(raw?.rawName || baseName).toLowerCase();
    const family = raw?.family || classifyModelFamily(baseName) || 'neon';
    const isOrchestrator = family === 'orchestrator';
    const orchVariantMatch = (low + ' ' + rawLow).match(/\b(neon|carbon|helium|hydrogen)\b/i);
    const orchVariant = isOrchestrator && orchVariantMatch ? orchVariantMatch[1].toLowerCase() : '';
    const isOpus = /opus/i.test(low);
    const isSonnet = /sonnet/i.test(low);
    const isNeon = !isOrchestrator && /neon/i.test(low);
    const isCarbon = !isOrchestrator && /carbon/i.test(low);
    const isHelium = !isOrchestrator && /helium/i.test(low);
    const isHydrogen = !isOrchestrator && /hydrogen/i.test(low);
    const isArgon = /argon/i.test(low);
    const isFlash = /flash/i.test(low);
    const isGemini31Pro = /gemini\\s*3\\.1\\s*pro/i.test(low);
    const isGpt = family === 'gpt';
    const planLocked = Boolean(raw?.planLocked);
    const leaving = raw?.tag === 'leaving' || isArgon || isFlash || isGemini31Pro;
    const locked = Boolean(planLocked || raw?.locked || isOrchestrator || /\\((?:minimal|low|medium|high|xhigh|extra\\s*high|max)\\)/i.test(baseName) || /gpt-oss/i.test(low));
    const levels = locked
      ? [raw?.effort || (isOrchestrator ? 'high' : 'medium')]
      : getAvailableLevelsForModel({ modelBaseName: baseName, family, effort: raw?.effort || 'medium', isOrchestrator });

    let meta = {
      symbol: 'Ne', atomic: '10', short: baseName.replace(/^Gemini\\s*(?:4\\s*)?/i, ''),
      sub: '全能深度旗舰', group: 'Gemini 元素系',
      c1: '#8B5CF6', c2: '#38BDF8', c3: '#E879F9',
      tagline: '支持 4 档天枢升华 · 复杂工程主力',
      sprite: 'neon-idle.png', stats: { speed: 76, brain: 99, code: 98 },
      pos: { x: 78, y: 20, r: 14 },
    };
    if (isOrchestrator) {
      const isOrchCarbon = orchVariant === 'carbon';
      meta = {
        symbol: '👑',
        atomic: isOrchCarbon ? 'C·AUTO' : 'AUTO',
        short: orchVariant ? ('编排 ' + orchVariant.slice(0, 1).toUpperCase() + orchVariant.slice(1)) : '编排总管',
        sub: isOrchCarbon ? 'Carbon 沉稳编排' : 'Neon 旗舰编排',
        group: '编排总管',
        c1: isOrchCarbon ? '#3B82F6' : '#EC4899',
        c2: isOrchCarbon ? '#06B6D4' : '#8B5CF6',
        c3: isOrchCarbon ? '#818CF8' : '#38BDF8',
        tagline: raw?.orchPlannerText
          ? ('当前规划：' + String(raw.orchPlannerText))
          : (isOrchCarbon ? 'Carbon 规划内核 · 冷静严谨多步拆解' : '双子舰桥总控 · 自动拆解并分派最适模型'),
        sprite: isOrchCarbon ? 'carbon-idle.png' : 'neko-queen.png',
        stats: isOrchCarbon ? { speed: 76, brain: 94, code: 93 } : { speed: 78, brain: 96, code: 94 },
        pos: isOrchCarbon ? { x: 58, y: 50, r: 13.5 } : { x: 44, y: 42, r: 15.5 },
      };
    } else if (isHelium) {
      meta = {
        symbol: 'He', atomic: '02', short: 'Helium',
        sub: '轻盈极光推理', group: 'Gemini 元素系',
        c1: '#22D3EE', c2: '#A78BFA', c3: '#67E8F9',
        tagline: '支持 4 档极高推理 · 青紫双色轻盈主力',
        sprite: 'helium-idle.png', stats: { speed: 90, brain: 93, code: 93 },
        pos: { x: 42, y: 24, r: 12 },
      };
    } else if (isCarbon) {
      meta = {
        symbol: 'C', atomic: '06', short: 'Carbon',
        sub: '沉稳架构均衡', group: 'Gemini 元素系',
        c1: '#3B82F6', c2: '#06B6D4', c3: '#818CF8',
        tagline: '高稳定性结构化推理 · 冷静严谨少幻觉',
        sprite: 'carbon-idle.png', stats: { speed: 80, brain: 90, code: 91 },
        pos: { x: 64, y: 28, r: 11 },
      };
    } else if (isHydrogen) {
      meta = {
        symbol: 'H', atomic: '01', short: 'Hydrogen',
        sub: '疾风轻盈主力', group: 'Gemini 元素系',
        c1: '#0EA5E9', c2: '#38BDF8', c3: '#67E8F9',
        tagline: '低延迟高性价比 · 支持 4 档跟手编码',
        sprite: 'hydrogen-idle.png', stats: { speed: 95, brain: 84, code: 88 },
        pos: { x: 24, y: 36, r: 11 },
      };
    } else if (isArgon) {
      meta = {
        symbol: 'Ar', atomic: '18', short: 'Argon',
        sub: '即将退场模型', group: '即将退场',
        c1: '#14B8A6', c2: '#2DD4BF', c3: '#5EEAD4',
        tagline: '过渡版本 · 建议迁移至 Neon / Carbon',
        sprite: 'hydrogen-idle.png', stats: { speed: 79, brain: 80, code: 80 },
        pos: { x: 24, y: 70, r: 8.5 },
      };
    } else if (isFlash) {
      const flashVerMatch = baseName.match(/(\\d+(?:\\.\\d+)?)\\s*flash/i);
      const flashVer = flashVerMatch ? flashVerMatch[1] : '3.8';
      meta = {
        symbol: 'Fl', atomic: flashVer, short: flashVer + ' Flash',
        sub: '即将退场极速', group: '即将退场',
        c1: '#F59E0B', c2: '#FDE047', c3: '#FB923C',
        tagline: 'Gemini ' + flashVer + ' 极速轻量版本 · 低延迟快响应',
        sprite: 'neon-idle.png', stats: { speed: 97, brain: 74, code: 76 },
        pos: { x: 14, y: 54, r: 8.5 },
      };
    } else if (isGemini31Pro) {
      meta = {
        symbol: 'Pr', atomic: '3.1', short: '3.1 Pro',
        sub: '经典深度旗舰', group: leaving ? '即将退场' : 'Gemini 元素系',
        c1: '#6366F1', c2: '#38BDF8', c3: '#A855F7',
        tagline: 'Gemini 3.1 Pro · 稳健长程推理与编码',
        sprite: 'carbon-idle.png', stats: { speed: 72, brain: 91, code: 90 },
        pos: { x: 34, y: 56, r: 9.5 },
      };
    } else if (isOpus) {
      meta = {
        symbol: 'Op', atomic: '5.5', short: 'Opus 5.5',
        sub: '深度严审大师', group: '异构外援',
        c1: '#F97316', c2: '#FBBF24', c3: '#FB7185',
        tagline: '跨家族对抗审查与高危架构推演天花板',
        sprite: 'claude-idle.png', stats: { speed: 62, brain: 98, code: 96 },
        pos: { x: 84, y: 38, r: 13 },
      };
    } else if (isSonnet || family === 'claude') {
      meta = {
        symbol: 'Sn', atomic: '5.5', short: isSonnet ? 'Sonnet 5.5' : baseName,
        sub: '优雅审校快刃', group: '异构外援',
        c1: '#FB923C', c2: '#F59E0B', c3: '#FDE047',
        tagline: '代码品味与响应速度黄金平衡 · 严审常客',
        sprite: 'claude-idle.png', stats: { speed: 84, brain: 91, code: 94 },
        pos: { x: 66, y: 58, r: 10.5 },
      };
    } else if (isGpt) {
      meta = {
        symbol: 'G', atomic: '120B', short: 'GPT-OSS',
        sub: '固定中档开源', group: '异构外援',
        c1: '#10B981', c2: '#34D399', c3: '#6EE7B7',
        tagline: '清爽开源大参数基准 · 固定中档稳定输出',
        sprite: 'gpt-idle.png', stats: { speed: 76, brain: 84, code: 85 },
        pos: { x: 40, y: 74, r: 9.5 },
      };
    } else if (!isNeon) {
      meta = {
        symbol: baseName.slice(0, 2).toUpperCase(), atomic: String(idx + 1).padStart(2, '0'),
        short: baseName.slice(0, 14), sub: '智能推理模型', group: leaving ? '即将退场' : '其他模型',
        c1: '#8B5CF6', c2: '#38BDF8', c3: '#C084FC',
        tagline: '可选推理模型', sprite: 'neon-idle.png',
        stats: { speed: 80, brain: 86, code: 86 },
        pos: { x: 35 + (idx % 4) * 14, y: 30 + Math.floor(idx / 4) * 24, r: 10 },
      };
    }

    const activeBaseLower = String(lastTriggerInfo?.modelBaseName || '').toLowerCase();
    const orchSelected = isOrchestrator && lastTriggerInfo?.isOrchestrator && (
      !orchVariant ||
      activeBaseLower.includes(orchVariant) ||
      (!/(?:neon|carbon|helium|hydrogen)/i.test(activeBaseLower) && orchVariant === 'neon')
    );
    const isSelected = Boolean(
      raw?.selected ||
      orchSelected ||
      (!isOrchestrator && !lastTriggerInfo?.isOrchestrator && activeBaseLower && (low.includes(activeBaseLower) || activeBaseLower.includes(low)))
    );

    const rawItemKey = isOrchestrator
      ? (orchVariant ? ('orchestrator-' + orchVariant) : ('orchestrator-' + idx))
      : low;
    return {
      key: rawItemKey.replace(/[^a-z0-9\\u4e00-\\u9fff-]+/g, '-'),
      baseName,
      rawName: raw?.rawName || baseName,
      family,
      isOrchestrator,
      planLocked,
      orchPlannerText: String(raw?.orchPlannerText || ''),
      effort: isSelected ? (previewEffort || lastTriggerInfo?.effort || raw?.effort || 'medium') : (raw?.effort || (isNeon ? 'high' : 'medium')),
      tag: raw?.tag || '',
      leaving,
      locked,
      lockReason: planLocked
        ? '当前方案暂未解锁 · 需升级订阅'
        : (isOrchestrator ? '自动调度规划与执行' : (locked ? '固定推理档位' : '')),
      levels,
      selected: isSelected,
      ...meta,
    };
  }

  const DEFAULT_ORCHESTRATOR_PLANNERS = [
    { rawText: 'Gemini Neon High', selected: true },
    { rawText: 'Gemini Neon Extra High', selected: false },
    { rawText: 'Gemini Helium High', selected: false },
    { rawText: 'Gemini Carbon High', selected: false },
    { rawText: 'Claude Opus 5.5 High', selected: false },
  ];

  function formatPlannerChipLabel(rawText, zh = true) {
    const clean = String(rawText || '').replace(/\\s+/g, ' ').trim();
    if (!clean) return zh ? '默认规划' : 'Default';
    const parsed = parseModelTriggerInfo(clean);
    const shortModel = String(parsed.modelBaseName || clean)
      .replace(/^Gemini\\s*4\\s*/i, '')
      .replace(/^Gemini\\s*3\\.8\\s*/i, '3.8 ')
      .replace(/^Claude\\s*/i, '')
      .trim();
    const effTxt = parsed.effort ? formatEffortLabel(parsed.effort, zh) : '';
    return effTxt ? \`\${shortModel} \${effTxt}\` : shortModel;
  }

  function getOrchestratorPlanners() {
    const src = cachedOrchestratorOptions.length > 0 ? cachedOrchestratorOptions : DEFAULT_ORCHESTRATOR_PLANNERS;
    const activeSub = String(lastTriggerInfo?.rawText || lastTriggerInfo?.modelBaseName || '').toLowerCase();
    return src.map((opt) => {
      const rawText = String(opt?.rawText || '').trim();
      const parsed = parseModelTriggerInfo(rawText);
      const low = rawText.toLowerCase();
      const isSelected = Boolean(
        opt?.selected ||
        (lastTriggerInfo?.isOrchestrator && activeSub && parsed.modelBaseName && activeSub.includes(parsed.modelBaseName.toLowerCase()) && (!parsed.effort || activeSub.includes(parsed.effort)))
      );
      return {
        rawText,
        label: formatPlannerChipLabel(rawText, isZhUi()),
        family: parsed.family || 'neon',
        effort: parsed.effort || 'high',
        selected: isSelected,
      };
    });
  }

  function buildModelControlsHtml(item, zh, alignCenter = false) {
    const wrapStyle = alignCenter
      ? 'display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:4px;margin-top:7px;'
      : 'display:flex;flex-wrap:wrap;align-items:center;gap:4px;';
    if (item.isOrchestrator) {
      const planners = getOrchestratorPlanners();
      const chips = planners.map((pl) => \`
        <button type="button" class="gk-ms-eff-pill\${pl.selected ? ' is-on' : ''}" data-ms-pick-planner="\${escapeMsHtml(pl.rawText)}" title="切换编排规划模型：\${escapeMsHtml(pl.rawText)}" style="--c1:\${item.c1};--c2:\${item.c2};">\${escapeMsHtml(pl.label)}</button>
      \`).join('');
      const gearBtn = \`<button type="button" class="gk-ms-eff-pill" data-ms-open-usage="1" title="打开模型与编排设置（可同时配置代码执行模型）">⚙ \${zh ? '执行模型' : 'Exec'}</button>\`;
      return \`<div style="\${wrapStyle}">\${chips}\${gearBtn}</div>\`;
    }
    if (item.planLocked) {
      return \`<div style="font-size:10px;color:#F59E0B;font-weight:700;\${alignCenter ? 'text-align:center;margin-top:6px;' : ''}">🔒 \${escapeMsHtml(item.lockReason)}</div>\`;
    }
    if (item.locked) {
      return \`<div style="font-size:10px;opacity:0.72;\${alignCenter ? 'text-align:center;margin-top:6px;' : ''}">🔒 \${escapeMsHtml(item.lockReason)}</div>\`;
    }
    return \`<div style="\${wrapStyle}">\${item.levels.map((lv) => \`
      <button type="button" class="gk-ms-eff-pill\${item.selected && item.effort === lv ? ' is-on' : ''}" data-ms-pick-key="\${escapeMsHtml(item.key)}" data-ms-pick-eff="\${lv}" style="--c1:\${item.c1};--c2:\${item.c2};">\${formatEffortLabel(lv, zh)}</button>
    \`).join('')}</div>\`;
  }

  function getModelCatalog() {
    const source = cachedNativeModels.length >= 1 ? cachedNativeModels : DEFAULT_MODEL_CATALOG;
    return source.map((item, idx) => enrichModelCatalogItem(item, idx));
  }

  function resolveLiveQuotaAndContext() {
    const act = typeof ctx.getActivity === 'function' ? (ctx.getActivity() || {}) : {};
    const qc = window.__geminekoVoice?.getQuotaContextState?.() || null;
    const quotaState = String(qc?.quotaState || act.quotaState || 'ok');
    const rawPct = qc?.quotaRemainingPct;
    const hasFinitePct = rawPct !== null && rawPct !== undefined && rawPct !== '' && Number.isFinite(Number(rawPct));
    const quotaRemainingPct = hasFinitePct ? Math.max(0, Math.min(100, Math.round(Number(rawPct)))) : null;
    const rawCtxRatio = Number.isFinite(Number(qc?.contextRatio)) && Number(qc.contextRatio) > 0
      ? Number(qc.contextRatio)
      : (Number.isFinite(Number(act.tokenRatio)) && Number(act.tokenRatio) > 0
          ? Number(act.tokenRatio)
          : (Number.isFinite(Number(act.contextRatio)) ? Number(act.contextRatio) : 0));
    const ctxPct = Math.max(0, Math.min(100, Math.round(rawCtxRatio * 100)));
    const planTier = String(qc?.planTier || 'unknown');
    const planLabelMap = {
      free: 'Free',
      plus: 'Plus',
      pro: 'Pro',
      'ultra-5x': 'Ultra 5x',
      'ultra-20x': 'Ultra 20x',
      ultra: 'Ultra',
      business: 'Business',
    };
    return {
      quotaState,
      quotaRemainingPct,
      ctxPct,
      planLabel: planLabelMap[planTier] || '',
    };
  }

  function buildApiKeyNoticeBanner(catalog, zh, isDark) {
    if (!cachedApiKeyMode) return '';
    const hasOrch = Array.isArray(catalog) && catalog.some((m) => m.isOrchestrator);
    if (hasOrch) return '';
    return \`
      <div style="margin-top:6px;padding:6px 9px;border-radius:10px;display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:10.5px;background:\${isDark ? 'rgba(245,158,11,0.12)' : 'rgba(245,158,11,0.10)'};border:1px solid \${isDark ? 'rgba(251,191,36,0.34)' : 'rgba(217,119,6,0.34)'};color:\${isDark ? '#FDE68A' : '#92400E'};">
        <span style="min-width:0;line-height:1.35;">🔑 \${zh ? '当前为 Gemini API Key 直连模式：官方已自动隐藏编排模式、Claude/GPT 与配额' : 'Using Gemini API key: Orchestrator, Claude/GPT & Usage are hidden by Antigravity'}</span>
        <button type="button" class="gk-ms-mini-btn" data-ms-manage-api-key="1" style="flex-shrink:0;white-space:nowrap;">\${zh ? '管理 Key ›' : 'API Key ›'}</button>
      </div>
    \`;
  }

  function buildQuotaSummary() {
    const info = resolveLiveQuotaAndContext();
    const zh = isZhUi();
    const neko = isNekoZh();
    const hasQuotaPct = info.quotaRemainingPct !== null;
    if (cachedApiKeyMode && !hasQuotaPct) {
      return \`
        <div class="gk-ms-quota" data-ms-manage-api-key="1" title="\${zh ? '点击管理 Gemini API Key（切回官方账号配额可恢复编排模式）' : 'Manage Gemini API Key'}">
          <span style="display:inline-flex;align-items:center;gap:6px;font-weight:700;white-space:nowrap;">
            <span style="width:7px;height:7px;border-radius:999px;background:#F59E0B;box-shadow:0 0 8px #F59E0B;"></span>
            <span>🔑 \${zh ? 'Gemini API Key 模式' : 'Gemini API Key Mode'}</span>
          </span>
          <div class="gk-ms-quota-bar"><div class="gk-ms-quota-fill" style="width:\${info.ctxPct}%;"></div></div>
          <span style="opacity:0.78;font-weight:700;white-space:nowrap;">\${info.ctxPct > 0 ? \`上下文 \${info.ctxPct}% · \` : ''}\${zh ? '管理 Key ›' : 'Manage ›'}</span>
        </div>
      \`;
    }
    const dotCol = info.quotaState === 'low' ? '#F59E0B' : '#10B981';
    const baseText = info.quotaState === 'low'
      ? (neko ? '猫粮告急' : '配额偏紧')
      : (info.quotaState === 'reset' ? (neko ? '猫粮满血 ✨' : '配额已重置') : (neko ? '猫粮充足' : '配额良好'));
    const text = info.planLabel ? \`\${baseText} · \${info.planLabel}\` : baseText;
    const barPct = hasQuotaPct
      ? (info.quotaRemainingPct <= 0 ? 0 : Math.max(4, Math.min(100, info.quotaRemainingPct)))
      : (info.quotaState === 'low' ? 12 : info.ctxPct);
    const rightText = hasQuotaPct
      ? \`余 \${info.quotaRemainingPct}% · 详情 ›\`
      : \`上下文 \${info.ctxPct}% · 详情 ›\`;
    return \`
      <div class="gk-ms-quota" data-ms-open-usage="1" title="点击打开模型配额与用量详情">
        <span style="display:inline-flex;align-items:center;gap:6px;font-weight:700;white-space:nowrap;">
          <span style="width:7px;height:7px;border-radius:999px;background:\${dotCol};box-shadow:0 0 8px \${dotCol};"></span>
          <span>\${text}</span>
        </span>
        <div class="gk-ms-quota-bar"><div class="gk-ms-quota-fill" style="width:\${barPct}%;"></div></div>
        <span style="opacity:0.72;font-weight:700;white-space:nowrap;">\${rightText}</span>
      </div>
    \`;
  }

  function buildMsTopBar(rendererId, zh) {
    const curMeta = MS_RENDERER_META.find((m) => m.id === rendererId) || MS_RENDERER_META[0];
    const modeBtns = MS_RENDERER_META.filter((m) => m.id !== 'native').map((m) => (
      \`<button type="button" class="gk-ms-mini-btn\${m.id === rendererId ? ' is-active' : ''}" data-ms-switch-renderer="\${m.id}" title="切换模型选择器控件包：\${m.label}">\${m.icon}</button>\`
    )).join('');
    return \`
      <div class="gk-ms-topbar">
        <div class="gk-ms-title">
          <span>\${curMeta.icon}</span>
          <span>\${curMeta.label}</span>
        </div>
        <div class="gk-ms-tools">
          \${modeBtns}
          <button type="button" class="gk-ms-mini-btn" data-ms-open-native="1" title="临时呼出 Antigravity 原生模型列表">↺ \${zh ? '原生' : 'Native'}</button>
        </div>
      </div>
    \`;
  }

  function buildMsCharacterStageInnerHtml(activeItem, zh, isDark) {
    const spriteUrl = getMsSpriteUrl(activeItem.sprite, '384');
    const statBar = (lbl, val, col) => \`
      <div class="gk-ms-stat-row">
        <span style="width:26px;opacity:0.65;">\${lbl}</span>
        <div class="gk-ms-stat-track"><div style="width:\${val}%;height:100%;border-radius:999px;background:linear-gradient(90deg,\${col},\${activeItem.c2});"></div></div>
        <span style="width:22px;text-align:right;font-family:monospace;opacity:0.78;">\${val}</span>
      </div>
    \`;
    const effBtns = buildModelControlsHtml(activeItem, zh, true);
    const fallbackBadge = \`<div class="gk-ms-sprite-fallback\${spriteUrl ? '' : ' is-visible'}" style="width:76px;height:76px;border-radius:999px;font-size:28px;font-weight:900;color:\${activeItem.c1};background:\${activeItem.c1}22;border:1.5px solid \${activeItem.c1}66;">\${activeItem.symbol}</div>\`;

    return \`
      <div class="gk-ms-stage-header">
        <span style="font-weight:900;padding:1px 6px;border-radius:999px;background:\${activeItem.c1}28;color:\${isDark ? '#F8FAFC' : activeItem.c1};">\${activeItem.atomic} \${activeItem.symbol}</span>
        <span style="opacity:0.65;font-weight:700;">\${activeItem.group}</span>
      </div>
      <div class="gk-ms-sprite-wrap">
        <div class="gk-ms-sprite-halo"></div>
        \${spriteUrl
          ? \`<img class="gk-ms-sprite-img" src="\${spriteUrl}" data-ms-sprite="\${escapeMsHtml(activeItem.sprite)}" data-ms-retry="0" alt="" draggable="false" />\`
          : ''}
        \${fallbackBadge}
      </div>
      <div class="gk-ms-stage-body">
        <div class="gk-ms-stage-info">
          <div style="text-align:center;">
            <div class="gk-ms-stage-name" title="\${escapeMsHtml(activeItem.baseName)}">\${escapeMsHtml(activeItem.baseName)}</div>
            <div class="gk-ms-stage-tagline">\${escapeMsHtml(activeItem.tagline)}</div>
          </div>
          <div style="margin-top:6px;">
            \${statBar('速度', activeItem.stats.speed, activeItem.c2)}
            \${statBar('推理', activeItem.stats.brain, activeItem.c1)}
            \${statBar('代码', activeItem.stats.code, activeItem.c3)}
          </div>
        </div>
        <div class="gk-ms-stage-controls">\${effBtns}</div>
      </div>
    \`;
  }

  function bindMsSpriteErrorHandlers(container) {
    if (!container || typeof container.querySelectorAll !== 'function') return;
    container.querySelectorAll('img.gk-ms-sprite-img, .gk-ms-fan-card img').forEach((img) => {
      if (!img || img.getAttribute?.('data-ms-err-bound') === '1') return;
      try { img.setAttribute?.('data-ms-err-bound', '1'); } catch {}
      const handleImgFailure = () => {
        const retry = Number(img.getAttribute?.('data-ms-retry') || 0);
        const sp = String(img.getAttribute?.('data-ms-sprite') || 'neon-idle.png');
        if (retry === 0) {
          img.setAttribute?.('data-ms-retry', '1');
          const nextUrl = getMsSpriteUrl(sp, '512');
          if (nextUrl && nextUrl !== img.getAttribute?.('src')) {
            img.src = nextUrl;
            return;
          }
        }
        if (retry <= 1 && sp !== 'neon-idle.png') {
          img.setAttribute?.('data-ms-retry', '2');
          const fbUrl = getMsSpriteUrl('neon-idle.png', '384');
          if (fbUrl && fbUrl !== img.getAttribute?.('src')) {
            img.src = fbUrl;
            return;
          }
        }
        img.setAttribute?.('data-ms-retry', '3');
        img.setAttribute?.('data-ms-broken', '1');
        if (img.style) img.style.display = 'none';
        const fb = img.parentElement?.querySelector?.('.gk-ms-sprite-fallback');
        if (fb && fb.classList) fb.classList.add('is-visible');
      };
      img.addEventListener?.('error', handleImgFailure);
      // 防止命中浏览器已缓存失败资源导致 error 事件在绑定前即触发
      if (img.complete && img.naturalWidth === 0 && img.getAttribute?.('src')) {
        handleImgFailure();
      }
    });
  }

  function patchMsCharacterRosterPreview(pop, activeItem) {
    if (!pop || !activeItem) return false;
    const stage = pop.querySelector?.('.gk-ms-stage-card');
    if (!stage) return false;
    const scheme = resolveColorScheme();
    const isDark = scheme !== 'light';
    const zh = isZhUi();
    stage.style.setProperty('--c1', activeItem.c1);
    stage.innerHTML = buildMsCharacterStageInnerHtml(activeItem, zh, isDark);
    const glass = pop.querySelector?.('.gk-ms-glass');
    if (glass) glass.style.setProperty('--ms-glow', activeItem.c1 + '66');
    bindMsSpriteErrorHandlers(stage);
    return true;
  }

  function buildMsCharacterRosterHtml(catalog, activeItem, zh, isDark) {
    const groups = ['编排总管', 'Gemini 元素系', '异构外援', '即将退场', '其他模型'];
    const rowsHtml = groups.map((g) => {
      const items = catalog.filter((m) => m.group === g);
      if (items.length === 0) return '';
      return \`
        <div class="gk-ms-group-lbl">\${g}</div>
        \${items.map((m) => \`
          <div class="gk-ms-roster-row\${m.selected ? ' is-selected' : ''}" data-ms-key="\${escapeMsHtml(m.key)}" style="--c1:\${m.c1};opacity:\${m.leaving && !m.selected ? '0.68' : '1'};">
            <span class="gk-ms-sym">\${m.symbol}</span>
            <span style="flex:1;min-width:0;font-size:12px;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">\${escapeMsHtml(m.baseName)}</span>
            <span style="font-size:10px;font-weight:700;padding:1px 6px;border-radius:999px;background:\${m.c1}22;color:\${isDark ? '#E2E8F0' : m.c1};">\${m.planLocked ? '需升级' : (m.locked ? (m.isOrchestrator ? '自动' : '固定') : formatEffortLabel(m.effort, zh))}</span>
            \${m.selected ? \`<span style="font-size:11px;font-weight:900;color:\${m.c1};">✓</span>\` : ''}
          </div>
        \`).join('')}
      \`;
    }).join('');

    return \`
      <div class="gk-ms-glass" style="--ms-glow:\${activeItem.c1}66;">
        \${buildMsTopBar('character-roster', zh)}
        <div class="gk-ms-roster-grid">
          <div class="gk-ms-stage-card" style="--c1:\${activeItem.c1};">
            \${buildMsCharacterStageInnerHtml(activeItem, zh, isDark)}
          </div>
          <div style="display:flex;flex-direction:column;justify-content:space-between;min-width:0;">
            <div class="gk-ms-roster-list">\${rowsHtml}</div>
            \${buildApiKeyNoticeBanner(catalog, zh, isDark)}
            \${buildQuotaSummary()}
          </div>
        </div>
      </div>
    \`;
  }

  function buildMsElementMatrixHtml(catalog, activeItem, zh, isDark) {
    const orchs = catalog.filter((m) => m.isOrchestrator);
    const core = catalog.filter((m) => !m.isOrchestrator && !m.leaving);
    const leaving = catalog.filter((m) => m.leaving);

    const orchHtml = orchs.map((orch) => \`
      <div class="gk-ms-elem-tile\${orch.selected ? ' is-selected' : ''}" data-ms-key="\${escapeMsHtml(orch.key)}" style="--c1:\${orch.c1};margin-bottom:8px;">
        <span class="gk-ms-elem-wm" style="font-size:22px;top:7px;">AUTO</span>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;position:relative;z-index:2;margin-bottom:6px;">
          <div style="display:flex;align-items:center;gap:9px;min-width:0;">
            <span class="gk-ms-sym" style="width:28px;height:28px;font-size:13px;">👑</span>
            <div style="min-width:0;">
              <div style="font-size:12.5px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">\${escapeMsHtml(orch.baseName)}</div>
              <div style="font-size:10px;opacity:0.65;">\${escapeMsHtml(orch.tagline)}</div>
            </div>
          </div>
          <span style="font-size:11px;font-weight:800;color:\${orch.c1};flex-shrink:0;">\${orch.selected ? '✓ 出战' : '切换 ›'}</span>
        </div>
        <div style="position:relative;z-index:2;padding-top:5px;border-top:1px solid \${isDark ? 'rgba(148,163,184,0.12)' : 'rgba(148,163,184,0.20)'};">
          \${buildModelControlsHtml(orch, zh, false)}
        </div>
      </div>
    \`).join('');

    const tilesHtml = core.map((m) => \`
      <div class="gk-ms-elem-tile\${m.selected ? ' is-selected' : ''}" data-ms-key="\${escapeMsHtml(m.key)}" style="--c1:\${m.c1};">
        <span class="gk-ms-elem-wm">\${m.symbol}</span>
        <div style="position:relative;z-index:2;display:flex;align-items:flex-start;justify-content:space-between;gap:6px;margin-bottom:6px;">
          <div style="display:flex;align-items:center;gap:7px;min-width:0;">
            <span class="gk-ms-sym" style="width:26px;height:26px;flex-direction:column;line-height:1;">
              <span style="font-size:7.5px;opacity:0.75;">\${m.atomic}</span>
              <span style="font-size:10.5px;">\${m.symbol}</span>
            </span>
            <div style="min-width:0;">
              <div style="font-size:12px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">\${escapeMsHtml(m.baseName)}</div>
              <div style="font-size:10px;opacity:0.62;">\${escapeMsHtml(m.sub)}</div>
            </div>
          </div>
          \${m.selected ? \`<span style="font-size:11px;font-weight:900;color:\${m.c1};">✓</span>\` : ''}
        </div>
        <div style="position:relative;z-index:2;display:flex;align-items:center;gap:4px;padding-top:5px;border-top:1px solid \${isDark ? 'rgba(148,163,184,0.12)' : 'rgba(148,163,184,0.20)'};">
          \${m.locked
            ? \`<span style="font-size:10px;opacity:0.62;">🔒 \${escapeMsHtml(m.lockReason)}</span>\`
            : m.levels.map((lv) => \`<button type="button" class="gk-ms-eff-pill\${m.selected && m.effort === lv ? ' is-on' : ''}" data-ms-pick-key="\${escapeMsHtml(m.key)}" data-ms-pick-eff="\${lv}" style="--c1:\${m.c1};--c2:\${m.c2};">\${formatEffortLabel(lv, zh)}</button>\`).join('')}
        </div>
      </div>
    \`).join('');

    const leavingHtml = leaving.length > 0 ? \`
      <div style="margin-top:8px;padding:6px 9px;border-radius:10px;font-size:10.5px;background:\${isDark ? 'rgba(15,23,42,0.44)' : 'rgba(241,245,249,0.78)'};border:1px dashed \${isDark ? 'rgba(251,191,36,0.26)' : 'rgba(217,119,6,0.30)'};">
        <div data-ms-toggle-leaving="1" style="display:flex;align-items:center;justify-content:space-between;cursor:pointer;opacity:0.82;">
          <span>⌛ 即将退场 (\${leaving.length})：\${leaving.map((x) => x.short).join(' · ')}</span>
          <strong>\${msShowLeaving ? '收起 ▴' : '展开 ▾'}</strong>
        </div>
        \${msShowLeaving ? \`<div class="gk-ms-elem-grid" style="margin-top:6px;">\${leaving.map((m) => \`
          <div class="gk-ms-elem-tile\${m.selected ? ' is-selected' : ''}" data-ms-key="\${escapeMsHtml(m.key)}" style="--c1:\${m.c1};padding:6px 8px;opacity:0.82;">
            <div style="font-size:11px;font-weight:700;">\${m.atomic} \${m.symbol} · \${escapeMsHtml(m.baseName)}</div>
          </div>
        \`).join('')}</div>\` : ''}
      </div>
    \` : '';

    return \`
      <div class="gk-ms-glass gk-ms-elem-wrap" style="--ms-glow:\${activeItem.c1}66;">
        \${buildMsTopBar('element-matrix', zh)}
        \${orchHtml}
        <div class="gk-ms-elem-grid">\${tilesHtml}</div>
        \${leavingHtml}
        \${buildApiKeyNoticeBanner(catalog, zh, isDark)}
        \${buildQuotaSummary()}
      </div>
    \`;
  }

  function buildMsGalaxyMapHtml(catalog, activeItem, zh, isDark) {
    const byKey = new Map(catalog.map((m) => [m.short.toLowerCase(), m]));
    const pairs = [
      ['neon', 'helium'], ['helium', 'carbon'], ['carbon', 'hydrogen'], ['hydrogen', 'argon'],
      ['argon', '3.8 flash'], ['opus 5.5', 'sonnet 5.5'],
      ['编排 neon', 'neon'], ['编排 neon', 'opus 5.5'], ['编排 carbon', 'carbon'], ['编排总管', 'neon'],
    ];
    const linksSvg = pairs.map(([a, b]) => {
      const m1 = byKey.get(a);
      const m2 = byKey.get(b);
      if (!m1 || !m2) return '';
      const hi = activeItem.key === m1.key || activeItem.key === m2.key;
      return \`<line x1="\${m1.pos.x}%" y1="\${m1.pos.y}%" x2="\${m2.pos.x}%" y2="\${m2.pos.y}%" stroke="\${hi ? activeItem.c1 : (isDark ? 'rgba(148,163,184,0.22)' : 'rgba(100,116,139,0.22)')}" stroke-width="\${hi ? 1.5 : 1}" stroke-dasharray="\${hi ? '' : '3 4'}" opacity="\${hi ? 0.8 : 0.6}" />\`;
    }).join('');

    const nodesHtml = catalog.map((m) => {
      const focus = activeItem.key === m.key;
      const sz = Math.round((m.pos?.r || 11) * 2);
      return \`
        <button type="button" class="gk-ms-star-node\${m.selected ? ' is-selected' : ''}" data-ms-key="\${escapeMsHtml(m.key)}" style="left:\${m.pos.x}%;top:\${m.pos.y}%;--c1:\${m.c1};opacity:\${m.leaving && !focus ? '0.52' : '1'};">
          <span style="position:relative;display:inline-flex;align-items:center;justify-content:center;width:\${sz}px;height:\${sz}px;">
            \${(m.isOrchestrator || m.selected) ? \`<span class="gk-ms-pulsar" style="--c1:\${m.c1};"></span>\` : ''}
            <span style="width:\${sz}px;height:\${sz}px;border-radius:999px;display:inline-flex;align-items:center;justify-content:center;font-size:8.5px;font-weight:900;color:#fff;background:radial-gradient(circle at 35% 35%, #FFFFFF 0%, \${m.c1} 54%, \${m.c2} 100%);box-shadow:0 0 \${focus ? 20 : 10}px \${m.c1}\${isDark ? 'cc' : '88'};border:\${m.selected ? '2px solid #FFFFFF' : '1px solid rgba(255,255,255,0.55)'};">\${m.isOrchestrator ? '✦' : m.symbol}</span>
          </span>
          <span style="margin-top:3px;padding:1px 6px;border-radius:999px;font-size:10px;font-weight:800;white-space:nowrap;color:\${focus ? (isDark ? '#FFFFFF' : '#312E81') : (isDark ? 'rgba(226,232,240,0.84)' : '#334155')};background:\${focus ? (isDark ? 'rgba(15,23,42,0.82)' : 'rgba(255,255,255,0.92)') : 'transparent'};border:\${focus ? \`1px solid \${m.c1}66\` : '1px solid transparent'};">\${escapeMsHtml(m.short)}\${m.selected ? ' ✓' : ''}</span>
        </button>
      \`;
    }).join('');

    const effBtns = buildModelControlsHtml(activeItem, zh, false);

    return \`
      <div class="gk-ms-galaxy-wrap">
        <div class="gk-ms-glass" style="padding:10px 12px;--ms-glow:\${activeItem.c1}66;">
          \${buildMsTopBar('galaxy-map', zh)}
          <div class="gk-ms-galaxy-stage">
            <svg viewBox="0 0 580 248" preserveAspectRatio="none" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none;">
              <ellipse cx="290" cy="124" rx="254" ry="102" fill="none" stroke="\${isDark ? 'rgba(148,163,184,0.14)' : 'rgba(124,58,237,0.14)'}" stroke-dasharray="3 6" />
              <ellipse cx="290" cy="124" rx="152" ry="62" fill="none" stroke="\${isDark ? 'rgba(148,163,184,0.12)' : 'rgba(124,58,237,0.12)'}" stroke-dasharray="2 5" />
              \${linksSvg}
            </svg>
            <span style="position:absolute;left:8px;top:50%;transform:translateY(-50%);font-size:9.5px;font-weight:700;opacity:0.46;pointer-events:none;">⚡ 极速</span>
            <span style="position:absolute;right:8px;top:50%;transform:translateY(-50%);font-size:9.5px;font-weight:700;opacity:0.46;pointer-events:none;">🧠 深度</span>
            \${nodesHtml}
          </div>
          <div style="margin-top:8px;display:flex;align-items:center;justify-content:space-between;gap:10px;padding:6px 10px;border-radius:999px;background:\${isDark ? 'rgba(15,23,42,0.58)' : 'rgba(241,245,249,0.86)'};border:1px solid \${activeItem.c1}44;">
            <div style="display:flex;align-items:center;gap:8px;min-width:0;">
              <span class="gk-ms-sym" style="border-radius:999px;--c1:\${activeItem.c1};">\${activeItem.symbol}</span>
              <div style="min-width:0;">
                <div style="font-size:11.5px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">\${escapeMsHtml(activeItem.baseName)}</div>
                <div style="font-size:9.5px;opacity:0.66;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">\${escapeMsHtml(activeItem.tagline)}</div>
              </div>
            </div>
            <div style="display:flex;align-items:center;gap:4px;flex-shrink:0;">\${effBtns}</div>
          </div>
          \${buildApiKeyNoticeBanner(catalog, zh, isDark)}
          \${buildQuotaSummary()}
        </div>
      </div>
    \`;
  }

  function buildMsPrismFanHtml(catalog, activeItem, zh) {
    const fanList = catalog.filter((m) => !m.leaving);
    const list = fanList.length >= 3 ? fanList : catalog;
    const clampedIdx = Math.max(0, Math.min(list.length - 1, msFanIndex));
    const focusM = list[clampedIdx] || activeItem;

    const cardsHtml = list.map((m, idx) => {
      const diff = idx - clampedIdx;
      const absD = Math.abs(diff);
      const angle = diff * 10.5;
      const tx = diff * 66;
      const ty = absD * absD * 5 - (diff === 0 ? 14 : 0);
      const scale = diff === 0 ? 1.10 : Math.max(0.84, 1 - absD * 0.06);
      const op = Math.max(0.42, 1 - absD * 0.18);
      const z = 20 - absD;
      const spUrl = getMsSpriteUrl(m.sprite);
      return \`
        <div class="gk-ms-fan-card\${diff === 0 ? ' is-focus' : ''}" data-ms-key="\${escapeMsHtml(m.key)}" data-ms-fan-idx="\${idx}"
          style="--c1:\${m.c1};z-index:\${z};opacity:\${op};transform:translateX(calc(-50% + \${tx}px)) translateY(\${ty}px) rotate(\${angle}deg) scale(\${scale});">
          <div style="display:flex;align-items:center;justify-content:space-between;font-size:9.5px;font-weight:900;">
            <span style="padding:1px 5px;border-radius:6px;background:\${m.c1}26;color:\${m.c1};">\${m.atomic} \${m.symbol}</span>
            \${m.selected ? \`<span style="padding:1px 5px;border-radius:999px;color:#fff;background:\${m.c1};">出战</span>\` : \`<span style="opacity:0.55;">\${m.locked ? '锁定' : formatEffortLabel(m.effort, zh)}</span>\`}
          </div>
          <div style="position:relative;display:flex;align-items:center;justify-content:center;height:84px;">
            <div style="position:absolute;width:112px;height:112px;border-radius:999px;pointer-events:none;background:radial-gradient(circle, \${m.c1}66 0%, \${m.c1}2e 42%, transparent 72%);"></div>
            \${spUrl ? \`<img src="\${spUrl}" data-ms-sprite="\${escapeMsHtml(m.sprite)}" data-ms-retry="0" alt="" draggable="false" style="position:relative;z-index:2;width:76px;height:76px;object-fit:contain;" />\` : ''}
            <span class="gk-ms-sprite-fallback\${spUrl ? '' : ' is-visible'}" style="font-size:26px;font-weight:900;color:\${m.c1};">\${m.symbol}</span>
          </div>
          <div style="text-align:center;">
            <div style="font-size:11.5px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">\${escapeMsHtml(m.short)}</div>
            <div style="font-size:9.5px;opacity:0.62;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">\${escapeMsHtml(m.sub)}</div>
          </div>
        </div>
      \`;
    }).join('');

    const effBtns = buildModelControlsHtml(focusM, zh, false);

    return \`
      <div class="gk-ms-glass gk-ms-fan-wrap" style="--ms-glow:\${focusM.c1}66;">
        \${buildMsTopBar('prism-fan', zh)}
        <div class="gk-ms-fan-stage" data-ms-fan-wheel="1">\${cardsHtml}</div>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:4px;padding:6px 10px;border-radius:12px;border:1px solid \${focusM.c1}44;">
          <div style="display:flex;align-items:center;gap:6px;font-size:11.5px;font-weight:800;">
            <button type="button" class="gk-ms-mini-btn" data-ms-fan-step="-1">‹</button>
            <span style="color:\${focusM.c1};">\${escapeMsHtml(focusM.baseName)}</span>
            <button type="button" class="gk-ms-mini-btn" data-ms-fan-step="1">›</button>
          </div>
          <div style="display:flex;align-items:center;gap:4px;">\${effBtns}</div>
        </div>
        \${buildApiKeyNoticeBanner(catalog, zh, resolveColorScheme() !== 'light')}
        \${buildQuotaSummary()}
      </div>
    \`;
  }

  function getFramelessCatalogModels(catalog) {
    const primary = catalog.filter((m) => !m.leaving);
    const raw = (msShowLeaving || primary.length < 3) ? [...catalog] : [...primary];
    return raw.sort((a, b) => Number(Boolean(b.isOrchestrator)) - Number(Boolean(a.isOrchestrator)));
  }

  function buildBrandLogoHtml(activeItem, sizePx = 76) {
    const logoSrc = getBrandLogoSrc();
    return \`
      <div class="gk-ms-brand-logo-wrap" style="width:\${sizePx}px;height:\${sizePx}px;--c1:\${activeItem.c1};--c2:\${activeItem.c2};">
        <div class="gk-ms-brand-logo-halo"></div>
        \${logoSrc
          ? \`<img class="gk-ms-brand-logo" src="\${escapeMsHtml(logoSrc)}" alt="Gemineko" draggable="false" style="width:\${sizePx}px;height:\${sizePx}px;" />\`
          : \`<span style="position:relative;z-index:2;font-size:\${Math.round(sizePx * 0.42)}px;font-weight:900;color:\${activeItem.c1};text-shadow:0 0 18px \${activeItem.c1};">✦</span>\`}
      </div>
    \`;
  }

  function buildFramelessCornerLinksHtml(zh, hasLeaving = false) {
    const leaveBtn = hasLeaving
      ? \`<button type="button" class="gk-ms-fl-native-link" data-ms-toggle-leaving="1" title="\${zh ? '展开/折叠即将退场模型' : 'Toggle legacy models'}">\${msShowLeaving ? (zh ? '收起旧版' : 'Hide') : (zh ? '+旧版' : '+Legacy')}</button>\`
      : '';
    return \`
      <div class="gk-ms-fl-corner-actions">
        \${leaveBtn}
        <button type="button" class="gk-ms-fl-native-link" data-ms-open-native="1" title="临时呼出原生模型列表">↺ \${zh ? '原生' : 'Native'}</button>
      </div>
    \`;
  }

  function buildFramelessEffortDotsHtml(item, zh, compact = false) {
    if (item.isOrchestrator) {
      const planners = getOrchestratorPlanners().slice(0, compact ? 2 : 3);
      return \`
        <div class="gk-ms-fl-eff-row" style="--c1:\${item.c1};--c2:\${item.c2};justify-content:center;">
          \${planners.map((pl) => \`
            <button type="button" class="gk-ms-fl-eff-dot\${pl.selected ? ' is-on' : ''}" data-ms-pick-planner="\${escapeMsHtml(pl.rawText)}" title="切换编排规划模型：\${escapeMsHtml(pl.rawText)}">
              <span class="gk-ms-fl-pip"></span>
              <span>\${escapeMsHtml(pl.label)}</span>
            </button>
          \`).join('')}
          <button type="button" class="gk-ms-fl-eff-dot" data-ms-open-usage="1" title="执行模型与编排设置">⚙</button>
        </div>
      \`;
    }
    if (item.planLocked || item.locked) {
      return \`<span style="font-size:10px;font-weight:700;opacity:0.74;white-space:nowrap;">🔒 \${escapeMsHtml(item.lockReason)}</span>\`;
    }
    return \`
      <div class="gk-ms-fl-eff-row" style="--c1:\${item.c1};--c2:\${item.c2};">
        \${item.levels.map((lv) => \`
          <button type="button" class="gk-ms-fl-eff-dot\${item.selected && item.effort === lv ? ' is-on' : ''}" data-ms-pick-key="\${escapeMsHtml(item.key)}" data-ms-pick-eff="\${lv}">
            <span class="gk-ms-fl-pip"></span>
            <span>\${formatEffortLabel(lv, zh)}</span>
          </button>
        \`).join('')}
      </div>
    \`;
  }

  function buildFramelessQuotaFilamentHtml(zh) {
    const info = resolveLiveQuotaAndContext();
    const hasQuotaPct = info.quotaRemainingPct !== null;
    if (cachedApiKeyMode && !hasQuotaPct) {
      return \`
        <button type="button" class="gk-ms-fl-quota-pill" data-ms-manage-api-key="1" title="\${zh ? '管理 Gemini API Key' : 'Manage Gemini API Key'}">
          <span style="width:5px;height:5px;border-radius:999px;background:#F59E0B;box-shadow:0 0 6px #F59E0B;flex-shrink:0;"></span>
          <span>🔑 API Key ›</span>
        </button>
      \`;
    }
    const dotCol = info.quotaState === 'low' ? '#F59E0B' : '#10B981';
    const plan = info.planLabel || (isNekoZh() ? '猫粮' : '配额');
    const tail = hasQuotaPct ? \`\${info.quotaRemainingPct}%\` : \`\${info.ctxPct}%\`;
    return \`
      <button type="button" class="gk-ms-fl-quota-pill" data-ms-open-usage="1" title="查看模型配额与用量详情">
        <span style="width:5px;height:5px;border-radius:999px;background:\${dotCol};box-shadow:0 0 6px \${dotCol};flex-shrink:0;"></span>
        <span>\${escapeMsHtml(plan)} · \${tail} ›</span>
      </button>
    \`;
  }

  /* 无容器方案 1：⌒ 星穹光弧扇（celestial-arc · 开放式 160° 上半圆日晷折扇 + 放射扇骨光束） */
  function buildMsCelestialArcHtml(catalog, activeItem, zh, isDark) {
    const list = getFramelessCatalogModels(catalog);
    const hasLeaving = catalog.some((m) => m.leaving);
    const count = Math.max(1, list.length);
    const cx = 280;
    const cy = 226;
    const radius = 186;

    const rays = [];
    const nodesHtml = list.map((m, idx) => {
      const t = count === 1 ? 0.5 : idx / (count - 1);
      const deg = 166 - t * 152;
      const rad = (deg * Math.PI) / 180;
      const sx = cx + Math.cos(rad) * radius;
      const sy = cy - Math.sin(rad) * radius;
      const leftPct = (sx / 560) * 100;
      const topPct = (sy / 252) * 100;
      const focus = activeItem.key === m.key;
      const isTopCrown = deg >= 72 && deg <= 108;
      const isLeftWing = deg > 108;
      const tf = isTopCrown
        ? 'translate(-50%, -100%)'
        : (isLeftWing ? 'translate(calc(-100% + 10px), -50%)' : 'translate(-10px, -50%)');
      rays.push({ sx, sy, focus, col: m.c1 });
      const orbHtml = \`<span class="gk-ms-fl-orb" style="--c1:\${m.c1};--c2:\${m.c2};">\${m.isOrchestrator ? '✦' : escapeMsHtml(m.symbol)}</span>\`;
      const lblHtml = \`<span>\${escapeMsHtml(m.isOrchestrator ? (zh ? '总管编排' : 'AUTO') : m.short)}\${m.selected ? ' ✓' : ''}</span>\`;
      return \`
        <button type="button" class="gk-ms-fl-arc-node\${focus ? ' is-focus' : ''}\${m.selected ? ' is-selected' : ''}" data-ms-key="\${escapeMsHtml(m.key)}" style="left:\${leftPct.toFixed(1)}%;top:\${topPct.toFixed(1)}%;transform:\${tf}\${focus ? ' scale(1.07)' : ''};flex-direction:\${isTopCrown ? 'column-reverse' : 'row'};--c1:\${m.c1};">
          \${isLeftWing ? (lblHtml + orbHtml) : (orbHtml + lblHtml)}
        </button>
      \`;
    }).join('');

    const raysSvg = rays.map((r) => \`
      <line x1="\${cx}" y1="\${cy}" x2="\${r.sx.toFixed(1)}" y2="\${r.sy.toFixed(1)}"
        stroke="\${r.focus ? r.col : (isDark ? 'rgba(148,163,184,0.22)' : 'rgba(99,102,241,0.20)')}"
        stroke-width="\${r.focus ? 1.8 : 1}"
        stroke-opacity="\${r.focus ? 0.90 : 0.65}"
        stroke-dasharray="\${r.focus ? '' : '3 5'}" />
    \`).join('');

    return \`
      <div class="gk-ms-fl-stage gk-ms-fl-arc">
        <div class="gk-ms-fl-arc-canvas">
          <svg viewBox="0 0 560 252" preserveAspectRatio="none" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none;">
            <path d="M \${cx - radius} \${cy} A \${radius} \${radius} 0 0 1 \${cx + radius} \${cy}" fill="none" stroke="\${activeItem.c1}" stroke-opacity="0.48" stroke-width="1.4" />
            <path d="M \${cx - 104} \${cy} A 104 104 0 0 1 \${cx + 104} \${cy}" fill="none" stroke="\${isDark ? 'rgba(103,232,249,0.26)' : 'rgba(124,58,237,0.24)'}" stroke-dasharray="3 5" stroke-width="1" />
            \${raysSvg}
          </svg>
          <div style="position:absolute;left:50%;top:66%;transform:translate(-50%,-50%);display:flex;flex-direction:column;align-items:center;gap:4px;z-index:4;">
            \${buildBrandLogoHtml(activeItem, 74)}
            <div style="font-size:12px;font-weight:800;color:\${activeItem.c1};text-shadow:0 1px 4px rgba(2,6,23,0.96),0 0 12px \${activeItem.c1};white-space:nowrap;">\${escapeMsHtml(activeItem.baseName)}</div>
            \${buildFramelessEffortDotsHtml(activeItem, zh, true)}
            \${buildFramelessQuotaFilamentHtml(zh)}
          </div>
          \${nodesHtml}
        </div>
        \${buildFramelessCornerLinksHtml(zh, hasLeaving)}
        \${buildApiKeyNoticeBanner(catalog, zh, isDark)}
      </div>
    \`;
  }

  /* 无容器方案 2：✶ 星座跃迁光树（constellation-tree） */
  function buildMsConstellationTreeHtml(catalog, activeItem, zh, isDark) {
    const list = getFramelessCatalogModels(catalog);
    const hasLeaving = catalog.some((m) => m.leaving);
    const orch = list.find((m) => m.isOrchestrator) || list[0];
    const leftGroup = list.filter((m) => m !== orch && (m.group === 'Gemini 元素系' || m.group === '即将退场'));
    const rightGroup = list.filter((m) => m !== orch && m.group !== 'Gemini 元素系' && m.group !== '即将退场');

    const positioned = [];
    const orchs = list.filter((m) => m.isOrchestrator);
    if (orchs.length > 1) {
      orchs.forEach((o, i) => {
        const x = Math.max(28, Math.min(72, 38 + i * 24));
        positioned.push({ item: o, x, y: 12 });
      });
    } else if (orch) {
      positioned.push({ item: orch, x: 50, y: 12 });
    }
    const orchSet = new Set(orchs.length > 0 ? orchs : (orch ? [orch] : []));
    const leftBranch = list.filter((m) => !orchSet.has(m) && (m.group === 'Gemini 元素系' || m.group === '即将退场'));
    const rightBranch = list.filter((m) => !orchSet.has(m) && m.group !== 'Gemini 元素系' && m.group !== '即将退场');
    leftBranch.forEach((m, i) => {
      const y = 34 + i * (leftBranch.length > 3 ? 16 : 22);
      const x = Math.max(16, 29 - i * 4);
      positioned.push({ item: m, x, y });
    });
    rightBranch.forEach((m, i) => {
      const y = 36 + i * (rightBranch.length > 2 ? 20 : 27);
      const x = Math.min(84, 71 + i * 4);
      positioned.push({ item: m, x, y });
    });

    const lines = [];
    const rootPt = positioned[0];
    if (rootPt) {
      const leftNodes = positioned.filter((p) => p !== rootPt && p.x < 50);
      const rightNodes = positioned.filter((p) => p !== rootPt && p.x >= 50);
      [leftNodes, rightNodes].forEach((branch) => {
        let prev = rootPt;
        branch.forEach((pt) => {
          lines.push({ x1: prev.x, y1: prev.y, x2: pt.x, y2: pt.y, active: activeItem.key === pt.item.key || activeItem.key === prev.item.key, col: pt.item.c1 });
          prev = pt;
        });
      });
    }

    const svgLines = lines.map((l) => \`
      <line x1="\${l.x1}%" y1="\${l.y1}%" x2="\${l.x2}%" y2="\${l.y2}%"
        stroke="\${l.active ? l.col : (isDark ? 'rgba(148,163,184,0.34)' : 'rgba(99,102,241,0.28)')}"
        stroke-width="\${l.active ? 1.8 : 1.1}"
        stroke-dasharray="\${l.active ? '' : '4 4'}" />
    \`).join('');

    const nodesHtml = positioned.map(({ item: m, x, y }) => {
      const focus = activeItem.key === m.key;
      const starSz = focus ? 13 : 9;
      const label = m.isOrchestrator ? (zh ? '总管编排喵' : 'Orchestrator') : m.baseName;
      return \`
        <button type="button" class="gk-ms-fl-tree-node\${focus ? ' is-focus' : ''}\${m.selected ? ' is-selected' : ''}" data-ms-key="\${escapeMsHtml(m.key)}" style="left:\${x}%;top:\${y}%;--c1:\${m.c1};">
          <span style="display:inline-flex;align-items:center;justify-content:center;width:\${starSz}px;height:\${starSz}px;border-radius:999px;background:radial-gradient(circle,#fff 0%,\${m.c1} 68%);box-shadow:0 0 \${focus ? 18 : 10}px \${m.c1};flex-shrink:0;"></span>
          <span>\${escapeMsHtml(label)}\${m.selected ? ' ✓' : ''}</span>
        </button>
      \`;
    }).join('');

    return \`
      <div class="gk-ms-fl-stage gk-ms-fl-tree">
        <div class="gk-ms-fl-tree-canvas">
          <svg viewBox="0 0 530 266" preserveAspectRatio="none" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none;">
            \${svgLines}
          </svg>
          \${nodesHtml}
          <div style="position:absolute;left:50%;top:59%;transform:translate(-50%,-50%);display:flex;flex-direction:column;align-items:center;gap:5px;z-index:3;">
            \${buildBrandLogoHtml(activeItem, 76)}
            <div style="font-size:11.5px;font-weight:800;color:\${activeItem.c1};text-shadow:0 1px 4px rgba(2,6,23,0.96),0 0 10px \${activeItem.c1};white-space:nowrap;">\${escapeMsHtml(activeItem.short)}</div>
            \${buildFramelessEffortDotsHtml(activeItem, zh, true)}
            \${buildFramelessQuotaFilamentHtml(zh)}
          </div>
        </div>
        \${buildFramelessCornerLinksHtml(zh, hasLeaving)}
        \${buildApiKeyNoticeBanner(catalog, zh, isDark)}
      </div>
    \`;
  }

  /* 无容器方案 3：〰 悬浮光丝阶梯（floating-silk） */
  function buildMsFloatingSilkHtml(catalog, activeItem, zh, isDark) {
    const list = getFramelessCatalogModels(catalog);
    const hasLeaving = catalog.some((m) => m.leaving);

    const rowsHtml = list.map((m) => {
      const focus = activeItem.key === m.key;
      const label = m.isOrchestrator ? (zh ? '总管编排喵' : 'Orchestrator') : m.baseName;
      return \`
        <div class="gk-ms-fl-silk-row\${focus ? ' is-focus' : ''}\${m.selected ? ' is-selected' : ''}" data-ms-key="\${escapeMsHtml(m.key)}" style="--c1:\${m.c1};--c2:\${m.c2};">
          <div style="display:flex;align-items:center;gap:10px;">
            <span style="width:34px;font-size:11px;font-weight:900;color:\${m.c1};flex-shrink:0;">\${m.isOrchestrator ? 'AUTO' : escapeMsHtml(m.symbol)}</span>
            <span style="flex:1;min-width:0;font-size:12.5px;font-weight:700;white-space:nowrap;">\${escapeMsHtml(label)}\${m.selected ? ' ✓' : ''}</span>
            \${!focus ? \`<span style="font-size:10px;opacity:0.54;flex-shrink:0;white-space:nowrap;">\${m.locked ? (m.isOrchestrator ? '自动' : '固定') : formatEffortLabel(m.effort, zh)}</span>\` : ''}
          </div>
          \${focus ? \`<div style="margin-top:4px;padding-left:44px;">\${buildFramelessEffortDotsHtml(m, zh, true)}</div>\` : ''}
        </div>
      \`;
    }).join('');

    return \`
      <div class="gk-ms-fl-stage gk-ms-fl-silk">
        <div class="gk-ms-fl-silk-stage">
          <div style="display:flex;flex-direction:column;align-items:center;gap:6px;">
            \${buildBrandLogoHtml(activeItem, 88)}
            <div style="font-size:11.5px;font-weight:800;color:\${activeItem.c1};text-align:center;text-shadow:0 1px 4px rgba(2,6,23,0.96),0 0 10px \${activeItem.c1};white-space:nowrap;">\${escapeMsHtml(activeItem.short)}</div>
            \${buildFramelessQuotaFilamentHtml(zh)}
          </div>
          <div style="display:flex;flex-direction:column;gap:2px;min-width:0;">
            \${rowsHtml}
          </div>
        </div>
        \${buildFramelessCornerLinksHtml(zh, hasLeaving)}
        \${buildApiKeyNoticeBanner(catalog, zh, isDark)}
      </div>
    \`;
  }

  /* 无容器方案 4：◎ 环轨星穹舞台（orbital-halo · 强 3D -14° 倾斜土星双环 + 前后穿插景深公转） */
  function buildMsOrbitalHaloHtml(catalog, activeItem, zh, isDark) {
    const list = getFramelessCatalogModels(catalog);
    const hasLeaving = catalog.some((m) => m.leaving);
    const count = Math.max(1, list.length);
    const activeIdx = Math.max(0, list.findIndex((m) => m.key === activeItem.key));
    const focusM = list[activeIdx] || activeItem;

    const cx = 280;
    const cy = 116;
    const rxOuter = 224;
    const ryOuter = 52;
    const tiltRad = (-14 * Math.PI) / 180;
    const cosT = Math.cos(tiltRad);
    const sinT = Math.sin(tiltRad);

    const satsHtml = list.map((m, idx) => {
      const rel = idx - activeIdx;
      const angle = (Math.PI / 2) + rel * ((2 * Math.PI) / count); // 焦点位于正前方 +90°
      const lx = Math.cos(angle) * rxOuter;
      const ly = Math.sin(angle) * ryOuter;
      const wx = cx + lx * cosT - ly * sinT;
      const wy = cy + lx * sinT + ly * cosT;
      const depth = Math.sin(angle); // -1 最远后景，+1 最近前景
      const scale = 0.78 + (depth + 1) * 0.22;
      const op = 0.56 + (depth + 1) * 0.22;
      const zIdx = depth >= 0 ? 9 : 3;
      const focus = m.key === focusM.key;
      const lbl = m.isOrchestrator ? (zh ? '总管编排' : 'AUTO') : m.short;
      return \`
        <button type="button" class="gk-ms-fl-sat\${focus ? ' is-focus' : ''}\${m.selected ? ' is-selected' : ''}" data-ms-key="\${escapeMsHtml(m.key)}" data-ms-orbital-idx="\${idx}" style="left:\${((wx / 560) * 100).toFixed(1)}%;top:\${((wy / 258) * 100).toFixed(1)}%;transform:translate(-50%,-50%) scale(\${scale.toFixed(2)});opacity:\${op.toFixed(2)};z-index:\${focus ? 10 : zIdx};--c1:\${m.c1};">
          <span class="gk-ms-fl-orb" style="width:\${focus ? 22 : 17}px;height:\${focus ? 22 : 17}px;font-size:\${focus ? 9 : 7.5}px;--c1:\${m.c1};--c2:\${m.c2};">\${m.isOrchestrator ? '✦' : escapeMsHtml(m.symbol)}</span>
          <span>\${escapeMsHtml(lbl)}\${m.selected ? ' ✓' : ''}</span>
        </button>
      \`;
    }).join('');

    return \`
      <div class="gk-ms-fl-stage gk-ms-fl-orbital">
        <div class="gk-ms-fl-orbital-canvas" data-ms-orbital-wheel="1">
          <!-- 底层：穿过星钻背后的远景后半环 -->
          <svg viewBox="0 0 560 258" preserveAspectRatio="none" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:2;">
            <g transform="translate(\${cx},\${cy}) rotate(-14)">
              <path d="M -\${rxOuter} 0 A \${rxOuter} \${ryOuter} 0 0 1 \${rxOuter} 0" fill="none" stroke="\${focusM.c1}" stroke-opacity="0.28" stroke-width="1.2" />
              <path d="M -184 0 A 184 38 0 0 1 184 0" fill="none" stroke="\${isDark ? 'rgba(56,189,248,0.22)' : 'rgba(124,58,237,0.20)'}" stroke-width="1" stroke-dasharray="4 4" />
            </g>
          </svg>
          <!-- 中层：居中悬浮品牌星钻 Logo -->
          <div style="position:absolute;left:50%;top:\${cy}px;transform:translate(-50%,-50%);z-index:5;pointer-events:none;">
            \${buildBrandLogoHtml(focusM, 86)}
          </div>
          <!-- 前景：从星钻身前掠过的近景前半环 -->
          <svg viewBox="0 0 560 258" preserveAspectRatio="none" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:7;">
            <g transform="translate(\${cx},\${cy}) rotate(-14)">
              <path d="M -\${rxOuter} 0 A \${rxOuter} \${ryOuter} 0 0 0 \${rxOuter} 0" fill="none" stroke="\${focusM.c1}" stroke-opacity="0.76" stroke-width="1.5" />
              <path d="M -184 0 A 184 38 0 0 0 184 0" fill="none" stroke="\${focusM.c2}" stroke-opacity="0.46" stroke-width="1" stroke-dasharray="4 4" />
            </g>
          </svg>
          \${satsHtml}
          <!-- 土星环正下方焦点控制栏 -->
          <div style="position:absolute;left:50%;bottom:4px;transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;gap:4px;z-index:11;">
            <div style="display:flex;align-items:center;gap:8px;">
              <button type="button" class="gk-ms-fl-step-btn" data-ms-orbital-step="-1" title="逆时针旋转星环">‹</button>
              <span style="font-size:12px;font-weight:800;color:\${focusM.c1};text-shadow:0 1px 4px rgba(2,6,23,0.96),0 0 12px \${focusM.c1};white-space:nowrap;">\${escapeMsHtml(focusM.baseName)}</span>
              <button type="button" class="gk-ms-fl-step-btn" data-ms-orbital-step="1" title="顺时针旋转星环">›</button>
              \${buildFramelessQuotaFilamentHtml(zh)}
            </div>
            \${buildFramelessEffortDotsHtml(focusM, zh, true)}
          </div>
        </div>
        \${buildFramelessCornerLinksHtml(zh, hasLeaving)}
        \${buildApiKeyNoticeBanner(catalog, zh, isDark)}
      </div>
    \`;
  }

  /* 无容器方案 5：≈ 横向极光光羽带（aurora-stream） */
  function buildMsAuroraStreamHtml(catalog, activeItem, zh, isDark) {
    const list = getFramelessCatalogModels(catalog);
    const hasLeaving = catalog.some((m) => m.leaving);
    const chipsHtml = list.map((m) => {
      const focus = activeItem.key === m.key;
      return \`
        <button type="button" class="gk-ms-fl-aurora-chip\${focus ? ' is-focus' : ''}\${m.selected ? ' is-selected' : ''}" data-ms-key="\${escapeMsHtml(m.key)}" style="--c1:\${m.c1};">
          <span style="color:\${m.c1};font-weight:900;">\${m.isOrchestrator ? 'AUTO' : escapeMsHtml(m.symbol)}</span>
          <span>\${escapeMsHtml(m.short)}\${m.selected ? ' ✓' : ''}</span>
        </button>
      \`;
    }).join('');

    return \`
      <div class="gk-ms-fl-stage gk-ms-fl-aurora" style="--c1:\${activeItem.c1};">
        <div class="gk-ms-fl-aurora-canvas">
          <div class="gk-ms-fl-aurora-bloom">
            \${buildBrandLogoHtml(activeItem, 60)}
            <div style="display:flex;flex-direction:column;gap:4px;">
              <div style="display:flex;align-items:center;gap:10px;">
                <span style="font-size:13px;font-weight:800;color:\${activeItem.c1};text-shadow:0 1px 4px rgba(2,6,23,0.96),0 0 12px \${activeItem.c1};white-space:nowrap;">\${escapeMsHtml(activeItem.baseName)}</span>
                \${buildFramelessQuotaFilamentHtml(zh)}
              </div>
              \${buildFramelessEffortDotsHtml(activeItem, zh, true)}
            </div>
          </div>
          <div class="gk-ms-fl-aurora-wave">
            \${chipsHtml}
          </div>
        </div>
        \${buildFramelessCornerLinksHtml(zh, hasLeaving)}
        \${buildApiKeyNoticeBanner(catalog, zh, isDark)}
      </div>
    \`;
  }

  function setResonanceModel(item) {
    const nextKey = item ? item.key : '';
    const prevKey = resonanceModelInfo ? resonanceModelInfo.key : '';
    if (nextKey === prevKey) return;
    resonanceModelInfo = item ? {
      key: item.key,
      modelBaseName: item.baseName,
      short: item.short,
      family: item.family,
      effort: item.effort,
      levels: item.levels,
      locked: item.locked,
      isOrchestrator: item.isOrchestrator,
      c1: item.c1,
      c2: item.c2,
      c3: item.c3,
    } : null;
    if (sliderPopOpen || resolveAlwaysOn()) {
      renderParadigmPopoverContent(false);
    }
  }

  function renderModelSelectorContent() {
    const pop = document.getElementById(MODEL_POP_ID);
    if (!pop) return;
    const renderer = resolveModelSelectorRenderer();
    const scheme = resolveColorScheme();
    const isDark = scheme !== 'light';
    const zh = isZhUi();
    const isFrameless = FRAMELESS_MS_RENDERERS.has(renderer);
    setAttrIfChanged(pop, 'data-gk-ms-renderer', renderer);
    setAttrIfChanged(pop, 'data-gk-ms-frameless', isFrameless ? '1' : '0');
    setAttrIfChanged(pop, 'data-gk-mr-scheme', scheme);

    const catalog = getModelCatalog();
    const selectedItem = catalog.find((m) => m.selected) || catalog.find((m) => !m.isOrchestrator) || catalog[0];
    const hoveredItem = hoveredModelKey ? catalog.find((m) => m.key === hoveredModelKey) : null;
    const activeItem = hoveredItem || selectedItem;

    let html = '';
    if (renderer === 'element-matrix') html = buildMsElementMatrixHtml(catalog, activeItem, zh, isDark);
    else if (renderer === 'galaxy-map') html = buildMsGalaxyMapHtml(catalog, activeItem, zh, isDark);
    else if (renderer === 'prism-fan') html = buildMsPrismFanHtml(catalog, activeItem, zh);
    else if (renderer === 'celestial-arc') html = buildMsCelestialArcHtml(catalog, activeItem, zh, isDark);
    else if (renderer === 'constellation-tree') html = buildMsConstellationTreeHtml(catalog, activeItem, zh, isDark);
    else if (renderer === 'floating-silk') html = buildMsFloatingSilkHtml(catalog, activeItem, zh, isDark);
    else if (renderer === 'orbital-halo') html = buildMsOrbitalHaloHtml(catalog, activeItem, zh, isDark);
    else if (renderer === 'aurora-stream') html = buildMsAuroraStreamHtml(catalog, activeItem, zh, isDark);
    else html = buildMsCharacterRosterHtml(catalog, activeItem, zh, isDark);

    const prevScrollTop = pop.querySelector?.('.gk-ms-roster-list')?.scrollTop || 0;
    pop.innerHTML = html;
    const nextList = pop.querySelector?.('.gk-ms-roster-list');
    if (nextList && prevScrollTop > 0) nextList.scrollTop = prevScrollTop;
    bindMsSpriteErrorHandlers(pop);
  }

  function positionModelSelectorPopover() {
    const pop = document.getElementById(MODEL_POP_ID);
    const trigger = document.querySelector('[data-testid="model-selector-trigger"]');
    if (!pop || !trigger) return;
    const composer = trigger.closest?.('.surface-composer-card, .surface-composer, #antigravity\\\\.agentSidePanelInputBox, form') || trigger.parentElement;
    const convEl = resolveChatViewportEl(trigger, composer);
    const triggerRect = trigger.getBoundingClientRect();
    const compRect = composer?.getBoundingClientRect?.() || triggerRect;
    const convRect = convEl?.getBoundingClientRect?.() || null;
    const vw = window.innerWidth || 1280;
    const vh = window.innerHeight || 800;
    const popW = pop.offsetWidth || 556;
    const popH = pop.offsetHeight || 420;

    let sliderRect = null;
    let sliderDock = '';
    const sliderPop = document.getElementById(SLIDER_POP_ID);
    if (sliderPop && (sliderPopOpen || sliderPop.classList.contains('is-open'))) {
      sliderDock = sliderPop.getAttribute('data-dock') || '';
      const rawSr = sliderPop.getBoundingClientRect?.();
      if (rawSr && (rawSr.right - rawSr.left) > 20 && (rawSr.bottom - rawSr.top) > 16) {
        sliderRect = rawSr;
      } else {
        const sl = parseFloat(sliderPop.style.left);
        const sb = parseFloat(sliderPop.style.bottom);
        if (Number.isFinite(sl) && Number.isFinite(sb)) {
          const sw = sliderPop.offsetWidth || 272;
          const sh = sliderPop.offsetHeight || 128;
          sliderRect = { left: sl, right: sl + sw, top: vh - sb - sh, bottom: vh - sb };
        }
      }
    }

    let dockRect = null;
    const dockEl = document.getElementById('gemineko-cdp-composer-dock');
    if (dockEl && typeof dockEl.getBoundingClientRect === 'function') {
      const dr = dockEl.getBoundingClientRect();
      if (dr && (dr.right - dr.left) > 20 && (dr.bottom - dr.top) > 16) {
        dockRect = dr;
      }
    }

    const layout = computeModelSelectorLayout({
      compRect,
      convRect,
      triggerRect,
      dockRect,
      sliderRect,
      sliderDock,
      popW,
      popH,
      vw,
      vh,
    });
    pop.style.left = layout.left + 'px';
    pop.style.bottom = layout.bottom + 'px';
  }

  function harvestNativeModelCatalog() {
    if (stopped || harvestingModels || switchingEffort || nativeMenuBusy) return Promise.resolve();
    return enqueueNativeMenuOp('harvest', async (isAborted) => {
      if (isAborted()) return;
      const trigger = document.querySelector('[data-testid="model-selector-trigger"]');
      if (!trigger) return;
      harvestingModels = true;
      const root = document.documentElement;
      if (root) root.setAttribute('data-gk-mr-silent-switch', '1');
      if (silentSwitchFuse) clearTimeout(silentSwitchFuse);
      silentSwitchFuse = setTimeout(() => {
        if (root) root.removeAttribute('data-gk-mr-silent-switch');
        harvestingModels = false;
      }, 1500);
      try {
        let menus = findOpenModelMenus();
        if (menus.length === 0) {
          clickNativeTriggerSilently(trigger);
          menus = await waitForMatch(() => {
            if (isAborted()) return null;
            const m = findOpenModelMenus();
            return m.length > 0 ? m : null;
          }, 380, 20, isAborted);
        }
        if (isAborted()) return;
        if (menus && menus.length > 0) {
          let mainMenu = menus[0];
          let harvestRows = mainMenu.rows;
          const isModePresets = isModePresetsPanel(mainMenu.el);
          if (isModePresets) {
            const pickerView = await ensureModePresetsPickerView(mainMenu, isAborted);
            if (isAborted()) return;
            if (pickerView && pickerView.rows.length > 0) {
              mainMenu = { ...mainMenu, el: pickerView.el, rows: pickerView.rows };
              harvestRows = pickerView.rows;
            }
          }
          const menuText = extractSpacedText(mainMenu.el || harvestRows?.[0]?.parentElement);
          cachedApiKeyMode = Boolean(
            mainMenu.el?.querySelector?.('[data-testid="model-selector-api-key-note"], [data-testid="model-selector-manage-api-key"]') ||
            /using your gemini api key|manage api key|正在使用.*gemini\s*api|管理.*api\s*密钥/i.test(menuText)
          );
          lastHarvestAt = Date.now();
          const list = [];
          let orchRow = null;
          for (const row of harvestRows) {
            if (isNonOptionMenuButton(row)) continue;
            const tid = String(row.getAttribute?.('data-testid') || '');
            if (
              tid === 'model-selector-api-key-note' ||
              tid === 'model-selector-manage-api-key' ||
              tid === 'model-selector-upgrade-for-access' ||
              tid === 'model-selector-plan-footer' ||
              tid === 'model-selector-view-usage' ||
              tid === 'model-quota-panel' ||
              tid === 'model-selector-mode-back' ||
              tid === 'model-selector-mode-pill' ||
              tid === 'model-selector-mode-row' ||
              tid === 'model-selector-picker-effort-box' ||
              tid === 'model-selector-picker-effort-pill' ||
              tid === 'model-selector-header-refresh' ||
              tid === 'model-selector-effort-info'
            ) continue;
            const txt = extractSpacedText(row);
            const dataModelBase = extractNativeRowBaseName(row);
            if (!txt && !dataModelBase) continue;
            if (/view usage|查看配额与用量|查看猫粮用量|查看用量|查看使用情况|using your .*api key|manage api key|upgrade for access|view plans|正在使用.*api\s*密钥|管理.*api\s*密钥|升级以获取访问权限|查看方案/i.test(txt)) continue;
            const isOrchTestId = tid === 'model-selector-orchestrator';
            const fam = isOrchTestId ? 'orchestrator' : classifyModelFamily(dataModelBase || txt);
            if (!fam) continue;
            const parsed = parseModelTriggerInfo(txt || dataModelBase);
            const isOrchRow = isOrchTestId || parsed.isOrchestrator;
            if (isOrchRow) orchRow = row;
            const orchPlannerText = isOrchRow
              ? String(row.querySelector?.('[data-testid="model-selector-orchestrator-model"]')?.textContent || '').replace(/\\s+/g, ' ').trim()
              : '';
            const planLocked = tid === 'model-selector-plan-locked-item';
            let tag = '';
            if (/leaving soon|即将退场|即将下线|即将移除|即将弃用/i.test(txt)) tag = 'leaving';
            else if (/\\bnew\\b|上新|新增|最新/i.test(txt)) tag = 'new';
            else if (/notice|提示|注意/i.test(txt)) tag = 'notice';
            const selected = Boolean(
              row.getAttribute('aria-checked') === 'true' ||
              row.getAttribute('aria-selected') === 'true' ||
              row.getAttribute('data-state') === 'checked' ||
              row.hasAttribute?.('data-checked') ||
              row.querySelector('svg[class*="check" i], path[d*="20 6 9 17 4 12"], path[d*="M5 13l4 4L19 7"]')
            );
            const isFixedModel = /\\b(?:gpt-oss|o1-mini|o3-mini)\\b/i.test(txt) || /[(（]\\s*(?:minimal|low|medium|high|max|极低|最低|低|中|中等|适中|高|极高|超高|最高)\\s*[)）]/i.test(txt);
            let pickerEffort = '';
            if (isModePresets) {
              const effortBox = findPickerEffortBoxForRow(row, mainMenu.el);
              if (effortBox) {
                const pills = [...(effortBox.querySelectorAll?.('[data-testid="model-selector-picker-effort-pill"]') || [])];
                const detectedEfforts = [];
                for (const p of pills) {
                  const lv = extractNativeRowEffort(p, true) || extractNativeRowEffort(p, false);
                  if (lv && !detectedEfforts.includes(lv)) detectedEfforts.push(lv);
                  if (lv && (p.getAttribute?.('aria-pressed') === 'true' || p.getAttribute?.('aria-checked') === 'true' || p.getAttribute?.('data-selected') === 'true' || p.getAttribute?.('data-state') === 'checked')) {
                    pickerEffort = lv;
                  }
                }
                const baseKey = String(dataModelBase || parsed.modelBaseName || '').toLowerCase();
                if (detectedEfforts.length >= 2 && baseKey) {
                  detectedEfforts.sort((a, b) => EFFORT_ORDER.indexOf(a) - EFFORT_ORDER.indexOf(b));
                  modelEffortCache.set(baseKey, detectedEfforts);
                }
              }
            }
            const orchVariantMatch = isOrchRow ? (dataModelBase || txt).match(/\(([^)]+)\)/) : null;
            const orchBaseName = isOrchRow
              ? (orchVariantMatch
                  ? (isNekoZh() ? ('总管编排喵 (' + orchVariantMatch[1].trim() + ')') : ('Orchestrator (' + orchVariantMatch[1].trim() + ')'))
                  : (isNekoZh() ? '总管编排喵' : 'Orchestrator'))
              : (dataModelBase || parsed.modelBaseName || txt);
            list.push({
              baseName: orchBaseName,
              rawName: dataModelBase || txt,
              family: fam,
              effort: pickerEffort || parsed.effort || 'medium',
              tag,
              planLocked,
              orchPlannerText,
              locked: planLocked || isFixedModel || (!isOrchRow && parsed.locked),
              selected,
            });
          }
          // 顺手静默读取「总管编排喵」二级子菜单内的真实规划模型列表
          if (orchRow && !isAborted()) {
            try {
              const subMenu = await openNativeSubMenuForRow(
                mainMenu,
                orchRow,
                (m) => isPlannerSubMenu(m, mainMenu),
                isAborted,
              );
              if (isAborted()) return;
              if (subMenu) {
                const planners = [];
                for (const r of subMenu.rows) {
                  const rtxt = extractSpacedText(r);
                  const rBase = extractNativeRowBaseName(r);
                  if ((!rtxt && !rBase) || !classifyModelFamily(rBase || rtxt)) continue;
                  const rSel = Boolean(
                    r.getAttribute('aria-checked') === 'true' ||
                    r.getAttribute('aria-selected') === 'true' ||
                    r.getAttribute('data-state') === 'checked' ||
                    r.hasAttribute?.('data-checked') ||
                    r.querySelector('svg[class*="check" i], path[d*="20 6 9 17 4 12"], path[d*="M5 13l4 4L19 7"]')
                  );
                  planners.push({ rawText: rtxt || rBase, selected: rSel });
                }
                if (planners.length > 0) cachedOrchestratorOptions = planners;
              }
            } catch {}
          }
          if (isAborted()) return;
          if (list.length >= 1) {
            clearNativeFallbackBypass();
            cachedNativeModels = list;
            if (msFanIndex >= list.length) msFanIndex = Math.max(0, list.length - 1);
            if (modelPopOpen && !isAborted()) {
              renderModelSelectorContent();
              positionModelSelectorPopover();
            }
          } else if (!cachedApiKeyMode && !isNativeModelMenuLoading(mainMenu.el)) {
            triggerNativeFallbackBypass();
          }
        }
      } catch {} finally {
        if (isAborted()) return;
        if (findOpenMenus().length > 0) {
          try { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true })); } catch {}
        }
        if (silentSwitchFuse) { clearTimeout(silentSwitchFuse); silentSwitchFuse = null; }
        if (root) root.removeAttribute('data-gk-mr-silent-switch');
        harvestingModels = false;
      }
    }, 2400);
  }

  function applyModelAndEffortViaNativeMenu(item, targetEffort, targetPlanner = '') {
    if (stopped || !item) return Promise.resolve();
    const triggerCheck = document.querySelector('[data-testid="model-selector-trigger"]');
    if (!triggerCheck) return Promise.resolve();
    // 选完模型后立刻收起模型选择器，但保留档位器：
    // - 开启常驻：档位器保持常驻；
    // - 未开常驻：仅切模型时等待用户一小会儿（移入可暂停，选完/超时均自动隐去）；若已顺手点选档位则短留反馈后隐去。
    const keepSliderAfterModel = sliderPopOpen && resolveStyle() !== 'native';
    modelCloseAfterPickUntil = Date.now() + 560;
    closeModelSelectorPopover({ keepSlider: keepSliderAfterModel, cooldown: true });
    if (keepSliderAfterModel && !resolveAlwaysOn()) {
      sliderPinned = false;
      sliderAutoOpenedByModelPop = false;
      const waitMs = targetEffort
        ? 420
        : ((item.locked || item.isOrchestrator) ? 1400 : 3200);
      if (targetEffort) sliderCloseAfterPickUntil = Date.now() + 520;
      scheduleHoverClose(waitMs);
    }

    return enqueueNativeMenuOp('model-effort', async (isAborted) => {
      if (isAborted()) return;
      const trigger = document.querySelector('[data-testid="model-selector-trigger"]');
      if (!trigger) return;
      switchingEffort = true;
      const root = document.documentElement;
      if (root) root.setAttribute('data-gk-mr-silent-switch', '1');
      if (silentSwitchFuse) clearTimeout(silentSwitchFuse);
      silentSwitchFuse = setTimeout(() => {
        if (root) root.removeAttribute('data-gk-mr-silent-switch');
        switchingEffort = false;
      }, 1600);

      try {
        let menus = findOpenModelMenus();
        if (menus.length === 0) {
          clickNativeTriggerSilently(trigger);
          menus = await waitForMatch(() => {
            if (isAborted()) return null;
            const m = findOpenModelMenus();
            return m.length > 0 ? m : null;
          }, 420, 20, isAborted);
        }
        if (isAborted()) return;
        if (!menus || menus.length === 0) {
          if (!isNativeModelMenuLoading()) triggerNativeFallbackBypass();
          return;
        }
        const mainMenu = menus[0];
        if (isModePresetsPanel(mainMenu.el) && !item.isOrchestrator) {
          const res = await applyEffortInModePresetsPanel(mainMenu, item, targetEffort, isAborted);
          if (isAborted()) return;
          if (res.ok) {
            clearNativeFallbackBypass();
          } else if (res.reason !== 'effort-not-supported') {
            triggerNativeFallbackBypass();
          }
          return;
        }
        const targetRow = matchNativeModelRow(
          mainMenu.rows.map((row) => ({ el: row, dataModelBase: extractNativeRowBaseName(row), text: extractSpacedText(row) })),
          item,
        );
        if (!targetRow) {
          triggerNativeFallbackBypass();
          return;
        }

        if (item.isOrchestrator) {
          // 未指定特定规划模型时先直点编排行（Base UI 可 1 步直切）；若未关闭再进二级子菜单勾选
          if (!targetPlanner) {
            activateNativeMenuRow(targetRow);
            await sleepMs(70);
            if (isAborted()) return;
            if (findOpenModelMenus().length === 0) {
              clearNativeFallbackBypass();
              return;
            }
          }
          const subMenu = await openNativeSubMenuForRow(
            mainMenu,
            targetRow,
            (m) => isPlannerSubMenu(m, mainMenu),
            isAborted,
          );
          if (isAborted()) return;
          if (subMenu && subMenu.rows.length > 0) {
            const wantClean = String(targetPlanner || '').toLowerCase().trim();
            const wantParsed = wantClean ? parseModelTriggerInfo(wantClean) : null;
            const hitRow = wantClean
              ? (subMenu.rows.find((r) => {
                  const rt = (extractNativeRowBaseName(r) || extractSpacedText(r)).toLowerCase();
                  const fullRt = extractSpacedText(r).toLowerCase();
                  if (rt === wantClean || fullRt === wantClean || fullRt.includes(wantClean)) return true;
                  if (wantParsed) {
                    const rp = parseModelTriggerInfo(fullRt);
                    return Boolean(
                      wantParsed.modelBaseName &&
                      (rt.includes(wantParsed.modelBaseName.toLowerCase()) || rp.modelBaseName.toLowerCase().includes(wantParsed.modelBaseName.toLowerCase())) &&
                      (!wantParsed.effort || rp.effort === wantParsed.effort)
                    );
                  }
                  return false;
                }) || subMenu.rows.find((r) => wantParsed?.modelBaseName && extractSpacedText(r).toLowerCase().includes(wantParsed.modelBaseName.toLowerCase())) || subMenu.rows[0])
              : (subMenu.rows.find((r) => r.getAttribute('aria-checked') === 'true' || r.getAttribute('data-state') === 'checked' || r.hasAttribute?.('data-checked')) || subMenu.rows[0]);
            if (hitRow) {
              activateNativeMenuRow(hitRow);
              clearNativeFallbackBypass();
              return;
            }
          }
          activateNativeMenuRow(targetRow);
          clearNativeFallbackBypass();
          return;
        }

        if (item.locked) {
          activateNativeMenuRow(targetRow);
          clearNativeFallbackBypass();
          return;
        }

        // 仅切换模型（未点击特定档位胶囊）：Base UI 主行直点即可 1 步切换并保持该模型记忆档位；若点击仅展开子菜单则顺手点选档位
        if (!targetEffort) {
          activateNativeMenuRow(targetRow);
          await sleepMs(70);
          if (isAborted()) return;
          const remaining = findOpenMenus();
          if (remaining.length === 0) {
            clearNativeFallbackBypass();
            return;
          }
          const autoSub = remaining.find((m) => isEffortSubMenu(m, mainMenu));
          if (autoSub) {
            const wantEff = item.effort || 'medium';
            const hitRow = autoSub.rows.find((r) => {
              return extractEffortSubmenuRowLevel(r) === wantEff;
            }) || autoSub.rows.find((r) => r.getAttribute('aria-checked') === 'true' || r.hasAttribute?.('data-checked')) || autoSub.rows[0];
            if (hitRow) await confirmEffortRowWithOptionalContextWindow(mainMenu, autoSub, hitRow, isAborted);
          }
          clearNativeFallbackBypass();
          return;
        }

        const desiredEffort = targetEffort || item.effort || 'medium';
        const subMenu = await openNativeSubMenuForRow(
          mainMenu,
          targetRow,
          (m) => isEffortSubMenu(m, mainMenu),
          isAborted,
        );
        if (isAborted()) return;
        if (subMenu) {
          const hitRow = subMenu.rows.find((r) => {
            return extractEffortSubmenuRowLevel(r) === desiredEffort;
          }) || subMenu.rows[0];
          if (hitRow) await confirmEffortRowWithOptionalContextWindow(mainMenu, subMenu, hitRow, isAborted);
        } else {
          activateNativeMenuRow(targetRow);
        }
        clearNativeFallbackBypass();
      } catch {} finally {
        if (isAborted()) return;
        await sleepMs(40);
        if (isAborted()) return;
        if (findOpenMenus().length > 0) {
          try { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true })); } catch {}
        }
        if (silentSwitchFuse) { clearTimeout(silentSwitchFuse); silentSwitchFuse = null; }
        if (root) root.removeAttribute('data-gk-mr-silent-switch');
        switchingEffort = false;
        previewEffort = '';
        pendingMenuScan = true;
        scheduleScan();
        setTimeout(() => {
          if (!stopped) {
            scanModelMenusAndThinking();
            if (sliderPopOpen) renderParadigmPopoverContent(false);
          }
        }, 120);
      }
    }, 2600);
  }

  function openNativeUsagePanel() {
    if (stopped) return Promise.resolve();
    const triggerCheck = document.querySelector('[data-testid="model-selector-trigger"]');
    if (!triggerCheck) return Promise.resolve();
    closeModelSelectorPopover();
    return enqueueNativeMenuOp('usage-panel', async (isAborted) => {
      if (isAborted()) return;
      const trigger = document.querySelector('[data-testid="model-selector-trigger"]');
      if (!trigger) return;
      switchingEffort = true;
      const root = document.documentElement;
      if (root) root.setAttribute('data-gk-mr-silent-switch', '1');
      if (silentSwitchFuse) clearTimeout(silentSwitchFuse);
      silentSwitchFuse = setTimeout(() => {
        if (root) root.removeAttribute('data-gk-mr-silent-switch');
        switchingEffort = false;
      }, 1500);
      let activated = false;
      try {
        clickNativeTriggerSilently(trigger);
        const menus = await waitForMatch(() => {
          if (isAborted()) return null;
          const m = findOpenModelMenus();
          return m.length > 0 ? m : null;
        }, 360, 20, isAborted);
        if (isAborted()) return;
        const usageRow = menus?.[0]?.rows?.find((r) =>
          r.getAttribute?.('data-testid') === 'model-selector-view-usage' ||
          /view usage|查看配额与用量|查看猫粮用量|查看用量|查看使用情况|用量统计/i.test(String(r.textContent || ''))
        );
        const fallbackManageRow = !usageRow && cachedApiKeyMode
          ? menus?.[0]?.rows?.find((r) =>
              r.getAttribute?.('data-testid') === 'model-selector-manage-api-key' ||
              /manage api key|管理.*api\s*密钥/i.test(String(r.textContent || ''))
            )
          : null;
        if (usageRow) {
          activateNativeMenuRow(usageRow);
          activated = true;
        } else if (fallbackManageRow) {
          activateNativeMenuRow(fallbackManageRow);
          activated = true;
        }
      } catch {} finally {
        if (isAborted()) return;
        if (!activated && findOpenMenus().length > 0) {
          try { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true })); } catch {}
        }
        await sleepMs(100);
        if (isAborted()) return;
        if (silentSwitchFuse) { clearTimeout(silentSwitchFuse); silentSwitchFuse = null; }
        if (root) root.removeAttribute('data-gk-mr-silent-switch');
        switchingEffort = false;
      }
    }, 2200);
  }

  function openNativeManageApiKey() {
    if (stopped) return Promise.resolve();
    const triggerCheck = document.querySelector('[data-testid="model-selector-trigger"]');
    if (!triggerCheck) return Promise.resolve();
    closeModelSelectorPopover();
    return enqueueNativeMenuOp('manage-api-key', async (isAborted) => {
      if (isAborted()) return;
      const trigger = document.querySelector('[data-testid="model-selector-trigger"]');
      if (!trigger) return;
      switchingEffort = true;
      const root = document.documentElement;
      if (root) root.setAttribute('data-gk-mr-silent-switch', '1');
      if (silentSwitchFuse) clearTimeout(silentSwitchFuse);
      silentSwitchFuse = setTimeout(() => {
        if (root) root.removeAttribute('data-gk-mr-silent-switch');
        switchingEffort = false;
      }, 1500);
      let activated = false;
      try {
        clickNativeTriggerSilently(trigger);
        const menus = await waitForMatch(() => {
          if (isAborted()) return null;
          const m = findOpenModelMenus();
          return m.length > 0 ? m : null;
        }, 360, 20, isAborted);
        if (isAborted()) return;
        const menuEl = menus?.[0]?.el;
        const keyBtn =
          menuEl?.querySelector?.('[data-testid="model-selector-manage-api-key"]') ||
          menus?.[0]?.rows?.find((r) => /manage api key|管理.*api\s*密钥/i.test(String(r.textContent || '')));
        if (keyBtn) {
          activateNativeMenuRow(keyBtn);
          activated = true;
        }
      } catch {} finally {
        if (isAborted()) return;
        if (!activated && findOpenMenus().length > 0) {
          try { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true })); } catch {}
        }
        await sleepMs(100);
        if (isAborted()) return;
        if (silentSwitchFuse) { clearTimeout(silentSwitchFuse); silentSwitchFuse = null; }
        if (root) root.removeAttribute('data-gk-mr-silent-switch');
        switchingEffort = false;
      }
    }, 2200);
  }

  function openNativeMenuFallback() {
    const trigger = document.querySelector('[data-testid="model-selector-trigger"]');
    closeModelSelectorPopover();
    if (trigger) clickNativeTriggerSilently(trigger);
  }

  function ensureModelSelectorPopover() {
    if (!document.body) return null;
    let pop = document.getElementById(MODEL_POP_ID);
    if (pop && pop.getAttribute?.('data-gk-ms-inst') === INSTANCE_ID) return pop;
    if (pop) {
      try { pop.remove(); } catch {}
    }
    pop = document.createElement('div');
    pop.id = MODEL_POP_ID;
    pop.setAttribute('data-gk-mr-injected', '1');
    pop.setAttribute('data-gk-ms-inst', INSTANCE_ID);

    pop.addEventListener('mouseenter', () => {
      if (Date.now() < modelCloseAfterPickUntil) return;
      cancelModelHoverClose();
    });

    pop.addEventListener('mouseover', (ev) => {
      if (stopped) return;
      cancelModelHoverClose();
      const node = ev.target?.closest?.('[data-ms-key]');
      if (!node) return;
      const key = node.getAttribute('data-ms-key') || '';
      if (key && key !== hoveredModelKey) {
        hoveredModelKey = key;
        const catalog = getModelCatalog();
        const found = catalog.find((m) => m.key === key);
        if (found) {
          setResonanceModel(found);
          const renderer = resolveModelSelectorRenderer();
          if (renderer === 'character-roster') {
            if (!patchMsCharacterRosterPreview(pop, found)) {
              renderModelSelectorContent();
            }
          } else if (renderer === 'galaxy-map' || FRAMELESS_MS_RENDERERS.has(renderer)) {
            renderModelSelectorContent();
          }
        }
      }
    });

    pop.addEventListener('mouseleave', () => {
      if (stopped) return;
      if (hoveredModelKey || resonanceModelInfo) {
        hoveredModelKey = '';
        setResonanceModel(null);
        const renderer = resolveModelSelectorRenderer();
        if (modelPopOpen && renderer === 'character-roster') {
          const catalog = getModelCatalog();
          const selectedItem = catalog.find((m) => m.selected) || catalog.find((m) => !m.isOrchestrator) || catalog[0];
          if (!patchMsCharacterRosterPreview(pop, selectedItem)) {
            renderModelSelectorContent();
          }
        } else if (modelPopOpen && (renderer === 'galaxy-map' || FRAMELESS_MS_RENDERERS.has(renderer))) {
          renderModelSelectorContent();
        }
      }
      if (!modelPopPinned) scheduleModelHoverClose(420);
    });

    pop.addEventListener('wheel', (ev) => {
      if (stopped) return;
      const renderer = resolveModelSelectorRenderer();
      if (renderer === 'prism-fan' && ev.target?.closest?.('[data-ms-fan-wheel]')) {
        ev.preventDefault();
        ev.stopPropagation();
        const catalog = getModelCatalog();
        const fanList = catalog.filter((m) => !m.leaving);
        const list = fanList.length >= 3 ? fanList : catalog;
        const dir = ev.deltaY > 0 ? 1 : -1;
        msFanIndex = Math.max(0, Math.min(list.length - 1, msFanIndex + dir));
        const focusItem = list[msFanIndex];
        if (focusItem) {
          hoveredModelKey = focusItem.key;
          setResonanceModel(focusItem);
        }
        renderModelSelectorContent();
      } else if (renderer === 'orbital-halo' && ev.target?.closest?.('[data-ms-orbital-wheel]')) {
        ev.preventDefault();
        ev.stopPropagation();
        const list = getFramelessCatalogModels(getModelCatalog());
        if (list.length > 0) {
          const dir = ev.deltaY > 0 ? 1 : -1;
          msOrbitalIndex = (msOrbitalIndex + dir + list.length) % list.length;
          const focusItem = list[msOrbitalIndex];
          if (focusItem) {
            hoveredModelKey = focusItem.key;
            setResonanceModel(focusItem);
          }
          renderModelSelectorContent();
        }
      }
    }, { passive: false });

    pop.addEventListener('click', (ev) => {
      if (stopped) return;
      const nativeBtn = ev.target?.closest?.('[data-ms-open-native]');
      if (nativeBtn) {
        ev.preventDefault();
        ev.stopPropagation();
        openNativeMenuFallback();
        return;
      }
      const apiKeyBtn = ev.target?.closest?.('[data-ms-manage-api-key]');
      if (apiKeyBtn) {
        ev.preventDefault();
        ev.stopPropagation();
        void openNativeManageApiKey();
        return;
      }
      const usageBtn = ev.target?.closest?.('[data-ms-open-usage]');
      if (usageBtn) {
        ev.preventDefault();
        ev.stopPropagation();
        void openNativeUsagePanel();
        return;
      }
      const switchBtn = ev.target?.closest?.('[data-ms-switch-renderer]');
      if (switchBtn) {
        ev.preventDefault();
        ev.stopPropagation();
        const nextR = switchBtn.getAttribute('data-ms-switch-renderer');
        if (nextR) persistModelSelectorRenderer(nextR);
        return;
      }
      const leaveToggle = ev.target?.closest?.('[data-ms-toggle-leaving]');
      if (leaveToggle) {
        ev.preventDefault();
        ev.stopPropagation();
        msShowLeaving = !msShowLeaving;
        renderModelSelectorContent();
        positionModelSelectorPopover();
        return;
      }
      const orbitalStep = ev.target?.closest?.('[data-ms-orbital-step]');
      if (orbitalStep) {
        ev.preventDefault();
        ev.stopPropagation();
        const list = getFramelessCatalogModels(getModelCatalog());
        if (list.length > 0) {
          const delta = Number(orbitalStep.getAttribute('data-ms-orbital-step') || 0);
          msOrbitalIndex = (msOrbitalIndex + delta + list.length) % list.length;
          const focusItem = list[msOrbitalIndex];
          if (focusItem) {
            hoveredModelKey = focusItem.key;
            setResonanceModel(focusItem);
          }
          renderModelSelectorContent();
        }
        return;
      }
      const fanStep = ev.target?.closest?.('[data-ms-fan-step]');
      if (fanStep) {
        ev.preventDefault();
        ev.stopPropagation();
        const catalog = getModelCatalog();
        const fanList = catalog.filter((m) => !m.leaving);
        const list = fanList.length >= 3 ? fanList : catalog;
        const delta = Number(fanStep.getAttribute('data-ms-fan-step') || 0);
        msFanIndex = (msFanIndex + delta + list.length) % list.length;
        const focusItem = list[msFanIndex];
        if (focusItem) {
          hoveredModelKey = focusItem.key;
          setResonanceModel(focusItem);
        }
        renderModelSelectorContent();
        return;
      }
      const plannerBtn = ev.target?.closest?.('[data-ms-pick-planner]');
      if (plannerBtn) {
        ev.preventDefault();
        ev.stopPropagation();
        const plannerText = plannerBtn.getAttribute('data-ms-pick-planner') || '';
        const orchItem = getModelCatalog().find((m) => m.isOrchestrator);
        if (orchItem) void applyModelAndEffortViaNativeMenu(orchItem, '', plannerText);
        return;
      }
      const effBtn = ev.target?.closest?.('[data-ms-pick-eff]');
      if (effBtn) {
        ev.preventDefault();
        ev.stopPropagation();
        const key = effBtn.getAttribute('data-ms-pick-key');
        const eff = effBtn.getAttribute('data-ms-pick-eff');
        const item = getModelCatalog().find((m) => m.key === key);
        if (item) void applyModelAndEffortViaNativeMenu(item, eff);
        return;
      }
      const modelNode = ev.target?.closest?.('[data-ms-key]');
      if (modelNode) {
        ev.preventDefault();
        ev.stopPropagation();
        const key = modelNode.getAttribute('data-ms-key');
        const fanAttr = modelNode.getAttribute('data-ms-fan-idx');
        const renderer = resolveModelSelectorRenderer();
        if (renderer === 'prism-fan' && fanAttr !== null) {
          const clickedIdx = Number(fanAttr);
          if (clickedIdx !== msFanIndex) {
            msFanIndex = clickedIdx;
            const item = getModelCatalog().find((m) => m.key === key);
            if (item) {
              hoveredModelKey = item.key;
              setResonanceModel(item);
            }
            renderModelSelectorContent();
            return;
          }
        }
        const item = getModelCatalog().find((m) => m.key === key);
        if (item) void applyModelAndEffortViaNativeMenu(item, '');
      }
    });

    document.body.appendChild(pop);
    return pop;
  }

  function cancelModelHoverClose() {
    if (modelHoverCloseTimer) {
      clearTimeout(modelHoverCloseTimer);
      modelHoverCloseTimer = null;
    }
  }

  function scheduleModelHoverClose(delayMs = 460) {
    cancelModelHoverClose();
    if (modelPopPinned || !modelPopOpen) return;
    modelHoverCloseTimer = setTimeout(() => {
      modelHoverCloseTimer = null;
      if (!stopped && modelPopOpen && !modelPopPinned) {
        closeModelSelectorPopover({ cooldown: false });
      }
    }, delayMs);
  }

  function openModelSelectorPopover(pinned = true) {
    if (isNativeFallbackBypassActive()) return;
    const renderer = resolveModelSelectorRenderer();
    if (renderer === 'native' || renderer === 'custom-css') return;
    const pop = ensureModelSelectorPopover();
    if (!pop) return;
    cancelModelHoverClose();
    modelPopPinned = Boolean(pinned);
    // 若宿主已有残留原版菜单打开，立即静默关闭，绝不叠层重影
    if (findOpenMenus().length > 0) {
      try { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true })); } catch {}
    }
    // 联动自动弹出推理档位器（如北斗星穹），并先刷新其停靠矩形，确保模型选择器零遮挡避让
    if (resolveStyle() !== 'native') {
      if (!sliderPopOpen) {
        openSliderPopover(pinned);
        sliderAutoOpenedByModelPop = true;
      } else {
        sliderAutoOpenedByModelPop = false;
        positionSliderPopover(true);
      }
    } else {
      sliderAutoOpenedByModelPop = false;
    }
    const root = document.documentElement;
    if (root) root.setAttribute('data-gk-ms-open', '1');
    hoveredModelKey = '';
    const catalog = getModelCatalog();
    const fanList = catalog.filter((m) => !m.leaving);
    const selFanIdx = fanList.findIndex((m) => m.selected);
    if (selFanIdx >= 0) {
      msFanIndex = selFanIdx;
      msOrbitalIndex = selFanIdx;
    }
    modelPopOpen = true;
    pop.setAttribute('data-gk-ms-pinned', modelPopPinned ? '1' : '0');
    renderModelSelectorContent();
    pop.classList.add('is-open');
    positionModelSelectorPopover();
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => {
        if (!stopped && modelPopOpen) {
          if (sliderPopOpen) positionSliderPopover(true);
          positionModelSelectorPopover();
        }
      });
    }
    if (cachedNativeModels.length < 1 || Date.now() - lastHarvestAt > 15_000) {
      void harvestNativeModelCatalog();
    }
  }

  function closeModelSelectorPopover(options) {
    cancelModelHoverClose();
    const keepSlider = Boolean(options && options.keepSlider);
    if (options?.cooldown !== false) {
      modelCloseAfterPickUntil = Math.max(modelCloseAfterPickUntil, Date.now() + 420);
    }
    const shouldCloseAutoSlider = sliderAutoOpenedByModelPop && !keepSlider && !resolveAlwaysOn();
    sliderAutoOpenedByModelPop = false;
    modelPopOpen = false;
    modelPopPinned = false;
    hoveredModelKey = '';
    setResonanceModel(null);
    const root = document.documentElement;
    if (root) root.removeAttribute('data-gk-ms-open');
    const pop = document.getElementById(MODEL_POP_ID);
    if (pop) {
      pop.classList.remove('is-open');
      pop.setAttribute('data-gk-ms-pinned', '0');
    }
    if (shouldCloseAutoSlider && sliderPopOpen) {
      closeSliderPopover();
    }
  }

  /** 捕获阶段封杀 Base UI / Radix DropdownMenuTrigger 在 pointerdown/mousedown 时抢跑弹出原版菜单 */
  function onModelTriggerCapturePointerDown(ev) {
    if (stopped) return;
    const curTrig = ev?.currentTarget;
    if (bypassNativeTriggerClick || switchingEffort || harvestingModels || curTrig?.getAttribute?.('data-gk-mr-bypass') === '1') return;
    if (ev && typeof ev.button === 'number' && ev.button !== 0) return;
    if (shouldBypassToNativeTrigger()) {
      clearNativeMenuHideAttrs();
      return;
    }
    ev.preventDefault();
    ev.stopPropagation();
    if (typeof ev.stopImmediatePropagation === 'function') ev.stopImmediatePropagation();
  }

  function onModelTriggerMouseEnter() {
    if (stopped || switchingEffort || harvestingModels) return;
    if (shouldBypassToNativeTrigger()) return;
    if (Date.now() < modelCloseAfterPickUntil) return;
    cancelModelHoverClose();
    if (!modelPopOpen) {
      openModelSelectorPopover(false);
    }
  }

  function onModelTriggerMouseLeave() {
    if (stopped) return;
    if (!modelPopPinned) scheduleModelHoverClose(520);
  }

  function onModelTriggerCaptureClick(ev) {
    if (stopped) return;
    const curTrig = ev?.currentTarget;
    if (bypassNativeTriggerClick || switchingEffort || harvestingModels || curTrig?.getAttribute?.('data-gk-mr-bypass') === '1') return;
    if (shouldBypassToNativeTrigger()) {
      clearNativeMenuHideAttrs();
      return;
    }
    ev.preventDefault();
    ev.stopPropagation();
    if (typeof ev.stopImmediatePropagation === 'function') ev.stopImmediatePropagation();
    // 鼠标放上去自动展开（未锁定）→ 点一下锁定打开绝不反关；再点一下才关闭
    if (!modelPopOpen) {
      openModelSelectorPopover(true);
    } else if (!modelPopPinned) {
      modelPopPinned = true;
      cancelModelHoverClose();
      const pop = document.getElementById(MODEL_POP_ID);
      if (pop) pop.setAttribute('data-gk-ms-pinned', '1');
      if (sliderPopOpen && !sliderPinned) sliderPinned = true;
    } else {
      closeModelSelectorPopover({ cooldown: true });
    }
  }

  function ensureParadigmPopover() {
    if (!document.body) return null;
    let pop = document.getElementById(SLIDER_POP_ID);
    if (pop && pop.getAttribute?.('data-gk-rn-inst') === INSTANCE_ID) return pop;
    if (pop) {
      try { pop.remove(); } catch {}
    }
    pop = document.createElement('div');
    pop.id = SLIDER_POP_ID;
    pop.setAttribute('data-gk-mr-injected', '1');
    pop.setAttribute('data-gk-rn-inst', INSTANCE_ID);
    // 样式切换已全部归并到主窗口「快切」与工坊，此处保持 100% 纯净无杂质的全息舞台
    pop.innerHTML = \`
      <div class="gk-rn-body"></div>
      <div class="gk-rn-foot"></div>
    \`;

    // 北斗星穹真 3D 观察者微视差（幅度极度克制：最大 ±8.5° / ±5.8°，只微调立体观测角度，不翻板不甩动）
    const updateConst3dTarget = (stageEl, clientX, clientY) => {
      if (!stageEl || stageEl.getAttribute('data-stage') !== 'constellation' || isConst3dReducedMotion()) return;
      const r = stageEl.getBoundingClientRect();
      if (!r || r.width < 10 || r.height < 10) return;
      const nx = Math.max(-1, Math.min(1, ((clientX - r.left) / r.width) * 2 - 1));
      const ny = Math.max(-1, Math.min(1, ((clientY - r.top) / r.height) * 2 - 1));
      const3dCam.targetYaw = nx * 8.5;
      const3dCam.targetPitch = -ny * 5.8;
      const3dCam.hovering = true;
      startConst3dLoop();
    };
    const releaseConst3d = () => {
      const3dCam.hovering = false;
    };

    pop.addEventListener('mouseenter', () => {
      if (Date.now() < sliderCloseAfterPickUntil) return;
      cancelHoverClose();
    });
    pop.addEventListener('mouseleave', () => {
      releaseConst3d();
      if (hoveredEffort) {
        hoveredEffort = '';
        renderParadigmPopoverContent(false);
      }
      scheduleHoverClose(480);
    });
    pop.addEventListener('wheel', (ev) => handleWheelStep(ev, false), { passive: false });

    // 磁吸邻近感应：优先使用 resonanceModelInfo 保证 4 档模型悬停预览时槽位坐标零错位
    const calcEffortFromPointer = (stageEl, clientX, clientY) => {
      const levels = resonanceModelInfo && Array.isArray(resonanceModelInfo.levels) && resonanceModelInfo.levels.length > 0
        ? resonanceModelInfo.levels
        : getAvailableLevelsForModel(resonanceModelInfo || lastTriggerInfo);
      const kind = stageEl.getAttribute('data-stage');
      const r = stageEl.getBoundingClientRect();
      if (kind === 'constellation') {
        const x = ((clientX - r.left) / Math.max(1, r.width)) * 268;
        const y = ((clientY - r.top) / Math.max(1, r.height)) * 108;
        return resolveConstellationEffortFromPoint(levels, x, y);
      }
      if (kind === 'astrolabe') {
        const cx = r.left + r.width / 2;
        const cy = r.top + (114 / 146) * r.height;
        return resolveAstrolabeEffortFromPoint(levels, clientX - cx, clientY - cy);
      }
      if (kind === 'gravity') {
        const dx = clientX - (r.left + r.width / 2);
        const dy = clientY - (r.top + r.height / 2);
        const dist = Math.sqrt(dx * dx + dy * dy);
        const minR = 28;
        const maxR = Math.max(46, r.width / 2 - 4);
        const ratio = (dist - minR) / Math.max(1, maxR - minR);
        return resolveEffortFromRatio(levels, ratio);
      }
      if (kind === 'crystal') {
        const ratio = (clientX - (r.left + 18)) / Math.max(1, r.width - 36);
        return resolveEffortFromRatio(levels, ratio);
      }
      return '';
    };

    // 指针移动即亮：靠近谁谁就亮，但此时不改真实档位；北斗星穹同步驱动裸眼 3D 视差倾角
    pop.addEventListener('pointermove', (ev) => {
      const stageEl = ev.target?.closest?.('[data-stage]') || pop.querySelector('[data-stage]');
      if (!stageEl) return;
      if (stageEl.getAttribute('data-stage') === 'constellation') {
        updateConst3dTarget(stageEl, ev.clientX, ev.clientY);
      }
      const activeInfo = resonanceModelInfo || lastTriggerInfo;
      if (activeInfo.locked) return;
      const nearest = calcEffortFromPointer(stageEl, ev.clientX, ev.clientY);
      if (nearest && nearest !== hoveredEffort) {
        hoveredEffort = nearest;
        renderParadigmPopoverContent(false);
      }
    });

    pop.addEventListener('click', (ev) => {
      // 只要某个档位已因指针靠近而点亮，点击舞台任意位置即直接切换到当前亮起档位！
      const explicitBtn = ev.target?.closest?.('button[data-effort]');
      const stageEl = ev.target?.closest?.('[data-stage]') || pop.querySelector('[data-stage]');
      const target = explicitBtn?.getAttribute('data-effort') || hoveredEffort || (stageEl ? calcEffortFromPointer(stageEl, ev.clientX, ev.clientY) : '');
      if (target) {
        ev.preventDefault();
        ev.stopPropagation();
        hoveredEffort = '';
        handleEffortSelection(target, pop);
        if (!resolveAlwaysOn()) {
          sliderPinned = false;
          sliderAutoOpenedByModelPop = false;
          sliderCloseAfterPickUntil = Date.now() + 520;
          cancelHoverClose();
          hoverCloseTimer = setTimeout(() => {
            hoverCloseTimer = null;
            if (!stopped && sliderPopOpen && !scrubbing && !resolveAlwaysOn()) {
              closeSliderPopover();
            }
          }, 360);
        }
      }
    });

    pop.addEventListener('pointerdown', (ev) => {
      const stageEl = ev.target?.closest?.('[data-stage]');
      const activeInfo = resonanceModelInfo || lastTriggerInfo;
      if (!stageEl || activeInfo.locked) return;
      const nearest = calcEffortFromPointer(stageEl, ev.clientX, ev.clientY);
      if (nearest) {
        hoveredEffort = nearest;
        renderParadigmPopoverContent(false);
      }
    });

    document.body.appendChild(pop);
    return pop;
  }

  function ensureBottomReasoningTrigger(trigger, info) {
    if (!trigger || !trigger.parentElement) return;
    let pill = document.getElementById(PILL_TRIGGER_ID);
    const style = resolveStyle();
    const zh = isZhUi();
    const levels = getAvailableLevelsForModel(info);
    const activeEffort = previewEffort || info.effort || 'medium';
    const idx = Math.max(0, levels.indexOf(activeEffort));
    const pct = resolveSliderRatio(levels, activeEffort);
    const label = info.isOrchestrator
      ? (zh ? '编排' : 'AUTO')
      : formatEffortLabel(activeEffort, zh);
    const gemSrc = getStarGemSrc();

    if (!pill) {
      pill = document.createElement('button');
      pill.id = PILL_TRIGGER_ID;
      pill.type = 'button';
      pill.setAttribute('data-gk-mr-injected', '1');
      pill.addEventListener('mouseenter', () => {
        if (isNativeFallbackBypassActive()) return;
        if (resolveStyle() !== 'native') {
          cancelHoverClose();
          if (!sliderPopOpen) openSliderPopover(false);
        }
      });
      pill.addEventListener('mouseleave', () => scheduleHoverClose(700));
      pill.addEventListener('wheel', (ev) => handleWheelStep(ev, true), { passive: false });
      pill.addEventListener('click', (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        if (isNativeFallbackBypassActive()) {
          if (sliderPopOpen) closeSliderPopover();
          delegateToVisibleNativeTrigger();
          return;
        }
        if (resolveAlwaysOn()) {
          syncAlwaysOnVisibility(document.querySelector('[data-testid="model-selector-trigger"]'));
          emitMagneticWave(pill, 50, 50);
          return;
        }
        // 关键防死锁：若刚由悬停自动展开（未锁定），点一下立即锁定常驻绝不反关；仅已锁定再点才关
        if (!sliderPopOpen) {
          openSliderPopover(true);
        } else if (!sliderPinned) {
          sliderPinned = true;
          cancelHoverClose();
          emitMagneticWave(pill, 50, 50);
        } else {
          closeSliderPopover();
        }
      });
      pill.addEventListener('contextmenu', (ev) => {
        if (resolveStyle() === 'native') return;
        ev.preventDefault();
        ev.stopPropagation();
        persistAlwaysOn(!resolveAlwaysOn(), true);
      });
      attachGemFallback(pill);
      trigger.insertAdjacentElement('beforebegin', pill);
      try { observer?.takeRecords?.(); } catch {}
    } else if (pill.nextElementSibling !== trigger) {
      trigger.insertAdjacentElement('beforebegin', pill);
      try { observer?.takeRecords?.(); } catch {}
    }
    if (trigger.getAttribute('data-gk-mr-trigger-bound') !== '1' || boundTriggerEl !== trigger) {
      if (boundTriggerEl && boundTriggerEl !== trigger) {
        try {
          boundTriggerEl.removeEventListener('pointerdown', onModelTriggerCapturePointerDown, true);
          boundTriggerEl.removeEventListener('mousedown', onModelTriggerCapturePointerDown, true);
          boundTriggerEl.removeEventListener('click', onModelTriggerCaptureClick, true);
          boundTriggerEl.removeEventListener('click', onBoundTriggerClick);
          boundTriggerEl.removeEventListener('mouseenter', onModelTriggerMouseEnter);
          boundTriggerEl.removeEventListener('mouseleave', onModelTriggerMouseLeave);
        } catch {}
      }
      trigger.setAttribute('data-gk-mr-trigger-bound', '1');
      trigger.addEventListener('pointerdown', onModelTriggerCapturePointerDown, true);
      trigger.addEventListener('mousedown', onModelTriggerCapturePointerDown, true);
      trigger.addEventListener('click', onModelTriggerCaptureClick, true);
      trigger.addEventListener('click', onBoundTriggerClick);
      trigger.addEventListener('mouseenter', onModelTriggerMouseEnter);
      trigger.addEventListener('mouseleave', onModelTriggerMouseLeave);
      boundTriggerEl = trigger;
    }
    const scheme = resolveColorScheme();
    currentScheme = scheme;
    const isDark = scheme !== 'light';
    setAttrIfChanged(pill, 'data-gk-paradigm', style);
    setAttrIfChanged(pill, 'data-gk-mr-scheme', scheme);

    // 随 4 版全息范式与当前深/浅色方案同步变形底栏触发器内部形态
    let innerHtml = '';
    if (style === 'constellation') {
      // 经典水平镜像迷你北斗七星：M0->M1->S0(低)->S1(中)->S2(高)->S3(极高·最高)->M2(最右末梢略低)
      const miniPts = [[3, 9], [6, 15], [14, 14], [16, 10], [22, 6], [28, 3], [34, 6]];
      const isFour = levels.length >= 4;
      const isAsc = isFour && idx >= 3;
      const miniLines = miniPts.slice(0, -1).map((p, i) => {
        const q = miniPts[i + 1];
        const isAmb = i === 0 || i === 5;
        const lit = isAmb ? true : (i === 4 ? (isFour ? idx >= 3 : idx >= 2) : idx >= i - 1);
        const lineStroke = isDark
          ? (lit
              ? (isAsc ? '#E879F9' : (isAmb ? 'rgba(165, 180, 252, 0.42)' : '#A5B4FC'))
              : 'rgba(148, 163, 184, 0.24)')
          : (lit
              ? (isAsc ? '#C026D3' : (isAmb ? 'rgba(139, 92, 246, 0.50)' : '#7C3AED'))
              : 'rgba(148, 163, 184, 0.40)');
        const lineWidth = isDark
          ? (lit ? (isAmb && !isAsc ? 1.0 : 1.35) : 0.9)
          : (lit ? 1.35 : 0.95);
        return \`<line x1="\${p[0]}" y1="\${p[1]}" x2="\${q[0]}" y2="\${q[1]}" stroke="\${lineStroke}" stroke-width="\${lineWidth}" stroke-linecap="round" />\`;
      }).join('');
      const miniDots = miniPts.map((p, i) => {
        const isAmb = i === 0 || i === 1 || i === 6;
        const slotIdx = i - 2; // 2->0, 3->1, 4->2, 5->3
        const isFourth = slotIdx === 3;
        const isCur = slotIdx === idx;
        const lit = isAmb || isFourth || (slotIdx >= 0 && slotIdx <= idx);
        const big = isFourth && isAsc;
        const dotCls = lit ? \`gk-mt-const-dot is-twinkle gk-mt-d\${i}\` : 'gk-mt-const-dot';
        if (isDark) {
          const fill = big
            ? '#F472B6'
            : (isCur
                ? '#F8FAFC'
                : (isFourth
                    ? '#A5B4FC'
                    : (isAmb ? '#94A3B8' : (lit ? '#7DD3FC' : 'rgba(148, 163, 184, 0.30)'))));
          const rad = big ? 2.5 : (isCur ? 2.15 : (isAmb ? 1.15 : (isFourth ? 1.75 : (lit ? 1.65 : 1.15))));
          const coreDot = (big || isCur) ? \`<circle class="\${dotCls}" cx="\${p[0]}" cy="\${p[1]}" r="0.9" fill="#FFFFFF" />\` : '';
          return \`<circle class="\${dotCls}" cx="\${p[0]}" cy="\${p[1]}" r="\${rad}" fill="\${fill}" />\${coreDot}\`;
        }
        const fill = big ? '#EC4899' : (isAmb ? '#A78BFA' : (lit ? '#6366F1' : 'rgba(148, 163, 184, 0.40)'));
        const rad = big ? 2.6 : (isAmb ? 1.35 : (lit ? 2.0 : 1.3));
        return \`<circle class="\${dotCls}" cx="\${p[0]}" cy="\${p[1]}" r="\${rad}" fill="\${fill}" />\`;
      }).join('');
      innerHtml = \`<svg class="gk-mt-const-svg" viewBox="0 0 36 18" data-scheme="\${scheme}">\${miniLines}\${miniDots}</svg><span>\${label}</span>\`;
    } else if (style === 'gravity-core') {
      innerHtml = \`<span class="gk-mt-orb"><img class="gk-mt-gem" src="\${gemSrc}" alt="" draggable="false" /></span><span>\${label}</span>\`;
    } else if (style === 'crystal-array') {
      const gems = levels.map((_, i) => (
        \`<img class="gk-mt-mini-gem\${i <= idx ? ' is-lit' : ''}" src="\${gemSrc}" alt="" draggable="false" />\`
      )).join('');
      innerHtml = gems;
    } else {
      innerHtml = \`<img class="gk-mt-gem" src="\${gemSrc}" alt="" draggable="false" /><span>\${label}</span><span class="gk-mt-arc-bar"><span class="gk-mt-arc-fill" style="width:\${Math.max(18, pct)}%"></span></span>\`;
    }
    const pillSig = scheme + '|' + innerHtml;
    if (pill.dataset.sig !== pillSig) {
      pill.innerHTML = innerHtml;
      pill.dataset.sig = pillSig;
    }
    setAttrIfChanged(pill, 'data-locked', info.locked ? '1' : '');
    setAttrIfChanged(pill, 'data-always-on', resolveAlwaysOn() ? '1' : '');
    setAttrIfChanged(pill, 'data-gk-mr-family', info.family);
    pill.title = info.locked
      ? (info.lockReason || '该模型为固定推理档位')
      : (zh
          ? (resolveAlwaysOn() ? '推理星穹常驻中 · 滚轮也可切档 · 右键取消常驻' : '悬停/点击展开推理星穹 · 滚轮直接切档 · 右键一键常驻')
          : (resolveAlwaysOn() ? 'Always-on active · Right-click to disable' : 'Hover/Click or scroll wheel · Right-click to pin always-on'));
  }

  function ensureUsageMeter(usageRow) {
    if (!usageRow) return;
    const info = resolveLiveQuotaAndContext();
    const quotaState = info.quotaState;
    const hasQuotaPct = info.quotaRemainingPct !== null;
    const fillWidth = hasQuotaPct
      ? (info.quotaRemainingPct <= 0 ? 0 : Math.max(4, Math.min(100, info.quotaRemainingPct)))
      : (quotaState === 'low' ? 12 : info.ctxPct);
    const neko = isNekoZh();
    let stateText = neko ? '猫粮充足 · 点击查详情' : '配额状态良好 · 点击查看详情';
    let stateClass = '';
    if (quotaState === 'low') {
      stateText = neko ? '猫粮告急 · 建议切换轻量喵' : '配额偏紧 · 建议查看额度';
      stateClass = 'is-low';
    } else if (quotaState === 'reset') {
      stateText = neko ? '猫粮已满血补齐 ✨' : '配额已重置 ✨';
      stateClass = 'is-reset';
    }
    const planSuffix = info.planLabel ? \` (\${info.planLabel})\` : '';
    const leftText = hasQuotaPct
      ? (neko ? \`剩余猫粮 \${info.quotaRemainingPct}%\${planSuffix}\` : \`剩余配额 \${info.quotaRemainingPct}%\${planSuffix}\`)
      : (info.ctxPct > 0
          ? (neko ? \`当前对话上下文 \${info.ctxPct}%\${planSuffix}\` : \`上下文占用 \${info.ctxPct}%\${planSuffix}\`)
          : (neko ? \`模型与配额总览\${planSuffix}\` : \`模型配额监控\${planSuffix}\`));

    let meter = usageRow.querySelector(':scope > .' + USAGE_METER_CLASS);
    if (!meter) {
      meter = document.createElement('div');
      meter.className = USAGE_METER_CLASS;
      meter.setAttribute('data-gk-mr-injected', '1');
      meter.innerHTML = '<div class="gk-mr-um-row"><span class="gk-mr-um-left"></span><span class="gk-mr-um-state"></span></div><div class="gk-mr-um-track"><div class="gk-mr-um-fill"></div></div>';
      usageRow.appendChild(meter);
      try { observer?.takeRecords?.(); } catch {}
    }
    setAttrIfChanged(meter, 'data-quota', quotaState);
    const leftEl = meter.querySelector('.gk-mr-um-left');
    const stateEl = meter.querySelector('.gk-mr-um-state');
    const fillEl = meter.querySelector('.gk-mr-um-fill');
    if (leftEl && leftEl.textContent !== leftText) leftEl.textContent = leftText;
    if (stateEl) {
      if (stateEl.textContent !== stateText) stateEl.textContent = stateText;
      stateEl.className = 'gk-mr-um-state' + (stateClass ? ' ' + stateClass : '');
    }
    if (fillEl) {
      const ratio = Math.max(0, Math.min(100, Number(fillWidth) || 0)) / 100;
      const tf = 'scaleX(' + ratio.toFixed(4) + ')';
      if (fillEl.style.transform !== tf) fillEl.style.transform = tf;
    }
  }

  function decorateMenuRow(item) {
    if (!item || isNonOptionMenuButton(item)) return;
    const tid = String(item.getAttribute?.('data-testid') || '');
    if (
      tid === 'model-selector-api-key-note' ||
      tid === 'model-selector-manage-api-key' ||
      tid === 'model-selector-upgrade-for-access' ||
      tid === 'model-selector-plan-footer' ||
      tid === 'model-quota-panel'
    ) return;
    const fullText = String(item.textContent || '').replace(/\\s+/g, ' ').trim();
    if (!fullText) return;

    if (tid === 'model-selector-view-usage' || /^(?:view usage|查看配额与用量|查看猫粮用量|查看用量|查看使用情况|用量统计|模型与配额|模型与用量)/i.test(fullText) || /\\bview usage\\b/i.test(fullText)) {
      setAttrIfChanged(item, 'data-gk-mr-usage-row', '1');
      ensureUsageMeter(item);
      return;
    }

    const rowLabel = extractNativeRowBaseName(item) || fullText;
    const family = tid === 'model-selector-orchestrator' ? 'orchestrator' : classifyModelFamily(rowLabel);
    const effort = extractNativeRowEffort(item, false);
    if (family || effort) {
      setAttrIfChanged(item, 'data-gk-mr-item', '1');
      setAttrIfChanged(item, 'data-gk-mr-family', family);
      setAttrIfChanged(item, 'data-gk-mr-effort', effort);
    }

    const isChecked =
      item.getAttribute('aria-checked') === 'true' ||
      item.getAttribute('aria-selected') === 'true' ||
      item.getAttribute('data-state') === 'checked' ||
      Boolean(item.querySelector('svg[class*="check" i], [data-testid*="check" i], path[d*="20 6 9 17 4 12"], path[d*="M5 13l4 4L19 7"]'));
    setAttrIfChanged(item, 'data-gk-mr-selected', isChecked ? '1' : '');

    const spans = item.querySelectorAll('span, div, p');
    for (const leaf of spans) {
      if (leaf.children.length > 0) continue;
      if (leaf.closest('.' + USAGE_METER_CLASS)) continue;
      const t = String(leaf.textContent || '').replace(/\\s+/g, ' ').trim();
      if (!t || t.length > 26) continue;
      const eff = classifyEffortLevel(t, true);
      if (eff) {
        setAttrIfChanged(leaf, 'data-gk-mr-effort-badge', eff);
        continue;
      }
      const tag = classifyModelStatusTag(t);
      if (tag) {
        setAttrIfChanged(leaf, 'data-gk-mr-tag', tag);
      }
    }
  }

  function scanModelMenusAndThinking() {
    if (stopped) return;
    const style = resolveStyle();
    const msRenderer = resolveModelSelectorRenderer();
    if (style === 'native' && (msRenderer === 'native' || msRenderer === 'custom-css')) return;

    const trigger = document.querySelector('[data-testid="model-selector-trigger"]');
    if (trigger) {
      const labelAttr = String(
        trigger.getAttribute?.('data-model-label') ||
        trigger.querySelector?.('[data-model-label]')?.getAttribute?.('data-model-label') ||
        ''
      ).trim();
      const tText = labelAttr || extractSpacedText(trigger) || String(trigger.textContent || '').replace(/\\s+/g, ' ').trim();
      const info = parseModelTriggerInfo(tText);
      lastTriggerInfo = info;
      setAttrIfChanged(trigger, 'data-gk-mr-family', info.family);
      setAttrIfChanged(trigger, 'data-gk-mr-effort', info.effort);
      if (style === 'native') {
        bindModelTriggerCaptureOnly(trigger);
        return;
      }
      const leaves = trigger.querySelectorAll('span, div');
      for (const leaf of leaves) {
        if (leaf.children.length > 0) continue;
        const lt = String(leaf.textContent || '').replace(/\\s+/g, ' ').trim();
        const isEffLeaf = Boolean(!info.isOrchestrator && classifyEffortLevel(lt, true));
        setAttrIfChanged(leaf, 'data-gk-mr-trigger-effort-leaf', isEffLeaf ? '1' : '');
      }
      ensureBottomReasoningTrigger(trigger, info);
      const composer = trigger.closest?.('.surface-composer-card, .surface-composer, #antigravity\\\\.agentSidePanelInputBox, form') || trigger.parentElement;
      syncLayoutResizeObserver(trigger, composer, resolveChatViewportEl(trigger, composer), resolveVisibleComposerDockEl());
      if (resolveAlwaysOn()) {
        syncAlwaysOnVisibility(trigger, false);
      } else if (sliderPopOpen) {
        renderParadigmPopoverContent(false);
      }
    } else if (resolveAlwaysOn() && sliderPopOpen) {
      // 离开聊天输入框页面时自动隐藏常驻推理条，避免孤零零浮在无输入框页面上
      closeSliderPopover();
    }

    if (switchingEffort) return;
    // 仅当检测到菜单节点增删、aria-expanded 变化或已有菜单展开时才扫描菜单，避免流式输出期间无效查询与回流
    const triggerExpanded = Boolean(
      trigger && (trigger.getAttribute('aria-expanded') === 'true' || trigger.getAttribute('data-state') === 'open')
    );
    const shouldScanMenus = pendingMenuScan || triggerExpanded || Boolean(document.querySelector('[data-gk-mr-menu]'));
    if (shouldScanMenus) {
      pendingMenuScan = false;
      const popSelector = triggerExpanded
        ? '[role="menu"], [role="listbox"], .agy-overlay, [data-radix-popper-content-wrapper] > *, [data-floating-ui-portal] > *'
        : '[role="menu"], [role="listbox"], [data-radix-popper-content-wrapper] > *, [data-floating-ui-portal] > *';
      const popCandidates = document.querySelectorAll(popSelector);
      const detectedMainMenus = [];
      const candidateList = [];
      for (const box of popCandidates) {
        if (!box || box.nodeType !== 1) continue;
        if (box.id === SLIDER_POP_ID || box.id === MODEL_POP_ID || box.closest('#gemineko-cdp-composer-dock, #gemineko-home-right-workshop, #gemineko-meme-picker-pop, #' + SLIDER_POP_ID + ', #' + MODEL_POP_ID)) continue;
        if (isHiddenOrClosedMenuEl(box)) continue;
        const rows = [...box.querySelectorAll('[role="menuitem"], [role="menuitemradio"], [role="option"], [data-radix-collection-item], [data-testid="model-selector-item"], [data-testid="model-selector-effort-group-row"], [data-testid="model-selector-orchestrator"], [data-testid="model-selector-effort-option"], [data-testid="model-selector-plan-locked-item"], button')]
          .filter((row) => !isNonOptionMenuButton(row) && belongsToMenuEl(row, box));
        if (rows.length < 1) continue;
        if (box.querySelector('[role="menu"], [role="listbox"]') && box.getAttribute('role') !== 'menu' && box.getAttribute('role') !== 'listbox') continue;
        let modelRowCount = 0;
        let effortRowCount = 0;
        let hasUsageRow = false;
        let hasApiKeyFooter = false;
        for (const r of rows) {
          const tid = String(r.getAttribute?.('data-testid') || '');
          const txt = String(r.textContent || '').replace(/\\s+/g, ' ').trim();
          if (tid === 'model-selector-manage-api-key' || tid === 'model-selector-api-key-note' || /manage api key|管理.*api\s*密钥/i.test(txt)) {
            hasApiKeyFooter = true;
            continue;
          }
          if (tid === 'model-selector-item' || tid === 'model-selector-effort-group-row' || tid === 'model-selector-orchestrator' || classifyModelFamily(extractNativeRowBaseName(r) || txt)) modelRowCount += 1;
          if (extractEffortSubmenuRowLevel(r)) {
            effortRowCount += 1;
          }
          if (tid === 'model-selector-view-usage' || /view usage|查看配额与用量|查看猫粮用量|查看用量|查看使用情况/i.test(txt)) hasUsageRow = true;
        }
        if (modelRowCount < 1 && !hasUsageRow && !hasApiKeyFooter && effortRowCount < 2) continue;
        const rect = box.getBoundingClientRect();
        if (rect.width < 120 || rect.height < 48) continue;
        if (modelRowCount >= 1 || hasUsageRow || hasApiKeyFooter) {
          candidateList.push({ box, rows, modelRowCount, effortRowCount, hasUsageRow, hasApiKeyFooter, rect });
        } else if (effortRowCount >= 2) {
          candidateList.push({ box, rows, modelRowCount, effortRowCount, hasUsageRow, hasApiKeyFooter, rect, isEffortOnly: true });
        }
      }

      candidateList.sort((a, b) => Number(b.hasUsageRow || b.hasApiKeyFooter) - Number(a.hasUsageRow || a.hasApiKeyFooter) || b.modelRowCount - a.modelRowCount || a.rect.left - b.rect.left);
      for (let i = 0; i < candidateList.length; i++) {
        const c = candidateList[i];
        const kind = !c.isEffortOnly && (c.hasUsageRow || c.hasApiKeyFooter || (i === 0 && c.modelRowCount >= 1)) ? 'main' : 'submenu';
        if (kind === 'submenu' && c.isEffortOnly && detectedMainMenus.length === 0) continue;
        setAttrIfChanged(c.box, 'data-gk-mr-menu', kind);
        if (kind === 'main') {
          detectedMainMenus.push(c.box);
          // 清理历史残留的菜单顶部抽卡条（样式选择已统一归并至「快切」与工坊）
          c.box.querySelectorAll(':scope > .gk-mr-gacha-bar').forEach((n) => n.remove());
        } else if (kind === 'submenu' && c.isEffortOnly && detectedMainMenus.length > 0) {
          // 被动学习：用户悬停打开某模型二级 Thinking effort 子菜单时，实时缓存该模型的真实档位列表
          const activeRow = detectedMainMenus[0].querySelector('[data-highlighted], [data-state="open"], [aria-expanded="true"]');
          if (activeRow) {
            const rowInfo = parseModelTriggerInfo(extractNativeRowBaseName(activeRow) || String(activeRow.textContent || ''));
            const rowKey = String(rowInfo.modelBaseName || '').toLowerCase();
            if (rowKey && !rowInfo.isOrchestrator) {
              const realLevels = [];
              for (const rr of c.rows) {
                const lv = extractEffortSubmenuRowLevel(rr);
                if (lv && !realLevels.includes(lv)) realLevels.push(lv);
              }
              if (realLevels.length >= 2) {
                realLevels.sort((a, b) => EFFORT_ORDER.indexOf(a) - EFFORT_ORDER.indexOf(b));
                modelEffortCache.set(rowKey, realLevels);
              }
            }
          }
        }
        for (const row of c.rows) decorateMenuRow(row);
      }

      if (detectedMainMenus.length > 0) {
        const tips = document.querySelectorAll('[role="tooltip"], [data-tooltip], [data-radix-popper-content-wrapper] > div:not([role="menu"]):not([data-gk-mr-menu])');
        for (const tip of tips) {
          if (!tip || tip.getAttribute('data-gk-mr-menu') || tip.id === SLIDER_POP_ID) continue;
          const txt = String(tip.textContent || '').trim();
          if (!/(?:offloads|executor|tokens|reasoning|thinking|quota|编排|执行|猫粮|推理|配额|用量|限额|思考|模型)/i.test(txt)) continue;
          const r = tip.getBoundingClientRect();
          if (r.width < 80 || r.width > 420 || r.height < 20 || r.height > 200) continue;
          setAttrIfChanged(tip, 'data-gk-mr-tooltip', '1');
        }
      }
    }

    const thoughtTriggers = document.querySelectorAll('[data-testid="thinking-collapsible-trigger"]');
    for (const btn of thoughtTriggers) {
      const t = String(btn.textContent || '').trim();
      const isLive = Boolean(
        btn.querySelector('[data-testid="status-loading-spinner"], [class*="animate-shimmer"]') ||
        /^(?:thinking|思考中|正在思考|猫脑运转|猫脑高速运转)/i.test(t)
      );
      setAttrIfChanged(btn, 'data-gk-mr-thinking-live', isLive ? '1' : '');
    }
  }

  function scheduleScan() {
    if (stopped) return;
    if (scanRaf) return;
    scanRaf = requestAnimationFrame(() => {
      scanRaf = null;
      try { scanModelMenusAndThinking(); } catch {}
    });
  }

  function onGlobalDocPointerDown(ev) {
    if (stopped || switchingEffort || harvestingModels) return;
    const t = ev.target;
    const inSliderOrPill = Boolean(t && typeof t.closest === 'function' && (t.closest('#' + SLIDER_POP_ID) || t.closest('#' + PILL_TRIGGER_ID)));
    const inModelOrTrigger = Boolean(t && typeof t.closest === 'function' && (t.closest('#' + MODEL_POP_ID) || t.closest('[data-testid="model-selector-trigger"]')));
    if (modelPopOpen && !inModelOrTrigger && !inSliderOrPill) {
      closeModelSelectorPopover();
    }
    if (!sliderPopOpen || resolveAlwaysOn()) return;
    if (inSliderOrPill || inModelOrTrigger) return;
    closeSliderPopover();
  }

  function onGlobalKeyDown(ev) {
    if (stopped || switchingEffort || harvestingModels) return;
    if (modelPopOpen && ev.key === 'Escape') {
      closeModelSelectorPopover();
      return;
    }
    if (!sliderPopOpen) return;
    if (ev.key === 'Escape') {
      if (!resolveAlwaysOn()) closeSliderPopover();
    } else if (!lastTriggerInfo.locked && !isNativeFallbackBypassActive() && (ev.key === 'ArrowRight' || ev.key === 'ArrowUp' || ev.key === 'ArrowLeft' || ev.key === 'ArrowDown')) {
      const activeEl = document.activeElement;
      const inOwn = Boolean(
        activeEl && typeof activeEl.closest === 'function' &&
        (activeEl.closest('#' + SLIDER_POP_ID) || activeEl.closest('#' + PILL_TRIGGER_ID))
      );
      const isEditable = Boolean(
        activeEl && (
          activeEl.tagName === 'INPUT' ||
          activeEl.tagName === 'TEXTAREA' ||
          activeEl.isContentEditable ||
          (typeof activeEl.closest === 'function' && activeEl.closest('[contenteditable="true"], [role="textbox"], .ProseMirror, .monaco-editor'))
        )
      );
      // 严禁抢占输入框/代码编辑器方向键；常驻模式下仅当焦点位于推理控件自身时响应方向键
      if (isEditable || (resolveAlwaysOn() && !inOwn)) return;
      ev.preventDefault();
      const levels = getAvailableLevelsForModel(lastTriggerInfo);
      const cur = previewEffort || lastTriggerInfo.effort || 'medium';
      const delta = (ev.key === 'ArrowRight' || ev.key === 'ArrowUp') ? 1 : -1;
      const next = stepEffortLevel(levels, cur, delta);
      if (next !== cur) handleEffortSelection(next, document.getElementById(SLIDER_POP_ID));
    }
  }

  function onWindowResizeOrScroll() {
    if (stopped) return;
    invalidateGeomCache();
    if (sliderPopOpen) positionSliderPopover(true);
    if (modelPopOpen) positionModelSelectorPopover();
  }

  function applyConfig(nextCfg) {
    const prevAlwaysOn = resolveAlwaysOn();
    clearNativeFallbackBypass();
    if (nextCfg && typeof nextCfg === 'object') {
      const incoming = nextCfg.modelReasoningStyle;
      // 仅当服务端显式携带新时代合法样式时写入本地同步，防止旧 Sidecar 空值或旧别名覆盖用户刚刚在快切选的新形态
      if (incoming && VALID_STYLES.has(incoming) && !LEGACY_MODEL_STYLE_ALIASES[incoming]) {
        const local = readLocalStylePref();
        if (!local || nextCfg.__fromQuickSwitch || nextCfg.__explicitModelStyle || incoming === local) {
          writeLocalStylePref(incoming);
        }
      }
      const mergedNext = { ...nextCfg };
      if (typeof mergedNext.modelReasoningAlwaysOn === 'boolean') {
        const inLocalWriteGuard = Date.now() < alwaysOnLocalWriteUntil && !mergedNext.__fromQuickSwitch && !mergedNext.__explicitAlwaysOn;
        if (inLocalWriteGuard && typeof cfg.modelReasoningAlwaysOn === 'boolean' && mergedNext.modelReasoningAlwaysOn !== cfg.modelReasoningAlwaysOn) {
          mergedNext.modelReasoningAlwaysOn = cfg.modelReasoningAlwaysOn;
        } else {
          if (mergedNext.__fromQuickSwitch || mergedNext.__explicitAlwaysOn) {
            alwaysOnLocalWriteUntil = Date.now() + 1600;
          }
          writeLocalAlwaysOnPref(mergedNext.modelReasoningAlwaysOn);
        }
      }
      cfg = { ...cfg, ...mergedNext };
    }
    const nextAlwaysOn = resolveAlwaysOn();
    applyStyleAttr();
    syncColorScheme(false);
    if (modelPopOpen) {
      const msR = resolveModelSelectorRenderer();
      if (msR === 'native' || msR === 'custom-css') {
        closeModelSelectorPopover();
      } else {
        renderModelSelectorContent();
        positionModelSelectorPopover();
      }
    }
    if (!prevAlwaysOn && nextAlwaysOn) {
      syncAlwaysOnVisibility(document.querySelector('[data-testid="model-selector-trigger"]'), true);
    } else if (prevAlwaysOn && !nextAlwaysOn && sliderPopOpen) {
      closeSliderPopover();
    }
    pendingMenuScan = true;
    invalidateGeomCache();
    scheduleScan();
  }

  function start() {
    // 强制先清理任何旧热重载残留 DOM / 老彩钻 <style>，保证 100% 加载最新双态星图与新形态
    clearDecorations();
    currentScheme = resolveColorScheme();
    applyStyleAttr();
    syncColorScheme(false);
    scheduleScan();
    document.addEventListener('pointerdown', onGlobalDocPointerDown, true);
    window.addEventListener('keydown', onGlobalKeyDown, true);
    window.addEventListener('resize', onWindowResizeOrScroll);
    if (typeof MutationObserver === 'function') {
      schemeObserver = new MutationObserver(() => {
        if (stopped) return;
        syncColorScheme(false);
      });
      if (document.documentElement) {
        try {
          schemeObserver.observe(document.documentElement, {
            attributes: true,
            attributeFilter: ['data-gk-scheme', 'data-gk-theme', 'data-theme', 'class', 'style'],
          });
        } catch {}
      }
      if (document.body) {
        try {
          schemeObserver.observe(document.body, {
            attributes: true,
            attributeFilter: ['data-theme', 'class'],
          });
        } catch {}
      }
    }
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      try {
        schemeMedia = window.matchMedia('(prefers-color-scheme: dark)');
        onSchemeMediaChange = () => {
          if (!stopped) syncColorScheme(false);
        };
        if (typeof schemeMedia?.addEventListener === 'function') {
          schemeMedia.addEventListener('change', onSchemeMediaChange);
        } else if (typeof schemeMedia?.addListener === 'function') {
          schemeMedia.addListener(onSchemeMediaChange);
        }
      } catch {}
    }
    if (typeof MutationObserver === 'function' && document.body) {
      const OWN_MR_SEL = '.' + USAGE_METER_CLASS + ', #' + PILL_TRIGGER_ID + ', #' + SLIDER_POP_ID + ', #' + MODEL_POP_ID + ', .gk-mr-gacha-bar, .gk-mt-wave, .gk-rn-wave, [data-gk-mr-injected="1"]';
      const isOwnMrNode = (n) => {
        if (!n || n.nodeType !== 1) return false;
        if (typeof n.matches === 'function' && n.matches(OWN_MR_SEL)) return true;
        if (typeof n.closest === 'function' && n.closest(OWN_MR_SEL)) return true;
        return n.getAttribute?.('data-gk-mr-injected') === '1';
      };
      const MENU_NODE_SEL = '[role="menu"], [role="listbox"], .agy-overlay, [data-radix-popper-content-wrapper], [data-floating-ui-portal], [data-base-ui-portal]';
      const STREAM_TEXT_SCOPE_SEL = '[data-testid="planner-response-text"], [data-testid="agent-response"]';
      const isMenuRelatedNode = (n) => {
        if (!n || n.nodeType !== 1) return false;
        if (typeof n.matches === 'function' && n.matches(MENU_NODE_SEL)) return true;
        if (typeof n.querySelector === 'function' && n.querySelector('[role="menu"], [role="listbox"]')) return true;
        return false;
      };
      observer = new MutationObserver((mutations) => {
        if (stopped || isBothNativeMode()) return;
        let hasAttrChange = false;
        let hasMenuMutation = false;
        let allOwn = true;
        const targetScopeCache = new Map();
        const getTargetFlags = (node) => {
          if (!node) return { isOwn: false, inStreamText: false };
          let hit = targetScopeCache.get(node);
          if (!hit) {
            const hasClosest = typeof node.closest === 'function';
            hit = {
              isOwn: Boolean(hasClosest && node.closest(OWN_MR_SEL)),
              inStreamText: Boolean(hasClosest && node.closest(STREAM_TEXT_SCOPE_SEL)),
            };
            targetScopeCache.set(node, hit);
          }
          return hit;
        };
        for (let i = 0; i < mutations.length; i += 1) {
          const m = mutations[i];
          if (!m) continue;
          const node = m.target?.nodeType === 1 ? m.target : m.target?.parentElement;
          const flags = getTargetFlags(node);
          if (flags.isOwn) continue;
          if (m.type === 'childList') {
            const changed = [...(m.addedNodes || []), ...(m.removedNodes || [])].filter((n) => n && n.nodeType === 1);
            if (changed.length > 0 && changed.every(isOwnMrNode)) continue;
            const hasMenu = changed.some(isMenuRelatedNode);
            if (flags.inStreamText && !hasMenu) continue;
            allOwn = false;
            if (!hasMenuMutation && hasMenu) {
              hasMenuMutation = true;
            }
          } else {
            if (flags.inStreamText && m.type !== 'attributes') continue;
            allOwn = false;
            if (m.type === 'attributes') {
              hasAttrChange = true;
              if (m.attributeName === 'aria-expanded' || m.attributeName === 'data-state') {
                hasMenuMutation = true;
              }
            }
          }
        }
        if (allOwn) return;
        if (hasMenuMutation) pendingMenuScan = true;
        if (scanTimer) return;
        const isStreaming = Boolean(
          ctx.getActivity?.()?.active ||
          document.querySelector('[data-testid="input-cancel-button"], [data-testid="stop-button"]')
        );
        const delayMs = hasMenuMutation ? 45 : (isStreaming ? 250 : (hasAttrChange ? 60 : 140));
        scanTimer = setTimeout(() => {
          scanTimer = null;
          scheduleScan();
        }, delayMs);
      });
      observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-expanded', 'aria-checked', 'data-state'] });
    }
  }

  function unmount() {
    stopped = true;
    switchingEffort = false;
    harvestingModels = false;
    nativeMenuBusy = false;
    document.removeEventListener('pointerdown', onGlobalDocPointerDown, true);
    window.removeEventListener('keydown', onGlobalKeyDown, true);
    window.removeEventListener('resize', onWindowResizeOrScroll);
    if (observer) { observer.disconnect(); observer = null; }
    if (schemeObserver) { schemeObserver.disconnect(); schemeObserver = null; }
    if (schemeMedia && onSchemeMediaChange) {
      try {
        if (typeof schemeMedia.removeEventListener === 'function') {
          schemeMedia.removeEventListener('change', onSchemeMediaChange);
        } else if (typeof schemeMedia.removeListener === 'function') {
          schemeMedia.removeListener(onSchemeMediaChange);
        }
      } catch {}
    }
    schemeMedia = null;
    onSchemeMediaChange = null;
    if (layoutRo) { layoutRo.disconnect(); layoutRo = null; }
    if (layoutRoRaf) { cancelAnimationFrame(layoutRoRaf); layoutRoRaf = 0; }
    roObservedTrigger = null;
    roObservedConv = null;
    roObservedComp = null;
    roObservedDock = null;
    cachedGeom = {
      triggerEl: null,
      composerEl: null,
      convEl: null,
      dockEl: null,
      pillEl: null,
      compRect: null,
      convRect: null,
      dockRect: null,
      pillRect: null,
      popW: 272,
      popH: 128,
      vw: 1280,
      vh: 800,
    };
    geomCacheDirty = true;
    if (scanRaf) { cancelAnimationFrame(scanRaf); scanRaf = null; }
    if (scanTimer) { clearTimeout(scanTimer); scanTimer = null; }
    if (gachaToastTimer) { clearTimeout(gachaToastTimer); gachaToastTimer = null; }
    if (hoverCloseTimer) { clearTimeout(hoverCloseTimer); hoverCloseTimer = null; }
    if (wheelAutoCloseTimer) { clearTimeout(wheelAutoCloseTimer); wheelAutoCloseTimer = null; }
    if (silentSwitchFuse) { clearTimeout(silentSwitchFuse); silentSwitchFuse = null; }
    clearDecorations();
  }

  start();

  return {
    applyConfig,
    refresh: scheduleScan,
    reposition: () => { if (!stopped && sliderPopOpen) positionSliderPopover(false); },
    rollStyle: () => persistModelStyle(pickNextGachaModelStyle(resolveStyle()), true),
    openSlider: openSliderPopover,
    closeSlider: closeSliderPopover,
    openModelSelector: openModelSelectorPopover,
    closeModelSelector: closeModelSelectorPopover,
    getModelSelectorRenderer: resolveModelSelectorRenderer,
    getStyle: resolveStyle,
    getScheme: resolveColorScheme,
    syncScheme: () => syncColorScheme(true),
    isAlwaysOn: resolveAlwaysOn,
    setAlwaysOn: persistAlwaysOn,
    findOpenMenus,
    findOpenModelMenus,
    applyEffortViaNativeMenu,
    applyModelAndEffortViaNativeMenu,
    harvestNativeModelCatalog,
    unmount,
  };
}
`;
}
