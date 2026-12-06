/**
 * 后台静默拉取本机 Antigravity LanguageServer 官方实时配额摘要（RetrieveUserQuotaSummary）。
 *
 * 解决用户仅在手机端使用 App、长时间未在电脑端打开官方 Usage 页面时，
 * `quota-snapshot.json` 停留在旧快照无法自动更新的问题。
 */

import fs from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import os from 'node:os';
import path from 'node:path';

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

export function discoverLiveHubDaemon(daemonDir) {
  try {
    if (!fs.existsSync(daemonDir)) return null;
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

export function postJson({ port, reqPath, headers, body, useHttps = false, timeoutMs = 2000 }) {
  return new Promise((resolve) => {
    const mod = useHttps ? https : http;
    const payload = JSON.stringify(body ?? {});
    const req = mod.request(
      {
        hostname: '127.0.0.1',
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

/**
 * 将 `RetrieveUserQuotaSummary` 响应转换为 `telemetryAggregator.recordQuotaSnapshot` 载荷。
 * @param {object} data
 * @param {number} [nowMs]
 */
export function parseQuotaSummaryResponse(data, nowMs = Date.now()) {
  const rawGroups = Array.isArray(data?.response?.groups) ? data.response.groups : [];
  if (rawGroups.length === 0) return null;

  const groups = {};
  for (const g of rawGroups) {
    const name = String(g?.displayName || '').toLowerCase();
    const key = name.includes('claude') || name.includes('gpt')
      ? 'claude_gpt'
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
      const frac = Number(b?.remainingFraction);
      if (!Number.isFinite(frac)) continue;
      const pct = Math.max(0, Math.min(100, Math.round(frac * 100)));
      const resetMs = b?.resetTime ? Date.parse(b.resetTime) : NaN;
      const validResetMs = Number.isFinite(resetMs) && resetMs > 0 ? resetMs : null;
      const win = String(b?.window || '').toLowerCase();
      const bid = String(b?.bucketId || '').toLowerCase();

      if (win === '5h' || bid.includes('5h')) {
        fiveHourRemainingPct = pct;
        fiveHourResetAtMs = validResetMs;
      } else if (win === 'weekly' || bid.includes('weekly')) {
        weeklyRemainingPct = pct;
        weeklyResetAtMs = validResetMs;
      }
    }

    if (fiveHourRemainingPct !== null || weeklyRemainingPct !== null) {
      groups[key] = {
        fiveHourRemainingPct,
        weeklyRemainingPct,
        fiveHourResetAtMs,
        weeklyResetAtMs,
        resetAtMs: fiveHourResetAtMs ?? weeklyResetAtMs ?? null,
      };
    }
  }

  if (Object.keys(groups).length === 0) return null;
  return {
    source: 'ls-rpc',
    observedAtMs: nowMs,
    groups,
  };
}

/**
 * 创建带节流与并发合流的本机 LanguageServer 配额静默拉取器。
 */
export function createLiveQuotaPoller({
  telemetryAggregator,
  daemonDir = path.join(os.homedir(), '.gemini', 'antigravity', 'daemon'),
  minIntervalMs = 15_000,
  timeoutMs = 2000,
  disableNetwork = false,
} = {}) {
  let lastFetchedAt = 0;
  let inflight = null;

  async function refresh(force = false) {
    if (disableNetwork) return false;
    const now = Date.now();
    if (!force && now - lastFetchedAt < minIntervalMs) {
      return false;
    }
    if (inflight) return inflight;

    inflight = (async () => {
      try {
        const hub = discoverLiveHubDaemon(daemonDir);
        if (!hub) return false;
        const headers = { 'x-codeium-csrf-token': hub.csrfToken };
        const reqPath = '/exa.language_server_pb.LanguageServerService/RetrieveUserQuotaSummary';
        const body = { metadata: { ideName: 'antigravity', extensionName: 'antigravity', locale: 'en' } };

        let data = null;
        if (hub.httpPort) {
          data = await postJson({ port: hub.httpPort, reqPath, headers, body, useHttps: false, timeoutMs });
        }
        if (!data && hub.httpsPort) {
          data = await postJson({ port: hub.httpsPort, reqPath, headers, body, useHttps: true, timeoutMs });
        }
        if (!data) return false;

        const parsed = parseQuotaSummaryResponse(data, Date.now());
        if (!parsed) return false;

        lastFetchedAt = Date.now();
        if (telemetryAggregator && typeof telemetryAggregator.saveQuotaSnapshot === 'function') {
          telemetryAggregator.saveQuotaSnapshot(parsed);
        } else if (telemetryAggregator && typeof telemetryAggregator.recordQuotaSnapshot === 'function') {
          telemetryAggregator.recordQuotaSnapshot(parsed);
        }
        return true;
      } catch {
        return false;
      } finally {
        inflight = null;
      }
    })();

    return inflight;
  }

  return { refresh };
}
