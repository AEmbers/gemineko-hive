import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import {
  DEFAULT_HOST_THEME_CONFIG,
  createThemeConfigStore,
  sanitizeHostThemeConfig,
} from '../src/theme/host-theme-config.mjs';
import { buildHostThemeRuntimeSnippet } from '../src/cdp/host-theme-runtime.mjs';
import { ONBOARDING_STATES } from '../src/theme/onboarding-fsm.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');

function createMemoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem(key) {
      return map.has(key) ? map.get(key) : null;
    },
    setItem(key, val) {
      map.set(key, String(val));
    },
    removeItem(key) {
      map.delete(key);
    },
  };
}

function createFakeTimers() {
  let nextId = 1;
  let now = 0;
  const timers = new Map();
  return {
    setTimeout(fn, ms = 0) {
      const id = nextId++;
      const delay = Math.max(0, Number(ms) || 0);
      timers.set(id, { fn, at: now + delay });
      return id;
    },
    clearTimeout(id) {
      timers.delete(id);
    },
    advanceBy(ms) {
      const target = now + Math.max(0, Number(ms) || 0);
      let guard = 0;
      while (guard < 50) {
        guard += 1;
        let earliest = null;
        for (const [id, entry] of timers.entries()) {
          if (entry.at <= target && (!earliest || entry.at < earliest.entry.at)) {
            earliest = { id, entry };
          }
        }
        if (!earliest) break;
        timers.delete(earliest.id);
        now = earliest.entry.at;
        earliest.entry.fn();
      }
      now = target;
    },
    count() {
      return timers.size;
    },
  };
}

function createFakeElement(tagName = 'div', opts = {}) {
  const attrs = new Map();
  const classes = new Set();
  const listeners = new Map();
  const children = [];

  const el = {
    nodeType: 1,
    tagName: String(tagName).toUpperCase(),
    id: opts.id || '',
    type: '',
    value: '',
    disabled: false,
    scrollTop: 0,
    offsetWidth: 300,
    offsetHeight: 96,
    textContent: opts.textContent || '',
    _innerHTML: '',
    style: {
      setProperty(k, v) { this[k] = v; },
      removeProperty(k) { delete this[k]; },
    },
    dataset: {},
    parentElement: null,
    parentNode: null,
    children,
    isConnected: true,
    get innerHTML() {
      return this._innerHTML;
    },
    set innerHTML(val) {
      this._innerHTML = String(val || '');
      children.length = 0;
      // Parse simple elements with data-* attributes so querySelector / closest work in unit tests
      const tagRe = /<(button|div)\b([^>]*)>/gi;
      let m;
      while ((m = tagRe.exec(this._innerHTML)) !== null) {
        const ch = createFakeElement(m[1]);
        const attrStr = m[2] || '';
        const attrRe = /([a-zA-Z0-9_-]+)="([^"]*)"/g;
        let am;
        while ((am = attrRe.exec(attrStr)) !== null) {
          ch.setAttribute(am[1], am[2]);
        }
        el.appendChild(ch);
      }
    },
    classList: {
      add(...names) { names.forEach((n) => classes.add(n)); },
      remove(...names) { names.forEach((n) => classes.delete(n)); },
      toggle(name, force) {
        if (force === undefined) {
          if (classes.has(name)) { classes.delete(name); return false; }
          classes.add(name); return true;
        }
        if (force) classes.add(name);
        else classes.delete(name);
        return Boolean(force);
      },
      contains(name) { return classes.has(name); },
    },
    setAttribute(k, v) {
      attrs.set(k, String(v));
      if (k === 'id') this.id = String(v);
    },
    getAttribute(k) {
      if (k === 'id') return this.id || null;
      return attrs.has(k) ? attrs.get(k) : null;
    },
    removeAttribute(k) {
      attrs.delete(k);
    },
    hasAttribute(k) {
      return attrs.has(k);
    },
    appendChild(child) {
      child.parentElement = el;
      child.parentNode = el;
      child.isConnected = true;
      children.push(child);
      return child;
    },
    remove() {
      if (!this.parentElement) return;
      const arr = this.parentElement.children;
      const idx = arr.indexOf(this);
      if (idx >= 0) arr.splice(idx, 1);
      this.parentElement = null;
      this.parentNode = null;
      this.isConnected = false;
    },
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add(fn);
    },
    removeEventListener(type, fn) {
      listeners.get(type)?.delete(fn);
    },
    dispatchEvent(evt) {
      const e = evt || {};
      if (!e.target) e.target = el;
      if (typeof e.preventDefault !== 'function') e.preventDefault = () => {};
      if (typeof e.stopPropagation !== 'function') e.stopPropagation = () => {};
      const set = listeners.get(e.type);
      if (set) {
        for (const fn of set) fn(e);
      }
      if (typeof el[`on${e.type}`] === 'function') {
        el[`on${e.type}`](e);
      }
      return true;
    },
    click() {
      this.dispatchEvent({ type: 'click', target: this, preventDefault() {}, stopPropagation() {} });
    },
    focus() {},
    getBoundingClientRect() {
      return opts.rect || { left: 100, top: 100, right: 240, bottom: 136, width: 140, height: 36 };
    },
    getClientRects() {
      return [this.getBoundingClientRect()];
    },
    matches(sel) {
      return String(sel)
        .split(',')
        .map((s) => s.trim())
        .some((part) => {
          if (!part) return false;
          if (part.startsWith('#')) return el.id === part.slice(1);
          if (part.startsWith('.')) return classes.has(part.slice(1));
          const mExact = /^\[([a-zA-Z0-9_-]+)="([^"]*)"\]$/.exec(part);
          if (mExact) return el.getAttribute(mExact[1]) === mExact[2];
          const mHas = /^\[([a-zA-Z0-9_-]+)\]$/.exec(part);
          if (mHas) return el.hasAttribute(mHas[1]);
          if (/^[a-zA-Z0-9-]+$/.test(part)) return el.tagName === part.toUpperCase();
          return false;
        });
    },
    closest(sel) {
      let cur = el;
      while (cur) {
        if (cur.matches && cur.matches(sel)) return cur;
        cur = cur.parentElement;
      }
      return null;
    },
    querySelector(sel) {
      return el.querySelectorAll(sel)[0] || null;
    },
    querySelectorAll(sel) {
      const out = [];
      const walk = (node) => {
        for (const ch of node.children || []) {
          if (ch.matches && ch.matches(sel)) out.push(ch);
          walk(ch);
        }
      };
      walk(el);
      return out;
    },
  };
  if (opts.attrs) {
    for (const [k, v] of Object.entries(opts.attrs)) {
      el.setAttribute(k, v);
    }
  }
  return el;
}

function createFakeDocument({ withWorkshopTarget = false } = {}) {
  const root = createFakeElement('html');
  const head = createFakeElement('head');
  const body = createFakeElement('body');
  root.appendChild(head);
  root.appendChild(body);
  if (withWorkshopTarget) {
    const wsRoot = createFakeElement('div', { id: 'gn-theme-workshop' });
    const presetBtn = createFakeElement('button', {
      attrs: { 'data-ws-preset': 'starry-nest' },
      rect: { left: 24, top: 80, right: 164, bottom: 116, width: 140, height: 36 },
    });
    wsRoot.appendChild(presetBtn);
    body.appendChild(wsRoot);
  }
  return {
    documentElement: root,
    head,
    body,
    hidden: false,
    activeElement: null,
    hasFocus: () => true,
    createElement: (tag) => createFakeElement(tag),
    getElementById: (id) => {
      const find = (node) => {
        if (node.id === id) return node;
        for (const ch of node.children || []) {
          const hit = find(ch);
          if (hit) return hit;
        }
        return null;
      };
      return find(root);
    },
    querySelector: (sel) => root.querySelector(sel),
    querySelectorAll: (sel) => root.querySelectorAll(sel),
    addEventListener: () => {},
    removeEventListener: () => {},
  };
}

function bootHostThemeInOrigin({ store, storage, initialConfig, serverOrigin = 'http://127.0.0.1:41001' }) {
  const doc = createFakeDocument();
  const timers = createFakeTimers();
  const patchCalls = [];

  const sandbox = {
    console,
    setTimeout: timers.setTimeout,
    clearTimeout: timers.clearTimeout,
    setInterval: () => 1,
    clearInterval: () => {},
    Math,
    Date,
    JSON,
    Number,
    String,
    Boolean,
    Array,
    Object,
    Set,
    Map,
    Promise,
    RegExp,
    URL,
    document: doc,
    localStorage: storage,
    sessionStorage: createMemoryStorage(),
    MutationObserver: class {
      observe() {}
      disconnect() {}
    },
    fetch: (url, init = {}) => {
      if (String(url).endsWith('/api/theme/config') && String(init.method || 'GET').toUpperCase() === 'POST') {
        const patch = JSON.parse(String(init.body || '{}'));
        patchCalls.push(patch);
        const updated = store.update(patch);
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ ok: true, config: updated }),
        });
      }
      if (String(url).endsWith('/api/theme/config')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ ok: true, config: store.get() }),
        });
      }
      return Promise.resolve({ ok: true, json: () => Promise.resolve({ ok: true }) });
    },
  };
  sandbox.window = {
    innerWidth: 1440,
    innerHeight: 900,
    location: { origin: serverOrigin, pathname: '/' },
    addEventListener: () => {},
    removeEventListener: () => {},
    matchMedia: () => ({ matches: true, addEventListener: () => {}, removeEventListener: () => {} }),
    getComputedStyle: () => ({ backgroundColor: 'rgb(15, 23, 42)', color: 'rgb(226, 232, 240)' }),
  };

  const themeCode = buildHostThemeRuntimeSnippet() + '\ninitHostThemeSuite;';
  const initHostThemeSuite = vm.runInNewContext(themeCode, sandbox);
  const api = initHostThemeSuite({
    server: serverOrigin,
    token: 'test-token',
    dockId: 'gemineko-cdp-composer-dock',
    initialConfig,
    getActivity: () => ({ active: false, role: 'neon' }),
  });

  return { doc, timers, api, patchCalls };
}

function bootWorkshopInOrigin({ store, storage, origin = 'http://127.0.0.1:41001', delayLoadConfig = false }) {
  const fsmSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/theme/onboarding-fsm.mjs'), 'utf8');
  const wsSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/theme/theme-workshop.js'), 'utf8');
  const strip = (s) => s
    .replace(/^\s*import\s+[\s\S]*?\s+from\s+['"][^'"]+['"]\s*;?\r?\n?/gm, '')
    .replace(/^\s*export\s+(?=(?:async\s+)?function|const|let|var|class)/gm, '');
  const combined = `${strip(fsmSrc)}\n${strip(wsSrc)}\ncreateThemeWorkshopController;`;

  const doc = createFakeDocument({ withWorkshopTarget: true });
  const timers = createFakeTimers();
  let resolveConfigLoad = null;

  const sandbox = {
    console,
    setTimeout: timers.setTimeout,
    clearTimeout: timers.clearTimeout,
    setInterval: () => 1,
    clearInterval: () => {},
    requestAnimationFrame: (fn) => { fn(); return 1; },
    cancelAnimationFrame: () => {},
    Math,
    Date,
    JSON,
    Number,
    String,
    Boolean,
    Array,
    Object,
    Set,
    Map,
    Promise,
    RegExp,
    URL,
    URLSearchParams,
    document: doc,
    localStorage: storage,
    sessionStorage: createMemoryStorage(),
    navigator: {},
  };
  sandbox.window = {
    innerWidth: 1280,
    innerHeight: 800,
    location: { search: '', origin },
    addEventListener: () => {},
    removeEventListener: () => {},
    matchMedia: () => ({ matches: false }),
    getComputedStyle: () => ({ display: 'block', visibility: 'visible' }),
    scrollTo: () => {},
  };
  sandbox.globalThis = sandbox;

  const createThemeWorkshopController = vm.runInNewContext(combined, sandbox);
  const patchCalls = [];
  const controller = createThemeWorkshopController({
    hostApi: (url, init = {}) => {
      if (url === '/api/theme/config' && String(init.method || 'GET').toUpperCase() === 'POST') {
        const patch = JSON.parse(String(init.body || '{}'));
        patchCalls.push(patch);
        const updated = store.update(patch);
        return Promise.resolve({ ok: true, config: updated });
      }
      if (url === '/api/theme/config') {
        const makeResp = () => ({
          ok: true,
          config: store.get(),
          presets: {},
          rolePalettes: {},
          eggCatalog: [],
          brand: { version: '1.2.18' },
        });
        if (delayLoadConfig) {
          return new Promise((resolve) => {
            resolveConfigLoad = () => resolve(makeResp());
          });
        }
        return Promise.resolve(makeResp());
      }
      if (String(url).startsWith('/api/store/registry')) return Promise.resolve({ ok: true, registry: [] });
      if (String(url).startsWith('/api/widgets/registry')) return Promise.resolve({ ok: true, slots: [], registry: [] });
      if (String(url).startsWith('/api/github/status')) return Promise.resolve({ ok: true });
      return Promise.resolve({ ok: true });
    },
    assetUrl: (u) => u,
    sidecarBanner: () => {},
    onThemeConfigChange: () => {},
    onWorkshopStateChange: () => {},
  });

  // Override root.innerHTML side-effects on #gn-theme-workshop so preset target stays discoverable after render()
  const wsEl = doc.getElementById('gn-theme-workshop');
  const origDescriptor = Object.getOwnPropertyDescriptor(wsEl, 'innerHTML');
  Object.defineProperty(wsEl, 'innerHTML', {
    get() { return origDescriptor.get.call(this); },
    set(v) {
      origDescriptor.set.call(this, v);
      if (!this.querySelector('[data-ws-preset]')) {
        this.appendChild(createFakeElement('button', {
          attrs: { 'data-ws-preset': 'starry-nest' },
          rect: { left: 24, top: 80, right: 164, bottom: 116, width: 140, height: 36 },
        }));
      }
    },
  });

  return {
    doc,
    timers,
    controller,
    patchCalls,
    flushPendingConfigLoad: async () => {
      if (resolveConfigLoad) {
        resolveConfigLoad();
        resolveConfigLoad = null;
      }
      await new Promise((r) => setTimeout(r, 10));
    },
  };
}

// ============================================================================
// 1. 后端配置 Schema 校验、局部更新保留与异常配置回退
// ============================================================================

test('host-theme-config persists onboarding fields safely and handles partial/corrupt values', () => {
  assert.deepEqual(DEFAULT_HOST_THEME_CONFIG.onboarding, {
    firstRunHintSeen: false,
    workshopStatus: '',
  });

  const step1 = sanitizeHostThemeConfig({ onboarding: { firstRunHintSeen: true } });
  assert.deepEqual(step1.onboarding, { firstRunHintSeen: true, workshopStatus: '' });

  const step2 = sanitizeHostThemeConfig({ onboarding: { workshopStatus: ' DONE ' } }, step1);
  assert.deepEqual(step2.onboarding, { firstRunHintSeen: true, workshopStatus: 'done' });

  const step3 = sanitizeHostThemeConfig({
    onboarding: { firstRunHintSeen: 'broken', workshopStatus: 'invalid-token' },
  }, step2);
  assert.deepEqual(step3.onboarding, { firstRunHintSeen: true, workshopStatus: 'done' });

  const corruptedRoot = sanitizeHostThemeConfig({ onboarding: ['bad'] });
  assert.deepEqual(corruptedRoot.onboarding, { firstRunHintSeen: false, workshopStatus: '' });

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gk-issue62-cfg-'));
  try {
    const cfgPath = path.join(tmpDir, 'theme-config.json');
    const store1 = createThemeConfigStore(cfgPath);
    store1.update({ onboarding: { firstRunHintSeen: true, workshopStatus: 'skipped' } });

    const store2 = createThemeConfigStore(cfgPath);
    assert.deepEqual(store2.get().onboarding, { firstRunHintSeen: true, workshopStatus: 'skipped' });

    fs.writeFileSync(cfgPath, '{broken-json', 'utf8');
    const store3 = createThemeConfigStore(cfgPath);
    assert.deepEqual(store3.get().onboarding, { firstRunHintSeen: false, workshopStatus: '' });
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// ============================================================================
// 2. 首启提示（gemineko_first_run_hint_seen_v1）跨随机端口持久化与旧 localStorage 兼容
// ============================================================================

test('host first-run hint persists to backend config and does not reappear on a new port/origin', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gk-issue62-hint-'));
  try {
    const store = createThemeConfigStore(path.join(tmpDir, 'theme-config.json'));

    // 端口 A（首次启动，localStorage 为空）：3.2s 后弹出首启提示，点击“知道了”后落盘后端
    const storageA = createMemoryStorage();
    const originA = bootHostThemeInOrigin({
      store,
      storage: storageA,
      initialConfig: store.get(),
      serverOrigin: 'http://127.0.0.1:41001',
    });
    originA.timers.advanceBy(4000);
    const hintEl = originA.doc.getElementById('gemineko-first-run-hint');
    assert.ok(hintEl, '首次启动应弹出首启提示');

    const dismissBtn = hintEl.querySelector('[data-hint-act="dismiss"]');
    assert.ok(dismissBtn);
    hintEl.dispatchEvent({ type: 'click', target: dismissBtn });
    await new Promise((r) => setTimeout(r, 10));

    assert.equal(storageA.getItem('gemineko_first_run_hint_seen_v1'), '1');
    assert.equal(store.get().onboarding?.firstRunHintSeen, true, '关闭首启提示应持久化到后端配置');

    // 端口 B（重启随机新端口，全新空 localStorage）：不得再弹出首启提示
    const storageB = createMemoryStorage();
    const originB = bootHostThemeInOrigin({
      store,
      storage: storageB,
      initialConfig: store.get(),
      serverOrigin: 'http://127.0.0.1:49202',
    });
    originB.timers.advanceBy(4000);
    assert.equal(
      originB.doc.getElementById('gemineko-first-run-hint'),
      null,
      '新端口/新 Origin 下即使 localStorage 为空，后端已读后绝不再弹出首启提示',
    );
    assert.equal(storageB.getItem('gemineko_first_run_hint_seen_v1'), '1');

    // 异步到达兜底：初始快照未带已读标记，但在 3.2s 定时器触发前收到后端配置后应取消提示
    const storageC = createMemoryStorage();
    const originC = bootHostThemeInOrigin({
      store,
      storage: storageC,
      initialConfig: { ...DEFAULT_HOST_THEME_CONFIG, onboarding: { firstRunHintSeen: false, workshopStatus: '' } },
      serverOrigin: 'http://127.0.0.1:51003',
    });
    originC.api.applyConfig(store.get());
    originC.timers.advanceBy(4000);
    assert.equal(originC.doc.getElementById('gemineko-first-run-hint'), null);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('host first-run hint honors legacy localStorage record and backfills backend config idempotently', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gk-issue62-hint-legacy-'));
  try {
    const store = createThemeConfigStore(path.join(tmpDir, 'theme-config.json'));
    assert.equal(store.get().onboarding?.firstRunHintSeen, false);

    const legacyStorage = createMemoryStorage({ gemineko_first_run_hint_seen_v1: '1' });
    const legacyOrigin = bootHostThemeInOrigin({
      store,
      storage: legacyStorage,
      initialConfig: store.get(),
      serverOrigin: 'http://127.0.0.1:42001',
    });
    legacyOrigin.timers.advanceBy(4000);
    await new Promise((r) => setTimeout(r, 10));

    assert.equal(legacyOrigin.doc.getElementById('gemineko-first-run-hint'), null, '已有旧 localStorage 记录时不得再弹');
    assert.equal(store.get().onboarding?.firstRunHintSeen, true, '应幂等回写旧 localStorage 已读记录到后端');

    // 之后再次换端口重启且 localStorage 为空，也不再弹
    const freshOrigin = bootHostThemeInOrigin({
      store,
      storage: createMemoryStorage(),
      initialConfig: store.get(),
      serverOrigin: 'http://127.0.0.1:48002',
    });
    freshOrigin.timers.advanceBy(4000);
    assert.equal(freshOrigin.doc.getElementById('gemineko-first-run-hint'), null);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// ============================================================================
// 3. 主题工坊新手引导（gemineko:workshop-onboarding-v1）跨随机端口持久化与竞态防护
// ============================================================================

test('workshop onboarding persists done/skipped to backend and never flashes or reopens on a new port', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gk-issue62-ws-'));
  try {
    // 子场景 A：完成引导（done）后跨端口不再弹出（含异步 loadConfig 尚未返回时打开面板）
    const storeDone = createThemeConfigStore(path.join(tmpDir, 'cfg-done.json'));
    const wsA = bootWorkshopInOrigin({
      store: storeDone,
      storage: createMemoryStorage(),
      origin: 'http://127.0.0.1:43001',
    });
    wsA.controller.setOpen(true);
    await new Promise((r) => setTimeout(r, 15));

    assert.equal(wsA.controller.getOnboardingState().state, ONBOARDING_STATES.SPOTLIGHT);
    const layerA = wsA.doc.getElementById('gn-ws-onboarding-layer');
    assert.ok(layerA, '首次打开主题工坊应显示引导 Spotlight');
    const doneBtn = layerA.querySelector('[data-ws-onb-done="1"]');
    assert.ok(doneBtn);
    layerA.dispatchEvent({ type: 'click', target: doneBtn });
    await new Promise((r) => setTimeout(r, 15));

    assert.equal(wsA.controller.getOnboardingState().state, ONBOARDING_STATES.DONE);
    assert.equal(storeDone.get().onboarding.workshopStatus, 'done');

    // 换新端口打开（模拟先调用 setOpen(true)，随后 loadConfig() 异步返回）
    const storageDoneB = createMemoryStorage();
    const wsB = bootWorkshopInOrigin({
      store: storeDone,
      storage: storageDoneB,
      origin: 'http://127.0.0.1:53002',
      delayLoadConfig: true,
    });
    wsB.controller.setOpen(true);
    assert.equal(wsB.doc.getElementById('gn-ws-onboarding-layer'), null, '配置返回前不得抢跑挂载引导浮层');
    await wsB.flushPendingConfigLoad();

    assert.equal(wsB.controller.getOnboardingState().state, ONBOARDING_STATES.DONE);
    assert.equal(wsB.controller.getOnboardingState().spotlightVisible, false);
    assert.equal(wsB.doc.getElementById('gn-ws-onboarding-layer'), null);
    assert.equal(storageDoneB.getItem('gemineko:workshop-onboarding-v1'), 'done');

    // 子场景 B：跳过引导（skipped）后跨端口不再弹出
    const storeSkip = createThemeConfigStore(path.join(tmpDir, 'cfg-skip.json'));
    const wsSkipA = bootWorkshopInOrigin({
      store: storeSkip,
      storage: createMemoryStorage(),
      origin: 'http://127.0.0.1:44001',
    });
    wsSkipA.controller.setOpen(true);
    await new Promise((r) => setTimeout(r, 15));
    const layerSkip = wsSkipA.doc.getElementById('gn-ws-onboarding-layer');
    assert.ok(layerSkip);
    const skipBtn = layerSkip.querySelector('[data-ws-onb-skip="1"]');
    layerSkip.dispatchEvent({ type: 'click', target: skipBtn });
    await new Promise((r) => setTimeout(r, 15));
    assert.equal(storeSkip.get().onboarding.workshopStatus, 'skipped');

    const wsSkipB = bootWorkshopInOrigin({
      store: storeSkip,
      storage: createMemoryStorage(),
      origin: 'http://127.0.0.1:54002',
    });
    wsSkipB.controller.setOpen(true);
    await new Promise((r) => setTimeout(r, 15));
    assert.equal(wsSkipB.controller.getOnboardingState().state, ONBOARDING_STATES.SKIPPED);
    assert.equal(wsSkipB.doc.getElementById('gn-ws-onboarding-layer'), null);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('workshop onboarding honors legacy localStorage and backfills backend config idempotently', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gk-issue62-ws-legacy-'));
  try {
    const store = createThemeConfigStore(path.join(tmpDir, 'theme-config.json'));
    const legacyStorage = createMemoryStorage({ 'gemineko:workshop-onboarding-v1': 'skipped' });
    const wsA = bootWorkshopInOrigin({
      store,
      storage: legacyStorage,
      origin: 'http://127.0.0.1:45001',
    });
    wsA.controller.setOpen(true);
    await new Promise((r) => setTimeout(r, 15));

    assert.equal(wsA.controller.getOnboardingState().state, ONBOARDING_STATES.SKIPPED);
    assert.equal(wsA.doc.getElementById('gn-ws-onboarding-layer'), null);
    assert.equal(store.get().onboarding.workshopStatus, 'skipped', '应幂等回写旧 localStorage 状态到后端');

    const wsB = bootWorkshopInOrigin({
      store,
      storage: createMemoryStorage(),
      origin: 'http://127.0.0.1:55002',
    });
    wsB.controller.setOpen(true);
    await new Promise((r) => setTimeout(r, 15));
    assert.equal(wsB.controller.getOnboardingState().state, ONBOARDING_STATES.SKIPPED);
    assert.equal(wsB.doc.getElementById('gn-ws-onboarding-layer'), null);

    // 异常/损坏 onboarding 字段安全回退：不抛异常、不阻断初始化
    const corruptOrigin = bootHostThemeInOrigin({
      store,
      storage: createMemoryStorage(),
      initialConfig: { ...DEFAULT_HOST_THEME_CONFIG, onboarding: { firstRunHintSeen: 'broken', workshopStatus: 'corrupt' } },
      serverOrigin: 'http://127.0.0.1:56003',
    });
    corruptOrigin.timers.advanceBy(4000);
    assert.ok(corruptOrigin.doc.getElementById('gemineko-first-run-hint'), '异常布尔值应安全回退为未读态');

    const corruptWs = bootWorkshopInOrigin({
      store: {
        get: () => ({ ...DEFAULT_HOST_THEME_CONFIG, onboarding: { firstRunHintSeen: 'broken', workshopStatus: 'corrupt' } }),
        update: (p) => store.update(p),
      },
      storage: createMemoryStorage(),
      origin: 'http://127.0.0.1:56004',
    });
    corruptWs.controller.setOpen(true);
    await new Promise((r) => setTimeout(r, 15));
    assert.equal(corruptWs.controller.getOnboardingState().state, ONBOARDING_STATES.SPOTLIGHT);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
