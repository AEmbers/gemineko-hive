/**
 * @file Gemineko Hive v1.0.0 原生宿主主题配置中心、调色板注册表与壁纸路径安全校验。
 * 零外部依赖，负责：
 * 1. 4 套耐看基底配色预设 + 5 位哈基米角色动态强调色调色板；
 * 2. 严格白名单配置清洗与默认值合并；
 * 3. 壁纸路径白名单校验（拦截 UNC、设备路径、目录穿越与敏感凭据目录）；
 * 4. 原子化持久化配置存储。
 */

import { existsSync, mkdirSync, readFileSync, realpathSync, renameSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  ACHIEVEMENT_PRESETS,
  ACHIEVEMENT_SKINS,
  ACHIEVEMENT_WALLPAPERS,
  ALLOWED_ACHIEVEMENT_IDS,
} from './achievement-catalog.mjs';
import { sanitizeThemePack } from './theme-store.mjs';
import {
  ATMOSPHERE_PACK_TO_PRESET,
  CHARACTER_SKIN_ID_TO_PACK,
  CHARACTER_SKIN_PACK_TO_ID,
  normalizeTelemetryDeckPackId,
  PRESET_TO_ATMOSPHERE_PACK,
  WALLPAPER_MODE_TO_PACK,
  WALLPAPER_PACK_TO_MODE,
} from './widget-store.mjs';

export const ALLOWED_PRESETS = new Set([
  'auto',
  'nebula-day',
  'cream-paper',
  'starry-nest',
  'carbon-obsidian',
  ...Object.keys(ACHIEVEMENT_PRESETS),
]);

export const ALLOWED_ACCENT_MODES = new Set([
  'follow-role',
  'neon',
  'hydrogen',
  'carbon',
  'claude',
  'gpt',
  'off',
]);

export const ALLOWED_MOTION_LEVELS = new Set(['standard', 'subtle', 'off']);
export const ALLOWED_SPINNER_STYLES = new Set(['role-motif', 'paw-bounce', 'prism-dots', 'native']);
export const ALLOWED_NAVIGATOR_STYLES = new Set(['prism-capsule', 'star-motif', 'subtle-tint', 'native']);
export const ALLOWED_MODEL_REASONING_STYLES = new Set([
  'constellation',
  'astrolabe-arc',
  'gravity-core',
  'crystal-array',
  'native',
]);
const LEGACY_MODEL_REASONING_STYLE_MAP = {
  'neko-astral': 'constellation',
  'crystal-glass': 'gravity-core',
  'tactical-card': 'crystal-array',
  'horology-vernier': 'crystal-array',
};
export const ALLOWED_CORNER_RADIUS = new Set(['compact', 'soft', 'round']);
export const ALLOWED_THEME_INTENSITIES = new Set(['optical-neko', 'vivid', 'minimal']);
export const ALLOWED_LIGHT_CRYSTAL_STYLES = new Set(['liquid', 'prism', 'depth', 'off']);
export const ALLOWED_WATERMARK_ROLES = new Set([
  'follow-role',
  'neon',
  'hydrogen',
  'carbon',
  'claude',
  'gpt',
  'custom',
]);
export const ALLOWED_I18N_MODES = new Set(['auto', 'neko-zh', 'zh', 'off']);
export const ALLOWED_I18N_AUTO_STYLES = new Set(['neko-zh', 'zh']);
export const ALLOWED_SPRITE_QUALITIES = new Set(['384', '512', '1024']);
export const ALLOWED_DOCK_SIDES = new Set(['left', 'right']);

/**
 * 首页沉睡水晶哈基米「跨版本拯救物语」5 章连载注册表。
 * 随插件版本更新逐章推进，直到第 5 章破壳而出、重获新生。
 */
export const CRYSTAL_STORY_CURRENT_CHAPTER = 1;
export const CRYSTAL_STORY_CHAPTERS = [
  {
    chapter: 1,
    id: 'ch1-whisper',
    title: '第 1 章 · 晶中梦呓',
    status: 'unlocked',
    unlockedInVersion: '0.8.2',
    requiredClicks: 10,
    bubbleText: '主人，喵喵在睡觉呀',
    rattleAudio: 'crystal-rattle.mp3',
    voiceAudio: 'crystal-ch1-help.mp3',
    voiceAudios: ['crystal-ch1-help.mp3', 'crystal-ch1-sleep-pout.mp3'],
    teaser: '连点 10 次惊动封眠的水晶，听见里面传出的困倦梦呓……',
  },
  {
    chapter: 2,
    id: 'ch2-fissure',
    title: '第 2 章 · 初绽裂纹',
    status: 'upcoming',
    unlockedInVersion: '0.8.x',
    requiredClicks: 10,
    bubbleText: '再靠近一点点……水晶好像裂开一丝缝隙了！',
    rattleAudio: 'crystal-rattle.mp3',
    voiceAudio: '',
    teaser: '下个版本更新开启：棱镜表面浮现第一道星芒裂痕与喘息声',
  },
  {
    chapter: 3,
    id: 'ch3-touch',
    title: '第 3 章 · 掌心星光',
    status: 'upcoming',
    unlockedInVersion: '0.9.x',
    requiredClicks: 10,
    bubbleText: '抓到主人的指尖了……再等等我呀！',
    rattleAudio: 'crystal-rattle.mp3',
    voiceAudio: '',
    teaser: '后续版本预告：沉睡中的哈基米隔着晶壁与指尖产生光晕共鸣',
  },
  {
    chapter: 4,
    id: 'ch4-resonance',
    title: '第 4 章 · 棱镜共鸣',
    status: 'upcoming',
    unlockedInVersion: '0.9.x',
    requiredClicks: 10,
    bubbleText: '大家的力量正在聚拢……封印要松动啦！',
    rattleAudio: 'crystal-rattle.mp3',
    voiceAudio: '',
    teaser: '后续版本预告：五角色星轨唤醒共振，虹光贯通整颗水晶',
  },
  {
    chapter: 5,
    id: 'ch5-rebirth',
    title: '第 5 章 · 破壳新生',
    status: 'upcoming',
    unlockedInVersion: '1.0.0',
    requiredClicks: 10,
    bubbleText: '主人！我终于从水晶里出来啦——以后请多指教喵！',
    rattleAudio: 'crystal-rattle.mp3',
    voiceAudio: '',
    teaser: '终章预告：水晶破壳碎裂飞散，全新自由态哈基米降临首页舞台',
  },
];

/** 12 枚公开控件专属哈基米热梗彩蛋与 1 枚无提示隐藏彩蛋 */
export const EASTER_EGG_CATALOG = [
  {
    id: 'dock-spinosaurus',
    scope: 'host',
    widget: '输入栏小猫挂件',
    title: '脊背龙形态·极怒哈气',
    meme: '脊背龙形态 / 极怒哈气',
    gesture: '双击输入栏小猫立绘',
    hint: '对着输入框边的小猫连点两下试试，当心炸毛…',
  },
  {
    id: 'emblem-crystal-rescue',
    scope: 'host',
    secret: true,
    widget: '首页星钻',
    title: '晶中微语',
    meme: '隐藏彩蛋',
    gesture: '',
    hint: '',
  },
  {
    id: 'stage-mambo-choir',
    scope: 'host',
    widget: '首页 5 角色迎宾舞台',
    title: '哈基米曼波大合唱',
    meme: '哈基米曼波 / 阿西嘎',
    gesture: '6 秒内连点 ≥3 位角色或双击舞台横幅',
    hint: '依次点亮首页舞台上的哈基米们，或双击舞台横幅…',
  },
  {
    id: 'watermark-maodie',
    scope: 'host',
    widget: '右下角角色水印',
    title: '圆头耄耋·博古架降临',
    meme: '圆头耄耋',
    gesture: '双击对话区右下角水印位置',
    hint: '在对话区右下角半透明水印处空白位置双击…',
  },
  {
    id: 'outline-liquid-cat',
    scope: 'host',
    widget: '左侧对话轮次导航栏',
    title: '液体猫·果冻拉长回弹',
    meme: '液体猫',
    gesture: '双击左侧对话轮次导航栏',
    hint: '在对话区左侧轮次导航圆点条上双击…',
  },
  {
    id: 'ask-claw-lottery',
    scope: 'host',
    widget: '提问选择思考舞台',
    title: '哈基米抓阄·猫爪拍板',
    meme: '抓阄占卜',
    gesture: '点击沉思小猫或思考气泡',
    hint: '遇到多选提问时，点一下左边沉思的小猫或选项气泡…',
  },
  {
    id: 'code-knead-stamp',
    scope: 'host',
    widget: '长代码块吸顶折叠条',
    title: '哈基米踩奶质检·盖章',
    meme: '踩奶质检',
    gesture: '双击吸顶条左侧代码行数标题',
    hint: '双击超长代码块吸顶条左侧的代码行数标题…',
  },
  {
    id: 'minibar-cyber-rave',
    scope: 'host',
    widget: '主题与汉化快切浮层',
    title: '哈基米私人电音霓虹秀',
    meme: '哈基米私人音乐 / 阿西嘎',
    gesture: '2 秒内连点快切面板顶部标题 3 次',
    hint: '打开快切面板后，连点顶部标题三次…',
  },
  {
    id: 'ctx-dingdong-box',
    scope: 'host',
    widget: '玻璃右键菜单',
    title: '叮咚鸡·哈基米运势盲盒',
    meme: '叮咚鸡运势签',
    gesture: '点击右键菜单底部神秘彩蛋行或 Alt+右键',
    hint: '呼出猫窝右键菜单，留意最底部藏着的神秘彩蛋行…',
  },
  {
    id: 'meme-chubby-pop',
    scope: 'host',
    widget: '内联贴纸与行内小猫',
    title: '胖宝宝充气膨胀',
    meme: '胖宝宝爆小鱼干',
    gesture: '连点聊天气泡内联贴纸或活跃行内小猫',
    hint: '连续点击对话里的猫娘内联贴纸或活跃行内小猫…',
  },
  {
    id: 'sidecar-zoomies',
    scope: 'sidecar',
    widget: '侧栏实时状态横幅',
    title: '凌晨三点·哈基米跑酷',
    meme: '凌晨三点跑酷',
    gesture: '双击侧栏顶部实时小猫头像',
    hint: '在基米窝侧栏顶部实时横幅中双击那只小猫头像…',
  },
  {
    id: 'sidecar-dried-fish',
    scope: 'sidecar',
    widget: 'Swarm 猫窝/消息头像',
    title: '投喂小鱼干·全窝围观',
    meme: '小鱼干全窝围观',
    gesture: '双击猫窝或消息板任意成员头像',
    hint: '双击基米窝消息板或猫窝图谱里的任意成员头像…',
  },
  {
    id: 'workshop-alchemy',
    scope: 'sidecar',
    widget: '主题商店与精细工坊',
    title: '哈基米炼丹盲盒试妆',
    meme: '炼丹盲盒试妆',
    gesture: '双击精细工坊顶部引擎大标题',
    hint: '在精细工坊里双击顶部的引擎大标题…',
  },
];

export const PUBLIC_EASTER_EGG_CATALOG = EASTER_EGG_CATALOG.filter((e) => !e.secret);
export const PUBLIC_EASTER_EGG_IDS = new Set(PUBLIC_EASTER_EGG_CATALOG.map((e) => e.id));
export const ALLOWED_EASTER_EGG_IDS = new Set(EASTER_EGG_CATALOG.map((e) => e.id));
export const ALLOWED_WALLPAPER_MODES = new Set([
  'off',
  'builtin-starry',
  'builtin-aurora',
  ...Object.keys(ACHIEVEMENT_WALLPAPERS),
  'custom',
]);
export const ALLOWED_VOICE_SKINS = new Set([...Object.keys(ACHIEVEMENT_SKINS), 'custom']);
export const ALLOWED_VOICE_ROLES = new Set(['neon', 'hydrogen', 'helium', 'carbon', 'claude', 'gpt']);
export const ALLOWED_STARTUP_STYLES = new Set(['starlight-sketch', 'custom-video']);

export const WALLPAPER_MIME_MAP = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.avif': 'image/avif',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
};

export const STARTUP_VIDEO_MIME_MAP = {
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
  '.m4v': 'video/mp4',
};

/** 严格对应 5 位角色三视图配色的动态强调色、星云极光光带与二次元视觉母题 */
export const ROLE_PALETTES = {
  neon: {
    id: 'neon',
    label: 'Neon · 炫彩哈基米',
    motif: 'prism-star',
    crestTitle: 'NEON · GEMINEKO',
    primary: '#3B82F6',
    accent2: '#EC4899',
    accent3: '#22D3EE',
    aurora1: 'rgba(59, 130, 246, 0.28)',
    aurora2: 'rgba(236, 72, 153, 0.22)',
    aurora3: 'rgba(34, 211, 238, 0.18)',
    tintLight: 'rgba(59, 130, 246, 0.09)',
    tintDark: 'rgba(59, 130, 246, 0.16)',
    patternInkLight: 'rgba(59, 130, 246, 0.145)',
    patternInkDark: 'rgba(96, 165, 250, 0.185)',
    earGlow: 'rgba(236, 72, 153, 0.44)',
    sparkColor: '#60A5FA',
    glow: 'rgba(59,130,246,0.38)',
    gradient: 'linear-gradient(120deg,#3b82f6,#a855f7,#ec4899,#22d3ee)',
  },
  hydrogen: {
    id: 'hydrogen',
    label: 'Hydrogen · 原教旨 Gemini 本体',
    motif: 'lavender-nebula',
    crestTitle: 'HYDROGEN · GEMINI',
    primary: '#8B5CF6',
    accent2: '#F472B6',
    accent3: '#FBBF24',
    aurora1: 'rgba(139, 92, 246, 0.28)',
    aurora2: 'rgba(244, 114, 182, 0.22)',
    aurora3: 'rgba(251, 191, 36, 0.16)',
    tintLight: 'rgba(139, 92, 246, 0.09)',
    tintDark: 'rgba(139, 92, 246, 0.16)',
    patternInkLight: 'rgba(139, 92, 246, 0.145)',
    patternInkDark: 'rgba(196, 181, 253, 0.185)',
    earGlow: 'rgba(244, 114, 182, 0.42)',
    sparkColor: '#A78BFA',
    glow: 'rgba(139,92,246,0.36)',
    gradient: 'linear-gradient(120deg,#60a5fa,#a78bfa,#f472b6,#fbbf24)',
  },
  helium: {
    id: 'helium',
    label: 'Helium · 轻盈氦基米',
    motif: 'helium-orbital',
    crestTitle: 'HELIUM · NOBLE NEKO',
    primary: '#22D3EE',
    accent2: '#A78BFA',
    accent3: '#67E8F9',
    aurora1: 'rgba(34, 211, 238, 0.28)',
    aurora2: 'rgba(167, 139, 250, 0.22)',
    aurora3: 'rgba(103, 232, 249, 0.16)',
    tintLight: 'rgba(34, 211, 238, 0.085)',
    tintDark: 'rgba(34, 211, 238, 0.155)',
    patternInkLight: 'rgba(8, 145, 178, 0.145)',
    patternInkDark: 'rgba(103, 232, 249, 0.185)',
    earGlow: 'rgba(167, 139, 250, 0.42)',
    sparkColor: '#22D3EE',
    glow: 'rgba(34,211,238,0.36)',
    gradient: 'linear-gradient(120deg,#22d3ee,#67e8f9,#a78bfa,#c4b5fd)',
  },
  carbon: {
    id: 'carbon',
    label: 'Carbon · 五彩斑斓的黑',
    motif: 'graphene-hex',
    crestTitle: 'CARBON · GRAPHENE',
    primary: '#6366F1',
    accent2: '#F43F5E',
    accent3: '#F59E0B',
    aurora1: 'rgba(99, 102, 241, 0.30)',
    aurora2: 'rgba(244, 63, 94, 0.21)',
    aurora3: 'rgba(245, 158, 11, 0.17)',
    tintLight: 'rgba(99, 102, 241, 0.095)',
    tintDark: 'rgba(99, 102, 241, 0.18)',
    patternInkLight: 'rgba(79, 70, 229, 0.145)',
    patternInkDark: 'rgba(129, 140, 248, 0.195)',
    earGlow: 'rgba(244, 63, 94, 0.42)',
    sparkColor: '#818CF8',
    glow: 'rgba(99,102,241,0.38)',
    gradient: 'linear-gradient(120deg,#1e1b4b,#6366f1,#ec4899,#f59e0b)',
  },
  claude: {
    id: 'claude',
    label: 'Claude · 橘发大小姐',
    motif: 'cream-lace',
    crestTitle: 'CLAUDE · MAID',
    primary: '#F97316',
    accent2: '#FBBF24',
    accent3: '#FB7185',
    aurora1: 'rgba(249, 115, 22, 0.26)',
    aurora2: 'rgba(251, 191, 36, 0.20)',
    aurora3: 'rgba(251, 113, 133, 0.16)',
    tintLight: 'rgba(249, 115, 22, 0.085)',
    tintDark: 'rgba(249, 115, 22, 0.155)',
    patternInkLight: 'rgba(217, 95, 32, 0.145)',
    patternInkDark: 'rgba(251, 146, 60, 0.18)',
    earGlow: 'rgba(251, 191, 36, 0.42)',
    sparkColor: '#FB923C',
    glow: 'rgba(249,115,22,0.36)',
    gradient: 'linear-gradient(120deg,#ea580c,#f97316,#fbbf24,#fde68a)',
  },
  gpt: {
    id: 'gpt',
    label: 'GPT · 白紫小龙娘',
    motif: 'dragon-scale',
    crestTitle: 'GPT · SOL DRAGON',
    primary: '#A855F7',
    accent2: '#C4B5FD',
    accent3: '#818CF8',
    aurora1: 'rgba(168, 85, 247, 0.27)',
    aurora2: 'rgba(196, 181, 253, 0.21)',
    aurora3: 'rgba(129, 140, 248, 0.17)',
    tintLight: 'rgba(168, 85, 247, 0.09)',
    tintDark: 'rgba(168, 85, 247, 0.16)',
    patternInkLight: 'rgba(147, 51, 234, 0.145)',
    patternInkDark: 'rgba(216, 180, 254, 0.185)',
    earGlow: 'rgba(196, 181, 253, 0.46)',
    sparkColor: '#C084FC',
    glow: 'rgba(168,85,247,0.36)',
    gradient: 'linear-gradient(120deg,#c4b5fd,#a855f7,#818cf8)',
  },
};

/** 4 套 5 级光学玻璃表面主题（拉开侧栏 / 画布 / 卡片 / 浮层层次，绝不与官方纯白撞脸） */
export const THEME_PRESETS = {
  'nebula-day': {
    id: 'nebula-day',
    name: '星云冷白',
    scheme: 'light',
    badge: '冷调星云光学浅色',
    swatches: ['#D7E0F6', '#EBF0FC', '#FFFFFF', '#6366F1'],
    vars: {
      '--background': '#EBF0FC',
      '--body-background': '#EBF0FC',
      '--foreground': '#131628',
      '--sidebar': '#D7E0F6',
      '--sidebar-secondary': 'rgba(79, 70, 229, 0.14)',
      '--sidebar-muted': 'rgba(59, 74, 148, 0.085)',
      '--content': '#EBF0FC',
      '--card': '#FCFDFF',
      '--card-border': 'rgba(79, 70, 229, 0.22)',
      '--card-edge': 'rgba(79, 70, 229, 0.18)',
      '--border': 'rgba(49, 64, 130, 0.16)',
      '--shell': '#EBF0FC',
      '--shell-canvas': '#D7E0F6',
      '--glass': 'rgba(248, 250, 255, 0.90)',
      '--glass-border': 'rgba(99, 102, 241, 0.28)',
      '--glass-highlight': 'rgba(255, 255, 255, 0.98)',
      '--glass-shadow': '0 16px 38px -10px rgba(30, 41, 95, 0.20), 0 3px 10px -2px rgba(79, 70, 229, 0.12)',
      '--nux-chip-shadow': '0 4px 14px -4px rgba(30, 41, 90, 0.16), 0 1px 2px rgba(30, 41, 90, 0.08)',
      '--onyx-frame': '#D7E0F6',
      '--onyx-well': '#DFE7F9',
      '--onyx-raised': '#FFFFFF',
      '--onyx-selected': '#F7F9FF',
      '--onyx-key': '#F2F5FE',
      '--secondary': '#DFE6F8',
      '--secondary-foreground': '#2D3656',
      '--muted': '#E4EAF9',
      '--muted-foreground': '#4D587B',
      '--placeholder': '#6A7599',
      '--primary-foreground': '#FFFFFF',
      '--link': '#4338CA',
      '--home-glow': 'rgba(99, 102, 241, 0.22)',
      '--scrim': 'rgba(19, 22, 40, 0.34)',
      '--editor-selection-background': 'rgba(99, 102, 241, 0.26)',
      '--editor-comment-selection-background': 'rgba(99, 102, 241, 0.16)',
      '--editor-code-block-background': '#E2E9FA',
      '--gk-tonal-0': '#CFD9F2',
      '--gk-tonal-1': '#EBF0FC',
      '--gk-tonal-2': '#FCFDFF',
      '--gk-tonal-3': '#E2E9FA',
      '--gk-tonal-4': '#FFFFFF',
      '--gk-specular': 'rgba(255, 255, 255, 0.98)',
      '--gk-surface-sheen': 'linear-gradient(175deg, rgba(255,255,255,0.96), rgba(226,234,255,0.68))',
      '--gk-composer-bg': 'rgba(250, 252, 255, 0.93)',
      '--gk-composer-shadow': '0 16px 36px -10px rgba(30, 41, 95, 0.19), 0 3px 10px -2px rgba(79, 70, 229, 0.12), inset 0 1px 0 rgba(255,255,255,0.98)',
      '--gk-bubble-bg': 'rgba(222, 232, 255, 0.92)',
      '--gk-popover-bg': 'rgba(247, 249, 255, 0.93)',
      '--gk-pattern-ink': 'rgba(79, 70, 229, 0.145)',
      '--gk-scroll-thumb': 'rgba(79, 70, 229, 0.28)',
      '--gk-scroll-thumb-hover': 'rgba(79, 70, 229, 0.50)',
      '--vscode-editor-background': '#EBF0FC',
      '--vscode-sideBar-background': '#D7E0F6',
      '--vscode-panel-background': '#EBF0FC',
      '--sdk-color-surface': '#FCFDFF',
      '--sdk-color-canvas': '#CFD9F2',
      '--sdk-sidebar-bg': '#D7E0F6',
    },
  },
  'cream-paper': {
    id: 'cream-paper',
    name: '奶油暖纸',
    scheme: 'light',
    badge: '暖奶油光学纸感',
    swatches: ['#E2D6C3', '#F5EDE1', '#FFFDF8', '#EA580C'],
    vars: {
      '--background': '#F5EDE1',
      '--body-background': '#F5EDE1',
      '--foreground': '#231C16',
      '--sidebar': '#E2D6C3',
      '--sidebar-secondary': 'rgba(217, 95, 32, 0.14)',
      '--sidebar-muted': 'rgba(138, 75, 28, 0.08)',
      '--content': '#F5EDE1',
      '--card': '#FFFDF8',
      '--card-border': 'rgba(180, 108, 52, 0.24)',
      '--card-edge': 'rgba(180, 108, 52, 0.19)',
      '--border': 'rgba(68, 46, 26, 0.15)',
      '--shell': '#F5EDE1',
      '--shell-canvas': '#E2D6C3',
      '--glass': 'rgba(255, 251, 244, 0.91)',
      '--glass-border': 'rgba(217, 95, 32, 0.28)',
      '--glass-highlight': 'rgba(255, 255, 255, 0.98)',
      '--glass-shadow': '0 16px 38px -10px rgba(68, 52, 32, 0.18), 0 3px 10px -2px rgba(194, 89, 52, 0.10)',
      '--nux-chip-shadow': '0 4px 12px -4px rgba(68, 52, 32, 0.16), 0 1px 2px rgba(68, 52, 32, 0.07)',
      '--onyx-frame': '#E2D6C3',
      '--onyx-well': '#EAE0D0',
      '--onyx-raised': '#FFFDF8',
      '--onyx-selected': '#FFF9F0',
      '--onyx-key': '#FAF4E8',
      '--secondary': '#EAE0CF',
      '--secondary-foreground': '#45362A',
      '--muted': '#EFE6D7',
      '--muted-foreground': '#6A5848',
      '--placeholder': '#8A7665',
      '--primary-foreground': '#FFFFFF',
      '--link': '#B54D28',
      '--home-glow': 'rgba(234, 88, 12, 0.18)',
      '--scrim': 'rgba(32, 24, 16, 0.34)',
      '--editor-selection-background': 'rgba(217, 119, 6, 0.24)',
      '--editor-comment-selection-background': 'rgba(217, 119, 6, 0.15)',
      '--editor-code-block-background': '#ECE3D3',
      '--gk-tonal-0': '#DACCB7',
      '--gk-tonal-1': '#F5EDE1',
      '--gk-tonal-2': '#FFFDF8',
      '--gk-tonal-3': '#EFE6D7',
      '--gk-tonal-4': '#FFFDF8',
      '--gk-specular': 'rgba(255, 255, 255, 0.96)',
      '--gk-surface-sheen': 'linear-gradient(175deg, rgba(255,255,255,0.96), rgba(249,238,222,0.68))',
      '--gk-composer-bg': 'rgba(255, 252, 246, 0.94)',
      '--gk-composer-shadow': '0 16px 36px -10px rgba(68, 52, 32, 0.18), 0 3px 10px -2px rgba(194, 89, 52, 0.11), inset 0 1px 0 rgba(255,255,255,0.96)',
      '--gk-bubble-bg': 'rgba(242, 230, 212, 0.93)',
      '--gk-popover-bg': 'rgba(254, 249, 241, 0.94)',
      '--gk-pattern-ink': 'rgba(186, 92, 36, 0.145)',
      '--gk-scroll-thumb': 'rgba(186, 92, 36, 0.28)',
      '--gk-scroll-thumb-hover': 'rgba(186, 92, 36, 0.48)',
      '--vscode-editor-background': '#F5EDE1',
      '--vscode-sideBar-background': '#E2D6C3',
      '--vscode-panel-background': '#F5EDE1',
      '--sdk-color-surface': '#FFFDF8',
      '--sdk-color-canvas': '#DACCB7',
      '--sdk-sidebar-bg': '#E2D6C3',
    },
  },
  'starry-nest': {
    id: 'starry-nest',
    name: '星空猫窝',
    scheme: 'dark',
    badge: '午夜星云紫蓝深色',
    swatches: ['#090A14', '#101222', '#181B31', '#8B5CF6'],
    vars: {
      '--background': '#101222',
      '--body-background': '#101222',
      '--foreground': '#F1F5FB',
      '--sidebar': '#090A14',
      '--sidebar-secondary': 'rgba(139, 92, 246, 0.16)',
      '--sidebar-muted': 'rgba(226, 232, 255, 0.055)',
      '--content': '#101222',
      '--card': '#181B31',
      '--card-border': 'rgba(167, 139, 250, 0.22)',
      '--card-edge': 'rgba(167, 139, 250, 0.20)',
      '--border': 'rgba(167, 139, 250, 0.14)',
      '--shell': '#101222',
      '--shell-canvas': '#090A14',
      '--glass': 'rgba(26, 30, 54, 0.92)',
      '--glass-border': 'rgba(167, 139, 250, 0.28)',
      '--glass-highlight': 'rgba(255, 255, 255, 0.11)',
      '--glass-shadow': '0 18px 44px -12px rgba(0, 0, 0, 0.68), 0 2px 10px -2px rgba(0, 0, 0, 0.44)',
      '--nux-chip-shadow': '0 4px 14px -4px rgba(0, 0, 0, 0.56), 0 1px 2px rgba(0, 0, 0, 0.34)',
      '--onyx-frame': '#090A14',
      '--onyx-well': '#131629',
      '--onyx-raised': '#1D213B',
      '--onyx-selected': 'rgba(139, 92, 246, 0.22)',
      '--onyx-key': '#202542',
      '--secondary': '#1C2038',
      '--secondary-foreground': '#CBD5E6',
      '--muted': '#16192C',
      '--muted-foreground': '#94A3C2',
      '--placeholder': '#69779B',
      '--primary-foreground': '#FFFFFF',
      '--link': '#A78BFA',
      '--home-glow': 'rgba(139, 92, 246, 0.24)',
      '--scrim': 'rgba(6, 7, 14, 0.72)',
      '--editor-selection-background': 'rgba(139, 92, 246, 0.34)',
      '--editor-comment-selection-background': 'rgba(139, 92, 246, 0.22)',
      '--editor-code-block-background': '#141729',
      '--gk-tonal-0': '#070810',
      '--gk-tonal-1': '#101222',
      '--gk-tonal-2': '#181B31',
      '--gk-tonal-3': '#1F2440',
      '--gk-tonal-4': '#262B4C',
      '--gk-specular': 'rgba(226, 232, 255, 0.12)',
      '--gk-surface-sheen': 'linear-gradient(172deg, rgba(167,139,250,0.08), rgba(255,255,255,0.02) 40%, rgba(7,8,16,0.22))',
      '--gk-composer-bg': 'rgba(22, 25, 45, 0.92)',
      '--gk-composer-shadow': '0 16px 40px -10px rgba(0, 0, 0, 0.65), inset 0 1px 0 rgba(226,232,255,0.14)',
      '--gk-bubble-bg': 'rgba(30, 34, 62, 0.90)',
      '--gk-popover-bg': 'rgba(24, 27, 49, 0.95)',
      '--gk-pattern-ink': 'rgba(196, 181, 253, 0.052)',
      '--gk-scroll-thumb': 'rgba(167, 139, 250, 0.30)',
      '--gk-scroll-thumb-hover': 'rgba(167, 139, 250, 0.52)',
      '--vscode-editor-background': '#101222',
      '--vscode-sideBar-background': '#090A14',
      '--vscode-panel-background': '#101222',
      '--sdk-color-surface': '#181B31',
      '--sdk-color-canvas': '#070810',
      '--sdk-sidebar-bg': '#090A14',
    },
  },
  'carbon-obsidian': {
    id: 'carbon-obsidian',
    name: '碳晶黑曜',
    scheme: 'dark',
    badge: '高对比黑曜光学深色',
    swatches: ['#06070A', '#0C0E14', '#141822', '#6366F1'],
    vars: {
      '--background': '#0C0E14',
      '--body-background': '#0C0E14',
      '--foreground': '#F4F5F8',
      '--sidebar': '#06070A',
      '--sidebar-secondary': 'rgba(255, 255, 255, 0.09)',
      '--sidebar-muted': 'rgba(255, 255, 255, 0.048)',
      '--content': '#0C0E14',
      '--card': '#141822',
      '--card-border': 'rgba(218, 228, 255, 0.12)',
      '--card-edge': 'rgba(218, 228, 255, 0.10)',
      '--border': 'rgba(218, 228, 255, 0.085)',
      '--shell': '#0C0E14',
      '--shell-canvas': '#06070A',
      '--glass': 'rgba(21, 25, 36, 0.93)',
      '--glass-border': 'rgba(218, 228, 255, 0.16)',
      '--glass-highlight': 'rgba(255, 255, 255, 0.10)',
      '--glass-shadow': '0 18px 44px -12px rgba(0, 0, 0, 0.72), 0 2px 10px -2px rgba(0, 0, 0, 0.48)',
      '--nux-chip-shadow': '0 4px 14px -4px rgba(0, 0, 0, 0.56), 0 1px 2px rgba(0, 0, 0, 0.34)',
      '--onyx-frame': '#06070A',
      '--onyx-well': '#10131C',
      '--onyx-raised': '#1A1F2D',
      '--onyx-selected': 'rgba(99, 102, 241, 0.20)',
      '--onyx-key': '#1E2333',
      '--secondary': '#191D29',
      '--secondary-foreground': '#D4D7E2',
      '--muted': '#131620',
      '--muted-foreground': '#9CA3B5',
      '--placeholder': '#6E7587',
      '--primary-foreground': '#FFFFFF',
      '--link': '#818CF8',
      '--home-glow': 'rgba(99, 102, 241, 0.20)',
      '--scrim': 'rgba(5, 6, 9, 0.76)',
      '--editor-selection-background': 'rgba(99, 102, 241, 0.32)',
      '--editor-comment-selection-background': 'rgba(99, 102, 241, 0.20)',
      '--editor-code-block-background': '#10131C',
      '--gk-tonal-0': '#050608',
      '--gk-tonal-1': '#0C0E14',
      '--gk-tonal-2': '#141822',
      '--gk-tonal-3': '#1B202E',
      '--gk-tonal-4': '#22283A',
      '--gk-specular': 'rgba(255, 255, 255, 0.105)',
      '--gk-surface-sheen': 'linear-gradient(172deg, rgba(255,255,255,0.055), rgba(160,185,245,0.018) 38%, rgba(6,7,10,0.22))',
      '--gk-composer-bg': 'rgba(20, 24, 34, 0.94)',
      '--gk-composer-shadow': '0 16px 40px -10px rgba(0, 0, 0, 0.72), inset 0 1px 0 rgba(255,255,255,0.11)',
      '--gk-bubble-bg': 'rgba(26, 30, 44, 0.92)',
      '--gk-popover-bg': 'rgba(18, 21, 30, 0.95)',
      '--gk-pattern-ink': 'rgba(218, 228, 255, 0.044)',
      '--gk-scroll-thumb': 'rgba(218, 228, 255, 0.24)',
      '--gk-scroll-thumb-hover': 'rgba(218, 228, 255, 0.44)',
      '--vscode-editor-background': '#0C0E14',
      '--vscode-sideBar-background': '#06070A',
      '--vscode-panel-background': '#0C0E14',
      '--sdk-color-surface': '#141822',
      '--sdk-color-canvas': '#050608',
      '--sdk-sidebar-bg': '#06070A',
    },
  },
};

for (const [apId, apPreset] of Object.entries(ACHIEVEMENT_PRESETS)) {
  const baseScheme = apPreset.scheme === 'light' ? THEME_PRESETS['nebula-day'].vars : THEME_PRESETS['starry-nest'].vars;
  THEME_PRESETS[apId] = {
    ...apPreset,
    vars: {
      ...baseScheme,
      ...apPreset.vars,
    },
  };
}

export const DEFAULT_HOST_THEME_CONFIG = {
  enabled: true,
  preset: 'auto',
  activeThemePackId: 'official-gemineko',
  accentMode: 'follow-role',
  themeIntensity: 'optical-neko',
  spinnerStyle: 'role-motif',
  navigatorStyle: 'prism-capsule',
  modelReasoningStyle: 'constellation',
  modelReasoningAlwaysOn: false,
  widgetSlots: {
    'model-selector': 'official-ms-constellation-tree',
    'reasoning-control': 'official-rc-constellation',
    'turn-navigator': 'official-nav-prism-capsule',
    'thinking-card': 'official-tc-astral-ribbon',
    'home-emblem': 'official-he-cat-crystal',
    'chrome-controls': 'native',
    'composer-dock': 'official-dock-classic',
    'inline-cat': 'official-ic-sprite-badge',
    'home-stage': 'official-hs-five-cats',
    'corner-watermark': 'official-wm-crest-sprite',
    'ask-stage': 'official-as-ponder-stage',
    'startup-stage': 'official-ss-starlight-sketch',
    'voice-pack': 'official-vp-full-cast',
    'telemetry-deck': 'official-td-holo-cone',
    'character-skin': 'official-skin-default',
    'stage-wallpaper': 'native',
    'theme-atmosphere': 'native',
  },
  lightCrystalStyle: 'liquid',
  askStageEnabled: true,
  focusMode: false,
  privacyHideWorkspaces: false,
  motionLevel: 'standard',
  cornerRadius: 'soft',
  ambientIntensity: 85,
  watermark: {
    enabled: true,
    role: 'follow-role',
    opacity: 0.12,
    customFilePath: '',
  },
  memes: {
    enabled: true,
    inlineRender: true,
    autoFinishSticker: true,
    pickerEnabled: true,
  },
  i18n: {
    mode: 'auto',
    autoChineseStyle: 'neko-zh',
  },
  linkages: {
    roleSwitchAurora: true,
    composerBreathGlow: true,
    errorHissShake: true,
    taskFinishConfetti: true,
    pokeBurst: true,
    nightLamp: true,
    nightLampPreview: false,
  },
  workbench: {
    codeBlockFold: true,
    contextMenu: true,
    smoothScroll: true,
  },
  wallpaper: {
    mode: 'off',
    filePath: '',
    opacity: 0.22,
    blur: 4,
    scrim: 0.35,
  },
  typography: {
    sidecarFontSize: 14,
    hostFontScale: 100,
  },
  dock: {
    side: 'left',
    catSize: 100,
    badgeScale: 120,
    sidecarAvatarSize: 64,
    locked: false,
    position: null,
  },
  easterEggs: {
    soundEnabled: true,
    unlocked: [],
  },
  startup: {
    enabled: true,
    soundEnabled: true,
    voiceEnabled: true,
    style: 'starlight-sketch',
    customVideoPath: '',
  },
  voice: {
    enabled: true,
    easterEggs: true,
    events: true,
    timeAndAchievements: true,
    swarm: true,
    startup: true,
    volume: 0.85,
    birthday: '',
    lastRole: 'neon',
    activeSkin: 'default',
    activeTitle: '',
    customSkinDir: '',
    customSkinFilePath: '',
  },
  achievements: {
    unlocked: [],
    stats: {
      conversations: 0,
      streakDays: 0,
      lastActiveDate: '',
      seenRoles: [],
      seenKeywords: [],
      consecutiveErrors: 0,
      maxConsecutiveErrors: 0,
      intimacyTotal: 0,
      hasSwarm: false,
      hasAskQuestion: false,
      hasNightOwl: false,
    },
  },
  spriteQuality: '1024',
  updater: {
    autoCheck: true,
    autoInstall: false,
  },
  onboarding: {
    firstRunHintSeen: false,
    workshopStatus: '',
  },
  updatedAt: 0,
};

function clampNumber(val, min, max, fallback) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function clampInt(val, min, max, fallback) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  const r = Math.min(max, Math.max(min, Math.round(n)));
  return r === 0 ? 0 : r;
}

/**
 * 归一化 Dock 自定义拖动锚点位置；显式传入 null 或 anchor='default' 时返回 null。
 * @param {any} rawPos
 */
export function normalizeDockPosition(rawPos) {
  if (!rawPos || typeof rawPos !== 'object' || Array.isArray(rawPos)) {
    return null;
  }
  const anchor = rawPos.anchor === 'composer'
    ? 'composer'
    : (rawPos.anchor === 'viewport' ? 'viewport' : 'default');
  if (anchor === 'default') {
    return null;
  }
  return {
    anchor,
    offsetX: clampInt(rawPos.offsetX, -4000, 4000, 0),
    offsetY: clampInt(rawPos.offsetY, -4000, 4000, 0),
    edgeX: rawPos.edgeX === 'right' ? 'right' : 'left',
    edgeY: rawPos.edgeY === 'top' ? 'top' : 'bottom',
    marginX: clampInt(rawPos.marginX, 0, 4000, 0),
    marginY: clampInt(rawPos.marginY, 0, 4000, 0),
  };
}

/**
 * 归一化 Dock 停靠配置，保留 locked 与 position；仅当 patch 未传 position（undefined）时继承 base.position。
 * @param {any} raw
 * @param {any} [base]
 */
export function normalizeDockConfig(raw, base = DEFAULT_HOST_THEME_CONFIG.dock) {
  const d = raw && typeof raw === 'object' ? raw : {};
  const b = base && typeof base === 'object' ? base : DEFAULT_HOST_THEME_CONFIG.dock;
  const side = ALLOWED_DOCK_SIDES.has(d.side)
    ? d.side
    : (ALLOWED_DOCK_SIDES.has(b.side) ? b.side : 'left');
  const locked = typeof d.locked === 'boolean' ? d.locked : Boolean(b.locked);
  const position = d.position !== undefined
    ? normalizeDockPosition(d.position)
    : normalizeDockPosition(b.position);
  return {
    side,
    catSize: clampInt(d.catSize, 52, 140, clampInt(b.catSize, 52, 140, 100)),
    badgeScale: clampInt(d.badgeScale, 85, 150, clampInt(b.badgeScale, 85, 150, 120)),
    sidecarAvatarSize: clampInt(d.sidecarAvatarSize, 44, 112, clampInt(b.sidecarAvatarSize, 44, 112, 64)),
    locked,
    position,
  };
}

function asBool(val, fallback) {
  return typeof val === 'boolean' ? val : fallback;
}

/**
 * 校验本地壁纸文件路径：
 * - 拒绝 UNC（\\server\share）、设备前缀（\\?\、\\.\）、相对路径及 .. 遍历；
 * - 拦截敏感凭据目录（.ssh / .aws / .gnupg / .gemini/antigravity）；
 * - 仅允许白名单图片/视频扩展名且必须是真实存在的普通文件。
 * @param {string} rawPath
 * @returns {{ ok: boolean, path: string, ext?: string, mime?: string, isVideo?: boolean, size?: number, error?: string }}
 */
export function validateWallpaperFilePath(rawPath) {
  const trimmed = String(rawPath || '').trim().replace(/^["']+|["']+$/g, '');
  if (!trimmed) {
    return { ok: false, path: '', error: '壁纸路径为空' };
  }
  if (trimmed.startsWith('\\\\') || trimmed.startsWith('//')) {
    return { ok: false, path: '', error: '安全限制：拒绝 UNC 网络路径或设备路径' };
  }
  if (/[\0<>|?*]/.test(trimmed)) {
    return { ok: false, path: '', error: '路径包含非法字符' };
  }
  if (!path.isAbsolute(trimmed)) {
    return { ok: false, path: '', error: '壁纸必须使用本机绝对路径' };
  }
  const normalized = path.normalize(trimmed);
  const segs = normalized.split(/[\\/]+/).filter(Boolean).map((s) => s.toLowerCase());
  if (segs.includes('..')) {
    return { ok: false, path: '', error: '安全限制：禁止目录穿越路径' };
  }

  const ext = path.extname(normalized).toLowerCase();
  const mime = WALLPAPER_MIME_MAP[ext];
  if (!mime) {
    return { ok: false, path: '', error: `不支持的媒体格式: ${ext || '无扩展名'}` };
  }

  let real = normalized;
  try {
    if (!existsSync(normalized)) {
      return { ok: false, path: '', error: '指定的壁纸文件不存在' };
    }
    real = realpathSync(normalized);
  } catch (err) {
    return { ok: false, path: '', error: err?.message || '无法访问壁纸文件' };
  }

  const realLow = real.toLowerCase().replace(/\\/g, '/');
  const blockedPatterns = [
    '/.ssh/',
    '/.aws/',
    '/.gnupg/',
    '/.gemini/antigravity/',
    '/appdata/roaming/antigravity/',
    '/windows/system32/',
  ];
  if (blockedPatterns.some((pat) => realLow.includes(pat))) {
    return { ok: false, path: '', error: '安全限制：禁止读取受保护系统或凭据目录' };
  }

  try {
    const st = statSync(real);
    if (!st.isFile()) {
      return { ok: false, path: '', error: '目标路径不是普通文件' };
    }
    return {
      ok: true,
      path: real,
      ext,
      mime,
      isVideo: mime.startsWith('video/'),
      size: st.size,
    };
  } catch (err) {
    return { ok: false, path: '', error: err?.message || '读取壁纸文件元信息失败' };
  }
}

/**
 * 校验本地自定义角色水印图片路径（仅放行静态/动图，拒绝视频、UNC 及目录穿越）。
 * @param {string} rawPath
 */
export function validateWatermarkImagePath(rawPath) {
  const check = validateWallpaperFilePath(rawPath);
  if (!check.ok) return check;
  if (check.isVideo) {
    return { ok: false, path: '', error: '角落水印仅支持透明/静态图片格式（PNG/WebP/GIF/AVIF/JPG）' };
  }
  return check;
}

/**
 * 校验本地自定义立绘皮肤单张图片路径（仅放行静态/动图，拒绝视频、UNC 及目录穿越）。
 * @param {string} rawPath
 */
export function validateSkinImagePath(rawPath) {
  const check = validateWallpaperFilePath(rawPath);
  if (!check.ok) return check;
  if (check.isVideo) {
    return { ok: false, path: '', error: '自定义立绘贴图仅支持图片格式（PNG/WebP/GIF/AVIF/JPG）' };
  }
  return check;
}

/**
 * 校验本地自定义立绘皮肤目录路径（拒绝 UNC、设备前缀、相对路径、.. 遍历与受保护凭据目录）。
 * @param {string} rawPath
 * @returns {{ ok: boolean, path: string, error?: string }}
 */
export function validateSkinDirPath(rawPath) {
  const trimmed = String(rawPath || '').trim().replace(/^["']+|["']+$/g, '');
  if (!trimmed) {
    return { ok: false, path: '', error: '立绘皮肤目录路径为空' };
  }
  if (trimmed.startsWith('\\\\') || trimmed.startsWith('//')) {
    return { ok: false, path: '', error: '安全限制：拒绝 UNC 网络路径或设备路径' };
  }
  if (/[\0<>|?*]/.test(trimmed)) {
    return { ok: false, path: '', error: '目录路径包含非法字符' };
  }
  if (!path.isAbsolute(trimmed)) {
    return { ok: false, path: '', error: '自定义立绘目录必须使用本机绝对路径' };
  }
  const normalized = path.normalize(trimmed);
  const segs = normalized.split(/[\\/]+/).filter(Boolean).map((s) => s.toLowerCase());
  if (segs.includes('..')) {
    return { ok: false, path: '', error: '安全限制：禁止目录穿越路径' };
  }
  let real = normalized;
  try {
    if (!existsSync(normalized)) {
      return { ok: false, path: '', error: '指定的立绘目录不存在' };
    }
    real = realpathSync(normalized);
  } catch (err) {
    return { ok: false, path: '', error: err?.message || '无法访问立绘目录' };
  }
  const realLow = real.toLowerCase().replace(/\\/g, '/');
  const blockedPatterns = [
    '/.ssh/',
    '/.aws/',
    '/.gnupg/',
    '/.gemini/antigravity/',
    '/appdata/roaming/antigravity/',
    '/windows/system32/',
  ];
  if (blockedPatterns.some((pat) => realLow.includes(pat))) {
    return { ok: false, path: '', error: '安全限制：禁止读取受保护系统或凭据目录' };
  }
  try {
    const st = statSync(real);
    if (!st.isDirectory()) {
      return { ok: false, path: '', error: '目标路径不是目录' };
    }
    return { ok: true, path: real };
  } catch (err) {
    return { ok: false, path: '', error: err?.message || '读取立绘目录元信息失败' };
  }
}

/**
 * 校验本地自定义有声开机视频路径（仅放行 MP4/WebM/MOV/M4V，拒绝 UNC、目录穿越与受保护目录）。
 * @param {string} rawPath
 */
export function validateStartupVideoPath(rawPath) {
  const trimmed = String(rawPath || '').trim().replace(/^["']+|["']+$/g, '');
  if (!trimmed) {
    return { ok: false, path: '', error: '开机视频路径为空' };
  }
  if (trimmed.startsWith('\\\\') || trimmed.startsWith('//')) {
    return { ok: false, path: '', error: '安全限制：拒绝 UNC 网络路径或设备路径' };
  }
  if (/[\0<>|?*]/.test(trimmed)) {
    return { ok: false, path: '', error: '路径包含非法字符' };
  }
  if (!path.isAbsolute(trimmed)) {
    return { ok: false, path: '', error: '开机视频必须使用本机绝对路径' };
  }
  const normalized = path.normalize(trimmed);
  const segs = normalized.split(/[\\/]+/).filter(Boolean).map((s) => s.toLowerCase());
  if (segs.includes('..')) {
    return { ok: false, path: '', error: '安全限制：禁止目录穿越路径' };
  }
  const ext = path.extname(normalized).toLowerCase();
  const mime = STARTUP_VIDEO_MIME_MAP[ext];
  if (!mime) {
    return { ok: false, path: '', error: `不支持的开机视频格式: ${ext || '无扩展名'}（支持 MP4/WebM/MOV）` };
  }
  let real = normalized;
  try {
    if (!existsSync(normalized)) {
      return { ok: false, path: '', error: '指定的开机视频文件不存在' };
    }
    real = realpathSync(normalized);
  } catch (err) {
    return { ok: false, path: '', error: err?.message || '无法访问开机视频文件' };
  }
  const realLow = real.toLowerCase().replace(/\\/g, '/');
  const blockedPatterns = [
    '/.ssh/',
    '/.aws/',
    '/.gnupg/',
    '/.gemini/antigravity/',
    '/appdata/roaming/antigravity/',
    '/windows/system32/',
  ];
  if (blockedPatterns.some((pat) => realLow.includes(pat))) {
    return { ok: false, path: '', error: '安全限制：禁止读取受保护系统或凭据目录' };
  }
  try {
    const st = statSync(real);
    if (!st.isFile()) {
      return { ok: false, path: '', error: '目标路径不是普通文件' };
    }
    if (st.size > 250 * 1024 * 1024) {
      return { ok: false, path: '', error: '开机视频文件过大（上限 250MB）' };
    }
    return { ok: true, path: real, ext, mime, isVideo: true, size: st.size };
  } catch (err) {
    return { ok: false, path: '', error: err?.message || '读取开机视频信息失败' };
  }
}

/**
 * 清洗并合并宿主主题配置，严格校验全部枚举、布尔与数值范围。
 * @param {any} raw
 * @param {any} [base]
 * @returns {typeof DEFAULT_HOST_THEME_CONFIG}
 */
export function sanitizeHostThemeConfig(raw, base = DEFAULT_HOST_THEME_CONFIG) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const b = base && typeof base === 'object' ? base : DEFAULT_HOST_THEME_CONFIG;

  const preset = ALLOWED_PRESETS.has(src.preset) ? src.preset : (ALLOWED_PRESETS.has(b.preset) ? b.preset : 'auto');
  const rawPackId = typeof src.activeThemePackId === 'string'
    ? src.activeThemePackId.trim().toLowerCase()
    : (typeof b.activeThemePackId === 'string' ? b.activeThemePackId.trim().toLowerCase() : 'official-gemineko');
  const activeThemePackId = /^[a-z0-9][a-z0-9-]{1,47}$/.test(rawPackId) ? rawPackId : 'official-gemineko';
  const accentMode = ALLOWED_ACCENT_MODES.has(src.accentMode)
    ? src.accentMode
    : (ALLOWED_ACCENT_MODES.has(b.accentMode) ? b.accentMode : 'follow-role');
  const rawIntensity = src.themeIntensity === 'balanced' ? 'optical-neko' : src.themeIntensity;
  const baseIntensity = b.themeIntensity === 'balanced' ? 'optical-neko' : b.themeIntensity;
  const themeIntensity = ALLOWED_THEME_INTENSITIES.has(rawIntensity)
    ? rawIntensity
    : (ALLOWED_THEME_INTENSITIES.has(baseIntensity) ? baseIntensity : 'optical-neko');
  const spinnerStyle = ALLOWED_SPINNER_STYLES.has(src.spinnerStyle)
    ? src.spinnerStyle
    : (ALLOWED_SPINNER_STYLES.has(b.spinnerStyle) ? b.spinnerStyle : 'role-motif');
  const navigatorStyle = ALLOWED_NAVIGATOR_STYLES.has(src.navigatorStyle)
    ? src.navigatorStyle
    : (ALLOWED_NAVIGATOR_STYLES.has(b.navigatorStyle) ? b.navigatorStyle : 'prism-capsule');
  const rawModelStyle = LEGACY_MODEL_REASONING_STYLE_MAP[src.modelReasoningStyle] || src.modelReasoningStyle;
  const baseModelStyle = LEGACY_MODEL_REASONING_STYLE_MAP[b.modelReasoningStyle] || b.modelReasoningStyle;
  const modelReasoningStyle = ALLOWED_MODEL_REASONING_STYLES.has(rawModelStyle)
    ? rawModelStyle
    : (ALLOWED_MODEL_REASONING_STYLES.has(baseModelStyle) ? baseModelStyle : 'constellation');
  const lightCrystalStyle = ALLOWED_LIGHT_CRYSTAL_STYLES.has(src.lightCrystalStyle)
    ? src.lightCrystalStyle
    : (ALLOWED_LIGHT_CRYSTAL_STYLES.has(b.lightCrystalStyle) ? b.lightCrystalStyle : 'liquid');
  const motionLevel = ALLOWED_MOTION_LEVELS.has(src.motionLevel)
    ? src.motionLevel
    : (ALLOWED_MOTION_LEVELS.has(b.motionLevel) ? b.motionLevel : 'standard');
  const cornerRadius = ALLOWED_CORNER_RADIUS.has(src.cornerRadius)
    ? src.cornerRadius
    : (ALLOWED_CORNER_RADIUS.has(b.cornerRadius) ? b.cornerRadius : 'soft');

  const srcWm = src.watermark && typeof src.watermark === 'object' ? src.watermark : {};
  const bWm = b.watermark || DEFAULT_HOST_THEME_CONFIG.watermark;
  let wmRole = ALLOWED_WATERMARK_ROLES.has(srcWm.role)
    ? srcWm.role
    : (ALLOWED_WATERMARK_ROLES.has(bWm.role) ? bWm.role : 'follow-role');
  let wmCustomPath = typeof srcWm.customFilePath === 'string'
    ? srcWm.customFilePath.trim()
    : (typeof bWm.customFilePath === 'string' ? bWm.customFilePath.trim() : '');
  if (wmCustomPath) {
    const wmCheck = validateWatermarkImagePath(wmCustomPath);
    wmCustomPath = wmCheck.ok ? wmCheck.path : '';
  }
  if (wmRole === 'custom' && !wmCustomPath) {
    wmRole = 'follow-role';
  }

  const srcI18n = src.i18n && typeof src.i18n === 'object' ? src.i18n : {};
  const bI18n = b.i18n || DEFAULT_HOST_THEME_CONFIG.i18n;
  const srcMemes = src.memes && typeof src.memes === 'object' ? src.memes : {};
  const bMemes = b.memes || DEFAULT_HOST_THEME_CONFIG.memes;
  const i18nMode = ALLOWED_I18N_MODES.has(srcI18n.mode)
    ? srcI18n.mode
    : (ALLOWED_I18N_MODES.has(bI18n.mode) ? bI18n.mode : 'auto');
  const autoChineseStyle = ALLOWED_I18N_AUTO_STYLES.has(srcI18n.autoChineseStyle)
    ? srcI18n.autoChineseStyle
    : (ALLOWED_I18N_AUTO_STYLES.has(bI18n.autoChineseStyle) ? bI18n.autoChineseStyle : 'neko-zh');

  const srcLink = src.linkages && typeof src.linkages === 'object' ? src.linkages : {};
  const bLink = b.linkages || DEFAULT_HOST_THEME_CONFIG.linkages;

  const srcWb = src.workbench && typeof src.workbench === 'object' ? src.workbench : {};
  const bWb = b.workbench || DEFAULT_HOST_THEME_CONFIG.workbench;

  const srcWp = src.wallpaper && typeof src.wallpaper === 'object' ? src.wallpaper : {};
  const bWp = b.wallpaper || DEFAULT_HOST_THEME_CONFIG.wallpaper;
  const srcTypo = src.typography && typeof src.typography === 'object' ? src.typography : {};
  const bTypo = b.typography || DEFAULT_HOST_THEME_CONFIG.typography;
  const srcDock = src.dock && typeof src.dock === 'object' ? src.dock : {};
  const bDock = b.dock || DEFAULT_HOST_THEME_CONFIG.dock;
  const normalizedDock = normalizeDockConfig(srcDock, bDock);
  const srcEggs = src.easterEggs && typeof src.easterEggs === 'object' ? src.easterEggs : {};
  const bEggs = b.easterEggs || DEFAULT_HOST_THEME_CONFIG.easterEggs;
  const srcStartup = src.startup && typeof src.startup === 'object' ? src.startup : {};
  const bStartup = b.startup || DEFAULT_HOST_THEME_CONFIG.startup;
  const srcVoice = src.voice && typeof src.voice === 'object' ? src.voice : {};
  const bVoice = b.voice || DEFAULT_HOST_THEME_CONFIG.voice;
  const srcAch = src.achievements && typeof src.achievements === 'object' ? src.achievements : {};
  const bAch = b.achievements || DEFAULT_HOST_THEME_CONFIG.achievements;
  const srcUpdater = src.updater && typeof src.updater === 'object' ? src.updater : {};
  const bUpdater = b.updater || DEFAULT_HOST_THEME_CONFIG.updater;
  const srcOnb = src.onboarding && typeof src.onboarding === 'object' && !Array.isArray(src.onboarding) ? src.onboarding : {};
  const bOnb = b.onboarding && typeof b.onboarding === 'object' && !Array.isArray(b.onboarding)
    ? b.onboarding
    : DEFAULT_HOST_THEME_CONFIG.onboarding;
  const ALLOWED_WORKSHOP_ONBOARDING_STATUSES = new Set(['', 'done', 'skipped']);
  const normWsOnb = (val) => {
    if (typeof val !== 'string') return null;
    const clean = val.trim().toLowerCase();
    return ALLOWED_WORKSHOP_ONBOARDING_STATUSES.has(clean) ? clean : null;
  };
  const workshopStatus = normWsOnb(srcOnb.workshopStatus) ?? normWsOnb(bOnb.workshopStatus) ?? '';
  const rawUnlocked = Array.isArray(srcEggs.unlocked)
    ? srcEggs.unlocked
    : (Array.isArray(bEggs.unlocked) ? bEggs.unlocked : []);
  const unlockedSet = new Set();
  for (const rawId of rawUnlocked) {
    const cleanId = String(rawId || '').trim();
    if (ALLOWED_EASTER_EGG_IDS.has(cleanId)) {
      unlockedSet.add(cleanId);
    }
  }

  const baseEggSound = asBool(bEggs.soundEnabled, true);
  const baseVoiceEnabled = asBool(bVoice.enabled, baseEggSound);
  const hasEggSound = typeof srcEggs.soundEnabled === 'boolean';
  const hasVoiceEnabled = typeof srcVoice.enabled === 'boolean';
  let unifiedVoiceEnabled = baseVoiceEnabled;
  if (hasVoiceEnabled && srcVoice.enabled !== baseVoiceEnabled) {
    unifiedVoiceEnabled = srcVoice.enabled;
  } else if (hasEggSound && srcEggs.soundEnabled !== baseEggSound) {
    unifiedVoiceEnabled = srcEggs.soundEnabled;
  } else if (hasVoiceEnabled) {
    unifiedVoiceEnabled = srcVoice.enabled;
  } else if (hasEggSound) {
    unifiedVoiceEnabled = srcEggs.soundEnabled;
  }

  const rawBirthday = typeof srcVoice.birthday === 'string'
    ? srcVoice.birthday.trim()
    : (typeof bVoice.birthday === 'string' ? bVoice.birthday.trim() : '');
  let cleanBirthday = '';
  const bm = /^(\d{1,2})[-/.](\d{1,2})$/.exec(rawBirthday);
  if (bm) {
    const mm = Number(bm[1]);
    const dd = Number(bm[2]);
    if (mm >= 1 && mm <= 12 && dd >= 1 && dd <= 31) {
      cleanBirthday = `${String(mm).padStart(2, '0')}-${String(dd).padStart(2, '0')}`;
    }
  }

  const lastRole = ALLOWED_VOICE_ROLES.has(srcVoice.lastRole)
    ? srcVoice.lastRole
    : (ALLOWED_VOICE_ROLES.has(bVoice.lastRole) ? bVoice.lastRole : 'neon');
  let activeSkin = ALLOWED_VOICE_SKINS.has(srcVoice.activeSkin)
    ? srcVoice.activeSkin
    : (ALLOWED_VOICE_SKINS.has(bVoice.activeSkin) ? bVoice.activeSkin : 'default');
  let customSkinDir = typeof srcVoice.customSkinDir === 'string'
    ? srcVoice.customSkinDir.trim()
    : (typeof bVoice.customSkinDir === 'string' ? bVoice.customSkinDir.trim() : '');
  if (customSkinDir) {
    const dirCheck = validateSkinDirPath(customSkinDir);
    customSkinDir = dirCheck.ok ? dirCheck.path : '';
  }
  let customSkinFilePath = typeof srcVoice.customSkinFilePath === 'string'
    ? srcVoice.customSkinFilePath.trim()
    : (typeof bVoice.customSkinFilePath === 'string' ? bVoice.customSkinFilePath.trim() : '');
  if (customSkinFilePath) {
    const fileCheck = validateSkinImagePath(customSkinFilePath);
    customSkinFilePath = fileCheck.ok ? fileCheck.path : '';
  }
  const activeTitle = (typeof srcVoice.activeTitle === 'string'
    ? srcVoice.activeTitle
    : (typeof bVoice.activeTitle === 'string' ? bVoice.activeTitle : ''))
    .trim()
    .slice(0, 24);

  const rawAchUnlocked = Array.isArray(srcAch.unlocked)
    ? srcAch.unlocked
    : (Array.isArray(bAch.unlocked) ? bAch.unlocked : []);
  const achUnlockedSet = new Set();
  for (const rawId of rawAchUnlocked) {
    const cleanId = String(rawId || '').trim();
    if (ALLOWED_ACHIEVEMENT_IDS.has(cleanId)) {
      achUnlockedSet.add(cleanId);
    }
  }
  const srcStats = srcAch.stats && typeof srcAch.stats === 'object' ? srcAch.stats : {};
  const bStats = bAch.stats && typeof bAch.stats === 'object' ? bAch.stats : {};
  const cleanSeenRoles = Array.from(
    new Set(
      (Array.isArray(srcStats.seenRoles) ? srcStats.seenRoles : (Array.isArray(bStats.seenRoles) ? bStats.seenRoles : []))
        .map((r) => String(r || '').trim().toLowerCase())
        .filter((r) => ALLOWED_VOICE_ROLES.has(r)),
    ),
  );
  const cleanSeenKeywords = Array.from(
    new Set(
      (Array.isArray(srcStats.seenKeywords) ? srcStats.seenKeywords : (Array.isArray(bStats.seenKeywords) ? bStats.seenKeywords : []))
        .map((k) => String(k || '').trim().toLowerCase().slice(0, 24))
        .filter(Boolean),
    ),
  );
  const rawLastDate = typeof srcStats.lastActiveDate === 'string'
    ? srcStats.lastActiveDate.trim()
    : (typeof bStats.lastActiveDate === 'string' ? bStats.lastActiveDate.trim() : '');
  const cleanLastDate = /^\d{4}-\d{2}-\d{2}$/.test(rawLastDate) ? rawLastDate : '';

  let wpMode = ALLOWED_WALLPAPER_MODES.has(srcWp.mode)
    ? srcWp.mode
    : (ALLOWED_WALLPAPER_MODES.has(bWp.mode) ? bWp.mode : 'off');
  let wpPath = typeof srcWp.filePath === 'string'
    ? srcWp.filePath.trim()
    : (typeof bWp.filePath === 'string' ? bWp.filePath.trim() : '');

  if (wpPath) {
    const check = validateWallpaperFilePath(wpPath);
    wpPath = check.ok ? check.path : '';
  }
  if (wpMode === 'custom' && !wpPath) {
    wpMode = 'off';
  }

  const srcSlots = src.widgetSlots && typeof src.widgetSlots === 'object' && !Array.isArray(src.widgetSlots) ? src.widgetSlots : {};
  const bSlots = b.widgetSlots && typeof b.widgetSlots === 'object' && !Array.isArray(b.widgetSlots) ? b.widgetSlots : {};
  const defSlots = DEFAULT_HOST_THEME_CONFIG.widgetSlots;
  const WIDGET_SLOT_ID_RE = /^(?:native|[a-z0-9][a-z0-9-]{1,55})$/;
  const pickSlotPack = (slotKey) => {
    const rawVal = typeof srcSlots[slotKey] === 'string'
      ? srcSlots[slotKey].trim().toLowerCase()
      : (typeof bSlots[slotKey] === 'string' ? bSlots[slotKey].trim().toLowerCase() : defSlots[slotKey]);
    return WIDGET_SLOT_ID_RE.test(rawVal) ? rawVal : defSlots[slotKey];
  };
  const widgetSlots = {
    'model-selector': pickSlotPack('model-selector'),
    'reasoning-control': pickSlotPack('reasoning-control'),
    'turn-navigator': pickSlotPack('turn-navigator'),
    'thinking-card': pickSlotPack('thinking-card'),
    'home-emblem': pickSlotPack('home-emblem'),
    'chrome-controls': pickSlotPack('chrome-controls'),
    'composer-dock': pickSlotPack('composer-dock') === 'official-dock-heroic'
      ? 'official-dock-classic'
      : pickSlotPack('composer-dock'),
    'inline-cat': pickSlotPack('inline-cat'),
    'home-stage': pickSlotPack('home-stage'),
    'corner-watermark': pickSlotPack('corner-watermark'),
    'ask-stage': pickSlotPack('ask-stage'),
    'startup-stage': pickSlotPack('startup-stage'),
    'voice-pack': pickSlotPack('voice-pack'),
    'telemetry-deck': normalizeTelemetryDeckPackId(pickSlotPack('telemetry-deck')),
    'character-skin': pickSlotPack('character-skin'),
    'stage-wallpaper': pickSlotPack('stage-wallpaper'),
    'theme-atmosphere': pickSlotPack('theme-atmosphere'),
  };
  // 历史字段与单控件包槽位双向平滑联动（仅当显式传旧字段且未显式传对应槽位时反推）
  const rcLegacyToPack = {
    constellation: 'official-rc-constellation',
    'astrolabe-arc': 'official-rc-astrolabe-arc',
    'gravity-core': 'official-rc-gravity-core',
    'crystal-array': 'official-rc-crystal-array',
    native: 'native',
  };
  const rcPackToLegacy = {
    'official-rc-constellation': 'constellation',
    'official-rc-astrolabe-arc': 'astrolabe-arc',
    'official-rc-gravity-core': 'gravity-core',
    'official-rc-crystal-array': 'crystal-array',
    native: 'native',
  };
  const navLegacyToPack = {
    'prism-capsule': 'official-nav-prism-capsule',
    'subtle-tint': 'official-nav-subtle-tint',
    'minimal-line': 'official-nav-minimal-line',
    native: 'native',
  };
  const navPackToLegacy = {
    'official-nav-prism-capsule': 'prism-capsule',
    'official-nav-subtle-tint': 'subtle-tint',
    'official-nav-minimal-line': 'minimal-line',
    native: 'native',
  };
  let syncedReasoningStyle = modelReasoningStyle;
  let syncedNavigatorStyle = navigatorStyle;
  if (typeof srcSlots['reasoning-control'] === 'string' && rcPackToLegacy[widgetSlots['reasoning-control']]) {
    syncedReasoningStyle = rcPackToLegacy[widgetSlots['reasoning-control']];
  } else if (typeof src.modelReasoningStyle === 'string' && rcLegacyToPack[syncedReasoningStyle]) {
    widgetSlots['reasoning-control'] = rcLegacyToPack[syncedReasoningStyle];
  }
  if (typeof srcSlots['turn-navigator'] === 'string' && navPackToLegacy[widgetSlots['turn-navigator']]) {
    syncedNavigatorStyle = navPackToLegacy[widgetSlots['turn-navigator']];
  } else if (typeof src.navigatorStyle === 'string' && navLegacyToPack[syncedNavigatorStyle]) {
    widgetSlots['turn-navigator'] = navLegacyToPack[syncedNavigatorStyle];
  }

  // 哈基米立绘单控件槽位与既有布尔开关的双向平滑同步
  let syncedWatermarkEnabled = asBool(srcWm.enabled, asBool(bWm.enabled, true));
  if (typeof srcSlots['corner-watermark'] === 'string') {
    syncedWatermarkEnabled = widgetSlots['corner-watermark'] !== 'native';
  } else if (typeof srcWm.enabled === 'boolean') {
    if (!srcWm.enabled) {
      widgetSlots['corner-watermark'] = 'native';
    } else if (widgetSlots['corner-watermark'] === 'native') {
      widgetSlots['corner-watermark'] = defSlots['corner-watermark'];
    }
  }

  let syncedAskStageEnabled = asBool(src.askStageEnabled, asBool(b.askStageEnabled, true));
  if (typeof srcSlots['ask-stage'] === 'string') {
    syncedAskStageEnabled = widgetSlots['ask-stage'] !== 'native';
  } else if (typeof src.askStageEnabled === 'boolean') {
    if (!src.askStageEnabled) {
      widgetSlots['ask-stage'] = 'native';
    } else if (widgetSlots['ask-stage'] === 'native') {
      widgetSlots['ask-stage'] = defSlots['ask-stage'];
    }
  }

  let syncedStartupEnabled = asBool(srcStartup.enabled, asBool(bStartup.enabled, true));
  if (typeof srcSlots['startup-stage'] === 'string') {
    syncedStartupEnabled = widgetSlots['startup-stage'] !== 'native';
  } else if (typeof srcStartup.enabled === 'boolean') {
    if (!srcStartup.enabled) {
      widgetSlots['startup-stage'] = 'native';
    } else if (widgetSlots['startup-stage'] === 'native') {
      widgetSlots['startup-stage'] = defSlots['startup-stage'];
    }
  }

  // 语音包单控件槽位与既有语音/彩蛋声音总开关的双向平滑同步
  if (typeof srcSlots['voice-pack'] === 'string') {
    const vpId = widgetSlots['voice-pack'];
    if (vpId === 'native' || vpId === 'official-vp-subtitle-only') {
      unifiedVoiceEnabled = false;
    } else {
      unifiedVoiceEnabled = true;
    }
  } else if (hasVoiceEnabled || hasEggSound) {
    if (!unifiedVoiceEnabled) {
      if (widgetSlots['voice-pack'] !== 'official-vp-subtitle-only') {
        widgetSlots['voice-pack'] = 'native';
      }
    } else if (widgetSlots['voice-pack'] === 'native' || widgetSlots['voice-pack'] === 'official-vp-subtitle-only') {
      widgetSlots['voice-pack'] = defSlots['voice-pack'];
    }
  }

  // 开放立绘皮肤控件槽位 <-> voice.activeSkin 双向平滑联动
  if (typeof srcSlots['character-skin'] === 'string') {
    const mappedSkin = CHARACTER_SKIN_PACK_TO_ID[widgetSlots['character-skin']];
    if (mappedSkin && ALLOWED_VOICE_SKINS.has(mappedSkin)) {
      activeSkin = mappedSkin;
    }
  } else if (typeof srcVoice.activeSkin === 'string' && CHARACTER_SKIN_ID_TO_PACK[activeSkin]) {
    widgetSlots['character-skin'] = CHARACTER_SKIN_ID_TO_PACK[activeSkin];
  }
  if (activeSkin === 'custom' && !customSkinDir && !customSkinFilePath) {
    // 自定义本地皮肤尚未配置目录或单图时安全回退默认，但允许用户保留槽位标记待选路径
    activeSkin = 'default';
    if (widgetSlots['character-skin'] === 'official-skin-custom' && typeof srcSlots['character-skin'] !== 'string') {
      widgetSlots['character-skin'] = 'official-skin-default';
    }
  }

  // 开放壁纸控件槽位 <-> wallpaper.mode 双向平滑联动
  if (typeof srcSlots['stage-wallpaper'] === 'string') {
    const mappedWpMode = WALLPAPER_PACK_TO_MODE[widgetSlots['stage-wallpaper']];
    if (mappedWpMode && ALLOWED_WALLPAPER_MODES.has(mappedWpMode)) {
      wpMode = (mappedWpMode === 'custom' && !wpPath) ? 'off' : mappedWpMode;
    }
  } else if (typeof srcWp.mode === 'string' && WALLPAPER_MODE_TO_PACK[wpMode]) {
    widgetSlots['stage-wallpaper'] = WALLPAPER_MODE_TO_PACK[wpMode];
  }

  // 专属配色氛围控件槽位 <-> preset 双向平滑联动
  let syncedPreset = preset;
  if (typeof srcSlots['theme-atmosphere'] === 'string') {
    const atId = widgetSlots['theme-atmosphere'];
    if (ATMOSPHERE_PACK_TO_PRESET[atId]) {
      syncedPreset = ATMOSPHERE_PACK_TO_PRESET[atId];
    } else if (atId === 'native' && Object.prototype.hasOwnProperty.call(ACHIEVEMENT_PRESETS, syncedPreset)) {
      syncedPreset = 'auto';
    }
  } else if (typeof src.preset === 'string') {
    if (PRESET_TO_ATMOSPHERE_PACK[syncedPreset]) {
      widgetSlots['theme-atmosphere'] = PRESET_TO_ATMOSPHERE_PACK[syncedPreset];
    } else {
      widgetSlots['theme-atmosphere'] = 'native';
    }
  }

  let safeActiveThemePack;
  if (src.activeThemePack && typeof src.activeThemePack === 'object' && typeof src.activeThemePack.id === 'string') {
    const sanitizedPackRes = sanitizeThemePack(src.activeThemePack, { allowOfficial: true });
    if (sanitizedPackRes.ok && sanitizedPackRes.pack) {
      safeActiveThemePack = sanitizedPackRes.pack;
    }
  }

  return {
    enabled: asBool(src.enabled, asBool(b.enabled, true)),
    preset: syncedPreset,
    activeThemePackId,
    ...(safeActiveThemePack ? { activeThemePack: safeActiveThemePack } : {}),
    widgetSlots,
    ...(src.activeWidgetPacks && typeof src.activeWidgetPacks === 'object' && !Array.isArray(src.activeWidgetPacks)
      ? { activeWidgetPacks: src.activeWidgetPacks }
      : {}),
    accentMode,
    themeIntensity,
    spinnerStyle,
    navigatorStyle: syncedNavigatorStyle,
    modelReasoningStyle: syncedReasoningStyle,
    modelReasoningAlwaysOn: asBool(src.modelReasoningAlwaysOn, asBool(b.modelReasoningAlwaysOn, false)),
    lightCrystalStyle,
    askStageEnabled: syncedAskStageEnabled,
    focusMode: asBool(src.focusMode, asBool(b.focusMode, false)),
    privacyHideWorkspaces: asBool(src.privacyHideWorkspaces, asBool(b.privacyHideWorkspaces, false)),
    motionLevel,
    cornerRadius,
    ambientIntensity: Math.round(clampNumber(src.ambientIntensity, 0, 100, b.ambientIntensity ?? 85)),
    watermark: {
      enabled: syncedWatermarkEnabled,
      role: wmRole,
      opacity: Number(clampNumber(srcWm.opacity, 0.04, 0.38, bWm.opacity ?? 0.12).toFixed(2)),
      customFilePath: wmCustomPath,
    },
    memes: {
      enabled: asBool(srcMemes.enabled, asBool(bMemes.enabled, true)),
      inlineRender: asBool(srcMemes.inlineRender, asBool(bMemes.inlineRender, true)),
      autoFinishSticker: asBool(srcMemes.autoFinishSticker, asBool(bMemes.autoFinishSticker, true)),
      pickerEnabled: asBool(srcMemes.pickerEnabled, asBool(bMemes.pickerEnabled, true)),
    },
    i18n: {
      mode: i18nMode,
      autoChineseStyle,
    },
    linkages: {
      roleSwitchAurora: asBool(srcLink.roleSwitchAurora, asBool(bLink.roleSwitchAurora, true)),
      composerBreathGlow: asBool(srcLink.composerBreathGlow, asBool(bLink.composerBreathGlow, true)),
      errorHissShake: asBool(srcLink.errorHissShake, asBool(bLink.errorHissShake, true)),
      taskFinishConfetti: asBool(srcLink.taskFinishConfetti, asBool(bLink.taskFinishConfetti, true)),
      pokeBurst: asBool(srcLink.pokeBurst, asBool(bLink.pokeBurst, true)),
      nightLamp: asBool(srcLink.nightLamp, asBool(bLink.nightLamp, true)),
      nightLampPreview: asBool(srcLink.nightLampPreview, asBool(bLink.nightLampPreview, false)),
    },
    workbench: {
      codeBlockFold: asBool(srcWb.codeBlockFold, asBool(bWb.codeBlockFold, true)),
      contextMenu: asBool(srcWb.contextMenu, asBool(bWb.contextMenu, true)),
      smoothScroll: asBool(srcWb.smoothScroll, asBool(bWb.smoothScroll, true)),
    },
    wallpaper: {
      mode: wpMode,
      filePath: wpPath,
      opacity: Number(clampNumber(srcWp.opacity, 0.05, 0.65, bWp.opacity ?? 0.22).toFixed(2)),
      blur: Math.round(clampNumber(srcWp.blur, 0, 24, bWp.blur ?? 4)),
      scrim: Number(clampNumber(srcWp.scrim, 0, 0.85, bWp.scrim ?? 0.35).toFixed(2)),
    },
    typography: {
      sidecarFontSize: Math.round(clampNumber(srcTypo.sidecarFontSize, 11, 22, bTypo.sidecarFontSize ?? 14)),
      hostFontScale: Math.round(clampNumber(srcTypo.hostFontScale, 85, 135, bTypo.hostFontScale ?? 100)),
    },
    dock: normalizedDock,
    easterEggs: {
      soundEnabled: unifiedVoiceEnabled,
      unlocked: Array.from(unlockedSet),
    },
    startup: (() => {
      const mapLegacyStyle = (v) => {
        if (v === 'twin-goddess' || v === 'role-awakening' || v === 'rhine-terminal') return 'starlight-sketch';
        return ALLOWED_STARTUP_STYLES.has(v) ? v : '';
      };
      const cleanStyle = mapLegacyStyle(srcStartup.style) || mapLegacyStyle(bStartup.style) || 'starlight-sketch';
      const rawVidPath = String(srcStartup.customVideoPath ?? bStartup.customVideoPath ?? '').trim();
      let cleanVidPath = '';
      if (rawVidPath) {
        const vCheck = validateStartupVideoPath(rawVidPath);
        if (vCheck.ok) cleanVidPath = vCheck.path;
      }
      return {
        enabled: syncedStartupEnabled,
        soundEnabled: asBool(srcStartup.soundEnabled, asBool(bStartup.soundEnabled, true)),
        voiceEnabled: asBool(srcStartup.voiceEnabled, asBool(bStartup.voiceEnabled, true)),
        style: cleanStyle,
        customVideoPath: cleanVidPath,
      };
    })(),
    voice: {
      enabled: unifiedVoiceEnabled,
      easterEggs: asBool(srcVoice.easterEggs, asBool(bVoice.easterEggs, true)),
      events: asBool(srcVoice.events, asBool(bVoice.events, true)),
      timeAndAchievements: asBool(srcVoice.timeAndAchievements, asBool(bVoice.timeAndAchievements, true)),
      swarm: asBool(srcVoice.swarm, asBool(bVoice.swarm, true)),
      startup: asBool(srcVoice.startup, asBool(bVoice.startup, true)),
      volume: Number(clampNumber(srcVoice.volume, 0, 1, bVoice.volume ?? 0.85).toFixed(2)),
      birthday: cleanBirthday,
      lastRole,
      activeSkin,
      activeTitle,
      customSkinDir,
      customSkinFilePath,
    },
    achievements: {
      unlocked: Array.from(achUnlockedSet),
      stats: {
        conversations: Math.max(0, Math.round(Number(srcStats.conversations ?? bStats.conversations ?? 0) || 0)),
        streakDays: Math.max(0, Math.round(Number(srcStats.streakDays ?? bStats.streakDays ?? 0) || 0)),
        lastActiveDate: cleanLastDate,
        seenRoles: cleanSeenRoles,
        seenKeywords: cleanSeenKeywords,
        consecutiveErrors: Math.max(0, Math.round(Number(srcStats.consecutiveErrors ?? bStats.consecutiveErrors ?? 0) || 0)),
        maxConsecutiveErrors: Math.max(0, Math.round(Number(srcStats.maxConsecutiveErrors ?? bStats.maxConsecutiveErrors ?? 0) || 0)),
        intimacyTotal: Math.max(0, Math.round(Number(srcStats.intimacyTotal ?? bStats.intimacyTotal ?? 0) || 0)),
        hasSwarm: asBool(srcStats.hasSwarm, asBool(bStats.hasSwarm, false)),
        hasAskQuestion: asBool(srcStats.hasAskQuestion, asBool(bStats.hasAskQuestion, false)),
        hasNightOwl: asBool(srcStats.hasNightOwl, asBool(bStats.hasNightOwl, false)),
      },
    },
    spriteQuality: ALLOWED_SPRITE_QUALITIES.has(String(src.spriteQuality || ''))
      ? String(src.spriteQuality)
      : (ALLOWED_SPRITE_QUALITIES.has(String(b.spriteQuality || '')) ? String(b.spriteQuality) : '1024'),
    updater: {
      autoCheck: asBool(srcUpdater.autoCheck, asBool(bUpdater.autoCheck, true)),
      autoInstall: asBool(srcUpdater.autoInstall, asBool(bUpdater.autoInstall, false)),
    },
    onboarding: {
      firstRunHintSeen: asBool(srcOnb.firstRunHintSeen, asBool(bOnb.firstRunHintSeen, false)),
      workshopStatus,
    },
    updatedAt: Number.isFinite(Number(src.updatedAt)) ? Number(src.updatedAt) : Date.now(),
  };
}

/**
 * 解析持久化主题配置文件路径。
 * @returns {string}
 */
export function resolveThemeConfigPath() {
  const envData = process.env.ANTIGRAVITY_EXECUTABLE_DATA_DIR;
  if (envData) {
    return path.join(path.resolve(envData), 'theme-config.json');
  }
  return path.join(os.homedir(), '.gemini', 'antigravity', 'sidecar_data', 'gemineko-hive', 'theme-config.json');
}

/**
 * 创建原子化持久化配置存储。
 * @param {string} [customPath]
 */
export function createThemeConfigStore(customPath) {
  const filePath = customPath ? path.resolve(customPath) : resolveThemeConfigPath();

  function load() {
    if (!existsSync(filePath)) {
      return sanitizeHostThemeConfig(DEFAULT_HOST_THEME_CONFIG);
    }
    try {
      const parsed = JSON.parse(readFileSync(filePath, 'utf8'));
      return sanitizeHostThemeConfig(parsed, DEFAULT_HOST_THEME_CONFIG);
    } catch {
      try {
        const backupPath = `${filePath}.corrupt-${Date.now()}`;
        renameSync(filePath, backupPath);
      } catch {
        /* 损坏备份失败时不阻断安全回退默认值 */
      }
      return sanitizeHostThemeConfig(DEFAULT_HOST_THEME_CONFIG);
    }
  }

  let current = load();
  let saveSeq = 0;

  function save(nextConfig) {
    const dir = path.dirname(filePath);
    mkdirSync(dir, { recursive: true });
    const { activeThemePack: _runtimePack, activeWidgetPacks: _runtimeWidgets, ...persistable } = nextConfig || {};
    const payload = JSON.stringify(persistable, null, 2);
    saveSeq += 1;
    const tmp = `${filePath}.tmp-${process.pid}-${Date.now()}-${saveSeq}`;
    writeFileSync(tmp, payload, 'utf8');
    let renamed = false;
    let lastErr = null;
    for (let attempt = 0; attempt < 4; attempt += 1) {
      try {
        renameSync(tmp, filePath);
        renamed = true;
        break;
      } catch (err) {
        lastErr = err;
        const code = err && typeof err === 'object' ? err.code : '';
        if (code !== 'EPERM' && code !== 'EBUSY' && code !== 'EACCES') {
          break;
        }
      }
    }
    if (!renamed) {
      try {
        // Windows 杀软/索引瞬时锁住目标文件时退回直接覆盖写入并清理临时文件
        writeFileSync(filePath, payload, 'utf8');
      } catch {
        try { unlinkSync(tmp); } catch {}
        throw lastErr;
      }
      try { unlinkSync(tmp); } catch {}
    }
    current = persistable;
    return current;
  }

  return {
    filePath,
    get() {
      return current;
    },
    update(patch) {
      const merged = sanitizeHostThemeConfig({ ...patch, updatedAt: Date.now() }, current);
      return save(merged);
    },
    reset() {
      return save(sanitizeHostThemeConfig({ ...DEFAULT_HOST_THEME_CONFIG, updatedAt: Date.now() }));
    },
  };
}
