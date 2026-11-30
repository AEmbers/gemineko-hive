/**
 * @file Antigravity 主窗口「5 角色二次元视觉母题 × 光学玻璃质感 × 哈基米星空猫窝」主题运行时顶层装配门面
 * 参考真实宿主 CSS Token 与 data-testid 选择器深度适配全界面（支持 CDP 注入与可选极薄 app.asar 原生引导）。
 *
 * 模块分层（均位于 `./theme/`）：
 * 1. `theme-svg-assets.mjs`        — 5 角色平铺底纹、星徽、肉垫、猫耳星钻与 Mask URI 生成器
 * 2. `theme-config-state.mjs`      — 运行时常量、台词表、字号/停靠栏/脱敏读写、Scheme 探测与亲密度
 * 3. `theme-css-base.mjs`          — `ensureThemeStyleTag()` 函数头与预设/顶栏/侧栏/导航/气泡基础样式
 * 4. `theme-css-stages.mjs`        — 首页迎宾舞台、提问舞台、壁纸、光学高定、极光、星空与字号缩放样式
 * 5. `theme-css-controls.mjs`      — 浅色晶面侧栏透光、`${LIGHT_CRYSTAL_CSS}` 挂载与方案 B 控件群样式
 * 6. `theme-widget-slots.mjs`      — 社区主题包注入与 13 个单控件槽位渲染分发
 * 7. `theme-dom-sync.mjs`          — DOM 主题应用、晶面 Canvas 与 Phase 1 读 / Phase 2 写防回流标记同步器
 * 8. `theme-visual-stages.mjs`     — 极光底层、前景层叠保护、角落水印、提问舞台与空白首页 5 角色舞台
 * 9. `theme-effects-bubbles.mjs`   — 发光微粒、光学棱镜追光倾斜（Phase 1/2）、夜灯、气泡与游行彩带
 * 10. `theme-bridge-interactions.mjs` — 摸头彩蛋、脱敏按钮、迷你条、Sidecar 桥接与原生菜单直开
 * 11. `theme-lifecycle-entry.mjs`  — 快捷键、编辑器同步、MutationObserver、卸载清理与 API 返回
 */

import { BRAND_META } from '../meta/brand.mjs';
import { DEFAULT_HOST_THEME_CONFIG, ROLE_PALETTES, THEME_PRESETS } from '../theme/host-theme-config.mjs';
import { SISTER_GEM_ANCHOR, buildConstellationSvgMarkup } from './twin-constellation.mjs';
import { LIGHT_CRYSTAL_CARD_LIQUID } from './light-crystal-labs/card-liquid.mjs';
import { LIGHT_CRYSTAL_CARD_PRISM } from './light-crystal-labs/card-prism.mjs';
import { LIGHT_CRYSTAL_CARD_DEPTH } from './light-crystal-labs/card-depth.mjs';
import {
  buildRolePatternMap,
  buildRoleCrestSvgMap,
  buildRoleSpinnerSvgMap,
  buildPawSpinnerSvgMap,
  buildTopBrandPawUri,
  buildHomeGemMaskUri,
  buildPlanBStarCrestMaskUri,
} from './theme/theme-svg-assets.mjs';
import { getThemeConfigStateSnippet } from './theme/theme-config-state.mjs';
import { buildThemeCssBaseSnippet } from './theme/theme-css-base.mjs';
import { buildThemeCssStagesSnippet } from './theme/theme-css-stages.mjs';
import { buildThemeCssControlsSnippet } from './theme/theme-css-controls.mjs';
import { getThemeWidgetSlotsSnippet } from './theme/theme-widget-slots.mjs';
import { getThemeDomSyncSnippet } from './theme/theme-dom-sync.mjs';
import { getThemeVisualStagesSnippet } from './theme/theme-visual-stages.mjs';
import { getThemeEffectsBubblesSnippet } from './theme/theme-effects-bubbles.mjs';
import { getThemeBridgeInteractionsSnippet } from './theme/theme-bridge-interactions.mjs';
import { getThemeLifecycleSnippet } from './theme/theme-lifecycle-entry.mjs';

/**
 * 序列化宿主主题运行时的全部静态资产与配置依赖，供 `theme-config-state` 注入浏览器沙箱。
 * @returns {Record<string, string>}
 */
function buildSerializedThemeDeps() {
  const lightCrystalCards = [
    LIGHT_CRYSTAL_CARD_LIQUID,
    LIGHT_CRYSTAL_CARD_PRISM,
    LIGHT_CRYSTAL_CARD_DEPTH,
  ];

  return {
    presetsJson: JSON.stringify(THEME_PRESETS),
    palettesJson: JSON.stringify(ROLE_PALETTES),
    defaultCfgJson: JSON.stringify(DEFAULT_HOST_THEME_CONFIG),
    brandMetaJson: JSON.stringify(BRAND_META),
    rolePatternsJson: JSON.stringify(buildRolePatternMap()),
    roleCrestsJson: JSON.stringify(buildRoleCrestSvgMap()),
    roleSpinnersJson: JSON.stringify(buildRoleSpinnerSvgMap()),
    pawSpinnersJson: JSON.stringify(buildPawSpinnerSvgMap()),
    topBrandPawJson: JSON.stringify(buildTopBrandPawUri()),
    homeGemMaskJson: JSON.stringify(buildHomeGemMaskUri()),
    planBStarCrestMaskJson: JSON.stringify(buildPlanBStarCrestMaskUri()),
    homeConstellationJson: JSON.stringify(buildConstellationSvgMarkup('gk-tc')),
    homeConstellationAnchorJson: JSON.stringify({
      txPct: (-SISTER_GEM_ANCHOR.cx * 100).toFixed(2),
      tyPct: (-SISTER_GEM_ANCHOR.cy * 100).toFixed(2),
    }),
    lightCrystalCssJson: JSON.stringify(lightCrystalCards.map((c) => c.css).join('\n')),
    lightCrystalRenderersCode:
      '{' +
      lightCrystalCards.map((c) => JSON.stringify(c.id) + ': ' + c.renderFnCode).join(',\n') +
      '}',
  };
}

/**
 * 构造在宿主 Renderer 浏览器上下文执行的主题、全组件重绘与联动彩蛋代码片段（定义 `initHostThemeSuite`）。
 * @returns {string}
 */
export function buildHostThemeRuntimeSnippet() {
  const serializedDeps = buildSerializedThemeDeps();
  const sections = [
    getThemeConfigStateSnippet(serializedDeps),
    buildThemeCssBaseSnippet(),
    buildThemeCssStagesSnippet(),
    buildThemeCssControlsSnippet(),
    getThemeWidgetSlotsSnippet(),
    getThemeDomSyncSnippet(),
    getThemeVisualStagesSnippet(),
    getThemeEffectsBubblesSnippet(),
    getThemeBridgeInteractionsSnippet(),
    getThemeLifecycleSnippet(),
  ];

  return '\n' + sections.join('\n');
}
