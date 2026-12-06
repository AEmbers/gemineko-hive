/**
 * @file 本机 Antigravity LanguageServer 实时上下文构成、工具/Skill/Rule 明细与轨迹压缩分析器。
 *
 * 通过复用 `ls-quota-poller.mjs` 的 `hub_*.json` 端口与 CSRF Token 发现机制，
 * 按需并发查询：
 * 1. `StreamAgentStateUpdates`（Connect+JSON 首帧提取 `contextWindowUsage` 9 类构成）
 * 2. `GetTokenBase`（提取每个 MCP 工具 / Skill / Rule / 系统工具的精确 Token 占用）
 * 3. `GetCascadeTrajectory`（提取逐请求上下文占用曲线、缓存命中率、真实压缩次数与 before → after 释放量）
 *
 * 当本机 LanguageServer 不可达或部分接口受限时，自动优雅回退至磁盘 `transcript.jsonl` 估算，
 * 并严格保证异步查询带缓存、防抖、并发合流与超时保护，绝不阻塞 Sidecar 主循环。
 */

import fs from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import os from 'node:os';
import path from 'node:path';
import { StringDecoder } from 'node:string_decoder';
import { discoverLiveHubDaemon, postJson } from './ls-quota-poller.mjs';
import { extractRowTokenUsage } from './telemetry-aggregator.mjs';
import { resolveModelContextLimit, resolveModelContextWindow } from '../theme/quota-context-monitor.mjs';

const LS_SERVICE_PREFIX = '/exa.language_server_pb.LanguageServerService/';

/**
 * 9 类上下文标准分类顺序（与 Antigravity LanguageServer `TOKEN_TYPE_*` 对齐）。
 */
export const CONTEXT_GROUP_ORDER = Object.freeze([
  'chatMessages',
  'tools',
  'systemPrompt',
  'mcpTools',
  'skills',
  'rules',
  'subagents',
  'plugins',
  'other',
]);

/**
 * 9 类上下文元信息（中/英双语标签与全息光学色相）。
 */
export const CONTEXT_GROUP_META = Object.freeze({
  chatMessages: { id: 'chatMessages', label: '对话消息', labelEn: 'Chat Messages', color: '#38BDF8' },
  tools: { id: 'tools', label: '系统工具', labelEn: 'System Tools', color: '#60A5FA' },
  systemPrompt: { id: 'systemPrompt', label: '系统提示词', labelEn: 'System Prompt', color: '#818CF8' },
  mcpTools: { id: 'mcpTools', label: 'MCP 工具', labelEn: 'MCP Tools', color: '#C084FC' },
  skills: { id: 'skills', label: 'Skills', labelEn: 'Skills', color: '#F472B6' },
  rules: { id: 'rules', label: '规则与记忆', labelEn: 'Rules & Memory', color: '#FBBF24' },
  subagents: { id: 'subagents', label: '子代理', labelEn: 'Subagents', color: '#34D399' },
  plugins: { id: 'plugins', label: '插件', labelEn: 'Plugins', color: '#2DD4BF' },
  other: { id: 'other', label: '其他', labelEn: 'Other', color: '#94A3B8' },
});

const HOST_GROUP_IDS = new Map([
  ['TOKEN_TYPE_CHAT_MESSAGES', 'chatMessages'],
  ['chat messages', 'chatMessages'],
  ['chat_messages', 'chatMessages'],
  ['chatmessages', 'chatMessages'],
  ['messages', 'chatMessages'],
  ['TOKEN_TYPE_TOOLS', 'tools'],
  ['tools', 'tools'],
  ['system tools', 'tools'],
  ['system_tools', 'tools'],
  ['TOKEN_TYPE_SYSTEM_PROMPT', 'systemPrompt'],
  ['system prompt', 'systemPrompt'],
  ['system_prompt', 'systemPrompt'],
  ['systemprompt', 'systemPrompt'],
  ['TOKEN_TYPE_MCP_TOOLS', 'mcpTools'],
  ['mcp tools', 'mcpTools'],
  ['mcp_tools', 'mcpTools'],
  ['mcptools', 'mcpTools'],
  ['mcp', 'mcpTools'],
  ['TOKEN_TYPE_SKILLS', 'skills'],
  ['skills', 'skills'],
  ['skill', 'skills'],
  ['TOKEN_TYPE_RULES', 'rules'],
  ['rules', 'rules'],
  ['rule', 'rules'],
  ['memory files', 'rules'],
  ['memory_files', 'rules'],
  ['memories', 'rules'],
  ['TOKEN_TYPE_SUBAGENTS', 'subagents'],
  ['subagents', 'subagents'],
  ['custom agents', 'subagents'],
  ['custom_agents', 'subagents'],
  ['TOKEN_TYPE_PLUGINS', 'plugins'],
  ['plugins', 'plugins'],
  ['plugin', 'plugins'],
  ['TOKEN_TYPE_OTHER', 'other'],
  ['other', 'other'],
]);

function parseNonNegInt(val) {
  if (typeof val === 'number') {
    return Number.isFinite(val) && val >= 0 ? Math.round(val) : null;
  }
  if (typeof val === 'string' && /^\d+$/.test(val.trim())) {
    const n = Number(val.trim());
    return Number.isSafeInteger(n) && n >= 0 ? n : null;
  }
  return null;
}

function cleanLabelText(val, maxLen = 160) {
  if (typeof val !== 'string') return '';
  return val.replace(/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/g, '').trim().slice(0, maxLen);
}

function roundRatio(num, den, digits = 4) {
  if (!Number.isFinite(num) || !Number.isFinite(den) || den <= 0) return 0;
  const factor = 10 ** digits;
  return Math.round(Math.max(0, Math.min(1, num / den)) * factor) / factor;
}

/**
 * 解析 Protobuf Duration / 字符串秒数（如 `"2.5s"` 或 `{ seconds: 1, nanos: 500000000 }`）为毫秒。
 * @param {any} value
 * @returns {number|null}
 */
export function parseDurationMs(value) {
  if (typeof value === 'number') {
    return Number.isFinite(value) && value >= 0 ? Math.round(value * 1000) : null;
  }
  if (typeof value === 'string') {
    const s = value.trim();
    if (/^\d+(?:\.\d+)?s$/i.test(s)) {
      const sec = Number(s.slice(0, -1));
      return Number.isFinite(sec) && sec >= 0 ? Math.round(sec * 1000) : null;
    }
    if (/^\d+(?:\.\d+)?ms$/i.test(s)) {
      const ms = Number(s.slice(0, -2));
      return Number.isFinite(ms) && ms >= 0 ? Math.round(ms) : null;
    }
    return null;
  }
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    if (value.seconds === undefined && value.nanos === undefined) return null;
    const sec = Number(value.seconds ?? 0);
    const nanos = Number(value.nanos ?? 0);
    if (!Number.isFinite(sec) || sec < 0 || !Number.isFinite(nanos) || nanos < 0 || nanos >= 1e9) {
      return null;
    }
    return Math.round((sec + nanos / 1e9) * 1000);
  }
  return null;
}

/**
 * 判断轨迹或日志步骤是否属于上下文压缩事件（同时统计 COMPACTION、CONTEXT_COMPACTION、CHECKPOINT）。
 * @param {any} step
 * @returns {boolean}
 */
export function isCompactionStepType(step) {
  const rawType = typeof step === 'string' ? step : String(step?.type || '');
  if (!rawType) return false;
  return /(?:^|_)(?:CONTEXT_COMPACTION|COMPACTION|CHECKPOINT)(?:$|_)/i.test(rawType);
}

/**
 * 将分组名或枚举映射到 9 类标准 ID。
 * @param {string} [type]
 * @param {string} [name]
 * @returns {string}
 */
export function resolveContextGroupId(type = '', name = '') {
  const cleanType = cleanLabelText(String(type || ''), 64);
  if (cleanType && HOST_GROUP_IDS.has(cleanType)) {
    return HOST_GROUP_IDS.get(cleanType);
  }
  const lowerType = cleanType.toLowerCase();
  if (lowerType && HOST_GROUP_IDS.has(lowerType)) {
    return HOST_GROUP_IDS.get(lowerType);
  }
  const cleanName = cleanLabelText(String(name || ''), 64).toLowerCase();
  if (cleanName && HOST_GROUP_IDS.has(cleanName)) {
    return HOST_GROUP_IDS.get(cleanName);
  }
  return 'other';
}

/**
 * 编码 Connect+JSON 5 字节信封帧（1B flags + 4B big-endian length + UTF-8 JSON）。
 * @param {object} payload
 * @returns {Buffer}
 */
export function encodeConnectJsonEnvelope(payload) {
  const jsonBytes = Buffer.from(JSON.stringify(payload ?? {}), 'utf8');
  const envelope = Buffer.allocUnsafe(5 + jsonBytes.length);
  envelope[0] = 0;
  envelope.writeUInt32BE(jsonBytes.length, 1);
  jsonBytes.copy(envelope, 5);
  return envelope;
}

/**
 * 从完整 Connect+JSON 响应缓冲中解码所有非压缩消息帧。
 * @param {Buffer} buffer
 * @param {number} [maxFrameBytes]
 * @returns {any[]}
 */
export function decodeConnectJsonFrames(buffer, maxFrameBytes = 16 * 1024 * 1024) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 5) return [];
  const frames = [];
  let pos = 0;
  while (pos + 5 <= buffer.length) {
    const flags = buffer[pos];
    const len = buffer.readUInt32BE(pos + 1);
    pos += 5;
    if (len <= 0 || len > maxFrameBytes || pos + len > buffer.length) break;
    const slice = buffer.subarray(pos, pos + len);
    pos += len;
    if ((flags & 0x03) !== 0) {
      // flags=2 为 Connect end-of-stream trailer 帧，停止解析
      break;
    }
    try {
      frames.push(JSON.parse(slice.toString('utf8')));
    } catch {
      // 忽略损坏帧
    }
  }
  return frames;
}

/**
 * 归一化 `StreamAgentStateUpdates` 中的 `contextWindowUsage` 为严格守恒的 9 类构成 + 剩余空间。
 * 保证 `sum(9 groups) === usedTokens` 恒成立。
 * @param {any} input
 * @returns {object|null}
 */
export function parseStreamAgentStateUsage(input) {
  const root =
    input?.contextWindowUsage && typeof input.contextWindowUsage === 'object'
      ? input.contextWindowUsage
      : input?.update?.contextWindowUsage && typeof input.update.contextWindowUsage === 'object'
        ? input.update.contextWindowUsage
        : input;

  if (!root || typeof root !== 'object' || Array.isArray(root)) return null;
  if (!Array.isArray(root.tokenGroups)) return null;

  const rawUsed = parseNonNegInt(root.estimatedTokensUsed ?? root.usedTokens);
  const rawMax = parseNonNegInt(root.maxContextTokens ?? root.maxTokens);
  const maxTokens = rawMax !== null && rawMax > 0 ? rawMax : null;

  const sums = Object.fromEntries(CONTEXT_GROUP_ORDER.map((id) => [id, 0]));
  let parsedGroupCount = 0;

  for (const rawGroup of root.tokenGroups) {
    if (!rawGroup || typeof rawGroup !== 'object' || Array.isArray(rawGroup)) continue;
    const tok = parseNonNegInt(rawGroup.numTokens ?? rawGroup.tokens);
    if (tok === null) continue;
    parsedGroupCount += 1;
    const gid = resolveContextGroupId(rawGroup.type, rawGroup.name);
    sums[gid] = (sums[gid] || 0) + tok;
  }

  if (parsedGroupCount === 0 && rawUsed === null) return null;

  const accounted = CONTEXT_GROUP_ORDER.reduce((acc, id) => acc + sums[id], 0);
  let usedTokens = accounted;
  if (rawUsed !== null && rawUsed > accounted) {
    sums.other += rawUsed - accounted;
    usedTokens = rawUsed;
  } else if (rawUsed !== null) {
    // 若汇报总值略小于各组之和，取各组真实合计保持总和守恒
    usedTokens = accounted;
  }

  const remainingTokens = maxTokens !== null ? Math.max(0, maxTokens - usedTokens) : 0;
  const groups = CONTEXT_GROUP_ORDER.map((id) => {
    const meta = CONTEXT_GROUP_META[id];
    const tokens = sums[id] || 0;
    return {
      id,
      label: meta.label,
      labelEn: meta.labelEn,
      color: meta.color,
      tokens,
      pct: usedTokens > 0 ? Math.round((tokens / usedTokens) * 1000) / 10 : 0,
      windowPct: maxTokens ? Math.round((tokens / maxTokens) * 1000) / 10 : 0,
    };
  });

  return {
    available: true,
    estimated: false,
    source: 'StreamAgentStateUpdates',
    usedTokens,
    maxTokens,
    remainingTokens,
    groups,
  };
}

function flattenTokenBaseChildren(items, prefix = '', depth = 0, out = [], maxItems = 128) {
  if (!Array.isArray(items) || depth > 2 || out.length >= maxItems) return out;
  for (const item of items) {
    if (out.length >= maxItems) break;
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const name = cleanLabelText(item.name || item.id || item.toolName || '', 160);
    const tokens = parseNonNegInt(item.numTokens ?? item.tokens);
    const children = Array.isArray(item.children) ? item.children : [];
    const label = prefix && name ? `${prefix} · ${name}` : name;

    if (children.length > 0 && depth < 1) {
      const beforeLen = out.length;
      flattenTokenBaseChildren(children, name || prefix, depth + 1, out, maxItems);
      if (out.length === beforeLen && label && tokens !== null && tokens > 0) {
        out.push({ name: label, tokens });
      }
    } else if (label && tokens !== null && tokens > 0) {
      out.push({ name: label, tokens });
    }
  }
  return out;
}

/**
 * 解析 `GetTokenBase` 响应，按 9 类聚合每个 MCP 工具 / Skill / Rule 的精确 Token 占用，
 * 并严格按 Token 占用降序排列。
 * @param {any} response
 * @returns {{ byGroup: Record<string, { id: string, label: string, labelEn: string, tokens: number, count: number, items: Array<{ name: string, tokens: number }> }>, list: Array<any> }|null}
 */
export function parseTokenBaseDrilldowns(response) {
  if (!response || typeof response !== 'object' || Array.isArray(response)) return null;
  const base =
    response.customizationTokenBase && typeof response.customizationTokenBase === 'object'
      ? response.customizationTokenBase
      : response;
  if (!base || !Array.isArray(base.groups)) return null;

  const byId = new Map();
  for (const rawGroup of base.groups) {
    if (!rawGroup || typeof rawGroup !== 'object' || Array.isArray(rawGroup)) continue;
    const gid = resolveContextGroupId(rawGroup.type, rawGroup.name);
    const rawChildren = Array.isArray(rawGroup.children) ? rawGroup.children : [];
    const items = flattenTokenBaseChildren(rawChildren, '', 0, [], 128);
    const explicitTokens = parseNonNegInt(rawGroup.numTokens ?? rawGroup.tokens);
    const itemsSum = items.reduce((sum, it) => sum + it.tokens, 0);
    const groupTokens = explicitTokens !== null ? explicitTokens : itemsSum;
    if (items.length === 0 && !(groupTokens > 0)) continue;

    const prev = byId.get(gid);
    const mergedMap = new Map();
    for (const it of [...(prev?.items || []), ...items]) {
      mergedMap.set(it.name, (mergedMap.get(it.name) || 0) + it.tokens);
    }
    const sortedItems = [...mergedMap.entries()]
      .map(([name, tokens]) => ({ name, tokens }))
      .sort((a, b) => b.tokens - a.tokens || a.name.localeCompare(b.name))
      .slice(0, 128);

    const meta = CONTEXT_GROUP_META[gid] || CONTEXT_GROUP_META.other;
    byId.set(gid, {
      id: gid,
      label: meta.label,
      labelEn: meta.labelEn,
      color: meta.color,
      tokens: (prev?.tokens || 0) + groupTokens,
      count: (prev?.count || 0) + Math.max(rawChildren.length, items.length),
      items: sortedItems,
    });
  }

  const list = CONTEXT_GROUP_ORDER.map((id) => byId.get(id)).filter(Boolean);
  if (list.length === 0) return null;
  const byGroup = Object.fromEntries(list.map((g) => [g.id, g]));
  return { byGroup, list };
}

/**
 * 解析 `GetCascadeTrajectory`（或等效 steps + generatorMetadata 载荷）提取：
 * - 逐请求上下文占用趋势序列（`promptTokens`、缓存命中率、`streamingDurationMs`、`timeToFirstTokenMs`）
 * - 真实压缩次数（同时统计 `COMPACTION`、`CONTEXT_COMPACTION`、`CHECKPOINT`）
 * - 每次压缩前后 Token 对比（`beforeTokens → afterTokens` 及 `freedTokens`）
 * @param {any} response
 * @param {{ maxPoints?: number, modelHint?: string }} [options]
 */
export function parseCascadeTrajectoryAnalysis(response, options = {}) {
  const maxPoints = Number.isInteger(options.maxPoints) && options.maxPoints > 0 ? Math.min(256, options.maxPoints) : 128;
  const trajectory = response?.trajectory && typeof response.trajectory === 'object' ? response.trajectory : response;
  if (!trajectory || typeof trajectory !== 'object') return null;

  const steps = Array.isArray(trajectory.steps) ? trajectory.steps : [];
  const generators = Array.isArray(trajectory.generatorMetadata)
    ? trajectory.generatorMetadata
    : Array.isArray(trajectory.generatorMetadatas)
      ? trajectory.generatorMetadatas
      : [];

  if (steps.length === 0 && generators.length === 0) return null;

  const status = response?.status ?? trajectory?.status ?? null;
  const running = /RUNNING|IN_PROGRESS/i.test(String(status || ''));

  const rawPoints = [];
  const seen = new Set();
  let lastMaxTokens = null;
  let lastModel = cleanLabelText(String(options.modelHint || ''), 120);

  for (let i = 0; i < generators.length; i += 1) {
    const gen = generators[i];
    const chat = gen?.chatModel;
    if (!chat || typeof chat !== 'object' || Array.isArray(chat)) continue;

    const usage = chat.usage && typeof chat.usage === 'object' ? chat.usage : {};
    const dedupKey = usage.responseId
      ? `resp:${usage.apiProvider || ''}:${usage.responseId}`
      : usage.messageId
        ? `msg:${usage.messageId}`
        : `idx:${i}`;
    if (seen.has(dedupKey)) continue;
    seen.add(dedupKey);

    const modelName = cleanLabelText(String(chat.modelDisplayName || chat.responseModel || chat.model || usage.model || lastModel || ''), 120);
    if (modelName) lastModel = modelName;

    const cwm = chat.chatStartMetadata?.contextWindowMetadata;
    const cwmUsed = parseNonNegInt(cwm?.estimatedTokensUsed);
    const cwmMax = parseNonNegInt(cwm?.maxContextTokens);
    if (cwmMax !== null && cwmMax > 0) lastMaxTokens = cwmMax;

    const inputTokens = parseNonNegInt(usage.inputTokens ?? usage.input_tokens);
    const cacheReadTokens = parseNonNegInt(usage.cacheReadTokens ?? usage.cache_read_tokens ?? usage.cacheReadInputTokens);
    const cacheWriteTokens = parseNonNegInt(usage.cacheWriteTokens ?? usage.cache_write_tokens ?? usage.cacheCreationInputTokens);
    const outputTokens = parseNonNegInt(usage.outputTokens ?? usage.output_tokens);
    const thinkingOutputTokens = parseNonNegInt(usage.thinkingOutputTokens ?? usage.thinking_tokens);

    const actualPrompt =
      inputTokens !== null
        ? inputTokens + (cacheReadTokens ?? 0) + (cacheWriteTokens ?? 0)
        : parseNonNegInt(usage.promptTokenCount ?? usage.promptTokens);

    const hasActual = actualPrompt !== null && (actualPrompt > 0 || !(cwmUsed > 0));
    const promptTokens = hasActual ? actualPrompt : cwmUsed;
    if (promptTokens === null) continue;

    const effRead = cacheReadTokens ?? 0;
    const effWrite = cacheWriteTokens ?? 0;
    const effInput = inputTokens ?? Math.max(0, promptTokens - effRead - effWrite);
    const cacheHitRate = promptTokens > 0 ? roundRatio(effRead, promptTokens, 4) : null;
    const cacheHitPct = cacheHitRate !== null ? Math.round(cacheHitRate * 100) : null;

    const indices = Array.isArray(gen.stepIndices)
      ? gen.stepIndices.filter((n) => Number.isInteger(n) && n >= 0)
      : [];
    const maxTokens = cwmMax || lastMaxTokens || (lastModel ? resolveModelContextWindow(lastModel) : 500_000);

    rawPoints.push({
      rawIndex: i,
      anchor: indices.length > 0 ? Math.min(...indices) : null,
      actual: hasActual,
      model: modelName,
      promptTokens,
      usedTokens: promptTokens,
      inputTokens: effInput,
      cacheReadTokens: effRead,
      cacheWriteTokens: effWrite,
      outputTokens: outputTokens ?? 0,
      thinkingOutputTokens: thinkingOutputTokens ?? 0,
      maxTokens,
      cacheHitRate,
      cacheHitPct,
      streamingDurationMs: parseDurationMs(chat.streamingDuration),
      timeToFirstTokenMs: parseDurationMs(chat.timeToFirstToken),
    });
  }

  const hasAnyActual = rawPoints.some((p) => p.actual);
  const lastRawIdx = rawPoints.length > 0 ? rawPoints[rawPoints.length - 1].rawIndex : -1;
  const filteredPoints = hasAnyActual
    ? rawPoints.filter((p) => p.actual || (running && p.rawIndex === lastRawIdx))
    : rawPoints;

  // 解析压缩步骤（COMPACTION / CONTEXT_COMPACTION / CHECKPOINT）与用户轮次锚点
  const compactions = [];
  const turns = [];
  let turnCounter = 0;

  const findPointIndexAfter = (stepIdx) => {
    for (let k = 0; k < filteredPoints.length; k += 1) {
      const anchor = filteredPoints[k].anchor;
      if (anchor !== null && anchor > stepIdx) return k;
    }
    return filteredPoints.length;
  };

  for (let stepIdx = 0; stepIdx < steps.length; stepIdx += 1) {
    const step = steps[stepIdx];
    const stepType = cleanLabelText(String(step?.type || ''), 64);
    if (isCompactionStepType(stepType)) {
      const ptIdx = filteredPoints.length > 0 ? findPointIndexAfter(stepIdx) : 0;
      const beforePt = ptIdx > 0 ? filteredPoints[ptIdx - 1] : null;
      const afterPt = ptIdx < filteredPoints.length ? filteredPoints[ptIdx] : null;
      const beforeTokens = beforePt ? beforePt.promptTokens : null;
      const afterTokens = afterPt ? afterPt.promptTokens : null;
      const freedTokens =
        beforeTokens !== null && afterTokens !== null ? Math.max(0, beforeTokens - afterTokens) : null;
      const maxTok = beforePt?.maxTokens || afterPt?.maxTokens || lastMaxTokens || null;
      compactions.push({
        pointIndex: ptIdx,
        stepIndex: stepIdx,
        type: stepType.replace(/^CORTEX_STEP_TYPE_/i, ''),
        beforeTokens,
        afterTokens,
        freedTokens,
        freedPct:
          beforeTokens && freedTokens !== null ? Math.round((freedTokens / beforeTokens) * 100) : null,
        maxTokens: maxTok,
      });
    } else if (/USER_INPUT/i.test(stepType)) {
      turnCounter += 1;
      const ptIdx = findPointIndexAfter(stepIdx);
      if (ptIdx < filteredPoints.length) {
        filteredPoints[ptIdx].turn = turnCounter;
        turns.push({ pointIndex: ptIdx, turn: turnCounter });
      }
    }
  }

  const offset = Math.max(0, filteredPoints.length - maxPoints);
  const slicedPoints = filteredPoints.slice(offset).map((p, idx) => ({
    index: offset + idx,
    promptTokens: p.promptTokens,
    usedTokens: p.promptTokens,
    inputTokens: p.inputTokens,
    cacheReadTokens: p.cacheReadTokens,
    cacheWriteTokens: p.cacheWriteTokens,
    outputTokens: p.outputTokens,
    thinkingOutputTokens: p.thinkingOutputTokens,
    maxTokens: p.maxTokens,
    cacheHitRate: p.cacheHitRate,
    cacheHitPct: p.cacheHitPct,
    streamingDurationMs: p.streamingDurationMs,
    timeToFirstTokenMs: p.timeToFirstTokenMs,
    turn: p.turn ?? null,
  }));

  const slicedCompactions = compactions
    .filter((c) => c.pointIndex >= offset)
    .map((c) => ({
      ...c,
      pointIndex: c.pointIndex - offset,
    }));

  const latestPt = slicedPoints.length > 0 ? slicedPoints[slicedPoints.length - 1] : null;
  const compactionCount = compactions.length;

  return {
    source: 'GetCascadeTrajectory',
    model: lastModel,
    compactionCount,
    totalRequests: filteredPoints.length,
    points: slicedPoints,
    turns: turns
      .filter((t) => t.pointIndex >= offset)
      .map((t) => ({ pointIndex: t.pointIndex - offset, turn: t.turn })),
    compactions: slicedCompactions,
    allCompactions: compactions,
    latestMetrics: latestPt
      ? {
          promptTokens: latestPt.promptTokens,
          inputTokens: latestPt.inputTokens,
          cacheReadTokens: latestPt.cacheReadTokens,
          cacheWriteTokens: latestPt.cacheWriteTokens,
          outputTokens: latestPt.outputTokens,
          thinkingOutputTokens: latestPt.thinkingOutputTokens,
          streamingDurationMs: latestPt.streamingDurationMs,
          timeToFirstTokenMs: latestPt.timeToFirstTokenMs,
          cacheHitRate: latestPt.cacheHitRate,
          cacheHitPct: latestPt.cacheHitPct,
          maxTokens: latestPt.maxTokens,
          compactionCount,
        }
      : {
          promptTokens: 0,
          inputTokens: 0,
          cacheReadTokens: 0,
          cacheWriteTokens: 0,
          outputTokens: 0,
          thinkingOutputTokens: 0,
          streamingDurationMs: null,
          timeToFirstTokenMs: null,
          cacheHitRate: null,
          cacheHitPct: null,
          maxTokens: lastMaxTokens,
          compactionCount,
        },
  };
}

/**
 * 基于历史回落 `transcript.jsonl` 行数组估算单会话占用趋势、压缩对比与 9 类构成。
 * 保证 9 类总和与 `usedTokens` 严格守恒。
 * @param {Array<object|string>} rows
 * @param {{ maxPoints?: number }} [options]
 */
export function parseTranscriptFallbackAnalysis(rows = [], options = {}) {
  const maxPoints = Number.isInteger(options.maxPoints) && options.maxPoints > 0 ? Math.min(256, options.maxPoints) : 128;
  const points = [];
  const compactions = [];
  const pendingCompactions = [];

  let lastModel = '';
  let userTurn = 0;
  let toolCallCount = 0;
  let subagentCalls = 0;
  let mcpToolCalls = 0;
  let lastContextLimit = 500_000;

  for (let idx = 0; idx < rows.length; idx += 1) {
    let obj = rows[idx];
    if (typeof obj === 'string') {
      const trimmed = obj.trim();
      if (!trimmed) continue;
      try {
        obj = JSON.parse(trimmed);
      } catch {
        continue;
      }
    }
    if (!obj || typeof obj !== 'object') continue;

    const pr =
      (obj.plannerResponse && typeof obj.plannerResponse === 'object' ? obj.plannerResponse : null) ||
      (obj.planner_response && typeof obj.planner_response === 'object' ? obj.planner_response : null);
    const rowType = String(obj.type || '').toUpperCase();
    const rowModel = cleanLabelText(
      String(pr?.model || pr?.modelName || obj.model || obj.modelName || obj.metadata?.model || ''),
      120,
    );
    if (rowModel) lastModel = rowModel;

    if (isCompactionStepType(rowType)) {
      const beforePt = points.length > 0 ? points[points.length - 1] : null;
      const ev = {
        pointIndex: points.length,
        stepIndex: Number(obj.step_index ?? obj.stepIndex ?? idx) || idx,
        type: rowType.replace(/^CORTEX_STEP_TYPE_/i, ''),
        beforeTokens: beforePt ? beforePt.promptTokens : null,
        afterTokens: null,
        freedTokens: null,
        freedPct: null,
        maxTokens: beforePt?.maxTokens || (lastModel ? resolveModelContextWindow(lastModel) : lastContextLimit),
      };
      compactions.push(ev);
      pendingCompactions.push(ev);
      continue;
    }

    if (rowType === 'USER_INPUT' || rowType === 'USER_MESSAGE') {
      userTurn += 1;
    }

    const usage = extractRowTokenUsage(obj, pr);
    const rawToolCalls = pr?.toolCalls || pr?.tool_calls || obj.toolCalls || obj.tool_calls;
    if (Array.isArray(rawToolCalls)) {
      toolCallCount += rawToolCalls.length;
      for (const tc of rawToolCalls) {
        const tName = String(tc?.name || tc?.tool || tc?.function?.name || '').toLowerCase();
        if (tName.includes('subagent')) subagentCalls += 1;
        else if (tName.startsWith('mcp_') || tName.includes('mcp')) mcpToolCalls += 1;
      }
    }

    if (!usage.hasUsage && rowType !== 'PLANNER_RESPONSE' && !pr) continue;
    if (usage.contextTokens <= 0 && usage.outputTokens <= 0) continue;

    const usageObj = obj.usageMetadata || obj.usage || pr?.usageMetadata || pr?.usage || obj;
    const cacheWriteTokens =
      parseNonNegInt(usageObj?.cache_write_tokens ?? usageObj?.cacheWriteTokens ?? obj.cache_write_tokens ?? obj.cacheWriteTokens) ?? 0;
    const thinkingOutputTokens =
      parseNonNegInt(
        obj.thinking_tokens ?? obj.thinkingTokens ?? pr?.thinking_tokens ?? pr?.thinkingTokens ?? usageObj?.thoughtsTokenCount,
      ) ?? 0;
    const promptTokens = Math.max(usage.contextTokens, usage.inputTokens + usage.cacheReadTokens) + cacheWriteTokens;
    const effModel = rowModel || lastModel || 'gemini-4-neon';
    const maxTokens = Math.max(
      usage.explicitLimit || resolveModelContextWindow(effModel),
      resolveModelContextLimit(effModel),
    );
    lastContextLimit = maxTokens;

    const streamingDurationMs =
      parseNonNegInt(obj.duration_ms ?? obj.durationMs ?? pr?.duration_ms ?? pr?.durationMs) ??
      parseDurationMs(obj.streamingDuration ?? pr?.streamingDuration);
    const timeToFirstTokenMs =
      parseNonNegInt(obj.ttft_ms ?? obj.ttftMs ?? pr?.ttft_ms ?? pr?.ttftMs) ??
      parseDurationMs(obj.timeToFirstToken ?? pr?.timeToFirstToken);

    const cacheHitRate = promptTokens > 0 ? roundRatio(usage.cacheReadTokens, promptTokens, 4) : null;
    const pt = {
      index: points.length,
      promptTokens,
      usedTokens: promptTokens,
      inputTokens: usage.inputTokens,
      cacheReadTokens: usage.cacheReadTokens,
      cacheWriteTokens,
      outputTokens: usage.outputTokens,
      thinkingOutputTokens,
      maxTokens,
      cacheHitRate,
      cacheHitPct: cacheHitRate !== null ? Math.round(cacheHitRate * 100) : null,
      streamingDurationMs: streamingDurationMs ?? null,
      timeToFirstTokenMs: timeToFirstTokenMs ?? null,
      turn: userTurn || null,
    };

    while (pendingCompactions.length > 0) {
      const pending = pendingCompactions.shift();
      pending.afterTokens = promptTokens;
      pending.freedTokens =
        pending.beforeTokens !== null ? Math.max(0, pending.beforeTokens - promptTokens) : null;
      pending.freedPct =
        pending.beforeTokens && pending.freedTokens !== null
          ? Math.round((pending.freedTokens / pending.beforeTokens) * 100)
          : null;
    }

    points.push(pt);
  }

  const offset = Math.max(0, points.length - maxPoints);
  const slicedPoints = points.slice(offset);
  const slicedCompactions = compactions
    .filter((c) => c.pointIndex >= offset)
    .map((c) => ({ ...c, pointIndex: c.pointIndex - offset }));

  const latest = points.length > 0 ? points[points.length - 1] : null;
  const usedTokens = latest ? latest.promptTokens : 0;
  const maxTokens = latest ? latest.maxTokens : resolveModelContextWindow(lastModel);

  // 按已知行为比例生成保守 9 类回退分布（严格满足 sum === usedTokens）
  const sums = Object.fromEntries(CONTEXT_GROUP_ORDER.map((id) => [id, 0]));
  if (usedTokens > 0) {
    let rem = usedTokens;
    const alloc = (id, want) => {
      const take = Math.max(0, Math.min(rem, Math.round(want)));
      sums[id] = take;
      rem -= take;
    };
    alloc('systemPrompt', Math.min(4500, usedTokens * 0.08));
    alloc('tools', toolCallCount > 0 ? Math.min(6000, toolCallCount * 420, usedTokens * 0.12) : Math.min(2400, usedTokens * 0.05));
    if (mcpToolCalls > 0) alloc('mcpTools', Math.min(4800, mcpToolCalls * 520, rem * 0.15));
    if (subagentCalls > 0) alloc('subagents', Math.min(6400, subagentCalls * 900, rem * 0.18));
    sums.chatMessages = rem;
  }

  const groups = CONTEXT_GROUP_ORDER.map((id) => {
    const meta = CONTEXT_GROUP_META[id];
    const tokens = sums[id] || 0;
    return {
      id,
      label: meta.label,
      labelEn: meta.labelEn,
      color: meta.color,
      tokens,
      pct: usedTokens > 0 ? Math.round((tokens / usedTokens) * 1000) / 10 : 0,
      windowPct: maxTokens > 0 ? Math.round((tokens / maxTokens) * 1000) / 10 : 0,
    };
  });

  const compactionCount = compactions.length;
  return {
    source: 'transcript-fallback',
    model: lastModel,
    compactionCount,
    usedTokens,
    maxTokens,
    remainingTokens: maxTokens > 0 ? Math.max(0, maxTokens - usedTokens) : 0,
    composition: {
      available: usedTokens > 0,
      estimated: true,
      source: 'transcript-fallback',
      usedTokens,
      maxTokens,
      remainingTokens: maxTokens > 0 ? Math.max(0, maxTokens - usedTokens) : 0,
      groups,
    },
    trend: {
      totalRequests: points.length,
      totalCompactions: compactionCount,
      points: slicedPoints,
      compactions: slicedCompactions,
      allCompactions: compactions,
    },
    latestMetrics: latest
      ? {
          promptTokens: latest.promptTokens,
          inputTokens: latest.inputTokens,
          cacheReadTokens: latest.cacheReadTokens,
          cacheWriteTokens: latest.cacheWriteTokens,
          outputTokens: latest.outputTokens,
          thinkingOutputTokens: latest.thinkingOutputTokens,
          streamingDurationMs: latest.streamingDurationMs,
          timeToFirstTokenMs: latest.timeToFirstTokenMs,
          cacheHitRate: latest.cacheHitRate,
          cacheHitPct: latest.cacheHitPct,
          maxTokens,
          compactionCount,
        }
      : {
          promptTokens: 0,
          inputTokens: 0,
          cacheReadTokens: 0,
          cacheWriteTokens: 0,
          outputTokens: 0,
          thinkingOutputTokens: 0,
          streamingDurationMs: null,
          timeToFirstTokenMs: null,
          cacheHitRate: null,
          cacheHitPct: null,
          maxTokens,
          compactionCount,
        },
  };
}

function readStreamAgentStateFirstFrame({ port, csrfToken, conversationId, useHttps = false, timeoutMs = 2200 }) {
  return new Promise((resolve) => {
    const mod = useHttps ? https : http;
    const envelope = encodeConnectJsonEnvelope({
      conversationId,
      initialStepsPageBounds: { startIndex: 0, endIndex: 1 },
      trajectoryVerbosity: 1,
      disableRehydration: true,
    });
    let settled = false;
    let res = null;
    let headerBuf = Buffer.alloc(0);
    let frameFlags = null;
    let frameRemaining = 0;
    let frameChunks = [];
    let frameBytes = 0;
    let framesSeen = 0;

    const finish = (val) => {
      if (settled) return;
      settled = true;
      clearTimeout(deadline);
      try { res?.destroy(); } catch {}
      try { req?.destroy(); } catch {}
      resolve(val);
    };

    const req = mod.request(
      {
        hostname: '127.0.0.1',
        port: Number(port),
        path: `${LS_SERVICE_PREFIX}StreamAgentStateUpdates`,
        method: 'POST',
        headers: {
          'Content-Type': 'application/connect+json',
          'Connect-Protocol-Version': '1',
          'x-codeium-csrf-token': csrfToken,
          'Content-Length': envelope.length,
        },
        timeout: timeoutMs,
        ...(useHttps ? { rejectUnauthorized: false } : {}),
      },
      (response) => {
        res = response;
        if (res.statusCode !== 200) {
          res.resume();
          finish(null);
          return;
        }
        res.on('error', () => finish(null));
        res.on('data', (chunk) => {
          if (settled) return;
          const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
          let pos = 0;
          while (pos < buf.length && !settled) {
            if (frameFlags === null) {
              const need = 5 - headerBuf.length;
              const take = Math.min(need, buf.length - pos);
              headerBuf = headerBuf.length
                ? Buffer.concat([headerBuf, buf.subarray(pos, pos + take)])
                : Buffer.from(buf.subarray(pos, pos + take));
              pos += take;
              if (headerBuf.length < 5) break;
              frameFlags = headerBuf[0];
              frameRemaining = headerBuf.readUInt32BE(1);
              headerBuf = Buffer.alloc(0);
              frameChunks = [];
              frameBytes = 0;
              if ((frameFlags & 0x03) !== 0 || frameRemaining === 0 || frameRemaining > 16 * 1024 * 1024) {
                finish(null);
                return;
              }
            }
            const take = Math.min(frameRemaining, buf.length - pos);
            frameChunks.push(buf.subarray(pos, pos + take));
            frameBytes += take;
            pos += take;
            frameRemaining -= take;
            if (frameRemaining === 0) {
              let parsed = null;
              try {
                const decoder = new StringDecoder('utf8');
                const str = decoder.write(Buffer.concat(frameChunks, frameBytes)) + decoder.end();
                parsed = JSON.parse(str);
              } catch {
                parsed = null;
              }
              framesSeen += 1;
              frameFlags = null;
              frameChunks = [];
              frameBytes = 0;
              if (parsed?.update?.contextWindowUsage || parsed?.contextWindowUsage) {
                finish(parsed);
                return;
              }
              if (framesSeen >= 2) {
                finish(null);
                return;
              }
            }
          }
        });
        res.on('end', () => finish(null));
      },
    );

    req.on('error', () => finish(null));
    req.on('timeout', () => finish(null));
    const deadline = setTimeout(() => finish(null), timeoutMs);
    deadline.unref?.();
    req.end(envelope);
  });
}

function findTranscriptPathForConversation(brainDirs, conversationId) {
  const dirs = Array.isArray(brainDirs) ? brainDirs : [];
  if (conversationId) {
    for (const dir of dirs) {
      const nested = path.join(dir, conversationId, '.system_generated', 'logs', 'transcript.jsonl');
      if (fs.existsSync(nested)) return { conversationId, logPath: nested };
      const direct = path.join(dir, conversationId, 'transcript.jsonl');
      if (fs.existsSync(direct)) return { conversationId, logPath: direct };
    }
    return null;
  }

  let best = null;
  for (const dir of dirs) {
    let entries;
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const ent of entries) {
      if (!ent.isDirectory()) continue;
      const nested = path.join(dir, ent.name, '.system_generated', 'logs', 'transcript.jsonl');
      const direct = path.join(dir, ent.name, 'transcript.jsonl');
      const fp = fs.existsSync(nested) ? nested : fs.existsSync(direct) ? direct : '';
      if (!fp) continue;
      try {
        const st = fs.statSync(fp);
        if (!st.isFile() || st.size === 0) continue;
        if (!best || st.mtimeMs > best.mtimeMs) {
          best = { conversationId: ent.name, logPath: fp, mtimeMs: st.mtimeMs };
        }
      } catch {}
    }
  }
  return best;
}

function readTranscriptLines(logPath, maxBytes = 12 * 1024 * 1024) {
  try {
    const st = fs.statSync(logPath);
    if (!st.isFile() || st.size === 0) return [];
    const text =
      st.size <= maxBytes
        ? fs.readFileSync(logPath, 'utf8')
        : (() => {
            const fd = fs.openSync(logPath, 'r');
            try {
              const start = st.size - maxBytes;
              const buf = Buffer.allocUnsafe(maxBytes);
              fs.readSync(fd, buf, 0, maxBytes, start);
              const str = buf.toString('utf8');
              const nl = str.indexOf('\n');
              return nl >= 0 ? str.slice(nl + 1) : str;
            } finally {
              fs.closeSync(fd);
            }
          })();
    return text.split(/\r?\n/).filter(Boolean);
  } catch {
    return [];
  }
}

/**
 * 创建带防抖缓存、超时保护与 `transcript.jsonl` 自动回退的 LS 上下文构成与轨迹检查器。
 * @param {{
 *   daemonDir?: string,
 *   resolveBrainDirs?: () => string[],
 *   brainDirs?: string[],
 *   disableNetwork?: boolean,
 *   timeoutMs?: number,
 *   cacheTtlMs?: number,
 *   discoverHub?: (dir: string) => any,
 *   rpcTransport?: {
 *     streamContextWindowUsage?: (hub: any, convId: string, timeoutMs: number) => Promise<any>,
 *     getTokenBase?: (hub: any, timeoutMs: number) => Promise<any>,
 *     getCascadeTrajectory?: (hub: any, convId: string, timeoutMs: number) => Promise<any>,
 *     getAllCascadeTrajectories?: (hub: any, timeoutMs: number) => Promise<any>,
 *   },
 * }} [options]
 */
export function createLsContextInspector(options = {}) {
  const daemonDir = options.daemonDir || path.join(os.homedir(), '.gemini', 'antigravity', 'daemon');
  const disableNetwork = options.disableNetwork === true;
  const timeoutMs = Math.max(300, Math.min(10_000, Number(options.timeoutMs) || 2200));
  const cacheTtlMs = Math.max(0, Number(options.cacheTtlMs ?? 5000));
  const discoverHubFn = typeof options.discoverHub === 'function' ? options.discoverHub : discoverLiveHubDaemon;
  const resolveBrainDirs =
    typeof options.resolveBrainDirs === 'function'
      ? options.resolveBrainDirs
      : () =>
          Array.isArray(options.brainDirs)
            ? options.brainDirs
            : [path.join(os.homedir(), '.gemini', 'antigravity', 'brain')];

  const cache = new Map();
  const inflight = new Map();

  async function callUnary(hub, method, body) {
    const reqPath = `${LS_SERVICE_PREFIX}${method}`;
    const headers = {
      'x-codeium-csrf-token': hub.csrfToken,
      'Connect-Protocol-Version': '1',
    };
    let res = null;
    if (hub.httpPort) {
      res = await postJson({ port: hub.httpPort, reqPath, headers, body, useHttps: false, timeoutMs });
    }
    if (!res && hub.httpsPort) {
      res = await postJson({ port: hub.httpsPort, reqPath, headers, body, useHttps: true, timeoutMs });
    }
    return res;
  }

  async function callStream(hub, conversationId) {
    let res = null;
    if (hub.httpPort) {
      res = await readStreamAgentStateFirstFrame({
        port: hub.httpPort,
        csrfToken: hub.csrfToken,
        conversationId,
        useHttps: false,
        timeoutMs,
      });
    }
    if (!res && hub.httpsPort) {
      res = await readStreamAgentStateFirstFrame({
        port: hub.httpsPort,
        csrfToken: hub.csrfToken,
        conversationId,
        useHttps: true,
        timeoutMs,
      });
    }
    return res;
  }

  const transport = {
    streamContextWindowUsage:
      options.rpcTransport?.streamContextWindowUsage ||
      ((hub, convId) => callStream(hub, convId)),
    getTokenBase:
      options.rpcTransport?.getTokenBase ||
      ((hub) => callUnary(hub, 'GetTokenBase', {})),
    getCascadeTrajectory:
      options.rpcTransport?.getCascadeTrajectory ||
      ((hub, convId) => callUnary(hub, 'GetCascadeTrajectory', { cascadeId: convId })),
    getAllCascadeTrajectories:
      options.rpcTransport?.getAllCascadeTrajectories ||
      ((hub) => callUnary(hub, 'GetAllCascadeTrajectories', { excludeSubtrajectories: false })),
  };

  function pickLatestSummaryConvId(summaries) {
    if (!summaries || typeof summaries !== 'object') return '';
    let bestId = '';
    let bestTs = -1;
    for (const [id, info] of Object.entries(summaries)) {
      if (!id || !info || typeof info !== 'object') continue;
      const ts = info.lastModifiedTime ? Date.parse(info.lastModifiedTime) : 0;
      if (Number.isFinite(ts) && ts > bestTs) {
        bestTs = ts;
        bestId = id;
      } else if (!bestId) {
        bestId = id;
      }
    }
    return bestId;
  }

  async function runInspect(conversationId) {
    const requestedConvId = String(conversationId || '').trim();
    const brainDirs = resolveBrainDirs();
    const hub = disableNetwork ? null : discoverHubFn(daemonDir);

    let targetConvId = requestedConvId;
    if (!targetConvId) {
      const diskMatch = findTranscriptPathForConversation(brainDirs, '');
      if (diskMatch?.conversationId) targetConvId = diskMatch.conversationId;
    }

    let lsSummaries = null;
    if (!targetConvId && hub) {
      lsSummaries = await transport.getAllCascadeTrajectories(hub, timeoutMs).catch(() => null);
      targetConvId = pickLatestSummaryConvId(lsSummaries?.trajectorySummaries);
    }

    const diskEntry = findTranscriptPathForConversation(brainDirs, targetConvId);
    const diskFallback = diskEntry
      ? parseTranscriptFallbackAnalysis(readTranscriptLines(diskEntry.logPath))
      : parseTranscriptFallbackAnalysis([]);

    let rawStream = null;
    let rawTokenBase = null;
    let rawTrajectory = null;

    if (hub) {
      const [streamRes, tokenBaseRes, trajRes] = await Promise.allSettled([
        targetConvId ? transport.streamContextWindowUsage(hub, targetConvId, timeoutMs) : Promise.resolve(null),
        transport.getTokenBase(hub, timeoutMs),
        targetConvId ? transport.getCascadeTrajectory(hub, targetConvId, timeoutMs) : Promise.resolve(null),
      ]);
      rawStream = streamRes.status === 'fulfilled' ? streamRes.value : null;
      rawTokenBase = tokenBaseRes.status === 'fulfilled' ? tokenBaseRes.value : null;
      rawTrajectory = trajRes.status === 'fulfilled' ? trajRes.value : null;
    }

    const parsedComposition = parseStreamAgentStateUsage(rawStream);
    const parsedDrilldowns = parseTokenBaseDrilldowns(rawTokenBase);
    const parsedTrajectory = parseCascadeTrajectoryAnalysis(rawTrajectory, {
      modelHint: diskFallback.model,
    });

    const activeTrajectory = parsedTrajectory || diskFallback.trend;
    const compactionCount = parsedTrajectory ? parsedTrajectory.compactionCount : diskFallback.compactionCount;
    const latestMetrics = parsedTrajectory ? parsedTrajectory.latestMetrics : diskFallback.latestMetrics;

    let baseComp = parsedComposition || diskFallback.composition;
    const usedTokens =
      parsedComposition?.usedTokens ??
      (latestMetrics?.promptTokens > 0 ? latestMetrics.promptTokens : diskFallback.usedTokens);
    const maxTokens =
      parsedComposition?.maxTokens ??
      latestMetrics?.maxTokens ??
      diskFallback.maxTokens ??
      resolveModelContextWindow(parsedTrajectory?.model || diskFallback.model);
    const remainingTokens = maxTokens > 0 ? Math.max(0, maxTokens - usedTokens) : 0;

    // 合并 GetTokenBase 明细至 9 类分组（存在 LS 实时分布时保留其严格守恒分布，仅挂接明细）
    const drillMap = parsedDrilldowns?.byGroup || {};
    const mergedGroups = baseComp.groups.map((g) => {
      const drill = drillMap[g.id] || null;
      const tokens = parsedComposition ? g.tokens : (g.tokens > 0 ? g.tokens : (drill?.tokens || 0));
      return {
        ...g,
        tokens,
        itemCount: drill ? drill.count : 0,
        items: drill ? drill.items : [],
      };
    });

    // 若 LS 未返回 StreamAgentStateUpdates，保证 finalUsedTokens 严格等于 9 类合并之和
    let finalUsedTokens = baseComp.usedTokens;
    if (!parsedComposition) {
      finalUsedTokens = mergedGroups.reduce((s, g) => s + g.tokens, 0);
    }
    const finalGroups = mergedGroups.map((g) => ({
      ...g,
      pct: finalUsedTokens > 0 ? Math.round((g.tokens / finalUsedTokens) * 1000) / 10 : 0,
      windowPct: maxTokens > 0 ? Math.round((g.tokens / maxTokens) * 1000) / 10 : 0,
    }));

    const lsConnected = Boolean(hub && (parsedComposition || parsedDrilldowns || parsedTrajectory));
    const source =
      parsedComposition && parsedTrajectory
        ? 'ls-rpc'
        : lsConnected
          ? 'hybrid'
          : 'transcript-fallback';

    const compSummary = {};
    for (const g of finalGroups) {
      compSummary[g.id] = { tokens: g.tokens, pct: g.pct };
    }

    return {
      ok: true,
      conversationId: targetConvId,
      model: parsedTrajectory?.model || diskFallback.model || '',
      source,
      lsConnected,
      fetchedAt: new Date().toISOString(),
      usedTokens: finalUsedTokens,
      maxTokens,
      remainingTokens: maxTokens > 0 ? Math.max(0, maxTokens - finalUsedTokens) : remainingTokens,
      compactionCount,
      composition: {
        available: finalUsedTokens > 0 || finalGroups.some((g) => g.items.length > 0),
        estimated: !parsedComposition,
        source: parsedComposition ? 'StreamAgentStateUpdates' : 'transcript-fallback',
        usedTokens: finalUsedTokens,
        maxTokens,
        remainingTokens: maxTokens > 0 ? Math.max(0, maxTokens - finalUsedTokens) : remainingTokens,
        groups: finalGroups,
        drilldowns: parsedDrilldowns?.list || [],
        summary: compSummary,
      },
      trend: {
        totalRequests: activeTrajectory.totalRequests ?? (activeTrajectory.points?.length || 0),
        totalCompactions: compactionCount,
        points: Array.isArray(activeTrajectory.points) ? activeTrajectory.points : [],
        compactions: Array.isArray(activeTrajectory.compactions) ? activeTrajectory.compactions : [],
      },
      latestMetrics,
    };
  }

  /**
   * 异步获取完整上下文构成与轨迹透视数据（带防抖缓存与并发合流）。
   * @param {{ conversationId?: string, forceRefresh?: boolean }} [params]
   */
  async function inspectContext(params = {}) {
    const convId = String(params.conversationId || '').trim();
    const forceRefresh = params.forceRefresh === true;
    const cacheKey = convId || '__latest__';
    const now = Date.now();

    if (!forceRefresh && cacheTtlMs > 0) {
      const hit = cache.get(cacheKey);
      if (hit && now - hit.cachedAt < cacheTtlMs) {
        return hit.data;
      }
    }

    if (inflight.has(cacheKey)) {
      return inflight.get(cacheKey);
    }

    const promise = (async () => {
      try {
        const data = await runInspect(convId);
        cache.set(cacheKey, { cachedAt: Date.now(), data });
        if (data.conversationId && data.conversationId !== cacheKey) {
          cache.set(data.conversationId, { cachedAt: Date.now(), data });
        }
        return data;
      } finally {
        inflight.delete(cacheKey);
      }
    })();

    inflight.set(cacheKey, promise);
    return promise;
  }

  /**
   * 同步读取缓存摘要并按需后台触发非阻塞刷新（用于 `/api/telemetry/overview` 透出摘要而不卡主循环）。
   * @param {string} [conversationId]
   */
  function getOverviewSummary(conversationId = '') {
    const convId = String(conversationId || '').trim();
    const cacheKey = convId || '__latest__';
    const hit = cache.get(cacheKey) || cache.get('__latest__');
    const now = Date.now();
    if (!hit || (cacheTtlMs > 0 && now - hit.cachedAt >= cacheTtlMs)) {
      void inspectContext({ conversationId: convId }).catch(() => {});
    }
    if (!hit) return null;
    const d = hit.data;
    return {
      conversationId: d.conversationId,
      source: d.source,
      lsConnected: d.lsConnected,
      compactionCount: d.compactionCount,
      usedTokens: d.usedTokens,
      maxTokens: d.maxTokens,
      remainingTokens: d.remainingTokens,
      groups: d.composition.groups.map((g) => ({
        id: g.id,
        label: g.label,
        tokens: g.tokens,
        pct: g.pct,
      })),
      latestMetrics: d.latestMetrics,
      fetchedAt: d.fetchedAt,
    };
  }

  function clearCache() {
    cache.clear();
  }

  return {
    inspectContext,
    getOverviewSummary,
    clearCache,
  };
}
