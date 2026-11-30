/**
 * @file 首页极简光学美学「全主题自适应 · 浅薄羽化双层光晕 × 横向棱镜光束 × 疏朗微星」SVG 单一真相源。
 * - 深色系：深空星核广角镜头自然折射光晕；
 * - 浅色系：阳光穿过 3D 晶透星钻在纯白/奶霜画布上折射出的清透水彩棱镜彩晕；
 * 所有色值均通过 CSS 变量联动当前主题与角色调色板（--gk-role-primary/accent2/accent3），零硬边实线。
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

/**
 * 构建首页星钻后方「全主题自适应 · 浅薄羽化双层光晕 + 横向棱镜眩光束 + 疏朗微星」SVG。
 * 零硬边实线，深浅主题自动切换色温、混合模式与微星明度。
 * @param {string} [idPrefix='gk-tc']
 * @returns {string}
 */
export function buildConstellationSvgMarkup(idPrefix = 'gk-tc') {
  const ringOuterGrad = `${idPrefix}-ring-outer`;
  const ringInnerGrad = `${idPrefix}-ring-inner`;
  const beamGrad = `${idPrefix}-beam-grad`;
  const coreGlowGrad = `${idPrefix}-core-glow`;
  const blurWide = `${idPrefix}-blur-wide`;
  const blurMid = `${idPrefix}-blur-mid`;
  const blurBeam = `${idPrefix}-blur-beam`;

  // 极克制疏朗的 16 颗景深微星（全部使用主题自适应星色槽 a/b/c，深色为星辉、浅色为清透水晶微尘）
  const sparseStars = [
    [132, 186, 1.9, 'a', 0.44, 6.4, -1.2],
    [846, 168, 2.2, 'a', 0.50, 5.8, -2.5],
    [224, 92, 1.3, 'b', 0.34, 7.2, -0.7],
    [764, 96, 1.5, 'c', 0.38, 6.6, -3.3],
    [86, 424, 1.6, 'a', 0.36, 6.0, -1.9],
    [916, 392, 1.8, 'c', 0.40, 6.2, -4.1],
    [118, 668, 1.7, 'b', 0.38, 7.0, -2.8],
    [884, 648, 1.6, 'c', 0.38, 5.9, -0.9],
    [196, 842, 1.8, 'a', 0.40, 6.5, -3.6],
    [806, 836, 1.6, 'c', 0.36, 7.4, -1.5],
    [318, 164, 1.2, 'a', 0.32, 6.8, -1.7],
    [702, 158, 1.3, 'c', 0.34, 5.7, -3.9],
    [164, 536, 1.2, 'b', 0.30, 7.3, -0.5],
    [838, 542, 1.3, 'a', 0.32, 6.4, -2.9],
    [262, 734, 1.4, 'b', 0.34, 5.9, -1.4],
    [736, 742, 1.5, 'c', 0.36, 6.7, -4.0],
  ];

  const starVarMap = {
    a: 'var(--gk-tc-star-1, #E0F2FE)',
    b: 'var(--gk-tc-star-2, #C4B5FD)',
    c: 'var(--gk-tc-star-3, #F9A8D4)',
  };

  const starMarkup = sparseStars
    .map(([x, y, r, slot, op, dur, delay]) =>
      `<circle class="gk-tc-star" cx="${x}" cy="${y}" r="${r}" fill="${starVarMap[slot]}" opacity="${op}" style="--gk-tc-dur:${dur}s;--gk-tc-delay:${delay}s"/>`,
    )
    .join('');

  return `<svg class="gk-tc-svg" viewBox="0 0 1000 1000" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">` +
    `<defs>` +
      `<linearGradient id="${ringOuterGrad}" x1="110" y1="260" x2="890" y2="740" gradientUnits="userSpaceOnUse">` +
        `<stop offset="0%" stop-color="var(--gk-tc-line-1, #38BDF8)" stop-opacity="0.78"/>` +
        `<stop offset="50%" stop-color="var(--gk-tc-line-2, #8B5CF6)" stop-opacity="0.58"/>` +
        `<stop offset="100%" stop-color="var(--gk-tc-line-3, #F43F8E)" stop-opacity="0.82"/>` +
      `</linearGradient>` +
      `<linearGradient id="${ringInnerGrad}" x1="200" y1="740" x2="800" y2="260" gradientUnits="userSpaceOnUse">` +
        `<stop offset="0%" stop-color="var(--gk-tc-line-1, #38BDF8)" stop-opacity="0.72"/>` +
        `<stop offset="50%" stop-color="var(--gk-tc-line-2, #818CF8)" stop-opacity="0.54"/>` +
        `<stop offset="100%" stop-color="var(--gk-tc-line-3, #EC4899)" stop-opacity="0.76"/>` +
      `</linearGradient>` +
      `<linearGradient id="${beamGrad}" x1="120" y1="500" x2="880" y2="500" gradientUnits="userSpaceOnUse">` +
        `<stop offset="0%" stop-color="var(--gk-tc-line-1, #38BDF8)" stop-opacity="0"/>` +
        `<stop offset="22%" stop-color="var(--gk-tc-line-1, #38BDF8)" stop-opacity="0.58"/>` +
        `<stop offset="46%" stop-color="var(--gk-tc-beam-core-l, #E0F2FE)" stop-opacity="0.82"/>` +
        `<stop offset="54%" stop-color="var(--gk-tc-beam-core-r, #FCE7F3)" stop-opacity="0.82"/>` +
        `<stop offset="78%" stop-color="var(--gk-tc-line-3, #F43F8E)" stop-opacity="0.58"/>` +
        `<stop offset="100%" stop-color="var(--gk-tc-line-3, #F43F8E)" stop-opacity="0"/>` +
      `</linearGradient>` +
      `<radialGradient id="${coreGlowGrad}" cx="50%" cy="50%" r="50%">` +
        `<stop offset="0%" stop-color="var(--gk-tc-line-2, #818CF8)" stop-opacity="0.22"/>` +
        `<stop offset="42%" stop-color="var(--gk-tc-line-1, #38BDF8)" stop-opacity="0.10"/>` +
        `<stop offset="72%" stop-color="var(--gk-tc-line-3, #EC4899)" stop-opacity="0.04"/>` +
        `<stop offset="100%" stop-color="var(--gk-tc-line-3, #EC4899)" stop-opacity="0"/>` +
      `</radialGradient>` +
      `<filter id="${blurWide}" x="-35%" y="-35%" width="170%" height="170%"><feGaussianBlur stdDeviation="15"/></filter>` +
      `<filter id="${blurMid}" x="-25%" y="-25%" width="150%" height="150%"><feGaussianBlur stdDeviation="4.2"/></filter>` +
      `<filter id="${blurBeam}" x="-15%" y="-500%" width="130%" height="1100%"><feGaussianBlur stdDeviation="5.5"/></filter>` +
    `</defs>` +
    // 中心自然星核空气柔晕
    `<circle class="gk-ac-core-glow" cx="500" cy="500" r="415" fill="url(#${coreGlowGrad})"/>` +
    // 外置静止柔光底环（单次光栅化缓存，消除旋转层每帧 feGaussianBlur 重算）
    `<g class="gk-ac-halo-static" aria-hidden="true">` +
      `<circle cx="500" cy="500" r="392" stroke="url(#${ringOuterGrad})" stroke-width="26" opacity="0.16" filter="url(#${blurWide})"/>` +
      `<circle cx="500" cy="500" r="282" stroke="url(#${ringInnerGrad})" stroke-width="28" opacity="0.19" filter="url(#${blurWide})"/>` +
    `</g>` +
    // 外层极薄光学折射矢量旋转环（无 filter，宽窄多阶羽化渐变环同步旋转保持色相流转层次）
    `<g class="gk-ac-outer">` +
      `<circle cx="500" cy="500" r="392" stroke="url(#${ringOuterGrad})" stroke-width="34" opacity="0.055"/>` +
      `<circle cx="500" cy="500" r="392" stroke="url(#${ringOuterGrad})" stroke-width="22" opacity="0.08"/>` +
      `<circle cx="500" cy="500" r="392" stroke="url(#${ringOuterGrad})" stroke-width="12" opacity="0.11"/>` +
      `<circle cx="500" cy="500" r="392" stroke="url(#${ringOuterGrad})" stroke-width="5.5" opacity="0.24"/>` +
      `<circle cx="500" cy="500" r="392" stroke="url(#${ringOuterGrad})" stroke-width="2" opacity="0.30"/>` +
    `</g>` +
    // 内层极薄光学折射矢量旋转环（无 filter，多阶羽化渐变环同步旋转保持流光层次）
    `<g class="gk-ac-mid">` +
      `<circle cx="500" cy="500" r="282" stroke="url(#${ringInnerGrad})" stroke-width="36" opacity="0.06"/>` +
      `<circle cx="500" cy="500" r="282" stroke="url(#${ringInnerGrad})" stroke-width="24" opacity="0.085"/>` +
      `<circle cx="500" cy="500" r="282" stroke="url(#${ringInnerGrad})" stroke-width="14" opacity="0.12"/>` +
      `<circle cx="500" cy="500" r="282" stroke="url(#${ringInnerGrad})" stroke-width="6.5" opacity="0.22"/>` +
      `<circle cx="500" cy="500" r="282" stroke="url(#${ringInnerGrad})" stroke-width="2.2" opacity="0.28"/>` +
    `</g>` +
    // 横向棱镜镜头眩光束
    `<g class="gk-ac-beam">` +
      `<line x1="110" y1="500" x2="890" y2="500" stroke="url(#${beamGrad})" stroke-width="11" opacity="0.34" filter="url(#${blurBeam})"/>` +
      `<line x1="148" y1="500" x2="852" y2="500" stroke="url(#${beamGrad})" stroke-width="2.2" opacity="0.72" filter="url(#${blurMid})"/>` +
      `<line x1="210" y1="500" x2="790" y2="500" stroke="url(#${beamGrad})" stroke-width="1.3" opacity="0.78"/>` +
    `</g>` +
    // 疏朗克制的景深微星
    `<g class="gk-ac-stars">${starMarkup}</g>` +
    `</svg>`;
}
