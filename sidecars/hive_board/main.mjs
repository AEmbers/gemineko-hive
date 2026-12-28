#!/usr/bin/env node
/**
 * Gemineko Hive · 基米窝 Sidecar 启动入口（sidecars/hive_board/main.mjs）。
 */

import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createHiveSidecarServer } from '../../src/sidecar/server.mjs';
import { startEventLoopWatchdog } from '../../src/sidecar/event-loop-watchdog.mjs';

const isMain = Boolean(process.argv[1]) && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isMain) {
  let srv = null;
  let watchdog = null;
  let exiting = false;
  const triggerExit = (exitCode) => {
    if (exiting) return;
    exiting = true;
    const stopWatchdog = watchdog ? watchdog.stop().catch(() => {}) : Promise.resolve();
    const done = () => process.exit(exitCode);
    if (srv && typeof srv.close === 'function') {
      Promise.race([
        Promise.allSettled([stopWatchdog, srv.close()]),
        new Promise((r) => setTimeout(r, 1800)),
      ]).finally(done);
    } else {
      Promise.race([stopWatchdog, new Promise((r) => setTimeout(r, 300))]).finally(done);
    }
  };
  srv = await createHiveSidecarServer({
    onRestartRequested: (reason) => {
      console.log(`[gemineko-hive/hive_board] 收到热重启请求 (${reason || 'upgrade'})，以退出码 75 交由宿主 on-failure 策略拉起新版 Sidecar...`);
      triggerExit(75);
    },
    onShutdownRequested: (reason) => {
      console.log(`[gemineko-hive/hive_board] 收到优雅关闭请求 (${reason || 'lifecycle'})，正在退出...`);
      triggerExit(0);
    },
  });
  const reportDir = srv.runtimeEndpointPath
    ? path.join(path.dirname(srv.runtimeEndpointPath), 'hang-reports')
    : '';
  watchdog = startEventLoopWatchdog({
    reportDir,
    warnThresholdMs: 15_000,
    fatalThresholdMs: 90_000,
    exitOnFatal: true,
    onWarn: ({ stallMs, reportPath }) => {
      console.warn(`[gemineko-hive/watchdog] 主线程事件循环卡顿 ${stallMs}ms (report=${reportPath || 'none'})`);
    },
    onFatal: ({ stallMs, reportPath }) => {
      console.error(`[gemineko-hive/watchdog] 主线程持续卡死 ${stallMs}ms，执行自愈退出释放端口 (report=${reportPath || 'none'})`);
    },
  });
  console.log(`[gemineko-hive/hive_board] listening on ${srv.origin} (pid=${process.pid})`);
  const shutdown = () => triggerExit(0);
  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
}
