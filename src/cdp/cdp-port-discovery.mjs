/**
 * @file 跨平台（Windows / macOS / Linux）Antigravity 动态 CDP 调试端口发现与纯解析器。
 *
 * 解决 Linux / macOS 下未显式写入标准 DevToolsActivePort、使用自定义 --user-data-dir、
 * 或以动态端口（如 --remote-debugging-port=0 / 非 19222 端口）启动时无法自动发现 CDP 端口的问题。
 */

import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

export const DEFAULT_CDP_DEBUG_PORT = 19222;

/**
 * 校验端口号是否为合法 TCP 用户端口（1..65535）。
 * @param {unknown} value
 * @returns {number|null}
 */
export function parseValidTcpPort(value) {
  if (value === null || value === undefined || value === '' || typeof value === 'boolean') return null;
  const str = String(value).trim();
  if (!/^\d{1,5}$/.test(str)) return null;
  const num = Number(str);
  return Number.isInteger(num) && num >= 1 && num <= 65535 ? num : null;
}

/**
 * 将命令行字符串（或 NUL 分隔的 /proc/<pid>/cmdline）拆分为参数数组，保留引号内空格。
 * @param {string} rawCmdline
 * @returns {string[]}
 */
export function tokenizeCmdline(rawCmdline) {
  const str = String(rawCmdline || '');
  if (!str) return [];
  if (str.includes('\0')) {
    return str
      .split('\0')
      .map((s) => s.trim())
      .filter(Boolean);
  }
  const tokens = [];
  let current = '';
  let quote = '';
  for (let i = 0; i < str.length; i += 1) {
    const ch = str[i];
    if (quote) {
      if (ch === quote) {
        quote = '';
      } else if (ch === '\\' && quote === '"' && i + 1 < str.length) {
        current += str[i + 1];
        i += 1;
      } else {
        current += ch;
      }
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      continue;
    }
    if (/\s/.test(ch)) {
      if (current) {
        tokens.push(current);
        current = '';
      }
      continue;
    }
    current += ch;
  }
  if (current) tokens.push(current);
  return tokens;
}

/**
 * 判断进程命令行是否属于 Antigravity 桌面宿主进程（排除 sidecar / 查询命令本身）。
 * @param {string} rawCmdline
 * @returns {boolean}
 */
export function isAntigravityProcessCmdline(rawCmdline) {
  const normalized = String(rawCmdline || '').replace(/\0/g, ' ').trim();
  if (!normalized) return false;
  const lower = normalized.toLowerCase();
  if (/(?:gemineko-hive|hive_board\/main\.mjs|hive_board\\main\.mjs|\bps\s+-|\bss\s+-|\blsof\s+-|\bgrep\b|\brg\b)/.test(lower)) {
    return false;
  }
  if (/--type=(?:renderer|gpu-process|utility|zygote|crashpad-handler|broker)\b/i.test(lower)) {
    // 子进程只记录不排除，但优先主进程；若命令行自带 --remote-debugging-port 也可识别
    return /antigravity/i.test(lower);
  }
  return /(?:^|[\\/\s"'])antigravity(?:\.app|\.exe|\b)/i.test(lower) ||
    (lower.includes('electron') && lower.includes('antigravity'));
}

/**
 * 判断进程命令行是否为 Electron 渲染/GPU 等子进程。
 * @param {string} rawCmdline
 * @returns {boolean}
 */
export function isElectronHelperProcess(rawCmdline) {
  const normalized = String(rawCmdline || '').replace(/\0/g, ' ');
  return /--type=(?:renderer|gpu-process|utility|zygote|crashpad-handler|broker|ppapi)\b/i.test(normalized);
}

/**
 * 从命令行中提取 `--remote-debugging-port=<port>` 或 `--remote-debugging-port <port>`。
 * 当端口为 `0`（随机端口）或非法值时返回 `null`。
 * @param {string} rawCmdline
 * @returns {number|null}
 */
export function extractDebuggingPortFromCmdline(rawCmdline) {
  const tokens = tokenizeCmdline(rawCmdline);
  for (let i = 0; i < tokens.length; i += 1) {
    const tok = tokens[i];
    if (tok.startsWith('--remote-debugging-port=')) {
      const val = tok.slice('--remote-debugging-port='.length);
      const port = parseValidTcpPort(val);
      if (port !== null) return port;
    } else if (tok === '--remote-debugging-port' && i + 1 < tokens.length) {
      const port = parseValidTcpPort(tokens[i + 1]);
      if (port !== null) return port;
    }
  }
  return null;
}

/**
 * 从命令行中提取 `--user-data-dir=<dir>` 或 `--user-data-dir <dir>`。
 * @param {string} rawCmdline
 * @returns {string}
 */
export function extractUserDataDirFromCmdline(rawCmdline) {
  const tokens = tokenizeCmdline(rawCmdline);
  for (let i = 0; i < tokens.length; i += 1) {
    const tok = tokens[i];
    if (tok.startsWith('--user-data-dir=')) {
      return tok.slice('--user-data-dir='.length).trim();
    }
    if (tok === '--user-data-dir' && i + 1 < tokens.length) {
      return String(tokens[i + 1] || '').trim();
    }
  }
  return '';
}

/**
 * 解析 Linux / macOS `ps` 输出（`ps -eo pid=,args=` 或 `ps -ax -o pid=,command=`）。
 * @param {string} psOutput
 * @returns {Array<{ pid: number, cmdline: string, isAntigravity: boolean, isHelper: boolean, debugPort: number|null, userDataDir: string }>}
 */
export function parsePsProcessListOutput(psOutput) {
  const lines = String(psOutput || '').split(/\r?\n/);
  const out = [];
  for (const line of lines) {
    const m = line.match(/^\s*(\d+)\s+(.+)$/);
    if (!m) continue;
    const pid = Number(m[1]);
    if (!Number.isInteger(pid) || pid <= 0) continue;
    const cmdline = m[2].trim();
    const isAntigravity = isAntigravityProcessCmdline(cmdline);
    if (!isAntigravity) continue;
    out.push({
      pid,
      cmdline,
      isAntigravity,
      isHelper: isElectronHelperProcess(cmdline),
      debugPort: extractDebuggingPortFromCmdline(cmdline),
      userDataDir: extractUserDataDirFromCmdline(cmdline),
    });
  }
  return out;
}

function parseHostPortEndpoint(rawEndpoint) {
  const ep = String(rawEndpoint || '').trim();
  if (!ep) return null;
  let host = '';
  let portStr = '';
  if (ep.startsWith('[')) {
    const endIdx = ep.indexOf(']:');
    if (endIdx < 0) return null;
    host = ep.slice(1, endIdx);
    portStr = ep.slice(endIdx + 2);
  } else {
    const colonIdx = ep.lastIndexOf(':');
    if (colonIdx < 0) return null;
    host = ep.slice(0, colonIdx);
    portStr = ep.slice(colonIdx + 1);
  }
  const cleanHost = host.replace(/%.*$/, '').toLowerCase();
  const isLoopback = cleanHost === '127.0.0.1' || cleanHost === '::1' || cleanHost === 'localhost';
  const isWildcard = cleanHost === '0.0.0.0' || cleanHost === '*' || cleanHost === '::' || cleanHost === '';
  if (!isLoopback && !isWildcard) return null;
  const port = parseValidTcpPort(portStr);
  if (port === null) return null;
  return { port, priority: isLoopback ? 0 : 1 };
}

/**
 * 解析 Linux `ss -lntp` / `ss -H -lntp` 输出中属于目标 Antigravity PID 的回环监听端口。
 * @param {string} ssOutput
 * @param {Set<number>|number[]} [targetPids]
 * @returns {number[]}
 */
export function parseListeningPortsFromSs(ssOutput, targetPids = []) {
  const pidSet = targetPids instanceof Set ? targetPids : new Set((Array.isArray(targetPids) ? targetPids : []).map(Number));
  const hasTargetPids = pidSet.size > 0;
  const lines = String(ssOutput || '').split(/\r?\n/);
  const hits = [];

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || /^State\s+/i.test(line) || /^Netid\s+/i.test(line)) continue;
    if (!/(?:^|\s)LISTEN(?:\s|$)/.test(line)) continue;

    // 校验 PID 或进程名
    const pidMatches = [...line.matchAll(/pid=(\d+)/g)].map((m) => Number(m[1]));
    const procNameMatches = [...line.matchAll(/\("([^"]+)",pid=\d+/g)].map((m) => m[1].toLowerCase());
    if (hasTargetPids) {
      if (!pidMatches.some((p) => pidSet.has(p))) continue;
    } else if (!procNameMatches.some((n) => n.includes('antigravity'))) {
      continue;
    }

    const tokens = line.split(/\s+/);
    for (const tok of tokens) {
      const parsed = parseHostPortEndpoint(tok);
      if (parsed) {
        hits.push(parsed);
        break;
      }
    }
  }

  hits.sort((a, b) => a.priority - b.priority);
  const seen = new Set();
  const ports = [];
  for (const h of hits) {
    if (seen.has(h.port)) continue;
    seen.add(h.port);
    ports.push(h.port);
  }
  return ports;
}

/**
 * 解析 Linux/macOS `lsof` 输出（支持 `-F pcn` 机器格式与标准表格格式）中属于目标 PID 的监听端口。
 * @param {string} lsofOutput
 * @param {Set<number>|number[]} [targetPids]
 * @returns {number[]}
 */
export function parseListeningPortsFromLsof(lsofOutput, targetPids = []) {
  const pidSet = targetPids instanceof Set ? targetPids : new Set((Array.isArray(targetPids) ? targetPids : []).map(Number));
  const hasTargetPids = pidSet.size > 0;
  const text = String(lsofOutput || '');
  const lines = text.split(/\r?\n/);
  const hits = [];

  const isFieldMode = lines.some((l) => /^p\d+$/.test(l.trim()));
  if (isFieldMode) {
    let curPid = 0;
    let curCmd = '';
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) continue;
      const tag = line[0];
      const val = line.slice(1);
      if (tag === 'p') {
        curPid = Number(val) || 0;
        curCmd = '';
      } else if (tag === 'c') {
        curCmd = val.toLowerCase();
      } else if (tag === 'n') {
        const pidOk = hasTargetPids ? pidSet.has(curPid) : curCmd.includes('antigravity');
        if (!pidOk) continue;
        const parsed = parseHostPortEndpoint(val);
        if (parsed) hits.push(parsed);
      }
    }
  } else {
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line || /^COMMAND\s+PID\s+/i.test(line)) continue;
      if (!/\(LISTEN\)\s*$/i.test(line)) continue;
      const parts = line.split(/\s+/);
      if (parts.length < 9) continue;
      const cmd = parts[0].toLowerCase();
      const pid = Number(parts[1]);
      if (hasTargetPids ? !pidSet.has(pid) : !cmd.includes('antigravity')) continue;
      // 表格最后一列为 "(LISTEN)"，倒数第二列为 "127.0.0.1:43911"
      const endpointTok = parts[parts.length - 2];
      const parsed = parseHostPortEndpoint(endpointTok);
      if (parsed) hits.push(parsed);
    }
  }

  hits.sort((a, b) => a.priority - b.priority);
  const seen = new Set();
  const ports = [];
  for (const h of hits) {
    if (seen.has(h.port)) continue;
    seen.add(h.port);
    ports.push(h.port);
  }
  return ports;
}

/**
 * 扫描 Linux `/proc/<pid>/cmdline` 提取 Antigravity 进程及其命令行 CDP 参数。
 * @param {{ procDir?: string, readdirFn?: Function, readFileFn?: Function }} [opts]
 */
export function readLinuxProcProcesses({
  procDir = '/proc',
  readdirFn = readdirSync,
  readFileFn = readFileSync,
} = {}) {
  const out = [];
  let entries;
  try {
    entries = readdirFn(procDir);
  } catch {
    return out;
  }
  for (const name of entries) {
    if (!/^\d+$/.test(String(name))) continue;
    const pid = Number(name);
    if (!Number.isInteger(pid) || pid <= 0) continue;
    try {
      const raw = readFileFn(join(procDir, String(name), 'cmdline'), 'utf8');
      if (!raw) continue;
      const isAntigravity = isAntigravityProcessCmdline(raw);
      if (!isAntigravity) continue;
      out.push({
        pid,
        cmdline: raw.replace(/\0/g, ' ').trim(),
        isAntigravity: true,
        isHelper: isElectronHelperProcess(raw),
        debugPort: extractDebuggingPortFromCmdline(raw),
        userDataDir: extractUserDataDirFromCmdline(raw),
      });
    } catch {
      // 忽略已退出或无权限读取的进程
    }
  }
  return out;
}

/**
 * 按 Electron app.getPath('userData') 规则跨平台搜寻 Antigravity DevToolsActivePort 端口文件。
 * 兼容 Windows（APPDATA / LOCALAPPDATA）、macOS（~/Library/Application Support）与 Linux（$XDG_CONFIG_HOME / ~/.config / Snap），
 * 并支持附加从运行进程 `--user-data-dir` 提取的自定义目录。
 * @param {{ platform?: string, env?: NodeJS.ProcessEnv, homeDir?: string, extraUserDataDirs?: string[], existsSyncFn?: Function, readFileSyncFn?: Function }} [opts]
 * @returns {{ port: number, path: string }|null}
 */
export function readDevToolsActivePort(opts = {}) {
  const platform = opts.platform || process.platform;
  const env = opts.env || process.env;
  const home = opts.homeDir || env.HOME || env.USERPROFILE || homedir();
  const existsFn = typeof opts.existsSyncFn === 'function' ? opts.existsSyncFn : existsSync;
  const readFn = typeof opts.readFileSyncFn === 'function' ? opts.readFileSyncFn : readFileSync;
  const rawCandidates = [];

  if (Array.isArray(opts.extraUserDataDirs)) {
    for (const dir of opts.extraUserDataDirs) {
      if (typeof dir === 'string' && dir.trim()) {
        rawCandidates.push(join(dir.trim(), 'DevToolsActivePort'));
      }
    }
  }

  if (platform === 'win32') {
    if (env.APPDATA) rawCandidates.push(join(env.APPDATA, 'Antigravity', 'DevToolsActivePort'));
    if (env.LOCALAPPDATA) rawCandidates.push(join(env.LOCALAPPDATA, 'Antigravity', 'DevToolsActivePort'));
  } else if (platform === 'darwin') {
    if (home) {
      rawCandidates.push(join(home, 'Library', 'Application Support', 'Antigravity', 'DevToolsActivePort'));
      rawCandidates.push(join(home, 'Library', 'Application Support', 'antigravity', 'DevToolsActivePort'));
    }
  } else {
    if (env.XDG_CONFIG_HOME) {
      rawCandidates.push(join(env.XDG_CONFIG_HOME, 'Antigravity', 'DevToolsActivePort'));
      rawCandidates.push(join(env.XDG_CONFIG_HOME, 'antigravity', 'DevToolsActivePort'));
    }
    if (home) {
      rawCandidates.push(join(home, '.config', 'Antigravity', 'DevToolsActivePort'));
      rawCandidates.push(join(home, '.config', 'antigravity', 'DevToolsActivePort'));
      rawCandidates.push(join(home, 'snap', 'antigravity', 'current', '.config', 'Antigravity', 'DevToolsActivePort'));
      rawCandidates.push(join(home, '.var', 'app', 'com.google.antigravity', 'config', 'Antigravity', 'DevToolsActivePort'));
    }
  }

  // 兜底保留显式传入的 Windows 环境变量（兼容模拟/容器测试）
  if (platform !== 'win32') {
    if (env.APPDATA) rawCandidates.push(join(env.APPDATA, 'Antigravity', 'DevToolsActivePort'));
    if (env.LOCALAPPDATA) rawCandidates.push(join(env.LOCALAPPDATA, 'Antigravity', 'DevToolsActivePort'));
  }

  const candidates = [...new Set(rawCandidates)];
  for (const file of candidates) {
    if (!existsFn(file)) continue;
    try {
      const raw = readFn(file, 'utf-8').trim().split(/\r?\n/);
      const port = parseValidTcpPort(raw[0]);
      if (port !== null) {
        return { port, path: String(raw[1] || '').trim() };
      }
    } catch {
      continue;
    }
  }
  return null;
}

function defaultExecCommand(cmd, args) {
  try {
    return execFileSync(cmd, args, {
      encoding: 'utf8',
      timeout: 1200,
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'ignore'],
    });
  } catch {
    return '';
  }
}

/**
 * 跨平台发现所有潜在 Antigravity CDP 调试端口候选（按可信优先级去重排序）：
 * 1. 标准或自定义 `--user-data-dir` 下的 `DevToolsActivePort` 文件；
 * 2. 运行中 Antigravity 进程的 `--remote-debugging-port=<port>`（Linux `/proc` & `ps` / macOS `ps`）；
 * 3. Linux (`ss` / `lsof`) 与 macOS (`lsof`) 中 Antigravity 进程实际监听的回环 TCP 端口；
 * 4. 兜底调试端口（默认 `19222`）。
 *
 * @param {{
 *   platform?: string,
 *   env?: NodeJS.ProcessEnv,
 *   homeDir?: string,
 *   fallbackPort?: number,
 *   procDir?: string,
 *   readdirFn?: Function,
 *   readFileFn?: Function,
 *   existsSyncFn?: Function,
 *   execCmdFn?: (cmd: string, args: string[]) => string,
 * }} [opts]
 * @returns {Array<{ port: number, path: string, source: string }>}
 */
export function discoverCdpPortCandidates(opts = {}) {
  const platform = opts.platform || process.platform;
  const env = opts.env || process.env;
  const homeDir = opts.homeDir;
  const fallbackPort = parseValidTcpPort(opts.fallbackPort) ?? DEFAULT_CDP_DEBUG_PORT;
  const execCmd = typeof opts.execCmdFn === 'function' ? opts.execCmdFn : defaultExecCommand;

  const candidates = [];
  const seenPorts = new Set();
  const pushCandidate = (portRaw, wsPath = '', source = 'unknown') => {
    const port = parseValidTcpPort(portRaw);
    if (port === null || seenPorts.has(port)) return;
    seenPorts.add(port);
    candidates.push({ port, path: String(wsPath || '').trim(), source });
  };

  // 1. 先检查标准 Electron userData 目录的 DevToolsActivePort
  const stdActive = readDevToolsActivePort({
    platform,
    env,
    homeDir,
    existsSyncFn: opts.existsSyncFn,
    readFileSyncFn: opts.readFileFn,
  });
  if (stdActive?.port) {
    pushCandidate(stdActive.port, stdActive.path, 'devtools-active-port');
  }

  // 2. 在 Linux / macOS 下扫描运行中 Antigravity 进程（命令行参数 + 自定义 userDataDir + 动态监听端口）
  if (platform === 'linux' || platform === 'darwin') {
    let procs = [];
    if (platform === 'linux') {
      procs = readLinuxProcProcesses({
        procDir: opts.procDir || '/proc',
        readdirFn: opts.readdirFn,
        readFileFn: opts.readFileFn,
      });
      if (procs.length === 0) {
        const psOut = execCmd('ps', ['-eo', 'pid=,args=']);
        procs = parsePsProcessListOutput(psOut);
      }
    } else {
      const psOut = execCmd('ps', ['-ax', '-o', 'pid=,command=']);
      procs = parsePsProcessListOutput(psOut);
    }

    // 主进程优先于 helper 子进程
    procs.sort((a, b) => Number(a.isHelper) - Number(b.isHelper));

    const extraUserDirs = [];
    const targetPids = new Set();
    for (const p of procs) {
      targetPids.add(p.pid);
      if (p.debugPort) {
        pushCandidate(p.debugPort, '', `${platform}-cmdline`);
      }
      if (p.userDataDir) {
        extraUserDirs.push(p.userDataDir);
      }
    }

    if (extraUserDirs.length > 0) {
      const customActive = readDevToolsActivePort({
        platform,
        env,
        homeDir,
        extraUserDataDirs: extraUserDirs,
        existsSyncFn: opts.existsSyncFn,
        readFileSyncFn: opts.readFileFn,
      });
      if (customActive?.port) {
        pushCandidate(customActive.port, customActive.path, 'custom-user-data-dir');
      }
    }

    // 3. 通过 ss (Linux) / lsof (Linux & macOS) 发现动态随机绑定端口（如 --remote-debugging-port=0）
    const mainPids = new Set(procs.filter((p) => !p.isHelper).map((p) => p.pid));
    const queryPids = mainPids.size > 0 ? mainPids : targetPids;
    if (platform === 'linux') {
      const ssOut = execCmd('ss', ['-lntp']);
      const ssPorts = parseListeningPortsFromSs(ssOut, queryPids);
      for (const port of ssPorts) {
        pushCandidate(port, '', 'linux-ss');
      }
      if (ssPorts.length === 0) {
        const lsofOut = execCmd('lsof', ['-nP', '-iTCP', '-sTCP:LISTEN', '-F', 'pcn']);
        for (const port of parseListeningPortsFromLsof(lsofOut, queryPids)) {
          pushCandidate(port, '', 'linux-lsof');
        }
      }
    } else if (platform === 'darwin') {
      const lsofOut = execCmd('lsof', ['-nP', '-iTCP', '-sTCP:LISTEN', '-F', 'pcn']);
      for (const port of parseListeningPortsFromLsof(lsofOut, queryPids)) {
        pushCandidate(port, '', 'darwin-lsof');
      }
    }
  }

  // 4. 默认固定调试端口兜底
  pushCandidate(fallbackPort, '', 'default-fallback');

  return candidates;
}
