import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { deflateRawSync } from 'node:zlib';

import { readDevToolsActivePort } from '../src/cdp/host-injector.mjs';
import {
  buildHostModelReasoningRuntimeSnippet,
  classifyModelFamily,
  matchNativeModelRow,
  parseModelTriggerInfo,
} from '../src/cdp/host-model-reasoning-runtime.mjs';
import { buildHostI18nRuntimeSnippet, HOST_I18N_EXACT_NEKO, HOST_I18N_EXACT_ZH } from '../src/cdp/host-i18n-runtime.mjs';
import { buildHostVoiceRuntimeSnippet } from '../src/cdp/host-voice-runtime.mjs';
import { defaultExtractZip, extractZipBufferWithNode } from '../src/sidecar/asset-pack-manager.mjs';
import { createContextQuotaEvaluator, parseQuotaPanelSnapshot } from '../src/theme/quota-context-monitor.mjs';

function makeTmpDir(prefix = 'gk-v238-') {
  return mkdtempSync(path.join(os.tmpdir(), prefix));
}

/**
 * 构建最小合法 ZIP 缓冲区（支持 method=0 Stored 与 method=8 Deflate，可测试路径穿越防护）。
 */
function buildTestZip(entries) {
  const localChunks = [];
  const cdChunks = [];
  let offset = 0;

  for (const item of entries) {
    const nameBuf = Buffer.from(item.name, 'utf8');
    const rawData = Buffer.isBuffer(item.data) ? item.data : Buffer.from(String(item.data || ''), 'utf8');
    const method = item.deflate ? 8 : 0;
    const compData = method === 8 ? deflateRawSync(rawData) : rawData;

    const lfh = Buffer.alloc(30);
    lfh.writeUInt32LE(0x04034b50, 0);
    lfh.writeUInt16LE(20, 4);
    lfh.writeUInt16LE(0, 6);
    lfh.writeUInt16LE(method, 8);
    lfh.writeUInt16LE(0, 10);
    lfh.writeUInt16LE(0, 12);
    lfh.writeUInt32LE(0, 14);
    lfh.writeUInt32LE(compData.length, 18);
    lfh.writeUInt32LE(rawData.length, 22);
    lfh.writeUInt16LE(nameBuf.length, 26);
    lfh.writeUInt16LE(0, 28);
    localChunks.push(lfh, nameBuf, compData);

    const cdfh = Buffer.alloc(46);
    cdfh.writeUInt32LE(0x02014b50, 0);
    cdfh.writeUInt16LE(20, 4);
    cdfh.writeUInt16LE(20, 6);
    cdfh.writeUInt16LE(0, 8);
    cdfh.writeUInt16LE(method, 10);
    cdfh.writeUInt16LE(0, 12);
    cdfh.writeUInt16LE(0, 14);
    cdfh.writeUInt32LE(0, 16);
    cdfh.writeUInt32LE(compData.length, 20);
    cdfh.writeUInt32LE(rawData.length, 24);
    cdfh.writeUInt16LE(nameBuf.length, 28);
    cdfh.writeUInt16LE(0, 30);
    cdfh.writeUInt16LE(0, 32);
    cdfh.writeUInt16LE(0, 34);
    cdfh.writeUInt16LE(0, 36);
    cdfh.writeUInt32LE(0, 38);
    cdfh.writeUInt32LE(offset, 42);
    cdChunks.push(cdfh, nameBuf);

    offset += lfh.length + nameBuf.length + compData.length;
  }

  const cdBuf = Buffer.concat(cdChunks);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(cdBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localChunks, cdBuf, eocd]);
}

test('Issue #37: readDevToolsActivePort 跨平台定位 Windows / macOS / Linux 动态 CDP 端口文件', () => {
  const tmp = makeTmpDir('gk-issue37-');
  try {
    // 1. Linux XDG_CONFIG_HOME 优先级最高
    const xdgDir = path.join(tmp, 'xdg-cfg', 'Antigravity');
    mkdirSync(xdgDir, { recursive: true });
    writeFileSync(path.join(xdgDir, 'DevToolsActivePort'), '43911\n/devtools/browser/abc\n', 'utf8');
    const linuxRes = readDevToolsActivePort({
      platform: 'linux',
      env: { XDG_CONFIG_HOME: path.join(tmp, 'xdg-cfg'), HOME: path.join(tmp, 'home-linux') },
      homeDir: path.join(tmp, 'home-linux'),
    });
    assert.deepEqual(linuxRes, { port: 43911, path: '/devtools/browser/abc' });

    // 2. Linux ~/.config/antigravity（小写目录兼容）
    const lowerLinuxDir = path.join(tmp, 'home-lower', '.config', 'antigravity');
    mkdirSync(lowerLinuxDir, { recursive: true });
    writeFileSync(path.join(lowerLinuxDir, 'DevToolsActivePort'), '51234\n/devtools/browser/low\n', 'utf8');
    const linuxLowerRes = readDevToolsActivePort({
      platform: 'linux',
      env: {},
      homeDir: path.join(tmp, 'home-lower'),
    });
    assert.deepEqual(linuxLowerRes, { port: 51234, path: '/devtools/browser/low' });

    // 3. macOS ~/Library/Application Support/Antigravity
    const macDir = path.join(tmp, 'home-mac', 'Library', 'Application Support', 'Antigravity');
    mkdirSync(macDir, { recursive: true });
    writeFileSync(path.join(macDir, 'DevToolsActivePort'), '60222\n/devtools/browser/mac\n', 'utf8');
    const macRes = readDevToolsActivePort({
      platform: 'darwin',
      env: {},
      homeDir: path.join(tmp, 'home-mac'),
    });
    assert.deepEqual(macRes, { port: 60222, path: '/devtools/browser/mac' });
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test('Issue #36: Linux 下 defaultExtractZip 依次降级并支持内置 node:zlib 解压（含路径穿越过滤）', async () => {
  const tmp = makeTmpDir('gk-issue36-');
  try {
    const zipBuf = buildTestZip([
      { name: 'sprites/', data: '' },
      { name: 'sprites/neon-idle.png', data: 'stored-png', deflate: false },
      { name: 'voice/hello.txt', data: 'deflated-audio-meta-hello-world', deflate: true },
      { name: '../escape.txt', data: 'malicious-escape', deflate: false },
    ]);
    const zipPath = path.join(tmp, 'pack.zip');
    writeFileSync(zipPath, zipBuf);

    // 1. 直接验证内置 node:zlib 解压与路径穿越防护
    const outDirect = path.join(tmp, 'out-direct');
    const count = extractZipBufferWithNode(zipBuf, outDirect);
    assert.equal(count, 2);
    assert.equal(readFileSync(path.join(outDirect, 'sprites/neon-idle.png'), 'utf8'), 'stored-png');
    assert.equal(readFileSync(path.join(outDirect, 'voice/hello.txt'), 'utf8'), 'deflated-audio-meta-hello-world');
    assert.equal(existsSync(path.join(tmp, 'escape.txt')), false, '必须过滤 ../ 路径穿越条目');

    // 2. Linux 下无 unzip，使用 bsdtar 命中即成功
    const outBsdtar = path.join(tmp, 'out-bsdtar');
    const tried1 = [];
    await defaultExtractZip(zipPath, outBsdtar, {
      platform: 'linux',
      spawnFn: async (cmd) => {
        tried1.push(cmd);
        if (cmd === 'unzip') {
          const e = new Error('spawn unzip ENOENT');
          e.code = 'ENOENT';
          throw e;
        }
        if (cmd === 'bsdtar') return;
        throw new Error('unexpected cmd');
      },
    });
    assert.deepEqual(tried1, ['unzip', 'bsdtar']);

    // 3. Linux 下 unzip / bsdtar / python3 / busybox 全部 ENOENT 时，自动降级至 node:zlib
    const outFallback = path.join(tmp, 'out-fallback');
    const tried2 = [];
    await defaultExtractZip(zipPath, outFallback, {
      platform: 'linux',
      spawnFn: async (cmd) => {
        tried2.push(cmd);
        const e = new Error(`spawn ${cmd} ENOENT`);
        e.code = 'ENOENT';
        throw e;
      },
    });
    assert.deepEqual(tried2, ['unzip', 'bsdtar', 'python3', 'busybox']);
    assert.equal(readFileSync(path.join(outFallback, 'voice/hello.txt'), 'utf8'), 'deflated-audio-meta-hello-world');
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test('Antigravity v2.38.0 适配：API Key Banner 过滤、data-model-label 匹配、% left 配额解析与防假 0%', () => {
  // 1. 不再将 "Using your Gemini API key" / "Manage API Key" / "Upgrade to AI Ultra" 误判为 neon 模型
  assert.equal(classifyModelFamily('Using your Gemini API key'), '');
  assert.equal(classifyModelFamily('Manage API Key'), '');
  assert.equal(classifyModelFamily('Upgrade to AI Ultra for access'), '');
  assert.equal(classifyModelFamily('View Usage · Context Window'), '');
  assert.equal(classifyModelFamily('Gemini 3.1 Pro'), 'neon');
  assert.equal(classifyModelFamily('Gemini 3.7 Flash'), 'flash');

  // 2. matchNativeModelRow 适配 data-model-label / model-selector-row-label
  const mockRows = [
    {
      innerText: 'Gemini 4 Neon\nHigh',
      getAttribute(k) {
        return k === 'data-model-label' ? 'Gemini 4 Neon' : null;
      },
    },
    {
      innerText: 'Gemini 3.8 Flash\nMedium',
      getAttribute(k) {
        return k === 'data-model-label' ? 'Gemini 3.8 Flash' : null;
      },
    },
  ];
  assert.equal(matchNativeModelRow(mockRows, { baseName: 'Gemini 4 Neon' }), mockRows[0]);
  assert.equal(matchNativeModelRow(mockRows, { baseName: 'Gemini 3.8 Flash' }), mockRows[1]);

  // 3. 解析触发器与 v2.38.0 Usage 面板 (% left 格式)
  const triggerInfo = parseModelTriggerInfo('Gemini 3.7 Flash High');
  assert.equal(triggerInfo.family, 'flash');
  assert.equal(triggerInfo.effort, 'high');
  assert.equal(triggerInfo.modelBaseName, 'Gemini 3.7 Flash');

  const v238QuotaSnap = parseQuotaPanelSnapshot(
    'Usage\nGemini Models\n85% left\nRefreshes in 2 hours\nClaude and GPT models\n100% left',
    1_760_000_000_000,
  );
  assert.ok(v238QuotaSnap, '应识别 v2.38.0 model-quota-panel (% left) 格式');
  assert.equal(v238QuotaSnap.groups.gemini.effectiveRemainingPct, 85);
  assert.equal(v238QuotaSnap.groups.claude_gpt.effectiveRemainingPct, 100);

  // 4. Number(null) 假 0% 防护：persisted remainingPct 为 null 时保持 null 而非 0
  const ev = createContextQuotaEvaluator({
    initialPersisted: {
      planTier: 'free',
      groupStates: {
        gemini: { state: 'ok', remainingPct: null, limitWindow: 'single', resetAtMs: 0 },
      },
    },
  });
  const state = ev.serializeState();
  assert.equal(state.groupStates.gemini.remainingPct, null, 'remainingPct: null 绝不可被 Number(null) 转成 0');

  // 5. v2.37-v2.38 i18n 词条覆盖与全部运行时模板语法验证
  assert.equal(HOST_I18N_EXACT_ZH['Using your Gemini API key'], '正在使用你的 Gemini API Key');
  assert.equal(HOST_I18N_EXACT_NEKO['Using your Gemini API key'], '正在使用自带 Gemini API Key 喂猫喵');
  assert.equal(HOST_I18N_EXACT_ZH['Context Window'], '上下文窗口');

  const modelSnippet = buildHostModelReasoningRuntimeSnippet();
  const voiceSnippet = buildHostVoiceRuntimeSnippet();
  const i18nSnippet = buildHostI18nRuntimeSnippet();
  assert.doesNotThrow(() => new Function(modelSnippet));
  assert.doesNotThrow(() => new Function(voiceSnippet));
  assert.doesNotThrow(() => new Function(i18nSnippet));
  assert.match(modelSnippet, /model-selector-manage-api-key/);
  assert.match(modelSnippet, /cachedApiKeyMode/);
  assert.match(voiceSnippet, /model-quota-panel/);
});
