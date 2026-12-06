/**
 * @file Issue #48 / #37 / #36 综合回归测试与确定性种子 PRNG 属性测试。
 */

import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import vm from 'node:vm';
import { deflateRawSync } from 'node:zlib';

import {
  discoverCdpPortCandidates,
  extractDebuggingPortFromCmdline,
  extractUserDataDirFromCmdline,
  parseListeningPortsFromLsof,
  parseListeningPortsFromSs,
  parsePsProcessListOutput,
} from '../src/cdp/cdp-port-discovery.mjs';
import { buildCdpOverlayScript } from '../src/cdp/host-injector.mjs';
import { buildHostTelemetryDeckRuntimeSnippet } from '../src/cdp/host-telemetry-deck-runtime.mjs';
import {
  defaultExtractZip,
  detectAvailableZipTools,
  extractZipBufferWithNode,
  POSIX_ZIP_EXTRACTOR_ORDER,
  sanitizeZipEntryPath,
  selectZipExtractionPlan,
} from '../src/sidecar/asset-pack-manager.mjs';
import { extractSubagentMembersFromTranscript } from '../src/sidecar/mobile-bridge.mjs';
import { createHiveSidecarServer } from '../src/sidecar/server.mjs';
import {
  canTriggerQuotaPoll,
  computeQuotaPollBackoffDelay,
  createLiveQuotaPoller,
  createQuotaPollSchedulerState,
  parseQuotaSummaryResponse,
  reduceQuotaPollState,
  resolveQuotaRpcEndpoints,
} from '../src/telemetry/ls-quota-poller.mjs';
import { createTelemetryAggregator } from '../src/telemetry/telemetry-aggregator.mjs';

function makeTmpDir(prefix = 'gk-backlog-') {
  return mkdtempSync(path.join(os.tmpdir(), prefix));
}

/**
 * 确定性 Mulberry32 PRNG，失败时凭固定种子 100% 复现。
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

function buildTestZip(entries) {
  const localChunks = [];
  const cdChunks = [];
  let offset = 0;

  for (const item of entries) {
    const nameBuf = Buffer.from(item.name, 'utf8');
    const rawData = Buffer.isBuffer(item.data) ? item.data : Buffer.from(String(item.data || ''), 'utf8');
    const method = item.deflate ? 8 : 0;
    const compData = method === 8 ? deflateRawSync(rawData) : rawData;

    const lfh = Buffer.alloc(30);
    lfh.writeUInt32LE(0x04034b50, 0);
    lfh.writeUInt16LE(20, 4);
    lfh.writeUInt16LE(0, 6);
    lfh.writeUInt16LE(method, 8);
    lfh.writeUInt32LE(compData.length, 18);
    lfh.writeUInt32LE(rawData.length, 22);
    lfh.writeUInt16LE(nameBuf.length, 26);
    localChunks.push(lfh, nameBuf, compData);

    const cdfh = Buffer.alloc(46);
    cdfh.writeUInt32LE(0x02014b50, 0);
    cdfh.writeUInt16LE(20, 4);
    cdfh.writeUInt16LE(20, 6);
    cdfh.writeUInt16LE(method, 10);
    cdfh.writeUInt32LE(compData.length, 20);
    cdfh.writeUInt32LE(rawData.length, 24);
    cdfh.writeUInt16LE(nameBuf.length, 28);
    cdfh.writeUInt32LE(offset, 42);
    cdChunks.push(cdfh, nameBuf);

    offset += lfh.length + nameBuf.length + compData.length;
  }

  const cdBuf = Buffer.concat(cdChunks);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(cdBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);

  return Buffer.concat([...localChunks, cdBuf, eocd]);
}

function createDeckDomHarness(initialOverview = null, fetchHandler = null) {
  const elements = new Map();
  const makeEl = (tagName = 'div', id = '') => {
    const attrs = new Map();
    const listeners = new Map();
    const style = { setProperty() {}, removeProperty() {} };
    const classSet = new Set();
    const slotChildren = new Map();
    const el = {
      tagName: tagName.toUpperCase(),
      id,
      style,
      dataset: {},
      children: [],
      isConnected: true,
      _innerHTML: '',
      _textContent: '',
      classList: {
        add: (...cls) => cls.forEach((c) => classSet.add(c)),
        remove: (...cls) => cls.forEach((c) => classSet.delete(c)),
        contains: (c) => classSet.has(c),
        toggle: (c, f) => (f === undefined ? (classSet.has(c) ? classSet.delete(c) : classSet.add(c)) : (f ? classSet.add(c) : classSet.delete(c))),
      },
      setAttribute: (k, v) => {
        attrs.set(k, String(v));
        if (k === 'id') {
          el.id = String(v);
          elements.set(el.id, el);
        }
      },
      getAttribute: (k) => (attrs.has(k) ? attrs.get(k) : null),
      removeAttribute: (k) => attrs.delete(k),
      hasAttribute: (k) => attrs.has(k),
      addEventListener: (ev, fn) => {
        if (!listeners.has(ev)) listeners.set(ev, []);
        listeners.get(ev).push(fn);
      },
      removeEventListener: () => {},
      dispatchEvent: (evObj) => {
        const list = listeners.get(evObj?.type) || [];
        for (const fn of list) fn(evObj);
      },
      appendChild: (child) => {
        child.parentNode = el;
        el.children.push(child);
        if (child.id) elements.set(child.id, child);
        return child;
      },
      remove: () => {
        if (el.id) elements.delete(el.id);
      },
      closest: () => null,
      querySelector: (sel) => {
        const s = String(sel || '');
        const slotM = s.match(/\.(gk-holo-(?:bar|body|foot)-slot)/);
        if (slotM && slotChildren.has(slotM[1])) return slotChildren.get(slotM[1]);
        return null;
      },
      querySelectorAll: () => [],
      getContext: () => null,
      getBoundingClientRect: () => ({ left: 800, top: 8, right: 1120, bottom: 36, width: 320, height: 28 }),
      get innerHTML() {
        if (slotChildren.size > 0) {
          return Array.from(slotChildren.values()).map((c) => c._innerHTML).join('\n');
        }
        return el._innerHTML;
      },
      set innerHTML(v) {
        el._innerHTML = String(v || '');
        const slotMatches = [...el._innerHTML.matchAll(/class="(gk-holo-(?:bar|body|foot)-slot)"/g)];
        if (slotMatches.length > 0) {
          for (const sm of slotMatches) {
            if (!slotChildren.has(sm[1])) {
              slotChildren.set(sm[1], makeEl('div'));
            }
          }
        }
      },
      get textContent() {
        return el._textContent;
      },
      set textContent(v) {
        el._textContent = String(v || '');
      },
    };
    return el;
  };

  const docEl = makeEl('html');
  const headEl = makeEl('head');
  const bodyEl = makeEl('body');
  const composerCard = makeEl('div', 'antigravity.agentSidePanelInputBox');
  composerCard.classList.add('surface-composer-card');
  composerCard.parentElement = bodyEl;
  bodyEl.appendChild(composerCard);
  elements.set('antigravity.agentSidePanelInputBox', composerCard);

  const storage = new Map();
  if (initialOverview) {
    storage.set('gemineko_telemetry_overview_cache_v1', JSON.stringify(initialOverview));
  }

  const sandbox = {
    window: null,
    navigator: { language: 'zh-CN' },
    getComputedStyle: () => ({ overflow: 'visible', position: 'static' }),
    document: {
      hidden: false,
      documentElement: docEl,
      head: headEl,
      body: bodyEl,
      createElement: (tag) => {
        const node = makeEl(tag);
        return new Proxy(node, {
          set(target, prop, value) {
            target[prop] = value;
            if (prop === 'id' && value) {
              elements.set(String(value), target);
            }
            return true;
          },
        });
      },
      getElementById: (id) => elements.get(id) || null,
      querySelector: (sel) => (sel.includes('surface-composer-card') ? composerCard : null),
      querySelectorAll: (sel) => (sel.includes('surface-composer-card') ? [composerCard] : []),
      addEventListener: () => {},
      removeEventListener: () => {},
    },
    localStorage: {
      getItem: (k) => (storage.has(k) ? storage.get(k) : null),
      setItem: (k, v) => storage.set(k, String(v)),
      removeItem: (k) => storage.delete(k),
    },
    fetch: fetchHandler || (async () => ({ ok: false, status: 503, json: async () => null })),
    MutationObserver: undefined,
    ResizeObserver: undefined,
    AbortController,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    requestAnimationFrame: () => 0,
    cancelAnimationFrame: () => {},
    Date,
    Math,
    JSON,
    Number,
    String,
    Array,
    Object,
    Boolean,
    Promise,
    Error,
    encodeURIComponent,
    __geminekoVoice: {},
  };
  sandbox.window = sandbox;
  sandbox.window.addEventListener = () => {};
  sandbox.window.removeEventListener = () => {};
  sandbox.window.innerWidth = 1280;
  sandbox.window.innerHeight = 800;
  sandbox.window.matchMedia = () => ({ matches: false });

  const snippet = `${buildHostTelemetryDeckRuntimeSnippet()}\ninitHostTelemetryDeckEngine;`;
  const factory = vm.runInNewContext(snippet, sandbox);
  return { factory, elements, makeEl };
}

/* ==================== Issue #48 测试 ==================== */

test('Issue #48: parseQuotaSummaryResponse 兼容顶层 groups、真 0% 与防假 0% (null/空串)', () => {
  const nowMs = Date.parse('2026-12-06T12:00:00.000Z');
  const resetIso = '2026-12-06T17:00:00.000Z';

  // 1. 顶层 groups + null remainingFraction 不可转成 0%
  const topLevel = parseQuotaSummaryResponse(
    {
      planTier: 'pro',
      aiCredits: 320,
      groups: [
        {
          displayName: 'Gemini Models',
          buckets: [
            { window: '5h', remainingFraction: 0.72, resetTime: resetIso },
            { window: 'weekly', remainingFraction: null, resetTime: resetIso },
          ],
        },
        {
          displayName: 'Claude and GPT models',
          buckets: [
            { bucketId: 'claude_5h', remainingFraction: 0, resetTime: resetIso },
            { bucketId: 'claude_weekly', remainingFraction: '', resetTime: resetIso },
          ],
        },
      ],
    },
    nowMs,
  );
  assert.ok(topLevel);
  assert.equal(topLevel.planTier, 'pro');
  assert.equal(topLevel.aiCredits, 320);
  assert.equal(topLevel.groups.gemini.fiveHourRemainingPct, 72);
  assert.equal(topLevel.groups.gemini.weeklyRemainingPct, null, 'null 不得被 Number(null) 伪造为 0%');
  assert.equal(topLevel.groups.claude_gpt.fiveHourRemainingPct, 0, '真实 0 必须保留为 0%');
  assert.equal(topLevel.groups.claude_gpt.weeklyRemainingPct, null, '空字符串不得伪造为 0%');

  // 2. 全 null / 无有效配额时返回 null
  const emptyRes = parseQuotaSummaryResponse({
    response: {
      groups: [{ displayName: 'Gemini', buckets: [{ window: '5h', remainingFraction: null }] }],
    },
  }, nowMs);
  assert.equal(emptyRes, null);
});

test('Issue #48: resolveQuotaRpcEndpoints 优先解析 ANTIGRAVITY_LS_ADDRESS 并拦截非回环主机', () => {
  const tmp = makeTmpDir('gk-rpc-ep-');
  try {
    const daemonDir = path.join(tmp, 'daemon');
    mkdirSync(daemonDir, { recursive: true });
    writeFileSync(
      path.join(daemonDir, 'hub_live.json'),
      JSON.stringify({ pid: process.pid, httpPort: 31001, httpsPort: 31002, csrfToken: 'daemon-tok' }),
      'utf8',
    );

    const eps = resolveQuotaRpcEndpoints({
      env: { ANTIGRAVITY_LS_ADDRESS: 'https://127.0.0.1:41001', ANTIGRAVITY_CSRF_TOKEN: 'env-tok' },
      daemonDir,
    });
    assert.equal(eps.length, 3);
    assert.equal(eps[0].source, 'env-ls-address');
    assert.equal(eps[0].port, 41001);
    assert.equal(eps[0].useHttps, true);
    assert.equal(eps[0].headers['x-codeium-csrf-token'], 'env-tok');
    assert.equal(eps[0].headers['x-antigravity-csrf-token'], 'env-tok');
    assert.equal(eps[1].port, 31001);
    assert.equal(eps[2].port, 31002);

    // SSRF 防护：非回环地址必须被忽略
    const ssrfBlocked = resolveQuotaRpcEndpoints({
      env: { ANTIGRAVITY_LS_ADDRESS: 'http://198.51.100.10:8080', ANTIGRAVITY_CSRF_TOKEN: 'evil' },
      daemonDir: '',
    });
    assert.equal(ssrfBlocked.length, 0);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test('Issue #48: Sidecar 后台定时 RPC 自动刷新并通过 /api/host-events SSE 实时推送全息台及清理定时器', async () => {
  const tmp = makeTmpDir('gk-sidecar-quota-');
  let rpcCalls = 0;
  let quotaPct = 0.88;
  const sidecar = await createHiveSidecarServer({
    port: 0,
    enableCdp: false,
    autoDownloadVoicePack: false,
    autoUpdateCheck: false,
    autoWarmTelemetry: false,
    disableStaleCheck: true,
    brainDir: path.join(tmp, 'brain'),
    themeConfigPath: path.join(tmp, 'theme.json'),
    quotaSnapshotPath: path.join(tmp, 'quota.json'),
    runtimeEndpointPath: path.join(tmp, 'runtime-endpoint.json'),
    mobileStorePath: path.join(tmp, 'mobile-store.json'),
    quotaEnv: {
      ANTIGRAVITY_LS_ADDRESS: '127.0.0.1:45555',
      ANTIGRAVITY_CSRF_TOKEN: 'secret-ls-token',
    },
    quotaPollIntervalMs: 1000,
    quotaMinIntervalMs: 50,
    quotaInitialDelayMs: 40,
    quotaTickIntervalMs: 60,
    quotaRpcTransport: async () => {
      rpcCalls += 1;
      return {
        response: {
          groups: [
            {
              displayName: 'Gemini Models',
              buckets: [
                { window: '5h', remainingFraction: quotaPct, resetTime: new Date(Date.now() + 3_600_000).toISOString() },
              ],
            },
            {
              displayName: 'Claude and GPT models',
              buckets: [
                { window: 'weekly', remainingFraction: 0.65, resetTime: new Date(Date.now() + 86_400_000).toISOString() },
              ],
            },
          ],
        },
      };
    },
  });

  const sseCtrl = new AbortController();
  try {
    const events = [];
    const sseRes = await fetch(`${sidecar.origin}/api/host-events?token=${encodeURIComponent(sidecar.sideToken)}`, {
      signal: sseCtrl.signal,
    });
    assert.equal(sseRes.status, 200);
    const reader = sseRes.body.getReader();
    const decoder = new TextDecoder();

    let buf = '';
    let pendingRead = null;
    const waitEvent = async (targetName, timeoutMs = 4000) => {
      const deadline = Date.now() + timeoutMs;
      while (Date.now() < deadline) {
        const hit = events.find((e) => e.event === targetName);
        if (hit) return hit;
        if (!pendingRead) {
          pendingRead = reader.read();
        }
        const remaining = Math.max(10, deadline - Date.now());
        const resChunk = await Promise.race([
          pendingRead.then((r) => {
            pendingRead = null;
            return { kind: 'chunk', ...r };
          }),
          new Promise((r) => setTimeout(() => r({ kind: 'timeout' }), Math.min(100, remaining))),
        ]);
        if (resChunk.kind === 'timeout') continue;
        if (resChunk.done) break;
        if (resChunk.value) {
          buf += decoder.decode(resChunk.value, { stream: true });
          const frames = buf.split('\n\n');
          buf = frames.pop() || '';
          for (const frame of frames) {
            const evMatch = frame.match(/^event:\s*(.+)$/m);
            const dataMatch = frame.match(/^data:\s*(.+)$/m);
            if (evMatch && dataMatch) {
              events.push({ event: evMatch[1].trim(), data: JSON.parse(dataMatch[1]) });
            }
          }
        }
      }
      return null;
    };

    const quotaEvent = await waitEvent('quota-updated', 5000);
    assert.ok(quotaEvent, '后台初始 RPC 拉取后必须自动向 SSE 推送 quota-updated');
    assert.equal(quotaEvent.data.quota.fiveHourRemainingPct, 88);
    assert.equal(quotaEvent.data.quota.groups.claude_gpt.weeklyRemainingPct, 65);
    assert.ok(rpcCalls >= 1);

    // 手动触发 POST /api/telemetry/quota/refresh 立即同步新配额
    quotaPct = 0.54;
    events.length = 0;
    const refreshRes = await sidecar.inject({
      method: 'POST',
      url: '/api/telemetry/quota/refresh',
      headers: { 'x-sidecar-token': sidecar.sideToken },
      body: {},
    });
    assert.equal(refreshRes.statusCode, 200);
    const rJson = refreshRes.json();
    assert.equal(rJson.refreshed, true);
    assert.equal(rJson.quota.fiveHourRemainingPct, 54);

    const quotaEvent2 = await waitEvent('quota-updated', 3000);
    assert.ok(quotaEvent2);
    assert.equal(quotaEvent2.data.quota.fiveHourRemainingPct, 54);
  } finally {
    sseCtrl.abort();
    const callsBeforeClose = rpcCalls;
    await sidecar.close();
    await new Promise((r) => setTimeout(r, 150));
    assert.equal(rpcCalls, callsBeforeClose, 'sidecar.close() 后必须释放 clearInterval，严禁继续轮询');
    rmSync(tmp, { recursive: true, force: true });
  }
});

test('Issue #48: 全息观测台前端识别 stale 过期快照并暴露刷新按钮，点击优先走后台 RPC 且 onQuotaUpdated 实时更新免刷新', async () => {
  const pastReset = Date.now() - 60_000;
  const staleOverview = {
    generatedAt: Date.now() - 7 * 3_600_000,
    current: { model: 'gemini-4-neon', role: 'neon', contextTokens: 1000, contextLimit: 500_000, contextPct: 1 },
    quota: {
      synced: true,
      stale: true,
      activeGroup: 'gemini',
      effectiveRemainingPct: 40,
      fiveHourRemainingPct: 40,
      weeklyRemainingPct: 90,
      fiveHourResetAtMs: pastReset,
      resetAtMs: pastReset,
      observedAtMs: Date.now() - 7 * 3_600_000,
      groups: {
        gemini: {
          synced: true,
          fiveHourRemainingPct: 40,
          weeklyRemainingPct: 90,
          effectiveRemainingPct: 40,
          fiveHourResetAtMs: pastReset,
          resetAtMs: pastReset,
        },
      },
    },
    today: { totalTokens: 0 },
    roles: [],
    velocity: {},
  };

  const fetchCalls = [];
  const futureReset = Date.now() + 4 * 3_600_000;
  const { factory, elements, makeEl } = createDeckDomHarness(staleOverview, async (url) => {
    fetchCalls.push(String(url));
    if (String(url).includes('/api/telemetry/quota/refresh')) {
      return {
        ok: true,
        status: 200,
        json: async () => ({ ok: true, refreshed: true, quota: { synced: true, stale: false, effectiveRemainingPct: 95 } }),
      };
    }
    return {
      ok: true,
      status: 200,
      json: async () => ({
        ...staleOverview,
        quota: {
          synced: true,
          stale: false,
          activeGroup: 'gemini',
          effectiveRemainingPct: 95,
          fiveHourRemainingPct: 95,
          weeklyRemainingPct: 98,
          fiveHourResetAtMs: futureReset,
          resetAtMs: futureReset,
          observedAtMs: Date.now(),
          groups: {
            gemini: {
              synced: true,
              fiveHourRemainingPct: 95,
              weeklyRemainingPct: 98,
              effectiveRemainingPct: 95,
              fiveHourResetAtMs: futureReset,
              resetAtMs: futureReset,
            },
          },
        },
      }),
    };
  });
  const engine = factory({
    server: 'http://127.0.0.1:19876',
    token: 'tok',
    initialConfig: { widgetSlots: { 'telemetry-deck': 'holo-cone' } },
  });

  try {
    // 展开面板以检查 DOM 渲染
    const trig = elements.get('gemineko-telemetry-deck-trigger');
    assert.ok(trig);
    assert.match(trig.getAttribute('data-gk-td-visible-segs') || '', /quota/);

    trig.dispatchEvent({ type: 'click', preventDefault() {}, stopPropagation() {} });
    const panel = elements.get('gemineko-telemetry-deck-panel');
    assert.ok(panel, '点击 Trigger 后应挂载全息面板');
    assert.match(panel.innerHTML, /data-td-sync-quota="1"/, 'stale 过期快照必须重新暴露刷新按钮');
    assert.match(panel.innerHTML, /过期|旧快照|刷新/, 'stale 过期快照必须显示过期与刷新提示');

    // 点击刷新 CTA：必须优先请求 /api/telemetry/quota/refresh 后台 RPC
    const syncBtn = makeEl('button');
    syncBtn.setAttribute('data-td-sync-quota', '1');
    panel.dispatchEvent({
      type: 'click',
      target: { closest: (s) => (s === 'button' ? syncBtn : null) },
      preventDefault() {},
      stopPropagation() {},
    });
    await new Promise((r) => setTimeout(r, 30));
    assert.ok(fetchCalls.some((u) => u.includes('/api/telemetry/quota/refresh')), '点击刷新必须优先调用后台 RPC /api/telemetry/quota/refresh');

    // 同时验证被动推送 onQuotaUpdated 无需刷新网页即可直接更新界面
    engine.onQuotaUpdated({
      synced: true,
      stale: false,
      activeGroup: 'gemini',
      effectiveRemainingPct: 95,
      fiveHourRemainingPct: 95,
      weeklyRemainingPct: 98,
      fiveHourResetAtMs: futureReset,
      resetAtMs: futureReset,
      observedAtMs: Date.now(),
      groups: {
        gemini: {
          synced: true,
          fiveHourRemainingPct: 95,
          weeklyRemainingPct: 98,
          effectiveRemainingPct: 95,
          fiveHourResetAtMs: futureReset,
          resetAtMs: futureReset,
        },
      },
    });
    assert.match(trig.innerHTML, /95%/, '收到 SSE quota-updated 后无需刷新页面即可更新额度百分比');
    assert.match(panel.innerHTML, /95%/, '全息面板应同步刷新最新配额百分比');
    assert.doesNotMatch(panel.innerHTML, /data-td-sync-quota="1"/, '新鲜未过期快照不再弹出过期刷新 CTA');
    assert.doesNotThrow(() => new Function(buildCdpOverlayScript('http://127.0.0.1:19876', '', { sideToken: 't' })));
  } finally {
    engine.unmount();
  }
});

test('PBT #1 [Issue #48]: 后台配额 RPC 轮询节流与指数退避状态机不变量（150 组确定性种子 PRNG）', () => {
  const SEED = 2026120648;
  const rng = createPrng(SEED);
  const randInt = (min, max) => min + Math.floor(rng() * (max - min + 1));

  for (let trial = 0; trial < 150; trial += 1) {
    const baseIntervalMs = randInt(10_000, 90_000);
    const minThrottleMs = randInt(1_000, Math.min(20_000, baseIntervalMs));
    const maxBackoffMs = baseIntervalMs * randInt(4, 16);

    let state = createQuotaPollSchedulerState({
      baseIntervalMs,
      minThrottleMs,
      maxBackoffMs,
    });
    let nowMs = 1_765_000_000_000;

    for (let step = 0; step < 25; step += 1) {
      nowMs += randInt(100, baseIntervalMs * 3);
      const force = rng() < 0.2;
      const check = canTriggerQuotaPoll(state, nowMs, { force });

      if (state.inFlight) {
        assert.equal(check.allowed, false, `seed=${SEED} trial=${trial}: inFlight 时严禁并发重入`);
        assert.equal(check.reason, 'in_flight');
      } else if (!force && state.lastAttemptAt > 0 && nowMs - state.lastAttemptAt < minThrottleMs) {
        assert.equal(check.allowed, false, `seed=${SEED} trial=${trial}: minThrottle 窗口内必须节流拦截`);
      } else if (!force && state.nextAllowedAt > 0 && nowMs < state.nextAllowedAt) {
        assert.equal(check.allowed, false, `seed=${SEED} trial=${trial}: 退避/周期未到期不得放行`);
      } else {
        assert.equal(check.allowed, true, `seed=${SEED} trial=${trial}: 到期或 force 应当放行`);
      }

      if (check.allowed) {
        const prevFailures = state.consecutiveFailures;
        const prevDelay = state.currentDelayMs;
        state = reduceQuotaPollState(state, { type: 'start', nowMs });
        assert.equal(state.inFlight, true);
        assert.equal(canTriggerQuotaPoll(state, nowMs + 1, { force: true }).allowed, false);

        nowMs += randInt(5, 500);
        const succeed = rng() < 0.4;
        if (succeed) {
          state = reduceQuotaPollState(state, { type: 'success', nowMs });
          assert.equal(state.inFlight, false);
          assert.equal(state.consecutiveFailures, 0);
          assert.equal(state.currentDelayMs, baseIntervalMs);
          assert.equal(state.nextAllowedAt, nowMs + baseIntervalMs);
        } else {
          state = reduceQuotaPollState(state, { type: 'failure', nowMs });
          assert.equal(state.inFlight, false);
          assert.equal(state.consecutiveFailures, prevFailures + 1);
          const expectedDelay = computeQuotaPollBackoffDelay({
            baseIntervalMs,
            maxBackoffMs,
            consecutiveFailures: prevFailures + 1,
          });
          assert.equal(state.currentDelayMs, expectedDelay);
          assert.ok(state.currentDelayMs >= prevDelay || prevFailures === 0, '连续失败延迟必须单调不减');
          assert.ok(state.currentDelayMs <= maxBackoffMs, '退避延迟不得超过上限');
          assert.equal(state.nextAllowedAt, nowMs + expectedDelay);
        }
      }
    }
  }
});

/* ==================== Issue #37 测试 ==================== */

test('Issue #37: 跨平台动态 CDP 端口发现支持 Linux /proc / ss / lsof 与 macOS ps / lsof', () => {
  const tmp = makeTmpDir('gk-cdp-disc-');
  try {
    // 1. Linux: /proc/<pid>/cmdline 含 --remote-debugging-port 与带空格 --user-data-dir
    const procDir = path.join(tmp, 'proc');
    mkdirSync(path.join(procDir, '1201'), { recursive: true });
    mkdirSync(path.join(procDir, '1202'), { recursive: true });
    writeFileSync(
      path.join(procDir, '1201', 'cmdline'),
      '/usr/share/antigravity/antigravity\0--remote-debugging-port=44123\0--user-data-dir=/home/neko/My Antigravity\0',
      'utf8',
    );
    writeFileSync(
      path.join(procDir, '1202', 'cmdline'),
      'node\0/opt/gemineko-hive/sidecars/hive_board/main.mjs\0--port=19876\0',
      'utf8',
    );
    const linuxCands = discoverCdpPortCandidates({
      platform: 'linux',
      env: {},
      homeDir: path.join(tmp, 'empty-home'),
      procDir,
      execCmdFn: () => '',
    });
    assert.equal(linuxCands[0].port, 44123);
    assert.equal(linuxCands[0].source, 'linux-cmdline');

    // 2. Linux: --remote-debugging-port=0 动态分配时通过 ss 提取真实 LISTEN 端口
    const procZero = path.join(tmp, 'proc-zero');
    mkdirSync(path.join(procZero, '2300'), { recursive: true });
    writeFileSync(
      path.join(procZero, '2300', 'cmdline'),
      '/usr/bin/antigravity\0--remote-debugging-port=0\0',
      'utf8',
    );
    const ssOut = [
      'State      Recv-Q Send-Q Local Address:Port Peer Address:Port Process',
      'LISTEN     0      128    192.168.1.50:9999  0.0.0.0:*        users:(("antigravity",pid=2300,fd=11))',
      'LISTEN     0      128    0.0.0.0:39881      0.0.0.0:*        users:(("antigravity",pid=2300,fd=12))',
      'LISTEN     0      128    127.0.0.1:45678    0.0.0.0:*        users:(("antigravity",pid=2300,fd=13))',
    ].join('\n');
    const linuxSsCands = discoverCdpPortCandidates({
      platform: 'linux',
      env: {},
      homeDir: path.join(tmp, 'empty-home'),
      procDir: procZero,
      execCmdFn: (cmd) => (cmd === 'ss' ? ssOut : ''),
    });
    assert.equal(linuxSsCands[0].port, 45678, '回环监听端口应优先于通配端口，且忽略外网地址');
    assert.equal(linuxSsCands[0].source, 'linux-ss');
    assert.ok(linuxSsCands.some((c) => c.port === 39881));
    assert.equal(linuxSsCands.some((c) => c.port === 9999), false);

    // 3. macOS: ps -ax + lsof 提取动态端口
    const macPs = '  8801 /Applications/Antigravity.app/Contents/MacOS/Electron --remote-debugging-port=0 --user-data-dir="/Users/neko/Library/Application Support/Antigravity Custom"\n';
    const macLsof = [
      'p8801',
      'cElectron',
      'n[::1]:52341',
      'n10.0.0.8:55555',
    ].join('\n');
    const macCands = discoverCdpPortCandidates({
      platform: 'darwin',
      env: {},
      homeDir: path.join(tmp, 'empty-home'),
      execCmdFn: (cmd) => (cmd === 'ps' ? macPs : cmd === 'lsof' ? macLsof : ''),
    });
    assert.equal(macCands[0].port, 52341);
    assert.equal(macCands[0].source, 'darwin-lsof');
    assert.equal(macCands.some((c) => c.port === 55555), false);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test('PBT #2 [Issue #37]: Linux/macOS 命令行参数与 ss/lsof 动态 CDP 端口提取不变量（150 组确定性种子 PRNG）', () => {
  const SEED = 2026120637;
  const rng = createPrng(SEED);
  const randInt = (min, max) => min + Math.floor(rng() * (max - min + 1));

  for (let trial = 0; trial < 150; trial += 1) {
    const validPort = randInt(1024, 65535);
    const invalidPortChoices = [0, -1, 65536, 99999, 'abc', ''];
    const useValid = rng() < 0.7;
    const chosenPort = useValid ? validPort : invalidPortChoices[randInt(0, invalidPortChoices.length - 1)];
    const sep = rng() < 0.5 ? '=' : ' ';
    const userDir = `/home/user ${trial}/Antigravity Profile`;
    const cmdline = `/opt/Antigravity/antigravity --user-data-dir="${userDir}" --remote-debugging-port${sep}${chosenPort} --no-sandbox`;

    const extractedPort = extractDebuggingPortFromCmdline(cmdline);
    const extractedDir = extractUserDataDirFromCmdline(cmdline);
    assert.equal(extractedDir, userDir, `seed=${SEED} trial=${trial}: 带空格 user-data-dir 必须完整提取`);
    if (useValid) {
      assert.equal(extractedPort, validPort, `seed=${SEED} trial=${trial}: 合法端口必须精确提取`);
    } else {
      assert.equal(extractedPort, null, `seed=${SEED} trial=${trial}: 非法/0 端口必须返回 null`);
    }

    // ss 与 lsof 提取：回环端口优先，非目标 PID 与非回环地址绝不混入
    const targetPid = randInt(1000, 9000);
    const otherPid = targetPid + randInt(1, 500);
    const loopbackPort = randInt(20000, 40000);
    const wildcardPort = randInt(40001, 60000);
    const externalPort = randInt(10000, 19999);
    const noisePort = randInt(60001, 65000);

    const psOut = [
      `${otherPid} node /tmp/gemineko-hive/sidecars/hive_board/main.mjs`,
      `${targetPid} ${cmdline}`,
    ].join('\n');
    const parsedPs = parsePsProcessListOutput(psOut);
    assert.equal(parsedPs.length, 1);
    assert.equal(parsedPs[0].pid, targetPid);

    const ssOut = [
      `LISTEN 0 128 127.0.0.1:${noisePort} 0.0.0.0:* users:(("other",pid=${otherPid},fd=5))`,
      `LISTEN 0 128 192.168.10.2:${externalPort} 0.0.0.0:* users:(("antigravity",pid=${targetPid},fd=6))`,
      `LISTEN 0 128 0.0.0.0:${wildcardPort} 0.0.0.0:* users:(("antigravity",pid=${targetPid},fd=7))`,
      `LISTEN 0 128 [::1]:${loopbackPort} [::]:* users:(("antigravity",pid=${targetPid},fd=8))`,
    ].join('\n');
    const ssPorts = parseListeningPortsFromSs(ssOut, [targetPid]);
    assert.deepEqual(ssPorts, [loopbackPort, wildcardPort], `seed=${SEED} trial=${trial}: ss 必须仅保留目标 PID 且回环优先`);

    const lsofOut = [
      `COMMAND PID USER FD TYPE DEVICE SIZE/OFF NODE NAME`,
      `other ${otherPid} user 10u IPv4 111 0t0 TCP 127.0.0.1:${noisePort} (LISTEN)`,
      `antigrav ${targetPid} user 11u IPv4 222 0t0 TCP 10.0.0.5:${externalPort} (LISTEN)`,
      `antigrav ${targetPid} user 12u IPv4 333 0t0 TCP *:${wildcardPort} (LISTEN)`,
      `antigrav ${targetPid} user 13u IPv4 444 0t0 TCP 127.0.0.1:${loopbackPort} (LISTEN)`,
    ].join('\n');
    const lsofPorts = parseListeningPortsFromLsof(lsofOut, [targetPid]);
    assert.deepEqual(lsofPorts, [loopbackPort, wildcardPort], `seed=${SEED} trial=${trial}: lsof 必须仅保留目标 PID 且回环优先`);
  }
});

/* ==================== Issue #36 测试 ==================== */

test('Issue #36: Linux busybox unzip 回退与 PATH 工具探测', async () => {
  const tmp = makeTmpDir('gk-zip-busybox-');
  try {
    const zipPath = path.join(tmp, 'sample.zip');
    writeFileSync(zipPath, buildTestZip([{ name: 'a.txt', data: 'ok', deflate: true }]));
    const outDir = path.join(tmp, 'out');
    const tried = [];
    const res = await defaultExtractZip(zipPath, outDir, {
      platform: 'linux',
      spawnFn: async (cmd) => {
        tried.push(cmd);
        if (cmd === 'busybox') return;
        const err = new Error(`spawn ${cmd} ENOENT`);
        err.code = 'ENOENT';
        throw err;
      },
    });
    assert.deepEqual(tried, ['unzip', 'bsdtar', 'python3', 'busybox']);
    assert.equal(res.method, 'busybox');

    const detected = detectAvailableZipTools({
      env: { PATH: ['/usr/local/bin', '/usr/bin'].join(path.delimiter) },
      existsFn: (fp) => fp.endsWith(`${path.sep}python3`) || fp.endsWith(`${path.sep}busybox`),
    });
    assert.equal(detected.has('unzip'), false);
    assert.equal(detected.has('python3'), true);
    assert.equal(detected.has('busybox'), true);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test('PBT #3 [Issue #36]: ZIP 解压回退链选型偏序与路径穿越拦截不变量（150 组确定性种子 PRNG）', async () => {
  const SEED = 2026120636;
  const rng = createPrng(SEED);
  const randInt = (min, max) => min + Math.floor(rng() * (max - min + 1));

  for (let trial = 0; trial < 150; trial += 1) {
    // Property A: 工具子集偏序与 node:zlib 终极兜底不变量
    const avail = new Set();
    for (const tool of POSIX_ZIP_EXTRACTOR_ORDER) {
      if (rng() < 0.5) avail.add(tool);
    }
    const plan = selectZipExtractionPlan({
      platform: rng() < 0.5 ? 'linux' : 'darwin',
      zipPath: `/tmp/pack-${trial}.zip`,
      destDir: `/tmp/out-${trial}`,
      availableTools: avail,
    });
    assert.ok(plan.length >= 1, `seed=${SEED} trial=${trial}: 计划不能为空`);
    assert.equal(plan[plan.length - 1].kind, 'node-zlib', `seed=${SEED} trial=${trial}: 最后一项必须为 node:zlib`);
    const spawnIds = plan.slice(0, -1).map((s) => s.id);
    assert.equal(spawnIds.length, avail.size, `seed=${SEED} trial=${trial}: 外部命令数须与可用工具数一致`);
    let lastOrderIdx = -1;
    for (const id of spawnIds) {
      assert.ok(avail.has(id));
      const idx = POSIX_ZIP_EXTRACTOR_ORDER.indexOf(id);
      assert.ok(idx > lastOrderIdx, `seed=${SEED} trial=${trial}: 回退顺序被破坏`);
      lastOrderIdx = idx;
    }

    // Property B: 路径安全校验拦截各种穿越载荷
    const evilPaths = [
      '../secret.txt',
      'a/../../escape.png',
      'C:\\Windows\\win.ini',
      'D:/escape.txt',
      'sub/file\0.png',
    ];
    for (const evil of evilPaths) {
      const check = sanitizeZipEntryPath(evil);
      assert.equal(check.skip, true, `seed=${SEED} trial=${trial}: 恶意路径 ${evil} 必须被跳过`);
    }
  }

  // Property C: 真实 ZIP 生成与 node:zlib 解压还原不变量
  const tmp = makeTmpDir('gk-zip-pbt-');
  try {
    for (let trial = 0; trial < 40; trial += 1) {
      const subDir = path.join(tmp, `t-${trial}`);
      const count = randInt(1, 5);
      const entries = [];
      const expected = [];
      for (let i = 0; i < count; i += 1) {
        const name = `dir${i}/file-${i}.bin`;
        const content = `payload-${trial}-${i}-` + 'x'.repeat(randInt(10, 120));
        entries.push({ name, data: content, deflate: rng() < 0.6 });
        expected.push({ name, content });
      }
      entries.push({ name: `../escape-${trial}.txt`, data: 'bad', deflate: false });
      const buf = buildTestZip(entries);
      const extracted = extractZipBufferWithNode(buf, subDir);
      assert.equal(extracted, count);
      assert.equal(existsSync(path.join(tmp, `escape-${trial}.txt`)), false);
      for (const item of expected) {
        assert.equal(readFileSync(path.join(subDir, item.name), 'utf8'), item.content);
      }
    }
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test('PBT #4 [Swarm 子代理聚合]: extractSubagentMembersFromTranscript 状态判定、上限截断与容错不变量（120 组确定性种子 PRNG）', () => {
  const SEED = 2026120699;
  const rng = createPrng(SEED);
  const randInt = (min, max) => min + Math.floor(rng() * (max - min + 1));

  for (let trial = 0; trial < 120; trial += 1) {
    const n = randInt(1, 16);
    const maxMembers = randInt(3, 12);
    const lines = [];
    const expectedStates = [];
    for (let i = 0; i < n; i += 1) {
      const hex = (trial * 100 + i).toString(16).padStart(12, '0');
      const cid = `11111111-2222-3333-4444-${hex}`;
      const callId = `call-${trial}-${i}`;
      const role = `Worker-${i}`;
      const isDone = rng() < 0.5;
      lines.push(JSON.stringify({
        toolCalls: [{
          id: callId,
          name: 'invoke_subagent',
          args: { Role: role, Model: 'flash', Prompt: `执行任务 ${i}` },
        }],
      }));
      lines.push(JSON.stringify({
        toolCallId: callId,
        output: `Created the following subagent:\n{"conversationId":"${cid}"}`,
      }));
      if (isDone) {
        lines.push(`{"text":"[Message] sender=${cid} content=done"}`);
      }
      expectedStates.push({ name: role, state: isDone ? 'done' : 'working' });
    }
    lines.push('{corrupted json line');
    const out = extractSubagentMembersFromTranscript(lines.join('\n'), maxMembers);
    assert.ok(out.length <= maxMembers, `seed=${SEED} trial=${trial}: 不得超过上限 ${maxMembers}`);
    const tailExpected = expectedStates.slice(-maxMembers);
    assert.equal(out.length, tailExpected.length);
    for (let k = 0; k < tailExpected.length; k += 1) {
      assert.equal(out[k].name, tailExpected[k].name);
      assert.equal(out[k].state, tailExpected[k].state);
      assert.equal(out[k].model, 'flash');
    }
  }
});
