/**
 * @file Gemineko Hive Canvas 2D 渲染性能工具模块（零依赖 ESM）。
 * 统一提供 DPR 封顶（<=2）、帧步长 dt 钳位（<=0.05s）、Pixel Snap 整数对齐、
 * 定长对象池复用（避免热循环 GC 顿挫）以及可内联注入代码片段生成。
 */

export const MAX_CANVAS_DPR = 2;
export const MAX_FRAME_DT_SEC = 0.05;
export const MAX_STAGE_CANVAS_PIXELS = 1920 * 1080;
export const MIN_FRAME_INTERVAL_MS = 5.5;
export const FRAME_OVERLOAD_BUDGET_MS = 12;

/**
 * 将设备像素比限制在 [1, 2] 区间，异常值回退 1。
 * @param {number} [rawDpr=1]
 * @returns {number}
 */
export function clampCanvasDpr(rawDpr = 1) {
  const n = Number(rawDpr);
  if (!Number.isFinite(n) || n <= 0) return 1;
  if (n < 1) return 1;
  return n > MAX_CANVAS_DPR ? MAX_CANVAS_DPR : n;
}

/**
 * 将单帧时间差 dt（秒）限制在 [0, 0.05] 区间，防止切屏恢复瞬移与负值异常。
 * @param {number} dtSec
 * @returns {number}
 */
export function clampFrameDt(dtSec) {
  const n = Number(dtSec);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return n > MAX_FRAME_DT_SEC ? MAX_FRAME_DT_SEC : n;
}

/**
 * Pixel Snap 整数像素对齐，避免小数坐标导致像素发虚或亚像素抖动。
 * @param {number} coord
 * @returns {number}
 */
export function snapPixel(coord) {
  const n = Number(coord);
  if (!Number.isFinite(n)) return 0;
  const snapped = Math.round(n);
  return snapped === 0 ? 0 : snapped;
}

/**
 * 创建定长上限对象池，按需分配并在归还时重置复用，控制内存与 GC 顿挫。
 * @template T
 * @param {() => T} factory
 * @param {(obj: T) => void} [resetFn]
 * @param {number} [capacity=200]
 * @returns {{
 *   acquire: () => T,
 *   release: (obj: T) => boolean,
 *   size: () => number,
 *   activeCount: () => number,
 *   clear: () => void,
 * }}
 */
export function createObjectPool(factory, resetFn, capacity = 200) {
  if (typeof factory !== 'function') {
    throw new TypeError('createObjectPool requires a factory function');
  }
  const rawCap = Number(capacity);
  const maxCap = Number.isFinite(rawCap) ? Math.max(0, Math.floor(rawCap)) : 200;
  const free = [];
  const pooledSet = new Set();
  const activeSet = new Set();

  function acquire() {
    let obj;
    if (free.length > 0) {
      obj = free.pop();
      pooledSet.delete(obj);
    } else {
      obj = factory();
    }
    activeSet.add(obj);
    return obj;
  }

  function release(obj) {
    if (obj === null || obj === undefined) return false;
    const wasActive = activeSet.delete(obj);
    if (!wasActive && pooledSet.has(obj)) return false;
    if (typeof resetFn === 'function') {
      resetFn(obj);
    }
    if (free.length < maxCap && !pooledSet.has(obj)) {
      free.push(obj);
      pooledSet.add(obj);
    }
    return true;
  }

  function size() {
    return free.length;
  }

  function activeCount() {
    return activeSet.size;
  }

  function clear() {
    free.length = 0;
    pooledSet.clear();
    activeSet.clear();
  }

  return { acquire, release, size, activeCount, clear };
}

/**
 * 计算受面积/像素预算封顶的 Canvas 渲染缓冲尺寸，避免 4K+ 视口下全屏 2D Canvas 逐帧光栅化过载。
 * @param {number} logicalWidth - 逻辑视口宽度（CSS 像素）
 * @param {number} logicalHeight - 逻辑视口高度（CSS 像素）
 * @param {number} [rawDpr=1] - 原始 devicePixelRatio
 * @param {{ maxDpr?: number, maxPixels?: number }} [options={}]
 * @returns {{
 *   logicalWidth: number,
 *   logicalHeight: number,
 *   dpr: number,
 *   bufferWidth: number,
 *   bufferHeight: number,
 *   scaleX: number,
 *   scaleY: number,
 *   pixels: number,
 *   capped: boolean,
 * }}
 */
export function computeBoundedCanvasSize(logicalWidth, logicalHeight, rawDpr = 1, options = {}) {
  const rawW = Number(logicalWidth);
  const rawH = Number(logicalHeight);
  const w = Number.isFinite(rawW) && rawW > 0 ? Math.max(1, Math.round(rawW)) : 1;
  const h = Number.isFinite(rawH) && rawH > 0 ? Math.max(1, Math.round(rawH)) : 1;

  let dpr = clampCanvasDpr(rawDpr);
  const optMaxDpr = Number(options && options.maxDpr);
  if (Number.isFinite(optMaxDpr) && optMaxDpr >= 1) {
    dpr = Math.min(dpr, optMaxDpr);
  }

  const optMaxPixels = Number(options && options.maxPixels);
  const maxPixels = Number.isFinite(optMaxPixels) && optMaxPixels >= 1
    ? Math.floor(optMaxPixels)
    : MAX_STAGE_CANVAS_PIXELS;

  const logicalPixels = w * h;
  const targetPixels = logicalPixels * dpr * dpr;
  const capped = targetPixels > maxPixels;
  const effectiveDpr = capped ? Math.sqrt(maxPixels / logicalPixels) : dpr;

  let bufferWidth = Math.max(1, Math.floor(w * effectiveDpr));
  let bufferHeight = Math.max(1, Math.floor(h * effectiveDpr));
  if (bufferWidth * bufferHeight > maxPixels) {
    if (bufferWidth >= bufferHeight) {
      bufferWidth = Math.max(1, Math.floor(maxPixels / bufferHeight));
    } else {
      bufferHeight = Math.max(1, Math.floor(maxPixels / bufferWidth));
    }
  }

  return {
    logicalWidth: w,
    logicalHeight: h,
    dpr: effectiveDpr,
    bufferWidth,
    bufferHeight,
    scaleX: bufferWidth / w,
    scaleY: bufferHeight / h,
    pixels: bufferWidth * bufferHeight,
    capped,
  };
}

/**
 * 创建高刷屏（144Hz+ / 240Hz）帧步进与主线程过载退避护栏。
 * 常规 144Hz（~6.94ms）全速放行；当遇到 <5.5ms 高频空转或单帧绘制超时（>12ms）时自动退避一帧，
 * 为合成器、异步图像解码与跳过交互事件留出主线程喘息窗口。
 * @param {{ minIntervalMs?: number, overloadBudgetMs?: number, backoffMs?: number }} [options={}]
 * @returns {{
 *   shouldRender: (tsMs: number) => boolean,
 *   recordFrame: (tsMs: number, renderCostMs?: number) => void,
 *   reset: () => void,
 *   getState: () => { lastRenderTs: number | null, cooldownUntilTs: number },
 * }}
 */
export function createFramePacingGuard(options = {}) {
  const rawMinInterval = Number(options && options.minIntervalMs);
  const minIntervalMs = Number.isFinite(rawMinInterval) && rawMinInterval >= 0
    ? rawMinInterval
    : MIN_FRAME_INTERVAL_MS;

  const rawBudget = Number(options && options.overloadBudgetMs);
  const overloadBudgetMs = Number.isFinite(rawBudget) && rawBudget > 0
    ? rawBudget
    : FRAME_OVERLOAD_BUDGET_MS;

  const rawBackoff = Number(options && options.backoffMs);
  const backoffMs = Number.isFinite(rawBackoff) && rawBackoff >= 0 ? rawBackoff : 16;

  let lastRenderTs = null;
  let cooldownUntilTs = 0;

  function shouldRender(tsMs) {
    if (!Number.isFinite(tsMs)) return true;
    if (lastRenderTs === null) return true;
    if (tsMs < lastRenderTs) {
      lastRenderTs = null;
      cooldownUntilTs = 0;
      return true;
    }
    if (cooldownUntilTs > 0 && tsMs < cooldownUntilTs) {
      return false;
    }
    if (minIntervalMs > 0 && tsMs - lastRenderTs < minIntervalMs) {
      return false;
    }
    return true;
  }

  function recordFrame(tsMs, renderCostMs = 0) {
    const validTs = Number.isFinite(tsMs);
    if (validTs) {
      lastRenderTs = tsMs;
    }
    if (Number.isFinite(renderCostMs) && renderCostMs > overloadBudgetMs) {
      const baseTs = validTs ? tsMs : (lastRenderTs ?? 0);
      cooldownUntilTs = baseTs + Math.max(backoffMs, Math.min(28, renderCostMs * 1.35));
    } else {
      cooldownUntilTs = 0;
    }
  }

  function reset() {
    lastRenderTs = null;
    cooldownUntilTs = 0;
  }

  function getState() {
    return { lastRenderTs, cooldownUntilTs };
  }

  return { shouldRender, recordFrame, reset, getState };
}

/**
 * 构建可直接内联至宿主注入脚本的零依赖 Canvas 性能工具代码片段。
 * @returns {string}
 */
export function buildCanvasPerfHelpersSnippet() {
  return `  function createGkCanvasPerfHelpers() {
    const MAX_CANVAS_DPR = ${MAX_CANVAS_DPR};
    const MAX_FRAME_DT_SEC = ${MAX_FRAME_DT_SEC};
    const MAX_STAGE_CANVAS_PIXELS = ${MAX_STAGE_CANVAS_PIXELS};
    const MIN_FRAME_INTERVAL_MS = ${MIN_FRAME_INTERVAL_MS};
    const FRAME_OVERLOAD_BUDGET_MS = ${FRAME_OVERLOAD_BUDGET_MS};
    const clampCanvasDpr = ${clampCanvasDpr.toString()};
    const clampFrameDt = ${clampFrameDt.toString()};
    const snapPixel = ${snapPixel.toString()};
    const createObjectPool = ${createObjectPool.toString()};
    const computeBoundedCanvasSize = ${computeBoundedCanvasSize.toString()};
    const createFramePacingGuard = ${createFramePacingGuard.toString()};
    return {
      MAX_CANVAS_DPR,
      MAX_FRAME_DT_SEC,
      MAX_STAGE_CANVAS_PIXELS,
      MIN_FRAME_INTERVAL_MS,
      FRAME_OVERLOAD_BUDGET_MS,
      clampCanvasDpr,
      clampFrameDt,
      snapPixel,
      createObjectPool,
      computeBoundedCanvasSize,
      createFramePacingGuard,
    };
  }`;
}
