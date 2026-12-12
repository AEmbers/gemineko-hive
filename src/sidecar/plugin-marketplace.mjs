/**
 * @file Gemineko Hive · 基米窝插件广场桌面端自研桥接引擎（零外部依赖，#47）。
 *
 * 负责：
 * 1. 已装插件安全扫描（仅读取 `plugin.json` 与能力目录，严禁触碰任何 `.env` / `local.config.json` / `mcp_config.json` / `auth.json` 凭据）；
 * 2. 严格 GitHub HTTPS 仓库 URL 解析与防 SSRF / 防路径穿越 / 防命令注入校验；
 * 3. 可扩展精选目录加载（默认宁缺毋滥仅内置 `gemineko-hive`，支持受限 `https://` 自定义源合并去重）；
 * 4. 通用 GitHub URL 浅克隆预检直装与安全卸载（强制确认门禁 + 核心受保护插件拦截 + realpath 防逃逸 + Windows EBUSY 退化重命名）。
 */

import { execFile as execFileCb } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { BRAND_META } from '../meta/brand.mjs';
import { proxyFetch, redactProxyError, resolveProxyConfigForUrl } from './proxy-fetch.mjs';

const execFileAsync = promisify(execFileCb);

export const PROTECTED_PLUGIN_DIRS = new Set(['gemineko-hive']);
export const PLUGIN_CAPABILITY_ORDER = Object.freeze(['skills', 'rules', 'mcp', 'sidecar', 'hooks']);
export const DEFAULT_REGISTRY_TIMEOUT_MS = 8000;
export const MAX_REGISTRY_BYTES = 1024 * 1024;
export const MAX_PLUGIN_MANIFEST_BYTES = 256 * 1024;
export const MAX_CUSTOM_CATALOG_ITEMS = 200;

export const BUILTIN_CURATED_PLUGINS = Object.freeze([
  Object.freeze({
    id: 'gemineko-hive',
    dirName: 'gemineko-hive',
    name: 'gemineko-hive',
    displayName: BRAND_META.displayName || 'Gemineko Hive · 基米窝',
    description: '开源主题引擎、开放控件商店、全息数据观测台与手机互联桌面直连总控。',
    version: BRAND_META.version || '1.2.6',
    repoUrl: BRAND_META.repoUrl || 'https://github.com/AEmbers/gemineko-hive',
    capabilities: Object.freeze(['skills', 'rules', 'mcp', 'sidecar']),
    official: true,
    source: 'builtin',
  }),
  Object.freeze({
    id: 'gemini-ultra-worker',
    dirName: 'gemini-ultra-worker',
    name: 'gemini-ultra-worker',
    displayName: 'Gemini Ultra 网页端外部子代理',
    description: '将 Google Gemini 网页端（Ultra 20x / Pro）额度封装为受控外部子代理与本地 Streamable HTTP MCP Bridge，支持白名单目录隔离与结果回传。',
    version: '0.1.0',
    repoUrl: 'https://github.com/AEmbers/gemini-ultra-worker',
    capabilities: Object.freeze(['skills', 'rules', 'mcp']),
    official: true,
    source: 'builtin',
  }),
]);

const SHELL_OR_UNSAFE_URL_RE = /[;&|`$<>(){}\[\]\\'"!#*?~@%\s\x00-\x1f\x7f]/;
const GITHUB_OWNER_RE = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/;
const GITHUB_REPO_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,99}$/;
const GITHUB_REF_SEG_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,99}$/;
const PLUGIN_DIR_NAME_RE = /^[A-Za-z0-9._-]{1,80}$/;
const WIN_RESERVED_NAME_RE = /^(?:CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])(?:\..*)?$/i;
const RESERVED_SPECIAL_NAMES = new Set(['__proto__', 'constructor', 'prototype', 'node_modules']);

/**
 * 解析默认插件安装根目录（`~/.gemini/config/plugins`）。
 * @returns {string}
 */
export function resolveDefaultPluginsDir() {
  return path.join(os.homedir(), '.gemini', 'config', 'plugins');
}

function isStrictlyInside(parentRealDir, childRealPath) {
  const rel = path.relative(parentRealDir, childRealPath);
  return Boolean(rel) && !rel.startsWith('..') && !path.isAbsolute(rel);
}

function isDirSafe(rootRealDir, candidatePath) {
  try {
    const lst = fs.lstatSync(candidatePath);
    if (lst.isSymbolicLink()) {
      const real = fs.realpathSync(candidatePath);
      if (!isStrictlyInside(rootRealDir, real)) return false;
    }
    return fs.statSync(candidatePath).isDirectory();
  } catch {
    return false;
  }
}

function isFileSafe(rootRealDir, candidatePath) {
  try {
    const lst = fs.lstatSync(candidatePath);
    if (lst.isSymbolicLink()) {
      const real = fs.realpathSync(candidatePath);
      if (!isStrictlyInside(rootRealDir, real)) return false;
    }
    return fs.statSync(candidatePath).isFile();
  } catch {
    return false;
  }
}

function inferPluginCapabilities(pluginRealDir) {
  const caps = [];
  if (isDirSafe(pluginRealDir, path.join(pluginRealDir, 'skills'))) {
    caps.push('skills');
  }
  if (isDirSafe(pluginRealDir, path.join(pluginRealDir, 'rules'))) {
    caps.push('rules');
  }
  if (
    isFileSafe(pluginRealDir, path.join(pluginRealDir, 'mcp_config.json')) ||
    isFileSafe(pluginRealDir, path.join(pluginRealDir, 'mcp.json'))
  ) {
    caps.push('mcp');
  }
  if (
    isDirSafe(pluginRealDir, path.join(pluginRealDir, 'sidecars')) ||
    isDirSafe(pluginRealDir, path.join(pluginRealDir, 'sidecar'))
  ) {
    caps.push('sidecar');
  }
  if (
    isDirSafe(pluginRealDir, path.join(pluginRealDir, 'hooks')) ||
    isFileSafe(pluginRealDir, path.join(pluginRealDir, 'hooks.json'))
  ) {
    caps.push('hooks');
  }
  return caps;
}

function readSafePluginManifest(pluginRealDir) {
  const manifestPath = path.join(pluginRealDir, 'plugin.json');
  try {
    const lst = fs.lstatSync(manifestPath);
    if (lst.isSymbolicLink()) {
      const real = fs.realpathSync(manifestPath);
      if (!isStrictlyInside(pluginRealDir, real)) {
        return { ok: false, error: 'plugin.json symlink escapes plugin directory' };
      }
    }
    const st = fs.statSync(manifestPath);
    if (!st.isFile()) {
      return { ok: false, error: 'plugin.json is not a regular file' };
    }
    if (st.size > MAX_PLUGIN_MANIFEST_BYTES) {
      return { ok: false, error: 'plugin.json exceeds 256 KiB size limit' };
    }
    const raw = fs.readFileSync(manifestPath, 'utf8');
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ok: false, error: 'plugin.json must be a JSON object' };
    }
    return { ok: true, manifest: parsed };
  } catch (err) {
    if (err?.code === 'ENOENT') {
      return { ok: false, notFound: true, error: 'plugin.json not found' };
    }
    return { ok: false, error: err instanceof Error ? err.message : 'Invalid plugin.json' };
  }
}

function extractManifestStrings(manifest, fallbackName) {
  const name =
    typeof manifest?.name === 'string' && manifest.name.trim()
      ? manifest.name.trim().slice(0, 100)
      : fallbackName;
  const displayName =
    typeof manifest?.displayName === 'string' && manifest.displayName.trim()
      ? manifest.displayName.trim().slice(0, 120)
      : name;
  const version =
    typeof manifest?.version === 'string' ? manifest.version.trim().slice(0, 48) : '';
  const description =
    typeof manifest?.description === 'string' ? manifest.description.trim().slice(0, 500) : '';
  const homepage =
    typeof manifest?.homepage === 'string' ? manifest.homepage.trim().slice(0, 300) : '';
  let repository = '';
  if (typeof manifest?.repository === 'string') {
    repository = manifest.repository.trim().slice(0, 300);
  } else if (manifest?.repository && typeof manifest.repository.url === 'string') {
    repository = manifest.repository.url.trim().slice(0, 300);
  }
  let author = '';
  if (typeof manifest?.author === 'string') {
    author = manifest.author.trim().slice(0, 120);
  } else if (manifest?.author && typeof manifest.author.name === 'string') {
    author = manifest.author.name.trim().slice(0, 120);
  }
  return { name, displayName, version, description, homepage, repository, author };
}

/**
 * 严格校验并归一化插件目录名称，阻止路径穿越、分隔符、隐藏名与系统保留名。
 * @param {string} rawName
 * @returns {{ ok: boolean, dirName?: string, error?: string }}
 */
export function sanitizePluginDirName(rawName) {
  if (typeof rawName !== 'string' || rawName.length === 0) {
    return { ok: false, error: 'Plugin directory name must be a non-empty string' };
  }
  if (!PLUGIN_DIR_NAME_RE.test(rawName)) {
    return { ok: false, error: 'Plugin directory name contains disallowed characters or exceeds 80 chars' };
  }
  if (
    rawName === '.' ||
    rawName === '..' ||
    rawName.includes('..') ||
    rawName.startsWith('.') ||
    rawName.endsWith('.') ||
    rawName.startsWith('-')
  ) {
    return { ok: false, error: 'Plugin directory name violates path boundary rules' };
  }
  if (WIN_RESERVED_NAME_RE.test(rawName) || RESERVED_SPECIAL_NAMES.has(rawName.toLowerCase())) {
    return { ok: false, error: 'Plugin directory name uses a reserved identifier' };
  }
  return { ok: true, dirName: rawName };
}

/**
 * 严格校验 GitHub 插件仓库地址，仅放行 `https://github.com/<owner>/<repo>`（可选 `.git` 或 `/tree/<ref>`）。
 * 拒绝非 `https`、非 `github.com` 域名、路径穿越、空白与 shell 元字符。
 * @param {string} rawUrl
 * @returns {{ ok: boolean, owner?: string, repo?: string, ref?: string, cloneUrl?: string, normalizedUrl?: string, error?: string }}
 */
export function parseGithubPluginUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || rawUrl.length === 0) {
    return { ok: false, error: 'GitHub repository URL must be a non-empty string' };
  }
  if (SHELL_OR_UNSAFE_URL_RE.test(rawUrl)) {
    return { ok: false, error: 'GitHub URL contains whitespace, control, or disallowed characters' };
  }
  if (rawUrl.includes('..')) {
    return { ok: false, error: 'GitHub URL contains disallowed path traversal sequence' };
  }
  const schemeSep = rawUrl.indexOf('://');
  if (schemeSep >= 0 && rawUrl.slice(schemeSep + 3).includes('//')) {
    return { ok: false, error: 'GitHub URL contains disallowed double slash in path' };
  }

  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return { ok: false, error: 'Invalid GitHub repository URL syntax' };
  }

  if (parsed.protocol !== 'https:') {
    return { ok: false, error: 'Only https:// GitHub URLs are allowed' };
  }
  if (parsed.hostname.toLowerCase() !== 'github.com') {
    return { ok: false, error: 'Only github.com host is allowed' };
  }
  if (parsed.port !== '' || parsed.username !== '' || parsed.password !== '') {
    return { ok: false, error: 'Port and userinfo are not allowed in GitHub URL' };
  }
  if (parsed.search !== '' || parsed.hash !== '') {
    return { ok: false, error: 'Query strings and fragments are not allowed in GitHub URL' };
  }

  const rawPathname = parsed.pathname;
  if (!rawPathname.startsWith('/') || rawPathname.includes('//') || rawPathname.includes('..')) {
    return { ok: false, error: 'Invalid or traversal pathname in GitHub URL' };
  }

  const trimmedPath = rawPathname.length > 1 && rawPathname.endsWith('/')
    ? rawPathname.slice(0, -1)
    : rawPathname;
  const segments = trimmedPath.split('/').filter(Boolean);
  if (segments.length < 2) {
    return { ok: false, error: 'GitHub URL must include <owner>/<repo>' };
  }

  const owner = segments[0];
  if (!GITHUB_OWNER_RE.test(owner) || owner.includes('--')) {
    return { ok: false, error: 'Invalid GitHub repository owner' };
  }

  let repo = segments[1];
  let ref = '';

  if (segments.length === 2) {
    if (repo.endsWith('.git')) {
      repo = repo.slice(0, -4);
    }
  } else if (segments.length >= 4 && segments[2] === 'tree') {
    const refSegments = segments.slice(3);
    for (const seg of refSegments) {
      if (!GITHUB_REF_SEG_RE.test(seg) || seg.includes('..') || seg.endsWith('.')) {
        return { ok: false, error: 'Invalid branch or tag ref in GitHub URL' };
      }
    }
    ref = refSegments.join('/');
  } else {
    return { ok: false, error: 'Unsupported GitHub URL path; expected /<owner>/<repo> or /<owner>/<repo>/tree/<ref>' };
  }

  if (!repo || !GITHUB_REPO_RE.test(repo) || repo.includes('..') || repo.endsWith('.') || repo.endsWith('.git')) {
    return { ok: false, error: 'Invalid GitHub repository name' };
  }

  const normalizedUrl = `https://github.com/${owner}/${repo}`;
  const cloneUrl = `${normalizedUrl}.git`;
  return {
    ok: true,
    owner,
    repo,
    ref,
    cloneUrl,
    normalizedUrl,
  };
}

/**
 * 扫描已安装插件目录，提取 `plugin.json` 基本元数据与推断能力标签，不读取任何凭据文件。
 * @param {string} [pluginsDir]
 * @returns {Array<object>}
 */
export function scanInstalledPlugins(pluginsDir = resolveDefaultPluginsDir()) {
  const resolvedDir = pluginsDir ? path.resolve(pluginsDir) : resolveDefaultPluginsDir();
  if (!fs.existsSync(resolvedDir)) {
    return [];
  }

  let realPluginsRoot = '';
  try {
    if (!fs.statSync(resolvedDir).isDirectory()) return [];
    realPluginsRoot = fs.realpathSync(resolvedDir);
  } catch {
    return [];
  }

  let dirents = [];
  try {
    dirents = fs.readdirSync(realPluginsRoot, { withFileTypes: true });
  } catch {
    return [];
  }

  const items = [];
  for (const dirent of dirents) {
    if (!dirent || !dirent.name || dirent.name.startsWith('.')) continue;
    const nameCheck = sanitizePluginDirName(dirent.name);
    if (!nameCheck.ok) continue;

    const entryPath = path.join(realPluginsRoot, dirent.name);
    let realPluginDir = '';
    try {
      const lst = fs.lstatSync(entryPath);
      if (lst.isSymbolicLink()) {
        const linked = fs.realpathSync(entryPath);
        if (!isStrictlyInside(realPluginsRoot, linked)) continue;
      }
      if (!fs.statSync(entryPath).isDirectory()) continue;
      realPluginDir = fs.realpathSync(entryPath);
      if (!isStrictlyInside(realPluginsRoot, realPluginDir)) continue;
    } catch {
      continue;
    }

    const capabilities = inferPluginCapabilities(realPluginDir);
    const manifestRes = readSafePluginManifest(realPluginDir);
    if (!manifestRes.ok && capabilities.length === 0) {
      continue;
    }

    const meta = manifestRes.ok
      ? extractManifestStrings(manifestRes.manifest, dirent.name)
      : {
          name: dirent.name,
          displayName: dirent.name,
          version: '',
          description: '',
          homepage: '',
          repository: '',
          author: '',
        };

    items.push({
      dirName: dirent.name,
      name: meta.name,
      displayName: meta.displayName,
      version: meta.version,
      description: meta.description,
      homepage: meta.homepage,
      repository: meta.repository,
      author: meta.author,
      capabilities,
      hasManifest: manifestRes.ok,
      protected: PROTECTED_PLUGIN_DIRS.has(dirent.name),
    });
  }

  items.sort((a, b) => {
    if (a.protected !== b.protected) return a.protected ? -1 : 1;
    return a.dirName.localeCompare(b.dirName);
  });
  return items;
}

function isDisallowedRegistryHost(hostname) {
  const host = String(hostname || '').toLowerCase().replace(/^\[|\]$/g, '');
  if (!host) return true;
  if (
    host === 'localhost' ||
    host === '::1' ||
    host === '0.0.0.0' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    return true;
  }
  const ipv4Match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (ipv4Match) {
    const [a, b] = [Number(ipv4Match[1]), Number(ipv4Match[2])];
    if (a === 127 || a === 10 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 192 && b === 168) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
  }
  if (host.includes(':')) {
    if (host === '::' || host.startsWith('fe80:') || host.startsWith('fc') || host.startsWith('fd')) {
      return true;
    }
  }
  return false;
}

function validateRegistryUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || rawUrl.length === 0) {
    return { ok: false, error: 'Registry URL must be a non-empty string' };
  }
  if (/[\s\x00-\x1f\x7f]/.test(rawUrl)) {
    return { ok: false, error: 'Registry URL contains whitespace or control characters' };
  }
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return { ok: false, error: 'Invalid registry URL syntax' };
  }
  if (parsed.protocol !== 'https:') {
    return { ok: false, error: 'Custom registry URL must use https://' };
  }
  if (parsed.username !== '' || parsed.password !== '') {
    return { ok: false, error: 'Userinfo is not allowed in registry URL' };
  }
  if (isDisallowedRegistryHost(parsed.hostname)) {
    return { ok: false, error: 'Registry host is blocked by SSRF guard' };
  }
  return { ok: true, href: parsed.href };
}

function sanitizeCustomCatalogEntry(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const candidateUrl =
    typeof raw.repoUrl === 'string'
      ? raw.repoUrl
      : typeof raw.url === 'string'
        ? raw.url
        : typeof raw.repository === 'string'
          ? raw.repository
          : '';
  const parsedUrl = parseGithubPluginUrl(candidateUrl.trim());
  if (!parsedUrl.ok) return null;

  const rawDir =
    typeof raw.dirName === 'string' && raw.dirName.trim()
      ? raw.dirName.trim()
      : typeof raw.name === 'string' && raw.name.trim()
        ? raw.name.trim()
        : parsedUrl.repo;
  const dirCheck = sanitizePluginDirName(rawDir);
  if (!dirCheck.ok) return null;
  if (PROTECTED_PLUGIN_DIRS.has(dirCheck.dirName)) return null;

  const rawCaps = Array.isArray(raw.capabilities) ? raw.capabilities : [];
  const capSet = new Set(PLUGIN_CAPABILITY_ORDER);
  const capabilities = [];
  for (const cap of rawCaps) {
    if (typeof cap === 'string' && capSet.has(cap) && !capabilities.includes(cap)) {
      capabilities.push(cap);
    }
  }

  const name =
    typeof raw.name === 'string' && raw.name.trim()
      ? raw.name.trim().slice(0, 100)
      : dirCheck.dirName;
  const displayName =
    typeof raw.displayName === 'string' && raw.displayName.trim()
      ? raw.displayName.trim().slice(0, 120)
      : name;
  const description =
    typeof raw.description === 'string' ? raw.description.trim().slice(0, 500) : '';
  const version =
    typeof raw.version === 'string' ? raw.version.trim().slice(0, 48) : '';

  return {
    id: dirCheck.dirName,
    dirName: dirCheck.dirName,
    name,
    displayName,
    description,
    version,
    repoUrl: parsedUrl.normalizedUrl,
    capabilities,
    official: false,
    source: 'custom',
  };
}

async function readResponseTextCapped(response, maxBytes) {
  const contentLength = Number(response?.headers?.get?.('content-length'));
  if (Number.isFinite(contentLength) && contentLength > maxBytes) {
    throw new Error(`Registry response exceeds ${maxBytes} byte limit`);
  }

  if (response?.body && typeof response.body.getReader === 'function') {
    const reader = response.body.getReader();
    const chunks = [];
    let total = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          total += value.byteLength;
          if (total > maxBytes) {
            try { await reader.cancel(); } catch {}
            throw new Error(`Registry response exceeds ${maxBytes} byte limit`);
          }
          chunks.push(Buffer.from(value));
        }
      }
    } finally {
      try { reader.releaseLock?.(); } catch {}
    }
    return Buffer.concat(chunks).toString('utf8');
  }

  const text = await response.text();
  if (Buffer.byteLength(text, 'utf8') > maxBytes) {
    throw new Error(`Registry response exceeds ${maxBytes} byte limit`);
  }
  return text;
}

/**
 * 加载内置宁缺毋滥精选目录，并按需拉取清洗合法 `https://` 自定义注册源并去重合并。
 * @param {{ registryUrl?: string, fetchImpl?: typeof fetch | null, disableNetwork?: boolean }} [opts]
 * @returns {Promise<{ catalog: Array<object>, customRegistryLoaded: boolean, customRegistryError?: string }>}
 */
export async function loadCuratedCatalog(opts = {}) {
  const { registryUrl = '', fetchImpl = null, disableNetwork = false } = opts;
  const baseCatalog = BUILTIN_CURATED_PLUGINS.map((item) => ({
    ...item,
    capabilities: [...item.capabilities],
  }));

  const rawRegistry = typeof registryUrl === 'string' ? registryUrl.trim() : '';
  if (!rawRegistry) {
    return { catalog: baseCatalog, customRegistryLoaded: false };
  }

  const urlCheck = validateRegistryUrl(rawRegistry);
  if (!urlCheck.ok) {
    return {
      catalog: baseCatalog,
      customRegistryLoaded: false,
      customRegistryError: urlCheck.error,
    };
  }

  const effectiveFetch = typeof fetchImpl === 'function' ? fetchImpl : (disableNetwork ? null : proxyFetch);
  if (typeof effectiveFetch !== 'function') {
    return {
      catalog: baseCatalog,
      customRegistryLoaded: false,
      customRegistryError: 'Custom registry fetch is unavailable when network is disabled',
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => {
    try { controller.abort(new Error('Registry fetch timed out')); } catch {}
  }, DEFAULT_REGISTRY_TIMEOUT_MS);
  timer.unref?.();

  try {
    const response = await effectiveFetch(urlCheck.href, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
      redirect: 'error',
    });
    if (!response || !response.ok) {
      return {
        catalog: baseCatalog,
        customRegistryLoaded: false,
        customRegistryError: `Registry HTTP error: ${response?.status || 'unknown'}`,
      };
    }
    const text = await readResponseTextCapped(response, MAX_REGISTRY_BYTES);
    const parsed = JSON.parse(text);
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.plugins)) {
      return {
        catalog: baseCatalog,
        customRegistryLoaded: false,
        customRegistryError: 'Custom registry JSON must contain a plugins array',
      };
    }

    const seenDirNames = new Set(baseCatalog.map((item) => item.dirName.toLowerCase()));
    const seenRepoUrls = new Set(baseCatalog.map((item) => item.repoUrl.toLowerCase()));
    const merged = [...baseCatalog];

    for (const rawItem of parsed.plugins.slice(0, MAX_CUSTOM_CATALOG_ITEMS)) {
      const cleaned = sanitizeCustomCatalogEntry(rawItem);
      if (!cleaned) continue;
      const dirKey = cleaned.dirName.toLowerCase();
      const repoKey = cleaned.repoUrl.toLowerCase();
      if (seenDirNames.has(dirKey) || seenRepoUrls.has(repoKey)) continue;
      seenDirNames.add(dirKey);
      seenRepoUrls.add(repoKey);
      merged.push(cleaned);
    }

    return { catalog: merged, customRegistryLoaded: true };
  } catch (err) {
    return {
      catalog: baseCatalog,
      customRegistryLoaded: false,
      customRegistryError: redactProxyError(err) || 'Failed to load custom registry',
    };
  } finally {
    clearTimeout(timer);
  }
}

async function defaultGitRunner(args) {
  let env = process.env;
  const cloneTarget = Array.isArray(args) ? args.find((a) => typeof a === 'string' && a.startsWith('https://')) : '';
  if (cloneTarget) {
    try {
      const resolved = await resolveProxyConfigForUrl(cloneTarget);
      if (resolved?.mode === 'proxy' && resolved.proxyUrl) {
        env = {
          ...process.env,
          ...(process.env.HTTPS_PROXY || process.env.https_proxy ? {} : { HTTPS_PROXY: resolved.proxyUrl }),
          ...(process.env.HTTP_PROXY || process.env.http_proxy ? {} : { HTTP_PROXY: resolved.proxyUrl }),
        };
      }
    } catch {
      /* 探测异常不影响 git 自身执行 */
    }
  }
  return execFileAsync('git', args, {
    timeout: 60_000,
    maxBuffer: 2 * 1024 * 1024,
    windowsHide: true,
    env,
  });
}

function moveDirAtomicWithCrossDeviceFallback(srcDir, destDir) {
  try {
    fs.renameSync(srcDir, destDir);
  } catch (err) {
    if (err?.code === 'EXDEV') {
      fs.cpSync(srcDir, destDir, { recursive: true, force: true, dereference: false });
      fs.rmSync(srcDir, { recursive: true, force: true });
      return;
    }
    throw err;
  }
}

/**
 * 通过任意合法 GitHub URL 浅克隆预检并原子安装插件到本地 `pluginsDir`。
 * @param {{ url?: string, pluginsDir?: string, gitRunner?: (args: string[]) => Promise<any> }} [opts]
 */
export async function installPluginFromGithubUrl(opts = {}) {
  const {
    url = '',
    pluginsDir = resolveDefaultPluginsDir(),
    gitRunner = null,
  } = opts;

  const parsedUrl = parseGithubPluginUrl(url);
  if (!parsedUrl.ok) {
    return { ok: false, statusCode: 400, error: parsedUrl.error };
  }

  if (PROTECTED_PLUGIN_DIRS.has(parsedUrl.repo)) {
    return { ok: false, statusCode: 403, error: 'Forbidden: cannot overwrite protected core plugin' };
  }

  const resolvedPluginsDir = pluginsDir ? path.resolve(pluginsDir) : resolveDefaultPluginsDir();
  fs.mkdirSync(resolvedPluginsDir, { recursive: true });
  const realPluginsDir = fs.realpathSync(resolvedPluginsDir);

  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'gk-plugin-install-'));
  const stageDir = path.join(tmpRoot, 'repo');
  const effectiveGitRunner = typeof gitRunner === 'function' ? gitRunner : defaultGitRunner;

  try {
    const gitArgs = parsedUrl.ref
      ? ['clone', '--depth', '1', '--branch', parsedUrl.ref, '--', parsedUrl.cloneUrl, stageDir]
      : ['clone', '--depth', '1', '--', parsedUrl.cloneUrl, stageDir];

    try {
      await effectiveGitRunner(gitArgs);
    } catch (err) {
      return {
        ok: false,
        statusCode: 502,
        error: `Failed to clone GitHub repository: ${err instanceof Error ? err.message : String(err)}`,
      };
    }

    if (!fs.existsSync(stageDir) || !fs.statSync(stageDir).isDirectory()) {
      return { ok: false, statusCode: 502, error: 'Cloned repository directory was not created' };
    }
    const realStageDir = fs.realpathSync(stageDir);

    const manifestRes = readSafePluginManifest(realStageDir);
    if (!manifestRes.ok) {
      return {
        ok: false,
        statusCode: 400,
        error: `Invalid or missing plugin.json: ${manifestRes.error}`,
      };
    }

    const manifest = manifestRes.manifest;
    const rawName = typeof manifest.name === 'string' ? manifest.name.trim() : '';
    const rawVersion = typeof manifest.version === 'string' ? manifest.version.trim() : '';
    if (!rawName || !rawVersion) {
      return {
        ok: false,
        statusCode: 400,
        error: 'Invalid plugin.json: both name and version are required',
      };
    }

    const dirCheck = sanitizePluginDirName(rawName);
    if (!dirCheck.ok) {
      return { ok: false, statusCode: 400, error: dirCheck.error };
    }
    const dirName = dirCheck.dirName;

    if (PROTECTED_PLUGIN_DIRS.has(dirName)) {
      return {
        ok: false,
        statusCode: 403,
        error: 'Forbidden: cannot overwrite protected core plugin',
      };
    }

    const targetDir = path.join(realPluginsDir, dirName);
    if (path.dirname(targetDir) !== realPluginsDir || !isStrictlyInside(realPluginsDir, targetDir)) {
      return { ok: false, statusCode: 403, error: 'Forbidden: target directory escapes pluginsDir' };
    }

    // 清理克隆产物中的 .git 目录，减少空间占用并避免隐藏元目录残留
    try {
      fs.rmSync(path.join(realStageDir, '.git'), { recursive: true, force: true });
    } catch {}

    let existingBackup = '';
    try {
      const existingStat = fs.lstatSync(targetDir);
      if (existingStat.isSymbolicLink()) {
        return {
          ok: false,
          statusCode: 403,
          error: 'Forbidden: existing target path is a symlink',
        };
      }
      existingBackup = path.join(tmpRoot, 'backup-existing');
      moveDirAtomicWithCrossDeviceFallback(targetDir, existingBackup);
    } catch (err) {
      if (err?.code !== 'ENOENT') {
        return {
          ok: false,
          statusCode: 500,
          error: err instanceof Error ? err.message : 'Failed to prepare target plugin directory',
        };
      }
    }

    try {
      moveDirAtomicWithCrossDeviceFallback(realStageDir, targetDir);
    } catch (err) {
      if (existingBackup && fs.existsSync(existingBackup) && !fs.existsSync(targetDir)) {
        try {
          moveDirAtomicWithCrossDeviceFallback(existingBackup, targetDir);
        } catch {}
      }
      return {
        ok: false,
        statusCode: 500,
        error: err instanceof Error ? err.message : 'Failed to finalize plugin installation',
      };
    }

    const finalRealDir = fs.realpathSync(targetDir);
    const meta = extractManifestStrings(manifest, dirName);
    const capabilities = inferPluginCapabilities(finalRealDir);

    return {
      ok: true,
      installed: {
        dirName,
        name: meta.name,
        displayName: meta.displayName,
        version: meta.version,
        description: meta.description,
        capabilities,
      },
    };
  } finally {
    try {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    } catch {}
  }
}

/**
 * 安全卸载已安装插件：强制要求 `confirm === true`、拦截受保护核心插件、验证 `realpath` 未逃逸，
 * 并在 Windows 文件占用（`EBUSY` 等）时退化为 `.old.<ts>` 重命名。
 * @param {{ dirName?: string, pluginsDir?: string, confirm?: boolean, rmSyncFn?: typeof fs.rmSync }} [opts]
 */
export async function uninstallInstalledPlugin(opts = {}) {
  const {
    dirName = '',
    pluginsDir = resolveDefaultPluginsDir(),
    confirm,
    rmSyncFn = fs.rmSync,
  } = opts;

  if (confirm !== true) {
    return {
      ok: false,
      statusCode: 400,
      error: 'Confirmation required: confirm must be strictly true',
    };
  }

  const dirCheck = sanitizePluginDirName(dirName);
  if (!dirCheck.ok) {
    return { ok: false, statusCode: 400, error: dirCheck.error };
  }
  const safeDirName = dirCheck.dirName;

  if (PROTECTED_PLUGIN_DIRS.has(safeDirName)) {
    return {
      ok: false,
      statusCode: 403,
      error: 'Forbidden: protected core plugin cannot be uninstalled',
    };
  }

  const resolvedPluginsDir = pluginsDir ? path.resolve(pluginsDir) : resolveDefaultPluginsDir();
  if (!fs.existsSync(resolvedPluginsDir)) {
    return { ok: false, statusCode: 404, error: 'Plugins directory not found' };
  }

  let realPluginsDir = '';
  try {
    if (!fs.statSync(resolvedPluginsDir).isDirectory()) {
      return { ok: false, statusCode: 400, error: 'Plugins path is not a directory' };
    }
    realPluginsDir = fs.realpathSync(resolvedPluginsDir);
  } catch (err) {
    return {
      ok: false,
      statusCode: 500,
      error: err instanceof Error ? err.message : 'Failed to resolve plugins directory',
    };
  }

  const targetPath = path.join(realPluginsDir, safeDirName);
  let lst;
  try {
    lst = fs.lstatSync(targetPath);
  } catch (err) {
    if (err?.code === 'ENOENT') {
      return { ok: false, statusCode: 404, error: `Plugin not found: ${safeDirName}` };
    }
    return {
      ok: false,
      statusCode: 500,
      error: err instanceof Error ? err.message : 'Failed to inspect plugin path',
    };
  }

  if (lst.isSymbolicLink()) {
    try {
      const realTarget = fs.realpathSync(targetPath);
      if (!isStrictlyInside(realPluginsDir, realTarget)) {
        return {
          ok: false,
          statusCode: 403,
          error: 'Forbidden: plugin symlink escapes plugins directory',
        };
      }
      fs.unlinkSync(targetPath);
      return { ok: true, removed: safeDirName };
    } catch {
      return {
        ok: false,
        statusCode: 403,
        error: 'Forbidden: unsafe or dangling symlink outside plugins directory',
      };
    }
  }

  let realTarget = '';
  try {
    realTarget = fs.realpathSync(targetPath);
  } catch (err) {
    return {
      ok: false,
      statusCode: 500,
      error: err instanceof Error ? err.message : 'Failed to resolve target plugin path',
    };
  }

  if (!isStrictlyInside(realPluginsDir, realTarget)) {
    return {
      ok: false,
      statusCode: 403,
      error: 'Forbidden: plugin path escapes plugins directory',
    };
  }

  try {
    rmSyncFn(realTarget, { recursive: true, force: true });
    return { ok: true, removed: safeDirName };
  } catch (err) {
    if (err?.code === 'EBUSY' || err?.code === 'EPERM' || err?.code === 'ENOTEMPTY') {
      const fallbackPath = path.join(realPluginsDir, `.old.${Date.now()}.${safeDirName}`);
      try {
        fs.renameSync(realTarget, fallbackPath);
        return { ok: true, removed: safeDirName, deferredCleanup: true };
      } catch (renameErr) {
        return {
          ok: false,
          statusCode: 500,
          error: renameErr instanceof Error ? renameErr.message : 'Failed to quarantine locked plugin directory',
        };
      }
    }
    return {
      ok: false,
      statusCode: 500,
      error: err instanceof Error ? err.message : 'Failed to remove plugin directory',
    };
  }
}
