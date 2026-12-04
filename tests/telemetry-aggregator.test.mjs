import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  computeLinearDepletionEta,
  computePoolUsageForecast,
  createTelemetryAggregator,
  extractRowTokenUsage,
} from '../src/telemetry/telemetry-aggregator.mjs';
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
    assert.equal(ov.roles.items.length, 5);
    assert.equal(ov.roles.neon.turns, 0);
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
