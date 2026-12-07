#!/usr/bin/env node
/**
 * Gemineko Hive · 基米窝 Sidecar 启动入口（sidecars/hive_board/main.mjs）。
 */

import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createHiveSidecarServer } from '../../src/sidecar/server.mjs';

const isMain = Boolean(process.argv[1]) && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isMain) {
  let srv = null;
  let exiting = false;
  const triggerExit = (exitCode) => {
    if (exiting) return;
    exiting = true;
    const done = () => process.exit(exitCode);
    if (srv && typeof srv.close === 'function') {
      Promise.race([
        srv.close().catch(() => {}),
        new Promise((r) => setTimeout(r, 1800)),
      ]).finally(done);
    } else {
      done();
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
  console.log(`[gemineko-hive/hive_board] listening on ${srv.origin} (pid=${process.pid})`);
  const shutdown = () => triggerExit(0);
  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
}
