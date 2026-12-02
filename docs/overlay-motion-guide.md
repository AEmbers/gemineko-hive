# Gemineko Hive 网页浮层分级与动效工程规范

> 适用范围：Gemineko Hive 宿主注入浮层（`src/cdp/`）、侧边栏主题商店与精细工坊（`src/theme/`）及观测台/模型选择器等交互组件。  
> 核心目标：以可控、克制、低重排与可访问性优先的原生方案，统一浮层层级、定位避让、焦点管理与动效节奏。

---

## 1. 五级浮层打扰分级矩阵

按对用户当前阅读与操作流的打扰程度，将浮层划分为 5 个语义等级，层级数值统一映射到 `--gk-z-*` Token，禁止各模块自行递增硬编码数值。

| 等级 | 浮层类型 | 打扰权重 | 语义 Token | 典型适用场景 | 关键工程参数与约束 |
| :--- | :--- | :---: | :--- | :--- | :--- |
| L1 | **Tooltip** | `20` | `--gk-z-tooltip` | 图标按钮说明、观测台指标解释、模型标签提示 | `openDelay: 250~300ms`（仓库默认 `260ms`）；移出立即取消定时器；纯提示、不承载可点击控件；视口边界自动 `flip + shift` |
| L2 | **Toast** | `40` | `--gk-z-toast` | 彩蛋解锁提示、主题应用成功/失败通知、复制反馈 | 停留 `3~3.5s`（仓库默认 `3400ms`）；必须支持 `pauseOnHover`（悬停暂停、离开恢复剩余时间）；退场动画播完后再销毁 DOM |
| L3 | **Popover** | `60` | `--gk-z-popover` | 模型选择器菜单、推理档位调节面板、彩蛋气泡卡 | 基于锚点做 `flip + shift` 视口边界避让；支持点击外部区域或按 `Esc` 关闭；不锁定背景滚动 |
| L4 | **Drawer** | `80` | `--gk-z-drawer` | 主题工坊侧栏抽屉、观测台历史归档抽屉 | 必须设置 `overscroll-behavior: contain` 隔离内部滚动；需要保留上下文对照时优先选用 |
| L5 | **Modal** | `100` | `--gk-z-modal` | **仅用于高危不可逆确认**或必须先处理才能继续的操作 | 锁定底层背景滚动；必须支持 `Esc` 关闭、打开时 `trapFocus` 锁定焦点循环、关闭时 `restoreFocus` 还原焦点 |

> 补充说明：全屏彩蛋舞台或启动遮罩（如启动星穹动画、12 彩蛋全屏阅兵）归入 `--gk-z-stage`（高于 Modal），仅用于短暂的非表单视觉舞台，且必须提供跳过/关闭兜底与 `prefers-reduced-motion` 降级。

---

## 2. Modal vs Drawer 两条选型判据

在决定使用模态框（Modal）还是抽屉（Drawer）前，只需核对以下两条判据：

1. **是否需要对照原页面内容**：
   - 需要一边查看主聊天流、代码或画布状态，一边调节参数（例如实时调色、查看归档详情）→ 选 **Drawer**；
   - 属于高危不可逆操作（如删除本地配置、重置全部槽位）或无需参考底层内容即可完成的强确认 → 选 **Modal**。
2. **内容长度是否需要容器内滚动**：
   - 内容为多组表单、长列表、卡片商店或可折叠配置项，需要内部垂直滚动 → 选 **Drawer**，并强制配置 `overscroll-behavior: contain`；
   - 内容简短（一段确认文案 + 1~2 个动作按钮），一屏内可完整展示 → 选 **Modal**。

---

## 3. 五级动效词汇表与时长红线

| 动效类型 | 推荐参数与实现方式 | 适用场景 | 禁忌写法 |
| :--- | :--- | :--- | :--- |
| **Fade** | `opacity: 0 <-> 1`，搭配 `--gk-dur-fast` (`160ms`) | 遮罩背板、轻量状态文本切换 | 长时间慢速淡入导致响应迟钝感 |
| **Slide** | `transform: translate3d(x, y, 0)`，使用 `--gk-ease-out` | Drawer 侧滑、Toast 角落滑入 | 使用 `top` / `left` / `margin` 触发回流 |
| **Scale** | `transform: scale(0.95) -> scale(1)` 配合 `opacity: 0 -> 1` | Modal、Popover、工坊面板入退场 | **禁止从 `scale(0)` 放大到 `1`**（视觉跳变过重） |
| **Spring** | `cubic-bezier(0.34, 1.35, 0.64, 1)`（`--gk-ease-spring`） | 小徽章反馈、轻量气泡弹出 | 对大尺寸面板或整屏遮罩使用强回弹 |
| **Stagger** | 每项递增 `40~50ms`（默认 `--gk-stagger-step: 40ms`）并设置上限 | 主题卡片、控件商店列表首屏入场 | 超过 8~10 项仍无限累加延迟，拖慢列表可用时间 |

### 时长红线

- **常规交互严格控制在 `160~280ms`**：
  - 微交互 / Tooltip / Hover 反馈：`160ms`（`--gk-dur-fast`）
  - 常规弹窗 / Popover / 卡片入退场：`220ms`（`--gk-dur-base`）
  - 较大抽屉 / 面板展开：`250~280ms`（`--gk-dur-slow`）
- **硬性上限**：任何常规交互动效**绝不超过 `500ms`**，避免阻塞连续操作。

---

## 4. CSS vs 动画库 / Web Animations API 选型判据

Gemineko Hive 宿主注入与侧边栏坚持**零外部运行时依赖**，技术选型遵循以下两条判据：

1. **是否需要跟手拖拽或实时中断重算**：
   - 固定起点/终点的状态切换、悬停反馈、面板显隐、列表交错、手风琴折叠 → **优先使用纯 CSS Transition / Keyframes**（合成线程友好、开销最小）；
   - 需要跟随指针实时拖拽、依据释放速度动态接管物理惯性 → 才评估轻量 JS 物理插值或专用动画库。
2. **是否需要退场动画播完再移除 DOM**：
   - 节点常驻 DOM、仅通过类名或 `[hidden]`/`data-open` 切换显隐 → **纯 CSS** 即可；
   - 动态创建并在结束时销毁的节点（如 Toast、临时气泡）→ **使用原生 Web Animations API (`element.animate()`)**，等待 `anim.finished` 结算后再执行 `el.remove()`，同时提供不支持 `animate` 时的同步降级路径。

---

## 5. 六条工程避坑红线

1. **禁止无序 `z-index` 竞价**：严禁在组件内裸写 `99999` 或 `2147483647`，所有浮层必须引用 `--gk-z-*` 语义变量（允许写 `var(--gk-z-popover, 2147483610)` 兜底）。
2. **禁止裸写 `transition: all` 与布局重排过渡**：仅动画 `transform`、`opacity`（以及低频的 `background-color`、`border-color`、`box-shadow`）；进度条优先使用 `transform: scaleX(...)`，折叠展开优先使用 CSS Grid Collapse。
3. **禁止 Tooltip 无延迟闪烁与视口溢出**：悬停 Tooltip 必须配备 `250~300ms` 的 `openDelay`，鼠标离开立即清理定时器，并使用 `computeFloatingPosition` 执行边界 `flip + shift`。
4. **禁止 Toast 不可悬停与切断退场**：自动消失的 Toast 必须支持 `pauseOnHover`（悬停暂停计时、离开恢复剩余时间），且不得直接调用 `el.remove()` 打断退场动画。
5. **禁止滚动穿透与焦点丢失**：Drawer 与可滚浮层必配 `overscroll-behavior: contain`；Modal 必配背景滚动锁定、`Esc` 关闭、`trapFocus` 与 `restoreFocus`。
6. **禁止遗漏 `prefers-reduced-motion` 降级**：所有新增 CSS 动效与 WAAPI 脚本必须响应 `@media (prefers-reduced-motion: reduce)`，将过渡时长压缩至极短或直接跳过位移动画。

---

## 6. Gemineko Hive 统一 Token 表

由 [src/cdp/theme/overlay-motion-tokens.mjs](../src/cdp/theme/overlay-motion-tokens.mjs) 统一导出并注入 `:root`：

### 6.1 层级 Token（`OVERLAY_Z_TOKENS`）

| CSS 变量 | JS 字段 | 默认值 | 对应浮层 |
| :--- | :--- | :---: | :--- |
| `--gk-z-drawer` | `drawer` | `2147483600` | 侧边抽屉 / 归档面板 |
| `--gk-z-popover` | `popover` | `2147483610` | 气泡菜单 / 模型选择器 / 档位仪 |
| `--gk-z-tooltip` | `tooltip` | `2147483620` | 悬停提示 Tooltip |
| `--gk-z-toast` | `toast` | `2147483635` | 异步解锁 / 状态通知 Toast |
| `--gk-z-modal` | `modal` | `2147483640` | 强阻断确认框 / 全屏工坊遮罩 |
| `--gk-z-stage` | `stage` | `2147483645` | 全屏视觉舞台（如启动/彩蛋阅兵） |

### 6.2 动效 Token（`MOTION_TOKENS`）

| CSS 变量 / 配置 | JS 字段 | 默认值 | 用途说明 |
| :--- | :--- | :---: | :--- |
| `--gk-dur-fast` | `durFast` | `160ms` | 微反馈、Tooltip 显隐、按钮态切换 |
| `--gk-dur-base` | `durBase` | `220ms` | 常规 Popover / Modal / 面板入退场 |
| `--gk-dur-slow` | `durSlow` | `280ms` | 较大型 Drawer 展开或面板切换 |
| `--gk-ease-out` | `easeOut` | `cubic-bezier(0.22, 1, 0.36, 1)` | 默认减速缓动曲线 |
| `--gk-ease-spring` | `easeSpring` | `cubic-bezier(0.34, 1.35, 0.64, 1)` | 轻回弹曲线（限小组件与气泡） |
| `--gk-stagger-step` | `staggerStep` | `40ms` | 列表交错递进步长（建议第 8 项封顶） |
| — | `tooltipOpenDelayMs` | `260` | Tooltip 默认悬停开启延迟（ms） |
| — | `toastDurationMs` | `3400` | Toast 默认停留时长（ms） |

---

## 7. 可复用原生代码范例

### 7.1 CSS Grid Collapse（无 `height: auto` 测量折叠）

```css
.gk-collapse {
  display: grid;
  grid-template-rows: 0fr;
  opacity: 0;
  transition:
    grid-template-rows 250ms var(--gk-ease-out, cubic-bezier(0.22, 1, 0.36, 1)),
    opacity var(--gk-dur-fast, 160ms) ease;
}

.gk-collapse[data-open="true"],
.gk-collapse.is-open {
  grid-template-rows: 1fr;
  opacity: 1;
}

.gk-collapse > .gk-collapse-inner {
  overflow: hidden;
  min-height: 0;
}
```

### 7.2 Web Animations API 退场再销毁 DOM

```js
export async function removeWithExitAnimation(el, options = {}) {
  if (!el || !el.parentNode) return;
  const reduced = typeof window !== 'undefined'
    && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const duration = Number(options.duration) || 200;

  if (reduced || typeof el.animate !== 'function') {
    el.remove();
    return;
  }

  try {
    const anim = el.animate(
      [
        { opacity: 1, transform: 'translate3d(0, 0, 0) scale(1)' },
        { opacity: 0, transform: 'translate3d(0, 6px, 0) scale(0.95)' },
      ],
      {
        duration,
        easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
        fill: 'forwards',
      }
    );
    await anim.finished;
  } catch {
    // 动画被中断或环境不支持时直接兜底清理
  } finally {
    if (el.parentNode) el.remove();
  }
}
```

### 7.3 Modal 焦点闭环（`Esc` + `trapFocus` + `restoreFocus`）

```js
export function createModalFocusController(dialogEl, onClose) {
  let prevFocused = null;

  function getFocusableElements() {
    if (!dialogEl) return [];
    const selector = [
      'a[href]',
      'button:not([disabled])',
      'input:not([disabled])',
      'select:not([disabled])',
      'textarea:not([disabled])',
      '[tabindex]:not([tabindex="-1"])',
    ].join(',');
    return Array.from(dialogEl.querySelectorAll(selector))
      .filter((node) => node.offsetParent !== null || node === document.activeElement);
  }

  function handleKeydown(event) {
    if (event.key === 'Escape') {
      event.preventDefault();
      onClose?.();
      return;
    }
    if (event.key !== 'Tab') return;
    const focusables = getFocusableElements();
    if (!focusables.length) {
      event.preventDefault();
      return;
    }
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  return {
    trapFocus() {
      prevFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      dialogEl?.addEventListener('keydown', handleKeydown);
      const focusables = getFocusableElements();
      (focusables[0] || dialogEl)?.focus?.();
    },
    restoreFocus() {
      dialogEl?.removeEventListener('keydown', handleKeydown);
      if (prevFocused && typeof prevFocused.focus === 'function' && prevFocused.isConnected) {
        prevFocused.focus();
      }
      prevFocused = null;
    },
  };
}
```

### 7.4 `prefers-reduced-motion` 统一降级规则

```css
@media (prefers-reduced-motion: reduce) {
  .gk-collapse,
  .gk-stagger-item,
  [data-gk-overlay] {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    transition-delay: 0.01ms !important;
  }
}
```
