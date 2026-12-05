import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { createMobileBridge, isSensitiveReadablePath } from '../src/sidecar/mobile-bridge.mjs';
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
