/**
 * @file Gemineko Hive · 桌面直连桥接与远程服务器零暴露 SSH 反向中继统一管理器。
 * 职责：
 * 1. 维护持久化配置 `mobile-connect-config.json` 与共享中继配置 `relay-config.json`（与 `desktop-control.mjs` 共用，绝不暴露私钥 PEM 给前端 UI）；
 * 2. 在侧边栏 Sidecar 内自动拉起固定端口（默认 28016）的伴生移动桥 HTTP/WebSocket 监听器，优雅兼容外部开机常驻守护（`external-daemon`）；
 * 3. 内置管理远程服务器 SSH 反向隧道子进程（指数退避自动重连）、Ed25519 密钥对生成、服务器指纹探测与一键部署指令生成；
 * 4. 管理 Windows 开机常驻守护（`GeminekoHiveDesktopBridge` 计划任务），确保关闭 Antigravity 或重启后手机端仍可直连与远程唤醒。
 */

import { execFile as execFileCb, spawn as spawnChild } from 'node:child_process';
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
  const externalRelayManaged = options.externalRelayManaged !== undefined
    ? Boolean(options.externalRelayManaged)
    : String(process.env.GEMINEKO_EXTERNAL_RELAY_MANAGED || '').trim() === '1';
  const getServerVersion = typeof options.getServerVersion === 'function' ? options.getServerVersion : () => '1.2.1';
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

    // 在尝试绑定前先探测回环端口是否已有外部守护进程监听，防止 Windows 下 0.0.0.0 与 127.0.0.1 重叠绑定
    const preProbe = await probeLocalHealthz(targetPort);
    if (preProbe) {
      bridgeMode = 'external-daemon';
      bridgeError = '';
      return getBridgeSnapshot();
    }

    const bindHost = bridgeConfig.lanEnabled ? '0.0.0.0' : '127.0.0.1';

    const srv = createHttpServer(async (req, res) => {
      try {
        const urlObj = new URL(req.url || '/', 'http://127.0.0.1');
        if (req.method === 'GET' && urlObj.pathname === '/healthz') {
          const body = JSON.stringify({
            ok: true,
            plugin: 'gemineko-hive',
            version: getServerVersion(),
            sidecar: 'hive_board',
            companionBridge: true,
            acpTunnelSupported: true,
          });
          res.writeHead(200, {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'no-store',
          });
          res.end(body);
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

    const listenOutcome = await new Promise((resolve) => {
      const onErr = (err) => resolve({ ok: false, err });
      srv.once('error', onErr);
      srv.listen(targetPort, bindHost, () => {
        srv.off('error', onErr);
        resolve({ ok: true });
      });
    });

    if (listenOutcome.ok) {
      const addr = srv.address();
      companionServer = srv;
      companionBoundPort = typeof addr === 'object' && addr ? addr.port : targetPort;
      companionBoundHost = bindHost;
      bridgeMode = 'companion';
      return getBridgeSnapshot();
    }

    try { srv.close(); } catch {}
    const err = listenOutcome.err;
    if (err?.code === 'EADDRINUSE') {
      const probe = await probeLocalHealthz(targetPort);
      if (probe) {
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

    if (bridgeMode === 'external-daemon') {
      relayState = 'external';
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
    if (bridgeMode === 'external-daemon') {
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
    if (bridgeMode === 'external-daemon') {
      const current = loadRelayConfigInternal();
      saveRelayConfigInternal({ ...current, enabled: Boolean(current.host) });
      relayState = 'external';
      relayError = '';
      return;
    }
    spawnRelayTunnelNow();
  }

  function reconnectRelay() {
    if (bridgeMode === 'external-daemon') {
      const current = loadRelayConfigInternal();
      saveRelayConfigInternal({ ...current, enabled: Boolean(current.host) });
      relayState = 'external';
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
      lanIps,
      lanUrls,
    };
  }

  function getRelaySnapshot() {
    const cfg = loadRelayConfigInternal();
    const hasPrivateKey = fs.existsSync(cfg.privateKeyPath);
    const publicKey = readPublicKeyFor(cfg.privateKeyPath);
    const effectiveState = bridgeMode === 'external-daemon' && cfg.enabled && cfg.host
      ? 'external'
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
    if (bridgeMode !== 'external-daemon') {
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

    if (bridgeMode !== 'external-daemon') {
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
    try {
      const { stdout } = await execFileAsync(
        'schtasks',
        ['/Query', '/TN', WINDOWS_DAEMON_TASK_NAME, '/FO', 'LIST', '/V'],
        { windowsHide: true, timeout: 5000 },
      );
      const text = String(stdout || '');
      const isRunning = /Running|正在运行/i.test(text);
      return {
        supported: true,
        installed: true,
        running: isRunning,
        state: isRunning ? 'running' : 'ready',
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

    await execFileAsync(
      'pwsh',
      ['-NoLogo', '-NoProfile', '-NonInteractive', '-Command', psExpr],
      { windowsHide: true, timeout: 15_000 },
    );

    // 外部守护启动后让步，避免与当前 Sidecar 伴生端口争抢
    await stopCompanionServer();
    stopRelayProcessOnly();
    await new Promise((r) => setTimeout(r, 900));
    await ensureCompanionBridge();
    return getStatus();
  }

  async function uninstallDaemon() {
    if (platform !== 'win32') {
      throw Object.assign(new Error('当前系统暂不支持 Windows 计划任务守护'), { statusCode: 400 });
    }
    try {
      await execFileAsync('schtasks', ['/End', '/TN', WINDOWS_DAEMON_TASK_NAME], { windowsHide: true, timeout: 5000 });
    } catch {}
    try {
      await execFileAsync('schtasks', ['/Delete', '/TN', WINDOWS_DAEMON_TASK_NAME, '/F'], { windowsHide: true, timeout: 8000 });
    } catch {}
    await new Promise((r) => setTimeout(r, 400));
    await ensureCompanionBridge();
    if (bridgeMode === 'companion' && bridgeConfig.autoStartRelay) {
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
    await new Promise((r) => setTimeout(r, 900));
    await ensureCompanionBridge();
    return getStatus();
  }

  async function stopDaemon() {
    if (platform !== 'win32') {
      throw Object.assign(new Error('当前系统暂不支持 Windows 计划任务守护'), { statusCode: 400 });
    }
    try {
      await execFileAsync('schtasks', ['/End', '/TN', WINDOWS_DAEMON_TASK_NAME], { windowsHide: true, timeout: 8000 });
    } catch {}
    await new Promise((r) => setTimeout(r, 400));
    await ensureCompanionBridge();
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
    if (!externalRelayManaged && bridgeMode !== 'external-daemon' && bridgeConfig.bridgeEnabled && bridgeConfig.autoStartRelay) {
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
