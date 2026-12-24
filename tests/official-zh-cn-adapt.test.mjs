import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';

import {
  HOST_I18N_EXACT_NEKO,
  HOST_I18N_EXACT_ZH,
  HOST_I18N_ZH_TO_NEKO,
  buildHostI18nRuntimeSnippet,
  translateHostText,
} from '../src/cdp/host-i18n-runtime.mjs';
import {
  buildHostModelReasoningRuntimeSnippet,
  classifyEffortLevel,
  classifyModelFamily,
  classifyModelStatusTag,
  matchNativeModelRow,
  parseModelTriggerInfo,
} from '../src/cdp/host-model-reasoning-runtime.mjs';
import { parseHostSelectedModel } from '../src/cdp/host-injector.mjs';
import { buildHostThemeRuntimeSnippet } from '../src/cdp/host-theme-runtime.mjs';
import { buildHostVoiceRuntimeSnippet } from '../src/cdp/host-voice-runtime.mjs';
import { parseQuotaPanelSnapshot, parseQuotaResetDurationMs } from '../src/theme/quota-context-monitor.mjs';

test('官方简体中文适配：各 CDP 运行时片段语法编译无误', () => {
  for (const snippet of [
    buildHostI18nRuntimeSnippet(),
    buildHostModelReasoningRuntimeSnippet(),
    buildHostVoiceRuntimeSnippet(),
    buildHostThemeRuntimeSnippet(),
  ]) {
    assert.doesNotThrow(() => new vm.Script(snippet));
  }
});

test('官方简体中文 -> 哈基米语（neko-zh）词条、动态模板、zh 模式隔离与零循环不变量', () => {
  // 1. Antigravity 官方简体中文设置左侧栏（实机截图词条）
  const settingsNavCases = [
    ['偏好设置', '猫窝偏好'],
    ['常规', '通用猫窝'],
    ['外观', '猫窝颜值'],
    ['语音', '喵声语音'],
    ['键盘快捷键', '猫爪快捷键'],
    ['通知', '猫铃铛通知'],
    ['归档管理', '猫箱归档管理'],
    ['智能体', '哈基米智能体'],
    ['模型', '模型与推理'],
    ['用量', '猫粮用量'],
    ['权限', '猫爪权限'],
    ['浏览器', '冲浪浏览器'],
    ['系统', '猫窝系统'],
    ['运行环境', '猫窝运行环境'],
    ['项目', '猫窝项目'],
  ];
  for (const [officialZh, expectedNeko] of settingsNavCases) {
    assert.equal(translateHostText(officialZh, 'neko-zh'), expectedNeko, `settings nav ${officialZh}`);
    assert.equal(translateHostText(officialZh, 'zh'), null, `zh mode should preserve official ${officialZh}`);
  }

  // 2. 外观设置页实机词条
  const appearanceCases = [
    ['对话步骤', '打工步骤展开度'],
    ['默认', '默认喵'],
    ['详细', '超详细喵'],
    ['语言', '猫窝语言'],
    ['系统默认设置', '跟随系统喵'],
    ['主题', '毛色主题'],
    ['对比度', '晶面对比度'],
    ['字体', '猫窝字体'],
    ['字体大小', '字号大小'],
    ['季节性点缀', '节日小挂饰'],
  ];
  for (const [officialZh, expectedNeko] of appearanceCases) {
    assert.equal(translateHostText(officialZh, 'neko-zh'), expectedNeko, `appearance ${officialZh}`);
  }

  // 3. 混合中英与动态官中句式
  assert.equal(translateHostText('MCP 服务器', 'neko-zh'), 'MCP 工具箱');
  assert.equal(translateHostText('正在使用您的 Gemini API 密钥', 'neko-zh'), '正在使用自带 Gemini API Key 喂猫喵');
  assert.equal(translateHostText('管理 API 密钥', 'neko-zh'), '管理猫粮 API Key');
  assert.equal(translateHostText('编排器 Gemini 4 Neon High', 'neko-zh'), '总管编排喵 Gemini 4 Neon High');
  assert.equal(translateHostText('已工作 6 分钟', 'neko-zh'), '猫猫打工 6 分钟');
  assert.equal(translateHostText('已思考 12 秒', 'neko-zh'), '转猫脑 12 秒');
  assert.equal(translateHostText('已探索 5 个文件', 'neko-zh'), '翻看了 5 个文件喵');
  assert.equal(translateHostText('3 个文件已变更', 'neko-zh'), '啃了 3 个文件');
  assert.equal(translateHostText('剩余 85%', 'neko-zh'), '还剩 85% 猫粮');
  assert.equal(translateHostText('85% 剩余', 'neko-zh'), '还剩 85% 猫粮');
  assert.equal(translateHostText('2 小时后重置', 'neko-zh'), '2 小时 后补满猫粮喵');
  assert.equal(translateHostText('14 分钟前', 'neko-zh'), '14 分钟前喵');
  assert.equal(translateHostText('欢迎回来，qilin。我们从哪里继续？', 'neko-zh'), '欢迎回窝，qilin 喵！');
  assert.equal(
    translateHostText('欢迎回来，qilin。我们从哪里继续？', 'neko-zh', { privacyMask: true }),
    '欢迎回窝，喵主！',
  );
  assert.equal(translateHostText('Antigravity', 'neko-zh'), null);

  // 4. 零二次替换 / 零环路不变量：任何翻译输出再次喂入 translateHostText(..., 'neko-zh') 必须返回 null
  const nekoValues = new Set(Object.values(HOST_I18N_EXACT_NEKO));
  for (const zhKey of Object.keys(HOST_I18N_ZH_TO_NEKO)) {
    assert.equal(nekoValues.has(zhKey), false, `ZH_TO_NEKO key "${zhKey}" must not collide with any neko-zh target`);
  }
  const allSamples = [
    ...Object.keys(HOST_I18N_EXACT_ZH),
    ...Object.keys(HOST_I18N_EXACT_NEKO),
    ...Object.keys(HOST_I18N_ZH_TO_NEKO),
    '编排器 Gemini 4 Neon High',
    '已工作 6 分钟',
    '已探索 5 个文件',
    '3 个文件已变更',
    '剩余 85%',
    '14 分钟前',
    '欢迎回来，qilin！',
  ];
  for (const sample of allSamples) {
    const once = translateHostText(sample, 'neko-zh');
    if (once !== null) {
      assert.equal(
        translateHostText(once, 'neko-zh'),
        null,
        `idempotency violated for "${sample}" -> "${once}" -> "${translateHostText(once, 'neko-zh')}"`,
      );
    }
  }
});

test('host-i18n-runtime 官方简体中文 DOM 注入、auto 模式识别、用户项目/对话名隔离与 off 无损还原', () => {
  const snippet = buildHostI18nRuntimeSnippet();

  class MockText {
    constructor(val = '') {
      this.nodeType = 3;
      this.nodeValue = String(val);
      this.parentNode = null;
      this.parentElement = null;
      this.nextSibling = null;
      this.isConnected = false;
    }
  }

  class MockElement {
    constructor(tagName, attrs = {}) {
      this.nodeType = 1;
      this.tagName = String(tagName || 'DIV').toUpperCase();
      this.attributes = new Map(Object.entries(attrs).map(([k, v]) => [k, String(v)]));
      this.children = [];
      this.parentNode = null;
      this.parentElement = null;
      this.nextSibling = null;
      this.isConnected = false;
      this.shadowRoot = null;
    }

    _syncSiblings() {
      for (let i = 0; i < this.children.length; i += 1) {
        this.children[i].nextSibling = this.children[i + 1] || null;
      }
    }

    _setConnected(flag) {
      this.isConnected = flag;
      for (const ch of this.children) {
        if (ch.nodeType === 1) ch._setConnected(flag);
        else ch.isConnected = flag;
      }
    }

    appendChild(child) {
      child.parentNode = this;
      child.parentElement = this;
      if (child._setConnected) child._setConnected(this.isConnected);
      else child.isConnected = this.isConnected;
      this.children.push(child);
      this._syncSiblings();
      return child;
    }

    get textContent() {
      return this.children
        .map((c) => (c.nodeType === 3 ? c.nodeValue : c.textContent))
        .join('');
    }

    getAttribute(k) {
      return this.attributes.has(k) ? this.attributes.get(k) : null;
    }

    setAttribute(k, v) {
      this.attributes.set(k, String(v));
    }

    hasAttribute(k) {
      return this.attributes.has(k);
    }

    matches(selectorList) {
      for (const raw of String(selectorList).split(',')) {
        const s = raw.trim();
        if (!s) continue;
        if (s.startsWith('#')) {
          if (this.getAttribute('id') === s.slice(1)) return true;
        } else if (s.startsWith('.')) {
          const cls = (this.getAttribute('class') || '').split(/\s+/);
          if (cls.includes(s.slice(1))) return true;
        } else {
          const attrMatch = /^\[([^=\]]+)(?:="([^"]*)")?\]$/.exec(s);
          if (attrMatch) {
            const [, attrName, attrVal] = attrMatch;
            const cur = this.getAttribute(attrName);
            if (cur != null && (attrVal === undefined || cur === attrVal)) return true;
          } else if (this.tagName === s.toUpperCase()) {
            return true;
          }
        }
      }
      return false;
    }

    closest(selectorList) {
      let cur = this;
      while (cur && cur.nodeType === 1) {
        if (cur.matches(selectorList)) return cur;
        cur = cur.parentElement;
      }
      return null;
    }

    querySelector(sel) {
      return this.querySelectorAll(sel)[0] || null;
    }

    querySelectorAll(selectorList) {
      const out = [];
      const walk = (el) => {
        for (const ch of el.children) {
          if (ch.nodeType === 1) {
            if (ch.matches(selectorList)) out.push(ch);
            walk(ch);
          }
        }
      };
      walk(this);
      return out;
    }
  }

  class MockMutationObserver {
    constructor(cb) { this.cb = cb; }
    observe() {}
    disconnect() {}
    takeRecords() { return []; }
  }

  const makeMockEnv = (navLang) => {
    const rootDoc = new MockElement('HTML');
    rootDoc.isConnected = true;
    const body = new MockElement('BODY');
    rootDoc.appendChild(body);
    const mockWin = { addEventListener() {}, removeEventListener() {} };
    const mockDoc = {
      documentElement: rootDoc,
      body,
      hidden: false,
      addEventListener() {},
      removeEventListener() {},
      querySelector(sel) { return rootDoc.querySelector(sel); },
      querySelectorAll(sel) { return rootDoc.querySelectorAll(sel); },
      createTreeWalker(rootEl, _whatToShow, filter) {
        const accepted = [];
        const visit = (node) => {
          for (const ch of node.children) {
            const d = filter?.acceptNode ? filter.acceptNode(ch) : 1;
            if (d === 2) continue;
            if (d === 1) accepted.push(ch);
            if (ch.nodeType === 1) visit(ch);
          }
        };
        if (rootEl?.children) visit(rootEl);
        let idx = -1;
        return { nextNode: () => (++idx < accepted.length ? accepted[idx] : null) };
      },
    };
    const factory = new Function(
      'window', 'document', 'navigator', 'NodeFilter', 'MutationObserver',
      `${snippet}\nreturn initHostI18nEngine;`,
    );
    const initEngine = factory(
      mockWin,
      mockDoc,
      { language: navLang, languages: [navLang] },
      { SHOW_ELEMENT: 1, SHOW_TEXT: 4, FILTER_ACCEPT: 1, FILTER_REJECT: 2, FILTER_SKIP: 3 },
      MockMutationObserver,
    );
    return { rootDoc, body, initEngine };
  };

  // A. 英文系统 (en-US) + 官方英文界面 -> auto 模式保持 off 零开销
  {
    const { body, initEngine } = makeMockEnv('en-US');
    const setBtn = new MockElement('BUTTON', { 'data-testid': 'settings-button' });
    const setTxt = new MockText('Settings');
    setBtn.appendChild(setTxt);
    body.appendChild(setBtn);

    const engine = initEngine({ enabled: true, i18n: { mode: 'auto', autoChineseStyle: 'neko-zh' } });
    assert.equal(engine.resolveEffectiveStyle(), 'off');
    assert.equal(setTxt.nodeValue, 'Settings');
    engine.unmount();
  }

  // B. 英文系统 (en-US) + 宿主切换为官方简体中文 -> auto 自动开启 neko-zh，且严格隔离项目名/对话名/代码块/用户输入
  {
    const { body, initEngine } = makeMockEnv('en-US');
    const setBtn = new MockElement('BUTTON', { 'data-testid': 'settings-button' });
    const setTxt = new MockText('设置');
    setBtn.appendChild(setTxt);
    body.appendChild(setBtn);

    const navAppearance = new MockElement('BUTTON');
    const navAppearanceTxt = new MockText('外观');
    navAppearance.appendChild(navAppearanceTxt);
    body.appendChild(navAppearance);

    const navArchive = new MockElement('BUTTON');
    const navArchiveTxt = new MockText('归档管理');
    navArchive.appendChild(navArchiveTxt);
    body.appendChild(navArchive);

    const splitWrap = new MockElement('DIV', { 'data-testid': 'worked-for-collapsible' });
    const splitPrefix = new MockText('已工作');
    const splitDur = new MockText('6 分钟');
    splitWrap.appendChild(splitPrefix);
    splitWrap.appendChild(splitDur);
    body.appendChild(splitWrap);

    // 用户项目文件夹刚好叫“模型” -> 必须保持原样
    const projHdr = new MockElement('DIV', { 'data-testid': 'project-header' });
    const projNameSpan = new MockElement('SPAN');
    const projNameTxt = new MockText('模型');
    projNameSpan.appendChild(projNameTxt);
    projHdr.appendChild(projNameSpan);
    body.appendChild(projHdr);

    // 对话行：标题叫“权限”必须保持原样，但时间戳“14 分钟前”和按钮 aria-label“置顶对话”必须翻译
    const convRow = new MockElement('DIV', { 'data-testid': 'conversation-row-sidebar' });
    const convTitle = new MockElement('SPAN');
    const convTitleTxt = new MockText('权限');
    convTitle.appendChild(convTitleTxt);
    const convTime = new MockElement('SPAN');
    const convTimeTxt = new MockText('14 分钟前');
    convTime.appendChild(convTimeTxt);
    const pinBtn = new MockElement('BUTTON', { 'aria-label': '置顶对话' });
    convRow.appendChild(convTitle);
    convRow.appendChild(convTime);
    convRow.appendChild(pinBtn);
    body.appendChild(convRow);

    // 代码块和用户消息气泡必须保持原样
    const pre = new MockElement('PRE');
    const preTxt = new MockText('外观');
    pre.appendChild(preTxt);
    body.appendChild(pre);

    const userBubble = new MockElement('DIV', { 'data-testid': 'user-message-bubble' });
    const userTxt = new MockText('常规');
    userBubble.appendChild(userTxt);
    body.appendChild(userBubble);

    const engine = initEngine({ enabled: true, i18n: { mode: 'auto', autoChineseStyle: 'neko-zh' } });
    assert.equal(engine.resolveEffectiveStyle(), 'neko-zh');
    assert.equal(setTxt.nodeValue, '猫窝设置');
    assert.equal(navAppearanceTxt.nodeValue, '猫窝颜值');
    assert.equal(navArchiveTxt.nodeValue, '猫箱归档管理');
    assert.equal(splitPrefix.nodeValue, '猫猫打工');
    assert.equal(projNameTxt.nodeValue, '模型');
    assert.equal(convTitleTxt.nodeValue, '权限');
    assert.equal(convTimeTxt.nodeValue, '14 分钟前喵');
    assert.equal(pinBtn.getAttribute('aria-label'), '钉在窝顶喵');
    assert.equal(preTxt.nodeValue, '外观');
    assert.equal(userTxt.nodeValue, '常规');

    // 切回 off 必须无损还原官方简体中文原串
    engine.applyConfig({ enabled: true, i18n: { mode: 'off' } });
    assert.equal(setTxt.nodeValue, '设置');
    assert.equal(navAppearanceTxt.nodeValue, '外观');
    assert.equal(navArchiveTxt.nodeValue, '归档管理');
    assert.equal(splitPrefix.nodeValue, '已工作');
    assert.equal(convTimeTxt.nodeValue, '14 分钟前');
    assert.equal(pinBtn.getAttribute('aria-label'), '置顶对话');

    engine.unmount();
  }
});

test('模型/推理档位/宿主选择与配额快照在官方简体中文标签下的命中验证', () => {
  // 1. 官中模型家族、档位、状态标签
  assert.equal(classifyModelFamily('编排器 (Neon)'), 'orchestrator');
  assert.equal(classifyModelFamily('协调器'), 'orchestrator');
  assert.equal(classifyEffortLevel('（极高）'), 'xhigh');
  assert.equal(classifyEffortLevel('Gemini Neon (高)'), 'high');
  assert.equal(classifyEffortLevel('中等', true), 'medium');
  assert.equal(classifyEffortLevel('最低', true), 'minimal');
  assert.equal(classifyModelStatusTag('即将移除'), 'leaving');
  assert.equal(classifyModelStatusTag('新增'), 'new');
  assert.equal(classifyModelStatusTag('注意'), 'notice');

  const trig = parseModelTriggerInfo('规划模式 · Gemini 4 Neon (高) 即将移除');
  assert.equal(trig.family, 'neon');
  assert.equal(trig.modelBaseName, 'Gemini 4 Neon');
  assert.equal(trig.effort, 'high');
  assert.equal(trig.locked, true);

  const orchRow = { dataModelBase: '编排器 (Carbon)', text: '编排器 (Carbon)' };
  const neonRow = { dataModelBase: 'Gemini Neon', text: 'Gemini Neon' };
  assert.equal(
    matchNativeModelRow([neonRow, orchRow], {
      baseName: 'Orchestrator (Carbon)',
      rawName: '编排器 (Carbon)',
      family: 'orchestrator',
      isOrchestrator: true,
    }),
    orchRow,
  );

  // 2. host-injector 顶栏/底栏选中模型识别
  assert.deepEqual(parseHostSelectedModel('编排器 Gemini 4 Neon (高)'), {
    role: 'neon',
    model: 'Gemini 4 Neon (高)',
    isOrchestrator: true,
  });
  assert.deepEqual(parseHostSelectedModel('快速模式 Gemini Helium (极高)'), {
    role: 'helium',
    model: 'Gemini Helium (极高)',
    isOrchestrator: false,
  });

  // 3. 官方简体中文配额与用量快照解析 + 倒计时边界防误判
  assert.equal(parseQuotaResetDurationMs('将在 2 小时 30 分钟后重置'), 9_000_000);
  assert.equal(parseQuotaResetDurationMs('5 小时限额 剩余 80%'), 0);

  const snap = parseQuotaPanelSnapshot(
    [
      '模型与用量',
      '您的方案：Google AI Ultra (20x)',
      '可用 AI 积分：1,200',
      'Gemini 模型',
      '5 小时限额',
      '剩余 80%',
      '将在 2 小时后重置',
      '每周限额',
      '95% 剩余',
      'Claude 和 GPT 模型',
      '剩余 100%',
    ].join('\n'),
    1_760_000_000_000,
  );
  assert.ok(snap, '必须解析官方简体中文配额页面');
  assert.equal(snap.planTier, 'ultra-20x');
  assert.equal(snap.aiCredits, 1200);
  assert.equal(snap.groups.gemini.fiveHourRemainingPct, 80);
  assert.equal(snap.groups.gemini.weeklyRemainingPct, 95);
  assert.equal(snap.groups.gemini.effectiveRemainingPct, 80);
  assert.ok(snap.groups.gemini.resetAtMs > 1_760_000_000_000, '重置倒计时应正确解析');
  assert.equal(snap.groups.claude_gpt.effectiveRemainingPct, 100);
});

test('主题 DOM 同步、遥测设置弹窗捕获与宿主注入器官方简体中文选择器校验', () => {
  const themeSnippet = buildHostThemeRuntimeSnippet();
  assert.match(themeSnippet, /偏好设置/);
  assert.match(themeSnippet, /新建对话/);
  assert.match(themeSnippet, /审查变更/);
  assert.match(themeSnippet, /支线提问/);

  const mrSnippet = buildHostModelReasoningRuntimeSnippet();
  assert.match(mrSnippet, /选择模型/);
  assert.match(mrSnippet, /查看用量/);
  assert.match(mrSnippet, /管理\.\*api\\?s\*密钥/i);
});

