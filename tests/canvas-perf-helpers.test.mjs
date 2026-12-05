import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  FRAME_OVERLOAD_BUDGET_MS,
  MAX_CANVAS_DPR,
  MAX_FRAME_DT_SEC,
  MAX_STAGE_CANVAS_PIXELS,
  MIN_FRAME_INTERVAL_MS,
  buildCanvasPerfHelpersSnippet,
  clampCanvasDpr,
  clampFrameDt,
  computeBoundedCanvasSize,
  createFramePacingGuard,
  createObjectPool,
  snapPixel,
} from '../src/cdp/theme/canvas-perf-helpers.mjs';
import { drawPixelSprite, snapPixelSpriteCoord } from '../src/theme/pixel-sprites.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');

function readRepoFile(relPath) {
  return fs.readFileSync(path.join(REPO_ROOT, relPath), 'utf8');
}

test('constants & clampCanvasDpr enforce [1, 2] bounds with fallback to 1', () => {
  assert.equal(MAX_CANVAS_DPR, 2);
  assert.equal(clampCanvasDpr(0.5), 1);
  assert.equal(clampCanvasDpr(1), 1);
  assert.equal(clampCanvasDpr(1.5), 1.5);
  assert.equal(clampCanvasDpr(2), 2);
  assert.equal(clampCanvasDpr(3), 2);
  assert.equal(clampCanvasDpr(Number.NaN), 1);
  assert.equal(clampCanvasDpr(-2), 1);
  assert.equal(clampCanvasDpr(Number.POSITIVE_INFINITY), 1);
  assert.equal(clampCanvasDpr(), 1);
});

test('MAX_FRAME_DT_SEC & clampFrameDt enforce [0, 0.05] bounds against negative or huge jumps', () => {
  assert.equal(MAX_FRAME_DT_SEC, 0.05);
  assert.equal(clampFrameDt(-1), 0);
  assert.equal(clampFrameDt(0), 0);
  assert.equal(clampFrameDt(0.016), 0.016);
  assert.equal(clampFrameDt(0.05), 0.05);
  assert.equal(clampFrameDt(0.5), 0.05);
  assert.equal(clampFrameDt(Number.NaN), 0);
  assert.equal(clampFrameDt(Number.POSITIVE_INFINITY), 0);
  assert.equal(clampFrameDt(undefined), 0);
});

test('snapPixel aligns coordinates to integer pixels without -0 or NaN', () => {
  assert.equal(snapPixel(12.4), 12);
  assert.equal(snapPixel(12.6), 13);
  assert.equal(snapPixel(-3.6), -4);
  assert.equal(Object.is(snapPixel(-0.1), 0), true);
  assert.equal(snapPixel(Number.NaN), 0);
  assert.equal(snapPixel(undefined), 0);
  assert.equal(snapPixelSpriteCoord(7.7), 8);
  assert.equal(Object.is(snapPixelSpriteCoord(-0.2), 0), true);
});

test('createObjectPool reuses released objects, invokes resetFn, respects capacity, and clears cleanly', () => {
  let created = 0;
  const pool = createObjectPool(
    () => ({ id: ++created, x: 0, y: 0 }),
    (obj) => {
      obj.x = 0;
      obj.y = 0;
    },
    2,
  );

  assert.equal(pool.size(), 0);
  assert.equal(pool.activeCount(), 0);

  const a = pool.acquire();
  a.x = 42;
  const b = pool.acquire();
  b.y = 99;
  const c = pool.acquire();
  assert.equal(created, 3);
  assert.equal(pool.activeCount(), 3);

  assert.equal(pool.release(a), true);
  assert.equal(a.x, 0);
  assert.equal(pool.size(), 1);
  assert.equal(pool.activeCount(), 2);

  // Double release should not duplicate in pool
  assert.equal(pool.release(a), false);
  assert.equal(pool.size(), 1);

  const reused = pool.acquire();
  assert.equal(reused, a);
  assert.equal(created, 3);
  assert.equal(pool.size(), 0);
  assert.equal(pool.activeCount(), 3);

  // Releasing 3 objects into capacity-2 pool stores at most 2 idle items
  pool.release(reused);
  pool.release(b);
  pool.release(c);
  assert.equal(pool.activeCount(), 0);
  assert.equal(pool.size(), 2);

  pool.clear();
  assert.equal(pool.size(), 0);
  assert.equal(pool.activeCount(), 0);
});

test('buildCanvasPerfHelpersSnippet evaluates into self-contained helpers', () => {
  const snippet = buildCanvasPerfHelpersSnippet();
  const factory = new Function(`${snippet}; return createGkCanvasPerfHelpers();`);
  const helpers = factory();
  assert.equal(helpers.MAX_CANVAS_DPR, 2);
  assert.equal(helpers.MAX_FRAME_DT_SEC, 0.05);
  assert.equal(helpers.clampCanvasDpr(3), 2);
  assert.equal(helpers.clampFrameDt(0.5), 0.05);
  assert.equal(helpers.snapPixel(10.6), 11);
  const p = helpers.createObjectPool(() => ({ v: 1 }), (o) => { o.v = 0; }, 4);
  const item = p.acquire();
  p.release(item);
  assert.equal(p.size(), 1);
  assert.equal(item.v, 0);

  assert.equal(helpers.MAX_STAGE_CANVAS_PIXELS, 1920 * 1080);
  assert.equal(helpers.MIN_FRAME_INTERVAL_MS, 5.5);
  assert.equal(helpers.FRAME_OVERLOAD_BUDGET_MS, 12);
  const bounded4k = helpers.computeBoundedCanvasSize(3072, 1728, 1.25);
  assert.equal(bounded4k.bufferWidth, 1920);
  assert.equal(bounded4k.bufferHeight, 1080);
  assert.equal(bounded4k.capped, true);

  const guard = helpers.createFramePacingGuard();
  assert.equal(guard.shouldRender(100), true);
  guard.recordFrame(100, 2);
  assert.equal(guard.shouldRender(103), false);
  assert.equal(guard.shouldRender(107), true);
});

test('computeBoundedCanvasSize caps 4K/HiDPI stages at 1080p pixel budget while preserving lower-res sharpness', () => {
  assert.equal(MAX_STAGE_CANVAS_PIXELS, 1920 * 1080);

  // 4K 125% (3072x1728 @ 1.25x -> 3840x2160 raw) 必须精确封顶至 1920x1080
  const uhd125 = computeBoundedCanvasSize(3072, 1728, 1.25);
  assert.equal(uhd125.bufferWidth, 1920);
  assert.equal(uhd125.bufferHeight, 1080);
  assert.equal(uhd125.pixels, 1920 * 1080);
  assert.equal(uhd125.capped, true);
  assert.ok(Math.abs(uhd125.scaleX - 0.625) < 1e-6);
  assert.ok(Math.abs(uhd125.scaleY - 0.625) < 1e-6);

  // 4K 100% & 4K 200%
  const uhd100 = computeBoundedCanvasSize(3840, 2160, 1);
  assert.equal(uhd100.bufferWidth, 1920);
  assert.equal(uhd100.bufferHeight, 1080);
  assert.equal(uhd100.capped, true);

  const uhd200 = computeBoundedCanvasSize(1920, 1080, 2);
  assert.equal(uhd200.bufferWidth, 1920);
  assert.equal(uhd200.bufferHeight, 1080);
  assert.equal(uhd200.capped, true);

  // 1080p 100% 不封顶，原分辨率输出
  const fhd = computeBoundedCanvasSize(1920, 1080, 1);
  assert.equal(fhd.bufferWidth, 1920);
  assert.equal(fhd.bufferHeight, 1080);
  assert.equal(fhd.capped, false);

  // 720p @ 1.5x 与 @ 2x
  const hd15 = computeBoundedCanvasSize(1280, 720, 1.5);
  assert.equal(hd15.bufferWidth, 1920);
  assert.equal(hd15.bufferHeight, 1080);
  assert.equal(hd15.capped, false);

  const hd2 = computeBoundedCanvasSize(1280, 720, 2);
  assert.equal(hd2.bufferWidth, 1920);
  assert.equal(hd2.bufferHeight, 1080);
  assert.equal(hd2.capped, true);

  // 支持 maxDpr: 1.5（如落地涟漪层）
  const dockCap = computeBoundedCanvasSize(1280, 720, 2, { maxDpr: 1.5 });
  assert.equal(dockCap.bufferWidth, 1920);
  assert.equal(dockCap.bufferHeight, 1080);
  assert.equal(dockCap.capped, false);

  // 异常与极端输入兜底
  const invalid = computeBoundedCanvasSize(-50, Number.NaN, -1);
  assert.equal(invalid.bufferWidth, 1);
  assert.equal(invalid.bufferHeight, 1);
  assert.ok(invalid.pixels <= MAX_STAGE_CANVAS_PIXELS);

  const extremeAspect = computeBoundedCanvasSize(4000, 1, 1, { maxPixels: 1000 });
  assert.ok(extremeAspect.pixels <= 1000);
});

test('createFramePacingGuard allows native 144Hz, throttles sub-5.5ms spins, and backs off on overloaded frames', () => {
  assert.equal(MIN_FRAME_INTERVAL_MS, 5.5);
  assert.equal(FRAME_OVERLOAD_BUDGET_MS, 12);

  const guard = createFramePacingGuard();
  assert.equal(guard.shouldRender(0), true);
  guard.recordFrame(0, 2.5);

  // 240Hz/异常短间隔（<5.5ms）拦截
  assert.equal(guard.shouldRender(4.1), false);
  // 144Hz（6.94ms）正常放行
  assert.equal(guard.shouldRender(6.94), true);
  guard.recordFrame(6.94, 3.0);

  // 单帧绘制耗时超 12ms 触发退避保护窗口
  assert.equal(guard.shouldRender(13.88), true);
  guard.recordFrame(13.88, 16);
  // 退避期约 21.6ms 内让步不堵塞主线程
  assert.equal(guard.shouldRender(20.82), false);
  assert.equal(guard.shouldRender(27.76), false);
  // 冷却期结束后恢复正常渲染
  assert.equal(guard.shouldRender(36.0), true);
  guard.recordFrame(36.0, 2.0);
  assert.equal(guard.shouldRender(43.0), true);

  // reset 后立即允许下一帧
  guard.recordFrame(43.0, 20);
  assert.equal(guard.shouldRender(50.0), false);
  guard.reset();
  assert.equal(guard.shouldRender(50.0), true);
});

test('pixel-sprites drawPixelSprite enforces pixelated crisp style and integer Pixel Snap', () => {
  const fillCalls = [];
  const addedClasses = new Set();
  const mockCtx = {
    imageSmoothingEnabled: true,
    fillStyle: '',
    clearRect() {},
    fillRect(x, y, w, h) {
      fillCalls.push([x, y, w, h]);
    },
  };
  const mockCanvas = {
    width: 0,
    height: 0,
    style: {},
    classList: { add: (cls) => addedClasses.add(cls) },
    getContext() {
      return mockCtx;
    },
  };

  drawPixelSprite(mockCanvas, {
    kind: 'neon',
    memberName: 'hive-canvas',
    roleMode: 'default',
    action: 'thinking',
    frame: 0,
    offsetX: 1.6,
    offsetY: -0.7,
  });

  assert.equal(mockCanvas.width, 32);
  assert.equal(mockCanvas.height, 32);
  assert.equal(mockCtx.imageSmoothingEnabled, false);
  assert.equal(mockCanvas.style.imageRendering, 'pixelated');
  assert.equal(addedClasses.has('gk-pixel-crisp'), true);
  assert.ok(fillCalls.length > 0);
  for (const [x, y, w, h] of fillCalls) {
    assert.equal(Number.isInteger(x), true);
    assert.equal(Number.isInteger(y), true);
    assert.equal(w, 1);
    assert.equal(h, 1);
  }
});

test('source regression gate: Canvas runtimes cap DPR<=2, clamp dt<=0.05s, pause when hidden, and avoid particle splice', () => {
  const canvasFiles = [
    'src/cdp/host-startup-runtime.mjs',
    'src/cdp/light-crystal-labs/card-liquid.mjs',
    'src/cdp/light-crystal-labs/card-depth.mjs',
    'src/cdp/light-crystal-labs/card-prism.mjs',
  ];

  for (const rel of canvasFiles) {
    const src = readRepoFile(rel);
    // Any devicePixelRatio reference must be capped (no raw uncapped assignment)
    const dprLines = src.split('\n').filter((line) => line.includes('devicePixelRatio'));
    assert.ok(dprLines.length > 0, `${rel} should reference devicePixelRatio`);
    for (const line of dprLines) {
      assert.match(
        line,
        /(clampCanvasDpr|M\.min\(|Math\.min\()/,
        `${rel} has uncapped devicePixelRatio: ${line.trim()}`,
      );
    }
    // Must check document.hidden or hidden state to pause offscreen loops
    assert.match(src, /hidden/, `${rel} should handle hidden visibility state`);
  }

  const startupSrc = readRepoFile('src/cdp/host-startup-runtime.mjs');
  assert.match(startupSrc, /clampFrameDt/);
  assert.match(startupSrc, /computeBoundedCanvasSize/);
  assert.match(startupSrc, /createFramePacingGuard/);
  assert.match(startupSrc, /warmupLeft/);
  assert.match(startupSrc, /prefers-reduced-motion/);
  assert.match(startupSrc, /var\(--gk-z-stage/);
  assert.doesNotMatch(startupSrc, /rawSec\s*-\s*lastSec\s*>\s*0\.055/);
  assert.doesNotMatch(startupSrc, /z-index:\s*(?:99999|2147483646|2147483647)\b/);
  assert.doesNotMatch(startupSrc, /backdrop-filter\s*:/);
  assert.doesNotMatch(startupSrc, /filter:\s*(?:blur|drop-shadow)\(/);
  // drawOpticalStar 主渲染路径严禁每帧新建 Radial/LinearGradient，必须改用预烘焙离屏 Sprite drawImage
  const drawStarStart = startupSrc.indexOf('const drawOpticalStar =');
  const drawStarEnd = startupSrc.indexOf('const BG_ALPHA_LEVELS =', drawStarStart);
  assert.ok(drawStarStart > 0 && drawStarEnd > drawStarStart);
  const drawStarBlock = startupSrc.slice(drawStarStart, drawStarEnd);
  assert.doesNotMatch(drawStarBlock, /createRadialGradient|createLinearGradient/);
  assert.match(drawStarBlock, /drawImage\(/);

  const liquidSrc = readRepoFile('src/cdp/light-crystal-labs/card-liquid.mjs');
  const depthSrc = readRepoFile('src/cdp/light-crystal-labs/card-depth.mjs');
  const prismSrc = readRepoFile('src/cdp/light-crystal-labs/card-prism.mjs');

  assert.match(liquidSrc, /M\.min\(0\.05,/);
  assert.match(depthSrc, /M\.min\(50,/);
  assert.match(prismSrc, /M\.min\(50,/);
  assert.doesNotMatch(depthSrc, /rps\.splice\(/);

  const stripComments = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  for (const [name, src] of [['card-liquid', liquidSrc], ['card-depth', depthSrc], ['card-prism', prismSrc]]) {
    assert.doesNotMatch(stripComments(src), /:has\(/, `${name} must not introduce :has()`);
  }
});

test('source regression gate: gemineko-theme.css enforces narrow sidecar overflow protection, breakpoints, crisp utility, and overlay redlines', () => {
  const css = readRepoFile('src/theme/gemineko-theme.css');
  assert.match(css, /overflow-x:\s*clip/);
  assert.match(css, /max-width:\s*100%/);
  assert.match(css, /\.gk-pixel-crisp/);
  assert.match(css, /image-rendering:\s*pixelated/);
  assert.match(css, /@media\s*\(max-width:\s*768px\)/);
  assert.match(css, /@media\s*\(max-width:\s*420px\)/);
  assert.match(css, /16px/);
  assert.doesNotMatch(css, /z-index:\s*99999\b/);
  assert.doesNotMatch(css, /transition:\s*all\b/);
});
