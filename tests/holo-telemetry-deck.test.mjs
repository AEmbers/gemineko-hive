import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

import {
  DEFAULT_HOST_THEME_CONFIG,
  sanitizeHostThemeConfig,
} from '../src/theme/host-theme-config.mjs';
import {
  OFFICIAL_BUILTIN_WIDGET_IDS,
  WIDGET_SLOT_CATALOG,
  WIDGET_SLOT_MAP,
  createWidgetPackManager,
  decodeWidgetShareCode,
  encodeWidgetShareCode,
  normalizeTelemetryDeckPackId,
  normalizeTelemetryDeckRenderer as normalizeStoreTelemetryRenderer,
} from '../src/theme/widget-store.mjs';
import { createThemeStudioHandler } from '../src/mcp/theme-studio-server.mjs';
import { getThemeWidgetSlotsSnippet } from '../src/cdp/theme/theme-widget-slots.mjs';
import { buildHoloOpticsCss } from '../src/cdp/telemetry-holo/holo-optics-css.mjs';
import { HOLO_PARADIGM_IDS, buildHoloRenderersSnippet } from '../src/cdp/telemetry-holo/holo-renderers.mjs';
import * as telemetryRuntime from '../src/cdp/host-telemetry-deck-runtime.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');

function readRepoFile(relPath) {
  return fs.readFileSync(path.join(REPO_ROOT, relPath), 'utf8');
}

function makeTmpDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'gk-holo-td-'));
}

/**
 * 构建轻量可控 DOM + 定时器沙箱，用于真实执行宿主注入的 `initHostTelemetryDeckEngine()`。
 */
function createTelemetryRuntimeHarness({
  server = '',
  initialConfig = { widgetSlots: { 'telemetry-deck': 'official-td-holo-cone' } },
  cachedOverview = null,
  voiceQuotaSnapshot = null,
  activity = { active: false, contextTokens: 120_000, contextLimit: 500_000, tokenRatio: 0.24, role: 'neon' },
  withComposerCard = true,
  composerRect = { left: 320, top: 650, right: 992, bottom: 760, width: 672, height: 110 },
  composerOverflow = '',
  composerWrapperOverflow = '',
  composerDock = null,
  conversationRect = null,
  browserHoleRect = null,
  viewport = { innerWidth: 1280, innerHeight: 800 },
  panelWidth = 680,
  panelHeight = 420,
  reducedMotion = false,
  fetchImpl = null,
} = {}) {
  let activeElementMock = null;
  const byId = new Map();
  let nextTimerId = 1;
  let nextRafId = 1;
  let nowMs = 1_760_000_000_000;
  const timers = new Map();
  const rafQueue = new Map();
  const docListeners = new Map();
  const winListeners = new Map();
  const storageMap = new Map();

  if (cachedOverview) {
    storageMap.set('gemineko_telemetry_overview_cache_v1', JSON.stringify(cachedOverview));
  }

  function makeClassList(el) {
    return {
      add(...cls) {
        const cur = new Set(String(el.className || '').split(/\s+/).filter(Boolean));
        for (const c of cls) if (c) cur.add(c);
        el.className = [...cur].join(' ');
      },
      remove(...cls) {
        const drop = new Set(cls.filter(Boolean));
        el.className = String(el.className || '')
          .split(/\s+/)
          .filter((c) => c && !drop.has(c))
          .join(' ');
      },
      contains(c) {
        return String(el.className || '').split(/\s+/).includes(c);
      },
      toggle(c, force) {
        const has = this.contains(c);
        const want = typeof force === 'boolean' ? force : !has;
        if (want) this.add(c);
        else this.remove(c);
        return want;
      },
    };
  }

  function matchesCompoundSelector(el, sel) {
    if (!el || !sel) return false;
    let s = sel.trim();
    if (!s) return false;
    if (s.startsWith(':scope >')) {
      s = s.slice(':scope >'.length).trim();
    }
    const attrTokens = [];
    s = s.replace(/\[([^\]]+)\]/g, (_m, inner) => {
      attrTokens.push(inner);
      return '';
    });
    for (const inner of attrTokens) {
      const containsMatch = inner.match(/^([^=*]+)\*=["']?([^"']*)["']?$/);
      if (containsMatch) {
        const val = el.getAttribute(containsMatch[1].trim());
        if (val === null || !String(val).includes(containsMatch[2])) return false;
        continue;
      }
      const eqMatch = inner.match(/^([^=]+)=["']?([^"']*)["']?$/);
      if (eqMatch) {
        const val = el.getAttribute(eqMatch[1].trim());
        if (val !== eqMatch[2]) return false;
        continue;
      }
      if (el.getAttribute(inner.trim()) === null) return false;
    }
    const idMatch = s.match(/#([A-Za-z0-9_-]+)/g);
    if (idMatch) {
      for (const tok of idMatch) {
        if (el.id !== tok.slice(1)) return false;
      }
      s = s.replace(/#[A-Za-z0-9_-]+/g, '');
    }
    const clsMatches = s.match(/\.[A-Za-z0-9_-]+/g);
    if (clsMatches) {
      for (const tok of clsMatches) {
        if (!el.classList.contains(tok.slice(1))) return false;
      }
      s = s.replace(/\.[A-Za-z0-9_-]+/g, '');
    }
    const tag = s.trim();
    if (tag && tag !== '*' && el.tagName !== tag.toUpperCase()) return false;
    return true;
  }

  function matchesSelectorChain(el, sel) {
    const raw = String(sel || '').trim();
    if (!raw) return false;
    if (raw.startsWith(':scope >')) {
      return matchesCompoundSelector(el, raw.slice(':scope >'.length));
    }
    const parts = raw.split(/\s+/).filter(Boolean);
    if (parts.length <= 1) return matchesCompoundSelector(el, raw);
    if (!matchesCompoundSelector(el, parts[parts.length - 1])) return false;
    let cur = el.parentElement;
    for (let i = parts.length - 2; i >= 0; i -= 1) {
      while (cur && !matchesCompoundSelector(cur, parts[i])) {
        cur = cur.parentElement;
      }
      if (!cur) return false;
      cur = cur.parentElement;
    }
    return true;
  }

  function collectAllDescendants(root, out = []) {
    for (const child of root.children) {
      out.push(child);
      collectAllDescendants(child, out);
    }
    return out;
  }

  const VOID_TAGS = new Set(['img', 'path', 'circle', 'ellipse', 'line', 'polygon', 'rect', 'stop', 'input', 'br', 'hr']);

  function parseHtmlInto(html, parent) {
    const stack = [parent];
    const tokenRe = /<(\/?)([a-zA-Z0-9-]+)([^>]*)>|([^<]+)/g;
    let match;
    while ((match = tokenRe.exec(html)) !== null) {
      if (match[4]) {
        const top = stack[stack.length - 1];
        if (top && match[4].trim()) {
          top.textContent += match[4].replace(/<[^>]+>/g, '');
        }
        continue;
      }
      const isClose = match[1] === '/';
      const tag = match[2].toLowerCase();
      const attrStr = match[3] || '';
      if (isClose) {
        for (let i = stack.length - 1; i >= 1; i -= 1) {
          if (stack[i].tagName === tag.toUpperCase()) {
            stack.length = i;
            break;
          }
        }
        continue;
      }
      const child = createElement(tag, { isConnected: parent.isConnected });
      const attrRe = /([a-zA-Z0-9_:-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>/]+)))?/g;
      let am;
      while ((am = attrRe.exec(attrStr)) !== null) {
        if (am[1] === '/') continue;
        const val = am[2] ?? am[3] ?? am[4] ?? '';
        child.setAttribute(am[1], val);
      }
      stack[stack.length - 1].appendChild(child);
      const selfClose = attrStr.trim().endsWith('/') || VOID_TAGS.has(tag);
      if (!selfClose) {
        stack.push(child);
      }
    }
  }

  function createElement(tagName, init = {}) {
    const attrs = new Map();
    const listeners = new Map();
    let _id = '';
    let _innerHTML = '';

    const styleObj = {
      position: init.position || '',
      display: init.display || '',
      visibility: init.visibility || '',
      opacity: init.opacity || '',
      setProperty(k, v) { this[k] = v; },
      removeProperty(k) { delete this[k]; },
    };

    const el = {
      tagName: String(tagName || 'div').toUpperCase(),
      className: init.className || '',
      dataset: {},
      style: styleObj,
      children: [],
      parentElement: null,
      isConnected: Boolean(init.isConnected),
      get offsetWidth() {
        const w = parseFloat(styleObj.width);
        return Number.isFinite(w) && w > 0 ? w : (init.offsetWidth ?? panelWidth);
      },
      get offsetHeight() {
        const h = parseFloat(styleObj.height);
        return Number.isFinite(h) && h > 0 ? h : (init.offsetHeight ?? panelHeight);
      },
      width: 0,
      height: 0,
      textContent: '',
      get id() { return _id; },
      set id(val) {
        if (_id && byId.get(_id) === el) byId.delete(_id);
        _id = String(val || '');
        if (_id) byId.set(_id, el);
      },
      get innerHTML() { return _innerHTML; },
      set innerHTML(val) {
        _innerHTML = String(val ?? '');
        for (const oldChild of collectAllDescendants(el)) {
          if (oldChild.id && byId.get(oldChild.id) === oldChild) byId.delete(oldChild.id);
        }
        el.children = [];
        el.textContent = '';
        if (_innerHTML) parseHtmlInto(_innerHTML, el);
      },
      setAttribute(k, v) {
        const key = String(k);
        const val = String(v);
        if (key === 'id') el.id = val;
        else if (key === 'class') el.className = val;
        else if (key.startsWith('data-')) {
          attrs.set(key, val);
          const camel = key.slice(5).replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
          el.dataset[camel] = val;
        } else attrs.set(key, val);
      },
      getAttribute(k) {
        const key = String(k);
        if (key === 'id') return _id || null;
        if (key === 'class') return el.className || null;
        return attrs.has(key) ? attrs.get(key) : null;
      },
      hasAttribute(k) {
        return el.getAttribute(k) !== null;
      },
      removeAttribute(k) {
        attrs.delete(String(k));
      },
      appendChild(child) {
        if (child.parentElement) {
          child.parentElement.children = child.parentElement.children.filter((c) => c !== child);
        }
        child.parentElement = el;
        const setConn = (node, c) => {
          node.isConnected = c;
          for (const ch of node.children) setConn(ch, c);
        };
        setConn(child, el.isConnected);
        el.children.push(child);
        return child;
      },
      insertAdjacentElement(_pos, child) {
        return el.appendChild(child);
      },
      remove() {
        if (el.parentElement) {
          el.parentElement.children = el.parentElement.children.filter((c) => c !== el);
          el.parentElement = null;
        }
        el.isConnected = false;
        if (_id && byId.get(_id) === el) byId.delete(_id);
      },
      addEventListener(type, fn) {
        if (!listeners.has(type)) listeners.set(type, []);
        listeners.get(type).push(fn);
      },
      removeEventListener(type, fn) {
        if (!listeners.has(type)) return;
        listeners.set(type, listeners.get(type).filter((f) => f !== fn));
      },
      dispatch(type, evInit = {}) {
        const ev = {
          type,
          target: el,
          preventDefault() {},
          stopPropagation() {},
          ...evInit,
        };
        for (const fn of (listeners.get(type) || [])) {
          fn(ev);
        }
      },
      querySelector(sel) {
        const all = collectAllDescendants(el);
        for (const part of String(sel || '').split(',')) {
          const found = all.find((node) => matchesSelectorChain(node, part));
          if (found) return found;
        }
        return null;
      },
      querySelectorAll(sel) {
        const all = collectAllDescendants(el);
        const parts = String(sel || '').split(',');
        return all.filter((node) => parts.some((p) => matchesSelectorChain(node, p)));
      },
      closest(sel) {
        let cur = el;
        const parts = String(sel || '').split(',');
        while (cur) {
          if (parts.some((p) => matchesSelectorChain(cur, p))) return cur;
          cur = cur.parentElement;
        }
        return null;
      },
      getBoundingClientRect() {
        if (init.rect) return { ...init.rect };
        if (el.id === 'gemineko-telemetry-deck-trigger' || el.classList.contains('gk-td-trig-emitter')) {
          const rRight = (composerRect.right ?? 992) - 10;
          const rTop = (composerRect.top ?? 650) + 6;
          return { left: rRight - 22, top: rTop, right: rRight, bottom: rTop + 24, width: 22, height: 24 };
        }
        if (el.id === 'gemineko-telemetry-deck-panel') {
          const left = Number.isFinite(parseFloat(styleObj.left)) ? parseFloat(styleObj.left) : 310;
          const top = Number.isFinite(parseFloat(styleObj.top)) ? parseFloat(styleObj.top) : 200;
          const width = el.offsetWidth;
          const height = el.offsetHeight;
          return { left, top, right: left + width, bottom: top + height, width, height };
        }
        if (el.classList.contains('surface-composer-card')) {
          return { ...composerRect };
        }
        return { left: 100, top: 100, right: 200, bottom: 140, width: 100, height: 40 };
      },
      getContext() {
        const noop = () => {};
        const grad = { addColorStop: noop };
        return {
          save: noop,
          restore: noop,
          setTransform: noop,
          clearRect: noop,
          beginPath: noop,
          closePath: noop,
          moveTo: noop,
          lineTo: noop,
          quadraticCurveTo: noop,
          bezierCurveTo: noop,
          ellipse: noop,
          rect: noop,
          arc: noop,
          fill: noop,
          stroke: noop,
          fillRect: noop,
          setLineDash: noop,
          clip: noop,
          translate: noop,
          rotate: noop,
          scale: noop,
          fillText: noop,
          strokeText: noop,
          measureText: () => ({ width: 0 }),
          createLinearGradient: () => grad,
          createRadialGradient: () => grad,
          fillStyle: '',
          strokeStyle: '',
          lineWidth: 1,
          globalAlpha: 1,
          globalCompositeOperation: 'source-over',
        };
      },
      focus() {
        activeElementMock = el;
      },
    };
    el.classList = makeClassList(el);
    if (init.id) el.id = init.id;
    return el;
  }

  const documentElement = createElement('html', { isConnected: true });
  const head = createElement('head', { isConnected: true });
  const body = createElement('body', { isConnected: true });
  documentElement.appendChild(head);
  documentElement.appendChild(body);
  documentElement.setAttribute('data-gk-scheme', 'dark');

  let composerCard = null;
  let composerWrapper = null;
  let outerScrollBox = null;
  if (withComposerCard) {
    outerScrollBox = createElement('div', {
      className: 'chat-scroll-shell',
      position: 'relative',
      isConnected: true,
      rect: { left: 0, top: 0, right: 1280, bottom: 800, width: 1280, height: 800 },
    });
    outerScrollBox.style.overflow = 'auto';
    outerScrollBox.style.overflowY = 'auto';

    composerWrapper = createElement('div', {
      id: 'antigravity.agentSidePanelInputBox',
      position: 'relative',
      isConnected: true,
      rect: { ...composerRect },
    });
    if (composerWrapperOverflow) {
      composerWrapper.style.overflow = composerWrapperOverflow;
      composerWrapper.style.overflowY = composerWrapperOverflow;
    }

    composerCard = createElement('div', { className: 'surface-composer-card', position: 'static', isConnected: true });
    if (composerOverflow) {
      composerCard.style.overflow = composerOverflow;
      composerCard.style.overflowY = composerOverflow;
    }

    composerWrapper.appendChild(composerCard);
    outerScrollBox.appendChild(composerWrapper);
    if (conversationRect) {
      const convEl = createElement('div', {
        position: 'relative',
        isConnected: true,
        rect: { ...conversationRect },
      });
      convEl.setAttribute('data-testid', 'conversation-view');
      convEl.appendChild(outerScrollBox);
      body.appendChild(convEl);
    } else {
      body.appendChild(outerScrollBox);
    }
  } else if (conversationRect) {
    const convEl = createElement('div', {
      position: 'relative',
      isConnected: true,
      rect: { ...conversationRect },
    });
    convEl.setAttribute('data-testid', 'conversation-view');
    body.appendChild(convEl);
  }
  if (browserHoleRect) {
    const holeEl = createElement('div', {
      position: 'fixed',
      isConnected: true,
      rect: { ...browserHoleRect },
    });
    holeEl.setAttribute('data-has-browser-hole', 'true');
    body.appendChild(holeEl);
  }

  let dockEl = null;
  if (composerDock) {
    const dockLeft = composerDock.left ?? 340;
    const dockTop = composerDock.top ?? 590;
    const dockW = composerDock.width ?? 160;
    const dockH = composerDock.height ?? 60;
    dockEl = createElement('div', {
      id: 'gemineko-cdp-composer-dock',
      className: composerDock.hidden ? 'is-hidden' : '',
      display: composerDock.display || 'flex',
      opacity: '1',
      isConnected: true,
      rect: { left: dockLeft, top: dockTop, right: dockLeft + dockW, bottom: dockTop + dockH, width: dockW, height: dockH },
    });
    if (composerDock.spriteTop !== undefined) {
      const st = composerDock.spriteTop;
      const sprite = createElement('img', {
        className: 'gk-dock-sprite',
        isConnected: true,
        rect: { left: dockLeft + 6, top: st, right: dockLeft + 54, bottom: dockTop + dockH, width: 48, height: dockTop + dockH - st },
      });
      dockEl.appendChild(sprite);
    }
    if (composerDock.pillTop !== undefined) {
      const pt = composerDock.pillTop;
      const pill = createElement('div', {
        className: 'gk-dock-pill',
        isConnected: true,
        rect: { left: dockLeft + 60, top: pt, right: dockLeft + 150, bottom: pt + 22, width: 90, height: 22 },
      });
      dockEl.appendChild(pill);
    }
    body.appendChild(dockEl);
  }

  const documentMock = {
    documentElement,
    head,
    body,
    get activeElement() { return activeElementMock; },
    hidden: false,
    hasFocus: () => true,
    createElement: (tag) => createElement(tag),
    getElementById: (id) => byId.get(id) || null,
    querySelector: (sel) => documentElement.querySelector(sel),
    querySelectorAll: (sel) => documentElement.querySelectorAll(sel),
    addEventListener(t, fn) {
      if (!docListeners.has(t)) docListeners.set(t, []);
      docListeners.get(t).push(fn);
    },
    removeEventListener(t, fn) {
      if (!docListeners.has(t)) return;
      docListeners.set(t, docListeners.get(t).filter((f) => f !== fn));
    },
  };

  function scheduleTimer(fn, delay = 0) {
    const id = nextTimerId++;
    timers.set(id, { fn, runAt: nowMs + Math.max(0, Number(delay) || 0) });
    return id;
  }
  function cancelTimer(id) {
    timers.delete(id);
  }
  function advanceTime(deltaMs) {
    const target = nowMs + Math.max(0, Number(deltaMs) || 0);
    while (true) {
      let nextEntry = null;
      for (const [id, entry] of timers.entries()) {
        if (entry.runAt <= target && (!nextEntry || entry.runAt < nextEntry.entry.runAt)) {
          nextEntry = { id, entry };
        }
      }
      if (!nextEntry) break;
      timers.delete(nextEntry.id);
      nowMs = nextEntry.entry.runAt;
      nextEntry.entry.fn();
    }
    nowMs = target;
  }
  function flushRaf() {
    const pending = [...rafQueue.values()];
    rafQueue.clear();
    for (const cb of pending) cb(nowMs);
  }

  let isReduced = Boolean(reducedMotion);
  const windowMock = {
    innerWidth: viewport.innerWidth ?? 1280,
    innerHeight: viewport.innerHeight ?? 800,
    devicePixelRatio: 1,
    __geminekoVoice: voiceQuotaSnapshot ? { getQuotaContextState: () => voiceQuotaSnapshot } : null,
    getComputedStyle: (el) => ({
      position: el?.style?.position || 'static',
      display: el?.style?.display || 'block',
      visibility: el?.style?.visibility || 'visible',
      opacity: el?.style?.opacity || '1',
      overflow: el?.style?.overflow || 'visible',
      overflowX: el?.style?.overflowX || el?.style?.overflow || 'visible',
      overflowY: el?.style?.overflowY || el?.style?.overflow || 'visible',
    }),
    matchMedia: (q) => ({
      matches: String(q || '').includes('prefers-reduced-motion') ? isReduced : false,
    }),
    addEventListener(t, fn) {
      if (!winListeners.has(t)) winListeners.set(t, []);
      winListeners.get(t).push(fn);
    },
    removeEventListener(t, fn) {
      if (!winListeners.has(t)) return;
      winListeners.set(t, winListeners.get(t).filter((f) => f !== fn));
    },
  };

  const snippet = telemetryRuntime.buildHostTelemetryDeckRuntimeSnippet();
  const marker = 'return {\n    applyConfig(nextCfg)';
  assert.equal(snippet.includes(marker), true, 'runtime snippet must expose return { applyConfig(nextCfg) } boundary');
  const instrumented = snippet.replace(
    marker,
    `return {
    __probe: () => ({
      panelOpen,
      panelPinned,
      pureOptics,
      normalizedModel,
      buildNormalizedModel,
      hasSyncedQuotaPct,
      setOverviewRaw: (v) => { overviewRaw = v; },
      setVoiceQuota: (v) => { window.__geminekoVoice = v ? { getQuotaContextState: () => v } : null; },
    }),
    applyConfig(nextCfg)`,
  );

  const sandbox = {
    window: windowMock,
    document: documentMock,
    localStorage: {
      getItem: (k) => (storageMap.has(k) ? storageMap.get(k) : null),
      setItem: (k, v) => { storageMap.set(k, String(v)); },
      removeItem: (k) => { storageMap.delete(k); },
    },
    navigator: { language: 'zh-CN' },
    MutationObserver: class { observe() {} disconnect() {} },
    AbortController: class { constructor() { this.signal = {}; } abort() {} },
    fetch: typeof fetchImpl === 'function' ? fetchImpl : (async () => ({ ok: false, json: async () => ({}) })),
    setTimeout: scheduleTimer,
    clearTimeout: cancelTimer,
    requestAnimationFrame: (cb) => {
      const id = nextRafId++;
      rafQueue.set(id, cb);
      return id;
    },
    cancelAnimationFrame: (id) => { rafQueue.delete(id); },
    Date: class extends Date {
      static now() { return nowMs; }
    },
    Math,
    JSON,
    Number,
    String,
    Boolean,
    Array,
    Object,
    Set,
    Map,
    RegExp,
    Error,
    Promise,
  };
  sandbox.window.window = windowMock;
  sandbox.window.document = documentMock;
  sandbox.window.localStorage = sandbox.localStorage;

  vm.runInNewContext(`${instrumented}\nglobalThis.__initTd = initHostTelemetryDeckEngine;`, sandbox);
  let curActivity = { ...activity };
  const engine = sandbox.__initTd({
    server,
    initialConfig,
    getActivity: () => curActivity,
    getConversationId: () => 'conv-test-1',
  });

  return {
    engine,
    probe: () => engine.__probe(),
    document: documentMock,
    window: windowMock,
    storage: storageMap,
    composerCard,
    composerWrapper,
    outerScrollBox,
    dockEl,
    setReducedMotion: (v) => { isReduced = Boolean(v); },
    setActivity: (nextAct) => {
      curActivity = { ...nextAct };
      engine.onActivity(curActivity);
    },
    advanceTime,
    flushRaf,
    getTrigger: () => documentMock.getElementById('gemineko-telemetry-deck-trigger'),
    getPanel: () => documentMock.getElementById('gemineko-telemetry-deck-panel'),
    getInspectorModal: () => documentMock.getElementById('gemineko-telemetry-context-inspector'),
    dispatchWindow: (t, evInit = {}) => {
      const ev = { type: t, preventDefault() {}, stopPropagation() {}, ...evInit };
      for (const fn of (winListeners.get(t) || [])) fn(ev);
    },
  };
}

test('telemetry-deck slot metadata, registry.json and legacy ID aliases normalize losslessly', async () => {
  const tdSlot = WIDGET_SLOT_MAP.get('telemetry-deck');
  assert.ok(tdSlot, 'telemetry-deck slot must exist in WIDGET_SLOT_CATALOG');
  assert.equal(WIDGET_SLOT_CATALOG.length, 17);
  assert.equal(tdSlot.defaultPackId, 'official-td-holo-cone');
  assert.deepEqual([...tdSlot.allowedRenderers], [
    'holo-cone',
    'holo-prism',
    'holo-nebula',
    'archive-console',
    'custom-css',
    'native',
  ]);

  const expectedOfficialIds = [
    'official-td-holo-cone',
    'official-td-holo-prism',
    'official-td-holo-nebula',
    'official-td-archive-console',
  ];
  for (const id of expectedOfficialIds) {
    assert.equal(OFFICIAL_BUILTIN_WIDGET_IDS.has(id), true, `missing official id: ${id}`);
  }
  for (const retiredId of ['official-td-astral-orrery', 'official-td-neko-bridge', 'official-td-chronograph-hud']) {
    assert.equal(OFFICIAL_BUILTIN_WIDGET_IDS.has(retiredId), false, `retired id should not be active builtin: ${retiredId}`);
  }

  // registry.json check
  const regRaw = JSON.parse(readRepoFile('widgets/registry.json'));
  const tdRegPacks = (regRaw.widgets || []).filter((w) => w.slot === 'telemetry-deck');
  assert.equal(tdRegPacks.length, 4);
  assert.deepEqual(
    tdRegPacks.map((w) => [w.id, w.renderer]),
    [
      ['official-td-holo-cone', 'holo-cone'],
      ['official-td-holo-prism', 'holo-prism'],
      ['official-td-holo-nebula', 'holo-nebula'],
      ['official-td-archive-console', 'archive-console'],
    ],
  );

  // Pack ID & renderer normalization mapping
  const aliasPairs = [
    ['official-td-astral-orrery', 'official-td-holo-cone', 'holo-cone'],
    ['astral-orrery', 'official-td-holo-cone', 'holo-cone'],
    ['official-td-neko-bridge', 'official-td-holo-prism', 'holo-prism'],
    ['neko-bridge', 'official-td-holo-prism', 'holo-prism'],
    ['official-td-chronograph-hud', 'official-td-holo-nebula', 'holo-nebula'],
    ['chronograph-hud', 'official-td-holo-nebula', 'holo-nebula'],
  ];
  for (const [legacyInput, expectedPackId, expectedRenderer] of aliasPairs) {
    assert.equal(normalizeTelemetryDeckPackId(legacyInput), expectedPackId);
    assert.equal(normalizeStoreTelemetryRenderer(legacyInput), expectedRenderer);
    assert.equal(telemetryRuntime.normalizeTelemetryDeckRenderer(legacyInput), expectedRenderer);

    const cfg = sanitizeHostThemeConfig({ widgetSlots: { 'telemetry-deck': legacyInput } });
    assert.equal(cfg.widgetSlots['telemetry-deck'], expectedPackId, `sanitizeHostThemeConfig failed for ${legacyInput}`);
  }

  assert.equal(DEFAULT_HOST_THEME_CONFIG.widgetSlots['telemetry-deck'], 'official-td-holo-cone');
  assert.equal(telemetryRuntime.normalizeTelemetryDeckRenderer('archive-console'), 'archive-console');
  assert.equal(telemetryRuntime.normalizeTelemetryDeckRenderer('native'), 'native');

  // WidgetPackManager resolves legacy IDs seamlessly
  const tmp = makeTmpDir();
  try {
    const mgr = createWidgetPackManager({
      widgetsDir: path.join(tmp, 'widgets'),
      disableNetwork: true,
    });
    assert.equal(mgr.getPackById('official-td-astral-orrery')?.id, 'official-td-holo-cone');
    assert.equal(mgr.getPackById('neko-bridge')?.id, 'official-td-holo-prism');
    assert.equal(mgr.getPackById('chronograph-hud')?.id, 'official-td-holo-nebula');

    const resolved = mgr.resolveActiveWidgetPacks({ 'telemetry-deck': 'official-td-neko-bridge' });
    assert.equal(resolved['telemetry-deck']?.id, 'official-td-holo-prism');
    assert.equal(resolved['telemetry-deck']?.renderer, 'holo-prism');

    // GWIDGET1 share code with legacy renderer seamlessly upgrades on decode
    const legacyShare = encodeWidgetShareCode({
      schemaVersion: 1,
      id: 'community-holo-remix',
      slot: 'telemetry-deck',
      name: '社区光锥改版',
      renderer: 'astral-orrery',
      author: 'Tester',
    });
    assert.equal(legacyShare.ok, true);
    const decoded = decodeWidgetShareCode(legacyShare.shareCode);
    assert.equal(decoded.ok, true);
    assert.equal(decoded.pack.renderer, 'holo-cone');
    assert.equal(decoded.warnings.length, 0);

    const encodedOfficialLegacy = encodeWidgetShareCode({
      schemaVersion: 1,
      id: 'official-td-chronograph-hud',
      slot: 'telemetry-deck',
      name: '星云场改版',
      renderer: 'chronograph-hud',
      author: 'Tester',
    });
    assert.equal(encodedOfficialLegacy.ok, true);
    const decodedOfficialRemix = decodeWidgetShareCode(encodedOfficialLegacy.shareCode);
    assert.equal(decodedOfficialRemix.ok, true);
    assert.equal(decodedOfficialRemix.pack.id, 'remix-td-holo-nebula');
    assert.equal(decodedOfficialRemix.pack.renderer, 'holo-nebula');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('MCP theme-studio-server normalizes legacy telemetry-deck IDs in slot switching, patching and sharing', async () => {
  const tmp = makeTmpDir();
  try {
    const mcp = createThemeStudioHandler({
      endpointPath: path.join(tmp, 'no-live.json'),
      themeConfigPath: path.join(tmp, 'theme-config.json'),
      themePacksDir: path.join(tmp, 'themes'),
      widgetsDir: path.join(tmp, 'widgets'),
    });

    const sw1 = await mcp.callTool('theme_studio_set_widget_slot', {
      slot: 'telemetry-deck',
      widgetId: 'astral-orrery',
    });
    assert.equal(sw1.ok, true);
    assert.equal(sw1.widgetSlots['telemetry-deck'], 'official-td-holo-cone');

    const patchRes = await mcp.callTool('theme_studio_patch_theme', {
      name: '全息测试皮肤',
      widgetSlots: { 'telemetry-deck': 'official-td-chronograph-hud' },
    });
    assert.equal(patchRes.ok, true);
    assert.equal(patchRes.widgetSlots['telemetry-deck'], 'official-td-holo-nebula');

    const expLegacy = await mcp.callTool('theme_studio_export_widget_share', {
      widgetId: 'official-td-neko-bridge',
    });
    assert.equal(expLegacy.ok, true);
    assert.equal(expLegacy.sourceWidgetId, 'official-td-holo-prism');
    assert.match(expLegacy.shareCode, /^GWIDGET1:/);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('unsynced quota 0% false-alert regression: residual 0 without synced:true stays unsynced and never alerts', () => {
  const harness = createTelemetryRuntimeHarness({
    cachedOverview: {
      current: { contextPct: 24 },
      quota: {
        synced: false,
        fiveHourRemainingPct: null,
        weeklyRemainingPct: null,
        remainingPct: 0,
        effectiveRemainingPct: 0,
      },
    },
    voiceQuotaSnapshot: {
      quotaRemainingPct: 0,
      fiveHourRemainingPct: null,
      weeklyRemainingPct: null,
    },
    activity: { active: false, contextTokens: 120_000, contextLimit: 500_000, tokenRatio: 0.24, role: 'neon' },
  });

  try {
    const p1 = harness.probe();
    const m1 = p1.normalizedModel;
    assert.equal(m1.quota.synced, false, 'synced:false with residual 0 must stay unsynced');
    assert.equal(m1.quota.fiveHourRemainingPct, null);
    assert.equal(m1.quota.weeklyRemainingPct, null);
    assert.equal(m1.quota.effectiveRemainingPct, null, 'effectiveRemainingPct must remain null when unsynced');
    assert.equal(m1.quota.state, 'unsynced');
    assert.equal(m1.isAlert, false, 'unsynced residual 0 must never trigger isAlert');

    // Trigger & rendered panel must not show false alert or 0% quota
    const trig = harness.getTrigger();
    assert.equal(trig.classList.contains('is-alert'), false);
    trig.dispatch('click');
    const panel = harness.getPanel();
    const bodyHtml = panel.querySelector(':scope > .gk-holo-body-slot').innerHTML;
    const barHtml = panel.querySelector(':scope > .gk-holo-bar-slot').innerHTML;
    assert.match(bodyHtml, /待同步/);
    assert.match(bodyHtml, /相位失锁/);
    assert.match(bodyHtml, /data-td-sync-quota/);
    assert.doesNotMatch(barHtml, /配额低余量/);

    // Case 2: No synced flag at all, only null pools + residual 0
    p1.setOverviewRaw({
      current: { contextPct: 31 },
      quota: {
        fiveHourRemainingPct: null,
        weeklyRemainingPct: null,
        remainingPct: 0,
      },
    });
    const m2 = p1.buildNormalizedModel();
    assert.equal(m2.quota.synced, false);
    assert.equal(m2.quota.effectiveRemainingPct, null);
    assert.equal(m2.isAlert, false);

    // Case 3: Unsynced residual 0 + context >= 85% -> isAlert triggers solely for context, quota still unsynced
    p1.setOverviewRaw({
      current: { contextPct: 88 },
      quota: {
        fiveHourRemainingPct: null,
        weeklyRemainingPct: null,
        remainingPct: 0,
      },
    });
    harness.setActivity({ active: false, contextTokens: 440_000, contextLimit: 500_000, tokenRatio: 0.88, role: 'neon' });
    const m3 = harness.probe().normalizedModel;
    assert.equal(m3.quota.synced, false);
    assert.equal(m3.quota.effectiveRemainingPct, null);
    assert.equal(m3.isAlert, true, 'context >= 85% must still trigger context alert');
    assert.match(m3.commentary, /88%|压缩/);

    // Case 4: Upstream synced:true + residual 0 with null pools must STILL be discarded as unsynced noise
    const upstreamNoiseVoiceQ = {
      synced: true,
      quotaRemainingPct: 0,
      fiveHourRemainingPct: null,
      weeklyRemainingPct: null,
    };
    p1.setVoiceQuota(upstreamNoiseVoiceQ);
    p1.setOverviewRaw({
      current: { contextPct: 24 },
      quota: {
        synced: true,
        fiveHourRemainingPct: null,
        weeklyRemainingPct: null,
        effectiveRemainingPct: 0,
        groups: {
          gemini: {
            effectiveRemainingPct: 0,
            fiveHourRemainingPct: null,
            weeklyRemainingPct: null,
          },
        },
      },
    });
    harness.setActivity({ active: false, contextTokens: 120_000, contextLimit: 500_000, tokenRatio: 0.24, role: 'neon' });
    const mUpstreamNoise = harness.probe().normalizedModel;
    assert.equal(mUpstreamNoise.quota.synced, false, 'synced:true with null pools and residual 0 must stay unsynced');
    assert.equal(mUpstreamNoise.quota.effectiveRemainingPct, null);
    assert.equal(mUpstreamNoise.isAlert, false);

    // Case 5: Genuine single-pool 0% exhaustion (fiveHourRemainingPct: 0) DOES mark synced & alerts
    p1.setVoiceQuota(null);
    p1.setOverviewRaw({
      current: { contextPct: 24 },
      quota: {
        synced: true,
        fiveHourRemainingPct: 0,
        weeklyRemainingPct: 60,
      },
    });
    const mGenuineZero = p1.buildNormalizedModel();
    assert.equal(mGenuineZero.quota.synced, true);
    assert.equal(mGenuineZero.quota.fiveHourRemainingPct, 0);
    assert.equal(mGenuineZero.quota.effectiveRemainingPct, 0);
    assert.equal(mGenuineZero.quota.state, 'low');
    assert.equal(mGenuineZero.isAlert, true);

    // Case 6: Legitimately synced low quota DOES mark synced & alerts
    p1.setOverviewRaw({
      current: { contextPct: 24 },
      quota: {
        synced: true,
        fiveHourRemainingPct: 15,
        weeklyRemainingPct: 72,
      },
    });
    const m4 = p1.buildNormalizedModel();
    assert.equal(m4.quota.synced, true);
    assert.equal(m4.quota.effectiveRemainingPct, 15);
    assert.equal(m4.quota.state, 'low');
    assert.equal(m4.isAlert, true);

    // Case 7: hasSyncedQuotaPct guard checks
    const { hasSyncedQuotaPct } = harness.probe();
    assert.equal(hasSyncedQuotaPct(null), false);
    assert.equal(hasSyncedQuotaPct({ quotaRemainingPct: 0 }), false);
    assert.equal(hasSyncedQuotaPct(upstreamNoiseVoiceQ), false);
    assert.equal(hasSyncedQuotaPct({ synced: false, fiveHourRemainingPct: 60 }), false);
    assert.equal(hasSyncedQuotaPct({ fiveHourRemainingPct: 60 }), true);
    assert.equal(hasSyncedQuotaPct({ synced: true, fiveHourRemainingPct: 0 }), true);
    assert.equal(hasSyncedQuotaPct({ quotaRemainingPct: 45 }), true);
  } finally {
    harness.engine.unmount();
  }
});

test('corner-star takeover, off-axis beam projection and 3 holographic paradigms', () => {
  assert.deepEqual([...HOLO_PARADIGM_IDS], ['holo-cone', 'holo-prism', 'holo-nebula']);
  assert.ok(Array.isArray(telemetryRuntime.TELEMETRY_DECK_PACK_META));
  assert.equal(telemetryRuntime.TELEMETRY_DECK_PACK_META.length, 5);
  assert.deepEqual(
    telemetryRuntime.TELEMETRY_DECK_PACK_META.map((p) => p.id),
    ['holo-cone', 'holo-prism', 'holo-nebula', 'archive-console', 'native'],
  );

  const snippet = telemetryRuntime.buildHostTelemetryDeckRuntimeSnippet();
  assert.equal(typeof snippet, 'string');
  assert.ok(snippet.length > 5000);
  new vm.Script(`(() => { ${snippet} })()`, { filename: 'holo-telemetry-deck-runtime.js' });

  const slotSnippet = getThemeWidgetSlotsSnippet();
  new vm.Script(`(() => { ${slotSnippet} })()`, { filename: 'theme-widget-slots.js' });
  assert.match(slotSnippet, /official-td-holo-cone/);
  assert.match(slotSnippet, /official-td-astral-orrery/);

  // Runtime DOM mount & native restore check
  const harness = createTelemetryRuntimeHarness({ withComposerCard: true });
  try {
    const trig = harness.getTrigger();
    assert.ok(trig, 'trigger must be mounted');
    assert.equal(trig.parentElement, harness.composerCard, 'trigger must mount inside .surface-composer-card');
    assert.equal(trig.getAttribute('data-gk-td-mount'), 'corner-star');
    assert.equal(harness.composerCard.style.position, 'relative');
    assert.equal(harness.composerCard.getAttribute('data-gk-td-pos-patched'), '1');
    assert.equal(harness.document.documentElement.getAttribute('data-gk-td-corner-star'), '1');

    // Switch to native cleans up corner-star attribute & trigger
    harness.engine.applyConfig({ widgetSlots: { 'telemetry-deck': 'native' } });
    assert.equal(harness.document.documentElement.getAttribute('data-gk-td-corner-star'), null);
    assert.equal(harness.getTrigger(), null);
    assert.equal(harness.composerCard.getAttribute('data-gk-td-pos-patched'), null);
  } finally {
    harness.engine.unmount();
  }

  // Source contracts for corner-star takeover, off-axis beam geometry & 3 paradigms
  const themeCssBaseSrc = readRepoFile('src/cdp/theme/theme-css-base.mjs');
  const renderersSnippet = buildHoloRenderersSnippet();
  const runtimeSrc = readRepoFile('src/cdp/host-telemetry-deck-runtime.mjs');
  const combinedRuntime = `${runtimeSrc}\n${renderersSnippet}`;

  assert.match(
    themeCssBaseSrc,
    /html\[data-gk-td-corner-star="1"\]\s*\.surface-composer-card::after\s*\{[\s\S]*?opacity:\s*0\s*!important/,
    'theme-css-base.mjs must hide static pseudo star when corner-star takeover is active',
  );
  assert.match(combinedRuntime, /data-gk-td-corner-star/);
  assert.match(combinedRuntime, /findComposerCard/);
  assert.match(combinedRuntime, /createHoloBeamCanvasEngine/);
  assert.match(combinedRuntime, /BEAM_CANVAS_ID/);
  assert.match(combinedRuntime, /syncBeamOverlay/);
  assert.match(combinedRuntime, /lastBeamGeom\s*=\s*\{\s*sx,\s*sy,\s*ax,\s*ay,\s*bx,\s*by,\s*cx,\s*cy\s*\}/);
  assert.match(combinedRuntime, /effectiveParadigm\s*=\s*\(r\s*===\s*'holo-prism'\s*\|\|\s*r\s*===\s*'holo-nebula'\)\s*\?\s*r\s*:\s*'holo-cone'/);

  // 3 holographic paradigms & distinct DOM structures
  assert.match(combinedRuntime, /gk-hc-stage/);
  assert.match(combinedRuntime, /gk-holo-cone-canvas/);
  assert.match(combinedRuntime, /gk-hp-stage/);
  assert.match(combinedRuntime, /gk-hp-carousel/);
  assert.match(combinedRuntime, /gk-hp-facet/);
  assert.match(combinedRuntime, /gk-hn-stage/);
  assert.match(combinedRuntime, /gk-hn-tether-svg/);
  assert.match(combinedRuntime, /gk-hn-node/);

  // Emitter, pure optics toggle & pin beacon
  assert.match(combinedRuntime, /gk-td-trig-emitter/);
  assert.match(combinedRuntime, /gk-td-trig-beam/);
  assert.match(combinedRuntime, /data-td-pure-optics/);
  assert.match(combinedRuntime, /data-gk-pure-optics/);
  assert.match(combinedRuntime, /data-td-pin-toggle/);
  assert.match(combinedRuntime, /data-td-pin-close/);
  assert.match(combinedRuntime, /gk-pin-metrics/);
  assert.match(combinedRuntime, /相位失锁/);
  assert.match(combinedRuntime, /待同步/);
  assert.match(combinedRuntime, /data-td-sync-quota/);
  assert.doesNotMatch(renderersSnippet, /effectiveRemainingPct\s*\|\|\s*0\b/);
});

test('hover-open, beam-corridor grace, click-to-pin anti-deadlock and leave-delay close state machine', () => {
  const harness = createTelemetryRuntimeHarness();
  try {
    const trig = harness.getTrigger();
    assert.equal(harness.probe().panelOpen, false);

    // 1. Hover trigger -> 110ms debounce -> opens unpinned preview
    trig.dispatch('mouseenter');
    harness.advanceTime(80);
    assert.equal(harness.probe().panelOpen, false, 'panel must wait for 110ms hover delay');
    harness.advanceTime(35);
    assert.equal(harness.probe().panelOpen, true, 'panel must open after 110ms hover');
    assert.equal(harness.probe().panelPinned, false, 'hover open must stay unpinned preview');

    // 2. Click while in hover preview -> locks panelPinned=true WITHOUT closing (anti-deadlock)
    trig.dispatch('click');
    assert.equal(harness.probe().panelOpen, true, 'clicking from hover preview must NOT close panel');
    assert.equal(harness.probe().panelPinned, true, 'clicking from hover preview must lock panelPinned=true');

    // 3. Mouse leave while pinned must NOT close after 320ms
    trig.dispatch('mouseleave');
    harness.advanceTime(400);
    assert.equal(harness.probe().panelOpen, true, 'pinned panel must stay open on mouseleave');

    // 4. Second click while pinned -> closes panel
    trig.dispatch('click');
    assert.equal(harness.probe().panelOpen, false, 'second click while pinned must close panel');
    assert.equal(harness.probe().panelPinned, false);

    // 5. Hover preview -> mouseleave -> entering panel cancels close -> panel mouseleave closes after 320ms
    trig.dispatch('mouseenter');
    harness.advanceTime(120);
    assert.equal(harness.probe().panelOpen, true);
    assert.equal(harness.probe().panelPinned, false);

    trig.dispatch('mouseleave');
    harness.advanceTime(150);
    const panel = harness.getPanel();
    panel.dispatch('mouseenter');
    harness.advanceTime(300);
    assert.equal(harness.probe().panelOpen, true, 'entering panel during grace window must cancel close');

    panel.dispatch('mouseleave');
    harness.advanceTime(250);
    assert.equal(harness.probe().panelOpen, true, 'panel must wait full 320ms grace before closing');
    harness.advanceTime(100);
    assert.equal(harness.probe().panelOpen, false, 'unpinned panel must close after 320ms leave grace');
  } finally {
    harness.engine.unmount();
  }

  // Source assertions for interaction wiring
  const runtimeSrc = readRepoFile('src/cdp/host-telemetry-deck-runtime.mjs');
  const renderersSrc = readRepoFile('src/cdp/telemetry-holo/holo-renderers.mjs');
  assert.match(runtimeSrc, /scheduleHoverOpen/);
  assert.match(runtimeSrc, /scheduleHoverClose/);
  assert.match(runtimeSrc, /isPointInBeamCorridor/);
  assert.match(runtimeSrc, /Math\.hypot/);
  assert.match(runtimeSrc, /findRightMascotLeftEdge/);
  assert.match(runtimeSrc, /panelPinned/);
  assert.match(runtimeSrc, /handleTriggerWheel/);
  assert.match(runtimeSrc, /mouseenter/);
  assert.match(runtimeSrc, /mouseleave/);
  assert.match(renderersSrc, /data-td-lock-toggle/);
});

test('high-readability optical filter film, typography >=11px, CSS compliance, Canvas perf and anti-exaggeration rules', () => {
  const css = buildHoloOpticsCss({
    TRIGGER_ID: 'gemineko-telemetry-deck-trigger',
    PANEL_ID: 'gemineko-telemetry-deck-panel',
    PIN_ID: 'gemineko-telemetry-pin',
    ARCHIVE_DRAWER_ID: 'gemineko-telemetry-archive-drawer',
    TOOLTIP_ID: 'gemineko-telemetry-tooltip',
    BEAM_CANVAS_ID: 'gemineko-telemetry-beam-canvas',
  });

  // No bare transition: all, bare magic z-index, :has(), or cursor: grab / grabbing
  assert.equal(/transition\s*:\s*all\b/i.test(css), false, 'holo-optics-css must not contain transition: all');
  assert.equal(/:has\s*\(/i.test(css), false, 'holo-optics-css must not contain :has()');
  assert.equal(/z-index\s*:\s*(99999|2147483647)\b/.test(css), false, 'holo-optics-css must not hardcode bare z-index 99999/2147483647');
  assert.equal(/cursor\s*:\s*grab(?:bing)?\b/i.test(css), false, 'holo-optics-css must not contain cursor: grab/grabbing');

  // Dark & light frameless optical filter film + corner-star inner top slot + off-axis beam canvas CSS + Holo Status Ribbon + anti-collision speed cells
  assert.match(css, /#gemineko-telemetry-deck-panel\s*\{[\s\S]*?width\s*:\s*min\(1160px,\s*calc\(100vw\s*-\s*36px\)\)[\s\S]*?border\s*:\s*none\s*!important[\s\S]*?box-shadow\s*:\s*none\s*!important/i);
  assert.match(css, /#gemineko-telemetry-deck-panel\[data-gk-pure-optics="1"\]\s*\{[\s\S]*?width\s*:\s*min\(1000px,\s*calc\(100vw\s*-\s*36px\)\)/i);
  assert.match(css, /#gemineko-telemetry-deck-panel::before\s*\{[\s\S]*?rgba\(8,\s*12,\s*24,\s*0\.94\)[\s\S]*?backdrop-filter\s*:\s*blur\(26px\)\s+saturate\(1\.2\)/i);
  assert.match(css, /#gemineko-telemetry-deck-panel\[data-gk-td-scheme="light"\]::before\s*\{[\s\S]*?rgba\(248,\s*250,\s*255,\s*0\.96\)[\s\S]*?backdrop-filter\s*:\s*blur\(26px\)\s+saturate\(1\.2\)/i);
  assert.match(css, /\.gk-hc-zone-full\s*\{[^}]*justify-content\s*:\s*flex-start/i);
  assert.equal(/\.gk-hc-zone-full\s*\{[^}]*justify-content\s*:\s*space-between/i.test(css), false, '.gk-hc-zone-full must not tear internal layout apart with space-between');
  assert.match(css, /\.gk-holo-seg-btn\s*\{[^}]*white-space\s*:\s*nowrap/i);
  assert.match(css, /\.gk-holo-rtab\s*\{[^}]*white-space\s*:\s*nowrap/i);
  assert.match(css, /\.gk-hc-stage\s+\.gk-holo-spec-ray\s*\{[^}]*grid-template-areas\s*:\s*"name beam val"/i);
  assert.match(css, /\.gk-holo-num-xl\s*\{[\s\S]*?text-shadow\s*:\s*none/i);
  assert.match(css, /\.gk-holo-ledger-cell\s+\.gk-holo-speed-k[\s\S]*?text-overflow\s*:\s*clip/i);
  assert.match(css, /\[data-gk-td-mount="corner-star"\][\s\S]*?top\s*:\s*6px\s*;[\s\S]*?right\s*:\s*10px\s*;[\s\S]*?bottom\s*:\s*auto\s*;[\s\S]*?max-width\s*:\s*calc\(100%\s*-\s*20px\)/);
  assert.match(css, /html\[data-gk-td-corner-star="1"\]\s*\.surface-composer-card\s*\{[\s\S]*?padding-top\s*:\s*34px\s*!important/i);
  assert.equal(/bottom\s*:\s*calc\(100%\s*\+\s*6px\)/.test(css), false, 'corner-star must not overflow outside composer top');
  assert.match(css, /#gemineko-telemetry-deck-panel\[data-gk-td-vcompact="1"\]\s*\{[\s\S]*?max-height\s*:\s*calc\(100vh\s*-\s*28px\)[\s\S]*?overflow-y\s*:\s*auto[\s\S]*?overscroll-behavior\s*:\s*contain[\s\S]*?border\s*:\s*none\s*!important[\s\S]*?box-shadow\s*:\s*none\s*!important/i);
  assert.match(css, /\.gk-td-trig-ribbon[\s\S]*?border-radius\s*:\s*999px/);
  assert.match(css, /@media\s*\(\s*max-width\s*:\s*680px\s*\)[\s\S]*?\.gk-td-seg-tok/);
  assert.match(css, /\.gk-holo-speed-cell\s*\{[\s\S]*?min-width\s*:\s*0[\s\S]*?overflow\s*:\s*hidden/);
  assert.match(css, /#gemineko-telemetry-beam-canvas[\s\S]*?pointer-events\s*:\s*none/);
  assert.match(css, /--holo-font-sans[\s\S]*?Inter/);
  assert.match(css, /--holo-font-mono[\s\S]*?JetBrains Mono/);
  assert.match(css, /font-variant-numeric\s*:\s*tabular-nums/);

  // Required tokens, scroll containment, transparent trigger & reduced motion
  assert.match(css, /--gk-z-popover/);
  assert.match(css, /--gk-z-drawer/);
  assert.match(css, /--gk-z-tooltip/);
  assert.match(css, /overscroll-behavior\s*:\s*contain/i);
  assert.match(css, /@media\s*\(\s*prefers-reduced-motion\s*:\s*reduce\s*\)/i);
  assert.match(css, /#gemineko-telemetry-deck-trigger[\s\S]*?background\s*:\s*transparent/);

  // Strict >= 11px typography floor across CSS and SVG renderers
  const cssSrc = readRepoFile('src/cdp/telemetry-holo/holo-optics-css.mjs');
  const renderersSrc = readRepoFile('src/cdp/telemetry-holo/holo-renderers.mjs');
  const runtimeSrc = readRepoFile('src/cdp/host-telemetry-deck-runtime.mjs');

  for (const [label, src] of [
    ['holo-optics-css.mjs', cssSrc],
    ['holo-renderers.mjs', renderersSrc],
  ]) {
    for (const m of src.matchAll(/font-size\s*[:=]\s*['"]?([0-9.]+)(?:px)?['"]?/gi)) {
      const px = Number(m[1]);
      const ctxSlice = src.slice(Math.max(0, m.index - 220), m.index + m[0].length);
      const isRibbonMicroLabel = label === 'holo-optics-css.mjs' && px === 10 && /\.gk-td-trig-lbl\b/.test(ctxSlice);
      assert.ok(px >= 11 || isRibbonMicroLabel, `${label} has font-size ${px}px (< 11px floor) near "${m[0]}"`);
    }
  }
  assert.match(cssSrc, /\.gk-td-trig-lbl\s*\{[\s\S]*?font-size:\s*10px;[\s\S]*?opacity:\s*0\.72;/);
  assert.match(cssSrc, /\.gk-td-trig-val\s*\{[\s\S]*?font-weight:\s*700;[\s\S]*?font-variant-numeric:\s*tabular-nums;/);
  assert.match(cssSrc, /\[data-gk-td-ribbon-tier="tight"\]/);
  assert.match(cssSrc, /\[data-gk-td-ribbon-tier="narrow"\]/);
  assert.match(cssSrc, /\[data-gk-td-ribbon-tier="compact"\]/);
  assert.match(cssSrc, /\[data-gk-td-ribbon-tier="minimal"\]/);

  // Canvas performance constraints
  assert.equal(/cursor\s*:\s*grab(?:bing)?\b/i.test(runtimeSrc), false, 'host-telemetry-deck-runtime must not contain cursor: grab/grabbing');
  assert.match(runtimeSrc, /createGkCanvasPerfHelpers|buildCanvasPerfHelpersSnippet/);
  assert.match(renderersSrc, /clampCanvasDpr/);
  assert.match(renderersSrc, /clampFrameDt/);
  assert.match(renderersSrc, /createObjectPool/);
  assert.match(renderersSrc, /document\.hidden/);
  assert.equal(/\.shadowBlur\s*=/.test(renderersSrc), false, 'holo-renderers hot loop must not assign ctx.shadowBlur');
  assert.equal(/activePhotons\.splice\s*\(/.test(renderersSrc), false, 'holo-renderers photon loop must use O(1) swap-pop instead of .splice(');

  // Anti-exaggeration copy checks across registry, holo modules & spec
  const reg = JSON.parse(readRepoFile('widgets/registry.json'));
  const tdRegText = JSON.stringify((reg.widgets || []).filter((w) => w.slot === 'telemetry-deck'));
  const specText = readRepoFile('.agents/specs/20261202-holographic-telemetry-deck.md');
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
  for (const [label, content] of [
    ['widgets/registry.json (telemetry-deck)', tdRegText],
    ['holo-optics-css.mjs', cssSrc],
    ['holo-renderers.mjs', renderersSrc],
    ['host-telemetry-deck-runtime.mjs', runtimeSrc],
    ['.agents/specs/20261202-holographic-telemetry-deck.md', specText],
  ]) {
    for (const pattern of forbiddenPatterns) {
      assert.equal(pattern.test(content), false, `${label} must not contain exaggerated term matching ${pattern}`);
    }
  }
});

test('positionMainPanel elevates above #gemineko-cdp-composer-dock sprite/capsule and clamps safely', () => {
  // 1. Visible dock sprite protruding above composer card: panel bottom must clear dockTop - 20
  const dockHarness = createTelemetryRuntimeHarness({
    server: 'http://127.0.0.1:4199',
    panelHeight: 340,
    viewport: { innerWidth: 1280, innerHeight: 800 },
    composerRect: { left: 320, top: 650, right: 992, bottom: 760, width: 672, height: 110 },
    composerDock: { left: 340, top: 590, width: 160, height: 60, spriteTop: 556, pillTop: 582, hidden: false },
  });
  try {
    dockHarness.getTrigger().dispatch('click');
    const panel = dockHarness.getPanel();
    const topPx = parseFloat(panel.style.top);
    const bottomPx = topPx + 340;
    assert.ok(Number.isFinite(topPx), 'panel.style.top must be numeric');
    assert.ok(topPx >= 10, `panel top (${topPx}) must stay inside safe viewport top`);
    assert.ok(bottomPx <= 556 - 20, `panel bottom (${bottomPx}) must clear dock sprite top (556 - 20 = 536)`);
    assert.ok(bottomPx < 650 - 44, `panel bottom (${bottomPx}) must clear composer top`);
    assert.equal(panel.getAttribute('data-gk-td-compact'), '0');
  } finally {
    dockHarness.engine.unmount();
  }

  // 2. Hidden dock falls back to composerTop - 44 clearance
  const hiddenDockHarness = createTelemetryRuntimeHarness({
    server: 'http://127.0.0.1:4199',
    panelHeight: 340,
    viewport: { innerWidth: 1280, innerHeight: 800 },
    composerRect: { left: 320, top: 650, right: 992, bottom: 760, width: 672, height: 110 },
    composerDock: { left: 340, top: 590, width: 160, height: 60, spriteTop: 556, hidden: true },
  });
  try {
    hiddenDockHarness.getTrigger().dispatch('click');
    const panel = hiddenDockHarness.getPanel();
    const topPx = parseFloat(panel.style.top);
    assert.equal(topPx + 340, 650 - 44, 'hidden dock should fall back to composerTop - 44 clearance');
  } finally {
    hiddenDockHarness.engine.unmount();
  }

  // 3. Tight / tall-panel viewport clamps top strictly >= 12 and <= vh - ph - 12 without clipping above screen, enables compact flags
  const narrowHarness = createTelemetryRuntimeHarness({
    server: 'http://127.0.0.1:4199',
    panelHeight: 680,
    viewport: { innerWidth: 580, innerHeight: 620 },
    composerRect: { left: 20, top: 530, right: 560, bottom: 600, width: 540, height: 70 },
    composerDock: { left: 32, top: 492, width: 140, height: 38, spriteTop: 472, hidden: false },
  });
  try {
    narrowHarness.getTrigger().dispatch('click');
    const panel = narrowHarness.getPanel();
    const topPx = parseFloat(panel.style.top);
    const clampedPh = Math.min(680, 620 - 28);
    assert.ok(topPx >= 12, `tight viewport panel top (${topPx}) must clamp >= 12`);
    assert.ok(topPx + clampedPh <= 620 - 12, `tight viewport panel bottom (${topPx + clampedPh}) must stay <= vh - 12`);
    assert.equal(panel.getAttribute('data-gk-td-compact'), '1', 'narrow panel (< 580px) must set data-gk-td-compact="1"');
    assert.equal(panel.getAttribute('data-gk-td-vcompact'), '1', 'tall panel (> vh - 28) must set data-gk-td-vcompact="1"');
  } finally {
    narrowHarness.engine.unmount();
  }

  // 4. Runtime source contracts for dock detection & elevation math
  const runtimeSrc = readRepoFile('src/cdp/host-telemetry-deck-runtime.mjs');
  assert.match(runtimeSrc, /function findComposerDockTopEdge\s*\(\)/);
  assert.match(runtimeSrc, /getElementById\('gemineko-cdp-composer-dock'\)/);
  assert.match(runtimeSrc, /anchorBottomLine\s*=\s*hasVisibleDock\s*\?\s*Math\.min\(composerTop,\s*dockTop\)\s*:\s*composerTop/);
  assert.match(runtimeSrc, /data-gk-td-compact/);
});

test('curved panoramic hologram, 4-layer naked-eye 3D depth parallax, popout sprite stage and pure-optics toggle', () => {
  const sampleOverview = {
    current: { contextPct: 24 },
    quota: { synced: true, fiveHourRemainingPct: 82, weeklyRemainingPct: 90 },
  };
  const harness = createTelemetryRuntimeHarness({
    server: 'http://127.0.0.1:4199',
    cachedOverview: sampleOverview,
    panelHeight: 360,
    viewport: { innerWidth: 1280, innerHeight: 800 },
    activity: { active: false, contextTokens: 120_000, contextLimit: 500_000, tokenRatio: 0.24, role: 'neon' },
  });

  try {
    harness.getTrigger().dispatch('click');
    const panel = harness.getPanel();
    const barSlot = panel.querySelector(':scope > .gk-holo-bar-slot');
    const bodySlot = panel.querySelector(':scope > .gk-holo-body-slot');

    // Initial ultrawide curved panoramic hologram + 3 data columns + 3D popout stage
    assert.equal(panel.getAttribute('data-gk-pure-optics'), '0');
    assert.equal(panel.getAttribute('data-gk-td-layout'), 'ultrawide');
    assert.ok(bodySlot.querySelector('.gk-hc-curved-grid'), 'Layer 0 curved grid must render');
    assert.ok(bodySlot.querySelector('.gk-hc-curve-arc-top .gk-hc-curve-arc-svg'), 'top curved SVG arc must render');
    assert.ok(bodySlot.querySelector('.gk-hc-curve-arc-bot .gk-hc-curve-arc-svg'), 'bottom curved SVG arc must render');
    const wingLeft = bodySlot.querySelector('.gk-hc-wing-left');
    const wingCenter = bodySlot.querySelector('.gk-hc-wing-center');
    const wingRight = bodySlot.querySelector('.gk-hc-wing-right');
    assert.ok(wingLeft, 'left curved wing must render');
    assert.ok(wingCenter, 'center data column must render');
    assert.ok(wingRight, 'right curved wing must render');
    assert.ok(wingLeft.querySelector('[data-hc-slot="quota"]'), 'left wing must host quota slot');
    assert.ok(wingLeft.querySelector('[data-hc-slot="roles"]'), 'left wing must host roles slot');
    assert.ok(wingCenter.querySelector('[data-hc-slot="prism"]'), 'center wing must host prism slot');
    assert.ok(wingRight.querySelector('[data-hc-slot="velocity"]'), 'right wing must host velocity slot');
    assert.ok(wingRight.querySelector('[data-hc-slot="terrain"]'), 'right wing must host terrain slot');

    const deckEl = bodySlot.querySelector('[data-hc-deck="1"]');
    assert.ok(deckEl && deckEl.classList.contains('has-3d-stage'), 'holo-cone deck must enable has-3d-stage');
    const stage3d = bodySlot.querySelector('.gk-holo-3d-stage');
    assert.ok(stage3d && !stage3d.classList.contains('is-empty'), '3D popout stage must render when spriteUrl is available');
    assert.ok(stage3d.querySelector('.gk-holo-3d-aura'));
    assert.ok(stage3d.querySelector('.gk-holo-3d-pop'));
    assert.ok(stage3d.querySelector('.gk-holo-3d-pedestal-ring'));
    const spriteImg = stage3d.querySelector('.gk-holo-3d-img');
    assert.ok(spriteImg, 'popout 3D sprite image must render');
    assert.match(spriteImg.getAttribute('src') || '', /gemineko-sprites\/holo\/neon\.png/i);
    assert.match(stage3d.querySelector('.gk-holo-3d-badge')?.textContent || '', /氖基米/);

    const widthWith3d = parseFloat(panel.style.width);
    assert.ok(widthWith3d >= 760 && widthWith3d <= 1160, `ultrawide 3D stage lane width (${widthWith3d}) should widen up to 1160px`);
    assert.ok(widthWith3d > panel.offsetHeight, `ultrawide panel width (${widthWith3d}) must exceed height (${panel.offsetHeight})`);

    // 3D pointermove parallax updates --holo-px/--holo-py/--holo-rx/--holo-ry and pointerleave resets them
    const rect = panel.getBoundingClientRect();
    panel.dispatch('pointermove', {
      clientX: rect.left + rect.width * 0.9,
      clientY: rect.top + rect.height * 0.2,
    });
    harness.flushRaf();
    const px = Number(panel.style['--holo-px']);
    const py = Number(panel.style['--holo-py']);
    const ry = parseFloat(panel.style['--holo-ry']);
    const rx = parseFloat(panel.style['--holo-rx']);
    assert.ok(px > 0.5 && px <= 1, `expected positive --holo-px, got ${px}`);
    assert.ok(py < -0.3 && py >= -1, `expected negative --holo-py, got ${py}`);
    assert.ok(ry > 2 && ry <= 4.5, `expected --holo-ry in (2, 4.5], got ${ry}`);
    assert.ok(rx > 1 && rx <= 3.6, `expected --holo-rx in (1, 3.6], got ${rx}`);
    const layersEl = bodySlot.querySelector('.gk-hc-layers');
    assert.equal(layersEl.style['--holo-rx'], panel.style['--holo-rx']);
    assert.equal(layersEl.style['--holo-ry'], panel.style['--holo-ry']);

    panel.dispatch('pointerleave');
    harness.flushRaf();
    assert.equal(panel.style['--holo-px'], '0.000');
    assert.equal(panel.style['--holo-py'], '0.000');
    assert.equal(panel.style['--holo-rx'], '0.00deg');
    assert.equal(panel.style['--holo-ry'], '0.00deg');

    // Role switch updates popout 3D sprite & badge
    harness.setActivity({ active: true, contextTokens: 150_000, contextLimit: 500_000, tokenRatio: 0.30, role: 'claude' });
    const updatedImg = bodySlot.querySelector('.gk-holo-3d-img');
    assert.match(updatedImg?.getAttribute('src') || '', /claude/i);
    assert.match(bodySlot.querySelector('.gk-holo-3d-badge')?.textContent || '', /克劳德|Claude/i);

    // 顶栏与底栏已彻底移除去容器化，星穹档案入口直接融入全息内容内
    assert.equal(barSlot.innerHTML.trim(), '', 'hologram panel must have no chrome header bar');
    const archiveLink = bodySlot.querySelector('[data-td-open-archive="1"]');
    assert.ok(archiveLink, 'archive link must be embedded organically inside hologram content');

    // Pure optics toggle still works cleanly via panel click handler & persists preference
    const syntheticPureBtn = {
      closest(sel) { return String(sel || '').includes('button') ? this : null; },
      getAttribute(k) { return k === 'data-td-pure-optics' ? '1' : null; },
    };
    panel.dispatch('click', { target: syntheticPureBtn });

    assert.equal(panel.getAttribute('data-gk-pure-optics'), '1');
    assert.equal(harness.probe().pureOptics, true);
    assert.equal(harness.probe().panelPinned, true);
    assert.equal(harness.storage.get('gemineko_telemetry_pure_optics_v1'), '1');
    assert.equal(bodySlot.querySelector('[data-hc-deck="1"]').classList.contains('has-3d-stage'), false);
    assert.equal(bodySlot.querySelector('[data-hc-slot="stage3d"]').classList.contains('is-empty'), true);
    assert.equal(bodySlot.querySelector('.gk-holo-3d-pop'), null, 'pure optics mode must hide 3D popout sprite');
    const widthPureOptics = parseFloat(panel.style.width);
    assert.ok(widthPureOptics >= 760 && widthPureOptics <= 1000, `pure optics ultrawide width (${widthPureOptics}) must fit in [760, 1000]`);

    // Toggling pure optics off restores 3D popout stage
    panel.dispatch('click', { target: syntheticPureBtn });
    assert.equal(panel.getAttribute('data-gk-pure-optics'), '0');
    assert.ok(bodySlot.querySelector('.gk-holo-3d-pop'), 'toggling pure optics off must restore 3D popout sprite');
  } finally {
    harness.engine.unmount();
  }

  // Reduced motion suppresses parallax tilt and offsets
  const reducedHarness = createTelemetryRuntimeHarness({
    server: 'http://127.0.0.1:4199',
    cachedOverview: sampleOverview,
    reducedMotion: true,
  });
  try {
    reducedHarness.getTrigger().dispatch('click');
    const panel = reducedHarness.getPanel();
    const rect = panel.getBoundingClientRect();
    panel.dispatch('pointermove', { clientX: rect.left + rect.width * 0.9, clientY: rect.top + 20 });
    reducedHarness.flushRaf();
    assert.equal(panel.style['--holo-px'] || '0', '0');
    assert.equal(panel.style['--holo-py'] || '0', '0');
  } finally {
    reducedHarness.engine.unmount();
  }

  // CSS & renderer contracts for curved screen, 4-layer translateZ, feathering mask & reduced motion
  const css = buildHoloOpticsCss({
    TRIGGER_ID: 'gemineko-telemetry-deck-trigger',
    PANEL_ID: 'gemineko-telemetry-deck-panel',
    PIN_ID: 'gemineko-telemetry-pin',
    ARCHIVE_DRAWER_ID: 'gemineko-telemetry-archive-drawer',
    TOOLTIP_ID: 'gemineko-telemetry-tooltip',
    BEAM_CANVAS_ID: 'gemineko-telemetry-beam-canvas',
  });
  const renderersSrc = readRepoFile('src/cdp/telemetry-holo/holo-renderers.mjs');

  assert.match(css, /#gemineko-telemetry-deck-panel\s*\{[\s\S]*?overflow\s*:\s*visible[\s\S]*?perspective\s*:\s*1200px/);
  assert.match(css, /#gemineko-telemetry-deck-panel::before\s*\{[\s\S]*?inset\s*:\s*-10px\s+-18px[\s\S]*?linear-gradient\(90deg,\s*transparent\s+0%[\s\S]*?mask-composite\s*:\s*intersect/);
  assert.match(css, /\.gk-hc-deck\.has-3d-stage\s*\{[\s\S]*?grid-template-columns\s*:\s*minmax\(206px,\s*0\.96fr\)\s+minmax\(268px,\s*1\.22fr\)\s+minmax\(232px,\s*1\.04fr\)\s+138px/);
  assert.match(css, /\.gk-hc-wing-left\s*\{[\s\S]*?transform\s*:\s*rotateY\(5deg\)\s+translateZ\(8px\)/);
  assert.match(css, /\.gk-hc-wing-center\s*\{[\s\S]*?transform\s*:\s*translateZ\(4px\)/);
  assert.match(css, /\.gk-hc-wing-right\s*\{[\s\S]*?transform\s*:\s*rotateY\(-5deg\)\s+translateZ\(8px\)/);
  assert.match(css, /\.gk-hc-curved-grid\s*\{[\s\S]*?translate3d\(calc\(var\(--holo-px,\s*0\)\s*\*\s*-4px\),\s*calc\(var\(--holo-py,\s*0\)\s*\*\s*-3px\),\s*-16px\)/);
  assert.match(css, /\.gk-hc-stage\s+\.gk-holo-ctx-segs\s*\{[\s\S]*?translate3d\(calc\(var\(--holo-px,\s*0\)\s*\*\s*5px\),\s*calc\(var\(--holo-py,\s*0\)\s*\*\s*4px\),\s*24px\)/);
  assert.match(css, /\.gk-holo-3d-stage\s*\{[\s\S]*?overflow\s*:\s*visible[\s\S]*?rotateY\(-7deg\)\s+translateZ\(14px\)/);
  assert.match(css, /\.gk-holo-3d-pop\s*\{[\s\S]*?overflow\s*:\s*visible[\s\S]*?translate3d\(calc\(var\(--holo-px,\s*0\)\s*\*\s*11px\),\s*calc\(var\(--holo-py,\s*0\)\s*\*\s*7px\),\s*46px\)/);
  assert.match(css, /#gemineko-telemetry-deck-panel\[data-gk-pure-optics="1"\]\s+\.gk-holo-3d-stage[\s\S]*?display\s*:\s*none\s*!important/);
  assert.match(css, /@media\s*\(\s*prefers-reduced-motion\s*:\s*reduce\s*\)\s*\{[\s\S]*?--holo-px:\s*0;[\s\S]*?\.gk-holo-3d-pop[\s\S]*?transform:\s*none\s*!important/);
  assert.match(css, /html\[data-gk-motion="off"\]\s+\.gk-holo-3d-pop[\s\S]*?transform:\s*none\s*!important/);

  assert.match(renderersSrc, /function buildHoloCurveArcSvg\(/);
  assert.match(renderersSrc, /function buildHolo3dStageHtml\(/);
  assert.match(renderersSrc, /gk-hc-curve-arc-top/);
  assert.match(renderersSrc, /gk-hc-curve-arc-bot/);
  assert.match(renderersSrc, /gk-holo-3d-stage/);
  assert.match(renderersSrc, /gk-holo-3d-pedestal-ring/);
});

test('velocity sparkline chart, 5h/weekly forecast pills and hover-to-switch week/month/3-month activity explorer', () => {
  const nowMs = Date.now();
  const sampleSeries = Array.from({ length: 24 }, (_, idx) => ({
    ts: nowMs - (23 - idx) * 300_000,
    label: String(13 + Math.floor(idx / 12)).padStart(2, '0') + ':' + String((idx % 12) * 5).padStart(2, '0'),
    tokens: (idx + 1) * 15_000,
    turns: idx % 3 + 1,
    tokPerMin: (idx + 1) * 3_000,
  }));
  const sampleHeatmap = Array.from({ length: 126 }, (_, idx) => {
    const d = new Date(nowMs - (125 - idx) * 86_400_000);
    const key = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    return { date: key, tokens: (idx % 7) * 50_000, turns: idx % 10, cacheHitPct: 80, level: idx % 5 };
  });

  const harness = createTelemetryRuntimeHarness({
    server: 'http://127.0.0.1:4199',
    cachedOverview: {
      current: { contextPct: 49, usedTokens: 245_000, contextLimit: 500_000 },
      quota: {
        synced: true,
        planTier: 'ultra',
        fiveHourRemainingPct: 86,
        weeklyRemainingPct: 81,
        fiveHourResetAtMs: nowMs + 3 * 3_600_000,
        weeklyResetAtMs: nowMs + 5 * 86_400_000,
        fiveHourForecast: {
          remainingPct: 86,
          usedPct: 14,
          burnRatePctPerHour: 7,
          etaToEmptyMs: 12 * 3_600_000,
          willExhaust: false,
          projectedTotalUsedPct: 35,
          projectedRemainingPct: 65,
          projectedOverPct: 0,
          basis: 'window-avg',
        },
        weeklyForecast: {
          remainingPct: 81,
          usedPct: 19,
          burnRatePctPerHour: 0.9,
          etaToEmptyMs: 90 * 3_600_000,
          willExhaust: true,
          projectedTotalUsedPct: 127,
          projectedRemainingPct: 0,
          projectedOverPct: 27,
          basis: 'window-avg',
        },
      },
      velocity: {
        bucketMinutes: 5,
        windowMinutes: 120,
        currentTokPerMin: 66_000,
        peakTokPerMin: 72_000,
        avgTokPerMin: 36_000,
        tokensLast1h: 2_500_000,
        tokensLast5h: 6_000_000,
        series: sampleSeries,
      },
      heatmap18w: sampleHeatmap,
    },
  });

  try {
    harness.getTrigger().dispatch('click');
    const panel = harness.getPanel();
    const bodySlot = panel.querySelector(':scope > .gk-holo-body-slot');

    // 1. 双池配额预测胶囊：5h 显示不会用光+预计用35%，Weekly 显示约多久用光+超+27%
    const pills = bodySlot.querySelectorAll('.gk-holo-forecast-pill').map((n) => n.textContent || '');
    assert.equal(pills.length, 2, 'should render forecast pills for both 5h and weekly pools');
    assert.match(pills[0], /不会用光[\s\S]*35%/);
    assert.match(pills[1], /超 \+27%/);

    // 2. 近期 Tok 速率科技感折线图渲染（含 SVG 路径与 24 个悬停采样列）
    const velEl = bodySlot.querySelector('[data-hc-slot="velocity"]');
    assert.ok(velEl, 'velocity chart slot must render');
    assert.ok(velEl.querySelector('.gk-holo-vel-svg'), 'velocity SVG sparkline must exist');
    assert.equal(velEl.querySelectorAll('.gk-vel-hit-col').length, 24, 'should render 24 interactive hover columns');

    // 3. 活跃区默认选中「月」(30 天频谱柱)，鼠标悬停「周」和「3月」自动无缝切换无需点击
    const terrainEl = bodySlot.querySelector('[data-hc-slot="terrain"]');
    assert.ok(terrainEl.querySelector('[data-act-view="month"]'), 'default activity view must be month (30d)');
    assert.equal(terrainEl.querySelectorAll('.gk-holo-mbar-col').length, 30);

    const weekTab = terrainEl.querySelector('[data-td-act-range="week"]');
    assert.ok(weekTab, 'week range tab must exist');
    panel.dispatch('pointerover', { target: weekTab, clientX: 100, clientY: 100 });
    assert.ok(terrainEl.querySelector('[data-act-view="week"]'), 'hovering week tab must switch to 7-day bars without clicking');
    assert.equal(terrainEl.querySelectorAll('.gk-holo-wbar-col').length, 7);
    assert.equal(terrainEl.querySelector('[data-td-act-range="week"]')?.classList.contains('is-on'), true);

    const quarterTab = terrainEl.querySelector('[data-td-act-range="quarter"]');
    assert.ok(quarterTab, 'quarter range tab must exist');
    panel.dispatch('pointerover', { target: quarterTab, clientX: 140, clientY: 100 });
    assert.ok(terrainEl.querySelector('[data-act-view="quarter"]'), 'hovering 3-month tab must switch to 13-week matrix without clicking');
    assert.equal(terrainEl.querySelector('[data-td-act-range="quarter"]')?.classList.contains('is-on'), true);

    // 4. 防抖动与防闪烁静态契约：档案按钮悬停无位移、三视图严格等高 118px、positionMainPanel 具备微抖死区
    const cssText = buildHoloOpticsCss({
      TRIGGER_ID: 'gemineko-telemetry-deck-trigger',
      PANEL_ID: 'gemineko-telemetry-deck-panel',
      PIN_ID: 'gemineko-telemetry-pin',
      ARCHIVE_DRAWER_ID: 'gemineko-telemetry-archive-drawer',
      TOOLTIP_ID: 'gemineko-telemetry-tooltip',
      BEAM_CANVAS_ID: 'gemineko-telemetry-beam-canvas',
    });
    assert.doesNotMatch(cssText, /\.gk-holo-inline-link:hover\s*\{[^}]*transform\s*:/, 'inline archive link hover must not shift geometry');
    assert.match(cssText, /\.gk-holo-week-bars\s*\{[^}]*height:\s*118px/);
    assert.match(cssText, /\.gk-holo-month-stage\s*\{[^}]*height:\s*118px/);
    assert.match(cssText, /\.gk-holo-terrain-stage\s*\{[^}]*height:\s*118px/);
    const rtSrc = readRepoFile('src/cdp/host-telemetry-deck-runtime.mjs');
    assert.match(rtSrc, /lastPositionedGeom/);
    assert.match(rtSrc, /isGeminekoFrame/);
  } finally {
    harness.engine.unmount();
  }
});

test('5-role wireframe holographic figures: assets exist, /holo/<role>.png URL per role, hide/restore pure optics and prism sync', () => {
  // Verify all 6 shipped wireframe RGBA assets exist on disk
  for (const role of ['neon', 'hydrogen', 'helium', 'carbon', 'claude', 'gpt']) {
    const abs = path.join(REPO_ROOT, 'assets', 'sprites', 'holo', `${role}.png`);
    assert.equal(fs.existsSync(abs), true, `missing holo wireframe asset: ${role}.png`);
    assert.ok(fs.statSync(abs).size > 1024, `asset too small: ${role}.png`);
  }

  const harness = createTelemetryRuntimeHarness({
    server: 'http://127.0.0.1:4199',
    cachedOverview: {
      current: { contextPct: 26 },
      quota: { synced: true, fiveHourRemainingPct: 86, weeklyRemainingPct: 81 },
    },
    activity: { active: false, contextTokens: 130_000, contextLimit: 500_000, tokenRatio: 0.26, role: 'neon' },
  });

  try {
    harness.getTrigger().dispatch('click');
    const panel = harness.getPanel();
    const bodySlot = panel.querySelector(':scope > .gk-holo-body-slot');
    const getImgSrc = () => bodySlot.querySelector('.gk-holo-3d-img')?.getAttribute('src') || '';

    for (const role of ['neon', 'hydrogen', 'helium', 'carbon', 'claude', 'gpt']) {
      harness.setActivity({ active: false, contextTokens: 130_000, contextLimit: 500_000, tokenRatio: 0.26, role });
      assert.match(getImgSrc(), new RegExp(`gemineko-sprites/holo/${role}\\.png`));
    }

    // Hide to pure optics via badge-adjacent hide button, then restore via corner restore button
    const hideBtn = bodySlot.querySelector('.gk-holo-3d-hide-btn');
    assert.ok(hideBtn, 'pure optics hide button must render');
    panel.dispatch('click', { target: hideBtn });
    assert.equal(panel.getAttribute('data-gk-pure-optics'), '1');
    assert.equal(bodySlot.querySelector('.gk-holo-3d-img'), null);

    const restoreBtn = bodySlot.querySelector('.gk-holo-3d-restore-btn');
    assert.ok(restoreBtn, 'restore button must render in pure optics mode');
    panel.dispatch('click', { target: restoreBtn });
    assert.equal(panel.getAttribute('data-gk-pure-optics'), '0');
    assert.match(getImgSrc(), /gemineko-sprites\/holo\/gpt\.png/);

    // Verify holo-prism mini ghost also uses /holo/<role>.png wireframe asset
    harness.engine.applyConfig({
      widgetSlots: { 'telemetry-deck': 'official-td-holo-prism' },
      activeWidgetPacks: {
        'telemetry-deck': { id: 'official-td-holo-prism', slot: 'telemetry-deck', renderer: 'holo-prism' },
      },
    });
    const ghostImg = bodySlot.querySelector('.gk-holo-ghost-img');
    assert.ok(ghostImg, 'holo-prism ghost image must render');
    assert.match(ghostImg.getAttribute('src') || '', /gemineko-sprites\/holo\/gpt\.png/);

    // Verify pure-optical wireframe screen blend & light-mode contrast CSS rules
    const css = buildHoloOpticsCss({
      TRIGGER_ID: 'gemineko-telemetry-deck-trigger',
      PANEL_ID: 'gemineko-telemetry-deck-panel',
      PIN_ID: 'gemineko-telemetry-pin',
      ARCHIVE_DRAWER_ID: 'gemineko-telemetry-archive-drawer',
      TOOLTIP_ID: 'gemineko-telemetry-tooltip',
      BEAM_CANVAS_ID: 'gemineko-telemetry-beam-canvas',
    });
    assert.match(css, /\.gk-holo-3d-img\s*\{[\s\S]*?mix-blend-mode\s*:\s*screen/);
    assert.match(css, /\[data-gk-td-scheme="light"\]\s+\.gk-holo-3d-img\s*\{[\s\S]*?mix-blend-mode\s*:\s*normal/);
  } finally {
    harness.engine.unmount();
  }
});

test('telemetry-deck 全息数据板支持 neko-zh / zh / off 三态即时切换文案', () => {
  const harness = createTelemetryRuntimeHarness({
    initialConfig: {
      i18n: { mode: 'neko-zh', autoChineseStyle: 'neko-zh' },
      widgetSlots: { 'telemetry-deck': 'official-td-holo-cone' },
    },
    cachedOverview: {
      current: { contextPct: 38, usedTokens: 190_000, contextLimit: 500_000 },
      today: { totalTokens: 420_000, cacheHitPct: 72, savedTokens: 180_000, turns: 12 },
      quota: { synced: true, fiveHourRemainingPct: 84, weeklyRemainingPct: 76 },
    },
  });

  try {
    harness.getTrigger().dispatch('click');
    const panel = harness.getPanel();
    const bodySlot = panel.querySelector(':scope > .gk-holo-body-slot');

    const readAllSlotsHtml = () => ['quota', 'velocity', 'prism', 'roles', 'terrain']
      .map((name) => bodySlot.querySelector(`[data-hc-slot="${name}"]`)?.innerHTML || '')
      .join('\n');

    // 1. neko-zh 哈基米萌系模式
    const nekoHtml = readAllSlotsHtml();
    assert.match(nekoHtml, /双池猫粮/);
    assert.match(nekoHtml, /5h 猫粮环/);
    assert.match(nekoHtml, /本周猫粮环/);
    assert.match(nekoHtml, /猫脑记忆槽/);
    assert.match(nekoHtml, /吞吐猫速/);
    assert.match(nekoHtml, /5 哈基米光谱/);
    assert.match(nekoHtml, /每日猫爪活跃/);

    // 2. 切换至 zh 标准中文模式，应即时刷新为标准专业中文
    harness.engine.applyConfig({
      i18n: { mode: 'zh', autoChineseStyle: 'zh' },
      widgetSlots: { 'telemetry-deck': 'official-td-holo-cone' },
    });
    const zhHtml = readAllSlotsHtml();
    assert.match(zhHtml, /双池配额/);
    assert.match(zhHtml, /上下文健康度/);
    assert.match(zhHtml, /5 角色光谱/);
    assert.match(zhHtml, /每日用量活跃/);

    // 3. 切换至 off 英文模式，无硬编码中文残留
    harness.engine.applyConfig({
      i18n: { mode: 'off' },
      widgetSlots: { 'telemetry-deck': 'official-td-holo-cone' },
    });
    const enHtml = readAllSlotsHtml();
    assert.match(enHtml, /Dual-Pool Quota/);
    assert.match(enHtml, /Context Health/);
    assert.match(enHtml, /5-Role Spectrum/);
    assert.match(enHtml, /Daily Usage/);
    assert.doesNotMatch(enHtml, /双池猫粮|双池配额|每日用量活跃/);
  } finally {
    harness.engine.unmount();
  }
});

test('性能与稳定性回归：面板关闭走轻量快径、打开自愈断图、30fps 渐变缓存与宿主清理守卫', () => {
  const harness = createTelemetryRuntimeHarness({
    server: 'http://127.0.0.1:4199',
    cachedOverview: {
      current: { contextPct: 24, role: 'neon' },
      quota: { synced: true, fiveHourRemainingPct: 88, weeklyRemainingPct: 80 },
    },
    activity: { active: false, contextTokens: 120_000, contextLimit: 500_000, tokenRatio: 0.24, role: 'neon' },
  });

  try {
    // 1. 面板未打开时收到高频 onActivity，仍能轻量刷新触发器上下文百分比与警示态
    harness.setActivity({ active: true, contextTokens: 430_000, contextLimit: 500_000, tokenRatio: 0.86, role: 'gpt' });
    const trig = harness.getTrigger();
    assert.ok(trig.classList.contains('is-alert'), '高占用下轻量快径应立即点亮触发器警示态');
    assert.match(trig.innerHTML, /86%/);

    // 2. 打开面板 -> 模拟立绘裂图标记 is-broken -> 关闭再打开应自动移除 is-broken 恢复全息像
    trig.dispatch('click');
    const panel = harness.getPanel();
    const stage3d = panel.querySelector('.gk-holo-3d-stage');
    assert.ok(stage3d, '全息 3D 舞台应存在');
    stage3d.classList.add('is-broken');
    assert.equal(stage3d.classList.contains('is-broken'), true);

    trig.dispatch('click'); // 关闭
    trig.dispatch('click'); // 再次打开，自愈清除 is-broken
    const stageAfterReopen = panel.querySelector('.gk-holo-3d-stage');
    assert.ok(stageAfterReopen);
    assert.equal(stageAfterReopen.classList.contains('is-broken'), false, '重开面板应自愈清除 is-broken 裂图状态');

    // 3. 核验 Canvas 引擎 30fps 限帧与渐变缓存、拖拽 rAF 合批及主题卸载属性清理均就位
    const renderersSnippet = buildHoloRenderersSnippet();
    assert.match(renderersSnippet, /FRAME_MIN_INTERVAL_MS\s*=\s*32/);
    assert.match(renderersSnippet, /cachedGradSig/);
    assert.match(renderersSnippet, /cachedWashSig/);

    const hostInjectorSrc = readRepoFile('src/cdp/host-injector.mjs');
    assert.match(hostInjectorSrc, /let dragMoveRaf = 0;/);

    const themeLifecycleSrc = readRepoFile('src/cdp/theme/theme-lifecycle-entry.mjs');
    assert.match(themeLifecycleSrc, /'data-gk-telemetry-deck'/);
    assert.match(themeLifecycleSrc, /'data-gk-slot-telemetry-deck'/);
  } finally {
    harness.engine.unmount();
  }
});

test('telemetry-deck 吞吐猫速默认 /s、支持点击与悬停切换 /m|/s、防重绘回退、Tooltip 换算及 localStorage 持久化', () => {
  // 1. 纯函数边界换算校验
  assert.equal(telemetryRuntime.formatVelocityRate(0, 'm'), '0/m');
  assert.equal(telemetryRuntime.formatVelocityRate(0, 's'), '0/s');
  assert.equal(telemetryRuntime.formatVelocityRate(1_110_000, 'm'), '1.11M/m');
  assert.equal(telemetryRuntime.formatVelocityRate(1_110_000, 's'), '18.5K/s');
  assert.equal(telemetryRuntime.formatVelocityRate(600, 's'), '10/s');
  assert.equal(telemetryRuntime.formatVelocityRate(90, 's'), '1.5/s');

  const harness = createTelemetryRuntimeHarness({
    initialConfig: {
      i18n: { mode: 'neko-zh', autoChineseStyle: 'neko-zh' },
      widgetSlots: { 'telemetry-deck': 'official-td-holo-cone' },
    },
    cachedOverview: {
      current: { contextPct: 32, role: 'neon' },
      today: { totalTokens: 1_500_000, cacheHitPct: 68, savedTokens: 800_000, turns: 16 },
      velocity: {
        currentTokPerMin: 1_110_000,
        peakTokPerMin: 4_590_000,
        windowMinutes: 120,
        series: [
          { label: '18:15', tokPerMin: 120_000, tokens: 360_000, turns: 3 },
          { label: '19:15', tokPerMin: 4_590_000, tokens: 1_100_000, turns: 8 },
          { label: '20:10', tokPerMin: 1_110_000, tokens: 320_000, turns: 5 },
        ],
      },
      quota: {
        synced: true,
        activeGroup: 'gemini',
        fiveHourRemainingPct: 80,
        weeklyRemainingPct: 90,
        groups: {
          gemini: { synced: true, fiveHourRemainingPct: 80, weeklyRemainingPct: 90 },
          claude_gpt: { synced: true, fiveHourRemainingPct: 100, weeklyRemainingPct: 100 },
        },
      },
    },
  });

  try {
    harness.getTrigger().dispatch('click');
    const panel = harness.getPanel();
    const velSlot = panel.querySelector('[data-hc-slot="velocity"]');
    assert.ok(velSlot, '应渲染吞吐速度区块');
    // 默认单位即为 /s（每秒 Token）
    assert.match(velSlot.innerHTML, /18\.5K\/s/);
    assert.match(velSlot.innerHTML, /76\.5K\/s/);
    const defaultBtnSec = velSlot.querySelector('button[data-td-vel-unit="s"]');
    const defaultBtnMin = velSlot.querySelector('button[data-td-vel-unit="m"]');
    assert.ok(defaultBtnSec && defaultBtnSec.classList.contains('is-on'), '默认应激活 /s 按钮');
    assert.ok(defaultBtnMin && !defaultBtnMin.classList.contains('is-on'));

    // 2. 悬停 (pointerover) /m 按钮即可立刻切换至每分钟档位
    panel.dispatch('pointerover', { target: defaultBtnMin });
    const velSlotHovered = panel.querySelector('[data-hc-slot="velocity"]');
    assert.match(velSlotHovered.innerHTML, /1\.11M\/m/);
    assert.match(velSlotHovered.innerHTML, /4\.59M\/m/);
    assert.equal(harness.storage.get('gemineko_telemetry_vel_unit_v1'), 'm');

    // 3. 回归验证：切换后经历 onActivity 全量重绘时，holo-cone 增量更新必须保留用户选中的 /m 档位，绝不回退
    harness.setActivity({ active: true, contextTokens: 170_000, contextLimit: 500_000, tokenRatio: 0.34, role: 'neon' });
    const velSlotAfterAct = panel.querySelector('[data-hc-slot="velocity"]');
    assert.match(velSlotAfterAct.innerHTML, /1\.11M\/m/, 'onActivity 增量重绘后不得丢掉 velUnit 回退为默认值');

    // 4. 点击 /s 按钮切回每秒档位并验证 Tooltip 在 /s 模式下展示
    const btnSec = velSlotAfterAct.querySelector('button[data-td-vel-unit="s"]');
    assert.ok(btnSec, '应存在 /s 切换按钮');
    panel.dispatch('click', { target: btnSec });

    const velSlotAfterClick = panel.querySelector('[data-hc-slot="velocity"]');
    assert.match(velSlotAfterClick.innerHTML, /18\.5K\/s/);
    assert.match(velSlotAfterClick.innerHTML, /76\.5K\/s/);
    assert.equal(harness.storage.get('gemineko_telemetry_vel_unit_v1'), 's');

    const hitCols = velSlotAfterClick.querySelectorAll('.gk-vel-hit-col');
    assert.ok(hitCols.length >= 3);
    panel.dispatch('pointerover', { target: hitCols[1], clientX: 480, clientY: 500 });
    harness.advanceTime(300);
    const tip = harness.document.getElementById('gemineko-telemetry-tooltip');
    assert.ok(tip, 'Tooltip 节点应创建');
    assert.match(tip.textContent || '', /76\.5K\/s/);

    // 5. 切换至 holo-prism 模式再切配额分组时，第 0 切面仍保留吞吐速度区且维持 /s 档位
    harness.engine.applyConfig({
      i18n: { mode: 'zh', autoChineseStyle: 'zh' },
      widgetSlots: { 'telemetry-deck': 'official-td-holo-prism' },
    });
    const qTabClaude = panel.querySelector('button[data-td-qgroup="claude_gpt"]');
    assert.ok(qTabClaude, '棱锥第 0 面应含配额分组切换按钮');
    panel.dispatch('click', { target: qTabClaude });
    const facet0 = panel.querySelector('.gk-hp-facet[data-facet-idx="0"]');
    assert.ok(facet0);
    assert.match(facet0.innerHTML, /18\.5K\/s/, '棱锥切组局部刷新后应保留速率图与 /s 档位');
  } finally {
    harness.engine.unmount();
  }
});

test('Issue #44: star-trigger single entry holographic deck integrates subagent split, 3-column ledger, thisMonth, TTFT/speed trio, dual-pool peer row and full-quota estimate', () => {
  const sampleOverview = {
    current: {
      conversationId: 'conv-v2-ui',
      model: 'gemini-4-neon-high',
      role: 'neon',
      usedTokens: 120_000,
      contextLimit: 500_000,
      contextWindowLimit: 1_000_000,
      contextPct: 24,
      contextWindowPct: 12,
      contextBreakdown: { cacheReadTokens: 96_000, uncachedInputTokens: 24_000, outputTokens: 2_000, totalContextTokens: 120_000, cacheSharePct: 80, uncachedSharePct: 20 },
      inputTokens: 24_000,
      cacheReadTokens: 96_000,
      outputTokens: 2_000,
      sessionTotalTokens: 122_000,
      cacheHitPct: 80,
      agentSplit: {
        mainTokens: 122_000,
        subagentTokens: 48_000,
        subagentCount: 2,
        combinedTotalTokens: 170_000,
        subagents: [],
      },
      speed: {
        latestTokPerSec: 88.5,
        avgTokPerSec: 72.4,
        peakTokPerSec: 112.0,
        latestTtftMs: 950,
        avgTtftMs: 1100,
        totalDurationMs: 12_000,
        contentDurationMs: 9_500,
        totalOutputTokens: 2_000,
        contentOutputTokens: 1_600,
        thinkingOutputTokens: 400,
        userTurns: 3,
        modelSteps: 5,
        sampleCount: 4,
        series: [{ tokPerSec: 60 }, { tokPerSec: 88.5 }, { tokPerSec: 112 }],
      },
    },
    today: { totalTokens: 250_000, inputTokens: 50_000, cacheReadTokens: 195_000, outputTokens: 5_000, cacheHitPct: 80, turns: 12 },
    thisMonth: { month: '2026-12', totalTokens: 1_800_000, inputTokens: 300_000, cacheReadTokens: 1_450_000, outputTokens: 50_000, cacheHitPct: 83, turns: 90 },
    quota: {
      synced: true,
      activeGroup: 'gemini',
      effectiveRemainingPct: 80,
      fiveHourRemainingPct: 80,
      weeklyRemainingPct: 90,
      groups: {
        gemini: {
          synced: true,
          effectiveRemainingPct: 80,
          fiveHourRemainingPct: 80,
          weeklyRemainingPct: 90,
          fiveHourForecast: { remainingPct: 80, usedPct: 20, poolTokensInWindow: 200_000, estimatedFullTokens: 1_000_000, etaToEmptyMs: 7_200_000, willExhaust: false },
        },
        claude_gpt: {
          synced: true,
          effectiveRemainingPct: 65,
          fiveHourRemainingPct: 65,
          weeklyRemainingPct: 78,
          fiveHourForecast: { remainingPct: 65, usedPct: 35, poolTokensInWindow: 175_000, estimatedFullTokens: 500_000, etaToEmptyMs: 5_400_000, willExhaust: false },
        },
      },
    },
  };

  const harness = createTelemetryRuntimeHarness({
    server: 'http://127.0.0.1:4199',
    composerRect: { left: 260, top: 650, right: 1020, bottom: 760, width: 760, height: 110 },
    cachedOverview: sampleOverview,
    activity: { active: false, contextTokens: 120_000, contextLimit: 500_000, tokenRatio: 0.24, role: 'neon' },
  });

  try {
    // 1. 保持纯粹星钻单入口，不挂载底栏微胶囊或外部聚焦小黑卡
    assert.equal(harness.document.getElementById('gemineko-telemetry-micro-bar'), null, '应保持星钻单入口，不挂载多余微胶囊');
    assert.equal(harness.document.getElementById('gemineko-telemetry-focus-pop'), null, '不应挂载外部简陋聚焦小黑卡');

    // 2. 点击星钻展开完整全息观测台，验证所有硬核新数据优雅融入全息板
    harness.getTrigger().dispatch('click');
    const panel = harness.getPanel();
    assert.ok(panel && panel.classList.contains('is-open'));
    const bodySlot = panel.querySelector(':scope > .gk-holo-body-slot');
    assert.ok(bodySlot, 'bodySlot 必须存在');
    const bodyHtml = bodySlot.innerHTML || '';

    // 双池同屏副池速览条 + 满额反推
    const peerRow = bodySlot.querySelector('[data-td-peer-pool="claude_gpt"]');
    assert.ok(peerRow, '双池配额区底部应同屏展示 Claude/GPT 副池速览条');
    assert.match(bodyHtml, /5h 65%/);
    assert.match(bodyHtml, /约 1(?:\.00?)?M 满额/);

    // 速度深度 3 列双行紧凑微指标（实时/均值、TTFT、峰值）防撞字排版与耗时/步数
    const speedBlock = bodySlot.querySelector('[data-td-speed-metrics="1"]');
    assert.ok(speedBlock, '吞吐猫速区应渲染实时/均值、TTFT、峰值 3 列微指标');
    assert.match(bodyHtml, /89\/s/);
    assert.match(bodyHtml, /均 72\/s/);
    assert.match(bodyHtml, /950ms/);
    assert.match(bodyHtml, /112\/s/);

    // Holo Status Ribbon 长条圆滑流光显示卡 4 段核心扫视信息 + 中文标签与层级验证
    const readSegText = (el) => {
      if (!el) return '';
      const self = String(el.textContent || '').trim();
      const childText = (el.children || []).map((c) => readSegText(c)).filter(Boolean).join(' ');
      return [self, childText].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
    };
    const trig = harness.getTrigger();
    const ribbon = trig.querySelector('.gk-td-trig-ribbon');
    assert.ok(ribbon, '触发器内部应渲染长条圆滑显示卡 .gk-td-trig-ribbon');
    assert.ok(trig.querySelector('.gk-td-trig-emitter'), '长条显示卡右侧必须保留星钻发射器');
    assert.equal(trig.getAttribute('data-gk-td-ribbon-tier'), 'full');
    const speedSeg = trig.querySelector('[data-td-seg="speed"]');
    assert.ok(speedSeg, '应渲染实时速率段');
    assert.match(readSegText(speedSeg), /⚡\s*89\s+tok\/s/);
    assert.match(speedSeg.getAttribute('title') || '', /实时输出速度（Tokens\/秒）/);
    const tokSeg = trig.querySelector('[data-td-seg="tokens"]');
    assert.match(readSegText(tokSeg), /用量\s+170K\s*·\s*缓存\s+80%/);
    assert.match(tokSeg.getAttribute('title') || '', /当前会话总 Token 用量与缓存命中率/);
    const quotaSeg = trig.querySelector('[data-td-seg="quota"]');
    assert.match(readSegText(quotaSeg), /额度\s+80%/);
    assert.doesNotMatch(readSegText(quotaSeg), /\bQ\s/);
    assert.match(quotaSeg.getAttribute('title') || '', /5h 80% \/ 周 90%/);
    const ctxSeg = trig.querySelector('[data-td-seg="context"]');
    assert.match(readSegText(ctxSeg), /上下文\s+24%/);
    assert.match(ctxSeg.getAttribute('title') || '', /当前上下文窗口占用/);
    assert.doesNotMatch(trig.title || '', /\bQ\s/);

    // 真实窗口上限 1M、上下文构成、主/子代理拆分、三栏明账、本月用量
    assert.ok(bodySlot.querySelector('[data-td-ctx-breakdown="1"]'), '应渲染上下文缓存/新增构成条');
    assert.ok(bodySlot.querySelector('[data-td-agent-split="1"]'), '应渲染主代理 vs 子代理能量拆分条');
    assert.ok(bodySlot.querySelector('[data-td-token-ledger="1"]'), '应渲染缓存读取/未缓存输入/输出三栏明账');
    assert.match(bodyHtml, /120K \/ 1(?:\.00?)?M/);
    assert.match(bodyHtml, /122K/);
    assert.match(bodyHtml, /48K/);
    assert.match(bodyHtml, /1\.80?M/);
  } finally {
    harness.engine.unmount();
  }
});

test('Holo Status Ribbon handles unsynced quota (--), idle speed (--), >=85% context warning, and responsive width tiers without Q abbreviation', () => {
  const readSegText = (el) => {
    if (!el) return '';
    const self = String(el.textContent || '').trim();
    const childText = (el.children || []).map((c) => readSegText(c)).filter(Boolean).join(' ');
    return [self, childText].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
  };

  const harness = createTelemetryRuntimeHarness({
    server: 'http://127.0.0.1:4199',
    cachedOverview: {
      current: {
        contextPct: 88,
        sessionTotalTokens: 191_000_000,
        cacheHitPct: 94,
        role: 'claude',
        speed: { latestTokPerSec: 0, avgTokPerSec: 0, peakTokPerSec: 0 },
      },
      quota: {
        synced: false,
        fiveHourRemainingPct: null,
        weeklyRemainingPct: null,
        remainingPct: 0,
      },
    },
    activity: { active: false, contextTokens: 440_000, contextLimit: 500_000, tokenRatio: 0.88, role: 'claude' },
  });

  try {
    const trig = harness.getTrigger();
    assert.equal(trig.getAttribute('data-gk-td-role'), 'claude');
    const speedSeg = trig.querySelector('[data-td-seg="speed"]');
    assert.ok(speedSeg, '应渲染实时速率段');
    assert.match(readSegText(speedSeg), /⚡\s*--\s+tok\/s/);
    assert.ok(speedSeg.classList.contains('is-idle'), '无速度数据时应标记 is-idle');
    assert.match(readSegText(trig.querySelector('[data-td-seg="tokens"]')), /用量\s+191M\s*·\s*缓存\s+94%/);
    const quotaSeg = trig.querySelector('[data-td-seg="quota"]');
    assert.match(readSegText(quotaSeg), /额度\s+--/);
    assert.doesNotMatch(readSegText(quotaSeg), /\bQ\s*--/);
    assert.ok(quotaSeg?.classList.contains('is-unsynced'), '未同步配额应标记 is-unsynced 且显示 额度 --');
    const ctxSeg = trig.querySelector('[data-td-seg="context"]');
    assert.match(readSegText(ctxSeg), /上下文\s+88%/);
    assert.ok(ctxSeg?.classList.contains('is-warn'), '>=85% 上下文占比应高亮预警色');
    assert.ok(trig.classList.contains('is-alert'));
  } finally {
    harness.engine.unmount();
  }

  for (const [width, expectedTier] of [
    [680, 'tight'],
    [540, 'narrow'],
    [400, 'compact'],
    [260, 'minimal'],
  ]) {
    const tierHarness = createTelemetryRuntimeHarness({
      server: 'http://127.0.0.1:4199',
      composerRect: { left: 20, top: 650, right: 20 + width, bottom: 760, width, height: 110 },
      cachedOverview: {
        current: { contextPct: 22, sessionTotalTokens: 244_500_000, cacheHitPct: 88, speed: { latestTokPerSec: 93 } },
        quota: { synced: true, effectiveRemainingPct: 88, fiveHourRemainingPct: 88, weeklyRemainingPct: 92 },
      },
      activity: { active: false, contextTokens: 110_000, contextLimit: 500_000, tokenRatio: 0.22, role: 'neon' },
    });
    try {
      const trig = tierHarness.getTrigger();
      assert.equal(trig.getAttribute('data-gk-td-ribbon-tier'), expectedTier, `composer width ${width}px must map to tier ${expectedTier}`);
      assert.match(readSegText(trig.querySelector('[data-td-seg="quota"]')), /额度\s+88%/);
      assert.match(readSegText(trig.querySelector('[data-td-seg="context"]')), /上下文\s+22%/);
    } finally {
      tierHarness.engine.unmount();
    }
  }
});

test('Holo Status Ribbon inner-top slot isolates ask_question buttons, avoids overflow patches, and aligns panel speed with ribbon', () => {
  // 1. 验证不再给 .surface-composer-card 与祖先注入 overflow:visible 外溢补丁，条形卡停留在输入框内部顶部专属槽位，且内外速率口径完全一致
  const innerSlotHarness = createTelemetryRuntimeHarness({
    server: 'http://127.0.0.1:4199',
    composerOverflow: 'hidden',
    composerWrapperOverflow: 'hidden',
    composerRect: { left: 240, top: 650, right: 1020, bottom: 760, width: 780, height: 110 },
    cachedOverview: {
      current: {
        contextPct: 30,
        sessionTotalTokens: 120_000,
        cacheHitPct: 82,
        speed: {
          latestTokPerSec: 1000,
          avgTokPerSec: 77,
          peakTokPerSec: 2500,
          sampleCount: 6,
          series: [
            { tokPerSec: 74, durationMs: 6000, outputTokens: 444 },
            { tokPerSec: 77, durationMs: 5000, outputTokens: 385 },
            { tokPerSec: 1000, durationMs: 750, outputTokens: 750 },
          ],
        },
      },
      quota: { synced: true, effectiveRemainingPct: 90, fiveHourRemainingPct: 90, weeklyRemainingPct: 95 },
    },
  });

  try {
    const trig = innerSlotHarness.getTrigger();
    assert.ok(trig, 'trigger must exist');
    assert.equal(trig.parentElement, innerSlotHarness.composerCard);
    assert.equal(innerSlotHarness.document.documentElement.getAttribute('data-gk-td-corner-star'), '1');
    assert.equal(innerSlotHarness.composerCard.getAttribute('data-gk-td-overflow-patched'), null, 'must not patch overflow on composerCard');
    assert.equal(innerSlotHarness.composerWrapper.getAttribute('data-gk-td-overflow-patched'), null, 'must not patch overflow on composerWrapper');
    assert.equal(innerSlotHarness.outerScrollBox.style.overflowY, 'auto', 'outer scrollable container must remain auto');

    // 触发器坐标位于输入框内部顶部 6px..30px，绝不溢出到上方压住 ask_question 按钮
    const cardRect = innerSlotHarness.composerCard.getBoundingClientRect();
    const trigRect = trig.getBoundingClientRect();
    assert.ok(trigRect.top >= cardRect.top, `trigger top (${trigRect.top}) must stay inside composer top (${cardRect.top})`);
    assert.ok(trigRect.bottom <= cardRect.top + 34, `trigger bottom (${trigRect.bottom}) must stay inside 34px top padding slot`);

    // 条形卡与全息主面板速率必须统一平滑到 77 tok/s，绝不再出现 1K/s 或 2.5K/s 尖峰
    const speedText = trig.querySelector('[data-td-seg="speed"]')?.textContent || '';
    assert.doesNotMatch(speedText, /1000|1K/);
    assert.match(trig.innerHTML, /77/);

    trig.dispatch('click');
    const panel = innerSlotHarness.getPanel();
    const speedBlock = panel.querySelector('[data-td-speed-metrics="1"]');
    assert.ok(speedBlock, 'main panel must render speed metrics block');
    const bodyHtml = panel.querySelector(':scope > .gk-holo-body-slot')?.innerHTML || '';
    assert.doesNotMatch(bodyHtml, /1K\/s|2\.5K\/s/, 'main panel must smooth live & peak speed consistently with ribbon');
    assert.match(bodyHtml, /77\/s/);
    assert.match(bodyHtml, /均 77\/s/);

    // 切回 native 应清理 corner-star 标记
    innerSlotHarness.engine.applyConfig({ widgetSlots: { 'telemetry-deck': 'native' } });
    assert.equal(innerSlotHarness.document.documentElement.getAttribute('data-gk-td-corner-star'), null);
  } finally {
    innerSlotHarness.engine.unmount();
  }

  // 2. Deterministic-seed PBT (120 trials) for resolveRibbonLiveSpeed & resolveDisplayPeakSpeed
  let seed = 20261208 >>> 0;
  const nextRand = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  for (let trial = 0; trial < 120; trial += 1) {
    const avg = Number((10 + nextRand() * 140).toFixed(1));
    const isShortSpike = trial % 2 === 0;
    const latest = isShortSpike
      ? Number((avg * (2.6 + nextRand() * 8)).toFixed(1))
      : Number((avg * (0.6 + nextRand() * 1.4)).toFixed(1));
    const dur = isShortSpike ? Math.round(500 + nextRand() * 1400) : Math.round(2500 + nextRand() * 8000);
    const out = isShortSpike ? Math.round(60 + nextRand() * 180) : Math.round(300 + nextRand() * 1200);
    const spInput = {
      latestTokPerSec: latest,
      avgTokPerSec: avg,
      peakTokPerSec: Math.max(latest, avg),
      sampleCount: 4,
      series: [{ tokPerSec: latest, durationMs: dur, outputTokens: out }],
    };
    const res = telemetryRuntime.resolveRibbonLiveSpeed(spInput);
    const peakRes = telemetryRuntime.resolveDisplayPeakSpeed(spInput);
    const ctxMsg = `trial=${trial} avg=${avg} latest=${latest} dur=${dur} out=${out} res=${res} peakRes=${peakRes}`;
    assert.ok(Number.isFinite(res) && res > 0, ctxMsg);
    assert.ok(Number.isFinite(peakRes) && peakRes >= res, ctxMsg);
    if (isShortSpike) {
      assert.equal(res, avg, `short-step spike must fall back to avg: ${ctxMsg}`);
      if (latest > avg * 3.5) {
        assert.equal(peakRes, avg, `outlier peak must fall back to avg: ${ctxMsg}`);
      }
    } else {
      assert.equal(res, latest, `steady output must preserve latestTokPerSec: ${ctxMsg}`);
    }
  }
});

test('P0 observatory: 5h/weekly cycle usage display, context inspector modal, 9-group drilldowns, trend SVG & focus/Esc lifecycle', async () => {
  const sampleOverview = {
    ok: true,
    generatedAt: Date.now(),
    current: {
      conversationId: 'conv-p0-test',
      model: 'gemini-4-neon',
      role: 'neon',
      usedTokens: 180_000,
      contextLimit: 500_000,
      contextWindowLimit: 1_000_000,
      contextPct: 36,
      compactionCount: 2,
      checkpointCount: 2,
      cacheReadTokens: 150_000,
      inputTokens: 30_000,
      outputTokens: 4_000,
      sessionTotalTokens: 184_000,
      cacheHitPct: 83,
      speed: { latestTokPerSec: 80, avgTokPerSec: 75, peakTokPerSec: 96, latestTtftMs: 650, sampleCount: 3 },
    },
    today: { totalTokens: 320_000, cacheHitPct: 82, turns: 14 },
    thisMonth: { month: '2026-12', totalTokens: 1_500_000, cacheHitPct: 82, turns: 60 },
    quota: {
      synced: true,
      activeGroup: 'gemini',
      effectiveRemainingPct: 75,
      fiveHourRemainingPct: 80,
      weeklyRemainingPct: 75,
      fiveHourForecast: {
        remainingPct: 80,
        usedPct: 20,
        poolTokensInWindow: 240_000,
        estimatedFullTokens: 1_200_000,
        etaToEmptyMs: 7_200_000,
        willExhaust: false,
      },
      weeklyForecast: {
        remainingPct: 75,
        usedPct: 25,
        poolTokensInWindow: 1_250_000,
        estimatedFullTokens: 5_000_000,
        etaToEmptyMs: 172_800_000,
        willExhaust: false,
      },
      groups: {
        gemini: {
          synced: true,
          effectiveRemainingPct: 75,
          fiveHourRemainingPct: 80,
          weeklyRemainingPct: 75,
          fiveHourForecast: {
            remainingPct: 80,
            usedPct: 20,
            poolTokensInWindow: 240_000,
            estimatedFullTokens: 1_200_000,
            etaToEmptyMs: 7_200_000,
            willExhaust: false,
          },
          weeklyForecast: {
            remainingPct: 75,
            usedPct: 25,
            poolTokensInWindow: 1_250_000,
            estimatedFullTokens: 5_000_000,
            etaToEmptyMs: 172_800_000,
            willExhaust: false,
          },
        },
      },
    },
  };

  const mockInspectorResponse = {
    ok: true,
    conversationId: 'conv-p0-test',
    model: 'Gemini 4 Neon',
    source: 'ls-rpc',
    lsConnected: true,
    usedTokens: 180_000,
    maxTokens: 1_000_000,
    remainingTokens: 820_000,
    compactionCount: 2,
    composition: {
      available: true,
      estimated: false,
      usedTokens: 180_000,
      maxTokens: 1_000_000,
      remainingTokens: 820_000,
      groups: [
        { id: 'chatMessages', label: '对话消息', labelEn: 'Chat Messages', color: '#38BDF8', tokens: 90_000, pct: 50, items: [] },
        { id: 'tools', label: '系统工具', labelEn: 'System Tools', color: '#60A5FA', tokens: 12_000, pct: 6.7, items: [] },
        { id: 'systemPrompt', label: '系统提示词', labelEn: 'System Prompt', color: '#818CF8', tokens: 10_000, pct: 5.6, items: [] },
        {
          id: 'mcpTools',
          label: 'MCP 工具',
          labelEn: 'MCP Tools',
          color: '#C084FC',
          tokens: 34_000,
          pct: 18.9,
          items: [
            { name: 'github-mcp · create_pr', tokens: 20_000 },
            { name: 'figma-mcp · get_design', tokens: 14_000 },
          ],
        },
        {
          id: 'skills',
          label: 'Skills',
          labelEn: 'Skills',
          color: '#F472B6',
          tokens: 16_000,
          pct: 8.9,
          items: [{ name: 'gemineko-ecosystem', tokens: 16_000 }],
        },
        { id: 'rules', label: '规则与记忆', labelEn: 'Rules & Memory', color: '#FBBF24', tokens: 8_000, pct: 4.4, items: [{ name: 'AGENTS.md', tokens: 8_000 }] },
        { id: 'subagents', label: '子代理', labelEn: 'Subagents', color: '#34D399', tokens: 5_000, pct: 2.8, items: [] },
        { id: 'plugins', label: '插件', labelEn: 'Plugins', color: '#2DD4BF', tokens: 3_000, pct: 1.7, items: [] },
        { id: 'other', label: '其他', labelEn: 'Other', color: '#94A3B8', tokens: 2_000, pct: 1.1, items: [] },
      ],
    },
    trend: {
      totalRequests: 3,
      totalCompactions: 2,
      points: [
        { index: 0, promptTokens: 210_000, usedTokens: 210_000, maxTokens: 1_000_000, cacheHitRate: 0.72, streamingDurationMs: 1800, timeToFirstTokenMs: 500 },
        { index: 1, promptTokens: 85_000, usedTokens: 85_000, maxTokens: 1_000_000, cacheHitRate: 0.81, streamingDurationMs: 1500, timeToFirstTokenMs: 420 },
        { index: 2, promptTokens: 180_000, usedTokens: 180_000, maxTokens: 1_000_000, cacheHitRate: 0.85, streamingDurationMs: 2100, timeToFirstTokenMs: 650 },
      ],
      compactions: [
        { pointIndex: 1, stepIndex: 2, type: 'COMPACTION', beforeTokens: 210_000, afterTokens: 85_000, freedTokens: 125_000, freedPct: 60 },
        { pointIndex: 2, stepIndex: 4, type: 'CHECKPOINT', beforeTokens: 320_000, afterTokens: 180_000, freedTokens: 140_000, freedPct: 44 },
      ],
    },
    latestMetrics: {
      promptTokens: 180_000,
      cacheWriteTokens: 6_500,
      thinkingOutputTokens: 450,
      streamingDurationMs: 2100,
      timeToFirstTokenMs: 650,
      compactionCount: 2,
    },
  };

  let fetchedInspectorUrl = '';
  const harness = createTelemetryRuntimeHarness({
    server: 'http://127.0.0.1:4199',
    cachedOverview: sampleOverview,
    fetchImpl: async (url) => {
      const sUrl = String(url);
      if (sUrl.includes('/api/telemetry/context-inspector')) {
        fetchedInspectorUrl = sUrl;
        return { ok: true, json: async () => mockInspectorResponse };
      }
      if (sUrl.includes('/api/telemetry/overview')) {
        return { ok: true, json: async () => sampleOverview };
      }
      return { ok: false, json: async () => ({}) };
    },
  });

  try {
    harness.getTrigger().dispatch('click');
    const panel = harness.getPanel();
    assert.ok(panel && panel.classList.contains('is-open'));
    const bodyHtml = panel.querySelector(':scope > .gk-holo-body-slot')?.innerHTML || '';

    // 1. 5h 与周额度行显式渲染周期用量 XX tok · 约 YY 满额
    assert.match(bodyHtml, /周期用量\s*240K\s*tok\s*·\s*约\s*1\.20?M\s*满额/);
    assert.match(bodyHtml, /周期用量\s*1\.25M\s*tok\s*·\s*约\s*5(?:\.00?)?M\s*满额/);

    // 2. 猫脑记忆槽卡片展示真实压缩次数与「构成透视 ↗」按钮
    assert.match(bodyHtml, /已压\s*2\s*次/);
    const inspectBtn = panel.querySelector('[data-td-open-inspector="1"]');
    assert.ok(inspectBtn, 'should render 构成透视 ↗ button');
    inspectBtn.focus();

    // 3. 点击打开上下文构成透视模态窗
    panel.dispatch('click', { target: inspectBtn });
    await new Promise((resolve) => setTimeout(resolve, 20));
    assert.match(fetchedInspectorUrl, /\/api\/telemetry\/context-inspector\?conversationId=conv-p0-test/);

    const modal = harness.getInspectorModal();
    assert.ok(modal && modal.classList.contains('is-open'), 'inspector modal must open');
    assert.equal(harness.document.body.style.overflow, 'hidden', 'modal must lock background scroll');

    const modalHtml = modal.innerHTML || '';
    assert.match(modalHtml, /9 类上下文构成明细/);
    assert.match(modalHtml, /剩余空间/);
    assert.match(modalHtml, /github-mcp · create_pr/);
    assert.match(modalHtml, /gemineko-ecosystem/);
    assert.match(modalHtml, /AGENTS\.md/);
    assert.match(modalHtml, /50%/);
    assert.match(modalHtml, /85%/);
    assert.match(modalHtml, /210K → 85K/);
    assert.match(modalHtml, /释放 -125K/);
    assert.ok(modal.querySelector('.gk-ci-trend-svg'), 'must render SVG trend chart');

    // 4. 展开/折叠 Skills 类别明细
    const skillsBtn = modal.querySelector('[data-td-ci-group="skills"]');
    assert.ok(skillsBtn, 'skills accordion button must exist');
    assert.equal(skillsBtn.getAttribute('aria-expanded'), 'false');
    modal.dispatch('click', { target: skillsBtn });
    assert.equal(skillsBtn.getAttribute('aria-expanded'), 'true');

    // 5. 悬停趋势节点实时刷新读数
    const hitPt = modal.querySelector('[data-td-ci-pt-idx="2"]');
    assert.ok(hitPt, 'trend hit rect must exist');
    modal.dispatch('pointerover', { target: hitPt });
    const readout = modal.querySelector('[data-td-ci-readout="1"]');
    assert.match(readout.textContent || '', /请求 #2 · 85K tok/);

    // 6. Esc 关闭模态窗并恢复背景滚动与焦点
    harness.dispatchWindow('keydown', { key: 'Escape' });
    assert.equal(modal.classList.contains('is-open'), false, 'Esc must close inspector modal');
    assert.equal(harness.document.body.style.overflow, '', 'closing modal must restore body overflow');
    assert.equal(harness.document.activeElement, inspectBtn, 'closing modal must restore focus to trigger button');

    // 7. CSS 合规检查：包含 --gk-z-modal 与 overscroll-behavior: contain，且无 transition: all
    const css = buildHoloOpticsCss({
      TRIGGER_ID: 'gemineko-telemetry-deck-trigger',
      PANEL_ID: 'gemineko-telemetry-deck-panel',
      PIN_ID: 'gemineko-telemetry-pin',
      ARCHIVE_DRAWER_ID: 'gemineko-telemetry-archive-drawer',
      INSPECTOR_MODAL_ID: 'gemineko-telemetry-context-inspector',
      TOOLTIP_ID: 'gemineko-telemetry-tooltip',
      BEAM_CANVAS_ID: 'gemineko-telemetry-beam-canvas',
    });
    assert.match(css, /--gk-z-modal/);
    assert.match(css, /#gemineko-telemetry-context-inspector[\s\S]*?overscroll-behavior\s*:\s*contain/i);
    assert.equal(/transition\s*:\s*all\b/i.test(css), false);
  } finally {
    harness.engine.unmount();
  }
});

test('P1 holo deck: 4-col cacheWrite ledger, avg/latest cache hit toggle, body/thinking speed split & ribbon visibility gear prefs', () => {
  const sampleOverview = {
    current: {
      conversationId: 'conv-p1-ui',
      model: 'gemini-4-neon-high',
      role: 'neon',
      usedTokens: 150_000,
      contextLimit: 500_000,
      contextWindowLimit: 1_000_000,
      contextPct: 30,
      inputTokens: 20_000,
      cacheReadTokens: 70_000,
      cacheWriteTokens: 10_000,
      outputTokens: 6_000,
      sessionTotalTokens: 106_000,
      estimatedUsd: 0.214,
      cacheHitPct: 70,
      avgCacheHitPct: 70,
      latestCacheHitPct: 92,
      lastTurnTokens: 12_000,
      lastTurnInputTokens: 800,
      lastTurnCacheReadTokens: 9_200,
      lastTurnCacheWriteTokens: 0,
      speed: {
        latestTokPerSec: 84,
        avgTokPerSec: 70,
        peakTokPerSec: 105,
        latestTtftMs: 720,
        totalDurationMs: 14_000,
        contentDurationMs: 10_500,
        totalOutputTokens: 6_000,
        contentOutputTokens: 4_200,
        thinkingOutputTokens: 1_800,
        userTurns: 4,
        modelSteps: 6,
        sampleCount: 4,
        series: [{ tokPerSec: 65, durationMs: 5000, outputTokens: 325 }, { tokPerSec: 84, durationMs: 4000, outputTokens: 336 }],
      },
    },
    today: { totalTokens: 210_000, cacheHitPct: 70, turns: 8 },
    thisMonth: { month: '2026-12', totalTokens: 1_200_000, cacheHitPct: 75, turns: 40 },
    quota: {
      synced: true,
      activeGroup: 'gemini',
      effectiveRemainingPct: 82,
      fiveHourRemainingPct: 82,
      weeklyRemainingPct: 88,
    },
  };

  const harness = createTelemetryRuntimeHarness({
    server: 'http://127.0.0.1:4199',
    cachedOverview: sampleOverview,
    activity: { active: false, contextTokens: 150_000, contextLimit: 500_000, tokenRatio: 0.3, role: 'neon' },
  });

  try {
    const trig = harness.getTrigger();
    assert.ok(trig.querySelector('[data-td-seg="speed"]'));
    assert.ok(trig.querySelector('[data-td-seg="tokens"]'));
    assert.ok(trig.querySelector('[data-td-seg="quota"]'));
    assert.ok(trig.querySelector('[data-td-seg="context"]'));

    trig.dispatch('click');
    const panel = harness.getPanel();
    const bodySlot = panel.querySelector(':scope > .gk-holo-body-slot');
    const footSlot = panel.querySelector(':scope > .gk-holo-foot-slot');
    assert.ok(bodySlot && footSlot);

    // 1. 4-column token ledger includes 缓存写入
    const ledger = bodySlot.querySelector('[data-td-token-ledger="1"]');
    assert.ok(ledger);
    assert.match(bodySlot.innerHTML, /data-td-ledger-item="cache-write"[\s\S]*?缓存写入[\s\S]*?10K/);

    // 2. Speed split shows 正文输出 & 思考输出
    const splitRow = bodySlot.querySelector('[data-td-speed-split="1"]');
    assert.ok(splitRow, 'speed section must show 正文输出 / 思考输出 split');
    assert.match(bodySlot.innerHTML, /data-td-speed-split="1"[\s\S]*?正文输出[\s\S]*?4\.2K/);
    assert.match(bodySlot.innerHTML, /data-td-speed-split="1"[\s\S]*?思考输出[\s\S]*?1\.8K/);

    // 3. Cache hit rate toggle between 会话均值 (70%) and 最新一轮 (92%) with localStorage persistence
    const cacheBtn = bodySlot.querySelector('[data-td-cache-mode-toggle="1"]');
    assert.ok(cacheBtn, 'cache hit stat must be clickable toggle button');
    assert.equal(cacheBtn.getAttribute('data-cache-mode'), 'avg');
    assert.match(bodySlot.innerHTML, /data-td-cache-mode-toggle="1"[\s\S]*?会话均值[\s\S]*?70%/);
    panel.dispatch('click', { target: cacheBtn });
    assert.equal(harness.storage.get('gemineko_telemetry_cache_mode_v1'), 'latest');
    const prismSlotAfter = bodySlot.querySelector('[data-hc-slot="prism"]');
    const cacheBtnAfter = bodySlot.querySelector('[data-td-cache-mode-toggle="1"]');
    assert.equal(cacheBtnAfter.getAttribute('data-cache-mode'), 'latest');
    assert.match(prismSlotAfter.innerHTML, /data-td-cache-mode-toggle="1"[\s\S]*?最新一轮[\s\S]*?92%/);

    // 4. Gear popover toggles ribbon segments live & enforces >= 1 visible invariant
    const gearBtn = footSlot.querySelector('[data-td-ribbon-gear="1"]');
    assert.ok(gearBtn, 'panel footer must render ribbon gear button');
    panel.dispatch('click', { target: gearBtn });
    const pop = footSlot.querySelector('[data-td-ribbon-popover="1"]');
    assert.ok(pop, 'gear click must open ribbon visibility popover');

    // Disable speed, tokens, quota -> leaving only context
    for (const segKey of ['speed', 'tokens', 'quota']) {
      const opt = footSlot.querySelector(`[data-td-ribbon-seg-toggle="${segKey}"]`);
      assert.ok(opt);
      panel.dispatch('click', { target: opt });
    }
    assert.equal(trig.querySelector('[data-td-seg="speed"]'), null);
    assert.equal(trig.querySelector('[data-td-seg="tokens"]'), null);
    assert.equal(trig.querySelector('[data-td-seg="quota"]'), null);
    assert.ok(trig.querySelector('[data-td-seg="context"]'), 'last remaining segment must stay visible');

    // Trying to turn off context (the last one) must be blocked
    const ctxOpt = footSlot.querySelector('[data-td-ribbon-seg-toggle="context"]');
    assert.equal(ctxOpt.getAttribute('aria-disabled'), 'true');
    panel.dispatch('click', { target: ctxOpt });
    assert.ok(trig.querySelector('[data-td-seg="context"]'), 'last remaining segment cannot be disabled');

    const savedPrefs = JSON.parse(harness.storage.get('gemineko_telemetry_ribbon_prefs_v1'));
    assert.deepEqual(savedPrefs, { speed: false, tokens: false, quota: false, context: true });
  } finally {
    harness.engine.unmount();
  }
});

test('ultrawide frameless monitor: layout tiers, zero-border film & deterministic PBT viewport clamping across 120 viewports', () => {
  const css = buildHoloOpticsCss({
    TRIGGER_ID: 'gemineko-telemetry-deck-trigger',
    PANEL_ID: 'gemineko-telemetry-deck-panel',
    PIN_ID: 'gemineko-telemetry-pin',
    ARCHIVE_DRAWER_ID: 'gemineko-telemetry-archive-drawer',
    TOOLTIP_ID: 'gemineko-telemetry-tooltip',
    BEAM_CANVAS_ID: 'gemineko-telemetry-beam-canvas',
  });

  // 1. 无外层硬边框、无箱式弹窗阴影、模块去嵌套黑盒边框
  assert.match(css, /\.gk-hc-zone\s*\{[\s\S]*?border\s*:\s*none;/);
  assert.match(css, /\.gk-hc-zone::before[\s\S]*?border-top\s*:/);
  assert.match(css, /\.gk-hc-zone::after[\s\S]*?border-right\s*:/);
  assert.match(css, /#gemineko-telemetry-deck-panel\[data-gk-td-layout="medium"\]\s+\.gk-hc-deck/);

  // 2. 580..759px 窄桌面平稳降级为 medium 2 列，>= 760px 保持 ultrawide 3 列 + 3D 舞台
  const medHarness = createTelemetryRuntimeHarness({
    server: 'http://127.0.0.1:4199',
    viewport: { innerWidth: 760, innerHeight: 760 },
    composerRect: { left: 40, top: 640, right: 720, bottom: 740, width: 680, height: 100 },
    panelHeight: 390,
  });
  try {
    medHarness.getTrigger().dispatch('click');
    const medPanel = medHarness.getPanel();
    const medW = parseFloat(medPanel.style.width);
    assert.ok(medW >= 580 && medW < 760, `medium viewport width (${medW}) must stay in [580, 760)`);
    assert.equal(medPanel.getAttribute('data-gk-td-layout'), 'medium');
    assert.equal(medPanel.getAttribute('data-gk-td-compact'), '0');
  } finally {
    medHarness.engine.unmount();
  }

  // 2.5. 真实宿主痛点回归：宽窗口下即使 [data-testid="conversation-view"] 仅 620px 窄列，无 browser hole 时仍必须铺开为 ultrawide 横屏；存在 right hole 时避让空洞
  const narrowConvHarness = createTelemetryRuntimeHarness({
    server: 'http://127.0.0.1:4199',
    viewport: { innerWidth: 1360, innerHeight: 820 },
    conversationRect: { left: 370, top: 0, right: 990, bottom: 820, width: 620, height: 820 },
    composerRect: { left: 386, top: 690, right: 974, bottom: 790, width: 588, height: 100 },
    panelHeight: 390,
  });
  try {
    narrowConvHarness.getTrigger().dispatch('click');
    const p = narrowConvHarness.getPanel();
    assert.equal(p.getAttribute('data-gk-td-layout'), 'ultrawide', 'narrow conversation-view inside wide viewport must still enter ultrawide');
    assert.equal(parseFloat(p.style.width), 1160, 'ultrawide width must expand across full viewport up to 1160px');
    assert.equal(parseFloat(p.style.left), 100, 'ultrawide without browser hole must horizontally center in viewport');
  } finally {
    narrowConvHarness.engine.unmount();
  }

  const holeAvoidHarness = createTelemetryRuntimeHarness({
    server: 'http://127.0.0.1:4199',
    viewport: { innerWidth: 1600, innerHeight: 860 },
    conversationRect: { left: 24, top: 0, right: 980, bottom: 860, width: 956, height: 860 },
    browserHoleRect: { left: 1000, top: 0, right: 1600, bottom: 860, width: 600, height: 860 },
    composerRect: { left: 80, top: 720, right: 920, bottom: 820, width: 840, height: 100 },
    panelHeight: 390,
  });
  try {
    holeAvoidHarness.getTrigger().dispatch('click');
    const p = holeAvoidHarness.getPanel();
    const pLeft = parseFloat(p.style.left);
    const pW = parseFloat(p.style.width);
    assert.ok(pLeft + pW <= 1000 - 10, `panel right (${pLeft + pW}) must stay clear of right browser hole`);
  } finally {
    holeAvoidHarness.engine.unmount();
  }

  // 3. 确定性种子 PBT (120 组随机视口、窄 conversation-view 与输入区位置): 检验带鱼屏宽高比、left>=18、不越右界、顶部/底部绝不裁切
  let seed = 20261209 >>> 0;
  const nextRand = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  for (let trial = 0; trial < 120; trial += 1) {
    const vw = Math.round(480 + nextRand() * 1440); // 480..1920
    const vh = Math.round(420 + nextRand() * 780); // 420..1200
    const compMargin = Math.round(16 + nextRand() * Math.min(260, vw * 0.2));
    const compW = Math.max(280, vw - compMargin * 2);
    const compTop = Math.max(220, vh - Math.round(90 + nextRand() * 120));
    const panelH = Math.round(350 + nextRand() * 70); // 350..420
    // 半数样本显式注入窄化居中 conversation-view（<= 680px），验证无 browser hole 时不被窄对话流卡成 2 列竖屏
    const useNarrowConv = (trial % 2 === 1) && vw >= 820;
    const convW = useNarrowConv ? Math.round(520 + nextRand() * 160) : compW;
    const convLeft = Math.round((vw - convW) / 2);
    const pbtHarness = createTelemetryRuntimeHarness({
      server: 'http://127.0.0.1:4199',
      viewport: { innerWidth: vw, innerHeight: vh },
      conversationRect: useNarrowConv
        ? { left: convLeft, top: 0, right: convLeft + convW, bottom: vh, width: convW, height: vh }
        : null,
      composerRect: {
        left: compMargin,
        top: compTop,
        right: compMargin + compW,
        bottom: compTop + 88,
        width: compW,
        height: 88,
      },
      panelHeight: panelH,
    });
    try {
      pbtHarness.getTrigger().dispatch('click');
      const panel = pbtHarness.getPanel();
      const left = parseFloat(panel.style.left);
      const top = parseFloat(panel.style.top);
      const pw = parseFloat(panel.style.width);
      const ph = Math.min(panelH, vh - 28);
      const ctx = `trial=${trial} vw=${vw} vh=${vh} narrowConv=${useNarrowConv} left=${left} pw=${pw} top=${top} ph=${ph}`;

      assert.ok(Number.isFinite(left) && Number.isFinite(top) && Number.isFinite(pw), ctx);
      assert.ok(left >= 18, `panel left must be >= 18px: ${ctx}`);
      assert.ok(left + pw <= vw - 18 + 0.5, `panel right must not exceed vw - 18: ${ctx}`);
      assert.ok(top >= 12, `panel top must never clip above viewport: ${ctx}`);
      assert.ok(top + ph <= vh - 12 + 0.5, `panel bottom must stay inside viewport: ${ctx}`);

      if (vw >= 820) {
        assert.equal(panel.getAttribute('data-gk-td-layout'), 'ultrawide', ctx);
        assert.ok(pw >= 760 && pw <= 1160, `desktop ultrawide width must be in [760, 1160]: ${ctx}`);
        assert.ok(pw > ph * 1.8, `ultrawide width must far exceed height: ${ctx}`);
      }
    } finally {
      pbtHarness.engine.unmount();
    }
  }
});
