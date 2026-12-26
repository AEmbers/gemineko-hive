/**
 * @file 零外部依赖的系统/环境变量代理探测与 HTTP/HTTPS/SOCKS5 代理传输层（兼容 Node 20+/24+ ESM）。
 * 设计目标：
 * 1. 自动识别环境变量（HTTP_PROXY/HTTPS_PROXY/ALL_PROXY/NO_PROXY）、Windows 注册表系统代理与 macOS `scutil --proxy`；
 * 2. 本机回环地址（127.0.0.1 / localhost / ::1 等）永远绕过代理，绝不干扰本地 CDP 与 Sidecar 内部通信；
 * 3. `https://` 目标经 HTTP 代理时通过原生 `CONNECT` + `tls.connect` 隧道传输，`socks5://` 通过最小 RFC 1928 握手；
 * 4. 跨主机重定向（301/302/303/307/308）按新主机重算代理并剥离敏感请求头；
 * 5. 探测到失效/残留死代理时自动回退直连，并在日志与异常中彻底脱敏代理凭据。
 */

import { execFile as execFileCb } from 'node:child_process';
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';
import { Readable } from 'node:stream';
import tls from 'node:tls';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFileCb);

export const DEFAULT_PROXY_CACHE_TTL_MS = 5000;
export const DEFAULT_PROXY_CONNECT_TIMEOUT_MS = 8000;
export const DEFAULT_REQUEST_TIMEOUT_MS = 30_000;
export const MAX_REDIRECTS = 10;

export const SENSITIVE_REDIRECT_HEADERS = Object.freeze([
  'authorization',
  'cookie',
  'proxy-authorization',
  'x-api-key',
]);

export const GITHUB_MIRROR_PREFIXES = Object.freeze([
  'https://ghfast.top/',
  'https://gh-proxy.com/',
]);

const PROXY_CACHE = {
  win32: { fetchedAt: 0, value: null },
  darwin: { fetchedAt: 0, value: null },
};

/**
 * 标记“代理通道本身连接或握手失败”（区别于目标站返回 4xx/5xx），用于触发安全直连回退。
 */
export class ProxyConnectionError extends Error {
  constructor(message, cause = null) {
    super(redactProxyError(message));
    this.name = 'ProxyConnectionError';
    if (cause) this.cause = cause;
  }
}

/**
 * 清除系统代理短期内存缓存（主要供测试或强制刷新使用）。
 */
export function clearProxyCache() {
  PROXY_CACHE.win32 = { fetchedAt: 0, value: null };
  PROXY_CACHE.darwin = { fetchedAt: 0, value: null };
}

/**
 * 脱敏代理 URL 中的 `user:pass@` 明文凭据，防止泄露至日志或异常信息。
 * @param {string | URL | null | undefined} rawUrl
 * @returns {string}
 */
export function redactProxyUrl(rawUrl) {
  if (rawUrl === null || rawUrl === undefined) return '';
  const text = String(rawUrl).trim();
  if (!text) return '';

  // 先尝试按标准 URL 解析并替换 userinfo
  try {
    const u = new URL(text);
    if (u.username || u.password) {
      const maskedAuth = u.password ? '***:***@' : '***@';
      const portPart = u.port ? `:${u.port}` : '';
      const pathPart = `${u.pathname}${u.search}${u.hash}`;
      return `${u.protocol}//${maskedAuth}${u.hostname}${portPart}${pathPart}`;
    }
    return text;
  } catch {
    // 兜底处理非标准前缀（如 socks=user:pass@127.0.0.1:1080 或裸 user:pass@host:port）
    return text
      .replace(/([a-zA-Z][a-zA-Z0-9+.-]*:\/\/)([^/\s@]+):([^/\s@]*)@/g, '$1***:***@')
      .replace(/([a-zA-Z][a-zA-Z0-9+.-]*:\/\/)([^/\s@]+)@/g, '$1***@')
      .replace(/(^|[;=,\s])([^/\s@;=,:]+):([^/\s@;=,]*)@/g, '$1***:***@')
      .replace(/(^|[;=,\s])([^/\s@;=,]+)@/g, '$1***@');
  }
}

/**
 * 脱敏任意错误对象或文本中可能嵌入的代理凭据。
 * @param {unknown} errOrMessage
 * @returns {string}
 */
export function redactProxyError(errOrMessage) {
  const raw = errOrMessage instanceof Error
    ? (errOrMessage.message || String(errOrMessage))
    : String(errOrMessage ?? '');
  if (!raw) return '';
  return raw
    .replace(/([a-zA-Z][a-zA-Z0-9+.-]*:\/\/)([^\s/@:]+):([^\s/@]*)@/g, '$1***:***@')
    .replace(/([a-zA-Z][a-zA-Z0-9+.-]*:\/\/)([^\s/@]+)@/g, '$1***@');
}

function stripIpv6Brackets(host) {
  const s = String(host || '').trim();
  if (s.startsWith('[') && s.endsWith(']')) {
    return s.slice(1, -1);
  }
  return s;
}

function normalizeHostname(rawHost) {
  let host = stripIpv6Brackets(String(rawHost || '').trim()).toLowerCase();
  const zoneIdx = host.indexOf('%');
  if (zoneIdx !== -1) host = host.slice(0, zoneIdx);
  return host.replace(/\.+$/, '');
}

function isIpv4Loopback(ip) {
  const parts = ip.split('.');
  if (parts.length !== 4) return false;
  const nums = parts.map((p) => (/^\d{1,3}$/.test(p) ? Number(p) : -1));
  if (nums.some((n) => n < 0 || n > 255)) return false;
  return nums[0] === 127 || ip === '0.0.0.0';
}

function expandIpv6Words(ip) {
  if (!ip.includes(':')) return null;
  let work = ip;
  // 处理 IPv4-mapped IPv6，例如 ::ffff:127.0.0.1
  const lastColon = work.lastIndexOf(':');
  const tail = work.slice(lastColon + 1);
  if (tail.includes('.')) {
    const octets = tail.split('.').map((p) => (/^\d{1,3}$/.test(p) ? Number(p) : -1));
    if (octets.length !== 4 || octets.some((n) => n < 0 || n > 255)) return null;
    const hi = ((octets[0] << 8) | octets[1]).toString(16);
    const lo = ((octets[2] << 8) | octets[3]).toString(16);
    work = `${work.slice(0, lastColon)}:${hi}:${lo}`;
  }
  const halves = work.split('::');
  if (halves.length > 2) return null;
  const left = halves[0] ? halves[0].split(':').filter(Boolean) : [];
  const right = halves.length === 2 && halves[1] ? halves[1].split(':').filter(Boolean) : [];
  const missing = 8 - (left.length + right.length);
  if (halves.length === 1 && missing !== 0) return null;
  if (halves.length === 2 && missing < 0) return null;
  const words = [
    ...left,
    ...new Array(Math.max(0, missing)).fill('0'),
    ...right,
  ];
  if (words.length !== 8) return null;
  const parsed = [];
  for (const w of words) {
    if (!/^[0-9a-f]{1,4}$/i.test(w)) return null;
    parsed.push(Number.parseInt(w, 16));
  }
  return parsed;
}

function isIpv6LoopbackOrUnspecified(ip) {
  const words = expandIpv6Words(ip);
  if (!words) return false;
  const allZeroPrefix = words.slice(0, 7).every((w) => w === 0);
  // ::1 或 ::
  if (allZeroPrefix && (words[7] === 1 || words[7] === 0)) return true;
  // ::ffff:127.0.0.0/104 或 ::ffff:0.0.0.0
  const isV4Mapped = words.slice(0, 5).every((w) => w === 0) && words[5] === 0xffff;
  if (isV4Mapped) {
    const firstOctet = (words[6] >> 8) & 0xff;
    if (firstOctet === 127 || (words[6] === 0 && words[7] === 0)) return true;
  }
  return false;
}

/**
 * 判断主机名/IP 是否属于本机回环地址（永远绕过代理的硬不变量）。
 * @param {string} rawHostname
 * @returns {boolean}
 */
export function isLoopbackHost(rawHostname) {
  const host = normalizeHostname(rawHostname);
  if (!host) return false;
  if (host === 'localhost' || host.endsWith('.localhost')) return true;
  if (isIpv4Loopback(host)) return true;
  if (isIpv6LoopbackOrUnspecified(host)) return true;
  return false;
}

/**
 * 规范化代理地址字符串；支持 `host:port`、`http://`、`https://`、`socks5://` 等格式。
 * 畸形或非代理协议返回 `null`。
 * @param {string} rawProxy
 * @param {string} [defaultScheme='http']
 * @returns {string | null}
 */
export function normalizeProxyUrl(rawProxy, defaultScheme = 'http') {
  const raw = String(rawProxy || '').trim();
  if (!raw || /[\s;,\r\n\0]/.test(raw)) return null;

  let candidate = raw;
  if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(candidate)) {
    const scheme = String(defaultScheme || 'http').replace(/:+$/, '').toLowerCase();
    candidate = `${scheme}://${candidate}`;
  }

  let u;
  try {
    u = new URL(candidate);
  } catch {
    return null;
  }

  let proto = u.protocol.toLowerCase();
  if (proto === 'socks:' || proto === 'socks4:' || proto === 'socks4a:') {
    proto = 'socks5:';
  }
  if (!['http:', 'https:', 'socks5:', 'socks5h:'].includes(proto)) {
    return null;
  }
  if (!u.hostname) return null;

  if (u.port) {
    const portNum = Number(u.port);
    if (!Number.isInteger(portNum) || portNum < 1 || portNum > 65535) {
      return null;
    }
  }

  // 若原始输入里显式带了 `:0` 或非法端口，URL 解析也会反映或抛错
  const auth = u.username || u.password
    ? `${u.username}:${u.password}@`
    : '';
  const hostPart = u.hostname.includes(':') && !u.hostname.startsWith('[')
    ? `[${u.hostname}]`
    : u.hostname;
  const portPart = u.port ? `:${u.port}` : '';
  return `${proto}//${auth}${hostPart}${portPart}`;
}

/**
 * 解析 Windows 注册表 `ProxyServer` 字符串。
 * 支持单地址（`127.0.0.1:7890`、`http://...`、`socks5://...`）与分协议格式（`http=...;https=...;socks=...`）。
 * 畸形输入安全返回空对象 `{}`。
 * @param {string} rawProxyServer
 * @returns {{ http?: string, https?: string, socks?: string, all?: string }}
 */
export function parseWindowsProxyServer(rawProxyServer) {
  if (typeof rawProxyServer !== 'string') return {};
  const trimmed = rawProxyServer.trim();
  if (!trimmed) return {};

  if (trimmed.includes('=')) {
    const out = {};
    const segments = trimmed.split(';');
    for (const seg of segments) {
      const part = seg.trim();
      if (!part) continue;
      const eqIdx = part.indexOf('=');
      if (eqIdx <= 0) continue;
      const rawKey = part.slice(0, eqIdx).trim().toLowerCase();
      const rawVal = part.slice(eqIdx + 1).trim();
      if (!rawVal) continue;
      const isSocksKey = rawKey === 'socks' || rawKey === 'socks5' || rawKey === 'socks4';
      const norm = normalizeProxyUrl(rawVal, isSocksKey ? 'socks5' : 'http');
      if (!norm) continue;
      if (rawKey === 'http') out.http = norm;
      else if (rawKey === 'https') out.https = norm;
      else if (isSocksKey) out.socks = norm;
    }
    return out;
  }

  const norm = normalizeProxyUrl(trimmed, 'http');
  if (!norm) return {};
  if (norm.startsWith('socks5:') || norm.startsWith('socks5h:')) {
    return { socks: norm, all: norm };
  }
  return { all: norm, http: norm, https: norm };
}

/**
 * 解析绕过代理规则列表（兼容逗号或分号分隔）。
 * @param {string | string[] | null | undefined} raw
 * @param {RegExp | string} [separator=/[,;]/]
 * @returns {string[]}
 */
export function parseBypassList(raw, separator = /[,;]/) {
  if (Array.isArray(raw)) {
    return raw.map((s) => String(s || '').trim()).filter(Boolean);
  }
  if (typeof raw !== 'string') return [];
  return raw
    .split(separator)
    .map((s) => s.trim())
    .filter(Boolean);
}

function parseIpv4Int(ip) {
  const parts = String(ip || '').split('.');
  if (parts.length !== 4) return null;
  let val = 0;
  for (const p of parts) {
    if (!/^\d{1,3}$/.test(p)) return null;
    const n = Number(p);
    if (n < 0 || n > 255) return null;
    val = (val << 8) | n;
  }
  return val >>> 0;
}

function matchIpv4Cidr(hostname, rule) {
  const m = /^(\d{1,3}(?:\.\d{1,3}){1,3})\/(\d{1,2})$/.exec(rule);
  if (!m) return false;
  const prefix = Number(m[2]);
  if (!Number.isInteger(prefix) || prefix < 0 || prefix > 32) return false;
  // 支持 macOS `169.254/16` 简写
  const octets = m[1].split('.');
  while (octets.length < 4) octets.push('0');
  const ruleIp = parseIpv4Int(octets.join('.'));
  const targetIp = parseIpv4Int(hostname);
  if (ruleIp === null || targetIp === null) return false;
  if (prefix === 0) return true;
  const mask = (0xffffffff << (32 - prefix)) >>> 0;
  return (ruleIp & mask) === (targetIp & mask);
}

function splitRuleHostPort(rule) {
  const s = String(rule || '').trim().toLowerCase();
  if (!s) return { host: '', port: '' };
  if (s.startsWith('[')) {
    const end = s.indexOf(']');
    if (end !== -1) {
      const host = s.slice(1, end);
      const rest = s.slice(end + 1);
      const port = rest.startsWith(':') ? rest.slice(1) : '';
      return { host, port };
    }
  }
  const colonIdx = s.lastIndexOf(':');
  if (colonIdx > 0 && !s.slice(0, colonIdx).includes(':')) {
    const maybePort = s.slice(colonIdx + 1);
    if (/^\d+$/.test(maybePort)) {
      return { host: s.slice(0, colonIdx), port: maybePort };
    }
  }
  return { host: s, port: '' };
}

function globMatch(pattern, text) {
  const escaped = pattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*');
  return new RegExp(`^${escaped}$`, 'i').test(text);
}

/**
 * 判断目标 URL 是否应当绕过代理直连。
 * 硬不变量：本机回环地址永远返回 `true`。
 * @param {string | URL} targetUrl
 * @param {string | string[]} bypassRules
 * @returns {boolean}
 */
export function shouldBypassProxy(targetUrl, bypassRules) {
  let u;
  try {
    u = targetUrl instanceof URL ? targetUrl : new URL(String(targetUrl));
  } catch {
    return false;
  }

  const hostname = normalizeHostname(u.hostname);
  if (isLoopbackHost(hostname)) {
    return true;
  }

  const rules = Array.isArray(bypassRules) ? bypassRules : parseBypassList(bypassRules);
  if (rules.length === 0) return false;

  const targetPort = u.port || (u.protocol === 'https:' ? '443' : (u.protocol === 'http:' ? '80' : ''));

  for (const rawRule of rules) {
    const rule = String(rawRule || '').trim().toLowerCase();
    if (!rule) continue;
    if (rule === '*') return true;
    if (rule === '<local>') {
      // 无点号的单段主机名（非 IP 字面量）
      if (!hostname.includes('.') && net.isIP(hostname) === 0) return true;
      continue;
    }
    if (rule.includes('/') && matchIpv4Cidr(hostname, rule)) {
      return true;
    }

    const { host: ruleHostRaw, port: rulePort } = splitRuleHostPort(rule);
    if (rulePort && rulePort !== targetPort) continue;
    const ruleHost = ruleHostRaw.replace(/\.+$/, '');
    if (!ruleHost) continue;

    if (ruleHost.startsWith('*.')) {
      const suffix = ruleHost.slice(2);
      if (hostname === suffix || hostname.endsWith(`.${suffix}`)) return true;
      continue;
    }
    if (ruleHost.startsWith('.')) {
      const suffix = ruleHost.slice(1);
      if (hostname === suffix || hostname.endsWith(`.${suffix}`)) return true;
      continue;
    }
    if (ruleHost.includes('*')) {
      if (globMatch(ruleHost, hostname)) return true;
      continue;
    }
    if (hostname === ruleHost) return true;
  }

  return false;
}

/**
 * 解析 `reg query "HKCU\...\Internet Settings"` 标准输出。
 * @param {string} stdout
 * @returns {{ enabled: boolean, proxies: { http?: string, https?: string, socks?: string, all?: string }, bypass: string[] }}
 */
export function parseWindowsRegQueryOutput(stdout) {
  const text = String(stdout || '');
  if (!text.trim()) {
    return { enabled: false, proxies: {}, bypass: [] };
  }

  let proxyEnableRaw = '';
  let proxyServerRaw = '';
  let proxyOverrideRaw = '';

  for (const line of text.split(/\r?\n/)) {
    const m = /^\s*([A-Za-z0-9_]+)\s+REG_[A-Z0-9_]+\s+(.*)$/.exec(line);
    if (!m) continue;
    const key = m[1];
    const val = m[2].trim();
    if (key === 'ProxyEnable') proxyEnableRaw = val;
    else if (key === 'ProxyServer') proxyServerRaw = val;
    else if (key === 'ProxyOverride') proxyOverrideRaw = val;
  }

  const enableNum = proxyEnableRaw.startsWith('0x')
    ? Number.parseInt(proxyEnableRaw, 16)
    : Number.parseInt(proxyEnableRaw, 10);
  const enabled = enableNum === 1;
  if (!enabled) {
    return { enabled: false, proxies: {}, bypass: [] };
  }

  const proxies = parseWindowsProxyServer(proxyServerRaw);
  const bypass = parseBypassList(proxyOverrideRaw, ';');
  return {
    enabled: Object.keys(proxies).length > 0,
    proxies,
    bypass,
  };
}

/**
 * 读取 Windows 当前用户 Internet Settings 注册表系统代理（带短期 TTL 缓存）。
 * @param {{ execFileFn?: Function, cacheTtlMs?: number, bypassCache?: boolean }} [opts]
 * @returns {Promise<{ enabled: boolean, proxies: Record<string, string>, bypass: string[] }>}
 */
export async function readWindowsSystemProxy(opts = {}) {
  const customExec = typeof opts.execFileFn === 'function' ? opts.execFileFn : null;
  const ttlMs = Number.isFinite(Number(opts.cacheTtlMs)) ? Math.max(0, Number(opts.cacheTtlMs)) : DEFAULT_PROXY_CACHE_TTL_MS;
  const now = Date.now();

  if (!customExec && !opts.bypassCache && ttlMs > 0 && PROXY_CACHE.win32.value && (now - PROXY_CACHE.win32.fetchedAt < ttlMs)) {
    return PROXY_CACHE.win32.value;
  }

  const runExec = customExec || execFileAsync;
  let parsed = { enabled: false, proxies: {}, bypass: [] };
  try {
    const result = await runExec(
      'reg.exe',
      ['query', 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Internet Settings'],
      { windowsHide: true, timeout: 2500, maxBuffer: 512 * 1024 },
    );
    const stdout = typeof result === 'string' ? result : String(result?.stdout || '');
    parsed = parseWindowsRegQueryOutput(stdout);
  } catch {
    parsed = { enabled: false, proxies: {}, bypass: [] };
  }

  if (!customExec && ttlMs > 0) {
    PROXY_CACHE.win32 = { fetchedAt: Date.now(), value: parsed };
  }
  return parsed;
}

/**
 * 解析 macOS `scutil --proxy` 输出。
 * @param {string} stdout
 * @returns {{ enabled: boolean, proxies: { http?: string, https?: string, socks?: string }, bypass: string[] }}
 */
export function parseMacScutilProxy(stdout) {
  const text = String(stdout || '');
  if (!text.trim()) {
    return { enabled: false, proxies: {}, bypass: [] };
  }

  const scalars = {};
  const bypass = [];
  let inExceptions = false;

  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    if (/^ExceptionsList\s*:\s*<array>\s*\{/.test(line)) {
      inExceptions = true;
      continue;
    }
    if (inExceptions) {
      if (line === '}') {
        inExceptions = false;
        continue;
      }
      const itemMatch = /^\d+\s*:\s*(.+)$/.exec(line);
      if (itemMatch) {
        const entry = itemMatch[1].trim();
        if (entry) bypass.push(entry);
      }
      continue;
    }
    const kv = /^([A-Za-z0-9_]+)\s*:\s*(.+)$/.exec(line);
    if (kv) {
      scalars[kv[1]] = kv[2].trim();
    }
  }

  const proxies = {};
  if (scalars.HTTPEnable === '1' && scalars.HTTPProxy) {
    const hp = scalars.HTTPPort ? `${scalars.HTTPProxy}:${scalars.HTTPPort}` : scalars.HTTPProxy;
    const norm = normalizeProxyUrl(hp, 'http');
    if (norm) proxies.http = norm;
  }
  if (scalars.HTTPSEnable === '1' && scalars.HTTPSProxy) {
    const hp = scalars.HTTPSPort ? `${scalars.HTTPSProxy}:${scalars.HTTPSPort}` : scalars.HTTPSProxy;
    const norm = normalizeProxyUrl(hp, 'http');
    if (norm) proxies.https = norm;
  }
  if (scalars.SOCKSEnable === '1' && scalars.SOCKSProxy) {
    const hp = scalars.SOCKSPort ? `${scalars.SOCKSProxy}:${scalars.SOCKSPort}` : scalars.SOCKSProxy;
    const norm = normalizeProxyUrl(hp, 'socks5');
    if (norm) proxies.socks = norm;
  }

  return {
    enabled: Object.keys(proxies).length > 0,
    proxies,
    bypass,
  };
}

/**
 * 读取 macOS `scutil --proxy` 系统代理（带短期 TTL 缓存）。
 * @param {{ execFileFn?: Function, cacheTtlMs?: number, bypassCache?: boolean }} [opts]
 * @returns {Promise<{ enabled: boolean, proxies: Record<string, string>, bypass: string[] }>}
 */
export async function readMacSystemProxy(opts = {}) {
  const customExec = typeof opts.execFileFn === 'function' ? opts.execFileFn : null;
  const ttlMs = Number.isFinite(Number(opts.cacheTtlMs)) ? Math.max(0, Number(opts.cacheTtlMs)) : DEFAULT_PROXY_CACHE_TTL_MS;
  const now = Date.now();

  if (!customExec && !opts.bypassCache && ttlMs > 0 && PROXY_CACHE.darwin.value && (now - PROXY_CACHE.darwin.fetchedAt < ttlMs)) {
    return PROXY_CACHE.darwin.value;
  }

  const runExec = customExec || execFileAsync;
  let parsed = { enabled: false, proxies: {}, bypass: [] };
  try {
    const result = await runExec('scutil', ['--proxy'], { timeout: 2500, maxBuffer: 512 * 1024 });
    const stdout = typeof result === 'string' ? result : String(result?.stdout || '');
    parsed = parseMacScutilProxy(stdout);
  } catch {
    parsed = { enabled: false, proxies: {}, bypass: [] };
  }

  if (!customExec && ttlMs > 0) {
    PROXY_CACHE.darwin = { fetchedAt: Date.now(), value: parsed };
  }
  return parsed;
}

function selectProtocolProxy(proxies, protocol) {
  if (!proxies || typeof proxies !== 'object') return null;
  if (protocol === 'https:') {
    return proxies.https || proxies.http || proxies.all || proxies.socks || null;
  }
  if (protocol === 'http:') {
    return proxies.http || proxies.all || proxies.socks || null;
  }
  return proxies.all || proxies.http || proxies.https || proxies.socks || null;
}

/**
 * 按优先级探测目标 URL 应使用的代理配置：
 * 1. 本机回环地址 -> 永远直连；
 * 2. 环境变量（NO_PROXY -> HTTPS_PROXY/HTTP_PROXY/ALL_PROXY）；
 * 3. Windows 注册表或 macOS `scutil --proxy`；
 * 4. 默认直连。
 * @param {string | URL} targetUrl
 * @param {{ env?: Record<string, string>, platform?: string, execFileFn?: Function, readWindowsProxyFn?: Function, readMacProxyFn?: Function, cacheTtlMs?: number, bypassCache?: boolean }} [opts]
 * @returns {Promise<{ mode: 'direct' | 'proxy', proxyUrl: string | null, source: string, reason?: string }>}
 */
export async function resolveProxyConfigForUrl(targetUrl, opts = {}) {
  let u;
  try {
    u = targetUrl instanceof URL ? targetUrl : new URL(String(targetUrl));
  } catch {
    return { mode: 'direct', proxyUrl: null, source: 'invalid-url', reason: 'invalid_url' };
  }

  if (isLoopbackHost(u.hostname)) {
    return { mode: 'direct', proxyUrl: null, source: 'loopback', reason: 'loopback' };
  }

  const env = opts.env || process.env;
  const noProxyRaw = env.NO_PROXY ?? env.no_proxy ?? '';
  if (noProxyRaw && shouldBypassProxy(u, parseBypassList(noProxyRaw, ','))) {
    return { mode: 'direct', proxyUrl: null, source: 'env', reason: 'no_proxy' };
  }

  const rawEnvProxy = u.protocol === 'https:'
    ? (env.HTTPS_PROXY || env.https_proxy || env.ALL_PROXY || env.all_proxy || '')
    : (env.HTTP_PROXY || env.http_proxy || env.ALL_PROXY || env.all_proxy || '');

  if (rawEnvProxy && String(rawEnvProxy).trim()) {
    const normEnv = normalizeProxyUrl(String(rawEnvProxy).trim(), 'http');
    if (normEnv) {
      return { mode: 'proxy', proxyUrl: normEnv, source: 'env' };
    }
  }

  const platform = opts.platform || process.platform;
  if (platform === 'win32') {
    const sys = typeof opts.readWindowsProxyFn === 'function'
      ? await opts.readWindowsProxyFn()
      : await readWindowsSystemProxy(opts);
    if (sys?.enabled) {
      if (shouldBypassProxy(u, sys.bypass || [])) {
        return { mode: 'direct', proxyUrl: null, source: 'win32-registry', reason: 'proxy_override' };
      }
      const chosen = selectProtocolProxy(sys.proxies, u.protocol);
      if (chosen) {
        return { mode: 'proxy', proxyUrl: chosen, source: 'win32-registry' };
      }
    }
  } else if (platform === 'darwin') {
    const sys = typeof opts.readMacProxyFn === 'function'
      ? await opts.readMacProxyFn()
      : await readMacSystemProxy(opts);
    if (sys?.enabled) {
      if (shouldBypassProxy(u, sys.bypass || [])) {
        return { mode: 'direct', proxyUrl: null, source: 'darwin-scutil', reason: 'exceptions_list' };
      }
      const chosen = selectProtocolProxy(sys.proxies, u.protocol);
      if (chosen) {
        return { mode: 'proxy', proxyUrl: chosen, source: 'darwin-scutil' };
      }
    }
  }

  return { mode: 'direct', proxyUrl: null, source: 'direct' };
}

function normalizeHeaderEntries(headersInput) {
  const map = new Map();
  if (!headersInput) return map;
  if (typeof Headers !== 'undefined' && headersInput instanceof Headers) {
    headersInput.forEach((value, key) => {
      map.set(key.toLowerCase(), { name: key, value: String(value) });
    });
    return map;
  }
  if (Array.isArray(headersInput)) {
    for (const pair of headersInput) {
      if (!Array.isArray(pair) || pair.length < 2) continue;
      const key = String(pair[0]);
      map.set(key.toLowerCase(), { name: key, value: String(pair[1]) });
    }
    return map;
  }
  if (typeof headersInput === 'object') {
    for (const [key, value] of Object.entries(headersInput)) {
      if (value === undefined || value === null) continue;
      map.set(key.toLowerCase(), { name: key, value: Array.isArray(value) ? value.join(', ') : String(value) });
    }
  }
  return map;
}

function headersMapToObject(map) {
  const out = {};
  for (const { name, value } of map.values()) {
    out[name] = value;
  }
  return out;
}

/**
 * 跨主机重定向时剥离 Authorization / Cookie / Proxy-Authorization 等敏感头。
 * @param {Headers | Record<string, string> | Array<[string, string]>} headersInput
 * @param {string | URL} fromUrl
 * @param {string | URL} toUrl
 * @returns {Record<string, string>}
 */
export function stripSensitiveHeadersOnCrossHost(headersInput, fromUrl, toUrl) {
  const map = normalizeHeaderEntries(headersInput);
  let fromU;
  let toU;
  try {
    fromU = fromUrl instanceof URL ? fromUrl : new URL(String(fromUrl));
    toU = toUrl instanceof URL ? toUrl : new URL(String(toUrl));
  } catch {
    return headersMapToObject(map);
  }
  const sameHost = fromU.host.toLowerCase() === toU.host.toLowerCase() && fromU.protocol === toU.protocol;
  if (!sameHost) {
    for (const sensitive of SENSITIVE_REDIRECT_HEADERS) {
      map.delete(sensitive);
    }
  }
  return headersMapToObject(map);
}

function buildProxyAuthHeader(proxyUrlObj) {
  if (!proxyUrlObj.username && !proxyUrlObj.password) return '';
  const user = decodeURIComponent(proxyUrlObj.username || '');
  const pass = decodeURIComponent(proxyUrlObj.password || '');
  return `Basic ${Buffer.from(`${user}:${pass}`, 'utf8').toString('base64')}`;
}

function readSocketBytes(socket, minBytes, timeoutMs, signal) {
  return new Promise((resolve, reject) => {
    let settled = false;
    const chunks = [];
    let total = 0;

    const cleanup = () => {
      socket.off('data', onData);
      socket.off('error', onError);
      socket.off('close', onClose);
      if (timer) clearTimeout(timer);
      if (signal && onAbort) signal.removeEventListener('abort', onAbort);
    };

    const fail = (err) => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(err);
    };

    const onData = (chunk) => {
      chunks.push(chunk);
      total += chunk.length;
      if (total >= minBytes) {
        settled = true;
        cleanup();
        resolve(Buffer.concat(chunks));
      }
    };

    const onError = (err) => fail(err);
    const onClose = () => fail(new Error('SOCKS5 代理连接提前关闭'));
    const onAbort = () => fail(Object.assign(new Error('The operation was aborted'), { name: 'AbortError' }));

    const timer = timeoutMs > 0
      ? setTimeout(() => fail(new ProxyConnectionError('SOCKS5 代理握手超时')), timeoutMs)
      : null;
    if (signal) {
      if (signal.aborted) return onAbort();
      signal.addEventListener('abort', onAbort, { once: true });
    }

    socket.on('data', onData);
    socket.on('error', onError);
    socket.on('close', onClose);
  });
}

async function openSocks5Tunnel(proxyUrlObj, targetHost, targetPort, connectTimeoutMs, signal) {
  const proxyHost = stripIpv6Brackets(proxyUrlObj.hostname);
  const proxyPort = Number(proxyUrlObj.port || 1080);

  const socket = await new Promise((resolve, reject) => {
    let settled = false;
    const sock = net.connect({ host: proxyHost, port: proxyPort });
    const cleanup = () => {
      sock.off('connect', onConnect);
      sock.off('error', onError);
      if (timer) clearTimeout(timer);
      if (signal && onAbort) signal.removeEventListener('abort', onAbort);
    };
    const onConnect = () => {
      settled = true;
      cleanup();
      resolve(sock);
    };
    const onError = (err) => {
      if (settled) return;
      settled = true;
      cleanup();
      sock.destroy();
      reject(new ProxyConnectionError(`无法连接 SOCKS5 代理 ${redactProxyUrl(proxyUrlObj.href)}: ${err?.message || err}`, err));
    };
    const onAbort = () => {
      if (settled) return;
      settled = true;
      cleanup();
      sock.destroy();
      reject(Object.assign(new Error('The operation was aborted'), { name: 'AbortError' }));
    };
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      cleanup();
      sock.destroy();
      reject(new ProxyConnectionError(`连接 SOCKS5 代理超时 ${redactProxyUrl(proxyUrlObj.href)}`));
    }, connectTimeoutMs);

    if (signal) {
      if (signal.aborted) return onAbort();
      signal.addEventListener('abort', onAbort, { once: true });
    }
    sock.once('connect', onConnect);
    sock.once('error', onError);
  });

  try {
    const hasAuth = Boolean(proxyUrlObj.username || proxyUrlObj.password);
    const greeting = hasAuth ? Buffer.from([0x05, 0x02, 0x00, 0x02]) : Buffer.from([0x05, 0x01, 0x00]);
    socket.write(greeting);

    let buf = await readSocketBytes(socket, 2, connectTimeoutMs, signal);
    if (buf[0] !== 0x05 || buf[1] === 0xff) {
      throw new ProxyConnectionError(`SOCKS5 代理认证方式协商失败 (${buf[1]})`);
    }

    if (buf[1] === 0x02) {
      const userBuf = Buffer.from(decodeURIComponent(proxyUrlObj.username || ''), 'utf8');
      const passBuf = Buffer.from(decodeURIComponent(proxyUrlObj.password || ''), 'utf8');
      if (userBuf.length > 255 || passBuf.length > 255) {
        throw new ProxyConnectionError('SOCKS5 代理用户名或密码过长');
      }
      const authPacket = Buffer.concat([
        Buffer.from([0x01, userBuf.length]),
        userBuf,
        Buffer.from([passBuf.length]),
        passBuf,
      ]);
      socket.write(authPacket);
      const authResp = buf.length > 2 ? buf.subarray(2) : await readSocketBytes(socket, 2, connectTimeoutMs, signal);
      if (authResp.length < 2 || authResp[1] !== 0x00) {
        throw new ProxyConnectionError('SOCKS5 代理用户名或密码认证失败');
      }
      buf = authResp.subarray(2);
    } else {
      buf = buf.subarray(2);
    }

    // 构造 CONNECT 请求（ATYP=0x03 域名，交由代理远端解析；IPv4/IPv6 直接编码）
    const cleanHost = stripIpv6Brackets(targetHost);
    let addrPart;
    const ipVer = net.isIP(cleanHost);
    if (ipVer === 4) {
      addrPart = Buffer.from([0x01, ...cleanHost.split('.').map(Number)]);
    } else if (ipVer === 6) {
      const words = expandIpv6Words(cleanHost);
      const raw16 = Buffer.alloc(16);
      words.forEach((w, i) => raw16.writeUInt16BE(w, i * 2));
      addrPart = Buffer.concat([Buffer.from([0x04]), raw16]);
    } else {
      const hostBytes = Buffer.from(cleanHost, 'utf8');
      if (hostBytes.length > 255) {
        throw new ProxyConnectionError('目标主机名过长，超出 SOCKS5 限制');
      }
      addrPart = Buffer.concat([Buffer.from([0x03, hostBytes.length]), hostBytes]);
    }
    const portBuf = Buffer.alloc(2);
    portBuf.writeUInt16BE(Number(targetPort), 0);
    socket.write(Buffer.concat([Buffer.from([0x05, 0x01, 0x00]), addrPart, portBuf]));

    // 读取 CONNECT 响应头（至少 4 字节）
    const ensureBytes = async (needed) => {
      while (buf.length < needed) {
        const more = await readSocketBytes(socket, needed - buf.length, connectTimeoutMs, signal);
        buf = Buffer.concat([buf, more]);
      }
    };

    await ensureBytes(4);
    if (buf[0] !== 0x05 || buf[1] !== 0x00) {
      throw new ProxyConnectionError(`SOCKS5 CONNECT 失败 (status=${buf[1]})`);
    }
    const atyp = buf[3];
    if (atyp === 0x01) {
      await ensureBytes(4 + 4 + 2);
    } else if (atyp === 0x03) {
      await ensureBytes(5);
      await ensureBytes(5 + buf[4] + 2);
    } else if (atyp === 0x04) {
      await ensureBytes(4 + 16 + 2);
    }
    return socket;
  } catch (err) {
    socket.destroy();
    if (err?.name === 'AbortError') throw err;
    if (err instanceof ProxyConnectionError) throw err;
    throw new ProxyConnectionError(`SOCKS5 代理隧道失败: ${err?.message || err}`, err);
  }
}

async function openHttpConnectTunnel(proxyUrlObj, targetHost, targetPort, connectTimeoutMs, signal, tlsOptions = {}) {
  const isHttpsProxy = proxyUrlObj.protocol === 'https:';
  const transport = isHttpsProxy ? https : http;
  const proxyHost = stripIpv6Brackets(proxyUrlObj.hostname);
  const proxyPort = Number(proxyUrlObj.port || (isHttpsProxy ? 443 : 80));
  const authority = `${targetHost.includes(':') && !targetHost.startsWith('[') ? `[${targetHost}]` : targetHost}:${targetPort}`;
  const proxyAuth = buildProxyAuthHeader(proxyUrlObj);

  const reqHeaders = { Host: authority };
  if (proxyAuth) reqHeaders['Proxy-Authorization'] = proxyAuth;

  return new Promise((resolve, reject) => {
    let settled = false;
    const req = transport.request({
      host: proxyHost,
      port: proxyPort,
      method: 'CONNECT',
      path: authority,
      headers: reqHeaders,
      agent: false,
      ...(isHttpsProxy && tlsOptions ? tlsOptions : {}),
    });

    const cleanup = () => {
      if (timer) clearTimeout(timer);
      if (signal && onAbort) signal.removeEventListener('abort', onAbort);
    };

    const fail = (err) => {
      if (settled) return;
      settled = true;
      cleanup();
      try { req.destroy(); } catch {}
      reject(err);
    };

    const onAbort = () => fail(Object.assign(new Error('The operation was aborted'), { name: 'AbortError' }));
    const timer = setTimeout(() => {
      fail(new ProxyConnectionError(`代理 CONNECT 握手超时 (${redactProxyUrl(proxyUrlObj.href)})`));
    }, connectTimeoutMs);

    if (signal) {
      if (signal.aborted) return onAbort();
      signal.addEventListener('abort', onAbort, { once: true });
    }

    req.once('connect', (proxyRes, socket) => {
      if (settled) {
        socket.destroy();
        return;
      }
      if (proxyRes.statusCode !== 200) {
        socket.destroy();
        fail(new ProxyConnectionError(`代理 CONNECT 返回 HTTP ${proxyRes.statusCode} (${redactProxyUrl(proxyUrlObj.href)})`));
        return;
      }
      settled = true;
      cleanup();
      resolve(socket);
    });

    req.once('error', (err) => {
      fail(new ProxyConnectionError(`无法连接代理 ${redactProxyUrl(proxyUrlObj.href)}: ${err?.message || err}`, err));
    });

    req.end();
  });
}

function upgradeSocketToTls(socket, servername, connectTimeoutMs, signal, tlsOptions = {}) {
  return new Promise((resolve, reject) => {
    let settled = false;
    const tlsSock = tls.connect({
      socket,
      servername: stripIpv6Brackets(servername),
      ...tlsOptions,
    });

    const cleanup = () => {
      tlsSock.off('secureConnect', onSecure);
      tlsSock.off('error', onError);
      if (timer) clearTimeout(timer);
      if (signal && onAbort) signal.removeEventListener('abort', onAbort);
    };

    const onSecure = () => {
      settled = true;
      cleanup();
      resolve(tlsSock);
    };
    const onError = (err) => {
      if (settled) return;
      settled = true;
      cleanup();
      tlsSock.destroy();
      reject(err);
    };
    const onAbort = () => {
      if (settled) return;
      settled = true;
      cleanup();
      tlsSock.destroy();
      reject(Object.assign(new Error('The operation was aborted'), { name: 'AbortError' }));
    };

    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      cleanup();
      tlsSock.destroy();
      reject(new Error('TLS 握手超时'));
    }, connectTimeoutMs);

    if (signal) {
      if (signal.aborted) return onAbort();
      signal.addEventListener('abort', onAbort, { once: true });
    }
    tlsSock.once('secureConnect', onSecure);
    tlsSock.once('error', onError);
  });
}

function nodeIncomingToResponse(incomingMsg, signal = null) {
  const status = Number(incomingMsg.statusCode) || 200;
  const statusText = String(incomingMsg.statusMessage || '');
  const headers = new Headers();
  const rawHeaders = incomingMsg.rawHeaders || [];
  for (let i = 0; i < rawHeaders.length; i += 2) {
    try {
      headers.append(rawHeaders[i], rawHeaders[i + 1]);
    } catch {
      /* 忽略非法响应头名 */
    }
  }
  const bodyLess = status < 200 || status === 204 || status === 205 || status === 304;
  if (bodyLess) {
    incomingMsg.resume();
    return new Response(null, { status, statusText, headers });
  }
  if (signal) {
    const abortStream = () => {
      try {
        incomingMsg.destroy(Object.assign(new Error('The operation was aborted'), { name: 'AbortError' }));
      } catch {}
    };
    if (signal.aborted) {
      abortStream();
    } else {
      const cleanupBodyAbort = () => {
        signal.removeEventListener('abort', abortStream);
        incomingMsg.off('end', cleanupBodyAbort);
        incomingMsg.off('close', cleanupBodyAbort);
        incomingMsg.off('error', cleanupBodyAbort);
      };
      signal.addEventListener('abort', abortStream, { once: true });
      incomingMsg.once('end', cleanupBodyAbort);
      incomingMsg.once('close', cleanupBodyAbort);
      incomingMsg.once('error', cleanupBodyAbort);
    }
  }
  return new Response(Readable.toWeb(incomingMsg), { status, statusText, headers });
}

function createSingleSocketAgent(socket) {
  const agent = new http.Agent({ keepAlive: false });
  agent.createConnection = () => socket;
  return agent;
}

async function sendSingleHop(targetUrlObj, { method, headers, body, signal, timeoutMs, connectTimeoutMs, proxyConfig, tlsOptions, lookup }) {
  const isHttpsTarget = targetUrlObj.protocol === 'https:';
  const targetHost = stripIpv6Brackets(targetUrlObj.hostname);
  const targetPort = Number(targetUrlObj.port || (isHttpsTarget ? 443 : 80));

  let reqOptions;
  let transportModule = isHttpsTarget ? https : http;
  let openedSocket = null;

  if (proxyConfig.mode === 'proxy' && proxyConfig.proxyUrl) {
    const proxyUrlObj = new URL(proxyConfig.proxyUrl);
    const isSocks = proxyUrlObj.protocol === 'socks5:' || proxyUrlObj.protocol === 'socks5h:';

    if (isSocks) {
      const rawSock = await openSocks5Tunnel(proxyUrlObj, targetHost, targetPort, connectTimeoutMs, signal);
      openedSocket = isHttpsTarget
        ? await upgradeSocketToTls(rawSock, targetHost, connectTimeoutMs, signal, tlsOptions)
        : rawSock;
      // socket 已完成 TCP 或 TLS 握手，通过自定义 Agent.createConnection 直接复用，避免重复建连/DNS 解析
      transportModule = http;
      reqOptions = {
        host: targetHost,
        port: targetPort,
        method,
        path: `${targetUrlObj.pathname}${targetUrlObj.search}`,
        headers: { Host: targetUrlObj.host, ...headers },
        agent: createSingleSocketAgent(openedSocket),
      };
    } else if (isHttpsTarget) {
      const rawSock = await openHttpConnectTunnel(proxyUrlObj, targetHost, targetPort, connectTimeoutMs, signal, tlsOptions);
      openedSocket = await upgradeSocketToTls(rawSock, targetHost, connectTimeoutMs, signal, tlsOptions);
      // CONNECT 隧道升级为 TLSSocket 后由 node:http 直接复用该 TLS 流
      transportModule = http;
      reqOptions = {
        host: targetHost,
        port: targetPort,
        method,
        path: `${targetUrlObj.pathname}${targetUrlObj.search}`,
        headers: { Host: targetUrlObj.host, ...headers },
        agent: createSingleSocketAgent(openedSocket),
      };
    } else {
      // http:// 目标走 HTTP 代理：发送绝对 URI 与 Proxy-Authorization
      const isHttpsProxy = proxyUrlObj.protocol === 'https:';
      transportModule = isHttpsProxy ? https : http;
      const proxyHost = stripIpv6Brackets(proxyUrlObj.hostname);
      const proxyPort = Number(proxyUrlObj.port || (isHttpsProxy ? 443 : 80));
      const proxyAuth = buildProxyAuthHeader(proxyUrlObj);
      const outHeaders = { Host: targetUrlObj.host, ...headers };
      if (proxyAuth && !Object.keys(outHeaders).some((k) => k.toLowerCase() === 'proxy-authorization')) {
        outHeaders['Proxy-Authorization'] = proxyAuth;
      }
      reqOptions = {
        host: proxyHost,
        port: proxyPort,
        method,
        path: targetUrlObj.href,
        headers: outHeaders,
        agent: false,
        ...(isHttpsProxy && tlsOptions ? tlsOptions : {}),
      };
    }
  } else {
    reqOptions = {
      hostname: targetHost,
      port: targetPort,
      method,
      path: `${targetUrlObj.pathname}${targetUrlObj.search}`,
      headers: { ...headers },
      ...(isHttpsTarget && tlsOptions ? tlsOptions : {}),
      ...(typeof lookup === 'function' ? { lookup } : {}),
    };
  }

  return new Promise((resolve, reject) => {
    let settled = false;
    const req = transportModule.request(reqOptions);

    const cleanup = () => {
      if (timer) clearTimeout(timer);
      if (signal && onAbort) signal.removeEventListener('abort', onAbort);
    };

    const fail = (err) => {
      if (settled) return;
      settled = true;
      cleanup();
      try { req.destroy(); } catch {}
      if (openedSocket && !openedSocket.destroyed) {
        try { openedSocket.destroy(); } catch {}
      }
      reject(err);
    };

    const onAbort = () => fail(Object.assign(new Error('The operation was aborted'), { name: 'AbortError' }));
    const timer = timeoutMs > 0
      ? setTimeout(() => fail(new Error(`请求超时 (${timeoutMs}ms)`)), timeoutMs)
      : null;

    if (signal) {
      if (signal.aborted) return onAbort();
      signal.addEventListener('abort', onAbort, { once: true });
    }

    req.once('response', (incomingMsg) => {
      settled = true;
      cleanup();
      // 若为 http:// 走 HTTP 代理，502/503/504 且明显来自代理拒绝，不在此层误判（保持返回 Response，仅在连接层做故障回退）
      resolve(nodeIncomingToResponse(incomingMsg, signal));
    });

    req.once('error', (err) => {
      const isDirectHttpProxyFail =
        proxyConfig.mode === 'proxy' &&
        !isHttpsTarget &&
        !openedSocket &&
        ['ECONNREFUSED', 'EHOSTUNREACH', 'ENETUNREACH', 'ETIMEDOUT', 'ECONNRESET', 'ENOTFOUND'].includes(err?.code);
      if (isDirectHttpProxyFail) {
        fail(new ProxyConnectionError(`无法连接 HTTP 代理 ${redactProxyUrl(proxyConfig.proxyUrl)}: ${err?.message || err}`, err));
        return;
      }
      fail(new Error(redactProxyError(err)));
    });

    if (body !== undefined && body !== null && method !== 'GET' && method !== 'HEAD') {
      if (typeof body === 'string' || Buffer.isBuffer(body) || ArrayBuffer.isView(body)) {
        const buf = Buffer.isBuffer(body) ? body : (ArrayBuffer.isView(body) ? Buffer.from(body.buffer, body.byteOffset, body.byteLength) : Buffer.from(body, 'utf8'));
        if (!Object.keys(reqOptions.headers).some((k) => k.toLowerCase() === 'content-length')) {
          req.setHeader('Content-Length', buf.length);
        }
        req.end(buf);
      } else {
        req.end(String(body));
      }
    } else {
      req.end();
    }
  });
}

/**
 * 代理感知的零依赖 `fetch` 实现，自动遵循环境变量与系统代理（并带跨主机重定向头剥离与死代理直连回退）。
 * @param {string | URL} rawUrl
 * @param {object} [init]
 * @returns {Promise<Response>}
 */
export async function proxyFetch(rawUrl, init = {}) {
  const redirectMode = init.redirect || 'follow';
  const maxRedirects = Number.isInteger(init.maxRedirects) ? Math.max(0, init.maxRedirects) : MAX_REDIRECTS;
  const fallbackToDirect = init.fallbackToDirect !== false;
  const timeoutMs = init.timeoutMs !== undefined
    ? Number(init.timeoutMs)
    : (init.signal ? 0 : DEFAULT_REQUEST_TIMEOUT_MS);
  const connectTimeoutMs = Number(init.connectTimeoutMs) > 0
    ? Math.min(Number(init.connectTimeoutMs), timeoutMs > 0 ? timeoutMs : Number(init.connectTimeoutMs))
    : (timeoutMs > 0 ? Math.min(DEFAULT_PROXY_CONNECT_TIMEOUT_MS, timeoutMs) : DEFAULT_PROXY_CONNECT_TIMEOUT_MS);

  let currentUrl = rawUrl instanceof URL ? new URL(rawUrl.href) : new URL(String(rawUrl));
  let currentMethod = String(init.method || 'GET').toUpperCase();
  let currentHeaders = headersMapToObject(normalizeHeaderEntries(init.headers));
  let currentBody = init.body;

  for (let hop = 0; hop <= maxRedirects; hop += 1) {
    if (currentUrl.protocol !== 'http:' && currentUrl.protocol !== 'https:') {
      throw new Error(`不支持的请求协议: ${currentUrl.protocol}`);
    }

    const proxyConfig = await resolveProxyConfigForUrl(currentUrl, init);
    let response;
    try {
      response = await sendSingleHop(currentUrl, {
        method: currentMethod,
        headers: currentHeaders,
        body: currentBody,
        signal: init.signal,
        timeoutMs,
        connectTimeoutMs,
        proxyConfig,
        tlsOptions: init.tlsOptions,
        lookup: init.lookup,
      });
    } catch (err) {
      if (
        err instanceof ProxyConnectionError &&
        proxyConfig.mode === 'proxy' &&
        fallbackToDirect &&
        !init.signal?.aborted
      ) {
        response = await sendSingleHop(currentUrl, {
          method: currentMethod,
          headers: currentHeaders,
          body: currentBody,
          signal: init.signal,
          timeoutMs,
          connectTimeoutMs,
          proxyConfig: { mode: 'direct', proxyUrl: null, source: 'fallback-direct' },
          tlsOptions: init.tlsOptions,
          lookup: init.lookup,
        });
      } else {
        throw new Error(redactProxyError(err));
      }
    }

    const isRedirectStatus = [301, 302, 303, 307, 308].includes(response.status);
    const location = response.headers.get('location');
    if (!isRedirectStatus || !location) {
      return response;
    }

    if (redirectMode === 'manual') {
      return response;
    }
    if (redirectMode === 'error') {
      try { await response.body?.cancel(); } catch {}
      throw new Error(`重定向被安全策略拦截 (HTTP ${response.status})`);
    }
    if (hop >= maxRedirects) {
      try { await response.body?.cancel(); } catch {}
      throw new Error(`超过最大重定向次数 (${maxRedirects})`);
    }

    try { await response.body?.cancel(); } catch {}
    const nextUrl = new URL(location, currentUrl);
    if (nextUrl.protocol !== 'http:' && nextUrl.protocol !== 'https:') {
      throw new Error(`重定向目标协议不受支持: ${nextUrl.protocol}`);
    }

    currentHeaders = stripSensitiveHeadersOnCrossHost(currentHeaders, currentUrl, nextUrl);
    if (response.status === 303 || ((response.status === 301 || response.status === 302) && currentMethod === 'POST')) {
      currentMethod = 'GET';
      currentBody = undefined;
      for (const k of Object.keys(currentHeaders)) {
        const low = k.toLowerCase();
        if (low === 'content-length' || low === 'content-type') {
          delete currentHeaders[k];
        }
      }
    }
    currentUrl = nextUrl;
  }

  throw new Error(`超过最大重定向次数 (${maxRedirects})`);
}

/**
 * 创建绑定默认选项（如测试注入的 env/platform/tlsOptions）的代理感知 `fetch` 函数。
 * @param {object} [defaultOpts]
 * @returns {(url: string | URL, init?: object) => Promise<Response>}
 */
export function createProxyFetch(defaultOpts = {}) {
  return (url, init = {}) => proxyFetch(url, { ...defaultOpts, ...init });
}

/**
 * 为 GitHub 官方文件/Raw 链接构造受信任的国内只读镜像回退候选列表。
 * 仅对 `github.com` 与 `raw.githubusercontent.com` 生效且不重复包裹镜像前缀。
 * @param {string} rawUrl
 * @returns {string[]}
 */
export function buildGithubMirrorCandidates(rawUrl) {
  const input = String(rawUrl || '').trim();
  if (!input) return [];
  let u;
  try {
    u = new URL(input);
  } catch {
    return [];
  }
  if (u.protocol !== 'https:') return [u.href];

  const host = u.hostname.toLowerCase();
  const alreadyMirrored = GITHUB_MIRROR_PREFIXES.some((prefix) => u.href.startsWith(prefix));
  if (alreadyMirrored) return [u.href];

  if (host === 'github.com' || host === 'raw.githubusercontent.com') {
    return [
      u.href,
      ...GITHUB_MIRROR_PREFIXES.map((prefix) => `${prefix}${u.href}`),
    ];
  }
  return [u.href];
}

/**
 * 依次尝试原始链接与 GitHub 只读镜像候选（使用注入的 fetchFn 或默认 `proxyFetch`）。
 * @param {string} rawUrl
 * @param {object} [init]
 * @param {{ fetchFn?: Function, includeMirrors?: boolean }} [opts]
 * @returns {Promise<{ response: Response, usedUrl: string }>}
 */
export async function fetchWithMirrorFallback(rawUrl, init = {}, opts = {}) {
  const fetchFn = typeof opts.fetchFn === 'function' ? opts.fetchFn : proxyFetch;
  const candidates = opts.includeMirrors === false ? [String(rawUrl)] : buildGithubMirrorCandidates(rawUrl);
  const errors = [];

  for (const url of candidates) {
    if (init?.signal?.aborted) break;
    try {
      const res = await fetchFn(url, init);
      if (res && res.ok) {
        return { response: res, usedUrl: url };
      }
      try { await res?.body?.cancel?.(); } catch {}
      errors.push(`${url} -> HTTP ${res?.status || 0}`);
    } catch (err) {
      if (err?.name === 'AbortError' && init?.signal?.aborted) {
        throw err;
      }
      errors.push(`${url} -> ${redactProxyError(err)}`);
    }
  }

  throw new Error(errors[0] || `请求失败: ${rawUrl}`);
}
