/**
 * 后台静默拉取本机 Antigravity LanguageServer 官方实时配额摘要（RetrieveUserQuotaSummary）。
 *
 * 解决用户仅在手机端使用 App 或长时间停留在聊天页、未打开设置/Usage 页面时，
 * `quota-snapshot.json` 与全息观测台「双池猫粮」停留在旧快照无法自动更新的问题。
 */

import fs from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import os from 'node:os';
import path from 'node:path';

export const DEFAULT_QUOTA_POLL_INTERVAL_MS = 60_000;
export const DEFAULT_QUOTA_MIN_THROTTLE_MS = 15_000;
export const DEFAULT_QUOTA_MAX_BACKOFF_MS = 600_000;
export const QUOTA_RPC_PATH = '/exa.language_server_pb.LanguageServerService/RetrieveUserQuotaSummary';

function isPidAlive(pid) {
  const num = Number(pid);
  if (!Number.isInteger(num) || num <= 0) return false;
  try {
    process.kill(num, 0);
    return true;
  } catch {
    return false;
  }
}

function isLoopbackHost(hostname) {
  const h = String(hostname || '').trim().toLowerCase().replace(/^\[|\]$/g, '');
  return h === '127.0.0.1' || h === 'localhost' || h === '::1';
}

/**
 * 计算配额 RPC 轮询的指数退避延迟（成功归零，连续失败指数翻倍并封顶）。
 * @param {{ baseIntervalMs?: number, maxBackoffMs?: number, consecutiveFailures?: number }} [opts]
 * @returns {number}
 */
export function computeQuotaPollBackoffDelay({
  baseIntervalMs = DEFAULT_QUOTA_POLL_INTERVAL_MS,
  maxBackoffMs = DEFAULT_QUOTA_MAX_BACKOFF_MS,
  consecutiveFailures = 0,
} = {}) {
  const base = Number.isFinite(Number(baseIntervalMs)) ? Math.max(1000, Math.round(Number(baseIntervalMs))) : DEFAULT_QUOTA_POLL_INTERVAL_MS;
  const maxDelay = Number.isFinite(Number(maxBackoffMs)) ? Math.max(base, Math.round(Number(maxBackoffMs))) : Math.max(base, DEFAULT_QUOTA_MAX_BACKOFF_MS);
  const failures = Number.isFinite(Number(consecutiveFailures)) ? Math.max(0, Math.floor(Number(consecutiveFailures))) : 0;
  if (failures <= 0) return base;
  const exp = Math.min(failures - 1, 20);
  const raw = base * (2 ** exp);
  if (!Number.isFinite(raw)) return maxDelay;
  return Math.min(maxDelay, Math.max(base, Math.round(raw)));
}

/**
 * 创建配额后台轮询状态机初始状态（纯数据结构）。
 */
export function createQuotaPollSchedulerState({
  baseIntervalMs = DEFAULT_QUOTA_POLL_INTERVAL_MS,
  minThrottleMs = DEFAULT_QUOTA_MIN_THROTTLE_MS,
  maxBackoffMs = DEFAULT_QUOTA_MAX_BACKOFF_MS,
} = {}) {
  const base = Number.isFinite(Number(baseIntervalMs)) ? Math.max(1000, Math.round(Number(baseIntervalMs))) : DEFAULT_QUOTA_POLL_INTERVAL_MS;
  const minThrottle = Number.isFinite(Number(minThrottleMs)) ? Math.max(0, Math.min(base, Math.round(Number(minThrottleMs)))) : Math.min(base, DEFAULT_QUOTA_MIN_THROTTLE_MS);
  const maxBackoff = Number.isFinite(Number(maxBackoffMs)) ? Math.max(base, Math.round(Number(maxBackoffMs))) : Math.max(base, DEFAULT_QUOTA_MAX_BACKOFF_MS);
  return {
    baseIntervalMs: base,
    minThrottleMs: minThrottle,
    maxBackoffMs: maxBackoff,
    consecutiveFailures: 0,
    inFlight: false,
    lastAttemptAt: 0,
    lastSuccessAt: 0,
    nextAllowedAt: 0,
    currentDelayMs: base,
  };
}

/**
 * 判断当前时刻是否允许发起一次配额 RPC 拉取。
 * @param {ReturnType<typeof createQuotaPollSchedulerState>} state
 * @param {number} nowMs
 * @param {{ force?: boolean }} [opts]
 * @returns {{ allowed: boolean, reason: string }}
 */
export function canTriggerQuotaPoll(state, nowMs, { force = false } = {}) {
  if (!state || typeof state !== 'object') return { allowed: false, reason: 'invalid_state' };
  const now = Number.isFinite(Number(nowMs)) ? Number(nowMs) : 0;
  if (state.inFlight) return { allowed: false, reason: 'in_flight' };
  if (force) return { allowed: true, reason: 'forced' };
  if (state.lastAttemptAt > 0 && now - state.lastAttemptAt < state.minThrottleMs) {
    return { allowed: false, reason: 'throttled' };
  }
  if (state.nextAllowedAt > 0 && now < state.nextAllowedAt) {
    return { allowed: false, reason: state.consecutiveFailures > 0 ? 'backoff' : 'interval' };
  }
  return { allowed: true, reason: 'due' };
}

/**
 * 配额轮询状态机纯函数步进器。
 * @param {ReturnType<typeof createQuotaPollSchedulerState>} state
 * @param {{ type: 'start'|'success'|'failure'|'reset', nowMs?: number }} event
 */
export function reduceQuotaPollState(state, event) {
  const now = Number.isFinite(Number(event?.nowMs)) ? Math.round(Number(event.nowMs)) : 0;
  const base = state.baseIntervalMs;
  switch (event?.type) {
    case 'start':
      return {
        ...state,
        inFlight: true,
        lastAttemptAt: now > 0 ? now : state.lastAttemptAt,
      };
    case 'success':
      return {
        ...state,
        inFlight: false,
        consecutiveFailures: 0,
        lastSuccessAt: now > 0 ? now : state.lastSuccessAt,
        currentDelayMs: base,
        nextAllowedAt: now > 0 ? now + base : base,
      };
    case 'failure': {
      const nextFailures = state.consecutiveFailures + 1;
      const delay = computeQuotaPollBackoffDelay({
        baseIntervalMs: base,
        maxBackoffMs: state.maxBackoffMs,
        consecutiveFailures: nextFailures,
      });
      return {
        ...state,
        inFlight: false,
        consecutiveFailures: nextFailures,
        currentDelayMs: delay,
        nextAllowedAt: now > 0 ? now + delay : delay,
      };
    }
    case 'reset':
      return createQuotaPollSchedulerState({
        baseIntervalMs: state.baseIntervalMs,
        minThrottleMs: state.minThrottleMs,
        maxBackoffMs: state.maxBackoffMs,
      });
    default:
      return state;
  }
}

export function discoverLiveHubDaemon(daemonDir) {
  try {
    if (!daemonDir || !fs.existsSync(daemonDir)) return null;
    const files = fs
      .readdirSync(daemonDir)
      .filter((name) => name.startsWith('hub_') && name.endsWith('.json'))
      .map((name) => {
        const fp = path.join(daemonDir, name);
        try {
          return { fp, mtimeMs: fs.statSync(fp).mtimeMs };
        } catch {
          return null;
        }
      })
      .filter(Boolean)
      .sort((a, b) => b.mtimeMs - a.mtimeMs);

    for (const file of files) {
      try {
        const info = JSON.parse(fs.readFileSync(file.fp, 'utf8'));
        if (
          info &&
          typeof info.csrfToken === 'string' &&
          info.csrfToken.trim() &&
          (info.httpPort || info.httpsPort) &&
          isPidAlive(info.pid)
        ) {
          return info;
        }
      } catch {
        // 忽略损坏或正在写入的临时文件
      }
    }
  } catch {
    // 忽略目录不可读异常
  }
  return null;
}

/**
 * 解析 Antigravity LanguageServer 环境变量或守护目录，生成按优先级排列的回环 RPC 端点列表。
 * @param {{ env?: NodeJS.ProcessEnv, daemonDir?: string, discoverHubFn?: Function }} [opts]
 * @returns {Array<{ hostname: string, port: number, useHttps: boolean, headers: Record<string, string>, source: string }>}
 */
export function resolveQuotaRpcEndpoints({
  env = process.env,
  daemonDir = '',
  discoverHubFn = discoverLiveHubDaemon,
} = {}) {
  const endpoints = [];
  const seen = new Set();

  const pushEndpoint = (item) => {
    const port = Number(item?.port);
    const hostname = String(item?.hostname || '127.0.0.1').trim();
    const useHttps = Boolean(item?.useHttps);
    if (!Number.isInteger(port) || port <= 0 || port >= 65536) return;
    if (!isLoopbackHost(hostname)) return;
    const key = `${useHttps ? 'https' : 'http'}://${hostname}:${port}`;
    if (seen.has(key)) return;
    seen.add(key);
    endpoints.push({
      hostname,
      port,
      useHttps,
      headers: item.headers || {},
      source: item.source || 'unknown',
    });
  };

  // 1. 优先解析 Antigravity 注入的环境变量 ANTIGRAVITY_LS_ADDRESS + ANTIGRAVITY_CSRF_TOKEN
  const rawAddr = typeof env?.ANTIGRAVITY_LS_ADDRESS === 'string' ? env.ANTIGRAVITY_LS_ADDRESS.trim() : '';
  const envCsrf = typeof env?.ANTIGRAVITY_CSRF_TOKEN === 'string' ? env.ANTIGRAVITY_CSRF_TOKEN.trim() : '';
  if (rawAddr && envCsrf) {
    const withProto = /^https?:\/\//i.test(rawAddr) ? rawAddr : `http://${rawAddr}`;
    try {
      const u = new URL(withProto);
      const port = Number(u.port || (u.protocol === 'https:' ? 443 : 80));
      if (isLoopbackHost(u.hostname) && Number.isInteger(port) && port > 0 && port < 65536) {
        const useHttps = u.protocol === 'https:';
        pushEndpoint({
          hostname: u.hostname,
          port,
          useHttps,
          headers: {
            'x-codeium-csrf-token': envCsrf,
            'x-antigravity-csrf-token': envCsrf,
          },
          source: 'env-ls-address',
        });
      }
    } catch {
      // 忽略格式异常的地址，继续尝试 daemonDir
    }
  }

  // 2. 扫描 ~/.gemini/antigravity/daemon/hub_*.json 活体守护进程端点
  if (typeof discoverHubFn === 'function' && daemonDir) {
    const hub = discoverHubFn(daemonDir);
    if (hub && typeof hub.csrfToken === 'string' && hub.csrfToken.trim()) {
      const token = hub.csrfToken.trim();
      const headers = {
        'x-codeium-csrf-token': token,
        'x-antigravity-csrf-token': token,
      };
      if (hub.httpPort) {
        pushEndpoint({
          hostname: '127.0.0.1',
          port: Number(hub.httpPort),
          useHttps: false,
          headers,
          source: 'daemon-http',
        });
      }
      if (hub.httpsPort) {
        pushEndpoint({
          hostname: '127.0.0.1',
          port: Number(hub.httpsPort),
          useHttps: true,
          headers,
          source: 'daemon-https',
        });
      }
    }
  }

  return endpoints;
}

export function postJson({
  hostname = '127.0.0.1',
  port,
  reqPath,
  headers,
  body,
  useHttps = false,
  timeoutMs = 2000,
}) {
  return new Promise((resolve) => {
    const mod = useHttps ? https : http;
    const payload = JSON.stringify(body ?? {});
    const req = mod.request(
      {
        hostname,
        port: Number(port),
        path: reqPath,
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(payload),
          ...headers,
        },
        timeout: timeoutMs,
        ...(useHttps ? { rejectUnauthorized: false } : {}),
      },
      (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          if (res.statusCode < 200 || res.statusCode >= 300) {
            resolve(null);
            return;
          }
          try {
            resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
          } catch {
            resolve(null);
          }
        });
      },
    );
    req.on('timeout', () => {
      req.destroy();
      resolve(null);
    });
    req.on('error', () => resolve(null));
    req.write(payload);
    req.end();
  });
}

function parseFiniteResetMs(rawReset) {
  if (rawReset === null || rawReset === undefined || rawReset === '') return null;
  if (typeof rawReset === 'number' && Number.isFinite(rawReset) && rawReset > 0) {
    return rawReset < 1e12 ? Math.round(rawReset * 1000) : Math.round(rawReset);
  }
  const num = Number(rawReset);
  if (Number.isFinite(num) && num > 0 && /^\d+(\.\d+)?$/.test(String(rawReset).trim())) {
    return num < 1e12 ? Math.round(num * 1000) : Math.round(num);
  }
  const parsed = Date.parse(String(rawReset));
  return Number.isFinite(parsed) && parsed > 0 ? Math.round(parsed) : null;
}

function resolveQuotaBucketPct(bucket) {
  if (!bucket || typeof bucket !== 'object') return null;
  if (
    bucket.remainingFraction !== null &&
    bucket.remainingFraction !== undefined &&
    bucket.remainingFraction !== '' &&
    typeof bucket.remainingFraction !== 'boolean'
  ) {
    const frac = Number(bucket.remainingFraction);
    if (Number.isFinite(frac)) {
      return Math.max(0, Math.min(100, Math.round(frac * 100)));
    }
  }
  const pctRaw = bucket.remainingPct ?? bucket.remainingPercentage;
  if (pctRaw !== null && pctRaw !== undefined && pctRaw !== '' && typeof pctRaw !== 'boolean') {
    const pct = Number(pctRaw);
    if (Number.isFinite(pct)) {
      return Math.max(0, Math.min(100, Math.round(pct)));
    }
  }
  return null;
}

/**
 * 将 `RetrieveUserQuotaSummary` 响应转换为 `telemetryAggregator.saveQuotaSnapshot` 载荷。
 * 兼容 `{ response: { groups } }`、`{ result: { groups } }` 与顶层 `{ groups }` 格式，
 * 并严格拦截 `null` / `undefined` / 空串被 `Number()` 误转成假 0%。
 * @param {object} data
 * @param {number} [nowMs]
 */
export function parseQuotaSummaryResponse(data, nowMs = Date.now()) {
  const root = data?.response && typeof data.response === 'object'
    ? data.response
    : (data?.result && typeof data.result === 'object' ? data.result : data);
  const rawGroups = Array.isArray(root?.groups)
    ? root.groups
    : (Array.isArray(data?.groups) ? data.groups : []);
  if (rawGroups.length === 0) return null;

  const groups = {};
  for (const g of rawGroups) {
    const name = String(g?.displayName || g?.groupName || g?.id || g?.key || '').toLowerCase();
    const key = name.includes('claude') || name.includes('gpt')
      ? 'claude_gpt'
      : name.includes('orchestrator')
        ? 'orchestrator'
        : name.includes('gemini')
          ? 'gemini'
          : '';
    if (!key) continue;

    let fiveHourRemainingPct = null;
    let weeklyRemainingPct = null;
    let fiveHourResetAtMs = null;
    let weeklyResetAtMs = null;

    const buckets = Array.isArray(g?.buckets) ? g.buckets : [];
    for (const b of buckets) {
      const pct = resolveQuotaBucketPct(b);
      if (pct === null) continue;
      const validResetMs = parseFiniteResetMs(b?.resetTime ?? b?.resetAtMs ?? b?.resetAt);
      const win = String(b?.window || b?.windowType || '').toLowerCase();
      const bid = String(b?.bucketId || b?.id || '').toLowerCase();

      if (win === '5h' || win === 'five_hour' || bid.includes('5h') || bid.includes('five_hour')) {
        fiveHourRemainingPct = pct;
        fiveHourResetAtMs = validResetMs;
      } else if (win === 'weekly' || win === '7d' || win === 'week' || bid.includes('weekly') || bid.includes('7d')) {
        weeklyRemainingPct = pct;
        weeklyResetAtMs = validResetMs;
      }
    }

    if (fiveHourRemainingPct !== null || weeklyRemainingPct !== null) {
      const candidateResets = [fiveHourResetAtMs, weeklyResetAtMs].filter((v) => typeof v === 'number' && v > 0);
      groups[key] = {
        fiveHourRemainingPct,
        weeklyRemainingPct,
        fiveHourResetAtMs,
        weeklyResetAtMs,
        resetAtMs: fiveHourResetAtMs ?? weeklyResetAtMs ?? (candidateResets[0] ?? null),
      };
    }
  }

  if (Object.keys(groups).length === 0) return null;

  const planTier = String(
    root?.planTier ||
    root?.planName ||
    root?.userStatus?.planTier ||
    data?.planTier ||
    '',
  ).trim();
  const rawCredits = root?.aiCredits ?? root?.availableAiCredits ?? data?.aiCredits;
  const aiCredits =
    rawCredits !== null && rawCredits !== undefined && rawCredits !== '' && Number.isFinite(Number(rawCredits))
      ? Number(rawCredits)
      : undefined;

  return {
    source: 'ls-rpc',
    observedAtMs: nowMs,
    ...(planTier ? { planTier } : {}),
    ...(aiCredits !== undefined ? { aiCredits } : {}),
    groups,
  };
}

/**
 * 创建带节流、指数退避、并发合流与定时器生命周期管理的本机 LanguageServer 配额后台轮询器。
 */
export function createLiveQuotaPoller({
  telemetryAggregator,
  daemonDir = path.join(os.homedir(), '.gemini', 'antigravity', 'daemon'),
  env = process.env,
  pollIntervalMs = DEFAULT_QUOTA_POLL_INTERVAL_MS,
  minIntervalMs = DEFAULT_QUOTA_MIN_THROTTLE_MS,
  maxBackoffMs = DEFAULT_QUOTA_MAX_BACKOFF_MS,
  tickIntervalMs,
  timeoutMs = 2000,
  disableNetwork = false,
  rpcTransport,
  discoverHubFn = discoverLiveHubDaemon,
  nowFn = Date.now,
  onQuotaUpdated,
} = {}) {
  let state = createQuotaPollSchedulerState({
    baseIntervalMs: pollIntervalMs,
    minThrottleMs: minIntervalMs,
    maxBackoffMs,
  });
  let inflight = null;
  let running = false;
  let initialTimer = null;
  let pollTimer = null;

  const sendRpc = typeof rpcTransport === 'function'
    ? rpcTransport
    : (endpoint, reqPath, body) =>
        postJson({
          hostname: endpoint.hostname,
          port: endpoint.port,
          reqPath,
          headers: endpoint.headers,
          body,
          useHttps: endpoint.useHttps,
          timeoutMs,
        });

  async function refresh(force = false) {
    if (disableNetwork) return false;
    const now = Number(nowFn()) || Date.now();
    const check = canTriggerQuotaPoll(state, now, { force });
    if (!check.allowed) {
      if (check.reason === 'in_flight' && inflight) return inflight;
      return false;
    }

    state = reduceQuotaPollState(state, { type: 'start', nowMs: now });
    inflight = (async () => {
      try {
        const endpoints = resolveQuotaRpcEndpoints({ env, daemonDir, discoverHubFn });
        if (endpoints.length === 0) {
          state = reduceQuotaPollState(state, { type: 'failure', nowMs: Number(nowFn()) || Date.now() });
          return false;
        }

        const body = { metadata: { ideName: 'antigravity', extensionName: 'antigravity', locale: 'en' } };
        let parsed = null;
        for (const endpoint of endpoints) {
          try {
            const data = await sendRpc(endpoint, QUOTA_RPC_PATH, body);
            if (!data) continue;
            parsed = parseQuotaSummaryResponse(data, Number(nowFn()) || Date.now());
            if (parsed) break;
          } catch {
            // 尝试下一个可用回环端点
          }
        }

        const doneNow = Number(nowFn()) || Date.now();
        if (!parsed) {
          state = reduceQuotaPollState(state, { type: 'failure', nowMs: doneNow });
          return false;
        }

        state = reduceQuotaPollState(state, { type: 'success', nowMs: doneNow });
        let savedQuota = null;
        if (telemetryAggregator && typeof telemetryAggregator.saveQuotaSnapshot === 'function') {
          const saveRes = telemetryAggregator.saveQuotaSnapshot(parsed, doneNow);
          savedQuota = saveRes?.quota || null;
        } else if (telemetryAggregator && typeof telemetryAggregator.recordQuotaSnapshot === 'function') {
          telemetryAggregator.recordQuotaSnapshot(parsed);
        }
        if (typeof onQuotaUpdated === 'function') {
          try {
            onQuotaUpdated(savedQuota, parsed);
          } catch {
            /* SSE 广播回调异常不影响轮询主状态 */
          }
        }
        return true;
      } catch {
        state = reduceQuotaPollState(state, { type: 'failure', nowMs: Number(nowFn()) || Date.now() });
        return false;
      } finally {
        inflight = null;
      }
    })();

    return inflight;
  }

  function start(startOpts = {}) {
    if (disableNetwork || running) return;
    running = true;
    const initDelay = Number.isFinite(Number(startOpts.initialDelayMs))
      ? Math.max(0, Math.round(Number(startOpts.initialDelayMs)))
      : 2000;
    const checkStepMs = Number.isFinite(Number(startOpts.tickIntervalMs ?? tickIntervalMs))
      ? Math.max(50, Math.round(Number(startOpts.tickIntervalMs ?? tickIntervalMs)))
      : Math.max(5000, Math.min(30_000, Math.round(state.baseIntervalMs / 2)));

    initialTimer = setTimeout(() => {
      initialTimer = null;
      if (!running) return;
      void refresh(true);
    }, initDelay);
    initialTimer.unref?.();

    pollTimer = setInterval(() => {
      if (!running) return;
      void refresh(false);
    }, checkStepMs);
    pollTimer.unref?.();
  }

  function stop() {
    running = false;
    if (initialTimer) {
      clearTimeout(initialTimer);
      initialTimer = null;
    }
    if (pollTimer) {
      clearInterval(pollTimer);
      pollTimer = null;
    }
  }

  function getState() {
    return {
      ...state,
      running,
    };
  }

  return { refresh, start, stop, getState };
}
