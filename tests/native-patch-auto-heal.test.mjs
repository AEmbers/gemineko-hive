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
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { buildGeminekoBundle } from '../scripts/build-bundle.mjs';
import { buildHostThemeRuntimeSnippet } from '../src/cdp/host-theme-runtime.mjs';
import {
  applyNativePatch,
  getNativePatchStatus,
  healEmptySwarmBuiltinChecksum,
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

test('item:44 属性测试：120 组确定性 PRNG 随机场景下空 swarm_board .checksum 自愈与越界拒绝不变量', () => {
  const TRIALS = 120;
  for (let trial = 0; trial < TRIALS; trial++) {
    const seed = (0x440000 + trial * 7919) >>> 0;
    const rand = createPrng(seed);
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'gk-item44-'));
    try {
      const appDataDir = path.join(root, 'antigravity');
      const builtinDir = path.join(appDataDir, 'builtin');
      const swarmBoardDir = path.join(builtinDir, 'plugins', 'swarm', 'sidecars', 'swarm_board');
      const checksumPath = path.join(builtinDir, '.checksum');
      const keepInBuiltin = path.join(builtinDir, 'keep-me.txt');
      const outsideChecksum = path.join(root, '.checksum');
      const appChecksum = path.join(appDataDir, '.checksum');

      fs.mkdirSync(builtinDir, { recursive: true });
      fs.writeFileSync(checksumPath, 'deadbeef', 'utf8');
      fs.writeFileSync(keepInBuiltin, 'keep', 'utf8');
      fs.writeFileSync(outsideChecksum, 'outside', 'utf8');
      fs.writeFileSync(appChecksum, 'app-outside', 'utf8');

      const modePick = rand();
      const logs = [];
      const logger = { warn: (m) => logs.push(String(m)) };

      if (modePick < 0.25) {
        // 场景 A: 空 swarm_board 目录 + builtin/.checksum 存在 -> 必须清理 .checksum
        fs.mkdirSync(swarmBoardDir, { recursive: true });
        const useOptsMode = rand();
        const opts =
          useOptsMode < 0.34
            ? { swarmDir: swarmBoardDir, logger }
            : useOptsMode < 0.67
              ? { appDataDir, logger }
              : { builtinDir, logger };
        const res = healEmptySwarmBuiltinChecksum(opts);
        assert.equal(res.healed, true, `seed=${seed} empty swarm_board should heal`);
        assert.equal(fs.existsSync(checksumPath), false, `seed=${seed} .checksum must be unlinked`);
        assert.ok(logs.length === 1 && logs[0].includes('swarm_board'), `seed=${seed} must log Chinese heal message`);
      } else if (modePick < 0.45) {
        // 场景 B: swarm_board 不存在 + builtin/.checksum 存在 -> 必须清理 .checksum
        if (rand() < 0.5) {
          fs.mkdirSync(path.join(builtinDir, 'plugins', 'swarm', 'sidecars'), { recursive: true });
        }
        const res = healEmptySwarmBuiltinChecksum({ swarmDir: swarmBoardDir, logger });
        assert.equal(res.healed, true, `seed=${seed} missing swarm_board should heal`);
        assert.equal(fs.existsSync(checksumPath), false, `seed=${seed} .checksum must be unlinked`);
        assert.ok(logs.length === 1, `seed=${seed} must log`);
      } else if (modePick < 0.7) {
        // 场景 C: 非空 swarm_board -> 绝不误删 .checksum
        fs.mkdirSync(swarmBoardDir, { recursive: true });
        if (rand() < 0.5) {
          fs.writeFileSync(path.join(swarmBoardDir, 'index.html'), ORIG_INDEX_HTML, 'utf8');
          fs.writeFileSync(path.join(swarmBoardDir, 'main.mjs'), ORIG_MAIN_MJS, 'utf8');
        } else {
          fs.writeFileSync(path.join(swarmBoardDir, `child-${trial}.txt`), 'non-empty', 'utf8');
        }
        const res = healEmptySwarmBuiltinChecksum({ swarmDir: swarmBoardDir, logger });
        assert.equal(res.healed, false, `seed=${seed} non-empty swarm_board must NOT heal`);
        assert.equal(fs.existsSync(checksumPath), true, `seed=${seed} .checksum must be preserved`);
      } else {
        // 场景 D: 对抗路径 / 穿越路径 / 非法结构 / 非普通文件 / symlink 逃逸 -> 严格拒绝越界
        fs.mkdirSync(swarmBoardDir, { recursive: true });
        const evilDir = path.join(root, 'evil-builtin');
        fs.mkdirSync(evilDir, { recursive: true });
        const evilChecksum = path.join(evilDir, '.checksum');
        fs.writeFileSync(evilChecksum, 'evil', 'utf8');

        const badVariant = Math.floor(rand() * 7);
        let res;
        if (badVariant === 0) {
          res = healEmptySwarmBuiltinChecksum({ swarmDir: path.join(swarmBoardDir, '..', 'other'), logger });
        } else if (badVariant === 1) {
          res = healEmptySwarmBuiltinChecksum({
            swarmDir: path.join(root, 'not-builtin', 'plugins', 'swarm', 'sidecars', 'swarm_board'),
            logger,
          });
        } else if (badVariant === 2) {
          res = healEmptySwarmBuiltinChecksum({ builtinDir: evilDir, logger });
        } else if (badVariant === 3) {
          res = healEmptySwarmBuiltinChecksum({
            builtinDir,
            swarmDir: path.join(evilDir, 'plugins', 'swarm', 'sidecars', 'swarm_board'),
            logger,
          });
        } else if (badVariant === 4) {
          res = healEmptySwarmBuiltinChecksum({ swarmDir: `${swarmBoardDir}\0evil`, logger });
        } else if (badVariant === 5) {
          fs.rmSync(checksumPath, { force: true });
          fs.mkdirSync(checksumPath, { recursive: true });
          res = healEmptySwarmBuiltinChecksum({ swarmDir: swarmBoardDir, logger });
        } else {
          fs.rmSync(checksumPath, { force: true });
          let symlinkCreated = false;
          try {
            fs.symlinkSync(outsideChecksum, checksumPath);
            symlinkCreated = true;
          } catch {
            // Windows 无管理员权限时回退为非 string 类型输入验证
            res = healEmptySwarmBuiltinChecksum({ swarmDir: 12345, logger });
          }
          if (symlinkCreated) {
            res = healEmptySwarmBuiltinChecksum({ swarmDir: swarmBoardDir, logger });
          }
        }
        assert.equal(res.healed, false, `seed=${seed} adversarial variant=${badVariant} must be rejected`);
        assert.equal(fs.existsSync(evilChecksum), true, `seed=${seed} evilChecksum must never be touched`);
      }

      assert.equal(fs.existsSync(keepInBuiltin), true, `seed=${seed} keepInBuiltin must remain`);
      assert.equal(fs.existsSync(outsideChecksum), true, `seed=${seed} outsideChecksum must remain`);
      assert.equal(fs.existsSync(appChecksum), true, `seed=${seed} appChecksum must remain`);
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  }
});

test('item:44 Sidecar 集成回归：空 swarm_board 启动自愈清理 builtin/.checksum，非空保留', async () => {
  const { outPath: bundlePath } = buildGeminekoBundle();
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'gk-item44-srv-'));
  try {
    const appDataDir = path.join(root, 'antigravity');
    const builtinDir = path.join(appDataDir, 'builtin');
    const swarmBoardDir = path.join(builtinDir, 'plugins', 'swarm', 'sidecars', 'swarm_board');
    const checksumPath = path.join(builtinDir, '.checksum');
    fs.mkdirSync(swarmBoardDir, { recursive: true });
    fs.writeFileSync(checksumPath, 'stale-checksum', 'utf8');

    // 1. 空 swarm_board 启动 Sidecar -> 自动清理 .checksum
    const srv1 = await createHiveSidecarServer({
      port: 0,
      bundlePath,
      swarmDir: swarmBoardDir,
      appDataDirs: [appDataDir],
      themeConfigPath: path.join(root, 'theme-config.json'),
      runtimeEndpointPath: path.join(root, 'runtime-endpoint.json'),
      autoHealNativePatch: true,
      enableCdp: false,
    });
    await srv1.close();
    assert.equal(fs.existsSync(checksumPath), false, '空 swarm_board 启动 Sidecar 应清理 builtin/.checksum');

    // 2. 重建完整原生文件后再次写入 .checksum -> 绝不误删
    fs.writeFileSync(path.join(swarmBoardDir, 'index.html'), ORIG_INDEX_HTML, 'utf8');
    fs.writeFileSync(path.join(swarmBoardDir, 'main.mjs'), ORIG_MAIN_MJS, 'utf8');
    fs.writeFileSync(checksumPath, 'valid-checksum', 'utf8');

    const srv2 = await createHiveSidecarServer({
      port: 0,
      bundlePath,
      swarmDir: swarmBoardDir,
      appDataDirs: [appDataDir],
      themeConfigPath: path.join(root, 'theme-config.json'),
      runtimeEndpointPath: path.join(root, 'runtime-endpoint.json'),
      autoHealNativePatch: true,
      enableCdp: false,
    });
    await srv2.close();
    assert.equal(fs.existsSync(checksumPath), true, '非空 swarm_board 绝不可误删 builtin/.checksum');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('item:44 + 2.39.0 兜底回归：openNativeSidecarWorkshop("store") 找不到原生 Swarm 时严禁自动 window.open，仅展示应用内中文指引', async () => {
  const themeSnippet = buildHostThemeRuntimeSnippet();
  const domById = new Map();
  const makeEl = (tag) => {
    const listeners = new Map();
    const el = {
      tagName: String(tag || 'div').toUpperCase(),
      style: {},
      dataset: {},
      children: [],
      classList: {
        _set: new Set(),
        add(...c) { for (const x of c) this._set.add(x); },
        remove(...c) { for (const x of c) this._set.delete(x); },
        contains(c) { return this._set.has(c); },
      },
      _id: '',
      _innerHTML: '',
      set id(v) {
        this._id = String(v || '');
        if (this._id) domById.set(this._id, this);
      },
      get id() { return this._id; },
      set innerHTML(v) { this._innerHTML = String(v || ''); },
      get innerHTML() { return this._innerHTML; },
      setAttribute() {},
      removeAttribute() {},
      getAttribute() { return ''; },
      appendChild(child) {
        this.children.push(child);
        if (child?.id) domById.set(child.id, child);
        return child;
      },
      remove() {
        if (this._id) domById.delete(this._id);
      },
      closest() { return null; },
      querySelector() { return null; },
      querySelectorAll() { return []; },
      addEventListener(ev, fn) {
        if (!listeners.has(ev)) listeners.set(ev, []);
        listeners.get(ev).push(fn);
      },
      dispatchEvent(ev) {
        for (const fn of listeners.get(ev.type) || []) fn(ev);
      },
    };
    return el;
  };

  const doc = {
    documentElement: makeEl('html'),
    body: makeEl('body'),
    head: makeEl('head'),
    createElement: (tag) => makeEl(tag),
    getElementById: (id) => domById.get(id) || null,
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener: () => {},
    removeEventListener: () => {},
  };

  const openedCalls = [];
  const timeouts = new Set();
  const sandbox = {
    window: {
      innerWidth: 1280,
      innerHeight: 800,
      location: { href: 'http://localhost/', pathname: '/' },
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => {},
      matchMedia: () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }),
      open: (url, target, features) => {
        openedCalls.push({ url, target, features });
      },
    },
    document: doc,
    navigator: { language: 'zh-CN' },
    localStorage: { getItem: () => null, setItem: () => {} },
    sessionStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
    MutationObserver: class { observe() {} disconnect() {} },
    requestAnimationFrame: () => 1,
    cancelAnimationFrame: () => {},
    setTimeout: (fn, ms) => {
      const id = setTimeout(fn, Math.min(ms, 2));
      timeouts.add(id);
      return id;
    },
    clearTimeout: (id) => {
      timeouts.delete(id);
      clearTimeout(id);
    },
    setInterval: () => 0,
    clearInterval: () => {},
    URL,
    fetch: () => Promise.resolve({ ok: true, json: async () => ({}) }),
  };
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(`${themeSnippet}; this.__initTheme = initHostThemeSuite;`, sandbox);

  let themeApi = null;
  try {
    themeApi = sandbox.__initTheme({
      server: 'http://127.0.0.1:44123',
      token: 'tok-item44',
      initialConfig: { enabled: true },
      getActivity: () => ({ role: 'neon', active: false, phase: 'idle' }),
    });

    await themeApi.openNativeSidecarWorkshop('store');

    assert.equal(domById.get('gemineko-home-workshop'), undefined, '绝不可创建已淘汰的 #gemineko-home-workshop');
    assert.equal(openedCalls.length, 0, '未主动点击浏览器打开按钮时，绝不可自动调用 window.open 弹出外部网页');

    const guide = domById.get('gemineko-sidecar-guide');
    assert.ok(guide, '应显示 #gemineko-sidecar-guide 应用内提示卡片');
    assert.match(guide.innerHTML, /Swarm/);
    assert.match(guide.innerHTML, /重启 Antigravity/);
    assert.match(guide.innerHTML, /data-guide-open-panel="1"/);

    // 仅当用户显式主动点击卡片内“在浏览器打开”按钮时才允许调用 window.open
    guide.dispatchEvent({
      type: 'click',
      target: {
        closest: (sel) => (sel === '[data-guide-open-panel]' ? {} : null),
      },
    });
    assert.equal(openedCalls.length, 1, '用户主动点击“在浏览器打开”按钮才触发 window.open');
    assert.match(openedCalls[0].url, /^http:\/\/127\.0\.0\.1:44123\/\?embed=workshop&tab=store/);

    // window.open 抛异常时绝不向上抛出，且引导卡片仍正常显示
    sandbox.window.open = () => {
      throw new Error('popup blocked');
    };
    await assert.doesNotReject(() => themeApi.openNativeSidecarWorkshop('store'));
    assert.equal(openedCalls.length, 1);
    assert.ok(domById.get('gemineko-sidecar-guide'));
  } finally {
    try { themeApi?.unmount(); } catch {}
    for (const id of timeouts) clearTimeout(id);
  }
});

function createPropPrng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

test('属性测试（>=100 组）：openNativeSidecarWorkshop 无论入口缺失或配置变化，绝不自动调用 window.open 弹出外部浏览器', async () => {
  const themeSnippet = buildHostThemeRuntimeSnippet();
  const prng = createPropPrng(0x2390cafe);
  const tabPool = ['hive', 'store', 'widgets', 'workshop', 'achievements', '', 'unknown-tab', 'STORE'];

  const domById = new Map();
  const makeEl = (tag) => {
    const listeners = new Map();
    const el = {
      tagName: String(tag || 'div').toUpperCase(),
      style: {},
      dataset: {},
      children: [],
      classList: {
        _set: new Set(),
        add(...c) { for (const x of c) this._set.add(x); },
        remove(...c) { for (const x of c) this._set.delete(x); },
        contains(c) { return this._set.has(c); },
      },
      _id: '',
      _innerHTML: '',
      set id(v) {
        this._id = String(v || '');
        if (this._id) domById.set(this._id, this);
      },
      get id() { return this._id; },
      set innerHTML(v) { this._innerHTML = String(v || ''); },
      get innerHTML() { return this._innerHTML; },
      setAttribute() {},
      removeAttribute() {},
      getAttribute() { return ''; },
      appendChild(child) {
        this.children.push(child);
        if (child?.id) domById.set(child.id, child);
        return child;
      },
      remove() {
        if (this._id) domById.delete(this._id);
      },
      closest() { return null; },
      querySelector() { return null; },
      querySelectorAll() { return []; },
      addEventListener(ev, fn) {
        if (!listeners.has(ev)) listeners.set(ev, []);
        listeners.get(ev).push(fn);
      },
      dispatchEvent(ev) {
        for (const fn of listeners.get(ev.type) || []) fn(ev);
      },
    };
    return el;
  };

  const doc = {
    documentElement: makeEl('html'),
    body: makeEl('body'),
    head: makeEl('head'),
    createElement: (tag) => makeEl(tag),
    getElementById: (id) => domById.get(id) || null,
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener: () => {},
    removeEventListener: () => {},
  };

  const openedCalls = [];
  const timeouts = new Set();
  const sandbox = {
    window: {
      innerWidth: 1920,
      innerHeight: 1080,
      location: { href: 'https://127.0.0.1:28513/', pathname: '/' },
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => {},
      matchMedia: () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }),
      open: (url, target, features) => {
        openedCalls.push({ url, target, features });
      },
    },
    document: doc,
    navigator: { language: 'zh-CN' },
    localStorage: { getItem: () => null, setItem: () => {} },
    sessionStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
    MutationObserver: class { observe() {} disconnect() {} },
    requestAnimationFrame: () => 1,
    cancelAnimationFrame: () => {},
    setTimeout: (fn, ms) => {
      const id = setTimeout(fn, Math.min(ms, 1));
      timeouts.add(id);
      return id;
    },
    clearTimeout: (id) => {
      timeouts.delete(id);
      clearTimeout(id);
    },
    setInterval: () => 0,
    clearInterval: () => {},
    URL,
    fetch: () => Promise.resolve({ ok: true, json: async () => ({}) }),
  };
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(`${themeSnippet}; this.__initTheme = initHostThemeSuite;`, sandbox);

  let themeApi = null;
  try {
    themeApi = sandbox.__initTheme({
      server: 'http://127.0.0.1:48172',
      token: 'tok-prop-no-winopen',
      initialConfig: { enabled: true },
      getActivity: () => ({ role: 'neon', active: false, phase: 'idle' }),
    });

    for (let trial = 0; trial < 105; trial++) {
      const tab = tabPool[Math.floor(prng() * tabPool.length)];
      const routes = ['/', '/?project=fdd4d891', '/customizations', '/customizations/installed'];
      sandbox.window.location.pathname = routes[Math.floor(prng() * routes.length)].split('?')[0];
      await themeApi.openNativeSidecarWorkshop(tab);
      assert.equal(openedCalls.length, 0, `seed trial=${trial}, tab=${tab} 绝不可自动调用 window.open`);
      assert.equal(domById.get('gemineko-home-workshop'), undefined, `trial=${trial} 不应回退旧白框`);
      assert.ok(domById.get('gemineko-sidecar-guide'), `trial=${trial} 应保留应用内引导`);
    }
  } finally {
    try { themeApi?.unmount(); } catch {}
    for (const id of timeouts) clearTimeout(id);
  }
});

test('属性测试（>=100 组）：覆盖 Antigravity 2.39.0 三点菜单/子菜单/汉化标签与 Hbe resize 刷新，100% 在应用内直开原生 Swarm', async () => {
  const themeSnippet = buildHostThemeRuntimeSnippet();
  const prng = createPropPrng(0x2390beef);
  const tabPairs = [
    ['store', 'store'],
    ['widgets', 'widgets'],
    ['achievements', 'widgets'],
    ['workshop', 'workshop'],
    ['hive', 'hive'],
  ];
  const submenuLabels = ['猫窝插件', 'Plugins', '插件'];
  const swarmLabels = ['哈基米蜂巢', 'Swarm', '基米窝 · Swarm'];
  const moreAriaLabels = ['更多爪印操作', 'More actions'];
  const routePool = ['/', '/?project=fdd4d891', '/c/82032a77', '/customizations/installed'];

  for (let trial = 0; trial < 110; trial++) {
    const [inputTab, expectedTab] = tabPairs[Math.floor(prng() * tabPairs.length)];
    const submenuLabel = submenuLabels[Math.floor(prng() * submenuLabels.length)];
    const swarmLabel = swarmLabels[Math.floor(prng() * swarmLabels.length)];
    const moreAria = moreAriaLabels[Math.floor(prng() * moreAriaLabels.length)];
    const route = routePool[Math.floor(prng() * routePool.length)];
    const alreadyOpen = prng() < 0.2;
    const needsResizePulse = prng() < 0.7;

    let currentPath = route.split('?')[0];
    let moreMenuOpen = false;
    let pluginsSubmenuOpen = false;
    let sidePanelMounted = alreadyOpen;
    let slotVisible = alreadyOpen;
    const postedMessages = [];
    const openedCalls = [];
    const domById = new Map();

    const makeMockDomEl = (tag, opts = {}) => {
      const attrs = new Map(Object.entries(opts.attrs || {}));
      const listeners = new Map();
      const el = {
        tagName: String(tag || 'div').toUpperCase(),
        style: {},
        dataset: {},
        children: opts.children || [],
        offsetParent: opts.inMenu ? null : {},
        _id: opts.id || '',
        _innerHTML: '',
        textContent: opts.text || '',
        src: attrs.get('src') || '',
        classList: {
          _set: new Set(),
          add(...c) { for (const x of c) this._set.add(x); },
          remove(...c) { for (const x of c) this._set.delete(x); },
          contains(c) { return this._set.has(c); },
        },
        set id(v) {
          this._id = String(v || '');
          if (this._id) domById.set(this._id, this);
        },
        get id() { return this._id; },
        set innerHTML(v) { this._innerHTML = String(v || ''); },
        get innerHTML() { return this._innerHTML; },
        setAttribute(k, v) { attrs.set(k, String(v)); },
        removeAttribute(k) { attrs.delete(k); },
        getAttribute(k) {
          if (k === 'data-visible' && el === swarmSlotEl) return slotVisible ? 'true' : 'false';
          return attrs.has(k) ? attrs.get(k) : '';
        },
        matches(sel) {
          return sel.split(',').some((part) => {
            const p = part.trim();
            if (p === '[role="menuitem"]') return attrs.get('role') === 'menuitem';
            if (p === '[data-sidecar-id="swarm/swarm_board"]') return attrs.get('data-sidecar-id') === 'swarm/swarm_board';
            if (p === 'aside.bg-sidebar') return false;
            return false;
          });
        },
        closest(sel) {
          if (opts.inMenu && (sel.includes('[role="menu"]') || sel.includes('.agy-overlay'))) return {};
          if (sel === '[data-testid="sidecar-iframe-slot"]' && el === swarmIframeEl) return swarmSlotEl;
          if (sel.includes('[data-sidecar-id="swarm/swarm_board"]') && attrs.get('data-sidecar-id') === 'swarm/swarm_board') return el;
          return null;
        },
        querySelector() { return null; },
        querySelectorAll() { return []; },
        getBoundingClientRect() {
          if (el === swarmIframeEl) {
            return slotVisible ? { left: 1700, top: 46, width: 800, height: 1200 } : { left: 0, top: 0, width: 0, height: 0 };
          }
          return opts.rect || { left: 2100, top: 16, width: 160, height: 28 };
        },
        scrollIntoView() {},
        focus() {},
        click() { opts.onClick?.(); },
        appendChild(child) {
          this.children.push(child);
          if (child?.id) domById.set(child.id, child);
          return child;
        },
        remove() { if (this._id) domById.delete(this._id); },
        getContext() { return null; },
        addEventListener(ev, fn) {
          if (!listeners.has(ev)) listeners.set(ev, []);
          listeners.get(ev).push(fn);
        },
        dispatchEvent(ev) {
          for (const fn of listeners.get(ev.type) || []) fn(ev);
          opts.onEvent?.(ev);
        },
        contentWindow: opts.contentWindow || null,
      };
      return el;
    };

    const newConvoBtn = makeMockDomEl('a', {
      attrs: { 'data-testid': 'new-conversation-button' },
      rect: { left: 12, top: 46, width: 220, height: 35 },
      onClick: () => { currentPath = '/'; },
    });

    const moreActionsBtn = makeMockDomEl('button', {
      attrs: { 'data-testid': 'titlebar-more-actions', 'aria-label': moreAria, 'aria-haspopup': 'menu' },
      rect: { left: 1700, top: 11, width: 28, height: 28 },
      onClick: () => { moreMenuOpen = true; },
    });

    const pluginsSubTrigger = makeMockDomEl('div', {
      text: submenuLabel,
      inMenu: true,
      attrs: { role: 'menuitem', 'data-testid': 'plugins-submenu-trigger' },
      rect: { left: 1600, top: 54, width: 160, height: 28 },
      onEvent: (ev) => {
        if (ev?.type === 'keydown' && ev.key === 'ArrowRight') pluginsSubmenuOpen = true;
        if (ev?.type === 'pointerover' || ev?.type === 'mouseover') pluginsSubmenuOpen = true;
      },
      onClick: () => { pluginsSubmenuOpen = true; },
    });

    const swarmMenuItem = makeMockDomEl('div', {
      text: swarmLabel,
      inMenu: true,
      attrs: { role: 'menuitem', 'data-testid': 'plugins-submenu-item', 'data-sidecar-id': 'swarm/swarm_board' },
      rect: { left: 1440, top: 180, width: 150, height: 28 },
      onClick: () => {
        sidePanelMounted = true;
        if (!needsResizePulse) slotVisible = true;
      },
    });

    const swarmSlotEl = makeMockDomEl('div', {
      attrs: { 'data-testid': 'sidecar-iframe-slot', 'data-sidecar-id': 'swarm/swarm_board' },
    });
    const swarmIframeEl = makeMockDomEl('iframe', {
      attrs: { 'data-testid': 'sidecar-iframe', src: 'plugin://swarm--swarm_board-48287/?token=t1', title: '哈基米蜂巢' },
      contentWindow: {
        postMessage: (msg, origin) => postedMessages.push({ msg, origin }),
      },
    });
    const sidePanelBodyEl = makeMockDomEl('div', { attrs: { 'data-side-panel-body': 'true' } });

    const querySelectorAllFn = (sel) => {
      if (sel.includes('sidecar-iframe')) return [swarmIframeEl];
      if (sel.includes('titlebar-more-actions')) {
        return /\/customizations(?:\/|$)/i.test(currentPath) ? [] : [moreActionsBtn];
      }
      if (sel === '[data-testid="plugins-submenu-trigger"]') {
        return moreMenuOpen ? [pluginsSubTrigger] : [];
      }
      if (sel.includes('plugins-submenu-item') || sel.includes('swarm/swarm_board')) {
        return pluginsSubmenuOpen ? [swarmMenuItem] : [];
      }
      return [];
    };

    const querySelectorFn = (sel) => {
      if (sel === '[data-testid="new-conversation-button"]') return newConvoBtn;
      if (sel === '[data-testid="plugins-submenu-trigger"]') return moreMenuOpen ? pluginsSubTrigger : null;
      if (sel === '[data-testid="sidecar-iframe-slot"][data-sidecar-id="swarm/swarm_board"]') return swarmSlotEl;
      if (sel === '[data-side-panel-body]') return sidePanelMounted ? sidePanelBodyEl : null;
      return null;
    };

    const windowListeners = new Map();
    const doc = {
      documentElement: makeMockDomEl('html'),
      body: makeMockDomEl('body'),
      head: makeMockDomEl('head'),
      createElement: (tag) => makeMockDomEl(tag),
      getElementById: (id) => domById.get(id) || null,
      querySelector: querySelectorFn,
      querySelectorAll: querySelectorAllFn,
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => {},
    };

    const timeouts = new Set();
    const sandbox = {
      window: {
        innerWidth: 1920,
        innerHeight: 1080,
        location: {
          get href() { return `https://127.0.0.1:28513${currentPath}`; },
          get pathname() { return currentPath; },
        },
        addEventListener: (ev, fn) => {
          if (!windowListeners.has(ev)) windowListeners.set(ev, []);
          windowListeners.get(ev).push(fn);
        },
        removeEventListener: () => {},
        dispatchEvent: (ev) => {
          if (ev?.type === 'resize' && sidePanelMounted) {
            slotVisible = true;
          }
          for (const fn of windowListeners.get(ev?.type) || []) fn(ev);
        },
        matchMedia: () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }),
        open: (url, target, features) => openedCalls.push({ url, target, features }),
      },
      document: doc,
      navigator: { language: 'zh-CN' },
      localStorage: { getItem: () => null, setItem: () => {} },
      sessionStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
      MutationObserver: class { observe() {} disconnect() {} },
      Event: class { constructor(type) { this.type = type; } },
      PointerEvent: class { constructor(type, init) { this.type = type; Object.assign(this, init); } },
      MouseEvent: class { constructor(type, init) { this.type = type; Object.assign(this, init); } },
      KeyboardEvent: class { constructor(type, init) { this.type = type; Object.assign(this, init); } },
      requestAnimationFrame: () => 1,
      cancelAnimationFrame: () => {},
      setTimeout: (fn, ms) => {
        const id = setTimeout(fn, Math.min(ms, 2));
        timeouts.add(id);
        return id;
      },
      clearTimeout: (id) => {
        timeouts.delete(id);
        clearTimeout(id);
      },
      setInterval: () => 0,
      clearInterval: () => {},
      URL,
      fetch: () => Promise.resolve({ ok: true, json: async () => ({}) }),
    };
    sandbox.globalThis = sandbox;
    vm.createContext(sandbox);
    vm.runInContext(`${themeSnippet}; this.__initTheme = initHostThemeSuite;`, sandbox);

    let themeApi = null;
    try {
      themeApi = sandbox.__initTheme({
        server: 'http://127.0.0.1:48172',
        token: 'tok-239-prop',
        initialConfig: { enabled: true },
        getActivity: () => ({ role: 'neon', active: false, phase: 'idle' }),
      });

      await themeApi.openNativeSidecarWorkshop(inputTab);

      assert.equal(openedCalls.length, 0, `trial=${trial} 2.39.0 命中原生 Swarm 后绝不能调 window.open`);
      assert.equal(slotVisible, true, `trial=${trial} 2.39.0 sidecar-iframe 应在应用内可见`);
      assert.equal(domById.get('gemineko-sidecar-guide'), undefined, `trial=${trial} 成功打开后不应显示错误引导`);
      assert.equal(domById.get('gemineko-home-workshop'), undefined, `trial=${trial} 绝不应开启旧白色抽屉`);
      const wsMsg = postedMessages.find((m) => m.msg?.type === 'gemineko:open-workshop');
      assert.ok(wsMsg, `trial=${trial} 应向 swarm_board iframe 发送 open-workshop 消息`);
      assert.equal(wsMsg.msg.tab, expectedTab);
    } finally {
      try { themeApi?.unmount(); } catch {}
      for (const id of timeouts) clearTimeout(id);
    }
  }
});
