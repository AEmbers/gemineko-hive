/**
 * @file 立绘挂件自由拖动、双层磁吸、自动翻边与锚点编解码纯函数几何引擎
 * 纯逻辑零 DOM 依赖：可直接被 Node 单元测试 import，也可通过 buildHostDockGeometrySnippet()
 * 单源内联注入至 Antigravity 宿主渲染进程，避免双份重复实现。
 */

export const DOCK_DRAG_DEFAULTS = Object.freeze({
  dragThresholdPx: 6,
  gridSizePx: 16,
  guideSnapThresholdPx: 10,
  viewportPadX: 8,
  viewportPadY: 8,
  defaultTopMinPx: 40,
  safeGuideLeft: 16,
  safeGuideRight: 16,
  safeGuideTop: 48,
  safeGuideBottom: 16,
  composerInsetX: 12,
  composerTopGap: 2,
  composerAttachMarginY: 36,
  composerAttachGuideMarginY: 72,
  composerAttachMarginX: 48,
  flipHysteresisPx: 32,
  flipEdgeMarginPx: 24,
});

/**
 * 判断指针累计位移是否达到拖动触发阈值（默认 6px，小于阈值保留摸头与 5 连点彩蛋）。
 * @param {number} startX
 * @param {number} startY
 * @param {number} curX
 * @param {number} curY
 * @param {number} [thresholdPx=6]
 * @returns {boolean}
 */
export function hasExceededDragThreshold(startX, startY, curX, curY, thresholdPx = 6) {
  const th = Number.isFinite(Number(thresholdPx)) ? Math.max(0, Number(thresholdPx)) : 6;
  const dx = (Number(curX) || 0) - (Number(startX) || 0);
  const dy = (Number(curY) || 0) - (Number(startY) || 0);
  return Math.hypot(dx, dy) >= th;
}

/**
 * 清洗并校验 dock.position 持久化结构；默认态或非法输入统一归一化为 null，
 * 非默认态严格输出与全链路一致的显式 7 字段结构。
 * @param {any} raw
 * @returns {null | { anchor: 'composer'|'viewport', offsetX: number, offsetY: number, edgeX: 'left'|'right', edgeY: 'top'|'bottom', marginX: number, marginY: number }}
 */
export function normalizeDockPosition(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const anchor = raw.anchor === 'composer'
    ? 'composer'
    : (raw.anchor === 'viewport' ? 'viewport' : 'default');
  if (anchor === 'default') return null;

  const clampInt = (v, min, max, fallback) => {
    const n = Number(v);
    if (!Number.isFinite(n)) return fallback;
    const clamped = Math.min(max, Math.max(min, Math.round(n)));
    return clamped === 0 ? 0 : clamped;
  };

  return {
    anchor,
    offsetX: clampInt(raw.offsetX, -4000, 4000, 0),
    offsetY: clampInt(raw.offsetY, -4000, 4000, 0),
    edgeX: raw.edgeX === 'right' ? 'right' : 'left',
    edgeY: raw.edgeY === 'top' ? 'top' : 'bottom',
    marginX: clampInt(raw.marginX, 0, 4000, 0),
    marginY: clampInt(raw.marginY, 0, 4000, 0),
  };
}

/**
 * 将挂件左上角坐标安全夹紧在可见视口范围内，极小窗口下保证不丢失到负坐标或越界。
 * @param {number} left
 * @param {number} top
 * @param {{ width?: number, height?: number }} dockSize
 * @param {{ width?: number, height?: number }} viewport
 * @param {number | { x?: number, top?: number, bottom?: number }} [padding=8]
 * @returns {{ left: number, top: number }}
 */
export function clampDockToViewport(left, top, dockSize, viewport, padding = 8) {
  const vw = Math.max(1, Number(viewport?.width) || 1280);
  const vh = Math.max(1, Number(viewport?.height) || 800);
  const dw = Math.max(0, Number(dockSize?.width) || 0);
  const dh = Math.max(0, Number(dockSize?.height) || 0);

  const padX = typeof padding === 'object' && padding !== null
    ? Math.max(0, Number(padding.x ?? 8) || 0)
    : Math.max(0, Number(padding ?? 8) || 0);
  const padTop = typeof padding === 'object' && padding !== null
    ? Math.max(0, Number(padding.top ?? 8) || 0)
    : Math.max(0, Number(padding ?? 8) || 0);
  const padBottom = typeof padding === 'object' && padding !== null
    ? Math.max(0, Number(padding.bottom ?? 8) || 0)
    : Math.max(0, Number(padding ?? 8) || 0);

  const rawL = Number.isFinite(Number(left)) ? Number(left) : padX;
  const rawT = Number.isFinite(Number(top)) ? Number(top) : padTop;

  const minL = dw + padX * 2 >= vw ? 0 : padX;
  const maxL = dw + padX * 2 >= vw ? Math.max(0, vw - dw) : vw - dw - padX;
  const minT = dh + padTop + padBottom >= vh ? 0 : padTop;
  const maxT = dh + padTop + padBottom >= vh ? Math.max(0, vh - dh) : vh - dh - padBottom;

  return {
    left: Math.round(Math.min(maxL, Math.max(minL, rawL))),
    top: Math.round(Math.min(maxT, Math.max(minT, rawT))),
  };
}

/**
 * 将挂件左上角水平坐标严格约束在输入框 [cLeft, cRight - dockWidth] 区间内，
 * 避免缩窄分栏时越过输入框右边界漂浮进入右侧编辑区；当输入框本身窄于挂件时居中紧贴输入框。
 * @param {number} left
 * @param {number} dockWidth
 * @param {{ left: number, right?: number, width: number } | null} composerRect
 * @returns {number}
 */
export function clampDockXToComposer(left, dockWidth, composerRect) {
  const rawL = Math.round(Number(left) || 0);
  if (!composerRect || typeof composerRect !== 'object') return rawL;
  const cLeft = Number(composerRect.left) || 0;
  const cWidth = Number(composerRect.width) || 0;
  if (cWidth < 120) return rawL;
  const cRight = Number.isFinite(Number(composerRect.right)) ? Number(composerRect.right) : (cLeft + cWidth);
  const dw = Math.max(0, Number(dockWidth) || 0);
  const minCompL = Math.round(cLeft);
  const maxCompL = Math.round(cRight - dw);
  if (minCompL <= maxCompL) {
    return Math.min(maxCompL, Math.max(minCompL, rawL));
  }
  const centered = Math.round(cLeft + (cWidth - dw) / 2);
  return Math.min(minCompL, Math.max(maxCompL, centered));
}

/**
 * 生成第一优先级关键结构对齐参考线（输入框结构线 + 视口中线与安全边距）。
 * @param {object} params
 * @param {{ left: number, top: number, right?: number, bottom?: number, width: number, height: number } | null} [params.composerRect]
 * @param {{ width: number, height: number }} params.viewport
 * @param {{ width: number, height: number }} params.dockSize
 * @returns {{ x: Array<object>, y: Array<object> }}
 */
export function buildSnapGuides({ composerRect = null, viewport, dockSize } = {}) {
  const vw = Math.max(1, Number(viewport?.width) || 1280);
  const vh = Math.max(1, Number(viewport?.height) || 800);
  const dw = Math.max(0, Number(dockSize?.width) || 0);
  const dh = Math.max(0, Number(dockSize?.height) || 0);

  const xGuides = [];
  const yGuides = [];

  const hasComposer = Boolean(
    composerRect &&
    typeof composerRect === 'object' &&
    Number(composerRect.width) >= 120 &&
    Number(composerRect.height) >= 40
  );

  if (hasComposer) {
    const cLeft = Number(composerRect.left) || 0;
    const cTop = Number(composerRect.top) || 0;
    const cWidth = Number(composerRect.width) || 0;
    const cRight = Number.isFinite(Number(composerRect.right)) ? Number(composerRect.right) : (cLeft + cWidth);

    const compLeftLine = Math.round(cLeft + DOCK_DRAG_DEFAULTS.composerInsetX);
    xGuides.push({
      id: 'composer-left',
      axis: 'x',
      linePos: compLeftLine,
      targetPos: compLeftLine,
      align: 'start',
      label: '输入栏左沿',
      scope: 'composer',
      priority: 30,
    });

    const compMidLine = Math.round(cLeft + cWidth / 2);
    xGuides.push({
      id: 'composer-center',
      axis: 'x',
      linePos: compMidLine,
      targetPos: Math.round(compMidLine - dw / 2),
      align: 'center',
      label: '输入栏居中',
      scope: 'composer',
      priority: 25,
    });

    const compRightLine = Math.round(cRight - DOCK_DRAG_DEFAULTS.composerInsetX);
    xGuides.push({
      id: 'composer-right',
      axis: 'x',
      linePos: compRightLine,
      targetPos: Math.round(compRightLine - dw),
      align: 'end',
      label: '输入栏右沿',
      scope: 'composer',
      priority: 30,
    });

    const compTopLine = Math.round(cTop - DOCK_DRAG_DEFAULTS.composerTopGap);
    yGuides.push({
      id: 'composer-top',
      axis: 'y',
      linePos: compTopLine,
      targetPos: Math.round(cTop - dh - DOCK_DRAG_DEFAULTS.composerTopGap),
      align: 'end',
      label: '输入栏上沿',
      scope: 'composer',
      priority: 30,
    });
  }

  const vpCenterX = Math.round(vw / 2);
  xGuides.push({
    id: 'viewport-center-x',
    axis: 'x',
    linePos: vpCenterX,
    targetPos: Math.round(vpCenterX - dw / 2),
    align: 'center',
    label: '水平居中',
    scope: 'viewport',
    priority: 20,
  });

  xGuides.push({
    id: 'viewport-safe-left',
    axis: 'x',
    linePos: DOCK_DRAG_DEFAULTS.safeGuideLeft,
    targetPos: DOCK_DRAG_DEFAULTS.safeGuideLeft,
    align: 'start',
    label: '左安全边距',
    scope: 'viewport',
    priority: 15,
  });

  const vpRightLine = Math.round(vw - DOCK_DRAG_DEFAULTS.safeGuideRight);
  xGuides.push({
    id: 'viewport-safe-right',
    axis: 'x',
    linePos: vpRightLine,
    targetPos: Math.round(vpRightLine - dw),
    align: 'end',
    label: '右安全边距',
    scope: 'viewport',
    priority: 15,
  });

  const vpCenterY = Math.round(vh / 2);
  yGuides.push({
    id: 'viewport-center-y',
    axis: 'y',
    linePos: vpCenterY,
    targetPos: Math.round(vpCenterY - dh / 2),
    align: 'center',
    label: '垂直居中',
    scope: 'viewport',
    priority: 20,
  });

  yGuides.push({
    id: 'viewport-safe-top',
    axis: 'y',
    linePos: DOCK_DRAG_DEFAULTS.safeGuideTop,
    targetPos: DOCK_DRAG_DEFAULTS.safeGuideTop,
    align: 'start',
    label: '上安全边距',
    scope: 'viewport',
    priority: 15,
  });

  const vpBottomLine = Math.round(vh - DOCK_DRAG_DEFAULTS.safeGuideBottom);
  yGuides.push({
    id: 'viewport-safe-bottom',
    axis: 'y',
    linePos: vpBottomLine,
    targetPos: Math.round(vpBottomLine - dh),
    align: 'end',
    label: '下安全边距',
    scope: 'viewport',
    priority: 15,
  });

  return { x: xGuides, y: yGuides };
}

/**
 * 双层磁吸定位纯函数：
 * - 按住 Alt：关闭全部磁吸（1px 自由微调）
 * - 第一优先级：命中关键结构参考线（距离 <= guideThreshold，默认 10px）强吸附
 * - 第二优先级：未命中结构线时回落至 gridSize（默认 16px）均匀网格吸附
 * @param {object} params
 * @returns {{ left: number, top: number, snappedX: object|null, snappedY: object|null, snapModeX: 'free'|'guide'|'grid', snapModeY: 'free'|'guide'|'grid', mode: 'free'|'guide'|'grid', activeGuides: Array<object> }}
 */
export function computeSnappedDockPosition({
  rawLeft,
  rawTop,
  dockSize,
  viewport,
  composerRect = null,
  altKey = false,
  gridSize = DOCK_DRAG_DEFAULTS.gridSizePx,
  guideThreshold = DOCK_DRAG_DEFAULTS.guideSnapThresholdPx,
  padding = DOCK_DRAG_DEFAULTS.viewportPadX,
} = {}) {
  const clampedRaw = clampDockToViewport(rawLeft, rawTop, dockSize, viewport, padding);

  if (altKey) {
    return {
      left: clampedRaw.left,
      top: clampedRaw.top,
      snappedX: null,
      snappedY: null,
      snapModeX: 'free',
      snapModeY: 'free',
      mode: 'free',
      activeGuides: [],
    };
  }

  const step = Math.max(1, Math.round(Number(gridSize) || DOCK_DRAG_DEFAULTS.gridSizePx));
  const threshold = Math.max(0, Number.isFinite(Number(guideThreshold)) ? Number(guideThreshold) : DOCK_DRAG_DEFAULTS.guideSnapThresholdPx);
  const guides = buildSnapGuides({ composerRect, viewport, dockSize });

  const pickBestGuide = (coord, list) => {
    let best = null;
    let bestDist = Infinity;
    for (let i = 0; i < list.length; i += 1) {
      const g = list[i];
      const dist = Math.abs(coord - g.targetPos);
      if (dist <= threshold) {
        if (dist < bestDist || (dist === bestDist && best && (g.priority || 0) > (best.priority || 0))) {
          best = g;
          bestDist = dist;
        }
      }
    }
    return best;
  };

  const snappedX = pickBestGuide(clampedRaw.left, guides.x);
  const snappedY = pickBestGuide(clampedRaw.top, guides.y);

  const candidateLeft = snappedX ? snappedX.targetPos : Math.round(clampedRaw.left / step) * step;
  const candidateTop = snappedY ? snappedY.targetPos : Math.round(clampedRaw.top / step) * step;
  const finalPos = clampDockToViewport(candidateLeft, candidateTop, dockSize, viewport, padding);

  const snapModeX = snappedX ? 'guide' : 'grid';
  const snapModeY = snappedY ? 'guide' : 'grid';
  const activeGuides = [];
  if (snappedX) activeGuides.push(snappedX);
  if (snappedY) activeGuides.push(snappedY);

  return {
    left: finalPos.left,
    top: finalPos.top,
    snappedX,
    snappedY,
    snapModeX,
    snapModeY,
    mode: activeGuides.length > 0 ? 'guide' : 'grid',
    activeGuides,
  };
}

/**
 * 靠右自动翻边判定（带迟滞死区，防止在中心线附近 1px 来回抖动）。
 * @param {object} params
 * @param {number} params.left
 * @param {number} params.dockWidth
 * @param {number} params.viewportWidth
 * @param {{ left: number, right?: number, width: number } | null} [params.composerRect]
 * @param {boolean} [params.currentIsRight=false]
 * @param {number} [params.hysteresisPx=32]
 * @param {number} [params.edgeMarginPx=24]
 * @returns {boolean}
 */
export function shouldDockFlipRight({
  left,
  dockWidth,
  viewportWidth,
  composerRect = null,
  currentIsRight = false,
  hysteresisPx = DOCK_DRAG_DEFAULTS.flipHysteresisPx,
  edgeMarginPx = DOCK_DRAG_DEFAULTS.flipEdgeMarginPx,
} = {}) {
  const vw = Math.max(1, Number(viewportWidth) || 1280);
  const dw = Math.max(0, Number(dockWidth) || 0);
  const l = Number(left) || 0;
  const rightEdge = l + dw;
  const centerX = l + dw / 2;
  const midX = vw / 2;
  const hyst = Math.max(0, Number.isFinite(Number(hysteresisPx)) ? Number(hysteresisPx) : DOCK_DRAG_DEFAULTS.flipHysteresisPx);
  const edge = Math.max(0, Number.isFinite(Number(edgeMarginPx)) ? Number(edgeMarginPx) : DOCK_DRAG_DEFAULTS.flipEdgeMarginPx);

  const nearViewportRight = rightEdge >= vw - edge;
  const nearViewportLeft = l <= edge && !nearViewportRight;

  let nearComposerRight = false;
  if (composerRect && Number(composerRect.width) >= 120) {
    const cLeft = Number(composerRect.left) || 0;
    const cRight = Number.isFinite(Number(composerRect.right)) ? Number(composerRect.right) : (cLeft + Number(composerRect.width));
    const composerRightLine = cRight - DOCK_DRAG_DEFAULTS.composerInsetX;
    if (Math.abs(rightEdge - composerRightLine) <= 14 && centerX > cLeft + Number(composerRect.width) * 0.55) {
      nearComposerRight = true;
    }
  }

  if (nearViewportRight || nearComposerRight) return true;
  if (nearViewportLeft) return false;

  if (!currentIsRight) {
    return centerX > midX + hyst;
  }
  return !(centerX < midX - hyst);
}

/**
 * 将落点像素坐标编码为可跨缩放持久化的智能锚定结构（composer 或 viewport 象限模式）。
 * @param {object} params
 * @returns {{ anchor: 'composer', offsetX: number, offsetY: number } | { anchor: 'viewport', edgeX: 'left'|'right', edgeY: 'top'|'bottom', marginX: number, marginY: number }}
 */
export function encodeDockPosition({
  left,
  top,
  dockSize,
  viewport,
  composerRect = null,
  snappedX = null,
  snappedY = null,
} = {}) {
  const vw = Math.max(1, Number(viewport?.width) || 1280);
  const vh = Math.max(1, Number(viewport?.height) || 800);
  const dw = Math.max(0, Number(dockSize?.width) || 0);
  const dh = Math.max(0, Number(dockSize?.height) || 0);
  const l = Math.round(Number(left) || 0);
  const t = Math.round(Number(top) || 0);

  const hasComposer = Boolean(
    composerRect &&
    typeof composerRect === 'object' &&
    Number(composerRect.width) >= 120 &&
    Number(composerRect.height) >= 40
  );

  if (hasComposer) {
    const cLeft = Number(composerRect.left) || 0;
    const cTop = Number(composerRect.top) || 0;
    const cWidth = Number(composerRect.width) || 0;
    const cHeight = Number(composerRect.height) || 0;
    const cRight = Number.isFinite(Number(composerRect.right)) ? Number(composerRect.right) : (cLeft + cWidth);
    const cBottom = Number.isFinite(Number(composerRect.bottom)) ? Number(composerRect.bottom) : (cTop + cHeight);
    const defaultDockTop = cTop - dh - DOCK_DRAG_DEFAULTS.composerTopGap;
    const dyFromDockLine = Math.abs(t - defaultDockTop);
    const horizontallyNearComposer = (
      l + dw >= cLeft - DOCK_DRAG_DEFAULTS.composerAttachMarginX &&
      l <= cRight + DOCK_DRAG_DEFAULTS.composerAttachMarginX
    );
    const verticallyNearComposer = (
      t >= defaultDockTop - DOCK_DRAG_DEFAULTS.composerAttachGuideMarginY &&
      t <= cBottom - Math.min(dh, 24) + 16
    );
    const snappedToComposer = snappedX?.scope === 'composer' || snappedY?.scope === 'composer';

    if (
      (snappedToComposer && dyFromDockLine <= DOCK_DRAG_DEFAULTS.composerAttachGuideMarginY) ||
      (horizontallyNearComposer && (dyFromDockLine <= DOCK_DRAG_DEFAULTS.composerAttachMarginY || verticallyNearComposer))
    ) {
      let edgeX = 'left';
      if (snappedX?.scope === 'composer' && snappedX?.align === 'end') {
        edgeX = 'right';
      } else if (snappedX?.scope === 'composer' && snappedX?.align === 'start') {
        edgeX = 'left';
      } else if (l + dw / 2 > cLeft + cWidth / 2) {
        edgeX = 'right';
      }
      const boundedL = cWidth >= dw ? clampDockXToComposer(l, dw, composerRect) : l;
      const ox = edgeX === 'right'
        ? Math.round((boundedL + dw) - cRight)
        : Math.round(boundedL - cLeft);
      const oy = Math.round(t - cTop);
      return {
        anchor: 'composer',
        offsetX: ox === 0 ? 0 : ox,
        offsetY: oy === 0 ? 0 : oy,
        edgeX,
        edgeY: 'bottom',
        marginX: 0,
        marginY: 0,
      };
    }
  }

  const centerX = l + dw / 2;
  const centerY = t + dh / 2;
  const edgeX = centerX >= vw / 2 ? 'right' : 'left';
  const edgeY = centerY >= vh / 2 ? 'bottom' : 'top';
  const rawMarginX = edgeX === 'right' ? (vw - (l + dw)) : l;
  const rawMarginY = edgeY === 'bottom' ? (vh - (t + dh)) : t;

  return {
    anchor: 'viewport',
    offsetX: 0,
    offsetY: 0,
    edgeX,
    edgeY,
    marginX: Math.max(8, Math.round(rawMarginX)),
    marginY: Math.max(8, Math.round(rawMarginY)),
  };
}

/**
 * 将持久化锚定配置解码为当前视口与输入框状态下的安全像素坐标。
 * @param {object} params
 * @returns {{ left: number, top: number, anchor: 'default'|'composer'|'viewport', isDefault: boolean } | null}
 */
export function decodeDockPosition({
  position = null,
  side = 'left',
  dockSize,
  viewport,
  composerRect = null,
  padding = DOCK_DRAG_DEFAULTS.viewportPadX,
} = {}) {
  const vw = Math.max(1, Number(viewport?.width) || 1280);
  const vh = Math.max(1, Number(viewport?.height) || 800);
  const dw = Math.max(0, Number(dockSize?.width) || 0);
  const dh = Math.max(0, Number(dockSize?.height) || 0);

  const hasComposer = Boolean(
    composerRect &&
    typeof composerRect === 'object' &&
    Number(composerRect.width) >= 120 &&
    Number(composerRect.height) >= 40
  );

  const pos = normalizeDockPosition(position);
  if (!pos) {
    if (!hasComposer) return null;
    const cLeft = Number(composerRect.left) || 0;
    const cTop = Number(composerRect.top) || 0;
    const cWidth = Number(composerRect.width) || 0;
    const cRight = Number.isFinite(Number(composerRect.right)) ? Number(composerRect.right) : (cLeft + cWidth);
    const rawLeft = side === 'right'
      ? Math.round(cRight - dw - DOCK_DRAG_DEFAULTS.composerInsetX)
      : Math.round(cLeft + DOCK_DRAG_DEFAULTS.composerInsetX);
    const boundedLeft = clampDockXToComposer(rawLeft, dw, composerRect);
    const rawTop = Math.max(DOCK_DRAG_DEFAULTS.defaultTopMinPx, Math.round(cTop - dh - DOCK_DRAG_DEFAULTS.composerTopGap));
    const effectivePadX = (cLeft >= padding && cRight <= vw - padding) ? padding : 0;
    const clamped = clampDockToViewport(
      boundedLeft,
      rawTop,
      { width: dw, height: dh },
      { width: vw, height: vh },
      { x: effectivePadX, top: padding, bottom: padding },
    );
    return {
      left: clamped.left,
      top: clamped.top,
      anchor: 'default',
      isDefault: true,
    };
  }

  if (pos.anchor === 'composer') {
    if (!hasComposer) return null;
    const cLeft = Number(composerRect.left) || 0;
    const cTop = Number(composerRect.top) || 0;
    const cWidth = Number(composerRect.width) || 0;
    const cRight = Number.isFinite(Number(composerRect.right)) ? Number(composerRect.right) : (cLeft + cWidth);
    const rawLeft = pos.edgeX === 'right'
      ? (cRight + pos.offsetX - dw)
      : (cLeft + pos.offsetX);
    const boundedLeft = clampDockXToComposer(rawLeft, dw, composerRect);
    const effectivePadX = (cLeft >= padding && cRight <= vw - padding) ? padding : 0;
    const clamped = clampDockToViewport(
      boundedLeft,
      cTop + pos.offsetY,
      { width: dw, height: dh },
      { width: vw, height: vh },
      { x: effectivePadX, top: padding, bottom: padding },
    );
    return {
      left: clamped.left,
      top: clamped.top,
      anchor: 'composer',
      isDefault: false,
    };
  }

  const rawLeft = pos.edgeX === 'right' ? (vw - dw - pos.marginX) : pos.marginX;
  const rawTop = pos.edgeY === 'bottom' ? (vh - dh - pos.marginY) : pos.marginY;
  const clamped = clampDockToViewport(rawLeft, rawTop, { width: dw, height: dh }, { width: vw, height: vh }, padding);
  return {
    left: clamped.left,
    top: clamped.top,
    anchor: 'viewport',
    isDefault: false,
  };
}

/**
 * 返回可直接内联至宿主浏览器脚本的零依赖几何引擎代码片段（单源导出，杜绝重复实现）。
 * @returns {string}
 */
export function buildHostDockGeometrySnippet() {
  return `  function createGkDockGeometry() {
    const DOCK_DRAG_DEFAULTS = ${JSON.stringify(DOCK_DRAG_DEFAULTS)};
    const hasExceededDragThreshold = ${hasExceededDragThreshold.toString()};
    const normalizeDockPosition = ${normalizeDockPosition.toString()};
    const clampDockToViewport = ${clampDockToViewport.toString()};
    const clampDockXToComposer = ${clampDockXToComposer.toString()};
    const buildSnapGuides = ${buildSnapGuides.toString()};
    const computeSnappedDockPosition = ${computeSnappedDockPosition.toString()};
    const shouldDockFlipRight = ${shouldDockFlipRight.toString()};
    const encodeDockPosition = ${encodeDockPosition.toString()};
    const decodeDockPosition = ${decodeDockPosition.toString()};

    return {
      DOCK_DRAG_DEFAULTS,
      hasExceededDragThreshold,
      normalizeDockPosition,
      clampDockToViewport,
      clampDockXToComposer,
      buildSnapGuides,
      computeSnappedDockPosition,
      shouldDockFlipRight,
      encodeDockPosition,
      decodeDockPosition,
    };
  }`;
}
