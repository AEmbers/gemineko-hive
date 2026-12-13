import test from 'node:test';
import assert from 'node:assert/strict';

import {
  DEFAULT_HOST_THEME_CONFIG,
  sanitizeHostThemeConfig,
} from '../src/theme/host-theme-config.mjs';
import {
  DEFAULT_WIDGET_SLOTS,
  OFFICIAL_BUILTIN_WIDGET_IDS,
  WIDGET_SLOT_MAP,
} from '../src/theme/widget-store.mjs';
import { getThemeWidgetSlotsSnippet } from '../src/cdp/theme/theme-widget-slots.mjs';
import {
  MODEL_SELECTOR_RENDERER_META,
  buildHostModelReasoningRuntimeSnippet,
  normalizeModelSelectorRenderer,
  parseModelTriggerInfo,
} from '../src/cdp/host-model-reasoning-runtime.mjs';

function createPrng(seed = 0x240a651) {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6D2B79F5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick(rng, arr) {
  return arr[Math.floor(rng() * arr.length)];
}

function createMockDomEnv() {
  const byId = new Map();
  let idSeq = 1;
  const root = mkEl('html');
  const head = mkEl('head');
  const body = mkEl('body');

  function matchSimpleSelector(el, sel) {
    const s = sel.trim();
    if (!s) return false;
    if (s.startsWith('#')) {
      return el.id === s.slice(1);
    }
    if (s === 'button') {
      return el.tagName === 'BUTTON';
    }
    // Support chained [attr="val"] or [attr]
    const attrMatches = [...s.matchAll(/\[([^\]=]+)(?:="([^"]*)")?\]/g)];
    if (attrMatches.length > 0 && s.replace(/\[[^\]]+\]/g, '').trim() === '') {
      return attrMatches.every(([, attr, val]) => {
        if (val === undefined) return el.hasAttribute(attr);
        return el.getAttribute(attr) === val;
      });
    }
    // Support tag[attr="val"]
    const mTagAttr = /^([a-zA-Z0-9_-]+)((?:\[[^\]]+\])+)$/.exec(s);
    if (mTagAttr) {
      if (el.tagName !== mTagAttr[1].toUpperCase()) return false;
      return matchSimpleSelector(el, mTagAttr[2]);
    }
    if (s.startsWith('.')) {
      return el.classList.contains(s.slice(1));
    }
    // Support parent > *
    if (s.endsWith('> *')) {
      const parentSel = s.slice(0, -3).trim();
      return Boolean(el.parentElement && matchSimpleSelector(el.parentElement, parentSel));
    }
    // Support descendant: "[data-base-ui-portal] [role=\"menu\"]"
    if (s.includes(' ') && !s.includes(',')) {
      const parts = s.split(/\s+/).filter(Boolean);
      if (parts.length === 2) {
        if (!matchSimpleSelector(el, parts[1])) return false;
        let cur = el.parentElement;
        while (cur) {
          if (matchSimpleSelector(cur, parts[0])) return true;
          cur = cur.parentElement;
        }
        return false;
      }
    }
    return false;
  }

  function matchSelectorList(el, selectorList) {
    const parts = [];
    let cur = '';
    let bracketDepth = 0;
    for (let i = 0; i < selectorList.length; i++) {
      const ch = selectorList[i];
      if (ch === '[') bracketDepth++;
      else if (ch === ']') bracketDepth = Math.max(0, bracketDepth - 1);
      if (ch === ',' && bracketDepth === 0) {
        parts.push(cur.trim());
        cur = '';
      } else {
        cur += ch;
      }
    }
    if (cur.trim()) parts.push(cur.trim());
    return parts.some((p) => matchSimpleSelector(el, p));
  }

  function walkDescendants(el, out = []) {
    for (const c of el.children) {
      out.push(c);
      walkDescendants(c, out);
    }
    return out;
  }

  function mkEl(tagName = 'div') {
    const attrs = new Map();
    const classes = new Set();
    const listeners = new Map();
    let _id = '';
    let _innerHTML = '';
    let _textContent = '';

    const el = {
      nodeType: 1,
      tagName: String(tagName || 'div').toUpperCase(),
      style: {
        setProperty() {},
        removeProperty() {},
        getPropertyValue() { return ''; },
      },
      dataset: {},
      children: [],
      childNodes: [],
      parentElement: null,
      parentNode: null,
      get id() { return _id; },
      set id(v) {
        if (_id && byId.get(_id) === el) byId.delete(_id);
        _id = String(v || '');
        if (_id) byId.set(_id, el);
      },
      get nextElementSibling() {
        if (!el.parentElement) return null;
        const idx = el.parentElement.children.indexOf(el);
        return idx >= 0 ? (el.parentElement.children[idx + 1] || null) : null;
      },
      get textContent() {
        if (el.children.length === 0) return _textContent;
        return _textContent + el.children.map((c) => c.textContent).join(' ');
      },
      set textContent(v) {
        _textContent = String(v ?? '');
        el.children = [];
        el.childNodes = _textContent ? [{ nodeType: 3, nodeValue: _textContent }] : [];
      },
      get innerHTML() { return _innerHTML; },
      set innerHTML(v) { _innerHTML = String(v ?? ''); },
      classList: {
        add(...names) { names.forEach((n) => classes.add(n)); },
        remove(...names) { names.forEach((n) => classes.delete(n)); },
        contains(n) { return classes.has(n); },
      },
      setAttribute(k, v) {
        const val = String(v);
        attrs.set(k, val);
        if (k === 'id') el.id = val;
      },
      getAttribute(k) { return attrs.has(k) ? attrs.get(k) : null; },
      hasAttribute(k) { return attrs.has(k); },
      removeAttribute(k) {
        attrs.delete(k);
        if (k === 'id' && _id) {
          byId.delete(_id);
          _id = '';
        }
      },
      appendChild(child) {
        if (!child) return child;
        if (child.parentElement && child.parentElement !== el) {
          child.parentElement.removeChild?.(child);
        }
        child.parentElement = el;
        child.parentNode = el;
        if (!el.children.includes(child)) el.children.push(child);
        if (!el.childNodes.includes(child)) el.childNodes.push(child);
        return child;
      },
      insertAdjacentElement(pos, child) {
        if (el.parentElement) el.parentElement.appendChild(child);
        return child;
      },
      removeChild(child) {
        el.children = el.children.filter((c) => c !== child);
        el.childNodes = el.childNodes.filter((c) => c !== child);
        if (child) {
          child.parentElement = null;
          child.parentNode = null;
        }
        return child;
      },
      remove() {
        if (el.parentElement) el.parentElement.removeChild(el);
        if (_id && byId.get(_id) === el) byId.delete(_id);
      },
      querySelector(sel) {
        const all = walkDescendants(el);
        return all.find((d) => matchSelectorList(d, sel)) || null;
      },
      querySelectorAll(sel) {
        const all = walkDescendants(el);
        return all.filter((d) => matchSelectorList(d, sel));
      },
      closest(sel) {
        let cur = el;
        while (cur && cur.nodeType === 1) {
          if (matchSelectorList(cur, sel)) return cur;
          cur = cur.parentElement;
        }
        return null;
      },
      getBoundingClientRect() {
        return el._rect || { left: 100, top: 100, right: 340, bottom: 320, width: 240, height: 220 };
      },
      addEventListener(type, fn) {
        if (!listeners.has(type)) listeners.set(type, []);
        listeners.get(type).push(fn);
      },
      removeEventListener(type, fn) {
        if (!listeners.has(type)) return;
        listeners.set(type, listeners.get(type).filter((f) => f !== fn));
      },
      dispatchEvent(ev) {
        const eventObj = ev && typeof ev === 'object' ? ev : { type: String(ev) };
        if (!eventObj.target) eventObj.target = el;
        eventObj.currentTarget = el;
        if (typeof eventObj.preventDefault !== 'function') {
          eventObj.defaultPrevented = false;
          eventObj.preventDefault = () => { eventObj.defaultPrevented = true; };
        }
        if (typeof eventObj.stopPropagation !== 'function') {
          eventObj.stopPropagation = () => {};
        }
        if (typeof eventObj.stopImmediatePropagation !== 'function') {
          eventObj.stopImmediatePropagation = () => {};
        }
        const fns = listeners.get(eventObj.type) || [];
        for (const fn of [...fns]) {
          fn(eventObj);
        }
        return !eventObj.defaultPrevented;
      },
      click() {
        el.dispatchEvent({ type: 'click', bubbles: true, cancelable: true, button: 0 });
      },
      focus() {},
      _uid: idSeq++,
    };
    return el;
  }

  const docListeners = new Map();
  const doc = {
    documentElement: root,
    head,
    body,
    createElement: mkEl,
    getElementById: (id) => byId.get(id) || null,
    querySelector: (sel) => doc.querySelectorAll(sel)[0] || null,
    querySelectorAll: (sel) => {
      const all = [root, ...walkDescendants(root)];
      return all.filter((d) => matchSelectorList(d, sel));
    },
    addEventListener(type, fn) {
      if (!docListeners.has(type)) docListeners.set(type, []);
      docListeners.get(type).push(fn);
    },
    removeEventListener(type, fn) {
      if (!docListeners.has(type)) return;
      docListeners.set(type, docListeners.get(type).filter((f) => f !== fn));
    },
    dispatchEvent(ev) {
      const fns = docListeners.get(ev?.type) || [];
      for (const fn of [...fns]) fn(ev);
    },
  };
  root.appendChild(head);
  root.appendChild(body);
  return { doc, root, body, head, mkEl, byId };
}

function bootEngineWithEnv(domEnv, initialConfig) {
  const mrSnippet = buildHostModelReasoningRuntimeSnippet();
  const storage = new Map();
  const win = {
    innerWidth: 1440,
    innerHeight: 900,
    addEventListener() {},
    removeEventListener() {},
  };
  class MockKeyboardEvent {
    constructor(type, init = {}) {
      this.type = type;
      Object.assign(this, init);
    }
  }
  class MockMouseEvent {
    constructor(type, init = {}) {
      this.type = type;
      Object.assign(this, init);
    }
  }
  class MockPointerEvent {
    constructor(type, init = {}) {
      this.type = type;
      Object.assign(this, init);
    }
  }
  const initFn = new Function(
    'window',
    'document',
    'navigator',
    'localStorage',
    'requestAnimationFrame',
    'cancelAnimationFrame',
    'KeyboardEvent',
    'MouseEvent',
    'PointerEvent',
    `${mrSnippet}\nreturn initHostModelReasoningEngine;`,
  )(
    win,
    domEnv.doc,
    { language: 'zh-CN' },
    {
      getItem: (k) => (storage.has(k) ? storage.get(k) : null),
      setItem: (k, v) => { storage.set(k, String(v)); },
    },
    (fn) => { fn(); return 1; },
    () => {},
    MockKeyboardEvent,
    MockMouseEvent,
    MockPointerEvent,
  );
  return initFn({
    server: 'http://127.0.0.1:19876',
    token: 't',
    initialConfig,
  });
}

test('属性 (a): parseModelTriggerInfo 在经典 / Mode Presets / hideThinkingEffort / · 1M / 固定模型 / 粘连中文下的解析与 locked 不变量 (>= 120 组)', () => {
  const seed = 0x240a0001;
  const rng = createPrng(seed);

  const adjustableModels = [
    { name: 'Gemini 4 Neon', family: 'neon' },
    { name: 'Gemini 4 Carbon', family: 'carbon' },
    { name: 'Gemini 4 Hydrogen', family: 'hydrogen' },
    { name: 'Gemini 3.8 Flash', family: 'flash' },
    { name: 'Claude Opus 5.5', family: 'claude' },
    { name: 'Claude Sonnet 5.5', family: 'claude' },
  ];
  const fixedModels = [
    { name: 'GPT-OSS 120B (Medium)', family: 'gpt', expectedEffort: 'medium', expectedBase: 'GPT-OSS 120B' },
    { name: 'o1-mini', family: 'gpt', expectedEffort: 'medium', expectedBase: 'o1-mini' },
    { name: 'o3-mini', family: 'gpt', expectedEffort: 'medium', expectedBase: 'o3-mini' },
    { name: 'Claude Sonnet 5.5 (High)', family: 'claude', expectedEffort: 'high', expectedBase: 'Claude Sonnet 5.5' },
  ];
  const prefixes = ['', 'Mode: ', 'Mode: Fast · ', 'Mode: Planning · ', 'Fast · ', 'Planning · '];
  const ctxSuffixes = ['', ' · 1M', ' · 200k', ' · 128k', ' · 2M', ' (200k)'];
  const efforts = [
    { token: 'Low', expected: 'low', glued: '低' },
    { token: 'Medium', expected: 'medium', glued: '中' },
    { token: 'High', expected: 'high', glued: '高' },
    { token: 'Extra High', expected: 'xhigh', glued: '极高' },
  ];
  const tags = ['', ' New', ' 上新', ' Leaving Soon'];

  for (let i = 0; i < 120; i++) {
    const kind = i % 4;
    const prefix = pick(rng, prefixes);
    const ctxSuffix = pick(rng, ctxSuffixes);

    if (kind === 0) {
      // hideThinkingEffort or Mode: Fast (no effort word) -> MUST NOT lock!
      const model = pick(rng, adjustableModels);
      const tag = pick(rng, tags);
      const raw = `${prefix}${model.name}${tag}${ctxSuffix}`;
      const info = parseModelTriggerInfo(raw);
      assert.equal(
        info.locked,
        false,
        `seed=${seed} case=${i} raw=${JSON.stringify(raw)} 不得因无档位词误锁 locked`,
      );
      assert.equal(
        info.effortInferred,
        true,
        `seed=${seed} case=${i} raw=${JSON.stringify(raw)} 无档位词时应标记 effortInferred=true`,
      );
      assert.equal(
        info.modelBaseName,
        model.name,
        `seed=${seed} case=${i} raw=${JSON.stringify(raw)} modelBaseName 应剥离前缀/后缀`,
      );
      assert.equal(info.family, model.family, `seed=${seed} case=${i} family mismatch`);
    } else if (kind === 1) {
      // Explicit effort (spaced or glued Chinese) + prefix + context window
      const model = pick(rng, adjustableModels);
      const eff = pick(rng, efforts);
      const glued = rng() < 0.45;
      const tag = glued ? pick(rng, ['上新', '']) : pick(rng, tags);
      const raw = glued
        ? `${prefix}${model.name}${eff.glued}${tag}${ctxSuffix}`
        : `${prefix}${model.name} ${eff.token}${tag}${ctxSuffix}`;
      const info = parseModelTriggerInfo(raw);
      assert.equal(info.locked, false, `seed=${seed} case=${i} raw=${JSON.stringify(raw)} 不应锁定`);
      assert.equal(info.effort, eff.expected, `seed=${seed} case=${i} raw=${JSON.stringify(raw)} effort mismatch`);
      assert.equal(info.modelBaseName, model.name, `seed=${seed} case=${i} raw=${JSON.stringify(raw)} modelBaseName mismatch`);
    } else if (kind === 2) {
      // Fixed models (gpt-oss / o1-mini / o3-mini / bracketed) -> MUST lock!
      const model = pick(rng, fixedModels);
      const raw = `${prefix}${model.name}${ctxSuffix}`;
      const info = parseModelTriggerInfo(raw);
      assert.equal(info.locked, true, `seed=${seed} case=${i} raw=${JSON.stringify(raw)} 固定模型必须锁定`);
      assert.equal(info.effort, model.expectedEffort, `seed=${seed} case=${i} raw=${JSON.stringify(raw)} effort mismatch`);
      assert.equal(info.modelBaseName, model.expectedBase, `seed=${seed} case=${i} raw=${JSON.stringify(raw)} base mismatch`);
    } else {
      // Orchestrator -> MUST lock!
      const model = pick(rng, adjustableModels);
      const eff = pick(rng, efforts);
      const orchWord = rng() < 0.5 ? 'Orchestrator' : '总管编排喵';
      const raw = `${prefix}${orchWord} ${model.name} ${eff.token}${ctxSuffix}`;
      const info = parseModelTriggerInfo(raw);
      assert.equal(info.isOrchestrator, true, `seed=${seed} case=${i} raw=${JSON.stringify(raw)} isOrchestrator`);
      assert.equal(info.locked, true, `seed=${seed} case=${i} raw=${JSON.stringify(raw)} orchestrator locked`);
    }
  }
});

test('属性 (b): Mode Presets / 经典二级菜单 / 三级 contextWindowOptions / 未知面板超时 / reasoning-control=native 放行兜底 (>= 100 组)', async () => {
  const seed = 0x240b0002;
  const rng = createPrng(seed);
  const targetEfforts = ['low', 'medium', 'high', 'xhigh'];

  for (let i = 0; i < 100; i++) {
    const scenario = i % 5;
    const domEnv = createMockDomEnv();
    const { body, root, mkEl } = domEnv;

    const trigger = mkEl('button');
    trigger.setAttribute('data-testid', 'model-selector-trigger');
    trigger.textContent = 'Gemini 4 Neon · 1M';
    body.appendChild(trigger);

    if (scenario === 0) {
      // Mode Presets: mode-pill -> picker-row -> (optional click to expand effort-box) -> effort-pill
      const preExpanded = rng() < 0.5;
      const desiredEffort = pick(rng, targetEfforts);
      const useModeFastTrigger = rng() < 0.35;
      trigger.textContent = useModeFastTrigger ? 'Mode: Fast' : 'Gemini 4 Neon · 1M';
      let clickedEffort = '';

      const panel = mkEl('div');
      panel.setAttribute('data-testid', 'model-selector-panel');
      const modeRow = mkEl('div');
      modeRow.setAttribute('data-testid', 'model-selector-mode-row');
      modeRow.textContent = 'Planning';
      const modePill = mkEl('button');
      modePill.setAttribute('data-testid', 'model-selector-mode-pill');
      modePill.textContent = 'Gemini 4 Neon · 1M';
      panel.appendChild(modeRow);
      panel.appendChild(modePill);

      const renderPickerView = () => {
        panel.removeChild(modeRow);
        panel.removeChild(modePill);
        const backBtn = mkEl('button');
        backBtn.setAttribute('data-testid', 'model-selector-mode-back');
        backBtn.textContent = 'Back';
        panel.appendChild(backBtn);

        const rowWrap = mkEl('div');
        const pickerRow = mkEl('div');
        pickerRow.setAttribute('data-testid', 'model-selector-picker-row');
        pickerRow.setAttribute('data-model-label', 'Gemini 4 Neon');
        pickerRow.textContent = 'Gemini 4 Neon · 1M';
        rowWrap.appendChild(pickerRow);

        const attachEffortBox = () => {
          const box = mkEl('div');
          box.setAttribute('data-testid', 'model-selector-picker-effort-box');
          for (const lv of targetEfforts) {
            const pill = mkEl('button');
            pill.setAttribute('data-testid', 'model-selector-picker-effort-pill');
            pill.setAttribute('data-effort', lv);
            pill.textContent = lv;
            pill.addEventListener('click', () => {
              clickedEffort = lv;
              panel.remove();
            });
            box.appendChild(pill);
          }
          rowWrap.appendChild(box);
        };

        if (preExpanded) {
          attachEffortBox();
        } else {
          pickerRow.addEventListener('click', () => {
            if (!rowWrap.querySelector('[data-testid="model-selector-picker-effort-box"]')) {
              attachEffortBox();
            }
          });
        }
        panel.appendChild(rowWrap);
      };

      modePill.addEventListener('click', renderPickerView);
      trigger.addEventListener('click', () => {
        if (!panel.parentElement) body.appendChild(panel);
      });

      const eng = bootEngineWithEnv(domEnv, {
        enabled: true,
        modelReasoningStyle: 'constellation',
        widgetSlots: { 'model-selector': 'official-ms-constellation-tree', 'reasoning-control': 'official-rc-constellation' },
      });

      await eng.applyEffortViaNativeMenu(desiredEffort);
      assert.equal(
        clickedEffort,
        desiredEffort,
        `seed=${seed} case=${i} scenario=mode-presets preExpanded=${preExpanded} 应命中 ${desiredEffort}`,
      );
      assert.equal(root.hasAttribute('data-gk-mr-silent-switch'), false, `seed=${seed} case=${i} 结束后不得残留 silent-switch`);
      eng.unmount();
    } else if (scenario === 1) {
      // Classic 3-level contextWindowOptions submenu (aria-haspopup="menu" on effort row)
      const desiredEffort = pick(rng, ['low', 'medium', 'high']);
      const hasCheckedCtx = rng() < 0.5;
      let clickedCtx = '';

      const mainMenu = mkEl('div');
      mainMenu.setAttribute('role', 'menu');
      const modelRow = mkEl('div');
      modelRow.setAttribute('role', 'menuitem');
      modelRow.setAttribute('data-testid', 'model-selector-item');
      modelRow.setAttribute('data-model-label', 'Claude Opus 5.5');
      modelRow.textContent = 'Claude Opus 5.5';
      mainMenu.appendChild(modelRow);

      const effortSub = mkEl('div');
      effortSub.setAttribute('role', 'menu');
      for (const lv of ['low', 'medium', 'high']) {
        const effRow = mkEl('div');
        effRow.setAttribute('role', 'menuitem');
        effRow.setAttribute('data-testid', 'model-selector-effort-option');
        effRow.setAttribute('data-effort', lv);
        effRow.setAttribute('aria-haspopup', 'menu');
        effRow.textContent = lv;

        effRow.addEventListener('keydown', (ev) => {
          if (ev.key === 'ArrowRight') {
            const ctxSub = mkEl('div');
            ctxSub.setAttribute('role', 'menu');
            const c1 = mkEl('div');
            c1.setAttribute('role', 'menuitemradio');
            c1.textContent = '200k Standard';
            c1.addEventListener('click', () => {
              clickedCtx = `${lv}:200k`;
              mainMenu.remove();
              effortSub.remove();
              ctxSub.remove();
            });
            const c2 = mkEl('div');
            c2.setAttribute('role', 'menuitemradio');
            c2.textContent = '1M Extended';
            if (hasCheckedCtx) c2.setAttribute('aria-checked', 'true');
            c2.addEventListener('click', () => {
              clickedCtx = `${lv}:1M`;
              mainMenu.remove();
              effortSub.remove();
              ctxSub.remove();
            });
            ctxSub.appendChild(c1);
            ctxSub.appendChild(c2);
            body.appendChild(ctxSub);
          }
        });
        effortSub.appendChild(effRow);
      }

      modelRow.addEventListener('keydown', (ev) => {
        if (ev.key === 'ArrowRight' && !effortSub.parentElement) {
          body.appendChild(effortSub);
        }
      });
      trigger.addEventListener('click', () => {
        if (!mainMenu.parentElement) body.appendChild(mainMenu);
      });

      const eng = bootEngineWithEnv(domEnv, {
        enabled: true,
        modelReasoningStyle: 'constellation',
        widgetSlots: { 'model-selector': 'official-ms-constellation-tree', 'reasoning-control': 'official-rc-constellation' },
      });

      await eng.applyModelAndEffortViaNativeMenu(
        { baseName: 'Claude Opus 5.5', family: 'claude', effort: 'medium' },
        desiredEffort,
      );
      const expectedCtx = hasCheckedCtx ? `${desiredEffort}:1M` : `${desiredEffort}:200k`;
      assert.equal(
        clickedCtx,
        expectedCtx,
        `seed=${seed} case=${i} scenario=3-level-ctx 应完成二段点击确认 ${expectedCtx}`,
      );
      assert.equal(root.hasAttribute('data-gk-mr-silent-switch'), false, `seed=${seed} case=${i} 结束后不得残留 silent-switch`);
      eng.unmount();
    } else if (scenario === 2) {
      // Classic 2-level ArrowRight menu compatibility
      const desiredEffort = pick(rng, ['low', 'medium', 'high']);
      trigger.textContent = desiredEffort === 'medium' ? 'Gemini 4 Carbon Low' : 'Gemini 4 Carbon Medium';
      let clickedEffort = '';
      const mainMenu = mkEl('div');
      mainMenu.setAttribute('role', 'menu');
      const modelRow = mkEl('div');
      modelRow.setAttribute('role', 'menuitem');
      modelRow.setAttribute('data-testid', 'model-selector-item');
      modelRow.setAttribute('data-model-label', 'Gemini 4 Carbon');
      modelRow.textContent = 'Gemini 4 Carbon';
      mainMenu.appendChild(modelRow);

      const effortSub = mkEl('div');
      effortSub.setAttribute('role', 'menu');
      for (const lv of ['low', 'medium', 'high']) {
        const effRow = mkEl('div');
        effRow.setAttribute('role', 'menuitem');
        effRow.setAttribute('data-testid', 'model-selector-effort-option');
        effRow.setAttribute('data-effort', lv);
        effRow.textContent = lv;
        effRow.addEventListener('click', () => {
          clickedEffort = lv;
          mainMenu.remove();
          effortSub.remove();
        });
        effortSub.appendChild(effRow);
      }
      modelRow.addEventListener('keydown', (ev) => {
        if (ev.key === 'ArrowRight' && !effortSub.parentElement) body.appendChild(effortSub);
      });
      trigger.addEventListener('click', () => {
        if (!mainMenu.parentElement) body.appendChild(mainMenu);
      });

      const eng = bootEngineWithEnv(domEnv, {
        enabled: true,
        modelReasoningStyle: 'constellation',
        widgetSlots: { 'model-selector': 'official-ms-constellation-tree', 'reasoning-control': 'official-rc-constellation' },
      });
      await eng.applyEffortViaNativeMenu(desiredEffort);
      assert.equal(clickedEffort, desiredEffort, `seed=${seed} case=${i} scenario=classic-2-level`);
      eng.unmount();
    } else if (scenario === 3) {
      // Unknown panel structure / failure -> must clear hidden attrs and allow native trigger clicks!
      const unknownPanel = mkEl('div');
      unknownPanel.setAttribute('data-testid', 'model-selector-panel');
      const unknownBtn = mkEl('button');
      unknownBtn.textContent = 'Unrecognized Future Panel';
      unknownPanel.appendChild(unknownBtn);
      trigger.addEventListener('click', () => {
        if (!unknownPanel.parentElement) body.appendChild(unknownPanel);
      });

      const eng = bootEngineWithEnv(domEnv, {
        enabled: true,
        modelReasoningStyle: 'constellation',
        widgetSlots: { 'model-selector': 'official-ms-constellation-tree', 'reasoning-control': 'official-rc-constellation' },
      });
      root.setAttribute('data-gk-ms-open', '1');
      await eng.applyEffortViaNativeMenu(pick(rng, ['low', 'high']));
      assert.equal(root.hasAttribute('data-gk-mr-silent-switch'), false, `seed=${seed} case=${i} 失败后必须清理 silent-switch`);
      assert.equal(root.hasAttribute('data-gk-ms-open'), false, `seed=${seed} case=${i} 失败后必须清理 ms-open`);

      const pdEv = { type: 'pointerdown', button: 0, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; }, stopPropagation() {}, stopImmediatePropagation() {} };
      trigger.dispatchEvent(pdEv);
      const clickEv = { type: 'click', button: 0, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; }, stopPropagation() {}, stopImmediatePropagation() {} };
      trigger.dispatchEvent(clickEv);
      assert.equal(pdEv.defaultPrevented, false, `seed=${seed} case=${i} 未知面板回退后 pointerdown 必须放行原生`);
      assert.equal(clickEv.defaultPrevented, false, `seed=${seed} case=${i} 未知面板回退后 click 必须放行原生`);
      eng.unmount();
    } else {
      // reasoning-control: 'native' even when model-selector is non-native -> must NOT block native trigger click!
      const msPack = pick(rng, [
        'official-ms-constellation-tree',
        'official-ms-celestial-arc',
        'official-ms-character-roster',
        'official-ms-galaxy-map',
      ]);
      const eng = bootEngineWithEnv(domEnv, {
        enabled: true,
        widgetSlots: { 'model-selector': msPack, 'reasoning-control': 'native' },
      });
      assert.equal(eng.getStyle(), 'native', `seed=${seed} case=${i} reasoning-control=native 应解析为 native`);
      const pdEv = { type: 'pointerdown', button: 0, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; }, stopPropagation() {}, stopImmediatePropagation() {} };
      trigger.dispatchEvent(pdEv);
      const clickEv = { type: 'click', button: 0, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; }, stopPropagation() {}, stopImmediatePropagation() {} };
      trigger.dispatchEvent(clickEv);
      assert.equal(pdEv.defaultPrevented, false, `seed=${seed} case=${i} reasoning-control=native 时 pointerdown 不得阻断原生`);
      assert.equal(clickEv.defaultPrevented, false, `seed=${seed} case=${i} reasoning-control=native 时 click 不得阻断原生`);
      eng.unmount();
    }
  }
});

test('属性 (c): 4 处槽位默认值与 9 套模型选择器渲染器映射一致性不变量 (>= 100 组)', () => {
  const seed = 0x240c0003;
  const rng = createPrng(seed);

  assert.equal(DEFAULT_HOST_THEME_CONFIG.widgetSlots['model-selector'], 'official-ms-constellation-tree');
  assert.equal(DEFAULT_WIDGET_SLOTS['model-selector'], 'official-ms-constellation-tree');
  assert.equal(WIDGET_SLOT_MAP.get('model-selector')?.defaultPackId, 'official-ms-constellation-tree');
  assert.equal(sanitizeHostThemeConfig({}).widgetSlots['model-selector'], 'official-ms-constellation-tree');

  const slotsSnippet = getThemeWidgetSlotsSnippet();
  const resolveSlotFn = new Function(
    'cfg',
    `${slotsSnippet}\nreturn (slotKey, fb) => resolveWidgetSlotRenderer(slotKey, fb);`,
  );

  const expectedNine = [
    ['official-ms-constellation-tree', 'constellation-tree'],
    ['official-ms-celestial-arc', 'celestial-arc'],
    ['official-ms-floating-silk', 'floating-silk'],
    ['official-ms-orbital-halo', 'orbital-halo'],
    ['official-ms-aurora-stream', 'aurora-stream'],
    ['official-ms-character-roster', 'character-roster'],
    ['official-ms-element-matrix', 'element-matrix'],
    ['official-ms-galaxy-map', 'galaxy-map'],
    ['official-ms-prism-fan', 'prism-fan'],
  ];

  for (const [packId, renderer] of expectedNine) {
    assert.ok(OFFICIAL_BUILTIN_WIDGET_IDS.has(packId), `${packId} 必须在 OFFICIAL_BUILTIN_WIDGET_IDS 中`);
    assert.ok(WIDGET_SLOT_MAP.get('model-selector')?.allowedRenderers.includes(renderer), `${renderer} 必须在 allowedRenderers 中`);
    assert.ok(MODEL_SELECTOR_RENDERER_META.some((m) => m.id === renderer && m.packId === packId), `${packId} 必须在 MODEL_SELECTOR_RENDERER_META 中`);
  }

  for (let i = 0; i < 120; i++) {
    const mode = i % 3;
    if (mode === 0) {
      const [packId, expectedRenderer] = pick(rng, expectedNine);
      const r1 = normalizeModelSelectorRenderer(packId);
      const r2 = resolveSlotFn({ enabled: true, widgetSlots: { 'model-selector': packId } })('model-selector', 'constellation-tree');
      assert.equal(r1, expectedRenderer, `seed=${seed} case=${i} normalizeModelSelectorRenderer(${packId})`);
      assert.equal(r2, expectedRenderer, `seed=${seed} case=${i} resolveWidgetSlotRenderer(${packId})`);
    } else if (mode === 1) {
      const r1 = normalizeModelSelectorRenderer('native');
      const r2 = resolveSlotFn({ enabled: true, widgetSlots: { 'model-selector': 'native' } })('model-selector', 'constellation-tree');
      assert.equal(r1, 'native', `seed=${seed} case=${i} native`);
      assert.equal(r2, 'native', `seed=${seed} case=${i} native`);
    } else {
      const unknownPack = `unknown-ms-${Math.floor(rng() * 10000)}`;
      const r1 = normalizeModelSelectorRenderer(unknownPack);
      const r2 = resolveSlotFn({ enabled: true, widgetSlots: { 'model-selector': unknownPack } })('model-selector', 'constellation-tree');
      assert.equal(r1, 'constellation-tree', `seed=${seed} case=${i} 未知包应回退 constellation-tree`);
      assert.equal(r2, 'constellation-tree', `seed=${seed} case=${i} 未知包应回退 constellation-tree`);
    }
  }
});
