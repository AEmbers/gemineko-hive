/**
 * @file Gemineko Hive Canvas 2D 渲染性能工具模块（零依赖 ESM）。
 * 统一提供 DPR 封顶（<=2）、帧步长 dt 钳位（<=0.05s）、Pixel Snap 整数对齐、
 * 定长对象池复用（避免热循环 GC 顿挫）以及可内联注入代码片段生成。
 */

export const MAX_CANVAS_DPR = 2;
export const MAX_FRAME_DT_SEC = 0.05;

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
 * 构建可直接内联至宿主注入脚本的零依赖 Canvas 性能工具代码片段。
 * @returns {string}
 */
export function buildCanvasPerfHelpersSnippet() {
  return `  function createGkCanvasPerfHelpers() {
    const MAX_CANVAS_DPR = ${MAX_CANVAS_DPR};
    const MAX_FRAME_DT_SEC = ${MAX_FRAME_DT_SEC};
    const clampCanvasDpr = ${clampCanvasDpr.toString()};
    const clampFrameDt = ${clampFrameDt.toString()};
    const snapPixel = ${snapPixel.toString()};
    const createObjectPool = ${createObjectPool.toString()};
    return {
      MAX_CANVAS_DPR,
      MAX_FRAME_DT_SEC,
      clampCanvasDpr,
      clampFrameDt,
      snapPixel,
      createObjectPool,
    };
  }`;
}
