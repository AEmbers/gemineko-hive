import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { gzipSync } from 'node:zlib';

import {
  clearProxyCache,
  createProxyFetch,
  proxyFetch,
  redactProxyError,
} from '../src/sidecar/proxy-fetch.mjs';
import {
  createAssetPackManager,
  extractTarGzBufferWithNode,
} from '../src/sidecar/asset-pack-manager.mjs';
import { createGithubPulseService } from '../src/sidecar/github-pulse.mjs';
import { createSelfUpdaterService } from '../src/sidecar/self-updater.mjs';
import { loadCuratedCatalog } from '../src/sidecar/plugin-marketplace.mjs';
import { formatVoiceDownloadErrorSummary } from '../src/cdp/host-voice-runtime.mjs';

function resolveOpensslBin() {
  const gitOpenssl = 'C:\\Program Files\\Git\\usr\\bin\\openssl.exe';
  if (process.platform === 'win32' && fs.existsSync(gitOpenssl)) {
    return gitOpenssl;
  }
  return 'openssl';
}

function generateSelfSignedCert(tmpDir, cn, sanDomains) {
  const keyPath = path.join(tmpDir, `${cn}.key.pem`);
  const certPath = path.join(tmpDir, `${cn}.cert.pem`);
  const sanExt = `subjectAltName=${sanDomains.map((d) => `DNS:${d}`).join(',')}`;
  execFileSync(
    resolveOpensslBin(),
    [
      'req',
      '-x509',
      '-newkey',
      'rsa:2048',
      '-keyout',
      keyPath,
      '-out',
      certPath,
      '-days',
      '1',
      '-nodes',
      '-subj',
      `/CN=${cn}`,
      '-addext',
      sanExt,
    ],
    { stdio: 'pipe', windowsHide: true },
  );
  return {
    key: fs.readFileSync(keyPath),
    cert: fs.readFileSync(certPath),
  };
}

function buildUstarTarGz(files) {
  const blocks = [];
  for (const { name, content } of files) {
    const data = Buffer.isBuffer(content) ? content : Buffer.from(String(content), 'utf8');
    const hdr = Buffer.alloc(512, 0);
    Buffer.from(name, 'utf8').copy(hdr, 0, 0, 100);
    Buffer.from('0000644\0', 'ascii').copy(hdr, 100);
    Buffer.from('0000000\0', 'ascii').copy(hdr, 108);
    Buffer.from('0000000\0', 'ascii').copy(hdr, 116);
    Buffer.from(`${data.length.toString(8).padStart(11, '0')}\0`, 'ascii').copy(hdr, 124);
    Buffer.from('00000000000\0', 'ascii').copy(hdr, 136);
    hdr.fill(0x20, 148, 156);
    hdr[156] = 0x30; // '0' regular file
    Buffer.from('ustar\0', 'ascii').copy(hdr, 257);
    Buffer.from('00', 'ascii').copy(hdr, 263);

    let sum = 0;
    for (let i = 0; i < 512; i += 1) sum += hdr[i];
    Buffer.from(`${sum.toString(8).padStart(6, '0')}\0 `, 'ascii').copy(hdr, 148);

    blocks.push(hdr);
    if (data.length > 0) {
      const pad = (512 - (data.length % 512)) % 512;
      blocks.push(data);
      if (pad > 0) blocks.push(Buffer.alloc(pad, 0));
    }
  }
  blocks.push(Buffer.alloc(1024, 0));
  return gzipSync(Buffer.concat(blocks));
}

function createLoopbackConnectProxy({ httpTargetMap, connectTargetMap, onConnect, onHttpForward }) {
  const server = http.createServer((req, res) => {
    onHttpForward?.(req);
    let u;
    try {
      u = new URL(req.url);
    } catch {
      res.writeHead(400);
      res.end('bad proxy url');
      return;
    }
    const mappedPort = httpTargetMap.get(u.hostname);
    if (!mappedPort) {
      res.writeHead(502);
      res.end('unknown target host');
      return;
    }
    const forwardReq = http.request(
      {
        host: '127.0.0.1',
        port: mappedPort,
        method: req.method,
        path: `${u.pathname}${u.search}`,
        headers: req.headers,
      },
      (upRes) => {
        res.writeHead(upRes.statusCode || 502, upRes.headers);
        upRes.pipe(res);
      },
    );
    forwardReq.on('error', (err) => {
      res.writeHead(502);
      res.end(String(err));
    });
    req.pipe(forwardReq);
  });

  server.on('connect', (req, clientSocket, head) => {
    onConnect?.(req);
    const [host] = String(req.url || '').split(':');
    const mappedPort = connectTargetMap.get(host);
    if (!mappedPort) {
      clientSocket.write('HTTP/1.1 502 Bad Gateway\r\n\r\n');
      clientSocket.destroy();
      return;
    }
    const upstream = net.connect(mappedPort, '127.0.0.1', () => {
      clientSocket.write('HTTP/1.1 200 Connection Established\r\n\r\n');
      if (head?.length) upstream.write(head);
      upstream.pipe(clientSocket);
      clientSocket.pipe(upstream);
    });
    upstream.on('error', () => {
      try { clientSocket.destroy(); } catch {}
    });
    clientSocket.on('error', () => {
      try { upstream.destroy(); } catch {}
    });
  });

  return server;
}

function createLoopbackSocks5Proxy(connectTargetMap) {
  const server = net.createServer((clientSock) => {
    let stage = 'greeting';
    let buf = Buffer.alloc(0);

    const onData = (chunk) => {
      buf = Buffer.concat([buf, chunk]);
      if (stage === 'greeting') {
        if (buf.length < 2) return;
        const nMethods = buf[1];
        if (buf.length < 2 + nMethods) return;
        buf = buf.subarray(2 + nMethods);
        stage = 'request';
        clientSock.write(Buffer.from([0x05, 0x00]));
      }
      if (stage === 'request') {
        if (buf.length < 4) return;
        const atyp = buf[3];
        let host = '';
        let reqLen = 0;
        if (atyp === 0x03) {
          if (buf.length < 5) return;
          const len = buf[4];
          reqLen = 5 + len + 2;
          if (buf.length < reqLen) return;
          host = buf.subarray(5, 5 + len).toString('utf8');
        } else if (atyp === 0x01) {
          reqLen = 4 + 4 + 2;
          if (buf.length < reqLen) return;
          host = `${buf[4]}.${buf[5]}.${buf[6]}.${buf[7]}`;
        } else {
          clientSock.destroy();
          return;
        }
        const rest = buf.subarray(reqLen);
        clientSock.off('data', onData);

        const mappedPort = connectTargetMap.get(host);
        if (!mappedPort) {
          clientSock.write(Buffer.from([0x05, 0x04, 0x00, 0x01, 0, 0, 0, 0, 0, 0]));
          clientSock.destroy();
          return;
        }
        const upstream = net.connect(mappedPort, '127.0.0.1', () => {
          clientSock.write(Buffer.from([0x05, 0x00, 0x00, 0x01, 127, 0, 0, 1, 0, 0]));
          if (rest.length) upstream.write(rest);
          upstream.pipe(clientSock);
          clientSock.pipe(upstream);
        });
        upstream.on('error', () => clientSock.destroy());
      }
    };
    clientSock.on('data', onData);
    clientSock.on('error', () => {});
  });
  return server;
}

async function getUnusedPort() {
  const srv = net.createServer();
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const port = srv.address().port;
  await new Promise((r) => srv.close(r));
  return port;
}

test('真实本地回环集成测试：HTTP/HTTPS CONNECT 代理、跨主机 302 重定向、SOCKS5、死代理直连回退与凭据脱敏', async () => {
  clearProxyCache();
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gk-proxy-loopback-'));

  const certA = generateSelfSignedCert(tmpDir, 'mock-github.test', ['mock-github.test']);
  const certB = generateSelfSignedCert(tmpDir, 'mock-cdn.test', ['mock-cdn.test']);

  const receivedCdnHeaders = [];
  let proxyConnectCount = 0;
  let proxyHttpCount = 0;

  // 构建一个真实的 .tar.gz 语音包（v1.2.10 目录布局 voices/<role>/switch-in-1.mp3）
  const voiceTarGz = buildUstarTarGz([
    { name: 'manifest.json', content: JSON.stringify({ version: '1.2.10', roles: ['hydrogen', 'carbon', 'claude', 'gpt', 'neon'] }) },
    { name: 'voices/hydrogen/switch-in-1.mp3', content: 'ID3-HYDROGEN' },
    { name: 'voices/carbon/switch-in-1.mp3', content: 'ID3-CARBON' },
    { name: 'voices/claude/switch-in-1.mp3', content: 'ID3-CLAUDE' },
    { name: 'voices/gpt/switch-in-1.mp3', content: 'ID3-GPT' },
  ]);
  const voiceShaHex = createHash('sha256').update(voiceTarGz).digest('hex');

  // 1. 目标 HTTP 服务器
  const httpTarget = http.createServer((req, res) => {
    if (req.url === '/ping') {
      res.writeHead(200, { 'Content-Type': 'text/plain' });
      res.end('pong-http');
      return;
    }
    if (req.url === '/redirect-to-cdn') {
      res.writeHead(302, { Location: 'https://mock-cdn.test/payload.txt' });
      res.end();
      return;
    }
    res.writeHead(404);
    res.end('not found');
  });

  // 2. 目标 HTTPS 服务器 A（模拟 github.com 发布页，返回 302 到 CDN B 及托管 tar.gz）
  const httpsTargetA = https.createServer({ key: certA.key, cert: certA.cert }, (req, res) => {
    if (req.url === '/releases/download/v1.2.10/gemineko-voice-pack-v1.2.10.tar.gz') {
      res.writeHead(302, { Location: 'https://mock-cdn.test/assets/gemineko-voice-pack-v1.2.10.tar.gz' });
      res.end();
      return;
    }
    if (req.url === '/releases/download/v1.2.10/gemineko-voice-pack-v1.2.10.tar.gz.sha256') {
      res.writeHead(200, { 'Content-Type': 'text/plain' });
      res.end(`${voiceShaHex}  gemineko-voice-pack-v1.2.10.tar.gz\n`);
      return;
    }
    if (req.url === '/custom-plugins-registry.json') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ plugins: [{ name: 'demo-proxy-plugin', repoUrl: 'https://github.com/AEmbers/demo-proxy-plugin', description: 'via proxy' }] }));
      return;
    }
    if (req.url === '/repos/AEmbers/gemineko-hive') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ stargazers_count: 123, forks_count: 45 }));
      return;
    }
    if (req.url === '/releases/download/v1.2.11/archive.tar.gz') {
      res.writeHead(200, { 'Content-Type': 'application/gzip' });
      res.end(Buffer.alloc(2048, 0x42));
      return;
    }
    if (req.url === '/repos/AEmbers/gemineko-hive/releases/latest') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ tag_name: 'v9.9.9', body: 'Proxy release test', html_url: 'https://github.com/AEmbers/gemineko-hive/releases/tag/v9.9.9' }));
      return;
    }
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true, host: 'mock-github.test' }));
  });

  // 3. 目标 HTTPS 服务器 B（模拟 release-assets.githubusercontent.com CDN）
  const httpsTargetB = https.createServer({ key: certB.key, cert: certB.cert }, (req, res) => {
    receivedCdnHeaders.push({ ...req.headers });
    if (req.url === '/payload.txt') {
      res.writeHead(200, { 'Content-Type': 'text/plain' });
      res.end('cdn-payload-ok');
      return;
    }
    if (req.url === '/assets/gemineko-voice-pack-v1.2.10.tar.gz') {
      res.writeHead(200, { 'Content-Type': 'application/gzip', 'Content-Length': voiceTarGz.length });
      res.end(voiceTarGz);
      return;
    }
    res.writeHead(404);
    res.end('cdn miss');
  });

  await Promise.all([
    new Promise((r) => httpTarget.listen(0, '127.0.0.1', r)),
    new Promise((r) => httpsTargetA.listen(0, '127.0.0.1', r)),
    new Promise((r) => httpsTargetB.listen(0, '127.0.0.1', r)),
  ]);

  const httpTargetPort = httpTarget.address().port;
  const httpsAPort = httpsTargetA.address().port;
  const httpsBPort = httpsTargetB.address().port;

  const httpMap = new Map([['mock-http.test', httpTargetPort]]);
  const connectMap = new Map([
    ['mock-github.test', httpsAPort],
    ['mock-cdn.test', httpsBPort],
  ]);

  const httpProxy = createLoopbackConnectProxy({
    httpTargetMap: httpMap,
    connectTargetMap: connectMap,
    onConnect: () => { proxyConnectCount += 1; },
    onHttpForward: () => { proxyHttpCount += 1; },
  });
  const socks5Proxy = createLoopbackSocks5Proxy(connectMap);

  await Promise.all([
    new Promise((r) => httpProxy.listen(0, '127.0.0.1', r)),
    new Promise((r) => socks5Proxy.listen(0, '127.0.0.1', r)),
  ]);
  const httpProxyPort = httpProxy.address().port;
  const socksProxyPort = socks5Proxy.address().port;
  const deadPort = await getUnusedPort();

  try {
    // 场景 1：仅配置 Windows 注册表系统代理（无 env 变量、无 TUN），验证 HTTP 与 HTTPS CONNECT + 302 跨主机重定向 + 敏感头剥离
    const winProxyOpts = {
      platform: 'win32',
      env: {},
      readWindowsProxyFn: async () => ({
        enabled: true,
        proxies: {
          http: `http://127.0.0.1:${httpProxyPort}`,
          https: `http://127.0.0.1:${httpProxyPort}`,
        },
        bypass: ['<local>'],
      }),
      tlsOptions: { ca: [certA.cert, certB.cert] },
    };

    const rHttp = await proxyFetch('http://mock-http.test/ping', winProxyOpts);
    assert.equal(rHttp.status, 200);
    assert.equal(await rHttp.text(), 'pong-http');
    assert.equal(proxyHttpCount >= 1, true);

    const rRedirect = await proxyFetch('http://mock-http.test/redirect-to-cdn', {
      ...winProxyOpts,
      headers: {
        Authorization: 'Bearer super-secret-token',
        Cookie: 'session=abc',
        'X-Custom-Header': 'keep-me',
      },
    });
    assert.equal(rRedirect.status, 200);
    assert.equal(await rRedirect.text(), 'cdn-payload-ok');
    assert.equal(proxyConnectCount >= 1, true);
    // 跨主机重定向后敏感头必须被剥离，普通头保留
    assert.equal(receivedCdnHeaders.length, 1);
    assert.equal(receivedCdnHeaders[0].authorization, undefined);
    assert.equal(receivedCdnHeaders[0].cookie, undefined);
    assert.equal(receivedCdnHeaders[0]['x-custom-header'], 'keep-me');

    // 场景 2：通过真实本地 HTTP 代理下载并 SHA-256 校验解压 v1.2.10 .tar.gz 语音包
    const vpDir = path.join(tmpDir, 'voice-pack-v12');
    const mgr = createAssetPackManager({
      voicePackDir: vpDir,
      releaseBaseUrl: 'https://mock-github.test/releases/download/v1.2.10',
      fetchImpl: createProxyFetch(winProxyOpts),
    });
    const vpRes = await mgr.ensureVoicePackDownloaded();
    assert.equal(vpRes.installed, true);
    assert.equal(vpRes.state, 'ready');
    const resolvedAudio = mgr.resolveVoiceAudioFile('hydrogen', 'switch-in-1', path.join(tmpDir, 'missing-repo-audio'));
    assert.equal(resolvedAudio.ok, true);
    assert.equal(fs.readFileSync(resolvedAudio.absPath, 'utf8'), 'ID3-HYDROGEN');

    // 场景 3：老版本 ~/.gemineko-hive/voice-packs/v0.9 布局免重下自动识别
    const v09Dir = path.join(tmpDir, 'voice-pack-v09');
    fs.mkdirSync(path.join(v09Dir, 'claude'), { recursive: true });
    for (const r of ['hydrogen', 'carbon', 'claude', 'gpt']) {
      fs.mkdirSync(path.join(v09Dir, r), { recursive: true });
      fs.writeFileSync(path.join(v09Dir, r, 'switch-in-1.mp3'), `OLD-${r}`);
    }
    const mgrLegacy = createAssetPackManager({
      voicePackDir: v09Dir,
      fetchImpl: async () => { throw new Error('should not re-download legacy v0.9'); },
    });
    const legacyStatus = await mgrLegacy.ensureVoicePackDownloaded(false);
    assert.equal(legacyStatus.installed, true);
    assert.equal(legacyStatus.state, 'ready');
    assert.equal(fs.readFileSync(mgrLegacy.resolveVoiceAudioFile('claude', 'switch-in-1', tmpDir).absPath, 'utf8'), 'OLD-claude');

    // 场景 4：SOCKS5 本地回环代理直通 HTTPS
    const rSocks = await proxyFetch('https://mock-github.test/api/test', {
      env: { HTTPS_PROXY: `socks5://127.0.0.1:${socksProxyPort}` },
      tlsOptions: { ca: [certA.cert] },
      fallbackToDirect: false,
    });
    assert.equal(rSocks.status, 200);
    assert.deepEqual(await rSocks.json(), { ok: true, host: 'mock-github.test' });

    // 场景 5：死代理优雅回退直连成功
    const rFallback = await proxyFetch(`http://mock-http.test:${httpTargetPort}/ping`, {
      platform: 'win32',
      env: {},
      readWindowsProxyFn: async () => ({
        enabled: true,
        proxies: { http: `http://127.0.0.1:${deadPort}` },
        bypass: [],
      }),
      lookup: (_host, opts, cb) => (opts?.all ? cb(null, [{ address: '127.0.0.1', family: 4 }]) : cb(null, '127.0.0.1', 4)),
    });
    assert.equal(rFallback.status, 200);
    assert.equal(await rFallback.text(), 'pong-http');

    // 场景 5b：官方直连/代理失败时自动回退国内镜像（ghfast.top）并经代理下载成功
    const mirrorHits = [];
    const assetMgrMirror = createAssetPackManager({
      skinsDir: path.join(tmpDir, 'skins-mirror'),
      fetchImpl: async (url) => {
        mirrorHits.push(url);
        if (String(url).startsWith('https://ghfast.top/')) {
          // 返回最小合法空 ZIP (EOCD 22 bytes) 会因解压为空或 <64B 被拒；使用 mock zip 提取或真实最小 ZIP
          return new Response(Buffer.alloc(128, 0x50), { status: 200 });
        }
        throw new Error('ECONNRESET direct github');
      },
      extractZipFn: async (_zipPath, destDir) => {
        fs.mkdirSync(destDir, { recursive: true });
        fs.writeFileSync(path.join(destDir, 'neon-thinking.png'), 'png');
      },
    });
    const skinMirrorRes = await assetMgrMirror.downloadSkinPack('crown');
    assert.equal(skinMirrorRes.ok, true);
    assert.equal(mirrorHits[0], 'https://github.com/AEmbers/gemineko-hive/releases/download/v0.9.0/gemineko-skin-crown-v0.9.zip');
    assert.equal(mirrorHits[1], 'https://ghfast.top/https://github.com/AEmbers/gemineko-hive/releases/download/v0.9.0/gemineko-skin-crown-v0.9.zip');

    // 场景 6：本机回环地址永远绕过代理（即使配置了活跃代理也绝对不走代理计数）
    const connectBefore = proxyConnectCount;
    const httpBefore = proxyHttpCount;
    const rLoop = await proxyFetch(`http://127.0.0.1:${httpTargetPort}/ping`, {
      ...winProxyOpts,
      readWindowsProxyFn: async () => ({
        enabled: true,
        proxies: { http: `http://127.0.0.1:${httpProxyPort}` },
        bypass: [],
      }),
    });
    assert.equal(rLoop.status, 200);
    assert.equal(await rLoop.text(), 'pong-http');
    assert.equal(proxyConnectCount, connectBefore);
    assert.equal(proxyHttpCount, httpBefore);

    // 场景 7：带 user:pass@ 的代理报错时零明文凭据泄露（含语音下载提示条摘要）
    const secretUser = 'aliceTopSecret';
    const secretPass = 'pAssW0rdXYZ999';
    let caughtMsg = '';
    try {
      await proxyFetch('https://mock-github.test/fail', {
        env: { HTTPS_PROXY: `http://${secretUser}:${secretPass}@127.0.0.1:${deadPort}` },
        fallbackToDirect: false,
      });
    } catch (err) {
      caughtMsg = err?.message || String(err);
    }
    assert.ok(caughtMsg.length > 0);
    assert.equal(caughtMsg.includes(secretUser), false);
    assert.equal(caughtMsg.includes(secretPass), false);

    const errBanner = formatVoiceDownloadErrorSummary(
      redactProxyError(`下载失败: http://${secretUser}:${secretPass}@127.0.0.1:${deadPort} ECONNREFUSED`),
    );
    assert.equal(errBanner.shortText.includes(secretUser), false);
    assert.equal(errBanner.shortText.includes(secretPass), false);
    assert.equal(errBanner.tooltipText.includes(secretPass), false);
    assert.ok(errBanner.shortText.includes('***'));

    // 场景 8：tar.gz 安全校验必须拦截路径穿越
    const maliciousTarGz = buildUstarTarGz([{ name: '../../evil.txt', content: 'pwn' }]);
    assert.throws(() => extractTarGzBufferWithNode(maliciousTarGz, path.join(tmpDir, 'tar-out')), /越界/);

    // 场景 9：Sidecar 外网模块（plugin-marketplace / github-pulse / self-updater）经系统代理端到端验证
    const proxyFetchFn = createProxyFetch(winProxyOpts);
    const catRes = await loadCuratedCatalog({
      registryUrl: 'https://mock-github.test/custom-plugins-registry.json',
      fetchImpl: proxyFetchFn,
    });
    assert.equal(catRes.customRegistryLoaded, true);
    assert.ok(catRes.catalog.some((p) => p.repoUrl === 'https://github.com/AEmbers/demo-proxy-plugin'));

    const pulse = createGithubPulseService({
      cachePath: path.join(tmpDir, 'gh-pulse.json'),
      currentVersion: '1.2.10',
      fetchImpl: async (url, init) => {
        const mapped = String(url).replace('https://api.github.com/', 'https://mock-github.test/');
        return proxyFetchFn(mapped, init);
      },
    });
    const pulseSt = await pulse.getStatus({ forceRefresh: true });
    assert.equal(pulseSt.source, 'github-live');
    assert.equal(pulseSt.stars, 123);
    assert.equal(pulseSt.latestVersion, '9.9.9');

    const updaterTarget = path.join(tmpDir, 'updater-target');
    fs.mkdirSync(updaterTarget, { recursive: true });
    const updater = createSelfUpdaterService({
      repoRoot: updaterTarget,
      currentVersion: '1.2.10',
      githubPulse: { getStatus: async () => ({ ok: true, latestVersion: '1.2.11', hasUpdate: true }) },
      fetchFn: async (_url, init) => proxyFetchFn('https://mock-github.test/releases/download/v1.2.11/archive.tar.gz', init),
      extractFn: async (_archive, outDir) => {
        const root = path.join(outDir, 'gemineko-hive-1.2.11');
        fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
        fs.mkdirSync(path.join(root, 'sidecars', 'hive_board'), { recursive: true });
        fs.mkdirSync(path.join(root, 'src', 'sidecar'), { recursive: true });
        fs.mkdirSync(path.join(root, 'widgets'), { recursive: true });
        fs.writeFileSync(path.join(root, 'package.json'), JSON.stringify({ name: 'gemineko-hive', version: '1.2.11' }));
        fs.writeFileSync(path.join(root, 'plugin.json'), '{}');
        fs.writeFileSync(path.join(root, 'dist', 'gemineko-hive.js'), Buffer.alloc(60 * 1024, 0x20));
        fs.writeFileSync(path.join(root, 'sidecars', 'hive_board', 'main.mjs'), '');
        fs.writeFileSync(path.join(root, 'src', 'sidecar', 'server.mjs'), '');
        fs.writeFileSync(path.join(root, 'widgets', 'registry.json'), '{}');
      },
      scheduleRestart: () => {},
    });
    const updRes = await updater.runUpdate();
    assert.equal(updRes.ok, true, updRes.error || 'self-update failed');
    assert.equal(updRes.toVersion, '1.2.11');
  } finally {
    httpProxy.close();
    socks5Proxy.close();
    httpTarget.close();
    httpsTargetA.close();
    httpsTargetB.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
