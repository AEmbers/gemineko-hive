import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
import {
  buildHostModelReasoningRuntimeSnippet,
  computeModelSelectorLayout,
} from '../src/cdp/host-model-reasoning-runtime.mjs';

function extractCssBlock(snippet, selectorFragment) {
  const idx = snippet.indexOf(selectorFragment);
  assert.notEqual(idx, -1, `missing CSS block for ${selectorFragment}`);
  const openBrace = snippet.indexOf('{', idx);
  assert.notEqual(openBrace, -1, `missing opening brace for ${selectorFragment}`);
  const closeBrace = snippet.indexOf('}', openBrace);
  assert.notEqual(closeBrace, -1, `missing closing brace for ${selectorFragment}`);
  return snippet.slice(openBrace + 1, closeBrace);
}

test('Issue #59: character-roster .gk-ms-stage-card 固定高度与控件区限高滚动约束（CSS 不变量）', () => {
  const snippet = buildHostModelReasoningRuntimeSnippet();
  assert.doesNotThrow(() => new vm.Script(snippet));

  const stageCardCss = extractCssBlock(snippet, '.gk-ms-stage-card {');
  assert.match(stageCardCss, /box-sizing:\s*border-box\s*!important/);
  assert.match(stageCardCss, /height:\s*348px\s*!important/);
  assert.match(stageCardCss, /min-height:\s*348px\s*!important/);
  assert.match(stageCardCss, /max-height:\s*348px\s*!important/);
  assert.match(stageCardCss, /overflow:\s*hidden\s*!important/);

  const stageBodyCss = extractCssBlock(snippet, '.gk-ms-stage-body {');
  assert.match(stageBodyCss, /min-height:\s*0\s*!important/);
  assert.match(stageBodyCss, /overflow:\s*hidden\s*!important/);

  const stageTaglineCss = extractCssBlock(snippet, '.gk-ms-stage-tagline {');
  assert.match(stageTaglineCss, /max-height:\s*\d+px\s*!important/);
  assert.match(stageTaglineCss, /overflow-y:\s*auto\s*!important/);
  assert.match(stageTaglineCss, /overscroll-behavior:\s*contain\s*!important/);

  const stageControlsCss = extractCssBlock(snippet, '.gk-ms-stage-controls {');
  assert.match(stageControlsCss, /max-height:\s*\d+px\s*!important/);
  assert.match(stageControlsCss, /overflow-y:\s*auto\s*!important/);
  assert.match(stageControlsCss, /overscroll-behavior:\s*contain\s*!important/);

  const rosterGridCss = extractCssBlock(snippet, '.gk-ms-roster-grid {');
  assert.match(rosterGridCss, /align-items:\s*stretch\s*!important/);

  assert.doesNotMatch(snippet, /transition\s*:\s*all\b/i, '禁止引入 transition: all');
  assert.match(snippet, /@media \(prefers-reduced-motion: reduce\)/, '必须保留减弱动态降级');
});

test('Issue #59: 悬停切换双 Orchestrator / 4档 Helium / 固定模型仅原地刷新左卡，列表与定位坐标零跳变', () => {
  const snippet = buildHostModelReasoningRuntimeSnippet();
  const byId = new Map();

  const createStubNode = (tag) => {
    const attrs = new Map();
    const classes = new Set();
    const listeners = new Map();
    let html = '';
    const styleStore = new Map();
    const styleProxy = {
      setProperty(k, v) {
        styleStore.set(k, v);
      },
      getPropertyValue(k) {
        return styleStore.get(k) || '';
      },
      get left() {
        return styleStore.get('left') || '';
      },
      set left(v) {
        styleStore.set('left', String(v));
      },
      get bottom() {
        return styleStore.get('bottom') || '';
      },
      set bottom(v) {
        styleStore.set('bottom', String(v));
      },
      get display() {
        return styleStore.get('display') || '';
      },
      set display(v) {
        styleStore.set('display', String(v));
      },
    };
    const el = {
      tagName: String(tag || 'div').toUpperCase(),
      nodeType: 1,
      children: [],
      childNodes: [],
      dataset: {},
      style: styleProxy,
      scrollTop: 0,
      offsetWidth: 556,
      offsetHeight: 404,
      parentElement: null,
      textContent: '',
      get id() {
        return attrs.get('id') || '';
      },
      set id(v) {
        if (attrs.get('id')) byId.delete(attrs.get('id'));
        attrs.set('id', String(v));
        byId.set(String(v), el);
      },
      get innerHTML() {
        return html;
      },
      set innerHTML(v) {
        html = String(v);
      },
      setAttribute(k, v) {
        attrs.set(k, String(v));
        if (k === 'id') byId.set(String(v), el);
      },
      getAttribute(k) {
        return attrs.has(k) ? attrs.get(k) : null;
      },
      hasAttribute(k) {
        return attrs.has(k);
      },
      removeAttribute(k) {
        attrs.delete(k);
      },
      classList: {
        add(c) { classes.add(c); },
        remove(c) { classes.delete(c); },
        contains(c) { return classes.has(c); },
      },
      appendChild(c) {
        c.parentElement = el;
        el.children.push(c);
        el.childNodes.push(c);
        return c;
      },
      insertAdjacentElement(_pos, c) {
        c.parentElement = el.parentElement || el;
        return c;
      },
      remove() {},
      addEventListener(type, fn) {
        if (!listeners.has(type)) listeners.set(type, []);
        listeners.get(type).push(fn);
      },
      removeEventListener() {},
      dispatch(type, ev) {
        for (const fn of listeners.get(type) || []) fn(ev);
      },
      closest() { return null; },
      querySelector(sel) {
        if (sel === '.gk-ms-stage-card') return stageCardProxy;
        if (sel === '.gk-ms-roster-list') return rosterListSentinel;
        if (sel === '.gk-ms-glass') return glassProxy;
        return null;
      },
      querySelectorAll() {
        return [];
      },
      getBoundingClientRect() {
        return { left: 420, top: 740, right: 620, bottom: 770, width: 200, height: 30 };
      },
    };
    return el;
  };

  let stageHtml = '';
  let stageSets = 0;
  let rosterRebuilds = 0;
  const stageStyleStore = new Map();
  const stageCardProxy = {
    style: {
      setProperty(k, v) { stageStyleStore.set(k, v); },
      getPropertyValue(k) { return stageStyleStore.get(k) || ''; },
    },
    get innerHTML() { return stageHtml; },
    set innerHTML(v) {
      stageHtml = String(v);
      stageSets += 1;
    },
    querySelectorAll() { return []; },
  };
  const glassProxy = {
    style: { setProperty() {} },
  };
  const rosterListSentinel = {
    scrollTop: 48,
    nodeType: 1,
  };

  const mockRoot = createStubNode('html');
  mockRoot.setAttribute('data-gk-scheme', 'dark');
  const mockTrigger = createStubNode('button');
  mockTrigger.textContent = 'Gemini Neon High';
  createStubNode('div').appendChild(mockTrigger);

  const mockDoc = {
    documentElement: mockRoot,
    head: createStubNode('head'),
    body: createStubNode('body'),
    createElement: createStubNode,
    getElementById: (id) => byId.get(id) || null,
    querySelector: (sel) => (sel === '[data-testid="model-selector-trigger"]' ? mockTrigger : null),
    querySelectorAll: () => [],
    addEventListener() {},
    removeEventListener() {},
  };

  const rafQ = [];
  const initFn = new Function(
    'window',
    'document',
    'navigator',
    'localStorage',
    'requestAnimationFrame',
    'cancelAnimationFrame',
    `${snippet}\nreturn initHostModelReasoningEngine;`,
  );
  const eng = initFn(
    { innerWidth: 1280, innerHeight: 800, addEventListener() {}, removeEventListener() {} },
    mockDoc,
    { language: 'zh-CN' },
    { getItem: () => null, setItem: () => {} },
    (fn) => { rafQ.push(fn); return rafQ.length; },
    () => {},
  )({
    server: 'http://127.0.0.1:19876',
    token: 't',
    initialConfig: {
      enabled: true,
      modelReasoningStyle: 'constellation',
      widgetSlots: { 'model-selector': 'official-ms-character-roster' },
    },
  });
  while (rafQ.length > 0) rafQ.shift()();

  eng.openModelSelector(true);
  const pop = byId.get('gemineko-model-selector-pop');
  assert.ok(pop, '必须创建模型选择器浮层');

  // 劫持 pop.innerHTML setter，确认后续 mouseover/mouseleave 绝不会整棵重建浮层
  const origInnerDesc = Object.getOwnPropertyDescriptor(pop, 'innerHTML');
  Object.defineProperty(pop, 'innerHTML', {
    get: () => origInnerDesc.get.call(pop),
    set: (v) => {
      rosterRebuilds += 1;
      origInnerDesc.set.call(pop, v);
    },
  });

  // 验证首次渲染已包含新的限高结构类
  assert.match(pop.innerHTML, /class="gk-ms-stage-header"/);
  assert.match(pop.innerHTML, /class="gk-ms-stage-body"/);
  assert.match(pop.innerHTML, /class="gk-ms-stage-info"/);
  assert.match(pop.innerHTML, /class="gk-ms-stage-controls"/);

  const initialLeft = pop.style.left;
  const initialBottom = pop.style.bottom;
  assert.ok(initialLeft && initialBottom, '打开浮层后应已完成定位');

  const hoverKeys = [
    'orchestrator-0',
    'gemini-neon',
    'orchestrator-1',
    'gemini-helium',
    'gpt-oss-120b-medium-',
    'orchestrator-0',
  ];
  for (const key of hoverKeys) {
    const fakeRow = {
      getAttribute: (name) => (name === 'data-ms-key' ? key : null),
      closest: (sel) => (sel === '[data-ms-key]' ? fakeRow : null),
    };
    pop.dispatch('mouseover', { target: fakeRow });
    assert.equal(pop.style.left, initialLeft, `悬停 ${key} 不得修改 left`);
    assert.equal(pop.style.bottom, initialBottom, `悬停 ${key} 不得修改 bottom`);
    assert.equal(rosterRebuilds, 0, `悬停 ${key} 不得整棵重建 .gk-ms-roster-list`);
    assert.equal(rosterListSentinel.scrollTop, 48, `悬停 ${key} 不得重置滚动位置`);
    assert.match(stageHtml, /class="gk-ms-stage-controls"/, `悬停 ${key} 后左卡控件区必须保留限高容器`);
    if (key.startsWith('orchestrator')) {
      assert.match(stageHtml, /data-ms-pick-planner=/, `悬停 ${key} 应渲染规划模型胶囊`);
      assert.match(stageHtml, /data-ms-open-usage="1"/, `悬停 ${key} 应渲染执行模型设置按钮`);
    } else if (key === 'gemini-helium' || key === 'gemini-neon') {
      assert.match(stageHtml, /data-ms-pick-eff="xhigh"/, `悬停 ${key} 应包含极高档位胶囊`);
    }
  }

  assert.equal(stageSets, hoverKeys.length, '每次悬停切换不同模型应仅原地更新左卡一次');

  // 鼠标移出还原选中模型，同样不重建列表也不改坐标
  pop.dispatch('mouseleave', {});
  assert.equal(rosterRebuilds, 0);
  assert.equal(pop.style.bottom, initialBottom);

  // 布局函数不变量：当 popH 固定（不再随左卡膨胀）时，计算出的 bottom 与 left 严格恒定
  const layoutA = computeModelSelectorLayout({
    vw: 1280,
    vh: 800,
    popW: 556,
    popH: 404,
    compRect: { left: 20, top: 734, right: 660, bottom: 780 },
    triggerRect: { left: 32, top: 746, right: 190, bottom: 770 },
  });
  const layoutB = computeModelSelectorLayout({
    vw: 1280,
    vh: 800,
    popW: 556,
    popH: 404,
    compRect: { left: 20, top: 734, right: 660, bottom: 780 },
    triggerRect: { left: 32, top: 746, right: 190, bottom: 770 },
  });
  assert.deepEqual(layoutA, layoutB);

  eng.unmount();
});
