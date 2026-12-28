import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { createDesktopLiveService } from '../src/sidecar/desktop-live.mjs';
import { startEventLoopWatchdog } from '../src/sidecar/event-loop-watchdog.mjs';
import { createHiveSidecarServer } from '../src/sidecar/server.mjs';

function makeTmpDir(prefix) {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function buildLargeTranscriptJsonl(rowCount = 60, padLen = 180) {
  const lines = [];
  for (let i = 0; i < rowCount; i += 1) {
    const isUser = i % 2 === 0;
    lines.push(JSON.stringify({
      source: isUser ? 'USER_EXPLICIT' : 'MODEL',
      type: isUser ? 'USER_INPUT' : 'PLANNER_RESPONSE',
      step_index: i + 1,
      status: 'DONE',
      content: `row-${i + 1}-${'x'.repeat(padLen)}`,
      timestamp: `2026-12-29T00:00:${String(i % 60).padStart(2, '0')}Z`,
    }));
  }
  return `${lines.join('\n')}\n`;
}

test('event-loop-watchdog detects stall, writes hang report JSON, and stops cleanly', async () => {
  const reportDir = makeTmpDir('hive-watchdog-');
  const warns = [];
  const fatals = [];
  const wd = startEventLoopWatchdog({
    heartbeatIntervalMs: 30,
    checkIntervalMs: 50,
    warnThresholdMs: 120,
    fatalThresholdMs: 260,
    reportDir,
    exitOnFatal: false,
    onWarn: (info) => warns.push(info),
    onFatal: (info) => fatals.push(info),
  });

  try {
    // 通过短暂同步忙等制造真实事件循环卡顿，跨过 warn(120ms) 与 fatal(260ms) 阈值
    const deadline = Date.now() + 450;
    while (Date.now() < deadline) {
      // intentional busy loop
    }

    // 留出 Worker -> 主线程 postMessage 投递时间
    await new Promise((resolve) => setTimeout(resolve, 160));

    assert.ok(warns.length >= 1, `expected warn event, got ${warns.length}`);
    assert.ok(fatals.length >= 1, `expected fatal event, got ${fatals.length}`);

    const files = fs.readdirSync(reportDir).filter((f) => f.startsWith('hang-') && f.endsWith('.json'));
    assert.ok(files.length >= 1, 'expected at least one hang report JSON file');

    const reports = files.map((f) => JSON.parse(fs.readFileSync(path.join(reportDir, f), 'utf8')));
    const levels = new Set(reports.map((r) => r.level));
    assert.ok(levels.has('warn'), `expected warn report, got levels=${[...levels].join(',')}`);
    assert.ok(levels.has('fatal'), `expected fatal report, got levels=${[...levels].join(',')}`);
    for (const report of reports) {
      assert.equal(report.pid, process.pid);
      assert.ok(Number.isFinite(report.stallMs) && report.stallMs >= 120);
      assert.equal(typeof report.timestamp, 'string');
    }

    const status = wd.getStatus();
    assert.ok(status.warnCount >= 1);
    assert.ok(status.fatalCount >= 1);
  } finally {
    await wd.stop();
    const afterStop = wd.getStatus();
    assert.equal(afterStop.active, false);
    fs.rmSync(reportDir, { recursive: true, force: true });
  }
});

test('desktop-live reads only tail of oversized transcript on disk and drops partial leading line', async () => {
  const tmpRoot = makeTmpDir('hive-tail-read-');
  const convId = 'conv-tail-read-001';
  const logsDir = path.join(tmpRoot, 'brain', convId, '.system_generated', 'logs');
  fs.mkdirSync(logsDir, { recursive: true });

  const jsonl = buildLargeTranscriptJsonl(70, 200);
  assert.ok(Buffer.byteLength(jsonl, 'utf8') > 12 * 1024, 'fixture must exceed 12 KiB');
  const logPath = path.join(logsDir, 'transcript_full.jsonl');
  fs.writeFileSync(logPath, jsonl, 'utf8');

  let captured = null;
  const svc = createDesktopLiveService({
    getAppDataDirs: () => [tmpRoot],
    transcriptTailMaxBytes: 4096,
    disableNetwork: true,
    allowNetworkWhenDisabled: false,
    sendJson: (_res, code, payload) => {
      captured = { code, payload };
    },
    readJsonBody: async () => ({}),
  });

  try {
    const handled = await svc.handleDesktopRequest(
      { method: 'GET', headers: {} },
      {},
      new URL(`http://127.0.0.1/api/mobile/desktop/sessions/${convId}/transcript?afterStep=-1&limit=10`),
    );
    assert.equal(handled, true);
    assert.equal(captured?.code, 200);
    assert.equal(captured.payload.ok, true);
    assert.ok(captured.payload.entries.length > 0 && captured.payload.entries.length <= 10);
    // 尾部读取必须保留最新条目（stepIndex === 70），且未解析进被截断的首行残片
    assert.equal(captured.payload.lastStepIndex, 70);
    assert.equal(captured.payload.entries.at(-1).stepIndex, 70);
    assert.ok(captured.payload.totalEntries < 70, `expected bounded tail entries < 70, got ${captured.payload.totalEntries}`);
  } finally {
    svc.close();
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});

test('desktop-live bounded tail slicing works cleanly with mocked fsReadFile', async () => {
  const convId = 'conv-mock-tail-002';
  const jsonl = buildLargeTranscriptJsonl(70, 200);
  const fakePath = path.join('C:', 'mock-app', 'brain', convId, '.system_generated', 'logs', 'transcript_full.jsonl');
  let captured = null;

  const svc = createDesktopLiveService({
    getAppDataDirs: () => [path.join('C:', 'mock-app')],
    transcriptTailMaxBytes: 4096,
    disableNetwork: true,
    allowNetworkWhenDisabled: false,
    fsExists: (p) => {
      const rp = path.resolve(p);
      return rp === path.resolve(fakePath) || rp === path.resolve('C:', 'mock-app', 'brain');
    },
    fsReadFile: (p) => {
      if (path.resolve(p) === path.resolve(fakePath)) return jsonl;
      throw new Error('ENOENT');
    },
    sendJson: (_res, code, payload) => {
      captured = { code, payload };
    },
    readJsonBody: async () => ({}),
  });

  try {
    const handled = await svc.handleDesktopRequest(
      { method: 'GET', headers: {} },
      {},
      new URL(`http://127.0.0.1/api/mobile/desktop/sessions/${convId}/transcript?afterStep=-1&limit=5`),
    );
    assert.equal(handled, true);
    assert.equal(captured?.code, 200);
    assert.equal(captured.payload.ok, true);
    assert.equal(captured.payload.lastStepIndex, 70);
    assert.equal(captured.payload.entries.length, 5);
    assert.ok(captured.payload.totalEntries < 70);
  } finally {
    svc.close();
  }
});

test('sidecar server cleans stale runtime-endpoint.json and exposes pid/uptimeSec on /healthz', async () => {
  const tmpDir = makeTmpDir('hive-runtime-ep-');
  const runtimeEndpointPath = path.join(tmpDir, 'runtime-endpoint.json');
  fs.writeFileSync(
    runtimeEndpointPath,
    JSON.stringify({ pid: 999999, port: 12345, origin: 'http://127.0.0.1:12345' }),
    'utf8',
  );

  const secretToken = 'test-secret-healthz-token';
  const srv = await createHiveSidecarServer({
    port: 0,
    enableCdp: false,
    swarmDir: path.join(tmpDir, 'swarm'),
    appDataDirs: [tmpDir],
    sideToken: secretToken,
    themeConfigPath: path.join(tmpDir, 'theme-config.json'),
    runtimeEndpointPath,
    autoHealNativePatch: false,
  });

  try {
    assert.equal(fs.existsSync(runtimeEndpointPath), true);
    const updated = JSON.parse(fs.readFileSync(runtimeEndpointPath, 'utf8'));
    assert.equal(updated.pid, process.pid);

    const res = await srv.inject({ url: '/healthz' });
    assert.equal(res.statusCode, 200);
    const body = res.json();
    assert.equal(body.ok, true);
    assert.equal(body.pid, process.pid);
    assert.ok(Number.isInteger(body.uptimeSec) && body.uptimeSec >= 0);
    assert.equal(res.text.includes(secretToken), false);
    assert.equal('token' in body, false);
    assert.equal('sideToken' in body, false);
  } finally {
    await srv.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
