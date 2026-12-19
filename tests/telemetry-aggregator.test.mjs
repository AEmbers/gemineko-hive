import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  computeAgentTokenSplit,
  computeContextBreakdown,
  computeEstimatedFullTokens,
  computeLinearDepletionEta,
  computePoolUsageForecast,
  createTelemetryAggregator,
  extractRowTokenUsage,
  extractSubagentRefsFromRow,
  isReasonableSpeedSample,
  SPEED_SAMPLE_LARGE_OUTPUT_TOKENS,
  SPEED_SAMPLE_MAX_TOK_PER_SEC,
  SPEED_SAMPLE_MIN_DT_FOR_LARGE_OUTPUT_MS,
  SPEED_SAMPLE_MIN_DT_MS,
  SPEED_SAMPLE_SHORT_STEP_MAX_TOK_PER_SEC,
} from '../src/telemetry/telemetry-aggregator.mjs';
import {
  resolveModelContextLimit,
  resolveModelContextWindow,
} from '../src/theme/quota-context-monitor.mjs';
import {
  DEFAULT_HOST_THEME_CONFIG,
  sanitizeHostThemeConfig,
} from '../src/theme/host-theme-config.mjs';
import {
  OFFICIAL_BUILTIN_WIDGET_IDS,
  WIDGET_SLOT_CATALOG,
  WIDGET_SLOT_MAP,
  createWidgetPackManager,
} from '../src/theme/widget-store.mjs';
import { createThemeStudioHandler } from '../src/mcp/theme-studio-server.mjs';
import { createHiveSidecarServer } from '../src/sidecar/server.mjs';

function makeTmpDir(prefix = 'gemineko-telemetry-test-') {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function writeJsonl(filePath, rows) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const lines = rows.map((r) => (typeof r === 'string' ? r : JSON.stringify(r)));
  fs.writeFileSync(filePath, `${lines.join('\n')}\n`, 'utf8');
}

function isoDaysAgo(baseNowMs, daysAgo, hour = 14, minute = 0) {
  const base = new Date(baseNowMs);
  const dt = new Date(base.getFullYear(), base.getMonth(), base.getDate() - daysAgo, hour, minute, 0, 0);
  return dt.toISOString();
}

test('empty or missing brain directory returns clean zero-activity overview and never fakes 0% quota', () => {
  const tmp = makeTmpDir();
  try {
    const missingBrain = path.join(tmp, 'does-not-exist');
    const quotaPath = path.join(tmp, 'quota-snapshot.json');
    const fixedNow = Date.parse('2026-12-02T08:00:00.000Z');
    const agg = createTelemetryAggregator({
      brainDir: missingBrain,
      quotaSnapshotPath: quotaPath,
      nowFn: () => fixedNow,
    });

    const ov = agg.getOverview();
    assert.equal(ov.ok, true);
    assert.equal(ov.current.conversationId, '');
    assert.equal(ov.current.usedTokens, 0);
    assert.equal(ov.today.turns, 0);
    assert.equal(ov.today.totalTokens, 0);
    assert.equal(ov.roles.mvpRole, null);
    assert.equal(ov.roles.items.length, 6);
    assert.equal(ov.roles.neon.turns, 0);
    assert.equal(ov.roles.helium.turns, 0);
    assert.equal(ov.heatmap18w.weekCount, 18);
    assert.equal(ov.heatmap18w.dayCount, 126);
    assert.equal(ov.heatmap18w.weeks.length, 18);
    assert.equal(ov.heatmap18w.days.length, 126);
    assert.equal(ov.heatmap18w.cells.length, 126);
    assert.equal(ov.daily30d.length, 30);
    assert.deepEqual(ov.topSessions, []);

    // Critical: unsynced quota MUST be null, never 0
    assert.equal(ov.quota.synced, false);
    assert.equal(ov.quota.status, 'unsynced');
    assert.equal(ov.quota.effectiveRemainingPct, null);
    assert.equal(ov.quota.fiveHourRemainingPct, null);
    assert.equal(ov.quota.weeklyRemainingPct, null);
    assert.equal(ov.quota.etaMs, null);
    assert.equal(ov.quota.groups.gemini.effectiveRemainingPct, null);
    assert.equal(ov.quota.groups.claude_gpt.fiveHourRemainingPct, null);
    assert.equal(ov.quota.groups.orchestrator.weeklyRemainingPct, null);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('multi-format transcript parsing tolerates bad lines, computes cache hit rate and handles CHECKPOINT reset', () => {
  const tmp = makeTmpDir();
  try {
    const brainDir = path.join(tmp, 'brain');
    const quotaPath = path.join(tmp, 'quota.json');
    const fixedNow = Date.parse('2026-12-02T08:00:00.000Z');

    // Direct unit test of extractRowTokenUsage across 3 schemas
    const direct = extractRowTokenUsage({
      input_tokens: 4000,
      cache_read_tokens: 6000,
      output_tokens: 500,
    });
    assert.equal(direct.inputTokens, 4000);
    assert.equal(direct.cacheReadTokens, 6000);
    assert.equal(direct.outputTokens, 500);
    assert.equal(direct.contextTokens, 10000);

    const geminiMeta = extractRowTokenUsage({
      usageMetadata: {
        promptTokenCount: 10000,
        cachedContentTokenCount: 6000,
        candidatesTokenCount: 500,
      },
    });
    assert.equal(geminiMeta.inputTokens, 4000);
    assert.equal(geminiMeta.cacheReadTokens, 6000);
    assert.equal(geminiMeta.outputTokens, 500);
    assert.equal(geminiMeta.contextTokens, 10000);

    const anthropicUsage = extractRowTokenUsage({
      usage: {
        input_tokens: 2000,
        cache_read_input_tokens: 8000,
        output_tokens: 1000,
      },
    });
    assert.equal(anthropicUsage.inputTokens, 2000);
    assert.equal(anthropicUsage.cacheReadTokens, 8000);
    assert.equal(anthropicUsage.outputTokens, 1000);
    assert.equal(anthropicUsage.contextTokens, 10000);

    // Session 1: Antigravity nested path with malformed lines + CHECKPOINT + multi-format rows
    const conv1Log = path.join(brainDir, 'conv-alpha-1111', '.system_generated', 'logs', 'transcript.jsonl');
    writeJsonl(conv1Log, [
      '{corrupt json line without closing brace',
      '',
      {
        step_index: 0,
        source: 'USER',
        type: 'USER_MESSAGE',
        created_at: isoDaysAgo(fixedNow, 0, 10, 0),
        content: '<USER_REQUEST>\n帮我分析遥测聚合器性能\n</USER_REQUEST>',
      },
      {
        step_index: 1,
        type: 'PLANNER_RESPONSE',
        created_at: isoDaysAgo(fixedNow, 0, 10, 1),
        model: 'gemini-4-neon-high',
        input_tokens: 100000,
        cache_read_tokens: 300000,
        output_tokens: 2000,
        tool_calls: [{ name: 'mcp_agy-dart_fast_read_file' }, { name: 'edit_file' }],
      },
      {
        step_index: 2,
        type: 'CHECKPOINT',
        created_at: isoDaysAgo(fixedNow, 0, 10, 2),
      },
      {
        step_index: 3,
        type: 'PLANNER_RESPONSE',
        created_at: isoDaysAgo(fixedNow, 0, 10, 5),
        model: 'gemini-4-neon-high',
        usageMetadata: {
          promptTokenCount: 50000,
          cachedContentTokenCount: 40000,
          candidatesTokenCount: 1000,
        },
        tool_calls: [{ name: 'read_file' }],
      },
    ]);

    // Session 2: flat <conv>/transcript.jsonl with Anthropic usage
    const conv2Log = path.join(brainDir, 'conv-beta-2222', 'transcript.jsonl');
    writeJsonl(conv2Log, [
      {
        step_index: 1,
        created_at: isoDaysAgo(fixedNow, 0, 9, 0),
        model: 'claude-sonnet-5',
        usage: {
          input_tokens: 5000,
          cache_read_input_tokens: 15000,
          output_tokens: 2500,
        },
        tool_calls: [{ name: 'run_command' }],
      },
    ]);

    const agg = createTelemetryAggregator({
      brainDir,
      quotaSnapshotPath: quotaPath,
      nowFn: () => fixedNow,
    });
    const ov = agg.getOverview();

    // Current should pick conv-alpha-1111 (latest timestamp)
    assert.equal(ov.current.conversationId, 'conv-alpha-1111');
    assert.equal(ov.current.title, '帮我分析遥测聚合器性能');
    assert.equal(ov.current.role, 'neon');
    assert.equal(ov.current.checkpointCount, 1);
    assert.equal(ov.current.checkpointStep, 2);
    // After CHECKPOINT, context window reflects only post-checkpoint prompt (50,000 / 500,000 = 10%)
    assert.equal(ov.current.usedTokens, 50000);
    assert.equal(ov.current.contextLimit, 500000);
    assert.equal(ov.current.contextPct, 10);

    // Session 1 totals: input = 100k + 10k = 110k, cacheRead = 300k + 40k = 340k, output = 3k
    assert.equal(ov.current.sessionInputTokens, 110000);
    assert.equal(ov.current.sessionCacheReadTokens, 340000);
    assert.equal(ov.current.sessionOutputTokens, 3000);
    // Cache hit rate = 340k / (110k + 340k) = 340/450 = 0.7556 -> 76%
    assert.equal(ov.current.cacheHitRate, 0.7556);
    assert.equal(ov.current.cacheHitPct, 76);

    // Today totals across both sessions: input = 115k, cacheRead = 355k, output = 5.5k, turns = 3
    assert.equal(ov.today.turns, 3);
    assert.equal(ov.today.sessions, 2);
    assert.equal(ov.today.inputTokens, 115000);
    assert.equal(ov.today.cacheReadTokens, 355000);
    assert.equal(ov.today.outputTokens, 5500);
    assert.equal(ov.today.totalTokens, 475500);
    assert.equal(ov.topSessions.length, 2);
    assert.equal(ov.topSessions[0].conversationId, 'conv-alpha-1111');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('mtime+size file cache and 3s TTL overview cache avoid redundant reparsing', async () => {
  const tmp = makeTmpDir();
  try {
    const brainDir = path.join(tmp, 'brain');
    const quotaPath = path.join(tmp, 'quota.json');
    let fakeNow = Date.parse('2026-12-02T08:00:00.000Z');

    const logPath = path.join(brainDir, 'conv-cache-0001', 'transcript.jsonl');
    writeJsonl(logPath, [
      {
        created_at: isoDaysAgo(fakeNow, 0, 12, 0),
        model: 'gemini-4-hydrogen',
        input_tokens: 1000,
        cache_read_tokens: 3000,
        output_tokens: 200,
      },
    ]);

    const agg = createTelemetryAggregator({
      brainDir,
      quotaSnapshotPath: quotaPath,
      cacheTtlMs: 3000,
      nowFn: () => fakeNow,
    });

    const first = agg.getOverview();
    assert.equal(agg.getCacheStats().fileParseCount, 1);
    assert.equal(agg.getCacheStats().fileCacheHits, 0);

    // Within 3s TTL -> global overview cache hit, zero extra file scans
    fakeNow += 1000;
    const second = agg.getOverview();
    assert.equal(second.generatedAt, first.generatedAt);
    assert.equal(agg.getCacheStats().fileParseCount, 1);
    assert.equal(agg.getCacheStats().fileCacheHits, 0);

    // After 3s TTL -> re-scans directory, hits mtime+size file cache (no re-parse!)
    fakeNow += 3500;
    const third = agg.getOverview();
    assert.notEqual(third.generatedAt, first.generatedAt);
    assert.equal(agg.getCacheStats().fileParseCount, 1);
    assert.equal(agg.getCacheStats().fileCacheHits, 1);

    // Append new line -> size changes -> triggers re-parse
    fs.appendFileSync(
      logPath,
      `${JSON.stringify({
        created_at: isoDaysAgo(fakeNow, 0, 12, 5),
        model: 'gemini-4-hydrogen',
        input_tokens: 500,
        cache_read_tokens: 3500,
        output_tokens: 300,
      })}\n`,
      'utf8',
    );
    const fourth = agg.getOverview({ forceRefresh: true });
    assert.equal(agg.getCacheStats().fileParseCount, 2);
    assert.equal(fourth.today.turns, 2);
    assert.equal(fourth.today.outputTokens, 500);

    // Clear and verify non-blocking warmUpAsync populates file cache before first getOverview
    agg.clearCaches();
    const warmJob = agg.warmUpAsync({ batchSize: 2 });
    const warmRes = await warmJob.promise;
    assert.equal(warmRes.completed, true);
    assert.equal(warmRes.scanned, 1);
    const hitsBefore = agg.getCacheStats().fileCacheHits;
    const fifth = agg.getOverview({ forceRefresh: true });
    assert.equal(fifth.today.turns, 2);
    assert.equal(agg.getCacheStats().fileCacheHits, hitsBefore + 1);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('5-role MVP squad leaderboard, tool normalization and 18-week starfield heatmap work accurately', () => {
  const tmp = makeTmpDir();
  try {
    const brainDir = path.join(tmp, 'brain');
    const quotaPath = path.join(tmp, 'quota.json');
    const fixedNow = Date.parse('2026-12-02T08:00:00.000Z');

    writeJsonl(path.join(brainDir, 'conv-squad', 'transcript.jsonl'), [
      {
        created_at: isoDaysAgo(fixedNow, 0, 10, 0),
        model: 'gemini-4-neon',
        input_tokens: 10000,
        cache_read_tokens: 10000,
        output_tokens: 1000,
        tool_calls: [{ name: 'mcp_agy-dart_fast_read_file' }, { name: 'read_file' }],
      },
      {
        created_at: isoDaysAgo(fixedNow, 1, 11, 0),
        model: 'claude-sonnet-5',
        input_tokens: 40000,
        cache_read_tokens: 60000,
        output_tokens: 5000,
        tool_calls: [{ name: 'edit_file' }, { name: 'edit_file' }, { name: 'run_command' }],
      },
      {
        created_at: isoDaysAgo(fixedNow, 2, 12, 0),
        model: 'gemini-4-hydrogen-flash',
        input_tokens: 8000,
        cache_read_tokens: 4000,
        output_tokens: 800,
        tool_calls: [{ name: 'mcp_agy-dart_context_ctx_search' }],
      },
      {
        created_at: isoDaysAgo(fixedNow, 3, 12, 0),
        model: 'gemini-4-carbon-ultra',
        input_tokens: 5000,
        cache_read_tokens: 5000,
        output_tokens: 500,
        tool_calls: [{ name: 'write_file' }],
      },
      {
        created_at: isoDaysAgo(fixedNow, 20, 12, 0),
        model: 'gpt-5-codex',
        input_tokens: 90000,
        cache_read_tokens: 90000,
        output_tokens: 10000,
        tool_calls: [{ name: 'run_command' }],
      },
    ]);

    const agg = createTelemetryAggregator({
      brainDir,
      quotaSnapshotPath: quotaPath,
      nowFn: () => fixedNow,
    });
    const ov = agg.getOverview();

    // GPT has highest all-time tokens (20 days ago), but Claude has highest tokens in last 7 days -> weekly MVP is claude!
    assert.equal(ov.roles.mvpRole, 'claude');
    const claudeRow = ov.roles.items.find((r) => r.role === 'claude');
    assert.ok(claudeRow);
    assert.equal(claudeRow.isMvp, true);
    assert.equal(claudeRow.favoriteTool, 'edit_file');
    assert.equal(claudeRow.topTools[0].count, 2);

    const neonRow = ov.roles.items.find((r) => r.role === 'neon');
    assert.equal(neonRow.favoriteTool, 'read_file');
    assert.equal(neonRow.topTools[0].count, 2);

    // 18-week starfield heatmap: 5 active days (0, 1, 2, 3, 20 days ago), current streak = 4 days
    assert.equal(ov.heatmap18w.activeDays, 5);
    assert.equal(ov.heatmap18w.currentStreakDays, 4);
    assert.equal(ov.heatmap18w.longestStreakDays, 4);
    assert.equal(ov.heatmap18w.cells.filter((c) => c.level > 0).length, 5);
    assert.equal(ov.heatmap18w.cells[ov.heatmap18w.cells.length - 1].weekIndex, 17);

    // Daily endpoint helper + TTL 缓存命中与 clearCaches 失效回归
    const d7 = agg.getDaily({ days: 7 });
    assert.equal(d7.days, 7);
    assert.equal(d7.items.length, 7);
    assert.equal(d7.summary.activeDays, 4);
    const d7Cached = agg.getDaily({ days: 7 });
    assert.equal(d7Cached, d7, 'TTL 窗口内同 days 参数应直接命中 dailyCache');
    const d30 = agg.getDaily({ days: 30 });
    assert.equal(d30.days, 30);
    assert.notEqual(d30, d7, '不同 days 参数应独立缓存');
    agg.clearCaches();
    const d7AfterClear = agg.getDaily({ days: 7 });
    assert.notEqual(d7AfterClear, d7, 'clearCaches 后应重新聚合 daily 结果');
    assert.equal(d7AfterClear.summary.activeDays, 4);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('quota snapshot atomic persistence blocks empty/null overwrite, caps 48 samples, and computes linear depletion ETA', () => {
  const tmp = makeTmpDir();
  try {
    const brainDir = path.join(tmp, 'brain');
    const quotaPath = path.join(tmp, 'quota-snapshot.json');
    const t0 = Date.parse('2026-12-02T00:00:00.000Z');

    const agg = createTelemetryAggregator({
      brainDir,
      quotaSnapshotPath: quotaPath,
      nowFn: () => t0,
    });

    // 1. Empty or all-null snapshot rejected when nothing persisted
    const rejectEmpty = agg.saveQuotaSnapshot({ planTier: 'pro', groups: { gemini: { fiveHourRemainingPct: null, weeklyRemainingPct: null } } }, t0);
    assert.equal(rejectEmpty.ok, false);
    assert.equal(rejectEmpty.ignored, true);
    assert.equal(fs.existsSync(quotaPath), false);

    // 2. Save 3 decreasing samples over 2 hours (90% -> 80% -> 70%, slope = -10%/h => 7h ETA from 70%)
    const s1 = agg.saveQuotaSnapshot({
      planTier: 'Google AI Ultra (20x)',
      aiCredits: 1200,
      observedAtMs: t0,
      groups: {
        gemini: { fiveHourRemainingPct: 90, weeklyRemainingPct: 85, fiveHourResetAtMs: t0 + 4 * 3_600_000 },
      },
    }, t0);
    assert.equal(s1.ok, true);
    assert.equal(s1.quota.synced, true);
    assert.equal(s1.quota.planTier, 'ultra-20x');
    assert.equal(s1.quota.etaMs, null); // Single sample cannot compute slope

    const t1 = t0 + 3_600_000;
    agg.saveQuotaSnapshot({
      observedAtMs: t1,
      groups: { gemini: { fiveHourRemainingPct: 80, weeklyRemainingPct: 84 } },
    }, t1);

    const t2 = t0 + 2 * 3_600_000;
    const s3 = agg.saveQuotaSnapshot({
      observedAtMs: t2,
      groups: { gemini: { fiveHourRemainingPct: 70, weeklyRemainingPct: 83 } },
    }, t2);
    assert.equal(s3.ok, true);
    assert.equal(s3.quota.fiveHourRemainingPct, 70);
    assert.equal(s3.quota.weeklyRemainingPct, 83);
    assert.equal(s3.quota.burnRatePctPerHour, 10);
    assert.equal(s3.quota.etaMs, 7 * 3_600_000);

    // 3. Attempting to overwrite with empty/all-null snapshot MUST preserve existing snapshot!
    const badOverwrite = agg.saveQuotaSnapshot({ groups: {} }, t2 + 1000);
    assert.equal(badOverwrite.ok, false);
    assert.equal(badOverwrite.preservedExisting, true);
    assert.equal(badOverwrite.quota.synced, true);
    assert.equal(badOverwrite.quota.fiveHourRemainingPct, 70);

    // 4. Fresh aggregator instance reads persisted snapshot from disk
    const aggReloaded = createTelemetryAggregator({
      brainDir,
      quotaSnapshotPath: quotaPath,
      nowFn: () => t2,
    });
    const ovReloaded = aggReloaded.getOverview();
    assert.equal(ovReloaded.quota.synced, true);
    assert.equal(ovReloaded.quota.planTier, 'ultra-20x');
    assert.equal(ovReloaded.quota.aiCredits, 1200);
    assert.equal(ovReloaded.quota.fiveHourRemainingPct, 70);
    assert.equal(ovReloaded.quota.etaMs, 7 * 3_600_000);

    // 5. Reset jump resets ETA slope window cleanly
    const postResetEta = computeLinearDepletionEta(
      [
        { ts: t0, pct: 30 },
        { ts: t0 + 1_800_000, pct: 10 },
        // Reset jump up to 100%
        { ts: t0 + 3_600_000, pct: 100 },
        { ts: t0 + 7_200_000, pct: 90 },
      ],
      t0 + 7_200_000,
    );
    assert.equal(postResetEta.burnRatePctPerHour, 10);
    assert.equal(postResetEta.etaMs, 9 * 3_600_000);

    // 6. Flat / rising samples return null ETA
    const flatEta = computeLinearDepletionEta(
      [
        { ts: t0, pct: 80 },
        { ts: t0 + 3_600_000, pct: 80 },
      ],
      t0 + 3_600_000,
    );
    assert.equal(flatEta.etaMs, null);

    // 7. Sample history caps at 48 entries & genuine 0% exhausted is accepted
    for (let i = 0; i <= 60; i += 1) {
      const ts = t2 + (i + 1) * 60_000;
      const pct = Math.max(0, 60 - i);
      aggReloaded.saveQuotaSnapshot({
        observedAtMs: ts,
        groups: { gemini: { fiveHourRemainingPct: pct } },
      }, ts);
    }
    const persistedDoc = JSON.parse(fs.readFileSync(quotaPath, 'utf8'));
    assert.equal(persistedDoc.samples.length, 48);
    const exhaustedOv = aggReloaded.getOverview({ nowMs: t2 + 61 * 60_000, forceRefresh: true });
    assert.equal(exhaustedOv.quota.synced, true);
    assert.equal(exhaustedOv.quota.fiveHourRemainingPct, 0);
    assert.equal(exhaustedOv.quota.status, 'exhausted');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('slot 14 telemetry-deck registry, config, MCP tools and Sidecar telemetry HTTP APIs integrate end-to-end', async () => {
  // 1. Widget Store slot 14 (now 17 total slots) + 4 official built-in packs
  assert.equal(WIDGET_SLOT_CATALOG.length, 17);
  const tdSlot = WIDGET_SLOT_MAP.get('telemetry-deck');
  assert.ok(tdSlot);
  assert.equal(tdSlot.icon, '📊');
  assert.equal(tdSlot.label, '数据观测台');
  assert.equal(tdSlot.defaultPackId, 'official-td-holo-cone');
  assert.deepEqual([...tdSlot.allowedRenderers], [
    'holo-cone',
    'holo-prism',
    'holo-nebula',
    'archive-console',
    'custom-css',
    'native',
  ]);

  const expectedPackIds = [
    'official-td-holo-cone',
    'official-td-holo-prism',
    'official-td-holo-nebula',
    'official-td-archive-console',
  ];
  for (const id of expectedPackIds) {
    assert.equal(OFFICIAL_BUILTIN_WIDGET_IDS.has(id), true, `missing builtin id ${id}`);
  }

  assert.equal(DEFAULT_HOST_THEME_CONFIG.widgetSlots['telemetry-deck'], 'official-td-holo-cone');
  const sanitized = sanitizeHostThemeConfig({ widgetSlots: { 'telemetry-deck': 'official-td-holo-nebula' } });
  assert.equal(sanitized.widgetSlots['telemetry-deck'], 'official-td-holo-nebula');
  const sanitizedLegacy = sanitizeHostThemeConfig({ widgetSlots: { 'telemetry-deck': 'official-td-chronograph-hud' } });
  assert.equal(sanitizedLegacy.widgetSlots['telemetry-deck'], 'official-td-holo-nebula');
  const sanitizedNative = sanitizeHostThemeConfig({ widgetSlots: { 'telemetry-deck': 'native' } });
  assert.equal(sanitizedNative.widgetSlots['telemetry-deck'], 'native');

  const tmp = makeTmpDir();
  let sidecar = null;
  try {
    const widgetMgr = createWidgetPackManager({
      widgetsDir: path.join(tmp, 'widgets'),
      disableNetwork: true,
    });
    const reg = await widgetMgr.getWidgetRegistry();
    const tdPacks = reg.registry.filter((p) => p.slot === 'telemetry-deck');
    assert.equal(tdPacks.length, 4);
    assert.deepEqual(
      tdPacks.map((p) => p.id).sort(),
      [...expectedPackIds].sort(),
    );

    // 2. MCP Theme Studio supports slot 14 + legacy alias compatibility
    const mcp = createThemeStudioHandler({
      endpointPath: path.join(tmp, 'no-live-endpoint.json'),
      themeConfigPath: path.join(tmp, 'theme-config.json'),
      themePacksDir: path.join(tmp, 'themes'),
      widgetsDir: path.join(tmp, 'widgets'),
    });
    const spec = await mcp.callTool('theme_studio_get_spec');
    assert.equal(spec.widgetSlotCount, 17);
    const listRes = await mcp.callTool('theme_studio_list_widgets', { slot: 'telemetry-deck' });
    assert.equal(listRes.ok, true);
    assert.equal(listRes.widgets.length, 4);
    const switchRes = await mcp.callTool('theme_studio_set_widget_slot', {
      slot: 'telemetry-deck',
      widgetId: 'official-td-holo-prism',
    });
    assert.equal(switchRes.ok, true);
    assert.equal(switchRes.widgetSlots['telemetry-deck'], 'official-td-holo-prism');
    const legacySwitchRes = await mcp.callTool('theme_studio_set_widget_slot', {
      slot: 'telemetry-deck',
      widgetId: 'official-td-neko-bridge',
    });
    assert.equal(legacySwitchRes.ok, true);
    assert.equal(legacySwitchRes.widgetSlots['telemetry-deck'], 'official-td-holo-prism');

    // 3. Sidecar HTTP routes: GET /api/telemetry/overview, GET /api/telemetry/daily, POST /api/telemetry/quota-snapshot
    const brainDir = path.join(tmp, 'brain');
    writeJsonl(path.join(brainDir, 'conv-http-01', '.system_generated', 'logs', 'transcript.jsonl'), [
      {
        created_at: new Date().toISOString(),
        model: 'gemini-4-neon',
        input_tokens: 12000,
        cache_read_tokens: 36000,
        output_tokens: 1500,
        tool_calls: [{ name: 'read_file' }],
      },
    ]);

    sidecar = await createHiveSidecarServer({
      port: 0,
      enableCdp: false,
      disableNetwork: true,
      autoHealNativePatch: false,
      brainDir,
      quotaSnapshotPath: path.join(tmp, 'sidecar-quota.json'),
      themeConfigPath: path.join(tmp, 'sidecar-theme.json'),
      themePacksDir: path.join(tmp, 'sidecar-themes'),
      widgetPacksDir: path.join(tmp, 'sidecar-widgets'),
      runtimeEndpointPath: path.join(tmp, 'runtime-endpoint.json'),
    });

    // Auth required on GET /api/telemetry/overview & /api/telemetry/daily (prevents cross-origin session leak)
    const unauthOv = await sidecar.inject({ method: 'GET', url: '/api/telemetry/overview' });
    assert.equal(unauthOv.statusCode, 403);
    const unauthDaily = await sidecar.inject({ method: 'GET', url: '/api/telemetry/daily?days=14' });
    assert.equal(unauthDaily.statusCode, 403);

    const authHeaders = { 'X-Sidecar-Token': sidecar.sideToken };
    const ovResp = await sidecar.inject({ method: 'GET', url: '/api/telemetry/overview', headers: authHeaders });
    assert.equal(ovResp.statusCode, 200);
    const ovJson = ovResp.json();
    assert.equal(ovJson.ok, true);
    assert.equal(ovJson.current.conversationId, 'conv-http-01');
    assert.equal(ovJson.quota.synced, false);
    assert.equal(ovJson.quota.effectiveRemainingPct, null);
    assert.equal(ovJson.daily30d.length, 30);
    assert.equal(ovJson.heatmap18w.dayCount, 126);
    assert.equal(ovJson.heatmap18w.days.length, 126);

    const dailyResp = await sidecar.inject({ method: 'GET', url: '/api/telemetry/daily?days=14', headers: authHeaders });
    assert.equal(dailyResp.statusCode, 200);
    const dailyJson = dailyResp.json();
    assert.equal(dailyJson.ok, true);
    assert.equal(dailyJson.days, 14);
    assert.equal(dailyJson.items.length, 14);
    assert.equal(dailyJson.daily.length, 14);

    // Auth required on POST /api/telemetry/quota-snapshot
    const unauthPost = await sidecar.inject({
      method: 'POST',
      url: '/api/telemetry/quota-snapshot',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ groups: { gemini: { fiveHourRemainingPct: 88 } } }),
    });
    assert.equal(unauthPost.statusCode, 403);

    // Valid POST persists and updates subsequent GET /api/telemetry/overview immediately
    const okPost = await sidecar.inject({
      method: 'POST',
      url: '/api/telemetry/quota-snapshot',
      headers: {
        'Content-Type': 'application/json',
        'X-Sidecar-Token': sidecar.sideToken,
      },
      body: JSON.stringify({
        planTier: 'pro',
        groups: {
          gemini: { fiveHourRemainingPct: 88, weeklyRemainingPct: 72 },
        },
      }),
    });
    assert.equal(okPost.statusCode, 200);
    assert.equal(okPost.json().ok, true);

    const ovAfter = await sidecar.inject({ method: 'GET', url: '/api/telemetry/overview', headers: authHeaders });
    assert.equal(ovAfter.json().quota.synced, true);
    assert.equal(ovAfter.json().quota.fiveHourRemainingPct, 88);
    assert.equal(ovAfter.json().quota.weeklyRemainingPct, 72);

    // Empty POST returns 400 and preserves existing quota
    const emptyPost = await sidecar.inject({
      method: 'POST',
      url: '/api/telemetry/quota-snapshot',
      headers: {
        'Content-Type': 'application/json',
        'X-Sidecar-Token': sidecar.sideToken,
      },
      body: JSON.stringify({ groups: { gemini: { fiveHourRemainingPct: null } } }),
    });
    assert.equal(emptyPost.statusCode, 400);
    assert.equal(emptyPost.json().preservedExisting, true);

    const ovPreserved = await sidecar.inject({ method: 'GET', url: '/api/telemetry/overview', headers: authHeaders });
    assert.equal(ovPreserved.json().quota.fiveHourRemainingPct, 88);
  } finally {
    if (sidecar) await sidecar.close();
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('recent token velocity series and 5h/weekly usage forecast predict exhaustion, projected usage and overage accurately', () => {
  const nowMs = Date.parse('2026-12-02T15:30:00+08:00');

  // 1. 5h 池：已过 1h（剩余重置 4h），已消耗 30%（剩余 70%）-> 速率 30%/h，约 2h20m 用光，周期末预计总耗 150%（超 +50%）
  const fhOver = computePoolUsageForecast({
    remainingPct: 70,
    resetAtMs: nowMs + 4 * 3_600_000,
    windowDurationMs: 5 * 3_600_000,
    nowMs,
  });
  assert.equal(fhOver.willExhaust, true);
  assert.equal(fhOver.projectedTotalUsedPct, 150);
  assert.equal(fhOver.projectedOverPct, 50);
  assert.equal(fhOver.projectedRemainingPct, 0);
  assert.ok(fhOver.etaToEmptyMs > 2 * 3_600_000 && fhOver.etaToEmptyMs < 2.5 * 3_600_000);

  // 2. Weekly 池：已过 2 天（剩余重置 5 天），已消耗 20%（剩余 80%）-> 预计周结束共耗 70%（不会用光，余 30%）
  const wkSafe = computePoolUsageForecast({
    remainingPct: 80,
    resetAtMs: nowMs + 5 * 86_400_000,
    windowDurationMs: 7 * 86_400_000,
    nowMs,
  });
  assert.equal(wkSafe.willExhaust, false);
  assert.equal(wkSafe.projectedTotalUsedPct, 70);
  assert.equal(wkSafe.projectedRemainingPct, 30);
  assert.equal(wkSafe.projectedOverPct, 0);
  assert.ok(wkSafe.etaToEmptyMs > 7 * 86_400_000);

  // 3. 聚合器端到端：生成 24 点近期 Tok 速率序列并把 fiveHourForecast/weeklyForecast 透传到 overview
  const tmp = makeTmpDir('gemineko-vel-test-');
  try {
    const brainDir = path.join(tmp, 'brain');
    writeJsonl(path.join(brainDir, 'conv-vel-1', '.system_generated', 'logs', 'transcript.jsonl'), [
      {
        created_at: new Date(nowMs - 40 * 60_000).toISOString(),
        model: 'gemini-4-neon',
        input_tokens: 40_000,
        cache_read_tokens: 160_000,
        output_tokens: 5_000,
      },
      {
        created_at: new Date(nowMs - 8 * 60_000).toISOString(),
        model: 'gemini-4-neon',
        input_tokens: 60_000,
        cache_read_tokens: 240_000,
        output_tokens: 10_000,
      },
    ]);
    const agg = createTelemetryAggregator({
      brainDir,
      quotaSnapshotPath: path.join(tmp, 'quota.json'),
      nowFn: () => nowMs,
    });
    agg.saveQuotaSnapshot({
      observedAtMs: nowMs,
      planTier: 'ultra',
      groups: {
        gemini: {
          fiveHourRemainingPct: 86,
          weeklyRemainingPct: 81,
          weeklyResetAtMs: nowMs + (5 * 24 + 21) * 3_600_000,
        },
      },
    });
    const ov = agg.getOverview({ nowMs, forceRefresh: true });
    assert.ok(ov.velocity && Array.isArray(ov.velocity.series));
    assert.equal(ov.velocity.series.length, 24);
    assert.ok(ov.velocity.currentTokPerMin > 0, 'recent 15m tokens should yield positive currentTokPerMin');
    assert.ok(ov.velocity.peakTokPerMin >= ov.velocity.currentTokPerMin);
    assert.equal(ov.velocity.tokensLast1h, 515_000);
    assert.ok(ov.quota.fiveHourForecast, 'fiveHourForecast must be populated even without 5h reset timer via token-pace fallback');
    assert.ok(ov.quota.weeklyForecast, 'weeklyForecast must be populated via window-avg');
    assert.equal(ov.quota.weeklyForecast.willExhaust, true);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

// ==================== Issue #44: 遥测观测台 v2 端到端与确定性种子 PBT ====================

function makeMulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

test('Issue #44: subagent split, speed/TTFT, thisMonth, real context window, and dual-pool full estimate integrate end-to-end', () => {
  const tmp = makeTmpDir('gemineko-v2-e2e-');
  try {
    const brainDir = path.join(tmp, 'brain');
    const nowMs = Date.parse('2026-12-06T12:00:00+08:00');
    const subConvId = '11111111-2222-3333-4444-555555555555';

    // 主代理会话：含 2 轮输出 + invoke_subagent 触发子代理 + 本月历史会话
    writeJsonl(path.join(brainDir, 'main-conv-001', '.system_generated', 'logs', 'transcript.jsonl'), [
      {
        step_index: 0,
        source: 'USER_EXPLICIT',
        type: 'USER_INPUT',
        created_at: new Date(nowMs - 30_000).toISOString(),
        content: '排查遥测观测台指标',
      },
      {
        step_index: 1,
        source: 'MODEL',
        type: 'PLANNER_RESPONSE',
        created_at: new Date(nowMs - 20_000).toISOString(),
        model: 'gemini-4-neon-high',
        input_tokens: 10_000,
        cache_read_tokens: 40_000,
        output_tokens: 1_000,
        thinking: 'Checking telemetry aggregator architecture...',
        content: '先派发子代理检查',
        tool_calls: [{ name: 'invoke_subagent', args: { Role: 'Investigator' } }],
      },
      {
        step_index: 2,
        source: 'MODEL',
        type: 'GENERIC',
        created_at: new Date(nowMs - 18_000).toISOString(),
        content: `Created the following subagent:\n{\n  "conversationId": "${subConvId}"\n}`,
      },
      {
        step_index: 3,
        source: 'MODEL',
        type: 'PLANNER_RESPONSE',
        created_at: new Date(nowMs - 8_000).toISOString(),
        model: 'gemini-4-neon-high',
        input_tokens: 5_000,
        cache_read_tokens: 45_000,
        output_tokens: 1_500,
        ttft_ms: 1200,
        duration_ms: 10_000,
        thinking: 'Synthesizing final plan',
        content: '这是完整的改造方案与测试验证步骤。',
      },
    ]);

    // 子代理会话
    writeJsonl(path.join(brainDir, subConvId, '.system_generated', 'logs', 'transcript.jsonl'), [
      {
        step_index: 0,
        source: 'MODEL',
        type: 'PLANNER_RESPONSE',
        created_at: new Date(nowMs - 15_000).toISOString(),
        model: 'gemini-4-hydrogen',
        input_tokens: 8_000,
        cache_read_tokens: 22_000,
        output_tokens: 600,
      },
    ]);

    // 同月更早一天（Claude 池）
    writeJsonl(path.join(brainDir, 'claude-month-conv', 'transcript.jsonl'), [
      {
        step_index: 0,
        source: 'MODEL',
        type: 'PLANNER_RESPONSE',
        created_at: new Date(nowMs - 2 * 3_600_000).toISOString(),
        model: 'claude-sonnet-5',
        input_tokens: 20_000,
        cache_read_tokens: 80_000,
        output_tokens: 2_000,
      },
    ]);

    const agg = createTelemetryAggregator({
      brainDir,
      quotaSnapshotPath: path.join(tmp, 'quota.json'),
      nowFn: () => nowMs,
    });
    agg.saveQuotaSnapshot({
      observedAtMs: nowMs,
      planTier: 'ultra-20x',
      groups: {
        gemini: { fiveHourRemainingPct: 80, weeklyRemainingPct: 90, fiveHourResetAtMs: nowMs + 3 * 3_600_000 },
        // claude-month-conv 位于 nowMs - 2h，重置窗口 [resetAtMs - 5h, resetAtMs] 需覆盖该时间点
        claude_gpt: { fiveHourRemainingPct: 75, weeklyRemainingPct: 85, fiveHourResetAtMs: nowMs + 2 * 3_600_000 },
      },
    }, nowMs);

    const ov = agg.getOverview({ conversationId: 'main-conv-001', nowMs, forceRefresh: true });

    // 1. 主代理 vs 子代理拆分
    assert.equal(ov.current.agentSplit.subagentCount, 1);
    assert.equal(ov.current.agentSplit.mainTokens, 102_500);
    assert.equal(ov.current.agentSplit.subagentTokens, 30_600);
    assert.equal(ov.current.agentSplit.combinedTotalTokens, 133_100);

    // 2. 模型真实窗口上限（Gemini 4 = 1M）与构成
    assert.equal(ov.current.contextLimit, 500_000);
    assert.equal(ov.current.contextWindowLimit, 1_000_000);
    assert.equal(ov.current.contextBreakdown.cacheReadTokens, 45_000);
    assert.equal(ov.current.contextBreakdown.uncachedInputTokens, 5_000);
    assert.equal(ov.current.contextBreakdown.cacheSharePct, 90);
    assert.equal(ov.current.contextBreakdown.uncachedSharePct, 10);

    // 3. 速度深度指标 & TTFT
    assert.equal(ov.current.speed.sampleCount, 2);
    assert.equal(ov.current.speed.latestTokPerSec, 150);
    assert.equal(ov.current.speed.peakTokPerSec, 150);
    assert.equal(ov.current.speed.latestTtftMs, 1200);
    assert.equal(ov.current.speed.ttftSource, 'explicit');
    assert.equal(ov.current.speed.totalOutputTokens, 2500);
    assert.equal(ov.current.speed.thinkingOutputTokens + ov.current.speed.contentOutputTokens, 2500);

    // 4. 本月用量
    assert.equal(ov.thisMonth.month, '2026-12');
    assert.equal(ov.thisMonth.totalTokens, 102_500 + 30_600 + 102_000);

    // 5. 分池周期用量与约满额反推（Gemini 5h 已用 20%，池用量 133,100 -> 约 665,500 满额；Claude 5h 已用 25%，池用量 102,000 -> 约 408,000 满额）
    assert.equal(ov.quota.groups.gemini.fiveHourForecast.poolTokensInWindow, 133_100);
    assert.equal(ov.quota.groups.gemini.fiveHourForecast.estimatedFullTokens, 665_500);
    assert.equal(ov.quota.groups.claude_gpt.fiveHourForecast.poolTokensInWindow, 102_000);
    assert.equal(ov.quota.groups.claude_gpt.fiveHourForecast.estimatedFullTokens, 408_000);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('PBT [Issue #44]: deterministic-seed property tests for agent split conservation, cycle safety, speed/TTFT bounds, full-quota safety and context window invariants', () => {
  const SEED = 20261206;
  const rng = makeMulberry32(SEED);
  const randInt = (min, max) => min + Math.floor(rng() * (max - min + 1));

  // Property 1 (140 trials): 主/子代理图聚合守恒与防环不变量
  for (let trial = 0; trial < 140; trial += 1) {
    const nodeCount = randInt(1, 10);
    const sessionById = new Map();
    const ids = Array.from({ length: nodeCount }, (_, i) => `conv-${trial}-${i}`);
    for (let i = 0; i < nodeCount; i += 1) {
      const refCount = randInt(0, 4);
      const subagentIds = [];
      for (let r = 0; r < refCount; r += 1) {
        const pick = rng();
        if (pick < 0.15) subagentIds.push(ids[i]); // 自引用
        else if (pick < 0.30) subagentIds.push(`missing-${r}`); // 缺失子会话
        else subagentIds.push(ids[randInt(0, nodeCount - 1)]); // 含可能环路
      }
      sessionById.set(ids[i], {
        conversationId: ids[i],
        title: `T${i}`,
        role: 'neon',
        sessionInputTokens: randInt(0, 50_000),
        sessionCacheReadTokens: randInt(0, 200_000),
        sessionOutputTokens: randInt(0, 10_000),
        sessionTurns: randInt(0, 30),
        subagentIds,
      });
    }
    const split = computeAgentTokenSplit(ids[0], sessionById);
    const ctxMsg = `seed=${SEED} trial=${trial} split=${JSON.stringify(split)}`;
    assert.equal(split.combinedTotalTokens, split.mainTokens + split.subagentTokens, ctxMsg);
    assert.equal(split.mainTokens, split.mainInputTokens + split.mainCacheReadTokens + split.mainOutputTokens, ctxMsg);
    assert.equal(split.subagentTokens, split.subagentInputTokens + split.subagentCacheReadTokens + split.subagentOutputTokens, ctxMsg);
    assert.ok(split.subagentCount >= 0 && split.subagentCount < nodeCount, ctxMsg);
    assert.ok(split.mainTokens >= 0 && split.subagentTokens >= 0, ctxMsg);
  }

  // Property 2 (140 trials): 双池满额反推除零安全与单调下界不变量
  const edgePcts = [null, undefined, -10, 0, 0.5, 50, 98.9, 99, 99.5, 100, 105, Number.NaN];
  for (let trial = 0; trial < 140; trial += 1) {
    const rem = trial < edgePcts.length ? edgePcts[trial] : Number((rng() * 100).toFixed(2));
    const tok = trial % 7 === 0 ? 0 : randInt(1, 5_000_000);
    const est = computeEstimatedFullTokens(rem, tok);
    const ctxMsg = `seed=${SEED} trial=${trial} rem=${rem} tok=${tok} est=${est}`;
    if (rem === null || rem === undefined || !Number.isFinite(rem) || rem < 0 || rem > 100 || rem > 99 || tok <= 0 || 100 - rem < 1) {
      assert.equal(est, null, ctxMsg);
    } else {
      assert.ok(Number.isFinite(est) && est >= tok, ctxMsg);
    }
  }

  // Property 3 (120 trials): 上下文窗口上限 >= 压缩基线 & 构成占比守恒
  const modelPool = [
    '',
    'gemini-4-neon-high',
    'gemini-4-hydrogen-tiered-high',
    'gemini-4-carbon',
    'gemini-3-flash',
    'gemini-3-flash-lite',
    'claude-sonnet-5',
    'claude-opus-5-1m',
    'claude-3-7-sonnet',
    'gpt-5-codex',
    'gpt-6.2-sol',
    'custom-unknown-model',
  ];
  for (let trial = 0; trial < 120; trial += 1) {
    const model = modelPool[trial % modelPool.length];
    const lim = resolveModelContextLimit(model);
    const win = resolveModelContextWindow(model);
    assert.ok(lim > 0 && win >= lim, `seed=${SEED} trial=${trial} model=${model} lim=${lim} win=${win}`);

    const uncached = trial % 9 === 0 ? 0 : randInt(0, 300_000);
    const cached = trial % 11 === 0 ? 0 : randInt(0, 600_000);
    const output = randInt(0, 20_000);
    const bd = computeContextBreakdown(uncached, cached, output);
    const ctxMsg = `seed=${SEED} trial=${trial} bd=${JSON.stringify(bd)}`;
    assert.equal(bd.totalContextTokens, uncached + cached, ctxMsg);
    assert.ok(bd.cacheSharePct >= 0 && bd.cacheSharePct <= 100, ctxMsg);
    assert.ok(bd.uncachedSharePct >= 0 && bd.uncachedSharePct <= 100, ctxMsg);
    if (bd.totalContextTokens > 0) {
      assert.equal(bd.cacheSharePct + bd.uncachedSharePct, 100, ctxMsg);
    } else {
      assert.equal(bd.cacheSharePct, 0, ctxMsg);
      assert.equal(bd.uncachedSharePct, 0, ctxMsg);
    }
  }

  // Property 4 (120 trials): 速度/TTFT 与思考/正文拆分不变量（经真实文件聚合器）
  const tmp = makeTmpDir('gemineko-pbt-speed-');
  try {
    const brainDir = path.join(tmp, 'brain');
    const baseTs = Date.parse('2026-12-06T04:00:00.000Z');
    const agg = createTelemetryAggregator({
      brainDir,
      quotaSnapshotPath: path.join(tmp, 'quota.json'),
      cacheTtlMs: 0,
      nowFn: () => baseTs + 3_600_000,
    });
    for (let trial = 0; trial < 120; trial += 1) {
      const convId = `pbt-speed-${trial}`;
      const rows = [];
      let t = baseTs;
      const steps = randInt(1, 5);
      for (let s = 0; s < steps; s += 1) {
        t += randInt(1_000, 30_000);
        rows.push({
          step_index: s * 2,
          source: 'USER',
          type: 'USER_INPUT',
          created_at: new Date(t).toISOString(),
          content: `q-${s}`,
        });
        const dt = rng() < 0.2 ? randInt(-5_000, 200) : randInt(600, 45_000);
        t += Math.max(0, dt);
        const outTok = rng() < 0.15 ? 0 : randInt(10, 4_000);
        const row = {
          step_index: s * 2 + 1,
          source: 'MODEL',
          type: 'PLANNER_RESPONSE',
          created_at: new Date(t).toISOString(),
          model: modelPool[randInt(0, modelPool.length - 1)] || 'gemini-4-neon',
          input_tokens: randInt(0, 10_000),
          cache_read_tokens: randInt(0, 50_000),
          output_tokens: outTok,
          thinking: rng() < 0.6 ? 'x'.repeat(randInt(10, 200)) : '',
          content: 'y'.repeat(randInt(10, 300)),
        };
        if (rng() < 0.4) row.ttft_ms = randInt(0, 50_000);
        rows.push(row);
      }
      writeJsonl(path.join(brainDir, convId, 'transcript.jsonl'), rows);
      const ov = agg.getOverview({ conversationId: convId, forceRefresh: true });
      const sp = ov.current.speed;
      const ctxMsg = `seed=${SEED} trial=${trial} speed=${JSON.stringify(sp)}`;
      assert.ok(Number.isFinite(sp.latestTokPerSec) && sp.latestTokPerSec >= 0 && sp.latestTokPerSec <= SPEED_SAMPLE_MAX_TOK_PER_SEC, ctxMsg);
      assert.ok(Number.isFinite(sp.avgTokPerSec) && sp.avgTokPerSec >= 0 && sp.avgTokPerSec <= SPEED_SAMPLE_MAX_TOK_PER_SEC, ctxMsg);
      assert.ok(Number.isFinite(sp.peakTokPerSec) && sp.peakTokPerSec >= sp.avgTokPerSec && sp.peakTokPerSec <= SPEED_SAMPLE_MAX_TOK_PER_SEC, ctxMsg);
      assert.ok(sp.latestTtftMs >= 0 && sp.avgTtftMs >= 0, ctxMsg);
      assert.ok(sp.totalDurationMs >= sp.contentDurationMs && sp.contentDurationMs >= 0, ctxMsg);
      assert.equal(sp.thinkingOutputTokens + sp.contentOutputTokens, sp.totalOutputTokens, ctxMsg);
    }
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }

  // Sanity check on extractSubagentRefsFromRow
  const refs = extractSubagentRefsFromRow(
    { type: 'GENERIC', content: 'Created the following subagent:\n{"conversationId":"aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee"}' },
    null,
    'self-conv',
    true,
  );
  assert.deepEqual(refs.ids, ['aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee']);
});

test('speed spike gating filters 0.5s timestamp jitter (8030/s) and satisfies deterministic-seed property invariants', () => {
  const tmp = makeTmpDir('gemineko-speed-spike-');
  try {
    const brainDir = path.join(tmp, 'brain');
    const baseTs = Date.parse('2026-12-06T08:00:00.000Z');
    writeJsonl(path.join(brainDir, 'spike-conv', 'transcript.jsonl'), [
      // 1. 正常短期样本：dt = 800ms, output = 120 -> 150/s（<= 500 tok 且 <= 2500/s，保留）
      {
        step_index: 0,
        source: 'USER',
        type: 'USER_INPUT',
        created_at: new Date(baseTs).toISOString(),
        content: 'step0',
      },
      {
        step_index: 1,
        source: 'MODEL',
        type: 'PLANNER_RESPONSE',
        created_at: new Date(baseTs + 800).toISOString(),
        model: 'gemini-4-neon',
        input_tokens: 1000,
        output_tokens: 120,
      },
      // 2. 极短时间差大输出尖峰：dt = 500ms, output = 4015 -> 8030.0/s（必须过滤）
      {
        step_index: 2,
        source: 'GENERIC',
        type: 'GENERIC',
        created_at: new Date(baseTs + 10_000).toISOString(),
        content: 'tool done',
      },
      {
        step_index: 3,
        source: 'MODEL',
        type: 'PLANNER_RESPONSE',
        created_at: new Date(baseTs + 10_500).toISOString(),
        model: 'gemini-4-neon',
        input_tokens: 1000,
        output_tokens: 4015,
      },
      // 3. 显式超物理上限尖峰：duration_ms = 2000ms, output = 6000 -> 3000/s（> 2500/s，必须过滤）
      {
        step_index: 4,
        source: 'MODEL',
        type: 'PLANNER_RESPONSE',
        created_at: new Date(baseTs + 14_000).toISOString(),
        model: 'gemini-4-neon',
        duration_ms: 2000,
        input_tokens: 1000,
        output_tokens: 6000,
      },
      // 4. 正常步：dt = 5000ms, output = 1000 -> 200/s（保留）
      {
        step_index: 5,
        source: 'USER',
        type: 'USER_INPUT',
        created_at: new Date(baseTs + 20_000).toISOString(),
        content: 'step4',
      },
      {
        step_index: 6,
        source: 'MODEL',
        type: 'PLANNER_RESPONSE',
        created_at: new Date(baseTs + 25_000).toISOString(),
        model: 'gemini-4-neon',
        input_tokens: 1000,
        output_tokens: 1000,
      },
    ]);

    const agg = createTelemetryAggregator({
      brainDir,
      quotaSnapshotPath: path.join(tmp, 'quota.json'),
      nowFn: () => baseTs + 30_000,
    });
    const ov = agg.getOverview({ conversationId: 'spike-conv', forceRefresh: true });
    const sp = ov.current.speed;

    assert.equal(sp.sampleCount, 2, 'only the 2 reasonable speed samples should be counted');
    assert.equal(sp.peakTokPerSec, 200, '8030/s & 3000/s spikes must never enter peakTokPerSec');
    assert.equal(sp.latestTokPerSec, 200);
    // avg = (120 + 1000) / (0.8 + 5.0) = 1120 / 5.8 = 193.1
    assert.equal(sp.avgTokPerSec, 193.1);
    // Total session output tokens must still conserve all 4 steps
    assert.equal(sp.totalOutputTokens, 120 + 4015 + 6000 + 1000);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }

  // Deterministic-seed PBT (120 trials) for isReasonableSpeedSample gating boundary invariants
  const SEED = 20261207;
  const rng = makeMulberry32(SEED);
  const randInt = (min, max) => min + Math.floor(rng() * (max - min + 1));
  const edgeCases = [
    [500, 4015, 8030],
    [150, 80, 533.3],
    [499, 100, 200.4],
    [750, 400, 533.3],
    [1199, 501, 417.8],
    [1200, 501, 417.5],
    [1199, 384, 320.3],
    [1199, 380, 316.9],
    [2000, 5001, 2500.5],
    [2000, 5000, 2500],
    [0, 100, 100],
    [1000, 0, 0],
  ];
  for (let trial = 0; trial < 120; trial += 1) {
    let dur;
    let out;
    let tps;
    if (trial < edgeCases.length) {
      [dur, out, tps] = edgeCases[trial];
    } else {
      dur = randInt(-100, 10_000);
      out = randInt(-10, 8_000);
      tps = dur > 0 ? Number((out / (dur / 1000)).toFixed(1)) : 0;
    }
    const ok = isReasonableSpeedSample(dur, out, tps);
    const ctxMsg = `seed=${SEED} trial=${trial} dur=${dur} out=${out} tps=${tps} ok=${ok}`;
    const expected =
      dur >= SPEED_SAMPLE_MIN_DT_MS &&
      out > 0 &&
      tps >= 0 &&
      tps <= SPEED_SAMPLE_MAX_TOK_PER_SEC &&
      !(
        dur < SPEED_SAMPLE_MIN_DT_FOR_LARGE_OUTPUT_MS &&
        (out > SPEED_SAMPLE_LARGE_OUTPUT_TOKENS || tps > SPEED_SAMPLE_SHORT_STEP_MAX_TOK_PER_SEC)
      );
    assert.equal(ok, expected, ctxMsg);
  }
});

test('short-step 534 tok/s tool/burst pulses over 54.5 tok/s steady sessions are filtered or smoothed', () => {
  const tmp = makeTmpDir('gemineko-short-pulse-speed-');
  try {
    const brainDir = path.join(tmp, 'brain');
    const baseTs = Date.parse('2026-12-06T09:00:00.000Z');
    writeJsonl(path.join(brainDir, 'pulse-conv', 'transcript.jsonl'), [
      // 稳定主步：10s 输出 545 tok -> 54.5 tok/s
      {
        step_index: 0,
        source: 'USER',
        type: 'USER_INPUT',
        created_at: new Date(baseTs).toISOString(),
        content: 'q1',
      },
      {
        step_index: 1,
        source: 'MODEL',
        type: 'PLANNER_RESPONSE',
        created_at: new Date(baseTs + 10_000).toISOString(),
        model: 'gemini-4-neon',
        duration_ms: 10_000,
        output_tokens: 545,
      },
      // 极短显式工具脉冲：< 500ms（150ms 输出 80 tok = 533.3 tok/s）必须被拦截
      {
        step_index: 2,
        source: 'MODEL',
        type: 'PLANNER_RESPONSE',
        created_at: new Date(baseTs + 11_000).toISOString(),
        model: 'gemini-4-neon',
        duration_ms: 150,
        output_tokens: 80,
      },
      // 短步高速率脉冲：750ms 输出 400 tok = 533.3 tok/s（< 1200ms 且 > 320/s）必须被拦截
      {
        step_index: 3,
        source: 'MODEL',
        type: 'PLANNER_RESPONSE',
        created_at: new Date(baseTs + 12_000).toISOString(),
        model: 'gemini-4-neon',
        duration_ms: 750,
        output_tokens: 400,
      },
      // 略高于 1.2s 的短步突发：1500ms 输出 801 tok = 534.0 tok/s，应回退平滑为前序稳态速率 54.5 tok/s
      {
        step_index: 4,
        source: 'MODEL',
        type: 'PLANNER_RESPONSE',
        created_at: new Date(baseTs + 15_000).toISOString(),
        model: 'gemini-4-neon',
        duration_ms: 1500,
        output_tokens: 801,
      },
    ]);

    const agg = createTelemetryAggregator({
      brainDir,
      quotaSnapshotPath: path.join(tmp, 'quota.json'),
      nowFn: () => baseTs + 20_000,
    });
    const ov = agg.getOverview({ conversationId: 'pulse-conv', forceRefresh: true });
    const sp = ov.current.speed;
    assert.equal(sp.sampleCount, 2, 'sub-500ms and <1200ms >320/s bursts must be rejected');
    assert.equal(sp.latestTokPerSec, 54.5, 'latestTokPerSec must smooth back to steady 54.5 tok/s instead of 534');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('P1 aggregator: cacheWriteTokens across schemas, latestCacheHitRate vs avgCacheHitRate, summaryKpis, modelBreakdown & archive window', () => {
  const tmp = makeTmpDir('gemineko-p1-agg-');
  try {
    const brainDir = path.join(tmp, 'brain');
    const fixedNow = Date.parse('2026-12-06T12:00:00.000Z');

    // Direct, Gemini, Anthropic usage extraction checks for cacheWriteTokens
    const directRow = extractRowTokenUsage({
      input_tokens: 1000,
      cache_read_tokens: 4000,
      cache_write_tokens: 500,
      output_tokens: 200,
    });
    assert.equal(directRow.cacheWriteTokens, 500);
    assert.equal(directRow.contextTokens, 5500);

    const anthropicRow = extractRowTokenUsage({
      usage: {
        input_tokens: 2000,
        cache_read_input_tokens: 6000,
        cache_creation_input_tokens: 1500,
        output_tokens: 300,
      },
    });
    assert.equal(anthropicRow.cacheWriteTokens, 1500);
    assert.equal(anthropicRow.contextTokens, 9500);

    writeJsonl(path.join(brainDir, 'conv-old', 'transcript.jsonl'), [
      {
        type: 'PLANNER_RESPONSE',
        created_at: '2026-11-20T10:00:00.000Z',
        model: 'claude-sonnet-4-5',
        thinkingLevel: 'medium',
        input_tokens: 3000,
        cache_read_tokens: 7000,
        cache_write_tokens: 2000,
        output_tokens: 800,
      },
    ]);

    writeJsonl(path.join(brainDir, 'conv-p1', 'transcript.jsonl'), [
      {
        type: 'PLANNER_RESPONSE',
        created_at: '2026-12-06T09:00:00.000Z',
        model: 'gemini-4-neon',
        thinkingLevel: 'high',
        input_tokens: 8000,
        cache_read_tokens: 2000,
        cache_write_tokens: 0,
        output_tokens: 500,
      },
      {
        type: 'PLANNER_RESPONSE',
        created_at: '2026-12-06T11:00:00.000Z',
        model: 'gemini-4-neon',
        thinkingLevel: 'high',
        input_tokens: 1000,
        cache_read_tokens: 8000,
        cache_write_tokens: 1000,
        output_tokens: 400,
      },
    ]);

    const agg = createTelemetryAggregator({
      brainDir,
      quotaSnapshotPath: path.join(tmp, 'quota.json'),
      nowFn: () => fixedNow,
    });

    const ov = agg.getOverview({ conversationId: 'conv-p1', forceRefresh: true });
    assert.equal(ov.current.cacheWriteTokens, 1000);
    assert.equal(ov.current.lastTurnCacheWriteTokens, 1000);
    assert.equal(ov.today.cacheWriteTokens, 1000);
    assert.equal(ov.thisWeek.cacheWriteTokens, 1000);
    assert.equal(ov.thisMonth.cacheWriteTokens, 1000);
    assert.equal(ov.allTime.cacheWriteTokens, 3000);

    // Session avg: cacheRead=(2000+8000)=10000, totalIn=(8000+2000+0 + 1000+8000+1000)=20000 => 50%
    // Latest turn: cacheRead=8000, totalIn=1000+8000+1000=10000 => 80%
    assert.equal(ov.current.avgCacheHitRate, 0.5);
    assert.equal(ov.current.avgCacheHitPct, 50);
    assert.equal(ov.current.latestCacheHitRate, 0.8);
    assert.equal(ov.current.latestCacheHitPct, 80);

    assert.ok(ov.summaryKpis.totalUsd > 0);
    assert.equal(ov.summaryKpis.predictedWeeklyQuotaUsd, null, 'unsynced weekly quota must remain null');
    assert.equal(ov.modelBreakdown.length, 2);
    assert.equal(ov.modelBreakdown[0].modelId, 'gemini-4-neon');
    assert.equal(ov.modelBreakdown[0].thinkingLevel, 'high');
    assert.equal(ov.modelBreakdown[1].modelId, 'claude-sonnet-4-5');
    assert.equal(ov.modelBreakdown[1].thinkingLevel, 'medium');

    const arcMonth = agg.getArchive({ granularity: 'month', offset: 0, year: 2026 });
    assert.equal(arcMonth.granularity, 'month');
    assert.equal(arcMonth.buckets.length, 12);
    assert.equal(arcMonth.summary.totalTokens, ov.allTime.totalTokens);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
