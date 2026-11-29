/**
 * @file 双子姐姐拥抱星钻的星座拓扑单一真相源。
 * 供启动动画收尾星座化与首页常驻守护星座共同引用，确保颗粒位置与比例完全一致。
 */

/**
 * `assets/sprites/startup-twin-sister.png` (1024×1024) 中双子姐姐怀抱星钻的精确对齐锚点。
 */
export const SISTER_GEM_ANCHOR = Object.freeze({
  cx: 0.480,
  cy: 0.374,
  sizeRatio: 0.355,
  rotateDeg: -10,
});

/**
 * 归一化 `[0, 1]` 坐标系下双子姐姐浮空蜷身拥抱星钻的 34 颗星座主星点。
 * tier: 1（主亮星）, 2（轮廓节点）, 3（微星点缀）
 */
export const TWIN_CONSTELLATION_STARS = Object.freeze([
  // 0-5: 头冠与双猫耳、发髻
  { x: 0.405, y: 0.168, r: 2.8, tier: 1, delay: 0.0 }, // 0 左猫耳尖
  { x: 0.452, y: 0.128, r: 1.9, tier: 2, delay: 0.4 }, // 1 左耳根 / 头顶
  { x: 0.488, y: 0.068, r: 2.3, tier: 2, delay: 0.8 }, // 2 呆毛顶星
  { x: 0.566, y: 0.056, r: 3.1, tier: 1, delay: 1.2 }, // 3 右猫耳尖
  { x: 0.608, y: 0.148, r: 3.3, tier: 1, delay: 1.6 }, // 4 头饰星芒
  { x: 0.665, y: 0.118, r: 2.1, tier: 2, delay: 2.0 }, // 5 丸子头侧髻

  // 6-11: 侧颜、肩颈与环抱双臂（托抱星钻外缘）
  { x: 0.585, y: 0.245, r: 2.2, tier: 2, delay: 2.4 }, // 6 颈侧与下颌
  { x: 0.642, y: 0.305, r: 2.4, tier: 2, delay: 2.8 }, // 7 左肩锁骨
  { x: 0.432, y: 0.215, r: 2.5, tier: 1, delay: 0.5 }, // 8 右手扶钻顶
  { x: 0.375, y: 0.285, r: 2.0, tier: 2, delay: 1.1 }, // 9 右前臂外缘
  { x: 0.495, y: 0.490, r: 2.6, tier: 1, delay: 1.7 }, // 10 左手托钻底
  { x: 0.585, y: 0.478, r: 2.1, tier: 2, delay: 2.2 }, // 11 左手腕
  { x: 0.718, y: 0.438, r: 2.3, tier: 2, delay: 2.9 }, // 12 左肘袖饰

  // 13-18: 左侧飘逸长发与星纱流光弧线
  { x: 0.258, y: 0.285, r: 2.4, tier: 2, delay: 0.3 }, // 13 左侧发冠外弧
  { x: 0.125, y: 0.365, r: 2.8, tier: 1, delay: 1.4 }, // 14 左飘发远点
  { x: 0.078, y: 0.475, r: 2.2, tier: 2, delay: 2.5 }, // 15 左侧最外星纱
  { x: 0.172, y: 0.565, r: 2.5, tier: 1, delay: 3.1 }, // 16 左中星芒垂饰
  { x: 0.125, y: 0.768, r: 2.9, tier: 1, delay: 0.9 }, // 17 左下长纱星坠
  { x: 0.242, y: 0.642, r: 1.7, tier: 3, delay: 2.1 }, // 18 左纱交汇微星

  // 19-24: 右侧飘逸长发与星纱流光弧线
  { x: 0.765, y: 0.235, r: 2.5, tier: 2, delay: 0.6 }, // 19 右侧发梢起弧
  { x: 0.885, y: 0.320, r: 2.9, tier: 1, delay: 1.8 }, // 20 右肩外流光发梢
  { x: 0.895, y: 0.445, r: 2.2, tier: 2, delay: 2.6 }, // 21 右中袖纱翼
  { x: 0.915, y: 0.605, r: 2.6, tier: 1, delay: 3.4 }, // 22 右下星纱外尖
  { x: 0.805, y: 0.730, r: 2.8, tier: 1, delay: 1.0 }, // 23 右侧星坠尾端
  { x: 0.665, y: 0.695, r: 1.8, tier: 3, delay: 2.3 }, // 24 右纱内收节点

  // 25-29: 蜷身膝盖、小腿与短靴足尖
  { x: 0.315, y: 0.455, r: 2.5, tier: 1, delay: 0.7 }, // 25 蜷曲双膝星点
  { x: 0.335, y: 0.635, r: 2.0, tier: 2, delay: 1.5 }, // 26 腿环星扣
  { x: 0.438, y: 0.728, r: 2.4, tier: 2, delay: 2.7 }, // 27 短靴星结
  { x: 0.462, y: 0.855, r: 2.1, tier: 2, delay: 3.2 }, // 28 左足靴尖
  { x: 0.525, y: 0.915, r: 2.7, tier: 1, delay: 1.3 }, // 29 右足靴尖

  // 30-33: 底部彩虹蓬松猫尾弧线
  { x: 0.245, y: 0.690, r: 2.0, tier: 2, delay: 1.9 }, // 30 猫尾起弧
  { x: 0.185, y: 0.790, r: 2.5, tier: 1, delay: 2.8 }, // 31 猫尾外弯
  { x: 0.285, y: 0.895, r: 2.2, tier: 2, delay: 3.6 }, // 32 猫尾下缘
  { x: 0.415, y: 0.925, r: 2.9, tier: 1, delay: 0.2 }, // 33 猫尾末梢亮星
]);

/**
 * 双子姐姐守护星座星轨连线（星钻核心区域刻意保持通透留白）。
 */
export const TWIN_CONSTELLATION_EDGES = Object.freeze([
  // 头冠、双猫耳与头饰星芒
  [0, 1],
  [1, 2],
  [2, 3],
  [3, 4],
  [4, 5],
  [5, 19],
  [1, 8],
  [4, 6],
  // 颈肩与怀抱双臂弧线
  [6, 7],
  [7, 12],
  [12, 11],
  [11, 10],
  [8, 9],
  [9, 25],
  // 左侧飘逸长发与星纱流线
  [0, 13],
  [13, 14],
  [14, 15],
  [15, 16],
  [16, 17],
  [16, 18],
  [18, 25],
  // 右侧长发与星纱流线
  [19, 20],
  [20, 21],
  [21, 22],
  [22, 23],
  [23, 24],
  [24, 10],
  [7, 21],
  // 蜷身腿部与短靴足尖
  [25, 26],
  [26, 27],
  [27, 28],
  [28, 29],
  [10, 27],
  // 底部猫尾星弧
  [26, 30],
  [30, 31],
  [31, 32],
  [32, 33],
  [33, 29],
]);

/**
 * 生成供首页常驻守护星座内联使用的轻量 SVG 标记。
 * @param {string} [idPrefix='gk-tc']
 * @returns {string}
 */
export function buildConstellationSvgMarkup(idPrefix = 'gk-tc') {
  const gradId = `${idPrefix}-line-grad`;
  const lines = TWIN_CONSTELLATION_EDGES.map(([aIdx, bIdx]) => {
    const a = TWIN_CONSTELLATION_STARS[aIdx];
    const b = TWIN_CONSTELLATION_STARS[bIdx];
    if (!a || !b) return '';
    const x1 = (a.x * 1000).toFixed(1);
    const y1 = (a.y * 1000).toFixed(1);
    const x2 = (b.x * 1000).toFixed(1);
    const y2 = (b.y * 1000).toFixed(1);
    return `<line class="gk-tc-edge" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
  }).join('');

  const stars = TWIN_CONSTELLATION_STARS.map((s) => {
    const cx = (s.x * 1000).toFixed(1);
    const cy = (s.y * 1000).toFixed(1);
    const r = (s.r * 1.45).toFixed(2);
    const dur = (4.6 + (s.tier * 0.75) + (s.delay % 1.3)).toFixed(2);
    const delay = (-(s.delay || 0)).toFixed(2);
    const cross = s.tier === 1
      ? `<path class="gk-tc-flare" d="M${cx} ${(s.y * 1000 - 9.5).toFixed(1)} L${(s.x * 1000 + 1.8).toFixed(1)} ${(s.y * 1000 - 1.8).toFixed(1)} L${(s.x * 1000 + 9.5).toFixed(1)} ${cy} L${(s.x * 1000 + 1.8).toFixed(1)} ${(s.y * 1000 + 1.8).toFixed(1)} L${cx} ${(s.y * 1000 + 9.5).toFixed(1)} L${(s.x * 1000 - 1.8).toFixed(1)} ${(s.y * 1000 + 1.8).toFixed(1)} L${(s.x * 1000 - 9.5).toFixed(1)} ${cy} L${(s.x * 1000 - 1.8).toFixed(1)} ${(s.y * 1000 - 1.8).toFixed(1)} Z" style="--gk-tc-dur:${dur}s;--gk-tc-delay:${delay}s"/>`
      : '';
    return `<circle class="gk-tc-star is-tier-${s.tier}" cx="${cx}" cy="${cy}" r="${r}" style="--gk-tc-dur:${dur}s;--gk-tc-delay:${delay}s"/>${cross}`;
  }).join('');

  return [
    `<svg class="gk-tc-svg" viewBox="0 0 1000 1000" fill="none" xmlns="http://www.w3.org/2000/svg">`,
    `<defs><linearGradient id="${gradId}" x1="120" y1="80" x2="880" y2="920" gradientUnits="userSpaceOnUse">`,
    `<stop offset="0%" stop-color="var(--gk-tc-line-1, #60A5FA)"/>`,
    `<stop offset="52%" stop-color="var(--gk-tc-line-2, #A855F7)"/>`,
    `<stop offset="100%" stop-color="var(--gk-tc-line-3, #F472B6)"/>`,
    `</linearGradient></defs>`,
    `<g class="gk-tc-edges" stroke="url(#${gradId})">${lines}</g>`,
    `<g class="gk-tc-stars">${stars}</g>`,
    `</svg>`,
  ].join('');
}
