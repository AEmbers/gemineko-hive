/**
 * @file Gemineko Hive 生命周期运维 MCP 工具模块（`sidecar_ensure_running` 与 `antigravity_restart`）。
 * 设计准则：
 * - 零外部依赖，所有外部进程/网络/文件系统 IO 均支持依赖注入以便测试；
 * - 严格安全边界：绝不向 MCP 输出或日志泄露 `runtime-endpoint.json` 中的 `token` 明文；
 * - `antigravity_restart` 在 `mode === "restart"` 时强制校验 `confirm === true`，防止 AI 误触中断桌面会话。
 */

import { execFile as execFileCb, spawn as spawnChild } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { getDefaultRuntimeEndpointPath } from '../host-asar-patcher.mjs';
import { isAntigravityRunning, resolveAntigravityExecutablePath } from '../sidecar/desktop-control.mjs';

const execFileAsync = promisify(execFileCb);
const MODULE_DIR = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_PLUGIN_ROOT = path.resolve(MODULE_DIR, '..', '..');

export const SIDECAR_TIMEOUT_MIN_MS = 1000;
export const SIDECAR_TIMEOUT_MAX_MS = 30000;
export const SIDECAR_TIMEOUT_DEFAULT_MS = 8000;

export const RESTART_DELAY_MIN_MS = 500;
export const RESTART_DELAY_MAX_MS = 10000;
export const RESTART_DELAY_DEFAULT_MS = 1500;

export const MOBILE_RPC_TIMEOUT_MIN_MS = 1000;
export const MOBILE_RPC_TIMEOUT_MAX_MS = 180000;
export const MOBILE_RPC_TIMEOUT_DEFAULT_MS = 25000;

export const LIFECYCLE_TOOLS = [
  {
    name: 'sidecar_ensure_running',
    description:
      '自动检测 Gemineko Hive Sidecar（hive_board）是否健康运行；未运行或传入 forceRestart=true 时无窗分离拉起 sidecars/hive_board/main.mjs 并轮询就绪。返回值经过严格脱敏，绝不泄露 sidecar token。',
    inputSchema: {
      type: 'object',
      properties: {
        forceRestart: {
          type: 'boolean',
          default: false,
          description: '是否强制优雅关闭旧 Sidecar 并重新拉起（默认 false，已健康运行时直接返回当前端点）',
        },
        timeoutMs: {
          type: 'number',
          default: SIDECAR_TIMEOUT_DEFAULT_MS,
          minimum: SIDECAR_TIMEOUT_MIN_MS,
          maximum: SIDECAR_TIMEOUT_MAX_MS,
          description: '等待 Sidecar 就绪的超时时间（毫秒，范围 1000..30000，默认 8000）',
        },
      },
    },
  },
  {
    name: 'antigravity_restart',
    description:
      '受控拉起或重启 Google Antigravity 桌面主程序。默认 mode="ensure_running" 仅在未运行时唤醒；当 mode="restart" 时会中断用户当前桌面会话，必须先向用户确认并显式传入 confirm=true。',
    inputSchema: {
      type: 'object',
      properties: {
        mode: {
          type: 'string',
          enum: ['ensure_running', 'restart'],
          default: 'ensure_running',
          description: 'ensure_running=未运行则拉起，已运行不打断（默认）；restart=延时后优雅终止旧实例并重新拉起',
        },
        confirm: {
          type: 'boolean',
          default: false,
          description: '当 mode="restart" 时必须显式传入 true，否则安全拒绝以保护桌面会话',
        },
        delayMs: {
          type: 'number',
          default: RESTART_DELAY_DEFAULT_MS,
          minimum: RESTART_DELAY_MIN_MS,
          maximum: RESTART_DELAY_MAX_MS,
          description: 'mode="restart" 时重启前延时毫秒数（范围 500..10000，默认 1500），用于留出 MCP 回执时间',
        },
      },
    },
  },
];

export const MOBILE_BRIDGE_TOOLS = [
  {
    name: 'mobile_rpc',
    description:
      '通过本地 Gemineko Hive Sidecar（直连或云中继均支持）反向操控在线手机端 Gemineko App：支持查询在线设备（list_devices）、远程调用手机端内置 MCP 工具（call_tool，如 neko_clone_action / neko_poll_messages / neko_send_message / phone_run_safe_shell），以及经中继推送 APK 并校验后静音覆盖安装（push_apk，不依赖局域网 ADB）。返回值严格脱敏，绝不泄露 sidecar token 或 downloadToken。',
    inputSchema: {
      type: 'object',
      properties: {
        action: {
          type: 'string',
          enum: ['list_devices', 'call_tool', 'push_apk'],
          description: '操作类型：list_devices 查看在线手机列表；call_tool 调用手机端 MCP 工具；push_apk 经 Sidecar 推送 APK 到手机安装（传入 tool 时默认 call_tool，传入 apkPath 时默认 push_apk，其余默认 list_devices）',
        },
        tool: {
          type: 'string',
          description: 'action="call_tool" 时要调用的手机端 MCP 工具名（如 neko_clone_action）',
        },
        arguments: {
          type: 'object',
          description: '传递给手机端 MCP 工具的参数 JSON 对象',
        },
        apkPath: {
          type: 'string',
          description: 'action="push_apk" 时电脑端待推送安装的 .apk 文件绝对路径',
        },
        silentInstall: {
          type: 'boolean',
          default: true,
          description: 'action="push_apk" 时是否优先走手机 Root/Shizuku 延迟静默覆盖安装并自动拉回前台（默认 true）',
        },
        async: {
          type: 'boolean',
          default: false,
          description: 'action="push_apk" 时是否异步推送后立即返回 requestId（默认 false 等待安装调度回执）',
        },
        deviceId: {
          type: 'string',
          description: '可选目标手机 deviceId（多台在线时指定）',
        },
        timeoutMs: {
          type: 'number',
          default: MOBILE_RPC_TIMEOUT_DEFAULT_MS,
          minimum: MOBILE_RPC_TIMEOUT_MIN_MS,
          maximum: MOBILE_RPC_TIMEOUT_MAX_MS,
          description: '反向 RPC 等待超时毫秒数（范围 1000..180000，默认 25000）',
        },
      },
    },
  },
];

function isPlainObject(val) {
  return Boolean(val) && typeof val === 'object' && !Array.isArray(val);
}

/**
 * 判断键名是否属于敏感凭据字段（忽略大小写、下划线、短横线与空白）。
 * @param {string} key
 * @returns {boolean}
 */
export function isSensitiveCredentialKey(key) {
  const norm = String(key || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  if (!norm) return false;
  return (
    norm.includes('token')
    || norm.includes('secret')
    || norm.includes('password')
    || norm.includes('passwd')
    || norm.includes('apikey')
    || norm.includes('privatekey')
    || norm === 'authorization'
    || norm === 'auth'
    || norm === 'cookie'
    || norm === 'cookies'
  );
}

function redactSensitiveString(rawStr, knownSecrets = []) {
  let out = String(rawStr);
  // 脱敏 URL 查询参数或键值对中的 token/secret
  out = out.replace(
    /([?&](?:x[-_]?sidecar[-_]?token|access[-_]?token|auth[-_]?token|token|secret|apikey|api_key)=)([^&#\s]+)/gi,
    '$1[REDACTED]',
  );
  out = out.replace(
    /\b((?:x[-_]?sidecar[-_]?token|access[-_]?token|auth[-_]?token|token)\s*[:=]\s*)(["']?)([^\s,"'&;]+)\2/gi,
    '$1$2[REDACTED]$2',
  );
  for (const secret of knownSecrets) {
    if (typeof secret === 'string' && secret.length >= 4 && out.includes(secret)) {
      out = out.split(secret).join('[REDACTED]');
    }
  }
  return out;
}

/**
 * 递归清洗即将返回给 MCP 的端点或结果对象，确保任意层级、任意大小写键名中的 token/secret 绝不泄露。
 * @template T
 * @param {T} input
 * @param {{ knownSecrets?: string[], maxDepth?: number }} [options]
 * @returns {T}
 */
export function sanitizeEndpointForMcpOutput(input, options = {}) {
  const knownSecrets = Array.isArray(options.knownSecrets)
    ? options.knownSecrets.filter((s) => typeof s === 'string' && s.length > 0)
    : [];
  const maxDepth = Number.isFinite(options.maxDepth) ? Math.max(1, options.maxDepth) : 32;
  const seen = new WeakSet();

  function walk(val, depth) {
    if (val === null || val === undefined) return val;
    if (typeof val === 'string') {
      return redactSensitiveString(val, knownSecrets);
    }
    if (typeof val !== 'object') return val;
    if (depth > maxDepth) return '[MaxDepth]';
    if (seen.has(val)) return '[Circular]';
    seen.add(val);

    if (Array.isArray(val)) {
      return val.map((item) => walk(item, depth + 1));
    }

    const out = {};
    for (const [k, v] of Object.entries(val)) {
      if (isSensitiveCredentialKey(k)) {
        continue;
      }
      out[k] = walk(v, depth + 1);
    }
    return out;
  }

  return walk(input, 0);
}

/**
 * 校验并标准化生命周期运维工具参数。
 * @param {string} toolName
 * @param {unknown} rawArgs
 */
export function validateLifecycleToolArgs(toolName, rawArgs = {}) {
  if (rawArgs !== undefined && rawArgs !== null && !isPlainObject(rawArgs)) {
    return { ok: false, error: '工具参数 arguments 必须是 JSON 对象' };
  }
  const args = rawArgs || {};

  if (toolName === 'sidecar_ensure_running') {
    let forceRestart = false;
    if (args.forceRestart !== undefined && args.forceRestart !== null) {
      if (typeof args.forceRestart !== 'boolean') {
        return { ok: false, error: 'forceRestart 必须是布尔值 (boolean)' };
      }
      forceRestart = args.forceRestart;
    }

    let timeoutMs = SIDECAR_TIMEOUT_DEFAULT_MS;
    if (args.timeoutMs !== undefined && args.timeoutMs !== null) {
      if (
        typeof args.timeoutMs !== 'number'
        || !Number.isFinite(args.timeoutMs)
        || args.timeoutMs < SIDECAR_TIMEOUT_MIN_MS
        || args.timeoutMs > SIDECAR_TIMEOUT_MAX_MS
      ) {
        return {
          ok: false,
          error: `timeoutMs 必须是 ${SIDECAR_TIMEOUT_MIN_MS}..${SIDECAR_TIMEOUT_MAX_MS} 之间的有限数字`,
        };
      }
      timeoutMs = Math.round(args.timeoutMs);
    }

    return {
      ok: true,
      toolName,
      args: { forceRestart, timeoutMs },
    };
  }

  if (toolName === 'antigravity_restart') {
    let mode = 'ensure_running';
    if (args.mode !== undefined && args.mode !== null && args.mode !== '') {
      if (args.mode !== 'ensure_running' && args.mode !== 'restart') {
        return { ok: false, error: `无效的 mode: "${args.mode}"，可选值：ensure_running / restart` };
      }
      mode = args.mode;
    }

    if (args.confirm !== undefined && args.confirm !== null && typeof args.confirm !== 'boolean') {
      if (mode === 'restart') {
        return {
          ok: false,
          blocked: true,
          reason: 'CONFIRM_REQUIRED',
          error:
            '安全拒绝：mode="restart" 会关闭并重启当前 Google Antigravity 桌面会话，可能中断未保存任务。请先向用户确认，并显式传入布尔值 confirm: true。',
        };
      }
      return { ok: false, error: 'confirm 必须是布尔值 (boolean)' };
    }

    const confirm = args.confirm === true;
    if (mode === 'restart' && !confirm) {
      return {
        ok: false,
        blocked: true,
        reason: 'CONFIRM_REQUIRED',
        error:
          '安全拒绝：mode="restart" 会关闭并重启当前 Google Antigravity 桌面会话，可能中断未保存任务。请先向用户确认，并显式传入 confirm: true。',
      };
    }

    let delayMs = RESTART_DELAY_DEFAULT_MS;
    if (args.delayMs !== undefined && args.delayMs !== null) {
      if (
        typeof args.delayMs !== 'number'
        || !Number.isFinite(args.delayMs)
        || args.delayMs < RESTART_DELAY_MIN_MS
        || args.delayMs > RESTART_DELAY_MAX_MS
      ) {
        return {
          ok: false,
          error: `delayMs 必须是 ${RESTART_DELAY_MIN_MS}..${RESTART_DELAY_MAX_MS} 之间的有限数字`,
        };
      }
      delayMs = Math.round(args.delayMs);
    }

    return {
      ok: true,
      toolName,
      args: { mode, confirm, delayMs },
    };
  }

  if (toolName === 'mobile_rpc') {
    const rawTool = args.tool === undefined || args.tool === null ? '' : String(args.tool).trim();
    const rawApkPath = args.apkPath === undefined || args.apkPath === null ? '' : String(args.apkPath).trim();
    let action = '';
    if (args.action !== undefined && args.action !== null && args.action !== '') {
      if (args.action !== 'list_devices' && args.action !== 'call_tool' && args.action !== 'push_apk') {
        return { ok: false, error: `无效的 action: "${args.action}"，可选值：list_devices / call_tool / push_apk` };
      }
      action = args.action;
    } else if (rawTool) {
      action = 'call_tool';
    } else if (rawApkPath) {
      action = 'push_apk';
    } else {
      action = 'list_devices';
    }

    let timeoutMs = action === 'push_apk' ? 90000 : MOBILE_RPC_TIMEOUT_DEFAULT_MS;
    if (args.timeoutMs !== undefined && args.timeoutMs !== null) {
      if (
        typeof args.timeoutMs !== 'number'
        || !Number.isFinite(args.timeoutMs)
        || args.timeoutMs < MOBILE_RPC_TIMEOUT_MIN_MS
        || args.timeoutMs > MOBILE_RPC_TIMEOUT_MAX_MS
      ) {
        return {
          ok: false,
          error: `timeoutMs 必须是 ${MOBILE_RPC_TIMEOUT_MIN_MS}..${MOBILE_RPC_TIMEOUT_MAX_MS} 之间的有限数字`,
        };
      }
      timeoutMs = Math.round(args.timeoutMs);
    }

    let deviceId = '';
    if (args.deviceId !== undefined && args.deviceId !== null && args.deviceId !== '') {
      if (typeof args.deviceId !== 'string' || /[\0\r\n]/.test(args.deviceId) || args.deviceId.trim().length > 128) {
        return { ok: false, error: 'deviceId 格式无效' };
      }
      deviceId = args.deviceId.trim();
    }

    if (action === 'list_devices') {
      return {
        ok: true,
        toolName,
        args: { action, timeoutMs, ...(deviceId ? { deviceId } : {}) },
      };
    }

    if (action === 'push_apk') {
      if (typeof args.apkPath !== 'string' || !rawApkPath || /[\0\r\n]/.test(rawApkPath) || !rawApkPath.toLowerCase().endsWith('.apk')) {
        return { ok: false, error: 'action="push_apk" 时必须提供有效的 .apk 文件路径 apkPath' };
      }
      let silentInstall = true;
      if (args.silentInstall !== undefined && args.silentInstall !== null) {
        if (typeof args.silentInstall !== 'boolean') {
          return { ok: false, error: 'silentInstall 必须是布尔值 (boolean)' };
        }
        silentInstall = args.silentInstall;
      }
      let isAsync = false;
      if (args.async !== undefined && args.async !== null) {
        if (typeof args.async !== 'boolean') {
          return { ok: false, error: 'async 必须是布尔值 (boolean)' };
        }
        isAsync = args.async;
      }
      return {
        ok: true,
        toolName,
        args: {
          action,
          apkPath: rawApkPath,
          silentInstall,
          async: isAsync,
          timeoutMs,
          ...(deviceId ? { deviceId } : {}),
        },
      };
    }

    if (typeof args.tool !== 'string' || !rawTool || rawTool.length > 128 || /[\0\r\n]/.test(rawTool)) {
      return { ok: false, error: 'action="call_tool" 时必须提供有效的非空字符串 tool（1..128 字符）' };
    }
    let toolArgs = {};
    if (args.arguments !== undefined && args.arguments !== null) {
      if (!isPlainObject(args.arguments)) {
        return { ok: false, error: 'arguments 必须是 JSON 对象' };
      }
      toolArgs = args.arguments;
    }

    return {
      ok: true,
      toolName,
      args: {
        action,
        tool: rawTool,
        arguments: toolArgs,
        timeoutMs,
        ...(deviceId ? { deviceId } : {}),
      },
    };
  }

  return { ok: false, error: `未知生命周期工具: ${toolName}` };
}

/**
 * 返回 Sidecar 入口文件候选路径列表（优先当前插件根目录，回退全局插件安装目录）。
 * @param {{ pluginRoot?: string, homeDir?: string, sidecarEntryPath?: string }} [options]
 * @returns {string[]}
 */
export function getSidecarEntryCandidates(options = {}) {
  const candidates = [];
  if (options.sidecarEntryPath && String(options.sidecarEntryPath).trim()) {
    candidates.push(path.resolve(String(options.sidecarEntryPath).trim()));
  }
  const pluginRoot = options.pluginRoot ? path.resolve(options.pluginRoot) : DEFAULT_PLUGIN_ROOT;
  candidates.push(path.join(pluginRoot, 'sidecars', 'hive_board', 'main.mjs'));

  const homeDir = options.homeDir || os.homedir();
  const fallback = path.join(homeDir, '.gemini', 'config', 'plugins', 'gemineko-hive', 'sidecars', 'hive_board', 'main.mjs');
  if (!candidates.includes(fallback)) {
    candidates.push(fallback);
  }
  return candidates;
}

/**
 * 定位插件目录下的 `sidecars/hive_board/main.mjs`。
 * @param {{ pluginRoot?: string, homeDir?: string, sidecarEntryPath?: string, existsSyncImpl?: (p: string) => boolean }} [options]
 * @returns {string}
 */
export function resolveSidecarEntryPath(options = {}) {
  const existsFn = typeof options.existsSyncImpl === 'function' ? options.existsSyncImpl : fs.existsSync;
  const candidates = getSidecarEntryCandidates(options);
  for (const candidate of candidates) {
    if (existsFn(candidate)) {
      return candidate;
    }
  }
  return '';
}

/**
 * 生成脱离当前 MCP 进程独立运行的后台重启脚本（先延时，再优雅关闭 Antigravity，最后重新拉起）。
 * 参数通过 `process.argv[1]` (delayMs) 与 `process.argv[2]` (exePath) 传入，杜绝命令行拼接注入。
 * @param {{ platform?: string }} [options]
 * @returns {string}
 */
export function buildAntigravityRestartScript(options = {}) {
  const platform = options.platform || process.platform;
  if (platform === 'win32') {
    return [
      "const { execFileSync, spawn } = require('node:child_process');",
      'const delayMs = Math.max(500, Math.min(10000, Number(process.argv[1]) || 1500));',
      'const exePath = String(process.argv[2] || "").trim();',
      'const sleep = (ms) => new Promise((r) => setTimeout(r, ms));',
      'function isStillRunning() {',
      '  try {',
      '    const out = execFileSync("tasklist", ["/FI", "IMAGENAME eq Antigravity.exe", "/FO", "CSV", "/NH"], { windowsHide: true, timeout: 3000, encoding: "utf8" });',
      '    return /antigravity\\.exe/i.test(out);',
      '  } catch { return false; }',
      '}',
      'function launchGui() {',
      '  if (!exePath) return;',
      '  try {',
      '    const exp = spawn("explorer.exe", [exePath], { detached: true, stdio: "ignore", shell: false, windowsHide: false });',
      '    if (exp && typeof exp.unref === "function") exp.unref();',
      '  } catch {}',
      '}',
      'function launchDirect() {',
      '  if (!exePath) return;',
      '  try {',
      '    const child = spawn(exePath, [], { detached: true, stdio: "ignore", shell: false, windowsHide: false });',
      '    if (child && typeof child.unref === "function") child.unref();',
      '  } catch {}',
      '}',
      '(async () => {',
      '  await sleep(delayMs);',
      '  // 严禁使用 /T 杀进程树（会连坐杀掉当前独立 node 重启器导致只关不启），按镜像名精准结束 Antigravity.exe',
      '  try { execFileSync("taskkill", ["/IM", "Antigravity.exe"], { windowsHide: true, timeout: 4000, stdio: "ignore" }); } catch {}',
      '  const gracefulDeadline = Date.now() + 3500;',
      '  while (Date.now() < gracefulDeadline && isStillRunning()) { await sleep(200); }',
      '  if (isStillRunning()) {',
      '    try { execFileSync("taskkill", ["/IM", "Antigravity.exe", "/F"], { windowsHide: true, timeout: 4000, stdio: "ignore" }); } catch {}',
      '    const forceDeadline = Date.now() + 2500;',
      '    while (Date.now() < forceDeadline && isStillRunning()) { await sleep(150); }',
      '  }',
      '  // 等待 Electron 单实例锁彻底释放，防止新进程刚启动被旧锁静默吞掉',
      '  await sleep(1200);',
      '  launchGui();',
      '  const verifyDeadline = Date.now() + 4000;',
      '  while (Date.now() < verifyDeadline && !isStillRunning()) { await sleep(250); }',
      '  if (!isStillRunning()) { launchDirect(); }',
      '})().catch(() => process.exit(1));',
    ].join('\n');
  }

  return [
    "const { execFileSync, spawn } = require('node:child_process');",
    'const delayMs = Math.max(500, Math.min(10000, Number(process.argv[1]) || 1500));',
    'const exePath = String(process.argv[2] || "").trim();',
    'const sleep = (ms) => new Promise((r) => setTimeout(r, ms));',
    '(async () => {',
    '  await sleep(delayMs);',
    '  try { execFileSync("pkill", ["-TERM", "-f", "Antigravity"], { timeout: 3000, stdio: "ignore" }); } catch {}',
    '  await sleep(1500);',
    '  if (exePath) {',
    '    const child = spawn(exePath, [], { detached: true, stdio: "ignore", shell: false, windowsHide: false });',
    '    if (child && typeof child.unref === "function") child.unref();',
    '  }',
    '})().catch(() => process.exit(1));',
  ].join(' ');
}

function parseEndpointRecord(rawText) {
  if (!rawText || typeof rawText !== 'string') return null;
  const parsed = JSON.parse(rawText);
  if (!isPlainObject(parsed)) return null;

  let url = '';
  if (typeof parsed.origin === 'string' && parsed.origin.trim()) {
    url = parsed.origin.trim().replace(/\/+$/, '');
  } else if (typeof parsed.url === 'string' && parsed.url.trim()) {
    url = parsed.url.trim().replace(/\/+$/, '');
  } else if (Number.isFinite(Number(parsed.port)) && Number(parsed.port) > 0) {
    url = `http://127.0.0.1:${Math.trunc(Number(parsed.port))}`;
  }
  if (!url) return null;

  let parsedUrl;
  try {
    parsedUrl = new URL(url);
  } catch {
    return null;
  }
  if (parsedUrl.protocol !== 'http:' || !['127.0.0.1', 'localhost'].includes(parsedUrl.hostname)) {
    return null;
  }

  const urlPort = parsedUrl.port ? Number(parsedUrl.port) : 80;
  const port = Number.isFinite(Number(parsed.port)) && Number(parsed.port) > 0
    ? Math.trunc(Number(parsed.port))
    : urlPort;
  const pid = Number.isFinite(Number(parsed.pid)) && Number(parsed.pid) > 0
    ? Math.trunc(Number(parsed.pid))
    : 0;
  const updatedAt = Number.isFinite(Number(parsed.updatedAt)) ? Number(parsed.updatedAt) : 0;
  const token = typeof parsed.token === 'string' ? parsed.token : '';

  return {
    url: `${parsedUrl.protocol}//${parsedUrl.host}`,
    port,
    pid,
    updatedAt,
    token,
  };
}

/**
 * 创建可依赖注入的生命周期运维工具处理器。
 * @param {object} [options]
 */
export function createLifecycleToolsHandler(options = {}) {
  const endpointPath = options.endpointPath || process.env.GEMINEKO_RUNTIME_ENDPOINT || getDefaultRuntimeEndpointPath();
  const homeDir = options.homeDir || os.homedir();
  const platform = options.platform || process.platform;
  const env = options.env || process.env;
  const existsFn = typeof options.existsSyncImpl === 'function' ? options.existsSyncImpl : fs.existsSync;
  const readFileFn = typeof options.readFileSyncImpl === 'function' ? options.readFileSyncImpl : fs.readFileSync;
  const fetchFn = options.fetchImpl || globalThis.fetch;
  const spawnFn = options.spawnImpl || spawnChild;
  const execFileFn = options.execFileImpl || execFileAsync;
  const nowFn = typeof options.nowFn === 'function' ? options.nowFn : () => Date.now();
  const sleepFn = typeof options.sleepFn === 'function'
    ? options.sleepFn
    : (ms) => new Promise((r) => setTimeout(r, ms));
  const pollIntervalMs = Math.max(5, Number(options.pollIntervalMs) || 150);
  const nodeExecPath = options.nodeExecPath || process.execPath;

  const killProcessFn = typeof options.killProcessImpl === 'function'
    ? options.killProcessImpl
    : async (pid) => {
        const numPid = Math.trunc(Number(pid));
        if (!Number.isFinite(numPid) || numPid <= 0) return false;
        if (platform === 'win32') {
          try {
            await execFileFn('taskkill', ['/PID', String(numPid), '/T', '/F'], { windowsHide: true, timeout: 4000 });
            return true;
          } catch {
            try {
              process.kill(numPid);
              return true;
            } catch {
              return false;
            }
          }
        }
        try {
          process.kill(numPid, 'SIGTERM');
          return true;
        } catch {
          return false;
        }
      };

  const isAntigravityRunningFn = typeof options.isRunningImpl === 'function'
    ? options.isRunningImpl
    : () => isAntigravityRunning({ platform, execFileImpl: execFileFn });

  function readRuntimeEndpointSafe(knownSecrets) {
    try {
      if (!existsFn(endpointPath)) return null;
      const raw = readFileFn(endpointPath, 'utf8');
      const ep = parseEndpointRecord(raw);
      if (ep?.token) knownSecrets.add(ep.token);
      return ep;
    } catch {
      return null;
    }
  }

  async function fetchJsonWithTimeout(url, fetchOpts = {}, timeoutMs = 1500) {
    if (typeof fetchFn !== 'function') {
      return { ok: false, networkError: true, status: 0, data: null };
    }
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const resp = await fetchFn(url, { ...fetchOpts, signal: ctrl.signal });
      const data = await resp.json().catch(() => null);
      return { ok: Boolean(resp.ok), networkError: false, status: Number(resp.status || 0), data };
    } catch {
      return { ok: false, networkError: true, status: 0, data: null };
    } finally {
      clearTimeout(timer);
    }
  }

  async function probeSidecarHealth(ep) {
    if (!ep?.url) return { healthy: false };
    const headers = ep.token ? { 'x-sidecar-token': ep.token } : {};
    const probePaths = ['/api/health', '/api/state', '/healthz'];
    for (const p of probePaths) {
      const res = await fetchJsonWithTimeout(`${ep.url}${p}`, { method: 'GET', headers }, 1500);
      if (res.networkError) {
        return { healthy: false };
      }
      if (res.ok && res.data?.ok !== false) {
        return { healthy: true, probePath: p };
      }
      if (res.status !== 404) {
        return { healthy: false, status: res.status };
      }
    }
    return { healthy: false };
  }

  async function stopRunningSidecarGracefully(ep, waitBudgetMs) {
    if (!ep) return;
    let shutdownRequested = false;
    if (ep.url) {
      const headers = { 'Content-Type': 'application/json' };
      if (ep.token) headers['x-sidecar-token'] = ep.token;
      const res = await fetchJsonWithTimeout(
        `${ep.url}/api/dev/shutdown`,
        { method: 'POST', headers, body: JSON.stringify({ reason: 'mcp-force-restart' }) },
        1500,
      );
      if (res.ok) {
        shutdownRequested = true;
      }
    }

    if (!shutdownRequested && ep.pid > 0) {
      await killProcessFn(ep.pid);
    }

    const waitDeadline = nowFn() + Math.max(100, waitBudgetMs);
    while (nowFn() < waitDeadline) {
      const probe = await probeSidecarHealth(ep);
      if (!probe.healthy) break;
      await sleepFn(Math.min(pollIntervalMs, 100));
    }

    // 若优雅退出超时仍存活且拿到过 pid，兜底强杀避免旧进程继续占位
    if (shutdownRequested && ep.pid > 0) {
      const stillHealthy = await probeSidecarHealth(ep);
      if (stillHealthy.healthy) {
        await killProcessFn(ep.pid);
        await sleepFn(Math.min(pollIntervalMs, 100));
      }
    }
  }

  async function handleSidecarEnsureRunning(rawArgs = {}) {
    const valid = validateLifecycleToolArgs('sidecar_ensure_running', rawArgs);
    if (!valid.ok) return valid;
    const { forceRestart, timeoutMs } = valid.args;

    const knownSecrets = new Set();
    const wrapOutput = (payload) => sanitizeEndpointForMcpOutput(payload, { knownSecrets: [...knownSecrets] });

    const existingEp = readRuntimeEndpointSafe(knownSecrets);
    const existingHealth = existingEp ? await probeSidecarHealth(existingEp) : { healthy: false };

    if (existingEp && existingHealth.healthy && !forceRestart) {
      return wrapOutput({
        ok: true,
        alreadyRunning: true,
        restarted: false,
        pid: existingEp.pid || null,
        port: existingEp.port,
        url: existingEp.url,
      });
    }

    const oldPid = existingEp?.pid || 0;
    const restartStartedAt = nowFn();
    const shouldReplaceOld = Boolean(existingEp && (existingHealth.healthy || forceRestart));

    if (existingEp && forceRestart) {
      await stopRunningSidecarGracefully(existingEp, Math.min(2000, Math.floor(timeoutMs / 3)));
    }

    const entryPath = resolveSidecarEntryPath({
      pluginRoot: options.pluginRoot,
      homeDir,
      sidecarEntryPath: options.sidecarEntryPath,
      existsSyncImpl: existsFn,
    });
    if (!entryPath) {
      return wrapOutput({
        ok: false,
        error: '未找到 Sidecar 入口文件 sidecars/hive_board/main.mjs（已检查当前插件目录与 ~/.gemini/config/plugins/gemineko-hive）',
      });
    }

    const pluginCwd = path.resolve(path.dirname(entryPath), '..', '..');
    let child;
    try {
      child = spawnFn(nodeExecPath, [entryPath], {
        cwd: pluginCwd,
        detached: true,
        stdio: 'ignore',
        shell: false,
        windowsHide: true,
      });
      child?.unref?.();
    } catch (err) {
      return wrapOutput({
        ok: false,
        error: `无窗拉起 Sidecar 失败: ${err instanceof Error ? err.message : String(err)}`,
      });
    }

    const spawnedPid = Number.isFinite(Number(child?.pid)) && Number(child?.pid) > 0
      ? Math.trunc(Number(child.pid))
      : 0;

    const deadline = nowFn() + timeoutMs;
    while (nowFn() <= deadline) {
      const cand = readRuntimeEndpointSafe(knownSecrets);
      if (cand?.url) {
        const isStalePrevious =
          shouldReplaceOld
          && oldPid > 0
          && cand.pid === oldPid
          && spawnedPid !== oldPid
          && (!cand.updatedAt || cand.updatedAt <= restartStartedAt);
        if (!isStalePrevious) {
          const probe = await probeSidecarHealth(cand);
          if (probe.healthy) {
            return wrapOutput({
              ok: true,
              alreadyRunning: false,
              restarted: true,
              pid: cand.pid || spawnedPid || null,
              port: cand.port,
              url: cand.url,
            });
          }
        }
      }
      if (nowFn() >= deadline) break;
      await sleepFn(pollIntervalMs);
    }

    return wrapOutput({
      ok: false,
      error: `等待 Sidecar 就绪超时（${timeoutMs}ms），请检查 ${entryPath} 运行状态`,
    });
  }

  async function handleAntigravityRestart(rawArgs = {}) {
    const valid = validateLifecycleToolArgs('antigravity_restart', rawArgs);
    if (!valid.ok) return valid;
    const { mode, delayMs } = valid.args;

    const exePath = resolveAntigravityExecutablePath({
      antigravityExePath: options.antigravityExePath,
      antigravityDir: options.antigravityDir,
      localAppData: options.localAppData,
      homeDir,
      platform,
      env,
      existsSyncImpl: existsFn,
    });

    if (!exePath || !existsFn(exePath)) {
      return {
        ok: false,
        error: `未找到 Antigravity 桌面主程序（可通过环境变量 ANTIGRAVITY_EXE_PATH 指定）：${exePath || '(空)'}`,
        exePath: exePath || '',
      };
    }

    if (mode === 'ensure_running') {
      const running = Boolean(await isAntigravityRunningFn());
      if (running) {
        return {
          ok: true,
          running: true,
          launched: false,
          exePath,
        };
      }

      try {
        const child = spawnFn(exePath, [], {
          detached: true,
          stdio: 'ignore',
          shell: false,
          windowsHide: false,
        });
        child?.unref?.();
      } catch (err) {
        return {
          ok: false,
          running: false,
          launched: false,
          exePath,
          error: `拉起 Antigravity 桌面端失败: ${err instanceof Error ? err.message : String(err)}`,
        };
      }

      return {
        ok: true,
        running: true,
        launched: true,
        exePath,
      };
    }

    const script = buildAntigravityRestartScript({ platform });
    try {
      const child = spawnFn(nodeExecPath, ['-e', script, String(delayMs), exePath], {
        detached: true,
        stdio: 'ignore',
        shell: false,
        windowsHide: true,
      });
      child?.unref?.();
    } catch (err) {
      return {
        ok: false,
        scheduled: false,
        mode: 'restart',
        delayMs,
        exePath,
        error: `调度 Antigravity 后台重启脚本失败: ${err instanceof Error ? err.message : String(err)}`,
      };
    }

    return {
      ok: true,
      scheduled: true,
      mode: 'restart',
      delayMs,
      exePath,
    };
  }

  async function handleMobileRpc(rawArgs = {}) {
    const valid = validateLifecycleToolArgs('mobile_rpc', rawArgs);
    if (!valid.ok) return valid;
    const {
      action,
      tool,
      arguments: toolArgs,
      apkPath,
      silentInstall,
      async: isAsync,
      deviceId,
      timeoutMs,
    } = valid.args;

    const knownSecrets = new Set();
    const wrapOutput = (payload) => sanitizeEndpointForMcpOutput(payload, { knownSecrets: [...knownSecrets] });

    const ep = readRuntimeEndpointSafe(knownSecrets);
    if (!ep?.url) {
      return wrapOutput({
        ok: false,
        error: 'Sidecar 未运行或未写入 runtime-endpoint.json（请先调用 sidecar_ensure_running 或启动 Gemineko Hive Sidecar）',
      });
    }

    const headers = { 'Content-Type': 'application/json' };
    if (ep.token) headers['x-sidecar-token'] = ep.token;

    if (action === 'list_devices') {
      const res = await fetchJsonWithTimeout(
        `${ep.url}/api/desktop/mobile/devices`,
        { method: 'GET', headers },
        Math.min(timeoutMs, 8000),
      );
      if (res.networkError) {
        return wrapOutput({
          ok: false,
          error: '连接本地 Sidecar 失败，请先确保 Gemineko Hive Sidecar 已启动',
        });
      }
      if (!res.ok) {
        return wrapOutput({
          ok: false,
          status: res.status,
          error: res.data?.error || `查询在线手机设备失败 (HTTP ${res.status})`,
        });
      }
      const devices = Array.isArray(res.data?.devices) ? res.data.devices : [];
      return wrapOutput({
        ok: true,
        action: 'list_devices',
        count: devices.length,
        devices,
      });
    }

    if (action === 'push_apk') {
      const res = await fetchJsonWithTimeout(
        `${ep.url}/api/desktop/mobile/push-apk`,
        {
          method: 'POST',
          headers,
          body: JSON.stringify({
            apkPath,
            silentInstall,
            async: isAsync,
            timeoutMs,
            ...(deviceId ? { deviceId } : {}),
          }),
        },
        timeoutMs + 2000,
      );
      if (res.networkError) {
        return wrapOutput({
          ok: false,
          error: '调用 Sidecar 远程推包安装失败，请检查 Sidecar 是否运行及传输超时',
        });
      }
      if (typeof res.data?.downloadToken === 'string' && res.data.downloadToken) {
        knownSecrets.add(res.data.downloadToken);
      }
      const payload = isPlainObject(res.data) ? res.data : {};
      return wrapOutput({
        ...payload,
        ok: Boolean(res.ok && payload.ok !== false),
        action: 'push_apk',
        ...(res.ok ? {} : { status: res.status }),
      });
    }

    const res = await fetchJsonWithTimeout(
      `${ep.url}/api/desktop/mobile/rpc`,
      {
        method: 'POST',
        headers,
        body: JSON.stringify({
          kind: 'mcp_tool',
          toolName: tool,
          arguments: toolArgs || {},
          timeoutMs,
          ...(deviceId ? { deviceId } : {}),
        }),
      },
      timeoutMs + 2000,
    );
    if (res.networkError) {
      return wrapOutput({
        ok: false,
        error: '调用本地 Sidecar 反向 RPC 桥失败，请检查 Sidecar 是否运行及网络超时',
      });
    }
    const payload = isPlainObject(res.data) ? res.data : {};
    return wrapOutput({
      ...payload,
      ok: Boolean(res.ok && payload.ok !== false),
      action: 'call_tool',
      tool,
      ...(res.ok ? {} : { status: res.status }),
    });
  }

  async function callTool(name, args = {}) {
    if (name === 'sidecar_ensure_running') {
      return handleSidecarEnsureRunning(args);
    }
    if (name === 'antigravity_restart') {
      return handleAntigravityRestart(args);
    }
    if (name === 'mobile_rpc') {
      return handleMobileRpc(args);
    }
    throw new Error(`Unknown lifecycle tool: ${name}`);
  }

  return {
    tools: LIFECYCLE_TOOLS,
    mobileTools: MOBILE_BRIDGE_TOOLS,
    callTool,
    handleSidecarEnsureRunning,
    handleAntigravityRestart,
    handleMobileRpc,
  };
}
