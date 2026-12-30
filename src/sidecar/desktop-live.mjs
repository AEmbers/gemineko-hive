/**
 * @file Gemineko Hive · L1 桌面原生会话直连服务（零外部依赖）。
 * 负责：
 * 1. 安全解析并零 shell 注入拉起官方 `agentapi`（环境变量优先，Windows 回退解析 `agentapi.bat`）；
 * 2. 经 `ANTIGRAVITY_LS_ADDRESS` + `x-antigravity-csrf-token` 对接 `product.v1.ConversationService`（Token 严格脱敏）；
 * 3. 解析 `transcript.jsonl` 四类核心对话条目并过滤内部系统/SDK 噪声；
 * 4. 提供带增量字节偏移读取与连接池/句柄清理保护的 SSE 实时流；
 * 5. 提供 6 个 `/api/mobile/desktop/*` 端点处理与 `/api/mobile/status` 摘要构建。
 */

import { spawn as spawnChild } from 'node:child_process';
import { randomBytes, randomUUID } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { StringDecoder } from 'node:string_decoder';
import { resolveOptionTargetIndices } from '../cdp/ask-question-driver.mjs';
import { discoverLiveHubDaemon } from '../telemetry/ls-quota-poller.mjs';
import { parseDurationMs } from '../telemetry/ls-context-inspector.mjs';
import {
  SPEED_SAMPLE_MAX_TOK_PER_SEC,
  extractNormalizedTools,
  extractRowTokenUsage,
  extractSubagentRefsFromRow,
  isReasonableSpeedSample,
  parseTranscriptFile,
} from '../telemetry/telemetry-aggregator.mjs';

export const CONVERSATION_ID_RE = /^[a-zA-Z0-9][a-zA-Z0-9_-]{7,79}$/;
export const PROJECT_ID_RE = /^[a-zA-Z0-9][a-zA-Z0-9_-]{2,79}$/;
export const BUILTIN_PROJECT_IDS = new Set(['outside-of-project', 'default-cli-project']);
export const MODEL_ID_RE = /^[a-zA-Z0-9._-]{2,64}$/;
export const MAX_MESSAGE_BYTES = 65_536;
export const MAX_DESKTOP_BODY_BYTES = 68 * 1024;
export const MAX_WORKSPACE_BODY_BYTES = 16 * 1024;
export const MAX_WORKSPACE_NAME_CHARS = 80;
export const MAX_TITLE_CHARS = 120;
export const TOOL_SUMMARY_MAX_CHARS = 600;
export const DEFAULT_CONVERSATION_SERVICE_TIMEOUT_MS = 15_000;
export const DEFAULT_CAPABILITIES_PROBE_TIMEOUT_MS = 2_500;
export const DEFAULT_AGENTAPI_TIMEOUT_MS = 15_000;
export const DEFAULT_TRANSCRIPT_POLL_MS = 200;
export const DEFAULT_STATUS_CACHE_TTL_MS = 5_000;
export const DEFAULT_ASK_ANSWER_TIMEOUT_MS = 4_000;
export const DEFAULT_ASK_TRAJECTORY_TIMEOUT_MS = 15_000;
export const DEFAULT_SIDE_QUESTION_TIMEOUT_MS = 90_000;
export const DEFAULT_SIDE_QUESTION_POLL_MS = 350;
export const DEFAULT_SIDE_QUESTION_MAX_PROMPT_CHARS = 12_000;
export const SIDE_QUESTION_INTERNAL_TAG = 'gemineko-side-question';
export const MAX_ASK_ANSWERS = 12;
export const MAX_ASK_LABELS_PER_QUESTION = 20;
export const MAX_ASK_LABEL_CHARS = 500;
export const MAX_ASK_CUSTOM_TEXT_CHARS = 4_000;
export const ASK_REQUEST_ID_RE = /^[a-zA-Z0-9][a-zA-Z0-9._:-]{1,95}$/;
export const MAX_AGENTAPI_OUTPUT_BYTES = 1024 * 1024;

/**
 * 校验并规范化手机端提交的 `POST /api/mobile/desktop/sessions/:id/ask-question-answer` 请求体。
 * @param {any} body
 * @param {() => string} [uuidFn]
 * @returns {{ ok: true, requestId: string, action: 'submit'|'skip', answers: Array<{ questionIndex: number, question: string, selectedIndices: number[], selectedLabels: string[], customText: string }> } | { ok: false, error: string }}
 */
export function validateAskQuestionAnswerBody(body, uuidFn = randomUUID) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { ok: false, error: 'invalid_ask_answer_body' };
  }
  const rawAction = body.action === undefined || body.action === null || body.action === ''
    ? 'submit'
    : String(body.action).trim().toLowerCase();
  if (rawAction !== 'submit' && rawAction !== 'skip') {
    return { ok: false, error: 'invalid_ask_action' };
  }

  let requestId = '';
  if (body.requestId !== undefined && body.requestId !== null && String(body.requestId).trim() !== '') {
    const candidate = String(body.requestId).trim();
    if (!ASK_REQUEST_ID_RE.test(candidate)) {
      return { ok: false, error: 'invalid_ask_request_id' };
    }
    requestId = candidate;
  } else {
    requestId = `ask-ans-${uuidFn()}`;
  }

  if (rawAction === 'skip') {
    return { ok: true, requestId, action: 'skip', answers: [] };
  }

  if (!Array.isArray(body.answers) || body.answers.length === 0 || body.answers.length > MAX_ASK_ANSWERS) {
    return { ok: false, error: 'invalid_ask_answers' };
  }

  const normalizedAnswers = [];
  for (let i = 0; i < body.answers.length; i += 1) {
    const item = body.answers[i];
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      return { ok: false, error: 'invalid_ask_answer_item' };
    }
    const qIdx = item.questionIndex === undefined || item.questionIndex === null
      ? i
      : Number(item.questionIndex);
    if (!Number.isInteger(qIdx) || qIdx < 0 || qIdx >= MAX_ASK_ANSWERS) {
      return { ok: false, error: 'invalid_ask_question_index' };
    }
    const question = typeof item.question === 'string' ? item.question.trim().slice(0, 1000) : '';

    const rawLabels = item.selectedLabels === undefined ? [] : item.selectedLabels;
    if (!Array.isArray(rawLabels) || rawLabels.length > MAX_ASK_LABELS_PER_QUESTION) {
      return { ok: false, error: 'invalid_ask_selected_labels' };
    }
    const selectedLabels = [];
    for (const lbl of rawLabels) {
      if (typeof lbl !== 'string') {
        return { ok: false, error: 'invalid_ask_selected_labels' };
      }
      const trimmed = lbl.trim();
      if (!trimmed) continue;
      if (trimmed.length > MAX_ASK_LABEL_CHARS) {
        return { ok: false, error: 'ask_label_too_long' };
      }
      selectedLabels.push(trimmed);
    }

    const rawIndices = item.selectedIndices === undefined ? [] : item.selectedIndices;
    if (!Array.isArray(rawIndices) || rawIndices.length > MAX_ASK_LABELS_PER_QUESTION) {
      return { ok: false, error: 'invalid_ask_selected_indices' };
    }
    const selectedIndices = [];
    for (const rawIdx of rawIndices) {
      const idx = Number(rawIdx);
      if (!Number.isInteger(idx) || idx < 0 || idx > 64) {
        return { ok: false, error: 'invalid_ask_selected_indices' };
      }
      if (!selectedIndices.includes(idx)) selectedIndices.push(idx);
    }

    const rawCustom = item.customText === undefined || item.customText === null ? '' : item.customText;
    if (typeof rawCustom !== 'string') {
      return { ok: false, error: 'invalid_ask_custom_text' };
    }
    const customText = rawCustom.trim();
    if (customText.length > MAX_ASK_CUSTOM_TEXT_CHARS) {
      return { ok: false, error: 'ask_custom_text_too_long' };
    }

    if (selectedLabels.length === 0 && selectedIndices.length === 0 && !customText) {
      return { ok: false, error: 'empty_ask_answer_selection' };
    }

    normalizedAnswers.push({
      questionIndex: qIdx,
      question,
      selectedIndices,
      selectedLabels,
      customText,
    });
  }

  return {
    ok: true,
    requestId,
    action: 'submit',
    answers: normalizedAnswers,
  };
}

/**
 * 校验并规范化手机端提交的会话更新（重命名 / 归档）请求体：
 * `POST /api/mobile/desktop/sessions/:id/update` 与 `PATCH /api/mobile/desktop/sessions/:id`。
 * @param {any} body
 * @returns {{ ok: true, annotations: { title?: string, archived?: boolean }, title?: string, archived?: boolean } | { ok: false, error: 'invalid_title' | 'invalid_archived' | 'empty_annotations' }}
 */
export function validateDesktopSessionUpdatePayload(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { ok: false, error: 'empty_annotations' };
  }
  const hasOwn = Object.prototype.hasOwnProperty;
  const hasTitle = hasOwn.call(body, 'title') && body.title !== undefined;
  const hasArchived = hasOwn.call(body, 'archived') && body.archived !== undefined;
  if (!hasTitle && !hasArchived) {
    return { ok: false, error: 'empty_annotations' };
  }

  const annotations = {};
  if (hasTitle) {
    if (typeof body.title !== 'string') {
      return { ok: false, error: 'invalid_title' };
    }
    const trimmed = body.title.trim();
    const charCount = Array.from(trimmed).length;
    if (charCount < 1 || charCount > MAX_TITLE_CHARS) {
      return { ok: false, error: 'invalid_title' };
    }
    annotations.title = trimmed;
  }

  if (hasArchived) {
    if (typeof body.archived !== 'boolean') {
      return { ok: false, error: 'invalid_archived' };
    }
    annotations.archived = body.archived;
  }

  return {
    ok: true,
    annotations,
    ...(hasTitle ? { title: annotations.title } : {}),
    ...(hasArchived ? { archived: annotations.archived } : {}),
  };
}

/**
 * 校验对话 ID 是否合法（仅允许 8~80 位字母数字及 _-，彻底杜绝路径穿越）。
 * @param {string} rawId
 * @returns {boolean}
 */
export function isValidConversationId(rawId) {
  return typeof rawId === 'string' && CONVERSATION_ID_RE.test(rawId);
}

/**
 * 校验工作区项目 ID 是否合法（3~80 位字母数字及 _-，彻底杜绝路径穿越）。
 * @param {string} rawId
 * @returns {boolean}
 */
export function isValidProjectId(rawId) {
  return typeof rawId === 'string' && PROJECT_ID_RE.test(rawId);
}

/**
 * 将桌面端 `file://` URI 解码为人类可读的规范路径：
 * - `file:///d%3A/dev/Gemineko%20app` -> `D:/dev/Gemineko app`
 * - `file:///home/user/my%20proj` -> `/home/user/my proj`
 * 非法或非 `file://` URI 返回空字符串。
 * @param {string} uri
 * @returns {string}
 */
export function fileUriToReadablePath(uri) {
  if (typeof uri !== 'string') return '';
  let raw = uri.trim();
  if (!raw || /[\0\r\n]/.test(raw) || !/^file:\/\//i.test(raw)) return '';

  const localhostMatch = /^file:\/\/localhost(\/.*)$/i.exec(raw);
  const tripleSlashMatch = /^file:\/\/\/(.*)$/i.exec(raw);
  const driveMatch = /^file:\/\/([a-zA-Z]:[\\/].*)$/i.exec(raw);
  if (localhostMatch) {
    raw = localhostMatch[1];
  } else if (tripleSlashMatch) {
    raw = `/${tripleSlashMatch[1]}`;
  } else if (driveMatch) {
    raw = driveMatch[1];
  } else {
    return '';
  }

  raw = raw.replace(/(?:%[0-9a-fA-F]{2})+/g, (seq) => {
    try {
      return decodeURIComponent(seq);
    } catch {
      return seq;
    }
  });

  if (/[\0\r\n]/.test(raw)) return '';
  raw = raw.replace(/\\/g, '/').replace(/\/+/g, '/');
  if (/^\/[a-zA-Z]:(?:\/|$)/.test(raw)) {
    raw = raw.slice(1);
  }

  const winMatch = /^([a-zA-Z]):(\/.*)?$/.exec(raw);
  if (winMatch) {
    const drive = winMatch[1].toUpperCase();
    let rest = winMatch[2] || '/';
    if (rest.length > 1) {
      rest = rest.replace(/\/+$/, '');
    }
    return `${drive}:${rest}`;
  }

  if (!raw.startsWith('/')) return '';
  return raw.length > 1 ? raw.replace(/\/+$/, '') : '/';
}

/**
 * 将本地绝对路径编码为桌面端标准 `folderUri`（如 `file:///d%3A/dev/my-proj`）。
 * @param {string} resolvedPath
 * @returns {string}
 */
export function readablePathToFileUri(resolvedPath) {
  const norm = String(resolvedPath || '').trim().replace(/\\/g, '/').replace(/\/+/g, '/');
  const winMatch = /^([a-zA-Z]):(\/.*)?$/.exec(norm);
  if (winMatch) {
    const drive = winMatch[1].toLowerCase();
    const rest = (winMatch[2] || '/').replace(/\/+$/, '');
    if (!rest || rest === '/') {
      return `file:///${drive}%3A/`;
    }
    const encoded = rest
      .split('/')
      .filter(Boolean)
      .map((seg) => encodeURIComponent(seg))
      .join('/');
    return `file:///${drive}%3A/${encoded}`;
  }
  const cleanPosix = norm.replace(/\/+$/, '');
  if (!cleanPosix || cleanPosix === '/') {
    return 'file:///';
  }
  const encoded = cleanPosix
    .split('/')
    .filter(Boolean)
    .map((seg) => encodeURIComponent(seg))
    .join('/');
  return `file:///${encoded}`;
}

/**
 * 对错误/原因字符串做敏感凭据脱敏（严禁泄露 ANTIGRAVITY_CSRF_TOKEN）。
 * @param {unknown} rawText
 * @param {Record<string, string | undefined>} [env]
 * @returns {string}
 */
export function redactSensitiveText(rawText, env = process.env) {
  let out = String(rawText ?? '');
  const csrf = typeof env?.ANTIGRAVITY_CSRF_TOKEN === 'string' ? env.ANTIGRAVITY_CSRF_TOKEN.trim() : '';
  if (csrf && out.includes(csrf)) {
    out = out.split(csrf).join('[REDACTED]');
  }
  return out;
}

const SIDE_QUESTION_SYSTEM_CONSTRAINT =
  '这是针对主会话的只读支线快问（Side Question）。请结合以下主会话近期上下文与支线快问历史，直接简明地回答用户新问题，不要修改文件、不要运行命令或执行任何破坏性操作。';

/**
 * 清洗支线快问上下文或输入文本：剔除控制字符、脱敏常见密钥/Token、折叠超长二进制或 Base64 载荷。
 * @param {unknown} rawText
 * @param {Record<string, string | undefined>} [env]
 * @returns {string}
 */
export function sanitizeSideQuestionText(rawText, env = process.env) {
  let text = String(rawText ?? '');
  if (!text) return '';
  text = redactSensitiveText(text, env);
  text = text.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g, ' ');
  text = text.replace(/data:[^;\s]+;base64,[A-Za-z0-9+/=]{32,}/gi, '[二进制图片/附件载荷已省略]');
  text = text.replace(/[A-Za-z0-9+/=]{240,}/g, '[长编码载荷已省略]');
  text = text.replace(/(Bearer\s+)[A-Za-z0-9._-]{16,}/gi, '$1[REDACTED]');
  text = text.replace(/\b(?:sk-|gh[pousr]_|xox[baprs]-)[A-Za-z0-9_-]{12,}/g, '[REDACTED]');
  return text.trim();
}

function clipTextWithEllipsis(text, limit) {
  if (!text) return '';
  const max = Math.max(0, Math.trunc(limit));
  if (max === 0) return '';
  if (text.length <= max) return text;
  if (max <= 3) return text.slice(0, max);
  return `${text.slice(0, max - 3)}...`;
}

/**
 * 从目标主会话 transcript、支线快问历史与用户新问题安全组装受长度上限约束的只读 Prompt。
 * 保证任何正数 `maxChars` 下输出长度严格不超过 `maxChars`，空问题返回 `''`。
 * @param {Array<any>} transcriptEntries
 * @param {Array<any>} history
 * @param {string} userQuestion
 * @param {number} [maxChars]
 * @param {Record<string, string | undefined>} [env]
 * @returns {string}
 */
export function buildSideQuestionContextPrompt(
  transcriptEntries = [],
  history = [],
  userQuestion = '',
  maxChars = DEFAULT_SIDE_QUESTION_MAX_PROMPT_CHARS,
  env = process.env,
) {
  const safeQuestion = sanitizeSideQuestionText(userQuestion, env);
  if (!safeQuestion) return '';

  const hasExplicitBudget = maxChars !== undefined && maxChars !== null && Number.isFinite(Number(maxChars));
  if (hasExplicitBudget && Math.trunc(Number(maxChars)) <= 0) {
    return '';
  }
  const budget = hasExplicitBudget
    ? Math.trunc(Number(maxChars))
    : DEFAULT_SIDE_QUESTION_MAX_PROMPT_CHARS;

  if (budget < 260) {
    const compact = `[支线快问·只读] ${safeQuestion}`;
    return compact.length <= budget ? compact : clipTextWithEllipsis(compact, budget);
  }

  const questionHeader = '[当前支线快问]\n';
  const maxQuestionLen = Math.max(80, Math.min(safeQuestion.length, Math.floor(budget * 0.45)));
  const clippedQuestion = clipTextWithEllipsis(safeQuestion, maxQuestionLen);
  const questionBlock = `${questionHeader}${clippedQuestion}`;
  const headerBlock = `${SIDE_QUESTION_SYSTEM_CONSTRAINT}\n\n`;
  let remaining = Math.max(0, budget - (headerBlock.length + questionBlock.length));

  // 1. 优先分配给当前会话的支线快问历史（过滤错误提示条目，取最近若干轮）
  const cleanHistory = Array.isArray(history)
    ? history
        .filter((m) => m && typeof m === 'object' && !m.isError)
        .map((m) => ({
          role: m.role === 'user' ? '用户' : '助手',
          text: clipTextWithEllipsis(sanitizeSideQuestionText(m.text, env), 500),
        }))
        .filter((m) => m.text.length > 0)
        .slice(-10)
    : [];

  let historyBlock = '';
  if (cleanHistory.length > 0 && remaining > 40) {
    const historyBudget = Math.min(Math.floor(budget * 0.28), Math.max(0, remaining - 24));
    const historyPrefix = '[支线快问历史]\n';
    const picked = [];
    let used = historyPrefix.length;
    for (let i = cleanHistory.length - 1; i >= 0; i -= 1) {
      const line = `${cleanHistory[i].role}: ${cleanHistory[i].text}\n`;
      if (used + line.length > historyBudget) break;
      picked.unshift(line);
      used += line.length;
    }
    if (picked.length > 0) {
      historyBlock = `${historyPrefix}${picked.join('')}\n`;
      remaining = Math.max(0, remaining - historyBlock.length);
    }
  }

  // 2. 分配剩余预算给目标主会话近期 transcript（倒序挑选最新对话与工具结论）
  const cleanTranscript = Array.isArray(transcriptEntries)
    ? transcriptEntries
        .filter((e) => e && typeof e === 'object')
        .slice(-28)
        .map((e) => {
          const kind = String(e.kind || 'text').toLowerCase();
          const role = e.role === 'user' ? 'user' : 'assistant';
          const perLimit = kind === 'tool' ? 280 : (kind === 'error' ? 220 : 720);
          const cleaned = clipTextWithEllipsis(sanitizeSideQuestionText(e.text, env), perLimit);
          if (!cleaned) return '';
          if (role === 'user') return `主会话-用户: ${cleaned}`;
          if (kind === 'tool') return `主会话-工具结论: ${cleaned}`;
          if (kind === 'error') return `主会话-异常记录: ${cleaned}`;
          return `主会话-助手: ${cleaned}`;
        })
        .filter(Boolean)
    : [];

  let transcriptBlock = '';
  const transcriptPrefix = '[主会话近期上下文]\n';
  if (cleanTranscript.length > 0 && remaining > transcriptPrefix.length + 24) {
    const picked = [];
    let used = transcriptPrefix.length + 1;
    for (let i = cleanTranscript.length - 1; i >= 0; i -= 1) {
      const line = `${cleanTranscript[i]}\n`;
      if (used + line.length > remaining) {
        if (picked.length === 0 && remaining - used > 30) {
          picked.unshift(`${clipTextWithEllipsis(cleanTranscript[i], remaining - used - 1)}\n`);
        }
        break;
      }
      picked.unshift(line);
      used += line.length;
    }
    if (picked.length > 0) {
      transcriptBlock = `${transcriptPrefix}${picked.join('')}\n`;
    }
  } else if (remaining > 40) {
    const emptyNote = '[主会话近期上下文]\n(暂无主会话对话记录)\n\n';
    if (emptyNote.length <= remaining) {
      transcriptBlock = emptyNote;
    }
  }

  const assembled = `${headerBlock}${transcriptBlock}${historyBlock}${questionBlock}`;
  if (assembled.length <= budget) {
    return assembled;
  }
  return clipTextWithEllipsis(assembled, budget);
}

/**
 * 从 `GetCascadeModelConfigData` 响应中为支线快问选择可用且低延迟的模型标识。
 * @param {any} modelConfigData
 * @param {{ preferredModel?: string, targetActiveModel?: string }} [opts]
 * @returns {string}
 */
export function pickSideQuestionModelId(modelConfigData, opts = {}) {
  const preferredModel = typeof opts?.preferredModel === 'string' ? opts.preferredModel.trim() : '';
  const targetActiveModel = typeof opts?.targetActiveModel === 'string' ? opts.targetActiveModel.trim() : '';
  const rawConfigs = Array.isArray(modelConfigData?.clientModelConfigs)
    ? modelConfigData.clientModelConfigs
    : [];
  const configs = rawConfigs
    .map((c) => {
      const id = String(c?.modelOrAlias?.model || c?.model || '').trim();
      const label = String(c?.label || '').trim();
      const fracRaw = c?.quotaInfo?.remainingFraction;
      const frac = fracRaw === undefined || fracRaw === null ? 1 : Number(fracRaw);
      return { id, label, hasQuota: !Number.isFinite(frac) || frac > 0 };
    })
    .filter((c) => c.id.length > 0);

  if (preferredModel) {
    const lowerPref = preferredModel.toLowerCase();
    const direct = configs.find((c) => c.id.toLowerCase() === lowerPref || c.label.toLowerCase() === lowerPref);
    if (direct) return direct.id;
    const fuzzy = configs.find((c) => c.label.toLowerCase().includes(lowerPref));
    if (fuzzy) return fuzzy.id;
    if (/^MODEL_/i.test(preferredModel)) return preferredModel;
  }

  const withQuota = configs.filter((c) => c.hasQuota);
  const pool = withQuota.length > 0 ? withQuota : configs;

  // 支线快问优先挑选轻量低延迟模型（Carbon/Neon/Hydrogen Low 或 Flash），其次复用目标会话同系列或默认模型
  const fastMatchers = [
    /carbon.*\(low\)/i,
    /neon.*\(low\)/i,
    /helium.*\(low\)/i,
    /hydrogen.*\(low\)/i,
    /flash/i,
    /\(low\)/i,
    /\(medium\)/i,
  ];
  for (const re of fastMatchers) {
    const hit = pool.find((c) => re.test(c.label));
    if (hit) return hit.id;
  }

  if (targetActiveModel) {
    const tokens = targetActiveModel
      .toLowerCase()
      .split(/[-_\s]+/)
      .filter((t) => t.length >= 3 && t !== 'gemini' && t !== 'tiered');
    if (tokens.length > 0) {
      const matched = pool.find((c) => tokens.every((t) => c.label.toLowerCase().includes(t)));
      if (matched) return matched.id;
    }
  }

  const defaultId = String(modelConfigData?.defaultOverrideModelConfig?.modelOrAlias?.model || '').trim();
  if (defaultId) return defaultId;
  return pool[0]?.id || '';
}

/**
 * 从 `GetCascadeTrajectory` 响应提取最新流式文本、完成状态与执行异常。
 * @param {any} data
 * @returns {{ done: boolean, running: boolean, text: string, error: string | null, status: string, stepStatus: string }}
 */
export function extractCascadeTrajectoryReply(data) {
  const status = String(data?.status || '').trim();
  const steps = Array.isArray(data?.trajectory?.steps)
    ? data.trajectory.steps
    : (Array.isArray(data?.steps) ? data.steps : []);

  let error = null;
  let text = '';
  let stepStatus = '';

  for (let i = steps.length - 1; i >= 0; i -= 1) {
    const step = steps[i];
    if (!step || typeof step !== 'object') continue;
    const stType = String(step.type || '').toUpperCase();
    if (!error && (stType === 'CORTEX_STEP_TYPE_ERROR_MESSAGE' || stType.includes('ERROR'))) {
      const errObj = step.errorMessage?.error || step.error || {};
      const msg = String(
        errObj.shortError ||
        errObj.modelErrorMessage ||
        errObj.userErrorMessage ||
        step.errorMessage?.message ||
        step.message ||
        '',
      ).trim();
      error = msg || '模型执行异常中断';
    }
    if (!text && !stepStatus && stType === 'CORTEX_STEP_TYPE_PLANNER_RESPONSE') {
      stepStatus = String(step.status || '').trim();
      text = String(
        step.plannerResponse?.modifiedResponse ||
        step.plannerResponse?.response ||
        step.content ||
        '',
      ).trim();
    }
  }

  const statusUpper = status.toUpperCase();
  const stepUpper = stepStatus.toUpperCase();
  const statusRunning = /RUNNING|QUEUED|PENDING|GENERATING/.test(statusUpper);
  const stepRunning = /GENERATING|RUNNING|PENDING/.test(stepUpper);
  const statusIdle = !statusUpper || /IDLE|DONE|COMPLETED|CANCEL|STOP|FAILED|ERROR/.test(statusUpper);
  const running = Boolean(statusRunning || stepRunning);

  if (error) {
    return { done: true, running: false, text, error, status, stepStatus };
  }

  if (/FAILED|ERROR|CANCEL/.test(statusUpper)) {
    return {
      done: true,
      running: false,
      text,
      error: `支线快问执行未完成（${status}）`,
      status,
      stepStatus,
    };
  }

  const stepDone = stepUpper === 'CORTEX_STEP_STATUS_DONE' || (!stepUpper && text.length > 0);
  const done = Boolean(
    (statusIdle && steps.length >= 2 && (stepDone || !statusRunning)) ||
    (!status && stepDone && text.length > 0),
  );

  return { done, running: !done && running, text, error: null, status, stepStatus };
}

/**
 * 从 `GetCascadeTrajectory` 响应中提取未落盘到 `transcript.jsonl` 的 `CORTEX_STEP_TYPE_ERROR_MESSAGE` 等异常步骤，
 * 用于同步桌面 Agent 执行异常中断（如 `Error Unknown: Agent execution terminated due to error.`）到手机端。
 * @param {any} trajectoryData
 * @param {number} [afterStep]
 * @returns {Array<{ stepIndex: number, role: 'assistant', kind: 'error', status: 'ERROR', text: string, createdAt?: string }>}
 */
export function extractTrajectoryErrorEntries(trajectoryData, afterStep = -1) {
  if (!trajectoryData || typeof trajectoryData !== 'object') return [];
  const steps = Array.isArray(trajectoryData?.trajectory?.steps)
    ? trajectoryData.trajectory.steps
    : (Array.isArray(trajectoryData?.steps) ? trajectoryData.steps : []);
  if (steps.length === 0) return [];

  const minAfter = Number.isFinite(Number(afterStep)) ? Math.trunc(Number(afterStep)) : -1;
  /** @type {Map<number, { stepIndex: number, role: 'assistant', kind: 'error', status: 'ERROR', text: string, createdAt?: string }>} */
  const byStepIndex = new Map();

  for (let i = 0; i < steps.length; i += 1) {
    const step = steps[i];
    if (!step || typeof step !== 'object') continue;

    const rawIdx = step.stepIndex ?? step.step_index;
    const stepIndex = Number.isFinite(Number(rawIdx)) ? Math.trunc(Number(rawIdx)) : i;
    if (stepIndex <= minAfter) continue;

    const stepType = String(step.type || '').trim().toUpperCase();
    const stepStatus = String(step.status || '').trim().toUpperCase();
    const hasErrorFields = Boolean(
      step.errorMessage ||
      step.error ||
      (typeof step.message === 'string' && step.message.trim()),
    );

    const isErrorStep =
      stepType === 'CORTEX_STEP_TYPE_ERROR_MESSAGE' ||
      (stepType.includes('ERROR') && hasErrorFields) ||
      (stepStatus === 'CORTEX_STEP_STATUS_ERROR' && hasErrorFields);
    if (!isErrorStep) continue;

    const errInner =
      step.errorMessage?.error && typeof step.errorMessage.error === 'object'
        ? step.errorMessage.error
        : (step.error && typeof step.error === 'object' ? step.error : null);

    const rawMsg =
      [
        errInner?.userErrorMessage,
        errInner?.shortError,
        errInner?.modelErrorMessage,
        errInner?.message,
        typeof step.errorMessage === 'string' ? step.errorMessage : step.errorMessage?.message,
        typeof step.error === 'string' ? step.error : '',
        step.message,
      ]
        .map((v) => (typeof v === 'string' ? v.trim() : ''))
        .find(Boolean) || 'Error Unknown: Agent execution terminated due to error.';

    const errorId =
      [
        step.errorMessage?.errorId,
        errInner?.errorId,
        step.errorId,
        step.metadata?.errorId,
      ]
        .map((v) => (typeof v === 'string' ? v.trim() : ''))
        .find(Boolean) || '';

    const lines = [rawMsg];
    if (errorId && !rawMsg.includes(errorId)) {
      lines.push(`Error ID: ${errorId}`);
    }
    lines.push('提示：可发送「继续」重试，或发送 /compact 压缩过长上下文。');

    const createdAtRaw = step.createdAt || step.created_at || step.metadata?.createdAt;
    const entry = {
      stepIndex,
      role: 'assistant',
      kind: 'error',
      status: 'ERROR',
      text: lines.join('\n'),
      ...(typeof createdAtRaw === 'string' && createdAtRaw.trim() ? { createdAt: createdAtRaw.trim() } : {}),
    };
    byStepIndex.set(stepIndex, entry);
  }

  return Array.from(byStepIndex.values()).sort((a, b) => a.stepIndex - b.stepIndex);
}

/**
 * 从 `GetCascadeTrajectory` 响应中查找最新的等待交互态 `ask_question` 步骤。
 * @param {any} trajectoryData
 * @returns {{ trajectoryId: string, stepIndex: number, questions: Array<{ question: string, options: Array<{ id: string, text: string }>, isMultiSelect: boolean }> } | null}
 */
export function findPendingAskQuestionStep(trajectoryData) {
  if (!trajectoryData || typeof trajectoryData !== 'object') return null;
  const trajectory = trajectoryData.trajectory && typeof trajectoryData.trajectory === 'object'
    ? trajectoryData.trajectory
    : null;
  const steps = Array.isArray(trajectory?.steps)
    ? trajectory.steps
    : (Array.isArray(trajectoryData.steps) ? trajectoryData.steps : []);
  if (steps.length === 0) return null;

  const fallbackTrajectoryId = String(
    trajectory?.trajectoryId ||
    trajectory?.id ||
    trajectoryData.trajectoryId ||
    '',
  ).trim();

  for (let i = steps.length - 1; i >= 0; i -= 1) {
    const step = steps[i];
    if (!step || typeof step !== 'object') continue;
    const stepType = String(step.type || '').trim().toUpperCase();
    if (stepType !== 'CORTEX_STEP_TYPE_ASK_QUESTION') continue;

    const stepStatus = String(step.status || '').trim().toUpperCase();
    if (stepStatus !== 'CORTEX_STEP_STATUS_WAITING') continue;

    const rawQuestions =
      step.requestedInteraction?.askQuestion?.questions ||
      step.askQuestion?.questions;
    if (!Array.isArray(rawQuestions) || rawQuestions.length === 0) continue;

    const questions = [];
    for (const rawQ of rawQuestions) {
      if (!rawQ || typeof rawQ !== 'object') continue;
      const questionText = typeof rawQ.question === 'string' ? rawQ.question.trim() : '';
      const rawOptions = Array.isArray(rawQ.options) ? rawQ.options : [];
      const options = [];
      for (let optIdx = 0; optIdx < rawOptions.length; optIdx += 1) {
        const opt = rawOptions[optIdx];
        if (typeof opt === 'string') {
          const text = opt.trim();
          if (text) options.push({ id: String(optIdx + 1), text });
          continue;
        }
        if (!opt || typeof opt !== 'object') continue;
        const text = typeof opt.text === 'string'
          ? opt.text.trim()
          : (typeof opt.label === 'string' ? opt.label.trim() : '');
        const rawId = opt.id !== undefined && opt.id !== null ? String(opt.id).trim() : '';
        const id = rawId || String(optIdx + 1);
        if (text || rawId) {
          options.push({ id, text: text || id });
        }
      }
      if (!questionText && options.length === 0) continue;
      questions.push({
        question: questionText,
        options,
        isMultiSelect: Boolean(rawQ.isMultiSelect ?? rawQ.is_multi_select),
      });
    }

    if (questions.length === 0) continue;

    const sourceInfo = step.metadata?.sourceTrajectoryStepInfo;
    const trajectoryId = String(sourceInfo?.trajectoryId || fallbackTrajectoryId).trim();
    if (!trajectoryId) continue;

    const rawStepIndex = sourceInfo?.stepIndex;
    const stepIndex = Number.isInteger(rawStepIndex) && rawStepIndex >= 0 ? rawStepIndex : i;

    return {
      trajectoryId,
      stepIndex,
      questions,
    };
  }

  return null;
}

/**
 * 检查 `GetCascadeTrajectory` 中最近一条 `CORTEX_STEP_TYPE_ASK_QUESTION` 步骤的终态语义。
 * @param {any} trajectoryData
 * @returns {'waiting' | 'canceled' | 'answered' | 'none'}
 */
export function inspectLatestAskQuestionState(trajectoryData) {
  if (!trajectoryData || typeof trajectoryData !== 'object') return 'none';
  const trajectory = trajectoryData.trajectory && typeof trajectoryData.trajectory === 'object'
    ? trajectoryData.trajectory
    : null;
  const steps = Array.isArray(trajectory?.steps)
    ? trajectory.steps
    : (Array.isArray(trajectoryData.steps) ? trajectoryData.steps : []);
  for (let i = steps.length - 1; i >= 0; i -= 1) {
    const step = steps[i];
    if (!step || typeof step !== 'object') continue;
    const stepType = String(step.type || '').trim().toUpperCase();
    if (stepType !== 'CORTEX_STEP_TYPE_ASK_QUESTION') continue;
    const stepStatus = String(step.status || '').trim().toUpperCase();
    if (stepStatus === 'CORTEX_STEP_STATUS_WAITING') return 'waiting';
    if (
      stepStatus === 'CORTEX_STEP_STATUS_CANCELED' ||
      stepStatus === 'CORTEX_STEP_STATUS_CANCELLED' ||
      stepStatus === 'CORTEX_STEP_STATUS_ERROR' ||
      stepStatus === 'CORTEX_STEP_STATUS_FAILED'
    ) {
      return 'canceled';
    }
    if (stepStatus === 'CORTEX_STEP_STATUS_DONE') return 'answered';
    return 'canceled';
  }
  return 'none';
}

/**
 * 结合 LS `GetCascadeTrajectory` 状态与转录时间序，为已失效（取消/已答/被后续新助手正文回复越过）
 * 的历史 `askQuestions` 条目补齐 `status` 标记，彻底避免手机端复现过期幽灵提问卡片。
 * @param {Array<object>} entries
 * @param {any} [trajectoryData]
 * @returns {Array<object>}
 */
export function reconcileTranscriptAskQuestionStatuses(entries, trajectoryData = null) {
  if (!Array.isArray(entries) || entries.length === 0) return Array.isArray(entries) ? entries : [];

  const steps = Array.isArray(trajectoryData?.trajectory?.steps)
    ? trajectoryData.trajectory.steps
    : (Array.isArray(trajectoryData?.steps) ? trajectoryData.steps : null);

  const hasTrajectorySteps = Array.isArray(steps) && steps.length > 0;
  const pendingStep = hasTrajectorySteps ? findPendingAskQuestionStep(trajectoryData) : null;
  const latestAskState = hasTrajectorySteps ? inspectLatestAskQuestionState(trajectoryData) : 'none';

  /** @type {Map<number, string>} */
  const askStepStatusByIndex = new Map();
  if (hasTrajectorySteps) {
    for (let i = 0; i < steps.length; i += 1) {
      const step = steps[i];
      if (!step || typeof step !== 'object') continue;
      if (String(step.type || '').trim().toUpperCase() !== 'CORTEX_STEP_TYPE_ASK_QUESTION') continue;
      const rawIdx = step.metadata?.sourceTrajectoryStepInfo?.stepIndex;
      const stepIdx = Number.isInteger(rawIdx) && rawIdx >= 0 ? rawIdx : i;
      const status = String(step.status || '').trim().toUpperCase();
      askStepStatusByIndex.set(stepIdx, status);
    }
  }

  return entries.map((entry, idx) => {
    if (!entry || typeof entry !== 'object') return entry;
    if (!Array.isArray(entry.askQuestions) || entry.askQuestions.length === 0) return entry;
    if (typeof entry.status === 'string' && entry.status.trim()) return entry;

    // 1. 优先依据 LS 轨迹中的真实 ask_question 步骤状态核销
    if (hasTrajectorySteps) {
      const nextStepIdx = Number.isInteger(entry.stepIndex) ? entry.stepIndex + 1 : -1;
      const exactStatus = nextStepIdx >= 0 ? askStepStatusByIndex.get(nextStepIdx) : undefined;
      if (exactStatus === 'CORTEX_STEP_STATUS_WAITING') {
        return entry;
      }
      if (exactStatus === 'CORTEX_STEP_STATUS_DONE') {
        return { ...entry, status: 'answered' };
      }
      if (exactStatus && exactStatus !== 'CORTEX_STEP_STATUS_WAITING') {
        return { ...entry, status: 'canceled' };
      }
      if (!pendingStep) {
        return {
          ...entry,
          status: latestAskState === 'answered' ? 'answered' : 'canceled',
        };
      }
      if (Number.isInteger(entry.stepIndex) && entry.stepIndex + 1 < pendingStep.stepIndex) {
        return { ...entry, status: 'canceled' };
      }
    }

    // 2. 纯转录序兜底：若该提问条目之后已出现更新的用户消息或新的非空助手正文回复，
    // 说明先前的 ask_question 已被打断或越过，不应再作为待作答卡片渲染。
    for (let j = idx + 1; j < entries.length; j += 1) {
      const later = entries[j];
      if (!later || typeof later !== 'object') continue;
      if (later.role === 'user') {
        return { ...entry, status: 'answered' };
      }
      if (
        later.role === 'assistant' &&
        later.kind === 'text' &&
        (typeof later.text === 'string' && later.text.trim().length > 0)
      ) {
        return { ...entry, status: 'canceled' };
      }
    }

    return entry;
  });
}

/**
 * 将手机端已校验的 `{ action, answers }` 映射为 Antigravity LS
 * `exa.language_server_pb.LanguageServerService/HandleCascadeUserInteraction` 请求体。
 * @param {{ conversationId: string, pendingStep: ReturnType<typeof findPendingAskQuestionStep>, validatedAnswer: { action: 'submit'|'skip', answers?: Array<object> } }} params
 * @returns {{ ok: true, matchedQuestions: number, rpcPayload: object } | { ok: false, error: string, reason: string }}
 */
export function buildAskQuestionInteractionPayload({ conversationId, pendingStep, validatedAnswer }) {
  const cascadeId = String(conversationId || '').trim();
  if (!cascadeId) {
    return { ok: false, error: 'invalid_conversation_id', reason: 'missing_conversation_id' };
  }
  if (
    !pendingStep ||
    typeof pendingStep !== 'object' ||
    !pendingStep.trajectoryId ||
    !Number.isInteger(pendingStep.stepIndex) ||
    pendingStep.stepIndex < 0 ||
    !Array.isArray(pendingStep.questions) ||
    pendingStep.questions.length === 0
  ) {
    return { ok: false, error: 'ask_panel_not_found', reason: 'no_waiting_ask_question_step' };
  }

  const questions = pendingStep.questions;
  const action = validatedAnswer?.action === 'skip' ? 'skip' : 'submit';

  if (action === 'skip') {
    const responses = questions.map((q) => ({
      question: q.question,
      options: q.options.map((o) => ({ id: o.id, text: o.text })),
      isMultiSelect: Boolean(q.isMultiSelect),
      skipped: true,
    }));
    return {
      ok: true,
      matchedQuestions: 0,
      rpcPayload: {
        cascadeId,
        interaction: {
          trajectoryId: pendingStep.trajectoryId,
          stepIndex: pendingStep.stepIndex,
          askQuestion: {
            responses,
            cancelled: false,
          },
        },
      },
    };
  }

  const answers = Array.isArray(validatedAnswer?.answers) ? validatedAnswer.answers : [];
  if (answers.length === 0) {
    return { ok: false, error: 'option_not_matched', reason: 'empty_answers' };
  }

  /** @type {Map<number, any>} */
  const answersByQuestionIdx = new Map();
  for (let i = 0; i < answers.length; i += 1) {
    const ans = answers[i];
    if (!ans || typeof ans !== 'object') continue;
    let targetQIdx = null;
    if (ans.questionIndex !== undefined && ans.questionIndex !== null) {
      const idxNum = Number(ans.questionIndex);
      if (!Number.isInteger(idxNum) || idxNum < 0 || idxNum >= questions.length) {
        return { ok: false, error: 'option_not_matched', reason: 'question_index_out_of_range' };
      }
      targetQIdx = idxNum;
    } else {
      const ansQText = typeof ans.question === 'string' ? ans.question.trim() : '';
      if (ansQText) {
        const textHit = questions.findIndex(
          (q, idx) => !answersByQuestionIdx.has(idx) && q.question === ansQText,
        );
        if (textHit >= 0) targetQIdx = textHit;
      }
      if (targetQIdx === null) {
        if (i >= questions.length) {
          return { ok: false, error: 'option_not_matched', reason: 'question_index_out_of_range' };
        }
        targetQIdx = i;
      }
    }

    if (answersByQuestionIdx.has(targetQIdx)) {
      return { ok: false, error: 'option_not_matched', reason: 'duplicate_question_index' };
    }
    answersByQuestionIdx.set(targetQIdx, ans);
  }

  const responses = [];
  let matchedQuestions = 0;

  for (let qIdx = 0; qIdx < questions.length; qIdx += 1) {
    const q = questions[qIdx];
    const baseEntry = {
      question: q.question,
      options: q.options.map((o) => ({ id: o.id, text: o.text })),
      isMultiSelect: Boolean(q.isMultiSelect),
    };

    const ans = answersByQuestionIdx.get(qIdx);
    if (!ans) {
      responses.push({
        ...baseEntry,
        skipped: true,
      });
      continue;
    }

    const optionItems = q.options.map((opt, idx) => ({
      index: idx,
      id: opt.id,
      text: opt.text,
      badge: '',
    }));
    const rawIndices = resolveOptionTargetIndices(optionItems, ans);
    const chosenIndices = q.isMultiSelect ? rawIndices : rawIndices.slice(0, 1);
    const selectedOptionIds = chosenIndices
      .map((idx) => q.options[idx]?.id)
      .filter((id) => typeof id === 'string' && id.length > 0);
    const customText = typeof ans.customText === 'string' ? ans.customText.trim() : '';

    if (selectedOptionIds.length === 0 && !customText) {
      return {
        ok: false,
        error: 'option_not_matched',
        reason: `question_${qIdx}_no_option_matched`,
      };
    }

    const entry = { ...baseEntry };
    if (selectedOptionIds.length > 0) {
      entry.selectedOptionIds = selectedOptionIds;
    }
    if (customText) {
      entry.writeInResponse = customText;
    }
    responses.push(entry);
    matchedQuestions += 1;
  }

  if (matchedQuestions === 0) {
    return { ok: false, error: 'option_not_matched', reason: 'no_question_matched' };
  }

  return {
    ok: true,
    matchedQuestions,
    rpcPayload: {
      cascadeId,
      interaction: {
        trajectoryId: pendingStep.trajectoryId,
        stepIndex: pendingStep.stepIndex,
        askQuestion: {
          responses,
          cancelled: false,
        },
      },
    },
  };
}

const TOOL_STEP_TYPE_RE = /(?:RUN_COMMAND|CODE_ACTION|VIEW_FILE|WRITE_TO_FILE|REPLACE_FILE|MULTI_REPLACE|GREP_SEARCH|FIND_BY_NAME|LIST_DIR|SEARCH_WEB|READ_URL|MCP_TOOL|CALL_MCP_TOOL|INVOKE_SUBAGENT|COMMAND_STATUS|SEND_COMMAND_INPUT|BROWSER_ACTION|SEND_MESSAGE)/i;
const MAX_TELEMETRY_COUNT = 1_000_000_000_000;
const MAX_TELEMETRY_TS_MS = 8_640_000_000_000_000;

/**
 * 安全解析非负整数（拒绝 NaN、Infinity、负数、布尔与非数字串，并夹紧安全整数上界防止溢出）。
 * @param {any} val
 * @param {number} [maxVal]
 * @returns {number}
 */
function safeNonNegInt(val, maxVal = MAX_TELEMETRY_COUNT) {
  if (typeof val === 'number') {
    if (!Number.isFinite(val) || val <= 0) return 0;
    return Math.min(maxVal, Math.trunc(val));
  }
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (!trimmed || !/^-?\d+(?:\.\d+)?$/.test(trimmed)) return 0;
    const n = Number(trimmed);
    if (!Number.isFinite(n) || n <= 0) return 0;
    return Math.min(maxVal, Math.trunc(n));
  }
  return 0;
}

/**
 * 安全解析非负浮点数。
 * @param {any} val
 * @returns {number}
 */
function safeNonNegFloat(val) {
  if (typeof val === 'number') {
    if (!Number.isFinite(val) || val <= 0) return 0;
    return Math.min(MAX_TELEMETRY_COUNT, val);
  }
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (!trimmed || !/^-?\d+(?:\.\d+)?$/.test(trimmed)) return 0;
    const n = Number(trimmed);
    if (!Number.isFinite(n) || n <= 0) return 0;
    return Math.min(MAX_TELEMETRY_COUNT, n);
  }
  return 0;
}

/**
 * 安全解析步骤时间戳为毫秒整数（兼容 ISO 字符串、Unix 秒/毫秒、protobuf Timestamp）。
 * @param {any} raw
 * @returns {number}
 */
function parseTelemetryTimestampMs(raw) {
  if (raw === null || raw === undefined) return 0;
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw) || raw <= 0) return 0;
    const ms = raw >= 1e9 && raw < 1e12 ? Math.round(raw * 1000) : Math.round(raw);
    return Number.isFinite(ms) && ms > 0 ? Math.min(MAX_TELEMETRY_TS_MS, ms) : 0;
  }
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return 0;
    if (/^\d+(?:\.\d+)?$/.test(trimmed)) {
      return parseTelemetryTimestampMs(Number(trimmed));
    }
    const parsed = Date.parse(trimmed);
    return Number.isFinite(parsed) && parsed > 0 ? Math.min(MAX_TELEMETRY_TS_MS, Math.round(parsed)) : 0;
  }
  if (typeof raw === 'object' && !Array.isArray(raw)) {
    const sec = Number(raw.seconds);
    const nanos = Number(raw.nanos || 0);
    if (Number.isFinite(sec) && sec > 0) {
      const ms = sec * 1000 + (Number.isFinite(nanos) && nanos > 0 ? Math.round(nanos / 1e6) : 0);
      return Number.isFinite(ms) && ms > 0 ? Math.min(MAX_TELEMETRY_TS_MS, Math.round(ms)) : 0;
    }
  }
  return 0;
}

/**
 * 从任意 step / generatorMetadata / usage 对象提取统一的三元组：(总输入, 总输出, 缓存命中)。
 * 严格保证 0 <= cachedTokens <= totalInput，且所有值非负有限。
 * @param {any} candidate
 * @param {any} [fallbackPr]
 * @returns {{ hasUsage: boolean, inputTokens: number, outputTokens: number, cachedTokens: number }}
 */
function extractNormalizedTelemetryUsage(candidate, fallbackPr = null) {
  if (!candidate || typeof candidate !== 'object') {
    return { hasUsage: false, inputTokens: 0, outputTokens: 0, cachedTokens: 0 };
  }

  // 先尝试复用全局 telemetry-aggregator 的统一多格式提取器
  const rowTarget =
    candidate.usage || candidate.usageMetadata || candidate.input_tokens !== undefined
      ? candidate
      : fallbackPr && typeof fallbackPr === 'object'
        ? fallbackPr
        : candidate;
  const rowParsed = extractRowTokenUsage(rowTarget, fallbackPr);

  const rawUsage =
    (candidate.usageMetadata && typeof candidate.usageMetadata === 'object' ? candidate.usageMetadata : null) ||
    (candidate.usage && typeof candidate.usage === 'object' ? candidate.usage : null) ||
    (fallbackPr?.usageMetadata && typeof fallbackPr.usageMetadata === 'object' ? fallbackPr.usageMetadata : null) ||
    (fallbackPr?.usage && typeof fallbackPr.usage === 'object' ? fallbackPr.usage : null) ||
    candidate;

  const explicitCached = safeNonNegInt(rawUsage.cachedTokens ?? rawUsage.cached_tokens);
  const explicitCacheRead = safeNonNegInt(
    rawUsage.cacheReadTokens ??
      rawUsage.cache_read_tokens ??
      rawUsage.cache_read_input_tokens ??
      rawUsage.cacheReadInputTokens ??
      rawUsage.cachedContentTokenCount ??
      rawUsage.prompt_tokens_details?.cached_tokens,
  );
  const explicitCacheWrite = safeNonNegInt(
    rawUsage.cacheWriteTokens ??
      rawUsage.cache_write_tokens ??
      rawUsage.cache_write_input_tokens ??
      rawUsage.cacheCreationInputTokens ??
      rawUsage.cache_creation_input_tokens,
  );
  const rawInput = safeNonNegInt(rawUsage.inputTokens ?? rawUsage.input_tokens);
  const rawPrompt = safeNonNegInt(rawUsage.promptTokenCount ?? rawUsage.promptTokens ?? rawUsage.prompt_tokens);
  const rawOutput = safeNonNegInt(
    rawUsage.outputTokens ??
      rawUsage.output_tokens ??
      rawUsage.candidatesTokenCount ??
      rawUsage.completion_tokens,
  );
  const rawThinkingOutput = safeNonNegInt(
    rawUsage.thinkingOutputTokens ?? rawUsage.thinking_tokens ?? rawUsage.thoughtsTokenCount,
  );
  const explicitTotal = safeNonNegInt(rawUsage.totalTokens ?? rawUsage.total_tokens ?? rawUsage.totalTokenCount);

  if (rowParsed.hasUsage) {
    const parsedIn = safeNonNegInt(rowParsed.inputTokens);
    const parsedCacheRead = safeNonNegInt(rowParsed.cacheReadTokens);
    const parsedCacheWrite = safeNonNegInt(rowParsed.cacheWriteTokens);
    const parsedContext = safeNonNegInt(rowParsed.contextTokens);
    const parsedOut = safeNonNegInt(rowParsed.outputTokens);
    const cached = Math.max(parsedCacheRead, explicitCached);
    const baseInput = Math.max(
      parsedContext,
      safeNonNegInt(parsedIn + parsedCacheRead + parsedCacheWrite),
    );
    const out = parsedOut > 0 ? parsedOut : rawThinkingOutput;
    // 若仅有 cachedTokens（无 cacheReadTokens 且无 prompt*）且传入了包含式/并列式 totalTokens，自适应校准总输入
    const hasInclusivePrompt = rawPrompt > 0;
    const hasParallelCacheRead =
      explicitCacheRead > 0 ||
      rawUsage.cacheReadTokens !== undefined ||
      rawUsage.cache_read_tokens !== undefined ||
      rawUsage.cache_read_input_tokens !== undefined ||
      rawUsage.cacheReadInputTokens !== undefined;
    let totalInput = baseInput;
    if (!hasInclusivePrompt && !hasParallelCacheRead && explicitCached > 0) {
      if ((explicitTotal > 0 && explicitTotal === rawInput + explicitCached + out) || explicitCached > rawInput) {
        totalInput = rawInput + explicitCached + explicitCacheWrite;
      } else {
        totalInput = Math.max(rawInput + explicitCacheWrite, explicitCached);
      }
    }
    totalInput = Math.max(totalInput, cached);
    return {
      hasUsage: totalInput > 0 || out > 0 || cached > 0,
      inputTokens: totalInput,
      outputTokens: out,
      cachedTokens: Math.min(totalInput, cached),
    };
  }

  // 回退处理仅含 cachedTokens / thinkingOutputTokens / totalTokens 的自定义 usage
  const cached = Math.max(explicitCacheRead, explicitCached);
  const out = rawOutput > 0 ? rawOutput : rawThinkingOutput;
  let totalInput = 0;
  if (rawPrompt > 0) {
    totalInput = Math.max(rawPrompt, rawInput + cached + explicitCacheWrite, cached);
  } else if (explicitCacheRead > 0) {
    totalInput = rawInput + explicitCacheRead + explicitCacheWrite;
  } else if (explicitCached > 0) {
    if ((explicitTotal > 0 && explicitTotal === rawInput + explicitCached + out) || explicitCached > rawInput) {
      totalInput = rawInput + explicitCached + explicitCacheWrite;
    } else {
      totalInput = Math.max(rawInput + explicitCacheWrite, explicitCached);
    }
  } else {
    totalInput = rawInput + explicitCacheWrite;
  }
  if (totalInput === 0 && explicitTotal > 0 && explicitTotal >= out) {
    totalInput = explicitTotal - out;
  }
  totalInput = Math.max(totalInput, cached);
  return {
    hasUsage: totalInput > 0 || out > 0 || cached > 0,
    inputTokens: totalInput,
    outputTokens: out,
    cachedTokens: Math.min(totalInput, cached),
  };
}

/**
 * 解析单条耗时或 TTFT 字段为非负毫秒数。
 * @param {any} raw
 * @returns {number | null}
 */
function parseTelemetryDurationMs(raw) {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === 'number') {
    return Number.isFinite(raw) && raw >= 0 ? Math.round(raw) : null;
  }
  if (typeof raw === 'string' && /^\d+(?:\.\d+)?$/.test(raw.trim())) {
    const n = Number(raw.trim());
    return Number.isFinite(n) && n >= 0 ? Math.round(n) : null;
  }
  const parsed = parseDurationMs(raw);
  return parsed !== null && Number.isFinite(parsed) && parsed >= 0 ? Math.round(parsed) : null;
}

/**
 * 纯函数：将 `GetCascadeTrajectory` 响应或步骤数组与子代理统计聚合成手机端统计抽屉对齐的遥测结构。
 * 支持输入：`GetCascadeTrajectory` 响应、`trajectory` 对象、`steps` 数组或 `parseTranscriptFile` 摘要对象。
 * 严格保证：所有数值永不为负数/NaN/Infinity，且 `totalTokens === inputTokens + outputTokens`、
 * `inputTokens === mainInputTokens + subagentInputTokens`、`outputTokens === mainOutputTokens + subagentOutputTokens`、
 * `cachedTokens === mainCachedTokens + subagentCachedTokens`、`cachedTokens <= inputTokens`。
 * @param {any} trajectoryOrSteps
 * @param {any} [subagentStats]
 * @param {{ conversationId?: string, nowMs?: number }} [options]
 */
export function aggregateDesktopConversationTelemetry(trajectoryOrSteps, subagentStats = [], options = {}) {
  const conversationId = typeof options?.conversationId === 'string' ? options.conversationId.trim() : '';
  const fallbackNowMs = safeNonNegInt(options?.nowMs, MAX_TELEMETRY_TS_MS);

  let mainInputTokens = 0;
  let mainOutputTokens = 0;
  let mainCachedTokens = 0;
  let subagentInputTokens = 0;
  let subagentOutputTokens = 0;
  let subagentCachedTokens = 0;
  let explicitSubagentCount = 0;

  let userTurnCount = 0;
  let modelStepCount = 0;
  let messageCount = 0;
  let explicitToolCallCount = 0;
  let toolStepCount = 0;
  let maxTsMs = 0;

  let speedDurationMs = 0;
  let speedOutputTokens = 0;
  let ttftSumMs = 0;
  let ttftCount = 0;

  const seenSubagentIds = new Set();
  let anonymousInlineSubagentCount = 0;
  let anonymousExternalSubagentCount = 0;

  const recordInlineSubagentEntry = (subObj) => {
    if (!subObj || typeof subObj !== 'object' || Array.isArray(subObj)) return;
    const subId = typeof (subObj.conversationId ?? subObj.subagentId ?? subObj.cascadeId ?? subObj.id) === 'string'
      ? String(subObj.conversationId ?? subObj.subagentId ?? subObj.cascadeId ?? subObj.id).trim()
      : '';
    if (subId && seenSubagentIds.has(subId)) return;
    if (subId) {
      seenSubagentIds.add(subId);
    } else {
      anonymousInlineSubagentCount += 1;
    }

    if (
      Array.isArray(subObj.steps) ||
      (subObj.trajectory && typeof subObj.trajectory === 'object') ||
      Array.isArray(subObj.generatorMetadata) ||
      Array.isArray(subObj.generatorMetadatas)
    ) {
      const subAgg = aggregateDesktopConversationTelemetry(subObj, []);
      subagentInputTokens += subAgg.inputTokens;
      subagentOutputTokens += subAgg.outputTokens;
      subagentCachedTokens += subAgg.cachedTokens;
      if (subAgg.updatedAt > maxTsMs) maxTsMs = subAgg.updatedAt;
      return;
    }

    if (subObj.sessionInputTokens !== undefined || subObj.sessionCacheReadTokens !== undefined) {
      const sIn = safeNonNegInt(subObj.sessionInputTokens);
      const sCache = safeNonNegInt(subObj.sessionCacheReadTokens);
      const sCacheWrite = safeNonNegInt(subObj.sessionCacheWriteTokens);
      const sOut = safeNonNegInt(subObj.sessionOutputTokens);
      subagentInputTokens += sIn + sCache + sCacheWrite;
      subagentCachedTokens += sCache;
      subagentOutputTokens += sOut;
      return;
    }

    const parsed = extractNormalizedTelemetryUsage(subObj);
    subagentInputTokens += parsed.inputTokens;
    subagentOutputTokens += parsed.outputTokens;
    subagentCachedTokens += parsed.cachedTokens;
  };

  // 检测是否直接传入了 `parseTranscriptFile` 的主会话摘要对象
  const isTranscriptSummary =
    trajectoryOrSteps &&
    typeof trajectoryOrSteps === 'object' &&
    !Array.isArray(trajectoryOrSteps) &&
    !Array.isArray(trajectoryOrSteps.steps) &&
    !trajectoryOrSteps.trajectory &&
    (trajectoryOrSteps.sessionInputTokens !== undefined || trajectoryOrSteps.sessionOutputTokens !== undefined);

  if (isTranscriptSummary) {
    const sIn = safeNonNegInt(trajectoryOrSteps.sessionInputTokens);
    const sCache = safeNonNegInt(trajectoryOrSteps.sessionCacheReadTokens);
    const sCacheWrite = safeNonNegInt(trajectoryOrSteps.sessionCacheWriteTokens);
    const sOut = safeNonNegInt(trajectoryOrSteps.sessionOutputTokens);
    mainInputTokens = sIn + sCache + sCacheWrite;
    mainCachedTokens = sCache;
    mainOutputTokens = sOut;
    userTurnCount = safeNonNegInt(trajectoryOrSteps.userTurns);
    modelStepCount = safeNonNegInt(trajectoryOrSteps.modelSteps || trajectoryOrSteps.sessionTurns);
    messageCount = userTurnCount + modelStepCount;
    explicitToolCallCount = safeNonNegInt(trajectoryOrSteps.sessionToolCalls);
    maxTsMs = safeNonNegInt(trajectoryOrSteps.latestTsMs, MAX_TELEMETRY_TS_MS) ||
      safeNonNegInt(trajectoryOrSteps.mtimeMs, MAX_TELEMETRY_TS_MS);
    const sp = trajectoryOrSteps.speed && typeof trajectoryOrSteps.speed === 'object' ? trajectoryOrSteps.speed : null;
    if (sp) {
      const totDur = safeNonNegInt(sp.totalDurationMs);
      const totOut = safeNonNegInt(sp.totalOutputTokens || sOut);
      if (totDur > 0 && totOut > 0) {
        const rate = totOut / (totDur / 1000);
        if (Number.isFinite(rate) && rate >= 0 && rate <= SPEED_SAMPLE_MAX_TOK_PER_SEC) {
          speedDurationMs = totDur;
          speedOutputTokens = totOut;
        }
      } else {
        const directRate = safeNonNegFloat(sp.avgTokPerSec || sp.latestTokPerSec);
        if (directRate > 0 && directRate <= SPEED_SAMPLE_MAX_TOK_PER_SEC) {
          speedDurationMs = 1000;
          speedOutputTokens = directRate;
        }
      }
      const avgTtft = safeNonNegInt(sp.avgTtftMs || sp.latestTtftMs);
      if (avgTtft > 0) {
        ttftSumMs = avgTtft;
        ttftCount = 1;
      }
    }
  } else {
    const traj =
      trajectoryOrSteps &&
      typeof trajectoryOrSteps === 'object' &&
      !Array.isArray(trajectoryOrSteps) &&
      trajectoryOrSteps.trajectory &&
      typeof trajectoryOrSteps.trajectory === 'object' &&
      !Array.isArray(trajectoryOrSteps.trajectory)
        ? trajectoryOrSteps.trajectory
        : trajectoryOrSteps;

    const steps = Array.isArray(trajectoryOrSteps)
      ? trajectoryOrSteps
      : Array.isArray(traj?.steps)
        ? traj.steps
        : Array.isArray(traj?.rows)
          ? traj.rows
          : [];

    const topGenerators = Array.isArray(traj?.generatorMetadata)
      ? traj.generatorMetadata
      : Array.isArray(traj?.generatorMetadatas)
        ? traj.generatorMetadatas
        : [];

    const seenGenKeys = new Set();
    const coveredStepIndices = new Set();
    let prevNonModelTsMs = 0;

    const recordSpeedAndTtft = (outputTokens, durMs, ttftMs, isEstimatedDuration = false) => {
      if (durMs !== null && durMs > 0 && outputTokens > 0) {
        const tokPerSec = outputTokens / (durMs / 1000);
        const acceptable = isEstimatedDuration
          ? isReasonableSpeedSample(durMs, outputTokens, tokPerSec)
          : Number.isFinite(tokPerSec) && tokPerSec >= 0 && tokPerSec <= SPEED_SAMPLE_MAX_TOK_PER_SEC;
        if (acceptable) {
          speedDurationMs += durMs;
          speedOutputTokens += outputTokens;
        }
      }
      if (ttftMs !== null && ttftMs >= 0) {
        ttftSumMs += ttftMs;
        ttftCount += 1;
      }
    };

    const getGenDedupKey = (genObj) => {
      if (!genObj || typeof genObj !== 'object') return '';
      const chat = genObj.chatModel && typeof genObj.chatModel === 'object' ? genObj.chatModel : genObj;
      const usage = (chat.usage && typeof chat.usage === 'object' ? chat.usage : null) ||
        (genObj.usage && typeof genObj.usage === 'object' ? genObj.usage : null) ||
        {};
      if (usage.responseId) return `resp:${String(usage.apiProvider || '')}:${String(usage.responseId)}`;
      if (usage.messageId) return `msg:${String(usage.messageId)}`;
      return '';
    };

    const processGeneratorEntry = (genObj, fallbackStepTsMs = 0) => {
      if (!genObj || typeof genObj !== 'object' || Array.isArray(genObj)) return false;
      const dedupKey = getGenDedupKey(genObj);
      if (dedupKey) {
        if (seenGenKeys.has(dedupKey)) return false;
        seenGenKeys.add(dedupKey);
      }

      const chat = genObj.chatModel && typeof genObj.chatModel === 'object' && !Array.isArray(genObj.chatModel)
        ? genObj.chatModel
        : genObj;
      const usage = extractNormalizedTelemetryUsage(chat, genObj);
      if (!usage.hasUsage) return false;

      mainInputTokens += usage.inputTokens;
      mainOutputTokens += usage.outputTokens;
      mainCachedTokens += usage.cachedTokens;

      const durMs = parseTelemetryDurationMs(
        chat.streamingDuration ??
          chat.streamingDurationMs ??
          genObj.streamingDuration ??
          genObj.streamingDurationMs ??
          chat.durationMs ??
          chat.duration_ms,
      );
      const ttftMs = parseTelemetryDurationMs(
        chat.timeToFirstToken ??
          chat.timeToFirstTokenMs ??
          genObj.timeToFirstToken ??
          genObj.timeToFirstTokenMs ??
          chat.ttftMs ??
          chat.ttft_ms,
      );
      recordSpeedAndTtft(usage.outputTokens, durMs, ttftMs, false);

      const genTs = parseTelemetryTimestampMs(
        chat.createdAt ?? genObj.createdAt ?? chat.completedAt ?? fallbackStepTsMs,
      );
      if (genTs > maxTsMs) maxTsMs = genTs;
      return true;
    };

    for (let stepIdx = 0; stepIdx < steps.length; stepIdx += 1) {
      const step = steps[stepIdx];
      if (!step || typeof step !== 'object' || Array.isArray(step)) continue;

      const pr =
        (step.plannerResponse && typeof step.plannerResponse === 'object' && !Array.isArray(step.plannerResponse)
          ? step.plannerResponse
          : null) ||
        (step.planner_response && typeof step.planner_response === 'object' && !Array.isArray(step.planner_response)
          ? step.planner_response
          : null);
      const meta = step.metadata && typeof step.metadata === 'object' && !Array.isArray(step.metadata)
        ? step.metadata
        : null;

      const stepTsMs = Math.max(
        parseTelemetryTimestampMs(step.createdAt),
        parseTelemetryTimestampMs(step.created_at),
        parseTelemetryTimestampMs(step.completedAt),
        parseTelemetryTimestampMs(step.timestamp),
        parseTelemetryTimestampMs(meta?.createdAt),
        parseTelemetryTimestampMs(meta?.completedAt),
        parseTelemetryTimestampMs(pr?.createdAt),
      );
      if (stepTsMs > maxTsMs) maxTsMs = stepTsMs;

      const stepType = String(step.type || '').toUpperCase();
      const stepSource = String(step.source || '').toUpperCase();
      const stepRole = String(step.role || '').toLowerCase();

      const isUserStep =
        stepType.includes('USER_INPUT') ||
        stepType.includes('USER_MESSAGE') ||
        stepSource === 'USER' ||
        stepSource === 'USER_EXPLICIT' ||
        stepRole === 'user';
      const isPlannerStep =
        stepType.includes('PLANNER_RESPONSE') ||
        Boolean(pr) ||
        stepRole === 'assistant' ||
        stepRole === 'model';
      const isErrorStep = stepType.includes('ERROR_MESSAGE');

      if (isUserStep) {
        userTurnCount += 1;
        messageCount += 1;
      } else if (isPlannerStep) {
        modelStepCount += 1;
        messageCount += 1;
      } else if (isErrorStep) {
        messageCount += 1;
      }

      const tools = extractNormalizedTools(step, pr);
      if (tools.length > 0) {
        explicitToolCallCount += tools.length;
      } else if (!isUserStep && !isPlannerStep && (meta?.toolCall || TOOL_STEP_TYPE_RE.test(stepType))) {
        toolStepCount += 1;
      }

      // 处理步骤内嵌子代理统计（如 step.subagent / step.metadata.subagent）
      const inlineSubRaw = step.subagent ?? meta?.subagent ?? null;
      if (Array.isArray(inlineSubRaw)) {
        for (const subItem of inlineSubRaw) {
          recordInlineSubagentEntry(subItem);
        }
      } else if (inlineSubRaw && typeof inlineSubRaw === 'object') {
        recordInlineSubagentEntry(inlineSubRaw);
      }

      // 处理步骤级 metadata.generatorMetadata / step.generatorMetadata
      const stepGensRaw = meta?.generatorMetadata ?? meta?.generatorMetadatas ?? step.generatorMetadata ?? null;
      const stepGens = Array.isArray(stepGensRaw)
        ? stepGensRaw
        : stepGensRaw && typeof stepGensRaw === 'object'
          ? [stepGensRaw]
          : [];

      let stepHandledByGen = false;
      for (const genItem of stepGens) {
        if (processGeneratorEntry(genItem, stepTsMs)) {
          stepHandledByGen = true;
          coveredStepIndices.add(stepIdx);
          if (Array.isArray(genItem?.stepIndices)) {
            for (const si of genItem.stepIndices) {
              if (Number.isInteger(si) && si >= 0) coveredStepIndices.add(si);
            }
          }
        }
      }

      // 若步骤未通过 generatorMetadata 计费，再从 step.usage / meta.usage / plannerResponse 提取
      if (!stepHandledByGen) {
        const directCandidate =
          step.usage || step.usageMetadata || step.input_tokens !== undefined || step.inputTokens !== undefined
            ? step
            : meta?.usage || meta?.usageMetadata
              ? meta
              : pr;
        const stepUsage = extractNormalizedTelemetryUsage(directCandidate, pr);
        if (stepUsage.hasUsage) {
          mainInputTokens += stepUsage.inputTokens;
          mainOutputTokens += stepUsage.outputTokens;
          mainCachedTokens += stepUsage.cachedTokens;
          coveredStepIndices.add(stepIdx);
          if (!isUserStep && !isPlannerStep) {
            modelStepCount += 1;
          }

          const explicitDurMs = parseTelemetryDurationMs(
            step.streamingDuration ??
              step.streamingDurationMs ??
              step.durationMs ??
              step.duration_ms ??
              meta?.streamingDuration ??
              meta?.durationMs ??
              pr?.durationMs ??
              pr?.duration_ms,
          );
          let effectiveDurMs = explicitDurMs;
          let isEstimated = false;
          if (effectiveDurMs === null && stepTsMs > 0 && prevNonModelTsMs > 0 && stepTsMs > prevNonModelTsMs) {
            effectiveDurMs = stepTsMs - prevNonModelTsMs;
            isEstimated = true;
          }
          const explicitTtftMs = parseTelemetryDurationMs(
            step.timeToFirstToken ??
              step.timeToFirstTokenMs ??
              step.ttftMs ??
              step.ttft_ms ??
              meta?.timeToFirstToken ??
              meta?.ttftMs ??
              pr?.ttftMs ??
              pr?.ttft_ms,
          );
          recordSpeedAndTtft(stepUsage.outputTokens, effectiveDurMs, explicitTtftMs, isEstimated);
        }
      }

      if (!isPlannerStep && stepTsMs > 0) {
        prevNonModelTsMs = stepTsMs;
      } else if (isPlannerStep && stepTsMs > 0) {
        prevNonModelTsMs = stepTsMs;
      }
    }

    // 补充扫描顶层 trajectory.generatorMetadata（自动跳过已被 step 级去重或覆盖的调用）
    for (let i = 0; i < topGenerators.length; i += 1) {
      const gen = topGenerators[i];
      if (!gen || typeof gen !== 'object' || Array.isArray(gen)) continue;
      const dedupKey = getGenDedupKey(gen);
      if (!dedupKey && Array.isArray(gen.stepIndices) && gen.stepIndices.length > 0) {
        const allCovered = gen.stepIndices.every((si) => coveredStepIndices.has(si));
        if (allCovered) continue;
      }
      if (processGeneratorEntry(gen, 0) && steps.length === 0) {
        modelStepCount += 1;
        messageCount += 1;
      }
    }
  }

  // 合并外部传入的 subagentStats（支持数组、Map、字典或聚合汇总对象）
  const recordExternalSubagentItem = (item, fallbackKey = '') => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return;
    const subId =
      typeof (item.conversationId ?? item.subagentId ?? item.cascadeId ?? item.id) === 'string'
        ? String(item.conversationId ?? item.subagentId ?? item.cascadeId ?? item.id).trim()
        : String(fallbackKey || '').trim();
    if (subId && seenSubagentIds.has(subId)) return;
    if (subId) {
      seenSubagentIds.add(subId);
    } else {
      anonymousExternalSubagentCount += 1;
    }

    if (
      Array.isArray(item.steps) ||
      (item.trajectory && typeof item.trajectory === 'object') ||
      Array.isArray(item.generatorMetadata) ||
      Array.isArray(item.generatorMetadatas)
    ) {
      const subAgg = aggregateDesktopConversationTelemetry(item, []);
      subagentInputTokens += subAgg.inputTokens;
      subagentOutputTokens += subAgg.outputTokens;
      subagentCachedTokens += subAgg.cachedTokens;
      if (subAgg.updatedAt > maxTsMs) maxTsMs = subAgg.updatedAt;
      return;
    }

    if (item.sessionInputTokens !== undefined || item.sessionCacheReadTokens !== undefined) {
      const sIn = safeNonNegInt(item.sessionInputTokens);
      const sCache = safeNonNegInt(item.sessionCacheReadTokens);
      const sCacheWrite = safeNonNegInt(item.sessionCacheWriteTokens);
      const sOut = safeNonNegInt(item.sessionOutputTokens);
      subagentInputTokens += sIn + sCache + sCacheWrite;
      subagentCachedTokens += sCache;
      subagentOutputTokens += sOut;
      const ts = safeNonNegInt(item.latestTsMs, MAX_TELEMETRY_TS_MS) || safeNonNegInt(item.mtimeMs, MAX_TELEMETRY_TS_MS);
      if (ts > maxTsMs) maxTsMs = ts;
      return;
    }

    const parsed = extractNormalizedTelemetryUsage(item);
    subagentInputTokens += parsed.inputTokens;
    subagentOutputTokens += parsed.outputTokens;
    subagentCachedTokens += parsed.cachedTokens;
    const itemTs = parseTelemetryTimestampMs(item.updatedAt);
    if (itemTs > maxTsMs) maxTsMs = itemTs;
  };

  if (Array.isArray(subagentStats)) {
    for (const item of subagentStats) {
      recordExternalSubagentItem(item);
    }
  } else if (subagentStats instanceof Map) {
    for (const [k, v] of subagentStats.entries()) {
      recordExternalSubagentItem(v, k);
    }
  } else if (subagentStats && typeof subagentStats === 'object') {
    const isAggregatedSummary =
      subagentStats.subagentInputTokens !== undefined ||
      subagentStats.subagentOutputTokens !== undefined ||
      subagentStats.subagentCachedTokens !== undefined ||
      subagentStats.subagentCount !== undefined ||
      subagentStats.inputTokens !== undefined ||
      subagentStats.outputTokens !== undefined ||
      subagentStats.cachedTokens !== undefined ||
      Array.isArray(subagentStats.subagents);

    if (isAggregatedSummary) {
      if (Array.isArray(subagentStats.subagents) && subagentStats.subagents.length > 0) {
        for (const item of subagentStats.subagents) {
          recordExternalSubagentItem(item);
        }
        explicitSubagentCount = safeNonNegInt(subagentStats.subagentCount);
      } else {
        const subIn = safeNonNegInt(
          subagentStats.subagentInputTokens ?? subagentStats.inputTokens,
        );
        const subCacheRead = safeNonNegInt(subagentStats.subagentCacheReadTokens ?? subagentStats.cacheReadTokens);
        const subCacheWrite = safeNonNegInt(subagentStats.subagentCacheWriteTokens ?? subagentStats.cacheWriteTokens);
        const subCached = safeNonNegInt(
          subagentStats.subagentCachedTokens ?? subagentStats.cachedTokens ?? subCacheRead,
        );
        const subOut = safeNonNegInt(
          subagentStats.subagentOutputTokens ?? subagentStats.outputTokens,
        );
        const effectiveIn =
          subagentStats.subagentCacheReadTokens !== undefined || subagentStats.cacheReadTokens !== undefined
            ? subIn + subCacheRead + subCacheWrite
            : Math.max(subIn, subCached);
        subagentInputTokens += effectiveIn;
        subagentOutputTokens += subOut;
        subagentCachedTokens += Math.min(effectiveIn, subCached);
        explicitSubagentCount = safeNonNegInt(
          subagentStats.subagentCount ?? (effectiveIn > 0 || subOut > 0 || subCached > 0 ? 1 : 0),
        );
      }
    } else {
      for (const [k, v] of Object.entries(subagentStats)) {
        recordExternalSubagentItem(v, k);
      }
    }
  }

  mainInputTokens = safeNonNegInt(mainInputTokens);
  mainOutputTokens = safeNonNegInt(mainOutputTokens);
  mainCachedTokens = Math.min(mainInputTokens, safeNonNegInt(mainCachedTokens));

  subagentInputTokens = safeNonNegInt(subagentInputTokens);
  subagentOutputTokens = safeNonNegInt(subagentOutputTokens);
  subagentCachedTokens = Math.min(subagentInputTokens, safeNonNegInt(subagentCachedTokens));

  const inputTokens = mainInputTokens + subagentInputTokens;
  const outputTokens = mainOutputTokens + subagentOutputTokens;
  const cachedTokens = mainCachedTokens + subagentCachedTokens;
  const totalTokens = inputTokens + outputTokens;

  const countedSubagents = seenSubagentIds.size + anonymousInlineSubagentCount + anonymousExternalSubagentCount;
  const subagentCount = Math.max(countedSubagents, explicitSubagentCount);

  let tokensPerSec = 0;
  if (speedDurationMs > 0 && speedOutputTokens > 0) {
    const rawRate = speedOutputTokens / (speedDurationMs / 1000);
    if (Number.isFinite(rawRate) && rawRate > 0) {
      tokensPerSec = Number(Math.min(SPEED_SAMPLE_MAX_TOK_PER_SEC, rawRate).toFixed(1));
    }
  }
  const ttftMs = ttftCount > 0 ? Math.max(0, Math.round(ttftSumMs / ttftCount)) : 0;
  const turnCount = userTurnCount > 0 ? userTurnCount : (modelStepCount > 0 ? 1 : 0);
  const toolCallCount = explicitToolCallCount > 0 ? explicitToolCallCount : toolStepCount;
  const updatedAt = maxTsMs > 0 ? maxTsMs : fallbackNowMs;

  return {
    ok: true,
    conversationId,
    source: 'desktop_live',
    inputTokens,
    outputTokens,
    cachedTokens,
    totalTokens,
    mainInputTokens,
    mainOutputTokens,
    mainCachedTokens,
    subagentInputTokens,
    subagentOutputTokens,
    subagentCachedTokens,
    subagentCount,
    tokensPerSec,
    ttftMs,
    turnCount,
    messageCount: safeNonNegInt(messageCount),
    toolCallCount: safeNonNegInt(toolCallCount),
    updatedAt: safeNonNegInt(updatedAt, MAX_TELEMETRY_TS_MS),
  };
}

/**
 * 解析可用的 Antigravity Language Server 端点列表（环境变量优先，`daemon/hub_*.json` 活体守护进程回退）。
 * @param {{ env?: NodeJS.ProcessEnv, daemonDirs?: string[], discoverHubFn?: Function }} [opts]
 * @returns {Array<{ baseUrl: string, csrfToken: string, source: 'env' | 'daemon' }>}
 */
export function resolveLsServiceEndpoints({
  env = {},
  daemonDirs = [],
  discoverHubFn = discoverLiveHubDaemon,
} = {}) {
  const endpoints = [];
  const seen = new Set();

  const pushEndpoint = (baseUrl, csrfToken, source) => {
    const cleanUrl = normalizeLsBaseUrl(baseUrl);
    const cleanToken = typeof csrfToken === 'string' ? csrfToken.trim() : '';
    if (!cleanUrl || !cleanToken) return;
    const key = `${cleanUrl}|${cleanToken}`;
    if (seen.has(key)) return;
    seen.add(key);
    endpoints.push({ baseUrl: cleanUrl, csrfToken: cleanToken, source });
  };

  const envAddr = env?.ANTIGRAVITY_LS_ADDRESS;
  const envCsrf = env?.ANTIGRAVITY_CSRF_TOKEN;
  if (envAddr && envCsrf) {
    pushEndpoint(envAddr, envCsrf, 'env');
  }

  if (typeof discoverHubFn === 'function' && Array.isArray(daemonDirs)) {
    for (const dir of daemonDirs) {
      if (!dir) continue;
      let hub = null;
      try {
        hub = discoverHubFn(dir);
      } catch {
        hub = null;
      }
      if (!hub || typeof hub.csrfToken !== 'string' || !hub.csrfToken.trim()) continue;
      const httpPort = Number(hub.httpPort);
      const httpsPort = Number(hub.httpsPort);
      if (Number.isInteger(httpPort) && httpPort > 0 && httpPort < 65536) {
        pushEndpoint(`http://127.0.0.1:${httpPort}`, hub.csrfToken, 'daemon');
      } else if (Number.isInteger(httpsPort) && httpsPort > 0 && httpsPort < 65536) {
        pushEndpoint(`https://127.0.0.1:${httpsPort}`, hub.csrfToken, 'daemon');
      }
    }
  }

  return endpoints;
}

/**
 * 判定单次 `ask-question-answer` 在 LS RPC 优先尝试后的路由决策：
 * - LS RPC 成功 -> 直接完成并返回 200（`transport: 'ls_rpc'`，零窗口焦点依赖）；
 * - LS 明确找到等待步骤但答案匹配失败（如 `option_not_matched`）-> 直接返回 409；
 * - LS 不可用 / 无等待步骤 / RPC 调用失败 -> 平滑回退桌面 DOM 广播（若无桌面窗口则 503）。
 * @param {{ conversationId: string, requestId: string, action: 'submit'|'skip', rpcResult: { handled: boolean, statusCode?: number, body?: object, rpcFailed?: boolean, fallbackReason?: string }, hostCount: number }} params
 * @returns {{ useDomFallback: boolean, statusCode?: number, body?: object }}
 */
export function decideAskQuestionDispatch({
  conversationId,
  requestId,
  action,
  rpcResult,
  hostCount,
}) {
  if (rpcResult?.handled) {
    return {
      useDomFallback: false,
      statusCode: rpcResult.statusCode,
      body: rpcResult.body,
    };
  }
  const hasHost = Number.isFinite(Number(hostCount)) && Number(hostCount) > 0;
  if (hasHost) {
    return { useDomFallback: true };
  }
  if (
    rpcResult?.noWaitingStep ||
    rpcResult?.fallbackReason === 'no_waiting_ask_question_step'
  ) {
    const reason = rpcResult?.latestAskState === 'canceled'
      ? 'ask_question_canceled'
      : (rpcResult?.latestAskState === 'answered'
        ? 'ask_question_already_answered'
        : 'no_waiting_ask_question_step');
    return {
      useDomFallback: false,
      statusCode: 409,
      body: {
        ok: false,
        error: 'ask_panel_not_found',
        reason,
        conversationId,
        requestId,
        action,
        submitted: false,
        matchedQuestions: 0,
      },
    };
  }
  if (rpcResult?.fallbackReason === 'trajectory_not_found') {
    return {
      useDomFallback: false,
      statusCode: 409,
      body: {
        ok: false,
        error: 'ask_panel_not_found',
        reason: 'trajectory_not_found',
        conversationId,
        requestId,
        action,
        submitted: false,
        matchedQuestions: 0,
      },
    };
  }
  if (rpcResult?.rpcFailed) {
    return {
      useDomFallback: false,
      statusCode: 503,
      body: {
        ok: false,
        error: 'ask_rpc_failed',
        ...(rpcResult.fallbackReason ? { reason: rpcResult.fallbackReason } : {}),
        conversationId,
        requestId,
        action,
        submitted: false,
        matchedQuestions: 0,
      },
    };
  }
  return {
    useDomFallback: false,
    statusCode: 503,
    body: {
      ok: false,
      error: 'desktop_host_not_connected',
      ...(rpcResult?.fallbackReason ? { reason: rpcResult.fallbackReason } : {}),
      conversationId,
      requestId,
    },
  };
}

/**
 * 从 Windows agentapi.bat 内容中安全提取引号内的 `.exe` 可执行路径。
 * 示例：`@echo off\r\n"C:\...\language_server.exe" agentapi %*`
 * @param {string} batContent
 * @returns {string}
 */
export function parseAgentApiBatExe(batContent) {
  if (typeof batContent !== 'string' || !batContent) return '';
  const m = /"([^"\r\n]+\.exe)"/i.exec(batContent);
  if (!m || !m[1]) return '';
  const exe = m[1].trim();
  if (!exe || exe.includes('\0')) return '';
  return exe;
}

/**
 * 安全解析原生 `agentapi` 命令与前缀参数（绝不经过 cmd.exe 或 shell: true）：
 * 1. 优先读取 `env.ANTIGRAVITY_AGENTAPI_EXE` -> `{ exe, prefixArgs: ['agentapi'] }`
 * 2. Windows 回退检查 `<appDataDir>/bin/agentapi.bat`，解析引号内 `.exe` -> `{ exe, prefixArgs: ['agentapi'] }`
 * 3. POSIX 回退检查 `<appDataDir>/bin/agentapi` -> `{ exe, prefixArgs: [] }`
 * @param {object} [opts]
 * @returns {{ exe: string, prefixArgs: string[], source: string, batPath?: string } | null}
 */
export function resolveAgentApiCommand(opts = {}) {
  const env = opts.env || process.env;
  const appDataDirs = Array.isArray(opts.appDataDirs) ? opts.appDataDirs : [];
  const fsExists = typeof opts.fsExists === 'function' ? opts.fsExists : fs.existsSync;
  const fsReadFile = typeof opts.fsReadFile === 'function' ? opts.fsReadFile : fs.readFileSync;
  const platform = opts.platform || process.platform;

  const envExe = typeof env?.ANTIGRAVITY_AGENTAPI_EXE === 'string' ? env.ANTIGRAVITY_AGENTAPI_EXE.trim() : '';
  if (envExe && !envExe.includes('\0')) {
    return { exe: envExe, prefixArgs: ['agentapi'], source: 'env' };
  }

  for (const dir of appDataDirs) {
    if (!dir || typeof dir !== 'string') continue;
    const dirPathMod =
      platform === 'win32' && (process.platform === 'win32' || /^[A-Za-z]:[\\/]/.test(dir) || dir.includes('\\'))
        ? path.win32
        : path.posix;
    if (platform === 'win32') {
      const batPath = dirPathMod.join(dir, 'bin', 'agentapi.bat');
      try {
        if (!fsExists(batPath)) continue;
        const content = fsReadFile(batPath, 'utf8');
        const exe = parseAgentApiBatExe(content);
        if (exe) {
          return { exe, prefixArgs: ['agentapi'], source: 'agentapi.bat', batPath };
        }
      } catch {
        continue;
      }
    } else {
      const binPath = dirPathMod.join(dir, 'bin', 'agentapi');
      try {
        if (fsExists(binPath)) {
          return { exe: binPath, prefixArgs: [], source: 'agentapi-bin' };
        }
      } catch {
        continue;
      }
    }
  }

  return null;
}

/**
 * 以 `shell: false` 与 `windowsHide: true` 拉起原生 `agentapi` 子进程。
 * @param {string[]} subArgs
 * @param {object} [opts]
 */
export function spawnAgentApi(subArgs, opts = {}) {
  const cmd = resolveAgentApiCommand(opts);
  if (!cmd) {
    const err = new Error('agentapi binary unavailable');
    err.code = 'AGENTAPI_UNAVAILABLE';
    throw err;
  }
  const spawnFn = typeof opts.spawnFn === 'function' ? opts.spawnFn : spawnChild;
  const env = opts.env || process.env;
  const finalArgs = [...cmd.prefixArgs, ...(Array.isArray(subArgs) ? subArgs : [])];
  return spawnFn(cmd.exe, finalArgs, {
    shell: false,
    windowsHide: true,
    env,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

/**
 * 执行一次 `agentapi` 子命令并带超时与输出长度上限保护。
 * @param {string[]} subArgs
 * @param {object} [opts]
 * @returns {Promise<{ ok: boolean, code: number | null, stdout: string, stderr: string, reason?: string }>}
 */
export function runAgentApiCommand(subArgs, opts = {}) {
  const timeoutMs = Math.max(500, Number(opts.timeoutMs) || DEFAULT_AGENTAPI_TIMEOUT_MS);
  const env = opts.env || process.env;

  return new Promise((resolve) => {
    let child;
    try {
      child = spawnAgentApi(subArgs, opts);
    } catch (err) {
      resolve({
        ok: false,
        code: null,
        stdout: '',
        stderr: '',
        reason: redactSensitiveText(err?.message || 'agentapi_unavailable', env),
      });
      return;
    }

    if (!child || typeof child.once !== 'function') {
      resolve({
        ok: false,
        code: null,
        stdout: '',
        stderr: '',
        reason: 'agentapi_invalid_child_process',
      });
      return;
    }

    const stdoutChunks = [];
    const stderrChunks = [];
    let stdoutBytes = 0;
    let stderrBytes = 0;
    let settled = false;

    const finish = (result) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(result);
    };

    const timer = setTimeout(() => {
      try {
        if (child.exitCode === null && child.signalCode === null && !child.killed) {
          child.kill();
        }
      } catch {}
      finish({
        ok: false,
        code: null,
        stdout: Buffer.concat(stdoutChunks).toString('utf8'),
        stderr: redactSensitiveText(Buffer.concat(stderrChunks).toString('utf8'), env),
        reason: `agentapi timed out after ${timeoutMs}ms`,
      });
    }, timeoutMs);
    timer.unref?.();

    child.stdout?.on('data', (chunk) => {
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      if (stdoutBytes < MAX_AGENTAPI_OUTPUT_BYTES) {
        const take = buf.subarray(0, MAX_AGENTAPI_OUTPUT_BYTES - stdoutBytes);
        stdoutChunks.push(take);
        stdoutBytes += take.length;
      }
    });
    child.stdout?.on('error', () => {});

    child.stderr?.on('data', (chunk) => {
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      if (stderrBytes < MAX_AGENTAPI_OUTPUT_BYTES) {
        const take = buf.subarray(0, MAX_AGENTAPI_OUTPUT_BYTES - stderrBytes);
        stderrChunks.push(take);
        stderrBytes += take.length;
      }
    });
    child.stderr?.on('error', () => {});

    child.once('error', (err) => {
      finish({
        ok: false,
        code: null,
        stdout: Buffer.concat(stdoutChunks).toString('utf8'),
        stderr: redactSensitiveText(Buffer.concat(stderrChunks).toString('utf8'), env),
        reason: redactSensitiveText(err?.message || 'agentapi_spawn_error', env),
      });
    });

    child.once('close', (code) => {
      const stdout = Buffer.concat(stdoutChunks).toString('utf8');
      const stderr = redactSensitiveText(Buffer.concat(stderrChunks).toString('utf8'), env);
      if (code === 0) {
        finish({ ok: true, code: 0, stdout, stderr });
      } else {
        const detail = stderr.trim() || `exit code ${code}`;
        finish({ ok: false, code, stdout, stderr, reason: redactSensitiveText(detail, env) });
      }
    });
  });
}

function extractUserInputText(rawContent) {
  let text = String(rawContent || '');
  const reqMatch = /<USER_REQUEST>([\s\S]*?)<\/USER_REQUEST>/i.exec(text);
  if (reqMatch) {
    text = reqMatch[1];
  }
  text = text.replace(/<ADDITIONAL_METADATA>[\s\S]*?<\/ADDITIONAL_METADATA>/gi, '');
  return text.trim();
}

const MESSAGE_UUID_SENDER_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MESSAGE_TASK_SENDER_RE = /(?:^|\/)task-\d+$/i;
const ALLOWED_AGENTAPI_USER_SENDERS = new Set(['mobile', 'user']);
const ALLOWED_MOBILE_FALLBACK_TITLES = new Set(['gemineko 手机端']);

/**
 * 结构化解析 `SYSTEM + SYSTEM_MESSAGE` 中的 `[Message]` 头部与首个 `content=` 正文。
 * 采用严格白名单策略判定可渲染为用户气泡的消息（仅显式移动端/用户来源且正文非系统通知），
 * 彻底过滤子代理 UUID、后台任务 `task-*`、`system`/`monitor` 及一切未知来源，防止在手机端误渲染为用户本人气泡（#42）。
 * @param {string} rawContent
 * @returns {string}
 */
export function extractAgentApiMessageText(rawContent) {
  let envelope = String(rawContent || '').trimStart();
  if (/^The following is a <SYSTEM_MESSAGE>/i.test(envelope)) {
    envelope = envelope.replace(/^The following is a <SYSTEM_MESSAGE>[^\r\n]*[\r\n]+/i, '').trimStart();
  }

  const msgMatch = /^(?:<SYSTEM_MESSAGE>\s*)?\[Message\][ \t]+/i.exec(envelope);
  if (!msgMatch) return '';

  const headerStart = msgMatch[0].length;
  const contentMatch = /(?:^|[ \t])(content=)/i.exec(envelope.slice(headerStart));
  if (!contentMatch) return '';

  const eqOffset = headerStart + contentMatch.index + (contentMatch[0].length - contentMatch[1].length);
  const headerPart = envelope.slice(headerStart, eqOffset);
  // [Message] 头部必须在单行内完成键值对声明，防止正文跨行伪造 header
  if (/[\r\n]/.test(headerPart)) return '';

  let body = envelope.slice(eqOffset + 'content='.length);
  const endIdx = body.indexOf('</SYSTEM_MESSAGE>');
  if (endIdx !== -1) {
    body = body.slice(0, endIdx);
  }
  body = body.trim();
  if (!body) return '';

  // 正文系统通知前置拦截（无论 sender 为何均不允许透传为用户气泡）
  if (
    /^\[(?:swarm|quota|notice)\]/i.test(body) ||
    /^Task id\s*"/i.test(body) ||
    /^Background command is still running after \d+s:/i.test(body)
  ) {
    return '';
  }

  const senderMatch = /(?:^|\s)sender=([^\s]+)/i.exec(headerPart);
  const sender = senderMatch ? senderMatch[1].trim().toLowerCase() : '';

  const titleMatch = /(?:^|\s)title=("[^"]*"|'[^']*'|.+?)(?=\s+[a-z0-9_]+=|$)/i.exec(headerPart);
  let title = titleMatch ? titleMatch[1].trim() : '';
  if ((title.startsWith('"') && title.endsWith('"')) || (title.startsWith("'") && title.endsWith("'"))) {
    title = title.slice(1, -1).trim();
  }

  // 显式拦截图谱：系统/监控、后台任务 */task-*、子代理 UUID
  if (
    sender === 'system' ||
    sender === 'monitor' ||
    MESSAGE_TASK_SENDER_RE.test(sender) ||
    MESSAGE_UUID_SENDER_RE.test(sender)
  ) {
    return '';
  }

  // 严格白名单：仅允许显式 mobile/user 发送者，或未带非用户 sender 且带显式手机端降级 title
  const isAllowedUserSender = ALLOWED_AGENTAPI_USER_SENDERS.has(sender);
  const isAllowedFallbackTitle = !sender && ALLOWED_MOBILE_FALLBACK_TITLES.has(title.toLowerCase());
  if (!isAllowedUserSender && !isAllowedFallbackTitle) {
    return '';
  }

  return body;
}

function truncateToolSummary(rawText) {
  const text = String(rawText || '').trim();
  if (!text) return '';
  if (text.length <= TOOL_SUMMARY_MAX_CHARS) return text;
  return `${text.slice(0, TOOL_SUMMARY_MAX_CHARS - 3)}...`;
}

/**
 * 从单条原始 transcript JSON 行提取模型标识（兼容顶层字段与 `plannerResponse` 嵌套结构）。
 * 即便该行因仅含工具调用或系统事件被 `normalizeTranscriptRow` 忽略，仍可保留真实模型信息。
 * @param {any} row
 * @returns {string | null}
 */
export function extractTranscriptRowModel(row) {
  if (!row || typeof row !== 'object') return null;
  const candidates = [
    row.model,
    row.modelName,
    row.model_name,
    row.plannerResponse?.model,
    row.plannerResponse?.modelName,
    row.plannerResponse?.model_name,
    row.planner_response?.model,
    row.planner_response?.modelName,
    row.planner_response?.model_name,
    row.metadata?.model,
  ];
  for (const val of candidates) {
    if (typeof val === 'string') {
      const trimmed = val.trim();
      if (trimmed) return trimmed;
    }
  }
  return null;
}

function extractConversationModelFromRpc(data) {
  if (!data || typeof data !== 'object') return null;
  const candidates = [
    data.activeModel,
    data.model,
    data.selectedModel,
    data.state?.activeModel,
    data.state?.model,
    data.state?.selectedModel,
    data.metadata?.model,
    data.metadata?.activeModel,
    data.conversation?.activeModel,
    data.conversation?.model,
    data.conversation?.state?.activeModel,
    data.conversation?.state?.model,
    data.conversation?.metadata?.model,
  ];
  for (const val of candidates) {
    if (typeof val === 'string') {
      const trimmed = val.trim();
      if (trimmed) return trimmed;
    }
  }
  return null;
}

/**
 * 解析单行 `transcript.jsonl` 对象，返回标准化条目或 `null`（忽略噪声行）。
 * @param {any} row
 * @param {number} [fallbackStepIndex]
 * @returns {object | null}
 */
export function normalizeTranscriptRow(row, fallbackStepIndex = 0) {
  if (!row || typeof row !== 'object') return null;

  const source = String(row.source || '').toUpperCase();
  const type = String(row.type || '').toUpperCase();
  const rawStep = row.step_index ?? row.stepIndex;
  const stepIndex = Number.isFinite(Number(rawStep)) ? Math.trunc(Number(rawStep)) : fallbackStepIndex;
  const createdAt = row.created_at || row.createdAt || null;

  // 忽略 SYSTEM_SDK（如 SessionStart hook）
  if (source === 'SYSTEM_SDK') {
    return null;
  }

  // 1. USER_EXPLICIT + USER_INPUT
  if (source === 'USER_EXPLICIT' && type === 'USER_INPUT') {
    const text = extractUserInputText(row.content);
    if (!text) return null;
    if (/^Background command is still running after \d+s:/i.test(text.trim())) {
      return null;
    }
    return {
      stepIndex,
      role: 'user',
      kind: 'text',
      text,
      createdAt,
    };
  }

  // 2. SYSTEM + SYSTEM_MESSAGE（仅保留 agentapi send-message 投递的续聊消息）
  if (source === 'SYSTEM' && type === 'SYSTEM_MESSAGE') {
    const text = extractAgentApiMessageText(row.content);
    if (text && /^Background command is still running after \d+s:/i.test(text.trim())) {
      return null;
    }
    if (!text) return null;
    return {
      stepIndex,
      role: 'user',
      kind: 'text',
      text,
      source: 'agentapi',
      createdAt,
    };
  }

function extractAskQuestionsFromToolCalls(toolCalls) {
  if (!Array.isArray(toolCalls) || toolCalls.length === 0) return [];
  const out = [];
  for (const call of toolCalls) {
    if (!call || typeof call !== 'object') continue;
    if (String(call.name || '').toLowerCase() !== 'ask_question') continue;
    const rawQuestions = call.args?.questions;
    let parsedList = null;
    if (Array.isArray(rawQuestions)) {
      parsedList = rawQuestions;
    } else if (typeof rawQuestions === 'string' && rawQuestions.trim()) {
      try {
        const val = JSON.parse(rawQuestions);
        if (Array.isArray(val)) parsedList = val;
      } catch {
        // 忽略非法 JSON
      }
    }
    if (!Array.isArray(parsedList)) continue;
    for (const q of parsedList) {
      if (!q || typeof q !== 'object') continue;
      const question = String(q.question || '').trim();
      const options = Array.isArray(q.options)
        ? q.options.map((o) => String(o || '').trim()).filter(Boolean)
        : [];
      if (!question || options.length === 0) continue;
      out.push({
        question,
        options,
        multiSelect: Boolean(q.is_multi_select ?? q.multiSelect),
      });
    }
  }
  return out;
}

function extractStepsFromToolCalls(toolCalls) {
  if (!Array.isArray(toolCalls) || toolCalls.length === 0) return [];
  let latestSteps = [];
  for (const call of toolCalls) {
    if (!call || typeof call !== 'object') continue;
    if (String(call.name || '').toLowerCase() !== 'update_steps') continue;
    const rawSteps = call.args?.steps;
    let parsedList = null;
    if (Array.isArray(rawSteps)) {
      parsedList = rawSteps;
    } else if (typeof rawSteps === 'string' && rawSteps.trim()) {
      try {
        const val = JSON.parse(rawSteps);
        if (Array.isArray(val)) parsedList = val;
      } catch {
        // 忽略非法 JSON
      }
    }
    if (!Array.isArray(parsedList)) continue;
    const normalized = [];
    for (const item of parsedList) {
      if (!item || typeof item !== 'object') continue;
      const title = String(item.title || '').trim();
      if (!title) continue;
      const rawStatus = String(item.status || 'pending').trim().toLowerCase();
      const status = ['pending', 'in_progress', 'done', 'skipped', 'failed'].includes(rawStatus)
        ? rawStatus
        : 'pending';
      normalized.push({ title, status });
    }
    if (normalized.length > 0) {
      latestSteps = normalized;
    }
  }
  return latestSteps;
}

  // 3. MODEL + PLANNER_RESPONSE
  if (source === 'MODEL' && type === 'PLANNER_RESPONSE') {
    const content = typeof row.content === 'string' ? row.content.trim() : '';
    const askQuestions = extractAskQuestionsFromToolCalls(row.tool_calls);
    const steps = extractStepsFromToolCalls(row.tool_calls);
    if (!content && askQuestions.length === 0 && steps.length === 0) return null;
    const entry = {
      stepIndex,
      role: 'assistant',
      kind: 'text',
      text: content,
      model: extractTranscriptRowModel(row),
      inputTokens: Number.isFinite(Number(row.input_tokens)) ? Number(row.input_tokens) : 0,
      outputTokens: Number.isFinite(Number(row.output_tokens)) ? Number(row.output_tokens) : 0,
      cacheReadTokens: Number.isFinite(Number(row.cache_read_tokens)) ? Number(row.cache_read_tokens) : 0,
      createdAt,
    };
    if (askQuestions.length > 0) {
      entry.askQuestions = askQuestions;
    }
    if (steps.length > 0) {
      entry.steps = steps;
    }
    return entry;
  }

  // 4. MODEL + GENERIC（工具执行摘要）
  if (source === 'MODEL' && type === 'GENERIC') {
    const rawStr = String(row.content || '');
    const cleanedBody = rawStr
      .split(/\r?\n/)
      .filter((line) => !/^\s*(?:Created|Completed)\s+At\s*:/i.test(line))
      .join('\n')
      .trim();
    if (/^ok$/i.test(cleanedBody)) {
      return null;
    }
    const summary = truncateToolSummary(rawStr);
    if (!summary) return null;
    return {
      stepIndex,
      role: 'assistant',
      kind: 'tool',
      status: typeof row.status === 'string' && row.status ? row.status : null,
      text: summary,
      createdAt,
    };
  }

  // 5. 错误/中断条目兜底（避免主会话执行中断在手机端静默消失）
  const rowStatusUpper = String(row.status || '').toUpperCase();
  const rowErrorText =
    typeof row.error === 'string'
      ? row.error.trim()
      : typeof row.error?.message === 'string'
        ? row.error.message.trim()
        : typeof row.errorMessage === 'string'
          ? row.errorMessage.trim()
          : '';
  if (
    type.includes('ERROR') ||
    rowStatusUpper === 'ERROR' ||
    rowStatusUpper === 'FAILED' ||
    rowStatusUpper === 'TERMINATED' ||
    rowErrorText
  ) {
    const rawMsg = rowErrorText || String(row.content || row.message || '').trim() || `Agent 执行异常中断（${rowStatusUpper || type}）`;
    return {
      stepIndex,
      role: 'assistant',
      kind: 'error',
      status: rowStatusUpper || 'ERROR',
      text: rawMsg,
      createdAt,
    };
  }

  return null;
}

/**
 * 解析完整或增量 `transcript.jsonl` 文本行数组，并在过滤空正文行前保留最后出现的真实模型标识。
 * @param {string} rawText
 * @param {number} [startLineIndex]
 * @returns {{ entries: object[], lastStepIndex: number, activeModel: string | null }}
 */
export function parseTranscriptText(rawText, startLineIndex = 0) {
  const lines = String(rawText || '').split(/\r?\n/);
  const entries = [];
  let lastStepIndex = -1;
  let activeModel = null;

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i].trim();
    if (!line) continue;
    let row;
    try {
      row = JSON.parse(line);
    } catch {
      continue;
    }
    // 先从原始行采集模型标识，避免仅含工具调用/思考而无正文的轮次被过滤后丢失 activeModel
    const rowModel = extractTranscriptRowModel(row);
    if (rowModel) {
      activeModel = rowModel;
    }
    const entry = normalizeTranscriptRow(row, startLineIndex + i);
    if (!entry) continue;
    entries.push(entry);
    if (entry.stepIndex > lastStepIndex) {
      lastStepIndex = entry.stepIndex;
    }
  }

  return { entries, lastStepIndex, activeModel };
}

/**
 * 解析 `new-conversation` stdout JSON 中的 `conversationId`。
 * @param {string} stdout
 * @returns {string}
 */
export function extractNewConversationIdFromOutput(stdout) {
  const raw = String(stdout || '').trim();
  if (!raw) return '';

  const tryExtract = (obj) => {
    const cid =
      obj?.response?.newConversation?.conversationId ||
      obj?.newConversation?.conversationId ||
      obj?.response?.conversationId ||
      obj?.conversationId ||
      obj?.id ||
      '';
    return typeof cid === 'string' ? cid.trim() : '';
  };

  try {
    const cid = tryExtract(JSON.parse(raw));
    if (cid) return cid;
  } catch {}

  const lines = raw.split(/\r?\n/).reverse();
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed.startsWith('{')) continue;
    try {
      const cid = tryExtract(JSON.parse(trimmed));
      if (cid) return cid;
    } catch {}
  }

  const firstBrace = raw.indexOf('{');
  const lastBrace = raw.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    try {
      const cid = tryExtract(JSON.parse(raw.slice(firstBrace, lastBrace + 1)));
      if (cid) return cid;
    } catch {}
  }

  return '';
}

function normalizeLsBaseUrl(rawAddress) {
  const raw = String(rawAddress || '').trim();
  if (!raw) return '';
  if (/^https?:\/\//i.test(raw)) {
    return raw.replace(/\/+$/, '');
  }
  return `http://${raw.replace(/\/+$/, '')}`;
}

function sanitizeTitleForFlag(rawTitle) {
  const cleaned = String(rawTitle || '')
    .replace(/[\x00-\x1f\x7f]/g, ' ')
    .trim();
  if (!cleaned) return '';
  return Array.from(cleaned).slice(0, MAX_TITLE_CHARS).join('').trim();
}

export function normalizeWorkspacePathKey(rawPath, platform = process.platform) {
  let raw = String(rawPath || '').trim();
  if (!raw || /[\x00-\x1f\x7f]/.test(raw)) return '';
  if (/^file:\/\//i.test(raw)) {
    const decoded = fileUriToReadablePath(raw);
    if (!decoded) return '';
    raw = decoded;
  }
  let norm = raw.replace(/\\/g, '/').replace(/\/+/g, '/');
  if (!norm) return '';
  if (/^[a-zA-Z]:$/.test(norm)) {
    norm = `${norm}/`;
  }
  if (norm.length > 1 && !/^[a-zA-Z]:\/$/.test(norm)) {
    norm = norm.replace(/\/+$/, '');
  }
  if (/^[a-zA-Z]:\//.test(norm) || platform === 'win32') {
    return norm.toLowerCase();
  }
  return norm;
}

const TIER_MODEL_ALIASES = new Set([
  'pro',
  'flash',
  'flash_lite',
  'flash-lite',
  'auto',
  'default',
  'orchestrator',
  'gemini-pro-orchestrator',
  'gemini-pro-orchestrator-neon',
]);
const EFFORT_SUFFIX_RE = /-(?:minimal|low|medium|high|xhigh|extra-high|max)$/i;
const FIXED_EFFORT_MODEL_RE = /^(?:gpt-6-2-(?:sol|astra)|gpt-oss(?:-.+)?|o1-mini|o3-mini)$/i;

/**
 * 将手机端传入的基础模型与推理档位（effort）映射为桌面端合法模型 ID。
 * - 未传 effort 时原样保留基础模型；
 * - tier 别名（pro/flash/flash_lite/orchestrator）与固定档位模型（gpt-6-2-sol 等）不拼接档位后缀；
 * - 已带档位后缀的常规模型会先剥离旧后缀再拼接新 effort，避免重复拼接。
 * @param {string} rawModel
 * @param {string} [rawEffort]
 * @returns {string}
 */
export function resolveConversationModelId(rawModel, rawEffort = '') {
  const model = typeof rawModel === 'string' ? rawModel.trim() : '';
  if (!model) return '';

  let effort = typeof rawEffort === 'string' ? rawEffort.trim().toLowerCase() : '';
  if (effort === 'x-high' || effort === 'extra-high' || effort === 'extra_high') {
    effort = 'xhigh';
  }
  if (!effort || !/^(minimal|low|medium|high|xhigh|max)$/.test(effort)) {
    return model;
  }

  if (TIER_MODEL_ALIASES.has(model.toLowerCase())) {
    return model;
  }

  const strippedBase = model.replace(EFFORT_SUFFIX_RE, '');
  const baseModel = strippedBase || model;
  if (FIXED_EFFORT_MODEL_RE.test(baseModel)) {
    return baseModel;
  }

  const candidate = `${baseModel}-${effort}`;
  return MODEL_ID_RE.test(candidate) ? candidate : model;
}

/**
 * 判断 `CreateConversation` RPC 失败是否属于模型参数解析/校验错误（应剥离 `model` 重试，而非直接跌落到 `agentapi`）。
 * @param {{ ok?: boolean, status?: number, errorBody?: string, reason?: string } | null | undefined} rpcResult
 * @param {string} sentModel
 * @returns {boolean}
 */
export function isModelResolutionRpcError(rpcResult, sentModel) {
  if (!sentModel || !rpcResult || rpcResult.ok) return false;
  if (rpcResult.status === 400 || rpcResult.status === 422) return true;
  const detail = `${rpcResult.errorBody || ''} ${rpcResult.reason || ''}`;
  return /\b(?:unknown|invalid|unsupported|unrecognized)\s+model\b|\bmodel\s+(?:not\s+found|invalid|unknown|unsupported|parse)\b|\binvalid_argument\b/i.test(detail);
}

/**
 * 解析单个 `~/.gemini/config/projects/*.json` 记录，兼容 `folderUri` 与 `gitFolder.folderUri`，并识别 `data.sidecar` 内部项目。
 * @param {any} data
 * @param {string} [fallbackId]
 * @returns {{ id: string, name: string, folderPath: string | null, folderPaths: string[], folderUri: string | null, builtin: boolean, isSidecar: boolean, sidecarId: string | null } | null}
 */
export function parseProjectRecord(data, fallbackId = '') {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return null;
  const id = typeof data.id === 'string' && data.id.trim()
    ? data.id.trim()
    : String(fallbackId || '').trim();
  if (!id) return null;

  const resources = Array.isArray(data?.projectResources?.resources) ? data.projectResources.resources : [];
  const uris = [];
  const folderPaths = [];
  for (const r of resources) {
    if (!r || typeof r !== 'object') continue;
    const candidates = [r.folderUri, r.gitFolder?.folderUri];
    for (const raw of candidates) {
      if (typeof raw !== 'string') continue;
      const uri = raw.trim();
      if (!uri) continue;
      uris.push(uri);
      const decoded = fileUriToReadablePath(uri);
      if (decoded && !folderPaths.includes(decoded)) {
        folderPaths.push(decoded);
      }
    }
  }

  const folderUri = uris[0] || null;
  const folderPath = folderPaths[0] || (folderUri ? fileUriToReadablePath(folderUri) || null : null);
  const name = typeof data.name === 'string' && data.name.trim() ? data.name.trim() : id;
  const builtin = BUILTIN_PROJECT_IDS.has(id);
  const sidecarId = typeof data?.sidecar?.sidecarId === 'string' && data.sidecar.sidecarId.trim()
    ? data.sidecar.sidecarId.trim()
    : null;
  const isSidecar = Boolean(
    sidecarId ||
    data?.sidecar === true ||
    (data?.sidecar && typeof data.sidecar === 'object' && Object.keys(data.sidecar).length > 0),
  );

  return {
    id,
    name,
    folderPath,
    folderPaths,
    folderUri,
    builtin,
    isSidecar,
    sidecarId,
  };
}

/**
 * 结合请求体传入的 `projectId` 与 `workspacePath` / `cwd` 解析最终目标工作区：
 * - 拒绝绑定 `isSidecar` 内部项目；
 * - 未传有效 `projectId` 时通过已扫描项目反查 `projectId`（主路径优先于多根附加路径）；
 * - 命中已有项目时补全或校准最终 `workspacePath`。
 * @param {object} opts
 * @returns {{ projectId: string, workspacePath: string | null }}
 */
export function resolveWorkspaceTarget({
  projectId = '',
  workspacePath = '',
  cwd = '',
  projects = [],
  byId = null,
  platform = process.platform,
} = {}) {
  const projectList = Array.isArray(projects) ? projects : [];
  const lookupMap = byId instanceof Map
    ? byId
    : new Map(projectList.filter((p) => p && p.id).map((p) => [p.id, p]));

  const rawPid = typeof projectId === 'string' ? projectId.trim() : '';
  const rawPathInput = (typeof workspacePath === 'string' && workspacePath.trim())
    ? workspacePath.trim()
    : ((typeof cwd === 'string' && cwd.trim()) ? cwd.trim() : '');
  const inputKey = rawPathInput ? normalizeWorkspacePathKey(rawPathInput, platform) : '';

  const findByWorkspaceKey = (key) => {
    if (!key) return null;
    const candidates = projectList.filter((p) => p && !p.isSidecar);
    // 1. 优先精确命中非内置项目的主 folderPath
    for (const p of candidates) {
      if (p.builtin) continue;
      if (p.folderPath && normalizeWorkspacePathKey(p.folderPath, platform) === key) {
        return { project: p, matchedPath: p.folderPath };
      }
    }
    // 2. 其次命中多根工作区附加 folderPaths（如 gitFolder.folderUri）
    for (const p of candidates) {
      if (p.builtin) continue;
      const paths = Array.isArray(p.folderPaths) ? p.folderPaths : [];
      for (const fp of paths) {
        if (fp && normalizeWorkspacePathKey(fp, platform) === key) {
          return { project: p, matchedPath: fp };
        }
      }
    }
    // 3. 兜底匹配带路径的内置项目
    for (const p of candidates) {
      if (!p.builtin) continue;
      const paths = Array.isArray(p.folderPaths) && p.folderPaths.length > 0
        ? p.folderPaths
        : (p.folderPath ? [p.folderPath] : []);
      for (const fp of paths) {
        if (fp && normalizeWorkspacePathKey(fp, platform) === key) {
          return { project: p, matchedPath: fp };
        }
      }
    }
    return null;
  };

  const matchedById = rawPid ? (lookupMap.get(rawPid) || null) : null;
  const isSidecarPid = Boolean(matchedById?.isSidecar);

  if (rawPid && !isSidecarPid) {
    if (matchedById && !matchedById.builtin) {
      let resolvedPath = matchedById.folderPath || null;
      if (inputKey) {
        const paths = Array.isArray(matchedById.folderPaths) ? matchedById.folderPaths : [];
        const exactSub = paths.find((fp) => normalizeWorkspacePathKey(fp, platform) === inputKey);
        if (exactSub) resolvedPath = exactSub;
      }
      return { projectId: matchedById.id, workspacePath: resolvedPath };
    }
    // builtin 或未在 projects/ 建档的 ID：若请求同时带了路径且能反查到真实工作区，则优先使用反查结果
    if (inputKey) {
      const found = findByWorkspaceKey(inputKey);
      if (found) {
        return { projectId: found.project.id, workspacePath: found.matchedPath };
      }
    }
    return { projectId: rawPid, workspacePath: matchedById?.folderPath || null };
  }

  if (inputKey) {
    const found = findByWorkspaceKey(inputKey);
    if (found) {
      return { projectId: found.project.id, workspacePath: found.matchedPath };
    }
  }

  return { projectId: '', workspacePath: null };
}

/**
 * 构造 `agentapi new-conversation` 子进程的隔离环境变量副本（绝不修改宿主 `env`）。
 * 若目标 `projectId` 有效则显式覆盖 `ANTIGRAVITY_PROJECT_ID`，否则删除以防继承 Sidecar 自身内部项目 ID（#46）。
 * @param {Record<string, string | undefined>} baseEnv
 * @param {string} targetProjectId
 * @returns {Record<string, string | undefined>}
 */
export function buildAgentApiNewConversationEnv(baseEnv, targetProjectId) {
  const childEnv = { ...(baseEnv && typeof baseEnv === 'object' ? baseEnv : {}) };
  const pid = typeof targetProjectId === 'string' ? targetProjectId.trim() : '';
  if (pid && isValidProjectId(pid)) {
    childEnv.ANTIGRAVITY_PROJECT_ID = pid;
  } else {
    delete childEnv.ANTIGRAVITY_PROJECT_ID;
  }
  return childEnv;
}

export function validateAndResolveWorkspacePath(rawFolderPath, { platform = process.platform, fsStat = fs.statSync } = {}) {
  if (typeof rawFolderPath !== 'string') {
    return { ok: false, status: 400, error: '目录路径不能为空' };
  }
  const trimmed = rawFolderPath.trim();
  if (!trimmed || /[\x00-\x1f\x7f]/.test(trimmed)) {
    return { ok: false, status: 400, error: '目录路径包含非法字符' };
  }
  if (/^[\\/]{2}/.test(trimmed)) {
    return { ok: false, status: 400, error: '不支持 UNC 网络路径' };
  }

  let resolved = '';
  if (platform === 'win32') {
    if (!/^[a-zA-Z]:[\\/]/.test(trimmed) || !path.win32.isAbsolute(trimmed)) {
      return { ok: false, status: 400, error: '工作区路径必须是绝对路径' };
    }
    resolved = path.win32.resolve(trimmed);
    if (resolved.startsWith('\\\\') || !/^[a-zA-Z]:\\/.test(resolved)) {
      return { ok: false, status: 400, error: '不支持 UNC 网络路径' };
    }
  } else {
    if (!trimmed.startsWith('/') || !path.posix.isAbsolute(trimmed)) {
      return { ok: false, status: 400, error: '工作区路径必须是绝对路径' };
    }
    resolved = path.posix.resolve(trimmed);
  }

  let st;
  try {
    st = fsStat(resolved);
  } catch (err) {
    const isNotFound = !err || !err.code || err.code === 'ENOENT';
    return {
      ok: false,
      status: 400,
      ...(isNotFound ? { reason: 'not-found' } : {}),
      error: '目录不存在或不是有效文件夹',
    };
  }
  if (!st) {
    return { ok: false, status: 400, reason: 'not-found', error: '目录不存在或不是有效文件夹' };
  }
  if (!st.isDirectory()) {
    return { ok: false, status: 400, error: '目录不存在或不是有效文件夹' };
  }

  return { ok: true, resolved };
}

function writeJsonAtomicSafe(filePath, content, { fsMkdir = fs.mkdirSync, fsWriteFile = fs.writeFileSync, fsRename = fs.renameSync, fsUnlink = fs.unlinkSync } = {}) {
  const dir = path.dirname(filePath);
  fsMkdir(dir, { recursive: true });
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.${randomBytes(4).toString('hex')}.tmp`;
  fsWriteFile(tmpPath, content, 'utf8');
  try {
    fsRename(tmpPath, filePath);
  } catch (err) {
    if (err && (err.code === 'EPERM' || err.code === 'EBUSY' || err.code === 'EACCES')) {
      fsWriteFile(filePath, content, 'utf8');
      try { fsUnlink(tmpPath); } catch {}
      return;
    }
    try { fsUnlink(tmpPath); } catch {}
    throw err;
  }
}

function extractConversationIdFromRpc(data) {
  if (!data || typeof data !== 'object') return '';
  const cid =
    data?.conversationId ||
    data?.id ||
    data?.conversation?.id ||
    data?.conversation?.conversationId ||
    data?.newConversation?.conversationId ||
    data?.response?.conversationId ||
    data?.response?.newConversation?.conversationId ||
    '';
  return typeof cid === 'string' ? cid.trim() : '';
}

/**
 * 创建 L1 桌面原生会话直连服务。
 * @param {object} [deps]
 */
/**
 * 在指定会话日志目录中优先挑选完整无截断日志 `transcript_full.jsonl`，缺失时回退紧凑日志 `transcript.jsonl`。
 * @param {string} logsDir 会话日志目录路径
 * @param {(p: string) => boolean} [existsFn] 文件存在检查函数
 * @returns {string} 命中的日志绝对路径，均不存在时返回空字符串
 */
const ACTIVE_RUN_STATE_RE = /(RUNNING|IN_PROGRESS|STREAMING|WORKING)/i;
const BG_TASK_START_RE = /Tool is running as a background task with task id:\s*([^\s"'\\<>\r\n]+)/g;
const BG_TASK_FINISH_RE = /Task id ["']([^"']+)["'] finished/g;
const DEFAULT_BG_TASK_ACTIVE_WINDOW_MS = 15 * 60 * 1000;

/**
 * 判断原始 `runState` 字符串是否表示运行中。
 * @param {string} rawState
 * @returns {boolean}
 */
export function isActiveDesktopRunState(rawState) {
  return ACTIVE_RUN_STATE_RE.test(String(rawState || '').trim());
}

/**
 * 合成单个桌面会话的真实运行状态（解决多代理/子会话或后台任务等待间隙主会话闪断为 IDLE 的问题）：
 * 1. RPC 原始 `runState` 处于运行态则直接返回 `RUN_STATE_RUNNING`；
 * 2. 同 `rootConversationId` 下存在运行中的子会话（`hasRunningChild`）时向上传播为 `RUN_STATE_RUNNING`；
 * 3. 在活跃窗口内（默认 15 分钟），若 `transcriptTail` 尾部存在未收到 `finished` 通知的后台任务
 *    或最近 2 条步骤中存在 `status === "RUNNING"`，则提升为 `RUN_STATE_RUNNING`；
 * 4. 超过活跃窗口或后台任务已全部结束时保持原 `RUN_STATE_IDLE`，防止僵尸状态。
 *
 * @param {object} [opts]
 * @param {string} [opts.rpcRunState]
 * @param {boolean} [opts.hasRunningChild=false]
 * @param {string} [opts.transcriptTail='']
 * @param {number} [opts.lastActivityMs=0]
 * @param {number} [opts.nowMs=Date.now()]
 * @param {number} [opts.backgroundTaskWindowMs=900000]
 * @returns {string}
 */
export function inferEffectiveSessionRunState({
  rpcRunState = '',
  hasRunningChild = false,
  transcriptTail = '',
  lastActivityMs = 0,
  nowMs = Date.now(),
  backgroundTaskWindowMs = DEFAULT_BG_TASK_ACTIVE_WINDOW_MS,
} = {}) {
  const cleaned = String(rpcRunState || '').trim();
  if (isActiveDesktopRunState(cleaned)) {
    return 'RUN_STATE_RUNNING';
  }
  if (hasRunningChild === true) {
    return 'RUN_STATE_RUNNING';
  }

  const windowMs = Number.isFinite(backgroundTaskWindowMs) && backgroundTaskWindowMs > 0
    ? backgroundTaskWindowMs
    : DEFAULT_BG_TASK_ACTIVE_WINDOW_MS;
  const ageMs = Number.isFinite(lastActivityMs) && lastActivityMs > 0 ? (nowMs - lastActivityMs) : Infinity;

  if (typeof transcriptTail === 'string' && transcriptTail.trim() && ageMs <= windowMs && ageMs >= -60_000) {
    const lines = transcriptTail.split(/\r?\n/);
    const parsedEntries = [];
    const pendingBgTasks = new Set();

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line || line[0] !== '{') continue;
      let entry = null;
      try {
        entry = JSON.parse(line);
      } catch {
        continue;
      }
      if (!entry || typeof entry !== 'object') continue;
      parsedEntries.push(entry);

      const content = typeof entry.content === 'string' ? entry.content : '';
      if (content) {
        BG_TASK_START_RE.lastIndex = 0;
        let m;
        while ((m = BG_TASK_START_RE.exec(content)) !== null) {
          const tid = String(m[1] || '').trim();
          if (tid) pendingBgTasks.add(tid);
        }
        BG_TASK_FINISH_RE.lastIndex = 0;
        while ((m = BG_TASK_FINISH_RE.exec(content)) !== null) {
          const tid = String(m[1] || '').trim();
          if (tid) pendingBgTasks.delete(tid);
        }
      }
    }

    if (pendingBgTasks.size > 0) {
      return 'RUN_STATE_RUNNING';
    }

    const recentTail = parsedEntries.slice(-2);
    for (const entry of recentTail) {
      if (String(entry?.status || '').trim().toUpperCase() === 'RUNNING') {
        return 'RUN_STATE_RUNNING';
      }
    }
  }

  return cleaned || 'RUN_STATE_IDLE';
}

export function pickPreferredTranscriptPath(logsDir, existsFn = fs.existsSync) {
  if (!logsDir || typeof logsDir !== 'string') return '';
  const candidates = [
    path.resolve(logsDir, 'transcript_full.jsonl'),
    path.resolve(logsDir, 'transcript.jsonl'),
  ];
  for (const candidate of candidates) {
    try {
      if (existsFn(candidate)) return candidate;
    } catch {}
  }
  return '';
}

export function createDesktopLiveService(deps = {}) {
  const {
    getAppDataDirs = null,
    getCandidateAppDataDirs = null,
    daemonDir: injectedDaemonDir = null,
    discoverHubFn = discoverLiveHubDaemon,
    getActiveConversationId = null,
    getLiveActivity = () => null,
    projectsDir: injectedProjectsDir = null,
    env: injectedEnv = null,
    platform = process.platform,
    fsExists = fs.existsSync,
    fsReadFile = fs.readFileSync,
    fsReaddir = fs.readdirSync,
    fsWriteFile = fs.writeFileSync,
    fsMkdir = fs.mkdirSync,
    fsRename = fs.renameSync,
    fsUnlink = fs.unlinkSync,
    fsStat = fs.statSync,
    fsWatch = fs.watch,
    uuidFn = randomUUID,
    spawnFn = spawnChild,
    fetchImpl = null,
    disableNetwork = false,
    allowNetworkWhenDisabled = Boolean(fetchImpl || injectedEnv),
    sendJson,
    readJsonBody,
    corsHeaders = {},
    attachSseStream = null,
    isStreamCapacityFull = () => false,
    pollIntervalMs = DEFAULT_TRANSCRIPT_POLL_MS,
    heartbeatMs = 20_000,
    statusCacheTtlMs = DEFAULT_STATUS_CACHE_TTL_MS,
    askAnswerTimeoutMs = DEFAULT_ASK_ANSWER_TIMEOUT_MS,
    askTrajectoryTimeoutMs = DEFAULT_ASK_TRAJECTORY_TIMEOUT_MS,
    sideQuestionTimeoutMs = DEFAULT_SIDE_QUESTION_TIMEOUT_MS,
    sideQuestionPollIntervalMs = DEFAULT_SIDE_QUESTION_POLL_MS,
    sideQuestionMaxPromptChars = DEFAULT_SIDE_QUESTION_MAX_PROMPT_CHARS,
    broadcastHostEvent = null,
    getHostClientCount = () => 0,
    resolveActiveRuntimeHost = null,
    nowFn = () => Date.now(),
  } = deps;

  const getEnv = () => injectedEnv || process.env;
  const getFetch = () => fetchImpl || globalThis.fetch;

  /** @type {Set<() => void>} */
  const activeStreamCleanups = new Set();
  /** @type {Map<string, Set<(frame: string) => void>>} */
  const livePreviewSubscribers = new Map();
  let cachedStatusProbe = null;
  let cachedStatusProbeAt = 0;
  /** @type {Map<string, { open: boolean, title: string, messages: Array<{ role: string, text: string, isError?: boolean }>, streaming: boolean, error: string | null, source: 'rpc' | 'host', runId: number, updatedAt: string | null }>} */
  const sideQuestionStates = new Map();
  /** @type {Map<string, { runId: number, abortController: AbortController, timer: ReturnType<typeof setTimeout> | null, cascadeId: string }>} */
  const activeSideQuestionRuns = new Map();
  let sideQuestionRunSeq = 0;
  /** @type {Map<string, Promise<{ statusCode: number, body: object }>>} */
  const inFlightAskQuestionRequests = new Map();
  /** @type {Map<string, { promise: Promise<object>, resolve: (val: object) => void, timer: ReturnType<typeof setTimeout> | null, conversationId: string, action: string, expectedResponders: number, broadcastCompleted: boolean, settled: boolean, mismatchResponders: Set<string>, anonymousMismatchCount: number, lastMismatchAck: object | null }>} */
  const pendingAskQuestionAcks = new Map();

  function normalizeAckResponderId(payload) {
    const raw = payload?.hostWindowId ?? payload?.windowId ?? payload?.clientId;
    if (typeof raw !== 'string') return '';
    return raw.trim().slice(0, 128);
  }

  function getAskMismatchCount(pending) {
    return pending.mismatchResponders.size + pending.anonymousMismatchCount;
  }

  function finalizePendingAskAck(requestId, pending, result) {
    if (!pending || pending.settled) return false;
    pending.settled = true;
    pendingAskQuestionAcks.delete(requestId);
    if (pending.timer) {
      clearTimeout(pending.timer);
      pending.timer = null;
    }
    pending.resolve(result);
    return true;
  }

  /**
   * 经本进程连接的桌面主窗口 SSE 广播 `desktop-ask-answer` 并等待多窗口聚合 Ack。
   * 供本地回退路径与跨 Sidecar 内部委派路由共同调用（天然防环路）。
   * @param {string} convId
   * @param {{ requestId: string, action: 'submit'|'skip', answers: Array<object> }} validated
   * @returns {Promise<{ statusCode: number, body: object }>}
   */
  async function dispatchAskQuestionViaDom(convId, validated) {
    const hostCount = Number(getHostClientCount?.() || 0);
    if (typeof broadcastHostEvent !== 'function' || !Number.isFinite(hostCount) || hostCount <= 0) {
      return {
        statusCode: 503,
        body: {
          ok: false,
          error: 'desktop_host_not_connected',
          conversationId: convId,
          requestId: validated.requestId,
        },
      };
    }

    // 回退桌面 DOM 广播通道（保留 #49 多窗口防抢杀聚合机制）
    let pending = pendingAskQuestionAcks.get(validated.requestId);
    if (!pending) {
      let resolveAck;
      const promise = new Promise((resolve) => {
        resolveAck = resolve;
      });
      const timeoutMs = Math.max(100, Number(askAnswerTimeoutMs) || DEFAULT_ASK_ANSWER_TIMEOUT_MS);
      pending = {
        promise,
        resolve: resolveAck,
        timer: null,
        conversationId: convId,
        action: validated.action,
        expectedResponders: Math.max(1, Math.trunc(hostCount)),
        broadcastCompleted: false,
        settled: false,
        mismatchResponders: new Set(),
        anonymousMismatchCount: 0,
        lastMismatchAck: null,
      };
      pending.timer = setTimeout(() => {
        if (pending.settled) return;
        if (pending.lastMismatchAck) {
          const fallbackReason = pending.lastMismatchAck.reason
            ? `${pending.lastMismatchAck.reason} (remaining host window ack timed out after ${timeoutMs}ms)`
            : `remaining host window ack timed out after ${timeoutMs}ms`;
          finalizePendingAskAck(validated.requestId, pending, {
            ...pending.lastMismatchAck,
            reason: redactSensitiveText(fallbackReason.slice(0, 300), getEnv()),
          });
          return;
        }
        finalizePendingAskAck(validated.requestId, pending, {
          ok: false,
          error: 'ask_answer_ack_timeout',
          reason: `desktop host did not ack within ${timeoutMs}ms`,
          conversationId: convId,
          requestId: validated.requestId,
          action: validated.action,
          submitted: false,
          matchedQuestions: 0,
        });
      }, timeoutMs);
      // 保持定时器引用：这是触发超时结算 pending.promise 的唯一事件源，unref 会导致无其他 I/O 句柄时事件循环提前退出（Node 22 CI 复现）
      pendingAskQuestionAcks.set(validated.requestId, pending);

      let deliveredCount;
      try {
        deliveredCount = broadcastHostEvent('desktop-ask-answer', {
          requestId: validated.requestId,
          conversationId: convId,
          action: validated.action,
          answers: validated.answers,
        });
      } catch (err) {
        const errReason = redactSensitiveText(err?.message || 'broadcast_failed', getEnv());
        finalizePendingAskAck(validated.requestId, pending, {
          ok: false,
          error: 'desktop_host_broadcast_failed',
          reason: errReason,
          conversationId: convId,
          requestId: validated.requestId,
          action: validated.action,
          submitted: false,
          matchedQuestions: 0,
        });
        return {
          statusCode: 503,
          body: {
            ok: false,
            error: 'desktop_host_broadcast_failed',
            reason: errReason,
            conversationId: convId,
            requestId: validated.requestId,
          },
        };
      }

      if (!pending.settled) {
        const hasFiniteDelivered = typeof deliveredCount === 'number' && Number.isFinite(deliveredCount);
        if (hasFiniteDelivered && deliveredCount <= 0) {
          finalizePendingAskAck(validated.requestId, pending, {
            ok: false,
            error: 'desktop_host_not_connected',
            conversationId: convId,
            requestId: validated.requestId,
            action: validated.action,
            submitted: false,
            matchedQuestions: 0,
          });
          return {
            statusCode: 503,
            body: {
              ok: false,
              error: 'desktop_host_not_connected',
              conversationId: convId,
              requestId: validated.requestId,
            },
          };
        }
        if (hasFiniteDelivered) {
          pending.expectedResponders = Math.max(1, Math.trunc(deliveredCount));
        }
        pending.broadcastCompleted = true;
        if (pending.lastMismatchAck && getAskMismatchCount(pending) >= pending.expectedResponders) {
          finalizePendingAskAck(validated.requestId, pending, pending.lastMismatchAck);
        }
      }
    }

    const ack = await pending.promise;
    if (ack.ok) {
      return {
        statusCode: 200,
        body: {
          ok: true,
          conversationId: convId,
          requestId: validated.requestId,
          action: ack.action || validated.action,
          submitted: Boolean(ack.submitted),
          matchedQuestions: Number(ack.matchedQuestions || 0),
          transport: 'desktop_dom',
        },
      };
    }

    const errCode = String(ack.error || 'ask_answer_failed');
    const statusCode =
      errCode === 'conversation_mismatch' ||
      errCode === 'ask_panel_not_found' ||
      errCode === 'option_not_matched'
        ? 409
        : (errCode === 'ask_answer_ack_timeout' ? 504 : 503);
    return {
      statusCode,
      body: {
        ok: false,
        error: errCode,
        ...(ack.reason ? { reason: ack.reason } : {}),
        conversationId: convId,
        requestId: validated.requestId,
        action: ack.action || validated.action,
        submitted: false,
        matchedQuestions: Number(ack.matchedQuestions || 0),
      },
    };
  }

  /**
   * 当本进程未直连桌面主窗口（如外部守护进程或旧伴生桥）时，尝试经回环委派给
   * `runtime-endpoint.json` 中记录的活跃宿主 Sidecar 执行 DOM 广播。
   * @param {string} convId
   * @param {{ requestId: string, action: 'submit'|'skip', answers: Array<object> }} validated
   * @returns {Promise<{ statusCode: number, body: object } | null>}
   */
  async function delegateAskQuestionToActiveHost(convId, validated) {
    if (typeof resolveActiveRuntimeHost !== 'function') return null;
    if (disableNetwork && !allowNetworkWhenDisabled) return null;
    const fetchFn = getFetch();
    if (typeof fetchFn !== 'function') return null;
    let target = null;
    try {
      target = resolveActiveRuntimeHost();
    } catch {
      target = null;
    }
    if (!target || typeof target.origin !== 'string' || typeof target.token !== 'string') return null;
    const cleanOrigin = target.origin.trim().replace(/\/+$/, '');
    const cleanToken = target.token.trim();
    if (!cleanOrigin || !cleanToken) return null;
    try {
      const parsedOrigin = new URL(cleanOrigin);
      const host = parsedOrigin.hostname.replace(/^\[|\]$/g, '').toLowerCase();
      if (host !== '127.0.0.1' && host !== 'localhost' && host !== '::1') return null;
    } catch {
      return null;
    }

    const timeoutMs = Math.max(1500, (Number(askAnswerTimeoutMs) || DEFAULT_ASK_ANSWER_TIMEOUT_MS) + 2000);
    const ac = new AbortController();
    const timer = setTimeout(() => ac.abort(), timeoutMs);
    timer.unref?.();
    try {
      const resp = await fetchFn(`${cleanOrigin}/api/desktop/ask-question/delegate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Sidecar-Token': cleanToken,
        },
        body: JSON.stringify({
          conversationId: convId,
          requestId: validated.requestId,
          action: validated.action,
          answers: validated.answers,
        }),
        signal: ac.signal,
      });
      if (!resp || resp.status === 404 || resp.status === 403 || resp.status === 401) {
        return null;
      }
      let data = null;
      try {
        data = await resp.json();
      } catch {
        data = null;
      }
      if (!data || typeof data !== 'object') return null;
      return {
        statusCode: resp.status,
        body: {
          ...data,
          ...(resp.ok ? { transport: data.transport || 'delegated_desktop_dom' } : {}),
        },
      };
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  /**
   * 接收桌面主窗口宿主注入器通过 `POST /api/desktop/ask-question/ack` 回传的执行回执。
   * 多窗口并存时按期望投递数聚合：任一目标窗口成功或给出非 `conversation_mismatch` 确定性失败立即结束；
   * 收到 `conversation_mismatch` 时先记录并等待其他窗口，全部已投递窗口均 mismatch 时立即返回 409。
   * @param {any} payload
   */
  function resolveAskQuestionAck(payload) {
    const requestId = typeof payload?.requestId === 'string' ? payload.requestId.trim() : '';
    if (!requestId) {
      return { ok: false, error: 'missing_request_id' };
    }
    const pending = pendingAskQuestionAcks.get(requestId);
    if (!pending || pending.settled) {
      return { ok: false, ignored: true, requestId };
    }
    const normalized = {
      ok: Boolean(payload?.ok),
      conversationId: typeof payload?.conversationId === 'string' && payload.conversationId.trim()
        ? payload.conversationId.trim()
        : pending.conversationId,
      requestId,
      action: payload?.action === 'skip' ? 'skip' : pending.action,
      submitted: Boolean(payload?.submitted),
      matchedQuestions: Number.isFinite(Number(payload?.matchedQuestions))
        ? Math.max(0, Math.trunc(Number(payload.matchedQuestions)))
        : 0,
      ...(typeof payload?.error === 'string' && payload.error.trim() ? { error: payload.error.trim() } : {}),
      ...(typeof payload?.reason === 'string' && payload.reason.trim()
        ? { reason: redactSensitiveText(payload.reason.trim().slice(0, 300), getEnv()) }
        : {}),
    };

    if (normalized.ok || normalized.error !== 'conversation_mismatch') {
      finalizePendingAskAck(requestId, pending, normalized);
      return { ok: true, resolved: true, requestId };
    }

    const responderId = normalizeAckResponderId(payload);
    if (responderId) {
      pending.mismatchResponders.add(responderId);
    } else {
      pending.anonymousMismatchCount += 1;
    }
    pending.lastMismatchAck = normalized;

    const mismatchCount = getAskMismatchCount(pending);
    if (pending.broadcastCompleted && mismatchCount >= pending.expectedResponders) {
      finalizePendingAskAck(requestId, pending, normalized);
      return { ok: true, resolved: true, requestId };
    }

    return {
      ok: true,
      resolved: false,
      deferred: true,
      requestId,
      mismatchCount,
      expectedResponders: pending.expectedResponders,
    };
  }

  function formatIsoNow() {
    const raw = nowFn();
    const ms = typeof raw === 'number' && Number.isFinite(raw) ? raw : Date.now();
    return new Date(ms).toISOString();
  }

  function evictOldSideQuestionStates() {
    if (sideQuestionStates.size <= 32) return;
    for (const [key, val] of sideQuestionStates.entries()) {
      if (sideQuestionStates.size <= 32) break;
      if (!val?.streaming) {
        sideQuestionStates.delete(key);
      }
    }
  }

  function formatSideQuestionSnapshot(entry) {
    if (!entry) {
      return {
        open: false,
        title: '支线快问',
        messages: [],
        streaming: false,
        error: null,
        updatedAt: null,
      };
    }
    return {
      open: Boolean(entry.open),
      title: entry.title || '支线快问',
      messages: Array.isArray(entry.messages)
        ? entry.messages.map((m) => ({
            role: m.role === 'user' ? 'user' : 'assistant',
            text: String(m.text || ''),
          }))
        : [],
      streaming: Boolean(entry.streaming),
      error: entry.error ? String(entry.error) : null,
      updatedAt: typeof entry.updatedAt === 'string' ? entry.updatedAt : null,
    };
  }

  /**
   * 接收桌面端宿主注入器上报的当前会话「侧边栏快问（Side Question）」DOM 状态，
   * 严格保护已由 Sidecar RPC 生成或正在流式回复中的支线快问记录不被桌面空/闭屏 DOM 覆盖清空。
   */
  function syncSideQuestionFromHost(payload) {
    const conversationId = typeof payload?.conversationId === 'string' ? payload.conversationId.trim() : '';
    if (!isValidConversationId(conversationId)) {
      return { ok: false, error: 'invalid_conversation_id', pendingSends: [] };
    }
    const existing = sideQuestionStates.get(conversationId);
    // 若当前会话正在通过 RPC 流式生成，或已经存在 RPC 独立生成的真实问答/报错记录，则绝不允许桌面 DOM 轮询覆盖清空
    if (existing && (existing.streaming || existing.source === 'rpc')) {
      return { ok: true, conversationId, pendingSends: [], preserved: true };
    }

    const env = getEnv();
    const open = Boolean(payload?.open);
    const title = redactSensitiveText(
      typeof payload?.title === 'string' ? payload.title.trim().slice(0, 80) : '支线快问',
      env,
    ) || '支线快问';
    const rawMsgs = Array.isArray(payload?.messages) ? payload.messages : [];
    const messages = rawMsgs
      .slice(-60)
      .map((m) => ({
        role: m?.role === 'user' ? 'user' : 'assistant',
        text: redactSensitiveText(typeof m?.text === 'string' ? m.text.slice(0, 12_000) : '', env).trim(),
      }))
      .filter((m) => m.text.length > 0);
    const streaming = Boolean(payload?.streaming);
    const updatedAt = formatIsoNow();

    sideQuestionStates.set(conversationId, {
      open,
      title,
      messages,
      streaming,
      error: null,
      source: 'host',
      runId: existing?.runId || 0,
      updatedAt,
    });
    evictOldSideQuestionStates();

    return { ok: true, conversationId, pendingSends: [] };
  }

  /**
   * 由 CDP 主窗口实时采集器注入的逐字流式预览分片，立即广播至当前对话所有已订阅的 L1 SSE 连接。
   * @param {{ conversationId?: string, text?: string, thinking?: string, streaming?: boolean, seq?: number }} payload
   */
  function publishLivePreview(payload) {
    const conversationId = typeof payload?.conversationId === 'string' ? payload.conversationId.trim() : '';
    if (!isValidConversationId(conversationId)) {
      return { ok: false, error: 'invalid_conversation_id', delivered: 0 };
    }
    const env = getEnv();
    const rawText = typeof payload?.text === 'string' ? payload.text.slice(0, MAX_MESSAGE_BYTES) : '';
    const rawThinking = typeof payload?.thinking === 'string' ? payload.thinking.slice(0, 16_384) : '';
    const text = redactSensitiveText(rawText, env);
    const thinking = redactSensitiveText(rawThinking, env);
    const streaming = Boolean(payload?.streaming);
    const rawSeq = Number(payload?.seq);
    const seq = Number.isFinite(rawSeq) && rawSeq >= 0 ? Math.floor(rawSeq) : 0;

    const subs = livePreviewSubscribers.get(conversationId);
    if (!subs || subs.size === 0) {
      return { ok: true, delivered: 0 };
    }
    const frame = `event: live_preview\ndata: ${JSON.stringify({
      conversationId,
      text,
      thinking,
      streaming,
      seq,
    })}\n\n`;
    let delivered = 0;
    for (const sendFn of Array.from(subs)) {
      try {
        sendFn(frame);
        delivered += 1;
      } catch {}
    }
    return { ok: true, delivered };
  }

  function resolveProjectsDir() {
    if (typeof injectedProjectsDir === 'string' && injectedProjectsDir.trim()) {
      return path.resolve(injectedProjectsDir.trim());
    }
    const env = getEnv();
    const geminiDir = typeof env?.ANTIGRAVITY_GEMINI_DIR === 'string' && env.ANTIGRAVITY_GEMINI_DIR.trim()
      ? env.ANTIGRAVITY_GEMINI_DIR.trim()
      : path.join(os.homedir(), '.gemini');
    return path.join(geminiDir, 'config', 'projects');
  }

  function scanProjects() {
    const dir = resolveProjectsDir();
    const list = [];
    const byId = new Map();
    if (!dir || !fsExists(dir)) {
      return { dir, list, byId };
    }
    let entries = [];
    try {
      entries = fsReaddir(dir, { withFileTypes: true });
    } catch {
      return { dir, list, byId };
    }
    for (const ent of entries) {
      const fileName = typeof ent === 'string' ? ent : ent?.name;
      if (!fileName || fileName.startsWith('.') || !fileName.endsWith('.json')) continue;
      if (typeof ent !== 'string' && typeof ent?.isFile === 'function' && !ent.isFile()) continue;
      const fullPath = path.join(dir, fileName);
      let data;
      try {
        data = JSON.parse(fsReadFile(fullPath, 'utf8'));
      } catch {
        continue;
      }
      if (!data || typeof data !== 'object' || Array.isArray(data)) continue;
      const item = parseProjectRecord(data, path.basename(fileName, '.json'));
      if (!item) continue;
      list.push(item);
      byId.set(item.id, item);
    }
    return { dir, list, byId };
  }

  function resolveCandidateAppDataDirs() {
    if (typeof getCandidateAppDataDirs === 'function') {
      const list = getCandidateAppDataDirs();
      if (Array.isArray(list)) return list.filter(Boolean);
    }
    if (typeof getAppDataDirs === 'function') {
      const list = getAppDataDirs();
      if (Array.isArray(list) && list.length > 0) return list.filter(Boolean);
    }
    const env = getEnv();
    const fromEnvDir = typeof env?.ANTIGRAVITY_APP_DATA_DIR === 'string' ? env.ANTIGRAVITY_APP_DATA_DIR.trim() : '';
    if (fromEnvDir) return [path.resolve(fromEnvDir)];
    const envExec = typeof env?.ANTIGRAVITY_EXECUTABLE_DATA_DIR === 'string' ? env.ANTIGRAVITY_EXECUTABLE_DATA_DIR.trim() : '';
    if (envExec) {
      for (let d = path.resolve(envExec); d !== path.dirname(d); d = path.dirname(d)) {
        if (path.basename(d) === 'sidecar_data') {
          return [path.dirname(d)];
        }
      }
    }
    const defaultDir = path.join(os.homedir(), '.gemini', 'antigravity');
    if (fsExists(defaultDir)) return [defaultDir];
    return [];
  }

  function resolveBrainAppDataDirs() {
    if (typeof getAppDataDirs === 'function') {
      const list = getAppDataDirs();
      if (Array.isArray(list) && list.length > 0) return list.filter(Boolean);
    }
    return resolveCandidateAppDataDirs().filter((dir) => {
      try {
        return fsExists(path.join(dir, 'brain'));
      } catch {
        return false;
      }
    });
  }

  function resolvePrimaryAppDataDir(candidates, brainDirs) {
    if (brainDirs.length > 0) return brainDirs[0];
    if (candidates.length > 0) return candidates[0];
    return null;
  }

  function resolveActiveConversationId() {
    if (typeof getActiveConversationId === 'function') {
      const direct = String(getActiveConversationId() || '').trim();
      if (direct) return direct;
    }
    try {
      const live = getLiveActivity();
      const liveId = String(live?.conversationId || '').trim();
      if (liveId) return liveId;
    } catch {}
    const env = getEnv();
    const envCid = String(env?.ANTIGRAVITY_CONVERSATION_ID || '').trim();
    return envCid || null;
  }

  function resolveTranscriptPath(conversationId) {
    if (!isValidConversationId(conversationId)) return '';
    const dirs = resolveBrainAppDataDirs();
    for (const appDir of dirs) {
      const brainRoot = path.resolve(appDir, 'brain');
      const logsDir = path.resolve(brainRoot, conversationId, '.system_generated', 'logs');
      if (!logsDir.startsWith(brainRoot + path.sep)) continue;
      const logPath = pickPreferredTranscriptPath(logsDir, fsExists);
      if (logPath && logPath.startsWith(brainRoot + path.sep)) {
        return logPath;
      }
    }
    return '';
  }

  function resolveExpectedTranscriptPath(conversationId) {
    const existing = resolveTranscriptPath(conversationId);
    if (existing) return existing;
    const dirs = resolveBrainAppDataDirs();
    if (!dirs.length || !isValidConversationId(conversationId)) return '';
    const brainRoot = path.resolve(dirs[0], 'brain');
    const candidate = path.resolve(brainRoot, conversationId, '.system_generated', 'logs', 'transcript_full.jsonl');
    return candidate.startsWith(brainRoot + path.sep) ? candidate : '';
  }

  function resolveDaemonDirs() {
    if (typeof injectedDaemonDir === 'string' && injectedDaemonDir.trim()) {
      return [path.resolve(injectedDaemonDir.trim())];
    }
    const hasExplicitAppDataProvider =
      typeof getCandidateAppDataDirs === 'function' || typeof getAppDataDirs === 'function';
    // 测试显式注入隔离 env 且未指定 appData/daemonDir 时，严禁扫描真实用户 ~/.gemini/antigravity/daemon
    if (injectedEnv !== null && !hasExplicitAppDataProvider) {
      return [];
    }
    const dirs = [];
    for (const appDir of resolveCandidateAppDataDirs()) {
      const candidate = path.join(appDir, 'daemon');
      try {
        if (fsExists(candidate)) dirs.push(candidate);
      } catch {}
    }
    return dirs;
  }

  function resolveActiveLsEndpoints() {
    const env = getEnv();
    return resolveLsServiceEndpoints({
      env,
      daemonDirs: resolveDaemonDirs(),
      discoverHubFn,
    });
  }

  async function callLsService(serviceFullName, methodName, bodyObj, timeoutMs = DEFAULT_CONVERSATION_SERVICE_TIMEOUT_MS, externalSignal = null) {
    const env = getEnv();
    const endpoints = resolveActiveLsEndpoints();

    if (endpoints.length === 0) {
      return { ok: false, reason: 'conversation_service_unconfigured' };
    }
    if (disableNetwork && !allowNetworkWhenDisabled) {
      return { ok: false, reason: 'conversation_service_network_disabled' };
    }
    const fetchFn = getFetch();
    if (typeof fetchFn !== 'function') {
      return { ok: false, reason: 'fetch_unavailable' };
    }

    let lastTransportError = null;
    for (let epIdx = 0; epIdx < endpoints.length; epIdx += 1) {
      const { baseUrl, csrfToken } = endpoints[epIdx];
      const controller = new AbortController();
      const onExternalAbort = () => {
        try { controller.abort(externalSignal?.reason || new Error('aborted')); } catch {}
      };
      if (externalSignal) {
        if (externalSignal.aborted) {
          onExternalAbort();
        } else {
          externalSignal.addEventListener('abort', onExternalAbort, { once: true });
        }
      }
      const timer = setTimeout(() => {
        try { controller.abort(new Error(`timeout after ${timeoutMs}ms`)); } catch {}
      }, Math.max(200, timeoutMs));
      timer.unref?.();

      try {
        const resp = await fetchFn(`${baseUrl}/${serviceFullName}/${methodName}`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Connect-Protocol-Version': '1',
            'x-antigravity-csrf-token': csrfToken,
            'x-codeium-csrf-token': csrfToken,
          },
          body: JSON.stringify(bodyObj ?? {}),
          signal: controller.signal,
        });
        if (!resp || !resp.ok) {
          const statusCode = resp?.status ?? 0;
          let errText = '';
          try {
            if (typeof resp?.text === 'function') {
              errText = (await resp.text()).slice(0, 512);
            } else if (typeof resp?.json === 'function') {
              errText = JSON.stringify(await resp.json()).slice(0, 512);
            }
          } catch {}
          const reasonBase = errText
            ? `conversation_service_http_${statusCode}: ${errText}`
            : `conversation_service_http_${statusCode}`;
          const httpFail = {
            ok: false,
            status: statusCode,
            errorBody: redactSensitiveText(errText, env),
            reason: redactSensitiveText(reasonBase, env),
          };
          // 多端点场景下，若前置端点（如旧进程残留的 env LS 地址）返回 401/403/5xx 或非 JSON 404，
          // 继续回退尝试后续活体 daemon 端点，防止失效端口复用毒化 RPC。
          const hasNextEndpoint = epIdx < endpoints.length - 1;
          const isStaleEndpointHttpError =
            statusCode === 401 ||
            statusCode === 403 ||
            statusCode >= 500 ||
            (statusCode === 404 && endpoints[epIdx]?.source === 'env' && !errText.trim().startsWith('{'));
          if (hasNextEndpoint && isStaleEndpointHttpError) {
            lastTransportError = httpFail;
            continue;
          }
          return httpFail;
        }
        let data = {};
        if (typeof resp.text === 'function') {
          const rawText = await resp.text();
          data = rawText && rawText.trim() ? JSON.parse(rawText) : {};
        } else if (typeof resp.json === 'function') {
          data = await resp.json();
        }
        return { ok: true, data };
      } catch (err) {
        const rawMsg = externalSignal?.aborted
          ? (externalSignal.reason?.message || 'side_question_aborted')
          : (err?.name === 'AbortError'
            ? `conversation_service_timeout_${timeoutMs}ms`
            : (err?.message || 'conversation_service_unreachable'));
        lastTransportError = {
          ok: false,
          reason: redactSensitiveText(rawMsg, env),
        };
        if (externalSignal?.aborted) {
          return lastTransportError;
        }
      } finally {
        clearTimeout(timer);
        if (externalSignal) {
          try { externalSignal.removeEventListener('abort', onExternalAbort); } catch {}
        }
      }
    }

    return lastTransportError || { ok: false, reason: 'conversation_service_unreachable' };
  }

  function callConversationService(methodName, bodyObj, timeoutMs = DEFAULT_CONVERSATION_SERVICE_TIMEOUT_MS) {
    return callLsService('product.v1.ConversationService', methodName, bodyObj, timeoutMs);
  }

  function callLanguageServerService(methodName, bodyObj, timeoutMs = DEFAULT_CONVERSATION_SERVICE_TIMEOUT_MS, externalSignal = null) {
    return callLsService('exa.language_server_pb.LanguageServerService', methodName, bodyObj, timeoutMs, externalSignal);
  }

  async function fetchConversationState(conversationId) {
    const res = await callConversationService('GetConversation', { conversationId }, DEFAULT_CONVERSATION_SERVICE_TIMEOUT_MS);
    if (!res.ok || !res.data || typeof res.data !== 'object') {
      return { runState: 'RUN_STATE_IDLE', activeModel: null };
    }
    const rs =
      res.data?.state?.runState ||
      res.data?.runState ||
      res.data?.conversation?.state?.runState ||
      res.data?.conversation?.runState ||
      '';
    return {
      runState: typeof rs === 'string' && rs ? rs : 'RUN_STATE_IDLE',
      activeModel: extractConversationModelFromRpc(res.data),
    };
  }

  async function fetchConversationRunState(conversationId) {
    const st = await fetchConversationState(conversationId);
    return st.runState;
  }

  async function probeCapabilities(opts = {}) {
    const timeoutMs = Number(opts.timeoutMs) || DEFAULT_CAPABILITIES_PROBE_TIMEOUT_MS;
    const env = getEnv();
    const candidates = resolveCandidateAppDataDirs();
    const brainDirs = resolveBrainAppDataDirs();
    const appDataDir = resolvePrimaryAppDataDir(candidates, brainDirs);
    const brainDirExists = brainDirs.length > 0;
    const cmd = resolveAgentApiCommand({
      env,
      appDataDirs: candidates,
      fsExists,
      fsReadFile,
      platform,
    });
    const hasAgentApi = Boolean(cmd);

    const lsProbe = await callConversationService(
      'ListConversations',
      { pageSize: 1, includeArchived: false },
      timeoutMs,
    );
    const hasConversationService = Boolean(lsProbe.ok);
    const available = Boolean(hasAgentApi && hasConversationService && brainDirExists);
    const activeConversationId = resolveActiveConversationId();

    let reason = null;
    if (!available) {
      if (!hasAgentApi) reason = 'agentapi_unavailable';
      else if (!hasConversationService) reason = lsProbe.reason || 'conversation_service_unavailable';
      else if (!brainDirExists) reason = 'brain_dir_missing';
    }

    const result = {
      ok: true,
      available,
      reason,
      mode: available ? 'desktop-live' : 'acp-fallback',
      hasAgentApi,
      hasConversationService,
      activeConversationId,
      appDataDir,
    };

    cachedStatusProbe = {
      available: result.available,
      mode: result.mode,
      activeConversationId: result.activeConversationId,
      reason: result.reason,
    };
    cachedStatusProbeAt = nowFn();
    return result;
  }

  async function getStatusSummary() {
    const now = nowFn();
    if (cachedStatusProbe && now - cachedStatusProbeAt < statusCacheTtlMs) {
      return {
        ...cachedStatusProbe,
        activeConversationId: resolveActiveConversationId() || cachedStatusProbe.activeConversationId,
      };
    }

    const env = getEnv();
    const candidates = resolveCandidateAppDataDirs();
    const brainDirs = resolveBrainAppDataDirs();
    const brainDirExists = brainDirs.length > 0;
    const cmd = resolveAgentApiCommand({
      env,
      appDataDirs: candidates,
      fsExists,
      fsReadFile,
      platform,
    });
    const hasAgentApi = Boolean(cmd);
    const activeConversationId = resolveActiveConversationId();

    // 快速无阻塞短路：本地前提未满足或显式禁用外探时无需等网络超时
    if (!hasAgentApi) {
      return { available: false, mode: 'acp-fallback', activeConversationId, reason: 'agentapi_unavailable' };
    }
    if (!brainDirExists) {
      return { available: false, mode: 'acp-fallback', activeConversationId, reason: 'brain_dir_missing' };
    }
    if (disableNetwork && !allowNetworkWhenDisabled) {
      return { available: false, mode: 'acp-fallback', activeConversationId, reason: 'conversation_service_network_disabled' };
    }

    const cap = await probeCapabilities({ timeoutMs: 1_500 });
    return {
      available: cap.available,
      mode: cap.mode,
      activeConversationId: cap.activeConversationId,
      reason: cap.reason,
    };
  }

  function redactTranscriptEntries(entries) {
    const env = getEnv();
    return entries.map((entry) => (
      entry && typeof entry.text === 'string'
        ? { ...entry, text: redactSensitiveText(entry.text, env) }
        : entry
    ));
  }

  const DEFAULT_TRANSCRIPT_TAIL_MAX_BYTES = 4 * 1024 * 1024;
  const transcriptTailMaxBytes = Number.isFinite(Number(deps.transcriptTailMaxBytes))
    ? Math.max(4096, Math.trunc(Number(deps.transcriptTailMaxBytes)))
    : DEFAULT_TRANSCRIPT_TAIL_MAX_BYTES;

  function sliceTailText(text, maxBytes) {
    const buf = Buffer.from(text, 'utf8');
    if (buf.length <= maxBytes) {
      return { text, truncatedTail: false };
    }
    const chunk = buf.subarray(buf.length - maxBytes).toString('utf8');
    const firstNl = chunk.indexOf('\n');
    return {
      text: firstNl >= 0 ? chunk.slice(firstNl + 1) : '',
      truncatedTail: true,
    };
  }

  function readTranscriptContentBounded(logPath, tailOnly) {
    if (tailOnly && fsReadFile === fs.readFileSync) {
      let st;
      try {
        st = fsStat(logPath);
      } catch {
        return null;
      }
      if (st?.isFile?.() && st.size > transcriptTailMaxBytes) {
        const startOffset = st.size - transcriptTailMaxBytes;
        const len = st.size - startOffset;
        const buf = Buffer.allocUnsafe(len);
        let fd;
        let totalRead = 0;
        try {
          fd = fs.openSync(logPath, 'r');
          while (totalRead < len) {
            const n = fs.readSync(fd, buf, totalRead, len - totalRead, startOffset + totalRead);
            if (n <= 0) break;
            totalRead += n;
          }
        } catch {
          return null;
        } finally {
          if (fd !== undefined) {
            try { fs.closeSync(fd); } catch {}
          }
        }
        const chunk = buf.subarray(0, totalRead).toString('utf8');
        // 丢弃可能从多字节字符或 JSON 行中间截断的首行残片
        const firstNl = chunk.indexOf('\n');
        return {
          text: firstNl >= 0 ? chunk.slice(firstNl + 1) : '',
          truncatedTail: true,
        };
      }
    }
    try {
      const text = fsReadFile(logPath, 'utf8');
      if (tailOnly && typeof text === 'string' && text.length > transcriptTailMaxBytes) {
        return sliceTailText(text, transcriptTailMaxBytes);
      }
      return { text, truncatedTail: false };
    } catch {
      return null;
    }
  }

  function readTranscriptSnapshot(conversationId, afterStep = -1, limit = 120) {
    const logPath = resolveTranscriptPath(conversationId);
    if (!logPath) {
      return { exists: false, entries: [], lastStepIndex: -1, totalEntries: 0 };
    }
    const readRes = readTranscriptContentBounded(logPath, afterStep < 0);
    if (!readRes) {
      return { exists: false, entries: [], lastStepIndex: -1, totalEntries: 0 };
    }
    const content = readRes.text;
    const { entries, lastStepIndex, activeModel: parsedActiveModel } = parseTranscriptText(content);
    let activeModel = parsedActiveModel || null;
    if (!activeModel) {
      for (let i = entries.length - 1; i >= 0; i -= 1) {
        if (typeof entries[i]?.model === 'string' && entries[i].model.trim()) {
          activeModel = entries[i].model.trim();
          break;
        }
      }
    }
    const totalEntries = entries.length;
    let filtered = entries.filter((e) => e.stepIndex > afterStep);
    if (afterStep < 0) {
      if (filtered.length > limit) {
        filtered = filtered.slice(-limit);
      }
    } else if (filtered.length > limit) {
      filtered = filtered.slice(0, limit);
    }
    return {
      exists: true,
      entries: redactTranscriptEntries(filtered),
      lastStepIndex,
      totalEntries,
      activeModel,
    };
  }

  function handleTranscriptStream(req, res, conversationId, afterStep, context = {}) {
    let cleanupRef = () => {};
    if (typeof attachSseStream === 'function') {
      // 由 mobileBridge 在写入响应头前先完成并发池淘汰保护
      attachSseStream(res, context.deviceId || 'desktop-live', () => cleanupRef());
    } else if (isStreamCapacityFull()) {
      sendJson(res, 429, { ok: false, error: 'Too many active mobile SSE streams' });
      return;
    }

    res.writeHead(200, {
      ...corsHeaders,
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-store, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    });

    let closed = false;
    let watcher = null;
    let pollTimer = null;
    let heartbeatTimer = null;
    let checking = false;
    let runStateInFlight = false;
    let watchedTargetPath = '';
    let activeLogPath = '';
    let byteOffset = 0;
    let lineRemainder = '';
    let lastSentStep = afterStep;
    let lastRunState = null;
    let lastObservedModel = null;
    let utf8Decoder = new StringDecoder('utf8');
    const emittedLsErrorSteps = new Set();
    let lastTrajectoryErrorProbeAt = 0;
    let initialIdleErrorProbeDone = false;

    const writeFrame = (chunk) => {
      if (closed || res.destroyed || res.writableEnded) return;
      try {
        res.write(chunk);
      } catch {
        cleanup();
      }
    };

    const closeWatcher = () => {
      if (watcher) {
        try { watcher.close(); } catch {}
        watcher = null;
        watchedTargetPath = '';
      }
    };

    const cleanup = () => {
      if (closed) return;
      closed = true;
      activeStreamCleanups.delete(cleanup);
      const subs = livePreviewSubscribers.get(conversationId);
      if (subs) {
        subs.delete(writeFrame);
        if (subs.size === 0) {
          livePreviewSubscribers.delete(conversationId);
        }
      }
      closeWatcher();
      if (pollTimer) {
        clearInterval(pollTimer);
        pollTimer = null;
      }
      if (heartbeatTimer) {
        clearInterval(heartbeatTimer);
        heartbeatTimer = null;
      }
      try { req.off?.('close', cleanup); } catch {}
      try { res.off?.('close', cleanup); } catch {}
      try { res.off?.('error', cleanup); } catch {}
      try {
        if (!res.destroyed && !res.writableEnded) {
          res.end();
        }
      } catch {}
    };

    cleanupRef = cleanup;
    activeStreamCleanups.add(cleanup);
    let convSubs = livePreviewSubscribers.get(conversationId);
    if (!convSubs) {
      convSubs = new Set();
      livePreviewSubscribers.set(conversationId, convSubs);
    }
    convSubs.add(writeFrame);

    req.on('close', cleanup);
    res.on('close', cleanup);
    res.on('error', cleanup);

    const ensureWatcher = () => {
      if (closed) return;
      const logPath = resolveExpectedTranscriptPath(conversationId);
      if (!logPath) return;
      const target = fsExists(logPath) ? logPath : path.dirname(logPath);
      if (watcher && watchedTargetPath === target) return;
      if (!fsExists(target)) return;
      closeWatcher();
      try {
        watcher = fsWatch(target, { persistent: false }, () => {
          void checkForUpdates();
        });
        watcher.on?.('error', () => {
          closeWatcher();
        });
        watchedTargetPath = target;
      } catch {
        closeWatcher();
      }
    };

    const readDeltaEntries = () => {
      const logPath = resolveTranscriptPath(conversationId);
      if (!logPath) return { entries: [], activeModel: null };
      if (logPath !== activeLogPath) {
        activeLogPath = logPath;
        byteOffset = 0;
        lineRemainder = '';
        utf8Decoder = new StringDecoder('utf8');
      }
      let st;
      try {
        st = fsStat(logPath);
      } catch {
        return { entries: [], activeModel: null };
      }
      if (!st.isFile()) return { entries: [], activeModel: null };

      if (st.size < byteOffset) {
        byteOffset = 0;
        lineRemainder = '';
        utf8Decoder = new StringDecoder('utf8');
      }
      if (st.size === byteOffset) {
        return { entries: [], activeModel: null };
      }

      const len = st.size - byteOffset;
      const buf = Buffer.allocUnsafe(len);
      let fd;
      let totalRead = 0;
      try {
        fd = fs.openSync(logPath, 'r');
        while (totalRead < len) {
          const n = fs.readSync(fd, buf, totalRead, len - totalRead, byteOffset + totalRead);
          if (n <= 0) break;
          totalRead += n;
        }
      } catch {
        return { entries: [], activeModel: null };
      } finally {
        if (fd !== undefined) {
          try { fs.closeSync(fd); } catch {}
        }
      }
      if (totalRead <= 0) return { entries: [], activeModel: null };
      byteOffset += totalRead;

      const textChunk = lineRemainder + utf8Decoder.write(buf.subarray(0, totalRead));
      const parts = textChunk.split(/\r?\n/);
      lineRemainder = parts.pop() || '';
      if (!parts.length) return { entries: [], activeModel: null };

      const prevSentStep = lastSentStep;
      const chunkText = parts.join('\n');
      const { entries } = parseTranscriptText(chunkText);
      const delta = [];
      for (const entry of entries) {
        if (entry.stepIndex > lastSentStep) {
          lastSentStep = entry.stepIndex;
          delta.push(entry);
        }
      }
      // 仅对 stepIndex > prevSentStep 的新增原始行计算 activeModel 变更，
      // 避免首次建立流时扫描 <= afterStep 的历史行误发空 transcript_delta 抢占首次 run_state
      let baselineModel = null;
      let newStepModel = null;
      for (let i = 0; i < parts.length; i += 1) {
        const line = parts[i].trim();
        if (!line) continue;
        let row;
        try {
          row = JSON.parse(line);
        } catch {
          continue;
        }
        const m = extractTranscriptRowModel(row);
        if (!m) continue;
        const rawStep = row.step_index ?? row.stepIndex;
        const stepIdx = Number.isFinite(Number(rawStep)) ? Math.trunc(Number(rawStep)) : i;
        if (stepIdx > prevSentStep) {
          newStepModel = m;
        } else {
          baselineModel = m;
        }
      }
      return {
        entries: redactTranscriptEntries(delta),
        baselineModel,
        activeModel: newStepModel,
      };
    };

    const isRunningStateText = (rs) => /RUNNING|QUEUED|PENDING|GENERATING/i.test(String(rs || ''));

    const probeAndEmitTrajectoryErrors = async (onlyIfTailError = false) => {
      if (closed || resolveActiveLsEndpoints().length === 0) return false;
      const now = nowFn();
      if (!onlyIfTailError && now - lastTrajectoryErrorProbeAt < 1500) {
        return false;
      }
      lastTrajectoryErrorProbeAt = now;
      let trajRes = null;
      try {
        trajRes = await callLanguageServerService('GetCascadeTrajectory', { cascadeId: conversationId }, 2500);
      } catch {
        trajRes = null;
      }
      if (closed || !trajRes?.ok || !trajRes?.data) return false;

      let candidateErrors = extractTrajectoryErrorEntries(trajRes.data, lastSentStep)
        .filter((e) => !emittedLsErrorSteps.has(e.stepIndex));
      if (candidateErrors.length === 0) return false;

      if (onlyIfTailError) {
        const allSteps = Array.isArray(trajRes.data?.trajectory?.steps)
          ? trajRes.data.trajectory.steps
          : (Array.isArray(trajRes.data?.steps) ? trajRes.data.steps : []);
        const lastStepObj = allSteps.length > 0 ? allSteps[allSteps.length - 1] : null;
        const rawLastIdx = lastStepObj?.stepIndex ?? lastStepObj?.step_index;
        const tailIdx = Number.isFinite(Number(rawLastIdx)) ? Math.trunc(Number(rawLastIdx)) : (allSteps.length - 1);
        const latestErr = candidateErrors[candidateErrors.length - 1];
        if (!latestErr || latestErr.stepIndex < tailIdx) {
          return false;
        }
        candidateErrors = [latestErr];
      }

      const redactedErrors = redactTranscriptEntries(candidateErrors);
      for (const errEntry of redactedErrors) {
        emittedLsErrorSteps.add(errEntry.stepIndex);
        if (errEntry.stepIndex > lastSentStep) {
          lastSentStep = errEntry.stepIndex;
        }
      }
      lastRunState = 'RUN_STATE_ERROR';
      writeFrame(
        `event: transcript_delta\ndata: ${JSON.stringify({
          conversationId,
          entries: redactedErrors,
          lastStepIndex: lastSentStep,
          activeModel: lastObservedModel,
          runState: 'RUN_STATE_ERROR',
        })}\n\n`,
      );
      writeFrame(
        `event: run_state\ndata: ${JSON.stringify({
          conversationId,
          runState: 'RUN_STATE_ERROR',
        })}\n\n`,
      );
      return true;
    };

    const checkForUpdates = async () => {
      if (closed || checking) return;
      checking = true;
      try {
        ensureWatcher();
        const deltaBatch = readDeltaEntries();
        const delta = deltaBatch.entries;
        if (deltaBatch.baselineModel && !lastObservedModel) {
          lastObservedModel = deltaBatch.baselineModel;
        }
        const deltaModel = deltaBatch.activeModel;
        const modelChanged = Boolean(deltaModel && deltaModel !== lastObservedModel);
        if (deltaModel) {
          lastObservedModel = deltaModel;
        }
        const hasLs = resolveActiveLsEndpoints().length > 0;
        if (delta.length > 0 || modelChanged) {
          for (const d of delta) {
            if (d?.kind === 'error' && Number.isInteger(d.stepIndex)) {
              emittedLsErrorSteps.add(d.stepIndex);
            }
          }
          const wasRunning = isRunningStateText(lastRunState);
          const hasErrorInDelta = delta.some((d) => d?.kind === 'error');
          const immediateRunState = hasErrorInDelta
            ? 'RUN_STATE_ERROR'
            : (lastRunState || 'RUN_STATE_RUNNING');
          lastRunState = immediateRunState;
          writeFrame(
            `event: transcript_delta\ndata: ${JSON.stringify({
              conversationId,
              entries: delta,
              lastStepIndex: lastSentStep,
              activeModel: lastObservedModel,
              runState: immediateRunState,
            })}\n\n`,
          );
          if (hasLs && !runStateInFlight) {
            runStateInFlight = true;
            void fetchConversationRunState(conversationId)
              .then(async (actualRunState) => {
                if (closed) return;
                if ((wasRunning || isRunningStateText(lastRunState)) && !isRunningStateText(actualRunState) && !hasErrorInDelta) {
                  const emittedErr = await probeAndEmitTrajectoryErrors(false);
                  if (emittedErr || closed) return;
                }
                if (actualRunState !== lastRunState) {
                  lastRunState = actualRunState;
                  writeFrame(
                    `event: run_state\ndata: ${JSON.stringify({
                      conversationId,
                      runState: actualRunState,
                    })}\n\n`,
                  );
                }
              })
              .catch(() => {})
              .finally(() => {
                runStateInFlight = false;
              });
          }
        } else if (hasLs) {
          const prevRunState = lastRunState;
          const runState = await fetchConversationRunState(conversationId);
          if (closed) return;
          if (prevRunState === null) {
            lastRunState = runState;
            if (!isRunningStateText(runState) && !initialIdleErrorProbeDone) {
              initialIdleErrorProbeDone = true;
              const emittedErr = await probeAndEmitTrajectoryErrors(true);
              if (emittedErr || closed) return;
            }
            if (runState !== 'RUN_STATE_IDLE') {
              writeFrame(
                `event: run_state\ndata: ${JSON.stringify({
                  conversationId,
                  runState,
                })}\n\n`,
              );
            }
          } else if (runState !== prevRunState) {
            if (isRunningStateText(prevRunState) && !isRunningStateText(runState)) {
              const emittedErr = await probeAndEmitTrajectoryErrors(false);
              if (emittedErr || closed) return;
            }
            lastRunState = runState;
            writeFrame(
              `event: run_state\ndata: ${JSON.stringify({
                conversationId,
                runState,
              })}\n\n`,
            );
          } else if (isRunningStateText(runState)) {
            // 运行态仍标为 RUNNING 时也允许节流探测一次隐藏报错步骤
            await probeAndEmitTrajectoryErrors(false);
          }
        }
      } finally {
        checking = false;
      }
    };

    writeFrame(
      `event: ready\ndata: ${JSON.stringify({
        ok: true,
        conversationId,
        afterStep,
        lastStepIndex: lastSentStep,
      })}\n\n`,
    );

    ensureWatcher();
    void checkForUpdates();

    pollTimer = setInterval(() => {
      void checkForUpdates();
    }, Math.max(100, Number(pollIntervalMs) || DEFAULT_TRANSCRIPT_POLL_MS));
    pollTimer.unref?.();

    // 当未通过 mobileBridge 公共心跳管理时，自带 20s 心跳注释保护
    if (typeof attachSseStream !== 'function') {
      heartbeatTimer = setInterval(() => {
        writeFrame(': ping\n\n');
      }, Math.max(1_000, Number(heartbeatMs) || 20_000));
      heartbeatTimer.unref?.();
    }
  }

  function resolveValidatedConversationId(res, rawId) {
    let convId = '';
    try {
      convId = decodeURIComponent(rawId);
    } catch {
      sendJson(res, 400, { ok: false, error: 'Invalid conversation id encoding' });
      return '';
    }
    if (!isValidConversationId(convId)) {
      sendJson(res, 400, { ok: false, error: 'Invalid conversation id' });
      return '';
    }
    return convId;
  }

  function sendConversationMutationError(res, rpcRes, { sessionId, errorCode, env }) {
    const reasonText = redactSensitiveText(rpcRes?.reason || rpcRes?.errorBody || errorCode, env);
    const lsStatus = Number(rpcRes?.status || 0);
    const isUnavailable =
      lsStatus === 0 ||
      lsStatus === 503 ||
      reasonText === 'conversation_service_unconfigured' ||
      reasonText === 'conversation_service_network_disabled' ||
      reasonText === 'fetch_unavailable' ||
      reasonText === 'conversation_service_unreachable' ||
      reasonText.startsWith('conversation_service_timeout_');

    if (isUnavailable) {
      sendJson(res, 503, {
        ok: false,
        sessionId,
        error: errorCode,
        reason: reasonText,
      });
      return true;
    }

    if (lsStatus === 404 || /not_found|not found|conversation.*not.*exist/i.test(reasonText)) {
      sendJson(res, 404, {
        ok: false,
        sessionId,
        error: 'conversation_not_found',
        reason: reasonText,
      });
      return true;
    }

    sendJson(res, 502, {
      ok: false,
      sessionId,
      error: errorCode,
      ...(lsStatus > 0 ? { lsStatus } : {}),
      reason: reasonText,
    });
    return true;
  }

  async function handleUpdateSession(req, res, convId) {
    const body = await readJsonBody(req, MAX_DESKTOP_BODY_BYTES);
    const validated = validateDesktopSessionUpdatePayload(body);
    if (!validated.ok) {
      sendJson(res, 400, { ok: false, error: validated.error });
      return true;
    }

    const env = getEnv();
    const rpcRes = await callConversationService(
      'UpdateConversation',
      { conversationId: convId, annotations: validated.annotations },
      DEFAULT_CONVERSATION_SERVICE_TIMEOUT_MS,
    );
    if (!rpcRes.ok) {
      return sendConversationMutationError(res, rpcRes, {
        sessionId: convId,
        errorCode: 'update_conversation_failed',
        env,
      });
    }

    const payload = rpcRes.data && typeof rpcRes.data === 'object' ? rpcRes.data : {};
    if (payload.ok === false || (typeof payload.error === 'string' && payload.error.trim())) {
      return sendConversationMutationError(res, {
        ok: false,
        status: 502,
        reason: payload.error || payload.errorMessage || payload.message || 'update_conversation_failed',
      }, {
        sessionId: convId,
        errorCode: 'update_conversation_failed',
        env,
      });
    }

    const rpcAnnotations = payload.annotations || payload.conversation?.annotations || null;
    const resolvedTitle = validated.title !== undefined
      ? validated.title
      : (typeof rpcAnnotations?.title === 'string' && rpcAnnotations.title.trim() ? rpcAnnotations.title.trim() : undefined);
    const resolvedArchived = validated.archived !== undefined
      ? validated.archived
      : (typeof rpcAnnotations?.archived === 'boolean' ? rpcAnnotations.archived : undefined);

    sendJson(res, 200, {
      ok: true,
      sessionId: convId,
      ...(resolvedTitle !== undefined ? { title: resolvedTitle } : {}),
      ...(resolvedArchived !== undefined ? { archived: resolvedArchived } : {}),
    });
    return true;
  }

  async function handleDeleteSession(req, res, convId) {
    const env = getEnv();
    const rpcRes = await callConversationService(
      'DeleteConversation',
      { conversationId: convId },
      DEFAULT_CONVERSATION_SERVICE_TIMEOUT_MS,
    );
    if (!rpcRes.ok) {
      return sendConversationMutationError(res, rpcRes, {
        sessionId: convId,
        errorCode: 'delete_conversation_failed',
        env,
      });
    }

    const payload = rpcRes.data && typeof rpcRes.data === 'object' ? rpcRes.data : {};
    if (payload.ok === false || (typeof payload.error === 'string' && payload.error.trim())) {
      return sendConversationMutationError(res, {
        ok: false,
        status: 502,
        reason: payload.error || payload.errorMessage || payload.message || 'delete_conversation_failed',
      }, {
        sessionId: convId,
        errorCode: 'delete_conversation_failed',
        env,
      });
    }

    sendJson(res, 200, {
      ok: true,
      sessionId: convId,
      deleted: true,
    });
    return true;
  }

  /**
   * 处理 `/api/mobile/desktop/*` 已鉴权端点。
   * @param {import('node:http').IncomingMessage} req
   * @param {import('node:http').ServerResponse} res
   * @param {URL} urlObj
   * @returns {Promise<boolean>}
   */
  async function handleDesktopRequest(req, res, urlObj, context = {}) {
    const pathname = urlObj.pathname;
    if (!pathname.startsWith('/api/mobile/desktop/')) {
      return false;
    }

    // 1. GET /api/mobile/desktop/capabilities
    if (req.method === 'GET' && pathname === '/api/mobile/desktop/capabilities') {
      const caps = await probeCapabilities();
      sendJson(res, 200, caps);
      return true;
    }

    // 2. GET /api/mobile/desktop/sessions?limit=50&includeArchived=false
    if (req.method === 'GET' && pathname === '/api/mobile/desktop/sessions') {
      const rawLimit = Number(urlObj.searchParams.get('limit') || '50');
      const limit = Number.isFinite(rawLimit) ? Math.min(100, Math.max(1, Math.trunc(rawLimit))) : 50;
      const rawIncludeArchived = String(urlObj.searchParams.get('includeArchived') || '').trim().toLowerCase();
      const includeArchived = rawIncludeArchived === '1' || rawIncludeArchived === 'true';

      const rpc = await callConversationService(
        'ListConversations',
        { pageSize: limit, includeArchived },
        DEFAULT_CONVERSATION_SERVICE_TIMEOUT_MS,
      );
      if (!rpc.ok) {
        sendJson(res, 503, {
          ok: false,
          error: 'desktop_live_unavailable',
          reason: redactSensitiveText(rpc.reason || 'conversation_service_unavailable', getEnv()),
        });
        return true;
      }

      function readTranscriptTailSafe(conversationId, maxBytes = 16_384) {
        const logPath = resolveTranscriptPath(conversationId);
        if (!logPath) return null;
        try {
          const st = fsStat(logPath);
          const size = Number(st?.size || 0);
          const mtimeMs = Number(st?.mtimeMs || 0);
          if (size <= 0) return null;
          if (size <= maxBytes) {
            const raw = String(fsReadFile(logPath, 'utf8') || '');
            return { tail: raw, mtimeMs };
          }
          try {
            const fd = fs.openSync(logPath, 'r');
            try {
              const start = Math.max(0, size - maxBytes);
              const len = size - start;
              const buf = Buffer.allocUnsafe(len);
              const bytesRead = fs.readSync(fd, buf, 0, len, start);
              return { tail: buf.subarray(0, bytesRead).toString('utf8'), mtimeMs };
            } finally {
              fs.closeSync(fd);
            }
          } catch {
            const raw = String(fsReadFile(logPath, 'utf8') || '');
            return { tail: raw.slice(-maxBytes), mtimeMs };
          }
        } catch {
          return null;
        }
      }

      const { byId: projectsById } = scanProjects();
      const activeConversationId = resolveActiveConversationId();
      const rawList = Array.isArray(rpc.data?.conversations) ? rpc.data.conversations : [];
      const nowMs = nowFn();

      // 预扫描所有处于运行态的会话（含子代理/Swarm 子会话），将其 rootConversationId 向上聚合
      const runningRootIds = new Set();
      for (const c of rawList) {
        const rawRs = String(c?.state?.runState || c?.runState || '').trim();
        if (!isActiveDesktopRunState(rawRs)) continue;
        const rootId = String(c?.metadata?.rootConversationId || '').trim();
        if (rootId) runningRootIds.add(rootId);
      }

      const sessions = rawList
        .map((c) => {
          const id = String(c?.id || c?.conversationId || '').trim();
          if (!id) return null;
          // 兜底过滤任何内部支线快问临时轨迹，防止污染用户会话列表
          const tags = [
            ...(Array.isArray(c?.annotations?.tags) ? c.annotations.tags : []),
            ...(Array.isArray(c?.metadata?.tags) ? c.metadata.tags : []),
          ];
          const trajType = String(c?.trajectoryType || c?.metadata?.trajectoryType || '').toUpperCase();
          if (tags.includes(SIDE_QUESTION_INTERNAL_TAG) || trajType === 'CORTEX_TRAJECTORY_TYPE_SIDE_QUESTION') {
            return null;
          }
          const summary = String(c?.state?.summary || c?.summary || '');
          const annotationTitle = typeof c?.annotations?.title === 'string' ? c.annotations.title.trim() : '';
          const rawTitle = annotationTitle || summary.trim();
          const title = rawTitle || '未命名会话';
          const archived = Boolean(c?.annotations?.archived);
          const rawRunState = String(c?.state?.runState || c?.runState || '').trim() || 'RUN_STATE_IDLE';
          const updateTime = c?.state?.updateTime || c?.updateTime || c?.metadata?.updateTime || c?.metadata?.createTime || null;
          const updateMs = updateTime ? Date.parse(String(updateTime)) : NaN;
          const hasRunningChild = runningRootIds.has(id);
          let tailInfo = null;
          if (
            !isActiveDesktopRunState(rawRunState) &&
            !hasRunningChild &&
            Number.isFinite(updateMs) &&
            (nowMs - updateMs) <= DEFAULT_BG_TASK_ACTIVE_WINDOW_MS
          ) {
            tailInfo = readTranscriptTailSafe(id);
          }
          const lastActivityMs = Math.max(
            Number.isFinite(updateMs) ? updateMs : 0,
            Number.isFinite(tailInfo?.mtimeMs) ? tailInfo.mtimeMs : 0,
          );
          const runState = inferEffectiveSessionRunState({
            rpcRunState: rawRunState,
            hasRunningChild,
            transcriptTail: tailInfo?.tail || '',
            lastActivityMs,
            nowMs,
          });
          const projectId = c?.metadata?.projectId || c?.projectId || c?.state?.projectId || null;
          const matchedProject = projectId ? projectsById.get(String(projectId)) || null : null;
          const projectName = matchedProject?.name || null;
          const workspacePath = matchedProject?.folderPath || null;
          const isActiveDesktop = Boolean(activeConversationId && id === activeConversationId);
          return {
            id,
            title,
            archived,
            summary,
            runState,
            updateTime,
            projectId,
            projectName,
            workspacePath,
            isActiveDesktop,
          };
        })
        .filter(Boolean);

      sessions.sort((a, b) => {
        if (a.isActiveDesktop !== b.isActiveDesktop) {
          return a.isActiveDesktop ? -1 : 1;
        }
        return 0;
      });

      sendJson(res, 200, {
        ok: true,
        activeConversationId,
        sessions,
      });
      return true;
    }

    // 2b. GET /api/mobile/desktop/workspaces
    if (req.method === 'GET' && pathname === '/api/mobile/desktop/workspaces') {
      const includeSidecar = urlObj.searchParams.get('includeSidecar') === '1';
      const { list: projects } = scanProjects();
      const visibleProjects = includeSidecar ? projects : projects.filter((p) => !p.isSidecar);
      const counts = new Map();
      const rpc = await callConversationService(
        'ListConversations',
        { pageSize: 100, includeArchived: false },
        DEFAULT_CAPABILITIES_PROBE_TIMEOUT_MS,
      );
      if (rpc.ok && Array.isArray(rpc.data?.conversations)) {
        for (const c of rpc.data.conversations) {
          const pid = c?.metadata?.projectId || c?.projectId || c?.state?.projectId || null;
          if (!pid) continue;
          const key = String(pid).trim();
          if (!key) continue;
          counts.set(key, (counts.get(key) || 0) + 1);
        }
      }

      const workspaces = visibleProjects.map((p) => ({
        id: p.id,
        name: p.name,
        folderPath: p.folderPath,
        folderUri: p.folderUri,
        builtin: p.builtin,
        isSidecar: Boolean(p.isSidecar),
        conversationCount: counts.get(p.id) || 0,
      }));

      workspaces.sort((a, b) => {
        const aActive = a.conversationCount > 0 || !a.builtin;
        const bActive = b.conversationCount > 0 || !b.builtin;
        if (aActive !== bActive) {
          return aActive ? -1 : 1;
        }
        if (b.conversationCount !== a.conversationCount) {
          return b.conversationCount - a.conversationCount;
        }
        if (a.builtin !== b.builtin) {
          return a.builtin ? 1 : -1;
        }
        return a.name.localeCompare(b.name);
      });

      sendJson(res, 200, {
        ok: true,
        workspaces,
      });
      return true;
    }

    // 2c. POST /api/mobile/desktop/workspaces
    if (req.method === 'POST' && pathname === '/api/mobile/desktop/workspaces') {
      const body = await readJsonBody(req, MAX_WORKSPACE_BODY_BYTES);
      const check = validateAndResolveWorkspacePath(body?.folderPath, { platform, fsStat });
      if (!check.ok) {
        sendJson(res, check.status, { ok: false, error: check.error });
        return true;
      }

      const { dir, list: existingProjects } = scanProjects();
      const targetKey = normalizeWorkspacePathKey(check.resolved, platform);
      const existing = existingProjects.find(
        (p) => p.folderPath && normalizeWorkspacePathKey(p.folderPath, platform) === targetKey,
      );
      if (existing) {
        sendJson(res, 409, {
          ok: false,
          error: 'workspace_already_exists',
          workspace: {
            id: existing.id,
            name: existing.name,
            folderPath: existing.folderPath,
            folderUri: existing.folderUri,
            builtin: existing.builtin,
            conversationCount: 0,
          },
        });
        return true;
      }

      const rawName = typeof body?.name === 'string' ? body.name.replace(/[\x00-\x1f\x7f]/g, ' ').trim() : '';
      const fallbackBase = (platform === 'win32' ? path.win32.basename(check.resolved) : path.posix.basename(check.resolved)) || check.resolved;
      const finalName = Array.from(rawName || fallbackBase).slice(0, MAX_WORKSPACE_NAME_CHARS).join('').trim() || 'Workspace';
      const id = uuidFn();
      const folderUri = readablePathToFileUri(check.resolved);
      const canonicalFolderPath = fileUriToReadablePath(folderUri) || check.resolved.replace(/\\/g, '/');

      const record = {
        id,
        name: finalName,
        projectResources: {
          resources: [{ folderUri }],
        },
        permissionGrants: {
          v2Migrated: true,
        },
        settings: {},
        isWorkspaceOnly: false,
        updatedAt: new Date(nowFn()).toISOString(),
      };

      const targetFile = path.resolve(dir, `${id}.json`);
      const resolvedDir = path.resolve(dir);
      if (!targetFile.startsWith(resolvedDir + path.sep)) {
        sendJson(res, 400, { ok: false, error: 'Invalid workspace target path' });
        return true;
      }

      writeJsonAtomicSafe(targetFile, `${JSON.stringify(record, null, 2)}\n`, {
        fsMkdir,
        fsWriteFile,
        fsRename,
        fsUnlink,
      });

      sendJson(res, 201, {
        ok: true,
        workspace: {
          id,
          name: finalName,
          folderPath: canonicalFolderPath,
          folderUri,
          builtin: false,
          conversationCount: 0,
        },
      });
      return true;
    }

    // 2d. DELETE /api/mobile/desktop/workspaces/:id
    if (req.method === 'DELETE' && pathname.startsWith('/api/mobile/desktop/workspaces/')) {
      const rawIdSeg = pathname.slice('/api/mobile/desktop/workspaces/'.length);
      let id = '';
      try {
        id = decodeURIComponent(rawIdSeg);
      } catch {
        sendJson(res, 400, { ok: false, error: 'Invalid workspace id encoding' });
        return true;
      }
      if (!isValidProjectId(id)) {
        sendJson(res, 400, { ok: false, error: 'Invalid workspace id' });
        return true;
      }
      if (BUILTIN_PROJECT_IDS.has(id)) {
        sendJson(res, 403, { ok: false, error: 'builtin_workspace_protected' });
        return true;
      }

      const dir = resolveProjectsDir();
      const resolvedDir = path.resolve(dir);
      const targetFile = path.resolve(resolvedDir, `${id}.json`);
      if (!targetFile.startsWith(resolvedDir + path.sep)) {
        sendJson(res, 400, { ok: false, error: 'Invalid workspace id' });
        return true;
      }
      if (!fsExists(targetFile)) {
        sendJson(res, 404, { ok: false, error: 'workspace_not_found' });
        return true;
      }

      fsUnlink(targetFile);
      sendJson(res, 200, {
        ok: true,
        deletedId: id,
      });
      return true;
    }

    // 3. POST /api/mobile/desktop/sessions/new
    if (req.method === 'POST' && pathname === '/api/mobile/desktop/sessions/new') {
      const body = await readJsonBody(req, MAX_DESKTOP_BODY_BYTES);
      const text = typeof body?.text === 'string' ? body.text : '';
      if (!text.trim()) {
        sendJson(res, 400, { ok: false, error: 'Prompt text must not be empty' });
        return true;
      }
      if (Buffer.byteLength(text, 'utf8') > MAX_MESSAGE_BYTES) {
        sendJson(res, 400, { ok: false, error: `Prompt text exceeds ${MAX_MESSAGE_BYTES} bytes` });
        return true;
      }

      const flags = [];
      let cleanTitle = '';
      if (body?.title !== undefined && body?.title !== null) {
        cleanTitle = sanitizeTitleForFlag(body.title);
        if (cleanTitle) {
          flags.push(`--title=${cleanTitle}`);
        }
      }
      let model = '';
      if (body?.model !== undefined && body?.model !== null && String(body.model).trim() !== '') {
        model = String(body.model).trim();
        if (!MODEL_ID_RE.test(model)) {
          sendJson(res, 400, { ok: false, error: 'Invalid model identifier' });
          return true;
        }
      }
      let effort = '';
      if (body?.effort !== undefined && body?.effort !== null && String(body.effort).trim() !== '') {
        effort = String(body.effort).trim().toLowerCase();
        if (!/^(low|medium|high|xhigh|max)$/.test(effort)) {
          sendJson(res, 400, { ok: false, error: 'Invalid reasoning effort' });
          return true;
        }
        // agentapi new-conversation 仅支持 --model/--title/--profile，不注入 --effort 避免回退执行失败
      }

      const resolvedModel = resolveConversationModelId(model, effort);
      if (resolvedModel) {
        flags.push(`--model=${resolvedModel}`);
      }

      const rawProjectId = body?.projectId !== undefined && body?.projectId !== null
        ? String(body.projectId).trim()
        : '';
      if (rawProjectId && !isValidProjectId(rawProjectId)) {
        sendJson(res, 400, { ok: false, error: 'Invalid projectId' });
        return true;
      }

      const rawWorkspacePath = body?.workspacePath !== undefined && body?.workspacePath !== null
        ? body.workspacePath
        : body?.cwd;
      if (rawWorkspacePath !== undefined && rawWorkspacePath !== null) {
        if (typeof rawWorkspacePath !== 'string' || /[\x00-\x1f\x7f]/.test(rawWorkspacePath)) {
          sendJson(res, 400, { ok: false, error: 'Invalid workspacePath' });
          return true;
        }
      }

      const { list: scannedProjects, byId: scannedById } = scanProjects();
      const targetWorkspace = resolveWorkspaceTarget({
        projectId: rawProjectId,
        workspacePath: typeof body?.workspacePath === 'string' ? body.workspacePath : '',
        cwd: typeof body?.cwd === 'string' ? body.cwd : '',
        projects: scannedProjects,
        byId: scannedById,
        platform,
      });
      const targetProjectId = targetWorkspace.projectId;
      const resolvedWorkspacePath = targetWorkspace.workspacePath;

      if (targetProjectId) {
        const createBody = {
          projectId: targetProjectId,
          ...(cleanTitle ? { title: cleanTitle } : {}),
          ...(resolvedModel ? { model: resolvedModel } : {}),
          prompt: [{ text }],
        };
        let createRpc = await callConversationService(
          'CreateConversation',
          createBody,
          DEFAULT_CONVERSATION_SERVICE_TIMEOUT_MS,
        );
        // 若 CreateConversation 因模型解析报错，保留 projectId 剥离 model 重试一次，不再直接跌落到 agentapi
        if (!createRpc.ok && resolvedModel && isModelResolutionRpcError(createRpc, resolvedModel)) {
          const retryBody = {
            projectId: targetProjectId,
            ...(cleanTitle ? { title: cleanTitle } : {}),
            prompt: [{ text }],
          };
          createRpc = await callConversationService(
            'CreateConversation',
            retryBody,
            DEFAULT_CONVERSATION_SERVICE_TIMEOUT_MS,
          );
        }
        const createdId = createRpc.ok ? extractConversationIdFromRpc(createRpc.data) : '';
        if (createdId) {
          sendJson(res, 200, {
            ok: true,
            conversationId: createdId,
            prompt: text,
            projectId: targetProjectId,
            ...(resolvedWorkspacePath ? { workspacePath: resolvedWorkspacePath } : {}),
          });
          return true;
        }
      }

      const env = getEnv();
      const childEnv = buildAgentApiNewConversationEnv(env, targetProjectId);
      const resRun = await runAgentApiCommand(['new-conversation', ...flags, '--', text], {
        env: childEnv,
        appDataDirs: resolveCandidateAppDataDirs(),
        fsExists,
        fsReadFile,
        platform,
        spawnFn,
        timeoutMs: DEFAULT_AGENTAPI_TIMEOUT_MS,
      });

      if (!resRun.ok) {
        sendJson(res, 503, {
          ok: false,
          error: 'desktop_live_create_failed',
          reason: redactSensitiveText(resRun.reason || 'agentapi_failed', childEnv),
        });
        return true;
      }

      const conversationId = extractNewConversationIdFromOutput(resRun.stdout);
      if (!conversationId) {
        sendJson(res, 503, {
          ok: false,
          error: 'desktop_live_create_failed',
          reason: 'missing_conversation_id_in_agentapi_output',
        });
        return true;
      }

      sendJson(res, 200, {
        ok: true,
        conversationId,
        prompt: text,
        ...(targetProjectId ? { projectId: targetProjectId } : {}),
        ...(resolvedWorkspacePath ? { workspacePath: resolvedWorkspacePath } : {}),
      });
      return true;
    }

    // 4-10. /api/mobile/desktop/sessions/:id/{transcript|stream|message|side-question|side-question-send|ask-question-answer|update|delete}
    const sessionMatch = /^\/api\/mobile\/desktop\/sessions\/([^/]+)\/(transcript|stream|message|side-question|side-question-send|ask-question-answer|update|delete)$/.exec(pathname);
    if (sessionMatch) {
      const convId = resolveValidatedConversationId(res, sessionMatch[1]);
      if (!convId) return true;

      const action = sessionMatch[2];

      // 4. GET /api/mobile/desktop/sessions/:id/transcript?afterStep=-1&limit=120
      if (req.method === 'GET' && action === 'transcript') {
        const rawAfter = urlObj.searchParams.get('afterStep');
        const parsedAfter = rawAfter !== null && rawAfter.trim() !== '' ? Number(rawAfter) : -1;
        const afterStep = Number.isFinite(parsedAfter) ? Math.trunc(parsedAfter) : -1;

        const rawLimit = urlObj.searchParams.get('limit');
        const parsedLimit = rawLimit !== null && rawLimit.trim() !== '' ? Number(rawLimit) : 120;
        const limit = Number.isFinite(parsedLimit) ? Math.min(500, Math.max(1, Math.trunc(parsedLimit))) : 120;

        const hasLs = resolveActiveLsEndpoints().length > 0;
        const [snap, convState, trajRes] = await Promise.all([
          Promise.resolve(readTranscriptSnapshot(convId, afterStep, limit)),
          fetchConversationState(convId),
          hasLs
            ? callLanguageServerService('GetCascadeTrajectory', { cascadeId: convId }, 2500).catch(() => null)
            : Promise.resolve(null),
        ]);
        let runState = convState.runState;
        const activeModel = snap.activeModel || convState.activeModel || null;

        let entriesOut = Array.isArray(snap.entries) ? [...snap.entries] : [];
        let effectiveLastStepIndex = snap.lastStepIndex;

        const lsErrorEntries = trajRes?.ok && trajRes?.data
          ? redactTranscriptEntries(extractTrajectoryErrorEntries(trajRes.data, afterStep))
          : [];
        if (lsErrorEntries.length > 0) {
          const existingErrorSteps = new Set(
            entriesOut
              .filter((e) => e && e.kind === 'error' && Number.isInteger(e.stepIndex))
              .map((e) => e.stepIndex),
          );
          let appendedTrajectoryError = false;
          for (const errEntry of lsErrorEntries) {
            if (!existingErrorSteps.has(errEntry.stepIndex)) {
              entriesOut.push(errEntry);
              existingErrorSteps.add(errEntry.stepIndex);
              appendedTrajectoryError = true;
            }
            if (errEntry.stepIndex > effectiveLastStepIndex) {
              effectiveLastStepIndex = errEntry.stepIndex;
            }
          }
          if (appendedTrajectoryError) {
            entriesOut.sort((a, b) => (a.stepIndex ?? 0) - (b.stepIndex ?? 0));
            if (entriesOut.length > limit) {
              entriesOut = afterStep < 0 ? entriesOut.slice(-limit) : entriesOut.slice(0, limit);
            }
            const lastEntry = entriesOut[entriesOut.length - 1];
            if (lastEntry?.kind === 'error' && String(runState || '').toUpperCase() === 'RUN_STATE_IDLE') {
              runState = 'RUN_STATE_ERROR';
            }
          }
        }

        const upperRunState = String(runState || '').toUpperCase();
        if (
          (upperRunState.includes('ERROR') || upperRunState.includes('FAILED') || upperRunState.includes('TERMINATED')) &&
          !entriesOut.some((e) => e && e.kind === 'error' && e.stepIndex >= effectiveLastStepIndex)
        ) {
          entriesOut.push({
            stepIndex: effectiveLastStepIndex + 1,
            role: 'assistant',
            kind: 'error',
            status: upperRunState,
            text: `Agent 执行异常中断（${upperRunState}）。请点击重试或在桌面端查看详细 Error ID。`,
            createdAt: new Date().toISOString(),
          });
        }

        entriesOut = reconcileTranscriptAskQuestionStatuses(
          entriesOut,
          trajRes?.ok ? trajRes.data : null,
        );

        sendJson(res, 200, {
          ok: true,
          conversationId: convId,
          entries: entriesOut,
          lastStepIndex: effectiveLastStepIndex,
          totalEntries: snap.totalEntries,
          activeModel,
          runState,
        });
        return true;
      }

      // 5. GET /api/mobile/desktop/sessions/:id/stream?afterStep=-1
      if (req.method === 'GET' && action === 'stream') {
        const rawAfter = urlObj.searchParams.get('afterStep');
        const parsedAfter = rawAfter !== null && rawAfter.trim() !== '' ? Number(rawAfter) : -1;
        const afterStep = Number.isFinite(parsedAfter) ? Math.trunc(parsedAfter) : -1;
        handleTranscriptStream(req, res, convId, afterStep, context);
        return true;
      }

      // 6. POST /api/mobile/desktop/sessions/:id/message
      if (req.method === 'POST' && action === 'message') {
        const body = await readJsonBody(req, MAX_DESKTOP_BODY_BYTES);
        const text = typeof body?.text === 'string' ? body.text : '';
        if (!text.trim()) {
          sendJson(res, 400, { ok: false, error: 'Message text must not be empty' });
          return true;
        }
        if (Buffer.byteLength(text, 'utf8') > MAX_MESSAGE_BYTES) {
          sendJson(res, 400, { ok: false, error: `Message text exceeds ${MAX_MESSAGE_BYTES} bytes` });
          return true;
        }

        let model = '';
        if (body?.model !== undefined && body?.model !== null && String(body.model).trim() !== '') {
          model = String(body.model).trim();
          if (!MODEL_ID_RE.test(model)) {
            sendJson(res, 400, { ok: false, error: 'Invalid model identifier' });
            return true;
          }
        }
        let effort = '';
        if (body?.effort !== undefined && body?.effort !== null && String(body.effort).trim() !== '') {
          effort = String(body.effort).trim().toLowerCase();
          if (!/^(low|medium|high|xhigh|max)$/.test(effort)) {
            sendJson(res, 400, { ok: false, error: 'Invalid reasoning effort' });
            return true;
          }
        }

        const env = getEnv();
        const agentApiOpts = {
          env,
          appDataDirs: resolveCandidateAppDataDirs(),
          fsExists,
          fsReadFile,
          platform,
          spawnFn,
          timeoutMs: DEFAULT_AGENTAPI_TIMEOUT_MS,
        };

        const userArgs = ['send-message', '--as-user'];
        if (model) {
          userArgs.push(`--model=${model}`);
        }
        if (effort) {
          userArgs.push(`--effort=${effort}`);
        }
        userArgs.push('--', convId, text);

        let deliveredAsUser = true;
        let resRun = await runAgentApiCommand(userArgs, agentApiOpts);

        // 若当前版本 agentapi 不识别 --effort，先去掉 --effort 保留 --model 重试
        if (!resRun.ok && effort && /unknown flag|unrecognized/i.test(resRun.reason || '')) {
          const retryArgs = ['send-message', '--as-user'];
          if (model) retryArgs.push(`--model=${model}`);
          retryArgs.push('--', convId, text);
          resRun = await runAgentApiCommand(retryArgs, agentApiOpts);
        }

        // 非 Sidecar 宿主环境不支持 --as-user 时，自动降级为带标题的常规消息通道
        if (!resRun.ok && /sidecar|unknown flag|unrecognized/i.test(resRun.reason || '')) {
          deliveredAsUser = false;
          resRun = await runAgentApiCommand(
            ['send-message', '--title=Gemineko 手机端', '--', convId, text],
            agentApiOpts,
          );
        }

        if (!resRun.ok) {
          sendJson(res, 503, {
            ok: false,
            error: 'desktop_live_send_failed',
            reason: redactSensitiveText(resRun.reason || 'agentapi_failed', env),
          });
          return true;
        }

        sendJson(res, 200, {
          ok: true,
          conversationId: convId,
          delivered: true,
          deliveredAsUser,
        });
        return true;
      }

      // 8. GET /api/mobile/desktop/sessions/:id/side-question（读取支线快问真实状态与问答记录）
      if (req.method === 'GET' && action === 'side-question') {
        const snap = formatSideQuestionSnapshot(sideQuestionStates.get(convId));
        sendJson(res, 200, {
          ok: true,
          conversationId: convId,
          ...snap,
        });
        return true;
      }

      // 9. POST /api/mobile/desktop/sessions/:id/side-question-send（脱离桌面焦点独立经 LS RPC 触发只读支线快问）
      if (req.method === 'POST' && action === 'side-question-send') {
        const body = await readJsonBody(req, MAX_DESKTOP_BODY_BYTES);
        const env = getEnv();
        const text = typeof body?.text === 'string' ? body.text.trim() : '';
        if (!text) {
          sendJson(res, 400, { ok: false, error: 'side_question_text_required' });
          return true;
        }
        let preferredModel = '';
        if (body?.model !== undefined && body?.model !== null && String(body.model).trim() !== '') {
          preferredModel = String(body.model).trim();
          if (!MODEL_ID_RE.test(preferredModel)) {
            sendJson(res, 400, { ok: false, error: 'Invalid model identifier' });
            return true;
          }
        }

        const existing = sideQuestionStates.get(convId);
        if (existing?.streaming) {
          sendJson(res, 409, {
            ok: false,
            error: 'side_question_busy',
            reason: '当前会话支线快问正在生成回复中，请稍候完成后再发送',
            conversationId: convId,
          });
          return true;
        }

        const safeText = redactSensitiveText(text.slice(0, 8000), env);
        const priorMessages = Array.isArray(existing?.messages) ? existing.messages : [];
        const runId = (sideQuestionRunSeq += 1);
        const nextState = {
          open: true,
          title: existing?.title || '支线快问',
          messages: [...priorMessages.slice(-59), { role: 'user', text: safeText }],
          streaming: true,
          error: null,
          source: 'rpc',
          runId,
          updatedAt: formatIsoNow(),
        };
        sideQuestionStates.set(convId, nextState);
        evictOldSideQuestionStates();

        const abortController = new AbortController();
        const totalTimeoutMs = Math.max(500, Number(sideQuestionTimeoutMs) || DEFAULT_SIDE_QUESTION_TIMEOUT_MS);
        const pollMs = Math.max(20, Number(sideQuestionPollIntervalMs) || DEFAULT_SIDE_QUESTION_POLL_MS);
        let timedOut = false;
        const runCtx = {
          runId,
          abortController,
          timer: null,
          cascadeId: '',
        };
        runCtx.timer = setTimeout(() => {
          timedOut = true;
          try {
            abortController.abort(new Error(`支线快问生成超时（${Math.round(totalTimeoutMs / 1000)}s）`));
          } catch {}
        }, totalTimeoutMs);
        runCtx.timer.unref?.();
        activeSideQuestionRuns.set(convId, runCtx);

        const waitWithAbort = (ms) => new Promise((resolve) => {
          if (abortController.signal.aborted) {
            resolve();
            return;
          }
          const t = setTimeout(() => {
            abortController.signal.removeEventListener('abort', onAbort);
            resolve();
          }, ms);
          t.unref?.();
          const onAbort = () => {
            clearTimeout(t);
            resolve();
          };
          abortController.signal.addEventListener('abort', onAbort, { once: true });
        });

        const commitFailure = (rawReason) => {
          const cur = sideQuestionStates.get(convId);
          if (!cur || cur.runId !== runId) return;
          const cleanReason = redactSensitiveText(rawReason || '支线快问请求失败，请稍后重试', env)
            .slice(0, 320)
            .trim() || '支线快问请求失败，请稍后重试';
          cur.streaming = false;
          cur.error = cleanReason;
          cur.updatedAt = formatIsoNow();
          const lastMsg = cur.messages[cur.messages.length - 1];
          if (lastMsg && lastMsg.role === 'assistant' && !lastMsg.isError && cur._assistantInsertedForRun === runId) {
            lastMsg.text = `${lastMsg.text}\n\n⚠️ ${cleanReason}`;
            lastMsg.isError = true;
          } else {
            cur.messages = [...cur.messages.slice(-59), { role: 'assistant', text: `⚠️ ${cleanReason}`, isError: true }];
          }
        };

        void (async () => {
          const startedAt = Date.now();
          const remainingMs = () => Math.max(250, totalTimeoutMs - (Date.now() - startedAt));
          let cascadeId = '';
          let finishedSuccess = false;
          let pendingFailureReason = '';
          try {
            const snap = readTranscriptSnapshot(convId, -1, 40);
            const promptText = buildSideQuestionContextPrompt(
              snap.entries,
              priorMessages,
              safeText,
              sideQuestionMaxPromptChars,
              env,
            );
            if (!promptText) {
              pendingFailureReason = '支线快问内容为空，无法生成回答';
              return;
            }

            const modelCfgRes = await callLanguageServerService(
              'GetCascadeModelConfigData',
              {},
              Math.min(8_000, remainingMs()),
              abortController.signal,
            );
            if (abortController.signal.aborted) {
              pendingFailureReason = timedOut
                ? `支线快问生成超时（${Math.round(totalTimeoutMs / 1000)}s），请稍后重试`
                : '支线快问已取消';
              return;
            }
            if (!modelCfgRes.ok) {
              pendingFailureReason = modelCfgRes.reason === 'conversation_service_unconfigured'
                ? '桌面端 Language Server 未连接，无法执行支线快问'
                : (modelCfgRes.reason === 'conversation_service_network_disabled'
                  ? '当前环境已禁用本地 RPC 网络调用，无法执行支线快问'
                  : `获取模型列表失败：${modelCfgRes.reason || 'unknown_error'}`);
              return;
            }

            const selectedModel = pickSideQuestionModelId(modelCfgRes.data, {
              preferredModel,
              targetActiveModel: snap.activeModel || '',
            });
            if (!selectedModel) {
              pendingFailureReason = '未找到可用于支线快问的模型配置';
              return;
            }

            const startRes = await callLanguageServerService(
              'StartCascade',
              {
                trajectoryType: 'CORTEX_TRAJECTORY_TYPE_SIDE_QUESTION',
                source: 'CORTEX_TRAJECTORY_SOURCE_AGENT_API',
              },
              Math.min(10_000, remainingMs()),
              abortController.signal,
            );
            if (!startRes.ok || !startRes.data?.cascadeId) {
              pendingFailureReason = `创建支线快问会话失败：${startRes.reason || 'missing_cascade_id'}`;
              return;
            }
            cascadeId = String(startRes.data.cascadeId).trim();
            runCtx.cascadeId = cascadeId;

            if (abortController.signal.aborted) {
              pendingFailureReason = timedOut
                ? `支线快问生成超时（${Math.round(totalTimeoutMs / 1000)}s），请稍后重试`
                : '支线快问已取消';
              return;
            }

            const sendRes = await callLanguageServerService(
              'SendUserCascadeMessage',
              {
                cascadeId,
                items: [{ text: promptText }],
                cascadeConfig: {
                  plannerConfig: {
                    requestedModel: { model: selectedModel },
                  },
                },
              },
              Math.min(15_000, remainingMs()),
              abortController.signal,
            );
            if (!sendRes.ok) {
              pendingFailureReason = `发送支线快问失败：${sendRes.reason || 'send_failed'}`;
              return;
            }

            // 轮询内部临时轨迹状态，实时增量同步流式文本直到完成/出错/超时
            let consecutiveErrors = 0;
            while (!abortController.signal.aborted) {
              await waitWithAbort(pollMs);
              if (abortController.signal.aborted) break;

              const trajRes = await callLanguageServerService(
                'GetCascadeTrajectory',
                { cascadeId },
                Math.min(8_000, remainingMs()),
                abortController.signal,
              );
              if (abortController.signal.aborted) break;

              if (!trajRes.ok) {
                consecutiveErrors += 1;
                if (consecutiveErrors >= 3) {
                  pendingFailureReason = `拉取支线快问回复失败：${trajRes.reason || 'trajectory_unavailable'}`;
                  return;
                }
                continue;
              }
              consecutiveErrors = 0;

              const parsed = extractCascadeTrajectoryReply(trajRes.data);
              const cur = sideQuestionStates.get(convId);
              if (!cur || cur.runId !== runId) return;

              if (parsed.text) {
                const cleanReply = redactSensitiveText(parsed.text, env).slice(0, 12_000);
                if (cleanReply) {
                  if (cur._assistantInsertedForRun === runId && cur.messages.length > 0) {
                    cur.messages[cur.messages.length - 1].text = cleanReply;
                  } else {
                    cur.messages = [...cur.messages.slice(-59), { role: 'assistant', text: cleanReply }];
                    cur._assistantInsertedForRun = runId;
                  }
                  cur.updatedAt = formatIsoNow();
                }
              }

              if (parsed.error) {
                pendingFailureReason = parsed.error;
                return;
              }
              if (parsed.done) {
                if (!parsed.text && cur._assistantInsertedForRun !== runId) {
                  pendingFailureReason = '模型未返回有效回复内容';
                } else {
                  finishedSuccess = true;
                }
                return;
              }
            }

            if (abortController.signal.aborted) {
              pendingFailureReason = timedOut
                ? `支线快问生成超时（${Math.round(totalTimeoutMs / 1000)}s），请稍后重试`
                : '支线快问已取消';
            }
          } catch (err) {
            pendingFailureReason = err?.message || '支线快问执行发生未知异常';
          } finally {
            if (runCtx.timer) {
              clearTimeout(runCtx.timer);
              runCtx.timer = null;
            }
            if (activeSideQuestionRuns.get(convId)?.runId === runId) {
              activeSideQuestionRuns.delete(convId);
            }
            if (cascadeId) {
              if (timedOut || abortController.signal.aborted) {
                try {
                  await callLanguageServerService('CancelCascadeInvocation', { cascadeId }, 1_500);
                } catch {}
              }
              try {
                await callLanguageServerService('DeleteCascadeTrajectory', { cascadeId }, 2_000);
              } catch {}
            }
            const cur = sideQuestionStates.get(convId);
            if (cur && cur.runId === runId) {
              if (finishedSuccess) {
                cur.streaming = false;
                cur.error = null;
                cur.updatedAt = formatIsoNow();
              } else {
                commitFailure(pendingFailureReason || '支线快问意外终止');
              }
            }
          }
        })();

        sendJson(res, 200, {
          ok: true,
          conversationId: convId,
          accepted: true,
          streaming: true,
        });
        return true;
      }

      // 10. POST /api/mobile/desktop/sessions/:id/ask-question-answer（优先通过 LS 原生 RPC 无窗口提交，不可用时回退桌面 DOM 广播）
      if (req.method === 'POST' && action === 'ask-question-answer') {
        const body = await readJsonBody(req, MAX_DESKTOP_BODY_BYTES);
        const validated = validateAskQuestionAnswerBody(body, uuidFn);
        if (!validated.ok) {
          sendJson(res, 400, { ok: false, error: validated.error });
          return true;
        }

        const existingFlight = inFlightAskQuestionRequests.get(validated.requestId);
        if (existingFlight) {
          const outcome = await existingFlight;
          sendJson(res, outcome.statusCode, outcome.body);
          return true;
        }

        const trySubmitViaLsRpc = async () => {
          if (resolveActiveLsEndpoints().length === 0) {
            return { handled: false, rpcFailed: false, fallbackReason: 'ls_unconfigured' };
          }
          if (disableNetwork && !allowNetworkWhenDisabled) {
            return { handled: false, rpcFailed: false, fallbackReason: 'ls_network_disabled' };
          }

          const trajRes = await callLanguageServerService(
            'GetCascadeTrajectory',
            { cascadeId: convId },
            Math.max(500, Number(askTrajectoryTimeoutMs) || DEFAULT_ASK_TRAJECTORY_TIMEOUT_MS),
          );
          if (!trajRes.ok) {
            if (trajRes.status === 404) {
              return { handled: false, rpcFailed: false, fallbackReason: 'trajectory_not_found' };
            }
            return {
              handled: false,
              rpcFailed: true,
              fallbackReason: trajRes.reason || 'trajectory_fetch_failed',
            };
          }

          const pendingStep = findPendingAskQuestionStep(trajRes.data);
          if (!pendingStep) {
            return {
              handled: false,
              rpcFailed: false,
              noWaitingStep: true,
              latestAskState: inspectLatestAskQuestionState(trajRes.data),
              fallbackReason: 'no_waiting_ask_question_step',
            };
          }

          const built = buildAskQuestionInteractionPayload({
            conversationId: convId,
            pendingStep,
            validatedAnswer: validated,
          });
          if (!built.ok) {
            return {
              handled: true,
              statusCode: 409,
              body: {
                ok: false,
                error: built.error,
                ...(built.reason ? { reason: built.reason } : {}),
                conversationId: convId,
                requestId: validated.requestId,
                action: validated.action,
                submitted: false,
                matchedQuestions: 0,
              },
            };
          }

          const rpcRes = await callLanguageServerService(
            'HandleCascadeUserInteraction',
            built.rpcPayload,
            8_000,
          );
          if (rpcRes.ok) {
            return {
              handled: true,
              statusCode: 200,
              body: {
                ok: true,
                conversationId: convId,
                requestId: validated.requestId,
                action: validated.action,
                submitted: true,
                matchedQuestions: built.matchedQuestions,
                transport: 'ls_rpc',
              },
            };
          }

          return {
            handled: false,
            rpcFailed: true,
            fallbackReason: rpcRes.reason || 'handle_interaction_failed',
          };
        };

        const runAskQuestionFlow = async () => {
          const rpcResult = await trySubmitViaLsRpc();
          const hostCount = Number(getHostClientCount?.() || 0);
          const dispatch = decideAskQuestionDispatch({
            conversationId: convId,
            requestId: validated.requestId,
            action: validated.action,
            rpcResult,
            hostCount: typeof broadcastHostEvent === 'function' ? hostCount : 0,
          });
          if (!dispatch.useDomFallback) {
            // 当本进程无桌面主窗口连接（如外部常驻守护或旧伴生桥实例）且打算返回 desktop_host_not_connected 时，
            // 优先经 loopback + X-Sidecar-Token 委派给 runtime-endpoint.json 记录的活跃宿主 Sidecar 执行 DOM 广播。
            if (
              dispatch.statusCode === 503 &&
              dispatch.body?.error === 'desktop_host_not_connected'
            ) {
              const delegated = await delegateAskQuestionToActiveHost(convId, validated);
              if (delegated) return delegated;
            }
            return { statusCode: dispatch.statusCode, body: dispatch.body };
          }

          return dispatchAskQuestionViaDom(convId, validated);
        };

        const flightPromise = runAskQuestionFlow();
        inFlightAskQuestionRequests.set(validated.requestId, flightPromise);
        try {
          const outcome = await flightPromise;
          sendJson(res, outcome.statusCode, outcome.body);
        } finally {
          if (inFlightAskQuestionRequests.get(validated.requestId) === flightPromise) {
            inFlightAskQuestionRequests.delete(validated.requestId);
          }
        }
        return true;
      }

      // 10a. POST /api/mobile/desktop/sessions/:id/update（会话重命名 / 归档 / 取消归档）
      if (req.method === 'POST' && action === 'update') {
        return handleUpdateSession(req, res, convId);
      }

      // 10b. POST /api/mobile/desktop/sessions/:id/delete（删除桌面原生会话）
      if (req.method === 'POST' && action === 'delete') {
        return handleDeleteSession(req, res, convId);
      }
    }

    // 10c. PATCH /api/mobile/desktop/sessions/:id 与 DELETE /api/mobile/desktop/sessions/:id 兼容路由
    const sessionDirectMatch = /^\/api\/mobile\/desktop\/sessions\/([^/]+)$/.exec(pathname);
    if (sessionDirectMatch && (req.method === 'PATCH' || req.method === 'DELETE')) {
      const convId = resolveValidatedConversationId(res, sessionDirectMatch[1]);
      if (!convId) return true;
      if (req.method === 'PATCH') {
        return handleUpdateSession(req, res, convId);
      }
      return handleDeleteSession(req, res, convId);
    }

    // 11-12. /api/mobile/desktop/conversations/:id/{cancel|telemetry}
    const conversationMatch = /^\/api\/mobile\/desktop\/conversations\/([^/]+)\/(cancel|telemetry)$/.exec(pathname);
    if (conversationMatch) {
      let convId = '';
      try {
        convId = decodeURIComponent(conversationMatch[1]);
      } catch {
        sendJson(res, 400, { ok: false, error: 'Invalid conversation id encoding' });
        return true;
      }
      if (!isValidConversationId(convId)) {
        sendJson(res, 400, { ok: false, error: 'Invalid conversation id' });
        return true;
      }

      const action = conversationMatch[2];
      const env = getEnv();

      // 11. POST /api/mobile/desktop/conversations/:id/cancel（经 LS RPC 脱离桌面窗口焦点后台精准打断）
      if (req.method === 'POST' && action === 'cancel') {
        const rpcRes = await callLanguageServerService(
          'CancelCascadeInvocation',
          { cascadeId: convId },
          8_000,
        );

        if (rpcRes.ok) {
          const payload = rpcRes.data && typeof rpcRes.data === 'object' ? rpcRes.data : {};
          const explicitErrMsg =
            typeof payload.error === 'string' && payload.error.trim()
              ? payload.error.trim()
              : typeof payload.errorMessage === 'string' && payload.errorMessage.trim()
                ? payload.errorMessage.trim()
                : typeof payload.message === 'string' && payload.ok === false && payload.message.trim()
                  ? payload.message.trim()
                  : '';
          if (payload.ok === false || explicitErrMsg) {
            sendJson(res, 409, {
              ok: false,
              conversationId: convId,
              error: 'cancel_cascade_rejected',
              reason: redactSensitiveText(explicitErrMsg || 'cancel_cascade_rejected', env),
            });
            return true;
          }

          sendJson(res, 200, {
            ok: true,
            conversationId: convId,
            method: 'ls_rpc',
          });
          return true;
        }

        const reasonText = redactSensitiveText(rpcRes.reason || rpcRes.errorBody || 'cancel_cascade_failed', env);
        const lsStatus = Number(rpcRes.status || 0);
        const isUnavailable =
          reasonText === 'conversation_service_unconfigured' ||
          reasonText === 'conversation_service_network_disabled' ||
          reasonText === 'fetch_unavailable' ||
          reasonText === 'conversation_service_unreachable' ||
          reasonText.startsWith('conversation_service_timeout_');

        if (isUnavailable) {
          sendJson(res, 503, {
            ok: false,
            conversationId: convId,
            error: 'ls_rpc_unavailable',
            reason: reasonText,
          });
          return true;
        }
        if (lsStatus === 404 || /not_found|not found|cascade.*not.*exist/i.test(reasonText)) {
          sendJson(res, 404, {
            ok: false,
            conversationId: convId,
            error: 'conversation_not_found',
            reason: reasonText,
          });
          return true;
        }
        if (lsStatus === 409 || /not_running|not running|failed_precondition|already.*(?:idle|done)/i.test(reasonText)) {
          sendJson(res, 409, {
            ok: false,
            conversationId: convId,
            error: 'cancel_cascade_precondition_failed',
            reason: reasonText,
          });
          return true;
        }
        if (lsStatus === 400 || lsStatus === 422) {
          sendJson(res, 400, {
            ok: false,
            conversationId: convId,
            error: 'cancel_cascade_invalid_request',
            reason: reasonText,
          });
          return true;
        }

        sendJson(res, lsStatus === 503 ? 503 : 502, {
          ok: false,
          conversationId: convId,
          error: 'cancel_cascade_failed',
          ...(lsStatus > 0 ? { lsStatus } : {}),
          reason: reasonText,
        });
        return true;
      }

      // 12. GET /api/mobile/desktop/conversations/:id/telemetry（聚合当前会话及关联子代理的 Token/缓存/速率/TTFT）
      if (req.method === 'GET' && action === 'telemetry') {
        const readLocalTranscriptSummary = (targetConvId) => {
          const logPath = resolveTranscriptPath(targetConvId);
          if (!logPath) return null;
          try {
            const st = fsStat(logPath);
            if (!st?.isFile() || Number(st.size || 0) <= 0) return null;
            return parseTranscriptFile(logPath, targetConvId, Number(st.mtimeMs || 0), Number(st.size));
          } catch {
            return null;
          }
        };

        const lsEnabled = resolveActiveLsEndpoints().length > 0 && !(disableNetwork && !allowNetworkWhenDisabled);
        const mainTranscriptSummary = readLocalTranscriptSummary(convId);
        const trajRes = lsEnabled
          ? await callLanguageServerService('GetCascadeTrajectory', { cascadeId: convId }, 6_000)
          : { ok: false };

        const trajData = trajRes?.ok && trajRes.data && typeof trajRes.data === 'object' ? trajRes.data : null;
        const trajObj = trajData?.trajectory && typeof trajData.trajectory === 'object' ? trajData.trajectory : trajData;
        const trajSteps = Array.isArray(trajObj?.steps) ? trajObj.steps : [];

        // 收集内嵌在主轨迹 step.subagent 中的子代理 ID（交由聚合器主流程统计，避免外部重复加载）
        const inlineSubagentIds = new Set();
        const queuedSubIds = [];
        const visitedSubIds = new Set([convId]);
        const enqueueSubId = (rawId) => {
          const clean = String(rawId || '').trim();
          if (!clean || visitedSubIds.has(clean) || !isValidConversationId(clean)) return;
          visitedSubIds.add(clean);
          queuedSubIds.push(clean);
        };

        if (Array.isArray(mainTranscriptSummary?.subagentIds)) {
          for (const sid of mainTranscriptSummary.subagentIds) {
            enqueueSubId(sid);
          }
        }
        let pendingSubResult = false;
        for (const step of trajSteps) {
          if (!step || typeof step !== 'object') continue;
          const inlineSub = step.subagent ?? step.metadata?.subagent;
          if (Array.isArray(inlineSub)) {
            for (const sItem of inlineSub) {
              const sid = String(sItem?.conversationId ?? sItem?.subagentId ?? sItem?.cascadeId ?? sItem?.id ?? '').trim();
              if (sid) inlineSubagentIds.add(sid);
            }
          } else if (inlineSub && typeof inlineSub === 'object') {
            const sid = String(inlineSub.conversationId ?? inlineSub.subagentId ?? inlineSub.cascadeId ?? inlineSub.id ?? '').trim();
            if (sid) inlineSubagentIds.add(sid);
          }

          const pr = step.plannerResponse || step.planner_response || null;
          const refs = extractSubagentRefsFromRow(step, pr, convId, pendingSubResult);
          for (const sid of refs.ids) {
            enqueueSubId(sid);
          }
          const stType = String(step.type || '').toUpperCase();
          if (refs.invokedSubagent) {
            pendingSubResult = true;
          } else if (stType.includes('GENERIC') || stType.includes('USER_INPUT') || stType.includes('USER_MESSAGE')) {
            pendingSubResult = false;
          }
        }

        // 递归读取子代理本地 transcript（缺失且 LS 可用时回退查询子代理轨迹，限制总数防风暴）
        const subagentStats = [];
        let subIdx = 0;
        let lsSubProbeCount = 0;
        while (subIdx < queuedSubIds.length && subagentStats.length < 64) {
          const subId = queuedSubIds[subIdx];
          subIdx += 1;
          const subSummary = readLocalTranscriptSummary(subId);
          if (subSummary) {
            if (!inlineSubagentIds.has(subId)) {
              subagentStats.push(subSummary);
            }
            if (Array.isArray(subSummary.subagentIds)) {
              for (const nextSid of subSummary.subagentIds) {
                enqueueSubId(nextSid);
              }
            }
            continue;
          }

          if (lsEnabled && !inlineSubagentIds.has(subId) && lsSubProbeCount < 8) {
            lsSubProbeCount += 1;
            const subTrajRes = await callLanguageServerService('GetCascadeTrajectory', { cascadeId: subId }, 2_000);
            if (subTrajRes?.ok && subTrajRes.data && typeof subTrajRes.data === 'object') {
              const subTrajPayload = { ...subTrajRes.data, conversationId: subId };
              subagentStats.push(subTrajPayload);
              const subInnerSteps = Array.isArray(subTrajRes.data?.trajectory?.steps)
                ? subTrajRes.data.trajectory.steps
                : (Array.isArray(subTrajRes.data?.steps) ? subTrajRes.data.steps : []);
              let subPending = false;
              for (const sStep of subInnerSteps) {
                if (!sStep || typeof sStep !== 'object') continue;
                const sRefs = extractSubagentRefsFromRow(sStep, sStep.plannerResponse || sStep.planner_response || null, subId, subPending);
                for (const nextSid of sRefs.ids) enqueueSubId(nextSid);
                const sType = String(sStep.type || '').toUpperCase();
                if (sRefs.invokedSubagent) subPending = true;
                else if (sType.includes('GENERIC') || sType.includes('USER_INPUT')) subPending = false;
              }
            }
          }
        }

        const nowMs = nowFn();
        const trajAgg = trajData
          ? aggregateDesktopConversationTelemetry(trajData, subagentStats, { conversationId: convId, nowMs })
          : null;
        const transcriptAgg = mainTranscriptSummary
          ? aggregateDesktopConversationTelemetry(mainTranscriptSummary, subagentStats, { conversationId: convId, nowMs })
          : null;

        let finalTelemetry;
        if (trajAgg && (trajAgg.totalTokens > 0 || !transcriptAgg || transcriptAgg.totalTokens === 0)) {
          finalTelemetry = trajAgg;
          if (transcriptAgg) {
            if (finalTelemetry.updatedAt === nowMs && transcriptAgg.updatedAt > 0 && transcriptAgg.updatedAt !== nowMs) {
              finalTelemetry = { ...finalTelemetry, updatedAt: transcriptAgg.updatedAt };
            }
            if (finalTelemetry.toolCallCount === 0 && transcriptAgg.toolCallCount > 0) {
              finalTelemetry = { ...finalTelemetry, toolCallCount: transcriptAgg.toolCallCount };
            }
          }
        } else if (transcriptAgg) {
          finalTelemetry = transcriptAgg;
        } else {
          finalTelemetry = aggregateDesktopConversationTelemetry(null, subagentStats, { conversationId: convId, nowMs });
        }

        sendJson(res, 200, finalTelemetry);
        return true;
      }
    }

    sendJson(res, 404, { ok: false, error: `Unknown desktop live endpoint: ${req.method} ${pathname}` });
    return true;
  }

  function close() {
    for (const cleanup of Array.from(activeStreamCleanups)) {
      try { cleanup(); } catch {}
    }
    activeStreamCleanups.clear();
    livePreviewSubscribers.clear();
    for (const runCtx of Array.from(activeSideQuestionRuns.values())) {
      try {
        if (runCtx.timer) clearTimeout(runCtx.timer);
        runCtx.abortController?.abort(new Error('desktop_live_closed'));
      } catch {}
    }
    activeSideQuestionRuns.clear();
    sideQuestionStates.clear();
    for (const [reqId, pending] of Array.from(pendingAskQuestionAcks.entries())) {
      try {
        finalizePendingAskAck(reqId, pending, {
          ok: false,
          error: 'desktop_live_closed',
          conversationId: pending.conversationId,
          requestId: reqId,
          action: pending.action,
          submitted: false,
          matchedQuestions: 0,
        });
      } catch {
        if (pending.timer) clearTimeout(pending.timer);
        pendingAskQuestionAcks.delete(reqId);
      }
    }
    pendingAskQuestionAcks.clear();
  }

  return {
    probeCapabilities,
    getStatusSummary,
    handleDesktopRequest,
    publishLivePreview,
    syncSideQuestionFromHost,
    resolveAskQuestionAck,
    dispatchAskQuestionViaDom,
    getPendingAskAckCount: () => pendingAskQuestionAcks.size,
    getActiveStreamCount: () => activeStreamCleanups.size,
    close,
  };
}
