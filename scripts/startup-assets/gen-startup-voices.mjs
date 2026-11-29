/**
 * @file 使用 Gemini API Voice Design（gemini-3.8-flash-tts）为 5 位角色生成齐声干声与接力尾句。
 *
 * 用法：
 *   node scripts/startup-assets/gen-startup-voices.mjs [--dry-run]
 *
 * API Key 读取顺序：
 *   1. 环境变量 GEMINI_API_KEY
 *   2. 仓库 tmp/startup-assets/gemini.key 文件（自动去除首尾空白）
 */

import fs from 'node:fs';
import path from 'node:path';

const BASE_URL = 'https://generativelanguage.googleapis.com/v1beta';
const MODEL = 'gemini-3.8-flash-tts';
const REQUEST_GAP_MS = 1500;
const MAX_RETRIES = 3;

const OUT_DIR = path.resolve('tmp/startup-assets');
const VOICES_DIR = path.join(OUT_DIR, 'voices');
const KEY_FILE = path.join(OUT_DIR, 'gemini.key');
const VOICE_IDS_FILE = path.join(OUT_DIR, 'voice-ids.json');

const CHORUS_TEXT = '欢迎回家，主人~';
const CHORUS_STYLE = 'warm joyful welcome-home greeting, steady unhurried even tempo, gentle smile';

const ROLES = [
  {
    id: 'neon',
    persona:
      'A sweet, soft, bright 16-year-old anime catgirl, clear delicate high register, cute and cheerful, speaks Mandarin Chinese with a gentle playful lilt.',
    relayText: '今天也一起加油喵~',
    relayStyle: 'cheerful and sweet',
  },
  {
    id: 'hydrogen',
    persona:
      'An energetic bubbly 16-year-old anime girl, bright crisp high voice, lively and eager, speaks Mandarin Chinese with sparkling enthusiasm.',
    relayText: '充能百分百，光速起飞啦！',
    relayStyle: 'excited, quick and bright',
  },
  {
    id: 'carbon',
    persona:
      'A sweet 16-year-old anime catgirl with a clear youthful voice who acts cool and composed, slightly lower steady delivery with a hint of tsundere pout, Mandarin Chinese.',
    relayText: '黑猫已归位，开始今天的征途吧，哼。',
    relayStyle: 'cool, composed, slight pout',
  },
  {
    id: 'claude',
    persona:
      'A calm intellectual 21-year-old young woman, warm mid-low voice with soft velvety texture, relaxed, measured and gentle, natural conversational Mandarin Chinese, never shrill.',
    relayText: '先喝口水，再看今天的第一项需求吧。',
    relayStyle: 'calm, gentle and caring',
  },
  {
    id: 'gpt',
    persona:
      'A dignified confident 25-year-old young woman, full rich poised mid-range voice, elegant and assured like a graceful elder sister, Mandarin Chinese.',
    relayText: '白龙已展翼，今天打算写点什么大作？',
    relayStyle: 'confident, elegant and warm',
  },
];

function resolveApiKey() {
  const envKey = String(process.env.GEMINI_API_KEY || '').trim();
  if (envKey) return { key: envKey, source: 'env:GEMINI_API_KEY' };
  if (fs.existsSync(KEY_FILE)) {
    const fileKey = fs.readFileSync(KEY_FILE, 'utf8').trim();
    if (fileKey) return { key: fileKey, source: KEY_FILE };
  }
  return { key: '', source: '' };
}

function maskKey(key) {
  if (!key) return '<MISSING_GEMINI_API_KEY>';
  if (key.length <= 8) return '****';
  return `${key.slice(0, 4)}****${key.slice(-4)}`;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * 为裸 24kHz / 16-bit / 单声道 PCM 补全 44 字节 RIFF WAV 文件头。
 */
function ensureWavBuffer(rawBuf, sampleRate = 24000, channels = 1, bitsPerSample = 16) {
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
  header.writeUInt16LE(1, 20); // PCM
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write('data', 36, 4, 'ascii');
  header.writeUInt32LE(rawBuf.length, 40);
  return Buffer.concat([header, rawBuf]);
}

function buildCreateVoiceBody(role, languageCode = 'cmn-CN') {
  const voice = {
    model: MODEL,
    type: 'prompted',
    display_name: `gemineko-${role.id}`,
    gender: 'female',
    prompted: { input: role.persona },
  };
  if (languageCode) {
    voice.language_code = languageCode;
  }
  return { store: true, voice };
}

function buildSynthesizeBody(voiceId, text, style) {
  return {
    model: MODEL,
    input: [
      {
        type: 'user_input',
        content: [
          {
            type: 'text',
            text,
            annotations: [
              {
                type: 'speech_metadata',
                style,
              },
            ],
          },
        ],
      },
    ],
    response_format: { type: 'audio' },
    generation_config: {
      speech_config: [{ voice: voiceId }],
    },
  };
}

function extractAudioBase64(json) {
  if (json?.output_audio?.data) return json.output_audio.data;
  const steps = Array.isArray(json?.steps) ? json.steps : [];
  const audioChunks = [];
  for (const step of steps) {
    if (step?.type !== 'model_output') continue;
    const contents = Array.isArray(step.content) ? step.content : [];
    for (const item of contents) {
      if (item?.type === 'audio' && item?.data) {
        audioChunks.push(item.data);
      }
    }
  }
  return audioChunks.length > 0 ? audioChunks[audioChunks.length - 1] : '';
}

async function postJsonWithRetry(endpoint, apiKey, body) {
  const url = `${BASE_URL}${endpoint}`;
  let lastError = null;
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt += 1) {
    if (attempt > 0) {
      const backoff = 1500 * Math.pow(2, attempt - 1);
      await sleep(backoff);
    }
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'x-goog-api-key': apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });
    const text = await res.text();
    let data = null;
    try {
      data = text ? JSON.parse(text) : {};
    } catch {
      data = { raw: text };
    }
    if (res.ok) {
      return { ok: true, status: res.status, data };
    }
    if (res.status === 429 || res.status >= 500) {
      lastError = new Error(`HTTP ${res.status}: ${text}`);
      continue;
    }
    return { ok: false, status: res.status, data, raw: text };
  }
  throw lastError || new Error(`Request failed after ${MAX_RETRIES} retries`);
}

async function createOrReuseVoice(role, apiKey, cachedIds) {
  if (cachedIds[role.id]) {
    console.log(`[复用声线] ${role.id} -> ${cachedIds[role.id]}`);
    return cachedIds[role.id];
  }

  const langCandidates = ['cmn-CN', 'zh-CN', null];
  let resp = null;
  for (const lang of langCandidates) {
    const body = buildCreateVoiceBody(role, lang);
    resp = await postJsonWithRetry('/voices', apiKey, body);
    await sleep(REQUEST_GAP_MS);
    if (resp.ok) break;

    const errStr = JSON.stringify(resp.data || resp.raw || '').toLowerCase();
    if (resp.status === 400 && errStr.includes('language_code')) {
      console.warn(`[回退语言码] ${role.id} language_code=${lang} 被拒，尝试下一候选...`);
      continue;
    }
    throw new Error(`创建声线 ${role.id} 失败 (${resp.status}): ${JSON.stringify(resp.data)}`);
  }

  if (!resp?.ok || !resp.data?.id) {
    throw new Error(`创建声线 ${role.id} 失败: ${JSON.stringify(resp?.data)}`);
  }

  const voiceId = resp.data.id;
  cachedIds[role.id] = voiceId;
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(VOICE_IDS_FILE, JSON.stringify(cachedIds, null, 2), 'utf8');

  const previewB64 = resp.data?.sample_audio?.data;
  if (previewB64) {
    fs.mkdirSync(VOICES_DIR, { recursive: true });
    const previewPath = path.join(VOICES_DIR, `${role.id}-preview.wav`);
    fs.writeFileSync(previewPath, ensureWavBuffer(Buffer.from(previewB64, 'base64')));
    console.log(`[建声线成功] ${role.id} -> ${voiceId} (试听已存 ${previewPath})`);
  } else {
    console.log(`[建声线成功] ${role.id} -> ${voiceId}`);
  }
  return voiceId;
}

function runDryRun(maskedKey) {
  const cachedIds = fs.existsSync(VOICE_IDS_FILE)
    ? JSON.parse(fs.readFileSync(VOICE_IDS_FILE, 'utf8'))
    : {};

  console.log(`=== DRY RUN (${MODEL}) | x-goog-api-key: ${maskedKey} ===`);
  let createCount = 0;
  let synthCount = 0;

  for (const role of ROLES) {
    createCount += 1;
    const createBody = buildCreateVoiceBody(role, 'cmn-CN');
    console.log(`\n[建声线请求 #${createCount}] POST ${BASE_URL}/voices`);
    console.log(JSON.stringify(createBody, null, 2));

    const placeholderVoiceId = cachedIds[role.id] || `<VOICE_ID_${role.id.toUpperCase()}>`;

    for (let t = 1; t <= 3; t += 1) {
      synthCount += 1;
      const body = buildSynthesizeBody(placeholderVoiceId, CHORUS_TEXT, CHORUS_STYLE);
      console.log(`\n[合成请求 #${synthCount}] POST ${BASE_URL}/interactions -> ${role.id}-chorus-${t}.wav`);
      console.log(JSON.stringify(body, null, 2));
    }

    for (let t = 1; t <= 2; t += 1) {
      synthCount += 1;
      const body = buildSynthesizeBody(placeholderVoiceId, role.relayText, role.relayStyle);
      console.log(`\n[合成请求 #${synthCount}] POST ${BASE_URL}/interactions -> ${role.id}-relay-${t}.wav`);
      console.log(JSON.stringify(body, null, 2));
    }
  }

  console.log(`\n=== DRY RUN 完成：共 ${createCount} 个建声线请求 + ${synthCount} 个合成请求 ===`);
}

async function main() {
  const dryRun = process.argv.includes('--dry-run');
  const { key, source } = resolveApiKey();

  if (dryRun) {
    runDryRun(maskKey(key));
    return;
  }

  if (!key) {
    console.error(
      '错误：未检测到 GEMINI_API_KEY。\n' +
        '请通过以下任一方式提供后重试：\n' +
        '  1. 将 Key 写入被 gitignore 忽略的文件：tmp/startup-assets/gemini.key\n' +
        '  2. 设置环境变量 GEMINI_API_KEY'
    );
    process.exit(3);
  }

  console.log(`已加载 Gemini API Key (来源: ${source}, ${maskKey(key)})`);
  fs.mkdirSync(VOICES_DIR, { recursive: true });

  const cachedIds = fs.existsSync(VOICE_IDS_FILE)
    ? JSON.parse(fs.readFileSync(VOICE_IDS_FILE, 'utf8'))
    : {};

  for (const role of ROLES) {
    const voiceId = await createOrReuseVoice(role, key, cachedIds);

    for (let t = 1; t <= 3; t += 1) {
      const outPath = path.join(VOICES_DIR, `${role.id}-chorus-${t}.wav`);
      if (fs.existsSync(outPath) && fs.statSync(outPath).size > 44) {
        console.log(`[跳过已存在] ${outPath}`);
        continue;
      }
      const body = buildSynthesizeBody(voiceId, CHORUS_TEXT, CHORUS_STYLE);
      const resp = await postJsonWithRetry('/interactions', key, body);
      if (!resp.ok) {
        throw new Error(`合成 ${role.id}-chorus-${t} 失败 (${resp.status}): ${JSON.stringify(resp.data)}`);
      }
      const b64 = extractAudioBase64(resp.data);
      if (!b64) {
        throw new Error(`合成 ${role.id}-chorus-${t} 返回中未找到音频数据`);
      }
      fs.writeFileSync(outPath, ensureWavBuffer(Buffer.from(b64, 'base64')));
      console.log(`[已合成] ${outPath}`);
      await sleep(REQUEST_GAP_MS);
    }

    for (let t = 1; t <= 2; t += 1) {
      const outPath = path.join(VOICES_DIR, `${role.id}-relay-${t}.wav`);
      if (fs.existsSync(outPath) && fs.statSync(outPath).size > 44) {
        console.log(`[跳过已存在] ${outPath}`);
        continue;
      }
      const body = buildSynthesizeBody(voiceId, role.relayText, role.relayStyle);
      const resp = await postJsonWithRetry('/interactions', key, body);
      if (!resp.ok) {
        throw new Error(`合成 ${role.id}-relay-${t} 失败 (${resp.status}): ${JSON.stringify(resp.data)}`);
      }
      const b64 = extractAudioBase64(resp.data);
      if (!b64) {
        throw new Error(`合成 ${role.id}-relay-${t} 返回中未找到音频数据`);
      }
      fs.writeFileSync(outPath, ensureWavBuffer(Buffer.from(b64, 'base64')));
      console.log(`[已合成] ${outPath}`);
      await sleep(REQUEST_GAP_MS);
    }
  }

  console.log('所有 5 角色干声合成完成！');
}

main().catch((err) => {
  console.error('执行失败:', err);
  process.exit(1);
});
