/**
 * @file Gemineko Hive · 手机端桌面插件与 Skills 斜杠命令只读扫描模块（AEmbers/gemineko-app#69）。
 *
 * 职责与安全边界：
 * 1. 纯只读扫描已安装且未禁用的插件（`commands/<name>.md`、`skills/<skill>/SKILL.md`）、用户全局技能/命令与内置兜底斜杠命令；
 * 2. 单个 `.md` 文件最多读取前 4 KiB（`MAX_FRONTMATTER_READ_BYTES`），绝不触碰任何 `.env` / 密钥 / 凭据文件；
 * 3. 严格校验符号链接防逃逸，将 `trigger` 归一化为 `/<safe-slug>`（仅允许 `[a-z0-9:_-]`），按小写 `trigger` 去重，上限 120 条稳定排序。
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  resolveDefaultPluginsDir,
  sanitizePluginDirName,
  scanInstalledPlugins,
} from './plugin-marketplace.mjs';

export const MAX_FRONTMATTER_READ_BYTES = 4096;
export const MAX_SLASH_COMMANDS = 120;
export const MAX_COMMAND_NAME_LEN = 64;
export const MAX_COMMAND_TITLE_LEN = 80;
export const MAX_COMMAND_DESCRIPTION_LEN = 120;
const MAX_CONFIG_JSON_BYTES = 512 * 1024;
const MAX_PLUGIN_JSON_BYTES = 256 * 1024;
const ALLOWED_KINDS = new Set(['command', 'skill', 'workflow']);

export const BUILTIN_SLASH_COMMANDS = Object.freeze([
  Object.freeze({
    trigger: '/goal',
    name: 'goal',
    title: '目标执行模式',
    description: '持续自主推进长耗时任务，直到目标彻底达成后再收工。',
    source: 'builtin',
    kind: 'command',
  }),
  Object.freeze({
    trigger: '/plan',
    name: 'plan',
    title: '分步规划模式',
    description: '动手修改前先梳理并对齐分步执行计划。',
    source: 'builtin',
    kind: 'command',
  }),
  Object.freeze({
    trigger: '/compact',
    name: 'compact',
    title: '压缩上下文',
    description: '总结并压缩当前长对话历史，释放上下文窗口额度。',
    source: 'builtin',
    kind: 'command',
  }),
  Object.freeze({
    trigger: '/swarm',
    name: 'swarm',
    title: 'Swarm 多代理蜂巢',
    description: '启动多智能体蜂巢在共享消息板上并发协同工作。',
    source: 'builtin',
    kind: 'command',
  }),
  Object.freeze({
    trigger: '/grill-me',
    name: 'grill-me',
    title: '交互式需求追问',
    description: '通过多轮交互式追问对齐方案细节与关键设计决策。',
    source: 'builtin',
    kind: 'command',
  }),
  Object.freeze({
    trigger: '/teamwork',
    name: 'teamwork',
    title: '团队分工协作',
    description: '将复杂项目拆分为独立职责交由多智能体团队并行协作。',
    source: 'builtin',
    kind: 'command',
  }),
  Object.freeze({
    trigger: '/learn',
    name: 'learn',
    title: '沉淀经验规则',
    description: '将本次纠偏或复杂排障经验持久化为可复用规则或技能。',
    source: 'builtin',
    kind: 'command',
  }),
  Object.freeze({
    trigger: '/boost',
    name: 'boost',
    title: '深度增强模式',
    description: '面向高难度编码与调研启用深度推理、多视角与严格校验。',
    source: 'builtin',
    kind: 'command',
  }),
  Object.freeze({
    trigger: '/schedule',
    name: 'schedule',
    title: '定时与自动化调度',
    description: '设置一次性定时提醒或周期性 Cron 后台自动化任务。',
    source: 'builtin',
    kind: 'command',
  }),
  Object.freeze({
    trigger: '/browser',
    name: 'browser',
    title: '浏览器交互模式',
    description: '打开并操作网页、表单、页面排查与前端视觉验收。',
    source: 'builtin',
    kind: 'command',
  }),
]);

/**
 * 解析默认用户全局技能目录（`~/.gemini/config/skills`）。
 * @returns {string}
 */
export function resolveDefaultUserSkillsDir() {
  return path.join(os.homedir(), '.gemini', 'config', 'skills');
}

/**
 * 解析默认用户全局命令目录（`~/.gemini/config/commands`）。
 * @returns {string}
 */
export function resolveDefaultUserCommandsDir() {
  return path.join(os.homedir(), '.gemini', 'config', 'commands');
}

function isStrictlyInside(parentRealDir, childRealPath) {
  const rel = path.relative(parentRealDir, childRealPath);
  return Boolean(rel) && !rel.startsWith('..') && !path.isAbsolute(rel);
}

function stripControlAndCollapseWhitespace(raw, maxLen = 0) {
  if (typeof raw !== 'string') return '';
  let text = raw
    .replace(/[\x00-\x1f\x7f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (maxLen > 0 && text.length > maxLen) {
    if (maxLen > 1) {
      text = `${text.slice(0, maxLen - 1).trimEnd()}…`;
    } else {
      text = text.slice(0, maxLen);
    }
  }
  return text;
}

function toSafeSlug(raw) {
  if (typeof raw !== 'string') return '';
  let normalized = raw;
  try {
    normalized = raw.normalize('NFKC');
  } catch {
    normalized = raw;
  }
  let slug = normalized
    .toLowerCase()
    .replace(/[\x00-\x1f\x7f]/g, '')
    .replace(/^\/+/, '')
    .replace(/[^a-z0-9:_-]+/g, '-')
    .replace(/:+/g, ':')
    .replace(/-+/g, '-')
    .replace(/^[-_:]+|[-_:]+$/g, '');
  if (slug.length > MAX_COMMAND_NAME_LEN) {
    slug = slug.slice(0, MAX_COMMAND_NAME_LEN).replace(/[-_:]+$/g, '');
  }
  return slug;
}

/**
 * 将任意原始命令名规范化为安全的斜杠触发词 `/<safe-slug>`（仅允许 `[a-z0-9:_-]`）。
 * 保证永不包含空白、控制字符或路径穿越序列，且始终以 `/` 开头。
 * @param {string} rawInput
 * @param {string} [fallback='command']
 * @returns {string}
 */
export function normalizeSlashTrigger(rawInput, fallback = 'command') {
  const slug = toSafeSlug(rawInput) || toSafeSlug(fallback) || 'command';
  return `/${slug}`;
}

function unquoteYamlScalar(rawValue) {
  const val = rawValue.trim();
  if (val.length >= 2 && val.startsWith("'") && val.endsWith("'")) {
    return val.slice(1, -1).replace(/''/g, "'");
  }
  if (val.length >= 2 && val.startsWith('"') && val.endsWith('"')) {
    let out = '';
    const inner = val.slice(1, -1);
    for (let i = 0; i < inner.length; i += 1) {
      const ch = inner[i];
      if (ch === '\\' && i + 1 < inner.length) {
        const next = inner[i + 1];
        i += 1;
        if (next === 'n' || next === 'r' || next === 't') {
          out += ' ';
        } else {
          out += next;
        }
      } else {
        out += ch;
      }
    }
    return out;
  }
  return val;
}

function emptyFrontmatterMeta() {
  return { name: '', title: '', description: '', kind: '' };
}

/**
 * 容错解析 Markdown 文本顶部的 YAML frontmatter 元数据（`name` / `title` / `description` / `kind`）。
 * 纯字符串状态机实现、最多截断处理前 4 KiB，对任意乱码或畸形 YAML 永不抛错。
 * @param {string} markdownText
 * @returns {{ name: string, title: string, description: string, kind: string }}
 */
export function parseFrontmatterMeta(markdownText) {
  if (typeof markdownText !== 'string' || markdownText.length === 0) {
    return emptyFrontmatterMeta();
  }
  try {
    const capped = markdownText.length > MAX_FRONTMATTER_READ_BYTES
      ? markdownText.slice(0, MAX_FRONTMATTER_READ_BYTES)
      : markdownText;
    const cleaned = capped.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
    const lines = cleaned.split('\n');

    let startIdx = 0;
    while (startIdx < lines.length && lines[startIdx].trim() === '') {
      startIdx += 1;
    }
    if (startIdx >= lines.length || lines[startIdx].trim() !== '---') {
      return emptyFrontmatterMeta();
    }

    const fmLines = [];
    const maxLine = Math.min(lines.length, startIdx + 128);
    for (let i = startIdx + 1; i < maxLine; i += 1) {
      const trimmed = lines[i].trim();
      if (trimmed === '---' || trimmed === '...') {
        break;
      }
      fmLines.push(lines[i]);
    }
    if (fmLines.length === 0) {
      return emptyFrontmatterMeta();
    }

    let rawName = '';
    let rawTitle = '';
    let rawDescription = '';
    let rawKind = '';

    const assignField = (keyLower, value) => {
      switch (keyLower) {
        case 'name':
          rawName = value;
          break;
        case 'title':
        case 'displayname':
        case 'display_name':
        case 'display-name':
          rawTitle = value;
          break;
        case 'description':
        case 'desc':
        case 'summary':
          rawDescription = value;
          break;
        case 'kind':
        case 'type':
          rawKind = value;
          break;
        default:
          break;
      }
    };

    let activeKey = '';
    let activeParts = [];
    const flushActive = () => {
      if (!activeKey) return;
      assignField(activeKey, activeParts.join(' '));
      activeKey = '';
      activeParts = [];
    };

    for (let i = 0; i < fmLines.length; i += 1) {
      const line = fmLines[i];
      const trimmed = line.trim();

      if (activeKey) {
        if (line.startsWith(' ') || line.startsWith('\t')) {
          if (trimmed && !trimmed.startsWith('#')) {
            activeParts.push(trimmed);
          }
          continue;
        }
        if (trimmed === '') {
          continue;
        }
        flushActive();
      }

      if (!trimmed || trimmed.startsWith('#')) continue;
      if (line.startsWith(' ') || line.startsWith('\t') || trimmed.startsWith('- ')) continue;

      const colonIdx = line.indexOf(':');
      if (colonIdx <= 0) continue;

      const keyPart = line.slice(0, colonIdx).trim().toLowerCase();
      if (!/^[a-z0-9_-]{1,40}$/.test(keyPart)) continue;

      const rest = line.slice(colonIdx + 1).trim();
      if (
        rest === '>' ||
        rest === '>-' ||
        rest === '>+' ||
        rest === '|' ||
        rest === '|-' ||
        rest === '|+' ||
        rest === ''
      ) {
        activeKey = keyPart;
        activeParts = [];
        continue;
      }

      const unquoted = unquoteYamlScalar(rest);
      const nextLine = i + 1 < fmLines.length ? fmLines[i + 1] : '';
      const hasIndentedContinuation =
        !(rest.startsWith('"') && rest.endsWith('"')) &&
        !(rest.startsWith("'") && rest.endsWith("'")) &&
        (nextLine.startsWith(' ') || nextLine.startsWith('\t'));

      if (hasIndentedContinuation) {
        activeKey = keyPart;
        activeParts = unquoted ? [unquoted] : [];
      } else {
        assignField(keyPart, unquoted);
      }
    }
    flushActive();

    const kindLower = stripControlAndCollapseWhitespace(rawKind, 24).toLowerCase();
    return {
      name: stripControlAndCollapseWhitespace(rawName, MAX_COMMAND_NAME_LEN),
      title: stripControlAndCollapseWhitespace(rawTitle, MAX_COMMAND_TITLE_LEN),
      description: stripControlAndCollapseWhitespace(rawDescription, MAX_COMMAND_DESCRIPTION_LEN),
      kind: ALLOWED_KINDS.has(kindLower) ? kindLower : '',
    };
  } catch {
    return emptyFrontmatterMeta();
  }
}

function readBoundedMarkdownFrontmatter(filePath, parentRealDir) {
  try {
    const lst = fs.lstatSync(filePath);
    if (lst.isSymbolicLink()) {
      const linked = fs.realpathSync(filePath);
      if (!isStrictlyInside(parentRealDir, linked)) {
        return null;
      }
    }
    const realFile = fs.realpathSync(filePath);
    if (!isStrictlyInside(parentRealDir, realFile)) {
      return null;
    }
    const st = fs.statSync(realFile);
    if (!st.isFile()) return null;

    const readLen = Math.min(st.size, MAX_FRONTMATTER_READ_BYTES);
    if (readLen <= 0) {
      return emptyFrontmatterMeta();
    }
    const fd = fs.openSync(realFile, 'r');
    try {
      const buf = Buffer.allocUnsafe(readLen);
      const actual = fs.readSync(fd, buf, 0, readLen, 0);
      return parseFrontmatterMeta(buf.subarray(0, actual).toString('utf8'));
    } finally {
      fs.closeSync(fd);
    }
  } catch {
    return null;
  }
}

function readSafeJsonFile(filePath, maxBytes) {
  try {
    const lst = fs.lstatSync(filePath);
    if (lst.isSymbolicLink()) {
      const parentReal = fs.realpathSync(path.dirname(filePath));
      const realFile = fs.realpathSync(filePath);
      if (!isStrictlyInside(parentReal, realFile)) return null;
    }
    const st = fs.statSync(filePath);
    if (!st.isFile() || st.size > maxBytes) return null;
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function readDisabledPluginSet(configPath, extraDisabled) {
  const disabled = new Set();
  if (extraDisabled && typeof extraDisabled[Symbol.iterator] === 'function') {
    for (const item of extraDisabled) {
      if (typeof item === 'string' && item.trim()) {
        disabled.add(item.trim());
      }
    }
  }
  if (!configPath) return disabled;
  const cfg = readSafeJsonFile(configPath, MAX_CONFIG_JSON_BYTES);
  if (!cfg) return disabled;

  if (cfg.plugins && typeof cfg.plugins === 'object' && !Array.isArray(cfg.plugins)) {
    for (const [pluginKey, entry] of Object.entries(cfg.plugins)) {
      if (entry && typeof entry === 'object' && (entry.enabled === false || entry.disabled === true)) {
        disabled.add(pluginKey);
      }
    }
  }
  if (Array.isArray(cfg.disabledPlugins)) {
    for (const item of cfg.disabledPlugins) {
      if (typeof item === 'string' && item.trim()) {
        disabled.add(item.trim());
      }
    }
  }
  return disabled;
}

function resolveSafeDirectory(dirPath, requiredParentRealDir = '') {
  if (!dirPath || typeof dirPath !== 'string') return '';
  try {
    const resolved = path.resolve(dirPath);
    const lst = fs.lstatSync(resolved);
    if (lst.isSymbolicLink() && requiredParentRealDir) {
      const linked = fs.realpathSync(resolved);
      if (!isStrictlyInside(requiredParentRealDir, linked)) return '';
    }
    const real = fs.realpathSync(resolved);
    if (requiredParentRealDir && !isStrictlyInside(requiredParentRealDir, real)) return '';
    if (!fs.statSync(real).isDirectory()) return '';
    return real;
  } catch {
    return '';
  }
}

function buildCommandItem(meta, fallbackName, source, defaultKind) {
  const safeFallback = stripControlAndCollapseWhitespace(fallbackName, MAX_COMMAND_NAME_LEN) || 'command';
  const candidateSlug = toSafeSlug(meta?.name) ? meta.name : safeFallback;
  const trigger = normalizeSlashTrigger(candidateSlug, safeFallback);
  const name = trigger.slice(1);
  const title = stripControlAndCollapseWhitespace(
    meta?.title || meta?.name || safeFallback || name,
    MAX_COMMAND_TITLE_LEN,
  ) || name;
  const description = stripControlAndCollapseWhitespace(meta?.description || '', MAX_COMMAND_DESCRIPTION_LEN);
  const kind = meta?.kind && ALLOWED_KINDS.has(meta.kind) ? meta.kind : defaultKind;
  return {
    trigger,
    name,
    title,
    description,
    source,
    kind,
  };
}

function scanCommandsDirectory(commandsDir, parentRealDir, sourceLabel, outItems) {
  const realCmdDir = resolveSafeDirectory(commandsDir, parentRealDir);
  if (!realCmdDir) return;
  let dirents = [];
  try {
    dirents = fs.readdirSync(realCmdDir, { withFileTypes: true });
  } catch {
    return;
  }
  dirents.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  for (const dirent of dirents) {
    if (!dirent || !dirent.name || dirent.name.startsWith('.')) continue;
    if (!dirent.name.toLowerCase().endsWith('.md')) continue;
    const filePath = path.join(realCmdDir, dirent.name);
    const meta = readBoundedMarkdownFrontmatter(filePath, realCmdDir);
    if (!meta) continue;
    const baseName = dirent.name.slice(0, -3);
    outItems.push(buildCommandItem(meta, baseName, sourceLabel, 'command'));
  }
}

function scanSkillsDirectory(skillsDir, parentRealDir, sourceLabel, outItems, pluginRootSkillFallback = '') {
  const realSkillsDir = resolveSafeDirectory(skillsDir, parentRealDir);
  if (!realSkillsDir) return;

  if (pluginRootSkillFallback) {
    const rootSkillPath = path.join(realSkillsDir, 'SKILL.md');
    const rootMeta = readBoundedMarkdownFrontmatter(rootSkillPath, realSkillsDir);
    if (rootMeta) {
      outItems.push(buildCommandItem(rootMeta, pluginRootSkillFallback, sourceLabel, 'skill'));
    }
  }

  let dirents = [];
  try {
    dirents = fs.readdirSync(realSkillsDir, { withFileTypes: true });
  } catch {
    return;
  }
  dirents.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  for (const dirent of dirents) {
    if (!dirent || !dirent.name || dirent.name.startsWith('.')) continue;
    const subDirPath = path.join(realSkillsDir, dirent.name);
    const realSubDir = resolveSafeDirectory(subDirPath, realSkillsDir);
    if (!realSubDir) continue;
    const skillMdPath = path.join(realSubDir, 'SKILL.md');
    const meta = readBoundedMarkdownFrontmatter(skillMdPath, realSubDir);
    if (!meta) continue;
    outItems.push(buildCommandItem(meta, dirent.name, sourceLabel, 'skill'));
  }
}

function collectPluginSlashCommands(effectivePluginsDir, disabledSet, outItems) {
  const realPluginsRoot = resolveSafeDirectory(effectivePluginsDir);
  if (!realPluginsRoot) return;

  // 优先复用 plugin-marketplace.mjs 的只读插件扫描元数据
  const marketplaceMap = new Map();
  try {
    for (const item of scanInstalledPlugins(realPluginsRoot)) {
      if (item?.dirName) {
        marketplaceMap.set(item.dirName, item);
      }
    }
  } catch {
    // 降级直接目录枚举
  }

  let dirents = [];
  try {
    dirents = fs.readdirSync(realPluginsRoot, { withFileTypes: true });
  } catch {
    return;
  }
  dirents.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));

  for (const dirent of dirents) {
    if (!dirent || !dirent.name || dirent.name.startsWith('.')) continue;
    const dirCheck = sanitizePluginDirName(dirent.name);
    if (!dirCheck.ok) continue;
    const dirName = dirCheck.dirName;
    if (disabledSet.has(dirName)) continue;

    const realPluginDir = resolveSafeDirectory(path.join(realPluginsRoot, dirName), realPluginsRoot);
    if (!realPluginDir) continue;

    try {
      if (fs.existsSync(path.join(realPluginDir, '.disabled'))) continue;
    } catch {
      continue;
    }

    const manifest = readSafeJsonFile(path.join(realPluginDir, 'plugin.json'), MAX_PLUGIN_JSON_BYTES);
    if (manifest && (manifest.enabled === false || manifest.disabled === true)) {
      continue;
    }

    const mktInfo = marketplaceMap.get(dirName);
    const sourceName = dirName;
    const fallbackRootSkill = mktInfo?.name || dirName;

    scanCommandsDirectory(path.join(realPluginDir, 'commands'), realPluginDir, sourceName, outItems);
    scanSkillsDirectory(path.join(realPluginDir, 'skills'), realPluginDir, sourceName, outItems, fallbackRootSkill);
  }
}

/**
 * 扫描桌面端已安装启用插件、用户全局自定义技能/命令及内置常用斜杠命令，去重排序后返回给移动端。
 * @param {object} [options]
 * @param {string|null} [options.pluginsDir]
 * @param {string|null} [options.userSkillsDir]
 * @param {string|null} [options.userCommandsDir]
 * @param {string|null} [options.configPath]
 * @param {Iterable<string>} [options.disabledPlugins]
 * @param {boolean} [options.includeBuiltin=true]
 * @param {number} [options.maxCommands=120]
 * @param {() => number} [options.nowFn]
 * @returns {{ ok: true, commands: Array<object>, scannedAt: number }}
 */
export function scanDesktopSlashCommands(options = {}) {
  const {
    pluginsDir,
    userSkillsDir,
    userCommandsDir,
    configPath,
    disabledPlugins,
    includeBuiltin = true,
    maxCommands = MAX_SLASH_COMMANDS,
    nowFn = () => Date.now(),
  } = options;

  const effectivePluginsDir =
    pluginsDir === null
      ? ''
      : (typeof pluginsDir === 'string' && pluginsDir.trim() ? path.resolve(pluginsDir) : resolveDefaultPluginsDir());

  const effectiveUserSkillsDir =
    userSkillsDir === null
      ? ''
      : (typeof userSkillsDir === 'string' && userSkillsDir.trim()
          ? path.resolve(userSkillsDir)
          : resolveDefaultUserSkillsDir());

  const effectiveUserCommandsDir =
    userCommandsDir === null
      ? ''
      : (typeof userCommandsDir === 'string' && userCommandsDir.trim()
          ? path.resolve(userCommandsDir)
          : resolveDefaultUserCommandsDir());

  const effectiveConfigPath =
    configPath === null
      ? ''
      : (typeof configPath === 'string' && configPath.trim()
          ? path.resolve(configPath)
          : (effectivePluginsDir ? path.join(path.dirname(effectivePluginsDir), 'config.json') : ''));

  const disabledSet = readDisabledPluginSet(effectiveConfigPath, disabledPlugins);

  // 优先级：用户自定义技能/命令 -> 已启用插件命令/技能 -> 内置兜底命令
  const orderedCandidates = [];

  if (effectiveUserCommandsDir) {
    scanCommandsDirectory(effectiveUserCommandsDir, '', 'user-skills', orderedCandidates);
  }
  if (effectiveUserSkillsDir) {
    scanSkillsDirectory(effectiveUserSkillsDir, '', 'user-skills', orderedCandidates);
  }
  if (effectivePluginsDir) {
    collectPluginSlashCommands(effectivePluginsDir, disabledSet, orderedCandidates);
  }
  if (includeBuiltin !== false) {
    for (const builtinItem of BUILTIN_SLASH_COMMANDS) {
      orderedCandidates.push({ ...builtinItem });
    }
  }

  const byTrigger = new Map();
  for (const item of orderedCandidates) {
    const key = String(item.trigger || '').toLowerCase();
    if (!key || byTrigger.has(key)) continue;
    byTrigger.set(key, item);
  }

  const limit = Math.max(1, Math.min(MAX_SLASH_COMMANDS, Number(maxCommands) || MAX_SLASH_COMMANDS));
  const commands = Array.from(byTrigger.values())
    .sort((a, b) => (a.trigger < b.trigger ? -1 : a.trigger > b.trigger ? 1 : 0))
    .slice(0, limit);

  return {
    ok: true,
    commands,
    scannedAt: Number(nowFn()) || Date.now(),
  };
}
