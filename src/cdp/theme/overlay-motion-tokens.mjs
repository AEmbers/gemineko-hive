/**
 * @file Gemineko Hive 统一浮层层级（Overlay Z-Index）与动效（Motion）Token 底座
 * 集中管理全仓宿主浮层层级梯度、动效时长与缓动曲线、通用浮层边界定位纯函数、
 * 可暂停定时器（Toast pauseOnHover）以及可内联宿主脚本的零依赖辅助代码片段。
 */

/**
 * 统一浮层层级 Token（严格单调递增：drawer < popover < tooltip < toast < modal < stage）。
 */
export const OVERLAY_Z_TOKENS = Object.freeze({
  drawer: 2147483600,
  popover: 2147483610,
  tooltip: 2147483620,
  toast: 2147483635,
  modal: 2147483640,
  stage: 2147483645,
});

/**
 * 统一动效时长、缓动曲线与交互延时 Token。
 */
export const MOTION_TOKENS = Object.freeze({
  durFast: '160ms',
  durBase: '220ms',
  durSlow: '280ms',
  easeOut: 'cubic-bezier(0.22, 1, 0.36, 1)',
  easeSpring: 'cubic-bezier(0.34, 1.35, 0.64, 1)',
  staggerStep: '40ms',
  tooltipOpenDelayMs: 260,
  toastDurationMs: 3400,
});

/**
 * 生成统一浮层与动效 CSS Token、Grid Collapse、Stagger 交错入场及 prefers-reduced-motion 降级样式。
 * @returns {string}
 */
export function buildOverlayMotionTokenCss() {
  return `/* === Gemineko Hive Overlay & Motion Tokens === */
:root {
  --gk-z-drawer: ${OVERLAY_Z_TOKENS.drawer};
  --gk-z-popover: ${OVERLAY_Z_TOKENS.popover};
  --gk-z-tooltip: ${OVERLAY_Z_TOKENS.tooltip};
  --gk-z-toast: ${OVERLAY_Z_TOKENS.toast};
  --gk-z-modal: ${OVERLAY_Z_TOKENS.modal};
  --gk-z-stage: ${OVERLAY_Z_TOKENS.stage};
  --gk-dur-fast: ${MOTION_TOKENS.durFast};
  --gk-dur-base: ${MOTION_TOKENS.durBase};
  --gk-dur-slow: ${MOTION_TOKENS.durSlow};
  --gk-ease-out: ${MOTION_TOKENS.easeOut};
  --gk-ease-spring: ${MOTION_TOKENS.easeSpring};
  --gk-stagger-step: ${MOTION_TOKENS.staggerStep};
}
.gk-collapse {
  display: grid;
  grid-template-rows: 0fr;
  opacity: 0;
  transition: grid-template-rows 250ms var(--gk-ease-out, ${MOTION_TOKENS.easeOut}), opacity var(--gk-dur-base, ${MOTION_TOKENS.durBase}) var(--gk-ease-out, ${MOTION_TOKENS.easeOut});
}
.gk-collapse.is-open,
.gk-collapse[data-open="true"] {
  grid-template-rows: 1fr;
  opacity: 1;
}
.gk-collapse > * {
  overflow: hidden;
  min-height: 0;
}
@keyframes gkStaggerIn {
  from {
    opacity: 0;
    transform: translateY(8px) scale(0.97);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}
.gk-stagger-item {
  animation: gkStaggerIn var(--gk-dur-base, ${MOTION_TOKENS.durBase}) var(--gk-ease-out, ${MOTION_TOKENS.easeOut}) both;
  animation-delay: calc(min(var(--gk-stagger-i, 0), 7) * var(--gk-stagger-step, ${MOTION_TOKENS.staggerStep}));
}
@media (prefers-reduced-motion: reduce) {
  :root {
    --gk-dur-fast: 1ms;
    --gk-dur-base: 1ms;
    --gk-dur-slow: 1ms;
    --gk-stagger-step: 0ms;
  }
  .gk-collapse {
    transition: none !important;
  }
  .gk-stagger-item {
    animation: none !important;
    opacity: 1 !important;
    transform: none !important;
  }
}`;
}

/**
 * 纯函数：计算浮层相对锚点的视口安全坐标，支持越界自动翻转（flip）与贴边平移（shift）。
 * @param {object} params
 * @param {{ left?: number, top?: number, right?: number, bottom?: number, width?: number, height?: number }} params.anchorRect
 * @param {{ width?: number, height?: number }} params.floatingRect
 * @param {{ width?: number, height?: number }} params.viewport
 * @param {'top'|'bottom'|'left'|'right'} [params.preferredPlacement='top']
 * @param {number} [params.offset=8]
 * @param {number} [params.padding=10]
 * @returns {{ left: number, top: number, placement: 'top'|'bottom'|'left'|'right' }}
 */
export function computeFloatingPosition({
  anchorRect,
  floatingRect,
  viewport,
  preferredPlacement = 'top',
  offset = 8,
  padding = 10,
} = {}) {
  const num = (v, fallback = 0) => {
    const n = Number(v);
    return Number.isFinite(n) ? n : fallback;
  };
  const clamp = (val, min, max) => (max < min ? min : Math.max(min, Math.min(max, val)));

  const ar = anchorRect && typeof anchorRect === 'object' ? anchorRect : {};
  const fr = floatingRect && typeof floatingRect === 'object' ? floatingRect : {};
  const vp = viewport && typeof viewport === 'object' ? viewport : {};

  const aLeft = num(ar.left, 0);
  const aTop = num(ar.top, 0);
  const aWidth = ar.width !== undefined ? num(ar.width, 0) : Math.max(0, num(ar.right, aLeft) - aLeft);
  const aHeight = ar.height !== undefined ? num(ar.height, 0) : Math.max(0, num(ar.bottom, aTop) - aTop);
  const aRight = ar.right !== undefined ? num(ar.right, aLeft + aWidth) : aLeft + aWidth;
  const aBottom = ar.bottom !== undefined ? num(ar.bottom, aTop + aHeight) : aTop + aHeight;

  const fWidth = Math.max(0, num(fr.width, 0));
  const fHeight = Math.max(0, num(fr.height, 0));
  const vpWidth = Math.max(0, num(vp.width, 1280));
  const vpHeight = Math.max(0, num(vp.height, 800));
  const gap = num(offset, 8);
  const pad = Math.max(0, num(padding, 10));

  const validPlacements = new Set(['top', 'bottom', 'left', 'right']);
  let placement = validPlacements.has(preferredPlacement) ? preferredPlacement : 'top';

  if (placement === 'top' || placement === 'bottom') {
    const topY = aTop - fHeight - gap;
    const bottomY = aBottom + gap;
    const fitsTop = topY >= pad;
    const fitsBottom = bottomY + fHeight <= vpHeight - pad;

    if (placement === 'top' && !fitsTop) {
      if (fitsBottom || (vpHeight - pad - aBottom) > (aTop - pad)) {
        placement = 'bottom';
      }
    } else if (placement === 'bottom' && !fitsBottom) {
      if (fitsTop || (aTop - pad) > (vpHeight - pad - aBottom)) {
        placement = 'top';
      }
    }

    const rawLeft = aLeft + aWidth / 2 - fWidth / 2;
    const rawTop = placement === 'top' ? topY : bottomY;
    return {
      left: Math.round(clamp(rawLeft, pad, vpWidth - fWidth - pad)),
      top: Math.round(clamp(rawTop, pad, vpHeight - fHeight - pad)),
      placement,
    };
  }

  const leftX = aLeft - fWidth - gap;
  const rightX = aRight + gap;
  const fitsLeft = leftX >= pad;
  const fitsRight = rightX + fWidth <= vpWidth - pad;

  if (placement === 'left' && !fitsLeft) {
    if (fitsRight || (vpWidth - pad - aRight) > (aLeft - pad)) {
      placement = 'right';
    }
  } else if (placement === 'right' && !fitsRight) {
    if (fitsLeft || (aLeft - pad) > (vpWidth - pad - aRight)) {
      placement = 'left';
    }
  }

  const rawLeft = placement === 'left' ? leftX : rightX;
  const rawTop = aTop + aHeight / 2 - fHeight / 2;
  return {
    left: Math.round(clamp(rawLeft, pad, vpWidth - fWidth - pad)),
    top: Math.round(clamp(rawTop, pad, vpHeight - fHeight - pad)),
    placement,
  };
}

/**
 * 创建支持暂停与恢复剩余时长的定时器（适用于 Toast pauseOnHover，防重复触发与泄漏）。
 * @param {() => void} callback
 * @param {number} delayMs
 * @returns {{ start: () => boolean, pause: () => void, resume: () => boolean, cancel: () => void, remaining: () => number }}
 */
export function createPausableTimer(callback, delayMs) {
  const initialDelay = Math.max(0, Number.isFinite(Number(delayMs)) ? Number(delayMs) : 0);
  let remainingMs = initialDelay;
  let timerId = null;
  let startedAt = 0;
  let running = false;
  let finished = false;
  let cancelled = false;

  function start() {
    if (running || finished || cancelled) return false;
    running = true;
    startedAt = Date.now();
    const waitMs = Math.max(0, remainingMs);
    timerId = setTimeout(() => {
      timerId = null;
      running = false;
      remainingMs = 0;
      if (finished || cancelled) return;
      finished = true;
      if (typeof callback === 'function') {
        callback();
      }
    }, waitMs);
    return true;
  }

  function pause() {
    if (!running || finished || cancelled) return;
    if (timerId !== null) {
      clearTimeout(timerId);
      timerId = null;
    }
    const elapsed = Math.max(0, Date.now() - startedAt);
    remainingMs = Math.max(0, remainingMs - elapsed);
    running = false;
  }

  function resume() {
    return start();
  }

  function cancel() {
    cancelled = true;
    running = false;
    remainingMs = 0;
    if (timerId !== null) {
      clearTimeout(timerId);
      timerId = null;
    }
  }

  function remaining() {
    if (finished || cancelled) return 0;
    if (running) {
      return Math.max(0, remainingMs - Math.max(0, Date.now() - startedAt));
    }
    return Math.max(0, remainingMs);
  }

  return { start, pause, resume, cancel, remaining };
}

/**
 * 返回可直接内联至宿主浏览器脚本的零依赖浮层辅助代码片段
 * （包含 removeWithExitAnimation、createPausableTimer、computeFloatingPosition）。
 * @returns {string}
 */
export function buildHostOverlayHelpersSnippet() {
  return `  function createGkOverlayHelpers() {
    const computeFloatingPosition = ${computeFloatingPosition.toString()};
    const createPausableTimer = ${createPausableTimer.toString()};

    function isReducedMotionPreferred() {
      try {
        if (typeof document !== 'undefined' && document.documentElement?.getAttribute('data-gk-motion') === 'off') {
          return true;
        }
        return Boolean(typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
      } catch {
        return false;
      }
    }

    function removeWithExitAnimation(el, opts = {}) {
      if (!el || !el.isConnected) return;
      if (el.dataset && el.dataset.gkExiting === '1') return;
      if (el.dataset) el.dataset.gkExiting = '1';
      try { el.style.pointerEvents = 'none'; } catch {}

      const finish = () => {
        if (fallbackTimer) {
          clearTimeout(fallbackTimer);
          fallbackTimer = null;
        }
        try {
          if (el.isConnected) el.remove();
        } catch {}
        if (typeof opts.onDone === 'function') {
          try { opts.onDone(); } catch {}
        }
      };

      let fallbackTimer = null;
      const duration = Math.max(0, Number.isFinite(Number(opts.duration)) ? Number(opts.duration) : 200);
      const easing = typeof opts.easing === 'string' && opts.easing ? opts.easing : '${MOTION_TOKENS.easeOut}';
      const keyframes = Array.isArray(opts.keyframes) && opts.keyframes.length >= 2
        ? opts.keyframes
        : [
            { opacity: 1, transform: 'scale(1)' },
            { opacity: 0, transform: 'scale(0.95)' },
          ];

      if (duration === 0 || isReducedMotionPreferred() || typeof el.animate !== 'function') {
        finish();
        return;
      }

      try {
        const anim = el.animate(keyframes, { duration, easing, fill: 'forwards' });
        let settled = false;
        const doneOnce = () => {
          if (settled) return;
          settled = true;
          finish();
        };
        anim.onfinish = doneOnce;
        anim.oncancel = doneOnce;
        fallbackTimer = setTimeout(doneOnce, duration + 100);
      } catch {
        finish();
      }
    }

    return {
      OVERLAY_Z_TOKENS: ${JSON.stringify(OVERLAY_Z_TOKENS)},
      MOTION_TOKENS: ${JSON.stringify(MOTION_TOKENS)},
      computeFloatingPosition,
      createPausableTimer,
      removeWithExitAnimation,
    };
  }`;
}
