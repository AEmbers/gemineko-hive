import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { buildGeminekoBundle } from '../scripts/build-bundle.mjs';
import { buildAgyDockPackage } from '../scripts/package-agy-dock.mjs';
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
  buildCdpOverlayScript,
  formatDockModelDisplay,
  formatDockToolDisplay,
  parseHostSelectedModel,
  resolveEffectiveDockActivity,
} from '../src/cdp/host-injector.mjs';
import {
  buildHostMemeRuntimeSnippet,
  extractMemeMatchesFromSegments,
  parseMemeCaptionFromText,
} from '../src/cdp/host-meme-runtime.mjs';
import { buildHostStartupRuntimeSnippet } from '../src/cdp/host-startup-runtime.mjs';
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
  isLateNightHour,
  matchKeywordRule,
} from '../src/cdp/host-voice-runtime.mjs';
import { ACHIEVEMENT_CATALOG, evaluateAchievements } from '../src/theme/achievement-catalog.mjs';
import { STARTUP_RELAY_VOICES, VOICE_KEYWORD_RULES, VOICE_LINES, getVoiceLineEntry } from '../src/theme/voice-catalog.mjs';
import { compareSemver, createGithubPulseService } from '../src/sidecar/github-pulse.mjs';
import { createHiveSidecarServer } from '../src/sidecar/server.mjs';
import { resolveMemeNickname } from '../src/theme/nicknames.js';
import {
  THEME_CONTROL_CATALOG,
  compileControlsToCss,
  sanitizeThemeControls,
} from '../src/theme/theme-controls.mjs';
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
  assert.ok(res.bytes > 20_000 && res.bytes < 420_000, `意外的主包字节数: ${res.bytes}`);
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

test('activity-tracker 正确识别 5 大模型、工具动作与编排/执行阶段', () => {
  assert.equal(classifyModelRole('gemini-4-neon-high'), 'neon');
  assert.equal(classifyModelRole('gemini-4-hydrogen-high'), 'hydrogen');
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
  assert.deepEqual(Object.keys(ROLE_PALETTES), ['neon', 'hydrogen', 'carbon', 'claude', 'gpt']);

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

  const samplePng = path.join(REPO_ROOT, 'assets', 'logo.png');
  const okCheck = validateWallpaperFilePath(samplePng);
  assert.equal(okCheck.ok, true);
  assert.equal(okCheck.mime, 'image/png');
  assert.equal(okCheck.isVideo, false);
  assert.equal(validateWatermarkImagePath(samplePng).ok, true);
  assert.equal(validateWatermarkImagePath('\\\\evil-server\\share\\wm.png').ok, false);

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
  });
  assert.equal(formatDockToolDisplay('mcp_agy-dart_fast_batch_search'), 'batch_search');
  assert.equal(formatDockToolDisplay('mcp_gemini-api_gemini-api-docs_gemini_search_docs'), 'search_docs');
  assert.ok(formatDockToolDisplay('extremely_long_tool_name_without_mcp_prefix').length <= 16);
  assert.equal(formatDockToolDisplay('edit_file'), 'edit_file');
  assert.deepEqual(
    sanitizeHostThemeConfig({ dock: { side: 'right', catSize: 200, badgeScale: 50, sidecarAvatarSize: 200 } }).dock,
    { side: 'right', catSize: 140, badgeScale: 85, sidecarAvatarSize: 112 },
  );
  assert.equal(sanitizeHostThemeConfig({ dock: { side: 'center' } }).dock.side, 'left');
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
    const store = createThemeConfigStore(cfgPath);
    assert.equal(store.get().preset, DEFAULT_HOST_THEME_CONFIG.preset);
    assert.equal(store.get().typography.sidecarFontSize, 14);
    assert.equal(store.get().typography.hostFontScale, 100);

    const updated = store.update({
      preset: 'starry-nest',
      focusMode: true,
      wallpaper: { mode: 'custom', filePath: samplePng, opacity: 0.99, blur: 99 },
      typography: { sidecarFontSize: 99, hostFontScale: 10 },
    });
    assert.equal(updated.preset, 'starry-nest');
    assert.equal(updated.focusMode, true);
    assert.equal(updated.wallpaper.mode, 'custom');
    assert.equal(updated.wallpaper.opacity, 0.65);
    assert.equal(updated.wallpaper.blur, 24);
    assert.equal(updated.typography.sidecarFontSize, 22);
    assert.equal(updated.typography.hostFontScale, 85);

    // 重新实例化验证持久化与非法枚举容错
    const store2 = createThemeConfigStore(cfgPath);
    assert.equal(store2.get().preset, 'starry-nest');
    const cleaned = sanitizeHostThemeConfig({
      preset: 'invalid-preset',
      accentMode: 'bad',
      typography: { sidecarFontSize: 2, hostFontScale: 300 },
    });
    assert.equal(cleaned.preset, 'auto');
    assert.equal(cleaned.accentMode, 'follow-role');
    assert.equal(cleaned.typography.sidecarFontSize, 11);
    assert.equal(cleaned.typography.hostFontScale, 135);

    const resetRes = store2.reset();
    assert.equal(resetRes.preset, 'auto');
    assert.equal(resetRes.focusMode, false);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('activity-tracker 报错信号与 Sidecar v0.5.0 主题/事件/Range壁纸/鉴权闭环', async () => {
  const sb = createFakeSwarmSandbox();
  const sampleWp = path.join(REPO_ROOT, 'assets', 'logo.png');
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
    });
    const getDockRes = await srv.inject({ url: '/api/theme/config' });
    assert.equal(getDockRes.statusCode, 200);
    assert.equal(getDockRes.headers['cache-control'], 'no-store');
    assert.deepEqual(getDockRes.json().config.dock, {
      side: 'right',
      catSize: 112,
      badgeScale: 130,
      sidecarAvatarSize: 72,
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
    assert.ok(bundleRes.bytes < 420_000, `主包体过大: ${bundleRes.bytes}`);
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
    assert.match(cdpScript, /data-dock-side/);
    assert.match(cdpScript, /data-dock-range/);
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
    for (const relSrc of ['src/cdp/host-injector.mjs', 'src/cdp/host-theme-runtime.mjs', 'src/cdp/host-meme-runtime.mjs']) {
      const srcTxt = fs.readFileSync(path.join(REPO_ROOT, relSrc), 'utf8');
      assert.match(srcTxt, /var\(--gk-host-font-scale,\s*1\)/, `${relSrc} 应接入 --gk-host-font-scale 动态缩放`);
    }
    const themeRuntimeTxt = fs.readFileSync(path.join(REPO_ROOT, 'src/cdp/host-theme-runtime.mjs'), 'utf8');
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

    // Bug #2 回归验证：无 Swarm 的对话回退历史 Swarm 时保留请求 conversationId
    const fallbackConv = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee';
    const fbSwarmRes = await srv.inject({ url: `/api/swarm?conversationId=${fallbackConv}` });
    assert.equal(fbSwarmRes.statusCode, 200);
    assert.equal(fbSwarmRes.json().conversationId, fallbackConv);
    assert.equal(fbSwarmRes.json().isFallbackSwarm, true);
    assert.equal(fbSwarmRes.json().swarm, sb.convId);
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
  assert.ok(bundleRes.bytes < 420_000, `主包体超出上限: ${bundleRes.bytes}`);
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
    const hostThemeSrc = fs.readFileSync(path.join(REPO_ROOT, 'src', 'cdp', 'host-theme-runtime.mjs'), 'utf8');
    assert.doesNotMatch(hostThemeSrc, /沉睡着哈基米|试着连续敲击/);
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
  new Function(`${startupSnippet}\nreturn initHostStartupEngine;`);

  // 2b. 首页常驻多层旋转占星法阵与 motionLevel=off 静态规则验证
  const themeSnippet = buildHostThemeRuntimeSnippet();
  assert.match(themeSnippet, /gk-he-constellation/);
  assert.match(themeSnippet, /gk-ac-outer/);
  assert.match(themeSnippet, /__GEMINEKO_CONSTELLATION_HANDOFF__/);
  assert.match(themeSnippet, /\[data-gk-motion="off"\][\s\S]*?\.gk-he-constellation/);
  assert.equal(Object.keys(STARTUP_RELAY_VOICES).length, 5);
  assert.equal(getVoiceLineEntry('gpt', 'startup-relay')?.existingFile, 'startup-relay/gpt.mp3');

  const cdpFull = buildCdpOverlayScript('http://127.0.0.1:19876', '', { sideToken: 'tk' });
  assert.match(cdpFull, /initHostStartupEngine/);
  assert.match(cdpFull, /data-act="replay-startup"/);
  const wsSrc = fs.readFileSync(path.join(process.cwd(), 'src', 'theme', 'theme-workshop.js'), 'utf8');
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

      for (const role of ['neon', 'hydrogen', 'carbon', 'claude', 'gpt']) {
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
  assert.ok(bundleBytes < 420_000, `dist/gemineko-hive.js 体积超限: ${bundleBytes}`);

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

    // 4. 未解锁奖励禁止穿戴 (403)
    const equipFail = await srv.inject({
      method: 'POST',
      url: '/api/achievements/equip',
      headers: { 'X-Sidecar-Token': 'test-v09-tok', 'Content-Type': 'application/json' },
      body: JSON.stringify({ activeSkin: 'crown' }),
    });
    assert.equal(equipFail.statusCode, 403);

    // 5. 成就事件计数持久化（不改变 12 公开彩蛋收集状态）
    const postEvt = (payload) => srv.inject({
      method: 'POST',
      url: '/api/achievements/event',
      headers: { 'X-Sidecar-Token': 'test-v09-tok', 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    const convRes = (await postEvt({ type: 'conversation', delta: 1, hour: 3 })).json();
    assert.ok(convRes.unlocked.includes('ach-conv-1'));
    assert.ok(convRes.unlocked.includes('ach-night-owl'));

    const intRes = (await postEvt({ type: 'intimacy', delta: 55 })).json();
    assert.ok(intRes.unlocked.includes('ach-intimacy-1'));
    assert.ok(intRes.unlocked.includes('ach-intimacy-2'));

    // 解锁后允许佩戴称号，且公开彩蛋计数依然独立为 0/12
    const equipOk = await srv.inject({
      method: 'POST',
      url: '/api/achievements/equip',
      headers: { 'X-Sidecar-Token': 'test-v09-tok', 'Content-Type': 'application/json' },
      body: JSON.stringify({ activeTitle: '星巢萌新' }),
    });
    assert.equal(equipOk.statusCode, 200);
    assert.equal(equipOk.json().config.voice.activeTitle, '星巢萌新');
    assert.equal(equipOk.json().config.easterEggs.unlocked.length, 0);
    assert.equal(PUBLIC_EASTER_EGG_IDS.size, 12);
    assert.equal(ACHIEVEMENT_CATALOG.length, 17);

    // 6. 验证全成就纯函数达成全部 16 项自动解锁 ach-platinum
    const fullAch = evaluateAchievements({
      conversations: 1000,
      streakDays: 30,
      seenRoles: ['neon', 'hydrogen', 'carbon', 'claude', 'gpt'],
      seenKeywords: ['hachimi', 'greeting', 'thanks', 'headpat', 'scold', 'love', 'cheer'],
      maxConsecutiveErrors: 10,
      intimacyTotal: 500,
      hasSwarm: true,
      hasAskQuestion: true,
      hasNightOwl: true,
    });
    assert.equal(fullAch.nextUnlocked.length, 17);
    assert.ok(fullAch.nextUnlocked.includes('ach-platinum'));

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
  assert.equal(sanitizeHostThemeConfig({ workbench: { pawOutline: true } }).workbench.pawOutline, true);

  // 2. 宿主运行时精准前景层叠保护、低视口响应式首页居中与 3 套轮次导航样式校验
  const runtimeSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/cdp/host-theme-runtime.mjs'), 'utf8');
  assert.match(runtimeSrc, /\[data-gk-fg="static"\]/);
  assert.match(runtimeSrc, /\[data-gk-fg="rel"\]/);
  assert.match(runtimeSrc, /function syncForegroundStacking\s*\(/);
  assert.doesNotMatch(runtimeSrc, /\[data-testid="conversation-view"\]\s*>\s*:not\(/);
  assert.doesNotMatch(runtimeSrc, /\.agy-home\s*>\s*:not\(/);
  assert.match(runtimeSrc, /@media\s*\(max-height:\s*820px\)/);
  assert.match(runtimeSrc, /function resolveHomeStageMountTarget\s*\(/);
  assert.match(runtimeSrc, /flexDirection/);
  assert.match(runtimeSrc, /data-gk-nav/);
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

  const hostRuntimeSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/cdp/host-theme-runtime.mjs'), 'utf8');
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
  assert.match(hostRuntimeSrc, /data-act="open-achievements"/);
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

  const entryMatch = generatedHostRuntime.match(/if \(\/\^(\(\?:Gemineko[^\n]+)\$\/i\.test\(txt\)\)/);
  assert.ok(entryMatch, '应能从生成运行时提取基米窝菜单项匹配正则');
  const entryRe = new RegExp(`^${entryMatch[1]}$`, 'i');
  assert.ok(entryRe.test('Gemineko Hive · 基米窝'));
  assert.ok(entryRe.test('基米窝'));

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
  assert.match(sidecarRuntimeSrc, /nav-achievements/);
  assert.match(sidecarRuntimeSrc, /蜂巢实况/);
  assert.match(sidecarRuntimeSrc, /主题商店/);
  assert.match(sidecarRuntimeSrc, /精细工坊/);
  assert.match(sidecarRuntimeSrc, /成就皮肤/);
  assert.match(sidecarRuntimeSrc, /'embed'\)\s*===\s*'workshop'/);
  assert.match(sidecarRuntimeSrc, /function maybeAutoOpenWorkshopForEmptyState\s*\(/);
});

test('v0.9.4 Gemineko Theme Studio MCP：全控件槽位编译、Stdio 协议、0ms 实时热预览、口令往返与官方墙投稿准备', async () => {
  // 1. 静态文件与部署配置检查
  const mcpCfg = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'mcp_config.json'), 'utf8'));
  assert.ok(mcpCfg?.mcpServers?.['gemineko-theme-studio']);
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
    assert.equal(toolsRes.tools.length, 7);
    assert.ok(toolsRes.tools.some((t) => t.name === 'theme_studio_patch_theme'));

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

test('AGY Dock 托管模式与纯净打包产物校验（无 app.asar / taskkill 残留）', async () => {
  const sb = createFakeSwarmSandbox();
  const outDir = path.join(sb.root, 'agy-dock-out');
  const pkgRes = buildAgyDockPackage({ outDir });
  assert.equal(pkgRes.manifest.schemaVersion, 1);
  assert.equal(pkgRes.manifest.id, 'aembers.gemineko-hive');
  assert.equal(pkgRes.manifest.type, 'node-cdp');
  assert.equal(pkgRes.manifest.command, 'node');
  assert.equal(pkgRes.manifest.hasSettings, true);
  assert.equal(pkgRes.manifest.settingsEntry, 'settings.html');
  assert.ok(fs.existsSync(pkgRes.zipPath), '应生成 AGY Dock .zip 压缩包');

  const srv = await createHiveSidecarServer({
    port: 0,
    enableCdp: false,
    managedByAgyDock: true,
    swarmDir: sb.swarmDir,
    appDataDirs: [sb.appDataDir],
    sideToken: 'test-agydock-token',
    themeConfigPath: path.join(sb.root, 'theme-config.json'),
    runtimeEndpointPath: path.join(sb.root, 'runtime-endpoint.json'),
    autoHealNativePatch: false,
  });
  try {
    const asarSt = await srv.inject({ url: '/api/host-asar/status' });
    assert.equal(asarSt.statusCode, 200);
    assert.equal(asarSt.json().managedByAgyDock, true);
    assert.equal(asarSt.json().patched, false);

    const ghSt = await srv.inject({ url: '/api/github/status' });
    assert.equal(ghSt.statusCode, 200);
    assert.equal(ghSt.json().managedByAgyDock, true);

    const htmlRes = await srv.inject({ url: '/' });
    assert.equal(htmlRes.statusCode, 200);
    assert.match(htmlRes.text, /__GEMINEKO_MANAGED_BY_AGY_DOCK__=true/);
  } finally {
    await srv.close();
  }
});

test('AGY Dock 调色板开关保持可用、隐藏原生侧边栏跳转，且 Windows 子进程隐藏控制台窗口', () => {
  const serverSrc = fs.readFileSync(path.join(REPO_ROOT, 'src', 'sidecar', 'server.mjs'), 'utf8');
  assert.match(serverSrc, /execFileAsync\(\s*'python'[\s\S]{0,180}windowsHide:\s*true/);
  const patcherSrc = fs.readFileSync(path.join(REPO_ROOT, 'src', 'native-patcher.mjs'), 'utf8');
  const matches = patcherSrc.match(/execFileSync\(process\.execPath[\s\S]{0,140}windowsHide:\s*true/g) || [];
  assert.equal(matches.length, 2);

  const runtimeSrc = buildHostThemeRuntimeSnippet();
  assert.match(runtimeSrc, /gemineko-host-core-ui-v1/);
  assert.match(runtimeSrc, /window\.__GEMINEKO_MANAGED_BY_AGY_DOCK__/);
  assert.match(runtimeSrc, /主题总开关：开/);
});
