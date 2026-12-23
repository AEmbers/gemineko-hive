/**
 * @file Gemineko Hive Theme Workshop 无打扰新手引导有限状态机（零依赖纯 ESM）。
 * 状态流转：IDLE -> SPOTLIGHT -> CONTEXTUAL_HINT -> DONE / SKIPPED
 */

export const ONBOARDING_STATES = Object.freeze({
  IDLE: 'IDLE',
  SPOTLIGHT: 'SPOTLIGHT',
  CONTEXTUAL_HINT: 'CONTEXTUAL_HINT',
  DONE: 'DONE',
  SKIPPED: 'SKIPPED',
});

export const ONBOARDING_DEFAULTS = Object.freeze({
  storageKey: 'gemineko:workshop-onboarding-v1',
  spotlightDimAlpha: 0.7,
  contextualIdleMs: 5000,
  tooltipDelayMs: 300,
  maxHintWords: 8,
});

const DEFAULT_STEPS = Object.freeze([
  Object.freeze({
    id: 'workshop-primary-entry',
    target: '[data-ws-preset], [data-ws-activate], [data-ws-tab="widgets"]',
    title: '一键预设 / 控件商店',
    hint: '点此一键套用预设',
  }),
]);

function resolveStorage(explicitStorage) {
  if (explicitStorage === null) return null;
  if (explicitStorage && typeof explicitStorage === 'object') {
    return explicitStorage;
  }
  try {
    if (typeof globalThis !== 'undefined' && globalThis.localStorage) {
      return globalThis.localStorage;
    }
  } catch {
    // 无痕模式或受限宿主环境下禁用 localStorage 访问时静默降级
  }
  return null;
}

function parsePersistedStatus(raw) {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const lower = trimmed.toLowerCase();
  if (lower === 'done') return 'done';
  if (lower === 'skipped') return 'skipped';
  if (trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed);
      const token = String(parsed?.status ?? parsed?.state ?? '').trim().toLowerCase();
      if (token === 'done') return 'done';
      if (token === 'skipped') return 'skipped';
    } catch {
      return null;
    }
  }
  return null;
}

function normalizeSteps(rawSteps) {
  if (!Array.isArray(rawSteps) || rawSteps.length === 0) {
    return DEFAULT_STEPS.map((step) => ({ ...step }));
  }
  return rawSteps.map((item, idx) => {
    if (typeof item === 'string') {
      return { id: item || `step-${idx + 1}` };
    }
    if (item && typeof item === 'object') {
      return { ...item, id: String(item.id || `step-${idx + 1}`) };
    }
    return { id: `step-${idx + 1}` };
  });
}

/**
 * 创建 Theme Workshop 无打扰新手引导状态机。
 * @param {{ storage?: Storage | null, storageKey?: string, steps?: Array<string | Record<string, unknown>>, initialStatus?: string, onPersist?: (status: 'done' | 'skipped') => void }} [options]
 */
export function createOnboardingFsm(options = {}) {
  const opts = options && typeof options === 'object' ? options : {};
  const storage = resolveStorage(opts.storage);
  const storageKey = typeof opts.storageKey === 'string' && opts.storageKey.trim()
    ? opts.storageKey.trim()
    : ONBOARDING_DEFAULTS.storageKey;
  const onPersist = typeof opts.onPersist === 'function' ? opts.onPersist : null;
  const steps = normalizeSteps(opts.steps);
  const listeners = new Set();

  let state = ONBOARDING_STATES.IDLE;
  let stepIndex = 0;
  let persistedStatus = null;
  let lastError = null;

  function readPersisted() {
    if (!storage || typeof storage.getItem !== 'function') return persistedStatus;
    try {
      const parsed = parsePersistedStatus(storage.getItem(storageKey));
      if (parsed) persistedStatus = parsed;
      return parsed;
    } catch {
      return persistedStatus;
    }
  }

  function writeStorageCache(status) {
    if (!storage || typeof storage.setItem !== 'function') return;
    try {
      storage.setItem(storageKey, status);
    } catch {
      // 存储配额满或不可写时仅保留内存终态，绝不阻断交互
    }
  }

  function writePersisted(status) {
    persistedStatus = status;
    writeStorageCache(status);
    if (onPersist) {
      try {
        onPersist(status);
      } catch {
        // 外部持久化回调异常不阻断本地状态跃迁
      }
    }
  }

  function getState() {
    const isActive = state === ONBOARDING_STATES.SPOTLIGHT || state === ONBOARDING_STATES.CONTEXTUAL_HINT;
    return {
      state,
      stepIndex,
      totalSteps: steps.length,
      currentStep: isActive ? (steps[stepIndex] || null) : null,
      spotlightVisible: isActive,
      hintVisible: state === ONBOARDING_STATES.CONTEXTUAL_HINT,
      persistedStatus,
      lastError,
    };
  }

  function notify() {
    if (listeners.size === 0) return;
    const snapshot = getState();
    for (const fn of Array.from(listeners)) {
      try {
        fn(snapshot);
      } catch {
        // 单个订阅者异常不影响状态机与其他订阅者
      }
    }
  }

  function commit(nextState, nextStepIndex = stepIndex, errorMsg = lastError) {
    const changed = state !== nextState || stepIndex !== nextStepIndex || lastError !== errorMsg;
    state = nextState;
    stepIndex = nextStepIndex;
    lastError = errorMsg;
    if (changed) notify();
    return getState();
  }

  function recover(err) {
    const msg = err ? String(err?.message || err) : 'recovered';
    const saved = readPersisted();
    if (saved === 'done' || state === ONBOARDING_STATES.DONE) {
      return commit(ONBOARDING_STATES.DONE, stepIndex, msg);
    }
    if (saved === 'skipped' || state === ONBOARDING_STATES.SKIPPED) {
      return commit(ONBOARDING_STATES.SKIPPED, stepIndex, msg);
    }
    return commit(ONBOARDING_STATES.IDLE, 0, msg);
  }

  function start() {
    try {
      const saved = readPersisted();
      if (saved === 'done' || state === ONBOARDING_STATES.DONE) {
        return commit(ONBOARDING_STATES.DONE, 0, null);
      }
      if (saved === 'skipped' || state === ONBOARDING_STATES.SKIPPED) {
        return commit(ONBOARDING_STATES.SKIPPED, 0, null);
      }
      if (state === ONBOARDING_STATES.SPOTLIGHT || state === ONBOARDING_STATES.CONTEXTUAL_HINT) {
        return getState();
      }
      return commit(ONBOARDING_STATES.SPOTLIGHT, 0, null);
    } catch (err) {
      return recover(err);
    }
  }

  function complete() {
    try {
      if (state === ONBOARDING_STATES.SKIPPED) {
        return getState();
      }
      if (state === ONBOARDING_STATES.IDLE) {
        return recover('illegal transition: complete() from IDLE');
      }
      writePersisted('done');
      return commit(ONBOARDING_STATES.DONE, steps.length - 1, null);
    } catch (err) {
      return recover(err);
    }
  }

  function next() {
    try {
      if (state !== ONBOARDING_STATES.SPOTLIGHT && state !== ONBOARDING_STATES.CONTEXTUAL_HINT) {
        return state === ONBOARDING_STATES.DONE || state === ONBOARDING_STATES.SKIPPED
          ? getState()
          : recover(`illegal transition: next() from ${state}`);
      }
      if (stepIndex + 1 >= steps.length) {
        return complete();
      }
      return commit(ONBOARDING_STATES.SPOTLIGHT, stepIndex + 1, null);
    } catch (err) {
      return recover(err);
    }
  }

  function skip() {
    try {
      if (state === ONBOARDING_STATES.DONE) {
        return getState();
      }
      writePersisted('skipped');
      return commit(ONBOARDING_STATES.SKIPPED, stepIndex, null);
    } catch (err) {
      return recover(err);
    }
  }

  function triggerContextualHint() {
    try {
      if (state !== ONBOARDING_STATES.SPOTLIGHT) {
        return getState();
      }
      return commit(ONBOARDING_STATES.CONTEXTUAL_HINT, stepIndex, lastError);
    } catch (err) {
      return recover(err);
    }
  }

  function dismissHint(dismissOpts) {
    try {
      if (state !== ONBOARDING_STATES.CONTEXTUAL_HINT) {
        return getState();
      }
      if (dismissOpts && dismissOpts.complete === true) {
        return complete();
      }
      return commit(ONBOARDING_STATES.SPOTLIGHT, stepIndex, lastError);
    } catch (err) {
      return recover(err);
    }
  }

  function subscribe(fn) {
    if (typeof fn !== 'function') {
      return () => {};
    }
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  }

  function syncPersistedStatus(externalStatus) {
    const parsed = parsePersistedStatus(externalStatus);
    if (!parsed) return getState();
    if (state === ONBOARDING_STATES.DONE && parsed === 'skipped') {
      return getState();
    }
    persistedStatus = parsed;
    writeStorageCache(parsed);
    const targetState = parsed === 'done' ? ONBOARDING_STATES.DONE : ONBOARDING_STATES.SKIPPED;
    return commit(targetState, stepIndex, null);
  }

  // 初始化时同步读取持久化标记，确保 getState() 与外部存储状态一致
  const initialExternal = parsePersistedStatus(opts.initialStatus);
  const initialSaved = initialExternal || readPersisted();
  if (initialSaved === 'done') {
    persistedStatus = 'done';
    state = ONBOARDING_STATES.DONE;
  } else if (initialSaved === 'skipped') {
    persistedStatus = 'skipped';
    state = ONBOARDING_STATES.SKIPPED;
  }

  return {
    start,
    next,
    complete,
    skip,
    triggerContextualHint,
    dismissHint,
    recover,
    syncPersistedStatus,
    getState,
    subscribe,
  };
}
