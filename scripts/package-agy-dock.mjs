#!/usr/bin/env node
/**
 * Build a clean, standalone-lifecycle-free AGY Dock plugin archive:
 *   dist-agy-dock/aembers.gemineko-hive-v<version>.zip
 *
 * Strictly follows AGY Dock PLUGIN_INTEGRATION.md:
 *  - Root `agy-plugin.json` (`schemaVersion: 1`, `id: "aembers.gemineko-hive"`, `type: "node-cdp"`).
 *  - Pure script + static assets only (excludes host-asar/startup-asar patchers, CLI/PS1 installers,
 *    triviews, showcase docs, tests, and native Antigravity sidecar metadata).
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';
import { buildGeminekoBundle } from './build-bundle.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');
const PLUGIN_ID = 'aembers.gemineko-hive';

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let c = i;
    for (let k = 0; k < 8; k += 1) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    c = CRC32_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function buildZipBuffer(entries) {
  const localChunks = [];
  const centralChunks = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name.replace(/\\/g, '/'), 'utf8');
    const rawBuf = Buffer.isBuffer(entry.data) ? entry.data : Buffer.from(entry.data, 'utf8');
    const compBuf = zlib.deflateRawSync(rawBuf, { level: 6 });
    const useDeflate = compBuf.length < rawBuf.length;
    const payload = useDeflate ? compBuf : rawBuf;
    const method = useDeflate ? 8 : 0;
    const crc = crc32(rawBuf);

    const lh = Buffer.alloc(30);
    lh.writeUInt32LE(0x04034b50, 0);
    lh.writeUInt16LE(20, 4);
    lh.writeUInt16LE(0x0800, 6); // UTF-8 filename flag
    lh.writeUInt16LE(method, 8);
    lh.writeUInt16LE(0, 10);
    lh.writeUInt16LE(0, 12);
    lh.writeUInt32LE(crc, 14);
    lh.writeUInt32LE(payload.length, 18);
    lh.writeUInt32LE(rawBuf.length, 22);
    lh.writeUInt16LE(nameBuf.length, 26);
    lh.writeUInt16LE(0, 28);

    localChunks.push(lh, nameBuf, payload);

    const cd = Buffer.alloc(46);
    cd.writeUInt32LE(0x02014b50, 0);
    cd.writeUInt16LE(20, 4);
    cd.writeUInt16LE(20, 6);
    cd.writeUInt16LE(0x0800, 8);
    cd.writeUInt16LE(method, 10);
    cd.writeUInt16LE(0, 12);
    cd.writeUInt16LE(0, 14);
    cd.writeUInt32LE(crc, 16);
    cd.writeUInt32LE(payload.length, 20);
    cd.writeUInt32LE(rawBuf.length, 24);
    cd.writeUInt16LE(nameBuf.length, 28);
    cd.writeUInt16LE(0, 30);
    cd.writeUInt16LE(0, 32);
    cd.writeUInt16LE(0, 34);
    cd.writeUInt16LE(0, 36);
    cd.writeUInt32LE(0, 38);
    cd.writeUInt32LE(offset, 42);

    centralChunks.push(cd, nameBuf);
    offset += lh.length + nameBuf.length + payload.length;
  }

  const centralDir = Buffer.concat(centralChunks);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralDir.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localChunks, centralDir, eocd]);
}

function collectFilesRecursively(absDir, relPrefix, outList, filterFn) {
  if (!fs.existsSync(absDir)) return;
  const items = fs.readdirSync(absDir, { withFileTypes: true });
  items.sort((a, b) => a.name.localeCompare(b.name));
  for (const item of items) {
    const absPath = path.join(absDir, item.name);
    const relPath = relPrefix ? `${relPrefix}/${item.name}` : item.name;
    if (item.isDirectory()) {
      collectFilesRecursively(absPath, relPath, outList, filterFn);
    } else if (item.isFile()) {
      if (!filterFn || filterFn(relPath)) {
        outList.push({ name: relPath, data: fs.readFileSync(absPath) });
      }
    }
  }
}

export function buildAgyDockPackage(options = {}) {
  const repoRoot = options.repoRoot ? path.resolve(options.repoRoot) : REPO_ROOT;
  const outDir = options.outDir ? path.resolve(options.outDir) : path.join(repoRoot, 'dist-agy-dock');

  buildGeminekoBundle();

  const pkg = JSON.parse(fs.readFileSync(path.join(repoRoot, 'package.json'), 'utf8'));
  const version = String(pkg.version || '0.9.2').trim().replace(/^v/i, '');

  const manifest = {
    schemaVersion: 1,
    id: PLUGIN_ID,
    name: 'Gemineko Hive · 基米窝',
    version,
    author: 'AEmbers',
    description:
      'Antigravity Swarm & Chat optical theme engine with 5-role anime sprites, voice packs, achievements, easter eggs, and community theme store.',
    homepage: 'https://github.com/AEmbers/gemineko-hive',
    type: 'node-cdp',
    command: 'node',
    launchArgs: [`plugins\\${PLUGIN_ID}\\agy-dock-entry.mjs`, '--daemon', '--cdp-port', '{CDP_PORT}'],
    attachArgs: [`plugins\\${PLUGIN_ID}\\agy-dock-entry.mjs`, '--daemon', '--cdp-port', '{CDP_PORT}'],
    stopArgs: [`plugins\\${PLUGIN_ID}\\agy-dock-entry.mjs`, '--stop'],
    healthUrl: 'http://127.0.0.1:19879/healthz',
    processMatch: `${PLUGIN_ID}\\agy-dock-entry.mjs`,
    enabled: true,
    autoAttach: true,
    hasSettings: true,
    settingsEntry: 'settings.html',
  };

  const entries = [
    { name: 'agy-plugin.json', data: Buffer.from(JSON.stringify(manifest, null, 2) + '\n', 'utf8') },
  ];

  const rootFiles = ['agy-dock-entry.mjs', 'settings.html', 'package.json', 'LICENSE'];
  for (const rel of rootFiles) {
    const abs = path.join(repoRoot, rel);
    if (fs.existsSync(abs)) {
      entries.push({ name: rel, data: fs.readFileSync(abs) });
    }
  }

  const excludedSrcFiles = new Set([
    'src/host-asar-patcher.mjs',
    'src/startup-asar-patcher.mjs',
  ]);

  collectFilesRecursively(path.join(repoRoot, 'dist'), 'dist', entries);
  collectFilesRecursively(path.join(repoRoot, 'themes'), 'themes', entries);
  collectFilesRecursively(path.join(repoRoot, 'src'), 'src', entries, (rel) => !excludedSrcFiles.has(rel));
  collectFilesRecursively(
    path.join(repoRoot, 'assets'),
    'assets',
    entries,
    (rel) => !rel.startsWith('assets/triviews/'),
  );

  const zipBuf = buildZipBuffer(entries);
  fs.mkdirSync(outDir, { recursive: true });
  const zipPath = path.join(outDir, `${PLUGIN_ID}-v${version}.zip`);
  fs.writeFileSync(zipPath, zipBuf);

  return { zipPath, version, bytes: zipBuf.length, entryCount: entries.length, manifest };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const res = buildAgyDockPackage();
  console.log(
    `[package-agy-dock] Built ${res.zipPath} (${(res.bytes / (1024 * 1024)).toFixed(2)} MB, ${res.entryCount} files)`,
  );
}
