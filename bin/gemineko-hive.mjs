#!/usr/bin/env node
/**
 * Gemineko Hive · 基米窝 CLI 工具
 * 用法:
 *   node bin/gemineko-hive.mjs status [--json] [--swarm-dir <path>]
 *   node bin/gemineko-hive.mjs apply [--json] [--swarm-dir <path>] [--bundle <path>]
 *   node bin/gemineko-hive.mjs restore [--json] [--swarm-dir <path>]
 *   node bin/gemineko-hive.mjs host-asar <status|apply|restore> [--no-kill] [--no-restart] [--force-self] [--json]
 *   node bin/gemineko-hive.mjs startup-asar <status|apply|restore> [--no-kill] [--no-restart] [--force-self] [--json]
 *   node bin/gemineko-hive.mjs mobile-devices [--json]
 *   node bin/gemineko-hive.mjs mobile-rpc --tool <name> [--args <json>] [--device <id>] [--timeout <ms>] [--json]
 *   node bin/gemineko-hive.mjs mobile-push-apk --apk <path> [--no-silent] [--async] [--device <id>] [--timeout <ms>] [--json]
 */

import { applyHostAsarPatch, getHostAsarStatus, restoreHostAsarPatch } from '../src/host-asar-patcher.mjs';
import { createLifecycleToolsHandler } from '../src/mcp/lifecycle-tools.mjs';
import { applyNativePatch, getNativePatchStatus, restoreNativePatch } from '../src/native-patcher.mjs';
import {
  applyStartupAsarPatch,
  getStartupAsarStatus,
  restoreStartupAsarPatch,
} from '../src/startup-asar-patcher.mjs';

function parseArgs(argv) {
  const positional = [];
  const flags = {};
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const eq = a.indexOf('=');
      if (eq !== -1) {
        flags[a.slice(2, eq)] = a.slice(eq + 1);
      } else {
        const key = a.slice(2);
        const next = argv[i + 1];
        if (next && !next.startsWith('--')) {
          flags[key] = next;
          i += 1;
        } else {
          flags[key] = true;
        }
      }
    } else {
      positional.push(a);
    }
  }
  return { positional, flags };
}

async function main() {
  const { positional, flags } = parseArgs(process.argv.slice(2));
  const cmd = positional[0] || 'status';
  const asJson = Boolean(flags.json);
  const opts = {
    swarmDir: typeof flags['swarm-dir'] === 'string' ? flags['swarm-dir'] : undefined,
    bundlePath: typeof flags.bundle === 'string' ? flags.bundle : undefined,
  };

  let res;
  if (cmd === 'startup-asar') {
    const subCmd = positional[1] || 'status';
    const asarOpts = {
      installDir: typeof flags['install-dir'] === 'string' ? flags['install-dir'] : undefined,
      resourcesDir: typeof flags['resources-dir'] === 'string' ? flags['resources-dir'] : undefined,
      allowKillRunning: !flags['no-kill'],
      noRestart: Boolean(flags['no-restart']),
      forceSelf: Boolean(flags['force-self']),
    };
    if (subCmd === 'status') res = getStartupAsarStatus(asarOpts);
    else if (subCmd === 'apply') res = applyStartupAsarPatch(asarOpts);
    else if (subCmd === 'restore') res = restoreStartupAsarPatch(asarOpts);
    else {
      console.log('用法: node bin/gemineko-hive.mjs startup-asar <status|apply|restore> [--no-kill] [--json]');
      return;
    }
    if (asJson) {
      console.log(JSON.stringify(res, null, 2));
      return;
    }
    if (subCmd === 'status') {
      console.log(`[基米窝 0ms 启动强化] ${res.found ? (res.patched ? `已安装 v${res.version}` : '未安装（可一键开启）') : '未检测到 Antigravity app.asar'}`);
      if (res.found) {
        console.log(`  resources: ${res.resourcesDir}`);
        console.log(`  共存状态 : 汉化=${res.hasLocalization ? '✅' : '—'} | 表情包=${res.hasMemeRenderer ? '✅' : '—'} | bak=${res.bakExists ? '✅' : '—'}`);
      }
      return;
    }
    console.log(res.ok ? `[基米窝 0ms 启动强化] 操作成功 (${res.action})` : `[基米窝 0ms 启动强化] ${res.message || '未完成'}`);
    return;
  }
  if (cmd === 'host-asar') {
    const subCmd = positional[1] || 'status';
    const asarOpts = {
      installDir: typeof flags['install-dir'] === 'string' ? flags['install-dir'] : undefined,
      resourcesDir: typeof flags['resources-dir'] === 'string' ? flags['resources-dir'] : undefined,
      allowKillRunning: !flags['no-kill'],
      noRestart: Boolean(flags['no-restart']),
      forceSelf: Boolean(flags['force-self']),
    };
    if (subCmd === 'status') res = getHostAsarStatus(asarOpts);
    else if (subCmd === 'apply') res = applyHostAsarPatch(asarOpts);
    else if (subCmd === 'restore') res = restoreHostAsarPatch(asarOpts);
    else {
      console.log('用法: node bin/gemineko-hive.mjs host-asar <status|apply|restore> [--no-kill] [--no-restart] [--json]');
      return;
    }
    if (asJson) {
      console.log(JSON.stringify(res, null, 2));
      return;
    }
    if (subCmd === 'status') {
      console.log(
        `[基米窝 原生 0ms 引导] ${
          res.found ? (res.patched ? `已写入 v${res.version}（免 19222 端口）` : '未写入（当前仅使用 19222 CDP 兜底）') : '未检测到 Antigravity app.asar'
        }`,
      );
      if (res.found) {
        console.log(`  resources: ${res.resourcesDir}`);
        console.log(`  共存检测 : 汉化=${res.hasLocalization ? '✅' : '—'} | 表情包=${res.hasMemeRenderer ? '✅' : '—'} | bak=${res.bakExists ? '✅' : '—'}`);
      }
      return;
    }
    console.log(res.ok ? `[基米窝 原生 0ms 引导] 操作成功 (${res.action})` : `[基米窝 原生 0ms 引导] ${res.message || '未完成'}`);
    return;
  }
  if (cmd === 'mobile-devices' || cmd === 'mobile-rpc' || cmd === 'mobile-push-apk') {
    const lifecycle = createLifecycleToolsHandler();
    const timeoutRaw = flags.timeout !== undefined ? Number(flags.timeout) : undefined;
    const deviceId = typeof flags.device === 'string' ? flags.device : undefined;
    let payload;
    if (cmd === 'mobile-devices') {
      payload = await lifecycle.handleMobileRpc({
        action: 'list_devices',
        ...(deviceId ? { deviceId } : {}),
        ...(Number.isFinite(timeoutRaw) ? { timeoutMs: timeoutRaw } : {}),
      });
    } else if (cmd === 'mobile-push-apk') {
      const apkPath = typeof flags.apk === 'string' ? flags.apk : typeof flags.path === 'string' ? flags.path : '';
      payload = await lifecycle.handleMobileRpc({
        action: 'push_apk',
        apkPath,
        silentInstall: !flags['no-silent'],
        async: Boolean(flags.async),
        ...(deviceId ? { deviceId } : {}),
        ...(Number.isFinite(timeoutRaw) ? { timeoutMs: timeoutRaw } : {}),
      });
    } else {
      const toolName = typeof flags.tool === 'string' ? flags.tool : '';
      let parsedArgs = {};
      if (typeof flags.args === 'string' && flags.args.trim()) {
        try {
          parsedArgs = JSON.parse(flags.args);
        } catch (err) {
          console.error(`[基米窝 Mobile RPC] --args JSON 解析失败: ${err?.message || err}`);
          process.exitCode = 1;
          return;
        }
      }
      payload = await lifecycle.handleMobileRpc({
        action: 'call_tool',
        tool: toolName,
        arguments: parsedArgs,
        ...(deviceId ? { deviceId } : {}),
        ...(Number.isFinite(timeoutRaw) ? { timeoutMs: timeoutRaw } : {}),
      });
    }
    console.log(JSON.stringify(payload, null, 2));
    if (!payload?.ok) {
      process.exitCode = 1;
    }
    return;
  }
  if (cmd === 'status') {
    res = getNativePatchStatus(opts);
  } else if (cmd === 'apply') {
    res = applyNativePatch(opts);
  } else if (cmd === 'restore') {
    res = restoreNativePatch(opts);
  } else {
    console.log([
      'Gemineko Hive · 基米窝 CLI',
      '',
      '用法:',
      '  node bin/gemineko-hive.mjs status [--json] [--swarm-dir <path>]',
      '  node bin/gemineko-hive.mjs apply [--json] [--swarm-dir <path>] [--bundle <path>]',
      '  node bin/gemineko-hive.mjs restore [--json] [--swarm-dir <path>]',
      '  node bin/gemineko-hive.mjs host-asar <status|apply|restore> [--no-kill] [--no-restart] [--force-self] [--json]',
      '  node bin/gemineko-hive.mjs startup-asar <status|apply|restore> [--no-kill] [--no-restart] [--force-self] [--json]',
      '  node bin/gemineko-hive.mjs mobile-devices [--json]',
      '  node bin/gemineko-hive.mjs mobile-rpc --tool <name> [--args <json>] [--device <id>] [--timeout <ms>] [--json]',
      '  node bin/gemineko-hive.mjs mobile-push-apk --apk <path> [--no-silent] [--async] [--device <id>] [--timeout <ms>] [--json]',
      '',
      '安全提示:',
      '  - host-asar / startup-asar 会对 Antigravity app.asar 写入极薄引导钩子并自动保留 .bak 原版备份，可随时执行 restore 无损还原。',
      '  - 建议先完全退出 Antigravity 再执行 apply/restore；如不希望自动结束运行中的客户端进程，请附加 --no-kill。',
      '  - 推荐优先使用 host-asar（已统一包含 0ms 防白屏、自动播音与免 19222 端口直连）；startup-asar 仅用于旧版独立开屏补丁维护。',
    ].join('\n'));
    return;
  }

  if (asJson) {
    console.log(JSON.stringify(res, null, 2));
    return;
  }

  if (!res.swarmExists) {
    console.log(`[基米窝] 未检测到原生 Swarm 目录: ${res.swarmBoardDir}`);
    return;
  }
  const stateLabel = res.patched
    ? res.upToDate
      ? '已启用（最新版基米窝皮肤）'
      : '已启用（建议重新 apply 同步最新版）'
    : '未启用（当前为官方原版小蜜蜂）';
  console.log(`[基米窝] 状态: ${stateLabel}`);
  console.log(`[基米窝] 原生目录: ${res.swarmBoardDir}`);
}

main().catch((err) => {
  console.error(`[gemineko-hive error] ${err?.message || String(err)}`);
  process.exit(1);
});
