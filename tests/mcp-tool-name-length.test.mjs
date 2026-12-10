/**
 * @file MCP 工具全名长度属性测试（确定性种子 PRNG，单条属性 >= 100 组样本）。
 *
 * 根因（实锤）：Antigravity 将插件 MCP 工具拼接为
 * `mcp_<pluginName>_<serverKey>_<toolName>`，并强制校验
 * `/^[a-zA-Z0-9_-]{1,64}$/`（总长上限 64 字符）。旧 server key
 * `gemineko-theme-studio`（21 字符）使前缀 `mcp_gemineko-hive_gemineko-theme-studio_`
 * 占 40 字符，Theme Studio MCP 的 14 个工具中 9 个全名达 65~73 字符，被宿主在启动时
 * 静默丢弃。将 server key 缩短为 `studio` 后前缀仅 25 字符，最长工具全名降为 58 字符。
 *
 * 本文件同时覆盖：
 * 1. 真实 `plugin.json` + `mcp_config.json` + MCP 导出的全部 14 个工具名；
 * 2. 通用 build/validate 辅助函数与独立 oracle 的一致性，含真实故障样本与 63/64/65
 *    临界长度、非法字符与空串对抗样本。
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createThemeStudioHandler } from '../src/mcp/theme-studio-server.mjs';
import {
  MCP_TOOL_FULL_NAME_MAX_LENGTH,
  MCP_TOOL_FULL_NAME_PATTERN,
  buildMcpToolFullName,
  collectMcpToolFullNames,
  validateMcpToolFullName,
} from '../src/mcp/tool-names.mjs';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const EXPECTED_TOOL_NAMES = [
  'theme_studio_get_spec',
  'theme_studio_inspect_current',
  'theme_studio_patch_theme',
  'theme_studio_validate_pack',
  'theme_studio_export_share',
  'theme_studio_submit_to_wall',
  'theme_studio_reset_or_switch',
  'theme_studio_list_widgets',
  'theme_studio_set_widget_slot',
  'theme_studio_validate_widget_pack',
  'theme_studio_export_widget_share',
  'sidecar_ensure_running',
  'antigravity_restart',
  'mobile_rpc',
];

const OLD_SERVER_KEY = 'gemineko-theme-studio';
const NEW_SERVER_KEY = 'studio';
const LONGEST_NEW_FULL_NAME = 'mcp_gemineko-hive_studio_theme_studio_validate_widget_pack';

/** 确定性 mulberry32 PRNG：同一 seed 永远复现同一组样本。 */
function createSeedRng(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

function pick(rng, list) {
  return list[randInt(rng, 0, list.length - 1)];
}

function randString(rng, alphabet, minLength, maxLength) {
  const len = randInt(rng, minLength, maxLength);
  let out = '';
  for (let i = 0; i < len; i++) out += alphabet[randInt(rng, 0, alphabet.length - 1)];
  return out;
}

function oracleToolFullNameOk(fullName) {
  return fullName.length <= MCP_TOOL_FULL_NAME_MAX_LENGTH && MCP_TOOL_FULL_NAME_PATTERN.test(fullName);
}

function seedLabel(seed) {
  return `0x${seed.toString(16)}`;
}

test('PBT: 真实 plugin.json + mcp_config.json + 14 个导出工具的宿主全名均 <= 64 且字符合法', () => {
  const seed = 0x20261209;
  const rng = createSeedRng(seed);
  const plugin = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'plugin.json'), 'utf8'));
  const mcpCfg = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'mcp_config.json'), 'utf8'));
  const handler = createThemeStudioHandler({});
  const exportedToolNames = handler.tools.map((tool) => tool.name);

  assert.equal(plugin.name, 'gemineko-hive');
  assert.equal(exportedToolNames.length, 14, 'Theme Studio MCP 必须导出全部 14 个工具');
  assert.deepEqual([...exportedToolNames].sort(), [...EXPECTED_TOOL_NAMES].sort(), '导出工具名必须与预期 14 个工具完全一致');

  const serverKeys = Object.keys(mcpCfg.mcpServers || {});
  assert.ok(serverKeys.length > 0, 'mcp_config.json 必须至少包含一个 mcpServers server key');
  assert.deepEqual(serverKeys, [NEW_SERVER_KEY], 'server key 必须为缩短后的 studio');
  assert.equal(mcpCfg.mcpServers?.[OLD_SERVER_KEY], undefined, '禁止回退到旧 server key gemineko-theme-studio');

  const coveredTools = new Set();
  const fullNames = [];
  const ROUNDS = 144; // >= 100 组确定性样本
  for (let round = 0; round < ROUNDS; round++) {
    // 前 14 轮强制轮转覆盖全部工具，其后由 PRNG 随机抽取，兼顾覆盖与随机性
    const toolName = round < exportedToolNames.length
      ? exportedToolNames[round]
      : pick(rng, exportedToolNames);
    const serverKey = pick(rng, serverKeys);
    const fullName = buildMcpToolFullName({ pluginName: plugin.name, serverKey, toolName });
    const result = validateMcpToolFullName(fullName);
    const context = `seed=${seedLabel(seed)} round=${round} payload=${JSON.stringify({ pluginName: plugin.name, serverKey, toolName, fullName, length: fullName.length })}`;

    assert.equal(result.ok, true, `${context} 宿主全名必须通过 /^[a-zA-Z0-9_-]{1,64}$/`);
    assert.ok(result.length <= MCP_TOOL_FULL_NAME_MAX_LENGTH, `${context} 宿主全名长度必须 <= 64`);
    assert.match(fullName, MCP_TOOL_FULL_NAME_PATTERN, `${context} 宿主全名必须满足宿主字符集`);
    coveredTools.add(toolName);
    fullNames.push(fullName);
  }

  assert.equal(coveredTools.size, 14, `seed=${seedLabel(seed)} 随机样本必须覆盖全部 14 个工具`);
  const longest = fullNames.reduce((best, name) => (name.length > best.length ? name : best), '');
  assert.equal(longest, LONGEST_NEW_FULL_NAME);
  assert.equal(longest.length, 58, '新配置下最长工具全名必须为 58 字符');
});

test('PBT: 工具全名 build/validate 辅助函数与独立 oracle 一致（真实故障样本 + 63/64/65 边界 + 非法字符）', () => {
  const seed = 0x20261210;
  const rng = createSeedRng(seed);

  assert.equal(MCP_TOOL_FULL_NAME_MAX_LENGTH, 64);

  // 真实故障样本：旧配置下的 73 字符与 65 字符工具全名，必须被拒绝
  const oldLongest = buildMcpToolFullName({
    pluginName: 'gemineko-hive',
    serverKey: OLD_SERVER_KEY,
    toolName: 'theme_studio_validate_widget_pack',
  });
  assert.equal(oldLongest, 'mcp_gemineko-hive_gemineko-theme-studio_theme_studio_validate_widget_pack');
  assert.equal(oldLongest.length, 73);
  assert.equal(validateMcpToolFullName(oldLongest).ok, false, '旧配置 73 字符全名必须失败');
  assert.equal(validateMcpToolFullName(oldLongest).reason, 'too-long');

  const oldBoundary = buildMcpToolFullName({
    pluginName: 'gemineko-hive',
    serverKey: OLD_SERVER_KEY,
    toolName: 'theme_studio_list_widgets',
  });
  assert.equal(oldBoundary, 'mcp_gemineko-hive_gemineko-theme-studio_theme_studio_list_widgets');
  assert.equal(oldBoundary.length, 65);
  assert.equal(validateMcpToolFullName(oldBoundary).ok, false, '旧配置 65 字符全名必须失败');

  // 63 / 64 / 65 临界长度：63 与 64 通过，65 失败
  const boundaryPrefix = 'mcp_gemineko-hive_studio_';
  const boundaryCases = [
    { length: 63, expected: true },
    { length: 64, expected: true },
    { length: 65, expected: false },
  ];
  for (const { length, expected } of boundaryCases) {
    const fullName = boundaryPrefix + 'a'.repeat(length - boundaryPrefix.length);
    assert.equal(fullName.length, length);
    const result = validateMcpToolFullName(fullName);
    assert.equal(result.ok, expected, `长度 ${length} 的边界样本校验结果应为 ${expected}`);
    assert.equal(result.length, length);
  }

  // 非法字符与空串对抗样本：全部必须失败且给出非空 reason
  const illegalSamples = [
    '',
    'mcp_gemineko-hive_studio_theme studio',
    'mcp_gemineko-hive_studio_theme.studio',
    'mcp_gemineko-hive_studio_theme$studio',
    'mcp_gemineko-hive_studio_theme/studio',
    'mcp_gemineko-hive_studio_theme:studio',
    'mcp_gemineko-hive_studio_主题',
    'mcp_gemineko-hive_studio_\u0000tool',
  ];
  for (const sample of illegalSamples) {
    const result = validateMcpToolFullName(sample);
    assert.equal(result.ok, false, `非法样本必须失败: ${JSON.stringify(sample)}`);
    assert.notEqual(result.reason, '', `非法样本必须给出原因: ${JSON.stringify(sample)}`);
  }

  // 随机对抗样本：合法/非法字符混合，辅助函数结论必须与独立 oracle 完全一致
  const legalAlphabet = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789_-';
  const adversarialAlphabet = `${legalAlphabet}$ .:/\\\u4e00\u0000\u0009`;
  const ROUNDS = 240; // >= 100 组确定性样本
  for (let round = 0; round < ROUNDS; round++) {
    const useAdversarial = rng() < 0.5;
    const alphabet = useAdversarial ? adversarialAlphabet : legalAlphabet;
    const pluginName = randString(rng, alphabet, 0, 24);
    const serverKey = randString(rng, alphabet, 0, 24);
    const toolName = randString(rng, alphabet, 0, 40);
    const fullName = buildMcpToolFullName({ pluginName, serverKey, toolName });
    const result = validateMcpToolFullName(fullName);
    const context = `seed=${seedLabel(seed)} round=${round} payload=${JSON.stringify({ pluginName, serverKey, toolName, fullName, length: fullName.length })}`;

    assert.equal(result.name, fullName, `${context} name 必须原样返回`);
    assert.equal(result.length, fullName.length, `${context} 返回长度必须与字符串一致`);
    assert.equal(
      result.ok,
      oracleToolFullNameOk(fullName),
      `${context} 辅助函数结论必须与 oracle（长度 <= 64 且 /^[a-zA-Z0-9_-]{1,64}$/）一致`,
    );
    if (!result.ok) assert.notEqual(result.reason, '', `${context} 失败时必须给出 reason`);
  }

  // 真实旧配置覆盖：9 失败 / 5 存活，失败项全部超过 64 字符
  const oldResults = collectMcpToolFullNames({
    pluginName: 'gemineko-hive',
    serverKey: OLD_SERVER_KEY,
    toolNames: EXPECTED_TOOL_NAMES,
  });
  assert.equal(oldResults.length, 14);
  const oldFailed = oldResults.filter((item) => !item.ok);
  const oldPassed = oldResults.filter((item) => item.ok);
  assert.equal(oldFailed.length, 9, '旧 server key 必须导致 9 个工具被宿主丢弃');
  assert.equal(oldPassed.length, 5, '旧 server key 仅 5 个工具可存活');
  assert.ok(oldFailed.every((item) => item.length > 64));
  assert.equal(Math.max(...oldResults.map((item) => item.length)), 73, '旧配置最长工具全名为 73 字符');
  const oldFailedNames = oldFailed.map((item) => item.toolName).sort();
  assert.deepEqual(oldFailedNames, [
    'theme_studio_export_share',
    'theme_studio_export_widget_share',
    'theme_studio_inspect_current',
    'theme_studio_list_widgets',
    'theme_studio_set_widget_slot',
    'theme_studio_submit_to_wall',
    'theme_studio_reset_or_switch',
    'theme_studio_validate_pack',
    'theme_studio_validate_widget_pack',
  ].sort());

  // 真实新配置覆盖：14 全部通过，最长 58 字符
  const newResults = collectMcpToolFullNames({
    pluginName: 'gemineko-hive',
    serverKey: NEW_SERVER_KEY,
    toolNames: EXPECTED_TOOL_NAMES,
  });
  assert.equal(newResults.length, 14);
  assert.equal(newResults.filter((item) => !item.ok).length, 0, '新 server key 必须让全部 14 个工具存活');
  assert.equal(Math.max(...newResults.map((item) => item.length)), 58, '新配置最长工具全名必须为 58 字符');
  assert.equal(newResults.find((item) => item.length === 58)?.fullName, LONGEST_NEW_FULL_NAME);
});
