import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

import {
  DEFAULT_HOST_THEME_CONFIG,
  sanitizeHostThemeConfig,
} from '../src/theme/host-theme-config.mjs';
import {
  OFFICIAL_BUILTIN_WIDGET_IDS,
  WIDGET_SLOT_CATALOG,
  WIDGET_SLOT_MAP,
  createWidgetPackManager,
  decodeWidgetShareCode,
  encodeWidgetShareCode,
  normalizeTelemetryDeckPackId,
  normalizeTelemetryDeckRenderer as normalizeStoreTelemetryRenderer,
} from '../src/theme/widget-store.mjs';
import { createThemeStudioHandler } from '../src/mcp/theme-studio-server.mjs';
import { getThemeWidgetSlotsSnippet } from '../src/cdp/theme/theme-widget-slots.mjs';
import { buildHoloOpticsCss } from '../src/cdp/telemetry-holo/holo-optics-css.mjs';
import { HOLO_PARADIGM_IDS, buildHoloRenderersSnippet } from '../src/cdp/telemetry-holo/holo-renderers.mjs';
import * as telemetryRuntime from '../src/cdp/host-telemetry-deck-runtime.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');

function readRepoFile(relPath) {
  return fs.readFileSync(path.join(REPO_ROOT, relPath), 'utf8');
}

function makeTmpDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'gk-holo-td-'));
}

test('telemetry-deck slot metadata, registry.json and legacy ID aliases normalize losslessly', async () => {
  const tdSlot = WIDGET_SLOT_MAP.get('telemetry-deck');
  assert.ok(tdSlot, 'telemetry-deck slot must exist in WIDGET_SLOT_CATALOG');
  assert.equal(WIDGET_SLOT_CATALOG.length, 14);
  assert.equal(tdSlot.defaultPackId, 'official-td-holo-cone');
  assert.deepEqual([...tdSlot.allowedRenderers], [
    'holo-cone',
    'holo-prism',
    'holo-nebula',
    'archive-console',
    'custom-css',
    'native',
  ]);

  const expectedOfficialIds = [
    'official-td-holo-cone',
    'official-td-holo-prism',
    'official-td-holo-nebula',
    'official-td-archive-console',
  ];
  for (const id of expectedOfficialIds) {
    assert.equal(OFFICIAL_BUILTIN_WIDGET_IDS.has(id), true, `missing official id: ${id}`);
  }
  for (const retiredId of ['official-td-astral-orrery', 'official-td-neko-bridge', 'official-td-chronograph-hud']) {
    assert.equal(OFFICIAL_BUILTIN_WIDGET_IDS.has(retiredId), false, `retired id should not be active builtin: ${retiredId}`);
  }

  // registry.json check
  const regRaw = JSON.parse(readRepoFile('widgets/registry.json'));
  const tdRegPacks = (regRaw.widgets || []).filter((w) => w.slot === 'telemetry-deck');
  assert.equal(tdRegPacks.length, 4);
  assert.deepEqual(
    tdRegPacks.map((w) => [w.id, w.renderer]),
    [
      ['official-td-holo-cone', 'holo-cone'],
      ['official-td-holo-prism', 'holo-prism'],
      ['official-td-holo-nebula', 'holo-nebula'],
      ['official-td-archive-console', 'archive-console'],
    ],
  );

  // Pack ID & renderer normalization mapping
  const aliasPairs = [
    ['official-td-astral-orrery', 'official-td-holo-cone', 'holo-cone'],
    ['astral-orrery', 'official-td-holo-cone', 'holo-cone'],
    ['official-td-neko-bridge', 'official-td-holo-prism', 'holo-prism'],
    ['neko-bridge', 'official-td-holo-prism', 'holo-prism'],
    ['official-td-chronograph-hud', 'official-td-holo-nebula', 'holo-nebula'],
    ['chronograph-hud', 'official-td-holo-nebula', 'holo-nebula'],
  ];
  for (const [legacyInput, expectedPackId, expectedRenderer] of aliasPairs) {
    assert.equal(normalizeTelemetryDeckPackId(legacyInput), expectedPackId);
    assert.equal(normalizeStoreTelemetryRenderer(legacyInput), expectedRenderer);
    assert.equal(telemetryRuntime.normalizeTelemetryDeckRenderer(legacyInput), expectedRenderer);

    const cfg = sanitizeHostThemeConfig({ widgetSlots: { 'telemetry-deck': legacyInput } });
    assert.equal(cfg.widgetSlots['telemetry-deck'], expectedPackId, `sanitizeHostThemeConfig failed for ${legacyInput}`);
  }

  assert.equal(DEFAULT_HOST_THEME_CONFIG.widgetSlots['telemetry-deck'], 'official-td-holo-cone');
  assert.equal(telemetryRuntime.normalizeTelemetryDeckRenderer('archive-console'), 'archive-console');
  assert.equal(telemetryRuntime.normalizeTelemetryDeckRenderer('native'), 'native');

  // WidgetPackManager resolves legacy IDs seamlessly
  const tmp = makeTmpDir();
  try {
    const mgr = createWidgetPackManager({
      widgetsDir: path.join(tmp, 'widgets'),
      disableNetwork: true,
    });
    assert.equal(mgr.getPackById('official-td-astral-orrery')?.id, 'official-td-holo-cone');
    assert.equal(mgr.getPackById('neko-bridge')?.id, 'official-td-holo-prism');
    assert.equal(mgr.getPackById('chronograph-hud')?.id, 'official-td-holo-nebula');

    const resolved = mgr.resolveActiveWidgetPacks({ 'telemetry-deck': 'official-td-neko-bridge' });
    assert.equal(resolved['telemetry-deck']?.id, 'official-td-holo-prism');
    assert.equal(resolved['telemetry-deck']?.renderer, 'holo-prism');

    // GWIDGET1 share code with legacy renderer seamlessly upgrades on decode
    const legacyShare = encodeWidgetShareCode({
      schemaVersion: 1,
      id: 'community-holo-remix',
      slot: 'telemetry-deck',
      name: '社区光锥改版',
      renderer: 'astral-orrery',
      author: 'Tester',
    });
    assert.equal(legacyShare.ok, true);
    const decoded = decodeWidgetShareCode(legacyShare.shareCode);
    assert.equal(decoded.ok, true);
    assert.equal(decoded.pack.renderer, 'holo-cone');
    assert.equal(decoded.warnings.length, 0);

    const encodedOfficialLegacy = encodeWidgetShareCode({
      schemaVersion: 1,
      id: 'official-td-chronograph-hud',
      slot: 'telemetry-deck',
      name: '星云场改版',
      renderer: 'chronograph-hud',
      author: 'Tester',
    });
    assert.equal(encodedOfficialLegacy.ok, true);
    const decodedOfficialRemix = decodeWidgetShareCode(encodedOfficialLegacy.shareCode);
    assert.equal(decodedOfficialRemix.ok, true);
    assert.equal(decodedOfficialRemix.pack.id, 'remix-td-holo-nebula');
    assert.equal(decodedOfficialRemix.pack.renderer, 'holo-nebula');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('MCP theme-studio-server normalizes legacy telemetry-deck IDs in slot switching, patching and sharing', async () => {
  const tmp = makeTmpDir();
  try {
    const mcp = createThemeStudioHandler({
      endpointPath: path.join(tmp, 'no-live.json'),
      themeConfigPath: path.join(tmp, 'theme-config.json'),
      themePacksDir: path.join(tmp, 'themes'),
      widgetsDir: path.join(tmp, 'widgets'),
    });

    const sw1 = await mcp.callTool('theme_studio_set_widget_slot', {
      slot: 'telemetry-deck',
      widgetId: 'astral-orrery',
    });
    assert.equal(sw1.ok, true);
    assert.equal(sw1.widgetSlots['telemetry-deck'], 'official-td-holo-cone');

    const patchRes = await mcp.callTool('theme_studio_patch_theme', {
      name: '全息测试皮肤',
      widgetSlots: { 'telemetry-deck': 'official-td-chronograph-hud' },
    });
    assert.equal(patchRes.ok, true);
    assert.equal(patchRes.widgetSlots['telemetry-deck'], 'official-td-holo-nebula');

    const expLegacy = await mcp.callTool('theme_studio_export_widget_share', {
      widgetId: 'official-td-neko-bridge',
    });
    assert.equal(expLegacy.ok, true);
    assert.equal(expLegacy.sourceWidgetId, 'official-td-holo-prism');
    assert.match(expLegacy.shareCode, /^GWIDGET1:/);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('host runtime snippet, 3 holographic paradigms, anti-capsule emitter, pin, pure-optics and unsynced non-zero guard', () => {
  assert.deepEqual([...HOLO_PARADIGM_IDS], ['holo-cone', 'holo-prism', 'holo-nebula']);
  assert.ok(Array.isArray(telemetryRuntime.TELEMETRY_DECK_PACK_META));
  assert.equal(telemetryRuntime.TELEMETRY_DECK_PACK_META.length, 5);
  assert.deepEqual(
    telemetryRuntime.TELEMETRY_DECK_PACK_META.map((p) => p.id),
    ['holo-cone', 'holo-prism', 'holo-nebula', 'archive-console', 'native'],
  );

  const snippet = telemetryRuntime.buildHostTelemetryDeckRuntimeSnippet();
  assert.equal(typeof snippet, 'string');
  assert.ok(snippet.length > 5000);
  new vm.Script(`(() => { ${snippet} })()`, { filename: 'holo-telemetry-deck-runtime.js' });

  // Theme widget slots snippet compiles and handles new & legacy IDs
  const slotSnippet = getThemeWidgetSlotsSnippet();
  new vm.Script(`(() => { ${slotSnippet} })()`, { filename: 'theme-widget-slots.js' });
  assert.match(slotSnippet, /official-td-holo-cone/);
  assert.match(slotSnippet, /official-td-astral-orrery/);

  const renderersSnippet = buildHoloRenderersSnippet();
  const runtimeSrc = readRepoFile('src/cdp/host-telemetry-deck-runtime.mjs');
  const combinedRuntime = `${runtimeSrc}\n${renderersSnippet}`;

  // 3 holographic paradigms & distinct DOM structures
  assert.match(combinedRuntime, /gk-hc-stage/);
  assert.match(combinedRuntime, /gk-holo-cone-canvas/);
  assert.match(combinedRuntime, /gk-hp-stage/);
  assert.match(combinedRuntime, /gk-hp-carousel/);
  assert.match(combinedRuntime, /gk-hp-facet/);
  assert.match(combinedRuntime, /gk-hn-stage/);
  assert.match(combinedRuntime, /gk-hn-tether-svg/);
  assert.match(combinedRuntime, /gk-hn-node/);

  // Anti-capsule emitter trigger, pure optics toggle & pin beacon
  assert.match(combinedRuntime, /gk-td-trig-emitter/);
  assert.match(combinedRuntime, /gk-td-trig-beam/);
  assert.match(combinedRuntime, /data-td-pure-optics/);
  assert.match(combinedRuntime, /data-gk-pure-optics/);
  assert.match(combinedRuntime, /data-td-pin-toggle/);
  assert.match(combinedRuntime, /data-td-pin-close/);
  assert.match(combinedRuntime, /gk-pin-metrics/);

  // Unsynced quota must never fake 0% — phase unlocked dashed ring + sync pulse
  assert.match(combinedRuntime, /相位失锁/);
  assert.match(combinedRuntime, /待同步/);
  assert.match(combinedRuntime, /data-td-sync-quota/);
  assert.doesNotMatch(renderersSnippet, /effectiveRemainingPct\s*\|\|\s*0\b/);
});

test('CSS compliance, Canvas performance constraints and anti-exaggeration copy rules', () => {
  const css = buildHoloOpticsCss({
    TRIGGER_ID: 'gemineko-telemetry-deck-trigger',
    PANEL_ID: 'gemineko-telemetry-deck-panel',
    PIN_ID: 'gemineko-telemetry-pin',
    ARCHIVE_DRAWER_ID: 'gemineko-telemetry-archive-drawer',
    TOOLTIP_ID: 'gemineko-telemetry-tooltip',
  });

  // No bare transition: all, bare magic z-index, or cursor: grabbing
  assert.equal(/transition\s*:\s*all\b/i.test(css), false, 'holo-optics-css must not contain transition: all');
  assert.equal(/z-index\s*:\s*(99999|2147483647)\b/.test(css), false, 'holo-optics-css must not hardcode bare z-index 99999/2147483647');
  assert.equal(/cursor\s*:\s*grabbing\b/i.test(css), false, 'holo-optics-css must not contain cursor: grabbing');

  // Required tokens, scroll containment, anti-capsule & reduced motion
  assert.match(css, /--gk-z-popover/);
  assert.match(css, /--gk-z-drawer/);
  assert.match(css, /--gk-z-tooltip/);
  assert.match(css, /overscroll-behavior\s*:\s*contain/i);
  assert.match(css, /@media\s*\(\s*prefers-reduced-motion\s*:\s*reduce\s*\)/i);
  assert.match(css, /#gemineko-telemetry-deck-trigger[\s\S]*?background\s*:\s*transparent/);

  // Canvas performance constraints
  const renderersSrc = readRepoFile('src/cdp/telemetry-holo/holo-renderers.mjs');
  const runtimeSrc = readRepoFile('src/cdp/host-telemetry-deck-runtime.mjs');
  assert.equal(/cursor\s*:\s*grabbing\b/i.test(runtimeSrc), false, 'host-telemetry-deck-runtime must not contain cursor: grabbing');
  assert.match(runtimeSrc, /createGkCanvasPerfHelpers|buildCanvasPerfHelpersSnippet/);
  assert.match(renderersSrc, /clampCanvasDpr/);
  assert.match(renderersSrc, /clampFrameDt/);
  assert.match(renderersSrc, /createObjectPool/);
  assert.match(renderersSrc, /document\.hidden/);
  assert.equal(/\.shadowBlur\s*=/.test(renderersSrc), false, 'holo-renderers hot loop must not assign ctx.shadowBlur');
  assert.equal(/activePhotons\.splice\s*\(/.test(renderersSrc), false, 'holo-renderers photon loop must use O(1) swap-pop instead of .splice(');

  // Anti-exaggeration copy checks across registry & holo modules
  const reg = JSON.parse(readRepoFile('widgets/registry.json'));
  const tdRegText = JSON.stringify((reg.widgets || []).filter((w) => w.slot === 'telemetry-deck'));
  const cssSrc = readRepoFile('src/cdp/telemetry-holo/holo-optics-css.mjs');
  const forbiddenPatterns = [
    /(?:^|[^\d.])0ms\b/i,
    /绝对/,
    /零延迟/,
    /100%\s*无感/,
    /旗舰/,
    /高定/,
    /剧场级/,
  ];
  for (const [label, content] of [
    ['widgets/registry.json (telemetry-deck)', tdRegText],
    ['holo-optics-css.mjs', cssSrc],
    ['holo-renderers.mjs', renderersSrc],
    ['host-telemetry-deck-runtime.mjs', runtimeSrc],
  ]) {
    for (const pattern of forbiddenPatterns) {
      assert.equal(pattern.test(content), false, `${label} must not contain exaggerated term matching ${pattern}`);
    }
  }
});
