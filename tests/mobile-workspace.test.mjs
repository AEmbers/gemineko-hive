import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  createMobileBridge,
  isSensitiveReadablePath,
  listMobileFsDirectories,
} from '../src/sidecar/mobile-bridge.mjs';
import { validateAndResolveWorkspacePath } from '../src/sidecar/desktop-live.mjs';
import {
  execTerminalCommand,
  inspectWorkspaceGit,
  listWorkspaceTree,
} from '../src/sidecar/mobile-workspace.mjs';

test('listWorkspaceTree lists entries, ignores node_modules/.git, and blocks traversal/sensitive dirs', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gk-ws-tree-'));
  try {
    fs.mkdirSync(path.join(tmp, 'src'));
    fs.mkdirSync(path.join(tmp, 'node_modules'));
    fs.mkdirSync(path.join(tmp, '.git'));
    fs.mkdirSync(path.join(tmp, '.ssh'));
    fs.writeFileSync(path.join(tmp, 'README.md'), '# hello');
    fs.writeFileSync(path.join(tmp, 'src', 'index.js'), 'console.log(1);');
    fs.writeFileSync(path.join(tmp, 'node_modules', 'pkg.js'), '');
    fs.writeFileSync(path.join(tmp, '.ssh', 'id_ed25519'), 'SECRET');

    const rootRes = listWorkspaceTree({ root: tmp, subpath: '', isSensitivePath: isSensitiveReadablePath });
    assert.equal(rootRes.ok, true);
    assert.equal(rootRes.entries[0].name, 'src');
    assert.equal(rootRes.entries[0].isDir, true);
    assert.ok(rootRes.entries.some((e) => e.name === 'README.md' && !e.isDir));
    assert.ok(!rootRes.entries.some((e) => e.name === 'node_modules' || e.name === '.git'));

    const subRes = listWorkspaceTree({ root: tmp, subpath: 'src', isSensitivePath: isSensitiveReadablePath });
    assert.equal(subRes.subpath, 'src');
    assert.equal(subRes.entries[0].relPath, 'src/index.js');

    assert.throws(() => listWorkspaceTree({ root: tmp, subpath: '../../etc' }), /traversal/i);
    assert.throws(() => listWorkspaceTree({ root: tmp, subpath: '.ssh', isSensitivePath: isSensitiveReadablePath }), /sensitive/i);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('inspectWorkspaceGit reads status and single-file diff safely and blocks sensitive files', async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gk-ws-git-'));
  try {
    execFileSync('git', ['init'], { cwd: tmp, stdio: 'ignore' });
    execFileSync('git', ['config', 'user.email', 'test@example.com'], { cwd: tmp, stdio: 'ignore' });
    execFileSync('git', ['config', 'user.name', 'Tester'], { cwd: tmp, stdio: 'ignore' });
    fs.writeFileSync(path.join(tmp, 'app.txt'), 'line1\n');
    execFileSync('git', ['add', 'app.txt'], { cwd: tmp, stdio: 'ignore' });
    execFileSync('git', ['commit', '-m', 'init'], { cwd: tmp, stdio: 'ignore' });

    fs.writeFileSync(path.join(tmp, 'app.txt'), 'line1\nline2\n');
    fs.writeFileSync(path.join(tmp, '.env'), 'API_KEY=secret\n');
    const gitRes = await inspectWorkspaceGit({
      root: tmp,
      file: 'app.txt',
      includePr: false,
      isSensitivePath: isSensitiveReadablePath,
    });
    assert.equal(gitRes.ok, true);
    assert.ok(gitRes.files.some((f) => f.path === 'app.txt'));
    assert.ok(gitRes.diffText.includes('+line2'));

    await assert.rejects(
      () => inspectWorkspaceGit({ root: tmp, file: '../outside.txt' }),
      /traversal/i,
    );
    await assert.rejects(
      () => inspectWorkspaceGit({ root: tmp, file: '.env', isSensitivePath: isSensitiveReadablePath }),
      /sensitive/i,
    );
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('execTerminalCommand executes bounded command and reports exit codes', async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gk-ws-term-'));
  try {
    const okRes = await execTerminalCommand({
      cwd: tmp,
      command: 'echo hello-gemineko',
      timeoutMs: 5000,
    });
    assert.equal(okRes.ok, true);
    assert.equal(okRes.exitCode, 0);
    assert.ok(okRes.stdout.toLowerCase().includes('hello-gemineko'));

    await assert.rejects(
      () => execTerminalCommand({ cwd: tmp, command: '   ' }),
      /empty/i,
    );
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('mobile-bridge routes /api/mobile/workspace/* and /api/mobile/terminal/exec enforce auth, role and sensitive guards', async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gk-ws-http-'));
  const wsDir = path.join(tmp, 'repo');
  fs.mkdirSync(wsDir, { recursive: true });
  execFileSync('git', ['init'], { cwd: wsDir, stdio: 'ignore' });
  execFileSync('git', ['config', 'user.email', 'test@example.com'], { cwd: wsDir, stdio: 'ignore' });
  execFileSync('git', ['config', 'user.name', 'Tester'], { cwd: wsDir, stdio: 'ignore' });
  fs.writeFileSync(path.join(wsDir, 'notes.md'), 'v1\n');
  execFileSync('git', ['add', 'notes.md'], { cwd: wsDir, stdio: 'ignore' });
  execFileSync('git', ['commit', '-m', 'init'], { cwd: wsDir, stdio: 'ignore' });
  fs.writeFileSync(path.join(wsDir, 'notes.md'), 'v1\nv2\n');
  fs.writeFileSync(path.join(wsDir, '.env'), 'SECRET=123\n');

  const bridge = createMobileBridge({
    storePath: path.join(tmp, 'mobile-bridge-state.json'),
    disableNetwork: true,
    assetsDir: tmp,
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

  async function pairRole(deviceId, role) {
    const codeRes = await fetch(`${base}/api/mobile/pair/start`, {
      method: 'POST',
    });
    assert.equal(codeRes.status, 200);
    const codeJson = await codeRes.json();
    const exRes = await fetch(`${base}/api/mobile/pair/exchange`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: codeJson.code, deviceId, deviceName: deviceId }),
    });
    assert.equal(exRes.status, 200);
    const exJson = await exRes.json();
    if (role !== 'admin') {
      const roleRes = await fetch(`${base}/api/mobile/devices/${encodeURIComponent(deviceId)}/role`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role }),
      });
      assert.equal(roleRes.status, 200);
    }
    return exJson.token;
  }

  try {
    const adminToken = await pairRole('admin-phone', 'admin');
    const memberToken = await pairRole('member-phone', 'member');

    const tree401 = await fetch(`${base}/api/mobile/workspace/tree?root=${encodeURIComponent(wsDir)}`);
    assert.equal(tree401.status, 401);

    const treeRes = await fetch(`${base}/api/mobile/workspace/tree?root=${encodeURIComponent(wsDir)}`, {
      headers: { Authorization: `Bearer ${memberToken}` },
    });
    assert.equal(treeRes.status, 200);
    const treeJson = await treeRes.json();
    assert.equal(treeJson.ok, true);
    assert.ok(treeJson.entries.some((e) => e.name === 'notes.md'));
    assert.ok(!treeJson.entries.some((e) => e.name === '.env'));

    const gitRes = await fetch(`${base}/api/mobile/workspace/git?root=${encodeURIComponent(wsDir)}&file=notes.md`, {
      headers: { Authorization: `Bearer ${memberToken}` },
    });
    assert.equal(gitRes.status, 200);
    const gitJson = await gitRes.json();
    assert.ok(gitJson.diffText.includes('+v2'));

    const gitEnvRes = await fetch(`${base}/api/mobile/workspace/git?root=${encodeURIComponent(wsDir)}&file=.env`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(gitEnvRes.status, 403);

    const termMemberRes = await fetch(`${base}/api/mobile/terminal/exec`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${memberToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ cwd: wsDir, command: 'echo forbidden' }),
    });
    assert.equal(termMemberRes.status, 403);

    const termAdminRes = await fetch(`${base}/api/mobile/terminal/exec`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${adminToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ cwd: wsDir, command: 'echo ok-admin' }),
    });
    assert.equal(termAdminRes.status, 200);
    const termAdminJson = await termAdminRes.json();
    assert.equal(termAdminJson.exitCode, 0);
    assert.ok(termAdminJson.stdout.toLowerCase().includes('ok-admin'));
  } finally {
    await new Promise((resolve) => server.close(resolve));
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

function createMulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

test('[PBT][Item #45] listMobileFsDirectories 确定性种子 PRNG 属性测试 (120 组输入)', () => {
  const rand = createMulberry32(0x4545c0de);
  const pick = (arr) => arr[Math.floor(rand() * arr.length)];
  const sensitiveNames = ['.git', '.ssh', '.aws', '.gnupg', '.kube', '.env', '.env.local'];

  for (let i = 0; i < 120; i += 1) {
    // 1) 空路径：可用盘符 + 常用根目录（去重、仅存在目录）
    const availableDrives = [];
    for (let code = 67; code <= 90; code += 1) {
      if (code === 67 || rand() < 0.22) {
        availableDrives.push(`${String.fromCharCode(code)}:\\`);
      }
    }
    const homeDir = i % 3 === 0 ? 'D:\\dev' : `C:\\Users\\user_${i}`;
    const hasDDev = availableDrives.includes('D:\\') && rand() < 0.7;
    const driveSet = new Set(availableDrives.map((d) => d.toLowerCase()));
    const extraDirs = new Set([homeDir.toLowerCase()]);
    if (hasDDev) extraDirs.add('d:\\dev');

    const rootMockFs = {
      statSync(p) {
        const key = String(p).toLowerCase();
        if (driveSet.has(key) || extraDirs.has(key)) {
          return { isDirectory: () => true };
        }
        const err = new Error(`ENOENT: ${p}`);
        err.code = 'ENOENT';
        throw err;
      },
      readdirSync() {
        return [];
      },
    };
    const emptyRes = listMobileFsDirectories(
      { path: i % 2 === 0 ? '' : '   ' },
      { platform: 'win32', fsImpl: rootMockFs, osImpl: { homedir: () => homeDir } },
    );
    assert.equal(emptyRes.ok, true);
    assert.equal(emptyRes.path, '');
    assert.equal(emptyRes.parentPath, null);
    assert.equal(emptyRes.truncated, false);
    const returnedDrives = emptyRes.entries.filter((e) => e.kind === 'drive');
    assert.equal(returnedDrives.length, availableDrives.length);
    const seenPaths = new Set(emptyRes.entries.map((e) => e.path.toLowerCase()));
    assert.equal(seenPaths.size, emptyRes.entries.length, 'empty-path entries must be deduplicated');
    assert.ok(seenPaths.has(homeDir.toLowerCase()));
    if (hasDDev) assert.ok(seenPaths.has('d:\\dev'));

    // 2) 非法 / UNC / 控制字符 / 非绝对路径 / 非目录 -> 400
    const badInputs = [
      `\\\\server_${i}\\share`,
      `//192.168.1.${i % 250}/share`,
      `C:\\dev\\bad\x00dir_${i}`,
      `C:\\dev\\bad\ndir_${i}`,
      `C:\\dev\\bad\x1fdir_${i}`,
      `relative/path/${i}`,
      `C:relative_${i}`,
    ];
    const badRes = listMobileFsDirectories(
      { path: pick(badInputs) },
      { platform: 'win32', fsImpl: rootMockFs },
    );
    assert.equal(badRes.ok, false);
    assert.equal(badRes.status, 400);

    const filePath = `C:\\dev\\file_${i}.txt`;
    const fileMockFs = {
      statSync(p) {
        if (String(p).toLowerCase() === filePath.toLowerCase()) {
          return { isDirectory: () => false };
        }
        const err = new Error('ENOENT');
        err.code = 'ENOENT';
        throw err;
      },
      readdirSync() {
        return [];
      },
    };
    const fileRes = listMobileFsDirectories({ path: filePath }, { platform: 'win32', fsImpl: fileMockFs });
    assert.equal(fileRes.ok, false);
    assert.equal(fileRes.status, 400);

    // 3) 不存在路径 -> 404（且 validateAndResolveWorkspacePath 保持 status: 400 + reason: 'not-found'）
    const missingPath = `C:\\missing_dir_${i}_${Math.floor(rand() * 10000)}`;
    const directCheck = validateAndResolveWorkspacePath(missingPath, {
      platform: 'win32',
      fsStat: fileMockFs.statSync,
    });
    assert.equal(directCheck.ok, false);
    assert.equal(directCheck.status, 400);
    assert.equal(directCheck.reason, 'not-found');

    const missingRes = listMobileFsDirectories({ path: missingPath }, { platform: 'win32', fsImpl: fileMockFs });
    assert.equal(missingRes.ok, false);
    assert.equal(missingRes.status, 404);

    // 4) 合法目录：仅子目录、过滤敏感目录与 .git、EACCES/EPERM 容错、大小写不敏感升序、>200 截断
    const isRootDir = i % 5 === 0;
    const targetDir = isRootDir ? 'C:\\' : `C:\\workspace\\proj_${i}`;
    const normalCount = i % 4 === 0 ? 205 + (i % 30) : Math.floor(rand() * 25);
    const normalNames = [];
    for (let k = 0; k < normalCount; k += 1) {
      const prefix = k % 2 === 0 ? 'Dir' : 'dir';
      const ch = String.fromCharCode(65 + ((k + i) % 26));
      normalNames.push(`${ch}_${prefix}_${String(k).padStart(3, '0')}`);
    }
    const eaccesName = `locked_eacces_${i}`;
    const epermName = `locked_eperm_${i}`;
    const fileName = `notes_${i}.md`;

    const dirents = [
      ...normalNames.map((name) => ({ name, isDirectory: () => true, isFile: () => false, isSymbolicLink: () => false })),
      ...sensitiveNames.map((name) => ({ name, isDirectory: () => true, isFile: () => false, isSymbolicLink: () => false })),
      { name: eaccesName, isDirectory: () => true, isFile: () => false, isSymbolicLink: () => false },
      { name: epermName, isDirectory: () => true, isFile: () => false, isSymbolicLink: () => false },
      { name: fileName, isDirectory: () => false, isFile: () => true, isSymbolicLink: () => false },
    ];
    for (let j = dirents.length - 1; j > 0; j -= 1) {
      const swapIdx = Math.floor(rand() * (j + 1));
      [dirents[j], dirents[swapIdx]] = [dirents[swapIdx], dirents[j]];
    }

    const dirMockFs = {
      statSync(p) {
        const s = String(p);
        const base = path.win32.basename(s);
        if (base === eaccesName) {
          const err = new Error('EACCES');
          err.code = 'EACCES';
          throw err;
        }
        if (base === epermName) {
          const err = new Error('EPERM');
          err.code = 'EPERM';
          throw err;
        }
        if (s.toLowerCase() === targetDir.toLowerCase() || normalNames.includes(base) || sensitiveNames.includes(base)) {
          return { isDirectory: () => true };
        }
        if (base === fileName) {
          return { isDirectory: () => false };
        }
        const err = new Error('ENOENT');
        err.code = 'ENOENT';
        throw err;
      },
      readdirSync(p) {
        assert.equal(String(p).toLowerCase(), targetDir.toLowerCase());
        return dirents;
      },
    };

    const listRes = listMobileFsDirectories({ path: targetDir }, { platform: 'win32', fsImpl: dirMockFs });
    assert.equal(listRes.ok, true);
    assert.equal(listRes.path, targetDir);
    assert.equal(listRes.parentPath, isRootDir ? null : path.win32.dirname(targetDir));
    assert.equal(listRes.truncated, normalCount > 200);
    assert.equal(listRes.entries.length, Math.min(normalCount, 200));

    for (let idx = 0; idx < listRes.entries.length; idx += 1) {
      const entry = listRes.entries[idx];
      assert.equal(entry.kind, 'directory');
      assert.ok(!sensitiveNames.includes(entry.name));
      assert.notEqual(entry.name, eaccesName);
      assert.notEqual(entry.name, epermName);
      assert.notEqual(entry.name, fileName);
      if (idx > 0) {
        const prev = listRes.entries[idx - 1].name.toLowerCase();
        const curr = entry.name.toLowerCase();
        assert.ok(prev <= curr, `expected case-insensitive ascending order: ${prev} <= ${curr}`);
      }
    }

    // 5) 敏感目标目录本身被拒绝 (403)
    const sensitiveTarget = `C:\\Users\\alice_${i}\\.ssh`;
    const sensitiveRes = listMobileFsDirectories(
      { path: sensitiveTarget },
      {
        platform: 'win32',
        fsImpl: {
          statSync: () => ({ isDirectory: () => true }),
          readdirSync: () => [],
        },
      },
    );
    assert.equal(sensitiveRes.ok, false);
    assert.equal(sensitiveRes.status, 403);
  }
});

test('mobile-bridge GET /api/mobile/fs/list 鉴权与只读目录浏览端到端契约', async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gk-fs-list-'));
  const subAlpha = path.join(tmp, 'alpha');
  const subBeta = path.join(tmp, 'Beta');
  const subGit = path.join(tmp, '.git');
  const subSsh = path.join(tmp, '.ssh');
  const fileNote = path.join(tmp, 'note.txt');
  fs.mkdirSync(subAlpha, { recursive: true });
  fs.mkdirSync(subBeta, { recursive: true });
  fs.mkdirSync(subGit, { recursive: true });
  fs.mkdirSync(subSsh, { recursive: true });
  fs.writeFileSync(fileNote, 'hello');

  const bridge = createMobileBridge({
    storePath: path.join(tmp, 'mobile-bridge-state.json'),
    disableNetwork: true,
    assetsDir: tmp,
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
    const startRes = await fetch(`${base}/api/mobile/pair/start`, { method: 'POST' });
    const { code } = await startRes.json();
    const exRes = await fetch(`${base}/api/mobile/pair/exchange`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code, deviceId: 'fs-phone', deviceName: 'fs-phone' }),
    });
    const { token } = await exRes.json();

    const unauthRes = await fetch(`${base}/api/mobile/fs/list`);
    assert.equal(unauthRes.status, 401);

    const rootRes = await fetch(`${base}/api/mobile/fs/list`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(rootRes.status, 200);
    const rootJson = await rootRes.json();
    assert.equal(rootJson.ok, true);
    assert.equal(rootJson.path, '');
    assert.equal(rootJson.parentPath, null);
    assert.ok(Array.isArray(rootJson.entries) && rootJson.entries.length > 0);

    const dirRes = await fetch(`${base}/api/mobile/fs/list?path=${encodeURIComponent(tmp)}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(dirRes.status, 200);
    const dirJson = await dirRes.json();
    assert.equal(dirJson.ok, true);
    assert.equal(dirJson.parentPath, path.dirname(tmp));
    assert.equal(dirJson.truncated, false);
    assert.deepEqual(
      dirJson.entries.map((e) => e.name),
      ['alpha', 'Beta'],
    );
    assert.ok(dirJson.entries.every((e) => e.kind === 'directory'));

    const uncRes = await fetch(`${base}/api/mobile/fs/list?path=${encodeURIComponent('\\\\bad-host\\share')}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(uncRes.status, 400);

    const fileRes = await fetch(`${base}/api/mobile/fs/list?path=${encodeURIComponent(fileNote)}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(fileRes.status, 400);

    const notFoundRes = await fetch(`${base}/api/mobile/fs/list?path=${encodeURIComponent(path.join(tmp, 'missing-sub'))}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(notFoundRes.status, 404);

    const sensitiveRes = await fetch(`${base}/api/mobile/fs/list?path=${encodeURIComponent(subSsh)}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(sensitiveRes.status, 403);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
