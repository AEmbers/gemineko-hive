/**
 * @file Gemineko Hive 插件内一键自动更新引擎（Self-Updater）。
 * 支持从 GitHub Release 官方归档（带国内加速回退）下载最新正式版，
 * 校验完整性与符号链接安全后原子同步至插件安装目录，失败自动回滚，
 * 完整保留用户配置/壁纸/皮肤/成就，并自动同步原生 Swarm 补丁与触发 Sidecar 热重启。
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { BRAND_META } from '../meta/brand.mjs';
import { extractTarGzBufferWithNode } from './asset-pack-manager.mjs';
import { compareSemver } from './github-pulse.mjs';
import { buildGithubMirrorCandidates, proxyFetch, redactProxyError } from './proxy-fetch.mjs';

const execFileAsync = promisify(execFile);

export const SELF_UPDATE_ROOT_FILES = [
  'plugin.json',
  'mcp_config.json',
  'agy-market.json',
  'package.json',
  'LICENSE',
  'README.md',
  'CHANGELOG.md',
];

export const SELF_UPDATE_SYNC_DIRS = [
  'assets',
  'bin',
  'dist',
  'docs',
  'rules',
  'scripts',
  'sidecars',
  'skills',
  'src',
  'themes',
  'widgets',
];

export const MAX_ARCHIVE_BYTES = 200 * 1024 * 1024;
export const DOWNLOAD_TIMEOUT_MS = 120_000;
export const DOWNLOAD_STALL_TIMEOUT_MS = 30_000;
export const TAR_EXTRACT_TIMEOUT_MS = 90_000;
export const ACTIVE_SELF_UPDATE_STATES = Object.freeze([
  'checking',
  'downloading',
  'verifying',
  'applying',
  'restarting',
]);

/**
 * 判断自更新状态是否处于活跃推进中。
 * @param {string} state
 * @returns {boolean}
 */
export function isSelfUpdateActiveState(state) {
  return ACTIVE_SELF_UPDATE_STATES.includes(String(state || ''));
}

/**
 * 校验 Buffer 前 2 字节是否为合法 gzip 魔数（0x1f 0x8b）。
 * @param {Buffer | Uint8Array | null | undefined} buf
 * @returns {boolean}
 */
export function isGzipMagicBuffer(buf) {
  return Boolean(buf && buf.length >= 2 && buf[0] === 0x1f && buf[1] === 0x8b);
}

/**
 * 解析当前平台应使用的系统原生 tar 可执行文件路径。
 * Windows 优先选择 `%SystemRoot%\System32\tar.exe`（内置 bsdtar），
 * 防止 PATH 中靠前的 Git/MSYS GNU tar 将 `C:\...` 盘符误解析为远程主机。
 * @param {{ platform?: string, env?: NodeJS.ProcessEnv, existsFn?: (p: string) => boolean }} [opts]
 * @returns {string}
 */
export function resolveSystemTarExecutable(opts = {}) {
  const platform = opts.platform || process.platform;
  if (platform === 'win32') {
    const env = opts.env || process.env;
    const candidates = [env?.SystemRoot, env?.WINDIR]
      .map((v) => (typeof v === 'string' ? v.trim() : ''))
      .filter((v) => v && path.win32.isAbsolute(v));
    const existsFn = typeof opts.existsFn === 'function' ? opts.existsFn : fs.existsSync;
    for (const sysRoot of candidates) {
      const sysTar = path.win32.join(sysRoot, 'System32', 'tar.exe');
      try {
        if (existsFn(sysTar)) return sysTar;
      } catch {
        /* ignore */
      }
    }
  }
  return 'tar';
}

function sleepSync(ms) {
  const waitMs = Math.max(1, Math.floor(ms));
  try {
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, waitMs);
  } catch {
    const end = Date.now() + waitMs;
    while (Date.now() < end) {
      /* fallback */
    }
  }
}

function copyFileWithRetrySync(src, dst) {
  const retryCodes = new Set(['EBUSY', 'EPERM', 'EACCES', 'UNKNOWN']);
  const delays = [60, 140, 260];
  for (let i = 0; i <= delays.length; i += 1) {
    try {
      fs.copyFileSync(src, dst);
      return;
    } catch (err) {
      if (!retryCodes.has(err?.code) || i === delays.length) {
        throw err;
      }
      sleepSync(delays[i]);
    }
  }
}

function yieldEventLoop() {
  return new Promise((resolve) => setImmediate(resolve));
}

/**
 * 规范化版本号（去除前导 v，限制合法 semver 字符防止路径/URL 注入）。
 * @param {string} raw
 * @returns {string}
 */
export function normalizeReleaseVersion(raw) {
  const clean = String(raw || '').trim().replace(/^v/i, '');
  if (!/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(clean)) return '';
  return clean;
}

/**
 * 构造受信任的 Release 归档候选下载链接（GitHub 官方优先 + 国内只读镜像回退）。
 * 仅允许固定仓库 slug，严禁拼接任意用户输入 URL。
 * @param {string} repoSlug
 * @param {string} version
 * @returns {string[]}
 */
export function buildReleaseArchiveCandidates(repoSlug, version) {
  const ver = normalizeReleaseVersion(version);
  const slug = String(repoSlug || BRAND_META.repoSlug || '').trim();
  if (!ver || !/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(slug)) return [];
  const tag = `v${ver}`;
  const ghArchive = `https://github.com/${slug}/archive/refs/tags/${tag}.tar.gz`;
  return [
    `https://codeload.github.com/${slug}/tar.gz/refs/tags/${tag}`,
    ...buildGithubMirrorCandidates(ghArchive),
  ];
}

/**
 * 递归检查解压目录内是否存在符号链接逃逸，并收集所有受控文件。
 * @param {string} dir
 */
function assertNoSymlinks(dir) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const ent of entries) {
    const full = path.join(dir, ent.name);
    const lst = fs.lstatSync(full);
    if (lst.isSymbolicLink()) {
      throw new Error(`安全拦截：更新包包含不受支持的符号链接 (${ent.name})`);
    }
    if (lst.isDirectory()) {
      assertNoSymlinks(full);
    }
  }
}

/**
 * 定位解压后的顶层插件根目录并校验核心运行文件完整性。
 * @param {string} extractRoot
 * @returns {{ ok: boolean, rootDir?: string, version?: string, error?: string }}
 */
export function verifyExtractedPluginTree(extractRoot) {
  if (!extractRoot || !fs.existsSync(extractRoot)) {
    return { ok: false, error: '解压目录不存在' };
  }
  let candidateRoot = extractRoot;
  if (!fs.existsSync(path.join(extractRoot, 'package.json'))) {
    const subs = fs
      .readdirSync(extractRoot, { withFileTypes: true })
      .filter((d) => d.isDirectory() && !d.name.startsWith('.'));
    if (subs.length === 1) {
      candidateRoot = path.join(extractRoot, subs[0].name);
    }
  }

  try {
    assertNoSymlinks(candidateRoot);
  } catch (err) {
    return { ok: false, error: err?.message || '更新包安全校验失败' };
  }

  const requiredFiles = [
    'package.json',
    'plugin.json',
    'dist/gemineko-hive.js',
    'sidecars/hive_board/main.mjs',
    'src/sidecar/server.mjs',
    'widgets/registry.json',
  ];
  for (const rel of requiredFiles) {
    const full = path.join(candidateRoot, rel);
    if (!fs.existsSync(full) || !fs.statSync(full).isFile()) {
      return { ok: false, error: `更新包不完整，缺少核心文件：${rel}` };
    }
  }

  let pkg;
  try {
    pkg = JSON.parse(fs.readFileSync(path.join(candidateRoot, 'package.json'), 'utf8'));
  } catch {
    return { ok: false, error: '更新包 package.json 解析失败' };
  }
  if (pkg?.name !== 'gemineko-hive') {
    return { ok: false, error: `更新包标识不匹配（期望 gemineko-hive，实际 ${String(pkg?.name || '')}）` };
  }
  const version = normalizeReleaseVersion(pkg?.version);
  if (!version) {
    return { ok: false, error: '更新包版本号格式非法' };
  }
  const bundleSize = fs.statSync(path.join(candidateRoot, 'dist', 'gemineko-hive.js')).size;
  if (bundleSize < 50 * 1024) {
    return { ok: false, error: '更新包前端运行时 dist/gemineko-hive.js 体积异常，已中止安装' };
  }

  return { ok: true, rootDir: candidateRoot, version };
}

function shouldSkipAssetRel(dirName, relPath) {
  if (dirName !== 'assets') return false;
  const norm = relPath.replace(/\\/g, '/');
  return /^(?:triviews\/|sprites\/heroic\/gif\/)/i.test(norm);
}

function collectFilesRecursive(baseDir, dirName, currentDir = baseDir, out = []) {
  const entries = fs.readdirSync(currentDir, { withFileTypes: true });
  for (const ent of entries) {
    const full = path.join(currentDir, ent.name);
    const rel = path.relative(baseDir, full);
    if (ent.isDirectory()) {
      collectFilesRecursive(baseDir, dirName, full, out);
    } else if (ent.isFile()) {
      if (shouldSkipAssetRel(dirName, rel)) continue;
      out.push(rel);
    }
  }
  return out;
}

/**
 * 将校验通过的源目录原子同步到目标插件目录，并在中途异常时自动从备份完整回滚。
 * 严禁删除用户自定义文件（如 local.config.json / .env / sidecar_data）。
 * @param {string} sourceRoot
 * @param {string} targetRoot
 * @param {string} backupDir
 * @returns {{ updatedFiles: number, removedFiles: number }}
 */
export function syncPluginFilesWithRollback(sourceRoot, targetRoot, backupDir) {
  fs.mkdirSync(targetRoot, { recursive: true });
  fs.mkdirSync(backupDir, { recursive: true });

  const backedUp = new Map();
  const createdNew = [];

  const ensureBackup = (relPath) => {
    if (backedUp.has(relPath)) return;
    const dst = path.join(targetRoot, relPath);
    if (fs.existsSync(dst)) {
      const bak = path.join(backupDir, relPath);
      fs.mkdirSync(path.dirname(bak), { recursive: true });
      copyFileWithRetrySync(dst, bak);
      backedUp.set(relPath, bak);
    } else {
      createdNew.push(relPath);
    }
  };

  let updatedFiles = 0;
  let removedFiles = 0;

  try {
    // 1. 同步根目录白名单文件
    for (const file of SELF_UPDATE_ROOT_FILES) {
      const src = path.join(sourceRoot, file);
      if (!fs.existsSync(src)) continue;
      ensureBackup(file);
      copyFileWithRetrySync(src, path.join(targetRoot, file));
      updatedFiles += 1;
    }

    // 2. 同步白名单子目录，同时清理这些受控目录中已废弃的旧文件
    for (const dirName of SELF_UPDATE_SYNC_DIRS) {
      const srcSub = path.join(sourceRoot, dirName);
      if (!fs.existsSync(srcSub)) continue;
      const dstSub = path.join(targetRoot, dirName);
      fs.mkdirSync(dstSub, { recursive: true });

      const srcRels = collectFilesRecursive(srcSub, dirName);
      const expectedSet = new Set(srcRels.map((r) => r.replace(/\\/g, '/').toLowerCase()));

      for (const rel of srcRels) {
        const fullRel = path.join(dirName, rel);
        ensureBackup(fullRel);
        const dstFile = path.join(dstSub, rel);
        fs.mkdirSync(path.dirname(dstFile), { recursive: true });
        copyFileWithRetrySync(path.join(srcSub, rel), dstFile);
        updatedFiles += 1;
      }

      // 清理白名单目录中已移除的陈旧文件（保留 local.config.json / .env）
      const existingDstRels = collectFilesRecursive(dstSub, dirName);
      for (const rel of existingDstRels) {
        const normLow = rel.replace(/\\/g, '/').toLowerCase();
        if (normLow.endsWith('local.config.json') || normLow.endsWith('.env')) continue;
        if (!expectedSet.has(normLow)) {
          const fullRel = path.join(dirName, rel);
          ensureBackup(fullRel);
          try {
            fs.rmSync(path.join(dstSub, rel), { force: true });
            removedFiles += 1;
          } catch {
            /* 忽略被占用的非关键旧文件 */
          }
        }
      }
    }

    return { updatedFiles, removedFiles };
  } catch (err) {
    // 发生任意写入错误，立即按备份全量回滚
    for (const rel of createdNew) {
      try {
        fs.rmSync(path.join(targetRoot, rel), { force: true });
      } catch {
        /* ignore */
      }
    }
    for (const [rel, bak] of backedUp.entries()) {
      try {
        const dst = path.join(targetRoot, rel);
        fs.mkdirSync(path.dirname(dst), { recursive: true });
        fs.copyFileSync(bak, dst);
      } catch {
        /* ignore */
      }
    }
    throw err;
  }
}

/**
 * 创建 Sidecar 自更新服务实例。
 * @param {{
 *   repoRoot: string,
 *   currentVersion: string,
 *   githubPulse: { getStatus: Function },
 *   onProgress?: (status: any) => void,
 *   onAfterFilesUpdated?: (info: { fromVersion: string, toVersion: string }) => Promise<any> | any,
 *   scheduleRestart?: (reason: string) => any,
 *   fetchFn?: Function,
 *   extractFn?: (archivePath: string, extractDir: string) => Promise<void>,
 *   allowGitRepo?: boolean,
 * }} options
 */
export function createSelfUpdaterService(options) {
  const repoRoot = path.resolve(options.repoRoot);
  const currentVersion = normalizeReleaseVersion(options.currentVersion) || String(options.currentVersion || '1.0.0');
  const fetchFn = options.fetchFn || proxyFetch;
  const downloadTimeoutMs = Number(options.downloadTimeoutMs) > 0 ? Number(options.downloadTimeoutMs) : DOWNLOAD_TIMEOUT_MS;
  const downloadStallTimeoutMs = Number(options.downloadStallTimeoutMs) > 0
    ? Number(options.downloadStallTimeoutMs)
    : DOWNLOAD_STALL_TIMEOUT_MS;
  const tarTimeoutMs = Number(options.tarTimeoutMs) > 0 ? Number(options.tarTimeoutMs) : TAR_EXTRACT_TIMEOUT_MS;
  const isGitRepo = fs.existsSync(path.join(repoRoot, '.git'));

  let inFlightPromise = null;
  let status = {
    state: 'idle', // idle | checking | downloading | verifying | applying | restarting | done | error
    progress: 0,
    message: '',
    currentVersion,
    targetVersion: '',
    isGitRepo,
    canSelfUpdate: !isGitRepo || Boolean(options.allowGitRepo),
    sourceUrl: '',
    lastCheckedAt: 0,
    lastUpdatedAt: 0,
    lastStateAt: 0,
    lastError: '',
    updatedFiles: 0,
    restarting: false,
    asarUpdateHint: '',
  };

  function emit(patch) {
    status = { ...status, lastStateAt: Date.now(), ...patch };
    try {
      options.onProgress?.({ ...status });
    } catch {
      /* ignore */
    }
    return status;
  }

  async function readResponseBufferWithStallWatchdog(res, ctrl, baseProgress, lineLabel) {
    const contentLength = Number(res.headers?.get?.('content-length') || 0);
    if (!res.body || typeof res.body.getReader !== 'function') {
      const ab = await res.arrayBuffer();
      const buf = Buffer.from(ab);
      if (buf.length > MAX_ARCHIVE_BYTES) {
        throw new Error(`超出 ${Math.round(MAX_ARCHIVE_BYTES / 1024 / 1024)}MB 安全上限`);
      }
      return buf;
    }

    const reader = res.body.getReader();
    const chunks = [];
    let totalBytes = 0;
    let lastEmitAt = 0;
    let stalled = false;
    let stallTimer = null;
    const armStall = () => {
      if (stallTimer) clearTimeout(stallTimer);
      stallTimer = setTimeout(() => {
        stalled = true;
        try { ctrl.abort(); } catch {}
        try { void reader.cancel().catch(() => {}); } catch {}
      }, downloadStallTimeoutMs);
    };

    try {
      armStall();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        armStall();
        const chunk = Buffer.from(value);
        totalBytes += chunk.length;
        if (totalBytes > MAX_ARCHIVE_BYTES) {
          try { void reader.cancel().catch(() => {}); } catch {}
          throw new Error(`超出 ${Math.round(MAX_ARCHIVE_BYTES / 1024 / 1024)}MB 安全上限`);
        }
        chunks.push(chunk);
        const now = Date.now();
        if (now - lastEmitAt >= 450) {
          lastEmitAt = now;
          const dlMb = (totalBytes / (1024 * 1024)).toFixed(1);
          const pct = contentLength > 0
            ? Math.min(58, Math.max(baseProgress, Math.round(baseProgress + (totalBytes / contentLength) * 35)))
            : Math.min(56, baseProgress + Math.round(totalBytes / (5 * 1024 * 1024)));
          const sizeLabel = contentLength > 0
            ? `${dlMb} / ${(contentLength / (1024 * 1024)).toFixed(1)} MB`
            : `${dlMb} MB`;
          emit({
            state: 'downloading',
            progress: pct,
            message: `${lineLabel}（${sizeLabel}）`,
          });
        }
      }
      if (stalled) {
        throw Object.assign(new Error('下载流长时间无响应（已自动切换备用线路）'), { name: 'StallError' });
      }
      return Buffer.concat(chunks, totalBytes);
    } catch (err) {
      if (stalled) {
        throw Object.assign(new Error('下载流长时间无响应（已自动切换备用线路）'), { name: 'StallError' });
      }
      throw err;
    } finally {
      if (stallTimer) clearTimeout(stallTimer);
    }
  }

  async function downloadArchiveWithFallback(candidates, destPath) {
    if (!fetchFn) {
      throw new Error('当前 Node 运行时不支持 fetch，无法下载更新包');
    }
    const errors = [];
    for (let i = 0; i < candidates.length; i += 1) {
      const url = candidates[i];
      const baseProgress = 15 + i * 5;
      const lineLabel = i === 0
        ? '正在从 GitHub 下载最新版更新包...'
        : `正在切换备用线路下载（${i + 1}/${candidates.length}）...`;
      emit({
        state: 'downloading',
        progress: baseProgress,
        message: lineLabel,
        sourceUrl: url,
      });
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), downloadTimeoutMs);
      try {
        const res = await fetchFn(url, {
          signal: ctrl.signal,
          redirect: 'follow',
          headers: { 'User-Agent': `gemineko-hive/${currentVersion}` },
        });
        if (!res || !res.ok) {
          try { await res?.body?.cancel?.(); } catch {}
          errors.push(`${url} -> HTTP ${res?.status || 'ERR'}`);
          continue;
        }
        const ctype = String(res.headers?.get?.('content-type') || '').toLowerCase();
        if (ctype.includes('text/html')) {
          try { await res.body?.cancel?.(); } catch {}
          errors.push(`${url} -> 镜像返回 HTML 页面而非归档包`);
          continue;
        }
        const buf = await readResponseBufferWithStallWatchdog(res, ctrl, baseProgress, lineLabel);
        if (buf.length < 1024) {
          errors.push(`${url} -> 响应过小 (${buf.length}B)`);
          continue;
        }
        fs.writeFileSync(destPath, buf);
        return { url, bytes: buf.length };
      } catch (err) {
        const label = err?.name === 'StallError'
          ? err.message
          : (err?.name === 'AbortError' ? '下载超时' : redactProxyError(err));
        errors.push(`${url} -> ${label}`);
      } finally {
        clearTimeout(timer);
      }
    }
    throw new Error(`全部下载线路均失败，请检查网络或代理设置（${redactProxyError(errors[0] || '网络不可达')}）`);
  }

  function readFileHeadBytes(filePath, byteCount = 2) {
    const fd = fs.openSync(filePath, 'r');
    try {
      const buf = Buffer.alloc(byteCount);
      const n = fs.readSync(fd, buf, 0, byteCount, 0);
      return buf.subarray(0, n);
    } finally {
      fs.closeSync(fd);
    }
  }

  async function defaultExtractTarGz(archivePath, extractDir) {
    const head = readFileHeadBytes(archivePath, 2);
    if (!isGzipMagicBuffer(head)) {
      throw new Error('更新包格式校验失败（下载内容非有效 .tar.gz 压缩包）');
    }
    fs.mkdirSync(extractDir, { recursive: true });
    const tarExe = resolveSystemTarExecutable();
    const runTar = typeof options.execTarFn === 'function'
      ? options.execTarFn
      : () => execFileAsync(tarExe, ['-xzf', archivePath, '-C', extractDir], {
          windowsHide: true,
          timeout: tarTimeoutMs,
          maxBuffer: 4 * 1024 * 1024,
        });
    try {
      await runTar(archivePath, extractDir, tarExe);
    } catch {
      // 若系统 tar 失败（如 PATH 命中 GNU tar 误把 C: 当远程主机或杀软拦截超时），安全清空目录后回退纯 Node 解压
      try { fs.rmSync(extractDir, { recursive: true, force: true }); } catch {}
      fs.mkdirSync(extractDir, { recursive: true });
      const gzBuf = fs.readFileSync(archivePath);
      const count = extractTarGzBufferWithNode(gzBuf, extractDir, {
        ...(Number(options.maxGunzipBytes) > 0 ? { maxOutputLength: Number(options.maxGunzipBytes) } : {}),
        ...(Number(options.maxTarEntries) > 0 ? { maxEntries: Number(options.maxTarEntries) } : {}),
      });
      if (count <= 0) {
        throw new Error('内置纯 Node 解压更新包失败（未释放出有效文件）');
      }
    }
  }

  async function executeUpdate({ force = false, targetVersion = '', trigger = 'manual' } = {}) {
    if (isGitRepo && !options.allowGitRepo) {
      const msg = '当前处于 Git 开发源码仓库目录，为防止覆盖未提交代码已拦截自动覆盖；请使用 git pull && npm run build && scripts/install-local.ps1 更新。';
      emit({ state: 'error', progress: 0, message: msg, lastError: msg });
      return { ok: false, blockedByGitRepo: true, error: msg, status: { ...status } };
    }

    const workDir = path.join(os.tmpdir(), `gemineko-self-update-${process.pid}-${Date.now()}`);
    const archivePath = path.join(workDir, 'release.tar.gz');
    const extractDir = path.join(workDir, 'extracted');
    const backupDir = path.join(workDir, 'backup');

    try {
      emit({
        state: 'checking',
        progress: 5,
        message: '正在检查 GitHub 最新正式版本...',
        lastError: '',
        asarUpdateHint: '',
        restarting: false,
      });

      const gh = await options.githubPulse.getStatus({ forceRefresh: true });
      const resolvedTarget = normalizeReleaseVersion(targetVersion || gh?.latestVersion);
      emit({ lastCheckedAt: Date.now(), targetVersion: resolvedTarget || currentVersion });

      if (!resolvedTarget) {
        throw new Error('未能获取到有效的最新版本号，请稍后重试');
      }

      if (!force && compareSemver(resolvedTarget, currentVersion) <= 0) {
        emit({
          state: 'done',
          progress: 100,
          message: `当前已是最新版本 v${currentVersion}`,
          targetVersion: resolvedTarget,
        });
        return {
          ok: true,
          alreadyLatest: true,
          currentVersion,
          targetVersion: resolvedTarget,
          status: { ...status },
        };
      }

      const candidates = buildReleaseArchiveCandidates(BRAND_META.repoSlug, resolvedTarget);
      if (candidates.length === 0) {
        throw new Error(`无法为版本 v${resolvedTarget} 构造合法下载地址`);
      }

      fs.mkdirSync(workDir, { recursive: true });
      await downloadArchiveWithFallback(candidates, archivePath);

      emit({
        state: 'verifying',
        progress: 60,
        message: `正在解压 v${resolvedTarget} 更新包...`,
      });
      await yieldEventLoop();

      const extractFn = typeof options.extractFn === 'function' ? options.extractFn : defaultExtractTarGz;
      await extractFn(archivePath, extractDir);

      emit({
        state: 'verifying',
        progress: 72,
        message: `正在校验 v${resolvedTarget} 文件完整性与安全边界...`,
      });
      await yieldEventLoop();

      const verified = verifyExtractedPluginTree(extractDir);
      if (!verified.ok || !verified.rootDir) {
        throw new Error(verified.error || '更新包完整性校验失败');
      }

      if (!force && compareSemver(verified.version, currentVersion) <= 0) {
        emit({
          state: 'done',
          progress: 100,
          message: `下载包版本 v${verified.version} 不高于当前版本 v${currentVersion}，无需覆盖`,
        });
        return {
          ok: true,
          alreadyLatest: true,
          currentVersion,
          targetVersion: verified.version,
          status: { ...status },
        };
      }

      emit({
        state: 'applying',
        progress: 82,
        message: `正在原子安装 v${verified.version}（保留全部用户配置与壁纸）...`,
      });
      await yieldEventLoop();

      const syncRes = syncPluginFilesWithRollback(verified.rootDir, repoRoot, backupDir);

      let postInfo = {};
      if (typeof options.onAfterFilesUpdated === 'function') {
        try {
          postInfo = (await options.onAfterFilesUpdated({
            fromVersion: currentVersion,
            toVersion: verified.version,
            trigger,
          })) || {};
        } catch {
          /* 非致命善后失败不阻断更新成功态 */
        }
      }

      let restarting = false;
      if (typeof options.scheduleRestart === 'function') {
        const rst = options.scheduleRestart(`self-update-v${verified.version}`);
        restarting = Boolean(rst?.scheduled || rst?.alreadyScheduled);
      }

      const asarHint = String(postInfo?.asarUpdateHint || '');
      emit({
        state: restarting ? 'restarting' : 'done',
        progress: 100,
        targetVersion: verified.version,
        updatedFiles: syncRes.updatedFiles,
        lastUpdatedAt: Date.now(),
        restarting,
        asarUpdateHint: asarHint,
        message: restarting
          ? `🎉 已更新至 v${verified.version}，正在自动热重启后台并刷新主窗口（约 2 秒）...`
          : `🎉 已更新至 v${verified.version}！请重新开关插件或重启 Antigravity 生效。`,
      });
      await yieldEventLoop();

      return {
        ok: true,
        updated: true,
        fromVersion: currentVersion,
        toVersion: verified.version,
        updatedFiles: syncRes.updatedFiles,
        removedFiles: syncRes.removedFiles,
        restarting,
        asarUpdateHint: asarHint,
        status: { ...status },
      };
    } catch (err) {
      const msg = err?.message || String(err);
      emit({
        state: 'error',
        progress: 0,
        message: `更新失败：${msg}`,
        lastError: msg,
        restarting: false,
      });
      return { ok: false, error: msg, status: { ...status } };
    } finally {
      try {
        fs.rmSync(workDir, { recursive: true, force: true });
      } catch {
        /* ignore */
      }
    }
  }

  return {
    getStatus() {
      return { ...status };
    },
    runUpdate(params = {}) {
      if (inFlightPromise) return inFlightPromise;
      inFlightPromise = executeUpdate(params).finally(() => {
        inFlightPromise = null;
      });
      return inFlightPromise;
    },
  };
}
