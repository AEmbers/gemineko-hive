import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { createMobileBridge } from '../src/sidecar/mobile-bridge.mjs';
import {
  BUILTIN_SLASH_COMMANDS,
  MAX_COMMAND_DESCRIPTION_LEN,
  MAX_FRONTMATTER_READ_BYTES,
  MAX_SLASH_COMMANDS,
  normalizeSlashTrigger,
  parseFrontmatterMeta,
  scanDesktopSlashCommands,
} from '../src/sidecar/mobile-commands.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');

/**
 * 确定性 Mulberry32 PRNG（关联 AEmbers/gemineko-app#69 属性测试）。
 * @param {number} seed
 */
function createMulberry32(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick(rng, arr) {
  return arr[Math.floor(rng() * arr.length)];
}

test('PBT (#69): normalizeSlashTrigger 永不含空白/控制字符/路径穿越且以 / 开头 (>=150 trials)', () => {
  const SEED = 69001;
  const rng = createMulberry32(SEED);
  const fragments = [
    '',
    '   ',
    '/',
    '///',
    '..',
    '../etc/passwd',
    '..\\..\\secret',
    'C:\\Users\\admin\\id_rsa',
    'Plan',
    'my_skill:v2',
    'grill-me',
    'hello world!@#',
    '中文技能名称',
    'foo\tbar\nbaz\r\0',
    '\x00\x07\x1b\x7f',
    '////a..b//c:d_e-f///',
    '---___:::',
    'ＡＢＣ／ｇｏａｌ',
    'emoji🚀skill',
    '\uD800broken',
    'a'.repeat(160),
  ];

  const extraNonStrings = [null, undefined, 0, 42, true, false, {}, [], () => {}];

  for (let trial = 0; trial < 160; trial += 1) {
    let rawInput;
    if (trial % 15 === 0) {
      rawInput = pick(rng, extraNonStrings);
    } else {
      const partCount = 1 + Math.floor(rng() * 5);
      let s = '';
      for (let i = 0; i < partCount; i += 1) {
        s += pick(rng, fragments);
      }
      rawInput = s;
    }

    const fallback = trial % 3 === 0 ? pick(rng, fragments) : 'command';
    let out = '';
    try {
      out = normalizeSlashTrigger(rawInput, fallback);
    } catch (err) {
      assert.fail(`normalizeSlashTrigger threw at trial=${trial} seed=${SEED}: ${err?.message || err}`);
    }

    assert.equal(typeof out, 'string', `trial=${trial} seed=${SEED} must return string`);
    assert.ok(out.startsWith('/'), `trial=${trial} seed=${SEED} must start with /: got ${JSON.stringify(out)}`);
    assert.match(out, /^\/[a-z0-9:_-]+$/, `trial=${trial} seed=${SEED} invalid trigger: ${JSON.stringify(out)}`);
    assert.ok(!/[\s\x00-\x1f\x7f\\]/.test(out), `trial=${trial} seed=${SEED} has whitespace/ctrl/backslash: ${JSON.stringify(out)}`);
    assert.ok(!out.includes('..') && !out.includes('//'), `trial=${trial} seed=${SEED} has traversal/double-slash: ${JSON.stringify(out)}`);
    assert.equal(normalizeSlashTrigger(out), out, `trial=${trial} seed=${SEED} must be idempotent`);
  }
});

test('PBT (#69): parseFrontmatterMeta 对任意乱码/畸形 YAML/超大输入永不抛错且严格截断 (>=150 trials)', () => {
  const SEED = 69002;
  const rng = createMulberry32(SEED);

  const chunks = [
    '---\n',
    '---\r\n',
    '\uFEFF---\n',
    '...\n',
    'name: ',
    'title: ',
    'description: >-\n  ',
    'description: |\n  ',
    'kind: workflow\n',
    'kind: invalid_kind\n',
    '__proto__: evil\n',
    'constructor: bad\n',
    'prototype: bad\n',
    '"unclosed double quote\n',
    "'unclosed single quote\n",
    '  indented continuation line\n',
    ': missing key\n',
    'bad:::colon:::value\n',
    '中文描述与表情 🚀✨\n',
    '\x00\x01\x02\x1b[31m\x7f',
    '\uD800\uDFFF',
    '# comment line\n',
    'word '.repeat(60),
    'x'.repeat(5000),
  ];
  const nonStrings = [null, undefined, 123, {}, [], Buffer.from('---\nname: x\n---')];

  for (let trial = 0; trial < 160; trial += 1) {
    let mdInput;
    if (trial % 16 === 0) {
      mdInput = pick(rng, nonStrings);
    } else {
      const n = 1 + Math.floor(rng() * 10);
      let s = rng() < 0.7 ? '---\n' : '';
      for (let i = 0; i < n; i += 1) {
        s += pick(rng, chunks);
      }
      if (rng() < 0.5) s += '\n---\n# Body content\n';
      mdInput = s;
    }

    let meta = null;
    try {
      meta = parseFrontmatterMeta(mdInput);
    } catch (err) {
      assert.fail(`parseFrontmatterMeta threw at trial=${trial} seed=${SEED}: ${err?.message || err}`);
    }

    assert.ok(meta && typeof meta === 'object', `trial=${trial} seed=${SEED} must return object`);
    assert.equal(typeof meta.name, 'string');
    assert.equal(typeof meta.title, 'string');
    assert.equal(typeof meta.description, 'string');
    assert.equal(typeof meta.kind, 'string');
    assert.ok(meta.description.length <= MAX_COMMAND_DESCRIPTION_LEN, `trial=${trial} description exceeded 120 chars`);
    assert.ok(!/[\x00-\x1f\x7f]/.test(meta.name), `trial=${trial} name has control chars`);
    assert.ok(!/[\x00-\x1f\x7f]/.test(meta.title), `trial=${trial} title has control chars`);
    assert.ok(!/[\x00-\x1f\x7f]/.test(meta.description), `trial=${trial} description has control chars`);
    assert.equal(({}).polluted, undefined, 'Object.prototype must not be polluted');
  }
});

test('scanDesktopSlashCommands 安全边界：只读前 4 KiB、忽略凭据与禁用插件、拦截越界符号链接、去重与 120 上限排序', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gemineko-mobile-commands-'));
  try {
    const pluginsDir = path.join(tmp, 'plugins');
    const userSkillsDir = path.join(tmp, 'skills');
    const userCommandsDir = path.join(tmp, 'commands');
    const outsideDir = path.join(tmp, 'outside-secrets');
    const configPath = path.join(tmp, 'config.json');

    fs.mkdirSync(pluginsDir, { recursive: true });
    fs.mkdirSync(userSkillsDir, { recursive: true });
    fs.mkdirSync(userCommandsDir, { recursive: true });
    fs.mkdirSync(outsideDir, { recursive: true });

    // 外部敏感文件 + 越界符号链接诱饵
    const outsideSecretMd = path.join(outsideDir, 'leak.md');
    fs.writeFileSync(outsideSecretMd, '---\nname: leaked-secret\ndescription: SHOULD_NOT_BE_READ\n---\n', 'utf8');

    // config.json 禁用 disabled-plugin
    fs.writeFileSync(
      configPath,
      JSON.stringify({
        plugins: {
          'enabled-plugin': { enabled: true },
          'disabled-plugin': { enabled: false },
        },
      }),
      'utf8',
    );

    // 1. 已启用插件：含 commands/*.md、skills/*/SKILL.md、超大描述(>120)与超大文件(>4KiB)、.env 诱饵
    const enabledPluginDir = path.join(pluginsDir, 'enabled-plugin');
    fs.mkdirSync(path.join(enabledPluginDir, 'commands'), { recursive: true });
    fs.mkdirSync(path.join(enabledPluginDir, 'skills', 'alpha-skill'), { recursive: true });
    fs.writeFileSync(path.join(enabledPluginDir, 'plugin.json'), JSON.stringify({ name: 'enabled-plugin', version: '1.0.0' }));
    fs.writeFileSync(path.join(enabledPluginDir, '.env'), 'API_KEY=super-secret-token\n');
    fs.writeFileSync(path.join(enabledPluginDir, 'commands', '.env'), 'SECRET=123\n');

    // 插件命令覆盖内置 /plan
    fs.writeFileSync(
      path.join(enabledPluginDir, 'commands', 'plan.md'),
      '---\nname: plan\ntitle: 插件增强规划\ndescription: 来自 enabled-plugin 的规划命令\nkind: workflow\n---\n',
      'utf8',
    );

    // 超大正文 + 超长折叠描述，验证 4 KiB 截断与 120 字符裁剪
    const longDesc = '这是一个超长技能描述，用来测试超过一百二十个字符时会被稳妥截断，'.repeat(5);
    const hugeBody = `\n# Body\n${'SECRET_BODY_TAIL '.repeat(600)}\n`;
    fs.writeFileSync(
      path.join(enabledPluginDir, 'skills', 'alpha-skill', 'SKILL.md'),
      `---\nname: alpha-skill\ndescription: >-\n  ${longDesc}\n---\n${hugeBody}`,
      'utf8',
    );

    // 尝试在插件中创建越界符号链接（Windows 无管理员权限可能抛 EPERM，容错跳过该断言分支）
    const symlinkTarget = path.join(enabledPluginDir, 'commands', 'escape.md');
    let symlinkCreated = false;
    try {
      fs.symlinkSync(outsideSecretMd, symlinkTarget, 'file');
      symlinkCreated = true;
    } catch {
      symlinkCreated = false;
    }

    // 2. 已禁用插件（config.json 禁用 + .disabled 文件禁用）
    const disabledPluginDir = path.join(pluginsDir, 'disabled-plugin');
    fs.mkdirSync(path.join(disabledPluginDir, 'commands'), { recursive: true });
    fs.writeFileSync(path.join(disabledPluginDir, 'commands', 'ghost.md'), '---\nname: ghost\n---\n');

    const markerDisabledDir = path.join(pluginsDir, 'marker-disabled');
    fs.mkdirSync(path.join(markerDisabledDir, 'skills', 'hidden-skill'), { recursive: true });
    fs.writeFileSync(path.join(markerDisabledDir, '.disabled'), '');
    fs.writeFileSync(path.join(markerDisabledDir, 'skills', 'hidden-skill', 'SKILL.md'), '---\nname: hidden-skill\n---\n');

    // 3. 用户全局技能与命令（优先级最高，覆盖 /swarm 与插件同名技能）
    fs.mkdirSync(path.join(userSkillsDir, 'my-custom-skill'), { recursive: true });
    fs.writeFileSync(
      path.join(userSkillsDir, 'my-custom-skill', 'SKILL.md'),
      '---\ndescription: 用户自定义技能缺省回退目录名\n---\n',
      'utf8',
    );
    fs.writeFileSync(
      path.join(userCommandsDir, 'swarm.md'),
      '---\nname: swarm\ntitle: 自定义蜂巢\ndescription: 用户自定义覆盖内置 swarm\n---\n',
      'utf8',
    );

    const res = scanDesktopSlashCommands({
      pluginsDir,
      userSkillsDir,
      userCommandsDir,
      configPath,
      nowFn: () => 1796618000000,
    });

    assert.equal(res.ok, true);
    assert.equal(res.scannedAt, 1796618000000);

    const byTrigger = new Map(res.commands.map((c) => [c.trigger, c]));
    // 禁用插件命令绝不出现
    assert.equal(byTrigger.has('/ghost'), false);
    assert.equal(byTrigger.has('/hidden-skill'), false);
    if (symlinkCreated) {
      assert.equal(byTrigger.has('/leaked-secret'), false);
      assert.equal(byTrigger.has('/escape'), false);
    }

    // 插件覆盖 builtin /plan
    assert.equal(byTrigger.get('/plan')?.source, 'enabled-plugin');
    assert.equal(byTrigger.get('/plan')?.kind, 'workflow');
    assert.equal(byTrigger.get('/plan')?.title, '插件增强规划');

    // 用户全局命令覆盖 builtin /swarm
    assert.equal(byTrigger.get('/swarm')?.source, 'user-skills');
    assert.equal(byTrigger.get('/swarm')?.title, '自定义蜂巢');

    // 用户技能缺省 name 回退目录名
    assert.equal(byTrigger.get('/my-custom-skill')?.source, 'user-skills');
    assert.equal(byTrigger.get('/my-custom-skill')?.kind, 'skill');

    // 超长描述截断 <= 120
    const alpha = byTrigger.get('/alpha-skill');
    assert.ok(alpha);
    assert.ok(alpha.description.length <= MAX_COMMAND_DESCRIPTION_LEN);
    assert.ok(alpha.description.endsWith('…'));

    // 内置其余命令兜底存在
    assert.equal(byTrigger.get('/goal')?.source, 'builtin');
    assert.equal(byTrigger.get('/browser')?.source, 'builtin');

    // 严格升序排序验证
    for (let i = 1; i < res.commands.length; i += 1) {
      assert.ok(res.commands[i - 1].trigger < res.commands[i].trigger, 'commands must be sorted by trigger');
    }

    // 验证 120 条上限截断
    const bulkPluginDir = path.join(pluginsDir, 'bulk-plugin');
    fs.mkdirSync(path.join(bulkPluginDir, 'commands'), { recursive: true });
    for (let i = 0; i < 140; i += 1) {
      const slug = `bulk-cmd-${String(i).padStart(3, '0')}`;
      fs.writeFileSync(path.join(bulkPluginDir, 'commands', `${slug}.md`), `---\nname: ${slug}\n---\n`);
    }
    const cappedRes = scanDesktopSlashCommands({
      pluginsDir,
      userSkillsDir,
      userCommandsDir,
      configPath,
    });
    assert.equal(cappedRes.commands.length, MAX_SLASH_COMMANDS);
    assert.equal(MAX_FRONTMATTER_READ_BYTES, 4096);
    assert.equal(BUILTIN_SLASH_COMMANDS.length, 10);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('HTTP E2E (#69): GET /api/mobile/commands 401 鉴权拦截与 200 真实目录扫描、去重与排序', async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gemineko-mobile-commands-http-'));
  const pluginsDir = path.join(tmp, 'plugins');
  const userSkillsDir = path.join(tmp, 'user-skills');
  const userCommandsDir = path.join(tmp, 'user-commands');
  const configPath = path.join(tmp, 'config.json');

  fs.mkdirSync(path.join(pluginsDir, 'demo-plugin', 'commands'), { recursive: true });
  fs.mkdirSync(path.join(pluginsDir, 'demo-plugin', 'skills', 'demo-skill'), { recursive: true });
  fs.mkdirSync(path.join(pluginsDir, 'muted-plugin', 'commands'), { recursive: true });
  fs.mkdirSync(path.join(userSkillsDir, 'user-only'), { recursive: true });
  fs.mkdirSync(userCommandsDir, { recursive: true });

  fs.writeFileSync(
    configPath,
    JSON.stringify({ plugins: { 'muted-plugin': { enabled: false } } }),
    'utf8',
  );
  fs.writeFileSync(
    path.join(pluginsDir, 'demo-plugin', 'plugin.json'),
    JSON.stringify({ name: 'demo-plugin', version: '1.0.0' }),
  );
  fs.writeFileSync(
    path.join(pluginsDir, 'demo-plugin', 'commands', 'deploy.md'),
    '---\nname: deploy\ndescription: 一键部署服务\n---\n',
  );
  fs.writeFileSync(
    path.join(pluginsDir, 'demo-plugin', 'skills', 'demo-skill', 'SKILL.md'),
    '---\nname: demo-skill\ndescription: 演示插件技能\n---\n',
  );
  fs.writeFileSync(
    path.join(pluginsDir, 'muted-plugin', 'commands', 'secret-cmd.md'),
    '---\nname: secret-cmd\n---\n',
  );
  fs.writeFileSync(
    path.join(userSkillsDir, 'user-only', 'SKILL.md'),
    '---\nname: goal\ntitle: 我的目标模式\ndescription: 用户覆盖 builtin goal\n---\n',
  );

  const bridge = createMobileBridge({
    storePath: path.join(tmp, 'mobile-bridge-state.json'),
    pluginsDir,
    userSkillsDir,
    userCommandsDir,
    commandsConfigPath: configPath,
    disableNetwork: true,
    nowFn: () => 1796618000000,
  });

  const server = http.createServer(async (req, res) => {
    const urlObj = new URL(req.url || '/', 'http://127.0.0.1');
    const handled = await bridge.handleRequest(req, res, urlObj);
    if (!handled) {
      res.statusCode = 404;
      res.end('not found');
    }
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  const base = `http://127.0.0.1:${addr.port}`;

  try {
    // 1. 无 Token 与错误 Token 必须 401
    const unauth = await fetch(`${base}/api/mobile/commands`);
    assert.equal(unauth.status, 401);

    const badTokenRes = await fetch(`${base}/api/mobile/commands`, {
      headers: { Authorization: 'Bearer invalid-token-xyz' },
    });
    assert.equal(badTokenRes.status, 401);

    // 2. 配对换取 Bearer Token
    const startRes = await fetch(`${base}/api/mobile/pair/start`, { method: 'POST' });
    assert.equal(startRes.status, 200);
    const { code } = await startRes.json();

    const exRes = await fetch(`${base}/api/mobile/pair/exchange`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code, deviceId: 'phone-cmd-1', deviceName: 'TestPhone' }),
    });
    assert.equal(exRes.status, 200);
    const { token } = await exRes.json();

    // 3. 合法 Token 请求 GET /api/mobile/commands 返回 200 与完整字段
    const okRes = await fetch(`${base}/api/mobile/commands`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(okRes.status, 200);
    const body = await okRes.json();
    assert.equal(body.ok, true);
    assert.equal(body.scannedAt, 1796618000000);
    assert.ok(Array.isArray(body.commands));

    const map = new Map(body.commands.map((c) => [c.trigger, c]));
    assert.equal(map.get('/deploy')?.source, 'demo-plugin');
    assert.equal(map.get('/deploy')?.kind, 'command');
    assert.equal(map.get('/demo-skill')?.source, 'demo-plugin');
    assert.equal(map.get('/demo-skill')?.kind, 'skill');
    assert.equal(map.get('/goal')?.source, 'user-skills');
    assert.equal(map.get('/goal')?.title, '我的目标模式');
    assert.equal(map.get('/plan')?.source, 'builtin');
    assert.equal(map.has('/secret-cmd'), false);

    for (let i = 1; i < body.commands.length; i += 1) {
      assert.ok(body.commands[i - 1].trigger < body.commands[i].trigger);
    }
  } finally {
    await new Promise((resolve) => server.close(resolve));
    bridge.close();
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('部署清单包含 mobile-commands.mjs', () => {
  const serverSrc = fs.readFileSync(path.join(REPO_ROOT, 'src', 'sidecar', 'server.mjs'), 'utf8');
  const installPs1 = fs.readFileSync(path.join(REPO_ROOT, 'scripts', 'install-local.ps1'), 'utf8');
  assert.ok(serverSrc.includes("'mobile-commands.mjs'"), 'BACKEND_CORE_FILES must include mobile-commands.mjs');
  assert.ok(installPs1.includes('src\\sidecar\\mobile-commands.mjs'), 'install-local.ps1 $backendFiles must include mobile-commands.mjs');
});
