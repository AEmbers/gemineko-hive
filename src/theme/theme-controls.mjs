/**
 * @file Gemineko Hive 全控件原子化槽位规范、安全校验与作用域 CSS 编译器。
 * 为 Theme Studio MCP 与开源主题包 v1（含 `controls` 全控件槽位）提供单一数据源。
 */

/** @type {ReadonlyArray<{ id: string, label: string, category: string, selector: string, description: string, recommendedProps: string[], example: Record<string, string> }>} */
export const THEME_CONTROL_CATALOG = Object.freeze([
  {
    id: 'window.canvas',
    label: '主窗口画布与壁纸承载层',
    category: 'layout',
    selector: ':is([data-testid="conversation-view"], .agy-home):not([data-has-browser-hole="true"])',
    description: '控制主对话区与空白首页背景基底、渐变叠层及整体透明度。',
    recommendedProps: ['background', 'background-color', 'background-image', 'color'],
    example: { 'background-image': 'radial-gradient(circle at 20% 20%, rgba(139,92,246,0.16), transparent 60%)' },
  },
  {
    id: 'titlebar',
    label: '顶部标题栏与菜单栏',
    category: 'chrome',
    selector: '[data-testid="title-menu-bar"]',
    description: '控制顶部菜单栏底色、磨砂模糊、底边分隔线与文字颜色。',
    recommendedProps: ['background', 'background-color', 'backdrop-filter', 'border', 'color'],
    example: { 'backdrop-filter': 'blur(14px)', 'border-color': 'rgba(139, 92, 246, 0.25)' },
  },
  {
    id: 'sidebar.left',
    label: '左侧会话侧边栏容器',
    category: 'sidebar',
    selector: ':is(aside.bg-sidebar, div.h-full.bg-sidebar):not([data-has-browser-hole="true"])',
    description: '控制左侧工作区/会话导航栏底板、玻璃质感与右边框。',
    recommendedProps: ['background', 'background-color', 'backdrop-filter', 'border', 'color'],
    example: { 'background-color': 'rgba(18, 20, 36, 0.86)', 'backdrop-filter': 'blur(16px)' },
  },
  {
    id: 'sidebar.activeRow',
    label: '左侧选中会话高亮条目',
    category: 'sidebar',
    selector: ':is([data-testid="conversation-row-sidebar"], .agy-sidebar-row)[data-selected="true"]',
    description: '控制当前激活会话条目的背景渐变、圆角、边框与发光阴影。',
    recommendedProps: ['background', 'border', 'border-radius', 'box-shadow', 'color'],
    example: { 'border-radius': '12px', 'box-shadow': '0 4px 16px -4px rgba(139, 92, 246, 0.4)' },
  },
  {
    id: 'sidebar.newChatBtn',
    label: '开启新会话主按钮',
    category: 'sidebar',
    selector: '[data-testid="new-conversation-button"]',
    description: '控制左侧栏上方新建对话按钮的材质、渐变、圆角与投影。',
    recommendedProps: ['background', 'background-image', 'border', 'border-radius', 'box-shadow', 'color'],
    example: { 'border-radius': '14px', 'box-shadow': '0 6px 20px -6px rgba(236, 72, 153, 0.45)' },
  },
  {
    id: 'composer.card',
    label: '底部对话输入卡片',
    category: 'composer',
    selector: '.surface-composer-card',
    description: '控制消息输入区主卡片的底板、玻璃通透度、描边、切角圆角与光晕。',
    recommendedProps: ['background', 'background-color', 'border', 'border-radius', 'box-shadow', 'backdrop-filter'],
    example: { 'border-radius': '20px', 'border': '1.5px solid rgba(56, 189, 248, 0.5)', 'box-shadow': '0 12px 32px -8px rgba(56, 189, 248, 0.35)' },
  },
  {
    id: 'composer.sendBtn',
    label: '输入框发送按钮',
    category: 'composer',
    selector: '[data-testid="send-button"]:not(:disabled)',
    description: '控制输入有内容时的发送按钮渐变填充、形状、阴影与过渡效果。',
    recommendedProps: ['background', 'background-image', 'color', 'border-radius', 'box-shadow'],
    example: { 'background-image': 'linear-gradient(135deg, #38bdf8, #a855f7)', 'border-radius': '999px' },
  },
  {
    id: 'message.userBubble',
    label: '用户消息气泡',
    category: 'conversation',
    selector: ':is([data-testid="user-message-bubble"], .agy-user-bubble)',
    description: '控制用户提问气泡的底色、渐层高光、边框圆角、内边距与投影。',
    recommendedProps: ['background', 'background-color', 'background-image', 'border', 'border-radius', 'box-shadow', 'color', 'padding'],
    example: { 'border-radius': '18px', 'border': '1px solid rgba(236, 72, 153, 0.42)' },
  },
  {
    id: 'message.aiCard',
    label: 'AI 文件/产物/思考折叠卡',
    category: 'conversation',
    selector: ':is([data-testid="changed-files-card"], [data-testid="artifact-card"], [data-testid="bubble-artifact-card"], .artifact-card, [data-testid="thinking-collapsible-trigger"], [data-testid="tool-group-collapsible"])',
    description: '控制对话中的文件变更卡、Artifact 产物卡及工具/思考折叠胶囊外观。',
    recommendedProps: ['background', 'background-color', 'border', 'border-radius', 'box-shadow', 'color'],
    example: { 'border-radius': '14px', 'border': '1px solid rgba(168, 85, 247, 0.34)' },
  },
  {
    id: 'message.codeBlock',
    label: '代码块与行内代码',
    category: 'conversation',
    selector: ':is([data-testid="planner-response-text"], [data-testid="agent-response"]) :is(pre, :not(pre) > code)',
    description: '控制 AI 回复中的代码区块与行内代码底色、边框、圆角及字体排版。',
    recommendedProps: ['background', 'background-color', 'border', 'border-radius', 'color', 'font-family', 'font-size', 'line-height'],
    example: { 'background-color': 'rgba(13, 17, 34, 0.92)', 'border': '1px solid rgba(56, 189, 248, 0.28)', 'border-radius': '12px' },
  },
  {
    id: 'navigator.turns',
    label: '左侧对话轮次时间轴导航',
    category: 'conversation',
    selector: '[data-testid="conversation-navigator"] ol',
    description: '控制对话左侧轮次快速定位轨道的底板质感、边界与圆角。',
    recommendedProps: ['background', 'border', 'border-radius', 'box-shadow', 'opacity'],
    example: { 'border-radius': '999px', 'box-shadow': '0 4px 14px rgba(139, 92, 246, 0.22)' },
  },
  {
    id: 'overview.panel',
    label: '右上蓝图总览悬浮面板',
    category: 'overlay',
    selector: ':is(div:has(> [data-testid="overview-panel"]), [data-testid="overview-panel-host-sibling"])',
    description: '控制 Swarm/会话总览浮动面板的玻璃模糊、边框与发光阴影。',
    recommendedProps: ['background', 'background-color', 'backdrop-filter', 'border', 'border-radius', 'box-shadow'],
    example: { 'backdrop-filter': 'blur(18px)', 'border-radius': '16px' },
  },
  {
    id: 'home.stage',
    label: '空白首页五哈基米迎宾舞台',
    category: 'home',
    selector: '#gemineko-home-stage',
    description: '控制新标签页底部五哈基米星钻迎宾横幅容器的材质、描边与投影。',
    recommendedProps: ['background', 'background-color', 'border', 'border-radius', 'box-shadow', 'backdrop-filter'],
    example: { 'border-radius': '22px', 'border': '1.5px solid rgba(139, 92, 246, 0.45)' },
  },
  {
    id: 'mascot.dock',
    label: '输入栏伴生猫娘挂件 Dock',
    category: 'mascot',
    selector: '#gemineko-cdp-composer-dock',
    description: '控制输入框旁伴生猫娘挂件容器的光环滤镜、透明底框或光影。',
    recommendedProps: ['filter', 'opacity', 'border-radius', 'box-shadow', 'transition'],
    example: { filter: 'drop-shadow(0 6px 18px rgba(168, 85, 247, 0.42))' },
  },
]);

export const THEME_CONTROL_MAP = new Map(THEME_CONTROL_CATALOG.map((item) => [item.id, item]));

export const ALLOWED_CONTROL_CSS_PROPS = new Set([
  'background',
  'background-color',
  'background-image',
  'color',
  'border',
  'border-color',
  'border-width',
  'border-style',
  'border-radius',
  'box-shadow',
  'backdrop-filter',
  'opacity',
  'padding',
  'font-family',
  'font-size',
  'font-weight',
  'letter-spacing',
  'line-height',
  'outline',
  'text-shadow',
  'filter',
  'transition',
]);

function normalizeControlCssProp(rawKey) {
  const s = String(rawKey || '').trim();
  if (!s || s.length > 48) return '';
  return s.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`).toLowerCase();
}

function defaultSafeCssValue(val) {
  if (typeof val !== 'string' && typeof val !== 'number') return false;
  const s = String(val).trim();
  if (!s || s.length > 360) return false;
  if (/[;{}]/.test(s)) return false;
  if (/(?:<\/style|javascript:|expression\s*\(|@import|behavior\s*:|-moz-binding|data-has-browser-hole)/i.test(s)) {
    return false;
  }
  const urlMatches = s.match(/url\s*\([^)]*\)/gi) || [];
  for (const m of urlMatches) {
    if (!/^url\s*\(\s*['"]?https:\/\//i.test(m)) return false;
  }
  return true;
}

/**
 * 对主题包 `controls` 字典执行原子化白名单校验与 XSS 值过滤。
 * @param {any} rawControls
 * @param {(val: string) => boolean} [isSafeValueFn]
 * @returns {{ controls: Record<string, Record<string, string>>, warnings: string[] }}
 */
export function sanitizeThemeControls(rawControls, isSafeValueFn = defaultSafeCssValue) {
  const warnings = [];
  const controls = {};
  if (!rawControls || typeof rawControls !== 'object' || Array.isArray(rawControls)) {
    return { controls, warnings };
  }

  for (const [controlId, rawProps] of Object.entries(rawControls)) {
    if (!THEME_CONTROL_MAP.has(controlId)) {
      warnings.push(`已跳过未注册的控件槽位: ${controlId}`);
      continue;
    }
    if (!rawProps || typeof rawProps !== 'object' || Array.isArray(rawProps)) {
      continue;
    }
    const cleanProps = {};
    for (const [rawPropKey, rawVal] of Object.entries(rawProps)) {
      const propKey = normalizeControlCssProp(rawPropKey);
      if (!ALLOWED_CONTROL_CSS_PROPS.has(propKey)) {
        warnings.push(`控件 ${controlId} 包含未放行的 CSS 属性: ${rawPropKey}`);
        continue;
      }
      const strVal = rawVal === null || rawVal === undefined ? '' : String(rawVal).trim();
      if (!strVal) continue;
      if (!isSafeValueFn(strVal)) {
        warnings.push(`控件 ${controlId}.${propKey} 包含不安全属性值，已拦截`);
        continue;
      }
      cleanProps[propKey] = strVal;
    }
    if (Object.keys(cleanProps).length > 0) {
      controls[controlId] = cleanProps;
    }
  }

  return { controls, warnings };
}

/**
 * 将校验后的全控件配置编译为带精确主题作用域的宿主注入 CSS。
 * @param {string} packId
 * @param {Record<string, Record<string, string>>} controls
 * @returns {string}
 */
export function compileControlsToCss(packId, controls) {
  const safeId = String(packId || '').trim().toLowerCase();
  if (!/^[a-z0-9][a-z0-9-]{1,47}$/.test(safeId)) return '';
  const { controls: cleanControls } = sanitizeThemeControls(controls);
  const rules = [];

  for (const [controlId, props] of Object.entries(cleanControls)) {
    const spec = THEME_CONTROL_MAP.get(controlId);
    if (!spec) continue;
    const decls = Object.entries(props)
      .map(([prop, val]) => `${prop}: ${val} !important;`)
      .join(' ');
    if (!decls) continue;
    rules.push(`html[data-gk-theme][data-gk-pack="${safeId}"] ${spec.selector} { ${decls} }`);
  }

  return rules.join('\n');
}
