/**
 * @file Gemineko Hive · 桌面工作区浏览 / Git Diff & PR / 受控交互终端模块（零外部依赖）。
 *
 * 安全红线：
 * 1. 所有路径操作严格锁定在已校验的 `realRoot` 内，阻断 `..` 路径穿越与符号链接逃逸；
 * 2. 所有 Git 与 GH CLI 查询均走 `execFile`（禁 shell 拼接），并严格限制输出体积上限 64 KiB，敏感凭据路径禁止回退明文读取；
 * 3. 受控终端命令强制限定超时上限（默认 15s，最大 20s），非 0 退出码如实回传 stderr 与 exitCode。
 */

import { execFile as execFileCb } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFileCb);

export const MAX_TREE_ENTRIES = 200;
export const MAX_GIT_DIFF_BYTES = 64 * 1024;
export const MAX_TERM_OUTPUT_BYTES = 64 * 1024;
export const MAX_TERM_TIMEOUT_MS = 20_000;
export const DEFAULT_TERM_TIMEOUT_MS = 15_000;

const IGNORED_TREE_DIRS = new Set(['.git', 'node_modules', 'target', 'dist', '.next', '.turbo']);
const BUILTIN_SENSITIVE_SEG_RE = /^(?:\.env(?:\..*)?|\.ssh|\.gnupg|\.aws|id_rsa|id_ed25519|keystore\.properties|signing\.properties)$/i;
const BUILTIN_SENSITIVE_EXT_RE = /\.(?:pem|key|p12|pfx|jks|keystore)$/i;

function defaultIsSensitivePath(targetPath) {
  const norm = String(targetPath || '').replace(/\\/g, '/').toLowerCase();
  const segments = norm.split('/').filter(Boolean);
  return segments.some((seg) => BUILTIN_SENSITIVE_SEG_RE.test(seg) || BUILTIN_SENSITIVE_EXT_RE.test(seg));
}

function clampUtf8Bytes(raw, maxBytes) {
  const s = String(raw || '');
  const buf = Buffer.from(s, 'utf8');
  if (buf.length <= maxBytes) return s;
  return buf.subarray(0, maxBytes).toString('utf8') + '\n... [output truncated at 64 KiB]';
}

function resolveRealRoot(rawRoot) {
  const candidate = String(rawRoot || '').trim() || process.cwd();
  const abs = path.resolve(candidate);
  if (!fs.existsSync(abs)) {
    const err = new Error(`Workspace root not found: ${abs}`);
    err.statusCode = 404;
    throw err;
  }
  const st = fs.statSync(abs);
  if (!st.isDirectory()) {
    const err = new Error(`Workspace root is not a directory: ${abs}`);
    err.statusCode = 400;
    throw err;
  }
  return fs.realpathSync(abs);
}

function resolveInsideRoot(realRoot, rawRel) {
  const relTrimmed = String(rawRel || '')
    .trim()
    .replace(/\\/g, '/')
    .replace(/^\/+/, '');
  if (!relTrimmed || relTrimmed === '.') {
    return { absPath: realRoot, relPath: '' };
  }
  if (relTrimmed.includes('\0')) {
    const err = new Error('Forbidden NUL byte in workspace path');
    err.statusCode = 400;
    throw err;
  }
  const joined = path.resolve(realRoot, relTrimmed);
  const sepPrefix = realRoot.endsWith(path.sep) ? realRoot : realRoot + path.sep;
  if (joined !== realRoot && !joined.startsWith(sepPrefix)) {
    const err = new Error('Forbidden path traversal outside workspace root');
    err.statusCode = 403;
    throw err;
  }
  const checkTarget = fs.existsSync(joined) ? fs.realpathSync(joined) : fs.realpathSync(path.dirname(joined));
  if (checkTarget !== realRoot && !checkTarget.startsWith(sepPrefix)) {
    const err = new Error('Forbidden symlink escape outside workspace root');
    err.statusCode = 403;
    throw err;
  }
  const normalizedRel = path.relative(realRoot, joined).replace(/\\/g, '/');
  return { absPath: joined, relPath: normalizedRel };
}

/**
 * 列出工作区指定子目录条目（目录置顶按名称排序，最多 200 项，自动跳过超大构建/依赖目录）。
 */
export function listWorkspaceTree({ root, subpath = '', isSensitivePath } = {}) {
  const realRoot = resolveRealRoot(root);
  const { absPath, relPath } = resolveInsideRoot(realRoot, subpath);
  const checkSensitive = (p) => defaultIsSensitivePath(p) || (typeof isSensitivePath === 'function' && Boolean(isSensitivePath(p)));
  if (relPath && checkSensitive(absPath)) {
    const err = new Error('Forbidden access to sensitive workspace path');
    err.statusCode = 403;
    throw err;
  }
  if (!fs.existsSync(absPath) || !fs.statSync(absPath).isDirectory()) {
    const err = new Error(`Subpath is not a directory: ${relPath || '.'}`);
    err.statusCode = 404;
    throw err;
  }

  const dirents = fs.readdirSync(absPath, { withFileTypes: true });
  const entries = [];
  for (const d of dirents) {
    if (IGNORED_TREE_DIRS.has(d.name)) continue;
    const childRel = relPath ? `${relPath}/${d.name}` : d.name;
    let isDir = d.isDirectory();
    let sizeBytes = 0;
    try {
      const childAbs = path.join(absPath, d.name);
      if (checkSensitive(childAbs)) continue;
      const st = fs.statSync(childAbs);
      isDir = st.isDirectory();
      if (!isDir) sizeBytes = Number(st.size || 0);
    } catch {
      continue;
    }
    entries.push({
      name: d.name,
      relPath: childRel,
      isDir,
      sizeBytes,
    });
  }

  entries.sort((a, b) => {
    if (a.isDir !== b.isDir) return a.isDir ? -1 : 1;
    return a.name.localeCompare(b.name);
  });

  return {
    ok: true,
    root: realRoot,
    subpath: relPath,
    entries: entries.slice(0, MAX_TREE_ENTRIES),
  };
}

/**
 * 检查工作区 Git 状态、单文件 Diff 以及可选 GitHub PR 列表。
 */
export async function inspectWorkspaceGit({ root, file = '', includePr = false, isSensitivePath } = {}) {
  const realRoot = resolveRealRoot(root);
  const checkSensitive = (p) => defaultIsSensitivePath(p) || (typeof isSensitivePath === 'function' && Boolean(isSensitivePath(p)));

  let branch = 'HEAD';
  const files = [];
  try {
    const { stdout } = await execFileAsync(
      'git',
      ['-C', realRoot, '-c', 'core.quotepath=false', 'status', '--porcelain=v1', '-b'],
      { timeout: 8_000, maxBuffer: 512 * 1024, windowsHide: true },
    );
    const lines = String(stdout || '').split(/\r?\n/).filter((l) => l.length > 0);
    for (const line of lines) {
      if (line.startsWith('## ')) {
        const b = line.slice(3).split('...')[0].trim();
        if (b) branch = b;
        continue;
      }
      if (line.length >= 4) {
        const status = line.slice(0, 2).trim() || 'M';
        let filePath = line.slice(3).trim();
        if (filePath.includes(' -> ')) {
          filePath = filePath.split(' -> ').pop().trim();
        }
        files.push({ path: filePath, status });
      }
    }
  } catch (err) {
    return {
      ok: true,
      branch: '(not a git repo)',
      files: [],
      diffText: '',
      prs: [],
      prHint: `Git 状态读取失败：${err?.message || String(err)}`,
    };
  }

  let diffText = '';
  const cleanFile = String(file || '').trim();
  if (cleanFile) {
    const { absPath, relPath } = resolveInsideRoot(realRoot, cleanFile);
    if (checkSensitive(absPath)) {
      const err = new Error('Forbidden access to sensitive file diff');
      err.statusCode = 403;
      throw err;
    }
    try {
      const { stdout } = await execFileAsync(
        'git',
        ['-C', realRoot, 'diff', '--no-color', '--', relPath],
        { timeout: 8_000, maxBuffer: 1024 * 1024, windowsHide: true },
      );
      diffText = clampUtf8Bytes(stdout, MAX_GIT_DIFF_BYTES);
      if (!diffText.trim()) {
        // 尝试对比暂存区或回退读取未跟踪文本前 200 行
        const { stdout: stagedOut } = await execFileAsync(
          'git',
          ['-C', realRoot, 'diff', '--cached', '--no-color', '--', relPath],
          { timeout: 8_000, maxBuffer: 1024 * 1024, windowsHide: true },
        ).catch(() => ({ stdout: '' }));
        if (stagedOut.trim()) {
          diffText = clampUtf8Bytes(stagedOut, MAX_GIT_DIFF_BYTES);
        } else if (fs.existsSync(absPath) && fs.statSync(absPath).isFile()) {
          const raw = fs.readFileSync(absPath, 'utf8').split(/\r?\n/).slice(0, 200).join('\n');
          diffText = clampUtf8Bytes(`--- /dev/null\n+++ b/${relPath}\n${raw}`, MAX_GIT_DIFF_BYTES);
        }
      }
    } catch (err) {
      diffText = `Diff 读取失败：${err?.message || String(err)}`;
    }
  }

  let prs = [];
  let prHint = '';
  if (includePr) {
    try {
      const { stdout } = await execFileAsync(
        'gh',
        ['pr', 'list', '--limit', '10', '--json', 'number,title,state,headRefName,updatedAt'],
        { cwd: realRoot, timeout: 10_000, maxBuffer: 256 * 1024, windowsHide: true },
      );
      const parsed = JSON.parse(String(stdout || '[]'));
      if (Array.isArray(parsed)) {
        prs = parsed.map((p) => ({
          number: Number(p?.number || 0),
          title: String(p?.title || ''),
          state: String(p?.state || ''),
          headRef: String(p?.headRefName || ''),
          updatedAt: String(p?.updatedAt || ''),
        }));
      }
      if (prs.length === 0) {
        prHint = '当前仓库暂无 Open PR';
      }
    } catch {
      prs = [];
      prHint = '未检测到 gh CLI、未登录或非 GitHub 仓库';
    }
  }

  return {
    ok: true,
    branch,
    files: files.slice(0, MAX_TREE_ENTRIES),
    diffText,
    prs,
    prHint,
  };
}

/**
 * 在指定工作区目录执行单步终端命令（受超时上限与 64 KiB 输出截断保护）。
 */
export async function execTerminalCommand({ cwd = '', command = '', timeoutMs = DEFAULT_TERM_TIMEOUT_MS } = {}) {
  const cmdStr = String(command || '').trim();
  if (!cmdStr) {
    const err = new Error('Terminal command must not be empty');
    err.statusCode = 400;
    throw err;
  }

  const realCwd = resolveRealRoot(cwd);
  const clampedTimeout = Math.max(1_000, Math.min(MAX_TERM_TIMEOUT_MS, Number(timeoutMs) || DEFAULT_TERM_TIMEOUT_MS));
  const startedAt = Date.now();

  const isWin = process.platform === 'win32';
  const bin = isWin ? 'powershell.exe' : '/bin/sh';
  const args = isWin ? ['-NoProfile', '-NonInteractive', '-Command', cmdStr] : ['-c', cmdStr];

  return new Promise((resolve) => {
    execFileCb(
      bin,
      args,
      {
        cwd: realCwd,
        timeout: clampedTimeout,
        maxBuffer: 1024 * 1024,
        windowsHide: true,
      },
      (error, stdout, stderr) => {
        const durationMs = Math.max(0, Date.now() - startedAt);
        let exitCode = 0;
        let stderrText = clampUtf8Bytes(stderr, MAX_TERM_OUTPUT_BYTES);
        if (error) {
          exitCode = typeof error.code === 'number' ? error.code : 1;
          if (!stderrText && error.message) {
            stderrText = clampUtf8Bytes(error.message, MAX_TERM_OUTPUT_BYTES);
          }
        }
        resolve({
          ok: true,
          cwd: realCwd,
          exitCode,
          stdout: clampUtf8Bytes(stdout, MAX_TERM_OUTPUT_BYTES),
          stderr: stderrText,
          durationMs,
        });
      },
    );
  });
}
