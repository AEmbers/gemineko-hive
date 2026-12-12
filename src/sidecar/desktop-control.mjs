/**
 * @file 桌面特权控制高内聚模块（`/api/mobile/desktop/rules`、`/api/mobile/relay/config`、`/api/mobile/desktop/antigravity/*`）。
 * 设计准则：
 * - 纯零外部依赖（仅 Node 内置 `fs`/`path`/`crypto`/`child_process`），全部外部 IO 与子进程均支持依赖注入以便 100% 单测覆盖；
 * - 严格路径隔离：全局规则仅读写固定 `~/.gemini/AGENTS.md`，中继私钥仅从受保护的 sidecar_data 目录按需读取且绝不写入日志；
 * - 升级安全门禁：仅消费官方 `app-update.yml` feed，安装前强制执行流式 SHA-512 恒定时间校验，校验失败立即删包并中止。
 */

import { execFile as execFileCb, spawn as spawnChild } from 'node:child_process';
import { createHash, timingSafeEqual } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { proxyFetch, redactProxyError } from './proxy-fetch.mjs';

const execFileAsync = promisify(execFileCb);

export const GLOBAL_RULES_MAX_BYTES = 256 * 1024;
export const DEFAULT_ANTIGRAVITY_UPDATER_BASE =
  'https://antigravity-hub-auto-updater-974169037036.us-central1.run.app/manifest/';

/**
 * 计算 UTF-8 字符串或 Buffer 的 lowercase SHA-256 十六进制摘要。
 * @param {string | Buffer} input
 */
export function computeSha256Hex(input) {
  return createHash('sha256').update(input).digest('hex');
}

/**
 * 恒定时间对比两段 Base64 摘要字符串（防编码歧义与长度旁路）。
 * @param {string} a
 * @param {string} b
 */
export function safeEqualBase64Digest(a, b) {
  const sA = String(a || '').trim();
  const sB = String(b || '').trim();
  if (!sA || !sB) return false;
  const bufA = Buffer.from(sA, 'utf8');
  const bufB = Buffer.from(sB, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

/**
 * 对比两段语义版本号（如 `2.37.0` vs `2.38.1`），返回 1 / 0 / -1。
 * @param {string} left
 * @param {string} right
 */
export function compareSemver(left, right) {
  const parse = (raw) => {
    const clean = String(raw || '').trim().replace(/^v/i, '');
    if (!clean) return { nums: [0, 0, 0], pre: '' };
    const [core, pre = ''] = clean.split('-', 2);
    const nums = core.split('.').slice(0, 4).map((part) => {
      const m = /^\d+/.exec(part.trim());
      return m ? Number.parseInt(m[0], 10) : 0;
    });
    while (nums.length < 3) nums.push(0);
    return { nums, pre };
  };
  const a = parse(left);
  const b = parse(right);
  const len = Math.max(a.nums.length, b.nums.length);
  for (let i = 0; i < len; i += 1) {
    const va = a.nums[i] ?? 0;
    const vb = b.nums[i] ?? 0;
    if (va > vb) return 1;
    if (va < vb) return -1;
  }
  if (!a.pre && b.pre) return 1;
  if (a.pre && !b.pre) return -1;
  if (a.pre === b.pre) return 0;
  return a.pre > b.pre ? 1 : -1;
}

/**
 * 解析 electron-updater `latest-<arch>-win.yml` 清单文本（零外部 YAML 依赖）。
 * @param {string} yamlText
 * @param {string} [baseUrl]
 */
export function parseElectronUpdateYaml(yamlText, baseUrl = DEFAULT_ANTIGRAVITY_UPDATER_BASE) {
  const lines = String(yamlText || '').replace(/\r\n/g, '\n').split('\n');
  let version = '';
  let topPath = '';
  let topSha512 = '';
  let fileUrl = '';
  let fileSha512 = '';
  let fileSize = 0;
  let inFiles = false;
  let readingFirstFile = false;

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;

    if (!rawLine.startsWith(' ') && !rawLine.startsWith('-')) {
      inFiles = trimmed === 'files:';
      readingFirstFile = false;
      const m = /^([A-Za-z0-9_]+):\s*(.*)$/.exec(trimmed);
      if (m) {
        const key = m[1];
        const val = m[2].replace(/^['"]|['"]$/g, '').trim();
        if (key === 'version') version = val;
        else if (key === 'path') topPath = val;
        else if (key === 'sha512') topSha512 = val;
      }
      continue;
    }

    if (inFiles) {
      if (/^\s*-\s+/.test(rawLine)) {
        if (!fileUrl) {
          readingFirstFile = true;
          const rest = rawLine.replace(/^\s*-\s+/, '');
          const m = /^([A-Za-z0-9_]+):\s*(.*)$/.exec(rest);
          if (m && m[1] === 'url') {
            fileUrl = m[2].replace(/^['"]|['"]$/g, '').trim();
          }
        } else {
          readingFirstFile = false;
        }
        continue;
      }
      if (readingFirstFile) {
        const m = /^\s*([A-Za-z0-9_]+):\s*(.*)$/.exec(rawLine);
        if (m) {
          const key = m[1];
          const val = m[2].replace(/^['"]|['"]$/g, '').trim();
          if (key === 'url') fileUrl = val;
          else if (key === 'sha512') fileSha512 = val;
          else if (key === 'size') {
            const parsed = Number.parseInt(val, 10);
            if (Number.isFinite(parsed) && parsed > 0) fileSize = parsed;
          }
        }
      }
    }
  }

  let resolvedUrl = fileUrl || '';
  if (!resolvedUrl && topPath) {
    try {
      resolvedUrl = new URL(topPath, baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`).toString();
    } catch {
      resolvedUrl = topPath;
    }
  }
  const sha512 = fileSha512 || topSha512;
  return {
    version,
    url: resolvedUrl,
    sha512,
    sizeBytes: fileSize,
    fileName: topPath || (resolvedUrl ? path.basename(resolvedUrl.split('?')[0]) : 'Antigravity-x64.exe'),
  };
}

/**
 * 解析 `app-update.yml` 中的 feed `url` 字段。
 * @param {string} yamlText
 */
export function parseAppUpdateFeedUrl(yamlText) {
  const m = /^url:\s*['"]?([^\s'"#]+)['"]?/m.exec(String(yamlText || ''));
  return m ? m[1].trim() : DEFAULT_ANTIGRAVITY_UPDATER_BASE;
}

/**
 * 仅读取 `app.asar` 头部索引并切片读取内嵌 `package.json` 的 `version`，避免整包载入数百 MB 内存。
 * @param {string} asarPath
 */
export function readVersionFromAsarHeader(asarPath) {
  if (!asarPath || !fs.existsSync(asarPath)) return '';
  let fd;
  try {
    fd = fs.openSync(asarPath, 'r');
    const preamble = Buffer.alloc(16);
    if (fs.readSync(fd, preamble, 0, 16, 0) < 16) return '';
    const headerLen = preamble.readUInt32LE(12);
    if (!Number.isFinite(headerLen) || headerLen <= 0 || headerLen > 16 * 1024 * 1024) {
      return '';
    }
    const headerBuf = Buffer.alloc(headerLen);
    if (fs.readSync(fd, headerBuf, 0, headerLen, 16) < headerLen) return '';
    const hdr = JSON.parse(headerBuf.toString('utf8'));
    const pkgEntry = hdr?.files?.['package.json'];
    const size = Number(pkgEntry?.size);
    const offset = Number(pkgEntry?.offset);
    if (!Number.isFinite(size) || !Number.isFinite(offset) || size <= 0 || size > 64 * 1024) {
      return '';
    }
    const baseOffset = 16 + ((headerLen + 3) & ~3);
    const pkgBuf = Buffer.alloc(size);
    if (fs.readSync(fd, pkgBuf, 0, size, baseOffset + offset) < size) return '';
    const pkg = JSON.parse(pkgBuf.toString('utf8'));
    return typeof pkg?.version === 'string' ? pkg.version.trim() : '';
  } catch {
    return '';
  } finally {
    if (fd !== undefined) {
      try { fs.closeSync(fd); } catch {}
    }
  }
}

function writeFileAtomic(filePath, content) {
  const dir = path.dirname(filePath);
  fs.mkdirSync(dir, { recursive: true });
  const tmpPath = `${filePath}.tmp-${process.pid}-${Date.now()}`;
  try {
    fs.writeFileSync(tmpPath, content, 'utf8');
    fs.renameSync(tmpPath, filePath);
  } finally {
    if (fs.existsSync(tmpPath)) {
      try { fs.unlinkSync(tmpPath); } catch {}
    }
  }
}

async function computeFileSha512Base64(filePath) {
  return new Promise((resolve, reject) => {
    const hash = createHash('sha512');
    const stream = fs.createReadStream(filePath);
    stream.on('data', (chunk) => hash.update(chunk));
    stream.on('error', reject);
    stream.on('end', () => resolve(hash.digest('base64')));
  });
}

function makeHttpError(statusCode, message, extra = {}) {
  const err = new Error(message);
  err.statusCode = statusCode;
  Object.assign(err, extra);
  return err;
}

/**
 * 探测 Antigravity 桌面主程序可执行文件路径（Windows 下优先 `%LOCALAPPDATA%/Programs/antigravity/Antigravity.exe`，支持 `ANTIGRAVITY_EXE_PATH` 覆盖）。
 * @param {object} [deps]
 * @returns {string}
 */
export function resolveAntigravityExecutablePath(deps = {}) {
  if (deps.antigravityExePath && String(deps.antigravityExePath).trim()) {
    return path.resolve(String(deps.antigravityExePath).trim());
  }
  const homeDir = deps.homeDir || os.homedir();
  const platform = deps.platform || process.platform;
  const env = deps.env || process.env;
  const localAppData =
    deps.localAppData ||
    env.LOCALAPPDATA ||
    path.join(homeDir, 'AppData', 'Local');

  if (deps.antigravityDir && String(deps.antigravityDir).trim()) {
    return path.join(String(deps.antigravityDir).trim(), 'Antigravity.exe');
  }

  const envExePath = typeof env.ANTIGRAVITY_EXE_PATH === 'string' ? env.ANTIGRAVITY_EXE_PATH.trim() : '';
  if (envExePath) {
    return path.resolve(envExePath);
  }

  const existsFn = typeof deps.existsSyncImpl === 'function' ? deps.existsSyncImpl : fs.existsSync;

  if (platform === 'win32') {
    const primary = path.join(localAppData, 'Programs', 'antigravity', 'Antigravity.exe');
    const progFiles = env.ProgramFiles || 'C:\\Program Files';
    const candidates = [
      primary,
      path.join(localAppData, 'Programs', 'Antigravity', 'Antigravity.exe'),
      path.join(progFiles, 'Antigravity', 'Antigravity.exe'),
    ];
    for (const candidate of candidates) {
      if (existsFn(candidate)) return candidate;
    }
    return primary;
  }

  if (platform === 'darwin') {
    const candidates = [
      '/Applications/Antigravity.app/Contents/MacOS/Antigravity',
      path.join(homeDir, 'Applications', 'Antigravity.app', 'Contents', 'MacOS', 'Antigravity'),
    ];
    for (const candidate of candidates) {
      if (existsFn(candidate)) return candidate;
    }
    return candidates[0];
  }

  const linuxCandidates = [
    '/usr/share/antigravity/antigravity',
    '/opt/Antigravity/antigravity',
    path.join(homeDir, '.local', 'share', 'antigravity', 'antigravity'),
  ];
  for (const candidate of linuxCandidates) {
    if (existsFn(candidate)) return candidate;
  }
  return linuxCandidates[0];
}

/**
 * 检测 Antigravity 桌面端是否正在运行。
 * @param {object} [deps]
 * @returns {Promise<boolean>}
 */
export async function isAntigravityRunning(deps = {}) {
  const platform = deps.platform || process.platform;
  const execFn = deps.execFileImpl || execFileAsync;
  if (platform !== 'win32') return false;
  try {
    const { stdout } = await execFn(
      'tasklist',
      ['/FI', 'IMAGENAME eq Antigravity.exe', '/FO', 'CSV', '/NH'],
      { windowsHide: true, timeout: 4000 },
    );
    return /antigravity\.exe/i.test(String(stdout || ''));
  } catch {
    return false;
  }
}

/**
 * 创建桌面特权控制器。
 * @param {object} [deps]
 */
export function createDesktopControl(deps = {}) {
  const homeDir = deps.homeDir || os.homedir();
  const platform = deps.platform || process.platform;
  const arch = deps.arch || process.arch;
  const localAppData =
    deps.localAppData ||
    process.env.LOCALAPPDATA ||
    path.join(homeDir, 'AppData', 'Local');

  const globalRulesPath =
    deps.globalRulesPath || path.join(homeDir, '.gemini', 'AGENTS.md');
  const sidecarDataDir =
    deps.sidecarDataDir ||
    path.join(homeDir, '.gemini', 'antigravity', 'sidecar_data', 'gemineko-hive');
  const relayConfigPath =
    deps.relayConfigPath || path.join(sidecarDataDir, 'relay-config.json');

  const antigravityExePath = resolveAntigravityExecutablePath(deps);
  const antigravityDir =
    deps.antigravityDir || path.dirname(antigravityExePath) || path.join(localAppData, 'Programs', 'antigravity');
  const antigravityAsarPath =
    deps.antigravityAsarPath || path.join(antigravityDir, 'resources', 'app.asar');
  const appUpdateYmlPath =
    deps.appUpdateYmlPath || path.join(antigravityDir, 'resources', 'app-update.yml');
  const updaterCacheDir =
    deps.updaterCacheDir || path.join(localAppData, 'antigravity-updater');

  const nowFn = deps.nowFn || (() => Date.now());
  const spawnFn = deps.spawnFn || spawnChild;
  const fetchFn = deps.fetchFn || proxyFetch;
  const disableNetwork = Boolean(deps.disableNetwork);
  const launchPollTimeoutMs = Math.max(200, Number(deps.launchPollTimeoutMs) || 5000);
  const launchPollIntervalMs = Math.max(20, Number(deps.launchPollIntervalMs) || 250);

  const readVersionFn =
    deps.readVersionFn ||
    (() => {
      const fromAsar = readVersionFromAsarHeader(antigravityAsarPath);
      if (fromAsar) return fromAsar;
      const versionFile = path.join(antigravityDir, 'resources', 'version');
      if (fs.existsSync(versionFile)) {
        try {
          return fs.readFileSync(versionFile, 'utf8').trim();
        } catch {}
      }
      return '';
    });

  const isRunningFn =
    deps.isRunningFn ||
    (() => isAntigravityRunning({ platform, execFileImpl: deps.execFileImpl }));

  // ── 1. 全局规则（~/.gemini/AGENTS.md）读写 ─────────────────────────────────
  function readGlobalRules() {
    if (!fs.existsSync(globalRulesPath)) {
      return {
        ok: true,
        path: globalRulesPath,
        exists: false,
        content: '',
        sizeBytes: 0,
        mtimeMs: 0,
        sha256: null,
        maxBytes: GLOBAL_RULES_MAX_BYTES,
      };
    }
    const stat = fs.statSync(globalRulesPath);
    if (stat.size > GLOBAL_RULES_MAX_BYTES) {
      throw makeHttpError(413, `AGENTS.md exceeds max size of ${GLOBAL_RULES_MAX_BYTES} bytes`);
    }
    const content = fs.readFileSync(globalRulesPath, 'utf8');
    return {
      ok: true,
      path: globalRulesPath,
      exists: true,
      content,
      sizeBytes: Buffer.byteLength(content, 'utf8'),
      mtimeMs: Math.trunc(stat.mtimeMs),
      sha256: computeSha256Hex(content),
      maxBytes: GLOBAL_RULES_MAX_BYTES,
    };
  }

  function writeGlobalRules({ content, expectedSha256 = null } = {}) {
    if (typeof content !== 'string') {
      throw makeHttpError(400, 'Missing string field: content');
    }
    const normalizedBytes = Buffer.byteLength(content, 'utf8');
    if (normalizedBytes > GLOBAL_RULES_MAX_BYTES) {
      throw makeHttpError(413, `AGENTS.md exceeds max size of ${GLOBAL_RULES_MAX_BYTES} bytes`);
    }

    const existsBefore = fs.existsSync(globalRulesPath);
    let currentSha = null;
    let backupCreated = false;
    let backupPath = `${globalRulesPath}.bak`;

    if (existsBefore) {
      const existingContent = fs.readFileSync(globalRulesPath, 'utf8');
      currentSha = computeSha256Hex(existingContent);
      if (typeof expectedSha256 === 'string' && expectedSha256.trim()) {
        if (currentSha !== expectedSha256.trim().toLowerCase()) {
          throw makeHttpError(409, 'AGENTS.md changed on disk since last read', {
            currentSha256: currentSha,
          });
        }
      }
      writeFileAtomic(backupPath, existingContent);
      backupCreated = true;
    } else if (typeof expectedSha256 === 'string' && expectedSha256.trim()) {
      throw makeHttpError(409, 'AGENTS.md does not exist on disk yet', { currentSha256: null });
    }

    writeFileAtomic(globalRulesPath, content);
    const stat = fs.statSync(globalRulesPath);
    return {
      ok: true,
      path: globalRulesPath,
      exists: true,
      content,
      sizeBytes: normalizedBytes,
      mtimeMs: Math.trunc(stat.mtimeMs),
      sha256: computeSha256Hex(content),
      backupCreated,
      backupPath: backupCreated ? backupPath : null,
      maxBytes: GLOBAL_RULES_MAX_BYTES,
    };
  }

  // ── 2. 公网服务器 SSH 反向隧道配置下发 ──────────────────────────────────────
  function isRelayConfigured() {
    if (!fs.existsSync(relayConfigPath)) return false;
    try {
      const raw = JSON.parse(fs.readFileSync(relayConfigPath, 'utf8'));
      const keyPath = raw?.privateKeyPath
        ? String(raw.privateKeyPath)
        : path.join(path.dirname(relayConfigPath), 'relay_mobile_ed25519');
      return Boolean(raw?.enabled && raw?.host && fs.existsSync(keyPath));
    } catch {
      return false;
    }
  }

  function readRelayConfig() {
    if (!fs.existsSync(relayConfigPath)) {
      return {
        ok: true,
        configured: false,
        enabled: false,
        host: '',
        port: 22,
        username: 'ubuntu',
        remotePort: 28016,
        hostFingerprint: null,
        privateKeyPem: null,
      };
    }
    let raw;
    try {
      raw = JSON.parse(fs.readFileSync(relayConfigPath, 'utf8'));
    } catch {
      throw makeHttpError(500, 'Failed to parse relay-config.json');
    }

    const host = String(raw?.host || '').trim();
    const port = Math.min(65535, Math.max(1, Number(raw?.port) || 22));
    const username = String(raw?.username || 'ubuntu').trim() || 'ubuntu';
    const remotePort = Math.min(65535, Math.max(1, Number(raw?.remotePort) || 28016));
    const hostFingerprint = raw?.hostFingerprint ? String(raw.hostFingerprint).trim() : null;
    const keyPath = raw?.privateKeyPath
      ? String(raw.privateKeyPath).trim()
      : path.join(path.dirname(relayConfigPath), 'relay_mobile_ed25519');

    if (!host || !fs.existsSync(keyPath)) {
      return {
        ok: true,
        configured: false,
        enabled: false,
        host,
        port,
        username,
        remotePort,
        hostFingerprint,
        privateKeyPem: null,
      };
    }

    const privateKeyPem = fs.readFileSync(keyPath, 'utf8').trim();
    if (!privateKeyPem) {
      throw makeHttpError(500, 'Relay private key file is empty');
    }

    return {
      ok: true,
      configured: true,
      enabled: raw?.enabled !== false,
      host,
      port,
      username,
      remotePort,
      hostFingerprint,
      privateKeyPem,
    };
  }

  // ── 3. Antigravity 桌面状态探测与远程唤醒 ────────────────────────────────────
  async function getAntigravityStatus() {
    const installed = fs.existsSync(antigravityExePath);
    const version = installed ? String(readVersionFn() || '').trim() : '';
    const running = installed ? Boolean(await isRunningFn()) : false;
    return {
      ok: true,
      installed,
      running,
      version,
      exePath: installed ? antigravityExePath : '',
      platform,
      arch,
    };
  }

  async function launchAntigravity() {
    if (!fs.existsSync(antigravityExePath)) {
      throw makeHttpError(404, 'Antigravity desktop binary not found on this machine');
    }
    const version = String(readVersionFn() || '').trim();
    if (await isRunningFn()) {
      return {
        ok: true,
        installed: true,
        running: true,
        alreadyRunning: true,
        launched: false,
        version,
        exePath: antigravityExePath,
      };
    }

    const child = spawnFn(antigravityExePath, [], {
      detached: true,
      stdio: 'ignore',
      shell: false,
      windowsHide: false,
    });
    child?.unref?.();

    const deadline = nowFn() + launchPollTimeoutMs;
    let running = false;
    while (nowFn() <= deadline) {
      if (await isRunningFn()) {
        running = true;
        break;
      }
      await new Promise((r) => setTimeout(r, launchPollIntervalMs));
    }

    return {
      ok: true,
      installed: true,
      running,
      alreadyRunning: false,
      launched: true,
      version,
      exePath: antigravityExePath,
    };
  }

  // ── 4. Antigravity 官方清单更新检测与 SHA-512 一键升级 ───────────────────────
  function resolveUpdaterFeedUrl() {
    let base = DEFAULT_ANTIGRAVITY_UPDATER_BASE;
    if (fs.existsSync(appUpdateYmlPath)) {
      try {
        base = parseAppUpdateFeedUrl(fs.readFileSync(appUpdateYmlPath, 'utf8')) || base;
      } catch {}
    }
    const normalizedBase = base.endsWith('/') ? base : `${base}/`;
    const channelArch = arch === 'arm64' ? 'arm64' : 'x64';
    const manifestName = platform === 'win32'
      ? `latest-${channelArch}-win.yml`
      : `latest-${channelArch}.yml`;
    return {
      baseUrl: normalizedBase,
      manifestUrl: new URL(manifestName, normalizedBase).toString(),
    };
  }

  async function inspectCachedPendingInstaller(expectedSha512, expectedFileName) {
    const pendingDir = path.join(updaterCacheDir, 'pending');
    const infoPath = path.join(pendingDir, 'update-info.json');
    if (!fs.existsSync(infoPath)) return { ready: false, path: '' };
    try {
      const info = JSON.parse(fs.readFileSync(infoPath, 'utf8'));
      const candidateName = path.basename(String(info?.fileName || expectedFileName || 'Antigravity-x64.exe'));
      const installerPath = path.join(pendingDir, candidateName);
      if (!fs.existsSync(installerPath)) return { ready: false, path: '' };
      if (!expectedSha512 || !safeEqualBase64Digest(info?.sha512, expectedSha512)) {
        return { ready: false, path: '' };
      }
      const actualSha = await computeFileSha512Base64(installerPath);
      if (!safeEqualBase64Digest(actualSha, expectedSha512)) {
        return { ready: false, path: '' };
      }
      return { ready: true, path: installerPath };
    } catch {
      return { ready: false, path: '' };
    }
  }

  async function fetchManifestText(url, versionHeader) {
    if (fetchFn) {
      try {
        const resp = await fetchFn(url, {
          method: 'GET',
          headers: {
            'x-app-version': versionHeader || '0.0.0',
            'accept': 'text/yaml, text/plain, */*',
          },
        });
        if (!resp.ok) {
          throw makeHttpError(502, `Updater manifest request failed (${resp.status})`);
        }
        return await resp.text();
      } catch (err) {
        if (err?.statusCode) throw err;
        if (!deps.fetchFn && platform === 'win32') {
          try {
            const { stdout } = await execFileAsync(
              'curl.exe',
              ['-fsSL', '--max-time', '20', '-H', `x-app-version: ${versionHeader || '0.0.0'}`, url],
              { windowsHide: true, timeout: 22000, maxBuffer: 1024 * 1024 },
            );
            return String(stdout || '');
          } catch (curlErr) {
            throw makeHttpError(502, `Updater manifest request failed: ${curlErr?.message || err?.message}`);
          }
        }
        throw makeHttpError(502, `Updater manifest request failed: ${redactProxyError(err?.cause?.message || err?.message || 'fetch failed')}`);
      }
    }
    throw makeHttpError(503, 'Network fetch unavailable');
  }

  async function checkAntigravityUpdate() {
    if (disableNetwork || !fetchFn) {
      throw makeHttpError(503, 'Network updates disabled in current environment');
    }
    const status = await getAntigravityStatus();
    const { baseUrl, manifestUrl } = resolveUpdaterFeedUrl();
    const yamlText = await fetchManifestText(manifestUrl, status.version);
    const parsed = parseElectronUpdateYaml(yamlText, baseUrl);
    if (!parsed.version) {
      throw makeHttpError(502, 'Invalid Antigravity update manifest');
    }
    const updateAvailable = status.version
      ? compareSemver(parsed.version, status.version) > 0
      : true;
    if (updateAvailable && (!parsed.url || !parsed.sha512)) {
      throw makeHttpError(502, 'Incomplete Antigravity update manifest (missing url or sha512)');
    }
    const cached = await inspectCachedPendingInstaller(parsed.sha512, parsed.fileName);

    return {
      ok: true,
      installed: status.installed,
      running: status.running,
      currentVersion: status.version,
      latestVersion: parsed.version,
      updateAvailable,
      downloadUrl: parsed.url,
      sha512: parsed.sha512,
      sizeBytes: parsed.sizeBytes,
      fileName: parsed.fileName,
      cachedInstallerReady: cached.ready,
      manifestUrl,
    };
  }

  const upgradeJob = {
    jobId: '',
    state: 'idle',
    progressPercent: 0,
    downloadedBytes: 0,
    totalBytes: 0,
    currentVersion: '',
    targetVersion: '',
    message: '未触发升级任务',
    error: null,
    startedAt: 0,
    finishedAt: 0,
  };

  function getUpgradeJobStatus() {
    return { ok: true, ...upgradeJob };
  }

  function isUpgradeBusy() {
    return ['checking', 'downloading', 'verifying', 'installing', 'relaunching'].includes(upgradeJob.state);
  }

  async function runInstallerProcess(installerPath) {
    await new Promise((resolve, reject) => {
      const child = spawnFn(installerPath, ['/S'], {
        shell: false,
        windowsHide: true,
        stdio: 'ignore',
      });
      child.on('error', reject);
      child.on('exit', (code) => {
        if (code === 0) resolve();
        else reject(new Error(`Installer exited with code ${code}`));
      });
    });
  }

  async function downloadFileVerified(url, destPath, expectedSize) {
    fs.mkdirSync(path.dirname(destPath), { recursive: true });
    const tmpPath = `${destPath}.part`;
    try {
      const resp = await fetchFn(url, { method: 'GET' });
      if (!resp.ok || !resp.body) {
        throw makeHttpError(502, `Failed to download Antigravity installer (${resp.status})`);
      }
      const headerLen = Number(resp.headers?.get?.('content-length') || 0);
      upgradeJob.totalBytes = headerLen || expectedSize || 0;
      upgradeJob.downloadedBytes = 0;

      const fileStream = fs.createWriteStream(tmpPath);
      try {
        const reader = resp.body.getReader();
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          const buf = Buffer.from(value);
          upgradeJob.downloadedBytes += buf.length;
          if (upgradeJob.totalBytes > 0) {
            upgradeJob.progressPercent = Math.min(
              75,
              10 + Math.round((upgradeJob.downloadedBytes / upgradeJob.totalBytes) * 65),
            );
          }
          if (!fileStream.write(buf)) {
            await new Promise((r) => fileStream.once('drain', r));
          }
        }
        await new Promise((r) => fileStream.end(r));
        fs.renameSync(tmpPath, destPath);
      } catch (err) {
        try { fileStream.destroy(); } catch {}
        if (fs.existsSync(tmpPath)) {
          try { fs.unlinkSync(tmpPath); } catch {}
        }
        throw err;
      }
    } catch (fetchErr) {
      if (!deps.fetchFn && platform === 'win32' && !fetchErr?.statusCode) {
        upgradeJob.progressPercent = 25;
        await execFileAsync(
          'curl.exe',
          ['-fsSL', '--max-time', '300', '-o', tmpPath, url],
          { windowsHide: true, timeout: 305000 },
        );
        fs.renameSync(tmpPath, destPath);
        upgradeJob.downloadedBytes = fs.statSync(destPath).size;
        upgradeJob.totalBytes = upgradeJob.downloadedBytes;
        upgradeJob.progressPercent = 75;
        return;
      }
      if (fs.existsSync(tmpPath)) {
        try { fs.unlinkSync(tmpPath); } catch {}
      }
      throw fetchErr;
    }
  }

  async function executeUpgradeFlow(checkInfo) {
    let stagedPath = '';
    try {
      upgradeJob.state = 'downloading';
      upgradeJob.progressPercent = 10;
      upgradeJob.targetVersion = checkInfo.latestVersion;
      upgradeJob.totalBytes = checkInfo.sizeBytes || 0;

      const cached = await inspectCachedPendingInstaller(checkInfo.sha512, checkInfo.fileName);
      if (cached.ready) {
        stagedPath = cached.path;
        upgradeJob.downloadedBytes = checkInfo.sizeBytes || 0;
        upgradeJob.progressPercent = 75;
        upgradeJob.message = `复用已缓存官方安装包 v${checkInfo.latestVersion}`;
      } else {
        const safeName = path.basename(checkInfo.fileName || 'Antigravity-x64.exe');
        stagedPath = path.join(updaterCacheDir, 'mobile-staged', safeName);
        upgradeJob.message = `正在下载官方安装包 v${checkInfo.latestVersion}...`;
        await downloadFileVerified(checkInfo.downloadUrl, stagedPath, checkInfo.sizeBytes);
      }

      upgradeJob.state = 'verifying';
      upgradeJob.progressPercent = 80;
      upgradeJob.message = '正在执行 SHA-512 完整性校验...';
      const actualSha512 = await computeFileSha512Base64(stagedPath);
      if (!safeEqualBase64Digest(actualSha512, checkInfo.sha512)) {
        try {
          if (fs.existsSync(stagedPath)) fs.unlinkSync(stagedPath);
        } catch {}
        throw new Error('SHA-512 checksum mismatch; deleted corrupted installer');
      }

      upgradeJob.state = 'installing';
      upgradeJob.progressPercent = 88;
      upgradeJob.message = `正在静默安装 Antigravity v${checkInfo.latestVersion}...`;
      await runInstallerProcess(stagedPath);

      upgradeJob.state = 'relaunching';
      upgradeJob.progressPercent = 96;
      upgradeJob.message = '安装完成，正在唤醒新版本桌面端 Antigravity...';
      await launchAntigravity().catch(() => {});

      const afterStatus = await getAntigravityStatus();
      upgradeJob.state = 'done';
      upgradeJob.progressPercent = 100;
      upgradeJob.currentVersion = afterStatus.version || checkInfo.latestVersion;
      upgradeJob.message = `已完成升级至 v${upgradeJob.currentVersion}`;
      upgradeJob.finishedAt = nowFn();
    } catch (err) {
      upgradeJob.state = 'error';
      upgradeJob.error = err instanceof Error ? err.message : String(err);
      upgradeJob.message = `升级失败：${upgradeJob.error}`;
      upgradeJob.finishedAt = nowFn();
    }
  }

  async function startAntigravityUpgrade({ force = false } = {}) {
    if (isUpgradeBusy()) {
      return {
        ok: true,
        started: false,
        alreadyInProgress: true,
        job: getUpgradeJobStatus(),
      };
    }

    upgradeJob.jobId = `upg-${nowFn()}`;
    upgradeJob.state = 'checking';
    upgradeJob.progressPercent = 5;
    upgradeJob.downloadedBytes = 0;
    upgradeJob.totalBytes = 0;
    upgradeJob.error = null;
    upgradeJob.startedAt = nowFn();
    upgradeJob.finishedAt = 0;
    upgradeJob.message = '正在核对官方版本清单...';

    let checkInfo;
    try {
      checkInfo = await checkAntigravityUpdate();
      upgradeJob.currentVersion = checkInfo.currentVersion;
      upgradeJob.targetVersion = checkInfo.latestVersion;
    } catch (err) {
      upgradeJob.state = 'error';
      upgradeJob.error = err instanceof Error ? err.message : String(err);
      upgradeJob.message = `检查更新失败：${upgradeJob.error}`;
      upgradeJob.finishedAt = nowFn();
      throw err;
    }

    if (!checkInfo.updateAvailable && !force) {
      upgradeJob.state = 'done';
      upgradeJob.progressPercent = 100;
      upgradeJob.message = `桌面端 Antigravity 已是最新版本 v${checkInfo.currentVersion}`;
      upgradeJob.finishedAt = nowFn();
      return {
        ok: true,
        started: false,
        upToDate: true,
        job: getUpgradeJobStatus(),
      };
    }

    const runner = executeUpgradeFlow(checkInfo);
    if (deps.awaitUpgradeCompletion) {
      await runner;
    } else {
      runner.catch(() => {});
    }

    return {
      ok: true,
      started: true,
      upToDate: false,
      job: getUpgradeJobStatus(),
    };
  }

  return {
    readGlobalRules,
    writeGlobalRules,
    isRelayConfigured,
    readRelayConfig,
    getAntigravityStatus,
    launchAntigravity,
    checkAntigravityUpdate,
    startAntigravityUpgrade,
    getUpgradeJobStatus,
  };
}
