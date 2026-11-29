/**
 * @file 首页全屏巨型「侧身仰望星空哈基米」星图 SVG 与启动动画拓扑单一真相源。
 * 彻底取代旧版小尺寸圆盘占星法阵，基于参考图 A 采样 572 颗多星等炫彩活星与 140 条天文几何连线，
 * 与 `assets/sprites/home-constellation-trails.webp` 1:1 像素对齐，铺满整个首页视口画布。
 */

import { HOME_CONSTELLATION_MAP } from './home-constellation-map.mjs';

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
export { HOME_CONSTELLATION_MAP } from './home-constellation-map.mjs';

/**
 * 保留向后兼容导出（避免历史引用断裂）。
 */
export const TWIN_CONSTELLATION_STARS = Object.freeze([]);
export const TWIN_CONSTELLATION_EDGES = Object.freeze([]);

function star4Path(cx, cy, rOuter, rInner) {
  const x = cx.toFixed(1);
  const y = cy.toFixed(1);
  return `M${x} ${(cy - rOuter).toFixed(1)} L${(cx + rInner).toFixed(1)} ${(cy - rInner).toFixed(1)} L${(cx + rOuter).toFixed(1)} ${y} L${(cx + rInner).toFixed(1)} ${(cy + rInner).toFixed(1)} L${x} ${(cy + rOuter).toFixed(1)} L${(cx - rInner).toFixed(1)} ${(cy + rInner).toFixed(1)} L${(cx - rOuter).toFixed(1)} ${y} L${(cx - rInner).toFixed(1)} ${(cy - rInner).toFixed(1)} Z`;
}

/**
 * 构建铺满 16:9 首页视口的巨型「侧身抬头仰望右上星空 · 胸部至头部哈基米」活星与几何星轨 SVG。
 * 采用 `viewBox="0 0 1600 900"` 与 `preserveAspectRatio="xMidYMid slice"`，自动无黑边铺满任意宽屏画布。
 * @param {string} [idPrefix='gk-tc']
 * @returns {string}
 */
export function buildConstellationSvgMarkup(idPrefix = 'gk-tc') {
  const { vw, vh, palette, stars, edges } = HOME_CONSTELLATION_MAP;
  const glowFilterId = `${idPrefix}-star-glow`;

  // 1. 140 条天文几何星轨连线（沿哈基米轮廓与银河发浪分布）
  const edgeLines = [];
  for (let i = 0; i < edges.length; i++) {
    const [u, v] = edges[i];
    const a = stars[u];
    const b = stars[v];
    if (!a || !b) continue;
    const col = palette[a[3]] || '#EAF2FF';
    const isMajor = a[2] === 1 || b[2] === 1;
    edgeLines.push(
      `<line class="gk-tc-edge" x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="${col}" stroke-width="${isMajor ? '1.1' : '0.75'}" opacity="${isMajor ? '0.46' : '0.26'}"/>`,
    );
  }

  // 2. 572 颗原位采样多星等炫彩活星（含错峰呼吸闪烁周期）
  const starNodes = [];
  for (let i = 0; i < stars.length; i++) {
    const [x, y, tier, cidx, r, phase] = stars[i];
    const col = palette[cidx] || '#EAF2FF';
    const dur = (3.8 + (i % 7) * 0.65).toFixed(2);
    const delay = (-(phase / 6.28) * Number(dur)).toFixed(2);
    if (tier === 1) {
      const arm = Math.max(10, r * 6.4);
      const armIn = Math.max(1.2, r * 0.50);
      const armW = arm * 0.56;
      const armWi = armIn * 0.72;
      starNodes.push(
        `<g class="gk-tc-flare" style="--gk-tc-dur:${dur}s;--gk-tc-delay:${delay}s">` +
        `<circle cx="${x}" cy="${y}" r="${(r * 2.9).toFixed(1)}" fill="${col}" opacity="0.30" filter="url(#${glowFilterId})"/>` +
        `<path d="${star4Path(x, y, arm, armIn)}" fill="${col}" opacity="0.88"/>` +
        `<path d="${star4Path(x, y, armW, armWi)}" fill="#FFFFFF" opacity="0.96"/>` +
        `<circle cx="${x}" cy="${y}" r="${(r * 0.85).toFixed(1)}" fill="#FFFFFF"/>` +
        `</g>`,
      );
    } else if (tier === 2) {
      const arm = (r * 3.1).toFixed(1);
      const x1 = (x - Number(arm)).toFixed(1);
      const x2 = (x + Number(arm)).toFixed(1);
      const y1 = (y - Number(arm)).toFixed(1);
      const y2 = (y + Number(arm)).toFixed(1);
      starNodes.push(
        `<g class="gk-tc-star is-tier-2" style="--gk-tc-dur:${dur}s;--gk-tc-delay:${delay}s">` +
        `<line x1="${x1}" y1="${y}" x2="${x2}" y2="${y}" stroke="${col}" stroke-width="0.85" opacity="0.68"/>` +
        `<line x1="${x}" y1="${y1}" x2="${x}" y2="${y2}" stroke="${col}" stroke-width="0.85" opacity="0.68"/>` +
        `<circle cx="${x}" cy="${y}" r="${(r * 0.92).toFixed(2)}" fill="#FFFFFF" opacity="0.95"/>` +
        `<circle cx="${x}" cy="${y}" r="${(r * 2.0).toFixed(1)}" fill="${col}" opacity="0.28"/>` +
        `</g>`,
      );
    } else if (tier === 3) {
      starNodes.push(
        `<circle class="gk-tc-star is-tier-3" cx="${x}" cy="${y}" r="${r}" fill="${col}" opacity="0.82" style="--gk-tc-dur:${dur}s;--gk-tc-delay:${delay}s"/>`,
      );
    } else {
      starNodes.push(
        `<circle class="gk-tc-star is-tier-4" cx="${x}" cy="${y}" r="${r}" fill="${col}" opacity="0.56" style="--gk-tc-dur:${dur}s;--gk-tc-delay:${delay}s"/>`,
      );
    }
  }

  return `<svg class="gk-tc-svg" viewBox="0 0 ${vw} ${vh}" preserveAspectRatio="xMidYMid slice" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">` +
    `<defs><filter id="${glowFilterId}" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="2.6"/></filter></defs>` +
    `<g class="gk-hc-edges">${edgeLines.join('')}</g>` +
    `<g class="gk-hc-stars">${starNodes.join('')}</g>` +
    `</svg>`;
}
