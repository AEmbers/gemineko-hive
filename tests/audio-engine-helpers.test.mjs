/**
 * @file EP.08 统一零依赖音频池、微变调与混音 Ducking 助手单测 + 宿主语音/彩蛋源码门禁测试
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  AUDIO_POLICY_DEFAULTS,
  createAudioPool,
  computeSfxPlaybackRate,
  buildHostAudioHelpersSnippet,
} from '../src/cdp/theme/audio-engine-helpers.mjs';
import { buildHostVoiceRuntimeSnippet } from '../src/cdp/host-voice-runtime.mjs';
import { buildHostEasterEggsRuntimeSnippet } from '../src/cdp/host-easter-eggs-runtime.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');

test('AUDIO_POLICY_DEFAULTS 导出默认并发、冷却、微变调与 -6dB Ducking 参数', () => {
  assert.equal(AUDIO_POLICY_DEFAULTS.maxVoices, 4);
  assert.equal(AUDIO_POLICY_DEFAULTS.cooldownMs, 50);
  assert.equal(AUDIO_POLICY_DEFAULTS.sfxPitchJitter, 0.08);
  assert.equal(AUDIO_POLICY_DEFAULTS.duckGain, 0.5);
  assert.equal(AUDIO_POLICY_DEFAULTS.duckRampSec, 0.08);
  assert.equal(Object.isFrozen(AUDIO_POLICY_DEFAULTS), true);
});

test('createAudioPool 强制 50ms 冷却防连点炸麦、按 key 隔离冷却并支持 release 后复用与 reset', () => {
  let now = 1000;
  const pool = createAudioPool({ maxVoices: 4, cooldownMs: 50, nowFn: () => now });

  const h1 = { id: 1 };
  const h2 = { id: 2 };
  const h3 = { id: 3 };

  assert.equal(pool.canPlay('tap'), true);
  assert.equal(pool.acquire('tap', h1), true);
  assert.equal(pool.activeCount('tap'), 1);
  assert.equal(pool.totalActive(), 1);

  // 50ms 冷却期内同 key 连点被拦截
  now = 1020;
  assert.equal(pool.canPlay('tap'), false);
  assert.equal(pool.acquire('tap', h2), false);
  assert.equal(pool.activeCount('tap'), 1);

  // 不同 key 不受前一个 key 冷却影响
  assert.equal(pool.canPlay('pop'), true);
  assert.equal(pool.acquire('pop', h2), true);
  assert.equal(pool.activeCount('pop'), 1);
  assert.equal(pool.totalActive(), 2);

  // 达到 50ms 后同 key 允许再次播放
  now = 1050;
  assert.equal(pool.canPlay('tap'), true);
  assert.equal(pool.acquire('tap', h3), true);
  assert.equal(pool.activeCount('tap'), 2);
  assert.equal(pool.totalActive(), 3);

  // release 后释放通道并可复用
  assert.equal(pool.release(h1), true);
  assert.equal(pool.release(h1), false);
  assert.equal(pool.activeCount('tap'), 1);
  assert.equal(pool.totalActive(), 2);

  // reset 清空全部并发通道与冷却历史
  pool.reset();
  assert.equal(pool.totalActive(), 0);
  assert.equal(pool.activeCount('tap'), 0);
  assert.equal(pool.canPlay('tap'), true);
});

test('createAudioPool 拦截超过全局并发上限 4 的播放，并在 release 后立刻恢复', () => {
  let now = 2000;
  const pool = createAudioPool({ maxVoices: 4, cooldownMs: 50, nowFn: () => now });

  const handles = [1, 2, 3, 4, 5].map((id) => ({ id }));
  assert.equal(pool.acquire('k1', handles[0]), true);
  assert.equal(pool.acquire('k2', handles[1]), true);
  assert.equal(pool.acquire('k3', handles[2]), true);
  assert.equal(pool.acquire('k4', handles[3]), true);
  assert.equal(pool.totalActive(), 4);

  // 第 5 路被全局并发上限 4 拦截
  assert.equal(pool.canPlay('k5'), false);
  assert.equal(pool.acquire('k5', handles[4]), false);
  assert.equal(pool.totalActive(), 4);

  // 释放任意一路后，第 5 路立即放行
  assert.equal(pool.release(handles[1]), true);
  assert.equal(pool.totalActive(), 3);
  assert.equal(pool.canPlay('k5'), true);
  assert.equal(pool.acquire('k5', handles[4]), true);
  assert.equal(pool.totalActive(), 4);
});

test('createAudioPool 支持 ended/pause 事件自动释放与 maxHoldMs 超时回收防泄漏', () => {
  let now = 5000;
  const pool = createAudioPool({ maxVoices: 4, cooldownMs: 50, maxHoldMs: 500, nowFn: () => now });

  // 模拟浏览器 Audio 事件对象 ended 自动释放
  const listeners = new Map();
  const fakeAudio = {
    addEventListener(type, fn) { listeners.set(type, fn); },
    removeEventListener(type) { listeners.delete(type); },
  };
  assert.equal(pool.acquire('sfx-auto', fakeAudio), true);
  assert.equal(pool.totalActive(), 1);
  listeners.get('ended')?.();
  assert.equal(pool.totalActive(), 0);

  // 模拟连续 5 次被 pause() 打断（如被新语音打断、切后台或分轨静音）：每次 0ms 释放槽位，永不占满 maxVoices=4
  for (let i = 0; i < 5; i += 1) {
    const evMap = new Map();
    const interruptedAudio = {
      addEventListener(type, fn) { evMap.set(type, fn); },
      removeEventListener(type) { evMap.delete(type); },
      pause() { evMap.get('pause')?.(); },
    };
    assert.equal(pool.acquire(`egg-interrupt-${i}`, interruptedAudio), true);
    assert.equal(pool.totalActive(), 1);
    interruptedAudio.pause();
    assert.equal(pool.totalActive(), 0);
  }

  // 模拟未手动 release 的句柄在 maxHoldMs 后自动清理
  const leakHandle = { id: 'leak' };
  assert.equal(pool.acquire('sfx-leak', leakHandle), true);
  assert.equal(pool.totalActive(), 1);
  now = 5500;
  assert.equal(pool.totalActive(), 0);
  assert.equal(pool.activeCount('sfx-leak'), 0);
});

test('host-voice-runtime registerExternalAudio(audio, onStop) 被打断或 pause 时立即回调 onStop 并释放音频池槽位', () => {
  const voiceSnippet = buildHostVoiceRuntimeSnippet();
  const docListeners = new Map();
  const winListeners = new Map();
  const fakeDocument = {
    hidden: false,
    addEventListener(type, fn) { docListeners.set(type, fn); },
    removeEventListener(type) { docListeners.delete(type); },
    querySelector() { return null; },
    querySelectorAll() { return []; },
    getElementById() { return null; },
  };
  const fakeWindow = {
    addEventListener(type, fn) { winListeners.set(type, fn); },
    removeEventListener(type) { winListeners.delete(type); },
  };
  const fakeStorage = {
    getItem() { return null; },
    setItem() {},
    removeItem() {},
  };
  const fakeFetch = () => Promise.resolve({ ok: false, json: () => Promise.resolve(null) });

  const boot = new Function(
    'window',
    'document',
    'localStorage',
    'navigator',
    'fetch',
    `${voiceSnippet}\nreturn initHostVoiceRuntime;`,
  );
  const initHostVoiceRuntime = boot(fakeWindow, fakeDocument, fakeStorage, { language: 'zh-CN' }, fakeFetch);
  const runtime = initHostVoiceRuntime({
    server: 'http://127.0.0.1:0',
    initialConfig: { enabled: true, focusMode: false, voice: { enabled: true }, easterEggs: { soundEnabled: true } },
  });

  try {
    const helpers = fakeWindow.__GEMINEKO_AUDIO_HELPERS__;
    assert.ok(helpers);

    // 连续 5 次外部彩蛋音频注册并被 stopAll() 打断：即使 Audio.pause() 未派发 pause 事件，onStop 仍会立即释放通道与 Ducking
    for (let i = 0; i < 5; i += 1) {
      const poolHandle = { kind: 'voice', key: `egg-voice:test-${i}.mp3` };
      assert.equal(helpers.pool.acquire(poolHandle.key, poolHandle), true);
      assert.equal(helpers.pool.totalActive(), 1);
      let stopCalled = 0;
      const cleanup = () => {
        stopCalled += 1;
        helpers.pool.release(poolHandle);
      };
      const silentPauseAudio = {
        playbackRate: 1,
        currentTime: 0,
        paused: false,
        pause() { this.paused = true; },
        addEventListener() {},
        removeEventListener() {},
      };
      fakeWindow.__geminekoVoice.registerExternalAudio(silentPauseAudio, cleanup);
      assert.equal(helpers.getState().ducking, true);

      fakeWindow.__geminekoVoice.stopAll();
      assert.equal(silentPauseAudio.paused, true);
      assert.equal(stopCalled, 1);
      assert.equal(helpers.pool.totalActive(), 0);
      assert.equal(helpers.getState().ducking, false);
    }
  } finally {
    runtime.unmount();
  }
});

test('computeSfxPlaybackRate 在 [base - jitter, base + jitter] 边界内稳定分布', () => {
  assert.equal(computeSfxPlaybackRate(1, 0.08, () => 0), 0.92);
  assert.equal(computeSfxPlaybackRate(1, 0.08, () => 0.5), 1);
  assert.equal(computeSfxPlaybackRate(1, 0.08, () => 1), 1.08);
  assert.equal(computeSfxPlaybackRate(1.2, 0.05, () => 0), 1.15);
  assert.equal(computeSfxPlaybackRate(1.2, 0.05, () => 1), 1.25);

  // 连续 200 次随机采样均不越界
  for (let i = 0; i < 200; i += 1) {
    const r = computeSfxPlaybackRate(1, 0.08);
    assert.ok(r >= 0.92 && r <= 1.08, `期望在 [0.92, 1.08]，实际 ${r}`);
  }
});

test('buildHostAudioHelpersSnippet 可被 new Function 编译并验证 pointerdown、visibilitychange、Ducking 与分轨静音', () => {
  const snippet = buildHostAudioHelpersSnippet();
  assert.equal(typeof snippet, 'string');
  assert.ok(snippet.includes('pointerdown'));
  assert.ok(snippet.includes('visibilitychange'));
  assert.ok(snippet.includes('beginVoiceDuck'));
  assert.ok(snippet.includes('__GEMINEKO_AUDIO_HELPERS__'));

  // 语法编译门禁
  assert.doesNotThrow(() => new Function(snippet));

  // 沙箱行为验证（模拟 window / document / AudioContext）
  const winListeners = new Map();
  const docListeners = new Map();
  let resumeCalls = 0;
  let suspendCalls = 0;
  let closeCalls = 0;
  const rampCalls = [];

  class FakeAudioContext {
    constructor() {
      this.state = 'suspended';
      this.currentTime = 1;
      this.destination = { kind: 'destination' };
    }
    createGain() {
      return {
        gain: {
          value: 1,
          cancelScheduledValues() {},
          setValueAtTime(v) { this.value = v; },
          linearRampToValueAtTime(v, t) {
            this.value = v;
            rampCalls.push({ value: v, time: t });
          },
        },
        connect() {},
      };
    }
    resume() {
      resumeCalls += 1;
      this.state = 'running';
      return Promise.resolve();
    }
    suspend() {
      suspendCalls += 1;
      this.state = 'suspended';
      return Promise.resolve();
    }
    close() {
      closeCalls += 1;
      this.state = 'closed';
      return Promise.resolve();
    }
  }

  const fakeWindow = {
    AudioContext: FakeAudioContext,
    addEventListener(type, fn) { winListeners.set(type, fn); },
    removeEventListener(type) { winListeners.delete(type); },
  };
  const fakeDocument = {
    hidden: false,
    addEventListener(type, fn) { docListeners.set(type, fn); },
    removeEventListener(type) { docListeners.delete(type); },
  };

  const factory = new Function('window', 'document', `${snippet}\nreturn window.__GEMINEKO_AUDIO_HELPERS__;`);
  const helpers = factory(fakeWindow, fakeDocument);
  assert.ok(helpers, '应挂载 window.__GEMINEKO_AUDIO_HELPERS__');
  helpers.retain('test-owner');

  // 1. 首次 pointerdown 自动唤醒 AudioContext
  assert.equal(typeof winListeners.get('pointerdown'), 'function');
  winListeners.get('pointerdown')();
  assert.equal(resumeCalls, 1);
  assert.equal(helpers.getState().unlocked, true);

  // 2. 人声注册恒定 playbackRate = 1，不微变调；语音播报触发 -6dB (0.5) Ducking 并平滑恢复
  const fakeVoiceAudio = { playbackRate: 1.3, paused: false, pause() { this.paused = true; } };
  helpers.registerVoiceAudio(fakeVoiceAudio);
  assert.equal(fakeVoiceAudio.playbackRate, 1);

  const fakeSfxAudio = { volume: 0.8, paused: false, pause() { this.paused = true; } };
  helpers.registerSfxAudio(fakeSfxAudio, 0.8);
  assert.equal(fakeSfxAudio.volume, 0.8);

  const duckToken = helpers.beginVoiceDuck('v1');
  assert.equal(helpers.getState().ducking, true);
  assert.equal(fakeSfxAudio.volume, 0.4);
  assert.ok(rampCalls.some((c) => c.value === AUDIO_POLICY_DEFAULTS.duckGain));

  helpers.endVoiceDuck(duckToken);
  assert.equal(helpers.getState().ducking, false);
  assert.equal(fakeSfxAudio.volume, 0.8);

  // 3. 分轨静音开关独立生效
  helpers.setTrackMuted('sfx', true);
  assert.equal(helpers.isTrackEnabled('sfx'), false);
  assert.equal(helpers.isTrackEnabled('voice'), true);
  assert.equal(fakeSfxAudio.paused, true);
  helpers.setTrackMuted('sfx', false);
  assert.equal(helpers.isTrackEnabled('sfx'), true);

  // 4. visibilitychange 切后台挂起 AudioContext 并暂停在播音频，切回前台恢复
  fakeDocument.hidden = true;
  docListeners.get('visibilitychange')();
  assert.equal(suspendCalls, 1);
  assert.equal(fakeVoiceAudio.paused, true);
  assert.equal(helpers.isTrackEnabled('voice'), false);

  fakeDocument.hidden = false;
  docListeners.get('visibilitychange')();
  assert.equal(resumeCalls, 2);

  // 5. 最后一个 owner 卸载后自动解绑全局监听并释放 AudioContext
  helpers.releaseOwner('test-owner');
  assert.equal(closeCalls, 1);
  assert.equal(winListeners.has('pointerdown'), false);
  assert.equal(docListeners.has('visibilitychange'), false);
  assert.equal(fakeWindow.__GEMINEKO_AUDIO_HELPERS__, undefined);
});

test('源码门禁：host-voice-runtime.mjs 与 host-easter-eggs-runtime.mjs 完整接入冷却/并发/visibilitychange/Ducking/震动归零', () => {
  const voiceSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/cdp/host-voice-runtime.mjs'), 'utf8');
  const eggSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/cdp/host-easter-eggs-runtime.mjs'), 'utf8');

  // 1. 生成的宿主注入片段可被 new Function 编译
  const voiceSnippet = buildHostVoiceRuntimeSnippet();
  const eggSnippet = buildHostEasterEggsRuntimeSnippet();
  assert.doesNotThrow(() => new Function(voiceSnippet));
  assert.doesNotThrow(() => new Function(eggSnippet));

  // 2. host-voice-runtime 接入检查
  assert.ok(voiceSrc.includes('buildHostAudioHelpersSnippet'), 'voice runtime 应导入 buildHostAudioHelpersSnippet');
  assert.ok(voiceSrc.includes('audioHelpers.pool.acquire'), 'voice runtime 应接入音频池并发与冷却门禁');
  assert.ok(voiceSrc.includes('audioHelpers.beginVoiceDuck'), 'voice runtime 应在播报时触发 -6dB Ducking');
  assert.ok(voiceSrc.includes('audioHelpers.endVoiceDuck'), 'voice runtime 应在结束时恢复 Ducking');
  assert.ok(voiceSrc.includes('audio.playbackRate = 1'), 'voice runtime 应显式锁定人声原调 playbackRate = 1');
  assert.ok(voiceSrc.includes('registerExternalAudio(audio, onStop)'), 'voice runtime registerExternalAudio 应支持 onStop 打断释放回调');
  assert.ok(voiceSrc.includes('visibilitychange'), 'voice runtime 应监听 visibilitychange 切后台暂停');
  assert.ok(voiceSrc.includes("audioHelpers.releaseOwner('host-voice-runtime')"), 'voice runtime unmount 应释放音频助手引用');

  // 3. host-easter-eggs-runtime 接入与震动隔离归零检查
  assert.ok(eggSrc.includes('buildHostAudioHelpersSnippet'), 'easter eggs runtime 应导入 buildHostAudioHelpersSnippet');
  assert.ok(eggSrc.includes('audioHelpers.pool.acquire'), 'easter eggs runtime 应接入 50ms 冷却 + 并发上限 4');
  assert.ok(eggSrc.includes('audioHelpers.computeSfxPlaybackRate'), 'easter eggs runtime 短 SFX 应接入 ±8% 随机微变调');
  assert.ok(eggSrc.includes('audioHelpers.getSfxOutputNode'), 'easter eggs runtime WebAudio SFX 应路由至 Ducking 总线');
  assert.ok(eggSrc.includes('registerExternalAudio(audio, cleanup)'), 'easter eggs runtime 应将 cleanup 传给 registerExternalAudio 防打断泄漏');
  assert.ok(eggSrc.includes("addEventListener('pause', cleanup"), 'easter eggs runtime 应监听 pause 事件在切后台/静音/打断时立即释放槽位');
  assert.ok(eggSrc.includes('visibilitychange'), 'easter eggs runtime 应监听 visibilitychange 切后台静音');
  assert.ok(eggSrc.includes("audioHelpers.releaseOwner('host-easter-eggs-runtime')"), 'easter eggs runtime unmount 应释放音频助手引用');
  assert.ok(
    eggSrc.includes('0%, 100% { transform: translate3d(0, 0, 0) rotate(0deg) scale(1); }'),
    '水晶震动与签筒摇晃关键帧起止点必须严格归零至 scale(1) translate3d(0,0,0)',
  );
  assert.ok(!eggSrc.includes('height: 19px; opacity: 1'), '电音柱动画不应过渡布局属性 height，应改用 transform: scaleY');
});
