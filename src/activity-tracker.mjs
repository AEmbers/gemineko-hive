/**
 * @file transcript.jsonl 实时活动与编排/执行状态追踪器
 * 从对话日志尾部解析当前活跃模型、阶段（Planner / Executor / Idle）与最新工具动作。
 */

import { existsSync, openSync, readSync, closeSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  parseQuotaResetDurationMs,
  resolveModelContextLimit,
  resolveModelQuotaGroup,
} from './theme/quota-context-monitor.mjs';

const __trackerDir = dirname(fileURLToPath(import.meta.url));
const DEFAULT_SPRITES_DIR = resolve(__trackerDir, '..', 'assets', 'sprites');

export const ALLOWED_SPRITE_ROLES = new Set(['neon', 'hydrogen', 'helium', 'carbon', 'claude', 'gpt']);
export const ALLOWED_SPRITE_ACTIONS = new Set(['thinking', 'reading', 'editing', 'running', 'asking', 'ponder', 'idle']);

/**
 * 解析并校验角色×动作精灵文件名：仅允许白名单角色与动作，
 * 且若 `<role>-<action>.png` 在磁盘上不存在，自动回退到 `<role>-thinking.png`，杜绝 404 裂图。
 * @param {string} role
 * @param {string} action
 * @param {string} [spritesDir]
 * @returns {string}
 */
export function resolveSpriteFile(role = 'neon', action = 'thinking', spritesDir = DEFAULT_SPRITES_DIR) {
  const safeRole = ALLOWED_SPRITE_ROLES.has(role) ? role : 'neon';
  const safeAction = ALLOWED_SPRITE_ACTIONS.has(action) ? action : 'thinking';
  const candidate = `${safeRole}-${safeAction}.png`;
  if (spritesDir && !existsSync(join(spritesDir, candidate))) {
    return `${safeRole}-thinking.png`;
  }
  return candidate;
}

/** 默认判定为“静默/打盹”的无更新毫秒阈值（45 秒） */
export const DEFAULT_ACTIVE_WINDOW_MS = 45_000;

/** 默认每次读取 transcript.jsonl 尾部的最大字节数（64 KB） */
const TAIL_BYTES = 65_536;

/** brain/ 目录扫描列表短 TTL 缓存（毫秒） */
const BRAIN_DIR_CACHE_TTL_MS = 2_000;
const MAX_BRAIN_DIR_CACHE = 64;
const MAX_TRANSCRIPT_CACHE = 128;

/** @type {Map<string, { scannedAt: number, dirMtimeMs: number, candidates: Array<{ convDir: string, logPath: string, mtimeMs: number }> }>} */
const brainDirCache = new Map();

/** @type {Map<string, { mtimeMs: number, size: number, parsed: object }>} */
const transcriptParseCache = new Map();

function trimMapCache(map, maxSize) {
  if (map.size <= maxSize) return;
  const excess = map.size - maxSize;
  let removed = 0;
  for (const key of map.keys()) {
    map.delete(key);
    removed += 1;
    if (removed >= excess) break;
  }
}

/** 工具动作中文标签映射 */
export const ACTION_LABELS = {
  thinking: '思考中',
  reading: '读代码中',
  editing: '改文件中',
  running: '跑终端中',
  asking: '等你拍板',
  idle: '打盹摸鱼',
};

/** 阶段中文标签映射 */
export const PHASE_LABELS = {
  planner: '编排模式',
  executor: '执行模式',
  idle: '待机中',
};

const READ_TOOLS = new Set([
  'read_file',
  'read_slices',
  'batch_search',
  'list_dir',
  'find_by_name',
  'grep_search',
  'search_web',
  'view_file',
  'view_file_outline',
  'view_code_item',
  'ctx_search',
  'ctx_index',
  'ctx_batch',
  'gemini_search_docs',
  'gemini_get_doc',
  'list_resources',
  'read_resource',
]);

const EDIT_TOOLS = new Set([
  'write_file',
  'edit_file',
  'apply_edits',
  'replace_file_content',
  'multi_replace_file_content',
  'write_to_file',
]);

const RUN_TOOLS = new Set([
  'run_command',
  'run_checks',
  'ctx_execute',
  'command_status',
  'send_command_input',
  'run_workflow',
  'colab_exec',
  'colab_run',
  'colab_job',
]);

const ASK_TOOLS = new Set([
  'ask_question',
]);

/**
 * 规范化模型名称，映射到 6 大核心角色之一。
 * @param {string} modelName
 * @returns {'carbon'|'hydrogen'|'helium'|'neon'|'claude'|'gpt'}
 */
export function classifyModelRole(modelName = '') {
  const s = String(modelName || '').toLowerCase();
  if (/claude|sonnet|opus|haiku/.test(s)) return 'claude';
  if (/gpt|codex|\bsol\b|\bastra\b|\bo1\b|\bo3\b|\bo4\b/.test(s)) return 'gpt';
  if (/carbon|ultra|argon/.test(s)) return 'carbon';
  if (/helium/.test(s)) return 'helium';
  if (/hydrogen|flash|lite/.test(s)) return 'hydrogen';
  if (/neon|\bpro\b|gemini/.test(s)) return 'neon';
  return 'neon';
}

/**
 * 归一化工具名称（剥离 MCP 前缀与命名空间）。
 * @param {string} rawToolName
 * @returns {string}
 */
export function normalizeToolName(rawToolName = '') {
  const raw = String(rawToolName || '').trim().toLowerCase();
  if (!raw) return '';
  if (raw.startsWith('mcp_agy-dart_fast_')) {
    return raw.slice('mcp_agy-dart_fast_'.length);
  }
  if (raw.startsWith('mcp_agy-dart_context_')) {
    return raw.slice('mcp_agy-dart_context_'.length);
  }
  return raw;
}

/**
 * 根据工具名称、thinking 状态及时间活跃度判定 6 大动作之一。
 * @param {string} toolName
 * @param {boolean} hasThinking
 * @param {boolean} isActive
 * @returns {'thinking'|'reading'|'editing'|'running'|'asking'|'idle'}
 */
export function classifyToolAction(toolName = '', hasThinking = false, isActive = true) {
  if (!isActive) return 'idle';
  const name = normalizeToolName(toolName);
  if (ASK_TOOLS.has(name) || /ask_question/.test(name)) return 'asking';
  if (EDIT_TOOLS.has(name) || /write_file|edit_file|apply_edits|replace_file/.test(name)) return 'editing';
  if (RUN_TOOLS.has(name) || /run_command|run_checks|ctx_execute|colab_run|colab_exec|workflow/.test(name)) return 'running';
  if (READ_TOOLS.has(name) || /read_file|read_slices|search|list_|find_|view_|ctx_/.test(name)) return 'reading';
  if (hasThinking) return 'thinking';
  return 'thinking';
}

/**
 * 高效读取文件最后 maxBytes 字节的 UTF-8 文本。
 * @param {string} filePath
 * @param {number} maxBytes
 * @returns {string}
 */
function readTailUtf8(filePath, maxBytes = TAIL_BYTES, knownSize = null) {
  let fd;
  try {
    let size = knownSize;
    if (typeof size !== 'number' || size < 0) {
      const st = statSync(filePath);
      if (!st.isFile() || st.size === 0) return '';
      size = st.size;
    } else if (size === 0) {
      return '';
    }
    const readLen = Math.min(size, maxBytes);
    const start = Math.max(0, size - readLen);
    const buf = Buffer.allocUnsafe(readLen);
    fd = openSync(filePath, 'r');
    const bytesRead = readSync(fd, buf, 0, readLen, start);
    let text = buf.subarray(0, bytesRead).toString('utf-8');
    if (start > 0) {
      const nl = text.indexOf('\n');
      if (nl !== -1) text = text.slice(nl + 1);
    }
    return text;
  } catch {
    return '';
  } finally {
    if (fd !== undefined) {
      try { closeSync(fd); } catch {}
    }
  }
}

/**
 * 解析 transcript 单条 JSON 行，兼容不同包装结构提取 plannerResponse。
 * @param {any} row
 * @returns {any|null}
 */
function extractPlannerResponse(row) {
  if (!row || typeof row !== 'object') return null;
  if (row.plannerResponse && typeof row.plannerResponse === 'object') return row.plannerResponse;
  if (row.type === 'CORTEX_STEP_TYPE_PLANNER_RESPONSE' || row.type === 'PLANNER_RESPONSE' || row.planner_response) {
    return row.planner_response || row;
  }
  if (
    row.model &&
    (row.toolCalls ||
      row.tool_calls ||
      row.thinking !== undefined ||
      row.content !== undefined ||
      row.response !== undefined ||
      row.text !== undefined)
  ) {
    return row;
  }
  return null;
}

/**
 * 解析 transcript 单条 JSON 行中的工具调用列表。
 * @param {any} pr
 * @returns {string[]}
 */
function extractToolNames(pr) {
  const list = Array.isArray(pr?.toolCalls)
    ? pr.toolCalls
    : Array.isArray(pr?.tool_calls)
      ? pr.tool_calls
      : [];
  const names = [];
  for (const tc of list) {
    if (!tc || typeof tc !== 'object') continue;
    const n = tc.name || tc.tool_name || tc.toolName || tc.function?.name || '';
    if (n) names.push(String(n));
  }
  return names;
}

/**
 * 推导当前处于 Planner 还是 Executor 阶段。
 * 优先级：最新模型为 carbon/neon 且最近出现过 enter_plan_mode 且未 exit，或模型明确含 planner；
 * 若出现过 exit_plan_mode 且仍在执行期、或使用 hydrogen 执行模型，则判定 executor。
 * @param {Array<{model:string, tools:string[]}>} recentResponses 从旧到新排列
 * @param {boolean} isActive
 * @returns {'planner'|'executor'|'idle'}
 */
function inferPhase(recentResponses, isActive) {
  if (!isActive || recentResponses.length === 0) return 'idle';
  let planSignal = null;
  for (const item of recentResponses) {
    for (const t of item.tools) {
      const nt = normalizeToolName(t);
      if (nt === 'enter_plan_mode') planSignal = 'planner';
      else if (nt === 'exit_plan_mode') planSignal = 'executor';
    }
  }
  const latest = recentResponses[recentResponses.length - 1];
  const role = classifyModelRole(latest.model);
  if (planSignal === 'planner') return 'planner';
  if (role === 'hydrogen') return 'executor';
  if (planSignal === 'executor') return 'executor';
  if (role === 'neon' || role === 'carbon') return 'planner';
  return 'executor';
}

/**
 * 从单条 transcript 记录中识别真实的对话模型 API 限流/配额耗尽信号。
 * 严格排除普通工具/生图/MCP/钩子报错（`type === 'GENERIC'`），杜绝把非对话配额报错误判成模型额度告急。
 * @param {any} row
 * @returns {{ state: 'low'|'reset'|'none', resetAfterMs: number }}
 */
export function detectTranscriptQuotaSignal(row) {
  if (!row || typeof row !== 'object') return { state: 'none', resetAfterMs: 0 };
  const rowType = String(row.type || '').toUpperCase();
  const hasExplicitQuotaField = Boolean(row.quota || row.rateLimit);
  const isModelErrorRow = rowType === 'ERROR_MESSAGE' || rowType === 'API_ERROR' || rowType === 'QUOTA_ERROR' || (!rowType && Boolean(row.error));
  if (!hasExplicitQuotaField && !isModelErrorRow) {
    return { state: 'none', resetAfterMs: 0 };
  }

  const errRawStr = [
    typeof row.error === 'string' ? row.error : (row.error ? JSON.stringify(row.error) : ''),
    typeof row.quota === 'string' ? row.quota : (row.quota ? JSON.stringify(row.quota) : ''),
    typeof row.rateLimit === 'string' ? row.rateLimit : (row.rateLimit ? JSON.stringify(row.rateLimit) : ''),
    typeof row.content === 'string' && isModelErrorRow ? row.content : '',
  ].filter(Boolean).join(' ');

  if (!errRawStr) return { state: 'none', resetAfterMs: 0 };

  // 排除明确属于外部工具/图片生成/预检查钩子的干扰报错
  if (/image\s+generation\s+quota|pre-tool\s+hook|agy-dart\s+protection|exceeding\s+the\s+\d+\s*kb\s+context\s+limit/i.test(errRawStr)) {
    return { state: 'none', resetAfterMs: 0 };
  }

  if (/quota[_\s-]?reset|quota[_\s-]?restored/i.test(errRawStr)) {
    return { state: 'reset', resetAfterMs: 0 };
  }

  const isRealQuotaHit =
    /resource[_\s-]?exhausted|exhausted\s+your\s+capacity|model\s+quota|quota\s*(?:exceeded|limit|exhausted|depleted)|(?:http|code|status)\s*[:=]?\s*429\b|\b429\b.*(?:quota|rate|limit|exhausted|capacity)|rate[_\s-]?limit.*(?:exceeded|reached|429|model|quota)|(?:weekly|5[\s-]?hour)\s+limit\s+(?:reached|exceeded)/i.test(errRawStr) ||
    (hasExplicitQuotaField && /quota|rate[_\s-]?limit|exhausted|low|429/i.test(errRawStr));

  if (isRealQuotaHit) {
    return {
      state: 'low',
      resetAfterMs: parseQuotaResetDurationMs(errRawStr),
    };
  }
  return { state: 'none', resetAfterMs: 0 };
}

/**
 * 判定单条 transcript 记录是否包含工具执行失败/错误信号。
 * @param {any} row
 */
function detectRowError(row) {
  if (!row || typeof row !== 'object') return false;
  if (row.isError === true || row.is_error === true || row.status === 'ERROR') return true;
  const errObj = row.error || row.toolResponse?.error || row.tool_response?.error || row.runCommand?.error;
  if (errObj) return true;
  const out = String(
    row.runCommand?.commandOutput ||
    row.runCommand?.output ||
    row.toolResponse?.output ||
    row.toolResponse?.content ||
    ''
  );
  if (/Command exited with code [1-9]\d*/i.test(out)) return true;
  if (/Encountered error in tool execution/i.test(out)) return true;
  return false;
}

/**
 * 解析 transcript.jsonl 尾部并缓存与时间无关的结构化摘要（按 filePath + mtimeMs + size 命中）。
 * @param {string} logPath
 * @param {number} mtimeMs
 * @param {number} size
 * @returns {object|null}
 */
function getParsedTranscriptCached(logPath, mtimeMs, size) {
  const cached = transcriptParseCache.get(logPath);
  if (cached && cached.mtimeMs === mtimeMs && cached.size === size) {
    return cached.parsed;
  }

  const tailText = readTailUtf8(logPath, TAIL_BYTES, size);
  if (!tailText) return null;

  const lines = tailText.split(/\r?\n/).filter(Boolean);
  const parsedResponses = [];
  let latestTimestampMs = mtimeMs;
  let lastErrorSeq = '';
  let lastErrorLineIdx = -1;
  let turnCompletedAtMs = 0;
  let quotaState = 'ok';
  let quotaSource = 'none';
  let quotaResetAtMs = 0;
  let quotaErrorLineIdx = -1;
  let quotaErrorTsMs = 0;
  let quotaErrorGroup = '';
  let contextTokens = 0;
  let contextLimit = 0;
  let tokenRatio = 0;
  let lastModelSeen = '';
  let lastCheckpointStep = 0;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    let obj;
    try {
      obj = JSON.parse(line);
    } catch {
      continue;
    }
    const tsRawAll = obj.createdAt || obj.created_at || obj.timestamp || obj.metadata?.createdAt;
    const parsedTsAll = tsRawAll ? Date.parse(tsRawAll) : NaN;
    if (Number.isFinite(parsedTsAll)) {
      latestTimestampMs = Math.max(latestTimestampMs, parsedTsAll);
    }

    const rowTypeUpper = String(obj.type || '').toUpperCase();
    const rowModelStr = String(obj.model || obj.modelName || obj.model_name || obj.plannerResponse?.model || '');
    if (rowModelStr) lastModelSeen = rowModelStr;

    // 发生 CHECKPOINT（自动压缩或 /compact）后，旧上下文已被清空，重置此前记录的 token 占用
    if (rowTypeUpper === 'CHECKPOINT') {
      lastCheckpointStep = Number(obj.step_index ?? obj.stepIndex ?? i) || i;
      contextTokens = 0;
      tokenRatio = 0;
    }

    const qSig = detectTranscriptQuotaSignal(obj);
    if (qSig.state === 'low') {
      quotaState = 'low';
      quotaSource = 'transcript-error';
      quotaErrorLineIdx = i;
      quotaErrorTsMs = Number.isFinite(parsedTsAll) ? parsedTsAll : mtimeMs;
      quotaErrorGroup = resolveModelQuotaGroup(rowModelStr || lastModelSeen);
      quotaResetAtMs = qSig.resetAfterMs > 0 ? quotaErrorTsMs + qSig.resetAfterMs : 0;
    } else if (qSig.state === 'reset') {
      quotaState = 'reset';
      quotaSource = 'transcript-error';
      quotaResetAtMs = 0;
    }

    // 精准提取真实上下文 Token 占用：优先 Antigravity 原生顶层 input_tokens + cache_read_tokens，其次兼容 usageMetadata
    if (rowTypeUpper !== 'CHECKPOINT') {
      const hasDirectTokens =
        obj.input_tokens !== undefined ||
        obj.cache_read_tokens !== undefined ||
        obj.plannerResponse?.input_tokens !== undefined;
      if (hasDirectTokens) {
        const inTok = Number(obj.input_tokens ?? obj.plannerResponse?.input_tokens ?? 0) || 0;
        const cacheTok = Number(obj.cache_read_tokens ?? obj.plannerResponse?.cache_read_tokens ?? 0) || 0;
        const totalIn = inTok + cacheTok;
        if (totalIn > 0) {
          const effLimit = resolveModelContextLimit(rowModelStr || lastModelSeen);
          contextTokens = totalIn;
          contextLimit = effLimit;
          tokenRatio = Math.min(1, totalIn / effLimit);
        }
      } else {
        const usage = obj.usageMetadata || obj.usage || obj.plannerResponse?.usageMetadata;
        if (usage && typeof usage === 'object') {
          const promptTok = Number(usage.promptTokenCount || usage.inputTokens || 0) || 0;
          const cachedTok = Number(usage.cachedContentTokenCount || usage.cacheReadTokens || 0) || 0;
          const totalTok = promptTok > 0
            ? (promptTok + (usage.promptTokenCount ? 0 : cachedTok))
            : Number(usage.totalTokenCount || usage.totalTokens || 0);
          const limitTok = Number(usage.maxTokens || usage.contextWindow || resolveModelContextLimit(rowModelStr || lastModelSeen));
          if (totalTok > 0 && limitTok > 0) {
            contextTokens = totalTok;
            contextLimit = limitTok;
            tokenRatio = Math.min(1, totalTok / limitTok);
          }
        }
      }
    }
    if (detectRowError(obj)) {
      lastErrorLineIdx = i;
      lastErrorSeq = String(obj.step_index ?? obj.stepIndex ?? (Number.isFinite(parsedTsAll) ? parsedTsAll : i));
    }
    const pr = extractPlannerResponse(obj);
    if (!pr) continue;
    const prModel = String(pr.model || pr.modelName || pr.model_name || lastModelSeen || '');
    if (prModel) lastModelSeen = prModel;
    const tools = extractToolNames(pr);
    const tsRaw = pr.createdAt || pr.created_at || tsRawAll;
    const parsedTs = tsRaw ? Date.parse(tsRaw) : NaN;
    if (Number.isFinite(parsedTs)) {
      latestTimestampMs = Math.max(latestTimestampMs, parsedTs);
    }
    const hasFinalText = Boolean(tools.length === 0 && (pr.response || pr.text || pr.content));
    if (hasFinalText) {
      turnCompletedAtMs = Number.isFinite(parsedTs) ? parsedTs : mtimeMs;
    }

    // 若限流之后同模型组重新产生了正常 PLANNER_RESPONSE，自动解除 'low' 黏死
    if (quotaState === 'low' && quotaErrorLineIdx >= 0 && i > quotaErrorLineIdx) {
      const prGroup = resolveModelQuotaGroup(prModel);
      if (!quotaErrorGroup || prGroup === quotaErrorGroup) {
        const prTs = Number.isFinite(parsedTs) ? parsedTs : mtimeMs;
        if ((quotaResetAtMs > 0 && prTs >= quotaResetAtMs) || (quotaErrorTsMs > 0 && prTs - quotaErrorTsMs >= 600_000)) {
          quotaState = 'reset';
          quotaSource = 'transcript-error';
        } else {
          quotaState = 'ok';
          quotaSource = 'transcript-recovered';
        }
        quotaResetAtMs = 0;
      }
    }

    parsedResponses.push({
      model: prModel,
      thinking: Boolean(pr.thinking && String(pr.thinking).trim().length > 0),
      tools,
      hasFinalText,
      lineIdx: i,
      tsMs: Number.isFinite(parsedTs) ? parsedTs : mtimeMs,
    });
  }

  const parsed = {
    recent: parsedResponses.slice(-10),
    lineCount: lines.length,
    latestTimestampMs,
    lastErrorSeq,
    lastErrorLineIdx,
    turnCompletedAtMs,
    quotaState,
    quotaSource,
    quotaResetAtMs,
    quotaErrorGroup,
    contextTokens,
    contextLimit,
    tokenRatio,
    lastCheckpointStep,
  };
  transcriptParseCache.set(logPath, { mtimeMs, size, parsed });
  trimMapCache(transcriptParseCache, MAX_TRANSCRIPT_CACHE);
  return parsed;
}

/**
 * 解析单个会话目录下的 `.system_generated/logs/transcript.jsonl` 实时活动状态。
 * @param {string} convDir
 * @param {number} [nowMs]
 * @param {number} [activeWindowMs]
 * @returns {object|null}
 */
export function readConversationLiveActivity(
  convDir,
  nowMs = Date.now(),
  activeWindowMs = DEFAULT_ACTIVE_WINDOW_MS
) {
  if (!convDir) return null;
  const logPath = join(convDir, '.system_generated', 'logs', 'transcript.jsonl');

  let mtimeMs = 0;
  let size = 0;
  try {
    const st = statSync(logPath);
    if (!st.isFile() || st.size === 0) return null;
    mtimeMs = st.mtimeMs;
    size = st.size;
  } catch {
    return null;
  }

  const parsed = getParsedTranscriptCached(logPath, mtimeMs, size);
  if (!parsed) return null;

  const {
    recent,
    lineCount,
    latestTimestampMs,
    lastErrorSeq,
    lastErrorLineIdx,
    turnCompletedAtMs,
    quotaResetAtMs,
    quotaErrorGroup,
    contextTokens,
    contextLimit,
    tokenRatio,
    lastCheckpointStep,
  } = parsed;
  let quotaState = parsed.quotaState;
  let quotaSource = parsed.quotaSource;

  const latest = recent[recent.length - 1] || {
    model: 'gemini-4-neon',
    thinking: true,
    tools: [],
    hasFinalText: false,
    lineIdx: -1,
    tsMs: mtimeMs,
  };
  const updatedAt = Math.max(mtimeMs, latestTimestampMs);
  const ageMs = Math.max(0, nowMs - updatedAt);
  const active = ageMs <= activeWindowMs;
  const lastTool = active && latest.tools.length ? latest.tools[latest.tools.length - 1] : '';
  const role = classifyModelRole(latest.model);
  const action = classifyToolAction(lastTool, latest.thinking, active);
  const phase = inferPhase(recent, active);
  const conversationId = convDir.replace(/[/\\]+$/, '').split(/[/\\]/).pop() || '';
  const hasError = lastErrorLineIdx >= 0 && lastErrorLineIdx >= Math.max(0, lineCount - 6);
  const hasAskQuestion = action === 'asking' || latest.tools.some((t) => /ask_question/i.test(t));

  let thinkingStartedAtMs = 0;
  if (active && action === 'thinking') {
    for (let j = recent.length - 1; j >= 0; j--) {
      if (recent[j].thinking && recent[j].tools.length === 0) {
        thinkingStartedAtMs = recent[j].tsMs || updatedAt;
      } else {
        break;
      }
    }
  }
  const thinkingDurationMs = thinkingStartedAtMs > 0 ? Math.max(0, nowMs - thinkingStartedAtMs) : 0;
  // 若 429 给出的重置倒计时已到点，自动翻转为 reset
  if (quotaState === 'low' && quotaResetAtMs > 0 && nowMs >= quotaResetAtMs) {
    quotaState = 'reset';
    quotaSource = 'transcript-error';
  }
  const activeModelName = latest.model || 'gemini-4-neon';
  const quotaGroup = quotaState === 'low' && quotaErrorGroup
    ? quotaErrorGroup
    : resolveModelQuotaGroup(activeModelName);
  const normalizedTokenRatio = Number(Math.max(0, Math.min(1, tokenRatio)).toFixed(2));
  const resolvedContextLimit = contextLimit || resolveModelContextLimit(activeModelName);
  const turnSignature = turnCompletedAtMs > 0 ? `${conversationId}:${turnCompletedAtMs}` : '';

  return {
    conversationId,
    updatedAt: new Date(updatedAt).toISOString(),
    ageMs,
    active,
    phase,
    phaseLabel: PHASE_LABELS[phase] || PHASE_LABELS.idle,
    model: activeModelName,
    role,
    action,
    actionLabel: ACTION_LABELS[action] || ACTION_LABELS.thinking,
    lastTool,
    hasError,
    errorSeq: hasError ? lastErrorSeq : '',
    hasAskQuestion,
    thinkingStartedAt: thinkingStartedAtMs > 0 ? new Date(thinkingStartedAtMs).toISOString() : '',
    thinkingDurationMs,
    contextTokens,
    contextLimit: resolvedContextLimit,
    tokenRatio: normalizedTokenRatio,
    contextRatio: normalizedTokenRatio,
    checkpointStep: lastCheckpointStep,
    quotaGroup,
    quotaState,
    quotaSource,
    quotaResetAt: quotaResetAtMs > 0 ? new Date(quotaResetAtMs).toISOString() : '',
    turnSignature,
    turnCompleted: Boolean(latest.hasFinalText),
    turnCompletedAt: turnCompletedAtMs > 0 ? new Date(turnCompletedAtMs).toISOString() : '',
    spriteFile: resolveSpriteFile(role, action),
  };
}

/**
 * 获取 brain/ 目录下的近期会话候选列表（带 2s 短 TTL + 目录 mtime 失效 + 热会话实时重探测）。
 * @param {string} brainDir
 * @returns {Array<{ convDir: string, logPath: string, mtimeMs: number }>}
 */
function listBrainCandidatesCached(brainDir) {
  let dirMtimeMs = 0;
  try {
    dirMtimeMs = statSync(brainDir).mtimeMs;
  } catch {
    brainDirCache.delete(brainDir);
    return [];
  }

  const wallNow = Date.now();
  const cached = brainDirCache.get(brainDir);
  if (cached && cached.dirMtimeMs === dirMtimeMs && wallNow - cached.scannedAt < BRAIN_DIR_CACHE_TTL_MS) {
    // 热候选快速刷新 stat，确保当前活跃会话零延迟感知最新写入，同时跳过数百历史目录遍历
    const refreshed = [];
    for (let i = 0; i < Math.min(6, cached.candidates.length); i++) {
      const item = cached.candidates[i];
      try {
        const st = statSync(item.logPath);
        refreshed.push({ convDir: item.convDir, logPath: item.logPath, mtimeMs: st.mtimeMs });
      } catch {
        continue;
      }
    }
    refreshed.sort((a, b) => b.mtimeMs - a.mtimeMs);
    return refreshed;
  }

  let entries;
  try {
    entries = readdirSync(brainDir, { withFileTypes: true });
  } catch {
    return [];
  }
  const candidates = [];
  for (const ent of entries) {
    if (!ent.isDirectory()) continue;
    const convDir = join(brainDir, ent.name);
    const logPath = join(convDir, '.system_generated', 'logs', 'transcript.jsonl');
    try {
      const st = statSync(logPath);
      if (st.isFile()) {
        candidates.push({ convDir, logPath, mtimeMs: st.mtimeMs });
      }
    } catch {
      continue;
    }
  }
  candidates.sort((a, b) => b.mtimeMs - a.mtimeMs);
  brainDirCache.set(brainDir, { scannedAt: wallNow, dirMtimeMs, candidates });
  trimMapCache(brainDirCache, MAX_BRAIN_DIR_CACHE);
  return candidates.slice(0, 6);
}

/**
 * 扫描多个 appDataDir 中的 brain 会话，优先锁定指定 conversationId，否则找出最近更新的活跃会话状态。
 * @param {string[]} appDataDirs
 * @param {number} [nowMs]
 * @param {number} [activeWindowMs]
 * @param {string} [preferredConversationId]
 * @returns {object|null}
 */
export function findActiveConversationActivity(
  appDataDirs = [],
  nowMs = Date.now(),
  activeWindowMs = DEFAULT_ACTIVE_WINDOW_MS,
  preferredConversationId = ''
) {
  const cleanPreferred = String(preferredConversationId || '').trim();
  if (cleanPreferred && /^[0-9a-f-]{8,}$/i.test(cleanPreferred)) {
    for (const appDir of appDataDirs) {
      if (!appDir) continue;
      const directDir = join(appDir, 'brain', cleanPreferred);
      if (existsSync(directDir)) {
        const directInfo = readConversationLiveActivity(directDir, nowMs, activeWindowMs);
        if (directInfo) return directInfo;
      }
    }
  }

  let best = null;
  for (const appDir of appDataDirs) {
    if (!appDir) continue;
    const brainDir = join(appDir, 'brain');
    const topCandidates = listBrainCandidatesCached(brainDir);
    for (const item of topCandidates) {
      const info = readConversationLiveActivity(item.convDir, nowMs, activeWindowMs);
      if (!info) continue;
      if (!best || Date.parse(info.updatedAt) > Date.parse(best.updatedAt)) {
        best = info;
      }
      break;
    }
  }
  return best;
}

/**
 * 从成员文本（任务摘要 / note）做降级动作推断。
 * @param {any} member
 * @returns {'thinking'|'reading'|'editing'|'running'|'asking'|'idle'}
 */
function inferActionFromMemberText(member) {
  const status = String(member?.status || '').toLowerCase();
  if (status === 'waiting' || status === 'stopped' || status === 'killed') return 'idle';
  const text = `${member?.currentTask || ''} ${member?.note || ''}`.toLowerCase();
  if (/ask_question|等待|确认|请示|clarif/.test(text)) return 'asking';
  if (/npm test|cargo test|run_command|run_checks|构建|测试|运行|shell|exec/.test(text)) return 'running';
  if (/write|edit|apply_edits|修改|编写|重构|修复|补全|fix/.test(text)) return 'editing';
  if (/read|inspect|audit|scout|wiki|search|查阅|侦察|审查|分析/.test(text)) return 'reading';
  return 'thinking';
}

/**
 * 为 Swarm 快照成员数组注入实时 role、action、actionLabel、phase 与 lastTool 字段。
 * @param {any} snapshot
 * @param {string[]} [appDataDirs]
 * @param {number} [nowMs]
 * @returns {any}
 */
export function enrichSwarmMembersWithActivity(snapshot, appDataDirs = [], nowMs = Date.now()) {
  if (!snapshot || !Array.isArray(snapshot.members)) return snapshot;
  const enrichedMembers = snapshot.members.map((member) => {
    const role = member.role === 'coordinator' || member.agent === 'coordinator'
      ? classifyModelRole(member.model || 'gemini-4-neon')
      : classifyModelRole(member.model || member.agent || '');

    let live = null;
    if (member.conversationId) {
      for (const appDir of appDataDirs) {
        const convDir = join(appDir, 'brain', String(member.conversationId));
        if (existsSync(convDir)) {
          live = readConversationLiveActivity(convDir, nowMs);
          if (live) break;
        }
      }
    }

    const action = live?.action || member.action || inferActionFromMemberText(member);
    const phase = live?.phase || (member.agent === 'coordinator' ? 'planner' : action === 'idle' ? 'idle' : 'executor');
    return {
      ...member,
      geminekoRole: role,
      action,
      actionLabel: ACTION_LABELS[action] || ACTION_LABELS.thinking,
      phase,
      phaseLabel: PHASE_LABELS[phase] || PHASE_LABELS.idle,
      lastTool: live?.lastTool || member.lastTool || '',
      spriteFile: resolveSpriteFile(role, action),
    };
  });

  return {
    ...snapshot,
    members: enrichedMembers,
  };
}
