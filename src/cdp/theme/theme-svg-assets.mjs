/**
 * @file 宿主主题静态 SVG 纹章、星徽、肉垫、猫耳星钻与 Mask URI 生成器。
 */

import { ROLE_PALETTES } from '../../theme/host-theme-config.mjs';

export function pawGroupSvg(x, y, rot, scale = 1) {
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

export function star4Path(cx, cy, outerR, innerR = outerR * 0.22) {
  return `M${cx} ${cy - outerR} Q${cx + innerR} ${cy - innerR} ${cx + outerR} ${cy} Q${cx + innerR} ${cy + innerR} ${cx} ${cy + outerR} Q${cx - innerR} ${cy + innerR} ${cx - outerR} ${cy} Q${cx - innerR} ${cy - innerR} ${cx} ${cy - outerR} Z`;
}

/**
 * 为 6 位社区角色构建独有的二次元几何+猫窝平铺 SVG 底纹。
 * @param {'neon'|'hydrogen'|'helium'|'carbon'|'claude'|'gpt'} roleId
 * @param {string} ink
 * @param {string} accent
 * @param {string} accent2
 */
export function buildRoleMotifPattern(roleId, ink, accent, accent2) {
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
  } else if (roleId === 'helium') {
    // 氦原子椭圆轨道 + 冰青紫晶浮游气泡 + 轻盈肉垫
    shapes.push(`<ellipse cx="80" cy="80" rx="52" ry="22" transform="rotate(-24 80 80)" stroke="${ink}" stroke-width="1.4" fill="none"/>`);
    shapes.push(`<ellipse cx="80" cy="80" rx="52" ry="22" transform="rotate(24 80 80)" stroke="${accent2}" stroke-width="1.2" stroke-dasharray="4 6" fill="none"/>`);
    shapes.push(`<circle cx="28" cy="30" r="5" stroke="${accent}" stroke-width="1.3" fill="none"/><circle cx="128" cy="126" r="3.5" fill="${accent2}"/>`);
    shapes.push(`<g fill="${ink}">${pawGroupSvg(40, 44, -12, 0.90)}${pawGroupSvg(120, 118, 14, 0.84)}</g>`);
    shapes.push(`<path d="${star4Path(116, 36, 13, 2.8)}" fill="${accent}"/>`);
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

export function buildRolePatternMap() {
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
export function buildRoleCrestSvgMap() {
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
export function buildRoleSpinnerSvgMap() {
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
    } else if (id === 'helium') {
      body = [
        `<ellipse cx="10" cy="10" rx="8.2" ry="3.8" transform="rotate(-28 10 10)" stroke="${pal.primary}" stroke-width="1.25" opacity="0.85"/>`,
        `<ellipse cx="10" cy="10" rx="8.2" ry="3.8" transform="rotate(28 10 10)" stroke="${pal.accent2}" stroke-width="1.15" opacity="0.8"/>`,
        `<path d="${star4Path(10, 10, 5.8, 1.7)}" fill="${pal.primary}" stroke="#ffffff" stroke-width="0.55"/>`,
        `<circle cx="15.8" cy="5.2" r="1.5" fill="${pal.accent2}"/>`,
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
export function buildPawSpinnerSvgMap() {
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
export function buildTopBrandPawUri() {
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
export function buildHomeGemMaskUri() {
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M50 3 Q57 43 97 50 Q57 57 50 97 Q43 57 3 50 Q43 43 50 3 Z" fill="#000"/></svg>';
  return `url("data:image/svg+xml;utf8,${encodeURIComponent(svg)}")`;
}

/** 空白首页正中央 120×120 珠宝级 8 切面立体炫彩哈基米猫耳星钻（✦）SVG data URI */
export function buildHomeBrandCatUri() {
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
export function buildPlanBStarCrestMaskUri() {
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
