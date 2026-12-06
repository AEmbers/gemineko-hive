/**
 * @file 桌面端 Antigravity 主窗口 ask_question 卡片 DOM 自动化驱动与纯函数匹配引擎
 * 零外部依赖：Node.js 单测与属性测试可直接 import，同时通过 buildHostAskQuestionDriverSnippet()
 * 单源内联注入至 Antigravity 主窗口渲染进程，避免双份重复实现。
 */

/**
 * 规范化选项文本：剥离快捷键徽标（如 A / B / 1 / 2）及多余空白，用于稳定匹配。
 * @param {string} rawText
 * @param {string} [badgeText='']
 * @returns {string}
 */
export function normalizeAskOptionText(rawText, badgeText = '') {
  let text = String(rawText || '').replace(/\s+/g, ' ').trim();
  const badge = String(badgeText || '').replace(/\s+/g, ' ').trim();
  if (badge) {
    const escaped = badge.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const prefixRe = new RegExp(`^${escaped}(?:\\s*[.):：、-]\\s*|\\s+)`, 'i');
    if (prefixRe.test(text)) {
      text = text.replace(prefixRe, '').trim();
    } else if (text.toLowerCase().startsWith(badge.toLowerCase()) && text.length > badge.length) {
      const rest = text.slice(badge.length);
      if (/^[\s.):：、-]/.test(rest) || /^[A-Za-z0-9]/.test(badge)) {
        text = rest.replace(/^[\s.):：、-]+/, '').trim();
      }
    }
  }
  return text.replace(/\s+/g, ' ').trim().toLowerCase();
}

/**
 * 进一步剥离 `(Recommended)` / `（推荐）` 前后缀，供次级模糊匹配使用。
 * @param {string} normalizedText
 * @returns {string}
 */
export function stripRecommendedTag(normalizedText) {
  return String(normalizedText || '')
    .replace(/^\(\s*recommended\s*\)\s*/i, '')
    .replace(/^（\s*推荐\s*）\s*/i, '')
    .replace(/\s*\(\s*recommended\s*\)$/i, '')
    .replace(/\s*（\s*推荐\s*）$/i, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * 根据单题答案（selectedLabels 优先、selectedIndices 兜底）解析命中的选项索引集合（升序去重）。
 * @param {Array<{ index?: number, text: string, badge?: string }>} optionItems
 * @param {{ selectedLabels?: string[], selectedIndices?: number[] }} answer
 * @returns {number[]}
 */
export function resolveOptionTargetIndices(optionItems, answer) {
  if (!Array.isArray(optionItems) || optionItems.length === 0 || !answer || typeof answer !== 'object') {
    return [];
  }
  const normalizedOptions = optionItems.map((item, idx) => {
    const norm = normalizeAskOptionText(item?.text || '', item?.badge || '');
    return {
      idx: Number.isInteger(item?.index) && item.index >= 0 ? item.index : idx,
      rawLower: String(item?.text || '').replace(/\s+/g, ' ').trim().toLowerCase(),
      norm,
      stripped: stripRecommendedTag(norm),
    };
  });

  const matched = new Set();
  const labels = Array.isArray(answer.selectedLabels)
    ? answer.selectedLabels.map((s) => String(s || '').trim()).filter(Boolean)
    : [];

  for (const label of labels) {
    const targetNorm = normalizeAskOptionText(label, '');
    const targetStripped = stripRecommendedTag(targetNorm);
    if (!targetNorm) continue;

    let hit = normalizedOptions.find((o) => o.norm === targetNorm || o.rawLower === targetNorm);
    if (!hit && targetStripped) {
      hit = normalizedOptions.find((o) => o.stripped === targetStripped);
    }
    if (hit) {
      matched.add(hit.idx);
    }
  }

  // 若未提供标签或部分标签未命中时，按 selectedIndices 补充/兜底
  const indices = Array.isArray(answer.selectedIndices) ? answer.selectedIndices : [];
  if (matched.size === 0 && indices.length > 0) {
    for (const rawIdx of indices) {
      const idx = Number(rawIdx);
      if (Number.isInteger(idx) && idx >= 0 && idx < optionItems.length) {
        const mapped = normalizedOptions[idx]?.idx ?? idx;
        matched.add(mapped);
      }
    }
  }

  return Array.from(matched).sort((a, b) => a - b);
}

/**
 * 计算多选模式下为达到目标选中集合所需点击的索引列表（initMask XOR targetMask），避免二次点击反选。
 * @param {number} optionCount
 * @param {number[]} initialCheckedIndices
 * @param {number[]} targetIndices
 * @returns {number[]}
 */
export function computeMultiSelectToggleIndices(optionCount, initialCheckedIndices, targetIndices) {
  const count = Math.max(0, Number.isFinite(Number(optionCount)) ? Math.trunc(Number(optionCount)) : 0);
  if (count === 0) return [];
  const initSet = new Set();
  if (Array.isArray(initialCheckedIndices)) {
    for (const raw of initialCheckedIndices) {
      const idx = Number(raw);
      if (Number.isInteger(idx) && idx >= 0 && idx < count) initSet.add(idx);
    }
  }
  const targetSet = new Set();
  if (Array.isArray(targetIndices)) {
    for (const raw of targetIndices) {
      const idx = Number(raw);
      if (Number.isInteger(idx) && idx >= 0 && idx < count) targetSet.add(idx);
    }
  }
  const toggles = [];
  for (let i = 0; i < count; i += 1) {
    if (initSet.has(i) !== targetSet.has(i)) {
      toggles.push(i);
    }
  }
  return toggles;
}

/**
 * 在主窗口 DOM 中查找当前活跃（非只读）的 ask_question 面板。
 * 与 theme-visual-stages.mjs 保持同源选择器策略。
 * @param {Document} doc
 * @returns {Element | null}
 */
export function findActiveAskQuestionPanelInDom(doc) {
  if (!doc || typeof doc.querySelector !== 'function') return null;
  const scope = doc.querySelector('[data-testid="conversation-view"]') || doc.body || doc;
  if (!scope || typeof scope.querySelectorAll !== 'function') return null;
  const box = typeof doc.getElementById === 'function' ? doc.getElementById('antigravity.agentSidePanelInputBox') : null;
  const boxBottom = box && typeof box.getBoundingClientRect === 'function' ? box.getBoundingClientRect().bottom : Infinity;

  const optSeeds = Array.from(
    scope.querySelectorAll('[data-testid="ask-question-option"], [data-testid="ask-question-writein"]'),
  );
  for (const seed of optSeeds) {
    if (seed.closest?.('[data-testid*="readonly"], #gemineko-home-stage, #gemineko-cdp-composer-dock')) continue;
    if (typeof seed.getBoundingClientRect === 'function') {
      const r = seed.getBoundingClientRect();
      if (r && r.top > boxBottom) continue;
    }
    let cur = seed.parentElement;
    let fallbackCard = null;
    while (cur && cur !== scope && cur !== doc.body && cur !== doc.documentElement) {
      if (box && typeof cur.contains === 'function' && cur.contains(box)) break;
      if (cur.matches?.('[data-testid="conversation-view"], [data-testid="autoscroll-viewport"]')) break;
      const hasHeader = Boolean(cur.querySelector?.('[data-testid="ask-question-header-text"]'));
      const cls = typeof cur.className === 'string' ? cur.className : '';
      if (hasHeader && /(?:border|rounded|shadow|card|bg-)/.test(cls)) {
        return cur;
      }
      if (hasHeader && !fallbackCard) fallbackCard = cur;
      cur = cur.parentElement;
    }
    if (fallbackCard) return fallbackCard;
    if (seed.parentElement) return seed.parentElement;
  }

  const explicit = doc.querySelector('[data-testid="question-panel"]:not([data-testid*="readonly"])');
  if (explicit) return explicit;

  const candGroups = Array.from(scope.querySelectorAll('[role="radiogroup"]'));
  for (const g of candGroups) {
    if (g.closest?.('[data-testid*="readonly"], #gemineko-home-stage, #gemineko-cdp-composer-dock')) continue;
    const btns = g.querySelectorAll?.('label[data-testid="ask-question-option"], button, [role="radio"], [role="option"]');
    if (btns && btns.length >= 2) {
      return g.closest?.('form, section, [class*="card"], [class*="border"]') || g.parentElement || g;
    }
  }
  return null;
}

/**
 * 在给定主窗口 DOM 中执行手机端下发的 ask_question 提交/跳过指令。
 * @param {Document} doc
 * @param {{ requestId?: string, conversationId?: string, action?: 'submit'|'skip', answers?: Array<object> }} payload
 * @param {{ currentConversationId?: string, win?: Window, sleepMs?: (ms: number) => Promise<void> }} [opts]
 * @returns {Promise<{ ok: boolean, error?: string, reason?: string, action: string, submitted: boolean, matchedQuestions: number }>}
 */
export async function executeAskQuestionAnswerInDom(doc, payload, opts = {}) {
  const action = payload?.action === 'skip' ? 'skip' : 'submit';
  const expectedConvId = String(payload?.conversationId || '').trim();
  const currentConvId = String(opts?.currentConversationId || '').trim();
  const win = opts?.win || (typeof window !== 'undefined' ? window : null);
  const sleep = typeof opts?.sleepMs === 'function'
    ? opts.sleepMs
    : (ms) => new Promise((r) => setTimeout(r, ms));

  if (expectedConvId && currentConvId && expectedConvId !== currentConvId) {
    return {
      ok: false,
      error: 'conversation_mismatch',
      reason: `active=${currentConvId}, expected=${expectedConvId}`,
      action,
      submitted: false,
      matchedQuestions: 0,
    };
  }

  const findActionButton = (panel, pattern, { allowTypeSubmit = false } = {}) => {
    if (!panel || typeof panel.querySelectorAll !== 'function') return null;
    const buttons = Array.from(panel.querySelectorAll('button, [role="button"]'));
    let fallbackSubmit = null;
    for (const btn of buttons) {
      if (btn.closest?.('[data-testid="ask-question-option"], [data-testid="ask-question-writein"]')) continue;
      if (btn.disabled || btn.getAttribute?.('aria-disabled') === 'true') continue;
      const txt = String(btn.textContent || btn.getAttribute?.('aria-label') || '').replace(/\s+/g, ' ').trim();
      const origTxt = String(btn.getAttribute?.('data-gk-orig') || btn.getAttribute?.('data-gk-i18n-orig') || '').replace(/\s+/g, ' ').trim();
      if (pattern.test(txt) || (origTxt && pattern.test(origTxt))) return btn;
      if (allowTypeSubmit && !fallbackSubmit) {
        const btnType = String(btn.type || btn.getAttribute?.('type') || '').toLowerCase();
        if (btnType === 'submit') fallbackSubmit = btn;
      }
    }
    return fallbackSubmit;
  };

  const setControlledInputValue = (inputEl, value) => {
    if (!inputEl) return false;
    try {
      inputEl.focus?.();
      const tag = String(inputEl.tagName || '').toUpperCase();
      if (tag === 'TEXTAREA' || tag === 'INPUT') {
        const proto = tag === 'TEXTAREA'
          ? win?.HTMLTextAreaElement?.prototype
          : win?.HTMLInputElement?.prototype;
        const setter = proto && Object.getOwnPropertyDescriptor(proto, 'value')?.set;
        if (setter) setter.call(inputEl, value);
        else inputEl.value = value;
      } else {
        inputEl.textContent = value;
      }
      const EventCtor = win?.Event || (typeof Event !== 'undefined' ? Event : null);
      if (EventCtor && typeof inputEl.dispatchEvent === 'function') {
        inputEl.dispatchEvent(new EventCtor('input', { bubbles: true }));
        inputEl.dispatchEvent(new EventCtor('change', { bubbles: true }));
      }
      return true;
    } catch {
      return false;
    }
  };

  const panel = findActiveAskQuestionPanelInDom(doc);
  if (!panel) {
    return {
      ok: false,
      error: 'ask_panel_not_found',
      reason: 'no_active_ask_question_panel',
      action,
      submitted: false,
      matchedQuestions: 0,
    };
  }

  if (action === 'skip') {
    const skipBtn = findActionButton(panel, /(?:\b(?:skip|cancel|dismiss)\b|跳过|取消|忽略)/i);
    if (!skipBtn) {
      return {
        ok: false,
        error: 'option_not_matched',
        reason: 'skip_button_not_found',
        action,
        submitted: false,
        matchedQuestions: 0,
      };
    }
    skipBtn.click();
    return {
      ok: true,
      action: 'skip',
      submitted: true,
      matchedQuestions: 0,
    };
  }

  const answers = Array.isArray(payload?.answers) ? payload.answers : [];
  if (answers.length === 0) {
    return {
      ok: false,
      error: 'option_not_matched',
      reason: 'empty_answers',
      action,
      submitted: false,
      matchedQuestions: 0,
    };
  }

  let matchedQuestions = 0;

  for (let stepIdx = 0; stepIdx < answers.length; stepIdx += 1) {
    const ans = answers[stepIdx] || {};
    const activePanel = findActiveAskQuestionPanelInDom(doc) || panel;
    let optEls = Array.from(activePanel.querySelectorAll('label[data-testid="ask-question-option"]'));
    if (optEls.length === 0) {
      optEls = Array.from(activePanel.querySelectorAll('[role="radio"], [role="option"]'))
        .filter((el) => !el.closest?.('[data-testid="ask-question-writein"]'));
    }

    const optionItems = optEls.map((el, idx) => {
      const badgeEl = el.querySelector?.('[data-testid="ask-question-shortcut-badge"]');
      const badge = String(badgeEl?.textContent || '').trim();
      const inputEl = el.querySelector?.('input[type="checkbox"], input[type="radio"]');
      const checked = Boolean(
        inputEl?.checked ||
        el.getAttribute?.('aria-checked') === 'true' ||
        el.getAttribute?.('data-state') === 'checked',
      );
      const isCheckbox = Boolean(
        inputEl?.type === 'checkbox' ||
        el.getAttribute?.('role') === 'checkbox' ||
        activePanel.querySelector?.('[aria-multiselectable="true"]'),
      );
      return {
        index: idx,
        el,
        inputEl,
        text: String(el.textContent || '').trim(),
        badge,
        checked,
        isCheckbox,
      };
    });

    const targetIndices = resolveOptionTargetIndices(optionItems, ans);
    const customText = typeof ans.customText === 'string' ? ans.customText.trim() : '';

    if (targetIndices.length === 0 && !customText) {
      return {
        ok: false,
        error: 'option_not_matched',
        reason: `question_${stepIdx}_no_option_matched`,
        action,
        submitted: false,
        matchedQuestions,
      };
    }

    const isMulti = optionItems.some((o) => o.isCheckbox) || targetIndices.length > 1;
    if (targetIndices.length > 0) {
      if (isMulti) {
        const initChecked = optionItems.filter((o) => o.checked).map((o) => o.index);
        const toClick = computeMultiSelectToggleIndices(optionItems.length, initChecked, targetIndices);
        for (const idx of toClick) {
          const item = optionItems[idx];
          if (item?.el) item.el.click();
        }
      } else {
        const item = optionItems[targetIndices[0]];
        if (item?.el && !item.checked) {
          item.el.click();
        }
      }
    }

    if (customText) {
      const writeInSeed = activePanel.querySelector('[data-testid="ask-question-writein"]');
      const writeInLabel = writeInSeed?.closest?.('label') || null;
      const writeInInput =
        (writeInSeed && /^(?:INPUT|TEXTAREA)$/i.test(String(writeInSeed.tagName || '')) ? writeInSeed : null) ||
        writeInSeed?.querySelector?.('input, textarea') ||
        writeInLabel?.querySelector?.('input, textarea') ||
        activePanel.querySelector?.('input[type="text"], textarea');
      if (!writeInInput) {
        if (targetIndices.length === 0) {
          return {
            ok: false,
            error: 'option_not_matched',
            reason: `question_${stepIdx}_writein_not_found`,
            action,
            submitted: false,
            matchedQuestions,
          };
        }
      } else {
        if (writeInLabel) writeInLabel.click();
        setControlledInputValue(writeInInput, customText);
      }
    }

    matchedQuestions += 1;

    if (stepIdx < answers.length - 1) {
      const prevHeader = String(
        activePanel.querySelector?.('[data-testid="ask-question-header-text"]')?.textContent || '',
      ).trim();
      const nextBtn = findActionButton(activePanel, /(?:\b(?:next|continue)\b|下一题|下一步|继续)/i);
      if (nextBtn) {
        nextBtn.click();
        for (let attempt = 0; attempt < 3; attempt += 1) {
          await sleep(100);
          const curPanel = findActiveAskQuestionPanelInDom(doc);
          const curHeader = String(
            curPanel?.querySelector?.('[data-testid="ask-question-header-text"]')?.textContent || '',
          ).trim();
          if (curHeader && curHeader !== prevHeader) break;
        }
      }
    }
  }

  await sleep(60);
  const finalPanel = findActiveAskQuestionPanelInDom(doc);
  if (!finalPanel) {
    // 单选场景点击选项后可能自动提交并卸载卡片
    return {
      ok: true,
      action: 'submit',
      submitted: true,
      matchedQuestions,
    };
  }

  const submitBtn = findActionButton(
    finalPanel,
    /(?:\b(?:submit|confirm|continue|done|send)\b|提交|确认|继续|完成|发送)/i,
    { allowTypeSubmit: true },
  );
  if (submitBtn) {
    submitBtn.click();
    return {
      ok: true,
      action: 'submit',
      submitted: true,
      matchedQuestions,
    };
  }

  return {
    ok: false,
    error: 'option_not_matched',
    reason: 'submit_button_not_found',
    action,
    submitted: false,
    matchedQuestions,
  };
}

/**
 * 返回可直接内联至 Antigravity 主窗口脚本的 ask_question 驱动代码片段（单源导出）。
 * @returns {string}
 */
export function buildHostAskQuestionDriverSnippet() {
  return `  function createGkAskQuestionDriver() {
    const normalizeAskOptionText = ${normalizeAskOptionText.toString()};
    const stripRecommendedTag = ${stripRecommendedTag.toString()};
    const resolveOptionTargetIndices = ${resolveOptionTargetIndices.toString()};
    const computeMultiSelectToggleIndices = ${computeMultiSelectToggleIndices.toString()};
    const findActiveAskQuestionPanelInDom = ${findActiveAskQuestionPanelInDom.toString()};
    const executeAskQuestionAnswerInDom = ${executeAskQuestionAnswerInDom.toString()};

    return {
      normalizeAskOptionText,
      stripRecommendedTag,
      resolveOptionTargetIndices,
      computeMultiSelectToggleIndices,
      findActiveAskQuestionPanelInDom,
      executeAskQuestionAnswerInDom,
    };
  }`;
}
