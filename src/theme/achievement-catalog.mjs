/**
 * @file Gemineko Hive v0.9 独立 17 项首发成就系统、4 档亲密度、专属配色/壁纸与 3 套全角色立绘变体目录。
 * 严格独立于公开 12 彩蛋图鉴计数，绝不改动 12/12 解锁规则，绝不包含任何剧透信息。
 */

export const INTIMACY_MILESTONES = Object.freeze([
  { level: 1, threshold: 10, achievementId: 'ach-intimacy-1', label: 'Lv.1 初识蹭蹭' },
  { level: 2, threshold: 50, achievementId: 'ach-intimacy-2', label: 'Lv.2 咕噜常客' },
  { level: 3, threshold: 150, achievementId: 'ach-intimacy-3', label: 'Lv.3 核心闺蜜' },
  { level: 4, threshold: 500, achievementId: 'ach-intimacy-4', label: 'Lv.4 本命羁绊' },
]);

export const ACHIEVEMENT_SKINS = Object.freeze({
  default: {
    id: 'default',
    name: '经典原版立绘',
    description: '基米窝 5 角色经典星轨日常装束。',
    unlockAchievementId: '',
    releaseAsset: '',
  },
  crown: {
    id: 'crown',
    name: '星冕礼服',
    description: '累计 1,000 次对话解锁 · 5 角色×7 动作华丽星冕礼服全套立绘。',
    unlockAchievementId: 'ach-conv-1000',
    releaseAsset: 'gemineko-skin-crown-v0.9.zip',
  },
  pajama: {
    id: 'pajama',
    name: '居家睡衣派对',
    description: '连续使用 30 天解锁 · 5 角色×7 动作毛茸茸软萌居家睡衣全套立绘。',
    unlockAchievementId: 'ach-streak-30',
    releaseAsset: 'gemineko-skin-pajama-v0.9.zip',
  },
  ultimate: {
    id: 'ultimate',
    name: '反重力星钻终极形态',
    description: '全成就达成解锁 · 5 角色×7 动作终极棱镜星钻觉醒全套立绘。',
    unlockAchievementId: 'ach-platinum',
    releaseAsset: 'gemineko-skin-ultimate-v0.9.zip',
  },
});

export const ACHIEVEMENT_PRESETS = Object.freeze({
  'neon-cream': {
    id: 'neon-cream',
    name: '极光奶霜 Neon Cream',
    scheme: 'light',
    badge: '三日约定解锁',
    unlockAchievementId: 'ach-streak-3',
    swatches: ['#FAF8FF', '#F3EEFF', '#E9DDFB', '#8B5CF6'],
    vars: {
      '--background': '#FAF8FF',
      '--body-background': '#FAF8FF',
      '--foreground': '#231D36',
      '--sidebar': '#F3EEFF',
      '--sidebar-secondary': 'rgba(139, 92, 246, 0.14)',
      '--sidebar-muted': 'rgba(139, 92, 246, 0.06)',
      '--content': '#FAF8FF',
      '--card': '#FFFFFF',
      '--card-border': 'rgba(139, 92, 246, 0.18)',
      '--border': 'rgba(139, 92, 246, 0.12)',
      '--shell': '#FAF8FF',
      '--shell-canvas': '#F3EEFF',
      '--glass': 'rgba(255, 255, 255, 0.92)',
      '--glass-border': 'rgba(139, 92, 246, 0.22)',
      '--link': '#7C3AED',
      '--vscode-editor-background': '#FAF8FF',
      '--vscode-sideBar-background': '#F3EEFF',
      '--sdk-color-surface': '#FFFFFF',
      '--sdk-color-canvas': '#F3EEFF',
      '--sdk-sidebar-bg': '#F3EEFF',
    },
  },
  'star-twilight': {
    id: 'star-twilight',
    name: '星轨暮紫 Twilight',
    scheme: 'dark',
    badge: '七日星轨解锁',
    unlockAchievementId: 'ach-streak-7',
    swatches: ['#100C1D', '#18132B', '#251E42', '#C084FC'],
    vars: {
      '--background': '#130F24',
      '--body-background': '#130F24',
      '--foreground': '#F4ECFF',
      '--sidebar': '#0D0A1A',
      '--sidebar-secondary': 'rgba(192, 132, 252, 0.16)',
      '--sidebar-muted': 'rgba(244, 236, 255, 0.05)',
      '--content': '#130F24',
      '--card': '#1C1634',
      '--card-border': 'rgba(192, 132, 252, 0.24)',
      '--border': 'rgba(192, 132, 252, 0.14)',
      '--shell': '#130F24',
      '--shell-canvas': '#0D0A1A',
      '--glass': 'rgba(28, 22, 52, 0.92)',
      '--glass-border': 'rgba(192, 132, 252, 0.28)',
      '--link': '#C084FC',
      '--vscode-editor-background': '#130F24',
      '--vscode-sideBar-background': '#0D0A1A',
      '--sdk-color-surface': '#1C1634',
      '--sdk-color-canvas': '#0D0A1A',
      '--sdk-sidebar-bg': '#0D0A1A',
    },
  },
  'amber-stage': {
    id: 'amber-stage',
    name: '琥珀提问珀 Amber Stage',
    scheme: 'light',
    badge: '决断瞬间解锁',
    unlockAchievementId: 'ach-first-ask',
    swatches: ['#FFFBF2', '#F9EFE0', '#F2E0C4', '#D97706'],
    vars: {
      '--background': '#FFFBF2',
      '--body-background': '#FFFBF2',
      '--foreground': '#332211',
      '--sidebar': '#F6EBDA',
      '--sidebar-secondary': 'rgba(217, 119, 6, 0.15)',
      '--sidebar-muted': 'rgba(217, 119, 6, 0.06)',
      '--content': '#FFFBF2',
      '--card': '#FFFDF9',
      '--card-border': 'rgba(217, 119, 6, 0.20)',
      '--border': 'rgba(217, 119, 6, 0.12)',
      '--shell': '#FFFBF2',
      '--shell-canvas': '#F6EBDA',
      '--glass': 'rgba(255, 252, 244, 0.94)',
      '--glass-border': 'rgba(217, 119, 6, 0.24)',
      '--link': '#B45309',
      '--vscode-editor-background': '#FFFBF2',
      '--vscode-sideBar-background': '#F6EBDA',
      '--sdk-color-surface': '#FFFDF9',
      '--sdk-color-canvas': '#F6EBDA',
      '--sdk-sidebar-bg': '#F6EBDA',
    },
  },
  'berry-milk': {
    id: 'berry-milk',
    name: '草莓牛奶桃粉 Berry Milk',
    scheme: 'light',
    badge: '亲密 Lv.2 解锁',
    unlockAchievementId: 'ach-intimacy-2',
    swatches: ['#FFF7FA', '#FCEAF1', '#F7D4E3', '#EC4899'],
    vars: {
      '--background': '#FFF7FA',
      '--body-background': '#FFF7FA',
      '--foreground': '#331A26',
      '--sidebar': '#FCEAF1',
      '--sidebar-secondary': 'rgba(236, 72, 153, 0.14)',
      '--sidebar-muted': 'rgba(236, 72, 153, 0.06)',
      '--content': '#FFF7FA',
      '--card': '#FFFFFF',
      '--card-border': 'rgba(236, 72, 153, 0.18)',
      '--border': 'rgba(236, 72, 153, 0.12)',
      '--shell': '#FFF7FA',
      '--shell-canvas': '#FCEAF1',
      '--glass': 'rgba(255, 250, 252, 0.94)',
      '--glass-border': 'rgba(236, 72, 153, 0.22)',
      '--link': '#DB2777',
      '--vscode-editor-background': '#FFF7FA',
      '--vscode-sideBar-background': '#FCEAF1',
      '--sdk-color-surface': '#FFFFFF',
      '--sdk-color-canvas': '#FCEAF1',
      '--sdk-sidebar-bg': '#FCEAF1',
    },
  },
  'red-alert': {
    id: 'red-alert',
    name: '红温警报红 Red Alert',
    scheme: 'dark',
    badge: '十连红温解锁',
    unlockAchievementId: 'ach-error-10',
    swatches: ['#15080B', '#210D13', '#36141D', '#F43F5E'],
    vars: {
      '--background': '#16090D',
      '--body-background': '#16090D',
      '--foreground': '#FFF1F3',
      '--sidebar': '#0F0508',
      '--sidebar-secondary': 'rgba(244, 63, 94, 0.18)',
      '--sidebar-muted': 'rgba(244, 63, 94, 0.06)',
      '--content': '#16090D',
      '--card': '#220E14',
      '--card-border': 'rgba(244, 63, 94, 0.26)',
      '--border': 'rgba(244, 63, 94, 0.16)',
      '--shell': '#16090D',
      '--shell-canvas': '#0F0508',
      '--glass': 'rgba(34, 14, 20, 0.93)',
      '--glass-border': 'rgba(244, 63, 94, 0.30)',
      '--link': '#FB7185',
      '--vscode-editor-background': '#16090D',
      '--vscode-sideBar-background': '#0F0508',
      '--sdk-color-surface': '#220E14',
      '--sdk-color-canvas': '#0F0508',
      '--sdk-sidebar-bg': '#0F0508',
    },
  },
  'cyber-cyan': {
    id: 'cyber-cyan',
    name: '赛博霓虹青 Cyber Cyan',
    scheme: 'dark',
    badge: '暗号大玩家解锁',
    unlockAchievementId: 'ach-kw-all',
    swatches: ['#071217', '#0D1C24', '#132C38', '#22D3EE'],
    vars: {
      '--background': '#081318',
      '--body-background': '#081318',
      '--foreground': '#ECFEFF',
      '--sidebar': '#050D11',
      '--sidebar-secondary': 'rgba(34, 211, 238, 0.16)',
      '--sidebar-muted': 'rgba(34, 211, 238, 0.05)',
      '--content': '#081318',
      '--card': '#0E2029',
      '--card-border': 'rgba(34, 211, 238, 0.24)',
      '--border': 'rgba(34, 211, 238, 0.14)',
      '--shell': '#081318',
      '--shell-canvas': '#050D11',
      '--glass': 'rgba(14, 32, 41, 0.92)',
      '--glass-border': 'rgba(34, 211, 238, 0.28)',
      '--link': '#22D3EE',
      '--vscode-editor-background': '#081318',
      '--vscode-sideBar-background': '#050D11',
      '--sdk-color-surface': '#0E2029',
      '--sdk-color-canvas': '#050D11',
      '--sdk-sidebar-bg': '#050D11',
    },
  },
});

export const ACHIEVEMENT_WALLPAPERS = Object.freeze({
  'builtin-night-nest': { id: 'builtin-night-nest', name: '星夜猫窝', unlockAchievementId: 'ach-streak-30' },
  'builtin-five-rings': { id: 'builtin-five-rings', name: '五星星环', unlockAchievementId: 'ach-all-roles' },
  'builtin-midnight-lamp': { id: 'builtin-midnight-lamp', name: '子夜小夜灯', unlockAchievementId: 'ach-night-owl' },
  'builtin-rose-gold': { id: 'builtin-rose-gold', name: '粉金流心星海', unlockAchievementId: 'ach-intimacy-4' },
});

export const ACHIEVEMENT_CATALOG = Object.freeze([
  {
    id: 'ach-conv-1',
    icon: '🌱',
    title: '初入星巢',
    desc: '累计发起第 1 次有效对话。',
    rewardType: 'title',
    rewardValue: '星巢萌新',
    rewardText: '称号「星巢萌新」',
    target: 1,
    metric: 'conversations',
  },
  {
    id: 'ach-conv-100',
    icon: '💬',
    title: '百炼搭档',
    desc: '累计完成 100 次有效对话。',
    rewardType: 'secret-line',
    rewardValue: 'secret-line-1',
    rewardTitle: '百次共鸣',
    rewardText: '称号「百次共鸣」+ 解锁 5 角色隐藏台词 ①',
    target: 100,
    metric: 'conversations',
  },
  {
    id: 'ach-conv-1000',
    icon: '👑',
    title: '千星羁绊',
    desc: '累计完成 1,000 次有效对话。',
    rewardType: 'skin',
    rewardValue: 'crown',
    rewardTitle: '千星传说',
    rewardText: '全角色×7动作「星冕礼服」皮肤 + 称号「千星传说」',
    target: 1000,
    metric: 'conversations',
    voiceId: 'ach-conv-1000',
  },
  {
    id: 'ach-streak-3',
    icon: '☀️',
    title: '三日约定',
    desc: '连续 3 天活跃使用基米窝。',
    rewardType: 'preset',
    rewardValue: 'neon-cream',
    rewardText: '专属配色「极光奶霜 Neon Cream」',
    target: 3,
    metric: 'streakDays',
  },
  {
    id: 'ach-streak-7',
    icon: '🌌',
    title: '七日星轨',
    desc: '连续 7 天活跃使用基米窝。',
    rewardType: 'secret-line',
    rewardValue: 'secret-line-2',
    rewardPreset: 'star-twilight',
    rewardText: '专属配色「星轨暮紫 Twilight」+ 解锁隐藏台词 ②',
    target: 7,
    metric: 'streakDays',
  },
  {
    id: 'ach-streak-30',
    icon: '🌙',
    title: '月下常驻',
    desc: '连续 30 天活跃使用基米窝。',
    rewardType: 'skin',
    rewardValue: 'pajama',
    rewardWallpaper: 'builtin-night-nest',
    rewardText: '全角色×7动作「居家睡衣派对」皮肤 + 动态壁纸「星夜猫窝」',
    target: 30,
    metric: 'streakDays',
    voiceId: 'ach-streak-30',
  },
  {
    id: 'ach-first-swarm',
    icon: '🐝',
    title: '蜂巢初鸣',
    desc: '首次开启并运行 Swarm 多智能体协作。',
    rewardType: 'title',
    rewardValue: '蜂巢指挥官',
    rewardText: '称号「蜂巢指挥官」',
    target: 1,
    metric: 'hasSwarm',
  },
  {
    id: 'ach-first-ask',
    icon: '❓',
    title: '决断瞬间',
    desc: '首次触发并响应 ask_question 提问舞台。',
    rewardType: 'preset',
    rewardValue: 'amber-stage',
    rewardText: '专属配色「琥珀提问珀 Amber Stage」',
    target: 1,
    metric: 'hasAskQuestion',
  },
  {
    id: 'ach-all-roles',
    icon: '✨',
    title: '五星连珠',
    desc: '在工作区先后切换集齐全部 5 个角色。',
    rewardType: 'secret-line',
    rewardValue: 'secret-line-3',
    rewardWallpaper: 'builtin-five-rings',
    rewardText: '动态壁纸「五星星环」+ 解锁 5 角色隐藏台词 ③',
    target: 5,
    metric: 'seenRoles',
  },
  {
    id: 'ach-night-owl',
    icon: '🦉',
    title: '凌晨三点猫头鹰',
    desc: '在 03:00–03:59 期间进行活跃编码。',
    rewardType: 'wallpaper',
    rewardValue: 'builtin-midnight-lamp',
    rewardTitle: '午夜代码守夜人',
    rewardText: '称号「午夜代码守夜人」+ 深色壁纸「子夜小夜灯」',
    target: 1,
    metric: 'hasNightOwl',
    voiceId: 'ach-night-owl',
  },
  {
    id: 'ach-intimacy-1',
    icon: '🐾',
    title: '亲密 Lv.1 · 初识蹭蹭',
    desc: '累计摸头亲密值达到 10。',
    rewardType: 'title',
    rewardValue: '贴贴入门生',
    rewardText: '称号「贴贴入门生」',
    target: 10,
    metric: 'intimacyTotal',
  },
  {
    id: 'ach-intimacy-2',
    icon: '🍓',
    title: '亲密 Lv.2 · 咕噜常客',
    desc: '累计摸头亲密值达到 50。',
    rewardType: 'preset',
    rewardValue: 'berry-milk',
    rewardText: '专属配色「草莓牛奶桃粉 Berry Milk」',
    target: 50,
    metric: 'intimacyTotal',
  },
  {
    id: 'ach-intimacy-3',
    icon: '💗',
    title: '亲密 Lv.3 · 核心闺蜜',
    desc: '累计摸头亲密值达到 150。',
    rewardType: 'secret-line',
    rewardValue: 'secret-line-4',
    rewardText: '解锁 5 角色隐藏台词 ④（交心私房话）',
    target: 150,
    metric: 'intimacyTotal',
  },
  {
    id: 'ach-intimacy-4',
    icon: '💍',
    title: '亲密 Lv.4 · 本命羁绊',
    desc: '累计摸头亲密值达到 500。',
    rewardType: 'wallpaper',
    rewardValue: 'builtin-rose-gold',
    rewardTitle: '猫窝首席铲屎官',
    rewardText: '称号「猫窝首席铲屎官」+ 动态壁纸「粉金流心星海」',
    target: 500,
    metric: 'intimacyTotal',
  },
  {
    id: 'ach-error-10',
    icon: '🔥',
    title: '十连红温不屈者',
    desc: '同一对话内连续触发工具报错 10 次。',
    rewardType: 'preset',
    rewardValue: 'red-alert',
    rewardTitle: 'Red Alert 收藏家',
    rewardText: '自嘲称号「Red Alert 收藏家」+ 配色「红温警报红」',
    target: 10,
    metric: 'maxConsecutiveErrors',
    voiceId: 'ach-error-10',
  },
  {
    id: 'ach-kw-all',
    icon: '🗣️',
    title: '暗号大玩家',
    desc: '累计触发集齐全部 7 组消息关键词接话。',
    rewardType: 'preset',
    rewardValue: 'cyber-cyan',
    rewardTitle: '猫语八级学者',
    rewardText: '称号「猫语八级学者」+ 配色「赛博霓虹青 Cyber Cyan」',
    target: 7,
    metric: 'seenKeywords',
  },
  {
    id: 'ach-platinum',
    icon: '💎',
    title: '全成就 · 基米殿堂',
    desc: '解锁上述全部 16 项首发成就。',
    rewardType: 'skin',
    rewardValue: 'ultimate',
    rewardTitle: '反重力星主',
    rewardText: '全角色×7动作「反重力星钻终极形态」+ 5 角色大合唱 + 金冠称号「反重力星主」',
    target: 16,
    metric: 'baseUnlockedCount',
    voiceId: 'ach-all-chorus',
  },
]);

export const ALLOWED_ACHIEVEMENT_IDS = new Set(ACHIEVEMENT_CATALOG.map((a) => a.id));

/**
 * 基于统计状态与已解锁列表纯函数判定新解锁的成就 ID（幂等、防重、独立于彩蛋图鉴）。
 * @param {any} stats
 * @param {string[]} currentUnlocked
 * @returns {{ nextUnlocked: string[], newlyUnlocked: string[] }}
 */
export function evaluateAchievements(stats = {}, currentUnlocked = []) {
  const unlockedSet = new Set(
    (Array.isArray(currentUnlocked) ? currentUnlocked : []).filter((id) => ALLOWED_ACHIEVEMENT_IDS.has(id)),
  );
  const s = stats && typeof stats === 'object' ? stats : {};
  const conversations = Math.max(0, Number(s.conversations) || 0);
  const streakDays = Math.max(0, Number(s.streakDays) || 0);
  const intimacyTotal = Math.max(0, Number(s.intimacyTotal) || 0);
  const maxErrors = Math.max(Number(s.maxConsecutiveErrors) || 0, Number(s.consecutiveErrors) || 0);
  const seenRolesCount = Array.isArray(s.seenRoles) ? new Set(s.seenRoles).size : 0;
  const seenKeywordsCount = Array.isArray(s.seenKeywords) ? new Set(s.seenKeywords).size : 0;

  const checks = {
    'ach-conv-1': conversations >= 1,
    'ach-conv-100': conversations >= 100,
    'ach-conv-1000': conversations >= 1000,
    'ach-streak-3': streakDays >= 3,
    'ach-streak-7': streakDays >= 7,
    'ach-streak-30': streakDays >= 30,
    'ach-first-swarm': Boolean(s.hasSwarm),
    'ach-first-ask': Boolean(s.hasAskQuestion),
    'ach-all-roles': seenRolesCount >= 5,
    'ach-night-owl': Boolean(s.hasNightOwl),
    'ach-intimacy-1': intimacyTotal >= 10,
    'ach-intimacy-2': intimacyTotal >= 50,
    'ach-intimacy-3': intimacyTotal >= 150,
    'ach-intimacy-4': intimacyTotal >= 500,
    'ach-error-10': maxErrors >= 10,
    'ach-kw-all': seenKeywordsCount >= 7,
  };

  const newlyUnlocked = [];
  for (const [id, ok] of Object.entries(checks)) {
    if (ok && !unlockedSet.has(id)) {
      unlockedSet.add(id);
      newlyUnlocked.push(id);
    }
  }

  const baseAllDone = ACHIEVEMENT_CATALOG
    .filter((a) => a.id !== 'ach-platinum')
    .every((a) => unlockedSet.has(a.id));
  if (baseAllDone && !unlockedSet.has('ach-platinum')) {
    unlockedSet.add('ach-platinum');
    newlyUnlocked.push('ach-platinum');
  }

  return {
    nextUnlocked: Array.from(unlockedSet),
    newlyUnlocked,
  };
}

/**
 * 汇总某个用户当前已解锁的奖励集合（皮肤、配色、壁纸、称号、隐藏台词）。
 * @param {string[]} unlockedIds
 */
export function collectUnlockedRewards(unlockedIds = []) {
  const set = new Set(Array.isArray(unlockedIds) ? unlockedIds : []);
  const skins = new Set(['default']);
  const presets = new Set();
  const wallpapers = new Set();
  const titles = new Set();
  const secretLines = new Set();

  for (const ach of ACHIEVEMENT_CATALOG) {
    if (!set.has(ach.id)) continue;
    if (ach.rewardType === 'skin' && ach.rewardValue) skins.add(ach.rewardValue);
    if (ach.rewardType === 'preset' && ach.rewardValue) presets.add(ach.rewardValue);
    if (ach.rewardType === 'wallpaper' && ach.rewardValue) wallpapers.add(ach.rewardValue);
    if (ach.rewardType === 'title' && ach.rewardValue) titles.add(ach.rewardValue);
    if (ach.rewardType === 'secret-line' && ach.rewardValue) secretLines.add(ach.rewardValue);
    if (ach.rewardTitle) titles.add(ach.rewardTitle);
    if (ach.rewardPreset) presets.add(ach.rewardPreset);
    if (ach.rewardWallpaper) wallpapers.add(ach.rewardWallpaper);
  }

  return {
    skins: Array.from(skins),
    presets: Array.from(presets),
    wallpapers: Array.from(wallpapers),
    titles: Array.from(titles),
    secretLines: Array.from(secretLines),
  };
}
