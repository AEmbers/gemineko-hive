#!/usr/bin/env node
/**
 * AGY Dock managed entrypoint for Gemineko Hive (aembers.gemineko-hive).
 *
 * Lifecycle contract:
 *  - `--daemon [--cdp-port <port>]` : Start singleton background HTTP + CDP bridge.
 *  - `--stop`                       : Gracefully unmount injected host DOM, close server, and exit.
 */

import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHiveSidecarServer } from './src/sidecar/server.mjs';
import { createThemeConfigStore } from './src/theme/host-theme-config.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PID_FILE = path.join(__dirname, 'agy-dock.pid.json');
const SETTINGS_FILE = path.join(__dirname, 'settings.json');
const SYNC_STATE_FILE = path.join(__dirname, 'agy-dock.sync.json');
const PREFERRED_PORT = 19879;

function parseArgs(argv) {
  const flags = { daemon: false, stop: false, cdpPort: 0 };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = String(argv[i] || '');
    if (arg === '--daemon') flags.daemon = true;
    else if (arg === '--stop') flags.stop = true;
    else if (arg === '--cdp-port' && argv[i + 1]) {
      flags.cdpPort = Number(argv[i + 1]) || 0;
      i += 1;
    } else if (arg.startsWith('--cdp-port=')) {
      flags.cdpPort = Number(arg.slice('--cdp-port='.length)) || 0;
    }
  }
  return flags;
}

function readJsonSafe(filePath) {
  try {
    if (!fs.existsSync(filePath)) return null;
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return null;
  }
}

function writeJsonAtomic(filePath, data) {
  const tmp = `${filePath}.tmp.${process.pid}`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2) + '\n', 'utf8');
  fs.renameSync(tmp, filePath);
}

function removeFileQuiet(filePath) {
  try {
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  } catch {}
}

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

async function checkHealth(origin) {
  if (!origin) return false;
  try {
    const res = await fetch(`${origin}/healthz`, { signal: AbortSignal.timeout(1200) });
    if (!res.ok) return false;
    const data = await res.json();
    return Boolean(data && data.ok && data.plugin === 'gemineko-hive');
  } catch {
    return false;
  }
}

function resolveDefaultCdpPort(cliPort) {
  if (Number.isInteger(cliPort) && cliPort > 0 && cliPort < 65536) return cliPort;
  const envPort = Number(process.env.AGY_CDP_PORT || 0);
  if (Number.isInteger(envPort) && envPort > 0 && envPort < 65536) return envPort;

  const candidates = [
    process.env.APPDATA ? path.join(process.env.APPDATA, 'Antigravity', 'DevToolsActivePort') : '',
    process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, 'Antigravity', 'DevToolsActivePort') : '',
  ].filter(Boolean);
  for (const file of candidates) {
    try {
      if (!fs.existsSync(file)) continue;
      const firstLine = fs.readFileSync(file, 'utf8').trim().split(/\r?\n/)[0];
      const port = Number(firstLine);
      if (Number.isInteger(port) && port > 0 && port < 65536) return port;
    } catch {}
  }
  return 19222;
}

function syncSettingsJsonToThemeStore() {
  const raw = readJsonSafe(SETTINGS_FILE);
  if (!raw || typeof raw !== 'object') return;

  const updatedAt = Number(raw._updatedAt || 0);
  const syncState = readJsonSafe(SYNC_STATE_FILE);
  const lastSyncedAt = Number(syncState?.lastSyncedAt || 0);
  if (updatedAt > 0 && updatedAt <= lastSyncedAt) return;

  const patch = {};
  if (typeof raw.preset === 'string' && raw.preset.trim()) patch.preset = raw.preset.trim();
  if (typeof raw.themeIntensity === 'string' && raw.themeIntensity.trim()) {
    patch.themeIntensity = raw.themeIntensity.trim();
  }
  if (typeof raw.askStageEnabled === 'boolean') patch.askStageEnabled = raw.askStageEnabled;
  if (typeof raw.i18nMode === 'string' && raw.i18nMode.trim()) {
    patch.i18n = { mode: raw.i18nMode.trim() };
  }
  if (typeof raw.voiceEnabled === 'boolean') {
    patch.voice = { enabled: raw.voiceEnabled };
  }
  if (typeof raw.memesEnabled === 'boolean') {
    patch.memes = { enabled: raw.memesEnabled };
  }
  if (typeof raw.startupEnabled === 'boolean') {
    patch.startup = { enabled: raw.startupEnabled };
  }

  if (Object.keys(patch).length > 0) {
    const store = createThemeConfigStore();
    store.update(patch);
    writeJsonAtomic(SYNC_STATE_FILE, { lastSyncedAt: updatedAt || Date.now() });
  }
}

async function handleStop() {
  const state = readJsonSafe(PID_FILE);
  if (!state) {
    process.exitCode = 0;
    return;
  }

  if (state.origin && state.token && isPidAlive(state.pid)) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);
    try {
      const res = await fetch(`${state.origin}/__agy_dock_stop`, {
        method: 'POST',
        headers: {
          'x-sidecar-token': state.token,
          'Content-Type': 'application/json',
        },
        body: '{}',
        signal: controller.signal,
      });
      await res.body?.cancel().catch(() => {});
      if (res.ok) {
        for (let i = 0; i < 20; i += 1) {
          if (!isPidAlive(state.pid)) break;
          await new Promise((r) => setTimeout(r, 150));
        }
      }
    } catch {} finally {
      clearTimeout(timer);
    }
  }

  if (!isPidAlive(state.pid)) {
    removeFileQuiet(PID_FILE);
  }
  process.exitCode = 0;
}

async function handleDaemon(cdpPortFlag) {
  const existing = readJsonSafe(PID_FILE);
  if (existing && isPidAlive(existing.pid) && (await checkHealth(existing.origin))) {
    console.log(`[gemineko-hive] already running (pid=${existing.pid}, origin=${existing.origin})`);
    process.exit(0);
  }
  removeFileQuiet(PID_FILE);

  syncSettingsJsonToThemeStore();

  const cdpPort = resolveDefaultCdpPort(cdpPortFlag);
  const sideToken = randomBytes(24).toString('hex');
  let srv = null;
  let shuttingDown = false;

  const gracefulShutdown = async () => {
    if (shuttingDown) return;
    shuttingDown = true;
    try {
      if (srv?.cdpInjector) {
        await srv.cdpInjector.setEnabled(false).catch(() => {});
      }
      if (srv) {
        await srv.close().catch(() => {});
      }
    } finally {
      const cur = readJsonSafe(PID_FILE);
      if (cur && Number(cur.pid) === process.pid) {
        removeFileQuiet(PID_FILE);
      }
      process.exit(0);
    }
  };

  const serverOpts = {
    port: PREFERRED_PORT,
    enableCdp: true,
    cdpPort,
    sideToken,
    managedByAgyDock: true,
    autoHealNativePatch: false,
    onStopRequested: gracefulShutdown,
  };

  try {
    srv = await createHiveSidecarServer(serverOpts);
  } catch (err) {
    if (err && err.code === 'EADDRINUSE') {
      srv = await createHiveSidecarServer({ ...serverOpts, port: 0 });
    } else {
      throw err;
    }
  }

  writeJsonAtomic(PID_FILE, {
    pid: process.pid,
    port: srv.port,
    origin: srv.origin,
    token: sideToken,
    cdpPort,
    startedAt: new Date().toISOString(),
  });

  console.log(
    `[gemineko-hive] AGY Dock daemon started (pid=${process.pid}, origin=${srv.origin}, cdpPort=${cdpPort})`,
  );

  process.once('SIGINT', () => void gracefulShutdown());
  process.once('SIGTERM', () => void gracefulShutdown());
}

const flags = parseArgs(process.argv.slice(2));
if (flags.stop) {
  await handleStop();
} else {
  await handleDaemon(flags.cdpPort);
}
