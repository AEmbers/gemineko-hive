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

export { STARTUP_CONSTELLATION_MAP } from './startup-constellation-map.mjs';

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
