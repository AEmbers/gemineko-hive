/**
 * @file 使用 MiniMax 国内版 voice_clone + speech-2.8-hd (t2a_v2) 克隆现有 5 角色声线并生成开机语音干声。
 *
 * 用法：
 *   node scripts/startup-assets/gen-startup-voices.mjs [--dry-run] [--audition] [--model speech-2.8-hd]
 *
 * 凭证读取顺序：
 *   - API Key：环境变量 MINIMAX_API_KEY -> tmp/startup-assets/minimax.key
 *   - GroupId（可选）：环境变量 MINIMAX_GROUP_ID -> tmp/startup-assets/minimax.group
 */

import fs from 'node:fs';
import path from 'node:path';

const BASE_URL = 'https://api.minimax.cn';
const DEFAULT_MODEL = 'speech-2.8-hd';
const FALLBACK_MODEL = 'speech-2.8-turbo';
const REQUEST_GAP_MS = 1000;
const MAX_RETRIES = 3;

const OUT_DIR = path.resolve('tmp/startup-assets');
const CLONE_REFS_DIR = path.join(OUT_DIR, 'clone-refs');
const VOICES_DIR = path.join(OUT_DIR, 'voices');
const KEY_FILE = path.join(OUT_DIR, 'minimax.key');
const GROUP_FILE = path.join(OUT_DIR, 'minimax.group');
const VOICE_IDS_FILE = path.join(OUT_DIR, 'minimax-voice-ids.json');
const LAST_RESPONSE_FILE = path.join(OUT_DIR, 'last-response.json');

const CLONE_DEMO_TEXT = '主人，欢迎回家~今天也要一起加油哦。';
const CHORUS_TEXT = '欢迎回家，主人~';
const AUDITION_TEXT = '欢迎回家，主人~今天也要一起加油哦！';
const AUDITION_SYSTEM_DIR = path.join(OUT_DIR, 'audition', 'system');

const SYSTEM_AUDITION_CANDIDATES = [
  { voice_id: 'qiaopi_mengmei', name: '俏皮萌妹' },
  { voice_id: 'tianxin_xiaoling', name: '甜心小玲' },
  { voice_id: 'diadia_xuemei', name: '嗲嗲学妹' },
  { voice_id: 'female-shaonv-jingpin', name: '少女音色-beta' },
  { voice_id: 'Chinese (Mandarin)_Crisp_Girl', name: '清脆少女' },
  { voice_id: 'Chinese (Mandarin)_Warm_Girl', name: '温暖少女' },
  { voice_id: 'Arrogant_Miss', name: '嚣张小姐' },
  { voice_id: 'danya_xuejie', name: '淡雅学姐' },
  { voice_id: 'Chinese (Mandarin)_Gentle_Senior', name: '温柔学姐' },
  { voice_id: 'Chinese (Mandarin)_Mature_Woman', name: '傲娇御姐' },
  { voice_id: 'female-yujie-jingpin', name: '御姐音色-beta' },
];

const ROLES = [
  {
    id: 'neon',
    promptText: '欢迎回窝，反重力星钻已就绪喵~',
    relayText: '今天也一起加油喵~',
    relayEmotion: 'happy',
    relaySpeed: 1.0,
  },
  {
    id: 'hydrogen',
    promptText: '嗨嗨早呀！Hydrogen 充能百分百开机啦，今天也光速起飞！',
    relayText: '充能百分百，光速起飞啦！',
    relayEmotion: 'happy',
    relaySpeed: 1.1,
  },
  {
    id: 'carbon',
    promptText: '暗夜大门为你敞开。反重力黑猫已归位，开始今天的征途吧，哼。',
    relayText: '黑猫已归位，开始今天的征途吧，哼。',
    relayEmotion: 'neutral',
    relaySpeed: 1.0,
  },
  {
    id: 'claude',
    promptText: '回来工作区了啊。反重力环境已就绪，先喝口水再看今天的第一项需求。',
    relayText: '先喝口水，再看今天的第一项需求吧。',
    relayEmotion: 'calm',
    relaySpeed: 1.0,
  },
  {
    id: 'gpt',
    promptText: '欢迎回到星巢！白龙已展开护翼，今天打算写点什么大作？',
    relayText: '白龙已展翼，今天打算写点什么大作？',
    relayEmotion: 'happy',
    relaySpeed: 1.0,
  },
];

function parseCliArgs(argv) {
  const dryRun = argv.includes('--dry-run');
  const audition = argv.includes('--audition');
  let model = DEFAULT_MODEL;
  const idx = argv.indexOf('--model');
  if (idx !== -1 && argv[idx + 1]) {
    model = String(argv[idx + 1]).trim();
  } else {
    const eqArg = argv.find((a) => a.startsWith('--model='));
    if (eqArg) model = eqArg.slice('--model='.length).trim();
  }
  return { dryRun, audition, model: model || DEFAULT_MODEL };
}

function resolveApiKey() {
  const envKey = String(process.env.MINIMAX_API_KEY || '').trim();
  if (envKey) return { key: envKey, source: 'env:MINIMAX_API_KEY' };
  if (fs.existsSync(KEY_FILE)) {
    const fileKey = fs.readFileSync(KEY_FILE, 'utf8').trim();
    if (fileKey) return { key: fileKey, source: KEY_FILE };
  }
  return { key: '', source: '' };
}

function resolveGroupId() {
  const envGroup = String(process.env.MINIMAX_GROUP_ID || '').trim();
  if (envGroup) return envGroup;
  if (fs.existsSync(GROUP_FILE)) {
    const fileGroup = fs.readFileSync(GROUP_FILE, 'utf8').trim();
    if (fileGroup) return fileGroup;
  }
  return '';
}

function maskSecret(secret) {
  if (!secret) return '<MISSING>';
  if (secret.length <= 8) return '****';
  return `${secret.slice(0, 4)}****${secret.slice(-4)}`;
}

function buildUrl(endpoint, groupId) {
  const base = `${BASE_URL}${endpoint}`;
  return groupId ? `${base}?GroupId=${encodeURIComponent(groupId)}` : base;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * 为裸 16-bit 单声道 PCM 补全 44 字节 RIFF WAV 文件头。
 */
function ensureWavBuffer(rawBuf, sampleRate = 44100, channels = 1, bitsPerSample = 16) {
  if (rawBuf.length >= 4 && rawBuf.subarray(0, 4).toString('ascii') === 'RIFF') {
    return rawBuf;
  }
  const header = Buffer.alloc(44);
  const byteRate = (sampleRate * channels * bitsPerSample) / 8;
  const blockAlign = (channels * bitsPerSample) / 8;
  header.write('RIFF', 0, 4, 'ascii');
  header.writeUInt32LE(36 + rawBuf.length, 4);
  header.write('WAVE', 8, 4, 'ascii');
  header.write('fmt ', 12, 4, 'ascii');
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write('data', 36, 4, 'ascii');
  header.writeUInt32LE(rawBuf.length, 40);
  return Buffer.concat([header, rawBuf]);
}

function dumpLastResponse(payload) {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(LAST_RESPONSE_FILE, JSON.stringify(payload, null, 2), 'utf8');
}

function getBaseResp(data) {
  return data?.base_resp || {};
}

function isModelInvalidError(data) {
  const code = getBaseResp(data).status_code;
  const msg = String(getBaseResp(data).status_msg || data?.message || '').toLowerCase();
  return code === 2061 || (/model/.test(msg) && /(not found|not support|invalid|not exist|unsupported|不存在|无效|不支持)/.test(msg));
}

function isDuplicateVoiceError(data) {
  const code = getBaseResp(data).status_code;
  const msg = String(getBaseResp(data).status_msg || '').toLowerCase();
  return code === 2039 || /duplicate|already exist|已存在|重复/.test(msg);
}

async function fetchWithRetry(url, initFactory) {
  let lastError = null;
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt += 1) {
    if (attempt > 0) {
      await sleep(1000 * Math.pow(2, attempt - 1));
    }
    try {
      const res = await fetch(url, initFactory());
      const text = await res.text();
      let data = null;
      try {
        data = text ? JSON.parse(text) : {};
      } catch {
        data = { raw: text };
      }
      if (res.status === 429 || res.status >= 500) {
        lastError = new Error(`HTTP ${res.status}: ${text}`);
        continue;
      }
      return { httpStatus: res.status, ok: res.ok, data };
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError || new Error(`请求重试 ${MAX_RETRIES} 次后仍失败`);
}

async function uploadFile(filePath, purpose, apiKey, groupId) {
  const url = buildUrl('/v1/files/upload', groupId);
  const fileBuf = fs.readFileSync(filePath);
  const fileName = path.basename(filePath);
  const res = await fetchWithRetry(url, () => {
    const form = new FormData();
    form.append('purpose', purpose);
    form.append('file', new Blob([fileBuf], { type: 'audio/mpeg' }), fileName);
    return {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}` },
      body: form,
    };
  });
  const baseResp = getBaseResp(res.data);
  if (!res.ok || (baseResp.status_code !== undefined && baseResp.status_code !== 0)) {
    dumpLastResponse(res.data);
    throw new Error(
      `上传 ${fileName} (${purpose}) 失败: status_code=${baseResp.status_code ?? res.httpStatus} status_msg=${baseResp.status_msg || JSON.stringify(res.data)}`
    );
  }
  const fileId = res.data?.file?.file_id;
  if (!fileId) {
    dumpLastResponse(res.data);
    throw new Error(`上传 ${fileName} 成功但未返回 file.file_id`);
  }
  return fileId;
}

async function cloneOrReuseVoice(role, apiKey, groupId, cachedIds) {
  const targetVoiceId = `gemineko_${role.id}_v1`;
  if (cachedIds[role.id]) {
    console.log(`[复用声线] ${role.id} -> ${cachedIds[role.id]}`);
    return cachedIds[role.id];
  }

  const refPath = path.join(CLONE_REFS_DIR, `${role.id}.mp3`);
  if (!fs.existsSync(refPath)) {
    throw new Error(`找不到克隆参考音频: ${refPath}，请先运行 build-clone-refs.py`);
  }
  const fileId = await uploadFile(refPath, 'voice_clone', apiKey, groupId);
  console.log(`[已上传参考] ${role.id}.mp3 -> file_id=${fileId}`);
  await sleep(REQUEST_GAP_MS);

  const promptPath = path.join(CLONE_REFS_DIR, `${role.id}-prompt.mp3`);
  let promptFileId = '';
  if (fs.existsSync(promptPath)) {
    promptFileId = await uploadFile(promptPath, 'prompt_audio', apiKey, groupId);
    console.log(`[已上传提示] ${role.id}-prompt.mp3 -> file_id=${promptFileId}`);
    await sleep(REQUEST_GAP_MS);
  }

  const cloneUrl = buildUrl('/v1/voice_clone', groupId);
  const payload = {
    file_id: fileId,
    voice_id: targetVoiceId,
    need_volume_normalization: true,
  };
  if (promptFileId) {
    payload.clone_prompt = {
      prompt_audio: promptFileId,
      prompt_text: role.promptText,
    };
  }

  const res = await fetchWithRetry(cloneUrl, () => ({
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  }));

  const baseResp = getBaseResp(res.data);
  if (baseResp.status_code === 0 || isDuplicateVoiceError(res.data)) {
    cachedIds[role.id] = targetVoiceId;
    fs.mkdirSync(OUT_DIR, { recursive: true });
    fs.writeFileSync(VOICE_IDS_FILE, JSON.stringify(cachedIds, null, 2), 'utf8');
    console.log(`[克隆成功] ${role.id} -> ${targetVoiceId}`);
    await sleep(REQUEST_GAP_MS);
    return targetVoiceId;
  }

  dumpLastResponse(res.data);
  throw new Error(
    `克隆声线 ${role.id} 失败: status_code=${baseResp.status_code ?? res.httpStatus} status_msg=${baseResp.status_msg || JSON.stringify(res.data)}`
  );
}

function buildT2aPayload(modelName, voiceId, text, speed, emotion) {
  return {
    model: modelName,
    text,
    stream: false,
    language_boost: 'Chinese',
    voice_setting: {
      voice_id: voiceId,
      speed,
      vol: 1,
      pitch: 0,
      emotion,
    },
    audio_setting: {
      sample_rate: 44100,
      format: 'wav',
      channel: 1,
    },
  };
}

async function synthesizeToWav(outPath, voiceId, text, speed, emotion, activeModelRef, apiKey, groupId) {
  if (fs.existsSync(outPath) && fs.statSync(outPath).size > 44) {
    console.log(`[跳过已存在] ${outPath}`);
    return;
  }
  const url = buildUrl('/v1/t2a_v2', groupId);
  let res = await fetchWithRetry(url, () => ({
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(buildT2aPayload(activeModelRef.current, voiceId, text, speed, emotion)),
  }));

  if (isModelInvalidError(res.data) && activeModelRef.current !== FALLBACK_MODEL) {
    console.warn(`[模型回退] ${activeModelRef.current} 无效，回退至 ${FALLBACK_MODEL}`);
    activeModelRef.current = FALLBACK_MODEL;
    await sleep(REQUEST_GAP_MS);
    res = await fetchWithRetry(url, () => ({
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(buildT2aPayload(activeModelRef.current, voiceId, text, speed, emotion)),
    }));
  }

  const baseResp = getBaseResp(res.data);
  const hexAudio = res.data?.data?.audio;
  if (!res.ok || baseResp.status_code !== 0 || !hexAudio) {
    dumpLastResponse(res.data);
    throw new Error(
      `合成 ${path.basename(outPath)} 失败: status_code=${baseResp.status_code ?? res.httpStatus} status_msg=${baseResp.status_msg || 'missing data.audio'}`
    );
  }

  const rawBuf = Buffer.from(hexAudio, 'hex');
  const sr = Number(res.data?.extra_info?.audio_sample_rate) || 44100;
  fs.writeFileSync(outPath, ensureWavBuffer(rawBuf, sr));
  console.log(`[已合成] ${outPath} (sr=${sr})`);
  await sleep(REQUEST_GAP_MS);
}

function runDryRun(maskedKey, groupId, model) {
  const cachedIds = fs.existsSync(VOICE_IDS_FILE)
    ? JSON.parse(fs.readFileSync(VOICE_IDS_FILE, 'utf8'))
    : {};

  console.log(`=== MiniMax DRY RUN (model=${model}) | Bearer: ${maskedKey} | GroupId: ${groupId ? maskSecret(groupId) : 'none'} ===`);
  let uploadCount = 0;
  let cloneCount = 0;
  let synthCount = 0;

  for (const role of ROLES) {
    const voiceId = cachedIds[role.id] || `gemineko_${role.id}_v1`;
    const hasPrompt = fs.existsSync(path.join(CLONE_REFS_DIR, `${role.id}-prompt.mp3`));
    uploadCount += 1;
    console.log(`[上传 #${uploadCount}] POST ${buildUrl('/v1/files/upload', groupId)} -> ${role.id}.mp3 (voice_clone${hasPrompt ? ' + prompt_audio' : ''})`);

    cloneCount += 1;
    console.log(`[克隆 #${cloneCount}] POST ${buildUrl('/v1/voice_clone', groupId)} -> voice_id=${voiceId} (纯注册不含试听), prompt=${hasPrompt ? role.promptText : 'none'}`);

    synthCount += 1;
    console.log(`[预览 #${synthCount}] POST ${buildUrl('/v1/t2a_v2', groupId)} -> ${role.id}-preview.wav (emotion=happy, speed=1.0)`);

    for (let t = 1; t <= 3; t += 1) {
      synthCount += 1;
      console.log(`[合成 #${synthCount}] POST ${buildUrl('/v1/t2a_v2', groupId)} -> ${role.id}-chorus-${t}.wav (emotion=happy, speed=1.0)`);
    }
    for (let t = 1; t <= 2; t += 1) {
      synthCount += 1;
      console.log(`[合成 #${synthCount}] POST ${buildUrl('/v1/t2a_v2', groupId)} -> ${role.id}-relay-${t}.wav (emotion=${role.relayEmotion}, speed=${role.relaySpeed})`);
    }
  }
  console.log(`=== DRY RUN 完成：共 ${uploadCount} 组参考上传 + ${cloneCount} 次克隆 + ${synthCount} 次 t2a_v2 合成（含 5 条预览）===`);
}

function calcWavDurationSec(wavBuf) {
  if (!Buffer.isBuffer(wavBuf) || wavBuf.length <= 44) return 0;
  const channels = wavBuf.readUInt16LE(22) || 1;
  const sampleRate = wavBuf.readUInt32LE(24) || 44100;
  const bitsPerSample = wavBuf.readUInt16LE(34) || 16;
  const byteRate = sampleRate * channels * (bitsPerSample / 8);
  if (!byteRate) return 0;
  return Number(((wavBuf.length - 44) / byteRate).toFixed(2));
}

async function runSystemAudition(activeModelRef, apiKey, groupId) {
  fs.mkdirSync(AUDITION_SYSTEM_DIR, { recursive: true });
  const manifest = [];
  const errors = [];

  for (let i = 0; i < SYSTEM_AUDITION_CANDIDATES.length; i += 1) {
    const item = SYSTEM_AUDITION_CANDIDATES[i];
    const indexStr = String(i + 1).padStart(2, '0');
    const slug = item.voice_id.replace(/[\s()]+/g, '');
    const fileName = `${indexStr}-${slug}.wav`;
    const outPath = path.join(AUDITION_SYSTEM_DIR, fileName);

    try {
      await synthesizeToWav(outPath, item.voice_id, AUDITION_TEXT, 1.0, 'happy', activeModelRef, apiKey, groupId);
      const duration = calcWavDurationSec(fs.readFileSync(outPath));
      manifest.push({
        index: indexStr,
        voice_id: item.voice_id,
        name: item.name,
        file: outPath.replace(/\\/g, '/'),
        duration,
      });
    } catch (err) {
      console.warn(`[试听跳过] ${indexStr} ${item.name} (${item.voice_id}): ${err.message}`);
      errors.push({ index: indexStr, voice_id: item.voice_id, name: item.name, error: err.message });
    }
  }

  const manifestPath = path.join(AUDITION_SYSTEM_DIR, 'manifest.json');
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), 'utf8');
  console.log(`系统音色试听完成：成功 ${manifest.length}/${SYSTEM_AUDITION_CANDIDATES.length}，清单已写入 ${manifestPath}`);
  if (errors.length > 0) {
    console.warn('失败项:', JSON.stringify(errors));
  }
}

async function main() {
  const { dryRun, audition, model } = parseCliArgs(process.argv.slice(2));
  const { key, source } = resolveApiKey();
  const groupId = resolveGroupId();

  if (dryRun) {
    runDryRun(maskSecret(key), groupId, model);
    return;
  }

  if (!key) {
    console.error(
      '错误：未检测到 MINIMAX_API_KEY。\n' +
        '请将国内版 API Key 写入被 gitignore 忽略的文件：tmp/startup-assets/minimax.key\n' +
        '或设置环境变量 MINIMAX_API_KEY 后重试。'
    );
    process.exit(3);
  }

  console.log(`已加载 MiniMax API Key (来源: ${source}, ${maskSecret(key)}, model=${model})`);
  const activeModelRef = { current: model };

  if (audition) {
    await runSystemAudition(activeModelRef, key, groupId);
    return;
  }

  fs.mkdirSync(VOICES_DIR, { recursive: true });

  const cachedIds = fs.existsSync(VOICE_IDS_FILE)
    ? JSON.parse(fs.readFileSync(VOICE_IDS_FILE, 'utf8'))
    : {};

  for (const role of ROLES) {
    const voiceId = await cloneOrReuseVoice(role, key, groupId, cachedIds);

    const previewPath = path.join(VOICES_DIR, `${role.id}-preview.wav`);
    await synthesizeToWav(previewPath, voiceId, CLONE_DEMO_TEXT, 1.0, 'happy', activeModelRef, key, groupId);

    for (let t = 1; t <= 3; t += 1) {
      const outPath = path.join(VOICES_DIR, `${role.id}-chorus-${t}.wav`);
      await synthesizeToWav(outPath, voiceId, CHORUS_TEXT, 1.0, 'happy', activeModelRef, key, groupId);
    }
    for (let t = 1; t <= 2; t += 1) {
      const outPath = path.join(VOICES_DIR, `${role.id}-relay-${t}.wav`);
      await synthesizeToWav(outPath, voiceId, role.relayText, role.relaySpeed, role.relayEmotion, activeModelRef, key, groupId);
    }
  }

  console.log(`所有 5 角色 MiniMax 干声合成完成！（实际模型: ${activeModelRef.current}）`);
}

main().catch((err) => {
  console.error('执行失败:', err);
  process.exit(1);
});
