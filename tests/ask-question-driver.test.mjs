/**
 * @file Issue #43：桌面直连 ask_question 专用应答通道单元测试与属性测试（确定性种子 PRNG）
 * 覆盖：
 * 1. DOM 驱动器：单选/多选异或防反选、Other write-in React 原生 setter、多题 Next 步进、Skip、跨会话拒签；
 * 2. PBT #1（150 组）：选项徽标剥离匹配与多选位图异或幂等不变量；
 * 3. Sidecar HTTP/Ack 闭环：400/409/503/504、幂等防重入、乱序迟到 Ack、close() 零泄漏；
 * 4. PBT #2（150 组）：协议对抗校验、跨会话零副作用与 Ack 状态机零泄漏不变量。
 */

import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from 'node:http';
import { once } from 'node:events';
import {
  buildHostAskQuestionDriverSnippet,
  computeMultiSelectToggleIndices,
  executeAskQuestionAnswerInDom,
  normalizeAskOptionText,
  resolveOptionTargetIndices,
} from '../src/cdp/ask-question-driver.mjs';
import { buildCdpOverlayScript } from '../src/cdp/host-injector.mjs';
import {
  createDesktopLiveService,
  validateAskQuestionAnswerBody,
} from '../src/sidecar/desktop-live.mjs';

/**
 * 确定性 Mulberry32 PRNG，失败时可按固定种子 100% 复现。
 * @param {number} seed
 */
function createPrng(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * 构造轻量级模拟 DOM，精确还原 Antigravity 主窗口 ask_question 卡片结构。
 */
function createMockAskDom({
  questions = [],
  activeStep = 0,
  autoCloseOnSingleSelect = false,
  includeWriteIn = true,
  includeSkip = true,
  includeSubmit = true,
  skipLabel = 'Skip',
  nextLabel = 'Next',
  submitLabel = 'Submit',
  submitType = '',
  submitOrigLabel = '',
} = {}) {
  let currentStep = activeStep;
  let closed = false;
  const clicks = [];
  const inputEvents = [];
  const stateByStep = questions.map((q) => ({
    checked: new Set(q.initialChecked || []),
    writeInValue: '',
  }));

  function makeCurrentPanel() {
    if (closed || !questions[currentStep]) return null;
    const q = questions[currentStep];
    const st = stateByStep[currentStep];

    const panel = {
      className: 'rounded-lg border bg-card',
      parentElement: null,
      closest: () => null,
      matches: () => false,
      contains: () => false,
      getBoundingClientRect: () => ({ top: 100, bottom: 320, width: 420, height: 220 }),
    };

    const headerEl = {
      textContent: q.header || `Question ${currentStep + 1}`,
    };

    const optEls = (q.options || []).map((opt, idx) => {
      const badge = opt.badge ?? String.fromCharCode(65 + idx);
      const inputEl = {
        type: q.multiSelect ? 'checkbox' : 'radio',
        get checked() {
          return st.checked.has(idx);
        },
      };
      const el = {
        textContent: `${badge}${opt.text}`,
        parentElement: panel,
        getBoundingClientRect: () => ({ top: 120 + idx * 32, bottom: 148 + idx * 32, width: 320, height: 28 }),
        closest: () => null,
        getAttribute: (name) => {
          if (name === 'aria-checked') return st.checked.has(idx) ? 'true' : 'false';
          return null;
        },
        querySelector: (sel) => {
          if (sel.includes('ask-question-shortcut-badge')) return { textContent: badge };
          if (sel.includes('input')) return inputEl;
          return null;
        },
        click: () => {
          clicks.push({ step: currentStep, type: 'option', idx, text: opt.text });
          if (q.multiSelect) {
            if (st.checked.has(idx)) st.checked.delete(idx);
            else st.checked.add(idx);
          } else {
            st.checked.clear();
            st.checked.add(idx);
            if (autoCloseOnSingleSelect) closed = true;
          }
        },
      };
      return el;
    });

    const writeInInput = {
      tagName: 'INPUT',
      _value: st.writeInValue,
      get value() {
        return this._value;
      },
      set value(v) {
        this._value = String(v);
        st.writeInValue = this._value;
      },
      focus: () => {},
      dispatchEvent: (ev) => {
        inputEvents.push({ step: currentStep, type: ev?.type, value: st.writeInValue });
      },
    };
    const writeInLabel = {
      click: () => clicks.push({ step: currentStep, type: 'writein-label' }),
      querySelector: (sel) => (sel.includes('input') ? writeInInput : null),
    };
    const writeInSeed = includeWriteIn
      ? {
          tagName: 'DIV',
          parentElement: panel,
          getBoundingClientRect: () => ({ top: 260, bottom: 288, width: 320, height: 28 }),
          closest: (sel) => (sel === 'label' ? writeInLabel : null),
          querySelector: (sel) => (sel.includes('input') ? writeInInput : null),
        }
      : null;

    const buttons = [];
    if (includeSkip) {
      buttons.push({
        textContent: skipLabel,
        disabled: false,
        closest: () => null,
        getAttribute: () => null,
        click: () => {
          clicks.push({ step: currentStep, type: 'skip' });
          closed = true;
        },
      });
    }
    if (currentStep < questions.length - 1) {
      buttons.push({
        textContent: nextLabel,
        disabled: false,
        closest: () => null,
        getAttribute: () => null,
        click: () => {
          clicks.push({ step: currentStep, type: 'next' });
          currentStep += 1;
        },
      });
    } else if (includeSubmit) {
      buttons.push({
        textContent: submitLabel,
        type: submitType,
        disabled: false,
        closest: () => null,
        getAttribute: (attr) => {
          if (attr === 'type') return submitType || null;
          if (attr === 'data-gk-orig') return submitOrigLabel || null;
          return null;
        },
        click: () => {
          clicks.push({ step: currentStep, type: 'submit' });
          closed = true;
        },
      });
    }

    panel.querySelector = (sel) => {
      if (sel.includes('ask-question-header-text')) return headerEl;
      if (sel.includes('ask-question-writein')) return writeInSeed;
      if (sel.includes('aria-multiselectable')) return q.multiSelect ? {} : null;
      return null;
    };
    panel.querySelectorAll = (sel) => {
      if (sel.includes('ask-question-option')) return optEls;
      if (sel.includes('button')) return buttons;
      return [];
    };

    return { panel, optEls, writeInSeed };
  }

  const doc = {
    body: null,
    documentElement: null,
    getElementById: () => null,
    querySelector: (sel) => {
      if (sel.includes('conversation-view')) return doc;
      if (sel.includes('question-panel')) return makeCurrentPanel()?.panel || null;
      return null;
    },
    querySelectorAll: (sel) => {
      const cur = makeCurrentPanel();
      if (!cur) return [];
      if (sel.includes('ask-question-option')) {
        return cur.writeInSeed ? [...cur.optEls, cur.writeInSeed] : [...cur.optEls];
      }
      return [];
    },
  };

  const win = {
    Event: class MockEvent {
      constructor(type, init) {
        this.type = type;
        this.bubbles = Boolean(init?.bubbles);
      }
    },
    HTMLInputElement: { prototype: {} },
    HTMLTextAreaElement: { prototype: {} },
  };

  return { doc, win, clicks, inputEvents, stateByStep, isClosed: () => closed };
}

function createMockRes() {
  return {
    statusCode: 0,
    headers: {},
    body: '',
    json: null,
    writeHead(code, headers) {
      this.statusCode = code;
      this.headers = headers || {};
    },
    end(chunk) {
      this.body = chunk ? String(chunk) : '';
      try {
        this.json = this.body ? JSON.parse(this.body) : null;
      } catch {
        this.json = null;
      }
    },
  };
}

test('DOM 驱动器：单选提交、单选自动关闭、多选异或防反选、Other 写入、多题步进与 Skip（Issue #43）', async () => {
  const sleepZero = async () => {};

  // 1. 单选 + Submit
  const s1 = createMockAskDom({
    questions: [
      {
        header: '选择部署模式',
        options: [
          { badge: 'A', text: '(Recommended) 本地直连' },
          { badge: 'B', text: '云端中继' },
        ],
      },
    ],
  });
  const r1 = await executeAskQuestionAnswerInDom(
    s1.doc,
    {
      requestId: 'desktop-ask-1-0',
      conversationId: 'conv-12345678',
      action: 'submit',
      answers: [{ questionIndex: 0, selectedLabels: ['本地直连'], selectedIndices: [0] }],
    },
    { currentConversationId: 'conv-12345678', win: s1.win, sleepMs: sleepZero },
  );
  assert.equal(r1.ok, true);
  assert.equal(r1.submitted, true);
  assert.equal(r1.matchedQuestions, 1);
  assert.equal(s1.isClosed(), true);
  assert.deepEqual(
    s1.clicks.map((c) => `${c.type}:${c.idx ?? ''}`),
    ['option:0', 'submit:'],
  );

  // 2. 单选点击后自动关闭面板
  const s2 = createMockAskDom({
    autoCloseOnSingleSelect: true,
    questions: [{ header: '快速确认', options: [{ text: '确认' }, { text: '取消' }] }],
  });
  const r2 = await executeAskQuestionAnswerInDom(
    s2.doc,
    {
      requestId: 'desktop-ask-2-0',
      conversationId: 'conv-12345678',
      action: 'submit',
      answers: [{ questionIndex: 0, selectedLabels: ['确认'] }],
    },
    { currentConversationId: 'conv-12345678', win: s2.win, sleepMs: sleepZero },
  );
  assert.equal(r2.ok, true);
  assert.equal(r2.submitted, true);

  // 3. 多选异或防反选（初始已选 0，目标 [0, 2] -> 只点击 2，绝不反选 0）
  const s3 = createMockAskDom({
    questions: [
      {
        header: '选择启用模块',
        multiSelect: true,
        initialChecked: [0],
        options: [{ text: 'Alpha' }, { text: 'Beta' }, { text: 'Gamma' }],
      },
    ],
  });
  const r3 = await executeAskQuestionAnswerInDom(
    s3.doc,
    {
      requestId: 'desktop-ask-3-0',
      conversationId: 'conv-12345678',
      action: 'submit',
      answers: [{ questionIndex: 0, selectedLabels: ['Alpha', 'Gamma'] }],
    },
    { currentConversationId: 'conv-12345678', win: s3.win, sleepMs: sleepZero },
  );
  assert.equal(r3.ok, true);
  assert.deepEqual(Array.from(s3.stateByStep[0].checked).sort(), [0, 2]);
  assert.deepEqual(
    s3.clicks.filter((c) => c.type === 'option').map((c) => c.idx),
    [2],
  );

  // 4. Other 自定义输入（write-in）
  const s4 = createMockAskDom({
    questions: [{ header: '补充说明', options: [{ text: '默认' }] }],
  });
  const r4 = await executeAskQuestionAnswerInDom(
    s4.doc,
    {
      requestId: 'desktop-ask-4-0',
      conversationId: 'conv-12345678',
      action: 'submit',
      answers: [{ questionIndex: 0, customText: '使用自定义端口 9421' }],
    },
    { currentConversationId: 'conv-12345678', win: s4.win, sleepMs: sleepZero },
  );
  assert.equal(r4.ok, true);
  assert.equal(s4.stateByStep[0].writeInValue, '使用自定义端口 9421');
  assert.deepEqual(
    s4.inputEvents.map((e) => e.type),
    ['input', 'change'],
  );

  // 5. 多题 Next 步进 + 最终 Submit
  const s5 = createMockAskDom({
    questions: [
      { header: '第 1 题', options: [{ text: '方案 1A' }, { text: '方案 1B' }] },
      { header: '第 2 题', options: [{ text: '方案 2A' }, { text: '方案 2B' }] },
    ],
  });
  const r5 = await executeAskQuestionAnswerInDom(
    s5.doc,
    {
      requestId: 'desktop-ask-5-0',
      conversationId: 'conv-12345678',
      action: 'submit',
      answers: [
        { questionIndex: 0, selectedLabels: ['方案 1B'] },
        { questionIndex: 1, selectedLabels: ['方案 2A'] },
      ],
    },
    { currentConversationId: 'conv-12345678', win: s5.win, sleepMs: sleepZero },
  );
  assert.equal(r5.ok, true);
  assert.equal(r5.matchedQuestions, 2);
  assert.deepEqual(
    s5.clicks.map((c) => `${c.step}:${c.type}:${c.idx ?? ''}`),
    ['0:option:1', '0:next:', '1:option:0', '1:submit:'],
  );

  // 6. Skip 跳过 + 跨会话拒签（零 DOM 点击）
  const s6 = createMockAskDom({
    questions: [{ header: '可跳过问题', options: [{ text: 'A1' }] }],
  });
  const mismatch = await executeAskQuestionAnswerInDom(
    s6.doc,
    {
      requestId: 'desktop-ask-6-0',
      conversationId: 'conv-other-9999',
      action: 'skip',
      answers: [],
    },
    { currentConversationId: 'conv-12345678', win: s6.win, sleepMs: sleepZero },
  );
  assert.equal(mismatch.ok, false);
  assert.equal(mismatch.error, 'conversation_mismatch');
  assert.equal(s6.clicks.length, 0);

  const skipped = await executeAskQuestionAnswerInDom(
    s6.doc,
    {
      requestId: 'desktop-ask-6-1',
      conversationId: 'conv-12345678',
      action: 'skip',
      answers: [],
    },
    { currentConversationId: 'conv-12345678', win: s6.win, sleepMs: sleepZero },
  );
  assert.equal(skipped.ok, true);
  assert.equal(skipped.action, 'skip');
  assert.equal(s6.isClosed(), true);
});

test('PBT #1（150 组确定性种子 PRNG）：选项徽标剥离匹配与多选位图异或幂等不变量（Issue #43）', () => {
  const SEED = 0x20260431;
  const rand = createPrng(SEED);
  const badgeSets = [
    ['A', 'B', 'C', 'D', 'E', 'F'],
    ['1', '2', '3', '4', '5', '6'],
    ['', '', '', '', '', ''],
  ];
  const vocab = ['发布版本', '保留分支', '清理缓存', 'Refactor Core', 'API v2', 'GPU 渲染', 'Rust SDK', 'SQLite 迁移'];

  for (let trial = 0; trial < 150; trial += 1) {
    const n = 2 + Math.floor(rand() * 5); // 2..6 个选项
    const badges = badgeSets[Math.floor(rand() * badgeSets.length)];
    const options = [];
    for (let i = 0; i < n; i += 1) {
      const base = `${vocab[(trial + i * 3) % vocab.length]} #${trial}-${i}`;
      const withRec = i === 0 && rand() < 0.5 ? `(Recommended) ${base}` : base;
      const sep = rand() < 0.5 ? '' : (rand() < 0.5 ? '. ' : ' ');
      const badge = badges[i];
      options.push({
        index: i,
        badge,
        cleanLabel: base,
        fullLabel: withRec,
        text: `${badge}${badge ? sep : ''}${withRec}`,
      });
    }

    const initMask = Math.floor(rand() * (1 << n));
    let targetMask = Math.floor(rand() * (1 << n));
    if (targetMask === 0) targetMask = 1 << Math.floor(rand() * n);

    const initIndices = [];
    const targetIndices = [];
    const queryLabels = [];
    for (let i = 0; i < n; i += 1) {
      if (initMask & (1 << i)) initIndices.push(i);
      if (targetMask & (1 << i)) {
        targetIndices.push(i);
        queryLabels.push(rand() < 0.5 ? options[i].cleanLabel : options[i].fullLabel);
      }
    }

    const resolved = resolveOptionTargetIndices(options, { selectedLabels: queryLabels });
    assert.deepEqual(
      resolved,
      targetIndices,
      `seed=${SEED} trial=${trial}: label 匹配结果不等于目标集合`,
    );

    // 验证 normalizeAskOptionText 幂等性
    for (const opt of options) {
      const once = normalizeAskOptionText(opt.text, opt.badge);
      const twice = normalizeAskOptionText(once, '');
      assert.equal(once, twice, `seed=${SEED} trial=${trial}: normalizeAskOptionText 非幂等`);
    }

    // 验证多选位图异或幂等不变量：initMask ^ mask(clicks) === targetMask
    const clicks = computeMultiSelectToggleIndices(n, initIndices, resolved);
    let clickMask = 0;
    for (let k = 0; k < clicks.length; k += 1) {
      const idx = clicks[k];
      assert.ok(idx >= 0 && idx < n, `seed=${SEED} trial=${trial}: 越界索引 ${idx}`);
      if (k > 0) assert.ok(clicks[k] > clicks[k - 1], `seed=${SEED} trial=${trial}: 点击列表未严格递增`);
      clickMask |= 1 << idx;
    }
    assert.equal(
      initMask ^ clickMask,
      targetMask,
      `seed=${SEED} trial=${trial}: 多选异或结果未精确收敛到 targetMask`,
    );
  }
});

// 生产环境中 HTTP 请求在等待 Ack 时仍在进行。通过真实连接测试 unref 的超时与响应。
async function listenForAsk(t, svc) {
  let onDispatch;
  const server = createServer(async (req, res) => {
    try {
      let body = '';
      for await (const chunk of req) body += chunk;
      req._body = JSON.parse(body);
      const pending = svc.handleDesktopRequest(req, res, new URL(req.url, 'http://127.0.0.1'), {});
      onDispatch?.();
      await pending;
    } catch (error) {
      res.destroy(error);
    }
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise(resolve => server.close(resolve)));
  const base = 'http://127.0.0.1:' + server.address().port + '/api/mobile/desktop/sessions/';
  // 每个场景串行提交，收到请求后才派发模拟窗口的 Ack。
  return async (convId, body, dispatch) => {
    onDispatch = dispatch;
    const response = await fetch(base + convId + '/ask-question-answer', {
      method: 'POST', body: JSON.stringify(body), signal: AbortSignal.timeout(5000),
    });
    return { statusCode: response.status, json: await response.json() };
  };
}

test('Sidecar 端到端闭环：400/409/503/504、幂等防重入、乱序 Ack 与 close() 零泄漏（Issue #43）', async (t) => {
  let hostClients = 0;
  const broadcasts = [];
  const svc = createDesktopLiveService({
    disableNetwork: true,
    sendJson: (res, status, payload) => {
      res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(payload));
    },
    readJsonBody: async (req) => req._body,
    askAnswerTimeoutMs: 120,
    getHostClientCount: () => hostClients,
    broadcastHostEvent: (eventName, payload) => {
      broadcasts.push({ eventName, payload });
    },
  });

  const callAsk = (convId, body) => {
    const req = { method: 'POST', _body: body };
    const res = createMockRes();
    const urlObj = new URL(`http://127.0.0.1/api/mobile/desktop/sessions/${convId}/ask-question-answer`);
    return svc.handleDesktopRequest(req, res, urlObj, {}).then(() => res);
  };

  // 1. 桌面未连接 -> 503 desktop_host_not_connected
  const r503 = await callAsk('conv-12345678', {
    requestId: 'desktop-ask-10-0',
    action: 'submit',
    answers: [{ questionIndex: 0, selectedLabels: ['方案 A'] }],
  });
  assert.equal(r503.statusCode, 503);
  assert.equal(r503.json.error, 'desktop_host_not_connected');
  assert.equal(broadcasts.length, 0);

  // 2. 正常下发 + 异步 Ack -> 200
  hostClients = 1;
  const p200 = callAsk('conv-12345678', {
    requestId: 'desktop-ask-11-0',
    action: 'submit',
    answers: [{ questionIndex: 0, selectedLabels: ['(Recommended) 方案 A'], selectedIndices: [0] }],
  });
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(broadcasts.length, 1);
  assert.equal(broadcasts[0].eventName, 'desktop-ask-answer');
  const ackRes = svc.resolveAskQuestionAck({
    requestId: 'desktop-ask-11-0',
    conversationId: 'conv-12345678',
    ok: true,
    action: 'submit',
    submitted: true,
    matchedQuestions: 1,
  });
  assert.equal(ackRes.ok, true);
  const r200 = await p200;
  assert.equal(r200.statusCode, 200);
  assert.equal(r200.json.submitted, true);
  assert.equal(svc.getPendingAskAckCount(), 0);

  // 3. 相同 requestId 并发幂等防重入 -> 只广播 1 次
  const prevBroadcasts = broadcasts.length;
  const pDup1 = callAsk('conv-12345678', {
    requestId: 'desktop-ask-dup-1',
    action: 'submit',
    answers: [{ questionIndex: 0, selectedIndices: [0] }],
  });
  const pDup2 = callAsk('conv-12345678', {
    requestId: 'desktop-ask-dup-1',
    action: 'submit',
    answers: [{ questionIndex: 0, selectedIndices: [0] }],
  });
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(broadcasts.length - prevBroadcasts, 1);
  svc.resolveAskQuestionAck({
    requestId: 'desktop-ask-dup-1',
    ok: true,
    submitted: true,
    matchedQuestions: 1,
  });
  const [resDup1, resDup2] = await Promise.all([pDup1, pDup2]);
  assert.equal(resDup1.statusCode, 200);
  assert.equal(resDup2.statusCode, 200);

  // 4. 409 三种业务冲突错误
  for (const errCode of ['conversation_mismatch', 'ask_panel_not_found', 'option_not_matched']) {
    const reqId = `desktop-ask-${errCode}`;
    const p = callAsk('conv-12345678', {
      requestId: reqId,
      action: 'submit',
      answers: [{ questionIndex: 0, selectedIndices: [0] }],
    });
    await new Promise((r) => setTimeout(r, 5));
    svc.resolveAskQuestionAck({ requestId: reqId, ok: false, error: errCode });
    const resp = await p;
    assert.equal(resp.statusCode, 409);
    assert.equal(resp.json.error, errCode);
  }

  // 5. 超时 -> 504 + 乱序迟到 Ack 零异常
  const postAsk = await listenForAsk(t, svc);
  const r504 = await postAsk('conv-12345678', {
    requestId: 'desktop-ask-timeout-1',
    action: 'skip',
  });
  assert.equal(r504.statusCode, 504);
  assert.equal(r504.json.error, 'ask_answer_ack_timeout');
  assert.equal(svc.getPendingAskAckCount(), 0);
  const late = svc.resolveAskQuestionAck({ requestId: 'desktop-ask-timeout-1', ok: true, submitted: true });
  assert.equal(late.ignored, true);

  // 6. close() 立即清理挂起请求与定时器
  const pClosing = callAsk('conv-12345678', {
    requestId: 'desktop-ask-close-1',
    action: 'skip',
  });
  await new Promise((r) => setTimeout(r, 5));
  assert.equal(svc.getPendingAskAckCount(), 1);
  svc.close();
  assert.equal(svc.getPendingAskAckCount(), 0);
  const rClose = await pClosing;
  assert.equal(rClose.statusCode, 503);
  assert.equal(rClose.json.error, 'desktop_live_closed');
});

test('PBT #2（150 组确定性种子 PRNG）：协议对抗校验、跨会话拒签与 Ack 零泄漏不变量（Issue #43）', async (t) => {
  const SEED = 0x20260432;
  const rand = createPrng(SEED);
  let broadcastCount = 0;

  const svc = createDesktopLiveService({
    disableNetwork: true,
    sendJson: (res, status, payload) => {
      res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(payload));
    },
    readJsonBody: async (req) => req._body,
    askAnswerTimeoutMs: 25,
    getHostClientCount: () => 1,
    broadcastHostEvent: (_ev, payload) => {
      broadcastCount += 1;
      // 随机决定立即回执、跨会话拒签或故意不回执触发超时
      const roll = rand();
      if (roll < 0.45) {
        setTimeout(() => {
          svc.resolveAskQuestionAck({
            requestId: payload.requestId,
            conversationId: payload.conversationId,
            ok: true,
            action: payload.action,
            submitted: true,
            matchedQuestions: payload.answers.length,
          });
        }, 1);
      } else if (roll < 0.75) {
        setTimeout(() => {
          svc.resolveAskQuestionAck({
            requestId: payload.requestId,
            conversationId: payload.conversationId,
            ok: false,
            error: 'conversation_mismatch',
          });
        }, 1);
      }
      // 其余 25% 触发超时路径，并在超时后发迟到乱序 Ack 验证无异常
    },
  });

  const invalidPayloads = [
    null,
    [],
    { action: 'delete', answers: [] },
    { action: 'submit', answers: [] },
    { action: 'submit', answers: [{}] },
    { action: 'submit', requestId: '../bad/id', answers: [{ selectedIndices: [0] }] },
    { action: 'submit', answers: [{ questionIndex: -1, selectedIndices: [0] }] },
    { action: 'submit', answers: [{ selectedIndices: [999] }] },
    { action: 'submit', answers: [{ selectedLabels: [12345] }] },
    { action: 'submit', answers: [{ customText: 'x'.repeat(4001) }] },
  ];

  const postAsk = await listenForAsk(t, svc);
  for (let trial = 0; trial < 150; trial += 1) {
    const isInvalid = rand() < 0.5;
    if (isInvalid) {
      const payload = invalidPayloads[Math.floor(rand() * invalidPayloads.length)];
      const before = broadcastCount;
      const check = validateAskQuestionAnswerBody(payload);
      assert.equal(check.ok, false, `seed=${SEED} trial=${trial}: 非法载荷未拦截`);

      const req = { method: 'POST', _body: payload };
      const res = createMockRes();
      const urlObj = new URL('http://127.0.0.1/api/mobile/desktop/sessions/conv-pbt-0001/ask-question-answer');
      await svc.handleDesktopRequest(req, res, urlObj, {});
      assert.equal(res.statusCode, 400, `seed=${SEED} trial=${trial}: 非法载荷应返回 400`);
      assert.equal(broadcastCount, before, `seed=${SEED} trial=${trial}: 非法载荷严禁触发广播`);
    } else {
      const isSkip = rand() < 0.25;
      const reqId = `desktop-ask-pbt-${trial}`;
      const payload = isSkip
        ? { requestId: reqId, action: 'skip' }
        : {
            requestId: reqId,
            action: 'submit',
            answers: [
              {
                questionIndex: 0,
                selectedLabels: ['(Recommended) 方案 A'],
                selectedIndices: [0],
                customText: rand() < 0.3 ? `补充-${trial}` : '',
              },
            ],
          };
      const res = await postAsk('conv-pbt-0001', payload);
      assert.ok(
        [200, 409, 504].includes(res.statusCode),
        `seed=${SEED} trial=${trial}: 合法载荷状态码异常 ${res.statusCode}`,
      );
      // 模拟乱序迟到 Ack
      if (res.statusCode === 504) {
        const late = svc.resolveAskQuestionAck({ requestId: reqId, ok: true, submitted: true });
        assert.equal(late.ignored, true);
      }
    }
    assert.equal(svc.getPendingAskAckCount(), 0, `seed=${SEED} trial=${trial}: 结束后存在未释放的 Ack 句柄`);
  }

  svc.close();
});

test('host-injector 内联脚本语法与事件挂载完整性（Issue #43）', () => {
  const snippet = buildHostAskQuestionDriverSnippet();
  assert.match(snippet, /createGkAskQuestionDriver/);
  const fullScript = buildCdpOverlayScript('http://127.0.0.1:41234', 'data:image/svg+xml;base64,AA==', { sidecarToken: 'tok-test' });
  assert.match(fullScript, /desktop-ask-answer/);
  assert.match(fullScript, /\/api\/desktop\/ask-question\/ack/);
  // 确保拼接后的浏览器脚本语法完全合法
  assert.doesNotThrow(() => new Function(fullScript));
});

test('PBT [Issue #44/ask-question]: 猫娘汉化按钮文案（拍爪提交/先跳过喵/下一步）、data-gk-orig 与 type=submit 兜底（120 组确定性种子）', async () => {
  const sleepZero = async () => {};

  // 1. 真实故障回归：neko-zh「拍爪提交」与「先跳过喵」
  const nekoSubmit = createMockAskDom({
    questions: [
      { header: '步骤 1', options: [{ text: '方案 A' }, { text: '方案 B' }] },
      { header: '步骤 2', options: [{ text: '确认部署' }, { text: '暂缓' }] },
    ],
    skipLabel: '先跳过喵',
    nextLabel: '下一题喵',
    submitLabel: '拍爪提交',
  });
  const rSub = await executeAskQuestionAnswerInDom(
    nekoSubmit.doc,
    { action: 'submit', answers: [{ selectedLabels: ['方案 A'] }, { selectedLabels: ['确认部署'] }] },
    { win: nekoSubmit.win, sleepMs: sleepZero },
  );
  assert.equal(rSub.ok, true, '猫娘汉化「拍爪提交」与「下一题喵」必须成功提交');
  assert.equal(rSub.submitted, true);
  assert.equal(nekoSubmit.isClosed(), true);

  const nekoSkip = createMockAskDom({
    questions: [{ header: '步骤 1', options: [{ text: '方案 A' }] }],
    skipLabel: '先跳过喵',
    submitLabel: '拍爪提交',
  });
  const rSkip = await executeAskQuestionAnswerInDom(
    nekoSkip.doc,
    { action: 'skip' },
    { win: nekoSkip.win, sleepMs: sleepZero },
  );
  assert.equal(rSkip.ok, true, '猫娘汉化「先跳过喵」必须成功跳过');
  assert.equal(nekoSkip.isClosed(), true);

  // 2. 120 组确定性种子 PRNG 属性测试：覆盖中英猫娘变体、data-gk-orig 与 button[type="submit"] 兜底
  const SEED = 202612061;
  const rand = createPrng(SEED);
  const submitVariants = [
    { label: 'Submit' },
    { label: 'Confirm & Continue' },
    { label: 'Done' },
    { label: '拍爪提交' },
    { label: '确认提交' },
    { label: '✨ 立刻提交喵' },
    { label: '喵呜发送' },
    { label: '立即执行', orig: 'Submit' },
    { label: '自定义按钮', type: 'submit' },
  ];
  const skipVariants = ['Skip', 'Skip all', 'Cancel', 'Dismiss', '先跳过喵', '跳过此题', '暂不处理 · 取消'];
  const nextVariants = ['Next', 'Next step', 'Continue', '下一题', '下一步', '继续下一题喵'];

  for (let trial = 0; trial < 120; trial += 1) {
    const isSkip = rand() < 0.35;
    const sv = submitVariants[Math.floor(rand() * submitVariants.length)];
    const skipLbl = skipVariants[Math.floor(rand() * skipVariants.length)];
    const nextLbl = nextVariants[Math.floor(rand() * nextVariants.length)];
    const multiStep = !isSkip && rand() < 0.5;
    const dom = createMockAskDom({
      questions: multiStep
        ? [
            { header: 'Q1', options: [{ text: 'Opt1' }, { text: 'Opt2' }] },
            { header: 'Q2', options: [{ text: 'OptA' }, { text: 'OptB' }] },
          ]
        : [{ header: 'Q1', options: [{ text: 'Opt1' }, { text: 'Opt2' }] }],
      skipLabel: skipLbl,
      nextLabel: nextLbl,
      submitLabel: sv.label,
      submitType: sv.type || '',
      submitOrigLabel: sv.orig || '',
    });
    const payload = isSkip
      ? { action: 'skip' }
      : {
          action: 'submit',
          answers: multiStep ? [{ selectedIndices: [0] }, { selectedIndices: [1] }] : [{ selectedIndices: [0] }],
        };
    const res = await executeAskQuestionAnswerInDom(dom.doc, payload, { win: dom.win, sleepMs: sleepZero });
    const ctx = `seed=${SEED} trial=${trial} isSkip=${isSkip} sv=${JSON.stringify(sv)} skip=${skipLbl} next=${nextLbl}`;
    assert.equal(res.ok, true, ctx);
    assert.equal(res.submitted, true, ctx);
    assert.equal(dom.isClosed(), true, ctx);
  }
});

test('多窗口 SSE 广播回归：后台窗口先回 conversation_mismatch 不抢杀目标窗口应答（Issue #49）', async () => {
  const realTargetConv = '4ca1653f-1cdb-422d-8a0e-85cc43535e4e';
  const realBgConv = 'e8d7c79e-82eb-41d2-ab68-2af8ae796780';
  let hostClients = 2;
  let deliveredOnBroadcast = 2;

  const svc = createDesktopLiveService({
    disableNetwork: true,
    sendJson: (res, status, payload) => {
      res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(payload));
    },
    readJsonBody: async (req) => req._body,
    askAnswerTimeoutMs: 400,
    getHostClientCount: () => hostClients,
    broadcastHostEvent: () => deliveredOnBroadcast,
  });

  const callAsk = (convId, body) => {
    const req = { method: 'POST', _body: body };
    const res = createMockRes();
    const urlObj = new URL(`http://127.0.0.1/api/mobile/desktop/sessions/${convId}/ask-question-answer`);
    return svc.handleDesktopRequest(req, res, urlObj, {}).then(() => res);
  };

  // 1. 真实故障样本：2 个窗口在线，后台窗口先返回 conversation_mismatch，目标窗口随后返回 ok: true -> 必须 200
  const reqId1 = 'desktop-ask-issue49-repro';
  const p1 = callAsk(realTargetConv, {
    requestId: reqId1,
    action: 'submit',
    answers: [{ questionIndex: 0, selectedLabels: ['方案 A'], selectedIndices: [0] }],
  });
  await new Promise((r) => setTimeout(r, 10));
  const bgAck = svc.resolveAskQuestionAck({
    requestId: reqId1,
    conversationId: realTargetConv,
    hostWindowId: 'hw-bg-1',
    ok: false,
    error: 'conversation_mismatch',
    reason: `active=${realBgConv}, expected=${realTargetConv}`,
  });
  assert.equal(bgAck.ok, true);
  assert.equal(bgAck.resolved, false);
  assert.equal(bgAck.deferred, true);
  assert.equal(svc.getPendingAskAckCount(), 1);

  // 同一后台窗口重复发 mismatch（防单窗口连发两次耗尽 expectedResponders）
  const bgDupAck = svc.resolveAskQuestionAck({
    requestId: reqId1,
    conversationId: realTargetConv,
    hostWindowId: 'hw-bg-1',
    ok: false,
    error: 'conversation_mismatch',
    reason: `active=${realBgConv}, expected=${realTargetConv}`,
  });
  assert.equal(bgDupAck.deferred, true);
  assert.equal(bgDupAck.mismatchCount, 1);

  // 目标窗口稍后回执成功
  const targetAck = svc.resolveAskQuestionAck({
    requestId: reqId1,
    conversationId: realTargetConv,
    hostWindowId: 'hw-target-2',
    ok: true,
    action: 'submit',
    submitted: true,
    matchedQuestions: 1,
  });
  assert.equal(targetAck.resolved, true);

  const r1 = await p1;
  assert.equal(r1.statusCode, 200);
  assert.equal(r1.json.ok, true);
  assert.equal(r1.json.submitted, true);
  assert.equal(svc.getPendingAskAckCount(), 0);

  // 2. 2 个窗口均返回 conversation_mismatch -> 第 2 个窗口到达时立即返回 409，不等 400ms 超时
  const reqId2 = 'desktop-ask-issue49-all-mismatch';
  const tStart = Date.now();
  const p2 = callAsk(realTargetConv, {
    requestId: reqId2,
    action: 'skip',
  });
  await new Promise((r) => setTimeout(r, 5));
  svc.resolveAskQuestionAck({
    requestId: reqId2,
    hostWindowId: 'hw-1',
    ok: false,
    error: 'conversation_mismatch',
    reason: `active=${realBgConv}, expected=${realTargetConv}`,
  });
  const secondAck = svc.resolveAskQuestionAck({
    requestId: reqId2,
    hostWindowId: 'hw-2',
    ok: false,
    error: 'conversation_mismatch',
    reason: `active=other-conv, expected=${realTargetConv}`,
  });
  assert.equal(secondAck.resolved, true);
  const r2 = await p2;
  const elapsed2 = Date.now() - tStart;
  assert.equal(r2.statusCode, 409);
  assert.equal(r2.json.error, 'conversation_mismatch');
  assert.ok(elapsed2 < 200, `全员 mismatch 应立即返回而非等待超时，实测 ${elapsed2}ms`);

  // 3. broadcastHostEvent 返回 0（全部客户端写入瞬间断线）-> 立即 503 desktop_host_not_connected
  deliveredOnBroadcast = 0;
  const r3 = await callAsk(realTargetConv, {
    requestId: 'desktop-ask-issue49-zero-delivered',
    action: 'skip',
  });
  assert.equal(r3.statusCode, 503);
  assert.equal(r3.json.error, 'desktop_host_not_connected');
  assert.equal(svc.getPendingAskAckCount(), 0);

  // 4. host-injector 注入脚本携带 hostWindowId 且语法合法
  const fullScript = buildCdpOverlayScript('http://127.0.0.1:41234', 'data:image/svg+xml;base64,AA==', { sidecarToken: 'tok-test' });
  assert.match(fullScript, /__GEMINEKO_HOST_WINDOW_ID__/);
  assert.match(fullScript, /hostWindowId:\s*HOST_WINDOW_ID/);
  assert.doesNotThrow(() => new Function(fullScript));

  svc.close();
});

test('PBT #3 [Issue #49]: N=1..8 多窗口 Ack 聚合状态机不变量（160 组确定性种子 PRNG，防 conversation_mismatch 抢杀）', async (t) => {
  // 根因：多主窗口连接 /api/host-events 时，后台窗口会先回执 conversation_mismatch；
  // 聚合器必须按真实投递窗口数 expectedResponders 等待并去重，不抢杀目标窗口成功或确定性错误回执。
  const SEED = 0x20260490;
  const rand = createPrng(SEED);
  const realErrors = ['ask_panel_not_found', 'option_not_matched', 'ask_driver_exception'];

  let currentDelivered = 1;
  let returnDeliveredCount = true;
  let currentHostClients = 1;
  let svc = null;

  const initSvc = (timeoutMs) => {
    if (svc) svc.close();
    svc = createDesktopLiveService({
      disableNetwork: true,
      sendJson: (res, status, payload) => {
        res.writeHead(status, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(payload));
      },
      readJsonBody: async (req) => req._body,
      askAnswerTimeoutMs: timeoutMs,
      getHostClientCount: () => currentHostClients,
      broadcastHostEvent: () => (returnDeliveredCount ? currentDelivered : undefined),
    });
  };

  initSvc(120);
  const postAsk = await listenForAsk(t, svc);

  for (let trial = 0; trial < 160; trial += 1) {
    const n = 1 + Math.floor(rand() * 8); // 1..8 个窗口
    currentDelivered = n;
    // 验证 broadcastHostEvent 返回数字与返回 undefined（回退 hostClientCount）两种契约
    returnDeliveredCount = rand() < 0.7;
    currentHostClients = returnDeliveredCount ? Math.max(1, n + (rand() < 0.2 ? 1 : 0)) : n;

    // 构造场景模式：
    // 0: 至少 1 个目标窗口 ok: true + 其余 mismatch（涵盖先 mismatch 后 ok、先 ok 后 mismatch）
    // 1: 全员 N 个窗口均为 conversation_mismatch（必须立即 409，不等超时）
    // 2: 1 个窗口给出确定性真实错误 + 其余窗口均为 conversation_mismatch（真实错误不得被掩盖）
    // 3: 部分窗口给出 mismatch，其余窗口断联静默超时（超时后优先回退为保留的 conversation_mismatch 409）
    // 4: 全部窗口静默无回执（超时返回 504 ask_answer_ack_timeout）
    const scenarioRoll = rand();
    let mode = 0;
    if (n === 1 && scenarioRoll < 0.25) mode = 1;
    else if (scenarioRoll < 0.42) mode = 0;
    else if (scenarioRoll < 0.62) mode = 1;
    else if (scenarioRoll < 0.80) mode = 2;
    else if (scenarioRoll < 0.92) mode = 3;
    else mode = 4;

    const reqId = `desktop-ask-pbt-multi-${trial}`;
    const targetConv = '4ca1653f-1cdb-422d-8a0e-85cc43535e4e';
    const bgConv = 'e8d7c79e-82eb-41d2-ab68-2af8ae796780';
    const useWindowIds = rand() < 0.75;
    const expectedRealError = realErrors[Math.floor(rand() * realErrors.length)];

    /** @type {Array<object>} */
    const plannedAcks = [];
    if (mode === 0) {
      const targetIdx = Math.floor(rand() * n);
      for (let i = 0; i < n; i += 1) {
        const winId = useWindowIds ? `hw-${trial}-${i}` : undefined;
        if (i === targetIdx) {
          plannedAcks.push({
            requestId: reqId,
            conversationId: targetConv,
            ...(winId ? { hostWindowId: winId } : {}),
            ok: true,
            action: 'submit',
            submitted: true,
            matchedQuestions: 1,
          });
        } else {
          const mismatch = {
            requestId: reqId,
            conversationId: targetConv,
            ...(winId ? { hostWindowId: winId } : {}),
            ok: false,
            error: 'conversation_mismatch',
            reason: `active=${bgConv}, expected=${targetConv}`,
          };
          plannedAcks.push(mismatch);
          // 对抗注入：若带 hostWindowId，有概率同一窗口重复发 1 次 mismatch
          if (winId && rand() < 0.35) {
            plannedAcks.push({ ...mismatch });
          }
        }
      }
    } else if (mode === 1) {
      for (let i = 0; i < n; i += 1) {
        const winId = useWindowIds ? `hw-${trial}-${i}` : undefined;
        const mismatch = {
          requestId: reqId,
          conversationId: targetConv,
          ...(winId ? { hostWindowId: winId } : {}),
          ok: false,
          error: 'conversation_mismatch',
          reason: `active=${bgConv}, expected=${targetConv}`,
        };
        plannedAcks.push(mismatch);
        if (winId && rand() < 0.3) {
          plannedAcks.push({ ...mismatch });
        }
      }
    } else if (mode === 2) {
      const targetIdx = Math.floor(rand() * n);
      for (let i = 0; i < n; i += 1) {
        const winId = useWindowIds ? `hw-${trial}-${i}` : undefined;
        if (i === targetIdx) {
          plannedAcks.push({
            requestId: reqId,
            conversationId: targetConv,
            ...(winId ? { hostWindowId: winId } : {}),
            ok: false,
            error: expectedRealError,
            reason: 'target_window_real_error',
          });
        } else {
          plannedAcks.push({
            requestId: reqId,
            conversationId: targetConv,
            ...(winId ? { hostWindowId: winId } : {}),
            ok: false,
            error: 'conversation_mismatch',
            reason: `active=${bgConv}, expected=${targetConv}`,
          });
        }
      }
    } else if (mode === 3) {
      // 至少 1 个 mismatch，但少于 n 个；若 n===1，强制升为 mode 4 或 2 窗口
      const effectiveN = Math.max(2, n);
      currentDelivered = effectiveN;
      if (!returnDeliveredCount) currentHostClients = effectiveN;
      const sendCount = 1 + Math.floor(rand() * (effectiveN - 1));
      for (let i = 0; i < sendCount; i += 1) {
        const winId = useWindowIds ? `hw-${trial}-${i}` : undefined;
        plannedAcks.push({
          requestId: reqId,
          conversationId: targetConv,
          ...(winId ? { hostWindowId: winId } : {}),
          ok: false,
          error: 'conversation_mismatch',
          reason: `active=${bgConv}, expected=${targetConv}`,
        });
      }
    }

    // Fisher-Yates 确定性洗牌，模拟多窗口乱序并发回执
    for (let i = plannedAcks.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rand() * (i + 1));
      const tmp = plannedAcks[i];
      plannedAcks[i] = plannedAcks[j];
      plannedAcks[j] = tmp;
    }

    const startedAt = Date.now();
    const res = await postAsk(targetConv, {
      requestId: reqId,
      action: 'submit',
      answers: [{ questionIndex: 0, selectedIndices: [0] }],
    }, () => {
      for (const ack of plannedAcks) {
        const delay = rand() < 0.4 ? 0 : 1 + Math.floor(rand() * 3);
        setTimeout(() => svc.resolveAskQuestionAck(ack), delay);
      }
    });
    const elapsedMs = Date.now() - startedAt;
    const ctx = `seed=${SEED} trial=${trial} mode=${mode} n=${currentDelivered} useWindowIds=${useWindowIds} status=${res.statusCode} body=${JSON.stringify(res.json)}`;

    if (mode === 0) {
      assert.equal(res.statusCode, 200, ctx);
      assert.equal(res.json.ok, true, ctx);
      assert.equal(res.json.submitted, true, ctx);
    } else if (mode === 1) {
      assert.equal(res.statusCode, 409, ctx);
      assert.equal(res.json.error, 'conversation_mismatch', ctx);
      assert.ok(elapsedMs < 95, `全员 mismatch 应立刻结算，不能等到超时(${elapsedMs}ms): ${ctx}`);
    } else if (mode === 2) {
      const expectedStatus = expectedRealError === 'ask_driver_exception' ? 503 : 409;
      assert.equal(res.statusCode, expectedStatus, ctx);
      assert.equal(res.json.error, expectedRealError, ctx);
    } else if (mode === 3) {
      assert.equal(res.statusCode, 409, ctx);
      assert.equal(res.json.error, 'conversation_mismatch', ctx);
    } else {
      assert.equal(res.statusCode, 504, ctx);
      assert.equal(res.json.error, 'ask_answer_ack_timeout', ctx);
    }

    assert.equal(svc.getPendingAskAckCount(), 0, `句柄泄漏: ${ctx}`);
  }

  svc.close();
});

