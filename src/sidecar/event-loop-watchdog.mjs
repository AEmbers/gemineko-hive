/**
 * Sidecar 事件循环卡顿看门狗（独立 Worker 线程）。
 *
 * 背景：2026-12-29 现场排查中 Sidecar（PID 38828）JS 主线程跑满单核 59 分钟，
 * 导致所有 HTTP / 公网中继请求全部超时，但进程本身未退出、宿主无法自愈重启。
 *
 * 原理：
 * - 主线程通过 `SharedArrayBuffer` + `Atomics` 定期刷新心跳时间戳（零堆分配、零队列堆积）；
 * - 独立 Worker 线程以固定间隔检查 `now - lastBeatMs`；
 * - 超过 `warnThresholdMs`（默认 15s）时由 Worker 独立落盘诊断报告（主线程即使完全卡死也能写入）；
 * - 超过 `fatalThresholdMs`（默认 90s）时触发 `onFatalHang` 或直接以退出码 `75` 退出（供宿主 on-failure 拉起）。
 */

import { Worker } from 'node:worker_threads';
import path from 'node:path';

export const DEFAULT_HEARTBEAT_INTERVAL_MS = 2_000;
export const DEFAULT_CHECK_INTERVAL_MS = 2_000;
export const DEFAULT_WARN_THRESHOLD_MS = 15_000;
export const DEFAULT_FATAL_THRESHOLD_MS = 90_000;
export const WATCHDOG_FATAL_EXIT_CODE = 75;

const WORKER_SCRIPT = `
const { workerData, parentPort } = require('node:worker_threads');
const fs = require('node:fs');
const path = require('node:path');

const {
  sab,
  targetPid,
  checkIntervalMs,
  warnThresholdMs,
  fatalThresholdMs,
  fatalExitCode,
  reportDir,
  exitOnFatal,
} = workerData;

const view = new BigInt64Array(sab);
let warnedForBeat = -1n;
let fatalFired = false;

function writeHangReport(stallMs, level) {
  if (!reportDir) return null;
  try {
    fs.mkdirSync(reportDir, { recursive: true });
    const ts = Date.now();
    const outPath = path.join(reportDir, 'hang-' + targetPid + '-' + ts + '.json');
    const payload = {
      level,
      pid: targetPid,
      stallMs,
      warnThresholdMs,
      fatalThresholdMs,
      timestamp: new Date(ts).toISOString(),
      reason: 'Sidecar main thread event loop heartbeat stalled',
    };
    fs.writeFileSync(outPath, JSON.stringify(payload, null, 2), 'utf8');
    return outPath;
  } catch {
    return null;
  }
}

const timer = setInterval(() => {
  const lastBeatBig = Atomics.load(view, 0);
  const now = BigInt(Date.now());
  const stallMs = Number(now - lastBeatBig);
  if (!Number.isFinite(stallMs) || stallMs < warnThresholdMs) {
    if (warnedForBeat !== -1n && stallMs < warnThresholdMs) {
      warnedForBeat = -1n;
    }
    return;
  }

  if (warnedForBeat !== lastBeatBig) {
    warnedForBeat = lastBeatBig;
    const reportPath = writeHangReport(stallMs, 'warn');
    parentPort?.postMessage({ type: 'warn', stallMs, reportPath });
  }

  if (!fatalFired && fatalThresholdMs > 0 && stallMs >= fatalThresholdMs) {
    fatalFired = true;
    const reportPath = writeHangReport(stallMs, 'fatal');
    parentPort?.postMessage({ type: 'fatal', stallMs, reportPath });
    if (exitOnFatal) {
      try {
        process.kill(targetPid, 'SIGKILL');
      } catch {
        process.exit(fatalExitCode);
      }
    }
  }
}, Math.max(50, checkIntervalMs));

parentPort?.on('message', (msg) => {
  if (msg === 'stop') {
    clearInterval(timer);
    process.exit(0);
  }
});
`;

/**
 * 创建并启动 Sidecar 独立线程事件循环看门狗。
 *
 * @param {{
 *   heartbeatIntervalMs?: number,
 *   checkIntervalMs?: number,
 *   warnThresholdMs?: number,
 *   fatalThresholdMs?: number,
 *   fatalExitCode?: number,
 *   reportDir?: string,
 *   exitOnFatal?: boolean,
 *   onWarn?: (info: { stallMs: number, reportPath: string | null }) => void,
 *   onFatal?: (info: { stallMs: number, reportPath: string | null }) => void,
 * }} [options]
 */
export function startEventLoopWatchdog(options = {}) {
  const heartbeatIntervalMs = Math.max(
    25,
    Number(options.heartbeatIntervalMs) || DEFAULT_HEARTBEAT_INTERVAL_MS,
  );
  const checkIntervalMs = Math.max(
    50,
    Number(options.checkIntervalMs) || DEFAULT_CHECK_INTERVAL_MS,
  );
  const warnThresholdMs = Math.max(
    100,
    Number(options.warnThresholdMs) || DEFAULT_WARN_THRESHOLD_MS,
  );
  const fatalThresholdMs =
    options.fatalThresholdMs === 0
      ? 0
      : Math.max(warnThresholdMs, Number(options.fatalThresholdMs) || DEFAULT_FATAL_THRESHOLD_MS);
  const fatalExitCode = Number.isInteger(options.fatalExitCode)
    ? options.fatalExitCode
    : WATCHDOG_FATAL_EXIT_CODE;
  const reportDir = options.reportDir ? path.resolve(String(options.reportDir)) : '';
  const exitOnFatal = Boolean(options.exitOnFatal);

  const sab = new SharedArrayBuffer(8);
  const view = new BigInt64Array(sab);
  Atomics.store(view, 0, BigInt(Date.now()));

  const stats = {
    active: true,
    warnCount: 0,
    fatalCount: 0,
    lastWarnAt: null,
    lastWarnStallMs: 0,
    lastReportPath: null,
  };

  let worker = null;
  let beatTimer = null;
  let stopped = false;

  const beat = () => {
    if (stopped) return;
    Atomics.store(view, 0, BigInt(Date.now()));
  };

  try {
    worker = new Worker(WORKER_SCRIPT, {
      eval: true,
      workerData: {
        sab,
        targetPid: process.pid,
        checkIntervalMs,
        warnThresholdMs,
        fatalThresholdMs,
        fatalExitCode,
        reportDir,
        exitOnFatal,
      },
    });
    worker.unref?.();
    worker.on('message', (msg) => {
      if (!msg || typeof msg !== 'object') return;
      if (msg.type === 'warn') {
        stats.warnCount += 1;
        stats.lastWarnAt = Date.now();
        stats.lastWarnStallMs = Number(msg.stallMs) || 0;
        stats.lastReportPath = msg.reportPath || null;
        try { options.onWarn?.({ stallMs: stats.lastWarnStallMs, reportPath: stats.lastReportPath }); } catch {}
      } else if (msg.type === 'fatal') {
        stats.fatalCount += 1;
        stats.lastReportPath = msg.reportPath || null;
        try { options.onFatal?.({ stallMs: Number(msg.stallMs) || 0, reportPath: stats.lastReportPath }); } catch {}
      }
    });
    worker.on('error', () => {
      stats.active = false;
    });
    worker.on('exit', () => {
      stats.active = false;
    });
  } catch {
    stats.active = false;
  }

  beatTimer = setInterval(beat, heartbeatIntervalMs);
  beatTimer.unref?.();

  return {
    beat,
    getStatus() {
      const lastBeatMs = Number(Atomics.load(view, 0));
      return {
        active: stats.active && !stopped,
        warnCount: stats.warnCount,
        fatalCount: stats.fatalCount,
        lastWarnAt: stats.lastWarnAt,
        lastWarnStallMs: stats.lastWarnStallMs,
        lastReportPath: stats.lastReportPath,
        currentLagMs: Math.max(0, Date.now() - lastBeatMs),
        warnThresholdMs,
        fatalThresholdMs,
      };
    },
    async stop() {
      if (stopped) return;
      stopped = true;
      stats.active = false;
      if (beatTimer) {
        clearInterval(beatTimer);
        beatTimer = null;
      }
      if (worker) {
        const w = worker;
        worker = null;
        try {
          w.postMessage('stop');
        } catch {}
        try {
          await w.terminate();
        } catch {}
      }
    },
  };
}
