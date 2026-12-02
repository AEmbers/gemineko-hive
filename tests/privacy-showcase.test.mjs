import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { buildHostThemeRuntimeSnippet } from '../src/cdp/host-theme-runtime.mjs';
import { buildThemeCssBaseSnippet } from '../src/cdp/theme/theme-css-base.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');

function readRepoFile(relPath) {
  return fs.readFileSync(path.join(REPO_ROOT, relPath), 'utf8');
}

function createFakeElement(tagName = 'div', opts = {}) {
  const attrs = new Map();
  const classes = new Set();
  const listeners = new Map();
  const children = [];
  const rect = opts.rect || { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 };

  const el = {
    nodeType: 1,
    tagName: String(tagName).toUpperCase(),
    id: opts.id || '',
    type: '',
    textContent: opts.textContent || '',
    innerHTML: '',
    style: {
      setProperty(k, v) { this[k] = v; },
      removeProperty(k) { delete this[k]; },
    },
    dataset: {},
    parentElement: null,
    children,
    isConnected: true,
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
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add(fn);
    },
    removeEventListener(type, fn) {
      listeners.get(type)?.delete(fn);
    },
    dispatchEvent(evt) {
      const set = listeners.get(evt?.type);
      if (set) {
        for (const fn of set) fn(evt);
      }
      return true;
    },
    appendChild(child) {
      child.parentElement = this;
      child.isConnected = true;
      if (!children.includes(child)) children.push(child);
      return child;
    },
    remove() {
      this.isConnected = false;
      if (this.parentElement) {
        const idx = this.parentElement.children.indexOf(this);
        if (idx >= 0) this.parentElement.children.splice(idx, 1);
      }
    },
    getBoundingClientRect() {
      return { ...rect };
    },
    matches(sel) {
      if (!sel) return false;
      if (sel.includes('[data-testid="settings-button"]') && attrs.get('data-testid') === 'settings-button') return true;
      if (sel.includes('[data-testid="new-conversation-button"]') && attrs.get('data-testid') === 'new-conversation-button') return true;
      if (sel.includes('[data-testid="automations-button"]') && attrs.get('data-testid') === 'automations-button') return true;
      if (sel.includes('[data-testid="section-header"]') && attrs.get('data-testid') === 'section-header') return true;
      if (sel.includes('aside.bg-sidebar') && this.tagName === 'ASIDE' && classes.has('bg-sidebar')) return true;
      if (this.id && sel.includes('#' + this.id)) return true;
      return false;
    },
    closest(sel) {
      let cur = this;
      while (cur) {
        if (cur.matches?.(sel)) return cur;
        cur = cur.parentElement;
      }
      return null;
    },
    contains(other) {
      let cur = other;
      while (cur) {
        if (cur === this) return true;
        cur = cur.parentElement;
      }
      return false;
    },
    querySelector(sel) {
      return this.querySelectorAll(sel)[0] || null;
    },
    querySelectorAll(sel) {
      const out = [];
      const visit = (node) => {
        for (const ch of node.children || []) {
          if (ch.matches?.(sel)) out.push(ch);
          visit(ch);
        }
      };
      visit(this);
      return out;
    },
  };
  if (opts.testid) el.setAttribute('data-testid', opts.testid);
  for (const c of opts.classes || []) el.classList.add(c);
  return el;
}

test('左下角脱敏眼睛按钮常驻可见且假工作区 CSS 满足浮层与动效红线', () => {
  const css = buildThemeCssBaseSnippet();
  const btnBlockMatch = css.match(/#\$\{PRIVACY_WS_BTN_ID\}\s*\{[\s\S]*?\}/);
  assert.ok(btnBlockMatch, '应定义 PRIVACY_WS_BTN_ID 按钮样式');
  assert.doesNotMatch(btnBlockMatch[0], /opacity:\s*0\s*;/, '脱敏眼睛按钮不得再设为 opacity: 0 隐身');
  assert.match(btnBlockMatch[0], /opacity:\s*0\.[789]/, '脱敏眼睛按钮应保持常驻可见透明度');

  assert.match(css, /#\$\{PRIVACY_WS_SHOWCASE_ID\}\s*\{[\s\S]*?z-index:\s*var\(--gk-z-drawer/, '假工作区浮层必须引用 --gk-z-drawer 语义层级');
  assert.match(css, /#\$\{PRIVACY_WS_SHOWCASE_ID\}\s*\{[\s\S]*?overscroll-behavior:\s*contain/, '假工作区浮层必须启用 overscroll-behavior: contain 防滚动穿透');
  assert.match(css, /#\$\{PRIVACY_WS_SHOWCASE_ID\}\s+\.gk-ps-group\.is-collapsed\s+\.gk-ps-collapse\s*\{[\s\S]*?grid-template-rows:\s*0fr/, '假工作区分组折叠应采用 CSS Grid Collapse');
  assert.match(css, /@media\s*\(prefers-reduced-motion:\s*reduce\)[\s\S]*?#\$\{PRIVACY_WS_SHOWCASE_ID\}/, '假工作区动效必须配套 prefers-reduced-motion 降级');
  assert.doesNotMatch(css, /transition:\s*all\b/, '禁止裸写 transition: all');
});

test('脱敏假工作区覆盖层已注册进全局自绘忽略选择器与文案入口', () => {
  const injector = readRepoFile('src/cdp/host-injector.mjs');
  const i18n = readRepoFile('src/cdp/host-i18n-runtime.mjs');
  const workshop = readRepoFile('src/theme/theme-workshop.js');

  assert.ok(injector.includes('#gemineko-privacy-ws-showcase'), 'host-injector 应跳过假工作区覆盖层');
  const i18nMatches = i18n.match(/#gemineko-privacy-ws-showcase/g) || [];
  assert.ok(i18nMatches.length >= 2, 'host-i18n-runtime 文本与属性跳过清单都应包含 #gemineko-privacy-ws-showcase');
  assert.match(workshop, /脱敏演示/, '主题工坊按钮文案应更新为脱敏演示');
  assert.doesNotMatch(workshop, /隐工作区/, '主题工坊不应残留旧的“隐工作区”文案');
});

test('脱敏按键点击后挂载侧边栏假工作区与假会话，支持语言联动与恢复清理', () => {
  const root = createFakeElement('html');
  const head = createFakeElement('head');
  const body = createFakeElement('body');
  const sidebar = createFakeElement('aside', {
    classes: ['bg-sidebar'],
    rect: { left: 0, top: 32, right: 260, bottom: 900, width: 260, height: 868 },
  });
  const newChatBtn = createFakeElement('button', {
    testid: 'new-conversation-button',
    textContent: '开启新喵聊',
    rect: { left: 10, top: 68, right: 250, bottom: 102, width: 240, height: 34 },
  });
  const autoBtn = createFakeElement('button', {
    testid: 'automations-button',
    textContent: '自动托管喵',
    rect: { left: 10, top: 108, right: 250, bottom: 140, width: 240, height: 32 },
  });
  const sectionHdr = createFakeElement('div', {
    testid: 'section-header',
    textContent: '猫窝项目',
    rect: { left: 10, top: 186, right: 250, bottom: 210, width: 240, height: 24 },
  });
  const settingsBtn = createFakeElement('button', {
    testid: 'settings-button',
    textContent: '猫窝设置',
    rect: { left: 10, top: 856, right: 250, bottom: 892, width: 240, height: 36 },
  });
  sidebar.appendChild(newChatBtn);
  sidebar.appendChild(autoBtn);
  sidebar.appendChild(sectionHdr);
  sidebar.appendChild(settingsBtn);
  body.appendChild(sidebar);
  root.appendChild(head);
  root.appendChild(body);

  const storage = new Map();
  const doc = {
    documentElement: root,
    head,
    body,
    hidden: false,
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

  const sandbox = {
    console,
    setTimeout,
    clearTimeout,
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
    localStorage: {
      getItem: (k) => (storage.has(k) ? storage.get(k) : null),
      setItem: (k, v) => storage.set(k, String(v)),
      removeItem: (k) => storage.delete(k),
    },
    sessionStorage: {
      getItem: () => null,
      setItem: () => {},
      removeItem: () => {},
    },
    MutationObserver: class {
      observe() {}
      disconnect() {}
    },
    fetch: () => Promise.resolve({ ok: true, json: () => Promise.resolve({}) }),
  };
  sandbox.window = {
    innerWidth: 1440,
    innerHeight: 900,
    addEventListener: () => {},
    removeEventListener: () => {},
    matchMedia: () => ({ matches: true, addEventListener: () => {}, removeEventListener: () => {} }),
    getComputedStyle: () => ({ backgroundColor: 'rgb(15, 23, 42)', color: 'rgb(226, 232, 240)' }),
  };

  const themeCode = buildHostThemeRuntimeSnippet() + '\ninitHostThemeSuite;';
  const initHostThemeSuite = vm.runInNewContext(themeCode, sandbox);
  const api = initHostThemeSuite({
    server: 'http://127.0.0.1:41999',
    token: 'test-token',
    dockId: 'gemineko-cdp-composer-dock',
    initialConfig: { enabled: true, preset: 'starry-nest', i18n: { mode: 'neko-zh' }, privacyHideWorkspaces: false },
    getActivity: () => ({ active: false, role: 'neon' }),
  });

  // 1. 默认态：脱敏眼睛按钮常驻显示，未开启假工作区
  const btn = doc.getElementById('gemineko-privacy-ws-toggle');
  assert.ok(btn, '应创建左下角脱敏眼睛按钮');
  assert.equal(btn.style.display, 'inline-flex', '脱敏按钮应默认可见');
  assert.equal(btn.getAttribute('aria-pressed'), 'false');
  assert.equal(btn.getAttribute('data-gk-privacy-state'), 'normal');
  assert.match(btn.innerHTML, /<svg[\s\S]*<circle/, '未脱敏态应显示睁眼 SVG 图标');
  assert.equal(doc.getElementById('gemineko-privacy-ws-showcase'), null, '未开启脱敏时不应挂载假工作区');

  // 2. 点击眼睛按钮开启脱敏模式：应挂载假工作区与假会话并精准贴合侧栏工作区
  btn.dispatchEvent({ type: 'click', preventDefault() {}, stopPropagation() {} });
  assert.equal(root.getAttribute('data-gk-privacy-workspaces'), '1');
  assert.equal(btn.getAttribute('aria-pressed'), 'true');
  assert.equal(btn.getAttribute('data-gk-privacy-state'), 'masked');
  assert.equal(btn.classList.contains('is-active'), true);
  assert.match(btn.innerHTML, /<line/, '脱敏中应切换为斜杠遮眼 SVG 图标');

  const showcase = doc.getElementById('gemineko-privacy-ws-showcase');
  assert.ok(showcase, '开启脱敏后应创建假工作区浮层');
  assert.equal(showcase.style.display, 'flex');
  assert.equal(showcase.classList.contains('is-visible'), true);
  assert.equal(showcase.style.left, '0px');
  assert.equal(showcase.style.width, '260px');
  assert.equal(showcase.style.top, '186px');
  assert.equal(showcase.style.height, '666px');
  assert.match(showcase.innerHTML, /猫窝项目/);
  assert.match(showcase.innerHTML, /gemineko-studio/);
  assert.match(showcase.innerHTML, /starlight-canvas/);
  assert.match(showcase.innerHTML, /星穹极光主题调色与微光层/);

  // 3. 切换为英文模式：假工作区自动刷新为英文演示内容
  api.applyConfig({ ...api.getConfig(), i18n: { mode: 'off' } });
  assert.equal(showcase.getAttribute('data-gk-ps-lang'), 'en');
  assert.match(showcase.innerHTML, /Workspaces/);
  assert.match(showcase.innerHTML, /Aurora Palette &amp; Glass Layers/);

  // 4. 再次点击按钮关闭脱敏：隐藏假工作区并恢复真实列表状态
  btn.dispatchEvent({ type: 'click', preventDefault() {}, stopPropagation() {} });
  assert.equal(root.getAttribute('data-gk-privacy-workspaces'), '0');
  assert.equal(btn.getAttribute('aria-pressed'), 'false');
  assert.equal(btn.classList.contains('is-active'), false);
  assert.equal(showcase.style.display, 'none');

  // 5. 卸载后完全清理 DOM
  api.unmount();
  assert.equal(doc.getElementById('gemineko-privacy-ws-toggle'), null);
  assert.equal(doc.getElementById('gemineko-privacy-ws-showcase'), null);
});
