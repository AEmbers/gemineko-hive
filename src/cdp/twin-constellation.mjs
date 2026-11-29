/**
 * @file 双子姐姐拥抱星钻的星座拓扑 + 首页精密多层占星法阵 SVG 单一真相源。
 * 供启动动画高潮/收尾与首页常驻占星法阵共同引用。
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
 * 1254×1254 高清双子姐姐原画精确对齐的 72 颗精密天文星座星图拓扑（供 2K/4K 满帧 3D 拉远启动引擎使用）。
 * - focus: 初始微距镜头锁定焦点（右猫耳尖 + 四角星发饰黄金中心）
 * - stars: [x, y, tier(1=一等主星/2=二等骨架星/3=三等细星), tNorm(0~1 逐颗点亮时刻)]
 * - edges: [fromIdx, toIdx, isMain(1=主骨架星轨/0=辅星线)]，均按点亮顺序定向
 */
export const STARTUP_CONSTELLATION_MAP = Object.freeze({
  focus: Object.freeze({ x: 0.5658, y: 0.1035 }),
  stars: Object.freeze([
    [0.5778, 0.012, 1, 0.0], [0.5331, 0.0902, 2, 0.0509], [0.6137, 0.0862, 2, 0.0255], [0.6249, 0.1293, 1, 0.1018],
    [0.672, 0.0654, 2, 0.1273], [0.7103, 0.1261, 2, 0.2291], [0.6736, 0.1836, 2, 0.2036], [0.4948, 0.0942, 2, 0.0764],
    [0.4669, 0.0407, 2, 0.1527], [0.4477, 0.1165, 2, 0.1782], [0.3943, 0.1317, 1, 0.2545], [0.4302, 0.1812, 2, 0.28],
    [0.5603, 0.2291, 2, 0.3], [0.6241, 0.2554, 2, 0.3237], [0.4796, 0.1931, 1, 0.3119], [0.2961, 0.3719, 1, 0.4305],
    [0.66, 0.3432, 1, 0.3949], [0.4884, 0.4988, 1, 0.4424], [0.4876, 0.3464, 2, 0.3712], [0.3807, 0.2745, 2, 0.3593],
    [0.5738, 0.2753, 2, 0.3475], [0.3871, 0.4389, 2, 0.478], [0.5778, 0.4238, 2, 0.4661], [0.3591, 0.2354, 2, 0.4068],
    [0.2602, 0.2737, 2, 0.4898], [0.146, 0.3392, 1, 0.6322], [0.0607, 0.4485, 1, 0.6797], [0.065, 0.568, 2, 0.7983],
    [0.1437, 0.6353, 2, 0.7508], [0.1022, 0.7829, 1, 0.8339], [0.228, 0.545, 2, 0.6559], [0.7534, 0.2067, 2, 0.3831],
    [0.8707, 0.2713, 1, 0.4542], [0.9441, 0.3807, 1, 0.5373], [0.9202, 0.4972, 2, 0.5847], [0.822, 0.5419, 2, 0.5254],
    [0.905, 0.6576, 1, 0.6441], [0.8292, 0.7813, 1, 0.7271], [0.7263, 0.6289, 2, 0.6085], [0.3216, 0.518, 2, 0.7034],
    [0.4174, 0.5547, 2, 0.6915], [0.342, 0.665, 2, 0.8102], [0.5028, 0.6512, 2, 0.7864], [0.6225, 0.6632, 2, 0.7746],
    [0.7079, 0.7717, 2, 0.822], [0.5858, 0.9066, 1, 0.9169], [0.435, 0.8045, 2, 0.8458], [0.5211, 0.9449, 1, 0.9288],
    [0.2426, 0.7087, 2, 0.9051], [0.1381, 0.8029, 1, 0.9763], [0.1955, 0.9194, 2, 1.0], [0.3671, 0.9577, 1, 0.9881],
    [0.4972, 0.2706, 3, 0.3356], [0.6393, 0.4533, 3, 0.5136], [0.3392, 0.8587, 3, 0.9644], [0.6002, 0.5531, 3, 0.7627],
    [0.1429, 0.5419, 3, 0.7153], [0.8651, 0.348, 3, 0.5017], [0.8771, 0.4254, 3, 0.5966], [0.5267, 0.834, 3, 0.9407],
    [0.1325, 0.4485, 3, 0.739], [0.7981, 0.4126, 3, 0.5729], [0.423, 0.7374, 3, 0.8695], [0.5036, 0.7263, 3, 0.8576],
    [0.8492, 0.2035, 3, 0.4186], [0.5754, 0.7821, 3, 0.8932], [0.7334, 0.5116, 3, 0.5492], [0.6712, 0.8476, 3, 0.8814],
    [0.7071, 0.4334, 3, 0.561], [0.1612, 0.7143, 3, 0.9525], [0.7989, 0.6688, 3, 0.6678], [0.2769, 0.4533, 3, 0.6203],
  ]),
  edges: Object.freeze([
    [0, 2, 1], [0, 1, 1], [2, 1, 1], [2, 3, 1], [1, 7, 1], [7, 8, 1], [7, 9, 1], [3, 4, 1], [3, 6, 1], [3, 12, 1],
    [4, 5, 1], [8, 9, 1], [9, 10, 1], [9, 11, 1], [6, 5, 1], [6, 31, 1], [5, 31, 1], [10, 11, 1], [11, 14, 1], [11, 23, 1],
    [12, 14, 1], [12, 13, 1], [12, 52, 0], [14, 20, 1], [14, 19, 1], [14, 18, 1], [13, 20, 1], [52, 18, 0], [20, 16, 1], [19, 23, 1],
    [19, 15, 1], [18, 16, 1], [18, 15, 1], [18, 17, 1], [31, 64, 0], [31, 32, 1], [31, 35, 1], [16, 22, 1], [16, 38, 1], [23, 24, 1],
    [64, 32, 0], [15, 21, 1], [15, 71, 0], [15, 30, 1], [15, 39, 1], [17, 22, 1], [17, 21, 1], [17, 40, 1], [32, 57, 0], [32, 33, 1],
    [22, 53, 0], [22, 38, 1], [24, 25, 1], [57, 61, 0], [57, 58, 0], [53, 68, 0], [53, 55, 0], [35, 66, 0], [35, 34, 1], [35, 38, 1],
    [35, 36, 1], [33, 34, 1], [66, 68, 0], [61, 58, 0], [38, 70, 0], [38, 43, 1], [71, 39, 0], [25, 30, 1], [25, 26, 1], [36, 70, 0],
    [36, 37, 1], [30, 56, 0], [30, 28, 1], [26, 60, 0], [26, 27, 1], [40, 39, 1], [40, 42, 1], [39, 41, 1], [39, 48, 1], [56, 60, 0],
    [56, 27, 0], [28, 27, 1], [28, 29, 1], [28, 69, 0], [55, 43, 0], [43, 42, 1], [43, 44, 1], [43, 46, 1], [42, 41, 1], [42, 46, 1],
    [42, 63, 0], [41, 48, 1], [44, 67, 0], [44, 45, 1], [44, 47, 1], [46, 62, 0], [46, 47, 1], [46, 54, 0], [63, 62, 0], [63, 65, 0],
    [67, 45, 0], [65, 59, 0], [48, 69, 0], [48, 49, 1], [48, 51, 1], [45, 59, 0], [47, 51, 1], [54, 51, 0], [49, 50, 1], [51, 50, 1],
  ]),
});

/**
 * 归一化 `[0, 1]` 坐标系下双子姐姐浮空蜷身拥抱星钻的 34 颗星座主星点。
 */
export const TWIN_CONSTELLATION_STARS = Object.freeze([
  { x: 0.405, y: 0.168, r: 2.8, tier: 1, delay: 0.0 },
  { x: 0.452, y: 0.128, r: 1.9, tier: 2, delay: 0.4 },
  { x: 0.488, y: 0.068, r: 2.3, tier: 2, delay: 0.8 },
  { x: 0.566, y: 0.056, r: 3.1, tier: 1, delay: 1.2 },
  { x: 0.608, y: 0.148, r: 3.3, tier: 1, delay: 1.6 },
  { x: 0.665, y: 0.118, r: 2.1, tier: 2, delay: 2.0 },
  { x: 0.585, y: 0.245, r: 2.2, tier: 2, delay: 2.4 },
  { x: 0.642, y: 0.305, r: 2.4, tier: 2, delay: 2.8 },
  { x: 0.432, y: 0.215, r: 2.5, tier: 1, delay: 0.5 },
  { x: 0.375, y: 0.285, r: 2.0, tier: 2, delay: 1.1 },
  { x: 0.495, y: 0.490, r: 2.6, tier: 1, delay: 1.7 },
  { x: 0.585, y: 0.478, r: 2.1, tier: 2, delay: 2.2 },
  { x: 0.718, y: 0.438, r: 2.3, tier: 2, delay: 2.9 },
  { x: 0.258, y: 0.285, r: 2.4, tier: 2, delay: 0.3 },
  { x: 0.125, y: 0.365, r: 2.8, tier: 1, delay: 1.4 },
  { x: 0.078, y: 0.475, r: 2.2, tier: 2, delay: 2.5 },
  { x: 0.172, y: 0.565, r: 2.5, tier: 1, delay: 3.1 },
  { x: 0.125, y: 0.768, r: 2.9, tier: 1, delay: 0.9 },
  { x: 0.242, y: 0.642, r: 1.7, tier: 3, delay: 2.1 },
  { x: 0.765, y: 0.235, r: 2.5, tier: 2, delay: 0.6 },
  { x: 0.885, y: 0.320, r: 2.9, tier: 1, delay: 1.8 },
  { x: 0.895, y: 0.445, r: 2.2, tier: 2, delay: 2.6 },
  { x: 0.915, y: 0.605, r: 2.6, tier: 1, delay: 3.4 },
  { x: 0.805, y: 0.730, r: 2.8, tier: 1, delay: 1.0 },
  { x: 0.665, y: 0.695, r: 1.8, tier: 3, delay: 2.3 },
  { x: 0.315, y: 0.455, r: 2.5, tier: 1, delay: 0.7 },
  { x: 0.335, y: 0.635, r: 2.0, tier: 2, delay: 1.5 },
  { x: 0.438, y: 0.728, r: 2.4, tier: 2, delay: 2.7 },
  { x: 0.462, y: 0.855, r: 2.1, tier: 2, delay: 3.2 },
  { x: 0.525, y: 0.915, r: 2.7, tier: 1, delay: 1.3 },
  { x: 0.245, y: 0.690, r: 2.0, tier: 2, delay: 1.9 },
  { x: 0.185, y: 0.790, r: 2.5, tier: 1, delay: 2.8 },
  { x: 0.285, y: 0.895, r: 2.2, tier: 2, delay: 3.6 },
  { x: 0.415, y: 0.925, r: 2.9, tier: 1, delay: 0.2 },
]);

/**
 * 双子姐姐守护星座星轨连线。
 */
export const TWIN_CONSTELLATION_EDGES = Object.freeze([
  [0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 19], [1, 8], [4, 6],
  [6, 7], [7, 12], [12, 11], [11, 10], [8, 9], [9, 25],
  [0, 13], [13, 14], [14, 15], [15, 16], [16, 17], [16, 18], [18, 25],
  [19, 20], [20, 21], [21, 22], [22, 23], [23, 24], [24, 10], [7, 21],
  [25, 26], [26, 27], [27, 28], [28, 29], [10, 27],
  [26, 30], [30, 31], [31, 32], [32, 33], [33, 29],
]);

function star4Path(cx, cy, rOuter, rInner) {
  const x = cx.toFixed(1);
  const y = cy.toFixed(1);
  const o = rOuter.toFixed(1);
  const i = rInner.toFixed(1);
  return `M${x} ${(cy - rOuter).toFixed(1)} L${(cx + rInner).toFixed(1)} ${(cy - rInner).toFixed(1)} L${(cx + rOuter).toFixed(1)} ${y} L${(cx + rInner).toFixed(1)} ${(cy + rInner).toFixed(1)} L${x} ${(cy + rOuter).toFixed(1)} L${(cx - rInner).toFixed(1)} ${(cy + rInner).toFixed(1)} L${(cx - rOuter).toFixed(1)} ${y} L${(cx - rInner).toFixed(1)} ${(cy - rInner).toFixed(1)} Z`;
}

/**
 * 构建首页常驻「多层旋转占星法阵 + 月相星轨 + 双子姐姐守护星象」复合 SVG。
 * 中心精确对准 (500, 500)，外环正转、中环反转、内环星象错峰呼吸闪烁。
 * @param {string} [idPrefix='gk-tc']
 * @returns {string}
 */
export function buildConstellationSvgMarkup(idPrefix = 'gk-tc') {
  const gradId = `${idPrefix}-line-grad`;
  const goldGradId = `${idPrefix}-gold-grad`;

  // 1. 外环：72 道精密星盘刻度 + 12 黄道亮星 + 4 主罗盘四角星芒 (R=458 / R=434)
  const outerTicks = [];
  for (let i = 0; i < 72; i++) {
    const rad = (i * 5) * Math.PI / 180;
    const isMajor = i % 6 === 0;
    const isMid = i % 3 === 0;
    const r1 = 456;
    const r2 = isMajor ? 426 : (isMid ? 436 : 445);
    const x1 = (500 + Math.cos(rad) * r1).toFixed(1);
    const y1 = (500 + Math.sin(rad) * r1).toFixed(1);
    const x2 = (500 + Math.cos(rad) * r2).toFixed(1);
    const y2 = (500 + Math.sin(rad) * r2).toFixed(1);
    outerTicks.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke-width="${isMajor ? '1.8' : '1.0'}" opacity="${isMajor ? '0.88' : '0.48'}"/>`);
    if (isMajor) {
      const sx = 500 + Math.cos(rad) * 408;
      const sy = 500 + Math.sin(rad) * 408;
      if (i % 18 === 0) {
        outerTicks.push(`<path d="${star4Path(sx, sy, 11, 2.4)}" fill="url(#${goldGradId})" opacity="0.92"/>`);
      } else {
        outerTicks.push(`<circle cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="2.6" fill="var(--gk-tc-star-2, #BFDBFE)" opacity="0.82"/>`);
      }
    }
  }

  // 2. 中环：神圣八芒星几何阵 + 7 阶月相轨迹弧 (R=356 / R=316)
  const midShapes = [];
  const octPts = (r, offsetDeg) => {
    const pts = [];
    for (let k = 0; k < 4; k++) {
      const a = (offsetDeg + k * 90) * Math.PI / 180;
      pts.push(`${(500 + Math.cos(a) * r).toFixed(1)},${(500 + Math.sin(a) * r).toFixed(1)}`);
    }
    return pts.join(' ');
  };
  midShapes.push(`<circle cx="500" cy="500" r="364" stroke-width="1.25" opacity="0.58"/>`);
  midShapes.push(`<circle cx="500" cy="500" r="348" stroke-width="0.95" stroke-dasharray="4 7" opacity="0.62"/>`);
  midShapes.push(`<polygon points="${octPts(346, 0)}" stroke-width="1.05" opacity="0.44"/>`);
  midShapes.push(`<polygon points="${octPts(346, 45)}" stroke-width="1.05" opacity="0.44"/>`);

  // 下方星轨 7 阶精致月相 (角度 42° ~ 138°)
  const moonAngles = [46, 62, 76, 90, 104, 118, 134];
  const moonR = 304;
  moonAngles.forEach((deg, idx) => {
    const a = deg * Math.PI / 180;
    const mx = 500 + Math.cos(a) * moonR;
    const my = 500 + Math.sin(a) * moonR;
    const mr = idx === 3 ? 11.5 : (idx === 2 || idx === 4 ? 9.5 : 8.0);
    if (idx === 3) {
      // 中央满月 + 星环光圈
      midShapes.push(`<circle cx="${mx.toFixed(1)}" cy="${my.toFixed(1)}" r="${mr}" fill="url(#${goldGradId})" opacity="0.92"/>`);
      midShapes.push(`<circle cx="${mx.toFixed(1)}" cy="${my.toFixed(1)}" r="${(mr + 4.5).toFixed(1)}" stroke="url(#${goldGradId})" stroke-width="0.9" opacity="0.55"/>`);
    } else if (idx < 3) {
      const shift = idx === 0 ? 4.8 : (idx === 1 ? 3.2 : 1.6);
      midShapes.push(`<circle cx="${mx.toFixed(1)}" cy="${my.toFixed(1)}" r="${mr}" fill="var(--gk-tc-star-2, #BFDBFE)" opacity="0.72"/>`);
      midShapes.push(`<circle cx="${(mx + shift).toFixed(1)}" cy="${my.toFixed(1)}" r="${(mr * 0.92).toFixed(1)}" fill="var(--gk-tc-void, #0B0E1C)" opacity="0.86"/>`);
    } else {
      const shift = idx === 6 ? -4.8 : (idx === 5 ? -3.2 : -1.6);
      midShapes.push(`<circle cx="${mx.toFixed(1)}" cy="${my.toFixed(1)}" r="${mr}" fill="var(--gk-tc-star-2, #BFDBFE)" opacity="0.72"/>`);
      midShapes.push(`<circle cx="${(mx + shift).toFixed(1)}" cy="${my.toFixed(1)}" r="${(mr * 0.92).toFixed(1)}" fill="var(--gk-tc-void, #0B0E1C)" opacity="0.86"/>`);
    }
  });

  // 顶部猫耳星徽小星座（贴合参考图上方趣味猫形星象）
  const catConst = [
    [452, 198], [462, 166], [482, 184], [518, 184], [538, 166], [548, 198], [528, 224], [500, 232], [472, 224],
  ];
  const catPoly = catConst.map(([x, y]) => `${x},${y}`).join(' ');
  midShapes.push(`<polygon points="${catPoly}" stroke="url(#${goldGradId})" stroke-width="1.2" opacity="0.72"/>`);
  for (const [cx, cy] of catConst) {
    midShapes.push(`<circle cx="${cx}" cy="${cy}" r="2.2" fill="url(#${goldGradId})" opacity="0.92"/>`);
  }

  // 3. 内层：双子姐姐拥抱剪影星轨（以怀中星钻锚点平移对齐法阵中心 (500,500)，缩放 0.72 恰优雅环抱）
  const scaleC = 0.72;
  const mapPt = (s) => [
    500 + (s.x - SISTER_GEM_ANCHOR.cx) * 1000 * scaleC,
    500 + (s.y - SISTER_GEM_ANCHOR.cy) * 1000 * scaleC,
  ];
  const lines = TWIN_CONSTELLATION_EDGES.map(([aIdx, bIdx]) => {
    const a = TWIN_CONSTELLATION_STARS[aIdx];
    const b = TWIN_CONSTELLATION_STARS[bIdx];
    if (!a || !b) return '';
    const [x1, y1] = mapPt(a);
    const [x2, y2] = mapPt(b);
    return `<line class="gk-tc-edge" x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}"/>`;
  }).join('');

  const stars = TWIN_CONSTELLATION_STARS.map((s) => {
    const [px, py] = mapPt(s);
    const cx = px.toFixed(1);
    const cy = py.toFixed(1);
    const r = (s.r * 1.15).toFixed(2);
    const dur = (4.4 + (s.tier * 0.7) + (s.delay % 1.3)).toFixed(2);
    const delay = (-(s.delay || 0)).toFixed(2);
    const cross = s.tier === 1
      ? `<path class="gk-tc-flare" d="${star4Path(px, py, 8.5, 1.6)}" style="--gk-tc-dur:${dur}s;--gk-tc-delay:${delay}s"/>`
      : '';
    return `<circle class="gk-tc-star is-tier-${s.tier}" cx="${cx}" cy="${cy}" r="${r}" style="--gk-tc-dur:${dur}s;--gk-tc-delay:${delay}s"/>${cross}`;
  }).join('');

  return [
    `<svg class="gk-tc-svg" viewBox="0 0 1000 1000" fill="none" xmlns="http://www.w3.org/2000/svg">`,
    `<defs>`,
    `<linearGradient id="${gradId}" x1="100" y1="80" x2="900" y2="920" gradientUnits="userSpaceOnUse">`,
    `<stop offset="0%" stop-color="var(--gk-tc-line-1, #60A5FA)"/>`,
    `<stop offset="50%" stop-color="var(--gk-tc-line-2, #C084FC)"/>`,
    `<stop offset="100%" stop-color="var(--gk-tc-line-3, #F472B6)"/>`,
    `</linearGradient>`,
    `<linearGradient id="${goldGradId}" x1="160" y1="120" x2="840" y2="880" gradientUnits="userSpaceOnUse">`,
    `<stop offset="0%" stop-color="var(--gk-tc-gold-1, #FDE68A)"/>`,
    `<stop offset="50%" stop-color="var(--gk-tc-line-2, #C084FC)"/>`,
    `<stop offset="100%" stop-color="var(--gk-tc-gold-2, #93C5FD)"/>`,
    `</linearGradient>`,
    `</defs>`,
    `<g class="gk-ac-outer" stroke="url(#${goldGradId})">`,
    `<circle cx="500" cy="500" r="468" stroke-width="1.35" opacity="0.62"/>`,
    `<circle cx="500" cy="500" r="456" stroke-width="0.95" opacity="0.46"/>`,
    `<circle cx="500" cy="500" r="422" stroke-width="0.9" stroke-dasharray="2 6" opacity="0.52"/>`,
    outerTicks.join(''),
    `</g>`,
    `<g class="gk-ac-mid" stroke="url(#${gradId})">`,
    midShapes.join(''),
    `</g>`,
    `<g class="gk-ac-inner">`,
    `<circle cx="500" cy="500" r="244" stroke="url(#${goldGradId})" stroke-width="1.0" stroke-dasharray="8 8" opacity="0.45"/>`,
    `<g class="gk-tc-edges" stroke="url(#${gradId})">${lines}</g>`,
    `<g class="gk-tc-stars">${stars}</g>`,
    `</g>`,
    `</svg>`,
  ].join('');
}
