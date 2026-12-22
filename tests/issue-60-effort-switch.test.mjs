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
      insertAdjacentElement(_pos, child) {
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
        return el._rect || { left: 100, top: 100, right: 360, bottom: 380, width: 260, height: 280 };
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
        if (typeof eventObj.stopPropagation !== 'function') eventObj.stopPropagation = () => {};
        if (typeof eventObj.stopImmediatePropagation !== 'function') eventObj.stopImmediatePropagation = () => {};
        const fns = listeners.get(eventObj.type) || [];
        for (const fn of [...fns]) fn(eventObj);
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

function bootEngine(domEnv, initialConfig) {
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
