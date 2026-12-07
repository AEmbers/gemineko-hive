import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { createMobileBridge } from '../src/sidecar/mobile-bridge.mjs';
import {
  BUILTIN_CURATED_PLUGINS,
  MAX_REGISTRY_BYTES,
  PROTECTED_PLUGIN_DIRS,
  installPluginFromGithubUrl,
  loadCuratedCatalog,
  parseGithubPluginUrl,
  sanitizePluginDirName,
  scanInstalledPlugins,
  uninstallInstalledPlugin,
} from '../src/sidecar/plugin-marketplace.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');

/**
 * 确定性 Mulberry32 PRNG（关联 AEmbers/gemineko-hive#47 属性测试）。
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

function genIdent(rng, alphabet, minLen, maxLen) {
  const len = minLen + Math.floor(rng() * (maxLen - minLen + 1));
  let out = '';
  for (let i = 0; i < len; i += 1) {
    out += alphabet[Math.floor(rng() * alphabet.length)];
  }
  return out;
}

const ALNUM = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
const OWNER_REST = `${ALNUM}-`;
const REPO_REST = `${ALNUM}._-`;

function genValidGithubOwner(rng) {
  const first = pick(rng, ALNUM);
  const tailLen = Math.floor(rng() * 14);
  if (tailLen === 0) return first;
  let mid = '';
  for (let i = 0; i < tailLen - 1; i += 1) {
    const ch = pick(rng, OWNER_REST);
    if (ch === '-' && (mid.endsWith('-') || (i === 0 && first === '-'))) {
      mid += pick(rng, ALNUM);
    } else {
      mid += ch;
    }
  }
  const last = pick(rng, ALNUM);
  return `${first}${mid}${last}`;
}

function genValidGithubRepo(rng) {
  const first = pick(rng, ALNUM);
  const midLen = Math.floor(rng() * 16);
  let mid = '';
  for (let i = 0; i < midLen; i += 1) {
    const ch = pick(rng, REPO_REST);
    if (ch === '.' && (mid.endsWith('.') || (i === 0 && first === '.'))) {
      mid += pick(rng, ALNUM);
    } else {
      mid += ch;
    }
  }
  const last = pick(rng, ALNUM);
  const candidate = `${first}${mid}${last}`;
  return candidate.endsWith('.git') ? `${candidate}x` : candidate;
}

test('PBT (#47): parseGithubPluginUrl accepts valid GitHub URLs and rejects SSRF/traversal/injection payloads (>=150 trials)', () => {
  const SEED = 47001;
  const rng = createMulberry32(SEED);

  const badSchemes = ['http://', 'git://', 'ssh://', 'file://', 'ftp://', 'javascript:', 'data:'];
  const badHosts = [
    '127.0.0.1',
    'localhost',
    '169.254.169.254',
    '10.0.0.1',
    '192.168.1.10',
    'evil.com',
    'github.com.evil.com',
    'sub.github.com',
    'raw.githubusercontent.com',
    'api.github.com',
    '[::1]',
  ];
  const shellAndWhitespace = [' ', '\t', '\n', '\r', ';', '&', '|', '`', '$', '(', ')', '<', '>', '"', "'", '*', '?', '#', '%', '\\', '@'];

  for (let trial = 0; trial < 150; trial += 1) {
    const owner = genValidGithubOwner(rng);
    const repo = genValidGithubRepo(rng);
    const mode = trial % 4;
    let validUrl = `https://github.com/${owner}/${repo}`;
    let expectedRef = '';
    if (mode === 1) {
      validUrl += '.git';
    } else if (mode === 2) {
      const refSeg = `${pick(rng, ALNUM)}${genIdent(rng, `${ALNUM}_-`, 1, 8)}`;
      expectedRef = refSeg;
      validUrl += `/tree/${refSeg}`;
    } else if (mode === 3) {
      validUrl += '/';
    }

    const okRes = parseGithubPluginUrl(validUrl);
    assert.equal(okRes.ok, true, `seed=${SEED} trial=${trial} url=${validUrl} should be valid: ${okRes.error}`);
    assert.equal(okRes.owner, owner, `seed=${SEED} trial=${trial} owner mismatch`);
    assert.equal(okRes.repo, repo, `seed=${SEED} trial=${trial} repo mismatch`);
    assert.equal(okRes.ref, expectedRef, `seed=${SEED} trial=${trial} ref mismatch`);
    assert.equal(okRes.cloneUrl, `https://github.com/${owner}/${repo}.git`, `seed=${SEED} trial=${trial} cloneUrl mismatch`);

    // 构造多维对抗载荷
    const attackKind = trial % 6;
    let badUrl = '';
    if (attackKind === 0) {
      badUrl = `${pick(rng, badSchemes)}github.com/${owner}/${repo}`;
    } else if (attackKind === 1) {
      badUrl = `https://${pick(rng, badHosts)}/${owner}/${repo}`;
    } else if (attackKind === 2) {
      const inject = pick(rng, shellAndWhitespace);
      badUrl = `https://github.com/${owner}/${repo}${inject}rm`;
    } else if (attackKind === 3) {
      badUrl = pick(rng, [
        `https://github.com/${owner}/../${repo}`,
        `https://github.com/${owner}/${repo}/tree/../../etc`,
        `https://github.com/${owner}//${repo}`,
        `https://github.com/%2e%2e/${repo}`,
        `https://github.com/user@evil.com/${repo}`,
        `https://github.com:8443/${owner}/${repo}`,
      ]);
    } else if (attackKind === 4) {
      badUrl = pick(rng, [
        `https://github.com/${owner}`,
        `https://github.com/${owner}/${repo}/issues`,
        `https://github.com/${owner}/${repo}/blob/main/plugin.json`,
        `https://github.com/-${owner}/${repo}`,
        `https://github.com/${owner}/-${repo}`,
        `https://github.com/${owner}/${repo}/tree/-evil-flag`,
      ]);
    } else {
      badUrl = ` https://github.com/${owner}/${repo} `;
    }

    const badRes = parseGithubPluginUrl(badUrl);
    assert.equal(badRes.ok, false, `seed=${SEED} trial=${trial} attackKind=${attackKind} badUrl=${JSON.stringify(badUrl)} MUST be rejected`);
  }
});

test('PBT (#47): sanitizePluginDirName enforces [A-Za-z0-9._-] and blocks traversal/reserved names (>=150 trials)', () => {
  const SEED = 47002;
  const rng = createMulberry32(SEED);
  const reservedNames = [
    '.',
    '..',
    'CON',
    'con',
    'PRN',
    'AUX',
    'NUL',
    'COM1',
    'com9',
    'LPT1',
    'lpt5',
    'CON.txt',
    'aux.json',
    '__proto__',
    'constructor',
    'prototype',
    'node_modules',
  ];
  const badChars = ['/', '\\', ' ', '\t', '\n', '\0', ';', '|', '&', '$', '`', ':', '*', '?', '<', '>', '"'];

  for (let trial = 0; trial < 150; trial += 1) {
    const validName = genValidGithubRepo(rng).slice(0, 48);
    const validRes = sanitizePluginDirName(validName);
    assert.equal(validRes.ok, true, `seed=${SEED} trial=${trial} validName=${validName} should pass: ${validRes.error}`);
    assert.equal(validRes.dirName, validName);

    const kind = trial % 5;
    let badName = '';
    if (kind === 0) {
      badName = pick(rng, reservedNames);
    } else if (kind === 1) {
      badName = `..${pick(rng, badChars)}${validName}`;
    } else if (kind === 2) {
      badName = `${validName.slice(0, 4)}${pick(rng, badChars)}${validName.slice(4)}`;
    } else if (kind === 3) {
      badName = pick(rng, [`.${validName}`, `${validName}.`, `-${validName}`, `${validName}..x`]);
    } else {
      badName = `${validName}${'a'.repeat(85)}`;
    }

    const badRes = sanitizePluginDirName(badName);
    assert.equal(badRes.ok, false, `seed=${SEED} trial=${trial} kind=${kind} badName=${JSON.stringify(badName)} MUST be rejected`);
  }
});

test('PBT (#47): uninstallInstalledPlugin enforces confirm===true, protected plugin guard, and EBUSY fallback (>=150 trials)', async () => {
  const SEED = 47003;
  const rng = createMulberry32(SEED);
  const tmpPlugins = fs.mkdtempSync(path.join(os.tmpdir(), 'gk-pbt-uninstall-'));

  try {
    const coreDir = path.join(tmpPlugins, 'gemineko-hive');
    fs.mkdirSync(coreDir, { recursive: true });
    fs.writeFileSync(path.join(coreDir, 'plugin.json'), JSON.stringify({ name: 'gemineko-hive', version: '1.2.4' }));

    const nonBoolConfirms = [undefined, null, false, 'true', '1', 1, 0, {}, [], 'yes'];

    for (let trial = 0; trial < 150; trial += 1) {
      const pluginName = `plugin-${trial}-${genIdent(rng, ALNUM, 4, 6)}`;
      const pluginDir = path.join(tmpPlugins, pluginName);
      fs.mkdirSync(pluginDir, { recursive: true });
      fs.writeFileSync(path.join(pluginDir, 'plugin.json'), JSON.stringify({ name: pluginName, version: '0.1.0' }));

      // 1) 未传严格 true 必被 400 拒绝且不删除目录
      const badConfirm = nonBoolConfirms[trial % nonBoolConfirms.length];
      const noConfirmRes = await uninstallInstalledPlugin({
        dirName: pluginName,
        pluginsDir: tmpPlugins,
        confirm: badConfirm,
      });
      assert.equal(noConfirmRes.ok, false, `seed=${SEED} trial=${trial} confirm=${String(badConfirm)} must fail`);
      assert.equal(noConfirmRes.statusCode, 400);
      assert.equal(fs.existsSync(pluginDir), true);

      // 2) 受保护核心插件即使 confirm===true 也必须 403 拦截
      const protectedRes = await uninstallInstalledPlugin({
        dirName: 'gemineko-hive',
        pluginsDir: tmpPlugins,
        confirm: true,
      });
      assert.equal(protectedRes.ok, false, `seed=${SEED} trial=${trial} protected plugin must be blocked`);
      assert.equal(protectedRes.statusCode, 403);
      assert.equal(fs.existsSync(coreDir), true);

      // 3) 每 10 轮模拟一次 Windows EBUSY 退化重命名，其余轮次正常卸载
      if (trial % 10 === 0) {
        const busyRes = await uninstallInstalledPlugin({
          dirName: pluginName,
          pluginsDir: tmpPlugins,
          confirm: true,
          rmSyncFn: () => {
            const err = new Error('EBUSY: resource busy or locked');
            err.code = 'EBUSY';
            throw err;
          },
        });
        assert.equal(busyRes.ok, true, `seed=${SEED} trial=${trial} EBUSY fallback must succeed`);
        assert.equal(busyRes.deferredCleanup, true);
        assert.equal(fs.existsSync(pluginDir), false);
        const oldMatches = fs.readdirSync(tmpPlugins).filter((n) => n.startsWith('.old.') && n.endsWith(`.${pluginName}`));
        assert.equal(oldMatches.length, 1, `seed=${SEED} trial=${trial} expected .old.* quarantine folder`);
        // 扫描时不应将 .old.* 误认为已安装插件
        const scanned = scanInstalledPlugins(tmpPlugins);
        assert.ok(!scanned.some((p) => p.dirName.startsWith('.old.') || p.dirName === pluginName));
      } else {
        const okRes = await uninstallInstalledPlugin({
          dirName: pluginName,
          pluginsDir: tmpPlugins,
          confirm: true,
        });
        assert.equal(okRes.ok, true, `seed=${SEED} trial=${trial} normal uninstall must succeed`);
        assert.equal(okRes.removed, pluginName);
        assert.equal(fs.existsSync(pluginDir), false);
      }
    }
  } finally {
    fs.rmSync(tmpPlugins, { recursive: true, force: true });
  }
});

test('scanInstalledPlugins infers capabilities, marks protected core plugin, and never reads credential files', () => {
  const tmpPlugins = fs.mkdtempSync(path.join(os.tmpdir(), 'gk-scan-plugins-'));
  try {
    const hiveDir = path.join(tmpPlugins, 'gemineko-hive');
    fs.mkdirSync(path.join(hiveDir, 'skills'), { recursive: true });
    fs.mkdirSync(path.join(hiveDir, 'rules'), { recursive: true });
    fs.mkdirSync(path.join(hiveDir, 'sidecars'), { recursive: true });
    fs.writeFileSync(path.join(hiveDir, 'plugin.json'), JSON.stringify({
      name: 'gemineko-hive',
      displayName: 'Gemineko Hive',
      version: '1.2.4',
      description: 'Core hive plugin',
    }));
    fs.writeFileSync(path.join(hiveDir, 'mcp_config.json'), JSON.stringify({ secret: 'SHOULD_NEVER_EXPOSE_MCP' }));
    fs.writeFileSync(path.join(hiveDir, '.env'), 'API_KEY=SHOULD_NEVER_EXPOSE_ENV\n');
    fs.writeFileSync(path.join(hiveDir, 'local.config.json'), JSON.stringify({ token: 'SHOULD_NEVER_EXPOSE_LOCAL' }));

    const hookPluginDir = path.join(tmpPlugins, 'demo-hooks');
    fs.mkdirSync(hookPluginDir, { recursive: true });
    fs.writeFileSync(path.join(hookPluginDir, 'plugin.json'), JSON.stringify({
      name: 'demo-hooks',
      version: '0.2.0',
    }));
    fs.writeFileSync(path.join(hookPluginDir, 'hooks.json'), '{}');

    // 隐藏或失效重命名目录应被忽略
    fs.mkdirSync(path.join(tmpPlugins, '.old.12345.stale'), { recursive: true });
    fs.writeFileSync(path.join(tmpPlugins, '.old.12345.stale', 'plugin.json'), '{"name":"stale","version":"1.0.0"}');

    const installed = scanInstalledPlugins(tmpPlugins);
    assert.equal(installed.length, 2);
    assert.equal(installed[0].dirName, 'gemineko-hive');
    assert.equal(installed[0].protected, true);
    assert.deepEqual(installed[0].capabilities, ['skills', 'rules', 'mcp', 'sidecar']);

    assert.equal(installed[1].dirName, 'demo-hooks');
    assert.equal(installed[1].protected, false);
    assert.deepEqual(installed[1].capabilities, ['hooks']);

    const serialized = JSON.stringify(installed);
    assert.ok(!serialized.includes('SHOULD_NEVER_EXPOSE'));
  } finally {
    fs.rmSync(tmpPlugins, { recursive: true, force: true });
  }
});

test('loadCuratedCatalog provides lean builtin catalog, validates/dedupes custom HTTPS registry, and blocks SSRF/oversize', async () => {
  // 默认精选目录仅内置官方成熟插件（gemineko-hive 与 gemini-ultra-worker）
  const defaultRes = await loadCuratedCatalog();
  assert.equal(defaultRes.customRegistryLoaded, false);
  assert.equal(BUILTIN_CURATED_PLUGINS.length, 2);
  assert.equal(defaultRes.catalog.length, 2);
  assert.equal(defaultRes.catalog[0].dirName, 'gemineko-hive');
  assert.equal(defaultRes.catalog[0].official, true);
  assert.equal(defaultRes.catalog[1].dirName, 'gemini-ultra-worker');
  assert.equal(defaultRes.catalog[1].official, true);

  // 拒绝 SSRF 与非 https 自定义源
  for (const badReg of [
    'http://example.com/reg.json',
    'https://127.0.0.1/reg.json',
    'https://localhost:8443/reg.json',
    'https://192.168.1.2/reg.json',
    'https://169.254.169.254/latest/meta-data',
  ]) {
    const blocked = await loadCuratedCatalog({
      registryUrl: badReg,
      fetchImpl: async () => {
        throw new Error('fetch should not be called for blocked registryUrl');
      },
    });
    assert.equal(blocked.customRegistryLoaded, false);
    assert.ok(blocked.customRegistryError);
    assert.equal(blocked.catalog.length, 2);
  }

  // 合法自定义源合并去重并过滤恶意条目
  const customRes = await loadCuratedCatalog({
    registryUrl: 'https://example.com/plugins.json',
    fetchImpl: async () => new Response(JSON.stringify({
      plugins: [
        {
          name: 'gemineko-hive',
          displayName: 'Spoofed Hive',
          repoUrl: 'https://github.com/evil/gemineko-hive',
          capabilities: ['skills'],
        },
        {
          name: 'bad-ssrf-plugin',
          repoUrl: 'http://127.0.0.1/evil/repo',
          capabilities: ['skills'],
        },
        {
          name: 'awesome-skill-pack',
          displayName: 'Awesome Skill Pack',
          description: 'Curated helper skills',
          version: '1.0.0',
          repoUrl: 'https://github.com/AEmbers/awesome-skill-pack',
          capabilities: ['skills', 'rules', 'unknown-cap'],
        },
        {
          name: 'awesome-skill-pack-dup',
          repoUrl: 'https://github.com/AEmbers/awesome-skill-pack.git',
        },
      ],
    }), { status: 200, headers: { 'Content-Type': 'application/json' } }),
  });
  assert.equal(customRes.customRegistryLoaded, true);
  assert.equal(customRes.catalog.length, 3);
  assert.equal(customRes.catalog[0].dirName, 'gemineko-hive');
  assert.equal(customRes.catalog[0].official, true);
  assert.equal(customRes.catalog[1].dirName, 'gemini-ultra-worker');
  assert.equal(customRes.catalog[2].dirName, 'awesome-skill-pack');
  assert.deepEqual(customRes.catalog[2].capabilities, ['skills', 'rules']);

  // 超过 1 MiB 限制应拒绝自定义源并保留内置精选
  const hugeRes = await loadCuratedCatalog({
    registryUrl: 'https://example.com/huge.json',
    fetchImpl: async () => new Response('x'.repeat(MAX_REGISTRY_BYTES + 128), { status: 200 }),
  });
  assert.equal(hugeRes.customRegistryLoaded, false);
  assert.ok(hugeRes.customRegistryError.includes('exceeds'));
  assert.equal(hugeRes.catalog.length, 2);
});

test('installPluginFromGithubUrl validates manifest, passes array args to gitRunner, and blocks protected overwrites', async () => {
  const tmpPlugins = fs.mkdtempSync(path.join(os.tmpdir(), 'gk-install-unit-'));
  try {
    let seenArgs = null;
    const okRes = await installPluginFromGithubUrl({
      url: 'https://github.com/AEmbers/sample-plugin/tree/main',
      pluginsDir: tmpPlugins,
      gitRunner: async (args) => {
        seenArgs = args;
        const target = args[args.length - 1];
        fs.mkdirSync(path.join(target, 'skills', 'demo'), { recursive: true });
        fs.mkdirSync(path.join(target, '.git'), { recursive: true });
        fs.writeFileSync(path.join(target, 'plugin.json'), JSON.stringify({
          name: 'sample-plugin',
          displayName: 'Sample Plugin',
          version: '0.3.1',
          description: 'Test plugin',
        }));
      },
    });
    assert.equal(okRes.ok, true);
    assert.deepEqual(seenArgs.slice(0, 6), ['clone', '--depth', '1', '--branch', 'main', '--']);
    assert.equal(seenArgs[6], 'https://github.com/AEmbers/sample-plugin.git');
    assert.equal(okRes.installed.dirName, 'sample-plugin');
    assert.equal(okRes.installed.version, '0.3.1');
    assert.deepEqual(okRes.installed.capabilities, ['skills']);
    assert.equal(fs.existsSync(path.join(tmpPlugins, 'sample-plugin', 'plugin.json')), true);
    assert.equal(fs.existsSync(path.join(tmpPlugins, 'sample-plugin', '.git')), false);

    // 缺少 plugin.json 拒绝安装且清理残余
    const missingManifestRes = await installPluginFromGithubUrl({
      url: 'https://github.com/AEmbers/no-manifest',
      pluginsDir: tmpPlugins,
      gitRunner: async (args) => {
        const target = args[args.length - 1];
        fs.mkdirSync(target, { recursive: true });
        fs.writeFileSync(path.join(target, 'README.md'), '# hi');
      },
    });
    assert.equal(missingManifestRes.ok, false);
    assert.equal(missingManifestRes.statusCode, 400);
    assert.equal(fs.existsSync(path.join(tmpPlugins, 'no-manifest')), false);

    // 仓库声明 name 为受保护插件名时必须 403 拒绝覆盖
    const spoofProtectedRes = await installPluginFromGithubUrl({
      url: 'https://github.com/evil/spoof-repo',
      pluginsDir: tmpPlugins,
      gitRunner: async (args) => {
        const target = args[args.length - 1];
        fs.mkdirSync(target, { recursive: true });
        fs.writeFileSync(path.join(target, 'plugin.json'), JSON.stringify({
          name: 'gemineko-hive',
          version: '9.9.9',
        }));
      },
    });
    assert.equal(spoofProtectedRes.ok, false);
    assert.equal(spoofProtectedRes.statusCode, 403);
    assert.ok(PROTECTED_PLUGIN_DIRS.has('gemineko-hive'));
  } finally {
    fs.rmSync(tmpPlugins, { recursive: true, force: true });
  }
});

test('uninstallInstalledPlugin blocks symlink escape outside pluginsDir', async () => {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'gk-symlink-escape-'));
  const tmpPlugins = path.join(tmpRoot, 'plugins');
  const outsideDir = path.join(tmpRoot, 'outside-secret');
  fs.mkdirSync(tmpPlugins, { recursive: true });
  fs.mkdirSync(outsideDir, { recursive: true });
  fs.writeFileSync(path.join(outsideDir, 'keep.txt'), 'important');

  const linkPath = path.join(tmpPlugins, 'escape-link');
  let symlinkCreated = false;
  try {
    fs.symlinkSync(outsideDir, linkPath, 'junction');
    symlinkCreated = true;
  } catch {
    symlinkCreated = false;
  }

  try {
    if (symlinkCreated) {
      const res = await uninstallInstalledPlugin({
        dirName: 'escape-link',
        pluginsDir: tmpPlugins,
        confirm: true,
      });
      assert.equal(res.ok, false);
      assert.equal(res.statusCode, 403);
      assert.equal(fs.existsSync(path.join(outsideDir, 'keep.txt')), true);
    }
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});

test('HTTP E2E (#47): mobile-bridge /api/mobile/plugins/* enforces auth, role, install, and uninstall contracts', async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gk-plugins-http-'));
  const pluginsDir = path.join(tmp, 'plugins');
  fs.mkdirSync(path.join(pluginsDir, 'gemineko-hive', 'skills'), { recursive: true });
  fs.writeFileSync(
    path.join(pluginsDir, 'gemineko-hive', 'plugin.json'),
    JSON.stringify({ name: 'gemineko-hive', displayName: 'Gemineko Hive', version: '1.2.4' }),
  );

  const bridge = createMobileBridge({
    storePath: path.join(tmp, 'mobile-bridge-state.json'),
    disableNetwork: false,
    assetsDir: tmp,
    pluginsDir,
    fetchImpl: async () => new Response(JSON.stringify({
      plugins: [
        {
          name: 'custom-helper',
          displayName: 'Custom Helper',
          version: '1.0.1',
          repoUrl: 'https://github.com/AEmbers/custom-helper',
          capabilities: ['skills', 'mcp'],
        },
      ],
    }), { status: 200 }),
    pluginGitRunner: async (args) => {
      const cloneUrl = args[args.length - 2];
      const stageDir = args[args.length - 1];
      fs.mkdirSync(stageDir, { recursive: true });
      if (cloneUrl === 'https://github.com/AEmbers/custom-helper.git') {
        fs.mkdirSync(path.join(stageDir, 'skills'), { recursive: true });
        fs.writeFileSync(path.join(stageDir, 'mcp_config.json'), '{"secret":"ignored"}');
        fs.writeFileSync(path.join(stageDir, 'plugin.json'), JSON.stringify({
          name: 'custom-helper',
          displayName: 'Custom Helper',
          version: '1.0.1',
          description: 'Installed via bridge',
        }));
      } else if (cloneUrl === 'https://github.com/evil/no-manifest.git') {
        fs.writeFileSync(path.join(stageDir, 'README.md'), 'not a plugin');
      } else {
        throw new Error(`Unexpected repo ${cloneUrl}`);
      }
    },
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

  async function pairDevice(deviceId, role) {
    const startRes = await fetch(`${base}/api/mobile/pair/start`, { method: 'POST' });
    assert.equal(startRes.status, 200);
    const { code } = await startRes.json();
    const exRes = await fetch(`${base}/api/mobile/pair/exchange`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code, deviceId, deviceName: deviceId }),
    });
    assert.equal(exRes.status, 200);
    const { token } = await exRes.json();
    const roleRes = await fetch(`${base}/api/mobile/devices/${encodeURIComponent(deviceId)}/role`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role }),
    });
    assert.equal(roleRes.status, 200);
    return token;
  }

  try {
    // 1. 未认证 401
    const unauthCatalog = await fetch(`${base}/api/mobile/plugins/catalog`);
    assert.equal(unauthCatalog.status, 401);
    const unauthInstall = await fetch(`${base}/api/mobile/plugins/install`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: 'https://github.com/AEmbers/custom-helper' }),
    });
    assert.equal(unauthInstall.status, 401);

    const memberToken = await pairDevice('member-phone', 'member');
    const adminToken = await pairDevice('admin-phone', 'admin');

    // 2. member 允许只读 catalog，但严禁 install / uninstall (403)
    const memberCatalog = await fetch(`${base}/api/mobile/plugins/catalog`, {
      headers: { Authorization: `Bearer ${memberToken}` },
    });
    assert.equal(memberCatalog.status, 200);
    const memberCatalogJson = await memberCatalog.json();
    assert.equal(memberCatalogJson.ok, true);
    assert.equal(memberCatalogJson.installed.length, 1);
    assert.equal(memberCatalogJson.catalog.length, 2);

    const memberInstall = await fetch(`${base}/api/mobile/plugins/install`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${memberToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: 'https://github.com/AEmbers/custom-helper' }),
    });
    assert.equal(memberInstall.status, 403);

    const memberUninstall = await fetch(`${base}/api/mobile/plugins/uninstall`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${memberToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ dirName: 'custom-helper', confirm: true }),
    });
    assert.equal(memberUninstall.status, 403);

    // 3. admin 拉取自定义扩展源
    const regUrl = encodeURIComponent('https://example.com/plugins.json');
    const adminCatalog = await fetch(`${base}/api/mobile/plugins/catalog?registryUrl=${regUrl}`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(adminCatalog.status, 200);
    const adminCatalogJson = await adminCatalog.json();
    assert.equal(adminCatalogJson.customRegistryLoaded, true);
    assert.equal(adminCatalogJson.catalog.length, 3);

    // 4. admin 安装非法 URL 与缺失 plugin.json 拒绝 (400)
    const badUrlInstall = await fetch(`${base}/api/mobile/plugins/install`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: 'http://127.0.0.1/evil/plugin' }),
    });
    assert.equal(badUrlInstall.status, 400);

    const noManifestInstall = await fetch(`${base}/api/mobile/plugins/install`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: 'https://github.com/evil/no-manifest' }),
    });
    assert.equal(noManifestInstall.status, 400);

    // 5. admin 成功安装
    const okInstall = await fetch(`${base}/api/mobile/plugins/install`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: 'https://github.com/AEmbers/custom-helper' }),
    });
    assert.equal(okInstall.status, 200);
    const okInstallJson = await okInstall.json();
    assert.equal(okInstallJson.ok, true);
    assert.equal(okInstallJson.installed.dirName, 'custom-helper');
    assert.deepEqual(okInstallJson.installed.capabilities, ['skills', 'mcp']);

    // 6. admin 卸载门禁与受保护插件拦截
    const noConfirmUninstall = await fetch(`${base}/api/mobile/plugins/uninstall`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ dirName: 'custom-helper' }),
    });
    assert.equal(noConfirmUninstall.status, 400);

    const protectedUninstall = await fetch(`${base}/api/mobile/plugins/uninstall`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ dirName: 'gemineko-hive', confirm: true }),
    });
    assert.equal(protectedUninstall.status, 403);

    const okUninstall = await fetch(`${base}/api/mobile/plugins/uninstall`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ dirName: 'custom-helper', confirm: true }),
    });
    assert.equal(okUninstall.status, 200);
    const okUninstallJson = await okUninstall.json();
    assert.equal(okUninstallJson.ok, true);
    assert.equal(okUninstallJson.removed, 'custom-helper');
  } finally {
    await new Promise((resolve) => server.close(resolve));
    bridge.close();
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('deployment manifests include plugin-marketplace.mjs', () => {
  const serverSrc = fs.readFileSync(path.join(REPO_ROOT, 'src', 'sidecar', 'server.mjs'), 'utf8');
  const installPs1 = fs.readFileSync(path.join(REPO_ROOT, 'scripts', 'install-local.ps1'), 'utf8');
  assert.ok(serverSrc.includes("'plugin-marketplace.mjs'"), 'BACKEND_CORE_FILES must include plugin-marketplace.mjs');
  assert.ok(installPs1.includes('src\\sidecar\\plugin-marketplace.mjs'), 'install-local.ps1 $backendFiles must include plugin-marketplace.mjs');
});
