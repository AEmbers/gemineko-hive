import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  DEFAULT_MODEL_PRICING,
  estimateTokenCostUsd,
  estimateWeeklyQuotaUsdValue,
  resolveModelPricing,
  splitModelAndThinkingLevel,
} from '../src/telemetry/model-pricing.mjs';
import {
  buildHistoryArchiveWindow,
  createTelemetryAggregator,
} from '../src/telemetry/telemetry-aggregator.mjs';
import {
  RIBBON_SEGMENT_KEYS,
  normalizeRibbonSegmentPrefs,
  toggleRibbonSegmentPref,
} from '../src/cdp/host-telemetry-deck-runtime.mjs';
import { normalizeTelemetryOverview } from '../src/theme/theme-workshop.js';
import { createHiveSidecarServer } from '../src/sidecar/server.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');

function makeTmpDir(prefix = 'gemineko-p1-test-') {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function writeJsonl(filePath, rows) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const lines = rows.map((r) => (typeof r === 'string' ? r : JSON.stringify(r)));
  fs.writeFileSync(filePath, `${lines.join('\n')}\n`, 'utf8');
}

function makeSeededPrng(seedInit) {
  let state = seedInit >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

test('resolveModelPricing matches Gemini 4 / 2.5, Claude, GPT / o3 and preserves -mini/-nano suffixes', () => {
  const neon = resolveModelPricing('gemini-4-neon-high');
  assert.equal(neon.modelKey, 'gemini-4-neon');
  assert.equal(neon.input, 2.0);
  assert.equal(neon.output, 12.0);

  const hydro = resolveModelPricing('Gemini 4 Hydrogen (Low)');
  assert.equal(hydro.modelKey, 'gemini-4-hydrogen');
  assert.equal(hydro.input, 0.3);

  const carbon = resolveModelPricing('gemini-4-carbon');
  assert.equal(carbon.modelKey, 'gemini-4-carbon');
  assert.equal(carbon.output, 18.0);

  const helium = resolveModelPricing('gemini-helium-xhigh');
  assert.equal(helium.modelKey, 'gemini-4-helium');
  assert.equal(helium.displayName, 'Gemini Helium');
  assert.equal(splitModelAndThinkingLevel('gemini-helium-xhigh').thinkingLevel, 'xhigh');

  const g25Pro = resolveModelPricing('models/gemini-2.5-pro-preview-06-05');
  assert.equal(g25Pro.modelKey, 'gemini-2.5-pro');
  assert.equal(g25Pro.input, 1.25);

  const g25Flash = resolveModelPricing('gemini-2.5-flash');
  assert.equal(g25Flash.modelKey, 'gemini-2.5-flash');
  assert.equal(g25Flash.output, 2.5);

  const opus = resolveModelPricing('claude-opus-4-5-20251101');
  assert.equal(opus.modelKey, 'claude-opus-4-5');
  assert.equal(opus.cacheWrite, 6.25);

  const opus55 = resolveModelPricing('claude-opus-5-5-high');
  assert.equal(opus55.modelKey, 'claude-opus-5-5');
  assert.equal(opus55.displayName, 'Claude Opus 5.5');

  const sonnet = resolveModelPricing('claude-sonnet-4-5-thinking');
  assert.equal(sonnet.modelKey, 'claude-sonnet-4-5');
  assert.equal(sonnet.input, 3.0);

  const sonnet55 = resolveModelPricing('claude-sonnet-5-5-medium');
  assert.equal(sonnet55.modelKey, 'claude-sonnet-5-5');
  assert.equal(sonnet55.displayName, 'Claude Sonnet 5.5');

  const gpt62 = resolveModelPricing('gpt-6.2-sol-xhigh');
  assert.equal(gpt62.modelKey, 'gpt-6.2-sol');
  assert.equal(gpt62.output, 15.0);

  const gpt5Mini = resolveModelPricing('gpt-5-mini');
  assert.equal(gpt5Mini.modelKey, 'gpt-5-mini');
  assert.equal(splitModelAndThinkingLevel('gpt-5-mini').modelId, 'gpt-5-mini');
  assert.equal(splitModelAndThinkingLevel('gpt-5-mini').thinkingLevel, 'default');

  const o3 = resolveModelPricing('o3-mini');
  assert.equal(o3.modelKey, 'o3-mini');
  assert.equal(splitModelAndThinkingLevel('o3-mini').modelId, 'o3-mini');

  const fallback = resolveModelPricing('custom-mystery-model-99');
  assert.equal(fallback.modelKey, DEFAULT_MODEL_PRICING.key);
  assert.equal(fallback.matchedBy, 'fallback');
});

test('PBT (160 trials): USD conversion non-negativity and monotonicity', () => {
  const SEED = 2026120601;
  const rand = makeSeededPrng(SEED);
  const models = [
    'gemini-4-neon',
    'gemini-4-hydrogen',
    'gemini-4-carbon',
    'gemini-2.5-pro',
    'gemini-2.5-flash',
    'claude-opus-4-5',
    'claude-sonnet-4-5',
    'gpt-6.2-sol',
    'gpt-5-mini',
    'o3',
    'unknown-model',
  ];

  for (let trial = 0; trial < 160; trial += 1) {
    const modelId = models[Math.floor(rand() * models.length)];
    const uncachedInput = Math.floor(rand() * 2_000_000);
    const cacheRead = Math.floor(rand() * 5_000_000);
    const cacheWrite = Math.floor(rand() * 1_000_000);
    const output = Math.floor(rand() * 400_000);
    const delta = 1 + Math.floor(rand() * 500_000);

    const baseUsd = estimateTokenCostUsd({ modelId, uncachedInput, cacheRead, cacheWrite, output });
    const plusIn = estimateTokenCostUsd({ modelId, uncachedInput: uncachedInput + delta, cacheRead, cacheWrite, output });
    const plusRead = estimateTokenCostUsd({ modelId, uncachedInput, cacheRead: cacheRead + delta, cacheWrite, output });
    const plusWrite = estimateTokenCostUsd({ modelId, uncachedInput, cacheRead, cacheWrite: cacheWrite + delta, output });
    const plusOut = estimateTokenCostUsd({ modelId, uncachedInput, cacheRead, cacheWrite, output: output + delta });

    const payload = JSON.stringify({ seed: SEED, trial, modelId, uncachedInput, cacheRead, cacheWrite, output, delta, baseUsd });
    assert.ok(Number.isFinite(baseUsd) && baseUsd >= 0, `USD must be finite >= 0: ${payload}`);
    assert.ok(plusIn >= baseUsd, `uncachedInput monotonicity violated: ${payload}`);
    assert.ok(plusRead >= baseUsd, `cacheRead monotonicity violated: ${payload}`);
    assert.ok(plusWrite >= baseUsd, `cacheWrite monotonicity violated: ${payload}`);
    assert.ok(plusOut >= baseUsd, `output monotonicity violated: ${payload}`);
    assert.equal(estimateTokenCostUsd({ modelId, uncachedInput: -100, cacheRead: NaN, cacheWrite: -1, output: 0 }), 0, payload);

    // Weekly quota USD value invariants
    const weeklyTokensInWindow = 10_000 + Math.floor(rand() * 20_000_000);
    const weeklyUsedRatio = Number((0.02 + rand() * 0.9).toFixed(4));
    const weightedUsdPerMillion = Number((0.2 + rand() * 15).toFixed(3));
    const qUsd = estimateWeeklyQuotaUsdValue({ weeklyTokensInWindow, weeklyUsedRatio, weightedUsdPerMillion });
    const qUsdMoreTokens = estimateWeeklyQuotaUsdValue({ weeklyTokensInWindow: weeklyTokensInWindow + delta, weeklyUsedRatio, weightedUsdPerMillion });
    const qUsdHigherRatio = estimateWeeklyQuotaUsdValue({ weeklyTokensInWindow, weeklyUsedRatio: Math.min(1, weeklyUsedRatio + 0.05), weightedUsdPerMillion });
    assert.ok(Number.isFinite(qUsd) && qUsd >= 0, `Weekly quota USD must be >= 0: ${payload}`);
    assert.ok(qUsdMoreTokens >= qUsd, `Weekly quota USD must increase with tokens: ${payload}`);
    assert.ok(qUsdHigherRatio <= qUsd, `Weekly quota USD must not increase when used ratio increases: ${payload}`);
    assert.equal(estimateWeeklyQuotaUsdValue({ weeklyTokensInWindow: 0, weeklyUsedRatio, weightedUsdPerMillion }), 0, payload);
  }
});

test('PBT (140 trials): model + thinkingLevel aggregation preserves token & USD conservation and descending order', () => {
  const SEED = 2026120602;
  const rand = makeSeededPrng(SEED);
  const models = ['gemini-4-neon', 'gemini-4-hydrogen', 'claude-sonnet-4-5', 'claude-opus-4-5', 'gpt-6.2-sol', 'gpt-5-mini'];
  const levels = ['minimal', 'low', 'medium', 'high', 'xhigh'];
  const baseNow = Date.parse('2026-12-06T12:00:00.000Z');

  for (let trial = 0; trial < 140; trial += 1) {
    const tmp = makeTmpDir('gk-p1-agg-');
    try {
      const brainDir = path.join(tmp, 'brain');
      const convCount = 1 + Math.floor(rand() * 4);
      for (let c = 0; c < convCount; c += 1) {
        const turnCount = 1 + Math.floor(rand() * 6);
        const rows = [];
        for (let t = 0; t < turnCount; t += 1) {
          const model = models[Math.floor(rand() * models.length)];
          const level = levels[Math.floor(rand() * levels.length)];
          const daysAgo = Math.floor(rand() * 10);
          const ts = new Date(baseNow - daysAgo * 86_400_000 - t * 60_000).toISOString();
          rows.push({
            type: 'PLANNER_RESPONSE',
            created_at: ts,
            model,
            thinkingLevel: level,
            input_tokens: Math.floor(rand() * 20_000),
            cache_read_tokens: Math.floor(rand() * 50_000),
            cache_write_tokens: Math.floor(rand() * 8_000),
            output_tokens: Math.floor(rand() * 4_000),
          });
        }
        writeJsonl(path.join(brainDir, `conv-${c}`, 'transcript.jsonl'), rows);
      }

      const agg = createTelemetryAggregator({
        brainDir,
        quotaSnapshotPath: path.join(tmp, 'quota.json'),
        nowFn: () => baseNow,
      });
      const ov = agg.getOverview({ forceRefresh: true });
      const mb = ov.modelBreakdown;
      const payload = JSON.stringify({ seed: SEED, trial, allTime: ov.allTime, mbLen: mb.length });

      let sumUncached = 0;
      let sumCacheRead = 0;
      let sumCacheWrite = 0;
      let sumOutput = 0;
      let sumTotal = 0;
      let sumUsd = 0;
      for (let i = 0; i < mb.length; i += 1) {
        const item = mb[i];
        assert.equal(
          item.totalTokens,
          item.uncachedInput + item.cacheRead + item.cacheWrite + item.output,
          `Row total mismatch: ${payload}`,
        );
        if (i > 0) {
          assert.ok(mb[i - 1].totalTokens >= item.totalTokens, `Must be sorted by totalTokens desc: ${payload}`);
        }
        sumUncached += item.uncachedInput;
        sumCacheRead += item.cacheRead;
        sumCacheWrite += item.cacheWrite;
        sumOutput += item.output;
        sumTotal += item.totalTokens;
        sumUsd += item.estimatedUsd;
      }

      assert.equal(sumUncached, ov.allTime.inputTokens, `uncached conservation failed: ${payload}`);
      assert.equal(sumCacheRead, ov.allTime.cacheReadTokens, `cacheRead conservation failed: ${payload}`);
      assert.equal(sumCacheWrite, ov.allTime.cacheWriteTokens, `cacheWrite conservation failed: ${payload}`);
      assert.equal(sumOutput, ov.allTime.outputTokens, `output conservation failed: ${payload}`);
      assert.equal(sumTotal, ov.allTime.totalTokens, `totalTokens conservation failed: ${payload}`);
      assert.ok(Math.abs(sumUsd - ov.allTime.estimatedUsd) < 1e-4, `USD conservation failed (${sumUsd} vs ${ov.allTime.estimatedUsd}): ${payload}`);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  }
});

test('PBT (150 trials): history window pagination (day/week/month) & annual heatmap boundaries', () => {
  const SEED = 2026120603;
  const rand = makeSeededPrng(SEED);
  const grans = ['day', 'week', 'month'];
  const years = [2024, 2025, 2026]; // includes 2024 leap year!

  for (let trial = 0; trial < 150; trial += 1) {
    const year = years[Math.floor(rand() * years.length)];
    const gran = grans[Math.floor(rand() * grans.length)];
    const offset = Math.floor(rand() * 6);
    const limit = gran === 'day' ? (7 + Math.floor(rand() * 35)) : (4 + Math.floor(rand() * 14));
    const nowMs = new Date(year, 11, 6, 12, 0, 0).getTime();

    // Generate sparse historical dailyTotals spanning 2024-2026
    const dailyTotals = {};
    const sampleCount = 5 + Math.floor(rand() * 30);
    for (let s = 0; s < sampleCount; s += 1) {
      const sy = years[Math.floor(rand() * years.length)];
      const sm = Math.floor(rand() * 12);
      const sd = 1 + Math.floor(rand() * 28);
      const dk = `${sy}-${String(sm + 1).padStart(2, '0')}-${String(sd).padStart(2, '0')}`;
      dailyTotals[dk] = {
        turns: 1 + Math.floor(rand() * 10),
        sessions: 1,
        inputTokens: Math.floor(rand() * 10_000),
        cacheReadTokens: Math.floor(rand() * 40_000),
        cacheWriteTokens: Math.floor(rand() * 5_000),
        outputTokens: Math.floor(rand() * 3_000),
        estimatedUsd: Number((rand() * 2).toFixed(6)),
      };
    }

    const win = buildHistoryArchiveWindow(dailyTotals, { granularity: gran, offset, year, limit, nowMs });
    const payload = JSON.stringify({ seed: SEED, trial, gran, offset, year, limit, start: win.windowStartDate, end: win.windowEndDate });

    assert.equal(win.granularity, gran, payload);
    assert.equal(win.offset, offset, payload);
    assert.equal(win.buckets.length, limit, payload);
    assert.equal(win.canGoNewer, offset > 0, payload);
    assert.ok(win.windowStartDate <= win.windowEndDate, payload);

    let bucketSum = 0;
    for (let i = 0; i < win.buckets.length; i += 1) {
      const b = win.buckets[i];
      assert.ok(b.startDate <= b.endDate, payload);
      if (i > 0) {
        assert.ok(win.buckets[i - 1].endDate < b.startDate, `Buckets must be strictly ordered and non-overlapping: ${payload}`);
      }
      assert.equal(b.totalTokens, b.inputTokens + b.cacheReadTokens + b.cacheWriteTokens + b.outputTokens, payload);
      bucketSum += b.totalTokens;
    }
    assert.equal(win.summary.totalTokens, bucketSum, payload);

    const expectedYearDays = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0) ? 366 : 365;
    assert.equal(win.yearHeatmap.days.length, expectedYearDays, `Year ${year} day count mismatch: ${payload}`);
    assert.ok(win.yearHeatmap.weeks.every((wk) => wk.length === 7), payload);
  }
});

test('PBT (160 trials): ribbon segment visibility invariant always retains at least 1 enabled segment', () => {
  const SEED = 2026120604;
  const rand = makeSeededPrng(SEED);

  // Adversarial normalization inputs
  for (const bad of [null, undefined, {}, [], { speed: false, tokens: false, quota: false, context: false }]) {
    const norm = normalizeRibbonSegmentPrefs(bad);
    const onCount = RIBBON_SEGMENT_KEYS.filter((k) => norm[k]).length;
    assert.ok(onCount >= 1, `normalizeRibbonSegmentPrefs must keep >= 1 segment on for ${JSON.stringify(bad)}`);
  }

  let prefs = normalizeRibbonSegmentPrefs(null);
  for (let trial = 0; trial < 160; trial += 1) {
    if (trial % 25 === 0) {
      // Inject corrupted all-false state occasionally
      prefs = normalizeRibbonSegmentPrefs({ speed: false, tokens: false, quota: false, context: false });
    }
    const key = RIBBON_SEGMENT_KEYS[Math.floor(rand() * RIBBON_SEGMENT_KEYS.length)];
    const prevOnCount = RIBBON_SEGMENT_KEYS.filter((k) => prefs[k]).length;
    const wasOn = prefs[key];
    const next = toggleRibbonSegmentPref(prefs, key);
    const nextOnCount = RIBBON_SEGMENT_KEYS.filter((k) => next[k]).length;
    const payload = JSON.stringify({ seed: SEED, trial, key, prev: prefs, next });

    assert.ok(nextOnCount >= 1, `Invariant violated: enabled count dropped to 0: ${payload}`);
    if (wasOn && prevOnCount === 1) {
      assert.deepEqual(next, prefs, `Toggling off last remaining segment must be blocked: ${payload}`);
    } else {
      assert.equal(next[key], !wasOn, `Toggle must flip target segment when >1 enabled or turning on: ${payload}`);
    }
    prefs = next;
  }
});

test('Sidecar GET /api/telemetry/archive and workshop P1 KPI + modelBreakdown normalization', async () => {
  const tmp = makeTmpDir('gk-p1-sidecar-');
  const brainDir = path.join(tmp, 'brain');
  const quotaPath = path.join(tmp, 'quota.json');
  const fixedNow = Date.parse('2026-12-06T12:00:00.000Z');

  writeJsonl(path.join(brainDir, 'conv-a', 'transcript.jsonl'), [
    {
      type: 'PLANNER_RESPONSE',
      created_at: '2026-12-06T10:00:00.000Z',
      model: 'gemini-4-neon',
      thinkingLevel: 'high',
      input_tokens: 4_000,
      cache_read_tokens: 16_000,
      cache_write_tokens: 2_000,
      output_tokens: 1_000,
    },
    {
      type: 'PLANNER_RESPONSE',
      created_at: '2026-12-05T10:00:00.000Z',
      model: 'claude-sonnet-4-5',
      thinkingLevel: 'medium',
      input_tokens: 2_000,
      cache_read_tokens: 8_000,
      cache_write_tokens: 1_000,
      output_tokens: 500,
    },
  ]);

  const sidecar = await createHiveSidecarServer({
    port: 0,
    enableCdp: false,
    autoHealNativePatch: false,
    brainDir,
    quotaSnapshotPath: quotaPath,
    themeConfigPath: path.join(tmp, 'theme-config.json'),
    themePacksDir: path.join(tmp, 'themes'),
    widgetPacksDir: path.join(tmp, 'widgets'),
    runtimeEndpointPath: path.join(tmp, 'runtime-endpoint.json'),
    telemetryNowFn: () => fixedNow,
    disableNetwork: true,
  });

  try {
    const authHeaders = { 'x-sidecar-token': sidecar.sideToken };
    const unauth = await sidecar.inject({ method: 'GET', url: '/api/telemetry/archive' });
    assert.equal(unauth.statusCode, 403);

    // Save quota snapshot so weekly value forecast is populated
    const quotaPostRes = await sidecar.inject({
      method: 'POST',
      url: '/api/telemetry/quota-snapshot',
      headers: { ...authHeaders, 'content-type': 'application/json' },
      body: JSON.stringify({
        planTier: 'ultra-20x',
        groups: {
          gemini: {
            fiveHourRemainingPct: 80,
            weeklyRemainingPct: 75,
            fiveHourResetAtMs: fixedNow + 3 * 3_600_000,
            weeklyResetAtMs: fixedNow + 5 * 86_400_000,
          },
        },
      }),
    });
    assert.equal(quotaPostRes.statusCode, 200);

    const ovRes = await sidecar.inject({ method: 'GET', url: '/api/telemetry/overview', headers: authHeaders });
    assert.equal(ovRes.statusCode, 200);
    const ov = ovRes.json();
    assert.ok(ov.summaryKpis, 'overview must expose summaryKpis');
    assert.ok(ov.summaryKpis.totalUsd > 0, 'totalUsd must be > 0');
    assert.ok(ov.summaryKpis.predictedWeeklyQuotaUsd > 0, 'predictedWeeklyQuotaUsd must be computed when synced');
    assert.equal(ov.current.cacheWriteTokens, 3000);
    assert.equal(ov.modelBreakdown.length, 2);

    const arcRes = await sidecar.inject({
      method: 'GET',
      url: `/api/telemetry/archive?granularity=week&offset=0&year=2026&model=${encodeURIComponent('gemini-4-neon::high')}`,
      headers: authHeaders,
    });
    assert.equal(arcRes.statusCode, 200);
    const arc = arcRes.json();
    assert.equal(arc.ok, true);
    assert.equal(arc.granularity, 'week');
    assert.equal(arc.year, 2026);
    assert.equal(arc.summary.totalTokens, 23_000);
    assert.equal(arc.yearHeatmap.days.length, 365);

    const norm = normalizeTelemetryOverview(ov, null, arc);
    assert.equal(norm.modelBreakdown.length, 2);
    assert.equal(norm.archive.granularity, 'week');
    assert.ok(norm.summaryKpis.totalUsd > 0);
    assert.ok(norm.summaryKpis.predictedWeeklyQuotaUsd > 0);

    // Check BACKEND_CORE_FILES includes model-pricing.mjs
    const serverSrc = fs.readFileSync(path.join(REPO_ROOT, 'src', 'sidecar', 'server.mjs'), 'utf8');
    assert.match(serverSrc, /'model-pricing\.mjs'/);
  } finally {
    await sidecar.close();
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
