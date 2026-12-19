import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { deflateSync } from 'node:zlib';
import { buildGeminekoBundle } from '../scripts/build-bundle.mjs';
import {
  AsarArchive,
  HOST_ASAR_MARK_END,
  HOST_ASAR_MARK_START,
  applyHostAsarPatch,
  buildMainHostLoaderBlock,
  getHostAsarStatus,
  restoreHostAsarPatch,
} from '../src/host-asar-patcher.mjs';
import {
  classifyModelRole,
  classifyToolAction,
  detectTranscriptQuotaSignal,
  enrichSwarmMembersWithActivity,
  findActiveConversationActivity,
  readConversationLiveActivity,
  resolveSpriteFile,
} from '../src/activity-tracker.mjs';
import { applyNativePatch, getNativePatchStatus, restoreNativePatch } from '../src/native-patcher.mjs';
import { buildHostEasterEggsRuntimeSnippet } from '../src/cdp/host-easter-eggs-runtime.mjs';
import { buildHostI18nRuntimeSnippet, translateHostText } from '../src/cdp/host-i18n-runtime.mjs';
import { buildHostThemeRuntimeSnippet } from '../src/cdp/host-theme-runtime.mjs';
import {
  CdpHostInjector,
  buildCdpOverlayScript,
  computeHostTokenFingerprint,
  evaluateHostOverlayTakeover,
  formatDockModelDisplay,
  formatDockToolDisplay,
  parseHostSelectedModel,
  pickPrimaryPageTarget,
  resolveEffectiveDockActivity,
} from '../src/cdp/host-injector.mjs';
import {
  buildHostMemeRuntimeSnippet,
  extractMemeMatchesFromSegments,
  parseMemeCaptionFromText,
} from '../src/cdp/host-meme-runtime.mjs';
import {
  EFFORT_ORDER,
  GACHA_MODEL_REASONING_POOL,
  MODEL_REASONING_STYLE_META,
  MODEL_SELECTOR_RENDERER_META,
  buildHostModelReasoningRuntimeSnippet,
  classifyEffortLevel,
  classifyModelFamily,
  classifyModelStatusTag,
  computeModelSelectorLayout,
  computeSliderPopoverLayout,
  detectReasoningColorScheme,
  formatEffortLabel,
  loadReasoningStarGemDataUri,
  normalizeModelReasoningStyle,
  normalizeModelSelectorRenderer,
  parseModelTriggerInfo,
  pickNextGachaModelStyle,
  resolveAstrolabeEffortFromPoint,
  resolveConstellationEffortFromPoint,
  resolveDefaultModelLevels,
  resolveEffortFromRatio,
  resolveSliderRatio,
  stepEffortLevel,
} from '../src/cdp/host-model-reasoning-runtime.mjs';
import { buildHostStartupRuntimeSnippet } from '../src/cdp/host-startup-runtime.mjs';
import { LIGHT_CRYSTAL_CARD_LIQUID } from '../src/cdp/light-crystal-labs/card-liquid.mjs';
import { LIGHT_CRYSTAL_CARD_PRISM } from '../src/cdp/light-crystal-labs/card-prism.mjs';
import { LIGHT_CRYSTAL_CARD_DEPTH } from '../src/cdp/light-crystal-labs/card-depth.mjs';
import { buildThemeCssBaseSnippet } from '../src/cdp/theme/theme-css-base.mjs';
import { buildThemeCssControlsSnippet } from '../src/cdp/theme/theme-css-controls.mjs';
import { buildConstellationSvgMarkup } from '../src/cdp/twin-constellation.mjs';
import {
  STARTUP_ASAR_MARK_END,
  STARTUP_ASAR_MARK_START,
  applyStartupAsarPatch,
  getStartupAsarStatus,
  restoreStartupAsarPatch,
} from '../src/startup-asar-patcher.mjs';
import { BRAND_META } from '../src/meta/brand.mjs';
import {
  buildHostVoiceRuntimeSnippet,
  createVoiceScheduler,
  HEADPAT_LINES,
  isLateNightHour,
  matchKeywordRule,
  pickHeadpatVariant,
  resolveHeadpatPlayback,
  resolveVoicePackMode,
} from '../src/cdp/host-voice-runtime.mjs';
import {
  ACHIEVEMENT_CATALOG,
  ACHIEVEMENT_PRESETS,
  ACHIEVEMENT_SKINS,
  ACHIEVEMENT_SYSTEM_RETIRED,
  ACHIEVEMENT_WALLPAPERS,
  CHARACTER_SKINS,
  EXTENDED_PRESETS,
  OPEN_WALLPAPERS,
  SECRET_VOICE_LINES,
  collectUnlockedRewards,
  evaluateAchievements,
} from '../src/theme/achievement-catalog.mjs';
import {
  buildQuotaContextMonitorSnippet,
  createContextQuotaEvaluator,
  normalizePlanTier,
  parseContextIndicatorText,
  parseQuotaPanelSnapshot,
  parseQuotaResetDurationMs,
  resolveModelContextLimit,
  resolveModelQuotaGroup,
} from '../src/theme/quota-context-monitor.mjs';
import { STARTUP_RELAY_VOICES, VOICE_KEYWORD_RULES, VOICE_LINES, getVoiceLineEntry } from '../src/theme/voice-catalog.mjs';
import { compareSemver, createGithubPulseService } from '../src/sidecar/github-pulse.mjs';
import {
  MAX_ARCHIVE_BYTES,
  buildReleaseArchiveCandidates,
  createSelfUpdaterService,
  normalizeReleaseVersion,
  syncPluginFilesWithRollback,
  verifyExtractedPluginTree,
} from '../src/sidecar/self-updater.mjs';
import { createThemeStudioHandler } from '../src/mcp/theme-studio-server.mjs';
import { createHiveSidecarServer, shouldEnableCdpInjector } from '../src/sidecar/server.mjs';
import { resolveMemeNickname } from '../src/theme/nicknames.js';
import {
  THEME_CONTROL_CATALOG,
  compileControlsToCss,
  sanitizeThemeControls,
} from '../src/theme/theme-controls.mjs';
import {
  WIDGET_SLOT_CATALOG,
  createWidgetPackManager,
  decodeWidgetShareCode,
  encodeWidgetShareCode,
  sanitizeWidgetPack,
} from '../src/theme/widget-store.mjs';
import {
  createThemePackManager,
  decodeThemeShareCode,
  encodeThemeShareCode,
  normalizeRemoteThemeUrl,
  sanitizeThemePack,
} from '../src/theme/theme-store.mjs';
import {
  buildCatNestDecoSvg,
  buildCatNestPath,
  parseHexPathGeometry,
} from '../src/theme/gemineko-runtime.js';
import {
  ALLOWED_EASTER_EGG_IDS,
  CRYSTAL_STORY_CHAPTERS,
  CRYSTAL_STORY_CURRENT_CHAPTER,
  DEFAULT_HOST_THEME_CONFIG,
  EASTER_EGG_CATALOG,
  PUBLIC_EASTER_EGG_CATALOG,
  PUBLIC_EASTER_EGG_IDS,
  ROLE_PALETTES,
  THEME_PRESETS,
  createThemeConfigStore,
  sanitizeHostThemeConfig,
  validateSkinDirPath,
  validateSkinImagePath,
  validateWallpaperFilePath,
  validateWatermarkImagePath,
} from '../src/theme/host-theme-config.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');

function createFakeSwarmSandbox() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'gemineko-hive-test-'));
  const pluginDir = path.join(root, 'swarm');
  const swarmDir = path.join(pluginDir, 'sidecars', 'swarm_board');
  const assetsDir = path.join(pluginDir, 'assets');
  fs.mkdirSync(swarmDir, { recursive: true });
  fs.mkdirSync(assetsDir, { recursive: true });

  const origIndex = [
    '<!DOCTYPE html>',
    '<html><head><title>Swarm</title></head>',
    '<body><div id="board"></div><script src="/app.js"></script></body>',
    '</html>',
  ].join('\n');

  const origMain = [
    "import { readFileSync } from 'node:fs';",
    "import { join } from 'node:path';",
    'const STATIC = {',
    "  '/styles.css': ['styles.css', 'text/css'],",
    "  '/app.js': ['app.js', 'application/javascript'],",
    '};',
    'const app = { api() {}, run() {} };',
    'app.run();',
  ].join('\n');

  const origLogoSvg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><circle cx="8" cy="8" r="6" fill="#f59e0b"/></svg>';

  fs.writeFileSync(path.join(swarmDir, 'index.html'), origIndex, 'utf8');
  fs.writeFileSync(path.join(swarmDir, 'main.mjs'), origMain, 'utf8');
  fs.writeFileSync(path.join(assetsDir, 'logo.svg'), origLogoSvg, 'utf8');

  const appDataDir = path.join(root, 'antigravity');
  const convId = '11111111-2222-3333-4444-555555555555';
  const convDir = path.join(appDataDir, 'brain', convId);
  const convSwarmDir = path.join(convDir, '.system_generated', 'swarm');
  const logsDir = path.join(convDir, '.system_generated', 'logs');
  fs.mkdirSync(convSwarmDir, { recursive: true });
  fs.mkdirSync(logsDir, { recursive: true });

  fs.writeFileSync(
    path.join(convSwarmDir, 'members.json'),
    JSON.stringify({
      title: 'Test Swarm',
      members: {
        coordinator: { role: 'coordinator', model: 'gemini-4-neon-high', status: 'working' },
        'claude-rev': { role: 'worker', model: 'claude-sonnet-5-5-high', status: 'working', currentTask: 'audit code' },
      },
    }),
  );
  fs.writeFileSync(
    path.join(convSwarmDir, 'board.jsonl'),
    `${JSON.stringify({ seq: 1, agent: 'coordinator', mentions: ['claude-rev'], text: '请严审' })}\n`,
  );

  const nowIso = new Date().toISOString();
  const transcriptLines = [
    JSON.stringify({
      step_index: 1,
      plannerResponse: {
        model: 'gemini-4-neon-high',
        thinking: '规划重构路径',
        toolCalls: [{ name: 'enter_plan_mode' }],
        createdAt: nowIso,
      },
    }),
    JSON.stringify({
      step_index: 2,
      plannerResponse: {
        model: 'gemini-4-hydrogen-high',
        thinking: '开始修改代码',
        toolCalls: [{ name: 'exit_plan_mode' }, { name: 'edit_file' }],
        createdAt: nowIso,
      },
    }),
  ].join('\n') + '\n';
  fs.writeFileSync(path.join(logsDir, 'transcript.jsonl'), transcriptLines, 'utf8');

  return { root, swarmDir, origIndex, origMain, origLogoSvg, logoSvgPath: path.join(assetsDir, 'logo.svg'), appDataDir, convDir, convId };
}

test('35 张角色×动作 512x512 PNG 立绘全部就绪且具备 RGBA 透明通道（含抱臂仰头思考 ponder）', () => {
  const roles = ['neon', 'hydrogen', 'carbon', 'claude', 'gpt'];
  const actions = ['thinking', 'reading', 'editing', 'running', 'asking', 'ponder', 'idle'];
  const spritesDir = path.join(REPO_ROOT, 'assets', 'sprites');

  for (const role of roles) {
    for (const action of actions) {
      const filePath = path.join(spritesDir, `${role}-${action}.png`);
      assert.ok(fs.existsSync(filePath), `缺少精灵图: ${role}-${action}.png`);
      const buf = fs.readFileSync(filePath);
      assert.equal(buf.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', `${role}-${action}.png 不是合法 PNG`);
      assert.equal(buf.readUInt32BE(16), 512, `${role}-${action}.png 宽度应为 512`);
      assert.equal(buf.readUInt32BE(20), 512, `${role}-${action}.png 高度应为 512`);
      // PNG IHDR byte 25 为 colorType，6 表示带 Alpha 透明通道的 RGBA
      assert.equal(buf[25], 6, `${role}-${action}.png 应为 RGBA(colorType=6) 透明 PNG`);
      // 校验包含 APNG acTL 动画块且帧数 >= 2
      const actlIdx = buf.indexOf(Buffer.from('acTL'));
      assert.ok(actlIdx > 0, `${role}-${action}.png 应包含 APNG acTL 动画块`);
      const frameCount = buf.readUInt32BE(actlIdx + 4);
      assert.ok(frameCount >= 2, `${role}-${action}.png 动画帧数应 >= 2，实际为 ${frameCount}`);
    }
  }

  for (const gemName of ['home-star-gem-light.png', 'home-star-gem-dark.png']) {
    const gemPath = path.join(spritesDir, gemName);
    assert.ok(fs.existsSync(gemPath), `缺少首页 3D 星钻素材: ${gemName}`);
    const buf = fs.readFileSync(gemPath);
    assert.equal(buf.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', `${gemName} 不是合法 PNG`);
    const gemW = buf.readUInt32BE(16);
    const gemH = buf.readUInt32BE(20);
    assert.ok(gemW >= 256 && gemW === gemH, `${gemName} 应为 >=256 的正方形高清 PNG，实际为 ${gemW}x${gemH}`);
    assert.equal(buf[25], 6, `${gemName} 应为 RGBA(colorType=6) 透明 PNG`);
  }
});

test('buildGeminekoBundle 生成轻量化自包含脚本并包含透明猫窝/花名与全量汉化能力', () => {
  const res = buildGeminekoBundle();
  assert.ok(fs.existsSync(res.outPath));
  assert.ok(res.bytes > 20_000 && res.bytes < 760_000, `意外的主包字节数: ${res.bytes}`);
  const content = fs.readFileSync(res.outPath, 'utf8');
  assert.match(content, /GEMINEKO_ASSETS/);
  assert.match(content, /resolveMemeNickname/);
  assert.match(content, /drawPixelSprite/);
  assert.match(content, /buildDemoSwarmSnapshot/);
  assert.match(content, /mo\.disconnect\(\)/);
  assert.match(content, /gn-settings-panel/);
  assert.match(content, /--gn-catnest-pattern/);
  assert.match(content, /extractFullNodeIdFromGroup/);
  assert.match(content, /transformHiveCellsToCatNests/);
  assert.match(content, /gn-catnest-layer/);
  assert.match(content, /传话连线/);
  assert.match(content, /隐藏摸鱼猫/);
});

test('activity-tracker 正确识别 6 大模型、工具动作与编排/执行阶段', () => {
  assert.equal(classifyModelRole('gemini-4-neon-high'), 'neon');
  assert.equal(classifyModelRole('gemini-4-hydrogen-high'), 'hydrogen');
  assert.equal(classifyModelRole('gemini-helium-high'), 'helium');
  assert.equal(classifyModelRole('gemini-4-carbon-high'), 'carbon');
  assert.equal(classifyModelRole('claude-sonnet-5-5-high'), 'claude');
  assert.equal(classifyModelRole('gpt-6-2-sol'), 'gpt');

  assert.equal(classifyToolAction('read_slices', false, true), 'reading');
  assert.equal(classifyToolAction('mcp_agy-dart_fast_apply_edits', false, true), 'editing');
  assert.equal(classifyToolAction('run_checks', false, true), 'running');
  assert.equal(classifyToolAction('ask_question', false, true), 'asking');
  assert.equal(classifyToolAction('exit_plan_mode', false, true), 'thinking');
  assert.equal(classifyToolAction('enter_plan_mode', false, true), 'thinking');
  assert.equal(resolveSpriteFile('neon', 'asking'), 'neon-asking.png');
  assert.equal(resolveSpriteFile('claude', 'nonexistent-action'), 'claude-thinking.png');
  assert.equal(resolveSpriteFile('unknown-role', 'reading'), 'neon-reading.png');
  assert.equal(classifyToolAction('', true, true), 'thinking');
  assert.equal(classifyToolAction('edit_file', true, false), 'idle');

  const sb = createFakeSwarmSandbox();
  try {
    const info = readConversationLiveActivity(sb.convDir, Date.now());
    assert.ok(info);
    assert.equal(info.role, 'hydrogen');
    assert.equal(info.action, 'editing');
    assert.equal(info.phase, 'executor');
    assert.equal(info.spriteFile, 'hydrogen-editing.png');

    const latest = findActiveConversationActivity([sb.appDataDir], Date.now());
    assert.equal(latest?.conversationId, sb.convId);

    // 制造一个更新时间的后台会话，验证传入 preferredConversationId 时绝不串台
    const otherId = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee';
    const otherLogs = path.join(sb.appDataDir, 'brain', otherId, '.system_generated', 'logs');
    fs.mkdirSync(otherLogs, { recursive: true });
    fs.writeFileSync(
      path.join(otherLogs, 'transcript.jsonl'),
      `${JSON.stringify({
        plannerResponse: {
          model: 'claude-sonnet-5-5-high',
          thinking: '后台严审',
          toolCalls: [{ name: 'run_checks' }],
          createdAt: new Date(Date.now() + 10_000).toISOString(),
        },
      })}\n`,
    );
    const locked = findActiveConversationActivity([sb.appDataDir], Date.now(), undefined, sb.convId);
    assert.equal(locked?.conversationId, sb.convId);
    assert.equal(locked?.role, 'hydrogen');

    const enriched = enrichSwarmMembersWithActivity(
      {
        members: [
          { agent: 'coordinator', role: 'coordinator', model: 'gemini-4-neon-high', status: 'working' },
          { agent: 'verifier', role: 'worker', model: 'claude-sonnet-5-5-high', status: 'working', currentTask: 'run_checks test' },
        ],
      },
      [sb.appDataDir],
    );
    assert.equal(enriched.members[0].geminekoRole, 'neon');
    assert.equal(enriched.members[1].geminekoRole, 'claude');
    assert.equal(enriched.members[1].action, 'running');
  } finally {
    fs.rmSync(sb.root, { recursive: true, force: true });
  }
});

test('resolveMemeNickname 正确生成高浓度梗名与切换原 ID', () => {
  const used = new Set();
  const coord = resolveMemeNickname(
    { id: 'coordinator', isCoordinator: true, model: 'gemini-4-neon-high', actionLabel: '思考中' },
    { enabled: true, usedNames: used },
  );
  assert.ok(['哈基米大统领', '基米窝总管', '猫耳大军师'].includes(coord.displayName));
  assert.match(coord.tooltip, /@coordinator/);

  const gpt = resolveMemeNickname(
    { id: 'coder-gpt', model: 'gpt-6-2-sol', actionLabel: '打盹摸鱼' },
    { enabled: true, usedNames: used },
  );
  assert.ok(['烧Token大龙娘', '天价翡翠龙', '白毛算力龙'].includes(gpt.displayName));

  const raw = resolveMemeNickname({ id: 'coder-gpt', model: 'gpt-6-2-sol' }, { enabled: false });
  assert.equal(raw.displayName, '@coder-gpt');
});

test('原生 Swarm 补丁器支持 25 态精灵路由、无损替换 logo.svg 与逐字节 restore', () => {
  const { outPath: bundlePath } = buildGeminekoBundle();
  const sb = createFakeSwarmSandbox();
  try {
    let st = getNativePatchStatus({ swarmDir: sb.swarmDir, bundlePath });
    assert.equal(st.swarmExists, true);
    assert.equal(st.patched, false);
    assert.equal(st.logoPatched, false);

    st = applyNativePatch({ swarmDir: sb.swarmDir, bundlePath });
    assert.equal(st.patched, true);
    assert.equal(st.upToDate, true);
    assert.equal(st.logoPatched, true);
    assert.ok(st.spriteCount >= 25);
    assert.ok(fs.existsSync(path.join(sb.swarmDir, 'gemineko-hive.js')));
    assert.ok(fs.existsSync(path.join(sb.swarmDir, 'gemineko-sprites', 'gpt-idle.png')));
    const logoSvgAfter = fs.readFileSync(sb.logoSvgPath, 'utf8');
    assert.match(logoSvgAfter, /GEMINEKO_HIVE_LOGO_V2/);
    assert.match(logoSvgAfter, /xmlns:xlink="http:\/\/www\.w3\.org\/1999\/xlink"/);
    assert.match(logoSvgAfter, /href="data:image\/png;base64,/);
    assert.match(logoSvgAfter, /xlink:href="data:image\/png;base64,/);
    assert.match(fs.readFileSync(path.join(sb.swarmDir, 'main.mjs'), 'utf8'), /GEMINEKO_HIVE_ROUTES_START/);

    // 幂等重跑不应产生重复标记块或覆盖原 logo 备份
    applyNativePatch({ swarmDir: sb.swarmDir, bundlePath });
    const htmlAfter = fs.readFileSync(path.join(sb.swarmDir, 'index.html'), 'utf8');
    const mainAfter = fs.readFileSync(path.join(sb.swarmDir, 'main.mjs'), 'utf8');
    assert.equal((htmlAfter.match(/GEMINEKO_HIVE_START/g) || []).length, 1);
    assert.equal((mainAfter.match(/GEMINEKO_HIVE_ROUTES_START/g) || []).length, 1);

    // 逐字节恢复包括 index.html / main.mjs / logo.svg
    st = restoreNativePatch({ swarmDir: sb.swarmDir });
    assert.equal(st.patched, false);
    assert.equal(st.logoPatched, false);
    assert.equal(fs.existsSync(path.join(sb.swarmDir, 'gemineko-hive.js')), false);
    assert.equal(fs.existsSync(path.join(sb.swarmDir, 'gemineko-sprites')), false);
    assert.equal(fs.readFileSync(path.join(sb.swarmDir, 'index.html'), 'utf8'), sb.origIndex);
    assert.equal(fs.readFileSync(path.join(sb.swarmDir, 'main.mjs'), 'utf8'), sb.origMain);
    assert.equal(fs.readFileSync(sb.logoSvgPath, 'utf8'), sb.origLogoSvg);
  } finally {
    fs.rmSync(sb.root, { recursive: true, force: true });
  }
});

test('独立 Sidecar 服务端全路由、精灵图、实时活动与 CDP 接口测试', async () => {
  const { outPath: bundlePath } = buildGeminekoBundle();
  const sb = createFakeSwarmSandbox();
  const spriteCacheDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gemineko-sprite-cache-'));
  const srv = await createHiveSidecarServer({
    port: 0,
    bundlePath,
    swarmDir: sb.swarmDir,
    appDataDirs: [sb.appDataDir],
    spriteCacheDir,
    themeConfigPath: path.join(spriteCacheDir, 'theme-config.json'),
    runtimeEndpointPath: path.join(spriteCacheDir, 'runtime-endpoint.json'),
    autoHealNativePatch: false,
    sideToken: 'test-hive-secret',
    enableCdp: false,
  });
  try {
    const hz = await srv.inject({ url: '/healthz' });
    assert.equal(hz.statusCode, 200);
    assert.equal(hz.json().version, BRAND_META.version);

    const preloadRes = await srv.inject({ url: '/preload.js' });
    assert.equal(preloadRes.statusCode, 200);
    assert.ok(preloadRes.text.length > 200, 'preload.js 不应为空注释');
    assert.match(preloadRes.text, /window\.sidecar/);

    const overlayScript = buildCdpOverlayScript(srv.origin, '');
    assert.match(overlayScript, /gemineko-cdp-composer-dock/);
    assert.match(overlayScript, /antigravity\.agentSidePanelInputBox/);
    assert.match(overlayScript, /gk-live-inline-wrap/);
    assert.match(overlayScript, /status-loading-spinner/);
    assert.match(overlayScript, /conversation-row-sidebar/);
    assert.doesNotMatch(overlayScript, /activePattern\s*=\s*\/\^\(\?:[^;\n]*爪子狂敲/);
    assert.match(overlayScript, /getCurrentConversationId/);
    assert.doesNotMatch(overlayScript, /cursor:\s*grabbing/);
    assert.doesNotMatch(overlayScript, /querySelectorAll\(['"]button, summary, \[role="button"\], div['"]\)/);

    const spriteRes = await fetch(`${srv.origin}/gemineko-sprites/neon-thinking.png`);
    assert.equal(spriteRes.status, 200);
    assert.equal(spriteRes.headers.get('content-type'), 'image/png');
    assert.equal(spriteRes.headers.get('access-control-allow-origin'), '*');
    const spriteBuf = Buffer.from(await spriteRes.arrayBuffer());
    assert.equal(spriteBuf.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
    assert.equal(spriteBuf.readUInt32BE(16), 1024);

    for (const [tier, expectedSize] of [['384', 384], ['512', 512], ['1024', 1024]]) {
      const tr = await fetch(`${srv.origin}/gemineko-sprites/neon-thinking.png?q=${tier}`);
      assert.equal(tr.status, 200);
      const tb = Buffer.from(await tr.arrayBuffer());
      assert.equal(tb.readUInt32BE(16), expectedSize, `q=${tier} 宽度应为 ${expectedSize}`);
      assert.equal(tb.readUInt32BE(20), expectedSize, `q=${tier} 高度应为 ${expectedSize}`);
      assert.equal(tb[25], 6, `q=${tier} 应保留 RGBA 透明通道`);
      const actl = tb.indexOf(Buffer.from('acTL'));
      assert.ok(actl > 0 && tb.readUInt32BE(actl + 4) >= 2, `q=${tier} 应保留 APNG 多帧动画`);
    }
    const hitRes = await fetch(`${srv.origin}/gemineko-sprites/neon-thinking.png?q=384`);
    assert.equal(hitRes.status, 200);
    assert.equal(hitRes.headers.get('x-gemineko-sprite-cache'), 'hit');
    fs.rmSync(spriteCacheDir, { recursive: true, force: true });

    const liveRes = await srv.inject({ url: '/api/live-activity' });
    assert.equal(liveRes.statusCode, 200);
    assert.equal(liveRes.json().activity.role, 'hydrogen');
    assert.equal(liveRes.json().activity.action, 'editing');
    assert.equal(liveRes.json().activity.phase, 'executor');

    const cdpRes = await srv.inject({ url: '/api/cdp/status' });
    assert.equal(cdpRes.statusCode, 200);
    assert.equal(cdpRes.json().ok, true);

    const swRes = await srv.inject({ url: `/api/swarm?conversationId=${sb.convId}` });
    assert.equal(swRes.statusCode, 200);
    const sw = swRes.json();
    assert.equal(sw.members.length, 2);
    assert.equal(sw.members[0].geminekoRole, 'neon');
    assert.equal(sw.members[1].geminekoRole, 'claude');

    const swUnchangedRes = await srv.inject({
      url: `/api/swarm?conversationId=${sb.convId}&etag=${encodeURIComponent(sw.etag)}`,
    });
    assert.equal(swUnchangedRes.statusCode, 200);
    assert.equal(swUnchangedRes.json().unchanged, true);
    assert.equal(swUnchangedRes.json().etag, sw.etag);

    const unauth = await srv.inject({ method: 'POST', url: '/api/native-patch/apply' });
    assert.equal(unauth.statusCode, 403);

    const applied = await srv.inject({
      method: 'POST',
      url: '/api/native-patch/apply',
      headers: { 'x-sidecar-token': 'test-hive-secret' },
    });
    assert.equal(applied.statusCode, 200);
    assert.equal(applied.json().patched, true);
    assert.equal(applied.json().logoPatched, true);

    const restored = await srv.inject({
      method: 'POST',
      url: '/api/native-patch/restore',
      headers: { 'x-sidecar-token': 'test-hive-secret' },
    });
    assert.equal(restored.statusCode, 200);
    assert.equal(restored.json().patched, false);
    assert.equal(restored.json().logoPatched, false);
  } finally {
    await srv.close();
    fs.rmSync(sb.root, { recursive: true, force: true });
  }
});


test('猫耳软垫猫窝几何解析、安全包络路径与装饰 SVG 生成', () => {
  const hex = (x, y, r, a0) => {
    let d = '';
    for (let k = 0; k < 6; k++) {
      const a = ((a0 + 60 * k) * Math.PI) / 180;
      d += `${k ? 'L' : 'M'}${(x + r * Math.cos(a)).toFixed(1)} ${(y + r * Math.sin(a)).toFixed(1)}`;
    }
    return `${d}Z`;
  };

  // 标准平顶六边形与 -120° 进度环六边形均应精准还原
  const gCell = parseHexPathGeometry(hex(200, 180, 108, 0));
  assert.ok(gCell);
  assert.ok(Math.abs(gCell.cx - 200) < 0.2);
  assert.ok(Math.abs(gCell.cy - 180) < 0.2);
  assert.ok(Math.abs(gCell.r - 108) < 0.2);

  const gProg = parseHexPathGeometry(hex(200, 180, 106, -120));
  assert.ok(gProg);
  assert.ok(Math.abs(gProg.cx - 200) < 0.2);
  assert.ok(Math.abs(gProg.cy - 180) < 0.2);
  assert.ok(Math.abs(gProg.r - 106) < 0.2);

  // 含曲线或非法字符串返回 null
  assert.equal(parseHexPathGeometry(''), null);
  assert.equal(parseHexPathGeometry('M0 0 C10 10 20 20 30 30 Z'), null);
  assert.equal(parseHexPathGeometry('M0 0 L10 0 L10 10 Z'), null);

  // 猫耳猫窝路径闭合且全部坐标落在安全包络内（|dx| <= r, dy in [-0.96r, 0.90r]）
  const nestD = buildCatNestPath(200, 200, 108);
  assert.ok(nestD.startsWith('M') && nestD.endsWith('Z'));
  const cCount = (nestD.match(/\bC/g) || []).length;
  assert.equal(cCount, 10);
  const coords = nestD.match(/-?\d+(?:\.\d+)?/g).map(Number);
  assert.ok(coords.length >= 20);
  for (let i = 0; i < coords.length; i += 2) {
    const dx = coords[i] - 200;
    const dy = coords[i + 1] - 200;
    assert.ok(Math.abs(dx) <= 108 * 0.99, `X 越界: dx=${dx}`);
    assert.ok(dy >= -108 * 0.95 && dy <= 108 * 0.86, `Y 越界: dy=${dy}`);
  }

  // 装饰层：协调喵主窝含蝴蝶结、普通大窝含猫爪，tiny 尺寸返回空串
  const coordDeco = buildCatNestDecoSvg(200, 200, 108, { isCoord: true });
  assert.match(coordDeco, /gn-nest-ear-inner/);
  assert.match(coordDeco, /gn-nest-stitch/);
  assert.match(coordDeco, /gn-nest-cushion/);
  assert.match(coordDeco, /gn-nest-bow-wing/);
  assert.doesNotMatch(coordDeco, /gn-nest-paw/);

  const taskDeco = buildCatNestDecoSvg(200, 200, 108, { isCoord: false });
  assert.match(taskDeco, /gn-nest-ear-inner/);
  assert.match(taskDeco, /gn-nest-paw/);
  assert.doesNotMatch(taskDeco, /gn-nest-bow-wing/);

  assert.equal(buildCatNestDecoSvg(200, 200, 24, { isCoord: false }), '');
});

test('host-theme-config 预设、角色调色板、壁纸路径安全门禁与原子持久化', () => {
  assert.deepEqual(Object.keys(THEME_PRESETS), [
    'nebula-day',
    'cream-paper',
    'starry-nest',
    'carbon-obsidian',
    'neon-cream',
    'star-twilight',
    'amber-stage',
    'berry-milk',
    'red-alert',
    'cyber-cyan',
  ]);
  assert.deepEqual(Object.keys(ROLE_PALETTES), ['neon', 'hydrogen', 'helium', 'carbon', 'claude', 'gpt']);

  // 验证 4 套主题均具备完整 5 级光学表面 Token，且浅色不撞脸纯白
  for (const preset of Object.values(THEME_PRESETS)) {
    for (const k of ['--background', '--sidebar', '--card', '--glass-shadow', '--glass-highlight', '--onyx-frame', '--gk-tonal-0', '--gk-pattern-ink']) {
      assert.ok(preset.vars[k], `${preset.id} 缺少光学变量 ${k}`);
    }
    assert.notEqual(preset.vars['--sidebar'], preset.vars['--card'], `${preset.id} 侧栏与卡片需拉开明暗对比`);
  }
  assert.notEqual(THEME_PRESETS['nebula-day'].vars['--background'].toUpperCase(), '#FFFFFF');
  for (const pal of Object.values(ROLE_PALETTES)) {
    assert.ok(pal.aurora1 && pal.aurora2 && pal.aurora3, `${pal.id} 缺少角色极光色`);
  }

  // 非法壁纸路径拦截：UNC、相对穿越、不支持格式
  assert.equal(validateWallpaperFilePath('\\\\evil-server\\share\\a.png').ok, false);
  assert.equal(validateWallpaperFilePath('relative/a.png').ok, false);
  assert.equal(validateWallpaperFilePath(path.join(REPO_ROOT, 'package.json')).ok, false);

  const wpTmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gk-wp-sample-'));
  const samplePng = path.join(wpTmpDir, 'logo.png');
  fs.copyFileSync(path.join(REPO_ROOT, 'assets', 'logo.png'), samplePng);
  try {
    const okCheck = validateWallpaperFilePath(samplePng);
    assert.equal(okCheck.ok, true);
    assert.equal(okCheck.mime, 'image/png');
    assert.equal(okCheck.isVideo, false);
    assert.equal(validateWatermarkImagePath(samplePng).ok, true);
    assert.equal(validateWatermarkImagePath('\\\\evil-server\\share\\wm.png').ok, false);
  } finally {
    fs.rmSync(wpTmpDir, { recursive: true, force: true });
  }

  // 验证 v0.6.0 开箱默认值：光学高定哈基米 + 角色星徽旋转指示器 + 提问抱臂思考舞台 + 猫娘表情全链路
  assert.equal(DEFAULT_HOST_THEME_CONFIG.themeIntensity, 'optical-neko');
  assert.equal(DEFAULT_HOST_THEME_CONFIG.askStageEnabled, true);
  assert.equal(DEFAULT_HOST_THEME_CONFIG.memes.enabled, true);
  assert.equal(DEFAULT_HOST_THEME_CONFIG.memes.inlineRender, true);
  assert.equal(DEFAULT_HOST_THEME_CONFIG.memes.autoFinishSticker, true);
  assert.equal(sanitizeHostThemeConfig({ themeIntensity: 'balanced' }).themeIntensity, 'optical-neko');
  assert.equal(DEFAULT_HOST_THEME_CONFIG.spinnerStyle, 'role-motif');
  assert.equal(DEFAULT_HOST_THEME_CONFIG.watermark.enabled, true);
  assert.equal(DEFAULT_HOST_THEME_CONFIG.watermark.role, 'follow-role');
  assert.equal(DEFAULT_HOST_THEME_CONFIG.i18n.mode, 'auto');
  assert.equal(DEFAULT_HOST_THEME_CONFIG.i18n.autoChineseStyle, 'neko-zh');
  assert.equal(ROLE_PALETTES.carbon.crestTitle, 'CARBON · GRAPHENE');
  assert.equal(ROLE_PALETTES.neon.crestTitle, 'NEON · GEMINEKO');
  assert.equal(sanitizeHostThemeConfig({ spinnerStyle: 'invalid' }).spinnerStyle, 'role-motif');
  assert.equal(sanitizeHostThemeConfig({ spinnerStyle: 'paw-bounce' }).spinnerStyle, 'paw-bounce');
  assert.equal(DEFAULT_HOST_THEME_CONFIG.spriteQuality, '1024');
  assert.equal(sanitizeHostThemeConfig({ spriteQuality: '384' }).spriteQuality, '384');
  assert.equal(sanitizeHostThemeConfig({ spriteQuality: '999' }).spriteQuality, '1024');
  assert.deepEqual(DEFAULT_HOST_THEME_CONFIG.dock, {
    side: 'left',
    catSize: 100,
    badgeScale: 120,
    sidecarAvatarSize: 64,
    locked: false,
    position: null,
  });
  assert.equal(formatDockToolDisplay('mcp_agy-dart_fast_batch_search'), 'batch_search');
  assert.equal(formatDockToolDisplay('mcp_gemini-api_gemini-api-docs_gemini_search_docs'), 'search_docs');
  assert.ok(formatDockToolDisplay('extremely_long_tool_name_without_mcp_prefix').length <= 16);
  assert.equal(formatDockToolDisplay('edit_file'), 'edit_file');
  assert.deepEqual(
    sanitizeHostThemeConfig({ dock: { side: 'right', catSize: 200, badgeScale: 50, sidecarAvatarSize: 200 } }).dock,
    { side: 'right', catSize: 140, badgeScale: 85, sidecarAvatarSize: 112, locked: false, position: null },
  );
  assert.equal(sanitizeHostThemeConfig({ dock: { side: 'center' } }).dock.side, 'left');
  // 验证 Dock 自定义拖动锚点与 locked 清洗、继承及显式归位 (position: null / anchor: 'default') 语义
  const composerDocked = sanitizeHostThemeConfig({
    dock: {
      locked: true,
      position: {
        anchor: 'composer',
        offsetX: -5200.4,
        offsetY: -0,
        edgeX: 'right',
        edgeY: 'top',
        marginX: -12,
        marginY: 9999,
      },
    },
  });
  assert.deepEqual(composerDocked.dock, {
    side: 'left',
    catSize: 100,
    badgeScale: 120,
    sidecarAvatarSize: 64,
    locked: true,
    position: {
      anchor: 'composer',
      offsetX: -4000,
      offsetY: 0,
      edgeX: 'right',
      edgeY: 'top',
      marginX: 0,
      marginY: 4000,
    },
  });
  const viewportDocked = sanitizeHostThemeConfig({
    dock: {
      catSize: 108,
      position: {
        anchor: 'viewport',
        offsetX: 12,
        offsetY: 24,
        edgeX: 'invalid',
        edgeY: 'bottom',
        marginX: 16.4,
        marginY: 24.6,
      },
    },
  }, composerDocked);
  assert.equal(viewportDocked.dock.locked, true);
  assert.deepEqual(viewportDocked.dock.position, {
    anchor: 'viewport',
    offsetX: 12,
    offsetY: 24,
    edgeX: 'left',
    edgeY: 'bottom',
    marginX: 16,
    marginY: 25,
  });
  // patch 未传 position（undefined）时保留 base.position
  const inheritedPos = sanitizeHostThemeConfig({ dock: { side: 'right' } }, viewportDocked);
  assert.deepEqual(inheritedPos.dock.position, viewportDocked.dock.position);
  assert.equal(inheritedPos.dock.locked, true);
  // 显式传 position: null 或 anchor: 'default' 时必须彻底清空旧偏移
  const resetByNull = sanitizeHostThemeConfig({ dock: { locked: false, position: null } }, viewportDocked);
  assert.equal(resetByNull.dock.locked, false);
  assert.equal(resetByNull.dock.position, null);
  const resetByDefault = sanitizeHostThemeConfig({ dock: { position: { anchor: 'default', offsetX: 88 } } }, viewportDocked);
  assert.equal(resetByDefault.dock.position, null);
  assert.equal(parseMemeCaptionFromText('[表情: 测试全绿通过]'), '测试全绿通过');
  assert.equal(parseMemeCaptionFromText('普通文本不含贴纸'), null);
  assert.equal(resolveSpriteFile('hydrogen', 'ponder'), 'hydrogen-ponder.png');

  // 验证内置宿主全量汉化双语模式并保留 Antigravity 品牌词
  assert.equal(translateHostText('Antigravity', 'neko-zh'), null);
  assert.equal(translateHostText('Overview', 'neko-zh'), '猫窝总览');
  assert.equal(translateHostText('Overview', 'zh'), '总览');
  assert.equal(translateHostText('Subagents', 'neko-zh'), '蜂巢小猫');
  assert.equal(translateHostText('Subagents', 'zh'), '子智能体');
  assert.equal(translateHostText('New Conversation', 'zh'), '新建对话');
  assert.equal(translateHostText('Worked for 6m', 'neko-zh'), '猫猫打工 6m');
  assert.equal(translateHostText('5 files changed', 'zh'), '5 个文件已变更');
  assert.equal(translateHostText('Ask anything, @ to mention, / for actions', 'zh'), '随便问点什么，@ 提及文件，/ 呼出指令');
  assert.equal(translateHostText('Welcome back, qilin. Where should we pick up?', 'neko-zh'), '欢迎回窝，qilin！今天想从哪开工喵？');
  assert.equal(translateHostText('Hey qilin, what should we build today?', 'neko-zh'), '嗨 qilin，今天带哈基米一起造点什么喵？');
  assert.equal(translateHostText("Good to see you, qilin. What's next?", 'neko-zh'), '见到你真开心，qilin 喵！接下来干点啥？');
  assert.equal(translateHostText('Interface Layout', 'zh'), '界面布局');
  assert.equal(translateHostText('Configure agent execution, queued message delivery, and permissions.', 'zh'), '配置智能体执行策略、排队消息投递方式及权限控制。');
  assert.equal(translateHostText('Send Immediately', 'zh'), '立即发送');
  assert.equal(translateHostText('This Computer', 'zh'), '本机电脑');
  assert.equal(translateHostText('just now', 'neko-zh'), '刚才喵');
  assert.equal(translateHostText('just now', 'zh'), '刚刚');
  assert.equal(translateHostText('Models & Usage', 'zh'), '模型与配额');
  assert.equal(translateHostText('Available AI credits: 0', 'zh'), '可用 AI 额度：0');
  assert.equal(translateHostText('Your plan: Google AI Ultra', 'zh'), '当前订阅：Google AI Ultra');
  assert.match(translateHostText('You have used some of your weekly limit, it will fully refresh in 5 days, 21 hours.', 'zh') || '', /5 天 21 小时/);
  assert.equal(translateHostText('Explored files', 'neko-zh'), '翻看过的文件');
  assert.equal(translateHostText('Keyboard shortcuts', 'zh'), '键盘快捷键');
  assert.equal(translateHostText('Files Changed', 'zh'), '已变更文件');
  assert.equal(translateHostText('Files Changed', 'neko-zh'), '爪印变更文件');
  assert.equal(translateHostText('Orchestrator Gemini 4 Neon High', 'neko-zh'), '总管编排喵 Gemini 4 Neon High');
  assert.equal(translateHostText('The voice used in Voice mode.', 'zh'), '语音模式使用的音色。');
  assert.equal(translateHostText('Powered by Gemini Live.', 'zh'), '由 Gemini Live 驱动。');
  assert.equal(formatDockModelDisplay('gemini-4-hydrogen-high', 'hydrogen', false), '氢基米');
  assert.equal(formatDockModelDisplay('gemini-4-hydrogen-high', 'hydrogen', true), 'Hydrogen');
  assert.equal(formatDockModelDisplay('gemini-4-carbon-high', 'carbon', false), '碳基米');
  assert.equal(formatDockModelDisplay('gemini-4-neon-high', 'neon', false), '氖基米');
  assert.equal(formatDockModelDisplay('claude-sonnet-5-5-high', 'claude', false), '克劳德');
  assert.equal(formatDockModelDisplay('gpt-6-2-sol', 'gpt', false), 'GPT小龙');

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gemineko-theme-cfg-'));
  try {
    const cfgPath = path.join(tmpDir, 'theme-config.json');
    const wpSamplePng = path.join(tmpDir, 'sample-wallpaper.png');
    fs.copyFileSync(path.join(REPO_ROOT, 'assets', 'logo.png'), wpSamplePng);
    const store = createThemeConfigStore(cfgPath);
    assert.equal(store.get().preset, DEFAULT_HOST_THEME_CONFIG.preset);
    assert.equal(store.get().lightCrystalStyle, 'liquid');
    assert.equal(store.get().typography.sidecarFontSize, 14);
    assert.equal(store.get().typography.hostFontScale, 100);

    const updated = store.update({
      preset: 'starry-nest',
      lightCrystalStyle: 'prism',
      focusMode: true,
      wallpaper: { mode: 'custom', filePath: wpSamplePng, opacity: 0.99, blur: 99 },
      typography: { sidecarFontSize: 99, hostFontScale: 10 },
    });
    assert.equal(updated.preset, 'starry-nest');
    assert.equal(updated.lightCrystalStyle, 'prism');
    assert.equal(updated.focusMode, true);
    assert.equal(updated.wallpaper.mode, 'custom');
    assert.equal(updated.wallpaper.opacity, 0.65);
    assert.equal(updated.wallpaper.blur, 24);
    assert.equal(updated.typography.sidecarFontSize, 22);
    assert.equal(updated.typography.hostFontScale, 85);

    // 重新实例化验证持久化与非法枚举容错
    const store2 = createThemeConfigStore(cfgPath);
    assert.equal(store2.get().preset, 'starry-nest');
    assert.equal(store2.get().lightCrystalStyle, 'prism');
    const cleaned = sanitizeHostThemeConfig({
      preset: 'invalid-preset',
      accentMode: 'bad',
      lightCrystalStyle: 'invalid-crystal',
      typography: { sidecarFontSize: 2, hostFontScale: 300 },
    });
    assert.equal(cleaned.preset, 'auto');
    assert.equal(cleaned.accentMode, 'follow-role');
    assert.equal(cleaned.lightCrystalStyle, 'liquid');
    assert.equal(cleaned.typography.sidecarFontSize, 11);
    assert.equal(cleaned.typography.hostFontScale, 135);

    const resetRes = store2.reset();
    assert.equal(resetRes.preset, 'auto');
    assert.equal(resetRes.lightCrystalStyle, 'liquid');
    assert.equal(resetRes.focusMode, false);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('activity-tracker 报错信号与 Sidecar v0.5.0 主题/事件/Range壁纸/鉴权闭环', async () => {
  const sb = createFakeSwarmSandbox();
  const sampleWp = path.join(sb.root, 'sample-wp.png');
  fs.copyFileSync(path.join(REPO_ROOT, 'assets', 'logo.png'), sampleWp);
  const errLine = JSON.stringify({
    step_index: 99,
    runCommand: { commandOutput: 'Command exited with code 1' },
    createdAt: new Date().toISOString(),
  });
  fs.appendFileSync(path.join(sb.convDir, '.system_generated', 'logs', 'transcript.jsonl'), `${errLine}\n`);
  const actWithErr = readConversationLiveActivity(sb.convDir);
  assert.equal(actWithErr.hasError, true);
  assert.equal(actWithErr.errorSeq, '99');

  const srv = await createHiveSidecarServer({
    port: 0,
    enableCdp: false,
    swarmDir: sb.swarmDir,
    appDataDirs: [sb.appDataDir],
    sideToken: 'test-v5-secret',
    themeConfigPath: path.join(sb.root, 'theme-config.json'),
    runtimeEndpointPath: path.join(sb.root, 'runtime-endpoint.json'),
    autoHealNativePatch: false,
  });
  try {
    const hz = await srv.inject({ url: '/healthz' });
    assert.equal(hz.statusCode, 200);
    assert.equal(hz.json().version, BRAND_META.version);

    const unauthPost = await srv.inject({
      method: 'POST',
      url: '/api/theme/config',
      body: JSON.stringify({ preset: 'cream-paper' }),
    });
    assert.equal(unauthPost.statusCode, 403);

    const noWp = await srv.inject({ url: '/api/wallpaper/file' });
    assert.equal(noWp.statusCode, 404);

    const setRes = await srv.inject({
      method: 'POST',
      url: '/api/theme/config',
      headers: { 'x-sidecar-token': 'test-v5-secret', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        preset: 'cream-paper',
        wallpaper: { mode: 'custom', filePath: sampleWp },
      }),
    });
    assert.equal(setRes.statusCode, 200);
    assert.equal(setRes.json().config.preset, 'cream-paper');

    // 验证 HTTP 206 Range 流式壁纸响应
    const wpRange = await srv.inject({
      url: '/api/wallpaper/file',
      headers: { Range: 'bytes=0-15' },
    });
    assert.equal(wpRange.statusCode, 206);
    assert.equal(wpRange.headers['content-type'], 'image/png');
    assert.match(wpRange.headers['content-range'], /^bytes 0-15\//);

    // 验证双向联动事件总线
    const evPost = await srv.inject({
      method: 'POST',
      url: '/api/theme/event',
      headers: { 'x-sidecar-token': 'test-v5-secret', 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'hive-poke-burst', role: 'claude', combo: 5, source: 'host' }),
    });
    assert.equal(evPost.statusCode, 200);
    const evGet = await srv.inject({ url: '/api/theme/event' });
    assert.equal(evGet.statusCode, 200);
    assert.equal(evGet.json().latest.type, 'hive-poke-burst');
    assert.equal(evGet.json().latest.role, 'claude');

    // 验证构建包包含主题工坊且宿主脚本包含 v7 光学高定皮肤、提问轮盘舞台、表情集成与内置汉化引擎
    const cdpScript = buildCdpOverlayScript('http://127.0.0.1:19876', '', { sideToken: 'tk' });
    assert.match(cdpScript, /gemineko-host-theme-v5/);
    assert.match(cdpScript, /__GEMINEKO_CDP_OVERLAY_V7__/);
    assert.match(cdpScript, /optical-neko/);
    assert.match(cdpScript, /--gk-optical-hairline/);
    assert.match(cdpScript, /gkAuroraHorizonBreath/);
    assert.match(cdpScript, /gkAuroraFlowDriftA/);
    assert.match(cdpScript, /gkPrismHairlineFlow/);
    assert.match(cdpScript, /app-icon-new-conversation-button/);
    assert.match(cdpScript, /home-greeting-mark/);
    assert.match(cdpScript, /gemineko-home-emblem/);
    assert.match(cdpScript, /gemineko-community-pack-style/);
    assert.match(cdpScript, /data-gk-pack/);
    assert.match(cdpScript, /gk-home-brand-foot/);
    assert.match(cdpScript, /AEmbers\/gemineko-hive/);
    assert.match(cdpScript, /#07080B/);
    assert.match(cdpScript, /#101225/);
    assert.match(cdpScript, /data-gk-font-scaled/);
    assert.match(cdpScript, /--gk-host-font-scale/);
    assert.match(cdpScript, /gk-he-gem/);
    assert.match(cdpScript, /gk-he-caustic/);
    assert.match(cdpScript, /gkGem3DFloat/);
    assert.match(cdpScript, /--gk-gem-ry/);
    assert.match(cdpScript, /home-star-gem-light\.png/);
    assert.match(cdpScript, /home-star-gem-dark\.png/);
    assert.match(cdpScript, /gkGemSheenSweep/);
    assert.match(cdpScript, /gkStarTwinkle/);
    assert.match(cdpScript, /0\.9\.19-plan-b-native-controls-v1/);
    assert.match(cdpScript, /gemineko-liquid-refraction-svg/);
    assert.match(cdpScript, /gemineko-light-crystal-canvas/);
    assert.match(cdpScript, /syncLightCrystalStyle/);
    assert.doesNotMatch(cdpScript, /液晶抽卡/, '右上角临时抽卡浮条必须已移除');
    assert.doesNotMatch(cdpScript, /gk-lg-btn/, '抽卡浮条样式与按钮代码必须已移除');
    assert.match(fs.readFileSync(path.join(REPO_ROOT, 'src/theme/theme-workshop.js'), 'utf8'), /data-ws-field="lightCrystalStyle"/, '精细工坊必须包含浅色晶面选择器');
    assert.match(cdpScript, /teardownLightCrystalCanvas/);
    for (const cardId of ['liquid', 'prism', 'depth']) {
      assert.match(cdpScript, new RegExp('"' + cardId + '":\\s*\\(function\\('));
    }
    assert.doesNotMatch(cdpScript, /data-card="pearl"/);
    for (const legacyId of ['caustics', 'lens', 'ripple']) {
      assert.doesNotMatch(cdpScript, new RegExp('"' + legacyId + '":\\s*\\(function\\('), 'v1 旧卡面不应残留');
    }
    assert.match(cdpScript, /z-index:\s*0;[\s\S]{0,120}pointer-events:\s*none;[\s\S]{0,60}mix-blend-mode:\s*normal/, '液晶 Canvas 必须垫底 z-index:0');
    assert.match(cdpScript, /data-gk-light-lab\] > body > #root/, '#root 必须抬升到 Canvas 之上');
    assert.match(cdpScript, /syncHomeBrandEmblem/);
    assert.match(cdpScript, /autoscroll-viewport/);
    assert.match(cdpScript, /--gk-rx/);
    assert.match(cdpScript, /gk-ask-thought-bubble/);
    assert.match(cdpScript, /gk-ask-ponder-img/);
    assert.match(cdpScript, /grid-template-columns:\s*108px minmax\(0,\s*1fr\)/);
    assert.match(cdpScript, /--gk-ask-rows/);
    assert.match(cdpScript, /ask-question-option/);
    assert.match(cdpScript, /ask-question-shortcut-badge/);
    assert.match(cdpScript, /ask-question-header-text/);
    assert.match(cdpScript, /-ponder\.png/);
    assert.match(cdpScript, /initHostMemeEngine/);
    assert.match(cdpScript, /--gk-catnest-pattern/);
    assert.match(cdpScript, /gemineko-conv-aurora/);
    assert.match(cdpScript, /gemineko-corner-watermark/);
    assert.match(cdpScript, /gemineko-home-stage/);
    assert.match(cdpScript, /gk-home-theme-btn/);
    assert.match(cdpScript, /document\.getElementById\('gemineko-home-stage'\)/);
    assert.match(cdpScript, /overview-panel/);
    assert.match(cdpScript, /title-menu-bar/);
    assert.match(cdpScript, /NEON · GEMINEKO/);
    assert.match(cdpScript, /CARBON · GRAPHENE/);
    assert.match(cdpScript, /initHostI18nEngine/);
    assert.match(cdpScript, /thinking-collapsible-trigger/);
    assert.match(cdpScript, /status-loading-spinner/);
    assert.match(cdpScript, /gkSpinnerOrbit/);
    assert.match(cdpScript, /gkSpinnerPawBounce/);
    assert.match(cdpScript, /--gk-spinner-role-svg/);
    assert.match(cdpScript, /animate-shimmer-text/);
    assert.match(cdpScript, /conversation-row-sidebar/);
    assert.match(cdpScript, /gkRunDotPulse/);
    assert.match(cdpScript, /\.gk-row-spinning:not\(\[data-selected="true"\]\)/);
    assert.match(cdpScript, /\[data-selected="true"\]\.gk-row-spinning::after/);
    assert.match(cdpScript, /html\[data-gk-theme\]\[data-gk-scheme="light"\] \[data-testid="project-header"\]::before/);
    assert.match(cdpScript, /data-gk-sb-top-btn/);
    assert.match(cdpScript, /data-gk-sb-nav-btn/);
    assert.match(cdpScript, /data-gk-sb-section-btn/);
    assert.match(cdpScript, /user-message-bubble/);
    assert.match(cdpScript, /surface-composer-card/);
    assert.match(cdpScript, /overlay-scrollbar-thumb/);
    assert.match(cdpScript, /捅了基米窝/);
    assert.doesNotMatch(cdpScript, /z-index:\s*99980;/);
    assert.match(cdpScript, /z-index:\s*25;/);
    assert.match(cdpScript, /hasBlockingNativeOverlay/);
    assert.match(cdpScript, /\[data-radix-popper-content-wrapper\]/);
    assert.match(cdpScript, /is-hidden \* \{\s*pointer-events:\s*none !important;/);

    // 验证 /api/memes/list 与 /api/memes/file/ 安全门禁（拦截目录穿越 ../）
    const memeList = await srv.inject({ url: '/api/memes/list' });
    assert.equal(memeList.statusCode, 200);
    const memeTraversal = await srv.inject({ url: '/api/memes/file/..%2F..%2Fpackage.json' });
    assert.ok([403, 404].includes(memeTraversal.statusCode));

    // 验证自定义角落水印流式安全门禁（未配置返回 404，配置后返回 200 PNG）
    const noWm = await srv.inject({ url: '/api/watermark/file' });
    assert.equal(noWm.statusCode, 404);
    const setWmRes = await srv.inject({
      method: 'POST',
      url: '/api/theme/config',
      headers: { 'x-sidecar-token': 'test-v5-secret', 'Content-Type': 'application/json' },
      body: JSON.stringify({ watermark: { enabled: true, role: 'custom', customFilePath: sampleWp, opacity: 0.16 } }),
    });
    assert.equal(setWmRes.statusCode, 200);
    assert.equal(setWmRes.json().config.watermark.role, 'custom');
    const wmFileRes = await srv.inject({ url: '/api/watermark/file' });
    assert.equal(wmFileRes.statusCode, 200);
    assert.equal(wmFileRes.headers['content-type'], 'image/png');

    // 验证 Dock 左右停靠与尺寸配置写入及读回闭环
    const setDockRes = await srv.inject({
      method: 'POST',
      url: '/api/theme/config',
      headers: { 'x-sidecar-token': 'test-v5-secret', 'Content-Type': 'application/json' },
      body: JSON.stringify({ dock: { side: 'right', catSize: 112, badgeScale: 130, sidecarAvatarSize: 72 } }),
    });
    assert.equal(setDockRes.statusCode, 200);
    assert.deepEqual(setDockRes.json().config.dock, {
      side: 'right',
      catSize: 112,
      badgeScale: 130,
      sidecarAvatarSize: 72,
      locked: false,
      position: null,
    });
    const getDockRes = await srv.inject({ url: '/api/theme/config' });
    assert.equal(getDockRes.statusCode, 200);
    assert.equal(getDockRes.headers['cache-control'], 'no-store');
    assert.deepEqual(getDockRes.json().config.dock, {
      side: 'right',
      catSize: 112,
      badgeScale: 130,
      sidecarAvatarSize: 72,
      locked: false,
      position: null,
    });

    // 验证宿主明暗上报路由 (/api/theme/host-scheme) 与 /api/theme/config hostScheme 返回闭环
    const setSchemeRes = await srv.inject({
      method: 'POST',
      url: '/api/theme/host-scheme',
      headers: { 'x-sidecar-token': 'test-v5-secret', 'Content-Type': 'application/json' },
      body: JSON.stringify({ scheme: 'light' }),
    });
    assert.equal(setSchemeRes.statusCode, 200);
    assert.equal(setSchemeRes.json().hostScheme, 'light');
    const getSchemeRes = await srv.inject({ url: '/api/theme/config' });
    assert.equal(getSchemeRes.statusCode, 200);
    assert.equal(getSchemeRes.json().hostScheme, 'light');

    const bundleRes = buildGeminekoBundle();
    assert.ok(bundleRes.bytes < 760_000, `主包体过大: ${bundleRes.bytes}`);
    const bundleContent = fs.readFileSync(bundleRes.outPath, 'utf8');
    assert.match(bundleContent, /createThemeWorkshopController/);
    assert.match(bundleContent, /主题商店|主题工坊/);
    assert.match(bundleContent, /syncSidecarHostTheme/);
    assert.match(bundleContent, /data-gn-scheme/);
    assert.match(bundleContent, /gn-store-preview/);
    assert.match(bundleContent, /gn-switch/);
    assert.match(bundleContent, /--gn-font-scale/);
    assert.match(bundleContent, /resolveHostNativeDark/);
    assert.doesNotMatch(bundleContent, /setAttrIfChanged\(root,\s*'data-theme',\s*scheme\)/);
    assert.match(bundleContent, /sidecarFontSize/);
    assert.match(bundleContent, /hostFontScale/);
    assert.match(bundleContent, /gemineko_typography_v1/);
    assert.match(bundleContent, /gn-font-val/);
    assert.match(bundleContent, /data-ws-sprite-q/);
    assert.match(bundleContent, /data-ws-dock-side/);
    assert.match(bundleContent, /data-ws-dock-range/);
    assert.match(bundleContent, /syncExternalConfig/);
    assert.match(bundleContent, /--gn-avatar-size/);
    assert.match(cdpScript, /--gk-dock-cat-size/);
    assert.match(cdpScript, /--gk-dock-badge-scale/);
    assert.match(cdpScript, /data-act="open-widgets"/);
    assert.match(bundleContent, /data-ws-widget-controls="1"/);
    assert.match(bundleContent, /data-ws-spinner="role-motif"/);
    assert.match(cdpScript, /is-right/);
    const hostInjectorTxt = fs.readFileSync(path.join(REPO_ROOT, 'src/cdp/host-injector.mjs'), 'utf8');
    const checklistBlock = hostInjectorTxt.match(/function isInsideChecklistOrCard[\s\S]{0,650}/)?.[0] || '';
    assert.doesNotMatch(checklistBlock.split('return false;')[0], /tool-group-collapsible/, 'isInsideChecklistOrCard 不应一刀切排除活跃工具组折叠按钮');
    assert.match(hostInjectorTxt, /collapsibleBtn\s*=\s*sig\.closest\(['"]\[data-testid="tool-group-collapsible"\],\s*\[data-testid="thinking-collapsible-trigger"\]['"]\)/, 'syncActiveStatusSprite 应优先识别收起态工具/思考折叠触发行');
    assert.match(hostInjectorTxt, /input-cancel-button/, '应检测宿主实时生成停止按钮 input-cancel-button');
    assert.doesNotMatch(hostInjectorTxt, /\(maxY - r\.bottom\)\s*>\s*220/, '不应使用 >220px 硬阈值误杀上方折叠行');
    assert.match(hostInjectorTxt, /collapsibles\s*=\s*scope\.querySelectorAll/, '第2层应直查活跃折叠触发器');
    assert.match(bundleContent, /msgAvs\s*=\s*document\.querySelectorAll\(['"]\.msg-av\.bee['"]\)/, 'enhanceDomSprites 应兜底接管原生预渲染的 .msg-av.bee');
    assert.match(bundleContent, /gn-msg-avatar/, '消息板头像应补齐 gn-msg-avatar 类');
    assert.match(bundleContent, /\.gn-live-sub[\s\S]{0,160}--gn-font-scale/);
    assert.match(bundleContent, /image-rendering:\s*auto\s*!important/);
    assert.match(bundleContent, /\.msg-av\.bee\s*\{[\s\S]{0,180}--gn-font-scale/);
    for (const relSrc of ['src/cdp/host-injector.mjs', 'src/cdp/host-meme-runtime.mjs']) {
      const srcTxt = fs.readFileSync(path.join(REPO_ROOT, relSrc), 'utf8');
      assert.match(srcTxt, /var\(--gk-host-font-scale,\s*1\)/, `${relSrc} 应接入 --gk-host-font-scale 动态缩放`);
    }
    const themeRuntimeTxt = buildHostThemeRuntimeSnippet();
    assert.match(themeRuntimeTxt, /var\(--gk-host-font-scale,\s*1\)/, 'host-theme-runtime 应接入 --gk-host-font-scale 动态缩放');
    assert.match(themeRuntimeTxt, /--gk-tail-x/, '气泡应支持动态指向尾巴 --gk-tail-x');
    assert.match(themeRuntimeTxt, /function onDockPoke\(role,\s*clientX,\s*clientY,\s*anchorEl\s*=\s*null\)/);
    assert.match(themeRuntimeTxt, /elapsed\s*>=\s*4000/, '自动收工贴纸阈值应降至 4000ms');
    const rulesTxt = fs.readFileSync(path.join(REPO_ROOT, 'rules/AGENTS.md'), 'utf8');
    assert.match(rulesTxt, /默认主动/, 'rules/AGENTS.md 应包含积极发表情规范');
    assert.match(bundleContent, /gemineko-sidecar-shell/);
    assert.match(bundleContent, /guardLoadingSkeleton/);
    assert.match(bundleContent, /offsetWidth/);

    // Bug #1 回归验证：缺失动作精灵不返回 404，安全回退 <role>-thinking.png
    const fallbackSprite = await srv.inject({ url: '/gemineko-sprites/gpt-unknown.png' });
    assert.equal(fallbackSprite.statusCode, 200);
    assert.equal(fallbackSprite.headers['content-type'], 'image/png');
    assert.equal(fallbackSprite.headers['x-gemineko-fallback'], '1');

    // Bug #2 回归验证：显式指定未开启 Swarm 的对话 ID 时按会话隔离，严禁跨会话串台展示历史 Swarm
    const fallbackConv = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee';
    const fbSwarmRes = await srv.inject({ url: `/api/swarm?conversationId=${fallbackConv}` });
    assert.equal(fbSwarmRes.statusCode, 200);
    assert.equal(fbSwarmRes.json().conversationId, fallbackConv);
    assert.equal(fbSwarmRes.json().swarm, null);
    // 未指定 conversationId 时仍可发现最近活跃的历史 Swarm
    const anySwarmRes = await srv.inject({ url: '/api/swarm' });
    assert.equal(anySwarmRes.statusCode, 200);
    assert.equal(anySwarmRes.json().swarm, sb.convId);
  } finally {
    await srv.close();
    fs.rmSync(sb.root, { recursive: true, force: true });
  }
});


test('开放主题引擎安全门禁：CSS 注入拦截、GitHub Raw URL 规范化与社区商店全闭环', async () => {
  const dirty = sanitizeThemePack({
    schemaVersion: 1,
    id: 'bad-xss-pack',
    name: '恶意注入测试包',
    tokens: {
      '--valid-token': '#ff66aa',
      '--bad;color': 'red',
      '--js-val': 'javascript:alert(1)',
    },
    customCss: [
      '@import url("https://evil.com/x.css");',
      'body { background: url("http://evil.com/bg.png"); color: expression(alert(1)); }',
      '[data-has-browser-hole="true"] { background: #000 !important; }',
      'html[data-gk-pack="bad-xss-pack"] .surface-composer-card { border-radius: 16px; }',
      '</style><script>alert(1)</script>',
    ].join('\n'),
  });

  assert.equal(dirty.ok, true);
  assert.equal(dirty.pack.tokens['--valid-token'], '#ff66aa');
  assert.equal(dirty.pack.tokens['--bad;color'], undefined);
  assert.equal(dirty.pack.tokens['--js-val'], undefined);
  assert.ok(!/@import/i.test(dirty.pack.customCss));
  assert.ok(!/expression\s*\(/i.test(dirty.pack.customCss));
  assert.ok(!/<\/style/i.test(dirty.pack.customCss));
  assert.ok(!/data-has-browser-hole/i.test(dirty.pack.customCss));
  assert.ok((dirty.warnings || []).length >= 4);

  const reserved = sanitizeThemePack({ schemaVersion: 1, id: 'official-gemineko', name: '伪装官方包' });
  assert.equal(reserved.ok, false);

  assert.equal(normalizeRemoteThemeUrl('http://raw.githubusercontent.com/a/b/main/x.json').ok, false);
  assert.equal(normalizeRemoteThemeUrl('https://127.0.0.1/theme.json').ok, false);
  assert.equal(normalizeRemoteThemeUrl('https://evil.com/theme.json').ok, false);
  const blobNorm = normalizeRemoteThemeUrl('https://github.com/AEmbers/gemineko-hive/blob/main/themes/registry.json');
  assert.equal(blobNorm.ok, true);
  assert.equal(blobNorm.url, 'https://raw.githubusercontent.com/AEmbers/gemineko-hive/main/themes/registry.json');

  const tmpPacksDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gemineko-packs-'));
  try {
    const mgr = createThemePackManager({ packsDir: tmpPacksDir, disableNetwork: true });
    const reg = await mgr.getCommunityRegistry();
    assert.equal(reg.ok, true);
    assert.ok(reg.registry.some((t) => t.id === 'official-gemineko' && t.official));
    assert.ok(reg.registry.some((t) => t.id === 'official-carbon-obsidian' && t.official));
    assert.ok(reg.registry.some((t) => t.id === 'kyoto-sakura-glass'));

    const inst = mgr.installPack({
      schemaVersion: 1,
      id: 'moonlight-cat',
      name: '月光猫窝',
      author: { name: 'Tester', url: 'https://github.com/AEmbers' },
      accent: { primary: '#38BDF8', accent2: '#A855F7' },
    });
    assert.equal(inst.ok, true);
    assert.equal(mgr.listInstalled().length, 1);

    const exported = mgr.exportThemePack({ preset: 'nebula-day', accentMode: 'neon' }, { id: 'exported-cat', name: '导出测试', authorName: 'AEmbers' });
    assert.equal(exported.ok, true);
    assert.equal(exported.pack.engine, BRAND_META.engineName);
    assert.ok(exported.pack.copyright.includes('AEmbers'));
    assert.ok(exported.submitUrl.includes('theme-submission'));
    assert.ok(exported.shareCode.startsWith('GHIVE1:'));
    assert.ok(exported.shareText.includes(exported.shareCode));

    // 皮肤口令码往返校验（含从中文安利文案中自动提取口令）
    const decodedFromText = decodeThemeShareCode(exported.shareText);
    assert.equal(decodedFromText.ok, true);
    assert.equal(decodedFromText.pack.id, 'exported-cat');
    assert.equal(decodedFromText.pack.name, '导出测试');
    assert.equal(decodedFromText.pack.accent.primary, exported.pack.accent.primary);

    // 恶意与损坏口令防护
    assert.equal(decodeThemeShareCode('随便写点不包含口令的文本').ok, false);
    assert.equal(decodeThemeShareCode('GHIVE1:not_valid_compressed_payload_123456').ok, false);
    const dirtyShare = encodeThemeShareCode({
      schemaVersion: 1,
      id: 'share-xss-test',
      name: '口令消毒测试',
      customCss: '@import url("https://evil.com/a.css"); body { color: pink; }',
    });
    assert.equal(dirtyShare.ok, true);
    const decodedClean = decodeThemeShareCode(`安利一波：\n${dirtyShare.shareCode}\n快来试`);
    assert.equal(decodedClean.ok, true);
    assert.ok(!/@import/i.test(decodedClean.pack.customCss));

    assert.equal(mgr.uninstallPack('official-gemineko').ok, false);
    assert.equal(mgr.uninstallPack('moonlight-cat').ok, true);
    assert.equal(mgr.listInstalled().length, 0);
  } finally {
    fs.rmSync(tmpPacksDir, { recursive: true, force: true });
  }
});

test('Sidecar 社区商店接口、GitHub Star 与版本更新推送缓存闭环', async () => {
  assert.equal(compareSemver('0.8.0', '0.7.0'), 1);
  assert.equal(compareSemver('v0.7.0', '0.7.0'), 0);
  assert.equal(compareSemver('0.6.6', '0.7.0'), -1);

  const sb = createFakeSwarmSandbox();
  const cfgPath = path.join(sb.root, 'theme-config.json');
  const packsDir = path.join(sb.root, 'installed-themes');
  const cachePath = path.join(sb.root, 'github-cache.json');
  let fetchCount = 0;
  const mockFetch = async (url) => {
    fetchCount += 1;
    if (String(url).includes('/releases/latest')) {
      return {
        ok: true,
        status: 200,
        json: async () => ({ tag_name: 'v99.0.0', body: 'Open Theme Store 99.0.0', html_url: 'https://github.com/AEmbers/gemineko-hive/releases/tag/v99.0.0' }),
      };
    }
    if (String(url).includes('/repos/AEmbers/gemineko-hive')) {
      return {
        ok: true,
        status: 200,
        json: async () => ({ stargazers_count: 88, forks_count: 9 }),
      };
    }
    return { ok: false, status: 404, text: async () => '', json: async () => ({}) };
  };

  const srv = await createHiveSidecarServer({
    port: 0,
    appDataDirs: [sb.appDataDir],
    swarmDir: sb.swarmDir,
    bundlePath: path.join(REPO_ROOT, 'dist', 'gemineko-hive.js'),
    spritesSourceDir: path.join(REPO_ROOT, 'assets', 'sprites'),
    logoPngPath: path.join(REPO_ROOT, 'assets', 'logo.png'),
    themeConfigPath: cfgPath,
    runtimeEndpointPath: path.join(sb.root, 'runtime-endpoint.json'),
    autoHealNativePatch: false,
    themePacksDir: packsDir,
    githubCachePath: cachePath,
    fetchImpl: mockFetch,
    sideToken: 'test-store-secret',
    enableCdp: false,
  });

  try {
    const gh1 = await srv.inject({ url: '/api/github/status' });
    assert.equal(gh1.statusCode, 200);
    assert.equal(gh1.json().stars, 88);
    assert.equal(gh1.json().latestVersion, '99.0.0');
    assert.equal(gh1.json().hasUpdate, true);
    assert.equal(gh1.json().source, 'github-live');
    const callsAfterFirst = fetchCount;

    const gh2 = await srv.inject({ url: '/api/github/status' });
    assert.equal(gh2.statusCode, 200);
    assert.equal(gh2.json().source, 'cache');
    assert.equal(fetchCount, callsAfterFirst);

    const regRes = await srv.inject({ url: '/api/store/registry' });
    assert.equal(regRes.statusCode, 200);
    assert.equal(regRes.json().officialId, 'official-gemineko');
    assert.ok(regRes.json().registry.some((t) => t.id === 'kyoto-sakura-glass'));

    const actRes = await srv.inject({
      method: 'POST',
      url: '/api/store/activate',
      headers: { 'x-sidecar-token': 'test-store-secret', 'Content-Type': 'application/json' },
      body: JSON.stringify({ packId: 'kyoto-sakura-glass' }),
    });
    assert.equal(actRes.statusCode, 200);
    assert.equal(actRes.json().config.activeThemePackId, 'kyoto-sakura-glass');
    assert.equal(actRes.json().config.activeThemePack.id, 'kyoto-sakura-glass');

    const savedOnDisk = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
    assert.equal(savedOnDisk.activeThemePackId, 'kyoto-sakura-glass');
    assert.equal(savedOnDisk.activeThemePack, undefined);

    const expRes = await srv.inject({
      method: 'POST',
      url: '/api/store/export',
      headers: { 'x-sidecar-token': 'test-store-secret', 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: '草莓奶霜玻璃', authorName: '小花猫' }),
    });
    assert.equal(expRes.statusCode, 200);
    assert.match(expRes.json().pack.id, /^my-gemineko-theme-[a-z0-9]+$/);
    assert.equal(expRes.json().pack.name, '草莓奶霜玻璃');
    assert.ok(expRes.json().shareCode.startsWith('GHIVE1:'));
    assert.ok(expRes.json().shareText.includes(expRes.json().shareCode));

    const instCodeRes = await srv.inject({
      method: 'POST',
      url: '/api/store/install',
      headers: { 'x-sidecar-token': 'test-store-secret', 'Content-Type': 'application/json' },
      body: JSON.stringify({ shareCode: expRes.json().shareText, activate: true }),
    });
    assert.equal(instCodeRes.statusCode, 200);
    assert.equal(instCodeRes.json().pack.id, expRes.json().pack.id);
    assert.equal(instCodeRes.json().config.activeThemePackId, expRes.json().pack.id);

    const badExt = await srv.inject({
      method: 'POST',
      url: '/api/open-external',
      headers: { 'x-sidecar-token': 'test-store-secret', 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: 'file:///C:/Windows/System32/calc.exe' }),
    });
    assert.equal(badExt.statusCode, 400);

    const offlinePulse = createGithubPulseService({ cachePath: path.join(sb.root, 'missing-cache.json'), disableNetwork: true });
    const offStatus = await offlinePulse.getStatus();
    assert.equal(offStatus.ok, true);
    assert.equal(offStatus.source, 'offline-fallback');
  } finally {
    await srv.close();
    fs.rmSync(sb.root, { recursive: true, force: true });
  }
});


test('12 枚公开彩蛋 + 零剧透隐藏彩蛋、语音静态路由、解锁接口与公开文档无剧透回归', async () => {
  assert.equal(PUBLIC_EASTER_EGG_CATALOG.length, 12);
  assert.equal(PUBLIC_EASTER_EGG_IDS.size, 12);
  assert.equal(EASTER_EGG_CATALOG.length, 13);
  assert.equal(ALLOWED_EASTER_EGG_IDS.size, 13);
  assert.equal(CRYSTAL_STORY_CHAPTERS.length, 5);
  assert.equal(CRYSTAL_STORY_CURRENT_CHAPTER, 1);
  assert.ok(ALLOWED_EASTER_EGG_IDS.has('emblem-crystal-rescue'), '隐藏彩蛋仍应保留持久化 ID');
  assert.ok(!PUBLIC_EASTER_EGG_IDS.has('emblem-crystal-rescue'), '隐藏彩蛋绝不应出现在公开目录与计数中');
  assert.ok(!ALLOWED_EASTER_EGG_IDS.has('emblem-greenbean'), '旧 emblem-greenbean 应已从目录撤下');

  for (const fname of ['egg-spinosaurus-hiss.png', 'egg-maodie-boss.png', 'egg-greenbean-soy.png']) {
    const abs = path.join(REPO_ROOT, 'assets', 'sprites', fname);
    assert.ok(fs.existsSync(abs), `缺少专属彩蛋贴图 ${fname}`);
    assert.ok(fs.statSync(abs).size > 10_000, `贴图 ${fname} 过小`);
  }

  for (const af of [
    'crystal-rattle.mp3',
    'crystal-ch1-help.mp3',
    'crystal-ch1-sleep-pout.mp3',
    'egg-spinosaurus-hiss.mp3',
    'egg-maodie-boss.mp3',
    'egg-mambo-choir.mp3',
    'egg-liquid-cat.mp3',
    'egg-claw-lottery.mp3',
    'egg-chubby-pop.mp3',
    'egg-dried-fish.mp3',
  ]) {
    const absA = path.join(REPO_ROOT, 'assets', 'audio', af);
    assert.ok(fs.existsSync(absA), `缺少彩蛋语音/音效 ${af}`);
    assert.ok(fs.statSync(absA).size > 2_000, `音频 ${af} 过小`);
  }

  const sanitized = sanitizeHostThemeConfig({
    easterEggs: {
      soundEnabled: false,
      unlocked: ['dock-spinosaurus', 'dock-spinosaurus', 'invalid-egg-id', 'watermark-maodie'],
    },
  });
  assert.equal(sanitized.easterEggs.soundEnabled, false);
  assert.deepEqual(sanitized.easterEggs.unlocked, ['dock-spinosaurus', 'watermark-maodie']);

  const cdpScript = buildCdpOverlayScript('http://127.0.0.1:19876', 'data:image/png;base64,AA==', {
    sideToken: 'test-token',
    themeConfig: DEFAULT_HOST_THEME_CONFIG,
  });
  assert.match(cdpScript, /initHostEasterEggs/);
  for (const egg of EASTER_EGG_CATALOG.filter((e) => e.scope === 'host')) {
    assert.ok(cdpScript.includes(egg.id), `CDP 脚本缺少主窗口彩蛋 ${egg.id}`);
  }

  const bundleRes = buildGeminekoBundle();
  assert.ok(bundleRes.bytes < 760_000, `主包体超出上限: ${bundleRes.bytes}`);
  const bundleContent = fs.readFileSync(bundleRes.outPath, 'utf8');
  assert.match(bundleContent, /sidecar-zoomies/);
  assert.match(bundleContent, /sidecar-dried-fish/);
  assert.match(bundleContent, /workshop-alchemy/);
  assert.match(bundleContent, /哈基米彩蛋图鉴/);

  const sb = createFakeSwarmSandbox();
  const cfgPath = path.join(sb.root, 'theme-config.json');
  const srv = await createHiveSidecarServer({
    port: 0,
    appDataDirs: [sb.appDataDir],
    swarmDir: sb.swarmDir,
    bundlePath: path.join(REPO_ROOT, 'dist', 'gemineko-hive.js'),
    spritesSourceDir: path.join(REPO_ROOT, 'assets', 'sprites'),
    logoPngPath: path.join(REPO_ROOT, 'assets', 'logo.png'),
    themeConfigPath: cfgPath,
    runtimeEndpointPath: path.join(sb.root, 'runtime-endpoint.json'),
    autoHealNativePatch: false,
    themePacksDir: path.join(sb.root, 'packs'),
    githubCachePath: path.join(sb.root, 'gh-cache.json'),
    sideToken: 'test-egg-secret',
    enableCdp: false,
  });

  try {
    const eggImg = await srv.inject({ url: '/gemineko-sprites/egg-maodie-boss.png?v=0.8.1' });
    assert.equal(eggImg.statusCode, 200);
    assert.equal(eggImg.headers['content-type'], 'image/png');
    assert.equal(eggImg.headers['x-gemineko-sprite-cache'], 'static-egg');
    assert.doesNotMatch(cdpScript, /gk-egg-spino-pop/, 'Dock 脊背龙彩蛋应使用原位立绘变身而非额外弹窗叠罗汉');
    assert.match(cdpScript, /restoreDockSpinosaurus/, '应具备 3.6s 还原与 unmount 原位还原函数');
    assert.match(cdpScript, /onHomeEmblemTap/, '应注入首页水晶 10 连击触发入口');
    assert.match(cdpScript, /主人，喵喵在睡觉呀/, '应包含第 1 章水晶梦呓台词');
    assert.match(cdpScript, /gk-liquid-ripple-wave/, '应包含首页星钻全屏液态光学水面波纹特效');
    assert.match(cdpScript, /gkEggStyleVer/, '应校验彩蛋样式版本以防止热更新后保留旧版 CSS');
    assert.match(cdpScript, /getElementById\(STYLE_ID\)\?\.remove\(\)/, 'unmount 应清除旧版彩蛋样式标签');

    const audioOk = await srv.inject({ url: '/gemineko-audio/crystal-ch1-help.mp3?v=1.0.3-sleep' });
    assert.equal(audioOk.statusCode, 200);
    assert.equal(audioOk.headers['content-type'], 'audio/mpeg');
    const audioPoutOk = await srv.inject({ url: '/gemineko-audio/crystal-ch1-sleep-pout.mp3?v=1.0.3-sleep' });
    assert.equal(audioPoutOk.statusCode, 200);
    assert.equal(audioPoutOk.headers['content-type'], 'audio/mpeg');
    assert.match(cdpScript, /crystal-ch1-sleep-pout\.mp3/, '应包含第 1 章水晶梦呓双语音随机池');
    const audioRattle = await srv.inject({ url: '/gemineko-audio/crystal-rattle.mp3' });
    assert.equal(audioRattle.statusCode, 200);
    const audioBad = await srv.inject({ url: '/gemineko-audio/../../package.json' });
    assert.equal(audioBad.statusCode, 404);
    const audioInvalidExt = await srv.inject({ url: '/gemineko-audio/..%2Fpackage.json' });
    assert.equal(audioInvalidExt.statusCode, 400);

    const cfgRes = await srv.inject({ url: '/api/theme/config' });
    assert.equal(cfgRes.statusCode, 200);
    assert.equal(cfgRes.json().eggCatalog.length, 12, '未解锁前不应暴露隐藏彩蛋');
    assert.ok(!cfgRes.json().eggCatalog.some((e) => e.id === 'emblem-crystal-rescue'));
    assert.equal(cfgRes.json().crystalStory, undefined, '不应向前端暴露任何跨版本章节剧透字段');

    const badUnlock = await srv.inject({
      method: 'POST',
      url: '/api/theme/egg/unlock',
      headers: { 'x-sidecar-token': 'test-egg-secret', 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: 'non-existent' }),
    });
    assert.equal(badUnlock.statusCode, 400);

    const u1 = await srv.inject({
      method: 'POST',
      url: '/api/theme/egg/unlock',
      headers: { 'x-sidecar-token': 'test-egg-secret', 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: 'dock-spinosaurus' }),
    });
    assert.equal(u1.statusCode, 200);
    assert.equal(u1.json().newlyUnlocked, true);
    assert.equal(u1.json().completedAll, false);
    assert.deepEqual(u1.json().unlocked, ['dock-spinosaurus']);

    const uDup = await srv.inject({
      method: 'POST',
      url: '/api/theme/egg/unlock',
      headers: { 'x-sidecar-token': 'test-egg-secret', 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: 'dock-spinosaurus' }),
    });
    assert.equal(uDup.statusCode, 200);
    assert.equal(uDup.json().newlyUnlocked, false);

    // 集齐 12 枚公开彩蛋即触发 completedAll，绝不要求先发现隐藏彩蛋
    let lastRes = null;
    for (const egg of PUBLIC_EASTER_EGG_CATALOG) {
      lastRes = await srv.inject({
        method: 'POST',
        url: '/api/theme/egg/unlock',
        headers: { 'x-sidecar-token': 'test-egg-secret', 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: egg.id }),
      });
    }
    assert.equal(lastRes.json().completedAll, true);
    assert.equal(lastRes.json().unlocked.length, 12);
    assert.equal(lastRes.json().total, 12);

    // 触发隐藏彩蛋后可持久化并在图鉴里低调呈现，但不附带章节或预告字段
    const secretUnlock = await srv.inject({
      method: 'POST',
      url: '/api/theme/egg/unlock',
      headers: { 'x-sidecar-token': 'test-egg-secret', 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: 'emblem-crystal-rescue' }),
    });
    assert.equal(secretUnlock.statusCode, 200);
    const cfgAfterSecret = await srv.inject({ url: '/api/theme/config' });
    const secretItem = cfgAfterSecret.json().eggCatalog.find((e) => e.id === 'emblem-crystal-rescue');
    assert.ok(secretItem, '已发现后应在本人图鉴中保留重温入口');
    assert.equal(secretItem.isStory, undefined);
    assert.equal(secretItem.storyChapter, undefined);

    // 防剧透回归校验：首页星钻悬停与全部公开文档不得泄露隐藏彩蛋线索
    const hostThemeDir = path.join(REPO_ROOT, 'src', 'cdp', 'theme');
    const hostThemeSources = [
      fs.readFileSync(path.join(REPO_ROOT, 'src', 'cdp', 'host-theme-runtime.mjs'), 'utf8'),
      ...fs.readdirSync(hostThemeDir).filter((f) => f.endsWith('.mjs')).map((f) => fs.readFileSync(path.join(hostThemeDir, f), 'utf8')),
      buildHostThemeRuntimeSnippet(),
    ];
    for (const srcChunk of hostThemeSources) {
      assert.doesNotMatch(srcChunk, /沉睡着哈基米|试着连续敲击/);
    }
    const spoilerRe = /晶中|拯救物语|救救我|沉睡水晶|连点\s*10|10\s*连击|crystal-rattle|crystal-ch1|CRYSTAL_STORY|初绽裂纹|掌心星光|棱镜共鸣|破壳新生/;
    for (const docRel of ['README.md', 'CHANGELOG.md', 'docs/SPEC.md', 'skills/gemineko-hive/SKILL.md']) {
      const docTxt = fs.readFileSync(path.join(REPO_ROOT, docRel), 'utf8');
      assert.doesNotMatch(docTxt, spoilerRe, `${docRel} 不得出现隐藏彩蛋剧透描述`);
    }

    const resetRes = await srv.inject({
      method: 'POST',
      url: '/api/theme/egg/reset',
      headers: { 'x-sidecar-token': 'test-egg-secret', 'Content-Type': 'application/json' },
      body: '{}',
    });
    assert.equal(resetRes.statusCode, 200);
    assert.deepEqual(resetRes.json().config.easterEggs.unlocked, []);
  } finally {
    await srv.close();
    fs.rmSync(sb.root, { recursive: true, force: true });
  }
});


test('host-i18n-runtime 防抖不饥饿、React 复用节点重译与属性/剪枝隔离回归验证', async () => {
  const snippet = buildHostI18nRuntimeSnippet();

  class MockText {
    constructor(val = '') {
      this.nodeType = 3;
      this.nodeValue = String(val);
      this.parentNode = null;
      this.parentElement = null;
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
      this.isConnected = false;
      this.shadowRoot = null;
    }

    _setConnected(flag) {
      this.isConnected = flag;
      for (const ch of this.children) {
        if (ch.nodeType === 1) ch._setConnected(flag);
        else ch.isConnected = flag;
      }
      if (this.shadowRoot) this.shadowRoot._setConnected(flag);
    }

    appendChild(child) {
      if (child.parentNode) {
        const idx = child.parentNode.children.indexOf(child);
        if (idx >= 0) child.parentNode.children.splice(idx, 1);
      }
      child.parentNode = this;
      child.parentElement = this.nodeType === 1 ? this : null;
      if (child._setConnected) child._setConnected(this.isConnected);
      else child.isConnected = this.isConnected;
      this.children.push(child);
      return child;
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

  const rootDoc = new MockElement('HTML');
  rootDoc.isConnected = true;
  const body = new MockElement('BODY');
  rootDoc.appendChild(body);

  const listeners = new Map();
  const mockWin = {
    addEventListener(evt, fn) {
      if (!listeners.has(evt)) listeners.set(evt, new Set());
      listeners.get(evt).add(fn);
    },
    removeEventListener(evt, fn) {
      listeners.get(evt)?.delete(fn);
    },
  };

  let activeObserver = null;
  class MockMutationObserver {
    constructor(cb) {
      this.cb = cb;
      this.connected = false;
      this.queue = [];
    }

    observe() {
      this.connected = true;
      activeObserver = this;
    }

    disconnect() {
      this.connected = false;
      if (activeObserver === this) activeObserver = null;
    }

    takeRecords() {
      const out = this.queue.splice(0, this.queue.length);
      return out;
    }

    triggerMutations(records) {
      if (this.connected) this.cb(records);
    }
  }

  const docListeners = new Map();
  const mockDoc = {
    documentElement: rootDoc,
    body,
    hidden: false,
    addEventListener(evt, fn) {
      if (!docListeners.has(evt)) docListeners.set(evt, new Set());
      docListeners.get(evt).add(fn);
    },
    removeEventListener(evt, fn) {
      docListeners.get(evt)?.delete(fn);
    },
    createTreeWalker(rootEl, _whatToShow, filter) {
      const accepted = [];
      const visit = (node) => {
        for (const ch of node.children) {
          const decision = filter && typeof filter.acceptNode === 'function' ? filter.acceptNode(ch) : 1;
          if (decision === 2) continue; // FILTER_REJECT: 剪枝跳过整棵子树
          if (decision === 1) accepted.push(ch); // FILTER_ACCEPT
          if (ch.nodeType === 1) visit(ch);
        }
      };
      if (rootEl && rootEl.children) visit(rootEl);
      let idx = -1;
      return {
        nextNode() {
          idx += 1;
          return idx < accepted.length ? accepted[idx] : null;
        },
      };
    },
  };

  const factory = new Function(
    'window',
    'document',
    'navigator',
    'NodeFilter',
    'MutationObserver',
    `${snippet}\nreturn initHostI18nEngine;`,
  );
  const initEngine = factory(
    mockWin,
    mockDoc,
    { language: 'zh-CN', languages: ['zh-CN'] },
    { SHOW_ELEMENT: 1, SHOW_TEXT: 4, FILTER_ACCEPT: 1, FILTER_REJECT: 2, FILTER_SKIP: 3 },
    MockMutationObserver,
  );

  // 预设隔离容器与可编辑占位符
  const composerEl = new MockElement('DIV', {
    contenteditable: 'true',
    'data-placeholder': 'Ask anything, @ to mention, / for actions',
  });
  const userDraft = new MockText('Settings');
  composerEl.appendChild(userDraft);
  body.appendChild(composerEl);

  const plannerEl = new MockElement('DIV', { 'data-testid': 'planner-response-text' });
  const plannerTxt = new MockText('Settings');
  plannerEl.appendChild(plannerTxt);
  body.appendChild(plannerEl);

  const reusedWrapper = new MockElement('SPAN');
  const reusedTxt = new MockText('');
  reusedWrapper.appendChild(reusedTxt);
  body.appendChild(reusedWrapper);

  const engine = initEngine({ enabled: true, i18n: { mode: 'neko-zh', autoChineseStyle: 'neko-zh' } });

  // 3. 验证 contenteditable 属性翻译且内部用户输入不误翻 + planner 正文隔离
  assert.equal(composerEl.getAttribute('data-placeholder'), '问点啥都行喵~ @ 提及文件，/ 召唤指令 ✦');
  assert.equal(userDraft.nodeValue, 'Settings');
  assert.equal(plannerTxt.nodeValue, 'Settings');

  // 2. 验证 React 复用 Text 节点从 "" -> "Turbo" -> "Ask every time"，再切 off 恢复为最后真实原值
  reusedTxt.nodeValue = 'Turbo';
  activeObserver.triggerMutations([{ type: 'characterData', target: reusedTxt }]);
  await new Promise((r) => setTimeout(r, 95));
  assert.equal(reusedTxt.nodeValue, '涡轮飙车喵');

  reusedTxt.nodeValue = 'Ask every time';
  activeObserver.triggerMutations([{ type: 'characterData', target: reusedTxt }]);
  await new Promise((r) => setTimeout(r, 95));
  assert.equal(reusedTxt.nodeValue, '每次询问');

  engine.applyConfig({ enabled: true, i18n: { mode: 'off' } });
  assert.equal(reusedTxt.nodeValue, 'Ask every time');

  // 切回 neko-zh 继续验证高频 DOM 轰炸不饥饿
  engine.applyConfig({ enabled: true, i18n: { mode: 'neko-zh' } });
  const dialog = new MockElement('DIV', { role: 'dialog' });
  const settingTitle = new MockText('Interface Layout');
  dialog.appendChild(settingTitle);
  body.appendChild(dialog);
  activeObserver.triggerMutations([{ type: 'childList', addedNodes: [dialog] }]);

  // 1. 每 20ms 连续触发无关变更长达 160ms，验证固定节流窗口在 120ms 内完成 Settings 弹窗翻译（不饥饿）
  const noiseEl = new MockElement('SPAN');
  const noiseTxt = new MockText('0');
  noiseEl.appendChild(noiseTxt);
  body.appendChild(noiseEl);
  const spamTimer = setInterval(() => {
    noiseTxt.nodeValue = String(Number(noiseTxt.nodeValue) + 1);
    activeObserver?.triggerMutations([{ type: 'characterData', target: noiseTxt }]);
  }, 20);
  await new Promise((r) => setTimeout(r, 120));
  clearInterval(spamTimer);

  assert.equal(settingTitle.nodeValue, '界面布局');

  // 4. unmount() 断开观察器与监听
  engine.unmount();
  assert.equal(activeObserver, null);
  assert.equal(mockWin.__GEMINEKO_I18N_API__, null);
});

/**
 * 构造轻量标准 Electron ASAR 测试归档（含主入口、第三方汉化/表情包标记与额外打包文件）。
 */
function createTestAsarArchive(asarPath, filesMap) {
  const entries = Object.entries(filesMap).map(([rel, content]) => ({
    path: rel.replace(/\\/g, '/'),
    buf: Buffer.isBuffer(content) ? content : Buffer.from(String(content), 'utf8'),
  }));
  const header = { files: {} };
  let offset = 0n;
  for (const item of entries) {
    const parts = item.path.split('/');
    let dir = header.files;
    for (let i = 0; i < parts.length - 1; i++) {
      if (!dir[parts[i]]) dir[parts[i]] = { files: {} };
      dir = dir[parts[i]].files;
    }
    dir[parts[parts.length - 1]] = { size: item.buf.length, offset: offset.toString() };
    offset += BigInt(item.buf.length);
  }
  const headerBuf = AsarArchive.createHeaderBuffer(JSON.stringify(header));
  const out = Buffer.concat([headerBuf, ...entries.map((e) => e.buf)]);
  fs.mkdirSync(path.dirname(asarPath), { recursive: true });
  fs.writeFileSync(asarPath, out);
}

test('极薄 app.asar 主进程引导引擎（v0.8.3）：增量注入 dist/main.js、vm 校验、幂等与第三方共存剥离', () => {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'gemineko-host-asar-'));
  const resourcesDir = path.join(tmpRoot, 'resources');
  const asarPath = path.join(resourcesDir, 'app.asar');
  const bakPath = path.join(resourcesDir, 'app.asar.bak');

  const loaderCode = buildMainHostLoaderBlock();
  assert.doesNotThrow(() => new vm.Script(loaderCode), 'buildMainHostLoaderBlock() 必须通过 vm.Script 语法校验');

  const origMain = '"use strict";\nconst { app } = require("electron");\napp.whenReady().then(() => {});\n';
  const origPreload = [
    "'__ANTIGRAVITY_CHINESE_LOCALIZATION_START__';",
    '// keep third-party localization',
    "'__ANTIGRAVITY_CHINESE_LOCALIZATION_END__';",
    "'__ANTIGRAVITY_MEME_RENDERER_START__';",
    '// keep third-party meme',
    "'__ANTIGRAVITY_MEME_RENDERER_END__';",
  ].join('\n');

  createTestAsarArchive(asarPath, {
    'package.json': '{"name":"antigravity","version":"2.36.0"}',
    'dist/main.js': origMain,
    'dist/preload.js': origPreload,
  });

  // 预设已有第三方 .bak，确保绝不覆盖
  fs.writeFileSync(bakPath, 'KEEP_EXISTING_BACKUP', 'utf8');

  const stBefore = getHostAsarStatus({ resourcesDir, skipProcessCheck: true });
  assert.equal(stBefore.found, true);
  assert.equal(stBefore.patched, false);
  assert.equal(stBefore.hasLocalization, true);
  assert.equal(stBefore.hasMemeRenderer, true);
  assert.equal(stBefore.bakExists, true);

  const resApply1 = applyHostAsarPatch({ resourcesDir, skipProcessCheck: true });
  assert.equal(resApply1.ok, true);
  assert.equal(resApply1.action, 'applied');
  assert.equal(resApply1.status.patched, true);
  assert.equal(fs.readFileSync(bakPath, 'utf8'), 'KEEP_EXISTING_BACKUP', '绝不能覆盖既有 app.asar.bak');

  const mainAfter1 = AsarArchive.readFile(asarPath, 'dist/main.js').toString('utf8');
  assert.ok(mainAfter1.includes(HOST_ASAR_MARK_START));
  assert.ok(mainAfter1.includes(HOST_ASAR_MARK_END));
  assert.doesNotThrow(() => new vm.Script(mainAfter1), '注入后的 dist/main.js 必须通过 vm.Script 校验');
  assert.equal(AsarArchive.readFile(asarPath, 'dist/preload.js').toString('utf8'), origPreload, 'dist/preload.js 必须原封不动');

  // 二次 apply 必须幂等，不产生重复标记块
  const resApply2 = applyHostAsarPatch({ resourcesDir, skipProcessCheck: true });
  assert.equal(resApply2.ok, true);
  const mainAfter2 = AsarArchive.readFile(asarPath, 'dist/main.js').toString('utf8');
  assert.equal(mainAfter2.split(HOST_ASAR_MARK_START).length - 1, 1);

  // 无损还原仅剥离自身标记块，第三方补丁与 .bak 完好保留
  const resRestore = restoreHostAsarPatch({ resourcesDir, skipProcessCheck: true });
  assert.equal(resRestore.ok, true);
  assert.equal(resRestore.action, 'restored');
  assert.equal(resRestore.status.patched, false);
  assert.equal(resRestore.status.hasLocalization, true);
  assert.equal(resRestore.status.hasMemeRenderer, true);
  const mainRestored = AsarArchive.readFile(asarPath, 'dist/main.js').toString('utf8');
  assert.equal(mainRestored.trimEnd(), origMain.trimEnd());
  assert.equal(fs.readFileSync(bakPath, 'utf8'), 'KEEP_EXISTING_BACKUP');
});

test('Sidecar 端点名片、/api/host-bootstrap.js 鉴权与 /api/host-events SSE 实时热推送验证', async () => {
  const { outPath: bundlePath } = buildGeminekoBundle();
  const sb = createFakeSwarmSandbox();
  const endpointPath = path.join(sb.root, 'nested', 'runtime-endpoint.json');

  const srv = await createHiveSidecarServer({
    port: 0,
    bundlePath,
    swarmDir: sb.swarmDir,
    appDataDirs: [sb.appDataDir],
    themeConfigPath: path.join(sb.root, 'theme-config.json'),
    themePacksDir: path.join(sb.root, 'packs'),
    githubCachePath: path.join(sb.root, 'gh-cache.json'),
    runtimeEndpointPath: endpointPath,
    autoHealNativePatch: false,
    sideToken: 'test-sse-secret',
    enableCdp: false,
  });

  let sseReq = null;
  let sseRes = null;
  try {
    // 1. 验证 runtime-endpoint.json 名片写入正确
    assert.equal(fs.existsSync(endpointPath), true);
    const ep = JSON.parse(fs.readFileSync(endpointPath, 'utf8'));
    assert.equal(ep.origin, srv.origin);
    assert.equal(ep.port, srv.port);
    assert.equal(ep.token, 'test-sse-secret');

    // 2. /api/host-bootstrap.js 严格 token 鉴权与内容校验
    const unauthBoot = await srv.inject({ url: '/api/host-bootstrap.js' });
    assert.equal(unauthBoot.statusCode, 403);
    const okBoot = await srv.inject({ url: '/api/host-bootstrap.js?token=test-sse-secret' });
    assert.equal(okBoot.statusCode, 200);
    assert.match(okBoot.text, /const TRANSPORT = "native-asar"/);
    assert.match(okBoot.text, /\/api\/host-events/);

    // 3. 建立真实 SSE 长连接，验证 hello、/api/cdp/status 原生连通与实时配置/事件广播
    const receivedFrames = [];
    await new Promise((resolveReady, rejectReady) => {
      const timer = setTimeout(() => rejectReady(new Error('SSE hello timeout')), 3000);
      sseReq = http.get(`${srv.origin}/api/host-events?token=test-sse-secret`, (res) => {
        sseRes = res;
        assert.equal(res.statusCode, 200);
        assert.match(String(res.headers['content-type'] || ''), /text\/event-stream/);
        let buf = '';
        res.on('data', (chunk) => {
          buf += chunk.toString('utf8');
          const parts = buf.split('\n\n');
          buf = parts.pop() || '';
          for (const frame of parts) {
            if (!frame.trim() || frame.startsWith(':')) continue;
            receivedFrames.push(frame);
            if (receivedFrames.some((f) => f.includes('event: hello'))) {
              clearTimeout(timer);
              resolveReady();
            }
          }
        });
      });
      sseReq.on('error', (err) => {
        clearTimeout(timer);
        rejectReady(err);
      });
    });

    const cdpSt = await srv.inject({ url: '/api/cdp/status' });
    assert.equal(cdpSt.statusCode, 200);
    assert.equal(cdpSt.json().cdp.nativeConnected, true);
    assert.equal(cdpSt.json().cdp.nativeClientCount, 1);
    assert.equal(cdpSt.json().cdp.transport, 'native-asar');

    // 发送主题变更与彩蛋事件，断言 SSE 流毫秒级收到对应帧
    await srv.inject({
      method: 'POST',
      url: '/api/theme/config',
      headers: { 'Content-Type': 'application/json', 'X-Sidecar-Token': 'test-sse-secret' },
      body: JSON.stringify({ preset: 'cream-paper' }),
    });
    await srv.inject({
      method: 'POST',
      url: '/api/theme/event',
      headers: { 'Content-Type': 'application/json', 'X-Sidecar-Token': 'test-sse-secret' },
      body: JSON.stringify({ type: 'poke', role: 'hydrogen', source: 'sidecar' }),
    });

    await new Promise((r) => setTimeout(r, 80));
    const joined = receivedFrames.join('\n---\n');
    assert.match(joined, /event: theme-config[\s\S]*"preset":"cream-paper"/);
    assert.match(joined, /event: theme-event[\s\S]*"role":"hydrogen"/);
  } finally {
    try { sseRes?.destroy(); } catch {}
    try { sseReq?.destroy(); } catch {}
    await srv.close();
  }

  assert.equal(fs.existsSync(endpointPath), false, 'srv.close() 后应自动清理本进程 runtime-endpoint.json');
});

test('原生 Swarm 更新覆盖自动自愈：曾开启换肤则自动恢复，从未启用则保持原样', async () => {
  const { outPath: bundlePath } = buildGeminekoBundle();

  // 场景 A：曾换肤（存在 logo.svg.gemineko.bak）但更新后 index.html/main.mjs/logo.svg 被覆写回官方原版
  const sbHealed = createFakeSwarmSandbox();
  applyNativePatch({
    swarmDir: sbHealed.swarmDir,
    bundlePath,
    spritesSourceDir: path.join(REPO_ROOT, 'assets', 'sprites'),
    logoPngPath: path.join(REPO_ROOT, 'assets', 'logo.png'),
  });
  // 模拟客户端自动更新覆盖 index.html，但残留 .gemineko.bak
  fs.writeFileSync(path.join(sbHealed.swarmDir, 'index.html'), '<!DOCTYPE html><html><body><div>official</div></body></html>', 'utf8');
  assert.equal(getNativePatchStatus({ swarmDir: sbHealed.swarmDir, bundlePath, spritesSourceDir: path.join(REPO_ROOT, 'assets', 'sprites') }).upToDate, false);

  const srvHealed = await createHiveSidecarServer({
    port: 0,
    bundlePath,
    swarmDir: sbHealed.swarmDir,
    appDataDirs: [sbHealed.appDataDir],
    themeConfigPath: path.join(sbHealed.root, 'theme-config.json'),
    runtimeEndpointPath: path.join(sbHealed.root, 'runtime-endpoint.json'),
    autoHealNativePatch: true,
    enableCdp: false,
  });
  try {
    const healedSt = getNativePatchStatus({ swarmDir: sbHealed.swarmDir, bundlePath, spritesSourceDir: path.join(REPO_ROOT, 'assets', 'sprites') });
    assert.equal(healedSt.patched, true);
    assert.equal(healedSt.upToDate, true);
    const apiSt = await srvHealed.inject({ url: '/api/host-asar/status' });
    assert.equal(apiSt.statusCode, 200);
    assert.equal(apiSt.json().nativePatchAutoHealed, true);
  } finally {
    await srvHealed.close();
  }

  // 场景 B：从未启用过换肤（无 .bak），启动 Sidecar 绝不擅自改写官方文件
  const sbUntouched = createFakeSwarmSandbox();
  const srvUntouched = await createHiveSidecarServer({
    port: 0,
    bundlePath,
    swarmDir: sbUntouched.swarmDir,
    appDataDirs: [sbUntouched.appDataDir],
    themeConfigPath: path.join(sbUntouched.root, 'theme-config.json'),
    runtimeEndpointPath: path.join(sbUntouched.root, 'runtime-endpoint.json'),
    autoHealNativePatch: true,
    enableCdp: false,
  });
  try {
    const untouchedSt = getNativePatchStatus({ swarmDir: sbUntouched.swarmDir, bundlePath, spritesSourceDir: path.join(REPO_ROOT, 'assets', 'sprites') });
    assert.equal(untouchedSt.patched, false);
    assert.equal(untouchedSt.logoBackupExists, false);
  } finally {
    await srvUntouched.close();
  }
});

test('剧场级反重力启动动画：配置清洗、运行时代码安全、双模 0ms app.asar 无损共存补丁与路由闭环', async () => {
  // 1. startup 配置默认值与字段清洗（三大爆款预设 + 自定义开机视频路径安全门禁）
  assert.deepEqual(DEFAULT_HOST_THEME_CONFIG.startup, {
    enabled: true,
    soundEnabled: true,
    voiceEnabled: true,
    style: 'starlight-sketch',
    customVideoPath: '',
  });
  const cleanedStartup = sanitizeHostThemeConfig({
    startup: { enabled: false, soundEnabled: 'invalid', voiceEnabled: false, style: 'rhine-terminal', customVideoPath: '\\\\evil\\share\\a.mp4' },
  });
  assert.deepEqual(cleanedStartup.startup, {
    enabled: false,
    soundEnabled: true,
    voiceEnabled: false,
    style: 'starlight-sketch',
    customVideoPath: '',
  });
  assert.equal(sanitizeHostThemeConfig({ startup: { style: 'twin-goddess' } }).startup.style, 'starlight-sketch');
  assert.equal(sanitizeHostThemeConfig({ startup: { style: 'role-awakening' } }).startup.style, 'starlight-sketch');
  assert.equal(sanitizeHostThemeConfig({ startup: { style: 'unknown-style' } }).startup.style, 'starlight-sketch');

  // 2. 启动动画运行时代码语法与关键特性断言（绝不含 cursor: grabbing，彻底移除旧星钻×五哈基米与莱茵终端代码）
  const startupSnippet = buildHostStartupRuntimeSnippet();
  assert.doesNotMatch(startupSnippet, /cursor:\s*grabbing/);
  assert.doesNotMatch(startupSnippet, /gk-st-roster|is-wave-out|rhine-terminal/);
  assert.match(startupSnippet, /gemineko-startup-stage/);
  assert.match(startupSnippet, /__GEMINEKO_0MS_SPLASH__/);
  assert.match(startupSnippet, /__GEMINEKO_REPLAY_STARTUP__/);
  assert.match(startupSnippet, /__GEMINEKO_CONSTELLATION_HANDOFF__/);
  assert.match(startupSnippet, /starlight-sketch/);
  assert.match(startupSnippet, /custom-video/);
  assert.match(startupSnippet, /startup-twin-sister-lineart\.png/);
  assert.match(startupSnippet, /startup-twin-sister\.png/);
  assert.match(startupSnippet, /startup-awakening-bgm\.mp3/);
  assert.match(startupSnippet, /\/api\/startup\/video/);
  assert.match(startupSnippet, /is-docking/);
  assert.match(startupSnippet, /is-disperse/);
  // 启动对接收尾采用单层轻量全屏 Canvas 极简光学涟漪 × 棱镜眩光 × 极微光尘，绝不回退旧版方块/猫爪 spawnStardust
  assert.doesNotMatch(startupSnippet, /spawnStardust/);
  assert.match(startupSnippet, /spawnStartupDockingOpticalFx/);
  assert.match(startupSnippet, /gk-st-dock-canvas/);
  assert.match(startupSnippet, /evalRippleAlpha/);
  assert.match(startupSnippet, /computeBoundedCanvasSize/);
  assert.match(startupSnippet, /createFramePacingGuard/);
  assert.match(startupSnippet, /var\(--gk-z-stage/);
  assert.match(startupSnippet, /prefers-reduced-motion/);
  assert.doesNotMatch(startupSnippet, /backdrop-filter\s*:/);
  assert.doesNotMatch(startupSnippet, /filter:\s*(?:blur|drop-shadow)\(/);
  assert.doesNotMatch(startupSnippet, /z-index:\s*(?:99999|2147483646|2147483647)\b/);
  new Function(`${startupSnippet}\nreturn initHostStartupEngine;`);

  // 2b. 首页常驻多层旋转占星法阵与 motionLevel=off 静态规则验证
  const themeSnippet = buildHostThemeRuntimeSnippet();
  assert.match(themeSnippet, /gk-he-constellation/);
  assert.match(themeSnippet, /gk-ac-outer/);
  assert.match(themeSnippet, /__GEMINEKO_CONSTELLATION_HANDOFF__/);
  assert.match(themeSnippet, /\[data-gk-motion="off"\][\s\S]*?\.gk-he-constellation/);
  // 防回归：常驻光晕呼吸动画必须保留 translate(-50%, -50%)，严禁覆盖居中锚点导致光晕偏到右下方
  assert.match(themeSnippet, /@keyframes\s+gkConstellationBreath\s*\{[\s\S]*?translate\(-50%,\s*-50%\)\s+scale\(1\)[\s\S]*?translate\(-50%,\s*-50%\)\s+scale\(1\.018\)/);
  assert.equal(Object.keys(STARTUP_RELAY_VOICES).length, 6);
  assert.equal(getVoiceLineEntry('gpt', 'startup-relay')?.existingFile, 'startup-relay/gpt.mp3');

  const cdpFull = buildCdpOverlayScript('http://127.0.0.1:19876', '', { sideToken: 'tk' });
  assert.match(cdpFull, /initHostStartupEngine/);
  assert.match(cdpFull, /data-act="open-widgets"/);
  const wsSrc = fs.readFileSync(path.join(process.cwd(), 'src', 'theme', 'theme-workshop.js'), 'utf8');
  assert.match(wsSrc, /data-ws-act="replay-startup"/);
  assert.match(wsSrc, /actBtn\.getAttribute\('data-style'\)/);
  assert.match(wsSrc, /actBtn\.getAttribute\('data-role'\)/);

  // 3. 合成含第三方补丁（汉化 + agy-meme）的模拟 app.asar 并验证无损叠加/剥离与既有 .bak 保护
  const tmpResDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gemineko-asar-test-'));
  try {
    const asarFile = path.join(tmpResDir, 'app.asar');
    const bakFile = path.join(tmpResDir, 'app.asar.bak');
    const locMarker = "'__ANTIGRAVITY_CHINESE_LOCALIZATION_START__';\nconsole.log('zh-cn');";
    const memeMarker = "'__ANTIGRAVITY_MEME_RENDERER_START__';\nconsole.log('meme');";
    const origPreload = `"use strict";\n${locMarker}\n${memeMarker}\nexports.ok = true;\n`;

    const payload = Buffer.from(origPreload, 'utf8');
    const headerJson = JSON.stringify({
      files: {
        dist: {
          files: {
            'preload.js': { size: payload.length, offset: '0' },
          },
        },
      },
    });
    const headerBuf = AsarArchive.createHeaderBuffer(headerJson);
    fs.writeFileSync(asarFile, Buffer.concat([headerBuf, payload]));
    fs.writeFileSync(bakFile, Buffer.from('OFFICIAL_BAK_SENTINEL', 'utf8'));

    const st0 = getStartupAsarStatus({ resourcesDir: tmpResDir });
    assert.equal(st0.found, true);
    assert.equal(st0.patched, false);
    assert.equal(st0.hasLocalization, true);

    const ap1 = applyStartupAsarPatch({ resourcesDir: tmpResDir, allowKillRunning: false, noRestart: true });
    assert.equal(ap1.ok, true);
    assert.equal(ap1.status.patched, true);
    assert.equal(fs.readFileSync(bakFile, 'utf8'), 'OFFICIAL_BAK_SENTINEL', '绝不能覆写已存在的官方 app.asar.bak');

    const patchedPreload = AsarArchive.readFile(asarFile, 'dist/preload.js').toString('utf8');
    assert.ok(patchedPreload.includes(STARTUP_ASAR_MARK_START));
    assert.ok(patchedPreload.includes(STARTUP_ASAR_MARK_END));
    assert.ok(patchedPreload.includes(locMarker), '必须完整保留汉化补丁');
    assert.ok(patchedPreload.includes(memeMarker), '必须完整保留表情包补丁');
    assert.ok(patchedPreload.includes('__GEMINEKO_0MS_SPLASH__'));
    assert.ok(patchedPreload.includes('#060812'), '0ms 首帧占位必须统一为深色夜空背景');
    assert.ok(!patchedPreload.includes('#F4F7FF'), '0ms 首帧占位不应再包含浅色白底');

    const ap2 = applyStartupAsarPatch({ resourcesDir: tmpResDir, allowKillRunning: false, noRestart: true });
    assert.equal(ap2.ok, true);
    const patchedTwice = AsarArchive.readFile(asarFile, 'dist/preload.js').toString('utf8');
    assert.equal(patchedTwice.split(STARTUP_ASAR_MARK_START).length - 1, 1);

    const rs1 = restoreStartupAsarPatch({ resourcesDir: tmpResDir, allowKillRunning: false, noRestart: true });
    assert.equal(rs1.ok, true);
    assert.equal(rs1.status.patched, false);
    const restoredPreload = AsarArchive.readFile(asarFile, 'dist/preload.js').toString('utf8');
    assert.ok(!restoredPreload.includes(STARTUP_ASAR_MARK_START));
    assert.ok(restoredPreload.includes(locMarker));
    assert.ok(restoredPreload.includes(memeMarker));

    // 4. Sidecar 音频与启动动画接口校验（含 5 角色 startup-relay 语音与双子姐姐立绘静态直出）
    const sb = createFakeSwarmSandbox();
    const cfgDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gemineko-startup-cfg-'));
    const srv = await createHiveSidecarServer({
      port: 0,
      enableCdp: false,
      swarmDir: sb.swarmDir,
      appDataDirs: [sb.appDataDir],
      sideToken: 'test-startup-tok',
      themeConfigPath: path.join(cfgDir, 'theme-config.json'),
      runtimeEndpointPath: path.join(cfgDir, 'runtime-endpoint.json'),
      autoHealNativePatch: false,
      startupAsarOpts: { resourcesDir: tmpResDir },
    });
    try {
      const chimeRes = await srv.inject({ url: '/gemineko-audio/startup-chime.mp3' });
      assert.equal(chimeRes.statusCode, 200);
      assert.equal(chimeRes.headers['content-type'], 'audio/mpeg');
      assert.ok(Number(chimeRes.headers['content-length']) > 5000);

      const welcomeRes = await srv.inject({ url: '/gemineko-audio/startup-welcome.mp3' });
      assert.equal(welcomeRes.statusCode, 200);
      assert.equal(welcomeRes.headers['content-type'], 'audio/mpeg');
      assert.ok(Number(welcomeRes.headers['content-length']) > 5000);

      for (const role of ['neon', 'hydrogen', 'helium', 'carbon', 'claude', 'gpt']) {
        const relayRes = await srv.inject({ url: `/gemineko-audio/startup-relay/${role}.mp3` });
        assert.equal(relayRes.statusCode, 200, `${role} 开机语音路由应返回 200`);
        assert.equal(relayRes.headers['content-type'], 'audio/mpeg');
        assert.ok(Number(relayRes.headers['content-length']) > 5000);
      }
      const badRelay1 = await srv.inject({ url: '/gemineko-audio/startup-relay/unknown.mp3' });
      assert.equal(badRelay1.statusCode, 400);
      const badRelay2 = await srv.inject({ url: '/gemineko-audio/startup-relay/..%2Fneon.mp3' });
      assert.equal(badRelay2.statusCode, 400);

      const sisterRes = await srv.inject({ url: '/gemineko-sprites/startup-twin-sister.png' });
      assert.equal(sisterRes.statusCode, 200);
      assert.equal(sisterRes.headers['content-type'], 'image/png');
      assert.equal(sisterRes.headers['x-gemineko-sprite-cache'], 'static-startup');

      const lineartRes = await srv.inject({ url: '/gemineko-sprites/startup-twin-sister-lineart.png' });
      assert.equal(lineartRes.statusCode, 200);
      assert.equal(lineartRes.headers['content-type'], 'image/png');
      assert.equal(lineartRes.headers['x-gemineko-sprite-cache'], 'static-startup');

      const noCustomVid = await srv.inject({ url: '/api/startup/video' });
      assert.equal(noCustomVid.statusCode, 404);

      const fakeVidFile = path.join(cfgDir, 'demo-intro.mp4');
      fs.writeFileSync(fakeVidFile, Buffer.from('0123456789ABCDEF0123456789ABCDEF'));
      const saveVidRes = await srv.inject({
        method: 'POST',
        url: '/api/theme/config',
        headers: { 'x-sidecar-token': 'test-startup-tok', 'Content-Type': 'application/json' },
        body: JSON.stringify({ startup: { style: 'custom-video', customVideoPath: fakeVidFile } }),
      });
      assert.equal(saveVidRes.statusCode, 200);
      const vidRangeRes = await srv.inject({
        url: '/api/startup/video',
        headers: { Range: 'bytes=0-15' },
      });
      assert.equal(vidRangeRes.statusCode, 206);
      assert.equal(vidRangeRes.headers['content-type'], 'video/mp4');
      assert.equal(vidRangeRes.headers['content-range'], 'bytes 0-15/32');

      const asarStRes = await srv.inject({ url: '/api/startup-asar/status' });
      assert.equal(asarStRes.statusCode, 200);
      assert.equal(asarStRes.json().found, true);
      assert.equal(asarStRes.json().patched, false);

      const replayNoAuth = await srv.inject({ method: 'POST', url: '/api/startup/replay', body: '{}' });
      assert.equal(replayNoAuth.statusCode, 403);

      const replayOk = await srv.inject({
        method: 'POST',
        url: '/api/startup/replay',
        headers: { 'x-sidecar-token': 'test-startup-tok', 'Content-Type': 'application/json' },
        body: '{}',
      });
      assert.equal(replayOk.statusCode, 200);
      assert.equal(replayOk.json().ok, false);
    } finally {
      await srv.close();
      fs.rmSync(sb.root, { recursive: true, force: true });
      fs.rmSync(cfgDir, { recursive: true, force: true });
    }
  } finally {
    fs.rmSync(tmpResDir, { recursive: true, force: true });
  }
});

test('启动动画冷启门禁、未满 420ms 中断不锁死、420ms 后标记已播及 SSE startup-replay 回归（v0.8.4）', async () => {
  // 1. 极薄主进程引导块必须包含 autoplay-policy 与 __GEMINEKO_STARTUP_PLAYING__ 防砍断守卫
  const mainLoaderBlock = buildMainHostLoaderBlock();
  assert.match(mainLoaderBlock, /autoplay-policy/);
  assert.match(mainLoaderBlock, /no-user-gesture-required/);
  assert.match(mainLoaderBlock, /__GEMINEKO_STARTUP_PLAYING__/);
  assert.doesNotThrow(() => new vm.Script(mainLoaderBlock));

  // 2. 启动动画冷启就绪门禁 & sessionStorage 延迟写入验证
  const startupSnippet = buildHostStartupRuntimeSnippet();
  const makeMockEnv = (initialHash = '#t=REDACTED', initialHidden = false) => {
    const store = new Map();
    const addedEls = [];
    const docListeners = new Map();
    const winListeners = new Map();
    const rootNode = { childElementCount: initialHash ? 0 : 1 };
    const doc = {
      readyState: 'complete',
      visibilityState: initialHidden ? 'hidden' : 'visible',
      head: { appendChild() {} },
      body: {
        appendChild(el) {
          addedEls.push(el);
        },
      },
      documentElement: {
        getAttribute() {
          return 'dark';
        },
        style: { colorScheme: 'dark' },
        appendChild() {},
      },
      getElementById(id) {
        if (id === 'root') return rootNode;
        if (id === 'gemineko-startup-style') return null;
        return null;
      },
      addEventListener(evt, fn) {
        docListeners.set(evt, fn);
      },
      removeEventListener(evt, fn) {
        if (docListeners.get(evt) === fn) docListeners.delete(evt);
      },
    };
    const win = {
      location: { hash: initialHash },
      innerWidth: 1280,
      innerHeight: 720,
      devicePixelRatio: 1,
      matchMedia: () => ({ matches: true }),
      addEventListener(evt, fn) {
        winListeners.set(evt, fn);
      },
      removeEventListener(evt, fn) {
        if (winListeners.get(evt) === fn) winListeners.delete(evt);
      },
    };
    const makeFakeEl = () => ({
      id: '',
      innerHTML: '',
      classList: { add() {}, remove() {}, contains: () => false },
      style: { setProperty() {} },
      querySelector(sel) {
        if (sel === '.gk-st-canvas') return null;
        return makeFakeEl();
      },
      addEventListener() {},
      remove() {},
    });
    doc.createElement = () => makeFakeEl();
    const factory = new Function(
      'window',
      'document',
      'sessionStorage',
      'requestAnimationFrame',
      `${startupSnippet}\nreturn initHostStartupEngine;`,
    );
    const init = factory(
      win,
      doc,
      {
        getItem: (k) => (store.has(k) ? store.get(k) : null),
        setItem: (k, v) => store.set(k, String(v)),
      },
      (cb) => setTimeout(cb, 0),
    );
    return { init, win, doc, rootNode, store, addedEls };
  };

  // 2a. 在 #t= 引导过渡页调用 maybeAutoPlay：等待期间绝不写 SESSION_KEY，等 hash 清空且 root 挂载后自动播出
  const envAuth = makeMockEnv('#t=REDACTED', false);
  const engAuth = envAuth.init({ server: '', initialConfig: { enabled: true } });
  assert.equal(engAuth.maybeAutoPlay(), true);
  assert.equal(envAuth.store.get('__gemineko_startup_played_v1__') || null, null);
  assert.equal(envAuth.addedEls.length, 0, '处于 #t= 过渡态时不应过早挂出舞台');

  envAuth.win.location.hash = '';
  envAuth.rootNode.childElementCount = 1;
  await new Promise((r) => setTimeout(r, 180));
  assert.equal(envAuth.addedEls.length, 1, '就绪后应自动触发播出');
  assert.equal(envAuth.win.__GEMINEKO_STARTUP_PLAYING__, true);
  assert.equal(envAuth.store.get('__gemineko_startup_played_v1__') || null, null, '播出未满 420ms 不应提前锁死');

  // 未满 420ms 时强制 unmount()（模拟重注打断），应清理播放标记且不写 SESSION_KEY
  engAuth.unmount();
  assert.equal(envAuth.win.__GEMINEKO_STARTUP_PLAYING__, false);
  assert.equal(envAuth.store.get('__gemineko_startup_played_v1__') || null, null);

  // 2b. 就绪页面播满 >= 420ms 后应锁定 SESSION_KEY = '1'
  const envReady = makeMockEnv('', false);
  const engReady = envReady.init({ server: '', initialConfig: { enabled: true } });
  assert.equal(engReady.maybeAutoPlay(), true);
  assert.equal(envReady.addedEls.length, 1);
  await new Promise((r) => setTimeout(r, 480));
  assert.equal(envReady.store.get('__gemineko_startup_played_v1__'), '1');
  engReady.unmount();

  // 2c. motionLevel === 'off' 时禁止自动播出片头
  const envOff = makeMockEnv('', false);
  const engOff = envOff.init({ server: '', initialConfig: { enabled: true, motionLevel: 'off' } });
  assert.equal(engOff.maybeAutoPlay(), false);
  assert.equal(envOff.addedEls.length, 0);
  engOff.unmount();

  // 2d. 4K 125% (3072x1728 @ 1.25x) 下启动与 replay() 均将全屏 Canvas 封顶至 <= 1080p 预算、复用离屏星芒 Sprite 且主循环零 per-star 渐变
  {
    const createdCanvases = [];
    let perFrameStarGradientCalls = 0;
    let starSpriteDrawImageCalls = 0;
    let rafQueue = [];
    const makeMockCtx2d = (ownerCanvas, isOffscreen) => ({
      globalAlpha: 1,
      globalCompositeOperation: 'source-over',
      fillStyle: '',
      strokeStyle: '',
      lineWidth: 1,
      lineCap: 'butt',
      setTransform() {},
      clearRect() {},
      save() {},
      restore() {},
      translate() {},
      rotate() {},
      scale() {},
      beginPath() {},
      moveTo() {},
      lineTo() {},
      arc() {},
      fill() {},
      fillRect() {},
      stroke() {},
      setLineDash() {},
      drawImage(img) {
        if (!isOffscreen && img && img.width === 96) {
          starSpriteDrawImageCalls += 1;
        }
      },
      createRadialGradient() {
        if (!isOffscreen) perFrameStarGradientCalls += 1;
        return { addColorStop() {} };
      },
      createLinearGradient() {
        if (!isOffscreen) perFrameStarGradientCalls += 1;
        return { addColorStop() {} };
      },
    });
    const makeMockCanvas = (isOffscreen = false) => {
      const c = {
        width: 0,
        height: 0,
        className: '',
        style: {},
        getContext(kind) {
          if (kind !== '2d') return null;
          if (!c._ctx) c._ctx = makeMockCtx2d(c, isOffscreen);
          return c._ctx;
        },
      };
      createdCanvases.push({ canvas: c, isOffscreen });
      return c;
    };
    const stageBgCanvas = makeMockCanvas(false);
    const stageFgCanvas = makeMockCanvas(false);
    const make4kEl = (tag) => {
      if (tag === 'canvas') return makeMockCanvas(true);
      return {
        id: '',
        tagName: String(tag || 'div').toUpperCase(),
        innerHTML: '',
        classList: { add() {}, remove() {}, contains: () => false },
        style: { setProperty() {} },
        setAttribute() {},
        getAttribute: () => null,
        querySelector(sel) {
          if (sel === '.gk-sk-bg-canvas') return stageBgCanvas;
          if (sel === '.gk-st-canvas') return stageFgCanvas;
          return make4kEl('div');
        },
        addEventListener() {},
        remove() {},
      };
    };
    const store4k = new Map();
    const doc4k = {
      readyState: 'complete',
      visibilityState: 'visible',
      hidden: false,
      head: { appendChild() {} },
      body: { appendChild() {} },
      documentElement: {
        dataset: {},
        getAttribute: () => 'dark',
        style: { colorScheme: 'dark' },
      },
      getElementById: (id) => (id === 'root' ? { childElementCount: 1 } : null),
      createElement: (tag) => make4kEl(tag),
      addEventListener() {},
      removeEventListener() {},
    };
    const win4k = {
      location: { hash: '' },
      innerWidth: 3072,
      innerHeight: 1728,
      devicePixelRatio: 1.25,
      matchMedia: () => ({ matches: true }),
      addEventListener() {},
      removeEventListener() {},
    };
    const factory4k = new Function(
      'window',
      'document',
      'sessionStorage',
      'requestAnimationFrame',
      'cancelAnimationFrame',
      `${startupSnippet}\nreturn initHostStartupEngine;`,
    );
    const init4k = factory4k(
      win4k,
      doc4k,
      {
        getItem: (k) => (store4k.has(k) ? store4k.get(k) : null),
        setItem: (k, v) => store4k.set(k, String(v)),
      },
      (cb) => {
        rafQueue.push(cb);
        return rafQueue.length;
      },
      () => {},
    );
    const eng4k = init4k({ server: '', initialConfig: { enabled: true } });
    assert.equal(eng4k.play({ manual: false }), true);
    assert.equal(stageBgCanvas.width, 1920);
    assert.equal(stageBgCanvas.height, 1080);
    assert.equal(stageFgCanvas.width, 1920);
    assert.equal(stageFgCanvas.height, 1080);
    assert.ok(stageFgCanvas.width * stageFgCanvas.height <= 1920 * 1080);

    // 推进 warmup + 多帧渲染（含高频 <5.5ms 帧步进拦截与猫耳 1 等灵魂主星点亮绘制）
    const offscreenCountAfterBoot = createdCanvases.filter((x) => x.isOffscreen).length;
    const frameTimestamps = [0, 16, 20];
    for (let step = 1; step <= 24; step += 1) {
      frameTimestamps.push(16 + step * 45);
    }
    for (const ts of frameTimestamps) {
      const batch = rafQueue.splice(0);
      for (const cb of batch) cb(ts);
    }
    assert.equal(perFrameStarGradientCalls, 0, '主渲染循环严禁逐帧创建星点 Gradient');
    assert.ok(starSpriteDrawImageCalls > 0, '1 等灵魂主星应走预烘焙离屏 Sprite drawImage');

    // 重播片头：应复用已烘焙的星云与星芒 Sprite 缓存（不重复新建大量离屏 Canvas）且维持 1920x1080 缓冲封顶
    assert.equal(eng4k.replay(), true);
    const offscreenCountAfterReplay = createdCanvases.filter((x) => x.isOffscreen).length;
    assert.equal(offscreenCountAfterReplay, offscreenCountAfterBoot, 'replay() 应复用预烘焙离屏纹理缓存');
    assert.equal(stageFgCanvas.width, 1920);
    assert.equal(stageFgCanvas.height, 1080);
    eng4k.unmount();
  }

  // 3. 验证 native-asar SSE 在线时 POST /api/startup/replay 通过 SSE 广播触发
  const { outPath: bundlePath } = buildGeminekoBundle();
  const sb = createFakeSwarmSandbox();
  const srv = await createHiveSidecarServer({
    port: 0,
    bundlePath,
    swarmDir: sb.swarmDir,
    appDataDirs: [sb.appDataDir],
    themeConfigPath: path.join(sb.root, 'theme-config.json'),
    runtimeEndpointPath: path.join(sb.root, 'runtime-endpoint.json'),
    autoHealNativePatch: false,
    sideToken: 'test-replay-sse',
    enableCdp: false,
  });

  let sseReq = null;
  let sseRes = null;
  try {
    let allFrames = '';
    await new Promise((resolveReady, rejectReady) => {
      const t = setTimeout(() => rejectReady(new Error('SSE hello timeout')), 3000);
      sseReq = http.get(`${srv.origin}/api/host-events?token=test-replay-sse`, (res) => {
        sseRes = res;
        res.on('data', (chunk) => {
          allFrames += chunk.toString('utf8');
          if (allFrames.includes('event: hello')) {
            clearTimeout(t);
            resolveReady();
          }
        });
      });
      sseReq.on('error', rejectReady);
    });

    const replayRes = await srv.inject({
      method: 'POST',
      url: '/api/startup/replay',
      headers: { 'X-Sidecar-Token': 'test-replay-sse', 'Content-Type': 'application/json' },
      body: '{}',
    });
    assert.equal(replayRes.statusCode, 200);
    assert.deepEqual(replayRes.json(), { ok: true, replayed: true, transport: 'native-asar' });

    await new Promise((r) => setTimeout(r, 60));
    assert.match(allFrames, /event: startup-replay/);

    // 4. 验证主窗口 0 秒热重载 (/api/dev/reload-host + host-reload SSE) 与本地实时预览页 (/startup-preview)
    const reloadNoAuth = await srv.inject({ method: 'POST', url: '/api/dev/reload-host', body: '{}' });
    assert.equal(reloadNoAuth.statusCode, 403);

    const reloadOk = await srv.inject({
      method: 'POST',
      url: '/api/dev/reload-host',
      headers: { 'X-Sidecar-Token': 'test-replay-sse', 'Content-Type': 'application/json' },
      body: '{}',
    });
    assert.equal(reloadOk.statusCode, 200);
    const reloadJson = reloadOk.json();
    assert.equal(reloadJson.ok, true);
    assert.equal(reloadJson.reloaded, true);
    assert.equal(reloadJson.transport, 'native-asar');
    assert.ok(reloadJson.bytes > 20000);

    await new Promise((r) => setTimeout(r, 60));
    assert.match(allFrames, /event: host-reload/);

    const freshBoot = await srv.inject({ url: '/api/host-bootstrap.js?token=test-replay-sse&fresh=1' });
    assert.equal(freshBoot.statusCode, 200);
    assert.match(freshBoot.text, /addEventListener\('host-reload'/);

    const previewRes = await srv.inject({ url: '/startup-preview?style=starlight-sketch&role=gpt' });
    assert.equal(previewRes.statusCode, 200);
    assert.match(previewRes.headers['content-type'], /text\/html/);
    assert.match(previewRes.text, /initHostStartupEngine/);
    assert.match(previewRes.text, /gemineko-home-emblem/);
    assert.match(previewRes.text, /btn-play-sketch/);
    assert.match(previewRes.text, /btn-play-video/);
  } finally {
    try { sseRes?.destroy(); } catch {}
    try { sseReq?.destroy(); } catch {}
    await srv.close();
    fs.rmSync(sb.root, { recursive: true, force: true });
  }
});

test('Antigravity 2.36.0 流式 <span> 拆分猫娘表情解析、React 安全原地渲染与 Dock DOM 防死循环回归（v0.8.5）', () => {
  // 1. 验证 9-span 拆分、全角冒号与同行多贴纸提取纯函数
  const split9 = ['[', '表情', ': ', '猫娘', '双', '赞', '好', '耶', ']'];
  const r1 = extractMemeMatchesFromSegments(split9);
  assert.equal(r1.matches.length, 1);
  assert.equal(r1.matches[0].caption, '猫娘双赞好耶');
  assert.equal(r1.strippedText, '');

  const multi = extractMemeMatchesFromSegments([
    '收工啦 ',
    '[贴纸：',
    '测试全绿通过]',
    ' 继续冲 [meme: 猫娘拉礼花庆祝]！',
  ]);
  assert.equal(multi.matches.length, 2);
  assert.deepEqual(
    multi.matches.map((m) => m.caption),
    ['测试全绿通过', '猫娘拉礼花庆祝'],
  );
  assert.equal(multi.strippedText, '收工啦  继续冲 ！');

  // 2. 验证 host-meme-runtime 生成片段语法合法、转义正确且采用 React 安全原地修改与 maxWait 防饿死
  const memeSnippet = buildHostMemeRuntimeSnippet();
  assert.doesNotThrow(() => new Function('ctx', `${memeSnippet}\nreturn initHostMemeEngine;`));
  assert.match(memeSnippet, /low\.split\(\/\[\\s,，\/\]\+\/\)/);
  assert.match(memeSnippet, /MARKER_SCAN_RE\s*=\s*\/\\\[\(\?:表情\|贴纸\|meme\)/);
  assert.match(memeSnippet, /SCAN_MAX_WAIT_MS\s*=\s*320/);
  assert.match(memeSnippet, /characterData:\s*true/);
  assert.match(memeSnippet, /insertBefore\(frag,\s*anchorAfter\)/);
  assert.ok(!memeSnippet.includes('it.node.replaceWith(card)'), '不应直接用 replaceWith 销毁 React 管理的 TextNode');

  // 3. 验证 host-injector 包含 Dock textContent 变更守卫与 SELF_MUTATION_SEL 过滤
  const injectorSrc = fs.readFileSync(path.join(REPO_ROOT, 'src', 'cdp', 'host-injector.mjs'), 'utf8');
  assert.match(injectorSrc, /collapseBtn\.textContent !== nextGlyph/);
  assert.match(injectorSrc, /SELF_MUTATION_SEL/);
});

test('v0.9 5 角色语音调度、90s 节流、10 分钟关键词冷却与四态门禁回归', () => {
  // 1. 校验 395 条剧本单一真相源完整性（78×5 + 5 合唱分句 = 395，Neon 沿用 8 条）
  const entries = Object.values(VOICE_LINES);
  assert.equal(entries.length, 83);
  let variantCount = 0;
  let keptCount = 0;
  for (const e of entries) {
    for (const r of Object.values(e.roles || {})) {
      variantCount += 1;
      if (r.existingFile) keptCount += 1;
    }
  }
  assert.equal(variantCount, 395);
  assert.equal(keptCount, 8);

  // 2. 运行时片段语法校验与单声道排队互斥断言（无硬编码 1700/1800ms 叠音定时器）
  const voiceSnippet = buildHostVoiceRuntimeSnippet();
  assert.doesNotThrow(() => new Function('ctx', `${voiceSnippet}\nreturn initHostVoiceRuntime;`));
  assert.ok(voiceSnippet.includes('onRemoteVoiceClaim') && voiceSnippet.includes("addEventListener('ended'") && !voiceSnippet.includes(', 1700);'));
  const sidecarRuntimeSrc = fs.readFileSync(path.join(process.cwd(), 'src', 'theme', 'gemineko-runtime.js'), 'utf8');
  assert.ok(sidecarRuntimeSrc.includes('claimSidecarVoice') && !sidecarRuntimeSrc.includes(', 1800);'));

  // 3. 90 秒全局被动节流 + Swarm 可见性 + 吐槽/回嘴合算 1 条
  let fakeNow = 1_000_000;
  let swarmVisible = false;
  const sched = createVoiceScheduler({
    linesMap: VOICE_LINES,
    nowFn: () => fakeNow,
    isSwarmVisibleFn: () => swarmVisible,
  });

  const baseCfg = {
    enabled: true,
    focusMode: false,
    easterEggs: { soundEnabled: true, unlocked: [] },
    voice: { enabled: true, easterEggs: true, events: true, timeAndAchievements: true, swarm: true, startup: true, volume: 0.8 },
  };
  const dayDate = new Date(2026, 10, 28, 14, 0, 0);

  // Swarm 不可见时静默拦截
  const swarmHidden = sched.evaluate({ cfg: baseCfg, triggerKind: 'swarm', role: 'claude', voiceId: 'swarm-reject-critic', nowMs: fakeNow, nowDate: dayDate });
  assert.equal(swarmHidden.allow, false);
  assert.equal(swarmHidden.reason, 'swarm-hidden');

  swarmVisible = true;
  const critic = sched.evaluate({ cfg: baseCfg, triggerKind: 'swarm', role: 'claude', voiceId: 'swarm-reject-critic', nowMs: fakeNow, nowDate: dayDate });
  assert.equal(critic.allow, true);
  assert.equal(critic.playAudio, true);

  // 被打回者回嘴（bypassCooldown=true 合算同一条冷静期），但随后 30s 内新事件会被 90s 节流拦截
  const reply = sched.evaluate({ cfg: baseCfg, triggerKind: 'swarm', role: 'hydrogen', voiceId: 'swarm-reject-reply', bypassCooldown: true, nowMs: fakeNow + 1800, nowDate: dayDate });
  assert.equal(reply.allow, true);

  const blockedEvent = sched.evaluate({ cfg: baseCfg, triggerKind: 'event', role: 'neon', voiceId: 'tool-error-1', nowMs: fakeNow + 30_000, nowDate: dayDate });
  assert.equal(blockedEvent.allow, false);
  assert.equal(blockedEvent.reason, 'global-cooldown');

  // 90 秒后恢复放行，且英文界面返回英文气泡字幕、深夜降低音量
  const nightDate = new Date(2026, 10, 28, 23, 30, 0);
  assert.equal(isLateNightHour(nightDate), true);
  const okAfter90s = sched.evaluate({ cfg: baseCfg, triggerKind: 'event', role: 'claude', voiceId: 'tool-error-1', isEnglish: true, nowMs: fakeNow + 91_000, nowDate: nightDate });
  assert.equal(okAfter90s.allow, true);
  assert.equal(okAfter90s.volume, 0.36); // 0.8 * 0.45
  assert.equal(okAfter90s.subtitle, VOICE_LINES['tool-error-1'].roles.claude.en);

  // 4. 关键词 10 分钟同词冷却 & 匹配规则
  const kwRule = matchKeywordRule('摸摸小猫头辛苦啦', VOICE_KEYWORD_RULES);
  assert.ok(kwRule);
  const kw1 = sched.evaluate({ cfg: baseCfg, triggerKind: 'keyword', role: 'carbon', voiceId: kwRule.id, groupKey: kwRule.groupKey, nowMs: fakeNow + 95_000, nowDate: dayDate });
  assert.equal(kw1.allow, true);
  const kw2 = sched.evaluate({ cfg: baseCfg, triggerKind: 'keyword', role: 'carbon', voiceId: kwRule.id, groupKey: kwRule.groupKey, nowMs: fakeNow + 95_000 + 300_000, nowDate: dayDate });
  assert.equal(kw2.reason, 'keyword-cooldown');
  const kw3 = sched.evaluate({ cfg: baseCfg, triggerKind: 'keyword', role: 'carbon', voiceId: kwRule.id, groupKey: kwRule.groupKey, nowMs: fakeNow + 95_000 + 601_000, nowDate: dayDate });
  assert.equal(kw3.allow, true);

  // 5. 静音仍出字幕 & 专注模式全静默
  const mutedCfg = { ...baseCfg, voice: { ...baseCfg.voice, events: false } };
  const mutedEvt = sched.evaluate({ cfg: mutedCfg, triggerKind: 'event', role: 'gpt', voiceId: 'task-done-1', nowMs: fakeNow + 800_000, nowDate: dayDate });
  assert.equal(mutedEvt.allow, true);
  assert.equal(mutedEvt.playAudio, false);
  assert.equal(mutedEvt.showSubtitle, true);

  const focusCfg = { ...baseCfg, focusMode: true };
  const focusEvt = sched.evaluate({ cfg: focusCfg, triggerKind: 'easterEgg', role: 'neon', voiceId: 'dock-spinosaurus', nowMs: fakeNow + 805_000, nowDate: dayDate });
  assert.equal(focusEvt.allow, false);
  assert.equal(focusEvt.showSubtitle, false);
});

test('v0.9 Sidecar 语音包 Neon 兜底、路径安全、17 成就持久化与 12 彩蛋独立性回归', async () => {
  const { outPath: bundlePath, bytes: bundleBytes } = buildGeminekoBundle();
  assert.ok(bundleBytes < 760_000, `dist/gemineko-hive.js 体积超限: ${bundleBytes}`);

  const sb = createFakeSwarmSandbox();
  const fakeAudioDir = path.join(sb.root, 'repo-audio');
  const fakeNeonVoicesDir = path.join(fakeAudioDir, 'voices', 'neon');
  const fakeVoicePackDir = path.join(sb.root, 'user-voice-pack');
  const fakeSkinsDir = path.join(sb.root, 'user-skins');
  fs.mkdirSync(fakeNeonVoicesDir, { recursive: true });
  fs.writeFileSync(path.join(fakeAudioDir, 'startup-welcome.mp3'), Buffer.from('NEON-LEGACY-WELCOME'));
  fs.writeFileSync(path.join(fakeNeonVoicesDir, 'switch-in-1.mp3'), Buffer.from('NEON-SWITCH-IN-1'));

  const srv = await createHiveSidecarServer({
    port: 0,
    bundlePath,
    swarmDir: sb.swarmDir,
    appDataDirs: [sb.appDataDir],
    audioSourceDir: fakeAudioDir,
    voicePackDir: fakeVoicePackDir,
    skinsDir: fakeSkinsDir,
    themeConfigPath: path.join(sb.root, 'theme-config.json'),
    runtimeEndpointPath: path.join(sb.root, 'runtime-endpoint.json'),
    autoHealNativePatch: false,
    sideToken: 'test-v09-tok',
    enableCdp: false,
    disableNetwork: true,
    releaseBaseUrl: 'https://example.invalid/v0.9.0',
    fetchImpl: async () => ({
      ok: true,
      status: 200,
      arrayBuffer: async () => Buffer.alloc(128, 7).buffer,
    }),
    extractZipFn: async (_zip, dest) => {
      fs.mkdirSync(path.join(dest, 'claude'), { recursive: true });
      fs.writeFileSync(path.join(dest, 'manifest.json'), JSON.stringify({ version: '0.9.0' }));
      fs.writeFileSync(path.join(dest, 'claude', 'switch-in-1.mp3'), Buffer.from('CLAUDE-SWITCH-IN-1'));
    },
  });

  try {
    // 1. 路径穿越拦截
    const badVoicePath = await srv.inject({ url: '/gemineko-audio/voices/claude/..%2Fsecret.mp3' });
    assert.equal(badVoicePath.statusCode, 400);

    // 2. 语音包未安装前，请求 claude 音频透明回退 Neon 原声并带 Fallback 响应头
    const fbRes = await srv.inject({ url: '/gemineko-audio/voices/claude/switch-in-1.mp3' });
    assert.equal(fbRes.statusCode, 200);
    assert.equal(fbRes.headers['x-gemineko-voice-fallback'], 'neon');
    assert.equal(fbRes.text, 'NEON-SWITCH-IN-1');

    // 3. 触发语音包下载后，claude 请求直接命中 claude 独立音轨且不再触发 Neon fallback
    const dlRes = await srv.inject({
      method: 'POST',
      url: '/api/voice/download',
      headers: { 'X-Sidecar-Token': 'test-v09-tok', 'Content-Type': 'application/json' },
      body: '{}',
    });
    assert.equal(dlRes.statusCode, 200);
    assert.equal(dlRes.json().status.state, 'ready');

    const claudeRes = await srv.inject({ url: '/gemineko-audio/voices/claude/switch-in-1.mp3' });
    assert.equal(claudeRes.statusCode, 200);
    assert.equal(claudeRes.headers['x-gemineko-voice-fallback'], undefined);
    assert.equal(claudeRes.text, 'CLAUDE-SWITCH-IN-1');

    // 4. 成就系统已下线：原成就奖励全部零门槛直接穿戴与使用（不再 403 拦截）
    assert.equal(ACHIEVEMENT_SYSTEM_RETIRED, true);
    const equipCrownOk = await srv.inject({
      method: 'POST',
      url: '/api/achievements/equip',
      headers: { 'X-Sidecar-Token': 'test-v09-tok', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        activeSkin: 'crown',
        preset: 'neon-cream',
        wallpaperMode: 'builtin-night-nest',
        activeTitle: '星巢萌新',
      }),
    });
    assert.equal(equipCrownOk.statusCode, 200);
    assert.equal(equipCrownOk.json().config.voice.activeSkin, 'crown');
    assert.equal(equipCrownOk.json().config.preset, 'neon-cream');
    assert.equal(equipCrownOk.json().config.wallpaper.mode, 'builtin-night-nest');
    assert.equal(equipCrownOk.json().config.voice.activeTitle, '星巢萌新');
    assert.equal(equipCrownOk.json().config.widgetSlots['character-skin'], 'official-skin-crown');
    assert.equal(equipCrownOk.json().config.widgetSlots['stage-wallpaper'], 'official-wp-night-nest');
    assert.equal(equipCrownOk.json().config.widgetSlots['theme-atmosphere'], 'official-at-neon-cream');

    // 5. GET /api/achievements 与 POST /api/achievements/event 仅保留兼容接口：不再发放新成就，不改变 12 公开彩蛋状态
    const achGet = (await srv.inject({ url: '/api/achievements' })).json();
    assert.equal(achGet.retired, true);
    assert.equal(achGet.secretLines.length, 5);
    assert.deepEqual(achGet.rewards.skins.sort(), ['crown', 'default', 'pajama', 'ultimate']);
    assert.deepEqual(achGet.rewards.secretLines, ['secret-line-1', 'secret-line-2', 'secret-line-3', 'secret-line-4']);

    const postEvt = (payload) => srv.inject({
      method: 'POST',
      url: '/api/achievements/event',
      headers: { 'X-Sidecar-Token': 'test-v09-tok', 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    const convRes = (await postEvt({ type: 'conversation', delta: 1, hour: 3 })).json();
    assert.equal(convRes.retired, true);
    assert.deepEqual(convRes.newlyUnlocked, []);

    const intRes = (await postEvt({ type: 'intimacy', delta: 55 })).json();
    assert.equal(intRes.retired, true);
    assert.deepEqual(intRes.newlyUnlocked, []);

    assert.equal(equipCrownOk.json().config.easterEggs.unlocked.length, 0);
    assert.equal(PUBLIC_EASTER_EGG_IDS.size, 12);
    assert.equal(ACHIEVEMENT_CATALOG.length, 17);

    // 6. 验证兼容函数 evaluateAchievements 不再新增解锁，collectUnlockedRewards 始终全部开放
    const fullAch = evaluateAchievements({
      conversations: 1000,
      intimacyTotal: 500,
      hasSwarm: true,
    });
    assert.equal(fullAch.retired, true);
    assert.deepEqual(fullAch.newlyUnlocked, []);
    assert.equal(collectUnlockedRewards().presets.length, 6);
    assert.equal(collectUnlockedRewards().wallpapers.length, 4);

    // 7. 跨端抢麦接口 /api/voice/claim 与 ?role=sidecar SSE 分流回归（不污染 nativeClientCount）
    const claimRes = await srv.inject({
      method: 'POST',
      url: '/api/voice/claim',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ clientId: 'sidecar-test-1' }),
    });
    assert.equal(claimRes.statusCode, 200);
    assert.equal(claimRes.json().ok, true);
    assert.equal(claimRes.json().clientId, 'sidecar-test-1');
  } finally {
    await srv.close();
    fs.rmSync(sb.root, { recursive: true, force: true });
  }
});


test('左侧原生对话轮次导航栏恢复防误伤、4 档样式配置归一化与工坊接入回归', () => {
  // 1. 配置归一化：合法值保留，非法值回退 prism-capsule
  assert.equal(sanitizeHostThemeConfig({}).navigatorStyle, 'prism-capsule');
  for (const st of ['prism-capsule', 'star-motif', 'subtle-tint', 'native']) {
    assert.equal(sanitizeHostThemeConfig({ navigatorStyle: st }).navigatorStyle, st);
  }
  assert.equal(sanitizeHostThemeConfig({ navigatorStyle: 'invalid-style' }).navigatorStyle, 'prism-capsule');
  assert.equal('pawOutline' in sanitizeHostThemeConfig({ workbench: { pawOutline: true } }).workbench, false);

  // 2. 宿主运行时精准前景层叠保护、低视口响应式首页居中与 3 套轮次导航样式校验
  const runtimeSrc = buildHostThemeRuntimeSnippet();
  assert.match(runtimeSrc, /\[data-gk-fg="static"\]/);
  assert.match(runtimeSrc, /\[data-gk-fg="rel"\]/);
  assert.match(runtimeSrc, /function syncForegroundStacking\s*\(/);
  assert.doesNotMatch(runtimeSrc, /\[data-testid="conversation-view"\]\s*>\s*:not\(/);
  assert.doesNotMatch(runtimeSrc, /\.agy-home\s*>\s*:not\(/);
  assert.match(runtimeSrc, /@media\s*\(max-height:\s*820px\)/);
  assert.match(runtimeSrc, /function resolveHomeStageMountTarget\s*\(/);
  assert.match(runtimeSrc, /flexDirection/);
  assert.match(runtimeSrc, /data-gk-nav/);
  assert.doesNotMatch(runtimeSrc, /OUTLINE_FAB_ID|syncOutlineVisibility/);
  assert.match(runtimeSrc, /\[data-gk-nav="prism-capsule"\]/);
  assert.match(runtimeSrc, /\[data-gk-nav="star-motif"\]/);
  assert.match(runtimeSrc, /\[data-gk-nav="subtle-tint"\]/);
  assert.match(runtimeSrc, /\[data-testid="conversation-navigator-card"\]/);
  assert.doesNotMatch(runtimeSrc, /\[data-testid="conversation-navigator"\]\s*\{[^}]*display:\s*none/);

  // 3. 三视图素材全量 PNG 规范校验（不得混入 .jpg）
  const triviewDir = path.join(REPO_ROOT, 'assets', 'triviews');
  const triviewFiles = fs.readdirSync(triviewDir);
  assert.ok(triviewFiles.length >= 5);
  for (const fname of triviewFiles) {
    assert.match(fname, /\.png$/i, `assets/triviews/${fname} 必须为 PNG`);
    const header = fs.readFileSync(path.join(triviewDir, fname)).subarray(0, 8);
    assert.equal(header.toString('hex'), '89504e470d0a1a0a', `assets/triviews/${fname} 必须具备合法 PNG 魔数`);
  }

  // 4. 主题工坊下拉框接入校验
  const workshopSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/theme/theme-workshop.js'), 'utf8');
  assert.match(workshopSrc, /data-ws-field="navigatorStyle"/);
  for (const val of ['prism-capsule', 'star-motif', 'subtle-tint', 'native']) {
    assert.match(workshopSrc, new RegExp(`value="${val}"`));
  }
});

test('主窗口一键唤起原生侧栏、首页右侧留白直开与冷启首页语音防误触发回归', () => {
  const voiceRuntimeSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/cdp/host-voice-runtime.mjs'), 'utf8');
  assert.match(voiceRuntimeSrc, /__GEMINEKO_I18N_API__/);
  assert.match(voiceRuntimeSrc, /navigator\.language/);
  assert.match(voiceRuntimeSrc, /activityBaselineSynced/);
  assert.match(voiceRuntimeSrc, /function isHomePageView\s*\(/);

  const hostRuntimeSrc = buildHostThemeRuntimeSnippet();
  assert.match(hostRuntimeSrc, /async function openNativeSidecarWorkshop\s*\(/);
  assert.match(hostRuntimeSrc, /function findPluginsMenuTrigger\s*\(/);
  assert.match(hostRuntimeSrc, /function triggerMenuElement\s*\(/);
  assert.match(hostRuntimeSrc, /scrollIntoView/);
  assert.match(hostRuntimeSrc, /function openHomeRightWorkshop\s*\(/);
  assert.match(hostRuntimeSrc, /HOME_WORKSHOP_ID/);
  assert.match(hostRuntimeSrc, /SIDECAR_GUIDE_ID/);
  assert.match(hostRuntimeSrc, /gk-sidecar-focus-flash/);
  assert.match(hostRuntimeSrc, /gemineko:open-workshop/);
  assert.match(hostRuntimeSrc, /FIRST_RUN_HINT_KEY/);
  assert.match(hostRuntimeSrc, /\.gk-home-store-btn/);
  assert.match(hostRuntimeSrc, /data-c="store"/);
  assert.doesNotMatch(hostRuntimeSrc, /data-act="open-achievements"/);
  assert.match(hostRuntimeSrc, /data-act="open-skins"/);
  assert.doesNotMatch(hostRuntimeSrc, /WORKSHOP_MODAL_ID/);

  // 校验模板字符串生成出来的真实运行时正则（避免单反斜杠被模板吞掉）
  const generatedHostRuntime = buildHostThemeRuntimeSnippet({ server: 'http://127.0.0.1:1', token: 'test' });
  assert.doesNotMatch(generatedHostRuntime, /replace\(\/s\+\//);
  assert.doesNotMatch(generatedHostRuntime, /Geminekos\*Hive/);
  assert.match(generatedHostRuntime, /replace\(\/\\s\+\/g/);
  assert.match(generatedHostRuntime, /Gemineko\\s\*Hive/);

  const pluginMatch = generatedHostRuntime.match(/return \/\^([^\n]+)\$\/i\.test\(txt\);/);
  assert.ok(pluginMatch, '应能从生成运行时提取 Plugins 匹配正则');
  const pluginRe = new RegExp(`^${pluginMatch[1]}$`, 'i');
  assert.ok(pluginRe.test('Plugins'));
  assert.ok(pluginRe.test('猫窝插件'));

  const entryMatch = generatedHostRuntime.match(/const UNIFIED_SWARM_TAB_RE = \/\^([^\n]+)\$\/i;/);
  assert.ok(entryMatch, '应能从生成运行时提取基米窝菜单项匹配正则');
  const entryRe = new RegExp(`^${entryMatch[1]}$`, 'i');
  assert.ok(entryRe.test('Swarm'));
  assert.ok(entryRe.test('Gemineko Hive · 基米窝'));
  assert.ok(entryRe.test('基米窝'));
  assert.ok(entryRe.test('基米窝 · Swarm'));
  assert.equal(entryRe.test('Swarm Worker (reviewer)'), false);

  const workshopSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/theme/theme-workshop.js'), 'utf8');
  assert.match(workshopSrc, /gemineko:open-workshop/);
  assert.match(workshopSrc, /hasUserClosed/);
  assert.match(workshopSrc, /data-gn-embed/);
  assert.match(workshopSrc, /onWorkshopStateChange/);
  assert.match(workshopSrc, /getTab:\s*\(\)\s*=>/);
  assert.match(workshopSrc, /prev\s*===\s*0|10000/);
  assert.match(workshopSrc, /gn-engine-hub/);
  assert.match(workshopSrc, /gn-engine-card/);
  assert.match(workshopSrc, /import-smart/);
  assert.match(workshopSrc, /share-code/);
  assert.match(workshopSrc, /穿上好友 \/ 社区皮肤/);
  assert.match(workshopSrc, /打包分享我的皮肤/);
  assert.doesNotMatch(workshopSrc, /GitHub Raw \/ 本地 JSON/);

  const serverSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/sidecar/server.mjs'), 'utf8');
  assert.match(serverSrc, /tab:\s*String\(body\?\.tab\s*\|\|\s*''\)\.trim\(\)/);

  const cssSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/theme/gemineko-theme.css'), 'utf8');
  assert.match(cssSrc, /\.gn-primary-nav/);
  assert.match(cssSrc, /\.gn-nav-card/);
  assert.match(cssSrc, /\.gn-nav-card\.gn-store-cta/);
  assert.match(cssSrc, /\.gn-settings-quick-row/);
  assert.match(cssSrc, /data-gn-embed/);

  const sidecarRuntimeSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/theme/gemineko-runtime.js'), 'utf8');
  assert.match(sidecarRuntimeSrc, /gn-primary-nav/);
  assert.match(sidecarRuntimeSrc, /gn-nav-card/);
  assert.match(sidecarRuntimeSrc, /nav-hive/);
  assert.match(sidecarRuntimeSrc, /nav-store/);
  assert.match(sidecarRuntimeSrc, /nav-workshop/);
  assert.match(sidecarRuntimeSrc, /nav-widgets/);
  assert.match(sidecarRuntimeSrc, /蜂巢实况/);
  assert.match(sidecarRuntimeSrc, /主题商店/);
  assert.match(sidecarRuntimeSrc, /精细工坊/);
  assert.match(sidecarRuntimeSrc, /控件商店/);
  assert.doesNotMatch(sidecarRuntimeSrc, /🏆 成就皮肤/);
  assert.match(sidecarRuntimeSrc, /'embed'\)\s*===\s*'workshop'/);
  assert.match(sidecarRuntimeSrc, /function maybeAutoOpenWorkshopForEmptyState\s*\(/);
});

test('v0.9.4 Gemineko Theme Studio MCP：全控件槽位编译、Stdio 协议、0ms 实时热预览、口令往返与官方墙投稿准备', async () => {
  // 1. 静态文件与部署配置检查
  const mcpCfg = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'mcp_config.json'), 'utf8'));
  // server key 必须是短名 "studio"：宿主全名前缀 mcp_<plugin>_<serverKey>_ 才能为 14 个工具留出长度空间
  assert.ok(mcpCfg?.mcpServers?.studio);
  assert.equal(mcpCfg?.mcpServers?.['gemineko-theme-studio'], undefined);
  const skillMd = fs.readFileSync(path.join(REPO_ROOT, 'skills/gemineko-theme-studio/SKILL.md'), 'utf8');
  assert.match(skillMd, /theme_studio_get_spec/);
  assert.match(skillMd, /theme_studio_patch_theme/);
  assert.match(skillMd, /theme_studio_submit_to_wall/);

  const installPs1 = fs.readFileSync(path.join(REPO_ROOT, 'scripts/install-local.ps1'), 'utf8');
  assert.match(installPs1, /"mcp_config\.json"/);

  // 2. 控件白名单、驼峰归一化、危险 CSS 拦截与作用域编译校验
  assert.equal(THEME_CONTROL_CATALOG.length, 14);
  const ctrlSan = sanitizeThemeControls({
    'composer.card': {
      borderRadius: '20px',
      border: '1.5px solid rgba(56, 189, 248, 0.5)',
      background: 'javascript:alert(1)',
      unknownProp: 'red',
    },
    'unknown.widget': { background: '#000' },
  });
  assert.equal(ctrlSan.controls['composer.card']['border-radius'], '20px');
  assert.equal(ctrlSan.controls['composer.card'].background, undefined);
  assert.equal(ctrlSan.controls['unknown.widget'], undefined);
  assert.ok(ctrlSan.warnings.length >= 3);

  const compiled = compileControlsToCss('mcp-test-pack', ctrlSan.controls);
  assert.match(compiled, /html\[data-gk-theme\]\[data-gk-pack="mcp-test-pack"\] \.surface-composer-card/);
  assert.match(compiled, /border-radius: 20px !important;/);

  // 3. 启动独立 Sidecar 与真实 Stdio MCP 子进程执行全闭环端到端测试
  const sb = createFakeSwarmSandbox();
  const endpointPath = path.join(sb.root, 'runtime-endpoint.json');
  const srv = await createHiveSidecarServer({
    port: 0,
    appDataDirs: [sb.appDataDir],
    swarmDir: sb.swarmDir,
    bundlePath: path.join(REPO_ROOT, 'dist', 'gemineko-hive.js'),
    spritesSourceDir: path.join(REPO_ROOT, 'assets', 'sprites'),
    logoPngPath: path.join(REPO_ROOT, 'assets', 'logo.png'),
    themeConfigPath: path.join(sb.root, 'theme-config.json'),
    runtimeEndpointPath: endpointPath,
    autoHealNativePatch: false,
    themePacksDir: path.join(sb.root, 'installed-themes'),
    githubCachePath: path.join(sb.root, 'github-cache.json'),
    disableNetwork: true,
    sideToken: 'test-mcp-secret',
    enableCdp: false,
  });

  const child = spawn(process.execPath, [path.join(REPO_ROOT, 'src/mcp/theme-studio-server.mjs')], {
    stdio: ['pipe', 'pipe', 'pipe'],
    env: {
      ...process.env,
      GEMINEKO_RUNTIME_ENDPOINT: endpointPath,
    },
  });

  const pending = new Map();
  let stdoutBuf = '';
  child.stdout.setEncoding('utf8');
  child.stdout.on('data', (chunk) => {
    stdoutBuf += chunk;
    while (true) {
      const nl = stdoutBuf.indexOf('\n');
      if (nl === -1) break;
      const line = stdoutBuf.slice(0, nl).trim();
      stdoutBuf = stdoutBuf.slice(nl + 1);
      if (!line) continue;
      const msg = JSON.parse(line);
      if (msg.id !== undefined && pending.has(msg.id)) {
        const { resolve, reject } = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message || 'MCP error'));
        else resolve(msg.result);
      }
    }
  });

  let rpcSeq = 1;
  const rpcCall = (method, params = {}) => new Promise((resolve, reject) => {
    const id = rpcSeq++;
    const timer = setTimeout(() => {
      pending.delete(id);
      reject(new Error(`MCP RPC 超时: ${method}`));
    }, 5000);
    pending.set(id, {
      resolve: (res) => { clearTimeout(timer); resolve(res); },
      reject: (err) => { clearTimeout(timer); reject(err); },
    });
    child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n');
  });

  try {
    const initRes = await rpcCall('initialize', { protocolVersion: '2024-11-05', capabilities: {} });
    assert.equal(initRes.serverInfo.name, 'gemineko-theme-studio');
    child.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized', params: {} }) + '\n');

    const toolsRes = await rpcCall('tools/list');
    assert.equal(toolsRes.tools.length, 14);
    assert.ok(toolsRes.tools.some((t) => t.name === 'theme_studio_patch_theme'));
    assert.ok(toolsRes.tools.some((t) => t.name === 'theme_studio_list_widgets'));
    assert.ok(toolsRes.tools.some((t) => t.name === 'theme_studio_set_widget_slot'));
    assert.ok(toolsRes.tools.some((t) => t.name === 'theme_studio_validate_widget_pack'));
    assert.ok(toolsRes.tools.some((t) => t.name === 'theme_studio_export_widget_share'));
    assert.ok(toolsRes.tools.some((t) => t.name === 'sidecar_ensure_running'));
    assert.ok(toolsRes.tools.some((t) => t.name === 'antigravity_restart'));
    assert.ok(toolsRes.tools.some((t) => t.name === 'mobile_rpc'));

    const specCall = await rpcCall('tools/call', { name: 'theme_studio_get_spec', arguments: {} });
    const specData = JSON.parse(specCall.content[0].text);
    assert.equal(specData.sidecarOnline, true);
    assert.equal(specData.controlCount, 14);

    // 首次创建并实时热预览全控件皮肤
    const patch1 = await rpcCall('tools/call', {
      name: 'theme_studio_patch_theme',
      arguments: {
        id: 'cyber-glass-demo',
        name: '赛博天蓝玻璃',
        authorName: 'TestDesigner',
        scheme: 'dark',
        basePreset: 'starry-nest',
        controls: {
          'composer.card': {
            borderRadius: '22px',
            border: '1.5px solid rgba(56, 189, 248, 0.52)',
          },
          'message.codeBlock': {
            backgroundColor: 'rgba(12, 16, 30, 0.94)',
            border: '1px solid rgba(56, 189, 248, 0.35)',
          },
          'titlebar': {
            background: 'javascript:alert(1)',
          },
        },
      },
    });
    const patch1Data = JSON.parse(patch1.content[0].text);
    assert.equal(patch1Data.ok, true);
    assert.equal(patch1Data.liveHotReload, true);
    assert.ok(patch1Data.warnings.length >= 1);
    assert.match(patch1Data.compiledControlsCss, /\.surface-composer-card/);

    // 校验 Sidecar 运行时已经实时装配 compiledControlsCss
    const cfgAfterPatch1 = await srv.inject({ url: '/api/theme/config' });
    assert.equal(cfgAfterPatch1.json().config.activeThemePackId, 'cyber-glass-demo');
    assert.match(cfgAfterPatch1.json().config.activeThemePack.compiledControlsCss, /\.surface-composer-card/);

    // 第二轮增量微调，应保留 composer.card 和 message.codeBlock，新增 message.userBubble
    const patch2 = await rpcCall('tools/call', {
      name: 'theme_studio_patch_theme',
      arguments: {
        id: 'cyber-glass-demo',
        controls: {
          'message.userBubble': {
            borderRadius: '18px',
            border: '1px solid rgba(168, 85, 247, 0.48)',
          },
        },
      },
    });
    const patch2Data = JSON.parse(patch2.content[0].text);
    assert.equal(patch2Data.ok, true);
    assert.ok(patch2Data.customizedControlIds.includes('composer.card'));
    assert.ok(patch2Data.customizedControlIds.includes('message.codeBlock'));
    assert.ok(patch2Data.customizedControlIds.includes('message.userBubble'));

    // 校验 & 导出 GHIVE1 口令并验证 controls 无损往返
    const valCall = await rpcCall('tools/call', { name: 'theme_studio_validate_pack', arguments: {} });
    const valData = JSON.parse(valCall.content[0].text);
    assert.equal(valData.ok, true);
    assert.equal(valData.customizedControlCount, 3);

    const expCall = await rpcCall('tools/call', {
      name: 'theme_studio_export_share',
      arguments: { saveToFile: true, outputDir: path.join(sb.root, 'exports') },
    });
    const expData = JSON.parse(expCall.content[0].text);
    assert.equal(expData.ok, true);
    assert.ok(expData.shareCode.startsWith('GHIVE1:'));
    assert.ok(fs.existsSync(expData.savedFilePath));
    const decodedShare = decodeThemeShareCode(expData.shareText);
    assert.equal(decodedShare.ok, true);
    assert.equal(decodedShare.pack.controls['composer.card']['border-radius'], '22px');
    assert.equal(decodedShare.pack.controls['message.userBubble']['border-radius'], '18px');

    // 官方墙投稿准备与未确认防护
    const subPrep = await rpcCall('tools/call', {
      name: 'theme_studio_submit_to_wall',
      arguments: { mode: 'prepare', highlights: '测试全控件热预览主题' },
    });
    const subPrepData = JSON.parse(subPrep.content[0].text);
    assert.equal(subPrepData.ok, true);
    assert.ok(subPrepData.prefillUrl.includes('theme-submission'));
    assert.match(subPrepData.issueBody, /GHIVE1:/);
    assert.match(subPrepData.issueBody, /composer\.card/);

    const subGuard = await rpcCall('tools/call', {
      name: 'theme_studio_submit_to_wall',
      arguments: { mode: 'gh_issue', confirmPublish: false },
    });
    assert.equal(subGuard.isError, true);

    // 一键开新会话调用 MCP 事件透传 prompt 与 newChat 字段校验
    const mcpEvtRes = await srv.inject({
      method: 'POST',
      url: '/api/theme/event',
      headers: { 'x-sidecar-token': 'test-mcp-secret', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'launch-mcp-studio',
        source: 'sidecar',
        newChat: true,
        prompt: '请使用 Gemineko Theme Studio MCP 帮我定制皮肤：',
      }),
    });
    assert.equal(mcpEvtRes.statusCode, 200);
    assert.equal(mcpEvtRes.json().event.type, 'launch-mcp-studio');
    assert.equal(mcpEvtRes.json().event.newChat, true);
    assert.match(mcpEvtRes.json().event.prompt, /Gemineko Theme Studio MCP/);

    const generatedHost = buildHostThemeRuntimeSnippet({ server: 'http://127.0.0.1:1', token: 't' });
    assert.match(generatedHost, /async function handleLaunchMcpStudio\s*\(/);
    assert.match(generatedHost, /launch-mcp-studio/);

    const workshopSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/theme/theme-workshop.js'), 'utf8');
    assert.match(workshopSrc, /gn-mcp-banner/);
    assert.match(workshopSrc, /launch-mcp-studio/);
    assert.match(workshopSrc, /一键开新会话 · 召唤 AI 捏皮肤/);

    const cssSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/theme/gemineko-theme.css'), 'utf8');
    assert.match(cssSrc, /\.gn-mcp-banner/);
    assert.match(cssSrc, /\.gn-pill\.gn-mcp-cta/);

    // 切回官方旗舰版
    const resetCall = await rpcCall('tools/call', {
      name: 'theme_studio_reset_or_switch',
      arguments: { packId: 'official-gemineko' },
    });
    const resetData = JSON.parse(resetCall.content[0].text);
    assert.equal(resetData.ok, true);
    assert.equal(resetData.activeThemePackId, 'official-gemineko');
  } finally {
    try { child.stdin.end(); child.kill(); } catch {}
    await srv.close();
    fs.rmSync(sb.root, { recursive: true, force: true });
  }
});

test('开源赞助、双赞赏码与原创主题定制配置完整且合规', () => {
  assert.equal(BRAND_META.sponsor?.afdianUrl, 'https://ifdian.net/a/sophialin');
  assert.equal(BRAND_META.sponsor?.customUrl, 'https://github.com/AEmbers/gemineko-hive#sponsor-and-custom');
  assert.equal(BRAND_META.sponsor?.qqGroup, '973540084');
  assert.match(BRAND_META.sponsor?.qqGroupJoinUrl || '', /^https:\/\/qm\.qq\.com\/cgi-bin\/qm\/qr\?/);
  assert.equal(BRAND_META.sponsor?.qq, '1262190593');
  assert.equal(BRAND_META.sponsor?.email, '1262190593@qq.com');

  const fundingPath = path.join(REPO_ROOT, '.github', 'FUNDING.yml');
  assert.ok(fs.existsSync(fundingPath), '缺少 .github/FUNDING.yml');
  const fundingText = fs.readFileSync(fundingPath, 'utf8');
  assert.match(fundingText, /https:\/\/ifdian\.net\/a\/sophialin/);
  assert.match(fundingText, /#sponsor-and-custom/);

  for (const imgName of ['wechat-sponsor.jpg', 'alipay-sponsor.jpg']) {
    const imgPath = path.join(REPO_ROOT, 'docs', 'sponsor', imgName);
    assert.ok(fs.existsSync(imgPath), `缺少赞赏码图片 ${imgName}`);
    assert.ok(fs.statSync(imgPath).size > 10_000, `赞赏码图片 ${imgName} 过小`);
  }

  const readmeText = fs.readFileSync(path.join(REPO_ROOT, 'README.md'), 'utf8');
  assert.match(readmeText, /id="sponsor-and-custom"/);
  assert.match(readmeText, /https:\/\/ifdian\.net\/a\/sophialin/);
  assert.match(readmeText, /https:\/\/qm\.qq\.com\/cgi-bin\/qm\/qr\?/);
  assert.match(readmeText, /docs\/sponsor\/wechat-sponsor\.jpg/);
  assert.match(readmeText, /docs\/sponsor\/alipay-sponsor\.jpg/);
  assert.match(readmeText, /Google Antigravity/);
  assert.match(readmeText, /DSH/);
  assert.match(readmeText, /973540084/);
  assert.match(readmeText, /1262190593@qq\.com/);
  assert.match(readmeText, /CC BY-NC-SA 4\.0/);

  const workshopText = fs.readFileSync(path.join(REPO_ROOT, 'src', 'theme', 'theme-workshop.js'), 'utf8');
  assert.match(workshopText, /gn-store-footer-actions/);
  assert.match(workshopText, /💖 爱发电/);
  assert.match(workshopText, /🎨 主题定制 \/ 赞赏/);
});

test('新版 transcript.jsonl 最终纯文本回复解析与底栏模型选择器同步 (#22)', () => {
  // 1. 验证新版 PLANNER_RESPONSE + content 最终回复不再被跳过，清空残留工具名并恢复 turnSignature
  const sb = createFakeSwarmSandbox();
  try {
    const logPath = path.join(sb.convDir, '.system_generated', 'logs', 'transcript.jsonl');
    const now = Date.now();
    const lines = [
      JSON.stringify({
        step_index: 1,
        type: 'PLANNER_RESPONSE',
        created_at: new Date(now - 5000).toISOString(),
        model: 'gemini-4-hydrogen-high',
        tool_calls: [{ name: 'run_command' }],
      }),
      JSON.stringify({
        step_index: 2,
        type: 'PLANNER_RESPONSE',
        created_at: new Date(now - 2000).toISOString(),
        model: 'gemini-4-hydrogen-high',
        content: '全部命令执行完毕，测试全绿。',
      }),
    ];
    fs.writeFileSync(logPath, `${lines.join('\n')}\n`, 'utf8');

    const freshInfo = readConversationLiveActivity(sb.convDir, now);
    assert.ok(freshInfo);
    assert.equal(freshInfo.role, 'hydrogen');
    assert.equal(freshInfo.lastTool, '');
    assert.equal(freshInfo.turnCompleted, true);
    assert.ok(freshInfo.turnSignature.startsWith(`${sb.convId}:`));
    assert.ok(freshInfo.turnCompletedAt.length > 0);

    // 超过活跃窗口进入待机时，即使最后一条是工具调用也不应残留工具名
    fs.writeFileSync(logPath, `${lines[0]}\n`, 'utf8');
    const idleInfo = readConversationLiveActivity(sb.convDir, now + 120_000);
    assert.ok(idleInfo);
    assert.equal(idleInfo.active, false);
    assert.equal(idleInfo.lastTool, '');
    assert.equal(idleInfo.turnCompleted, false);
  } finally {
    fs.rmSync(sb.root, { recursive: true, force: true });
  }

  // 2. 验证底栏模型选择器文本解析（支持英文、汉化、猫娘化前缀与无效占位符过滤）
  assert.deepEqual(parseHostSelectedModel('Orchestrator Gemini 4 Neon High'), {
    role: 'neon',
    model: 'Gemini 4 Neon High',
    isOrchestrator: true,
  });
  assert.deepEqual(parseHostSelectedModel('总管编排喵 Gemini 4 Neon High'), {
    role: 'neon',
    model: 'Gemini 4 Neon High',
    isOrchestrator: true,
  });
  assert.deepEqual(parseHostSelectedModel('编排模式 Gemini 4 Carbon (High)'), {
    role: 'carbon',
    model: 'Gemini 4 Carbon (High)',
    isOrchestrator: true,
  });
  assert.deepEqual(parseHostSelectedModel('Gemini 4 Hydrogen'), {
    role: 'hydrogen',
    model: 'Gemini 4 Hydrogen',
    isOrchestrator: false,
  });
  assert.deepEqual(parseHostSelectedModel('Claude Sonnet 5.5 High'), {
    role: 'claude',
    model: 'Claude Sonnet 5.5 High',
    isOrchestrator: false,
  });
  assert.deepEqual(parseHostSelectedModel('GPT-6.2 Sol'), {
    role: 'gpt',
    model: 'GPT-6.2 Sol',
    isOrchestrator: false,
  });
  assert.equal(parseHostSelectedModel('Select model'), null);
  assert.equal(parseHostSelectedModel('Models'), null);
  assert.equal(parseHostSelectedModel(''), null);

  // 3. 验证有效状态合并 4 大核心场景
  const hostNeon = parseHostSelectedModel('总管编排喵 Gemini 4 Neon High');
  const hostClaude = parseHostSelectedModel('Claude Sonnet 5.5 High');
  const nowIso = new Date().toISOString();

  // 场景 A：待机态，底栏选 4n 覆盖日志里的氢基米 + run_command
  const effIdle = resolveEffectiveDockActivity(
    {
      active: false,
      phase: 'idle',
      phaseLabel: '待机中',
      action: 'idle',
      actionLabel: '打盹摸鱼',
      role: 'hydrogen',
      model: 'gemini-4-hydrogen-high',
      lastTool: 'run_command',
      spriteFile: 'hydrogen-idle.png',
      updatedAt: nowIso,
    },
    hostNeon,
    { hasDomCancelButton: false },
  );
  assert.equal(effIdle.role, 'neon');
  assert.equal(effIdle.model, 'Gemini 4 Neon High');
  assert.equal(effIdle.spriteFile, 'neon-idle.png');
  assert.equal(effIdle.lastTool, '');
  assert.equal(effIdle.active, false);

  // 场景 B：回合刚完成（仍在 45s 窗口内但无取消按钮），立即回切底栏 4n 待机
  const effFinished = resolveEffectiveDockActivity(
    {
      active: true,
      turnCompleted: true,
      phase: 'executor',
      phaseLabel: '执行模式',
      action: 'thinking',
      actionLabel: '思考中',
      role: 'hydrogen',
      model: 'gemini-4-hydrogen-high',
      lastTool: '',
      spriteFile: 'hydrogen-thinking.png',
      updatedAt: nowIso,
    },
    hostNeon,
    { hasDomCancelButton: false },
  );
  assert.equal(effFinished.active, false);
  assert.equal(effFinished.role, 'neon');
  assert.equal(effFinished.spriteFile, 'neon-idle.png');

  // 场景 C：正在生成中（有取消按钮），保持日志里真实执行模型氢基米不被底栏 4n 覆盖
  const effRunning = resolveEffectiveDockActivity(
    {
      active: true,
      turnCompleted: false,
      phase: 'executor',
      phaseLabel: '执行模式',
      action: 'running',
      actionLabel: '跑终端中',
      role: 'hydrogen',
      model: 'gemini-4-hydrogen-high',
      lastTool: 'run_command',
      spriteFile: 'hydrogen-running.png',
      updatedAt: nowIso,
    },
    hostNeon,
    { hasDomCancelButton: true },
  );
  assert.equal(effRunning.active, true);
  assert.equal(effRunning.role, 'hydrogen');
  assert.equal(effRunning.spriteFile, 'hydrogen-running.png');
  assert.equal(effRunning.lastTool, 'run_command');

  // 场景 D：用户手动切换底栏模型（晚于日志更新时间且未在生成），立即切换立绘
  const effSwitched = resolveEffectiveDockActivity(
    {
      active: true,
      turnCompleted: false,
      phase: 'executor',
      role: 'hydrogen',
      model: 'gemini-4-hydrogen-high',
      lastTool: 'run_command',
      spriteFile: 'hydrogen-running.png',
      updatedAt: new Date(Date.now() - 5000).toISOString(),
    },
    hostClaude,
    { hasDomCancelButton: false, hostModelSwitchedAt: Date.now() },
  );
  assert.equal(effSwitched.role, 'claude');
  assert.equal(effSwitched.spriteFile, 'claude-idle.png');
  assert.equal(effSwitched.lastTool, '');

  // 4. 验证注入脚本包含新函数且通过 V8 语法检查
  const overlayScript = buildCdpOverlayScript('http://127.0.0.1:19876', '');
  assert.match(overlayScript, /parseHostSelectedModel/);
  assert.match(overlayScript, /resolveEffectiveDockActivity/);
  new vm.Script(overlayScript, { filename: 'gemineko-overlay-model-sync.js' });
});

test('主窗口与彩蛋字幕气泡全场景精准定位回归（右停靠 Dock / ask_question / 首页角色 / 防折行 / 星钻实时重测）', () => {
  function createBubbleMockEnv({ vw = 1280, vh = 800 } = {}) {
    const byId = new Map();
    const selectors = new Map();
    const bodyChildren = [];
    const timers = [];
    let nextTimerId = 1;

    function makeClassList(initial = []) {
      const set = new Set(initial);
      return {
        add(...cls) { cls.forEach((c) => c && set.add(c)); },
        remove(...cls) { cls.forEach((c) => set.delete(c)); },
        toggle(c, force) {
          if (force === undefined) {
            if (set.has(c)) { set.delete(c); return false; }
            set.add(c); return true;
          }
          if (force) set.add(c); else set.delete(c);
          return Boolean(force);
        },
        contains(c) { return set.has(c); },
      };
    }

    function makeEl(tag, opts = {}) {
      const props = new Map();
      const attrs = new Map();
      const children = [];
      let rect = opts.rect || { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 };
      const el = {
        tagName: String(tag || 'div').toUpperCase(),
        id: opts.id || '',
        className: opts.className || '',
        classList: makeClassList((opts.className || '').split(/\s+/).filter(Boolean)),
        dataset: {},
        style: {
          left: '',
          top: '',
          visibility: '',
          setProperty(k, v) { props.set(k, String(v)); },
          getPropertyValue(k) { return props.get(k) || ''; },
          removeProperty(k) { props.delete(k); },
        },
        isConnected: opts.connected !== false,
        parentElement: opts.parent || null,
        children,
        textContent: '',
        innerHTML: '',
        offsetWidth: opts.offsetWidth || 220,
        offsetHeight: opts.offsetHeight || 40,
        setRect(next) { rect = next; },
        getBoundingClientRect() {
          if (typeof opts.getRect === 'function') return opts.getRect(el);
          return rect;
        },
        appendChild(child) {
          child.parentElement = el;
          child.isConnected = true;
          children.push(child);
          return child;
        },
        prepend(child) {
          child.parentElement = el;
          child.isConnected = true;
          children.unshift(child);
          return child;
        },
        remove() {
          el.isConnected = false;
          const idx = bodyChildren.indexOf(el);
          if (idx >= 0) bodyChildren.splice(idx, 1);
        },
        querySelector(sel) { return opts.queryMap?.[sel] || null; },
        querySelectorAll(sel) { return opts.queryAllMap?.[sel] || []; },
        closest(sel) { return opts.closestMap?.[sel] || null; },
        addEventListener() {},
        removeEventListener() {},
        setAttribute(k, v) { attrs.set(k, String(v)); },
        getAttribute(k) { return attrs.get(k) || null; },
        removeAttribute(k) { attrs.delete(k); },
      };
      return el;
    }

    const head = makeEl('head');
    const body = makeEl('body');
    body.appendChild = (child) => {
      child.parentElement = body;
      child.isConnected = true;
      bodyChildren.push(child);
      return child;
    };
    const docEl = makeEl('html');

    let nextBubbleMeasure = null;
    const doc = {
      head,
      body,
      documentElement: docEl,
      getElementById(id) { return byId.get(id) || null; },
      querySelector(sel) { return selectors.get(sel) || null; },
      querySelectorAll(sel) {
        if (sel.includes('.gk-speech-bubble')) {
          return bodyChildren.filter((c) => String(c.className).includes('gk-speech-bubble'));
        }
        if (sel.includes('.gk-egg-crystal-bubble')) {
          return bodyChildren.filter((c) => String(c.className).includes('gk-egg-crystal-bubble'));
        }
        return selectors.get(sel) ? [selectors.get(sel)] : [];
      },
      createElement(tag) {
        const created = makeEl(tag, {
          connected: false,
          getRect(self) {
            if (typeof nextBubbleMeasure === 'function') return nextBubbleMeasure(self);
            return { left: parseFloat(self.style.left) || 0, top: parseFloat(self.style.top) || 0, width: self.offsetWidth, height: self.offsetHeight, right: (parseFloat(self.style.left) || 0) + self.offsetWidth, bottom: (parseFloat(self.style.top) || 0) + self.offsetHeight };
          },
        });
        return created;
      },
      addEventListener() {},
      removeEventListener() {},
    };

    const win = {
      innerWidth: vw,
      innerHeight: vh,
      document: doc,
      localStorage: { getItem: () => null, setItem: () => {} },
      matchMedia: () => ({ matches: true, addEventListener: () => {} }),
      addEventListener() {},
      removeEventListener() {},
      getComputedStyle: () => ({ display: 'block', visibility: 'visible', opacity: '1' }),
      fetch: () => Promise.resolve({ ok: false, json: () => Promise.resolve(null) }),
      setTimeout(fn, ms) {
        const id = nextTimerId++;
        timers.push({ id, fn, ms: Number(ms) || 0, cleared: false });
        return id;
      },
      clearTimeout(id) {
        const t = timers.find((x) => x.id === id);
        if (t) t.cleared = true;
      },
      setInterval: () => 0,
      clearInterval() {},
      requestAnimationFrame: null,
      cancelAnimationFrame() {},
    };

    return {
      win,
      doc,
      byId,
      selectors,
      bodyChildren,
      makeEl,
      setBubbleMeasure(fn) { nextBubbleMeasure = fn; },
      runTimers(maxMs = Infinity) {
        for (const t of [...timers]) {
          if (!t.cleared && t.ms <= maxMs) {
            t.cleared = true;
            t.fn();
          }
        }
      },
    };
  }

  // 1. 测试主窗口 showSpeechBubble 全场景
  const env = createBubbleMockEnv({ vw: 1280, vh: 800 });
  const themeCode = buildHostThemeRuntimeSnippet() + '\ninitHostThemeSuite;';
  const initHostThemeSuite = vm.runInNewContext(themeCode, {
    window: env.win,
    document: env.doc,
    localStorage: env.win.localStorage,
    getComputedStyle: env.win.getComputedStyle,
    fetch: env.win.fetch,
    setTimeout: env.win.setTimeout,
    clearTimeout: env.win.clearTimeout,
    setInterval: env.win.setInterval,
    clearInterval: env.win.clearInterval,
    console,
    MutationObserver: class { observe() {} disconnect() {} },
    Math,
    Date,
    Number,
    String,
    Array,
    Object,
    Set,
    Map,
    JSON,
    encodeURIComponent,
    URL,
  });

  const suite = initHostThemeSuite({
    server: 'http://127.0.0.1:19876',
    token: 'tok',
    dockId: 'gemineko-cdp-composer-dock',
    initialConfig: { enabled: true },
    getActivity: () => ({ role: 'neon', active: false }),
  });

  // 场景 1：Dock 右停靠（is-right），猫本体在 [1120, 1220]，气泡与箭头必须对准猫头中心 1170（而非 Dock 左侧 900+110）
  const catRight = env.makeEl('div', {
    className: 'gk-dock-cat',
    rect: { left: 1120, top: 640, right: 1220, bottom: 740, width: 100, height: 100 },
  });
  const dockRight = env.makeEl('div', {
    id: 'gemineko-cdp-composer-dock',
    className: 'is-right',
    rect: { left: 900, top: 640, right: 1220, bottom: 740, width: 320, height: 100 },
    queryMap: { '.gk-dock-cat': catRight },
  });
  env.byId.set('gemineko-cdp-composer-dock', dockRight);

  suite.showSpeechBubble('右停靠测试字幕', 3000, { role: 'neon' });
  let bubble = env.bodyChildren.find((n) => String(n.className).includes('gk-speech-bubble'));
  assert.ok(bubble, '应渲染字幕气泡');
  // 宽 220，右边缘安全留白 12 -> left = 1280 - 220 - 12 = 1048；猫中心 1170 -> tailX = 1170 - 1048 = 122
  assert.equal(bubble.style.left, '1048px');
  assert.equal(bubble.style.top, '588px'); // 640 - 40 - 12
  assert.equal(bubble.style.getPropertyValue('--gk-tail-x'), '122px');
  assert.equal(bubble.classList.contains('is-below'), false);

  // 场景 2：靠右二次折行防砸穿（left=0 测高 38，移到右侧后重测变高 66 -> top 必须按 66 重新上移）
  env.setBubbleMeasure((self) => {
    const l = parseFloat(self.style.left) || 0;
    const h = l > 500 ? 66 : 38;
    return { left: l, top: parseFloat(self.style.top) || 0, width: 220, height: h, right: l + 220, bottom: (parseFloat(self.style.top) || 0) + h };
  });
  suite.showSpeechBubble('靠右长字幕防折行校验', 3000, { role: 'hydrogen' });
  bubble = env.bodyChildren.find((n) => String(n.className).includes('gk-speech-bubble'));
  assert.equal(bubble.style.top, '562px', '二次折行变高后 top 应同步上移至 640 - 66 - 12 = 562px');
  env.setBubbleMeasure(null);

  // 场景 3：ask_question 舞台激活导致 Dock 隐藏 -> 自动锚定思考小猫 .gk-ask-ponder-img，不掉到底部
  dockRight.classList.add('is-hidden');
  const ponderCat = env.makeEl('img', {
    className: 'gk-ask-ponder-img',
    rect: { left: 320, top: 410, right: 400, bottom: 490, width: 80, height: 80 },
  });
  const askStage = env.makeEl('div', {
    rect: { left: 300, top: 380, right: 900, bottom: 520, width: 600, height: 140 },
    queryMap: { '.gk-ask-ponder-img': ponderCat },
  });
  env.selectors.set('[data-gk-ask-stage="1"]', askStage);
  suite.showSpeechBubble('主人选哪个方案喵？', 3000, { role: 'claude' });
  bubble = env.bodyChildren.find((n) => String(n.className).includes('gk-speech-bubble'));
  // ponderCat 中心 360 -> left = 360 - 110 = 250，top = 410 - 40 - 12 = 358
  assert.equal(bubble.style.left, '250px');
  assert.equal(bubble.style.top, '358px');
  assert.equal(bubble.style.getPropertyValue('--gk-tail-x'), '110px');

  // 场景 4：首页舞台激活且 Dock 隐藏 -> 精准锚定对应角色（claude）按钮正上方
  env.selectors.delete('[data-gk-ask-stage="1"]');
  const claudeActor = env.makeEl('button', {
    className: 'gk-home-actor',
    rect: { left: 740, top: 470, right: 820, bottom: 560, width: 80, height: 90 },
  });
  const homeStage = env.makeEl('div', {
    id: 'gemineko-home-stage',
    rect: { left: 340, top: 440, right: 980, bottom: 580, width: 640, height: 140 },
    queryMap: { '.gk-home-actor[data-home-role="claude"]': claudeActor },
  });
  env.byId.set('gemineko-home-stage', homeStage);
  suite.showSpeechBubble('优雅审查就位喵', 3000, { role: 'claude' });
  bubble = env.bodyChildren.find((n) => String(n.className).includes('gk-speech-bubble'));
  assert.equal(bubble.style.left, '670px'); // 780 - 110
  assert.equal(bubble.style.top, '418px');  // 470 - 40 - 12

  // 场景 5：Dock 处于未定位 (0,0) 时被过滤，且锚点贴近顶部菜单栏（top = 34）时自动翻转 is-below 避开标题栏
  env.byId.delete('gemineko-home-stage');
  const topAnchor = env.makeEl('div', {
    rect: { left: 500, top: 34, right: 560, bottom: 70, width: 60, height: 36 },
  });
  suite.showSpeechBubble('贴顶自动下翻测试', 3000, { el: topAnchor, role: 'neon' });
  bubble = env.bodyChildren.find((n) => String(n.className).includes('gk-speech-bubble'));
  assert.equal(bubble.classList.contains('is-below'), true, '顶部空间不足 44px 时应翻转至下方');
  assert.equal(bubble.style.top, '82px', '应在锚点底部 70 + 12 = 82px 处弹出');

  suite.unmount();

  // 2. 测试首页星钻 10 连击「晶中梦呓」气泡 480ms 后实时重测 .gk-he-stage 与切页取消
  const eggEnv = createBubbleMockEnv({ vw: 1280, vh: 800 });
  const eggCode = buildHostEasterEggsRuntimeSnippet() + '\ninitHostEasterEggs;';
  const initHostEasterEggs = vm.runInNewContext(eggCode, {
    window: eggEnv.win,
    document: eggEnv.doc,
    localStorage: eggEnv.win.localStorage,
    getComputedStyle: eggEnv.win.getComputedStyle,
    fetch: eggEnv.win.fetch,
    setTimeout: eggEnv.win.setTimeout,
    clearTimeout: eggEnv.win.clearTimeout,
    setInterval: eggEnv.win.setInterval,
    clearInterval: eggEnv.win.clearInterval,
    console,
    MutationObserver: class { observe() {} disconnect() {} },
    Math,
    Date,
    Number,
    String,
    Array,
    Object,
    Set,
    Map,
    JSON,
    encodeURIComponent,
  });

  const eggApi = initHostEasterEggs({
    server: 'http://127.0.0.1:19876',
    token: 'tok',
    dockId: 'gemineko-cdp-composer-dock',
    initialConfig: { enabled: true, focusMode: false, easterEggs: { soundEnabled: false, unlocked: [] } },
    showSpeechBubble: () => {},
    spawnStardust: () => {},
  });

  const gemStage = eggEnv.makeEl('div', {
    className: 'gk-he-stage',
    rect: { left: 540, top: 220, right: 740, bottom: 420, width: 200, height: 200 },
  });
  const emblem = eggEnv.makeEl('div', {
    id: 'gemineko-home-emblem',
    rect: { left: 540, top: 220, right: 740, bottom: 420, width: 200, height: 200 },
    queryMap: { '.gk-he-stage': gemStage },
  });
  eggEnv.byId.set('gemineko-home-emblem', emblem);

  // 连续轻戳 10 下触发晶中梦呓
  for (let i = 0; i < 10; i++) {
    eggApi.onHomeEmblemTap({ el: emblem, x: 640, y: 320 });
  }
  // 在 480ms 延迟内模拟侧栏展开导致星钻右移至 [680, 880] 且上移至 top=180
  gemStage.setRect({ left: 680, top: 180, right: 880, bottom: 380, width: 200, height: 200 });
  eggEnv.runTimers(500);

  const crystalBubble = eggEnv.bodyChildren.find((n) => String(n.className).includes('gk-egg-crystal-bubble'));
  assert.ok(crystalBubble, '480ms 后应弹出晶中梦呓气泡');
  // 新中心 780，宽 220 -> left = 780 - 110 = 670；top = 180 - 40 - 12 = 128
  assert.equal(crystalBubble.style.left, '670px', '应按 480ms 后重测的最新星钻位置居中');
  assert.equal(crystalBubble.style.top, '128px', '应紧贴最新星钻尖顶上方');
  assert.equal(crystalBubble.style.getPropertyValue('--gk-tail-x'), '110px');

  // 跑完 6800ms 冷却后，再触发一次但在 480ms 前模拟切离首页（emblem 断开）-> 绝不弹孤儿气泡
  eggEnv.runTimers(8000);
  for (let i = 0; i < 10; i++) {
    eggApi.onHomeEmblemTap({ el: emblem, x: 780, y: 280 });
  }
  emblem.isConnected = false;
  eggEnv.byId.delete('gemineko-home-emblem');
  eggEnv.runTimers(500);
  const orphanBubble = eggEnv.bodyChildren.find((n) => String(n.className).includes('gk-egg-crystal-bubble'));
  assert.equal(orphanBubble, undefined, '切离首页后不应弹出孤儿晶中梦呓气泡');

  eggApi.unmount();
});

test('模型与推理区域 4 套反胶囊化全息新范式（含织星猫座）、抽卡、滚轮步进、汉化补全与原版无损还原回归', () => {
  // 1. 配置归一化：支持 4 套全息新范式 + native + 历史别名平滑迁移，非法值回退默认 constellation
  assert.equal(sanitizeHostThemeConfig({}).modelReasoningStyle, 'constellation');
  for (const st of ['constellation', 'astrolabe-arc', 'gravity-core', 'crystal-array', 'native']) {
    assert.equal(sanitizeHostThemeConfig({ modelReasoningStyle: st }).modelReasoningStyle, st);
  }
  assert.equal(sanitizeHostThemeConfig({ modelReasoningStyle: 'neko-astral' }).modelReasoningStyle, 'constellation');
  assert.equal(sanitizeHostThemeConfig({ modelReasoningStyle: 'crystal-glass' }).modelReasoningStyle, 'gravity-core');
  assert.equal(sanitizeHostThemeConfig({ modelReasoningStyle: 'horology-vernier' }).modelReasoningStyle, 'crystal-array');
  assert.equal(sanitizeHostThemeConfig({ modelReasoningStyle: 'tactical-card' }).modelReasoningStyle, 'crystal-array');
  assert.equal(sanitizeHostThemeConfig({ modelReasoningStyle: 'invalid-card' }).modelReasoningStyle, 'constellation');
  assert.equal(normalizeModelReasoningStyle('neko-astral'), 'constellation');
  assert.equal(normalizeModelReasoningStyle('horology-vernier'), 'crystal-array');
  assert.equal(MODEL_REASONING_STYLE_META.length, 5);
  assert.equal(GACHA_MODEL_REASONING_POOL.length, 4);

  // 2. 模型家族、推理档位与状态标签识别
  assert.equal(classifyModelFamily('Gemini 4 Neon 高 New'), 'neon');
  assert.equal(classifyModelFamily('Gemini 4 Carbon 中'), 'carbon');
  assert.equal(classifyModelFamily('Gemini 4 Argon 中'), 'argon');
  assert.equal(classifyModelFamily('Gemini 4 Hydrogen 高'), 'hydrogen');
  assert.equal(classifyModelFamily('Gemini 3.8 Flash 中 Leaving Soon'), 'flash');
  assert.equal(classifyModelFamily('总管编排喵 Gemini 4 Neon High'), 'orchestrator');
  assert.equal(classifyModelFamily('Claude Opus 5.5 中 New'), 'claude');
  assert.equal(classifyModelFamily('Claude Sonnet 5.5 中'), 'claude');
  assert.equal(classifyModelFamily('GPT-OSS 120B (Medium) Notice'), 'gpt');

  assert.equal(classifyEffortLevel('高', true), 'high');
  assert.equal(classifyEffortLevel('中', true), 'medium');
  assert.equal(classifyEffortLevel('低', true), 'low');
  assert.equal(classifyEffortLevel('极低', true), 'minimal');
  assert.equal(classifyEffortLevel('极高', true), 'xhigh');
  assert.equal(classifyEffortLevel('Extra High', true), 'xhigh');
  assert.equal(classifyEffortLevel('Gemini 4 Neon Extra High', false), 'xhigh');
  assert.equal(classifyEffortLevel('最高', true), 'max');
  assert.equal(classifyEffortLevel('Gemini 4 Neon High', false), 'high');
  assert.equal(classifyEffortLevel('GPT-OSS 120B (Medium)', false), 'medium');

  assert.equal(classifyModelStatusTag('New'), 'new');
  assert.equal(classifyModelStatusTag('上新'), 'new');
  assert.equal(classifyModelStatusTag('Leaving Soon'), 'leaving');
  assert.equal(classifyModelStatusTag('即将退场'), 'leaving');
  assert.equal(classifyModelStatusTag('Notice'), 'notice');

  // 3. 抽卡永不重复当前皮肤，且在 3 套有效美化池内
  for (const cur of GACHA_MODEL_REASONING_POOL) {
    const pick0 = pickNextGachaModelStyle(cur, () => 0);
    const pick1 = pickNextGachaModelStyle(cur, () => 0.99);
    assert.notEqual(pick0, cur);
    assert.notEqual(pick1, cur);
    assert.ok(GACHA_MODEL_REASONING_POOL.includes(pick0));
    assert.ok(GACHA_MODEL_REASONING_POOL.includes(pick1));
  }

  // 4. 汉化漏翻补全断言（Model / View Usage / New / Leaving Soon / Notice / 编排说明）
  assert.equal(translateHostText('Model', 'zh'), '模型');
  assert.equal(translateHostText('Model', 'neko-zh'), '模型与推理');
  assert.equal(translateHostText('View Usage', 'zh'), '查看配额与用量');
  assert.equal(translateHostText('View Usage', 'neko-zh'), '查看猫粮用量');
  assert.equal(translateHostText('Leaving Soon', 'zh'), '即将下线');
  assert.equal(translateHostText('Leaving Soon', 'neko-zh'), '即将退场');
  assert.equal(translateHostText('New', 'zh'), '上新');
  assert.equal(translateHostText('Notice', 'zh'), '提示');
  assert.match(
    translateHostText('Offloads routine steps to a faster executor. Same quality, fewer tokens used.', 'neko-zh'),
    /猫粮|执行喵/,
  );

  // 5. 去人物纯彩钻 PNG 合法性、内联 Data URI 与滑块档位映射/锁定边界校验
  const gemPngPath = path.join(REPO_ROOT, 'assets/sprites/reasoning-star-gem.png');
  assert.ok(fs.existsSync(gemPngPath), '去人物纯彩钻 reasoning-star-gem.png 必须存在');
  const gemBuf = fs.readFileSync(gemPngPath);
  assert.equal(gemBuf.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', 'reasoning-star-gem.png 必须具备合法 PNG 魔数');
  assert.equal(gemBuf[25], 6, 'reasoning-star-gem.png 必须为 RGBA (colorType=6) 透明通道 PNG');
  assert.match(loadReasoningStarGemDataUri(), /^data:image\/png;base64,/);

  assert.deepEqual(EFFORT_ORDER, ['minimal', 'low', 'medium', 'high', 'xhigh', 'max']);
  assert.equal(formatEffortLabel('high', true), '高');
  assert.equal(formatEffortLabel('high', false), 'High');
  assert.equal(formatEffortLabel('xhigh', true), '极高');
  assert.equal(formatEffortLabel('xhigh', false), 'Extra High');
  assert.equal(translateHostText('Thinking effort', 'zh'), '思考深度');
  assert.equal(translateHostText('Extra High', 'zh'), '极高');
  const neonInfo = parseModelTriggerInfo('Gemini 4 Neon 高');
  assert.equal(neonInfo.family, 'neon');
  assert.equal(neonInfo.effort, 'high');
  assert.equal(neonInfo.locked, false);
  assert.equal(neonInfo.modelBaseName, 'Gemini 4 Neon');
  const gptInfo = parseModelTriggerInfo('GPT-OSS 120B (Medium)');
  assert.equal(gptInfo.family, 'gpt');
  assert.equal(gptInfo.effort, 'medium');
  assert.equal(gptInfo.locked, true);
  const orchInfo = parseModelTriggerInfo('总管编排喵 Gemini 4 Neon High');
  assert.equal(orchInfo.isOrchestrator, true);
  assert.equal(orchInfo.locked, true);

  assert.equal(resolveSliderRatio(['low', 'medium', 'high'], 'low'), 0);
  assert.equal(resolveSliderRatio(['low', 'medium', 'high'], 'medium'), 50);
  assert.equal(resolveSliderRatio(['low', 'medium', 'high'], 'high'), 100);
  assert.equal(resolveEffortFromRatio(['low', 'medium', 'high'], 0.05), 'low');
  assert.equal(resolveEffortFromRatio(['low', 'medium', 'high'], 0.52), 'medium');
  assert.equal(resolveEffortFromRatio(['low', 'medium', 'high'], 0.95), 'high');
  assert.equal(stepEffortLevel(['low', 'medium', 'high'], 'low', 1), 'medium');
  assert.equal(stepEffortLevel(['low', 'medium', 'high'], 'high', 1), 'high');
  assert.equal(stepEffortLevel(['low', 'medium', 'high'], 'high', -1), 'medium');
  // 磁吸极角与经典镜像北斗七星（原第5/4/3/2颗镜像一路升高）欧氏邻近预选断言
  assert.equal(resolveAstrolabeEffortFromPoint(['low', 'medium', 'high'], -70, -40), 'low');
  assert.equal(resolveAstrolabeEffortFromPoint(['low', 'medium', 'high'], 0, -80), 'medium');
  assert.equal(resolveAstrolabeEffortFromPoint(['low', 'medium', 'high'], 70, -40), 'high');
  assert.equal(resolveConstellationEffortFromPoint(['low', 'medium', 'high', 'xhigh'], 106, 92), 'low');
  assert.equal(resolveConstellationEffortFromPoint(['low', 'medium', 'high', 'xhigh'], 122, 66), 'medium');
  assert.equal(resolveConstellationEffortFromPoint(['low', 'medium', 'high', 'xhigh'], 162, 48), 'high');
  assert.equal(resolveConstellationEffortFromPoint(['low', 'medium', 'high', 'xhigh'], 208, 32), 'xhigh');

  // 严格按模型真实档位区分：Neon / Hydrogen / Helium 支持 4 档（含 xhigh/Extra），其余可调模型严格 3 档
  assert.deepEqual(resolveDefaultModelLevels(parseModelTriggerInfo('Gemini 4 Neon 高')), ['low', 'medium', 'high', 'xhigh']);
  assert.deepEqual(resolveDefaultModelLevels(parseModelTriggerInfo('Gemini Neon Extra')), ['low', 'medium', 'high', 'xhigh']);
  assert.deepEqual(resolveDefaultModelLevels(parseModelTriggerInfo('Gemini 4 Carbon 中')), ['low', 'medium', 'high']);
  assert.deepEqual(resolveDefaultModelLevels(parseModelTriggerInfo('Gemini Carbon 中')), ['low', 'medium', 'high']);
  assert.deepEqual(resolveDefaultModelLevels(parseModelTriggerInfo('Gemini 4 Argon 中')), ['low', 'medium', 'high']);
  assert.deepEqual(resolveDefaultModelLevels(parseModelTriggerInfo('Gemini 4 Hydrogen 高')), ['low', 'medium', 'high', 'xhigh']);
  assert.deepEqual(resolveDefaultModelLevels(parseModelTriggerInfo('Gemini Hydrogen Extra')), ['low', 'medium', 'high', 'xhigh']);
  assert.deepEqual(resolveDefaultModelLevels(parseModelTriggerInfo('Gemini Helium (Extra)')), ['low', 'medium', 'high', 'xhigh']);
  assert.deepEqual(resolveDefaultModelLevels(parseModelTriggerInfo('Gemini 3.8 Flash 中')), ['low', 'medium', 'high']);
  assert.deepEqual(resolveDefaultModelLevels(parseModelTriggerInfo('Claude Opus 5.5 中')), ['low', 'medium', 'high']);
  assert.deepEqual(resolveDefaultModelLevels(parseModelTriggerInfo('Claude Sonnet 5.5 中')), ['low', 'medium', 'high']);
  assert.deepEqual(resolveDefaultModelLevels(parseModelTriggerInfo('Gemini 2.5 Pro 中')), ['low', 'medium', 'high']);

  // 6. 运行时脚本与完整 CDP 注入脚本通过 V8 语法编译，包含织星猫座等 4 套全息形态、纯彩钻与滚轮磁吸
  const mrSnippet = buildHostModelReasoningRuntimeSnippet();
  assert.match(mrSnippet, /replace\(\/\\s\+\/g/);
  assert.match(mrSnippet, /resolveDefaultModelLevels/);
  assert.match(mrSnippet, /gemineko-reasoning-pill-trigger/);
  assert.match(mrSnippet, /gemineko-reasoning-slider-pop/);
  assert.match(mrSnippet, /data-gk-mr-silent-switch/);
  assert.match(mrSnippet, /data:image\/png;base64,/);
  assert.match(mrSnippet, /data-gk-paradigm="constellation"/);
  assert.match(mrSnippet, /data-gk-paradigm="astrolabe-arc"/);
  assert.match(mrSnippet, /data-gk-paradigm="gravity-core"/);
  assert.match(mrSnippet, /data-gk-paradigm="crystal-array"/);
  assert.doesNotMatch(mrSnippet, /data-gk-paradigm="horology-vernier"/);
  assert.match(mrSnippet, /is-primary-ascended/);
  assert.match(mrSnippet, /\[data-effort="low"\].is-lit/);
  assert.match(mrSnippet, /\[data-effort="medium"\].is-lit/);
  assert.match(mrSnippet, /\[data-effort="high"\].is-lit/);
  assert.match(mrSnippet, /sliderPinned/);
  assert.match(mrSnippet, /emitMagneticWave/);
  assert.match(mrSnippet, /handleWheelStep/);
  assert.match(mrSnippet, /gk-mr-usage-meter/);
  new vm.Script(`(() => { ${mrSnippet} })()`, { filename: 'gemineko-model-reasoning-runtime.js' });

  const fullOverlay = buildCdpOverlayScript('http://127.0.0.1:19876', '');
  assert.match(fullOverlay, /initHostModelReasoningEngine/);
  new vm.Script(fullOverlay, { filename: 'gemineko-overlay-with-model-reasoning.js' });

  // 7. Sidecar 静态路由白名单、快切归并、主题工坊 4 连抽卡与 native 无损放行校验
  const serverSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/sidecar/server.mjs'), 'utf8');
  assert.match(serverSrc, /reasoning-star-gem\.png/);
  const workshopSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/theme/theme-workshop.js'), 'utf8');
  assert.match(workshopSrc, /data-ws-field="modelReasoningStyle"/);
  assert.match(workshopSrc, /data-ws-act="roll-model-style"/);
  assert.match(workshopSrc, /北斗星穹/);
  assert.match(workshopSrc, /星穹星盘弧/);
  assert.match(workshopSrc, /引力共振环/);
  assert.match(workshopSrc, /算力晶簇阵/);
  assert.doesNotMatch(workshopSrc, /精密光学游标/);
  const themeSrc = buildHostThemeRuntimeSnippet();
  assert.match(themeSrc, /data-gk-model-style/);
  assert.match(themeSrc, /data-act="open-widgets"/);
  assert.doesNotMatch(themeSrc, /data-mr-style="constellation"/, '推理新形态按钮应从快切拆出并归位至「🧩 控件包」');
  assert.equal(DEFAULT_HOST_THEME_CONFIG.modelReasoningAlwaysOn, false);
  assert.equal(sanitizeHostThemeConfig({ modelReasoningAlwaysOn: true }).modelReasoningAlwaysOn, true);
  assert.equal(sanitizeHostThemeConfig({ modelReasoningAlwaysOn: false }).modelReasoningAlwaysOn, false);
  assert.match(workshopSrc, /data-ws-bool="modelReasoningAlwaysOn"/);
  assert.match(workshopSrc, /data-ws-spinner="role-motif"/);
  assert.match(themeSrc, /:not\(\[data-gk-model-style="native"\]\) \[data-testid="model-selector-trigger"\]/);

  // 8. 沙箱真实运行 initHostModelReasoningEngine：拦截一切 ReferenceError，校验触发器与 4 形态渲染完整无异常
  const createdById = new Map();
  const mockStore = new Map();
  const makeNode = (tagName) => {
    const attrs = new Map();
    const classes = new Set();
    const node = {
      nodeType: 1,
      tagName: String(tagName || 'DIV').toUpperCase(),
      id: '',
      textContent: '',
      _innerHTML: '',
      dataset: {},
      style: {},
      children: [],
      parentElement: null,
      nextElementSibling: null,
      offsetWidth: 280,
      classList: {
        add: (...cs) => cs.forEach((c) => classes.add(c)),
        remove: (...cs) => cs.forEach((c) => classes.delete(c)),
        contains: (c) => classes.has(c),
      },
      get innerHTML() { return this._innerHTML; },
      set innerHTML(v) { this._innerHTML = String(v || ''); },
      setAttribute(k, v) {
        if (k === 'id') this.id = String(v);
        attrs.set(k, String(v));
      },
      getAttribute(k) {
        if (k === 'id') return this.id || null;
        return attrs.has(k) ? attrs.get(k) : null;
      },
      removeAttribute(k) { attrs.delete(k); },
      addEventListener() {},
      removeEventListener() {},
      appendChild(child) {
        child.parentElement = this;
        this.children.push(child);
        if (child.id) createdById.set(child.id, child);
        return child;
      },
      insertAdjacentElement(pos, child) {
        if (pos === 'beforebegin' && this.parentElement) {
          child.parentElement = this.parentElement;
          child.nextElementSibling = this;
          this.parentElement.children.unshift(child);
          if (child.id) createdById.set(child.id, child);
        }
        return child;
      },
      remove() {
        if (this.id) createdById.delete(this.id);
      },
      querySelector(sel) {
        if (sel === '.gk-rn-body') {
          if (!this._rnBody) this._rnBody = makeNode('div');
          return this._rnBody;
        }
        if (sel === '.gk-rn-foot') {
          if (!this._rnFoot) this._rnFoot = makeNode('div');
          return this._rnFoot;
        }
        return null;
      },
      querySelectorAll() { return []; },
      closest() { return null; },
      getBoundingClientRect() { return { left: 360, top: 680, right: 980, bottom: 760, width: 620, height: 80 }; },
    };
    return node;
  };
  const mockRoot = makeNode('html');
  const mockHead = makeNode('head');
  const mockBody = makeNode('body');
  const mockComposer = makeNode('div');
  const mockTrigger = makeNode('button');
  mockTrigger.textContent = 'Gemini 4 Neon 高';
  mockComposer.appendChild(mockTrigger);
  mockBody.appendChild(mockComposer);

  const mockDocument = {
    documentElement: mockRoot,
    head: mockHead,
    body: mockBody,
    createElement: (tag) => makeNode(tag),
    getElementById: (id) => createdById.get(id) || null,
    querySelector: (sel) => (sel === '[data-testid="model-selector-trigger"]' ? mockTrigger : null),
    querySelectorAll: () => [],
    addEventListener() {},
    removeEventListener() {},
    dispatchEvent() {},
  };
  const mockWindow = {
    innerWidth: 1440,
    innerHeight: 900,
    addEventListener() {},
    removeEventListener() {},
  };
  const mockLocalStorage = {
    getItem: (k) => (mockStore.has(k) ? mockStore.get(k) : null),
    setItem: (k, v) => mockStore.set(k, String(v)),
  };
  const rafQueue = [];
  const initMrFactory = new Function(
    'window',
    'document',
    'navigator',
    'localStorage',
    'requestAnimationFrame',
    'cancelAnimationFrame',
    `${mrSnippet}\nreturn initHostModelReasoningEngine;`,
  );
  const initMr = initMrFactory(
    mockWindow,
    mockDocument,
    { language: 'zh-CN' },
    mockLocalStorage,
    (fn) => { rafQueue.push(fn); return rafQueue.length; },
    () => {},
  );
  const engine = initMr({
    server: 'http://127.0.0.1:19876',
    token: 't',
    initialConfig: { enabled: true, modelReasoningStyle: 'constellation', i18n: { mode: 'neko-zh' } },
  });
  while (rafQueue.length > 0) rafQueue.shift()();
  const injectedStyle = mockDocument.getElementById('gemineko-host-model-reasoning-style');
  assert.ok(
    injectedStyle &&
      injectedStyle.textContent.includes('/gemineko-sprites/reasoning-star-gem.png') &&
      !injectedStyle.textContent.includes('data:image/png;base64,'),
    '在线模式必须优先使用 Sidecar 静态彩钻 URL，严禁将 ~80KB base64 内嵌进全局 <style>',
  );
  const injectedPill = mockDocument.getElementById('gemineko-reasoning-pill-trigger');
  assert.ok(injectedPill, '必须在模型按钮左侧成功挂载推理触发器');
  assert.equal(injectedPill.getAttribute('data-gk-paradigm'), 'constellation');
  engine.openSlider(true);
  const injectedPop = mockDocument.getElementById('gemineko-reasoning-slider-pop');
  assert.ok(injectedPop, '必须成功创建并打开推理弹层');
  assert.match(injectedPop._rnBody.innerHTML, /data-effort="xhigh"/, 'Gemini 4 Neon 必须渲染 4 档（含极高主星）');
  assert.doesNotMatch(injectedPop.innerHTML, /gk-rn-switcher|gk-mr-gacha-bar/, '弹层内不得残留旧抽卡/切换栏');
  for (const st of ['astrolabe-arc', 'gravity-core', 'crystal-array', 'constellation']) {
    engine.applyConfig({ enabled: true, modelReasoningStyle: st, __fromQuickSwitch: true });
    assert.equal(engine.getStyle(), st);
  }
  // 校验常驻模式：开启后自动展开并保持常驻，关闭后立即收起
  engine.closeSlider();
  assert.equal(injectedPop.classList.contains('is-open'), false);
  engine.applyConfig({ enabled: true, modelReasoningStyle: 'constellation', modelReasoningAlwaysOn: true, __fromQuickSwitch: true });
  while (rafQueue.length > 0) rafQueue.shift()();
  assert.equal(engine.isAlwaysOn(), true);
  assert.equal(injectedPop.classList.contains('is-open'), true, '开启常驻模式后必须自动保持展开');
  assert.equal(injectedPop.getAttribute('data-always-on'), '1');
  engine.applyConfig({ enabled: true, modelReasoningStyle: 'constellation', modelReasoningAlwaysOn: false, __fromQuickSwitch: true });
  while (rafQueue.length > 0) rafQueue.shift()();
  assert.equal(engine.isAlwaysOn(), false);
  assert.equal(injectedPop.classList.contains('is-open'), false, '关闭常驻模式后必须立即收起');
  engine.unmount();
  assert.equal(mockTrigger.getAttribute('data-gk-mr-trigger-bound'), null, 'unmount 必须清除 data-gk-mr-trigger-bound 防止热重载点击失效');
});

test('主题切换全链路闭环回归：浅色晶面不压死预设底色、社区主题包 !important、宿主深色自动感知与代码块反色修复', () => {
  const themeSnippet = buildHostThemeRuntimeSnippet();
  assert.doesNotThrow(() => new Function('ctx', `${themeSnippet}\nreturn initHostThemeSuite;`));

  // 1. 浅色光学晶面不得再将 --background/--content/--body-background/--shell/--shell-canvas 强行设为 transparent !important
  assert.doesNotMatch(themeSnippet, /--background:\s*transparent\s*!important/);
  assert.doesNotMatch(themeSnippet, /--body-background:\s*transparent\s*!important/);
  assert.doesNotMatch(themeSnippet, /--content:\s*transparent\s*!important/);
  assert.doesNotMatch(themeSnippet, /--shell:\s*transparent\s*!important/);
  assert.doesNotMatch(themeSnippet, /--shell-canvas:\s*transparent\s*!important/);
  // 深色/浅色代码语法对比度兜底必须具备 !important
  assert.match(themeSnippet, /--syntax-default-fg:\s*#E6EDF3\s*!important/);
  assert.match(themeSnippet, /--syntax-comment:\s*#8B949E\s*!important/);

  // 2. 精细工坊 Toast 与 warning 状态解耦（正常同步提示绝不标红 is-warn）
  const workshopSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/theme/theme-workshop.js'), 'utf8');
  assert.match(workshopSrc, /state\.toast\s*=\s*msg\s*\|\|\s*''/);
  assert.match(workshopSrc, /state\.toastIsWarn\s*=\s*Boolean\(msg\s*&&\s*isWarn\)/);
  assert.match(workshopSrc, /gn-ws-status \$\{state\.toastIsWarn \? 'is-warn' : ''\}/);

  // 3. 沙箱实跑 initHostThemeSuite：校验 body.theme-dark 优先于 html style.colorScheme、社区主题包 !important 与 unmount 彻底清理
  const makeStyleObj = () => {
    const props = new Map();
    return {
      colorScheme: '',
      setProperty(k, v) { props.set(k, String(v)); },
      getPropertyValue(k) { return props.get(k) || ''; },
      removeProperty(k) { props.delete(k); },
    };
  };
  const makeClassList = (initial = []) => {
    const set = new Set(initial);
    return {
      add: (...cs) => cs.forEach((c) => set.add(c)),
      remove: (...cs) => cs.forEach((c) => set.delete(c)),
      contains: (c) => set.has(c),
      toggle: (c, f) => (f === undefined ? (set.has(c) ? (set.delete(c), false) : (set.add(c), true)) : (f ? (set.add(c), true) : (set.delete(c), false))),
    };
  };
  const byId = new Map();
  const makeEl = (tag, initClasses = []) => {
    const attrs = new Map();
    const el = {
      nodeType: 1,
      tagName: String(tag || 'DIV').toUpperCase(),
      id: '',
      textContent: '',
      dataset: {},
      style: makeStyleObj(),
      classList: makeClassList(initClasses),
      children: [],
      parentElement: null,
      parentNode: null,
      isConnected: true,
      setAttribute(k, v) {
        if (k === 'id') { this.id = String(v); byId.set(this.id, this); }
        attrs.set(k, String(v));
      },
      getAttribute(k) { return k === 'id' ? (this.id || null) : (attrs.has(k) ? attrs.get(k) : null); },
      hasAttribute(k) { return attrs.has(k); },
      removeAttribute(k) { attrs.delete(k); },
      appendChild(ch) {
        ch.parentElement = this;
        ch.parentNode = this;
        this.children.push(ch);
        if (ch.id) byId.set(ch.id, ch);
        return ch;
      },
      prepend(ch) {
        ch.parentElement = this;
        ch.parentNode = this;
        this.children.unshift(ch);
        if (ch.id) byId.set(ch.id, ch);
        return ch;
      },
      remove() {
        if (this.id) byId.delete(this.id);
        this.isConnected = false;
      },
      querySelector() { return null; },
      querySelectorAll() { return []; },
      closest() { return null; },
      addEventListener() {},
      removeEventListener() {},
      getContext() { return null; },
      getBoundingClientRect() { return { left: 0, top: 0, right: 1200, bottom: 800, width: 1200, height: 800 }; },
    };
    Object.defineProperty(el, 'lastElementChild', {
      get() { return this.children[this.children.length - 1] || null; },
    });
    return el;
  };

  const mockRoot = makeEl('html');
  mockRoot.style.colorScheme = 'light'; // 模拟 Antigravity 宿主内联残留 color-scheme: light
  const mockHead = makeEl('head');
  const mockBody = makeEl('body', ['theme-standalone', 'theme-dark']); // 宿主实际处于深色模式
  const observedTargets = [];
  let schemeObserverCb = null;
  let schemeObserverDisconnected = false;
  let mediaRemoved = false;
  class MockMutationObserver {
    constructor(cb) { schemeObserverCb = cb; }
    observe(target, opts) { observedTargets.push({ target, opts }); }
    disconnect() { schemeObserverDisconnected = true; }
    takeRecords() { return []; }
  }
  const mockMedia = {
    matches: false,
    addEventListener() {},
    removeEventListener() { mediaRemoved = true; },
  };
  const mockDocument = {
    hidden: false,
    documentElement: mockRoot,
    head: mockHead,
    body: mockBody,
    hasFocus: () => true,
    createElement: (t) => makeEl(t),
    createElementNS: (_ns, t) => makeEl(t),
    getElementById: (id) => byId.get(id) || null,
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener() {},
    removeEventListener() {},
  };
  const mockWindow = {
    innerWidth: 1440,
    innerHeight: 900,
    matchMedia: () => mockMedia,
    addEventListener() {},
    removeEventListener() {},
  };
  const initThemeFactory = new Function(
    'window',
    'document',
    'localStorage',
    'MutationObserver',
    'requestAnimationFrame',
    'cancelAnimationFrame',
    'fetch',
    `${themeSnippet}\nreturn initHostThemeSuite;`,
  );
  const initTheme = initThemeFactory(
    mockWindow,
    mockDocument,
    { getItem: () => null, setItem: () => {} },
    MockMutationObserver,
    () => 1,
    () => {},
    () => Promise.resolve({ ok: true }),
  );
  const suite = initTheme({
    server: '',
    token: '',
    initialConfig: { enabled: true, preset: 'auto', lightCrystalStyle: 'liquid' },
    getActivity: () => ({ role: 'neon', active: false }),
  });

  // 3a. 即使 html.style.colorScheme="light"，只要 body 含 theme-dark，preset="auto" 必须感知宿主深色并切到 starry-nest
  assert.equal(suite.getHostScheme(), 'dark', 'getHostScheme 必须优先识别 body.theme-dark 而非被 html style.colorScheme=light 误导');
  assert.equal(mockRoot.getAttribute('data-gk-theme'), 'starry-nest');
  assert.equal(mockRoot.getAttribute('data-gk-scheme'), 'dark');
  assert.ok(observedTargets.some((x) => x.target === mockBody), 'schemeObserver 必须同时监听 document.body');

  // 3b. 宿主切换回浅色 body.theme-light -> schemeObserver 自动响应切回 nebula-day
  mockBody.classList.remove('theme-dark');
  mockBody.classList.add('theme-light');
  schemeObserverCb?.([{ target: mockBody, type: 'attributes' }]);
  assert.equal(mockRoot.getAttribute('data-gk-theme'), 'nebula-day');
  assert.equal(mockRoot.getAttribute('data-gk-scheme'), 'light');

  // 3c. 浅色宿主下手动切换深色预设 carbon-obsidian：body 必须同步 theme-dark，且卸载/关闭时无损还原为 theme-light
  suite.applyConfig({ enabled: true, preset: 'carbon-obsidian' });
  assert.equal(mockRoot.getAttribute('data-gk-theme'), 'carbon-obsidian');
  assert.equal(mockBody.classList.contains('theme-dark'), true);
  assert.equal(mockBody.classList.contains('theme-light'), false);

  // 3d. 社区主题包变量必须附带 !important，确保可压过内置预设变量
  suite.applyConfig({
    enabled: true,
    preset: 'cream-paper',
    activeThemePackId: 'custom-sakura',
    activeThemePack: {
      id: 'custom-sakura',
      name: '樱花测试包',
      tokens: { '--background': '#FFF5F8', '--card': '#FFFFFF' },
    },
  });
  const packStyle = mockDocument.getElementById('gemineko-community-pack-style');
  assert.ok(packStyle, '激活社区主题包必须注入样式标签');
  assert.match(packStyle.textContent, /--background:\s*#FFF5F8\s*!important;/);
  assert.match(packStyle.textContent, /--card:\s*#FFFFFF\s*!important;/);

  // 3e. unmount 必须彻底断开 schemeObserver、解绑 schemeMedia 并还原宿主原生 body.theme-light
  suite.unmount();
  assert.equal(schemeObserverDisconnected, true, 'unmount 必须断开 schemeObserver');
  assert.equal(mediaRemoved, true, 'unmount 必须解绑 schemeMedia 监听器');
  assert.equal(mockBody.classList.contains('theme-light'), true, 'unmount 必须无损还原宿主原生 body 主题类');
});

test('主窗口全链路性能防退化回归：零 :has()、零非合成层无限动画、无定时全树盲扫与自变更过滤闭环', () => {
  const themeSrc = buildHostThemeRuntimeSnippet();
  const liquidSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/cdp/light-crystal-labs/card-liquid.mjs'), 'utf8');
  const depthSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/cdp/light-crystal-labs/card-depth.mjs'), 'utf8');
  const prismSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/cdp/light-crystal-labs/card-prism.mjs'), 'utf8');
  const injectorSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/cdp/host-injector.mjs'), 'utf8');
  const i18nSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/cdp/host-i18n-runtime.mjs'), 'utf8');
  const mrSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/cdp/host-model-reasoning-runtime.mjs'), 'utf8');

  // 1. 主题 CSS 与 3 张浅色晶面卡彻底消除昂贵 :has() 选择器
  const stripComments = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  for (const [name, src] of [['host-theme-runtime', themeSrc], ['card-liquid', liquidSrc], ['card-depth', depthSrc], ['card-prism', prismSrc]]) {
    assert.doesNotMatch(stripComments(src), /:has\(/, `${name} 中严禁残留 :has() 选择器`);
  }

  // 2. 全量扫描 host-theme-runtime 与 host-model-reasoning-runtime 中全部 infinite 关联的 @keyframes，
  //    严禁任何常驻无限动画驱动 filter / box-shadow / background-position / blur（host-startup-runtime.mjs 一次性启动动画豁免）
  const extractKeyframes = (src, name) => {
    const idx = src.indexOf(`@keyframes ${name}`);
    if (idx < 0) return '';
    let depth = 0;
    let started = false;
    for (let i = idx; i < src.length; i++) {
      if (src[i] === '{') { depth += 1; started = true; }
      else if (src[i] === '}') {
        depth -= 1;
        if (started && depth === 0) return src.slice(idx, i + 1);
      }
    }
    return '';
  };
  for (const [label, src] of [['host-theme-runtime', themeSrc], ['host-model-reasoning-runtime', mrSrc]]) {
    const infNames = new Set();
    for (const m of src.matchAll(/animation(?:-name)?:\s*([a-zA-Z0-9_-]+)[^;]*\binfinite\b/g)) {
      infNames.add(m[1]);
    }
    assert.ok(infNames.size > 0, `${label} 应能提取到 infinite 动画集合`);
    for (const name of infNames) {
      const blk = extractKeyframes(src, name);
      assert.ok(blk, `${label} 中的 infinite 动画 ${name} 必须有对应 @keyframes 定义`);
      assert.doesNotMatch(
        blk,
        /(?:filter|box-shadow|background-position)\s*:|\bblur\(/,
        `${label} 的常驻无限动画 @keyframes ${name} 不得驱动非合成层属性`,
      );
    }
  }

  // 3. 废除 1200ms workbenchTimer 盲轮询与 1500ms i18n 全树盲扫 & batch > 40 退化全树扫描
  assert.doesNotMatch(themeSrc, /workbenchTimer\s*=\s*setInterval/);
  assert.doesNotMatch(i18nSrc, /batch\.length\s*>\s*40/);
  assert.doesNotMatch(i18nSrc, /1500\s*\)\s*;[\s\S]{0,40}$/m);
  assert.match(i18nSrc, /MAX_INCREMENTAL_BATCH/);

  // 4. optical rim 不在 pointermove 帧回调内做全树 querySelectorAll(RIM_TARGETS_SEL)，采用严格读写分离
  assert.doesNotMatch(themeSrc, /document\.querySelectorAll\(RIM_TARGETS_SEL\)/);
  assert.match(themeSrc, /Phase 1:\s*严格只读/);
  assert.match(themeSrc, /Phase 2:\s*严格只写/);

  // 5. host-injector 自变更过滤覆盖 .gk-live-inline-wrap (INLINE_CLASS) 与 addedNodes/removedNodes
  assert.match(injectorSrc, /SELF_MUTATION_SEL[\s\S]{0,120}INLINE_CLASS/);
  assert.match(injectorSrc, /isOwnMutationRecord/);
  assert.match(injectorSrc, /mutatingOwnDom/);
});

test('北斗星穹分屏自适应停靠回归：基于真实 convRect 左优先 / 右自动换边 / 超窄上方安全兜底与 ResizeObserver 联动', () => {
  // 1. 左侧聊天区足够宽：优先停靠输入框左侧（绝不越界进左侧会话栏）
  const leftDock = computeSliderPopoverLayout({
    convRect: { left: 260, right: 1400 },
    compRect: { left: 620, top: 680, right: 1120, bottom: 760 },
    pillRect: { left: 640 },
    popW: 272,
    vh: 900,
    vw: 1440,
    style: 'constellation',
  });
  assert.equal(leftDock.dock, 'left');
  assert.equal(leftDock.left, 620 - 272 - 12);
  assert.ok(leftDock.left >= 260 + 8, '左停靠不得侵入左侧会话栏');

  // 2. 打开右侧 Swarm 分屏且输入框靠左：左侧仅剩 20px（把侧栏 260px 排除后！），右侧有 360px 空白 -> 必须自动换边停靠右侧
  const rightDock = computeSliderPopoverLayout({
    convRect: { left: 260, right: 1120 },
    compRect: { left: 280, top: 680, right: 760, bottom: 760 },
    pillRect: { left: 300 },
    popW: 272,
    vh: 900,
    vw: 1440,
    style: 'constellation',
  });
  assert.equal(rightDock.dock, 'right', '左窄右宽时必须自动换边停靠输入框右侧，绝不能把左侧侧边栏算作空白');
  assert.equal(rightDock.left, 760 + 12);
  assert.ok(rightDock.left + 272 <= 1120 - 8, '右停靠必须贴合在 convRect 右边界之内');
  assert.equal(rightDock.bottom, leftDock.bottom, '换右停靠后底边应与输入框齐平');

  // 3. 超窄分屏左右都放不下（leftSpace=16, rightSpace=16）-> 安全兜底停靠输入框上方并严格 clamp 在 convRect 内
  const topDock = computeSliderPopoverLayout({
    convRect: { left: 260, right: 620 },
    compRect: { left: 276, top: 680, right: 604, bottom: 760 },
    pillRect: { left: 250 },
    popW: 272,
    vh: 900,
    vw: 1440,
    style: 'constellation',
  });
  assert.equal(topDock.dock, 'top', '左右都放不下时必须降级至输入框上方安全停靠');
  assert.ok(topDock.left >= 260 + 8 && topDock.left <= 620 - 272 - 8, '上停靠 left 必须严格 clamp 在真实聊天区内');
  assert.equal(topDock.bottom, 900 - 680 + 10);

  // 3b. 窄分屏触发 top 停靠且输入框左上方存在可见猫娘状态条 -> 自动水平避让至猫娘右侧同一行，绝不重叠
  const topAvoidLeftDock = computeSliderPopoverLayout({
    convRect: { left: 200, right: 1072 },
    compRect: { left: 352, top: 995, right: 945, bottom: 1068 },
    pillRect: { left: 382 },
    dockRect: { left: 364, top: 893, right: 675, bottom: 993 },
    popW: 280,
    popH: 126,
    vh: 1080,
    vw: 1920,
    style: 'constellation',
  });
  assert.equal(topAvoidLeftDock.dock, 'top');
  assert.ok(topAvoidLeftDock.left >= 675 + 10, '左侧存在猫娘挂件时，推理条必须避让至猫娘右边缘右侧，零重叠');
  assert.ok(topAvoidLeftDock.left + 280 <= 1072 - 8, '避让后仍须严格停留在聊天主内容区右侧边界内');
  assert.equal(topAvoidLeftDock.bottom, 1080 - 995 + 10, '同行并排避让时底边应与输入框顶边齐平');

  // 3c. 窄分屏触发 top 停靠且猫娘挂件停靠在输入框右上方 -> 自动水平避让至猫娘左侧同一行，零重叠
  const topAvoidRightDock = computeSliderPopoverLayout({
    convRect: { left: 200, right: 1072 },
    compRect: { left: 352, top: 995, right: 945, bottom: 1068 },
    pillRect: { left: 382 },
    dockRect: { left: 622, top: 893, right: 933, bottom: 993 },
    popW: 280,
    popH: 126,
    vh: 1080,
    vw: 1920,
    style: 'constellation',
  });
  assert.equal(topAvoidRightDock.dock, 'top');
  assert.ok(topAvoidRightDock.left + 280 <= 622 - 10, '右侧存在猫娘挂件时，推理条必须避让至猫娘左边缘左侧，零重叠');
  assert.ok(topAvoidRightDock.left >= 200 + 8, '避让后不得侵入左侧会话栏');
  assert.equal(topAvoidRightDock.bottom, 1080 - 995 + 10);

  // 3d. 极端超窄分屏同一行放不下猫娘 + 推理条 -> 自动垂直抬升至猫娘挂件头顶上方，并保留顶部视口保护
  const topLiftOverDock = computeSliderPopoverLayout({
    convRect: { left: 200, right: 620 },
    compRect: { left: 216, top: 760, right: 604, bottom: 840 },
    pillRect: { left: 236 },
    dockRect: { left: 228, top: 658, right: 540, bottom: 758 },
    popW: 280,
    popH: 126,
    vh: 900,
    vw: 1440,
    style: 'constellation',
  });
  assert.equal(topLiftOverDock.dock, 'top');
  assert.ok(topLiftOverDock.bottom >= 900 - 658 + 8, '极端超窄同行放不下时，推理条必须抬升至猫娘挂件顶边之上');
  assert.ok(topLiftOverDock.left >= 200 + 8 && topLiftOverDock.left + 280 <= 620 - 8, '抬升后 left 仍须 clamp 在聊天区内');

  // 4. 沙箱验证 ResizeObserver 实时感知聊天区变窄（无需 window.resize）并动态换边，且 unmount 正确 disconnect
  const mrSnippet = buildHostModelReasoningRuntimeSnippet();
  const createdById = new Map();
  let roCb = null;
  let roDisconnected = false;
  const roObserved = [];
  class MockResizeObserver {
    constructor(cb) { roCb = cb; }
    observe(el) { roObserved.push(el); }
    disconnect() { roDisconnected = true; }
  }
  const makeNode = (tagName, rectVal) => {
    const attrs = new Map();
    const classes = new Set();
    let curRect = rectVal || { left: 620, top: 680, right: 1120, bottom: 760, width: 500, height: 80 };
    return {
      nodeType: 1,
      tagName: String(tagName || 'DIV').toUpperCase(),
      id: '',
      textContent: '',
      _innerHTML: '',
      dataset: {},
      style: {},
      children: [],
      parentElement: null,
      nextElementSibling: null,
      offsetWidth: 272,
      classList: {
        add: (...cs) => cs.forEach((c) => classes.add(c)),
        remove: (...cs) => cs.forEach((c) => classes.delete(c)),
        contains: (c) => classes.has(c),
      },
      get innerHTML() { return this._innerHTML; },
      set innerHTML(v) { this._innerHTML = String(v || ''); },
      setAttribute(k, v) { if (k === 'id') this.id = String(v); attrs.set(k, String(v)); },
      getAttribute(k) { return k === 'id' ? (this.id || null) : (attrs.has(k) ? attrs.get(k) : null); },
      removeAttribute(k) { attrs.delete(k); },
      addEventListener() {},
      removeEventListener() {},
      appendChild(child) {
        child.parentElement = this;
        this.children.push(child);
        if (child.id) createdById.set(child.id, child);
        return child;
      },
      insertAdjacentElement(pos, child) {
        if (pos === 'beforebegin' && this.parentElement) {
          child.parentElement = this.parentElement;
          child.nextElementSibling = this;
          this.parentElement.children.unshift(child);
          if (child.id) createdById.set(child.id, child);
        }
        return child;
      },
      remove() { if (this.id) createdById.delete(this.id); },
      querySelector(sel) {
        if (sel === '.gk-rn-body') { if (!this._rnBody) this._rnBody = makeNode('div'); return this._rnBody; }
        if (sel === '.gk-rn-foot') { if (!this._rnFoot) this._rnFoot = makeNode('div'); return this._rnFoot; }
        return null;
      },
      querySelectorAll() { return []; },
      closest(sel) {
        if (sel.includes('surface-composer-card')) return mockComposer;
        if (sel.includes('conversation-view')) return mockConv;
        return null;
      },
      setRect(r) { curRect = r; },
      getBoundingClientRect() { return curRect; },
    };
  };
  const mockConv = makeNode('div', { left: 260, top: 0, right: 1400, bottom: 900, width: 1140, height: 900 });
  const mockComposer = makeNode('div', { left: 620, top: 680, right: 1120, bottom: 760, width: 500, height: 80 });
  const mockTrigger = makeNode('button', { left: 640, top: 730, right: 760, bottom: 756, width: 120, height: 26 });
  mockTrigger.textContent = 'Gemini 4 Neon 高';
  mockComposer.appendChild(mockTrigger);
  mockConv.appendChild(mockComposer);
  const mockRoot = makeNode('html');
  const mockHead = makeNode('head');
  const mockBody = makeNode('body');
  mockBody.appendChild(mockConv);
  const mockDocument = {
    documentElement: mockRoot,
    head: mockHead,
    body: mockBody,
    createElement: (tag) => makeNode(tag),
    getElementById: (id) => createdById.get(id) || null,
    querySelector: (sel) => {
      if (sel === '[data-testid="model-selector-trigger"]') return mockTrigger;
      if (sel === '[data-testid="conversation-view"]') return mockConv;
      return null;
    },
    querySelectorAll: () => [],
    addEventListener() {},
    removeEventListener() {},
    dispatchEvent() {},
  };
  const rafQueue = [];
  const initMr = new Function(
    'window', 'document', 'navigator', 'localStorage', 'ResizeObserver', 'requestAnimationFrame', 'cancelAnimationFrame',
    `${mrSnippet}\nreturn initHostModelReasoningEngine;`,
  )(
    { innerWidth: 1440, innerHeight: 900, addEventListener() {}, removeEventListener() {} },
    mockDocument,
    { language: 'zh-CN' },
    { getItem: () => null, setItem: () => {} },
    MockResizeObserver,
    (fn) => { rafQueue.push(fn); return rafQueue.length; },
    () => {},
  );
  // 离线无 server 时必须优雅回落到内联 base64 彩钻 Data URI
  const eng = initMr({
    server: '',
    token: '',
    initialConfig: { enabled: true, modelReasoningStyle: 'constellation', modelReasoningAlwaysOn: true, __fromQuickSwitch: true },
  });
  while (rafQueue.length > 0) rafQueue.shift()();
  const offlineStyle = mockDocument.getElementById('gemineko-host-model-reasoning-style');
  assert.ok(offlineStyle && offlineStyle.textContent.includes('data:image/png;base64,'), '无 Sidecar 时必须优雅兜底内联彩钻 Data URI');
  const pop = mockDocument.getElementById('gemineko-reasoning-slider-pop');
  assert.equal(pop.getAttribute('data-dock'), 'left', '初始左宽时停靠左侧');
  assert.ok(roObserved.includes(mockConv), 'ResizeObserver 必须监听聊天主内容区');

  // 模拟展开右侧 Swarm 分屏（不触发 window.resize）：聊天区变窄、输入框偏左、右侧宽裕 -> 自动换右停靠
  mockConv.setRect({ left: 260, top: 0, right: 1120, bottom: 900, width: 860, height: 900 });
  mockComposer.setRect({ left: 280, top: 680, right: 760, bottom: 760, width: 480, height: 80 });
  roCb?.();
  while (rafQueue.length > 0) rafQueue.shift()();
  assert.equal(pop.getAttribute('data-dock'), 'right', '分屏触发 ResizeObserver 后必须实时自动换右停靠');
  assert.equal(pop.style.left, '772px');

  // 模拟三栏窄屏进入对话且输入框左上方出现猫娘挂件 -> reposition() 必须实时避让到猫娘右侧，零重叠
  const mockDock = makeNode('div', { left: 364, top: 893, right: 675, bottom: 993, width: 311, height: 100 });
  mockDock.setAttribute('id', 'gemineko-cdp-composer-dock');
  mockBody.appendChild(mockDock);
  mockConv.setRect({ left: 200, top: 0, right: 1072, bottom: 1080, width: 872, height: 1080 });
  mockComposer.setRect({ left: 352, top: 995, right: 945, bottom: 1068, width: 593, height: 73 });
  eng.reposition();
  assert.equal(pop.getAttribute('data-dock'), 'top', '窄分屏左右放不下时应切换 top 停靠');
  assert.ok(parseInt(pop.style.left, 10) >= 685, '窄分屏存在左侧猫娘状态条时，推理条必须实时避让到猫娘右侧');
  assert.ok(roObserved.includes(mockDock), 'ResizeObserver 必须同步观测猫娘状态条尺寸变化');

  eng.unmount();
  assert.equal(roDisconnected, true, 'unmount 必须断开 ResizeObserver 防止内存泄漏');
});

test('浅色晶面侧栏透光回归：[class*="bg-sidebar"] 严禁误伤 new-conversation-button 等侧栏按钮导致白底白字消失', () => {
  const themeSrc = buildHostThemeRuntimeSnippet();
  const lines = themeSrc.split(/\r?\n/);
  const bgSidebarCssLines = lines
    .map((line, idx) => ({ line, num: idx + 1 }))
    .filter(({ line }) => line.includes('[class*="bg-sidebar"]'));

  assert.ok(bgSidebarCssLines.length >= 4, '应存在侧栏 bg-sidebar 样式规则');
  for (const { line, num } of bgSidebarCssLines) {
    assert.match(
      line,
      /:not\(button\)[\s\S]*:not\(\[data-testid="new-conversation-button"\]\)/,
      `host-theme-runtime 组装片段第 ${num} 行 [class*="bg-sidebar"] 必须排除 button 与 new-conversation-button`,
    );
  }

  const themeControlsSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/cdp/theme/theme-css-controls.mjs'), 'utf8');
  const lightSidebarTransparentIdx = themeControlsSrc.indexOf('浅色晶面侧栏内部纯结构容器透光');
  const lightCrystalCssIdx = themeControlsSrc.indexOf('\\${LIGHT_CRYSTAL_CSS}');
  assert.ok(lightSidebarTransparentIdx > 0 && lightCrystalCssIdx > 0, '应包含浅色晶面侧栏透光规则与 LIGHT_CRYSTAL_CSS 注入点');
  assert.ok(
    lightSidebarTransparentIdx < lightCrystalCssIdx,
    '浅色晶面侧栏内部容器透光规则必须位于 LIGHT_CRYSTAL_CSS 之前，确保各晶面卡片按钮样式始终优先',
  );
});

test('基米窝 × Swarm 彻底二合一与一级外层入口回归：去重 Sidecar UI、原生桥接端点、跨端口运行时与防双开唤起', () => {
  // 1. sidecars/hive_board/sidecar.json 仅保留后台服务进程，关闭重复的独立 Web UI 入口
  const sidecarJson = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'sidecars/hive_board/sidecar.json'), 'utf8'));
  assert.equal(sidecarJson.has_web_ui, false, '应关闭重复的独立 Sidecar Web UI，防止猫窝插件里出现两个基米窝入口');
  assert.equal(sidecarJson.ui_config, undefined, '合体后不应再声明重复的 aux_pane ui_config');

  // 2. 原生 Swarm 补丁器注入 /api/gemineko-endpoint 桥接路由且可检测状态
  const patcherSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/native-patcher.mjs'), 'utf8');
  assert.match(patcherSrc, /\/api\/gemineko-endpoint/);
  assert.match(patcherSrc, /runtime-endpoint\.json/);

  // 3. 前端运行时支持动态探测 /api/gemineko-endpoint 并跨端口激活完整工坊/商店/语音/蜂巢切换
  const runtimeSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/theme/gemineko-runtime.js'), 'utf8');
  assert.match(runtimeSrc, /function resolveApiUrl/);
  assert.match(runtimeSrc, /async function probeUnifiedSidecarBridge/);
  assert.match(runtimeSrc, /function activateSidecarFeatures/);
  const workshopSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/theme/theme-workshop.js'), 'utf8');
  assert.match(workshopSrc, /if \(msg\.tab === 'hive'\)/);
  assert.match(workshopSrc, /deps\.assetUrl/);

  // 4. 主窗口在「猫窝总览」与「+ 新建标签」一级列表（猫窝插件正上方）注入直达入口并精准复用主 Swarm 标签（排除 Swarm Worker）
  const themeSnippet = buildHostThemeRuntimeSnippet();
  assert.match(themeSnippet, /syncUnifiedHiveMenuEntry/);
  assert.match(themeSnippet, /clearUnifiedHiveMenuEntries/);
  assert.match(themeSnippet, /gk-unified-hive-entry/);
  assert.match(themeSnippet, /UNIFIED_SWARM_TAB_RE/);
  const reMatch = /const UNIFIED_SWARM_TAB_RE = (\/.*\/[a-z]*);/.exec(themeSnippet);
  assert.ok(reMatch, '必须编译出合法的 UNIFIED_SWARM_TAB_RE 正则');
  const unifiedRe = new Function(`return ${reMatch[1]};`)();
  assert.equal(unifiedRe.test('Swarm'), true);
  assert.equal(unifiedRe.test('基米窝 · Swarm'), true);
  assert.equal(unifiedRe.test('Gemineko Hive · 基米窝'), true);
  assert.equal(unifiedRe.test('Swarm Worker (reviewer)'), false, '严禁误命中子代理 Worker 标签');
  new vm.Script(`(() => { ${themeSnippet} })()`, { filename: 'gemineko-theme-unified-swarm.js' });
});

test('浅色晶面主干透光链回归：防止未枚举纯白宿主包装层遮挡底层极光焦散 Canvas，且不违背底板变量保真禁令', () => {
  const themeSnippet = buildHostThemeRuntimeSnippet();
  assert.match(themeSnippet, /\[data-gk-crystal-pass="1"\]/, '浅色晶面透光样式必须命中动态标记的主干祖先 data-gk-crystal-pass');
  assert.match(themeSnippet, /:is\(\.bg-background,\s*\.bg-content,\s*\.bg-shell,\s*\.bg-shell-canvas\)/, '浅色晶面透光样式必须覆盖宿主纯结构背景类并排除交互与浮层控件');
  assert.match(themeSnippet, /const (?:markAncestorsToRoot|collectAncestorsToRoot) = \(startEl\) =>/, 'syncHostMarkerClasses 必须沿主区与侧栏外框向上采集透光祖先链');
  assert.match(themeSnippet, /syncAttrSet\('data-gk-crystal-pass',\s*crystalPassEls\)/, 'syncHostMarkerClasses Phase 2 必须统一写入 data-gk-crystal-pass');
  assert.match(themeSnippet, /'data-gk-crystal-pass'[\s\S]*document\.querySelectorAll\('\['\s*\+\s*attr\s*\+\s*'\]'\)\.forEach/, 'clearHostMarkerClasses 必须清理 data-gk-crystal-pass');
  assert.doesNotMatch(themeSnippet, /--background:\s*transparent\s*!important/, '仍不得将 --background 强行覆写为 transparent !important');
});

test('原生 Swarm 新版 UI（.o2-* 总览 / 进度环 / Threads / 团队成员 / 截图时间线 / 多频道栏 / GIF 弹窗）高定皮肤与三语汉化全量回归', () => {
  const cssSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/theme/gemineko-theme.css'), 'utf8');
  for (const sel of [
    '.pane .o2-goal',
    '.pane .o2-prog',
    '.pane .o2-run',
    '.pane .o2-th',
    '.pane .o2-lead',
    '.pane .o2-reel',
    '.o2-tv',
    '.pane .o2-msearch',
    '.pane .hv-card',
    '#channel-tabs',
    '#gif-modal .gif-modal-card',
    '#ov-status',
    '#ov-footer',
  ]) {
    assert.ok(cssSrc.includes(sel), `gemineko-theme.css 必须包含新版 Swarm UI 选择器 ${sel}`);
  }

  const runtimeSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/theme/gemineko-runtime.js'), 'utf8');
  assert.match(runtimeSrc, /function syncSwarmHiveViewCopy/);
  assert.match(runtimeSrc, /function localizeOverviewAndNewUi/);
  assert.match(runtimeSrc, /window\.SwarmHive\.viewCopy/);
  assert.match(runtimeSrc, /蜂巢目标/);
  assert.match(runtimeSrc, /任务脉络/);
  assert.match(runtimeSrc, /基米阵营/);
  assert.match(runtimeSrc, /总管协调喵/);
  assert.match(runtimeSrc, /\.msg-author,\s*\.msg-to > span,\s*\.mention:not\(\.channel\)/);
  assert.match(runtimeSrc, /const nickCache = new Map\(\)/);
  assert.match(runtimeSrc, /活跃打工喵/);
  assert.match(runtimeSrc, /展开全文/);

  const built = buildGeminekoBundle();
  assert.ok(built.bytes < 760_000, `dist/gemineko-hive.js 体积超限: ${built.bytes}`);
  const bundle = fs.readFileSync(built.outPath, 'utf8');
  assert.match(bundle, /syncSwarmHiveViewCopy/);
  assert.match(bundle, /localizeOverviewAndNewUi/);
  assert.match(bundle, /\.pane \.o2-goal/);
  new vm.Script(bundle, { filename: 'gemineko-hive-o2-bundle.js' });
});

test('推理星穹深色高定样式与深/浅色实时动态切换全链路回归', () => {
  // 1. 纯函数优先级校验：data-gk-scheme > body theme > html theme > colorScheme > matchMedia
  const mkNode = (attrs = {}, classes = [], colorScheme = '') => {
    const map = new Map(Object.entries(attrs));
    const cls = new Set(classes);
    return {
      style: { colorScheme },
      getAttribute: (k) => (map.has(k) ? map.get(k) : null),
      classList: { contains: (c) => cls.has(c) },
    };
  };
  assert.equal(
    detectReasoningColorScheme({
      rootEl: mkNode({ 'data-gk-scheme': 'light' }),
      bodyEl: mkNode({}, ['theme-dark']),
      matchMedia: () => ({ matches: true }),
    }),
    'light',
    'html[data-gk-scheme] 必须具有最高优先级',
  );
  assert.equal(
    detectReasoningColorScheme({
      rootEl: mkNode({}),
      bodyEl: mkNode({}, ['theme-light']),
      matchMedia: () => ({ matches: true }),
    }),
    'light',
    '无 data-gk-scheme 时应回退 body.theme-light',
  );
  assert.equal(
    detectReasoningColorScheme({
      rootEl: mkNode({}, [], 'dark'),
      bodyEl: mkNode({}),
      matchMedia: () => ({ matches: false }),
    }),
    'dark',
    '应支持 html.style.colorScheme 兜底',
  );
  assert.equal(
    detectReasoningColorScheme({
      rootEl: mkNode({}),
      bodyEl: mkNode({}),
      matchMedia: (q) => ({ matches: q.includes('light') }),
    }),
    'light',
    '最后应回落 prefers-color-scheme',
  );

  // 2. 运行时沙箱实跑：深色 -> 浅色 -> 深色动态切换实时重绘北斗星穹、星盘弧与底栏触发器 SVG，且 unmount 彻底解绑
  const mrSnippet = buildHostModelReasoningRuntimeSnippet();
  const byId = new Map();
  const makeEl = (tag) => {
    const attrs = new Map();
    const classes = new Set();
    let idVal = '';
    const el = {
      tagName: String(tag || 'div').toUpperCase(),
      nodeType: 1,
      style: {},
      dataset: {},
      children: [],
      textContent: '',
      _innerHTML: '',
      get id() { return idVal; },
      set id(v) {
        if (idVal) byId.delete(idVal);
        idVal = String(v || '');
        if (idVal) byId.set(idVal, el);
      },
      get innerHTML() { return el._innerHTML; },
      set innerHTML(v) {
        el._innerHTML = String(v || '');
        if (el._innerHTML.includes('gk-rn-body')) {
          el._rnBody = makeEl('div');
          el._rnFoot = makeEl('div');
        }
      },
      classList: {
        add: (...cs) => cs.forEach((c) => classes.add(c)),
        remove: (...cs) => cs.forEach((c) => classes.delete(c)),
        contains: (c) => classes.has(c),
      },
      setAttribute(k, v) {
        attrs.set(k, String(v));
        if (k === 'id') el.id = v;
      },
      getAttribute(k) { return attrs.has(k) ? attrs.get(k) : null; },
      removeAttribute(k) { attrs.delete(k); },
      appendChild(child) { child.parentElement = el; el.children.push(child); return child; },
      insertAdjacentElement(_pos, child) { child.parentElement = el; return child; },
      remove() { if (el.id) byId.delete(el.id); },
      addEventListener() {},
      removeEventListener() {},
      querySelector(sel) {
        if (sel === '.gk-rn-body') return el._rnBody || null;
        if (sel === '.gk-rn-foot') return el._rnFoot || null;
        return null;
      },
      querySelectorAll() { return []; },
      getBoundingClientRect() { return { left: 400, top: 720, right: 980, bottom: 780, width: 580, height: 60 }; },
      closest() { return null; },
      offsetWidth: 280,
    };
    return el;
  };

  const mockRoot = makeEl('html');
  mockRoot.setAttribute('data-gk-scheme', 'dark');
  const mockHead = makeEl('head');
  const mockBody = makeEl('body');
  const mockParent = makeEl('div');
  const mockTrigger = makeEl('button');
  mockTrigger.textContent = 'Gemini 4 Neon High';
  mockParent.appendChild(mockTrigger);

  const mockDocument = {
    documentElement: mockRoot,
    head: mockHead,
    body: mockBody,
    createElement: makeEl,
    getElementById: (id) => byId.get(id) || null,
    querySelector: (sel) => (sel === '[data-testid="model-selector-trigger"]' ? mockTrigger : null),
    querySelectorAll: () => [],
    addEventListener() {},
    removeEventListener() {},
  };

  const observers = [];
  class MockMutationObserver {
    constructor(cb) {
      this.cb = cb;
      this.observed = [];
      this.disconnected = false;
      observers.push(this);
    }
    observe(target, opts) { this.observed.push({ target, opts }); }
    disconnect() { this.disconnected = true; }
    takeRecords() { return []; }
  }

  let mediaChangeCb = null;
  let mediaRemoved = false;
  let prefersDark = true;
  const mockWindow = {
    innerWidth: 1440,
    innerHeight: 900,
    addEventListener() {},
    removeEventListener() {},
    matchMedia: () => ({
      get matches() { return prefersDark; },
      addEventListener(_ev, cb) { mediaChangeCb = cb; },
      removeEventListener(_ev, cb) { if (cb === mediaChangeCb) mediaRemoved = true; },
    }),
  };

  const rafQueue = [];
  const initMr = new Function(
    'window',
    'document',
    'navigator',
    'localStorage',
    'MutationObserver',
    'requestAnimationFrame',
    'cancelAnimationFrame',
    `${mrSnippet}\nreturn initHostModelReasoningEngine;`,
  )(
    mockWindow,
    mockDocument,
    { language: 'zh-CN' },
    { getItem: () => null, setItem: () => {} },
    MockMutationObserver,
    (fn) => { rafQueue.push(fn); return rafQueue.length; },
    () => {},
  );

  const eng = initMr({
    server: 'http://127.0.0.1:19876',
    token: 't',
    initialConfig: { enabled: true, modelReasoningStyle: 'constellation', modelReasoningAlwaysOn: true, __fromQuickSwitch: true },
  });
  while (rafQueue.length > 0) rafQueue.shift()();

  const pill = byId.get('gemineko-reasoning-pill-trigger');
  const pop = byId.get('gemineko-reasoning-slider-pop');
  assert.equal(eng.getScheme(), 'dark');
  assert.equal(pill.getAttribute('data-gk-mr-scheme'), 'dark');
  assert.equal(pop.getAttribute('data-gk-mr-scheme'), 'dark');
  assert.match(pill.innerHTML, /data-scheme="dark"/, '深色模式底栏迷你星图必须渲染深色高对比配色');
  assert.match(pop._rnBody.innerHTML, /gkConstLitDark/, '深色模式北斗星穹必须使用专属深空星轨渐变');
  assert.match(pop._rnBody.innerHTML, /stroke-dasharray="2\.4 3\.4"/, '深色模式未点亮星轨应为精致深空虚线');

  // 动态切换到浅色模式并触发 schemeObserver 回调
  const schemeObs = observers.find((o) => o.observed.some((item) => item.target === mockRoot));
  assert.ok(schemeObs, '必须注册监听 documentElement 属性变化的 schemeObserver');
  mockRoot.setAttribute('data-gk-scheme', 'light');
  schemeObs.cb([{ type: 'attributes', target: mockRoot, attributeName: 'data-gk-scheme' }]);
  assert.equal(eng.getScheme(), 'light');
  assert.equal(pill.getAttribute('data-gk-mr-scheme'), 'light');
  assert.equal(pop.getAttribute('data-gk-mr-scheme'), 'light');
  assert.match(pill.innerHTML, /data-scheme="light"/, '切浅色后底栏迷你星图必须实时重绘为浅色配色');
  assert.match(pop._rnBody.innerHTML, /gkConstLitLight/, '切浅色后北斗星穹必须实时重绘为浅色星轨渐变');

  // 切星盘弧并在浅色 -> 深色切换间校验动态重绘
  eng.applyConfig({ enabled: true, modelReasoningStyle: 'astrolabe-arc', modelReasoningAlwaysOn: true, __fromQuickSwitch: true });
  while (rafQueue.length > 0) rafQueue.shift()();
  assert.match(pop._rnBody.innerHTML, /gkAstroGradLight/, '星盘弧浅色模式应使用浅色星轨渐变');
  mockRoot.setAttribute('data-gk-scheme', 'dark');
  schemeObs.cb([{ type: 'attributes', target: mockRoot, attributeName: 'data-gk-scheme' }]);
  assert.match(pop._rnBody.innerHTML, /gkAstroGradDark/, '星盘弧切回深色模式后应实时重绘为深空星轨渐变');

  // 移除 data-gk-scheme 后应自动回落 prefers-color-scheme 媒体查询并响应 change 事件
  mockRoot.removeAttribute('data-gk-scheme');
  prefersDark = false;
  mediaChangeCb?.();
  assert.equal(eng.getScheme(), 'light', '无 data-gk-scheme 时应响应 prefers-color-scheme 动态切换');
  assert.equal(pop.getAttribute('data-gk-mr-scheme'), 'light');

  eng.unmount();
  assert.equal(schemeObs.disconnected, true, 'unmount 必须断开 schemeObserver 防止内存泄漏');
  assert.equal(mediaRemoved, true, 'unmount 必须移除 prefers-color-scheme 监听器');
});

test('全槽位开放单控件包（Widget Pack）生态 × 4 套模型选择器控件包 × GWIDGET1 口令与 Sidecar 全链路回归', async () => {
  // 1. 校验 17 大核心槽位（含默认 native 的可选 chrome-controls、6 大哈基米立绘槽位、voice-pack、telemetry-deck 与新增的开放换装/壁纸/配色氛围 3 槽位）与官方注册表完整性
  assert.equal(WIDGET_SLOT_CATALOG.length, 17);
  assert.deepEqual(
    WIDGET_SLOT_CATALOG.map((s) => s.id),
    [
      'model-selector',
      'reasoning-control',
      'turn-navigator',
      'thinking-card',
      'home-emblem',
      'chrome-controls',
      'composer-dock',
      'inline-cat',
      'home-stage',
      'corner-watermark',
      'ask-stage',
      'startup-stage',
      'voice-pack',
      'telemetry-deck',
      'character-skin',
      'stage-wallpaper',
      'theme-atmosphere',
    ],
  );
  assert.equal(WIDGET_SLOT_CATALOG.find((s) => s.id === 'chrome-controls')?.defaultPackId, 'native', '外框微控件槽位必须默认 native，不主动纳入主题');
  assert.equal(MODEL_SELECTOR_RENDERER_META.length, 10);
  assert.equal(normalizeModelSelectorRenderer('official-ms-character-roster'), 'character-roster');
  assert.equal(normalizeModelSelectorRenderer('official-ms-element-matrix'), 'element-matrix');
  assert.equal(normalizeModelSelectorRenderer('official-ms-galaxy-map'), 'galaxy-map');
  assert.equal(normalizeModelSelectorRenderer('official-ms-prism-fan'), 'prism-fan');
  assert.equal(normalizeModelSelectorRenderer('official-ms-celestial-arc'), 'celestial-arc');
  assert.equal(normalizeModelSelectorRenderer('official-ms-constellation-tree'), 'constellation-tree');
  assert.equal(normalizeModelSelectorRenderer('official-ms-floating-silk'), 'floating-silk');
  assert.equal(normalizeModelSelectorRenderer('official-ms-orbital-halo'), 'orbital-halo');
  assert.equal(normalizeModelSelectorRenderer('official-ms-aurora-stream'), 'aurora-stream');
  assert.equal(normalizeModelSelectorRenderer('native'), 'native');

  // 1b. 粘连中文行文本解析回归（防止 "Gemini 4 Neon高上新" 误判为固定档位）
  const gluedNeon = parseModelTriggerInfo('Gemini 4 Neon高上新');
  assert.equal(gluedNeon.modelBaseName, 'Gemini 4 Neon');
  assert.equal(gluedNeon.effort, 'high');
  assert.equal(gluedNeon.locked, false);
  const gluedCarbon = parseModelTriggerInfo('Gemini 4 Carbon中上新');
  assert.equal(gluedCarbon.modelBaseName, 'Gemini 4 Carbon');
  assert.equal(gluedCarbon.effort, 'medium');
  assert.equal(gluedCarbon.locked, false);
  const gluedOpus = parseModelTriggerInfo('Claude Opus 5.5中上新');
  assert.equal(gluedOpus.modelBaseName, 'Claude Opus 5.5');
  assert.equal(gluedOpus.effort, 'medium');
  assert.equal(gluedOpus.locked, false);

  // 2. 消毒门禁校验：拦截非法 slot、官方保留 ID 仿冒、CSS 注入与 browser-hole 破坏
  assert.equal(sanitizeWidgetPack({ id: 'bad-slot', slot: 'unknown-slot', name: 'X' }).ok, false);
  assert.equal(sanitizeWidgetPack({ id: 'official-ms-character-roster', slot: 'model-selector', name: '仿冒官方' }).ok, false);
  const cleanRes = sanitizeWidgetPack({
    id: 'cyber-glass-roster',
    slot: 'model-selector',
    name: '赛博冰晶点将台',
    renderer: 'character-roster',
    scheme: 'auto',
    tokens: { '--ms-glow': 'rgba(56,189,248,0.55)', 'bad-token': 'red' },
    customCss: '@import url(http://evil.example/x.css); #gemineko-model-selector-pop { border-radius: 20px; } [data-has-browser-hole="true"] { background: red; }',
    darkCss: 'html[data-gk-scheme="dark"] #gemineko-model-selector-pop { color: #E0F2FE; }',
    lightCss: 'html[data-gk-scheme="light"] #gemineko-model-selector-pop { color: #0F172A; }',
  });
  assert.equal(cleanRes.ok, true);
  assert.ok(cleanRes.warnings.length >= 2, '必须警告并剥离 @import、非法变量与 browser-hole 规则');
  assert.doesNotMatch(cleanRes.pack.customCss, /@import|data-has-browser-hole/i);
  assert.equal(cleanRes.pack.tokens['--ms-glow'], 'rgba(56,189,248,0.55)');
  assert.equal(cleanRes.pack.tokens['bad-token'], undefined);

  // 3. GWIDGET1 口令往返编解码
  const encoded = encodeWidgetShareCode(cleanRes.pack);
  assert.equal(encoded.ok, true);
  assert.match(encoded.shareCode, /^GWIDGET1:/);
  const decoded = decodeWidgetShareCode(`推荐给你！\n${encoded.shareCode}\n超好用`);
  assert.equal(decoded.ok, true);
  assert.equal(decoded.pack.id, 'cyber-glass-roster');
  assert.equal(decoded.pack.slot, 'model-selector');
  assert.equal(decoded.pack.renderer, 'character-roster');

  // 4. Sidecar 完整 HTTP 路由闭环（registry / install shareCode / activate / share-code / uninstall）
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gk-widgets-test-'));
  const sideToken = 'test-widget-secret';
  const srv = await createHiveSidecarServer({
    port: 0,
    disableNetwork: true,
    enableCdp: false,
    autoHealNativePatch: false,
    sideToken,
    bundlePath: path.join(REPO_ROOT, 'dist', 'gemineko-hive.js'),
    spritesSourceDir: path.join(REPO_ROOT, 'assets', 'sprites'),
    logoPngPath: path.join(REPO_ROOT, 'assets', 'logo.png'),
    themeConfigPath: path.join(tmpDir, 'theme.json'),
    runtimeEndpointPath: path.join(tmpDir, 'runtime-endpoint.json'),
    themePacksDir: path.join(tmpDir, 'themes'),
    widgetPacksDir: path.join(tmpDir, 'widgets'),
    githubCachePath: path.join(tmpDir, 'gh.json'),
  });
  try {
    const headers = { 'content-type': 'application/json', 'x-sidecar-token': sideToken };

    const regResp = await srv.inject({ url: '/api/widgets/registry' });
    assert.equal(regResp.statusCode, 200);
    const regJson = regResp.json();
    assert.equal(regJson.ok, true);
    assert.equal(regJson.slots.length, 17);
    assert.ok(regJson.registry.length >= 56, '官方注册表应覆盖 17 大槽位共 56 个内置单控件包');
    assert.equal(regJson.config?.widgetSlots?.['chrome-controls'] || 'native', 'native');

    // 验证可选外框微控件包可按需激活并可随时切回 native
    const ccActResp = await srv.inject({
      method: 'POST',
      url: '/api/widgets/activate',
      headers,
      body: JSON.stringify({ slot: 'chrome-controls', packId: 'official-cc-micro-crystal' }),
    });
    assert.equal(ccActResp.statusCode, 200);
    assert.equal(ccActResp.json().config.widgetSlots['chrome-controls'], 'official-cc-micro-crystal');
    const ccResetResp = await srv.inject({
      method: 'POST',
      url: '/api/widgets/activate',
      headers,
      body: JSON.stringify({ slot: 'chrome-controls', packId: 'native' }),
    });
    assert.equal(ccResetResp.statusCode, 200);
    assert.equal(ccResetResp.json().config.widgetSlots['chrome-controls'], 'native');

    // 通过 GWIDGET1 口令安装并立即激活到 model-selector 槽位
    const instResp = await srv.inject({
      method: 'POST',
      url: '/api/widgets/install',
      headers,
      body: JSON.stringify({ shareCode: encoded.shareCode, activate: true }),
    });
    assert.equal(instResp.statusCode, 200);
    const instJson = instResp.json();
    assert.equal(instJson.ok, true);
    assert.equal(instJson.config.widgetSlots['model-selector'], 'cyber-glass-roster');
    assert.equal(instJson.config.activeWidgetPacks['model-selector'].id, 'cyber-glass-roster');

    // 独立切换 thinking-card 槽位不影响 model-selector 与主题包
    const actResp = await srv.inject({
      method: 'POST',
      url: '/api/widgets/activate',
      headers,
      body: JSON.stringify({ slot: 'thinking-card', packId: 'official-tc-terminal-log' }),
    });
    assert.equal(actResp.statusCode, 200);
    const actJson = actResp.json();
    assert.equal(actJson.ok, true);
    assert.equal(actJson.config.widgetSlots['thinking-card'], 'official-tc-terminal-log');
    assert.equal(actJson.config.widgetSlots['model-selector'], 'cyber-glass-roster');

    // 卸载当前激活的自定义控件包应自动安全回退到槽位默认官方包
    const unResp = await srv.inject({
      method: 'POST',
      url: '/api/widgets/uninstall',
      headers,
      body: JSON.stringify({ packId: 'cyber-glass-roster' }),
    });
    assert.equal(unResp.statusCode, 200);
    const unJson = unResp.json();
    assert.equal(unJson.ok, true);
    assert.equal(unJson.config.widgetSlots['model-selector'], 'official-ms-constellation-tree');
    const regCheck = await srv.inject({ method: 'GET', url: '/api/widgets/registry', headers });
    const msEntries = regCheck.json().registry.filter((w) => w.slot === 'model-selector');
    assert.deepEqual(
      msEntries.slice(0, 5).map((w) => w.id),
      [
        'official-ms-constellation-tree',
        'official-ms-celestial-arc',
        'official-ms-floating-silk',
        'official-ms-orbital-halo',
        'official-ms-aurora-stream',
      ],
      '5 套新模型选择器必须在分类内整体前置，且星座跃迁光树排在首位',
    );
    assert.ok(msEntries.every((w) => !String(w.name || '').includes('无容器')), '模型选择器名称不得附带（无容器）字样');
    assert.match(msEntries[0].name, /官方默认/, '星座跃迁光树必须标明官方默认');
  } finally {
    await srv.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  // 5. 运行时脚本与工坊 UI 完整性校验（vm 编译 + 4 套模型选择器渲染切换 + 主题运行时全槽位注入）
  const mrSnippet = buildHostModelReasoningRuntimeSnippet();
  const themeSnippet = buildHostThemeRuntimeSnippet();
  new vm.Script(`(() => { ${mrSnippet} })()`, { filename: 'gemineko-mr-widget-packs.js' });
  new vm.Script(`(() => { ${themeSnippet} })()`, { filename: 'gemineko-theme-widget-packs.js' });
  assert.match(themeSnippet, /function syncWidgetPacksLayer/);
  assert.match(themeSnippet, /gemineko-widget-packs-style/);
  assert.match(themeSnippet, /data-gk-thinking-card="crystal-vault"/);
  assert.match(themeSnippet, /data-gk-home-emblem="orbital-halo"/);
  assert.match(themeSnippet, /data-gk-chrome-controls="micro-crystal"/);

  const workshopSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/theme/theme-workshop.js'), 'utf8');
  assert.match(workshopSrc, /data-ws-tab="widgets"/);
  assert.match(workshopSrc, /function renderWidgetPreviewMini/);
  assert.match(workshopSrc, /function renderWidgetsTabHtml/);
  assert.match(workshopSrc, /gn-widget-preview/);
  assert.match(workshopSrc, /official-cc-micro-crystal/);
  assert.match(workshopSrc, /\/api\/widgets\/activate/);
  assert.match(workshopSrc, /GWIDGET1:/);
  assert.match(workshopSrc, /data-ws-widget-filter="portraits"/);
  assert.match(workshopSrc, /data-ws-act="portraits-all-native"/);
  assert.match(workshopSrc, /data-ws-act="portraits-all-default"/);

  // 6. 沙箱实跑 4 套模型选择器形态切换与打开关闭
  const byId = new Map();
  const mkEl = (tag) => {
    const attrs = new Map();
    const cls = new Set();
    let idVal = '';
    const el = {
      tagName: String(tag || 'div').toUpperCase(),
      nodeType: 1,
      style: {},
      dataset: {},
      children: [],
      textContent: '',
      innerHTML: '',
      get id() { return idVal; },
      set id(v) { if (idVal) byId.delete(idVal); idVal = String(v || ''); if (idVal) byId.set(idVal, el); },
      classList: { add: (...cs) => cs.forEach((c) => cls.add(c)), remove: (...cs) => cs.forEach((c) => cls.delete(c)), contains: (c) => cls.has(c) },
      setAttribute(k, v) { attrs.set(k, String(v)); if (k === 'id') el.id = v; },
      getAttribute(k) { return attrs.has(k) ? attrs.get(k) : null; },
      removeAttribute(k) { attrs.delete(k); },
      appendChild(c) { c.parentElement = el; el.children.push(c); return c; },
      insertAdjacentElement(_p, c) { c.parentElement = el; return c; },
      remove() { if (el.id) byId.delete(el.id); },
      addEventListener() {},
      removeEventListener() {},
      querySelector() { return null; },
      querySelectorAll() { return []; },
      getBoundingClientRect() { return { left: 420, top: 740, right: 620, bottom: 770, width: 200, height: 30 }; },
      closest() { return null; },
      offsetWidth: 560,
    };
    return el;
  };
  const mockRoot = mkEl('html');
  mockRoot.setAttribute('data-gk-scheme', 'dark');
  const mockTrigger = mkEl('button');
  mockTrigger.textContent = 'Gemini 4 Neon High';
  mkEl('div').appendChild(mockTrigger);
  const mockDoc = {
    documentElement: mockRoot,
    head: mkEl('head'),
    body: mkEl('body'),
    createElement: mkEl,
    getElementById: (id) => byId.get(id) || null,
    querySelector: (s) => (s === '[data-testid="model-selector-trigger"]' ? mockTrigger : null),
    querySelectorAll: () => [],
    addEventListener() {},
    removeEventListener() {},
  };
  const rafQ = [];
  const eng = new Function('window', 'document', 'navigator', 'localStorage', 'requestAnimationFrame', 'cancelAnimationFrame', `${mrSnippet}\nreturn initHostModelReasoningEngine;`)(
    { innerWidth: 1440, innerHeight: 900, addEventListener() {}, removeEventListener() {} },
    mockDoc,
    { language: 'zh-CN' },
    { getItem: () => null, setItem: () => {} },
    (fn) => { rafQ.push(fn); return rafQ.length; },
    () => {},
  )({
    server: 'http://127.0.0.1:19876',
    token: 't',
    initialConfig: { enabled: true, modelReasoningStyle: 'constellation', widgetSlots: { 'model-selector': 'official-ms-character-roster' } },
  });
  while (rafQ.length > 0) rafQ.shift()();
  assert.equal(eng.getModelSelectorRenderer(), 'character-roster');
  eng.openModelSelector();
  const msPop = byId.get('gemineko-model-selector-pop');
  assert.ok(msPop && msPop.classList.contains('is-open'), '模型选择器浮层必须成功打开');
  assert.match(msPop.innerHTML, /gk-ms-roster-grid/, '默认必须渲染猫娘点将编队台');
  assert.match(msPop.innerHTML, /data-ms-open-native="1"/, '必须保留一键回退原生列表按钮');

  for (const [packId, marker] of [
    ['official-ms-element-matrix', 'gk-ms-elem-grid'],
    ['official-ms-galaxy-map', 'gk-ms-galaxy-stage'],
    ['official-ms-prism-fan', 'gk-ms-fan-stage'],
  ]) {
    eng.applyConfig({ enabled: true, widgetSlots: { 'model-selector': packId } });
    assert.ok(msPop.innerHTML.includes(marker), `切换 ${packId} 后必须热渲染对应形态 ${marker}`);
    if (packId === 'official-ms-element-matrix') {
      assert.match(msPop.innerHTML, /data-ms-pick-planner=/, '编排模式必须提供规划模型快捷直选胶囊');
    }
  }
  for (const [packId, marker] of [
    ['official-ms-celestial-arc', 'gk-ms-fl-arc'],
    ['official-ms-constellation-tree', 'gk-ms-fl-tree'],
    ['official-ms-floating-silk', 'gk-ms-fl-silk'],
    ['official-ms-orbital-halo', 'gk-ms-fl-orbital'],
    ['official-ms-aurora-stream', 'gk-ms-fl-aurora'],
  ]) {
    eng.applyConfig({ enabled: true, widgetSlots: { 'model-selector': packId } });
    assert.equal(msPop.getAttribute('data-gk-ms-frameless'), '1', `${packId} 必须开启无容器标识`);
    assert.ok(msPop.innerHTML.includes(marker), `切换 ${packId} 后必须热渲染对应无容器形态 ${marker}`);
    assert.match(msPop.innerHTML, /gk-ms-brand-logo/, `${packId} 必须使用品牌 Logo 替代人物立绘`);
    assert.doesNotMatch(msPop.innerHTML, /gk-ms-sprite-img/, `${packId} 严禁出现中间人物立绘`);
    assert.doesNotMatch(msPop.innerHTML, /gk-ms-fl-topbar|gk-ms-fl-stat-row/, `${packId} 不得渲染顶部冗余切换工具栏或三维属性条`);
    if (packId === 'official-ms-celestial-arc') {
      assert.match(msPop.innerHTML, /<line\s+x1="280"\s+y1="226"/, '星穹光弧扇必须渲染自底边扇轴放射出的扇骨射线');
    } else if (packId === 'official-ms-orbital-halo') {
      assert.match(msPop.innerHTML, /rotate\(-14\)/, '环轨星穹舞台必须渲染强 3D -14° 倾斜土星穿插双环');
      assert.match(msPop.innerHTML, /data-ms-orbital-step/, '环轨星穹舞台必须提供旋转公转微按钮');
    }
  }
  assert.doesNotMatch(mrSnippet, /\.gk-ms-brand-logo\s*\{[^}]*clip-path:\s*polygon/i, '品牌 Logo 严禁使用硬直边 polygon 裁切，必须采用柔边溶底');
  eng.closeModelSelector();
  assert.equal(msPop.classList.contains('is-open'), false);
  eng.unmount();
});

test('无容器模型选择器轻松交互状态机：悬停自动展开 → 点一下锁定不反关 → 再点一下关闭，纯悬停移出延时收起', () => {
  const mrSnippet = buildHostModelReasoningRuntimeSnippet();
  const byId = new Map();
  const timers = new Map();
  let nextTid = 1;
  const fakeSetTimeout = (fn, ms) => {
    const id = nextTid++;
    timers.set(id, { fn, ms });
    return id;
  };
  const fakeClearTimeout = (id) => { timers.delete(id); };
  const flushTimers = () => {
    const copy = [...timers.entries()];
    timers.clear();
    for (const [, entry] of copy) entry.fn();
  };

  const mkEl = (tag) => {
    const attrs = new Map();
    const cls = new Set();
    const listeners = new Map();
    let idVal = '';
    const el = {
      tagName: tag.toUpperCase(),
      style: { setProperty() {}, removeProperty() {} },
      dataset: {},
      children: [],
      textContent: '',
      innerHTML: '',
      get id() { return idVal; },
      set id(v) { if (idVal) byId.delete(idVal); idVal = String(v || ''); if (idVal) byId.set(idVal, el); },
      classList: { add: (...cs) => cs.forEach((c) => cls.add(c)), remove: (...cs) => cs.forEach((c) => cls.delete(c)), contains: (c) => cls.has(c) },
      setAttribute(k, v) { attrs.set(k, String(v)); if (k === 'id') el.id = v; },
      getAttribute(k) { return attrs.has(k) ? attrs.get(k) : null; },
      removeAttribute(k) { attrs.delete(k); },
      appendChild(c) { c.parentElement = el; el.children.push(c); return c; },
      insertAdjacentElement(_p, c) { c.parentElement = el; return c; },
      remove() { if (el.id) byId.delete(el.id); },
      addEventListener(type, fn) {
        if (!listeners.has(type)) listeners.set(type, []);
        listeners.get(type).push(fn);
      },
      removeEventListener(type, fn) {
        const arr = listeners.get(type);
        if (!arr) return;
        listeners.set(type, arr.filter((f) => f !== fn));
      },
      emit(type, ev = {}) {
        const evt = { currentTarget: el, target: el, preventDefault() {}, stopPropagation() {}, stopImmediatePropagation() {}, ...ev };
        for (const fn of [...(listeners.get(type) || [])]) fn(evt);
      },
      querySelector() { return null; },
      querySelectorAll() { return []; },
      getBoundingClientRect() { return { left: 420, top: 740, right: 620, bottom: 770, width: 200, height: 30 }; },
      closest() { return null; },
      offsetWidth: 580,
      offsetHeight: 320,
    };
    return el;
  };

  const mockRoot = mkEl('html');
  mockRoot.setAttribute('data-gk-scheme', 'dark');
  const mockTrigger = mkEl('button');
  mockTrigger.textContent = 'Gemini 4 Neon Medium';
  mkEl('div').appendChild(mockTrigger);
  const mockDoc = {
    documentElement: mockRoot,
    head: mkEl('head'),
    body: mkEl('body'),
    createElement: mkEl,
    getElementById: (id) => byId.get(id) || null,
    querySelector: (s) => (s === '[data-testid="model-selector-trigger"]' ? mockTrigger : null),
    querySelectorAll: () => [],
    addEventListener() {},
    removeEventListener() {},
  };
  const rafQ = [];
  const eng = new Function('window', 'document', 'navigator', 'localStorage', 'requestAnimationFrame', 'cancelAnimationFrame', 'setTimeout', 'clearTimeout', `${mrSnippet}\nreturn initHostModelReasoningEngine;`)(
    { innerWidth: 1440, innerHeight: 900, addEventListener() {}, removeEventListener() {} },
    mockDoc,
    { language: 'zh-CN' },
    { getItem: () => null, setItem: () => {} },
    (fn) => { rafQ.push(fn); return rafQ.length; },
    () => {},
    fakeSetTimeout,
    fakeClearTimeout,
  )({
    server: 'http://127.0.0.1:19876',
    token: 't',
    initialConfig: { enabled: true, modelReasoningStyle: 'constellation', widgetSlots: { 'model-selector': 'official-ms-celestial-arc' } },
  });
  while (rafQ.length > 0) rafQ.shift()();

  // 1. 鼠标放上去自动展开（未锁定）
  mockTrigger.emit('mouseenter');
  const msPop = byId.get('gemineko-model-selector-pop');
  assert.ok(msPop && msPop.classList.contains('is-open'), 'mouseenter 必须自动展开无容器模型选择器');
  assert.equal(msPop.getAttribute('data-gk-ms-pinned'), '0', '悬停展开时应为未锁定状态');

  // 2. 鼠标移出后延时自动收起
  mockTrigger.emit('mouseleave');
  assert.equal(msPop.classList.contains('is-open'), true, 'mouseleave 瞬间不应立即闪退');
  flushTimers();
  assert.equal(msPop.classList.contains('is-open'), false, '延时过后纯悬停展开应自动收起');

  // 3. 重新悬停展开 -> 点一下锁定打开（绝不反关）-> 移出也不关 -> 再点一下关闭
  const realNow = Date.now;
  let fakeNow = realNow() + 2000;
  Date.now = () => fakeNow;
  try {
    mockTrigger.emit('mouseenter');
    assert.equal(msPop.classList.contains('is-open'), true);
    assert.equal(msPop.getAttribute('data-gk-ms-pinned'), '0');

    mockTrigger.emit('click');
    assert.equal(msPop.classList.contains('is-open'), true, '悬停展开后点击应锁定打开绝不反关');
    assert.equal(msPop.getAttribute('data-gk-ms-pinned'), '1', '点击后必须变为已锁定状态');

    mockTrigger.emit('mouseleave');
    flushTimers();
    assert.equal(msPop.classList.contains('is-open'), true, '已锁定状态下移出鼠标绝不自动关闭');

    mockTrigger.emit('click');
    assert.equal(msPop.classList.contains('is-open'), false, '已锁定状态下再次点击必须关闭');
  } finally {
    Date.now = realNow;
  }
  eng.unmount();
});

test('模型选择器防压盖零重叠定位（computeModelSelectorLayout）与档位器自动联动弹出/收起回归', () => {
  const overlapsRect = (a, b) => (a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top);
  const toRect = (layout, popW, popH, vh) => {
    const bottomY = vh - layout.bottom;
    return { left: layout.left, right: layout.left + popW, top: bottomY - popH, bottom: bottomY };
  };

  // 1. 宽屏左停靠北斗星穹：模型选择器左缘贴齐输入框左侧且与北斗星穹保持安全间距（零重叠）
  const wideSlider = { left: 256, top: 752, right: 528, bottom: 880 };
  const wideLayout = computeModelSelectorLayout({
    convRect: { left: 240, right: 1440 },
    compRect: { left: 540, top: 790, right: 1180, bottom: 876 },
    triggerRect: { left: 660, top: 836, right: 790, bottom: 868 },
    sliderRect: wideSlider,
    sliderDock: 'left',
    popW: 556,
    popH: 420,
    vw: 1440,
    vh: 900,
  });
  assert.ok(wideLayout.left >= wideSlider.right + 12, `宽屏左停靠时模型选择器左缘 (${wideLayout.left}) 必须严格位于北斗右缘+12 (${wideSlider.right + 12}) 右侧`);
  assert.equal(overlapsRect(toRect(wideLayout, 556, 420, 900), wideSlider), false, '宽屏左停靠必须与北斗零重叠');

  // 2. 窄分屏左停靠北斗星穹且右侧放不下：自动垂直抬升至北斗上方（零重叠）
  const tightSlider = { left: 100, top: 752, right: 372, bottom: 880 };
  const tightLayout = computeModelSelectorLayout({
    convRect: { left: 80, right: 900 },
    compRect: { left: 384, top: 790, right: 860, bottom: 876 },
    triggerRect: { left: 460, top: 836, right: 580, bottom: 868 },
    sliderRect: tightSlider,
    sliderDock: 'left',
    popW: 556,
    popH: 420,
    vw: 920,
    vh: 900,
  });
  assert.equal(overlapsRect(toRect(tightLayout, 556, 420, 900), tightSlider), false, '窄分屏左停靠放不下时必须垂直抬升与北斗零重叠');

  // 3. 右停靠北斗星穹：模型选择器保持在左侧且零重叠
  const rightSlider = { left: 860, top: 752, right: 1132, bottom: 880 };
  const rightLayout = computeModelSelectorLayout({
    convRect: { left: 240, right: 1200 },
    compRect: { left: 340, top: 790, right: 848, bottom: 876 },
    triggerRect: { left: 450, top: 836, right: 580, bottom: 868 },
    sliderRect: rightSlider,
    sliderDock: 'right',
    popW: 556,
    popH: 420,
    vw: 1280,
    vh: 900,
  });
  assert.equal(overlapsRect(toRect(rightLayout, 556, 420, 900), rightSlider), false, '右停靠北斗时必须零重叠');

  // 4. 超窄分屏上停靠北斗星穹：垂直抬升至北斗正上方且零重叠
  const topSlider = { left: 120, top: 650, right: 392, bottom: 778 };
  const topLayout = computeModelSelectorLayout({
    convRect: { left: 40, right: 640 },
    compRect: { left: 60, top: 790, right: 620, bottom: 876 },
    triggerRect: { left: 160, top: 836, right: 290, bottom: 868 },
    sliderRect: topSlider,
    sliderDock: 'top',
    popW: 556,
    popH: 420,
    vw: 680,
    vh: 900,
  });
  assert.equal(overlapsRect(toRect(topLayout, 556, 420, 900), topSlider), false, '上停靠北斗时必须抬升零重叠');

  // 4b. 输入框与输入栏小猫（dockRect）零压盖避让回归
  const compBox = { left: 260, top: 780, right: 980, bottom: 880 };
  const catDock = { left: 268, top: 710, right: 440, bottom: 786 };
  const dockAvoidLayout = computeModelSelectorLayout({
    convRect: { left: 220, right: 1200 },
    compRect: compBox,
    triggerRect: { left: 380, top: 836, right: 540, bottom: 868 },
    dockRect: catDock,
    popW: 540,
    popH: 260,
    vw: 1440,
    vh: 900,
  });
  const dockAvoidRect = toRect(dockAvoidLayout, 540, 260, 900);
  assert.equal(overlapsRect(dockAvoidRect, compBox), false, '模型选择器严禁砸进或压盖聊天输入框');
  assert.equal(overlapsRect(dockAvoidRect, catDock), false, '模型选择器严禁糊在输入栏小猫之上');

  // 5. 沙箱实跑验证：非常驻模式打开模型选择器自动弹出档位器、避开档位器、关闭模型选择器自动收起；常驻模式关闭时不收起
  const mrSnippet = buildHostModelReasoningRuntimeSnippet();
  const byId = new Map();
  const mkEl = (tag, rect = { left: 540, top: 790, right: 1180, bottom: 876, width: 640, height: 86 }) => {
    const attrs = new Map();
    const cls = new Set();
    const el = {
      tagName: String(tag || 'DIV').toUpperCase(),
      nodeType: 1,
      style: {},
      dataset: {},
      children: [],
      parentElement: null,
      textContent: '',
      innerHTML: '',
      _rect: rect,
      get offsetWidth() { return this.id === 'gemineko-model-selector-pop' ? 556 : (this.id === 'gemineko-reasoning-slider-pop' ? 272 : rect.width); },
      get offsetHeight() { return this.id === 'gemineko-model-selector-pop' ? 420 : (this.id === 'gemineko-reasoning-slider-pop' ? 128 : rect.height); },
      get id() { return attrs.get('id') || ''; },
      set id(v) { attrs.set('id', String(v)); byId.set(String(v), el); },
      classList: {
        add(...ns) { ns.forEach((n) => cls.add(n)); },
        remove(...ns) { ns.forEach((n) => cls.delete(n)); },
        contains(n) { return cls.has(n); },
      },
      setAttribute(k, v) { attrs.set(k, String(v)); if (k === 'id') byId.set(String(v), el); },
      getAttribute(k) { return attrs.has(k) ? attrs.get(k) : null; },
      removeAttribute(k) { attrs.delete(k); },
      appendChild(c) { c.parentElement = el; el.children.push(c); return c; },
      insertAdjacentElement(_pos, c) { c.parentElement = el.parentElement; return c; },
      remove() { if (el.id) byId.delete(el.id); },
      addEventListener() {},
      removeEventListener() {},
      querySelector() { return null; },
      querySelectorAll() { return []; },
      closest(sel) {
        if (sel && sel.includes('surface-composer')) return mockComposer;
        if (sel && sel.includes('conversation-view')) return mockConv;
        return null;
      },
      getBoundingClientRect() {
        if (this.id === 'gemineko-reasoning-slider-pop') {
          const l = parseFloat(this.style.left);
          const b = parseFloat(this.style.bottom);
          if (Number.isFinite(l) && Number.isFinite(b)) {
            return { left: l, right: l + 272, top: 900 - b - 128, bottom: 900 - b, width: 272, height: 128 };
          }
        }
        return this._rect;
      },
    };
    return el;
  };
  const mockConv = mkEl('div', { left: 240, top: 0, right: 1440, bottom: 900, width: 1200, height: 900 });
  const mockComposer = mkEl('div', { left: 540, top: 790, right: 1180, bottom: 876, width: 640, height: 86 });
  const mockTrigger = mkEl('button', { left: 660, top: 836, right: 790, bottom: 868, width: 130, height: 32 });
  mockTrigger.textContent = 'Gemini 4 Neon High';
  mockComposer.appendChild(mockTrigger);
  const mockRoot = mkEl('html');
  mockRoot.setAttribute('data-gk-scheme', 'light');
  const mockDoc = {
    documentElement: mockRoot,
    head: mkEl('head'),
    body: mkEl('body'),
    createElement: (t) => mkEl(t),
    getElementById: (id) => byId.get(id) || null,
    querySelector: (s) => (s === '[data-testid="model-selector-trigger"]' ? mockTrigger : (s === '[data-testid="conversation-view"]' ? mockConv : null)),
    querySelectorAll: () => [],
    addEventListener() {},
    removeEventListener() {},
  };
  const rafQ = [];
  const eng = new Function('window', 'document', 'navigator', 'localStorage', 'requestAnimationFrame', 'cancelAnimationFrame', `${mrSnippet}\nreturn initHostModelReasoningEngine;`)(
    { innerWidth: 1440, innerHeight: 900, addEventListener() {}, removeEventListener() {} },
    mockDoc,
    { language: 'zh-CN' },
    { getItem: () => null, setItem: () => {} },
    (fn) => { rafQ.push(fn); return rafQ.length; },
    () => {},
  )({
    server: 'http://127.0.0.1:19876',
    token: 't',
    initialConfig: {
      enabled: true,
      modelReasoningStyle: 'constellation',
      modelReasoningAlwaysOn: false,
      widgetSlots: { 'model-selector': 'official-ms-character-roster' },
    },
  });
  while (rafQ.length > 0) rafQ.shift()();

  // 非常驻模式：初始档位器未弹出 -> 打开模型选择器后自动弹出档位器且零遮挡
  eng.openModelSelector();
  while (rafQ.length > 0) rafQ.shift()();
  const sliderPop = byId.get('gemineko-reasoning-slider-pop');
  const msPop = byId.get('gemineko-model-selector-pop');
  assert.ok(sliderPop && sliderPop.classList.contains('is-open'), '打开模型选择器时必须自动联动弹出推理档位器');
  assert.ok(msPop && msPop.classList.contains('is-open'), '模型选择器必须成功打开');
  const sliderRight = parseFloat(sliderPop.style.left) + 272;
  const msLeft = parseFloat(msPop.style.left);
  assert.ok(msLeft >= sliderRight + 12, `模型选择器左缘 (${msLeft}) 必须避开自动弹出的北斗右缘 (${sliderRight})`);

  // 关闭模型选择器时，联动自动弹出的档位器也同步收起
  eng.closeModelSelector();
  assert.equal(msPop.classList.contains('is-open'), false);
  assert.equal(sliderPop.classList.contains('is-open'), false, '非常驻模式下关闭模型选择器时应同步收起自动弹出的档位器');

  // 开启常驻模式（模拟工坊通过 Sidecar SSE 推送无 __explicitAlwaysOn 标记的新配置，且 localStorage 曾残留旧 '0'）
  // 验证旧 localStorage '0' 绝不能锁死工坊开启的常驻开关，必须立即弹出常驻！
  eng.applyConfig({ enabled: true, modelReasoningAlwaysOn: true });
  while (rafQ.length > 0) rafQ.shift()();
  assert.equal(eng.isAlwaysOn(), true, '工坊开启常驻后 isAlwaysOn 必须立即为 true，不受 localStorage 旧 0 锁死');
  assert.equal(sliderPop.classList.contains('is-open'), true, '常驻模式下档位器应立即弹出并保持打开');
  eng.openModelSelector();
  while (rafQ.length > 0) rafQ.shift()();
  eng.closeModelSelector();
  assert.equal(sliderPop.classList.contains('is-open'), true, '常驻模式下关闭模型选择器不得误关常驻档位器');

  // 关闭常驻模式：同样无内部标记直接生效收起
  eng.applyConfig({ enabled: true, modelReasoningAlwaysOn: false });
  assert.equal(eng.isAlwaysOn(), false, '工坊关闭常驻后 isAlwaysOn 必须立即为 false');
  assert.equal(sliderPop.classList.contains('is-open'), false, '关闭常驻后档位器应立即收起');
  eng.unmount();
});

test('选完模型后模型选择器自动收起、档位器留存等待并在超时或选完后自动隐去（常驻模式除外）', async () => {
  const mrSnippet = buildHostModelReasoningRuntimeSnippet();
  const byId = new Map();
  const storage = new Map([['gemineko_model_reasoning_always_on_v1', '0']]);
  const listenersByEl = new WeakMap();
  const mkEl = (tag, rect = { left: 540, top: 790, right: 1180, bottom: 876, width: 640, height: 86 }) => {
    const attrs = new Map();
    const cls = new Set();
    const evMap = new Map();
    const el = {
      tagName: String(tag || 'DIV').toUpperCase(),
      nodeType: 1,
      style: {},
      dataset: {},
      children: [],
      parentElement: null,
      textContent: '',
      innerHTML: '',
      _rect: rect,
      get offsetWidth() { return this.id === 'gemineko-model-selector-pop' ? 556 : (this.id === 'gemineko-reasoning-slider-pop' ? 272 : rect.width); },
      get offsetHeight() { return this.id === 'gemineko-model-selector-pop' ? 420 : (this.id === 'gemineko-reasoning-slider-pop' ? 128 : rect.height); },
      get id() { return attrs.get('id') || ''; },
      set id(v) { attrs.set('id', String(v)); byId.set(String(v), el); },
      classList: {
        add(...ns) { ns.forEach((n) => cls.add(n)); },
        remove(...ns) { ns.forEach((n) => cls.delete(n)); },
        contains(n) { return cls.has(n); },
      },
      setAttribute(k, v) { attrs.set(k, String(v)); if (k === 'id') byId.set(String(v), el); },
      getAttribute(k) { return attrs.has(k) ? attrs.get(k) : null; },
      removeAttribute(k) { attrs.delete(k); },
      appendChild(c) { c.parentElement = el; el.children.push(c); return c; },
      insertAdjacentElement(_pos, c) { c.parentElement = el.parentElement; return c; },
      remove() { if (el.id) byId.delete(el.id); },
      addEventListener(type, fn) {
        if (!evMap.has(type)) evMap.set(type, []);
        evMap.get(type).push(fn);
      },
      removeEventListener() {},
      dispatchEvent(ev) {
        for (const fn of (evMap.get(ev.type) || [])) fn(ev);
        return true;
      },
      querySelector() { return null; },
      querySelectorAll() { return []; },
      closest(sel) {
        if (sel && sel.includes('surface-composer')) return mockComposer;
        if (sel && sel.includes('conversation-view')) return mockConv;
        return null;
      },
      getBoundingClientRect() { return this._rect; },
    };
    listenersByEl.set(el, evMap);
    return el;
  };

  const mockConv = mkEl('div', { left: 240, top: 0, right: 1440, bottom: 900, width: 1200, height: 900 });
  const mockComposer = mkEl('div', { left: 540, top: 790, right: 1180, bottom: 876, width: 640, height: 86 });
  const mockTrigger = mkEl('button', { left: 660, top: 836, right: 790, bottom: 868, width: 130, height: 32 });
  mockTrigger.textContent = 'Gemini 4 Neon High';
  mockComposer.appendChild(mockTrigger);
  const mockRoot = mkEl('html');
  mockRoot.setAttribute('data-gk-scheme', 'dark');
  const mockDoc = {
    documentElement: mockRoot,
    head: mkEl('head'),
    body: mkEl('body'),
    createElement: (t) => mkEl(t),
    getElementById: (id) => byId.get(id) || null,
    querySelector: (s) => (s === '[data-testid="model-selector-trigger"]' ? mockTrigger : (s === '[data-testid="conversation-view"]' ? mockConv : null)),
    querySelectorAll: () => [],
    addEventListener() {},
    removeEventListener() {},
    dispatchEvent() {},
  };

  // 用可控定时器校验等待超时自动隐去与点击档位后自动隐去
  const timers = [];
  let nextTimerId = 1;
  const fakeSetTimeout = (fn, ms) => {
    const rec = { id: nextTimerId++, fn, ms, cleared: false };
    timers.push(rec);
    return rec.id;
  };
  const fakeClearTimeout = (id) => {
    const hit = timers.find((t) => t.id === id);
    if (hit) hit.cleared = true;
  };
  const rafQ = [];
  const eng = new Function(
    'window', 'document', 'navigator', 'localStorage', 'requestAnimationFrame', 'cancelAnimationFrame', 'setTimeout', 'clearTimeout',
    `${mrSnippet}\nreturn initHostModelReasoningEngine;`,
  )(
    { innerWidth: 1440, innerHeight: 900, addEventListener() {}, removeEventListener() {} },
    mockDoc,
    { language: 'zh-CN' },
    { getItem: (k) => (storage.has(k) ? storage.get(k) : null), setItem: (k, v) => storage.set(k, String(v)) },
    (fn) => { rafQ.push(fn); return rafQ.length; },
    () => {},
    fakeSetTimeout,
    fakeClearTimeout,
  )({
    server: 'http://127.0.0.1:19876',
    token: 't',
    initialConfig: {
      enabled: true,
      modelReasoningStyle: 'constellation',
      modelReasoningAlwaysOn: false,
      widgetSlots: { 'model-selector': 'official-ms-character-roster' },
    },
  });
  while (rafQ.length > 0) rafQ.shift()();

  // 1. 打开模型选择器 -> 档位器自动弹出 -> 点击选择模型（仅选模型不点具体档位）
  eng.openModelSelector();
  while (rafQ.length > 0) rafQ.shift()();
  const msPop = byId.get('gemineko-model-selector-pop');
  const sliderPop = byId.get('gemineko-reasoning-slider-pop');
  assert.equal(msPop.classList.contains('is-open'), true);
  assert.equal(sliderPop.classList.contains('is-open'), true);

  // 模拟点击模型卡片（data-ms-key="gemini-carbon"）
  const fakeModelRow = {
    getAttribute: (k) => (k === 'data-ms-key' ? 'gemini-carbon' : null),
    closest: (sel) => (sel === '[data-ms-key]' ? fakeModelRow : null),
  };
  msPop.dispatchEvent({ type: 'click', target: fakeModelRow, preventDefault() {}, stopPropagation() {} });

  // 选完模型后：模型选择器立即收起，档位器依然留着等待用户选档位！
  assert.equal(msPop.classList.contains('is-open'), false, '选完模型后模型选择器必须立即收起');
  assert.equal(sliderPop.classList.contains('is-open'), true, '未开常驻时选完模型后档位器必须短暂留着等待选择');
  const waitTimer = timers.find((t) => !t.cleared && t.ms >= 2000 && t.ms <= 4000);
  assert.ok(waitTimer, '未开常驻且仅选模型时必须安排等待自动隐去的定时器');

  // 2. 模拟用户一直没选档位 -> 等待定时器触发后自动隐掉
  waitTimer.fn();
  assert.equal(sliderPop.classList.contains('is-open'), false, '用户未选择档位且超时后，档位器必须自动隐掉');

  // 3. 再次打开并选完档位 -> 只要未开常驻，选完档位短暂反馈后也会自动隐掉
  eng.openSlider(true);
  assert.equal(sliderPop.classList.contains('is-open'), true);
  const fakeEffortBtn = {
    getAttribute: (k) => (k === 'data-effort' ? 'high' : null),
    closest: (sel) => (sel === 'button[data-effort]' ? fakeEffortBtn : null),
  };
  sliderPop.dispatchEvent({ type: 'click', target: fakeEffortBtn, preventDefault() {}, stopPropagation() {} });
  const pickHideTimer = [...timers].reverse().find((t) => !t.cleared && t.ms >= 300 && t.ms <= 500);
  assert.ok(pickHideTimer, '未开常驻下选完档位后必须安排短延迟自动隐去');
  pickHideTimer.fn();
  assert.equal(sliderPop.classList.contains('is-open'), false, '未开常驻下选完档位后档位器必须自动隐掉');

  // 4. localStorage 原先存了 '0'，但通过工坊 applyConfig 开启常驻 -> 立刻生效且点击档位后绝不隐掉
  eng.applyConfig({ enabled: true, modelReasoningAlwaysOn: true });
  assert.equal(eng.isAlwaysOn(), true);
  assert.equal(storage.get('gemineko_model_reasoning_always_on_v1'), '1', '服务端权威配置必须反向同步更新 localStorage');
  assert.equal(sliderPop.classList.contains('is-open'), true);
  sliderPop.dispatchEvent({ type: 'click', target: fakeEffortBtn, preventDefault() {}, stopPropagation() {} });
  assert.equal(sliderPop.classList.contains('is-open'), true, '常驻模式下选完档位后档位器必须继续常驻');
  eng.unmount();
});



test('收工贴纸气泡（#gemineko-meme-finish-toast）首页/提问舞台防压盖、切页自清理、真实尺寸猫头对齐与 Configure Branches 汉化回归', async () => {
  const memeSnippet = buildHostMemeRuntimeSnippet();
  const themeSnippet = buildHostThemeRuntimeSnippet();
  const injectorSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/cdp/host-injector.mjs'), 'utf8');
  const i18nSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/cdp/host-i18n-runtime.mjs'), 'utf8');

  // 1. 静态守卫断言
  assert.match(memeSnippet, /function isFinishStickerBlockedView\(/);
  assert.match(memeSnippet, /function dismissFinishSticker\(/);
  assert.match(memeSnippet, /dock\.querySelector\('\.gk-dock-cat'\)/);
  assert.match(themeSnippet, /window\.__GEMINEKO_MEME_API__\?\.dismissFinishSticker\?\.\(\)/);
  assert.match(injectorSrc, /memeEngine\?\.dismissFinishSticker\?\.\(\)/);
  assert.match(i18nSrc, /'Configure Branches': '配置分支'/);
  assert.match(i18nSrc, /'Configure Branches': '配置分支喵'/);

  // 2. 在轻量模拟 DOM 沙箱中实测 triggerFinishSticker 阻断、定位与清理行为
  const state = {
    homeStageVisible: true,
    askStageVisible: false,
    hasResponse: false,
    dockHidden: true,
    catRect: { left: 260, top: 460, width: 100, height: 100, right: 360, bottom: 560 },
    toastEl: null,
  };
  const makeEl = (tag) => {
    const el = {
      tagName: String(tag || 'DIV').toUpperCase(),
      id: '',
      style: {},
      className: '',
      isConnected: true,
      offsetWidth: 168,
      offsetHeight: 126,
      children: [],
      listeners: {},
      innerHTML: '',
      addEventListener(ev, fn) { this.listeners[ev] = fn; },
      appendChild(child) { this.children.push(child); child.parentNode = this; child.isConnected = true; if (child.id === 'gemineko-meme-finish-toast') state.toastEl = child; return child; },
      removeChild(child) { child.isConnected = false; if (child === state.toastEl) state.toastEl = null; },
      remove() { this.isConnected = false; if (this === state.toastEl) state.toastEl = null; },
      getBoundingClientRect() { return { left: 0, top: 0, width: this.offsetWidth, height: this.offsetHeight, right: this.offsetWidth, bottom: this.offsetHeight }; },
    };
    return el;
  };
  const mockBody = makeEl('body');
  const mockHead = makeEl('head');
  const mockCat = {
    isConnected: true,
    getBoundingClientRect: () => state.catRect,
  };
  const mockDock = {
    id: 'gemineko-cdp-composer-dock',
    isConnected: true,
    classList: { contains: (c) => c === 'is-hidden' && state.dockHidden },
    querySelector: (sel) => (sel === '.gk-dock-cat' ? mockCat : null),
    getBoundingClientRect: () => ({ left: 260, top: 460, width: 320, height: 100, right: 580, bottom: 560 }),
  };
  const mockHomeStage = {
    id: 'gemineko-home-stage',
    isConnected: true,
    getBoundingClientRect: () => (state.homeStageVisible ? { left: 240, top: 330, width: 720, height: 175 } : { left: 0, top: 0, width: 0, height: 0 }),
  };
  const mockAskStage = {
    isConnected: true,
    offsetHeight: 200,
    getBoundingClientRect: () => (state.askStageVisible ? { left: 240, top: 300, width: 640, height: 220 } : { left: 0, top: 0, width: 0, height: 0 }),
  };
  const mockResp = { querySelector: () => null };
  const mockDoc = {
    body: mockBody,
    head: mockHead,
    createElement: makeEl,
    addEventListener() {},
    removeEventListener() {},
    getElementById(id) {
      if (id === 'gemineko-meme-finish-toast') return state.toastEl;
      if (id === 'gemineko-home-stage') return state.homeStageVisible ? mockHomeStage : null;
      if (id === 'gemineko-cdp-composer-dock') return mockDock;
      return null;
    },
    querySelector(sel) {
      if (sel === '[data-gk-ask-stage="1"]') return state.askStageVisible ? mockAskStage : null;
      return null;
    },
    querySelectorAll(sel) {
      if (sel.includes('agent-response')) return state.hasResponse ? [mockResp] : [];
      return [];
    },
  };
  const mockWin = {
    innerWidth: 1280,
    innerHeight: 800,
    __GEMINEKO_THEME_API__: { getDockConfig: () => ({ side: 'left' }) },
  };
  const sandbox = {
    window: mockWin,
    document: mockDoc,
    getComputedStyle: () => ({ display: 'flex', visibility: 'visible', opacity: '1' }),
    MutationObserver: class { observe() {} disconnect() {} },
    fetch: async () => ({
      ok: true,
      json: async () => ({
        available: true,
        memes: [{ caption: '吉米启动!', tag: 'happy', keywords: '启动', url: 'http://127.0.0.1/m.png' }],
      }),
    }),
    setTimeout,
    clearTimeout,
  };
  const initFn = vm.runInNewContext(`${memeSnippet}\ninitHostMemeEngine;`, sandbox);
  const api = initFn({
    server: 'http://127.0.0.1:0',
    dockId: 'gemineko-cdp-composer-dock',
    initialConfig: { enabled: true, memes: { enabled: true, inlineRender: false, autoFinishSticker: true } },
  });
  await new Promise((r) => setTimeout(r, 15));

  // 场景 A：首页迎宾舞台可见时，禁止弹出收工贴纸
  api.triggerFinishSticker();
  assert.equal(state.toastEl, null, '空白首页可见时严禁弹出收工贴纸压盖迎宾面板');

  // 场景 B：ask_question 提问舞台可见时，同样禁止弹出
  state.homeStageVisible = false;
  state.askStageVisible = true;
  state.hasResponse = true;
  api.triggerFinishSticker();
  assert.equal(state.toastEl, null, 'ask_question 提问舞台激活时严禁弹出收工贴纸');

  // 场景 C：正常对话页且小猫可见时，严格居中对齐 .gk-dock-cat（centerX = 260 + 50 = 310, top = 460 - 126 - 10 = 324）
  state.askStageVisible = false;
  state.dockHidden = false;
  api.triggerFinishSticker();
  assert.ok(state.toastEl, '正常对话页应弹出收工贴纸');
  assert.equal(state.toastEl.style.left, `${310 - 168 / 2}px`, '应按实测宽度水平居中对齐猫本体');
  assert.equal(state.toastEl.style.top, `${460 - 126 - 10}px`, '应按实测高度停靠在猫头正上方 10px 处');

  // 场景 D：切回首页时调用 dismissFinishSticker 立即清除残留贴纸
  state.homeStageVisible = true;
  api.dismissFinishSticker();
  assert.equal(state.toastEl, null, '切回首页后应立即销毁残留收工贴纸');
  api.unmount();
});

test('对话干活页承接并丰富深浅色双翼疏朗星空（严格避让专注/壁纸/Browser Hole 与零动效）', () => {
  const runtimeSrc = buildHostThemeRuntimeSnippet();
  assert.match(
    runtimeSrc,
    /\[data-gk-scheme="dark"\]:not\(\[data-gk-intensity="minimal"\]\):not\(\[data-gk-focus="1"\]\):not\(\[data-gk-wallpaper="on"\]\)\s+\[data-testid="conversation-view"\]:not\(\[data-has-browser-hole="true"\]\)::before/,
    '深色对话页应渲染主疏朗星海层'
  );
  assert.match(
    runtimeSrc,
    /\[data-gk-scheme="dark"\]:not\(\[data-gk-intensity="minimal"\]\):not\(\[data-gk-focus="1"\]\):not\(\[data-gk-wallpaper="on"\]\)\s+\[data-testid="conversation-view"\]:not\(\[data-has-browser-hole="true"\]\)::after/,
    '深色对话页应渲染轻呼吸微闪点睛星层'
  );
  assert.match(
    runtimeSrc,
    /\[data-gk-scheme="light"\]:not\(\[data-gk-intensity="minimal"\]\):not\(\[data-gk-focus="1"\]\):not\(\[data-gk-wallpaper="on"\]\)\s+\[data-testid="conversation-view"\]:not\(\[data-has-browser-hole="true"\]\)::before/,
    '浅色对话页应同步渲染克制水晶棱镜微尘层'
  );
  assert.match(
    runtimeSrc,
    /@keyframes\s+gkConvStarTwinkle\b/,
    '应定义对话页星辰呼吸微闪关键帧动画'
  );
  assert.match(
    runtimeSrc,
    /\[data-gk-focus="1"\],\s*\[data-gk-motion="off"\]\)\s*:is\([\s\S]*?\[data-testid="conversation-view"\]::after/,
    '专注模式与关闭动效时必须停用对话页星空微闪动画'
  );
});

test('方案 B 综合回归：五大控件主题精修、Dock 双行防截断与 i18n 漏翻/Worked for 触发器修复', () => {
  // 1. 验证 host-theme-runtime 片段语法合法、包含 10.1~10.6 五块方案 B 规则与 12 个清理标记，且未破坏浅色纯白画布与侧栏规则
  const themeSnippet = buildHostThemeRuntimeSnippet();
  assert.doesNotThrow(() => new Function('ctx', `${themeSnippet}\nreturn initHostThemeSuite;`));
  assert.match(themeSnippet, /THEME_STYLE_VERSION\s*=\s*'0\.9\.19-plan-b-native-controls-v1'/);
  assert.doesNotMatch(themeSnippet, /:has\([^)]+\)/, '严禁引入高开销 :has() 选择器');
  for (const marker of [
    '10.1 右侧「+ 新建标签页 / 快捷启动面板」',
    '10.2 「⋮ 会话三点菜单」及通用浮动下拉菜单',
    '10.3 顶部「分屏标签栏（Tab Bar）」与顶栏操作图标',
    '10.4 猫耳「猫窝总览（[data-testid="overview-panel"]）」精修与底端极光星徽收尾',
    '10.5 主对话区微控件',
    '10.6 方案 B 极简 / 专注 / 静态动效收敛',
    'data-gk-overview-open',
    'data-gk-quick-launch',
    'data-gk-sp-search',
    'data-gk-sp-search-input',
    'data-gk-sp-item',
    'data-gk-pane-tab',
    'data-gk-pane-action-btn',
    'data-gk-overview-toggle-active',
    'data-gk-overview-item',
    'data-gk-msg-action-btn',
    'data-gk-msg-timestamp',
    'data-gk-file-pill',
  ]) {
    assert.ok(themeSnippet.includes(marker), `host-theme-runtime 应包含方案 B 标记：${marker}`);
  }
  assert.match(
    themeSnippet,
    /html\[data-gk-theme\]\[data-gk-intensity="optical-neko"\]\[data-gk-scheme="light"\]\s*\{\s*--background:\s*#FFFFFF\s*!important;/,
    '必须保留 optical-neko 浅色纯白画布基准'
  );
  assert.match(
    themeSnippet,
    /\[class\*="bg-sidebar"\]:not\(button\)[\s\S]*?:not\(\[data-testid="new-conversation-button"\]\)/,
    '必须保留侧栏新聊按钮排除守卫'
  );

  // 2. 验证 host-injector Dock 气泡双行防截断结构与深浅色/右停靠/折叠态及旧选择器向后兼容
  const injSnippet = buildCdpOverlayScript('http://127.0.0.1:19876');
  assert.doesNotThrow(() => new Function(injSnippet));
  assert.match(
    injSnippet,
    /<div class="gk-top-row">\s*<span class="gk-phase">编排模式<\/span>\s*<span class="gk-action">思考中<\/span>\s*<\/div>\s*<div class="gk-sub-row">\s*<span class="gk-title-chip"><\/span>\s*<span class="gk-model">gemini-4-neon<\/span>\s*<span class="gk-tool"><\/span>\s*<\/div>/,
    'Dock 气泡应将 .gk-title-chip 移入第二行 .gk-sub-row，第一行仅保留 .gk-phase 与 .gk-action'
  );
  assert.match(injSnippet, /max-width:\s*min\(calc\(340px \* var\(--gk-dock-badge-scale/, 'Dock 气泡应放宽 max-width 防止动作文案被截断');
  assert.match(injSnippet, /\.has-title \.gk-model\s*\{\s*display:\s*none;/, '佩戴勋章称号时应隐藏冗余模型名改用精简副标题');
  assert.match(injSnippet, /\.gk-sub-row\.is-empty\s*\{\s*display:\s*none;/, '第二行无内容时必须隐藏以防出现空行');
  for (const compatSel of [
    '.gk-dock-cat',
    '.gk-dock-badge',
    '.gk-phase',
    '.gk-action',
    '.gk-dock-theme-btn',
    '.gk-collapse-btn',
    '.is-dark',
    '.is-right',
    '.is-collapsed',
  ]) {
    assert.ok(injSnippet.includes(compatSel), `Dock 气泡必须保持兼容选择器/状态类：${compatSel}`);
  }

  // 3. 验证 host-i18n 新增 5 处词条、Worked for 规则与 agent-response 内拆分节点扫描隔离
  assert.equal(translateHostText('Search or enter a URL', 'zh'), '搜索或输入网址');
  assert.equal(translateHostText('Search or enter a URL', 'neko-zh'), '搜索工作区或输入网址…');
  assert.equal(translateHostText('Open File', 'zh'), '打开文件');
  assert.equal(translateHostText('Open File', 'neko-zh'), '打开文件');
  assert.equal(translateHostText('Side Question', 'zh'), '支线提问');
  assert.equal(translateHostText('Side Question', 'neko-zh'), '支线快问喵');
  assert.equal(translateHostText('Remote Control', 'zh'), '远程控制');
  assert.equal(translateHostText('Remote Control', 'neko-zh'), '远程托管');
  assert.equal(translateHostText('Split', 'zh'), '分屏视图');
  assert.equal(translateHostText('Split', 'neko-zh'), '分屏视图');
  assert.equal(translateHostText('Worked for 7m', 'zh'), '已工作 7m');
  assert.equal(translateHostText('Worked for 7m', 'neko-zh'), '猫猫打工 7m');
  assert.equal(translateHostText('Worked for 12s', 'zh'), '已工作 12s');
  assert.equal(translateHostText('Worked for 12s', 'neko-zh'), '猫猫打工 12s');

  // 4. 在最小模拟 DOM 中验证 agent-response 内的 Worked for 拆分节点可被翻译且正文/代码区严格保持英文原样
  const i18nSnippet = buildHostI18nRuntimeSnippet();
  class MiniText {
    constructor(v = '') {
      this.nodeType = 3;
      this.nodeValue = String(v);
      this.parentNode = null;
      this.parentElement = null;
      this.isConnected = false;
    }
  }
  class MiniEl {
    constructor(tag, attrs = {}) {
      this.nodeType = 1;
      this.tagName = String(tag).toUpperCase();
      this.attributes = new Map(Object.entries(attrs).map(([k, v]) => [k, String(v)]));
      this.children = [];
      this.parentNode = null;
      this.parentElement = null;
      this.isConnected = false;
    }
    _setConnected(flag) {
      this.isConnected = flag;
      for (const ch of this.children) {
        if (ch.nodeType === 1) ch._setConnected(flag);
        else ch.isConnected = flag;
      }
    }
    appendChild(ch) {
      ch.parentNode = this;
      ch.parentElement = this;
      if (ch._setConnected) ch._setConnected(this.isConnected);
      else ch.isConnected = this.isConnected;
      this.children.push(ch);
      return ch;
    }
    getAttribute(k) { return this.attributes.has(k) ? this.attributes.get(k) : null; }
    setAttribute(k, v) { this.attributes.set(k, String(v)); }
    hasAttribute(k) { return this.attributes.has(k); }
    get textContent() {
      return this.children.map((ch) => (ch.nodeType === 3 ? ch.nodeValue : ch.textContent)).join('');
    }
    matches(selList) {
      for (const raw of String(selList).split(',')) {
        const s = raw.trim();
        if (!s) continue;
        if (s.startsWith('#')) {
          if (this.getAttribute('id') === s.slice(1)) return true;
        } else if (s.startsWith('.')) {
          if ((this.getAttribute('class') || '').split(/\s+/).includes(s.slice(1))) return true;
        } else {
          const m = /^\[([^=\]]+)(?:="([^"]*)")?\]$/.exec(s);
          if (m) {
            const cur = this.getAttribute(m[1]);
            if (cur != null && (m[2] === undefined || cur === m[2])) return true;
          } else if (this.tagName === s.toUpperCase()) {
            return true;
          }
        }
      }
      return false;
    }
    closest(selList) {
      let cur = this;
      while (cur && cur.nodeType === 1) {
        if (cur.matches(selList)) return cur;
        cur = cur.parentElement;
      }
      return null;
    }
    querySelectorAll(selList) {
      const out = [];
      const walk = (el) => {
        for (const ch of el.children) {
          if (ch.nodeType === 1) {
            if (ch.matches(selList)) out.push(ch);
            walk(ch);
          }
        }
      };
      walk(this);
      return out;
    }
  }
  const htmlEl = new MiniEl('HTML');
  htmlEl.isConnected = true;
  const bodyEl = new MiniEl('BODY');
  htmlEl.appendChild(bodyEl);

  const searchInput = new MiniEl('INPUT', { placeholder: 'Search or enter a URL' });
  bodyEl.appendChild(searchInput);

  const agentResp = new MiniEl('DIV', { 'data-testid': 'agent-response' });
  const workedBtn = new MiniEl('BUTTON', { 'data-testid': 'worked-for-collapsible' });
  const prefixSpan = new MiniEl('SPAN');
  const prefixTxt = new MiniText('Worked for ');
  prefixSpan.appendChild(prefixTxt);
  const durSpan = new MiniEl('SPAN');
  const durTxt = new MiniText('7m');
  durSpan.appendChild(durTxt);
  workedBtn.appendChild(prefixSpan);
  workedBtn.appendChild(durSpan);
  agentResp.appendChild(workedBtn);

  const plannerBody = new MiniEl('DIV', { 'data-testid': 'planner-response-text' });
  const plannerProse = new MiniText('Worked for 7m');
  const codeBlock = new MiniEl('CODE');
  const codeTxt = new MiniText('Worked for 7m');
  codeBlock.appendChild(codeTxt);
  plannerBody.appendChild(plannerProse);
  plannerBody.appendChild(codeBlock);
  agentResp.appendChild(plannerBody);
  bodyEl.appendChild(agentResp);

  const mockDoc = {
    documentElement: htmlEl,
    body: bodyEl,
    hidden: false,
    addEventListener() {},
    removeEventListener() {},
    createTreeWalker(rootEl, _what, filter) {
      const accepted = [];
      const visit = (node) => {
        for (const ch of node.children) {
          const dec = filter && typeof filter.acceptNode === 'function' ? filter.acceptNode(ch) : 1;
          if (dec === 2) continue;
          if (dec === 1) accepted.push(ch);
          if (ch.nodeType === 1) visit(ch);
        }
      };
      if (rootEl && rootEl.children) visit(rootEl);
      let i = -1;
      return { nextNode() { i += 1; return i < accepted.length ? accepted[i] : null; } };
    },
  };
  class DummyObserver {
    observe() {}
    disconnect() {}
    takeRecords() { return []; }
  }
  const initI18n = new Function(
    'window',
    'document',
    'navigator',
    'NodeFilter',
    'MutationObserver',
    `${i18nSnippet}\nreturn initHostI18nEngine;`,
  )({ addEventListener() {}, removeEventListener() {} }, mockDoc, { language: 'zh-CN', languages: ['zh-CN'] }, { SHOW_ELEMENT: 1, SHOW_TEXT: 4, FILTER_ACCEPT: 1, FILTER_REJECT: 2, FILTER_SKIP: 3 }, DummyObserver);

  const i18nApi = initI18n({ enabled: true, i18n: { mode: 'neko-zh', autoChineseStyle: 'neko-zh' } });
  assert.equal(searchInput.getAttribute('placeholder'), '搜索工作区或输入网址…');
  assert.equal(prefixTxt.nodeValue, '猫猫打工 ');
  assert.equal(durTxt.nodeValue, '7m');
  assert.equal(plannerProse.nodeValue, 'Worked for 7m', 'planner-response-text 正文绝不能被翻译');
  assert.equal(codeTxt.nodeValue, 'Worked for 7m', '代码标签内容绝不能被翻译');

  i18nApi.applyConfig({ enabled: true, i18n: { mode: 'off' } });
  assert.equal(prefixTxt.nodeValue, 'Worked for ');
  assert.equal(searchInput.getAttribute('placeholder'), 'Search or enter a URL');
  i18nApi.unmount();
});

test('记忆容量真实 Token 解析、CHECKPOINT 压缩滞回与 5 档套餐（Free/Plus/Pro/Ultra 5x/Ultra 20x）额度语音回归', async () => {
  // 1. 完整注入脚本与语音片段均须通过 vm.Script 编译校验
  const voiceSnippet = buildHostVoiceRuntimeSnippet();
  const overlayScript = buildCdpOverlayScript('http://127.0.0.1:43210', { sideToken: 'test-tok' });
  assert.doesNotThrow(() => new vm.Script(buildQuotaContextMonitorSnippet()));
  assert.doesNotThrow(() => new vm.Script(voiceSnippet));
  assert.doesNotThrow(() => new vm.Script(overlayScript));

  // 2. 模型配额分组、有效窗口与倒计时解析
  assert.equal(resolveModelQuotaGroup('gemini-4-neon-high'), 'gemini');
  assert.equal(resolveModelQuotaGroup('claude-opus-5-5-high'), 'claude_gpt');
  assert.equal(resolveModelQuotaGroup('gpt-6.2-sol'), 'claude_gpt');
  assert.equal(resolveModelQuotaGroup('gemini-pro-orchestrator-neon'), 'orchestrator');
  assert.equal(resolveModelContextLimit('gemini-4-neon-high'), 500_000);
  assert.equal(resolveModelContextLimit('claude-opus-5-5-high'), 500_000);
  assert.equal(resolveModelContextLimit('claude-3.7-sonnet'), 200_000);
  assert.equal(resolveModelContextLimit('gpt-6.2-sol'), 272_000);
  assert.equal(parseQuotaResetDurationMs('Your quota will reset after 4h48m8s.'), (4 * 3600 + 48 * 60 + 8) * 1000);
  assert.equal(parseQuotaResetDurationMs('本周猫粮已消耗一部分，将在 2 天 3 小时 后满血补齐喵。'), (2 * 86400 + 3 * 3600) * 1000);

  // 3. 5 档套餐识别覆盖 Free / Plus / Pro / Ultra 5x / Ultra 20x
  assert.equal(normalizePlanTier('Free'), 'free');
  assert.equal(normalizePlanTier('Antigravity Individual'), 'free');
  assert.equal(normalizePlanTier('Google AI Plus'), 'plus');
  assert.equal(normalizePlanTier('Google AI Pro'), 'pro');
  assert.equal(normalizePlanTier('Google AI Ultra (5x)'), 'ultra-5x');
  assert.equal(normalizePlanTier('Google AI Ultra 20x'), 'ultra-20x');

  // 4. 原生上下文指示器解析（支持百分比与 token 分数，绝不误吃配额文案）
  assert.deepEqual(parseContextIndicatorText('Context window: 87%'), {
    ratio: 0.87,
    pct: 87,
    usedTokens: 0,
    limitTokens: 0,
    source: 'dom-indicator',
  });
  assert.deepEqual(parseContextIndicatorText('435k / 500k tokens'), {
    ratio: 0.87,
    pct: 87,
    usedTokens: 435_000,
    limitTokens: 500_000,
    source: 'dom-indicator',
  });
  assert.equal(parseContextIndicatorText('上下文占用 91%')?.ratio, 0.91);
  assert.equal(parseContextIndicatorText('Weekly Limit Remaining: 18%'), null);

  // 5. transcript.jsonl 真实顶层 input_tokens + cache_read_tokens 解析 + CHECKPOINT 清零 + 彻底废除 fileSize 误报
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gemineko-quota-ctx-'));
  try {
    const convDir = path.join(tmpDir, 'brain', '11111111-2222-3333-4444-555555555555');
    const logsDir = path.join(convDir, '.system_generated', 'logs');
    fs.mkdirSync(logsDir, { recursive: true });
    const logPath = path.join(logsDir, 'transcript.jsonl');
    const t0 = Date.now() - 5000;

    // 写入大量历史冗余数据使文件超过 2MB，随后触发 CHECKPOINT 压缩并回落到 45k tokens
    const padding = 'x'.repeat(20_000);
    const bulkLines = [];
    for (let i = 0; i < 110; i += 1) {
      bulkLines.push(JSON.stringify({ step_index: i + 1, type: 'GENERIC', content: padding, created_at: new Date(t0 - 10_000 + i).toISOString() }));
    }
    bulkLines.push(JSON.stringify({
      step_index: 200,
      type: 'PLANNER_RESPONSE',
      model: 'gemini-4-neon-high',
      input_tokens: 460_000,
      cache_read_tokens: 15_000,
      output_tokens: 500,
      created_at: new Date(t0 - 2000).toISOString(),
    }));
    // 普通 GENERIC 工具报错（生图配额 / agy-dart 45KB 限制）绝不能误判成模型限流
    bulkLines.push(JSON.stringify({
      step_index: 201,
      type: 'GENERIC',
      error: 'image generation quota exceeded, try again later: HTTP 429',
      created_at: new Date(t0 - 1500).toISOString(),
    }));
    bulkLines.push(JSON.stringify({
      step_index: 202,
      type: 'GENERIC',
      error: 'tool call denied by pre-tool hook: [agy-dart protection] exceeding the 45 KB context limit',
      created_at: new Date(t0 - 1400).toISOString(),
    }));
    // 发生 CHECKPOINT 自动压缩，之后新一步回落到 45k
    bulkLines.push(JSON.stringify({
      step_index: 203,
      type: 'CHECKPOINT',
      input_tokens: 475_000,
      cache_read_tokens: 0,
      output_tokens: 5800,
      content: '# Resuming from a compaction',
      created_at: new Date(t0 - 1000).toISOString(),
    }));
    bulkLines.push(JSON.stringify({
      step_index: 204,
      type: 'PLANNER_RESPONSE',
      model: 'gemini-4-neon-high',
      input_tokens: 5_000,
      cache_read_tokens: 40_000,
      output_tokens: 300,
      content: '压缩后继续执行',
      created_at: new Date(t0).toISOString(),
    }));
    fs.writeFileSync(logPath, `${bulkLines.join('\n')}\n`, 'utf8');
    assert.ok(fs.statSync(logPath).size > 2 * 1024 * 1024, '测试日志须超过 2MB 以验证彻底废除体积盲猜');

    const afterCompact = readConversationLiveActivity(convDir, t0 + 1000);
    assert.equal(afterCompact.contextTokens, 45_000);
    assert.equal(afterCompact.tokenRatio, 0.09);
    assert.equal(afterCompact.contextRatio, 0.09);
    assert.equal(afterCompact.quotaState, 'ok', 'GENERIC 生图/工具报错绝不能误触发模型额度告急');

    // 继续增长到 440k / 500k (88%)
    fs.appendFileSync(logPath, `${JSON.stringify({
      step_index: 205,
      type: 'PLANNER_RESPONSE',
      model: 'gemini-4-neon-high',
      input_tokens: 15_000,
      cache_read_tokens: 425_000,
      output_tokens: 400,
      created_at: new Date(t0 + 2000).toISOString(),
    })}\n`, 'utf8');
    const highCtx = readConversationLiveActivity(convDir, t0 + 3000);
    assert.equal(highCtx.contextTokens, 440_000);
    assert.equal(highCtx.tokenRatio, 0.88);
    assert.equal(highCtx.contextRatio, 0.88);

    // 真实模型 API ERROR_MESSAGE 429 限流（带 4h48m8s 倒计时）
    fs.appendFileSync(logPath, `${JSON.stringify({
      step_index: 206,
      type: 'ERROR_MESSAGE',
      model: 'gemini-4-neon-high',
      error: 'API error: RESOURCE_EXHAUSTED (code 429): You have exhausted your capacity on this model. Your quota will reset after 4h48m8s.',
      created_at: new Date(t0 + 4000).toISOString(),
    })}\n`, 'utf8');
    const rateLimited = readConversationLiveActivity(convDir, t0 + 5000);
    assert.equal(rateLimited.quotaState, 'low');
    assert.equal(rateLimited.quotaGroup, 'gemini');
    assert.ok(rateLimited.quotaResetAt, '应解析出预计重置时间');

    // 当倒计时到达后，自动翻转为 reset
    const afterResetMs = t0 + 4000 + (4 * 3600 + 48 * 60 + 10) * 1000;
    const autoReset = readConversationLiveActivity(convDir, afterResetMs);
    assert.equal(autoReset.quotaState, 'reset');

    // 验证 detectTranscriptQuotaSignal 过滤精度
    assert.equal(detectTranscriptQuotaSignal({ type: 'GENERIC', error: 'image generation quota exceeded HTTP 429' }).state, 'none');
    assert.equal(detectTranscriptQuotaSignal({ type: 'ERROR_MESSAGE', error: 'HTTP 429 RESOURCE_EXHAUSTED' }).state, 'low');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  // 6. 全 5 档套餐配额状态机矩阵 + 记忆容量滞回 + 分池防串台
  const baseTime = 1_700_000_000_000;

  // 6a. Free 免费用户（仅 Weekly 单池，英文面板）
  {
    const ev = createContextQuotaEvaluator();
    ev.evaluate({ activity: { conversationId: 'c-free', model: 'gemini-4-neon-high', tokenRatio: 0.2 }, nowMs: baseTime });
    const lowSnap = parseQuotaPanelSnapshot('Models & Usage\nYour plan: Free\nGemini Models\nWeekly Limit Remaining: 18%\nYou have used some of your weekly limit, it will fully refresh in 3d 2h.', baseTime + 1000);
    assert.equal(lowSnap.planTier, 'free');
    assert.equal(lowSnap.groups.gemini.effectiveRemainingPct, 18);
    assert.equal(lowSnap.groups.gemini.limitWindow, 'weekly');
    const rLow = ev.evaluate({ activity: { conversationId: 'c-free', model: 'gemini-4-neon-high', tokenRatio: 0.25 }, domQuota: lowSnap, nowMs: baseTime + 1000 });
    assert.equal(rLow.shouldSpeakQuotaLow, true);
    assert.equal(rLow.planTier, 'free');

    const resetSnap = parseQuotaPanelSnapshot('Models & Usage\nYour plan: Free\nGemini Models\nWeekly Limit Remaining: 100%', baseTime + 5000);
    const rReset = ev.evaluate({ activity: { conversationId: 'c-free', model: 'gemini-4-neon-high', tokenRatio: 0.25 }, domQuota: resetSnap, nowMs: baseTime + 5000 });
    assert.equal(rReset.shouldSpeakQuotaReset, true);
  }

  // 6b. Google AI Plus 用户（仅 Weekly 单池，简体中文面板 + 倒计时到期自动满血播报）
  {
    const ev = createContextQuotaEvaluator();
    ev.evaluate({ activity: { conversationId: 'c-plus', model: 'gemini-4-hydrogen-high', tokenRatio: 0.1 }, nowMs: baseTime });
    const plusSnap = parseQuotaPanelSnapshot('模型与配额\n当前方案：Google AI Plus\nGemini 模型\n每周剩余配额 12%\n已消耗部分每周配额，将在 2 小时 后完全重置。', baseTime + 1000);
    assert.equal(plusSnap.planTier, 'plus');
    const r1 = ev.evaluate({ activity: { conversationId: 'c-plus', model: 'gemini-4-hydrogen-high', tokenRatio: 0.1 }, domQuota: plusSnap, nowMs: baseTime + 1000 });
    assert.equal(r1.shouldSpeakQuotaLow, true);
    // 2 小时后即使用户没打开设置面板，仍能准确触发 quota-reset
    const r2 = ev.evaluate({ activity: { conversationId: 'c-plus', model: 'gemini-4-hydrogen-high', tokenRatio: 0.1 }, nowMs: baseTime + 1000 + 2 * 3_600_000 + 5_000 });
    assert.equal(r2.shouldSpeakQuotaReset, true);
  }

  // 6c. Google AI Pro 用户（双池 5h + Weekly 短板效应 + 分模型组防串台 + 周余 72% 时 5h 刷新满血触发）
  {
    const ev = createContextQuotaEvaluator();
    ev.evaluate({ activity: { conversationId: 'c-pro', model: 'gemini-4-neon-high', tokenRatio: 0.3 }, nowMs: baseTime });
    const proSnap = parseQuotaPanelSnapshot(
      '模型与猫粮配额\n当前猫窝方案：Google AI Pro\nGemini 模型\n5 小时剩余猫粮 14%\n本周剩余猫粮 72%\nClaude 与 GPT 模型\n5 小时剩余猫粮 95%\n本周剩余猫粮 90%',
      baseTime + 1000,
    );
    assert.equal(proSnap.planTier, 'pro');
    assert.equal(proSnap.groups.gemini.effectiveRemainingPct, 14);
    assert.equal(proSnap.groups.gemini.limitWindow, 'both');
    assert.equal(proSnap.groups.claude_gpt.effectiveRemainingPct, 90);

    // 切到满格的 Claude 模型绝不乱报低额度
    const onClaude = ev.evaluate({ activity: { conversationId: 'c-pro', model: 'claude-sonnet-5-5-high', tokenRatio: 0.3 }, domQuota: proSnap, nowMs: baseTime + 1000 });
    assert.equal(onClaude.shouldSpeakQuotaLow, false);
    assert.equal(onClaude.quotaRemainingPct, 90);

    // 切回 Gemini 模型触发低额度（因为 5h 短板 14% <= 20%）
    const onGeminiLow = ev.evaluate({ activity: { conversationId: 'c-pro', model: 'gemini-4-neon-high', tokenRatio: 0.3 }, nowMs: baseTime + 2000 });
    assert.equal(onGeminiLow.shouldSpeakQuotaLow, true);
    assert.equal(onGeminiLow.quotaRemainingPct, 14);

    // 5 小时后 Gemini 的 5h 池刷新回 100%，尽管周剩余仍为 72%，有效剩余从 14% -> 72% 仍应触发 quota-reset
    const proRefreshed = parseQuotaPanelSnapshot(
      '模型与猫粮配额\n当前猫窝方案：Google AI Pro\nGemini 模型\n5 小时剩余猫粮 100%\n本周剩余猫粮 72%',
      baseTime + 60_000,
    );
    const onGeminiReset = ev.evaluate({ activity: { conversationId: 'c-pro', model: 'gemini-4-neon-high', tokenRatio: 0.3 }, domQuota: proRefreshed, nowMs: baseTime + 60_000 });
    assert.equal(onGeminiReset.shouldSpeakQuotaReset, true);
    assert.equal(onGeminiReset.quotaRemainingPct, 72);
  }

  // 6d. Google AI Ultra 5x 用户（高倍双池 + AI Credits + 记忆容量滞回验证）
  {
    const ev = createContextQuotaEvaluator();
    ev.evaluate({ activity: { conversationId: 'c-u5', model: 'claude-opus-5-5-high', tokenRatio: 0.5 }, nowMs: baseTime });
    const u5Snap = parseQuotaPanelSnapshot(
      'Models & Usage\nYour plan: Google AI Ultra (5x)\nAvailable AI credits: 12,500\nClaude and GPT models\nFive Hour Limit Remaining: 100%\nWeekly Limit Remaining: 16%',
      baseTime + 1000,
    );
    assert.equal(u5Snap.planTier, 'ultra-5x');
    assert.equal(u5Snap.aiCredits, 12_500);
    // 即使 5h 还是 100%，周配额短板 16% 仍须准确播报 quota-low
    const rLow = ev.evaluate({ activity: { conversationId: 'c-u5', model: 'claude-opus-5-5-high', tokenRatio: 0.86 }, domQuota: u5Snap, nowMs: baseTime + 1000 });
    assert.equal(rLow.shouldSpeakQuotaLow, true);
    assert.equal(rLow.shouldSpeakContextHigh, true);
    assert.equal(rLow.quotaRemainingPct, 16);
    // 记忆容量仍在 88% 不重复刷屏
    const rHold = ev.evaluate({ activity: { conversationId: 'c-u5', model: 'claude-opus-5-5-high', tokenRatio: 0.88 }, nowMs: baseTime + 2000 });
    assert.equal(rHold.shouldSpeakContextHigh, false);
    // /compact 回落到 20%（<= 65% 解锁），随后再次涨到 89% 应重新触发 context-high
    ev.evaluate({ activity: { conversationId: 'c-u5', model: 'claude-opus-5-5-high', tokenRatio: 0.2 }, nowMs: baseTime + 3000 });
    const rAgain = ev.evaluate({ activity: { conversationId: 'c-u5', model: 'claude-opus-5-5-high', tokenRatio: 0.89 }, nowMs: baseTime + 4000 });
    assert.equal(rAgain.shouldSpeakContextHigh, true);
  }

  // 6e. Google AI Ultra 20x 用户（支持 used 反向换算 + 原生上下文指示器优先覆盖日志估算）
  {
    const ev = createContextQuotaEvaluator();
    ev.evaluate({ activity: { conversationId: 'c-u20', model: 'gemini-4-carbon-high', tokenRatio: 0.4 }, nowMs: baseTime });
    const u20Snap = parseQuotaPanelSnapshot(
      'Models & Usage\nYour plan: Google AI Ultra 20x\nAvailable AI credits: 50,000\nGemini Models\nWeekly Limit: 85% used',
      baseTime + 1000,
    );
    assert.equal(u20Snap.planTier, 'ultra-20x');
    assert.equal(u20Snap.groups.gemini.effectiveRemainingPct, 15);
    const rU20 = ev.evaluate({
      activity: { conversationId: 'c-u20', model: 'gemini-4-carbon-high', tokenRatio: 0.4 },
      domContext: parseContextIndicatorText('Context window: 90%'),
      domQuota: u20Snap,
      nowMs: baseTime + 1000,
    });
    assert.equal(rU20.planTier, 'ultra-20x');
    assert.equal(rU20.contextSource, 'dom-indicator');
    assert.equal(rU20.contextPct, 90);
    assert.equal(rU20.shouldSpeakContextHigh, true);
    assert.equal(rU20.shouldSpeakQuotaLow, true);
  }

  // 7. 猫娘点将编队台悬停切换左侧预览绝不重建右侧 .gk-ms-roster-list，防止滚动弹回顶部
  const mrSnippet = buildHostModelReasoningRuntimeSnippet();
  assert.doesNotThrow(() => new vm.Script(mrSnippet));
  assert.ok(mrSnippet.includes('overscroll-behavior: contain'), '右侧模型列表应包含 overscroll-behavior: contain 防滚动穿透');
  assert.ok(mrSnippet.includes('patchMsCharacterRosterPreview(pop, found)'), 'character-roster mouseover 应原地局部更新左侧预览，绝不重建滚动列表');
  assert.ok(mrSnippet.includes('patchMsCharacterRosterPreview(pop, selectedItem)'), 'character-roster mouseleave 应原地还原左侧预览，绝不重建滚动列表');
});

test('全量哈基米立绘拆分 6 大单控件包：默认值、精简变体、native 停用、旧配置双向同步与运行时回归', async () => {
  const portraitCases = [
    { slot: 'composer-dock', defId: 'official-dock-classic', altId: 'official-dock-mini-cat', altRenderer: 'mini-cat' },
    { slot: 'inline-cat', defId: 'official-ic-sprite-badge', altId: 'official-ic-minimal-avatar', altRenderer: 'minimal-avatar' },
    { slot: 'home-stage', defId: 'official-hs-five-cats', altId: 'official-hs-compact-roster', altRenderer: 'compact-roster' },
    { slot: 'corner-watermark', defId: 'official-wm-crest-sprite', altId: 'official-wm-crest-only', altRenderer: 'crest-only' },
    { slot: 'ask-stage', defId: 'official-as-ponder-stage', altId: 'official-as-compact-bubble', altRenderer: 'compact-bubble' },
    { slot: 'startup-stage', defId: 'official-ss-starlight-sketch', altId: 'official-ss-quick-flash', altRenderer: 'quick-flash' },
  ];

  // 1. 默认挂载与防官方保留 ID 仿冒
  const freshCfg = sanitizeHostThemeConfig({});
  for (const c of portraitCases) {
    assert.equal(freshCfg.widgetSlots[c.slot], c.defId, `${c.slot} 默认应挂载官方立绘包 ${c.defId}`);
    assert.equal(
      sanitizeWidgetPack({ id: c.defId, slot: c.slot, name: '仿冒官方立绘' }).ok,
      false,
      `官方保留立绘包 ID ${c.defId} 不允许被社区包覆盖`,
    );
    assert.equal(
      sanitizeWidgetPack({ id: c.altId, slot: c.slot, name: '仿冒官方变体' }).ok,
      false,
      `官方保留立绘变体 ID ${c.altId} 不允许被社区包覆盖`,
    );
  }

  // 2. 社区自定义立绘包消毒与 GWIDGET1 口令往返
  const customDock = sanitizeWidgetPack({
    id: 'my-floating-mini-neko',
    slot: 'composer-dock',
    name: '飘浮透明迷你小猫',
    renderer: 'mini-cat',
    customCss: '#gemineko-cdp-composer-dock { opacity: 0.92; }',
  });
  assert.equal(customDock.ok, true);
  assert.equal(customDock.pack.renderer, 'mini-cat');
  const share = encodeWidgetShareCode(customDock.pack);
  assert.equal(share.ok, true);
  const decoded = decodeWidgetShareCode(share.shareCode);
  assert.equal(decoded.ok, true);
  assert.equal(decoded.pack.slot, 'composer-dock');
  assert.equal(decoded.pack.renderer, 'mini-cat');

  // 3. 历史布尔开关与新立绘控件槽位的双向兼容同步
  const fromLegacyOff = sanitizeHostThemeConfig({
    watermark: { enabled: false },
    askStageEnabled: false,
    startup: { enabled: false },
  });
  assert.equal(fromLegacyOff.watermark.enabled, false);
  assert.equal(fromLegacyOff.widgetSlots['corner-watermark'], 'native');
  assert.equal(fromLegacyOff.askStageEnabled, false);
  assert.equal(fromLegacyOff.widgetSlots['ask-stage'], 'native');
  assert.equal(fromLegacyOff.startup.enabled, false);
  assert.equal(fromLegacyOff.widgetSlots['startup-stage'], 'native');

  const fromSlotNative = sanitizeHostThemeConfig(
    {
      widgetSlots: {
        ...freshCfg.widgetSlots,
        'corner-watermark': 'native',
        'ask-stage': 'native',
        'startup-stage': 'native',
      },
    },
    freshCfg,
  );
  assert.equal(fromSlotNative.watermark.enabled, false);
  assert.equal(fromSlotNative.askStageEnabled, false);
  assert.equal(fromSlotNative.startup.enabled, false);

  // 已选 crest-only 变体时单独刷新 watermark.enabled=true 绝不覆盖用户变体
  const crestOnlyCfg = sanitizeHostThemeConfig(
    { widgetSlots: { ...freshCfg.widgetSlots, 'corner-watermark': 'official-wm-crest-only' } },
    freshCfg,
  );
  const keepVariant = sanitizeHostThemeConfig({ watermark: { enabled: true, opacity: 0.2 } }, crestOnlyCfg);
  assert.equal(keepVariant.watermark.enabled, true);
  assert.equal(keepVariant.widgetSlots['corner-watermark'], 'official-wm-crest-only');

  // 4. Sidecar API 逐槽位激活精简变体 & 切 native 停用
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gk-portraits-widget-'));
  const sideToken = 'test-portrait-token';
  const srv = await createHiveSidecarServer({
    port: 0,
    disableNetwork: true,
    enableCdp: false,
    autoHealNativePatch: false,
    sideToken,
    bundlePath: path.join(REPO_ROOT, 'dist', 'gemineko-hive.js'),
    spritesSourceDir: path.join(REPO_ROOT, 'assets', 'sprites'),
    logoPngPath: path.join(REPO_ROOT, 'assets', 'logo.png'),
    themeConfigPath: path.join(tmpDir, 'theme.json'),
    runtimeEndpointPath: path.join(tmpDir, 'runtime-endpoint.json'),
    themePacksDir: path.join(tmpDir, 'themes'),
    widgetPacksDir: path.join(tmpDir, 'widgets'),
    githubCachePath: path.join(tmpDir, 'gh.json'),
  });
  try {
    const headers = { 'content-type': 'application/json', 'x-sidecar-token': sideToken };
    for (const c of portraitCases) {
      const actAlt = await srv.inject({
        method: 'POST',
        url: '/api/widgets/activate',
        headers,
        body: JSON.stringify({ slot: c.slot, packId: c.altId }),
      });
      assert.equal(actAlt.statusCode, 200);
      assert.equal(actAlt.json().config.widgetSlots[c.slot], c.altId);
      assert.equal(actAlt.json().config.activeWidgetPacks[c.slot].renderer, c.altRenderer);

      const actNative = await srv.inject({
        method: 'POST',
        url: '/api/widgets/activate',
        headers,
        body: JSON.stringify({ slot: c.slot, packId: 'native' }),
      });
      assert.equal(actNative.statusCode, 200);
      assert.equal(actNative.json().config.widgetSlots[c.slot], 'native');
    }
  } finally {
    await srv.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  // 5. 运行时脚本全量语法编译与关键渲染钩子校验
  const injectorScript = buildCdpOverlayScript('http://127.0.0.1:43210', 'data:image/png;base64,AA==', {
    sideToken: 'tok',
    themeConfig: freshCfg,
  });
  const themeSnippet = buildHostThemeRuntimeSnippet();
  const startupSnippet = buildHostStartupRuntimeSnippet();
  new vm.Script(injectorScript, { filename: 'gemineko-host-injector-portraits.js' });
  new vm.Script(`(() => { ${themeSnippet} })()`, { filename: 'gemineko-theme-portraits.js' });
  new vm.Script(`(() => { ${startupSnippet} })()`, { filename: 'gemineko-startup-portraits.js' });

  assert.match(injectorScript, /function resolveHostSlotRenderer/);
  assert.match(injectorScript, /data-gk-dock-mode="mini-cat"/);
  assert.match(injectorScript, /data-gk-inline-mode="minimal-avatar"/);
  assert.match(themeSnippet, /data-gk-home-stage="compact-roster"/);
  assert.match(themeSnippet, /data-gk-home-stage="native"/);
  assert.match(themeSnippet, /is-native-bar/);
  assert.match(themeSnippet, /gk-home-widgets-btn/);
  assert.match(themeSnippet, /data-gk-corner-watermark="crest-only"/);
  assert.match(themeSnippet, /data-gk-ask-stage-pack="compact-bubble"/);
  assert.match(startupSnippet, /function resolveStartupStageRenderer/);
  assert.match(startupSnippet, /quick-flash/);
});

test('哈基米语音包拆分 voice-pack 独立控件槽位：四模式调度、HTTPS 远程音频源门禁、旧开关双向同步与运行时回归', async () => {
  // 1. 默认挂载与官方保留 ID 防仿冒
  const defCfg = sanitizeHostThemeConfig({});
  assert.equal(defCfg.widgetSlots['voice-pack'], 'official-vp-full-cast');
  for (const reservedId of ['official-vp-full-cast', 'official-vp-interactive-only', 'official-vp-subtitle-only']) {
    assert.equal(
      sanitizeWidgetPack({ id: reservedId, slot: 'voice-pack', name: '仿冒官方语音包' }).ok,
      false,
      `官方保留语音包 ID ${reservedId} 不可被第三方覆盖`,
    );
  }

  // 2. 社区自定义语音包安全消毒（HTTPS audioBaseUrl 白名单 + 非法协议拦截 + volumeScale 夹紧 + GWIDGET1 往返）
  const badUrlPack = sanitizeWidgetPack({
    id: 'community-bad-voice',
    slot: 'voice-pack',
    name: '非法协议测试语音包',
    renderer: 'custom-audio',
    options: { audioBaseUrl: 'http://insecure.example.com/audio', volumeScale: 99 },
  });
  assert.equal(badUrlPack.ok, true);
  assert.equal(badUrlPack.pack.options.audioBaseUrl, undefined, '非 HTTPS 音频源必须被剥离');
  assert.equal(badUrlPack.pack.options.volumeScale, 1.5, 'volumeScale 必须安全夹紧到上限 1.5');
  assert.ok(badUrlPack.warnings.some((w) => /audioBaseUrl/i.test(w)));

  const goodVoicePack = sanitizeWidgetPack({
    id: 'community-kawaii-voice',
    slot: 'voice-pack',
    name: '社区甜美二创语音包',
    renderer: 'custom-audio',
    options: { audioBaseUrl: 'https://cdn.example.com/gemineko-voice///', volumeScale: 0.8 },
  });
  assert.equal(goodVoicePack.ok, true);
  assert.equal(goodVoicePack.pack.options.audioBaseUrl, 'https://cdn.example.com/gemineko-voice');
  const shareRes = encodeWidgetShareCode(goodVoicePack.pack);
  assert.equal(shareRes.ok, true);
  const decRes = decodeWidgetShareCode(shareRes.shareCode);
  assert.equal(decRes.ok, true);
  assert.equal(decRes.pack.slot, 'voice-pack');
  assert.equal(decRes.pack.options.audioBaseUrl, 'https://cdn.example.com/gemineko-voice');

  // 3. resolveVoicePackMode 与 createVoiceScheduler 四模式裁决回归
  const sampleLines = {
    'task-done-1': { roles: { neon: { zh: '任务搞定喵~', en: 'Task done meow~' } } },
    'egg-poke-1': { roles: { neon: { zh: '别戳头啦！', en: 'Hey stop poking!' } } },
  };
  const daytime = new Date(2026, 10, 30, 14, 0, 0);
  const sched = createVoiceScheduler({ linesMap: sampleLines, nowFn: () => daytime.getTime() });

  // 3a. native 彻底静默（不播音频、不弹字幕）
  const rNative = sched.evaluate({
    cfg: { enabled: true, widgetSlots: { 'voice-pack': 'native' } },
    triggerKind: 'easterEgg',
    role: 'neon',
    voiceId: 'egg-poke-1',
    bypassCooldown: true,
    nowMs: daytime.getTime(),
    nowDate: daytime,
  });
  assert.equal(rNative.allow, false);
  assert.equal(rNative.playAudio, false);
  assert.equal(rNative.showSubtitle, false);
  assert.equal(rNative.reason, 'voice-pack-native');

  // 3b. interactive-only 拦截被动事件，放行主动彩蛋
  const rPassiveBlocked = sched.evaluate({
    cfg: { enabled: true, widgetSlots: { 'voice-pack': 'official-vp-interactive-only' } },
    triggerKind: 'event',
    role: 'neon',
    voiceId: 'task-done-1',
    bypassCooldown: true,
    nowMs: daytime.getTime(),
    nowDate: daytime,
  });
  assert.equal(rPassiveBlocked.allow, false);
  assert.equal(rPassiveBlocked.reason, 'voice-pack-interactive-only');

  const rActiveAllowed = sched.evaluate({
    cfg: { enabled: true, widgetSlots: { 'voice-pack': 'official-vp-interactive-only' } },
    triggerKind: 'easterEgg',
    role: 'neon',
    voiceId: 'egg-poke-1',
    bypassCooldown: true,
    nowMs: daytime.getTime(),
    nowDate: daytime,
  });
  assert.equal(rActiveAllowed.allow, true);
  assert.equal(rActiveAllowed.playAudio, true);
  assert.equal(rActiveAllowed.showSubtitle, true);

  // 3c. subtitle-only 0 声音但保留双语字幕
  const rSubOnly = sched.evaluate({
    cfg: { enabled: true, widgetSlots: { 'voice-pack': 'official-vp-subtitle-only' }, voice: { enabled: false } },
    triggerKind: 'event',
    role: 'neon',
    voiceId: 'task-done-1',
    bypassCooldown: true,
    nowMs: daytime.getTime(),
    nowDate: daytime,
  });
  assert.equal(rSubOnly.allow, true);
  assert.equal(rSubOnly.playAudio, false);
  assert.equal(rSubOnly.showSubtitle, true);
  assert.equal(rSubOnly.reason, 'voice-pack-subtitle-only');

  // 3d. 社区自定义 HTTPS 音频源 + volumeScale 生效
  const rCustom = sched.evaluate({
    cfg: {
      enabled: true,
      voice: { enabled: true, volume: 1.0 },
      widgetSlots: { 'voice-pack': 'community-kawaii-voice' },
      activeWidgetPacks: { 'voice-pack': goodVoicePack.pack },
    },
    triggerKind: 'easterEgg',
    role: 'neon',
    voiceId: 'egg-poke-1',
    bypassCooldown: true,
    nowMs: daytime.getTime(),
    nowDate: daytime,
  });
  assert.equal(rCustom.allow, true);
  assert.equal(rCustom.playAudio, true);
  assert.equal(rCustom.volume, 0.8);
  assert.equal(rCustom.audioPath, 'https://cdn.example.com/gemineko-voice/neon/egg-poke-1.mp3');
  assert.equal(resolveVoicePackMode({ widgetSlots: { 'voice-pack': 'native' } }).renderer, 'native');

  // 4. 旧配置 voice.enabled / easterEggs.soundEnabled 与 voice-pack 槽位双向同步
  const legacyMuted = sanitizeHostThemeConfig({ voice: { enabled: false } });
  assert.equal(legacyMuted.voice.enabled, false);
  assert.equal(legacyMuted.easterEggs.soundEnabled, false);
  assert.equal(legacyMuted.widgetSlots['voice-pack'], 'native');

  const subOnlyCfg = sanitizeHostThemeConfig(
    { widgetSlots: { ...defCfg.widgetSlots, 'voice-pack': 'official-vp-subtitle-only' } },
    defCfg,
  );
  assert.equal(subOnlyCfg.widgetSlots['voice-pack'], 'official-vp-subtitle-only');
  assert.equal(subOnlyCfg.voice.enabled, false);
  assert.equal(subOnlyCfg.easterEggs.soundEnabled, false);

  const restoredFull = sanitizeHostThemeConfig({ voice: { enabled: true } }, subOnlyCfg);
  assert.equal(restoredFull.voice.enabled, true);
  assert.equal(restoredFull.widgetSlots['voice-pack'], 'official-vp-full-cast');

  // 5. Sidecar API 切换官方 3 档与 native + 运行时脚本编译检查
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gk-voice-widget-'));
  const sideToken = 'test-voice-pack-tok';
  const srv = await createHiveSidecarServer({
    port: 0,
    disableNetwork: true,
    enableCdp: false,
    autoHealNativePatch: false,
    sideToken,
    bundlePath: path.join(REPO_ROOT, 'dist', 'gemineko-hive.js'),
    spritesSourceDir: path.join(REPO_ROOT, 'assets', 'sprites'),
    logoPngPath: path.join(REPO_ROOT, 'assets', 'logo.png'),
    themeConfigPath: path.join(tmpDir, 'theme.json'),
    runtimeEndpointPath: path.join(tmpDir, 'runtime-endpoint.json'),
    themePacksDir: path.join(tmpDir, 'themes'),
    widgetPacksDir: path.join(tmpDir, 'widgets'),
    githubCachePath: path.join(tmpDir, 'gh.json'),
  });
  try {
    const headers = { 'content-type': 'application/json', 'x-sidecar-token': sideToken };
    for (const packId of ['official-vp-interactive-only', 'official-vp-subtitle-only', 'native', 'official-vp-full-cast']) {
      const resp = await srv.inject({
        method: 'POST',
        url: '/api/widgets/activate',
        headers,
        body: JSON.stringify({ slot: 'voice-pack', packId }),
      });
      assert.equal(resp.statusCode, 200);
      assert.equal(resp.json().config.widgetSlots['voice-pack'], packId);
    }
  } finally {
    await srv.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  const voiceSnippet = buildHostVoiceRuntimeSnippet();
  const eggSnippet = buildHostEasterEggsRuntimeSnippet();
  const startupSnippet = buildHostStartupRuntimeSnippet();
  new vm.Script(`(() => { ${voiceSnippet} })()`, { filename: 'gemineko-voice-widget.js' });
  new vm.Script(`(() => { ${eggSnippet} })()`, { filename: 'gemineko-egg-voice-widget.js' });
  new vm.Script(`(() => { ${startupSnippet} })()`, { filename: 'gemineko-startup-voice-widget.js' });
  assert.match(voiceSnippet, /resolveVoicePackMode/);
  assert.match(voiceSnippet, /fallbackSrc/);
  assert.match(eggSnippet, /official-vp-subtitle-only/);
  assert.match(startupSnippet, /voicePackMuted/);
  const wsSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/theme/theme-workshop.js'), 'utf8');
  assert.match(wsSrc, /data-ws-act="open-voice-widgets"/);
});

function createSolidRgbaPng(width, height, rgba) {
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const crcTable = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    crcTable[n] = c >>> 0;
  }
  const chunk = (type, data) => {
    const typeBuf = Buffer.from(type, 'ascii');
    const lenBuf = Buffer.alloc(4);
    lenBuf.writeUInt32BE(data.length, 0);
    const body = Buffer.concat([typeBuf, data]);
    let crc = 0xffffffff;
    for (let i = 0; i < body.length; i += 1) crc = crcTable[(crc ^ body[i]) & 0xff] ^ (crc >>> 8);
    const crcBuf = Buffer.alloc(4);
    crcBuf.writeUInt32BE((crc ^ 0xffffffff) >>> 0, 0);
    return Buffer.concat([lenBuf, body, crcBuf]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const raw = Buffer.alloc(height * (1 + width * 4));
  for (let y = 0; y < height; y += 1) {
    const rowOff = y * (1 + width * 4);
    raw[rowOff] = 0;
    for (let x = 0; x < width; x += 1) {
      const pxOff = rowOff + 1 + x * 4;
      raw[pxOff] = rgba[0];
      raw[pxOff + 1] = rgba[1];
      raw[pxOff + 2] = rgba[2];
      raw[pxOff + 3] = rgba[3];
    }
  }
  return Buffer.concat([
    sig,
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

test('星穹飒影动态立绘（official-wm-heroic-live / heroic-live）：消毒、GWIDGET1 编解码、?pack=heroic 路由回退、缓存隔离与 10 张多帧 APNG 校验', async () => {
  // 1. 注册表内置加载、防官方 ID 仿冒、社区 heroic-live 消毒与 GWIDGET1 口令往返
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gk-heroic-wm-'));
  try {
    const widgetMgr = createWidgetPackManager({
      widgetsDir: path.join(tmpDir, 'widgets'),
      disableNetwork: true,
    });
    const heroicPack = widgetMgr.getPackById('official-wm-heroic-live');
    assert.ok(heroicPack, '内置注册表应包含 official-wm-heroic-live');
    assert.equal(heroicPack.slot, 'corner-watermark');
    assert.equal(heroicPack.renderer, 'heroic-live');
    assert.equal(heroicPack.builtin, true);
    assert.equal(heroicPack.official, true);
    assert.equal(widgetMgr.getPackById('official-dock-heroic'), null, '已迁移离场的 official-dock-heroic 不应残留于注册表');

    // 旧配置若含 official-dock-heroic 自动平滑归位到 official-dock-classic
    const migratedCfg = sanitizeHostThemeConfig({ widgetSlots: { 'composer-dock': 'official-dock-heroic' } });
    assert.equal(migratedCfg.widgetSlots['composer-dock'], 'official-dock-classic');

    assert.equal(
      sanitizeWidgetPack({ id: 'official-wm-heroic-live', slot: 'corner-watermark', name: '仿冒飒影', renderer: 'heroic-live' }).ok,
      false,
      '官方保留 ID official-wm-heroic-live 不允许被第三方覆盖',
    );

    const customHeroic = sanitizeWidgetPack({
      id: 'my-cyber-heroic-wm',
      slot: 'corner-watermark',
      name: '极光飒影动态立绘',
      renderer: 'heroic-live',
      customCss: '#gemineko-corner-watermark[data-gk-wm-mode="heroic-live"] { opacity: 0.94; }',
    });
    assert.equal(customHeroic.ok, true);
    assert.equal(customHeroic.pack.renderer, 'heroic-live');

    const encodedCustom = encodeWidgetShareCode(customHeroic.pack);
    assert.equal(encodedCustom.ok, true);
    assert.match(encodedCustom.shareCode, /^GWIDGET1:/);
    const decodedCustom = decodeWidgetShareCode(encodedCustom.shareCode);
    assert.equal(decodedCustom.ok, true);
    assert.equal(decodedCustom.pack.slot, 'corner-watermark');
    assert.equal(decodedCustom.pack.renderer, 'heroic-live');

    const encodedOfficial = encodeWidgetShareCode(heroicPack);
    assert.equal(encodedOfficial.ok, true);
    const decodedOfficial = decodeWidgetShareCode(encodedOfficial.shareCode);
    assert.equal(decodedOfficial.ok, true);
    assert.equal(decodedOfficial.pack.id, 'remix-wm-heroic-live');
    assert.equal(decodedOfficial.pack.renderer, 'heroic-live');

    // 1b. 校验仓库内 10 张 assets/sprites/heroic/*.png 均为多帧透明 APNG（含 acTL 块 >= 12 帧）且对应 GIF 均存在
    const realHeroicDir = path.join(REPO_ROOT, 'assets', 'sprites', 'heroic');
    const expectedFiles = [
      'neon-idle.png', 'neon-thinking.png', 'neon-reading.png', 'neon-editing.png', 'neon-running.png', 'neon-asking.png',
      'hydrogen-heroic.png', 'carbon-heroic.png', 'claude-heroic.png', 'gpt-heroic.png',
    ];
    for (const fn of expectedFiles) {
      const fp = path.join(realHeroicDir, fn);
      assert.ok(fs.existsSync(fp), `缺少动态立绘 APNG: ${fn}`);
      const buf = fs.readFileSync(fp);
      const actlIdx = buf.indexOf(Buffer.from('acTL'));
      assert.ok(actlIdx > 0, `${fn} 必须为多帧 APNG（含 acTL 块）`);
      const frameCount = buf.readUInt32BE(actlIdx + 4);
      assert.ok(frameCount >= 12, `${fn} 动画帧数过少: ${frameCount}`);
    }

    // 2. 服务端 /gemineko-sprites/<file>?pack=heroic 路由、回退链、路径穿越防护与缓存隔离
    const spritesDir = path.join(tmpDir, 'sprites');
    const heroicDir = path.join(spritesDir, 'heroic');
    const spriteCacheDir = path.join(tmpDir, 'sprite-cache');
    fs.mkdirSync(heroicDir, { recursive: true });

    const cuteNeonThinking = createSolidRgbaPng(64, 64, [236, 72, 153, 255]);
    const cuteHydrogenThinking = createSolidRgbaPng(64, 64, [59, 130, 246, 255]);
    const eggAsset = createSolidRgbaPng(32, 32, [245, 158, 11, 255]);
    const startupAsset = createSolidRgbaPng(32, 32, [99, 102, 241, 255]);
    const heroicNeonThinking = createSolidRgbaPng(64, 96, [56, 189, 248, 255]);
    const heroicNeonIdle = createSolidRgbaPng(64, 96, [139, 92, 246, 255]);
    const heroicHydrogen = createSolidRgbaPng(64, 96, [14, 165, 233, 255]);

    fs.writeFileSync(path.join(spritesDir, 'neon-thinking.png'), cuteNeonThinking);
    fs.writeFileSync(path.join(spritesDir, 'hydrogen-thinking.png'), cuteHydrogenThinking);
    fs.writeFileSync(path.join(spritesDir, 'egg-maodie-boss.png'), eggAsset);
    fs.writeFileSync(path.join(spritesDir, 'startup-twin-sister.png'), startupAsset);
    fs.writeFileSync(path.join(heroicDir, 'neon-thinking.png'), heroicNeonThinking);
    fs.writeFileSync(path.join(heroicDir, 'neon-idle.png'), heroicNeonIdle);
    fs.writeFileSync(path.join(heroicDir, 'hydrogen-heroic.png'), heroicHydrogen);

    const sideToken = 'test-heroic-dock-tok';
    const srv = await createHiveSidecarServer({
      port: 0,
      disableNetwork: true,
      enableCdp: false,
      autoHealNativePatch: false,
      sideToken,
      bundlePath: path.join(REPO_ROOT, 'dist', 'gemineko-hive.js'),
      spritesSourceDir: spritesDir,
      spriteCacheDir,
      logoPngPath: path.join(REPO_ROOT, 'assets', 'logo.png'),
      themeConfigPath: path.join(tmpDir, 'theme.json'),
      runtimeEndpointPath: path.join(tmpDir, 'runtime-endpoint.json'),
      themePacksDir: path.join(tmpDir, 'themes'),
      widgetPacksDir: path.join(tmpDir, 'widgets-srv'),
      githubCachePath: path.join(tmpDir, 'gh.json'),
    });
    try {
      const fetchBin = async (relUrl) => {
        const r = await fetch(`${srv.origin}${relUrl}`);
        return {
          statusCode: r.status,
          headers: Object.fromEntries(r.headers.entries()),
          buf: Buffer.from(await r.arrayBuffer()),
        };
      };

      // 2a. 存在动作精准命中 heroic/neon-thinking.png
      const hitAction = await fetchBin('/gemineko-sprites/neon-thinking.png?pack=heroic&q=512');
      assert.equal(hitAction.statusCode, 200);
      assert.equal(hitAction.headers['x-gemineko-sprite-pack'], 'heroic');
      assert.equal(hitAction.headers['x-gemineko-fallback'], undefined);
      assert.equal(Buffer.compare(hitAction.buf, heroicNeonThinking), 0);

      // 2b. 其余角色缺失动作自动回退 <role>-heroic.png
      const hitRoleHeroic = await fetchBin('/gemineko-sprites/hydrogen-thinking.png?pack=heroic&q=512');
      assert.equal(hitRoleHeroic.statusCode, 200);
      assert.equal(hitRoleHeroic.headers['x-gemineko-sprite-pack'], 'heroic');
      assert.equal(hitRoleHeroic.headers['x-gemineko-fallback'], '1');
      assert.equal(Buffer.compare(hitRoleHeroic.buf, heroicHydrogen), 0);

      // 2c. 角色无 heroic 专属图时回退 neon-<action>.png
      const hitNeonAct = await fetchBin('/gemineko-sprites/claude-thinking.png?pack=heroic&q=512');
      assert.equal(hitNeonAct.statusCode, 200);
      assert.equal(hitNeonAct.headers['x-gemineko-sprite-pack'], 'heroic');
      assert.equal(hitNeonAct.headers['x-gemineko-fallback'], '1');
      assert.equal(Buffer.compare(hitNeonAct.buf, heroicNeonThinking), 0);

      // 2d. 动作也缺失时回退 heroic/neon-idle.png
      const hitNeonIdle = await fetchBin('/gemineko-sprites/claude-running.png?pack=heroic&q=512');
      assert.equal(hitNeonIdle.statusCode, 200);
      assert.equal(hitNeonIdle.headers['x-gemineko-sprite-pack'], 'heroic');
      assert.equal(hitNeonIdle.headers['x-gemineko-fallback'], '1');
      assert.equal(Buffer.compare(hitNeonIdle.buf, heroicNeonIdle), 0);

      // 2e. 非法 pack / 路径穿越参数安全忽略，回退默认萌版
      for (const badPack of ['../etc', '..%2Fheroic', 'evil-pack', 'heroic/../../secret']) {
        const badRes = await fetchBin(`/gemineko-sprites/neon-thinking.png?pack=${badPack}&q=512`);
        assert.equal(badRes.statusCode, 200);
        assert.equal(badRes.headers['x-gemineko-sprite-pack'], undefined);
        assert.equal(Buffer.compare(badRes.buf, cuteNeonThinking), 0);
      }

      // 2e-2. 全息星轨光雕资产路由 ?pack=holo 精准命中、缺失角色回退 holo/neon.png（绝不退回伴侣台实色图）
      const holoDir = path.join(spritesDir, 'holo');
      fs.mkdirSync(holoDir, { recursive: true });
      const holoNeon = createSolidRgbaPng(64, 96, [56, 189, 248, 255]);
      const holoClaude = createSolidRgbaPng(64, 96, [249, 115, 22, 255]);
      fs.writeFileSync(path.join(holoDir, 'neon.png'), holoNeon);
      fs.writeFileSync(path.join(holoDir, 'claude.png'), holoClaude);

      const holoHitDirect = await fetchBin('/gemineko-sprites/claude-holo.png?pack=holo&q=512');
      assert.equal(holoHitDirect.statusCode, 200);
      assert.equal(holoHitDirect.headers['x-gemineko-sprite-pack'], 'holo');
      assert.equal(holoHitDirect.headers['x-gemineko-fallback'], undefined);
      assert.equal(Buffer.compare(holoHitDirect.buf, holoClaude), 0);

      const holoFallbackNeon = await fetchBin('/gemineko-sprites/gpt-holo.png?pack=holo&q=512');
      assert.equal(holoFallbackNeon.statusCode, 200);
      assert.equal(holoFallbackNeon.headers['x-gemineko-sprite-pack'], 'holo');
      assert.equal(holoFallbackNeon.headers['x-gemineko-fallback'], '1');
      assert.equal(Buffer.compare(holoFallbackNeon.buf, holoNeon), 0);

      // 2e-3. 一级白名单直出路径 /gemineko-sprites/holo/<role>.png（兼容旧版冷启代理 + 路径穿越拦截）
      const holoDirectPath = await fetchBin('/gemineko-sprites/holo/claude.png?v=1.0.3');
      assert.equal(holoDirectPath.statusCode, 200);
      assert.equal(holoDirectPath.headers['x-gemineko-sprite-pack'], 'holo');
      assert.equal(holoDirectPath.headers['x-gemineko-fallback'], undefined);
      assert.equal(Buffer.compare(holoDirectPath.buf, holoClaude), 0);

      const holoDirectFallback = await fetchBin('/gemineko-sprites/holo/gpt.png?v=1.0.3');
      assert.equal(holoDirectFallback.statusCode, 200);
      assert.equal(holoDirectFallback.headers['x-gemineko-sprite-pack'], 'holo');
      assert.equal(holoDirectFallback.headers['x-gemineko-fallback'], '1');
      assert.equal(Buffer.compare(holoDirectFallback.buf, holoNeon), 0);

      const holoTraversalRes = await fetchBin('/gemineko-sprites/holo/..%2Fsecret.png');
      assert.equal(holoTraversalRes.statusCode, 400);

      // 2f. static startup 与 egg 资产不受 ?pack=heroic 劫持
      const eggRes = await fetchBin('/gemineko-sprites/egg-maodie-boss.png?pack=heroic');
      assert.equal(eggRes.statusCode, 200);
      assert.equal(eggRes.headers['x-gemineko-sprite-cache'], 'static-egg');
      assert.equal(Buffer.compare(eggRes.buf, eggAsset), 0);

      const startupRes = await fetchBin('/gemineko-sprites/startup-twin-sister.png?pack=heroic');
      assert.equal(startupRes.statusCode, 200);
      assert.equal(startupRes.headers['x-gemineko-sprite-cache'], 'static-startup');
      assert.equal(Buffer.compare(startupRes.buf, startupAsset), 0);

      // 2g. 分级缩放缓存键彻底隔离 pack 与默认萌版，且保留竖长非正方形比例
      const cuteTier = await fetchBin('/gemineko-sprites/neon-thinking.png?q=384');
      const heroicTier = await fetchBin('/gemineko-sprites/neon-thinking.png?q=384&pack=heroic');
      assert.equal(cuteTier.statusCode, 200);
      assert.equal(heroicTier.statusCode, 200);
      assert.notEqual(Buffer.compare(cuteTier.buf, heroicTier.buf), 0, 'pack=heroic 与默认萌版分级缩放缓存绝不能串图');
      // 若本机已装 Pillow 成功缩放，校验竖长比例保持（宽 < 高）且缓存文件名含 pack__heroic 隔离前缀
      if (heroicTier.headers['x-gemineko-sprite-cache'] === 'miss' || heroicTier.headers['x-gemineko-sprite-cache'] === 'hit') {
        assert.equal(heroicTier.buf.readUInt32BE(16), 256, 'heroic 2:3 竖图 q=384 宽度应保持比例为 256');
        assert.equal(heroicTier.buf.readUInt32BE(20), 384, 'heroic 2:3 竖图 q=384 高度应为 384');
        const tierFiles = fs.readdirSync(path.join(spriteCacheDir, '384'));
        assert.ok(tierFiles.some((f) => f.startsWith('pack__heroic-neon-thinking-')), '缓存目录应使用 pack__heroic 隔离前缀');
        assert.ok(tierFiles.some((f) => f.startsWith('default-neon-thinking-')), '缓存目录应保留 default 前缀');
      }

      // 2h. Sidecar API 激活 official-wm-heroic-live 与 crest-sprite 互切
      const headers = { 'content-type': 'application/json', 'x-sidecar-token': sideToken };
      const actHeroic = await srv.inject({
        method: 'POST',
        url: '/api/widgets/activate',
        headers,
        body: JSON.stringify({ slot: 'corner-watermark', packId: 'official-wm-heroic-live' }),
      });
      assert.equal(actHeroic.statusCode, 200);
      assert.equal(actHeroic.json().config.widgetSlots['corner-watermark'], 'official-wm-heroic-live');
      assert.equal(actHeroic.json().config.activeWidgetPacks['corner-watermark'].renderer, 'heroic-live');

      const actClassic = await srv.inject({
        method: 'POST',
        url: '/api/widgets/activate',
        headers,
        body: JSON.stringify({ slot: 'corner-watermark', packId: 'official-wm-crest-sprite' }),
      });
      assert.equal(actClassic.statusCode, 200);
      assert.equal(actClassic.json().config.widgetSlots['corner-watermark'], 'official-wm-crest-sprite');
      assert.equal(actClassic.json().config.activeWidgetPacks['corner-watermark'].renderer, 'crest-sprite');
    } finally {
      await srv.close();
    }

    // 3. 运行时脚本语法与关键渲染/热切/工坊缩略图钩子校验
    const injectorScript = buildCdpOverlayScript('http://127.0.0.1:43210', 'data:image/png;base64,AA==', {
      sideToken: 'tok',
      themeConfig: sanitizeHostThemeConfig({ widgetSlots: { 'corner-watermark': 'official-wm-heroic-live' } }),
    });
    const themeSnippet = buildHostThemeRuntimeSnippet();
    new vm.Script(injectorScript, { filename: 'gemineko-host-injector-heroic.js' });
    new vm.Script(`(() => { ${themeSnippet} })()`, { filename: 'gemineko-theme-heroic.js' });
    assert.match(themeSnippet, /official-wm-heroic-live/);
    assert.match(themeSnippet, /data-gk-corner-watermark="heroic-live"/);
    assert.match(themeSnippet, /&pack=heroic/);
    assert.match(themeSnippet, /getConfig:\s*\(\)\s*=>\s*cfg/);
    assert.match(injectorScript, /latestThemeConfig\s*=\s*nextCfg/);
    const wsSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/theme/theme-workshop.js'), 'utf8');
    assert.match(wsSrc, /renderer === 'heroic-live'/);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Sidecar 自动热重启防呆闭环：/api/dev/restart-sidecar 鉴权、防重入与 reload-host 强制拉起新版', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gemineko-sidecar-restart-'));
  const restartReasons = [];
  const srv = await createHiveSidecarServer({
    port: 0,
    enableCdp: false,
    autoHealNativePatch: false,
    disableNetwork: true,
    themeConfigPath: path.join(tmpDir, 'theme-config.json'),
    themesDir: path.join(tmpDir, 'installed-themes'),
    widgetsDir: path.join(tmpDir, 'installed-widgets'),
    runtimeEndpointPath: path.join(tmpDir, 'runtime-endpoint.json'),
    onRestartRequested: (reason) => restartReasons.push(reason),
  });
  try {
    const authHeaders = { 'content-type': 'application/json', 'x-sidecar-token': srv.sideToken };

    // 1. /api/theme/config 与 /api/widgets/registry 均返回 backendStale 与 sidecarPid
    const cfgRes = await srv.inject({ method: 'GET', url: '/api/theme/config' });
    assert.equal(cfgRes.statusCode, 200);
    assert.equal(typeof cfgRes.json().backendStale, 'boolean');
    assert.equal(cfgRes.json().sidecarPid, process.pid);

    const regRes = await srv.inject({ method: 'GET', url: '/api/widgets/registry' });
    assert.equal(regRes.statusCode, 200);
    assert.equal(typeof regRes.json().backendStale, 'boolean');
    assert.equal(regRes.json().sidecarPid, process.pid);

    // 2. 无鉴权调用 /api/dev/restart-sidecar 必须拦截 403
    const unauthRes = await srv.inject({ method: 'POST', url: '/api/dev/restart-sidecar', body: '{}' });
    assert.equal(unauthRes.statusCode, 403);
    assert.equal(restartReasons.length, 0);

    // 3. /api/dev/reload-host 支持 forceRestartSidecar 自动触发优雅重启，且具备防重入锁
    const reloadRestart = await srv.inject({
      method: 'POST',
      url: '/api/dev/reload-host',
      headers: authHeaders,
      body: JSON.stringify({ forceRestartSidecar: true }),
    });
    assert.equal(reloadRestart.statusCode, 200);
    assert.equal(reloadRestart.json().restartedSidecar, true);
    assert.equal(reloadRestart.json().transport, 'sidecar-restart');

    // 重复调用 /api/dev/restart-sidecar 返回 alreadyScheduled: true，不重复触发回调
    const dupRes = await srv.inject({
      method: 'POST',
      url: '/api/dev/restart-sidecar',
      headers: authHeaders,
      body: JSON.stringify({ reason: 'duplicate-click' }),
    });
    assert.equal(dupRes.statusCode, 200);
    assert.equal(dupRes.json().restarting, true);
    assert.equal(dupRes.json().alreadyScheduled, true);

    await new Promise((r) => setTimeout(r, 200));
    assert.deepEqual(restartReasons, ['force-restart']);
  } finally {
    await srv.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('点击摸头 5 角色专属反应语音：资产完整性、不连重轮播、四态门禁、脊背龙让位与 Sidecar 路由', async () => {
  const roles = ['neon', 'hydrogen', 'carbon', 'claude', 'gpt'];

  // 1. 5 角色 × 3 条摸头台词与仓库内置 MP3 资产全部就绪，且 Claude/GPT 非猫叫设定明确
  for (const role of roles) {
    assert.ok(Array.isArray(HEADPAT_LINES[role]) && HEADPAT_LINES[role].length === 3, `${role} 应有 3 条摸头台词`);
    for (let v = 1; v <= 3; v += 1) {
      const mp3Path = path.join(REPO_ROOT, 'assets', 'audio', 'headpat', `${role}-${v}.mp3`);
      assert.ok(fs.existsSync(mp3Path), `缺少内置摸头音频: ${mp3Path}`);
      assert.ok(fs.statSync(mp3Path).size > 4000, `摸头音频体积异常偏小: ${mp3Path}`);
    }
  }
  for (const item of HEADPAT_LINES.claude) {
    assert.ok(!/喵|meow/i.test(item.zh + item.en), 'Claude 摸头台词不应为猫叫');
  }
  for (const item of HEADPAT_LINES.gpt) {
    assert.ok(!/喵|meow/i.test(item.zh + item.en), 'GPT 摸头台词不应为猫叫');
  }

  // 2. 同角色连续点击绝不连续重复同一变体；未知角色回退 neon
  const lastByRole = {};
  let prev = 0;
  for (let i = 0; i < 30; i += 1) {
    const picked = pickHeadpatVariant('claude', lastByRole, () => (i * 0.37) % 1);
    assert.ok(picked >= 1 && picked <= 3);
    assert.notEqual(picked, prev, '连续摸头不应连续重复同一条语音');
    prev = picked;
  }
  const fallbackPicked = pickHeadpatVariant('unknown-role', {}, () => 0);
  assert.ok(fallbackPicked >= 1 && fallbackPicked <= 3);

  // 3. 四态门禁、深夜护耳系数与彩蛋让位裁决
  const daytime = new Date(2026, 10, 30, 15, 0, 0);
  const lateNight = new Date(2026, 10, 30, 1, 30, 0);

  const okNeon = resolveHeadpatPlayback(
    { enabled: true, voice: { enabled: true, volume: 0.8 }, easterEggs: { soundEnabled: true } },
    { role: 'neon', variant: 2, nowDate: daytime }
  );
  assert.equal(okNeon.shouldPlayAudio, true);
  assert.equal(okNeon.volume, 0.8);
  assert.equal(okNeon.audioPath, '/gemineko-audio/headpat/neon-2.mp3');
  assert.equal(okNeon.subtitle, HEADPAT_LINES.neon[1].zh);

  const nightGpt = resolveHeadpatPlayback(
    { enabled: true, voice: { enabled: true, volume: 0.8 }, easterEggs: { soundEnabled: true } },
    { role: 'gpt', variant: 1, nowDate: lateNight, isEnglish: true }
  );
  assert.equal(nightGpt.shouldPlayAudio, true);
  assert.equal(nightGpt.volume, 0.36);
  assert.equal(nightGpt.audioPath, '/gemineko-audio/headpat/gpt-1.mp3');
  assert.equal(nightGpt.subtitle, HEADPAT_LINES.gpt[0].en);

  assert.equal(
    resolveHeadpatPlayback({ enabled: true, focusMode: true }, { role: 'claude', variant: 1, nowDate: daytime }).shouldPlayAudio,
    false
  );
  assert.equal(
    resolveHeadpatPlayback(
      { enabled: true, widgetSlots: { 'voice-pack': 'official-vp-subtitle-only' } },
      { role: 'claude', variant: 1, nowDate: daytime }
    ).shouldPlayAudio,
    false
  );
  assert.equal(
    resolveHeadpatPlayback(
      { enabled: true, widgetSlots: { 'voice-pack': 'native' } },
      { role: 'neon', variant: 1, nowDate: daytime }
    ).shouldPlayAudio,
    false
  );
  assert.equal(
    resolveHeadpatPlayback(
      { enabled: true, voice: { enabled: false } },
      { role: 'neon', variant: 1, nowDate: daytime }
    ).shouldPlayAudio,
    false
  );
  assert.equal(
    resolveHeadpatPlayback(
      { enabled: true, voice: { enabled: true } },
      { role: 'neon', variant: 1, nowDate: daytime, isSpinosaurusActive: true }
    ).reason,
    'spinosaurus-active'
  );
  assert.equal(
    resolveHeadpatPlayback(
      { enabled: true, voice: { enabled: true } },
      { role: 'neon', variant: 1, nowDate: daytime, isParadeBurst: true }
    ).reason,
    'parade-burst'
  );

  // 4. 宿主注入脚本语法与联调锚点检查
  const voiceSnippet = buildHostVoiceRuntimeSnippet();
  const themeSnippet = buildHostThemeRuntimeSnippet();
  const eggSnippet = buildHostEasterEggsRuntimeSnippet();
  new vm.Script(`(() => { ${voiceSnippet} })()`, { filename: 'gemineko-headpat-voice.js' });
  new vm.Script(`(() => { ${themeSnippet} })()`, { filename: 'gemineko-headpat-theme.js' });
  new vm.Script(`(() => { ${eggSnippet} })()`, { filename: 'gemineko-headpat-egg.js' });
  assert.match(voiceSnippet, /playHeadpat\(/);
  assert.match(voiceSnippet, /stopHeadpat\(/);
  assert.match(themeSnippet, /playHeadpat\?\.\(/);
  assert.match(themeSnippet, /gk-headpat-squish/);
  assert.match(eggSnippet, /stopHeadpat\?\.\(\)/);

  // 5. Sidecar /gemineko-audio/headpat/ 静态路由 + 路径穿越拦截
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gemineko-headpat-srv-'));
  const srv = await createHiveSidecarServer({
    port: 0,
    enableCdp: false,
    autoHealNativePatch: false,
    disableNetwork: true,
    themeConfigPath: path.join(tmpDir, 'theme-config.json'),
    themesDir: path.join(tmpDir, 'installed-themes'),
    voiceStatePath: path.join(tmpDir, 'voice-state.json'),
    runtimeEndpointPath: path.join(tmpDir, 'endpoint.json'),
  });
  try {
    for (const role of roles) {
      const res = await srv.inject({ url: `/gemineko-audio/headpat/${role}-1.mp3` });
      assert.equal(res.statusCode, 200, `${role}-1 摸头路由应返回 200`);
      assert.equal(res.headers['content-type'], 'audio/mpeg');
      assert.ok(Number(res.headers['content-length']) > 4000);
    }
    const bad1 = await srv.inject({ url: '/gemineko-audio/headpat/unknown-1.mp3' });
    assert.equal(bad1.statusCode, 400);
    const bad2 = await srv.inject({ url: '/gemineko-audio/headpat/neon-9.mp3' });
    assert.equal(bad2.statusCode, 400);
    const bad3 = await srv.inject({ url: '/gemineko-audio/headpat/..%2Fneon-1.mp3' });
    assert.equal(bad3.statusCode, 400);
  } finally {
    await srv.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('猫娘点将编队台双 Bug 回归：实时立绘加载与多级容错 + Base UI 模型直选/ArrowRight 切档 + 热重载防串台', async () => {
  const {
    resolveModelSpriteUrl,
    matchNativeModelRow,
    buildHostModelReasoningRuntimeSnippet: buildMrSnippet,
  } = await import('../src/cdp/host-model-reasoning-runtime.mjs');

  // 1. 立绘 URL 规范化：过滤非法 q=256（避免 Sidecar 回退 5MB 原图），规范化端口斜杠
  assert.equal(
    resolveModelSpriteUrl('http://127.0.0.1:44048/', 'neon-idle.png', '256'),
    'http://127.0.0.1:44048/gemineko-sprites/neon-idle.png?q=384',
  );
  assert.equal(
    resolveModelSpriteUrl('http://127.0.0.1:44048', 'carbon-idle.png', '512'),
    'http://127.0.0.1:44048/gemineko-sprites/carbon-idle.png?q=512',
  );
  assert.equal(resolveModelSpriteUrl('', 'neon-idle.png'), '');

  // 2. 原生 Base UI 行精准匹配：优先 [data-model-base]，隔离编排总管与普通模型，无视中文化与状态徽章拼接
  const mockRows = [
    { el: { id: 'row-neon' }, dataModelBase: 'Gemini 4 Neon', text: 'Gemini 4 Neon 高 上新' },
    { el: { id: 'row-carbon' }, dataModelBase: 'Gemini 4 Carbon', text: 'Gemini 4 Carbon 中 上新' },
    { el: { id: 'row-hydrogen' }, dataModelBase: 'Gemini 4 Hydrogen', text: 'Gemini 4 Hydrogen 中 上新' },
    { el: { id: 'row-orch' }, dataModelBase: '', text: '总管编排喵 Gemini 4 Neon High 上新' },
    { el: { id: 'row-opus' }, dataModelBase: 'Claude Opus 5.5', text: 'Claude Opus 5.5 中 上新' },
    { el: { id: 'row-sonnet' }, dataModelBase: 'Claude Sonnet 5.5', text: 'Claude Sonnet 5.5 中 上新' },
    { el: { id: 'row-gpt' }, dataModelBase: '', text: 'GPT-OSS 120B (Medium) 提示' },
  ];
  assert.equal(matchNativeModelRow(mockRows, { baseName: 'Gemini 4 Neon', family: 'neon', isOrchestrator: false })?.id, 'row-neon');
  assert.equal(matchNativeModelRow(mockRows, { baseName: 'Gemini 4 Carbon', short: 'Carbon', family: 'carbon', isOrchestrator: false })?.id, 'row-carbon');
  assert.equal(matchNativeModelRow(mockRows, { baseName: 'Claude Opus 5.5', short: 'Opus 5.5', family: 'claude', isOrchestrator: false })?.id, 'row-opus');
  assert.equal(matchNativeModelRow(mockRows, { baseName: 'Claude Sonnet 5.5', short: 'Sonnet 5.5', family: 'claude', isOrchestrator: false })?.id, 'row-sonnet');
  assert.equal(matchNativeModelRow(mockRows, { baseName: '总管编排喵', family: 'orchestrator', isOrchestrator: true })?.id, 'row-orch');
  assert.equal(matchNativeModelRow(mockRows, { baseName: 'GPT-OSS 120B (Medium)', short: 'GPT-OSS', family: 'gpt', isOrchestrator: false })?.id, 'row-gpt');

  // 3. 编译产物断言：无非法 q=256、静默隐藏不使用破坏 focus 的 visibility:hidden、含实例隔离标识
  const mrSnippet = buildMrSnippet();
  assert.doesNotThrow(() => new vm.Script(mrSnippet, { filename: 'model-selector-bugfix-regression.js' }));
  assert.equal(mrSnippet.includes('?q=256'), false, '不应再请求无效的 q=256 精灵清晰度');
  assert.equal(
    /data-gk-mr-silent-switch="1"[\s\S]{0,420}visibility:\s*hidden/.test(mrSnippet),
    false,
    '静默切换 CSS 不得设置 visibility:hidden 破坏 Base UI 焦点与键盘子菜单展开',
  );
  assert.match(mrSnippet, /data-gk-ms-inst/);
  assert.match(mrSnippet, /data-gk-mr-bypass/);
  assert.match(mrSnippet, /__GEMINEKO_HOST_SERVER__/);

  // 4. 沙箱端到端实跑：热重载旧弹窗替换、实时端口立绘加载与三级容错、Base UI 直点切模型与 ArrowRight 切档
  const byId = new Map();
  const makeClassList = () => {
    const set = new Set();
    return {
      add: (...cs) => cs.forEach((c) => set.add(c)),
      remove: (...cs) => cs.forEach((c) => set.delete(c)),
      contains: (c) => set.has(c),
      toggle: (c, f) => (f === undefined ? (set.has(c) ? (set.delete(c), false) : (set.add(c), true)) : (f ? (set.add(c), true) : (set.delete(c), false))),
    };
  };
  const makeEl = (tag, initAttrs = {}) => {
    const attrs = new Map(Object.entries(initAttrs));
    const listeners = new Map();
    const children = [];
    let html = '';
    const el = {
      tagName: String(tag || 'DIV').toUpperCase(),
      nodeType: 1,
      style: { setProperty(k, v) { this[k] = v; } },
      dataset: {},
      classList: makeClassList(),
      children,
      childNodes: children,
      parentElement: null,
      textContent: '',
      get id() { return attrs.get('id') || ''; },
      set id(v) { attrs.set('id', String(v)); byId.set(String(v), el); },
      get innerHTML() { return html; },
      set innerHTML(v) { html = String(v); },
      get offsetWidth() { return this.id === 'gemineko-model-selector-pop' ? 556 : 272; },
      get offsetHeight() { return this.id === 'gemineko-model-selector-pop' ? 420 : 128; },
      getAttribute: (k) => (attrs.has(k) ? attrs.get(k) : null),
      hasAttribute: (k) => attrs.has(k),
      setAttribute: (k, v) => { attrs.set(k, String(v)); if (k === 'id') byId.set(String(v), el); },
      removeAttribute: (k) => attrs.delete(k),
      getBoundingClientRect: () => ({ left: 320, top: 720, right: 480, bottom: 750, width: 160, height: 30 }),
      addEventListener: (type, fn, cap = false) => {
        const key = `${type}:${Boolean(cap)}`;
        if (!listeners.has(key)) listeners.set(key, []);
        listeners.get(key).push(fn);
      },
      removeEventListener: (type, fn, cap = false) => {
        const key = `${type}:${Boolean(cap)}`;
        const arr = listeners.get(key);
        if (arr) listeners.set(key, arr.filter((x) => x !== fn));
      },
      dispatchEvent: (ev) => {
        const e = ev || {};
        e.target = e.target || el;
        e.currentTarget = el;
        e.preventDefault = e.preventDefault || (() => { e.defaultPrevented = true; });
        e.stopPropagation = e.stopPropagation || (() => { e.propagationStopped = true; });
        e.stopImmediatePropagation = e.stopImmediatePropagation || (() => { e.immediateStopped = true; });
        for (const cap of [true, false]) {
          const arr = [...(listeners.get(`${e.type}:${cap}`) || [])];
          for (const fn of arr) {
            if (e.immediateStopped) break;
            fn(e);
          }
          if (e.propagationStopped) break;
        }
        return !e.defaultPrevented;
      },
      appendChild: (c) => {
        if (c) {
          c.parentElement = el;
          children.push(c);
          if (c.id) byId.set(c.id, c);
        }
        return c;
      },
      insertAdjacentElement: (_pos, c) => { if (c && c.id) byId.set(c.id, c); return c; },
      remove: () => { if (el.id && byId.get(el.id) === el) byId.delete(el.id); },
      closest: () => null,
      querySelector: () => null,
      querySelectorAll: () => [],
      focus: () => {},
      click: () => el.dispatchEvent({ type: 'click', button: 0 }),
    };
    return el;
  };

  // 预设一个来自旧热重载实例（坏端口 28589）的陈旧 #gemineko-model-selector-pop
  const stalePop = makeEl('div', { id: 'gemineko-model-selector-pop', 'data-gk-ms-inst': 'mr-stale-old' });
  byId.set('gemineko-model-selector-pop', stalePop);

  // 模拟 Antigravity 原生 Base UI trigger + 主菜单 + 二级档位子菜单
  let nativeMenuOpen = false;
  let nativeSubMenuOpen = false;
  let activeModelLabel = 'Gemini 4 Neon High';
  let triggerDownCount = 0;
  let triggerClickCount = 0;
  const switchedEvents = [];

  const mockTrigger = makeEl('button', {
    'data-testid': 'model-selector-trigger',
    'data-model-label': activeModelLabel,
    'aria-expanded': 'false',
  });
  mockTrigger.textContent = activeModelLabel;
  mockTrigger.parentElement = makeEl('div');
  // Base UI 特性：mousedown 立即展开菜单；若展开后再收到 click 会反关！
  mockTrigger.addEventListener('mousedown', (ev) => {
    if (ev.defaultPrevented || ev.propagationStopped) return;
    triggerDownCount += 1;
    nativeMenuOpen = true;
    mockTrigger.setAttribute('aria-expanded', 'true');
  }, false);
  mockTrigger.addEventListener('click', (ev) => {
    if (ev.defaultPrevented || ev.propagationStopped) return;
    triggerClickCount += 1;
    if (nativeMenuOpen) {
      nativeMenuOpen = false;
      mockTrigger.setAttribute('aria-expanded', 'false');
    } else {
      nativeMenuOpen = true;
      mockTrigger.setAttribute('aria-expanded', 'true');
    }
  }, false);

  const makeNativeRow = (baseName, badgeText, opts = {}) => {
    const row = makeEl('div', { role: opts.role || 'menuitem' });
    row.textContent = `${baseName} ${badgeText}`.trim();
    const baseSpan = makeEl('span', { 'data-model-base': baseName });
    row.querySelector = (sel) => (sel === '[data-model-base]' && baseName ? baseSpan : null);
    row.click = () => {
      switchedEvents.push({ kind: opts.kind || 'row', baseName, badgeText });
      if (opts.onPick) opts.onPick();
    };
    if (opts.hasSub) {
      row.addEventListener('keydown', (ev) => {
        if (ev.key === 'ArrowRight') nativeSubMenuOpen = true;
      }, false);
    }
    return row;
  };

  const nativeMainMenu = makeEl('div', { role: 'menu' });
  nativeMainMenu.getBoundingClientRect = () => ({ left: 320, top: 380, right: 630, bottom: 700, width: 310, height: 320 });
  const carbonRow = makeNativeRow('Gemini 4 Carbon', '中 上新', {
    hasSub: true,
    onPick: () => {
      activeModelLabel = 'Gemini 4 Carbon Medium';
      mockTrigger.setAttribute('data-model-label', activeModelLabel);
      mockTrigger.textContent = activeModelLabel;
      nativeMenuOpen = false;
      nativeSubMenuOpen = false;
      mockTrigger.setAttribute('aria-expanded', 'false');
    },
  });
  const opusRow = makeNativeRow('Claude Opus 5.5', '中 上新', { hasSub: true });
  const neonRow = makeNativeRow('Gemini 4 Neon', '高 上新', { hasSub: true });
  nativeMainMenu.querySelectorAll = (sel) => (sel.includes('menuitem') ? [neonRow, carbonRow, opusRow] : []);

  const nativeSubMenu = makeEl('div', { role: 'menu' });
  nativeSubMenu.getBoundingClientRect = () => ({ left: 634, top: 440, right: 790, bottom: 560, width: 156, height: 120 });
  const subLow = makeNativeRow('', '低', { role: 'menuitemradio', kind: 'effort' });
  const subMed = makeNativeRow('', '中', { role: 'menuitemradio', kind: 'effort' });
  const subHigh = makeNativeRow('', '高', {
    role: 'menuitemradio',
    kind: 'effort',
    onPick: () => {
      activeModelLabel = 'Claude Opus 5.5 High';
      mockTrigger.setAttribute('data-model-label', activeModelLabel);
      mockTrigger.textContent = activeModelLabel;
      nativeMenuOpen = false;
      nativeSubMenuOpen = false;
      mockTrigger.setAttribute('aria-expanded', 'false');
    },
  });
  nativeSubMenu.querySelectorAll = (sel) => (sel.includes('menuitem') ? [subLow, subMed, subHigh] : []);

  // 拦截 pop 内部图片查询以验证三级容错链路
  const createdStageImgs = [];
  const makeMockSpriteImg = (sprite, src) => {
    const fb = makeEl('div');
    const wrap = makeEl('div');
    const img = makeEl('img', { src, 'data-ms-sprite': sprite, 'data-ms-retry': '0' });
    img.src = src;
    img.parentElement = wrap;
    wrap.querySelector = (s) => (s === '.gk-ms-sprite-fallback' ? fb : null);
    Object.defineProperty(img, 'src', {
      get: () => img.getAttribute('src') || '',
      set: (v) => img.setAttribute('src', v),
    });
    createdStageImgs.push({ img, fb });
    return img;
  };

  const docRoot = makeEl('html', { 'data-gk-theme': 'nebula-day', 'data-gk-scheme': 'light' });
  const docBody = makeEl('body');
  const mockDoc = {
    documentElement: docRoot,
    body: docBody,
    head: makeEl('head'),
    createElement: (tag) => {
      const el = makeEl(tag);
      if (tag === 'div') {
        const desc = Object.getOwnPropertyDescriptor(el, 'innerHTML');
        const origGetHtml = desc.get;
        const origSetHtml = desc.set;
        Object.defineProperty(el, 'innerHTML', {
          get() { return origGetHtml.call(el); },
          set(v) {
            origSetHtml.call(el, v);
            const m = String(v).match(/<img[^>]+class="gk-ms-sprite-img"[^>]+src="([^"]+)"[^>]+data-ms-sprite="([^"]+)"/);
            if (m) {
              const mockImg = makeMockSpriteImg(m[2], m[1]);
              el.querySelectorAll = (sel) => (sel.includes('gk-ms-sprite-img') ? [mockImg] : []);
            }
          },
          configurable: true,
        });
      }
      return el;
    },
    getElementById: (id) => byId.get(id) || null,
    querySelector: (sel) => (sel === '[data-testid="model-selector-trigger"]' ? mockTrigger : null),
    querySelectorAll: (sel) => {
      if (sel.includes('[role="menu"]')) {
        const arr = [];
        if (nativeMenuOpen) arr.push(nativeMainMenu);
        if (nativeSubMenuOpen) arr.push(nativeSubMenu);
        return arr;
      }
      if (sel === '#gemineko-model-selector-pop') {
        const cur = byId.get('gemineko-model-selector-pop');
        return cur ? [cur] : [];
      }
      return [];
    },
    addEventListener() {},
    removeEventListener() {},
    dispatchEvent: (ev) => {
      if (ev?.type === 'keydown' && ev.key === 'Escape') {
        nativeMenuOpen = false;
        nativeSubMenuOpen = false;
        mockTrigger.setAttribute('aria-expanded', 'false');
      }
    },
  };

  const sandbox = {
    window: {
      innerWidth: 1440,
      innerHeight: 900,
      __GEMINEKO_HOST_SERVER__: 'http://127.0.0.1:44048',
      addEventListener() {},
      removeEventListener() {},
    },
    document: mockDoc,
    navigator: { language: 'zh-CN' },
    localStorage: { getItem: () => null, setItem() {} },
    PointerEvent: function PointerEvent(type, opts) { return { type, ...(opts || {}) }; },
    MouseEvent: function MouseEvent(type, opts) { return { type, ...(opts || {}) }; },
    KeyboardEvent: function KeyboardEvent(type, opts) { return { type, ...(opts || {}) }; },
    requestAnimationFrame: (fn) => { fn(); return 1; },
    cancelAnimationFrame() {},
    setTimeout,
    clearTimeout,
    fetch: () => Promise.resolve({ ok: true, json: async () => ({}) }),
  };
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(`${mrSnippet}; this.__initMr = initHostModelReasoningEngine;`, sandbox);

  // 故意传入旧端口 ctx.server=28589，验证运行时自动优先采用实时 window.__GEMINEKO_HOST_SERVER__=44048
  const engine = sandbox.__initMr({
    server: 'http://127.0.0.1:28589',
    token: 'tok',
    initialConfig: {
      enabled: true,
      modelReasoningStyle: 'constellation',
      modelReasoningAlwaysOn: false,
      widgetSlots: { 'model-selector': 'official-ms-character-roster' },
    },
  });

  try {
    // 4a. 打开模型选择器：必须淘汰旧实例弹窗、重建带当前 INSTANCE_ID 的弹窗，且立绘 URL 指向活端口 44048 + q=384
    engine.openModelSelector();
    const freshPop = byId.get('gemineko-model-selector-pop');
    assert.ok(freshPop && freshPop !== stalePop, '打开编队台时必须淘汰旧热重载残留弹窗');
    assert.notEqual(freshPop.getAttribute('data-gk-ms-inst'), 'mr-stale-old');
    assert.ok(
      freshPop.innerHTML.includes('http://127.0.0.1:44048/gemineko-sprites/neon-idle.png?q=384'),
      '左侧立绘 URL 必须优先采用实时活跃 Sidecar 端口与有效 q=384',
    );
    assert.equal(freshPop.innerHTML.includes('28589'), false, '绝不允许残留已失效的旧 Sidecar 端口');

    // 4b. 验证立绘图片失败多级容错（q=384 失败 -> q=512 重试 -> 最终破损时展示徽章兜底绝不留白）
    const firstStage = createdStageImgs[0];
    assert.ok(firstStage, '应已绑定立绘图片容错处理器');
    firstStage.img.dispatchEvent({ type: 'error' });
    assert.equal(firstStage.img.src, 'http://127.0.0.1:44048/gemineko-sprites/neon-idle.png?q=512');
    firstStage.img.dispatchEvent({ type: 'error' });
    assert.equal(firstStage.img.getAttribute('data-ms-broken'), '1');
    assert.equal(firstStage.fb.classList.contains('is-visible'), true, '立绘全链路失败后必须显示元素徽章兜底而非空白光晕');

    // 等待首次后台 harvest 完成
    await new Promise((r) => setTimeout(r, 120));

    // 4c. 点击编队台内「Gemini 4 Carbon」行：Base UI mousedown 展开后不触发二次反关 click，并直点 Carbon 行完成真实切模型
    const clickCarbonTarget = {
      closest: (sel) => (sel === '[data-ms-key]' ? { getAttribute: (k) => (k === 'data-ms-key' ? 'gemini-4-carbon' : null) } : null),
    };
    freshPop.dispatchEvent({ type: 'click', target: clickCarbonTarget });
    await new Promise((r) => setTimeout(r, 180));
    assert.equal(activeModelLabel, 'Gemini 4 Carbon Medium', '点击编队台模型条目必须真正切换 Antigravity 原生模型');
    assert.ok(triggerDownCount >= 1, '应通过 mousedown 静默展开 Base UI 原生菜单');
    assert.equal(triggerClickCount, 0, 'Base UI 在 mousedown 已展开时不得补发 click 导致瞬间反关');

    // 4d. 重新打开并点击「Claude Opus 5.5」的「高」档胶囊：通过 ArrowRight 展开二级菜单并点击「高」
    engine.openModelSelector();
    const clickOpusHighTarget = {
      closest: (sel) => {
        if (sel === '[data-ms-pick-eff]') {
          return {
            getAttribute: (k) => (k === 'data-ms-pick-key' ? 'claude-opus-5-5' : (k === 'data-ms-pick-eff' ? 'high' : null)),
          };
        }
        return null;
      },
    };
    freshPop.dispatchEvent({ type: 'click', target: clickOpusHighTarget });
    await new Promise((r) => setTimeout(r, 240));
    assert.equal(activeModelLabel, 'Claude Opus 5.5 High', '点击档位胶囊应通过 ArrowRight 展开二级菜单并切换至 Claude Opus 5.5 High');

    // 4e. unmount 后旧弹窗与 trigger 监听器立即失效，不再触发任何原生切换
    const beforeCount = switchedEvents.length;
    engine.unmount();
    freshPop.dispatchEvent({ type: 'click', target: clickCarbonTarget });
    await new Promise((r) => setTimeout(r, 60));
    assert.equal(switchedEvents.length, beforeCount, 'unmount 后旧实例弹窗 click 必须完全静默失效');
  } finally {
    try { engine.unmount(); } catch {}
  }
});

test('v1.0 Theme Studio MCP：11 工具完整注册、4 个控件商店新工具（防幽灵 ID）、get_spec 17 槽位与 patch_theme 防呆', async () => {
  const sb = createFakeSwarmSandbox();
  const themeConfigPath = path.join(sb.root, 'theme-config.json');
  const themePacksDir = path.join(sb.root, 'installed-themes');
  const widgetsDir = path.join(sb.root, 'installed-widgets');
  const endpointPath = path.join(sb.root, 'runtime-endpoint.json');

  try {
    // 1. 离线回退模式下验证 11 工具完整注册、get_spec、控件商店 4 工具与参数防呆
    const offlineHandler = createThemeStudioHandler({
      endpointPath,
      themeConfigPath,
      themePacksDir,
      widgetsDir,
    });

    assert.equal(offlineHandler.tools.length, 14);
    const expectedTools = [
      'theme_studio_get_spec',
      'theme_studio_inspect_current',
      'theme_studio_patch_theme',
      'theme_studio_validate_pack',
      'theme_studio_export_share',
      'theme_studio_submit_to_wall',
      'theme_studio_reset_or_switch',
      'theme_studio_list_widgets',
      'theme_studio_set_widget_slot',
      'theme_studio_validate_widget_pack',
      'theme_studio_export_widget_share',
      'sidecar_ensure_running',
      'antigravity_restart',
      'mobile_rpc',
    ];
    for (const name of expectedTools) {
      assert.ok(offlineHandler.tools.some((t) => t.name === name), `缺少 MCP 工具: ${name}`);
    }

    const spec = await offlineHandler.callTool('theme_studio_get_spec', {});
    assert.equal(spec.ok, true);
    assert.equal(spec.studioVersion, BRAND_META.version);
    assert.equal(spec.mcpServerVersion, BRAND_META.version);
    assert.equal(spec.controlCount, 14);
    assert.equal(spec.widgetSlotCount, 17);
    assert.equal(spec.widgetSlots.length, 17);
    assert.equal(spec.themeSharePrefix, 'GHIVE1:');
    assert.equal(spec.widgetSharePrefix, 'GWIDGET1:');

    // list_widgets：全量 17 槽位 + 单槽位过滤 + 非法槽位拦截
    const listAll = await offlineHandler.callTool('theme_studio_list_widgets', {});
    assert.equal(listAll.ok, true);
    assert.equal(listAll.totalSlots, 17);
    assert.equal(listAll.slotCount, 17);
    assert.ok(listAll.widgets.length >= 17);
    const listFiltered = await offlineHandler.callTool('theme_studio_list_widgets', { slot: 'model-selector', installedOnly: true });
    assert.equal(listFiltered.ok, true);
    assert.equal(listFiltered.slotCount, 1);
    assert.ok(listFiltered.widgets.every((w) => w.slot === 'model-selector'));
    const listBadSlot = await offlineHandler.callTool('theme_studio_list_widgets', { slot: 'ghost-slot' });
    assert.equal(listBadSlot.ok, false);

    // set_widget_slot：幽灵 ID 拦截 + 跨槽位误挂拦截 + 离线安全落盘
    const setGhost = await offlineHandler.callTool('theme_studio_set_widget_slot', {
      slot: 'model-selector',
      widgetId: 'ghost-widget-id-999',
    });
    assert.equal(setGhost.ok, false);
    assert.match(setGhost.error, /幽灵 ID|未找到控件包/);

    const setMismatch = await offlineHandler.callTool('theme_studio_set_widget_slot', {
      slot: 'model-selector',
      widgetId: 'official-rc-constellation',
    });
    assert.equal(setMismatch.ok, false);
    assert.match(setMismatch.error, /属于槽位/);

    const setOfflineOk = await offlineHandler.callTool('theme_studio_set_widget_slot', {
      slot: 'model-selector',
      widgetId: 'official-ms-galaxy-map',
    });
    assert.equal(setOfflineOk.ok, true);
    assert.equal(setOfflineOk.liveHotReload, false);
    assert.equal(setOfflineOk.fallbackPersisted, true);
    assert.equal(setOfflineOk.widgetSlots['model-selector'], 'official-ms-galaxy-map');

    // validate_widget_pack（JSON 对象 / JSON 字符串 / GWIDGET1 口令）与 export_widget_share（按 widgetId 与按 slot）
    const candidateWidget = {
      schemaVersion: 1,
      id: 'mcp-test-ms-widget',
      name: 'MCP 测试星图选择器',
      slot: 'model-selector',
      renderer: 'galaxy-map',
      author: { name: 'Tester' },
      customCss: 'background: javascript:alert(1); border-radius: 14px;',
    };
    const valObj = await offlineHandler.callTool('theme_studio_validate_widget_pack', { pack: candidateWidget });
    assert.equal(valObj.ok, true);
    assert.equal(valObj.valid, true);
    assert.equal(valObj.sourceFormat, 'pack');
    assert.ok(valObj.warnings.length >= 1, '危险 CSS 应产生消毒警告');
    assert.doesNotMatch(valObj.pack.customCss || '', /javascript:/i);

    const valStr = await offlineHandler.callTool('theme_studio_validate_widget_pack', {
      input: JSON.stringify(candidateWidget),
    });
    assert.equal(valStr.ok, true);
    assert.equal(valStr.sourceFormat, 'json-string');

    const expById = await offlineHandler.callTool('theme_studio_export_widget_share', {
      widgetId: 'official-ms-galaxy-map',
    });
    assert.equal(expById.ok, true);
    assert.ok(expById.shareCode.startsWith('GWIDGET1:'));
    assert.match(expById.shareText, /控件商店/);

    const expBySlot = await offlineHandler.callTool('theme_studio_export_widget_share', {
      slot: 'model-selector',
    });
    assert.equal(expBySlot.ok, true);
    assert.equal(expBySlot.sourceWidgetId, 'official-ms-galaxy-map');

    const valShare = await offlineHandler.callTool('theme_studio_validate_widget_pack', {
      shareCode: expById.shareCode,
    });
    assert.equal(valShare.ok, true);
    assert.equal(valShare.sourceFormat, 'GWIDGET1');
    assert.equal(valShare.id, 'remix-ms-galaxy-map');

    // native 槽位拒绝导出 GWIDGET1 口令
    await offlineHandler.callTool('theme_studio_set_widget_slot', { slot: 'chrome-controls', widgetId: 'native' });
    const expNative = await offlineHandler.callTool('theme_studio_export_widget_share', { slot: 'chrome-controls' });
    assert.equal(expNative.ok, false);

    // patch_theme 非法参数防呆与 callTool 顶级非法参数拦截
    const badTopArgs = await offlineHandler.callTool('theme_studio_patch_theme', 'not-an-object');
    assert.equal(badTopArgs.ok, false);
    const badScheme = await offlineHandler.callTool('theme_studio_patch_theme', { scheme: 'neon-invalid' });
    assert.equal(badScheme.ok, false);
    const badPreset = await offlineHandler.callTool('theme_studio_patch_theme', { basePreset: 'no-such-preset' });
    assert.equal(badPreset.ok, false);
    const badControls = await offlineHandler.callTool('theme_studio_patch_theme', { controls: ['bad'] });
    assert.equal(badControls.ok, false);
    const badGhostSlot = await offlineHandler.callTool('theme_studio_patch_theme', {
      name: '防呆测试皮肤',
      widgetSlots: { 'model-selector': 'ghost-id' },
    });
    assert.equal(badGhostSlot.ok, false);

    // 2. 启动 Sidecar 在线模式验证 patch_theme 同步 widgetSlots、set_widget_slot 0ms 热生效与 inspect_current
    const srv = await createHiveSidecarServer({
      port: 0,
      appDataDirs: [sb.appDataDir],
      swarmDir: sb.swarmDir,
      bundlePath: path.join(REPO_ROOT, 'dist', 'gemineko-hive.js'),
      spritesSourceDir: path.join(REPO_ROOT, 'assets', 'sprites'),
      logoPngPath: path.join(REPO_ROOT, 'assets', 'logo.png'),
      themeConfigPath,
      runtimeEndpointPath: endpointPath,
      autoHealNativePatch: false,
      themePacksDir,
      widgetsDir,
      githubCachePath: path.join(sb.root, 'github-cache.json'),
      disableNetwork: true,
      sideToken: 'test-mcp-v1-token',
      enableCdp: false,
    });

    try {
      const liveHandler = createThemeStudioHandler({
        endpointPath,
        themeConfigPath,
        themePacksDir,
        widgetsDir,
      });

      const patched = await liveHandler.callTool('theme_studio_patch_theme', {
        id: 'v1-mcp-regression-skin',
        name: 'v1.0 MCP 回归皮肤',
        scheme: 'dark',
        basePreset: 'starry-nest',
        controls: {
          'composer.card': { borderRadius: '18px' },
        },
        widgetSlots: {
          'model-selector': 'official-ms-character-roster',
          'composer-dock': 'native',
        },
      });
      assert.equal(patched.ok, true);
      assert.equal(patched.liveHotReload, true);
      assert.equal(patched.widgetSlots['model-selector'], 'official-ms-character-roster');
      assert.equal(patched.widgetSlots['composer-dock'], 'native');

      const liveSetSlot = await liveHandler.callTool('theme_studio_set_widget_slot', {
        slot: 'composer-dock',
        widgetId: 'official-dock-classic',
      });
      assert.equal(liveSetSlot.ok, true);
      assert.equal(liveSetSlot.liveHotReload, true);
      assert.equal(liveSetSlot.widgetSlots['composer-dock'], 'official-dock-classic');

      const inspected = await liveHandler.callTool('theme_studio_inspect_current', {});
      assert.equal(inspected.ok, true);
      assert.equal(inspected.liveHotReload, true);
      assert.equal(inspected.widgetSlots['model-selector'], 'official-ms-character-roster');
      assert.equal(inspected.widgetSlots['composer-dock'], 'official-dock-classic');
      assert.equal(inspected.mountedWidgetSlots.length, 17);
    } finally {
      await srv.close();
    }
  } finally {
    fs.rmSync(sb.root, { recursive: true, force: true });
  }
});

test('v1.0 配置自愈与安全防呆：损坏 JSON 自动备份 .corrupt-* 恢复默认值，activeThemePack 消毒拦截危险 CSS 与越界控制项', () => {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'gemineko-cfg-heal-'));
  try {
    const cfgPath = path.join(tmpRoot, 'theme-config.json');
    fs.writeFileSync(cfgPath, '{ invalid json ::: [corrupt', 'utf8');

    const store = createThemeConfigStore(cfgPath);
    const recovered = store.get();
    assert.equal(recovered.enabled, DEFAULT_HOST_THEME_CONFIG.enabled);
    assert.equal(recovered.preset, DEFAULT_HOST_THEME_CONFIG.preset);

    const files = fs.readdirSync(tmpRoot);
    assert.ok(
      files.some((f) => f.startsWith('theme-config.json.corrupt-')),
      `损坏配置文件应重命名备份为 .corrupt-*，当前目录: ${files.join(', ')}`,
    );
    assert.equal(fs.existsSync(cfgPath), false, '原损坏文件应已被移走备份');

    // 验证恢复后可正常原子写入
    const saved = store.update({ preset: 'starry-nest', ambientIntensity: 77 });
    assert.equal(saved.preset, 'starry-nest');
    assert.equal(saved.ambientIntensity, 77);
    assert.equal(fs.existsSync(cfgPath), true);

    // 验证 activeThemePack 消毒拦截危险 CSS/越界控制项与非法枚举兜底
    const sanitized = sanitizeHostThemeConfig({
      preset: 'nonexistent-preset',
      accentMode: 'bad-accent',
      ambientIntensity: 9999,
      watermark: { opacity: -5 },
      wallpaper: { blur: 999, scrim: 5 },
      dock: { catSize: 999, badgeScale: 10 },
      voice: { volume: 3.5 },
      activeThemePack: {
        id: 'evil-pack',
        name: 'XSS 测试包',
        scheme: 'dark',
        controls: {
          'composer.card': {
            borderRadius: '16px',
            background: 'javascript:alert(1)',
            evilProp: 'expression(alert(1))',
          },
          'unknown.slot': { background: '#000' },
        },
        customCss: '@import url("https://evil.example/a.css"); .ok { color: expression(alert(1)); border-radius: 12px; }',
      },
    });

    assert.equal(sanitized.preset, DEFAULT_HOST_THEME_CONFIG.preset);
    assert.equal(sanitized.accentMode, DEFAULT_HOST_THEME_CONFIG.accentMode);
    assert.equal(sanitized.ambientIntensity, 100);
    assert.equal(sanitized.watermark.opacity, 0.04);
    assert.equal(sanitized.wallpaper.blur, 24);
    assert.equal(sanitized.wallpaper.scrim, 0.85);
    assert.equal(sanitized.dock.catSize, 140);
    assert.equal(sanitized.dock.badgeScale, 85);
    assert.equal(sanitized.voice.volume, 1);

    assert.ok(sanitized.activeThemePack, '合法结构但含危险字段的 activeThemePack 应经消毒后保留安全部分');
    assert.equal(sanitized.activeThemePack.controls['composer.card']['border-radius'], '16px');
    assert.equal(sanitized.activeThemePack.controls['composer.card'].background, undefined);
    assert.equal(sanitized.activeThemePack.controls['unknown.slot'], undefined);
    assert.doesNotMatch(sanitized.activeThemePack.customCss || '', /@import|expression\s*\(|javascript:/i);
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});

test('v1.0 引擎关键 Bug 回归：startup 配置保留、allowedTabs 含 widgets、host-injector 防竞态与隐藏暂停、配额过点重置不被旧缓存遮蔽、无时间戳不产生 NaN', async () => {
  // 1. host-theme-runtime.mjs：sanitizeLocalCfg 保留 startup.style / customVideoPath，allowedTabs 包含 'widgets'
  const themeSnippet = buildHostThemeRuntimeSnippet();
  const makeRuntimeEl = (tag = 'div', attrs = {}) => {
    const attrMap = new Map(Object.entries(attrs));
    const cls = new Set();
    const dataset = {};
    const styleMap = new Map();
    const children = [];
    const childQueryCache = new Map();
    const el = {
      tagName: tag.toUpperCase(),
      nodeType: 1,
      id: attrs.id || '',
      children,
      dataset,
      classList: {
        add: (...names) => names.forEach((n) => cls.add(n)),
        remove: (...names) => names.forEach((n) => cls.delete(n)),
        toggle: (n, force) => {
          const shouldAdd = force === undefined ? !cls.has(n) : Boolean(force);
          if (shouldAdd) cls.add(n);
          else cls.delete(n);
          return shouldAdd;
        },
        contains: (n) => cls.has(n),
      },
      style: {
        setProperty: (k, v) => styleMap.set(k, String(v)),
        removeProperty: (k) => styleMap.delete(k),
        getPropertyValue: (k) => styleMap.get(k) || '',
      },
      setAttribute: (k, v) => {
        attrMap.set(k, String(v));
        if (k === 'id') el.id = String(v);
      },
      getAttribute: (k) => (attrMap.has(k) ? attrMap.get(k) : null),
      hasAttribute: (k) => attrMap.has(k),
      removeAttribute: (k) => attrMap.delete(k),
      appendChild: (c) => { children.push(c); c.parentElement = el; return c; },
      prepend: (...nodes) => {
        for (const c of nodes.reverse()) {
          if (c && typeof c === 'object') { children.unshift(c); c.parentElement = el; }
        }
      },
      append: (...nodes) => {
        for (const c of nodes) {
          if (c && typeof c === 'object') { children.push(c); c.parentElement = el; }
        }
      },
      insertBefore: (c) => { children.unshift(c); if (c && typeof c === 'object') c.parentElement = el; return c; },
      insertAdjacentElement: () => {},
      contains: (other) => children.includes(other) || other === el,
      remove: () => {},
      closest: () => null,
      matches: () => false,
      querySelector: (sel) => {
        if (sel === 'iframe.gk-hw-frame') return el._frame || null;
        if (html && typeof sel === 'string' && /^\.[\w-]+$/.test(sel)) {
          const clsName = sel.slice(1);
          if (html.includes(clsName)) {
            if (!childQueryCache.has(sel)) {
              childQueryCache.set(sel, makeRuntimeEl(clsName.includes('sprite') ? 'img' : 'div'));
            }
            return childQueryCache.get(sel);
          }
        }
        return null;
      },
      querySelectorAll: () => [],
      addEventListener: () => {},
      removeEventListener: () => {},
      getContext: () => null,
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 1200, height: 800, right: 1200, bottom: 800 }),
    };
    let html = '';
    Object.defineProperty(el, 'innerHTML', {
      get: () => html,
      set: (v) => {
        html = String(v);
        if (html.includes('gk-hw-frame')) {
          el._frame = makeRuntimeEl('iframe', { class: 'gk-hw-frame' });
        }
      },
    });
    return el;
  };

  const domById = new Map();
  const rootEl = makeRuntimeEl('html');
  const bodyEl = makeRuntimeEl('body');
  const homeNode = makeRuntimeEl('div', { class: 'agy-home' });
  const themeDoc = {
    documentElement: rootEl,
    body: bodyEl,
    head: makeRuntimeEl('head'),
    hidden: false,
    createElement: (tag) => makeRuntimeEl(tag),
    getElementById: (id) => domById.get(id) || null,
    querySelector: (sel) => (sel.includes('.agy-home') ? homeNode : null),
    querySelectorAll: () => [],
    addEventListener: () => {},
    removeEventListener: () => {},
  };
  const origBodyAppend = bodyEl.appendChild;
  bodyEl.appendChild = (node) => {
    if (node?.id) domById.set(node.id, node);
    return origBodyAppend(node);
  };
  const makeTrackedTimers = () => {
    const timeouts = new Set();
    const intervals = new Set();
    return {
      setTimeout: (fn, ms, ...rest) => {
        const id = setTimeout(() => { timeouts.delete(id); fn(...rest); }, ms);
        timeouts.add(id);
        return id;
      },
      clearTimeout: (id) => { timeouts.delete(id); clearTimeout(id); },
      setInterval: (fn, ms, ...rest) => {
        const id = setInterval(fn, ms, ...rest);
        intervals.add(id);
        return id;
      },
      clearInterval: (id) => { intervals.delete(id); clearInterval(id); },
      clearAll: () => {
        for (const id of timeouts) clearTimeout(id);
        for (const id of intervals) clearInterval(id);
        timeouts.clear();
        intervals.clear();
      },
    };
  };

  const themeTimers = makeTrackedTimers();
  const themeSandbox = {
    window: {
      innerWidth: 1280,
      innerHeight: 800,
      addEventListener: () => {},
      removeEventListener: () => {},
      matchMedia: () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }),
    },
    document: themeDoc,
    navigator: { language: 'zh-CN' },
    localStorage: { getItem: () => null, setItem: () => {} },
    sessionStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
    MutationObserver: class { observe() {} disconnect() {} },
    requestAnimationFrame: () => 1,
    cancelAnimationFrame: () => {},
    setTimeout: themeTimers.setTimeout,
    clearTimeout: themeTimers.clearTimeout,
    setInterval: themeTimers.setInterval,
    clearInterval: themeTimers.clearInterval,
    URL,
    fetch: () => Promise.resolve({ ok: true, json: async () => ({}) }),
  };
  themeSandbox.globalThis = themeSandbox;
  vm.createContext(themeSandbox);
  vm.runInContext(`${themeSnippet}; this.__initTheme = initHostThemeSuite;`, themeSandbox);

  let themeApi = null;
  try {
    themeApi = themeSandbox.__initTheme({
      server: 'http://127.0.0.1:44123',
      token: 'tok',
      initialConfig: {
        enabled: true,
        startup: {
          enabled: true,
          soundEnabled: true,
          voiceEnabled: false,
          style: 'custom-video',
          customVideoPath: 'D:\\media\\custom-intro.mp4',
        },
      },
      getActivity: () => ({ role: 'neon', active: false, phase: 'idle' }),
    });
    const cfg = themeApi.getConfig();
    assert.equal(cfg.startup.style, 'custom-video', 'sanitizeLocalCfg 必须保留 startup.style');
    assert.equal(cfg.startup.customVideoPath, 'D:\\media\\custom-intro.mp4', 'sanitizeLocalCfg 必须保留 startup.customVideoPath');

    await themeApi.openNativeSidecarWorkshop('widgets');
    assert.equal(domById.get('gemineko-home-workshop'), undefined, '已淘汰的白色 gemineko-home-workshop 抽屉绝不应再弹出');
    assert.ok(domById.get('gemineko-sidecar-guide'), '无可用原生 Sidecar 时仅显示轻量引导提示，不弹窗覆盖');
  } finally {
    try { themeApi?.unmount(); } catch {}
    themeTimers.clearAll();
  }

  // 2. host-injector.mjs：声明 reloadInFlight / reloadAbortCtrl 并含 gkHidden 隐藏暂停逻辑
  const injectorSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/cdp/host-injector.mjs'), 'utf8');
  assert.match(injectorSrc, /let\s+reloadAbortCtrl\s*=\s*null;/);
  assert.match(injectorSrc, /let\s+reloadInFlight\s*=\s*false;/);
  assert.match(injectorSrc, /document\.documentElement\.dataset\.gkHidden\s*=\s*document\.hidden\s*\?\s*'1'\s*:\s*''/);
  assert.match(injectorSrc, /html\[data-gk-hidden="1"\]\s*\*/);

  const overlayScript = buildCdpOverlayScript('http://127.0.0.1:44123', '', { sideToken: 'tok' });
  const overlayListeners = new Map();
  const overlayDocEl = makeRuntimeEl('html');
  const overlayDoc = {
    documentElement: overlayDocEl,
    body: makeRuntimeEl('body'),
    head: makeRuntimeEl('head'),
    hidden: false,
    location: { pathname: '/chat' },
    createElement: (tag) => makeRuntimeEl(tag),
    getElementById: () => null,
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener: (ev, fn) => {
      if (!overlayListeners.has(ev)) overlayListeners.set(ev, []);
      overlayListeners.get(ev).push(fn);
    },
    removeEventListener: (ev, fn) => {
      const list = overlayListeners.get(ev) || [];
      overlayListeners.set(ev, list.filter((f) => f !== fn));
    },
  };
  let capturedHostReloadHandler = null;
  const MockEventSource = class {
    addEventListener(type, fn) {
      if (type === 'host-reload') capturedHostReloadHandler = fn;
    }
    close() {}
  };
  const overlayTimers = makeTrackedTimers();
  const overlaySandbox = {
    window: {
      innerWidth: 1280,
      innerHeight: 800,
      EventSource: MockEventSource,
      AbortController,
      addEventListener: () => {},
      removeEventListener: () => {},
      matchMedia: () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }),
    },
    document: overlayDoc,
    location: { pathname: '/chat' },
    navigator: { language: 'zh-CN' },
    localStorage: { getItem: () => null, setItem: () => {} },
    sessionStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
    MutationObserver: class { observe() {} disconnect() {} },
    ResizeObserver: class { observe() {} disconnect() {} },
    EventSource: MockEventSource,
    AbortController,
    requestAnimationFrame: () => 1,
    cancelAnimationFrame: () => {},
    setTimeout: overlayTimers.setTimeout,
    clearTimeout: overlayTimers.clearTimeout,
    setInterval: overlayTimers.setInterval,
    clearInterval: overlayTimers.clearInterval,
    URL,
    fetch: () => new Promise(() => {}),
  };
  overlaySandbox.globalThis = overlaySandbox;
  vm.createContext(overlaySandbox);
  try {
    vm.runInContext(overlayScript, overlaySandbox);
    assert.equal(overlayDocEl.dataset.gkHidden, '');
    overlayDoc.hidden = true;
    for (const fn of overlayListeners.get('visibilitychange') || []) fn();
    assert.equal(overlayDocEl.dataset.gkHidden, '1', '页面隐藏时必须打标 dataset.gkHidden="1"');

    overlayDoc.hidden = false;
    for (const fn of overlayListeners.get('visibilitychange') || []) fn();
    assert.equal(overlayDocEl.dataset.gkHidden, '', '页面恢复可见时必须清空 dataset.gkHidden');

    assert.equal(typeof capturedHostReloadHandler, 'function');
    assert.doesNotThrow(() => {
      capturedHostReloadHandler({ data: JSON.stringify({ url: 'http://127.0.0.1:44123/api/host-bootstrap.js?fresh=1' }) });
    }, '触发 host-reload 不得因缺少 reloadInFlight / reloadAbortCtrl 抛错');
  } finally {
    try { overlaySandbox.window.__GEMINEKO_CDP_UNMOUNT__?.(); } catch {}
    overlayTimers.clearAll();
  }
  assert.equal(overlayDocEl.dataset.gkHidden, undefined, 'unmount 后必须清理 dataset.gkHidden');

  // 3. quota-context-monitor.mjs：过点重置不被旧 30 分钟面板缓存遮蔽
  const t0 = 1_760_000_000_000;
  const evaluator = createContextQuotaEvaluator({ quotaLowPct: 20, quotaResetPct: 80 });
  const staleLowPanel = {
    observedAtMs: t0,
    planTier: 'pro',
    aiCredits: null,
    groups: {
      gemini: {
        effectiveRemainingPct: 5,
        fiveHourRemainingPct: 5,
        weeklyRemainingPct: 90,
        bottleneck: '5h',
        limitWindow: 'both',
        resetAtMs: t0 + 10_000,
      },
    },
    source: 'dom-panel',
  };
  // 冷启动基线同步
  evaluator.evaluate({
    activity: { conversationId: 'conv-q', model: 'gemini-4-neon-high', active: true },
    domQuota: staleLowPanel,
    nowMs: t0,
  });
  // 进入低配额状态（仍在重置时间前，30 分钟缓存期内）
  const lowRes = evaluator.evaluate({
    activity: { conversationId: 'conv-q', model: 'gemini-4-neon-high', active: true },
    nowMs: t0 + 2_000,
  });
  assert.equal(lowRes.quotaState, 'low');

  // 过了重置点 t0 + 10_000（但仍远小于 30 分钟缓存窗口），旧快照不得遮蔽过点重置
  const resetRes = evaluator.evaluate({
    activity: { conversationId: 'conv-q', model: 'gemini-4-neon-high', active: true },
    nowMs: t0 + 15_000,
  });
  assert.equal(resetRes.shouldSpeakQuotaReset, true, '过点重置必须触发满血重置播报，不得被旧 30 分钟面板缓存遮蔽');
  assert.equal(resetRes.quotaState, 'reset');
  assert.equal(resetRes.quotaRemainingPct, 100);

  // 4. activity-tracker.mjs：无时间戳时不产生 "NaN"
  const trackerSb = createFakeSwarmSandbox();
  try {
    const noTsConvDir = path.join(trackerSb.appDataDir, 'brain', 'no-ts-conv');
    const noTsLogs = path.join(noTsConvDir, '.system_generated', 'logs');
    fs.mkdirSync(noTsLogs, { recursive: true });
    fs.writeFileSync(
      path.join(noTsLogs, 'transcript.jsonl'),
      [
        JSON.stringify({
          type: 'TOOL_RESULT',
          isError: true,
          error: 'command failed without timestamp',
        }),
        JSON.stringify({
          plannerResponse: {
            model: 'gemini-4-neon-high',
            thinking: '继续排查',
            toolCalls: [{ name: 'read_file' }],
          },
        }),
      ].join('\n') + '\n',
      'utf8',
    );
    const live = readConversationLiveActivity(noTsConvDir, Date.now());
    assert.ok(live);
    assert.equal(live.hasError, true);
    assert.notEqual(live.errorSeq, 'NaN', '缺失时间戳与 step_index 时 errorSeq 不得为 "NaN"');
    assert.equal(live.errorSeq, '0');
    assert.ok(!Number.isNaN(Date.parse(live.updatedAt)), 'updatedAt 应为有效 ISO 时间');
  } finally {
    fs.rmSync(trackerSb.root, { recursive: true, force: true });
  }
});

test('v1.0 控件商店与路由兼容：server.mjs 无重复路由且兼容 /api/widgets/* 与 /api/widget-store/*', async () => {
  const serverSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/sidecar/server.mjs'), 'utf8');
  for (const routePath of [
    '/api/widgets/registry',
    '/api/widgets/install',
    '/api/widgets/activate',
    '/api/widgets/uninstall',
    '/api/widgets/share-code',
  ]) {
    const hits = serverSrc.match(new RegExp(`pathname === '${routePath}'`, 'g')) || [];
    assert.equal(hits.length, 1, `server.mjs 中路由 ${routePath} 不得重复定义（当前出现 ${hits.length} 次）`);
    const aliasPath = routePath.replace('/api/widgets/', '/api/widget-store/');
    const aliasHits = serverSrc.match(new RegExp(`pathname === '${aliasPath}'`, 'g')) || [];
    assert.equal(aliasHits.length, 1, `server.mjs 必须提供兼容别名路由 ${aliasPath}`);
  }

  const sb = createFakeSwarmSandbox();
  const token = 'test-widget-route-token';
  const srv = await createHiveSidecarServer({
    port: 0,
    appDataDirs: [sb.appDataDir],
    swarmDir: sb.swarmDir,
    bundlePath: path.join(REPO_ROOT, 'dist', 'gemineko-hive.js'),
    spritesSourceDir: path.join(REPO_ROOT, 'assets', 'sprites'),
    logoPngPath: path.join(REPO_ROOT, 'assets', 'logo.png'),
    themeConfigPath: path.join(sb.root, 'theme-config.json'),
    runtimeEndpointPath: path.join(sb.root, 'runtime-endpoint.json'),
    autoHealNativePatch: false,
    themePacksDir: path.join(sb.root, 'installed-themes'),
    widgetsDir: path.join(sb.root, 'installed-widgets'),
    githubCachePath: path.join(sb.root, 'github-cache.json'),
    disableNetwork: true,
    sideToken: token,
    enableCdp: false,
  });

  try {
    const regOld = await srv.inject({ url: '/api/widgets/registry' });
    const regNew = await srv.inject({ url: '/api/widget-store/registry' });
    assert.equal(regOld.statusCode, 200);
    assert.equal(regNew.statusCode, 200);
    assert.equal(regOld.json().registry.length, regNew.json().registry.length);

    const actAlias = await srv.inject({
      method: 'POST',
      url: '/api/widget-store/activate',
      headers: { 'x-sidecar-token': token, 'Content-Type': 'application/json' },
      body: JSON.stringify({ slot: 'model-selector', packId: 'official-ms-galaxy-map' }),
    });
    assert.equal(actAlias.statusCode, 200);
    assert.equal(actAlias.json().config.widgetSlots['model-selector'], 'official-ms-galaxy-map');

    const regAfter = await srv.inject({ url: '/api/widgets/registry' });
    assert.equal(regAfter.json().widgetSlots['model-selector'], 'official-ms-galaxy-map');

    const shareAlias = await srv.inject({
      method: 'POST',
      url: '/api/widget-store/share-code',
      headers: { 'x-sidecar-token': token, 'Content-Type': 'application/json' },
      body: JSON.stringify({ packId: 'official-ms-galaxy-map' }),
    });
    assert.equal(shareAlias.statusCode, 200);
    assert.ok(shareAlias.json().shareCode.startsWith('GWIDGET1:'));

    const customWidget = {
      schemaVersion: 1,
      id: 'alias-custom-ms',
      name: '别名安装测试',
      slot: 'model-selector',
      renderer: 'galaxy-map',
      author: { name: 'Tester' },
    };
    const instAlias = await srv.inject({
      method: 'POST',
      url: '/api/widget-store/install',
      headers: { 'x-sidecar-token': token, 'Content-Type': 'application/json' },
      body: JSON.stringify({ pack: customWidget, activate: true }),
    });
    assert.equal(instAlias.statusCode, 200);
    assert.equal(instAlias.json().config.widgetSlots['model-selector'], 'alias-custom-ms');

    const uninstOld = await srv.inject({
      method: 'POST',
      url: '/api/widgets/uninstall',
      headers: { 'x-sidecar-token': token, 'Content-Type': 'application/json' },
      body: JSON.stringify({ packId: 'alias-custom-ms' }),
    });
    assert.equal(uninstOld.statusCode, 200);
    assert.notEqual(uninstOld.json().config.widgetSlots['model-selector'], 'alias-custom-ms');
  } finally {
    await srv.close();
    fs.rmSync(sb.root, { recursive: true, force: true });
  }
});

test('v1.0 终审收官回归：postMessage origin 白名单与精准 targetOrigin、nativeMenuQueue 与 isAborted、.gkh.prev 原子回滚、液态晶面与星环性能优化及原子构建写入', async () => {
  // 1. host-theme-runtime.mjs：postMessage origin 白名单与精准 targetOrigin（vm 行为验证）
  const themeSnippet = buildHostThemeRuntimeSnippet();
  const winListeners = new Map();
  const bodyChildren = [];
  const makeEl = (tag = 'div', attrs = {}) => {
    const attrMap = new Map(Object.entries(attrs));
    const cls = new Set();
    const el = {
      tagName: tag.toUpperCase(),
      nodeType: 1,
      id: attrs.id || '',
      dataset: {},
      children: [],
      classList: {
        add: (...ns) => ns.forEach((n) => cls.add(n)),
        remove: (...ns) => ns.forEach((n) => cls.delete(n)),
        contains: (n) => cls.has(n),
      },
      style: { setProperty: () => {}, removeProperty: () => {}, getPropertyValue: () => '' },
      setAttribute: (k, v) => { attrMap.set(k, String(v)); if (k === 'id') el.id = String(v); },
      getAttribute: (k) => (attrMap.has(k) ? attrMap.get(k) : null),
      hasAttribute: (k) => attrMap.has(k),
      removeAttribute: (k) => attrMap.delete(k),
      appendChild: (c) => { el.children.push(c); return c; },
      prepend: () => {},
      remove: () => {},
      closest: () => null,
      matches: () => false,
      querySelector: () => null,
      querySelectorAll: () => [],
      addEventListener: () => {},
      removeEventListener: () => {},
      getContext: () => null,
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 1200, height: 800, right: 1200, bottom: 800 }),
    };
    return el;
  };
  const trustedFrameWin = { postMessageCalls: [], postMessage(msg, targetOrigin) { this.postMessageCalls.push({ msg, targetOrigin }); } };
  const trustedFrame = makeEl('iframe', { class: 'gk-hw-frame', src: 'http://127.0.0.1:44123/?embed=workshop' });
  trustedFrame.contentWindow = trustedFrameWin;

  const doc = {
    documentElement: makeEl('html'),
    body: {
      ...makeEl('body'),
      appendChild: (c) => { bodyChildren.push(c); return c; },
    },
    head: makeEl('head'),
    hidden: false,
    createElement: (tag) => makeEl(tag),
    getElementById: () => null,
    querySelector: () => null,
    querySelectorAll: (sel) => (String(sel).includes('gk-hw-frame') ? [trustedFrame] : []),
    addEventListener: () => {},
    removeEventListener: () => {},
  };
  const timeouts = new Set();
  const intervals = new Set();
  const sandbox = {
    window: {
      innerWidth: 1280,
      innerHeight: 800,
      location: { origin: 'http://127.0.0.1:44123', href: 'http://127.0.0.1:44123/' },
      addEventListener: (ev, fn) => {
        if (!winListeners.has(ev)) winListeners.set(ev, []);
        winListeners.get(ev).push(fn);
      },
      removeEventListener: (ev, fn) => {
        winListeners.set(ev, (winListeners.get(ev) || []).filter((f) => f !== fn));
      },
      matchMedia: () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }),
    },
    document: doc,
    navigator: { language: 'zh-CN' },
    localStorage: { getItem: () => null, setItem: () => {} },
    sessionStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
    MutationObserver: class { observe() {} disconnect() {} },
    requestAnimationFrame: () => 1,
    cancelAnimationFrame: () => {},
    setTimeout: (fn, ms) => { const id = setTimeout(() => { timeouts.delete(id); fn(); }, ms); timeouts.add(id); return id; },
    clearTimeout: (id) => { timeouts.delete(id); clearTimeout(id); },
    setInterval: (fn, ms) => { const id = setInterval(fn, ms); intervals.add(id); return id; },
    clearInterval: (id) => { intervals.delete(id); clearInterval(id); },
    URL,
    fetch: () => Promise.resolve({ ok: true, json: async () => ({}) }),
  };
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(`${themeSnippet}; this.__initTheme = initHostThemeSuite;`, sandbox);
  const api = sandbox.__initTheme({
    server: 'http://127.0.0.1:44123',
    token: 'secret-tok',
    initialConfig: { enabled: true },
    getActivity: () => ({ role: 'neon', active: false, phase: 'idle' }),
  });
  try {
    const msgHandlers = winListeners.get('message') || [];
    assert.ok(msgHandlers.length >= 1, '应注册 window message 桥接监听');
    const dispatchMsg = (ev) => { for (const fn of msgHandlers) fn(ev); };

    // 恶意外部域名严禁回传 X-Sidecar-Token
    const evilSource = { calls: [], postMessage(msg, targetOrigin) { this.calls.push({ msg, targetOrigin }); } };
    dispatchMsg({ origin: 'https://evil.example.com', source: evilSource, data: { type: 'gemineko:request-bridge' } });
    assert.equal(evilSource.calls.length, 0, '未授权外部域名不得收到 bridge token');

    // 本地 Sidecar 与 Electron vscode-file 协议须精准指定 targetOrigin
    const localSource = { calls: [], postMessage(msg, targetOrigin) { this.calls.push({ msg, targetOrigin }); } };
    dispatchMsg({ origin: 'http://127.0.0.1:44123', source: localSource, data: { type: 'gemineko:request-bridge' } });
    assert.equal(localSource.calls.length, 1);
    assert.equal(localSource.calls[0].targetOrigin, 'http://127.0.0.1:44123');
    assert.equal(localSource.calls[0].msg.token, 'secret-tok');

    const vscodeSource = { calls: [], postMessage(msg, targetOrigin) { this.calls.push({ msg, targetOrigin }); } };
    dispatchMsg({ origin: 'vscode-file://vscode-app', source: vscodeSource, data: { type: 'gemineko:request-bridge' } });
    assert.equal(vscodeSource.calls.length, 1);
    assert.equal(vscodeSource.calls[0].targetOrigin, 'vscode-file://vscode-app');

    // Antigravity 2.0 Sidecar iframe 使用 plugin:// 协议，必须支持桥接握手与端口广播
    const pluginSource = { calls: [], postMessage(msg, targetOrigin) { this.calls.push({ msg, targetOrigin }); } };
    dispatchMsg({ origin: 'plugin://swarm--swarm_board-42502', source: pluginSource, data: { type: 'gemineko:request-bridge' } });
    assert.equal(pluginSource.calls.length, 1);
    assert.equal(pluginSource.calls[0].targetOrigin, 'plugin://swarm--swarm_board-42502');
    assert.equal(pluginSource.calls[0].msg.token, 'secret-tok');

    // gemineko-runtime.js 须允许 plugin:// 协议并在统一 Swarm 轮询中主动校验 /api/gemineko-endpoint 端点变更
    const runtimeSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/theme/gemineko-runtime.js'), 'utf8');
    assert.match(runtimeSrc, /antigravity\|plugin\):\\\/\\\//);
    assert.match(runtimeSrc, /const pollThemeConfigOnce = async \(\) => \{[\s\S]*\/api\/gemineko-endpoint[\s\S]*applyUnifiedBridgeEndpoint\(cleanOrigin,\s*cleanToken\)/);

    // origin 为 'null' 时仅已挂载的本域侧栏 iframe 可通过 source 匹配拿到精准 targetOrigin
    dispatchMsg({ origin: 'null', source: trustedFrameWin, data: { type: 'gemineko:request-bridge' } });
    assert.equal(trustedFrameWin.postMessageCalls.length, 1);
    assert.equal(trustedFrameWin.postMessageCalls[0].targetOrigin, 'http://127.0.0.1:44123');
  } finally {
    api.unmount();
    for (const id of timeouts) clearTimeout(id);
    for (const id of intervals) clearInterval(id);
  }

  // 2. host-model-reasoning-runtime.mjs：nativeMenuQueue 串行队列与 isAborted 退出保护
  const mrSnippet = buildHostModelReasoningRuntimeSnippet();
  assert.match(mrSnippet, /let\s+nativeMenuQueue\s*=\s*Promise\.resolve\(\);/);
  assert.match(mrSnippet, /function\s+enqueueNativeMenuOp\s*\(\s*kind,\s*taskFn/);
  assert.match(mrSnippet, /nativeMenuQueue\s*=\s*next\.catch\(\s*\(\)\s*=>\s*\{\s*\}\s*\)/);
  assert.match(mrSnippet, /async function waitForMatch\(fn,\s*timeoutMs\s*=\s*360,\s*stepMs\s*=\s*24,\s*isAborted\s*=\s*null\)/);
  assert.match(mrSnippet, /if\s*\(\s*isAborted\(\)\s*\)\s*return;/);

  // 3. host-asar-patcher.mjs：.gkh.prev 两阶段原子替换与失败回滚
  const asarPatcherSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/host-asar-patcher.mjs'), 'utf8');
  assert.match(asarPatcherSrc, /const prevAsar = `\$\{targetAsar\}\.gkh\.prev`;/);
  assert.match(asarPatcherSrc, /rawFs\.renameSync\(targetAsar,\s*prevAsar\)/);
  assert.match(asarPatcherSrc, /rawFs\.renameSync\(tmpAsar,\s*targetAsar\)/);
  assert.match(asarPatcherSrc, /if\s*\(movedPrev\s*&&\s*rawFs\.existsSync\(prevAsar\)\)\s*\{[\s\S]*rawFs\.renameSync\(prevAsar,\s*targetAsar\)/);

  // 4. 浅色晶面卡严禁对正文容器启用 content-visibility:auto（避免隐式 contain:paint 裁切宽表格），table 禁强加 overflow:hidden，且浅色选中会话行须覆写局部表面变量与悬停渐隐遮罩
  for (const card of [LIGHT_CRYSTAL_CARD_LIQUID, LIGHT_CRYSTAL_CARD_PRISM, LIGHT_CRYSTAL_CARD_DEPTH]) {
    const cvLines = card.css.split('\n').filter((l) => !l.trim().startsWith('/*') && l.includes('content-visibility:auto'));
    assert.equal(cvLines.length, 0, `${card.id} 不应对正文容器套用 content-visibility:auto 导致宽表格左右裁剪`);
  }
  const baseCss = buildThemeCssBaseSnippet();
  const tableRuleMatch = baseCss.match(/table\s*\{[^}]*\}/);
  assert.ok(tableRuleMatch, '应包含正文 table 样式规则');
  assert.doesNotMatch(tableRuleMatch[0], /overflow\s*:\s*hidden/, 'table 规则不得强制 overflow:hidden');
  const controlsCss = buildThemeCssControlsSnippet();
  assert.match(controlsCss, /--gk-sel-row-end:/);
  assert.match(controlsCss, /--onyx-selected:\s*var\(--gk-sel-row-end\)\s*!important;/);
  assert.match(controlsCss, /\[class\*="bg-gradient-to-l"\],\s*\[class\*="bg-linear-to-l"\]/);
  assert.match(controlsCss, /\[data-selected="true"\]\s+button\s*\{\s*background-color:\s*transparent\s*!important;/);

  // 5. twin-constellation.mjs：.gk-ac-halo-static 承载静态 blur，旋转环无 filter
  const svgMarkup = buildConstellationSvgMarkup('gk-test');
  assert.match(svgMarkup, /<g class="gk-ac-halo-static"[^>]*>[\s\S]*filter="url\(#gk-test-blur-wide\)"[\s\S]*<\/g>/);
  const outerMatch = svgMarkup.match(/<g class="gk-ac-outer">[\s\S]*?<\/g>/);
  const midMatch = svgMarkup.match(/<g class="gk-ac-mid">[\s\S]*?<\/g>/);
  assert.ok(outerMatch && midMatch);
  assert.doesNotMatch(outerMatch[0], /filter=/, '旋转外环不得包含 per-frame filter');
  assert.doesNotMatch(midMatch[0], /filter=/, '旋转中环不得包含 per-frame filter');

  // 6. scripts/build-bundle.mjs：同目录 .tmp 原子写入与 Windows 文件锁退避重试
  const buildBundleSrc = fs.readFileSync(path.join(REPO_ROOT, 'scripts/build-bundle.mjs'), 'utf8');
  assert.match(buildBundleSrc, /function writeFileAtomicWithRetry\s*\(/);
  assert.match(buildBundleSrc, /\$\{targetPath\}\.tmp\.\$\{process\.pid\}/);
  assert.match(buildBundleSrc, /'EBUSY',\s*'EPERM',\s*'UNKNOWN'/);
  assert.match(buildBundleSrc, /fs\.renameSync\(tmpPath,\s*targetPath\)/);
});

test('插件内一键自动更新引擎（Self-Updater）：白名单下载、解包安全校验、原子同步与保留用户数据、.git 保护及 Sidecar 路由闭环', async () => {
  // 1. 版本号清洗与受信任多源候选地址校验
  assert.equal(normalizeReleaseVersion('v1.0.1'), '1.0.1');
  assert.equal(normalizeReleaseVersion('../etc/passwd'), '');
  const urls = buildReleaseArchiveCandidates('AEmbers/gemineko-hive', 'v1.0.1');
  assert.equal(urls.length, 4);
  assert.equal(urls[0], 'https://codeload.github.com/AEmbers/gemineko-hive/tar.gz/refs/tags/v1.0.1');
  assert.ok(urls.every((u) => u.startsWith('https://')));
  assert.deepEqual(buildReleaseArchiveCandidates('evil/../../repo', '1.0.1'), []);

  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'gemineko-self-update-test-'));
  try {
    // 2. 构造完整虚拟更新包目录，校验 verifyExtractedPluginTree
    const fakeExtract = path.join(tmpRoot, 'extracted');
    const pkgTop = path.join(fakeExtract, 'gemineko-hive-1.0.1');
    const writeFake = (rel, content) => {
      const full = path.join(pkgTop, rel);
      fs.mkdirSync(path.dirname(full), { recursive: true });
      fs.writeFileSync(full, content, 'utf8');
    };
    writeFake('package.json', JSON.stringify({ name: 'gemineko-hive', version: '1.0.1' }));
    writeFake('plugin.json', JSON.stringify({ name: 'gemineko-hive', version: '1.0.1' }));
    writeFake('dist/gemineko-hive.js', '// bundle\n' + 'x'.repeat(60 * 1024));
    writeFake('sidecars/hive_board/main.mjs', 'export default {};');
    writeFake('src/sidecar/server.mjs', 'export default {};');
    writeFake('widgets/registry.json', '{"widgets":[]}');

    const vOk = verifyExtractedPluginTree(fakeExtract);
    assert.equal(vOk.ok, true);
    assert.equal(vOk.version, '1.0.1');
    assert.equal(vOk.rootDir, pkgTop);

    // 缺少核心文件必须拦截
    const badExtract = path.join(tmpRoot, 'bad-extracted');
    fs.mkdirSync(badExtract, { recursive: true });
    fs.writeFileSync(path.join(badExtract, 'package.json'), JSON.stringify({ name: 'gemineko-hive', version: '1.0.1' }));
    const vBad = verifyExtractedPluginTree(badExtract);
    assert.equal(vBad.ok, false);
    assert.match(vBad.error || '', /缺少核心文件/);

    // 3. 原子同步必须保留 local.config.json，同时清理受控目录陈旧文件
    const targetPluginDir = path.join(tmpRoot, 'plugin-dir');
    fs.mkdirSync(path.join(targetPluginDir, 'src', 'sidecar'), { recursive: true });
    fs.writeFileSync(path.join(targetPluginDir, 'package.json'), JSON.stringify({ name: 'gemineko-hive', version: '1.0.0' }));
    fs.writeFileSync(path.join(targetPluginDir, 'local.config.json'), '{"secret":"keep-me"}');
    fs.writeFileSync(path.join(targetPluginDir, 'src', 'obsolete-old.mjs'), '// old');
    const syncRes = syncPluginFilesWithRollback(pkgTop, targetPluginDir, path.join(tmpRoot, 'bak1'));
    assert.ok(syncRes.updatedFiles >= 6);
    assert.equal(syncRes.removedFiles, 1);
    assert.equal(JSON.parse(fs.readFileSync(path.join(targetPluginDir, 'package.json'), 'utf8')).version, '1.0.1');
    assert.equal(fs.readFileSync(path.join(targetPluginDir, 'local.config.json'), 'utf8'), '{"secret":"keep-me"}');
    assert.equal(fs.existsSync(path.join(targetPluginDir, 'src', 'obsolete-old.mjs')), false);

    // 4. .git 源码仓库保护门禁
    const gitRepoDir = path.join(tmpRoot, 'git-dev-repo');
    fs.mkdirSync(path.join(gitRepoDir, '.git'), { recursive: true });
    const blockedUpdater = createSelfUpdaterService({
      repoRoot: gitRepoDir,
      currentVersion: '1.0.0',
      githubPulse: { getStatus: async () => ({ ok: true, latestVersion: '1.0.1', hasUpdate: true }) },
    });
    assert.equal(blockedUpdater.getStatus().canSelfUpdate, false);
    const blockedRes = await blockedUpdater.runUpdate();
    assert.equal(blockedRes.ok, false);
    assert.equal(blockedRes.blockedByGitRepo, true);

    // 5. Sidecar 端到端 /api/system/update-status & /api/system/self-update 闭环
    const e2eTarget = path.join(tmpRoot, 'e2e-plugin');
    fs.mkdirSync(e2eTarget, { recursive: true });
    fs.writeFileSync(path.join(e2eTarget, 'package.json'), JSON.stringify({ name: 'gemineko-hive', version: '1.0.0' }));
    fs.writeFileSync(path.join(e2eTarget, 'local.config.json'), '{"user":true}');
    const restartReasons = [];
    const srv = await createHiveSidecarServer({
      port: 0,
      enableCdp: false,
      currentVersion: '1.0.0',
      selfUpdateTargetDir: e2eTarget,
      themeConfigPath: path.join(tmpRoot, 'theme-config.json'),
      githubCachePath: path.join(tmpRoot, 'gh-cache.json'),
      runtimeEndpointPath: path.join(tmpRoot, 'runtime-endpoint.json'),
      autoHealNativePatch: false,
      onRestartRequested: (reason) => restartReasons.push(reason),
      fetchImpl: async (url) => {
        const s = String(url);
        if (s.includes('/releases/latest')) {
          return {
            ok: true,
            status: 200,
            json: async () => ({ tag_name: 'v1.0.1', body: '新增一键自动更新', html_url: 'https://github.com/AEmbers/gemineko-hive/releases/tag/v1.0.1' }),
          };
        }
        if (s.includes('/repos/AEmbers/gemineko-hive')) {
          return { ok: true, status: 200, json: async () => ({ stargazers_count: 88, forks_count: 12 }) };
        }
        if (s.includes('v1.0.1')) {
          const fakeBuf = Buffer.alloc(2048, 0x41);
          return { ok: true, status: 200, arrayBuffer: async () => fakeBuf.buffer.slice(fakeBuf.byteOffset, fakeBuf.byteOffset + fakeBuf.byteLength) };
        }
        return { ok: false, status: 404, json: async () => ({}) };
      },
      selfUpdateExtractFn: async (_archivePath, outDir) => {
        fs.cpSync(pkgTop, path.join(outDir, 'gemineko-hive-1.0.1'), { recursive: true });
      },
    });
    try {
      // 未鉴权必须拒绝
      const unauth = await srv.inject({ method: 'POST', url: '/api/system/self-update', body: '{}' });
      assert.equal(unauth.statusCode, 403);

      // 查询状态包含 updater 配置与最新版信息
      const stRes = await srv.inject({ method: 'GET', url: '/api/system/update-status?refresh=1' });
      assert.equal(stRes.statusCode, 200);
      const stJson = stRes.json();
      assert.equal(stJson.ok, true);
      assert.equal(stJson.github.hasUpdate, true);
      assert.equal(stJson.github.latestVersion, '1.0.1');
      assert.equal(stJson.config.autoCheck, true);
      assert.equal(stJson.config.autoInstall, false);

      // 切换 autoInstall 开关持久化校验
      const cfgPatch = await srv.inject({
        method: 'POST',
        url: '/api/theme/config',
        headers: { 'x-sidecar-token': srv.sideToken, 'content-type': 'application/json' },
        body: JSON.stringify({ updater: { autoCheck: true, autoInstall: true } }),
      });
      assert.equal(cfgPatch.statusCode, 200);
      assert.equal(cfgPatch.json().config.updater.autoInstall, true);

      // 带鉴权触发一键更新
      const updRes = await srv.inject({
        method: 'POST',
        url: '/api/system/self-update',
        headers: { 'x-sidecar-token': srv.sideToken, 'content-type': 'application/json' },
        body: JSON.stringify({ trigger: 'test-e2e' }),
      });
      assert.equal(updRes.statusCode, 200);
      const updJson = updRes.json();
      assert.equal(updJson.ok, true);
      assert.equal(updJson.updated, true);
      assert.equal(updJson.toVersion, '1.0.1');
      assert.equal(updJson.restarting, true);
      assert.equal(JSON.parse(fs.readFileSync(path.join(e2eTarget, 'package.json'), 'utf8')).version, '1.0.1');
      assert.equal(fs.readFileSync(path.join(e2eTarget, 'local.config.json'), 'utf8'), '{"user":true}');
      await new Promise((r) => setTimeout(r, 260));
      assert.ok(restartReasons.includes('self-update-v1.0.1'));
    } finally {
      await srv.close();
    }

    // 6. 校验编译后的前端运行时包含一键更新入口、SSE 进度监听与自动更新开关
    const bundleContent = fs.readFileSync(path.join(REPO_ROOT, 'dist/gemineko-hive.js'), 'utf8');
    assert.match(bundleContent, /\/api\/system\/self-update/);
    assert.match(bundleContent, /self-update-progress/);
    assert.match(bundleContent, /data-ws-updater-bool/);
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});

test('发布纪律与对外化门禁：四方版本号强一致、无硬编码本地路径、CI 存在且自更新归档上限覆盖当前仓库体量', () => {
  // 1. package.json / plugin.json / agy-market.json / BRAND_META.version 必须严格一致
  const pkg = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'package.json'), 'utf8'));
  const plugin = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'plugin.json'), 'utf8'));
  const market = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'agy-market.json'), 'utf8'));
  assert.equal(plugin.version, pkg.version, 'plugin.json 版本号必须与 package.json 一致');
  assert.equal(market.version, pkg.version, 'agy-market.json 版本号必须与 package.json 一致');
  assert.equal(BRAND_META.version, pkg.version, 'BRAND_META.version 必须与 package.json 一致');
  const readmeMd = fs.readFileSync(path.join(REPO_ROOT, 'README.md'), 'utf8');
  assert.ok(
    readmeMd.includes(`Gemineko Hive · 基米窝 v${pkg.version}`),
    `README.md 标题版本号必须与 package.json (v${pkg.version}) 一致`,
  );
  assert.ok(
    readmeMd.includes(`Gemineko-Hive-Setup-v${pkg.version}-x64.exe`),
    `README.md Windows 安装器文件名必须与 package.json (v${pkg.version}) 一致`,
  );

  // 2. AGENTS.md 不得泄露本地 Windows 盘符绝对路径
  const agentsMd = fs.readFileSync(path.join(REPO_ROOT, 'AGENTS.md'), 'utf8');
  assert.doesNotMatch(agentsMd, /[a-zA-Z]:\\/, '公开仓库 AGENTS.md 不得硬编码本地绝对路径');

  // 3. 头部注释不得再残留矛盾的「零修改 app.asar」表述
  const themeHead = fs.readFileSync(path.join(REPO_ROOT, 'src/cdp/host-theme-runtime.mjs'), 'utf8').slice(0, 400);
  const memeHead = fs.readFileSync(path.join(REPO_ROOT, 'src/cdp/host-meme-runtime.mjs'), 'utf8').slice(0, 400);
  assert.doesNotMatch(themeHead, /零修改 app\.asar/);
  assert.doesNotMatch(memeHead, /零修改 app\.asar/);

  // 4. 自更新归档体积上限须覆盖当前仓库真实归档体量（>= 150MB）
  assert.ok(MAX_ARCHIVE_BYTES >= 150 * 1024 * 1024, '自更新归档上限不得低于 150MB');

  // 5. GitHub Actions CI 工作流文件必须存在且校验 dist 一致性与单测
  const ciPath = path.join(REPO_ROOT, '.github', 'workflows', 'ci.yml');
  assert.ok(fs.existsSync(ciPath), '缺少 .github/workflows/ci.yml');
  const ciYaml = fs.readFileSync(ciPath, 'utf8');
  assert.match(ciYaml, /npm run build/);
  assert.match(ciYaml, /npm test/);
  assert.match(ciYaml, /dist\/gemineko-hive\.js/);
});

test('host-theme-runtime 模块化拆分结构门禁：顶层门面 <= 250 行且 14 个子模块完整均衡', () => {
  const facadePath = path.join(REPO_ROOT, 'src/cdp/host-theme-runtime.mjs');
  const facadeLines = fs.readFileSync(facadePath, 'utf8').split(/\r?\n/).length;
  assert.ok(facadeLines <= 250, `src/cdp/host-theme-runtime.mjs 行数应 <= 250，当前为 ${facadeLines}`);

  const expectedModules = [
    'audio-engine-helpers.mjs',
    'canvas-perf-helpers.mjs',
    'overlay-motion-tokens.mjs',
    'theme-svg-assets.mjs',
    'theme-config-state.mjs',
    'theme-css-base.mjs',
    'theme-css-stages.mjs',
    'theme-css-controls.mjs',
    'theme-widget-slots.mjs',
    'theme-dom-sync.mjs',
    'theme-visual-stages.mjs',
    'theme-effects-bubbles.mjs',
    'theme-bridge-interactions.mjs',
    'theme-lifecycle-entry.mjs',
  ];
  const themeDir = path.join(REPO_ROOT, 'src/cdp/theme');
  const actualModules = fs.readdirSync(themeDir).filter((f) => f.endsWith('.mjs')).sort();
  assert.deepEqual(actualModules, [...expectedModules].sort(), 'src/cdp/theme/ 应精确包含 14 个约定子模块');

  for (const modName of expectedModules) {
    const modPath = path.join(themeDir, modName);
    assert.ok(fs.existsSync(modPath), `缺少子模块 ${modName}`);
    const lineCount = fs.readFileSync(modPath, 'utf8').split(/\r?\n/).length;
    assert.ok(lineCount > 0 && lineCount <= 1850, `src/cdp/theme/${modName} 行数应在 1~1850 内，当前为 ${lineCount}`);
  }
});

test('Windows 可视化安装器构建器：动态密钥流加密可逆、复合 SHA-256 防篡改且生成头文件零品牌明文泄露', async () => {
  const {
    buildProtectedBrandPayload,
    computePayloadIntegrityHash,
    decryptVaultString,
    encryptVaultString,
    generateVaultHeaderSource,
  } = await import('../scripts/build-win-installer.mjs');

  const payload = buildProtectedBrandPayload(BRAND_META.version);
  assert.equal(payload.author_name, BRAND_META.author.name);
  assert.equal(payload.qq_group, BRAND_META.sponsor.qqGroup);
  assert.match(payload.confirm_checkbox, /免费开源/);

  // 1. 加解密往返一致，且两次随机加密密文必须不同
  const master = Buffer.alloc(32, 0x5c);
  const encA = encryptVaultString(payload.free_notice, master);
  const encB = encryptVaultString(payload.free_notice, master);
  assert.notDeepEqual(encA.cipher, encB.cipher, '同明文两次加密须产生不同随机盐密文');
  assert.equal(decryptVaultString(encA.cipher, encA.salts, master), payload.free_notice);
  assert.equal(decryptVaultString(encB.cipher, encB.salts, master), payload.free_notice);

  // 2. 篡改 QQ 群号或作者名必须导致复合 SHA-256 立即失配
  const origDigest = computePayloadIntegrityHash(payload);
  const tamperedQq = computePayloadIntegrityHash({ ...payload, qq_group: '111111111' });
  const tamperedAuthor = computePayloadIntegrityHash({ ...payload, author_name: 'Reseller' });
  assert.notDeepEqual(origDigest, tamperedQq);
  assert.notDeepEqual(origDigest, tamperedAuthor);

  // 3. 生成的 C++ Vault 头文件不得包含作者、QQ 群或仓库明文
  const headerSrc = generateVaultHeaderSource(payload);
  assert.match(headerSrc, /loadAndVerifyBrand/);
  assert.doesNotMatch(headerSrc, /AEmbers/);
  assert.doesNotMatch(headerSrc, /973540084/);
  assert.doesNotMatch(headerSrc, /gemineko-hive/);
});

test('长对话流式输出 O(1) 增量优化回归：正文分流、末尾窗口扫描、倒序早退、模型观察器直滤与汉化表情去重快筛', () => {
  // 1. 组装完整主窗口运行时并做 vm.Script 严格语法校验
  const fullOverlay = buildCdpOverlayScript('http://127.0.0.1:20934', { authToken: 'test-tok' });
  assert.doesNotThrow(() => new vm.Script(fullOverlay), '完整注入脚本必须通过严格语法校验');

  // 2. host-injector：纯正文流式分流 + 生成结束收尾全量同步 + 状态信号/折叠条倒序 O(1) 早退
  assert.match(fullOverlay, /const CONV_STREAM_SCOPE_SEL\s*=\s*'\[data-testid="planner-response-text"\],\s*\[data-testid="agent-response"\]'/);
  assert.match(fullOverlay, /function isConvStreamMutationRecord\(m,\s*parentCache\)/);
  assert.match(fullOverlay, /if\s*\(wasActive\s*&&\s*!latestState\.active\)\s*\{[\s\S]*themeSuite\?\.onDomChanged\?\.\(\{\s*convOnly:\s*false\s*\}\)/);
  assert.match(fullOverlay, /const colStart = Math\.max\(0,\s*collapsibles\.length - 32\);[\s\S]*for\s*\(let i = collapsibles\.length - 1;\s*i >= colStart;\s*i -= 1\)/);
  assert.match(fullOverlay, /if\s*\(aboveLatestCount >= 2\)\s*break;/);

  // 3. theme-dom-sync + theme-lifecycle-entry：convOnly 增量路径仅扫末尾 3 条回复与 6 个代码块，不扫侧栏/隐私区
  const themeSrc = buildHostThemeRuntimeSnippet();
  assert.match(themeSrc, /function collectConversationMicroControls\(convView,\s*maxTailCount = 0\)/);
  assert.match(themeSrc, /if\s*\(opts && opts\.convOnly === true\)\s*\{[\s\S]*collectConversationMicroControls\(convView,\s*3\)/);
  assert.match(themeSrc, /function decorateLongCodeBlocks\(opts = null\)\s*\{[\s\S]*Math\.max\(0,\s*pres\.length - 6\)/);
  assert.match(themeSrc, /let pendingFullWorkbenchSync = false;/);

  // 4. host-model-reasoning-runtime：正文流式变更且不含弹窗菜单时直接忽略，零无效唤醒
  const mrSrc = buildHostModelReasoningRuntimeSnippet();
  assert.match(mrSrc, /const STREAM_TEXT_SCOPE_SEL\s*=\s*'\[data-testid="planner-response-text"\],\s*\[data-testid="agent-response"\]'/);
  assert.match(mrSrc, /if\s*\(flags\.inStreamText && !hasMenu\)\s*continue;/);

  // 5. host-i18n-runtime：单次回调按父节点 Map 缓存跳过判定
  const i18nSrc = buildHostI18nRuntimeSnippet();
  assert.match(i18nSrc, /const childSkipCache = new Map\(\);/);
  assert.match(i18nSrc, /const charSkipCache = new Map\(\);/);

  // 6. host-meme-runtime：scanBubble 前置正则快筛 + collectDirtyBubblesFromMutations 按目标去重
  const memeSrc = buildHostMemeRuntimeSnippet();
  assert.match(memeSrc, /const MARKER_QUICK_RE = \/\\\[\(\?:表情\|贴纸\|meme\)\\s\*\[:：\]\/i;/);
  assert.match(memeSrc, /!MARKER_QUICK_RE\.test\(rawTxt\)/);
  assert.match(memeSrc, /const targetInfoCache = new Map\(\);/);
});

test('配额面板防误报余 0% 回归：静态超额说明过滤、0% used 反算、窗口名不误判倒计时、缓存过期自愈与进度条方向', () => {
  const baseTime = 1_796_000_000_000;

  // 1. 中英文 Models & Usage 静态「超额抵扣」说明包含 "out of model quota" / "当模型配额耗尽时"，绝不能污染 groups.default=0%
  const zhPanelNoPctYet = parseQuotaPanelSnapshot(
    [
      '模型与猫粮配额',
      '管理你的模型配额与 AI 额度。',
      '订阅方案',
      '当前猫窝方案：Google AI Ultra',
      '启用 AI 额度超额抵扣',
      '开启后，当模型配额耗尽时，Antigravity 将使用你的 AI 额度继续响应请求（始终优先消耗模型配额）。',
      '可用 AI 额度：25,000',
      '模型配额',
      'Gemini 模型',
      '5 小时剩余猫粮',
      '本周剩余猫粮',
    ].join('\n'),
    baseTime,
  );
  assert.equal(zhPanelNoPctYet.planTier, 'ultra');
  assert.equal(zhPanelNoPctYet.aiCredits, 25_000);
  assert.equal(zhPanelNoPctYet.groups.default, undefined, '静态说明绝不得生成 default=0% 脏池');
  assert.equal(zhPanelNoPctYet.groups.gemini, undefined, '无百分比数字时不应伪造 gemini=0%');

  const enPanelWithPct = parseQuotaPanelSnapshot(
    [
      'Models & Usage',
      'Your plan: Google AI Ultra',
      'Enable AI credit overages',
      "When toggled on, Antigravity will use your AI credits to fulfill model requests once you're out of model quota. Antigravity will always use your model quota first before using AI credits.",
      'Available AI credits: 25,000',
      'Model Quota',
      'Gemini Models',
      'Five Hour Limit Remaining',
      '100%',
      'Weekly Limit Remaining',
      '96%',
    ].join('\n'),
    baseTime,
  );
  assert.equal(enPanelWithPct.planTier, 'ultra');
  assert.equal(enPanelWithPct.groups.default, undefined, '存在显式分组时应忽略页眉 default');
  assert.equal(enPanelWithPct.groups.gemini.effectiveRemainingPct, 96);
  assert.equal(enPanelWithPct.groups.gemini.resetAtMs, 0, '标题“Five Hour Limit”绝不得被误判为 5 小时倒计时');

  // 2. "0% used" / "已用 0%" 必须解析为剩余 100%，绝不得被 0% 耗尽正则覆写为 0%
  const zeroUsedSnap = parseQuotaPanelSnapshot(
    [
      'Models & Usage',
      'Your plan: Google AI Ultra 20x',
      'Gemini Models',
      'Five Hour Limit: 0% used',
      'Weekly Limit: 0% used',
    ].join('\n'),
    baseTime,
  );
  assert.equal(zeroUsedSnap.groups.gemini.effectiveRemainingPct, 100);
  assert.equal(zeroUsedSnap.groups.gemini.fiveHourRemainingPct, 100);
  assert.equal(zeroUsedSnap.groups.gemini.weeklyRemainingPct, 100);

  // 3. 历史无倒计时的 dom-panel 0% 脏缓存，在超过 6 小时或正常完成回复后必须自动自愈，不再永久黏死
  const stalePersisted = {
    planTier: 'ultra',
    aiCredits: 25_000,
    groupStates: {
      gemini: {
        state: 'low',
        remainingPct: 0,
        limitWindow: 'single',
        resetAtMs: 0,
        lastResetAtMs: 0,
        updatedAtMs: baseTime,
        source: 'dom-panel',
      },
    },
  };
  const evHealTurn = createContextQuotaEvaluator({ initialPersisted: stalePersisted });
  // 冷启动同步
  evHealTurn.evaluate({ activity: { conversationId: 'c-heal', model: 'gemini-4-neon-high', active: true }, nowMs: baseTime + 1000 });
  // 活跃且正常完成回复（无 429），且无近期新面板覆盖 -> 自动解除 0% 黏死
  const healed = evHealTurn.evaluate({
    activity: { conversationId: 'c-heal', model: 'gemini-4-neon-high', active: true, turnCompleted: true, quotaState: 'ok' },
    nowMs: baseTime + 40 * 60_000,
  });
  assert.equal(healed.quotaState, 'ok');
  assert.equal(healed.quotaRemainingPct, null);

  const evExpire = createContextQuotaEvaluator({ initialPersisted: stalePersisted });
  const expired = evExpire.evaluate({
    activity: { conversationId: 'c-exp', model: 'gemini-4-neon-high', active: false, quotaState: 'ok' },
    nowMs: baseTime + 7 * 3_600_000,
  });
  assert.equal(expired.quotaState, 'ok');
  assert.equal(expired.quotaRemainingPct, null);

  // 4. 运行时注入脚本校验：innerText 优先、v2 存储键清理 v1 旧键、进度条按剩余比例展示
  const fullOverlay = buildCdpOverlayScript('http://127.0.0.1:20934', { authToken: 'test-tok' });
  assert.doesNotThrow(() => new vm.Script(fullOverlay));
  assert.match(fullOverlay, /QUOTA_STORAGE_KEY\s*=\s*'gemineko_quota_context_state_v2'/);
  assert.match(fullOverlay, /localStorage\.removeItem\(LEGACY_QUOTA_STORAGE_KEY\)/);
  assert.match(fullOverlay, /typeof el\.innerText === 'string' && el\.innerText\.trim\(\)/);
  const mrSrc = buildHostModelReasoningRuntimeSnippet();
  assert.match(mrSrc, /info\.quotaRemainingPct <= 0 \? 0 : Math\.max\(4, Math\.min\(100, info\.quotaRemainingPct\)\)/);
});

test('SSE 连接池防饿死回归：role=sidecar(<=1) 与 role=host(<=2) 硬上限淘汰、superseded 停重连与裂图自愈', async () => {
  const sb = createFakeSwarmSandbox();
  const tok = 'test-sse-pool-cap-tok';
  const srv = await createHiveSidecarServer({
    port: 0,
    enableCdp: false,
    disableNetwork: true,
    autoHealNativePatch: false,
    sideToken: tok,
    swarmDir: sb.swarmDir,
    appDataDirs: [sb.appDataDir],
    themeConfigPath: path.join(sb.root, 'theme-config.json'),
    themePacksDir: path.join(sb.root, 'installed-themes'),
    widgetPacksDir: path.join(sb.root, 'installed-widgets'),
    githubCachePath: path.join(sb.root, 'gh-cache.json'),
    runtimeEndpointPath: path.join(sb.root, 'runtime-endpoint.json'),
  });

  const openSse = (role) =>
    new Promise((resolve, reject) => {
      const qs = role === 'sidecar' ? `role=sidecar&token=${tok}` : `token=${tok}`;
      let chunks = '';
      let ended = false;
      let settled = false;
      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          reject(new Error(`SSE ${role} hello timeout`));
        }
      }, 3000);
      const req = http.get(`${srv.origin}/api/host-events?${qs}`, { agent: false }, (res) => {
        if (res.statusCode !== 200) {
          clearTimeout(timer);
          if (!settled) {
            settled = true;
            reject(new Error(`SSE ${role} HTTP ${res.statusCode}`));
          }
          res.resume();
          return;
        }
        res.setEncoding('utf8');
        res.on('data', (d) => {
          chunks += d;
          if (!settled && chunks.includes('event: hello')) {
            settled = true;
            clearTimeout(timer);
            resolve({
              req,
              res,
              getChunks: () => chunks,
              isEnded: () => ended,
              close: () => {
                try { req.destroy(); } catch {}
              },
            });
          }
        });
        res.on('end', () => { ended = true; });
        res.on('close', () => { ended = true; });
      });
      req.on('error', (err) => {
        clearTimeout(timer);
        if (!settled && !ended) {
          settled = true;
          reject(err);
        }
      });
    });

  const clients = [];
  try {
    // 1. 连续开 3 条 role=sidecar 连接，旧 2 条必须收到 superseded 并结束，仅保留 1 条
    const sc1 = await openSse('sidecar');
    clients.push(sc1);
    const sc2 = await openSse('sidecar');
    clients.push(sc2);
    const sc3 = await openSse('sidecar');
    clients.push(sc3);
    await new Promise((r) => setTimeout(r, 80));

    assert.match(sc1.getChunks(), /event:\s*superseded/, '超限的旧 sidecar SSE 必须收到 superseded 通知');
    assert.match(sc2.getChunks(), /event:\s*superseded/, '超限的旧 sidecar SSE 必须收到 superseded 通知');
    assert.equal(sc1.isEnded(), true, '被淘汰的 sidecar SSE 必须由服务端主动断开释放 TCP 槽位');
    assert.equal(sc2.isEnded(), true, '被淘汰的 sidecar SSE 必须由服务端主动断开释放 TCP 槽位');
    assert.equal(sc3.isEnded(), false, '最新活跃的 sidecar SSE 应保持在线');

    // 2. 连续开 3 条 role=host 连接，仅保留最新 2 条，最老第 1 条被淘汰
    const h1 = await openSse('host');
    clients.push(h1);
    const h2 = await openSse('host');
    clients.push(h2);
    const h3 = await openSse('host');
    clients.push(h3);
    await new Promise((r) => setTimeout(r, 80));

    assert.match(h1.getChunks(), /event:\s*superseded/, '超限的旧 host SSE 必须收到 superseded 通知');
    assert.equal(h1.isEnded(), true);
    assert.equal(h2.isEnded(), false);
    assert.equal(h3.isEnded(), false);

    // 3. 验证服务端状态接口：host<=2 且 sidecar<=1，总连接 <=3（远低于 Chromium 6 连接池上限）
    const st = await srv.inject({ method: 'GET', url: '/api/host-asar/status' });
    assert.equal(st.statusCode, 200);
    assert.equal(st.json().nativeClientCount, 2);
    assert.equal(st.json().sidecarClientCount, 1);
    assert.ok(st.json().nativeClientCount + st.json().sidecarClientCount <= 3);

    // 4. 客户端语法与防护断言（可见性断连、superseded 停重连、裂图自愈）
    const fullOverlay = buildCdpOverlayScript('http://127.0.0.1:20934', { authToken: 'test-tok' });
    assert.doesNotThrow(() => new vm.Script(fullOverlay));
    assert.match(fullOverlay, /addEventListener\('superseded'/);
    assert.match(fullOverlay, /function recoverBrokenSprites\(\)/);
    assert.match(fullOverlay, /window\.addEventListener\('pagehide',\s*onHostPageHide\)/);

    const runtimeJs = fs.readFileSync(path.join(REPO_ROOT, 'src/theme/gemineko-runtime.js'), 'utf8');
    assert.match(runtimeJs, /function closeSidecarVoiceSync\(\)/);
    assert.match(runtimeJs, /addEventListener\('superseded'/);
    assert.match(runtimeJs, /document\.addEventListener\('visibilitychange'/);
  } finally {
    for (const c of clients) c.close();
    await srv.close();
    fs.rmSync(sb.root, { recursive: true, force: true });
  }
});

test('萌系喵语（neko-zh）扩充覆盖、大小写/省略号容错、新正则与全息控件隔离验证', () => {
  // 1. 高频宿主 UI 词条萌系喵语覆盖
  assert.equal(translateHostText('No background tasks', 'neko-zh'), '后台空空如也，没猫在加班喵');
  assert.equal(translateHostText('No background tasks', 'zh'), '暂无后台任务');
  assert.equal(translateHostText('Approve & Run', 'neko-zh'), '准奏并开跑喵');
  assert.equal(translateHostText('Stop generating', 'neko-zh'), '快停爪喵');
  assert.equal(translateHostText('Review Changes', 'neko-zh'), '检查改动爪印');
  assert.equal(translateHostText('Swarm Board', 'neko-zh'), '蜂巢喵言板');
  assert.equal(translateHostText('Context window', 'neko-zh'), '猫脑记忆槽');
  assert.equal(translateHostText('No results found', 'neko-zh'), '翻遍猫窝也没找到喵');

  // 2. 多词短语大小写无关 + Unicode 省略号容错
  assert.equal(translateHostText('show more', 'neko-zh'), '展开更多喵');
  assert.equal(translateHostText('LOADING…', 'neko-zh'), '哈基米搬运中…');
  assert.equal(translateHostText('compacting context…', 'neko-zh'), '正在揉捏压缩记忆喵…');
  assert.equal(translateHostText('open in editor', 'neko-zh'), '去编辑器瞧瞧');

  // 3. 新增动态正则模板（工具条计数、步骤、配额倒计时、百分比）
  assert.equal(translateHostText('Searched 12 files', 'neko-zh'), '嗅探了 12 个文件喵');
  assert.equal(translateHostText('Used 4 tools', 'neko-zh'), '动用了 4 个小工具喵');
  assert.equal(translateHostText('Step 2 of 5', 'neko-zh'), '第 2/5 爪步');
  assert.equal(translateHostText('3 subagents', 'neko-zh'), '3 只蜂巢小猫');
  assert.equal(translateHostText('82% remaining', 'neko-zh'), '还剩 82% 猫粮');
  assert.equal(translateHostText('Refreshes in 2 hours, 15 minutes', 'neko-zh'), '2 小时 15 分钟 后补满猫粮喵');
  assert.equal(translateHostText('Refreshes in 2 hours, 15 minutes', 'zh'), '将在 2 小时 15 分钟 后重置');

  // 4. 运行时注入片段包含全息数据板与模型选择器隔离保护 + 扩展 agent-response 交互条白名单
  const snippet = buildHostI18nRuntimeSnippet();
  assert.match(snippet, /#gemineko-telemetry-deck-panel/);
  assert.match(snippet, /#gemineko-telemetry-deck-trigger/);
  assert.match(snippet, /#gemineko-model-selector-pop/);
  assert.match(snippet, /\[data-testid="command-approval-card"\]/);
});

test('防止测试/沙盒实例劫持真实宿主 CDP 与死端口/Token 失配自动恢复回归（#34）', async () => {
  // 1. 服务端 CDP 隔离护栏：测试上下文或沙盒 runtimeEndpointPath 默认禁用 CDP，显式参数优先
  assert.equal(shouldEnableCdpInjector({ enableCdp: false }, {}), false);
  assert.equal(shouldEnableCdpInjector({ enableCdp: true }, { NODE_TEST_CONTEXT: 'child-v8' }), true);
  assert.equal(shouldEnableCdpInjector({}, { NODE_TEST_CONTEXT: 'child-v8' }), false);
  assert.equal(
    shouldEnableCdpInjector({ runtimeEndpointPath: path.join(os.tmpdir(), 'sandbox-ep.json') }, {}),
    false,
  );
  assert.equal(shouldEnableCdpInjector({}, {}), true);

  // 实际在测试中省略 enableCdp 启动沙盒 Sidecar，应自动禁用 cdpInjector 不触碰真实窗口
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gemineko-cdp-guard-'));
  const sandboxSrv = await createHiveSidecarServer({
    port: 0,
    themeConfigPath: path.join(tmpDir, 'theme-config.json'),
    runtimeEndpointPath: path.join(tmpDir, 'runtime-endpoint.json'),
    autoHealNativePatch: false,
  });
  try {
    assert.equal(sandboxSrv.cdpInjector, null);
  } finally {
    await sandboxSrv.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  // 2. Token 不可逆短指纹与死端口/Token 失配接管状态机
  const fpA = computeHostTokenFingerprint('token-alpha-secret');
  const fpB = computeHostTokenFingerprint('token-beta-secret');
  assert.equal(fpA.length, 12);
  assert.notEqual(fpA, fpB);
  assert.equal(computeHostTokenFingerprint(''), '');

  const self = { origin: 'http://127.0.0.1:28016', tokenFp: fpA };
  assert.deepEqual(
    evaluateHostOverlayTakeover(null, self),
    { shouldInject: false, reason: 'probe-unavailable' },
  );
  assert.deepEqual(
    evaluateHostOverlayTakeover({ overlayActive: false, startupPlaying: true }, self),
    { shouldInject: false, reason: 'startup-playing' },
  );
  assert.deepEqual(
    evaluateHostOverlayTakeover({ overlayActive: false, startupPlaying: false }, self),
    { shouldInject: true, reason: 'overlay-missing' },
  );
  assert.deepEqual(
    evaluateHostOverlayTakeover(
      { overlayActive: true, hostServer: 'http://127.0.0.1:28016', tokenFp: fpA, connFails: 0 },
      self,
    ),
    { shouldInject: false, reason: 'same-server' },
  );
  assert.deepEqual(
    evaluateHostOverlayTakeover(
      { overlayActive: true, hostServer: 'http://127.0.0.1:28016', tokenFp: fpB, connFails: 0 },
      self,
    ),
    { shouldInject: true, reason: 'token-mismatch' },
  );
  assert.deepEqual(
    evaluateHostOverlayTakeover(
      { overlayActive: true, hostServer: 'http://127.0.0.1:45186', tokenFp: fpB, connFails: 1 },
      self,
      { endpointOrigin: 'http://127.0.0.1:28016', peerAlive: false },
    ),
    { shouldInject: true, reason: 'dead-server-takeover' },
  );
  // 双活实例：当前窗口连着另一个活端口且名片也是对方，绝不互抢
  assert.deepEqual(
    evaluateHostOverlayTakeover(
      { overlayActive: true, hostServer: 'http://127.0.0.1:46778', tokenFp: fpB, connFails: 0 },
      self,
      { endpointOrigin: 'http://127.0.0.1:46778', peerAlive: true },
    ),
    { shouldInject: false, reason: 'peer-alive' },
  );
  // 死端口但名片指向第三方：前几次先让权，连续失联 >=3 次则兜底接管
  assert.deepEqual(
    evaluateHostOverlayTakeover(
      { overlayActive: true, hostServer: 'http://127.0.0.1:45186', tokenFp: fpB, connFails: 1 },
      self,
      { endpointOrigin: 'http://127.0.0.1:46778', peerAlive: false },
    ),
    { shouldInject: false, reason: 'defer-to-endpoint-owner' },
  );
  assert.deepEqual(
    evaluateHostOverlayTakeover(
      { overlayActive: true, hostServer: 'http://127.0.0.1:45186', tokenFp: fpB, connFails: 3 },
      self,
      { endpointOrigin: 'http://127.0.0.1:46778', peerAlive: false },
    ),
    { shouldInject: true, reason: 'dead-server-fallback' },
  );

  // 3. CdpHostInjector.verifyAndReinject() 实测死端口自动重注与双活不互抢
  const epDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gemineko-cdp-ep-'));
  const epFile = path.join(epDir, 'runtime-endpoint.json');
  fs.writeFileSync(epFile, JSON.stringify({ origin: 'http://127.0.0.1:28016', port: 28016, token: 'token-alpha-secret' }));
  try {
    const injectedScripts = [];
    const injector = new CdpHostInjector({
      serverBaseUrl: 'http://127.0.0.1:28016',
      sideToken: 'token-alpha-secret',
      runtimeEndpointPath: epFile,
      probeOriginAlive: async (origin) => origin === 'http://127.0.0.1:46778',
    });
    injector.ws = { readyState: 1 };
    let mockProbe = {
      overlayActive: true,
      startupPlaying: false,
      hostServer: 'http://127.0.0.1:45186',
      tokenFp: fpB,
      connFails: 4,
    };
    injector.evaluateOnTarget = async (expr, waitResult) => {
      if (waitResult) return mockProbe;
      injectedScripts.push(expr);
      return true;
    };

    const rDead = await injector.verifyAndReinject();
    assert.deepEqual(rDead, { reinjected: true, reason: 'dead-server-takeover' });
    assert.equal(injectedScripts.length, 1);
    assert.match(injectedScripts[0], /__GEMINEKO_HOST_TOKEN_FP__/);
    assert.match(injectedScripts[0], /__GEMINEKO_HOST_CONN_FAILS__/);

    // 切到正常同源同 Token 状态后不再重复注入
    mockProbe = {
      overlayActive: true,
      startupPlaying: false,
      hostServer: 'http://127.0.0.1:28016',
      tokenFp: fpA,
      connFails: 0,
    };
    const rSame = await injector.verifyAndReinject();
    assert.deepEqual(rSame, { reinjected: false, reason: 'same-server' });
    assert.equal(injectedScripts.length, 1);

    // 同端口重启换 Token：立刻重注
    mockProbe = {
      overlayActive: true,
      startupPlaying: false,
      hostServer: 'http://127.0.0.1:28016',
      tokenFp: fpB,
      connFails: 0,
    };
    const rTok = await injector.verifyAndReinject();
    assert.deepEqual(rTok, { reinjected: true, reason: 'token-mismatch' });
    assert.equal(injectedScripts.length, 2);
  } finally {
    fs.rmSync(epDir, { recursive: true, force: true });
  }

  // 4. host-asar 引导块语法合法性 + Token 校验与低频健康巡检存在
  const loaderBlock = buildMainHostLoaderBlock();
  assert.doesNotThrow(() => new Function(loaderBlock));
  assert.match(loaderBlock, /__GEMINEKO_HOST_TOKEN_FP__/);
  assert.match(loaderBlock, /__GEMINEKO_HOST_CONN_FAILS__/);
  assert.match(loaderBlock, /token-mismatch/);
  assert.match(loaderBlock, /stale-server/);
});

test('冷启动秒级覆盖回归：host-asar PID 判活/离线主题快照、bootstrap 缓存与 CDP 快速指数退避', async () => {
  // 1. 主进程引导脚本包含 PID 零耗时判活、旧请求中断抢占与离线主题快照预覆盖，且语法通过 vm.Script 校验
  const loaderBlock = buildMainHostLoaderBlock();
  assert.doesNotThrow(() => new vm.Script(loaderBlock));
  assert.match(loaderBlock, /isPidAlive/);
  assert.match(loaderBlock, /process\.kill\(pid,\s*0\)/);
  assert.match(loaderBlock, /cold-theme-cache\.json/);
  assert.match(loaderBlock, /gemineko-cold-theme-preview/);
  assert.match(loaderBlock, /inFlightAbort/);

  // 2. Sidecar 启动自动落盘 cold-theme-cache.json，且 /api/host-bootstrap.js 命中内存缓存并在主题切换后失效更新
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gk-cold-boot-'));
  const endpointPath = path.join(tmpDir, 'runtime-endpoint.json');
  const themeConfigPath = path.join(tmpDir, 'theme-config.json');
  const srv = await createHiveSidecarServer({
    port: 0,
    enableCdp: false,
    autoHealNativePatch: false,
    disableNetwork: true,
    runtimeEndpointPath: endpointPath,
    themeConfigPath,
    themePacksDir: path.join(tmpDir, 'packs'),
    widgetPacksDir: path.join(tmpDir, 'widgets'),
    sideToken: 'cold-boot-test-token',
  });
  try {
    const coldThemePath = path.join(tmpDir, 'cold-theme-cache.json');
    assert.equal(fs.existsSync(coldThemePath), true, 'Sidecar 应同步落盘 cold-theme-cache.json');
    const cachedAuto = JSON.parse(fs.readFileSync(coldThemePath, 'utf8'));
    assert.equal(cachedAuto.enabled, true);
    assert.match(cachedAuto.earlyCss, /--background:/);
    assert.match(cachedAuto.css, /--sidebar/);

    const r1 = await srv.inject({
      method: 'GET',
      url: '/api/host-bootstrap.js?token=cold-boot-test-token',
    });
    const r2 = await srv.inject({
      method: 'GET',
      url: '/api/host-bootstrap.js?token=cold-boot-test-token',
    });
    assert.equal(r1.statusCode, 200);
    assert.equal(r2.statusCode, 200);
    assert.equal(r1.text, r2.text);
    assert.ok(Number(r1.headers['content-length']) > 10000);

    // 切换为深色 starry-nest，应同步刷新 cold-theme-cache.json 并使 bootstrap 缓存失效
    const upd = await srv.inject({
      method: 'POST',
      url: '/api/theme/config',
      headers: { 'x-sidecar-token': 'cold-boot-test-token', 'content-type': 'application/json' },
      body: JSON.stringify({ preset: 'starry-nest' }),
    });
    assert.equal(upd.statusCode, 200);
    const cachedDark = JSON.parse(fs.readFileSync(coldThemePath, 'utf8'));
    assert.equal(cachedDark.enabled, true);
    assert.equal(cachedDark.preset, 'starry-nest');
    assert.equal(cachedDark.htmlAttrs['data-gk-theme'], 'starry-nest');
    assert.equal(cachedDark.htmlAttrs['data-gk-scheme'], 'dark');
    assert.match(cachedDark.bgColor, /^#[0-9a-f]{6}$/i);

    const r3 = await srv.inject({
      method: 'GET',
      url: '/api/host-bootstrap.js?token=cold-boot-test-token',
    });
    assert.equal(r3.statusCode, 200);
    assert.notEqual(r3.text, r1.text, '主题配置变更后 /api/host-bootstrap.js 缓存必须自动失效');

    // 关闭主题时 cold-theme-cache.json 应标记 enabled: false，避免冷启误闪主题
    await srv.inject({
      method: 'POST',
      url: '/api/theme/config',
      headers: { 'x-sidecar-token': 'cold-boot-test-token', 'content-type': 'application/json' },
      body: JSON.stringify({ enabled: false }),
    });
    const cachedOff = JSON.parse(fs.readFileSync(coldThemePath, 'utf8'));
    assert.equal(cachedOff.enabled, false);
  } finally {
    await srv.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  // 3. CDP 兜底通道使用快速指数退避，且主题运行时接管与卸载均清理冷启预览 style 标签
  const injectorSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/cdp/host-injector.mjs'), 'utf8');
  assert.match(injectorSrc, /scheduleAttachRetry\s*\(\)/);
  assert.match(injectorSrc, /\[400,\s*700,\s*1000,\s*1500/);
  const domSyncSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/cdp/theme/theme-dom-sync.mjs'), 'utf8');
  assert.match(domSyncSrc, /gemineko-cold-theme-preview/);
});

test('成就系统全面下线 × 开放换装/壁纸/配色控件联动 × 自定义本地目录与贴图替换安全闭环', async () => {
  // 1. 成就目录已转为零门槛开放目录，并保留兼容导出
  assert.equal(ACHIEVEMENT_SYSTEM_RETIRED, true);
  assert.equal(ACHIEVEMENT_SKINS, CHARACTER_SKINS);
  assert.equal(ACHIEVEMENT_PRESETS, EXTENDED_PRESETS);
  assert.equal(ACHIEVEMENT_WALLPAPERS, OPEN_WALLPAPERS);
  assert.equal(SECRET_VOICE_LINES.length, 5);
  for (const skin of Object.values(CHARACTER_SKINS)) {
    assert.equal(skin.unlocked, true);
    assert.equal(skin.unlockAchievementId, '');
  }
  for (const preset of Object.values(EXTENDED_PRESETS)) {
    assert.equal(preset.unlocked, true);
    assert.equal(preset.unlockAchievementId, '');
  }
  for (const wp of Object.values(OPEN_WALLPAPERS)) {
    assert.equal(wp.unlocked, true);
    assert.equal(wp.unlockAchievementId, '');
  }

  // 2. 前端工坊与运行时已彻底移除成就殿堂 UI、Tab 与锁定门槛，保留 5 角色隐藏台词与大合唱试听
  const workshopSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/theme/theme-workshop.js'), 'utf8');
  assert.doesNotMatch(workshopSrc, /data-ws-tab="achievements"/);
  assert.doesNotMatch(workshopSrc, /function renderAchievementsTabHtml/);
  assert.doesNotMatch(workshopSrc, /gn-ws-preset-btn\s+is-locked/);
  assert.match(workshopSrc, /official-skin-custom/);
  assert.match(workshopSrc, /official-wp-custom/);
  assert.match(workshopSrc, /secret-line-1/);
  assert.match(workshopSrc, /ach-all-chorus/);

  const cssSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/theme/gemineko-theme.css'), 'utf8');
  assert.doesNotMatch(cssSrc, /\.gn-ws-preset-btn\.is-locked/);

  // 3. widgetSlots <-> legacy config (voice.activeSkin / wallpaper.mode / preset) 双向联动
  const bySlot = sanitizeHostThemeConfig({
    widgetSlots: {
      'character-skin': 'official-skin-crown',
      'stage-wallpaper': 'official-wp-night-nest',
      'theme-atmosphere': 'official-at-cyber-cyan',
    },
  });
  assert.equal(bySlot.voice.activeSkin, 'crown');
  assert.equal(bySlot.wallpaper.mode, 'builtin-night-nest');
  assert.equal(bySlot.preset, 'cyber-cyan');

  const byLegacy = sanitizeHostThemeConfig({
    preset: 'berry-milk',
    voice: { activeSkin: 'pajama' },
    wallpaper: { mode: 'builtin-rose-gold' },
  });
  assert.equal(byLegacy.widgetSlots['character-skin'], 'official-skin-pajama');
  assert.equal(byLegacy.widgetSlots['stage-wallpaper'], 'official-wp-rose-gold');
  assert.equal(byLegacy.widgetSlots['theme-atmosphere'], 'official-at-berry-milk');

  // 4. GWIDGET1 安全参数校验：放行安全 HTTPS mediaUrl，剥离本地磁盘路径与 http:// 非加密地址
  const cleanWp = sanitizeWidgetPack({
    schemaVersion: 1,
    kind: 'widget-pack',
    id: 'community-https-wallpaper',
    slot: 'stage-wallpaper',
    name: '社区星云壁纸',
    renderer: 'custom-media',
    options: {
      mediaUrl: 'https://cdn.example.com/nebula.webp',
      customSkinDir: 'C:\\evil\\dir',
      filePath: 'C:\\evil\\wp.png',
    },
  });
  assert.equal(cleanWp.ok, true);
  assert.equal(cleanWp.pack.options.mediaUrl, 'https://cdn.example.com/nebula.webp');
  assert.equal(cleanWp.pack.options.customSkinDir, undefined);
  assert.equal(cleanWp.pack.options.filePath, undefined);

  const badUrlWp = sanitizeWidgetPack({
    schemaVersion: 1,
    kind: 'widget-pack',
    id: 'bad-http-wallpaper',
    slot: 'stage-wallpaper',
    name: '非 HTTPS 壁纸',
    renderer: 'custom-media',
    options: { mediaUrl: 'http://insecure.example.com/a.png' },
  });
  assert.equal(badUrlWp.ok, true);
  assert.equal(badUrlWp.pack.options?.mediaUrl, undefined);

  // 5. 本地自定义立绘目录与单张图片安全路径校验 + Sidecar 实机替换、直出与恢复默认闭环
  assert.equal(validateSkinDirPath('\\\\server\\share\\skins').ok, false);
  assert.equal(validateSkinDirPath('C:\\Users\\Administrator\\.ssh\\keys').ok, false);
  assert.equal(validateSkinImagePath('relative/cat.png').ok, false);

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gk-open-skins-'));
  const customSkinDir = path.join(tmp, 'my-custom-skin');
  const singleSkinFile = path.join(tmp, 'single-hero.webp');
  const skinsCacheDir = path.join(tmp, 'skins-cache');
  fs.mkdirSync(customSkinDir, { recursive: true });
  const png1x1 = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
    'base64',
  );
  fs.writeFileSync(path.join(customSkinDir, 'neon-thinking.png'), png1x1);
  fs.writeFileSync(singleSkinFile, Buffer.from('FAKE-WEBP-SKIN'));

  assert.equal(validateSkinDirPath(customSkinDir).ok, true);
  assert.equal(validateSkinImagePath(singleSkinFile).ok, true);

  const srv = await createHiveSidecarServer({
    port: 0,
    disableNetwork: true,
    enableCdp: false,
    autoHealNativePatch: false,
    sideToken: 'test-open-skin-tok',
    bundlePath: path.join(REPO_ROOT, 'dist', 'gemineko-hive.js'),
    spritesSourceDir: path.join(REPO_ROOT, 'assets', 'sprites'),
    logoPngPath: path.join(REPO_ROOT, 'assets', 'logo.png'),
    skinsDir: skinsCacheDir,
    themeConfigPath: path.join(tmp, 'theme.json'),
    runtimeEndpointPath: path.join(tmp, 'runtime-endpoint.json'),
    themePacksDir: path.join(tmp, 'themes'),
    widgetPacksDir: path.join(tmp, 'widgets'),
    githubCachePath: path.join(tmp, 'gh.json'),
    fetchImpl: async () => ({
      ok: true,
      status: 200,
      arrayBuffer: async () => Buffer.alloc(64, 3).buffer,
    }),
    extractZipFn: async (_zip, dest) => {
      fs.mkdirSync(dest, { recursive: true });
      fs.writeFileSync(path.join(dest, 'neon-thinking.png'), png1x1);
    },
  });

  try {
    const authHeaders = { 'Content-Type': 'application/json', 'X-Sidecar-Token': 'test-open-skin-tok' };

    // 5a. 绑定自定义立绘目录并从 /gemineko-sprites 读取自定义文件
    const pickDirRes = await srv.inject({
      method: 'POST',
      url: '/api/skins/pick',
      headers: authHeaders,
      body: JSON.stringify({ mode: 'dir', dirPath: customSkinDir }),
    });
    assert.equal(pickDirRes.statusCode, 200);
    assert.equal(pickDirRes.json().ok, true);
    assert.equal(pickDirRes.json().config.voice.activeSkin, 'custom');
    assert.equal(pickDirRes.json().config.widgetSlots['character-skin'], 'official-skin-custom');

    const customDirSprite = await srv.inject({ url: '/gemineko-sprites/neon-thinking.png?skin=custom' });
    assert.equal(customDirSprite.statusCode, 200);
    assert.equal(customDirSprite.headers['x-gemineko-sprite-skin'], 'custom');
    assert.equal(customDirSprite.headers['content-type'], 'image/png');

    // 5b. 绑定单张 WebP 贴图作为全员兜底替换，支持非 PNG 原格式输出
    const pickFileRes = await srv.inject({
      method: 'POST',
      url: '/api/skins/pick',
      headers: authHeaders,
      body: JSON.stringify({ mode: 'file', filePath: singleSkinFile }),
    });
    assert.equal(pickFileRes.statusCode, 200);
    assert.equal(pickFileRes.json().ok, true);
    const customFileSprite = await srv.inject({ url: '/gemineko-sprites/claude-reading.png?skin=custom' });
    assert.equal(customFileSprite.statusCode, 200);
    assert.equal(customFileSprite.headers['content-type'], 'image/webp');
    assert.equal(customFileSprite.text, 'FAKE-WEBP-SKIN');

    // 5c. 恢复默认立绘
    const resetRes = await srv.inject({
      method: 'POST',
      url: '/api/skins/pick',
      headers: authHeaders,
      body: JSON.stringify({ reset: true }),
    });
    assert.equal(resetRes.statusCode, 200);
    assert.equal(resetRes.json().config.voice.activeSkin, 'default');
    assert.equal(resetRes.json().config.voice.customSkinDir, '');
    assert.equal(resetRes.json().config.voice.customSkinFilePath, '');
    assert.equal(resetRes.json().config.widgetSlots['character-skin'], 'official-skin-default');

    // 5d. 无成就门槛直接下载并一键穿戴 crown 皮肤
    const dlActivateRes = await srv.inject({
      method: 'POST',
      url: '/api/skins/download',
      headers: authHeaders,
      body: JSON.stringify({ skinId: 'crown', activate: true }),
    });
    assert.equal(dlActivateRes.statusCode, 200);
    assert.equal(dlActivateRes.json().ok, true);
    assert.equal(dlActivateRes.json().config.voice.activeSkin, 'crown');
    assert.equal(dlActivateRes.json().config.widgetSlots['character-skin'], 'official-skin-crown');
  } finally {
    await srv.close();
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('控件商店渲染器映射严格防漂移、Sidecar 断连自愈与侧栏单一导航去重', async () => {
  const workshopSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/theme/theme-workshop.js'), 'utf8');
  const cssSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/theme/gemineko-theme.css'), 'utf8');
  const runtimeSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/theme/gemineko-runtime.js'), 'utf8');
  const registry = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'widgets/registry.json'), 'utf8'));

  // 1. 提取 OFFICIAL_EXPECTED_RENDERERS 并逐一核对 widgets/registry.json 中全部官方控件包（杜绝误判 wasDowngraded 导致 Sidecar 误重启断连）
  const mapBlockMatch = workshopSrc.match(/const OFFICIAL_EXPECTED_RENDERERS = \{([\s\S]*?)\n  \};/);
  assert.ok(mapBlockMatch, 'theme-workshop.js 应定义 OFFICIAL_EXPECTED_RENDERERS');
  const expectedMap = {};
  for (const m of mapBlockMatch[1].matchAll(/'([^']+)'\s*:\s*'([^']+)'/g)) {
    expectedMap[m[1]] = m[2];
  }
  const officialWidgets = (registry.widgets || []).filter((w) => w && (w.official || w.builtin));
  assert.ok(officialWidgets.length >= 50, '官方内置控件包数量应覆盖全部 17 槽位');
  for (const w of officialWidgets) {
    assert.equal(
      expectedMap[w.id],
      w.renderer,
      `OFFICIAL_EXPECTED_RENDERERS["${w.id}"] 必须与 widgets/registry.json 的 renderer "${w.renderer}" 严格一致`,
    );
  }

  // 2. 侧边栏外层已有 .gn-primary-nav 主导航时，工坊内不再重复渲染第二套 .gn-ws-tabs，且启用紧凑单行头部
  assert.match(workshopSrc, /const hasOuterPrimaryNav = !isEmbedWorkshop && Boolean\(typeof window !== 'undefined' && window\.__GEMINEKO_SIDECAR_MODE__\)/);
  assert.match(workshopSrc, /const wsTabsHtml = hasOuterPrimaryNav\s*\?\s*''/);
  assert.match(workshopSrc, /class="gn-ws-head \$\{hasOuterPrimaryNav \? 'is-compact' : ''\}"/);
  assert.match(cssSrc, /\.gn-ws-head\.is-compact/);

  // 3. 统一 Swarm 桥接重试循环须主动复查 /api/gemineko-endpoint，避免 Sidecar 短暂重启换端口后无法自愈
  assert.match(runtimeSrc, /const probeEndpointOnce = async \(\) => \{[\s\S]*\/api\/gemineko-endpoint[\s\S]*for \(let i = 0; i < 8; i\+\+\)[\s\S]*await probeEndpointOnce\(\)/);

  // 4. 真实 Sidecar 激活新开放三槽位（配色氛围/背景壁纸/立绘皮肤）时返回真实 renderer 且不触发 backendStale
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gemineko-renderer-guard-'));
  const srv = await createHiveSidecarServer({
    host: '127.0.0.1',
    port: 0,
    sideToken: 'test-renderer-guard-tok',
    autoWatchHost: false,
    disableCdpAutoStart: true,
    disableAutoVoiceDownload: true,
    disableAutoUpdateCheck: true,
    disableNativeAsarMonitor: true,
    themeConfigPath: path.join(tmp, 'theme-config.json'),
    runtimeEndpointPath: path.join(tmp, 'runtime-endpoint.json'),
    themePacksDir: path.join(tmp, 'themes'),
    widgetPacksDir: path.join(tmp, 'widgets'),
    githubCachePath: path.join(tmp, 'gh.json'),
  });
  try {
    const authHeaders = { 'Content-Type': 'application/json', 'X-Sidecar-Token': 'test-renderer-guard-tok' };
    const cases = [
      ['theme-atmosphere', 'official-at-neon-cream'],
      ['theme-atmosphere', 'official-at-star-twilight'],
      ['stage-wallpaper', 'official-wp-starry'],
      ['stage-wallpaper', 'official-wp-custom'],
      ['character-skin', 'official-skin-crown'],
      ['character-skin', 'official-skin-custom'],
    ];
    for (const [slot, packId] of cases) {
      const res = await srv.inject({
        method: 'POST',
        url: '/api/widgets/activate',
        headers: authHeaders,
        body: JSON.stringify({ slot, packId }),
      });
      assert.equal(res.statusCode, 200, `${slot}/${packId} 激活应返回 200`);
      const body = res.json();
      assert.equal(body.ok, true);
      assert.equal(body.backendStale, false);
      assert.equal(
        body.config?.activeWidgetPacks?.[slot]?.renderer,
        expectedMap[packId],
        `${slot}/${packId} 返回的 activeWidgetPacks.renderer 必须与前端期望值完全一致`,
      );
    }
  } finally {
    await srv.close();
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('全息速率 /m /s 防遮挡、调色板悬停自动弹出、商店直达原生基米窝与 Sidecar 滚轮修复回归', () => {
  const holoRenderSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/cdp/telemetry-holo/holo-renderers.mjs'), 'utf8');
  const holoCssSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/cdp/telemetry-holo/holo-optics-css.mjs'), 'utf8');
  assert.match(holoRenderSrc, /<div class="gk-holo-kicker"[^>]*>[\s\S]*?gk-holo-vel-unit-tabs[\s\S]*?<\/div>\s*<div class="gk-holo-vel-meta-row/);
  assert.match(holoCssSrc, /\.gk-holo-vel-unit-tabs\s*\{[\s\S]*?z-index:\s*16;[\s\S]*?pointer-events:\s*auto;[\s\S]*?transform:\s*translateZ\(14px\)/);

  const injectorSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/cdp/host-injector.mjs'), 'utf8');
  const lifeSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/cdp/theme/theme-lifecycle-entry.mjs'), 'utf8');
  const interSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/cdp/theme/theme-bridge-interactions.mjs'), 'utf8');
  assert.match(injectorSrc, /themeBtn\?\.addEventListener\('mouseenter'[\s\S]*?openMiniBar/);
  assert.match(injectorSrc, /themeBtn\?\.addEventListener\('mouseleave'[\s\S]*?scheduleCloseMiniBar/);
  assert.match(lifeSrc, /function openMiniBar\(/);
  assert.match(lifeSrc, /function scheduleCloseMiniBar\(/);
  assert.match(interSrc, /bar\.addEventListener\('mouseenter'[\s\S]*?cancelCloseMiniBar/);
  assert.match(interSrc, /哈基米蜂巢/);
  assert.doesNotMatch(interSrc.slice(interSrc.indexOf('async function openNativeSidecarWorkshop')), /openHomeRightWorkshop\s*\(/);

  const cssSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/theme/gemineko-theme.css'), 'utf8');
  const wsSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/theme/theme-workshop.js'), 'utf8');
  assert.match(cssSrc, /\.gn-workshop-drawer\s*\{[\s\S]*?max-height:\s*none;[\s\S]*?overflow-y:\s*visible;[\s\S]*?overscroll-behavior:\s*auto;/);
  assert.match(cssSrc, /html\s*\{[\s\S]*?overflow-y:\s*auto;\s*overflow-x:\s*hidden;/);
  assert.match(cssSrc, /body\s*\{[\s\S]*?overflow-y:\s*visible;\s*overflow-x:\s*hidden;/);
  assert.match(wsSrc, /window\.scrollY/);
});

test('Issue #54 回归：左侧边栏「猫窝插件」正下方常驻《基米窝》一级直达入口（独立挂载、防递归自点与降级合规）', () => {
  const hostRuntimeSrc = buildCdpOverlayScript('http://127.0.0.1:39999', 'test-token');
  // 编译语法校验（确保模板字符串转义零异常）
  assert.doesNotThrow(() => new Function(hostRuntimeSrc));
  assert.match(hostRuntimeSrc, /syncSidebarHiveEntry/);

  const interSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/cdp/theme/theme-bridge-interactions.mjs'), 'utf8');
  const cssBaseSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/cdp/theme/theme-css-base.mjs'), 'utf8');
  const domSyncSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/cdp/theme/theme-dom-sync.mjs'), 'utf8');

  // 1. 挂载在 [data-testid="sidebar-navigation-items"] 正下方（afterend），绝不插入 React 列表子节点中间
  assert.match(interSrc, /function syncSidebarHiveEntry\(/);
  assert.match(interSrc, /querySelectorAll\('\[data-testid="sidebar-navigation-items"\]'\)/);
  assert.match(interSrc, /navBox\.insertAdjacentElement\('afterend',\s*wrap\)/);
  assert.match(interSrc, /openNativeSidecarWorkshop\('store'\)/);

  // 2. findNativeGeminekoTabButton 与 findGeminekoMenuEntry 严格排除自身入口，杜绝点击后递归匹配自己
  const tabFnSrc = interSrc.slice(
    interSrc.indexOf('function findNativeGeminekoTabButton'),
    interSrc.indexOf('function findPluginsMenuTrigger'),
  );
  const menuFnSrc = interSrc.slice(
    interSrc.indexOf('function findGeminekoMenuEntry'),
    interSrc.indexOf('function clearUnifiedHiveMenuEntries'),
  );
  assert.match(tabFnSrc, /data-gk-sidebar-hive-entry/);
  assert.match(menuFnSrc, /data-gk-sidebar-hive-entry/);

  // 3. 停用主题或卸载时彻底清理，且纳入 sbNavBtns 共享侧边栏导航皮肤
  assert.match(interSrc, /\[data-gk-unified-entry="1"\],\s*\[data-gk-sidebar-hive-wrap="1"\]/);
  assert.match(domSyncSrc, /\[data-gk-sidebar-hive-entry="1"\]/);

  // 4. CSS 样式与 prefers-reduced-motion 降级合规（严禁 transition: all）
  assert.match(cssBaseSrc, /\.gk-sidebar-hive-entry-wrap\s*\{/);
  assert.match(cssBaseSrc, /\.gk-sidebar-hive-entry\s*\{/);
  assert.doesNotMatch(cssBaseSrc.slice(cssBaseSrc.indexOf('.gk-sidebar-hive-entry-wrap')), /transition\s*:\s*all/i);
  assert.match(cssBaseSrc.slice(cssBaseSrc.indexOf('.gk-sidebar-hive-entry-wrap')), /@media\s*\(prefers-reduced-motion:\s*reduce\)/);
});

test('Issue #50 属性与托盘重开重连：pickPrimaryPageTarget 绝不误绑 data/hidden 页且心跳自动切绑新主窗口', async () => {
  // 1. 确定性 PRNG 属性测试（160 组对抗样本）：无论隐藏页排序多靠前，绝不误选 data:text/html / about:blank / devtools / Sidecar 页
  let seed = 0x50cafe12;
  const nextInt = (max) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed % max;
  };
  const hiddenTemplates = [
    { type: 'page', title: '', url: 'data:text/html,<html></html>' },
    { type: 'page', title: 'Blank', url: 'about:blank' },
    { type: 'page', title: 'DevTools', url: 'devtools://devtools/bundled/inspector.html' },
    { type: 'page', title: 'Ext', url: 'chrome-extension://abc/bg.html' },
    { type: 'page', title: 'Sidecar', url: 'http://127.0.0.1:28016/sidecar.html' },
    { type: 'service_worker', title: 'SW', url: 'http://127.0.0.1:19222/c/fake' },
  ];
  const primaryTemplates = [
    { type: 'page', title: 'Antigravity', url: 'http://127.0.0.1:41234/c/session-1' },
    { type: 'page', title: 'Antigravity Workbench', url: 'vscode-file://vscode-app/workbench.html' },
    { type: 'page', title: 'Workspace', url: 'http://127.0.0.1:45120/index.html' },
  ];

  for (let round = 0; round < 160; round++) {
    const targets = [];
    const hiddenCount = 1 + nextInt(4);
    for (let i = 0; i < hiddenCount; i++) {
      const tpl = hiddenTemplates[nextInt(hiddenTemplates.length)];
      targets.push({
        ...tpl,
        webSocketDebuggerUrl: `ws://127.0.0.1:9222/devtools/page/H${round}_${i}`,
      });
    }
    const includePrimary = (round % 3) !== 0;
    if (includePrimary) {
      const pTpl = primaryTemplates[nextInt(primaryTemplates.length)];
      const pTarget = {
        ...pTpl,
        webSocketDebuggerUrl: `ws://127.0.0.1:9222/devtools/page/MAIN_${round}`,
      };
      const insertAt = nextInt(targets.length + 1);
      targets.splice(insertAt, 0, pTarget);
    }

    const picked = pickPrimaryPageTarget(targets, {
      excludeOrigins: ['http://127.0.0.1:28016'],
    });
    if (!includePrimary) {
      assert.equal(picked, null, `seed=${seed} round=${round}: 仅隐藏页时必须返回 null`);
    } else {
      assert.ok(picked, `seed=${seed} round=${round}: 存在主窗口时必须命中`);
      assert.match(picked.webSocketDebuggerUrl, new RegExp(`/MAIN_${round}$`), `seed=${seed} round=${round}: 不得误选隐藏页`);
    }
  }

  // 2. 状态机与心跳验证：主窗口已连接 -> 托盘关闭仅剩 data:text/html（进入等待重连） -> 托盘重开新主窗口（自动切绑并重注）
  let liveTargets = [
    { type: 'page', title: '', url: 'data:text/html,loading', webSocketDebuggerUrl: 'ws://127.0.0.1:19222/devtools/page/HIDDEN' },
    { type: 'page', title: 'Antigravity', url: 'http://127.0.0.1:31000/c/conv-old', webSocketDebuggerUrl: 'ws://127.0.0.1:19222/devtools/page/OLD' },
  ];
  const attachedUrls = [];
  const injector = new CdpHostInjector({
    debugPort: 19222,
    serverBaseUrl: 'http://127.0.0.1:28016',
    sideToken: 'tok-50',
    fetchTargets: async () => liveTargets,
  });
  injector.ws = { readyState: 1, close() {} };
  injector.state = 'attached';
  injector.connectedUrl = 'ws://127.0.0.1:19222/devtools/page/OLD';
  injector.tryAttach = async () => {
    const picked = pickPrimaryPageTarget(liveTargets, { excludeOrigins: [injector.serverBaseUrl] });
    if (!picked) {
      injector.state = 'debug-port-disabled';
      injector.connectedUrl = '';
      return injector.getStatus();
    }
    injector.ws = { readyState: 1, close() {} };
    injector.state = 'attached';
    injector.connectedUrl = picked.webSocketDebuggerUrl;
    attachedUrls.push(picked.webSocketDebuggerUrl);
    return injector.getStatus();
  };

  // 2a. 托盘重开后旧主窗口已被新主窗口取代 -> 心跳立即发现并迁移至 NEW
  liveTargets = [
    { type: 'page', title: '', url: 'data:text/html,loading', webSocketDebuggerUrl: 'ws://127.0.0.1:19222/devtools/page/HIDDEN' },
    { type: 'page', title: 'Antigravity', url: 'http://127.0.0.1:31001/c/conv-new', webSocketDebuggerUrl: 'ws://127.0.0.1:19222/devtools/page/NEW' },
  ];
  const rSwitch = await injector.verifyAndReinject();
  assert.deepEqual(rSwitch, { reinjected: true, reason: 'reattached-primary-target' });
  assert.equal(injector.connectedUrl, 'ws://127.0.0.1:19222/devtools/page/NEW');
  assert.deepEqual(attachedUrls, ['ws://127.0.0.1:19222/devtools/page/NEW']);

  // 2b. 再次关窗到托盘（仅剩 data:text/html） -> 心跳立刻退出假 attached 态并安排退避重连
  liveTargets = [
    { type: 'page', title: '', url: 'data:text/html,loading', webSocketDebuggerUrl: 'ws://127.0.0.1:19222/devtools/page/HIDDEN' },
  ];
  const rHidden = await injector.verifyAndReinject();
  assert.deepEqual(rHidden, { reinjected: false, reason: 'primary-target-hidden' });
  assert.equal(injector.state, 'disconnected');
  assert.equal(injector.connectedUrl, '');
  injector.stop();
});






