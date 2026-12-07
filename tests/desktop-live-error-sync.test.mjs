import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { extractTrajectoryErrorEntries } from '../src/sidecar/desktop-live.mjs';
import { createHiveSidecarServer } from '../src/sidecar/server.mjs';

/**
 * 确定性 32 位 PRNG（Mulberry32），确保 PBT 可完全复现。
 * @param {number} seed
 * @returns {() => number}
 */
function createRng(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randomChoice(rng, arr) {
  return arr[Math.floor(rng() * arr.length)];
}

function randomAsciiId(rng, len = 12) {
  const chars = 'abcdef0123456789-';
  let out = '';
  for (let i = 0; i < len; i += 1) {
    out += chars[Math.floor(rng() * chars.length)];
  }
  return out;
}

function makeSandbox() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'gk-err-sync-'));
  const appDataDir = path.join(root, 'app-data');
  const projectsDir = path.join(root, 'projects');
  fs.mkdirSync(appDataDir, { recursive: true });
  fs.mkdirSync(projectsDir, { recursive: true });
  return {
    root,
    appDataDir,
    projectsDir,
    cleanup() {
      fs.rmSync(root, { recursive: true, force: true });
    },
  };
}

async function pairClient(srv) {
  const startRes = await srv.inject({ method: 'POST', url: '/api/mobile/pair/start' });
  assert.equal(startRes.statusCode, 200);
  const startJson = startRes.json();

  const exRes = await srv.inject({
    method: 'POST',
    url: '/api/mobile/pair/exchange',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      code: startJson.code,
      deviceId: 'pixel-err-sync',
      deviceName: 'Pixel ErrSync',
    }),
  });
  assert.equal(exRes.statusCode, 200);
  const { token } = exRes.json();
  return { Authorization: `Bearer ${token}` };
}

function openSse(url, headers) {
  return new Promise((resolve, reject) => {
    const req = http.get(url, { headers }, (res) => {
      const events = [];
      let buffer = '';
      const waiters = [];
      const flushWaiters = () => {
        for (let i = waiters.length - 1; i >= 0; i -= 1) {
          const w = waiters[i];
          const found = events.find(w.predicate);
          if (found) {
            clearTimeout(w.timer);
            waiters.splice(i, 1);
            w.resolve(found);
          }
        }
      };

      res.setEncoding('utf8');
      res.on('data', (chunk) => {
        buffer += chunk.replace(/\r\n/g, '\n');
        let idx;
        while ((idx = buffer.indexOf('\n\n')) !== -1) {
          const raw = buffer.slice(0, idx);
          buffer = buffer.slice(idx + 2);
          let evtName = 'message';
          const dataLines = [];
          for (const line of raw.split('\n')) {
            if (!line || line.startsWith(':')) continue;
            if (line.startsWith('event:')) evtName = line.slice(6).trim();
            else if (line.startsWith('data:')) dataLines.push(line.slice(5).trim());
          }
          if (dataLines.length > 0) {
            let parsed = null;
            try { parsed = JSON.parse(dataLines.join('\n')); } catch {}
            events.push({ event: evtName, data: parsed });
            flushWaiters();
          }
        }
      });

      resolve({
        events,
        waitFor(predicate, timeoutMs = 4000) {
          const existing = events.find(predicate);
          if (existing) return Promise.resolve(existing);
          return new Promise((resWait, rejWait) => {
            const timer = setTimeout(() => {
              rejWait(new Error(`SSE waitFor timeout (${timeoutMs}ms), seen=${JSON.stringify(events)}`));
            }, timeoutMs);
            waiters.push({ predicate, resolve: resWait, reject: rejWait, timer });
          });
        },
        close() {
          try { req.destroy(); } catch {}
        },
      });
    });
    req.on('error', reject);
  });
}

test('PBT: extractTrajectoryErrorEntries 对任意轨迹与 afterStep 严格满足去重、升序、越界过滤与非空契约 (>=120 trials)', () => {
  const seed = 20261207;
  const rng = createRng(seed);
  const errorMessages = [
    'Error Unknown: Agent execution terminated due to error.',
    'Model execution timed out while streaming response.',
    '   ',
    '',
    'RESOURCE_EXHAUSTED: Context window exceeded.',
  ];
  const nonErrorTypes = [
    'CORTEX_STEP_TYPE_USER_INPUT',
    'CORTEX_STEP_TYPE_PLANNER_RESPONSE',
    'CORTEX_STEP_TYPE_RUN_COMMAND',
  ];

  for (let trial = 0; trial < 120; trial += 1) {
    const stepCount = 1 + Math.floor(rng() * 14);
    const steps = [];
    const expectedErrSteps = new Map();
    const afterStep = Math.floor(rng() * 10) - 2;

    for (let i = 0; i < stepCount; i += 1) {
      const idxVariant = Math.floor(rng() * 4);
      const rawIdx = idxVariant === 0 ? i : idxVariant === 1 ? i * 2 : idxVariant === 2 ? Math.max(0, i - 1) : undefined;
      const effectiveIdx = rawIdx !== undefined ? rawIdx : i;

      const isErr = rng() < 0.45;
      if (!isErr) {
        steps.push({
          ...(rawIdx !== undefined ? (rng() < 0.5 ? { stepIndex: rawIdx } : { step_index: rawIdx }) : {}),
          type: randomChoice(rng, nonErrorTypes),
          status: 'CORTEX_STEP_STATUS_DONE',
          plannerResponse: { response: 'ok' },
        });
        continue;
      }

      const errText = randomChoice(rng, errorMessages);
      const errId = rng() < 0.7 ? `err-${randomAsciiId(rng, 10)}` : '';
      const shape = Math.floor(rng() * 4);
      const stepObj = {
        ...(rawIdx !== undefined ? (rng() < 0.5 ? { stepIndex: rawIdx } : { step_index: rawIdx }) : {}),
        type: shape === 3 ? 'CORTEX_STEP_TYPE_GENERIC' : 'CORTEX_STEP_TYPE_ERROR_MESSAGE',
        status: shape === 3 ? 'CORTEX_STEP_STATUS_ERROR' : 'CORTEX_STEP_STATUS_DONE',
      };

      if (shape === 0) {
        stepObj.errorMessage = {
          ...(errId ? { errorId: errId } : {}),
          error: { userErrorMessage: errText, shortError: 'short fallback' },
        };
      } else if (shape === 1) {
        stepObj.errorMessage = {
          message: errText,
          error: errId ? { errorId: errId, modelErrorMessage: errText } : { modelErrorMessage: errText },
        };
      } else if (shape === 2) {
        stepObj.error = { message: errText, ...(errId ? { errorId: errId } : {}) };
      } else {
        stepObj.message = errText.trim() || 'step error fallback';
        if (errId) stepObj.metadata = { errorId: errId };
      }

      steps.push(stepObj);
      if (effectiveIdx > afterStep) {
        expectedErrSteps.set(effectiveIdx, { errId });
      }
    }

    const wrapShape = trial % 2 === 0 ? { trajectory: { steps } } : { steps };
    const entries = extractTrajectoryErrorEntries(wrapShape, afterStep);
    const context = JSON.stringify({ trial, seed, afterStep, stepCount });

    assert.equal(
      entries.length,
      expectedErrSteps.size,
      `错误条数不匹配 ${context} -> got=${entries.length}, want=${expectedErrSteps.size}`,
    );

    let prevIdx = afterStep;
    for (const entry of entries) {
      assert.ok(entry.stepIndex > prevIdx, `必须严格升序且 > afterStep ${context}`);
      prevIdx = entry.stepIndex;
      assert.equal(entry.role, 'assistant', context);
      assert.equal(entry.kind, 'error', context);
      assert.equal(entry.status, 'ERROR', context);
      assert.ok(typeof entry.text === 'string' && entry.text.trim().length > 0, context);
      const expectedMeta = expectedErrSteps.get(entry.stepIndex);
      if (expectedMeta?.errId) {
        assert.ok(entry.text.includes(expectedMeta.errId), `应保留 errorId=${expectedMeta.errId} ${context}`);
      }
    }
  }
});

test('真实故障 E2E: transcript.jsonl 缺席 Error Unknown 时 HTTP 快照与 SSE 流均实时补抓错误并推送 RUN_STATE_ERROR', async () => {
  const sandbox = makeSandbox();
  const convId = 'e8d7c79e-82eb-41d2-ab68-2af8ae796780';
  const logsDir = path.join(sandbox.appDataDir, 'brain', convId, '.system_generated', 'logs');
  fs.mkdirSync(logsDir, { recursive: true });
  fs.writeFileSync(
    path.join(logsDir, 'transcript.jsonl'),
    `${JSON.stringify({
      step_index: 3265,
      source: 'MODEL',
      type: 'PLANNER_RESPONSE',
      status: 'DONE',
      model: 'gemini-4-neon-medium',
      content: '等两端构建测试回报后，立刻自动推送到你手机验收！',
    })}\n`,
    'utf8',
  );

  // 模拟 SSE 先处于 RUNNING，随后 Agent 崩溃退回 IDLE 且错误仅存在于 GetCascadeTrajectory
  let phase = 'running';
  const fetchMock = async (url, init) => {
    const target = String(url || '');
    if (target.endsWith('/product.v1.ConversationService/GetConversation')) {
      return {
        ok: true,
        status: 200,
        async json() {
          return {
            state: { runState: phase === 'running' ? 'RUN_STATE_RUNNING' : 'RUN_STATE_IDLE' },
          };
        },
      };
    }
    if (target.endsWith('/exa.language_server_pb.LanguageServerService/GetCascadeTrajectory')) {
      const parsed = JSON.parse(String(init?.body || '{}'));
      assert.equal(parsed.cascadeId, convId);
      const steps = phase === 'running'
        ? [{ stepIndex: 3265, type: 'CORTEX_STEP_TYPE_PLANNER_RESPONSE', status: 'CORTEX_STEP_STATUS_DONE' }]
        : [
            { stepIndex: 3265, type: 'CORTEX_STEP_TYPE_PLANNER_RESPONSE', status: 'CORTEX_STEP_STATUS_DONE' },
            {
              stepIndex: 3266,
              type: 'CORTEX_STEP_TYPE_ERROR_MESSAGE',
              status: 'CORTEX_STEP_STATUS_ERROR',
              errorMessage: {
                errorId: 'f04e2b54-645d-4530-bff5-04d6aaa51a7a-3266',
                error: {
                  userErrorMessage: 'Error Unknown: Agent execution terminated due to error.',
                },
              },
            },
          ];
      return {
        ok: true,
        status: 200,
        async json() {
          return { trajectory: { steps } };
        },
      };
    }
    return { ok: false, status: 404, async json() { return {}; } };
  };

  let srv = null;
  let sse = null;
  try {
    srv = await createHiveSidecarServer({
      port: 0,
      enableCdp: false,
      disableNetwork: true,
      disableStaleCheck: true,
      autoHealNativePatch: false,
      autoWarmTelemetry: false,
      autoUpdateCheck: false,
      autoDownloadVoicePack: false,
      themeConfigPath: path.join(sandbox.root, 'theme-config.json'),
      themePacksDir: path.join(sandbox.root, 'installed-themes'),
      widgetPacksDir: path.join(sandbox.root, 'installed-widgets'),
      runtimeEndpointPath: path.join(sandbox.root, 'runtime-endpoint.json'),
      mobileStorePath: path.join(sandbox.root, 'mobile-bridge-state.json'),
      githubCachePath: path.join(sandbox.root, 'github-cache.json'),
      spriteCacheDir: path.join(sandbox.root, 'sprite-cache'),
      quotaSnapshotPath: path.join(sandbox.root, 'quota-snapshot.json'),
      appDataDirs: [sandbox.appDataDir],
      desktopLiveOptions: {
        projectsDir: sandbox.projectsDir,
        env: {
          ...process.env,
          ANTIGRAVITY_LS_ADDRESS: '127.0.0.1:42100',
          ANTIGRAVITY_CSRF_TOKEN: 'test-csrf',
        },
        discoverHubFn: () => null,
        fetchImpl: fetchMock,
        allowNetworkWhenDisabled: true,
        pollIntervalMs: 120,
      },
    });
    const authHeader = await pairClient(srv);

    // 1. 先验证 SSE：在 RUNNING 阶段建流，随后桌面崩溃退回 IDLE，SSE 必须立即补抓并下发错误
    sse = await openSse(
      `${srv.origin}/api/mobile/desktop/sessions/${convId}/stream?afterStep=3265`,
      authHeader,
    );
    await sse.waitFor((e) => e.event === 'ready');
    await sse.waitFor((e) => e.event === 'run_state' && e.data?.runState === 'RUN_STATE_RUNNING');

    phase = 'crashed';
    const errDelta = await sse.waitFor(
      (e) =>
        e.event === 'transcript_delta' &&
        Array.isArray(e.data?.entries) &&
        e.data.entries.some((entry) => entry.kind === 'error' && entry.stepIndex === 3266),
    );
    assert.equal(errDelta.data.runState, 'RUN_STATE_ERROR');
    const pushedEntry = errDelta.data.entries.find((e) => e.stepIndex === 3266);
    assert.ok(pushedEntry.text.includes('Agent execution terminated due to error.'));
    assert.ok(pushedEntry.text.includes('f04e2b54-645d-4530-bff5-04d6aaa51a7a-3266'));
    assert.ok(pushedEntry.text.includes('/compact'));

    const errRunStateEvt = await sse.waitFor(
      (e) => e.event === 'run_state' && e.data?.runState === 'RUN_STATE_ERROR',
    );
    assert.ok(errRunStateEvt);

    // 2. 再验证 HTTP /transcript 快照：断线重拉也能补抓该 3266 错误步骤并返回 RUN_STATE_ERROR
    const snapRes = await srv.inject({
      method: 'GET',
      url: `/api/mobile/desktop/sessions/${convId}/transcript?afterStep=3264&limit=120`,
      headers: authHeader,
    });
    assert.equal(snapRes.statusCode, 200);
    const snapJson = snapRes.json();
    assert.equal(snapJson.ok, true);
    assert.equal(snapJson.runState, 'RUN_STATE_ERROR');
    assert.equal(snapJson.lastStepIndex, 3266);
    const snapErr = snapJson.entries.find((e) => e.stepIndex === 3266 && e.kind === 'error');
    assert.ok(snapErr);
    assert.ok(snapErr.text.includes('f04e2b54-645d-4530-bff5-04d6aaa51a7a-3266'));
  } finally {
    sse?.close();
    if (srv) await srv.close();
    sandbox.cleanup();
  }
});
