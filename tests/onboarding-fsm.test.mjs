import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import {
  ONBOARDING_DEFAULTS,
  ONBOARDING_STATES,
  createOnboardingFsm,
} from '../src/theme/onboarding-fsm.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');

function createMemoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem(key) {
      return map.has(key) ? map.get(key) : null;
    },
    setItem(key, value) {
      map.set(key, String(value));
    },
    removeItem(key) {
      map.delete(key);
    },
    _dump() {
      return Object.fromEntries(map.entries());
    },
  };
}

// ============================================================================
// A. 单元测试：onboarding-fsm.mjs 有限状态机契约校验
// ============================================================================

test('ONBOARDING_DEFAULTS exposes expected EP.11 non-intrusive onboarding constants', () => {
  assert.equal(ONBOARDING_DEFAULTS.storageKey, 'gemineko:workshop-onboarding-v1');
  assert.equal(ONBOARDING_DEFAULTS.spotlightDimAlpha, 0.7);
  assert.equal(ONBOARDING_DEFAULTS.contextualIdleMs, 5000);
  assert.equal(ONBOARDING_DEFAULTS.tooltipDelayMs, 300);
  assert.equal(ONBOARDING_DEFAULTS.maxHintWords, 8);
});

test('first-time start() enters SPOTLIGHT, steps via next(), and complete() persists done', () => {
  const storage = createMemoryStorage();
  const events = [];
  const fsm = createOnboardingFsm({
    storage,
    steps: [{ id: 'step-preset' }, { id: 'step-widgets' }],
  });
  const unsub = fsm.subscribe((snap) => events.push(snap.state));

  assert.equal(fsm.getState().state, ONBOARDING_STATES.IDLE);

  const s1 = fsm.start();
  assert.equal(s1.state, ONBOARDING_STATES.SPOTLIGHT);
  assert.equal(s1.spotlightVisible, true);
  assert.equal(s1.hintVisible, false);
  assert.equal(s1.stepIndex, 0);
  assert.equal(s1.currentStep?.id, 'step-preset');

  const s2 = fsm.next();
  assert.equal(s2.state, ONBOARDING_STATES.SPOTLIGHT);
  assert.equal(s2.stepIndex, 1);
  assert.equal(s2.currentStep?.id, 'step-widgets');

  const s3 = fsm.next();
  assert.equal(s3.state, ONBOARDING_STATES.DONE);
  assert.equal(s3.spotlightVisible, false);
  assert.equal(s3.hintVisible, false);
  assert.equal(storage.getItem(ONBOARDING_DEFAULTS.storageKey), 'done');

  unsub();
  assert.deepEqual(events, [
    ONBOARDING_STATES.SPOTLIGHT,
    ONBOARDING_STATES.SPOTLIGHT,
    ONBOARDING_STATES.DONE,
  ]);

  // 老用户再次打开时绝不重弹 Spotlight
  const returningFsm = createOnboardingFsm({ storage });
  const returningState = returningFsm.start();
  assert.equal(returningState.state, ONBOARDING_STATES.DONE);
  assert.equal(returningState.spotlightVisible, false);
});

test('skip() persists skipped immediately and subsequent start() never re-triggers', () => {
  const storage = createMemoryStorage();
  const fsm = createOnboardingFsm({ storage });

  fsm.start();
  assert.equal(fsm.getState().state, ONBOARDING_STATES.SPOTLIGHT);

  const skipped = fsm.skip();
  assert.equal(skipped.state, ONBOARDING_STATES.SKIPPED);
  assert.equal(skipped.spotlightVisible, false);
  assert.equal(skipped.hintVisible, false);
  assert.equal(storage.getItem(ONBOARDING_DEFAULTS.storageKey), 'skipped');

  // 已跳过后再次调用 start/triggerContextualHint 绝不骚扰
  assert.equal(fsm.start().state, ONBOARDING_STATES.SKIPPED);
  assert.equal(fsm.triggerContextualHint().state, ONBOARDING_STATES.SKIPPED);

  const nextSessionFsm = createOnboardingFsm({ storage });
  assert.equal(nextSessionFsm.start().state, ONBOARDING_STATES.SKIPPED);
  assert.equal(nextSessionFsm.getState().spotlightVisible, false);
});

test('triggerContextualHint() & dismissHint() respond only in allowed SPOTLIGHT state', () => {
  const storage = createMemoryStorage();
  const fsm = createOnboardingFsm({ storage });

  // IDLE 态不可触发 Contextual Hint
  assert.equal(fsm.triggerContextualHint().state, ONBOARDING_STATES.IDLE);

  fsm.start();
  assert.equal(fsm.getState().state, ONBOARDING_STATES.SPOTLIGHT);

  const hinted = fsm.triggerContextualHint();
  assert.equal(hinted.state, ONBOARDING_STATES.CONTEXTUAL_HINT);
  assert.equal(hinted.spotlightVisible, true);
  assert.equal(hinted.hintVisible, true);

  // 操作/滚动/超时后自动平滑消除轻提醒
  const dismissed = fsm.dismissHint();
  assert.equal(dismissed.state, ONBOARDING_STATES.SPOTLIGHT);
  assert.equal(dismissed.hintVisible, false);

  // complete() 可从 CONTEXTUAL_HINT 直接完成并持久化 done
  fsm.triggerContextualHint();
  const completed = fsm.complete();
  assert.equal(completed.state, ONBOARDING_STATES.DONE);
  assert.equal(completed.spotlightVisible, false);
  assert.equal(completed.hintVisible, false);
  assert.equal(storage.getItem(ONBOARDING_DEFAULTS.storageKey), 'done');
});

test('illegal transitions, storage failures, and recover(err) safely unwind without deadlocking', () => {
  // 1. 非法跃迁与 recover(err)
  const storage = createMemoryStorage();
  const fsm = createOnboardingFsm({ storage });

  assert.equal(fsm.next().state, ONBOARDING_STATES.IDLE);
  assert.equal(fsm.complete().state, ONBOARDING_STATES.IDLE);

  fsm.start();
  assert.equal(fsm.getState().spotlightVisible, true);

  const recovered = fsm.recover(new Error('dom mount failed'));
  assert.ok(
    recovered.state === ONBOARDING_STATES.IDLE || recovered.state === ONBOARDING_STATES.DONE,
    `recover() must fall back to IDLE/DONE, got ${recovered.state}`,
  );
  assert.equal(recovered.spotlightVisible, false);
  assert.equal(recovered.hintVisible, false);
  assert.match(String(recovered.lastError || ''), /dom mount failed/);

  // 2. 存储抛异常时仍可正常步进与跳过，绝不抛出未捕获异常
  const brokenStorage = {
    getItem() { throw new Error('storage read denied'); },
    setItem() { throw new Error('quota exceeded'); },
  };
  const resilient = createOnboardingFsm({ storage: brokenStorage });
  assert.equal(resilient.start().state, ONBOARDING_STATES.SPOTLIGHT);
  assert.equal(resilient.skip().state, ONBOARDING_STATES.SKIPPED);
});

// ============================================================================
// B. 源码回归与打包兼容性门禁
// ============================================================================

test('theme-workshop.js integrates onboarding-fsm as single source of truth with Spotlight, Skip, persistence, --gk-z-* and reduced-motion', () => {
  const src = fs.readFileSync(path.join(REPO_ROOT, 'src/theme/theme-workshop.js'), 'utf8');
  const fsmSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/theme/onboarding-fsm.mjs'), 'utf8');
  const bundleScriptSrc = fs.readFileSync(path.join(REPO_ROOT, 'scripts/build-bundle.mjs'), 'utf8');

  assert.match(src, /from\s+['"]\.\/onboarding-fsm\.mjs['"]/);
  assert.equal(/createFallbackOnboardingFsm|WORKSHOP_ONBOARDING_DEFAULTS/.test(src), false, 'theme-workshop.js must not duplicate fallback FSM');
  assert.match(bundleScriptSrc, /onboarding-fsm\.mjs/);
  assert.match(src, /Spotlight|gn-onb-spotlight-ring/i);
  assert.match(src, /跳过引导/);
  assert.match(src, /var\(--gk-z-modal/);
  assert.match(src, /var\(--gk-z-popover/);
  assert.match(src, /var\(--gk-z-tooltip/);
  assert.match(src, /prefers-reduced-motion/);
  assert.match(src, /cleanupOnboardingRuntime/);
  assert.match(src, /placedCardTop\s*\+\s*placedCardH\s*\+\s*8/);
  assert.match(src, /if\s*\(!target\)\s*\{\s*clearOnboardingTimers\(\);\s*unbindOnboardingListeners\(\);\s*removeOnboardingLayerImmediate\(\);/);

  // 严禁在新增样式中使用 bare z-index: 99999 / 2147483647 或 transition: all
  const onbStyleStart = src.indexOf("style.id = styleId;");
  assert.ok(onbStyleStart > 0, 'theme-workshop.js must inject dedicated inline onboarding style tag');
  const onbBlock = src.slice(onbStyleStart, onbStyleStart + 5000);
  assert.equal(/transition\s*:\s*all\b/i.test(onbBlock), false, 'onboarding styles must not use transition: all');
  assert.equal(/z-index\s*:\s*(99999|2147483647)\b/.test(onbBlock), false, 'onboarding styles must use --gk-z-* tokens');

  // 验证按 build-bundle.mjs 剥离 ESM 语法并拼接 onboarding-fsm.mjs 后可在 V8 严格模式中无报错编译
  const strip = (s) => s
    .replace(/^\s*import\s+[\s\S]*?\s+from\s+['"][^'"]+['"]\s*;?\r?\n?/gm, '')
    .replace(/^\s*export\s+(?=(?:async\s+)?function|const|let|var|class)/gm, '');
  const combined = `${strip(fsmSrc)}\n${strip(src)}`;
  assert.doesNotThrow(() => {
    new vm.Script(`(function(){\n"use strict";\n${combined}\n})();`, { filename: 'theme-workshop.bundle-check.js' });
  });
});
