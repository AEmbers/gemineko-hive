import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
import {
  decodeDockPosition,
  encodeDockPosition,
  normalizeDockPosition,
} from '../src/cdp/dock-drag-geometry.mjs';
import { buildCdpOverlayScript } from '../src/cdp/host-injector.mjs';

/**
 * Mulberry32 确定性 PRNG：保证随机样本可 100% 复现。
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

/**
 * 构建包含三栏工作台 DOM（左侧边栏 + 中间对话区 + 右侧编辑区）、
 * 可触发 ResizeObserver 与指针拖拽事件的轻量宿主沙箱。
 */
function createThreePaneHostSandbox(options = {}) {
  const vw = Number(options.viewportWidth ?? 1440);
  const vh = Number(options.viewportHeight ?? 900);
  let virtualNow = 1_765_000_000_000;
  let nextTimerId = 1;
  const activeTimers = new Map();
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
    activeTimers.set(id, { id, kind: 'timeout', fn, delay: ms, runAt: virtualNow + ms, args });
    return id;
  }
  function trackedClearTimeout(id) {
    activeTimers.delete(id);
  }
  function trackedSetInterval(fn, delay = 1000, ...args) {
    const id = nextTimerId++;
    const ms = Math.max(1, Number(delay) || 1);
    activeTimers.set(id, { id, kind: 'interval', fn, delay: ms, interval: ms, runAt: virtualNow + ms, args });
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
    while (safety++ < 2000) {
      let earliest = null;
      for (const entry of activeTimers.values()) {
        if (entry.runAt <= target && (!earliest || entry.runAt < earliest.runAt || (entry.runAt === earliest.runAt && entry.id < earliest.id))) {
          earliest = entry;
        }
      }
      if (!earliest) break;
      virtualNow = Math.max(virtualNow, earliest.runAt);
      if (earliest.kind === 'interval') earliest.runAt = virtualNow + earliest.interval;
      else activeTimers.delete(earliest.id);
      if (typeof earliest.fn === 'function') earliest.fn(...earliest.args);
    }
    virtualNow = Math.max(virtualNow, target);
    flushRafs();
  }

  function parseAttrs(attrStr) {
    const out = {};
    const re = /([a-zA-Z0-9_:-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g;
    let m;
    while ((m = re.exec(attrStr)) !== null) {
      out[m[1]] = m[2] ?? m[3] ?? m[4] ?? '';
    }
    return out;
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

  function matchesSingle(el, sel) {
    if (!sel) return false;
    const rest = sel.trim();
    if (!rest) return false;
    if (rest.includes(' ')) {
      const segs = rest.split(/\s+/).filter(Boolean);
      const last = segs.pop();
      if (!matchesAtom(el, last)) return false;
      let cur = el.parentElement;
      for (let i = segs.length - 1; i >= 0; i -= 1) {
        while (cur && !matchesAtom(cur, segs[i])) cur = cur.parentElement;
        if (!cur) return false;
        cur = cur.parentElement;
      }
      return true;
    }
    return matchesAtom(el, rest);
  }

  function matchesSimpleSelector(el, sel) {
    if (!el || el.nodeType !== 1 || !sel) return false;
    for (const part of sel.split(',').map((s) => s.trim()).filter(Boolean)) {
      if (matchesSingle(el, part)) return true;
    }
    return false;
  }

  function camelToKebab(prop) {
    return prop.replace(/[A-Z]/g, (ch) => `-${ch.toLowerCase()}`);
  }

  let doc;
  const dockInitialW = Number(options.dockWidth ?? 220);
  const dockInitialH = Number(options.dockHeight ?? 100);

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
      offsetWidth: dockInitialW,
      offsetHeight: dockInitialH,
      setPointerCapture: () => {},
      releasePointerCapture: () => {},
      hasPointerCapture: () => false,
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
          for (const n of names) if (n) cls.add(String(n));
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
      removeEventListener: (ev, fn, opts) => {
        const list = listeners.get(ev) || [];
        const cap = Boolean(opts === true || opts?.capture);
        listeners.set(ev, list.filter((item) => !(item.fn === fn && item.capture === cap)));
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
      setRectOverride: (r) => { rectOverride = r; },
      getBoundingClientRect: () => {
        if (rectOverride) return { ...rectOverride };
        const left = parseFloat(styleMap.get('left'));
        const top = parseFloat(styleMap.get('top'));
        // 模拟 CSS max-width: var(--gk-composer-w) 对挂件真实宽度的自适应收缩
        let w = el.offsetWidth || dockInitialW;
        if (el.id === 'gemineko-cdp-composer-dock' && el.getAttribute('data-gk-composer-constrained') === '1') {
          const compW = parseFloat(styleMap.get('--gk-composer-w'));
          if (Number.isFinite(compW) && compW > 0) {
            w = Math.min(w, Math.round(compW));
          }
        }
        const h = el.offsetHeight || dockInitialH;
        if (Number.isFinite(left) && Number.isFinite(top)) {
          return { left, top, width: w, height: h, right: left + w, bottom: top + h };
        }
        return { left: 0, top: 0, width: w, height: h, right: w, bottom: h };
      },
      _listeners: listeners,
    };

    Object.defineProperty(el, 'textContent', {
      get: () => (children.length === 0 ? text : text + children.map((c) => c.textContent).join('')),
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
          const child = makeEl(tagName, parseAttrs(attrPart));
          stack[stack.length - 1].appendChild(child);
          if (!full.endsWith('/>') && !voidTags.has(tagName)) stack.push(child);
        }
      },
    });

    for (const [k, v] of Object.entries(initAttrs)) el.setAttribute(k, v);
    return el;
  }

  // 构建真实嵌套的三栏 IDE DOM 结构（侧边栏 + 5 层嵌套对话区 + 右侧编辑区）
  const docEl = makeEl('html');
  const headEl = makeEl('head');
  const bodyEl = makeEl('body');
  docEl.appendChild(headEl);
  docEl.appendChild(bodyEl);

  const workbenchRow = makeEl('div', { class: 'workbench-row' });
  const leftSidebar = makeEl('div', { class: 'left-sidebar' });
  const chatPane = makeEl('div', { class: 'chat-pane', 'data-testid': 'conversation-view' });
  const chatWrap1 = makeEl('div', { class: 'chat-wrap-1' });
  const chatWrap2 = makeEl('div', { class: 'chat-wrap-2' });
  const chatWrap3 = makeEl('div', { class: 'chat-wrap-3' });
  const chatWrap4 = makeEl('div', { class: 'chat-wrap-4' });
  const editorPane = makeEl('div', { class: 'editor-pane' });

  const initialComposerRect = options.composerRect || {
    left: 260,
    top: 720,
    right: 880,
    bottom: 860,
    width: 620,
    height: 140,
  };
  const composerBox = makeEl('div', { class: 'surface-composer-card', id: 'antigravity.agentSidePanelInputBox' });
  composerBox.setRectOverride(initialComposerRect);
  const textarea = makeEl('textarea');
  textarea.setRectOverride({
    left: initialComposerRect.left + 12,
    top: initialComposerRect.top + 12,
    width: initialComposerRect.width - 24,
    height: initialComposerRect.height - 24,
    right: initialComposerRect.right - 12,
    bottom: initialComposerRect.bottom - 12,
  });

  composerBox.appendChild(textarea);
  chatWrap4.appendChild(composerBox);
  chatWrap3.appendChild(chatWrap4);
  chatWrap2.appendChild(chatWrap3);
  chatWrap1.appendChild(chatWrap2);
  chatPane.appendChild(chatWrap1);
  workbenchRow.appendChild(leftSidebar);
  workbenchRow.appendChild(chatPane);
  workbenchRow.appendChild(editorPane);
  bodyEl.appendChild(workbenchRow);

  leftSidebar.setRectOverride({ left: 0, top: 0, right: 240, bottom: vh, width: 240, height: vh });
  chatPane.setRectOverride({ left: 240, top: 0, right: 900, bottom: vh, width: 660, height: vh });
  editorPane.setRectOverride({ left: 900, top: 0, right: vw, bottom: vh, width: vw - 900, height: vh });

  const docListeners = new Map();
  const winListeners = new Map();
  doc = {
    documentElement: docEl,
    head: headEl,
    body: bodyEl,
    hidden: false,
    location: { pathname: '/chat' },
    createElement: (tag) => makeEl(tag),
    getElementById: (id) => {
      const targetId = String(id || '');
      const walk = (node) => {
        if (node.id === targetId) return node;
        for (const ch of node.children) {
          const hit = walk(ch);
          if (hit) return hit;
        }
        return null;
      };
      return walk(docEl);
    },
    querySelector: (sel) => docEl.querySelector(sel),
    querySelectorAll: (sel) => docEl.querySelectorAll(sel),
    addEventListener: (ev, fn, opts) => {
      if (!docListeners.has(ev)) docListeners.set(ev, []);
      docListeners.get(ev).push({ fn, capture: Boolean(opts === true || opts?.capture) });
    },
    removeEventListener: (ev, fn, opts) => {
      const list = docListeners.get(ev) || [];
      const cap = Boolean(opts === true || opts?.capture);
      docListeners.set(ev, list.filter((item) => !(item.fn === fn && item.capture === cap)));
    },
  };

  const storageMap = new Map();
  if (options.initialDockConfig) {
    storageMap.set('gemineko_host_dock_v1', JSON.stringify(options.initialDockConfig));
  }

  const resizeObservers = [];
  class MockResizeObserver {
    constructor(cb) {
      this.cb = cb;
      this.targets = new Set();
      resizeObservers.push(this);
    }
    observe(target) {
      if (target) this.targets.add(target);
    }
    unobserve(target) {
      this.targets.delete(target);
    }
    disconnect() {
      this.targets.clear();
    }
  }

  class MockEventSource {
    constructor() {}
    addEventListener() {}
    close() {}
  }

  const initialThemeConfig = {
    enabled: true,
    dock: options.initialDockConfig || { side: 'left', catSize: 100, badgeScale: 120, locked: false, position: null },
    widgetSlots: { 'composer-dock': 'classic-dock', 'reasoning-control': 'constellation' },
    activeWidgetPacks: { 'composer-dock': 'classic-dock', 'reasoning-control': 'constellation' },
  };

  const windowObj = {
    innerWidth: vw,
    innerHeight: vh,
    location: { pathname: '/chat' },
    EventSource: MockEventSource,
    AbortController,
    addEventListener: (ev, fn, opts) => {
      if (!winListeners.has(ev)) winListeners.set(ev, []);
      winListeners.get(ev).push({ fn, capture: Boolean(opts === true || opts?.capture) });
    },
    removeEventListener: (ev, fn, opts) => {
      const list = winListeners.get(ev) || [];
      const cap = Boolean(opts === true || opts?.capture);
      winListeners.set(ev, list.filter((item) => !(item.fn === fn && item.capture === cap)));
    },
    dispatchEvent: (ev) => {
      const type = String(ev?.type || ev || '');
      for (const item of winListeners.get(type) || []) item.fn(ev);
      return true;
    },
    matchMedia: () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }),
  };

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
      setItem: (k, v) => storageMap.set(k, String(v)),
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
    ResizeObserver: MockResizeObserver,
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
    fetch: async (url) => {
      const u = String(url);
      if (u.includes('/api/theme/config')) return { ok: true, json: async () => ({ config: initialThemeConfig }) };
      if (u.includes('/api/live-activity')) {
        return {
          ok: true,
          json: async () => ({
            activity: {
              conversationId: 'conv-bounds-test',
              active: false,
              role: 'neon',
              action: 'idle',
              model: 'gemini-4-neon',
              spriteFile: 'neon-idle.png',
            },
          }),
        };
      }
      return { ok: true, json: async () => ({ ok: true }) };
    },
  };
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);

  const script = buildCdpOverlayScript('http://127.0.0.1:44123', '', {
    sideToken: 'test-token',
    getThemeConfig: () => initialThemeConfig,
  });
  vm.runInContext(script, sandbox);
  advanceTime(250);

  function dispatchWin(ev) {
    const list = winListeners.get(ev.type) || [];
    for (const item of [...list]) item.fn(ev);
  }

  function dragDockTo(targetLeft, targetTop, opts = {}) {
    const dock = doc.getElementById('gemineko-cdp-composer-dock');
    const catEl = dock.querySelector('.gk-dock-cat');
    const dr = dock.getBoundingClientRect();
    const startX = Math.round(dr.left + 24);
    const startY = Math.round(dr.top + 24);
    const dx = Math.round(targetLeft - dr.left);
    const dy = Math.round(targetTop - dr.top);
    const evBase = {
      pointerId: 1,
      button: 0,
      altKey: Boolean(opts.altKey),
      preventDefault: () => {},
      stopPropagation: () => {},
    };
    catEl.dispatchEvent({ ...evBase, type: 'pointerdown', bubbles: true, clientX: startX, clientY: startY });
    dispatchWin({ ...evBase, type: 'pointermove', clientX: startX + dx, clientY: startY + dy });
    flushRafs();
    dispatchWin({ ...evBase, type: 'pointerup', clientX: startX + dx, clientY: startY + dy });
    flushRafs();
  }

  function triggerSplitterResize({ nextLeftSidebarW, nextChatLeft, nextChatRight, nextComposerRect, changedNodes }) {
    if (typeof nextLeftSidebarW === 'number') {
      leftSidebar.setRectOverride({ left: 0, top: 0, right: nextLeftSidebarW, bottom: vh, width: nextLeftSidebarW, height: vh });
    }
    if (typeof nextChatLeft === 'number' || typeof nextChatRight === 'number') {
      const cl = nextChatLeft ?? chatPane.getBoundingClientRect().left;
      const cr = nextChatRight ?? chatPane.getBoundingClientRect().right;
      chatPane.setRectOverride({ left: cl, top: 0, right: cr, bottom: vh, width: cr - cl, height: vh });
      editorPane.setRectOverride({ left: cr, top: 0, right: vw, bottom: vh, width: vw - cr, height: vh });
    }
    if (nextComposerRect) {
      composerBox.setRectOverride(nextComposerRect);
      textarea.setRectOverride({
        left: nextComposerRect.left + 12,
        top: nextComposerRect.top + 12,
        width: Math.max(40, nextComposerRect.width - 24),
        height: Math.max(20, nextComposerRect.height - 24),
        right: nextComposerRect.right - 12,
        bottom: nextComposerRect.bottom - 12,
      });
    }
    // 真实 IDE 拖动分栏只触发内部容器 ResizeObserver，不触发 window.resize
    const changedSet = new Set(changedNodes || [composerBox, chatPane]);
    for (const ro of resizeObservers) {
      const entries = [];
      for (const t of ro.targets) {
        if (changedSet.has(t)) entries.push({ target: t, contentRect: t.getBoundingClientRect() });
      }
      if (entries.length > 0) ro.cb(entries, ro);
    }
    flushRafs();
    advanceTime(600);
  }

  function getDockRect() {
    const dock = doc.getElementById('gemineko-cdp-composer-dock');
    const r = dock.getBoundingClientRect();
    return {
      left: parseFloat(dock.style.left),
      top: parseFloat(dock.style.top),
      width: r.width,
      height: r.height,
      right: parseFloat(dock.style.left) + r.width,
      isHidden: dock.classList.contains('is-hidden'),
      isLocked: dock.classList.contains('is-locked'),
      isRight: dock.classList.contains('is-right'),
    };
  }

  return {
    window: windowObj,
    document: doc,
    composerBox,
    chatPane,
    leftSidebar,
    editorPane,
    dragDockTo,
    triggerSplitterResize,
    getDockRect,
    unmount: () => {
      try { windowObj.__GEMINEKO_CDP_UNMOUNT__?.(); } catch {}
    },
  };
}

// ============================================================================
// 1. Issue #58 真实故障样本复现：三栏缩窄脱离输入框漂浮进入右侧编辑区（含锁定/未锁定）
// ============================================================================

test('Issue #58 repro: dock anchored near composer top-right stays inside composer when chat pane narrows (unlocked & locked)', () => {
  for (const locked of [false, true]) {
    const env = createThreePaneHostSandbox({
      viewportWidth: 1440,
      viewportHeight: 900,
      dockWidth: 220,
      dockHeight: 100,
      composerRect: { left: 260, top: 720, right: 880, bottom: 860, width: 620, height: 140 },
    });
    try {
      // 1) 拖动停靠到输入框右上角附近（模拟 Alt 微调或非吸附微偏上方，以及精确靠右停靠）
      env.dragDockTo(648, 618);
      if (locked) {
        env.window.__GEMINEKO_DOCK_API__.setLocked(true);
      }

      const initialRect = env.getDockRect();
      assert.equal(initialRect.isHidden, false);
      assert.equal(initialRect.isLocked, locked);
      assert.ok(initialRect.left >= 260 && initialRect.right <= 880, `initial dock out of composer: ${JSON.stringify(initialRect)}`);

      // 2) 向左拖动中间对话区与右侧编辑区的垂直分割线，逐级缩窄（不触发 window.resize）
      for (const nextRight of [720, 580, 480]) {
        const nextComp = { left: 260, top: 720, right: nextRight - 20, bottom: 860, width: nextRight - 280, height: 140 };
        env.triggerSplitterResize({
          nextChatLeft: 240,
          nextChatRight: nextRight,
          nextComposerRect: nextComp,
          changedNodes: [env.composerBox, env.chatPane],
        });
        const dr = env.getDockRect();
        assert.ok(
          dr.left >= nextComp.left,
          `[locked=${locked}] dock left (${dr.left}) crossed left bound (${nextComp.left}) at chatRight=${nextRight}`,
        );
        assert.ok(
          dr.right <= nextComp.right,
          `[locked=${locked}] dock right (${dr.right}) crossed composer right (${nextComp.right}) into editor pane at chatRight=${nextRight}`,
        );
      }

      // 3) 极端缩窄至 <120px 自动隐藏，随后再拉宽恢复至 900px 应复活并回到右上角停靠意图
      env.triggerSplitterResize({
        nextChatLeft: 240,
        nextChatRight: 370,
        nextComposerRect: { left: 260, top: 720, right: 350, bottom: 860, width: 90, height: 140 },
        changedNodes: [env.composerBox, env.chatPane],
      });
      assert.equal(env.getDockRect().isHidden, true, `[locked=${locked}] dock should hide when composer < 120px`);

      env.triggerSplitterResize({
        nextChatLeft: 240,
        nextChatRight: 900,
        nextComposerRect: { left: 260, top: 720, right: 880, bottom: 860, width: 620, height: 140 },
        changedNodes: [env.composerBox, env.chatPane],
      });
      const restored = env.getDockRect();
      assert.equal(restored.isHidden, false, `[locked=${locked}] dock should unhide when composer widens back`);
      assert.equal(restored.left, initialRect.left, `[locked=${locked}] dock should restore to initial top-right offset`);

      // 4) 锁定态下手动拖拽必须被禁止，但解锁前仍保持在约束边界内
      if (locked) {
        env.dragDockTo(300, 200);
        const afterBlockedDrag = env.getDockRect();
        assert.equal(afterBlockedDrag.left, restored.left);
        assert.equal(afterBlockedDrag.top, restored.top);
      }
    } finally {
      env.unmount();
    }
  }
});

test('Issue #58 repro (variant): composer-width unchanged while left sidebar expands & shifts composer horizontally', () => {
  const env = createThreePaneHostSandbox({
    viewportWidth: 1440,
    viewportHeight: 900,
    dockWidth: 200,
    dockHeight: 100,
    composerRect: { left: 260, top: 720, right: 860, bottom: 860, width: 600, height: 140 },
  });
  try {
    env.dragDockTo(648, 576, { altKey: true });
    env.window.__GEMINEKO_DOCK_API__.setLocked(true);

    // 左侧边栏拓宽、右侧编辑区同步收窄（对话区自身 width 可能未变或仅父分栏相邻列变动）
    const shiftedComp = { left: 420, top: 720, right: 820, bottom: 860, width: 400, height: 140 };
    env.triggerSplitterResize({
      nextLeftSidebarW: 400,
      nextChatLeft: 400,
      nextChatRight: 840,
      nextComposerRect: shiftedComp,
      changedNodes: [env.leftSidebar],
    });
    const dr = env.getDockRect();
    assert.ok(dr.left >= shiftedComp.left && dr.right <= shiftedComp.right, `dock must stay inside shifted composer: ${JSON.stringify(dr)}`);
  } finally {
    env.unmount();
  }
});

// ============================================================================
// 2. 属性测试 1（150 组确定性 PRNG）：任意缩窄、平移与极端窄宽不变量
// ============================================================================

test('Property 1 (150 PRNG trials): composer-anchored dock never escapes composer bounds into adjacent panes', () => {
  const seed = 0x58000001;
  const rng = createMulberry32(seed);

  for (let trial = 0; trial < 150; trial += 1) {
    const vw = randInt(rng, 1000, 2560);
    const vh = randInt(rng, 640, 1400);
    const dockSize = {
      width: randInt(rng, 90, 260),
      height: randInt(rng, 70, 130),
    };
    const leftPaneW = randInt(rng, 160, 320);
    const compWidth0 = randInt(rng, Math.max(dockSize.width + 40, 360), Math.min(900, vw - leftPaneW - 180));
    const compTop0 = randInt(rng, 320, vh - 180);
    const compHeight0 = randInt(rng, 80, 180);
    const comp0 = {
      left: leftPaneW + 16,
      top: compTop0,
      right: leftPaneW + 16 + compWidth0,
      bottom: compTop0 + compHeight0,
      width: compWidth0,
      height: compHeight0,
    };
    const viewport = { width: vw, height: vh };

    // 在输入框上方/边沿附近随机落点（涵盖左、中、右、右上角以及微偏上方）
    const rawDropLeft = randInt(rng, comp0.left - 24, comp0.right - dockSize.width + 24);
    const defaultTop = comp0.top - dockSize.height - 2;
    const rawDropTop = defaultTop + randInt(rng, -56, 28);
    const snapHint = pickOne(rng, [
      null,
      { scope: 'composer', id: 'composer-left', align: 'start' },
      { scope: 'composer', id: 'composer-right', align: 'end' },
      { scope: 'composer', id: 'composer-center', align: 'center' },
    ]);

    const encoded = encodeDockPosition({
      left: rawDropLeft,
      top: rawDropTop,
      dockSize,
      viewport,
      composerRect: comp0,
      snappedX: snapHint,
      snappedY: rng() > 0.5 ? { scope: 'composer', id: 'composer-top' } : null,
    });

    assert.equal(
      encoded.anchor,
      'composer',
      `seed=${seed} trial=${trial}: near-composer drop (${rawDropLeft}, ${rawDropTop}) must anchor to composer, got ${JSON.stringify(encoded)}`,
    );

    // 连续 8 步任意缩窄、平移与极端窄宽
    for (let step = 0; step < 8; step += 1) {
      const nextLeft = randInt(rng, 24, Math.max(24, vw - 260));
      const maxW = Math.max(120, vw - nextLeft - 24);
      const narrowHi = Math.max(120, Math.min(maxW, dockSize.width + 20));
      const normalLo = Math.min(Math.max(120, dockSize.width), maxW);
      const nextW = step % 3 === 0
        ? randInt(rng, 120, narrowHi) // 包含极端窄宽（>=120）
        : randInt(rng, normalLo, maxW);
      const nextTop = randInt(rng, 140, vh - 120);
      const compN = {
        left: nextLeft,
        top: nextTop,
        right: nextLeft + nextW,
        bottom: nextTop + compHeight0,
        width: nextW,
        height: compHeight0,
      };

      const decoded = decodeDockPosition({
        position: encoded,
        side: pickOne(rng, ['left', 'right']),
        dockSize,
        viewport,
        composerRect: compN,
        padding: 8,
      });

      assert.ok(decoded, `seed=${seed} trial=${trial} step=${step}: decoded must not be null`);
      assert.ok(
        Number.isFinite(decoded.left) && Number.isFinite(decoded.top),
        `seed=${seed} trial=${trial} step=${step}: finite coords required`,
      );
      assert.ok(
        decoded.left >= 0 && decoded.left + dockSize.width <= vw,
        `seed=${seed} trial=${trial} step=${step}: viewport escape left=${decoded.left} dw=${dockSize.width} vw=${vw}`,
      );

      if (compN.width >= dockSize.width) {
        assert.ok(
          decoded.left >= compN.left && decoded.left + dockSize.width <= compN.right,
          `seed=${seed} trial=${trial} step=${step}: escaped composer [${compN.left}, ${compN.right}] -> dock=[${decoded.left}, ${decoded.left + dockSize.width}] encoded=${JSON.stringify(encoded)}`,
        );
      } else {
        // 极端窄宽（cWidth < dw）：不准飞到右侧远端，必须紧贴覆盖当前输入框区域
        assert.ok(
          decoded.left <= compN.left && decoded.left + dockSize.width >= compN.right,
          `seed=${seed} trial=${trial} step=${step}: extreme narrow dock [${decoded.left}, ${decoded.left + dockSize.width}] detached from composer [${compN.left}, ${compN.right}]`,
        );
      }
    }
  }
});

// ============================================================================
// 3. 属性测试 2（150 组确定性 PRNG）：缩窄 -> 恢复拉宽往返一致性与靠右跟随意图
// ============================================================================

test('Property 2 (150 PRNG trials): narrow-then-widen round-trip restores exact position and preserves right-edge affinity', () => {
  const seed = 0x58000002;
  const rng = createMulberry32(seed);

  for (let trial = 0; trial < 150; trial += 1) {
    const viewport = { width: 1600, height: 960 };
    const dockSize = { width: randInt(rng, 100, 240), height: randInt(rng, 80, 120) };
    const comp0 = { left: 260, top: 700, right: 980, bottom: 840, width: 720, height: 140 };
    const isRightSide = rng() > 0.35;
    const dropLeft = isRightSide
      ? randInt(rng, comp0.left + Math.floor(comp0.width / 2) + 20, comp0.right - dockSize.width)
      : randInt(rng, comp0.left, comp0.left + Math.floor(comp0.width / 2) - Math.floor(dockSize.width / 2));
    const dropTop = comp0.top - dockSize.height - 2;

    const encoded = encodeDockPosition({
      left: dropLeft,
      top: dropTop,
      dockSize,
      viewport,
      composerRect: comp0,
    });
    const baseDecoded = decodeDockPosition({ position: encoded, dockSize, viewport, composerRect: comp0, padding: 8 });

    // 先极度缩窄（保持 >=120px 有效输入框范围）
    const narrowLo = Math.max(120, dockSize.width);
    const narrowHi = Math.max(narrowLo, Math.min(dockSize.width + 60, 300));
    const narrowW = randInt(rng, narrowLo, narrowHi);
    const compNarrow = { ...comp0, right: comp0.left + narrowW, width: narrowW };
    const narrowDecoded = decodeDockPosition({ position: encoded, dockSize, viewport, composerRect: compNarrow, padding: 8 });
    assert.ok(narrowDecoded.left >= compNarrow.left && narrowDecoded.left + dockSize.width <= compNarrow.right);

    // 恢复原宽度 -> 精确回到原像素坐标
    const restored = decodeDockPosition({ position: encoded, dockSize, viewport, composerRect: comp0, padding: 8 });
    assert.equal(
      restored.left,
      baseDecoded.left,
      `seed=${seed} trial=${trial}: round-trip left mismatch (got ${restored.left}, expected ${baseDecoded.left})`,
    );
    assert.equal(
      restored.top,
      baseDecoded.top,
      `seed=${seed} trial=${trial}: round-trip top mismatch (got ${restored.top}, expected ${baseDecoded.top})`,
    );

    // 继续比原先更宽 -> 靠右停靠者应保持距右沿边距同步右移
    const compWider = { ...comp0, right: comp0.right + 180, width: comp0.width + 180 };
    const widerDecoded = decodeDockPosition({ position: encoded, dockSize, viewport, composerRect: compWider, padding: 8 });
    if (isRightSide && encoded.edgeX === 'right') {
      const baseRightGap = comp0.right - (baseDecoded.left + dockSize.width);
      const widerRightGap = compWider.right - (widerDecoded.left + dockSize.width);
      assert.equal(
        widerRightGap,
        baseRightGap,
        `seed=${seed} trial=${trial}: right-anchored dock must preserve right margin (${widerRightGap} !== ${baseRightGap})`,
      );
    }
  }
});

// ============================================================================
// 4. 属性测试 3（120 组确定性 PRNG）：旧版 edgeX='left' 遗留配置与 default 模式安全兜底
// ============================================================================

test('Property 3 (120 PRNG trials): legacy left-relative composer positions and default side=left|right stay bounded when narrowed', () => {
  const seed = 0x58000003;
  const rng = createMulberry32(seed);

  for (let trial = 0; trial < 120; trial += 1) {
    const viewport = { width: 1440, height: 900 };
    const dockSize = { width: randInt(rng, 100, 220), height: randInt(rng, 80, 120) };
    const side = pickOne(rng, ['left', 'right']);
    const legacyPos = rng() > 0.3
      ? normalizeDockPosition({
          anchor: 'composer',
          offsetX: randInt(rng, 0, 620),
          offsetY: randInt(rng, -140, -60),
          edgeX: 'left',
        })
      : null;

    const compW = randInt(rng, dockSize.width, 760);
    const compLeft = randInt(rng, 180, 320);
    const comp = {
      left: compLeft,
      top: 700,
      right: compLeft + compW,
      bottom: 840,
      width: compW,
      height: 140,
    };

    const decoded = decodeDockPosition({
      position: legacyPos,
      side,
      dockSize,
      viewport,
      composerRect: comp,
      padding: 8,
    });
    assert.ok(
      decoded.left >= comp.left && decoded.left + dockSize.width <= comp.right,
      `seed=${seed} trial=${trial}: legacy/default position escaped composer [${comp.left}, ${comp.right}] -> [${decoded.left}, ${decoded.left + dockSize.width}]`,
    );
  }
});
