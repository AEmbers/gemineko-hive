/**
 * @file 首页极简美学「双层炫彩光环 × 横向光学星束 × 疏朗微星」SVG 与启动动画拓扑单一真相源。
 * 摒弃繁杂占星刻度，以极克制的青蓝→紫罗兰→玫瑰粉渐变双环与横向镜头眩光束托衬居中星钻。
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
 * 保留向后兼容导出。
 */
export const TWIN_CONSTELLATION_STARS = Object.freeze([]);
export const TWIN_CONSTELLATION_EDGES = Object.freeze([]);

function star4Path(cx, cy, rOuter, rInner) {
  const x = cx.toFixed(1);
  const y = cy.toFixed(1);
  return `M${x} ${(cy - rOuter).toFixed(1)} L${(cx + rInner).toFixed(1)} ${(cy - rInner).toFixed(1)} L${(cx + rOuter).toFixed(1)} ${y} L${(cx + rInner).toFixed(1)} ${(cy + rInner).toFixed(1)} L${x} ${(cy + rOuter).toFixed(1)} L${(cx - rInner).toFixed(1)} ${(cy + rInner).toFixed(1)} L${(cx - rOuter).toFixed(1)} ${y} L${(cx - rInner).toFixed(1)} ${(cy - rInner).toFixed(1)} Z`;
}

/**
 * 构建首页星钻后方极简美学「双层渐变光环 + 横向光学星束 + 疏朗星尘」SVG。
 * 中心精确对准 (500, 500)，外环 R=396、内环 R=292，与 208px 居中星钻构成黄金比例。
 * @param {string} [idPrefix='gk-tc']
 * @returns {string}
 */
export function buildConstellationSvgMarkup(idPrefix = 'gk-tc') {
  const ringOuterGrad = `${idPrefix}-ring-outer`;
  const ringInnerGrad = `${idPrefix}-ring-inner`;
  const beamGrad = `${idPrefix}-beam-grad`;
  const coreGlowGrad = `${idPrefix}-core-glow`;
  const blurSoft = `${idPrefix}-blur-soft`;
  const blurBeam = `${idPrefix}-blur-beam`;

  // 疏朗克制的 22 颗外围景深微星（大小、亮度、色温与呼吸节奏错落分布，绝不花哨）
  const sparseStars = [
    // [x, y, r, color, opacity, isFlare, dur, delay]
    [138, 178, 2.2, '#EAF2FF', 0.62, false, 6.2, -1.1],
    [842, 162, 2.8, '#E0F2FE', 0.72, true, 5.4, -2.4],
    [212, 82, 1.5, '#C4B5FD', 0.45, false, 7.1, -0.6],
    [762, 88, 1.8, '#FBCFE8', 0.50, false, 6.6, -3.2],
    [72, 412, 2.0, '#7DD3FC', 0.48, false, 5.8, -1.9],
    [926, 386, 2.4, '#F9A8D4', 0.56, true, 6.0, -4.1],
    [104, 658, 2.3, '#A5B4FC', 0.52, false, 6.9, -2.7],
    [892, 642, 1.9, '#FDE68A', 0.54, false, 5.7, -0.8],
    [186, 844, 2.5, '#93C5FD', 0.58, true, 6.4, -3.5],
    [814, 838, 2.1, '#F472B6', 0.52, false, 7.3, -1.4],
    [328, 922, 1.5, '#EAF2FF', 0.42, false, 6.1, -2.2],
    [682, 914, 1.7, '#C4B5FD', 0.46, false, 5.9, -4.5],
    [296, 152, 1.4, '#7DD3FC', 0.44, false, 6.8, -1.6],
    [714, 146, 1.6, '#FBCFE8', 0.48, false, 5.5, -3.8],
    [154, 528, 1.3, '#EAF2FF', 0.38, false, 7.4, -0.4],
    [848, 536, 1.4, '#BAE6FD', 0.42, false, 6.3, -2.9],
    [248, 728, 1.6, '#DDD6FE', 0.46, false, 5.6, -1.3],
    [746, 736, 1.8, '#FBCFE8', 0.48, false, 6.7, -4.0],
    [418, 86, 1.3, '#E0F2FE', 0.40, false, 7.0, -2.1],
    [594, 78, 1.5, '#FDE68A', 0.44, false, 6.2, -0.9],
    [64, 268, 1.4, '#C4B5FD', 0.36, false, 7.5, -3.1],
    [938, 262, 1.5, '#93C5FD', 0.40, false, 6.5, -1.8],
  ];

  const starMarkup = sparseStars
    .map(([x, y, r, col, op, isFlare, dur, delay]) => {
      if (isFlare) {
        return `<g class="gk-tc-flare" style="--gk-tc-dur:${dur}s;--gk-tc-delay:${delay}s">` +
          `<path d="${star4Path(x, y, r * 3.8, r * 0.45)}" fill="${col}" opacity="${op}"/>` +
          `<circle cx="${x}" cy="${y}" r="${(r * 0.72).toFixed(1)}" fill="#FFFFFF" opacity="${Math.min(1, op + 0.25).toFixed(2)}"/>` +
          `</g>`;
      }
      return `<circle class="gk-tc-star" cx="${x}" cy="${y}" r="${r}" fill="${col}" opacity="${op}" style="--gk-tc-dur:${dur}s;--gk-tc-delay:${delay}s"/>`;
    })
    .join('');

  return `<svg class="gk-tc-svg" viewBox="0 0 1000 1000" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">` +
    `<defs>` +
      `<linearGradient id="${ringOuterGrad}" x1="120" y1="220" x2="880" y2="780" gradientUnits="userSpaceOnUse">` +
        `<stop offset="0%" stop-color="var(--gk-tc-line-1, #38BDF8)" stop-opacity="0.72"/>` +
        `<stop offset="50%" stop-color="var(--gk-tc-line-2, #A78BFA)" stop-opacity="0.58"/>` +
        `<stop offset="100%" stop-color="var(--gk-tc-line-3, #F472B6)" stop-opacity="0.72"/>` +
      `</linearGradient>` +
      `<linearGradient id="${ringInnerGrad}" x1="210" y1="760" x2="790" y2="240" gradientUnits="userSpaceOnUse">` +
        `<stop offset="0%" stop-color="var(--gk-tc-line-1, #38BDF8)" stop-opacity="0.55"/>` +
        `<stop offset="52%" stop-color="var(--gk-tc-line-2, #C084FC)" stop-opacity="0.46"/>` +
        `<stop offset="100%" stop-color="var(--gk-tc-line-3, #F472B6)" stop-opacity="0.62"/>` +
      `</linearGradient>` +
      `<linearGradient id="${beamGrad}" x1="36" y1="500" x2="964" y2="500" gradientUnits="userSpaceOnUse">` +
        `<stop offset="0%" stop-color="var(--gk-tc-line-1, #38BDF8)" stop-opacity="0"/>` +
        `<stop offset="22%" stop-color="var(--gk-tc-line-1, #38BDF8)" stop-opacity="0.62"/>` +
        `<stop offset="46%" stop-color="#FFFFFF" stop-opacity="0.92"/>` +
        `<stop offset="54%" stop-color="#FFFFFF" stop-opacity="0.92"/>` +
        `<stop offset="78%" stop-color="var(--gk-tc-line-3, #F472B6)" stop-opacity="0.62"/>` +
        `<stop offset="100%" stop-color="var(--gk-tc-line-3, #F472B6)" stop-opacity="0"/>` +
      `</linearGradient>` +
      `<radialGradient id="${coreGlowGrad}" cx="50%" cy="50%" r="50%">` +
        `<stop offset="0%" stop-color="var(--gk-tc-line-2, #818CF8)" stop-opacity="0.28"/>` +
        `<stop offset="48%" stop-color="var(--gk-tc-line-1, #38BDF8)" stop-opacity="0.11"/>` +
        `<stop offset="78%" stop-color="var(--gk-tc-line-3, #F472B6)" stop-opacity="0.04"/>` +
        `<stop offset="100%" stop-color="var(--gk-tc-line-3, #F472B6)" stop-opacity="0"/>` +
      `</radialGradient>` +
      `<filter id="${blurSoft}" x="-25%" y="-25%" width="150%" height="150%"><feGaussianBlur stdDeviation="8"/></filter>` +
      `<filter id="${blurBeam}" x="-15%" y="-400%" width="130%" height="900%"><feGaussianBlur stdDeviation="4.5"/></filter>` +
    `</defs>` +
    // 中心柔和极简星核雾晕
    `<circle class="gk-ac-core-glow" cx="500" cy="500" r="410" fill="url(#${coreGlowGrad})"/>` +
    // 外层极简双环：柔和漫射晕层 + 极细锐利星环
    `<g class="gk-ac-outer">` +
      `<circle cx="500" cy="500" r="396" stroke="url(#${ringOuterGrad})" stroke-width="10" opacity="0.24" filter="url(#${blurSoft})"/>` +
      `<circle cx="500" cy="500" r="396" stroke="url(#${ringOuterGrad})" stroke-width="1.6" opacity="0.82"/>` +
    `</g>` +
    // 内层极简细环：柔和漫射晕层 + 细腻内环
    `<g class="gk-ac-mid">` +
      `<circle cx="500" cy="500" r="292" stroke="url(#${ringInnerGrad})" stroke-width="8" opacity="0.22" filter="url(#${blurSoft})"/>` +
      `<circle cx="500" cy="500" r="292" stroke="url(#${ringInnerGrad})" stroke-width="1.35" opacity="0.72"/>` +
    `</g>` +
    // 横向青蓝↔粉紫光学镜头眩光束（穿过星钻腰线）
    `<g class="gk-ac-beam">` +
      `<line x1="36" y1="500" x2="964" y2="500" stroke="url(#${beamGrad})" stroke-width="10" opacity="0.34" filter="url(#${blurBeam})"/>` +
      `<line x1="68" y1="500" x2="932" y2="500" stroke="url(#${beamGrad})" stroke-width="2.1" opacity="0.90"/>` +
    `</g>` +
    // 疏朗克制的景深微星
    `<g class="gk-ac-stars">${starMarkup}</g>` +
    `</svg>`;
}
