import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { PassThrough } from 'node:stream';
import test from 'node:test';
import {
  extractNewConversationIdFromOutput,
  normalizeTranscriptRow,
  parseAgentApiBatExe,
  parseTranscriptText,
  resolveAgentApiCommand,
  spawnAgentApi,
} from '../src/sidecar/desktop-live.mjs';
import { MAX_MOBILE_SSE_CLIENTS } from '../src/sidecar/mobile-bridge.mjs';
import { createHiveSidecarServer } from '../src/sidecar/server.mjs';

function makeTempSandbox() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'gemineko-desktop-live-test-'));
  const appDataDir = path.join(root, 'app-data');
  fs.mkdirSync(appDataDir, { recursive: true });
  return {
    root,
    appDataDir,
    themeConfigPath: path.join(root, 'theme-config.json'),
    themePacksDir: path.join(root, 'installed-themes'),
    widgetPacksDir: path.join(root, 'installed-widgets'),
    runtimeEndpointPath: path.join(root, 'runtime-endpoint.json'),
    mobileStorePath: path.join(root, 'mobile-bridge-state.json'),
    githubCachePath: path.join(root, 'github-cache.json'),
    spriteCacheDir: path.join(root, 'sprite-cache'),
    quotaSnapshotPath: path.join(root, 'quota-snapshot.json'),
    cleanup() {
      fs.rmSync(root, { recursive: true, force: true });
    },
  };
}

function createFakeSpawnProcess({ code = 0, stdout = '', stderr = '', emitError = null, onSpawn = null } = {}) {
  return (exe, args, opts) => {
    onSpawn?.({ exe, args, opts });
    const child = new EventEmitter();
    child.stdout = new PassThrough();
    child.stderr = new PassThrough();
    child.exitCode = null;
    child.signalCode = null;
    child.killed = false;
    child.kill = () => {
      child.killed = true;
      child.signalCode = 'SIGTERM';
      queueMicrotask(() => child.emit('close', null));
    };

    queueMicrotask(() => {
      if (emitError) {
        child.emit('error', emitError);
        return;
      }
      if (stdout) child.stdout.write(stdout);
      if (stderr) child.stderr.write(stderr);
      child.stdout.end();
      child.stderr.end();
      child.exitCode = code;
      child.emit('close', code);
    });
    return child;
  };
}

async function startIsolatedServer(sandbox, extraOptions = {}) {
  return createHiveSidecarServer({
    port: 0,
    enableCdp: false,
    disableNetwork: true,
    disableStaleCheck: true,
    autoHealNativePatch: false,
    autoWarmTelemetry: false,
    autoUpdateCheck: false,
    autoDownloadVoicePack: false,
    themeConfigPath: sandbox.themeConfigPath,
    themePacksDir: sandbox.themePacksDir,
    widgetPacksDir: sandbox.widgetPacksDir,
    runtimeEndpointPath: sandbox.runtimeEndpointPath,
    mobileStorePath: sandbox.mobileStorePath,
    githubCachePath: sandbox.githubCachePath,
    spriteCacheDir: sandbox.spriteCacheDir,
    quotaSnapshotPath: sandbox.quotaSnapshotPath,
    appDataDirs: [sandbox.appDataDir],
    ...extraOptions,
  });
}

async function pairMobileClient(srv, device = { deviceId: 'pixel-desktop-live', deviceName: 'Pixel Live' }) {
  const startRes = await srv.inject({ method: 'POST', url: '/api/mobile/pair/start' });
  assert.equal(startRes.statusCode, 200);
  const startJson = startRes.json();

  const exRes = await srv.inject({
    method: 'POST',
    url: '/api/mobile/pair/exchange',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      code: startJson.code,
      deviceId: device.deviceId,
      deviceName: device.deviceName,
    }),
  });
  assert.equal(exRes.statusCode, 200);
  const exJson = exRes.json();
  return {
    token: exJson.token,
    authHeader: { Authorization: `Bearer ${exJson.token}` },
  };
}

function openSseStream(url, headers = {}) {
  return new Promise((resolve, reject) => {
    const req = http.get(url, { headers }, (res) => {
      const events = [];
      let buffer = '';
      const waiters = [];

      const flushWaiters = () => {
        for (let i = waiters.length - 1; i >= 0; i -= 1) {
          const w = waiters[i];
          const found = events.find(w.predicate);
          if (found) {
            clearTimeout(w.timer);
            waiters.splice(i, 1);
            w.resolve(found);
          }
        }
      };

      res.setEncoding('utf8');
      res.on('data', (chunk) => {
        buffer += chunk;
        let idx;
        while ((idx = buffer.indexOf('\n\n')) !== -1) {
          const block = buffer.slice(0, idx);
          buffer = buffer.slice(idx + 2);
          let eventName = 'message';
          const dataLines = [];
          for (const line of block.split('\n')) {
            if (line.startsWith('event:')) eventName = line.slice(6).trim();
            else if (line.startsWith('data:')) dataLines.push(line.slice(5).trim());
          }
          if (dataLines.length > 0) {
            let parsed = null;
            try { parsed = JSON.parse(dataLines.join('\n')); } catch { parsed = dataLines.join('\n'); }
            events.push({ event: eventName, data: parsed });
            flushWaiters();
          }
        }
      });

      const waitForEvent = (predicate, timeoutMs = 4000) => {
        const existing = events.find(predicate);
        if (existing) return Promise.resolve(existing);
        return new Promise((resWait, rejWait) => {
          const timer = setTimeout(() => {
            rejWait(new Error(`Timed out waiting for SSE event. Received: ${JSON.stringify(events)}`));
          }, timeoutMs);
          waiters.push({ predicate, resolve: resWait, timer });
        });
      };

      resolve({
        statusCode: res.statusCode,
        headers: res.headers,
        events,
        waitForEvent,
        close() {
          req.destroy();
          res.destroy();
        },
      });
    });
    req.on('error', reject);
  });
}

test('desktop-live 纯函数：agentapi.bat 安全解析、env 优先与 shell: false 桩调用', () => {
  // 1. parseAgentApiBatExe 严格提取引号内 .exe
  assert.equal(
    parseAgentApiBatExe('@echo off\r\n"C:\\Program Files\\Antigravity\\resources\\bin\\language_server.exe" agentapi %*\r\n'),
    'C:\\Program Files\\Antigravity\\resources\\bin\\language_server.exe',
  );
  assert.equal(parseAgentApiBatExe('@echo off\r\necho no exe here\r\n'), '');
  assert.equal(parseAgentApiBatExe(''), '');

  // 2. ANTIGRAVITY_AGENTAPI_EXE 优先
  const fromEnv = resolveAgentApiCommand({
    env: { ANTIGRAVITY_AGENTAPI_EXE: 'D:\\Antigravity\\language_server.exe' },
    appDataDirs: ['C:\\Users\\Demo\\.gemini\\antigravity'],
    fsExists: () => true,
    fsReadFile: () => '"C:\\ShouldNotUse\\ls.exe" agentapi %*',
    platform: 'win32',
  });
  assert.deepEqual(fromEnv, {
    exe: 'D:\\Antigravity\\language_server.exe',
    prefixArgs: ['agentapi'],
    source: 'env',
  });

  // 3. Windows 回退解析 <appDataDir>/bin/agentapi.bat 并以 shell: false 调用 [exe, 'agentapi', ...subArgs]
  const winAppDir = 'C:\\Users\\Demo\\.gemini\\antigravity';
  const expectedBat = path.win32.join(winAppDir, 'bin', 'agentapi.bat');
  let capturedWinCall = null;
  spawnAgentApi(['send-message', '--title=Gemineko 手机端', 'conv-12345678', 'hello'], {
    env: {},
    appDataDirs: [winAppDir],
    platform: 'win32',
    fsExists: (p) => p === expectedBat,
    fsReadFile: (p) => {
      assert.equal(p, expectedBat);
      return '@echo off\r\n"C:\\Apps\\Antigravity\\language_server.exe" agentapi %*\r\n';
    },
    spawnFn: (exe, args, opts) => {
      capturedWinCall = { exe, args, opts };
      return { pid: 42 };
    },
  });
  assert.equal(capturedWinCall.exe, 'C:\\Apps\\Antigravity\\language_server.exe');
  assert.deepEqual(capturedWinCall.args, [
    'agentapi',
    'send-message',
    '--title=Gemineko 手机端',
    'conv-12345678',
    'hello',
  ]);
  assert.equal(capturedWinCall.opts.shell, false);
  assert.equal(capturedWinCall.opts.windowsHide, true);

  // 4. POSIX 回退调用 <appDataDir>/bin/agentapi（shell: false）
  const posixAppDir = '/home/demo/.gemini/antigravity';
  const expectedPosixBin = path.posix.join(posixAppDir, 'bin', 'agentapi');
  let capturedPosixCall = null;
  spawnAgentApi(['new-conversation', '--', '--dangerous-looking'], {
    env: {},
    appDataDirs: [posixAppDir],
    platform: 'linux',
    fsExists: (p) => p === expectedPosixBin,
    spawnFn: (exe, args, opts) => {
      capturedPosixCall = { exe, args, opts };
      return { pid: 43 };
    },
  });
  assert.equal(capturedPosixCall.exe, expectedPosixBin);
  assert.deepEqual(capturedPosixCall.args, ['new-conversation', '--', '--dangerous-looking']);
  assert.equal(capturedPosixCall.opts.shell, false);

  // 5. new-conversation stdout JSON 解析
  assert.equal(
    extractNewConversationIdFromOutput('info boot\n{"response":{"newConversation":{"conversationId":"conv-abcd-9999"}}}\n'),
    'conv-abcd-9999',
  );
});

test('desktop-live 纯函数：transcript.jsonl 四类消息折叠与 SYSTEM_SDK / 内部噪声过滤', () => {
  const rows = [
    // SYSTEM_SDK 必须忽略
    JSON.stringify({
      step_index: 0,
      source: 'SYSTEM_SDK',
      type: 'SYSTEM_MESSAGE',
      status: 'DONE',
      created_at: '2026-12-03T00:00:00Z',
      content: 'SessionStart hook output',
    }),
    // 内部 swarm 噪声必须忽略
    JSON.stringify({
      step_index: 1,
      source: 'SYSTEM',
      type: 'SYSTEM_MESSAGE',
      status: 'DONE',
      created_at: '2026-12-03T00:00:01Z',
      content: 'The following is a <SYSTEM_MESSAGE>\n<SYSTEM_MESSAGE>\n[Message] timestamp=2026-12-03T00:00:01Z sender=system content=[swarm] new board message #15\n</SYSTEM_MESSAGE>',
    }),
    // 内部 Task id 噪声必须忽略
    JSON.stringify({
      step_index: 2,
      source: 'SYSTEM',
      type: 'SYSTEM_MESSAGE',
      status: 'DONE',
      created_at: '2026-12-03T00:00:02Z',
      content: '<SYSTEM_MESSAGE>\n[Message] timestamp=2026-12-03T00:00:02Z sender=system content=Task id "t-1" finished\n</SYSTEM_MESSAGE>',
    }),
    // 内部 sender=system 定时唤醒或 [quota] 预警必须忽略（防伪造用户气泡）
    JSON.stringify({
      step_index: 21,
      source: 'SYSTEM',
      type: 'SYSTEM_MESSAGE',
      status: 'DONE',
      created_at: '2026-12-03T00:00:02Z',
      content: '<SYSTEM_MESSAGE>\n[Message] timestamp=2026-12-03T00:00:02Z sender=system priority=MESSAGE_PRIORITY_HIGH content=定时检查构建状态\n</SYSTEM_MESSAGE>',
    }),
    JSON.stringify({
      step_index: 22,
      source: 'SYSTEM',
      type: 'SYSTEM_MESSAGE',
      status: 'DONE',
      created_at: '2026-12-03T00:00:02Z',
      content: '<SYSTEM_MESSAGE>\n[Message] timestamp=2026-12-03T00:00:02Z sender=monitor content=[quota] low quota warning\n</SYSTEM_MESSAGE>',
    }),
    // USER_EXPLICIT + USER_INPUT（含 USER_REQUEST 与 ADDITIONAL_METADATA 剥离）
    JSON.stringify({
      step_index: 3,
      source: 'USER_EXPLICIT',
      type: 'USER_INPUT',
      status: 'DONE',
      created_at: '2026-12-03T00:00:03Z',
      content: '<ADDITIONAL_METADATA>ignored</ADDITIONAL_METADATA>\n<USER_REQUEST>\n帮我看下构建结果\n</USER_REQUEST>',
    }),
    // MODEL + PLANNER_RESPONSE（仅工具调用无 content 时折叠跳过）
    JSON.stringify({
      step_index: 4,
      source: 'MODEL',
      type: 'PLANNER_RESPONSE',
      status: 'DONE',
      created_at: '2026-12-03T00:00:04Z',
      model: 'gemini-4-neon',
      tool_calls: [{ name: 'run_command' }],
    }),
    // MODEL + GENERIC（超 600 字符截断）
    JSON.stringify({
      step_index: 5,
      source: 'MODEL',
      type: 'GENERIC',
      status: 'DONE',
      created_at: '2026-12-03T00:00:05Z',
      content: 'X'.repeat(700),
    }),
    // MODEL + PLANNER_RESPONSE（带正文）
    JSON.stringify({
      step_index: 6,
      source: 'MODEL',
      type: 'PLANNER_RESPONSE',
      status: 'DONE',
      created_at: '2026-12-03T00:00:06Z',
      model: 'gemini-4-carbon-high',
      input_tokens: 1200,
      output_tokens: 340,
      cache_read_tokens: 8000,
      content: '全部测试通过啦！',
    }),
    // agentapi send-message 投递的续聊消息
    JSON.stringify({
      step_index: 7,
      source: 'SYSTEM',
      type: 'SYSTEM_MESSAGE',
      status: 'DONE',
      created_at: '2026-12-03T00:00:07Z',
      content: 'The following is a <SYSTEM_MESSAGE>\n<SYSTEM_MESSAGE>\n[Message] timestamp=2026-12-03T00:00:07Z sender=mobile title=Gemineko 手机端 content=请继续把结果同步到手机\n</SYSTEM_MESSAGE>',
    }),
    // 损坏 JSON 行应容错跳过
    '{broken-json',
  ].join('\n');

  const parsed = parseTranscriptText(rows);
  assert.equal(parsed.lastStepIndex, 7);
  assert.equal(parsed.entries.length, 4);

  assert.deepEqual(parsed.entries[0], {
    stepIndex: 3,
    role: 'user',
    kind: 'text',
    text: '帮我看下构建结果',
    createdAt: '2026-12-03T00:00:03Z',
  });

  assert.equal(parsed.entries[1].stepIndex, 5);
  assert.equal(parsed.entries[1].role, 'assistant');
  assert.equal(parsed.entries[1].kind, 'tool');
  assert.equal(parsed.entries[1].status, 'DONE');
  assert.equal(parsed.entries[1].text.length, 600);
  assert.ok(parsed.entries[1].text.endsWith('...'));

  assert.deepEqual(parsed.entries[2], {
    stepIndex: 6,
    role: 'assistant',
    kind: 'text',
    text: '全部测试通过啦！',
    model: 'gemini-4-carbon-high',
    inputTokens: 1200,
    outputTokens: 340,
    cacheReadTokens: 8000,
    createdAt: '2026-12-03T00:00:06Z',
  });

  assert.deepEqual(parsed.entries[3], {
    stepIndex: 7,
    role: 'user',
    kind: 'text',
    text: '请继续把结果同步到手机',
    source: 'agentapi',
    createdAt: '2026-12-03T00:00:07Z',
  });

  assert.equal(normalizeTranscriptRow({ source: 'MODEL', type: 'GENERIC', content: '   ' }), null);
});

test('desktop-live HTTP 契约：401 鉴权、路径穿越 400、capabilities/sessions 降级与 CSRF 零泄露', async () => {
  const sb = makeTempSandbox();
  const secretCsrf = 'super-secret-csrf-token-9999';
  let lsReachable = false;
  let lsStatus = 500;
  let lsListPayload = { conversations: [] };

  const srv = await startIsolatedServer(sb, {
    desktopLiveOptions: {
      env: {
        ANTIGRAVITY_LS_ADDRESS: '127.0.0.1:49999',
        ANTIGRAVITY_CSRF_TOKEN: secretCsrf,
      },
      platform: 'win32',
      fetchImpl: async (url) => {
        if (!lsReachable) {
          throw new Error(`connect failed using ${secretCsrf}`);
        }
        if (url.endsWith('/ListConversations')) {
          return {
            ok: lsStatus >= 200 && lsStatus < 300,
            status: lsStatus,
            async json() { return lsListPayload; },
          };
        }
        return {
          ok: true,
          status: 200,
          async json() { return { state: {} }; },
        };
      },
      spawnFn: createFakeSpawnProcess({
        code: 1,
        stderr: `auth error token=${secretCsrf}`,
      }),
    },
  });

  try {
    const paired = await pairMobileClient(srv);

    // 1. 全部 6 个端点未授权（及 query token）一律返回 401
    const protectedEndpoints = [
      ['GET', '/api/mobile/desktop/capabilities'],
      ['GET', '/api/mobile/desktop/sessions'],
      ['GET', '/api/mobile/desktop/sessions/conv-12345678/transcript'],
      ['GET', '/api/mobile/desktop/sessions/conv-12345678/stream'],
      ['POST', '/api/mobile/desktop/sessions/conv-12345678/message'],
      ['POST', '/api/mobile/desktop/sessions/new'],
      ['GET', `/api/mobile/desktop/capabilities?token=${encodeURIComponent(paired.token)}`],
    ];
    for (const [method, url] of protectedEndpoints) {
      const noAuth = await srv.inject({ method, url });
      assert.equal(noAuth.statusCode, 401, `${method} ${url} without Bearer must return 401`);
      const badAuth = await srv.inject({
        method,
        url,
        headers: { Authorization: `Bearer ${'f'.repeat(64)}` },
      });
      assert.equal(badAuth.statusCode, 401, `${method} ${url} with invalid Bearer must return 401`);
    }

    // 2. 路径穿越与非法会话 ID 一律返回 400（含 - 或 _ 开头防参数选项注入）
    for (const badId of [
      '..%2F..%2Fetc',
      'short',
      'conv.with.dots',
      'bad$id!123',
      '%ZZ',
      'a'.repeat(81),
      '-leading-dash',
      '_leading_under',
    ]) {
      for (const action of ['transcript', 'stream', 'message']) {
        const resBad = await srv.inject({
          method: action === 'message' ? 'POST' : 'GET',
          url: `/api/mobile/desktop/sessions/${badId}/${action}`,
          headers: {
            ...paired.authHeader,
            ...(action === 'message' ? { 'Content-Type': 'application/json' } : {}),
          },
          ...(action === 'message' ? { body: JSON.stringify({ text: 'hi' }) } : {}),
        });
        assert.equal(resBad.statusCode, 400, `Invalid id ${badId} on ${action} must return 400`);
      }
    }

    // 3. capabilities 不可用（无 agentapi 且 LS 不可达且无 brain 目录），且错误原因严禁泄露 CSRF Token
    const cap1 = await srv.inject({
      method: 'GET',
      url: '/api/mobile/desktop/capabilities',
      headers: paired.authHeader,
    });
    assert.equal(cap1.statusCode, 200);
    assert.deepEqual(cap1.json(), {
      ok: true,
      available: false,
      reason: 'agentapi_unavailable',
      mode: 'acp-fallback',
      hasAgentApi: false,
      hasConversationService: false,
      activeConversationId: null,
      appDataDir: sb.appDataDir,
    });
    assert.equal(JSON.stringify(cap1.json()).includes(secretCsrf), false);

    // /api/mobile/status 追加精简 desktopLive 摘要且向后兼容
    const status1 = await srv.inject({
      method: 'GET',
      url: '/api/mobile/status',
      headers: paired.authHeader,
    });
    assert.equal(status1.statusCode, 200);
    assert.deepEqual(status1.json().desktopLive, {
      available: false,
      mode: 'acp-fallback',
      activeConversationId: null,
      reason: 'agentapi_unavailable',
    });

    // 4. 补齐 agentapi.bat 与 LS 可达，但尚无 brain/ 目录 -> 仍返回 available: false (brain_dir_missing)
    fs.mkdirSync(path.join(sb.appDataDir, 'bin'), { recursive: true });
    fs.writeFileSync(
      path.join(sb.appDataDir, 'bin', 'agentapi.bat'),
      '@echo off\r\n"C:\\Mock\\language_server.exe" agentapi %*\r\n',
      'utf8',
    );
    lsReachable = true;
    lsStatus = 200;
    const cap2 = await srv.inject({
      method: 'GET',
      url: '/api/mobile/desktop/capabilities',
      headers: paired.authHeader,
    });
    assert.equal(cap2.statusCode, 200);
    assert.equal(cap2.json().hasAgentApi, true);
    assert.equal(cap2.json().hasConversationService, true);
    assert.equal(cap2.json().available, false);
    assert.equal(cap2.json().mode, 'acp-fallback');
    assert.equal(cap2.json().reason, 'brain_dir_missing');

    // 5. LS 故障时 /sessions 返回 503 desktop_live_unavailable 且不泄露 CSRF
    lsReachable = false;
    const sess503 = await srv.inject({
      method: 'GET',
      url: '/api/mobile/desktop/sessions',
      headers: paired.authHeader,
    });
    assert.equal(sess503.statusCode, 503);
    assert.equal(sess503.json().ok, false);
    assert.equal(sess503.json().error, 'desktop_live_unavailable');
    assert.equal(JSON.stringify(sess503.json()).includes(secretCsrf), false);

    // 6. send-message 失败时返回 503 desktop_live_send_failed 且剥离 CSRF
    const msg503 = await srv.inject({
      method: 'POST',
      url: '/api/mobile/desktop/sessions/conv-12345678/message',
      headers: { 'Content-Type': 'application/json', ...paired.authHeader },
      body: JSON.stringify({ text: 'hello desktop' }),
    });
    assert.equal(msg503.statusCode, 503);
    assert.equal(msg503.json().error, 'desktop_live_send_failed');
    assert.equal(JSON.stringify(msg503.json()).includes(secretCsrf), false);
  } finally {
    await srv.close();
    sb.cleanup();
  }
});

test('desktop-live 全链路：sessions 排序、transcript 分页、agentapi.bat 续聊/新建与 SSE 增量推送清理', async () => {
  const sb = makeTempSandbox();
  const activeConvId = 'conv-active-11112222';
  const otherConvId = 'conv-other-33334444';
  const binDir = path.join(sb.appDataDir, 'bin');
  const activeLogDir = path.join(sb.appDataDir, 'brain', activeConvId, '.system_generated', 'logs');
  fs.mkdirSync(binDir, { recursive: true });
  fs.mkdirSync(activeLogDir, { recursive: true });

  fs.writeFileSync(
    path.join(binDir, 'agentapi.bat'),
    '@echo off\r\n"D:\\Tools\\Antigravity\\language_server.exe" agentapi %*\r\n',
    'utf8',
  );

  const transcriptPath = path.join(activeLogDir, 'transcript.jsonl');
  fs.writeFileSync(
    transcriptPath,
    [
      JSON.stringify({ step_index: 0, source: 'SYSTEM_SDK', type: 'SYSTEM_MESSAGE', content: 'hook' }),
      JSON.stringify({
        step_index: 1,
        source: 'USER_EXPLICIT',
        type: 'USER_INPUT',
        created_at: '2026-12-03T01:00:00Z',
        content: '<USER_REQUEST>\n第一轮问题\n</USER_REQUEST>',
      }),
      JSON.stringify({
        step_index: 2,
        source: 'MODEL',
        type: 'PLANNER_RESPONSE',
        created_at: '2026-12-03T01:00:01Z',
        model: 'gemini-4-neon',
        input_tokens: 100,
        output_tokens: 20,
        cache_read_tokens: 500,
        content: '第一轮回答',
      }),
      JSON.stringify({
        step_index: 3,
        source: 'MODEL',
        type: 'GENERIC',
        status: 'DONE',
        created_at: '2026-12-03T01:00:02Z',
        content: 'Command exited with code 0; leak=csrf-live-test',
      }),
    ].join('\n') + '\n',
    'utf8',
  );

  let currentRunState = 'RUN_STATE_IDLE';
  const spawnedCalls = [];

  // 真实本地 Mock ConversationService HTTP 服务
  const lsServer = http.createServer((req, res) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      assert.equal(req.headers['connect-protocol-version'], '1');
      assert.equal(req.headers['x-antigravity-csrf-token'], 'csrf-live-test');
      const body = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');

      if (req.url === '/product.v1.ConversationService/ListConversations') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            conversations: [
              {
                id: otherConvId,
                annotations: { title: '较早任务' },
                state: { summary: 'fallback summary', updateTime: '2026-12-03T00:50:00Z' },
                metadata: { projectId: 'proj-other' },
              },
              {
                id: activeConvId,
                annotations: {},
                state: { summary: '桌面当前主窗口对话', runState: 'RUN_STATE_RUNNING', updateTime: '2026-12-03T01:00:02Z' },
                metadata: { projectId: 'proj-main' },
              },
              {
                id: 'conv-untitled-5555',
                annotations: {},
                state: {},
                metadata: {},
              },
            ],
          }),
        );
        return;
      }

      if (req.url === '/product.v1.ConversationService/GetConversation') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            id: body.conversationId,
            state: currentRunState ? { runState: currentRunState } : {},
          }),
        );
        return;
      }

      res.writeHead(404);
      res.end('{}');
    });
  });

  await new Promise((resolve) => lsServer.listen(0, '127.0.0.1', resolve));
  const lsPort = lsServer.address().port;

  const srv = await startIsolatedServer(sb, {
    activeConversationId: activeConvId,
    desktopLiveOptions: {
      env: {
        ANTIGRAVITY_LS_ADDRESS: `127.0.0.1:${lsPort}`,
        ANTIGRAVITY_CSRF_TOKEN: 'csrf-live-test',
      },
      platform: 'win32',
      pollIntervalMs: 120,
      allowNetworkWhenDisabled: true,
      spawnFn: (exe, args, opts) => {
        spawnedCalls.push({ exe, args, opts });
        const isNew = args.includes('new-conversation');
        const stdout = isNew
          ? JSON.stringify({ response: { newConversation: { conversationId: 'conv-created-88889999' } } })
          : '';
        return createFakeSpawnProcess({ code: 0, stdout })(exe, args, opts);
      },
    },
  });

  const openStreams = [];
  try {
    const paired = await pairMobileClient(srv);

    // 1. capabilities & /api/mobile/status 均返回可用 desktop-live
    const capRes = await srv.inject({
      method: 'GET',
      url: '/api/mobile/desktop/capabilities',
      headers: paired.authHeader,
    });
    assert.equal(capRes.statusCode, 200);
    assert.deepEqual(capRes.json(), {
      ok: true,
      available: true,
      reason: null,
      mode: 'desktop-live',
      hasAgentApi: true,
      hasConversationService: true,
      activeConversationId: activeConvId,
      appDataDir: sb.appDataDir,
    });

    const stRes = await srv.inject({
      method: 'GET',
      url: '/api/mobile/status',
      headers: paired.authHeader,
    });
    assert.equal(stRes.statusCode, 200);
    assert.deepEqual(stRes.json().desktopLive, {
      available: true,
      mode: 'desktop-live',
      activeConversationId: activeConvId,
      reason: null,
    });

    // 2. sessions 列表把 isActiveDesktop 置顶并填充默认 runState / title
    const sessRes = await srv.inject({
      method: 'GET',
      url: '/api/mobile/desktop/sessions?limit=50',
      headers: paired.authHeader,
    });
    assert.equal(sessRes.statusCode, 200);
    const sessJson = sessRes.json();
    assert.equal(sessJson.activeConversationId, activeConvId);
    assert.equal(sessJson.sessions.length, 3);
    assert.equal(sessJson.sessions[0].id, activeConvId);
    assert.equal(sessJson.sessions[0].isActiveDesktop, true);
    assert.equal(sessJson.sessions[0].title, '桌面当前主窗口对话');
    assert.equal(sessJson.sessions[0].runState, 'RUN_STATE_RUNNING');
    assert.equal(sessJson.sessions[0].projectId, 'proj-main');
    assert.equal(sessJson.sessions[1].runState, 'RUN_STATE_IDLE');
    assert.equal(sessJson.sessions[2].title, '未命名会话');
    assert.equal(sessJson.sessions[2].runState, 'RUN_STATE_IDLE');

    // 3. transcript：初始 afterStep=-1&limit=2 截取最后 2 条，缺失文件返回空数组 + -1
    currentRunState = '';
    const trMissing = await srv.inject({
      method: 'GET',
      url: `/api/mobile/desktop/sessions/${otherConvId}/transcript`,
      headers: paired.authHeader,
    });
    assert.equal(trMissing.statusCode, 200);
    assert.deepEqual(trMissing.json(), {
      ok: true,
      conversationId: otherConvId,
      entries: [],
      lastStepIndex: -1,
      totalEntries: 0,
      runState: 'RUN_STATE_IDLE',
    });

    const trSlice = await srv.inject({
      method: 'GET',
      url: `/api/mobile/desktop/sessions/${activeConvId}/transcript?afterStep=-1&limit=2`,
      headers: paired.authHeader,
    });
    assert.equal(trSlice.statusCode, 200);
    assert.equal(trSlice.json().totalEntries, 3);
    assert.equal(trSlice.json().lastStepIndex, 3);
    assert.equal(trSlice.json().runState, 'RUN_STATE_IDLE');
    assert.deepEqual(
      trSlice.json().entries.map((e) => e.stepIndex),
      [2, 3],
    );

    const trDelta = await srv.inject({
      method: 'GET',
      url: `/api/mobile/desktop/sessions/${activeConvId}/transcript?afterStep=2`,
      headers: paired.authHeader,
    });
    assert.equal(trDelta.statusCode, 200);
    assert.deepEqual(
      trDelta.json().entries.map((e) => e.stepIndex),
      [3],
    );
    assert.equal(trDelta.json().entries[0].text, 'Command exited with code 0; leak=[REDACTED]');

    // 4. POST message 校验（含 68 KiB 请求体上限 413）与 agentapi -- 防选项注入调用
    const emptyMsg = await srv.inject({
      method: 'POST',
      url: `/api/mobile/desktop/sessions/${activeConvId}/message`,
      headers: { 'Content-Type': 'application/json', ...paired.authHeader },
      body: JSON.stringify({ text: '   ' }),
    });
    assert.equal(emptyMsg.statusCode, 400);

    const hugeMsg = await srv.inject({
      method: 'POST',
      url: `/api/mobile/desktop/sessions/${activeConvId}/message`,
      headers: { 'Content-Type': 'application/json', ...paired.authHeader },
      body: JSON.stringify({ text: 'A'.repeat(66000) }), // > 65536 bytes, <= 68 KiB
    });
    assert.equal(hugeMsg.statusCode, 400);

    const oversizedBodyMsg = await srv.inject({
      method: 'POST',
      url: `/api/mobile/desktop/sessions/${activeConvId}/message`,
      headers: { 'Content-Type': 'application/json', ...paired.authHeader },
      body: JSON.stringify({ text: 'B'.repeat(70 * 1024) }), // > 68 KiB -> 413
    });
    assert.equal(oversizedBodyMsg.statusCode, 413);

    const sendOk = await srv.inject({
      method: 'POST',
      url: `/api/mobile/desktop/sessions/${activeConvId}/message`,
      headers: { 'Content-Type': 'application/json', ...paired.authHeader },
      body: JSON.stringify({ text: '--flag-like-reply' }),
    });
    assert.equal(sendOk.statusCode, 200);
    assert.deepEqual(sendOk.json(), {
      ok: true,
      conversationId: activeConvId,
      delivered: true,
    });
    assert.equal(spawnedCalls[0].exe, 'D:\\Tools\\Antigravity\\language_server.exe');
    assert.deepEqual(spawnedCalls[0].args, [
      'agentapi',
      'send-message',
      '--title=Gemineko 手机端',
      '--',
      activeConvId,
      '--flag-like-reply',
    ]);
    assert.equal(spawnedCalls[0].opts.shell, false);

    // 5. POST new-conversation：模型白名单校验、超限体 413、控制字符剥离与 -- 防参数注入
    const oversizedNew = await srv.inject({
      method: 'POST',
      url: '/api/mobile/desktop/sessions/new',
      headers: { 'Content-Type': 'application/json', ...paired.authHeader },
      body: JSON.stringify({ text: 'C'.repeat(70 * 1024) }),
    });
    assert.equal(oversizedNew.statusCode, 413);

    const badModel = await srv.inject({
      method: 'POST',
      url: '/api/mobile/desktop/sessions/new',
      headers: { 'Content-Type': 'application/json', ...paired.authHeader },
      body: JSON.stringify({ text: 'hi', model: 'bad model;rm' }),
    });
    assert.equal(badModel.statusCode, 400);

    const newOk = await srv.inject({
      method: 'POST',
      url: '/api/mobile/desktop/sessions/new',
      headers: { 'Content-Type': 'application/json', ...paired.authHeader },
      body: JSON.stringify({
        text: '--flag-like-prompt',
        title: '手机\n新建\t对话',
        model: 'gemini-4-neon',
      }),
    });
    assert.equal(newOk.statusCode, 200);
    assert.deepEqual(newOk.json(), {
      ok: true,
      conversationId: 'conv-created-88889999',
      prompt: '--flag-like-prompt',
    });
    assert.deepEqual(spawnedCalls[1].args, [
      'agentapi',
      'new-conversation',
      '--title=手机 新建 对话',
      '--model=gemini-4-neon',
      '--',
      '--flag-like-prompt',
    ]);
    assert.equal(spawnedCalls[1].opts.shell, false);

    // 6. SSE 实时增量推送（含 ready.lastStepIndex、首次 RUNNING 主动 run_state 与 CSRF 脱敏）+ 断连句柄清理
    currentRunState = 'RUN_STATE_RUNNING';
    const sse = await openSseStream(
      `${srv.origin}/api/mobile/desktop/sessions/${activeConvId}/stream?afterStep=3`,
      paired.authHeader,
    );
    openStreams.push(sse);
    const readyEvt = await sse.waitForEvent((e) => e.event === 'ready');
    assert.equal(readyEvt.data.conversationId, activeConvId);
    assert.equal(readyEvt.data.lastStepIndex, 3);
    assert.equal(srv.mobileBridge.desktopLive.getActiveStreamCount(), 1);
    assert.equal(srv.mobileBridge.getSseClientCount(), 1);

    // 首次 checkForUpdates 时即便尚无新日志行，若当前为 RUN_STATE_RUNNING 应主动推一次 run_state
    const initRunEvt = await sse.waitForEvent((e) => e.event === 'run_state' && e.data?.runState === 'RUN_STATE_RUNNING');
    assert.equal(initRunEvt.data.conversationId, activeConvId);

    // 追加两条新日志（包含 agentapi 续聊 + 模型回复含 CSRF 泄露测试）
    fs.appendFileSync(
      transcriptPath,
      [
        JSON.stringify({
          step_index: 4,
          source: 'SYSTEM',
          type: 'SYSTEM_MESSAGE',
          created_at: '2026-12-03T01:01:00Z',
          content: '<SYSTEM_MESSAGE>\n[Message] sender=mobile content=增量中文消息\n</SYSTEM_MESSAGE>',
        }),
        JSON.stringify({
          step_index: 5,
          source: 'MODEL',
          type: 'PLANNER_RESPONSE',
          created_at: '2026-12-03T01:01:01Z',
          model: 'gemini-4-neon',
          content: '收到增量消息！token=csrf-live-test',
        }),
      ].join('\n') + '\n',
      'utf8',
    );

    const deltaEvt = await sse.waitForEvent((e) => e.event === 'transcript_delta');
    assert.equal(deltaEvt.data.conversationId, activeConvId);
    assert.equal(deltaEvt.data.lastStepIndex, 5);
    assert.equal(deltaEvt.data.runState, 'RUN_STATE_RUNNING');
    assert.deepEqual(
      deltaEvt.data.entries.map((e) => [e.stepIndex, e.text]),
      [
        [4, '增量中文消息'],
        [5, '收到增量消息！token=[REDACTED]'],
      ],
    );

    // 切换 runState -> 触发 run_state 事件
    currentRunState = 'RUN_STATE_IDLE';
    const rsEvt = await sse.waitForEvent((e) => e.event === 'run_state' && e.data?.runState === 'RUN_STATE_IDLE');
    assert.equal(rsEvt.data.conversationId, activeConvId);

    // 断连后立即清理 watcher 与 timer
    sse.close();
    await new Promise((r) => setTimeout(r, 100));
    assert.equal(srv.mobileBridge.desktopLive.getActiveStreamCount(), 0);
    assert.equal(srv.mobileBridge.getSseClientCount(), 0);

    // 7. 并发连接数上限淘汰保护（复用 MAX_MOBILE_SSE_CLIENTS）
    for (let i = 0; i < MAX_MOBILE_SSE_CLIENTS + 1; i += 1) {
      const s = await openSseStream(
        `${srv.origin}/api/mobile/desktop/sessions/${activeConvId}/stream?afterStep=5`,
        paired.authHeader,
      );
      openStreams.push(s);
      await s.waitForEvent((e) => e.event === 'ready');
    }
    assert.equal(srv.mobileBridge.getSseClientCount(), MAX_MOBILE_SSE_CLIENTS);
    assert.equal(srv.mobileBridge.desktopLive.getActiveStreamCount(), MAX_MOBILE_SSE_CLIENTS);
  } finally {
    for (const s of openStreams) s.close();
    await srv.close();
    await new Promise((resolve) => lsServer.close(resolve));
    sb.cleanup();
  }
});
