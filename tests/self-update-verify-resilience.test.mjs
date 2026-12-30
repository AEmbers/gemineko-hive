import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import zlib from 'node:zlib';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');

import { extractTarGzBufferWithNode } from '../src/sidecar/asset-pack-manager.mjs';
import { proxyFetch } from '../src/sidecar/proxy-fetch.mjs';
import {
  ACTIVE_SELF_UPDATE_STATES,
  createSelfUpdaterService,
  isGzipMagicBuffer,
  isSelfUpdateActiveState,
  resolveSystemTarExecutable,
} from '../src/sidecar/self-updater.mjs';
import { createHiveSidecarServer } from '../src/sidecar/server.mjs';
import { bootGeminekoHive } from '../src/theme/gemineko-runtime.js';
import { createThemeWorkshopController } from '../src/theme/theme-workshop.js';

function buildUstarTarGz(entries) {
  const blocks = [];
  for (const entry of entries) {
    const data = Buffer.isBuffer(entry.content) ? entry.content : Buffer.from(String(entry.content || ''), 'utf8');
    const hdr = Buffer.alloc(512, 0);
    const nameBytes = Buffer.from(entry.name, 'utf8');
    nameBytes.copy(hdr, 0, 0, Math.min(100, nameBytes.length));
    Buffer.from('0000644\0', 'ascii').copy(hdr, 100);
    Buffer.from('0000000\0', 'ascii').copy(hdr, 108);
    Buffer.from('0000000\0', 'ascii').copy(hdr, 116);
    Buffer.from(data.length.toString(8).padStart(11, '0') + '\0', 'ascii').copy(hdr, 124);
    Buffer.from('00000000000\0', 'ascii').copy(hdr, 136);
    Buffer.from('        ', 'ascii').copy(hdr, 148);
    hdr[156] = entry.typeFlag ? entry.typeFlag.charCodeAt(0) : '0'.charCodeAt(0);
    Buffer.from('ustar\0', 'ascii').copy(hdr, 257);
    Buffer.from('00', 'ascii').copy(hdr, 263);
    let sum = 0;
    for (let i = 0; i < 512; i += 1) sum += hdr[i];
    Buffer.from(sum.toString(8).padStart(6, '0') + '\0 ', 'ascii').copy(hdr, 148);
    blocks.push(hdr);
    if (data.length > 0) {
      blocks.push(data);
      const rem = data.length % 512;
      if (rem !== 0) blocks.push(Buffer.alloc(512 - rem, 0));
    }
  }
  blocks.push(Buffer.alloc(1024, 0));
  return zlib.gzipSync(Buffer.concat(blocks));
}

function buildValidFakeReleaseTarGz(version = '1.2.99') {
  const prefix = `gemineko-hive-${version}`;
  // 用确定性 LCG 生成不可压缩高熵填充块，确保 gzip 后体积 > 1024B
  const randBuf = Buffer.alloc(4096);
  let s = 0x13572468;
  for (let i = 0; i < randBuf.length; i += 1) {
    s = (s * 1664525 + 1013904223) >>> 0;
    randBuf[i] = (s >>> 24) & 0xff;
  }
  const bigBundle = '// bundle\n' + randBuf.toString('hex') + '\n' + 'x'.repeat(60 * 1024);
  return buildUstarTarGz([
    { name: `${prefix}/package.json`, content: JSON.stringify({ name: 'gemineko-hive', version }) },
    { name: `${prefix}/plugin.json`, content: JSON.stringify({ name: 'gemineko-hive', version }) },
    { name: `${prefix}/dist/gemineko-hive.js`, content: bigBundle },
    { name: `${prefix}/sidecars/hive_board/main.mjs`, content: 'export default {};' },
    { name: `${prefix}/src/sidecar/server.mjs`, content: 'export default {};' },
    { name: `${prefix}/widgets/registry.json`, content: '{"widgets":[]}' },
  ]);
}

function createMinimalDomHarness() {
  const listeners = new Map();
  const makeEl = (tag, id = '') => {
    const cls = new Set();
    const attrs = new Map();
    const elListeners = new Map();
    const el = {
      tagName: String(tag || 'div').toUpperCase(),
      id,
      innerHTML: '',
      textContent: '',
      disabled: false,
      value: '',
      style: {},
      dataset: {},
      children: [],
      parentElement: null,
      classList: {
        add: (...names) => names.forEach((n) => cls.add(n)),
        remove: (...names) => names.forEach((n) => cls.delete(n)),
        toggle: (n, force) => {
          const on = force === undefined ? !cls.has(n) : Boolean(force);
          if (on) cls.add(n);
          else cls.delete(n);
          return on;
        },
        contains: (n) => cls.has(n),
      },
      setAttribute: (k, v) => attrs.set(k, String(v)),
      getAttribute: (k) => (attrs.has(k) ? attrs.get(k) : null),
      hasAttribute: (k) => attrs.has(k),
      removeAttribute: (k) => attrs.delete(k),
      addEventListener: (ev, fn) => {
        if (!elListeners.has(ev)) elListeners.set(ev, []);
        elListeners.get(ev).push(fn);
      },
      dispatchEvent: (ev) => {
        for (const fn of elListeners.get(ev?.type || ev) || []) fn(ev);
      },
      querySelector: () => null,
      querySelectorAll: () => [],
      closest: () => null,
      appendChild: (child) => {
        child.parentElement = el;
        el.children.push(child);
        return child;
      },
      prepend: (child) => {
        child.parentElement = el;
        el.children.unshift(child);
      },
      insertBefore: (child) => {
        child.parentElement = el;
        el.children.unshift(child);
        return child;
      },
      getBoundingClientRect: () => ({ left: 10, top: 10, bottom: 30, right: 100 }),
    };
    return el;
  };
  const body = makeEl('body');
  const head = makeEl('head');
  const docEl = makeEl('html');
  const byId = new Map();
  const doc = {
    hidden: false,
    head,
    body,
    documentElement: docEl,
    activeElement: null,
    createElement: (tag) => makeEl(tag),
    getElementById: (id) => byId.get(id) || null,
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener: (ev, fn) => {
      if (!listeners.has(ev)) listeners.set(ev, []);
      listeners.get(ev).push(fn);
    },
    dispatchEvent: (ev) => {
      for (const fn of listeners.get(ev?.type || ev) || []) fn(ev);
    },
    _registerId: (id, el) => byId.set(id, el),
  };
  return { doc, body, makeEl };
}

test('复现 1：proxyFetch 收到响应头后若流式下载卡死，AbortController.abort 必须立即中断读取', async () => {
  let stalledSocket = null;
  const srv = http.createServer((_req, res) => {
    res.writeHead(200, { 'Content-Type': 'application/octet-stream', 'Content-Length': '1048576' });
    res.write(Buffer.from([0x1f, 0x8b, 0x08, 0x00]));
    stalledSocket = res.socket;
  });
  await new Promise((resolve) => srv.listen(0, '127.0.0.1', resolve));
  const { port } = srv.address();

  try {
    const ctrl = new AbortController();
    const res = await proxyFetch(`http://127.0.0.1:${port}/release.tar.gz`, { signal: ctrl.signal });
    setTimeout(() => ctrl.abort(), 80);

    const outcome = await Promise.race([
      res.arrayBuffer().then(
        () => 'resolved',
        (err) => `rejected:${err?.name || err?.message}`,
      ),
      new Promise((resolve) => setTimeout(() => resolve('hung'), 1200)),
    ]);
    assert.notEqual(outcome, 'hung', 'proxyFetch 在收到响应头后卡住时未被 AbortController 中断');
    assert.match(outcome, /^rejected:/);
  } finally {
    try { stalledSocket?.destroy(); } catch {}
    await new Promise((resolve) => srv.close(resolve));
  }
});

test('复现 2：Windows tar 选型优先 System32\\tar.exe，且当 tar 不可用/报错时自动回退纯 Node 解压完成校验', async () => {
  const winTar = resolveSystemTarExecutable({
    platform: 'win32',
    env: { SystemRoot: 'C:\\Windows' },
    existsFn: (p) => p.toLowerCase() === 'c:\\windows\\system32\\tar.exe',
  });
  assert.equal(winTar.toLowerCase(), 'c:\\windows\\system32\\tar.exe');

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gk-self-upd-repro-'));
  try {
    const targetDir = path.join(tmpDir, 'plugin');
    fs.mkdirSync(targetDir, { recursive: true });
    fs.writeFileSync(path.join(targetDir, 'package.json'), JSON.stringify({ name: 'gemineko-hive', version: '1.2.0' }));

    const gzBuf = buildValidFakeReleaseTarGz('1.2.99');
    let tarAttempts = 0;
    const states = [];
    const updater = createSelfUpdaterService({
      repoRoot: targetDir,
      currentVersion: '1.2.0',
      githubPulse: { getStatus: async () => ({ ok: true, latestVersion: '1.2.99', hasUpdate: true }) },
      fetchFn: async (url) => {
        // 第一个线路模拟镜像返回 HTML 错误页，第二个线路返回合法 tar.gz
        if (String(url).includes('codeload')) {
          return new Response('<html><body>Rate limited</body></html>', {
            status: 200,
            headers: { 'content-type': 'text/html; charset=utf-8' },
          });
        }
        return new Response(gzBuf, { status: 200, headers: { 'content-type': 'application/gzip' } });
      },
      // 模拟系统 tar.exe 遇到 GNU tar C: 报错或超时失败，验证自动回退纯 Node 解压
      execTarFn: async () => {
        tarAttempts += 1;
        throw new Error('tar (child): Cannot connect to C: resolve failed');
      },
      onProgress: (st) => states.push({ state: st.state, progress: st.progress, message: st.message }),
      scheduleRestart: () => ({ scheduled: true }),
    });

    const res = await updater.runUpdate({ trigger: 'test-fallback' });
    assert.equal(tarAttempts, 1);
    assert.equal(res.ok, true, res.error || 'expected fallback extraction to succeed');
    assert.equal(res.toVersion, '1.2.99');
    assert.ok(states.some((s) => s.state === 'verifying' && s.progress === 60));
    assert.ok(states.some((s) => s.state === 'verifying' && s.progress === 72));
    assert.ok(states.some((s) => s.state === 'restarting'));
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('下载流卡死看门狗与非 gzip 归档快失败校验：防长时间卡在 downloading/verifying', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gk-self-upd-stall-'));
  try {
    const targetDir = path.join(tmpDir, 'plugin');
    fs.mkdirSync(targetDir, { recursive: true });
    fs.writeFileSync(path.join(targetDir, 'package.json'), JSON.stringify({ name: 'gemineko-hive', version: '1.2.0' }));

    const gzBuf = buildValidFakeReleaseTarGz('1.2.88');
    const seenUrls = [];
    const updater = createSelfUpdaterService({
      repoRoot: targetDir,
      currentVersion: '1.2.0',
      downloadStallTimeoutMs: 70,
      githubPulse: { getStatus: async () => ({ ok: true, latestVersion: '1.2.88', hasUpdate: true }) },
      fetchFn: async (url, init) => {
        seenUrls.push(String(url));
        if (String(url).includes('codeload')) {
          // 模拟首个线路发送 4 字节后永久卡死，验证 stall watchdog 在 70ms 内切换备用线路
          const stalledStream = new ReadableStream({
            start(controller) {
              controller.enqueue(new Uint8Array([0x1f, 0x8b, 0x08, 0x00]));
              init?.signal?.addEventListener('abort', () => {
                try { controller.error(new Error('aborted')); } catch {}
              }, { once: true });
            },
          });
          return new Response(stalledStream, { status: 200 });
        }
        return new Response(gzBuf, { status: 200 });
      },
      execTarFn: async () => {
        throw new Error('force node tar fallback');
      },
      scheduleRestart: () => ({ scheduled: false }),
    });

    const okRes = await updater.runUpdate({ trigger: 'stall-switch' });
    assert.equal(okRes.ok, true, okRes.error || 'expected stall switch to succeed');
    assert.ok(seenUrls.length >= 2);
    assert.equal(okRes.toVersion, '1.2.88');

    // 非 gzip 内容进入校验必须立即拦截报错，绝不挂起 tar
    const badUpdater = createSelfUpdaterService({
      repoRoot: targetDir,
      currentVersion: '1.2.88',
      githubPulse: { getStatus: async () => ({ ok: true, latestVersion: '1.2.90', hasUpdate: true }) },
      fetchFn: async () => new Response(Buffer.alloc(2048, 0x41), { status: 200 }),
    });
    const badRes = await badUpdater.runUpdate({ trigger: 'bad-magic' });
    assert.equal(badRes.ok, false);
    assert.match(badRes.error || '', /gzip|压缩包/i);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('复现 3：POST /api/system/self-update 支持 async=true 立即返回 202 且 SSE 重连自动下发当前更新态', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gk-self-upd-async-'));
  const targetDir = path.join(tmpDir, 'plugin');
  fs.mkdirSync(targetDir, { recursive: true });
  fs.writeFileSync(path.join(targetDir, 'package.json'), JSON.stringify({ name: 'gemineko-hive', version: '1.0.0' }));
  const pkgTop = path.join(tmpDir, 'pkg');
  fs.mkdirSync(path.join(pkgTop, 'dist'), { recursive: true });
  fs.mkdirSync(path.join(pkgTop, 'sidecars', 'hive_board'), { recursive: true });
  fs.mkdirSync(path.join(pkgTop, 'src', 'sidecar'), { recursive: true });
  fs.mkdirSync(path.join(pkgTop, 'widgets'), { recursive: true });
  fs.writeFileSync(path.join(pkgTop, 'package.json'), JSON.stringify({ name: 'gemineko-hive', version: '1.0.2' }));
  fs.writeFileSync(path.join(pkgTop, 'plugin.json'), '{}');
  fs.writeFileSync(path.join(pkgTop, 'dist', 'gemineko-hive.js'), '// bundle\n' + 'x'.repeat(60 * 1024));
  fs.writeFileSync(path.join(pkgTop, 'sidecars', 'hive_board', 'main.mjs'), 'export default {};');
  fs.writeFileSync(path.join(pkgTop, 'src', 'sidecar', 'server.mjs'), 'export default {};');
  fs.writeFileSync(path.join(pkgTop, 'widgets', 'registry.json'), '{}');

  let releaseExtract;
  const extractStarted = new Promise((resolve) => {
    releaseExtract = resolve;
  });
  let finishExtract;
  const waitExtractGate = new Promise((resolve) => {
    finishExtract = resolve;
  });

  const srv = await createHiveSidecarServer({
    port: 0,
    enableCdp: false,
    currentVersion: '1.0.0',
    selfUpdateTargetDir: targetDir,
    themeConfigPath: path.join(tmpDir, 'theme.json'),
    githubCachePath: path.join(tmpDir, 'gh.json'),
    runtimeEndpointPath: path.join(tmpDir, 'ep.json'),
    autoHealNativePatch: false,
    fetchImpl: async (url) => {
      if (String(url).includes('/releases/latest')) {
        return { ok: true, status: 200, json: async () => ({ tag_name: 'v1.0.2' }) };
      }
      if (String(url).includes('/repos/')) {
        return { ok: true, status: 200, json: async () => ({ stargazers_count: 9 }) };
      }
      const buf = Buffer.alloc(2048, 0x41);
      return { ok: true, status: 200, arrayBuffer: async () => buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) };
    },
    selfUpdateExtractFn: async (_archive, outDir) => {
      releaseExtract();
      await waitExtractGate;
      fs.cpSync(pkgTop, path.join(outDir, 'gemineko-hive-1.0.2'), { recursive: true });
    },
  });

  try {
    const startAt = Date.now();
    const res = await srv.inject({
      method: 'POST',
      url: '/api/system/self-update',
      headers: { 'x-sidecar-token': srv.sideToken, 'content-type': 'application/json' },
      body: JSON.stringify({ trigger: 'manual-test', async: true }),
    });
    const elapsed = Date.now() - startAt;
    assert.equal(res.statusCode, 202, `expected 202 for async self-update, got ${res.statusCode}`);
    assert.ok(elapsed < 1000, `async self-update should return immediately, took ${elapsed}ms`);
    const body = res.json();
    assert.equal(body.accepted, true);

    await extractStarted;
    // 验证新连入的 sidecar SSE 会在 hello 后补发当前 verifying 状态，防止切屏/重连丢进度
    const sseCtrl = new AbortController();
    const sseRes = await fetch(`${srv.origin}/api/host-events?role=sidecar&token=${encodeURIComponent(srv.sideToken)}`, {
      signal: sseCtrl.signal,
    });
    const reader = sseRes.body.getReader();
    let sseChunk = '';
    while (!sseChunk.includes('self-update-progress')) {
      const { done, value } = await reader.read();
      if (done) break;
      sseChunk += Buffer.from(value).toString('utf8');
    }
    sseCtrl.abort();
    assert.match(sseChunk, /event: self-update-progress/);
    assert.match(sseChunk, /"state":"verifying"/);

    finishExtract();
    // 等待异步更新收尾（createHiveSidecarServer 带 scheduleSidecarRestart，收尾态为 restarting 或 done）
    let finalSt = null;
    for (let i = 0; i < 40; i += 1) {
      const st = await srv.inject({ method: 'GET', url: '/api/system/update-status' });
      finalSt = st.json();
      if (!isSelfUpdateActiveState(finalSt.updater.state) || finalSt.updater.state === 'restarting') {
        break;
      }
      await new Promise((r) => setTimeout(r, 50));
    }
    assert.ok(['done', 'restarting'].includes(finalSt?.updater?.state), `unexpected final state: ${finalSt?.updater?.state}`);
    assert.equal(finalSt.updater.targetVersion, '1.0.2');
  } finally {
    finishExtract?.();
    await srv.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('复现 4：Theme Workshop 前端在 self-update 请求异常或 SSE 断线后绝不卡死在 verifying，能自愈复位与防连点', async () => {
  const { doc } = createMinimalDomHarness();
  const rootEl = doc.createElement('div');
  rootEl.id = 'gn-theme-workshop';
  doc._registerId('gn-theme-workshop', rootEl);
  doc.body.appendChild(rootEl);

  const prevDoc = globalThis.document;
  const prevWin = globalThis.window;
  globalThis.document = doc;
  globalThis.window = {
    __GEMINEKO_SIDECAR_MODE__: true,
    location: { search: '' },
    addEventListener: () => {},
    removeEventListener: () => {},
  };

  let postCount = 0;
  let statusPolls = 0;
  let failSelfUpdate = true;
  try {
    let ws;
    ws = createThemeWorkshopController({
      hostApi: async (url) => {
        if (url === '/api/theme/config') {
          return {
            ok: true,
            config: {
              enabled: true,
              preset: 'auto',
              onboarding: { workshopStatus: 'done' },
              updater: { autoCheck: true, autoInstall: false },
            },
          };
        }
        if (url === '/api/system/self-update') {
          postCount += 1;
          ws.syncSelfUpdateStatus({ state: 'verifying', progress: 60, message: '正在解压并校验 v1.2.99 完整性...' });
          if (failSelfUpdate) throw new Error('network dropped');
          return {
            ok: true,
            accepted: true,
            status: { state: 'verifying', progress: 60, message: '正在解压并校验 v1.2.99 完整性...' },
          };
        }
        if (url.startsWith('/api/system/update-status')) {
          statusPolls += 1;
          return {
            ok: true,
            updater: { state: 'error', progress: 0, lastError: '解压超时', message: '更新失败：解压超时' },
          };
        }
        if (url.startsWith('/api/github/status')) {
          return { ok: true, currentVersion: '1.2.0', latestVersion: '1.2.99', hasUpdate: true, selfUpdate: { state: 'idle', canSelfUpdate: true } };
        }
        return { ok: true };
      },
      assetUrl: (u) => u,
    });
    assert.equal(typeof bootGeminekoHive, 'function');
    await ws.loadConfig();
    ws.setTab('workshop');
    ws.setOpen(true);
    await new Promise((r) => setTimeout(r, 20));
    assert.equal(typeof rootEl.onclick, 'function', 'workshop should bind root.onclick');

    // 1. 触发自更新后网络报错 -> 必须自动同步 update-status 并脱离 verifying 态
    await rootEl.onclick({
      target: {
        closest: (sel) => (sel === '[data-ws-act]' ? { getAttribute: () => 'self-update' } : null),
      },
    });
    await new Promise((r) => setTimeout(r, 40));
    assert.equal(postCount, 1);
    assert.ok(statusPolls >= 1, 'should reconcile update-status after fetch failure');
    assert.doesNotMatch(rootEl.innerHTML, /正在解压并校验/);
    assert.doesNotMatch(rootEl.innerHTML, /校验中/);
    assert.match(rootEl.innerHTML, /解压超时/);

    // 2. 连点防重：当 accepted 后处于 verifying 态时再次点击不得重复发 POST
    failSelfUpdate = false;
    await rootEl.onclick({
      target: {
        closest: (sel) => (sel === '[data-ws-act]' ? { getAttribute: () => 'self-update' } : null),
      },
    });
    await rootEl.onclick({
      target: {
        closest: (sel) => (sel === '[data-ws-act]' ? { getAttribute: () => 'self-update' } : null),
      },
    });
    assert.equal(postCount, 2, 'concurrent clicks during active update must be ignored');
    ws.destroy();
  } finally {
    globalThis.document = prevDoc;
    globalThis.window = prevWin;
  }
});

test('属性测试：PAX 长路径解压、tar 选型与更新状态机不变量（确定性 PRNG）', () => {
  // 1. 验证 PAX 扩展头长路径（>120 字符）可以通过 extractTarGzBufferWithNode 正确释放
  const longRelPath = `gemineko-hive-1.2.99/src/deep/nested/${'segment_'.repeat(10)}target_module.mjs`;
  assert.ok(longRelPath.length > 120);
  const paxBody = `${Buffer.byteLength(` path=${longRelPath}\n`) + 2} path=${longRelPath}\n`;
  const fixedPaxBody = `${Buffer.byteLength(`${paxBody.length} path=${longRelPath}\n`)} path=${longRelPath}\n`;
  const paxGz = buildUstarTarGz([
    { name: 'PaxHeader/long', content: fixedPaxBody, typeFlag: 'x' },
    { name: 'truncated_name', content: 'export const ok = true;\n', typeFlag: '0' },
  ]);
  const tmpPax = fs.mkdtempSync(path.join(os.tmpdir(), 'gk-pax-tar-'));
  try {
    const count = extractTarGzBufferWithNode(paxGz, tmpPax);
    assert.equal(count, 1);
    assert.equal(fs.readFileSync(path.join(tmpPax, longRelPath), 'utf8'), 'export const ok = true;\n');
  } finally {
    fs.rmSync(tmpPax, { recursive: true, force: true });
  }

  // 2. 确定性伪随机生成覆盖所有合法/未知状态与 gzip 魔数边界
  let seed = 0x51a7c0de;
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed;
  };
  const allStates = ['idle', 'checking', 'downloading', 'verifying', 'applying', 'restarting', 'done', 'error', 'unknown', ''];
  for (let i = 0; i < 64; i += 1) {
    const st = allStates[nextRand() % allStates.length];
    assert.equal(isSelfUpdateActiveState(st), ACTIVE_SELF_UPDATE_STATES.includes(st));

    const b0 = nextRand() & 0xff;
    const b1 = nextRand() & 0xff;
    const sample = Buffer.from([b0, b1, 0x08]);
    assert.equal(isGzipMagicBuffer(sample), b0 === 0x1f && b1 === 0x8b);
  }
  assert.equal(isGzipMagicBuffer(Buffer.from([0x1f, 0x8b])), true);
  assert.equal(isGzipMagicBuffer(Buffer.from([0x1f])), false);
  assert.equal(isGzipMagicBuffer(null), false);

  // 3. Windows 下即使 PATH 含其他目录，只要 System32\tar.exe 存在就必须优先选用
  for (const sysRoot of ['C:\\Windows', 'D:\\WINNT']) {
    const expected = path.win32.join(sysRoot, 'System32', 'tar.exe');
    const resolved = resolveSystemTarExecutable({
      platform: 'win32',
      env: { SystemRoot: sysRoot },
      existsFn: (p) => p === expected,
    });
    assert.equal(resolved, expected);
  }
  assert.equal(resolveSystemTarExecutable({ platform: 'linux' }), 'tar');
});

test('复现 5：gemineko-runtime 顶栏手动更新按钮在 verifying 断线/报错后通过轮询与 SSE 重连自愈复位', async () => {
  const bundleCode = fs.readFileSync(path.join(REPO_ROOT, 'dist', 'gemineko-hive.js'), 'utf8');
  const docListeners = new Map();
  const winListeners = new Map();
  const byId = new Map();

  const makeEl = (tag, id = '') => {
    const cls = new Set();
    const attrs = new Map();
    const listeners = new Map();
    let html = '';
    const buttons = [];
    const el = {
      tagName: String(tag || 'div').toUpperCase(),
      id,
      disabled: false,
      style: {},
      dataset: {},
      children: [],
      parentElement: null,
      classList: {
        add: (...names) => names.forEach((n) => cls.add(n)),
        remove: (...names) => names.forEach((n) => cls.delete(n)),
        toggle: (n, force) => {
          const on = force === undefined ? !cls.has(n) : Boolean(force);
          if (on) cls.add(n);
          else cls.delete(n);
          return on;
        },
        contains: (n) => cls.has(n),
      },
      setAttribute: (k, v) => attrs.set(k, String(v)),
      getAttribute: (k) => (attrs.has(k) ? attrs.get(k) : null),
      hasAttribute: (k) => attrs.has(k),
      removeAttribute: (k) => attrs.delete(k),
      addEventListener: (ev, fn) => {
        if (!listeners.has(ev)) listeners.set(ev, []);
        listeners.get(ev).push(fn);
      },
      dispatchEvent: (ev) => {
        for (const fn of listeners.get(ev?.type || ev) || []) fn(ev);
      },
      querySelector: () => null,
      querySelectorAll: (sel) => {
        if (sel === '[data-gn-act]') return buttons;
        return [];
      },
      closest: () => null,
      appendChild: (c) => {
        c.parentElement = el;
        el.children.push(c);
        return c;
      },
      prepend: (c) => {
        c.parentElement = el;
        el.children.unshift(c);
        if (c.id) byId.set(c.id, c);
      },
      insertBefore: (c) => {
        c.parentElement = el;
        el.children.unshift(c);
        if (c.id) byId.set(c.id, c);
        return c;
      },
      getBoundingClientRect: () => ({ left: 20, top: 20, bottom: 44, right: 120 }),
      remove: () => {},
      get innerHTML() {
        return html;
      },
      set innerHTML(val) {
        html = String(val || '');
        buttons.length = 0;
        const re = /<button\b([^>]*)>/gi;
        let m;
        while ((m = re.exec(html)) !== null) {
          const attrStr = m[1];
          const actM = /data-gn-act="([^"]+)"/i.exec(attrStr);
          if (!actM) continue;
          const b = makeEl('button');
          b.setAttribute('data-gn-act', actM[1]);
          b.disabled = /\bdisabled\b/i.test(attrStr);
          buttons.push(b);
        }
      },
    };
    if (id) byId.set(id, el);
    return el;
  };

  const body = makeEl('body');
  const head = makeEl('head');
  const docEl = makeEl('html');
  const doc = {
    hidden: false,
    readyState: 'complete',
    head,
    body,
    documentElement: docEl,
    activeElement: null,
    createElement: (tag) => makeEl(tag),
    getElementById: (id) => byId.get(id) || null,
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener: (ev, fn) => {
      if (!docListeners.has(ev)) docListeners.set(ev, []);
      docListeners.get(ev).push(fn);
    },
    removeEventListener: () => {},
    dispatchEvent: (ev) => {
      for (const fn of docListeners.get(ev?.type || ev) || []) fn(ev);
    },
  };

  let sseInstance = null;
  class MockEventSource {
    constructor(url) {
      this.url = url;
      this.listeners = new Map();
      sseInstance = this;
    }
    addEventListener(ev, fn) {
      if (!this.listeners.has(ev)) this.listeners.set(ev, []);
      this.listeners.get(ev).push(fn);
    }
    emit(ev, payload) {
      for (const fn of this.listeners.get(ev) || []) {
        fn({ data: payload === undefined ? '' : JSON.stringify(payload) });
      }
    }
    close() {}
  }

  let selfUpdatePosts = 0;
  let lastPostBody = null;
  let backendStatus = { state: 'idle', progress: 0, canSelfUpdate: true };
  let failPost = false;

  const mockFetch = async (url, init = {}) => {
    const s = String(url);
    if (s.includes('/api/github/status')) {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          ok: true,
          currentVersion: '1.2.0',
          latestVersion: '1.2.99',
          hasUpdate: true,
          selfUpdate: backendStatus,
        }),
      };
    }
    if (s.includes('/api/system/self-update')) {
      selfUpdatePosts += 1;
      lastPostBody = JSON.parse(String(init.body || '{}'));
      if (failPost) {
        backendStatus = { state: 'error', progress: 0, lastError: 'tar 校验失败', message: '更新失败：tar 校验失败', canSelfUpdate: true };
        throw new Error('connection reset');
      }
      backendStatus = { state: 'verifying', progress: 60, message: '正在解压 v1.2.99 更新包...', canSelfUpdate: true };
      return { ok: true, status: 202, json: async () => ({ ok: true, accepted: true, status: backendStatus }) };
    }
    if (s.includes('/api/system/update-status')) {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          ok: true,
          updater: backendStatus,
          github: { ok: true, currentVersion: '1.2.0', latestVersion: '1.2.99', hasUpdate: backendStatus.state !== 'done' },
        }),
      };
    }
    if (s.includes('/api/theme/config')) {
      return { ok: true, status: 200, json: async () => ({ ok: true, config: { enabled: true, preset: 'auto' } }) };
    }
    return { ok: true, status: 200, json: async () => ({ ok: true }) };
  };

  const timers = new Set();
  const intervals = new Set();
  const sandbox = {
    console,
    setTimeout: (fn, ms) => {
      const h = setTimeout(() => {
        timers.delete(h);
        fn();
      }, Math.min(ms || 0, 50));
      h.unref?.();
      timers.add(h);
      return h;
    },
    clearTimeout: (h) => {
      timers.delete(h);
      clearTimeout(h);
    },
    setInterval: (fn, ms) => {
      const h = setInterval(fn, Math.min(ms || 100, 30));
      h.unref?.();
      intervals.add(h);
      return h;
    },
    clearInterval: (h) => {
      intervals.delete(h);
      clearInterval(h);
    },
    queueMicrotask,
    requestAnimationFrame: (fn) => { fn(); return 1; },
    cancelAnimationFrame: () => {},
    MutationObserver: class { observe() {} disconnect() {} },
    Image: class {},
    Audio: class { play() { return Promise.resolve(); } pause() {} },
    EventSource: MockEventSource,
    Headers,
    URL,
    URLSearchParams,
    Math,
    Date,
    JSON,
    Number,
    String,
    Boolean,
    Array,
    Object,
    Set,
    Map,
    WeakMap,
    Promise,
    RegExp,
    document: doc,
    localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
    sessionStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
    navigator: {},
    fetch: mockFetch,
  };
  sandbox.window = {
    __GEMINEKO_SIDECAR_MODE__: true,
    __SIDECAR_TOKEN__: 'tok',
    location: { search: '', origin: 'http://127.0.0.1:41000', reload: () => {} },
    EventSource: MockEventSource,
    fetch: mockFetch,
    addEventListener: (ev, fn) => {
      if (!winListeners.has(ev)) winListeners.set(ev, []);
      winListeners.get(ev).push(fn);
    },
    removeEventListener: () => {},
    matchMedia: () => ({ matches: false, addEventListener: () => {} }),
    getComputedStyle: () => ({}),
    scrollTo: () => {},
  };
  sandbox.globalThis = sandbox;

  try {
    vm.runInNewContext(bundleCode, sandbox);
    await new Promise((r) => setTimeout(r, 40));

    const bar = byId.get('gemineko-toolbar');
    assert.ok(bar, 'gemineko-toolbar should be rendered');
    assert.match(bar.innerHTML, /⚡ 一键更新/);

    const findSelfUpdateBtn = () => bar.querySelectorAll('[data-gn-act]').find((b) => b.getAttribute('data-gn-act') === 'self-update');
    const btn1 = findSelfUpdateBtn();
    assert.ok(btn1, 'self-update button should exist');

    // 点击一次（async=true），然后再连点不得重复提交
    btn1.dispatchEvent({ type: 'click' });
    findSelfUpdateBtn()?.dispatchEvent({ type: 'click' });
    await new Promise((r) => setTimeout(r, 20));
    assert.equal(selfUpdatePosts, 1);
    assert.equal(lastPostBody?.async, true);
    assert.match(bar.innerHTML, /🔍 正在校验 60%/);

    // 模拟 SSE 断线期间后端已失败结束，重连 open 后前端必须自动自愈脱离「正在校验」
    backendStatus = { state: 'error', progress: 0, lastError: '解压超时', message: '更新失败：解压超时', canSelfUpdate: true };
    sseInstance?.emit('open');
    await new Promise((r) => setTimeout(r, 40));
    assert.doesNotMatch(bar.innerHTML, /正在校验/);
    assert.match(bar.innerHTML, /解压超时/);
    assert.match(bar.innerHTML, /⚡ 一键更新/);

    // 模拟 POST 直接抛错时也不会卡死在校验态
    failPost = true;
    await findSelfUpdateBtn()?.dispatchEvent({ type: 'click' });
    await new Promise((r) => setTimeout(r, 40));
    assert.doesNotMatch(bar.innerHTML, /正在校验/);
    assert.match(bar.innerHTML, /tar 校验失败/);
  } finally {
    for (const fn of winListeners.get('beforeunload') || []) {
      try { fn(); } catch {}
    }
    for (const t of timers) clearTimeout(t);
    for (const i of intervals) clearInterval(i);
  }
});

test('P2 加固 1：PAX / GNU LongLink 路径穿越拦截、畸形 PAX 拒绝与 gunzipSync 上限保护', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gk-pax-hardening-'));
  try {
    const makePaxRecord = (kv) => {
      const base = ` ${kv}\n`;
      let len = Buffer.byteLength(base) + 1;
      while (Buffer.byteLength(`${len}${base}`) !== len) {
        len = Buffer.byteLength(`${len}${base}`);
      }
      return `${len}${base}`;
    };

    // 1. PAX 路径穿越（../../evil.txt 与 C:/evil.txt）与 GNU LongLink 穿越均必须拦截
    for (const evilPath of ['../../evil.txt', 'C:/evil.txt']) {
      const paxTar = buildUstarTarGz([
        { name: 'PaxHeader/p', content: makePaxRecord(`path=${evilPath}`), typeFlag: 'x' },
        { name: 'safe.txt', content: 'x', typeFlag: '0' },
      ]);
      assert.throws(() => extractTarGzBufferWithNode(paxTar, tmpDir), /越界/);

      const gnuTar = buildUstarTarGz([
        { name: '././@LongLink', content: `${evilPath}\0`, typeFlag: 'L' },
        { name: 'safe.txt', content: 'x', typeFlag: '0' },
      ]);
      assert.throws(() => extractTarGzBufferWithNode(gnuTar, tmpDir), /越界/);
    }

    // 2. 畸形 PAX 记录长度（零、负、非数字、越界、缺换行、缺等号）必须抛错，绝不死循环
    const badPaxPayloads = [
      '0 path=a\n',
      '-5 path=a\n',
      'abc path=a\n',
      '999 path=a\n',
      '12 path=a_no_nl',
      '10 noequals\n',
    ];
    for (const payload of badPaxPayloads) {
      const badGz = buildUstarTarGz([
        { name: 'PaxHeader/bad', content: payload, typeFlag: 'x' },
        { name: 'safe.txt', content: 'ok', typeFlag: '0' },
      ]);
      assert.throws(() => extractTarGzBufferWithNode(badGz, tmpDir), /PAX 扩展头格式非法/);
    }

    // 3. comment 值内含 "\n12 path=evil\n" 不得被误解析为真实 path 记录
    const commentWithFakePath = `${makePaxRecord('comment=hello\n12 path=evil\n')}${makePaxRecord('path=pkg/real.txt')}`;
    const safePaxGz = buildUstarTarGz([
      { name: 'PaxHeader/real', content: commentWithFakePath, typeFlag: 'x' },
      { name: 'ignored', content: 'good', typeFlag: '0' },
    ]);
    const extracted = extractTarGzBufferWithNode(safePaxGz, tmpDir);
    assert.equal(extracted, 1);
    assert.equal(fs.readFileSync(path.join(tmpDir, 'pkg', 'real.txt'), 'utf8'), 'good');
    assert.equal(fs.existsSync(path.join(tmpDir, 'evil')), false);

    // 4. gunzip maxOutputLength 与 maxEntries 上限保护
    const largePayload = buildValidFakeReleaseTarGz('1.2.99');
    assert.throws(() => extractTarGzBufferWithNode(largePayload, tmpDir, { maxOutputLength: 1024 }));
    assert.throws(() => extractTarGzBufferWithNode(largePayload, tmpDir, { maxEntries: 2 }), /条目数超出安全上限/);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('P2 加固 2：stall cancel 后 read() 返回 { done: true } 仍抛停滞错误、且 SystemRoot 相对路径严格回退 tar', async () => {
  // 1. 相对/空白 SystemRoot / WINDIR 禁止拼接，必须直接回退 'tar'
  for (const env of [
    { SystemRoot: 'Windows' },
    { SystemRoot: '   ', WINDIR: '.\\Windows' },
    { SystemRoot: '' },
  ]) {
    const chosen = resolveSystemTarExecutable({
      platform: 'win32',
      env,
      existsFn: () => true,
    });
    assert.equal(chosen, 'tar');
  }
  const trimmedChosen = resolveSystemTarExecutable({
    platform: 'win32',
    env: { SystemRoot: '  C:\\Windows  ' },
    existsFn: (p) => p === 'C:\\Windows\\System32\\tar.exe',
  });
  assert.equal(trimmedChosen, 'C:\\Windows\\System32\\tar.exe');

  // 2. 当 cancel() 使 reader.read() 以 { done: true } 正常结束时，仍必须判定为停滞并切换下一条线路
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gk-stall-done-'));
  try {
    const targetDir = path.join(tmpDir, 'plugin');
    fs.mkdirSync(targetDir, { recursive: true });
    fs.writeFileSync(path.join(targetDir, 'package.json'), JSON.stringify({ name: 'gemineko-hive', version: '1.2.0' }));

    const validGz = buildValidFakeReleaseTarGz('1.2.95');
    const urls = [];
    const updater = createSelfUpdaterService({
      repoRoot: targetDir,
      currentVersion: '1.2.0',
      downloadStallTimeoutMs: 60,
      githubPulse: { getStatus: async () => ({ ok: true, latestVersion: '1.2.95', hasUpdate: true }) },
      fetchFn: async (url) => {
        urls.push(String(url));
        if (String(url).includes('codeload')) {
          const closeOnCancelStream = new ReadableStream({
            start(controller) {
              controller.enqueue(new Uint8Array([0x1f, 0x8b, 0x08, 0x00]));
            },
            cancel() {
              // 模拟部分流实现在 cancel() 时不抛错而是关闭流使 read() 返回 { done: true }
            },
          });
          return new Response(closeOnCancelStream, { status: 200 });
        }
        return new Response(validGz, { status: 200 });
      },
      execTarFn: async () => {
        throw new Error('force node fallback');
      },
      scheduleRestart: () => ({ scheduled: false }),
    });

    const res = await updater.runUpdate({ trigger: 'stall-done-true' });
    assert.equal(res.ok, true, res.error || 'should recover via mirror after stall');
    assert.ok(urls.length >= 2);
    assert.equal(res.toVersion, '1.2.95');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('P2 加固 3：POST /api/system/self-update async=true 并发去重与 SSE 重连防陈旧终态污染', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gk-concurrent-sse-'));
  const targetDir = path.join(tmpDir, 'plugin');
  fs.mkdirSync(targetDir, { recursive: true });
  fs.writeFileSync(path.join(targetDir, 'package.json'), JSON.stringify({ name: 'gemineko-hive', version: '1.0.0' }));
  const pkgTop = path.join(tmpDir, 'pkg');
  fs.mkdirSync(path.join(pkgTop, 'dist'), { recursive: true });
  fs.mkdirSync(path.join(pkgTop, 'sidecars', 'hive_board'), { recursive: true });
  fs.mkdirSync(path.join(pkgTop, 'src', 'sidecar'), { recursive: true });
  fs.mkdirSync(path.join(pkgTop, 'widgets'), { recursive: true });
  fs.writeFileSync(path.join(pkgTop, 'package.json'), JSON.stringify({ name: 'gemineko-hive', version: '1.0.5' }));
  fs.writeFileSync(path.join(pkgTop, 'plugin.json'), '{}');
  fs.writeFileSync(path.join(pkgTop, 'dist', 'gemineko-hive.js'), '// bundle\n' + 'x'.repeat(60 * 1024));
  fs.writeFileSync(path.join(pkgTop, 'sidecars', 'hive_board', 'main.mjs'), 'export default {};');
  fs.writeFileSync(path.join(pkgTop, 'src', 'sidecar', 'server.mjs'), 'export default {};');
  fs.writeFileSync(path.join(pkgTop, 'widgets', 'registry.json'), '{}');

  let extractCount = 0;
  let releaseGate;
  const gate = new Promise((r) => { releaseGate = r; });

  const srv = await createHiveSidecarServer({
    port: 0,
    enableCdp: false,
    currentVersion: '1.0.0',
    selfUpdateTargetDir: targetDir,
    themeConfigPath: path.join(tmpDir, 'theme.json'),
    githubCachePath: path.join(tmpDir, 'gh.json'),
    runtimeEndpointPath: path.join(tmpDir, 'ep.json'),
    autoHealNativePatch: false,
    fetchImpl: async (url) => {
      if (String(url).includes('/releases/latest')) {
        return { ok: true, status: 200, json: async () => ({ tag_name: 'v1.0.5' }) };
      }
      if (String(url).includes('/repos/')) {
        return { ok: true, status: 200, json: async () => ({ stargazers_count: 1 }) };
      }
      const buf = Buffer.alloc(2048, 0x41);
      return { ok: true, status: 200, arrayBuffer: async () => buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) };
    },
    selfUpdateExtractFn: async (_archive, outDir) => {
      extractCount += 1;
      await gate;
      fs.cpSync(pkgTop, path.join(outDir, 'gemineko-hive-1.0.5'), { recursive: true });
    },
  });

  const realDateNow = Date.now;
  try {
    // 1. 并发发起两次 async=true POST，均应返回 202 且底层只执行一次更新
    const [r1, r2] = await Promise.all([
      srv.inject({
        method: 'POST',
        url: '/api/system/self-update',
        headers: { 'x-sidecar-token': srv.sideToken, 'content-type': 'application/json' },
        body: JSON.stringify({ trigger: 'dup-1', async: true }),
      }),
      srv.inject({
        method: 'POST',
        url: '/api/system/self-update',
        headers: { 'x-sidecar-token': srv.sideToken, 'content-type': 'application/json' },
        body: JSON.stringify({ trigger: 'dup-2', async: true }),
      }),
    ]);
    assert.equal(r1.statusCode, 202);
    assert.equal(r2.statusCode, 202);
    assert.equal(r1.json().accepted, true);
    assert.equal(r2.json().accepted, true);

    releaseGate();
    for (let i = 0; i < 40; i += 1) {
      const st = (await srv.inject({ method: 'GET', url: '/api/system/update-status' })).json();
      if (['done', 'restarting', 'error'].includes(st.updater.state)) break;
      await new Promise((r) => setTimeout(r, 40));
    }
    assert.equal(extractCount, 1);

    // 2. 触发一次终态 error（如 targetVersion='invalid'），验证 60s 内重连可补发，超过 60s 不再补发陈旧终态
    const errRes = await srv.inject({
      method: 'POST',
      url: '/api/system/self-update',
      headers: { 'x-sidecar-token': srv.sideToken, 'content-type': 'application/json' },
      body: JSON.stringify({ trigger: 'stale-err-check', targetVersion: '1.0.0' }),
    });
    assert.equal(errRes.statusCode, 200);
    assert.equal(errRes.json().status.state, 'done');

    const readSseHello = async () => {
      const sseCtrl = new AbortController();
      const sseRes = await fetch(`${srv.origin}/api/host-events?role=sidecar&token=${encodeURIComponent(srv.sideToken)}`, {
        signal: sseCtrl.signal,
      });
      const reader = sseRes.body.getReader();
      let chunk = '';
      const deadline = realDateNow() + 300;
      while (realDateNow() < deadline) {
        const res = await Promise.race([
          reader.read(),
          new Promise((r) => setTimeout(() => r({ done: true, value: null }), 100)),
        ]);
        if (res.value) chunk += Buffer.from(res.value).toString('utf8');
        if (chunk.includes('self-update-progress') || res.done) break;
      }
      sseCtrl.abort();
      return chunk;
    };

    const freshChunk = await readSseHello();
    assert.match(freshChunk, /event: hello/);
    assert.match(freshChunk, /event: self-update-progress/);

    const futureNow = realDateNow() + 120_000;
    Date.now = () => futureNow;
    const staleChunk = await readSseHello();
    assert.match(staleChunk, /event: hello/);
    assert.doesNotMatch(staleChunk, /event: self-update-progress/);
  } finally {
    Date.now = realDateNow;
    releaseGate?.();
    await srv.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('P2 加固 4：工坊前端乱序轮询丢弃、3 次失败容错、restarting->idle 保留版本号与 20s 持续重启兜底解锁', async () => {
  const { doc } = createMinimalDomHarness();
  const rootEl = doc.createElement('div');
  rootEl.id = 'gn-theme-workshop';
  doc._registerId('gn-theme-workshop', rootEl);
  doc.body.appendChild(rootEl);

  const prevDoc = globalThis.document;
  const prevWin = globalThis.window;
  globalThis.document = doc;
  globalThis.window = {
    __GEMINEKO_SIDECAR_MODE__: true,
    location: { search: '' },
    addEventListener: () => {},
    removeEventListener: () => {},
  };

  let pollMode = 'normal';
  let releaseSlowPoll = null;
  const realDateNow = Date.now;
  let fakeNow = realDateNow();
  Date.now = () => fakeNow;

  try {
    let ws;
    ws = createThemeWorkshopController({
      hostApi: async (url) => {
        if (url === '/api/theme/config') {
          return {
            ok: true,
            config: {
              enabled: true,
              preset: 'auto',
              onboarding: { workshopStatus: 'done' },
              updater: { autoCheck: true, autoInstall: false },
            },
          };
        }
        if (url.startsWith('/api/github/status')) {
          return { ok: true, currentVersion: '1.2.0', latestVersion: '1.2.99', hasUpdate: true, selfUpdate: { state: 'idle', canSelfUpdate: true } };
        }
        if (url === '/api/system/self-update') {
          return {
            ok: true,
            accepted: true,
            status: { state: 'verifying', progress: 60, targetVersion: '1.2.99', message: '正在校验 v1.2.99...' },
          };
        }
        if (url.startsWith('/api/system/update-status')) {
          if (pollMode === 'slow-verifying') {
            return new Promise((resolve) => {
              releaseSlowPoll = () => resolve({
                ok: true,
                updater: { state: 'verifying', progress: 60, targetVersion: '1.2.99', message: '陈旧校验中' },
              });
            });
          }
          if (pollMode === 'throw') {
            throw new Error('transient blip');
          }
          if (pollMode === 'restarting') {
            return {
              ok: true,
              updater: { state: 'restarting', progress: 100, targetVersion: '1.2.99', updatedFiles: 8, message: '正在重启...' },
            };
          }
          if (pollMode === 'idle-after-restart') {
            return {
              ok: true,
              updater: { state: 'idle', progress: 0, currentVersion: '1.2.99', targetVersion: '', updatedFiles: 0, message: '' },
            };
          }
          return { ok: true, updater: { state: 'verifying', progress: 60, targetVersion: '1.2.99', message: '正在校验' } };
        }
        return { ok: true };
      },
      assetUrl: (u) => u,
    });

    await ws.loadConfig();
    ws.setTab('workshop');
    ws.setOpen(true);
    await new Promise((r) => setTimeout(r, 20));

    // 1. 乱序轮询保护：发起慢轮询后 SSE 推进到 done，慢响应后到达不得覆盖为 verifying
    pollMode = 'slow-verifying';
    await rootEl.onclick({
      target: { closest: (sel) => (sel === '[data-ws-act]' ? { getAttribute: () => 'self-update' } : null) },
    });
    await new Promise((r) => setTimeout(r, 20));
    ws.syncSelfUpdateStatus({ state: 'done', progress: 100, targetVersion: '1.2.99', updatedFiles: 5, message: '🎉 已更新至 v1.2.99！' });
    releaseSlowPoll?.();
    await new Promise((r) => setTimeout(r, 20));
    assert.doesNotMatch(rootEl.innerHTML, /陈旧校验中/);
    assert.doesNotMatch(rootEl.innerHTML, /校验中/);

    // 2. restarting -> idle 必须保留 targetVersion 并展示“已更新至 v1.2.99”而非“已是最新版本”
    ws.syncSelfUpdateStatus({ state: 'restarting', progress: 100, targetVersion: '1.2.99', updatedFiles: 8, message: '正在重启...' });
    ws.syncSelfUpdateStatus({ state: 'idle', progress: 0, currentVersion: '1.2.99', targetVersion: '', updatedFiles: 0, message: '' });
    assert.match(rootEl.innerHTML, /已更新至 v1\.2\.99/);
    assert.doesNotMatch(rootEl.innerHTML, /已是最新正式版/);

    // 3. HTTP 200 持续返回 restarting 超过 20s 必须兜底解锁按钮
    pollMode = 'restarting';
    ws.syncSelfUpdateStatus({ state: 'restarting', progress: 100, targetVersion: '1.2.99', updatedFiles: 8, message: '正在重启...' });
    fakeNow += 25_000;
    await new Promise((r) => setTimeout(r, 980));
    assert.doesNotMatch(rootEl.innerHTML, /正在重启\.\.\./);

    // 4. 活跃态单次/两次瞬时失败不判死，连续 3 次才降级为 error
    pollMode = 'throw';
    ws.syncSelfUpdateStatus({ state: 'verifying', progress: 65, targetVersion: '1.2.99', message: '正在校验 v1.2.99' });
    await new Promise((r) => setTimeout(r, 1100));
    assert.match(rootEl.innerHTML, /正在校验/);
    await new Promise((r) => setTimeout(r, 2000));
    assert.doesNotMatch(rootEl.innerHTML, /校验中/);
    assert.match(rootEl.innerHTML, /同步更新状态失败/);

    ws.destroy();
  } finally {
    Date.now = realDateNow;
    globalThis.document = prevDoc;
    globalThis.window = prevWin;
  }
});
