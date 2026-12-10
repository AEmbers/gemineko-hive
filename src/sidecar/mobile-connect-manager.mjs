/**
 * @file Gemineko Hive · 桌面直连桥接与远程服务器零暴露 SSH 反向中继统一管理器。
 * 职责：
 * 1. 维护持久化配置 `mobile-connect-config.json` 与共享中继配置 `relay-config.json`（与 `desktop-control.mjs` 共用，绝不暴露私钥 PEM 给前端 UI）；
 * 2. 在侧边栏 Sidecar 内自动拉起固定端口（默认 28016）的伴生移动桥 HTTP/WebSocket 监听器，优雅兼容外部开机常驻守护（`external-daemon`）；
 * 3. 内置管理远程服务器 SSH 反向隧道子进程（指数退避自动重连）、Ed25519 密钥对生成、服务器指纹探测与一键部署指令生成；
 * 4. 管理 Windows 开机常驻守护（`GeminekoHiveDesktopBridge` 计划任务），确保关闭 Antigravity 或重启后手机端仍可直连与远程唤醒。
 */

import { execFile as execFileCb, spawn as spawnChild } from 'node:child_process';
import { timingSafeEqual } from 'node:crypto';
import fs from 'node:fs';
import { createServer as createHttpServer } from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';

const execFileAsyncDefault = promisify(execFileCb);

export const DEFAULT_BRIDGE_PORT = 28016;
export const MOBILE_CONNECT_CONFIG_FILE = 'mobile-connect-config.json';
export const RELAY_CONFIG_FILE = 'relay-config.json';
export const RELAY_KEY_FILE = 'relay_mobile_ed25519';
export const WINDOWS_DAEMON_TASK_NAME = 'GeminekoHiveDesktopBridge';

const HOST_VALID_RE = /^[a-zA-Z0-9._:\-[\]]{1,253}$/;
const USERNAME_VALID_RE = /^[a-zA-Z0-9._-]{1,64}$/;
const FINGERPRINT_VALID_RE = /^SHA256:[A-Za-z0-9+/=]{16,128}$/;

function writeFileAtomic(filePath, content) {
  const dir = path.dirname(filePath);
  fs.mkdirSync(dir, { recursive: true });
  const tmpPath = `${filePath}.tmp.${process.pid}.${Date.now()}`;
  fs.writeFileSync(tmpPath, content, 'utf8');
  fs.renameSync(tmpPath, filePath);
}

function clampPort(rawPort, fallback) {
  const n = Number.parseInt(String(rawPort ?? ''), 10);
  if (!Number.isFinite(n) || n < 1 || n > 65535) return fallback;
  return n;
}

export function isValidRelayHost(rawHost) {
  const host = String(rawHost || '').trim();
  if (!host || host.startsWith('-')) return false;
  return HOST_VALID_RE.test(host);
}

export function isValidRelayUsername(rawUser) {
  const user = String(rawUser || '').trim();
  if (!user || user.startsWith('-')) return false;
  return USERNAME_VALID_RE.test(user);
}

export function isValidHostFingerprint(rawFp) {
  const fp = String(rawFp || '').trim();
  if (!fp) return true;
  return FINGERPRINT_VALID_RE.test(fp);
}

export function buildServerDeployCommand({ publicKey, remotePort = DEFAULT_BRIDGE_PORT }) {
  const cleanKey = String(publicKey || '')
    .replace(/[\r\n]+/g, ' ')
    .trim();
  const port = clampPort(remotePort, DEFAULT_BRIDGE_PORT);
  if (!cleanKey) return '';
  // 公钥由 ssh-keygen 生成，再做单引号转义双重兜底防止 shell 解析
  const escapedKey = cleanKey.replace(/'/g, `'\\''`);
  return `mkdir -p ~/.ssh && chmod 700 ~/.ssh && echo 'restrict,port-forwarding,permitopen="127.0.0.1:${port}" ${escapedKey}' >> ~/.ssh/authorized_keys && chmod 600 ~/.ssh/authorized_keys`;
}

export function discoverLanIpv4List(getNetworkInterfaces = os.networkInterfaces) {
  const real = [];
  const fallback = [];
  const seen = new Set();
  let ifaces = {};
  try {
    ifaces = getNetworkInterfaces() || {};
  } catch {
    return real;
  }
  const virtualNameRe = /(singbox|tun\d*|tap\d*|vethernet|wsl|hyper-v|virtualbox|vmware|vbox|docker|tailscale|wireguard|wg\d+|clash|mihomo|utun|zerotier|loopback)/i;
  for (const [ifaceName, entries] of Object.entries(ifaces)) {
    if (!Array.isArray(entries)) continue;
    const isVirtualIface = virtualNameRe.test(String(ifaceName || ''));
    for (const item of entries) {
      if (!item || item.internal) continue;
      const isV4 = item.family === 'IPv4' || item.family === 4;
      if (!isV4 || !item.address) continue;
      const addr = String(item.address).trim();
      if (!addr || addr.startsWith('127.') || addr.startsWith('169.254.')) continue;
      if (!seen.has(addr)) {
        seen.add(addr);
        if (isVirtualIface || addr.startsWith('192.168.56.')) {
          fallback.push(addr);
        } else {
          real.push(addr);
        }
      }
    }
  }
  return real.length > 0 ? real : fallback;
}

function summarizeStderr(raw) {
  const lines = String(raw || '')
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean);
  if (lines.length === 0) return '';
  return lines.slice(-3).join(' | ').slice(0, 320);
}

/**
 * 将 Windows 命令行输出安全解码为文本：
 * 中文 Windows 下 `schtasks.exe` 输出 GBK/CP936 字节流，Node 默认 UTF-8 解码会把「正在运行」变成 U+FFFD 乱码；
 * 当收到 Buffer 且 UTF-8 解码包含替换字符时，自动使用 `gb18030` 解码还原真实中文。
 * @param {string | Uint8Array | Buffer | null | undefined} rawOutput
 * @returns {string}
 */
export function decodeWindowsCliOutput(rawOutput) {
  if (rawOutput == null) return '';
  if (typeof rawOutput === 'string') return rawOutput;
  const buf = Buffer.isBuffer(rawOutput) ? rawOutput : Buffer.from(rawOutput);
  if (buf.length === 0) return '';
  const utf8Text = buf.toString('utf8');
  if (!utf8Text.includes('\ufffd')) {
    return utf8Text;
  }
  try {
    return new TextDecoder('gb18030', { fatal: false }).decode(buf);
  } catch {
    return utf8Text;
  }
}

/**
 * 解析 Windows 计划任务运行态（兼容 PowerShell `Get-ScheduledTask` 纯英文枚举与 `schtasks /FO LIST /V` 中英文/GBK 输出）。
 * @param {string | Uint8Array | Buffer | null | undefined} rawOutput
 * @returns {{ running: boolean, state: 'running' | 'ready' | 'disabled' | 'queued' }}
 */
export function parseWindowsDaemonStatus(rawOutput) {
  const text = decodeWindowsCliOutput(rawOutput).trim();
  if (!text) return { running: false, state: 'ready' };

  // 1. PowerShell `(Get-ScheduledTask ...).State` 单行纯英文枚举值（零本地化编码风险）
  const singleLine = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (singleLine.length === 1 && !singleLine[0].includes(':') && !singleLine[0].includes('：')) {
    const token = singleLine[0].toLowerCase();
    if (token === 'running' || token === '正在运行') return { running: true, state: 'running' };
    if (token === 'disabled' || token === '已禁用') return { running: false, state: 'disabled' };
    if (token === 'queued' || token === '已排队') return { running: false, state: 'queued' };
    return { running: false, state: 'ready' };
  }

  // 2. `schtasks /FO LIST /V` 键值行：优先只解析 Status / Mode / 模式 / 状态 字段，防止备注/路径里的 "Running" 误判
  const lines = text.split(/\r?\n/);
  for (const line of lines) {
    const m = /^\s*(?:Status|State|Mode|Scheduled Task State|状态|模式)\s*[:：]\s*(.+?)\s*$/i.exec(line);
    if (!m) continue;
    const val = m[1].trim();
    if (/^(?:Running|正在运行)$/i.test(val)) return { running: true, state: 'running' };
    if (/^(?:Disabled|已禁用)$/i.test(val)) return { running: false, state: 'disabled' };
    if (/^(?:Queued|已排队)$/i.test(val)) return { running: false, state: 'queued' };
    if (/^(?:Ready|就绪|Could not start|未运行)$/i.test(val)) return { running: false, state: 'ready' };
  }

  // 3. 兼容极简或非标准单测模拟文本
  if (/\bRunning\b|正在运行/i.test(text)) {
    return { running: true, state: 'running' };
  }
  return { running: false, state: 'ready' };
}

/**
 * 判断内置 Sidecar 是否必须将 SSH 反向隧道托管权让渡给外部常驻守护进程，
 * 避免伴生 Sidecar（`companion`）与计划任务（`start-desktop-relay.ps1`）同时拉起两条 SSH 隧道争抢远端同一端口。
 * @param {{ externalRelayManaged?: boolean, bridgeMode?: string, daemonRunning?: boolean }} ctx
 * @returns {boolean}
 */
export function shouldDeferRelayToExternalDaemon(ctx = {}) {
  return Boolean(ctx.externalRelayManaged) || ctx.bridgeMode === 'external-daemon' || Boolean(ctx.daemonRunning);
}

/**
 * 判定当前占用移动桥固定端口（默认 28016）的 `/healthz` 响应归属，区分真正的外部常驻守护与重启残留的旧孤儿伴生桥：
 * - `'none'`：端口无响应或非 gemineko-hive 服务
 * - `'self'`：由本进程自身持有
 * - `'external-daemon'`：外部开机常驻守护（`externalDaemon: true` 或未声明 `companionBridge: true`）
 * - `'stale-companion'`：另一旧 Sidecar 伴生桥，且无主窗口连接或 `runtime-endpoint.json` 已指向本进程
 * - `'active-companion'`：另一仍连着桌面主窗口的活跃伴生桥
 * @param {object | null} probe
 * @param {{ currentPid?: number, runtimeEndpointPid?: number | null }} [ctx]
 * @returns {'none' | 'self' | 'external-daemon' | 'stale-companion' | 'active-companion'}
 */
export function classifyMobileBridgePortHolder(probe, ctx = {}) {
  if (!probe || typeof probe !== 'object' || probe.plugin !== 'gemineko-hive') {
    return 'none';
  }
  const currentPid = Number(ctx.currentPid ?? process.pid);
  const holderPid = Number(probe.pid);
  if (Number.isInteger(holderPid) && holderPid > 0 && holderPid === currentPid) {
    return 'self';
  }
  if (probe.externalDaemon === true || probe.companionBridge !== true) {
    return 'external-daemon';
  }
  const runtimeEndpointPid = Number(ctx.runtimeEndpointPid);
  const hostConnected = Boolean(probe.hostConnected) || Number(probe.hostClientCount) > 0;
  if (!hostConnected || (Number.isInteger(runtimeEndpointPid) && runtimeEndpointPid > 0 && runtimeEndpointPid === currentPid)) {
    return 'stale-companion';
  }
  return 'active-companion';
}

function constantTimeEquals(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || !a || !b) return false;
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  try {
    return timingSafeEqual(bufA, bufB);
  } catch {
    return false;
  }
}

function isLoopbackRemoteAddress(rawAddr) {
  const addr = String(rawAddr || '').trim().toLowerCase();
  return addr === '127.0.0.1' || addr === '::1' || addr === '::ffff:127.0.0.1';
}

function isPidAliveSafe(pid) {
  const num = Number(pid);
  if (!Number.isInteger(num) || num <= 0) return false;
  try {
    process.kill(num, 0);
    return true;
  } catch {
    return false;
  }
}

/**
 * 创建桌面直连桥接与远程中继管理器。
 * @param {object} [options]
 */
export function createMobileConnectManager(options = {}) {
  const homeDir = options.homeDir || os.homedir();
  const platform = options.platform || process.platform;
  const sidecarDataDir = options.sidecarDataDir
    ? path.resolve(options.sidecarDataDir)
    : path.join(homeDir, '.gemini', 'antigravity', 'sidecar_data', 'gemineko-hive');
  const repoRoot = options.repoRoot
    ? path.resolve(options.repoRoot)
    : path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..', '..');

  const connectConfigPath = options.connectConfigPath
    ? path.resolve(options.connectConfigPath)
    : path.join(sidecarDataDir, MOBILE_CONNECT_CONFIG_FILE);
  const relayConfigPath = options.relayConfigPath
    ? path.resolve(options.relayConfigPath)
    : path.join(sidecarDataDir, RELAY_CONFIG_FILE);
  const defaultKeyPath = options.defaultKeyPath
    ? path.resolve(options.defaultKeyPath)
    : path.join(sidecarDataDir, RELAY_KEY_FILE);

  const mobileBridge = options.mobileBridge || null;
  const getFallbackPort = typeof options.getFallbackPort === 'function' ? options.getFallbackPort : () => 0;
  const isFallbackLanBound = typeof options.isFallbackLanBound === 'function' ? options.isFallbackLanBound : () => false;
  const getHostClientCount = typeof options.getHostClientCount === 'function' ? options.getHostClientCount : () => 0;
  const currentPid = Number.isInteger(Number(options.currentPid)) && Number(options.currentPid) > 0
    ? Number(options.currentPid)
    : process.pid;
  const runtimeEndpointPath = options.runtimeEndpointPath
    ? path.resolve(options.runtimeEndpointPath)
    : path.join(sidecarDataDir, 'runtime-endpoint.json');
  const externalRelayManaged = options.externalRelayManaged !== undefined
    ? Boolean(options.externalRelayManaged)
    : String(process.env.GEMINEKO_EXTERNAL_RELAY_MANAGED || '').trim() === '1';
  const getServerVersion = typeof options.getServerVersion === 'function' ? options.getServerVersion : () => '1.2.4';
  const getNetworkInterfaces = typeof options.getNetworkInterfaces === 'function'
    ? options.getNetworkInterfaces
    : os.networkInterfaces;
  const spawnFn = typeof options.spawnFn === 'function' ? options.spawnFn : spawnChild;
  const execFileAsync = typeof options.execFileAsync === 'function' ? options.execFileAsync : execFileAsyncDefault;
  const fetchFn = typeof options.fetchFn === 'function'
    ? options.fetchFn
    : (typeof globalThis.fetch === 'function' ? globalThis.fetch.bind(globalThis) : null);
  const nowFn = typeof options.nowFn === 'function' ? options.nowFn : () => Date.now();

  const isTestEnv = Boolean(process.env.NODE_TEST_CONTEXT);
  const enableCompanionBridge = options.enableCompanionBridge !== undefined
    ? Boolean(options.enableCompanionBridge)
    : !isTestEnv;
  const enableRelayTunnel = options.enableRelayTunnel !== undefined
    ? Boolean(options.enableRelayTunnel)
    : !isTestEnv;

  function loadBridgeConfig() {
    const defaults = {
      bridgeEnabled: true,
      bridgePort: DEFAULT_BRIDGE_PORT,
      lanEnabled: true,
      autoStartRelay: true,
    };
    if (!fs.existsSync(connectConfigPath)) return defaults;
    try {
      const raw = JSON.parse(fs.readFileSync(connectConfigPath, 'utf8'));
      return {
        bridgeEnabled: raw?.bridgeEnabled !== false,
        bridgePort: clampPort(raw?.bridgePort, DEFAULT_BRIDGE_PORT),
        lanEnabled: raw?.lanEnabled !== false,
        autoStartRelay: raw?.autoStartRelay !== false,
      };
    } catch {
      return defaults;
    }
  }

  function saveBridgeConfig(cfg) {
    const normalized = {
      bridgeEnabled: cfg.bridgeEnabled !== false,
      bridgePort: clampPort(cfg.bridgePort, DEFAULT_BRIDGE_PORT),
      lanEnabled: cfg.lanEnabled !== false,
      autoStartRelay: cfg.autoStartRelay !== false,
    };
    writeFileAtomic(connectConfigPath, `${JSON.stringify(normalized, null, 2)}\n`);
    return normalized;
  }

  function loadRelayConfigInternal() {
    const defaults = {
      enabled: false,
      host: '',
      port: 22,
      username: 'ubuntu',
      remotePort: DEFAULT_BRIDGE_PORT,
      hostFingerprint: '',
      privateKeyPath: defaultKeyPath,
    };
    if (!fs.existsSync(relayConfigPath)) return defaults;
    try {
      const raw = JSON.parse(fs.readFileSync(relayConfigPath, 'utf8'));
      return {
        enabled: raw?.enabled !== false && Boolean(String(raw?.host || '').trim()),
        host: String(raw?.host || '').trim(),
        port: clampPort(raw?.port, 22),
        username: String(raw?.username || 'ubuntu').trim() || 'ubuntu',
        remotePort: clampPort(raw?.remotePort, DEFAULT_BRIDGE_PORT),
        hostFingerprint: String(raw?.hostFingerprint || '').trim(),
        privateKeyPath: raw?.privateKeyPath ? String(raw.privateKeyPath).trim() : defaultKeyPath,
      };
    } catch {
      return defaults;
    }
  }

  function saveRelayConfigInternal(cfg) {
    const normalized = {
      enabled: Boolean(cfg.enabled),
      host: String(cfg.host || '').trim(),
      port: clampPort(cfg.port, 22),
      username: String(cfg.username || 'ubuntu').trim() || 'ubuntu',
      remotePort: clampPort(cfg.remotePort, DEFAULT_BRIDGE_PORT),
      hostFingerprint: String(cfg.hostFingerprint || '').trim(),
      privateKeyPath: cfg.privateKeyPath ? String(cfg.privateKeyPath).trim() : defaultKeyPath,
      updatedAt: nowFn(),
    };
    writeFileAtomic(relayConfigPath, `${JSON.stringify(normalized, null, 2)}\n`);
    return normalized;
  }

  function readPublicKeyFor(keyPath) {
    const pubPath = `${keyPath}.pub`;
    if (!fs.existsSync(pubPath)) return '';
    try {
      return fs.readFileSync(pubPath, 'utf8').trim();
    } catch {
      return '';
    }
  }

  let bridgeConfig = loadBridgeConfig();
  let companionServer = null;
  let companionBoundPort = 0;
  let companionBoundHost = '';
  let bridgeMode = 'disabled'; // 'disabled' | 'companion' | 'external-daemon' | 'port-conflict' | 'stopped'
  let bridgeError = '';
  let staleCompanionDetected = false;
  let staleHolderPid = null;
  let closed = false;

  // SSH 隧道运行时状态
  let relayProc = null;
  let relayTimer = null;
  let relayState = 'stopped'; // 'stopped' | 'connecting' | 'connected' | 'reconnecting' | 'error' | 'external'
  let relayError = '';
  let relayBackoffSec = 2;
  let relayStartedAt = 0;
  let relayConnectedAt = 0;
  let relayManualStop = false;
  let relayExitChunks = [];
  let externalDaemonRunning = false;

  function isRelayExternallyManaged() {
    return shouldDeferRelayToExternalDaemon({
      externalRelayManaged,
      bridgeMode,
      daemonRunning: externalDaemonRunning,
    });
  }

  function reconcileRelayOwnership(daemonRunning) {
    externalDaemonRunning = Boolean(daemonRunning);
    const relayCfg = loadRelayConfigInternal();
    if (isRelayExternallyManaged()) {
      // 外部常驻守护已接管 SSH 反向隧道：立刻停掉 Sidecar 内置重复 SSH 进程与重连定时器，清除端口冲突红框
      stopRelayProcessOnly();
      relayState = relayCfg.enabled && relayCfg.host ? 'external' : 'stopped';
      relayError = '';
      return;
    }

    // 外部守护已停止：若此前处于 external 让渡态且配置允许自动中继，平滑由 Sidecar 接管
    if (
      relayState === 'external'
      && !relayManualStop
      && !closed
      && bridgeConfig.bridgeEnabled
      && bridgeConfig.autoStartRelay
      && relayCfg.enabled
      && relayCfg.host
    ) {
      spawnRelayTunnelNow();
    } else if (relayState === 'external') {
      relayState = 'stopped';
      relayError = '';
    }
  }

  function readRuntimeEndpointSafe() {
    try {
      if (!runtimeEndpointPath || !fs.existsSync(runtimeEndpointPath)) return null;
      const raw = JSON.parse(fs.readFileSync(runtimeEndpointPath, 'utf8'));
      if (!raw || typeof raw !== 'object') return null;
      return raw;
    } catch {
      return null;
    }
  }

  async function requestCompanionYield(port) {
    if (!fetchFn || !port) return false;
    const ep = readRuntimeEndpointSafe();
    const handoffToken = typeof ep?.token === 'string' ? ep.token.trim() : '';
    if (!handoffToken) return false;
    const ac = new AbortController();
    const timer = setTimeout(() => ac.abort(), 800);
    timer.unref?.();
    try {
      const res = await fetchFn(`http://127.0.0.1:${port}/_internal/companion/yield`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Companion-Handoff-Token': handoffToken,
        },
        body: JSON.stringify({ claimerPid: currentPid }),
        signal: ac.signal,
      });
      if (!res.ok) return false;
      const data = await res.json().catch(() => null);
      return Boolean(data?.ok && data?.yielded);
    } catch {
      return false;
    } finally {
      clearTimeout(timer);
    }
  }

  async function probeLocalHealthz(port) {
    if (!fetchFn || !port) return null;
    const ac = new AbortController();
    const timer = setTimeout(() => ac.abort(), 500);
    timer.unref?.();
    try {
      const res = await fetchFn(`http://127.0.0.1:${port}/healthz`, {
        method: 'GET',
        signal: ac.signal,
      });
      if (!res.ok) return null;
      const data = await res.json();
      if (data && data.plugin === 'gemineko-hive') {
        return data;
      }
      return null;
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  async function stopCompanionServer() {
    const srv = companionServer;
    companionServer = null;
    companionBoundPort = 0;
    companionBoundHost = '';
    if (!srv) return;
    await new Promise((resolve) => {
      try {
        srv.closeAllConnections?.();
        srv.close(() => resolve());
      } catch {
        resolve();
      }
    });
  }

  async function ensureCompanionBridge() {
    await stopCompanionServer();
    bridgeError = '';
    staleCompanionDetected = false;
    staleHolderPid = null;

    if (!bridgeConfig.bridgeEnabled) {
      bridgeMode = 'disabled';
      return getBridgeSnapshot();
    }

    const targetPort = clampPort(bridgeConfig.bridgePort, DEFAULT_BRIDGE_PORT);
    const primaryPort = clampPort(getFallbackPort(), 0);
    if (primaryPort > 0 && primaryPort === targetPort) {
      companionBoundPort = primaryPort;
      companionBoundHost = isFallbackLanBound() ? '0.0.0.0' : '127.0.0.1';
      bridgeMode = externalRelayManaged ? 'external-daemon' : 'companion';
      return getBridgeSnapshot();
    }

    if (!enableCompanionBridge || !mobileBridge) {
      bridgeMode = 'stopped';
      return getBridgeSnapshot();
    }

    // 在尝试绑定前先探测回环端口占用方：
    // 1. 真正的外部常驻守护（external-daemon）直接礼让；
    // 2. 重启残留的旧孤儿伴生桥（stale-companion）先发起认证和平让渡，释放端口后再接管，
    //    杜绝旧无主窗口 Sidecar 长期霸占 28016 导致手机直连落入空壳实例。
    const preProbe = await probeLocalHealthz(targetPort);
    if (preProbe) {
      const ep = readRuntimeEndpointSafe();
      const holderKind = classifyMobileBridgePortHolder(preProbe, {
        currentPid,
        runtimeEndpointPid: ep?.pid ?? null,
      });
      if (holderKind === 'stale-companion' && !externalRelayManaged) {
        const yielded = await requestCompanionYield(targetPort);
        if (!yielded) {
          staleCompanionDetected = true;
          staleHolderPid = Number(preProbe.pid) || null;
          bridgeMode = 'external-daemon';
          bridgeError = '';
          return getBridgeSnapshot();
        }
        // 等待旧伴生桥完成句柄释放
        await new Promise((r) => setTimeout(r, 80));
      } else {
        bridgeMode = 'external-daemon';
        bridgeError = '';
        return getBridgeSnapshot();
      }
    }

    const bindHost = bridgeConfig.lanEnabled ? '0.0.0.0' : '127.0.0.1';

    const createCompanionHttpServer = () => {
      const srv = createHttpServer(async (req, res) => {
        try {
          const urlObj = new URL(req.url || '/', 'http://127.0.0.1');
          if (req.method === 'GET' && urlObj.pathname === '/healthz') {
            const hostCount = Math.max(0, Math.trunc(Number(getHostClientCount() || 0)));
            const body = JSON.stringify({
              ok: true,
              plugin: 'gemineko-hive',
              version: getServerVersion(),
              sidecar: 'hive_board',
              companionBridge: !externalRelayManaged,
              externalDaemon: externalRelayManaged,
              pid: currentPid,
              hostClientCount: hostCount,
              hostConnected: hostCount > 0,
              acpTunnelSupported: true,
            });
            res.writeHead(200, {
              'Content-Type': 'application/json; charset=utf-8',
              'Cache-Control': 'no-store',
            });
            res.end(body);
            return;
          }
          // 仅限本机回环 + 共享 runtime-endpoint.json 令牌鉴权的伴生桥和平让渡通道
          if (req.method === 'POST' && urlObj.pathname === '/_internal/companion/yield') {
            if (externalRelayManaged || !isLoopbackRemoteAddress(req.socket?.remoteAddress)) {
              res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ ok: false, error: 'yield_forbidden' }));
              return;
            }
            const chunks = [];
            let size = 0;
            for await (const chunk of req) {
              size += chunk.length;
              if (size > 4096) break;
              chunks.push(chunk);
            }
            let bodyObj = {};
            try {
              const rawText = Buffer.concat(chunks).toString('utf8').trim();
              bodyObj = rawText ? JSON.parse(rawText) : {};
            } catch {
              bodyObj = {};
            }
            const claimerPid = Number(bodyObj?.claimerPid);
            const providedToken = String(req.headers['x-companion-handoff-token'] || '').trim();
            const ep = readRuntimeEndpointSafe();
            const expectedToken = typeof ep?.token === 'string' ? ep.token.trim() : '';
            const epPid = Number(ep?.pid);
            const hostCount = Math.max(0, Math.trunc(Number(getHostClientCount() || 0)));
            const isAuthorizedClaimer =
              constantTimeEquals(providedToken, expectedToken) &&
              Number.isInteger(claimerPid) &&
              claimerPid > 0 &&
              claimerPid !== currentPid &&
              claimerPid === epPid &&
              isPidAliveSafe(claimerPid);
            if (!isAuthorizedClaimer) {
              res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ ok: false, error: 'invalid_handoff_token' }));
              return;
            }
            if (hostCount > 0 && epPid !== claimerPid) {
              res.writeHead(409, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ ok: false, error: 'companion_still_active' }));
              return;
            }
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, yielded: true, previousPid: currentPid }));
            setTimeout(() => {
              stopRelayProcessOnly();
              void stopCompanionServer().then(() => {
                bridgeMode = 'external-daemon';
                bridgeError = '';
              });
            }, 15).unref?.();
            return;
          }
          if (urlObj.pathname.startsWith('/api/mobile/')) {
            const handled = await mobileBridge.handleRequest(req, res, urlObj);
            if (handled) return;
          }
          res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: false, error: 'Not found on mobile bridge listener' }));
        } catch (err) {
          if (!res.headersSent) {
            res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: false, error: err?.message || String(err) }));
          }
        }
      });

      srv.on('upgrade', (req, socket, head) => {
        try {
          socket.on('error', () => {});
          const urlObj = new URL(req.url || '/', 'http://127.0.0.1');
          if (urlObj.pathname !== '/api/mobile/acp/tunnel') {
            socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\nForbidden', () => {
              try { socket.destroy(); } catch {}
            });
            return;
          }
          mobileBridge.handleUpgrade(req, socket, head, urlObj);
        } catch {
          try { socket.destroy(); } catch {}
        }
      });
      return srv;
    };

    const tryBindOnce = async () => {
      const srv = createCompanionHttpServer();
      const listenOutcome = await new Promise((resolve) => {
        const onErr = (err) => resolve({ ok: false, err });
        srv.once('error', onErr);
        srv.listen(targetPort, bindHost, () => {
          srv.off('error', onErr);
          resolve({ ok: true });
        });
      });
      if (listenOutcome.ok) {
        return { ok: true, srv };
      }
      try { srv.close(); } catch {}
      return { ok: false, err: listenOutcome.err };
    };

    let bindResult = await tryBindOnce();
    if (!bindResult.ok && bindResult.err?.code === 'EADDRINUSE') {
      // 若刚刚发起和平让渡，短暂重试最多 3 次等待操作系统回收监听套接字
      for (let retry = 0; retry < 3 && !bindResult.ok && bindResult.err?.code === 'EADDRINUSE'; retry += 1) {
        await new Promise((r) => setTimeout(r, 80));
        bindResult = await tryBindOnce();
      }
    }

    if (bindResult.ok) {
      const srv = bindResult.srv;
      const addr = srv.address();
      companionServer = srv;
      companionBoundPort = typeof addr === 'object' && addr ? addr.port : targetPort;
      companionBoundHost = bindHost;
      bridgeMode = 'companion';
      return getBridgeSnapshot();
    }

    const err = bindResult.err;
    if (err?.code === 'EADDRINUSE') {
      const probe = await probeLocalHealthz(targetPort);
      if (probe) {
        const ep = readRuntimeEndpointSafe();
        const holderKind = classifyMobileBridgePortHolder(probe, {
          currentPid,
          runtimeEndpointPid: ep?.pid ?? null,
        });
        if (holderKind === 'stale-companion') {
          staleCompanionDetected = true;
          staleHolderPid = Number(probe.pid) || null;
        }
        bridgeMode = 'external-daemon';
        bridgeError = '';
        return getBridgeSnapshot();
      }
      bridgeMode = 'port-conflict';
      bridgeError = `端口 ${targetPort} 已被其他程序占用，请更换桥接端口或释放冲突进程`;
      return getBridgeSnapshot();
    }

    bridgeMode = 'port-conflict';
    bridgeError = err?.message || String(err);
    return getBridgeSnapshot();
  }

  function clearRelayTimer() {
    if (relayTimer) {
      clearTimeout(relayTimer);
      relayTimer = null;
    }
  }

  function stopRelayProcessOnly() {
    clearRelayTimer();
    const child = relayProc;
    relayProc = null;
    if (child && !child.killed) {
      try { child.kill(); } catch {}
    }
  }

  function spawnRelayTunnelNow() {
    if (closed) return;
    clearRelayTimer();

    if (isRelayExternallyManaged()) {
      stopRelayProcessOnly();
      const relayCfg = loadRelayConfigInternal();
      relayState = relayCfg.enabled && relayCfg.host ? 'external' : 'stopped';
      relayError = '';
      return;
    }

    const relayCfg = loadRelayConfigInternal();
    if (!relayCfg.enabled || !relayCfg.host) {
      relayState = 'stopped';
      relayError = '';
      return;
    }
    if (!isValidRelayHost(relayCfg.host) || !isValidRelayUsername(relayCfg.username)) {
      relayState = 'error';
      relayError = '中继服务器地址或用户名格式不合法';
      return;
    }
    if (!fs.existsSync(relayCfg.privateKeyPath)) {
      relayState = 'error';
      relayError = '未找到中继专用私钥，请先点击「生成专用密钥」并部署公钥到服务器';
      return;
    }
    if (!enableRelayTunnel) {
      relayState = 'stopped';
      return;
    }

    const localPort = getEffectiveBridgePort();
    if (!localPort) {
      relayState = 'error';
      relayError = '本地桌面桥接端口未就绪';
      return;
    }

    relayManualStop = false;
    relayState = 'connecting';
    relayError = '';
    relayExitChunks = [];
    relayStartedAt = nowFn();
    relayConnectedAt = 0;

    const sshArgs = [
      '-N',
      '-T',
      '-o', 'BatchMode=yes',
      '-o', 'ExitOnForwardFailure=yes',
      '-o', 'ServerAliveInterval=15',
      '-o', 'ServerAliveCountMax=3',
      '-o', 'TCPKeepAlive=yes',
      '-o', 'StrictHostKeyChecking=accept-new',
      '-i', relayCfg.privateKeyPath,
      '-p', String(relayCfg.port),
      '-R', `127.0.0.1:${relayCfg.remotePort}:127.0.0.1:${localPort}`,
      `${relayCfg.username}@${relayCfg.host}`,
    ];

    let child;
    try {
      child = spawnFn('ssh', sshArgs, {
        shell: false,
        windowsHide: true,
        stdio: ['ignore', 'ignore', 'pipe'],
      });
    } catch (err) {
      relayState = 'error';
      relayError = err?.message || String(err);
      return;
    }

    relayProc = child;
    child.stderr?.on('data', (chunk) => {
      relayExitChunks.push(chunk.toString('utf8'));
      if (relayExitChunks.length > 20) relayExitChunks.shift();
    });

    // 若连接在 2.5 秒内未提前报错退出，则认为反向转发握手建立成功
    const healthyMarkTimer = setTimeout(() => {
      if (relayProc === child && !relayManualStop && relayState === 'connecting') {
        relayState = 'connected';
        relayConnectedAt = nowFn();
        relayError = '';
      }
    }, 2500);
    healthyMarkTimer.unref?.();

    child.once('error', (err) => {
      clearTimeout(healthyMarkTimer);
      if (relayProc === child) relayProc = null;
      if (relayManualStop || closed) return;
      relayState = 'error';
      relayError = err?.message || String(err);
    });

    child.once('exit', (code) => {
      clearTimeout(healthyMarkTimer);
      if (relayProc === child) relayProc = null;
      if (relayManualStop || closed) {
        relayState = 'stopped';
        return;
      }

      const elapsedMs = nowFn() - relayStartedAt;
      if (elapsedMs > 60_000) {
        relayBackoffSec = 2;
      } else {
        relayBackoffSec = Math.min(30, relayBackoffSec * 2);
      }

      const stderrSummary = summarizeStderr(relayExitChunks.join('\n'));
      relayState = 'reconnecting';
      relayError = stderrSummary || `SSH 隧道退出 (exit=${code ?? 'null'})，${relayBackoffSec}s 后重连`;

      relayTimer = setTimeout(() => {
        relayTimer = null;
        if (!relayManualStop && !closed) {
          spawnRelayTunnelNow();
        }
      }, relayBackoffSec * 1000);
      relayTimer.unref?.();
    });
  }

  function disconnectRelay() {
    relayManualStop = true;
    stopRelayProcessOnly();
    if (isRelayExternallyManaged()) {
      const current = loadRelayConfigInternal();
      if (current.enabled) {
        saveRelayConfigInternal({ ...current, enabled: false });
      }
      relayState = 'stopped';
      relayError = '';
      relayConnectedAt = 0;
      return;
    }
    relayState = 'stopped';
    relayError = '';
    relayConnectedAt = 0;
  }

  function connectRelay() {
    relayBackoffSec = 2;
    stopRelayProcessOnly();
    if (isRelayExternallyManaged()) {
      const current = loadRelayConfigInternal();
      saveRelayConfigInternal({ ...current, enabled: Boolean(current.host) });
      relayState = current.host ? 'external' : 'stopped';
      relayError = '';
      return;
    }
    spawnRelayTunnelNow();
  }

  function reconnectRelay() {
    if (isRelayExternallyManaged()) {
      const current = loadRelayConfigInternal();
      saveRelayConfigInternal({ ...current, enabled: Boolean(current.host) });
      relayState = current.host ? 'external' : 'stopped';
      relayError = '';
      return;
    }
    disconnectRelay();
    connectRelay();
  }

  function getEffectiveBridgePort() {
    if (bridgeMode === 'companion' && companionBoundPort > 0) {
      return companionBoundPort;
    }
    if (bridgeMode === 'external-daemon') {
      return clampPort(bridgeConfig.bridgePort, DEFAULT_BRIDGE_PORT);
    }
    return clampPort(getFallbackPort(), 0);
  }

  function isEffectiveLanBound() {
    if (bridgeMode === 'companion') {
      return Boolean(bridgeConfig.lanEnabled);
    }
    if (bridgeMode === 'external-daemon') {
      return Boolean(bridgeConfig.lanEnabled);
    }
    return false;
  }

  function getBridgeSnapshot() {
    const effectivePort = getEffectiveBridgePort();
    const lanIps = discoverLanIpv4List(getNetworkInterfaces);
    const hosts = lanIps.length > 0 ? lanIps : ['127.0.0.1'];
    const lanUrls = effectivePort > 0 ? hosts.map((ip) => `http://${ip}:${effectivePort}`) : [];
    return {
      enabled: bridgeConfig.bridgeEnabled,
      port: bridgeConfig.bridgePort,
      effectivePort,
      lanEnabled: bridgeConfig.lanEnabled,
      autoStartRelay: bridgeConfig.autoStartRelay,
      mode: bridgeMode,
      active: bridgeMode === 'companion' || bridgeMode === 'external-daemon',
      error: bridgeError,
      staleCompanionDetected,
      ...(staleHolderPid ? { holderPid: staleHolderPid } : {}),
      lanIps,
      lanUrls,
    };
  }

  function getRelaySnapshot() {
    const cfg = loadRelayConfigInternal();
    const hasPrivateKey = fs.existsSync(cfg.privateKeyPath);
    const publicKey = readPublicKeyFor(cfg.privateKeyPath);
    const effectiveState = isRelayExternallyManaged()
      ? (cfg.enabled && cfg.host ? 'external' : 'stopped')
      : relayState;
    return {
      enabled: cfg.enabled,
      host: cfg.host,
      port: cfg.port,
      username: cfg.username,
      remotePort: cfg.remotePort,
      hostFingerprint: cfg.hostFingerprint,
      privateKeyPath: cfg.privateKeyPath,
      hasPrivateKey,
      publicKey,
      deployCommand: publicKey ? buildServerDeployCommand({ publicKey, remotePort: cfg.remotePort }) : '',
      state: effectiveState,
      error: effectiveState === 'external' ? '' : relayError,
      connectedAt: relayConnectedAt || null,
    };
  }

  async function updateBridgeConfig(patch = {}) {
    const next = {
      bridgeEnabled: typeof patch.bridgeEnabled === 'boolean' ? patch.bridgeEnabled : bridgeConfig.bridgeEnabled,
      bridgePort: patch.bridgePort !== undefined ? clampPort(patch.bridgePort, bridgeConfig.bridgePort) : bridgeConfig.bridgePort,
      lanEnabled: typeof patch.lanEnabled === 'boolean' ? patch.lanEnabled : bridgeConfig.lanEnabled,
      autoStartRelay: typeof patch.autoStartRelay === 'boolean' ? patch.autoStartRelay : bridgeConfig.autoStartRelay,
    };
    bridgeConfig = saveBridgeConfig(next);
    await ensureCompanionBridge();
    if (!isRelayExternallyManaged()) {
      const relayCfg = loadRelayConfigInternal();
      if (bridgeConfig.bridgeEnabled && bridgeConfig.autoStartRelay && relayCfg.enabled && relayCfg.host) {
        reconnectRelay();
      } else if (!bridgeConfig.bridgeEnabled) {
        disconnectRelay();
      }
    }
    return getStatus();
  }

  async function updateRelayConfig(patch = {}) {
    const current = loadRelayConfigInternal();
    const nextHost = patch.host !== undefined ? String(patch.host || '').trim() : current.host;
    const nextUser = patch.username !== undefined ? (String(patch.username || '').trim() || 'ubuntu') : current.username;
    const nextFp = patch.hostFingerprint !== undefined ? String(patch.hostFingerprint || '').trim() : current.hostFingerprint;
    const nextEnabled = typeof patch.enabled === 'boolean' ? patch.enabled : current.enabled;
    const nextPort = patch.port !== undefined ? clampPort(patch.port, current.port) : current.port;
    const nextRemotePort = patch.remotePort !== undefined ? clampPort(patch.remotePort, current.remotePort) : current.remotePort;

    if (nextHost && !isValidRelayHost(nextHost)) {
      throw Object.assign(new Error('服务器地址包含非法字符'), { statusCode: 400 });
    }
    if (!isValidRelayUsername(nextUser)) {
      throw Object.assign(new Error('SSH 用户名仅支持字母、数字、点、下划线与连字符'), { statusCode: 400 });
    }
    if (!isValidHostFingerprint(nextFp)) {
      throw Object.assign(new Error('服务器指纹格式应为 SHA256:... 或留空'), { statusCode: 400 });
    }

    const saved = saveRelayConfigInternal({
      enabled: nextEnabled,
      host: nextHost,
      port: nextPort,
      username: nextUser,
      remotePort: nextRemotePort,
      hostFingerprint: nextFp,
      privateKeyPath: current.privateKeyPath,
    });

    if (!isRelayExternallyManaged()) {
      if (saved.enabled && saved.host) {
        connectRelay();
      } else {
        disconnectRelay();
      }
    }
    return getStatus();
  }

  async function generateRelayKeypair({ force = false } = {}) {
    const cfg = loadRelayConfigInternal();
    const keyPath = cfg.privateKeyPath || defaultKeyPath;
    const pubPath = `${keyPath}.pub`;
    fs.mkdirSync(path.dirname(keyPath), { recursive: true });

    if (!force && fs.existsSync(keyPath) && fs.existsSync(pubPath)) {
      return getRelaySnapshot();
    }

    if (force) {
      try { if (fs.existsSync(keyPath)) fs.unlinkSync(keyPath); } catch {}
      try { if (fs.existsSync(pubPath)) fs.unlinkSync(pubPath); } catch {}
    }

    await execFileAsync(
      'ssh-keygen',
      ['-t', 'ed25519', '-N', '', '-C', 'gemineko-mobile-relay', '-f', keyPath],
      { windowsHide: true, timeout: 10_000 },
    );
    return getRelaySnapshot();
  }

  async function probeHostFingerprint(rawHost, rawPort = 22) {
    const host = String(rawHost || '').trim();
    const port = clampPort(rawPort, 22);
    if (!isValidRelayHost(host)) {
      throw Object.assign(new Error('请先输入合法的服务器 IP 或域名'), { statusCode: 400 });
    }

    const scanRes = await execFileAsync(
      'ssh-keyscan',
      ['-T', '5', '-p', String(port), '-t', 'ed25519,rsa', host],
      { windowsHide: true, timeout: 8000 },
    );
    const lines = String(scanRes?.stdout || '')
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith('#'));
    if (lines.length === 0) {
      throw Object.assign(new Error('未能从目标服务器获取到 SSH 公钥，请检查主机地址、端口或防火墙'), { statusCode: 502 });
    }

    // 优先选取 ed25519 指纹
    const preferred = lines.find((l) => l.includes('ssh-ed25519')) || lines[0];
    const tmpPub = path.join(sidecarDataDir, `.tmp_keyscan_${process.pid}_${Date.now()}.pub`);
    fs.mkdirSync(sidecarDataDir, { recursive: true });
    fs.writeFileSync(tmpPub, `${preferred}\n`, 'utf8');
    try {
      const fpRes = await execFileAsync('ssh-keygen', ['-lf', tmpPub], { windowsHide: true, timeout: 5000 });
      const m = /(SHA256:[A-Za-z0-9+/=]+)/.exec(String(fpRes?.stdout || ''));
      if (!m) {
        throw Object.assign(new Error('解析服务器 SSH 指纹失败'), { statusCode: 502 });
      }
      return { ok: true, host, port, fingerprint: m[1] };
    } finally {
      try { fs.unlinkSync(tmpPub); } catch {}
    }
  }

  async function getDaemonStatus() {
    if (platform !== 'win32') {
      return { supported: false, installed: false, running: false, state: 'unsupported', taskName: WINDOWS_DAEMON_TASK_NAME };
    }
    const scriptPath = path.join(repoRoot, 'scripts', 'start-desktop-relay.ps1');

    // 优先通过 PowerShell Get-ScheduledTask 读取结构化纯英文枚举态（彻底绕开中文 Windows schtasks 的 GBK 编码乱码）
    try {
      const psRes = await execFileAsync(
        'pwsh',
        [
          '-NoLogo',
          '-NoProfile',
          '-NonInteractive',
          '-Command',
          `$t = Get-ScheduledTask -TaskName '${WINDOWS_DAEMON_TASK_NAME}' -ErrorAction SilentlyContinue; if ($null -eq $t) { '__NOT_FOUND__' } else { $t.State.ToString() }`,
        ],
        { windowsHide: true, timeout: 5000 },
      );
      const out = decodeWindowsCliOutput(psRes?.stdout).trim();
      if (out === '__NOT_FOUND__') {
        return {
          supported: true,
          installed: false,
          running: false,
          state: 'not-installed',
          taskName: WINDOWS_DAEMON_TASK_NAME,
          scriptPath,
        };
      }
      if (out) {
        const parsed = parseWindowsDaemonStatus(out);
        return {
          supported: true,
          installed: true,
          running: parsed.running,
          state: parsed.state,
          taskName: WINDOWS_DAEMON_TASK_NAME,
          scriptPath,
        };
      }
    } catch {
      // pwsh 不可用或测试环境未 mock pwsh 时平滑回退到 schtasks + GBK/UTF-8 兼容解析
    }

    try {
      const { stdout } = await execFileAsync(
        'schtasks',
        ['/Query', '/TN', WINDOWS_DAEMON_TASK_NAME, '/FO', 'LIST', '/V'],
        { encoding: 'buffer', windowsHide: true, timeout: 5000 },
      );
      const parsed = parseWindowsDaemonStatus(stdout);
      return {
        supported: true,
        installed: true,
        running: parsed.running,
        state: parsed.state,
        taskName: WINDOWS_DAEMON_TASK_NAME,
        scriptPath,
      };
    } catch {
      return {
        supported: true,
        installed: false,
        running: false,
        state: 'not-installed',
        taskName: WINDOWS_DAEMON_TASK_NAME,
        scriptPath,
      };
    }
  }

  async function waitForExternalDaemonReady(maxWaitMs = 3000) {
    const deadline = Date.now() + maxWaitMs;
    const targetPort = clampPort(bridgeConfig.bridgePort, DEFAULT_BRIDGE_PORT);
    while (Date.now() < deadline) {
      const [probe, daemon] = await Promise.all([
        probeLocalHealthz(targetPort).catch(() => null),
        getDaemonStatus().catch(() => ({ running: false })),
      ]);
      if (probe || daemon.running) {
        return { probe, daemon };
      }
      await new Promise((r) => setTimeout(r, 300));
    }
    return { probe: null, daemon: await getDaemonStatus().catch(() => ({ running: false })) };
  }

  async function cleanupOrphanRelayProcesses() {
    if (platform !== 'win32') return;
    const keyMarker = path.basename(loadRelayConfigInternal().privateKeyPath || defaultKeyPath).replace(/'/g, "''");
    const psExpr = [
      `$procs = Get-CimInstance Win32_Process -ErrorAction SilentlyContinue | Where-Object { ($_.Name -ieq 'pwsh.exe' -and $_.CommandLine -like '*start-desktop-relay.ps1*') -or ($_.Name -ieq 'ssh.exe' -and $_.CommandLine -like '*${keyMarker}*') };`,
      `foreach ($p in $procs) { try { Stop-Process -Id $p.ProcessId -Force -ErrorAction SilentlyContinue } catch {} }`,
    ].join(' ');
    try {
      await execFileAsync(
        'pwsh',
        ['-NoLogo', '-NoProfile', '-NonInteractive', '-Command', psExpr],
        { windowsHide: true, timeout: 6000 },
      );
    } catch {}
  }

  async function installDaemon() {
    if (platform !== 'win32') {
      throw Object.assign(new Error('当前系统暂不支持 Windows 计划任务守护'), { statusCode: 400 });
    }
    const scriptPath = path.join(repoRoot, 'scripts', 'start-desktop-relay.ps1');
    if (!fs.existsSync(scriptPath)) {
      throw Object.assign(new Error(`缺少守护脚本：${scriptPath}`), { statusCode: 404 });
    }

    // 用 PowerShell Register-ScheduledTask 创建登录自启且无黑框的计划任务
    const psExpr = [
      `$action = New-ScheduledTaskAction -Execute 'pwsh.exe' -Argument '-NoLogo -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "${scriptPath.replace(/'/g, "''")}"' -WorkingDirectory '${repoRoot.replace(/'/g, "''")}';`,
      `$trigger = New-ScheduledTaskTrigger -AtLogOn;`,
      `$settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit (New-TimeSpan -Days 0) -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 1) -MultipleInstances IgnoreNew;`,
      `Register-ScheduledTask -TaskName '${WINDOWS_DAEMON_TASK_NAME}' -Action $action -Trigger $trigger -Settings $settings -Description 'Gemineko Hive 桌面直连桥接与零暴露中继守护' -Force | Out-Null;`,
      `Start-ScheduledTask -TaskName '${WINDOWS_DAEMON_TASK_NAME}'`,
    ].join(' ');

    // 外部守护启动前先让步，避免与当前 Sidecar 伴生端口与远端 SSH 端口争抢
    await stopCompanionServer();
    stopRelayProcessOnly();

    await execFileAsync(
      'pwsh',
      ['-NoLogo', '-NoProfile', '-NonInteractive', '-Command', psExpr],
      { windowsHide: true, timeout: 15_000 },
    );

    const { daemon } = await waitForExternalDaemonReady(3000);
    await ensureCompanionBridge();
    reconcileRelayOwnership(daemon.running);
    return getStatus();
  }

  async function uninstallDaemon() {
    if (platform !== 'win32') {
      throw Object.assign(new Error('当前系统暂不支持 Windows 计划任务守护'), { statusCode: 400 });
    }
    try {
      await execFileAsync('schtasks', ['/End', '/TN', WINDOWS_DAEMON_TASK_NAME], { windowsHide: true, timeout: 5000 });
    } catch {}
    await cleanupOrphanRelayProcesses();
    try {
      await execFileAsync('schtasks', ['/Delete', '/TN', WINDOWS_DAEMON_TASK_NAME, '/F'], { windowsHide: true, timeout: 8000 });
    } catch {}
    await new Promise((r) => setTimeout(r, 400));
    externalDaemonRunning = false;
    await ensureCompanionBridge();
    if (!isRelayExternallyManaged() && bridgeMode === 'companion' && bridgeConfig.autoStartRelay) {
      const relayCfg = loadRelayConfigInternal();
      if (relayCfg.enabled && relayCfg.host) connectRelay();
    }
    return getStatus();
  }

  async function startDaemon() {
    if (platform !== 'win32') {
      throw Object.assign(new Error('当前系统暂不支持 Windows 计划任务守护'), { statusCode: 400 });
    }
    await stopCompanionServer();
    stopRelayProcessOnly();
    await execFileAsync('schtasks', ['/Run', '/TN', WINDOWS_DAEMON_TASK_NAME], { windowsHide: true, timeout: 8000 });
    const { daemon } = await waitForExternalDaemonReady(3000);
    await ensureCompanionBridge();
    reconcileRelayOwnership(daemon.running);
    return getStatus();
  }

  async function stopDaemon() {
    if (platform !== 'win32') {
      throw Object.assign(new Error('当前系统暂不支持 Windows 计划任务守护'), { statusCode: 400 });
    }
    try {
      await execFileAsync('schtasks', ['/End', '/TN', WINDOWS_DAEMON_TASK_NAME], { windowsHide: true, timeout: 8000 });
    } catch {}
    await cleanupOrphanRelayProcesses();
    await new Promise((r) => setTimeout(r, 400));
    externalDaemonRunning = false;
    await ensureCompanionBridge();
    reconcileRelayOwnership(false);
    return getStatus();
  }

  async function proxyLocalMobileRequest(method, pathname, bodyObj = null) {
    if (!fetchFn) {
      throw Object.assign(new Error('Fetch runtime unavailable'), { statusCode: 500 });
    }
    const targetPort = getEffectiveBridgePort();
    if (!targetPort) {
      throw Object.assign(new Error('桌面移动桥端口未就绪'), { statusCode: 503 });
    }
    const upper = String(method || 'GET').toUpperCase();
    const res = await fetchFn(`http://127.0.0.1:${targetPort}${pathname}`, {
      method: upper,
      headers: {
        'Content-Type': 'application/json',
      },
      ...(['POST', 'PUT', 'PATCH', 'DELETE'].includes(upper) ? { body: JSON.stringify(bodyObj || {}) } : {}),
    });
    const text = await res.text();
    let json = {};
    try {
      json = JSON.parse(text);
    } catch {
      json = { ok: false, error: text || `HTTP ${res.status}` };
    }
    return { status: res.status, json };
  }

  async function getStatus() {
    const [daemon, devicesRes] = await Promise.all([
      getDaemonStatus(),
      proxyLocalMobileRequest('GET', '/api/mobile/pair/devices').catch(() => ({
        status: 503,
        json: { ok: false, devices: [] },
      })),
    ]);
    reconcileRelayOwnership(daemon.running);
    return {
      ok: true,
      bridge: getBridgeSnapshot(),
      relay: getRelaySnapshot(),
      daemon,
      devices: Array.isArray(devicesRes?.json?.devices) ? devicesRes.json.devices : [],
    };
  }

  async function start() {
    await ensureCompanionBridge();
    const daemon = await getDaemonStatus().catch(() => ({ running: false }));
    reconcileRelayOwnership(daemon.running);
    if (!isRelayExternallyManaged() && bridgeConfig.bridgeEnabled && bridgeConfig.autoStartRelay) {
      const relayCfg = loadRelayConfigInternal();
      if (relayCfg.enabled && relayCfg.host) {
        connectRelay();
      }
    }
    return getStatus();
  }

  async function close() {
    closed = true;
    relayManualStop = true;
    stopRelayProcessOnly();
    await stopCompanionServer();
  }

  return {
    start,
    close,
    getStatus,
    getBridgeSnapshot,
    getRelaySnapshot,
    getEffectiveBridgePort,
    isEffectiveLanBound,
    updateBridgeConfig,
    updateRelayConfig,
    generateRelayKeypair,
    probeHostFingerprint,
    connectRelay,
    disconnectRelay,
    reconnectRelay,
    getDaemonStatus,
    installDaemon,
    uninstallDaemon,
    startDaemon,
    stopDaemon,
    proxyLocalMobileRequest,
  };
}
