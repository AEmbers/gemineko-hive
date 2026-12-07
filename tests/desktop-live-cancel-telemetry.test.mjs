import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { aggregateDesktopConversationTelemetry } from '../src/sidecar/desktop-live.mjs';
import { createHiveSidecarServer } from '../src/sidecar/server.mjs';

function makeTempSandbox() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'gemineko-cancel-telemetry-test-'));
  const appDataDir = path.join(root, 'app-data');
  const projectsDir = path.join(root, 'gemini-config', 'projects');
  fs.mkdirSync(appDataDir, { recursive: true });
  fs.mkdirSync(projectsDir, { recursive: true });
  return {
    root,
    appDataDir,
    projectsDir,
    themeConfigPath: path.join(root, 'theme-config.json'),
    themePacksDir: path.join(root, 'installed-themes'),
    widgetPacksDir: path.join(root, 'installed-widgets'),
    runtimeEndpointPath: path.join(root, 'runtime-endpoint.json'),
    mobileStorePath: path.join(root, 'mobile-bridge-state.json'),
    githubCachePath: path.join(root, 'github-cache.json'),
    spriteCacheDir: path.join(root, 'sprite-cache'),
    quotaSnapshotPath: path.join(root, 'quota-snapshot.json'),
    cleanup() {
      fs.rmSync(root, { recursive: true, force: true });
    },
  };
}

async function startIsolatedServer(sandbox, extraOptions = {}) {
  const { desktopLiveOptions: extraDesktopLiveOptions, ...restExtra } = extraOptions;
  return createHiveSidecarServer({
    port: 0,
    enableCdp: false,
    disableNetwork: true,
    disableStaleCheck: true,
    autoHealNativePatch: false,
    autoWarmTelemetry: false,
    autoUpdateCheck: false,
    autoDownloadVoicePack: false,
    themeConfigPath: sandbox.themeConfigPath,
    themePacksDir: sandbox.themePacksDir,
    widgetPacksDir: sandbox.widgetPacksDir,
    runtimeEndpointPath: sandbox.runtimeEndpointPath,
    mobileStorePath: sandbox.mobileStorePath,
    githubCachePath: sandbox.githubCachePath,
    spriteCacheDir: sandbox.spriteCacheDir,
    quotaSnapshotPath: sandbox.quotaSnapshotPath,
    appDataDirs: [sandbox.appDataDir],
    ...restExtra,
    desktopLiveOptions: {
      projectsDir: sandbox.projectsDir,
      ...(extraDesktopLiveOptions && typeof extraDesktopLiveOptions === 'object' ? extraDesktopLiveOptions : {}),
    },
  });
}

async function pairMobileClient(srv, device = { deviceId: 'pixel-cancel-telemetry', deviceName: 'Pixel Telemetry' }) {
  const startRes = await srv.inject({ method: 'POST', url: '/api/mobile/pair/start' });
  assert.equal(startRes.statusCode, 200);
  const startJson = startRes.json();

  const exRes = await srv.inject({
    method: 'POST',
    url: '/api/mobile/pair/exchange',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      code: startJson.code,
      deviceId: device.deviceId,
      deviceName: device.deviceName,
    }),
  });
  assert.equal(exRes.statusCode, 200);
  const exJson = exRes.json();
  return {
    token: exJson.token,
    authHeader: { Authorization: `Bearer ${exJson.token}` },
  };
}

function writeTranscriptFile(appDataDir, convId, rows) {
  const logsDir = path.join(appDataDir, 'brain', convId, '.system_generated', 'logs');
  fs.mkdirSync(logsDir, { recursive: true });
  const logPath = path.join(logsDir, 'transcript.jsonl');
  const content = rows.map((r) => JSON.stringify(r)).join('\n') + '\n';
  fs.writeFileSync(logPath, content, 'utf8');
  return logPath;
}

/**
 * 确定性种子 PRNG（Mulberry32），用于属性测试可复现生成。
 * @param {number} seed
 */
function createSeededRng(seed) {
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

function assertTelemetryInvariants(res, label = '') {
  const numericFields = [
    'inputTokens',
    'outputTokens',
    'cachedTokens',
    'totalTokens',
    'mainInputTokens',
    'mainOutputTokens',
    'mainCachedTokens',
    'subagentInputTokens',
    'subagentOutputTokens',
    'subagentCachedTokens',
    'subagentCount',
    'tokensPerSec',
    'ttftMs',
    'turnCount',
    'messageCount',
    'toolCallCount',
    'updatedAt',
  ];
  assert.equal(res.ok, true, `${label}: ok 必须为 true`);
  assert.equal(res.source, 'desktop_live', `${label}: source 必须为 desktop_live`);
  for (const field of numericFields) {
    const val = res[field];
    assert.equal(typeof val, 'number', `${label}: ${field} 必须为 number`);
    assert.ok(Number.isFinite(val), `${label}: ${field} 必须有限 (${val})`);
    assert.ok(val >= 0, `${label}: ${field} 不得为负 (${val})`);
  }
  assert.equal(
    res.inputTokens,
    res.mainInputTokens + res.subagentInputTokens,
    `${label}: inputTokens === mainInputTokens + subagentInputTokens`,
  );
  assert.equal(
    res.outputTokens,
    res.mainOutputTokens + res.subagentOutputTokens,
    `${label}: outputTokens === mainOutputTokens + subagentOutputTokens`,
  );
  assert.equal(
    res.cachedTokens,
    res.mainCachedTokens + res.subagentCachedTokens,
    `${label}: cachedTokens === mainCachedTokens + subagentCachedTokens`,
  );
  assert.equal(
    res.totalTokens,
    res.inputTokens + res.outputTokens,
    `${label}: totalTokens === inputTokens + outputTokens`,
  );
  assert.ok(res.mainCachedTokens <= res.mainInputTokens, `${label}: mainCachedTokens <= mainInputTokens`);
  assert.ok(res.subagentCachedTokens <= res.subagentInputTokens, `${label}: subagentCachedTokens <= subagentInputTokens`);
  assert.ok(res.cachedTokens <= res.inputTokens, `${label}: cachedTokens <= inputTokens`);
}

test('纯函数单测：aggregateDesktopConversationTelemetry 兼容多格式 usage、去重 generatorMetadata 并精确聚合主/子代理', () => {
  const duplicateResponseId = 'resp-dup-001';
  const trajectory = {
    status: 'CASCADE_RUN_STATUS_IDLE',
    trajectory: {
      generatorMetadata: [
        // 此条与 step[1].metadata.generatorMetadata 共享同一 responseId，必须去重不双算
        {
          stepIndices: [1],
          chatModel: {
            usage: {
              apiProvider: 'ANTHROPIC',
              responseId: duplicateResponseId,
              inputTokens: 1200,
              cacheReadTokens: 800,
              cacheWriteTokens: 100,
              outputTokens: 300,
            },
            streamingDuration: '3.0s',
            timeToFirstToken: '0.45s',
          },
        },
        // 仅出现在顶层 generatorMetadata 的第二轮模型调用（Gemini usageMetadata 格式）
        {
          stepIndices: [3],
          chatModel: {
            usage: {
              apiProvider: 'GOOGLE',
              responseId: 'resp-top-only-002',
              promptTokenCount: 2500,
              cachedContentTokenCount: 1500,
              candidatesTokenCount: 400,
            },
            streamingDuration: { seconds: 4, nanos: 0 },
            timeToFirstToken: { seconds: 0, nanos: 350_000_000 },
          },
        },
      ],
      steps: [
        {
          type: 'CORTEX_STEP_TYPE_USER_INPUT',
          createdAt: '2026-12-07T02:00:00.000Z',
        },
        {
          type: 'CORTEX_STEP_TYPE_PLANNER_RESPONSE',
          createdAt: '2026-12-07T02:00:05.000Z',
          metadata: {
            generatorMetadata: {
              chatModel: {
                usage: {
                  apiProvider: 'ANTHROPIC',
                  responseId: duplicateResponseId,
                  inputTokens: 1200,
                  cacheReadTokens: 800,
                  cacheWriteTokens: 100,
                  outputTokens: 300,
                },
                streamingDuration: '3.0s',
                timeToFirstToken: '0.45s',
              },
            },
          },
          plannerResponse: {
            response: '正在检索代码',
            toolCalls: [{ name: 'view_file', args: { Path: 'a.mjs' } }],
          },
        },
        {
          type: 'CORTEX_STEP_TYPE_INVOKE_SUBAGENT',
          createdAt: '2026-12-07T02:00:08.000Z',
          metadata: {
            subagent: {
              conversationId: 'sub-inline-11111111',
              inputTokens: 900,
              cachedTokens: 500,
              outputTokens: 150,
            },
          },
        },
        {
          type: 'CORTEX_STEP_TYPE_PLANNER_RESPONSE',
          createdAt: '2026-12-07T02:00:12.000Z',
          plannerResponse: {
            response: '已完成。',
            toolCalls: [
              { name: 'edit_file', args: {} },
              { name: 'run_command', args: {} },
            ],
          },
        },
      ],
    },
  };

  const externalSubagents = [
    // 与内嵌 subagent 同 ID，去重不重复累加
    { conversationId: 'sub-inline-11111111', inputTokens: 900, cachedTokens: 500, outputTokens: 150 },
    // 第二个真实外部子代理（parseTranscriptFile 摘要格式）
    {
      conversationId: 'sub-file-22222222',
      sessionInputTokens: 300,
      sessionCacheReadTokens: 700,
      sessionCacheWriteTokens: 50,
      sessionOutputTokens: 200,
      latestTsMs: Date.parse('2026-12-07T02:00:15.000Z'),
    },
  ];

  const agg = aggregateDesktopConversationTelemetry(trajectory, externalSubagents, {
    conversationId: 'main-conv-12345678',
  });

  assertTelemetryInvariants(agg, 'mixed-trajectory');
  assert.equal(agg.conversationId, 'main-conv-12345678');
  // 主代理：step1 (1200+800+100=2100 in, 800 cached, 300 out) + top2 (2500 in, 1500 cached, 400 out)
  assert.equal(agg.mainInputTokens, 4600);
  assert.equal(agg.mainCachedTokens, 2300);
  assert.equal(agg.mainOutputTokens, 700);
  // 子代理：inline1 (900 in, 500 cached, 150 out) + file2 (300+700+50=1050 in, 700 cached, 200 out)
  assert.equal(agg.subagentCount, 2);
  assert.equal(agg.subagentInputTokens, 1950);
  assert.equal(agg.subagentCachedTokens, 1200);
  assert.equal(agg.subagentOutputTokens, 350);
  // 合计
  assert.equal(agg.inputTokens, 6550);
  assert.equal(agg.cachedTokens, 3500);
  assert.equal(agg.outputTokens, 1050);
  assert.equal(agg.totalTokens, 7600);
  // 速率与 TTFT：(300+400) / (3+4)s = 100.0 tok/s；TTFT=(450+350)/2 = 400ms
  assert.equal(agg.tokensPerSec, 100);
  assert.equal(agg.ttftMs, 400);
  assert.equal(agg.turnCount, 1);
  assert.equal(agg.messageCount, 3);
  assert.equal(agg.toolCallCount, 3);
  assert.equal(agg.updatedAt, Date.parse('2026-12-07T02:00:15.000Z'));
});

test('属性测试 1 (150 次确定性 PRNG)：任意随机有效轨迹与子代理满足非负有限、精确守恒与严格单调性', () => {
  const ITERATIONS = 150;
  for (let i = 0; i < ITERATIONS; i += 1) {
    const seed = 0x20261207 + i * 97;
    const rng = createSeededRng(seed);
    const stepCount = randInt(rng, 1, 14);
    const steps = [];
    let baseTs = 1796600000000 + randInt(rng, 0, 100_000);

    for (let s = 0; s < stepCount; s += 1) {
      baseTs += randInt(rng, 200, 15_000);
      const kind = randInt(rng, 0, 3);
      if (kind === 0) {
        steps.push({
          type: 'CORTEX_STEP_TYPE_USER_INPUT',
          createdAt: new Date(baseTs).toISOString(),
        });
      } else if (kind === 1) {
        const useGemini = rng() < 0.5;
        const inTok = randInt(rng, 0, 20_000);
        const cacheTok = randInt(rng, 0, 15_000);
        const outTok = randInt(rng, 1, 3_000);
        const durSec = Number((0.5 + rng() * 12).toFixed(2));
        const ttftSec = Number((rng() * Math.min(durSec, 3)).toFixed(3));
        const toolCnt = randInt(rng, 0, 3);
        const toolCalls = Array.from({ length: toolCnt }, (_, ti) => ({ name: `tool_${ti}` }));

        if (useGemini) {
          steps.push({
            type: 'CORTEX_STEP_TYPE_PLANNER_RESPONSE',
            createdAt: new Date(baseTs).toISOString(),
            metadata: {
              generatorMetadata: {
                chatModel: {
                  usage: {
                    responseId: `g-${seed}-${s}`,
                    promptTokenCount: inTok + cacheTok,
                    cachedContentTokenCount: cacheTok,
                    candidatesTokenCount: outTok,
                  },
                  streamingDuration: `${durSec}s`,
                  timeToFirstToken: `${ttftSec}s`,
                },
              },
            },
            plannerResponse: { response: 'ok', toolCalls },
          });
        } else {
          steps.push({
            type: 'CORTEX_STEP_TYPE_PLANNER_RESPONSE',
            createdAt: new Date(baseTs).toISOString(),
            usage: {
              inputTokens: inTok,
              cacheReadTokens: cacheTok,
              outputTokens: outTok,
            },
            durationMs: Math.round(durSec * 1000),
            ttftMs: Math.round(ttftSec * 1000),
            plannerResponse: { response: 'ok', toolCalls },
          });
        }
      } else if (kind === 2) {
        steps.push({
          type: 'CORTEX_STEP_TYPE_RUN_COMMAND',
          createdAt: new Date(baseTs).toISOString(),
        });
      } else {
        steps.push({
          type: 'CORTEX_STEP_TYPE_INVOKE_SUBAGENT',
          createdAt: new Date(baseTs).toISOString(),
          subagent: {
            conversationId: `sub-inline-${seed}-${s}`,
            inputTokens: randInt(rng, 0, 8000),
            cachedTokens: randInt(rng, 0, 4000),
            outputTokens: randInt(rng, 0, 1500),
          },
        });
      }
    }

    const extSubCount = randInt(rng, 0, 4);
    const subagentStats = Array.from({ length: extSubCount }, (_, k) => ({
      conversationId: `sub-ext-${seed}-${k}`,
      sessionInputTokens: randInt(rng, 0, 5000),
      sessionCacheReadTokens: randInt(rng, 0, 5000),
      sessionCacheWriteTokens: randInt(rng, 0, 500),
      sessionOutputTokens: randInt(rng, 0, 1200),
    }));

    const payload = { trajectory: { steps } };
    const before = aggregateDesktopConversationTelemetry(payload, subagentStats, {
      conversationId: `conv-${seed}`,
    });
    assertTelemetryInvariants(before, `seed=${seed} before`);

    // 单调性：追加一个正数 Token 步骤与一个新子代理后，各总量指标必须严格不减
    const extraStep = {
      type: 'CORTEX_STEP_TYPE_PLANNER_RESPONSE',
      createdAt: new Date(baseTs + 2000).toISOString(),
      usage: {
        inputTokens: randInt(rng, 10, 500),
        cacheReadTokens: randInt(rng, 5, 200),
        outputTokens: randInt(rng, 5, 300),
      },
    };
    const extraSub = {
      conversationId: `sub-extra-${seed}`,
      inputTokens: randInt(rng, 20, 400),
      cachedTokens: randInt(rng, 0, 20),
      outputTokens: randInt(rng, 1, 100),
    };
    const after = aggregateDesktopConversationTelemetry(
      { trajectory: { steps: [...steps, extraStep] } },
      [...subagentStats, extraSub],
      { conversationId: `conv-${seed}` },
    );
    assertTelemetryInvariants(after, `seed=${seed} after`);

    assert.ok(
      after.mainInputTokens >= before.mainInputTokens &&
        after.mainOutputTokens >= before.mainOutputTokens &&
        after.mainCachedTokens >= before.mainCachedTokens &&
        after.subagentInputTokens >= before.subagentInputTokens &&
        after.subagentOutputTokens >= before.subagentOutputTokens &&
        after.inputTokens >= before.inputTokens &&
        after.outputTokens >= before.outputTokens &&
        after.cachedTokens >= before.cachedTokens &&
        after.totalTokens >= before.totalTokens,
      `单调性破坏 (seed=${seed}): before=${JSON.stringify(before)}, after=${JSON.stringify(after)}`,
    );
  }
});

test('属性测试 2 (150 次确定性 PRNG)：畸形/对抗边界 step 与 subagent 输入永不抛错且绝不产生 NaN/负数/Infinity', () => {
  const ITERATIONS = 150;
  const evilValues = [
    null,
    undefined,
    NaN,
    Infinity,
    -Infinity,
    -1,
    -999999999,
    0,
    1e308,
    'NaN',
    '-500',
    'Infinity',
    'invalid-duration',
    '-10s',
    true,
    false,
    {},
    [],
    ['bad'],
    { seconds: -5, nanos: NaN },
    { seconds: 'bad' },
  ];

  for (let i = 0; i < ITERATIONS; i += 1) {
    const seed = 0x51a7b3c9 + i * 131;
    const rng = createSeededRng(seed);
    const pickEvil = () => evilValues[randInt(rng, 0, evilValues.length - 1)];

    let malformedTrajectory;
    const shapeMode = randInt(rng, 0, 3);
    if (shapeMode === 0) {
      malformedTrajectory = pickEvil();
    } else if (shapeMode === 1) {
      malformedTrajectory = Array.from({ length: randInt(rng, 0, 10) }, () =>
        rng() < 0.35
          ? pickEvil()
          : {
              type: rng() < 0.5 ? 'CORTEX_STEP_TYPE_PLANNER_RESPONSE' : pickEvil(),
              createdAt: pickEvil(),
              durationMs: pickEvil(),
              ttftMs: pickEvil(),
              usage: {
                inputTokens: pickEvil(),
                outputTokens: pickEvil(),
                cacheReadTokens: pickEvil(),
                cachedTokens: pickEvil(),
                promptTokenCount: pickEvil(),
                candidatesTokenCount: pickEvil(),
              },
              metadata: rng() < 0.5
                ? pickEvil()
                : {
                    createdAt: pickEvil(),
                    generatorMetadata: rng() < 0.5
                      ? pickEvil()
                      : {
                          chatModel: {
                            usage: pickEvil(),
                            streamingDuration: pickEvil(),
                            timeToFirstToken: pickEvil(),
                          },
                        },
                    subagent: pickEvil(),
                  },
              plannerResponse: rng() < 0.5 ? pickEvil() : { toolCalls: pickEvil() },
            },
      );
    } else if (shapeMode === 2) {
      malformedTrajectory = {
        trajectory: {
          steps: pickEvil(),
          generatorMetadata: Array.from({ length: randInt(rng, 0, 5) }, () => ({
            stepIndices: pickEvil(),
            chatModel: {
              usage: {
                responseId: rng() < 0.5 ? 'dup-evil' : pickEvil(),
                inputTokens: pickEvil(),
                outputTokens: pickEvil(),
                cachedTokens: pickEvil(),
              },
              streamingDuration: pickEvil(),
              timeToFirstToken: pickEvil(),
            },
          })),
        },
      };
    } else {
      malformedTrajectory = {
        sessionInputTokens: pickEvil(),
        sessionOutputTokens: pickEvil(),
        sessionCacheReadTokens: pickEvil(),
        sessionCacheWriteTokens: pickEvil(),
        latestTsMs: pickEvil(),
        speed: pickEvil(),
      };
    }

    const malformedSubagents = rng() < 0.35
      ? pickEvil()
      : Array.from({ length: randInt(rng, 0, 5) }, () =>
          rng() < 0.4
            ? pickEvil()
            : {
                conversationId: rng() < 0.5 ? '' : pickEvil(),
                inputTokens: pickEvil(),
                outputTokens: pickEvil(),
                cachedTokens: pickEvil(),
                sessionInputTokens: pickEvil(),
                updatedAt: pickEvil(),
              },
        );

    let result;
    try {
      result = aggregateDesktopConversationTelemetry(malformedTrajectory, malformedSubagents, {
        conversationId: `evil-${seed}`,
      });
    } catch (err) {
      assert.fail(`畸形输入意外抛出异常 (seed=${seed}): ${err?.message || err}`);
    }
    assertTelemetryInvariants(result, `evil seed=${seed}`);
  }
});

test('端到端 HTTP：POST /api/mobile/desktop/conversations/:id/cancel（鉴权、非法 ID、后台直连 LS RPC 与错误语义）', async () => {
  const sb = makeTempSandbox();
  const convFocused = 'aaaa1111-2222-3333-4444-555566667777';
  const convTarget = 'bbbb1111-2222-3333-4444-555566667777';
  const convMissing = 'cccc1111-2222-3333-4444-555566667777';
  const convIdle = 'dddd1111-2222-3333-4444-555566667777';
  const convErr500 = 'eeee1111-2222-3333-4444-555566667777';

  const cancelCalls = [];
  let lsMode = 'ok_empty';

  const mockLs = http.createServer((req, res) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      const urlPath = (req.url || '').split('?')[0];
      if (req.headers['x-antigravity-csrf-token'] !== 'cancel-csrf-secret') {
        res.writeHead(403, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ code: 'permission_denied' }));
        return;
      }
      const body = chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {};
      if (urlPath === '/exa.language_server_pb.LanguageServerService/CancelCascadeInvocation') {
        cancelCalls.push(body);
        if (body.cascadeId === convMissing) {
          res.writeHead(404, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ code: 'not_found', message: 'cascade not found' }));
          return;
        }
        if (body.cascadeId === convIdle) {
          res.writeHead(409, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ code: 'failed_precondition', message: 'cascade not_running' }));
          return;
        }
        if (body.cascadeId === convErr500) {
          res.writeHead(500, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ code: 'internal', message: 'upstream ls crashed' }));
          return;
        }
        if (lsMode === 'ok_empty') {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end('');
          return;
        }
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ cancelled: true, cascadeId: body.cascadeId }));
        return;
      }
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'unknown_rpc' }));
    });
  });

  await new Promise((resolve) => mockLs.listen(0, '127.0.0.1', resolve));
  const lsPort = mockLs.address().port;

  const daemonDir = path.join(sb.appDataDir, 'daemon');
  fs.mkdirSync(daemonDir, { recursive: true });
  fs.writeFileSync(
    path.join(daemonDir, `hub_${process.pid}.json`),
    JSON.stringify({ pid: process.pid, httpPort: lsPort, csrfToken: 'cancel-csrf-secret' }),
    'utf8',
  );

  // 故意将桌面焦点设在 convFocused，且无任何宿主窗口 SSE 连接，验证脱离窗口焦点后台直连打断
  const srv = await startIsolatedServer(sb, {
    activeConversationId: convFocused,
    desktopLiveOptions: { env: {}, daemonDir },
  });

  try {
    // 1. 未鉴权 -> 401
    const unauthRes = await fetch(`${srv.origin}/api/mobile/desktop/conversations/${convTarget}/cancel`, {
      method: 'POST',
    });
    assert.equal(unauthRes.status, 401);

    const { authHeader } = await pairMobileClient(srv);

    // 2. 非法 conversationId -> 400
    const badIdRes = await fetch(`${srv.origin}/api/mobile/desktop/conversations/bad/cancel`, {
      method: 'POST',
      headers: authHeader,
    });
    assert.equal(badIdRes.status, 400);

    const badEncodeRes = await fetch(`${srv.origin}/api/mobile/desktop/conversations/%ZZinvalid/cancel`, {
      method: 'POST',
      headers: authHeader,
    });
    assert.equal(badEncodeRes.status, 400);

    // 3. 正常打断（空响应体兼容）
    const okRes1 = await fetch(`${srv.origin}/api/mobile/desktop/conversations/${convTarget}/cancel`, {
      method: 'POST',
      headers: authHeader,
    });
    assert.equal(okRes1.status, 200);
    assert.deepEqual(await okRes1.json(), {
      ok: true,
      conversationId: convTarget,
      method: 'ls_rpc',
    });

    // 4. 正常打断（JSON `{ cancelled: true }` 响应兼容）
    lsMode = 'ok_json';
    const okRes2 = await fetch(`${srv.origin}/api/mobile/desktop/conversations/${convTarget}/cancel`, {
      method: 'POST',
      headers: { ...authHeader, 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    assert.equal(okRes2.status, 200);
    assert.deepEqual(await okRes2.json(), {
      ok: true,
      conversationId: convTarget,
      method: 'ls_rpc',
    });
    assert.deepEqual(
      cancelCalls.map((c) => c.cascadeId),
      [convTarget, convTarget],
    );

    // 5. LS 返回 404 / 409 / 500 时保留语义错误与完整 reason（不得吞掉）
    const notFoundRes = await fetch(`${srv.origin}/api/mobile/desktop/conversations/${convMissing}/cancel`, {
      method: 'POST',
      headers: authHeader,
    });
    assert.equal(notFoundRes.status, 404);
    const notFoundJson = await notFoundRes.json();
    assert.equal(notFoundJson.ok, false);
    assert.equal(notFoundJson.error, 'conversation_not_found');
    assert.match(notFoundJson.reason, /cascade not found/i);

    const idleRes = await fetch(`${srv.origin}/api/mobile/desktop/conversations/${convIdle}/cancel`, {
      method: 'POST',
      headers: authHeader,
    });
    assert.equal(idleRes.status, 409);
    const idleJson = await idleRes.json();
    assert.equal(idleJson.ok, false);
    assert.equal(idleJson.error, 'cancel_cascade_precondition_failed');
    assert.match(idleJson.reason, /not_running/i);

    const err500Res = await fetch(`${srv.origin}/api/mobile/desktop/conversations/${convErr500}/cancel`, {
      method: 'POST',
      headers: authHeader,
    });
    assert.equal(err500Res.status, 502);
    const err500Json = await err500Res.json();
    assert.equal(err500Json.ok, false);
    assert.equal(err500Json.error, 'cancel_cascade_failed');
    assert.match(err500Json.reason, /upstream ls crashed/i);
  } finally {
    await srv.close();
    await new Promise((resolve) => mockLs.close(resolve));
    sb.cleanup();
  }
});

test('端到端 HTTP：POST /api/mobile/desktop/conversations/:id/cancel 在 LS 未连接时返回 503 清晰错误', async () => {
  const sb = makeTempSandbox();
  const convId = '1111aaaa-2222-3333-4444-555566667777';
  const srv = await startIsolatedServer(sb, {
    desktopLiveOptions: { env: {} },
  });

  try {
    const { authHeader } = await pairMobileClient(srv);
    const res = await fetch(`${srv.origin}/api/mobile/desktop/conversations/${convId}/cancel`, {
      method: 'POST',
      headers: authHeader,
    });
    assert.equal(res.status, 503);
    const json = await res.json();
    assert.equal(json.ok, false);
    assert.equal(json.error, 'ls_rpc_unavailable');
    assert.equal(json.reason, 'conversation_service_unconfigured');
  } finally {
    await srv.close();
    sb.cleanup();
  }
});

test('端到端 HTTP：GET /api/mobile/desktop/conversations/:id/telemetry（鉴权、LS Trajectory+子代理聚合、本地 transcript 回退与安全归零）', async () => {
  const sb = makeTempSandbox();
  const convLive = 'aaaa2222-1111-3333-4444-555566667777';
  const convSubFromFile = 'bbbb2222-1111-3333-4444-555566667777';
  const convTranscriptOnly = 'cccc2222-1111-3333-4444-555566667777';
  const convSubTranscriptOnly = 'dddd2222-1111-3333-4444-555566667777';
  const convEmpty = 'eeee2222-1111-3333-4444-555566667777';

  // 写入子代理 transcript.jsonl（供 convLive 通过 invoke_subagent 引用关联）
  writeTranscriptFile(sb.appDataDir, convSubFromFile, [
    {
      type: 'USER_INPUT',
      source: 'USER_EXPLICIT',
      created_at: '2026-12-07T02:10:00.000Z',
      content: '检查子任务',
    },
    {
      type: 'PLANNER_RESPONSE',
      source: 'MODEL',
      model: 'gemini-3-flash',
      created_at: '2026-12-07T02:10:04.000Z',
      input_tokens: 250,
      cache_read_tokens: 550,
      output_tokens: 120,
      content: '已检查完成',
    },
  ]);

  // 写入仅本地存在的会话及子代理 transcript.jsonl（验证 LS 返回 404/不可用时自动回退本地解析）
  writeTranscriptFile(sb.appDataDir, convSubTranscriptOnly, [
    {
      type: 'PLANNER_RESPONSE',
      source: 'MODEL',
      model: 'claude-4.5-sonnet',
      created_at: '2026-12-07T01:00:05.000Z',
      input_tokens: 400,
      cache_read_tokens: 600,
      output_tokens: 200,
      content: '子代理日志结果',
    },
  ]);
  writeTranscriptFile(sb.appDataDir, convTranscriptOnly, [
    {
      type: 'USER_INPUT',
      source: 'USER_EXPLICIT',
      created_at: '2026-12-07T01:00:00.000Z',
      content: '主任务提问',
    },
    {
      type: 'PLANNER_RESPONSE',
      source: 'MODEL',
      model: 'gemini-3-pro',
      created_at: '2026-12-07T01:00:03.000Z',
      input_tokens: 1000,
      cache_read_tokens: 2000,
      output_tokens: 300,
      ttft_ms: 420,
      duration_ms: 3000,
      tool_calls: [{ name: 'invoke_subagent', args: {} }, { name: 'read_file', args: {} }],
      content: '调用子代理中',
    },
    {
      type: 'GENERIC',
      source: 'MODEL',
      created_at: '2026-12-07T01:00:06.000Z',
      content: `Created the following subagent:\n{"conversationId":"${convSubTranscriptOnly}"}`,
    },
  ]);

  const mockLs = http.createServer((req, res) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      const urlPath = (req.url || '').split('?')[0];
      if (req.headers['x-antigravity-csrf-token'] !== 'telemetry-csrf') {
        res.writeHead(403, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ code: 'permission_denied' }));
        return;
      }
      const body = chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {};
      if (urlPath === '/exa.language_server_pb.LanguageServerService/GetCascadeTrajectory') {
        if (body.cascadeId === convLive) {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(
            JSON.stringify({
              status: 'CASCADE_RUN_STATUS_IDLE',
              trajectory: {
                steps: [
                  {
                    type: 'CORTEX_STEP_TYPE_USER_INPUT',
                    createdAt: '2026-12-07T02:09:50.000Z',
                  },
                  {
                    type: 'CORTEX_STEP_TYPE_PLANNER_RESPONSE',
                    createdAt: '2026-12-07T02:09:55.000Z',
                    metadata: {
                      generatorMetadata: {
                        chatModel: {
                          usage: {
                            responseId: 'live-r1',
                            inputTokens: 1500,
                            cacheReadTokens: 1000,
                            outputTokens: 250,
                          },
                          streamingDuration: '2.5s',
                          timeToFirstToken: '0.32s',
                        },
                      },
                    },
                    plannerResponse: {
                      response: '正在调度子代理',
                      toolCalls: [{ name: 'invoke_subagent', args: {} }],
                    },
                  },
                  {
                    type: 'GENERIC',
                    createdAt: '2026-12-07T02:10:02.000Z',
                    content: `Created the following subagent: {"conversationId":"${convSubFromFile}"}`,
                  },
                ],
              },
            }),
          );
          return;
        }
        res.writeHead(404, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ code: 'not_found' }));
        return;
      }
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'unknown' }));
    });
  });

  await new Promise((resolve) => mockLs.listen(0, '127.0.0.1', resolve));
  const lsPort = mockLs.address().port;
  const daemonDir = path.join(sb.appDataDir, 'daemon');
  fs.mkdirSync(daemonDir, { recursive: true });
  fs.writeFileSync(
    path.join(daemonDir, `hub_${process.pid}.json`),
    JSON.stringify({ pid: process.pid, httpPort: lsPort, csrfToken: 'telemetry-csrf' }),
    'utf8',
  );

  const fixedNow = 1796610000000;
  const srv = await startIsolatedServer(sb, {
    desktopLiveOptions: {
      env: {},
      daemonDir,
      nowFn: () => fixedNow,
    },
  });

  try {
    // 1. 未鉴权 -> 401
    const unauth = await fetch(`${srv.origin}/api/mobile/desktop/conversations/${convLive}/telemetry`);
    assert.equal(unauth.status, 401);

    const { authHeader } = await pairMobileClient(srv);

    // 2. 非法 ID -> 400
    const badId = await fetch(`${srv.origin}/api/mobile/desktop/conversations/x/telemetry`, { headers: authHeader });
    assert.equal(badId.status, 400);

    // 3. LS GetCascadeTrajectory + 本地子代理 transcript.jsonl 协同聚合
    const liveRes = await fetch(`${srv.origin}/api/mobile/desktop/conversations/${convLive}/telemetry`, {
      headers: authHeader,
    });
    assert.equal(liveRes.status, 200);
    const liveJson = await liveRes.json();
    assertTelemetryInvariants(liveJson, 'e2e-live');
    assert.deepEqual(Object.keys(liveJson).sort(), [
      'cachedTokens',
      'conversationId',
      'inputTokens',
      'mainCachedTokens',
      'mainInputTokens',
      'mainOutputTokens',
      'messageCount',
      'ok',
      'outputTokens',
      'source',
      'subagentCachedTokens',
      'subagentCount',
      'subagentInputTokens',
      'subagentOutputTokens',
      'tokensPerSec',
      'toolCallCount',
      'totalTokens',
      'ttftMs',
      'turnCount',
      'updatedAt',
    ]);
    assert.equal(liveJson.conversationId, convLive);
    assert.equal(liveJson.mainInputTokens, 2500);
    assert.equal(liveJson.mainCachedTokens, 1000);
    assert.equal(liveJson.mainOutputTokens, 250);
    assert.equal(liveJson.subagentCount, 1);
    assert.equal(liveJson.subagentInputTokens, 800);
    assert.equal(liveJson.subagentCachedTokens, 550);
    assert.equal(liveJson.subagentOutputTokens, 120);
    assert.equal(liveJson.inputTokens, 3300);
    assert.equal(liveJson.cachedTokens, 1550);
    assert.equal(liveJson.outputTokens, 370);
    assert.equal(liveJson.totalTokens, 3670);
    assert.equal(liveJson.tokensPerSec, 100);
    assert.equal(liveJson.ttftMs, 320);
    assert.equal(liveJson.turnCount, 1);
    assert.equal(liveJson.messageCount, 2);
    assert.equal(liveJson.toolCallCount, 1);
    assert.equal(liveJson.updatedAt, Date.parse('2026-12-07T02:10:04.000Z'));

    // 4. LS 404 时回退本地 transcript.jsonl + 子代理 transcript.jsonl
    const fallbackRes = await fetch(
      `${srv.origin}/api/mobile/desktop/conversations/${convTranscriptOnly}/telemetry`,
      { headers: authHeader },
    );
    assert.equal(fallbackRes.status, 200);
    const fallbackJson = await fallbackRes.json();
    assertTelemetryInvariants(fallbackJson, 'e2e-transcript-fallback');
    assert.equal(fallbackJson.conversationId, convTranscriptOnly);
    assert.equal(fallbackJson.mainInputTokens, 3000);
    assert.equal(fallbackJson.mainCachedTokens, 2000);
    assert.equal(fallbackJson.mainOutputTokens, 300);
    assert.equal(fallbackJson.subagentCount, 1);
    assert.equal(fallbackJson.subagentInputTokens, 1000);
    assert.equal(fallbackJson.subagentCachedTokens, 600);
    assert.equal(fallbackJson.subagentOutputTokens, 200);
    assert.equal(fallbackJson.totalTokens, 4500);
    assert.equal(fallbackJson.tokensPerSec, 100);
    assert.equal(fallbackJson.ttftMs, 420);
    assert.equal(fallbackJson.turnCount, 1);
    assert.equal(fallbackJson.toolCallCount, 2);

    // 5. 无轨迹且无本地 transcript 时安全归零
    const emptyRes = await fetch(`${srv.origin}/api/mobile/desktop/conversations/${convEmpty}/telemetry`, {
      headers: authHeader,
    });
    assert.equal(emptyRes.status, 200);
    const emptyJson = await emptyRes.json();
    assertTelemetryInvariants(emptyJson, 'e2e-empty');
    assert.equal(emptyJson.totalTokens, 0);
    assert.equal(emptyJson.updatedAt, fixedNow);
  } finally {
    await srv.close();
    await new Promise((resolve) => mockLs.close(resolve));
    sb.cleanup();
  }
});
