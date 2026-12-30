import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

import {
  ALLOWED_SPRITE_ROLES,
  classifyModelRole,
  resolveSpriteFile,
} from '../src/activity-tracker.mjs';
import {
  buildHostModelReasoningRuntimeSnippet,
  classifyEffortLevel,
  classifyModelFamily,
  matchNativeModelRow,
  parseModelTriggerInfo,
  resolveDefaultModelLevels,
} from '../src/cdp/host-model-reasoning-runtime.mjs';
import { parseHostSelectedModel } from '../src/cdp/host-injector.mjs';
import { resolveConversationModelId } from '../src/sidecar/desktop-live.mjs';
import { createHiveSidecarServer } from '../src/sidecar/server.mjs';
import { ALLOWED_VOICE_ROLES, ROLE_PALETTES } from '../src/theme/host-theme-config.mjs';
import { resolveMemeNickname } from '../src/theme/nicknames.js';
import { resolvePixelPalette } from '../src/theme/pixel-sprites.js';
import { resolveModelContextWindow } from '../src/theme/quota-context-monitor.mjs';
import { STARTUP_RELAY_VOICES, VOICE_ROLES, getVoiceLineEntry } from '../src/theme/voice-catalog.mjs';
import { createTelemetryAggregator } from '../src/telemetry/telemetry-aggregator.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');

function assertLoopingSprite(filePath, expected) {
  const png = fs.readFileSync(filePath);
  let frames = 0;
  let declared;
  for (let i = 8; i + 12 <= png.length; i += 12 + png.readUInt32BE(i)) {
    const type = png.toString('ascii', i + 4, i + 8);
    if (type === 'acTL') {
      declared = png.readUInt32BE(i + 8);
      assert.equal(png.readUInt32BE(i + 12), 0, filePath + ' must loop');
    }
    if (type === 'fcTL') frames++;
  }
  assert.equal(declared, expected, filePath + ' APNG frame count');
  assert.equal(frames, expected, filePath + ' frame controls');
}

function readPngHeader(filePath) {
  const buf = fs.readFileSync(filePath);
  assert.ok(buf.length >= 26, `${filePath} too small to be PNG`);
  assert.equal(buf.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', `${filePath} invalid PNG signature`);
  assert.equal(buf.subarray(12, 16).toString('ascii'), 'IHDR', `${filePath} missing IHDR`);
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
    bitDepth: buf.readUInt8(24),
    colorType: buf.readUInt8(25),
  };
}

test('Helium 第 6 角色 9 张透明 RGBA PNG 资产尺寸、通道与 activity-tracker 校验', () => {
  assert.equal(ALLOWED_SPRITE_ROLES.has('helium'), true);
  assert.equal(classifyModelRole('gemini-helium-xhigh'), 'helium');
  assert.equal(classifyModelRole('gemini-4-helium-medium'), 'helium');
  assert.equal(resolveSpriteFile('helium', 'asking'), 'helium-asking.png');

  const poses = ['thinking', 'reading', 'editing', 'running', 'asking', 'idle', 'ponder'];
  for (const pose of poses) {
    const p = path.join(REPO_ROOT, 'assets', 'sprites', `helium-${pose}.png`);
    assert.equal(fs.existsSync(p), true, `missing ${p}`);
    assertLoopingSprite(p, 4);
    const hdr = readPngHeader(p);
    assert.equal(hdr.width, 512, `${p} width should be 512`);
    assert.equal(hdr.height, 512, `${p} height should be 512`);
    assert.equal(hdr.colorType, 6, `${p} should be RGBA PNG (colorType=6)`);
  }

  const heroicPath = path.join(REPO_ROOT, 'assets', 'sprites', 'heroic', 'helium-heroic.png');
  assert.equal(fs.existsSync(heroicPath), true, 'missing heroic/helium-heroic.png');
  assertLoopingSprite(heroicPath, 12);
  const heroicHdr = readPngHeader(heroicPath);
  assert.equal(heroicHdr.width, 270);
  assert.equal(heroicHdr.height, 480);
  assert.equal(heroicHdr.colorType, 6);

  const holoPath = path.join(REPO_ROOT, 'assets', 'sprites', 'holo', 'helium.png');
  assert.equal(fs.existsSync(holoPath), true, 'missing holo/helium.png');
  const holoHdr = readPngHeader(holoPath);
  assert.equal(holoHdr.width, 512);
  assert.equal(holoHdr.height, 768);
  assert.equal(holoHdr.colorType, 6);
});

test('Antigravity 2.41.3 模型家族、无版本号名字、Extra/xhigh 档位与 1M 窗口识别', () => {
  assert.equal(classifyModelFamily('Gemini Helium'), 'helium');
  assert.equal(classifyModelFamily('Gemini Helium (Extra)'), 'helium');
  assert.equal(classifyModelFamily('Gemini Neon'), 'neon');
  assert.equal(classifyModelFamily('Gemini Carbon'), 'carbon');
  assert.equal(classifyModelFamily('Gemini Hydrogen'), 'hydrogen');
  assert.equal(classifyModelFamily('Orchestrator (Neon)'), 'orchestrator');
  assert.equal(classifyModelFamily('Orchestrator (Carbon)'), 'orchestrator');

  assert.equal(classifyEffortLevel('Extra'), 'xhigh');
  assert.equal(classifyEffortLevel('Gemini Helium (Extra)'), 'xhigh');
  assert.equal(classifyEffortLevel('Extra', true), 'xhigh');

  const neonExtra = parseModelTriggerInfo('Gemini Neon Extra');
  assert.equal(neonExtra.family, 'neon');
  assert.equal(neonExtra.modelBaseName, 'Gemini Neon');
  assert.equal(neonExtra.effort, 'xhigh');
  assert.deepEqual(resolveDefaultModelLevels(neonExtra), ['low', 'medium', 'high', 'xhigh']);

  const hydroExtra = parseModelTriggerInfo('Gemini Hydrogen (Extra)');
  assert.equal(hydroExtra.family, 'hydrogen');
  assert.equal(hydroExtra.modelBaseName, 'Gemini Hydrogen');
  assert.equal(hydroExtra.effort, 'xhigh');
  assert.deepEqual(resolveDefaultModelLevels(hydroExtra), ['low', 'medium', 'high', 'xhigh']);

  const heliumMed = parseModelTriggerInfo('Gemini Helium (Medium)');
  assert.equal(heliumMed.family, 'helium');
  assert.equal(heliumMed.modelBaseName, 'Gemini Helium');
  assert.equal(heliumMed.effort, 'medium');
  assert.deepEqual(resolveDefaultModelLevels(heliumMed), ['low', 'medium', 'high', 'xhigh']);

  assert.equal(parseHostSelectedModel('Gemini Helium (High)')?.role, 'helium');
  assert.equal(resolveModelContextWindow('gemini-helium-xhigh'), 1_000_000);
  assert.equal(resolveModelContextWindow('gemini-argon-high'), 1_000_000);
});

test('双 Orchestrator (Neon/Carbon) 原生行精准区分与 Desktop Live 模型 ID 解析', () => {
  const rows = [
    { dataModelBase: 'Gemini Neon', text: 'Gemini Neon' },
    { dataModelBase: 'Gemini Helium', text: 'Gemini Helium' },
    { dataModelBase: 'Orchestrator (Neon)', text: 'Orchestrator (Neon)' },
    { dataModelBase: 'Orchestrator (Carbon)', text: 'Orchestrator (Carbon)' },
  ];

  const hitCarbon = matchNativeModelRow(rows, {
    baseName: 'Orchestrator (Carbon)',
    rawName: 'Orchestrator (Carbon)',
    short: 'Orch · Carbon',
    family: 'orchestrator',
    isOrchestrator: true,
  });
  assert.equal(hitCarbon?.text, 'Orchestrator (Carbon)');

  const hitNeon = matchNativeModelRow(rows, {
    baseName: 'Orchestrator (Neon)',
    rawName: 'Orchestrator (Neon)',
    short: 'Orch · Neon',
    family: 'orchestrator',
    isOrchestrator: true,
  });
  assert.equal(hitNeon?.text, 'Orchestrator (Neon)');

  const hitHelium = matchNativeModelRow(rows, {
    baseName: 'Gemini Helium',
    rawName: 'Gemini Helium',
    short: 'Helium',
    family: 'helium',
    isOrchestrator: false,
  });
  assert.equal(hitHelium?.text, 'Gemini Helium');

  assert.equal(resolveConversationModelId('gemini-pro-orchestrator', 'high'), 'gemini-pro-orchestrator');
  assert.equal(resolveConversationModelId('gemini-pro-orchestrator-neon', 'xhigh'), 'gemini-pro-orchestrator-neon');
  assert.equal(resolveConversationModelId('gemini-helium', 'xhigh'), 'gemini-helium-xhigh');
});

test('模型选择器运行时脚本编译与 6 角色/双 Orchestrator 元数据校验', () => {
  const snippet = buildHostModelReasoningRuntimeSnippet();
  assert.doesNotThrow(() => new vm.Script(snippet));
  assert.match(snippet, /\[data-gk-mr-family="helium"\]/);
  assert.match(snippet, /#22D3EE/);
  assert.match(snippet, /#A78BFA/);
  assert.match(snippet, /Orchestrator \(Neon\)/);
  assert.match(snippet, /Orchestrator \(Carbon\)/);
  assert.match(snippet, /Gemini Helium/);
});

test('Helium 6 角色全栈一致性：花名池、像素精灵、主题色板、语音优雅回退、遥测与 Sidecar 静态路由', async () => {
  const nick = resolveMemeNickname({ name: 'helper-a', model: 'gemini-helium-high' });
  assert.equal(nick.bucket, 'helium');
  assert.ok(nick && typeof nick.memeName === 'string' && nick.memeName.length > 0);

  const pix = resolvePixelPalette('helium', 'helper-a', 'model');
  assert.equal(pix.hair, '#22D3EE');
  assert.equal(pix.hairTip, '#A78BFA');
  assert.equal(pix.eyeLeft, '#22D3EE');
  assert.equal(pix.eyeRight, '#A78BFA');

  assert.equal(ALLOWED_VOICE_ROLES.has('helium'), true);
  assert.equal(ROLE_PALETTES.helium?.id, 'helium');
  assert.equal(VOICE_ROLES.helium?.id, 'helium');
  assert.equal(STARTUP_RELAY_VOICES.helium?.file, 'startup-relay/neon.mp3');
  assert.equal(getVoiceLineEntry('helium', 'startup-relay')?.existingFile, 'startup-relay/neon.mp3');

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gk-241-helium-'));
  const agg = createTelemetryAggregator({ appDataDirs: [tmpDir] });
  const emptyOverview = agg.getOverview();
  assert.equal(emptyOverview.roles?.helium?.role, 'helium');
  assert.equal(emptyOverview.roles?.items?.some((r) => r.role === 'helium'), true);

  const srv = await createHiveSidecarServer({
    port: 0,
    enableCdp: false,
    swarmDir: path.join(tmpDir, 'swarm'),
    appDataDirs: [tmpDir],
    sideToken: 'test-helium-tok',
    themeConfigPath: path.join(tmpDir, 'theme-config.json'),
    runtimeEndpointPath: path.join(tmpDir, 'runtime-endpoint.json'),
    autoHealNativePatch: false,
  });
  try {
    for (const url of [
      '/gemineko-sprites/helium-thinking.png',
      '/gemineko-sprites/helium-ponder.png',
      '/gemineko-sprites/helium-thinking.png?pack=heroic',
      '/gemineko-sprites/helium-thinking.png?pack=holo',
      '/gemineko-sprites/heroic/helium-heroic.png',
      '/gemineko-sprites/holo/helium.png',
    ]) {
      const res = await srv.inject({ url });
      assert.equal(res.statusCode, 200, `${url} should return 200`);
      assert.equal(res.headers['content-type'], 'image/png');
    }

    const relayRes = await srv.inject({ url: '/gemineko-audio/startup-relay/helium.mp3' });
    assert.equal(relayRes.statusCode, 200);
    assert.equal(relayRes.headers['content-type'], 'audio/mpeg');
    assert.equal(relayRes.headers['x-gemineko-voice-fallback'], 'neon');

    const patRes = await srv.inject({ url: '/gemineko-audio/headpat/helium-1.mp3' });
    assert.equal(patRes.statusCode, 200);
    assert.equal(patRes.headers['content-type'], 'audio/mpeg');
  } finally {
    await srv.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
