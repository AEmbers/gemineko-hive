import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
import { buildCdpOverlayScript } from '../src/cdp/host-injector.mjs';

/**
 * Mulberry32 确定性 PRNG：保证随机样本可100%复现。
 * @param {number} seed
 */
function createMulberry32(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

function pickOne(rng, arr) {
  return arr[Math.floor(rng() * arr.length)];
}

const DEFAULT_OVERLAY_SCRIPT = buildCdpOverlayScript('http://127.0.0.1:44123', '', { sideToken: 'test-token' });
const COMPILED_DEFAULT_SCRIPT = new vm.Script(DEFAULT_OVERLAY_SCRIPT);

/**
 * 创建带完整 DOM 子树解析、事件分发、虚拟时钟与持久化监控的宿主沙箱环境。
 */
function createHostOverlaySandbox(options = {}) {
  const initialNow = Number(options.initialNow ?? 1_765_000_000_000);
  let virtualNow = initialNow;
  let nextTimerId = 1;
  const activeTimers = new Map(); // id -> { id, kind, fn, delay, runAt, interval, args }
  const activeRafs = new Map();
  let nextRafId = 1;

  const VirtualDate = class extends Date {
    constructor(...args) {
      if (args.length === 0) super(virtualNow);
      else super(...args);
    }
    static now() {
      return virtualNow;
    }
  };

  function trackedSetTimeout(fn, delay = 0, ...args) {
    const id = nextTimerId++;
    const ms = Math.max(0, Number(delay) || 0);
    activeTimers.set(id, {
      id,
      kind: 'timeout',
      fn,
      delay: ms,
      runAt: virtualNow + ms,
      args,
    });
    return id;
  }

  function trackedClearTimeout(id) {
    activeTimers.delete(id);
  }

  function trackedSetInterval(fn, delay = 1000, ...args) {
    const id = nextTimerId++;
    const ms = Math.max(1, Number(delay) || 1);
    activeTimers.set(id, {
      id,
      kind: 'interval',
      fn,
      delay: ms,
      interval: ms,
      runAt: virtualNow + ms,
      args,
    });
    return id;
  }

  function trackedClearInterval(id) {
    activeTimers.delete(id);
  }

  function trackedRaf(fn) {
    const id = nextRafId++;
    activeRafs.set(id, fn);
    return id;
  }

  function trackedCancelRaf(id) {
    activeRafs.delete(id);
  }

  function flushRafs() {
    const batch = Array.from(activeRafs.entries());
    activeRafs.clear();
    for (const [, fn] of batch) {
      if (typeof fn === 'function') fn(virtualNow);
    }
  }

  function advanceTime(ms) {
    const target = virtualNow + Math.max(0, Number(ms) || 0);
    let safety = 0;
    while (safety++ < 5000) {
      let earliest = null;
      for (const entry of activeTimers.values()) {
        if (entry.runAt <= target && (!earliest || entry.runAt < earliest.runAt || (entry.runAt === earliest.runAt && entry.id < earliest.id))) {
          earliest = entry;
        }
      }
      if (!earliest) break;
      virtualNow = Math.max(virtualNow, earliest.runAt);
      if (earliest.kind === 'interval') {
        earliest.runAt = virtualNow + earliest.interval;
      } else {
        activeTimers.delete(earliest.id);
      }
      if (typeof earliest.fn === 'function') {
        earliest.fn(...earliest.args);
      }
    }
    virtualNow = Math.max(virtualNow, target);
    flushRafs();
  }

  // 解析简单 HTML 片段到子节点，支持 ensureDock 与 openDockContextMenu 等动态 DOM
  function parseAttrs(attrStr) {
    const out = {};
    const re = /([a-zA-Z0-9_:-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g;
    let m;
    while ((m = re.exec(attrStr)) !== null) {
      const k = m[1];
      const v = m[2] ?? m[3] ?? m[4] ?? '';
      out[k] = v;
    }
    return out;
  }

  function matchesSimpleSelector(el, sel) {
    if (!el || el.nodeType !== 1 || !sel) return false;
    const parts = sel.split(',').map((s) => s.trim()).filter(Boolean);
    for (const part of parts) {
      if (matchesSingle(el, part)) return true;
    }
    return false;
  }

  function matchesSingle(el, sel) {
    if (!sel) return false;
    let rest = sel.trim();
    if (!rest) return false;
    // 简化支持复合链中的最后一个或纯单段选择器
    if (rest.includes(' ')) {
      const segs = rest.split(/\s+/).filter(Boolean);
      const last = segs.pop();
      if (!matchesAtom(el, last)) return false;
      let cur = el.parentElement;
      for (let i = segs.length - 1; i >= 0; i -= 1) {
        const seg = segs[i];
        while (cur && !matchesAtom(cur, seg)) cur = cur.parentElement;
        if (!cur) return false;
        cur = cur.parentElement;
      }
      return true;
    }
    return matchesAtom(el, rest);
  }

  function matchesAtom(el, atom) {
    if (!atom || atom === '*') return true;
    let s = atom;
    const tagMatch = s.match(/^[a-zA-Z0-9_-]+/);
    if (tagMatch) {
      if (el.tagName.toLowerCase() !== tagMatch[0].toLowerCase()) return false;
      s = s.slice(tagMatch[0].length);
    }
    while (s.length > 0) {
      if (s[0] === '#') {
        const m = s.slice(1).match(/^[^\s.#\[]+/);
        if (!m || el.id !== m[0]) return false;
        s = s.slice(1 + m[0].length);
      } else if (s[0] === '.') {
        const m = s.slice(1).match(/^[^\s.#\[]+/);
        if (!m || !el.classList.contains(m[0])) return false;
        s = s.slice(1 + m[0].length);
      } else if (s[0] === '[') {
        const end = s.indexOf(']');
        if (end < 0) return false;
        const inner = s.slice(1, end);
        const eqIdx = inner.indexOf('=');
        if (eqIdx < 0) {
          if (!el.hasAttribute(inner.trim())) return false;
        } else {
          const star = inner[eqIdx - 1] === '*';
          const attrName = (star ? inner.slice(0, eqIdx - 1) : inner.slice(0, eqIdx)).trim();
          const rawVal = inner.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, '');
          const actual = el.getAttribute(attrName);
          if (actual === null) return false;
          if (star ? !actual.includes(rawVal) : actual !== rawVal) return false;
        }
        s = s.slice(end + 1);
      } else {
        return false;
      }
    }
    return true;
  }

  function camelToKebab(prop) {
    return prop.replace(/[A-Z]/g, (ch) => `-${ch.toLowerCase()}`);
  }

  let doc;
  function makeEl(tag = 'div', initAttrs = {}) {
    const attrMap = new Map();
    const cls = new Set();
    const dataset = {};
    const styleMap = new Map();
    const children = [];
    const listeners = new Map();
    let html = '';
    let text = '';
    let rectOverride = null;

    const styleProxy = new Proxy(
      {
        setProperty: (k, v) => {
          if (v === '' || v === null || v === undefined) styleMap.delete(String(k));
          else styleMap.set(String(k), String(v));
        },
        removeProperty: (k) => {
          const prev = styleMap.get(String(k)) || '';
          styleMap.delete(String(k));
          return prev;
        },
        getPropertyValue: (k) => styleMap.get(String(k)) || '',
      },
      {
        get(target, prop) {
          if (prop in target) return target[prop];
          if (typeof prop === 'string') return styleMap.get(camelToKebab(prop)) || '';
          return undefined;
        },
        set(target, prop, value) {
          if (typeof prop === 'string') {
            const k = camelToKebab(prop);
            if (value === '' || value === null || value === undefined) styleMap.delete(k);
            else styleMap.set(k, String(value));
            return true;
          }
          target[prop] = value;
          return true;
        },
      },
    );

    const el = {
      tagName: String(tag).toUpperCase(),
      nodeType: 1,
      id: '',
      title: '',
      children,
      parentElement: null,
      dataset,
      style: styleProxy,
      complete: true,
      naturalWidth: 128,
      src: '',
      alt: '',
      value: '',
      offsetWidth: 180,
      offsetHeight: 100,
      get isConnected() {
        let cur = el;
        while (cur) {
          if (cur === doc?.documentElement) return true;
          cur = cur.parentElement;
        }
        return false;
      },
      get className() {
        return Array.from(cls).join(' ');
      },
      set className(val) {
        cls.clear();
        for (const c of String(val || '').split(/\s+/).filter(Boolean)) cls.add(c);
        attrMap.set('class', Array.from(cls).join(' '));
      },
      classList: {
        add: (...names) => {
          for (const n of names) {
            if (n) cls.add(String(n));
          }
          attrMap.set('class', Array.from(cls).join(' '));
        },
        remove: (...names) => {
          for (const n of names) cls.delete(String(n));
          attrMap.set('class', Array.from(cls).join(' '));
        },
        toggle: (n, force) => {
          const shouldAdd = force === undefined ? !cls.has(n) : Boolean(force);
          if (shouldAdd) cls.add(n);
          else cls.delete(n);
          attrMap.set('class', Array.from(cls).join(' '));
          return shouldAdd;
        },
        contains: (n) => cls.has(n),
      },
      setAttribute: (k, v) => {
        const key = String(k);
        const val = String(v);
        attrMap.set(key, val);
        if (key === 'id') el.id = val;
        if (key === 'class') el.className = val;
        if (key === 'title') el.title = val;
        if (key.startsWith('data-')) {
          const dk = key.slice(5).replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
          dataset[dk] = val;
        }
      },
      getAttribute: (k) => {
        if (k === 'id' && el.id) return el.id;
        if (k === 'class' && cls.size > 0) return Array.from(cls).join(' ');
        return attrMap.has(k) ? attrMap.get(k) : null;
      },
      hasAttribute: (k) => attrMap.has(k) || (k === 'id' && Boolean(el.id)),
      removeAttribute: (k) => {
        attrMap.delete(k);
        if (k === 'id') el.id = '';
        if (k === 'class') cls.clear();
      },
      appendChild: (c) => {
        if (!c || typeof c !== 'object') return c;
        if (c.parentElement && c.parentElement !== el) {
          const idx = c.parentElement.children.indexOf(c);
          if (idx >= 0) c.parentElement.children.splice(idx, 1);
        }
        if (!children.includes(c)) children.push(c);
        c.parentElement = el;
        return c;
      },
      prepend: (...nodes) => {
        for (const c of nodes.reverse()) {
          if (c && typeof c === 'object') {
            children.unshift(c);
            c.parentElement = el;
          }
        }
      },
      append: (...nodes) => {
        for (const c of nodes) el.appendChild(c);
      },
      insertBefore: (c, ref) => {
        if (!c || typeof c !== 'object') return c;
        const idx = ref ? children.indexOf(ref) : -1;
        if (idx >= 0) children.splice(idx, 0, c);
        else children.push(c);
        c.parentElement = el;
        return c;
      },
      insertAdjacentElement: (pos, node) => {
        if (!node || typeof node !== 'object') return node;
        const p = String(pos || '').toLowerCase();
        if (p === 'beforebegin' && el.parentElement) {
          el.parentElement.insertBefore(node, el);
        } else if (p === 'afterend' && el.parentElement) {
          const sibs = el.parentElement.children;
          const idx = sibs.indexOf(el);
          el.parentElement.insertBefore(node, idx >= 0 ? sibs[idx + 1] || null : null);
        } else if (p === 'afterbegin') {
          el.prepend(node);
        } else if (p === 'beforeend') {
          el.appendChild(node);
        }
        return node;
      },
      get nextElementSibling() {
        if (!el.parentElement) return null;
        const sibs = el.parentElement.children;
        const idx = sibs.indexOf(el);
        return idx >= 0 ? sibs[idx + 1] || null : null;
      },
      replaceWith: (next) => {
        if (!el.parentElement) return;
        const idx = el.parentElement.children.indexOf(el);
        if (idx >= 0) el.parentElement.children.splice(idx, 1, next);
        next.parentElement = el.parentElement;
        el.parentElement = null;
      },
      remove: () => {
        if (!el.parentElement) return;
        const idx = el.parentElement.children.indexOf(el);
        if (idx >= 0) el.parentElement.children.splice(idx, 1);
        el.parentElement = null;
      },
      contains: (other) => {
        if (!other) return false;
        let cur = other;
        while (cur) {
          if (cur === el) return true;
          cur = cur.parentElement;
        }
        return false;
      },
      matches: (sel) => matchesSimpleSelector(el, sel),
      closest: (sel) => {
        let cur = el;
        while (cur && cur.nodeType === 1) {
          if (matchesSimpleSelector(cur, sel)) return cur;
          cur = cur.parentElement;
        }
        return null;
      },
      querySelectorAll: (sel) => {
        const res = [];
        const walk = (node) => {
          for (const ch of node.children) {
            if (matchesSimpleSelector(ch, sel)) res.push(ch);
            walk(ch);
          }
        };
        walk(el);
        return res;
      },
      querySelector: (sel) => el.querySelectorAll(sel)[0] || null,
      addEventListener: (ev, fn, opts) => {
        if (!listeners.has(ev)) listeners.set(ev, []);
        listeners.get(ev).push({ fn, capture: Boolean(opts === true || opts?.capture) });
      },
      removeEventListener: (ev, fn) => {
        const list = listeners.get(ev) || [];
        listeners.set(ev, list.filter((item) => item.fn !== fn));
      },
      getContext: () => null,
      animate: () => ({ onfinish: null, cancel: () => {}, finished: Promise.resolve() }),
      focus: () => {},
      scrollIntoView: () => {},
      dispatchEvent: (ev) => {
        const type = String(ev?.type || ev || '');
        const eventObj = typeof ev === 'object' ? ev : { type };
        if (!eventObj.target) eventObj.target = el;
        if (!eventObj.preventDefault) eventObj.preventDefault = () => {};
        if (!eventObj.stopPropagation) {
          eventObj._stopped = false;
          eventObj.stopPropagation = () => { eventObj._stopped = true; };
        }
        const pathEls = [];
        let cur = el;
        while (cur) {
          pathEls.unshift(cur);
          cur = cur.parentElement;
        }
        for (const node of pathEls) {
          if (eventObj._stopped) break;
          for (const item of (node._listeners?.get(type) || [])) {
            if (item.capture) item.fn(eventObj);
          }
        }
        for (let i = pathEls.length - 1; i >= 0; i -= 1) {
          if (eventObj._stopped) break;
          const node = pathEls[i];
          for (const item of (node._listeners?.get(type) || [])) {
            if (!item.capture) item.fn(eventObj);
          }
          if (eventObj.bubbles === false) break;
        }
        return true;
      },
      click: () => el.dispatchEvent({ type: 'click', bubbles: true, button: 0, clientX: 280, clientY: 560 }),
      setRectOverride: (r) => { rectOverride = r; },
      getBoundingClientRect: () => {
        if (rectOverride) return { ...rectOverride };
        const left = parseFloat(styleMap.get('left'));
        const top = parseFloat(styleMap.get('top'));
        const w = el.offsetWidth || 180;
        const h = el.offsetHeight || 100;
        if (Number.isFinite(left) && Number.isFinite(top)) {
          return { left, top, width: w, height: h, right: left + w, bottom: top + h };
        }
        return { left: 0, top: 0, width: w, height: h, right: w, bottom: h };
      },
      _listeners: listeners,
    };

    Object.defineProperty(el, 'textContent', {
      get: () => {
        if (children.length === 0) return text;
        return text + children.map((c) => c.textContent).join('');
      },
      set: (v) => {
        text = String(v ?? '');
        children.length = 0;
      },
    });

    Object.defineProperty(el, 'innerHTML', {
      get: () => html,
      set: (v) => {
        html = String(v ?? '');
        children.length = 0;
        text = '';
        const stack = [el];
        const voidTags = new Set(['img', 'br', 'hr', 'input', 'meta', 'link']);
        const tokenRe = /<\/?([a-zA-Z0-9_-]+)([^>]*)>|([^<]+)/g;
        let m;
        while ((m = tokenRe.exec(html)) !== null) {
          if (m[3]) {
            const parent = stack[stack.length - 1];
            if (parent === el) text += m[3];
            else if (parent.children.length === 0) parent.textContent = parent.textContent + m[3];
            continue;
          }
          const full = m[0];
          const tagName = m[1].toLowerCase();
          const attrPart = m[2] || '';
          if (full.startsWith('</')) {
            if (stack.length > 1) stack.pop();
            continue;
          }
          const parsed = parseAttrs(attrPart);
          const child = makeEl(tagName, parsed);
          stack[stack.length - 1].appendChild(child);
          const selfClosing = full.endsWith('/>') || voidTags.has(tagName);
          if (!selfClosing) stack.push(child);
        }
      },
    });

    for (const [k, v] of Object.entries(initAttrs)) {
      el.setAttribute(k, v);
    }
    return el;
  }

  const docEl = makeEl('html');
  const headEl = makeEl('head');
  const bodyEl = makeEl('body');
  docEl.appendChild(headEl);
  docEl.appendChild(bodyEl);

  const composerBox = makeEl('div', { class: 'surface-composer-card', id: 'antigravity.agentSidePanelInputBox' });
  const composerRect = options.composerRect || { left: 240, top: 640, right: 1040, bottom: 760, width: 800, height: 120 };
  composerBox.setRectOverride(composerRect);
  const textarea = makeEl('textarea');
  textarea.setRectOverride({
    left: composerRect.left + 12,
    top: composerRect.top + 12,
    width: composerRect.width - 24,
    height: composerRect.height - 24,
    right: composerRect.right - 12,
    bottom: composerRect.bottom - 12,
  });
  const modelTrigger = makeEl('button', { type: 'button', 'data-testid': 'model-selector-trigger' });
  modelTrigger.textContent = 'Gemini 4 Neon (High)';
  modelTrigger.setRectOverride({
    left: composerRect.left + 20,
    top: composerRect.bottom - 34,
    width: 150,
    height: 24,
    right: composerRect.left + 170,
    bottom: composerRect.bottom - 10,
  });
  composerBox.appendChild(textarea);
  composerBox.appendChild(modelTrigger);
  bodyEl.appendChild(composerBox);

  const docListeners = new Map();
  const winListeners = new Map();

  doc = {
    documentElement: docEl,
    head: headEl,
    body: bodyEl,
    hidden: false,
    location: { pathname: '/chat' },
    createElement: (tag) => makeEl(tag),
    getElementById: (id) => docEl.querySelector(`#${id}`),
    querySelector: (sel) => docEl.querySelector(sel),
    querySelectorAll: (sel) => docEl.querySelectorAll(sel),
    addEventListener: (ev, fn) => {
      if (!docListeners.has(ev)) docListeners.set(ev, []);
      docListeners.get(ev).push(fn);
    },
    removeEventListener: (ev, fn) => {
      const list = docListeners.get(ev) || [];
      docListeners.set(ev, list.filter((f) => f !== fn));
    },
  };

  const persistenceCalls = {
    localStorageSetDock: [],
    fetchThemeConfigPost: [],
    patchDockCalls: [],
  };

  const storageMap = new Map();
  storageMap.set('gemineko_first_run_hint_seen_v1', '1');
  if (options.initialDockConfig) {
    storageMap.set('gemineko_host_dock_v1', JSON.stringify(options.initialDockConfig));
  }

  const sseInstances = [];
  class MockEventSource {
    constructor(url) {
      this.url = url;
      this.listeners = new Map();
      sseInstances.push(this);
    }
    addEventListener(type, fn) {
      if (!this.listeners.has(type)) this.listeners.set(type, []);
      this.listeners.get(type).push(fn);
    }
    emit(type, data) {
      for (const fn of this.listeners.get(type) || []) {
        fn({ data: typeof data === 'string' ? data : JSON.stringify(data) });
      }
    }
    close() {}
  }

  let liveActivityPayload = {
    activity: {
      conversationId: 'conv-snooze-test',
      active: false,
      role: 'neon',
      action: 'idle',
      actionLabel: '打盹摸鱼',
      phase: 'idle',
      phaseLabel: '待机中',
      model: 'gemini-4-neon',
      lastTool: '',
      spriteFile: 'neon-idle.png',
    },
  };

  const initialThemeConfig = options.initialThemeConfig || {
    enabled: true,
    dock: options.initialDockConfig || { side: 'left', catSize: 100, badgeScale: 120, locked: false, position: null },
    widgetSlots: { 'composer-dock': 'classic-dock', 'reasoning-control': 'constellation' },
    activeWidgetPacks: { 'composer-dock': 'classic-dock', 'reasoning-control': 'constellation' },
    onboarding: { firstRunHintSeen: true, workshopStatus: 'done' },
  };

  const windowObj = {
    innerWidth: Number(options.viewportWidth ?? 1280),
    innerHeight: Number(options.viewportHeight ?? 800),
    location: { pathname: '/chat' },
    EventSource: MockEventSource,
    AbortController,
    addEventListener: (ev, fn) => {
      if (!winListeners.has(ev)) winListeners.set(ev, []);
      winListeners.get(ev).push(fn);
    },
    removeEventListener: (ev, fn) => {
      const list = winListeners.get(ev) || [];
      winListeners.set(ev, list.filter((f) => f !== fn));
    },
    dispatchEvent: (ev) => {
      const type = String(ev?.type || ev || '');
      for (const fn of winListeners.get(type) || []) fn(ev);
      return true;
    },
    matchMedia: () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }),
  };

  if (options.useDockConfigBridge) {
    windowObj.__GEMINEKO_DOCK_CONFIG_BRIDGE__ = {
      patchDock: (nextDock) => {
        persistenceCalls.patchDockCalls.push(structuredClone(nextDock));
        return nextDock;
      },
    };
  }

  const sandbox = {
    window: windowObj,
    document: doc,
    location: { pathname: '/chat' },
    navigator: { language: 'zh-CN' },
    Date: VirtualDate,
    CustomEvent: class CustomEvent {
      constructor(type, init = {}) {
        this.type = type;
        this.detail = init.detail;
      }
    },
    Event: class Event {
      constructor(type, init = {}) {
        this.type = type;
        this.bubbles = Boolean(init.bubbles);
      }
    },
    localStorage: {
      getItem: (k) => (storageMap.has(k) ? storageMap.get(k) : null),
      setItem: (k, v) => {
        storageMap.set(k, String(v));
        if (k === 'gemineko_host_dock_v1') {
          persistenceCalls.localStorageSetDock.push(JSON.parse(String(v)));
        }
      },
      removeItem: (k) => storageMap.delete(k),
    },
    sessionStorage: {
      getItem: () => null,
      setItem: () => {},
      removeItem: () => {},
    },
    MutationObserver: class {
      observe() {}
      disconnect() {}
      takeRecords() { return []; }
    },
    ResizeObserver: class {
      observe() {}
      disconnect() {}
    },
    EventSource: MockEventSource,
    AbortController,
    requestAnimationFrame: trackedRaf,
    cancelAnimationFrame: trackedCancelRaf,
    setTimeout: trackedSetTimeout,
    clearTimeout: trackedClearTimeout,
    setInterval: trackedSetInterval,
    clearInterval: trackedClearInterval,
    getComputedStyle: (el) => ({
      display: el.style?.display || 'flex',
      visibility: el.classList?.contains?.('is-hidden') ? 'hidden' : (el.style?.visibility || 'visible'),
      opacity: el.classList?.contains?.('is-hidden') ? '0' : (el.style?.opacity || '1'),
      pointerEvents: el.classList?.contains?.('is-hidden') ? 'none' : (el.style?.pointerEvents || 'auto'),
      backgroundColor: 'rgb(255, 255, 255)',
      flexDirection: 'row',
    }),
    URL,
    fetch: async (url, init = {}) => {
      const u = String(url);
      if (u.includes('/api/theme/config') && String(init?.method || 'GET').toUpperCase() === 'POST') {
        persistenceCalls.fetchThemeConfigPost.push(JSON.parse(String(init.body || '{}')));
        return { ok: true, json: async () => ({ ok: true }) };
      }
      if (u.includes('/api/theme/config')) {
        return { ok: true, json: async () => ({ config: initialThemeConfig }) };
      }
      if (u.includes('/api/live-activity')) {
        return { ok: true, json: async () => liveActivityPayload };
      }
      return { ok: true, json: async () => ({ ok: true }) };
    },
  };
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);

  if (options.initialThemeConfig) {
    const script = buildCdpOverlayScript('http://127.0.0.1:44123', '', {
      sideToken: 'test-token',
      getThemeConfig: () => initialThemeConfig,
    });
    vm.runInContext(script, sandbox);
  } else {
    COMPILED_DEFAULT_SCRIPT.runInContext(sandbox);
  }
  advanceTime(250);

  return {
    sandbox,
    window: windowObj,
    document: doc,
    composerBox,
    modelTrigger,
    activeTimers,
    persistenceCalls,
    storageMap,
    getNow: () => virtualNow,
    advanceTime,
    flushRafs,
    setLiveActivity: (patch) => {
      liveActivityPayload = { activity: { ...liveActivityPayload.activity, ...patch } };
    },
    emitThemeConfigSse: (cfg) => {
      for (const sse of sseInstances) sse.emit('theme-config', cfg);
    },
    emitResize: (w, h) => {
      windowObj.innerWidth = w;
      windowObj.innerHeight = h;
      windowObj.dispatchEvent({ type: 'resize' });
      flushRafs();
    },
    openContextMenuOnDock: (clientX = 280, clientY = 560) => {
      const dock = doc.getElementById('gemineko-cdp-composer-dock');
      assert.ok(dock, 'dock must exist before opening contextmenu');
      const catEl = dock.querySelector('.gk-dock-cat');
      assert.ok(catEl, 'dock cat element must exist');
      catEl.dispatchEvent({
        type: 'contextmenu',
        bubbles: true,
        shiftKey: false,
        altKey: false,
        clientX,
        clientY,
      });
      return doc.getElementById('gemineko-dock-context-menu');
    },
    clickSnoozeMenuItem: () => {
      const menu = doc.getElementById('gemineko-dock-context-menu');
      assert.ok(menu, 'context menu must exist');
      const snoozeBtn = menu.querySelector('button[data-dock-act="snooze-30s"]');
      assert.ok(snoozeBtn, 'snooze-30s menu button must exist');
      assert.match(snoozeBtn.textContent, /暂时隐藏\s*30\s*秒/);
      snoozeBtn.click();
      return { menu, snoozeBtn };
    },
    countSnoozeTimers: () => {
      let count = 0;
      for (const t of activeTimers.values()) {
        if (t.kind === 'timeout' && t.delay === 30000) count += 1;
      }
      return count;
    },
    getSnoozeTimers: () => {
      return Array.from(activeTimers.values()).filter((t) => t.kind === 'timeout' && t.delay === 30000);
    },
    unmount: () => {
      try {
        windowObj.__GEMINEKO_CDP_UNMOUNT__?.();
      } catch {}
    },
  };
}

// ============================================================================
// 1. 右键菜单第 3 项、立即隐藏、关联视图联动与 30s 原位恢复端到端验证
// ============================================================================

test('dock context menu renders 3rd item 「暂时隐藏 30 秒」, hides dock+bubble+sticker immediately, repositions reasoning galaxy, and restores after 30s', () => {
  const env = createHostOverlaySandbox({
    viewportWidth: 1280,
    viewportHeight: 800,
    composerRect: { left: 100, top: 640, right: 1180, bottom: 760, width: 1080, height: 120 },
  });
  try {
    const dock = env.document.getElementById('gemineko-cdp-composer-dock');
    assert.ok(dock, 'composer dock should be mounted');
    assert.equal(dock.classList.contains('is-hidden'), false, 'dock should initially be visible');

    const beforeLeft = dock.style.left;
    const beforeTop = dock.style.top;

    // 挂载头顶气泡与收工贴纸，并打开推理星穹弹层
    env.window.__GEMINEKO_THEME_API__.showSpeechBubble('测试气泡喵~', 8000);
    assert.ok(env.document.querySelector('.gk-speech-bubble'), 'speech bubble should exist before snooze');

    const fakeFinishToast = env.document.createElement('div');
    fakeFinishToast.id = 'gemineko-meme-finish-toast';
    env.document.body.appendChild(fakeFinishToast);
    assert.ok(env.document.getElementById('gemineko-meme-finish-toast'), 'finish toast should exist before snooze');

    // 打开推理星穹弹层（mouseenter pill trigger）
    const pillTrigger = env.document.getElementById('gemineko-reasoning-pill-trigger');
    assert.ok(pillTrigger, 'reasoning pill trigger should exist');
    pillTrigger.dispatchEvent({ type: 'mouseenter', bubbles: true });
    const sliderPop = env.document.getElementById('gemineko-reasoning-slider-pop');
    assert.ok(sliderPop, 'reasoning slider popover should open');
    const popLayoutBefore = `${sliderPop.getAttribute('data-dock')}|${sliderPop.style.left}|${sliderPop.style.bottom}`;

    // 右键挂件，验证菜单共 3 项且第 3 项为「暂时隐藏 30 秒」
    const menu = env.openContextMenuOnDock(280, 560);
    assert.ok(menu.classList.contains('is-open'), 'context menu should be open');
    const buttons = menu.querySelectorAll('button[data-dock-act]');
    assert.equal(buttons.length, 3, 'context menu must contain 3 items');
    assert.equal(buttons[0].getAttribute('data-dock-act'), 'toggle-lock');
    assert.equal(buttons[1].getAttribute('data-dock-act'), 'reset-pos');
    assert.equal(buttons[2].getAttribute('data-dock-act'), 'snooze-30s');
    assert.match(buttons[2].textContent, /暂时隐藏\s*30\s*秒/);

    // 点击「暂时隐藏 30 秒」
    env.clickSnoozeMenuItem();
    assert.equal(menu.classList.contains('is-open'), false, 'context menu must close immediately');
    assert.equal(dock.classList.contains('is-hidden'), true, 'dock must be hidden immediately');
    assert.equal(dock.style.pointerEvents, 'none', 'dock must set pointer-events: none immediately');
    assert.equal(env.document.querySelector('.gk-speech-bubble'), null, 'speech bubble must be dismissed immediately');
    assert.equal(env.document.getElementById('gemineko-meme-finish-toast'), null, 'finish sticker must be dismissed immediately');

    // 验证推理星穹收到重定位通知（因 dock 已隐藏，避让条件改变并重新对齐）
    const popLayoutDuring = `${sliderPop.getAttribute('data-dock')}|${sliderPop.style.left}|${sliderPop.style.bottom}`;
    assert.notEqual(popLayoutDuring, popLayoutBefore, 'reasoning galaxy must reposition immediately when dock snoozes');

    // 未满 30 秒保持隐藏
    env.advanceTime(29999);
    assert.equal(dock.classList.contains('is-hidden'), true, 'dock must remain hidden at 29999ms');
    assert.equal(dock.style.pointerEvents, 'none', 'pointer-events must remain none at 29999ms');

    // 满 30 秒原位恢复显示并再次通知推理星穹重定位
    env.advanceTime(1);
    assert.equal(dock.classList.contains('is-hidden'), false, 'dock must restore visibility at 30000ms');
    assert.notEqual(dock.style.pointerEvents, 'none', 'dock must restore pointer-events after snooze ends');
    assert.equal(dock.style.left, beforeLeft, 'dock left must restore to exact original position');
    assert.equal(dock.style.top, beforeTop, 'dock top must restore to exact original position');
    const popLayoutAfter = `${sliderPop.getAttribute('data-dock')}|${sliderPop.style.left}|${sliderPop.style.bottom}`;
    assert.equal(popLayoutAfter, popLayoutBefore, 'reasoning galaxy must realign with restored dock after 30s');
  } finally {
    env.unmount();
  }
});

// ============================================================================
// 2. 属性 1（>=100 组）：暂避窗口期内防抢显不变量
// ============================================================================

test('Property 1 (120 PRNG trials): syncDockPosition / activity updates / model switches / theme refreshes / resize never unhide dock during 30s snooze', async () => {
  const seed = 0x57a10001;
  const rng = createMulberry32(seed);
  const roles = ['neon', 'hydrogen', 'carbon', 'claude', 'gpt'];
  const models = ['gemini-4-neon', 'gemini-4-hydrogen', 'gemini-4-carbon', 'claude-sonnet-5-5', 'gpt-6.2-sol'];

  for (let trial = 0; trial < 120; trial += 1) {
    const side = pickOne(rng, ['left', 'right']);
    const env = createHostOverlaySandbox({
      initialDockConfig: { side, catSize: randInt(rng, 72, 120), badgeScale: 110, locked: rng() > 0.5, position: null },
      viewportWidth: randInt(rng, 960, 1680),
      viewportHeight: randInt(rng, 680, 1080),
    });
    try {
      const dock = env.document.getElementById('gemineko-cdp-composer-dock');
      env.openContextMenuOnDock();
      env.clickSnoozeMenuItem();

      let elapsed = 0;
      const steps = randInt(rng, 4, 10);
      for (let s = 0; s < steps; s += 1) {
        const remaining = 29999 - elapsed;
        if (remaining <= 2) break;
        const dt = randInt(rng, 1, Math.max(1, Math.floor(remaining / (steps - s + 1))));
        elapsed += dt;
        env.advanceTime(dt);

        const op = randInt(rng, 0, 4);
        if (op === 0) {
          env.window.__GEMINEKO_DOCK_API__.syncPosition();
        } else if (op === 1) {
          const nextRole = pickOne(rng, roles);
          const nextModel = pickOne(rng, models);
          env.setLiveActivity({ active: rng() > 0.4, role: nextRole, model: nextModel, action: 'editing', phase: 'executor' });
          await Promise.resolve();
          const pollStep = Math.min(2500, 29999 - elapsed);
          if (pollStep > 0) {
            elapsed += pollStep;
            env.advanceTime(pollStep);
          }
        } else if (op === 2) {
          env.emitThemeConfigSse({
            enabled: true,
            dock: { side, catSize: randInt(rng, 72, 120), badgeScale: 115, locked: false, position: null },
            widgetSlots: { 'composer-dock': pickOne(rng, ['classic-dock', 'mini-cat']) },
          });
        } else if (op === 3) {
          env.emitResize(randInt(rng, 900, 1700), randInt(rng, 650, 1050));
        } else {
          env.window.dispatchEvent(new env.sandbox.CustomEvent('gemineko:dock-config-updated', {}));
        }

        const hiddenOk = dock.classList.contains('is-hidden') === true;
        const peOk = dock.style.pointerEvents === 'none';
        if (!hiddenOk || !peOk) {
          assert.fail(
            `Property 1 failed (seed=0x${seed.toString(16)}, trial=${trial}, step=${s}, op=${op}, elapsed=${elapsed}): hidden=${hiddenOk}, pointerEvents=${dock.style.pointerEvents}`,
          );
        }
      }
    } finally {
      env.unmount();
    }
  }
});

// ============================================================================
// 3. 属性 2（>=100 组）：零持久化改动不变量
// ============================================================================

test('Property 2 (120 PRNG trials): snoozing and restoring perform zero persistence writes and never mutate dock.position', async () => {
  const seed = 0x57a10002;
  const rng = createMulberry32(seed);

  for (let trial = 0; trial < 120; trial += 1) {
    const hasCustomPos = rng() > 0.35;
    const customPos = hasCustomPos
      ? {
          anchor: pickOne(rng, ['composer', 'viewport']),
          offsetX: randInt(rng, -200, 300),
          offsetY: randInt(rng, -250, -20),
          edgeX: pickOne(rng, ['left', 'right']),
          edgeY: pickOne(rng, ['top', 'bottom']),
          marginX: randInt(rng, 8, 240),
          marginY: randInt(rng, 8, 240),
        }
      : null;
    const initialDock = {
      side: pickOne(rng, ['left', 'right']),
      catSize: randInt(rng, 64, 132),
      badgeScale: randInt(rng, 90, 140),
      locked: rng() > 0.5,
      position: customPos,
    };

    const env = createHostOverlaySandbox({
      initialDockConfig: initialDock,
      useDockConfigBridge: rng() > 0.5,
    });
    try {
      // 等待启动期初始 fetch('/api/theme/config') 微任务落定后清零计数，仅测 snooze 触发与恢复全过程
      await Promise.resolve();
      await Promise.resolve();
      env.persistenceCalls.localStorageSetDock.length = 0;
      env.persistenceCalls.fetchThemeConfigPost.length = 0;
      env.persistenceCalls.patchDockCalls.length = 0;

      const beforeStorageRaw = env.storageMap.get('gemineko_host_dock_v1');
      const beforePos = env.window.__GEMINEKO_THEME_API__.getDockConfig().position;

      env.openContextMenuOnDock();
      env.clickSnoozeMenuItem();
      env.advanceTime(randInt(rng, 1000, 15000));
      env.advanceTime(30000);
      await Promise.resolve();

      const afterStorageRaw = env.storageMap.get('gemineko_host_dock_v1');
      const afterPos = env.window.__GEMINEKO_THEME_API__.getDockConfig().position;

      assert.equal(
        env.persistenceCalls.localStorageSetDock.length,
        0,
        `Property 2 failed (seed=0x${seed.toString(16)}, trial=${trial}): localStorage.setItem called ${env.persistenceCalls.localStorageSetDock.length} times`,
      );
      assert.equal(
        env.persistenceCalls.fetchThemeConfigPost.length,
        0,
        `Property 2 failed (seed=0x${seed.toString(16)}, trial=${trial}): POST /api/theme/config called`,
      );
      assert.equal(
        env.persistenceCalls.patchDockCalls.length,
        0,
        `Property 2 failed (seed=0x${seed.toString(16)}, trial=${trial}): patchDock called`,
      );
      assert.equal(afterStorageRaw, beforeStorageRaw, `Property 2 failed (seed=0x${seed.toString(16)}, trial=${trial}): storage mutated`);
      assert.deepEqual(afterPos, beforePos, `Property 2 failed (seed=0x${seed.toString(16)}, trial=${trial}): dock.position mutated`);
    } finally {
      env.unmount();
    }
  }
});

// ============================================================================
// 4. 属性 3（>=100 组）：连续重复触发幂等重置 30s 定时器并销毁旧定时器
// ============================================================================

test('Property 3 (120 PRNG trials): repeated triggers idempotently clear old timer and reset full 30s window from latest trigger', () => {
  const seed = 0x57a10003;
  const rng = createMulberry32(seed);

  for (let trial = 0; trial < 120; trial += 1) {
    const env = createHostOverlaySandbox();
    try {
      const dock = env.document.getElementById('gemineko-cdp-composer-dock');
      const repeatCount = randInt(rng, 2, 6);
      let lastTriggerAt = 0;

      for (let k = 0; k < repeatCount; k += 1) {
        if (k > 0) {
          const dt = randInt(rng, 10, 25000);
          env.advanceTime(dt);
          assert.equal(dock.classList.contains('is-hidden'), true, `should still be hidden before 30s (trial=${trial}, k=${k})`);
        }
        env.openContextMenuOnDock();
        env.clickSnoozeMenuItem();
        lastTriggerAt = env.getNow();

        const snoozeTimers = env.getSnoozeTimers();
        assert.equal(
          snoozeTimers.length,
          1,
          `Property 3 failed (seed=0x${seed.toString(16)}, trial=${trial}, k=${k}): expected exactly 1 active snooze timer, got ${snoozeTimers.length}`,
        );
        assert.equal(
          snoozeTimers[0].runAt,
          lastTriggerAt + 30000,
          `Property 3 failed (seed=0x${seed.toString(16)}, trial=${trial}, k=${k}): timer runAt mismatch`,
        );
      }

      // 推进到最后一次触发后的 29999ms，应依然隐藏
      env.advanceTime(29999);
      assert.equal(dock.classList.contains('is-hidden'), true, `Property 3 failed (seed=0x${seed.toString(16)}, trial=${trial}): unhid early before 30000ms from last trigger`);

      // 再推进 1ms，满 30000ms 立即恢复
      env.advanceTime(1);
      assert.equal(dock.classList.contains('is-hidden'), false, `Property 3 failed (seed=0x${seed.toString(16)}, trial=${trial}): failed to restore at 30000ms from last trigger`);
      assert.equal(env.countSnoozeTimers(), 0, `Property 3 failed (seed=0x${seed.toString(16)}, trial=${trial}): timer left active after restore`);
    } finally {
      env.unmount();
    }
  }
});

// ============================================================================
// 5. 属性 4（>=100 组）：30 秒后原位淡入恢复与推理星穹对齐不变量
// ============================================================================

test('Property 4 (120 PRNG trials): dock restores at exact original anchored position and realigns reasoning galaxy after 30s', () => {
  const seed = 0x57a10004;
  const rng = createMulberry32(seed);

  for (let trial = 0; trial < 120; trial += 1) {
    const vw = randInt(rng, 1024, 1720);
    const vh = randInt(rng, 700, 1100);
    const hasCustomPos = rng() > 0.4;
    const position = hasCustomPos
      ? {
          anchor: pickOne(rng, ['composer', 'viewport']),
          offsetX: randInt(rng, 0, 260),
          offsetY: randInt(rng, -220, -40),
          edgeX: pickOne(rng, ['left', 'right']),
          edgeY: pickOne(rng, ['top', 'bottom']),
          marginX: randInt(rng, 16, 320),
          marginY: randInt(rng, 16, 320),
        }
      : null;

    const env = createHostOverlaySandbox({
      viewportWidth: vw,
      viewportHeight: vh,
      composerRect: { left: 200, top: vh - 160, right: vw - 200, bottom: vh - 40, width: vw - 400, height: 120 },
      initialDockConfig: {
        side: pickOne(rng, ['left', 'right']),
        catSize: randInt(rng, 70, 120),
        badgeScale: 110,
        locked: rng() > 0.5,
        position,
      },
    });
    try {
      const dock = env.document.getElementById('gemineko-cdp-composer-dock');
      const expectedLeft = dock.style.left;
      const expectedTop = dock.style.top;
      const expectedRightClass = dock.classList.contains('is-right');

      const pillTrigger = env.document.getElementById('gemineko-reasoning-pill-trigger');
      pillTrigger?.dispatchEvent({ type: 'mouseenter', bubbles: true });
      const sliderPop = env.document.getElementById('gemineko-reasoning-slider-pop');
      assert.ok(sliderPop, `reasoning slider popover missing (trial=${trial})`);

      // 给气泡与贴纸造出当前存在状态
      env.window.__GEMINEKO_THEME_API__.showSpeechBubble('bubble-' + trial, 10000);
      const toast = env.document.createElement('div');
      toast.id = 'gemineko-meme-finish-toast';
      env.document.body.appendChild(toast);

      env.openContextMenuOnDock();
      env.clickSnoozeMenuItem();

      assert.equal(dock.classList.contains('is-hidden'), true);
      assert.equal(dock.style.pointerEvents, 'none');
      assert.equal(env.document.querySelector('.gk-speech-bubble'), null);
      assert.equal(env.document.getElementById('gemineko-meme-finish-toast'), null);

      env.advanceTime(30000);

      assert.equal(dock.classList.contains('is-hidden'), false, `Property 4 failed (seed=0x${seed.toString(16)}, trial=${trial}): dock not visible after 30s`);
      assert.notEqual(dock.style.pointerEvents, 'none', `Property 4 failed (seed=0x${seed.toString(16)}, trial=${trial}): pointerEvents still none`);
      assert.equal(dock.style.left, expectedLeft, `Property 4 failed (seed=0x${seed.toString(16)}, trial=${trial}): left changed`);
      assert.equal(dock.style.top, expectedTop, `Property 4 failed (seed=0x${seed.toString(16)}, trial=${trial}): top changed`);
      assert.equal(dock.classList.contains('is-right'), expectedRightClass, `Property 4 failed (seed=0x${seed.toString(16)}, trial=${trial}): side class changed`);
      assert.ok(sliderPop.style.left && sliderPop.style.bottom, `Property 4 failed (seed=0x${seed.toString(16)}, trial=${trial}): reasoning popover not realigned`);
    } finally {
      env.unmount();
    }
  }
});

// ============================================================================
// 6. 属性 5（>=100 组）：暂避期间切换为 native / 禁用，到期绝不复活挂件
// ============================================================================

test('Property 5 (120 PRNG trials): switching composer-dock to native during snooze prevents timer expiry from resurrecting dock', () => {
  const seed = 0x57a10005;
  const rng = createMulberry32(seed);

  for (let trial = 0; trial < 120; trial += 1) {
    const env = createHostOverlaySandbox();
    try {
      env.openContextMenuOnDock();
      env.clickSnoozeMenuItem();

      const switchAt = randInt(rng, 100, 29000);
      env.advanceTime(switchAt);

      // 用户在暂避期间将挂件切为 native/禁用
      const nextCfg = {
        enabled: true,
        widgetSlots: { 'composer-dock': 'native', 'reasoning-control': 'constellation' },
        activeWidgetPacks: { 'composer-dock': 'native', 'reasoning-control': 'constellation' },
      };
      if (rng() > 0.5) {
        env.emitThemeConfigSse(nextCfg);
      } else {
        env.window.__GEMINEKO_THEME_API__.applyConfig(nextCfg);
      }

      assert.equal(
        env.document.getElementById('gemineko-cdp-composer-dock'),
        null,
        `dock should be removed when switched to native (trial=${trial})`,
      );

      // 推进时间跨过 30 秒到期时刻
      env.advanceTime(30000 - switchAt + randInt(rng, 0, 5000));

      const resurrected = env.document.getElementById('gemineko-cdp-composer-dock');
      assert.equal(
        resurrected,
        null,
        `Property 5 failed (seed=0x${seed.toString(16)}, trial=${trial}, switchAt=${switchAt}): dock resurrected after native switch`,
      );
    } finally {
      env.unmount();
    }
  }
});

// ============================================================================
// 7. 属性 6（>=100 组）：__GEMINEKO_CDP_UNMOUNT__ 彻底清理定时器并复位内存状态
// ============================================================================

test('Property 6 (120 PRNG trials): __GEMINEKO_CDP_UNMOUNT__ clears snooze timer and resets snooze state with zero dangling callbacks', () => {
  const seed = 0x57a10006;
  const rng = createMulberry32(seed);

  for (let trial = 0; trial < 120; trial += 1) {
    const env = createHostOverlaySandbox();
    env.openContextMenuOnDock();
    env.clickSnoozeMenuItem();

    assert.equal(env.countSnoozeTimers(), 1, `expected 1 snooze timer before unmount (trial=${trial})`);
    assert.equal(env.window.__GEMINEKO_DOCK_API__.isSnoozed(), true, `expected isSnoozed() === true before unmount (trial=${trial})`);

    const unmountAt = randInt(rng, 0, 29500);
    env.advanceTime(unmountAt);

    env.window.__GEMINEKO_CDP_UNMOUNT__();

    assert.equal(
      env.countSnoozeTimers(),
      0,
      `Property 6 failed (seed=0x${seed.toString(16)}, trial=${trial}, unmountAt=${unmountAt}): snooze timer survived __GEMINEKO_CDP_UNMOUNT__`,
    );
    assert.equal(
      env.document.getElementById('gemineko-cdp-composer-dock'),
      null,
      `Property 6 failed (seed=0x${seed.toString(16)}, trial=${trial}): dock not removed on unmount`,
    );

    // 推进剩余时间，绝不能抛出异常或重建 dock
    assert.doesNotThrow(() => env.advanceTime(35000));
    assert.equal(
      env.document.getElementById('gemineko-cdp-composer-dock'),
      null,
      `Property 6 failed (seed=0x${seed.toString(16)}, trial=${trial}): dangling timer recreated dock after unmount`,
    );
  }
});
