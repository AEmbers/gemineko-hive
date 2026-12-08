import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  LIFECYCLE_TOOLS,
  MOBILE_BRIDGE_TOOLS,
  buildAntigravityRestartScript,
  createLifecycleToolsHandler,
  isSensitiveCredentialKey,
  resolveSidecarEntryPath,
  sanitizeEndpointForMcpOutput,
  validateLifecycleToolArgs,
} from '../src/mcp/lifecycle-tools.mjs';
import { createThemeStudioHandler } from '../src/mcp/theme-studio-server.mjs';
import { resolveAntigravityExecutablePath } from '../src/sidecar/desktop-control.mjs';
import { createHiveSidecarServer } from '../src/sidecar/server.mjs';

/**
 * 确定性 Mulberry32 PRNG（用于可复现的属性测试）。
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

function pickRandom(rng, arr) {
  return arr[Math.floor(rng() * arr.length)];
}

function randomSecret(rng, idx) {
  const alphabet = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let body = '';
  for (let i = 0; i < 18; i += 1) {
    body += alphabet[Math.floor(rng() * alphabet.length)];
  }
  return `sec_${idx}_${body}`;
}

function makeSandbox() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'gemineko-mcp-lifecycle-'));
  const homeDir = path.join(root, 'home');
  const localAppData = path.join(homeDir, 'AppData', 'Local');
  const pluginRoot = path.join(root, 'plugin-repo');
  const fallbackPluginRoot = path.join(homeDir, '.gemini', 'config', 'plugins', 'gemineko-hive');
  const endpointPath = path.join(homeDir, '.gemini', 'antigravity', 'sidecar_data', 'gemineko-hive', 'runtime-endpoint.json');
  const antigravityDir = path.join(localAppData, 'Programs', 'antigravity');
  const exePath = path.join(antigravityDir, 'Antigravity.exe');

  fs.mkdirSync(path.join(pluginRoot, 'sidecars', 'hive_board'), { recursive: true });
  fs.mkdirSync(path.join(fallbackPluginRoot, 'sidecars', 'hive_board'), { recursive: true });
  fs.mkdirSync(path.dirname(endpointPath), { recursive: true });
  fs.mkdirSync(antigravityDir, { recursive: true });

  const primaryEntry = path.join(pluginRoot, 'sidecars', 'hive_board', 'main.mjs');
  const fallbackEntry = path.join(fallbackPluginRoot, 'sidecars', 'hive_board', 'main.mjs');
  fs.writeFileSync(primaryEntry, '// mock primary sidecar entry\n', 'utf8');
  fs.writeFileSync(fallbackEntry, '// mock fallback sidecar entry\n', 'utf8');
  fs.writeFileSync(exePath, 'MZ-mock-antigravity', 'utf8');

  return {
    root,
    homeDir,
    localAppData,
    pluginRoot,
    fallbackPluginRoot,
    primaryEntry,
    fallbackEntry,
    endpointPath,
    antigravityDir,
    exePath,
  };
}

test('pure validators & path resolvers enforce bounds, defaults, and exe overrides', () => {
  assert.equal(LIFECYCLE_TOOLS.length, 2);
  assert.deepEqual(
    LIFECYCLE_TOOLS.map((t) => t.name),
    ['sidecar_ensure_running', 'antigravity_restart'],
  );

  // sidecar_ensure_running 默认值与边界
  const sDefault = validateLifecycleToolArgs('sidecar_ensure_running', {});
  assert.deepEqual(sDefault, {
    ok: true,
    toolName: 'sidecar_ensure_running',
    args: { forceRestart: false, timeoutMs: 8000 },
  });
  assert.equal(validateLifecycleToolArgs('sidecar_ensure_running', { timeoutMs: 1000 }).ok, true);
  assert.equal(validateLifecycleToolArgs('sidecar_ensure_running', { timeoutMs: 30000 }).ok, true);
  assert.equal(validateLifecycleToolArgs('sidecar_ensure_running', { timeoutMs: 999 }).ok, false);
  assert.equal(validateLifecycleToolArgs('sidecar_ensure_running', { timeoutMs: 30001 }).ok, false);
  assert.equal(validateLifecycleToolArgs('sidecar_ensure_running', { timeoutMs: Number.NaN }).ok, false);
  assert.equal(validateLifecycleToolArgs('sidecar_ensure_running', { forceRestart: 'true' }).ok, false);
  assert.equal(validateLifecycleToolArgs('sidecar_ensure_running', 'bad-args').ok, false);

  // antigravity_restart 默认值与边界
  const aDefault = validateLifecycleToolArgs('antigravity_restart', {});
  assert.deepEqual(aDefault, {
    ok: true,
    toolName: 'antigravity_restart',
    args: { mode: 'ensure_running', confirm: false, delayMs: 1500 },
  });
  assert.equal(validateLifecycleToolArgs('antigravity_restart', { mode: 'restart', confirm: true, delayMs: 500 }).ok, true);
  assert.equal(validateLifecycleToolArgs('antigravity_restart', { mode: 'restart', confirm: true, delayMs: 10000 }).ok, true);
  assert.equal(validateLifecycleToolArgs('antigravity_restart', { mode: 'restart', confirm: true, delayMs: 499 }).ok, false);
  assert.equal(validateLifecycleToolArgs('antigravity_restart', { mode: 'restart', confirm: true, delayMs: 10001 }).ok, false);
  assert.equal(validateLifecycleToolArgs('antigravity_restart', { mode: 'kill_all' }).ok, false);

  // 路径解析优先级：当前插件根目录 > 全局插件安装目录
  const sb = makeSandbox();
  try {
    assert.equal(
      resolveSidecarEntryPath({ pluginRoot: sb.pluginRoot, homeDir: sb.homeDir }),
      sb.primaryEntry,
    );
    fs.unlinkSync(sb.primaryEntry);
    assert.equal(
      resolveSidecarEntryPath({ pluginRoot: sb.pluginRoot, homeDir: sb.homeDir }),
      sb.fallbackEntry,
    );
    fs.unlinkSync(sb.fallbackEntry);
    assert.equal(
      resolveSidecarEntryPath({ pluginRoot: sb.pluginRoot, homeDir: sb.homeDir }),
      '',
    );

    // Antigravity.exe 路径解析与 ANTIGRAVITY_EXE_PATH 覆盖
    assert.equal(
      resolveAntigravityExecutablePath({
        platform: 'win32',
        homeDir: sb.homeDir,
        localAppData: sb.localAppData,
        env: { LOCALAPPDATA: sb.localAppData },
      }),
      sb.exePath,
    );
    const customExe = path.join(sb.root, 'custom', 'Antigravity.exe');
    assert.equal(
      resolveAntigravityExecutablePath({
        platform: 'win32',
        homeDir: sb.homeDir,
        localAppData: sb.localAppData,
        env: { LOCALAPPDATA: sb.localAppData, ANTIGRAVITY_EXE_PATH: customExe },
      }),
      path.resolve(customExe),
    );
  } finally {
    fs.rmSync(sb.root, { recursive: true, force: true });
  }

  const winScript = buildAntigravityRestartScript({ platform: 'win32' });
  assert.ok(winScript.includes('taskkill'));
  assert.ok(winScript.includes('Antigravity.exe'));
  assert.ok(winScript.includes('spawn(exePath'));
});

test('PBT #1 (150 seeds): sanitizeEndpointForMcpOutput never leaks token across arbitrary nesting & key casing (Issue #68)', () => {
  const seed = 20261207;
  const rng = createPrng(seed);
  const tokenKeys = [
    'token',
    'Token',
    'TOKEN',
    'ToKeN',
    'sidecarToken',
    'sidecar_token',
    'SIDECAR_TOKEN',
    'x-sidecar-token',
    'X-Sidecar-Token',
    'X_SIDECAR_TOKEN',
    'accessToken',
    'access_token',
    'authToken',
    'secret',
    'SECRET_KEY',
    'apiKey',
    'api_key',
    'password',
    'privateKeyPem',
    'Authorization',
    'Cookie',
  ];

  function collectAllKeys(node, out = []) {
    if (!node || typeof node !== 'object') return out;
    if (Array.isArray(node)) {
      for (const item of node) collectAllKeys(item, out);
      return out;
    }
    for (const [k, v] of Object.entries(node)) {
      out.push(k);
      collectAllKeys(v, out);
    }
    return out;
  }

  for (let i = 0; i < 150; i += 1) {
    const secretA = randomSecret(rng, i * 3 + 1);
    const secretB = randomSecret(rng, i * 3 + 2);
    const secretC = randomSecret(rng, i * 3 + 3);
    const port = 10000 + Math.floor(rng() * 50000);
    const pid = 100 + Math.floor(rng() * 90000);

    const k1 = pickRandom(rng, tokenKeys);
    const k2 = pickRandom(rng, tokenKeys);
    const k3 = pickRandom(rng, tokenKeys);
    const k4 = pickRandom(rng, tokenKeys);

    const payload = {
      ok: true,
      pid,
      port,
      url: `http://127.0.0.1:${port}`,
      [k1]: secretA,
      nested: {
        ok: true,
        [k2]: secretB,
        deeper: [
          { label: 'safe', [k3]: secretC },
          `http://127.0.0.1:${port}/api/state?token=${secretA}`,
        ],
      },
      extra: {
        message: `connected with token=${secretB} and raw ${secretC}`,
        [k4]: { value: secretA },
      },
    };

    const sanitized = sanitizeEndpointForMcpOutput(payload, {
      knownSecrets: [secretA, secretB, secretC],
    });
    const serialized = JSON.stringify(sanitized);
    const survivingKeys = collectAllKeys(sanitized);

    for (const secret of [secretA, secretB, secretC]) {
      assert.equal(
        serialized.includes(secret),
        false,
        `seed=${seed} iter=${i} leaked secret in output: ${serialized}`,
      );
    }
    for (const k of survivingKeys) {
      assert.equal(
        isSensitiveCredentialKey(k),
        false,
        `seed=${seed} iter=${i} kept sensitive key "${k}"`,
      );
    }
    assert.equal(sanitized.ok, true, `seed=${seed} iter=${i} altered ok`);
    assert.equal(sanitized.pid, pid, `seed=${seed} iter=${i} altered pid`);
    assert.equal(sanitized.port, port, `seed=${seed} iter=${i} altered port`);
    assert.equal(sanitized.url, `http://127.0.0.1:${port}`, `seed=${seed} iter=${i} altered url`);
  }
});

test('PBT #2 (150 seeds): antigravity_restart with mode="restart" and confirm!==true is 100% blocked (Issue #68)', async () => {
  const seed = 6800150;
  const rng = createPrng(seed);
  const sb = makeSandbox();
  let spawnCalls = 0;

  const handler = createLifecycleToolsHandler({
    homeDir: sb.homeDir,
    localAppData: sb.localAppData,
    platform: 'win32',
    env: { LOCALAPPDATA: sb.localAppData },
    spawnImpl: () => {
      spawnCalls += 1;
      return { pid: 9999, unref() {} };
    },
    isRunningImpl: async () => true,
  });

  const nonTrueValues = [
    undefined,
    null,
    false,
    0,
    1,
    -1,
    '',
    'true',
    'TRUE',
    'yes',
    '1',
    [],
    {},
    { confirm: true },
  ];

  try {
    for (let i = 0; i < 150; i += 1) {
      const badConfirm = pickRandom(rng, nonTrueValues);
      const delayMs = 500 + Math.floor(rng() * 9500);
      const rawArgs = { mode: 'restart', delayMs };
      if (badConfirm !== undefined) {
        rawArgs.confirm = badConfirm;
      }

      const vRes = validateLifecycleToolArgs('antigravity_restart', rawArgs);
      assert.equal(vRes.ok, false, `seed=${seed} iter=${i} validator failed to block confirm=${String(badConfirm)}`);
      assert.equal(vRes.blocked, true, `seed=${seed} iter=${i} missing blocked=true`);
      assert.equal(vRes.reason, 'CONFIRM_REQUIRED', `seed=${seed} iter=${i} wrong reason`);

      const callRes = await handler.handleAntigravityRestart(rawArgs);
      assert.equal(callRes.ok, false, `seed=${seed} iter=${i} handler failed to block`);
      assert.equal(callRes.blocked, true, `seed=${seed} iter=${i} handler missing blocked=true`);
      assert.equal(spawnCalls, 0, `seed=${seed} iter=${i} unexpectedly spawned process`);
    }
  } finally {
    fs.rmSync(sb.root, { recursive: true, force: true });
  }
});

test('E2E mock: sidecar_ensure_running handles alreadyRunning, cold launch, forceRestart (graceful + kill fallback), and timeout without token leakage', async () => {
  const sb = makeSandbox();
  try {
    // 1. 已健康运行且 forceRestart=false：直接返回且不触发 spawn，也不泄露 token
    const secret1 = 'super-secret-sidecar-token-111';
    fs.writeFileSync(
      sb.endpointPath,
      JSON.stringify({
        origin: 'http://127.0.0.1:41234',
        port: 41234,
        pid: 4123,
        token: secret1,
        updatedAt: Date.now(),
      }),
      'utf8',
    );

    let spawnCount = 0;
    const hAlready = createLifecycleToolsHandler({
      endpointPath: sb.endpointPath,
      pluginRoot: sb.pluginRoot,
      homeDir: sb.homeDir,
      pollIntervalMs: 5,
      fetchImpl: async (url) => {
        if (String(url).endsWith('/api/health')) {
          return new Response(JSON.stringify({ ok: true }), { status: 200 });
        }
        return new Response('not found', { status: 404 });
      },
      spawnImpl: () => {
        spawnCount += 1;
        return { pid: 5555, unref() {} };
      },
    });

    const resAlready = await hAlready.handleSidecarEnsureRunning({});
    assert.deepEqual(resAlready, {
      ok: true,
      alreadyRunning: true,
      restarted: false,
      pid: 4123,
      port: 41234,
      url: 'http://127.0.0.1:41234',
    });
    assert.equal(spawnCount, 0);
    assert.equal(JSON.stringify(resAlready).includes(secret1), false);
    assert.equal('token' in resAlready, false);

    // 2. 冷启动：无 runtime-endpoint.json 时无窗分离拉起 main.mjs 并轮询 /healthz 兜底就绪
    fs.unlinkSync(sb.endpointPath);
    const secret2 = 'super-secret-sidecar-token-222';
    const spawnCalls = [];
    let unrefCalled = false;
    let pollStep = 0;

    const hCold = createLifecycleToolsHandler({
      endpointPath: sb.endpointPath,
      pluginRoot: sb.pluginRoot,
      homeDir: sb.homeDir,
      pollIntervalMs: 5,
      fetchImpl: async (url) => {
        pollStep += 1;
        if (String(url).endsWith('/api/health') || String(url).endsWith('/api/state')) {
          return new Response('not found', { status: 404 });
        }
        if (String(url).endsWith('/healthz') && pollStep >= 2) {
          return new Response(JSON.stringify({ ok: true }), { status: 200 });
        }
        throw new Error('ECONNREFUSED');
      },
      spawnImpl: (cmd, args, opts) => {
        spawnCalls.push({ cmd, args, opts });
        // 模拟子进程异步写入新 runtime-endpoint.json
        setTimeout(() => {
          fs.writeFileSync(
            sb.endpointPath,
            JSON.stringify({
              origin: 'http://127.0.0.1:42222',
              port: 42222,
              pid: 6222,
              token: secret2,
              updatedAt: Date.now(),
            }),
            'utf8',
          );
        }, 15);
        return {
          pid: 6222,
          unref() {
            unrefCalled = true;
          },
        };
      },
    });

    const resCold = await hCold.handleSidecarEnsureRunning({ timeoutMs: 3000 });
    assert.deepEqual(resCold, {
      ok: true,
      alreadyRunning: false,
      restarted: true,
      pid: 6222,
      port: 42222,
      url: 'http://127.0.0.1:42222',
    });
    assert.equal(spawnCalls.length, 1);
    assert.equal(spawnCalls[0].args[0], sb.primaryEntry);
    assert.equal(spawnCalls[0].opts.detached, true);
    assert.equal(spawnCalls[0].opts.stdio, 'ignore');
    assert.equal(spawnCalls[0].opts.windowsHide, true);
    assert.equal(unrefCalled, true);
    assert.equal(JSON.stringify(resCold).includes(secret2), false);

    // 3. forceRestart=true：先优雅请求 /api/dev/shutdown（携带 token），再拉起新版，等待旧进程下线并忽略旧 pid
    const secret3 = 'super-secret-sidecar-token-333';
    let oldAlive = true;
    let shutdownAuthHeader = '';
    const killedPids = [];

    const hForce = createLifecycleToolsHandler({
      endpointPath: sb.endpointPath,
      pluginRoot: sb.pluginRoot,
      homeDir: sb.homeDir,
      pollIntervalMs: 5,
      killProcessImpl: async (pid) => {
        killedPids.push(pid);
        oldAlive = false;
        return true;
      },
      fetchImpl: async (url, init = {}) => {
        const s = String(url);
        if (s === 'http://127.0.0.1:42222/api/dev/shutdown') {
          shutdownAuthHeader = String(init?.headers?.['x-sidecar-token'] || '');
          oldAlive = false;
          return new Response(JSON.stringify({ ok: true, shuttingDown: true }), { status: 200 });
        }
        if (s.startsWith('http://127.0.0.1:42222')) {
          if (!oldAlive) throw new Error('ECONNREFUSED');
          return new Response(JSON.stringify({ ok: true }), { status: 200 });
        }
        if (s === 'http://127.0.0.1:43333/api/health') {
          return new Response(JSON.stringify({ ok: true }), { status: 200 });
        }
        return new Response('not found', { status: 404 });
      },
      spawnImpl: () => {
        setTimeout(() => {
          fs.writeFileSync(
            sb.endpointPath,
            JSON.stringify({
              origin: 'http://127.0.0.1:43333',
              port: 43333,
              pid: 7333,
              token: secret3,
              updatedAt: Date.now() + 100,
            }),
            'utf8',
          );
        }, 15);
        return { pid: 7333, unref() {} };
      },
    });

    const resForce = await hForce.handleSidecarEnsureRunning({ forceRestart: true, timeoutMs: 3000 });
    assert.equal(shutdownAuthHeader, secret2);
    assert.equal(killedPids.length, 0);
    assert.deepEqual(resForce, {
      ok: true,
      alreadyRunning: false,
      restarted: true,
      pid: 7333,
      port: 43333,
      url: 'http://127.0.0.1:43333',
    });
    assert.equal(JSON.stringify(resForce).includes(secret2), false);
    assert.equal(JSON.stringify(resForce).includes(secret3), false);

    // 4. 超时路径返回清晰错误
    let clock = 0;
    const hTimeout = createLifecycleToolsHandler({
      endpointPath: path.join(sb.root, 'missing-endpoint.json'),
      pluginRoot: sb.pluginRoot,
      homeDir: sb.homeDir,
      pollIntervalMs: 5,
      nowFn: () => {
        clock += 400;
        return clock;
      },
      sleepFn: async () => {},
      fetchImpl: async () => {
        throw new Error('ECONNREFUSED');
      },
      spawnImpl: () => ({ pid: 8888, unref() {} }),
    });
    const resTimeout = await hTimeout.handleSidecarEnsureRunning({ timeoutMs: 1000 });
    assert.equal(resTimeout.ok, false);
    assert.match(resTimeout.error, /超时/);
  } finally {
    fs.rmSync(sb.root, { recursive: true, force: true });
  }
});

test('E2E mock: antigravity_restart handles ensure_running, restart with confirm=true, and missing binary', async () => {
  const sb = makeSandbox();
  try {
    // 1. ensure_running 且已在运行：不打断、不 spawn
    let spawnCount = 0;
    const hRunning = createLifecycleToolsHandler({
      homeDir: sb.homeDir,
      localAppData: sb.localAppData,
      platform: 'win32',
      env: { LOCALAPPDATA: sb.localAppData },
      isRunningImpl: async () => true,
      spawnImpl: () => {
        spawnCount += 1;
        return { pid: 101, unref() {} };
      },
    });
    const resAlready = await hRunning.handleAntigravityRestart({});
    assert.deepEqual(resAlready, {
      ok: true,
      running: true,
      launched: false,
      exePath: sb.exePath,
    });
    assert.equal(spawnCount, 0);

    // 2. ensure_running 且未运行：detached: true, windowsHide: false 拉起
    const launchCalls = [];
    let launchedUnref = false;
    const hLaunch = createLifecycleToolsHandler({
      homeDir: sb.homeDir,
      localAppData: sb.localAppData,
      platform: 'win32',
      env: { LOCALAPPDATA: sb.localAppData },
      isRunningImpl: async () => false,
      spawnImpl: (cmd, args, opts) => {
        launchCalls.push({ cmd, args, opts });
        return {
          pid: 202,
          unref() {
            launchedUnref = true;
          },
        };
      },
    });
    const resLaunch = await hLaunch.handleAntigravityRestart({ mode: 'ensure_running' });
    assert.deepEqual(resLaunch, {
      ok: true,
      running: true,
      launched: true,
      exePath: sb.exePath,
    });
    assert.equal(launchCalls.length, 1);
    assert.equal(launchCalls[0].cmd, sb.exePath);
    assert.equal(launchCalls[0].opts.detached, true);
    assert.equal(launchCalls[0].opts.windowsHide, false);
    assert.equal(launchedUnref, true);

    // 3. mode="restart" 且 confirm=true：调度独立后台分离脚本并立即返回
    const restartCalls = [];
    let restartUnref = false;
    const hRestart = createLifecycleToolsHandler({
      homeDir: sb.homeDir,
      localAppData: sb.localAppData,
      platform: 'win32',
      env: { LOCALAPPDATA: sb.localAppData },
      nodeExecPath: 'node',
      isRunningImpl: async () => true,
      spawnImpl: (cmd, args, opts) => {
        restartCalls.push({ cmd, args, opts });
        return {
          pid: 303,
          unref() {
            restartUnref = true;
          },
        };
      },
    });
    const resRestart = await hRestart.handleAntigravityRestart({
      mode: 'restart',
      confirm: true,
      delayMs: 2200,
    });
    assert.deepEqual(resRestart, {
      ok: true,
      scheduled: true,
      mode: 'restart',
      delayMs: 2200,
      exePath: sb.exePath,
    });
    assert.equal(restartCalls.length, 1);
    assert.equal(restartCalls[0].cmd, 'node');
    assert.equal(restartCalls[0].args[0], '-e');
    assert.equal(restartCalls[0].args[2], '2200');
    assert.equal(restartCalls[0].args[3], sb.exePath);
    assert.equal(restartCalls[0].opts.detached, true);
    assert.equal(restartCalls[0].opts.stdio, 'ignore');
    assert.equal(restartCalls[0].opts.windowsHide, true);
    assert.equal(restartUnref, true);

    // 4. 二进制缺失返回明确错误
    fs.unlinkSync(sb.exePath);
    const resMissing = await hRestart.handleAntigravityRestart({ mode: 'ensure_running' });
    assert.equal(resMissing.ok, false);
    assert.match(resMissing.error, /未找到 Antigravity/);
  } finally {
    fs.rmSync(sb.root, { recursive: true, force: true });
  }
});

test('Theme Studio MCP server integrates sidecar_ensure_running & antigravity_restart and Sidecar exposes /api/health + /api/dev/shutdown', async () => {
  const sb = makeSandbox();
  let shutdownCalledReason = '';
  let srv = null;
  try {
    srv = await createHiveSidecarServer({
      port: 0,
      disableNetwork: true,
      disableStaleCheck: true,
      runtimeEndpointPath: sb.endpointPath,
      themeConfigPath: path.join(sb.root, 'theme-config.json'),
      themePacksDir: path.join(sb.root, 'themes'),
      widgetPacksDir: path.join(sb.root, 'widgets'),
      storePath: path.join(sb.root, 'mobile-bridge.json'),
      githubCachePath: path.join(sb.root, 'github-cache.json'),
      spriteCacheDir: path.join(sb.root, 'sprite-cache'),
      quotaSnapshotPath: path.join(sb.root, 'quota-snapshot.json'),
      onShutdownRequested: (reason) => {
        shutdownCalledReason = reason;
      },
    });

    const epRaw = JSON.parse(fs.readFileSync(sb.endpointPath, 'utf8'));
    assert.ok(epRaw.token, 'real sidecar wrote runtime-endpoint token');

    // 通过 Theme Studio MCP 调用 sidecar_ensure_running 探测真实 Sidecar /api/health
    const mcp = createThemeStudioHandler({
      endpointPath: sb.endpointPath,
      themeConfigPath: path.join(sb.root, 'theme-config.json'),
      themePacksDir: path.join(sb.root, 'themes'),
      widgetsDir: path.join(sb.root, 'widgets'),
      localAppData: sb.localAppData,
      homeDir: sb.homeDir,
      platform: 'win32',
      env: { LOCALAPPDATA: sb.localAppData },
      isRunningImpl: async () => true,
    });

    assert.equal(mcp.tools.length, 14);
    assert.ok(mcp.tools.some((t) => t.name === 'mobile_rpc'));
    const ensureRes = await mcp.callTool('sidecar_ensure_running', {});
    assert.equal(ensureRes.ok, true);
    assert.equal(ensureRes.alreadyRunning, true);
    assert.equal(ensureRes.restarted, false);
    assert.equal(ensureRes.port, srv.port);
    assert.equal(ensureRes.url, srv.origin);
    assert.equal(JSON.stringify(ensureRes).includes(epRaw.token), false);

    // 验证安全拦截通过 MCP callTool 生效
    const blockedRes = await mcp.callTool('antigravity_restart', { mode: 'restart' });
    assert.equal(blockedRes.ok, false);
    assert.equal(blockedRes.blocked, true);

    // 验证 /api/health 与受鉴权保护的 /api/dev/shutdown
    const healthResp = await fetch(`${srv.origin}/api/health`);
    assert.equal(healthResp.status, 200);
    const healthJson = await healthResp.json();
    assert.equal(healthJson.ok, true);

    const unauthShutdown = await fetch(`${srv.origin}/api/dev/shutdown`, { method: 'POST' });
    assert.equal(unauthShutdown.status, 403);

    const authShutdown = await fetch(`${srv.origin}/api/dev/shutdown`, {
      method: 'POST',
      headers: { 'x-sidecar-token': epRaw.token, 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason: 'test-graceful' }),
    });
    assert.equal(authShutdown.status, 200);
    const sdJson = await authShutdown.json();
    assert.equal(sdJson.ok, true);
    assert.equal(sdJson.shuttingDown, true);
    await new Promise((r) => setTimeout(r, 120));
    assert.equal(shutdownCalledReason, 'test-graceful');
  } finally {
    if (srv) {
      await srv.close().catch(() => {});
    }
    fs.rmSync(sb.root, { recursive: true, force: true });
  }
});

// 关联 AEmbers/gemineko-app#68 真机复盘回归测试：
// Windows 重启脚本严禁带 /T（防连坐杀掉重启器自身导致只关不启），且必含单实例锁等待与交互桌面拉起校验。
test('regression (Issue #68): Windows restart script avoids /T tree-kill and includes relaunch verification', () => {
  const script = buildAntigravityRestartScript({ platform: 'win32' });
  assert.equal(script.includes('"/T"'), false, '严禁使用 taskkill /T 杀进程树');
  assert.equal(script.includes('explorer.exe'), true, '应通过 explorer.exe 在交互桌面拉起 GUI');
  assert.equal(script.includes('launchDirect'), true, '轮询未起时应具备直接拉起兜底');
});

test('mobile_rpc integrates with real Sidecar desktop->mobile routes and enforces validation & token redaction (120 PBT cases)', async () => {
  assert.equal(MOBILE_BRIDGE_TOOLS.length, 1);
  assert.equal(MOBILE_BRIDGE_TOOLS[0].name, 'mobile_rpc');

  // 参数校验边界
  assert.deepEqual(validateLifecycleToolArgs('mobile_rpc', {}), {
    ok: true,
    toolName: 'mobile_rpc',
    args: { action: 'list_devices', timeoutMs: 25000 },
  });
  assert.equal(validateLifecycleToolArgs('mobile_rpc', { action: 'call_tool' }).ok, false);
  assert.equal(validateLifecycleToolArgs('mobile_rpc', { action: 'push_apk', apkPath: 'bad.zip' }).ok, false);
  assert.equal(validateLifecycleToolArgs('mobile_rpc', { action: 'push_apk', apkPath: 'D:/a.apk', silentInstall: 'yes' }).ok, false);
  assert.equal(validateLifecycleToolArgs('mobile_rpc', { tool: 'neko_clone_action', arguments: [] }).ok, false);
  assert.equal(validateLifecycleToolArgs('mobile_rpc', { tool: 'neko_clone_action', timeoutMs: 500 }).ok, false);

  // 120 组确定性 PRNG 属性测试：随机注入 token/secret 字符串与参数组合，验证绝不泄漏真实凭据且映射完整
  const rng = createPrng(20261208);
  for (let i = 0; i < 120; i += 1) {
    const secret = randomSecret(rng, i);
    const modeRoll = rng();
    const isList = modeRoll < 0.3;
    const isPushApk = modeRoll >= 0.3 && modeRoll < 0.6;
    const reqArgs = isList
      ? { action: 'list_devices', timeoutMs: 1000 + Math.floor(rng() * 20000) }
      : isPushApk
        ? {
            action: 'push_apk',
            apkPath: `D:/build/app-${i}.apk`,
            silentInstall: rng() < 0.8,
            async: rng() < 0.5,
            timeoutMs: 2000 + Math.floor(rng() * 120000),
            deviceId: rng() < 0.5 ? `dev-${i}` : undefined,
          }
        : {
            tool: pickRandom(rng, ['neko_clone_action', 'qq_send_voice', 'device_ping']),
            arguments: { text: `hello-${i}`, nested: { xSidecarToken: secret, keep: `ok-${i}` } },
            timeoutMs: 1500 + Math.floor(rng() * 50000),
            deviceId: rng() < 0.5 ? `dev-${i}` : undefined,
          };
    const fakeHandler = createLifecycleToolsHandler({
      endpointPath: `C:/fake/ep-${i}.json`,
      existsSyncImpl: () => true,
      readFileSyncImpl: () => JSON.stringify({ url: 'http://127.0.0.1:28016', token: secret, pid: 100 + i }),
      fetchImpl: async (url, init) => {
        if (String(url).endsWith('/api/desktop/mobile/devices')) {
          return {
            ok: true,
            status: 200,
            json: async () => ({
              ok: true,
              devices: [{ deviceId: `mob-${i}`, tokenLeak: secret, note: `token=${secret}` }],
            }),
          };
        }
        const body = JSON.parse(init.body);
        if (String(url).endsWith('/api/desktop/mobile/push-apk')) {
          assert.equal(body.apkPath, reqArgs.apkPath);
          assert.equal(body.silentInstall, reqArgs.silentInstall);
          return {
            ok: true,
            status: 200,
            json: async () => ({
              ok: true,
              deviceId: body.deviceId || 'mob-default',
              downloadToken: secret,
              fileName: `app-${i}.apk`,
            }),
          };
        }
        assert.equal(body.kind, 'mcp_tool');
        assert.equal(body.toolName, reqArgs.tool);
        return {
          ok: true,
          status: 200,
          json: async () => ({
            ok: true,
            deviceId: body.deviceId || 'mob-default',
            result: { forwarded: true, secretEcho: `x-sidecar-token=${secret}`, secretKey: secret },
          }),
        };
      },
    });
    const out = await fakeHandler.handleMobileRpc(reqArgs);
    assert.equal(out.ok, true);
    const serialized = JSON.stringify(out);
    assert.equal(serialized.includes(secret), false, `iter ${i}: secret must never leak`);
  }

  // 真实 Sidecar 集成验证（list_devices + call_tool 无手机在线返回 503 且脱敏）
  const sb = makeSandbox();
  let srv = null;
  try {
    srv = await createHiveSidecarServer({
      port: 0,
      disableNetwork: true,
      disableStaleCheck: true,
      runtimeEndpointPath: sb.endpointPath,
      themeConfigPath: path.join(sb.root, 'theme-config.json'),
      themePacksDir: path.join(sb.root, 'themes'),
      widgetPacksDir: path.join(sb.root, 'widgets'),
      storePath: path.join(sb.root, 'mobile-bridge.json'),
      githubCachePath: path.join(sb.root, 'github-cache.json'),
      spriteCacheDir: path.join(sb.root, 'sprite-cache'),
      quotaSnapshotPath: path.join(sb.root, 'quota-snapshot.json'),
    });
    const epRaw = JSON.parse(fs.readFileSync(sb.endpointPath, 'utf8'));
    const mcp = createThemeStudioHandler({
      endpointPath: sb.endpointPath,
      themeConfigPath: path.join(sb.root, 'theme-config.json'),
      themePacksDir: path.join(sb.root, 'themes'),
      widgetsDir: path.join(sb.root, 'widgets'),
      localAppData: sb.localAppData,
      homeDir: sb.homeDir,
      platform: 'win32',
      env: { LOCALAPPDATA: sb.localAppData },
    });

    const devRes = await mcp.callTool('mobile_rpc', { action: 'list_devices' });
    assert.equal(devRes.ok, true);
    assert.equal(devRes.action, 'list_devices');
    assert.deepEqual(devRes.devices, []);
    assert.equal(JSON.stringify(devRes).includes(epRaw.token), false);

    const rpcRes = await mcp.callTool('mobile_rpc', {
      tool: 'neko_clone_action',
      arguments: { action: 'send_voice', uin: '973540084', text: 'test' },
      timeoutMs: 2000,
    });
    assert.equal(rpcRes.ok, false);
    assert.equal(rpcRes.status, 503);
    assert.equal(rpcRes.error, 'no_mobile_device_online');
    assert.equal(JSON.stringify(rpcRes).includes(epRaw.token), false);
  } finally {
    if (srv) await srv.close().catch(() => {});
    fs.rmSync(sb.root, { recursive: true, force: true });
  }
});
