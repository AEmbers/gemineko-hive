import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  DOCK_DRAG_DEFAULTS,
  buildHostDockGeometrySnippet,
  buildSnapGuides,
  clampDockToViewport,
  computeSnappedDockPosition,
  decodeDockPosition,
  encodeDockPosition,
  hasExceededDragThreshold,
  normalizeDockPosition,
  shouldDockFlipRight,
} from '../src/cdp/dock-drag-geometry.mjs';
import { buildCdpOverlayScript } from '../src/cdp/host-injector.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');

function readRepoFile(relPath) {
  return fs.readFileSync(path.join(REPO_ROOT, relPath), 'utf8');
}

// ============================================================================
// 1. 6px 防误触阈值
// ============================================================================

test('hasExceededDragThreshold preserves clicks below 6px and triggers drag at >= 6px', () => {
  assert.equal(hasExceededDragThreshold(100, 100, 100, 100), false);
  assert.equal(hasExceededDragThreshold(100, 100, 105, 100), false);
  assert.equal(hasExceededDragThreshold(100, 100, 104, 104), false); // hypot(4,4) ~= 5.66 < 6
  assert.equal(hasExceededDragThreshold(100, 100, 106, 100), true);
  assert.equal(hasExceededDragThreshold(100, 100, 100, 94), true);
  assert.equal(hasExceededDragThreshold(100, 100, 104, 105), true); // hypot(4,5) ~= 6.40 >= 6
});

// ============================================================================
// 2. 双层磁吸（结构关键线优先 + 16px 网格兜底 + Alt 微调禁吸）
// ============================================================================

test('buildSnapGuides generates composer and viewport guides, and degrades cleanly without composer', () => {
  const viewport = { width: 1280, height: 800 };
  const dockSize = { width: 220, height: 100 };
  const composerRect = { left: 240, top: 640, right: 1040, bottom: 760, width: 800, height: 120 };

  const withComposer = buildSnapGuides({ composerRect, viewport, dockSize });
  const xIds = withComposer.x.map((g) => g.id);
  const yIds = withComposer.y.map((g) => g.id);
  assert.ok(xIds.includes('composer-left'));
  assert.ok(xIds.includes('composer-center'));
  assert.ok(xIds.includes('composer-right'));
  assert.ok(xIds.includes('viewport-center-x'));
  assert.ok(xIds.includes('viewport-safe-left'));
  assert.ok(xIds.includes('viewport-safe-right'));
  assert.ok(yIds.includes('composer-top'));
  assert.ok(yIds.includes('viewport-center-y'));
  assert.ok(yIds.includes('viewport-safe-top'));
  assert.ok(yIds.includes('viewport-safe-bottom'));

  const compTop = withComposer.y.find((g) => g.id === 'composer-top');
  assert.equal(compTop.targetPos, 640 - 100 - 2);
  assert.equal(compTop.label, '输入栏上沿');

  const withoutComposer = buildSnapGuides({ composerRect: null, viewport, dockSize });
  assert.equal(withoutComposer.x.some((g) => g.scope === 'composer'), false);
  assert.equal(withoutComposer.y.some((g) => g.scope === 'composer'), false);
  assert.ok(withoutComposer.x.some((g) => g.id === 'viewport-center-x'));
  assert.ok(withoutComposer.y.some((g) => g.id === 'viewport-safe-top'));
});

test('computeSnappedDockPosition prioritizes structural guides (<=10px) over 16px grid fallback', () => {
  const viewport = { width: 1280, height: 800 };
  const dockSize = { width: 220, height: 100 };
  const composerRect = { left: 240, top: 640, right: 1040, bottom: 760, width: 800, height: 120 };

  // 输入栏左沿目标 X = 240 + 12 = 252，输入栏上沿目标 Y = 640 - 100 - 2 = 538
  // 在 <= 10px 阈值内应强吸附至精确像素 (252, 538)，而非 16px 网格 (256, 544)
  const nearComposer = computeSnappedDockPosition({
    rawLeft: 258,
    rawTop: 544,
    dockSize,
    viewport,
    composerRect,
  });
  assert.equal(nearComposer.left, 252);
  assert.equal(nearComposer.top, 538);
  assert.equal(nearComposer.mode, 'guide');
  assert.equal(nearComposer.snapModeX, 'guide');
  assert.equal(nearComposer.snapModeY, 'guide');
  assert.equal(nearComposer.snappedX?.label, '输入栏左沿');
  assert.equal(nearComposer.snappedY?.label, '输入栏上沿');
  assert.equal(nearComposer.activeGuides.length, 2);

  // 远离所有结构参考线时，回退至 16px 网格吸附
  const freeZone = computeSnappedDockPosition({
    rawLeft: 342,
    rawTop: 215,
    dockSize,
    viewport,
    composerRect,
  });
  assert.equal(freeZone.mode, 'grid');
  assert.equal(freeZone.snapModeX, 'grid');
  assert.equal(freeZone.snapModeY, 'grid');
  assert.equal(freeZone.left % DOCK_DRAG_DEFAULTS.gridSizePx, 0);
  assert.equal(freeZone.top % DOCK_DRAG_DEFAULTS.gridSizePx, 0);
  assert.equal(freeZone.left, 336);
  assert.equal(freeZone.top, 208);
  assert.equal(freeZone.activeGuides.length, 0);
});

test('computeSnappedDockPosition bypasses both structural guides and 16px grid when altKey is held', () => {
  const viewport = { width: 1280, height: 800 };
  const dockSize = { width: 220, height: 100 };
  const composerRect = { left: 240, top: 640, right: 1040, bottom: 760, width: 800, height: 120 };

  // 即使离输入栏左沿(252)和上沿(538)仅 3px，按住 Alt 也保持 1px 自由定位
  const res = computeSnappedDockPosition({
    rawLeft: 255,
    rawTop: 541,
    dockSize,
    viewport,
    composerRect,
    altKey: true,
  });
  assert.equal(res.left, 255);
  assert.equal(res.top, 541);
  assert.equal(res.mode, 'free');
  assert.equal(res.snapModeX, 'free');
  assert.equal(res.snapModeY, 'free');
  assert.equal(res.snappedX, null);
  assert.equal(res.snappedY, null);
  assert.deepEqual(res.activeGuides, []);
});

// ============================================================================
// 3. 靠右自动翻边与迟滞防抖
// ============================================================================

test('shouldDockFlipRight flips on right half / right edge and applies hysteresis around center', () => {
  const viewportWidth = 1280; // midX = 640, default hysteresis = 32 -> [608, 672]
  const dockWidth = 220;

  // 左侧清晰区域 -> false
  assert.equal(
    shouldDockFlipRight({ left: 120, dockWidth, viewportWidth, currentIsRight: false }),
    false,
  );
  // 右侧清晰区域 (centerX = 910 > 672) -> true
  assert.equal(
    shouldDockFlipRight({ left: 800, dockWidth, viewportWidth, currentIsRight: false }),
    true,
  );

  // 迟滞死区内（centerX = 645 ∈ [608, 672]）：保持原有方向不反复横跳
  assert.equal(
    shouldDockFlipRight({ left: 535, dockWidth, viewportWidth, currentIsRight: false }),
    false,
  );
  assert.equal(
    shouldDockFlipRight({ left: 535, dockWidth, viewportWidth, currentIsRight: true }),
    true,
  );

  // 越过左迟滞边界 (centerX = 590 < 608) 才翻回左侧
  assert.equal(
    shouldDockFlipRight({ left: 480, dockWidth, viewportWidth, currentIsRight: true }),
    false,
  );

  // 贴近视口右沿立即翻边保护胶囊不被挤扁
  assert.equal(
    shouldDockFlipRight({ left: 1044, dockWidth, viewportWidth, currentIsRight: false }),
    true,
  );

  // 贴近输入栏右沿也触发翻边
  const composerRect = { left: 240, right: 1040, width: 800 };
  assert.equal(
    shouldDockFlipRight({ left: 1040 - 12 - dockWidth, dockWidth, viewportWidth, composerRect, currentIsRight: false }),
    true,
  );
});

// ============================================================================
// 4. 锚点编解码、清洗与缩放夹紧
// ============================================================================

test('normalizeDockPosition handles default, composer, viewport, arrays, -0 and invalid inputs with explicit 7-field schema', () => {
  assert.equal(normalizeDockPosition(null), null);
  assert.equal(normalizeDockPosition(undefined), null);
  assert.equal(normalizeDockPosition([]), null);
  assert.equal(normalizeDockPosition({ anchor: 'default' }), null);
  assert.equal(normalizeDockPosition({ anchor: 'unknown' }), null);

  const comp = normalizeDockPosition({ anchor: 'composer', offsetX: -0, offsetY: -102.4 });
  assert.deepEqual(comp, {
    anchor: 'composer',
    offsetX: 0,
    offsetY: -102,
    edgeX: 'left',
    edgeY: 'bottom',
    marginX: 0,
    marginY: 0,
  });
  assert.equal(Object.is(comp.offsetX, -0), false);

  const vp = normalizeDockPosition({
    anchor: 'viewport',
    edgeX: 'right',
    marginX: 2,
    marginY: 48.6,
  });
  assert.deepEqual(vp, {
    anchor: 'viewport',
    offsetX: 0,
    offsetY: 0,
    edgeX: 'right',
    edgeY: 'bottom',
    marginX: 2,
    marginY: 49,
  });

  const vpNeg = normalizeDockPosition({
    anchor: 'viewport',
    edgeX: 'left',
    edgeY: 'top',
    marginX: -12,
    marginY: 99999,
  });
  assert.deepEqual(vpNeg, {
    anchor: 'viewport',
    offsetX: 0,
    offsetY: 0,
    edgeX: 'left',
    edgeY: 'top',
    marginX: 0,
    marginY: 4000,
  });
});

test('encodeDockPosition & decodeDockPosition preserve composer anchor across composer resize/shift', () => {
  const viewport = { width: 1280, height: 800 };
  const dockSize = { width: 220, height: 100 };
  const composerRect = { left: 240, top: 640, right: 1040, bottom: 760, width: 800, height: 120 };

  const encoded = encodeDockPosition({
    left: 252,
    top: 538,
    dockSize,
    viewport,
    composerRect,
    snappedX: { scope: 'composer' },
    snappedY: { scope: 'composer' },
  });
  assert.deepEqual(encoded, {
    anchor: 'composer',
    offsetX: 12,
    offsetY: -102,
    edgeX: 'left',
    edgeY: 'bottom',
    marginX: 0,
    marginY: 0,
  });

  // 输入框右移且增高后，小猫应随输入框同步位移
  const shiftedComposer = { left: 320, top: 580, right: 1120, bottom: 760, width: 800, height: 180 };
  const decoded = decodeDockPosition({
    position: encoded,
    side: 'left',
    dockSize,
    viewport,
    composerRect: shiftedComposer,
  });
  assert.equal(decoded.anchor, 'composer');
  assert.equal(decoded.isDefault, false);
  assert.equal(decoded.left, 332);
  assert.equal(decoded.top, 478);
});

test('encodeDockPosition & decodeDockPosition preserve viewport quadrant margins across window resize', () => {
  const dockSize = { width: 220, height: 100 };
  const composerRect = { left: 240, top: 640, right: 1040, bottom: 760, width: 800, height: 120 };

  // 拖到右上象限远离输入框
  const encoded = encodeDockPosition({
    left: 980,
    top: 64,
    dockSize,
    viewport: { width: 1280, height: 800 },
    composerRect,
  });
  assert.deepEqual(encoded, {
    anchor: 'viewport',
    offsetX: 0,
    offsetY: 0,
    edgeX: 'right',
    edgeY: 'top',
    marginX: 80,
    marginY: 64,
  });

  // 放大窗口至 1600x960，保持距右边 80px、距顶边 64px
  const decodedLarge = decodeDockPosition({
    position: encoded,
    dockSize,
    viewport: { width: 1600, height: 960 },
    composerRect,
  });
  assert.equal(decodedLarge.anchor, 'viewport');
  assert.equal(decodedLarge.left, 1600 - 220 - 80);
  assert.equal(decodedLarge.top, 64);

  // 极小窗口下自动安全夹紧，防止挂件丢失到视口外
  const decodedTiny = decodeDockPosition({
    position: encoded,
    dockSize,
    viewport: { width: 200, height: 90 },
    composerRect,
  });
  assert.equal(decodedTiny.left, 0);
  assert.equal(decodedTiny.top, 0);

  const clampedNormal = clampDockToViewport(-50, 9999, dockSize, { width: 800, height: 600 }, 8);
  assert.equal(clampedNormal.left, 8);
  assert.equal(clampedNormal.top, 600 - 100 - 8);
});

test('decodeDockPosition falls back cleanly to classic default dock when position is null', () => {
  const viewport = { width: 1280, height: 800 };
  const dockSize = { width: 220, height: 100 };
  const composerRect = { left: 240, top: 640, right: 1040, bottom: 760, width: 800, height: 120 };

  const leftDef = decodeDockPosition({ position: null, side: 'left', dockSize, viewport, composerRect });
  assert.deepEqual(leftDef, { left: 252, top: 538, anchor: 'default', isDefault: true });

  const rightDef = decodeDockPosition({ position: null, side: 'right', dockSize, viewport, composerRect });
  assert.deepEqual(rightDef, { left: 1040 - 220 - 12, top: 538, anchor: 'default', isDefault: true });
});

// ============================================================================
// 5. 单源内联几何代码片段 & 宿主注入脚本编译与红线回归
// ============================================================================

test('buildHostDockGeometrySnippet runs cleanly in isolated Function scope with parity', () => {
  const snippet = buildHostDockGeometrySnippet();
  const factory = new Function(`${snippet}\nreturn createGkDockGeometry();`);
  const geo = factory();
  assert.equal(typeof geo.computeSnappedDockPosition, 'function');
  assert.equal(typeof geo.encodeDockPosition, 'function');
  assert.equal(typeof geo.decodeDockPosition, 'function');
  assert.equal(typeof geo.shouldDockFlipRight, 'function');

  const res = geo.computeSnappedDockPosition({
    rawLeft: 256,
    rawTop: 540,
    dockSize: { width: 200, height: 100 },
    viewport: { width: 1280, height: 800 },
    composerRect: { left: 240, top: 640, right: 1040, bottom: 760, width: 800, height: 120 },
  });
  assert.equal(res.left, 252);
  assert.equal(res.top, 538);
  assert.equal(res.mode, 'guide');
});

test('buildCdpOverlayScript compiles cleanly and obeys overlay/motion redlines and drag contracts', () => {
  const script = buildCdpOverlayScript('http://127.0.0.1:19876', '', { sideToken: 'test-token' });
  assert.doesNotThrow(() => new Function(script), 'Generated CDP overlay script must have valid JS syntax');

  const hostInjectorSrc = readRepoFile('src/cdp/host-injector.mjs');
  const geoSrc = readRepoFile('src/cdp/dock-drag-geometry.mjs');

  // 关键契约与 DOM ID 核查
  assert.match(hostInjectorSrc, /gemineko-dock-snap-overlay/);
  assert.match(hostInjectorSrc, /gemineko-dock-context-menu/);
  assert.match(hostInjectorSrc, /window\.__GEMINEKO_DOCK_API__/);
  assert.match(hostInjectorSrc, /gemineko:dock-config-updated/);
  assert.match(hostInjectorSrc, /__GEMINEKO_DOCK_CONFIG_BRIDGE__/);
  assert.match(hostInjectorSrc, /SELF_OVERLAY_SEL[\s\S]*SNAP_OVERLAY_ID[\s\S]*DOCK_CTX_MENU_ID/);
  assert.match(hostInjectorSrc, /SELF_MUTATION_SEL[\s\S]*SNAP_OVERLAY_ID[\s\S]*DOCK_CTX_MENU_ID/);

  // 严禁双击归位（防与连点 5 次捅基米窝彩蛋冲突）与 cursor: grabbing 门禁回归
  assert.equal(/\bdblclick\b/i.test(hostInjectorSrc), false, 'host-injector.mjs must not bind dblclick');
  assert.doesNotMatch(script, /cursor:\s*grabbing/, 'overlay script must use cursor: move instead of cursor: grabbing');

  // AGENTS.md 第 3 节浮层动效红线核查
  assert.equal(/transition\s*:\s*all\b/i.test(hostInjectorSrc), false, 'host-injector.mjs must not use transition: all');
  assert.equal(/z-index\s*:\s*(?:99999|2147483647)\b/.test(hostInjectorSrc), false, 'host-injector.mjs must not hardcode bare z-index 99999 or 2147483647');
  assert.match(hostInjectorSrc, /--gk-z-drawer/);
  assert.match(hostInjectorSrc, /--gk-z-popover/);
  assert.match(hostInjectorSrc, /--gk-z-tooltip/);
  assert.match(hostInjectorSrc, /prefers-reduced-motion\s*:\s*reduce/);
  assert.equal(/transition\s*:\s*all\b/i.test(geoSrc), false);
});
