/**
 * @file Issue #51 原生 Swarm 换肤持久化意图状态与抗整目录清盘自愈属性测试 + 端到端回归测试。
 *
 * 根因说明（Closes #51）：
 *   此前 `runNativePatchAutoHeal()` 依赖 `builtin/plugins/swarm/assets/logo.svg.gemineko.bak` 判断用户是否启用过换肤。
 *   Antigravity 更新内置插件时会整目录清空覆写 `builtin/plugins/swarm/`，把 `.bak` 一并删除导致自愈失效。
 *   现将换肤意图持久化至独立于 `swarm/` 目录之外的 `sidecar_data/gemineko-hive/native-patch-state.json`
 *   （测试沙箱落在沙箱 `swarm/` 外部），并在启动与运行期守护中完成自愈与老用户静默迁移。
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { buildGeminekoBundle } from '../scripts/build-bundle.mjs';
import {
  applyNativePatch,
  getNativePatchStatus,
  resolveSwarmPaths,
  restoreNativePatch,
  syncNativePatchIntent,
} from '../src/native-patcher.mjs';
import { createHiveSidecarServer } from '../src/sidecar/server.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');
const SPRITES_DIR = path.join(REPO_ROOT, 'assets', 'sprites');
const LOGO_PNG = path.join(REPO_ROOT, 'assets', 'logo.png');

const ORIG_INDEX_HTML = [
  '<!DOCTYPE html>',
  '<html><head><title>Swarm</title></head>',
  '<body><div id="board"></div><script src="/app.js"></script></body>',
  '</html>',
].join('\n');

const ORIG_MAIN_MJS = [
  "import { readFileSync } from 'node:fs';",
  "import { join } from 'node:path';",
  'const STATIC = {',
  "  '/styles.css': ['styles.css', 'text/css'],",
  "  '/app.js': ['app.js', 'application/javascript'],",
  '};',
  'const app = { api() {}, run() {} };',
  'app.run();',
].join('\n');

const ORIG_LOGO_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><circle cx="8" cy="8" r="6" fill="#f59e0b"/></svg>';

/**
 * 确定性 Mulberry32 PRNG，失败时凭固定种子 100% 复现。
 * @param {number} seed
 */
function createPrng(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * 重建官方原版 swarm 目录结构（模拟首次安装或 Antigravity 整目录清盘更新）。
 */
function rebuildOfficialSwarmDir(pluginDir) {
  const swarmDir = path.join(pluginDir, 'sidecars', 'swarm_board');
  const assetsDir = path.join(pluginDir, 'assets');
  fs.mkdirSync(swarmDir, { recursive: true });
  fs.mkdirSync(assetsDir, { recursive: true });
  fs.writeFileSync(path.join(swarmDir, 'index.html'), ORIG_INDEX_HTML, 'utf8');
  fs.writeFileSync(path.join(swarmDir, 'main.mjs'), ORIG_MAIN_MJS, 'utf8');
  fs.writeFileSync(path.join(assetsDir, 'logo.svg'), ORIG_LOGO_SVG, 'utf8');
  return { swarmDir, assetsDir };
}

function createSandbox() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'gk-auto-heal-'));
  const pluginDir = path.join(root, 'swarm');
  const { swarmDir, assetsDir } = rebuildOfficialSwarmDir(pluginDir);
  const appDataDir = path.join(root, 'antigravity');
  fs.mkdirSync(appDataDir, { recursive: true });
  return { root, pluginDir, swarmDir, assetsDir, appDataDir };
}

const SHARED_BUNDLE_PATH = buildGeminekoBundle().outPath;

function createMiniSpritesDir(rootDir) {
  const dir = path.join(rootDir, 'mini-sprites');
  fs.mkdirSync(dir, { recursive: true });
  const files = fs.readdirSync(SPRITES_DIR).filter((f) => /\.png$/i.test(f)).slice(0, 2);
  for (const f of files) {
    fs.copyFileSync(path.join(SPRITES_DIR, f), path.join(dir, f));
  }
  return dir;
}

test('Issue #51 属性测试：125 组随机操作序列下持久化状态机与抗整目录清盘不变量', () => {
  const bundlePath = SHARED_BUNDLE_PATH;
  const miniSpritesRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'gk-mini-sprites-'));
  const miniSpritesDir = createMiniSpritesDir(miniSpritesRoot);
  const CORRUPT_PAYLOADS = [
    '',
    '{broken-json',
    '[]',
    '"enabled"',
    'null',
    JSON.stringify({ enabled: 'true' }),
    JSON.stringify({ enabled: 1 }),
    JSON.stringify({}),
  ];

  const TRIALS = 125;
  try {
    for (let trial = 0; trial < TRIALS; trial++) {
      const seed = (0x510000 + trial * 7919) >>> 0;
      const rand = createPrng(seed);
      const sb = createSandbox();
      const patchOpts = {
        swarmDir: sb.swarmDir,
        bundlePath,
        spritesSourceDir: miniSpritesDir,
        logoPngPath: LOGO_PNG,
      };
    const { stateFilePath } = resolveSwarmPaths(patchOpts);

    // 模型状态追踪：lastExplicitOp = 'none' | 'apply' | 'restore'
    let lastExplicitOp = 'none';
    let stateIntact = false;
    const opsLog = [];

    try {
      const steps = 6 + Math.floor(rand() * 10);
      for (let step = 0; step < steps; step++) {
        const pick = rand();
        let op = 'auto_heal';
        if (pick < 0.22) op = 'apply';
        else if (pick < 0.38) op = 'restore';
        else if (pick < 0.54) op = 'partial_overwrite_html';
        else if (pick < 0.72) op = 'full_wipe_rebuild_swarm_dir';
        else if (pick < 0.84) op = 'corrupt_state_file';
        else op = 'auto_heal';

        opsLog.push(op);

        if (op === 'apply') {
          const st = applyNativePatch(patchOpts);
          assert.equal(st.patched, true, `seed=${seed} ops=${JSON.stringify(opsLog)}`);
          assert.equal(st.upToDate, true, `seed=${seed} ops=${JSON.stringify(opsLog)}`);
          assert.equal(st.desiredEnabled, true, `seed=${seed} ops=${JSON.stringify(opsLog)}`);
          lastExplicitOp = 'apply';
          stateIntact = true;
        } else if (op === 'restore') {
          const st = restoreNativePatch(patchOpts);
          assert.equal(st.patched, false, `seed=${seed} ops=${JSON.stringify(opsLog)}`);
          assert.equal(st.desiredEnabled, false, `seed=${seed} ops=${JSON.stringify(opsLog)}`);
          // 偶尔模拟外部残留 .bak，验证显式 restore 后即使有残留 .bak 也不会误触发自愈
          if (rand() < 0.5) {
            fs.writeFileSync(path.join(sb.assetsDir, 'logo.svg.gemineko.bak'), ORIG_LOGO_SVG, 'utf8');
          }
          lastExplicitOp = 'restore';
          stateIntact = true;
        } else if (op === 'partial_overwrite_html') {
          fs.writeFileSync(path.join(sb.swarmDir, 'index.html'), ORIG_INDEX_HTML, 'utf8');
        } else if (op === 'full_wipe_rebuild_swarm_dir') {
          fs.rmSync(sb.pluginDir, { recursive: true, force: true });
          rebuildOfficialSwarmDir(sb.pluginDir);
        } else if (op === 'corrupt_state_file') {
          const payload = CORRUPT_PAYLOADS[Math.floor(rand() * CORRUPT_PAYLOADS.length)];
          fs.mkdirSync(path.dirname(stateFilePath), { recursive: true });
          fs.writeFileSync(stateFilePath, payload, 'utf8');
          stateIntact = false;
        } else if (op === 'auto_heal') {
          const pre = getNativePatchStatus(patchOpts);
          if (pre.shouldAutoHeal) {
            applyNativePatch(patchOpts);
            lastExplicitOp = 'apply';
            stateIntact = true;
          } else if (pre.swarmExists && !pre.stateFileExists && (pre.patched || pre.logoBackupExists)) {
            const synced = syncNativePatchIntent(patchOpts);
            if (synced.synced) {
              lastExplicitOp = 'apply';
              stateIntact = true;
            }
          }
        }

        // 每步操作后检查核心状态机不变量（绝不抛异常）
        const cur = getNativePatchStatus(patchOpts);
        assert.equal(cur.ok, true, `seed=${seed} ops=${JSON.stringify(opsLog)}`);

        if (stateIntact && lastExplicitOp === 'apply') {
          assert.equal(cur.stateFileExists, true, `seed=${seed} ops=${JSON.stringify(opsLog)}`);
          assert.equal(cur.desiredEnabled, true, `seed=${seed} ops=${JSON.stringify(opsLog)}`);
          assert.equal(cur.shouldAutoHeal, !cur.upToDate, `seed=${seed} ops=${JSON.stringify(opsLog)}`);

          // 执行一次自愈后必定恢复完整启用状态
          if (cur.shouldAutoHeal) {
            const healed = applyNativePatch(patchOpts);
            assert.equal(healed.patched, true, `seed=${seed} ops=${JSON.stringify(opsLog)}`);
            assert.equal(healed.upToDate, true, `seed=${seed} ops=${JSON.stringify(opsLog)}`);
            assert.equal(healed.logoPatched, true, `seed=${seed} ops=${JSON.stringify(opsLog)}`);
          }
        } else if (stateIntact && lastExplicitOp === 'restore') {
          assert.equal(cur.stateFileExists, true, `seed=${seed} ops=${JSON.stringify(opsLog)}`);
          assert.equal(cur.desiredEnabled, false, `seed=${seed} ops=${JSON.stringify(opsLog)}`);
          assert.equal(cur.shouldAutoHeal, false, `seed=${seed} ops=${JSON.stringify(opsLog)}`);
          assert.equal(cur.patched, false, `seed=${seed} ops=${JSON.stringify(opsLog)}`);
        } else if (!stateIntact && lastExplicitOp === 'none') {
          // 从未启用时即使写入损坏状态文件，也不会误自愈
          assert.equal(cur.desiredEnabled, false, `seed=${seed} ops=${JSON.stringify(opsLog)}`);
          assert.equal(cur.shouldAutoHeal, false, `seed=${seed} ops=${JSON.stringify(opsLog)}`);
        } else if (!stateIntact) {
          // 状态文件被损坏时，stateFileExists 必须安全降级为 false 且不抛异常
          assert.equal(cur.stateFileExists, false, `seed=${seed} ops=${JSON.stringify(opsLog)}`);
        }
      }
    } finally {
      fs.rmSync(sb.root, { recursive: true, force: true });
    }
    }
  } finally {
    fs.rmSync(miniSpritesRoot, { recursive: true, force: true });
  }
});

test('Issue #51 真实故障复现：整目录清空重建 swarm/（无 .bak）后重启 Sidecar 自动自愈', async () => {
  const { outPath: bundlePath } = buildGeminekoBundle();
  const sb = createSandbox();
  try {
    const patchOpts = {
      swarmDir: sb.swarmDir,
      bundlePath,
      spritesSourceDir: SPRITES_DIR,
      logoPngPath: LOGO_PNG,
    };
    applyNativePatch(patchOpts);

    // 模拟 Antigravity 更新整目录清空并覆写回官方原版（连同 .bak 一起消失）
    fs.rmSync(sb.pluginDir, { recursive: true, force: true });
    rebuildOfficialSwarmDir(sb.pluginDir);

    const preSt = getNativePatchStatus(patchOpts);
    assert.equal(preSt.logoBackupExists, false);
    assert.equal(preSt.patched, false);
    assert.equal(preSt.desiredEnabled, true);
    assert.equal(preSt.shouldAutoHeal, true);

    const srv = await createHiveSidecarServer({
      port: 0,
      bundlePath,
      swarmDir: sb.swarmDir,
      appDataDirs: [sb.appDataDir],
      themeConfigPath: path.join(sb.root, 'theme-config.json'),
      runtimeEndpointPath: path.join(sb.root, 'runtime-endpoint.json'),
      autoHealNativePatch: true,
      enableCdp: false,
    });
    try {
      const healedSt = getNativePatchStatus(patchOpts);
      assert.equal(healedSt.patched, true);
      assert.equal(healedSt.upToDate, true);
      assert.equal(healedSt.logoPatched, true);
      const apiSt = await srv.inject({ url: '/api/host-asar/status' });
      assert.equal(apiSt.statusCode, 200);
      assert.equal(apiSt.json().nativePatchAutoHealed, true);
    } finally {
      await srv.close();
    }
  } finally {
    fs.rmSync(sb.root, { recursive: true, force: true });
  }
});

test('Issue #51 老用户平滑迁移：无状态文件但已换肤时自动补写意图，之后清盘可自愈', async () => {
  const { outPath: bundlePath } = buildGeminekoBundle();
  const sb = createSandbox();
  try {
    const patchOpts = {
      swarmDir: sb.swarmDir,
      bundlePath,
      spritesSourceDir: SPRITES_DIR,
      logoPngPath: LOGO_PNG,
    };
    applyNativePatch(patchOpts);
    const { stateFilePath } = resolveSwarmPaths(patchOpts);
    // 模拟老版本升级前尚未写入持久化状态文件
    fs.rmSync(stateFilePath, { force: true });
    assert.equal(fs.existsSync(stateFilePath), false);

    // 首次启动 Sidecar：静默迁移写入 stateFilePath
    const srv1 = await createHiveSidecarServer({
      port: 0,
      bundlePath,
      swarmDir: sb.swarmDir,
      appDataDirs: [sb.appDataDir],
      themeConfigPath: path.join(sb.root, 'theme-config.json'),
      runtimeEndpointPath: path.join(sb.root, 'runtime-endpoint.json'),
      autoHealNativePatch: true,
      enableCdp: false,
    });
    await srv1.close();
    assert.equal(fs.existsSync(stateFilePath), true, '老用户启动后应自动补写持久化意图文件');

    // 随后遭遇 Antigravity 整目录清盘更新
    fs.rmSync(sb.pluginDir, { recursive: true, force: true });
    rebuildOfficialSwarmDir(sb.pluginDir);

    // 再次启动 Sidecar：成功自动恢复
    const srv2 = await createHiveSidecarServer({
      port: 0,
      bundlePath,
      swarmDir: sb.swarmDir,
      appDataDirs: [sb.appDataDir],
      themeConfigPath: path.join(sb.root, 'theme-config.json'),
      runtimeEndpointPath: path.join(sb.root, 'runtime-endpoint.json'),
      autoHealNativePatch: true,
      enableCdp: false,
    });
    try {
      const st = getNativePatchStatus(patchOpts);
      assert.equal(st.patched, true);
      assert.equal(st.upToDate, true);
    } finally {
      await srv2.close();
    }
  } finally {
    fs.rmSync(sb.root, { recursive: true, force: true });
  }
});

test('Issue #51 运行期后台热覆写守护与显式还原尊重用户意愿', async () => {
  const { outPath: bundlePath } = buildGeminekoBundle();
  const sb = createSandbox();
  try {
    const patchOpts = {
      swarmDir: sb.swarmDir,
      bundlePath,
      spritesSourceDir: SPRITES_DIR,
      logoPngPath: LOGO_PNG,
    };
    applyNativePatch(patchOpts);

    // 1. 运行期热覆写守护
    const srv = await createHiveSidecarServer({
      port: 0,
      bundlePath,
      swarmDir: sb.swarmDir,
      appDataDirs: [sb.appDataDir],
      themeConfigPath: path.join(sb.root, 'theme-config.json'),
      runtimeEndpointPath: path.join(sb.root, 'runtime-endpoint.json'),
      autoHealNativePatch: true,
      nativePatchWatchIntervalMs: 40,
      enableCdp: false,
    });
    try {
      // 运行期间直接整目录清盘重建 swarm/
      fs.rmSync(sb.pluginDir, { recursive: true, force: true });
      rebuildOfficialSwarmDir(sb.pluginDir);
      assert.equal(getNativePatchStatus(patchOpts).patched, false);

      // 轮询等待后台守护定时器自动补回
      const deadline = Date.now() + 2500;
      let healed = false;
      while (Date.now() < deadline) {
        const cur = getNativePatchStatus(patchOpts);
        if (cur.patched && cur.upToDate) {
          healed = true;
          break;
        }
        await new Promise((r) => setTimeout(r, 30));
      }
      assert.equal(healed, true, '运行期守护定时器应在清盘更新后自动补回原生换肤');
    } finally {
      await srv.close();
    }

    // 2. 显式还原后即使重启 Sidecar 也保持原版（绝不强行复活）
    const restored = restoreNativePatch(patchOpts);
    assert.equal(restored.patched, false);
    assert.equal(restored.desiredEnabled, false);

    // 即使有残留 .bak 也不误开启
    fs.writeFileSync(path.join(sb.assetsDir, 'logo.svg.gemineko.bak'), ORIG_LOGO_SVG, 'utf8');

    const srvAfterRestore = await createHiveSidecarServer({
      port: 0,
      bundlePath,
      swarmDir: sb.swarmDir,
      appDataDirs: [sb.appDataDir],
      themeConfigPath: path.join(sb.root, 'theme-config.json'),
      runtimeEndpointPath: path.join(sb.root, 'runtime-endpoint.json'),
      autoHealNativePatch: true,
      enableCdp: false,
    });
    try {
      const afterSt = getNativePatchStatus(patchOpts);
      assert.equal(afterSt.patched, false);
      assert.equal(afterSt.desiredEnabled, false);
      assert.equal(afterSt.shouldAutoHeal, false);
    } finally {
      await srvAfterRestore.close();
    }
  } finally {
    fs.rmSync(sb.root, { recursive: true, force: true });
  }
});
