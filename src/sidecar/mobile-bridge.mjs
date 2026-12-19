/**
 * @file Gemineko Hive · 桌面端移动桥（/api/mobile/*）高内聚模块（零外部依赖）。
 * 负责：
 * 1. 本机受限一次性 6 位配对码签发、防爆破令牌交换、256-bit Bearer Token 恒定时间鉴权与设备吊销；
 * 2. 独立移动 SSE 连接池（上限 16、20s 心跳、与桌面 sseClients 彻底隔离）；
 * 3. 只读脱敏状态摘要（绝不触碰任何 OAuth / Keyring / Cookie / 上游凭据）；
 * 4. 主题（GHIVE1:）、17 槽位控件（GWIDGET1:）、开放资源与彩蛋图鉴双向同步；
 * 5. 支持 mtime+size 缓存的资产清单扫描与 HTTP 206 Partial Content (Range) / 416 / ETag 高速局域网分发。
 */

import { spawn as spawnChild } from 'node:child_process';
import { createHash, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  ACHIEVEMENT_CATALOG,
  ALLOWED_ACHIEVEMENT_IDS,
  collectUnlockedRewards,
} from '../theme/achievement-catalog.mjs';
import {
  ALLOWED_EASTER_EGG_IDS,
  ALLOWED_VOICE_ROLES,
  PUBLIC_EASTER_EGG_IDS,
} from '../theme/host-theme-config.mjs';

/**
 * 从会话 transcript.jsonl 尾部提取通过 `invoke_subagent` 派发的子代理列表（用于手机端 Swarm 面板聚合展示）。
 *
 * - 依据 `invoke_subagent` 的 `Role` / `Model` / `Prompt` 参数与返回结果中的 `conversationId` 建立子代理条目；
 * - 若后续日志已出现 `sender=<conversationId>` 回传消息，则状态判为 `done`，否则为 `working`；
 * - 纯函数、零异常、结果去重并按最近顺序截断。
 */
export function extractSubagentMembersFromTranscript(transcriptText = '', maxMembers = 12) {
  if (typeof transcriptText !== 'string' || !transcriptText.trim()) return [];
  const lines = transcriptText.split(/\r?\n/);
  const completedSenders = new Set();
  const byKey = new Map();
  const pendingCalls = new Map();

  for (let i = 0; i < lines.length; i += 1) {
    const raw = lines[i].trim();
    if (!raw) continue;
    const senderMatches = raw.matchAll(/sender=([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/gi);
    for (const m of senderMatches) {
      completedSenders.add(String(m[1]).toLowerCase());
    }
    let row = null;
    try {
      row = JSON.parse(raw);
    } catch {
      continue;
    }
    const calls = Array.isArray(row?.toolCalls)
      ? row.toolCalls
      : Array.isArray(row?.plannerResponse?.toolCalls)
        ? row.plannerResponse.toolCalls
        : row?.toolCall
          ? [row.toolCall]
          : [];
    for (const tc of calls) {
      const name = String(tc?.name || tc?.function?.name || '').trim();
      if (name !== 'invoke_subagent') continue;
      let args = tc?.args || tc?.arguments || tc?.argumentsJson || {};
      if (typeof args === 'string') {
        try {
          args = JSON.parse(args);
        } catch {
          args = {};
        }
      }
      const role = String(args?.Role || args?.role || 'Subagent').trim().slice(0, 64) || 'Subagent';
      const model = String(args?.Model || args?.model || 'flash').trim().slice(0, 40) || 'flash';
      const prompt = String(args?.Prompt || args?.prompt || '').replace(/\s+/g, ' ').trim().slice(0, 180);
      const callId = String(tc?.id || tc?.callId || `${i}-${role}`);
      const entry = {
        key: callId,
        name: role,
        role: 'subagent',
        model,
        conversationId: null,
        state: 'working',
        taskSummary: prompt || role,
      };
      pendingCalls.set(callId, entry);
      byKey.set(callId, entry);
    }
    const rawStr = typeof row?.text === 'string'
      ? row.text
      : typeof row?.output === 'string'
        ? row.output
        : typeof row?.toolResponse?.output === 'string'
          ? row.toolResponse.output
          : raw;
    if (rawStr.includes('Created the following subagent') || rawStr.includes('conversationId')) {
      const cidMatch = /"conversationId"\s*:\s*"([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})"/i.exec(rawStr);
      if (cidMatch) {
        const cid = cidMatch[1].toLowerCase();
        const callId = String(row?.toolCallId || row?.callId || row?.id || '');
        let target = callId && pendingCalls.get(callId);
        if (!target) {
          for (const v of byKey.values()) {
            if (!v.conversationId) {
              target = v;
              break;
            }
          }
        }
        if (target) {
          target.conversationId = cid;
        }
      }
    }
  }

  const out = [];
  for (const item of byKey.values()) {
    const done = Boolean(item.conversationId && completedSenders.has(item.conversationId));
    out.push({
      name: item.name,
      role: item.role,
      model: item.model,
      state: done ? 'done' : 'working',
      taskSummary: item.taskSummary,
    });
  }
  return out.slice(-Math.max(1, Math.min(24, Number(maxMembers) || 12)));
}

function readSubagentMembersForConversation(convId, appDataDirs) {
  if (!convId || !/^[a-zA-Z0-9][a-zA-Z0-9_-]{7,79}$/.test(convId)) return [];
  const dirs = Array.isArray(appDataDirs) ? appDataDirs.filter(Boolean) : [];
  for (const base of dirs) {
    const logPath = path.join(base, 'brain', convId, '.system_generated', 'logs', 'transcript.jsonl');
    try {
      const stat = fs.statSync(logPath);
      if (!stat.isFile() || stat.size <= 0) continue;
      const tailBytes = Math.min(stat.size, 196 * 1024);
      const fd = fs.openSync(logPath, 'r');
      try {
        const buf = Buffer.alloc(tailBytes);
        fs.readSync(fd, buf, 0, tailBytes, stat.size - tailBytes);
        return extractSubagentMembersFromTranscript(buf.toString('utf8'), 12);
      } finally {
        fs.closeSync(fd);
      }
    } catch {
      // ignore missing/unreadable log
    }
  }
  return [];
}
import { decodeThemeShareCode, encodeThemeShareCode } from '../theme/theme-store.mjs';
import {
  WIDGET_SLOT_CATALOG,
  WIDGET_SLOT_MAP,
  createWidgetPackManager,
  decodeWidgetShareCode,
  encodeWidgetShareCode,
  sanitizeWidgetPack,
} from '../theme/widget-store.mjs';
import { createDesktopLiveService, validateAndResolveWorkspacePath } from './desktop-live.mjs';
import { createDesktopControl, GLOBAL_RULES_MAX_BYTES } from './desktop-control.mjs';
import {
  execTerminalCommand,
  inspectWorkspaceGit,
  listWorkspaceTree,
} from './mobile-workspace.mjs';
import {
  captureDesktopImage,
  writeImageToDesktopClipboard,
} from './desktop-clipboard-image.mjs';
import {
  installPluginFromGithubUrl,
  loadCuratedCatalog,
  resolveDefaultPluginsDir,
  scanInstalledPlugins,
  uninstallInstalledPlugin,
} from './plugin-marketplace.mjs';
import { scanDesktopSlashCommands } from './mobile-commands.mjs';

export const MOBILE_BRIDGE_PROTOCOL = 1;
export const MAX_MOBILE_SSE_CLIENTS = 16;
export const MAX_ACP_TUNNELS = 4;
export const DEFAULT_ACP_APP_DATA_DIR = 'antigravity';
export const DEFAULT_PAIR_CODE_TTL_MS = 5 * 60 * 1000;
export const DEFAULT_MAX_ACTIVE_PAIR_CODES = 3;
export const DEFAULT_MAX_PAIR_FAILURES = 5;
export const DEFAULT_MOBILE_HEARTBEAT_MS = 20_000;
export const DEFAULT_MOBILE_MAX_BODY_BYTES = 1024 * 1024;
export const PAIR_EXCHANGE_MAX_BODY_BYTES = 16 * 1024;
export const MOBILE_UPLOAD_MAX_BYTES = 15 * 1024 * 1024;
export const MOBILE_UPLOAD_ALLOWED_EXTS = new Set([
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.gif',
  '.bmp',
  '.txt',
  '.md',
  '.json',
  '.log',
  '.pdf',
]);

const LOCAL_PAIR_ADMIN_PATHS = new Set([
  '/api/mobile/pair/start',
  '/api/mobile/pair/devices',
  '/api/mobile/pair/revoke',
]);

const DEVICE_ROLE_UPDATE_RE = /^\/api\/mobile\/devices\/([^/]+)\/role$/;

function normalizeDeviceRole(rawRole) {
  return rawRole === 'member' ? 'member' : 'admin';
}

function isLocalAdminPath(pathname) {
  return LOCAL_PAIR_ADMIN_PATHS.has(pathname) || DEVICE_ROLE_UPDATE_RE.test(pathname);
}

export const MOBILE_ASSET_MIME_MAP = Object.freeze({
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.ttf': 'font/ttf',
  '.json': 'application/json; charset=utf-8',
});

const MOBILE_CORS_HEADERS = Object.freeze({
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Sidecar-Token, X-File-Name, Range, If-None-Match',
  'Access-Control-Expose-Headers': 'Content-Range, Accept-Ranges, ETag, Content-Length, X-Image-Source, X-Image-Width, X-Image-Height, X-File-Name, X-Apk-Sha256',
});

const EXTRA_VOICE_ROLES = new Set(['hydrogen', 'helium', 'carbon', 'claude', 'gpt']);
const VOICE_PACK_FILE_RE = /^audio\/voices\/(hydrogen|helium|carbon|claude|gpt)\/([a-z0-9][a-z0-9_-]{0,60})\.mp3$/i;
const DEVICE_ID_RE = /^[a-zA-Z0-9._:-]{2,80}$/;
export const LEGACY_SHARED_DEVICE_IDS = new Set([
  'gemineko-android',
  'gemineko-mobile',
]);

/**
 * 解析 `/api/mobile/pair/exchange` 落盘的唯一设备 ID（关联 AEmbers/gemineko-hive#52）。
 * - 非法或空白 `deviceId`：自动生成唯一 `mob-<hex>`；
 * - 历史通用占位 ID（如旧版客户端硬编码的 `gemineko-android`）且已存在同 ID 设备：
 *   分配全新唯一 `mob-<hex>`，防止未升级的手机与平板同时配对时互相覆盖 Token 并踢掉线；
 * - 独立合法 `deviceId`：保留原 ID，允许同一设备重配对时原地刷新令牌。
 *
 * @param {string} rawDeviceId
 * @param {Iterable<{ deviceId?: string } | string> | Set<string>} [existingDevices]
 * @param {() => string} [generateIdFn]
 * @returns {string}
 */
export function resolvePairExchangeDeviceId(
  rawDeviceId,
  existingDevices = [],
  generateIdFn = () => `mob-${randomBytes(8).toString('hex')}`,
) {
  const existingIds = existingDevices instanceof Set
    ? existingDevices
    : new Set(
        Array.from(existingDevices || [])
          .map((d) => (typeof d === 'string' ? d : String(d?.deviceId || '')).trim())
          .filter(Boolean),
      );
  const allocUniqueId = () => {
    for (let attempt = 0; attempt < 32; attempt += 1) {
      const candidate = String(generateIdFn() || '').trim();
      if (DEVICE_ID_RE.test(candidate) && !existingIds.has(candidate)) {
        return candidate;
      }
    }
    return `mob-${randomBytes(12).toString('hex')}`;
  };

  const trimmed = String(rawDeviceId || '').trim();
  if (!DEVICE_ID_RE.test(trimmed)) {
    return allocUniqueId();
  }
  if (LEGACY_SHARED_DEVICE_IDS.has(trimmed.toLowerCase()) && existingIds.has(trimmed)) {
    return allocUniqueId();
  }
  return trimmed;
}
const PAIR_CODE_RE = /^\d{6}$/;
const ACP_APP_DATA_DIR_RE = /^[a-zA-Z0-9._-]{1,64}$/;
export const WIDGET_DOWNLOAD_ID_RE = /^[a-zA-Z0-9][a-zA-Z0-9_-]{1,63}$/;
export const MAX_WIDGET_DOWNLOAD_BYTES = 64 * 1024;
export const MAX_APK_PUSH_BYTES = 120 * 1024 * 1024;
export const APK_PUSH_TOKEN_TTL_MS = 5 * 60 * 1000;
export const APK_PUSH_MAX_DOWNLOADS = 3;
export const DEFAULT_MOBILE_RPC_TIMEOUT_MS = 30_000;
export const MAX_MOBILE_RPC_TIMEOUT_MS = 120_000;
export const DEFAULT_APK_PUSH_TIMEOUT_MS = 120_000;
export const APK_DOWNLOAD_TOKEN_RE = /^[0-9a-f]{64}$/i;

/**
 * 校验远程推包 APK 的路径元信息与体积约束（纯函数）：
 * 1. 路径非空且不含空字节/换行，不能以路径分隔符结尾；
 * 2. 文件名主干非空且扩展名严格为 `.apk`（大小写不敏感）；
 * 3. 文件体积为合法非负有限数字且 `<= 120 MiB`。
 * @param {{ filePath?: string, size?: number }} [meta]
 * @returns {{ ok: true, fileName: string, size: number } | { ok: false, error: string }}
 */
export function validateApkPushFileMeta(meta = {}) {
  if (!meta || typeof meta !== 'object' || Array.isArray(meta)) {
    return { ok: false, error: 'Invalid APK file metadata' };
  }
  if (typeof meta.filePath !== 'string' || /[\0\r\n]/.test(meta.filePath)) {
    return { ok: false, error: 'Missing or invalid apkPath' };
  }
  const rawPath = meta.filePath.trim();
  if (!rawPath || /[\\/]$/.test(rawPath)) {
    return { ok: false, error: 'Missing or invalid apkPath' };
  }
  const fileName = path.posix.basename(rawPath.replace(/\\/g, '/'));
  if (!fileName || fileName === '.' || fileName === '..' || fileName.toLowerCase() === '.apk') {
    return { ok: false, error: 'Invalid APK file name' };
  }
  const ext = path.posix.extname(fileName).toLowerCase();
  if (ext !== '.apk') {
    return { ok: false, error: `Unsupported file extension: ${ext || '(none)'}; expected .apk` };
  }
  const size = meta.size;
  if (typeof size !== 'number' || !Number.isFinite(size) || size < 0) {
    return { ok: false, error: 'Invalid APK file size' };
  }
  if (size > MAX_APK_PUSH_BYTES) {
    return { ok: false, error: `APK file exceeds limit of ${MAX_APK_PUSH_BYTES} bytes (120 MiB)` };
  }
  return { ok: true, fileName, size };
}

/**
 * 构造下发至手机端 SSE 的反向 RPC 请求载荷（纯函数）。
 * @param {{
 *   requestId?: string,
 *   kind?: 'mcp_tool' | 'install_apk',
 *   toolName?: string,
 *   arguments?: Record<string, any>,
 *   downloadPath?: string,
 *   fileName?: string,
 *   sha256?: string,
 *   size?: number,
 *   silentInstall?: boolean,
 * }} [input]
 */
export function createReverseRpcPayload(input = {}) {
  const src = input && typeof input === 'object' ? input : {};
  const requestId = typeof src.requestId === 'string' && src.requestId.trim()
    ? src.requestId.trim()
    : `rpc-${randomBytes(12).toString('hex')}`;
  if (src.kind === 'install_apk') {
    return {
      requestId,
      kind: 'install_apk',
      downloadPath: String(src.downloadPath || ''),
      fileName: String(src.fileName || ''),
      sha256: String(src.sha256 || ''),
      size: Number.isFinite(Number(src.size)) ? Number(src.size) : 0,
      silentInstall: Boolean(src.silentInstall),
    };
  }
  const rawArgs = src.arguments;
  const normalizedArgs = rawArgs && typeof rawArgs === 'object' && !Array.isArray(rawArgs) ? rawArgs : {};
  return {
    requestId,
    kind: 'mcp_tool',
    toolName: String(src.toolName || '').trim(),
    arguments: normalizedArgs,
  };
}

/**
 * 从 `/api/mobile/events` 在线连接集合中选取目标移动设备（纯函数）：
 * - 自动过滤 `kind === 'desktop-stream'` 与已销毁/关闭的流；
 * - 指定 `requestedDeviceId` 时精确匹配该设备；
 * - 未指定 `requestedDeviceId` 时选取 `connectedAt` 最新的在线设备（同时间戳取后接入者）。
 * @param {Map<any, any> | Iterable<any>} clients
 * @param {string} [requestedDeviceId]
 * @returns {{ client: any, deviceId: string, deviceName: string, connectedAt: number, meta: any } | null}
 */
export function resolveTargetMobileDevice(clients, requestedDeviceId = '') {
  if (!clients) return null;
  const reqId = typeof requestedDeviceId === 'string' ? requestedDeviceId.trim() : '';
  let best = null;
  let bestConnectedAt = -Infinity;

  const entries = clients instanceof Map
    ? clients.entries()
    : (typeof clients[Symbol.iterator] === 'function' ? clients : []);

  for (const entry of entries) {
    let client = null;
    let meta = null;
    if (Array.isArray(entry) && entry.length >= 2) {
      [client, meta] = entry;
    } else if (entry && typeof entry === 'object') {
      meta = entry.meta && typeof entry.meta === 'object' ? entry.meta : entry;
      client = entry.client ?? null;
    }
    if (!meta || typeof meta !== 'object') continue;
    if (meta.kind === 'desktop-stream') continue;
    if (client && (client.destroyed || client.writableEnded)) continue;
    if (meta.destroyed || meta.writableEnded) continue;
    const deviceId = typeof meta.deviceId === 'string' ? meta.deviceId.trim() : '';
    if (!deviceId) continue;
    if (reqId && deviceId !== reqId) continue;
    const connectedAt = Number.isFinite(Number(meta.connectedAt)) ? Number(meta.connectedAt) : 0;
    if (!best || connectedAt >= bestConnectedAt) {
      bestConnectedAt = connectedAt;
      best = {
        client,
        deviceId,
        deviceName: String(meta.deviceName || 'Gemineko Mobile'),
        connectedAt,
        meta,
      };
    }
  }
  return best;
}

/**
 * 校验移动控件包下载接口的 :id 参数是否合法（防路径穿越，并与移动端字符集/64 长度严格对齐）。
 * @param {string} val
 * @returns {boolean}
 */
export function isValidWidgetDownloadId(val) {
  if (typeof val !== 'string') return false;
  return WIDGET_DOWNLOAD_ID_RE.test(val);
}

function normalizeWidgetPackForMobile(rawPack) {
  if (!rawPack || typeof rawPack !== 'object' || Array.isArray(rawPack)) return null;
  const res = sanitizeWidgetPack(rawPack, { allowOfficial: true });
  if (!res.ok || !res.pack) return null;
  return res.pack;
}

function serializeWidgetCatalogEntry(pack) {
  const sizeBytes = Buffer.byteLength(JSON.stringify(pack), 'utf8');
  return {
    id: String(pack.id),
    slot: String(pack.slot),
    name: String(pack.name || pack.id),
    description: String(pack.description || ''),
    version: String(pack.version || '1.0.0'),
    sizeBytes,
  };
}

/**
 * 校验 ACP 隧道的 app_data_dir 参数是否合法（防命令/路径注入）。
 * @param {string} val
 * @returns {boolean}
 */
export function isValidAcpAppDataDir(val) {
  if (typeof val !== 'string') return false;
  if (val === '.' || val === '..' || val.includes('..')) return false;
  return ACP_APP_DATA_DIR_RE.test(val);
}

/**
 * 解析本机官方 agy 可执行文件位置：
 * 1. process.env.AGY_BIN（如存在且非空）
 * 2. Windows %LOCALAPPDATA%\agy\bin\agy.exe（存在则用）
 * 3. 回退 'agy'
 * @param {Record<string, string | undefined>} [env]
 * @param {(p: string) => boolean} [fsExists]
 * @param {string} [platform]
 * @returns {string}
 */
export function resolveAgyBinary(env = process.env, fsExists = fs.existsSync, platform = process.platform) {
  const fromEnv = typeof env?.AGY_BIN === 'string' ? env.AGY_BIN.trim() : '';
  if (fromEnv) {
    return fromEnv;
  }
  if (platform === 'win32') {
    const localAppData = typeof env?.LOCALAPPDATA === 'string' ? env.LOCALAPPDATA.trim() : '';
    if (localAppData) {
      const winCandidate = path.win32.join(localAppData, 'agy', 'bin', 'agy.exe');
      try {
        if (fsExists(winCandidate)) {
          return winCandidate;
        }
      } catch {
        /* 忽略探测异常并回退默认命令 */
      }
    }
  }
  return 'agy';
}

/**
 * 以零 shell 注入方式拉起官方 agy ACP 子进程。
 * @param {string} appDataDir
 * @param {{ env?: Record<string, string | undefined>, fsExists?: (p: string) => boolean, platform?: string, spawnFn?: typeof spawnChild }} [opts]
 */
export function spawnAgyProcess(appDataDir, opts = {}) {
  const env = opts.env || process.env;
  const fsExists = typeof opts.fsExists === 'function' ? opts.fsExists : fs.existsSync;
  const platform = opts.platform || process.platform;
  const spawnFn = typeof opts.spawnFn === 'function' ? opts.spawnFn : spawnChild;
  const agyBin = resolveAgyBinary(env, fsExists, platform);
  return spawnFn(agyBin, ['acp', '--stdio', '--app-data-dir', appDataDir], {
    shell: false,
    windowsHide: true,
    stdio: ['pipe', 'pipe', 'pipe'],
  });
}

function sha256Hex(input) {
  return createHash('sha256').update(input).digest('hex');
}

function safeEqualStrings(a, b) {
  const ba = Buffer.from(String(a || ''), 'utf8');
  const bb = Buffer.from(String(b || ''), 'utf8');
  if (ba.length === 0 || ba.length !== bb.length) return false;
  return timingSafeEqual(ba, bb);
}

function safeEqualHexDigests(hexA, hexB) {
  if (typeof hexA !== 'string' || typeof hexB !== 'string') return false;
  if (hexA.length !== 64 || hexB.length !== 64) return false;
  try {
    const ba = Buffer.from(hexA, 'hex');
    const bb = Buffer.from(hexB, 'hex');
    if (ba.length !== 32 || bb.length !== 32) return false;
    return timingSafeEqual(ba, bb);
  } catch {
    return false;
  }
}

/**
 * 判断客户端 IP 是否属于本机回环地址（127.0.0.1 / ::1 / ::ffff:127.0.0.1）。
 * @param {string} rawAddr
 * @returns {boolean}
 */
export function isLoopbackAddress(rawAddr) {
  const cleaned = String(rawAddr || '')
    .trim()
    .toLowerCase()
    .replace(/^\[|\]$/g, '')
    .replace(/%.+$/, '');
  if (!cleaned) return false;
  if (cleaned === '127.0.0.1' || cleaned === '::1' || cleaned === '::ffff:127.0.0.1') {
    return true;
  }
  if (/^127\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(cleaned)) {
    return true;
  }
  if (/^::ffff:127\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(cleaned)) {
    return true;
  }
  return false;
}

/**
 * 校验 HTTP Host 头是否为严格回环主机名（127.0.0.1 / localhost / [::1]，带可选合法端口）。
 * @param {string} rawHost
 * @returns {boolean}
 */
export function isLoopbackHostHeader(rawHost) {
  const val = String(rawHost || '').trim().toLowerCase();
  if (!val) return false;
  const m = /^(127\.0\.0\.1|localhost|\[::1\])(?::(\d{1,5}))?$/.exec(val);
  if (!m) return false;
  if (m[2] !== undefined) {
    const port = Number(m[2]);
    if (!Number.isInteger(port) || port < 1 || port > 65535) return false;
  }
  return true;
}

/**
 * 校验 HTTP Origin 头：若缺失则放行（非浏览器或无 Origin 同源请求）；
 * 若存在则必须严格匹配回环源 http://127.0.0.1(:port) / http://localhost(:port) / http://[::1](:port)。
 * @param {string | undefined} rawOrigin
 * @returns {boolean}
 */
export function isAllowedLoopbackOriginHeader(rawOrigin) {
  if (rawOrigin === undefined) return true;
  const val = String(rawOrigin).trim().toLowerCase();
  if (!val) return false;
  const m = /^http:\/\/(127\.0\.0\.1|localhost|\[::1\])(?::(\d{1,5}))?$/.exec(val);
  if (!m) return false;
  if (m[2] !== undefined) {
    const port = Number(m[2]);
    if (!Number.isInteger(port) || port < 1 || port > 65535) return false;
  }
  return true;
}

function readBodyBufferWithLimit(req, maxBytes = DEFAULT_MOBILE_MAX_BODY_BYTES, { rejectOnAbort = false } = {}) {
  const limit = Number.isFinite(maxBytes) && maxBytes > 0 ? Math.floor(maxBytes) : DEFAULT_MOBILE_MAX_BODY_BYTES;
  const makeErr = () => {
    const err = new Error(`Request body exceeds limit of ${limit} bytes`);
    err.code = 'PAYLOAD_TOO_LARGE';
    err.statusCode = 413;
    err.limit = limit;
    return err;
  };
  const contentLength = Number(req?.headers?.['content-length']);
  if (Number.isFinite(contentLength) && contentLength > limit) {
    req?.pause?.();
    return Promise.reject(makeErr());
  }
  return new Promise((resolve, reject) => {
    const chunks = [];
    let totalBytes = 0;
    let settled = false;
    const cleanup = () => {
      req.off?.('data', onData);
      req.off?.('end', onEnd);
      req.off?.('error', onError);
      req.off?.('aborted', onAborted);
    };
    const onData = (chunk) => {
      if (settled) return;
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      totalBytes += buf.length;
      if (totalBytes > limit) {
        settled = true;
        chunks.length = 0;
        cleanup();
        req.pause?.();
        reject(makeErr());
        return;
      }
      chunks.push(buf);
    };
    const onEnd = () => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(chunks.length ? Buffer.concat(chunks) : Buffer.alloc(0));
    };
    const onError = (err) => {
      if (settled) return;
      settled = true;
      chunks.length = 0;
      cleanup();
      reject(err);
    };
    const onAborted = () => {
      if (settled) return;
      settled = true;
      chunks.length = 0;
      cleanup();
      if (rejectOnAbort) {
        const err = new Error('Request stream aborted');
        err.code = 'UPLOAD_ABORTED';
        err.statusCode = 400;
        reject(err);
        return;
      }
      resolve(Buffer.alloc(0));
    };
    req.on('data', onData);
    req.on('end', onEnd);
    req.on('error', onError);
    req.on('aborted', onAborted);
  });
}

async function defaultReadJsonBodyWithLimit(req, maxBytes = DEFAULT_MOBILE_MAX_BODY_BYTES) {
  const buf = await readBodyBufferWithLimit(req, maxBytes, { rejectOnAbort: false });
  if (!buf.length) return {};
  try {
    return JSON.parse(buf.toString('utf8'));
  } catch {
    return {};
  }
}

/**
 * 清洗手机端上传文件名并校验扩展名白名单（防路径穿越与非法字符）。
 * @param {string} rawName
 * @returns {{ ok: boolean, safeName?: string, ext?: string, error?: string }}
 */
export function sanitizeUploadFileName(rawName) {
  const raw = String(rawName || '').trim();
  if (!raw || /[\0\r\n]/.test(raw)) {
    return { ok: false, error: 'Missing or invalid upload file name' };
  }
  const base = path.posix.basename(raw.replace(/\\/g, '/'));
  let safe = base
    .replace(/[\x00-\x1f\x7f<>:"/\\|?*]+/g, '_')
    .replace(/\.{2,}/g, '.')
    .trim();
  if (!safe || safe === '.' || safe === '..') {
    return { ok: false, error: 'Invalid upload file name' };
  }
  const ext = path.extname(safe).toLowerCase();
  if (!ext || !MOBILE_UPLOAD_ALLOWED_EXTS.has(ext)) {
    return { ok: false, error: `Unsupported upload file extension: ${ext || '(none)'}` };
  }
  const stem = safe.slice(0, safe.length - ext.length);
  if (!stem || stem === '.' || stem === '..') {
    return { ok: false, error: 'Invalid upload file name' };
  }
  const maxStemChars = 120;
  if (Array.from(stem).length > maxStemChars) {
    safe = `${Array.from(stem).slice(0, maxStemChars).join('')}${ext}`;
  }
  return { ok: true, safeName: safe, ext };
}

function isPrivateLanIpv4(ip) {
  if (/^192\.168\.\d{1,3}\.\d{1,3}$/.test(ip)) return 3;
  if (/^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(ip)) return 2;
  const m172 = /^172\.(\d{1,3})\.\d{1,3}\.\d{1,3}$/.exec(ip);
  if (m172 && Number(m172[1]) >= 16 && Number(m172[1]) <= 31) return 1;
  return 0;
}

/**
 * 发现本机可用的局域网 IPv4 地址，优先返回私有局域网段（192.168 / 10 / 172.16-31）。
 * @param {() => Record<string, any[]>} [getInterfaces]
 * @returns {string[]}
 */
export function discoverLanIpv4Addresses(getInterfaces = os.networkInterfaces) {
  let ifaces = {};
  try {
    ifaces = getInterfaces() || {};
  } catch {
    ifaces = {};
  }
  const candidates = [];
  const seen = new Set();
  for (const [ifaceName, entries] of Object.entries(ifaces)) {
    if (!Array.isArray(entries)) continue;
    const lowName = String(ifaceName || '').toLowerCase();
    // 跳过代理/VPN TUN 虚拟网卡，手机无法经局域网直达这些隧道网段
    if (/(singbox|tun\d*|tap\d*|clash|mihomo|utun|wireguard|wg\d+)/.test(lowName)) continue;
    const looksVirtual = /(vethernet|wsl|docker|virtualbox|vmware|hyper-v|tailscale|zerotier|loopback)/.test(lowName);
    for (const ent of entries) {
      if (!ent || ent.internal) continue;
      const fam = typeof ent.family === 'string' ? ent.family : String(ent.family);
      if (fam !== 'IPv4' && fam !== '4') continue;
      const addr = String(ent.address || '').trim();
      if (!addr || addr.startsWith('169.254.') || addr.startsWith('127.') || seen.has(addr)) continue;
      seen.add(addr);
      const prio = isPrivateLanIpv4(addr) * 10 + (looksVirtual ? 0 : 5);
      candidates.push({ addr, prio });
    }
  }
  candidates.sort((a, b) => b.prio - a.prio || a.addr.localeCompare(b.addr));
  return candidates.map((c) => c.addr);
}

/**
 * 解析 HTTP Range 头（RFC 9110 单字节范围）。
 * @param {string} rangeHeader
 * @param {number} totalSize
 * @returns {{ ok: boolean, start?: number, end?: number }}
 */
export function parseByteRangeHeader(rangeHeader, totalSize) {
  if (!Number.isInteger(totalSize) || totalSize <= 0) {
    return { ok: false };
  }
  const raw = String(rangeHeader || '').trim();
  const m = /^bytes=(\d*)-(\d*)$/i.exec(raw);
  if (!m) return { ok: false };
  const rawStart = m[1];
  const rawEnd = m[2];
  if (!rawStart && !rawEnd) return { ok: false };

  if (!rawStart && rawEnd) {
    // Suffix byte range: bytes=-500
    const suffixLen = Number(rawEnd);
    if (!Number.isSafeInteger(suffixLen) || suffixLen <= 0) return { ok: false };
    const start = Math.max(0, totalSize - suffixLen);
    return { ok: true, start, end: totalSize - 1 };
  }

  const start = Number(rawStart);
  if (!Number.isSafeInteger(start) || start < 0 || start >= totalSize) {
    return { ok: false };
  }

  if (!rawEnd) {
    return { ok: true, start, end: totalSize - 1 };
  }

  const requestedEnd = Number(rawEnd);
  if (!Number.isSafeInteger(requestedEnd) || requestedEnd < start) {
    return { ok: false };
  }
  return { ok: true, start, end: Math.min(requestedEnd, totalSize - 1) };
}

export const READABLE_TEXT_MAX_BYTES = 2 * 1024 * 1024;
export const READABLE_TEXT_TRUNCATED_BYTES = 512 * 1024;
export const READABLE_IMAGE_MAX_BYTES = 15 * 1024 * 1024;
export const READABLE_DOWNLOAD_MAX_BYTES = 150 * 1024 * 1024;
const READABLE_BINARY_PROBE_BYTES = 8 * 1024;

const READABLE_MARKDOWN_EXTS = new Set(['.md', '.markdown', '.mdx']);

export const READABLE_IMAGE_MIME_MAP = Object.freeze({
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.bmp': 'image/bmp',
});

export const READABLE_AUDIO_MIME_MAP = Object.freeze({
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
  '.m4a': 'audio/mp4',
  '.ogg': 'audio/ogg',
  '.flac': 'audio/flac',
  '.aac': 'audio/aac',
  '.opus': 'audio/opus',
  '.amr': 'audio/amr',
});

export const READABLE_FILE_MIME_MAP = Object.freeze({
  '.apk': 'application/vnd.android.package-archive',
  '.mp4': 'video/mp4',
  '.m4v': 'video/mp4',
  '.mkv': 'video/x-matroska',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
  '.avi': 'video/x-msvideo',
  '.flv': 'video/x-flv',
  '.3gp': 'video/3gpp',
  '.pdf': 'application/pdf',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.xls': 'application/vnd.ms-excel',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.ppt': 'application/vnd.ms-powerpoint',
  '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  '.wps': 'application/vnd.ms-works',
  '.et': 'application/vnd.ms-excel',
  '.dps': 'application/vnd.ms-powerpoint',
  '.rtf': 'application/rtf',
  '.odt': 'application/vnd.oasis.opendocument.text',
  '.ods': 'application/vnd.oasis.opendocument.spreadsheet',
  '.odp': 'application/vnd.oasis.opendocument.presentation',
  '.zip': 'application/zip',
  '.7z': 'application/x-7z-compressed',
  '.tar': 'application/x-tar',
  '.gz': 'application/gzip',
  '.tgz': 'application/gzip',
  '.rar': 'application/vnd.rar',
});

const SENSITIVE_EXACT_SEGMENTS = new Set([
  '.env',
  '.ssh',
  '.gnupg',
  '.aws',
  '.kube',
  'id_rsa',
  'id_ed25519',
  'id_ecdsa',
  'id_dsa',
  'antigravity-oauth-token',
  'auth.json',
  'credentials.json',
  '.credentials.json',
  'oauth_creds.json',
  'secrets.json',
  'runtime-endpoint.json',
  'mobile-bridge-state.json',
  'state.vscdb',
  '.netrc',
  '.npmrc',
  '.pypirc',
  'cookies',
  'login data',
  'web data',
  'local state',
  '.git-credentials',
]);

const SENSITIVE_EXT_RE = /\.(pem|key|p12|pfx|kdbx|jks)$/;

/**
 * 规范化远端只读文件路径：兼容 file:///d:/...、/d:/...、D:\... 及 %20/UTF-8 URL 编码。
 * 非绝对路径、含空字节/换行或远程 UNC/设备命名空间/file:// 主机路径一律返回空字符串。
 * @param {string} rawInput
 * @param {string} [platform]
 * @returns {string}
 */
export function normalizeReadableFilePath(rawInput, platform = process.platform) {
  if (typeof rawInput !== 'string') return '';
  let raw = rawInput.trim();
  if (!raw || /[\0\r\n]/.test(raw)) return '';

  if (/^file:\/\//i.test(raw)) {
    const localhostMatch = /^file:\/\/localhost(\/.*)$/i.exec(raw);
    const tripleSlashMatch = /^file:\/\/\/(.*)$/i.exec(raw);
    const driveMatch = /^file:\/\/([a-zA-Z]:[\\/].*)$/i.exec(raw);
    if (localhostMatch) {
      raw = localhostMatch[1];
    } else if (tripleSlashMatch) {
      raw = `/${tripleSlashMatch[1]}`;
    } else if (driveMatch) {
      raw = driveMatch[1];
    } else {
      return '';
    }
  }

  raw = raw.replace(/(?:%[0-9a-fA-F]{2})+/g, (seq) => {
    try {
      return decodeURIComponent(seq);
    } catch {
      return seq;
    }
  });

  raw = raw.trim();
  if (!raw || /[\0\r\n]/.test(raw)) return '';
  if (/^[\\/]{2}/.test(raw)) return '';

  if (/^\/[a-zA-Z]:(?:[\\/]|$)/.test(raw)) {
    raw = raw.slice(1);
  }

  const isWinDrive = /^[a-zA-Z]:[\\/]/.test(raw);
  if (platform === 'win32' || isWinDrive) {
    if (!/^[a-zA-Z]:[\\/]/.test(raw) || !path.win32.isAbsolute(raw)) return '';
    const resolved = path.win32.resolve(raw);
    if (resolved.startsWith('\\\\') || !/^[a-zA-Z]:\\/.test(resolved)) return '';
    return resolved;
  }

  if (!path.posix.isAbsolute(raw)) return '';
  return path.posix.resolve(raw);
}

/**
 * 校验路径是否命中硬性敏感凭据或系统关键目录黑名单（大小写不敏感）。
 * @param {string} targetPath
 * @returns {boolean}
 */
export function isSensitiveReadablePath(targetPath) {
  const raw = String(targetPath || '').trim();
  if (!raw) return false;
  const norm = raw.replace(/\\/g, '/').replace(/\/+/g, '/').toLowerCase();
  const segments = norm.split('/').filter(Boolean);
  for (const seg of segments) {
    if (
      SENSITIVE_EXACT_SEGMENTS.has(seg) ||
      seg.startsWith('.env.') ||
      seg.startsWith('antigravity-oauth-token.') ||
      seg.startsWith('state.vscdb.') ||
      seg.startsWith('state.vscdb-') ||
      SENSITIVE_EXT_RE.test(seg)
    ) {
      return true;
    }
  }
  const posixPath = norm.replace(/^[a-z]:(?=\/)/, '');
  if (
    /(?:^|\/)windows\/(?:system32|syswow64|ntds)(?:\/|$)/.test(posixPath) ||
    /^\/etc\/(?:shadow|gshadow|sudoers)(?:$|\/|\.|-)/.test(posixPath) ||
    /^\/(?:proc|sys)(?:\/|$)/.test(posixPath)
  ) {
    return true;
  }
  return false;
}

/**
 * 只读列出本机可用盘符/常用根目录（path 为空）或指定目录下的安全子目录列表（上限 200 条）。
 * 支持通过依赖注入 fsImpl/osImpl/platform 进行确定性测试。
 * @param {string|object} [pathOrOptions]
 * @param {object} [maybeDeps]
 */
export function listMobileFsDirectories(pathOrOptions = {}, maybeDeps = {}) {
  const opts = typeof pathOrOptions === 'string' || pathOrOptions == null
    ? { ...(maybeDeps || {}), path: pathOrOptions == null ? '' : pathOrOptions }
    : { ...(maybeDeps || {}), ...(pathOrOptions || {}) };
  const rawPath = typeof opts.path === 'string' ? opts.path : '';
  const fsImpl = opts.fsImpl || opts.fs || fs;
  const osImpl = opts.osImpl || opts.os || os;
  const platform = opts.platform || process.platform;
  const maxEntries = Number.isFinite(opts.maxEntries) && opts.maxEntries > 0 ? Math.floor(opts.maxEntries) : 200;
  const pathApi = platform === 'win32' ? path.win32 : path.posix;

  if (!rawPath.trim()) {
    const entries = [];
    const seen = new Set();
    const addRootEntry = (target, kind, explicitName = '') => {
      if (typeof target !== 'string' || !target.trim()) return;
      let resolvedTarget = '';
      try {
        resolvedTarget = pathApi.resolve(target.trim());
      } catch {
        return;
      }
      const key = platform === 'win32' ? resolvedTarget.toLowerCase() : resolvedTarget;
      if (seen.has(key)) return;
      if (isSensitiveReadablePath(resolvedTarget)) return;
      try {
        const st = fsImpl.statSync(resolvedTarget);
        if (!st || !st.isDirectory()) return;
      } catch {
        return;
      }
      seen.add(key);
      entries.push({
        name: explicitName || pathApi.basename(resolvedTarget) || resolvedTarget,
        path: resolvedTarget,
        kind,
      });
    };

    if (platform === 'win32') {
      for (let code = 67; code <= 90; code += 1) {
        const letter = String.fromCharCode(code);
        const driveRoot = `${letter}:\\`;
        addRootEntry(driveRoot, 'drive', driveRoot);
      }
      const home = typeof osImpl.homedir === 'function' ? osImpl.homedir() : '';
      addRootEntry(home, 'directory');
      addRootEntry('D:\\dev', 'directory');
      addRootEntry('C:\\dev', 'directory');
    } else {
      const home = typeof osImpl.homedir === 'function' ? osImpl.homedir() : '';
      addRootEntry('/', 'drive', '/');
      addRootEntry(home, 'directory');
    }

    return {
      ok: true,
      path: '',
      parentPath: null,
      truncated: false,
      entries,
    };
  }

  const fsStat = (...args) => fsImpl.statSync(...args);
  const check = validateAndResolveWorkspacePath(rawPath, { platform, fsStat });
  if (!check.ok) {
    return {
      ok: false,
      status: check.reason === 'not-found' ? 404 : 400,
      error: check.error,
    };
  }

  const resolved = check.resolved;
  if (isSensitiveReadablePath(resolved)) {
    return {
      ok: false,
      status: 403,
      error: '禁止访问敏感目录',
    };
  }

  const parentCandidate = pathApi.dirname(resolved);
  const parentPath = parentCandidate === resolved ? null : parentCandidate;

  let dirents;
  try {
    dirents = fsImpl.readdirSync(resolved, { withFileTypes: true });
  } catch (err) {
    if (err && (err.code === 'EACCES' || err.code === 'EPERM')) {
      return {
        ok: false,
        status: 403,
        error: '无权读取该目录',
      };
    }
    if (err && err.code === 'ENOENT') {
      return {
        ok: false,
        status: 404,
        error: '目录不存在或不是有效文件夹',
      };
    }
    throw err;
  }

  const dirs = [];
  for (const d of dirents) {
    const name = d && typeof d.name === 'string' ? d.name : '';
    if (!name) continue;
    if (name.toLowerCase() === '.git') continue;
    if (d.isFile && d.isFile()) continue;
    const isDirDirent = Boolean(d.isDirectory && d.isDirectory());
    const isSymlinkDirent = Boolean(d.isSymbolicLink && d.isSymbolicLink());
    if (!isDirDirent && !isSymlinkDirent) continue;

    const childPath = pathApi.join(resolved, name);
    if (isSensitiveReadablePath(childPath)) continue;

    try {
      const st = fsImpl.statSync(childPath);
      if (!st || !st.isDirectory()) continue;
    } catch {
      continue;
    }

    dirs.push({
      name,
      path: childPath,
      kind: 'directory',
    });
  }

  dirs.sort((a, b) => {
    const al = a.name.toLowerCase();
    const bl = b.name.toLowerCase();
    if (al < bl) return -1;
    if (al > bl) return 1;
    return a.name < b.name ? -1 : a.name > b.name ? 1 : 0;
  });

  const truncated = dirs.length > maxEntries;
  const entries = truncated ? dirs.slice(0, maxEntries) : dirs;

  return {
    ok: true,
    path: resolved,
    parentPath,
    truncated,
    entries,
  };
}

export function guessReadableMime(ext, isBinary) {
  const normExt = String(ext || '').trim().toLowerCase();
  const imageMime = READABLE_IMAGE_MIME_MAP[normExt];
  if (imageMime) return imageMime;
  const audioMime = READABLE_AUDIO_MIME_MAP[normExt];
  if (audioMime) return audioMime;
  const fileMime = READABLE_FILE_MIME_MAP[normExt];
  if (fileMime) return fileMime;
  if (isBinary) return 'application/octet-stream';
  if (READABLE_MARKDOWN_EXTS.has(normExt)) return 'text/markdown; charset=utf-8';
  if (normExt === '.json' || normExt === '.jsonl') return 'application/json; charset=utf-8';
  if (normExt === '.html' || normExt === '.htm') return 'text/html; charset=utf-8';
  if (normExt === '.css') return 'text/css; charset=utf-8';
  if (normExt === '.js' || normExt === '.mjs' || normExt === '.cjs') return 'text/javascript; charset=utf-8';
  if (normExt === '.xml') return 'application/xml; charset=utf-8';
  if (normExt === '.csv') return 'text/csv; charset=utf-8';
  return 'text/plain; charset=utf-8';
}

function readExactUpTo(fd, buf, offset, length, position) {
  let totalRead = 0;
  while (totalRead < length) {
    const n = fs.readSync(fd, buf, offset + totalRead, length - totalRead, position + totalRead);
    if (n <= 0) break;
    totalRead += n;
  }
  return totalRead;
}

function writeFileAtomicSafe(filePath, content) {
  const dir = path.dirname(filePath);
  fs.mkdirSync(dir, { recursive: true });
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.${randomBytes(4).toString('hex')}.tmp`;
  fs.writeFileSync(tmpPath, content, 'utf8');
  try {
    fs.renameSync(tmpPath, filePath);
  } catch (err) {
    // Windows 杀软扫描瞬间可能出现短暂 EPERM/EBUSY，安全回退直接覆盖并清理 tmp
    if (err && (err.code === 'EPERM' || err.code === 'EBUSY' || err.code === 'EACCES')) {
      fs.writeFileSync(filePath, content, 'utf8');
      try { fs.unlinkSync(tmpPath); } catch {}
      return;
    }
    try { fs.unlinkSync(tmpPath); } catch {}
    throw err;
  }
}

function stripUnsafeDesktopPathsFromPatch(rawPatch) {
  if (!rawPatch || typeof rawPatch !== 'object' || Array.isArray(rawPatch)) return {};
  const out = { ...rawPatch };
  if (out.wallpaper && typeof out.wallpaper === 'object') {
    const wp = { ...out.wallpaper };
    delete wp.filePath;
    if (wp.mode === 'custom') delete wp.mode;
    out.wallpaper = wp;
  }
  if (out.watermark && typeof out.watermark === 'object') {
    const wm = { ...out.watermark };
    delete wm.customFilePath;
    if (wm.role === 'custom') delete wm.role;
    out.watermark = wm;
  }
  if (out.startup && typeof out.startup === 'object') {
    const st = { ...out.startup };
    delete st.customVideoPath;
    if (st.style === 'custom-video') delete st.style;
    out.startup = st;
  }
  if (out.voice && typeof out.voice === 'object') {
    const vc = { ...out.voice };
    delete vc.customSkinDir;
    delete vc.customSkinFilePath;
    if (vc.activeSkin === 'custom') delete vc.activeSkin;
    out.voice = vc;
  }
  // 禁止通过主题同步接口覆盖外部凭据类或未白名单敏感键
  delete out.__proto__;
  delete out.constructor;
  delete out.prototype;
  return out;
}

function normalizeTimestampMap(rawMap, allowedIds) {
  const out = {};
  if (!rawMap || typeof rawMap !== 'object' || Array.isArray(rawMap)) return out;
  for (const [k, v] of Object.entries(rawMap)) {
    const id = String(k || '').trim();
    if (!id || (allowedIds && !allowedIds.has(id))) continue;
    const ts = Number(v);
    if (Number.isFinite(ts) && ts > 0) {
      out[id] = Math.trunc(ts);
    }
  }
  return out;
}

function mergeEarlierTimestamps(baseMap, incomingMap, activeIds, fallbackNow) {
  const merged = {};
  for (const id of activeIds) {
    const a = Number(baseMap?.[id]);
    const b = Number(incomingMap?.[id]);
    const hasA = Number.isFinite(a) && a > 0;
    const hasB = Number.isFinite(b) && b > 0;
    if (hasA && hasB) merged[id] = Math.min(Math.trunc(a), Math.trunc(b));
    else if (hasA) merged[id] = Math.trunc(a);
    else if (hasB) merged[id] = Math.trunc(b);
    else merged[id] = fallbackNow;
  }
  return merged;
}

function pickLaterIsoDate(a, b) {
  const sa = typeof a === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(a.trim()) ? a.trim() : '';
  const sb = typeof b === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(b.trim()) ? b.trim() : '';
  if (!sa) return sb;
  if (!sb) return sa;
  return sa >= sb ? sa : sb;
}

function classifyAssetCategory(relPosixPath) {
  if (relPosixPath.startsWith('sprites/heroic/')) return 'sprites/heroic';
  if (relPosixPath.startsWith('sprites/')) return 'sprites';
  if (relPosixPath.startsWith('triviews/')) return 'triviews';
  if (relPosixPath.startsWith('audio/voices/')) return 'audio/voices';
  if (relPosixPath.startsWith('audio/headpat/')) return 'audio/headpat';
  if (relPosixPath.startsWith('audio/startup-relay/')) return 'audio/startup-relay';
  if (relPosixPath.startsWith('audio/')) return 'audio';
  return 'misc';
}

/**
 * 创建桌面端移动桥实例。
 * @param {object} deps
 */
export function createMobileBridge(deps = {}) {
  const {
    themeStore,
    packManager,
    widgetPackManager,
    getEnrichedThemeConfig,
    broadcastThemeConfig,
    getLiveActivity = () => null,
    getSwarmSnapshot = () => null,
    getQuotaOverview = () => null,
    getTelemetryOverview = () => null,
    refreshQuotaNow = null,
    getPort = () => 0,
    isLanBound = () => false,
    serverVersion = '1.0.4',
    hostName = os.hostname(),
    assetsDir,
    voicePackDir = '',
    storePath,
    pairCodeTtlMs = DEFAULT_PAIR_CODE_TTL_MS,
    maxActivePairCodes = DEFAULT_MAX_ACTIVE_PAIR_CODES,
    maxPairFailures = DEFAULT_MAX_PAIR_FAILURES,
    heartbeatMs = DEFAULT_MOBILE_HEARTBEAT_MS,
    resolveClientIp = (req) => req?.socket?.remoteAddress || '',
    getNetworkInterfaces = os.networkInterfaces,
    readJsonBody = defaultReadJsonBodyWithLimit,
    nowFn = () => Date.now(),
    maxAcpTunnels = MAX_ACP_TUNNELS,
    resolveAgyBinary: resolveAgyBinaryFn = resolveAgyBinary,
    spawnAgyProcess: customSpawnAgyProcess = null,
    getAppDataDirs = null,
    getCandidateAppDataDirs = null,
    getActiveConversationId = null,
    fetchImpl = null,
    disableNetwork = false,
    desktopLiveOptions = null,
    desktopLive: injectedDesktopLive = null,
    desktopControlOptions = null,
    desktopControl: injectedDesktopControl = null,
    desktopClipboardExecRunner = null,
    pluginsDir = '',
    userSkillsDir = undefined,
    userCommandsDir = undefined,
    commandsConfigPath = undefined,
    pluginGitRunner = null,
    apkPushTokenTtlMs = APK_PUSH_TOKEN_TTL_MS,
    apkPushMaxDownloads = APK_PUSH_MAX_DOWNLOADS,
  } = deps;

  const effectiveWidgetPackManager = widgetPackManager || createWidgetPackManager({ disableNetwork: true });
  const resolvedAssetsDir = assetsDir ? path.resolve(assetsDir) : '';
  const resolvedVoicePackDir = voicePackDir ? path.resolve(voicePackDir) : '';
  const resolvedPluginsDir = pluginsDir ? path.resolve(pluginsDir) : '';
  const resolvedStorePath = storePath
    ? path.resolve(storePath)
    : (themeStore?.filePath
        ? path.join(path.dirname(themeStore.filePath), 'mobile-bridge-state.json')
        : '');

  // ==================== 持久化状态（设备令牌哈希 + 较早解锁时间） ====================
  let persisted = {
    version: MOBILE_BRIDGE_PROTOCOL,
    devices: [],
    achievementUnlockedAt: {},
    easterEggUnlockedAt: {},
  };

  function loadPersistedState() {
    if (!resolvedStorePath || !fs.existsSync(resolvedStorePath)) return;
    try {
      const raw = JSON.parse(fs.readFileSync(resolvedStorePath, 'utf8'));
      const rawDevices = Array.isArray(raw?.devices) ? raw.devices : [];
      persisted = {
        version: MOBILE_BRIDGE_PROTOCOL,
        devices: rawDevices
          .filter((d) => d && typeof d.deviceId === 'string' && typeof d.tokenHash === 'string' && d.tokenHash.length === 64)
          .map((d) => ({
            deviceId: String(d.deviceId).slice(0, 80),
            deviceName: String(d.deviceName || 'Gemineko Mobile').slice(0, 64),
            tokenHash: String(d.tokenHash).toLowerCase(),
            pairedAt: Number(d.pairedAt) || 0,
            lastSeenAt: Number(d.lastSeenAt) || 0,
            remoteAddress: String(d.remoteAddress || '').slice(0, 64),
            role: normalizeDeviceRole(d.role),
          })),
        achievementUnlockedAt: normalizeTimestampMap(raw?.achievementUnlockedAt, ALLOWED_ACHIEVEMENT_IDS),
        easterEggUnlockedAt: normalizeTimestampMap(raw?.easterEggUnlockedAt, ALLOWED_EASTER_EGG_IDS),
      };
    } catch {
      /* 损坏时静默回退空状态，不阻断 Sidecar 启动 */
    }
  }

  function savePersistedState() {
    if (!resolvedStorePath) return;
    try {
      writeFileAtomicSafe(resolvedStorePath, `${JSON.stringify(persisted, null, 2)}\n`);
    } catch {
      /* 忽略磁盘瞬时异常 */
    }
  }

  loadPersistedState();

  // ==================== 一次性配对码与防爆破 ====================
  /** @type {Map<string, { pairId: string, code: string, createdAt: number, expiresAt: number, failedAttempts: number }>} */
  const activePairCodes = new Map();

  function purgeExpiredPairCodes(now = nowFn()) {
    for (const [pairId, entry] of activePairCodes.entries()) {
      if (entry.expiresAt <= now) {
        activePairCodes.delete(pairId);
      }
    }
  }

  function extractBearerToken(req, urlObj = null, allowQueryToken = false) {
    const authHeader = typeof req.headers?.authorization === 'string' ? req.headers.authorization.trim() : '';
    const bearerMatch = /^Bearer\s+([^\s]+)$/i.exec(authHeader);
    if (bearerMatch && bearerMatch[1]) {
      return bearerMatch[1].trim();
    }
    if (allowQueryToken && urlObj) {
      const qTok = String(urlObj.searchParams.get('token') || '').trim();
      if (qTok) return qTok;
    }
    return '';
  }

  function verifyMobileBearerToken(rawToken) {
    const tok = String(rawToken || '').trim();
    if (!tok || tok.length < 16 || tok.length > 256) return null;
    const candidateHash = sha256Hex(tok);
    let matchedDevice = null;
    // 遍历全部已配对设备进行恒定时间哈希比对，避免短路泄露设备数量与顺序
    for (const dev of persisted.devices) {
      if (safeEqualHexDigests(candidateHash, dev.tokenHash)) {
        matchedDevice = dev;
      }
    }
    if (matchedDevice) {
      matchedDevice.lastSeenAt = nowFn();
    }
    return matchedDevice;
  }

  function authenticateRequest(req, urlObj = null, allowQueryToken = false) {
    const token = extractBearerToken(req, urlObj, allowQueryToken);
    if (!token) return null;
    return verifyMobileBearerToken(token);
  }

  function isRequestLoopback(req) {
    const ip = resolveClientIp(req);
    return isLoopbackAddress(ip);
  }

  // ==================== 独立移动 SSE 池（上限 16、20s 心跳） ====================
  /** @type {Map<import('node:http').ServerResponse, { deviceId: string, deviceName?: string, connectedAt: number, kind?: string, closeStream?: () => void }>} */
  const mobileSseClients = new Map();
  let mobileEventSeq = 0;

  // ==================== 桌面 → 手机反向 RPC / 推包隧道状态 ====================
  /** @type {Map<string, { deviceId: string, resolve: (val: any) => void, timer: ReturnType<typeof setTimeout> | null, createdAt: number }>} */
  const pendingMobileRpcs = new Map();
  /** @type {Map<string, { filePath: string, fileName: string, sha256: string, size: number, deviceId: string, createdAt: number, expiresAt: number, remainingDownloads: number }>} */
  const apkPushTokens = new Map();
  /** @type {Map<string, { deviceId: string, expiresAt: number }>} */
  const asyncRpcDevices = new Map();

  function purgeExpiredApkTokens(now = nowFn()) {
    for (const [tok, entry] of apkPushTokens.entries()) {
      if (entry.expiresAt <= now || entry.remainingDownloads <= 0) {
        apkPushTokens.delete(tok);
      }
    }
  }

  function purgeExpiredAsyncRpcs(now = nowFn()) {
    for (const [reqId, entry] of asyncRpcDevices.entries()) {
      if (entry.expiresAt <= now) {
        asyncRpcDevices.delete(reqId);
      }
    }
  }

  function failPendingRpcsByDeviceIds(deviceIdSet, errorCode = 'mobile_device_disconnected') {
    for (const [reqId, entry] of Array.from(pendingMobileRpcs.entries())) {
      if (!deviceIdSet.has(entry.deviceId)) continue;
      pendingMobileRpcs.delete(reqId);
      if (entry.timer) clearTimeout(entry.timer);
      try {
        entry.resolve({
          ok: false,
          statusCode: 503,
          error: errorCode,
        });
      } catch {}
    }
  }

  function listOnlineMobileDevices() {
    const byDevice = new Map();
    for (const [client, meta] of Array.from(mobileSseClients.entries())) {
      if (!meta || meta.kind === 'desktop-stream') continue;
      if (client.destroyed || client.writableEnded) {
        mobileSseClients.delete(client);
        continue;
      }
      const deviceId = typeof meta.deviceId === 'string' ? meta.deviceId.trim() : '';
      if (!deviceId) continue;
      const connectedAt = Number(meta.connectedAt) || 0;
      const deviceName = String(
        meta.deviceName
        || persisted.devices.find((d) => d.deviceId === deviceId)?.deviceName
        || 'Gemineko Mobile',
      );
      const prev = byDevice.get(deviceId);
      if (!prev || connectedAt >= prev.connectedAt) {
        byDevice.set(deviceId, { deviceId, deviceName, connectedAt });
      }
    }
    return Array.from(byDevice.values()).sort((a, b) => b.connectedAt - a.connectedAt);
  }

  function computeFileSha256Async(absPath) {
    return new Promise((resolve, reject) => {
      const hash = createHash('sha256');
      const stream = fs.createReadStream(absPath);
      stream.on('data', (chunk) => hash.update(chunk));
      stream.on('end', () => resolve(hash.digest('hex')));
      stream.on('error', (err) => reject(err));
    });
  }

  function sendSseRpcPayload(requestedDeviceId, payload) {
    const excludedClients = new Set();
    while (true) {
      const candidates = [];
      for (const [client, meta] of mobileSseClients.entries()) {
        if (excludedClients.has(client)) continue;
        candidates.push([client, meta]);
      }
      const target = resolveTargetMobileDevice(candidates, requestedDeviceId);
      if (!target || !target.client) {
        return null;
      }
      const frame = `event: mobile_rpc_request\ndata: ${JSON.stringify(payload)}\n\n`;
      try {
        target.client.write(frame);
        return target;
      } catch {
        excludedClients.add(target.client);
        mobileSseClients.delete(target.client);
      }
    }
  }

  function awaitMobileRpcReply(requestId, deviceId, timeoutMs, onAbort) {
    return new Promise((resolve) => {
      let settled = false;
      const finish = (outcome) => {
        if (settled) return;
        settled = true;
        pendingMobileRpcs.delete(requestId);
        if (timer) clearTimeout(timer);
        resolve(outcome);
      };
      const timer = setTimeout(() => {
        finish({ timedOut: true, ok: false, error: 'mobile_rpc_timeout' });
      }, timeoutMs);
      timer.unref?.();

      pendingMobileRpcs.set(requestId, {
        deviceId,
        createdAt: nowFn(),
        timer,
        resolve: (reply) => finish({ timedOut: false, ...reply }),
      });

      if (typeof onAbort === 'function') {
        onAbort(() => {
          finish({ aborted: true, ok: false, error: 'desktop_request_aborted' });
        });
      }
    });
  }

  async function invokeReverseRpc(body = {}, opts = {}) {
    const kind = body?.kind === undefined || body?.kind === null || body?.kind === ''
      ? 'mcp_tool'
      : String(body.kind).trim();
    if (kind !== 'mcp_tool') {
      return { statusCode: 400, payload: { ok: false, error: 'Unsupported rpc kind; expected mcp_tool' } };
    }
    const toolName = typeof body?.toolName === 'string' ? body.toolName.trim() : '';
    if (!toolName || toolName.length > 128 || /[\0\r\n]/.test(toolName)) {
      return { statusCode: 400, payload: { ok: false, error: 'Missing or invalid toolName' } };
    }
    const rawArgs = body?.arguments;
    if (rawArgs !== undefined && rawArgs !== null && (typeof rawArgs !== 'object' || Array.isArray(rawArgs))) {
      return { statusCode: 400, payload: { ok: false, error: 'Invalid arguments: expected object' } };
    }
    const requestedDeviceId = typeof body?.deviceId === 'string' ? body.deviceId.trim() : '';
    const rawTimeout = Number(body?.timeoutMs);
    const timeoutMs = Number.isFinite(rawTimeout) && rawTimeout > 0
      ? Math.max(100, Math.min(MAX_MOBILE_RPC_TIMEOUT_MS, Math.trunc(rawTimeout)))
      : DEFAULT_MOBILE_RPC_TIMEOUT_MS;

    const requestId = `rpc-${nowFn()}-${randomBytes(8).toString('hex')}`;
    const rpcPayload = createReverseRpcPayload({
      requestId,
      kind: 'mcp_tool',
      toolName,
      arguments: rawArgs || {},
    });

    const target = resolveTargetMobileDevice(mobileSseClients, requestedDeviceId);
    if (!target || !target.client) {
      return { statusCode: 503, payload: { ok: false, error: 'no_mobile_device_online' } };
    }

    // 先注册挂起映射再下发 SSE，杜绝本地回环快响应竞态丢包
    const waitPromise = awaitMobileRpcReply(requestId, target.deviceId, timeoutMs, opts.onAbort);
    const deliveredTarget = sendSseRpcPayload(requestedDeviceId, rpcPayload);
    if (!deliveredTarget) {
      const pending = pendingMobileRpcs.get(requestId);
      if (pending) {
        pendingMobileRpcs.delete(requestId);
        if (pending.timer) clearTimeout(pending.timer);
      }
      return { statusCode: 503, payload: { ok: false, error: 'no_mobile_device_online' } };
    }
    if (deliveredTarget.deviceId !== target.deviceId) {
      const pending = pendingMobileRpcs.get(requestId);
      if (pending) pending.deviceId = deliveredTarget.deviceId;
    }

    const reply = await waitPromise;
    if (reply.timedOut) {
      return { statusCode: 504, payload: { ok: false, error: 'mobile_rpc_timeout', requestId } };
    }
    if (reply.statusCode === 503) {
      return { statusCode: 503, payload: { ok: false, error: reply.error || 'mobile_device_disconnected', requestId } };
    }
    return {
      statusCode: 200,
      payload: {
        ok: Boolean(reply.ok),
        requestId,
        deviceId: deliveredTarget.deviceId,
        ...(reply.result !== undefined ? { result: reply.result } : {}),
        ...(reply.error !== undefined ? { error: reply.error } : {}),
      },
    };
  }

  async function pushApkToMobile(body = {}, opts = {}) {
    if (typeof body?.apkPath !== 'string' || /[\0\r\n]/.test(body.apkPath)) {
      return { statusCode: 400, payload: { ok: false, error: 'Missing or invalid apkPath' } };
    }
    const rawApkPath = body.apkPath.trim();
    const normalized = normalizeReadableFilePath(rawApkPath);
    if (!normalized) {
      return { statusCode: 400, payload: { ok: false, error: 'Missing or invalid apkPath' } };
    }
    const extPrecheck = validateApkPushFileMeta({ filePath: normalized, size: 0 });
    if (!extPrecheck.ok) {
      return { statusCode: 400, payload: { ok: false, error: extPrecheck.error } };
    }

    let realPath = '';
    let stat = null;
    try {
      realPath = fs.realpathSync(normalized);
      stat = fs.statSync(realPath);
    } catch {
      return { statusCode: 404, payload: { ok: false, error: 'APK file not found' } };
    }
    if (!stat || !stat.isFile()) {
      return { statusCode: 400, payload: { ok: false, error: 'apkPath is not a regular file' } };
    }

    const metaCheck = validateApkPushFileMeta({ filePath: realPath, size: stat.size });
    if (!metaCheck.ok) {
      const status = stat.size > MAX_APK_PUSH_BYTES ? 413 : 400;
      return { statusCode: status, payload: { ok: false, error: metaCheck.error } };
    }

    const requestedDeviceId = typeof body?.deviceId === 'string' ? body.deviceId.trim() : '';
    const targetPrecheck = resolveTargetMobileDevice(mobileSseClients, requestedDeviceId);
    if (!targetPrecheck || !targetPrecheck.client) {
      return { statusCode: 503, payload: { ok: false, error: 'no_mobile_device_online' } };
    }

    let sha256 = '';
    try {
      sha256 = await computeFileSha256Async(realPath);
    } catch {
      return { statusCode: 500, payload: { ok: false, error: 'Failed to read APK file for hashing' } };
    }

    const now = nowFn();
    purgeExpiredApkTokens(now);
    purgeExpiredAsyncRpcs(now);

    const ttlMs = Math.max(1000, Number(apkPushTokenTtlMs) || APK_PUSH_TOKEN_TTL_MS);
    const maxDownloads = Math.max(1, Math.trunc(Number(apkPushMaxDownloads) || APK_PUSH_MAX_DOWNLOADS));
    const downloadToken = randomBytes(32).toString('hex');
    const requestId = `apk-${now}-${randomBytes(8).toString('hex')}`;
    const downloadPath = `/api/mobile/apk-push/${downloadToken}`;
    const silentInstall = Boolean(body?.silentInstall);
    const isAsync = body?.async === true;

    const tokenEntry = {
      filePath: realPath,
      fileName: metaCheck.fileName,
      sha256,
      size: metaCheck.size,
      deviceId: targetPrecheck.deviceId,
      createdAt: now,
      expiresAt: now + ttlMs,
      remainingDownloads: maxDownloads,
    };
    apkPushTokens.set(downloadToken, tokenEntry);

    const rpcPayload = createReverseRpcPayload({
      requestId,
      kind: 'install_apk',
      downloadPath,
      fileName: metaCheck.fileName,
      sha256,
      size: metaCheck.size,
      silentInstall,
    });

    if (isAsync) {
      const deliveredTarget = sendSseRpcPayload(requestedDeviceId, rpcPayload);
      if (!deliveredTarget) {
        apkPushTokens.delete(downloadToken);
        return { statusCode: 503, payload: { ok: false, error: 'no_mobile_device_online' } };
      }
      tokenEntry.deviceId = deliveredTarget.deviceId;
      asyncRpcDevices.set(requestId, {
        deviceId: deliveredTarget.deviceId,
        expiresAt: now + ttlMs,
      });
      return {
        statusCode: 200,
        payload: {
          ok: true,
          requestId,
          deviceId: deliveredTarget.deviceId,
          downloadToken,
          downloadPath,
          fileName: metaCheck.fileName,
          sha256,
          size: metaCheck.size,
        },
      };
    }

    const rawTimeout = Number(body?.timeoutMs);
    const timeoutMs = Number.isFinite(rawTimeout) && rawTimeout > 0
      ? Math.max(100, Math.min(MAX_MOBILE_RPC_TIMEOUT_MS, Math.trunc(rawTimeout)))
      : DEFAULT_APK_PUSH_TIMEOUT_MS;

    const waitPromise = awaitMobileRpcReply(requestId, targetPrecheck.deviceId, timeoutMs, opts.onAbort);
    const deliveredTarget = sendSseRpcPayload(requestedDeviceId, rpcPayload);
    if (!deliveredTarget) {
      apkPushTokens.delete(downloadToken);
      const pending = pendingMobileRpcs.get(requestId);
      if (pending) {
        pendingMobileRpcs.delete(requestId);
        if (pending.timer) clearTimeout(pending.timer);
      }
      return { statusCode: 503, payload: { ok: false, error: 'no_mobile_device_online' } };
    }
    if (deliveredTarget.deviceId !== targetPrecheck.deviceId) {
      tokenEntry.deviceId = deliveredTarget.deviceId;
      const pending = pendingMobileRpcs.get(requestId);
      if (pending) pending.deviceId = deliveredTarget.deviceId;
    }

    const reply = await waitPromise;
    if (reply.timedOut) {
      return { statusCode: 504, payload: { ok: false, error: 'mobile_rpc_timeout', requestId } };
    }
    if (reply.statusCode === 503) {
      return { statusCode: 503, payload: { ok: false, error: reply.error || 'mobile_device_disconnected', requestId } };
    }
    return {
      statusCode: 200,
      payload: {
        ok: Boolean(reply.ok),
        requestId,
        deviceId: deliveredTarget.deviceId,
        downloadToken,
        downloadPath,
        fileName: metaCheck.fileName,
        sha256,
        size: metaCheck.size,
        ...(reply.result !== undefined ? { result: reply.result } : {}),
        ...(reply.error !== undefined ? { error: reply.error } : {}),
      },
    };
  }

  function writeMobileSseRaw(frame, filterFn = null) {
    for (const [client, meta] of Array.from(mobileSseClients.entries())) {
      if (filterFn && !filterFn(meta)) continue;
      if (client.destroyed || client.writableEnded) {
        mobileSseClients.delete(client);
        try { meta?.closeStream?.(); } catch {}
        continue;
      }
      try {
        client.write(frame);
      } catch {
        mobileSseClients.delete(client);
        try { meta?.closeStream?.(); } catch {}
      }
    }
  }

  function broadcast(eventName, payload) {
    if (mobileSseClients.size === 0) return;
    mobileEventSeq += 1;
    const envelope = {
      seq: mobileEventSeq,
      ts: nowFn(),
      ...(payload && typeof payload === 'object' ? payload : { value: payload }),
    };
    const frame = `event: ${eventName}\ndata: ${JSON.stringify(envelope)}\n\n`;
    writeMobileSseRaw(frame, (meta) => meta?.kind !== 'desktop-stream');
  }

  function disconnectMobileSseByDeviceIds(deviceIdSet) {
    for (const [client, meta] of Array.from(mobileSseClients.entries())) {
      if (!deviceIdSet.has(meta.deviceId)) continue;
      mobileSseClients.delete(client);
      try {
        if (!client.destroyed && !client.writableEnded) {
          client.write('event: revoked\ndata: {"reason":"token-revoked"}\n\n');
          client.end();
        }
      } catch {}
      try { meta?.closeStream?.(); } catch {}
    }
    failPendingRpcsByDeviceIds(deviceIdSet, 'mobile_device_revoked');
  }

  function evictExcessMobileSseClients() {
    while (mobileSseClients.size >= MAX_MOBILE_SSE_CLIENTS) {
      const oldest = mobileSseClients.keys().next().value;
      if (!oldest) break;
      const meta = mobileSseClients.get(oldest);
      mobileSseClients.delete(oldest);
      try {
        if (!oldest.destroyed && !oldest.writableEnded) {
          oldest.write('event: superseded\ndata: {"reason":"max-mobile-clients"}\n\n');
          oldest.end();
        }
      } catch {}
      try { meta?.closeStream?.(); } catch {}
    }
  }

  function attachDesktopSseStream(res, deviceId, onStreamClose) {
    evictExcessMobileSseClients();
    mobileSseClients.set(res, {
      deviceId,
      connectedAt: nowFn(),
      kind: 'desktop-stream',
      closeStream: onStreamClose,
    });
    const detach = () => {
      mobileSseClients.delete(res);
    };
    res.on('close', detach);
    res.on('error', detach);
  }

  const mobileHeartbeatTimer = setInterval(() => {
    writeMobileSseRaw(': ping\n\n');
  }, Math.max(1000, Number(heartbeatMs) || DEFAULT_MOBILE_HEARTBEAT_MS));
  mobileHeartbeatTimer.unref?.();

  // ==================== ACP 全双工隧道池（上限 4、零僵尸进程） ====================
  /** @type {Set<{ deviceId: string, appDataDir: string, createdAt: number, close: () => void }>} */
  const activeAcpTunnels = new Set();

  function spawnAgyForTunnel(appDataDir) {
    if (typeof customSpawnAgyProcess === 'function') {
      return customSpawnAgyProcess(appDataDir);
    }
    const agyBin = resolveAgyBinaryFn(process.env, fs.existsSync, process.platform);
    return spawnChild(agyBin, ['acp', '--stdio', '--app-data-dir', appDataDir], {
      shell: false,
      windowsHide: true,
      stdio: ['pipe', 'pipe', 'pipe'],
    });
  }

  function disconnectAcpTunnelsByDeviceIds(deviceIdSet) {
    for (const tunnel of Array.from(activeAcpTunnels)) {
      if (!deviceIdSet.has(tunnel.deviceId)) continue;
      try { tunnel.close(); } catch {}
    }
  }

  // ==================== 资产扫描与 mtime+size 缓存 ====================
  const MAX_FILE_HASH_CACHE_ENTRIES = 1024;
  /** @type {Map<string, { size: number, mtimeMs: number, sha256: string }>} */
  const fileHashCache = new Map();
  let cachedManifestSignature = '';
  let cachedManifestPayload = null;

  function computeCachedSha256(absPath, statObj) {
    const mtimeKey = Math.trunc(statObj.mtimeMs);
    const hit = fileHashCache.get(absPath);
    if (hit && hit.size === statObj.size && hit.mtimeMs === mtimeKey) {
      return hit.sha256;
    }
    const sha256 = sha256Hex(fs.readFileSync(absPath));
    if (fileHashCache.size >= MAX_FILE_HASH_CACHE_ENTRIES) {
      const oldestKey = fileHashCache.keys().next().value;
      if (oldestKey !== undefined) fileHashCache.delete(oldestKey);
    }
    fileHashCache.set(absPath, { size: statObj.size, mtimeMs: mtimeKey, sha256 });
    return sha256;
  }

  function scanAssetManifest(categoryFilter = '') {
    const entries = [];
    const seenRelPaths = new Set();
    const seenAbsPaths = new Set();

    const walkDir = (absRoot, dirAbs, relPrefix, allowedExts = MOBILE_ASSET_MIME_MAP) => {
      if (!dirAbs || !fs.existsSync(dirAbs)) return;
      let dirEntries;
      try {
        dirEntries = fs.readdirSync(dirAbs, { withFileTypes: true });
      } catch {
        return;
      }
      for (const ent of dirEntries) {
        if (!ent || ent.name.startsWith('.')) continue;
        const fullAbs = path.join(dirAbs, ent.name);
        const relPosix = relPrefix ? `${relPrefix}/${ent.name}` : ent.name;
        if (ent.isDirectory()) {
          walkDir(absRoot, fullAbs, relPosix, allowedExts);
          continue;
        }
        if (!ent.isFile()) continue;
        const ext = path.extname(ent.name).toLowerCase();
        const mime = allowedExts[ext];
        if (!mime) continue;
        if (seenRelPaths.has(relPosix)) continue;
        let realAbs;
        let st;
        try {
          realAbs = fs.realpathSync(fullAbs);
          if (!realAbs.startsWith(absRoot + path.sep)) continue;
          st = fs.statSync(realAbs);
          if (!st.isFile()) continue;
        } catch {
          continue;
        }
        seenRelPaths.add(relPosix);
        seenAbsPaths.add(realAbs);
        entries.push({
          relPosix,
          absPath: realAbs,
          category: classifyAssetCategory(relPosix),
          size: st.size,
          mtimeMs: Math.trunc(st.mtimeMs),
          mime,
        });
      }
    };

    if (resolvedAssetsDir && fs.existsSync(resolvedAssetsDir)) {
      let realAssetsRoot = '';
      try {
        realAssetsRoot = fs.realpathSync(resolvedAssetsDir);
      } catch {
        realAssetsRoot = '';
      }
      if (realAssetsRoot) {
        // 按约定顺序扫描核心目录：sprites/heroic、sprites、triviews、audio/voices、audio/headpat、audio
        const scanTargets = [
          'sprites/heroic',
          'sprites',
          'triviews',
          'audio/voices',
          'audio/headpat',
          'audio/startup-relay',
          'audio',
        ];
        for (const sub of scanTargets) {
          walkDir(realAssetsRoot, path.join(realAssetsRoot, ...sub.split('/')), sub);
        }
      }
    }

    // 补充扫描已下载的 4 角色完整语音包（hydrogen / carbon / claude / gpt）
    if (resolvedVoicePackDir && fs.existsSync(resolvedVoicePackDir)) {
      let realVpRoot = '';
      try {
        realVpRoot = fs.realpathSync(resolvedVoicePackDir);
      } catch {
        realVpRoot = '';
      }
      if (realVpRoot) {
        for (const role of EXTRA_VOICE_ROLES) {
          walkDir(
            realVpRoot,
            path.join(realVpRoot, role),
            `audio/voices/${role}`,
            { '.mp3': 'audio/mpeg' },
          );
        }
      }
    }

    entries.sort((a, b) => a.relPosix.localeCompare(b.relPosix));

    // 清理已消失文件的哈希缓存
    for (const cachedAbs of Array.from(fileHashCache.keys())) {
      if (!seenAbsPaths.has(cachedAbs)) {
        fileHashCache.delete(cachedAbs);
      }
    }

    const signature = entries.map((e) => `${e.relPosix}|${e.size}|${e.mtimeMs}`).join('\n');
    if (signature !== cachedManifestSignature || !cachedManifestPayload) {
      let totalBytes = 0;
      const categories = {};
      const items = entries.map((e) => {
        const sha256 = computeCachedSha256(e.absPath, { size: e.size, mtimeMs: e.mtimeMs });
        totalBytes += e.size;
        if (!categories[e.category]) categories[e.category] = { count: 0, bytes: 0 };
        categories[e.category].count += 1;
        categories[e.category].bytes += e.size;
        return {
          path: e.relPosix,
          category: e.category,
          size: e.size,
          sha256,
          mime: e.mime,
        };
      });
      cachedManifestSignature = signature;
      cachedManifestPayload = {
        ok: true,
        totalBytes,
        itemCount: items.length,
        categories,
        items,
      };
    }

    const filter = String(categoryFilter || '').trim();
    if (!filter) return cachedManifestPayload;
    const filteredItems = cachedManifestPayload.items.filter((it) => it.category === filter);
    const filteredBytes = filteredItems.reduce((sum, it) => sum + it.size, 0);
    return {
      ok: true,
      category: filter,
      totalBytes: filteredBytes,
      itemCount: filteredItems.length,
      items: filteredItems,
    };
  }

  /**
   * 严格安全解析待分发的静态资产文件（防目录穿越、符号链接逃逸与非白名单扩展名）。
   * @param {string} rawRelPath
   */
  function resolveSafeAssetFile(rawRelPath) {
    const raw = String(rawRelPath || '').trim();
    if (!raw) {
      return { ok: false, status: 400, error: 'Missing path parameter' };
    }
    // 禁止空字节、反斜杠、驱动器前缀、首尾斜杠、.. 或编码穿越
    if (
      raw.includes('\0') ||
      raw.includes('\\') ||
      raw.includes('..') ||
      raw.startsWith('/') ||
      /^[a-z]:/i.test(raw) ||
      /%2e/i.test(raw) ||
      /%2f/i.test(raw) ||
      /%5c/i.test(raw)
    ) {
      return { ok: false, status: 403, error: 'Forbidden asset path' };
    }

    const ext = path.extname(raw).toLowerCase();
    const mime = MOBILE_ASSET_MIME_MAP[ext];
    if (!mime) {
      return { ok: false, status: 403, error: `Disallowed asset extension: ${ext || '(none)'}` };
    }

    // 1. 主查找：repo/assets 根目录内严格包含校验
    if (resolvedAssetsDir && fs.existsSync(resolvedAssetsDir)) {
      const realAssetsRoot = fs.realpathSync(resolvedAssetsDir);
      const candidate = path.resolve(realAssetsRoot, raw);
      if (!candidate.startsWith(realAssetsRoot + path.sep)) {
        return { ok: false, status: 403, error: 'Forbidden asset path escape' };
      }
      if (fs.existsSync(candidate)) {
        let realTarget;
        try {
          realTarget = fs.realpathSync(candidate);
        } catch {
          return { ok: false, status: 404, error: 'Asset not accessible' };
        }
        if (!realTarget.startsWith(realAssetsRoot + path.sep)) {
          return { ok: false, status: 403, error: 'Forbidden symlink escape' };
        }
        const st = fs.statSync(realTarget);
        if (!st.isFile()) {
          return { ok: false, status: 403, error: 'Asset path is not a file' };
        }
        return { ok: true, absPath: realTarget, stat: st, mime };
      }
    }

    // 2. 兜底查找：已安装语音包中的 4 角色语音（audio/voices/<role>/<id>.mp3）
    const vm = VOICE_PACK_FILE_RE.exec(raw);
    if (vm && resolvedVoicePackDir && fs.existsSync(resolvedVoicePackDir)) {
      const realVpRoot = fs.realpathSync(resolvedVoicePackDir);
      const role = vm[1].toLowerCase();
      const fileStem = vm[2];
      const candidate = path.resolve(realVpRoot, role, `${fileStem}.mp3`);
      if (!candidate.startsWith(realVpRoot + path.sep)) {
        return { ok: false, status: 403, error: 'Forbidden voice pack path escape' };
      }
      if (fs.existsSync(candidate)) {
        let realTarget;
        try {
          realTarget = fs.realpathSync(candidate);
        } catch {
          return { ok: false, status: 404, error: 'Voice asset not accessible' };
        }
        if (!realTarget.startsWith(realVpRoot + path.sep)) {
          return { ok: false, status: 403, error: 'Forbidden voice symlink escape' };
        }
        const st = fs.statSync(realTarget);
        if (!st.isFile()) {
          return { ok: false, status: 403, error: 'Voice asset path is not a file' };
        }
        return { ok: true, absPath: realTarget, stat: st, mime: 'audio/mpeg' };
      }
    }

    return { ok: false, status: 404, error: 'Asset not found' };
  }

  /**
   * 规范化、消解符号链接并严格执行敏感文件/系统目录黑名单校验的只读文件解析器。
   * @param {string} rawPath
   */
  function resolveSafeReadableFile(rawPath) {
    const raw = String(rawPath || '').trim();
    if (!raw) {
      return { ok: false, status: 400, error: 'Missing path parameter' };
    }
    const normalized = normalizeReadableFilePath(raw);
    if (!normalized) {
      if (isSensitiveReadablePath(raw)) {
        return { ok: false, status: 403, error: 'Access denied: sensitive file or system path' };
      }
      return { ok: false, status: 400, error: 'Invalid or non-absolute file path' };
    }
    if (isSensitiveReadablePath(normalized)) {
      return { ok: false, status: 403, error: 'Access denied: sensitive file or system path' };
    }

    let realPath;
    try {
      realPath = fs.realpathSync(normalized);
    } catch (err) {
      if (err && (err.code === 'EACCES' || err.code === 'EPERM')) {
        return { ok: false, status: 403, error: 'Access denied: permission denied' };
      }
      return { ok: false, status: 404, error: 'File not found' };
    }

    if (isSensitiveReadablePath(realPath)) {
      return { ok: false, status: 403, error: 'Access denied: sensitive file or system path' };
    }

    let stat;
    try {
      stat = fs.statSync(realPath);
    } catch {
      return { ok: false, status: 404, error: 'File not found' };
    }
    if (!stat.isFile()) {
      return { ok: false, status: 400, error: 'Path is not a regular file' };
    }

    return { ok: true, absPath: realPath, stat };
  }

  // ==================== 快照构建辅助 ====================
  function buildThemeSyncPayload(cfg = getEnrichedThemeConfig()) {
    let shareCode = '';
    if (cfg?.activeThemePack && cfg.activeThemePack.id && !['official-gemineko', 'official-carbon-obsidian'].includes(cfg.activeThemePack.id)) {
      const enc = encodeThemeShareCode(cfg.activeThemePack);
      if (enc.ok) shareCode = enc.shareCode;
    }
    if (!shareCode && packManager?.exportThemePack) {
      const safeExportId = `sync-${String(cfg?.preset || 'auto').replace(/[^a-z0-9-]+/gi, '-').toLowerCase()}`;
      const exp = packManager.exportThemePack(cfg, { id: safeExportId });
      if (exp?.ok && exp.shareCode) shareCode = exp.shareCode;
    }
    return {
      ok: true,
      activeThemeId: String(cfg?.activeThemePackId || 'official-gemineko'),
      preset: String(cfg?.preset || 'auto'),
      accentMode: String(cfg?.accentMode || 'follow-role'),
      themeIntensity: String(cfg?.themeIntensity || 'optical-neko'),
      cornerRadius: String(cfg?.cornerRadius || 'soft'),
      motionLevel: String(cfg?.motionLevel || 'standard'),
      ambientIntensity: Number(cfg?.ambientIntensity ?? 85),
      shareCode,
      updatedAt: Number(cfg?.updatedAt || nowFn()),
    };
  }

  function buildWidgetSyncPayload(cfg = getEnrichedThemeConfig(), preferredSlot = '') {
    const slots = { ...(cfg?.widgetSlots || {}) };
    const activePacks = cfg?.activeWidgetPacks || widgetPackManager?.resolveActiveWidgetPacks?.(slots) || {};
    let shareCode = '';
    const candidateSlots = preferredSlot && WIDGET_SLOT_MAP.has(preferredSlot)
      ? [preferredSlot]
      : ['model-selector', ...WIDGET_SLOT_CATALOG.map((s) => s.id)];
    for (const slotId of candidateSlots) {
      const pack = activePacks[slotId];
      if (pack && pack.id && pack.id !== 'native') {
        const enc = encodeWidgetShareCode(pack);
        if (enc.ok && enc.shareCode) {
          shareCode = enc.shareCode;
          break;
        }
      }
    }
    return {
      ok: true,
      slots,
      slotCount: Object.keys(slots).length || WIDGET_SLOT_CATALOG.length,
      shareCode,
      updatedAt: Number(cfg?.updatedAt || nowFn()),
    };
  }

  function buildAchievementsSnapshot(cfg = getEnrichedThemeConfig()) {
    const unlocked = Array.from(ALLOWED_ACHIEVEMENT_IDS);
    const stats = cfg?.achievements?.stats || {};
    const eggUnlocked = Array.isArray(cfg?.easterEggs?.unlocked) ? cfg.easterEggs.unlocked : [];
    const eggUnlockedAt = {};
    for (const id of eggUnlocked) {
      if (persisted.easterEggUnlockedAt[id]) {
        eggUnlockedAt[id] = persisted.easterEggUnlockedAt[id];
      }
    }
    return {
      retired: true,
      unlocked,
      total: ACHIEVEMENT_CATALOG.length,
      unlockedAt: {},
      stats,
      rewards: collectUnlockedRewards(unlocked),
      easterEggs: {
        unlocked: eggUnlocked,
        unlockedAt: eggUnlockedAt,
        publicTotal: PUBLIC_EASTER_EGG_IDS.size,
      },
      updatedAt: Number(cfg?.updatedAt || nowFn()),
    };
  }

  function buildSanitizedStatus(desktopLiveSummary = null, authedDevice = null, antigravityStatus = null) {
    const cfg = getEnrichedThemeConfig();
    let live = null;
    try {
      live = getLiveActivity();
    } catch {
      live = null;
    }
    let swarmSnap = null;
    try {
      swarmSnap = getSwarmSnapshot();
    } catch {
      swarmSnap = null;
    }

    const activeCharacter = String(live?.role || cfg?.voice?.lastRole || 'neon');
    const activeMood = String(live?.action || 'idle');
    const activeSessions = [];

    if (live && live.conversationId) {
      activeSessions.push({
        id: String(live.conversationId).slice(0, 64),
        kind: 'conversation',
        title: String(live.phaseLabel || '活跃对话').slice(0, 64),
        active: Boolean(live.active),
        phase: String(live.phase || 'idle').slice(0, 32),
        character: String(live.role || activeCharacter).slice(0, 24),
        mood: String(live.action || 'idle').slice(0, 24),
        model: String(live.model || '').slice(0, 64),
        updatedAt: Number(live.updatedAt || nowFn()),
      });
    }

    if (swarmSnap && swarmSnap.swarm) {
      const members = Array.isArray(swarmSnap.members) ? swarmSnap.members : [];
      activeSessions.push({
        id: String(swarmSnap.swarm).slice(0, 64),
        kind: 'swarm',
        title: String(swarmSnap.title || 'Gemineko Hive').slice(0, 64),
        active: !swarmSnap.finished && members.some((m) => m.status === 'working' || m.status === 'running'),
        finished: Boolean(swarmSnap.finished),
        memberCount: members.filter((m) => !m.killed).length,
        members: members
          .filter((m) => !m.killed)
          .slice(0, 16)
          .map((m) => ({
            name: String(m.name || '').slice(0, 32),
            role: String(m.role || 'worker').slice(0, 24),
            status: String(m.status || 'idle').slice(0, 24),
            mood: String(m.action || 'idle').slice(0, 24),
          })),
        updatedAt: nowFn(),
      });
    }

    const listenPort = Number(getPort() || 0);
    const lanUrls =
      listenPort > 0 && isLanBound()
        ? discoverLanIpv4Addresses(getNetworkInterfaces).map((ip) => `http://${ip}:${listenPort}`)
        : [];

    const resolvedRole = authedDevice ? normalizeDeviceRole(authedDevice.role) : 'member';
    const mapQuotaPoolEntry = (groupObj, observedAtMs) => {
      if (!groupObj || typeof groupObj !== 'object') return null;
      const now = nowFn();
      const fiveHourExpired =
        Number.isFinite(Number(groupObj.fiveHourResetAtMs)) &&
        Number(groupObj.fiveHourResetAtMs) > 0 &&
        Number(groupObj.fiveHourResetAtMs) <= now;
      const weeklyExpired =
        Number.isFinite(Number(groupObj.weeklyResetAtMs)) &&
        Number(groupObj.weeklyResetAtMs) > 0 &&
        Number(groupObj.weeklyResetAtMs) <= now;
      const fiveHourRemainingPct =
        !fiveHourExpired &&
        groupObj.fiveHourRemainingPct !== null &&
        groupObj.fiveHourRemainingPct !== undefined &&
        Number.isFinite(Number(groupObj.fiveHourRemainingPct))
          ? Math.max(0, Math.min(100, Math.round(Number(groupObj.fiveHourRemainingPct))))
          : null;
      const weeklyRemainingPct =
        !weeklyExpired &&
        groupObj.weeklyRemainingPct !== null &&
        groupObj.weeklyRemainingPct !== undefined &&
        Number.isFinite(Number(groupObj.weeklyRemainingPct))
          ? Math.max(0, Math.min(100, Math.round(Number(groupObj.weeklyRemainingPct))))
          : null;
      const windowCandidates = [fiveHourRemainingPct, weeklyRemainingPct].filter((v) => v !== null);
      const rawPct =
        windowCandidates.length > 0
          ? Math.min(...windowCandidates)
          : Number.isFinite(Number(groupObj.effectiveRemainingPct)) && groupObj.effectiveRemainingPct !== null
            ? Number(groupObj.effectiveRemainingPct)
            : null;
      if (rawPct === null) return null;
      const remainingPct = Math.max(0, Math.min(100, Math.round(rawPct)));
      const bottleneck =
        fiveHourRemainingPct !== null && weeklyRemainingPct !== null
          ? (fiveHourRemainingPct <= weeklyRemainingPct ? '5h' : 'weekly')
          : fiveHourRemainingPct !== null
            ? '5h'
            : weeklyRemainingPct !== null
              ? 'weekly'
              : (typeof groupObj.bottleneck === 'string' ? groupObj.bottleneck : null);
      const resetAtMs = Number(groupObj.resetAtMs || groupObj.fiveHourResetAtMs || groupObj.weeklyResetAtMs || 0);
      const resetAt = resetAtMs > 0 ? new Date(resetAtMs).toISOString() : null;
      const fiveHourResetAtMs = Number(groupObj.fiveHourResetAtMs || 0);
      const weeklyResetAtMs = Number(groupObj.weeklyResetAtMs || 0);
      const fiveHourResetAt = fiveHourResetAtMs > 0 ? new Date(fiveHourResetAtMs).toISOString() : null;
      const weeklyResetAt = weeklyResetAtMs > 0 ? new Date(weeklyResetAtMs).toISOString() : null;
      const mapForecast = (fc) => {
        if (!fc || typeof fc !== 'object') return null;
        return {
          remainingPct: Number.isFinite(Number(fc.remainingPct)) ? Number(fc.remainingPct) : null,
          usedPct: Number.isFinite(Number(fc.usedPct)) ? Number(fc.usedPct) : null,
          burnRatePctPerHour: Number.isFinite(Number(fc.burnRatePctPerHour)) ? Number(fc.burnRatePctPerHour) : null,
          etaToEmptyMs: Number.isFinite(Number(fc.etaToEmptyMs)) ? Number(fc.etaToEmptyMs) : null,
          remainingWindowMs: Number.isFinite(Number(fc.remainingWindowMs)) ? Number(fc.remainingWindowMs) : null,
          willExhaust: Boolean(fc.willExhaust),
          projectedTotalUsedPct: Number.isFinite(Number(fc.projectedTotalUsedPct)) ? Number(fc.projectedTotalUsedPct) : null,
          poolTokensInWindow: Number.isFinite(Number(fc.poolTokensInWindow)) ? Number(fc.poolTokensInWindow) : 0,
          estimatedFullTokens: Number.isFinite(Number(fc.estimatedFullTokens)) ? Number(fc.estimatedFullTokens) : null,
          basis: String(fc.basis || 'unknown'),
        };
      };
      const fiveHourForecast = mapForecast(groupObj.fiveHourForecast);
      const weeklyForecast = mapForecast(groupObj.weeklyForecast);
      const state = remainingPct <= 0 ? 'exhausted' : remainingPct <= 20 ? 'low' : 'ok';
      const updatedAt = observedAtMs > 0 ? new Date(observedAtMs).toISOString() : null;
      return {
        remainingPct,
        ...(fiveHourRemainingPct !== null ? { fiveHourRemainingPct } : {}),
        ...(weeklyRemainingPct !== null ? { weeklyRemainingPct } : {}),
        ...(bottleneck ? { bottleneck } : {}),
        resetAt,
        ...(fiveHourResetAt ? { fiveHourResetAt } : {}),
        ...(weeklyResetAt ? { weeklyResetAt } : {}),
        ...(fiveHourForecast ? { fiveHourForecast } : {}),
        ...(weeklyForecast ? { weeklyForecast } : {}),
        state,
        updatedAt,
      };
    };
    let quotaPools = null;
    let telemetrySummary = null;
    try {
      const fullOverview = typeof getTelemetryOverview === 'function' ? getTelemetryOverview('') : null;
      const qOverview = (typeof getQuotaOverview === 'function' ? getQuotaOverview() : null) || fullOverview?.quota || null;
      const groups = qOverview && typeof qOverview === 'object' ? qOverview.groups : null;
      if (groups && typeof groups === 'object') {
        const observedAtMs = Number(qOverview.observedAtMs || 0);
        const gemini = mapQuotaPoolEntry(groups.gemini, observedAtMs);
        const claude = mapQuotaPoolEntry(groups.claude_gpt || groups.claude, observedAtMs);
        if (gemini || claude) {
          quotaPools = {
            gemini,
            claude,
            updatedAt: observedAtMs > 0 ? new Date(observedAtMs).toISOString() : null,
          };
        }
      }
      if (fullOverview && typeof fullOverview === 'object') {
        const cur = fullOverview.current && typeof fullOverview.current === 'object' ? fullOverview.current : null;
        const td = fullOverview.today && typeof fullOverview.today === 'object' ? fullOverview.today : null;
        const tm = fullOverview.thisMonth && typeof fullOverview.thisMonth === 'object' ? fullOverview.thisMonth : null;
        telemetrySummary = {
          generatedAt: fullOverview.generatedAt || null,
          current: cur
            ? {
                conversationId: String(cur.conversationId || ''),
                model: String(cur.model || ''),
                role: String(cur.role || 'neon'),
                quotaGroup: String(cur.quotaGroup || 'gemini'),
                usedTokens: Number(cur.usedTokens) || 0,
                contextLimit: Number(cur.contextLimit) || 500_000,
                contextWindowLimit: Number(cur.contextWindowLimit) || 512_000,
                contextPct: Number(cur.contextPct) || 0,
                contextWindowPct: Number(cur.contextWindowPct) || 0,
                contextBreakdown: cur.contextBreakdown || null,
                sessionInputTokens: Number(cur.sessionInputTokens) || 0,
                sessionCacheReadTokens: Number(cur.sessionCacheReadTokens) || 0,
                sessionOutputTokens: Number(cur.sessionOutputTokens) || 0,
                sessionTotalTokens: Number(cur.sessionTotalTokens) || 0,
                sessionTurns: Number(cur.sessionTurns) || 0,
                cacheHitPct: Number(cur.cacheHitPct) || 0,
                agentSplit: cur.agentSplit || null,
                speed: cur.speed || null,
              }
            : null,
          today: td
            ? {
                date: String(td.date || ''),
                turns: Number(td.turns) || 0,
                inputTokens: Number(td.inputTokens) || 0,
                cacheReadTokens: Number(td.cacheReadTokens) || 0,
                outputTokens: Number(td.outputTokens) || 0,
                totalTokens: Number(td.totalTokens) || 0,
                cacheHitPct: Number(td.cacheHitPct) || 0,
              }
            : null,
          thisMonth: tm
            ? {
                month: String(tm.month || ''),
                turns: Number(tm.turns) || 0,
                inputTokens: Number(tm.inputTokens) || 0,
                cacheReadTokens: Number(tm.cacheReadTokens) || 0,
                outputTokens: Number(tm.outputTokens) || 0,
                totalTokens: Number(tm.totalTokens) || 0,
                cacheHitPct: Number(tm.cacheHitPct) || 0,
              }
            : null,
        };
      }
    } catch {
      quotaPools = null;
      telemetrySummary = null;
    }

    return {
      ok: true,
      version: String(serverVersion),
      hostName: String(hostName),
      lanBound: Boolean(isLanBound()),
      lanUrls,
      bridgeProtocol: MOBILE_BRIDGE_PROTOCOL,
      acpTunnelSupported: true,
      activeCharacter,
      activeMood,
      activeThemeId: String(cfg?.activeThemePackId || 'official-gemineko'),
      activePreset: String(cfg?.preset || 'auto'),
      widgetSlotCount: Object.keys(cfg?.widgetSlots || {}).length || WIDGET_SLOT_CATALOG.length,
      activeSessions,
      deviceRole: resolvedRole,
      isAdmin: resolvedRole === 'admin',
      relayConfigured: Boolean(desktopControl.isRelayConfigured?.()),
      ...(quotaPools ? { quotaPools } : {}),
      ...(telemetrySummary ? { telemetry: telemetrySummary } : {}),
      ...(antigravityStatus
        ? {
            antigravity: {
              installed: Boolean(antigravityStatus.installed),
              running: Boolean(antigravityStatus.running),
              version: String(antigravityStatus.version || ''),
            },
          }
        : {}),
      ...(desktopLiveSummary ? { desktopLive: desktopLiveSummary } : {}),
    };
  }

  function sendJson(res, status, data) {
    const body = JSON.stringify(data);
    res.writeHead(status, {
      ...MOBILE_CORS_HEADERS,
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    });
    res.end(body);
  }

  // 本机管理型配对路由严禁下发跨源 CORS 头（尤其是 Access-Control-Allow-Origin: *）
  function sendLocalJson(res, status, data) {
    const body = JSON.stringify(data);
    res.writeHead(status, {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    });
    res.end(body);
  }

  function validateLocalAdminHeaders(req) {
    if (!isLoopbackHostHeader(req?.headers?.host)) {
      return { ok: false, error: 'Forbidden: Host header must be loopback' };
    }
    if (!isAllowedLoopbackOriginHeader(req?.headers?.origin)) {
      return { ok: false, error: 'Forbidden: cross-origin request rejected' };
    }
    return { ok: true };
  }

  async function readBodyCapped(req, maxBytes = DEFAULT_MOBILE_MAX_BODY_BYTES) {
    return readJsonBody(req, maxBytes);
  }

  const desktopLive = injectedDesktopLive || createDesktopLiveService({
    getAppDataDirs,
    getCandidateAppDataDirs,
    getActiveConversationId,
    getLiveActivity,
    fetchImpl,
    disableNetwork,
    sendJson,
    readJsonBody: readBodyCapped,
    corsHeaders: MOBILE_CORS_HEADERS,
    attachSseStream: attachDesktopSseStream,
    isStreamCapacityFull: () => mobileSseClients.size >= MAX_MOBILE_SSE_CLIENTS,
    heartbeatMs,
    nowFn,
    ...(desktopLiveOptions && typeof desktopLiveOptions === 'object' ? desktopLiveOptions : {}),
  });

  const desktopControl = injectedDesktopControl || createDesktopControl({
    fetchFn: fetchImpl,
    disableNetwork,
    nowFn,
    ...(desktopControlOptions && typeof desktopControlOptions === 'object' ? desktopControlOptions : {}),
  });

  function sendDesktopControlError(res, err) {
    const status = Number(err?.statusCode) || 500;
    const message = err instanceof Error ? err.message : String(err || 'Desktop control error');
    sendJson(res, status, {
      ok: false,
      error: message,
      ...(err?.currentSha256 !== undefined ? { currentSha256: err.currentSha256 } : {}),
    });
  }

  function requireAdminDevice(authedDevice, res) {
    if (normalizeDeviceRole(authedDevice?.role) !== 'admin') {
      sendJson(res, 403, { ok: false, error: 'Forbidden: admin device role required' });
      return false;
    }
    return true;
  }

  // ==================== 路由总分发（/api/mobile/*） ====================
  async function handleRequest(req, res, urlObj) {
    const pathname = urlObj.pathname;
    if (!pathname.startsWith('/api/mobile/')) {
      return false;
    }

    try {
      return await dispatchMobileRequest(req, res, urlObj, pathname);
    } catch (err) {
      if (err?.statusCode === 413 || err?.code === 'PAYLOAD_TOO_LARGE') {
        if (!res.headersSent) {
          const payload = JSON.stringify({ ok: false, error: 'Payload Too Large' });
          const baseHeaders = isLocalAdminPath(pathname)
            ? { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': String(Buffer.byteLength(payload)), 'Cache-Control': 'no-store' }
            : { ...MOBILE_CORS_HEADERS, 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': String(Buffer.byteLength(payload)), 'Cache-Control': 'no-store' };
          res.writeHead(413, baseHeaders);
          res.end(payload);
          const t = setTimeout(() => {
            try { req.destroy(); } catch {}
          }, 500);
          t.unref?.();
        }
        return true;
      }
      throw err;
    }
  }

  async function dispatchMobileRequest(req, res, urlObj, pathname) {
    if (req.method === 'OPTIONS') {
      if (isLocalAdminPath(pathname)) {
        if (!isRequestLoopback(req)) {
          sendLocalJson(res, 403, { ok: false, error: `Forbidden: ${pathname} is restricted to localhost` });
          return true;
        }
        const hdrCheck = validateLocalAdminHeaders(req);
        if (!hdrCheck.ok) {
          sendLocalJson(res, 403, { ok: false, error: hdrCheck.error });
          return true;
        }
        res.writeHead(204, { 'Cache-Control': 'no-store' });
        res.end();
        return true;
      }
      res.writeHead(204, MOBILE_CORS_HEADERS);
      res.end();
      return true;
    }

    // 1. POST /api/mobile/pair/start（严格仅允许本机 127.0.0.1 / ::1 + 回环 Host/Origin，禁 CORS *）
    if (req.method === 'POST' && pathname === '/api/mobile/pair/start') {
      if (!isRequestLoopback(req)) {
        sendLocalJson(res, 403, { ok: false, error: 'Forbidden: /api/mobile/pair/start is restricted to localhost' });
        return true;
      }
      const hdrCheck = validateLocalAdminHeaders(req);
      if (!hdrCheck.ok) {
        sendLocalJson(res, 403, { ok: false, error: hdrCheck.error });
        return true;
      }
      const now = nowFn();
      purgeExpiredPairCodes(now);
      while (activePairCodes.size >= Math.max(1, Number(maxActivePairCodes) || DEFAULT_MAX_ACTIVE_PAIR_CODES)) {
        const oldestKey = activePairCodes.keys().next().value;
        if (!oldestKey) break;
        activePairCodes.delete(oldestKey);
      }

      const pairId = randomBytes(8).toString('hex');
      const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
      const ttl = Math.max(5_000, Number(pairCodeTtlMs) || DEFAULT_PAIR_CODE_TTL_MS);
      const expiresAt = now + ttl;
      activePairCodes.set(pairId, {
        pairId,
        code,
        createdAt: now,
        expiresAt,
        failedAttempts: 0,
      });

      const port = Number(getPort() || 0);
      const lanIps = discoverLanIpv4Addresses(getNetworkInterfaces);
      const effectiveHosts = lanIps.length > 0 ? lanIps : ['127.0.0.1'];
      const lanUrls = effectiveHosts.map((ip) => `http://${ip}:${port}`);
      const primaryHost = effectiveHosts[0];
      const pairUri = `gemineko-bridge://pair?host=${encodeURIComponent(primaryHost)}&port=${port}&code=${code}`;

      sendLocalJson(res, 200, {
        ok: true,
        pairId,
        code,
        expiresAt,
        ttlMs: ttl,
        lanBound: Boolean(isLanBound()),
        lanUrls,
        pairUri,
      });
      return true;
    }

    // 2. POST /api/mobile/pair/exchange（允许局域网调用，一次性配对码 + 连续失败 5 次自动作废 + 16 KiB 体上限）
    if (req.method === 'POST' && pathname === '/api/mobile/pair/exchange') {
      const body = await readBodyCapped(req, PAIR_EXCHANGE_MAX_BODY_BYTES);
      const rawCode = String(body?.code || '').trim();
      const now = nowFn();
      purgeExpiredPairCodes(now);

      if (activePairCodes.size === 0) {
        sendJson(res, 401, { ok: false, error: 'Invalid or expired pairing code' });
        return true;
      }

      let matchedEntry = null;
      if (PAIR_CODE_RE.test(rawCode)) {
        for (const entry of activePairCodes.values()) {
          if (safeEqualStrings(rawCode, entry.code)) {
            matchedEntry = entry;
          }
        }
      }

      if (!matchedEntry) {
        const limit = Math.max(1, Number(maxPairFailures) || DEFAULT_MAX_PAIR_FAILURES);
        let invalidatedAny = false;
        let minRemaining = limit;
        for (const [pairId, entry] of Array.from(activePairCodes.entries())) {
          entry.failedAttempts += 1;
          const remaining = Math.max(0, limit - entry.failedAttempts);
          if (remaining < minRemaining) minRemaining = remaining;
          if (entry.failedAttempts >= limit) {
            activePairCodes.delete(pairId);
            invalidatedAny = true;
          }
        }
        if (invalidatedAny) {
          sendJson(res, 429, {
            ok: false,
            error: 'Too many failed pairing attempts; active pairing code invalidated',
            invalidated: true,
            remainingAttempts: 0,
          });
          return true;
        }
        sendJson(res, 401, {
          ok: false,
          error: 'Invalid or expired pairing code',
          remainingAttempts: minRemaining,
        });
        return true;
      }

      // 一次性配对码：匹配成功后立即作废
      activePairCodes.delete(matchedEntry.pairId);

      const rawDevName = String(body?.deviceName || '').replace(/[\r\n\t\0]/g, ' ').trim().slice(0, 64);
      const deviceName = rawDevName || 'Gemineko Android';
      const deviceId = resolvePairExchangeDeviceId(body?.deviceId, persisted.devices);

      const token = randomBytes(32).toString('hex');
      const tokenHash = sha256Hex(token);
      const clientIp = String(resolveClientIp(req) || '').slice(0, 64);

      const existingIdx = persisted.devices.findIndex((d) => d.deviceId === deviceId);
      const assignedRole = existingIdx >= 0
        ? normalizeDeviceRole(persisted.devices[existingIdx].role)
        : (persisted.devices.length === 0 ? 'admin' : 'member');
      const record = {
        deviceId,
        deviceName,
        tokenHash,
        pairedAt: now,
        lastSeenAt: now,
        remoteAddress: clientIp,
        role: assignedRole,
      };
      if (existingIdx >= 0) {
        persisted.devices[existingIdx] = record;
        disconnectMobileSseByDeviceIds(new Set([deviceId]));
        disconnectAcpTunnelsByDeviceIds(new Set([deviceId]));
      } else {
        persisted.devices.push(record);
      }
      savePersistedState();

      sendJson(res, 200, {
        ok: true,
        token,
        deviceId,
        deviceName,
        deviceRole: record.role,
        isAdmin: record.role === 'admin',
        serverName: String(hostName),
        serverVersion: String(serverVersion),
        bridgeProtocol: MOBILE_BRIDGE_PROTOCOL,
        acpTunnelSupported: true,
      });
      return true;
    }

    // 3. GET /api/mobile/pair/devices（管理型配对接口：仅本机 + 回环 Host/Origin，禁 CORS *）
    if (req.method === 'GET' && pathname === '/api/mobile/pair/devices') {
      if (!isRequestLoopback(req)) {
        sendLocalJson(res, 403, { ok: false, error: 'Forbidden: /api/mobile/pair/devices is restricted to localhost' });
        return true;
      }
      const hdrCheck = validateLocalAdminHeaders(req);
      if (!hdrCheck.ok) {
        sendLocalJson(res, 403, { ok: false, error: hdrCheck.error });
        return true;
      }
      sendLocalJson(res, 200, {
        ok: true,
        devices: persisted.devices.map((d) => ({
          deviceId: d.deviceId,
          deviceName: d.deviceName,
          role: normalizeDeviceRole(d.role),
          pairedAt: d.pairedAt,
          lastSeenAt: d.lastSeenAt,
          remoteAddress: d.remoteAddress,
        })),
      });
      return true;
    }

    // 3b. POST /api/mobile/devices/:deviceId/role（严格本机回环调权接口：admin / member）
    const roleMatch = req.method === 'POST' ? DEVICE_ROLE_UPDATE_RE.exec(pathname) : null;
    if (roleMatch) {
      if (!isRequestLoopback(req)) {
        sendLocalJson(res, 403, { ok: false, error: 'Forbidden: device role management is restricted to localhost' });
        return true;
      }
      const hdrCheck = validateLocalAdminHeaders(req);
      if (!hdrCheck.ok) {
        sendLocalJson(res, 403, { ok: false, error: hdrCheck.error });
        return true;
      }
      let targetDeviceId = '';
      try {
        targetDeviceId = decodeURIComponent(roleMatch[1] || '').trim();
      } catch {
        targetDeviceId = '';
      }
      const body = await readBodyCapped(req, PAIR_EXCHANGE_MAX_BODY_BYTES);
      const nextRole = body?.role === 'admin' || body?.role === 'member' ? body.role : '';
      if (!nextRole || !DEVICE_ID_RE.test(targetDeviceId)) {
        sendLocalJson(res, 400, { ok: false, error: 'Invalid deviceId or role (expected admin or member)' });
        return true;
      }
      const target = persisted.devices.find((d) => d.deviceId === targetDeviceId);
      if (!target) {
        sendLocalJson(res, 404, { ok: false, error: `Device not found: ${targetDeviceId}` });
        return true;
      }
      target.role = nextRole;
      savePersistedState();
      sendLocalJson(res, 200, {
        ok: true,
        deviceId: target.deviceId,
        deviceName: target.deviceName,
        role: target.role,
      });
      return true;
    }

    // 4. POST /api/mobile/pair/revoke（本机管理吊销指定或全部设备，或已授权远端设备吊销自身）
    if (req.method === 'POST' && pathname === '/api/mobile/pair/revoke') {
      const isLocal = isRequestLoopback(req);
      const authedDevice = authenticateRequest(req, urlObj, false);
      if (!isLocal && !authedDevice) {
        sendLocalJson(res, 401, { ok: false, error: 'Unauthorized: missing or invalid mobile bearer token' });
        return true;
      }

      if (isLocal) {
        const hdrCheck = validateLocalAdminHeaders(req);
        if (!hdrCheck.ok) {
          sendLocalJson(res, 403, { ok: false, error: hdrCheck.error });
          return true;
        }
      }

      const body = await readBodyCapped(req, PAIR_EXCHANGE_MAX_BODY_BYTES);
      const requestedDeviceId = typeof body?.deviceId === 'string' ? body.deviceId.trim() : '';
      const revokeAll = body?.all === true;

      if (!isLocal && authedDevice) {
        if (revokeAll || (requestedDeviceId && requestedDeviceId !== authedDevice.deviceId)) {
          sendJson(res, 403, { ok: false, error: 'Forbidden: remote device may only revoke its own token' });
          return true;
        }
        const targetId = authedDevice.deviceId;
        const before = persisted.devices.length;
        persisted.devices = persisted.devices.filter((d) => d.deviceId !== targetId);
        const revokedCount = before - persisted.devices.length;
        disconnectMobileSseByDeviceIds(new Set([targetId]));
        disconnectAcpTunnelsByDeviceIds(new Set([targetId]));
        savePersistedState();
        sendJson(res, 200, {
          ok: true,
          revokedCount,
          revokedDeviceIds: revokedCount > 0 ? [targetId] : [],
          remainingDevices: persisted.devices.length,
        });
        return true;
      }

      // 本机管理吊销（严禁下发 Access-Control-Allow-Origin: *）
      let revokedIds = [];
      if (revokeAll || !requestedDeviceId) {
        revokedIds = persisted.devices.map((d) => d.deviceId);
        persisted.devices = [];
      } else {
        const hit = persisted.devices.find((d) => d.deviceId === requestedDeviceId);
        if (hit) {
          revokedIds = [hit.deviceId];
          persisted.devices = persisted.devices.filter((d) => d.deviceId !== requestedDeviceId);
        }
      }
      if (revokedIds.length > 0) {
        disconnectMobileSseByDeviceIds(new Set(revokedIds));
        disconnectAcpTunnelsByDeviceIds(new Set(revokedIds));
        savePersistedState();
      }
      sendLocalJson(res, 200, {
        ok: true,
        revokedCount: revokedIds.length,
        revokedDeviceIds: revokedIds,
        remainingDevices: persisted.devices.length,
      });
      return true;
    }

    // ==================== 以下全部 /api/mobile/* 强制 Bearer Token 鉴权 ====================
    const allowQueryTok = req.method === 'GET' && pathname === '/api/mobile/events';
    const authedDevice = authenticateRequest(req, urlObj, allowQueryTok);
    if (!authedDevice) {
      sendJson(res, 401, { ok: false, error: 'Unauthorized: missing or invalid mobile bearer token' });
      return true;
    }

    // 5. GET /api/mobile/status
    if (req.method === 'GET' && pathname === '/api/mobile/status') {
      const [desktopLiveSummary, antigravityStatus] = await Promise.all([
        desktopLive.getStatusSummary(),
        desktopControl.getAntigravityStatus().catch(() => null),
        typeof refreshQuotaNow === 'function' ? refreshQuotaNow().catch(() => false) : Promise.resolve(false),
      ]);
      sendJson(res, 200, buildSanitizedStatus(desktopLiveSummary, authedDevice, antigravityStatus));
      return true;
    }

    // 5a. 全局规则（~/.gemini/AGENTS.md）、公网中继配置、管理员唤醒与升级桌面 Antigravity
    if (req.method === 'GET' && pathname === '/api/mobile/desktop/rules') {
      try {
        sendJson(res, 200, desktopControl.readGlobalRules());
      } catch (err) {
        sendDesktopControlError(res, err);
      }
      return true;
    }

    if (req.method === 'PUT' && pathname === '/api/mobile/desktop/rules') {
      if (!requireAdminDevice(authedDevice, res)) return true;
      const body = await readBodyCapped(req, GLOBAL_RULES_MAX_BYTES + 16 * 1024);
      try {
        sendJson(res, 200, desktopControl.writeGlobalRules(body));
      } catch (err) {
        sendDesktopControlError(res, err);
      }
      return true;
    }

    if (req.method === 'GET' && pathname === '/api/mobile/relay/config') {
      if (!requireAdminDevice(authedDevice, res)) return true;
      try {
        sendJson(res, 200, desktopControl.readRelayConfig());
      } catch (err) {
        sendDesktopControlError(res, err);
      }
      return true;
    }

    if (req.method === 'GET' && pathname === '/api/mobile/desktop/antigravity/status') {
      try {
        sendJson(res, 200, await desktopControl.getAntigravityStatus());
      } catch (err) {
        sendDesktopControlError(res, err);
      }
      return true;
    }

    if (req.method === 'POST' && pathname === '/api/mobile/desktop/antigravity/launch') {
      if (!requireAdminDevice(authedDevice, res)) return true;
      try {
        sendJson(res, 200, await desktopControl.launchAntigravity());
      } catch (err) {
        sendDesktopControlError(res, err);
      }
      return true;
    }

    if (req.method === 'GET' && pathname === '/api/mobile/desktop/antigravity/update/check') {
      if (!requireAdminDevice(authedDevice, res)) return true;
      try {
        sendJson(res, 200, await desktopControl.checkAntigravityUpdate());
      } catch (err) {
        sendDesktopControlError(res, err);
      }
      return true;
    }

    if (req.method === 'POST' && pathname === '/api/mobile/desktop/antigravity/update/apply') {
      if (!requireAdminDevice(authedDevice, res)) return true;
      const body = await readBodyCapped(req, PAIR_EXCHANGE_MAX_BODY_BYTES);
      try {
        const result = await desktopControl.startAntigravityUpgrade({ force: Boolean(body?.force) });
        sendJson(res, result.started ? 202 : 200, result);
      } catch (err) {
        sendDesktopControlError(res, err);
      }
      return true;
    }

    if (req.method === 'GET' && pathname === '/api/mobile/desktop/antigravity/update/job') {
      if (!requireAdminDevice(authedDevice, res)) return true;
      try {
        sendJson(res, 200, desktopControl.getUpgradeJobStatus());
      } catch (err) {
        sendDesktopControlError(res, err);
      }
      return true;
    }

    // 5b. L1 桌面原生会话直连 API（/api/mobile/desktop/*，复用 Bearer Token 鉴权）
    if (pathname.startsWith('/api/mobile/desktop/')) {
      return desktopLive.handleDesktopRequest(req, res, urlObj, {
        deviceId: authedDevice.deviceId,
      });
    }

    // 5c. GET /api/mobile/swarm/state（同步桌面端真实 Swarm 蜂巢成员、任务与公告板消息，同时聚合普通 invoke_subagent 子代理）
    if (req.method === 'GET' && pathname === '/api/mobile/swarm/state') {
      const activeConv = typeof getActiveConversationId === 'function' ? String(getActiveConversationId() || '').trim() : '';
      const requestedConv = String(urlObj.searchParams.get('conversationId') || '').trim() || activeConv;
      let snap = null;
      try {
        snap = typeof getSwarmSnapshot === 'function' ? getSwarmSnapshot(requestedConv) : null;
      } catch {
        snap = null;
      }
      const rawMembers = Array.isArray(snap?.members) ? snap.members : [];
      const members = rawMembers.map((m) => ({
        name: String(m?.name || ''),
        role: String(m?.role || (m?.name === 'coordinator' ? 'coordinator' : 'worker')),
        model: String(m?.model || ''),
        state: String(m?.killed ? 'killed' : (m?.action || m?.status || 'idle')),
        taskSummary: String(m?.currentTask || m?.note || '').slice(0, 240),
      }));
      // 聚合当前会话通过 invoke_subagent 派发的活跃/已完成子代理（补齐非 /swarm 模式的子代理可见性）
      const appDirs = typeof getAppDataDirs === 'function' ? (getAppDataDirs() || []) : [];
      const subagentMembers = readSubagentMembersForConversation(
        snap?.sourceConversationId || snap?.conversationId || requestedConv,
        appDirs,
      );
      const existingNames = new Set(members.map((m) => m.name.toLowerCase()));
      for (const sm of subagentMembers) {
        if (!existingNames.has(sm.name.toLowerCase())) {
          members.push(sm);
          existingNames.add(sm.name.toLowerCase());
        }
      }
      const rawGroups = Array.isArray(snap?.view?.groups) ? snap.view.groups : [];
      const tasks = [];
      for (let gi = 0; gi < rawGroups.length; gi += 1) {
        const g = rawGroups[gi];
        const gTitle = String(g?.title || g?.name || `Group ${gi + 1}`);
        const gItems = Array.isArray(g?.tasks) ? g.tasks : Array.isArray(g?.items) ? g.items : [];
        if (gItems.length > 0) {
          for (let ti = 0; ti < gItems.length; ti += 1) {
            const it = gItems[ti];
            tasks.push({
              id: String(it?.id || `${gi}-${ti}`),
              title: String(it?.title || it?.label || it?.text || gTitle).slice(0, 180),
              status: String(it?.status || it?.state || 'pending'),
              owner: String(it?.owner || it?.member || it?.agent || ''),
            });
          }
        } else {
          tasks.push({
            id: String(g?.id || `group-${gi}`),
            title: gTitle.slice(0, 180),
            status: String(g?.status || 'in_progress'),
            owner: String(g?.owner || ''),
          });
        }
      }
      if (tasks.length === 0) {
        for (const m of members) {
          if (m.name !== 'coordinator' && m.taskSummary) {
            tasks.push({
              id: `member-${m.name}`,
              title: m.taskSummary,
              status: m.state === 'killed' ? 'done' : m.state === 'waiting' || m.state === 'idle' ? 'pending' : 'in_progress',
              owner: m.name,
            });
          }
        }
      }
      const rawMsgs = Array.isArray(snap?.messages) ? snap.messages : [];
      const messages = rawMsgs.slice(-40).map((msg, idx) => ({
        seq: Number(msg?.seq) || idx + 1,
        agent: String(msg?.agent || 'coordinator'),
        time: String(msg?.time || ''),
        text: String(msg?.text || '').slice(0, 1200),
      }));
      const hasActiveSubagent = subagentMembers.some((m) => m.state === 'working');
      const hasSwarm = Boolean(snap?.swarm || members.length > 0 || messages.length > 0);
      sendJson(res, 200, {
        conversationId: snap?.sourceConversationId || snap?.conversationId || (requestedConv || null),
        active: (hasSwarm && !snap?.finished) || hasActiveSubagent,
        title: String(snap?.title || 'Gemineko Hive · 基米窝'),
        members,
        tasks: tasks.slice(0, 40),
        messages,
      });
      return true;
    }

    // 6. GET /api/mobile/events（独立移动 SSE 池，上限 16，与桌面 sseClients 彻底隔离）
    if (req.method === 'GET' && pathname === '/api/mobile/events') {
      evictExcessMobileSseClients();
      res.writeHead(200, {
        ...MOBILE_CORS_HEADERS,
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-store, no-transform',
        Connection: 'keep-alive',
        'X-Accel-Buffering': 'no',
      });
      mobileSseClients.set(res, {
        deviceId: authedDevice.deviceId,
        deviceName: authedDevice.deviceName || 'Gemineko Mobile',
        connectedAt: nowFn(),
        kind: 'mobile-events',
      });
      const statusSnap = buildSanitizedStatus();
      res.write(
        `event: hello\ndata: ${JSON.stringify({
          ok: true,
          bridgeProtocol: MOBILE_BRIDGE_PROTOCOL,
          deviceId: authedDevice.deviceId,
          seq: mobileEventSeq,
          version: statusSnap.version,
          activeCharacter: statusSnap.activeCharacter,
          activeMood: statusSnap.activeMood,
          activeThemeId: statusSnap.activeThemeId,
          ts: nowFn(),
        })}\n\n`,
      );
      const cleanup = () => {
        mobileSseClients.delete(res);
      };
      req.on('close', cleanup);
      res.on('close', cleanup);
      res.on('error', cleanup);
      return true;
    }

    // 7. GET /api/mobile/sync/theme
    if (req.method === 'GET' && pathname === '/api/mobile/sync/theme') {
      sendJson(res, 200, buildThemeSyncPayload());
      return true;
    }

    // 8. PUT /api/mobile/sync/theme
    if (req.method === 'PUT' && pathname === '/api/mobile/sync/theme') {
      const body = await readJsonBody(req);
      let nextPatch = null;
      let warnings = [];

      if (typeof body?.shareCode === 'string' && body.shareCode.trim()) {
        const decoded = decodeThemeShareCode(body.shareCode);
        if (!decoded.ok) {
          sendJson(res, 400, { ok: false, error: decoded.error || 'Invalid theme shareCode' });
          return true;
        }
        const installed = packManager.installPack(decoded.pack);
        if (!installed?.ok) {
          sendJson(res, 400, { ok: false, error: installed?.error || 'Failed to install theme pack' });
          return true;
        }
        warnings = [...(decoded.warnings || []), ...(installed.warnings || [])];
        nextPatch = {
          enabled: true,
          activeThemePackId: installed.pack.id,
          ...(installed.pack.basePreset ? { preset: installed.pack.basePreset } : {}),
          ...(installed.pack.themeIntensity ? { themeIntensity: installed.pack.themeIntensity } : {}),
        };
      } else if (
        (typeof body?.activeThemeId === 'string' && body.activeThemeId.trim()) ||
        (body?.patch && typeof body.patch === 'object' && !Array.isArray(body.patch))
      ) {
        nextPatch = stripUnsafeDesktopPathsFromPatch(body?.patch);
        if (typeof body?.activeThemeId === 'string' && body.activeThemeId.trim()) {
          const reqId = body.activeThemeId.trim().toLowerCase();
          if (reqId === 'official-gemineko') {
            nextPatch.activeThemePackId = 'official-gemineko';
          } else {
            const found = packManager.getPackById(reqId);
            if (!found) {
              sendJson(res, 404, { ok: false, error: `Theme pack not found: ${reqId}` });
              return true;
            }
            nextPatch.activeThemePackId = found.id;
            if (!nextPatch.preset && found.basePreset) nextPatch.preset = found.basePreset;
            if (!nextPatch.themeIntensity && found.themeIntensity) nextPatch.themeIntensity = found.themeIntensity;
          }
        }
      } else {
        sendJson(res, 400, { ok: false, error: 'Request body must provide shareCode, activeThemeId, or patch' });
        return true;
      }

      const nextCfg = getEnrichedThemeConfig(themeStore.update(nextPatch));
      broadcastThemeConfig(nextCfg);
      const payload = buildThemeSyncPayload(nextCfg);
      sendJson(res, 200, warnings.length > 0 ? { ...payload, warnings } : payload);
      return true;
    }

    // 9. GET /api/mobile/sync/widgets
    if (req.method === 'GET' && pathname === '/api/mobile/sync/widgets') {
      const slotParam = String(urlObj.searchParams.get('slot') || '').trim().toLowerCase();
      sendJson(res, 200, buildWidgetSyncPayload(getEnrichedThemeConfig(), slotParam));
      return true;
    }

    // 10. PUT /api/mobile/sync/widgets
    if (req.method === 'PUT' && pathname === '/api/mobile/sync/widgets') {
      const body = await readJsonBody(req);
      const curSlots = { ...(themeStore.get()?.widgetSlots || {}) };
      let preferredSlot = '';
      let warnings = [];

      if (typeof body?.shareCode === 'string' && body.shareCode.trim()) {
        const decoded = decodeWidgetShareCode(body.shareCode);
        if (!decoded.ok) {
          sendJson(res, 400, { ok: false, error: decoded.error || 'Invalid widget shareCode' });
          return true;
        }
        const installed = widgetPackManager.installPack(decoded.pack);
        if (!installed?.ok) {
          sendJson(res, 400, { ok: false, error: installed?.error || 'Failed to install widget pack' });
          return true;
        }
        warnings = [...(decoded.warnings || []), ...(installed.warnings || [])];
        curSlots[installed.pack.slot] = installed.pack.id;
        preferredSlot = installed.pack.slot;
      } else if (typeof body?.slotId === 'string' || typeof body?.slot === 'string') {
        const slotId = String(body.slotId || body.slot || '').trim().toLowerCase();
        const slotMeta = WIDGET_SLOT_MAP.get(slotId);
        if (!slotMeta) {
          sendJson(res, 400, { ok: false, error: `Unknown widget slot: ${slotId || '(empty)'}` });
          return true;
        }
        const packId = String(body?.packId || slotMeta.defaultPackId).trim().toLowerCase();
        if (packId !== 'native') {
          const found = widgetPackManager.getPackById(packId);
          if (!found || found.slot !== slotId) {
            sendJson(res, 404, { ok: false, error: `Widget pack ${packId} not found for slot ${slotId}` });
            return true;
          }
        }
        curSlots[slotId] = packId;
        preferredSlot = slotId;
      } else if (body?.slots && typeof body.slots === 'object' && !Array.isArray(body.slots)) {
        const entries = Object.entries(body.slots);
        if (entries.length === 0) {
          sendJson(res, 400, { ok: false, error: 'slots object must not be empty' });
          return true;
        }
        for (const [rawSlot, rawPack] of entries) {
          const slotId = String(rawSlot || '').trim().toLowerCase();
          const slotMeta = WIDGET_SLOT_MAP.get(slotId);
          if (!slotMeta) {
            sendJson(res, 400, { ok: false, error: `Unknown widget slot: ${slotId || '(empty)'}` });
            return true;
          }
          const packId = String(rawPack || slotMeta.defaultPackId).trim().toLowerCase();
          if (packId !== 'native') {
            const found = widgetPackManager.getPackById(packId);
            if (!found || found.slot !== slotId) {
              sendJson(res, 404, { ok: false, error: `Widget pack ${packId} not found for slot ${slotId}` });
              return true;
            }
          }
          curSlots[slotId] = packId;
          if (!preferredSlot) preferredSlot = slotId;
        }
      } else {
        sendJson(res, 400, { ok: false, error: 'Request body must provide shareCode, { slotId, packId }, or { slots }' });
        return true;
      }

      const nextCfg = getEnrichedThemeConfig(themeStore.update({ widgetSlots: curSlots }));
      prevSlotsJson = JSON.stringify(nextCfg.widgetSlots || {});
      broadcastThemeConfig(nextCfg);
      const payload = buildWidgetSyncPayload(nextCfg, preferredSlot);
      broadcast('widgets', payload);
      sendJson(res, 200, warnings.length > 0 ? { ...payload, warnings } : payload);
      return true;
    }

    // 10b. GET /api/mobile/widgets/catalog（受 Bearer Token 强制保护，返回官方与用户已安装控件包目录）
    if (req.method === 'GET' && pathname === '/api/mobile/widgets/catalog') {
      const rawCandidates = [];
      if (typeof effectiveWidgetPackManager?.getWidgetRegistry === 'function') {
        const reg = await effectiveWidgetPackManager.getWidgetRegistry({ forceRefresh: false });
        if (Array.isArray(reg?.registry)) rawCandidates.push(...reg.registry);
        if (Array.isArray(reg?.installed)) rawCandidates.push(...reg.installed);
      } else if (typeof effectiveWidgetPackManager?.listInstalled === 'function') {
        rawCandidates.push(...effectiveWidgetPackManager.listInstalled());
      }

      const seenIds = new Set();
      const packages = [];
      for (const item of rawCandidates) {
        const pack = normalizeWidgetPackForMobile(item);
        if (!pack || !pack.id || pack.id === 'native' || seenIds.has(pack.id)) continue;
        seenIds.add(pack.id);
        packages.push(serializeWidgetCatalogEntry(pack));
      }

      sendJson(res, 200, {
        ok: true,
        packages,
      });
      return true;
    }

    // 10c. GET /api/mobile/widgets/download/:id（受 Bearer Token 强制保护，单体控件包下载 + GWIDGET1: 分享码）
    const rawUrlPath = String(req.url || '').split('?')[0];
    if (
      req.method === 'GET' &&
      (
        pathname === '/api/mobile/widgets/download' ||
        pathname.startsWith('/api/mobile/widgets/download/') ||
        rawUrlPath.startsWith('/api/mobile/widgets/download/')
      )
    ) {
      if (!pathname.startsWith('/api/mobile/widgets/download/')) {
        sendJson(res, 400, { ok: false, error: 'invalid_widget_pack_id' });
        return true;
      }

      const rawIdSeg = pathname.slice('/api/mobile/widgets/download/'.length);
      let packId = '';
      try {
        packId = decodeURIComponent(rawIdSeg);
      } catch {
        sendJson(res, 400, { ok: false, error: 'invalid_widget_pack_id' });
        return true;
      }
      if (!isValidWidgetDownloadId(packId)) {
        sendJson(res, 400, { ok: false, error: 'invalid_widget_pack_id' });
        return true;
      }

      const rawFound = typeof effectiveWidgetPackManager?.getPackById === 'function'
        ? effectiveWidgetPackManager.getPackById(packId)
        : null;
      const pack = normalizeWidgetPackForMobile(rawFound);
      if (!pack) {
        sendJson(res, 404, { ok: false, error: 'widget_pack_not_found' });
        return true;
      }

      const serializedPack = JSON.stringify(pack);
      const sizeBytes = Buffer.byteLength(serializedPack, 'utf8');
      if (sizeBytes > MAX_WIDGET_DOWNLOAD_BYTES) {
        sendJson(res, 413, { ok: false, error: 'widget_pack_too_large' });
        return true;
      }

      const encoded = encodeWidgetShareCode(pack);
      if (!encoded?.ok || !encoded.shareCode) {
        sendJson(res, 500, { ok: false, error: encoded?.error || 'widget_share_encode_failed' });
        return true;
      }

      const responsePayload = {
        ok: true,
        package: {
          id: String(pack.id),
          slot: String(pack.slot),
          name: String(pack.name || pack.id),
          description: String(pack.description || ''),
          version: String(pack.version || '1.0.0'),
          sizeBytes,
          shareCode: encoded.shareCode,
          pack,
        },
      };
      if (Buffer.byteLength(JSON.stringify(responsePayload), 'utf8') > MAX_WIDGET_DOWNLOAD_BYTES) {
        sendJson(res, 413, { ok: false, error: 'widget_pack_too_large' });
        return true;
      }

      sendJson(res, 200, responsePayload);
      return true;
    }

    // 11. GET /api/mobile/sync/achievements
    if (req.method === 'GET' && pathname === '/api/mobile/sync/achievements') {
      sendJson(res, 200, {
        ok: true,
        achievements: buildAchievementsSnapshot(),
      });
      return true;
    }

    // 12. POST /api/mobile/sync/achievements（成就系统已下线：仅保留彩蛋图鉴幂等合并与兼容快照）
    if (req.method === 'POST' && pathname === '/api/mobile/sync/achievements') {
      const body = await readJsonBody(req);
      const incoming = body?.achievements && typeof body.achievements === 'object' ? body.achievements : (body || {});
      const now = nowFn();
      const curCfg = themeStore.get();
      const curStats = curCfg?.achievements?.stats || {};
      const inStats = incoming?.stats && typeof incoming.stats === 'object' ? incoming.stats : {};

      const mergedStats = {
        ...curStats,
        intimacyTotal: Math.max(
          Math.max(0, Math.round(Number(curStats.intimacyTotal) || 0)),
          Math.max(0, Math.round(Number(inStats.intimacyTotal) || 0)),
          Math.max(0, Math.round(Number(incoming?.intimacyTotal) || 0)),
        ),
      };

      const rawInEggs = Array.isArray(incoming?.easterEggs?.unlocked)
        ? incoming.easterEggs.unlocked
        : (Array.isArray(incoming?.easterEggsUnlocked) ? incoming.easterEggsUnlocked : []);
      const nextEggUnlocked = Array.from(
        new Set([
          ...(Array.isArray(curCfg?.easterEggs?.unlocked) ? curCfg.easterEggs.unlocked : []),
          ...rawInEggs,
        ].filter((id) => ALLOWED_EASTER_EGG_IDS.has(id))),
      );

      const inEggTimestamps = normalizeTimestampMap(
        incoming?.easterEggs?.unlockedAt || incoming?.easterEggUnlockedAt,
        ALLOWED_EASTER_EGG_IDS,
      );

      persisted.easterEggUnlockedAt = mergeEarlierTimestamps(
        persisted.easterEggUnlockedAt,
        inEggTimestamps,
        nextEggUnlocked,
        now,
      );
      savePersistedState();

      const nextCfg = getEnrichedThemeConfig(
        themeStore.update({
          achievements: {
            unlocked: Array.isArray(curCfg?.achievements?.unlocked) ? curCfg.achievements.unlocked : [],
            stats: mergedStats,
          },
          easterEggs: {
            ...(curCfg?.easterEggs || {}),
            unlocked: nextEggUnlocked,
          },
        }),
      );
      prevAchJson = JSON.stringify({
        e: nextCfg.easterEggs?.unlocked || [],
      });
      broadcastThemeConfig(nextCfg);

      const snapshot = buildAchievementsSnapshot(nextCfg);
      broadcast('achievements', {
        source: 'mobile-sync',
        retired: true,
        newlyUnlocked: [],
        achievements: snapshot,
      });

      sendJson(res, 200, {
        ok: true,
        retired: true,
        newlyUnlocked: [],
        achievements: snapshot,
      });
      return true;
    }

    // 13. GET /api/mobile/assets/manifest
    if (req.method === 'GET' && pathname === '/api/mobile/assets/manifest') {
      const cat = String(urlObj.searchParams.get('category') || '').trim();
      const manifest = scanAssetManifest(cat);
      sendJson(res, 200, manifest);
      return true;
    }

    // 14. GET / HEAD /api/mobile/assets/file?path=<rel_path>（支持 206 Partial Content / 416 / ETag / 防穿越）
    if ((req.method === 'GET' || req.method === 'HEAD') && pathname === '/api/mobile/assets/file') {
      const relPath = urlObj.searchParams.get('path') || '';
      const resolved = resolveSafeAssetFile(relPath);
      if (!resolved.ok) {
        sendJson(res, resolved.status, { ok: false, error: resolved.error });
        return true;
      }

      const { absPath, stat, mime } = resolved;
      const totalSize = stat.size;
      const sha256 = computeCachedSha256(absPath, stat);
      const etag = `"${sha256}"`;
      const rangeHeader = String(req.headers.range || '').trim();

      if (!rangeHeader && req.headers['if-none-match'] === etag) {
        res.writeHead(304, {
          ...MOBILE_CORS_HEADERS,
          ETag: etag,
          'Accept-Ranges': 'bytes',
          'Cache-Control': 'private, max-age=3600',
        });
        res.end();
        return true;
      }

      if (rangeHeader) {
        const parsedRange = parseByteRangeHeader(rangeHeader, totalSize);
        if (!parsedRange.ok) {
          res.writeHead(416, {
            ...MOBILE_CORS_HEADERS,
            'Content-Range': `bytes */${totalSize}`,
            'Accept-Ranges': 'bytes',
            ETag: etag,
          });
          res.end();
          return true;
        }
        const { start, end } = parsedRange;
        res.writeHead(206, {
          ...MOBILE_CORS_HEADERS,
          'Content-Type': mime,
          'Content-Length': end - start + 1,
          'Content-Range': `bytes ${start}-${end}/${totalSize}`,
          'Accept-Ranges': 'bytes',
          ETag: etag,
          'Cache-Control': 'private, max-age=3600',
        });
        if (req.method === 'HEAD') {
          res.end();
          return true;
        }
        fs.createReadStream(absPath, { start, end }).pipe(res);
        return true;
      }

      res.writeHead(200, {
        ...MOBILE_CORS_HEADERS,
        'Content-Type': mime,
        'Content-Length': totalSize,
        'Accept-Ranges': 'bytes',
        ETag: etag,
        'Cache-Control': 'private, max-age=3600',
      });
      if (req.method === 'HEAD') {
        res.end();
        return true;
      }
      fs.createReadStream(absPath).pipe(res);
      return true;
    }

    // 15. GET /api/mobile/fs/read?path=<abs_or_file_uri>&startLine=<1-based>&endLine=<1-based>
    if (req.method === 'GET' && pathname === '/api/mobile/fs/read') {
      const rawPath = urlObj.searchParams.get('path') || '';
      const resolved = resolveSafeReadableFile(rawPath);
      if (!resolved.ok) {
        sendJson(res, resolved.status, { ok: false, error: resolved.error });
        return true;
      }

      const { absPath, stat } = resolved;
      const name = path.basename(absPath);
      const ext = path.extname(name).toLowerCase();
      const size = stat.size;
      const mtimeMs = Math.trunc(stat.mtimeMs);
      const isMarkdown = READABLE_MARKDOWN_EXTS.has(ext);
      const isImage = Boolean(READABLE_IMAGE_MIME_MAP[ext]);

      if (size === 0) {
        sendJson(res, 200, {
          ok: true,
          path: absPath,
          name,
          size: 0,
          mtimeMs,
          isMarkdown,
          isImage,
          isBinary: false,
          mime: guessReadableMime(ext, false),
          totalLines: 0,
          startLine: 0,
          endLine: 0,
          truncated: false,
          content: '',
        });
        return true;
      }

      let isBinary = false;
      let truncated = false;
      let totalLines = 0;
      let startLine = 0;
      let endLine = 0;
      let content = '';

      const fd = fs.openSync(absPath, 'r');
      try {
        const probeLen = Math.min(size, READABLE_BINARY_PROBE_BYTES);
        const probeBuf = Buffer.allocUnsafe(probeLen);
        const probeRead = readExactUpTo(fd, probeBuf, 0, probeLen, 0);
        isBinary = probeBuf.subarray(0, probeRead).includes(0);

        if (!isImage && !isBinary) {
          truncated = size > READABLE_TEXT_MAX_BYTES;
          const targetBytes = truncated ? READABLE_TEXT_TRUNCATED_BYTES : size;
          let textBuf;
          if (targetBytes <= probeRead) {
            textBuf = probeBuf.subarray(0, targetBytes);
          } else {
            textBuf = Buffer.allocUnsafe(targetBytes);
            probeBuf.subarray(0, probeRead).copy(textBuf, 0);
            const restRead = readExactUpTo(fd, textBuf, probeRead, targetBytes - probeRead, probeRead);
            textBuf = textBuf.subarray(0, probeRead + restRead);
          }

          const normalizedText = textBuf.toString('utf8').replace(/\r\n/g, '\n');
          if (normalizedText.length > 0) {
            const lines = normalizedText.split('\n');
            if (lines.length > 1 && lines[lines.length - 1] === '') {
              lines.pop();
            }
            totalLines = lines.length;
            if (totalLines > 0) {
              const rawStart = urlObj.searchParams.get('startLine');
              const rawEnd = urlObj.searchParams.get('endLine');
              let reqStart = 1;
              let reqEnd = totalLines;
              if (rawStart !== null && rawStart.trim() !== '') {
                const parsedStart = Number(rawStart);
                if (Number.isFinite(parsedStart)) reqStart = Math.trunc(parsedStart);
              }
              if (rawEnd !== null && rawEnd.trim() !== '') {
                const parsedEnd = Number(rawEnd);
                if (Number.isFinite(parsedEnd)) reqEnd = Math.trunc(parsedEnd);
              }
              startLine = Math.max(1, Math.min(totalLines, reqStart));
              endLine = Math.max(startLine, Math.min(totalLines, reqEnd));
              content = lines.slice(startLine - 1, endLine).join('\n');
            }
          }
        }
      } finally {
        fs.closeSync(fd);
      }

      sendJson(res, 200, {
        ok: true,
        path: absPath,
        name,
        size,
        mtimeMs,
        isMarkdown,
        isImage,
        isBinary,
        mime: guessReadableMime(ext, isBinary),
        totalLines,
        startLine,
        endLine,
        truncated,
        content,
      });
      return true;
    }

    // 16. GET / HEAD /api/mobile/fs/raw?path=<abs_or_file_uri>（仅放行图片白名单扩展名，上限 15 MiB，流式响应）
    if ((req.method === 'GET' || req.method === 'HEAD') && pathname === '/api/mobile/fs/raw') {
      const rawPath = urlObj.searchParams.get('path') || '';
      const resolved = resolveSafeReadableFile(rawPath);
      if (!resolved.ok) {
        sendJson(res, resolved.status, { ok: false, error: resolved.error });
        return true;
      }

      const { absPath, stat } = resolved;
      const ext = path.extname(absPath).toLowerCase();
      const mime = READABLE_IMAGE_MIME_MAP[ext] || READABLE_AUDIO_MIME_MAP[ext];
      if (!mime) {
        sendJson(res, 415, { ok: false, error: `Unsupported media type: ${ext || '(none)'}` });
        return true;
      }
      if (stat.size > READABLE_IMAGE_MAX_BYTES) {
        sendJson(res, 413, { ok: false, error: `Image exceeds limit of ${READABLE_IMAGE_MAX_BYTES} bytes` });
        return true;
      }

      const mtimeKey = Math.trunc(stat.mtimeMs);
      const etag = `"${sha256Hex(`${absPath}|${stat.size}|${mtimeKey}`)}"`;
      if (req.headers['if-none-match'] === etag) {
        res.writeHead(304, {
          ...MOBILE_CORS_HEADERS,
          ETag: etag,
          'Cache-Control': 'private, max-age=60',
        });
        res.end();
        return true;
      }

      res.writeHead(200, {
        ...MOBILE_CORS_HEADERS,
        'Content-Type': mime,
        'Content-Length': stat.size,
        ETag: etag,
        'Cache-Control': 'private, max-age=60',
      });
      if (req.method === 'HEAD') {
        res.end();
        return true;
      }
      const stream = fs.createReadStream(absPath);
      stream.on('error', () => {
        if (!res.headersSent) {
          sendJson(res, 500, { ok: false, error: 'Failed to read image file' });
        } else {
          try { res.destroy(); } catch {}
        }
      });
      stream.pipe(res);
      return true;
    }

    // 16a. GET / HEAD /api/mobile/fs/download?path=<abs_or_file_uri>（全类型安全文件流式下载，含 APK/视频/PDF/Office/WPS/压缩包，上限 150 MiB）
    if ((req.method === 'GET' || req.method === 'HEAD') && pathname === '/api/mobile/fs/download') {
      const rawPath = urlObj.searchParams.get('path') || '';
      const resolved = resolveSafeReadableFile(rawPath);
      if (!resolved.ok) {
        sendJson(res, resolved.status, { ok: false, error: resolved.error });
        return true;
      }

      const { absPath, stat } = resolved;
      if (stat.size > READABLE_DOWNLOAD_MAX_BYTES) {
        sendJson(res, 413, {
          ok: false,
          error: `File exceeds download limit of ${READABLE_DOWNLOAD_MAX_BYTES} bytes`,
        });
        return true;
      }

      const fileName = path.basename(absPath);
      const ext = path.extname(fileName).toLowerCase();
      const mime = guessReadableMime(ext, true);
      const mtimeKey = Math.trunc(stat.mtimeMs);
      const etag = `"${sha256Hex(`${absPath}|${stat.size}|${mtimeKey}`)}"`;
      const asciiFallback = fileName.replace(/[^A-Za-z0-9._-]/g, '_') || 'download.bin';
      const contentDisposition = `attachment; filename="${asciiFallback}"; filename*=UTF-8''${encodeURIComponent(fileName)}`;

      if (req.headers['if-none-match'] === etag) {
        res.writeHead(304, {
          ...MOBILE_CORS_HEADERS,
          ETag: etag,
          'Cache-Control': 'private, max-age=60',
        });
        res.end();
        return true;
      }

      const rangeHeader = typeof req.headers.range === 'string' ? req.headers.range.trim() : '';
      let start = 0;
      let end = Math.max(0, stat.size - 1);
      let isPartial = false;

      if (rangeHeader && stat.size > 0) {
        const m = /^bytes=(\d*)-(\d*)$/i.exec(rangeHeader);
        if (!m || (!m[1] && !m[2])) {
          res.writeHead(416, {
            ...MOBILE_CORS_HEADERS,
            'Content-Range': `bytes */${stat.size}`,
          });
          res.end();
          return true;
        }
        if (m[1] && m[2]) {
          start = Number(m[1]);
          end = Number(m[2]);
        } else if (m[1]) {
          start = Number(m[1]);
          end = stat.size - 1;
        } else {
          const suffixLen = Number(m[2]);
          start = Math.max(0, stat.size - suffixLen);
          end = stat.size - 1;
        }
        if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || start >= stat.size || end < start) {
          res.writeHead(416, {
            ...MOBILE_CORS_HEADERS,
            'Content-Range': `bytes */${stat.size}`,
          });
          res.end();
          return true;
        }
        end = Math.min(end, stat.size - 1);
        isPartial = true;
      }

      const contentLength = stat.size === 0 ? 0 : (end - start + 1);
      res.writeHead(isPartial ? 206 : 200, {
        ...MOBILE_CORS_HEADERS,
        'Content-Type': mime,
        'Content-Length': contentLength,
        'Accept-Ranges': 'bytes',
        'Content-Disposition': contentDisposition,
        ETag: etag,
        'Cache-Control': 'private, max-age=60',
        ...(isPartial ? { 'Content-Range': `bytes ${start}-${end}/${stat.size}` } : {}),
      });
      if (req.method === 'HEAD' || contentLength === 0) {
        res.end();
        return true;
      }
      const stream = fs.createReadStream(absPath, { start, end });
      stream.on('error', () => {
        if (!res.headersSent) {
          sendJson(res, 500, { ok: false, error: 'Failed to read file' });
        } else {
          try { res.destroy(); } catch {}
        }
      });
      stream.pipe(res);
      return true;
    }

    // 16b. POST /api/mobile/fs/upload?name=<filename>（受 Bearer Token 强制保护，流式上限 15 MiB，落盘 <appDataDir>/mobile_uploads/）
    if (req.method === 'POST' && pathname === '/api/mobile/fs/upload') {
      const headerName = typeof req.headers['x-file-name'] === 'string'
        ? req.headers['x-file-name']
        : (Array.isArray(req.headers['x-file-name']) ? req.headers['x-file-name'][0] : '');
      const rawName = urlObj.searchParams.get('name') ?? headerName ?? '';
      const clean = sanitizeUploadFileName(rawName);
      if (!clean.ok) {
        sendJson(res, 400, { ok: false, error: clean.error });
        return true;
      }

      const payloadBuf = await readBodyBufferWithLimit(req, MOBILE_UPLOAD_MAX_BYTES, { rejectOnAbort: true });

      const brainDirs = typeof getAppDataDirs === 'function' ? (getAppDataDirs() || []).filter(Boolean) : [];
      const candidateDirs = typeof getCandidateAppDataDirs === 'function' ? (getCandidateAppDataDirs() || []).filter(Boolean) : [];
      const envAppData = typeof process.env.ANTIGRAVITY_APP_DATA_DIR === 'string' ? process.env.ANTIGRAVITY_APP_DATA_DIR.trim() : '';
      const primaryAppDataDir = brainDirs[0] || candidateDirs[0] || envAppData || path.join(os.homedir(), '.gemini', 'antigravity');

      const uploadsRoot = path.resolve(primaryAppDataDir, 'mobile_uploads');
      fs.mkdirSync(uploadsRoot, { recursive: true });
      const realUploadsRoot = fs.realpathSync(uploadsRoot);

      const targetName = `${nowFn()}_${randomBytes(3).toString('hex')}_${clean.safeName}`;
      const resolvedAbsPath = path.resolve(realUploadsRoot, targetName);
      if (!resolvedAbsPath.startsWith(realUploadsRoot + path.sep)) {
        sendJson(res, 403, { ok: false, error: 'Forbidden upload target path' });
        return true;
      }

      fs.writeFileSync(resolvedAbsPath, payloadBuf);
      sendJson(res, 201, {
        ok: true,
        path: resolvedAbsPath,
        displayName: clean.safeName,
        sizeBytes: payloadBuf.length,
      });
      return true;
    }

    // 16b2. GET /api/mobile/fs/list?path=<optional>（只读浏览本机可用盘符/根目录及子目录列表）
    if (req.method === 'GET' && pathname === '/api/mobile/fs/list') {
      const targetPath = urlObj.searchParams.get('path') || '';
      const result = listMobileFsDirectories({ path: targetPath });
      if (!result.ok) {
        sendJson(res, Number(result.status) || 400, {
          ok: false,
          error: result.error,
        });
        return true;
      }
      sendJson(res, 200, result);
      return true;
    }

    // 16c. GET /api/mobile/workspace/tree?root=...&subpath=...
    if (req.method === 'GET' && pathname === '/api/mobile/workspace/tree') {
      const root = urlObj.searchParams.get('root') || '';
      const subpath = urlObj.searchParams.get('subpath') || '';
      try {
        sendJson(res, 200, listWorkspaceTree({ root, subpath, isSensitivePath: isSensitiveReadablePath }));
      } catch (err) {
        sendJson(res, Number(err?.statusCode) || 500, {
          ok: false,
          error: err instanceof Error ? err.message : String(err),
        });
      }
      return true;
    }

    // 16d. GET /api/mobile/workspace/git?root=...&file=...&includePr=1
    if (req.method === 'GET' && pathname === '/api/mobile/workspace/git') {
      const root = urlObj.searchParams.get('root') || '';
      const file = urlObj.searchParams.get('file') || '';
      const includePr = urlObj.searchParams.get('includePr') === '1' || urlObj.searchParams.get('includePr') === 'true';
      try {
        sendJson(res, 200, await inspectWorkspaceGit({ root, file, includePr, isSensitivePath: isSensitiveReadablePath }));
      } catch (err) {
        sendJson(res, Number(err?.statusCode) || 500, {
          ok: false,
          error: err instanceof Error ? err.message : String(err),
        });
      }
      return true;
    }

    // 16e. POST /api/mobile/terminal/exec（强制 admin 权限设备，受限超时与输出截断）
    if (req.method === 'POST' && pathname === '/api/mobile/terminal/exec') {
      if (!requireAdminDevice(authedDevice, res)) return true;
      const body = await readJsonBody(req);
      try {
        const result = await execTerminalCommand({
          cwd: body?.cwd || '',
          command: body?.command || '',
          timeoutMs: body?.timeoutMs,
        });
        sendJson(res, 200, result);
      } catch (err) {
        sendJson(res, Number(err?.statusCode) || 500, {
          ok: false,
          error: err instanceof Error ? err.message : String(err),
        });
      }
      return true;
    }

    // 16f. GET /api/mobile/clipboard/image?source=auto|clipboard|screen（跨端截图/桌面剪贴板取图，强制 admin）
    if (req.method === 'GET' && pathname === '/api/mobile/clipboard/image') {
      if (!requireAdminDevice(authedDevice, res)) return true;
      try {
        const source = urlObj.searchParams.get('source') || 'auto';
        const result = await captureDesktopImage({
          source,
          maxBytes: MOBILE_UPLOAD_MAX_BYTES,
          execRunner: desktopClipboardExecRunner,
        });
        if (!result.ok) {
          sendJson(res, Number(result.statusCode) || 500, {
            ok: false,
            error: result.error || 'Desktop clipboard capture failed',
          });
          return true;
        }
        res.writeHead(200, {
          ...MOBILE_CORS_HEADERS,
          'Content-Type': result.mime || 'image/png',
          'Content-Length': String(result.buffer.length),
          'X-Image-Source': result.source,
          'X-Image-Width': String(result.width || 0),
          'X-Image-Height': String(result.height || 0),
          'X-File-Name': result.fileName,
          'Cache-Control': 'no-store',
        });
        res.end(result.buffer);
      } catch (err) {
        sendJson(res, Number(err?.statusCode) || 500, {
          ok: false,
          error: err instanceof Error ? err.message : String(err),
        });
      }
      return true;
    }

    // 16g. POST /api/mobile/clipboard/image（接收手机端图片二进制写入电脑剪贴板，上限 15 MiB，强制 admin）
    if (req.method === 'POST' && pathname === '/api/mobile/clipboard/image') {
      if (!requireAdminDevice(authedDevice, res)) return true;
      let payloadBuf;
      try {
        payloadBuf = await readBodyBufferWithLimit(req, MOBILE_UPLOAD_MAX_BYTES, { rejectOnAbort: true });
      } catch (err) {
        if (err?.statusCode === 413 || err?.code === 'PAYLOAD_TOO_LARGE') {
          throw err;
        }
        sendJson(res, Number(err?.statusCode) || 400, {
          ok: false,
          error: err instanceof Error ? err.message : String(err),
        });
        return true;
      }
      try {
        const result = await writeImageToDesktopClipboard(payloadBuf, {
          maxBytes: MOBILE_UPLOAD_MAX_BYTES,
          execRunner: desktopClipboardExecRunner,
        });
        if (!result.ok) {
          sendJson(res, Number(result.statusCode) || 400, {
            ok: false,
            error: result.error || 'Failed to write image to desktop clipboard',
          });
          return true;
        }
        sendJson(res, 200, result);
      } catch (err) {
        sendJson(res, Number(err?.statusCode) || 500, {
          ok: false,
          error: err instanceof Error ? err.message : String(err),
        });
      }
      return true;
    }

    // 16h. GET /api/mobile/plugins/catalog?registryUrl=...（基米窝插件广场：已装扫描 + 宁缺毋滥精选/自定义源）
    if (req.method === 'GET' && pathname === '/api/mobile/plugins/catalog') {
      try {
        const registryUrl = urlObj.searchParams.get('registryUrl') || '';
        const effectivePluginsDir = resolvedPluginsDir || resolveDefaultPluginsDir();
        const installed = scanInstalledPlugins(effectivePluginsDir);
        const catalogRes = await loadCuratedCatalog({
          registryUrl,
          fetchImpl,
          disableNetwork,
        });
        sendJson(res, 200, {
          ok: true,
          pluginsDir: effectivePluginsDir,
          installed,
          catalog: catalogRes.catalog,
          customRegistryLoaded: catalogRes.customRegistryLoaded,
          ...(catalogRes.customRegistryError ? { customRegistryError: catalogRes.customRegistryError } : {}),
        });
      } catch (err) {
        sendJson(res, Number(err?.statusCode) || 500, {
          ok: false,
          error: err instanceof Error ? err.message : String(err),
        });
      }
      return true;
    }

    // 16h-2. GET /api/mobile/commands（只读同步桌面已启用插件、用户技能与内置斜杠命令，AEmbers/gemineko-app#69）
    if (req.method === 'GET' && pathname === '/api/mobile/commands') {
      try {
        const effectivePluginsDir = resolvedPluginsDir || resolveDefaultPluginsDir();
        const payload = scanDesktopSlashCommands({
          pluginsDir: effectivePluginsDir,
          ...(userSkillsDir !== undefined ? { userSkillsDir } : {}),
          ...(userCommandsDir !== undefined ? { userCommandsDir } : {}),
          ...(commandsConfigPath !== undefined ? { configPath: commandsConfigPath } : {}),
          nowFn,
        });
        sendJson(res, 200, payload);
      } catch (err) {
        sendJson(res, Number(err?.statusCode) || 500, {
          ok: false,
          error: err instanceof Error ? err.message : String(err),
        });
      }
      return true;
    }

    // 16i. POST /api/mobile/plugins/install（强制 admin 权限设备，校验 GitHub URL 后浅克隆预检直装）
    if (req.method === 'POST' && pathname === '/api/mobile/plugins/install') {
      if (!requireAdminDevice(authedDevice, res)) return true;
      const body = await readJsonBody(req);
      try {
        const effectivePluginsDir = resolvedPluginsDir || resolveDefaultPluginsDir();
        const result = await installPluginFromGithubUrl({
          url: body?.url,
          pluginsDir: effectivePluginsDir,
          gitRunner: pluginGitRunner,
        });
        if (!result.ok) {
          sendJson(res, Number(result.statusCode) || 400, {
            ok: false,
            error: result.error || 'Plugin installation failed',
          });
          return true;
        }
        sendJson(res, 200, {
          ok: true,
          installed: result.installed,
        });
      } catch (err) {
        sendJson(res, Number(err?.statusCode) || 500, {
          ok: false,
          error: err instanceof Error ? err.message : String(err),
        });
      }
      return true;
    }

    // 16j. POST /api/mobile/plugins/uninstall（强制 admin 权限设备 + confirm: true + 受保护插件拦截）
    if (req.method === 'POST' && pathname === '/api/mobile/plugins/uninstall') {
      if (!requireAdminDevice(authedDevice, res)) return true;
      const body = await readJsonBody(req);
      try {
        const effectivePluginsDir = resolvedPluginsDir || resolveDefaultPluginsDir();
        const result = await uninstallInstalledPlugin({
          dirName: body?.dirName,
          pluginsDir: effectivePluginsDir,
          confirm: body?.confirm,
        });
        if (!result.ok) {
          sendJson(res, Number(result.statusCode) || 400, {
            ok: false,
            error: result.error || 'Plugin uninstallation failed',
          });
          return true;
        }
        sendJson(res, 200, {
          ok: true,
          removed: result.removed,
          ...(result.deferredCleanup ? { deferredCleanup: true } : {}),
        });
      } catch (err) {
        sendJson(res, Number(err?.statusCode) || 500, {
          ok: false,
          error: err instanceof Error ? err.message : String(err),
        });
      }
      return true;
    }

    // 16k. POST /api/mobile/rpc/reply（手机端反向 RPC 执行回执，强校验 requestId 归属设备防串单）
    if (req.method === 'POST' && pathname === '/api/mobile/rpc/reply') {
      const body = await readBodyCapped(req, DEFAULT_MOBILE_MAX_BODY_BYTES);
      const requestId = typeof body?.requestId === 'string' ? body.requestId.trim() : '';
      if (!requestId) {
        sendJson(res, 400, { ok: false, error: 'Missing requestId' });
        return true;
      }
      const pending = pendingMobileRpcs.get(requestId);
      if (!pending) {
        purgeExpiredAsyncRpcs(nowFn());
        const asyncEntry = asyncRpcDevices.get(requestId);
        if (asyncEntry) {
          if (asyncEntry.deviceId !== authedDevice.deviceId) {
            sendJson(res, 403, { ok: false, error: 'Forbidden: requestId belongs to another device' });
            return true;
          }
          asyncRpcDevices.delete(requestId);
          sendJson(res, 200, { ok: true, async: true });
          return true;
        }
        sendJson(res, 404, { ok: false, error: 'Unknown or expired requestId' });
        return true;
      }
      if (pending.deviceId !== authedDevice.deviceId) {
        sendJson(res, 403, { ok: false, error: 'Forbidden: requestId belongs to another device' });
        return true;
      }
      pendingMobileRpcs.delete(requestId);
      if (pending.timer) clearTimeout(pending.timer);
      pending.resolve({
        ok: Boolean(body?.ok),
        result: body?.result,
        error: body?.error,
      });
      sendJson(res, 200, { ok: true });
      return true;
    }

    // 16l. GET /api/mobile/apk-push/:downloadToken（手机端凭 64-hex 一次性随机 token 下载远程推送 APK）
    if (req.method === 'GET' && pathname.startsWith('/api/mobile/apk-push/')) {
      const rawToken = pathname.slice('/api/mobile/apk-push/'.length).trim();
      if (!APK_DOWNLOAD_TOKEN_RE.test(rawToken)) {
        sendJson(res, 400, { ok: false, error: 'Invalid APK download token format' });
        return true;
      }
      const tokenKey = rawToken.toLowerCase();
      const now = nowFn();
      const entry = apkPushTokens.get(tokenKey);
      if (!entry) {
        sendJson(res, 404, { ok: false, error: 'Invalid or expired download token' });
        return true;
      }
      if (entry.expiresAt <= now) {
        apkPushTokens.delete(tokenKey);
        sendJson(res, 410, { ok: false, error: 'APK download token expired' });
        return true;
      }
      if (entry.remainingDownloads <= 0) {
        apkPushTokens.delete(tokenKey);
        sendJson(res, 410, { ok: false, error: 'APK download limit exceeded' });
        return true;
      }
      if (entry.deviceId && entry.deviceId !== authedDevice.deviceId) {
        sendJson(res, 403, { ok: false, error: 'Forbidden: download token belongs to another device' });
        return true;
      }
      let stat = null;
      try {
        stat = fs.statSync(entry.filePath);
      } catch {
        stat = null;
      }
      if (!stat || !stat.isFile()) {
        apkPushTokens.delete(tokenKey);
        sendJson(res, 404, { ok: false, error: 'APK file no longer available' });
        return true;
      }
      if (stat.size > MAX_APK_PUSH_BYTES) {
        apkPushTokens.delete(tokenKey);
        sendJson(res, 413, { ok: false, error: 'APK file exceeds 120 MiB limit' });
        return true;
      }

      entry.remainingDownloads -= 1;
      if (entry.remainingDownloads <= 0) {
        apkPushTokens.delete(tokenKey);
      }

      res.writeHead(200, {
        ...MOBILE_CORS_HEADERS,
        'Content-Type': 'application/vnd.android.package-archive',
        'Content-Length': String(stat.size),
        'X-Apk-Sha256': entry.sha256,
        'Content-Disposition': `attachment; filename="${entry.fileName.replace(/["\\\r\n]/g, '_')}"`,
        'Cache-Control': 'no-store',
      });
      const stream = fs.createReadStream(entry.filePath);
      stream.on('error', () => {
        if (!res.headersSent) {
          sendJson(res, 500, { ok: false, error: 'Failed to stream APK file' });
        } else {
          try { res.destroy(); } catch {}
        }
      });
      stream.pipe(res);
      return true;
    }

    // 16a. GET / HEAD /api/mobile/fs/download?path=<abs_or_file_uri>（全类型安全文件流式下载，含 APK/视频/PDF/Office/WPS/压缩包，上限 150 MiB）
    if ((req.method === 'GET' || req.method === 'HEAD') && pathname === '/api/mobile/fs/download') {
      const rawPath = urlObj.searchParams.get('path') || '';
      const resolved = resolveSafeReadableFile(rawPath);
      if (!resolved.ok) {
        sendJson(res, resolved.status, { ok: false, error: resolved.error });
        return true;
      }

      const { absPath, stat } = resolved;
      if (stat.size > READABLE_DOWNLOAD_MAX_BYTES) {
        sendJson(res, 413, {
          ok: false,
          error: `File exceeds download limit of ${READABLE_DOWNLOAD_MAX_BYTES} bytes`,
        });
        return true;
      }

      const fileName = path.basename(absPath);
      const ext = path.extname(fileName).toLowerCase();
      const mime = guessReadableMime(ext, true);
      const mtimeKey = Math.trunc(stat.mtimeMs);
      const etag = `"${sha256Hex(`${absPath}|${stat.size}|${mtimeKey}`)}"`;
      const asciiFallback = fileName.replace(/[^A-Za-z0-9._-]/g, '_') || 'download.bin';
      const contentDisposition = `attachment; filename="${asciiFallback}"; filename*=UTF-8''${encodeURIComponent(fileName)}`;

      if (req.headers['if-none-match'] === etag) {
        res.writeHead(304, {
          ...MOBILE_CORS_HEADERS,
          ETag: etag,
          'Cache-Control': 'private, max-age=60',
        });
        res.end();
        return true;
      }

      const rangeHeader = typeof req.headers.range === 'string' ? req.headers.range.trim() : '';
      let start = 0;
      let end = Math.max(0, stat.size - 1);
      let isPartial = false;

      if (rangeHeader && stat.size > 0) {
        const m = /^bytes=(\d*)-(\d*)$/i.exec(rangeHeader);
        if (!m || (!m[1] && !m[2])) {
          res.writeHead(416, {
            ...MOBILE_CORS_HEADERS,
            'Content-Range': `bytes */${stat.size}`,
          });
          res.end();
          return true;
        }
        if (m[1] && m[2]) {
          start = Number(m[1]);
          end = Number(m[2]);
        } else if (m[1]) {
          start = Number(m[1]);
          end = stat.size - 1;
        } else {
          const suffixLen = Number(m[2]);
          start = Math.max(0, stat.size - suffixLen);
          end = stat.size - 1;
        }
        if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || start >= stat.size || end < start) {
          res.writeHead(416, {
            ...MOBILE_CORS_HEADERS,
            'Content-Range': `bytes */${stat.size}`,
          });
          res.end();
          return true;
        }
        end = Math.min(end, stat.size - 1);
        isPartial = true;
      }

      const contentLength = stat.size === 0 ? 0 : (end - start + 1);
      res.writeHead(isPartial ? 206 : 200, {
        ...MOBILE_CORS_HEADERS,
        'Content-Type': mime,
        'Content-Length': contentLength,
        'Accept-Ranges': 'bytes',
        'Content-Disposition': contentDisposition,
        ETag: etag,
        'Cache-Control': 'private, max-age=60',
        ...(isPartial ? { 'Content-Range': `bytes ${start}-${end}/${stat.size}` } : {}),
      });
      if (req.method === 'HEAD' || contentLength === 0) {
        res.end();
        return true;
      }
      const stream = fs.createReadStream(absPath, { start, end });
      stream.on('error', () => {
        if (!res.headersSent) {
          sendJson(res, 500, { ok: false, error: 'Failed to read file' });
        } else {
          try { res.destroy(); } catch {}
        }
      });
      stream.pipe(res);
      return true;
    }

    // 17. GET /api/mobile/acp/tunnel（未带 Upgrade 头时的明确提示）
    if (req.method === 'GET' && pathname === '/api/mobile/acp/tunnel') {
      sendJson(res, 400, { ok: false, error: 'Upgrade: gemineko-acp header required' });
      return true;
    }

    sendJson(res, 404, { ok: false, error: `Unknown mobile bridge endpoint: ${req.method} ${pathname}` });
    return true;
  }

  function writeUpgradeErrorAndDestroy(socket, statusLine, bodyText, contentType = '') {
    if (!socket || socket.destroyed) return;
    const lines = [`HTTP/1.1 ${statusLine}`];
    if (contentType) lines.push(`Content-Type: ${contentType}`);
    lines.push('Connection: close', '', bodyText);
    const payload = lines.join('\r\n');
    try {
      socket.end(payload, () => {
        try { socket.destroy(); } catch {}
      });
      const t = setTimeout(() => {
        try {
          if (!socket.destroyed) socket.destroy();
        } catch {}
      }, 200);
      t.unref?.();
    } catch {
      try { socket.destroy(); } catch {}
    }
  }

  /**
   * 处理 HTTP/1.1 Upgrade: gemineko-acp 全双工 ACP 隧道握手与生命周期托管。
   * @param {import('node:http').IncomingMessage} req
   * @param {import('node:net').Socket} socket
   * @param {Buffer} [head]
   * @param {URL | null} [parsedUrl]
   */
  function handleUpgrade(req, socket, head = Buffer.alloc(0), parsedUrl = null) {
    if (!socket) return;
    try {
      socket.on('error', () => {});
    } catch {}

    let urlObj = parsedUrl;
    if (!urlObj) {
      try {
        urlObj = new URL(req?.url || '/', 'http://127.0.0.1');
      } catch {
        writeUpgradeErrorAndDestroy(socket, '400 Bad Request', 'Bad Request');
        return;
      }
    }

    if (urlObj.pathname !== '/api/mobile/acp/tunnel') {
      writeUpgradeErrorAndDestroy(socket, '403 Forbidden', 'Forbidden');
      return;
    }

    if (String(req?.method || 'GET').toUpperCase() !== 'GET') {
      writeUpgradeErrorAndDestroy(socket, '405 Method Not Allowed', 'Method Not Allowed');
      return;
    }

    // 1. Bearer Token 恒定时间鉴权（严禁 query token）
    const authedDevice = authenticateRequest(req, urlObj, false);
    if (!authedDevice) {
      writeUpgradeErrorAndDestroy(socket, '401 Unauthorized', 'Unauthorized', 'text/plain');
      return;
    }

    // 2. Upgrade 头大小写不敏感校验
    const upgradeHeader = String(req?.headers?.upgrade || '').trim().toLowerCase();
    if (upgradeHeader !== 'gemineko-acp') {
      writeUpgradeErrorAndDestroy(socket, '400 Bad Request', 'Bad Upgrade');
      return;
    }

    // 3. app_data_dir 参数白名单防注入
    const rawAppDataDir = urlObj.searchParams.get('app_data_dir');
    const appDataDir = rawAppDataDir === null || rawAppDataDir === '' ? DEFAULT_ACP_APP_DATA_DIR : rawAppDataDir;
    if (!isValidAcpAppDataDir(appDataDir)) {
      writeUpgradeErrorAndDestroy(socket, '400 Bad Request', 'Invalid app_data_dir');
      return;
    }

    // 4. 并发隧道数量上限保护
    const tunnelLimit = Math.max(1, Number(maxAcpTunnels) || MAX_ACP_TUNNELS);
    if (activeAcpTunnels.size >= tunnelLimit) {
      writeUpgradeErrorAndDestroy(socket, '429 Too Many Requests', 'Too many active ACP tunnels');
      return;
    }

    // 暂停底层 socket，防止 spawn 等待期间收到后续字节丢失
    try {
      socket.pause?.();
    } catch {}

    let child = null;
    let settledStart = false;
    let upgradeWritten = false;
    let cleanedUp = false;
    let childExited = false;
    let spawnFallbackTimer = null;
    let closeGraceTimer = null;

    const tunnelEntry = {
      deviceId: authedDevice.deviceId,
      appDataDir,
      createdAt: nowFn(),
      close: () => cleanup(true),
    };
    activeAcpTunnels.add(tunnelEntry);

    const killChildSafely = () => {
      if (!child || childExited) return;
      try {
        if (child.exitCode === null && child.signalCode === null && !child.killed) {
          child.kill();
        }
      } catch {
        /* Windows 上忽略进程刚退出或权限导致的 kill 异常 */
      }
    };

    const cleanup = (forceKill = true) => {
      if (cleanedUp) return;
      cleanedUp = true;
      activeAcpTunnels.delete(tunnelEntry);
      if (spawnFallbackTimer) {
        clearTimeout(spawnFallbackTimer);
        spawnFallbackTimer = null;
      }
      if (closeGraceTimer) {
        clearTimeout(closeGraceTimer);
        closeGraceTimer = null;
      }
      try { socket.off?.('close', onSocketTerminate); } catch {}
      try { socket.off?.('end', onSocketTerminate); } catch {}
      try { socket.off?.('error', onSocketTerminate); } catch {}
      if (child) {
        try { socket.unpipe?.(child.stdin); } catch {}
        try { child.stdout?.unpipe?.(socket); } catch {}
        try { child.stdin?.end?.(); } catch {}
        try { child.stdin?.destroy?.(); } catch {}
        try { child.stdout?.destroy?.(); } catch {}
        try { child.stderr?.destroy?.(); } catch {}
        if (forceKill) {
          killChildSafely();
        }
      }
      if (!socket.destroyed) {
        if (upgradeWritten) {
          try { socket.end(); } catch {}
          const t = setTimeout(() => {
            try { if (!socket.destroyed) socket.destroy(); } catch {}
          }, 50);
          t.unref?.();
        } else {
          try { socket.destroy(); } catch {}
        }
      }
    };

    const onSocketTerminate = () => {
      cleanup(true);
    };
    socket.on('close', onSocketTerminate);
    socket.on('end', onSocketTerminate);
    socket.on('error', onSocketTerminate);

    try {
      child = spawnAgyForTunnel(appDataDir);
    } catch {
      settledStart = true;
      activeAcpTunnels.delete(tunnelEntry);
      try { socket.off?.('close', onSocketTerminate); } catch {}
      try { socket.off?.('end', onSocketTerminate); } catch {}
      try { socket.off?.('error', onSocketTerminate); } catch {}
      writeUpgradeErrorAndDestroy(socket, '503 Service Unavailable', 'agy binary unavailable', 'text/plain');
      return;
    }

    if (!child || !child.stdin || !child.stdout) {
      settledStart = true;
      cleanup(true);
      writeUpgradeErrorAndDestroy(socket, '503 Service Unavailable', 'agy binary unavailable', 'text/plain');
      return;
    }

    // 排空 stderr，防缓冲区写满死锁，且绝不混入 socket
    child.stderr?.on('data', () => {});
    child.stderr?.on('error', () => {});
    child.stdin.on('error', () => cleanup(true));
    child.stdout.on('error', () => cleanup(true));

    const completeUpgrade = () => {
      if (settledStart || cleanedUp || socket.destroyed) return;
      settledStart = true;
      if (spawnFallbackTimer) {
        clearTimeout(spawnFallbackTimer);
        spawnFallbackTimer = null;
      }

      try {
        socket.setTimeout?.(0);
        socket.setNoDelay?.(true);
        upgradeWritten = true;
        socket.write(
          'HTTP/1.1 101 Switching Protocols\r\nUpgrade: gemineko-acp\r\nConnection: Upgrade\r\n\r\n',
        );
        if (head && head.length > 0 && !child.stdin.destroyed && child.stdin.writable) {
          child.stdin.write(head);
        }
        child.stdout.pipe(socket);
        socket.pipe(child.stdin);
      } catch {
        cleanup(true);
      }
    };

    const failBeforeUpgrade = () => {
      if (settledStart || cleanedUp) return;
      settledStart = true;
      cleanedUp = true;
      if (spawnFallbackTimer) {
        clearTimeout(spawnFallbackTimer);
        spawnFallbackTimer = null;
      }
      activeAcpTunnels.delete(tunnelEntry);
      try { socket.off?.('close', onSocketTerminate); } catch {}
      try { socket.off?.('end', onSocketTerminate); } catch {}
      try { socket.off?.('error', onSocketTerminate); } catch {}
      killChildSafely();
      writeUpgradeErrorAndDestroy(socket, '503 Service Unavailable', 'agy binary unavailable', 'text/plain');
    };

    child.once('error', () => {
      if (!upgradeWritten) {
        failBeforeUpgrade();
      } else {
        cleanup(true);
      }
    });

    child.once('exit', () => {
      childExited = true;
      if (!upgradeWritten) {
        failBeforeUpgrade();
        return;
      }
      // 等待 stdout 剩余字节刷入 socket 后再收尾（200ms 兜底）
      if (!cleanedUp && !closeGraceTimer) {
        closeGraceTimer = setTimeout(() => {
          cleanup(false);
        }, 200);
        closeGraceTimer.unref?.();
      }
    });

    child.once('close', () => {
      childExited = true;
      if (!upgradeWritten) {
        failBeforeUpgrade();
        return;
      }
      cleanup(false);
    });

    child.once('spawn', () => {
      completeUpgrade();
    });

    const isRealChildProcess = Array.isArray(child.spawnargs) || typeof child.pid === 'number';
    if (!isRealChildProcess) {
      spawnFallbackTimer = setTimeout(() => {
        completeUpgrade();
      }, 10);
      spawnFallbackTimer.unref?.();
    }
  }

  /**
   * 由桌面 Sidecar 广播配置变更时调用，精准派发移动 SSE 事件（theme / widgets / achievements / state）。
   */
  let prevSlotsJson = JSON.stringify(themeStore?.get?.()?.widgetSlots || {});
  let prevAchJson = JSON.stringify({
    e: themeStore?.get?.()?.easterEggs?.unlocked || [],
  });

  function notifyDesktopConfigChange(nextCfg) {
    if (!nextCfg || typeof nextCfg !== 'object') return;
    broadcast('theme', buildThemeSyncPayload(nextCfg));

    const nextSlotsJson = JSON.stringify(nextCfg.widgetSlots || {});
    if (nextSlotsJson !== prevSlotsJson) {
      prevSlotsJson = nextSlotsJson;
      broadcast('widgets', buildWidgetSyncPayload(nextCfg));
    }

    const nextAchJson = JSON.stringify({
      e: nextCfg.easterEggs?.unlocked || [],
    });
    if (nextAchJson !== prevAchJson) {
      prevAchJson = nextAchJson;
      const now = nowFn();
      let tsTouched = false;
      for (const id of nextCfg.easterEggs?.unlocked || []) {
        if (ALLOWED_EASTER_EGG_IDS.has(id) && !persisted.easterEggUnlockedAt[id]) {
          persisted.easterEggUnlockedAt[id] = now;
          tsTouched = true;
        }
      }
      if (tsTouched) savePersistedState();
      broadcast('achievements', {
        source: 'desktop',
        retired: true,
        achievements: buildAchievementsSnapshot(nextCfg),
      });
    }
  }

  function notifyDesktopEvent(evt) {
    if (!evt || typeof evt !== 'object') return;
    if (evt.type === 'achievement-unlocked') {
      return;
    }
    broadcast('state', {
      eventType: String(evt.type || 'state'),
      role: String(evt.role || 'neon'),
      eggId: String(evt.eggId || ''),
      source: String(evt.source || 'desktop'),
    });
  }

  function close() {
    clearInterval(mobileHeartbeatTimer);
    for (const [reqId, entry] of Array.from(pendingMobileRpcs.entries())) {
      if (entry.timer) clearTimeout(entry.timer);
      try {
        entry.resolve({ ok: false, statusCode: 503, error: 'mobile_bridge_closed' });
      } catch {}
      pendingMobileRpcs.delete(reqId);
    }
    pendingMobileRpcs.clear();
    apkPushTokens.clear();
    asyncRpcDevices.clear();
    try { desktopLive.close(); } catch {}
    for (const [client, meta] of Array.from(mobileSseClients.entries())) {
      try { meta?.closeStream?.(); } catch {}
      try { client.end(); } catch {}
    }
    mobileSseClients.clear();
    for (const tunnel of Array.from(activeAcpTunnels)) {
      try { tunnel.close(); } catch {}
    }
    activeAcpTunnels.clear();
  }

  return {
    handleRequest,
    handleUpgrade,
    broadcast,
    notifyDesktopConfigChange,
    notifyDesktopEvent,
    desktopLive,
    listOnlineMobileDevices,
    invokeReverseRpc,
    pushApkToMobile,
    getSseClientCount: () => mobileSseClients.size,
    getActiveAcpTunnelCount: () => activeAcpTunnels.size,
    getPairedDeviceCount: () => persisted.devices.length,
    getPendingRpcCount: () => pendingMobileRpcs.size,
    getApkPushTokenCount: () => apkPushTokens.size,
    close,
  };
}
