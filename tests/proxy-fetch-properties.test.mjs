import test from 'node:test';
import assert from 'node:assert/strict';

import {
  buildGithubMirrorCandidates,
  isLoopbackHost,
  parseBypassList,
  parseMacScutilProxy,
  parseWindowsProxyServer,
  parseWindowsRegQueryOutput,
  redactProxyError,
  redactProxyUrl,
  resolveProxyConfigForUrl,
  shouldBypassProxy,
  stripSensitiveHeadersOnCrossHost,
} from '../src/sidecar/proxy-fetch.mjs';
import { formatVoiceDownloadErrorSummary } from '../src/cdp/host-voice-runtime.mjs';

const PROPERTY_ITERATIONS = 120;
const BASE_SEED = 0x51a7c0de;

function createMulberry32(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick(rng, arr) {
  return arr[Math.floor(rng() * arr.length)];
}

function randInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

function randIdent(rng, len = 8) {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let out = '';
  for (let i = 0; i < len; i += 1) {
    out += chars[Math.floor(rng() * chars.length)];
  }
  return out;
}

test('属性测试 1：Windows ProxyServer 与注册表解析不变量（>=120 组确定性随机样本）', () => {
  const rng = createMulberry32(BASE_SEED + 1);

  for (let i = 0; i < PROPERTY_ITERATIONS; i += 1) {
    const port = randInt(rng, 1024, 65534);
    const host = pick(rng, ['127.0.0.1', '10.0.0.2', 'proxy.local', '[::1]']);
    const user = `u${randIdent(rng, 6)}`;
    const pass = `p${randIdent(rng, 8)}`;

    // 1a. 单地址格式（裸 host:port 或带协议）
    const scheme = pick(rng, ['', 'http://', 'https://', 'socks5://']);
    const auth = rng() < 0.4 ? `${user}:${pass}@` : '';
    const singleRaw = scheme ? `${scheme}${auth}${host}:${port}` : `${auth}${host}:${port}`;
    const singleParsed = parseWindowsProxyServer(singleRaw);
    const expectedAuth = auth;
    if (scheme === 'socks5://') {
      assert.equal(
        singleParsed.socks,
        `socks5://${expectedAuth}${host}:${port}`,
        `seed=${BASE_SEED + 1} iter=${i} raw=${singleRaw}`,
      );
      assert.equal(singleParsed.all, singleParsed.socks);
    } else {
      const expectedProto = scheme || 'http://';
      assert.equal(
        singleParsed.http,
        `${expectedProto}${expectedAuth}${host}:${port}`,
        `seed=${BASE_SEED + 1} iter=${i} raw=${singleRaw}`,
      );
      assert.equal(singleParsed.https, singleParsed.http);
    }

    // 1b. 分协议格式（http=...;https=...;socks=...）
    const pHttp = randInt(rng, 2000, 30000);
    const pHttps = randInt(rng, 30001, 45000);
    const pSocks = randInt(rng, 45001, 65000);
    const multiRaw = `http=127.0.0.1:${pHttp}; https=${host}:${pHttps}; socks=127.0.0.1:${pSocks}`;
    const multiParsed = parseWindowsProxyServer(multiRaw);
    assert.equal(multiParsed.http, `http://127.0.0.1:${pHttp}`, `seed=${BASE_SEED + 1} iter=${i}`);
    assert.equal(multiParsed.https, `http://${host}:${pHttps}`, `seed=${BASE_SEED + 1} iter=${i}`);
    assert.equal(multiParsed.socks, `socks5://127.0.0.1:${pSocks}`, `seed=${BASE_SEED + 1} iter=${i}`);

    // 1c. 畸形输入不得抛异常且必须返回空对象或跳过非法段
    const malformed = pick(rng, ['', '   ', ':::', 'http=', '127.0.0.1:0', '127.0.0.1:99999', 'javascript:alert(1)', 'not a proxy']);
    const malParsed = parseWindowsProxyServer(malformed);
    assert.deepEqual(malParsed, {}, `seed=${BASE_SEED + 1} iter=${i} malformed=${malformed}`);

    // 1d. ProxyEnable = 0x0 时即使 ProxyServer 合法也必须保持关闭
    const regDisabled = [
      'HKEY_CURRENT_USER\\Software\\Microsoft\\Windows\\CurrentVersion\\Internet Settings',
      '    ProxyEnable    REG_DWORD    0x0',
      `    ProxyServer    REG_SZ    127.0.0.1:${pHttp}`,
      '    ProxyOverride    REG_SZ    <local>;*.corp.test',
    ].join('\r\n');
    const regParsedOff = parseWindowsRegQueryOutput(regDisabled);
    assert.equal(regParsedOff.enabled, false, `seed=${BASE_SEED + 1} iter=${i}`);
    assert.deepEqual(regParsedOff.proxies, {}, `seed=${BASE_SEED + 1} iter=${i}`);

    // 1e. ProxyEnable = 0x1 时正确启用并解析 ProxyOverride
    const regEnabled = regDisabled.replace('0x0', '0x1');
    const regParsedOn = parseWindowsRegQueryOutput(regEnabled);
    assert.equal(regParsedOn.enabled, true, `seed=${BASE_SEED + 1} iter=${i}`);
    assert.equal(regParsedOn.proxies.https, `http://127.0.0.1:${pHttp}`);
    assert.deepEqual(regParsedOn.bypass, ['<local>', '*.corp.test']);
  }
});

test('属性测试 2：本机回环永不走代理、NO_PROXY/ProxyOverride 与优先级不变量（>=120 组）', async () => {
  const rng = createMulberry32(BASE_SEED + 2);

  for (let i = 0; i < PROPERTY_ITERATIONS; i += 1) {
    const port = randInt(rng, 1024, 65000);
    const oct2 = randInt(rng, 0, 255);
    const oct3 = randInt(rng, 0, 255);
    const oct4 = randInt(rng, 1, 254);
    const loopbackUrl = pick(rng, [
      `http://127.0.0.1:${port}/api`,
      `http://127.${oct2}.${oct3}.${oct4}:${port}/cdp`,
      `http://localhost:${port}/json/list`,
      `https://sub.localhost:${port}/health`,
      `http://[::1]:${port}/sse`,
      `http://[0:0:0:0:0:0:0:1]:${port}/`,
      `http://[::ffff:127.0.0.1]:${port}/`,
      `http://0.0.0.0:${port}/`,
    ]);

    assert.equal(isLoopbackHost(new URL(loopbackUrl).hostname), true, `seed=${BASE_SEED + 2} iter=${i} url=${loopbackUrl}`);
    assert.equal(shouldBypassProxy(loopbackUrl, []), true, `seed=${BASE_SEED + 2} iter=${i} url=${loopbackUrl}`);

    const resolvedLoopback = await resolveProxyConfigForUrl(loopbackUrl, {
      platform: 'win32',
      env: { HTTPS_PROXY: 'http://127.0.0.1:7890', HTTP_PROXY: 'http://127.0.0.1:7890', ALL_PROXY: 'socks5://127.0.0.1:7891' },
      readWindowsProxyFn: async () => ({
        enabled: true,
        proxies: { http: 'http://127.0.0.1:7890', https: 'http://127.0.0.1:7890' },
        bypass: [],
      }),
    });
    assert.equal(resolvedLoopback.mode, 'direct', `seed=${BASE_SEED + 2} iter=${i} url=${loopbackUrl}`);
    assert.equal(resolvedLoopback.reason, 'loopback', `seed=${BASE_SEED + 2} iter=${i} url=${loopbackUrl}`);

    // ProxyOverride / NO_PROXY 命中测试
    const dom = `${randIdent(rng, 6)}.example.com`;
    const sub = `${randIdent(rng, 4)}.${dom}`;
    const extTarget = `https://${sub}/data.json`;
    assert.equal(shouldBypassProxy(extTarget, parseBypassList(`*.${dom};<local>`, ';')), true, `seed=${BASE_SEED + 2} iter=${i}`);
    assert.equal(shouldBypassProxy('http://intranet:8080/status', ['<local>']), true, `seed=${BASE_SEED + 2} iter=${i}`);
    assert.equal(shouldBypassProxy('https://10.23.45.6/api', ['10.0.0.0/8']), true, `seed=${BASE_SEED + 2} iter=${i}`);
    assert.equal(shouldBypassProxy('https://github.com/AEmbers/gemineko-hive', ['<local>', '*.example.com', '10.0.0.0/8']), false);

    // 环境变量优先于系统代理
    const envPort = randInt(rng, 10000, 20000);
    const sysPort = randInt(rng, 20001, 30000);
    const resolvedEnvFirst = await resolveProxyConfigForUrl('https://github.com/AEmbers/gemineko-hive', {
      platform: 'win32',
      env: { HTTPS_PROXY: `http://127.0.0.1:${envPort}` },
      readWindowsProxyFn: async () => ({
        enabled: true,
        proxies: { https: `http://127.0.0.1:${sysPort}` },
        bypass: [],
      }),
    });
    assert.equal(resolvedEnvFirst.mode, 'proxy');
    assert.equal(resolvedEnvFirst.proxyUrl, `http://127.0.0.1:${envPort}`);
    assert.equal(resolvedEnvFirst.source, 'env');

    // NO_PROXY 命中时必须强制直连，忽略环境与系统代理
    const resolvedNoProxy = await resolveProxyConfigForUrl(`https://${sub}/x`, {
      platform: 'win32',
      env: { HTTPS_PROXY: `http://127.0.0.1:${envPort}`, NO_PROXY: `.${dom}` },
      readWindowsProxyFn: async () => ({
        enabled: true,
        proxies: { https: `http://127.0.0.1:${sysPort}` },
        bypass: [],
      }),
    });
    assert.equal(resolvedNoProxy.mode, 'direct');
    assert.equal(resolvedNoProxy.reason, 'no_proxy');

    // macOS scutil --proxy 解析验证
    const macOut = [
      '<dictionary> {',
      '  HTTPEnable : 1',
      `  HTTPPort : ${sysPort}`,
      '  HTTPProxy : 127.0.0.1',
      '  HTTPSEnable : 1',
      `  HTTPSPort : ${sysPort}`,
      '  HTTPSProxy : 127.0.0.1',
      '  ExceptionsList : <array> {',
      `    0 : *.${dom}`,
      '    1 : 169.254/16',
      '  }',
      '}',
    ].join('\n');
    const macParsed = parseMacScutilProxy(macOut);
    assert.equal(macParsed.enabled, true);
    assert.equal(macParsed.proxies.https, `http://127.0.0.1:${sysPort}`);
    assert.equal(shouldBypassProxy('https://169.254.10.5/', macParsed.bypass), true);
  }
});

test('属性测试 3：GitHub 镜像候选构造、跨主机敏感头剥离与代理凭据脱敏不变量（>=120 组）', () => {
  const rng = createMulberry32(BASE_SEED + 3);

  for (let i = 0; i < PROPERTY_ITERATIONS; i += 1) {
    const slug = `${randIdent(rng, 5)}/${randIdent(rng, 7)}`;
    const file = `${randIdent(rng, 6)}.tar.gz`;
    const ghUrl = `https://github.com/${slug}/releases/download/v1.2.10/${file}`;
    const rawUrl = `https://raw.githubusercontent.com/${slug}/main/themes/registry.json`;
    const otherUrl = `https://cdn.${randIdent(rng, 5)}.org/assets/${file}`;

    const ghMirrors = buildGithubMirrorCandidates(ghUrl);
    assert.deepEqual(
      ghMirrors,
      [ghUrl, `https://ghfast.top/${ghUrl}`, `https://gh-proxy.com/${ghUrl}`],
      `seed=${BASE_SEED + 3} iter=${i}`,
    );
    // 幂等性：已被镜像包裹过的链接绝不重复叠加前缀
    assert.deepEqual(buildGithubMirrorCandidates(ghMirrors[1]), [ghMirrors[1]]);
    assert.deepEqual(buildGithubMirrorCandidates(rawUrl), [rawUrl, `https://ghfast.top/${rawUrl}`, `https://gh-proxy.com/${rawUrl}`]);
    assert.deepEqual(buildGithubMirrorCandidates(otherUrl), [otherUrl]);

    // 代理凭据脱敏不变量
    const user = `usr_${randIdent(rng, 7)}`;
    const pass = `sec_${randIdent(rng, 9)}`;
    const pPort = randInt(rng, 1080, 65000);
    const secretProxy = `${pick(rng, ['http', 'https', 'socks5'])}://${user}:${pass}@proxy.${randIdent(rng, 4)}.local:${pPort}`;
    const maskedUrl = redactProxyUrl(secretProxy);
    const maskedErr = redactProxyError(new Error(`connect failed via ${secretProxy} (ECONNREFUSED)`));
    const bannerSummary = formatVoiceDownloadErrorSummary(`下载失败: connect ${secretProxy}\nECONNREFUSED`);

    for (const output of [maskedUrl, maskedErr, bannerSummary.shortText, bannerSummary.tooltipText]) {
      assert.equal(output.includes(user), false, `seed=${BASE_SEED + 3} iter=${i} leaked user in "${output}"`);
      assert.equal(output.includes(pass), false, `seed=${BASE_SEED + 3} iter=${i} leaked pass in "${output}"`);
    }

    // 跨主机重定向敏感头剥离不变量
    const token = `tok_${randIdent(rng, 10)}`;
    const cookie = `sid=${randIdent(rng, 8)}`;
    const pAuth = `Basic ${randIdent(rng, 12)}`;
    const origHeaders = {
      Authorization: `Bearer ${token}`,
      Cookie: cookie,
      'Proxy-Authorization': pAuth,
      'X-Api-Key': randIdent(rng, 8),
      'User-Agent': 'gemineko-hive/1.2.10',
      Accept: 'application/octet-stream',
    };

    const sameHostHeaders = stripSensitiveHeadersOnCrossHost(
      origHeaders,
      'https://github.com/AEmbers/gemineko-hive/releases/download/v1.2.10/a.tar.gz',
      'https://github.com/AEmbers/gemineko-hive/releases/download/v1.2.10/b.tar.gz',
    );
    assert.equal(sameHostHeaders.Authorization, `Bearer ${token}`);
    assert.equal(sameHostHeaders.Cookie, cookie);
    assert.equal(sameHostHeaders['Proxy-Authorization'], pAuth);

    const crossHostHeaders = stripSensitiveHeadersOnCrossHost(
      origHeaders,
      'https://github.com/AEmbers/gemineko-hive/releases/download/v1.2.10/a.tar.gz',
      'https://release-assets.githubusercontent.com/github-production-release-asset/123',
    );
    const crossLowKeys = Object.keys(crossHostHeaders).map((k) => k.toLowerCase());
    assert.equal(crossLowKeys.includes('authorization'), false, `seed=${BASE_SEED + 3} iter=${i}`);
    assert.equal(crossLowKeys.includes('cookie'), false, `seed=${BASE_SEED + 3} iter=${i}`);
    assert.equal(crossLowKeys.includes('proxy-authorization'), false, `seed=${BASE_SEED + 3} iter=${i}`);
    assert.equal(crossLowKeys.includes('x-api-key'), false, `seed=${BASE_SEED + 3} iter=${i}`);
    assert.equal(crossHostHeaders['User-Agent'], 'gemineko-hive/1.2.10');
    assert.equal(crossHostHeaders.Accept, 'application/octet-stream');
  }
});
