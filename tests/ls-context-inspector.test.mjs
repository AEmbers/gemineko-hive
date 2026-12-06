import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

import {
  CONTEXT_GROUP_ORDER,
  createLsContextInspector,
  decodeConnectJsonFrames,
  encodeConnectJsonEnvelope,
  isCompactionStepType,
  parseCascadeTrajectoryAnalysis,
  parseDurationMs,
  parseStreamAgentStateUsage,
  parseTokenBaseDrilldowns,
  parseTranscriptFallbackAnalysis,
} from '../src/telemetry/ls-context-inspector.mjs';
import {
  computeWindowAlignedTokens,
  createTelemetryAggregator,
} from '../src/telemetry/telemetry-aggregator.mjs';
import { createHiveSidecarServer } from '../src/sidecar/server.mjs';

function makeTmpDir(prefix = 'gk-ls-ctx-test-') {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function makeMulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

test('Connect+JSON envelope round-trip, duration parser, and compaction step matching across all 3 markers', () => {
  const payload = { conversationId: 'conv-abc', trajectoryVerbosity: 1 };
  const msgFrame = encodeConnectJsonEnvelope(payload);
  const trailerBytes = Buffer.from('{}', 'utf8');
  const endFrame = Buffer.allocUnsafe(5 + trailerBytes.length);
  endFrame[0] = 2; // end-of-stream trailer
  endFrame.writeUInt32BE(trailerBytes.length, 1);
  trailerBytes.copy(endFrame, 5);

  const decoded = decodeConnectJsonFrames(Buffer.concat([msgFrame, endFrame]));
  assert.deepEqual(decoded, [payload]);

  assert.equal(parseDurationMs('2.5s'), 2500);
  assert.equal(parseDurationMs({ seconds: 1, nanos: 250_000_000 }), 1250);
  assert.equal(parseDurationMs('420ms'), 420);
  assert.equal(parseDurationMs(null), null);

  assert.equal(isCompactionStepType({ type: 'COMPACTION' }), true);
  assert.equal(isCompactionStepType({ type: 'CONTEXT_COMPACTION' }), true);
  assert.equal(isCompactionStepType({ type: 'CORTEX_STEP_TYPE_CHECKPOINT' }), true);
  assert.equal(isCompactionStepType({ type: 'PLANNER_RESPONSE' }), false);
});

test('createLsContextInspector queries live mock hub_*.json LS RPCs with caching, dedup, and transcript fallback', async () => {
  const tmp = makeTmpDir();
  const daemonDir = path.join(tmp, 'daemon');
  const brainDir = path.join(tmp, 'brain');
  const convId = '11111111-2222-3333-4444-555555555555';
  const csrf = 'csrf-secret-token-xyz';
  fs.mkdirSync(daemonDir, { recursive: true });
  fs.mkdirSync(path.join(brainDir, convId, '.system_generated', 'logs'), { recursive: true });

  // 磁盘回落 transcript（含 1 次 CONTEXT_COMPACTION 与 1 次 CHECKPOINT）
  const transcriptRows = [
    { step_index: 0, type: 'USER_INPUT', created_at: '2026-12-06T08:00:00Z', content: 'start' },
    { step_index: 1, type: 'PLANNER_RESPONSE', created_at: '2026-12-06T08:00:10Z', model: 'gemini-4-neon', input_tokens: 10_000, cache_read_tokens: 90_000, output_tokens: 1_000 },
    { step_index: 2, type: 'CONTEXT_COMPACTION', created_at: '2026-12-06T08:00:20Z' },
    { step_index: 3, type: 'PLANNER_RESPONSE', created_at: '2026-12-06T08:00:30Z', model: 'gemini-4-neon', input_tokens: 5_000, cache_read_tokens: 35_000, output_tokens: 800 },
    { step_index: 4, type: 'CHECKPOINT', created_at: '2026-12-06T08:00:40Z' },
    { step_index: 5, type: 'PLANNER_RESPONSE', created_at: '2026-12-06T08:00:50Z', model: 'gemini-4-neon', input_tokens: 3_000, cache_read_tokens: 17_000, output_tokens: 500 },
  ];
  fs.writeFileSync(
    path.join(brainDir, convId, '.system_generated', 'logs', 'transcript.jsonl'),
    transcriptRows.map((r) => JSON.stringify(r)).join('\n') + '\n',
    'utf8',
  );

  const rpcCalls = [];
  const server = http.createServer((req, res) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      if (req.headers['x-codeium-csrf-token'] !== csrf) {
        res.writeHead(403);
        res.end('forbidden');
        return;
      }
      const method = String(req.url || '').split('/').pop();
      rpcCalls.push(method);

      if (method === 'StreamAgentStateUpdates') {
        const frame = encodeConnectJsonEnvelope({
          update: {
            contextWindowUsage: {
              estimatedTokensUsed: 185_000,
              maxContextTokens: 1_000_000,
              tokenGroups: [
                { type: 'TOKEN_TYPE_CHAT_MESSAGES', name: 'Chat Messages', numTokens: 92_000 },
                { type: 'TOKEN_TYPE_TOOLS', name: 'Tools', numTokens: 14_000 },
                { type: 'TOKEN_TYPE_SYSTEM_PROMPT', name: 'System Prompt', numTokens: 12_000 },
                { type: 'TOKEN_TYPE_MCP_TOOLS', name: 'MCP Tools', numTokens: 31_000 },
                { type: 'TOKEN_TYPE_SKILLS', name: 'Skills', numTokens: 16_000 },
                { type: 'TOKEN_TYPE_RULES', name: 'Rules', numTokens: 8_000 },
                { type: 'TOKEN_TYPE_SUBAGENTS', name: 'Subagents', numTokens: 5_000 },
                { type: 'TOKEN_TYPE_PLUGINS', name: 'Plugins', numTokens: 3_000 },
              ],
            },
          },
        });
        res.writeHead(200, { 'Content-Type': 'application/connect+json' });
        // 拆成两块测试半包流式解析
        res.write(frame.subarray(0, 7));
        setTimeout(() => {
          res.write(frame.subarray(7));
          res.end();
        }, 10);
        return;
      }

      if (method === 'GetTokenBase') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            customizationTokenBase: {
              groups: [
                {
                  type: 'TOKEN_TYPE_MCP_TOOLS',
                  name: 'MCP Tools',
                  numTokens: 31_000,
                  children: [
                    { name: 'github-mcp', children: [{ name: 'create_pr', numTokens: 12_500 }, { name: 'list_issues', numTokens: 6_500 }] },
                    { name: 'figma-mcp', numTokens: 12_000 },
                  ],
                },
                {
                  type: 'TOKEN_TYPE_SKILLS',
                  name: 'Skills',
                  numTokens: 16_000,
                  children: [
                    { name: 'gemineko-ecosystem', numTokens: 9_800 },
                    { name: 'ego-browser', numTokens: 6_200 },
                  ],
                },
                {
                  type: 'TOKEN_TYPE_RULES',
                  name: 'Rules',
                  numTokens: 8_000,
                  children: [
                    { name: 'AGENTS.md', numTokens: 5_200 },
                    { name: 'chinese-rules.md', numTokens: 2_800 },
                  ],
                },
              ],
            },
          }),
        );
        return;
      }

      if (method === 'GetCascadeTrajectory') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            status: 'CASCADE_RUN_STATUS_IDLE',
            trajectory: {
              cascadeId: convId,
              steps: [
                { type: 'CORTEX_STEP_TYPE_USER_INPUT' },
                { type: 'CORTEX_STEP_TYPE_PLANNER_RESPONSE' },
                { type: 'CORTEX_STEP_TYPE_COMPACTION' },
                { type: 'CORTEX_STEP_TYPE_PLANNER_RESPONSE' },
                { type: 'CORTEX_STEP_TYPE_CONTEXT_COMPACTION' },
                { type: 'CORTEX_STEP_TYPE_PLANNER_RESPONSE' },
                { type: 'CORTEX_STEP_TYPE_CHECKPOINT' },
                { type: 'CORTEX_STEP_TYPE_PLANNER_RESPONSE' },
              ],
              generatorMetadata: [
                {
                  stepIndices: [1],
                  chatModel: {
                    modelDisplayName: 'Gemini 4 Neon',
                    streamingDuration: '2.4s',
                    timeToFirstToken: { seconds: 0, nanos: 650_000_000 },
                    chatStartMetadata: { contextWindowMetadata: { estimatedTokensUsed: 200_000, maxContextTokens: 1_000_000 } },
                    usage: {
                      responseId: 'r1',
                      apiProvider: 'API_PROVIDER_GOOGLE_GEMINI',
                      inputTokens: '20000',
                      cacheReadTokens: '175000',
                      cacheWriteTokens: '5000',
                      outputTokens: '1200',
                      thinkingOutputTokens: '400',
                    },
                  },
                },
                {
                  stepIndices: [3],
                  chatModel: {
                    modelDisplayName: 'Gemini 4 Neon',
                    streamingDuration: '1.8s',
                    timeToFirstToken: '0.5s',
                    chatStartMetadata: { contextWindowMetadata: { estimatedTokensUsed: 70_000, maxContextTokens: 1_000_000 } },
                    usage: {
                      responseId: 'r2',
                      apiProvider: 'API_PROVIDER_GOOGLE_GEMINI',
                      inputTokens: '10000',
                      cacheReadTokens: '58000',
                      cacheWriteTokens: '2000',
                      outputTokens: '900',
                      thinkingOutputTokens: '200',
                    },
                  },
                },
                {
                  stepIndices: [5],
                  chatModel: {
                    modelDisplayName: 'Gemini 4 Neon',
                    streamingDuration: '1.5s',
                    timeToFirstToken: '0.4s',
                    chatStartMetadata: { contextWindowMetadata: { estimatedTokensUsed: 320_000, maxContextTokens: 1_000_000 } },
                    usage: {
                      responseId: 'r3',
                      apiProvider: 'API_PROVIDER_GOOGLE_GEMINI',
                      inputTokens: '40000',
                      cacheReadTokens: '270000',
                      cacheWriteTokens: '10000',
                      outputTokens: '1500',
                      thinkingOutputTokens: '500',
                    },
                  },
                },
                {
                  stepIndices: [7],
                  chatModel: {
                    modelDisplayName: 'Gemini 4 Neon',
                    streamingDuration: '2.1s',
                    timeToFirstToken: '0.7s',
                    chatStartMetadata: { contextWindowMetadata: { estimatedTokensUsed: 185_000, maxContextTokens: 1_000_000 } },
                    usage: {
                      responseId: 'r4',
                      apiProvider: 'API_PROVIDER_GOOGLE_GEMINI',
                      inputTokens: '15000',
                      cacheReadTokens: '162000',
                      cacheWriteTokens: '8000',
                      outputTokens: '1100',
                      thinkingOutputTokens: '350',
                    },
                  },
                },
              ],
            },
          }),
        );
        return;
      }

      res.writeHead(404);
      res.end();
    });
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const lsPort = server.address().port;

  try {
    fs.writeFileSync(
      path.join(daemonDir, 'hub_test.json'),
      JSON.stringify({ pid: process.pid, httpPort: lsPort, csrfToken: csrf }),
      'utf8',
    );

    const inspector = createLsContextInspector({
      daemonDir,
      brainDirs: [brainDir],
      cacheTtlMs: 5000,
    });

    // 并发两次调用合并为同一波 RPC
    const [r1, r2] = await Promise.all([
      inspector.inspectContext({ conversationId: convId }),
      inspector.inspectContext({ conversationId: convId }),
    ]);

    assert.equal(r1.ok, true);
    assert.equal(r1.source, 'ls-rpc');
    assert.equal(r1.lsConnected, true);
    assert.equal(r1.usedTokens, 185_000);
    assert.equal(r1.maxTokens, 1_000_000);
    assert.equal(r1.remainingTokens, 815_000);
    assert.equal(r1.compactionCount, 3);
    assert.equal(r2.compactionCount, 3);
    assert.equal(rpcCalls.length, 3, 'concurrent calls must deduplicate into 1 round of 3 RPCs');

    // 9 类总和严格守恒
    assert.equal(r1.composition.groups.length, 9);
    const groupSum = r1.composition.groups.reduce((s, g) => s + g.tokens, 0);
    assert.equal(groupSum, 185_000);
    const otherGrp = r1.composition.groups.find((g) => g.id === 'other');
    assert.equal(otherGrp.tokens, 4_000, 'unaccounted 4K must roll into other');

    // MCP / Skill / Rule 明细严格按 tokens 降序
    const mcpGrp = r1.composition.groups.find((g) => g.id === 'mcpTools');
    assert.deepEqual(
      mcpGrp.items.map((x) => x.name),
      ['github-mcp · create_pr', 'figma-mcp', 'github-mcp · list_issues'],
    );
    assert.deepEqual(
      mcpGrp.items.map((x) => x.tokens),
      [12_500, 12_000, 6_500],
    );

    // 压缩前后对比 & 精准指标字段
    assert.equal(r1.trend.points.length, 4);
    assert.equal(r1.trend.compactions.length, 3);
    assert.equal(r1.trend.compactions[0].beforeTokens, 200_000);
    assert.equal(r1.trend.compactions[0].afterTokens, 70_000);
    assert.equal(r1.trend.compactions[0].freedTokens, 130_000);
    assert.equal(r1.trend.compactions[2].beforeTokens, 320_000);
    assert.equal(r1.trend.compactions[2].afterTokens, 185_000);
    assert.equal(r1.trend.compactions[2].freedTokens, 135_000);

    assert.equal(r1.latestMetrics.promptTokens, 185_000);
    assert.equal(r1.latestMetrics.cacheWriteTokens, 8_000);
    assert.equal(r1.latestMetrics.thinkingOutputTokens, 350);
    assert.equal(r1.latestMetrics.streamingDurationMs, 2100);
    assert.equal(r1.latestMetrics.timeToFirstTokenMs, 700);

    // LS 不可达时优雅回退至 transcript.jsonl
    const offlineInspector = createLsContextInspector({
      daemonDir: path.join(tmp, 'no-daemon'),
      brainDirs: [brainDir],
      disableNetwork: true,
    });
    const fb = await offlineInspector.inspectContext({ conversationId: convId });
    assert.equal(fb.source, 'transcript-fallback');
    assert.equal(fb.lsConnected, false);
    assert.equal(fb.compactionCount, 2);
    assert.equal(fb.trend.points.length, 3);
    assert.equal(fb.trend.compactions[0].beforeTokens, 100_000);
    assert.equal(fb.trend.compactions[0].afterTokens, 40_000);
    assert.equal(fb.trend.compactions[0].freedTokens, 60_000);
    assert.equal(
      fb.composition.groups.reduce((s, g) => s + g.tokens, 0),
      fb.usedTokens,
    );
  } finally {
    await new Promise((resolve) => server.close(resolve));
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('Sidecar exposes GET /api/telemetry/context-inspector and enriches GET /api/telemetry with compactionCount and 9-group summary', async () => {
  const tmp = makeTmpDir();
  const brainDir = path.join(tmp, 'brain');
  const convId = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee';
  fs.mkdirSync(path.join(brainDir, convId, '.system_generated', 'logs'), { recursive: true });
  fs.writeFileSync(
    path.join(brainDir, convId, '.system_generated', 'logs', 'transcript.jsonl'),
    [
      JSON.stringify({ step_index: 0, type: 'PLANNER_RESPONSE', created_at: '2026-12-06T10:00:00Z', model: 'gemini-4-neon', input_tokens: 12_000, cache_read_tokens: 108_000, output_tokens: 1200 }),
      JSON.stringify({ step_index: 1, type: 'COMPACTION', created_at: '2026-12-06T10:01:00Z' }),
      JSON.stringify({ step_index: 2, type: 'PLANNER_RESPONSE', created_at: '2026-12-06T10:02:00Z', model: 'gemini-4-neon', input_tokens: 4_000, cache_read_tokens: 36_000, output_tokens: 800 }),
    ].join('\n') + '\n',
    'utf8',
  );

  const sidecar = await createHiveSidecarServer({
    port: 0,
    host: '127.0.0.1',
    token: 'test-token-ci',
    disableNetwork: true,
    brainDir,
    themeConfigPath: path.join(tmp, 'theme.json'),
    packsDir: path.join(tmp, 'packs'),
    widgetPacksDir: path.join(tmp, 'widgets'),
    widgetRegistryPath: path.join(tmp, 'widget-reg.json'),
    quotaSnapshotPath: path.join(tmp, 'quota.json'),
    mobileStorePath: path.join(tmp, 'mobile.json'),
    githubCachePath: path.join(tmp, 'gh.json'),
  });

  try {
    // 无 Token 拒绝
    const unauth = await fetch(`${sidecar.origin}/api/telemetry/context-inspector?conversationId=${convId}`);
    assert.equal(unauth.status, 403);

    // 获取完整上下文透视载荷
    const res = await fetch(`${sidecar.origin}/api/telemetry/context-inspector?conversationId=${convId}`, {
      headers: { 'X-Sidecar-Token': sidecar.sideToken },
    });
    assert.equal(res.status, 200);
    const ci = await res.json();
    assert.equal(ci.ok, true);
    assert.equal(ci.conversationId, convId);
    assert.equal(ci.compactionCount, 1);
    assert.equal(ci.composition.groups.length, 9);
    assert.equal(ci.trend.compactions[0].beforeTokens, 120_000);
    assert.equal(ci.trend.compactions[0].afterTokens, 40_000);
    assert.equal(ci.trend.compactions[0].freedTokens, 80_000);

    // /api/telemetry 透出 compactionCount 与 9 类占比摘要
    const ovRes = await fetch(`${sidecar.origin}/api/telemetry?conversationId=${convId}`, {
      headers: { 'X-Sidecar-Token': sidecar.sideToken },
    });
    assert.equal(ovRes.status, 200);
    const ov = await ovRes.json();
    assert.equal(ov.current.compactionCount, 1);
    assert.ok(Array.isArray(ov.current.contextCompositionSummary));
    assert.equal(ov.current.contextCompositionSummary.length, 9);
    assert.ok(ov.contextInspectorSummary);
  } finally {
    await sidecar.close();
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('computeWindowAlignedTokens aligns 5h/weekly cycle usage strictly to [resetAtMs - window, resetAtMs] and falls back when absent', () => {
  const tmp = makeTmpDir();
  try {
    const brainDir = path.join(tmp, 'brain');
    const nowMs = Date.parse('2026-12-06T15:00:00.000Z');
    // 5h resetAtMs = 17:00Z => 周期起始 = 12:00Z，11:30Z 属于上一周期，13:00Z 属于当前周期
    const fhReset = Date.parse('2026-12-06T17:00:00.000Z');
    // Weekly resetAtMs = 2026-12-09T15:00Z => 周期起始 = 2026-12-02T15:00Z，12-01 属于上周，12-04 属于本周
    const wkReset = Date.parse('2026-12-09T15:00:00.000Z');

    fs.mkdirSync(path.join(brainDir, 'win-conv'), { recursive: true });
    fs.writeFileSync(
      path.join(brainDir, 'win-conv', 'transcript.jsonl'),
      [
        // 6 天前，但在 weekly 起始 12-02T15:00Z 之前 -> 仅 rolling 7d 会算入，对齐周窗口不计入
        JSON.stringify({ created_at: '2026-12-01T16:00:00.000Z', model: 'gemini-4-neon', input_tokens: 100_000, cache_read_tokens: 0, output_tokens: 0 }),
        // 12-04 -> 属于本周周期
        JSON.stringify({ created_at: '2026-12-04T10:00:00.000Z', model: 'gemini-4-neon', input_tokens: 200_000, cache_read_tokens: 0, output_tokens: 0 }),
        // 11:30Z -> 距离 nowMs(15:00Z) 仅 3.5h，但在 5h 起始 12:00Z 之前 -> 对齐 5h 窗口不计入
        JSON.stringify({ created_at: '2026-12-06T11:30:00.000Z', model: 'gemini-4-neon', input_tokens: 50_000, cache_read_tokens: 0, output_tokens: 0 }),
        // 13:00Z -> 属于当前 5h 周期 [12:00Z, 17:00Z]
        JSON.stringify({ created_at: '2026-12-06T13:00:00.000Z', model: 'gemini-4-neon', input_tokens: 80_000, cache_read_tokens: 0, output_tokens: 0 }),
      ].join('\n') + '\n',
      'utf8',
    );

    const agg = createTelemetryAggregator({
      brainDir,
      quotaSnapshotPath: path.join(tmp, 'quota.json'),
      nowFn: () => nowMs,
    });
    agg.saveQuotaSnapshot(
      {
        observedAtMs: nowMs,
        groups: {
          gemini: {
            fiveHourRemainingPct: 80,
            weeklyRemainingPct: 75,
            fiveHourResetAtMs: fhReset,
            weeklyResetAtMs: wkReset,
          },
        },
      },
      nowMs,
    );

    const ov = agg.getOverview({ nowMs, forceRefresh: true });
    assert.equal(ov.quota.fiveHourForecast.poolTokensInWindow, 80_000);
    assert.equal(ov.quota.fiveHourForecast.estimatedFullTokens, 400_000);
    assert.equal(ov.quota.fiveHourForecast.windowAligned, true);

    assert.equal(ov.quota.weeklyForecast.poolTokensInWindow, 330_000);
    assert.equal(ov.quota.weeklyForecast.estimatedFullTokens, 1_320_000);
    assert.equal(ov.quota.weeklyForecast.windowAligned, true);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('PBT: deterministic-seed property tests for 9-group conservation, descending drilldowns, compaction curves, and window alignment (>=140 trials each)', () => {
  const SEED = 2026120602;
  const rng = makeMulberry32(SEED);
  const randInt = (min, max) => min + Math.floor(rng() * (max - min + 1));

  // Property 1 (140 trials): 9 类聚合总和严格守恒 + remainingTokens 非负边界
  const rawTypes = [
    'TOKEN_TYPE_CHAT_MESSAGES',
    'TOKEN_TYPE_TOOLS',
    'TOKEN_TYPE_SYSTEM_PROMPT',
    'TOKEN_TYPE_MCP_TOOLS',
    'TOKEN_TYPE_SKILLS',
    'TOKEN_TYPE_RULES',
    'TOKEN_TYPE_SUBAGENTS',
    'TOKEN_TYPE_PLUGINS',
    'TOKEN_TYPE_UNKNOWN_XYZ',
  ];
  for (let trial = 0; trial < 140; trial += 1) {
    const groupCount = randInt(1, 14);
    const tokenGroups = [];
    let rawSum = 0;
    for (let i = 0; i < groupCount; i += 1) {
      const tok = randInt(0, 80_000);
      rawSum += tok;
      tokenGroups.push({
        type: rawTypes[randInt(0, rawTypes.length - 1)],
        name: `grp-${i}`,
        numTokens: tok,
      });
    }
    const extraSlack = rng() < 0.6 ? randInt(0, 20_000) : -randInt(0, Math.min(rawSum, 5000));
    const estimatedTokensUsed = Math.max(0, rawSum + extraSlack);
    const maxContextTokens = randInt(50_000, 1_000_000);

    const parsed = parseStreamAgentStateUsage({
      update: {
        contextWindowUsage: {
          estimatedTokensUsed,
          maxContextTokens,
          tokenGroups,
        },
      },
    });
    const ctx = `seed=${SEED} prop=conservation trial=${trial} estimated=${estimatedTokensUsed} rawSum=${rawSum}`;
    assert.ok(parsed, ctx);
    assert.equal(parsed.groups.length, 9, ctx);
    assert.deepEqual(
      parsed.groups.map((g) => g.id),
      CONTEXT_GROUP_ORDER,
      ctx,
    );
    const sum9 = parsed.groups.reduce((s, g) => s + g.tokens, 0);
    assert.equal(sum9, parsed.usedTokens, ctx);
    assert.equal(parsed.usedTokens, Math.max(rawSum, estimatedTokensUsed), ctx);
    assert.equal(parsed.remainingTokens, Math.max(0, maxContextTokens - parsed.usedTokens), ctx);
  }

  // Property 2 (140 trials): GetTokenBase 明细严格按 tokens 降序排列
  for (let trial = 0; trial < 140; trial += 1) {
    const groups = [];
    for (let g = 0; g < randInt(1, 5); g += 1) {
      const children = [];
      for (let c = 0; c < randInt(1, 12); c += 1) {
        if (rng() < 0.35) {
          const subChildren = [];
          for (let sc = 0; sc < randInt(1, 4); sc += 1) {
            subChildren.push({ name: `sub-${c}-${sc}`, numTokens: randInt(1, 25_000) });
          }
          children.push({ name: `pkg-${c}`, children: subChildren });
        } else {
          children.push({ name: `item-${g}-${c}`, numTokens: randInt(1, 25_000) });
        }
      }
      groups.push({ type: rawTypes[randInt(0, 7)], children });
    }
    const drill = parseTokenBaseDrilldowns({ customizationTokenBase: { groups } });
    const ctx = `seed=${SEED} prop=descending trial=${trial}`;
    assert.ok(drill && Array.isArray(drill.list), ctx);
    for (const grp of drill.list) {
      for (let i = 1; i < grp.items.length; i += 1) {
        assert.ok(
          grp.items[i - 1].tokens >= grp.items[i].tokens,
          `${ctx} group=${grp.id} prev=${grp.items[i - 1].tokens} curr=${grp.items[i].tokens}`,
        );
      }
    }
  }

  // Property 3 (140 trials): 轨迹压缩事件（COMPACTION / CONTEXT_COMPACTION / CHECKPOINT）计数与 before → after 提取
  const compTypes = ['COMPACTION', 'CONTEXT_COMPACTION', 'CHECKPOINT', 'CORTEX_STEP_TYPE_COMPACTION'];
  for (let trial = 0; trial < 140; trial += 1) {
    const reqCount = randInt(2, 18);
    const steps = [];
    const generatorMetadata = [];
    let expectedCompactions = 0;
    const reqTokens = [];

    for (let r = 0; r < reqCount; r += 1) {
      const stepIdx = steps.length;
      steps.push({ type: 'CORTEX_STEP_TYPE_PLANNER_RESPONSE' });
      const inp = randInt(1000, 30_000);
      const read = randInt(5000, 180_000);
      const write = randInt(0, 10_000);
      const tot = inp + read + write;
      reqTokens.push(tot);
      generatorMetadata.push({
        stepIndices: [stepIdx],
        chatModel: {
          streamingDuration: `${randInt(1, 9)}.${randInt(0, 9)}s`,
          timeToFirstToken: { seconds: 0, nanos: randInt(100, 900) * 1_000_000 },
          chatStartMetadata: { contextWindowMetadata: { maxContextTokens: 500_000 } },
          usage: {
            responseId: `resp-${trial}-${r}`,
            apiProvider: 'API_PROVIDER_GOOGLE_GEMINI',
            inputTokens: String(inp),
            cacheReadTokens: String(read),
            cacheWriteTokens: String(write),
            outputTokens: String(randInt(100, 3000)),
            thinkingOutputTokens: String(randInt(0, 800)),
          },
        },
      });
      if (r < reqCount - 1 && rng() < 0.35) {
        steps.push({ type: compTypes[randInt(0, compTypes.length - 1)] });
        expectedCompactions += 1;
      }
    }

    const analysis = parseCascadeTrajectoryAnalysis({ trajectory: { steps, generatorMetadata } });
    const ctx = `seed=${SEED} prop=compaction trial=${trial} expectedCompactions=${expectedCompactions}`;
    assert.ok(analysis, ctx);
    assert.equal(analysis.compactionCount, expectedCompactions, ctx);
    assert.equal(analysis.points.length, reqCount, ctx);
    for (const c of analysis.compactions) {
      assert.ok(c.pointIndex >= 1 && c.pointIndex < reqCount, ctx);
      assert.equal(c.beforeTokens, reqTokens[c.pointIndex - 1], ctx);
      assert.equal(c.afterTokens, reqTokens[c.pointIndex], ctx);
      assert.equal(c.freedTokens, Math.max(0, c.beforeTokens - c.afterTokens), ctx);
    }
  }

  // Property 4 (140 trials): 周期窗口 [resetAtMs - window, resetAtMs] 严格边界对齐与无 reset 回退
  for (let trial = 0; trial < 140; trial += 1) {
    const windowMs = rng() < 0.5 ? 5 * 3_600_000 : 7 * 86_400_000;
    const nowMs = 1_765_000_000_000 + randInt(0, 50_000) * 1000;
    const remMs = randInt(300_000, windowMs - 300_000);
    const resetAtMs = nowMs + remMs;
    const windowStartMs = resetAtMs - windowMs;
    const startSlot = Math.floor(windowStartMs / 300_000);
    const endSlot = Math.floor(nowMs / 300_000);

    const slotMap = new Map();
    let expectedAlignedTok = 0;
    let expectedRollingTok = 0;
    const rollingStartSlot = Math.floor(nowMs / 300_000) - Math.ceil(windowMs / 300_000) + 1;

    for (let k = 0; k < 25; k += 1) {
      const offsetSlots = randInt(-Math.ceil(windowMs / 300_000) - 20, 5);
      const slotIdx = Math.floor(nowMs / 300_000) + offsetSlots;
      if (slotMap.has(slotIdx)) continue;
      const tok = randInt(100, 50_000);
      slotMap.set(slotIdx, { tokens: tok, turns: 1 });
      if (slotIdx >= startSlot && slotIdx <= endSlot) expectedAlignedTok += tok;
      if (slotIdx >= rollingStartSlot && slotIdx <= endSlot) expectedRollingTok += tok;
    }

    const aligned = computeWindowAlignedTokens(slotMap, { resetAtMs, windowDurationMs: windowMs, nowMs });
    const fallback = computeWindowAlignedTokens(slotMap, { resetAtMs: null, windowDurationMs: windowMs, nowMs });
    const ctx = `seed=${SEED} prop=window trial=${trial} windowMs=${windowMs} remMs=${remMs}`;
    assert.equal(aligned.aligned, true, ctx);
    assert.equal(aligned.tokens, expectedAlignedTok, ctx);
    assert.equal(aligned.windowStartMs, Math.round(windowStartMs), ctx);
    assert.equal(fallback.aligned, false, ctx);
    assert.equal(fallback.tokens, expectedRollingTok, ctx);
  }
});
