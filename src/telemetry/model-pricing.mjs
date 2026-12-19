/**
 * @file 主流模型官方参考定价表与等效 USD 算力换算纯函数模块（零外部依赖）。
 * 1. 覆盖 Gemini 4 (Neon / Hydrogen / Carbon)、Gemini 2.5 Pro / Flash、Claude Opus / Sonnet / Haiku、
 *    GPT-6.2 / GPT-5 / GPT-4o / o3 / o4 / Codex 等常见模型标识及前缀/模糊匹配兜底；
 * 2. 提供纯函数 `resolveModelPricing`、`estimateTokenCostUsd`、`estimateWeeklyQuotaUsdValue`；
 * 3. 提供模型名与 Thinking 档位规范化拆解辅助函数，供后端聚合与单测复用。
 */

/**
 * 归一化模型定价条目（单位：USD / 1M tokens）。
 * @type {ReadonlyArray<{
 *   key: string,
 *   displayName: string,
 *   input: number,
 *   cacheRead: number,
 *   cacheWrite: number,
 *   output: number,
 *   prefixes?: string[],
 *   patterns?: RegExp[],
 * }>}
 */
export const MODEL_PRICING_CATALOG = Object.freeze([
  // Gemini 4 / Antigravity 原生模型族
  {
    key: 'gemini-4-neon',
    displayName: 'Gemini 4 Neon',
    input: 2.0,
    cacheRead: 0.2,
    cacheWrite: 2.5,
    output: 12.0,
    prefixes: ['gemini-4-neon', 'gemini-4-pro', 'gemini-3.1-pro', 'gemini-3-pro', 'neon'],
    patterns: [/\bgemini[-_.\s]?4[-_.\s]?neon\b/i, /\bgemini[-_.\s]?4[-_.\s]?pro\b/i, /\bneon\b/i],
  },
  {
    key: 'gemini-4-hydrogen',
    displayName: 'Gemini 4 Hydrogen',
    input: 0.3,
    cacheRead: 0.03,
    cacheWrite: 0.38,
    output: 2.5,
    prefixes: ['gemini-4-hydrogen', 'gemini-4-flash', 'gemini-3-flash', 'hydrogen'],
    patterns: [/\bgemini[-_.\s]?4[-_.\s]?hydrogen\b/i, /\bgemini[-_.\s]?4[-_.\s]?flash\b/i, /\bhydrogen\b/i],
  },
  {
    key: 'gemini-4-carbon',
    displayName: 'Gemini 4 Carbon',
    input: 3.5,
    cacheRead: 0.35,
    cacheWrite: 4.38,
    output: 18.0,
    prefixes: ['gemini-4-carbon', 'gemini-4-ultra', 'gemini-4-argon', 'carbon', 'argon'],
    patterns: [/\bgemini[-_.\s]?4[-_.\s]?carbon\b/i, /\bgemini[-_.\s]?4[-_.\s]?ultra\b/i, /\bcarbon\b/i, /\bargon\b/i],
  },
  // Gemini Helium 暂沿用 Gemini 4 Neon 同档参考基准费率（无本地官方独立价目时保守对齐主流旗舰档）
  {
    key: 'gemini-4-helium',
    displayName: 'Gemini Helium',
    input: 2.0,
    cacheRead: 0.2,
    cacheWrite: 2.5,
    output: 12.0,
    prefixes: ['gemini-helium', 'gemini-4-helium', 'helium'],
    patterns: [/\bgemini[-_.\s]?(?:4[-_.\s]?)?helium\b/i, /\bhelium\b/i],
  },

  // Gemini 2.5 / 2.0 系列
  {
    key: 'gemini-2.5-pro',
    displayName: 'Gemini 2.5 Pro',
    input: 1.25,
    cacheRead: 0.31,
    cacheWrite: 1.625,
    output: 10.0,
    prefixes: ['gemini-2.5-pro', 'gemini-2-5-pro'],
    patterns: [/\bgemini[-_.\s]?2\.?5[-_.\s]?pro\b/i],
  },
  {
    key: 'gemini-2.5-flash-lite',
    displayName: 'Gemini 2.5 Flash-Lite',
    input: 0.1,
    cacheRead: 0.025,
    cacheWrite: 0.125,
    output: 0.4,
    prefixes: ['gemini-2.5-flash-lite', 'gemini-2-5-flash-lite', 'gemini-2.0-flash'],
    patterns: [/\bgemini[-_.\s]?2\.?5[-_.\s]?flash[-_.\s]?lite\b/i, /\bgemini[-_.\s]?2\.?0[-_.\s]?flash\b/i],
  },
  {
    key: 'gemini-2.5-flash',
    displayName: 'Gemini 2.5 Flash',
    input: 0.3,
    cacheRead: 0.075,
    cacheWrite: 0.383,
    output: 2.5,
    prefixes: ['gemini-2.5-flash', 'gemini-2-5-flash'],
    patterns: [/\bgemini[-_.\s]?2\.?5[-_.\s]?flash\b/i],
  },

  // Claude 系列（5.5 暂沿用 4.5 官方定价基线，独立拆分条目以便区分展示与后续调价）
  {
    key: 'claude-opus-5-5',
    displayName: 'Claude Opus 5.5',
    input: 5.0,
    cacheRead: 0.5,
    cacheWrite: 6.25,
    output: 25.0,
    prefixes: ['claude-opus-5-5', 'claude-opus-5.5', 'claude-opus-5', 'claude-5-5-opus', 'claude-5-opus'],
    patterns: [/\bclaude[-_.\s]?(?:opus[-_.\s]?5(?:[._-]5)?|5(?:[._-]5)?[-_.\s]?opus)\b/i],
  },
  {
    key: 'claude-opus-4-5',
    displayName: 'Claude Opus 4.5',
    input: 5.0,
    cacheRead: 0.5,
    cacheWrite: 6.25,
    output: 25.0,
    prefixes: ['claude-opus-4-5', 'claude-opus-4.5', 'claude-opus-4-6', 'claude-opus-4.6', 'claude-4-5-opus'],
    patterns: [/\bclaude[-_.\s]?(?:opus[-_.\s]?(?:4[._-]5|4[._-]6)|(?:4[._-]5|4[._-]6)[-_.\s]?opus)\b/i],
  },
  {
    key: 'claude-opus-4',
    displayName: 'Claude Opus 4',
    input: 15.0,
    cacheRead: 1.5,
    cacheWrite: 18.75,
    output: 75.0,
    prefixes: ['claude-opus-4', 'claude-4-opus', 'claude-3-opus'],
    patterns: [/\bclaude[-_.\s]?(?:opus[-_.\s]?[34]|(?:3|4)[-_.\s]?opus)\b/i, /\bopus\b/i],
  },
  {
    key: 'claude-sonnet-5-5',
    displayName: 'Claude Sonnet 5.5',
    input: 3.0,
    cacheRead: 0.3,
    cacheWrite: 3.75,
    output: 15.0,
    prefixes: ['claude-sonnet-5-5', 'claude-sonnet-5.5', 'claude-sonnet-5', 'claude-5-5-sonnet', 'claude-5-sonnet'],
    patterns: [/\bclaude[-_.\s]?(?:sonnet[-_.\s]?5(?:[._-]5)?|5(?:[._-]5)?[-_.\s]?sonnet)\b/i],
  },
  {
    key: 'claude-sonnet-4-5',
    displayName: 'Claude Sonnet 4.5',
    input: 3.0,
    cacheRead: 0.3,
    cacheWrite: 3.75,
    output: 15.0,
    prefixes: [
      'claude-sonnet-4-5',
      'claude-sonnet-4.5',
      'claude-sonnet-4',
      'claude-4-5-sonnet',
      'claude-4-sonnet',
      'claude-3-7-sonnet',
      'claude-3.7-sonnet',
      'claude-3-5-sonnet',
      'claude-3.5-sonnet',
      'claude-sonnet',
    ],
    patterns: [/\bclaude[-_.\s]?.*sonnet\b/i, /\bsonnet\b/i],
  },
  {
    key: 'claude-haiku-4-5',
    displayName: 'Claude Haiku 4.5',
    input: 1.0,
    cacheRead: 0.1,
    cacheWrite: 1.25,
    output: 5.0,
    prefixes: ['claude-haiku-4-5', 'claude-haiku-4.5', 'claude-haiku-4', 'claude-haiku'],
    patterns: [/\bclaude[-_.\s]?.*haiku\b/i, /\bhaiku\b/i],
  },

  // GPT / o-series / Codex 系列
  {
    key: 'gpt-6.2-astra',
    displayName: 'GPT-6.2 Astra',
    input: 5.0,
    cacheRead: 0.5,
    cacheWrite: 5.0,
    output: 25.0,
    prefixes: ['gpt-6.2-astra', 'gpt-6-astra', 'astra'],
    patterns: [/\bgpt[-_.\s]?6(?:\.2)?[-_.\s]?astra\b/i, /\bastra\b/i],
  },
  {
    key: 'gpt-6.2-sol',
    displayName: 'GPT-6.2 Sol',
    input: 2.5,
    cacheRead: 0.25,
    cacheWrite: 2.5,
    output: 15.0,
    prefixes: ['gpt-6.2-sol', 'gpt-6.2', 'gpt-6-sol', 'gpt-6', 'sol', 'codex'],
    patterns: [/\bgpt[-_.\s]?6(?:\.\d+)?\b/i, /\bsol\b/i, /\bcodex\b/i],
  },
  {
    key: 'gpt-5-mini',
    displayName: 'GPT-5 mini',
    input: 0.25,
    cacheRead: 0.025,
    cacheWrite: 0.25,
    output: 2.0,
    prefixes: ['gpt-5-mini', 'gpt-5.1-mini', 'gpt-5.2-mini'],
    patterns: [/\bgpt[-_.\s]?5(?:\.\d+)?[-_.\s]?mini\b/i],
  },
  {
    key: 'gpt-5-nano',
    displayName: 'GPT-5 nano',
    input: 0.05,
    cacheRead: 0.005,
    cacheWrite: 0.05,
    output: 0.4,
    prefixes: ['gpt-5-nano'],
    patterns: [/\bgpt[-_.\s]?5(?:\.\d+)?[-_.\s]?nano\b/i],
  },
  {
    key: 'gpt-5',
    displayName: 'GPT-5',
    input: 1.25,
    cacheRead: 0.125,
    cacheWrite: 1.25,
    output: 10.0,
    prefixes: ['gpt-5', 'gpt-5.1', 'gpt-5.2', 'gpt-5.3', 'gpt-5.4'],
    patterns: [/\bgpt[-_.\s]?5(?:\.\d+)?\b/i],
  },
  {
    key: 'gpt-4o-mini',
    displayName: 'GPT-4o mini',
    input: 0.15,
    cacheRead: 0.075,
    cacheWrite: 0.15,
    output: 0.6,
    prefixes: ['gpt-4o-mini'],
    patterns: [/\bgpt[-_.\s]?4o[-_.\s]?mini\b/i],
  },
  {
    key: 'gpt-4o',
    displayName: 'GPT-4o',
    input: 2.5,
    cacheRead: 1.25,
    cacheWrite: 2.5,
    output: 10.0,
    prefixes: ['gpt-4o', 'gpt-4.1'],
    patterns: [/\bgpt[-_.\s]?4o\b/i, /\bgpt[-_.\s]?4\.1\b/i],
  },
  {
    key: 'o3-pro',
    displayName: 'o3-pro',
    input: 20.0,
    cacheRead: 5.0,
    cacheWrite: 20.0,
    output: 80.0,
    prefixes: ['o3-pro'],
    patterns: [/\bo3[-_.\s]?pro\b/i],
  },
  {
    key: 'o3-mini',
    displayName: 'o3-mini / o4-mini',
    input: 1.1,
    cacheRead: 0.55,
    cacheWrite: 1.1,
    output: 4.4,
    prefixes: ['o3-mini', 'o4-mini'],
    patterns: [/\bo[34][-_.\s]?mini\b/i],
  },
  {
    key: 'o3',
    displayName: 'o3',
    input: 2.0,
    cacheRead: 0.5,
    cacheWrite: 2.0,
    output: 8.0,
    prefixes: ['o3', 'o4'],
    patterns: [/\bo3\b/i, /\bo4\b/i],
  },
  {
    key: 'o1',
    displayName: 'o1',
    input: 15.0,
    cacheRead: 7.5,
    cacheWrite: 15.0,
    output: 60.0,
    prefixes: ['o1'],
    patterns: [/\bo1\b/i],
  },
]);

export const DEFAULT_MODEL_PRICING = Object.freeze({
  key: 'default',
  displayName: 'Default Reference',
  input: 1.25,
  cacheRead: 0.125,
  cacheWrite: 1.25,
  output: 10.0,
});

const EFFORT_NORMALIZE_MAP = Object.freeze({
  minimal: 'minimal',
  min: 'minimal',
  low: 'low',
  medium: 'medium',
  med: 'medium',
  standard: 'medium',
  high: 'high',
  xhigh: 'xhigh',
  'x-high': 'xhigh',
  extrahigh: 'xhigh',
  'extra-high': 'xhigh',
  max: 'max',
  maximum: 'max',
  none: 'none',
  off: 'none',
  default: 'default',
});

/**
 * 归一化思考档位字符串。
 * @param {string} [raw]
 * @returns {string}
 */
export function normalizeThinkingLevel(raw = '') {
  const s = String(raw || '').trim().toLowerCase().replace(/\s+/g, '-');
  if (!s) return '';
  if (EFFORT_NORMALIZE_MAP[s]) return EFFORT_NORMALIZE_MAP[s];
  if (s === '极高' || s === '超高') return 'xhigh';
  if (s === '最高' || s === '满血') return 'max';
  if (s === '高' || s === '深度') return 'high';
  if (s === '中' || s === '均衡') return 'medium';
  if (s === '低' || s === '轻量') return 'low';
  if (s === '极低') return 'minimal';
  return '';
}

/**
 * 拆分原始模型名中的推理强度后缀（如 `gemini-4-neon-high`、`Claude Sonnet 4.5 (High)`），
 * 返回洁净基础模型标识与识别出的思考档位（保留 `-mini`/`-nano` 等模型本体后缀）。
 * @param {string} [rawModelId]
 * @param {string} [explicitThinkingLevel]
 * @returns {{ modelId: string, thinkingLevel: string }}
 */
export function splitModelAndThinkingLevel(rawModelId = '', explicitThinkingLevel = '') {
  const raw = String(rawModelId || '').trim();
  let modelId = raw;
  let inferredLevel = '';

  if (modelId) {
    // 1. 剥离尾部括号档位如 "Gemini 4 Neon (High)" / "(Extra High)"
    const parenMatch = modelId.match(/\s*\((minimal|low|medium|med|high|xhigh|x-high|extra\s*high|max)\)\s*$/i);
    if (parenMatch) {
      inferredLevel = normalizeThinkingLevel(parenMatch[1]);
      modelId = modelId.slice(0, parenMatch.index).trim();
    } else {
      // 2. 剥离尾部连字符/空格档位如 "gemini-4-neon-high" / "gpt-6.2-sol-xhigh"（绝不误剥 -mini）
      const suffixMatch = modelId.match(/(?:[-_\s]+)(extra[-_\s]?high|x-high|xhigh|minimal|low|medium|high|max)$/i);
      if (suffixMatch) {
        inferredLevel = normalizeThinkingLevel(suffixMatch[1]);
        modelId = modelId.slice(0, suffixMatch.index).trim();
      }
    }
  }

  const normalizedExplicit = normalizeThinkingLevel(explicitThinkingLevel);
  const thinkingLevel = normalizedExplicit || inferredLevel || 'default';
  return {
    modelId: modelId || raw || 'unknown',
    thinkingLevel,
  };
}

/**
 * 解析模型标识并匹配官方参考单价（USD / 1M tokens）。
 * 支持精确键、前缀匹配与家族关键字模糊匹配兜底；未知模型返回安全默认单价，永不抛异常。
 * @param {string} [modelId]
 * @returns {{
 *   modelKey: string,
 *   displayName: string,
 *   input: number,
 *   cacheRead: number,
 *   cacheWrite: number,
 *   output: number,
 *   matchedBy: 'exact'|'prefix'|'fuzzy'|'fallback',
 * }}
 */
export function resolveModelPricing(modelId = '') {
  const { modelId: baseId } = splitModelAndThinkingLevel(modelId);
  const clean = String(baseId || '')
    .trim()
    .toLowerCase()
    .replace(/^models\//, '')
    .replace(/^google\//, '')
    .replace(/^anthropic\//, '')
    .replace(/^openai\//, '')
    .replace(/\s+/g, '-');

  if (!clean || clean === 'unknown') {
    return {
      modelKey: DEFAULT_MODEL_PRICING.key,
      displayName: DEFAULT_MODEL_PRICING.displayName,
      input: DEFAULT_MODEL_PRICING.input,
      cacheRead: DEFAULT_MODEL_PRICING.cacheRead,
      cacheWrite: DEFAULT_MODEL_PRICING.cacheWrite,
      output: DEFAULT_MODEL_PRICING.output,
      matchedBy: 'fallback',
    };
  }

  // 1. 精确键或精确前缀匹配
  for (let i = 0; i < MODEL_PRICING_CATALOG.length; i += 1) {
    const entry = MODEL_PRICING_CATALOG[i];
    if (entry.key === clean) {
      return {
        modelKey: entry.key,
        displayName: entry.displayName,
        input: entry.input,
        cacheRead: entry.cacheRead,
        cacheWrite: entry.cacheWrite,
        output: entry.output,
        matchedBy: 'exact',
      };
    }
    const prefixes = entry.prefixes || [];
    for (let p = 0; p < prefixes.length; p += 1) {
      const pref = prefixes[p];
      if (clean === pref || clean.startsWith(`${pref}-`) || clean.startsWith(`${pref}_`) || clean.startsWith(`${pref}.`) || clean.startsWith(`${pref}:`)) {
        return {
          modelKey: entry.key,
          displayName: entry.displayName,
          input: entry.input,
          cacheRead: entry.cacheRead,
          cacheWrite: entry.cacheWrite,
          output: entry.output,
          matchedBy: clean === pref ? 'exact' : 'prefix',
        };
      }
    }
  }

  // 2. 正则模糊匹配（兼容版本号、别名、空格写法）
  for (let i = 0; i < MODEL_PRICING_CATALOG.length; i += 1) {
    const entry = MODEL_PRICING_CATALOG[i];
    const patterns = entry.patterns || [];
    for (let r = 0; r < patterns.length; r += 1) {
      if (patterns[r].test(clean) || patterns[r].test(String(modelId || ''))) {
        return {
          modelKey: entry.key,
          displayName: entry.displayName,
          input: entry.input,
          cacheRead: entry.cacheRead,
          cacheWrite: entry.cacheWrite,
          output: entry.output,
          matchedBy: 'fuzzy',
        };
      }
    }
  }

  // 3. 广义家族兜底（如未知版本号 gemini-* / claude-* / gpt-*）
  if (/gemini/i.test(clean)) {
    const fallbackGemini = /flash|lite/i.test(clean)
      ? MODEL_PRICING_CATALOG.find((e) => e.key === 'gemini-2.5-flash')
      : MODEL_PRICING_CATALOG.find((e) => e.key === 'gemini-2.5-pro');
    if (fallbackGemini) {
      return {
        modelKey: fallbackGemini.key,
        displayName: fallbackGemini.displayName,
        input: fallbackGemini.input,
        cacheRead: fallbackGemini.cacheRead,
        cacheWrite: fallbackGemini.cacheWrite,
        output: fallbackGemini.output,
        matchedBy: 'fuzzy',
      };
    }
  }
  if (/claude/i.test(clean)) {
    const fallbackClaude = MODEL_PRICING_CATALOG.find((e) => e.key === 'claude-sonnet-4-5');
    if (fallbackClaude) {
      return {
        modelKey: fallbackClaude.key,
        displayName: fallbackClaude.displayName,
        input: fallbackClaude.input,
        cacheRead: fallbackClaude.cacheRead,
        cacheWrite: fallbackClaude.cacheWrite,
        output: fallbackClaude.output,
        matchedBy: 'fuzzy',
      };
    }
  }
  if (/gpt/i.test(clean)) {
    const fallbackGpt = MODEL_PRICING_CATALOG.find((e) => e.key === 'gpt-5');
    if (fallbackGpt) {
      return {
        modelKey: fallbackGpt.key,
        displayName: fallbackGpt.displayName,
        input: fallbackGpt.input,
        cacheRead: fallbackGpt.cacheRead,
        cacheWrite: fallbackGpt.cacheWrite,
        output: fallbackGpt.output,
        matchedBy: 'fuzzy',
      };
    }
  }

  return {
    modelKey: DEFAULT_MODEL_PRICING.key,
    displayName: DEFAULT_MODEL_PRICING.displayName,
    input: DEFAULT_MODEL_PRICING.input,
    cacheRead: DEFAULT_MODEL_PRICING.cacheRead,
    cacheWrite: DEFAULT_MODEL_PRICING.cacheWrite,
    output: DEFAULT_MODEL_PRICING.output,
    matchedBy: 'fallback',
  };
}

function clampNonNegNumber(val) {
  if (val === null || val === undefined || val === '' || typeof val === 'boolean') return 0;
  const n = Number(val);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return n;
}

/**
 * 计算单次或累计 Token 消耗的等效 USD 金额（非负有限浮点数，保留 6 位小数精度且保持单调性）。
 * @param {{
 *   modelId?: string,
 *   uncachedInput?: number,
 *   cacheRead?: number,
 *   cacheWrite?: number,
 *   output?: number,
 * }} [params]
 * @returns {number}
 */
export function estimateTokenCostUsd({
  modelId = '',
  uncachedInput = 0,
  cacheRead = 0,
  cacheWrite = 0,
  output = 0,
} = {}) {
  const pricing = resolveModelPricing(modelId);
  const inTok = clampNonNegNumber(uncachedInput);
  const readTok = clampNonNegNumber(cacheRead);
  const writeTok = clampNonNegNumber(cacheWrite);
  const outTok = clampNonNegNumber(output);

  const usd =
    (inTok * pricing.input +
      readTok * pricing.cacheRead +
      writeTok * pricing.cacheWrite +
      outTok * pricing.output) /
    1_000_000;

  if (!Number.isFinite(usd) || usd <= 0) return 0;
  return Math.round(usd * 1_000_000) / 1_000_000;
}

/**
 * 基于周周期窗口已用 Token、周额度已消耗比例（0..1）及加权百万 Token 单价，估算整周额度的等效美元价值（USD）。
 * 任一输入非正或不可用时安全返回 0。
 * @param {{
 *   weeklyTokensInWindow?: number,
 *   weeklyUsedRatio?: number,
 *   weightedUsdPerMillion?: number,
 * }} [params]
 * @returns {number}
 */
export function estimateWeeklyQuotaUsdValue({
  weeklyTokensInWindow = 0,
  weeklyUsedRatio = 0,
  weightedUsdPerMillion = 0,
} = {}) {
  const tokens = clampNonNegNumber(weeklyTokensInWindow);
  const rawRatio = clampNonNegNumber(weeklyUsedRatio);
  const usdPerM = clampNonNegNumber(weightedUsdPerMillion);
  if (tokens <= 0 || rawRatio <= 0 || usdPerM <= 0) return 0;

  const safeRatio = Math.min(1, rawRatio);
  const estimatedFullTokens = tokens / safeRatio;
  const usd = (estimatedFullTokens / 1_000_000) * usdPerM;
  if (!Number.isFinite(usd) || usd <= 0) return 0;
  return Math.round(usd * 10_000) / 10_000;
}
