import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  MOTION_TOKENS,
  OVERLAY_Z_TOKENS,
  buildOverlayMotionTokenCss,
  computeFloatingPosition,
  createPausableTimer,
} from '../src/cdp/theme/overlay-motion-tokens.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');

function readRepoFile(relPath) {
  return fs.readFileSync(path.join(REPO_ROOT, relPath), 'utf8');
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// ============================================================================
// A. 单元测试：overlay-motion-tokens.mjs 契约校验
// ============================================================================

test('OVERLAY_Z_TOKENS strictly increases across drawer < popover < tooltip < toast < modal < stage', () => {
  const order = ['drawer', 'popover', 'tooltip', 'toast', 'modal', 'stage'];
  for (const key of order) {
    assert.equal(Number.isInteger(OVERLAY_Z_TOKENS[key]), true, `${key} should be an integer`);
    assert.ok(OVERLAY_Z_TOKENS[key] > 0, `${key} should be positive`);
  }
  for (let i = 1; i < order.length; i += 1) {
    const prev = order[i - 1];
    const curr = order[i];
    assert.ok(
      OVERLAY_Z_TOKENS[prev] < OVERLAY_Z_TOKENS[curr],
      `Expected ${prev} (${OVERLAY_Z_TOKENS[prev]}) < ${curr} (${OVERLAY_Z_TOKENS[curr]})`,
    );
  }
});

test('MOTION_TOKENS exposes required timing, easing, stagger, tooltip and toast defaults within bounds', () => {
  const requiredKeys = [
    'durFast',
    'durBase',
    'durSlow',
    'easeOut',
    'easeSpring',
    'staggerStep',
    'tooltipOpenDelayMs',
    'toastDurationMs',
  ];
  for (const key of requiredKeys) {
    assert.ok(key in MOTION_TOKENS, `Missing MOTION_TOKENS.${key}`);
    assert.ok(MOTION_TOKENS[key] !== undefined && MOTION_TOKENS[key] !== '', `Empty MOTION_TOKENS.${key}`);
  }

  const durFastMs = Number.parseFloat(MOTION_TOKENS.durFast);
  const durBaseMs = Number.parseFloat(MOTION_TOKENS.durBase);
  const durSlowMs = Number.parseFloat(MOTION_TOKENS.durSlow);
  assert.ok(durFastMs >= 160 && durFastMs <= 280, `durFast (${durFastMs}ms) should be in 160~280ms`);
  assert.ok(durBaseMs >= durFastMs && durBaseMs <= 280, `durBase (${durBaseMs}ms) should be in 160~280ms`);
  assert.ok(durSlowMs >= durBaseMs && durSlowMs <= 500, `durSlow (${durSlowMs}ms) should not exceed 500ms`);
  assert.ok(
    MOTION_TOKENS.tooltipOpenDelayMs >= 250 && MOTION_TOKENS.tooltipOpenDelayMs <= 300,
    `tooltipOpenDelayMs (${MOTION_TOKENS.tooltipOpenDelayMs}) should be in 250~300ms`,
  );
  assert.ok(
    MOTION_TOKENS.toastDurationMs >= 3000 && MOTION_TOKENS.toastDurationMs <= 3500,
    `toastDurationMs (${MOTION_TOKENS.toastDurationMs}) should be in 3000~3500ms`,
  );
});

test('buildOverlayMotionTokenCss emits semantic tokens, grid collapse and prefers-reduced-motion fallback', () => {
  const css = buildOverlayMotionTokenCss();
  assert.equal(typeof css, 'string');
  assert.ok(css.includes('--gk-z-drawer'), 'missing --gk-z-drawer');
  assert.ok(css.includes('--gk-z-popover'), 'missing --gk-z-popover');
  assert.ok(css.includes('--gk-z-tooltip'), 'missing --gk-z-tooltip');
  assert.ok(css.includes('--gk-z-toast'), 'missing --gk-z-toast');
  assert.ok(css.includes('--gk-z-modal'), 'missing --gk-z-modal');
  assert.ok(css.includes('--gk-z-stage'), 'missing --gk-z-stage');
  assert.ok(css.includes('--gk-dur-fast'), 'missing --gk-dur-fast');
  assert.ok(css.includes('--gk-dur-base'), 'missing --gk-dur-base');
  assert.ok(css.includes('--gk-dur-slow'), 'missing --gk-dur-slow');
  assert.ok(css.includes('--gk-ease-out'), 'missing --gk-ease-out');
  assert.ok(css.includes('--gk-ease-spring'), 'missing --gk-ease-spring');
  assert.ok(css.includes('--gk-stagger-step'), 'missing --gk-stagger-step');
  assert.ok(css.includes('grid-template-rows'), 'missing grid-template-rows collapse rule');
  assert.ok(css.includes('prefers-reduced-motion'), 'missing prefers-reduced-motion media query');
});

test('computeFloatingPosition flips top->bottom near top edge and shifts inside right/left viewport bounds', () => {
  // 1. 贴顶自动 flip 到 bottom
  const flippedBottom = computeFloatingPosition({
    anchorRect: { left: 200, top: 12, width: 100, height: 32, right: 300, bottom: 44 },
    floatingRect: { width: 180, height: 60 },
    viewport: { width: 1000, height: 800 },
    preferredPlacement: 'top',
    offset: 8,
    padding: 10,
  });
  assert.equal(flippedBottom.placement, 'bottom');
  assert.ok(flippedBottom.top >= 44, `Expected top >= anchorRect.bottom (44), got ${flippedBottom.top}`);
  assert.ok(flippedBottom.top + 60 <= 800 - 10);

  // 2. 贴右边缘自动 shift 回视口内
  const shiftedLeft = computeFloatingPosition({
    anchorRect: { left: 740, top: 240, width: 50, height: 32, right: 790, bottom: 272 },
    floatingRect: { width: 180, height: 48 },
    viewport: { width: 800, height: 600 },
    preferredPlacement: 'top',
    offset: 8,
    padding: 10,
  });
  assert.equal(shiftedLeft.placement, 'top');
  assert.ok(shiftedLeft.left >= 10, `Expected left >= 10, got ${shiftedLeft.left}`);
  assert.ok(shiftedLeft.left + 180 <= 800 - 10, `Expected right <= 790, got ${shiftedLeft.left + 180}`);

  // 3. 贴左边缘自动 flip left->right
  const flippedRight = computeFloatingPosition({
    anchorRect: { left: 10, top: 200, width: 40, height: 32, right: 50, bottom: 232 },
    floatingRect: { width: 140, height: 44 },
    viewport: { width: 800, height: 600 },
    preferredPlacement: 'left',
    offset: 8,
    padding: 10,
  });
  assert.equal(flippedRight.placement, 'right');
  assert.ok(flippedRight.left >= 50, `Expected left >= anchorRect.right (50), got ${flippedRight.left}`);
});

test('createPausableTimer supports pause, resume, and cancel without duplicate triggers', async () => {
  // 1. pause & resume
  let fired = 0;
  const timer = createPausableTimer(() => {
    fired += 1;
  }, 60);
  timer.start();
  await sleep(20);
  timer.pause();
  assert.equal(fired, 0, 'timer must not fire before pause');
  const rem = timer.remaining();
  assert.ok(rem > 0 && rem <= 60, `remaining() should be in (0, 60], got ${rem}`);

  // 等待超过原始 60ms，暂停状态下绝不能触发
  await sleep(75);
  assert.equal(fired, 0, 'timer must stay paused without firing');

  timer.resume();
  await sleep(85);
  assert.equal(fired, 1, 'timer should fire once after resume');

  // 触发完成后重复 resume 不应二次触发
  timer.resume();
  await sleep(30);
  assert.equal(fired, 1, 'completed timer must not fire twice');

  // 2. cancel
  let cancelledFired = 0;
  const cancelledTimer = createPausableTimer(() => {
    cancelledFired += 1;
  }, 40);
  cancelledTimer.start();
  await sleep(15);
  cancelledTimer.cancel();
  await sleep(55);
  cancelledTimer.resume();
  await sleep(50);
  assert.equal(cancelledFired, 0, 'cancelled timer must never fire');
});

// ============================================================================
// B. 源码回归门禁测试
// ============================================================================

test('host-model-reasoning-runtime.mjs eliminates transition: all, uses --gk-z-popover and supports reduced motion', () => {
  const src = readRepoFile('src/cdp/host-model-reasoning-runtime.mjs');
  assert.equal(
    /transition\s*:\s*all\b/i.test(src),
    false,
    'host-model-reasoning-runtime.mjs must not contain transition: all',
  );
  assert.match(src, /--gk-z-popover/);
  assert.match(src, /prefers-reduced-motion/);
});

test('host-telemetry-deck-runtime.mjs enforces overscroll-behavior: contain and --gk-z-* tokens', () => {
  const parts = [readRepoFile('src/cdp/host-telemetry-deck-runtime.mjs')];
  const holoCssPath = path.join(REPO_ROOT, 'src/cdp/telemetry-holo/holo-optics-css.mjs');
  if (fs.existsSync(holoCssPath)) {
    parts.push(fs.readFileSync(holoCssPath, 'utf8'));
  }
  const src = parts.join('\n');
  assert.match(src, /overscroll-behavior\s*:\s*contain/i);
  assert.match(src, /--gk-z-(drawer|popover|tooltip)/);
});

test('host-easter-eggs-runtime.mjs supports Toast pauseOnHover and prefers-reduced-motion', () => {
  const src = readRepoFile('src/cdp/host-easter-eggs-runtime.mjs');
  assert.match(src, /(mouseenter|pointerenter|\bpause\b|pauseOnHover)/i);
  assert.match(src, /(mouseleave|pointerleave|\bresume\b)/i);
  assert.match(src, /prefers-reduced-motion/);
  assert.match(src, /--gk-z-/);
});

test('theme-workshop.js implements keyboard focus trap and focus restoration', () => {
  const src = readRepoFile('src/theme/theme-workshop.js');
  assert.match(src, /(restoreFocus|trapFocus|['"]Tab['"])/);
});

test('gemineko-theme.css declares --gk-z-* tokens and eliminates bare z-index: 99999', () => {
  const css = readRepoFile('src/theme/gemineko-theme.css');
  assert.match(css, /--gk-z-popover/);
  assert.equal(
    /z-index\s*:\s*99999\b/.test(css),
    false,
    'gemineko-theme.css must not contain bare z-index: 99999',
  );
});

test('docs/overlay-motion-guide.md and AGENTS.md section 3 exist without exaggerated marketing terms', () => {
  const guide = readRepoFile('docs/overlay-motion-guide.md');
  const agents = readRepoFile('AGENTS.md');

  assert.match(guide, /Tooltip/);
  assert.match(guide, /Toast/);
  assert.match(guide, /Popover/);
  assert.match(guide, /Drawer/);
  assert.match(guide, /Modal/);
  assert.match(guide, /--gk-z-modal/);
  assert.match(guide, /grid-template-rows/);
  assert.match(guide, /prefers-reduced-motion/);

  const sec3Start = agents.indexOf('## 3. 浮层交互与动效工程红线');
  assert.ok(sec3Start >= 0, 'AGENTS.md must contain section 3: ## 3. 浮层交互与动效工程红线');
  assert.match(agents.slice(sec3Start), /docs\/overlay-motion-guide\.md/);

  const forbiddenPatterns = [
    /(?:^|[^\d.])0ms\b/i,
    /绝对/,
    /零延迟/,
    /100%\s*无感/,
    /旗舰/,
    /高定/,
    /剧场级/,
    /高保真/,
    /全链路闭环/,
  ];
  const targets = [
    ['docs/overlay-motion-guide.md', guide],
    ['AGENTS.md (section 3)', agents.slice(sec3Start)],
  ];
  for (const [label, content] of targets) {
    for (const pattern of forbiddenPatterns) {
      assert.equal(
        pattern.test(content),
        false,
        `${label} must not contain forbidden exaggerated term matching ${pattern}`,
      );
    }
  }
});
