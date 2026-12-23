import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';

import { buildHostModelReasoningRuntimeSnippet } from '../src/cdp/host-model-reasoning-runtime.mjs';

function createClassicMockDomEnv({ withContains = true } = {}) {
  const byId = new Map();
  let idSeq = 1;
  const root = mkEl('html');
  const head = mkEl('head');
  const body = mkEl('body');

  function matchSimpleSelector(el, sel) {
    const s = sel.trim();
    if (!s) return false;
    if (s.startsWith('#')) return el.id === s.slice(1);
    if (s === 'button') return el.tagName === 'BUTTON';
    const attrMatches = [...s.matchAll(/\[([^\]=]+)(?:="([^"]*)")?\]/g)];
    if (attrMatches.length > 0 && s.replace(/\[[^\]]+\]/g, '').trim() === '') {
      return attrMatches.every(([, attr, val]) => {
        if (val === undefined) return el.hasAttribute(attr);
        return el.getAttribute(attr) === val;
      });
    }
    const mTagAttr = /^([a-zA-Z0-9_-]+)((?:\[[^\]]+\])+)$/.exec(s);
    if (mTagAttr) {
      if (el.tagName !== mTagAttr[1].toUpperCase()) return false;
      return matchSimpleSelector(el, mTagAttr[2]);
    }
    if (s.startsWith('.')) return el.classList.contains(s.slice(1));
    if (s.endsWith('> *')) {
      const parentSel = s.slice(0, -3).trim();
      return Boolean(el.parentElement && matchSimpleSelector(el.parentElement, parentSel));
    }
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
        if (!child || !el.parentElement) return child;
        const p = el.parentElement;
        if (child.parentElement) child.parentElement.removeChild?.(child);
        child.parentElement = p;
        child.parentNode = p;
        const idx = p.children.indexOf(el);
        const insertAt = pos === 'beforebegin'
          ? Math.max(0, idx)
          : (pos === 'afterend' && idx >= 0 ? idx + 1 : p.children.length);
        p.children.splice(insertAt, 0, child);
        p.childNodes.splice(insertAt, 0, child);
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
        return el._rect || { left: 100, top: 100, right: 360, bottom: 380, width: 260, height: 280 };
      },
      addEventListener(type, fn, capture = false) {
        if (!listeners.has(type)) listeners.set(type, []);
        listeners.get(type).push({ fn, capture: Boolean(capture) });
      },
      removeEventListener(type, fn, capture = false) {
        if (!listeners.has(type)) return;
        const cap = Boolean(capture);
        listeners.set(type, listeners.get(type).filter((item) => !(item.fn === fn && item.capture === cap)));
      },
      dispatchEvent(ev) {
        const eventObj = ev && typeof ev === 'object' ? ev : { type: String(ev) };
        if (!eventObj.target) eventObj.target = el;
        eventObj.currentTarget = el;
        if (typeof eventObj.preventDefault !== 'function') {
          eventObj.defaultPrevented = false;
          eventObj.preventDefault = () => { eventObj.defaultPrevented = true; };
        }
        if (typeof eventObj.stopPropagation !== 'function') eventObj.stopPropagation = () => {};
        if (typeof eventObj.stopImmediatePropagation !== 'function') {
          eventObj._immediateStopped = false;
          eventObj.stopImmediatePropagation = () => { eventObj._immediateStopped = true; };
        }
        const entries = listeners.get(eventObj.type) || [];
        const ordered = [
          ...entries.filter((item) => item.capture),
          ...entries.filter((item) => !item.capture),
        ];
        for (const item of ordered) {
          if (eventObj._immediateStopped) break;
          item.fn(eventObj);
        }
        return !eventObj.defaultPrevented;
      },
      click() {
        el.dispatchEvent({ type: 'click', bubbles: true, cancelable: true, button: 0 });
      },
      focus() {},
      _uid: idSeq++,
    };
    if (withContains) {
      el.contains = (other) => {
        if (!other) return false;
        if (other === el) return true;
        let cur = other.parentElement || other.parentNode;
        while (cur) {
          if (cur === el) return true;
          cur = cur.parentElement || cur.parentNode;
        }
        return false;
      };
    }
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

function bootEngine(domEnv, initialConfig, extraCtx = {}) {
  const mrSnippet = buildHostModelReasoningRuntimeSnippet();
  assert.doesNotThrow(() => new vm.Script(mrSnippet));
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
    { language: 'en-US' },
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
    ...extraCtx,
  });
}

function buildClassicNestedMenuFixture(domEnv) {
  const { body, mkEl } = domEnv;
  const events = [];

  const trigger = mkEl('button');
  trigger.setAttribute('data-testid', 'model-selector-trigger');
  trigger.textContent = 'Gemini Neon High';
  body.appendChild(trigger);

  const outerMenu = mkEl('div');
  outerMenu.setAttribute('role', 'menu');
  outerMenu.classList.add('agy-overlay');

  const innerPanel = mkEl('div');
  innerPanel.setAttribute('data-testid', 'model-selector-panel');
  outerMenu.appendChild(innerPanel);

  const refreshBtn = mkEl('button');
  refreshBtn.setAttribute('data-testid', 'model-selector-header-refresh');
  refreshBtn.textContent = 'Refresh';
  refreshBtn.addEventListener('click', () => events.push('header-refresh'));
  innerPanel.appendChild(refreshBtn);

  const infoBtn = mkEl('button');
  infoBtn.setAttribute('data-testid', 'model-selector-effort-info');
  infoBtn.textContent = 'Effort High';
  infoBtn.addEventListener('click', () => events.push('effort-info'));
  innerPanel.appendChild(infoBtn);

  const neonSub = mkEl('div');
  neonSub.setAttribute('role', 'menu');
  neonSub.classList.add('agy-overlay');
  const neonEffortPanel = mkEl('div');
  neonEffortPanel.setAttribute('data-testid', 'model-selector-effort-menu');
  neonSub.appendChild(neonEffortPanel);

  for (const [lv, label] of [['low', 'Low'], ['medium', 'Medium'], ['high', 'High'], ['xhigh', 'Extra High']]) {
    const opt = mkEl('div');
    opt.setAttribute('role', 'menuitemradio');
    opt.setAttribute('data-testid', 'model-selector-effort-option');
    opt.setAttribute('data-effort', lv);
    opt.textContent = label;
    opt.addEventListener('click', () => {
      events.push(`neon-effort:${lv}`);
      trigger.textContent = `Gemini Neon ${label}`;
      outerMenu.remove();
      neonSub.remove();
    });
    neonEffortPanel.appendChild(opt);
  }

  const makeEffortGroupRow = (modelBase, currentEffortLabel, subMenuEl) => {
    const row = mkEl('div');
    row.setAttribute('role', 'menuitem');
    row.setAttribute('aria-haspopup', 'menu');
    row.setAttribute('data-testid', 'model-selector-effort-group-row');
    row.setAttribute('data-model-base', modelBase);

    const nameSpan = mkEl('span');
    nameSpan.textContent = modelBase;
    const effSpan = mkEl('span');
    effSpan.textContent = currentEffortLabel;
    row.appendChild(nameSpan);
    row.appendChild(effSpan);

    row.addEventListener('click', () => events.push(`row-click:${modelBase}:${currentEffortLabel}`));
    if (subMenuEl) {
      row.addEventListener('keydown', (ev) => {
        if (ev.key === 'ArrowRight') {
          setTimeout(() => {
            if (!subMenuEl.parentElement) body.appendChild(subMenuEl);
          }, 30);
        }
      });
    }
    return row;
  };

  const neonRow = makeEffortGroupRow('Gemini Neon', 'High', neonSub);
  const hydroRow = makeEffortGroupRow('Gemini Hydrogen', 'Low', null);
  const carbonRow = makeEffortGroupRow('Gemini Carbon', 'Medium', null);
  innerPanel.appendChild(neonRow);
  innerPanel.appendChild(hydroRow);
  innerPanel.appendChild(carbonRow);

  const orchRow = mkEl('div');
  orchRow.setAttribute('role', 'menuitem');
  orchRow.setAttribute('aria-haspopup', 'menu');
  orchRow.setAttribute('data-testid', 'model-selector-orchestrator');
  orchRow.textContent = 'Orchestrator (Neon)';
  const orchSub = mkEl('div');
  orchSub.setAttribute('role', 'menu');
  const plannerOpt = mkEl('div');
  plannerOpt.setAttribute('role', 'menuitemradio');
  plannerOpt.setAttribute('data-model-base', 'Gemini Carbon');
  plannerOpt.textContent = 'Gemini Carbon';
  plannerOpt.addEventListener('click', () => {
    events.push('planner:Gemini Carbon');
    outerMenu.remove();
    orchSub.remove();
  });
  orchSub.appendChild(plannerOpt);
  orchRow.addEventListener('keydown', (ev) => {
    if (ev.key === 'ArrowRight') {
      setTimeout(() => {
        if (!orchSub.parentElement) body.appendChild(orchSub);
      }, 30);
    }
  });
  innerPanel.appendChild(orchRow);

  const usageRow = mkEl('div');
  usageRow.setAttribute('role', 'menuitem');
  usageRow.setAttribute('data-testid', 'model-selector-view-usage');
  usageRow.textContent = 'View Usage';
  innerPanel.appendChild(usageRow);

  trigger.addEventListener('click', () => {
    if (!outerMenu.parentElement) body.appendChild(outerMenu);
  });

  domEnv.doc.addEventListener('keydown', (ev) => {
    if (ev?.key === 'Escape') {
      if (outerMenu.parentElement) outerMenu.remove();
      if (neonSub.parentElement) neonSub.remove();
      if (orchSub.parentElement) orchSub.remove();
    }
  });

  return { trigger, outerMenu, innerPanel, neonSub, orchSub, events };
}

test('Issue #60: findOpenMenus 去重双层嵌套菜单容器并排除非选项功能按钮', () => {
  for (const withContains of [true, false]) {
    const domEnv = createClassicMockDomEnv({ withContains });
    const fixture = buildClassicNestedMenuFixture(domEnv);
    const eng = bootEngine(domEnv, {
      enabled: true,
      modelReasoningStyle: 'constellation',
      widgetSlots: {
        'model-selector': 'official-ms-constellation-tree',
        'reasoning-control': 'official-rc-constellation',
      },
    });

    domEnv.body.appendChild(fixture.outerMenu);
    const openMenus = eng.findOpenMenus();
    assert.equal(openMenus.length, 1, `withContains=${withContains}: 外层 role="menu" 与内层 model-selector-panel 不得拆成 2 个菜单`);
    assert.equal(openMenus[0].el, fixture.outerMenu, '应保留外层 [role="menu"] 容器');

    const rowTestIds = openMenus[0].rows.map((r) => r.getAttribute('data-testid'));
    assert.equal(rowTestIds.includes('model-selector-header-refresh'), false, '不得把 model-selector-header-refresh 计入 rows');
    assert.equal(rowTestIds.includes('model-selector-effort-info'), false, '不得把 model-selector-effort-info 计入 rows');
    assert.equal(rowTestIds.includes('model-selector-effort-group-row'), true, '应保留 model-selector-effort-group-row');

    eng.unmount();
  }
});

test('Issue #60: 经典多级菜单双层嵌套 DOM 下 applyEffortViaNativeMenu 必须跳过内层面板并真实切换档位（含 low/medium/xhigh 与回弹校验）', async () => {
  for (const withContains of [true, false]) {
    for (const [targetEffort, expectedLabel] of [['low', 'Low'], ['medium', 'Medium'], ['xhigh', 'Extra High']]) {
      const domEnv = createClassicMockDomEnv({ withContains });
      const fixture = buildClassicNestedMenuFixture(domEnv);
      const eng = bootEngine(domEnv, {
        enabled: true,
        modelReasoningStyle: 'constellation',
        widgetSlots: {
          'model-selector': 'official-ms-constellation-tree',
          'reasoning-control': 'official-rc-constellation',
        },
      });

      await eng.applyEffortViaNativeMenu(targetEffort);
      assert.deepEqual(
        fixture.events,
        [`neon-effort:${targetEffort}`],
        `withContains=${withContains} target=${targetEffort}: 不得误点其他模型行，必须命中真实二级档位子菜单`,
      );
      assert.equal(fixture.trigger.textContent, `Gemini Neon ${expectedLabel}`);
      assert.equal(domEnv.root.hasAttribute('data-gk-mr-silent-switch'), false);
      eng.unmount();
    }
  }
});

test('Issue #60: 经典多级菜单双层嵌套 DOM 下 applyModelAndEffortViaNativeMenu 与 harvestNativeModelCatalog 均不误判内层面板', async () => {
  const domEnv = createClassicMockDomEnv({ withContains: true });
  const fixture = buildClassicNestedMenuFixture(domEnv);
  const eng = bootEngine(domEnv, {
    enabled: true,
    modelReasoningStyle: 'constellation',
    widgetSlots: {
      'model-selector': 'official-ms-constellation-tree',
      'reasoning-control': 'official-rc-constellation',
    },
  });

  await eng.harvestNativeModelCatalog();
  // harvest 时必须真正打开并读取二级 planner 子菜单，而不被内层 model-selector-panel 截胡
  assert.equal(fixture.orchSub.parentElement === null, true, 'harvest 结束后应清理打开的菜单');
  assert.equal(fixture.outerMenu.parentElement === null, true, 'harvest 结束后主菜单应关闭');

  await eng.applyModelAndEffortViaNativeMenu(
    { baseName: 'Gemini Neon', family: 'neon', effort: 'high' },
    'medium',
  );
  assert.deepEqual(fixture.events, ['neon-effort:medium']);
  assert.equal(fixture.trigger.textContent, 'Gemini Neon Medium');

  // 切换到未指定 targetEffort 时点击模型行后自动出现的二级菜单也必须避开内层面板
  fixture.events.length = 0;
  fixture.trigger.textContent = 'Gemini Carbon Medium';
  const neonRow = fixture.innerPanel.querySelector('[data-model-base="Gemini Neon"]');
  neonRow.addEventListener('click', () => {
    setTimeout(() => {
      if (!fixture.neonSub.parentElement) domEnv.body.appendChild(fixture.neonSub);
    }, 10);
  });
  await eng.applyModelAndEffortViaNativeMenu(
    { baseName: 'Gemini Neon', family: 'neon', effort: 'low' },
    '',
  );
  assert.equal(fixture.events.includes('neon-effort:low'), true, '自动展开的二级菜单必须命中真实 low 档位');
  assert.equal(fixture.trigger.textContent, 'Gemini Neon Low');

  eng.unmount();
});

test('Issue #60: 双层嵌套容器下的 Mode Presets 模式（isModePresetsActive === true）不回归', async () => {
  const domEnv = createClassicMockDomEnv({ withContains: true });
  const { body, mkEl } = domEnv;
  const trigger = mkEl('button');
  trigger.setAttribute('data-testid', 'model-selector-trigger');
  trigger.textContent = 'Gemini Neon · 1M';
  body.appendChild(trigger);

  let clickedEffort = '';
  const outerMenu = mkEl('div');
  outerMenu.setAttribute('role', 'menu');
  outerMenu.classList.add('agy-overlay');

  const panel = mkEl('div');
  panel.setAttribute('data-testid', 'model-selector-panel');
  outerMenu.appendChild(panel);

  const modeRow = mkEl('div');
  modeRow.setAttribute('data-testid', 'model-selector-mode-row');
  modeRow.textContent = 'Planning';
  const modePill = mkEl('button');
  modePill.setAttribute('data-testid', 'model-selector-mode-pill');
  modePill.textContent = 'Gemini Neon · 1M';
  panel.appendChild(modeRow);
  panel.appendChild(modePill);

  modePill.addEventListener('click', () => {
    panel.removeChild(modeRow);
    panel.removeChild(modePill);
    const pickerRow = mkEl('div');
    pickerRow.setAttribute('data-testid', 'model-selector-picker-row');
    pickerRow.setAttribute('data-model-label', 'Gemini Neon');
    pickerRow.textContent = 'Gemini Neon · 1M';
    const box = mkEl('div');
    box.setAttribute('data-testid', 'model-selector-picker-effort-box');
    for (const lv of ['low', 'medium', 'high', 'xhigh']) {
      const pill = mkEl('button');
      pill.setAttribute('data-testid', 'model-selector-picker-effort-pill');
      pill.setAttribute('data-effort', lv);
      pill.textContent = lv;
      pill.addEventListener('click', () => {
        clickedEffort = lv;
        outerMenu.remove();
      });
      box.appendChild(pill);
    }
    const wrap = mkEl('div');
    wrap.appendChild(pickerRow);
    wrap.appendChild(box);
    panel.appendChild(wrap);
  });

  trigger.addEventListener('click', () => {
    if (!outerMenu.parentElement) body.appendChild(outerMenu);
  });

  const eng = bootEngine(domEnv, {
    enabled: true,
    modelReasoningStyle: 'constellation',
    widgetSlots: {
      'model-selector': 'official-ms-constellation-tree',
      'reasoning-control': 'official-rc-constellation',
    },
  });

  await eng.applyEffortViaNativeMenu('xhigh');
  assert.equal(clickedEffort, 'xhigh');
  eng.unmount();
});

test('Issue #60 Follow-up: 无 Portal 嵌套 2 层与 3 层子菜单（含无父链 mock 行兼容）', async () => {
  const defaultCfg = {
    enabled: true,
    modelReasoningStyle: 'constellation',
    widgetSlots: {
      'model-selector': 'official-ms-constellation-tree',
      'reasoning-control': 'official-rc-constellation',
    },
  };

  // 1) 无 Portal 2 层嵌套：二级档位子菜单与编排子菜单均直接挂载在 innerPanel 内
  for (const withContains of [true, false]) {
    const domEnv = createClassicMockDomEnv({ withContains });
    const { body, mkEl } = domEnv;
    const events = [];

    const trigger = mkEl('button');
    trigger.setAttribute('data-testid', 'model-selector-trigger');
    trigger.textContent = 'Gemini Neon High';
    body.appendChild(trigger);

    const outerMenu = mkEl('div');
    outerMenu.setAttribute('role', 'menu');
    outerMenu.classList.add('agy-overlay');

    const innerPanel = mkEl('div');
    innerPanel.setAttribute('data-testid', 'model-selector-panel');
    outerMenu.appendChild(innerPanel);

    const neonSubPos = mkEl('div');
    const neonSub = mkEl('div');
    neonSub.setAttribute('role', 'menu');
    neonSub.classList.add('agy-overlay');
    neonSubPos.appendChild(neonSub);

    for (const [lv, label] of [['low', 'Low'], ['medium', 'Medium'], ['high', 'High'], ['xhigh', 'Extra High']]) {
      const opt = mkEl('div');
      opt.setAttribute('role', 'menuitemradio');
      opt.setAttribute('data-testid', 'model-selector-effort-option');
      opt.setAttribute('data-effort', lv);
      const textSpan = mkEl('span');
      textSpan.textContent = label;
      opt.appendChild(textSpan);
      opt.addEventListener('click', () => {
        events.push(`nested-neon:${lv}`);
        trigger.textContent = `Gemini Neon ${label}`;
        outerMenu.remove();
        neonSubPos.remove();
      });
      neonSub.appendChild(opt);
    }

    const neonRow = mkEl('div');
    neonRow.setAttribute('role', 'menuitem');
    neonRow.setAttribute('aria-haspopup', 'menu');
    neonRow.setAttribute('data-testid', 'model-selector-effort-group-row');
    neonRow.setAttribute('data-model-base', 'Gemini Neon');
    neonRow.textContent = 'Gemini Neon High';
    neonRow.addEventListener('click', () => events.push('row-click:neon'));
    neonRow.addEventListener('keydown', (ev) => {
      if (ev.key === 'ArrowRight') {
        setTimeout(() => {
          if (!neonSubPos.parentElement) innerPanel.appendChild(neonSubPos);
        }, 20);
      }
    });
    innerPanel.appendChild(neonRow);

    const orchRow = mkEl('div');
    orchRow.setAttribute('role', 'menuitem');
    orchRow.setAttribute('aria-haspopup', 'menu');
    orchRow.setAttribute('data-testid', 'model-selector-orchestrator');
    orchRow.textContent = 'Orchestrator (Neon)';
    const orchSub = mkEl('div');
    orchSub.setAttribute('role', 'menu');
    const plannerOpt = mkEl('div');
    plannerOpt.setAttribute('role', 'menuitemradio');
    plannerOpt.setAttribute('data-model-base', 'Gemini Carbon');
    plannerOpt.textContent = 'Gemini Carbon';
    orchSub.appendChild(plannerOpt);
    orchRow.addEventListener('keydown', (ev) => {
      if (ev.key === 'ArrowRight') {
        setTimeout(() => {
          if (!orchSub.parentElement) innerPanel.appendChild(orchSub);
        }, 20);
      }
    });
    innerPanel.appendChild(orchRow);

    trigger.addEventListener('click', () => {
      if (!outerMenu.parentElement) body.appendChild(outerMenu);
    });
    domEnv.doc.addEventListener('keydown', (ev) => {
      if (ev?.key === 'Escape') {
        if (outerMenu.parentElement) outerMenu.remove();
        if (neonSubPos.parentElement) neonSubPos.remove();
        if (orchSub.parentElement) orchSub.remove();
      }
    });

    const eng = bootEngine(domEnv, defaultCfg);

    // 验证主菜单与嵌套子菜单可并存且行归属互不串台
    body.appendChild(outerMenu);
    innerPanel.appendChild(neonSubPos);
    const menus = eng.findOpenMenus();
    assert.equal(menus.length, 2, `withContains=${withContains}: 嵌套子菜单应与主菜单并存（且跳过 innerPanel）`);
    assert.equal(menus[0].el, outerMenu);
    assert.equal(menus[1].el, neonSub);
    assert.equal(menus[0].rows.some((r) => r.getAttribute('data-testid') === 'model-selector-effort-option'), false, '主菜单 rows 不得混入二级子菜单选项');
    assert.equal(menus[1].rows.length, 4, '嵌套子菜单应保留 4 个档位选项');
    neonSubPos.remove();
    outerMenu.remove();

    await eng.applyEffortViaNativeMenu('low');
    assert.deepEqual(events, ['nested-neon:low'], `withContains=${withContains}: 无 Portal 嵌套 2 层切档应精准命中`);
    assert.equal(trigger.textContent, 'Gemini Neon Low');

    events.length = 0;
    await eng.applyModelAndEffortViaNativeMenu(
      { baseName: 'Gemini Neon', family: 'neon', effort: 'low' },
      'xhigh',
    );
    assert.deepEqual(events, ['nested-neon:xhigh'], `withContains=${withContains}: 模型+档位切档应命中嵌套子菜单`);
    assert.equal(trigger.textContent, 'Gemini Neon Extra High');

    await eng.harvestNativeModelCatalog();
    assert.equal(outerMenu.parentElement, null);
    assert.equal(orchSub.parentElement, null);

    eng.unmount();
  }

  // 2) 无 Portal 3 层嵌套：mainMenu -> innerPanel -> effortSub -> ctxSub
  {
    const domEnv = createClassicMockDomEnv({ withContains: true });
    const { body, mkEl } = domEnv;
    const events = [];

    const trigger = mkEl('button');
    trigger.setAttribute('data-testid', 'model-selector-trigger');
    trigger.textContent = 'Claude Opus 5.5 Medium';
    body.appendChild(trigger);

    const outerMenu = mkEl('div');
    outerMenu.setAttribute('role', 'menu');
    const innerPanel = mkEl('div');
    innerPanel.setAttribute('data-testid', 'model-selector-panel');
    outerMenu.appendChild(innerPanel);

    const claudeRow = mkEl('div');
    claudeRow.setAttribute('role', 'menuitem');
    claudeRow.setAttribute('aria-haspopup', 'menu');
    claudeRow.setAttribute('data-testid', 'model-selector-effort-group-row');
    claudeRow.setAttribute('data-model-base', 'Claude Opus 5.5');
    claudeRow.textContent = 'Claude Opus 5.5 Medium';
    innerPanel.appendChild(claudeRow);

    const effortSub = mkEl('div');
    effortSub.setAttribute('role', 'menu');
    for (const lv of ['low', 'medium', 'high']) {
      const effRow = mkEl('div');
      effRow.setAttribute('role', 'menuitem');
      effRow.setAttribute('aria-haspopup', 'menu');
      effRow.setAttribute('data-testid', 'model-selector-effort-option');
      effRow.setAttribute('data-effort', lv);
      effRow.textContent = lv;

      const ctxSubPos = mkEl('div');
      const ctxSub = mkEl('div');
      ctxSub.setAttribute('role', 'menu');
      ctxSubPos.appendChild(ctxSub);
      const ctx200k = mkEl('div');
      ctx200k.setAttribute('role', 'menuitemradio');
      ctx200k.textContent = '200k Standard';
      ctx200k.addEventListener('click', () => {
        events.push(`ctx:${lv}:200k`);
        outerMenu.remove();
        effortSub.remove();
        ctxSubPos.remove();
      });
      const ctx1m = mkEl('div');
      ctx1m.setAttribute('role', 'menuitemradio');
      ctx1m.setAttribute('aria-checked', 'true');
      ctx1m.textContent = '1M Extended';
      ctx1m.addEventListener('click', () => {
        events.push(`ctx:${lv}:1M`);
        outerMenu.remove();
        effortSub.remove();
        ctxSubPos.remove();
      });
      ctxSub.appendChild(ctx200k);
      ctxSub.appendChild(ctx1m);

      effRow.addEventListener('keydown', (ev) => {
        if (ev.key === 'ArrowRight') {
          setTimeout(() => {
            if (!ctxSubPos.parentElement) effRow.insertAdjacentElement('afterend', ctxSubPos);
          }, 15);
        }
      });
      effortSub.appendChild(effRow);
    }

    claudeRow.addEventListener('keydown', (ev) => {
      if (ev.key === 'ArrowRight') {
        setTimeout(() => {
          if (!effortSub.parentElement) claudeRow.insertAdjacentElement('afterend', effortSub);
        }, 15);
      }
    });
    trigger.addEventListener('click', () => {
      if (!outerMenu.parentElement) body.appendChild(outerMenu);
    });

    const eng = bootEngine(domEnv, defaultCfg);
    await eng.applyModelAndEffortViaNativeMenu(
      { baseName: 'Claude Opus 5.5', family: 'claude', effort: 'medium' },
      'high',
    );
    assert.deepEqual(events, ['ctx:high:1M'], '无 Portal 3 层嵌套菜单应逐层穿透并命中已勾选上下文窗口');
    eng.unmount();
  }

  // 3) 无父链 mock 行回归守卫（避免类似 gemineko-hive.test.mjs 行对象未挂载 parentElement 被误滤清空）
  {
    const domEnv = createClassicMockDomEnv({ withContains: true });
    const { body, mkEl } = domEnv;
    const mockMenu = mkEl('div');
    mockMenu.setAttribute('role', 'menu');
    const detachedRow = mkEl('div');
    detachedRow.setAttribute('role', 'menuitem');
    detachedRow.textContent = 'Gemini 4 Carbon Medium';
    mockMenu.querySelectorAll = (sel) => (sel.includes('menuitem') ? [detachedRow] : []);
    body.appendChild(mockMenu);

    const eng = bootEngine(domEnv, defaultCfg);
    const open = eng.findOpenMenus();
    assert.equal(open.length, 1, '无父链 mock 行不得被 belongsToMenuEl 误过滤清空');
    assert.equal(open[0].rows[0], detachedRow);
    eng.unmount();
  }
});

test('Issue #60 Follow-up: 关闭态残留子菜单隔离与多候选 aria-controls / 包含关系优先', async () => {
  const defaultCfg = {
    enabled: true,
    modelReasoningStyle: 'constellation',
    widgetSlots: {
      'model-selector': 'official-ms-constellation-tree',
      'reasoning-control': 'official-rc-constellation',
    },
  };

  // 1) 同父 innerPanel 下存在多种关闭态残留子菜单（aria-hidden/hidden/data-closed/data-state="closed" 及外壳 data-closed）
  {
    const domEnv = createClassicMockDomEnv({ withContains: true });
    const { body, mkEl } = domEnv;
    const events = [];

    const trigger = mkEl('button');
    trigger.setAttribute('data-testid', 'model-selector-trigger');
    trigger.textContent = 'Gemini Neon High';
    body.appendChild(trigger);

    const outerMenu = mkEl('div');
    outerMenu.setAttribute('role', 'menu');
    const innerPanel = mkEl('div');
    innerPanel.setAttribute('data-testid', 'model-selector-panel');
    outerMenu.appendChild(innerPanel);

    const makeSub = (tag, attrs = {}) => {
      const sub = mkEl('div');
      sub.setAttribute('role', 'menu');
      for (const [k, v] of Object.entries(attrs)) sub.setAttribute(k, v);
      for (const lv of ['low', 'medium', 'high']) {
        const opt = mkEl('div');
        opt.setAttribute('role', 'menuitemradio');
        opt.setAttribute('data-testid', 'model-selector-effort-option');
        opt.setAttribute('data-effort', lv);
        opt.textContent = lv;
        opt.addEventListener('click', () => {
          events.push(`${tag}:${lv}`);
          if (tag === 'live') {
            trigger.textContent = `Gemini Neon ${lv}`;
            outerMenu.remove();
            sub.remove();
          }
        });
        sub.appendChild(opt);
      }
      return sub;
    };

    const closedByAria = makeSub('stale-aria', { 'aria-hidden': 'true' });
    const closedByHidden = makeSub('stale-hidden', { hidden: '' });
    const closedByDataClosed = makeSub('stale-data-closed', { 'data-closed': '' });
    const closedByState = makeSub('stale-state', { 'data-state': 'closed' });
    const closedWrapper = mkEl('div');
    closedWrapper.setAttribute('data-closed', '');
    closedWrapper.appendChild(makeSub('stale-wrapper'));
    innerPanel.appendChild(closedByAria);
    innerPanel.appendChild(closedByHidden);
    innerPanel.appendChild(closedByDataClosed);
    innerPanel.appendChild(closedByState);
    innerPanel.appendChild(closedWrapper);

    const liveSub = makeSub('live', { 'data-open': '', 'data-state': 'open' });
    const neonRow = mkEl('div');
    neonRow.setAttribute('role', 'menuitem');
    neonRow.setAttribute('aria-haspopup', 'menu');
    neonRow.setAttribute('data-testid', 'model-selector-effort-group-row');
    neonRow.setAttribute('data-model-base', 'Gemini Neon');
    neonRow.textContent = 'Gemini Neon High';
    neonRow.addEventListener('keydown', (ev) => {
      if (ev.key === 'ArrowRight') {
        setTimeout(() => {
          if (!liveSub.parentElement) innerPanel.appendChild(liveSub);
        }, 15);
      }
    });
    innerPanel.appendChild(neonRow);

    trigger.addEventListener('click', () => {
      if (!outerMenu.parentElement) body.appendChild(outerMenu);
    });

    const eng = bootEngine(domEnv, defaultCfg);
    await eng.applyEffortViaNativeMenu('low');
    assert.deepEqual(events, ['live:low'], '必须排除所有隐藏/关闭态残留子菜单并命中真实新子菜单');
    eng.unmount();
  }

  // 2) 多候选并存时优先匹配 targetRow 的 aria-controls
  {
    const domEnv = createClassicMockDomEnv({ withContains: true });
    const { body, mkEl } = domEnv;
    const events = [];

    const trigger = mkEl('button');
    trigger.setAttribute('data-testid', 'model-selector-trigger');
    trigger.textContent = 'Gemini Neon High';
    body.appendChild(trigger);

    const outerMenu = mkEl('div');
    outerMenu.setAttribute('role', 'menu');
    const innerPanel = mkEl('div');
    innerPanel.setAttribute('data-testid', 'model-selector-panel');
    outerMenu.appendChild(innerPanel);

    const makeEffortSub = (id, tag) => {
      const sub = mkEl('div');
      sub.setAttribute('role', 'menu');
      if (id) sub.setAttribute('id', id);
      const opt = mkEl('div');
      opt.setAttribute('role', 'menuitemradio');
      opt.setAttribute('data-testid', 'model-selector-effort-option');
      opt.setAttribute('data-effort', 'medium');
      opt.textContent = 'Medium';
      opt.addEventListener('click', () => {
        events.push(`${tag}:medium`);
        outerMenu.remove();
      });
      sub.appendChild(opt);
      return sub;
    };

    const wrongSub = makeEffortSub('sub-other-row', 'wrong');
    const rightSub = makeEffortSub('sub-neon-row', 'right');
    innerPanel.appendChild(wrongSub);
    innerPanel.appendChild(rightSub);

    const neonRow = mkEl('div');
    neonRow.setAttribute('role', 'menuitem');
    neonRow.setAttribute('aria-haspopup', 'menu');
    neonRow.setAttribute('aria-controls', 'sub-neon-row');
    neonRow.setAttribute('data-testid', 'model-selector-effort-group-row');
    neonRow.setAttribute('data-model-base', 'Gemini Neon');
    neonRow.textContent = 'Gemini Neon High';
    innerPanel.appendChild(neonRow);

    trigger.addEventListener('click', () => {
      if (!outerMenu.parentElement) body.appendChild(outerMenu);
    });

    const eng = bootEngine(domEnv, defaultCfg);
    await eng.applyEffortViaNativeMenu('medium');
    assert.deepEqual(events, ['right:medium'], '多候选时应优先命中 aria-controls 指定的子菜单');
    eng.unmount();
  }

  // 3) 无 aria-controls 但多候选并存时优先匹配 isElContainedIn(targetRow, m.el)
  {
    const domEnv = createClassicMockDomEnv({ withContains: true });
    const { body, mkEl } = domEnv;
    const events = [];

    const trigger = mkEl('button');
    trigger.setAttribute('data-testid', 'model-selector-trigger');
    trigger.textContent = 'Gemini Neon High';
    body.appendChild(trigger);

    const outerMenu = mkEl('div');
    outerMenu.setAttribute('role', 'menu');
    const innerPanel = mkEl('div');
    innerPanel.setAttribute('data-testid', 'model-selector-panel');
    outerMenu.appendChild(innerPanel);

    const makeSub = (tag) => {
      const sub = mkEl('div');
      sub.setAttribute('role', 'menu');
      const opt = mkEl('div');
      opt.setAttribute('role', 'menuitemradio');
      opt.setAttribute('data-testid', 'model-selector-effort-option');
      opt.setAttribute('data-effort', 'low');
      opt.textContent = 'Low';
      opt.addEventListener('click', () => {
        events.push(`${tag}:low`);
        outerMenu.remove();
      });
      sub.appendChild(opt);
      return sub;
    };

    const siblingSub = makeSub('sibling');
    const ownedSub = makeSub('owned');
    innerPanel.appendChild(siblingSub);

    const neonRow = mkEl('div');
    neonRow.setAttribute('role', 'menuitem');
    neonRow.setAttribute('aria-haspopup', 'menu');
    neonRow.setAttribute('data-testid', 'model-selector-effort-group-row');
    neonRow.setAttribute('data-model-base', 'Gemini Neon');
    neonRow.textContent = 'Gemini Neon High';
    neonRow.appendChild(ownedSub);
    innerPanel.appendChild(neonRow);

    trigger.addEventListener('click', () => {
      if (!outerMenu.parentElement) body.appendChild(outerMenu);
    });

    const eng = bootEngine(domEnv, defaultCfg);
    await eng.applyEffortViaNativeMenu('low');
    assert.deepEqual(events, ['owned:low'], '无 aria-controls 时应优先命中嵌套在 targetRow 内的子菜单');
    eng.unmount();
  }

  // 4) Antigravity 2.42.0 真实同级兄弟挂载（targetRow.nextElementSibling -> positioner -> [role="menu"]）多候选消歧，且不得越界误取下一行的嵌套子菜单
  {
    const domEnv = createClassicMockDomEnv({ withContains: true });
    const { body, mkEl } = domEnv;
    const events = [];

    const trigger = mkEl('button');
    trigger.setAttribute('data-testid', 'model-selector-trigger');
    trigger.textContent = 'Gemini Neon High';
    body.appendChild(trigger);

    const outerMenu = mkEl('div');
    outerMenu.setAttribute('role', 'menu');
    const innerPanel = mkEl('div');
    innerPanel.setAttribute('data-testid', 'model-selector-panel');
    outerMenu.appendChild(innerPanel);

    const makeSiblingSubPos = (tag) => {
      const pos = mkEl('div');
      const sub = mkEl('div');
      sub.setAttribute('role', 'menu');
      const opt = mkEl('div');
      opt.setAttribute('role', 'menuitemradio');
      opt.setAttribute('data-testid', 'model-selector-effort-option');
      opt.setAttribute('data-effort', 'low');
      opt.textContent = 'Low';
      opt.addEventListener('click', () => {
        events.push(`${tag}:low`);
        outerMenu.remove();
      });
      sub.appendChild(opt);
      pos.appendChild(sub);
      return pos;
    };

    const carbonRow = mkEl('div');
    carbonRow.setAttribute('role', 'menuitem');
    carbonRow.setAttribute('aria-haspopup', 'menu');
    carbonRow.setAttribute('data-testid', 'model-selector-effort-group-row');
    carbonRow.setAttribute('data-model-base', 'Gemini Carbon');
    carbonRow.textContent = 'Gemini Carbon Medium';
    innerPanel.appendChild(carbonRow);
    innerPanel.appendChild(makeSiblingSubPos('carbon-sibling'));

    const neonRow = mkEl('div');
    neonRow.setAttribute('role', 'menuitem');
    neonRow.setAttribute('aria-haspopup', 'menu');
    neonRow.setAttribute('data-testid', 'model-selector-effort-group-row');
    neonRow.setAttribute('data-model-base', 'Gemini Neon');
    neonRow.textContent = 'Gemini Neon High';
    innerPanel.appendChild(neonRow);
    innerPanel.appendChild(makeSiblingSubPos('neon-sibling'));

    trigger.addEventListener('click', () => {
      if (!outerMenu.parentElement) body.appendChild(outerMenu);
    });

    const eng = bootEngine(domEnv, defaultCfg);
    await eng.applyEffortViaNativeMenu('low');
    assert.deepEqual(events, ['neon-sibling:low'], '预展开多候选且无 aria-controls 时应命中 targetRow.nextElementSibling 兄弟子菜单');
    eng.unmount();

    // 反向边界：若 targetRow.nextElementSibling 是另一条 menuitem 行（内嵌它自己的子菜单），绝不得越界当成 targetRow 的兄弟子菜单
    const domEnv2 = createClassicMockDomEnv({ withContains: true });
    const events2 = [];
    const trig2 = domEnv2.mkEl('button');
    trig2.setAttribute('data-testid', 'model-selector-trigger');
    trig2.textContent = 'Gemini Neon High';
    domEnv2.body.appendChild(trig2);

    const outer2 = domEnv2.mkEl('div');
    outer2.setAttribute('role', 'menu');
    const panel2 = domEnv2.mkEl('div');
    panel2.setAttribute('data-testid', 'model-selector-panel');
    outer2.appendChild(panel2);

    const makeSub2 = (tag, attrs = {}) => {
      const sub = domEnv2.mkEl('div');
      sub.setAttribute('role', 'menu');
      for (const [k, v] of Object.entries(attrs)) sub.setAttribute(k, v);
      const opt = domEnv2.mkEl('div');
      opt.setAttribute('role', 'menuitemradio');
      opt.setAttribute('data-testid', 'model-selector-effort-option');
      opt.setAttribute('data-effort', 'low');
      opt.textContent = 'Low';
      opt.addEventListener('click', () => {
        events2.push(`${tag}:low`);
        outer2.remove();
      });
      sub.appendChild(opt);
      return sub;
    };

    const neonRow2 = domEnv2.mkEl('div');
    neonRow2.setAttribute('role', 'menuitem');
    neonRow2.setAttribute('aria-haspopup', 'menu');
    neonRow2.setAttribute('data-testid', 'model-selector-effort-group-row');
    neonRow2.setAttribute('data-model-base', 'Gemini Neon');
    neonRow2.textContent = 'Gemini Neon High';
    panel2.appendChild(neonRow2);

    const nextModelRow = domEnv2.mkEl('div');
    nextModelRow.setAttribute('role', 'menuitem');
    nextModelRow.setAttribute('data-testid', 'model-selector-effort-group-row');
    nextModelRow.setAttribute('data-model-base', 'Gemini Carbon');
    nextModelRow.textContent = 'Gemini Carbon Medium';
    nextModelRow.appendChild(makeSub2('wrong-next-menuitem'));
    panel2.appendChild(nextModelRow);

    panel2.appendChild(makeSub2('explicit-open-neon', { 'data-open': '', 'data-state': 'open' }));

    trig2.addEventListener('click', () => {
      if (!outer2.parentElement) domEnv2.body.appendChild(outer2);
    });

    const eng2 = bootEngine(domEnv2, defaultCfg);
    await eng2.applyEffortViaNativeMenu('low');
    assert.deepEqual(events2, ['explicit-open-neon:low'], 'nextElementSibling 为另一条 menuitem 时不得误取其内部子菜单');
    eng2.unmount();
  }
});

test('Issue #60 Follow-up: 8s 冷却恢复、指数退避与上限锁定、onBoundTriggerClick 联动及早退分支清理', async () => {
  const defaultCfg = {
    enabled: true,
    modelReasoningStyle: 'constellation',
    widgetSlots: {
      'model-selector': 'official-ms-constellation-tree',
      'reasoning-control': 'official-rc-constellation',
    },
  };

  const origNow = Date.now;
  let nowOffset = 0;
  Date.now = () => origNow() + nowOffset;
  // 等待 clickNativeTriggerSilently 的 48ms 瞬时防重入标记清除，确保断言测试的是冷却态而非瞬时 bypassNativeTriggerClick
  const waitSilentClickUnlock = () => new Promise((r) => setTimeout(r, 60));

  const probePointerDown = (trigger) => {
    const pdEv = {
      type: 'pointerdown',
      button: 0,
      defaultPrevented: false,
      preventDefault() { this.defaultPrevented = true; },
      stopPropagation() {},
      stopImmediatePropagation() { this._immediateStopped = true; },
    };
    trigger.dispatchEvent(pdEv);
    return pdEv;
  };

  const dispatchTriggerClickPair = (trigger) => {
    const pdEv = probePointerDown(trigger);
    const clickEv = {
      type: 'click',
      button: 0,
      defaultPrevented: false,
      preventDefault() { this.defaultPrevented = true; },
      stopPropagation() {},
      stopImmediatePropagation() { this._immediateStopped = true; },
    };
    trigger.dispatchEvent(clickEv);
    return { pdEv, clickEv };
  };

  try {
    // 1) 冷却恢复 -> 指数退避(8s -> 16s) -> 第 3 次锁定本会话 -> applyConfig 重置 -> onBoundTriggerClick 联动
    {
      const domEnv = createClassicMockDomEnv({ withContains: true });
      const { body, mkEl } = domEnv;
      const bubbles = [];

      const trigger = mkEl('button');
      trigger.setAttribute('data-testid', 'model-selector-trigger');
      trigger.textContent = 'Gemini Neon High';
      body.appendChild(trigger);

      const unknownPanel = mkEl('div');
      unknownPanel.setAttribute('data-testid', 'model-selector-panel');
      const unknownBtn = mkEl('button');
      unknownBtn.textContent = 'Unknown Panel';
      unknownPanel.appendChild(unknownBtn);
      trigger.addEventListener('click', () => {
        if (!unknownPanel.parentElement) body.appendChild(unknownPanel);
      });

      const eng = bootEngine(domEnv, defaultCfg, {
        showSpeechBubble: (msg) => bubbles.push(msg),
      });

      // 第 1 次失败：8s 冷却，放行原生且 onBoundTriggerClick 不得弹出星穹面板
      await eng.applyEffortViaNativeMenu('low');
      await waitSilentClickUnlock();
      const r1 = dispatchTriggerClickPair(trigger);
      assert.equal(r1.pdEv.defaultPrevented, false, '第 1 次失败后应放行原生 pointerdown');
      assert.equal(r1.clickEv.defaultPrevented, false, '第 1 次失败后应放行原生 click');
      const sliderPopDuringBypass = domEnv.doc.getElementById('gemineko-reasoning-slider-pop');
      assert.equal(
        Boolean(sliderPopDuringBypass && sliderPopDuringBypass.classList.contains('is-open')),
        false,
        '冷却期内 onBoundTriggerClick 不得弹出推理星穹覆盖原生菜单',
      );
      unknownPanel.remove();

      nowOffset += 6500;
      assert.equal(probePointerDown(trigger).defaultPrevented, false, '6.5s 仍处于首次 8s 冷却内');

      nowOffset += 2000;
      assert.equal(probePointerDown(trigger).defaultPrevented, true, '8.5s 冷却到期应自动恢复自研选择器');

      // 第 2 次连续失败：指数退避到 16s
      await eng.applyEffortViaNativeMenu('low');
      await waitSilentClickUnlock();
      unknownPanel.remove();
      nowOffset += 8500;
      assert.equal(probePointerDown(trigger).defaultPrevented, false, '第 2 次连续失败后 8.5s 仍应在 16s 退避期内');
      nowOffset += 8000;
      assert.equal(probePointerDown(trigger).defaultPrevented, true, '16.5s 退避到期应再次允许重试');

      // 第 3 次连续失败：达到上限，本会话保持原生回退直至 applyConfig 重置并提示
      await eng.applyEffortViaNativeMenu('low');
      await waitSilentClickUnlock();
      unknownPanel.remove();
      assert.equal(bubbles.length, 1, '达到连续失败上限时应发出一次原生回退提示');
      nowOffset += 600_000;
      assert.equal(probePointerDown(trigger).defaultPrevented, false, '锁定本会话后即使经过 10 分钟仍保持原生回退不闪烁');

      // applyConfig 重置回退状态与连续失败计数
      eng.applyConfig(defaultCfg);
      assert.equal(probePointerDown(trigger).defaultPrevented, true, 'applyConfig 应立即重置本会话回退锁');

      // 重置后若再失败，退避时间应重新从 8s 起算
      await eng.applyEffortViaNativeMenu('low');
      await waitSilentClickUnlock();
      unknownPanel.remove();
      nowOffset += 6500;
      assert.equal(probePointerDown(trigger).defaultPrevented, false, 'applyConfig 重置后 6.5s 仍应在首次 8s 冷却内');
      nowOffset += 2000;
      assert.equal(probePointerDown(trigger).defaultPrevented, true, 'applyConfig 重置后首次失败应重新按 8s 冷却恢复');
      eng.unmount();
    }

    // 2) applyModelAndEffortViaNativeMenu 早退成功分支应清零失败计数（!targetEffort 自动收起 / item.locked / item.isOrchestrator）
    for (const branch of ['no-target-effort', 'locked', 'orchestrator']) {
      const domEnv = createClassicMockDomEnv({ withContains: true });
      const { body, mkEl } = domEnv;

      const trigger = mkEl('button');
      trigger.setAttribute('data-testid', 'model-selector-trigger');
      trigger.textContent = 'Gemini Neon High';
      body.appendChild(trigger);

      let brokenMode = true;
      const unknownPanel = mkEl('div');
      unknownPanel.setAttribute('data-testid', 'model-selector-panel');
      const unknownBtn = mkEl('button');
      unknownBtn.textContent = 'Broken';
      unknownPanel.appendChild(unknownBtn);

      const outerMenu = mkEl('div');
      outerMenu.setAttribute('role', 'menu');
      const innerPanel = mkEl('div');
      innerPanel.setAttribute('data-testid', 'model-selector-panel');
      outerMenu.appendChild(innerPanel);

      const carbonRow = mkEl('div');
      carbonRow.setAttribute('role', 'menuitem');
      carbonRow.setAttribute('data-testid', 'model-selector-effort-group-row');
      carbonRow.setAttribute('data-model-base', 'Gemini Carbon');
      carbonRow.textContent = 'Gemini Carbon Medium';
      carbonRow.addEventListener('click', () => outerMenu.remove());
      innerPanel.appendChild(carbonRow);

      const lockedRow = mkEl('div');
      lockedRow.setAttribute('role', 'menuitem');
      lockedRow.setAttribute('data-testid', 'model-selector-item');
      lockedRow.setAttribute('data-model-base', 'GPT-OSS 120B (Medium)');
      lockedRow.textContent = 'GPT-OSS 120B (Medium)';
      lockedRow.addEventListener('click', () => outerMenu.remove());
      innerPanel.appendChild(lockedRow);

      const orchRow = mkEl('div');
      orchRow.setAttribute('role', 'menuitem');
      orchRow.setAttribute('data-testid', 'model-selector-orchestrator');
      orchRow.textContent = 'Orchestrator (Neon)';
      orchRow.addEventListener('click', () => outerMenu.remove());
      innerPanel.appendChild(orchRow);

      trigger.addEventListener('click', () => {
        if (brokenMode) {
          if (!unknownPanel.parentElement) body.appendChild(unknownPanel);
        } else if (!outerMenu.parentElement) {
          body.appendChild(outerMenu);
        }
      });

      const eng = bootEngine(domEnv, defaultCfg);

      // 先制造 1 次失败（failCount=1），等待 8.5s 恢复后走早退成功分支
      await eng.applyEffortViaNativeMenu('low');
      await waitSilentClickUnlock();
      unknownPanel.remove();
      nowOffset += 8500;

      brokenMode = false;
      if (branch === 'no-target-effort') {
        await eng.applyModelAndEffortViaNativeMenu({ baseName: 'Gemini Carbon', family: 'carbon', effort: 'medium' }, '');
      } else if (branch === 'locked') {
        await eng.applyModelAndEffortViaNativeMenu({ baseName: 'GPT-OSS 120B (Medium)', family: 'gpt', locked: true, effort: 'medium' }, '');
      } else {
        await eng.applyModelAndEffortViaNativeMenu({ baseName: 'Orchestrator (Neon)', family: 'orchestrator', isOrchestrator: true, locked: true }, '');
      }
      await waitSilentClickUnlock();

      // 若早退分支已调用 clearNativeFallbackBypass()，则 failCount 已归零，下次失败应仍是 8s 而非 16s
      brokenMode = true;
      await eng.applyEffortViaNativeMenu('low');
      await waitSilentClickUnlock();
      unknownPanel.remove();
      nowOffset += 8500;
      assert.equal(
        probePointerDown(trigger).defaultPrevented,
        true,
        `branch=${branch}: 成功早退分支必须清零连续失败计数，下次失败应保持 8s 冷却而非升级为 16s`,
      );
      eng.unmount();
    }
  } finally {
    Date.now = origNow;
  }
});

test('Issue #60 Review Fixes (2.1 & 2.2): 原生推理放行兜底契约、onBoundTriggerClick 伴随展开、加载态功能按钮免疫与推理胶囊降级保护', async () => {
  const origNow = Date.now;
  let nowOffset = 0;
  Date.now = () => origNow() + nowOffset;
  const waitSilentClickUnlock = () => new Promise((r) => setTimeout(r, 60));

  try {
    // 1) [2.1] reasoning-control = native 放行兜底契约：即使 model-selector 非原生也必须放行原生触发器（保留原生切档入口），且不弹推理面板
    {
      const domEnv = createClassicMockDomEnv({ withContains: true });
      const { body, mkEl } = domEnv;
      let nativeOpened = 0;

      const trigger = mkEl('button');
      trigger.setAttribute('data-testid', 'model-selector-trigger');
      trigger.textContent = 'Gemini Neon High';
      trigger.addEventListener('click', () => { nativeOpened += 1; });
      body.appendChild(trigger);

      const eng = bootEngine(domEnv, {
        enabled: true,
        modelReasoningStyle: 'native',
        widgetSlots: {
          'model-selector': 'official-ms-constellation-tree',
          'reasoning-control': 'native',
        },
      });

      const pdEv = { type: 'pointerdown', button: 0 };
      trigger.dispatchEvent(pdEv);
      assert.equal(Boolean(pdEv.defaultPrevented), false, 'reasoning-control=native 时须遵循放行兜底契约，不阻断原生 pointerdown');

      const clickEv = { type: 'click', button: 0 };
      trigger.dispatchEvent(clickEv);
      assert.equal(Boolean(clickEv.defaultPrevented), false, 'reasoning-control=native 时须放行原生 click 保留切档能力');
      assert.equal(nativeOpened, 1, '应正常执行原生菜单点击监听');

      const sliderPop = domEnv.doc.getElementById('gemineko-reasoning-slider-pop');
      const pill = domEnv.doc.getElementById('gemineko-reasoning-pill-trigger');
      assert.equal(Boolean(sliderPop && sliderPop.classList.contains('is-open')), false, '原生推理模式下不得展开自定义推理面板');
      assert.equal(pill, null, '原生推理模式下不得渲染底部推理胶囊');
      eng.unmount();
    }

    // 2) [2.1] model-selector = native + 自定义 reasoning-control：放行原生菜单并通过 onBoundTriggerClick 伴随展开推理面板
    {
      const domEnv = createClassicMockDomEnv({ withContains: true });
      const { body, mkEl } = domEnv;
      let nativeOpened = 0;

      const trigger = mkEl('button');
      trigger.setAttribute('data-testid', 'model-selector-trigger');
      trigger.textContent = 'Gemini Neon High';
      trigger.addEventListener('click', () => { nativeOpened += 1; });
      body.appendChild(trigger);

      const eng = bootEngine(domEnv, {
        enabled: true,
        modelReasoningStyle: 'constellation',
        widgetSlots: {
          'model-selector': 'native',
          'reasoning-control': 'official-rc-constellation',
        },
      });

      const pdEv = { type: 'pointerdown', button: 0 };
      trigger.dispatchEvent(pdEv);
      assert.equal(Boolean(pdEv.defaultPrevented), false, '原生模型选择器模式下应放行 pointerdown');

      const clickEv = { type: 'click', button: 0 };
      trigger.dispatchEvent(clickEv);
      assert.equal(Boolean(clickEv.defaultPrevented), false, '原生模型选择器模式下应放行 click');
      assert.equal(nativeOpened, 1, '原生触发器点击监听应正常执行');

      const msPop = domEnv.doc.getElementById('gemineko-model-selector-pop');
      const sliderPop = domEnv.doc.getElementById('gemineko-reasoning-slider-pop');
      assert.equal(Boolean(msPop && msPop.classList.contains('is-open')), false, '不得弹出自定义模型选择器');
      assert.equal(Boolean(sliderPop && sliderPop.classList.contains('is-open')), true, 'onBoundTriggerClick 应伴随展开自定义推理星穹');
      eng.unmount();
    }

    // 3) [2.2] 加载态 model-selector-loading / model-selector-refresh 等功能按钮过滤，不误触降级，且 harvest 成功后重置失败计数
    {
      const domEnv = createClassicMockDomEnv({ withContains: true });
      const { body, mkEl } = domEnv;

      const trigger = mkEl('button');
      trigger.setAttribute('data-testid', 'model-selector-trigger');
      trigger.textContent = 'Gemini Neon High';
      body.appendChild(trigger);

      let mode = 'loading';
      const loadingMenu = mkEl('div');
      loadingMenu.setAttribute('role', 'menu');
      const loadingPanel = mkEl('div');
      loadingPanel.setAttribute('data-testid', 'model-selector-panel');
      loadingMenu.appendChild(loadingPanel);
      const loadingBox = mkEl('div');
      loadingBox.setAttribute('data-testid', 'model-selector-loading');
      const refreshBtn = mkEl('button');
      refreshBtn.setAttribute('data-testid', 'model-selector-refresh');
      refreshBtn.textContent = 'Refresh';
      const backBtn = mkEl('button');
      backBtn.setAttribute('data-testid', 'model-selector-mode-back');
      backBtn.textContent = 'Back';
      const addCustomBtn = mkEl('button');
      addCustomBtn.setAttribute('role', 'menuitem');
      addCustomBtn.setAttribute('data-testid', 'model-selector-add-custom-model');
      addCustomBtn.textContent = 'Add Custom Model';
      const editCustomBtn = mkEl('button');
      editCustomBtn.setAttribute('data-testid', 'model-selector-edit-custom-model');
      editCustomBtn.textContent = 'Edit Custom Model';
      loadingBox.appendChild(refreshBtn);
      loadingPanel.appendChild(loadingBox);
      loadingPanel.appendChild(backBtn);
      loadingPanel.appendChild(addCustomBtn);
      loadingPanel.appendChild(editCustomBtn);

      const brokenPanel = mkEl('div');
      brokenPanel.setAttribute('data-testid', 'model-selector-panel');
      const brokenBtn = mkEl('button');
      brokenBtn.textContent = 'Broken Unknown';
      brokenPanel.appendChild(brokenBtn);

      const validMenu = mkEl('div');
      validMenu.setAttribute('role', 'menu');
      const validRow = mkEl('div');
      validRow.setAttribute('role', 'menuitem');
      validRow.setAttribute('data-testid', 'model-selector-effort-group-row');
      validRow.setAttribute('data-model-base', 'Gemini Neon');
      validRow.textContent = 'Gemini Neon High';
      validMenu.appendChild(validRow);

      trigger.addEventListener('click', () => {
        if (mode === 'loading') {
          if (!loadingMenu.parentElement) body.appendChild(loadingMenu);
        } else if (mode === 'broken') {
          if (!brokenPanel.parentElement) body.appendChild(brokenPanel);
        } else if (mode === 'valid') {
          if (!validMenu.parentElement) body.appendChild(validMenu);
        }
      });
      domEnv.doc.addEventListener('keydown', (ev) => {
        if (ev?.key === 'Escape') {
          loadingMenu.remove();
          brokenPanel.remove();
          validMenu.remove();
        }
      });

      const eng = bootEngine(domEnv, {
        enabled: true,
        modelReasoningStyle: 'constellation',
        widgetSlots: {
          'model-selector': 'official-ms-constellation-tree',
          'reasoning-control': 'official-rc-constellation',
        },
      });

      body.appendChild(loadingMenu);
      assert.equal(eng.findOpenMenus().length, 0, '仅含 refresh/back/custom-model 功能按钮的加载面板不得计为有效模型菜单');
      loadingMenu.remove();

      await eng.harvestNativeModelCatalog();
      await waitSilentClickUnlock();
      loadingMenu.remove();
      const pdAfterLoading = { type: 'pointerdown', button: 0 };
      trigger.dispatchEvent(pdAfterLoading);
      assert.equal(pdAfterLoading.defaultPrevented, true, '加载态不得误触发 nativeFallbackBypass');

      // 制造 1 次真实失败（failCount = 1），8.5s 恢复后通过 harvestNativeModelCatalog 成功采集清零 failCount
      mode = 'broken';
      await eng.applyEffortViaNativeMenu('low');
      await waitSilentClickUnlock();
      brokenPanel.remove();
      nowOffset += 8500;

      mode = 'valid';
      await eng.harvestNativeModelCatalog();
      await waitSilentClickUnlock();
      validMenu.remove();

      // 若 harvest 已调用 clearNativeFallbackBypass，则下次失败冷却仍为 8s（8.5s 后恢复），而非 16s
      mode = 'broken';
      await eng.applyEffortViaNativeMenu('low');
      await waitSilentClickUnlock();
      brokenPanel.remove();
      nowOffset += 8500;
      const pdAfterHarvestReset = { type: 'pointerdown', button: 0 };
      trigger.dispatchEvent(pdAfterHarvestReset);
      assert.equal(pdAfterHarvestReset.defaultPrevented, true, 'harvest 成功后必须清零连续失败计数');
      eng.unmount();
    }

    // 4) [2.2] 冷却/会话锁定期间保护底部推理胶囊 #gemineko-reasoning-pill-trigger：禁悬停/滚轮弹面板，点击直接可见唤起原生菜单
    {
      const domEnv = createClassicMockDomEnv({ withContains: true });
      const { body, mkEl } = domEnv;
      let nativeClicks = 0;

      const trigger = mkEl('button');
      trigger.setAttribute('data-testid', 'model-selector-trigger');
      trigger.textContent = 'Gemini Neon High';
      body.appendChild(trigger);

      const brokenPanel = mkEl('div');
      brokenPanel.setAttribute('data-testid', 'model-selector-panel');
      const brokenBtn = mkEl('button');
      brokenBtn.textContent = 'Broken Unknown';
      brokenPanel.appendChild(brokenBtn);
      trigger.addEventListener('click', () => {
        nativeClicks += 1;
        if (!brokenPanel.parentElement) body.appendChild(brokenPanel);
      });

      const eng = bootEngine(domEnv, {
        enabled: true,
        modelReasoningStyle: 'constellation',
        modelReasoningAlwaysOn: true,
        widgetSlots: {
          'model-selector': 'official-ms-constellation-tree',
          'reasoning-control': 'official-rc-constellation',
        },
      });
      eng.refresh();

      const pill = domEnv.doc.getElementById('gemineko-reasoning-pill-trigger');
      assert.ok(pill, '应挂载底部推理胶囊');

      // 连续 3 次失败进入会话锁定（即使开启了 alwaysOn 也应收起失灵面板）
      for (let i = 0; i < 3; i++) {
        await eng.applyEffortViaNativeMenu('low');
        await waitSilentClickUnlock();
        brokenPanel.remove();
        if (i === 0) nowOffset += 8500;
        if (i === 1) nowOffset += 16500;
      }

      const sliderPop = domEnv.doc.getElementById('gemineko-reasoning-slider-pop');
      assert.equal(Boolean(sliderPop && sliderPop.classList.contains('is-open')), false, '会话锁定后即使开启常驻也应收起自定义推理面板');

      pill.dispatchEvent({ type: 'mouseenter' });
      pill.dispatchEvent({ type: 'wheel', deltaY: -100 });
      assert.equal(Boolean(sliderPop && sliderPop.classList.contains('is-open')), false, '降级期间悬停或滚轮胶囊不得重新弹出推理面板');

      const clicksBeforePill = nativeClicks;
      pill.click();
      await waitSilentClickUnlock();
      assert.equal(nativeClicks, clicksBeforePill + 1, '降级期间点击推理胶囊应转发唤起可见原生菜单');
      assert.equal(domEnv.root.hasAttribute('data-gk-mr-silent-switch'), false, '转发唤起原生菜单时不得附带静默隐藏属性');
      eng.unmount();
    }
  } finally {
    Date.now = origNow;
  }
});
