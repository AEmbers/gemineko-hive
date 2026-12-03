import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  execTerminalCommand,
  inspectWorkspaceGit,
  listWorkspaceTree,
} from '../src/sidecar/mobile-workspace.mjs';

test('listWorkspaceTree lists entries, ignores node_modules/.git, and blocks traversal', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gk-ws-tree-'));
  try {
    fs.mkdirSync(path.join(tmp, 'src'));
    fs.mkdirSync(path.join(tmp, 'node_modules'));
    fs.mkdirSync(path.join(tmp, '.git'));
    fs.writeFileSync(path.join(tmp, 'README.md'), '# hello');
    fs.writeFileSync(path.join(tmp, 'src', 'index.js'), 'console.log(1);');
    fs.writeFileSync(path.join(tmp, 'node_modules', 'pkg.js'), '');

    const rootRes = listWorkspaceTree({ root: tmp, subpath: '' });
    assert.equal(rootRes.ok, true);
    assert.equal(rootRes.entries.length, 2);
    assert.equal(rootRes.entries[0].name, 'src');
    assert.equal(rootRes.entries[0].isDir, true);
    assert.equal(rootRes.entries[1].name, 'README.md');
    assert.equal(rootRes.entries[1].isDir, false);

    const subRes = listWorkspaceTree({ root: tmp, subpath: 'src' });
    assert.equal(subRes.subpath, 'src');
    assert.equal(subRes.entries[0].relPath, 'src/index.js');

    assert.throws(() => listWorkspaceTree({ root: tmp, subpath: '../../etc' }), /traversal/i);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('inspectWorkspaceGit reads status and single-file diff safely', async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gk-ws-git-'));
  try {
    execFileSync('git', ['init'], { cwd: tmp, stdio: 'ignore' });
    execFileSync('git', ['config', 'user.email', 'test@example.com'], { cwd: tmp, stdio: 'ignore' });
    execFileSync('git', ['config', 'user.name', 'Tester'], { cwd: tmp, stdio: 'ignore' });
    fs.writeFileSync(path.join(tmp, 'app.txt'), 'line1\n');
    execFileSync('git', ['add', 'app.txt'], { cwd: tmp, stdio: 'ignore' });
    execFileSync('git', ['commit', '-m', 'init'], { cwd: tmp, stdio: 'ignore' });

    fs.writeFileSync(path.join(tmp, 'app.txt'), 'line1\nline2\n');
    const gitRes = await inspectWorkspaceGit({ root: tmp, file: 'app.txt', includePr: false });
    assert.equal(gitRes.ok, true);
    assert.ok(gitRes.files.some((f) => f.path === 'app.txt'));
    assert.ok(gitRes.diffText.includes('+line2'));

    await assert.rejects(
      () => inspectWorkspaceGit({ root: tmp, file: '../outside.txt' }),
      /traversal/i,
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
