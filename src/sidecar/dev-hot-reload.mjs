/**
 * @file 开发/调优期零缓存热重载与本地实时启动动画预览页引擎。
 * 核心价值：
 * 1. 通过短命子进程实时从磁盘重新 import 最新源码，彻底绕过 Node ESM 模块缓存，
 *    让运行中的 Sidecar 无需重启即可重新编译主窗口注入脚本并推送至主窗口原地热替换；
 * 2. 提供独立交互式本地预览页 (/startup-preview)，直接模拟 Antigravity 首页/对话页与深浅主题，
 *    支持一键 PK 双方案、5 角色变身大招与毫秒级刷新调试。
 */

import { spawn } from 'node:child_process';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import vm from 'node:vm';

/**
 * 以独立短命 Node 子进程执行极薄 ESM 片段，绕过宿主进程 ESM 模块缓存读取磁盘最新源码。
 * @param {string} evalCode
 * @param {object} payload
 * @param {number} [timeoutMs=8000]
 * @returns {Promise<string>}
 */
function runFreshNodeEval(evalCode, payload, timeoutMs = 8000) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ['--input-type=module', '-e', evalCode], {
      stdio: ['pipe', 'pipe', 'pipe'],
      windowsHide: true,
    });
    const outChunks = [];
    const errChunks = [];
    let settled = false;

    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      try { child.kill(); } catch {}
      reject(new Error(`热编译子进程超时 (${timeoutMs}ms)`));
    }, timeoutMs);

    child.stdout.on('data', (d) => outChunks.push(d));
    child.stderr.on('data', (d) => errChunks.push(d));
    child.on('error', (err) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      reject(err);
    });
    child.on('close', (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      const out = Buffer.concat(outChunks).toString('utf8');
      const err = Buffer.concat(errChunks).toString('utf8').trim();
      if (code !== 0) {
        reject(new Error(err || `热编译子进程异常退出 (code=${code})`));
        return;
      }
      resolve(out);
    });

    try {
      child.stdin.write(JSON.stringify(payload || {}));
      child.stdin.end();
    } catch (err) {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        reject(err);
      }
    }
  });
}

/**
 * 实时从磁盘最新源码重新编译完整的主窗口注入脚本（含启动动画、主题、占星法阵、彩蛋与语音）。
 * @param {string} repoRoot
 * @param {{ origin: string, logoDataUri?: string, sideToken?: string, themeConfig?: object, transport?: string }} opts
 * @returns {Promise<string>}
 */
export async function compileFreshHostBootstrap(repoRoot, opts) {
  const injectorUrl = pathToFileURL(path.join(repoRoot, 'src', 'cdp', 'host-injector.mjs')).href;
  const evalCode = [
    `import { buildCdpOverlayScript } from ${JSON.stringify(injectorUrl)};`,
    'const chunks = [];',
    'for await (const c of process.stdin) chunks.push(c);',
    'const p = JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}");',
    'const script = buildCdpOverlayScript(p.origin || "", p.logoDataUri || "", {',
    '  sideToken: p.sideToken || "",',
    '  themeConfig: p.themeConfig || null,',
    '  transport: p.transport || "native-asar",',
    '});',
    'process.stdout.write(script);',
  ].join('\n');

  const script = await runFreshNodeEval(evalCode, opts, 10000);
  // 推送到主窗口前执行 V8 语法门禁，绝不把有语法错误的脚本热注入进运行中的客户端
  new vm.Script(script, { filename: 'gemineko-host-bootstrap-hot.js' });
  return script;
}

/**
 * 实时从磁盘最新源码编译启动动画引擎片段与首页占星法阵 SVG，供 /startup-preview 预览页使用。
 * @param {string} repoRoot
 * @returns {Promise<{ startupSnippet: string, astroSvg: string }>}
 */
export async function compileFreshStartupPreviewData(repoRoot) {
  const startupUrl = pathToFileURL(path.join(repoRoot, 'src', 'cdp', 'host-startup-runtime.mjs')).href;
  const astroUrl = pathToFileURL(path.join(repoRoot, 'src', 'cdp', 'twin-constellation.mjs')).href;
  const evalCode = [
    `import { buildHostStartupRuntimeSnippet } from ${JSON.stringify(startupUrl)};`,
    `import { buildConstellationSvgMarkup } from ${JSON.stringify(astroUrl)};`,
    'const out = {',
    '  startupSnippet: buildHostStartupRuntimeSnippet(),',
    '  astroSvg: buildConstellationSvgMarkup("gk-pv-ac"),',
    '};',
    'process.stdout.write(JSON.stringify(out));',
  ].join('\n');

  const raw = await runFreshNodeEval(evalCode, {}, 10000);
  const parsed = JSON.parse(raw);
  new vm.Script(`(function(){\n${parsed.startupSnippet}\nreturn initHostStartupEngine;\n})`, {
    filename: 'startup-preview-check.js',
  });
  return parsed;
}

/**
 * 构建独立、实时读盘的本地启动动画与首页占星法阵交互预览页 HTML。
 * @param {{ origin: string, startupSnippet: string, astroSvg: string, initialStyle?: string, initialRole?: string }} opts
 * @returns {string}
 */
export function buildStartupPreviewHtml({
  origin,
  startupSnippet,
  astroSvg,
  initialStyle = 'starlight-sketch',
  initialRole = 'neon',
  customVideoPath = '',
}) {
  const safeStyle = ['starlight-sketch', 'rhine-terminal', 'custom-video'].includes(initialStyle)
    ? initialStyle
    : 'starlight-sketch';
  const safeRole = ['neon', 'hydrogen', 'carbon', 'claude', 'gpt'].includes(initialRole) ? initialRole : 'neon';
  // 防止 </script> 意外提前闭合内联脚本
  const safeSnippet = String(startupSnippet || '').replace(/<\/script>/gi, '<\\/script>');

  return `<!doctype html>
<html lang="zh-CN" data-gk-scheme="dark" data-gk-theme="starry-nest" data-gk-motion="standard">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>Gemineko Hive · 启动动画实时热预览台</title>
  <style>
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      width: 100%;
      height: 100%;
      overflow: hidden;
      font-family: "Microsoft YaHei UI", "Segoe UI", system-ui, sans-serif;
      background: #080b18;
      color: #f8fafc;
      transition: background 0.35s ease, color 0.35s ease;
    }
    html[data-gk-scheme="light"],
    html[data-gk-scheme="light"] body {
      background: radial-gradient(75% 70% at 50% 35%, #ffffff 0%, #eef2ff 60%, #e0e7ff 100%);
      color: #1e293b;
    }
    html[data-gk-scheme="dark"] body {
      background: radial-gradient(70% 65% at 50% 38%, #161c38 0%, #0b0e1c 62%, #060812 100%);
    }
    .pv-toolbar {
      position: fixed;
      top: 14px;
      left: 50%;
      transform: translateX(-50%);
      z-index: 2147483500;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: center;
      gap: 6px;
      max-width: min(1080px, 96vw);
      padding: 8px 12px;
      border-radius: 16px;
      background: rgba(15, 23, 42, 0.78);
      border: 1px solid rgba(165, 180, 252, 0.28);
      backdrop-filter: blur(14px);
      box-shadow: 0 10px 36px rgba(2, 6, 23, 0.45);
      color: #e2e8f0;
    }
    .pv-sep {
      width: 1px;
      height: 18px;
      background: rgba(148, 163, 184, 0.28);
      margin: 0 2px;
    }
    .pv-btn {
      appearance: none;
      border: 1px solid rgba(148, 163, 184, 0.28);
      background: rgba(30, 41, 59, 0.75);
      color: #f1f5f9;
      border-radius: 999px;
      padding: 5px 11px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.16s ease;
    }
    .pv-btn:hover {
      border-color: rgba(129, 140, 248, 0.75);
      background: rgba(51, 65, 85, 0.92);
      transform: translateY(-1px);
    }
    .pv-btn.is-primary {
      background: linear-gradient(110deg, #3b82f6, #8b5cf6, #ec4899);
      border-color: rgba(255, 255, 255, 0.35);
      color: #ffffff;
      box-shadow: 0 0 16px rgba(99, 102, 241, 0.45);
    }
    .pv-btn.is-active {
      border-color: #818cf8;
      background: rgba(99, 102, 241, 0.32);
      color: #ffffff;
    }
    .pv-workspace {
      width: 100%;
      height: 100%;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding-top: 44px;
      position: relative;
    }
    .pv-home {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 14px;
      position: relative;
    }
    .pv-home.is-hidden,
    .pv-conv.is-hidden {
      display: none;
    }
    /* 1:1 复刻首页星钻与多层旋转占星法阵 */
    #gemineko-home-emblem {
      position: relative;
      width: 208px;
      height: 208px;
      display: flex;
      align-items: center;
      justify-content: center;
      user-select: none;
      overflow: visible;
    }
    #gemineko-home-emblem .gk-he-constellation {
      position: absolute;
      left: 50%;
      top: 50%;
      width: 640px;
      height: 640px;
      pointer-events: none;
      z-index: 0;
      transform: translate(-50%, -50%) scale(1);
      --gk-tc-base-op: 0.27;
      --gk-tc-peak-op: 0.39;
      --gk-tc-line-1: #4F46E5;
      --gk-tc-line-2: #7C3AED;
      --gk-tc-line-3: #DB2777;
      --gk-tc-gold-1: #D97706;
      --gk-tc-gold-2: #4F46E5;
      --gk-tc-star-1: #4F46E5;
      --gk-tc-star-2: #6366F1;
      --gk-tc-star-3: #9333EA;
      --gk-tc-void: #F8FAFC;
      opacity: var(--gk-tc-base-op);
      animation: pvBreath 13s ease-in-out infinite;
      transition: opacity 0.65s ease, filter 0.65s ease, transform 0.72s cubic-bezier(0.22, 1, 0.36, 1);
    }
    html[data-gk-scheme="dark"] #gemineko-home-emblem .gk-he-constellation {
      --gk-tc-base-op: 0.36;
      --gk-tc-peak-op: 0.50;
      --gk-tc-line-1: #60A5FA;
      --gk-tc-line-2: #C084FC;
      --gk-tc-line-3: #F472B6;
      --gk-tc-gold-1: #FDE68A;
      --gk-tc-gold-2: #93C5FD;
      --gk-tc-star-1: #FFFFFF;
      --gk-tc-star-2: #BFDBFE;
      --gk-tc-star-3: #FBCFE8;
      --gk-tc-void: #0B0E1C;
      filter: drop-shadow(0 0 8px rgba(165, 180, 252, 0.42));
    }
    #gemineko-home-emblem .gk-he-constellation.is-handoff {
      opacity: 0.78 !important;
      transform: translate(-50%, -50%) scale(1.06) rotate(8deg);
      filter: drop-shadow(0 0 20px rgba(253, 230, 138, 0.65)) drop-shadow(0 0 14px rgba(165, 180, 252, 0.75));
    }
    #gemineko-home-emblem .gk-he-constellation .gk-tc-svg { width: 100%; height: 100%; display: block; overflow: visible; }
    #gemineko-home-emblem .gk-he-constellation .gk-ac-outer { transform-origin: 500px 500px; animation: pvSpinCw 78s linear infinite; }
    #gemineko-home-emblem .gk-he-constellation .gk-ac-mid { transform-origin: 500px 500px; animation: pvSpinCcw 58s linear infinite; }
    html[data-gk-motion="off"] #gemineko-home-emblem .gk-he-constellation,
    html[data-gk-motion="off"] #gemineko-home-emblem .gk-ac-outer,
    html[data-gk-motion="off"] #gemineko-home-emblem .gk-ac-mid,
    html[data-gk-motion="off"] #gemineko-home-emblem .gk-he-stage { animation: none !important; }
    #gemineko-home-emblem .gk-he-stage {
      position: relative;
      z-index: 2;
      width: 208px;
      height: 208px;
      animation: pvFloat 5.6s ease-in-out infinite;
    }
    #gemineko-home-emblem.is-sparkling .gk-he-stage {
      transform: scale(1.08);
      filter: brightness(1.15) drop-shadow(0 0 22px rgba(96, 165, 250, 0.75));
      transition: transform 0.25s ease, filter 0.25s ease;
    }
    #gemineko-home-emblem .gk-he-gem {
      width: 208px;
      height: 208px;
      display: block;
      background-repeat: no-repeat;
      background-position: center;
      background-size: contain;
      background-image: url("${origin}/gemineko-sprites/home-star-gem-dark.png?v=preview");
      filter: drop-shadow(0 16px 32px rgba(56, 189, 248, 0.36));
    }
    html[data-gk-scheme="light"] #gemineko-home-emblem .gk-he-gem {
      background-image: url("${origin}/gemineko-sprites/home-star-gem-light.png?v=preview");
    }
    .pv-greeting {
      position: relative;
      z-index: 3;
      font-size: 26px;
      font-weight: 700;
      letter-spacing: 0.04em;
      background: linear-gradient(110deg, #93c5fd, #e9d5ff, #f9a8d4, #fde68a);
      -webkit-background-clip: text;
      background-clip: text;
      color: transparent;
    }
    html[data-gk-scheme="light"] .pv-greeting {
      background: linear-gradient(110deg, #1e1b4b, #4f46e5, #9333ea, #db2777);
      -webkit-background-clip: text;
      background-clip: text;
    }
    .pv-composer {
      position: relative;
      z-index: 3;
      width: min(620px, 86vw);
      padding: 16px 20px;
      border-radius: 18px;
      background: rgba(15, 23, 42, 0.58);
      border: 1px solid rgba(165, 180, 252, 0.26);
      color: rgba(203, 213, 225, 0.72);
      font-size: 13.5px;
      backdrop-filter: blur(12px);
    }
    html[data-gk-scheme="light"] .pv-composer {
      background: rgba(255, 255, 255, 0.78);
      border-color: rgba(99, 102, 241, 0.24);
      color: #475569;
    }
    .pv-conv {
      width: min(740px, 90vw);
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    .pv-msg {
      padding: 14px 18px;
      border-radius: 16px;
      background: rgba(30, 41, 59, 0.65);
      border: 1px solid rgba(148, 163, 184, 0.22);
      font-size: 14px;
      line-height: 1.65;
    }
    html[data-gk-scheme="light"] .pv-msg {
      background: rgba(255, 255, 255, 0.84);
      border-color: rgba(99, 102, 241, 0.18);
    }
    .pv-status {
      position: fixed;
      bottom: 12px;
      right: 16px;
      font-size: 11.5px;
      opacity: 0.72;
      z-index: 10;
    }
    .pv-tuner {
      position: fixed;
      top: 66px;
      right: 16px;
      z-index: 2147483500;
      width: 288px;
      padding: 14px 16px;
      border-radius: 16px;
      background: rgba(11, 15, 34, 0.86);
      border: 1px solid rgba(165, 180, 252, 0.30);
      backdrop-filter: blur(16px);
      box-shadow: 0 12px 36px rgba(2, 6, 23, 0.52);
      color: #e2e8f0;
      display: none;
      flex-direction: column;
      gap: 10px;
      font-size: 12px;
    }
    .pv-tuner.is-open { display: flex; }
    .pv-tuner-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-weight: 700;
      font-size: 12.5px;
      color: #f8fafc;
    }
    .pv-tuner-row {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .pv-tuner-lbl {
      display: flex;
      justify-content: space-between;
      color: #cbd5e1;
      font-size: 11.5px;
    }
    .pv-tuner input[type="range"] {
      width: 100%;
      accent-color: #818cf8;
      cursor: pointer;
    }
    .pv-tuner-actions {
      display: flex;
      gap: 6px;
      margin-top: 2px;
    }
    .pv-tuner-actions .pv-btn { flex: 1; text-align: center; }
    @keyframes pvSpinCw { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
    @keyframes pvSpinCcw { from { transform: rotate(360deg); } to { transform: rotate(0deg); } }
    @keyframes pvFloat { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-7px); } }
    @keyframes pvBreath {
      0%, 70%, 100% { opacity: var(--gk-tc-base-op, 0.28); }
      85% { opacity: var(--gk-tc-peak-op, 0.42); }
    }
  </style>
</head>
<body>
  <div class="pv-toolbar">
    <button class="pv-btn is-primary" id="btn-play-sketch">🌌 巨型星座觉醒 (2K满帧)</button>
    <button class="pv-btn is-primary" id="btn-play-rhine">🏛️ 莱茵生命·科研终端</button>
    <button class="pv-btn" id="btn-play-video">🎬 自定义 MP4</button>
    <span class="pv-sep"></span>
    <button class="pv-btn" id="btn-toggle-tuner">🎛️ 星座微调</button>
    <button class="pv-btn" id="btn-fullscreen" title="进入 2K/4K 真全屏体验满帧视网膜锐度">⛶ 全屏看</button>
    <span class="pv-sep"></span>
    <button class="pv-btn" data-role="neon">💙 Neon</button>
    <button class="pv-btn" data-role="hydrogen">🩵 Hydrogen</button>
    <button class="pv-btn" data-role="carbon">🖤 Carbon</button>
    <button class="pv-btn" data-role="claude">🧡 Claude</button>
    <button class="pv-btn" data-role="gpt">🤍 GPT</button>
    <span class="pv-sep"></span>
    <button class="pv-btn is-active" data-scene="home">🏠 首页对接</button>
    <button class="pv-btn" data-scene="conv">💬 对话页</button>
    <button class="pv-btn is-active" data-scheme="dark">🌌 深色</button>
    <button class="pv-btn" data-scheme="light">☀️ 浅色</button>
    <button class="pv-btn is-active" data-motion="standard">满帧标准</button>
    <button class="pv-btn" data-motion="subtle">柔和快进</button>
    <button class="pv-btn" data-motion="off">静默</button>
    <span class="pv-sep"></span>
    <button class="pv-btn" id="btn-reload-disk" title="直接从磁盘重新编译最新动画源码并刷新">🔄 读最新源码</button>
  </div>

  <div class="pv-tuner" id="pv-tuner">
    <div class="pv-tuner-head">
      <span>🎛️ 星座导演实时微调台</span>
      <button class="pv-btn" id="btn-tuner-reset" style="padding:2px 8px;font-size:11px;">重置</button>
    </div>
    <div class="pv-tuner-row">
      <div class="pv-tuner-lbl"><span>初始猫耳微距倍率</span><span id="val-startZoom">4.5×</span></div>
      <input type="range" id="rng-startZoom" min="2.4" max="6.2" step="0.1" value="4.5" />
    </div>
    <div class="pv-tuner-row">
      <div class="pv-tuner-lbl"><span>猫耳逐星悬念时长</span><span id="val-earHoldSec">1.15s</span></div>
      <input type="range" id="rng-earHoldSec" min="0.7" max="2.2" step="0.05" value="1.15" />
    </div>
    <div class="pv-tuner-row">
      <div class="pv-tuner-lbl"><span>宇宙级大拉远时长</span><span id="val-pullDurSec">1.10s</span></div>
      <input type="range" id="rng-pullDurSec" min="0.7" max="2.5" step="0.05" value="1.10" />
    </div>
    <div class="pv-tuner-row">
      <div class="pv-tuner-lbl"><span>万星齐连爆发时长</span><span id="val-burstDurSec">1.35s</span></div>
      <input type="range" id="rng-burstDurSec" min="0.7" max="2.4" step="0.05" value="1.35" />
    </div>
    <div class="pv-tuner-row">
      <div class="pv-tuner-lbl"><span>星轨连线亮度</span><span id="val-lineGlow">1.00</span></div>
      <input type="range" id="rng-lineGlow" min="0.5" max="1.8" step="0.05" value="1.0" />
    </div>
    <div class="pv-tuner-row">
      <div class="pv-tuner-lbl"><span>恒星光学星芒尺寸</span><span id="val-starScale">1.00</span></div>
      <input type="range" id="rng-starScale" min="0.6" max="1.7" step="0.05" value="1.0" />
    </div>
    <div class="pv-tuner-row">
      <div class="pv-tuner-lbl"><span>全星座齐亮脉冲强度</span><span id="val-pulsePower">1.00</span></div>
      <input type="range" id="rng-pulsePower" min="0.5" max="1.8" step="0.05" value="1.0" />
    </div>
    <div class="pv-tuner-row">
      <div class="pv-tuner-lbl"><span>流动银河星云浓度</span><span id="val-nebulaDensity">1.00</span></div>
      <input type="range" id="rng-nebulaDensity" min="0.2" max="1.8" step="0.05" value="1.0" />
    </div>
    <div class="pv-tuner-row">
      <div class="pv-tuner-lbl"><span>夜空底色</span><span id="val-skyTheme">深靛紫(主界面同色)</span></div>
      <div class="pv-tuner-actions">
        <button class="pv-btn is-active" data-sky="indigo">🌌 深靛紫</button>
        <button class="pv-btn" data-sky="obsidian">🖤 极净纯黑</button>
      </div>
    </div>
    <div class="pv-tuner-actions">
      <button class="pv-btn is-primary" id="btn-tuner-play">🚀 立即重播</button>
      <button class="pv-btn" id="btn-tuner-copy">📋 复制参数</button>
    </div>
  </div>

  <div class="pv-workspace" id="root">
    <div class="pv-home" id="pv-home">
      <div id="gemineko-home-emblem">
        <div class="gk-he-constellation" aria-hidden="true">${astroSvg}</div>
        <div class="gk-he-stage"><span class="gk-he-gem"></span></div>
      </div>
      <div class="pv-greeting">欢迎回到星巢，今天想构建点什么？</div>
      <div class="pv-composer">输入任何问题 · 点击顶部按钮即可 0 秒 PK 两套启动大招与 5 角色变身…</div>
    </div>
    <div class="pv-conv is-hidden" id="pv-conv">
      <div class="pv-msg"><strong>对话页场景预览</strong><br/>此模式下首页星钻不可见，片头收尾将通过 WebGL 能量波纹直接掀屏退场，不遮挡对话阅读。</div>
      <div class="pv-msg">提示：你可以随时点击顶部「🔄 读最新源码」或按 F5，Sidecar 会直接实时编译磁盘中最新的 <code>host-startup-runtime.mjs</code> 与 <code>twin-constellation.mjs</code>，全程无需重启 Antigravity。</div>
    </div>
  </div>
  <div class="pv-status" id="pv-status">就绪 · 实时读盘预览台</div>

  <script>
    ${safeSnippet}
    (function bootPreview() {
      const DEFAULT_TUNER = {
        startZoom: 4.5,
        earHoldSec: 1.15,
        pullDurSec: 1.10,
        burstDurSec: 1.35,
        lineGlow: 1.0,
        starScale: 1.0,
        pulsePower: 1.0,
        nebulaDensity: 1.0,
        skyTheme: 'indigo',
      };
      const state = {
        style: ${JSON.stringify(safeStyle)},
        role: ${JSON.stringify(safeRole)},
        customVideoPath: ${JSON.stringify(String(customVideoPath || ''))},
        scene: 'home',
        scheme: 'dark',
        motionLevel: 'standard',
        tuner: { ...DEFAULT_TUNER },
      };

      const tunerPanel = document.getElementById('pv-tuner');
      const syncTunerUi = () => {
        const t = state.tuner;
        const setPair = (key, text) => {
          const r = document.getElementById('rng-' + key);
          const v = document.getElementById('val-' + key);
          if (r) r.value = String(t[key]);
          if (v) v.textContent = text;
        };
        setPair('startZoom', t.startZoom.toFixed(1) + '×');
        setPair('earHoldSec', t.earHoldSec.toFixed(2) + 's');
        setPair('pullDurSec', t.pullDurSec.toFixed(2) + 's');
        setPair('burstDurSec', t.burstDurSec.toFixed(2) + 's');
        setPair('lineGlow', t.lineGlow.toFixed(2));
        setPair('starScale', t.starScale.toFixed(2));
        setPair('pulsePower', t.pulsePower.toFixed(2));
        setPair('nebulaDensity', t.nebulaDensity.toFixed(2));
        const skyVal = document.getElementById('val-skyTheme');
        if (skyVal) skyVal.textContent = t.skyTheme === 'obsidian' ? '极净纯黑' : '深靛紫(主界面同色)';
        document.querySelectorAll('[data-sky]').forEach((b) => b.classList.toggle('is-active', b.getAttribute('data-sky') === t.skyTheme));
      };

      window.__GEMINEKO_CONSTELLATION_HANDOFF__ = () => {
        const el = document.querySelector('#gemineko-home-emblem .gk-he-constellation');
        if (!el) return;
        el.classList.add('is-handoff');
        setTimeout(() => el.classList.remove('is-handoff'), 680);
      };

      const engine = initHostStartupEngine({
        server: ${JSON.stringify(origin)},
        initialConfig: {
          enabled: true,
          focusMode: false,
          motionLevel: state.motionLevel,
          startup: { enabled: true, soundEnabled: true, voiceEnabled: true, style: state.style, customVideoPath: state.customVideoPath },
          easterEggs: { soundEnabled: true },
          voice: { enabled: true, startup: true, volume: 0.88, lastRole: state.role },
        },
        getActivity: () => ({ role: state.role }),
      });

      const statusEl = document.getElementById('pv-status');
      function syncUi() {
        document.documentElement.setAttribute('data-gk-scheme', state.scheme);
        document.documentElement.setAttribute('data-gk-motion', state.motionLevel);
        document.getElementById('pv-home').classList.toggle('is-hidden', state.scene !== 'home');
        document.getElementById('pv-conv').classList.toggle('is-hidden', state.scene !== 'conv');
        document.querySelectorAll('[data-role]').forEach((b) => b.classList.toggle('is-active', b.getAttribute('data-role') === state.role));
        document.querySelectorAll('[data-scene]').forEach((b) => b.classList.toggle('is-active', b.getAttribute('data-scene') === state.scene));
        document.querySelectorAll('[data-scheme]').forEach((b) => b.classList.toggle('is-active', b.getAttribute('data-scheme') === state.scheme));
        document.querySelectorAll('[data-motion]').forEach((b) => b.classList.toggle('is-active', b.getAttribute('data-motion') === state.motionLevel));
        engine.applyConfig({
          enabled: true,
          focusMode: false,
          motionLevel: state.motionLevel,
          startup: { enabled: true, soundEnabled: true, voiceEnabled: true, style: state.style, customVideoPath: state.customVideoPath },
          easterEggs: { soundEnabled: true },
          voice: { enabled: true, startup: true, volume: 0.88, lastRole: state.role },
        });
        statusEl.textContent = '方案=' + state.style + ' · 角色=' + state.role + ' · 场景=' + state.scene + ' · 档位=' + state.motionLevel;
      }

      function playNow(styleOverride) {
        if (styleOverride) state.style = styleOverride;
        syncUi();
        if (state.motionLevel === 'off') {
          statusEl.textContent = '当前为静默档（off）：不播片头，首页仅展示静态占星法阵';
          return;
        }
        engine.replay({ manual: true, style: state.style, role: state.role, tuner: { ...state.tuner } });
      }

      document.getElementById('btn-play-sketch').addEventListener('click', () => playNow('starlight-sketch'));
      document.getElementById('btn-play-rhine').addEventListener('click', () => playNow('rhine-terminal'));
      document.getElementById('btn-play-video').addEventListener('click', () => {
        if (!state.customVideoPath) {
          statusEl.textContent = '尚未在工坊选择本地 MP4 开机视频，已自动回退预览「巨型星座觉醒」';
        }
        playNow('custom-video');
      });
      document.getElementById('btn-toggle-tuner').addEventListener('click', () => {
        const open = tunerPanel.classList.toggle('is-open');
        document.getElementById('btn-toggle-tuner').classList.toggle('is-active', open);
      });
      document.getElementById('btn-fullscreen').addEventListener('click', () => {
        if (!document.fullscreenElement) {
          document.documentElement.requestFullscreen?.().catch(() => {});
        } else {
          document.exitFullscreen?.().catch(() => {});
        }
      });
      ['startZoom', 'earHoldSec', 'pullDurSec', 'burstDurSec', 'lineGlow', 'starScale', 'pulsePower', 'nebulaDensity'].forEach((k) => {
        const el = document.getElementById('rng-' + k);
        if (!el) return;
        el.addEventListener('input', () => {
          state.tuner[k] = Number(el.value);
          syncTunerUi();
        });
      });
      document.querySelectorAll('[data-sky]').forEach((b) => b.addEventListener('click', () => {
        state.tuner.skyTheme = b.getAttribute('data-sky') || 'indigo';
        syncTunerUi();
        playNow('starlight-sketch');
      }));
      document.getElementById('btn-tuner-play').addEventListener('click', () => playNow('starlight-sketch'));
      document.getElementById('btn-tuner-reset').addEventListener('click', () => {
        state.tuner = { ...DEFAULT_TUNER };
        syncTunerUi();
        playNow('starlight-sketch');
      });
      document.getElementById('btn-tuner-copy').addEventListener('click', async () => {
        const json = JSON.stringify(state.tuner);
        try {
          await navigator.clipboard?.writeText(json);
          statusEl.textContent = '已复制当前星座微调参数：' + json;
        } catch {
          statusEl.textContent = '参数：' + json;
        }
      });
      document.getElementById('btn-reload-disk').addEventListener('click', () => {
        const u = new URL(location.href);
        u.searchParams.set('style', state.style);
        u.searchParams.set('role', state.role);
        u.searchParams.set('v', String(Date.now()));
        location.href = u.toString();
      });
      document.querySelectorAll('[data-role]').forEach((b) => b.addEventListener('click', () => {
        state.role = b.getAttribute('data-role') || 'neon';
        playNow();
      }));
      document.querySelectorAll('[data-scene]').forEach((b) => b.addEventListener('click', () => {
        state.scene = b.getAttribute('data-scene') || 'home';
        syncUi();
      }));
      document.querySelectorAll('[data-scheme]').forEach((b) => b.addEventListener('click', () => {
        state.scheme = b.getAttribute('data-scheme') || 'dark';
        syncUi();
      }));
      document.querySelectorAll('[data-motion]').forEach((b) => b.addEventListener('click', () => {
        state.motionLevel = b.getAttribute('data-motion') || 'standard';
        syncUi();
      }));

      syncTunerUi();
      syncUi();
    })();
  </script>
</body>
</html>`;
}
