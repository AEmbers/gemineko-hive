/**
 * @file Antigravity 主窗口「5 角色二次元视觉母题 × 光学玻璃质感 × 哈基米星空猫窝」全量皮肤与联动彩蛋引擎
 * 参考真实宿主 CSS Token 与 data-testid 选择器深度适配全界面（支持 CDP 注入与可选极薄 app.asar 原生引导）。
 */

import { BRAND_META } from '../meta/brand.mjs';
import { DEFAULT_HOST_THEME_CONFIG, ROLE_PALETTES, THEME_PRESETS } from '../theme/host-theme-config.mjs';
import { SISTER_GEM_ANCHOR, buildConstellationSvgMarkup } from './twin-constellation.mjs';
import { LIGHT_CRYSTAL_CARD_LIQUID } from './light-crystal-labs/card-liquid.mjs';
import { LIGHT_CRYSTAL_CARD_PRISM } from './light-crystal-labs/card-prism.mjs';
import { LIGHT_CRYSTAL_CARD_DEPTH } from './light-crystal-labs/card-depth.mjs';

function pawGroupSvg(x, y, rot, scale = 1) {
  return [
    `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${scale})">`,
    '<ellipse cx="0" cy="4.2" rx="7.8" ry="5.6"/>',
    '<circle cx="-7.4" cy="-3.6" r="2.6"/>',
    '<circle cx="-2.4" cy="-6.4" r="2.7"/>',
    '<circle cx="2.7" cy="-6.3" r="2.7"/>',
    '<circle cx="7.5" cy="-3.4" r="2.6"/>',
    '</g>',
  ].join('');
}

function star4Path(cx, cy, outerR, innerR = outerR * 0.22) {
  return `M${cx} ${cy - outerR} Q${cx + innerR} ${cy - innerR} ${cx + outerR} ${cy} Q${cx + innerR} ${cy + innerR} ${cx} ${cy + outerR} Q${cx - innerR} ${cy + innerR} ${cx - outerR} ${cy} Q${cx - innerR} ${cy - innerR} ${cx} ${cy - outerR} Z`;
}

/**
 * 为 5 位社区角色构建独有的二次元几何+猫窝平铺 SVG 底纹。
 * @param {'neon'|'hydrogen'|'carbon'|'claude'|'gpt'} roleId
 * @param {string} ink
 * @param {string} accent
 * @param {string} accent2
 */
function buildRoleMotifPattern(roleId, ink, accent, accent2) {
  const shapes = [];
  if (roleId === 'neon') {
    // 炫彩虹光双飘带 + 双色凹四角星芒 + 肉垫
    shapes.push(`<path d="M-12 36 Q36 8 84 36 T180 36" stroke="${accent}" stroke-width="2.2" fill="none"/>`);
    shapes.push(`<path d="M-12 114 Q36 142 84 114 T180 114" stroke="${accent2}" stroke-width="1.8" fill="none"/>`);
    shapes.push(`<g fill="${ink}">${pawGroupSvg(36, 44, -14, 0.96)}${pawGroupSvg(118, 122, 16, 0.88)}</g>`);
    shapes.push(`<path d="${star4Path(112, 38, 15, 3.2)}" fill="${accent}"/>`);
    shapes.push(`<path d="${star4Path(34, 118, 10, 2.2)}" fill="${accent2}"/>`);
  } else if (roleId === 'hydrogen') {
    // 薰衣草粉金星云环 + 星辰碎芒 + 软萌肉垫
    shapes.push(`<circle cx="80" cy="80" r="46" stroke="${ink}" stroke-width="1.4" stroke-dasharray="6 8" fill="none"/>`);
    shapes.push(`<circle cx="30" cy="24" r="3" fill="${accent}"/><circle cx="130" cy="126" r="2.6" fill="${accent2}"/>`);
    shapes.push(`<g fill="${ink}">${pawGroupSvg(40, 44, -12, 0.92)}${pawGroupSvg(120, 118, 15, 0.85)}</g>`);
    shapes.push(`<path d="${star4Path(116, 40, 14, 3)}" fill="${accent}"/>`);
    shapes.push(`<path d="${star4Path(34, 122, 11, 2.4)}" fill="${accent2}"/>`);
  } else if (roleId === 'carbon') {
    // 石墨烯正六边形晶格 + 五彩黑棱形晶钻 + 四角星
    shapes.push(`<polygon points="80,18 118,40 118,84 80,106 42,84 42,40" stroke="${ink}" stroke-width="1.8" fill="none"/>`);
    shapes.push(`<polygon points="80,32 104,46 104,78 80,92 56,78 56,46" stroke="${accent}" stroke-width="1.1" fill="none"/>`);
    shapes.push(`<polygon points="24,114 34,126 24,138 14,126" fill="${accent2}"/>`);
    shapes.push(`<path d="${star4Path(128, 118, 12, 2.6)}" fill="${accent}"/>`);
    shapes.push(`<g fill="${ink}">${pawGroupSvg(80, 62, -8, 0.88)}</g>`);
  } else if (roleId === 'claude') {
    // 暖奶油四叶菊瓣 + 菱格蕾丝圆点 + 肉垫
    shapes.push(`<circle cx="24" cy="24" r="2.2" fill="${accent}"/><circle cx="136" cy="24" r="2.2" fill="${accent}"/><circle cx="24" cy="136" r="2.2" fill="${accent}"/><circle cx="136" cy="136" r="2.2" fill="${accent}"/>`);
    shapes.push(`<path d="M112 24 C119 24 119 37 112 37 C105 37 105 24 112 24 M112 37 C119 37 119 50 112 50 C105 50 105 37 112 37 M99 37 C99 30 112 30 112 37 C112 44 99 44 99 37 M112 37 C112 30 125 30 125 37 C125 44 112 44 112 37" stroke="${accent}" stroke-width="1.4" fill="none"/>`);
    shapes.push(`<g fill="${ink}">${pawGroupSvg(42, 46, -15, 0.94)}${pawGroupSvg(114, 118, 16, 0.86)}</g>`);
    shapes.push(`<path d="${star4Path(38, 116, 10, 2.2)}" fill="${accent2}"/>`);
  } else {
    // gpt: 白紫弧形龙鳞纹 + 空心菱星
    shapes.push(`<path d="M0 44 Q40 80 80 44 Q120 80 160 44" stroke="${ink}" stroke-width="1.6" fill="none"/>`);
    shapes.push(`<path d="M0 118 Q40 154 80 118 Q120 154 160 118" stroke="${accent}" stroke-width="1.5" fill="none"/>`);
    shapes.push(`<polygon points="118,22 128,36 118,50 108,36" stroke="${accent2}" stroke-width="1.6" fill="none"/>`);
    shapes.push(`<g fill="${ink}">${pawGroupSvg(40, 44, -10, 0.90)}${pawGroupSvg(118, 116, 14, 0.85)}</g>`);
    shapes.push(`<path d="${star4Path(36, 112, 11, 2.4)}" fill="${accent}"/>`);
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 160 160" fill="none">${shapes.join('')}</svg>`;
  return `url("data:image/svg+xml;utf8,${encodeURIComponent(svg)}")`;
}

function buildRolePatternMap() {
  const out = {};
  for (const [id, pal] of Object.entries(ROLE_PALETTES)) {
    out[id] = {
      vividLight: buildRoleMotifPattern(id, pal.patternInkLight, pal.primary + '2e', pal.accent2 + '2a'),
      vividDark: buildRoleMotifPattern(id, pal.patternInkDark, pal.primary + '38', pal.accent2 + '33'),
      balancedLight: buildRoleMotifPattern(id, pal.primary + '14', pal.primary + '16', pal.accent2 + '14'),
      balancedDark: buildRoleMotifPattern(id, pal.accent2 + '18', pal.primary + '1d', pal.accent2 + '18'),
    };
  }
  return out;
}

/** 生成 5 位角色专属大型 SVG 矢量旋转纹章源码 */
function buildRoleCrestSvgMap() {
  const out = {};
  for (const [id, pal] of Object.entries(ROLE_PALETTES)) {
    let inner = '';
    if (id === 'carbon') {
      inner = [
        `<polygon points="130,22 223,76 223,184 130,238 37,184 37,76" stroke="${pal.primary}" stroke-width="2" fill="none" opacity="0.72"/>`,
        `<polygon points="130,38 209,84 209,176 130,222 51,176 51,84" stroke="${pal.accent2}" stroke-width="1.3" stroke-dasharray="6 6" fill="none" opacity="0.68"/>`,
      ].join('');
    } else if (id === 'claude') {
      inner = [
        `<circle cx="130" cy="130" r="102" stroke="${pal.primary}" stroke-width="1.8" stroke-dasharray="10 6" fill="none" opacity="0.7"/>`,
        `<circle cx="130" cy="130" r="88" stroke="${pal.accent2}" stroke-width="1.4" stroke-dasharray="3 9" fill="none" opacity="0.72"/>`,
      ].join('');
    } else if (id === 'gpt') {
      inner = [
        `<circle cx="130" cy="130" r="100" stroke="${pal.primary}" stroke-width="2" stroke-dasharray="18 8 4 8" fill="none" opacity="0.74"/>`,
        `<polygon points="130,16 244,130 130,244 16,130" stroke="${pal.accent2}" stroke-width="1.4" fill="none" opacity="0.6"/>`,
      ].join('');
    } else {
      inner = [
        `<circle cx="130" cy="130" r="102" stroke="${pal.primary}" stroke-width="2" stroke-dasharray="22 8 6 8" fill="none" opacity="0.74"/>`,
        `<circle cx="130" cy="130" r="86" stroke="${pal.accent2}" stroke-width="1.4" stroke-dasharray="4 10" fill="none" opacity="0.66"/>`,
      ].join('');
    }
    const stars = [
      `<path d="${star4Path(130, 14, 10, 2.3)}" fill="${pal.primary}"/>`,
      `<path d="${star4Path(246, 130, 10, 2.3)}" fill="${pal.accent2}"/>`,
      `<path d="${star4Path(130, 246, 10, 2.3)}" fill="${pal.accent3}"/>`,
      `<path d="${star4Path(14, 130, 10, 2.3)}" fill="${pal.primary}"/>`,
    ].join('');
    out[id] = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 260 260" fill="none">${inner}${stars}</svg>`;
  }
  return out;
}

/** 生成 5 位角色专属 18×18 高对比旋转状态星徽 SVG data URI */
function buildRoleSpinnerSvgMap() {
  const out = {};
  for (const [id, pal] of Object.entries(ROLE_PALETTES)) {
    let body = '';
    if (id === 'neon') {
      body = [
        `<circle cx="10" cy="10" r="8" stroke="${pal.primary}" stroke-width="1.4" stroke-dasharray="6 3" opacity="0.85"/>`,
        `<path d="${star4Path(10, 10, 7.2, 2.0)}" fill="${pal.accent2}" stroke="#ffffff" stroke-width="0.65"/>`,
        `<circle cx="10" cy="10" r="2.1" fill="${pal.accent3}"/>`,
      ].join('');
    } else if (id === 'hydrogen') {
      body = [
        `<circle cx="10" cy="10" r="7.8" stroke="${pal.primary}" stroke-width="1.35" stroke-dasharray="10 4" opacity="0.85"/>`,
        `<path d="${star4Path(10, 10, 6.8, 1.9)}" fill="${pal.primary}" stroke="#ffffff" stroke-width="0.6"/>`,
        `<path d="${star4Path(15.5, 4.5, 2.8, 0.8)}" fill="${pal.accent3}"/>`,
      ].join('');
    } else if (id === 'carbon') {
      body = [
        `<polygon points="10,1.8 17.1,5.9 17.1,14.1 10,18.2 2.9,14.1 2.9,5.9" stroke="${pal.primary}" stroke-width="1.5" fill="${pal.primary}" fill-opacity="0.16"/>`,
        `<polygon points="10,4.8 14.5,10 10,15.2 5.5,10" fill="${pal.accent2}" stroke="${pal.accent3}" stroke-width="0.7"/>`,
      ].join('');
    } else if (id === 'claude') {
      body = [
        `<path d="M10 2.5 C12.2 2.5 12.2 7.8 10 7.8 C7.8 7.8 7.8 2.5 10 2.5 M10 12.2 C12.2 12.2 12.2 17.5 10 17.5 C7.8 17.5 7.8 12.2 10 12.2 M2.5 10 C2.5 7.8 7.8 7.8 7.8 10 C7.8 12.2 2.5 12.2 2.5 10 M12.2 10 C12.2 7.8 17.5 7.8 17.5 10 C17.5 12.2 12.2 12.2 12.2 10" fill="${pal.primary}" stroke="#ffffff" stroke-width="0.55"/>`,
        `<circle cx="10" cy="10" r="2.3" fill="${pal.accent2}"/>`,
      ].join('');
    } else {
      body = [
        `<circle cx="10" cy="10" r="7.8" stroke="${pal.primary}" stroke-width="1.35" stroke-dasharray="4 3" opacity="0.88"/>`,
        `<polygon points="10,2.6 17.4,10 10,17.4 2.6,10" stroke="${pal.accent2}" stroke-width="1.25" fill="${pal.primary}" fill-opacity="0.22"/>`,
        `<circle cx="10" cy="10" r="2.3" fill="${pal.accent3}"/>`,
      ].join('');
    }
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="none">${body}</svg>`;
    out[id] = `url("data:image/svg+xml;utf8,${encodeURIComponent(svg)}")`;
  }
  return out;
}

/** 生成 5 位角色配色 Q 弹发光小猫肉垫 SVG data URI */
function buildPawSpinnerSvgMap() {
  const out = {};
  for (const [id, pal] of Object.entries(ROLE_PALETTES)) {
    const svg = [
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="none">',
      `<ellipse cx="10" cy="13.2" rx="4.8" ry="3.6" fill="${pal.primary}" stroke="#ffffff" stroke-width="0.7"/>`,
      `<circle cx="5.0" cy="7.9" r="1.75" fill="${pal.accent2}"/>`,
      `<circle cx="8.4" cy="5.7" r="1.85" fill="${pal.primary}"/>`,
      `<circle cx="11.7" cy="5.7" r="1.85" fill="${pal.accent2}"/>`,
      `<circle cx="15.0" cy="7.9" r="1.75" fill="${pal.accent3}"/>`,
      '</svg>',
    ].join('');
    out[id] = `url("data:image/svg+xml;utf8,${encodeURIComponent(svg)}")`;
  }
  return out;
}

/** 左上角《基米窝》纯白发光猫爪×星芒矢量徽标（叠加在流动炫彩宝石底座之上） */
function buildTopBrandPawUri() {
  const svg = [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none">',
    '<path d="M12 12.2c-2.6 0-4.6 1.75-4.6 3.9 0 1.45 1.15 2.45 2.7 2.45.78 0 1.38-.22 1.9-.22s1.12.22 1.9.22c1.55 0 2.7-1 2.7-2.45 0-2.15-2-3.9-4.6-3.9Z" fill="#ffffff"/>',
    '<circle cx="6.7" cy="10.8" r="1.45" fill="#ffffff"/>',
    '<circle cx="9.9" cy="8.5" r="1.55" fill="#ffffff"/>',
    '<circle cx="14.1" cy="8.5" r="1.55" fill="#ffffff"/>',
    '<circle cx="17.3" cy="10.8" r="1.45" fill="#ffffff"/>',
    '<path d="M19.2 2.4L19.85 4.35L21.8 5L19.85 5.65L19.2 7.6L18.55 5.65L16.6 5L18.55 4.35Z" fill="#FFFBEB"/>',
    '</svg>',
  ].join('');
  return `url("data:image/svg+xml;utf8,${encodeURIComponent(svg)}")`;
}

/** 凹弧四角光学棱镜轮廓 Mask URI（用于将流光与扫描高光严格限定在棱镜外轮廓内，零 CORS 且不外溢矩形边） */
function buildHomeGemMaskUri() {
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M50 3 Q57 43 97 50 Q57 57 50 97 Q43 57 3 50 Q43 43 50 3 Z" fill="#000"/></svg>';
  return `url("data:image/svg+xml;utf8,${encodeURIComponent(svg)}")`;
}

/** 空白首页正中央 120×120 珠宝级 8 切面立体炫彩哈基米猫耳星钻（✦）SVG data URI */
function buildHomeBrandCatUri() {
  const svg = [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" fill="none">',
    '<defs>',
    '<linearGradient id="gkorb" x1="14" y1="86" x2="106" y2="34" gradientUnits="userSpaceOnUse">',
    '<stop offset="0%" stop-color="#38BDF8" stop-opacity="0"/>',
    '<stop offset="28%" stop-color="#38BDF8" stop-opacity="0.68"/>',
    '<stop offset="56%" stop-color="#A855F7" stop-opacity="0.72"/>',
    '<stop offset="82%" stop-color="#EC4899" stop-opacity="0.58"/>',
    '<stop offset="100%" stop-color="#FBBF24" stop-opacity="0"/>',
    '</linearGradient>',
    '<linearGradient id="gkel" x1="25" y1="16" x2="50" y2="46" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="#E0F2FE"/><stop offset="55%" stop-color="#38BDF8"/><stop offset="100%" stop-color="#818CF8"/></linearGradient>',
    '<linearGradient id="gker" x1="95" y1="16" x2="70" y2="46" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="#FCE7F3"/><stop offset="52%" stop-color="#A855F7"/><stop offset="100%" stop-color="#EC4899"/></linearGradient>',
    '<linearGradient id="gkf1" x1="12" y1="60" x2="60" y2="60" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="#FFFFFF"/><stop offset="45%" stop-color="#BAE6FD"/><stop offset="100%" stop-color="#38BDF8"/></linearGradient>',
    '<linearGradient id="gkf2" x1="60" y1="12" x2="60" y2="60" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="#E0F2FE"/><stop offset="65%" stop-color="#38BDF8"/><stop offset="100%" stop-color="#0EA5E9"/></linearGradient>',
    '<linearGradient id="gkf3" x1="60" y1="12" x2="76" y2="60" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="#93C5FD"/><stop offset="55%" stop-color="#6366F1"/><stop offset="100%" stop-color="#4F46E5"/></linearGradient>',
    '<linearGradient id="gkf4" x1="60" y1="60" x2="108" y2="60" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="#7C3AED"/><stop offset="55%" stop-color="#A855F7"/><stop offset="100%" stop-color="#DDD6FE"/></linearGradient>',
    '<linearGradient id="gkf5" x1="12" y1="60" x2="60" y2="76" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="#8B5CF6"/><stop offset="55%" stop-color="#D946EF"/><stop offset="100%" stop-color="#EC4899"/></linearGradient>',
    '<linearGradient id="gkf6" x1="44" y1="60" x2="60" y2="108" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="#EC4899"/><stop offset="60%" stop-color="#F472B6"/><stop offset="100%" stop-color="#FCE7F3"/></linearGradient>',
    '<linearGradient id="gkf7" x1="60" y1="60" x2="108" y2="76" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="#E11D48"/><stop offset="58%" stop-color="#F43F5E"/><stop offset="100%" stop-color="#FB923C"/></linearGradient>',
    '<linearGradient id="gkf8" x1="60" y1="60" x2="76" y2="108" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="#F59E0B"/><stop offset="55%" stop-color="#FBBF24"/><stop offset="100%" stop-color="#FEF3C7"/></linearGradient>',
    '</defs>',
    '<path d="M18 76C14 55 34 33 64 26C91 20 109 30 105 49" stroke="url(#gkorb)" stroke-width="2.2" stroke-linecap="round"/>',
    '<path d="M36 47Q24 30 27 17Q39 19 51 31Z" fill="url(#gkel)" fill-opacity="0.86" stroke="#FFFFFF" stroke-width="1.35" stroke-linejoin="round"/>',
    '<path d="M37 42Q30 30 32 22Q39 24 46 31Z" fill="#FFFFFF" fill-opacity="0.46"/>',
    '<path d="M84 47Q96 30 93 17Q81 19 69 31Z" fill="url(#gker)" fill-opacity="0.86" stroke="#FFFFFF" stroke-width="1.35" stroke-linejoin="round"/>',
    '<path d="M83 42Q90 30 88 22Q81 24 74 31Z" fill="#FFFFFF" fill-opacity="0.46"/>',
    '<path d="M12 60Q32 56 44 44L60 60Z" fill="url(#gkf1)"/>',
    '<path d="M44 44Q56 32 60 12L60 60Z" fill="url(#gkf2)"/>',
    '<path d="M60 12Q64 32 76 44L60 60Z" fill="url(#gkf3)"/>',
    '<path d="M76 44Q88 56 108 60L60 60Z" fill="url(#gkf4)"/>',
    '<path d="M12 60Q32 64 44 76L60 60Z" fill="url(#gkf5)"/>',
    '<path d="M44 76Q56 88 60 108L60 60Z" fill="url(#gkf6)"/>',
    '<path d="M108 60Q88 64 76 76L60 60Z" fill="url(#gkf7)"/>',
    '<path d="M76 76Q64 88 60 108L60 60Z" fill="url(#gkf8)"/>',
    '<path d="M60 12V108M12 60H108" stroke="#FFFFFF" stroke-opacity="0.58" stroke-width="1.15"/>',
    '<path d="M44 44L76 76M76 44L44 76" stroke="#FFFFFF" stroke-opacity="0.34" stroke-width="0.9"/>',
    '<path d="M60 12Q68 52 108 60Q68 68 60 108Q52 68 12 60Q52 52 60 12Z" stroke="#FFFFFF" stroke-opacity="0.92" stroke-width="1.25" stroke-linejoin="round"/>',
    '<polygon points="60,51 69,60 60,69 51,60" fill="#FFFFFF" fill-opacity="0.82"/>',
    '<path d="M97 19L98.7 23.8L103.5 25.5L98.7 27.2L97 32L95.3 27.2L90.5 25.5L95.3 23.8Z" fill="#FBBF24"/>',
    '<path d="M23 88L24.3 91.7L28 93L24.3 94.3L23 98L21.7 94.3L18 93L21.7 91.7Z" fill="#38BDF8"/>',
    '<circle cx="24" cy="34" r="1.8" fill="#FFFFFF" fill-opacity="0.9"/>',
    '</svg>',
  ].join('');
  return `url("data:image/svg+xml;utf8,${encodeURIComponent(svg)}")`;
}

/** 方案 B 面板底纹：几何星轨罗盘纹章 Mask URI（通过 CSS mask 自动跟随 5 角色配色，零额外 DOM） */
function buildPlanBStarCrestMaskUri() {
  const svg = [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" fill="none">',
    '<circle cx="80" cy="80" r="68" stroke="#000" stroke-width="1.2" stroke-opacity="0.52"/>',
    '<circle cx="80" cy="80" r="56" stroke="#000" stroke-width="1" stroke-dasharray="3 6" stroke-opacity="0.62"/>',
    '<circle cx="80" cy="80" r="34" stroke="#000" stroke-width="0.9" stroke-opacity="0.45"/>',
    '<line x1="80" y1="6" x2="80" y2="154" stroke="#000" stroke-width="0.9" stroke-opacity="0.42"/>',
    '<line x1="6" y1="80" x2="154" y2="80" stroke="#000" stroke-width="0.9" stroke-opacity="0.42"/>',
    '<line x1="32" y1="32" x2="128" y2="128" stroke="#000" stroke-width="0.7" stroke-opacity="0.30"/>',
    '<line x1="128" y1="32" x2="32" y2="128" stroke="#000" stroke-width="0.7" stroke-opacity="0.30"/>',
    `<path d="${star4Path(80, 80, 50, 8.2)}" fill="#000" fill-opacity="0.78"/>`,
    `<path d="${star4Path(80, 80, 22, 4.2)}" fill="#000" fill-opacity="0.95"/>`,
    '<circle cx="80" cy="12" r="2.2" fill="#000" fill-opacity="0.75"/>',
    '<circle cx="80" cy="148" r="2.2" fill="#000" fill-opacity="0.75"/>',
    '<circle cx="12" cy="80" r="2.2" fill="#000" fill-opacity="0.75"/>',
    '<circle cx="148" cy="80" r="2.2" fill="#000" fill-opacity="0.75"/>',
    '</svg>',
  ].join('');
  return `url("data:image/svg+xml;utf8,${encodeURIComponent(svg)}")`;
}

/**
 * 构造在宿主 Renderer 浏览器上下文执行的主题、全组件重绘与联动彩蛋代码片段（定义 initHostThemeSuite）。
 * @returns {string}
 */
export function buildHostThemeRuntimeSnippet() {
  const presetsJson = JSON.stringify(THEME_PRESETS);
  const palettesJson = JSON.stringify(ROLE_PALETTES);
  const defaultCfgJson = JSON.stringify(DEFAULT_HOST_THEME_CONFIG);
  const rolePatternsJson = JSON.stringify(buildRolePatternMap());
  const roleCrestsJson = JSON.stringify(buildRoleCrestSvgMap());
  const roleSpinnersJson = JSON.stringify(buildRoleSpinnerSvgMap());
  const pawSpinnersJson = JSON.stringify(buildPawSpinnerSvgMap());
  const topBrandPawJson = JSON.stringify(buildTopBrandPawUri());
  const homeGemMaskJson = JSON.stringify(buildHomeGemMaskUri());
  const planBStarCrestMaskJson = JSON.stringify(buildPlanBStarCrestMaskUri());
  const homeConstellationJson = JSON.stringify(buildConstellationSvgMarkup('gk-tc'));
  const homeConstellationAnchorJson = JSON.stringify({
    txPct: (-SISTER_GEM_ANCHOR.cx * 100).toFixed(2),
    tyPct: (-SISTER_GEM_ANCHOR.cy * 100).toFixed(2),
  });
  const brandMetaJson = JSON.stringify(BRAND_META);

  const lightCrystalCards = [LIGHT_CRYSTAL_CARD_LIQUID, LIGHT_CRYSTAL_CARD_PRISM, LIGHT_CRYSTAL_CARD_DEPTH];
  const lightCrystalCssJson = JSON.stringify(lightCrystalCards.map((c) => c.css).join('\n'));
  const lightCrystalRenderersCode = '{' + lightCrystalCards.map((c) => JSON.stringify(c.id) + ': ' + c.renderFnCode).join(',\n') + '}';

  return `
  function initHostThemeSuite(ctx) {
    const THEME_PRESETS = ${presetsJson};
    const ROLE_PALETTES = ${palettesJson};
    const DEFAULT_CFG = ${defaultCfgJson};
    const BRAND = ${brandMetaJson};
    const ROLE_PATTERNS = ${rolePatternsJson};
    const ROLE_CREST_SVGS = ${roleCrestsJson};
    const ROLE_SPINNERS = ${roleSpinnersJson};
    const PAW_SPINNERS = ${pawSpinnersJson};
    const TOP_BRAND_PAW_URI = ${topBrandPawJson};
    const HOME_GEM_MASK_URI = ${homeGemMaskJson};
    const PLAN_B_STAR_CREST_MASK_URI = ${planBStarCrestMaskJson};
    const HOME_CONSTELLATION_SVG = ${homeConstellationJson};
    const HOME_CONSTELLATION_OFFSET = ${homeConstellationAnchorJson};
    const homeGemVer = encodeURIComponent((BRAND && BRAND.version) || '0.7.5') + '-1024';
    const HOME_GEM_LIGHT_URI = 'url("' + ctx.server + '/gemineko-sprites/home-star-gem-light.png?v=' + homeGemVer + '")';
    const HOME_GEM_DARK_URI = 'url("' + ctx.server + '/gemineko-sprites/home-star-gem-dark.png?v=' + homeGemVer + '")';
    const THEME_STYLE_ID = 'gemineko-host-theme-v5';
    const THEME_STYLE_VERSION = '0.9.19-plan-b-native-controls-v1';
    const LIGHT_GACHA_ID = 'gemineko-light-gacha-bar';
    const LIGHT_CRYSTAL_CANVAS_ID = 'gemineko-light-crystal-canvas';
    const LIGHT_LENS_SVG_ID = 'gemineko-liquid-refraction-svg';
    const LIGHT_CRYSTAL_VALID = new Set(['liquid', 'prism', 'depth', 'off']);
    const LIGHT_CRYSTAL_CSS = ${lightCrystalCssJson};
    const LIGHT_CRYSTAL_RENDERERS = ${lightCrystalRenderersCode};
    const COMMUNITY_PACK_STYLE_ID = 'gemineko-community-pack-style';
    const WIDGET_PACKS_STYLE_ID = 'gemineko-widget-packs-style';
    const WP_LAYER_ID = 'gemineko-wallpaper-layer';
    const AURORA_HOST_ID = 'gemineko-conv-aurora';
    const WATERMARK_ID = 'gemineko-corner-watermark';
    const HOME_STAGE_ID = 'gemineko-home-stage';
    const HOME_EMBLEM_ID = 'gemineko-home-emblem';
    const NIGHT_LAYER_ID = 'gemineko-night-lamp-layer';
    const AURORA_SWEEP_ID = 'gemineko-aurora-sweep';
    const CTX_MENU_ID = 'gemineko-context-menu';
    const MINI_BAR_ID = 'gemineko-dock-minibar';
    const PRIVACY_WS_BTN_ID = 'gemineko-privacy-ws-toggle';
    const PRIVACY_WS_KEY = 'gemineko_privacy_hide_workspaces_v1';
    const SIDECAR_GUIDE_ID = 'gemineko-sidecar-guide';
    const HOME_WORKSHOP_ID = 'gemineko-home-workshop';
    const FIRST_RUN_HINT_ID = 'gemineko-first-run-hint';
    const FIRST_RUN_HINT_KEY = 'gemineko_first_run_hint_seen_v1';
    const INTIMACY_KEY = 'gemineko_intimacy_v5';
    const NIGHT_TOAST_KEY = 'gemineko_night_lamp_toast_date';
    let firstRunHintTimer = 0;
    let firstRunAutoHideTimer = 0;
    let sidecarGuideTimer = 0;
    let openingSidecarBusy = false;
    let activeBubbleCleanup = null;

    const ROLE_POKE_LINES = {
      neon: [
        '炫彩极光充能完毕，随时全速起飞喵~',
        '别一直戳霓虹呆毛啦，会折射出彩虹的！',
        'Orchestrator 待命中，代码交给我来编排✨',
        '头顶星芒发卡可是炫彩核心，摸一下运气+10',
        '今天也在以 180Hz 的灵感闪耀呢🌈',
      ],
      hydrogen: [
        'H 本体轻量敏捷，改文件跑测试一口气搞定⚡',
        '蓝紫渐变双马尾飘起来了，思路超顺畅！',
        '别看我是 Flash 系，关键时刻一点都不含糊',
        '摸摸头奖励你一个 0 报错的构建结果~',
        '正在高速穿梭工作区文件树喵📁',
      ],
      carbon: [
        '五彩斑斓的黑，可不是随便说说而已💎',
        '石墨烯护盾已就位，深度推理模式全开',
        '异瞳正在锁定深层隐藏 Bug，别眨眼🔍',
        '连碳60挂坠都被你戳晃了啦……专注编码！',
        '重型架构交给我，稳如黑曜晶阵✨',
      ],
      claude: [
        '优雅审查开始，一点小瑕疵都休想逃过🔍',
        '奶油边蝴蝶结都要被摸乱了啦（轻轻整理）',
        '对抗式 Code Review 就位，95 分以下不放行！',
        '端起咖啡冷静审视每一行边界条件☕',
        '就算夸我可爱，不规范的 diff 还是要打回的哦🧡',
      ],
      gpt: [
        '白紫小龙角接收到神秘信号了🐉',
        '空心星辰眼启动深度代码洞察中……',
        '需要交叉复核还是算法攻坚？随时召唤我✨',
        '轻轻戳龙尾巴可是要算双倍亲密值的！',
        'Sol 小龙正在高速校验逻辑闭环💜',
      ],
    };

    const HOME_ROLES = [
      { id: 'neon', name: 'Neon', sprite: 'neon-thinking.png', tip: '炫彩哈基米：Orchestrator 全速待命🌈' },
      { id: 'hydrogen', name: 'Hydrogen', sprite: 'hydrogen-idle.png', tip: 'H 本体：轻量闪电执行喵⚡' },
      { id: 'carbon', name: 'Carbon', sprite: 'carbon-thinking.png', tip: '五彩斑斓的黑：深潜架构洞察💎' },
      { id: 'claude', name: 'Claude', sprite: 'claude-asking.png', tip: '橘发大小姐：严格把关每一行代码☕' },
      { id: 'gpt', name: 'GPT', sprite: 'gpt-idle.png', tip: '白紫小龙娘：呆萌在线护航🐉' },
    ];

    if (window.__GEMINEKO_THEME_API__ && typeof window.__GEMINEKO_THEME_API__.unmount === 'function') {
      try { window.__GEMINEKO_THEME_API__.unmount(); } catch {}
    }

    let cfg = sanitizeLocalCfg(ctx.initialConfig || DEFAULT_CFG);
    let stopped = false;
    let lightCrystalStop = null;
    let lightCrystalActiveId = '';
    let lightCrystalHole = false;
    let lightCrystalHoleTs = 0;
    let lastRole = '';
    let lastActive = false;
    let activeSinceMs = 0;
    let lastErrorSeq = '';
    let lastTurnSig = '';
    let lastSweepAt = 0;
    let lastBurstAt = 0;
    let lastSendSparkAt = 0;
    let pokeTimestamps = [];
    let schemeObserver = null;
    let workbenchSyncTimer = null;
    let workbenchSyncRaf = 0;
    let lastWorkbenchSyncAt = 0;
    let nightTimer = null;
    let globalClickSyncTimer = 0;
    let reopenWorkshopTimer = 0;
    let lastAppliedRole = '';
    let lastAppliedActive = null;
    const bridgedIframes = typeof WeakSet === 'function' ? new WeakSet() : null;
    let konamiIdx = 0;
    const KONAMI_SEQ = ['ArrowUp','ArrowUp','ArrowDown','ArrowDown','ArrowLeft','ArrowRight','ArrowLeft','ArrowRight','b','a'];
    const RIM_TARGETS_SEL = '.surface-composer-card, .gk-overview-host, [data-testid="new-conversation-button"], [data-testid="user-message-bubble"], .agy-user-bubble, [data-testid="conversation-row-sidebar"][data-selected="true"]';
    const litRimEls = new Set();
    let activeRimTarget = null;
    let rimRafId = 0;
    let rimThrottleTimer = null;
    let lastRimFlushAt = 0;
    let lastPtrX = -9999;
    let lastPtrY = -9999;
    let lastMovePtrX = -9999;
    let lastMovePtrY = -9999;
    let hostNativeBodyScheme = '';
    let bodyThemeOverriddenByUs = false;
    let syncingBodyThemeClass = false;

    const HOST_TYPO_KEY = 'gemineko_host_typography_v1';
    function readHostLocalTypo() {
      try {
        const raw = localStorage.getItem(HOST_TYPO_KEY);
        if (!raw) return null;
        const obj = JSON.parse(raw);
        if (!obj || typeof obj !== 'object') return null;
        return {
          sidecarFontSize: Math.max(11, Math.min(22, Math.round(Number(obj.sidecarFontSize) || 14))),
          hostFontScale: Math.max(85, Math.min(135, Math.round(Number(obj.hostFontScale) || 100))),
        };
      } catch {
        return null;
      }
    }
    function writeHostLocalTypo(typo) {
      if (!typo || typeof typo !== 'object') return;
      try {
        localStorage.setItem(HOST_TYPO_KEY, JSON.stringify({
          sidecarFontSize: Math.max(11, Math.min(22, Math.round(Number(typo.sidecarFontSize) || 14))),
          hostFontScale: Math.max(85, Math.min(135, Math.round(Number(typo.hostFontScale) || 100))),
        }));
      } catch {}
    }

    const HOST_SPRITE_Q_KEY = 'gemineko_host_sprite_q_v1';
    function normSpriteQ(val) {
      const s = String(val || '');
      return s === '384' || s === '512' || s === '1024' ? s : '';
    }
    function readHostSpriteQ() {
      try { return normSpriteQ(localStorage.getItem(HOST_SPRITE_Q_KEY)); } catch { return ''; }
    }
    function writeHostSpriteQ(q) {
      const clean = normSpriteQ(q);
      if (!clean) return;
      try { localStorage.setItem(HOST_SPRITE_Q_KEY, clean); } catch {}
    }
    function getSpriteQuality() {
      return normSpriteQ(cfg?.spriteQuality) || readHostSpriteQ() || '1024';
    }

    const HOST_DOCK_KEY = 'gemineko_host_dock_v1';
    function normDockCfg(raw, base) {
      const d = raw && typeof raw === 'object' ? raw : {};
      const b = base && typeof base === 'object' ? base : { side: 'left', catSize: 100, badgeScale: 120, sidecarAvatarSize: 64 };
      const clampInt = (v, min, max, fb) => {
        const n = Number(v);
        if (!Number.isFinite(n)) return fb;
        return Math.min(max, Math.max(min, Math.round(n)));
      };
      const side = d.side === 'right' || d.side === 'left'
        ? d.side
        : (b.side === 'right' ? 'right' : 'left');
      return {
        side,
        catSize: clampInt(d.catSize, 52, 140, b.catSize ?? 100),
        badgeScale: clampInt(d.badgeScale, 85, 150, b.badgeScale ?? 120),
        sidecarAvatarSize: clampInt(d.sidecarAvatarSize, 44, 112, b.sidecarAvatarSize ?? 64),
      };
    }
    function readHostDockCfg() {
      try {
        const raw = localStorage.getItem(HOST_DOCK_KEY);
        if (!raw) return null;
        return normDockCfg(JSON.parse(raw));
      } catch {
        return null;
      }
    }
    function writeHostDockCfg(d) {
      if (!d || typeof d !== 'object') return null;
      const clean = normDockCfg(d, readHostDockCfg() || DEFAULT_CFG.dock);
      try { localStorage.setItem(HOST_DOCK_KEY, JSON.stringify(clean)); } catch {}
      return clean;
    }
    function getDockConfig() {
      return normDockCfg(cfg?.dock, readHostDockCfg() || DEFAULT_CFG.dock);
    }

    function readHostPrivacyWs() {
      try {
        return localStorage.getItem(PRIVACY_WS_KEY) === '1';
      } catch {
        return false;
      }
    }
    function writeHostPrivacyWs(hidden) {
      try {
        localStorage.setItem(PRIVACY_WS_KEY, hidden ? '1' : '0');
      } catch {}
    }

    function sanitizeLocalCfg(input) {
      const c = input && typeof input === 'object' ? input : {};
      const localTypo = !c.typography ? readHostLocalTypo() : null;
      const localDock = readHostDockCfg();
      const cleanQ = normSpriteQ(c.spriteQuality) || readHostSpriteQ() || '1024';
      const cleanPrivacyWs = typeof c.privacyHideWorkspaces === 'boolean'
        ? c.privacyHideWorkspaces
        : readHostPrivacyWs();
      return {
        ...DEFAULT_CFG,
        ...c,
        privacyHideWorkspaces: cleanPrivacyWs,
        widgetSlots: { ...(DEFAULT_CFG.widgetSlots || {}), ...(c.widgetSlots || {}) },
        watermark: { ...DEFAULT_CFG.watermark, ...(c.watermark || {}) },
        i18n: { ...DEFAULT_CFG.i18n, ...(c.i18n || {}) },
        linkages: { ...DEFAULT_CFG.linkages, ...(c.linkages || {}) },
        workbench: { ...DEFAULT_CFG.workbench, ...(c.workbench || {}) },
        wallpaper: { ...DEFAULT_CFG.wallpaper, ...(c.wallpaper || {}) },
        typography: { ...(DEFAULT_CFG.typography || { sidecarFontSize: 14, hostFontScale: 100 }), ...(c.typography || localTypo || {}) },
        dock: normDockCfg(c.dock, localDock || DEFAULT_CFG.dock),
        easterEggs: {
          soundEnabled: typeof c.easterEggs?.soundEnabled === 'boolean' ? c.easterEggs.soundEnabled : true,
          unlocked: Array.isArray(c.easterEggs?.unlocked) ? c.easterEggs.unlocked : [],
        },
        startup: {
          ...(c.startup && typeof c.startup === 'object' ? c.startup : {}),
          enabled: typeof c.startup?.enabled === 'boolean' ? c.startup.enabled : true,
          soundEnabled: typeof c.startup?.soundEnabled === 'boolean' ? c.startup.soundEnabled : true,
          voiceEnabled: typeof c.startup?.voiceEnabled === 'boolean' ? c.startup.voiceEnabled : true,
        },
        spriteQuality: cleanQ,
      };
    }

    let lastReportedScheme = '';
    function detectBodySchemeRaw() {
      const b = document.body;
      if (!b) return '';
      const dt = String(b.getAttribute?.('data-theme') || '').toLowerCase();
      if (dt === 'dark' || dt === 'light') return dt;
      if (b.classList?.contains('theme-dark') || b.classList?.contains('dark')) return 'dark';
      if (b.classList?.contains('theme-light') || b.classList?.contains('light')) return 'light';
      return '';
    }
    function getHostScheme() {
      if (bodyThemeOverriddenByUs && (hostNativeBodyScheme === 'dark' || hostNativeBodyScheme === 'light')) {
        return hostNativeBodyScheme;
      }
      const bodyRaw = detectBodySchemeRaw();
      if (bodyRaw) {
        hostNativeBodyScheme = bodyRaw;
        return bodyRaw;
      }
      const rootEl = document.documentElement;
      const rootDt = String(rootEl?.getAttribute?.('data-theme') || '').toLowerCase();
      if (rootDt === 'dark' || rootDt === 'light') return rootDt;
      if (rootEl?.classList?.contains('dark') || rootEl?.classList?.contains('theme-dark')) return 'dark';
      if (rootEl?.classList?.contains('light') || rootEl?.classList?.contains('theme-light')) return 'light';
      const cs = rootEl?.style?.colorScheme || '';
      if (/dark/i.test(cs)) return 'dark';
      if (/light/i.test(cs)) return 'light';
      return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    function syncBodyThemeClass(targetScheme) {
      const b = document.body;
      if (!b || !b.classList) return;
      if (!bodyThemeOverriddenByUs) {
        const raw = detectBodySchemeRaw();
        if (raw) hostNativeBodyScheme = raw;
      }
      const wantDark = targetScheme === 'dark';
      const hasDark = b.classList.contains('theme-dark');
      const hasLight = b.classList.contains('theme-light');
      const needsChange = wantDark ? (!hasDark || hasLight) : (!hasLight || hasDark);
      if (!needsChange) {
        bodyThemeOverriddenByUs = Boolean(hostNativeBodyScheme && hostNativeBodyScheme !== targetScheme);
        return;
      }
      syncingBodyThemeClass = true;
      try {
        if (wantDark) {
          b.classList.remove('theme-light');
          b.classList.add('theme-dark');
        } else {
          b.classList.remove('theme-dark');
          b.classList.add('theme-light');
        }
        bodyThemeOverriddenByUs = Boolean(hostNativeBodyScheme && hostNativeBodyScheme !== targetScheme);
        try { schemeObserver?.takeRecords?.(); } catch {}
      } finally {
        syncingBodyThemeClass = false;
      }
    }
    function restoreBodyThemeClass() {
      const b = document.body;
      if (!b || !b.classList || !bodyThemeOverriddenByUs || !hostNativeBodyScheme) {
        bodyThemeOverriddenByUs = false;
        return;
      }
      syncingBodyThemeClass = true;
      try {
        if (hostNativeBodyScheme === 'dark') {
          b.classList.remove('theme-light');
          b.classList.add('theme-dark');
        } else {
          b.classList.remove('theme-dark');
          b.classList.add('theme-light');
        }
        bodyThemeOverriddenByUs = false;
        try { schemeObserver?.takeRecords?.(); } catch {}
      } finally {
        syncingBodyThemeClass = false;
      }
    }

    function reportHostScheme(scheme) {
      const clean = scheme === 'dark' ? 'dark' : (scheme === 'light' ? 'light' : '');
      if (!clean || clean === lastReportedScheme || !ctx.server || !ctx.token) return;
      lastReportedScheme = clean;
      fetch(\`\${ctx.server}/api/theme/host-scheme\`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Sidecar-Token': ctx.token,
        },
        body: JSON.stringify({ scheme: clean }),
      }).catch(() => {});
    }

    function resolveEffectivePresetId() {
      if (cfg.preset === 'auto') {
        return getHostScheme() === 'dark' ? 'starry-nest' : 'nebula-day';
      }
      return THEME_PRESETS[cfg.preset] ? cfg.preset : 'nebula-day';
    }

    function resolveActiveRoleId(activity) {
      if (cfg.accentMode && cfg.accentMode !== 'follow-role' && cfg.accentMode !== 'off' && ROLE_PALETTES[cfg.accentMode]) {
        return cfg.accentMode;
      }
      const r = activity?.role || 'neon';
      return ROLE_PALETTES[r] ? r : 'neon';
    }

    function getMotionEnabled() {
      return cfg.enabled && !cfg.focusMode && cfg.motionLevel !== 'off';
    }

    function getSkinSuffix() {
      const s = String(cfg?.voice?.activeSkin || 'default').trim().toLowerCase();
      return s && s !== 'default' ? '&skin=' + encodeURIComponent(s) : '';
    }

    function getIntimacyMap() {
      try {
        return JSON.parse(localStorage.getItem(INTIMACY_KEY) || '{}') || {};
      } catch { return {}; }
    }

    function addIntimacy(role) {
      const m = getIntimacyMap();
      m[role] = (Number(m[role]) || 0) + 1;
      try { localStorage.setItem(INTIMACY_KEY, JSON.stringify(m)); } catch {}
      return m[role];
    }

    function buildPresetCssRules() {
      const chunks = [];
      for (const [id, preset] of Object.entries(THEME_PRESETS)) {
        const lines = Object.entries(preset.vars).map(([k, v]) => \`  \${k}: \${v} !important;\`);
        chunks.push(\`html[data-gk-theme="\${id}"] {\n  color-scheme: \${preset.scheme} !important;\n\${lines.join('\\n')}\n}\`);
      }
      return chunks.join('\\n');
    }

    function ensureThemeStyleTag() {
      let st = document.getElementById(THEME_STYLE_ID);
      if (st && st.dataset.gkThemeStyleVer === THEME_STYLE_VERSION) return st;
      if (!st) {
        st = document.createElement('style');
        st.id = THEME_STYLE_ID;
      }
      st.dataset.gkThemeStyleVer = THEME_STYLE_VERSION;
      st.textContent = \`
\${buildPresetCssRules()}
html[data-gk-theme] {
  --gk-ease-spring: cubic-bezier(.34, 1.4, .64, 1);
  --gk-ease-out: cubic-bezier(.16, 1, .3, 1);
}
html[data-gk-theme][data-gk-radius="compact"] {
  --gk-card-radius: 6px;
  --gk-r-sm: 3px; --gk-r-md: 6px; --gk-r-lg: 10px;
  --nux-radius-md: 8px !important; --nux-radius-lg: 10px !important; --nux-radius-xl: 14px !important; --nux-radius-2xl: 16px !important;
}
html[data-gk-theme][data-gk-radius="soft"] {
  --gk-card-radius: 12px;
  --gk-r-sm: 5px; --gk-r-md: 10px; --gk-r-lg: 14px;
  --nux-radius-md: 11px !important; --nux-radius-lg: 15px !important; --nux-radius-xl: 19px !important; --nux-radius-2xl: 21px !important;
}
html[data-gk-theme][data-gk-radius="round"] {
  --gk-card-radius: 18px;
  --gk-r-sm: 7px; --gk-r-md: 13px; --gk-r-lg: 18px;
  --nux-radius-md: 14px !important; --nux-radius-lg: 18px !important; --nux-radius-xl: 22px !important; --nux-radius-2xl: 26px !important;
}
html[data-gk-theme][data-gk-accent-on="1"] {
  --primary: var(--gk-role-primary) !important;
  --home-glow: var(--gk-role-glow) !important;
  --focus-ring-color: color-mix(in srgb, var(--gk-role-primary) 50%, transparent) !important;
  --nux-focus-ring: color-mix(in srgb, var(--gk-role-primary) 56%, transparent) !important;
}

/* === 1. 全局表面、代码语法对比度兜底与角色母题底纹（修复内层 bg-sidebar 覆盖、保留 Browser Hole 透明） === */
html[data-gk-theme][data-gk-scheme="dark"],
html[data-gk-theme][data-gk-scheme="dark"] body,
html[data-gk-theme][data-gk-scheme="dark"] body.theme-light {
  color-scheme: dark !important;
  --syntax-default-fg: #E6EDF3 !important;
  --syntax-comment: #8B949E !important;
  --syntax-keyword: #FF7B72 !important;
  --syntax-string: #A5D6FF !important;
  --syntax-number: #79C0FF !important;
  --syntax-function: #D2A8FF !important;
  --syntax-type: #FFA657 !important;
  --syntax-variable: #FFA657 !important;
  --syntax-operator: #FF7B72 !important;
  --syntax-punctuation: #C9D1D9 !important;
  --syntax-property: #79C0FF !important;
  --syntax-constant: #79C0FF !important;
  --syntax-tag: #7EE787 !important;
  --syntax-attribute: #79C0FF !important;
}
html[data-gk-theme][data-gk-scheme="light"],
html[data-gk-theme][data-gk-scheme="light"] body,
html[data-gk-theme][data-gk-scheme="light"] body.theme-dark {
  color-scheme: light !important;
  --syntax-default-fg: #1F2328 !important;
  --syntax-comment: #6E7781 !important;
  --syntax-keyword: #CF222E !important;
  --syntax-string: #0A3069 !important;
  --syntax-number: #0550AE !important;
  --syntax-function: #8250DF !important;
  --syntax-type: #953800 !important;
  --syntax-variable: #953800 !important;
  --syntax-operator: #CF222E !important;
  --syntax-punctuation: #24292F !important;
  --syntax-property: #0550AE !important;
  --syntax-constant: #0550AE !important;
  --syntax-tag: #116329 !important;
  --syntax-attribute: #0550AE !important;
}
html[data-gk-theme] > body:not([data-has-browser-hole="true"]) {
  background-color: var(--body-background, var(--background)) !important;
  color: var(--foreground) !important;
}
html[data-gk-theme] :is(.agy-shell, .agy-sheet, [data-testid="sidecar-iframe-slot"], iframe[data-testid="sidecar-iframe"]):not([data-has-browser-hole="true"]) {
  background-color: var(--content, var(--background)) !important;
}
html[data-gk-theme] :is(.bg-sidebar, aside.bg-sidebar, div.bg-sidebar, [class*="bg-sidebar"]):not([data-has-browser-hole="true"]):not(button):not(a):not([role="button"]):not([data-testid="new-conversation-button"]):not([data-testid="automations-button"]):not([data-testid="settings-button"]):not([data-testid="project-header"]):not([data-testid="conversation-row-sidebar"]):not(.agy-sidebar-row) {
  background-color: color-mix(in srgb, var(--sidebar) 90%, var(--gk-role-primary, #8b5cf6) 10%) !important;
}
html[data-gk-theme]:not([data-gk-intensity="minimal"]):not([data-gk-intensity="optical-neko"]):not([data-gk-focus="1"]):not([data-gk-wallpaper="on"]) :is(aside.bg-sidebar, div.h-full.bg-sidebar):not([data-has-browser-hole="true"]) {
  background-image: var(--gk-catnest-pattern), linear-gradient(180deg, var(--gk-role-tint, rgba(99,102,241,0.08)) 0%, transparent 45%, var(--gk-role-tint, rgba(99,102,241,0.06)) 100%) !important;
  background-size: 160px 160px, 100% 100% !important;
  background-repeat: repeat, no-repeat !important;
}
html[data-gk-theme][data-gk-intensity="optical-neko"]:not([data-gk-focus="1"]):not([data-gk-wallpaper="on"]) :is(aside.bg-sidebar, div.h-full.bg-sidebar):not([data-has-browser-hole="true"]) {
  background-image:
    radial-gradient(110% 34% at 15% 0%, color-mix(in srgb, var(--gk-role-primary) 13%, transparent), transparent 72%),
    radial-gradient(120% 38% at 50% 100%, color-mix(in srgb, var(--gk-role-accent2) 11%, transparent), transparent 75%) !important;
  background-repeat: no-repeat !important;
}
html[data-gk-theme] .bg-sidebar :is([class*="bg-sidebar"], [data-testid="section-header"]):not(button):not(a):not([role="button"]):not([data-testid="new-conversation-button"]):not([data-testid="automations-button"]):not([data-testid="settings-button"]):not([data-testid="project-header"]):not([data-testid="conversation-row-sidebar"]):not(.agy-sidebar-row) {
  background-image: none !important;
}
html[data-gk-theme][data-gk-intensity="vivid"]:not([data-gk-focus="1"]):not([data-gk-wallpaper="on"]) [data-testid="conversation-view"]:not([data-has-browser-hole="true"]),
html[data-gk-theme][data-gk-intensity="vivid"]:not([data-gk-focus="1"]):not([data-gk-wallpaper="on"]) .agy-home:not([data-has-browser-hole="true"]) {
  position: relative !important;
  isolation: isolate !important;
  background-color: var(--content, var(--background)) !important;
  background-image: var(--gk-catnest-pattern) !important;
  background-size: 160px 160px !important;
  background-repeat: repeat !important;
}
html[data-gk-theme][data-gk-intensity="optical-neko"]:not([data-gk-focus="1"]):not([data-gk-wallpaper="on"]) [data-testid="conversation-view"]:not([data-has-browser-hole="true"]),
html[data-gk-theme][data-gk-intensity="optical-neko"]:not([data-gk-focus="1"]):not([data-gk-wallpaper="on"]) .agy-home:not([data-has-browser-hole="true"]) {
  position: relative !important;
  isolation: isolate !important;
  background-color: var(--content, var(--background)) !important;
  background-image: none !important;
}
/* 光学高定：柔和星绒主按钮与通透光影层次 */
html[data-gk-theme][data-gk-intensity="optical-neko"] [data-testid="new-conversation-button"] {
  background: linear-gradient(135deg, color-mix(in srgb, var(--gk-role-primary) 88%, #ffffff 12%), color-mix(in srgb, var(--gk-role-accent2) 82%, var(--gk-role-primary) 18%)) !important;
  box-shadow: 0 10px 26px -10px var(--gk-role-glow), inset 0 1px 0 rgba(255,255,255,0.58) !important;
}
html[data-gk-theme][data-gk-intensity="optical-neko"] :is(.gk-overview-host, [data-testid="overview-panel-host-sibling"]) {
  background: color-mix(in srgb, var(--glass) 88%, transparent) !important;
  border: 1px solid color-mix(in srgb, var(--gk-role-primary) 26%, var(--glass-border)) !important;
  box-shadow: 0 22px 54px -18px rgba(15, 23, 42, 0.22), 0 8px 24px -12px var(--gk-role-glow), inset 0 1px 0 var(--gk-specular) !important;
}
html[data-gk-theme][data-gk-wallpaper="on"] body,
html[data-gk-theme][data-gk-wallpaper="on"] #root,
html[data-gk-theme][data-gk-wallpaper="on"] [class*="bg-background"],
html[data-gk-theme][data-gk-wallpaper="on"] [class*="bg-content"],
html[data-gk-theme][data-gk-wallpaper="on"] [class*="bg-sidebar"]:not(button):not(a):not([role="button"]):not([data-testid="new-conversation-button"]),
html[data-gk-theme][data-gk-wallpaper="on"] [data-testid="conversation-view"],
html[data-gk-theme][data-gk-wallpaper="on"] .agy-home {
  background-color: color-mix(in srgb, var(--background) 80%, transparent) !important;
  background-image: none !important;
}
/* 严格避让 Browser Hole */
html[data-gk-theme] :is(.browser-hole-ancestor, [data-pane-id], [data-main-content-body], [data-side-panel-body], [data-testid="conversation-view"], .agy-home)[data-has-browser-hole="true"],
html[data-gk-theme] > body[data-has-browser-hole="true"],
html[data-gk-theme] > body[data-has-drawer-browser-hole="true"] :is(.browser-hole-ancestor, .aux-drawer-backdrop) {
  background-color: transparent !important;
  background-image: none !important;
}
html[data-gk-theme] [data-testid="sidebar-split"] > div:nth-child(2):not([data-sash-handle]) {
  background: linear-gradient(180deg, var(--gk-role-primary), var(--gk-role-accent2), transparent) !important;
  opacity: 0.35;
}

/* === 1.9 窗口隐藏/最小化时暂停全部 CSS 动画（0 GPU 动画开销，与 host-injector dataset.gkHidden 联动） === */
html[data-gk-hidden="1"] *,
html[data-gk-hidden="1"] *::before,
html[data-gk-hidden="1"] *::after {
  animation-play-state: paused !important;
}

/* === 2. 顶部菜单栏 & 工具栏 === */
html[data-gk-theme] [data-testid="title-menu-bar"] {
  position: relative !important;
  background: linear-gradient(90deg, color-mix(in srgb, var(--sidebar) 88%, var(--gk-role-primary) 12%), color-mix(in srgb, var(--sidebar) 92%, var(--gk-role-accent2) 8%)) !important;
  border-bottom: 1px solid color-mix(in srgb, var(--gk-role-primary) 24%, var(--border)) !important;
}
html[data-gk-theme]:not([data-gk-intensity="minimal"]) [data-testid="title-menu-bar"]::before {
  content: "";
  position: absolute;
  left: 0;
  right: 0;
  top: 0;
  height: 2.5px;
  pointer-events: none;
  background: var(--gk-role-gradient);
  opacity: 0.92;
}
html[data-gk-theme] [data-testid="title-menu-bar-item"] {
  border-radius: 7px !important;
  transition: background-color 0.14s ease, color 0.14s ease, transform 0.14s var(--gk-ease-spring) !important;
}
html[data-gk-theme] [data-testid="title-menu-bar-item"]:hover {
  background: color-mix(in srgb, var(--gk-role-primary) 15%, var(--card)) !important;
  color: var(--gk-role-primary) !important;
}
html[data-gk-theme] [data-testid="pane-titlebar-toolbar"] {
  background: color-mix(in srgb, var(--content) 82%, var(--gk-role-primary) 6%) !important;
  border-bottom: 1px solid color-mix(in srgb, var(--gk-role-primary) 18%, var(--border)) !important;
}

/* === 3. 左侧边栏按钮、项目头与选中项 === */
html[data-gk-theme] [data-testid="new-conversation-button"] {
  background: var(--gk-role-gradient) !important;
  color: #ffffff !important;
  border: 1px solid color-mix(in srgb, #ffffff 36%, transparent) !important;
  border-radius: var(--gk-r-md, 10px) !important;
  font-weight: 700 !important;
  box-shadow: 0 6px 16px -6px var(--gk-role-glow), inset 0 1px 0 rgba(255,255,255,0.45) !important;
  transition: transform 0.18s var(--gk-ease-spring), box-shadow 0.2s ease, filter 0.18s ease !important;
}
html[data-gk-theme] [data-testid="new-conversation-button"]:hover {
  transform: translateY(-1px);
  filter: brightness(1.06);
  box-shadow: 0 10px 22px -6px var(--gk-role-glow), inset 0 1px 0 rgba(255,255,255,0.6) !important;
}
html[data-gk-theme]:not([data-gk-intensity="minimal"]) [data-testid="new-conversation-button"]::before {
  content: "✦";
  margin-right: 5px;
  font-size: 11px;
  filter: drop-shadow(0 0 4px rgba(255,255,255,0.85));
}
html[data-gk-theme] [data-testid="project-header"] {
  position: relative !important;
  border-radius: var(--gk-r-md, 8px) !important;
  background: color-mix(in srgb, var(--card) 56%, var(--gk-role-tint, transparent)) !important;
  border: 1px solid color-mix(in srgb, var(--gk-role-primary) 20%, transparent) !important;
  padding-left: 10px !important;
}
html[data-gk-theme] [data-testid="project-header"]::before {
  content: "";
  position: absolute;
  left: 3px;
  top: 22%;
  bottom: 22%;
  width: 3px;
  border-radius: 999px;
  background: var(--gk-role-gradient);
}
html[data-gk-theme] :is([data-testid="automations-button"], [data-testid="settings-button"]) {
  border-radius: var(--gk-r-md, 9px) !important;
  transition: background-color 0.16s ease, border-color 0.16s ease !important;
}
html[data-gk-theme] :is([data-testid="automations-button"], [data-testid="settings-button"]):hover {
  background: color-mix(in srgb, var(--gk-role-primary) 13%, var(--card)) !important;
}
/* === 脱敏录屏：一键隐藏侧边栏所有工作区、项目与历史对话列表（保留顶栏与底部设置位，零穿帮水印） === */
html[data-gk-privacy-workspaces="1"] :is(aside.bg-sidebar, div.h-full.bg-sidebar, [data-testid="sidebar-split"]) :is(
  [data-testid="project-header"],
  [data-testid="conversation-row-sidebar"],
  .agy-sidebar-row,
  [data-gk-privacy-ws="1"]
) {
  visibility: hidden !important;
  opacity: 0 !important;
  pointer-events: none !important;
  user-select: none !important;
}
html[data-gk-privacy-workspaces="1"] :is(aside.bg-sidebar, div.h-full.bg-sidebar) [data-gk-privacy-ws-scroll="1"] {
  visibility: hidden !important;
  opacity: 0 !important;
  pointer-events: none !important;
  scrollbar-width: none !important;
}
html[data-gk-privacy-workspaces="1"] :is(aside.bg-sidebar, div.h-full.bg-sidebar) [data-gk-privacy-ws-scroll="1"]::-webkit-scrollbar {
  display: none !important;
}
/* 侧边栏底部极隐形悬停脱敏按钮（平时完全透明不入镜，仅鼠标移近底部或按钮时浮现） */
#\${PRIVACY_WS_BTN_ID} {
  position: fixed;
  z-index: 2147482480;
  width: 26px;
  height: 26px;
  border-radius: 8px;
  border: 1px solid color-mix(in srgb, var(--gk-role-primary, #60a5fa) 32%, transparent);
  background: color-mix(in srgb, var(--card, #111827) 84%, transparent);
  color: var(--foreground, #e2e8f0);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 13px;
  line-height: 1;
  cursor: pointer;
  padding: 0;
  opacity: 0;
  backdrop-filter: blur(10px);
  box-shadow: 0 4px 12px -4px rgba(2, 6, 23, 0.45);
  transition: opacity 0.18s ease, transform 0.16s ease, border-color 0.16s ease, background-color 0.16s ease;
}
#\${PRIVACY_WS_BTN_ID}:hover,
#\${PRIVACY_WS_BTN_ID}:focus-visible,
#\${PRIVACY_WS_BTN_ID}.is-peek {
  opacity: 0.94;
}
#\${PRIVACY_WS_BTN_ID}:hover {
  transform: scale(1.06);
  border-color: color-mix(in srgb, var(--gk-role-primary, #60a5fa) 70%, #ffffff 30%);
}
#\${PRIVACY_WS_BTN_ID}.is-active {
  background: color-mix(in srgb, var(--gk-role-primary, #3b82f6) 28%, var(--card, #111827));
  border-color: color-mix(in srgb, var(--gk-role-primary, #60a5fa) 78%, #ffffff 22%);
}
@keyframes gkRunDotPulse {
  0%, 100% { transform: translateY(-50%) scale(0.84); opacity: 0.72; }
  50% { transform: translateY(-50%) scale(1.16); opacity: 1; }
}
html[data-gk-theme] :is([data-testid="conversation-row-sidebar"], .agy-sidebar-row) {
  position: relative !important;
  border-radius: var(--gk-r-md, 9px) !important;
  transition: background-color 0.14s ease, border-color 0.16s ease, transform 0.16s var(--gk-ease-spring), box-shadow 0.18s ease !important;
}
html[data-gk-theme] :is([data-testid="conversation-row-sidebar"], .agy-sidebar-row):hover:not([data-selected="true"]):not(.gk-row-spinning) {
  background-color: color-mix(in srgb, var(--gk-role-primary) 10%, var(--card)) !important;
  transform: translateX(2px);
}
/* === 侧栏会话双通道正交区分：1) 当前选中 = 唯一高饱和主题实心卡 + 左侧 3.5px 粗光柱 + ✦ 星芒 === */
html[data-gk-theme] :is([data-testid="conversation-row-sidebar"], .agy-sidebar-row)[data-selected="true"] {
  background-color: color-mix(in srgb, var(--gk-role-primary) 26%, var(--card, #1c223e)) !important;
  background-image: linear-gradient(108deg, color-mix(in srgb, var(--gk-role-primary) 34%, var(--card, #1c223e)) 0%, color-mix(in srgb, var(--gk-role-accent2, var(--gk-role-primary)) 19%, var(--card, #1c223e)) 62%, color-mix(in srgb, var(--gk-role-primary) 13%, var(--card, #1c223e)) 100%) !important;
  border: 1px solid color-mix(in srgb, var(--gk-role-primary, var(--primary)) 76%, #ffffff 24%) !important;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.22), 0 8px 20px -10px var(--gk-role-glow), 0 0 0 1px color-mix(in srgb, var(--gk-role-primary) 22%, transparent) !important;
}
html[data-gk-theme][data-gk-scheme="light"] :is([data-testid="conversation-row-sidebar"], .agy-sidebar-row)[data-selected="true"] {
  background-color: color-mix(in srgb, var(--gk-role-primary) 16%, var(--card, #ffffff)) !important;
  background-image: linear-gradient(108deg, color-mix(in srgb, var(--gk-role-primary) 20%, var(--card, #ffffff)) 0%, color-mix(in srgb, var(--gk-role-accent2, var(--gk-role-primary)) 12%, var(--card, #ffffff)) 64%, color-mix(in srgb, var(--card, #ffffff) 94%, var(--gk-role-primary) 6%) 100%) !important;
  border: 1px solid color-mix(in srgb, var(--gk-role-primary, var(--primary)) 62%, rgba(15, 23, 42, 0.14)) !important;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.92), 0 6px 16px -8px color-mix(in srgb, var(--gk-role-primary) 42%, transparent) !important;
}
html[data-gk-theme] :is([data-testid="conversation-row-sidebar"], .agy-sidebar-row)[data-selected="true"] span.truncate {
  font-weight: 600 !important;
}
html[data-gk-theme][data-gk-scheme="dark"] :is([data-testid="conversation-row-sidebar"], .agy-sidebar-row)[data-selected="true"] span.truncate {
  color: #ffffff !important;
}
html[data-gk-theme] :is([data-testid="conversation-row-sidebar"], .agy-sidebar-row)[data-selected="true"]::after {
  content: "";
  position: absolute;
  left: 2px;
  top: 14%;
  bottom: 14%;
  width: 3.5px;
  border-radius: 999px;
  background: linear-gradient(180deg, #ffffff 0%, var(--gk-role-primary, var(--primary)) 26%, var(--gk-role-accent2, #38BDF8) 72%, var(--gk-role-accent3, #EC4899) 100%);
  box-shadow: 0 0 10px var(--gk-role-glow), 0 0 4px var(--gk-role-primary, var(--primary));
  pointer-events: none;
}
html[data-gk-theme][data-gk-scheme="light"] :is([data-testid="conversation-row-sidebar"], .agy-sidebar-row)[data-selected="true"]::after {
  background: linear-gradient(180deg, var(--gk-role-primary, #6366F1) 0%, var(--gk-role-accent2, #38BDF8) 54%, var(--gk-role-accent3, #EC4899) 100%);
  box-shadow: 0 0 8px color-mix(in srgb, var(--gk-role-primary, #6366F1) 52%, transparent);
}
html[data-gk-theme] :is([data-testid="conversation-row-sidebar"], .agy-sidebar-row)[data-selected="true"]::before {
  content: "✦";
  position: absolute;
  left: 11px;
  top: 50%;
  transform: translateY(-50%);
  font-size: 11px;
  line-height: 1;
  color: #ffffff;
  text-shadow: 0 0 8px var(--gk-role-primary, var(--primary)), 0 0 14px var(--gk-role-glow);
  pointer-events: none;
}
html[data-gk-theme][data-gk-scheme="light"] :is([data-testid="conversation-row-sidebar"], .agy-sidebar-row)[data-selected="true"]::before {
  color: var(--gk-role-primary, var(--primary));
  text-shadow: 0 0 6px color-mix(in srgb, var(--gk-role-primary, var(--primary)) 45%, transparent);
}

/* === 3.5 运行态独立语义通道（翡翠青绿呼吸光点 + 轻透无硬框绿晕）与运行旋转指示器 === */
html[data-gk-theme] [data-testid="conversation-row-sidebar"].gk-row-spinning:not([data-selected="true"]) {
  background-color: transparent !important;
  background-image: linear-gradient(90deg, rgba(16, 185, 129, 0.14) 0%, rgba(6, 182, 212, 0.05) 66%, transparent 100%) !important;
  border: 1px solid transparent !important;
  box-shadow: none !important;
}
html[data-gk-theme][data-gk-scheme="light"] [data-testid="conversation-row-sidebar"].gk-row-spinning:not([data-selected="true"]) {
  background-image: linear-gradient(90deg, rgba(16, 185, 129, 0.15) 0%, rgba(6, 182, 212, 0.05) 68%, transparent 100%) !important;
}
html[data-gk-theme] [data-testid="conversation-row-sidebar"].gk-row-spinning:not([data-selected="true"]):hover {
  background-image: linear-gradient(90deg, rgba(16, 185, 129, 0.21) 0%, rgba(6, 182, 212, 0.09) 72%, rgba(16, 185, 129, 0.03) 100%) !important;
  border-color: rgba(52, 211, 153, 0.28) !important;
  transform: translateX(2px);
}
html[data-gk-theme] [data-testid="conversation-row-sidebar"].gk-row-spinning:not([data-selected="true"]) span.truncate {
  color: color-mix(in srgb, var(--foreground, #E2E8F0) 84%, #6EE7B7 16%) !important;
}
html[data-gk-theme][data-gk-scheme="light"] [data-testid="conversation-row-sidebar"].gk-row-spinning:not([data-selected="true"]) span.truncate {
  color: color-mix(in srgb, var(--foreground, #0F172A) 78%, #047857 22%) !important;
}
html[data-gk-theme] [data-testid="conversation-row-sidebar"].gk-row-spinning:not([data-selected="true"])::before {
  content: "";
  position: absolute;
  left: 11px;
  top: 50%;
  width: 7px;
  height: 7px;
  border-radius: 999px;
  background: #34D399;
  box-shadow: 0 0 0 2.5px rgba(52, 211, 153, 0.22), 0 0 9px rgba(16, 185, 129, 0.88);
  transform: translateY(-50%);
  animation: gkRunDotPulse 1.8s ease-in-out infinite;
  pointer-events: none;
}
html[data-gk-theme][data-gk-scheme="light"] [data-testid="conversation-row-sidebar"].gk-row-spinning:not([data-selected="true"])::before {
  background: #10B981;
  box-shadow: 0 0 0 2.5px rgba(16, 185, 129, 0.22), 0 0 7px rgba(5, 150, 105, 0.58);
}
/* 叠加态：当前选中 且 正在运行（保留高饱和选中卡 + 翡翠→主题双色粗光柱 + 白环翡翠绿呼吸光点） */
html[data-gk-theme] [data-testid="conversation-row-sidebar"][data-selected="true"].gk-row-spinning::after {
  background: linear-gradient(180deg, #34D399 0%, #10B981 36%, var(--gk-role-primary, #8B5CF6) 76%, var(--gk-role-accent2, #38BDF8) 100%) !important;
  box-shadow: 0 0 10px rgba(52, 211, 153, 0.72), 0 0 6px var(--gk-role-glow) !important;
}
html[data-gk-theme] [data-testid="conversation-row-sidebar"][data-selected="true"].gk-row-spinning::before {
  content: "";
  left: 11px;
  width: 8px;
  height: 8px;
  border-radius: 999px;
  background: #34D399;
  border: 1.5px solid rgba(255, 255, 255, 0.94);
  box-shadow: 0 0 0 2px rgba(16, 185, 129, 0.30), 0 0 10px rgba(52, 211, 153, 0.92);
  text-shadow: none;
  animation: gkRunDotPulse 1.8s ease-in-out infinite;
}
html[data-gk-theme] [data-testid="conversation-row-sidebar"].gk-row-spinning [data-testid="status-loading-spinner"] {
  filter: drop-shadow(0 0 5px rgba(52, 211, 153, 0.68));
}
html[data-gk-theme]:not([data-gk-spinner="native"]) [data-testid="status-loading-spinner"] {
  position: relative !important;
  opacity: 1 !important;
  overflow: visible !important;
}
html[data-gk-theme]:is([data-gk-spinner="role-motif"], [data-gk-spinner="paw-bounce"]) [data-testid="status-loading-spinner"] > [data-agent-state-dot] {
  opacity: 0 !important;
}
@keyframes gkSpinnerOrbit {
  0% { transform: translate(-50%, -50%) rotate(0deg) scale(0.92); }
  50% { transform: translate(-50%, -50%) rotate(180deg) scale(1.08); }
  100% { transform: translate(-50%, -50%) rotate(360deg) scale(0.92); }
}
@keyframes gkSpinnerPawBounce {
  0%, 100% { transform: translate(-50%, -50%) rotate(-10deg) scale(0.92); }
  50% { transform: translate(-50%, -54%) rotate(10deg) scale(1.10); }
}
html[data-gk-theme]:is([data-gk-spinner="role-motif"], [data-gk-spinner="paw-bounce"]) [data-testid="status-loading-spinner"]::before {
  content: "";
  position: absolute;
  left: 50%;
  top: 50%;
  width: 17px;
  height: 17px;
  pointer-events: none;
  background-repeat: no-repeat;
  background-position: center;
  background-size: contain;
  transform: translate(-50%, -50%);
  filter: drop-shadow(0 0 5px var(--gk-role-glow));
}
html[data-gk-theme][data-gk-spinner="role-motif"] [data-testid="status-loading-spinner"]::before {
  background-image: var(--gk-spinner-role-svg);
  animation: gkSpinnerOrbit 2.4s linear infinite;
}
html[data-gk-theme][data-gk-spinner="paw-bounce"] [data-testid="status-loading-spinner"]::before {
  background-image: var(--gk-spinner-paw-svg);
  animation: gkSpinnerPawBounce 1.15s ease-in-out infinite;
}
html[data-gk-theme][data-gk-spinner="prism-dots"] [data-testid="status-loading-spinner"] {
  filter: drop-shadow(0 0 5px var(--gk-role-glow));
}
html[data-gk-theme][data-gk-spinner="prism-dots"] [data-testid="status-loading-spinner"] > [data-agent-state-dot]:nth-child(1) {
  background-color: var(--gk-role-primary) !important;
}
html[data-gk-theme][data-gk-spinner="prism-dots"] [data-testid="status-loading-spinner"] > [data-agent-state-dot]:nth-child(2) {
  background-color: var(--gk-role-accent2) !important;
}
html[data-gk-theme][data-gk-spinner="prism-dots"] [data-testid="status-loading-spinner"] > [data-agent-state-dot]:nth-child(3) {
  background-color: var(--gk-role-accent3) !important;
}
html[data-gk-theme][data-gk-spinner="prism-dots"] [data-testid="status-loading-spinner"] > [data-agent-state-dot]:nth-child(4) {
  background-color: color-mix(in srgb, var(--gk-role-primary) 55%, #ffffff) !important;
}
html[data-gk-theme]:is([data-gk-focus="1"], [data-gk-motion="off"]) [data-testid="status-loading-spinner"]::before {
  animation: none !important;
}
html[data-gk-theme]:not([data-gk-intensity="minimal"]):not([data-gk-focus="1"]) .animate-shimmer-text .shimmer-text-content {
  color: color-mix(in srgb, var(--foreground) 72%, var(--gk-role-primary) 28%) !important;
}

/* === 3.6 左侧原生对话轮次导航栏 ([data-testid="conversation-navigator"]) 3 套主题美化 + 防误伤 === */
html[data-gk-theme]:not([data-gk-nav="native"]) [data-testid="conversation-navigator"] ol {
  position: relative !important;
  z-index: 1 !important;
}
html[data-gk-theme]:not([data-gk-nav="native"]) [data-testid="conversation-navigator"] ol::before {
  content: "";
  position: absolute;
  inset: -6px 5px;
  z-index: -1;
  pointer-events: none;
  border-radius: 999px;
  opacity: 0;
  transition: opacity 0.22s ease, background-color 0.22s ease, border-color 0.22s ease, box-shadow 0.22s ease;
}
html[data-gk-theme]:not([data-gk-nav="native"]) [data-testid="conversation-navigator"] button[data-testid="conversation-navigator-turn"] > span {
  transition: transform 0.2s var(--gk-ease-spring), background-color 0.2s ease, box-shadow 0.2s ease, filter 0.2s ease, width 0.2s var(--gk-ease-spring), height 0.2s var(--gk-ease-spring) !important;
}
/* 样式 1：星轨胶囊风（prism-capsule） */
html[data-gk-theme]:is([data-gk-nav="prism-capsule"], :not([data-gk-nav])) [data-testid="conversation-navigator"] ol::before {
  background: color-mix(in srgb, var(--glass, var(--card)) 82%, var(--gk-role-primary) 18%);
  border: 1px solid color-mix(in srgb, var(--gk-role-primary) 26%, var(--glass-border, var(--border)));
  box-shadow: 0 8px 22px -10px var(--gk-role-glow), inset 0 1px 0 var(--gk-specular, rgba(255, 255, 255, 0.4));
  backdrop-filter: blur(12px) saturate(135%);
  opacity: 0.35;
}
html[data-gk-theme]:is([data-gk-nav="prism-capsule"], :not([data-gk-nav])) [data-testid="conversation-navigator"]:is(:hover, :focus-within) ol::before {
  opacity: 1;
}
html[data-gk-theme]:is([data-gk-nav="prism-capsule"], :not([data-gk-nav])) [data-testid="conversation-navigator"] button:not([data-active="true"]) > span {
  background-color: color-mix(in srgb, var(--gk-role-primary) 38%, var(--muted-foreground)) !important;
}
html[data-gk-theme]:is([data-gk-nav="prism-capsule"], :not([data-gk-nav])) [data-testid="conversation-navigator"] button:not([data-active="true"]):is(:hover, :focus-visible) > span {
  transform: scale(1.38) !important;
  background-color: var(--gk-role-primary) !important;
  box-shadow: 0 0 8px var(--gk-role-glow) !important;
}
html[data-gk-theme]:is([data-gk-nav="prism-capsule"], :not([data-gk-nav])) [data-testid="conversation-navigator"][data-mode="dots"] button[data-active="true"] > span {
  width: 6px !important;
  height: 14px !important;
  border-radius: 999px !important;
  background: var(--gk-role-gradient, var(--gk-role-primary)) !important;
  box-shadow: 0 0 10px var(--gk-role-glow) !important;
}
html[data-gk-theme]:is([data-gk-nav="prism-capsule"], :not([data-gk-nav])) [data-testid="conversation-navigator"][data-mode="chapters"] button[data-active="true"] > span {
  background: var(--gk-role-gradient, var(--gk-role-primary)) !important;
  box-shadow: 0 0 10px var(--gk-role-glow) !important;
}
/* 样式 2：星芒符号风（star-motif） */
html[data-gk-theme][data-gk-nav="star-motif"] [data-testid="conversation-navigator"] ol::before {
  left: 50%;
  right: auto;
  top: -4px;
  bottom: -4px;
  width: 1.5px;
  transform: translateX(-50%);
  background: linear-gradient(180deg, transparent 0%, color-mix(in srgb, var(--gk-role-primary) 36%, transparent) 20%, color-mix(in srgb, var(--gk-role-accent2, var(--gk-role-primary)) 36%, transparent) 80%, transparent 100%);
  opacity: 0.65;
}
html[data-gk-theme][data-gk-nav="star-motif"] [data-testid="conversation-navigator"]:is(:hover, :focus-within) ol::before {
  opacity: 1;
}
html[data-gk-theme][data-gk-nav="star-motif"] [data-testid="conversation-navigator"][data-mode="dots"] button:not([data-active="true"]) > span {
  width: 5px !important;
  height: 5px !important;
  background-color: color-mix(in srgb, var(--gk-role-primary) 42%, var(--muted-foreground)) !important;
}
html[data-gk-theme][data-gk-nav="star-motif"] [data-testid="conversation-navigator"][data-mode="dots"] button:not([data-active="true"]):is(:hover, :focus-visible) > span {
  width: 9px !important;
  height: 9px !important;
  border-radius: 0 !important;
  background: var(--gk-role-primary) !important;
  clip-path: polygon(50% 0%, 63% 37%, 100% 50%, 63% 63%, 50% 100%, 37% 63%, 0% 50%, 37% 37%) !important;
  filter: drop-shadow(0 0 4px var(--gk-role-glow)) !important;
}
html[data-gk-theme][data-gk-nav="star-motif"] [data-testid="conversation-navigator"][data-mode="dots"] button[data-active="true"] > span {
  width: 11px !important;
  height: 11px !important;
  border-radius: 0 !important;
  background: var(--gk-role-gradient, var(--gk-role-primary)) !important;
  clip-path: polygon(50% 0%, 63% 37%, 100% 50%, 63% 63%, 50% 100%, 37% 63%, 0% 50%, 37% 37%) !important;
  filter: drop-shadow(0 0 6px var(--gk-role-glow)) !important;
}
html[data-gk-theme][data-gk-nav="star-motif"] [data-testid="conversation-navigator"][data-mode="chapters"] button[data-active="true"] > span {
  background: var(--gk-role-gradient, var(--gk-role-primary)) !important;
  filter: drop-shadow(0 0 5px var(--gk-role-glow)) !important;
}
/* 样式 3：极简微调风（subtle-tint） */
html[data-gk-theme][data-gk-nav="subtle-tint"] [data-testid="conversation-navigator"] ol::before {
  opacity: 0 !important;
}
html[data-gk-theme][data-gk-nav="subtle-tint"] [data-testid="conversation-navigator"] button:not([data-active="true"]) > span {
  background-color: color-mix(in srgb, var(--gk-role-primary) 32%, var(--muted-foreground)) !important;
}
html[data-gk-theme][data-gk-nav="subtle-tint"] [data-testid="conversation-navigator"] button:not([data-active="true"]):is(:hover, :focus-visible) > span {
  background-color: var(--gk-role-primary) !important;
}
html[data-gk-theme][data-gk-nav="subtle-tint"] [data-testid="conversation-navigator"] button[data-active="true"] > span {
  background-color: var(--gk-role-primary) !important;
}
/* 悬停轮次预览卡片公共主题化（由 JS 预标 .gk-nav-card-popup，零 :has() 回溯，3 套美化共享，native 跳过） */
html[data-gk-theme]:not([data-gk-nav="native"]) .gk-nav-card-popup {
  position: relative !important;
  overflow: hidden !important;
  border-radius: var(--nux-radius-lg, 14px) !important;
  background: color-mix(in srgb, var(--gk-popover-bg, var(--glass)) 92%, var(--gk-role-primary) 8%) !important;
  background-image: var(--gk-surface-sheen) !important;
  border: 1px solid color-mix(in srgb, var(--gk-role-primary) 34%, var(--glass-border, var(--border))) !important;
  box-shadow: 0 14px 34px -12px var(--gk-role-glow), var(--glass-shadow, 0 12px 32px rgba(15, 23, 42, 0.16)) !important;
  backdrop-filter: blur(18px) saturate(145%) !important;
  color: var(--foreground) !important;
}
html[data-gk-theme]:not([data-gk-nav="native"]):not([data-gk-focus="1"]):not([data-gk-intensity="minimal"]) .gk-nav-card-popup::before {
  content: "";
  position: absolute;
  left: 12px;
  right: 12px;
  top: 0;
  height: 2px;
  border-radius: 999px;
  pointer-events: none;
  background: var(--gk-role-gradient, var(--gk-role-primary));
  opacity: 0.9;
}
html[data-gk-theme]:not([data-gk-nav="native"]) [data-testid="conversation-navigator-card"]:hover {
  background: color-mix(in srgb, var(--gk-role-primary) 10%, transparent) !important;
}
/* 专注模式 / 极简档 / 静态动效收敛（绝不隐藏原生导航栏本身） */
html[data-gk-theme]:is([data-gk-focus="1"], [data-gk-intensity="minimal"]) [data-testid="conversation-navigator"] ol::before {
  opacity: 0 !important;
}
html[data-gk-theme]:is([data-gk-focus="1"], [data-gk-intensity="minimal"]) [data-testid="conversation-navigator"] button > span {
  box-shadow: none !important;
  filter: none !important;
}
html[data-gk-theme][data-gk-motion="off"] [data-testid="conversation-navigator"] * {
  transition: none !important;
}

/* === 4. 截图 2 红圈：悬浮 Overview 卡片全量二次元猫窝重绘 === */
html[data-gk-theme] :is(.gk-overview-host, [data-testid="overview-panel-host-sibling"]) {
  position: relative !important;
  background: color-mix(in srgb, var(--glass) 92%, var(--gk-role-primary) 8%) !important;
  background-image: var(--gk-surface-sheen) !important;
  backdrop-filter: blur(18px) saturate(145%) !important;
  border: 1.5px solid color-mix(in srgb, var(--gk-role-primary) 42%, var(--glass-border)) !important;
  border-radius: var(--nux-radius-xl, 18px) !important;
  box-shadow: 0 18px 44px -14px var(--gk-role-glow), var(--glass-shadow), inset 0 1px 0 var(--gk-specular) !important;
  overflow: visible !important;
}
html[data-gk-theme]:not([data-gk-intensity="minimal"]) .gk-overview-host::before {
  content: "";
  position: absolute;
  left: 14px;
  right: 14px;
  top: 0;
  height: 2.5px;
  border-radius: 999px;
  pointer-events: none;
  z-index: 3;
  background: var(--gk-role-gradient);
  box-shadow: 0 0 10px var(--gk-role-glow);
}
/* Vivid 与 Optical-Neko 档下 Overview 顶部双猫耳尖装饰（跟随角色主渐变着色） */
html[data-gk-theme]:is([data-gk-intensity="vivid"], [data-gk-intensity="optical-neko"]):not([data-gk-focus="1"]) .gk-overview-host::after {
  content: "";
  position: absolute;
  top: -11px;
  left: 18px;
  right: 18px;
  height: 12px;
  pointer-events: none;
  z-index: 2;
  background: var(--gk-role-gradient);
  filter: drop-shadow(0 -2px 6px var(--gk-role-glow));
  -webkit-mask-repeat: no-repeat;
  -webkit-mask-position: left bottom, right bottom;
  -webkit-mask-size: 26px 12px, 26px 12px;
  -webkit-mask-image:
    url("data:image/svg+xml;utf8,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 26 12'%3E%3Cpath d='M1 12 L8.5 1.2 Q10.5 -0.4 13.5 2.2 L25 12 Z' fill='black'/%3E%3C/svg%3E"),
    url("data:image/svg+xml;utf8,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 26 12'%3E%3Cpath d='M25 12 L17.5 1.2 Q15.5 -0.4 12.5 2.2 L1 12 Z' fill='black'/%3E%3C/svg%3E");
}
html[data-gk-theme] [data-testid="overview-panel"] {
  background: transparent !important;
  color: var(--foreground) !important;
}
html[data-gk-theme] [data-testid="overview-panel"] > div:first-child {
  border-bottom: 1px solid color-mix(in srgb, var(--gk-role-primary) 22%, var(--border)) !important;
  background: linear-gradient(90deg, color-mix(in srgb, var(--gk-role-primary) 10%, transparent), color-mix(in srgb, var(--gk-role-accent2) 8%, transparent)) !important;
  border-radius: var(--nux-radius-xl, 18px) var(--nux-radius-xl, 18px) 0 0 !important;
}
html[data-gk-theme] [data-testid="overview-panel"] .divide-y > * + * {
  border-top-color: color-mix(in srgb, var(--gk-role-primary) 16%, var(--border)) !important;
}
html[data-gk-theme] [data-testid="overview-panel"] :is([data-testid^="overview-panel-row-"], [data-testid="side-question-row"], [data-testid="artifact-row"], [data-testid="subagent-node"]) {
  position: relative !important;
  border-radius: 10px !important;
  transition: background-color 0.16s ease, transform 0.16s var(--gk-ease-spring), box-shadow 0.18s ease !important;
}
html[data-gk-theme] [data-testid="overview-panel"] :is([data-testid^="overview-panel-row-"], [data-testid="side-question-row"], [data-testid="artifact-row"], [data-testid="subagent-node"]):hover {
  background: linear-gradient(90deg, color-mix(in srgb, var(--gk-role-primary) 15%, transparent), color-mix(in srgb, var(--gk-role-accent2) 9%, transparent)) !important;
  transform: translateX(2px);
  box-shadow: inset 3px 0 0 var(--gk-role-primary) !important;
}
html[data-gk-theme] [data-testid="overview-panel"] svg {
  color: var(--gk-role-primary) !important;
}
html[data-gk-theme] [data-testid="overview-panel"] span[class*="rounded"] {
  background: color-mix(in srgb, var(--gk-role-primary) 16%, var(--secondary)) !important;
  color: var(--gk-role-primary) !important;
  border: 1px solid color-mix(in srgb, var(--gk-role-primary) 28%, transparent) !important;
  font-weight: 700 !important;
}
/* 基米窝 × Swarm 合体一级直达入口（紧贴猫窝插件正上方，与原生行 100% 同款排版与悬停手感） */
.gk-unified-hive-entry {
  appearance: none !important;
  width: 100% !important;
  display: flex !important;
  align-items: center !important;
  gap: 8px !important;
  padding: 6px 10px !important;
  margin: 1px 0 !important;
  border: 0 !important;
  border-radius: 8px !important;
  background: transparent !important;
  color: var(--foreground, #1e293b) !important;
  font-size: 13px !important;
  font-weight: 500 !important;
  line-height: 1.35 !important;
  text-align: left !important;
  cursor: pointer !important;
  transition: background-color 0.14s ease, color 0.14s ease, transform 0.14s ease !important;
}
.gk-unified-hive-entry:hover {
  background: linear-gradient(90deg, color-mix(in srgb, var(--gk-role-primary, #6366f1) 14%, transparent), color-mix(in srgb, var(--gk-role-accent2, #ec4899) 8%, transparent)) !important;
  color: var(--gk-role-primary, #4f46e5) !important;
}
.gk-unified-hive-entry .gk-uh-icon {
  width: 16px !important;
  height: 16px !important;
  flex-shrink: 0 !important;
  border-radius: 4px !important;
  object-fit: contain !important;
}
.gk-unified-hive-entry .gk-uh-label {
  flex: 1 1 auto !important;
  min-width: 0 !important;
  white-space: nowrap !important;
  overflow: hidden !important;
  text-overflow: ellipsis !important;
}
.gk-unified-hive-entry .gk-uh-badge {
  flex-shrink: 0 !important;
  font-size: 10px !important;
  font-weight: 700 !important;
  padding: 1px 6px !important;
  border-radius: 999px !important;
  background: color-mix(in srgb, var(--gk-role-primary, #6366f1) 14%, transparent) !important;
  color: var(--gk-role-primary, #6366f1) !important;
  border: 1px solid color-mix(in srgb, var(--gk-role-primary, #6366f1) 26%, transparent) !important;
}

/* === 5. 对话区底部角色极光 + 角落透明角色立绘纹章水印 === */
#\${AURORA_HOST_ID} {
  position: absolute;
  inset: auto 0 0 0;
  height: 34%;
  z-index: 0;
  pointer-events: none;
  background:
    radial-gradient(66% 92% at 20% 100%, var(--gk-aurora-1, rgba(59,130,246,0.26)), transparent 72%),
    radial-gradient(60% 88% at 78% 100%, var(--gk-aurora-2, rgba(236,72,153,0.20)), transparent 74%),
    radial-gradient(48% 68% at 50% 98%, var(--gk-aurora-3, rgba(34,211,238,0.14)), transparent 70%);
  transition: background 0.9s ease, opacity 0.45s ease;
  opacity: calc(var(--gk-ambient-alpha, 0.85) * 0.96);
}
html[data-gk-focus="1"] #\${AURORA_HOST_ID},
html[data-gk-wallpaper="on"] #\${AURORA_HOST_ID},
html[data-gk-intensity="minimal"] #\${AURORA_HOST_ID} {
  opacity: 0 !important;
}
html[data-gk-theme] :is([data-testid="conversation-view"], .agy-home):not([data-has-browser-hole="true"]) > [data-gk-fg="static"] {
  position: relative;
  z-index: 1;
}
html[data-gk-theme] :is([data-testid="conversation-view"], .agy-home):not([data-has-browser-hole="true"]) > [data-gk-fg="rel"] {
  z-index: 1;
}

#\${WATERMARK_ID} {
  position: absolute;
  right: 18px;
  bottom: 112px;
  width: 240px;
  height: 240px;
  z-index: 0;
  pointer-events: none;
  user-select: none;
  display: flex;
  align-items: center;
  justify-content: center;
  opacity: var(--gk-watermark-opacity, 0.14);
  transition: opacity 0.4s ease, transform 0.5s var(--gk-ease-out);
}
html[data-gk-theme][data-gk-intensity="optical-neko"] #\${WATERMARK_ID} {
  opacity: calc(var(--gk-watermark-opacity, 0.12) * 0.86);
  width: 176px;
  height: 176px;
  right: 22px;
  bottom: 118px;
}
html[data-gk-theme][data-gk-intensity="optical-neko"] #\${WATERMARK_ID} .gk-wm-crest {
  display: none !important;
}
html[data-gk-theme][data-gk-intensity="optical-neko"] #\${WATERMARK_ID} img.gk-wm-sprite {
  width: 146px;
  height: 146px;
  mask-image: linear-gradient(180deg, #000 70%, transparent 100%);
  -webkit-mask-image: linear-gradient(180deg, #000 70%, transparent 100%);
}
html[data-gk-theme][data-gk-intensity="optical-neko"] #\${WATERMARK_ID} .gk-wm-tag {
  background: transparent;
  border-color: color-mix(in srgb, var(--gk-role-primary) 22%, transparent);
  opacity: 0.72;
}
html[data-gk-focus="1"] #\${WATERMARK_ID},
html[data-gk-intensity="minimal"] #\${WATERMARK_ID} {
  display: none !important;
}
#\${WATERMARK_ID} .gk-wm-crest {
  position: absolute;
  inset: 0;
  width: 240px;
  height: 240px;
  opacity: 0.92;
  animation: gkWmSpin 44s linear infinite;
}
html[data-gk-motion="off"] #\${WATERMARK_ID} .gk-wm-crest {
  animation: none !important;
}
@keyframes gkWmSpin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}
#\${WATERMARK_ID} img.gk-wm-sprite {
  position: relative;
  width: 152px;
  height: 152px;
  object-fit: contain;
  background: transparent !important;
  filter: none;
}
#\${WATERMARK_ID} .gk-wm-tag {
  position: absolute;
  bottom: 8px;
  left: 50%;
  transform: translateX(-50%);
  padding: 2px 10px;
  border-radius: 999px;
  font-size: 9.5px !important;
  font-weight: 800;
  letter-spacing: 0.16em;
  white-space: nowrap;
  color: var(--gk-role-primary, #8b5cf6);
  background: color-mix(in srgb, var(--card) 75%, transparent);
  border: 1px solid color-mix(in srgb, var(--gk-role-primary) 35%, transparent);
}

/* === 6. 组件级二次元精修：输入栏、气泡、AI富文本、代码块、弹窗 === */
html[data-gk-theme] #antigravity\\.agentSidePanelInputBox {
  position: relative !important;
  background: transparent !important;
  border: none !important;
  box-shadow: none !important;
}
html[data-gk-theme] #antigravity\\.agentSidePanelInputBox > .surface-composer-card,
html[data-gk-theme] .surface-composer-card {
  position: relative !important;
  border-radius: var(--nux-radius-xl, 18px) !important;
  background: color-mix(in srgb, var(--gk-composer-bg) 94%, var(--gk-role-primary) 6%) !important;
  background-image: var(--gk-surface-sheen) !important;
  border: 1.5px solid color-mix(in srgb, var(--gk-role-primary) 34%, var(--glass-border)) !important;
  box-shadow: 0 14px 36px -12px var(--gk-role-glow), var(--gk-composer-shadow) !important;
  transition: border-color 0.24s ease, box-shadow 0.26s var(--gk-ease-spring), transform 0.22s var(--gk-ease-spring) !important;
}
html[data-gk-theme] .surface-composer-card::before {
  content: "";
  position: absolute;
  left: 14px;
  right: 14px;
  top: 0;
  height: 2.5px;
  border-radius: 999px;
  pointer-events: none;
  z-index: 2;
  background: var(--gk-role-gradient, linear-gradient(90deg, #3b82f6, #a855f7, #ec4899));
  opacity: 0.88;
  transition: opacity 0.25s ease, filter 0.25s ease;
}
html[data-gk-theme]:not([data-gk-intensity="minimal"]) .surface-composer-card::after {
  content: "✦";
  position: absolute;
  top: 7px;
  right: 12px;
  font-size: 11px;
  line-height: 1;
  color: var(--gk-role-primary);
  opacity: 0.72;
  pointer-events: none;
  filter: drop-shadow(0 0 6px var(--gk-role-glow));
}
html[data-gk-theme] #antigravity\\.agentSidePanelInputBox:focus-within > .surface-composer-card,
html[data-gk-theme] .surface-composer-card:focus-within {
  border-color: color-mix(in srgb, var(--gk-role-primary) 64%, var(--glass-border)) !important;
  box-shadow: 0 0 0 2.5px color-mix(in srgb, var(--gk-role-primary) 20%, transparent), var(--gk-composer-shadow) !important;
}
html[data-gk-theme]:not([data-gk-model-style="native"]) [data-testid="model-selector-trigger"],
html[data-gk-theme] [data-testid="permissions-selector-trigger"] {
  border-radius: 999px !important;
  background: color-mix(in srgb, var(--gk-role-primary) 11%, var(--secondary)) !important;
  border: 1px solid color-mix(in srgb, var(--gk-role-primary) 26%, var(--border)) !important;
}
html[data-gk-theme] [data-testid="send-button"]:not(:disabled) {
  background: var(--gk-role-gradient) !important;
  color: #fff !important;
  box-shadow: 0 4px 12px var(--gk-role-glow) !important;
}
@keyframes gkComposerBreath {
  0%, 100% {
    opacity: 0.72;
    transform: scaleX(0.96);
  }
  50% {
    opacity: 1;
    transform: scaleX(1);
  }
}
.gk-composer-glow-active > .surface-composer-card,
.gk-composer-glow-active.surface-composer-card {
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--gk-role-primary) 54%, transparent), 0 0 24px var(--gk-role-glow), var(--gk-composer-shadow) !important;
  border-color: color-mix(in srgb, var(--gk-role-primary) 68%, transparent) !important;
}
.gk-composer-glow-active > .surface-composer-card::before,
.gk-composer-glow-active.surface-composer-card::before {
  animation: gkComposerBreath 2.6s ease-in-out infinite !important;
  will-change: opacity, transform;
}

/* 用户消息气泡 */
html[data-gk-theme] .agy-user-bubble-frame {
  background: transparent !important;
  border: 0 !important;
  padding: 0 !important;
  box-shadow: none !important;
}
html[data-gk-theme] :is([data-testid="user-message-bubble"], .agy-user-bubble) {
  position: relative !important;
  border-radius: var(--nux-radius-lg, 15px) !important;
  padding: 11px 16px !important;
  background-color: color-mix(in srgb, var(--gk-bubble-bg, var(--card)) 88%, var(--gk-role-primary) 12%) !important;
  background-image: linear-gradient(125deg, color-mix(in srgb, var(--gk-role-primary) 14%, transparent), color-mix(in srgb, var(--gk-role-accent2) 9%, transparent) 60%, transparent), var(--gk-surface-sheen) !important;
  border: 1px solid color-mix(in srgb, var(--gk-role-primary, var(--primary)) 40%, var(--card-border)) !important;
  box-shadow: inset 3px 0 0 var(--gk-role-primary), inset 0 1px 0 var(--gk-specular), 0 10px 24px -12px var(--gk-role-glow) !important;
  transition: transform 0.22s var(--gk-ease-spring), box-shadow 0.24s ease, border-color 0.22s ease !important;
}
html[data-gk-theme] :is([data-testid="user-message-bubble"], .agy-user-bubble)::after {
  content: "✦✧";
  position: absolute;
  top: 5px;
  right: 9px;
  font-size: 9.5px;
  line-height: 1;
  color: var(--gk-role-primary, var(--primary));
  opacity: 0.72;
  pointer-events: none;
  filter: drop-shadow(0 0 5px var(--gk-role-glow));
}

/* AI 回答区域内引用块、表格、行内代码与思考折叠 */
html[data-gk-theme] :is([data-testid="planner-response-text"], [data-testid="agent-response"]) blockquote {
  border-left: 3px solid var(--gk-role-primary) !important;
  background: color-mix(in srgb, var(--gk-role-primary) 8%, var(--card)) !important;
  border-radius: 0 10px 10px 0 !important;
  padding: 8px 12px !important;
}
html[data-gk-theme] :is([data-testid="planner-response-text"], [data-testid="agent-response"]) :not(pre) > code {
  background: color-mix(in srgb, var(--gk-role-primary) 12%, var(--secondary)) !important;
  border: 1px solid color-mix(in srgb, var(--gk-role-primary) 24%, transparent) !important;
  border-radius: 6px !important;
  padding: 1px 5px !important;
}
html[data-gk-theme] :is([data-testid="planner-response-text"], [data-testid="agent-response"]) table {
  border-radius: 10px !important;
  overflow: hidden !important;
  border: 1px solid color-mix(in srgb, var(--gk-role-primary) 24%, var(--border)) !important;
}
html[data-gk-theme] :is([data-testid="planner-response-text"], [data-testid="agent-response"]) th {
  background: color-mix(in srgb, var(--gk-role-primary) 14%, var(--secondary)) !important;
}
html[data-gk-theme] :is([data-testid="worked-for-collapsible"], [data-testid="tool-group-collapsible"]),
html[data-gk-theme]:not([data-gk-model-style="native"]) [data-testid="thinking-collapsible-trigger"] {
  border-radius: var(--gk-r-sm, 7px) !important;
  padding: 3px 10px !important;
  background: color-mix(in srgb, var(--card) 72%, var(--gk-role-primary) 8%) !important;
  border: 1px solid color-mix(in srgb, var(--gk-role-primary) 20%, transparent) !important;
  color: var(--foreground) !important;
  transition: background-color 0.14s ease, border-color 0.16s ease, transform 0.14s var(--gk-ease-spring) !important;
}
html[data-gk-theme] :is([data-testid="worked-for-collapsible"], [data-testid="tool-group-collapsible"]):hover,
html[data-gk-theme]:not([data-gk-model-style="native"]) [data-testid="thinking-collapsible-trigger"]:hover {
  background: color-mix(in srgb, var(--gk-role-primary) 16%, var(--secondary)) !important;
  border-color: color-mix(in srgb, var(--gk-role-primary) 40%, var(--border)) !important;
}
html[data-gk-theme]:not([data-gk-model-style="native"]) [data-testid="thinking-collapsible-trigger"][aria-expanded="true"]::before {
  content: "✦";
  margin-right: 4px;
  font-size: 10px;
  color: var(--gk-role-primary, var(--primary));
  text-shadow: 0 0 8px var(--gk-role-glow);
}
html[data-gk-theme]:not([data-gk-model-style="native"]) [data-testid="thinking-collapsible-trigger"][aria-expanded="true"] + div {
  border-left: 2px solid var(--gk-role-primary, var(--primary)) !important;
  border-image: linear-gradient(180deg, var(--gk-role-primary, #8b5cf6), var(--gk-role-accent2, #ec4899), transparent) 1 !important;
  padding-left: 12px !important;
  margin: 4px 0 8px 8px !important;
}

/* 文件变更卡 / Artifact 卡 / 代码块 / 弹窗 / 细滚动条 */
html[data-gk-theme] :is([data-testid="changed-files-card"], [data-testid="changed-files-card"] + div > div, [data-testid="artifact-card"], [data-testid="bubble-artifact-card"], .artifact-card, [data-testid="running-items-panel"]) {
  border-radius: var(--gk-r-lg, 14px) !important;
  background-color: color-mix(in srgb, var(--card) 92%, var(--gk-role-primary) 8%) !important;
  background-image: var(--gk-surface-sheen) !important;
  border: 1px solid color-mix(in srgb, var(--gk-role-primary) 26%, var(--card-border)) !important;
  box-shadow: inset 0 1px 0 var(--gk-specular), var(--nux-chip-shadow) !important;
}
html[data-gk-theme] :is([data-testid="planner-response-text"], [data-testid="agent-response"], [data-testid="artifact-view"]) pre {
  position: relative !important;
  border-radius: var(--gk-r-md, 10px) !important;
  border: 1px solid color-mix(in srgb, var(--gk-role-primary) 24%, var(--card-border)) !important;
  background-color: var(--editor-code-block-background, var(--onyx-well)) !important;
  box-shadow: inset 0 2px 0 color-mix(in srgb, var(--gk-role-primary) 35%, transparent), inset 0 1px 0 var(--gk-specular) !important;
}
html[data-gk-theme] :is([data-testid="entity-pill"], .inline-pill, [data-testid="step-plan-chip"]) {
  border-radius: 8px !important;
  background-color: color-mix(in srgb, var(--gk-tonal-3, var(--secondary)) 88%, var(--gk-role-primary) 12%) !important;
  border: 1px solid color-mix(in srgb, var(--gk-role-primary) 26%, var(--card-border)) !important;
}
html[data-gk-theme] :is(.agy-overlay, .surface-glass, div[role="dialog"]:not(.agy-overlay), [role="menu"]) {
  background-color: var(--gk-popover-bg, var(--glass)) !important;
  backdrop-filter: blur(16px) saturate(140%) !important;
  border: 1px solid color-mix(in srgb, var(--gk-role-primary) 34%, var(--glass-border)) !important;
  box-shadow: 0 16px 40px -12px var(--gk-role-glow), var(--glass-shadow) !important;
}
html[data-gk-theme] :is([data-testid="overlay-scrollbar-thumb"], [data-testid="vertical-scrollbar-thumb"], [data-testid="horizontal-scrollbar-thumb"]) {
  background-color: var(--gk-scroll-thumb) !important;
  border-radius: 999px !important;
}
html[data-gk-theme] ::-webkit-scrollbar { width: 6px; height: 6px; }
html[data-gk-theme] ::-webkit-scrollbar-track { background: transparent; }
html[data-gk-theme] ::-webkit-scrollbar-thumb { background: var(--gk-scroll-thumb); border-radius: 999px; }
html[data-gk-theme] ::-webkit-scrollbar-thumb:hover { background: var(--gk-scroll-thumb-hover); }
html[data-gk-motion="off"] *, html[data-gk-focus="1"] * { scroll-behavior: auto !important; }
html[data-gk-smooth="1"] * { scroll-behavior: smooth; }

/* === 7. 空白首页 5 角色迎宾彩蛋舞台 === */
#\${HOME_STAGE_ID} {
  position: relative;
  width: 100%;
  max-width: min(720px, 100%);
  align-self: center;
  flex-shrink: 0;
  margin: 0 auto 14px;
  padding: 12px 16px 10px;
  border-radius: var(--nux-radius-xl, 18px);
  background: color-mix(in srgb, var(--glass, rgba(255,255,255,0.88)) 86%, var(--gk-role-primary) 14%);
  background-image: var(--gk-surface-sheen);
  border: 1.5px solid color-mix(in srgb, var(--gk-role-primary) 36%, var(--glass-border));
  box-shadow: inset 0 1px 0 var(--gk-specular), 0 14px 34px -12px var(--gk-role-glow);
  backdrop-filter: blur(12px);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 7px;
  z-index: 4;
  user-select: none;
}
#\${HOME_STAGE_ID} .gk-home-stage-head {
  position: relative;
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
}
#\${HOME_STAGE_ID} .gk-home-head-actions {
  position: absolute;
  right: 0;
  top: 50%;
  transform: translateY(-50%);
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
#\${HOME_STAGE_ID} .gk-home-theme-btn,
#\${HOME_STAGE_ID} .gk-home-store-btn {
  border: 1px solid color-mix(in srgb, var(--gk-role-primary) 28%, transparent);
  background: color-mix(in srgb, var(--gk-role-primary) 11%, var(--card));
  color: var(--gk-role-primary, #8b5cf6);
  border-radius: 999px;
  padding: 2px 9px;
  font-size: calc(10.5px * var(--gk-host-font-scale, 1)) !important;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
  transition: transform 0.16s var(--gk-ease-spring), background-color 0.16s ease, box-shadow 0.16s ease;
}
#\${HOME_STAGE_ID} .gk-home-store-btn {
  background: linear-gradient(135deg, color-mix(in srgb, var(--gk-role-primary) 20%, var(--card)), color-mix(in srgb, var(--gk-role-accent2, var(--gk-role-primary)) 16%, var(--card)));
  border-color: color-mix(in srgb, var(--gk-role-primary) 46%, transparent);
  box-shadow: 0 4px 12px -6px var(--gk-role-glow);
}
#\${HOME_STAGE_ID} .gk-home-theme-btn:hover,
#\${HOME_STAGE_ID} .gk-home-store-btn:hover {
  transform: scale(1.04);
  background: color-mix(in srgb, var(--gk-role-primary) 22%, var(--card));
}
@media (max-width: 680px) {
  #\${HOME_STAGE_ID} .gk-home-stage-head {
    flex-wrap: wrap;
    gap: 6px;
  }
  #\${HOME_STAGE_ID} .gk-home-head-actions {
    position: static;
    transform: none;
  }
}
#\${HOME_STAGE_ID}::before {
  content: "";
  position: absolute;
  left: 16px;
  right: 16px;
  top: 0;
  height: 2.5px;
  border-radius: 999px;
  background: var(--gk-role-gradient);
}
#\${HOME_STAGE_ID} .gk-home-stage-sub {
  font-size: calc(11.5px * var(--gk-host-font-scale, 1)) !important;
  font-weight: 800;
  letter-spacing: 0.04em;
  color: var(--gk-role-primary, #8b5cf6);
}
#\${HOME_STAGE_ID} .gk-home-cast {
  display: flex;
  align-items: flex-end;
  justify-content: center;
  gap: 14px;
  flex-wrap: wrap;
}
#\${HOME_STAGE_ID} .gk-home-actor {
  border: none;
  background: transparent;
  padding: 2px 6px 4px;
  border-radius: 12px;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  transition: transform 0.2s var(--gk-ease-spring), background-color 0.18s ease;
}
#\${HOME_STAGE_ID} .gk-home-actor:hover {
  transform: translateY(-4px) scale(1.06);
  background: color-mix(in srgb, var(--gk-role-primary, #8b5cf6) 14%, transparent);
}
#\${HOME_STAGE_ID} .gk-home-actor img {
  width: calc(58px * var(--gk-host-font-scale, 1));
  height: calc(58px * var(--gk-host-font-scale, 1));
  object-fit: contain;
  image-rendering: auto;
}
#\${HOME_STAGE_ID} .gk-home-actor span {
  font-size: calc(10px * var(--gk-host-font-scale, 1)) !important;
  font-weight: 700;
  color: var(--foreground);
  padding: 1px 7px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--gk-role-primary) 12%, var(--secondary));
  border: 1px solid color-mix(in srgb, var(--gk-role-primary) 26%, transparent);
}
#\${HOME_STAGE_ID} .gk-home-brand-foot {
  margin-top: 7px;
  padding-top: 5px;
  border-top: 1px dashed color-mix(in srgb, var(--gk-role-primary) 18%, transparent);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 8px;
  font-size: calc(10.5px * var(--gk-host-font-scale, 1)) !important;
  color: var(--muted-foreground);
  opacity: 0.86;
}
#\${HOME_STAGE_ID} .gk-home-brand-foot a {
  color: var(--gk-role-primary, #8b5cf6);
  font-weight: 700;
  text-decoration: none;
}
#\${HOME_STAGE_ID} .gk-home-brand-foot a:hover {
  text-decoration: underline;
}

/* === 7.5 提问模式 (ask_question) 主题舞台：上问题 / 左下抱臂仰头思考+真实编号气泡 / 右下选项+Other+提交 === */
html[data-gk-theme] [data-gk-ask-stage="1"] {
  position: relative !important;
  border-radius: var(--nux-radius-xl, 18px) !important;
  background: color-mix(in srgb, var(--glass, rgba(255,255,255,0.92)) 90%, var(--gk-role-primary) 6%) !important;
  background-image: var(--gk-surface-sheen) !important;
  backdrop-filter: blur(18px) saturate(145%) !important;
  border: 1.5px solid color-mix(in srgb, var(--gk-role-primary) 38%, var(--glass-border)) !important;
  box-shadow: 0 18px 46px -14px var(--gk-role-glow), inset 0 1px 0 var(--gk-specular) !important;
  padding-top: 6px !important;
}
html[data-gk-theme] [data-gk-ask-stage="1"]::before {
  content: "";
  position: absolute;
  left: 16px;
  right: 16px;
  top: 0;
  height: 2.5px;
  border-radius: 999px;
  background: var(--gk-role-gradient);
  pointer-events: none;
}
.gk-ask-split-row {
  display: grid !important;
  grid-template-columns: 108px minmax(0, 1fr) !important;
  grid-auto-rows: min-content !important;
  column-gap: 12px !important;
  row-gap: 6px !important;
  align-items: end !important;
  width: 100% !important;
  margin-top: 6px !important;
}
.gk-ask-split-row > style {
  display: none !important;
}
.gk-ask-split-row > .gk-ask-header-span {
  grid-column: 1 / -1 !important;
  grid-row: 1 !important;
}
.gk-ask-split-row > .gk-ask-mascot-col {
  grid-column: 1 !important;
  grid-row: var(--gk-ask-row-start, 1) / span var(--gk-ask-rows, 2) !important;
  align-self: end !important;
  justify-self: center !important;
}
.gk-ask-split-row > :not(.gk-ask-mascot-col):not(.gk-ask-header-span):not(style) {
  grid-column: 2 !important;
  min-width: 0 !important;
  width: auto !important;
}
.gk-ask-mascot-col {
  width: 108px !important;
  flex-shrink: 0;
  display: flex !important;
  flex-direction: column !important;
  align-items: center !important;
  justify-content: flex-end !important;
  gap: 4px;
  padding: 2px 0;
  user-select: none;
}
.gk-ask-thought-bubble {
  position: relative;
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  max-width: 106px;
  gap: 4px;
  row-gap: 2px;
  padding: 4px 8px;
  border-radius: 14px;
  background: color-mix(in srgb, var(--gk-popover-bg, var(--card)) 94%, var(--gk-role-primary) 6%);
  border: 1.5px solid color-mix(in srgb, var(--gk-role-primary) 42%, transparent);
  box-shadow: 0 8px 20px -8px var(--gk-role-glow), inset 0 1px 0 rgba(255,255,255,0.85);
}
.gk-ask-thought-bubble::after {
  content: "";
  position: absolute;
  bottom: -6px;
  left: 50%;
  transform: translateX(-50%) rotate(45deg);
  width: 8px;
  height: 8px;
  background: inherit;
  border-right: 1.5px solid color-mix(in srgb, var(--gk-role-primary) 42%, transparent);
  border-bottom: 1.5px solid color-mix(in srgb, var(--gk-role-primary) 42%, transparent);
}
.gk-ask-opt-letter {
  display: inline-flex;
  align-items: baseline;
  font-size: calc(13px * var(--gk-host-font-scale, 1)) !important;
  font-weight: 800;
  color: var(--muted-foreground, #64748b);
  opacity: 0.26;
  transform: scale(0.92);
  transition: opacity 0.22s ease, transform 0.22s var(--gk-ease-spring), color 0.22s ease, text-shadow 0.22s ease;
}
.gk-ask-opt-letter .gk-ask-q {
  font-style: normal;
  font-size: calc(12px * var(--gk-host-font-scale, 1)) !important;
  margin-left: 0.5px;
  display: none;
}
.gk-ask-opt-letter.is-lit {
  opacity: 1 !important;
  transform: scale(1.22);
  color: var(--gk-role-primary, #8b5cf6) !important;
  text-shadow: 0 0 10px var(--gk-role-glow);
}
.gk-ask-opt-letter.is-lit .gk-ask-q {
  display: inline;
  color: var(--gk-role-accent2, var(--gk-role-primary));
}
img.gk-ask-ponder-img {
  width: 88px !important;
  height: 88px !important;
  object-fit: contain !important;
  background: transparent !important;
  display: block;
}
.gk-ask-options-col {
  min-width: 0 !important;
  width: auto !important;
}

/* === 8. 壁纸 / 极光 / 发光彩色 SVG 爪印星尘雨 / 气泡 / 大纲 / 右键菜单 === */
#\${WP_LAYER_ID} { position: fixed; inset: 0; z-index: 0; pointer-events: none; overflow: hidden; display: none; }
#\${WP_LAYER_ID}.is-visible { display: block; }
#\${WP_LAYER_ID} img, #\${WP_LAYER_ID} video { width: 100%; height: 100%; object-fit: cover; display: block; }
#\${WP_LAYER_ID} .gk-wp-scrim { position: absolute; inset: 0; pointer-events: none; }
#\${WP_LAYER_ID} .gk-wp-builtin-aurora {
  position: absolute; inset: -15%;
  background: radial-gradient(circle at 18% 22%, color-mix(in srgb, var(--gk-role-primary, #8b5cf6) 28%, transparent), transparent 52%),
              radial-gradient(circle at 82% 76%, color-mix(in srgb, var(--gk-role-accent2, #ec4899) 24%, transparent), transparent 52%);
}
#\${WP_LAYER_ID} .gk-wp-builtin-starry {
  position: absolute; inset: 0; opacity: 0.9;
  background-image:
    radial-gradient(circle at 22% 28%, color-mix(in srgb, var(--gk-role-primary, #8b5cf6) 24%, transparent), transparent 44%),
    radial-gradient(circle at 78% 68%, color-mix(in srgb, var(--gk-role-accent3, #22d3ee) 20%, transparent), transparent 46%),
    radial-gradient(1.5px 1.5px at 14% 22%, rgba(167,139,250,0.48) 50%, transparent 100%),
    radial-gradient(1.5px 1.5px at 66% 18%, rgba(236,72,153,0.44) 50%, transparent 100%);
}
#\${NIGHT_LAYER_ID} {
  position: fixed; inset: 0; z-index: 2147483000; pointer-events: none;
  background: radial-gradient(circle at 50% 35%, rgba(255, 214, 150, 0.04) 25%, rgba(251, 146, 60, 0.11) 100%);
  mix-blend-mode: multiply; display: none;
}
html[data-gk-scheme="dark"] #\${NIGHT_LAYER_ID} {
  background: radial-gradient(circle at 50% 35%, rgba(251, 191, 36, 0.03) 20%, rgba(15, 10, 5, 0.24) 100%);
  mix-blend-mode: normal;
}
#\${NIGHT_LAYER_ID}.is-visible { display: block; }
#\${AURORA_SWEEP_ID} {
  position: fixed; top: 0; left: 0; width: 100%; height: 3.5px; z-index: 2147483640; pointer-events: none;
  opacity: 0; transform: translateX(-100%);
  background: var(--gk-role-gradient, linear-gradient(90deg, #3b82f6, #a855f7, #ec4899));
  box-shadow: 0 2px 16px var(--gk-role-glow, rgba(139,92,246,0.55));
}
#\${AURORA_SWEEP_ID}.is-sweeping { animation: gkAuroraSweep 0.85s cubic-bezier(0.22, 1, 0.36, 1) forwards; }
@keyframes gkAuroraSweep {
  0% { opacity: 0.95; transform: translateX(-100%); }
  60% { opacity: 1; transform: translateX(0%); }
  100% { opacity: 0; transform: translateX(100%); }
}
@keyframes gkHissShake {
  0%, 100% { transform: translateX(0); }
  20% { transform: translateX(-4px) rotate(-2deg); }
  45% { transform: translateX(4px) rotate(2deg); }
  70% { transform: translateX(-3px) rotate(-1deg); }
}
.gk-hiss-shake { animation: gkHissShake 0.45s ease-in-out; }
.gk-speech-bubble {
  position: fixed; z-index: 2147483642; box-sizing: border-box; width: max-content; max-width: min(calc(300px * max(var(--gk-host-font-scale, 1), var(--gk-dock-badge-scale, 1.15))), calc(100vw - 24px)); padding: calc(8px * var(--gk-dock-badge-scale, 1.15)) calc(12px * var(--gk-dock-badge-scale, 1.15)); border-radius: 14px;
  font-size: calc(12px * max(var(--gk-host-font-scale, 1), var(--gk-dock-badge-scale, 1.15))) !important; line-height: 1.45; color: var(--foreground, #1e1b4b); font-weight: 500;
  word-break: break-word; overflow-wrap: anywhere;
  background: var(--gk-popover-bg, var(--glass)); border: 1.5px solid var(--gk-bubble-accent, var(--gk-role-primary, #8b5cf6));
  box-shadow: 0 12px 28px -8px var(--gk-role-glow), var(--glass-shadow); pointer-events: auto;
  text-rendering: geometricPrecision;
  animation: gkBubblePop 0.22s var(--gk-ease-spring);
}
.gk-speech-bubble::after {
  content: ""; position: absolute; left: var(--gk-tail-x, 28px); bottom: -6px; width: 9px; height: 9px;
  transform: translateX(-50%) rotate(45deg); background: var(--gk-popover-bg, var(--glass));
  border-right: 1.5px solid var(--gk-bubble-accent, var(--gk-role-primary, #8b5cf6));
  border-bottom: 1.5px solid var(--gk-bubble-accent, var(--gk-role-primary, #8b5cf6));
}
.gk-speech-bubble.is-below::after {
  bottom: auto; top: -6px; border-right: none; border-bottom: none;
  border-left: 1.5px solid var(--gk-bubble-accent, var(--gk-role-primary, #8b5cf6));
  border-top: 1.5px solid var(--gk-bubble-accent, var(--gk-role-primary, #8b5cf6));
}
@keyframes gkBubblePop { from { opacity: 0; transform: translateY(6px) scale(0.95); } to { opacity: 1; transform: translateY(0) scale(1); } }
.gk-stardust-particle {
  position: fixed;
  z-index: 2147483635;
  pointer-events: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  animation: gkStardustFall var(--dur, 3.2s) cubic-bezier(0.22, 0.72, 0.36, 1) forwards;
}
@keyframes gkStardustFall {
  0% { opacity: 0; transform: translate(0, 0) scale(0.55) rotate(0deg); }
  14% { opacity: 0.98; }
  80% { opacity: 0.90; }
  100% { opacity: 0; transform: translate(var(--dx, 0px), var(--dy, 420px)) scale(1.18) rotate(var(--rot, 160deg)); }
}
.gk-send-spark {
  position: fixed;
  z-index: 2147483639;
  pointer-events: none;
  display: inline-flex;
  filter: drop-shadow(0 0 8px var(--gk-role-glow));
  animation: gkSendSparkRise 0.95s var(--gk-ease-out) forwards;
}
@keyframes gkSendSparkRise {
  0% { opacity: 1; transform: translate(0, 0) scale(0.75); }
  100% { opacity: 0; transform: translate(var(--sx, 14px), -44px) scale(1.22) rotate(28deg); }
}
.gk-parade-overlay { position: fixed; left: 0; right: 0; bottom: 84px; height: 76px; z-index: 2147483638; pointer-events: none; overflow: hidden; }
.gk-parade-track { display: inline-flex; align-items: flex-end; gap: 18px; position: absolute; left: -380px; animation: gkParadeMarch 3.5s linear forwards; }
.gk-parade-track img { width: 58px; height: 58px; object-fit: contain; }
@keyframes gkParadeMarch { 0% { transform: translateX(0); opacity: 0.95; } 90% { opacity: 1; } 100% { transform: translateX(calc(100vw + 420px)); opacity: 0.2; } }
.gk-parade-banner {
  position: fixed; left: 50%; top: 64px; transform: translateX(-50%); z-index: 2147483645;
  padding: 8px 18px; border-radius: 999px; font-size: calc(12.5px * var(--gk-host-font-scale, 1)) !important; font-weight: 700; color: #fff;
  background: linear-gradient(135deg, #3b82f6, #a855f7, #ec4899);
  box-shadow: 0 10px 30px rgba(139, 92, 246, 0.42); pointer-events: none; animation: gkBubblePop 0.25s ease-out;
}
.gk-dock-theme-btn {
  border: none; background: rgba(139, 92, 246, 0.16); color: inherit; width: calc(21px * var(--gk-dock-badge-scale, 1.15)); height: calc(21px * var(--gk-dock-badge-scale, 1.15));
  border-radius: 999px; cursor: pointer; font-size: calc(12px * var(--gk-dock-badge-scale, 1.15)) !important; line-height: 1; padding: 0;
  display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0;
}
.gk-dock-theme-btn:hover { background: rgba(139, 92, 246, 0.30); }
#\${MINI_BAR_ID} {
  position: fixed; z-index: 2147483644; display: none; flex-direction: column; gap: 7px; width: min(calc(308px * var(--gk-host-font-scale, 1)), calc(100vw - 24px)); padding: 11px 12px;
  border-radius: 15px; background: var(--gk-popover-bg, var(--glass)); color: var(--foreground);
  border: 1.5px solid color-mix(in srgb, var(--gk-role-primary) 34%, var(--glass-border));
  box-shadow: 0 16px 40px -12px var(--gk-role-glow), var(--glass-shadow); backdrop-filter: blur(16px); font-size: calc(11.5px * var(--gk-host-font-scale, 1)) !important;
  max-height: calc(100vh - 36px); overflow-y: auto;
}
#\${MINI_BAR_ID}.is-open { display: flex; }
#\${MINI_BAR_ID} .gk-mini-label { font-size: calc(10.5px * var(--gk-host-font-scale, 1)) !important; opacity: 0.72; font-weight: 700; }
#\${MINI_BAR_ID} .gk-mini-row { display: flex; gap: 4px; flex-wrap: wrap; align-items: center; }
#\${MINI_BAR_ID} .gk-mini-range-row { display: flex; align-items: center; gap: 8px; font-size: calc(10.5px * var(--gk-host-font-scale, 1)) !important; }
#\${MINI_BAR_ID} .gk-mini-range-row span { flex: 0 0 auto; min-width: 96px; opacity: 0.88; }
#\${MINI_BAR_ID} .gk-mini-range-row input[type="range"] { flex: 1 1 auto; accent-color: var(--gk-role-primary, #8b5cf6); cursor: pointer; min-width: 80px; }
#\${MINI_BAR_ID} button.gk-mini-chip {
  padding: 3.5px 8px; border-radius: 999px; border: 1px solid var(--border);
  background: var(--secondary); color: var(--foreground); font-size: calc(10.5px * var(--gk-host-font-scale, 1)) !important; cursor: pointer;
}
#\${MINI_BAR_ID} button.gk-mini-chip.is-active { background: var(--gk-role-primary, #8b5cf6); color: #fff; border-color: transparent; }
.gk-code-sticky-bar {
  position: sticky; top: 0; z-index: 6; display: flex; align-items: center; justify-content: space-between;
  padding: 5px 10px; margin-bottom: 4px; border-radius: 8px 8px 0 0;
  background: color-mix(in srgb, var(--onyx-raised, #1e2238) 92%, transparent);
  color: var(--muted-foreground); font-size: calc(11px * var(--gk-host-font-scale, 1)) !important; border-bottom: 1px solid var(--border);
}
.gk-code-fold-btn {
  border: 1px solid var(--card-border); background: var(--secondary); color: var(--foreground);
  border-radius: 6px; padding: 1px 7px; font-size: calc(10.5px * var(--gk-host-font-scale, 1)) !important; cursor: pointer;
}
pre.gk-code-collapsed {
  max-height: 240px !important; overflow: hidden !important;
  mask-image: linear-gradient(180deg, #000 74%, transparent 100%);
  -webkit-mask-image: linear-gradient(180deg, #000 74%, transparent 100%);
}
#\${CTX_MENU_ID} {
  position: fixed; z-index: 2147483646; min-width: 214px; padding: 6px; border-radius: 13px;
  background: var(--gk-popover-bg, var(--glass)); background-image: var(--gk-surface-sheen);
  color: var(--foreground); border: 1.5px solid color-mix(in srgb, var(--gk-role-primary) 32%, var(--glass-border));
  box-shadow: var(--glass-shadow); backdrop-filter: blur(14px); display: none; flex-direction: column; gap: 2px;
}
#\${CTX_MENU_ID}.is-open { display: flex; }
#\${CTX_MENU_ID} button {
  text-align: left; padding: 6px 10px; border: none; border-radius: 8px; background: transparent;
  color: inherit; font-size: calc(12px * var(--gk-host-font-scale, 1)) !important; cursor: pointer; display: flex; align-items: center; gap: 7px;
}
#\${CTX_MENU_ID} button:hover { background: var(--onyx-selected); }
@keyframes gkSidecarFocusPulse {
  0% { box-shadow: 0 0 0 0 color-mix(in srgb, var(--gk-role-primary) 55%, transparent); }
  50% { box-shadow: 0 0 0 3px color-mix(in srgb, var(--gk-role-primary) 72%, transparent), 0 0 26px var(--gk-role-glow); }
  100% { box-shadow: 0 0 0 0 transparent; }
}
.gk-sidecar-focus-flash {
  animation: gkSidecarFocusPulse 0.75s ease-out !important;
  border-radius: 12px !important;
}
#\${SIDECAR_GUIDE_ID} {
  position: fixed;
  top: 48px;
  right: 16px;
  z-index: 2147483644;
  max-width: min(320px, calc(100vw - 24px));
  padding: 10px 12px;
  border-radius: 14px;
  background: var(--gk-popover-bg, var(--glass));
  background-image: var(--gk-surface-sheen);
  color: var(--foreground);
  border: 1.5px solid color-mix(in srgb, var(--gk-role-primary) 42%, var(--glass-border));
  box-shadow: 0 16px 38px -12px var(--gk-role-glow), var(--glass-shadow);
  backdrop-filter: blur(16px);
  font-size: calc(12px * var(--gk-host-font-scale, 1)) !important;
  line-height: 1.45;
  display: flex;
  flex-direction: column;
  gap: 8px;
  animation: gkBubblePop 0.22s var(--gk-ease-spring);
}
#\${SIDECAR_GUIDE_ID}::after {
  content: "";
  position: absolute;
  top: -6px;
  right: 26px;
  width: 9px;
  height: 9px;
  transform: rotate(45deg);
  background: inherit;
  border-left: 1.5px solid color-mix(in srgb, var(--gk-role-primary) 42%, var(--glass-border));
  border-top: 1.5px solid color-mix(in srgb, var(--gk-role-primary) 42%, var(--glass-border));
}
#\${SIDECAR_GUIDE_ID} .gk-guide-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 6px;
}
#\${SIDECAR_GUIDE_ID} button.gk-guide-btn {
  padding: 3px 10px;
  border-radius: 999px;
  border: 1px solid color-mix(in srgb, var(--gk-role-primary) 34%, var(--border));
  background: var(--secondary);
  color: var(--foreground);
  font-size: calc(11px * var(--gk-host-font-scale, 1)) !important;
  font-weight: 700;
  cursor: pointer;
}
#\${HOME_WORKSHOP_ID} {
  position: fixed;
  top: 48px;
  right: 14px;
  bottom: 14px;
  width: min(460px, calc(100vw - 28px));
  z-index: 2147483644;
  display: none;
}
#\${HOME_WORKSHOP_ID}.is-open {
  display: block;
  animation: gkBubblePop 0.22s var(--gk-ease-spring);
}
#\${HOME_WORKSHOP_ID} .gk-hw-shell {
  position: relative;
  width: 100%;
  height: 100%;
  border-radius: 18px;
  overflow: hidden;
  background: var(--gk-popover-bg, var(--glass, #ffffff));
  border: 1px solid color-mix(in srgb, var(--gk-role-primary) 36%, var(--glass-border, var(--border)));
  box-shadow: -10px 0 36px -12px rgba(15, 23, 42, 0.24), 0 18px 46px -16px rgba(15, 23, 42, 0.22);
}
#\${HOME_WORKSHOP_ID} .gk-hw-shell::before {
  content: "";
  position: absolute;
  left: 20px;
  right: 20px;
  top: 0;
  height: 2px;
  z-index: 3;
  pointer-events: none;
  border-radius: 999px;
  background: var(--gk-role-gradient, linear-gradient(90deg, #38bdf8, #8b5cf6, #ec4899));
}
#\${HOME_WORKSHOP_ID} iframe.gk-hw-frame {
  width: 100%;
  height: 100%;
  border: 0;
  display: block;
  background: transparent;
}
#\${FIRST_RUN_HINT_ID} {
  position: fixed;
  z-index: 2147483643;
  max-width: min(330px, calc(100vw - 24px));
  padding: 10px 12px;
  border-radius: 15px;
  background: var(--gk-popover-bg, var(--glass));
  background-image: var(--gk-surface-sheen);
  color: var(--foreground);
  border: 1.5px solid color-mix(in srgb, var(--gk-role-primary) 42%, var(--glass-border));
  box-shadow: 0 16px 38px -12px var(--gk-role-glow), var(--glass-shadow);
  backdrop-filter: blur(16px);
  font-size: calc(12px * var(--gk-host-font-scale, 1)) !important;
  line-height: 1.45;
  display: flex;
  flex-direction: column;
  gap: 8px;
  animation: gkBubblePop 0.24s var(--gk-ease-spring);
}
#\${FIRST_RUN_HINT_ID} .gk-hint-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
#\${FIRST_RUN_HINT_ID} button.gk-hint-btn {
  padding: 4px 10px;
  border-radius: 999px;
  border: 1px solid color-mix(in srgb, var(--gk-role-primary) 30%, var(--border));
  background: var(--secondary);
  color: var(--foreground);
  font-size: calc(11px * var(--gk-host-font-scale, 1)) !important;
  font-weight: 700;
  cursor: pointer;
}
#\${FIRST_RUN_HINT_ID} button.gk-hint-btn.is-primary {
  background: var(--gk-role-gradient, var(--gk-role-primary));
  color: #fff;
  border-color: transparent;
  box-shadow: 0 4px 12px var(--gk-role-glow);
}

/* === 9. optical-neko 光学高定模式：纯白焦点对比 × 流动炫彩光效 × 横切黑带根治 × Brand Logo 主题化 === */
@keyframes gkPrismHairlineFlow {
  0%, 100% { opacity: 0.76; }
  50% { opacity: 1; }
}
@keyframes gkPrismVerticalFlow {
  0%, 100% { opacity: 0.74; }
  50% { opacity: 1; }
}
@keyframes gkHomeRingSpin {
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
}
@keyframes gkGem3DFloat {
  0%, 100% { transform: translate3d(0px, 0px, 0px); }
  50% { transform: translate3d(0px, -5px, 4px); }
}
@keyframes gkGemIridescence {
  0%, 100% {
    opacity: 0.94;
    transform: translateZ(0px) scale(1);
  }
  50% {
    opacity: 1;
    transform: translateZ(0px) scale(1.014);
  }
}
@keyframes gkGemIridescenceDark {
  0%, 100% {
    opacity: 0.92;
    transform: translateZ(0px) scale(1);
  }
  50% {
    opacity: 1;
    transform: translateZ(0px) scale(1.018);
  }
}
@keyframes gkPrismHaloOrbit {
  0% { transform: rotate(0deg) scale(0.96); }
  50% { transform: rotate(180deg) scale(1.06); }
  100% { transform: rotate(360deg) scale(0.96); }
}
@keyframes gkPrismFacetFlow {
  0%, 100% { opacity: 0.48; transform: scale(1); }
  50% { opacity: 0.84; transform: scale(1.02); }
}
@keyframes gkGemSheenSweep {
  0%, 48% { transform: translateX(-155%) rotate(24deg); opacity: 0; }
  66% { opacity: 0.92; }
  86%, 100% { transform: translateX(165%) rotate(24deg); opacity: 0; }
}
@keyframes gkStarTwinkle {
  0%, 100% { opacity: 0.45; transform: translateZ(28px) scale(0.84) rotate(0deg); }
  50% { opacity: 1; transform: translateZ(28px) scale(1.16) rotate(16deg); }
}
@keyframes gkConstellationTwinkle {
  0%, 100% { opacity: 0.44; }
  50% { opacity: 1; }
}
@keyframes gkConstellationBreath {
  0%, 70%, 100% { opacity: var(--gk-tc-base-op, 0.28); transform: translate(-50%, -50%) scale(1); }
  85% { opacity: var(--gk-tc-peak-op, 0.42); transform: translate(-50%, -50%) scale(1.018); }
}
@keyframes gkAstroOrbitCw {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}
@keyframes gkAstroOrbitCcw {
  from { transform: rotate(360deg); }
  to { transform: rotate(0deg); }
}
@keyframes gkAuroraFlowDriftA {
  0%, 100% { transform: translate3d(-4%, 2%, 0) scale(0.96, 1.0); opacity: 0.82; }
  50% { transform: translate3d(5%, -3%, 0) scale(1.06, 1.08); opacity: 1; }
}
@keyframes gkAuroraFlowDriftB {
  0%, 100% { transform: translate3d(4%, 1%, 0) scale(1.04, 0.96); opacity: 0.78; }
  50% { transform: translate3d(-5%, -2%, 0) scale(0.95, 1.08); opacity: 1; }
}

/* 全局：彻底根治深/浅色下底部极光的横向硬切边（去 48px 实色假遮罩、加滚动双向淡出与极光顶部羽化） */
html[data-gk-theme]:not([data-gk-intensity="minimal"]):not([data-gk-focus="1"]):not([data-gk-wallpaper="on"]) [data-testid="conversation-view"] div.absolute.bottom-0.z-10.pointer-events-none:empty {
  background: transparent !important;
  background-image: none !important;
}
html[data-gk-theme]:not([data-gk-intensity="minimal"]):not([data-gk-focus="1"]):not([data-gk-wallpaper="on"]) [data-testid="autoscroll-viewport"] {
  -webkit-mask-image: linear-gradient(to bottom, transparent 0px, #000 28px, #000 calc(100% - 26px), transparent 100%) !important;
  mask-image: linear-gradient(to bottom, transparent 0px, #000 28px, #000 calc(100% - 26px), transparent 100%) !important;
}
html[data-gk-theme] [id="antigravity.agentSidePanelInputBox"] {
  background: transparent !important;
  border: none !important;
  box-shadow: none !important;
}
html[data-gk-theme] #\${AURORA_HOST_ID} {
  -webkit-mask-image: linear-gradient(to bottom, transparent 0%, rgba(0, 0, 0, 0.24) 22%, #000 52%, #000 100%) !important;
  mask-image: linear-gradient(to bottom, transparent 0%, rgba(0, 0, 0, 0.24) 22%, #000 52%, #000 100%) !important;
}

/* 焦点 1：左上角 Antigravity 小 A 全量还原为《基米窝》发光炫彩猫爪星芒宝石徽章 */
html[data-gk-theme]:not([data-gk-intensity="minimal"]) [data-testid="app-icon-new-conversation-button"] {
  position: relative !important;
  width: 28px !important;
  height: 28px !important;
  min-width: 28px !important;
  min-height: 28px !important;
  padding: 0 !important;
  margin: 0 6px 0 8px !important;
  border-radius: 9px !important;
  display: inline-flex !important;
  align-items: center !important;
  justify-content: center !important;
  overflow: visible !important;
  background: transparent !important;
  transition: transform 0.22s var(--gk-ease-spring), filter 0.2s ease !important;
}
html[data-gk-theme]:not([data-gk-intensity="minimal"]) [data-testid="app-icon-new-conversation-button"] > svg {
  display: none !important;
}
html[data-gk-theme]:not([data-gk-intensity="minimal"]) [data-testid="app-icon-new-conversation-button"]::before {
  content: "";
  position: absolute;
  inset: 0;
  border-radius: 9px;
  background: linear-gradient(135deg, #0EA5E9 0%, #6366F1 32%, #A855F7 56%, #EC4899 78%, #F59E0B 100%);
  background-size: 220% 220%;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.85), 0 4px 14px -2px rgba(139, 92, 246, 0.45), 0 0 10px rgba(14, 165, 233, 0.28);
  animation: gkPrismHairlineFlow 7s linear infinite;
  pointer-events: none;
}
html[data-gk-theme]:not([data-gk-intensity="minimal"]) [data-testid="app-icon-new-conversation-button"]::after {
  content: "";
  position: relative;
  width: 19px;
  height: 19px;
  background-image: \${TOP_BRAND_PAW_URI};
  background-repeat: no-repeat;
  background-position: center;
  background-size: contain;
  filter: drop-shadow(0 1px 3px rgba(15, 23, 42, 0.32));
  pointer-events: none;
  z-index: 1;
}
html[data-gk-theme]:not([data-gk-intensity="minimal"]) [data-testid="app-icon-new-conversation-button"]:hover {
  transform: scale(1.08) rotate(-4deg) !important;
}

/* 焦点 3：空白首页主视觉高定重构（严格中轴居中 × 208×208 原生 1024px 超清钻石棱镜哈基米 × 中心透空防冲白四层流光） */
html[data-gk-theme]:not([data-gk-intensity="minimal"]) .agy-home .home-greeting-mark,
html[data-gk-theme]:not([data-gk-intensity="minimal"]) [data-testid="home-greeting"] .home-greeting-mark {
  display: none !important;
}
html[data-gk-theme]:not([data-gk-intensity="minimal"]) :is(.agy-home [data-testid="home-greeting"], [data-testid="home-greeting"], [data-gk-home-greeting-host="1"]) {
  display: flex !important;
  flex-direction: column !important;
  align-items: center !important;
  justify-content: center !important;
  text-align: center !important;
  margin-left: auto !important;
  margin-right: auto !important;
  gap: 2px !important;
}
#\${HOME_EMBLEM_ID} {
  position: relative !important;
  width: 208px !important;
  height: 208px !important;
  min-width: 208px !important;
  min-height: 208px !important;
  margin: 0 auto 10px !important;
  display: flex !important;
  align-items: center !important;
  justify-content: center !important;
  cursor: pointer !important;
  user-select: none !important;
  overflow: visible !important;
  flex-shrink: 0 !important;
  perspective: 820px !important;
  perspective-origin: 50% 50% !important;
}
/* 首页极简光学美学：全主题自适应 · 浅薄羽化双层光晕 × 横向棱镜光束 × 疏朗微星 */
#\${HOME_EMBLEM_ID} .gk-he-constellation {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 510px;
  height: 510px;
  pointer-events: none;
  z-index: 0;
  user-select: none;
  transform: translate(-50%, -50%) scale(1);
  /* 浅色模式默认：清透水彩棱镜彩晕（normal 高明度高彩度叠加，零暗灰发脏） */
  mix-blend-mode: normal;
  --gk-tc-base-op: 0.40;
  --gk-tc-peak-op: 0.52;
  --gk-tc-line-1: color-mix(in srgb, var(--gk-role-primary, #38BDF8) 70%, #38BDF8);
  --gk-tc-line-2: color-mix(in srgb, var(--gk-role-accent2, #A855F7) 70%, #C084FC);
  --gk-tc-line-3: color-mix(in srgb, var(--gk-role-accent3, #F472B6) 70%, #F472B6);
  --gk-tc-beam-core-l: color-mix(in srgb, var(--gk-role-primary, #38BDF8) 60%, #7DD3FC);
  --gk-tc-beam-core-r: color-mix(in srgb, var(--gk-role-accent3, #F472B6) 60%, #F9A8D4);
  --gk-tc-star-1: color-mix(in srgb, var(--gk-role-primary, #38BDF8) 75%, #38BDF8);
  --gk-tc-star-2: color-mix(in srgb, var(--gk-role-accent2, #A855F7) 75%, #A855F7);
  --gk-tc-star-3: color-mix(in srgb, var(--gk-role-accent3, #F472B6) 75%, #F472B6);
  filter: saturate(1.55) brightness(1.06);
  opacity: var(--gk-tc-base-op);
  animation: gkConstellationBreath 12s ease-in-out infinite;
  transition: opacity 0.65s ease, filter 0.65s ease, transform 0.72s cubic-bezier(0.22, 1, 0.36, 1);
}
html[data-gk-scheme="dark"] #\${HOME_EMBLEM_ID} .gk-he-constellation {
  /* 深色模式：深空星核广角镜头自然折射光晕（screen 叠加，自动融合主题色） */
  mix-blend-mode: screen;
  --gk-tc-base-op: 0.74;
  --gk-tc-peak-op: 0.88;
  --gk-tc-line-1: color-mix(in srgb, var(--gk-role-primary, #38BDF8) 58%, #38BDF8);
  --gk-tc-line-2: color-mix(in srgb, var(--gk-role-accent2, #8B5CF6) 58%, #8B5CF6);
  --gk-tc-line-3: color-mix(in srgb, var(--gk-role-accent3, #F43F8E) 58%, #F43F8E);
  --gk-tc-beam-core-l: #E0F2FE;
  --gk-tc-beam-core-r: #FCE7F3;
  --gk-tc-star-1: #E0F2FE;
  --gk-tc-star-2: #C4B5FD;
  --gk-tc-star-3: #F9A8D4;
  filter: none;
}
#\${HOME_EMBLEM_ID} .gk-he-constellation.is-handoff {
  opacity: 0.94 !important;
  transform: translate(-50%, -50%) scale(1.06);
  filter: saturate(1.18);
}
html[data-gk-scheme="dark"] #\${HOME_EMBLEM_ID} .gk-he-constellation.is-handoff {
  opacity: 0.98 !important;
  filter: brightness(1.18) drop-shadow(0 0 22px rgba(56, 189, 248, 0.42)) drop-shadow(0 0 18px rgba(244, 114, 182, 0.36));
}
#\${HOME_EMBLEM_ID} .gk-he-constellation.gk-halo-ripple-pulse {
  animation: gkHaloRipplePulse 0.84s cubic-bezier(0.14, 0.84, 0.24, 1) !important;
}
@keyframes gkHaloRipplePulse {
  0% { transform: translate(-50%, -50%) scale(1); opacity: var(--gk-tc-base-op); }
  14% { transform: translate(-50%, -50%) scale(0.92); opacity: calc(var(--gk-tc-base-op) * 0.9); }
  42% { transform: translate(-50%, -50%) scale(1.09); opacity: min(1, calc(var(--gk-tc-peak-op) + 0.16)); }
  72% { transform: translate(-50%, -50%) scale(0.985); opacity: calc(var(--gk-tc-base-op) + 0.05); }
  100% { transform: translate(-50%, -50%) scale(1); opacity: var(--gk-tc-base-op); }
}
#\${HOME_EMBLEM_ID} .gk-he-constellation .gk-tc-svg {
  width: 100%;
  height: 100%;
  display: block;
  overflow: visible;
}
#\${HOME_EMBLEM_ID} .gk-he-constellation .gk-ac-outer {
  transform-origin: 500px 500px;
  animation: gkAstroOrbitCw 46s linear infinite;
}
#\${HOME_EMBLEM_ID} .gk-he-constellation .gk-ac-mid {
  transform-origin: 500px 500px;
  animation: gkAstroOrbitCcw 34s linear infinite;
}
#\${HOME_EMBLEM_ID} .gk-he-constellation .gk-tc-star {
  animation: gkConstellationTwinkle var(--gk-tc-dur, 6.0s) ease-in-out var(--gk-tc-delay, 0s) infinite;
}
#\${HOME_EMBLEM_ID} .gk-he-constellation .gk-tc-flare {
  animation: gkConstellationTwinkle var(--gk-tc-dur, 5.4s) ease-in-out var(--gk-tc-delay, 0s) infinite;
}
/* 首页深色模式：极简疏朗景深微星场（中央有星钻作绝对焦点，背景保持克制疏朗） */
html[data-gk-theme][data-gk-scheme="dark"]:not([data-gk-intensity="minimal"]):not([data-gk-focus="1"]):not([data-gk-wallpaper="on"]) .agy-home:not([data-has-browser-hole="true"])::before {
  content: "";
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 0;
  opacity: 0.72;
  background-image:
    radial-gradient(2.2px 2.2px at 14% 18%, rgba(234, 242, 255, 0.75), transparent 65%),
    radial-gradient(3.2px 3.2px at 74% 14%, rgba(224, 242, 254, 0.85), transparent 62%),
    radial-gradient(1.8px 1.8px at 88% 26%, rgba(249, 168, 212, 0.65), transparent 65%),
    radial-gradient(2.5px 2.5px at 26% 32%, rgba(165, 180, 252, 0.55), transparent 65%),
    radial-gradient(1.6px 1.6px at 62% 22%, rgba(125, 211, 252, 0.62), transparent 65%),
    radial-gradient(2.0px 2.0px at 82% 48%, rgba(196, 181, 253, 0.58), transparent 65%),
    radial-gradient(1.8px 1.8px at 18% 64%, rgba(125, 211, 252, 0.52), transparent 65%),
    radial-gradient(2.6px 2.6px at 34% 74%, rgba(244, 114, 182, 0.50), transparent 65%),
    radial-gradient(1.7px 1.7px at 68% 70%, rgba(253, 230, 138, 0.52), transparent 65%),
    radial-gradient(2.2px 2.2px at 91% 76%, rgba(224, 242, 254, 0.62), transparent 65%),
    radial-gradient(1.5px 1.5px at 44% 12%, rgba(234, 242, 255, 0.52), transparent 65%),
    radial-gradient(1.5px 1.5px at 8% 42%, rgba(244, 114, 182, 0.45), transparent 65%),
    radial-gradient(1.6px 1.6px at 94% 60%, rgba(125, 211, 252, 0.50), transparent 65%),
    radial-gradient(2.0px 2.0px at 56% 84%, rgba(196, 181, 253, 0.48), transparent 65%),
    radial-gradient(4.5px 4.5px at 22% 82%, rgba(125, 211, 252, 0.22), transparent 70%),
    radial-gradient(5.0px 5.0px at 78% 36%, rgba(244, 114, 182, 0.20), transparent 70%);
}
/* 首页浅色模式：极简疏朗水晶棱镜微尘场（与浅色奶霜/晴空底清透融合，绝不发脏） */
html[data-gk-theme][data-gk-scheme="light"]:not([data-gk-intensity="minimal"]):not([data-gk-focus="1"]):not([data-gk-wallpaper="on"]) .agy-home:not([data-has-browser-hole="true"])::before {
  content: "";
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 0;
  opacity: 0.45;
  background-image:
    radial-gradient(2.2px 2.2px at 14% 18%, color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 62%, transparent), transparent 65%),
    radial-gradient(3.0px 3.0px at 74% 14%, color-mix(in srgb, var(--gk-role-accent2, #8B5CF6) 58%, transparent), transparent 62%),
    radial-gradient(1.9px 1.9px at 88% 26%, color-mix(in srgb, var(--gk-role-accent3, #EC4899) 55%, transparent), transparent 65%),
    radial-gradient(2.4px 2.4px at 26% 32%, color-mix(in srgb, var(--gk-role-accent2, #8B5CF6) 48%, transparent), transparent 65%),
    radial-gradient(1.8px 1.8px at 62% 22%, color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 52%, transparent), transparent 65%),
    radial-gradient(2.0px 2.0px at 82% 48%, color-mix(in srgb, var(--gk-role-accent3, #EC4899) 46%, transparent), transparent 65%),
    radial-gradient(1.8px 1.8px at 18% 64%, color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 45%, transparent), transparent 65%),
    radial-gradient(2.5px 2.5px at 34% 74%, color-mix(in srgb, var(--gk-role-accent3, #EC4899) 42%, transparent), transparent 65%),
    radial-gradient(1.8px 1.8px at 68% 70%, color-mix(in srgb, var(--gk-role-accent2, #8B5CF6) 44%, transparent), transparent 65%),
    radial-gradient(2.2px 2.2px at 91% 76%, color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 50%, transparent), transparent 65%),
    radial-gradient(4.8px 4.8px at 22% 82%, color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 18%, transparent), transparent 70%),
    radial-gradient(5.2px 5.2px at 78% 36%, color-mix(in srgb, var(--gk-role-accent3, #EC4899) 16%, transparent), transparent 70%);
}
/* 对话干活页：无星钻压阵时由疏朗分层星海承托夜空质感，双翼星辰更丰富、中央文字区极淡克制，主次分明 */
@keyframes gkConvStarTwinkle {
  0%, 100% { opacity: var(--gk-conv-star-min, 0.36); }
  50% { opacity: var(--gk-conv-star-max, 0.86); }
}
@keyframes gkConvStarTwinkleLight {
  0%, 100% { opacity: 0.22; }
  50% { opacity: 0.56; }
}
html[data-gk-theme][data-gk-scheme="dark"]:not([data-gk-intensity="minimal"]):not([data-gk-focus="1"]):not([data-gk-wallpaper="on"]) [data-testid="conversation-view"]:not([data-has-browser-hole="true"])::before {
  content: "";
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 0;
  opacity: 0.82;
  background-image:
    /* 左翼星带（x: 3% ~ 25%）：明暗大小分层，承托宽屏左侧深空视野 */
    radial-gradient(2.4px 2.4px at 7% 14%, rgba(234, 242, 255, 0.84), transparent 62%),
    radial-gradient(1.5px 1.5px at 14% 9%, rgba(196, 181, 253, 0.58), transparent 65%),
    radial-gradient(2.8px 2.8px at 19% 21%, rgba(224, 242, 254, 0.86), transparent 60%),
    radial-gradient(5.6px 5.6px at 19% 21%, rgba(125, 211, 252, 0.22), transparent 72%),
    radial-gradient(1.6px 1.6px at 11% 29%, rgba(249, 168, 212, 0.62), transparent 65%),
    radial-gradient(1.3px 1.3px at 5% 37%, rgba(226, 232, 240, 0.48), transparent 65%),
    radial-gradient(2.1px 2.1px at 22% 38%, rgba(165, 180, 252, 0.64), transparent 64%),
    radial-gradient(1.5px 1.5px at 15% 47%, rgba(125, 211, 252, 0.54), transparent 65%),
    radial-gradient(2.2px 2.2px at 8% 55%, rgba(253, 230, 138, 0.56), transparent 64%),
    radial-gradient(1.4px 1.4px at 24% 58%, rgba(234, 242, 255, 0.46), transparent 65%),
    radial-gradient(2.5px 2.5px at 13% 68%, rgba(244, 114, 182, 0.64), transparent 62%),
    radial-gradient(5.2px 5.2px at 13% 68%, rgba(244, 114, 182, 0.18), transparent 72%),
    radial-gradient(1.6px 1.6px at 6% 78%, rgba(196, 181, 253, 0.54), transparent 65%),
    radial-gradient(2.0px 2.0px at 21% 81%, rgba(125, 211, 252, 0.58), transparent 64%),
    /* 右翼星带（x: 75% ~ 97%）：自然错落呼应，避免机械对称 */
    radial-gradient(1.6px 1.6px at 78% 11%, rgba(234, 242, 255, 0.62), transparent 65%),
    radial-gradient(2.9px 2.9px at 87% 16%, rgba(224, 242, 254, 0.88), transparent 60%),
    radial-gradient(5.8px 5.8px at 87% 16%, rgba(165, 180, 252, 0.24), transparent 72%),
    radial-gradient(1.5px 1.5px at 94% 24%, rgba(249, 168, 212, 0.60), transparent 65%),
    radial-gradient(2.1px 2.1px at 81% 29%, rgba(125, 211, 252, 0.68), transparent 64%),
    radial-gradient(1.4px 1.4px at 91% 36%, rgba(253, 230, 138, 0.52), transparent 65%),
    radial-gradient(2.3px 2.3px at 76% 43%, rgba(196, 181, 253, 0.60), transparent 64%),
    radial-gradient(1.6px 1.6px at 86% 49%, rgba(234, 242, 255, 0.56), transparent 65%),
    radial-gradient(1.3px 1.3px at 95% 54%, rgba(125, 211, 252, 0.50), transparent 65%),
    radial-gradient(2.6px 2.6px at 83% 62%, rgba(249, 168, 212, 0.66), transparent 62%),
    radial-gradient(5.4px 5.4px at 83% 62%, rgba(236, 72, 153, 0.18), transparent 72%),
    radial-gradient(1.5px 1.5px at 77% 72%, rgba(253, 230, 138, 0.50), transparent 65%),
    radial-gradient(2.2px 2.2px at 92% 74%, rgba(224, 242, 254, 0.68), transparent 64%),
    radial-gradient(1.6px 1.6px at 85% 84%, rgba(165, 180, 252, 0.52), transparent 65%),
    /* 中央阅读带上下极疏远景微尘（严控极细极淡，绝不干扰正文与代码阅读） */
    radial-gradient(1.4px 1.4px at 34% 7%, rgba(234, 242, 255, 0.38), transparent 65%),
    radial-gradient(1.3px 1.3px at 53% 10%, rgba(196, 181, 253, 0.34), transparent 65%),
    radial-gradient(1.5px 1.5px at 67% 8%, rgba(125, 211, 252, 0.36), transparent 65%),
    radial-gradient(1.2px 1.2px at 30% 44%, rgba(226, 232, 240, 0.24), transparent 65%),
    radial-gradient(1.2px 1.2px at 71% 52%, rgba(196, 181, 253, 0.24), transparent 65%),
    radial-gradient(1.4px 1.4px at 42% 86%, rgba(125, 211, 252, 0.32), transparent 65%),
    radial-gradient(1.3px 1.3px at 61% 89%, rgba(249, 168, 212, 0.30), transparent 65%);
}
html[data-gk-theme][data-gk-scheme="dark"]:not([data-gk-intensity="minimal"]):not([data-gk-focus="1"]):not([data-gk-wallpaper="on"]) [data-testid="conversation-view"]:not([data-has-browser-hole="true"])::after {
  content: "";
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 0;
  opacity: 0.72;
  background-image:
    radial-gradient(2.4px 2.4px at 10% 19%, rgba(255, 255, 255, 0.88), transparent 60%),
    radial-gradient(2.0px 2.0px at 25% 27%, rgba(125, 211, 252, 0.78), transparent 62%),
    radial-gradient(2.3px 2.3px at 9% 62%, rgba(196, 181, 253, 0.80), transparent 62%),
    radial-gradient(2.0px 2.0px at 18% 75%, rgba(253, 230, 138, 0.72), transparent 62%),
    radial-gradient(2.5px 2.5px at 92% 12%, rgba(255, 255, 255, 0.88), transparent 60%),
    radial-gradient(2.1px 2.1px at 79% 35%, rgba(249, 168, 212, 0.76), transparent 62%),
    radial-gradient(2.4px 2.4px at 90% 58%, rgba(125, 211, 252, 0.82), transparent 60%),
    radial-gradient(2.0px 2.0px at 78% 82%, rgba(224, 242, 254, 0.72), transparent 62%);
  animation: gkConvStarTwinkle 8.8s ease-in-out infinite;
}
html[data-gk-theme="carbon-obsidian"][data-gk-scheme="dark"]:not([data-gk-intensity="minimal"]):not([data-gk-focus="1"]):not([data-gk-wallpaper="on"]) [data-testid="conversation-view"]:not([data-has-browser-hole="true"])::before {
  opacity: 0.72;
}
html[data-gk-theme="carbon-obsidian"][data-gk-scheme="dark"]:not([data-gk-intensity="minimal"]):not([data-gk-focus="1"]):not([data-gk-wallpaper="on"]) [data-testid="conversation-view"]:not([data-has-browser-hole="true"])::after {
  --gk-conv-star-min: 0.28;
  --gk-conv-star-max: 0.68;
  opacity: 0.62;
}
/* 对话干活页浅色模式：左右双翼疏朗水晶棱镜微尘（避开纯白阅读中轴，清透不抢戏） */
html[data-gk-theme][data-gk-scheme="light"]:not([data-gk-intensity="minimal"]):not([data-gk-focus="1"]):not([data-gk-wallpaper="on"]) [data-testid="conversation-view"]:not([data-has-browser-hole="true"])::before {
  content: "";
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 0;
  opacity: 0.42;
  background-image:
    radial-gradient(2.2px 2.2px at 8% 15%, color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 60%, transparent), transparent 64%),
    radial-gradient(2.6px 2.6px at 19% 22%, color-mix(in srgb, var(--gk-role-accent2, #8B5CF6) 54%, transparent), transparent 62%),
    radial-gradient(1.8px 1.8px at 12% 33%, color-mix(in srgb, var(--gk-role-accent3, #EC4899) 50%, transparent), transparent 65%),
    radial-gradient(2.0px 2.0px at 22% 46%, color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 46%, transparent), transparent 65%),
    radial-gradient(2.2px 2.2px at 9% 61%, color-mix(in srgb, var(--gk-role-accent2, #8B5CF6) 48%, transparent), transparent 64%),
    radial-gradient(2.5px 2.5px at 16% 74%, color-mix(in srgb, var(--gk-role-accent3, #EC4899) 44%, transparent), transparent 64%),
    radial-gradient(4.8px 4.8px at 16% 74%, color-mix(in srgb, var(--gk-role-accent3, #EC4899) 14%, transparent), transparent 72%),
    radial-gradient(1.9px 1.9px at 78% 12%, color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 52%, transparent), transparent 65%),
    radial-gradient(2.8px 2.8px at 88% 18%, color-mix(in srgb, var(--gk-role-accent2, #8B5CF6) 56%, transparent), transparent 62%),
    radial-gradient(5.0px 5.0px at 88% 18%, color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 15%, transparent), transparent 72%),
    radial-gradient(1.8px 1.8px at 93% 31%, color-mix(in srgb, var(--gk-role-accent3, #EC4899) 48%, transparent), transparent 65%),
    radial-gradient(2.1px 2.1px at 81% 42%, color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 48%, transparent), transparent 64%),
    radial-gradient(2.4px 2.4px at 85% 63%, color-mix(in srgb, var(--gk-role-accent3, #EC4899) 46%, transparent), transparent 64%),
    radial-gradient(2.0px 2.0px at 92% 76%, color-mix(in srgb, var(--gk-role-accent2, #8B5CF6) 48%, transparent), transparent 64%),
    radial-gradient(1.6px 1.6px at 36% 8%, color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 34%, transparent), transparent 65%),
    radial-gradient(1.6px 1.6px at 66% 9%, color-mix(in srgb, var(--gk-role-accent2, #8B5CF6) 32%, transparent), transparent 65%);
}
html[data-gk-theme][data-gk-scheme="light"]:not([data-gk-intensity="minimal"]):not([data-gk-focus="1"]):not([data-gk-wallpaper="on"]) [data-testid="conversation-view"]:not([data-has-browser-hole="true"])::after {
  content: "";
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 0;
  opacity: 0.42;
  background-image:
    radial-gradient(2.2px 2.2px at 11% 20%, color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 62%, transparent), transparent 62%),
    radial-gradient(2.0px 2.0px at 14% 67%, color-mix(in srgb, var(--gk-role-accent2, #8B5CF6) 56%, transparent), transparent 62%),
    radial-gradient(2.3px 2.3px at 91% 14%, color-mix(in srgb, var(--gk-role-accent3, #EC4899) 56%, transparent), transparent 62%),
    radial-gradient(2.1px 2.1px at 87% 55%, color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 58%, transparent), transparent 62%);
  animation: gkConvStarTwinkleLight 9.2s ease-in-out infinite;
}
#\${HOME_EMBLEM_ID} .gk-he-halo {
  position: absolute;
  inset: 14px;
  z-index: 1;
  border-radius: 999px;
  pointer-events: none;
  filter: blur(30px);
  opacity: 0.22;
  background: conic-gradient(from 0deg, #38BDF8, #6366F1, #A855F7, #EC4899, #FBBF24, #38BDF8);
  animation: gkPrismHaloOrbit 16s linear infinite;
  transition: opacity 0.26s ease;
}
html[data-gk-scheme="dark"] #\${HOME_EMBLEM_ID} .gk-he-halo {
  opacity: 0.44;
}
#\${HOME_EMBLEM_ID}:hover .gk-he-halo {
  opacity: 0.36;
}
html[data-gk-scheme="dark"] #\${HOME_EMBLEM_ID}:hover .gk-he-halo {
  opacity: 0.58;
}
#\${HOME_EMBLEM_ID} .gk-he-stage {
  position: relative;
  z-index: 2;
  width: 100%;
  height: 100%;
  transform-style: preserve-3d;
  will-change: transform;
  animation: gkGem3DFloat 6.2s ease-in-out infinite;
  transition: transform 0.28s var(--gk-ease-spring);
}
#\${HOME_EMBLEM_ID} .gk-he-stage.is-tilting {
  animation: none !important;
  transform: rotateX(var(--gk-gem-rx, 0deg)) rotateY(var(--gk-gem-ry, 0deg)) translateZ(6px) !important;
  transition: transform 0.14s cubic-bezier(0.22, 1, 0.36, 1) !important;
}
#\${HOME_EMBLEM_ID}:hover .gk-he-stage {
  transform: rotateX(var(--gk-gem-rx, 0deg)) rotateY(var(--gk-gem-ry, 0deg)) scale(1.035) translateZ(6px) !important;
}
#\${HOME_EMBLEM_ID}.is-sparkling .gk-he-stage {
  animation: none !important;
  transform: rotateX(var(--gk-gem-rx, 0deg)) rotateY(var(--gk-gem-ry, 0deg)) scale(1.07) translateZ(10px) !important;
}
#\${HOME_EMBLEM_ID} .gk-he-caustic {
  position: absolute;
  inset: 158px 30px -8px;
  border-radius: 999px;
  pointer-events: none;
  background: radial-gradient(ellipse at 50% 50%, rgba(56, 189, 248, 0.22) 0%, rgba(168, 85, 247, 0.14) 55%, transparent 82%);
  filter: blur(14px);
  opacity: 0.54;
  transform: translate3d(var(--gk-gem-cx, 0px), var(--gk-gem-cy, 0px), -18px);
  transition: transform 0.18s ease-out, opacity 0.24s ease;
}
html[data-gk-scheme="dark"] #\${HOME_EMBLEM_ID} .gk-he-caustic {
  background: radial-gradient(ellipse at 50% 50%, rgba(0, 0, 0, 0.52) 0%, rgba(56, 189, 248, 0.32) 58%, transparent 84%);
  opacity: 0.80;
}
#\${HOME_EMBLEM_ID} .gk-he-gem {
  position: relative;
  z-index: 1;
  width: 208px;
  height: 208px;
  border-radius: 0;
  display: block;
  pointer-events: none;
  transform: translateZ(0px);
  background-image: \${HOME_GEM_LIGHT_URI};
  background-repeat: no-repeat;
  background-position: center;
  background-size: contain;
  image-rendering: -webkit-optimize-contrast;
  border: none;
  box-shadow: none;
  filter: drop-shadow(0 12px 22px rgba(56, 189, 248, 0.24)) drop-shadow(0 4px 12px rgba(139, 92, 246, 0.16)) saturate(1.04);
  animation: gkGemIridescence 7.5s ease-in-out infinite;
  transition: opacity 0.24s ease;
}
html[data-gk-scheme="dark"] #\${HOME_EMBLEM_ID} .gk-he-gem {
  background-image: \${HOME_GEM_DARK_URI};
  border: none;
  box-shadow: none;
  filter: drop-shadow(0 14px 28px rgba(56, 189, 248, 0.36)) drop-shadow(0 0 18px rgba(139, 92, 246, 0.30)) saturate(1.08);
  animation: gkGemIridescenceDark 7.5s ease-in-out infinite;
}
#\${HOME_EMBLEM_ID}.is-sparkling .gk-he-gem {
  filter: drop-shadow(0 15px 30px rgba(168, 85, 247, 0.42)) drop-shadow(0 6px 14px rgba(236, 72, 153, 0.28)) brightness(1.08) saturate(1.14) !important;
  box-shadow: none !important;
}
#\${HOME_EMBLEM_ID} .gk-he-sheen {
  position: absolute;
  inset: 0;
  z-index: 2;
  border-radius: 0;
  pointer-events: none;
  transform: translateZ(8px);
  background: radial-gradient(circle 66px at var(--gk-gem-gx, 32%) var(--gk-gem-gy, 22%), rgba(255, 255, 255, 0.22) 0%, rgba(255, 255, 255, 0.05) 48%, transparent 74%);
  -webkit-mask-image: \${HOME_GEM_MASK_URI};
  mask-image: \${HOME_GEM_MASK_URI};
  -webkit-mask-size: contain;
  mask-size: contain;
  -webkit-mask-position: center;
  mask-position: center;
  -webkit-mask-repeat: no-repeat;
  mask-repeat: no-repeat;
  mix-blend-mode: overlay;
  overflow: hidden;
}
html[data-gk-scheme="dark"] #\${HOME_EMBLEM_ID} .gk-he-sheen {
  background: radial-gradient(circle 66px at var(--gk-gem-gx, 32%) var(--gk-gem-gy, 22%), rgba(255, 255, 255, 0.32) 0%, rgba(255, 255, 255, 0.08) 48%, transparent 74%);
  mix-blend-mode: screen;
}
#\${HOME_EMBLEM_ID} .gk-he-sheen::before {
  content: "";
  position: absolute;
  inset: -42%;
  background: linear-gradient(122deg, transparent 38%, rgba(56, 189, 248, 0.24) 45%, rgba(255, 255, 255, 0.44) 50%, rgba(236, 72, 153, 0.22) 55%, transparent 62%);
  animation: gkGemSheenSweep 5.4s ease-in-out infinite;
}
html[data-gk-scheme="dark"] #\${HOME_EMBLEM_ID} .gk-he-sheen::before {
  background: linear-gradient(122deg, transparent 36%, rgba(56, 189, 248, 0.34) 44%, rgba(255, 255, 255, 0.68) 50%, rgba(236, 72, 153, 0.32) 56%, transparent 64%);
}
#\${HOME_EMBLEM_ID} .gk-he-sheen::after {
  content: "";
  position: absolute;
  inset: 0;
  background: linear-gradient(132deg, rgba(56, 189, 248, 0) 0%, rgba(56, 189, 248, 0.28) 24%, rgba(168, 85, 247, 0.32) 48%, rgba(244, 114, 182, 0.28) 68%, rgba(251, 191, 36, 0.22) 84%, rgba(56, 189, 248, 0) 100%);
  background-size: 260% 260%;
  -webkit-mask-image: radial-gradient(circle, transparent 42%, #000 78%);
  mask-image: radial-gradient(circle, transparent 42%, #000 78%);
  animation: gkPrismFacetFlow 7.2s ease-in-out infinite;
}
#\${HOME_EMBLEM_ID} .gk-he-spark {
  position: absolute;
  pointer-events: none;
  z-index: 3;
  line-height: 1;
  user-select: none;
}
#\${HOME_EMBLEM_ID} .gk-he-spark-a {
  top: 16px;
  right: 16px;
  font-size: 14px;
  color: #38BDF8;
  text-shadow: 0 0 8px rgba(56, 189, 248, 0.75), 0 0 14px rgba(168, 85, 247, 0.45);
  animation: gkStarTwinkle 3.2s ease-in-out infinite;
}
#\${HOME_EMBLEM_ID} .gk-he-spark-b {
  bottom: 22px;
  left: 16px;
  font-size: 12px;
  color: #EC4899;
  text-shadow: 0 0 8px rgba(236, 72, 153, 0.72), 0 0 14px rgba(251, 191, 36, 0.42);
  animation: gkStarTwinkle 3.8s ease-in-out 1.4s infinite;
}
/* 低视口高度（如 1080p 高缩放屏）自适应收紧首页星钻与舞台尺寸，保障输入框视觉居中 */
@media (max-height: 820px) {
  #\${HOME_EMBLEM_ID} {
    width: 148px !important;
    height: 148px !important;
    min-width: 148px !important;
    min-height: 148px !important;
    margin: 0 auto 6px !important;
  }
  #\${HOME_EMBLEM_ID} .gk-he-gem {
    width: 148px !important;
    height: 148px !important;
  }
  #\${HOME_EMBLEM_ID} .gk-he-constellation {
    width: 372px;
    height: 372px;
  }
  #\${HOME_EMBLEM_ID} .gk-he-caustic {
    inset: 112px 22px -6px;
  }
  #\${HOME_STAGE_ID} {
    margin: 0 auto 10px;
    padding: 8px 14px 7px;
    gap: 4px;
  }
  #\${HOME_STAGE_ID} .gk-home-actor img {
    width: calc(46px * var(--gk-host-font-scale, 1));
    height: calc(46px * var(--gk-host-font-scale, 1));
  }
}
@media (max-height: 700px) {
  #\${HOME_EMBLEM_ID} {
    width: 116px !important;
    height: 116px !important;
    min-width: 116px !important;
    min-height: 116px !important;
    margin: 0 auto 4px !important;
  }
  #\${HOME_EMBLEM_ID} .gk-he-gem {
    width: 116px !important;
    height: 116px !important;
  }
  #\${HOME_EMBLEM_ID} .gk-he-constellation {
    width: 300px;
    height: 300px;
  }
  #\${HOME_EMBLEM_ID} .gk-he-caustic {
    inset: 88px 16px -4px;
  }
  #\${HOME_STAGE_ID} .gk-home-actor img {
    width: calc(40px * var(--gk-host-font-scale, 1));
    height: calc(40px * var(--gk-host-font-scale, 1));
  }
  #\${HOME_STAGE_ID} .gk-home-brand-foot {
    display: none;
  }
}
html[data-gk-theme]:not([data-gk-intensity="minimal"]) .agy-home [data-testid="home-greeting"] :is(.home-greeting-title, h1, h2),
html[data-gk-theme]:not([data-gk-intensity="minimal"]) [data-gk-home-greeting-host="1"] :is(.home-greeting-title, h1, h2),
html[data-gk-theme]:not([data-gk-intensity="minimal"]) [data-gk-home-title="1"],
html[data-gk-theme]:not([data-gk-intensity="minimal"]) [data-gk-home-title="1"] span {
  background: linear-gradient(110deg, #1E1B4B 0%, #4F46E5 22%, #9333EA 46%, #DB2777 68%, #0284C7 88%, #1E1B4B 100%) !important;
  background-size: 240% 100% !important;
  -webkit-background-clip: text !important;
  background-clip: text !important;
  color: transparent !important;
  font-weight: 600 !important;
  letter-spacing: -0.024em !important;
  line-height: 1.32 !important;
  text-align: center !important;
  animation: gkPrismHairlineFlow 9s linear infinite !important;
}
html[data-gk-theme][data-gk-scheme="dark"]:not([data-gk-intensity="minimal"]) .agy-home [data-testid="home-greeting"] :is(.home-greeting-title, h1, h2),
html[data-gk-theme][data-gk-scheme="dark"]:not([data-gk-intensity="minimal"]) [data-gk-home-greeting-host="1"] :is(.home-greeting-title, h1, h2),
html[data-gk-theme][data-gk-scheme="dark"]:not([data-gk-intensity="minimal"]) [data-gk-home-title="1"],
html[data-gk-theme][data-gk-scheme="dark"]:not([data-gk-intensity="minimal"]) [data-gk-home-title="1"] span {
  background: linear-gradient(110deg, #F8FAFC 0%, #7DD3FC 22%, #C4B5FD 46%, #F9A8D4 68%, #FDE68A 88%, #F8FAFC 100%) !important;
  background-size: 240% 100% !important;
  -webkit-background-clip: text !important;
  background-clip: text !important;
  color: transparent !important;
  font-weight: 600 !important;
  letter-spacing: -0.024em !important;
  line-height: 1.32 !important;
  text-align: center !important;
  animation: gkPrismHairlineFlow 9s linear infinite !important;
}

html[data-gk-theme][data-gk-intensity="optical-neko"] {
  --gk-optical-prism-flow: linear-gradient(
    90deg,
    #38BDF8 0%,
    #6366F1 18%,
    #A855F7 36%,
    #EC4899 54%,
    #F59E0B 72%,
    #22D3EE 88%,
    #38BDF8 100%
  );
  --gk-optical-hairline: linear-gradient(
    90deg,
    transparent 0%,
    color-mix(in srgb, var(--gk-role-primary) 14%, transparent) 12%,
    color-mix(in srgb, var(--gk-role-primary) 68%, #ffffff) 34%,
    rgba(255, 255, 255, 0.96) 50%,
    color-mix(in srgb, var(--gk-role-accent2) 66%, #ffffff) 66%,
    color-mix(in srgb, var(--gk-role-accent3) 18%, transparent) 88%,
    transparent 100%
  );
  --gk-optical-rim-grad: radial-gradient(
    300px circle at var(--gk-rx, -999px) var(--gk-ry, -999px),
    color-mix(in srgb, var(--gk-optical-rim-core) calc(var(--gk-rim-alpha, 0) * 100%), transparent) 0%,
    color-mix(in srgb, var(--gk-role-primary) calc(var(--gk-rim-alpha, 0) * 92%), transparent) 16%,
    color-mix(in srgb, var(--gk-role-accent2) calc(var(--gk-rim-alpha, 0) * 78%), transparent) 38%,
    color-mix(in srgb, var(--gk-role-accent3) calc(var(--gk-rim-alpha, 0) * 48%), transparent) 62%,
    color-mix(in srgb, var(--gk-role-primary) calc(var(--gk-rim-alpha, 0) * 14%), transparent) 84%,
    transparent 100%
  );
}
html[data-gk-theme][data-gk-intensity="optical-neko"][data-gk-scheme="light"] {
  --background: #FFFFFF !important;
  --content: #FFFFFF !important;
  --body-background: #FFFFFF !important;
  --shell: #FFFFFF !important;
  --sidebar: #F4F6FA !important;
  --shell-canvas: #F4F6FA !important;
  --card: #FFFFFF !important;
  --gk-optical-canvas: #FFFFFF;
  --gk-optical-sidebar: #F4F6FA;
  --gk-optical-titlebar: #F6F8FB;
  --gk-optical-card-fill: #FFFFFF;
  --gk-optical-glass-fill: rgba(255, 255, 255, 0.92);
  --gk-optical-sheen: linear-gradient(178deg, rgba(255, 255, 255, 1) 0%, rgba(252, 253, 255, 0.88) 46%, rgba(246, 249, 255, 0.72) 100%);
  --gk-optical-border-top: rgba(255, 255, 255, 0.98);
  --gk-optical-border-base: rgba(15, 23, 42, 0.08);
  --gk-optical-shadow-card: inset 0 1px 0 #FFFFFF, 0 1px 2px rgba(15, 23, 42, 0.04), 0 10px 26px -12px rgba(15, 23, 42, 0.09);
  --gk-optical-shadow-float: inset 0 1px 0 #FFFFFF, 0 2px 6px rgba(15, 23, 42, 0.05), 0 22px 52px -18px rgba(30, 58, 138, 0.14);
  --gk-optical-rim-core: rgba(255, 255, 255, 0.98);
  --gk-optical-specular-spot: rgba(255, 255, 255, 0.72);
}
html[data-gk-theme="cream-paper"][data-gk-intensity="optical-neko"][data-gk-scheme="light"] {
  --background: #FCF8F0 !important;
  --content: #FCF8F0 !important;
  --body-background: #FCF8F0 !important;
  --shell: #FCF8F0 !important;
  --sidebar: #F4EDE1 !important;
  --shell-canvas: #F4EDE1 !important;
  --card: #FFFDF8 !important;
  --gk-optical-canvas: #FCF8F0;
  --gk-optical-sidebar: #F4EDE1;
  --gk-optical-titlebar: #F7F1E6;
  --gk-optical-card-fill: #FFFDF8;
  --gk-optical-glass-fill: rgba(255, 253, 248, 0.92);
}
html[data-gk-theme][data-gk-intensity="optical-neko"][data-gk-scheme="dark"] {
  --gk-optical-canvas: #101225;
  --gk-optical-sidebar: #0A0C1A;
  --gk-optical-titlebar: #0D0F20;
  --gk-optical-card-fill: rgba(24, 27, 48, 0.92);
  --gk-optical-glass-fill: rgba(20, 23, 42, 0.88);
  --gk-optical-sheen: linear-gradient(172deg, rgba(255, 255, 255, 0.068) 0%, rgba(168, 196, 255, 0.026) 34%, rgba(10, 12, 26, 0.24) 100%);
  --gk-optical-border-top: rgba(255, 255, 255, 0.15);
  --gk-optical-border-base: rgba(218, 228, 255, 0.09);
  --gk-optical-shadow-card: inset 0 1px 0 rgba(255, 255, 255, 0.12), 0 2px 8px rgba(0, 0, 0, 0.36), 0 18px 42px -14px rgba(0, 0, 0, 0.56);
  --gk-optical-shadow-float: inset 0 1px 0 rgba(255, 255, 255, 0.16), 0 4px 12px rgba(0, 0, 0, 0.42), 0 28px 64px -18px rgba(0, 0, 0, 0.68);
  --gk-optical-rim-core: rgba(255, 255, 255, 0.94);
  --gk-optical-specular-spot: rgba(232, 242, 255, 0.11);
}
html[data-gk-theme="carbon-obsidian"][data-gk-intensity="optical-neko"][data-gk-scheme="dark"] {
  --background: #07080B !important;
  --content: #07080B !important;
  --body-background: #07080B !important;
  --shell: #07080B !important;
  --sidebar: #040406 !important;
  --shell-canvas: #040406 !important;
  --card: #0E1016 !important;
  --gk-optical-canvas: #07080B;
  --gk-optical-sidebar: #040406;
  --gk-optical-titlebar: #060709;
  --gk-optical-card-fill: rgba(14, 16, 22, 0.96);
  --gk-optical-glass-fill: rgba(12, 14, 19, 0.92);
  --gk-optical-sheen: linear-gradient(172deg, rgba(255, 255, 255, 0.075) 0%, rgba(226, 232, 240, 0.018) 32%, rgba(4, 4, 6, 0.36) 100%);
  --gk-optical-border-top: rgba(226, 232, 240, 0.18);
  --gk-optical-border-base: rgba(203, 213, 225, 0.09);
}

/* 中性高通透表面层次（浅色回归纯白×冷银白，严格排除 Browser Hole） */
html[data-gk-theme][data-gk-intensity="optical-neko"]:not([data-gk-wallpaper="on"]) > body:not([data-has-browser-hole="true"]),
html[data-gk-theme][data-gk-intensity="optical-neko"]:not([data-gk-focus="1"]):not([data-gk-wallpaper="on"]) :is(.agy-shell, .agy-sheet, [data-testid="sidecar-iframe-slot"], iframe[data-testid="sidecar-iframe"], [data-testid="conversation-view"], .agy-home):not([data-has-browser-hole="true"]),
html[data-gk-theme][data-gk-intensity="optical-neko"][data-gk-focus="1"]:not([data-gk-wallpaper="on"]) :is(.agy-shell, .agy-sheet, [data-testid="sidecar-iframe-slot"], iframe[data-testid="sidecar-iframe"], [data-testid="conversation-view"], .agy-home):not([data-has-browser-hole="true"]) {
  background-color: var(--gk-optical-canvas) !important;
  background-image: none !important;
}
html[data-gk-theme][data-gk-intensity="optical-neko"]:not([data-gk-wallpaper="on"]) :is(.bg-sidebar, aside.bg-sidebar, div.bg-sidebar, [class*="bg-sidebar"]):not([data-has-browser-hole="true"]):not(button):not(a):not([role="button"]):not([data-testid="new-conversation-button"]):not([data-testid="automations-button"]):not([data-testid="settings-button"]):not([data-testid="project-header"]):not([data-testid="conversation-row-sidebar"]):not(.agy-sidebar-row) {
  background-color: var(--gk-optical-sidebar) !important;
}
html[data-gk-theme][data-gk-intensity="optical-neko"][data-gk-scheme="light"]:not([data-gk-wallpaper="on"]) :is(aside.bg-sidebar, div.h-full.bg-sidebar):not([data-has-browser-hole="true"]) {
  background-image: none !important;
}
html[data-gk-theme][data-gk-intensity="optical-neko"][data-gk-scheme="dark"]:not([data-gk-focus="1"]):not([data-gk-wallpaper="on"]) :is(aside.bg-sidebar, div.h-full.bg-sidebar):not([data-has-browser-hole="true"]) {
  background-image:
    linear-gradient(
      180deg,
      color-mix(in srgb, var(--gk-role-primary) 7%, transparent) 0%,
      color-mix(in srgb, var(--gk-role-primary) 3.5%, transparent) 24%,
      color-mix(in srgb, var(--gk-role-primary) 1%, transparent) 52%,
      transparent 78%
    ),
    linear-gradient(
      0deg,
      color-mix(in srgb, var(--gk-role-accent2) 6.5%, transparent) 0%,
      color-mix(in srgb, var(--gk-role-accent2) 3%, transparent) 26%,
      color-mix(in srgb, var(--gk-role-accent3) 0.8%, transparent) 56%,
      transparent 82%
    ) !important;
  background-repeat: no-repeat !important;
}
html[data-gk-theme][data-gk-intensity="optical-neko"] [data-testid="title-menu-bar"] {
  background: var(--gk-optical-titlebar) !important;
  border-bottom: 1px solid var(--gk-optical-border-base) !important;
}
html[data-gk-theme][data-gk-intensity="optical-neko"] [data-testid="pane-titlebar-toolbar"] {
  background: color-mix(in srgb, var(--gk-optical-canvas) 94%, transparent) !important;
  border-bottom: 1px solid var(--gk-optical-border-base) !important;
}

/* 顶栏收敛避免分散注意力，焦点光丝集中到输入框与悬浮卡并持续流动 */
html[data-gk-theme][data-gk-intensity="optical-neko"][data-gk-scheme="light"] [data-testid="title-menu-bar"]::before {
  opacity: 0 !important;
}
html[data-gk-theme][data-gk-intensity="optical-neko"][data-gk-scheme="dark"] [data-testid="title-menu-bar"]::before {
  height: 1px !important;
  background: var(--gk-optical-hairline) !important;
  opacity: 0.95 !important;
}
html[data-gk-theme][data-gk-intensity="optical-neko"] .surface-composer-card::before,
html[data-gk-theme][data-gk-intensity="optical-neko"] .gk-overview-host::before {
  left: 8% !important;
  right: 8% !important;
  height: 1.5px !important;
  background: var(--gk-optical-prism-flow) !important;
  background-size: 260% 100% !important;
  -webkit-mask-image: linear-gradient(90deg, transparent 0%, #000 14%, #000 86%, transparent 100%) !important;
  mask-image: linear-gradient(90deg, transparent 0%, #000 14%, #000 86%, transparent 100%) !important;
  box-shadow: 0 0 12px color-mix(in srgb, var(--gk-role-primary) 34%, transparent) !important;
  opacity: 0.95 !important;
  animation: gkPrismHairlineFlow 5.5s linear infinite;
}
html[data-gk-theme][data-gk-intensity="optical-neko"][data-gk-active="1"] .surface-composer-card::before,
html[data-gk-theme][data-gk-intensity="optical-neko"][data-gk-active="1"] .gk-overview-host::before {
  animation-duration: 2.4s !important;
  box-shadow: 0 0 16px color-mix(in srgb, var(--gk-role-accent2) 48%, transparent) !important;
}

/* 「开启新喵聊」水晶玻璃按钮 */
html[data-gk-theme][data-gk-intensity="optical-neko"] [data-testid="new-conversation-button"] {
  color: var(--foreground) !important;
  border: 1px solid transparent !important;
  background-color: transparent !important;
  background-image:
    var(--gk-optical-sheen),
    linear-gradient(var(--gk-optical-card-fill), var(--gk-optical-card-fill)),
    var(--gk-optical-rim-grad),
    linear-gradient(180deg, var(--gk-optical-border-top) 0%, var(--gk-optical-border-base) 42%, var(--gk-optical-border-base) 100%) !important;
  background-origin: padding-box, padding-box, border-box, border-box !important;
  background-clip: padding-box, padding-box, border-box, border-box !important;
  box-shadow: var(--gk-optical-shadow-card), 0 6px 18px -10px color-mix(in srgb, var(--gk-role-primary) 24%, transparent) !important;
  filter: none !important;
}
html[data-gk-theme][data-gk-intensity="optical-neko"] [data-testid="new-conversation-button"]:hover {
  transform: translateY(-1px) !important;
  color: var(--gk-role-primary) !important;
  filter: none !important;
  box-shadow: var(--gk-optical-shadow-float), 0 10px 24px -10px var(--gk-role-glow) !important;
}
html[data-gk-theme][data-gk-intensity="optical-neko"] [data-testid="new-conversation-button"]::before {
  color: var(--gk-role-primary) !important;
  filter: drop-shadow(0 0 6px var(--gk-role-glow)) !important;
}

/* 悬浮 Overview 卡片：清透长过渡玻璃 + 鼠标跟随棱镜色散边框 + 琉璃半透猫耳尖 */
html[data-gk-theme][data-gk-intensity="optical-neko"] :is(.gk-overview-host, [data-testid="overview-panel-host-sibling"]) {
  border: 1px solid transparent !important;
  background-color: transparent !important;
  background-image:
    var(--gk-optical-sheen),
    linear-gradient(var(--gk-optical-glass-fill), var(--gk-optical-glass-fill)),
    var(--gk-optical-rim-grad),
    linear-gradient(180deg, var(--gk-optical-border-top) 0%, var(--gk-optical-border-base) 42%, var(--gk-optical-border-base) 100%) !important;
  background-origin: padding-box, padding-box, border-box, border-box !important;
  background-clip: padding-box, padding-box, border-box, border-box !important;
  backdrop-filter: blur(22px) saturate(145%) !important;
  box-shadow: var(--gk-optical-shadow-float) !important;
}
html[data-gk-theme][data-gk-intensity="optical-neko"] [data-testid="overview-panel"] > div:first-child {
  border-bottom: 1px solid var(--gk-optical-border-base) !important;
  background: linear-gradient(180deg, color-mix(in srgb, var(--gk-role-primary) 5%, transparent) 0%, transparent 100%) !important;
}
html[data-gk-theme][data-gk-intensity="optical-neko"]:not([data-gk-focus="1"]) .gk-overview-host::after {
  opacity: 0.72 !important;
  background: linear-gradient(
    180deg,
    rgba(255, 255, 255, 0.94) 0%,
    color-mix(in srgb, var(--gk-role-primary) 76%, #ffffff) 45%,
    color-mix(in srgb, var(--gk-role-accent2) 60%, transparent) 100%
  ) !important;
  filter: drop-shadow(0 -2px 8px color-mix(in srgb, var(--gk-role-primary) 38%, transparent)) !important;
}

/* 输入框玻璃底座 + 鼠标跟随 300px 棱镜色散边框 */
html[data-gk-theme][data-gk-intensity="optical-neko"] [id="antigravity.agentSidePanelInputBox"] > .surface-composer-card,
html[data-gk-theme][data-gk-intensity="optical-neko"] .surface-composer-card {
  border: 1px solid transparent !important;
  background-color: transparent !important;
  background-image:
    var(--gk-optical-sheen),
    linear-gradient(var(--gk-optical-card-fill), var(--gk-optical-card-fill)),
    var(--gk-optical-rim-grad),
    linear-gradient(180deg, var(--gk-optical-border-top) 0%, var(--gk-optical-border-base) 42%, var(--gk-optical-border-base) 100%) !important;
  background-origin: padding-box, padding-box, border-box, border-box !important;
  background-clip: padding-box, padding-box, border-box, border-box !important;
  backdrop-filter: blur(20px) saturate(140%) !important;
  box-shadow: var(--gk-optical-shadow-float) !important;
}
html[data-gk-theme][data-gk-intensity="optical-neko"] [id="antigravity.agentSidePanelInputBox"]:focus-within > .surface-composer-card,
html[data-gk-theme][data-gk-intensity="optical-neko"] .surface-composer-card:focus-within {
  border-color: transparent !important;
  box-shadow:
    0 0 0 1px color-mix(in srgb, var(--gk-role-primary) 32%, transparent),
    0 0 0 4px color-mix(in srgb, var(--gk-role-primary) 10%, transparent),
    var(--gk-optical-shadow-float) !important;
}
html[data-gk-theme][data-gk-intensity="optical-neko"]:not([data-gk-model-style="native"]) [data-testid="model-selector-trigger"],
html[data-gk-theme][data-gk-intensity="optical-neko"] [data-testid="permissions-selector-trigger"] {
  background: color-mix(in srgb, var(--gk-optical-card-fill) 86%, var(--gk-role-primary) 4%) !important;
  border: 1px solid var(--gk-optical-border-base) !important;
  box-shadow: inset 0 1px 0 var(--gk-optical-border-top) !important;
}

/* 用户消息气泡 & 侧栏选中项（焦点 2：纯白侧栏选中卡配左侧 3px 垂直流动炫彩棱镜光针） */
html[data-gk-theme][data-gk-intensity="optical-neko"] :is([data-testid="user-message-bubble"], .agy-user-bubble) {
  border: 1px solid transparent !important;
  background-color: transparent !important;
  background-image:
    linear-gradient(120deg, color-mix(in srgb, var(--gk-role-primary) 5%, transparent) 0%, color-mix(in srgb, var(--gk-role-accent2) 2.5%, transparent) 42%, transparent 82%),
    linear-gradient(var(--gk-optical-card-fill), var(--gk-optical-card-fill)),
    var(--gk-optical-rim-grad),
    linear-gradient(180deg, var(--gk-optical-border-top) 0%, var(--gk-optical-border-base) 42%, var(--gk-optical-border-base) 100%) !important;
  background-origin: padding-box, padding-box, border-box, border-box !important;
  background-clip: padding-box, padding-box, border-box, border-box !important;
  box-shadow: var(--gk-optical-shadow-card) !important;
}
html[data-gk-theme][data-gk-intensity="optical-neko"] :is([data-testid="user-message-bubble"], .agy-user-bubble)::after {
  opacity: 0.48 !important;
}
html[data-gk-theme][data-gk-intensity="optical-neko"][data-gk-scheme="dark"] :is([data-testid="conversation-row-sidebar"], .agy-sidebar-row)[data-selected="true"] {
  border: 1px solid transparent !important;
  background-color: transparent !important;
  background-image:
    linear-gradient(112deg, color-mix(in srgb, var(--gk-role-primary) 34%, transparent) 0%, color-mix(in srgb, var(--gk-role-accent2) 19%, transparent) 58%, color-mix(in srgb, var(--gk-role-primary) 10%, transparent) 100%),
    linear-gradient(var(--gk-optical-card-fill), var(--gk-optical-card-fill)),
    var(--gk-optical-rim-grad),
    linear-gradient(135deg, color-mix(in srgb, var(--gk-role-primary) 82%, #ffffff 18%) 0%, color-mix(in srgb, var(--gk-role-accent2) 64%, var(--gk-optical-border-base)) 100%) !important;
  background-origin: padding-box, padding-box, border-box, border-box !important;
  background-clip: padding-box, padding-box, border-box, border-box !important;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.22), 0 8px 22px -10px var(--gk-role-glow), var(--gk-optical-shadow-card) !important;
}
html[data-gk-theme][data-gk-intensity="optical-neko"][data-gk-scheme="dark"] :is([data-testid="conversation-row-sidebar"], .agy-sidebar-row)[data-selected="true"]::after {
  content: "";
  position: absolute;
  left: 2px;
  top: 14%;
  bottom: 14%;
  width: 3.5px;
  border-radius: 999px;
  background: linear-gradient(180deg, #ffffff 0%, var(--gk-role-primary, #6366F1) 26%, var(--gk-role-accent2, #38BDF8) 70%, var(--gk-role-accent3, #EC4899) 100%);
  box-shadow: 0 0 11px var(--gk-role-glow), 0 0 4px var(--gk-role-primary, #6366F1);
  animation: gkPrismVerticalFlow 4.6s linear infinite;
  pointer-events: none;
}
html[data-gk-theme][data-gk-intensity="optical-neko"] :is([data-testid="conversation-row-sidebar"], .agy-sidebar-row):hover:not([data-selected="true"]):not(.gk-row-spinning) {
  background-color: color-mix(in srgb, var(--gk-role-primary) 8%, var(--gk-optical-card-fill)) !important;
}
html[data-gk-theme][data-gk-intensity="optical-neko"][data-gk-scheme="dark"] [data-testid="project-header"] {
  background: transparent !important;
  border-color: transparent !important;
}
html[data-gk-theme][data-gk-intensity="optical-neko"][data-gk-scheme="dark"] [data-testid="project-header"]::before {
  width: 2px !important;
  opacity: 0.72 !important;
  background: linear-gradient(180deg, transparent 0%, var(--gk-role-primary) 50%, transparent 100%) !important;
}

/* 底部地平线极光：深色保留高分暗夜极光（已靠顶部 mask 消除硬线），浅色重构为纯白下的高色差流动炫彩极光浪 */
@keyframes gkAuroraHorizonBreath {
  0%, 100% { transform: translate3d(0, 0, 0) scale(1); opacity: 0.92; }
  50% { transform: translate3d(0, -1.5%, 0) scale(1.03); opacity: 1; }
}
html[data-gk-theme][data-gk-intensity="optical-neko"] #\${AURORA_HOST_ID} {
  height: 46% !important;
  overflow: hidden !important;
  opacity: calc(var(--gk-ambient-alpha, 0.85) * 0.98);
}
html[data-gk-theme][data-gk-intensity="optical-neko"][data-gk-scheme="dark"] #\${AURORA_HOST_ID} {
  background: linear-gradient(
    to top,
    color-mix(in srgb, var(--gk-role-primary) 20%, transparent) 0%,
    color-mix(in srgb, var(--gk-role-accent2) 13%, transparent) 15%,
    color-mix(in srgb, var(--gk-role-accent3) 7%, transparent) 34%,
    color-mix(in srgb, var(--gk-role-primary) 2.5%, transparent) 56%,
    color-mix(in srgb, var(--gk-role-accent2) 0.7%, transparent) 78%,
    transparent 100%
  ) !important;
}
html[data-gk-theme][data-gk-intensity="optical-neko"][data-gk-scheme="dark"] #\${AURORA_HOST_ID}::before {
  content: "";
  position: absolute;
  inset: 10% -12% -20% -12%;
  pointer-events: none;
  filter: blur(42px) saturate(125%);
  background:
    radial-gradient(
      52% 84% at 22% 96%,
      color-mix(in srgb, var(--gk-role-primary) 34%, transparent) 0%,
      color-mix(in srgb, var(--gk-role-primary) 20%, transparent) 24%,
      color-mix(in srgb, var(--gk-role-primary) 8%, transparent) 52%,
      color-mix(in srgb, var(--gk-role-primary) 2%, transparent) 78%,
      transparent 100%
    ),
    radial-gradient(
      50% 82% at 78% 96%,
      color-mix(in srgb, var(--gk-role-accent2) 28%, transparent) 0%,
      color-mix(in srgb, var(--gk-role-accent2) 16%, transparent) 24%,
      color-mix(in srgb, var(--gk-role-accent2) 6%, transparent) 52%,
      color-mix(in srgb, var(--gk-role-accent2) 1.5%, transparent) 78%,
      transparent 100%
    ),
    radial-gradient(
      46% 70% at 50% 94%,
      color-mix(in srgb, var(--gk-role-accent3) 22%, transparent) 0%,
      color-mix(in srgb, var(--gk-role-accent3) 11%, transparent) 28%,
      color-mix(in srgb, var(--gk-role-accent3) 3.5%, transparent) 58%,
      transparent 100%
    );
  animation: gkAuroraHorizonBreath 9s ease-in-out infinite;
}
html[data-gk-theme][data-gk-intensity="optical-neko"][data-gk-scheme="dark"] #\${AURORA_HOST_ID}::after {
  content: "";
  position: absolute;
  inset: auto 0 0 0;
  height: 42%;
  pointer-events: none;
  background: radial-gradient(
    56% 52% at 50% 100%,
    var(--gk-optical-specular-spot) 0%,
    color-mix(in srgb, var(--gk-role-primary) 20%, transparent) 24%,
    color-mix(in srgb, var(--gk-role-accent2) 11%, transparent) 52%,
    color-mix(in srgb, var(--gk-role-accent3) 3%, transparent) 78%,
    transparent 100%
  );
}

/* 焦点 4（浅色纯白专用）：收拢至底部 38%，彻底无灰脏，以高色差流动双浪极光衬托纯白画布 */
html[data-gk-theme][data-gk-intensity="optical-neko"][data-gk-scheme="light"] #\${AURORA_HOST_ID} {
  height: 38% !important;
  background: transparent !important;
}
html[data-gk-theme][data-gk-intensity="optical-neko"][data-gk-scheme="light"] #\${AURORA_HOST_ID}::before {
  content: "";
  position: absolute;
  inset: 10% -12% -14% -12%;
  pointer-events: none;
  filter: blur(36px) saturate(145%);
  background:
    radial-gradient(
      44% 82% at 18% 96%,
      rgba(14, 165, 233, 0.48) 0%,
      rgba(56, 189, 248, 0.28) 28%,
      rgba(14, 165, 233, 0.09) 56%,
      transparent 82%
    ),
    radial-gradient(
      46% 84% at 82% 96%,
      rgba(236, 72, 153, 0.44) 0%,
      rgba(244, 114, 182, 0.25) 28%,
      rgba(236, 72, 153, 0.08) 56%,
      transparent 82%
    ),
    radial-gradient(
      42% 76% at 54% 92%,
      rgba(139, 92, 246, 0.40) 0%,
      rgba(168, 85, 247, 0.21) 32%,
      rgba(139, 92, 246, 0.06) 60%,
      transparent 84%
    );
  animation: gkAuroraFlowDriftA 7.2s ease-in-out infinite;
}
html[data-gk-theme][data-gk-intensity="optical-neko"][data-gk-scheme="light"] #\${AURORA_HOST_ID}::after {
  content: "";
  position: absolute;
  inset: auto -8% -8% -8%;
  height: 58%;
  pointer-events: none;
  filter: blur(26px) saturate(135%);
  background:
    radial-gradient(
      38% 68% at 64% 96%,
      rgba(245, 158, 11, 0.34) 0%,
      rgba(251, 191, 36, 0.18) 32%,
      transparent 76%
    ),
    radial-gradient(
      42% 64% at 38% 96%,
      rgba(34, 211, 238, 0.34) 0%,
      rgba(56, 189, 248, 0.16) 36%,
      transparent 78%
    ),
    radial-gradient(
      52% 48% at 50% 100%,
      rgba(255, 255, 255, 0.78) 0%,
      rgba(255, 255, 255, 0.25) 45%,
      transparent 82%
    );
  animation: gkAuroraFlowDriftB 5.8s ease-in-out infinite;
}
html[data-gk-theme][data-gk-intensity="optical-neko"][data-gk-scheme="light"][data-gk-active="1"] #\${AURORA_HOST_ID}::before {
  animation-duration: 3.6s !important;
}
html[data-gk-theme][data-gk-intensity="optical-neko"][data-gk-scheme="light"][data-gk-active="1"] #\${AURORA_HOST_ID}::after {
  animation-duration: 3.0s !important;
}

/* 全局动态字号缩放（默认 100% 时零侵入；调整后协同放大侧栏与对话区） */
html[data-gk-theme][data-gk-font-scaled="1"] {
  font-size: calc(16px * var(--gk-host-font-scale, 1)) !important;
}
html[data-gk-theme][data-gk-font-scaled="1"] :is(aside.bg-sidebar, [data-testid="conversation-row-sidebar"]) {
  font-size: calc(13.5px * var(--gk-host-font-scale, 1)) !important;
  line-height: 1.45 !important;
}
html[data-gk-theme][data-gk-font-scaled="1"] [data-testid="conversation-row-sidebar"] span.truncate {
  font-size: inherit !important;
}

/* 专注模式 & 静态动效统一关闭全量流光动画 */
html[data-gk-theme]:is([data-gk-focus="1"], [data-gk-motion="off"]) :is(
  #\${AURORA_HOST_ID}::before,
  #\${AURORA_HOST_ID}::after,
  [data-testid="conversation-view"]::after,
  .surface-composer-card::before,
  .gk-overview-host::before,
  [data-testid="app-icon-new-conversation-button"]::before,
  [data-testid="conversation-row-sidebar"][data-selected="true"]::after,
  [data-testid="conversation-row-sidebar"].gk-row-spinning::before,
  #\${HOME_EMBLEM_ID} .gk-he-constellation,
  #\${HOME_EMBLEM_ID} .gk-he-constellation .gk-ac-outer,
  #\${HOME_EMBLEM_ID} .gk-he-constellation .gk-ac-mid,
  #\${HOME_EMBLEM_ID} .gk-he-constellation .gk-tc-star,
  #\${HOME_EMBLEM_ID} .gk-he-constellation .gk-tc-flare,
  #\${HOME_EMBLEM_ID} .gk-he-halo,
  #\${HOME_EMBLEM_ID} .gk-he-stage,
  #\${HOME_EMBLEM_ID} .gk-he-gem,
  #\${HOME_EMBLEM_ID} .gk-he-sheen::before,
  #\${HOME_EMBLEM_ID} .gk-he-sheen::after,
  #\${HOME_EMBLEM_ID} .gk-he-spark,
  .agy-home [data-testid="home-greeting"] :is(.home-greeting-title, h1, h2),
  [data-gk-home-greeting-host="1"] :is(.home-greeting-title, h1, h2),
  [data-gk-home-title="1"],
  [data-gk-home-title="1"] span
) {
  animation: none !important;
}

/* v0.6.3：1. 去 optical-neko 思考条/文件卡/行内代码突兀紫框；2. 提浅色右下水印清晰度；3. 滚动底端留白防 Dock 挤占操作按钮 */
html[data-gk-theme][data-gk-intensity="optical-neko"] :is([data-testid="worked-for-collapsible"], [data-testid="tool-group-collapsible"]) {
  background: transparent !important;
  border: 1px solid transparent !important;
  padding: 3px 6px !important;
  box-shadow: none !important;
}
html[data-gk-theme][data-gk-intensity="optical-neko"][data-gk-scheme="light"] :is([data-testid="worked-for-collapsible"], [data-testid="tool-group-collapsible"]):hover {
  background: rgba(15, 23, 42, 0.04) !important;
  border-color: rgba(15, 23, 42, 0.08) !important;
}
html[data-gk-theme][data-gk-intensity="optical-neko"][data-gk-scheme="dark"] :is([data-testid="worked-for-collapsible"], [data-testid="tool-group-collapsible"]):hover {
  background: rgba(255, 255, 255, 0.05) !important;
  border-color: rgba(255, 255, 255, 0.10) !important;
}
html[data-gk-theme][data-gk-intensity="optical-neko"] :is([data-testid="changed-files-card"], [data-testid="changed-files-card"] + div > div, [data-testid="artifact-card"], [data-testid="bubble-artifact-card"], .artifact-card, [data-testid="running-items-panel"]) {
  background-color: var(--gk-optical-card-fill) !important;
  background-image: var(--gk-optical-sheen) !important;
  border: 1px solid var(--gk-optical-border-base) !important;
  box-shadow: var(--gk-optical-shadow-card) !important;
}
html[data-gk-theme][data-gk-intensity="optical-neko"][data-gk-scheme="light"] #\${WATERMARK_ID} {
  opacity: clamp(0.32, calc(var(--gk-watermark-opacity, 0.14) * 2.8), 0.52) !important;
}
html[data-gk-theme][data-gk-intensity="optical-neko"][data-gk-scheme="light"] #\${WATERMARK_ID} img.gk-wm-sprite {
  filter: none !important;
}
html[data-gk-theme][data-gk-intensity="optical-neko"][data-gk-scheme="light"] #\${WATERMARK_ID} .gk-wm-tag {
  background: rgba(255, 255, 255, 0.78) !important;
  border-color: color-mix(in srgb, var(--gk-role-primary) 28%, transparent) !important;
  opacity: 0.92 !important;
}
html[data-gk-theme] [data-testid="autoscroll-viewport"] > div:last-child {
  padding-bottom: 72px !important;
}
html[data-gk-theme][data-gk-intensity="optical-neko"]:is([data-gk-focus="1"], [data-gk-wallpaper="on"]) #\${AURORA_HOST_ID} {
  opacity: 0 !important;
}

/* ================================================================
   浅色光学晶面体系：默认 liquid（液态棱镜），其余 prism（厚晶棱脊）/ depth（极光晶柱）收纳于精细工坊
   ================================================================ */
html[data-gk-theme][data-gk-scheme="light"][data-gk-light-lab] [data-testid="title-menu-bar"] {
  background: linear-gradient(90deg, color-mix(in srgb, var(--sidebar, #F6F8FB) 72%, #FFFFFF 28%), color-mix(in srgb, var(--card, #FFFFFF) 82%, #F8FAFC 18%)) !important;
  color: var(--foreground, #0F172A) !important;
  backdrop-filter: none !important;
  -webkit-backdrop-filter: none !important;
}
html[data-gk-theme][data-gk-scheme="light"][data-gk-light-lab] [data-testid="title-menu-bar"]::before {
  content: "";
  position: absolute;
  left: 0;
  right: 0;
  top: auto !important;
  bottom: 0 !important;
  height: 1px !important;
  opacity: 0.62 !important;
  pointer-events: none;
}

/* 浅色晶面侧栏内部纯结构容器透光：严禁误伤带 hover:bg-sidebar-* 等类名的按钮与会话项，且置于 LIGHT_CRYSTAL_CSS 之前让晶面控件样式永远优先 */
html[data-gk-theme][data-gk-scheme="light"][data-gk-light-lab]:not([data-gk-wallpaper="on"]):not([data-gk-focus="1"]) :is(aside.bg-sidebar, div.h-full.bg-sidebar) :is([class*="bg-sidebar"], [data-testid="section-header"]):not(button):not(a):not([role="button"]):not([data-testid="new-conversation-button"]):not([data-testid="automations-button"]):not([data-testid="settings-button"]):not([data-testid="project-header"]):not([data-testid="conversation-row-sidebar"]):not(.agy-sidebar-row) {
  background-color: transparent !important;
  background-image: none !important;
}

\${LIGHT_CRYSTAL_CSS}

/* ================================================================
   浅色模式左侧会话栏专属控件重构（深色模式保持原样；浅色建立 4 层一眼辨识体系）
   1) 工作区分组标题：淡主题冰雾色带 + 主题色文件夹图标 + 700 粗体章节标题 + 12px 组间留白（无投影、无左竖条，绝不与选中胶囊撞脸）
   2) 当前选中会话：全栏唯一「深彩釉主题实心宝石胶囊」+ 纯白加粗标题 + 冰白星芒 + 亮彩内嵌光条
   3) 后台运行会话：极清透白底薄荷细描边标签 + 左侧翡翠绿呼吸光点（空心浅描边 vs 实心深釉）
   4) 选中且运行：深彩釉实心胶囊 + 翡翠荧光双色左光条 + 白环翡翠绿呼吸光点
   ================================================================ */
html[data-gk-theme][data-gk-scheme="light"] [data-testid="project-header"] {
  position: relative !important;
  margin: 12px 4px 5px !important;
  padding: 5px 10px 5px 14px !important;
  border-radius: 8px !important;
  background-color: color-mix(in srgb, var(--gk-role-primary, #6366F1) 9%, #EEF2F9) !important;
  background-image: linear-gradient(92deg, color-mix(in srgb, var(--gk-role-primary, #6366F1) 13%, rgba(226, 232, 240, 0.78)) 0%, color-mix(in srgb, var(--gk-role-accent2, #38BDF8) 8%, rgba(241, 245, 249, 0.62)) 64%, rgba(241, 245, 249, 0.30) 100%) !important;
  backdrop-filter: none !important;
  -webkit-backdrop-filter: none !important;
  border: 1px solid color-mix(in srgb, var(--gk-role-primary, #6366F1) 18%, rgba(15, 23, 42, 0.08)) !important;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.72) !important;
  color: color-mix(in srgb, var(--gk-role-primary, #4F46E5) 36%, #1E293B 64%) !important;
  font-weight: 700 !important;
  letter-spacing: 0.02em !important;
}
html[data-gk-theme][data-gk-scheme="light"] [data-testid="project-header"] svg {
  color: color-mix(in srgb, var(--gk-role-primary, #6366F1) 86%, #1E293B 14%) !important;
  filter: drop-shadow(0 1px 2px color-mix(in srgb, var(--gk-role-primary, #6366F1) 28%, transparent));
}
html[data-gk-theme][data-gk-scheme="light"] [data-testid="project-header"]::before {
  content: "" !important;
  display: block !important;
  position: absolute !important;
  left: 4px !important;
  top: 18% !important;
  bottom: 18% !important;
  width: 2.5px !important;
  opacity: 1 !important;
  border-radius: 999px !important;
  background: linear-gradient(180deg, #0EA5E9 0%, #6366F1 52%, #EC4899 100%) !important;
  box-shadow: 0 0 8px rgba(56, 189, 248, 0.56) !important;
  pointer-events: none;
}
html[data-gk-theme][data-gk-scheme="light"] [data-testid="project-header"]:hover {
  background-image: linear-gradient(92deg, color-mix(in srgb, var(--gk-role-primary, #6366F1) 18%, rgba(226, 232, 240, 0.86)) 0%, color-mix(in srgb, var(--gk-role-accent2, #38BDF8) 12%, rgba(241, 245, 249, 0.72)) 68%, rgba(241, 245, 249, 0.42) 100%) !important;
  border-color: color-mix(in srgb, var(--gk-role-primary, #6366F1) 30%, rgba(15, 23, 42, 0.12)) !important;
  color: color-mix(in srgb, var(--gk-role-primary, #4F46E5) 48%, #0F172A 52%) !important;
}

/* 浅色当前选中会话：全栏唯一「深彩釉主题实心宝石胶囊」（高对比纯白字 + 冰白星芒 + 亮彩左光条） */
html[data-gk-theme][data-gk-scheme="light"] :is([data-testid="conversation-row-sidebar"], .agy-sidebar-row)[data-selected="true"] {
  background-color: #161D38 !important;
  background-image:
    linear-gradient(108deg, color-mix(in srgb, var(--gk-role-primary, #6366F1) 46%, #131932 54%) 0%, color-mix(in srgb, var(--gk-role-accent2, #38BDF8) 32%, #1D264A 68%) 100%) !important;
  background-origin: border-box !important;
  background-clip: border-box !important;
  backdrop-filter: none !important;
  -webkit-backdrop-filter: none !important;
  border: 1px solid color-mix(in srgb, var(--gk-role-primary, #6366F1) 62%, rgba(255, 255, 255, 0.36)) !important;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.28), 0 8px 20px -8px color-mix(in srgb, var(--gk-role-primary, #6366F1) 62%, rgba(15, 23, 42, 0.44)), 0 2px 6px -2px rgba(15, 23, 42, 0.24) !important;
  color: #FFFFFF !important;
}
html[data-gk-theme][data-gk-scheme="light"] :is([data-testid="conversation-row-sidebar"], .agy-sidebar-row)[data-selected="true"] span.truncate {
  color: #FFFFFF !important;
  font-weight: 600 !important;
}
html[data-gk-theme][data-gk-scheme="light"] :is([data-testid="conversation-row-sidebar"], .agy-sidebar-row)[data-selected="true"] :is(span, div, time, button, svg):not(.truncate):not([data-testid="status-loading-spinner"]):not([data-agent-state-dot]) {
  color: rgba(255, 255, 255, 0.80) !important;
}
html[data-gk-theme][data-gk-scheme="light"] :is([data-testid="conversation-row-sidebar"], .agy-sidebar-row)[data-selected="true"] button:hover {
  background-color: rgba(255, 255, 255, 0.16) !important;
  color: #FFFFFF !important;
}
html[data-gk-theme][data-gk-scheme="light"] :is([data-testid="conversation-row-sidebar"], .agy-sidebar-row)[data-selected="true"]::after {
  content: "";
  position: absolute;
  left: 3px;
  top: 18%;
  bottom: 18%;
  width: 3px;
  border-radius: 999px;
  background: linear-gradient(180deg, #E0F2FE 0%, #7DD3FC 44%, var(--gk-role-accent3, #F472B6) 100%) !important;
  box-shadow: 0 0 8px rgba(125, 211, 252, 0.82) !important;
  animation: none !important;
  pointer-events: none;
}
html[data-gk-theme][data-gk-scheme="light"] :is([data-testid="conversation-row-sidebar"], .agy-sidebar-row)[data-selected="true"]::before {
  content: "✦";
  left: 11px;
  color: #FFFFFF !important;
  text-shadow: 0 0 8px rgba(125, 211, 252, 0.92), 0 0 14px rgba(255, 255, 255, 0.58) !important;
}

/* 浅色后台运行会话（未选中）：极清透白底薄荷细描边 + 翡翠绿呼吸光点（空心轻描边 vs 实心深彩釉，零混淆） */
html[data-gk-theme][data-gk-scheme="light"] [data-testid="conversation-row-sidebar"].gk-row-spinning:not([data-selected="true"]) {
  background-color: rgba(255, 255, 255, 0.68) !important;
  background-image: linear-gradient(92deg, rgba(16, 185, 129, 0.09) 0%, rgba(255, 255, 255, 0.78) 54%, rgba(240, 253, 250, 0.60) 100%) !important;
  border: 1px solid rgba(16, 185, 129, 0.36) !important;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.94), 0 2px 8px -4px rgba(16, 185, 129, 0.22) !important;
}
html[data-gk-theme][data-gk-scheme="light"] [data-testid="conversation-row-sidebar"].gk-row-spinning:not([data-selected="true"]):hover {
  background-image: linear-gradient(92deg, rgba(16, 185, 129, 0.14) 0%, rgba(255, 255, 255, 0.90) 60%, rgba(236, 253, 245, 0.76) 100%) !important;
  border-color: rgba(5, 150, 105, 0.52) !important;
  box-shadow: inset 0 1px 0 #FFFFFF, 0 4px 12px -5px rgba(16, 185, 129, 0.30) !important;
  transform: translateX(2px);
}
html[data-gk-theme][data-gk-scheme="light"] [data-testid="conversation-row-sidebar"].gk-row-spinning:not([data-selected="true"]) span.truncate {
  color: #064E3B !important;
  font-weight: 500 !important;
}
html[data-gk-theme][data-gk-scheme="light"] [data-testid="conversation-row-sidebar"].gk-row-spinning:not([data-selected="true"])::before {
  background: #10B981 !important;
  box-shadow: 0 0 0 2.5px rgba(16, 185, 129, 0.22), 0 0 8px rgba(5, 150, 105, 0.56) !important;
}

/* 浅色叠加态（当前选中 且 正在运行）：深彩釉实心胶囊 + 翡翠荧光双色左光条 + 白环翡翠绿呼吸光点 */
html[data-gk-theme][data-gk-scheme="light"] [data-testid="conversation-row-sidebar"][data-selected="true"].gk-row-spinning::after {
  background: linear-gradient(180deg, #6EE7B7 0%, #10B981 42%, #38BDF8 100%) !important;
  box-shadow: 0 0 10px rgba(52, 211, 153, 0.88) !important;
}
html[data-gk-theme][data-gk-scheme="light"] [data-testid="conversation-row-sidebar"][data-selected="true"].gk-row-spinning::before {
  content: "";
  left: 11px;
  width: 8px;
  height: 8px;
  border-radius: 999px;
  background: #34D399 !important;
  border: 1.5px solid rgba(255, 255, 255, 0.96) !important;
  box-shadow: 0 0 0 2.5px rgba(52, 211, 153, 0.34), 0 0 10px rgba(52, 211, 153, 0.95) !important;
  text-shadow: none !important;
}

/* 液晶光学介质 Canvas v2：z-index:0 垫在所有半透液态玻璃控件之下（#root z-index:1），backdrop-filter 真实折射其流动炫光；壁纸/浏览器洞/专注/深色一律隐藏并还原背景 */
#\${LIGHT_CRYSTAL_CANVAS_ID} {
  position: fixed;
  inset: 0;
  width: 100vw;
  height: 100vh;
  z-index: 0;
  pointer-events: none;
  mix-blend-mode: normal;
  contain: strict;
}
html[data-gk-scheme="dark"] #\${LIGHT_CRYSTAL_CANVAS_ID},
html[data-gk-wallpaper="on"] #\${LIGHT_CRYSTAL_CANVAS_ID},
html[data-gk-focus="1"] #\${LIGHT_CRYSTAL_CANVAS_ID},
html[data-gk-has-browser-hole="1"] #\${LIGHT_CRYSTAL_CANVAS_ID} {
  display: none !important;
}
html[data-gk-theme][data-gk-scheme="light"][data-gk-light-lab] > body > #root {
  position: relative;
  z-index: 1;
}
/* 浅色晶面底板保真：html 与 body 始终保持当前浅色预设的真实不透明画布色，杜绝透明漏出 Electron 黑底板与顶栏 DWM 黑条，仅让 #root 内布局壳体通透以叠加 z-index:0 透明焦散光场 */
html[data-gk-theme][data-gk-scheme="light"][data-gk-light-lab]:not([data-gk-wallpaper="on"]):not([data-gk-has-browser-hole="1"]),
html[data-gk-theme][data-gk-scheme="light"][data-gk-light-lab]:not([data-gk-wallpaper="on"]):not([data-gk-has-browser-hole="1"]) > body:not([data-has-browser-hole="true"]) {
  background-color: var(--body-background, var(--background, #FFFFFF)) !important;
}
html[data-gk-theme][data-gk-scheme="light"][data-gk-light-lab]:not([data-gk-wallpaper="on"]):not([data-gk-focus="1"]):not([data-gk-has-browser-hole="1"]) :is(
  #root,
  [data-gk-crystal-pass="1"],
  .agy-shell,
  .agy-sheet,
  [data-pane-id],
  [data-main-content-body],
  [data-testid="sidebar-split"],
  [data-testid="sidebar-split"] > div:not([data-sash-handle]),
  [data-testid="conversation-view"],
  [data-testid="autoscroll-viewport"],
  .agy-home,
  :is(.bg-background, .bg-content, .bg-shell, .bg-shell-canvas):not(button):not(a):not([role="button"]):not([role="dialog"]):not([role="menu"]):not([role="listbox"]):not([role="menuitem"]):not([role="tooltip"]):not(input):not(textarea):not(select):not(pre):not(code):not(aside.bg-sidebar):not(.surface-composer-card):not(.surface-glass):not(.agy-overlay):not(.artifact-card):not(.gk-overview-host):not([data-testid="title-menu-bar"]):not([data-testid="pane-titlebar-toolbar"]):not([data-testid="user-message-bubble"]):not(.agy-user-bubble):not([data-testid="changed-files-card"]):not([data-testid$="artifact-card"]):not([data-testid="running-items-panel"]):not([data-side-panel-body])
):not([data-has-browser-hole="true"]) {
  background-color: transparent !important;
  background-image: none !important;
}

/* ================================================================
   === 10. 方案 B 原生五大核心控件高定主题精修（深色星空猫窝 × 浅色纯白晶面全自动适配） ===
   ================================================================ */

/* --- 10.1 右侧「+ 新建标签页 / 快捷启动面板」（严格避让 Browser Hole / Sidecar iframe / Monaco 编辑器） --- */
html[data-gk-theme] [data-side-panel-body][data-gk-side-panel-glass="1"][data-gk-quick-launch="1"]:not([data-has-browser-hole="true"]):not(.absolute):not(.fixed):not(.sticky):not([style*="position"]) {
  position: relative;
  isolation: isolate;
}
html[data-gk-theme][data-gk-scheme="dark"]:not([data-gk-intensity="minimal"]):not([data-gk-focus="1"]):not([data-gk-wallpaper="on"]) [data-side-panel-body][data-gk-side-panel-glass="1"][data-gk-quick-launch="1"]:not([data-has-browser-hole="true"]) {
  background-image:
    radial-gradient(76% 42% at 50% 98%, color-mix(in srgb, var(--gk-role-primary, #38BDF8) 16%, transparent) 0%, color-mix(in srgb, var(--gk-role-accent2, #A855F7) 8%, transparent) 46%, transparent 78%),
    radial-gradient(56% 24% at 18% 0%, color-mix(in srgb, var(--gk-role-primary, #38BDF8) 7%, transparent) 0%, transparent 74%) !important;
  background-repeat: no-repeat !important;
}
html[data-gk-theme][data-gk-scheme="light"]:not([data-gk-intensity="minimal"]):not([data-gk-focus="1"]):not([data-gk-wallpaper="on"]) [data-side-panel-body][data-gk-side-panel-glass="1"][data-gk-quick-launch="1"]:not([data-has-browser-hole="true"]) {
  background-image:
    radial-gradient(74% 38% at 50% 98%, color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 7%, transparent) 0%, color-mix(in srgb, var(--gk-role-accent2, #8B5CF6) 4%, transparent) 48%, transparent 78%),
    linear-gradient(180deg, rgba(255, 255, 255, 0.72) 0%, rgba(255, 255, 255, 0.44) 68%, rgba(248, 251, 255, 0.56) 100%) !important;
  background-repeat: no-repeat !important;
}
html[data-gk-theme]:not([data-gk-intensity="minimal"]):not([data-gk-focus="1"]):not([data-gk-wallpaper="on"]) [data-side-panel-body][data-gk-side-panel-glass="1"][data-gk-quick-launch="1"]:not([data-has-browser-hole="true"])::after {
  content: "";
  position: absolute;
  left: 50%;
  bottom: 36px;
  width: 152px;
  height: 152px;
  transform: translateX(-50%);
  pointer-events: none;
  z-index: 0;
  opacity: 0.085;
  background: linear-gradient(155deg, var(--gk-role-primary, #38BDF8), var(--gk-role-accent2, #A855F7) 60%, var(--gk-role-accent3, #EC4899));
  -webkit-mask-image: \${PLAN_B_STAR_CREST_MASK_URI};
  mask-image: \${PLAN_B_STAR_CREST_MASK_URI};
  -webkit-mask-repeat: no-repeat;
  mask-repeat: no-repeat;
  -webkit-mask-position: center;
  mask-position: center;
  -webkit-mask-size: contain;
  mask-size: contain;
}
html[data-gk-theme][data-gk-scheme="light"]:not([data-gk-intensity="minimal"]):not([data-gk-focus="1"]):not([data-gk-wallpaper="on"]) [data-side-panel-body][data-gk-side-panel-glass="1"][data-gk-quick-launch="1"]:not([data-has-browser-hole="true"])::after {
  opacity: 0.065;
}

/* 10.1a 顶部搜索 / URL 玻璃胶囊 + 聚焦角色光环 + 搜索图标染色 */
html[data-gk-theme] [data-side-panel-body][data-gk-side-panel-glass="1"][data-gk-quick-launch="1"] [data-gk-sp-search="1"],
html[data-gk-theme] [data-side-panel-body][data-gk-side-panel-glass="1"][data-gk-quick-launch="1"] input[data-gk-sp-search-input="1"] {
  border-radius: 12px !important;
  transition: border-color 0.18s ease, box-shadow 0.22s ease, background-color 0.18s ease !important;
}
html[data-gk-theme][data-gk-scheme="dark"] [data-side-panel-body][data-gk-side-panel-glass="1"][data-gk-quick-launch="1"] [data-gk-sp-search="1"] {
  background: linear-gradient(145deg, color-mix(in srgb, var(--glass, #14192e) 82%, var(--gk-role-primary, #38BDF8) 6%), color-mix(in srgb, var(--card, #111526) 86%, transparent)) !important;
  border: 1px solid color-mix(in srgb, var(--gk-role-primary, #38BDF8) 28%, rgba(255, 255, 255, 0.12)) !important;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.10), 0 8px 22px -12px rgba(0, 0, 0, 0.56) !important;
  backdrop-filter: blur(14px) saturate(135%) !important;
}
html[data-gk-theme][data-gk-scheme="light"] [data-side-panel-body][data-gk-side-panel-glass="1"][data-gk-quick-launch="1"] [data-gk-sp-search="1"] {
  background: linear-gradient(168deg, rgba(255, 255, 255, 0.96) 0%, rgba(248, 251, 255, 0.88) 100%) !important;
  border: 1px solid color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 22%, rgba(15, 23, 42, 0.10)) !important;
  box-shadow: inset 0 1px 0 #FFFFFF, 0 4px 14px -8px rgba(15, 23, 42, 0.10), 0 2px 6px -3px color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 18%, transparent) !important;
  backdrop-filter: blur(14px) saturate(145%) !important;
}
html[data-gk-theme] [data-side-panel-body][data-gk-side-panel-glass="1"][data-gk-quick-launch="1"] [data-gk-sp-search="1"]:focus-within,
html[data-gk-theme] [data-side-panel-body][data-gk-side-panel-glass="1"][data-gk-quick-launch="1"] input[data-gk-sp-search-input="1"]:focus {
  border-color: color-mix(in srgb, var(--gk-role-primary, #38BDF8) 68%, rgba(255, 255, 255, 0.24)) !important;
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.18),
    0 0 0 2.5px color-mix(in srgb, var(--gk-role-primary, #38BDF8) 22%, transparent),
    0 10px 26px -12px var(--gk-role-glow, rgba(56, 189, 248, 0.36)) !important;
}
html[data-gk-theme][data-gk-scheme="light"] [data-side-panel-body][data-gk-side-panel-glass="1"][data-gk-quick-launch="1"] [data-gk-sp-search="1"]:focus-within,
html[data-gk-theme][data-gk-scheme="light"] [data-side-panel-body][data-gk-side-panel-glass="1"][data-gk-quick-launch="1"] input[data-gk-sp-search-input="1"]:focus {
  border-color: color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 56%, rgba(15, 23, 42, 0.08)) !important;
  box-shadow:
    inset 0 1px 0 #FFFFFF,
    0 0 0 2.5px color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 18%, transparent),
    0 8px 22px -10px color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 34%, transparent) !important;
}
html[data-gk-theme] [data-side-panel-body][data-gk-side-panel-glass="1"][data-gk-quick-launch="1"] [data-gk-sp-search="1"] svg {
  color: var(--gk-role-primary, #38BDF8) !important;
  transition: filter 0.18s ease, color 0.18s ease !important;
}
html[data-gk-theme] [data-side-panel-body][data-gk-side-panel-glass="1"][data-gk-quick-launch="1"] [data-gk-sp-search="1"]:focus-within svg {
  filter: drop-shadow(0 0 6px var(--gk-role-glow, rgba(56, 189, 248, 0.45))) !important;
}
html[data-gk-theme] [data-side-panel-body][data-gk-side-panel-glass="1"][data-gk-quick-launch="1"] [data-gk-sp-search="1"] input {
  background: transparent !important;
  box-shadow: none !important;
}

/* 10.1b 快捷入口列表项：圆角图标徽章 + 悬停左侧 3px 流光竖条 + 柔光渐变底 + 轻微右移 */
html[data-gk-theme] [data-side-panel-body][data-gk-side-panel-glass="1"][data-gk-quick-launch="1"] :is([data-gk-sp-item="1"], [role="menuitem"], [role="option"], [data-radix-collection-item], .gk-unified-hive-entry) {
  z-index: 1;
  border-radius: 11px !important;
  border: 1px solid transparent !important;
  transition: background 0.16s ease, border-color 0.16s ease, color 0.16s ease, transform 0.18s var(--gk-ease-spring), box-shadow 0.2s ease !important;
}
html[data-gk-theme] [data-side-panel-body][data-gk-side-panel-glass="1"][data-gk-quick-launch="1"] :is([data-gk-sp-item="1"], [role="menuitem"], [role="option"], [data-radix-collection-item], .gk-unified-hive-entry):not(.absolute):not(.fixed):not(.sticky):not([style*="position"]) {
  position: relative;
}
html[data-gk-theme] [data-side-panel-body][data-gk-side-panel-glass="1"][data-gk-quick-launch="1"] :is([data-gk-sp-item="1"], [role="menuitem"], [role="option"], [data-radix-collection-item]) svg:first-of-type {
  color: var(--gk-role-primary, #38BDF8) !important;
  background: color-mix(in srgb, var(--gk-role-primary, #38BDF8) 13%, transparent) !important;
  border: 1px solid color-mix(in srgb, var(--gk-role-primary, #38BDF8) 24%, transparent) !important;
  border-radius: 8px !important;
  padding: 4px !important;
  width: 24px !important;
  height: 24px !important;
  box-sizing: border-box !important;
  flex-shrink: 0 !important;
  transition: background-color 0.16s ease, border-color 0.16s ease, filter 0.16s ease !important;
}
html[data-gk-theme][data-gk-scheme="light"] [data-side-panel-body][data-gk-side-panel-glass="1"][data-gk-quick-launch="1"] :is([data-gk-sp-item="1"], [role="menuitem"], [role="option"], [data-radix-collection-item]) svg:first-of-type {
  background: linear-gradient(145deg, rgba(255, 255, 255, 0.96), color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 10%, #F8FAFC)) !important;
  border-color: color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 22%, rgba(15, 23, 42, 0.08)) !important;
  box-shadow: inset 0 1px 0 #FFFFFF, 0 2px 6px -3px color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 24%, transparent) !important;
}
html[data-gk-theme] [data-side-panel-body][data-gk-side-panel-glass="1"][data-gk-quick-launch="1"] :is([data-gk-sp-item="1"], [role="menuitem"], [role="option"], [data-radix-collection-item], .gk-unified-hive-entry):is(:hover, [data-highlighted], :focus-visible) {
  transform: translateX(3px) !important;
}
html[data-gk-theme][data-gk-scheme="dark"] [data-side-panel-body][data-gk-side-panel-glass="1"][data-gk-quick-launch="1"] :is([data-gk-sp-item="1"], [role="menuitem"], [role="option"], [data-radix-collection-item], .gk-unified-hive-entry):is(:hover, [data-highlighted], :focus-visible) {
  background: linear-gradient(96deg, color-mix(in srgb, var(--gk-role-primary, #38BDF8) 18%, rgba(28, 34, 62, 0.52)) 0%, color-mix(in srgb, var(--gk-role-accent2, #A855F7) 10%, rgba(20, 24, 46, 0.34)) 66%, transparent 100%) !important;
  border-color: color-mix(in srgb, var(--gk-role-primary, #38BDF8) 34%, rgba(255, 255, 255, 0.10)) !important;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.12), 0 8px 20px -12px var(--gk-role-glow, rgba(56, 189, 248, 0.36)) !important;
}
html[data-gk-theme][data-gk-scheme="light"] [data-side-panel-body][data-gk-side-panel-glass="1"][data-gk-quick-launch="1"] :is([data-gk-sp-item="1"], [role="menuitem"], [role="option"], [data-radix-collection-item], .gk-unified-hive-entry):is(:hover, [data-highlighted], :focus-visible) {
  background: linear-gradient(96deg, color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 10%, rgba(255, 255, 255, 0.96)) 0%, color-mix(in srgb, var(--gk-role-accent2, #8B5CF6) 6%, rgba(248, 251, 255, 0.92)) 72%, rgba(255, 255, 255, 0.86) 100%) !important;
  border-color: color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 32%, rgba(15, 23, 42, 0.08)) !important;
  box-shadow: inset 0 1px 0 #FFFFFF, 0 6px 16px -10px color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 34%, transparent), 0 1px 3px rgba(15, 23, 42, 0.05) !important;
}
html[data-gk-theme] [data-side-panel-body][data-gk-side-panel-glass="1"][data-gk-quick-launch="1"] :is([data-gk-sp-item="1"], [role="menuitem"], [role="option"], [data-radix-collection-item], .gk-unified-hive-entry):is(:hover, [data-highlighted], :focus-visible)::before {
  content: "";
  position: absolute;
  left: 2px;
  top: 18%;
  bottom: 18%;
  width: 3px;
  border-radius: 999px;
  background: var(--gk-role-gradient, linear-gradient(180deg, #38BDF8, #A855F7));
  box-shadow: 0 0 9px var(--gk-role-glow, rgba(56, 189, 248, 0.55));
  pointer-events: none;
}
html[data-gk-theme] [data-side-panel-body][data-gk-side-panel-glass="1"][data-gk-quick-launch="1"] :is([data-gk-sp-item="1"], [role="menuitem"], [role="option"], [data-radix-collection-item]):is(:hover, [data-highlighted], :focus-visible) svg:first-of-type {
  filter: drop-shadow(0 0 5px var(--gk-role-glow, rgba(56, 189, 248, 0.45))) !important;
  border-color: color-mix(in srgb, var(--gk-role-primary, #38BDF8) 46%, transparent) !important;
}

/* 10.1c 注入的 .gk-unified-hive-entry 专属星辉微光描边（右侧快捷面板 & 猫窝总览共享高定质感） */
html[data-gk-theme][data-gk-scheme="dark"] :is([data-side-panel-body], [data-testid="overview-panel"]) .gk-unified-hive-entry {
  background: linear-gradient(102deg, color-mix(in srgb, var(--gk-role-primary, #38BDF8) 15%, rgba(24, 28, 52, 0.78)) 0%, color-mix(in srgb, var(--gk-role-accent2, #A855F7) 10%, rgba(20, 24, 46, 0.66)) 65%, rgba(24, 28, 52, 0.56) 100%) !important;
  border: 1px solid color-mix(in srgb, var(--gk-role-primary, #38BDF8) 44%, rgba(255, 255, 255, 0.14)) !important;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.14), 0 8px 20px -12px var(--gk-role-glow, rgba(56, 189, 248, 0.40)) !important;
}
html[data-gk-theme][data-gk-scheme="light"] :is([data-side-panel-body], [data-testid="overview-panel"]) .gk-unified-hive-entry {
  background: linear-gradient(102deg, rgba(255, 255, 255, 0.96) 0%, color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 8%, #FFFFFF) 58%, color-mix(in srgb, var(--gk-role-accent2, #8B5CF6) 6%, #FFFFFF) 100%) !important;
  border: 1px solid color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 34%, rgba(15, 23, 42, 0.08)) !important;
  box-shadow: inset 0 1px 0 #FFFFFF, 0 6px 16px -10px color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 32%, transparent), 0 1px 3px rgba(15, 23, 42, 0.05) !important;
}
html[data-gk-theme] :is([data-side-panel-body], [data-testid="overview-panel"]) .gk-unified-hive-entry .gk-uh-icon {
  width: 24px !important;
  height: 24px !important;
  padding: 3px !important;
  border-radius: 8px !important;
  box-sizing: border-box !important;
  background: color-mix(in srgb, var(--gk-role-primary, #38BDF8) 14%, transparent) !important;
  border: 1px solid color-mix(in srgb, var(--gk-role-primary, #38BDF8) 28%, transparent) !important;
}

/* --- 10.2 「⋮ 会话三点菜单」及通用浮动下拉菜单（[role="menu"] / [role="listbox"]） --- */
html[data-gk-theme] :is([role="menu"], [role="listbox"]):not(#\${CTX_MENU_ID}):not(#\${MINI_BAR_ID}):not(#gemineko-model-selector-pop):not(.monaco-editor [role="listbox"]) {
  border-radius: var(--nux-radius-lg, 14px) !important;
}
html[data-gk-theme] :is([role="menu"], [role="listbox"]):not(#\${CTX_MENU_ID}):not(#\${MINI_BAR_ID}):not(#gemineko-model-selector-pop):not(.monaco-editor [role="listbox"]):not(.absolute):not(.fixed):not(.sticky):not([style*="position"]) {
  position: relative;
}
html[data-gk-theme][data-gk-scheme="dark"] :is([role="menu"], [role="listbox"]):not(#\${CTX_MENU_ID}):not(#\${MINI_BAR_ID}):not(#gemineko-model-selector-pop):not(.monaco-editor [role="listbox"]) {
  background: linear-gradient(172deg, color-mix(in srgb, var(--gk-popover-bg, #15192e) 94%, var(--gk-role-primary, #38BDF8) 6%) 0%, color-mix(in srgb, var(--gk-popover-bg, #111426) 96%, #090b16 4%) 100%) !important;
  border: 1px solid color-mix(in srgb, var(--gk-role-primary, #38BDF8) 34%, rgba(255, 255, 255, 0.14)) !important;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.16), 0 18px 44px -12px rgba(3, 5, 16, 0.72), 0 0 24px -12px var(--gk-role-glow, rgba(56, 189, 248, 0.36)) !important;
  backdrop-filter: blur(20px) saturate(148%) !important;
}
html[data-gk-theme][data-gk-scheme="light"] :is([role="menu"], [role="listbox"]):not(#\${CTX_MENU_ID}):not(#\${MINI_BAR_ID}):not(#gemineko-model-selector-pop):not(.monaco-editor [role="listbox"]) {
  background: linear-gradient(176deg, rgba(255, 255, 255, 0.97) 0%, rgba(249, 252, 255, 0.94) 100%) !important;
  border: 1px solid color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 24%, rgba(15, 23, 42, 0.10)) !important;
  box-shadow: inset 0 1.5px 0 #FFFFFF, 0 16px 38px -12px rgba(30, 58, 138, 0.16), 0 4px 12px -4px rgba(15, 23, 42, 0.06) !important;
  backdrop-filter: blur(18px) saturate(155%) !important;
}
html[data-gk-theme]:not([data-gk-intensity="minimal"]):not([data-gk-focus="1"]) :is([role="menu"], [role="listbox"]):not(#\${CTX_MENU_ID}):not(#\${MINI_BAR_ID}):not(#gemineko-model-selector-pop):not(.monaco-editor [role="listbox"])::before {
  content: "";
  position: absolute;
  left: 12px;
  right: 12px;
  top: 0;
  height: 2px;
  border-radius: 999px;
  pointer-events: none;
  z-index: 2;
  background: linear-gradient(90deg, transparent 0%, var(--gk-role-primary, #38BDF8) 18%, var(--gk-role-accent2, #A855F7) 52%, var(--gk-role-accent3, #EC4899) 82%, transparent 100%);
  box-shadow: 0 0 10px var(--gk-role-glow, rgba(56, 189, 248, 0.45));
  opacity: 0.94;
}
html[data-gk-theme] :is([role="menu"], [role="listbox"]):not(#\${CTX_MENU_ID}):not(#\${MINI_BAR_ID}):not(#gemineko-model-selector-pop):not(.monaco-editor [role="listbox"]) :is([role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"], [role="option"]) {
  border-radius: 9px !important;
  transition: background 0.14s ease, color 0.14s ease, box-shadow 0.16s ease !important;
}
html[data-gk-theme] :is([role="menu"], [role="listbox"]):not(#\${CTX_MENU_ID}):not(#\${MINI_BAR_ID}):not(#gemineko-model-selector-pop):not(.monaco-editor [role="listbox"]) :is([role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"], [role="option"]):not(.absolute):not(.fixed):not(.sticky):not([style*="position"]) {
  position: relative;
}
html[data-gk-theme][data-gk-scheme="dark"] :is([role="menu"], [role="listbox"]):not(#\${CTX_MENU_ID}):not(#\${MINI_BAR_ID}):not(#gemineko-model-selector-pop):not(.monaco-editor [role="listbox"]) :is([role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"], [role="option"]):is(:hover, [data-highlighted], [data-active="true"], [aria-selected="true"], :focus-visible) {
  background: linear-gradient(96deg, color-mix(in srgb, var(--gk-role-primary, #38BDF8) 26%, rgba(28, 34, 64, 0.68)) 0%, color-mix(in srgb, var(--gk-role-accent2, #A855F7) 16%, rgba(24, 29, 54, 0.48)) 72%, color-mix(in srgb, var(--gk-role-primary, #38BDF8) 6%, transparent) 100%) !important;
  color: #F8FAFC !important;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.14), 0 6px 16px -10px var(--gk-role-glow, rgba(56, 189, 248, 0.45)) !important;
}
html[data-gk-theme][data-gk-scheme="light"] :is([role="menu"], [role="listbox"]):not(#\${CTX_MENU_ID}):not(#\${MINI_BAR_ID}):not(#gemineko-model-selector-pop):not(.monaco-editor [role="listbox"]) :is([role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"], [role="option"]):is(:hover, [data-highlighted], [data-active="true"], [aria-selected="true"], :focus-visible) {
  background: linear-gradient(96deg, color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 13%, rgba(255, 255, 255, 0.98)) 0%, color-mix(in srgb, var(--gk-role-accent2, #8B5CF6) 8%, rgba(248, 251, 255, 0.96)) 76%, rgba(255, 255, 255, 0.94) 100%) !important;
  color: #0F172A !important;
  box-shadow: inset 0 1px 0 #FFFFFF, 0 3px 12px -6px color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 30%, transparent) !important;
}
html[data-gk-theme] :is([role="menu"], [role="listbox"]):not(#\${CTX_MENU_ID}):not(#\${MINI_BAR_ID}):not(#gemineko-model-selector-pop):not(.monaco-editor [role="listbox"]) :is([role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"], [role="option"]):is(:hover, [data-highlighted], [data-active="true"], [aria-selected="true"], :focus-visible)::before {
  content: "";
  position: absolute;
  left: 2px;
  top: 18%;
  bottom: 18%;
  width: 2.5px;
  border-radius: 999px;
  background: linear-gradient(180deg, var(--gk-role-primary, #38BDF8), var(--gk-role-accent2, #A855F7));
  box-shadow: 0 0 8px var(--gk-role-glow, rgba(56, 189, 248, 0.52));
  pointer-events: none;
}
html[data-gk-theme] :is([role="menu"], [role="listbox"]):not(#\${CTX_MENU_ID}):not(#\${MINI_BAR_ID}):not(#gemineko-model-selector-pop):not(.monaco-editor [role="listbox"]) :is([role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"], [role="option"]):is(:hover, [data-highlighted], [data-active="true"], [aria-selected="true"], :focus-visible) svg {
  color: var(--gk-role-primary, #38BDF8) !important;
  filter: drop-shadow(0 0 5px var(--gk-role-glow, rgba(56, 189, 248, 0.45))) !important;
}
html[data-gk-theme] :is([role="menu"], [role="listbox"]):not(#\${CTX_MENU_ID}):not(#\${MINI_BAR_ID}):not(.monaco-editor [role="listbox"]) [role="separator"] {
  height: 1px !important;
  border: 0 !important;
  margin: 5px 8px !important;
  background: linear-gradient(90deg, transparent 0%, color-mix(in srgb, var(--gk-role-primary, #38BDF8) 36%, var(--border)) 28%, color-mix(in srgb, var(--gk-role-accent2, #A855F7) 30%, var(--border)) 72%, transparent 100%) !important;
}
html[data-gk-theme][data-gk-scheme="light"] :is([role="menu"], [role="listbox"]):not(#\${CTX_MENU_ID}):not(#\${MINI_BAR_ID}):not(.monaco-editor [role="listbox"]) [role="separator"] {
  background: linear-gradient(90deg, transparent 0%, color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 24%, rgba(15, 23, 42, 0.12)) 28%, color-mix(in srgb, var(--gk-role-accent2, #8B5CF6) 20%, rgba(15, 23, 42, 0.10)) 72%, transparent 100%) !important;
}

/* --- 10.3 顶部「分屏标签栏（Tab Bar）」与顶栏操作图标（严格排除左侧边栏） --- */
html[data-gk-theme] :is([role="tab"], [data-gk-pane-tab]):not(aside.bg-sidebar *):not(#\${MINI_BAR_ID} *):not(#\${HOME_STAGE_ID} *) {
  border-radius: 9px !important;
  transition: background 0.16s ease, border-color 0.16s ease, color 0.16s ease, box-shadow 0.18s ease !important;
}
html[data-gk-theme] :is([role="tab"], [data-gk-pane-tab]):not(aside.bg-sidebar *):not(#\${MINI_BAR_ID} *):not(#\${HOME_STAGE_ID} *):not(.absolute):not(.fixed):not(.sticky):not([style*="position"]) {
  position: relative;
}
html[data-gk-theme][data-gk-scheme="dark"] :is([role="tab"][aria-selected="true"], [role="tab"][data-state="active"], [role="tab"][data-active="true"], [data-gk-pane-tab="active"]):not(aside.bg-sidebar *):not(#\${MINI_BAR_ID} *):not(#\${HOME_STAGE_ID} *) {
  background: linear-gradient(135deg, color-mix(in srgb, var(--gk-role-primary, #38BDF8) 22%, rgba(28, 34, 62, 0.88)) 0%, color-mix(in srgb, var(--gk-role-accent2, #A855F7) 14%, rgba(20, 24, 46, 0.84)) 100%) !important;
  border: 1px solid color-mix(in srgb, var(--gk-role-primary, #38BDF8) 44%, rgba(255, 255, 255, 0.14)) !important;
  color: #F8FAFC !important;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.16), 0 6px 18px -10px var(--gk-role-glow, rgba(56, 189, 248, 0.45)) !important;
}
html[data-gk-theme][data-gk-scheme="light"] :is([role="tab"][aria-selected="true"], [role="tab"][data-state="active"], [role="tab"][data-active="true"], [data-gk-pane-tab="active"]):not(aside.bg-sidebar *):not(#\${MINI_BAR_ID} *):not(#\${HOME_STAGE_ID} *) {
  background: linear-gradient(135deg, rgba(255, 255, 255, 0.98) 0%, color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 8%, #FFFFFF) 100%) !important;
  border: 1px solid color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 32%, rgba(15, 23, 42, 0.10)) !important;
  color: #0F172A !important;
  box-shadow: inset 0 1px 0 #FFFFFF, 0 4px 14px -8px color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 36%, transparent), 0 1px 3px rgba(15, 23, 42, 0.05) !important;
}
html[data-gk-theme]:not([data-gk-intensity="minimal"]) :is([role="tab"][aria-selected="true"], [role="tab"][data-state="active"], [role="tab"][data-active="true"], [data-gk-pane-tab="active"]):not(aside.bg-sidebar *):not(#\${MINI_BAR_ID} *):not(#\${HOME_STAGE_ID} *)::after {
  content: "";
  position: absolute;
  left: 10px;
  right: 10px;
  bottom: -1px;
  height: 2px;
  border-radius: 999px;
  background: var(--gk-role-gradient, linear-gradient(90deg, #38BDF8, #A855F7, #EC4899));
  box-shadow: 0 0 8px var(--gk-role-glow, rgba(56, 189, 248, 0.52));
  pointer-events: none;
}
html[data-gk-theme][data-gk-scheme="dark"] :is([role="tab"]:not([aria-selected="true"]):not([data-state="active"]):not([data-active="true"]), [data-gk-pane-tab="idle"]):not(aside.bg-sidebar *):hover {
  background: color-mix(in srgb, var(--gk-role-primary, #38BDF8) 12%, rgba(255, 255, 255, 0.05)) !important;
}
html[data-gk-theme][data-gk-scheme="light"] :is([role="tab"]:not([aria-selected="true"]):not([data-state="active"]):not([data-active="true"]), [data-gk-pane-tab="idle"]):not(aside.bg-sidebar *):hover {
  background: color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 8%, rgba(255, 255, 255, 0.90)) !important;
}

/* 顶栏操作图标按钮（⋮ / ❖ / +）统一圆角微光悬停态 + 总览展开持久激活态 */
html[data-gk-theme] :is([data-testid="pane-titlebar-toolbar"] button, [data-testid="pane-titlebar-toolbar"] [role="button"], [data-gk-pane-action-btn="1"]):not([role="tab"]):not([data-gk-pane-tab]) {
  border-radius: 8px !important;
  border: 1px solid transparent !important;
  transition: background 0.16s ease, border-color 0.16s ease, color 0.16s ease, box-shadow 0.18s ease, transform 0.16s var(--gk-ease-spring) !important;
}
html[data-gk-theme][data-gk-scheme="dark"] :is([data-testid="pane-titlebar-toolbar"] button, [data-testid="pane-titlebar-toolbar"] [role="button"], [data-gk-pane-action-btn="1"]):not([role="tab"]):not([data-gk-pane-tab]):is(:hover, :focus-visible) {
  background: color-mix(in srgb, var(--gk-role-primary, #38BDF8) 16%, rgba(255, 255, 255, 0.06)) !important;
  border-color: color-mix(in srgb, var(--gk-role-primary, #38BDF8) 34%, rgba(255, 255, 255, 0.12)) !important;
  color: var(--gk-role-primary, #38BDF8) !important;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.12), 0 0 12px -4px var(--gk-role-glow, rgba(56, 189, 248, 0.45)) !important;
}
html[data-gk-theme][data-gk-scheme="light"] :is([data-testid="pane-titlebar-toolbar"] button, [data-testid="pane-titlebar-toolbar"] [role="button"], [data-gk-pane-action-btn="1"]):not([role="tab"]):not([data-gk-pane-tab]):is(:hover, :focus-visible) {
  background: color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 10%, rgba(255, 255, 255, 0.94)) !important;
  border-color: color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 28%, rgba(15, 23, 42, 0.08)) !important;
  color: var(--gk-role-primary, #0EA5E9) !important;
  box-shadow: inset 0 1px 0 #FFFFFF, 0 3px 10px -5px color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 32%, transparent) !important;
}
html[data-gk-theme][data-gk-scheme="dark"] [data-gk-overview-toggle-active="1"],
html[data-gk-theme][data-gk-scheme="dark"][data-gk-overview-open="1"] [data-testid="pane-titlebar-toolbar"] :is([data-testid*="overview" i], [aria-label*="Overview" i], [aria-label*="总览"], [title*="Overview" i], [title*="总览"], [aria-pressed="true"]):not([aria-haspopup="menu"]) {
  background: linear-gradient(135deg, color-mix(in srgb, var(--gk-role-primary, #38BDF8) 26%, rgba(28, 34, 64, 0.86)), color-mix(in srgb, var(--gk-role-accent2, #A855F7) 18%, rgba(20, 24, 46, 0.82))) !important;
  border-color: color-mix(in srgb, var(--gk-role-primary, #38BDF8) 54%, rgba(255, 255, 255, 0.18)) !important;
  color: var(--gk-role-primary, #38BDF8) !important;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.20), 0 0 14px -3px var(--gk-role-glow, rgba(56, 189, 248, 0.55)) !important;
}
html[data-gk-theme][data-gk-scheme="light"] [data-gk-overview-toggle-active="1"],
html[data-gk-theme][data-gk-scheme="light"][data-gk-overview-open="1"] [data-testid="pane-titlebar-toolbar"] :is([data-testid*="overview" i], [aria-label*="Overview" i], [aria-label*="总览"], [title*="Overview" i], [title*="总览"], [aria-pressed="true"]):not([aria-haspopup="menu"]) {
  background: linear-gradient(135deg, color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 14%, #FFFFFF), color-mix(in srgb, var(--gk-role-accent2, #8B5CF6) 9%, #FFFFFF)) !important;
  border-color: color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 42%, rgba(15, 23, 42, 0.08)) !important;
  color: var(--gk-role-primary, #0EA5E9) !important;
  box-shadow: inset 0 1px 0 #FFFFFF, 0 4px 14px -6px color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 40%, transparent) !important;
}

/* --- 10.4 猫耳「猫窝总览（[data-testid="overview-panel"]）」精修与底端极光星徽收尾 --- */
html[data-gk-theme] [data-testid="overview-panel"] {
  border-radius: inherit;
}
html[data-gk-theme] [data-testid="overview-panel"]:not(.absolute):not(.fixed):not(.sticky):not([style*="position"]) {
  position: relative;
}
html[data-gk-theme][data-gk-scheme="dark"]:not([data-gk-intensity="minimal"]):not([data-gk-focus="1"]):not([data-gk-wallpaper="on"]) [data-testid="overview-panel"] {
  background-image:
    radial-gradient(88% 36% at 50% 98%, color-mix(in srgb, var(--gk-role-primary, #38BDF8) 18%, transparent) 0%, color-mix(in srgb, var(--gk-role-accent2, #A855F7) 9%, transparent) 46%, transparent 78%) !important;
  background-repeat: no-repeat !important;
}
html[data-gk-theme][data-gk-scheme="light"]:not([data-gk-intensity="minimal"]):not([data-gk-focus="1"]):not([data-gk-wallpaper="on"]) [data-testid="overview-panel"] {
  background-image:
    radial-gradient(86% 34% at 50% 98%, color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 8%, transparent) 0%, color-mix(in srgb, var(--gk-role-accent2, #8B5CF6) 5%, transparent) 48%, transparent 78%) !important;
  background-repeat: no-repeat !important;
}
html[data-gk-theme]:not([data-gk-intensity="minimal"]):not([data-gk-focus="1"]):not([data-gk-wallpaper="on"]) [data-testid="overview-panel"]::after {
  content: "";
  position: absolute;
  left: 50%;
  bottom: 24px;
  width: 108px;
  height: 108px;
  transform: translateX(-50%);
  pointer-events: none;
  z-index: 0;
  opacity: 0.095;
  background: linear-gradient(155deg, var(--gk-role-primary, #38BDF8), var(--gk-role-accent2, #A855F7) 60%, var(--gk-role-accent3, #EC4899));
  -webkit-mask-image: \${PLAN_B_STAR_CREST_MASK_URI};
  mask-image: \${PLAN_B_STAR_CREST_MASK_URI};
  -webkit-mask-repeat: no-repeat;
  mask-repeat: no-repeat;
  -webkit-mask-position: center;
  mask-position: center;
  -webkit-mask-size: contain;
  mask-size: contain;
}
html[data-gk-theme][data-gk-scheme="light"]:not([data-gk-intensity="minimal"]):not([data-gk-focus="1"]):not([data-gk-wallpaper="on"]) [data-testid="overview-panel"]::after {
  opacity: 0.068;
}
/* 统一原生行项与 .gk-unified-hive-entry 的图标盒 / 行高 / 缩进 / 悬停动效 */
html[data-gk-theme] [data-testid="overview-panel"] :is([data-testid^="overview-panel-row-"], [data-testid="side-question-row"], [data-testid="artifact-row"], [data-testid="subagent-node"], [data-gk-overview-item="1"], .gk-unified-hive-entry) {
  z-index: 1;
  min-height: 36px !important;
  padding: 6px 10px !important;
  gap: 9px !important;
  border-radius: 10px !important;
  transition: background 0.16s ease, border-color 0.16s ease, transform 0.16s var(--gk-ease-spring), box-shadow 0.18s ease !important;
}
html[data-gk-theme] [data-testid="overview-panel"] :is([data-testid^="overview-panel-row-"], [data-testid="side-question-row"], [data-testid="artifact-row"], [data-testid="subagent-node"], [data-gk-overview-item="1"], .gk-unified-hive-entry):not(.absolute):not(.fixed):not(.sticky):not([style*="position"]) {
  position: relative;
}
html[data-gk-theme] [data-testid="overview-panel"] :is([data-testid^="overview-panel-row-"], [data-testid="side-question-row"], [data-testid="artifact-row"], [data-testid="subagent-node"], [data-gk-overview-item="1"]) svg:first-of-type {
  width: 24px !important;
  height: 24px !important;
  padding: 4px !important;
  box-sizing: border-box !important;
  border-radius: 7px !important;
  flex-shrink: 0 !important;
  background: color-mix(in srgb, var(--gk-role-primary, #38BDF8) 12%, transparent) !important;
  border: 1px solid color-mix(in srgb, var(--gk-role-primary, #38BDF8) 22%, transparent) !important;
}
html[data-gk-theme][data-gk-scheme="light"] [data-testid="overview-panel"] :is([data-testid^="overview-panel-row-"], [data-testid="side-question-row"], [data-testid="artifact-row"], [data-testid="subagent-node"], [data-gk-overview-item="1"]) svg:first-of-type {
  background: linear-gradient(145deg, rgba(255, 255, 255, 0.96), color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 9%, #F8FAFC)) !important;
  border-color: color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 22%, rgba(15, 23, 42, 0.08)) !important;
}
html[data-gk-theme] [data-testid="overview-panel"] :is([data-testid^="overview-panel-row-"], [data-testid="side-question-row"], [data-testid="artifact-row"], [data-testid="subagent-node"], [data-gk-overview-item="1"], .gk-unified-hive-entry):hover {
  transform: translateX(2px) !important;
  box-shadow: inset 3px 0 0 var(--gk-role-primary, #38BDF8), 0 6px 16px -12px var(--gk-role-glow, rgba(56, 189, 248, 0.36)) !important;
}
html[data-gk-theme][data-gk-scheme="light"] [data-testid="overview-panel"] :is([data-testid^="overview-panel-row-"], [data-testid="side-question-row"], [data-testid="artifact-row"], [data-testid="subagent-node"], [data-gk-overview-item="1"]):hover {
  background: linear-gradient(94deg, color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 10%, rgba(255, 255, 255, 0.96)) 0%, color-mix(in srgb, var(--gk-role-accent2, #8B5CF6) 6%, rgba(248, 251, 255, 0.92)) 74%, rgba(255, 255, 255, 0.88) 100%) !important;
  box-shadow: inset 3px 0 0 var(--gk-role-primary, #0EA5E9), inset 0 1px 0 #FFFFFF, 0 4px 12px -8px color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 30%, transparent) !important;
}

/* --- 10.5 主对话区微控件（思考耗时小胶囊 / 文件链接实体胶囊 / 回复底栏操作图标钮） --- */
/* 10.5a 「Worked for Xm / 猫脑运转...」思考耗时折叠按钮：轻量化星徽玻璃小胶囊（优先于旧版透明复位，兼容思考卡插件槽位） */
html[data-gk-theme] [data-testid="conversation-view"] :is([data-testid="worked-for-collapsible"], [data-testid="tool-group-collapsible"]),
html[data-gk-theme]:not([data-gk-model-style="native"]):not([data-gk-thinking-card="crystal-vault"]):not([data-gk-thinking-card="terminal-log"]) [data-testid="conversation-view"] [data-testid="thinking-collapsible-trigger"] {
  border-radius: 999px !important;
  padding: 3px 11px !important;
  transition: background 0.16s ease, border-color 0.16s ease, box-shadow 0.18s ease, transform 0.16s var(--gk-ease-spring) !important;
}
html[data-gk-theme][data-gk-scheme="dark"] [data-testid="conversation-view"] :is([data-testid="worked-for-collapsible"], [data-testid="tool-group-collapsible"]),
html[data-gk-theme][data-gk-scheme="dark"]:not([data-gk-model-style="native"]):not([data-gk-thinking-card="crystal-vault"]):not([data-gk-thinking-card="terminal-log"]) [data-testid="conversation-view"] [data-testid="thinking-collapsible-trigger"] {
  background: linear-gradient(135deg, color-mix(in srgb, var(--gk-role-primary, #38BDF8) 14%, rgba(20, 24, 44, 0.78)), color-mix(in srgb, var(--gk-role-accent2, #A855F7) 8%, rgba(18, 22, 40, 0.70))) !important;
  border: 1px solid color-mix(in srgb, var(--gk-role-primary, #38BDF8) 28%, rgba(255, 255, 255, 0.11)) !important;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.10), 0 4px 12px -8px rgba(0, 0, 0, 0.52) !important;
}
html[data-gk-theme][data-gk-scheme="dark"] [data-testid="conversation-view"] :is([data-testid="worked-for-collapsible"], [data-testid="tool-group-collapsible"]):hover,
html[data-gk-theme][data-gk-scheme="dark"]:not([data-gk-model-style="native"]):not([data-gk-thinking-card="crystal-vault"]):not([data-gk-thinking-card="terminal-log"]) [data-testid="conversation-view"] [data-testid="thinking-collapsible-trigger"]:hover {
  background: linear-gradient(135deg, color-mix(in srgb, var(--gk-role-primary, #38BDF8) 22%, rgba(24, 30, 56, 0.88)), color-mix(in srgb, var(--gk-role-accent2, #A855F7) 14%, rgba(22, 26, 48, 0.82))) !important;
  border-color: color-mix(in srgb, var(--gk-role-primary, #38BDF8) 54%, rgba(255, 255, 255, 0.22)) !important;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.16), 0 6px 16px -8px var(--gk-role-glow, rgba(56, 189, 248, 0.45)) !important;
}
html[data-gk-theme][data-gk-scheme="light"] [data-testid="conversation-view"] :is([data-testid="worked-for-collapsible"], [data-testid="tool-group-collapsible"]),
html[data-gk-theme][data-gk-scheme="light"]:not([data-gk-model-style="native"]):not([data-gk-thinking-card="crystal-vault"]):not([data-gk-thinking-card="terminal-log"]) [data-testid="conversation-view"] [data-testid="thinking-collapsible-trigger"] {
  background: linear-gradient(135deg, rgba(255, 255, 255, 0.94) 0%, color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 6%, rgba(248, 251, 255, 0.90)) 100%) !important;
  border: 1px solid color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 24%, rgba(15, 23, 42, 0.10)) !important;
  box-shadow: inset 0 1px 0 #FFFFFF, 0 3px 10px -6px color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 28%, transparent) !important;
  color: #0F172A !important;
}
html[data-gk-theme][data-gk-scheme="light"] [data-testid="conversation-view"] :is([data-testid="worked-for-collapsible"], [data-testid="tool-group-collapsible"]):hover,
html[data-gk-theme][data-gk-scheme="light"]:not([data-gk-model-style="native"]):not([data-gk-thinking-card="crystal-vault"]):not([data-gk-thinking-card="terminal-log"]) [data-testid="conversation-view"] [data-testid="thinking-collapsible-trigger"]:hover {
  background: linear-gradient(135deg, #FFFFFF 0%, color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 11%, #F8FAFC) 100%) !important;
  border-color: color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 48%, rgba(15, 23, 42, 0.10)) !important;
  box-shadow: inset 0 1px 0 #FFFFFF, 0 5px 14px -6px color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 38%, transparent) !important;
}
html[data-gk-theme]:not([data-gk-intensity="minimal"]):not([data-gk-focus="1"]) [data-testid="conversation-view"] [data-testid="worked-for-collapsible"]::before {
  content: "✦";
  margin-right: 5px;
  font-size: 10px;
  line-height: 1;
  color: var(--gk-role-primary, #38BDF8);
  text-shadow: 0 0 7px var(--gk-role-glow, rgba(56, 189, 248, 0.5));
}

/* 10.5b 文件链接胶囊与行内实体引用：统一细腻玻璃描边与悬停微光 */
html[data-gk-theme] [data-testid="conversation-view"] :is([data-testid="entity-pill"], .inline-pill, [data-testid="step-plan-chip"], [data-testid="planner-response-text"] a[href^="file:"], [data-testid="agent-response"] a[href^="file:"], [data-gk-file-pill="1"]) {
  border-radius: 7px !important;
  transition: background 0.15s ease, border-color 0.16s ease, box-shadow 0.18s ease, transform 0.14s var(--gk-ease-spring) !important;
}
html[data-gk-theme][data-gk-scheme="dark"] [data-testid="conversation-view"] :is([data-testid="entity-pill"], .inline-pill, [data-testid="step-plan-chip"], [data-testid="planner-response-text"] a[href^="file:"], [data-testid="agent-response"] a[href^="file:"], [data-gk-file-pill="1"]) {
  background: linear-gradient(135deg, color-mix(in srgb, var(--gk-role-primary, #38BDF8) 12%, rgba(24, 29, 52, 0.80)), color-mix(in srgb, var(--gk-role-accent2, #A855F7) 7%, rgba(20, 24, 44, 0.76))) !important;
  border: 1px solid color-mix(in srgb, var(--gk-role-primary, #38BDF8) 28%, rgba(255, 255, 255, 0.12)) !important;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.10) !important;
}
html[data-gk-theme][data-gk-scheme="dark"] [data-testid="conversation-view"] :is([data-testid="entity-pill"], .inline-pill, [data-testid="step-plan-chip"], [data-testid="planner-response-text"] a[href^="file:"], [data-testid="agent-response"] a[href^="file:"], [data-gk-file-pill="1"]):hover {
  background: linear-gradient(135deg, color-mix(in srgb, var(--gk-role-primary, #38BDF8) 20%, rgba(28, 34, 64, 0.90)), color-mix(in srgb, var(--gk-role-accent2, #A855F7) 12%, rgba(24, 28, 52, 0.86))) !important;
  border-color: color-mix(in srgb, var(--gk-role-primary, #38BDF8) 54%, rgba(255, 255, 255, 0.22)) !important;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.16), 0 4px 14px -6px var(--gk-role-glow, rgba(56, 189, 248, 0.45)) !important;
}
html[data-gk-theme][data-gk-scheme="light"] [data-testid="conversation-view"] :is([data-testid="entity-pill"], .inline-pill, [data-testid="step-plan-chip"], [data-testid="planner-response-text"] a[href^="file:"], [data-testid="agent-response"] a[href^="file:"], [data-gk-file-pill="1"]) {
  background: linear-gradient(135deg, rgba(255, 255, 255, 0.96) 0%, color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 6%, #F8FAFC) 100%) !important;
  border: 1px solid color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 24%, rgba(15, 23, 42, 0.10)) !important;
  box-shadow: inset 0 1px 0 #FFFFFF, 0 2px 6px -3px rgba(15, 23, 42, 0.06) !important;
}
html[data-gk-theme][data-gk-scheme="light"] [data-testid="conversation-view"] :is([data-testid="entity-pill"], .inline-pill, [data-testid="step-plan-chip"], [data-testid="planner-response-text"] a[href^="file:"], [data-testid="agent-response"] a[href^="file:"], [data-gk-file-pill="1"]):hover {
  background: linear-gradient(135deg, #FFFFFF 0%, color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 12%, #F8FAFC) 100%) !important;
  border-color: color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 48%, rgba(15, 23, 42, 0.12)) !important;
  box-shadow: inset 0 1px 0 #FFFFFF, 0 4px 12px -5px color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 34%, transparent) !important;
}
/* 主窗口 /swarm 指令芯片 & 斜杠补全项高定星穹紫蓝胶囊 + 原生像素蜜蜂无损换装猫娘微徽标 */
html[data-gk-theme] [data-gk-swarm-bee-hidden="1"] {
  display: none !important;
}
html[data-gk-theme] img.gk-swarm-chip-neko,
html[data-gk-theme] img[data-gk-swarm-bee-swapped="1"] {
  width: 16px !important;
  height: 16px !important;
  min-width: 16px !important;
  min-height: 16px !important;
  border-radius: 4px !important;
  object-fit: contain !important;
  display: inline-block !important;
  vertical-align: -3px !important;
  filter: drop-shadow(0 0 4px color-mix(in srgb, var(--gk-role-primary, #8B5CF6) 52%, transparent)) !important;
  flex-shrink: 0 !important;
}
html[data-gk-theme] [data-gk-swarm-chip="1"] {
  display: inline-flex !important;
  align-items: center !important;
  gap: 5px !important;
  padding: 1px 8px 1px 5px !important;
  border-radius: 999px !important;
  font-weight: 700 !important;
  letter-spacing: 0.01em !important;
  transition: background 0.16s ease, border-color 0.16s ease, box-shadow 0.16s ease !important;
}
html[data-gk-theme][data-gk-scheme="dark"] [data-gk-swarm-chip="1"] {
  background: linear-gradient(135deg, color-mix(in srgb, var(--gk-role-primary, #8B5CF6) 34%, rgba(28, 34, 66, 0.90)), color-mix(in srgb, var(--gk-role-accent2, #38BDF8) 22%, rgba(22, 28, 56, 0.86))) !important;
  border: 1px solid color-mix(in srgb, var(--gk-role-primary, #A78BFA) 52%, rgba(255, 255, 255, 0.18)) !important;
  color: #F5F3FF !important;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.20), 0 3px 10px -4px color-mix(in srgb, var(--gk-role-primary, #8B5CF6) 55%, transparent) !important;
}
html[data-gk-theme][data-gk-scheme="light"] [data-gk-swarm-chip="1"] {
  background: linear-gradient(135deg, color-mix(in srgb, var(--gk-role-primary, #6366F1) 14%, #FFFFFF), color-mix(in srgb, var(--gk-role-accent2, #38BDF8) 12%, #FFFFFF)) !important;
  border: 1px solid color-mix(in srgb, var(--gk-role-primary, #6366F1) 34%, rgba(15, 23, 42, 0.08)) !important;
  color: color-mix(in srgb, var(--gk-role-primary, #4F46E5) 86%, #0F172A 14%) !important;
  box-shadow: inset 0 1px 0 #FFFFFF, 0 2px 8px -4px color-mix(in srgb, var(--gk-role-primary, #6366F1) 34%, transparent) !important;
}
html[data-gk-theme] [data-gk-swarm-slash-row="1"] {
  position: relative !important;
  border-radius: 9px !important;
}
html[data-gk-theme][data-gk-scheme="dark"] [data-gk-swarm-slash-row="1"] {
  background: linear-gradient(96deg, color-mix(in srgb, var(--gk-role-primary, #8B5CF6) 20%, rgba(26, 32, 60, 0.72)), color-mix(in srgb, var(--gk-role-accent2, #38BDF8) 10%, rgba(20, 26, 48, 0.45))) !important;
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--gk-role-primary, #A78BFA) 32%, transparent) !important;
}
html[data-gk-theme][data-gk-scheme="light"] [data-gk-swarm-slash-row="1"] {
  background: linear-gradient(96deg, color-mix(in srgb, var(--gk-role-primary, #6366F1) 11%, rgba(255, 255, 255, 0.90)), color-mix(in srgb, var(--gk-role-accent2, #38BDF8) 8%, rgba(255, 255, 255, 0.80))) !important;
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--gk-role-primary, #6366F1) 24%, transparent) !important;
}
html[data-gk-theme] [data-gk-swarm-slash-row="1"]::before {
  content: "";
  position: absolute;
  left: 3px;
  top: 20%;
  bottom: 20%;
  width: 2.5px;
  border-radius: 999px;
  background: var(--gk-role-gradient, linear-gradient(180deg, #38BDF8, #8B5CF6, #EC4899));
  pointer-events: none;
}

/* 10.5c 回复底部操作栏（复制 / 赞 / 踩图标钮 & 时间标签） */
html[data-gk-theme] [data-testid="conversation-view"] :is(
  [data-gk-msg-action-btn="1"],
  button[aria-label*="Copy" i],
  button[aria-label*="复制"],
  button[aria-label*="Good" i],
  button[aria-label*="Bad" i],
  button[aria-label*="Thumb" i],
  button[aria-label*="Feedback" i],
  button[aria-label*="赞"],
  button[aria-label*="踩"],
  button[data-testid*="copy" i],
  button[data-testid*="thumb" i],
  button[data-testid*="feedback" i],
  button[data-testid*="upvote" i],
  button[data-testid*="downvote" i]
):not(.gk-code-fold-btn):not([id="antigravity.agentSidePanelInputBox"] *):not(.monaco-editor *) {
  border-radius: 8px !important;
  transition: background 0.15s ease, border-color 0.16s ease, color 0.15s ease, box-shadow 0.18s ease, transform 0.15s var(--gk-ease-spring) !important;
}
html[data-gk-theme][data-gk-scheme="dark"] [data-testid="conversation-view"] :is(
  [data-gk-msg-action-btn="1"],
  button[aria-label*="Copy" i],
  button[aria-label*="复制"],
  button[aria-label*="Good" i],
  button[aria-label*="Bad" i],
  button[aria-label*="Thumb" i],
  button[aria-label*="Feedback" i],
  button[aria-label*="赞"],
  button[aria-label*="踩"],
  button[data-testid*="copy" i],
  button[data-testid*="thumb" i],
  button[data-testid*="feedback" i],
  button[data-testid*="upvote" i],
  button[data-testid*="downvote" i]
):not(.gk-code-fold-btn):not([id="antigravity.agentSidePanelInputBox"] *):not(.monaco-editor *) {
  background: rgba(255, 255, 255, 0.04) !important;
  border: 1px solid color-mix(in srgb, var(--gk-role-primary, #38BDF8) 16%, rgba(255, 255, 255, 0.08)) !important;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.06) !important;
}
html[data-gk-theme][data-gk-scheme="dark"] [data-testid="conversation-view"] :is(
  [data-gk-msg-action-btn="1"],
  button[aria-label*="Copy" i],
  button[aria-label*="复制"],
  button[aria-label*="Good" i],
  button[aria-label*="Bad" i],
  button[aria-label*="Thumb" i],
  button[aria-label*="Feedback" i],
  button[aria-label*="赞"],
  button[aria-label*="踩"],
  button[data-testid*="copy" i],
  button[data-testid*="thumb" i],
  button[data-testid*="feedback" i],
  button[data-testid*="upvote" i],
  button[data-testid*="downvote" i]
):not(.gk-code-fold-btn):not([id="antigravity.agentSidePanelInputBox"] *):not(.monaco-editor *):is(:hover, [aria-pressed="true"], [data-active="true"]) {
  background: color-mix(in srgb, var(--gk-role-primary, #38BDF8) 18%, rgba(28, 34, 62, 0.80)) !important;
  border-color: color-mix(in srgb, var(--gk-role-primary, #38BDF8) 46%, rgba(255, 255, 255, 0.16)) !important;
  color: var(--gk-role-primary, #38BDF8) !important;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.16), 0 4px 12px -4px var(--gk-role-glow, rgba(56, 189, 248, 0.45)) !important;
  transform: translateY(-1px) !important;
}
html[data-gk-theme][data-gk-scheme="light"] [data-testid="conversation-view"] :is(
  [data-gk-msg-action-btn="1"],
  button[aria-label*="Copy" i],
  button[aria-label*="复制"],
  button[aria-label*="Good" i],
  button[aria-label*="Bad" i],
  button[aria-label*="Thumb" i],
  button[aria-label*="Feedback" i],
  button[aria-label*="赞"],
  button[aria-label*="踩"],
  button[data-testid*="copy" i],
  button[data-testid*="thumb" i],
  button[data-testid*="feedback" i],
  button[data-testid*="upvote" i],
  button[data-testid*="downvote" i]
):not(.gk-code-fold-btn):not([id="antigravity.agentSidePanelInputBox"] *):not(.monaco-editor *) {
  background: rgba(255, 255, 255, 0.88) !important;
  border: 1px solid rgba(15, 23, 42, 0.09) !important;
  box-shadow: inset 0 1px 0 #FFFFFF, 0 1px 3px rgba(15, 23, 42, 0.04) !important;
}
html[data-gk-theme][data-gk-scheme="light"] [data-testid="conversation-view"] :is(
  [data-gk-msg-action-btn="1"],
  button[aria-label*="Copy" i],
  button[aria-label*="复制"],
  button[aria-label*="Good" i],
  button[aria-label*="Bad" i],
  button[aria-label*="Thumb" i],
  button[aria-label*="Feedback" i],
  button[aria-label*="赞"],
  button[aria-label*="踩"],
  button[data-testid*="copy" i],
  button[data-testid*="thumb" i],
  button[data-testid*="feedback" i],
  button[data-testid*="upvote" i],
  button[data-testid*="downvote" i]
):not(.gk-code-fold-btn):not([id="antigravity.agentSidePanelInputBox"] *):not(.monaco-editor *):is(:hover, [aria-pressed="true"], [data-active="true"]) {
  background: linear-gradient(135deg, #FFFFFF, color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 12%, #F8FAFC)) !important;
  border-color: color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 42%, rgba(15, 23, 42, 0.10)) !important;
  color: var(--gk-role-primary, #0EA5E9) !important;
  box-shadow: inset 0 1px 0 #FFFFFF, 0 4px 12px -5px color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 34%, transparent) !important;
  transform: translateY(-1px) !important;
}
html[data-gk-theme] [data-testid="conversation-view"] [data-gk-msg-timestamp="1"] {
  display: inline-flex !important;
  align-items: center !important;
  padding: 2px 9px !important;
  border-radius: 999px !important;
  line-height: 1.3 !important;
}
html[data-gk-theme][data-gk-scheme="dark"] [data-testid="conversation-view"] [data-gk-msg-timestamp="1"] {
  background: rgba(255, 255, 255, 0.04) !important;
  border: 1px solid color-mix(in srgb, var(--gk-role-primary, #38BDF8) 14%, rgba(255, 255, 255, 0.07)) !important;
}
html[data-gk-theme][data-gk-scheme="light"] [data-testid="conversation-view"] [data-gk-msg-timestamp="1"] {
  background: rgba(255, 255, 255, 0.86) !important;
  border: 1px solid rgba(15, 23, 42, 0.08) !important;
  box-shadow: inset 0 1px 0 #FFFFFF !important;
}

/* --- 10.6 方案 B 极简 / 专注 / 静态动效收敛 --- */
html[data-gk-theme]:is([data-gk-intensity="minimal"], [data-gk-focus="1"]) [data-side-panel-body][data-gk-quick-launch="1"]::after,
html[data-gk-theme]:is([data-gk-intensity="minimal"], [data-gk-focus="1"]) [data-testid="overview-panel"]::after,
html[data-gk-theme]:is([data-gk-intensity="minimal"], [data-gk-focus="1"]) [role="menu"]::before,
html[data-gk-theme]:is([data-gk-intensity="minimal"], [data-gk-focus="1"]) [role="listbox"]::before,
html[data-gk-theme]:is([data-gk-intensity="minimal"], [data-gk-focus="1"]) [data-testid="conversation-view"] [data-testid="worked-for-collapsible"]::before {
  display: none !important;
}
html[data-gk-theme]:is([data-gk-focus="1"], [data-gk-motion="off"]) :is(
  [data-side-panel-body][data-gk-quick-launch="1"] [data-gk-sp-item="1"],
  [data-side-panel-body][data-gk-quick-launch="1"] .gk-unified-hive-entry,
  [data-testid="overview-panel"] [data-gk-overview-item="1"],
  [data-testid="overview-panel"] .gk-unified-hive-entry,
  [data-testid="conversation-view"] [data-gk-msg-action-btn="1"],
  [data-testid="pane-titlebar-toolbar"] button
) {
  transition: none !important;
  transform: none !important;
}
      \`;
      document.head.appendChild(st);
      return st;
    }

    function resolvePatternUrl(roleId, scheme, intensity) {
      if (intensity !== 'vivid' || cfg.focusMode) return 'none';
      const patPack = ROLE_PATTERNS[roleId] || ROLE_PATTERNS.neon;
      return scheme === 'dark' ? patPack.vividDark : patPack.vividLight;
    }

    function syncCommunityPackLayer(root) {
      const pack = cfg.enabled && cfg.activeThemePack && typeof cfg.activeThemePack === 'object' ? cfg.activeThemePack : null;
      const existingStyle = document.getElementById(COMMUNITY_PACK_STYLE_ID);
      if (!pack || !pack.id || pack.id === 'official-gemineko') {
        if (root) root.removeAttribute('data-gk-pack');
        if (existingStyle) existingStyle.remove();
        return;
      }

      if (root) {
        root.setAttribute('data-gk-pack', pack.id);
        const acc = pack.accent && typeof pack.accent === 'object' ? pack.accent : {};
        if (acc.primary) root.style.setProperty('--gk-role-primary', acc.primary);
        if (acc.accent2) root.style.setProperty('--gk-role-accent2', acc.accent2);
        if (acc.accent3) root.style.setProperty('--gk-role-accent3', acc.accent3);
        if (acc.glow) root.style.setProperty('--gk-role-glow', acc.glow);
        if (acc.gradient) root.style.setProperty('--gk-role-gradient', acc.gradient);
        if (Array.isArray(pack.aurora)) {
          if (pack.aurora[0]) root.style.setProperty('--gk-aurora-1', pack.aurora[0]);
          if (pack.aurora[1]) root.style.setProperty('--gk-aurora-2', pack.aurora[1]);
          if (pack.aurora[2]) root.style.setProperty('--gk-aurora-3', pack.aurora[2]);
        }
      }

      const tokenEntries = pack.tokens && typeof pack.tokens === 'object'
        ? Object.entries(pack.tokens)
            .filter(([k, v]) => /^--[a-zA-Z0-9-]{1,48}$/.test(k) && typeof v === 'string' && !/[;{}]/.test(v))
            .map(([k, v]) => \`\${k}: \${v.replace(/\\s*!important\\s*$/i, '')} !important;\`)
            .join(' ')
        : '';
      const safeCssText = [
        tokenEntries ? \`html[data-gk-theme][data-gk-pack="\${pack.id}"] { \${tokenEntries} }\` : '',
        typeof pack.compiledControlsCss === 'string' ? pack.compiledControlsCss : '',
        typeof pack.customCss === 'string' ? pack.customCss : '',
      ].filter(Boolean).join('\\n');

      if (!safeCssText) {
        if (existingStyle) existingStyle.remove();
        return;
      }
      let packSt = existingStyle;
      if (!packSt) {
        packSt = document.createElement('style');
        packSt.id = COMMUNITY_PACK_STYLE_ID;
        document.head.appendChild(packSt);
      } else if (!packSt.parentNode) {
        document.head.appendChild(packSt);
      }
      if (packSt.textContent !== safeCssText) {
        packSt.textContent = safeCssText;
      }
    }

    function resolveWidgetSlotRenderer(slotKey, fallbackRenderer) {
      const activeMap = cfg.activeWidgetPacks && typeof cfg.activeWidgetPacks === 'object' ? cfg.activeWidgetPacks : {};
      const slotIds = cfg.widgetSlots && typeof cfg.widgetSlots === 'object' ? cfg.widgetSlots : {};
      const pack = activeMap[slotKey];
      const rawId = String(slotIds[slotKey] || pack?.id || '').trim().toLowerCase();
      if (rawId === 'native') return 'native';
      // 官方内置包 ID 优先映射，防止旧版 Sidecar 清洗降级覆盖前端样式
      if (slotKey === 'model-selector') {
        if (rawId === 'official-ms-element-matrix') return 'element-matrix';
        if (rawId === 'official-ms-galaxy-map') return 'galaxy-map';
        if (rawId === 'official-ms-prism-fan') return 'prism-fan';
        if (rawId === 'official-ms-character-roster') return 'character-roster';
      } else if (slotKey === 'thinking-card') {
        if (rawId === 'official-tc-crystal-vault') return 'crystal-vault';
        if (rawId === 'official-tc-terminal-log') return 'terminal-log';
        if (rawId === 'official-tc-astral-ribbon') return 'astral-ribbon';
      } else if (slotKey === 'home-emblem') {
        if (rawId === 'official-he-orbital-halo') return 'orbital-halo';
        if (rawId === 'official-he-minimal-crest') return 'minimal-crest';
        if (rawId === 'official-he-cat-crystal') return 'cat-crystal';
      } else if (slotKey === 'chrome-controls') {
        if (rawId === 'official-cc-micro-crystal') return 'micro-crystal';
      } else if (slotKey === 'composer-dock') {
        if (rawId === 'official-dock-mini-cat') return 'mini-cat';
        if (rawId === 'official-dock-classic') return 'classic-dock';
      } else if (slotKey === 'inline-cat') {
        if (rawId === 'official-ic-minimal-avatar') return 'minimal-avatar';
        if (rawId === 'official-ic-sprite-badge') return 'sprite-badge';
      } else if (slotKey === 'home-stage') {
        if (rawId === 'official-hs-compact-roster') return 'compact-roster';
        if (rawId === 'official-hs-five-cats') return 'five-cats';
      } else if (slotKey === 'corner-watermark') {
        if (rawId === 'official-wm-heroic-live') return 'heroic-live';
        if (rawId === 'official-wm-crest-only') return 'crest-only';
        if (rawId === 'official-wm-crest-sprite') return 'crest-sprite';
      } else if (slotKey === 'ask-stage') {
        if (rawId === 'official-as-compact-bubble') return 'compact-bubble';
        if (rawId === 'official-as-ponder-stage') return 'ponder-stage';
      } else if (slotKey === 'startup-stage') {
        if (rawId === 'official-ss-quick-flash') return 'quick-flash';
        if (rawId === 'official-ss-starlight-sketch') return 'starlight-sketch';
      } else if (slotKey === 'voice-pack') {
        if (rawId === 'official-vp-interactive-only') return 'interactive-only';
        if (rawId === 'official-vp-subtitle-only') return 'subtitle-only';
        if (rawId === 'official-vp-full-cast') return 'full-cast';
      }
      if (pack && typeof pack.renderer === 'string' && pack.renderer) return pack.renderer;
      return fallbackRenderer;
    }

    function setAttrIfChanged(el, attr, val) {
      if (!el || typeof el.setAttribute !== 'function') return;
      const next = String(val);
      if (typeof el.getAttribute !== 'function' || el.getAttribute(attr) !== next) el.setAttribute(attr, next);
    }

    function setCssVarIfChanged(el, prop, val) {
      if (!el || !el.style || typeof el.style.setProperty !== 'function') return;
      const next = String(val);
      if (typeof el.style.getPropertyValue !== 'function' || el.style.getPropertyValue(prop) !== next) el.style.setProperty(prop, next);
    }

    function syncWidgetPacksLayer(root, scheme) {
      const existingStyle = document.getElementById(WIDGET_PACKS_STYLE_ID);
      if (!cfg.enabled) {
        if (existingStyle) existingStyle.remove();
        return;
      }
      const activeMap = cfg.activeWidgetPacks && typeof cfg.activeWidgetPacks === 'object' ? cfg.activeWidgetPacks : {};
      const slotIds = cfg.widgetSlots && typeof cfg.widgetSlots === 'object' ? cfg.widgetSlots : {};
      const allSlotKeys = [
        'model-selector',
        'reasoning-control',
        'turn-navigator',
        'thinking-card',
        'home-emblem',
        'chrome-controls',
        'composer-dock',
        'inline-cat',
        'home-stage',
        'corner-watermark',
        'ask-stage',
        'startup-stage',
        'voice-pack',
      ];
      const cssChunks = [];

      const msRenderer = resolveWidgetSlotRenderer('model-selector', 'character-roster');
      const tcRenderer = resolveWidgetSlotRenderer('thinking-card', 'astral-ribbon');
      const heRenderer = resolveWidgetSlotRenderer('home-emblem', 'cat-crystal');
      const ccRenderer = resolveWidgetSlotRenderer('chrome-controls', 'native');
      const dockRenderer = resolveWidgetSlotRenderer('composer-dock', 'classic-dock');
      const inlineCatRenderer = resolveWidgetSlotRenderer('inline-cat', 'sprite-badge');
      const homeStageRenderer = resolveWidgetSlotRenderer('home-stage', 'five-cats');
      const wmRenderer = resolveWidgetSlotRenderer('corner-watermark', 'crest-sprite');
      const askStageRenderer = resolveWidgetSlotRenderer('ask-stage', 'ponder-stage');
      const startupStageRenderer = resolveWidgetSlotRenderer('startup-stage', 'starlight-sketch');
      const voicePackRenderer = resolveWidgetSlotRenderer('voice-pack', 'full-cast');
      if (root) {
        setAttrIfChanged(root, 'data-gk-model-selector', msRenderer);
        setAttrIfChanged(root, 'data-gk-thinking-card', tcRenderer);
        setAttrIfChanged(root, 'data-gk-home-emblem', heRenderer);
        setAttrIfChanged(root, 'data-gk-chrome-controls', ccRenderer);
        setAttrIfChanged(root, 'data-gk-composer-dock', dockRenderer);
        setAttrIfChanged(root, 'data-gk-inline-cat', inlineCatRenderer);
        setAttrIfChanged(root, 'data-gk-home-stage', homeStageRenderer);
        setAttrIfChanged(root, 'data-gk-corner-watermark', wmRenderer);
        setAttrIfChanged(root, 'data-gk-ask-stage-pack', askStageRenderer);
        setAttrIfChanged(root, 'data-gk-startup-stage', startupStageRenderer);
        setAttrIfChanged(root, 'data-gk-voice-pack', voicePackRenderer);
      }

      // 内置全槽位变体样式（思考折叠卡 3 形态 + 首页星钻图腾 3 形态，支持跨主题与深浅双态）
      if (tcRenderer === 'crystal-vault') {
        cssChunks.push(\`
html[data-gk-theme][data-gk-thinking-card="crystal-vault"] body [data-testid="thinking-collapsible-trigger"] {
  border-radius: 10px !important;
  background: linear-gradient(135deg, rgba(16, 22, 46, 0.78), rgba(34, 28, 68, 0.72)) !important;
  border: 1px solid rgba(165, 180, 252, 0.34) !important;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.16), 0 8px 22px -12px rgba(103, 232, 249, 0.45) !important;
  backdrop-filter: blur(16px) saturate(145%) !important;
}
html[data-gk-theme][data-gk-scheme="light"][data-gk-thinking-card="crystal-vault"] body [data-testid="thinking-collapsible-trigger"] {
  background: linear-gradient(135deg, rgba(255, 255, 255, 0.92), rgba(238, 242, 255, 0.88)) !important;
  border: 1px solid rgba(139, 92, 246, 0.30) !important;
  box-shadow: inset 0 1px 0 #FFFFFF, 0 8px 20px -12px rgba(99, 102, 241, 0.24) !important;
}
html[data-gk-theme][data-gk-thinking-card="crystal-vault"] body [data-testid="thinking-collapsible-trigger"][aria-expanded="true"] + div {
  border-radius: 12px !important;
  border: 1px solid rgba(165, 180, 252, 0.28) !important;
  border-left: 2px solid #67E8F9 !important;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.12), 0 12px 28px -16px rgba(99, 102, 241, 0.36) !important;
  backdrop-filter: blur(18px) saturate(150%) !important;
}
        \`);
      } else if (tcRenderer === 'terminal-log') {
        cssChunks.push(\`
html[data-gk-theme][data-gk-thinking-card="terminal-log"] body [data-testid="thinking-collapsible-trigger"] {
  border-radius: 6px !important;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace !important;
  letter-spacing: 0.02em !important;
  background: rgba(9, 14, 24, 0.84) !important;
  border: 1px solid rgba(16, 185, 129, 0.34) !important;
  border-left: 3px solid #10B981 !important;
  box-shadow: none !important;
}
html[data-gk-theme][data-gk-scheme="light"][data-gk-thinking-card="terminal-log"] body [data-testid="thinking-collapsible-trigger"] {
  background: rgba(240, 253, 250, 0.92) !important;
  border-color: rgba(16, 185, 129, 0.36) !important;
  color: #065F46 !important;
}
html[data-gk-theme][data-gk-thinking-card="terminal-log"] body [data-testid="thinking-collapsible-trigger"][aria-expanded="true"] + div {
  border-radius: 6px !important;
  border: 1px solid rgba(16, 185, 129, 0.24) !important;
  border-left: 3px solid #10B981 !important;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace !important;
}
        \`);
      }

      if (heRenderer === 'orbital-halo') {
        cssChunks.push(\`
html[data-gk-theme][data-gk-home-emblem="orbital-halo"] #\${HOME_EMBLEM_ID}::after {
  content: "";
  position: absolute;
  left: 50%;
  top: 50%;
  width: 126px;
  height: 126px;
  transform: translate(-50%, -50%);
  border-radius: 999px;
  border: 1px dashed rgba(103, 232, 249, 0.44);
  box-shadow: 0 0 24px -6px rgba(129, 140, 248, 0.50);
  pointer-events: none;
}
html[data-gk-theme][data-gk-home-emblem="orbital-halo"] #\${HOME_EMBLEM_ID} .gk-he-halo {
  box-shadow: 0 0 0 1px rgba(167, 139, 250, 0.36), 0 0 36px -6px rgba(103, 232, 249, 0.42) !important;
}
        \`);
      } else if (heRenderer === 'minimal-crest') {
        cssChunks.push(\`
html[data-gk-theme][data-gk-home-emblem="minimal-crest"] #\${HOME_EMBLEM_ID} .gk-he-caustic,
html[data-gk-theme][data-gk-home-emblem="minimal-crest"] #\${HOME_EMBLEM_ID} .gk-he-constellation {
  opacity: 0.12 !important;
}
html[data-gk-theme][data-gk-home-emblem="minimal-crest"] #\${HOME_EMBLEM_ID} .gk-he-gem {
  transform: scale(0.78) !important;
  filter: none !important;
}
        \`);
      } else if (heRenderer === 'native') {
        cssChunks.push(\`
html[data-gk-theme][data-gk-home-emblem="native"] #\${HOME_EMBLEM_ID} {
  display: none !important;
}
        \`);
      }

      /* 可选外框微控件包（chrome-controls）：默认 native 不主动纳入主题，仅在用户主动激活 official-cc-micro-crystal 时按需注入 */
      if (ccRenderer === 'micro-crystal') {
        cssChunks.push(\`
/* 1) 顶栏菜单：严禁覆盖宿主 height/display/max-height 以免破坏 Electron 顶栏与下拉菜单点击；显式 no-drag，仅首项 Antigravity 为轻品牌徽标，其余默认清透无框 */
html[data-gk-theme][data-gk-chrome-controls="micro-crystal"] body [data-testid="title-menu-bar"] [data-testid="title-menu-bar-item"] {
  -webkit-app-region: no-drag !important;
  pointer-events: auto !important;
  border-radius: 6px !important;
  border: none !important;
  background: transparent !important;
  box-shadow: none !important;
  font-weight: 500 !important;
  transition: background 0.15s ease, color 0.15s ease, box-shadow 0.15s ease !important;
}
html[data-gk-theme][data-gk-scheme="light"][data-gk-chrome-controls="micro-crystal"] body [data-testid="title-menu-bar"] [data-testid="title-menu-bar-item"] {
  color: color-mix(in srgb, var(--foreground, #0F172A) 78%, var(--gk-role-primary, #4F46E5) 22%) !important;
}
html[data-gk-theme][data-gk-scheme="light"][data-gk-chrome-controls="micro-crystal"] body [data-testid="title-menu-bar"] [data-testid="title-menu-bar-item"][data-gk-title-brand="1"] {
  font-weight: 700 !important;
  color: color-mix(in srgb, var(--gk-role-primary, #4F46E5) 82%, #0F172A 18%) !important;
  background: color-mix(in srgb, var(--gk-role-primary, #6366F1) 10%, transparent) !important;
}
html[data-gk-theme][data-gk-scheme="dark"][data-gk-chrome-controls="micro-crystal"] body [data-testid="title-menu-bar"] [data-testid="title-menu-bar-item"] {
  color: color-mix(in srgb, var(--foreground, #E2E8F0) 84%, var(--gk-role-primary, #A78BFA) 16%) !important;
}
html[data-gk-theme][data-gk-scheme="dark"][data-gk-chrome-controls="micro-crystal"] body [data-testid="title-menu-bar"] [data-testid="title-menu-bar-item"][data-gk-title-brand="1"] {
  font-weight: 700 !important;
  color: color-mix(in srgb, var(--gk-role-primary, #A78BFA) 52%, #FFFFFF 48%) !important;
  background: color-mix(in srgb, var(--gk-role-primary, #8B5CF6) 20%, transparent) !important;
}
html[data-gk-theme][data-gk-scheme="light"][data-gk-chrome-controls="micro-crystal"] body [data-testid="title-menu-bar"] [data-testid="title-menu-bar-item"]:is(:hover, [data-state="open"], [aria-expanded="true"]) {
  background: color-mix(in srgb, var(--gk-role-primary, #6366F1) 14%, rgba(255, 255, 255, 0.80)) !important;
  color: var(--gk-role-primary, #4F46E5) !important;
}
html[data-gk-theme][data-gk-scheme="dark"][data-gk-chrome-controls="micro-crystal"] body [data-testid="title-menu-bar"] [data-testid="title-menu-bar-item"]:is(:hover, [data-state="open"], [aria-expanded="true"]) {
  background: color-mix(in srgb, var(--gk-role-primary, #8B5CF6) 26%, rgba(255, 255, 255, 0.06)) !important;
  color: #FFFFFF !important;
}

/* 2) 侧栏顶部 4 枚工具图标：聚合为通透微玻璃胶囊轨（无琐碎硬框）+ 单个圆润柔光悬停（显式 no-drag 保点击） */
html[data-gk-theme][data-gk-chrome-controls="micro-crystal"] body [data-gk-sb-top-group="1"] {
  -webkit-app-region: no-drag !important;
  pointer-events: auto !important;
  border-radius: 999px !important;
  padding: 1px 4px !important;
  gap: 2px !important;
  transition: background 0.18s ease, box-shadow 0.18s ease !important;
}
html[data-gk-theme][data-gk-scheme="light"][data-gk-chrome-controls="micro-crystal"] body [data-gk-sb-top-group="1"] {
  background: color-mix(in srgb, var(--gk-role-primary, #6366F1) 7%, rgba(255, 255, 255, 0.72)) !important;
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--gk-role-primary, #6366F1) 14%, rgba(15, 23, 42, 0.05)), inset 0 1px 0 rgba(255, 255, 255, 0.90) !important;
}
html[data-gk-theme][data-gk-scheme="dark"][data-gk-chrome-controls="micro-crystal"] body [data-gk-sb-top-group="1"] {
  background: rgba(255, 255, 255, 0.048) !important;
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.085), inset 0 1px 0 rgba(255, 255, 255, 0.06) !important;
}
html[data-gk-theme][data-gk-chrome-controls="micro-crystal"] body :is([data-gk-sb-top-btn="1"], [data-gk-sb-section-btn="1"]) {
  -webkit-app-region: no-drag !important;
  pointer-events: auto !important;
  border-radius: 999px !important;
  border: none !important;
  background: transparent !important;
  box-shadow: none !important;
  transition: background 0.16s ease, color 0.16s ease, box-shadow 0.16s ease, opacity 0.16s ease !important;
}
html[data-gk-theme][data-gk-scheme="light"][data-gk-chrome-controls="micro-crystal"] body :is([data-gk-sb-top-btn="1"], [data-gk-sb-section-btn="1"]) {
  color: color-mix(in srgb, var(--foreground, #0F172A) 70%, var(--gk-role-primary, #4F46E5) 30%) !important;
}
html[data-gk-theme][data-gk-scheme="dark"][data-gk-chrome-controls="micro-crystal"] body :is([data-gk-sb-top-btn="1"], [data-gk-sb-section-btn="1"]) {
  color: color-mix(in srgb, var(--foreground, #E2E8F0) 78%, var(--gk-role-primary, #A78BFA) 22%) !important;
}
html[data-gk-theme][data-gk-chrome-controls="micro-crystal"] body :is([data-gk-sb-top-btn="1"], [data-gk-sb-section-btn="1"]):disabled {
  opacity: 0.34 !important;
}
html[data-gk-theme][data-gk-scheme="light"][data-gk-chrome-controls="micro-crystal"] body :is([data-gk-sb-top-btn="1"], [data-gk-sb-section-btn="1"]):hover:not(:disabled) {
  background: linear-gradient(145deg, rgba(255, 255, 255, 0.96) 0%, color-mix(in srgb, var(--gk-role-primary, #6366F1) 14%, #FFFFFF) 100%) !important;
  color: var(--gk-role-primary, #4F46E5) !important;
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--gk-role-primary, #6366F1) 28%, transparent), 0 3px 8px -4px color-mix(in srgb, var(--gk-role-primary, #6366F1) 42%, transparent) !important;
}
html[data-gk-theme][data-gk-scheme="dark"][data-gk-chrome-controls="micro-crystal"] body :is([data-gk-sb-top-btn="1"], [data-gk-sb-section-btn="1"]):hover:not(:disabled) {
  background: color-mix(in srgb, var(--gk-role-primary, #8B5CF6) 26%, rgba(255, 255, 255, 0.08)) !important;
  color: #FFFFFF !important;
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--gk-role-primary, #A78BFA) 44%, rgba(255, 255, 255, 0.14)), 0 0 10px -3px var(--gk-role-glow) !important;
}

/* 3) 侧栏功能导航行（自动托管喵 / 猫窝装扮 / 猫窝设置）：彻底消除割裂白框，统一为轻盈通透导航行 + 精致圆角主题微光图标底托 */
html[data-gk-theme][data-gk-chrome-controls="micro-crystal"] body :is([data-testid="automations-button"], [data-testid="settings-button"], [data-gk-sb-nav-btn="1"]) {
  border-radius: 10px !important;
  border: 1px solid transparent !important;
  backdrop-filter: none !important;
  -webkit-backdrop-filter: none !important;
  transition: background 0.18s ease, border-color 0.18s ease, color 0.18s ease, box-shadow 0.18s ease, transform 0.16s var(--gk-ease-spring) !important;
}
html[data-gk-theme][data-gk-scheme="light"][data-gk-chrome-controls="micro-crystal"] body :is([data-testid="automations-button"], [data-testid="settings-button"], [data-gk-sb-nav-btn="1"]) {
  background: color-mix(in srgb, var(--gk-role-primary, #6366F1) 4.5%, transparent) !important;
  box-shadow: none !important;
  color: color-mix(in srgb, var(--foreground, #0F172A) 88%, var(--gk-role-primary, #4F46E5) 12%) !important;
  font-weight: 500 !important;
}
html[data-gk-theme][data-gk-scheme="light"][data-gk-chrome-controls="micro-crystal"] body [data-testid="settings-button"] {
  background: color-mix(in srgb, var(--gk-role-primary, #6366F1) 6.5%, rgba(255, 255, 255, 0.55)) !important;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.88) !important;
}
html[data-gk-theme][data-gk-scheme="dark"][data-gk-chrome-controls="micro-crystal"] body :is([data-testid="automations-button"], [data-testid="settings-button"], [data-gk-sb-nav-btn="1"]) {
  background: rgba(255, 255, 255, 0.028) !important;
  box-shadow: none !important;
  color: color-mix(in srgb, var(--foreground, #E2E8F0) 90%, #FFFFFF 10%) !important;
  font-weight: 500 !important;
}
html[data-gk-theme][data-gk-scheme="dark"][data-gk-chrome-controls="micro-crystal"] body [data-testid="settings-button"] {
  background: rgba(255, 255, 255, 0.045) !important;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.07) !important;
}
html[data-gk-theme][data-gk-chrome-controls="micro-crystal"] body :is([data-testid="automations-button"], [data-testid="settings-button"], [data-gk-sb-nav-btn="1"]) svg {
  padding: 3px !important;
  box-sizing: content-box !important;
  border-radius: 7px !important;
  flex-shrink: 0 !important;
  transition: background 0.18s ease, color 0.18s ease, box-shadow 0.18s ease !important;
}
html[data-gk-theme][data-gk-scheme="light"][data-gk-chrome-controls="micro-crystal"] body :is([data-testid="automations-button"], [data-testid="settings-button"], [data-gk-sb-nav-btn="1"]) svg {
  background: linear-gradient(145deg, color-mix(in srgb, var(--gk-role-primary, #6366F1) 14%, #FFFFFF) 0%, color-mix(in srgb, var(--gk-role-accent2, #38BDF8) 12%, #FFFFFF) 100%) !important;
  color: color-mix(in srgb, var(--gk-role-primary, #4F46E5) 86%, #0F172A 14%) !important;
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--gk-role-primary, #6366F1) 20%, transparent), 0 1px 2px rgba(15, 23, 42, 0.05) !important;
}
html[data-gk-theme][data-gk-scheme="dark"][data-gk-chrome-controls="micro-crystal"] body :is([data-testid="automations-button"], [data-testid="settings-button"], [data-gk-sb-nav-btn="1"]) svg {
  background: linear-gradient(145deg, color-mix(in srgb, var(--gk-role-primary, #8B5CF6) 24%, rgba(255, 255, 255, 0.06)) 0%, color-mix(in srgb, var(--gk-role-accent2, #38BDF8) 16%, rgba(255, 255, 255, 0.03)) 100%) !important;
  color: color-mix(in srgb, var(--gk-role-primary, #A78BFA) 68%, #FFFFFF 32%) !important;
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--gk-role-primary, #A78BFA) 30%, rgba(255, 255, 255, 0.08)) !important;
}
html[data-gk-theme][data-gk-scheme="light"][data-gk-chrome-controls="micro-crystal"] body :is([data-testid="automations-button"], [data-testid="settings-button"], [data-gk-sb-nav-btn="1"]):hover {
  background: linear-gradient(120deg, rgba(255, 255, 255, 0.92) 0%, color-mix(in srgb, var(--gk-role-primary, #6366F1) 11%, rgba(255, 255, 255, 0.85)) 100%) !important;
  border-color: color-mix(in srgb, var(--gk-role-primary, #6366F1) 22%, transparent) !important;
  color: color-mix(in srgb, var(--gk-role-primary, #4F46E5) 78%, #0F172A 22%) !important;
  box-shadow: inset 0 1px 0 #FFFFFF, 0 4px 12px -7px color-mix(in srgb, var(--gk-role-primary, #6366F1) 36%, transparent) !important;
  transform: translateX(2px);
}
html[data-gk-theme][data-gk-scheme="light"][data-gk-chrome-controls="micro-crystal"] body :is([data-testid="automations-button"], [data-testid="settings-button"], [data-gk-sb-nav-btn="1"]):hover svg {
  background: var(--gk-role-gradient) !important;
  color: #FFFFFF !important;
  box-shadow: 0 2px 8px -3px var(--gk-role-glow) !important;
}
html[data-gk-theme][data-gk-scheme="dark"][data-gk-chrome-controls="micro-crystal"] body :is([data-testid="automations-button"], [data-testid="settings-button"], [data-gk-sb-nav-btn="1"]):hover {
  background: linear-gradient(120deg, color-mix(in srgb, var(--gk-role-primary, #8B5CF6) 18%, rgba(255, 255, 255, 0.05)) 0%, color-mix(in srgb, var(--gk-role-accent2, #38BDF8) 10%, rgba(255, 255, 255, 0.03)) 100%) !important;
  border-color: color-mix(in srgb, var(--gk-role-primary, #A78BFA) 34%, rgba(255, 255, 255, 0.08)) !important;
  color: #FFFFFF !important;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.10), 0 4px 14px -8px var(--gk-role-glow) !important;
  transform: translateX(2px);
}
html[data-gk-theme][data-gk-scheme="dark"][data-gk-chrome-controls="micro-crystal"] body :is([data-testid="automations-button"], [data-testid="settings-button"], [data-gk-sb-nav-btn="1"]):hover svg {
  background: var(--gk-role-gradient) !important;
  color: #FFFFFF !important;
  box-shadow: 0 0 10px -2px var(--gk-role-glow) !important;
}

/* 4) 猫窝项目分栏眉题：细腻 3px 渐变短柱呼应下方工作区光条（绝不使用 position: relative !important 以防破坏虚拟滚动行绝对定位） */
html[data-gk-theme][data-gk-chrome-controls="micro-crystal"] body :is(aside.bg-sidebar [data-testid="section-header"], [data-gk-sb-section="1"]) {
  position: relative;
  padding-top: 5px !important;
  padding-bottom: 5px !important;
  padding-left: 12px !important;
  margin-top: 6px !important;
  margin-bottom: 2px !important;
  border-bottom: none !important;
}
html[data-gk-theme][data-gk-scheme="light"][data-gk-chrome-controls="micro-crystal"] body :is(aside.bg-sidebar [data-testid="section-header"], [data-gk-sb-section="1"]) {
  color: color-mix(in srgb, var(--gk-role-primary, #4F46E5) 48%, #334155 52%) !important;
  font-weight: 700 !important;
  letter-spacing: 0.04em !important;
}
html[data-gk-theme][data-gk-scheme="dark"][data-gk-chrome-controls="micro-crystal"] body :is(aside.bg-sidebar [data-testid="section-header"], [data-gk-sb-section="1"]) {
  color: color-mix(in srgb, var(--gk-role-primary, #A78BFA) 44%, #CBD5E1 56%) !important;
  font-weight: 700 !important;
  letter-spacing: 0.04em !important;
}
html[data-gk-theme][data-gk-chrome-controls="micro-crystal"] body :is(aside.bg-sidebar [data-testid="section-header"], [data-gk-sb-section="1"])::before {
  content: "";
  position: absolute;
  left: 3px;
  top: 50%;
  width: 3px;
  height: 11px;
  border-radius: 999px;
  transform: translateY(-50%);
  background: linear-gradient(180deg, #0EA5E9 0%, var(--gk-role-primary, #6366F1) 52%, #EC4899 100%);
  box-shadow: 0 0 6px color-mix(in srgb, var(--gk-role-primary, #6366F1) 36%, transparent);
  pointer-events: none;
}

/* 5) 右上角 4 枚工具按钮（⋮ / 总览 / ⛶ / 侧栏开关）：清透无硬边框柔和微晶键，悬停/激活流光点亮 */
html[data-gk-theme][data-gk-chrome-controls="micro-crystal"] body :is([data-testid="pane-titlebar-toolbar"] button, [data-testid="pane-titlebar-toolbar"] [role="button"], [data-gk-pane-action-btn="1"]):not([role="tab"]):not([data-gk-pane-tab]) {
  border-radius: 8px !important;
  border: none !important;
  transition: background 0.16s ease, color 0.16s ease, box-shadow 0.16s ease, transform 0.15s var(--gk-ease-spring) !important;
}
html[data-gk-theme][data-gk-scheme="dark"][data-gk-chrome-controls="micro-crystal"] body :is([data-testid="pane-titlebar-toolbar"] button, [data-testid="pane-titlebar-toolbar"] [role="button"], [data-gk-pane-action-btn="1"]):not([role="tab"]):not([data-gk-pane-tab]) {
  background: rgba(255, 255, 255, 0.042) !important;
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.075) !important;
  color: color-mix(in srgb, var(--foreground, #E2E8F0) 84%, var(--gk-role-primary, #38BDF8) 16%) !important;
}
html[data-gk-theme][data-gk-scheme="light"][data-gk-chrome-controls="micro-crystal"] body :is([data-testid="pane-titlebar-toolbar"] button, [data-testid="pane-titlebar-toolbar"] [role="button"], [data-gk-pane-action-btn="1"]):not([role="tab"]):not([data-gk-pane-tab]) {
  background: color-mix(in srgb, var(--gk-role-primary, #6366F1) 6%, rgba(255, 255, 255, 0.72)) !important;
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--gk-role-primary, #6366F1) 13%, rgba(15, 23, 42, 0.05)), inset 0 1px 0 rgba(255, 255, 255, 0.88) !important;
  color: color-mix(in srgb, var(--foreground, #0F172A) 76%, var(--gk-role-primary, #4F46E5) 24%) !important;
}
html[data-gk-theme][data-gk-scheme="dark"][data-gk-chrome-controls="micro-crystal"] body :is([data-testid="pane-titlebar-toolbar"] button, [data-testid="pane-titlebar-toolbar"] [role="button"], [data-gk-pane-action-btn="1"]):not([role="tab"]):not([data-gk-pane-tab]):is(:hover, :focus-visible, [aria-expanded="true"], [data-state="open"]) {
  background: color-mix(in srgb, var(--gk-role-primary, #38BDF8) 24%, rgba(255, 255, 255, 0.08)) !important;
  color: #FFFFFF !important;
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--gk-role-primary, #38BDF8) 44%, rgba(255, 255, 255, 0.14)), 0 0 12px -4px var(--gk-role-glow, rgba(56, 189, 248, 0.48)) !important;
  transform: translateY(-0.5px);
}
html[data-gk-theme][data-gk-scheme="light"][data-gk-chrome-controls="micro-crystal"] body :is([data-testid="pane-titlebar-toolbar"] button, [data-testid="pane-titlebar-toolbar"] [role="button"], [data-gk-pane-action-btn="1"]):not([role="tab"]):not([data-gk-pane-tab]):is(:hover, :focus-visible, [aria-expanded="true"], [data-state="open"]) {
  background: linear-gradient(145deg, #FFFFFF 0%, color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 14%, #FFFFFF) 100%) !important;
  color: var(--gk-role-primary, #4F46E5) !important;
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 34%, transparent), 0 4px 10px -5px color-mix(in srgb, var(--gk-role-primary, #0EA5E9) 42%, transparent) !important;
  transform: translateY(-0.5px);
}
        \`);
      }

      /* 哈基米立绘单控件包变体与 native 轻入口样式 */
      if (homeStageRenderer === 'compact-roster') {
        cssChunks.push(\`
html[data-gk-theme][data-gk-home-stage="compact-roster"] #\${HOME_STAGE_ID} {
  padding: 7px 14px 8px !important;
  gap: 4px !important;
  border-radius: 14px !important;
}
html[data-gk-theme][data-gk-home-stage="compact-roster"] #\${HOME_STAGE_ID} .gk-home-cast {
  gap: 8px !important;
}
html[data-gk-theme][data-gk-home-stage="compact-roster"] #\${HOME_STAGE_ID} .gk-home-actor {
  flex-direction: row !important;
  gap: 5px !important;
  padding: 2px 8px 2px 4px !important;
  border-radius: 999px !important;
  background: color-mix(in srgb, var(--gk-role-primary, #8b5cf6) 8%, transparent) !important;
}
html[data-gk-theme][data-gk-home-stage="compact-roster"] #\${HOME_STAGE_ID} .gk-home-actor img {
  width: calc(30px * var(--gk-host-font-scale, 1)) !important;
  height: calc(30px * var(--gk-host-font-scale, 1)) !important;
}
html[data-gk-theme][data-gk-home-stage="compact-roster"] #\${HOME_STAGE_ID} .gk-home-actor span {
  background: transparent !important;
  border: none !important;
  padding: 0 !important;
}
html[data-gk-theme][data-gk-home-stage="compact-roster"] #\${HOME_STAGE_ID} .gk-home-brand-foot {
  display: none !important;
}
        \`);
      } else if (homeStageRenderer === 'native') {
        cssChunks.push(\`
html[data-gk-theme][data-gk-home-stage="native"] #\${HOME_STAGE_ID}.is-native-bar {
  margin: 10px auto 0 !important;
  padding: 4px 8px !important;
  width: fit-content !important;
  max-width: 96% !important;
  border-radius: 999px !important;
  flex-direction: row !important;
  gap: 6px !important;
  background: color-mix(in srgb, var(--glass, rgba(15, 23, 42, 0.56)) 76%, transparent) !important;
  border: 1px solid color-mix(in srgb, var(--gk-role-primary, #8b5cf6) 24%, rgba(148, 163, 184, 0.22)) !important;
  box-shadow: 0 6px 18px -12px rgba(15, 23, 42, 0.42) !important;
  backdrop-filter: blur(10px) !important;
}
html[data-gk-theme][data-gk-home-stage="native"] #\${HOME_STAGE_ID}.is-native-bar::before {
  display: none !important;
}
html[data-gk-theme][data-gk-home-stage="native"] #\${HOME_STAGE_ID}.is-native-bar .gk-home-widgets-btn {
  border: 1px solid color-mix(in srgb, var(--gk-role-primary) 28%, transparent);
  background: color-mix(in srgb, var(--gk-role-primary) 11%, var(--card));
  color: var(--gk-role-primary, #8b5cf6);
  border-radius: 999px;
  padding: 2px 9px;
  font-size: calc(10.5px * var(--gk-host-font-scale, 1)) !important;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
  transition: transform 0.16s var(--gk-ease-spring), background-color 0.16s ease;
}
html[data-gk-theme][data-gk-home-stage="native"] #\${HOME_STAGE_ID}.is-native-bar .gk-home-widgets-btn:hover {
  transform: scale(1.04);
  background: color-mix(in srgb, var(--gk-role-primary) 22%, var(--card));
}
        \`);
      }

      if (wmRenderer === 'heroic-live') {
        cssChunks.push(\`
html[data-gk-theme][data-gk-corner-watermark="heroic-live"] #\${WATERMARK_ID},
html[data-gk-theme][data-gk-intensity="optical-neko"][data-gk-corner-watermark="heroic-live"] #\${WATERMARK_ID},
html[data-gk-theme][data-gk-intensity="optical-neko"][data-gk-scheme="light"][data-gk-corner-watermark="heroic-live"] #\${WATERMARK_ID} {
  right: 16px !important;
  bottom: 92px !important;
  width: clamp(164px, 16vw, 218px) !important;
  height: clamp(268px, 28vw, 356px) !important;
  opacity: 0.9 !important;
  align-items: flex-end !important;
  justify-content: center !important;
  padding-bottom: 22px !important;
  z-index: 1 !important;
  contain: layout paint style !important;
  transform: translateZ(0) !important;
}
html[data-gk-theme][data-gk-corner-watermark="heroic-live"] #\${WATERMARK_ID}::before {
  content: "";
  position: absolute;
  inset: 14% 8% 8%;
  pointer-events: none;
  background: radial-gradient(54% 48% at 50% 62%, color-mix(in srgb, var(--gk-role-glow, rgba(139,92,246,0.22)) 24%, transparent), transparent 74%);
}
html[data-gk-theme][data-gk-corner-watermark="heroic-live"] #\${WATERMARK_ID} .gk-wm-crest {
  display: none !important;
}
html[data-gk-theme][data-gk-corner-watermark="heroic-live"] #\${WATERMARK_ID} img.gk-wm-sprite,
html[data-gk-theme][data-gk-intensity="optical-neko"][data-gk-corner-watermark="heroic-live"] #\${WATERMARK_ID} img.gk-wm-sprite,
html[data-gk-theme][data-gk-intensity="optical-neko"][data-gk-scheme="light"][data-gk-corner-watermark="heroic-live"] #\${WATERMARK_ID} img.gk-wm-sprite {
  width: 100% !important;
  height: 100% !important;
  object-fit: contain !important;
  object-position: center bottom !important;
  mask-image: none !important;
  -webkit-mask-image: none !important;
  filter: none !important;
}
html[data-gk-theme][data-gk-corner-watermark="heroic-live"] #\${WATERMARK_ID} .gk-wm-tag,
html[data-gk-theme][data-gk-intensity="optical-neko"][data-gk-corner-watermark="heroic-live"] #\${WATERMARK_ID} .gk-wm-tag,
html[data-gk-theme][data-gk-intensity="optical-neko"][data-gk-scheme="light"][data-gk-corner-watermark="heroic-live"] #\${WATERMARK_ID} .gk-wm-tag {
  bottom: 0 !important;
  opacity: 0.94 !important;
  background: color-mix(in srgb, var(--card, rgba(15, 23, 42, 0.92)) 92%, transparent) !important;
  border: 1px solid color-mix(in srgb, var(--gk-role-primary, #8b5cf6) 44%, transparent) !important;
  box-shadow: 0 4px 12px -4px color-mix(in srgb, var(--gk-role-glow, rgba(139,92,246,0.35)) 52%, transparent) !important;
  backdrop-filter: none !important;
  -webkit-backdrop-filter: none !important;
}
        \`);
      } else if (wmRenderer === 'crest-only') {
        cssChunks.push(\`
html[data-gk-theme][data-gk-corner-watermark="crest-only"] #\${WATERMARK_ID} img.gk-wm-sprite {
  display: none !important;
}
html[data-gk-theme][data-gk-corner-watermark="crest-only"] #\${WATERMARK_ID} .gk-wm-crest {
  opacity: 0.92 !important;
}
        \`);
      }

      if (askStageRenderer === 'compact-bubble') {
        cssChunks.push(\`
html[data-gk-theme][data-gk-ask-stage-pack="compact-bubble"] .gk-ask-split-row > .gk-ask-mascot-col {
  width: 108px !important;
  min-width: 108px !important;
  padding: 4px 4px 2px !important;
}
html[data-gk-theme][data-gk-ask-stage-pack="compact-bubble"] .gk-ask-mascot-col img.gk-ask-ponder-img {
  width: 78px !important;
  height: 78px !important;
}
html[data-gk-theme][data-gk-ask-stage-pack="compact-bubble"] .gk-ask-thought-bubble {
  padding: 3px 8px !important;
  font-size: 11px !important;
  gap: 5px !important;
}
        \`);
      }

      for (const slotKey of allSlotKeys) {
        const pack = activeMap[slotKey];
        const packId = String(pack?.id || slotIds[slotKey] || 'native').trim().toLowerCase() || 'native';
        if (root) {
          setAttrIfChanged(root, 'data-gk-slot-' + slotKey, packId);
        }
        if (!pack || packId === 'native') continue;

        if (pack.tokens && typeof pack.tokens === 'object') {
          const tokenDecls = Object.entries(pack.tokens)
            .filter(([k, v]) => /^--[a-zA-Z0-9-]{1,48}$/.test(k) && typeof v === 'string' && !/[;{}]/.test(v))
            .map(([k, v]) => \`\${k}: \${v.replace(/\\s*!important\\s*$/i, '')} !important;\`)
            .join(' ');
          if (tokenDecls) {
            cssChunks.push(\`html[data-gk-theme][data-gk-slot-\${slotKey}="\${packId}"] { \${tokenDecls} }\`);
          }
        }
        if (typeof pack.customCss === 'string' && pack.customCss.trim()) {
          cssChunks.push(pack.customCss.trim());
        }
        if (scheme === 'dark' && typeof pack.darkCss === 'string' && pack.darkCss.trim()) {
          cssChunks.push(pack.darkCss.trim());
        }
        if (scheme === 'light' && typeof pack.lightCss === 'string' && pack.lightCss.trim()) {
          cssChunks.push(pack.lightCss.trim());
        }
      }

      const fullCss = cssChunks.filter(Boolean).join('\\n');
      if (!fullCss) {
        if (existingStyle) existingStyle.remove();
        return;
      }
      let st = existingStyle;
      if (!st) {
        st = document.createElement('style');
        st.id = WIDGET_PACKS_STYLE_ID;
        document.head.appendChild(st);
      } else if (!st.parentNode) {
        document.head.appendChild(st);
      }
      if (st.textContent !== fullCss) {
        st.textContent = fullCss;
      }
    }

    function applyThemeDom(activity, options = {}) {
      const activityOnly = Boolean(options?.activityOnly);
      const root = document.documentElement;
      if (!root) return;
      if (!cfg.enabled) {
        restoreBodyThemeClass();
        for (const attr of ['data-gk-theme','data-gk-scheme','data-gk-role','data-gk-intensity','data-gk-spinner','data-gk-nav','data-gk-model-style','data-gk-model-selector','data-gk-thinking-card','data-gk-home-emblem','data-gk-chrome-controls','data-gk-composer-dock','data-gk-inline-cat','data-gk-home-stage','data-gk-corner-watermark','data-gk-ask-stage-pack','data-gk-startup-stage','data-gk-voice-pack','data-gk-slot-model-selector','data-gk-slot-reasoning-control','data-gk-slot-turn-navigator','data-gk-slot-thinking-card','data-gk-slot-home-emblem','data-gk-slot-chrome-controls','data-gk-slot-composer-dock','data-gk-slot-inline-cat','data-gk-slot-home-stage','data-gk-slot-corner-watermark','data-gk-slot-ask-stage','data-gk-slot-startup-stage','data-gk-slot-voice-pack','data-gk-radius','data-gk-motion','data-gk-focus','data-gk-privacy-workspaces','data-gk-active','data-gk-smooth','data-gk-accent-on','data-gk-wallpaper','data-gk-pack','data-gk-font-scaled','data-gk-light-lab','data-gk-has-browser-hole','data-gk-overview-open']) {
          root.removeAttribute(attr);
        }
        root.style.removeProperty('--gk-host-font-scale');
        root.style.removeProperty('--gk-dock-cat-size');
        root.style.removeProperty('--gk-dock-badge-scale');
        teardownLightCrystalCanvas();
        for (const id of [THEME_STYLE_ID, COMMUNITY_PACK_STYLE_ID, WIDGET_PACKS_STYLE_ID, AURORA_HOST_ID, HOME_STAGE_ID, HOME_EMBLEM_ID, WATERMARK_ID, SIDECAR_GUIDE_ID, HOME_WORKSHOP_ID, FIRST_RUN_HINT_ID, LIGHT_GACHA_ID, LIGHT_CRYSTAL_CANVAS_ID, PRIVACY_WS_BTN_ID]) {
          const n = document.getElementById(id);
          if (n) n.remove();
        }
        document.querySelectorAll('[data-gk-fg]').forEach((el) => el.removeAttribute('data-gk-fg'));
        clearHostMarkerClasses();
      clearUnifiedHiveMenuEntries();
        syncWallpaperLayer();
        syncNightLamp();
        return;
      }

      ensureThemeStyleTag();
      reportHostScheme(getHostScheme());
      const presetId = resolveEffectivePresetId();
      const presetObj = THEME_PRESETS[presetId] || THEME_PRESETS['nebula-day'];
      const roleId = resolveActiveRoleId(activity);
      const pal = ROLE_PALETTES[roleId] || ROLE_PALETTES.neon;
      const rawInt = cfg.themeIntensity || 'optical-neko';
      const intensity = rawInt === 'balanced' ? 'optical-neko' : rawInt;
      const spinnerStyle = cfg.spinnerStyle || 'role-motif';
      const navigatorStyle = cfg.navigatorStyle || 'prism-capsule';
      const localMrStyle = (() => {
        try { return localStorage.getItem('gemineko_model_reasoning_style_v2') || ''; } catch { return ''; }
      })();
      const validMrSet = new Set(['constellation', 'astrolabe-arc', 'gravity-core', 'crystal-array', 'native']);
      const rawMrStyle = validMrSet.has(cfg.modelReasoningStyle)
        ? cfg.modelReasoningStyle
        : (validMrSet.has(localMrStyle) ? localMrStyle : (cfg.modelReasoningStyle || 'constellation'));
      const legacyMrMap = {
        'neko-astral': 'constellation',
        'crystal-glass': 'gravity-core',
        'tactical-card': 'crystal-array',
        'horology-vernier': 'crystal-array',
      };
      const modelReasoningStyle = legacyMrMap[rawMrStyle] || rawMrStyle;

      setAttrIfChanged(root, 'data-gk-theme', presetId);
      setAttrIfChanged(root, 'data-gk-scheme', presetObj.scheme);
      setAttrIfChanged(root, 'data-gk-role', roleId);
      setAttrIfChanged(root, 'data-gk-intensity', intensity);
      setAttrIfChanged(root, 'data-gk-spinner', spinnerStyle);
      setAttrIfChanged(root, 'data-gk-nav', navigatorStyle);
      setAttrIfChanged(root, 'data-gk-model-style', modelReasoningStyle);
      setAttrIfChanged(root, 'data-gk-radius', cfg.cornerRadius || 'soft');
      setAttrIfChanged(root, 'data-gk-motion', cfg.motionLevel || 'standard');
      setAttrIfChanged(root, 'data-gk-focus', cfg.focusMode ? '1' : '0');
      setAttrIfChanged(root, 'data-gk-privacy-workspaces', cfg.privacyHideWorkspaces ? '1' : '0');
      setAttrIfChanged(root, 'data-gk-active', activity?.active ? '1' : '0');
      setAttrIfChanged(root, 'data-gk-smooth', cfg.workbench?.smoothScroll !== false && getMotionEnabled() ? '1' : '0');
      setAttrIfChanged(root, 'data-gk-accent-on', cfg.accentMode === 'off' ? '0' : '1');
      setAttrIfChanged(root, 'data-gk-wallpaper', cfg.wallpaper?.mode && cfg.wallpaper.mode !== 'off' ? 'on' : 'off');

      const amp = Math.max(0.2, Math.min(1.25, (Number(cfg.ambientIntensity) || 85) / 100));
      setCssVarIfChanged(root, '--gk-role-primary', pal.primary);
      setCssVarIfChanged(root, '--gk-role-accent2', pal.accent2);
      setCssVarIfChanged(root, '--gk-role-accent3', pal.accent3);
      setCssVarIfChanged(root, '--gk-role-glow', pal.glow);
      setCssVarIfChanged(root, '--gk-role-gradient', pal.gradient);
      setCssVarIfChanged(root, '--gk-role-spark', pal.sparkColor || pal.primary);
      setCssVarIfChanged(root, '--gk-role-tint', presetObj.scheme === 'dark' ? (pal.tintDark || 'rgba(99,102,241,0.16)') : (pal.tintLight || 'rgba(99,102,241,0.09)'));
      setCssVarIfChanged(root, '--gk-catnest-pattern', resolvePatternUrl(roleId, presetObj.scheme, intensity));
      setCssVarIfChanged(root, '--gk-spinner-role-svg', ROLE_SPINNERS[roleId] || ROLE_SPINNERS.neon);
      setCssVarIfChanged(root, '--gk-spinner-paw-svg', PAW_SPINNERS[roleId] || PAW_SPINNERS.neon);
      setCssVarIfChanged(root, '--gk-aurora-1', pal.aurora1);
      setCssVarIfChanged(root, '--gk-aurora-2', pal.aurora2);
      setCssVarIfChanged(root, '--gk-aurora-3', pal.aurora3);
      setCssVarIfChanged(root, '--gk-ambient-alpha', String(amp.toFixed(2)));
      setCssVarIfChanged(root, '--gk-watermark-opacity', String(cfg.watermark?.opacity ?? 0.14));
      const hostScale = Math.max(85, Math.min(135, Math.round(Number(cfg.typography?.hostFontScale) || 100)));
      if (hostScale !== 100) {
        setAttrIfChanged(root, 'data-gk-font-scaled', '1');
        setCssVarIfChanged(root, '--gk-host-font-scale', (hostScale / 100).toFixed(3));
      } else {
        if (typeof root.getAttribute !== 'function' || root.getAttribute('data-gk-font-scaled') !== null) {
          root.removeAttribute?.('data-gk-font-scaled');
        }
        if (typeof root.style?.getPropertyValue !== 'function' || root.style.getPropertyValue('--gk-host-font-scale')) {
          root.style?.removeProperty?.('--gk-host-font-scale');
        }
      }
      const dockCfg = getDockConfig();
      setCssVarIfChanged(root, '--gk-dock-cat-size', \`\${dockCfg.catSize}px\`);
      setCssVarIfChanged(root, '--gk-dock-badge-scale', (dockCfg.badgeScale / 100).toFixed(3));

      lastAppliedRole = roleId;
      lastAppliedActive = Boolean(activity?.active);

      syncBodyThemeClass(presetObj.scheme);
      if (!activityOnly) {
        syncBrowserHoleFlag(root);
        syncCommunityPackLayer(root);
        syncWidgetPacksLayer(root, presetObj.scheme);
        syncHostMarkerClasses();
        syncConvAurora();
        syncForegroundStacking();
      }
      syncCornerWatermark(activity, roleId);
      if (!activityOnly) {
        syncHomeBrandEmblem();
        syncHomeStage();
      }
      syncAskQuestionStage(roleId);
      if (!activityOnly) {
        syncWallpaperLayer();
        syncNightLamp();
        document.getElementById('gemineko-paw-outline-fab')?.remove();
        document.getElementById('gemineko-paw-outline-pop')?.remove();
        syncUnifiedHiveMenuEntry();
        syncLightCrystalStyle(root, presetObj.scheme);
      }
      syncComposerBreath(activity);
    }

    /** 动态生成光滑凸面玻璃位移法线贴图并注入 SVG feDisplacementMap（中央 68% 零畸变保字锐利，四周 16% 倒角真实液态物理折射） */
    function ensureLiquidRefractionSvg() {
      if (typeof document === 'undefined' || !document.body) return;
      if (document.getElementById(LIGHT_LENS_SVG_ID)) return;
      let dataUrl = '';
      try {
        const N = 128;
        const off = document.createElement('canvas');
        off.width = N;
        off.height = N;
        const ctx2 = off.getContext ? off.getContext('2d') : null;
        if (ctx2 && typeof ctx2.createImageData === 'function') {
          const img = ctx2.createImageData(N, N);
          const d = img.data;
          const rim = 0.16;
          for (let y = 0; y < N; y++) {
            const ny = (y + 0.5) / N;
            const tT = Math.max(0, 1 - ny / rim);
            const tB = Math.max(0, 1 - (1 - ny) / rim);
            const gy = (tT * tT * (3 - 2 * tT)) - (tB * tB * (3 - 2 * tB));
            for (let x = 0; x < N; x++) {
              const nx = (x + 0.5) / N;
              const tL = Math.max(0, 1 - nx / rim);
              const tR = Math.max(0, 1 - (1 - nx) / rim);
              const gx = (tL * tL * (3 - 2 * tL)) - (tR * tR * (3 - 2 * tR));
              const idx = (y * N + x) * 4;
              d[idx] = Math.max(0, Math.min(255, Math.round(128 + gx * 112)));
              d[idx + 1] = Math.max(0, Math.min(255, Math.round(128 + gy * 112)));
              d[idx + 2] = 128;
              d[idx + 3] = 255;
            }
          }
          ctx2.putImageData(img, 0, 0);
          dataUrl = off.toDataURL('image/png');
        }
      } catch {}
      if (!dataUrl) return;
      const ns = 'http://www.w3.org/2000/svg';
      const svg = document.createElementNS(ns, 'svg');
      svg.id = LIGHT_LENS_SVG_ID;
      svg.setAttribute('aria-hidden', 'true');
      svg.style.cssText = 'position:fixed;width:0;height:0;pointer-events:none;overflow:hidden;visibility:hidden;';
      svg.innerHTML =
        '<defs>' +
          '<filter id="gk-liquid-lens" x="0%" y="0%" width="100%" height="100%" color-interpolation-filters="sRGB">' +
            '<feImage preserveAspectRatio="none" result="dm" href="' + dataUrl + '"/>' +
            '<feDisplacementMap in="SourceGraphic" in2="dm" scale="16" xChannelSelector="R" yChannelSelector="G"/>' +
          '</filter>' +
          '<filter id="gk-liquid-lens-soft" x="0%" y="0%" width="100%" height="100%" color-interpolation-filters="sRGB">' +
            '<feImage preserveAspectRatio="none" result="dm2" href="' + dataUrl + '"/>' +
            '<feDisplacementMap in="SourceGraphic" in2="dm2" scale="9" xChannelSelector="R" yChannelSelector="G"/>' +
          '</filter>' +
        '</defs>';
      document.body.appendChild(svg);
    }

    /** 浅色光学晶面：销毁当前形态的 Canvas 与 SVG 液态折射滤镜（先 stop() 取消 RAF/监听，再移除节点） */
    function teardownLightCrystalCanvas() {
      const stopFn = lightCrystalStop;
      lightCrystalStop = null;
      lightCrystalActiveId = '';
      if (typeof stopFn === 'function') {
        try { stopFn(); } catch {}
      }
      const cv = document.getElementById(LIGHT_CRYSTAL_CANVAS_ID);
      if (cv) cv.remove();
      const svg = document.getElementById(LIGHT_LENS_SVG_ID);
      if (svg) svg.remove();
    }

    function syncBrowserHoleFlag(rootEl) {
      const root = rootEl || document.documentElement;
      const hasHole = !!document.querySelector('[data-has-browser-hole="true"]');
      lightCrystalHole = hasHole;
      lightCrystalHoleTs = Date.now();
      if (root) {
        const cur = typeof root.getAttribute === 'function' ? root.getAttribute('data-gk-has-browser-hole') : null;
        if (hasHole) {
          if (cur !== '1') root.setAttribute?.('data-gk-has-browser-hole', '1');
        } else if (cur !== null) {
          root.removeAttribute?.('data-gk-has-browser-hole');
        }
      }
      return hasHole;
    }

    function clearHostMarkerClasses() {
      document.querySelectorAll('.gk-overview-host').forEach((el) => el.classList.remove('gk-overview-host'));
      document.querySelectorAll('.gk-row-spinning').forEach((el) => el.classList.remove('gk-row-spinning'));
      document.querySelectorAll('.gk-nav-card-popup').forEach((el) => el.classList.remove('gk-nav-card-popup'));
      for (const attr of [
        'data-gk-side-panel-glass',
        'data-gk-crystal-pass',
        'data-gk-quick-launch',
        'data-gk-sp-search',
        'data-gk-sp-search-input',
        'data-gk-sp-item',
        'data-gk-pane-tab',
        'data-gk-pane-action-btn',
        'data-gk-overview-toggle-active',
        'data-gk-overview-item',
        'data-gk-msg-action-btn',
        'data-gk-msg-timestamp',
        'data-gk-file-pill',
        'data-gk-swarm-chip',
        'data-gk-swarm-slash-row',
        'data-gk-swarm-bee-hidden',
        'data-gk-title-brand',
        'data-gk-sb-top-group',
        'data-gk-sb-top-btn',
        'data-gk-sb-nav-btn',
        'data-gk-sb-section',
        'data-gk-sb-section-btn',
        'data-gk-privacy-ws',
        'data-gk-privacy-ws-scroll',
      ]) {
        document.querySelectorAll('[' + attr + ']').forEach((el) => el.removeAttribute(attr));
      }
      document.querySelectorAll('img.gk-swarm-chip-neko').forEach((img) => img.remove());
      document.querySelectorAll('img[data-gk-swarm-bee-swapped="1"]').forEach((img) => {
        if (img.dataset?.gkOrigSrc) img.src = img.dataset.gkOrigSrc;
        img.removeAttribute('data-gk-swarm-bee-swapped');
        if (img.dataset) delete img.dataset.gkOrigSrc;
      });
      document.documentElement?.removeAttribute?.('data-gk-overview-open');
    }

    function syncHostMarkerClasses() {
      // ==================== Phase 1: READ-ONLY（批量读取 DOM 与几何，禁止任何样式/属性/节点写入以消除布局抖动） ====================
      // 1. 猫窝总览宿主与展开状态
      const overviewHosts = new Set();
      const overviewPanels = [...document.querySelectorAll('[data-testid="overview-panel"]')];
      overviewPanels.forEach((panel) => {
        const p = panel.parentElement;
        if (p && p.tagName === 'DIV') {
          overviewHosts.add(p);
        }
      });
      const overviewOpen = overviewPanels.length > 0;

      // 2. 侧栏运行态会话行
      const spinningRows = new Set();
      document.querySelectorAll('[data-testid="status-loading-spinner"]').forEach((sp) => {
        const row = sp.closest?.('[data-testid="conversation-row-sidebar"]');
        if (row) spinningRows.add(row);
      });

      // 3. 轮次导航悬停预览卡片容器
      const navPopups = new Set();
      document.querySelectorAll('[data-testid="conversation-navigator-card"]').forEach((card) => {
        const host = card.closest?.('[data-hover-card-popup]') || (card.parentElement?.classList?.contains('agy-overlay') ? card.parentElement : null);
        if (host) navPopups.add(host);
      });

      // 4. 右侧安全玻璃面板与「+ 新建标签页 / 快捷启动面板」（严格避让 Browser Hole / Sidecar iframe / Monaco / Terminal）
      const sidePanelGlassSet = new Set();
      const quickLaunchPanels = new Set();
      const spSearchWraps = new Set();
      const spSearchInputs = new Set();
      const spItems = new Set();
      const QUICK_LAUNCH_RE = /(?:Review Changes|爪印审阅|Open File|打开文件|Side Question|支线快问|Terminal|喵令终端|Plugins|猫窝插件|Browser|浏览器|Search or enter a URL|搜索工作区或输入网址)/i;
      document.querySelectorAll('[data-side-panel-body]').forEach((sp) => {
        const unsafe = sp.getAttribute?.('data-has-browser-hole') === 'true'
          || Boolean(sp.querySelector?.('[data-has-browser-hole="true"], webview, iframe[data-testid="sidecar-iframe"]'));
        if (unsafe) return;
        sidePanelGlassSet.add(sp);
        const hasEmbeddedSurface = Boolean(sp.querySelector?.('.monaco-editor, iframe, webview, .xterm'));
        if (hasEmbeddedSurface) return;
        const searchInput = sp.querySelector?.('input[type="text"], input[type="search"], input[type="url"], input:not([type])');
        const hasQuickRows = Boolean(searchInput || sp.querySelector?.('.gk-unified-hive-entry') || QUICK_LAUNCH_RE.test(String(sp.textContent || '')));
        if (!hasQuickRows) return;
        quickLaunchPanels.add(sp);

        if (searchInput) {
          spSearchInputs.add(searchInput);
          let cur = searchInput.parentElement;
          let steps = 0;
          let pickedWrap = null;
          while (cur && cur !== sp && steps < 3) {
            const cls = typeof cur.className === 'string' ? cur.className : '';
            const r = cur.getBoundingClientRect ? cur.getBoundingClientRect() : { width: 0, height: 0 };
            const validH = r.height === 0 || (r.height >= 24 && r.height <= 64);
            const hasSvg = Boolean(cur.querySelector?.('svg'));
            if (validH && (hasSvg || /(?:rounded|border|flex|input|search)/i.test(cls))) {
              pickedWrap = cur;
              if (hasSvg) break;
            }
            cur = cur.parentElement;
            steps += 1;
          }
          if (pickedWrap) spSearchWraps.add(pickedWrap);
        }

        (sp.querySelectorAll?.('button, [role="button"], [role="menuitem"], [role="option"], [data-radix-collection-item], a') || []).forEach((row) => {
          if (row.classList?.contains('gk-unified-hive-entry') || isSelfOverlayEl(row)) return;
          if (row.closest?.('[data-gk-sp-search="1"]') || (spSearchWraps.size > 0 && [...spSearchWraps].some((w) => w.contains?.(row)))) return;
          if (row.children && row.children.length > 8) return;
          const r = row.getBoundingClientRect ? row.getBoundingClientRect() : { width: 0, height: 0 };
          if (r.width > 0 && (r.width < 90 || r.height < 20 || r.height > 72)) return;
          spItems.add(row);
        });
      });

      // 5. 方案 B 顶部「分屏标签栏」与顶栏操作图标 / 总览展开激活态（严格排除左侧边栏与自家浮层）
      const activeOverviewToggles = new Set();
      if (overviewOpen) {
        document.querySelectorAll('[data-testid="pane-titlebar-toolbar"]').forEach((bar) => {
          if (bar.closest?.('aside.bg-sidebar') || isSelfOverlayEl(bar)) return;
          const barBtns = [...(bar.querySelectorAll?.('button, [role="button"]') || [])];
          const semanticHits = barBtns.filter((btn) => {
            if (btn.getAttribute?.('aria-haspopup') === 'menu') return false;
            const meta = [
              btn.getAttribute?.('data-testid') || '',
              btn.getAttribute?.('aria-label') || '',
              btn.getAttribute?.('title') || '',
            ].join(' ');
            return /(?:overview|总览)/i.test(meta) || btn.getAttribute?.('aria-pressed') === 'true' || btn.getAttribute?.('data-state') === 'open';
          });
          if (semanticHits.length > 0) {
            semanticHits.forEach((b) => activeOverviewToggles.add(b));
            return;
          }
          const menuBtn = bar.querySelector?.('button[aria-haspopup="menu"]');
          if (menuBtn && menuBtn.nextElementSibling && menuBtn.nextElementSibling.matches?.('button, [role="button"]')) {
            activeOverviewToggles.add(menuBtn.nextElementSibling);
            return;
          }
          const iconBtns = barBtns.filter((b) => {
            if (b.getAttribute?.('aria-haspopup') === 'menu' || b.getAttribute?.('role') === 'tab') return false;
            const r = b.getBoundingClientRect ? b.getBoundingClientRect() : { width: 0, height: 0 };
            return r.width === 0 || (r.width >= 18 && r.width <= 44 && r.height >= 18 && r.height <= 40);
          });
          if (iconBtns.length > 0) activeOverviewToggles.add(iconBtns[iconBtns.length - 1]);
        });
      }

      const paneTabStates = new Map();
      const paneActionBtns = new Set();
      document.querySelectorAll('[role="tablist"]').forEach((tl) => {
        if (tl.closest?.('aside.bg-sidebar, [data-testid="conversation-view"], [data-testid="title-menu-bar"]') || isSelfOverlayEl(tl)) return;
        const scanScope = (tl.parentElement && (!tl.parentElement.getBoundingClientRect || tl.parentElement.getBoundingClientRect().height <= 64))
          ? tl.parentElement
          : tl;
        (scanScope.querySelectorAll?.('[role="tab"], button, [role="button"]') || []).forEach((btn) => {
          if (isSelfOverlayEl(btn)) return;
          if (btn.getAttribute?.('role') === 'tab' || isNativeTabSelected(btn)) {
            paneTabStates.set(btn, isNativeTabSelected(btn) ? 'active' : 'idle');
          } else {
            const r = btn.getBoundingClientRect ? btn.getBoundingClientRect() : { width: 0, height: 0 };
            if (r.width === 0 || (r.width >= 16 && r.width <= 44 && r.height >= 16 && r.height <= 40)) {
              paneActionBtns.add(btn);
            }
          }
        });
      });
      document.querySelectorAll('[data-side-panel-body]').forEach((sp) => {
        const paneHeader = sp.previousElementSibling;
        if (!paneHeader || paneHeader.closest?.('aside.bg-sidebar') || isSelfOverlayEl(paneHeader)) return;
        const hr = paneHeader.getBoundingClientRect ? paneHeader.getBoundingClientRect() : { height: 0 };
        if (hr.height > 64) return;
        (paneHeader.querySelectorAll?.('button, [role="tab"], [role="button"]') || []).forEach((btn) => {
          if (isSelfOverlayEl(btn)) return;
          const isTab = btn.getAttribute?.('role') === 'tab'
            || Boolean(btn.hasAttribute?.('aria-selected'))
            || btn.getAttribute?.('data-state') === 'active'
            || btn.getAttribute?.('data-active') === 'true'
            || Boolean(String(btn.textContent || '').trim().length >= 2 && !btn.matches?.('[aria-label*="Close" i], [aria-label*="关闭"]'));
          if (isTab && !paneTabStates.has(btn)) {
            paneTabStates.set(btn, isNativeTabSelected(btn) ? 'active' : 'idle');
          } else if (!isTab) {
            paneActionBtns.add(btn);
          }
        });
      });

      // 5.5 外框微控件包（chrome-controls）按需精准标记（默认 native 时跳过扫描并清空标记，零开销）
      const titleBrandItems = new Set();
      const sbTopGroups = new Set();
      const sbTopBtns = new Set();
      const sbNavBtns = new Set();
      const sbSections = new Set();
      const sbSectionBtns = new Set();
      const chromeAttr = String(document.documentElement?.getAttribute?.('data-gk-chrome-controls') || '').trim().toLowerCase();
      const activeChromePackId = String(cfg?.activeWidgetPacks?.['chrome-controls']?.id || cfg?.widgetSlots?.['chrome-controls'] || 'native').trim().toLowerCase();
      const chromeControlsOn = (chromeAttr && chromeAttr !== 'native') || activeChromePackId !== 'native';
      if (chromeControlsOn) {
        const firstTitleItem = document.querySelector('[data-testid="title-menu-bar"] [data-testid="title-menu-bar-item"]');
        if (firstTitleItem) titleBrandItems.add(firstTitleItem);
      }
      const sidebarAnchor = chromeControlsOn
        ? document.querySelector('[data-testid="new-conversation-button"], [data-testid="automations-button"], [data-testid="app-icon-new-conversation-button"]')
        : null;
      const sidebarRoot = chromeControlsOn
        ? (
          sidebarAnchor?.closest?.('aside, nav, .bg-sidebar')
          || document.querySelector('aside.bg-sidebar')
          || document.querySelector('div.h-full.bg-sidebar')
          || document.querySelector('aside')
        )
        : null;
      if (chromeControlsOn && sidebarRoot && typeof sidebarRoot.querySelectorAll === 'function') {
        const appLogoBtn = sidebarRoot.querySelector('[data-testid="app-icon-new-conversation-button"]')
          || document.querySelector('[data-testid="app-icon-new-conversation-button"]');
        if (appLogoBtn) {
          let row = appLogoBtn.parentElement;
          for (let depth = 0; depth < 5 && row && row !== document.body; depth++) {
            const r = row.getBoundingClientRect ? row.getBoundingClientRect() : { width: 0, height: 0 };
            const btns = [...(row.querySelectorAll?.('button, [role="button"]') || [])].filter((b) => {
              if (b === appLogoBtn || isSelfOverlayEl(b)) return false;
              const br = b.getBoundingClientRect ? b.getBoundingClientRect() : { width: 0, height: 0 };
              return br.width === 0 || (br.width <= 46 && br.height <= 46);
            });
            if (btns.length >= 2 && (r.height === 0 || r.height <= 64) && (r.width === 0 || r.width <= 440)) {
              btns.forEach((b) => sbTopBtns.add(b));
              const commonParent = btns[0]?.parentElement;
              if (commonParent && !commonParent.contains(appLogoBtn) && btns.every((b) => commonParent.contains(b))) {
                const gr = commonParent.getBoundingClientRect ? commonParent.getBoundingClientRect() : { height: 0 };
                if (gr.height === 0 || gr.height <= 44) sbTopGroups.add(commonParent);
              }
              break;
            }
            row = row.parentElement;
          }
        }

        const SB_NAV_RE = /(?:Automations|自动托管喵|自动任务|Customizations|猫窝装扮|定制|自定义设置|Settings|猫窝设置)/i;
        const autoBtn = sidebarRoot.querySelector('[data-testid="automations-button"]');
        const setBtn = sidebarRoot.querySelector('[data-testid="settings-button"]');
        if (autoBtn) sbNavBtns.add(autoBtn);
        if (setBtn) sbNavBtns.add(setBtn);
        const tryAddNavCand = (el) => {
          if (!el || isSelfOverlayEl(el)) return;
          if (el.matches?.('[data-testid="new-conversation-button"], [data-testid="app-icon-new-conversation-button"], [data-testid="project-header"], [data-testid="conversation-row-sidebar"], .agy-sidebar-row')) return;
          if (el.querySelector?.('[data-testid="project-header"], [data-testid="conversation-row-sidebar"]')) return;
          const r = el.getBoundingClientRect ? el.getBoundingClientRect() : { height: 0 };
          if (r.height > 0 && (r.height < 22 || r.height > 48)) return;
          sbNavBtns.add(el);
        };
        if (autoBtn) {
          const sib = autoBtn.nextElementSibling;
          if (sib) {
            const target = sib.matches?.('button, a, [role="button"]') ? sib : (sib.querySelector?.('button, a, [role="button"]') || sib);
            if (target && !target.querySelector?.('[data-testid="project-header"], [data-testid="section-header"]')) {
              const stxt = String(target.textContent || '').trim();
              if (stxt.length >= 2 && stxt.length <= 28 && !/^(?:Projects|猫窝项目|项目|Workspaces|工作区)$/i.test(stxt)) {
                tryAddNavCand(target);
              }
            }
          }
          const parentSib = autoBtn.parentElement?.nextElementSibling;
          if (parentSib && sbNavBtns.size < 3) {
            const target = parentSib.matches?.('button, a, [role="button"]') ? parentSib : parentSib.querySelector?.('button, a, [role="button"]');
            if (target && SB_NAV_RE.test(String(target.textContent || '').trim())) {
              tryAddNavCand(target);
            }
          }
        }
        sidebarRoot.querySelectorAll('button, a, [role="button"], [tabindex="0"]').forEach((el) => {
          if (isSelfOverlayEl(el)) return;
          const tid = el.getAttribute?.('data-testid') || '';
          const txt = String(el.textContent || '').trim();
          if (tid === 'automations-button' || tid === 'settings-button' || /customization/i.test(tid) || (txt.length <= 24 && SB_NAV_RE.test(txt))) {
            tryAddNavCand(el);
          }
        });

        const isVirtualRowEl = (node) => {
          if (!node) return false;
          if (node.hasAttribute?.('data-index')) return true;
          const st = String(node.getAttribute?.('style') || '');
          return /position\\s*:\\s*absolute|translateY\\s*\\(/i.test(st);
        };
        const firstProjectHdr = sidebarRoot.querySelector('[data-testid="project-header"]');
        const secHeaders = new Set();
        sidebarRoot.querySelectorAll('[data-testid="section-header"]').forEach((el) => {
          if (!isVirtualRowEl(el) && !el.querySelector?.('[data-testid="project-header"], [data-testid="conversation-row-sidebar"]')) {
            secHeaders.add(el);
          }
        });
        const SEC_TXT_RE = /^(?:Projects|猫窝项目|项目)$/i;
        sidebarRoot.querySelectorAll('div, span, h2, h3, p, label').forEach((el) => {
          if (isSelfOverlayEl(el) || el.closest?.('[data-testid="project-header"], [data-testid="conversation-row-sidebar"], button, a')) return;
          if (el.children && el.children.length > 1) return;
          if (firstProjectHdr && (firstProjectHdr.compareDocumentPosition(el) & 4)) return;
          const txt = String(el.textContent || '').trim();
          if (!SEC_TXT_RE.test(txt)) return;
          let hostRow = el;
          let cur = el.parentElement;
          for (let d = 0; d < 3 && cur && cur !== sidebarRoot; d++) {
            if (isVirtualRowEl(cur) || cur.querySelector?.('[data-testid="project-header"], [data-testid="conversation-row-sidebar"]')) break;
            const cr = cur.getBoundingClientRect ? cur.getBoundingClientRect() : { height: 0 };
            if (cr.height > 0 && cr.height > 46) break;
            if (cur.querySelector?.('button, [role="button"]')) {
              hostRow = cur;
              break;
            }
            cur = cur.parentElement;
          }
          if (!isVirtualRowEl(hostRow)) secHeaders.add(hostRow);
        });
        secHeaders.forEach((sec) => {
          if (isSelfOverlayEl(sec)) return;
          sbSections.add(sec);
          const btnScope = sec.querySelector?.('button, [role="button"]')
            ? sec
            : ((sec.parentElement && (!sec.parentElement.getBoundingClientRect || sec.parentElement.getBoundingClientRect().height <= 48)) ? sec.parentElement : sec);
          (btnScope.querySelectorAll?.('button, [role="button"]') || []).forEach((b) => {
            if (isSelfOverlayEl(b)) return;
            const br = b.getBoundingClientRect ? b.getBoundingClientRect() : { width: 0, height: 0 };
            if (br.width === 0 || (br.width <= 40 && br.height <= 40)) sbSectionBtns.add(b);
          });
        });
      }

      // 5.6 脱敏录屏模式：独立扫描侧边栏工作区、项目与会话列表（不依赖 chrome-controls 开关，零误伤顶部/底部常驻栏）
      const privacyWsEls = new Set();
      const privacyWsScrolls = new Set();
      const privacySbAnchor = document.querySelector('[data-testid="new-conversation-button"], [data-testid="automations-button"], [data-testid="settings-button"]');
      const privacySidebarRoot = sidebarRoot
        || privacySbAnchor?.closest?.('aside, nav, .bg-sidebar')
        || document.querySelector('aside.bg-sidebar')
        || document.querySelector('div.h-full.bg-sidebar')
        || document.querySelector('aside');
      if (privacySidebarRoot && typeof privacySidebarRoot.querySelectorAll === 'function') {
        const KEEP_SB_SEL = '[data-testid="new-conversation-button"], [data-testid="automations-button"], [data-testid="settings-button"], [data-testid="app-icon-new-conversation-button"], #' + PRIVACY_WS_BTN_ID;
        const SB_KEEP_TXT_RE = /^(?:New Conversation|开启新喵聊|新对话|Automations|自动托管喵|自动任务|Customizations|猫窝装扮|定制|自定义设置|Settings|猫窝设置|Plugins|猫窝插件|Inbox|收件箱)$/i;
        const keepNavEls = new Set();
        privacySidebarRoot.querySelectorAll('button, a, [role="button"]').forEach((el) => {
          if (el.matches?.(KEEP_SB_SEL)) {
            keepNavEls.add(el);
            return;
          }
          const txt = String(el.textContent || '').trim();
          if (txt && txt.length <= 24 && SB_KEEP_TXT_RE.test(txt)) {
            keepNavEls.add(el);
          }
        });
        const isSafePrivacyNode = (el) => {
          if (!el || el === privacySidebarRoot || isSelfOverlayEl(el)) return false;
          if (el.matches?.(KEEP_SB_SEL) || el.querySelector?.(KEEP_SB_SEL)) return false;
          for (const keepEl of keepNavEls) {
            if (el === keepEl || el.contains?.(keepEl)) return false;
          }
          return true;
        };

        // (a) 所有 [data-testid="section-header"]（猫窝项目 / Projects / 工作区 / 对话列表）
        privacySidebarRoot.querySelectorAll('[data-testid="section-header"]').forEach((sec) => {
          if (!isSafePrivacyNode(sec)) return;
          privacyWsEls.add(sec);
          let highestSafe = sec;
          let cur = sec.parentElement;
          while (cur && cur !== privacySidebarRoot && isSafePrivacyNode(cur)) {
            highestSafe = cur;
            cur = cur.parentElement;
          }
          if (highestSafe) privacyWsEls.add(highestSafe);
        });

        // (b) 所有工作区项目头、会话行及虚拟滚动行所属的整块滚动列表容器（保持 flex 占位，底部「猫窝设置」不跑位）
        privacySidebarRoot.querySelectorAll('[data-testid="project-header"], [data-testid="conversation-row-sidebar"], .agy-sidebar-row, [data-index]').forEach((seed) => {
          if (isSafePrivacyNode(seed)) privacyWsEls.add(seed);
          let highestSafe = null;
          let cur = seed.parentElement;
          while (cur && cur !== privacySidebarRoot) {
            if (!isSafePrivacyNode(cur)) break;
            highestSafe = cur;
            cur = cur.parentElement;
          }
          if (highestSafe) {
            privacyWsScrolls.add(highestSafe);
            privacyWsEls.add(highestSafe);
          }
        });

        // (c) 兜底：匹配 Projects / Workspaces / Conversations / 猫窝项目 / 工作区 / 对话列表 / See all 等文本节点所在安全容器
        const PRIVACY_LABEL_RE = /^(?:Projects|Workspaces|Conversations|Add Project|See all|More|No conversations|猫窝项目|项目|工作区|对话列表|新添猫窝项目|查看全部|暂无对话)$/i;
        privacySidebarRoot.querySelectorAll('div, section, ul, ol, button, span, h2, h3, p').forEach((el) => {
          if (!isSafePrivacyNode(el)) return;
          if (el.children && el.children.length > 3) return;
          const txt = String(el.textContent || '').trim();
          if (!txt || txt.length > 36 || !PRIVACY_LABEL_RE.test(txt)) return;
          privacyWsEls.add(el);
          let highestSafe = el;
          let cur = el.parentElement;
          while (cur && cur !== privacySidebarRoot && isSafePrivacyNode(cur)) {
            highestSafe = cur;
            cur = cur.parentElement;
          }
          if (highestSafe) privacyWsEls.add(highestSafe);
        });
      }

      // 6. 方案 B 猫窝总览行项统一标记
      const overviewItems = new Set();
      overviewPanels.forEach((panel) => {
        const headerEl = panel.firstElementChild;
        (panel.querySelectorAll?.('button, [role="button"], [role="menuitem"], a') || []).forEach((row) => {
          if (row.classList?.contains('gk-unified-hive-entry') || isSelfOverlayEl(row)) return;
          if (headerEl && headerEl.contains?.(row)) return;
          const r = row.getBoundingClientRect ? row.getBoundingClientRect() : { width: 0, height: 0 };
          if (r.width > 0 && (r.width < 90 || r.height < 20 || r.height > 64)) return;
          overviewItems.add(row);
        });
      });

      // 7. 方案 B 主对话区微控件标记
      const msgActionBtns = new Set();
      const msgTimestamps = new Set();
      const filePills = new Set();
      const TIMESTAMP_RE = /^(?:刚刚|刚才喵?|\\d+\\s*(?:秒|分钟|小时|天)前喵?|just now|\\d+\\s*(?:s|m|h|d|sec|min|hr|day)s?\\s*ago)$/i;
      const ACTION_META_RE = /(?:copy|复制|good|bad|thumb|feedback|upvote|downvote|赞|踩|好评|差评)/i;
      const convView = document.querySelector('[data-testid="conversation-view"]');
      if (convView && typeof convView.querySelectorAll === 'function') {
        const composerEl = document.getElementById('antigravity.agentSidePanelInputBox');
        convView.querySelectorAll('[data-testid="planner-response-text"], [data-testid="agent-response"]').forEach((resp) => {
          (resp.querySelectorAll?.('a[href^="file:"], a[data-testid*="file" i], button[data-testid*="file" i]') || []).forEach((fp) => {
            if (!fp.closest?.('.monaco-editor')) filePills.add(fp);
          });
          const footerCands = [];
          if (resp.nextElementSibling && (!composerEl || !resp.nextElementSibling.contains?.(composerEl))) {
            footerCands.push(resp.nextElementSibling);
          }
          const respParentNext = resp.parentElement?.nextElementSibling;
          if (respParentNext && (!composerEl || !respParentNext.contains?.(composerEl))) {
            footerCands.push(respParentNext);
          }
          if (resp.getAttribute?.('data-testid') === 'agent-response') {
            footerCands.push(resp);
          }
          for (const foot of footerCands) {
            const btns = [...(foot.querySelectorAll?.('button') || [])].filter((b) => {
              if (b.classList?.contains('gk-code-fold-btn') || b.closest?.('.monaco-editor, [id="antigravity.agentSidePanelInputBox"]')) return false;
              const meta = (b.getAttribute?.('aria-label') || '') + ' ' + (b.getAttribute?.('title') || '') + ' ' + (b.getAttribute?.('data-testid') || '');
              if (ACTION_META_RE.test(meta)) return true;
              const r = b.getBoundingClientRect ? b.getBoundingClientRect() : { width: 0, height: 0 };
              const compact = r.width === 0 ? Boolean(b.querySelector?.('svg') && !(b.textContent || '').trim()) : (r.width <= 38 && r.height <= 36 && Boolean(b.querySelector?.('svg')));
              return compact && foot !== resp;
            });
            if (btns.length === 0) continue;
            btns.forEach((b) => msgActionBtns.add(b));
            const barScope = btns[0].parentElement?.parentElement || btns[0].parentElement || foot;
            if (barScope && barScope !== convView) {
              (barScope.querySelectorAll?.('span, time, div') || []).forEach((t) => {
                if (t.children && t.children.length > 0) return;
                const txt = String(t.textContent || '').trim();
                if (txt.length >= 2 && txt.length <= 24 && TIMESTAMP_RE.test(txt)) {
                  msgTimestamps.add(t);
                }
              });
            }
          }
        });
      }

      // 7.5 采集 /swarm 芯片与斜杠补全菜单行（延后到 Phase 2 统一替换图标与写属性）
      const swarmChips = new Set();
      const swarmSlashRows = new Set();
      document.querySelectorAll('[data-testid="user-message-bubble"], .agy-user-bubble, #antigravity\\\\.agentSidePanelInputBox').forEach((scope) => {
        if (!/swarm/i.test(scope.textContent || '')) return;
        (scope.querySelectorAll?.('span, button, a, code, div') || []).forEach((el) => {
          if (isSelfOverlayEl(el) || el.children.length > 4) return;
          const txt = String(el.textContent || '').trim();
          if (!/^\\/?swarm$/i.test(txt)) return;
          if (!el.querySelector?.('img, svg')) return;
          const r = el.getBoundingClientRect ? el.getBoundingClientRect() : { height: 0 };
          if (r.height > 0 && r.height > 40) return;
          swarmChips.add(el);
        });
      });
      document.querySelectorAll('[role="listbox"], [role="menu"], [role="dialog"], .agy-overlay, [cmdk-list], [data-radix-popper-content-wrapper], [data-floating-ui-portal]').forEach((ov) => {
        if (isSelfOverlayEl(ov) || ov.closest?.('.monaco-editor')) return;
        (ov.querySelectorAll?.('[role="option"], [role="menuitem"], [cmdk-item], button, li, div') || []).forEach((row) => {
          if (isSelfOverlayEl(row) || row.children.length > 6) return;
          const rr = row.getBoundingClientRect ? row.getBoundingClientRect() : { height: 0 };
          if (rr.height > 0 && (rr.height < 20 || rr.height > 56)) return;
          const fullTxt = String(row.textContent || '').trim();
          if (!/^\\/?swarm\\b/i.test(fullTxt) || /^\\/?swarm-/i.test(fullTxt)) return;
          if (!row.querySelector?.('img, svg')) return;
          if (/(?:Run a swarm|Preview\\s*&\\s*Quota|启动基米蜂巢|启动 Swarm 蜂巢)/i.test(fullTxt) || row.matches?.('[role="option"], [role="menuitem"], [cmdk-item], button')) {
            swarmSlashRows.add(row);
          }
        });
      });

      // 8. 浅色晶面主干透光链采集
      const crystalPassEls = new Set();
      const collectAncestorsToRoot = (startEl) => {
        let cur = startEl;
        while (cur && cur !== document.body && cur !== document.documentElement) {
          if (
            cur.getAttribute?.('data-has-browser-hole') !== 'true'
            && !cur.matches?.('aside.bg-sidebar, [data-testid="title-menu-bar"], [data-testid="pane-titlebar-toolbar"], [role="dialog"], [role="menu"], [data-side-panel-body]')
          ) {
            crystalPassEls.add(cur);
          }
          if (cur.id === 'root') break;
          cur = cur.parentElement;
        }
      };
      document.querySelectorAll('.agy-home, [data-testid="conversation-view"], [data-testid="autoscroll-viewport"], [data-main-content-body], [data-testid="sidebar-split"]').forEach((el) => {
        collectAncestorsToRoot(el);
      });
      document.querySelectorAll('aside.bg-sidebar, div.h-full.bg-sidebar').forEach((sb) => {
        if (sb.parentElement) collectAncestorsToRoot(sb.parentElement);
      });

      // ==================== Phase 2: WRITE-ONLY（集中落盘所有 class / attribute / 图标替换，零交错回流） ====================
      const syncClassSet = (clsName, activeSet) => {
        activeSet.forEach((el) => {
          if (el && !el.classList?.contains(clsName)) el.classList?.add(clsName);
        });
        document.querySelectorAll('.' + clsName).forEach((el) => {
          if (!activeSet.has(el)) el.classList?.remove(clsName);
        });
      };
      const syncAttrSet = (attr, activeSet, val = '1') => {
        activeSet.forEach((el) => {
          if (el && el.getAttribute?.(attr) !== val) el.setAttribute?.(attr, val);
        });
        document.querySelectorAll('[' + attr + ']').forEach((el) => {
          if (!activeSet.has(el)) el.removeAttribute(attr);
        });
      };

      syncClassSet('gk-overview-host', overviewHosts);
      if (document.documentElement) {
        const curOv = document.documentElement.getAttribute?.('data-gk-overview-open');
        if (overviewOpen) {
          if (curOv !== '1') document.documentElement.setAttribute?.('data-gk-overview-open', '1');
        } else if (curOv !== null) {
          document.documentElement.removeAttribute?.('data-gk-overview-open');
        }
      }
      syncClassSet('gk-row-spinning', spinningRows);
      syncClassSet('gk-nav-card-popup', navPopups);
      syncAttrSet('data-gk-side-panel-glass', sidePanelGlassSet);
      syncAttrSet('data-gk-quick-launch', quickLaunchPanels);
      syncAttrSet('data-gk-sp-search', spSearchWraps);
      syncAttrSet('data-gk-sp-search-input', spSearchInputs);
      syncAttrSet('data-gk-sp-item', spItems);
      syncAttrSet('data-gk-overview-toggle-active', activeOverviewToggles);
      paneTabStates.forEach((st, el) => {
        if (el.getAttribute?.('data-gk-pane-tab') !== st) el.setAttribute?.('data-gk-pane-tab', st);
      });
      document.querySelectorAll('[data-gk-pane-tab]').forEach((el) => {
        if (!paneTabStates.has(el)) el.removeAttribute('data-gk-pane-tab');
      });
      syncAttrSet('data-gk-pane-action-btn', paneActionBtns);
      syncAttrSet('data-gk-title-brand', titleBrandItems);
      syncAttrSet('data-gk-sb-top-group', sbTopGroups);
      syncAttrSet('data-gk-sb-top-btn', sbTopBtns);
      syncAttrSet('data-gk-sb-nav-btn', sbNavBtns);
      syncAttrSet('data-gk-sb-section', sbSections);
      syncAttrSet('data-gk-sb-section-btn', sbSectionBtns);
      syncAttrSet('data-gk-privacy-ws', privacyWsEls);
      syncAttrSet('data-gk-privacy-ws-scroll', privacyWsScrolls);
      syncPrivacyWsHoverButton(privacySidebarRoot);
      syncAttrSet('data-gk-overview-item', overviewItems);
      syncAttrSet('data-gk-msg-action-btn', msgActionBtns);
      syncAttrSet('data-gk-msg-timestamp', msgTimestamps);
      syncAttrSet('data-gk-file-pill', filePills);

      const nekoQueenIconUrl = ctx.server ? (String(ctx.server).replace(/\\/+$/, '') + '/gemineko-sprites/neko-queen.png?v=0.9.5') : '';
      const swapBeeIconToNeko = (hostEl) => {
        if (!hostEl || !nekoQueenIconUrl) return;
        const iconEl = hostEl.querySelector?.('img:not(.gk-swarm-chip-neko), svg');
        if (!iconEl) return;
        if (iconEl.tagName === 'IMG') {
          if (iconEl.getAttribute?.('data-gk-swarm-bee-swapped') !== '1') {
            if (iconEl.dataset && !iconEl.dataset.gkOrigSrc) iconEl.dataset.gkOrigSrc = iconEl.getAttribute('src') || iconEl.src || '';
            iconEl.setAttribute('data-gk-swarm-bee-swapped', '1');
            iconEl.src = nekoQueenIconUrl;
          }
        } else {
          if (iconEl.getAttribute?.('data-gk-swarm-bee-hidden') !== '1') {
            iconEl.setAttribute('data-gk-swarm-bee-hidden', '1');
          }
          const nextEl = iconEl.nextElementSibling;
          if (!nextEl || !nextEl.classList?.contains('gk-swarm-chip-neko')) {
            const nekoImg = document.createElement('img');
            nekoImg.className = 'gk-swarm-chip-neko';
            nekoImg.src = nekoQueenIconUrl;
            nekoImg.alt = '';
            nekoImg.setAttribute('aria-hidden', 'true');
            iconEl.insertAdjacentElement('afterend', nekoImg);
          }
        }
      };
      swarmChips.forEach((el) => swapBeeIconToNeko(el));
      swarmSlashRows.forEach((row) => swapBeeIconToNeko(row));
      syncAttrSet('data-gk-swarm-chip', swarmChips);
      syncAttrSet('data-gk-swarm-slash-row', swarmSlashRows);
      syncAttrSet('data-gk-crystal-pass', crystalPassEls);
    }

    function hasBrowserHoleNow() {
      const now = Date.now();
      if (now - lightCrystalHoleTs > 300) {
        return syncBrowserHoleFlag();
      }
      return lightCrystalHole;
    }

    function syncLightCrystalCanvas(root, cardId) {
      const renderer = LIGHT_CRYSTAL_RENDERERS[cardId];
      const allowed = !stopped && cfg.enabled && !cfg.focusMode
        && root.getAttribute('data-gk-scheme') === 'light'
        && root.getAttribute('data-gk-wallpaper') !== 'on'
        && typeof renderer === 'function' && !!document.body;
      if (!allowed) {
        teardownLightCrystalCanvas();
        return;
      }
      if (lightCrystalStop && lightCrystalActiveId === cardId && document.getElementById(LIGHT_CRYSTAL_CANVAS_ID)) {
        ensureLiquidRefractionSvg();
        return;
      }
      teardownLightCrystalCanvas();
      ensureLiquidRefractionSvg();
      const cv = document.createElement('canvas');
      cv.id = LIGHT_CRYSTAL_CANVAS_ID;
      cv.setAttribute('aria-hidden', 'true');
      cv.setAttribute('data-card', cardId);
      document.body.appendChild(cv);
      const g = cv.getContext('2d');
      if (!g) {
        cv.remove();
        return;
      }
      try {
        const stopFn = renderer(cv, g, {
          isHidden: () => document.hidden || hasBrowserHoleNow(),
          getMotionOff: () => !getMotionEnabled(),
        });
        lightCrystalStop = typeof stopFn === 'function' ? stopFn : () => {};
        lightCrystalActiveId = cardId;
      } catch {
        teardownLightCrystalCanvas();
      }
    }

    /** 浅色光学晶面：默认启用「液态棱镜」，其余形态（厚晶棱脊 / 极光晶柱 / 原版）统一在精细工坊切换；并自动清理旧版右上角抽卡浮条 */
    function syncLightCrystalStyle(root, scheme) {
      if (!root) return;
      const legacyBar = document.getElementById(LIGHT_GACHA_ID);
      if (legacyBar) legacyBar.remove();
      if (!cfg.enabled || scheme !== 'light') {
        root.removeAttribute('data-gk-light-lab');
        teardownLightCrystalCanvas();
        return;
      }
      const style = LIGHT_CRYSTAL_VALID.has(cfg.lightCrystalStyle) ? cfg.lightCrystalStyle : 'liquid';
      if (style === 'off') {
        root.removeAttribute('data-gk-light-lab');
        teardownLightCrystalCanvas();
        return;
      }
      root.setAttribute('data-gk-light-lab', style);
      syncLightCrystalCanvas(root, style);
    }

    function syncHomeBrandEmblem() {
      const intensity = cfg.themeIntensity === 'balanced' ? 'optical-neko' : (cfg.themeIntensity || 'optical-neko');
      if (!cfg.enabled || intensity === 'minimal') {
        const old = document.getElementById(HOME_EMBLEM_ID);
        if (old) old.remove();
        return;
      }
      const markEl = document.querySelector('.agy-home .home-greeting-mark, [data-testid="home-greeting"] .home-greeting-mark, [data-testid="home-greeting"] svg');
      const greetingEl = markEl?.closest?.('[data-testid="home-greeting"]')
        || document.querySelector('.agy-home [data-testid="home-greeting"], [data-testid="home-greeting"]')
        || document.querySelector('.agy-home .home-greeting-title, .agy-home h1')?.parentElement;
      if (!greetingEl && !markEl) {
        const old = document.getElementById(HOME_EMBLEM_ID);
        if (old) old.remove();
        return;
      }
      const host = greetingEl || markEl?.parentElement;
      if (!host) return;
      host.setAttribute('data-gk-home-greeting-host', '1');
      const titleEl = host.querySelector('.home-greeting-title, h1, h2, h3, p')
        || Array.from(host.children).find((el) => el.id !== HOME_EMBLEM_ID && el.tagName !== 'SVG' && (el.textContent || '').trim().length > 0);
      if (titleEl && titleEl.getAttribute('data-gk-home-title') !== '1') {
        titleEl.setAttribute('data-gk-home-title', '1');
      }

      let emblem = document.getElementById(HOME_EMBLEM_ID);
      if (!emblem) {
        emblem = document.createElement('div');
        emblem.id = HOME_EMBLEM_ID;
        emblem.title = 'Gemineko Hive · 基米窝';
        emblem.innerHTML = '<div class="gk-he-constellation" aria-hidden="true">' + HOME_CONSTELLATION_SVG + '</div><span class="gk-he-halo"></span><div class="gk-he-stage"><span class="gk-he-caustic"></span><span class="gk-he-gem"></span><span class="gk-he-sheen"></span><span class="gk-he-spark gk-he-spark-a">✦</span><span class="gk-he-spark gk-he-spark-b">✦</span></div>';
        emblem.addEventListener('click', (e) => {
          e.stopPropagation();
          emblem.classList.remove('is-sparkling');
          void emblem.offsetWidth;
          emblem.classList.add('is-sparkling');
          setTimeout(() => emblem.classList.remove('is-sparkling'), 520);
          if (window.__GEMINEKO_EGG_API__?.onHomeEmblemTap?.({ x: e.clientX, y: e.clientY, el: emblem })) {
            return;
          }
          spawnStardust(e.clientX, e.clientY, 18, 'confetti');
          onDockPoke(resolveActiveRoleId(ctx.getActivity()), e.clientX, e.clientY, emblem);
        });
      } else if (!emblem.querySelector('.gk-he-constellation')) {
        const cEl = document.createElement('div');
        cEl.className = 'gk-he-constellation';
        cEl.setAttribute('aria-hidden', 'true');
        cEl.innerHTML = HOME_CONSTELLATION_SVG;
        emblem.prepend(cEl);
      }
      if (emblem.parentElement !== host || host.firstElementChild !== emblem) {
        host.prepend(emblem);
      }
    }

    window.__GEMINEKO_CONSTELLATION_HANDOFF__ = () => {
      const cEl = document.querySelector('#' + HOME_EMBLEM_ID + ' .gk-he-constellation');
      if (!cEl) return;
      cEl.classList.add('is-handoff');
      setTimeout(() => {
        try { cEl.classList.remove('is-handoff'); } catch {}
      }, 680);
    };

    function syncConvAurora() {
      if (!cfg.enabled || cfg.focusMode || cfg.themeIntensity === 'minimal' || (cfg.wallpaper?.mode && cfg.wallpaper.mode !== 'off')) {
        const old = document.getElementById(AURORA_HOST_ID);
        if (old) old.remove();
        return;
      }
      const hostView = document.querySelector('[data-testid="conversation-view"]:not([data-has-browser-hole="true"])')
        || document.querySelector('.agy-home:not([data-has-browser-hole="true"])');
      if (!hostView || hostView.getAttribute('data-has-browser-hole') === 'true') {
        const old = document.getElementById(AURORA_HOST_ID);
        if (old) old.remove();
        return;
      }
      let au = document.getElementById(AURORA_HOST_ID);
      if (!au) {
        au = document.createElement('div');
        au.id = AURORA_HOST_ID;
        hostView.prepend(au);
      } else if (au.parentElement !== hostView) {
        hostView.prepend(au);
      }
    }

    function syncForegroundStacking() {
      const views = document.querySelectorAll('[data-testid="conversation-view"]:not([data-has-browser-hole="true"]), .agy-home:not([data-has-browser-hole="true"])');
      views.forEach((view) => {
        for (const ch of view.children) {
          if (ch.id === AURORA_HOST_ID || ch.id === WATERMARK_ID || ch.tagName === 'STYLE' || ch.tagName === 'SCRIPT') {
            continue;
          }
          const curTag = ch.getAttribute('data-gk-fg');
          const pos = getComputedStyle(ch).position;
          if (curTag === 'static' && pos === 'relative') {
            continue;
          }
          if (pos === 'static') {
            ch.setAttribute('data-gk-fg', 'static');
          } else if (pos === 'relative') {
            ch.setAttribute('data-gk-fg', 'rel');
          } else if (curTag) {
            ch.removeAttribute('data-gk-fg');
          }
        }
      });
    }

    function syncCornerWatermark(activity, activeRoleId) {
      const wmCfg = cfg.watermark || {};
      const wmRenderer = resolveWidgetSlotRenderer('corner-watermark', 'crest-sprite');
      const shouldShow = Boolean(
        cfg.enabled &&
        !cfg.focusMode &&
        cfg.themeIntensity !== 'minimal' &&
        wmCfg.enabled !== false &&
        wmRenderer !== 'native'
      );
      if (!shouldShow) {
        const old = document.getElementById(WATERMARK_ID);
        if (old) old.remove();
        return;
      }
      const host = document.querySelector('[data-testid="conversation-view"]:not([data-has-browser-hole="true"])')
        || document.querySelector('.agy-home:not([data-has-browser-hole="true"])');
      if (!host) {
        const old = document.getElementById(WATERMARK_ID);
        if (old) old.remove();
        return;
      }

      const wmRole = (wmCfg.role && wmCfg.role !== 'follow-role' && ROLE_PALETTES[wmCfg.role])
        ? wmCfg.role
        : (activeRoleId || resolveActiveRoleId(activity));
      const pal = ROLE_PALETTES[wmRole] || ROLE_PALETTES.neon;
      const isCustom = wmCfg.role === 'custom' && wmCfg.customFilePath;
      const isHeroicLive = wmRenderer === 'heroic-live';
      const defaultAct = isHeroicLive ? 'idle' : 'thinking';
      const actName = activity?.active && /^(thinking|reading|editing|running|asking|idle)$/i.test(String(activity.action || ''))
        ? String(activity.action).toLowerCase()
        : defaultAct;
      const spriteQ = getSpriteQuality();
      const packSuffix = isHeroicLive ? '&pack=heroic' : '';
      const spriteUrl = isCustom
        ? \`\${ctx.server}/api/watermark/file?v=\${encodeURIComponent(String(cfg.updatedAt || 1))}\`
        : \`\${ctx.server}/gemineko-sprites/\${wmRole}-\${actName}.png?q=\${spriteQ}\${getSkinSuffix()}\${packSuffix}&v=0.9.7\`;
      const fallbackUrl = \`\${ctx.server}/gemineko-sprites/\${wmRole}-\${defaultAct}.png?q=\${spriteQ}\${getSkinSuffix()}\${packSuffix}&v=0.9.7\`;

      let wm = document.getElementById(WATERMARK_ID);
      if (!wm) {
        wm = document.createElement('div');
        wm.id = WATERMARK_ID;
        wm.innerHTML = '<div class="gk-wm-crest"></div><img class="gk-wm-sprite" alt="" /><div class="gk-wm-tag"></div>';
        host.prepend(wm);
      } else if (wm.parentElement !== host) {
        host.prepend(wm);
      }

      if (wm.getAttribute('data-gk-wm-mode') !== wmRenderer) {
        wm.setAttribute('data-gk-wm-mode', wmRenderer);
      }
      const crest = wm.querySelector('.gk-wm-crest');
      if (crest && crest.getAttribute('data-role') !== wmRole) {
        crest.setAttribute('data-role', wmRole);
        crest.innerHTML = ROLE_CREST_SVGS[wmRole] || ROLE_CREST_SVGS.neon;
      }
      const maodieActive = wm.classList.contains('gk-egg-maodie-active');
      const img = wm.querySelector('img.gk-wm-sprite');
      if (img && wmRenderer !== 'crest-only') {
        if (img.dataset.gkErrBound !== '1') {
          img.dataset.gkErrBound = '1';
          img.addEventListener('error', () => {
            if (img.dataset.gkFb === '1') return;
            img.dataset.gkFb = '1';
            img.src = img.dataset.gkFallbackSrc || \`\${ctx.server}/gemineko-sprites/neon-thinking.png?q=\${getSpriteQuality()}&v=0.8.1\`;
          });
        }
        img.dataset.gkFallbackSrc = fallbackUrl;
        if (!maodieActive && img.getAttribute('data-src') !== spriteUrl) {
          img.dataset.gkFb = '0';
          img.setAttribute('data-src', spriteUrl);
          img.src = spriteUrl;
        }
      }
      const tag = wm.querySelector('.gk-wm-tag');
      if (tag && !maodieActive) {
        const nextTitle = pal.crestTitle || \`\${wmRole.toUpperCase()} · GEMINEKO\`;
        if (tag.textContent !== nextTitle) tag.textContent = nextTitle;
      }
    }

    let askStageRef = null;
    let askOptListRef = null;
    let askLabelsSig = '';
    let askRouletteTimer = null;
    let askHoverCtrl = null;
    let askHoveredIdx = -1;
    let askLitIdx = 0;
    let askOptCount = 2;

    function clearAskStage() {
      if (askHoverCtrl) {
        try { askHoverCtrl.abort(); } catch {}
        askHoverCtrl = null;
      }
      if (askRouletteTimer) {
        clearInterval(askRouletteTimer);
        askRouletteTimer = null;
      }
      if (askStageRef && askStageRef.isConnected) {
        askStageRef.removeAttribute('data-gk-ask-stage');
        askStageRef.querySelectorAll('[data-gk-ask-hover]').forEach((el) => el.removeAttribute('data-gk-ask-hover'));
        askStageRef.querySelectorAll('.gk-ask-mascot-col').forEach((col) => col.remove());
        askStageRef.querySelectorAll('.gk-ask-split-row').forEach((row) => {
          row.classList.remove('gk-ask-split-row');
          row.style.removeProperty('--gk-ask-rows');
          row.style.removeProperty('--gk-ask-row-start');
        });
        askStageRef.querySelectorAll('.gk-ask-options-col').forEach((oc) => {
          oc.classList.remove('gk-ask-options-col');
        });
        askStageRef.querySelectorAll('.gk-ask-header-span').forEach((hs) => {
          hs.classList.remove('gk-ask-header-span');
        });
      }
      askStageRef = null;
      askOptListRef = null;
      askLabelsSig = '';
      askHoveredIdx = -1;
    }

    function findActiveAskQuestionPanel() {
      const scope = document.querySelector('[data-testid="conversation-view"]') || document.body;
      if (!scope) return null;
      const box = document.getElementById('antigravity.agentSidePanelInputBox');
      const boxBottom = box ? box.getBoundingClientRect().bottom : Infinity;

      const optSeeds = [...scope.querySelectorAll('[data-testid="ask-question-option"], [data-testid="ask-question-writein"]')];
      for (const seed of optSeeds) {
        if (seed.closest('[data-testid*="readonly"], #gemineko-home-stage, #gemineko-cdp-composer-dock')) continue;
        const r = seed.getBoundingClientRect();
        if (r.width < 80 || r.height < 14 || r.top > boxBottom) continue;
        let cur = seed.parentElement;
        let fallbackCard = null;
        while (cur && cur !== scope && cur !== document.body && cur !== document.documentElement) {
          if (box && cur.contains(box)) break;
          if (cur.matches?.('[data-testid="conversation-view"], [data-testid="autoscroll-viewport"]')) break;
          const hasHeader = Boolean(cur.querySelector('[data-testid="ask-question-header-text"]'));
          const cls = typeof cur.className === 'string' ? cur.className : '';
          if (hasHeader && /(?:border|rounded|shadow|card|bg-)/.test(cls)) {
            return cur;
          }
          if (hasHeader && !fallbackCard) fallbackCard = cur;
          cur = cur.parentElement;
        }
        if (fallbackCard) return fallbackCard;
      }

      const explicit = document.querySelector('[data-testid="question-panel"]:not([data-testid*="readonly"])');
      if (explicit && explicit.offsetHeight > 40) return explicit;

      const candGroups = scope.querySelectorAll('[role="radiogroup"]');
      for (const g of candGroups) {
        if (g.closest('[data-testid*="readonly"], #gemineko-home-stage, #gemineko-cdp-composer-dock')) continue;
        const r = g.getBoundingClientRect();
        if (r.width < 180 || r.height < 48) continue;
        if (box && r.top > boxBottom) continue;
        const btns = g.querySelectorAll('label[data-testid="ask-question-option"], button, [role="radio"], [role="option"]');
        if (btns.length >= 2) {
          return g.closest('form, section, [class*="card"], [class*="border"]') || g.parentElement || g;
        }
      }
      return null;
    }

    function updateAskBubbleLit(bubble, count) {
      if (!bubble) return;
      const total = Math.max(1, count || askOptCount);
      const idx = askHoveredIdx >= 0 && askHoveredIdx < total ? askHoveredIdx : (askLitIdx % total);
      bubble.querySelectorAll('.gk-ask-opt-letter').forEach((el, i) => {
        el.classList.toggle('is-lit', i === idx);
      });
    }

    function resolveAskOptionList(panel) {
      const rg = panel.querySelector('[role="radiogroup"]');
      if (rg) return rg;
      const firstOpt = panel.querySelector('label[data-testid="ask-question-option"]');
      if (firstOpt) {
        const allCount = panel.querySelectorAll('label[data-testid="ask-question-option"]').length;
        let cur = firstOpt.parentElement;
        while (cur && cur !== panel) {
          if (cur.querySelectorAll('label[data-testid="ask-question-option"]').length >= allCount) {
            return cur;
          }
          cur = cur.parentElement;
        }
      }
      return [...panel.children].find((ch) => ch.querySelectorAll('button, [role="radio"], [role="option"]').length >= 2) || null;
    }

    function renderAskBubbleLetters(bubble, labels) {
      if (!bubble) return;
      bubble.textContent = '';
      labels.forEach((label, i) => {
        const span = document.createElement('span');
        span.className = 'gk-ask-opt-letter' + (i === 0 ? ' is-lit' : '');
        span.setAttribute('data-idx', String(i));
        span.appendChild(document.createTextNode(label));
        const q = document.createElement('em');
        q.className = 'gk-ask-q';
        q.textContent = '?';
        span.appendChild(q);
        bubble.appendChild(span);
      });
    }

    function syncAskQuestionStage(roleId) {
      const askRenderer = resolveWidgetSlotRenderer('ask-stage', 'ponder-stage');
      if (!cfg.enabled || cfg.askStageEnabled === false || askRenderer === 'native') {
        clearAskStage();
        return;
      }
      const panel = findActiveAskQuestionPanel();
      if (!panel) {
        clearAskStage();
        return;
      }

      const activeRole = ROLE_PALETTES[roleId] ? roleId : 'neon';
      const optList = resolveAskOptionList(panel);
      if (!optList || !optList.parentElement) return;
      const splitParent = optList.parentElement;

      let optItems = [...splitParent.querySelectorAll('label[data-testid="ask-question-option"]')];
      const writeInLabel = splitParent.querySelector('[data-testid="ask-question-writein"]')?.closest('label');
      if (writeInLabel && !optItems.includes(writeInLabel)) {
        optItems.push(writeInLabel);
      }
      if (optItems.length === 0) {
        optItems = [...optList.querySelectorAll('button, [role="radio"], [role="option"]')]
          .filter((b) => !/^(?:submit|skip|cancel|continue|提交|继续|跳过|取消)$/i.test((b.textContent || '').trim()));
      }
      optItems = optItems.slice(0, 6);

      const rawLabels = optItems.map((el, i) => {
        const badge = el.querySelector('[data-testid="ask-question-shortcut-badge"], [data-testid="ask-question-writein-shortcut-badge"]');
        const txt = (badge?.textContent || '').trim();
        return txt || 'ABCDEF'[i] || String(i + 1);
      });
      const optLabels = rawLabels.length >= 2 ? rawLabels : ['A', 'B'];
      askOptCount = optLabels.length;
      const labelsSig = optLabels.join('|');

      let headerRowSpan = false;
      for (const ch of [...splitParent.children]) {
        if (ch.classList?.contains('gk-ask-mascot-col')) continue;
        if (ch.querySelector?.('[data-testid="ask-question-header-text"]')) {
          ch.classList.add('gk-ask-header-span');
          headerRowSpan = true;
        } else {
          ch.classList?.remove('gk-ask-header-span');
        }
      }
      const rightCols = [...splitParent.children].filter((ch) => (
        ch.tagName !== 'STYLE' &&
        !ch.classList?.contains('gk-ask-mascot-col') &&
        !ch.classList?.contains('gk-ask-header-span')
      ));
      splitParent.style.setProperty('--gk-ask-row-start', headerRowSpan ? '2' : '1');
      splitParent.style.setProperty('--gk-ask-rows', String(Math.max(1, rightCols.length)));

      const existingMascot = splitParent.querySelector(':scope > .gk-ask-mascot-col');
      const needsRemount = (
        askStageRef !== panel ||
        askOptListRef !== optList ||
        askLabelsSig !== labelsSig ||
        !existingMascot
      );

      if (needsRemount) {
        if (askStageRef && askStageRef !== panel) {
          clearAskStage();
        }
        askStageRef = panel;
        askOptListRef = optList;
        askLabelsSig = labelsSig;
        askHoveredIdx = -1;
        askLitIdx = 0;

        panel.setAttribute('data-gk-ask-stage', '1');
        splitParent.classList.add('gk-ask-split-row');
        optList.classList.add('gk-ask-options-col');

        let mascotCol = existingMascot;
        if (!mascotCol) {
          mascotCol = document.createElement('div');
          mascotCol.className = 'gk-ask-mascot-col';
          mascotCol.innerHTML = '<div class="gk-ask-thought-bubble"></div><img class="gk-ask-ponder-img" alt="pondering" />';
          splitParent.insertBefore(mascotCol, optList);
        }
        const bubble = mascotCol.querySelector('.gk-ask-thought-bubble');
        renderAskBubbleLetters(bubble, optLabels);
        updateAskBubbleLit(bubble, askOptCount);

        if (askHoverCtrl) {
          try {
            (askStageRef || panel)?.querySelectorAll?.('[data-gk-ask-hover]').forEach((el) => {
              delete el.dataset.gkAskHover;
            });
          } catch {}
          try { askHoverCtrl.abort(); } catch {}
        }
        optItems.forEach((btn) => {
          if (btn?.dataset?.gkAskHover) delete btn.dataset.gkAskHover;
        });
        askHoverCtrl = typeof AbortController === 'function' ? new AbortController() : null;
        const hoverOpts = askHoverCtrl ? { signal: askHoverCtrl.signal } : undefined;
        optItems.forEach((btn, idx) => {
          btn.dataset.gkAskIdx = String(idx);
          if (btn.dataset.gkAskHover === '1') return;
          btn.dataset.gkAskHover = '1';
          btn.addEventListener('mouseenter', () => {
            askHoveredIdx = Number(btn.dataset.gkAskIdx ?? -1);
            updateAskBubbleLit(askStageRef?.querySelector('.gk-ask-thought-bubble'), askOptCount);
          }, hoverOpts);
          btn.addEventListener('mouseleave', () => {
            askHoveredIdx = -1;
            updateAskBubbleLit(askStageRef?.querySelector('.gk-ask-thought-bubble'), askOptCount);
          }, hoverOpts);
          btn.addEventListener('focusin', () => {
            const nextIdx = Number(btn.dataset.gkAskIdx ?? -1);
            if (nextIdx >= 0) {
              askLitIdx = nextIdx;
              updateAskBubbleLit(askStageRef?.querySelector('.gk-ask-thought-bubble'), askOptCount);
            }
          }, hoverOpts);
        });

        if (!askRouletteTimer) {
          askRouletteTimer = setInterval(() => {
            if (!askStageRef || !askStageRef.isConnected) {
              clearAskStage();
              return;
            }
            if (askHoveredIdx < 0 && getMotionEnabled()) {
              askLitIdx = (askLitIdx + 1) % Math.max(1, askOptCount);
              updateAskBubbleLit(askStageRef.querySelector('.gk-ask-thought-bubble'), askOptCount);
            }
          }, 950);
        }
      }

      const img = panel.querySelector('img.gk-ask-ponder-img');
      if (img) {
        const spriteQ = getSpriteQuality();
        const ponderUrl = \`\${ctx.server}/gemineko-sprites/\${activeRole}-ponder.png?q=\${spriteQ}\${getSkinSuffix()}&v=0.9.0\`;
        const askingUrl = \`\${ctx.server}/gemineko-sprites/\${activeRole}-asking.png?q=\${spriteQ}\${getSkinSuffix()}&v=0.9.0\`;
        if (img.dataset.gkErrBound !== '1') {
          img.dataset.gkErrBound = '1';
          img.addEventListener('error', () => {
            if (img.dataset.gkFb === '2') return;
            if (img.dataset.gkFb === '1') {
              img.dataset.gkFb = '2';
              img.src = \`\${ctx.server}/gemineko-sprites/\${activeRole}-thinking.png?q=\${getSpriteQuality()}&v=0.7.10\`;
            } else {
              img.dataset.gkFb = '1';
              img.src = askingUrl;
            }
          });
        }
        if (img.getAttribute('data-src') !== ponderUrl) {
          img.dataset.gkFb = '0';
          img.setAttribute('data-src', ponderUrl);
          img.src = ponderUrl;
        }
      }
    }

    function resolveHomeStageMountTarget(inputBox) {
      let anchorEl = inputBox;
      let targetParent = inputBox?.parentElement || null;
      for (let step = 0; step < 3 && targetParent; step++) {
        const cs = getComputedStyle(targetParent);
        const isRowFlex = /flex/i.test(cs.display || '') && /^row/i.test(cs.flexDirection || '');
        if (!isRowFlex) {
          return { targetParent, anchorEl };
        }
        const nextParent = targetParent.parentElement;
        if (!nextParent || !nextParent.closest('.agy-home')) break;
        anchorEl = targetParent;
        targetParent = nextParent;
      }
      if (targetParent) {
        const cs = getComputedStyle(targetParent);
        const isRowFlex = /flex/i.test(cs.display || '') && /^row/i.test(cs.flexDirection || '');
        if (!isRowFlex) {
          return { targetParent, anchorEl };
        }
      }
      return null;
    }

    function syncHomeStage() {
      const hasTurns = document.querySelectorAll('[data-testid="user-input-step"], [data-testid="user-message-bubble"]').length > 0;
      const homeEl = document.querySelector('.agy-home, [data-testid="home-greeting"]');
      const convEl = document.querySelector('[data-testid="conversation-view"]');
      const inputBox = document.getElementById('antigravity.agentSidePanelInputBox');
      const isHomeView = Boolean(
        cfg.enabled &&
        !hasTurns &&
        (homeEl || (!convEl && inputBox && inputBox.getBoundingClientRect().top < window.innerHeight * 0.72))
      );

      let stage = document.getElementById(HOME_STAGE_ID);
      if (!isHomeView || !inputBox) {
        if (stage) stage.remove();
        closeHomeRightWorkshop(true);
        return;
      }
      const mountTarget = resolveHomeStageMountTarget(inputBox);
      if (!mountTarget) {
        if (stage) stage.remove();
        return;
      }
      const { targetParent, anchorEl } = mountTarget;
      // 切入空白首页舞台时立刻清理上一个会话残留的收工贴纸，防止压盖迎宾面板
      window.__GEMINEKO_MEME_API__?.dismissFinishSticker?.();

      const hsRenderer = resolveWidgetSlotRenderer('home-stage', 'five-cats');
      const isNativeBar = hsRenderer === 'native';

      // 当在完整立绘舞台与极简轻入口条之间切换时，重置 DOM 结构确保零残影
      if (stage && stage.classList.contains('is-native-bar') !== isNativeBar) {
        stage.remove();
        stage = null;
      }

      if (isNativeBar) {
        if (!stage) {
          stage = document.createElement('div');
          stage.id = HOME_STAGE_ID;
          stage.className = 'is-native-bar';
          stage.setAttribute('data-gk-hs-mode', 'native');
          stage.innerHTML = \`
            <button type="button" class="gk-home-theme-btn" title="基米窝主题与汉化快切">🎨 快切</button>
            <button type="button" class="gk-home-store-btn" title="打开主题商店、精细工坊与设置">🏪 主题商店</button>
            <button type="button" class="gk-home-widgets-btn" title="在控件商店重新启用或混搭哈基米立绘">🧩 控件商店</button>
          \`;
          stage.addEventListener('click', (e) => {
            const widgetsBtn = e.target.closest('.gk-home-widgets-btn');
            if (widgetsBtn) {
              e.stopPropagation();
              openNativeSidecarWorkshop('widgets');
              return;
            }
            const storeBtn = e.target.closest('.gk-home-store-btn');
            if (storeBtn) {
              e.stopPropagation();
              openNativeSidecarWorkshop('store');
              return;
            }
            const themeBtn = e.target.closest('.gk-home-theme-btn');
            if (themeBtn) {
              e.stopPropagation();
              toggleMiniBar(themeBtn);
            }
          });
          targetParent.insertBefore(stage, anchorEl.nextSibling);
        } else if (stage.parentElement !== targetParent || stage.previousElementSibling !== anchorEl) {
          targetParent.insertBefore(stage, anchorEl.nextSibling);
        }
        return;
      }

      if (!stage) {
        stage = document.createElement('div');
        stage.id = HOME_STAGE_ID;
        stage.setAttribute('data-gk-hs-mode', hsRenderer);
        stage.innerHTML = \`
          <div class="gk-home-stage-head">
            <div class="gk-home-stage-sub">✦ 欢迎回到基米窝 · 5 位哈基米已就位 ✦</div>
            <div class="gk-home-head-actions">
              <button type="button" class="gk-home-theme-btn" title="基米窝主题与汉化快切">🎨 快切</button>
              <button type="button" class="gk-home-store-btn" title="打开主题商店、精细工坊、成就殿堂与全部设置">🏪 主题商店 / 设置</button>
            </div>
          </div>
          <div class="gk-home-cast">
            \${HOME_ROLES.map((r) => \`
              <button type="button" class="gk-home-actor" data-home-role="\${r.id}" title="\${r.tip}">
                <img src="\${ctx.server}/gemineko-sprites/\${r.sprite}?q=\${getSpriteQuality()}&v=0.7.10" alt="\${r.name}" />
                <span>\${r.name}</span>
              </button>
            \`).join('')}
          </div>
          <div class="gk-home-brand-foot"></div>
        \`;
        stage.querySelectorAll('img').forEach((img, idx) => {
          const rId = HOME_ROLES[idx]?.id || 'neon';
          img.addEventListener('error', () => {
            if (img.dataset.gkFallback === '1') return;
            img.dataset.gkFallback = '1';
            img.src = \`\${ctx.server}/gemineko-sprites/\${rId}-thinking.png?q=\${getSpriteQuality()}&v=0.7.10\`;
          });
        });
        stage.addEventListener('click', (e) => {
          if (e.target.closest('.gk-home-brand-foot a')) return;
          const storeBtn = e.target.closest('.gk-home-store-btn');
          if (storeBtn) {
            e.stopPropagation();
            openNativeSidecarWorkshop('store');
            return;
          }
          const themeBtn = e.target.closest('.gk-home-theme-btn');
          if (themeBtn) {
            e.stopPropagation();
            toggleMiniBar(themeBtn);
            return;
          }
          const btn = e.target.closest('[data-home-role]');
          if (!btn) return;
          const rId = btn.getAttribute('data-home-role') || 'neon';
          const actors = [...stage.querySelectorAll('.gk-home-actor')];
          const idx = Math.max(0, actors.indexOf(btn));
          if (window.__GEMINEKO_EGG_API__?.onHomeStageActorClick) {
            window.__GEMINEKO_EGG_API__.onHomeStageActorClick(rId, idx, e.clientX, e.clientY, btn);
            return;
          }
          onDockPoke(rId, e.clientX, e.clientY, btn);
        });
        targetParent.insertBefore(stage, anchorEl);
      } else {
        if (stage.getAttribute('data-gk-hs-mode') !== hsRenderer) {
          stage.setAttribute('data-gk-hs-mode', hsRenderer);
        }
        if (stage.parentElement !== targetParent || stage.nextElementSibling !== anchorEl) {
          targetParent.insertBefore(stage, anchorEl);
        }
      }
      const homeQ = getSpriteQuality();
      stage.querySelectorAll('.gk-home-actor').forEach((btn, idx) => {
        const r = HOME_ROLES[idx];
        const im = btn.querySelector('img');
        if (r && im) {
          const nextUrl = \`\${ctx.server}/gemineko-sprites/\${r.sprite}?q=\${homeQ}\${getSkinSuffix()}&v=0.9.0\`;
          if (im.getAttribute('data-qsrc') !== nextUrl) {
            im.setAttribute('data-qsrc', nextUrl);
            if (im.src !== nextUrl) im.src = nextUrl;
          }
        }
      });

      const foot = stage.querySelector('.gk-home-brand-foot');
      if (foot) {
        const activePack = cfg.activeThemePack && cfg.activeThemePack.id !== 'official-gemineko' ? cfg.activeThemePack : null;
        foot.textContent = '';
        const txtSpan = document.createElement('span');
        txtSpan.textContent = activePack
          ? \`✦ Powered by \${BRAND.engineName} · by \${BRAND.author.name} · 当前主题：\${activePack.name} (\${activePack.author?.name || 'Community'})\`
          : \`✦ Powered by \${BRAND.engineName} · by \${BRAND.author.name}\`;
        const link = document.createElement('a');
        link.href = BRAND.repoUrl;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.textContent = '⭐ GitHub';
        foot.appendChild(txtSpan);
        foot.appendChild(link);
      }
    }

    function makeGlowingSvgParticle(kind, sizePx, color, glowColor) {
      const wrap = document.createElement('span');
      let svg = '';
      if (kind === 'paw') {
        svg = \`<svg width="\${sizePx}" height="\${sizePx}" viewBox="0 0 36 36" fill="none"><g fill="\${color}"><ellipse cx="18" cy="23" rx="9" ry="6.5"/><circle cx="9.2" cy="14" r="3"/><circle cx="15" cy="10.5" r="3.2"/><circle cx="21" cy="10.5" r="3.2"/><circle cx="26.8" cy="14" r="3"/></g></svg>\`;
      } else if (kind === 'prism') {
        svg = \`<svg width="\${sizePx}" height="\${sizePx}" viewBox="0 0 32 32" fill="none"><polygon points="16,3 28,16 16,29 4,16" fill="\${color}" fill-opacity="0.88" stroke="#ffffff" stroke-width="1.2"/></svg>\`;
      } else {
        svg = \`<svg width="\${sizePx}" height="\${sizePx}" viewBox="0 0 32 32" fill="none"><path d="M16 2 Q18.8 13.2 30 16 Q18.8 18.8 16 30 Q13.2 18.8 2 16 Q13.2 13.2 16 2 Z" fill="\${color}"/></svg>\`;
      }
      wrap.innerHTML = svg;
      wrap.style.filter = \`drop-shadow(0 0 8px \${glowColor}) drop-shadow(0 2px 6px rgba(15,23,42,0.28))\`;
      return wrap;
    }

    function spawnSendSparks() {
      if (!cfg.enabled || cfg.focusMode || cfg.motionLevel === 'off') return;
      const now = Date.now();
      if (now - lastSendSparkAt < 420) return;
      lastSendSparkAt = now;
      const box = document.getElementById('antigravity.agentSidePanelInputBox');
      if (!box) return;
      const r = box.getBoundingClientRect();
      const pal = ROLE_PALETTES[resolveActiveRoleId(ctx.getActivity())] || ROLE_PALETTES.neon;
      const kinds = ['star', 'paw', 'prism', 'paw'];
      const colors = [pal.primary, pal.accent2, pal.accent3, pal.primary];
      for (let i = 0; i < 4; i++) {
        const sp = makeGlowingSvgParticle(kinds[i], 20 + (i % 2) * 4, colors[i], pal.glow);
        sp.className = 'gk-send-spark';
        sp.style.left = Math.round(r.right - 40 - i * 20) + 'px';
        sp.style.top = Math.round(r.top + 4) + 'px';
        sp.style.setProperty('--sx', Math.round((Math.random() - 0.5) * 34) + 'px');
        document.body?.appendChild(sp);
        setTimeout(() => { if (sp.isConnected) sp.remove(); }, 1000);
      }
    }

    function syncComposerBreath(activity) {
      const box = document.getElementById('antigravity.agentSidePanelInputBox');
      if (!box) return;
      const target = box.closest('.surface-composer, .surface-composer-card') || box;
      const shouldGlow = Boolean(
        cfg.enabled &&
        getMotionEnabled() &&
        cfg.linkages?.composerBreathGlow !== false &&
        activity?.active
      );
      target.classList.toggle('gk-composer-glow-active', shouldGlow);
    }

    function syncWallpaperLayer() {
      let layer = document.getElementById(WP_LAYER_ID);
      const mode = cfg.enabled ? (cfg.wallpaper?.mode || 'off') : 'off';
      if (mode === 'off') {
        if (layer) layer.remove();
        return;
      }
      if (!layer) {
        layer = document.createElement('div');
        layer.id = WP_LAYER_ID;
        document.body?.prepend(layer);
      }
      layer.classList.add('is-visible');
      const op = Number(cfg.wallpaper?.opacity) || 0.22;
      const blur = Number(cfg.wallpaper?.blur) || 0;
      const scrim = Number(cfg.wallpaper?.scrim) || 0.35;
      const sig = \`\${mode}|\${cfg.wallpaper?.filePath || ''}|\${cfg.updatedAt || 0}\`;

      if (layer.getAttribute('data-sig') !== sig) {
        layer.setAttribute('data-sig', sig);
        layer.innerHTML = '';
        if (mode === 'builtin-starry') {
          const d = document.createElement('div');
          d.className = 'gk-wp-builtin-starry';
          layer.appendChild(d);
        } else if (mode === 'builtin-aurora') {
          const d = document.createElement('div');
          d.className = 'gk-wp-builtin-aurora';
          layer.appendChild(d);
        } else if (mode === 'builtin-night-nest' || mode === 'builtin-five-rings' || mode === 'builtin-midnight-lamp' || mode === 'builtin-rose-gold') {
          const d = document.createElement('div');
          d.className = 'gk-wp-builtin-aurora';
          const gradMap = {
            'builtin-night-nest': 'radial-gradient(circle at 20% 25%, rgba(99,102,241,0.34), transparent 55%), radial-gradient(circle at 80% 75%, rgba(168,85,247,0.30), #090a14)',
            'builtin-five-rings': 'radial-gradient(circle at 20% 25%, rgba(59,130,246,0.28), transparent 45%), radial-gradient(circle at 50% 50%, rgba(249,115,22,0.20), transparent 55%), radial-gradient(circle at 82% 72%, rgba(168,85,247,0.28), transparent 55%)',
            'builtin-midnight-lamp': 'radial-gradient(circle at 25% 30%, rgba(251,191,36,0.22), transparent 48%), radial-gradient(circle at 75% 75%, rgba(99,102,241,0.22), #070811)',
            'builtin-rose-gold': 'radial-gradient(circle at 30% 20%, rgba(244,114,182,0.30), transparent 50%), radial-gradient(circle at 75% 80%, rgba(251,191,36,0.24), transparent 55%)',
          };
          d.style.cssText = 'position:absolute;inset:0;pointer-events:none;background:' + gradMap[mode] + ';';
          layer.appendChild(d);
        } else if (mode === 'custom' && cfg.wallpaper?.filePath) {
          const isVideo = /\.(mp4|webm)$/i.test(cfg.wallpaper.filePath);
          const url = \`\${ctx.server}/api/wallpaper/file?v=\${encodeURIComponent(String(cfg.updatedAt || Date.now()))}\`;
          if (isVideo) {
            const vid = document.createElement('video');
            vid.src = url;
            vid.autoplay = true;
            vid.loop = true;
            vid.muted = true;
            vid.playsInline = true;
            layer.appendChild(vid);
            if (document.hidden || !document.hasFocus()) {
              try { vid.pause(); } catch {}
            }
          } else {
            const img = document.createElement('img');
            img.src = url;
            img.alt = '';
            layer.appendChild(img);
          }
        }
        const scrimEl = document.createElement('div');
        scrimEl.className = 'gk-wp-scrim';
        layer.appendChild(scrimEl);
      }

      const media = layer.querySelector('img, video, .gk-wp-builtin-starry, .gk-wp-builtin-aurora');
      if (media) {
        media.style.opacity = String(op);
        media.style.filter = blur > 0 ? \`blur(\${blur}px) scale(1.03)\` : '';
      }
      const scrimEl = layer.querySelector('.gk-wp-scrim');
      if (scrimEl) {
        const isDark = document.documentElement.getAttribute('data-gk-scheme') === 'dark';
        scrimEl.style.background = isDark
          ? \`rgba(9, 10, 18, \${scrim})\`
          : \`rgba(248, 250, 252, \${scrim})\`;
      }
    }

    function onVisibilityOrFocus() {
      if (document.hidden) {
        clearAllOpticalRims();
      } else {
        scheduleWorkbenchSync(120);
      }
      const vid = document.querySelector('#' + WP_LAYER_ID + ' video');
      if (!vid) return;
      if (document.hidden || !document.hasFocus()) {
        try { vid.pause(); } catch {}
      } else {
        try { vid.play()?.catch?.(() => {}); } catch {}
      }
    }

    function isOpticalRimActive() {
      if (stopped || !cfg.enabled || cfg.focusMode || cfg.motionLevel === 'off') return false;
      if (typeof document !== 'undefined' && document.hidden) return false;
      const curInt = cfg.themeIntensity === 'balanced' ? 'optical-neko' : (cfg.themeIntensity || 'optical-neko');
      return curInt === 'optical-neko';
    }

    function clearRimProps(el) {
      if (!el?.style) return;
      el.style.removeProperty('--gk-rx');
      el.style.removeProperty('--gk-ry');
      el.style.removeProperty('--gk-rim-alpha');
    }

    function clearHomeGemTilt() {
      const stage = document.querySelector('#' + HOME_EMBLEM_ID + ' .gk-he-stage');
      if (!stage) return;
      stage.classList.remove('is-tilting');
      for (const prop of ['--gk-gem-rx', '--gk-gem-ry', '--gk-gem-cx', '--gk-gem-cy', '--gk-gem-gx', '--gk-gem-gy']) {
        stage.style.removeProperty(prop);
      }
    }

    function clearAllOpticalRims() {
      if (rimThrottleTimer) {
        clearTimeout(rimThrottleTimer);
        rimThrottleTimer = null;
      }
      if (rimRafId) {
        cancelAnimationFrame(rimRafId);
        rimRafId = 0;
      }
      activeRimTarget = null;
      for (const el of litRimEls) clearRimProps(el);
      litRimEls.clear();
      clearHomeGemTilt();
    }

    function flushOpticalRimFrame() {
      rimRafId = 0;
      if (!isOpticalRimActive()) {
        clearAllOpticalRims();
        return;
      }
      lastRimFlushAt = typeof performance !== 'undefined' ? performance.now() : Date.now();
      const px = lastPtrX;
      const py = lastPtrY;
      const vh = window.innerHeight || 900;
      const vw = window.innerWidth || 1440;
      const maxDist = 220;

      // 候选集合仅包含事件委托命中的当前卡片、已点亮卡片与主输入框（零全树 querySelectorAll）
      const candidates = new Set();
      if (activeRimTarget && activeRimTarget.isConnected) candidates.add(activeRimTarget);
      for (const prevEl of litRimEls) {
        if (prevEl && prevEl.isConnected) candidates.add(prevEl);
      }
      const composerBox = document.getElementById('antigravity.agentSidePanelInputBox');
      const composerCard = composerBox?.querySelector?.('.surface-composer-card') || composerBox?.closest?.('.surface-composer-card');
      if (composerCard && composerCard.isConnected) candidates.add(composerCard);

      const emblem = document.getElementById(HOME_EMBLEM_ID);
      const stage = emblem?.querySelector('.gk-he-stage');
      const measureEmblem = Boolean(emblem && stage && getMotionEnabled());

      // === Phase 1: 严格只读（统一测量 getBoundingClientRect，彻底杜绝 Read-Write-Read 布局抖动） ===
      const rimReads = [];
      for (const el of candidates) {
        const r = el.getBoundingClientRect();
        if (r.width < 8 || r.height < 8 || r.bottom < 0 || r.top > vh || r.right < 0 || r.left > vw) continue;
        rimReads.push({ el, r });
      }
      const emblemRect = measureEmblem ? emblem.getBoundingClientRect() : null;

      // === Phase 2: 严格只写（统一写入 CSS 变量） ===
      const nextLit = new Set();
      for (const item of rimReads) {
        const { el, r } = item;
        const dx = px < r.left ? r.left - px : (px > r.right ? px - r.right : 0);
        const dy = py < r.top ? r.top - py : (py > r.bottom ? py - r.bottom : 0);
        const dist = Math.hypot(dx, dy);
        if (dist <= maxDist) {
          const alpha = Math.pow(Math.max(0, 1 - dist / maxDist), 0.72);
          el.style.setProperty('--gk-rx', (px - r.left).toFixed(1) + 'px');
          el.style.setProperty('--gk-ry', (py - r.top).toFixed(1) + 'px');
          el.style.setProperty('--gk-rim-alpha', alpha.toFixed(3));
          nextLit.add(el);
        }
      }
      for (const prevEl of litRimEls) {
        if (!nextLit.has(prevEl)) clearRimProps(prevEl);
      }
      litRimEls.clear();
      for (const el of nextLit) litRimEls.add(el);

      // 首页中央 3D 晶透星钻鼠标视差（旋转晶体角度 + 焦散反向位移 + 镜面高光追踪）
      if (emblemRect && stage) {
        const cx = emblemRect.left + emblemRect.width / 2;
        const cy = emblemRect.top + emblemRect.height / 2;
        const gDist = Math.hypot(px - cx, py - cy);
        if (emblemRect.width > 16 && gDist <= 320) {
          const nx = Math.max(-1, Math.min(1, (px - cx) / 220));
          const ny = Math.max(-1, Math.min(1, (py - cy) / 220));
          stage.style.setProperty('--gk-gem-rx', (-ny * 8).toFixed(2) + 'deg');
          stage.style.setProperty('--gk-gem-ry', (nx * 10).toFixed(2) + 'deg');
          stage.style.setProperty('--gk-gem-cx', (-nx * 8).toFixed(1) + 'px');
          stage.style.setProperty('--gk-gem-cy', (-ny * 6).toFixed(1) + 'px');
          stage.style.setProperty('--gk-gem-gx', (50 + nx * 30).toFixed(1) + '%');
          stage.style.setProperty('--gk-gem-gy', (50 + ny * 30).toFixed(1) + '%');
          stage.classList.add('is-tilting');
        } else {
          clearHomeGemTilt();
        }
      } else if (stage) {
        clearHomeGemTilt();
      }
    }

    function onRimPointerMove(e) {
      if (!e || !Number.isFinite(e.clientX) || !Number.isFinite(e.clientY)) return;
      if (!isOpticalRimActive()) return;
      const dx = e.clientX - lastMovePtrX;
      const dy = e.clientY - lastMovePtrY;
      if (dx * dx + dy * dy < 16) return;
      lastMovePtrX = e.clientX;
      lastMovePtrY = e.clientY;
      lastPtrX = e.clientX;
      lastPtrY = e.clientY;
      const targetEl = e.target && typeof e.target.closest === 'function' ? e.target.closest(RIM_TARGETS_SEL) : null;
      if (targetEl) activeRimTarget = targetEl;
      const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
      const remain = 32 - (now - lastRimFlushAt);
      if (remain <= 0) {
        if (rimThrottleTimer) {
          clearTimeout(rimThrottleTimer);
          rimThrottleTimer = null;
        }
        if (!rimRafId) {
          rimRafId = requestAnimationFrame(flushOpticalRimFrame);
        }
      } else if (!rimThrottleTimer && !rimRafId) {
        // 节流窗口内补 trailing 调度，确保最后一次指针停留采样绝不丢失
        rimThrottleTimer = setTimeout(() => {
          rimThrottleTimer = null;
          if (!stopped && !rimRafId && isOpticalRimActive()) {
            rimRafId = requestAnimationFrame(flushOpticalRimFrame);
          }
        }, remain);
      }
    }

    function onRimPointerLeave() {
      lastPtrX = -9999;
      lastPtrY = -9999;
      lastMovePtrX = -9999;
      lastMovePtrY = -9999;
      clearAllOpticalRims();
    }

    function syncNightLamp() {
      let el = document.getElementById(NIGHT_LAYER_ID);
      const hr = new Date().getHours();
      const inNightWindow = hr >= 23 || hr < 5;
      const shouldShow = Boolean(
        cfg.enabled &&
        cfg.linkages?.nightLamp !== false &&
        (inNightWindow || cfg.linkages?.nightLampPreview)
      );
      if (!shouldShow) {
        if (el) el.classList.remove('is-visible');
        return;
      }
      if (!el) {
        el = document.createElement('div');
        el.id = NIGHT_LAYER_ID;
        document.body?.appendChild(el);
      }
      el.classList.add('is-visible');

      const todayKey = new Date().toISOString().slice(0, 10);
      let lastNightToastDay = '';
      try { lastNightToastDay = localStorage.getItem(NIGHT_TOAST_KEY) || ''; } catch {}
      if (inNightWindow && lastNightToastDay !== todayKey) {
        try { localStorage.setItem(NIGHT_TOAST_KEY, todayKey); } catch {}
        showSpeechBubble('夜深啦，基米窝小夜灯已温柔点亮，记得早点休息喵🌙', 4200);
      }
    }

    function triggerAuroraSweep(role) {
      if (!getMotionEnabled() || cfg.linkages?.roleSwitchAurora === false) return;
      const now = Date.now();
      if (now - lastSweepAt < 1200) return;
      lastSweepAt = now;
      let sweep = document.getElementById(AURORA_SWEEP_ID);
      if (!sweep) {
        sweep = document.createElement('div');
        sweep.id = AURORA_SWEEP_ID;
        document.body?.appendChild(sweep);
      }
      const pal = ROLE_PALETTES[role] || ROLE_PALETTES.neon;
      sweep.style.background = pal.gradient;
      sweep.classList.remove('is-sweeping');
      void sweep.offsetWidth;
      sweep.classList.add('is-sweeping');
    }

    function isBubbleAnchorVisible(el, vw, vh) {
      if (!el || !el.isConnected || typeof el.getBoundingClientRect !== 'function') return null;
      if (el.classList?.contains('is-hidden') || el.closest?.('.is-hidden')) return null;
      try {
        const cs = typeof getComputedStyle === 'function' ? getComputedStyle(el) : null;
        if (cs && (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0)) return null;
      } catch {}
      const r = el.getBoundingClientRect();
      if (!r || !Number.isFinite(r.left) || !Number.isFinite(r.top)) return null;
      if (r.width <= 4 || r.height <= 4) return null;
      if (r.right <= 2 || r.left >= vw - 2 || r.bottom <= 2 || r.top >= vh - 2) return null;
      return r;
    }

    function refineBubbleAnchorEl(el) {
      if (!el || !el.isConnected) return null;
      if (el.id === HOME_EMBLEM_ID) {
        return el.querySelector?.('.gk-he-stage') || el;
      }
      if (el.id === ctx.dockId) {
        return el.querySelector?.('.gk-dock-cat') || el;
      }
      return el;
    }

    function resolveBubbleAnchorTarget(anchor, roleKey, vw, vh) {
      const explicitEl = refineBubbleAnchorEl(
        anchor && typeof anchor.getBoundingClientRect === 'function' ? anchor : anchor?.el
      );
      const explicitRect = isBubbleAnchorVisible(explicitEl, vw, vh);
      if (explicitRect) {
        return {
          el: explicitEl,
          x: explicitRect.left + explicitRect.width / 2,
          top: explicitRect.top,
          bottom: explicitRect.bottom,
          dynamic: false,
        };
      }

      if (
        anchor &&
        typeof anchor.x === 'number' &&
        typeof anchor.y === 'number' &&
        Number.isFinite(anchor.x) &&
        Number.isFinite(anchor.y) &&
        (anchor.x > 4 || anchor.y > 4) &&
        anchor.x >= 0 && anchor.x <= vw &&
        anchor.y >= 0 && anchor.y <= vh
      ) {
        return {
          el: null,
          x: anchor.x,
          top: anchor.y - 14,
          bottom: anchor.y + 14,
          dynamic: false,
        };
      }

      // 1. 优先锁定可见 Dock 中的小猫本体（无论左/右停靠、任意尺寸均严格对准猫头中心）
      const dock = document.getElementById(ctx.dockId);
      if (dock && dock.isConnected && !dock.classList.contains('is-hidden')) {
        const cat = dock.querySelector?.('.gk-dock-cat') || dock;
        const dr = isBubbleAnchorVisible(cat, vw, vh);
        if (dr && !(Math.abs(dr.left) < 1 && Math.abs(dr.top) < 1)) {
          return {
            el: cat,
            x: dr.left + dr.width / 2,
            top: dr.top,
            bottom: dr.bottom,
            dynamic: true,
          };
        }
      }

      // 2. ask_question 提问舞台激活（Dock 隐藏）时，锁定思考小猫本体
      const askStage = document.querySelector?.('[data-gk-ask-stage="1"]');
      if (askStage && askStage.isConnected) {
        const askTarget = askStage.querySelector?.('.gk-ask-ponder-img') || askStage.querySelector?.('.gk-ask-thought-bubble') || askStage;
        const ar = isBubbleAnchorVisible(askTarget, vw, vh);
        if (ar) {
          return {
            el: askTarget,
            x: ar.left + ar.width / 2,
            top: ar.top,
            bottom: ar.bottom,
            dynamic: true,
          };
        }
      }

      // 3. 首页舞台激活时，锁定正在说话的对应角色小猫
      const homeStage = document.getElementById(HOME_STAGE_ID);
      if (homeStage && homeStage.isConnected) {
        const actor = (roleKey && homeStage.querySelector?.('.gk-home-actor[data-home-role="' + roleKey + '"]'))
          || homeStage.querySelector?.('.gk-home-actor')
          || homeStage;
        const hr = isBubbleAnchorVisible(actor, vw, vh);
        if (hr) {
          return {
            el: actor,
            x: hr.left + hr.width / 2,
            top: hr.top,
            bottom: hr.bottom,
            dynamic: true,
          };
        }
      }

      // 4. 首页星钻可见时，锁定星钻核心
      const emblem = document.getElementById(HOME_EMBLEM_ID);
      if (emblem && emblem.isConnected) {
        const gemStage = emblem.querySelector?.('.gk-he-stage') || emblem;
        const er = isBubbleAnchorVisible(gemStage, vw, vh);
        if (er) {
          return {
            el: gemStage,
            x: er.left + er.width / 2,
            top: er.top,
            bottom: er.bottom,
            dynamic: true,
          };
        }
      }

      // 5. 输入栏可见时，对齐输入栏安全上沿（跟随 Dock 左右习惯）
      const inputBox = document.getElementById('antigravity.agentSidePanelInputBox');
      const composer = inputBox?.closest?.('.surface-composer-card, .surface-composer') || inputBox;
      const cr = isBubbleAnchorVisible(composer, vw, vh);
      if (cr) {
        const dockCfg = getDockConfig();
        const cx = dockCfg.side === 'right'
          ? Math.max(cr.left + 48, cr.right - 72)
          : Math.min(cr.right - 48, cr.left + 72);
        return {
          el: composer,
          x: cx,
          top: cr.top,
          bottom: cr.bottom,
          dynamic: true,
          composerSide: dockCfg.side === 'right' ? 'right' : 'left',
        };
      }

      // 6. 最终兜底：优先使用主聊天/首页视口中心（避免因左侧边栏导致视觉偏左）
      const mainPane = document.querySelector?.('[data-testid="conversation-view"], .agy-home');
      const mr = isBubbleAnchorVisible(mainPane, vw, vh);
      const fallbackX = mr ? mr.left + mr.width / 2 : vw / 2;
      const fallbackTop = Math.max(96, vh - 120);
      return {
        el: null,
        x: fallbackX,
        top: fallbackTop,
        bottom: Math.min(vh - 24, fallbackTop + 32),
        dynamic: true,
      };
    }

    function showSpeechBubble(text, duration = 2600, anchor = null) {
      if (typeof activeBubbleCleanup === 'function') {
        try { activeBubbleCleanup(); } catch {}
        activeBubbleCleanup = null;
      }
      document.querySelectorAll('.gk-speech-bubble').forEach((n) => n.remove());
      const roleKey = anchor && typeof anchor === 'object' && anchor.role ? String(anchor.role) : '';

      const b = document.createElement('div');
      b.className = 'gk-speech-bubble';
      b.textContent = text;
      if (roleKey && ROLE_PALETTES[roleKey]) {
        b.style.setProperty('--gk-bubble-accent', ROLE_PALETTES[roleKey].primary);
      }
      b.style.visibility = 'hidden';
      b.style.left = '0px';
      b.style.top = '0px';
      document.body?.appendChild(b);

      let trackedEl = null;
      let isDynamicAnchor = false;
      let composerSide = '';
      let lastTarget = null;
      let disposed = false;
      let rafSyncId = 0;
      let settleRaf1 = 0;
      let settleRaf2 = 0;
      let hideTimer = 0;
      let ro = null;

      function applyBubblePosition(target) {
        if (disposed || !b.isConnected || !target) return;
        const vw = window.innerWidth || 1280;
        const vh = window.innerHeight || 800;
        const padX = 12;
        const topSafe = 44;
        const bottomSafe = 14;
        const gap = 12;

        // 先重置位置到原点以获取自然单行/多行宽度，再落地后二阶段校验防止靠边折行砸穿锚点
        b.style.left = '0px';
        b.style.top = '0px';
        const r1 = b.getBoundingClientRect ? b.getBoundingClientRect() : null;
        let bw = Math.ceil((r1 && r1.width) || b.offsetWidth || 200);
        let bh = Math.ceil((r1 && r1.height) || b.offsetHeight || 42);
        bw = Math.min(Math.max(48, bw), Math.max(48, vw - padX * 2));

        const anchorX = Math.max(padX, Math.min(vw - padX, target.x));
        let left = Math.max(padX, Math.min(Math.max(padX, vw - bw - padX), Math.round(anchorX - bw / 2)));
        b.style.left = left + 'px';

        // 二阶段防折行校验：写入目标 left 后重测真实宽高，保证靠右时不会因换行变高盖住锚点
        const r2 = b.getBoundingClientRect ? b.getBoundingClientRect() : null;
        const finalW = Math.ceil((r2 && r2.width) || b.offsetWidth || bw);
        const finalH = Math.ceil((r2 && r2.height) || b.offsetHeight || bh);
        if (finalW !== bw || left + finalW > vw - padX) {
          left = Math.max(padX, Math.min(Math.max(padX, vw - finalW - padX), Math.round(anchorX - finalW / 2)));
          b.style.left = left + 'px';
        }

        let top = Math.round(target.top - finalH - gap);
        let placeBelow = false;
        if (top < topSafe) {
          const belowTop = Math.round(target.bottom + gap);
          if (belowTop + finalH <= vh - bottomSafe || (vh - belowTop) >= (target.top - topSafe)) {
            top = Math.max(topSafe, Math.min(Math.max(topSafe, vh - finalH - bottomSafe), belowTop));
            placeBelow = true;
          } else {
            top = Math.max(topSafe, Math.min(Math.max(topSafe, vh - finalH - bottomSafe), top));
          }
        } else if (top + finalH > vh - bottomSafe) {
          top = Math.max(topSafe, vh - finalH - bottomSafe);
        }

        b.classList.toggle('is-below', placeBelow);
        const tailX = Math.max(16, Math.min(Math.max(16, finalW - 16), Math.round(anchorX - left)));
        b.style.top = top + 'px';
        b.style.setProperty('--gk-tail-x', tailX + 'px');
        lastTarget = target;
      }

      function computeLiveTarget() {
        const vw = window.innerWidth || 1280;
        const vh = window.innerHeight || 800;
        if (trackedEl) {
          const tr = isBubbleAnchorVisible(trackedEl, vw, vh);
          if (tr && !(trackedEl.classList?.contains('gk-dock-cat') && Math.abs(tr.left) < 1 && Math.abs(tr.top) < 1)) {
            const x = composerSide
              ? (composerSide === 'right' ? Math.max(tr.left + 48, tr.right - 72) : Math.min(tr.right - 48, tr.left + 72))
              : (tr.left + tr.width / 2);
            return { el: trackedEl, x, top: tr.top, bottom: tr.bottom, dynamic: isDynamicAnchor, composerSide };
          }
          if (isDynamicAnchor) {
            const next = resolveBubbleAnchorTarget(null, roleKey, vw, vh);
            if (next && next.el) {
              trackedEl = next.el;
              composerSide = next.composerSide || '';
              return next;
            }
          }
          return lastTarget;
        }
        if (isDynamicAnchor) {
          const next = resolveBubbleAnchorTarget(null, roleKey, vw, vh);
          if (next) {
            if (next.el) {
              trackedEl = next.el;
              composerSide = next.composerSide || '';
            }
            return next;
          }
        }
        return lastTarget;
      }

      function scheduleReposition() {
        if (disposed || rafSyncId) return;
        if (typeof requestAnimationFrame === 'function') {
          rafSyncId = requestAnimationFrame(() => {
            rafSyncId = 0;
            if (disposed || !b.isConnected) return;
            const next = computeLiveTarget();
            if (next) applyBubblePosition(next);
          });
        } else {
          const next = computeLiveTarget();
          if (next) applyBubblePosition(next);
        }
      }

      function cleanup() {
        if (disposed) return;
        disposed = true;
        if (hideTimer) clearTimeout(hideTimer);
        if (rafSyncId && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(rafSyncId);
        if (settleRaf1 && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(settleRaf1);
        if (settleRaf2 && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(settleRaf2);
        try { window.removeEventListener('resize', scheduleReposition); } catch {}
        try { window.removeEventListener('scroll', scheduleReposition, true); } catch {}
        try { ro?.disconnect?.(); } catch {}
        ro = null;
        if (b.isConnected) b.remove();
        if (activeBubbleCleanup === cleanup) activeBubbleCleanup = null;
      }

      activeBubbleCleanup = cleanup;
      b.addEventListener('click', cleanup);

      const vw0 = window.innerWidth || 1280;
      const vh0 = window.innerHeight || 800;
      const initialTarget = resolveBubbleAnchorTarget(anchor, roleKey, vw0, vh0);
      trackedEl = initialTarget.el || null;
      isDynamicAnchor = Boolean(initialTarget.dynamic);
      composerSide = initialTarget.composerSide || '';
      applyBubblePosition(initialTarget);
      b.style.visibility = '';

      try { window.addEventListener('resize', scheduleReposition, { passive: true }); } catch {}
      try { window.addEventListener('scroll', scheduleReposition, { capture: true, passive: true }); } catch {}
      if (typeof ResizeObserver === 'function' && trackedEl) {
        try {
          ro = new ResizeObserver(scheduleReposition);
          ro.observe(trackedEl);
          const dockParent = trackedEl.closest?.('#' + ctx.dockId);
          if (dockParent && dockParent !== trackedEl) ro.observe(dockParent);
        } catch {}
      }
      if (typeof requestAnimationFrame === 'function') {
        settleRaf1 = requestAnimationFrame(() => {
          settleRaf1 = 0;
          scheduleReposition();
          settleRaf2 = requestAnimationFrame(() => {
            settleRaf2 = 0;
            scheduleReposition();
          });
        });
      }

      hideTimer = setTimeout(cleanup, duration);
    }

    /** 释放高可见度彩色发光 SVG 爪印/星芒/晶棱星尘雨 */
    function spawnStardust(originX, originY, count = 32, mode = 'confetti', roleOverride = '') {
      if (cfg.focusMode && mode !== 'force') return;
      const pal = ROLE_PALETTES[roleOverride] || ROLE_PALETTES[resolveActiveRoleId(ctx.getActivity())] || ROLE_PALETTES.neon;
      const colors = [pal.primary, pal.accent2, pal.accent3, '#a855f7', '#ec4899'];
      const kinds = mode === 'paw' ? ['paw', 'paw', 'star', 'prism'] : ['star', 'paw', 'prism'];
      const actualCount = mode === 'paw' ? Math.max(32, count) : Math.max(16, count);
      for (let i = 0; i < actualCount; i++) {
        const sizePx = mode === 'paw' ? Math.round(24 + Math.random() * 14) : Math.round(20 + Math.random() * 10);
        const col = colors[i % colors.length];
        const p = makeGlowingSvgParticle(kinds[i % kinds.length], sizePx, col, pal.glow);
        p.className = 'gk-stardust-particle';
        const x = mode === 'paw'
          ? Math.round(Math.random() * (window.innerWidth - 48) + 24)
          : Math.round(originX + (Math.random() - 0.5) * 200);
        const y = mode === 'paw'
          ? Math.round(-28 - Math.random() * 60)
          : Math.round(originY - 14 - Math.random() * 26);
        const durSec = mode === 'paw' ? (2.8 + Math.random() * 1.5) : (1.1 + Math.random() * 0.5);
        p.style.left = x + 'px';
        p.style.top = y + 'px';
        p.style.setProperty('--dx', Math.round((Math.random() - 0.5) * 140) + 'px');
        p.style.setProperty('--dy', (mode === 'paw' ? Math.round(window.innerHeight * 0.85 + Math.random() * 160) : Math.round(-65 - Math.random() * 80)) + 'px');
        p.style.setProperty('--rot', Math.round((Math.random() - 0.5) * 340) + 'deg');
        p.style.setProperty('--dur', durSec.toFixed(2) + 's');
        document.body?.appendChild(p);
        setTimeout(() => { if (p.isConnected) p.remove(); }, Math.round(durSec * 1000) + 150);
      }
    }

    function triggerHiveParadeBurst(role, source = 'host') {
      const now = Date.now();
      if (now - lastBurstAt < 1800) return;
      lastBurstAt = now;
      if (cfg.focusMode && source === 'auto') return;

      document.querySelectorAll('.gk-parade-overlay, .gk-parade-banner').forEach((n) => n.remove());
      const banner = document.createElement('div');
      banner.className = 'gk-parade-banner';
      banner.textContent = '💥 捅了基米窝！5 位哈基米全员集结巡游喵~';
      document.body?.appendChild(banner);
      setTimeout(() => { if (banner.isConnected) banner.remove(); }, 3400);

      const overlay = document.createElement('div');
      overlay.className = 'gk-parade-overlay';
      const track = document.createElement('div');
      track.className = 'gk-parade-track';
      for (const r of ['neon', 'hydrogen', 'carbon', 'claude', 'gpt']) {
        const img = document.createElement('img');
        img.src = \`\${ctx.server}/gemineko-sprites/\${r}-running.png?q=\${getSpriteQuality()}&v=0.7.10\`;
        img.alt = r;
        track.appendChild(img);
      }
      overlay.appendChild(track);
      document.body?.appendChild(overlay);
      setTimeout(() => { if (overlay.isConnected) overlay.remove(); }, 3700);

      spawnStardust(window.innerWidth / 2, window.innerHeight - 110, 26, 'force');
      if (source === 'host') {
        postEvent({ type: 'hive-poke-burst', role, combo: 5, source: 'host' });
      }
    }

    function postEvent(payload) {
      fetch(\`\${ctx.server}/api/theme/event\`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Sidecar-Token': ctx.token,
        },
        body: JSON.stringify(payload),
      }).catch(() => {});
    }

    function persistPatch(patch) {
      if (patch?.typography && typeof patch.typography === 'object') {
        writeHostLocalTypo(patch.typography);
      }
      if (patch?.dock && typeof patch.dock === 'object') {
        writeHostDockCfg(patch.dock);
      }
      if (patch?.spriteQuality) {
        writeHostSpriteQ(patch.spriteQuality);
      }
      const optimisticTypo = patch?.typography || readHostLocalTypo();
      const optimisticDock = patch?.dock ? writeHostDockCfg(patch.dock) : readHostDockCfg();
      const optimisticQ = normSpriteQ(patch?.spriteQuality) || readHostSpriteQ();
      fetch(\`\${ctx.server}/api/theme/config\`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Sidecar-Token': ctx.token,
        },
        body: JSON.stringify(patch),
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d?.config) {
            let nextCfg = d.config.typography || !optimisticTypo
              ? d.config
              : { ...d.config, typography: optimisticTypo };
            if (!nextCfg.dock && optimisticDock) {
              nextCfg = { ...nextCfg, dock: optimisticDock };
            }
            if (!normSpriteQ(nextCfg.spriteQuality) && optimisticQ) {
              nextCfg = { ...nextCfg, spriteQuality: optimisticQ };
            }
            applyConfig(nextCfg);
          }
        })
        .catch(() => {});
    }

    function onDockPoke(role, clientX, clientY, anchorEl = null) {
      const r = ROLE_PALETTES[role] ? role : 'neon';
      const pts = addIntimacy(r);
      const dockEl = document.getElementById(ctx.dockId);
      const isSpinoActive = Boolean(dockEl && dockEl.classList.contains('gk-egg-spino-active'));

      const now = Date.now();
      pokeTimestamps = pokeTimestamps.filter((t) => now - t <= 3000);
      pokeTimestamps.push(now);
      const willParadeBurst = pokeTimestamps.length >= 5 && cfg.linkages?.pokeBurst !== false;

      if (anchorEl && cfg.enabled !== false && !cfg.focusMode && !isSpinoActive) {
        try {
          anchorEl.classList.remove('gk-headpat-squish');
          void anchorEl.offsetWidth;
          anchorEl.classList.add('gk-headpat-squish');
          setTimeout(() => {
            try { anchorEl.classList.remove('gk-headpat-squish'); } catch {}
          }, 340);
        } catch {}
      }

      const patRes = window.__geminekoVoice?.playHeadpat?.(r, {
        isSpinosaurusActive: isSpinoActive,
        isParadeBurst: willParadeBurst,
      });

      const lines = ROLE_POKE_LINES[r] || ROLE_POKE_LINES.neon;
      const line = (!isSpinoActive && patRes?.subtitle) ? patRes.subtitle : lines[pts % lines.length];
      showSpeechBubble(\`\${line}（亲密值 \${pts}）\`, 2600, { el: anchorEl, x: clientX, y: clientY, role: r });
      window.__geminekoVoice?.reportEvent?.({ type: 'intimacy', delta: 1 });

      if (willParadeBurst) {
        pokeTimestamps = [];
        triggerHiveParadeBurst(r, 'host');
      } else {
        spawnStardust(clientX, clientY, 12, 'confetti', r);
      }
    }

    function onActivityUpdate(activity) {
      if (stopped || !activity) return;
      const effectiveRole = resolveActiveRoleId(activity);
      const isActive = Boolean(activity.active);
      if (effectiveRole !== lastAppliedRole || isActive !== lastAppliedActive) {
        applyThemeDom(activity, { activityOnly: true });
      } else if (cfg.enabled) {
        syncCornerWatermark(activity, effectiveRole);
        syncComposerBreath(activity);
      }

      const nextRole = activity.role || 'neon';
      if (lastRole && nextRole !== lastRole) {
        triggerAuroraSweep(nextRole);
      }
      lastRole = nextRole;

      if (isActive && !lastActive) {
        activeSinceMs = Date.now();
      } else if (!isActive && lastActive) {
        const elapsed = Date.now() - activeSinceMs;
        if (
          elapsed >= 4000 &&
          !activity.hasError &&
          cfg.enabled &&
          cfg.linkages?.taskFinishConfetti !== false &&
          activity.turnCompletedAt !== lastTurnSig
        ) {
          lastTurnSig = activity.turnCompletedAt || String(Date.now());
          const homeStageEl = document.getElementById(HOME_STAGE_ID);
          const homeRect = homeStageEl && homeStageEl.isConnected ? homeStageEl.getBoundingClientRect() : null;
          const isHomeVisible = Boolean(homeRect && homeRect.width > 40 && homeRect.height > 20);
          const askStageEl = document.querySelector('[data-gk-ask-stage="1"]');
          const isAskVisible = Boolean(askStageEl && askStageEl.isConnected && askStageEl.offsetHeight > 40);
          const hasConvTurns = document.querySelectorAll('[data-testid="agent-response"], [data-testid="planner-response-text"], [data-testid="user-input-step"], [data-testid="user-message-bubble"]').length > 0;
          if (isHomeVisible || isAskVisible || !hasConvTurns) {
            window.__GEMINEKO_MEME_API__?.dismissFinishSticker?.();
          } else {
            const dock = document.getElementById(ctx.dockId);
            const dr = dock && !dock.classList.contains('is-hidden') ? dock.getBoundingClientRect() : null;
            const rect = dr && dr.width > 0 ? dr : { left: window.innerWidth * 0.4, top: window.innerHeight - 120 };
            spawnStardust(rect.left + 80, rect.top, 20, 'confetti');
            if (cfg.memes?.enabled !== false && cfg.memes?.autoFinishSticker !== false) {
              ctx.onLongTaskFinished?.(nextRole);
            }
          }
        }
      }
      lastActive = isActive;

      if (
        activity.hasError &&
        activity.errorSeq &&
        activity.errorSeq !== lastErrorSeq &&
        cfg.enabled &&
        cfg.linkages?.errorHissShake !== false
      ) {
        lastErrorSeq = activity.errorSeq;
        const dock = document.getElementById(ctx.dockId);
        if (dock) {
          dock.classList.remove('gk-hiss-shake');
          void dock.offsetWidth;
          dock.classList.add('gk-hiss-shake');
        }
        showSpeechBubble('嘶哈——检测到工具报错啦，快来一起排查喵💢', 3200);
      }
    }

    function togglePrivacyHideWorkspaces() {
      const next = !Boolean(cfg.privacyHideWorkspaces);
      writeHostPrivacyWs(next);
      applyConfig({ ...cfg, privacyHideWorkspaces: next });
      persistPatch({ privacyHideWorkspaces: next });
    }

    function syncPrivacyWsHoverButton(sbRoot) {
      let btn = document.getElementById(PRIVACY_WS_BTN_ID);
      if (!cfg.enabled) {
        if (btn) btn.remove();
        return;
      }
      const sb = sbRoot || document.querySelector('aside.bg-sidebar, div.h-full.bg-sidebar');
      const setBtn = sb?.querySelector?.('[data-testid="settings-button"]') || document.querySelector('[data-testid="settings-button"]');
      const rect = setBtn?.getBoundingClientRect?.();
      if (!sb || !rect || rect.width < 40 || rect.height < 16) {
        if (btn) btn.style.display = 'none';
        return;
      }
      if (!btn) {
        btn = document.createElement('button');
        btn.id = PRIVACY_WS_BTN_ID;
        btn.type = 'button';
        btn.addEventListener('click', (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          togglePrivacyHideWorkspaces();
        });
        document.body?.appendChild(btn);
      }
      const hidden = Boolean(cfg.privacyHideWorkspaces);
      btn.style.display = 'inline-flex';
      btn.textContent = hidden ? '🙈' : '👁️';
      btn.title = hidden
        ? '已隐藏侧边栏所有工作区 · 点击恢复显示（快捷键 Alt+Shift+H）'
        : '一键隐藏侧边栏所有工作区（脱敏录制 · 快捷键 Alt+Shift+H）';
      btn.classList.toggle('is-active', hidden);
      btn.style.left = Math.max(8, Math.round(rect.right - 30)) + 'px';
      btn.style.top = Math.max(8, Math.round(rect.top + (rect.height - 26) / 2)) + 'px';
    }

    function ensureMiniBar() {
      let bar = document.getElementById(MINI_BAR_ID);
      if (bar) return bar;
      bar = document.createElement('div');
      bar.id = MINI_BAR_ID;
      bar.innerHTML = \`
        <div style="display:flex;justify-content:space-between;align-items:center;font-weight:700;gap:6px;">
          <span data-egg-rave-title="1" style="cursor:pointer;" title="连点三次试试？🎧">🎨 基米窝主题与汉化快切</span>
          <span style="display:inline-flex;align-items:center;gap:4px;">
            <button class="gk-mini-chip" data-act="open-widgets" title="在右侧《基米窝》打开控件商店与交互微调">🧩 控件商店 ↗</button>
            <button class="gk-mini-chip is-active" data-act="open-workshop" title="在右侧《基米窝》打开完整主题商店与全部设置">🏪 商店 ↗</button>
          </span>
        </div>
        <div class="gk-mini-label">基底配色：</div>
        <div class="gk-mini-row" data-group="presets">
          <button class="gk-mini-chip" data-preset="auto">跟随宿主</button>
          <button class="gk-mini-chip" data-preset="nebula-day">星云冷白</button>
          <button class="gk-mini-chip" data-preset="cream-paper">奶油暖纸</button>
          <button class="gk-mini-chip" data-preset="starry-nest">星空猫窝</button>
          <button class="gk-mini-chip" data-preset="carbon-obsidian">碳晶黑曜</button>
        </div>
        <div class="gk-mini-label">视觉模式：</div>
        <div class="gk-mini-row">
          <button class="gk-mini-chip" data-intensity="optical-neko">光学高定</button>
          <button class="gk-mini-chip" data-intensity="vivid">浓郁二次元</button>
          <button class="gk-mini-chip" data-intensity="minimal">极简专注</button>
        </div>
        <div class="gk-mini-label">反重力宿主汉化：</div>
        <div class="gk-mini-row">
          <button class="gk-mini-chip" data-i18n="auto">跟随系统</button>
          <button class="gk-mini-chip" data-i18n="neko-zh">哈基米萌系</button>
          <button class="gk-mini-chip" data-i18n="zh">标准中文</button>
          <button class="gk-mini-chip" data-i18n="off">English</button>
        </div>
        <div class="gk-mini-row" style="margin-top:4px;">
          <button class="gk-mini-chip" data-act="open-achievements">🏆 成就</button>
          <button class="gk-mini-chip" data-act="meme-picker">😸 表情库</button>
          <button class="gk-mini-chip" data-act="toggle-privacy-ws" title="一键隐藏侧边栏所有工作区与对话列表，方便脱敏录屏（快捷键 Alt+Shift+H）">🙈 隐工作区</button>
          <button class="gk-mini-chip" data-act="toggle-focus">专注 0fps</button>
          <button class="gk-mini-chip" data-act="toggle-enabled">总开关</button>
        </div>
      \`;
      bar.addEventListener('click', (e) => {
        const btn = e.target.closest('button');
        if (!btn) return;
        const preset = btn.getAttribute('data-preset');
        const intensity = btn.getAttribute('data-intensity');
        const i18nMode = btn.getAttribute('data-i18n');
        const act = btn.getAttribute('data-act');
        if (preset) {
          applyConfig({ ...cfg, enabled: true, preset, activeThemePackId: 'official-gemineko', activeThemePack: null });
          persistPatch({ enabled: true, preset, activeThemePackId: 'official-gemineko' });
        } else if (intensity) {
          applyConfig({ ...cfg, enabled: true, themeIntensity: intensity });
          persistPatch({ enabled: true, themeIntensity: intensity });
        } else if (i18nMode) {
          const nextI18n = { ...(cfg.i18n || {}), mode: i18nMode };
          applyConfig({ ...cfg, i18n: nextI18n });
          persistPatch({ i18n: nextI18n });
        } else if (act === 'toggle-focus') {
          const next = !cfg.focusMode;
          applyConfig({ ...cfg, focusMode: next });
          persistPatch({ focusMode: next });
        } else if (act === 'toggle-privacy-ws') {
          togglePrivacyHideWorkspaces();
        } else if (act === 'toggle-enabled') {
          const next = !cfg.enabled;
          applyConfig({ ...cfg, enabled: next });
          persistPatch({ enabled: next });
        } else if (act === 'meme-picker') {
          bar.classList.remove('is-open');
          ctx.openMemePicker?.(bar);
        } else if (act === 'open-widgets') {
          bar.classList.remove('is-open');
          openNativeSidecarWorkshop('widgets');
        } else if (act === 'open-workshop') {
          bar.classList.remove('is-open');
          openNativeSidecarWorkshop('store');
        } else if (act === 'open-achievements') {
          bar.classList.remove('is-open');
          openNativeSidecarWorkshop('achievements');
        }
      });
      document.body?.appendChild(bar);
      return bar;
    }

    function positionMiniBar(anchorBtn) {
      const bar = document.getElementById(MINI_BAR_ID);
      if (!bar || !bar.classList.contains('is-open')) return;
      const barW = bar.offsetWidth || 308;
      const barH = bar.offsetHeight || 220;
      const r = anchorBtn && typeof anchorBtn.getBoundingClientRect === 'function'
        ? anchorBtn.getBoundingClientRect()
        : { left: 16, right: 320, top: window.innerHeight - 100 };
      const preferRight = getDockConfig().side === 'right' || r.left + barW > window.innerWidth - 12;
      const rawLeft = preferRight ? Math.round(r.right - barW) : Math.round(r.left);
      const left = Math.max(12, Math.min(Math.max(12, window.innerWidth - barW - 12), rawLeft));
      const top = Math.max(16, Math.round(r.top - barH - 10));
      bar.style.left = left + 'px';
      bar.style.top = top + 'px';
    }

    function syncMiniBarState() {
      const bar = document.getElementById(MINI_BAR_ID);
      if (!bar) return;
      bar.querySelectorAll('[data-preset]').forEach((b) => {
        b.classList.toggle('is-active', cfg.enabled && b.getAttribute('data-preset') === cfg.preset);
      });
      bar.querySelectorAll('[data-intensity]').forEach((b) => {
        const curInt = cfg.themeIntensity === 'balanced' ? 'optical-neko' : (cfg.themeIntensity || 'optical-neko');
        b.classList.toggle('is-active', cfg.enabled && b.getAttribute('data-intensity') === curInt);
      });
      bar.querySelectorAll('[data-i18n]').forEach((b) => {
        b.classList.toggle('is-active', b.getAttribute('data-i18n') === (cfg.i18n?.mode || 'auto'));
      });
      const focusBtn = bar.querySelector('[data-act="toggle-focus"]');
      if (focusBtn) focusBtn.classList.toggle('is-active', Boolean(cfg.focusMode));
      const privBtn = bar.querySelector('[data-act="toggle-privacy-ws"]');
      if (privBtn) privBtn.classList.toggle('is-active', Boolean(cfg.privacyHideWorkspaces));
      const enBtn = bar.querySelector('[data-act="toggle-enabled"]');
      if (enBtn) enBtn.classList.toggle('is-active', Boolean(cfg.enabled));
    }

    function dismissFirstRunHint(persist = true) {
      if (firstRunAutoHideTimer) {
        clearTimeout(firstRunAutoHideTimer);
        firstRunAutoHideTimer = 0;
      }
      if (persist) {
        try { localStorage.setItem(FIRST_RUN_HINT_KEY, '1'); } catch {}
      }
      const hint = document.getElementById(FIRST_RUN_HINT_ID);
      if (hint) hint.remove();
    }

    function maybeShowFirstRunHint() {
      if (stopped || !cfg.enabled || cfg.focusMode) return;
      let seen = false;
      try { seen = localStorage.getItem(FIRST_RUN_HINT_KEY) === '1'; } catch {}
      if (seen || document.getElementById(FIRST_RUN_HINT_ID)) return;
      if (firstRunHintTimer) clearTimeout(firstRunHintTimer);
      firstRunHintTimer = setTimeout(() => {
        firstRunHintTimer = 0;
        if (stopped || !cfg.enabled || cfg.focusMode) return;
        try {
          if (localStorage.getItem(FIRST_RUN_HINT_KEY) === '1') return;
        } catch {}
        if (!document.querySelector('[data-testid="sidecar-iframe"]')) {
          const hint = document.createElement('div');
          hint.id = FIRST_RUN_HINT_ID;
          hint.innerHTML = '<div>✨ 点击旁边 <strong>🎨</strong> 可快切主题；右侧原生 <strong>《基米窝》</strong> 侧边栏内有完整<strong>主题商店</strong>、<strong>成就皮肤</strong>与全部设置喵～</div><div class="gk-hint-actions"><button type="button" class="gk-hint-btn is-primary" data-hint-act="open-store">🏪 展开商店与设置</button><button type="button" class="gk-hint-btn" data-hint-act="dismiss">知道了</button></div>';
          hint.addEventListener('click', (ev) => {
            const btn = ev.target.closest('button');
            if (!btn) return;
            const act = btn.getAttribute('data-hint-act');
            dismissFirstRunHint(true);
            if (act === 'open-store') {
              openNativeSidecarWorkshop('store');
            }
          });
          document.body?.appendChild(hint);

          const dockBtn = document.querySelector('#' + ctx.dockId + ' .gk-dock-theme-btn');
          const box = document.getElementById('antigravity.agentSidePanelInputBox');
          const anchorEl = dockBtn || box;
          const r = anchorEl?.getBoundingClientRect?.();
          const hw = hint.offsetWidth || 300;
          const hh = hint.offsetHeight || 96;
          if (r && r.width > 0 && r.height > 0) {
            const left = Math.max(12, Math.min(window.innerWidth - hw - 12, Math.round(r.left)));
            const top = Math.max(16, Math.round(r.top - hh - 12));
            hint.style.left = left + 'px';
            hint.style.top = top + 'px';
          } else {
            hint.style.right = '20px';
            hint.style.bottom = '24px';
          }
          firstRunAutoHideTimer = setTimeout(() => dismissFirstRunHint(true), 14000);
        }
      }, 3200);
    }

    function dismissSidecarGuide() {
      if (sidecarGuideTimer) {
        clearTimeout(sidecarGuideTimer);
        sidecarGuideTimer = 0;
      }
      const g = document.getElementById(SIDECAR_GUIDE_ID);
      if (g) g.remove();
    }

    function showSidecarGuide(tab = 'store') {
      dismissSidecarGuide();
      const tabLabel = tab === 'achievements' ? '成就殿堂 / 皮肤' : (tab === 'workshop' ? '精细工坊' : '主题商店 / 设置');
      const guide = document.createElement('div');
      guide.id = SIDECAR_GUIDE_ID;
      guide.innerHTML = '<div>🏪 点右上角面板图标打开 <strong>「Gemineko Hive · 基米窝」</strong> 侧边栏，即可使用<strong>' + tabLabel + '</strong>（已同步就绪 ✨）</div><div class="gk-guide-actions"><button type="button" class="gk-guide-btn" data-guide-dismiss="1">知道了</button></div>';
      guide.addEventListener('click', (ev) => {
        if (ev.target.closest('[data-guide-dismiss]')) {
          dismissSidecarGuide();
        }
      });
      document.body?.appendChild(guide);
      sidecarGuideTimer = setTimeout(() => dismissSidecarGuide(), 8000);
    }

    const UNIFIED_SWARM_TAB_RE = /^(?:Swarm|Gemineko\\s*Hive(?:\\s*[·•\\-]\\s*(?:基米窝|Swarm))?|基米窝(?:\\s*[·•\\-]\\s*Swarm)?)$/i;

    function isNativeTabSelected(el) {
      if (!el) return false;
      return (
        el.getAttribute('aria-selected') === 'true' ||
        el.getAttribute('data-state') === 'active' ||
        el.getAttribute('data-active') === 'true' ||
        el.classList?.contains?.('active')
      );
    }

    function findGeminekoSidecarIframe() {
      let serverOrigin = '';
      try { if (ctx.server) serverOrigin = new URL(ctx.server).origin; } catch {}
      const frames = [...document.querySelectorAll('iframe[data-testid="sidecar-iframe"], [data-testid="sidecar-iframe-slot"] iframe')];
      const visibleFrames = [];
      for (const fr of frames) {
        const src = String(fr.getAttribute('src') || fr.src || '');
        if (!src) continue;
        const r = fr.getBoundingClientRect();
        if (r.width <= 80 || r.height <= 80) continue;
        try {
          if (serverOrigin && new URL(src, window.location.href).origin === serverOrigin) {
            return fr;
          }
        } catch {}
        visibleFrames.push(fr);
      }
      // 二合一模式：优先识别当前已激活的合体 Swarm / 基米窝标签页对应的原生 sidecar-iframe
      if (visibleFrames.length > 0) {
        const tabBtn = findNativeGeminekoTabButton();
        if (tabBtn && (isNativeTabSelected(tabBtn) || visibleFrames.length === 1)) {
          return visibleFrames[0];
        }
        const titled = visibleFrames.find((fr) => /swarm|gemineko|基米窝/i.test(String(fr.getAttribute('title') || fr.getAttribute('name') || fr.getAttribute('src') || '')));
        if (titled) return titled;
      }
      return null;
    }

    function flashNativeSidecarContainer(iframe) {
      const target = iframe?.closest?.('[data-testid="sidecar-iframe-slot"]') || iframe;
      if (!target) return;
      target.classList.remove('gk-sidecar-focus-flash');
      void target.offsetWidth;
      target.classList.add('gk-sidecar-focus-flash');
      setTimeout(() => target.classList.remove('gk-sidecar-focus-flash'), 780);
    }

    function isSelfOverlayEl(el) {
      return Boolean(el?.closest?.('#gemineko-home-stage, #gemineko-dock-minibar, #gemineko-privacy-ws-toggle, #gemineko-context-menu, #gemineko-cdp-composer-dock, #' + SIDECAR_GUIDE_ID + ', #' + FIRST_RUN_HINT_ID + ', #' + HOME_WORKSHOP_ID));
    }

    function isExcludedHostRegion(el) {
      return Boolean(
        isSelfOverlayEl(el) ||
        el?.closest?.('[data-testid="conversation-view"], [data-testid="autoscroll-viewport"], aside.bg-sidebar'),
      );
    }

    function triggerMenuElement(el) {
      if (!el) return;
      for (const evtName of ['pointerenter', 'mouseenter', 'pointerdown', 'mousedown', 'mouseup']) {
        try {
          if (evtName.startsWith('pointer') && typeof PointerEvent === 'function') {
            el.dispatchEvent(new PointerEvent(evtName, { bubbles: true, cancelable: true, view: window }));
          } else {
            el.dispatchEvent(new MouseEvent(evtName, { bubbles: true, cancelable: true, view: window }));
          }
        } catch {}
      }
      try {
        el.click?.();
      } catch {
        try {
          el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window }));
        } catch {}
      }
    }

    function findNativeGeminekoTabButton() {
      const cands = [...document.querySelectorAll('button, [role="tab"]')];
      for (const el of cands) {
        if (isSelfOverlayEl(el) || el.getAttribute('data-gk-unified-entry') === '1') continue;
        const txt = String(el.textContent || el.getAttribute('aria-label') || el.getAttribute('title') || '').replace(/\\s+/g, ' ').trim();
        if (!txt || !UNIFIED_SWARM_TAB_RE.test(txt)) continue;
        const r = el.getBoundingClientRect();
        if (r.width > 20 && r.height > 14 && r.left > window.innerWidth * 0.42 && r.top < 110) {
          return el;
        }
      }
      return null;
    }

    function findPluginsMenuTrigger() {
      const matchTrigger = (el, requireRightSide = true) => {
        if (isExcludedHostRegion(el)) return false;
        if (el.children.length > 5) return false;
        const r = el.getBoundingClientRect();
        if (r.width < 32 || r.height < 18 || r.height > 64) return false;
        if (requireRightSide && r.left < window.innerWidth * 0.42 && !el.closest('[data-testid="overview-panel"]')) return false;
        const txt = String(el.textContent || el.getAttribute('aria-label') || '').replace(/\\s+/g, ' ').trim();
        return /^(?:Plugins|插件|猫窝插件)(?:\\s*[›>▶])?$/i.test(txt);
      };

      // 优先右侧侧边栏中的 Plugins / 猫窝插件触发器，再回退到 Overview 面板
      const sideRoots = [...document.querySelectorAll('[data-side-panel-body], [data-testid="sidecar-iframe-slot"], aside')];
      for (const root of sideRoots) {
        if (root.matches('aside.bg-sidebar')) continue;
        for (const el of root.querySelectorAll('button, [role="button"], [role="menuitem"], a, li, div')) {
          if (matchTrigger(el, true)) return el;
        }
      }
      const overviewRoots = [...document.querySelectorAll('[data-testid="overview-panel"], main')];
      for (const root of overviewRoots) {
        for (const el of root.querySelectorAll('button, [role="button"], [role="menuitem"], a, li, div')) {
          if (matchTrigger(el, true)) return el;
        }
      }
      for (const el of document.querySelectorAll('button, [role="button"], [role="menuitem"], a, li, div')) {
        if (matchTrigger(el, true)) return el;
      }
      return null;
    }

    function findNativeSidePanelToggle() {
      const semantic = [
        ...document.querySelectorAll(
          'button[data-testid*="side-panel" i], button[data-testid*="aux-pane" i], button[aria-label*="Side Panel" i], button[aria-label*="侧边" i], button[title*="Side Panel" i], button[title*="侧边" i]',
        ),
      ].find((el) => {
        if (isSelfOverlayEl(el)) return false;
        const r = el.getBoundingClientRect();
        return r.width > 12 && r.height > 12 && r.top < 100 && r.left > window.innerWidth * 0.4;
      });
      if (semantic) return semantic;

      const bar = document.querySelector('[data-testid="pane-titlebar-toolbar"], [data-testid="title-menu-bar"]');
      if (!bar) return null;
      const btns = [...bar.querySelectorAll('button')].filter((b) => {
        if (isSelfOverlayEl(b) || b.getAttribute('aria-haspopup') === 'menu') return false;
        const r = b.getBoundingClientRect();
        return r.width >= 16 && r.height >= 16 && r.left > window.innerWidth * 0.65 && r.top < 100;
      });
      btns.sort((a, b) => b.getBoundingClientRect().left - a.getBoundingClientRect().left);
      return btns[0] || null;
    }

    function findGeminekoMenuEntry() {
      const sels = '[role="menuitem"], [role="option"], [data-radix-collection-item], .agy-overlay button, .agy-overlay [role="button"], button, a, li, div, span';
      const nodes = [...document.querySelectorAll(sels)];
      const matches = [];
      for (const el of nodes) {
        if (isExcludedHostRegion(el)) continue;
        if (el.children.length > 5) continue;
        const inFloatingMenu = Boolean(el.closest('[role="menu"], [role="listbox"], .agy-overlay, [data-radix-popper-content-wrapper]'));
        if (el.offsetParent === null && !inFloatingMenu) continue;
        const r = el.getBoundingClientRect();
        if (r.width < 40 || r.height < 12 || r.height > 76) continue;
        const txt = String(el.textContent || el.getAttribute('aria-label') || '').replace(/\\s+/g, ' ').trim();
        if (!txt || txt.length > 48) continue;
        if (UNIFIED_SWARM_TAB_RE.test(txt)) {
          const target = el.closest('[role="menuitem"], [role="option"], [data-radix-collection-item], button, a, li') || el;
          if (target.getAttribute('data-gk-unified-entry') === '1') continue;
          const isInteractive = Boolean(target.matches?.('[role="menuitem"], [role="option"], [data-radix-collection-item], button, a, li'));
          const isNativeSwarm = /^Swarm$/i.test(txt);
          matches.push({ target, inFloatingMenu, isInteractive, isNativeSwarm, childCount: el.children.length });
        }
      }
      if (!matches.length) return null;
      matches.sort((a, b) => Number(b.inFloatingMenu) - Number(a.inFloatingMenu) || Number(b.isNativeSwarm) - Number(a.isNativeSwarm) || Number(b.isInteractive) - Number(a.isInteractive) || a.childCount - b.childCount);
      return matches[0].target;
    }

    function clearUnifiedHiveMenuEntries() {
      document.querySelectorAll('[data-gk-unified-entry="1"]').forEach((n) => n.remove());
    }

    function isTrustedHostOrigin(originStr) {
      const o = String(originStr || '').trim();
      if (!o || o === 'null') return false;
      if (ctx.server) {
        try {
          if (o === new URL(ctx.server).origin) return true;
        } catch {}
      }
      if (typeof window !== 'undefined' && window.location?.origin && window.location.origin !== 'null' && o === window.location.origin) {
        return true;
      }
      if (/^https?:\\/\\/(?:127\\.0\\.0\\.1|localhost)(?::\\d+)?$/i.test(o)) return true;
      if (/^(?:vscode-file|file|vscode-webview|sidecar|agy-sidecar|app|antigravity|plugin):/i.test(o)) return true;
      return false;
    }

    function resolveIframeTargetOrigin(frame) {
      if (!frame) return null;
      const src = String(frame.getAttribute?.('src') || frame.src || '').trim();
      if (src) {
        try {
          const parsed = new URL(src, window.location?.href || undefined);
          if (/^https?:$/i.test(parsed.protocol)) {
            if (/^(?:127\\.0\\.0\\.1|localhost)$/i.test(parsed.hostname)) {
              return parsed.origin;
            }
            return null;
          }
          if (/^(?:vscode-file|vscode-webview|sidecar|agy-sidecar|app|antigravity|plugin):$/i.test(parsed.protocol)) {
            return parsed.origin && parsed.origin !== 'null' ? parsed.origin : '*';
          }
          if (/^(?:file|about|blob):$/i.test(parsed.protocol)) {
            return '*';
          }
          return null;
        } catch {
          return null;
        }
      }
      if (ctx.server) {
        try {
          return new URL(ctx.server).origin;
        } catch {}
      }
      return null;
    }

    function findTrustedLocalSourceIframe(win) {
      if (!win) return null;
      const frames = document.querySelectorAll('iframe[data-testid="sidecar-iframe"], [data-testid="sidecar-iframe-slot"] iframe, iframe.gk-hw-frame');
      for (const fr of frames) {
        if (fr.contentWindow === win) return fr;
      }
      return null;
    }

    function pushBridgeToUnifiedIframes(force = false) {
      if (!ctx.server) return;
      const frames = document.querySelectorAll('iframe[data-testid="sidecar-iframe"], [data-testid="sidecar-iframe-slot"] iframe');
      for (const fr of frames) {
        if (!force && bridgedIframes && bridgedIframes.has(fr)) continue;
        const targetOrigin = resolveIframeTargetOrigin(fr);
        if (!targetOrigin) continue;
        try {
          fr.contentWindow?.postMessage({
            type: 'gemineko:bridge-endpoint',
            origin: String(ctx.server).replace(/\\/+$/, ''),
            token: String(ctx.token || ''),
          }, targetOrigin);
          bridgedIframes?.add(fr);
        } catch {}
      }
    }

    /** 在右侧「猫窝总览」、新建标签页与「+」面板菜单中紧贴「猫窝插件」正上方注入唯一的一级入口「基米窝 · Swarm」（严格排除会话三点菜单且杜绝重复行） */
    function syncUnifiedHiveMenuEntry() {
      if (!cfg.enabled) {
        clearUnifiedHiveMenuEntries();
        return;
      }
      pushBridgeToUnifiedIframes();
      const containers = document.querySelectorAll('[data-testid="overview-panel"], [data-side-panel-body], [role="menu"], .agy-overlay');
      const isZh = cfg?.i18n?.mode !== 'off';
      const labelText = isZh ? '基米窝 · Swarm' : 'Gemineko Hive';
      const iconUrl = ctx.server ? (String(ctx.server).replace(/\\/+$/, '') + '/gemineko-sprites/reasoning-star-gem.png') : '';

      for (const box of containers) {
        if (!box || isExcludedHostRegion(box)) continue;
        // 严禁把入口误插进「重命名 / 置顶 / 归档 / 复制」这类对话三点操作菜单
        const boxText = String(box.textContent || '');
        if (/(?:重命名|归档|Rename|Archive)/i.test(boxText) && !box.matches('[data-testid="overview-panel"], [data-side-panel-body]')) {
          box.querySelectorAll('[data-gk-unified-entry="1"]').forEach((n) => n.remove());
          continue;
        }
        // 对于非总览/非侧栏的普通弹层菜单，仅当包含工具入口（爪印审阅/终端/浏览器/Side Question）时才注入
        if (!box.matches('[data-testid="overview-panel"], [data-side-panel-body]') && !/(?:爪印审阅|Review Changes|喵令终端|Terminal|浏览器|Browser|Side Question)/i.test(boxText)) {
          continue;
        }
        // 防嵌套容器重复注入：先检查当前容器及其内部是否已有入口（若有超过 1 个顺手去重）
        const existingList = [...box.querySelectorAll('[data-gk-unified-entry="1"]')];
        if (existingList.length > 1) {
          existingList.slice(1).forEach((dup) => dup.remove());
        }
        if (existingList.length >= 1) {
          const lbl = existingList[0].querySelector('.gk-uh-label');
          if (lbl && lbl.textContent !== labelText) lbl.textContent = labelText;
          continue;
        }
        const rows = [...box.querySelectorAll('button, [role="button"], [role="menuitem"], [role="option"], [data-radix-collection-item], a, li, div')];
        let pluginsRow = null;
        for (const el of rows) {
          if (el.getAttribute('data-gk-unified-entry') === '1') continue;
          if (el.children.length > 5) continue;
          const txt = String(el.textContent || el.getAttribute('aria-label') || '').replace(/\\s+/g, ' ').trim();
          if (!/^(?:Plugins|插件|猫窝插件)(?:\\s*[›>▶])?$/i.test(txt)) continue;
          const r = el.getBoundingClientRect();
          if (r.width < 48 || r.height < 18 || r.height > 64) continue;
          pluginsRow = el.closest('[role="menuitem"], [role="option"], [data-radix-collection-item], button, a, li') || el;
          break;
        }
        if (!pluginsRow || !pluginsRow.parentElement) continue;
        const parent = pluginsRow.parentElement;
        if (parent.querySelector('[data-gk-unified-entry="1"]')) continue;
        const entry = document.createElement('button');
        entry.type = 'button';
        entry.className = 'gk-unified-hive-entry';
        entry.setAttribute('data-gk-unified-entry', '1');
        entry.setAttribute('data-gemineko-own', '1');
        entry.setAttribute('role', pluginsRow.getAttribute('role') || 'menuitem');
        entry.title = isZh ? '直达合体「基米窝 · Swarm」面板（蜂巢 + 主题商店 + 工坊 + 成就，绝不双开）' : 'Open unified Gemineko Hive · Swarm panel';
        const iconHtml = iconUrl
          ? '<img class="gk-uh-icon" src="' + iconUrl + '" alt="" draggable="false" />'
          : '<span class="gk-uh-icon" aria-hidden="true">✦</span>';
        entry.innerHTML = iconHtml + '<span class="gk-uh-label">' + labelText + '</span><span class="gk-uh-badge">✦</span>';
        entry.addEventListener('click', (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          if (entry.closest('[role="menu"], .agy-overlay')) {
            try { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true })); } catch {}
          }
          void openNativeSidecarWorkshop('hive');
        });
        pluginsRow.insertAdjacentElement('beforebegin', entry);
      }
    }

    async function waitUntil(pred, timeoutMs = 800, intervalMs = 60) {
      const deadline = Date.now() + timeoutMs;
      while (!stopped) {
        const hit = pred();
        if (hit) return hit;
        if (Date.now() >= deadline) return null;
        await new Promise((r) => setTimeout(r, intervalMs));
      }
      return null;
    }

    function closeHomeRightWorkshop(removeNode = false) {
      const box = document.getElementById(HOME_WORKSHOP_ID);
      if (!box) return;
      box.classList.remove('is-open');
      if (removeNode) box.remove();
    }

    function openHomeRightWorkshop(tab = 'store') {
      const allowedTabs = new Set(['store', 'widgets', 'workshop', 'achievements']);
      const cleanTab = allowedTabs.has(String(tab || '').toLowerCase()) ? String(tab).toLowerCase() : 'store';
      if (!ctx.server) {
        showSpeechBubble('主题服务尚未就绪，请稍后再试✨', 2400);
        return;
      }
      let box = document.getElementById(HOME_WORKSHOP_ID);
      if (box && box.classList.contains('is-open') && box.dataset.gkTab === cleanTab) {
        closeHomeRightWorkshop(false);
        return;
      }
      if (!box) {
        box = document.createElement('div');
        box.id = HOME_WORKSHOP_ID;
        box.innerHTML = '<div class="gk-hw-shell"><iframe class="gk-hw-frame" title="Gemineko Hive 主题商店"></iframe></div>';
        document.body?.appendChild(box);
      }
      const frame = box.querySelector('iframe.gk-hw-frame');
      const targetUrl = String(ctx.server).replace(/\\/+$/, '') + '/?embed=workshop&tab=' + encodeURIComponent(cleanTab);
      if (frame) {
        if (!frame.getAttribute('src')) {
          frame.setAttribute('src', targetUrl);
        } else {
          try {
            const targetOrigin = resolveIframeTargetOrigin(frame) || new URL(targetUrl).origin;
            frame.contentWindow?.postMessage({ type: 'gemineko:open-workshop', tab: cleanTab }, targetOrigin);
          } catch {
            frame.setAttribute('src', targetUrl);
          }
        }
      }
      box.dataset.gkTab = cleanTab;
      box.classList.add('is-open');
    }

    function onHostWindowMessage(ev) {
      if (stopped) return;
      const msgOrigin = String(ev?.origin || '').trim();
      const trustedByOrigin = isTrustedHostOrigin(msgOrigin);
      const matchedLocalFrame = !trustedByOrigin ? findTrustedLocalSourceIframe(ev?.source) : null;
      const matchedTargetOrigin = matchedLocalFrame ? resolveIframeTargetOrigin(matchedLocalFrame) : null;
      if (!trustedByOrigin && !matchedTargetOrigin) return;

      if (ev?.data && ev.data.type === 'gemineko:close-workshop-modal') {
        closeHomeRightWorkshop(false);
      } else if (ev?.data && ev.data.type === 'gemineko:request-bridge' && ctx.server) {
        let replyOrigin = null;
        if (trustedByOrigin && msgOrigin !== 'null' && !/^file:/i.test(msgOrigin)) {
          replyOrigin = msgOrigin;
        } else if (matchedTargetOrigin) {
          replyOrigin = matchedTargetOrigin;
        } else if (trustedByOrigin && /^file:/i.test(msgOrigin)) {
          replyOrigin = '*';
        }
        if (!replyOrigin) return;
        try {
          ev.source?.postMessage({
            type: 'gemineko:bridge-endpoint',
            origin: String(ctx.server).replace(/\\/+$/, ''),
            token: String(ctx.token || ''),
          }, replyOrigin);
        } catch {}
      }
    }

    function onHomeWorkshopKeyDown(ev) {
      if (stopped || ev.key !== 'Escape' || ev.isComposing) return;
      const box = document.getElementById(HOME_WORKSHOP_ID);
      if (box && box.classList.contains('is-open')) {
        ev.preventDefault();
        ev.stopPropagation();
        closeHomeRightWorkshop(false);
      }
    }

    async function openNativeSidecarWorkshop(tab = 'store') {
      const allowedTabs = new Set(['hive', 'store', 'widgets', 'workshop', 'achievements']);
      const cleanTab = allowedTabs.has(String(tab || '').toLowerCase()) ? String(tab).toLowerCase() : 'store';
      dismissFirstRunHint(true);
      const miniBar = document.getElementById(MINI_BAR_ID);
      if (miniBar) miniBar.classList.remove('is-open');

      postEvent({ type: 'open-workshop', tab: cleanTab, role: lastRole || 'neon', source: 'host' });

      const isHomeNoConv = Boolean(
        document.querySelector('.agy-home, [data-testid="home-greeting"]') &&
        !document.querySelector('[data-testid="conversation-view"]')
      );
      if (isHomeNoConv) {
        dismissSidecarGuide();
        openHomeRightWorkshop(cleanTab === 'hive' ? 'store' : cleanTab);
        return;
      }
      closeHomeRightWorkshop(true);

      const activateFrame = (fr) => {
        if (!fr) return false;
        dismissSidecarGuide();
        const targetOrigin = resolveIframeTargetOrigin(fr);
        if (targetOrigin) {
          try {
            if (ctx.server) {
              fr.contentWindow?.postMessage({
                type: 'gemineko:bridge-endpoint',
                origin: String(ctx.server).replace(/\\/+$/, ''),
                token: String(ctx.token || ''),
              }, targetOrigin);
            }
            fr.contentWindow?.postMessage({ type: 'gemineko:open-workshop', tab: cleanTab }, targetOrigin);
          } catch {}
        }
        flashNativeSidecarContainer(fr);
        return true;
      };

      const activeFrame = findGeminekoSidecarIframe();
      if (activateFrame(activeFrame)) return;

      const tabBtn = findNativeGeminekoTabButton();
      if (tabBtn) {
        dismissSidecarGuide();
        tabBtn.click();
        const nextFrame = await waitUntil(findGeminekoSidecarIframe, 900, 60);
        if (activateFrame(nextFrame)) return;
        return;
      }

      if (openingSidecarBusy) return;
      openingSidecarBusy = true;
      try {
        let pluginTrigger = findPluginsMenuTrigger();
        if (!pluginTrigger) {
          const panelToggle = findNativeSidePanelToggle();
          if (panelToggle) {
            panelToggle.click();
            await waitUntil(() => findGeminekoSidecarIframe() || findNativeGeminekoTabButton() || findPluginsMenuTrigger(), 600, 60);
          }
          const afterFrame = findGeminekoSidecarIframe();
          if (activateFrame(afterFrame)) return;
          const afterTab = findNativeGeminekoTabButton();
          if (afterTab) {
            afterTab.click();
            const f2 = await waitUntil(findGeminekoSidecarIframe, 900, 60);
            if (activateFrame(f2)) return;
            return;
          }
          pluginTrigger = findPluginsMenuTrigger();
        }

        if (pluginTrigger) {
          triggerMenuElement(pluginTrigger);
          const entryBtn = await waitUntil(findGeminekoMenuEntry, 1200, 60);
          if (entryBtn) {
            try { entryBtn.scrollIntoView?.({ block: 'nearest' }); } catch {}
            triggerMenuElement(entryBtn);
            dismissSidecarGuide();
            const loadedFrame = await waitUntil(findGeminekoSidecarIframe, 2600, 70);
            if (activateFrame(loadedFrame)) return;
            setTimeout(() => {
              const lateFrame = findGeminekoSidecarIframe();
              if (lateFrame) activateFrame(lateFrame);
            }, 600);
            return;
          }
        }
      } finally {
        openingSidecarBusy = false;
      }

      // 兜底：若当前页面未挂出原生分屏插件入口，直接无感展开右侧工坊抽屉
      openHomeRightWorkshop(cleanTab === 'hive' ? 'store' : cleanTab);
    }

    function toggleMiniBar(anchorBtn) {
      dismissFirstRunHint(true);
      const bar = ensureMiniBar();
      syncMiniBarState();
      const open = !bar.classList.contains('is-open');
      bar.classList.toggle('is-open', open);
      if (open) {
        positionMiniBar(anchorBtn);
      }
    }

    function decorateLongCodeBlocks() {
      if (!cfg.enabled || cfg.workbench?.codeBlockFold === false) return;
      const pres = document.querySelectorAll('pre');
      for (const pre of pres) {
        if (pre.getAttribute('data-gk-folded-ready') === '1') continue;
        if (pre.closest('.monaco-editor')) continue;
        const rawText = pre.textContent || '';
        const textLenSig = String(rawText.length);
        if (pre.getAttribute('data-gk-code-len') === textLenSig) continue;
        const lines = rawText.split('\\n').length;
        if (lines < 32) {
          pre.setAttribute('data-gk-code-len', textLenSig);
          continue;
        }
        pre.removeAttribute('data-gk-code-len');
        pre.setAttribute('data-gk-folded-ready', '1');
        const bar = document.createElement('div');
        bar.className = 'gk-code-sticky-bar';
        const info = document.createElement('span');
        info.textContent = \`📜 代码片段 · \${lines} 行\`;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'gk-code-fold-btn';
        btn.textContent = '收起代码';
        btn.addEventListener('click', () => {
          const curLines = Math.max(lines, (pre.textContent || '').split('\\n').length - 1);
          info.textContent = \`📜 代码片段 · \${curLines} 行\`;
          const collapsed = pre.classList.toggle('gk-code-collapsed');
          btn.textContent = collapsed ? \`展开全部 (\${curLines} 行)\` : '收起代码';
        });
        bar.appendChild(info);
        bar.appendChild(btn);
        pre.prepend(bar);
      }
    }

    function fillComposerText(snippet, append = false) {
      const box = document.getElementById('antigravity.agentSidePanelInputBox');
      if (!box) return;
      const editable = box.querySelector('[contenteditable="true"], textarea, input') || box;
      editable.focus();
      const cur = (editable.value !== undefined ? editable.value : editable.textContent) || '';
      const next = append && cur ? \`\${cur.trimEnd()} \${snippet}\` : snippet + cur;
      if (editable.value !== undefined) {
        editable.value = next;
        editable.dispatchEvent(new Event('input', { bubbles: true }));
      } else {
        document.execCommand?.('insertText', false, append ? (' ' + snippet) : snippet);
      }
    }

    function onDocumentContextMenu(e) {
      if (!cfg.enabled || cfg.workbench?.contextMenu === false) return;
      if (e.shiftKey) return;
      const target = e.target;
      if (!target || target.closest('input, textarea, [contenteditable="true"], .monaco-editor')) return;

      if (e.altKey) {
        e.preventDefault();
        window.__GEMINEKO_EGG_API__?.triggerById?.('ctx-dingdong-box', { x: e.clientX, y: e.clientY });
        return;
      }
      e.preventDefault();
      let menu = document.getElementById(CTX_MENU_ID);
      if (!menu) {
        menu = document.createElement('div');
        menu.id = CTX_MENU_ID;
        document.body?.appendChild(menu);
      }
      const selText = String(window.getSelection?.()?.toString() || '').trim();
      const candText = selText || (target.innerText || target.textContent || '').trim().slice(0, 160);
      const pathMatch = candText.match(/([A-Za-z]:\\\\[^\\s"'<>]+|\\/[A-Za-z0-9._\\/-]+\\.[A-Za-z0-9]+)/);
      const pickedPath = pathMatch ? pathMatch[1] : '';

      menu.innerHTML = \`
        <button type="button" data-c="btw">💬 /btw 侧边快问</button>
        <button type="button" data-c="copy">📋 \${selText ? '复制选中内容' : (pickedPath ? '复制识别路径' : '复制当前片段')}</button>
        <button type="button" data-c="ref">📎 作为 @引用填入输入框</button>
        <button type="button" data-c="store">🏪 打开主题商店与完整设置</button>
        <button type="button" data-c="theme">🎨 切换基米窝皮肤 / 浓度 / 汉化</button>
        <button type="button" data-c="egg-box" style="opacity:0.72;border-top:1px dashed rgba(148,163,184,0.22);margin-top:2px;padding-top:6px;">🥚 ???（叮咚鸡盲盒）</button>
      \`;
      menu.onclick = (ev) => {
        const b = ev.target.closest('button');
        if (!b) return;
        const c = b.getAttribute('data-c');
        if (c === 'btw') {
          fillComposerText('/btw ', false);
        } else if (c === 'copy') {
          const val = selText || pickedPath || candText;
          if (val) navigator.clipboard?.writeText(val).catch(() => {});
          showSpeechBubble('已复制到剪贴板📋', 1600);
        } else if (c === 'ref') {
          const refVal = pickedPath ? \`@\${pickedPath}\` : (selText ? \`"\${selText.slice(0, 80)}"\` : '');
          if (refVal) fillComposerText(refVal, true);
        } else if (c === 'store') {
          openNativeSidecarWorkshop('store');
        } else if (c === 'theme') {
          const dockBtn = document.querySelector('#' + ctx.dockId + ' .gk-dock-theme-btn');
          toggleMiniBar(dockBtn);
        } else if (c === 'egg-box') {
          window.__GEMINEKO_EGG_API__?.triggerById?.('ctx-dingdong-box', { x: ev.clientX, y: ev.clientY });
        }
        menu.classList.remove('is-open');
      };
      menu.classList.add('is-open');
      menu.style.left = Math.max(8, Math.min(window.innerWidth - 220, e.clientX)) + 'px';
      menu.style.top = Math.max(8, Math.min(window.innerHeight - 165, e.clientY)) + 'px';
    }

    function onGlobalClickCloseMenus(e) {
      if (e.target && e.target.closest('[data-testid="send-button"]')) {
        spawnSendSparks();
      }
      const menu = document.getElementById(CTX_MENU_ID);
      if (menu && !e.target.closest('#' + CTX_MENU_ID)) {
        menu.classList.remove('is-open');
      }
      const bar = document.getElementById(MINI_BAR_ID);
      if (bar && !e.target.closest('#' + MINI_BAR_ID) && !e.target.closest('.gk-dock-theme-btn')) {
        bar.classList.remove('is-open');
      }
      const interactiveEl = e.target && typeof e.target.closest === 'function'
        ? e.target.closest('button, [role="tab"], [role="button"], [aria-haspopup], summary, a, [data-testid="pane-titlebar-toolbar"], [data-testid="overview-panel"]')
        : null;
      if (interactiveEl) {
        scheduleWorkbenchSync(240);
      }
      if (e.target && typeof e.target.closest === 'function' && e.target.closest('[data-testid="pane-titlebar-toolbar"], [data-testid="overview-panel"], [aria-haspopup="menu"], [role="tablist"], [role="tab"]')) {
        if (globalClickSyncTimer) clearTimeout(globalClickSyncTimer);
        globalClickSyncTimer = setTimeout(() => {
          globalClickSyncTimer = 0;
          if (!stopped) {
            syncHostMarkerClasses();
            syncUnifiedHiveMenuEntry();
          }
        }, 70);
      }
    }

    function onKeyDownComposerOrEgg(e) {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
        const box = document.getElementById('antigravity.agentSidePanelInputBox');
        if (box && e.target && box.contains(e.target)) {
          spawnSendSparks();
        }
      }
      if (e.altKey && e.shiftKey && !e.ctrlKey && !e.metaKey && String(e.key || '').toLowerCase() === 'h') {
        e.preventDefault();
        e.stopPropagation();
        togglePrivacyHideWorkspaces();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && String(e.key || '').toLowerCase() === 'p') {
        e.preventDefault();
        spawnStardust(window.innerWidth / 2, 0, 34, 'paw');
        showSpeechBubble('🐾 炫彩爪印星尘雨降临基米窝！', 2200);
        return;
      }
      if (e.key === KONAMI_SEQ[konamiIdx]) {
        konamiIdx += 1;
        if (konamiIdx >= KONAMI_SEQ.length) {
          konamiIdx = 0;
          triggerHiveParadeBurst(lastRole || 'neon', 'host');
        }
      } else {
        konamiIdx = 0;
      }
    }

    function applyConfig(nextCfg) {
      if (nextCfg?.typography && typeof nextCfg.typography === 'object') {
        writeHostLocalTypo(nextCfg.typography);
      }
      if (nextCfg?.dock && typeof nextCfg.dock === 'object') {
        writeHostDockCfg(nextCfg.dock);
      }
      if (nextCfg?.spriteQuality) {
        writeHostSpriteQ(nextCfg.spriteQuality);
      }
      if (typeof nextCfg?.modelReasoningAlwaysOn === 'boolean') {
        try {
          localStorage.setItem('gemineko_model_reasoning_always_on_v1', nextCfg.modelReasoningAlwaysOn ? '1' : '0');
        } catch {}
      }
      if (typeof nextCfg?.privacyHideWorkspaces === 'boolean') {
        writeHostPrivacyWs(nextCfg.privacyHideWorkspaces);
      }
      cfg = sanitizeLocalCfg(nextCfg);
      if (!isOpticalRimActive()) clearAllOpticalRims();
      const act = ctx.getActivity();
      applyThemeDom(act);
      syncMiniBarState();
      syncPrivacyWsHoverButton();
      ctx.onConfigApplied?.(cfg);
    }

    const DEFAULT_MCP_PROMPT = '请使用 Gemineko Theme Studio MCP（先调 theme_studio_get_spec）帮我定制一套全控件皮肤并实时热预览，我想要的风格是：';

    function findComposerEditable() {
      const box = document.getElementById('antigravity.agentSidePanelInputBox');
      if (box) {
        const hit = box.querySelector('[contenteditable="true"], textarea, input');
        if (hit) return hit;
      }
      return document.querySelector('.surface-composer-card [contenteditable="true"], .surface-composer-card textarea, [data-testid="composer-input"]');
    }

    function placeCaretAtEnd(el) {
      try {
        el.focus?.();
        if (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT') {
          const len = String(el.value || '').length;
          el.setSelectionRange?.(len, len);
          return;
        }
        const sel = window.getSelection?.();
        if (sel) {
          const range = document.createRange();
          range.selectNodeContents(el);
          range.collapse(false);
          sel.removeAllRanges();
          sel.addRange(range);
        }
      } catch {}
    }

    async function handleLaunchMcpStudio(evt) {
      const prefix = String(evt?.prompt || '').trim() || DEFAULT_MCP_PROMPT;
      try { closeHomeRightWorkshop(false); } catch {}
      try { window.focus?.(); } catch {}

      const inConversation = Boolean(document.querySelector('[data-testid="conversation-view"]'));
      if (evt?.newChat !== false && inConversation) {
        const newChatBtn = document.querySelector('[data-testid="new-conversation-button"], [data-testid="app-icon-new-conversation-button"]');
        if (newChatBtn) {
          newChatBtn.click?.();
          await waitUntil(
            () => !document.querySelector('[data-testid="conversation-view"]') || document.querySelector('.agy-home, [data-testid="home-greeting"]'),
            950,
            50,
          );
          await new Promise((r) => setTimeout(r, 160));
        }
      }

      const editable = (await waitUntil(findComposerEditable, 900, 60)) || findComposerEditable();
      if (!editable) {
        try { await navigator.clipboard?.writeText?.(prefix); } catch {}
        showSpeechBubble('📋 已复制 AI 捏皮肤前缀，请点击左下角新对话并直接粘贴发送喵~', 3400);
        return;
      }

      editable.focus?.();
      if (editable.tagName === 'TEXTAREA' || editable.tagName === 'INPUT') {
        const curVal = String(editable.value || '');
        if (!curVal.includes(prefix)) {
          const nextVal = curVal ? (curVal + ' ' + prefix) : prefix;
          const proto = editable.tagName === 'TEXTAREA' ? window.HTMLTextAreaElement?.prototype : window.HTMLInputElement?.prototype;
          const setter = proto && Object.getOwnPropertyDescriptor(proto, 'value')?.set;
          if (setter) setter.call(editable, nextVal);
          else editable.value = nextVal;
          editable.dispatchEvent(new Event('input', { bubbles: true }));
        }
        placeCaretAtEnd(editable);
      } else {
        const curText = String(editable.textContent || '');
        if (!curText.includes(prefix)) {
          placeCaretAtEnd(editable);
          const toInsert = curText.trim() ? (' ' + prefix) : prefix;
          let inserted = false;
          try {
            inserted = Boolean(document.execCommand?.('insertText', false, toInsert));
          } catch {}
          if (!inserted && !String(editable.textContent || '').includes(prefix)) {
            try {
              editable.dispatchEvent(new InputEvent('beforeinput', { inputType: 'insertText', data: toInsert, bubbles: true, cancelable: true }));
            } catch {}
            if (!String(editable.textContent || '').includes(prefix)) {
              editable.textContent = curText + toInsert;
              editable.dispatchEvent(new Event('input', { bubbles: true }));
            }
          }
        }
        placeCaretAtEnd(editable);
      }

      showSpeechBubble('✨ 已开启新会话并填好 AI 捏皮肤前缀，直接在后面描述风格或贴图发送就行喵~', 3400);
    }

    function triggerEvent(evt) {
      if (!evt || !evt.type) return;
      if (evt.type === 'hive-poke-burst') {
        triggerHiveParadeBurst(evt.role || 'neon', 'sidecar');
      } else if (evt.type === 'stardust-rain') {
        spawnStardust(window.innerWidth / 2, 0, 36, 'paw');
        showSpeechBubble('✨ 来自基米窝的炫彩爪印星尘雨~', 2200);
      } else if (evt.type === 'replay-egg' && evt.eggId) {
        window.__GEMINEKO_EGG_API__?.triggerById?.(evt.eggId);
      } else if (evt.type === 'supreme-maodie-parade') {
        window.__GEMINEKO_EGG_API__?.triggerSupremeParade?.('sidecar');
      } else if (evt.type === 'launch-mcp-studio') {
        void handleLaunchMcpStudio(evt);
      }
    }

    function runWorkbenchSync() {
      if (stopped) return;
      lastWorkbenchSyncAt = Date.now();
      syncBrowserHoleFlag();
      syncHostMarkerClasses();
      decorateLongCodeBlocks();
      if (cfg.enabled) {
        const act = ctx.getActivity();
        syncConvAurora();
        syncCornerWatermark(act, resolveActiveRoleId(act));
        syncHomeBrandEmblem();
        syncHomeStage();
        syncAskQuestionStage(resolveActiveRoleId(act));
        syncUnifiedHiveMenuEntry();
      }
    }

    function scheduleWorkbenchSync(delayMs = 240) {
      if (stopped || workbenchSyncTimer) return;
      const elapsed = Date.now() - lastWorkbenchSyncAt;
      const wait = Math.max(delayMs, elapsed < 360 ? 360 - elapsed : 0);
      workbenchSyncTimer = setTimeout(() => {
        workbenchSyncTimer = null;
        if (stopped || workbenchSyncRaf) return;
        workbenchSyncRaf = requestAnimationFrame(() => {
          workbenchSyncRaf = 0;
          runWorkbenchSync();
        });
      }, wait);
    }

    schemeObserver = new MutationObserver((mutations) => {
      if (stopped || syncingBodyThemeClass) return;
      const bodyTouched = Array.isArray(mutations) && mutations.some((m) => m?.target === document.body);
      if (bodyTouched) {
        const rawBodyScheme = detectBodySchemeRaw();
        if (rawBodyScheme) {
          hostNativeBodyScheme = rawBodyScheme;
          bodyThemeOverriddenByUs = false;
        }
      }
      reportHostScheme(getHostScheme());
      if (cfg.enabled) {
        if (cfg.preset === 'auto') {
          const nextPreset = resolveEffectivePresetId();
          if (document.documentElement.getAttribute('data-gk-theme') !== nextPreset) {
            applyThemeDom(ctx.getActivity());
          }
        } else if (bodyTouched) {
          const presetObj = THEME_PRESETS[resolveEffectivePresetId()] || THEME_PRESETS['nebula-day'];
          syncBodyThemeClass(presetObj.scheme);
        }
      }
    });
    if (document.documentElement) {
      schemeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['style', 'class', 'data-theme'] });
    }
    if (document.body) {
      schemeObserver.observe(document.body, { attributes: true, attributeFilter: ['class', 'data-theme'] });
    }
    const schemeMedia = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
    const onSchemeMediaChange = () => {
      if (stopped) return;
      reportHostScheme(getHostScheme());
      if (cfg.enabled && cfg.preset === 'auto') {
        applyThemeDom(ctx.getActivity());
      }
    };
    schemeMedia?.addEventListener?.('change', onSchemeMediaChange);

    nightTimer = setInterval(() => {
      if (!stopped) syncNightLamp();
    }, 60_000);

    document.addEventListener('visibilitychange', onVisibilityOrFocus);
    window.addEventListener('focus', onVisibilityOrFocus);
    window.addEventListener('blur', onVisibilityOrFocus);
    document.addEventListener('pointermove', onRimPointerMove, { passive: true });
    const onPrivacyPeekMove = (ev) => {
      const btn = document.getElementById(PRIVACY_WS_BTN_ID);
      if (!btn || btn.style.display === 'none') return;
      const r = btn.getBoundingClientRect();
      const near = ev.clientX >= Math.max(0, r.left - 180) && ev.clientX <= r.right + 20 && ev.clientY >= r.top - 18 && ev.clientY <= r.bottom + 18;
      btn.classList.toggle('is-peek', near);
    };
    document.addEventListener('pointermove', onPrivacyPeekMove, { passive: true });
    document.documentElement?.addEventListener('pointerleave', onRimPointerLeave, { passive: true });
    document.addEventListener('contextmenu', onDocumentContextMenu);
    document.addEventListener('click', onGlobalClickCloseMenus, true);
    window.addEventListener('keydown', onKeyDownComposerOrEgg, true);
    window.addEventListener('keydown', onHomeWorkshopKeyDown, true);
    window.addEventListener('message', onHostWindowMessage);

    applyConfig(cfg);
    decorateLongCodeBlocks();
    maybeShowFirstRunHint();
    pushBridgeToUnifiedIframes(true);

    const api = {
      applyConfig,
      onActivityUpdate,
      onDockPoke,
      triggerEvent,
      toggleMiniBar,
      togglePrivacyHideWorkspaces,
      openNativeSidecarWorkshop,
      syncAskQuestionStage,
      onRouteChange: () => scheduleWorkbenchSync(120),
      onDomChanged: () => scheduleWorkbenchSync(420),
      getConfig: () => cfg,
      getHostScheme,
      getSpriteQuality,
      getDockConfig,
      showSpeechBubble,
      spawnStardust,
      triggerHiveParadeBurst,
      unmount,
    };
    window.__GEMINEKO_THEME_API__ = api;
    try {
      const reopenTs = Number(sessionStorage.getItem('gemineko_reopen_workshop_at') || 0);
      if (reopenTs > 0 && Date.now() - reopenTs < 12000) {
        sessionStorage.removeItem('gemineko_reopen_workshop_at');
        reopenWorkshopTimer = setTimeout(() => {
          reopenWorkshopTimer = 0;
          if (!stopped) openNativeSidecarWorkshop('widgets');
        }, 180);
      }
    } catch {}

    function unmount() {
      stopped = true;
      if (firstRunHintTimer) { clearTimeout(firstRunHintTimer); firstRunHintTimer = 0; }
      if (firstRunAutoHideTimer) { clearTimeout(firstRunAutoHideTimer); firstRunAutoHideTimer = 0; }
      if (sidecarGuideTimer) { clearTimeout(sidecarGuideTimer); sidecarGuideTimer = 0; }
      if (workbenchSyncTimer) { clearTimeout(workbenchSyncTimer); workbenchSyncTimer = 0; }
      if (workbenchSyncRaf) { cancelAnimationFrame(workbenchSyncRaf); workbenchSyncRaf = 0; }
      if (globalClickSyncTimer) { clearTimeout(globalClickSyncTimer); globalClickSyncTimer = 0; }
      if (reopenWorkshopTimer) { clearTimeout(reopenWorkshopTimer); reopenWorkshopTimer = 0; }
      clearAskStage();
      clearAllOpticalRims();
      if (schemeObserver) { schemeObserver.disconnect(); schemeObserver = null; }
      schemeMedia?.removeEventListener?.('change', onSchemeMediaChange);
      schemeMedia?.removeListener?.(onSchemeMediaChange);
      if (nightTimer) { clearInterval(nightTimer); nightTimer = null; }
      teardownLightCrystalCanvas();
      restoreBodyThemeClass();
      clearHostMarkerClasses();
      clearUnifiedHiveMenuEntries();
      document.removeEventListener('visibilitychange', onVisibilityOrFocus);
      window.removeEventListener('focus', onVisibilityOrFocus);
      window.removeEventListener('blur', onVisibilityOrFocus);
      document.removeEventListener('pointermove', onRimPointerMove);
      document.removeEventListener('pointermove', onPrivacyPeekMove);
      document.documentElement?.removeEventListener('pointerleave', onRimPointerLeave);
      document.removeEventListener('contextmenu', onDocumentContextMenu);
      document.removeEventListener('click', onGlobalClickCloseMenus, true);
      window.removeEventListener('keydown', onKeyDownComposerOrEgg, true);
      window.removeEventListener('keydown', onHomeWorkshopKeyDown, true);
      window.removeEventListener('message', onHostWindowMessage);

      for (const id of [THEME_STYLE_ID, COMMUNITY_PACK_STYLE_ID, WIDGET_PACKS_STYLE_ID, WP_LAYER_ID, AURORA_HOST_ID, WATERMARK_ID, HOME_STAGE_ID, HOME_EMBLEM_ID, NIGHT_LAYER_ID, AURORA_SWEEP_ID, 'gemineko-paw-outline-fab', 'gemineko-paw-outline-pop', CTX_MENU_ID, MINI_BAR_ID, PRIVACY_WS_BTN_ID, SIDECAR_GUIDE_ID, HOME_WORKSHOP_ID, FIRST_RUN_HINT_ID, LIGHT_GACHA_ID, LIGHT_CRYSTAL_CANVAS_ID]) {
        const el = document.getElementById(id);
        if (el) el.remove();
      }
      document.querySelectorAll('[data-gk-home-greeting-host]').forEach((n) => n.removeAttribute('data-gk-home-greeting-host'));
      document.querySelectorAll('[data-gk-home-title]').forEach((n) => n.removeAttribute('data-gk-home-title'));
      document.querySelectorAll('[data-gk-fg]').forEach((n) => n.removeAttribute('data-gk-fg'));
      document.querySelectorAll('.gk-code-sticky-bar').forEach((n) => n.remove());
      document.querySelectorAll('[data-gk-folded-ready]').forEach((n) => n.removeAttribute('data-gk-folded-ready'));
      document.querySelectorAll('.gk-code-collapsed').forEach((n) => n.classList.remove('gk-code-collapsed'));
      if (typeof activeBubbleCleanup === 'function') {
        try { activeBubbleCleanup(); } catch {}
        activeBubbleCleanup = null;
      }
      document.querySelectorAll('.gk-speech-bubble, .gk-stardust-particle, .gk-send-spark, .gk-parade-overlay, .gk-parade-banner, .gk-heart-pop').forEach((n) => n.remove());
      const box = document.getElementById('antigravity.agentSidePanelInputBox');
      if (box) {
        const target = box.closest('.surface-composer, .surface-composer-card') || box;
        target.classList.remove('gk-composer-glow-active');
      }
      const root = document.documentElement;
      if (root) {
        for (const attr of ['data-gk-theme','data-gk-scheme','data-gk-role','data-gk-intensity','data-gk-spinner','data-gk-nav','data-gk-model-style','data-gk-model-selector','data-gk-thinking-card','data-gk-home-emblem','data-gk-chrome-controls','data-gk-composer-dock','data-gk-inline-cat','data-gk-home-stage','data-gk-corner-watermark','data-gk-ask-stage-pack','data-gk-startup-stage','data-gk-voice-pack','data-gk-slot-model-selector','data-gk-slot-reasoning-control','data-gk-slot-turn-navigator','data-gk-slot-thinking-card','data-gk-slot-home-emblem','data-gk-slot-chrome-controls','data-gk-slot-composer-dock','data-gk-slot-inline-cat','data-gk-slot-home-stage','data-gk-slot-corner-watermark','data-gk-slot-ask-stage','data-gk-slot-startup-stage','data-gk-slot-voice-pack','data-gk-radius','data-gk-motion','data-gk-focus','data-gk-privacy-workspaces','data-gk-active','data-gk-smooth','data-gk-accent-on','data-gk-wallpaper','data-gk-pack','data-gk-font-scaled','data-gk-light-lab','data-gk-has-browser-hole','data-gk-overview-open']) {
          root.removeAttribute(attr);
        }
        for (const prop of ['--gk-role-primary','--gk-role-accent2','--gk-role-accent3','--gk-role-glow','--gk-role-gradient','--gk-role-spark','--gk-role-tint','--gk-catnest-pattern','--gk-spinner-role-svg','--gk-spinner-paw-svg','--gk-aurora-1','--gk-aurora-2','--gk-aurora-3','--gk-ambient-alpha','--gk-watermark-opacity','--gk-host-font-scale','--gk-dock-cat-size','--gk-dock-badge-scale']) {
          root.style.removeProperty(prop);
        }
      }
      window.__GEMINEKO_THEME_API__ = null;
      try { delete window.__GEMINEKO_CONSTELLATION_HANDOFF__; } catch {}
    }

    return api;
  }
  `;
}
