#!/usr/bin/env node
/**
 * @file 构建 Gemineko Hive Windows 原生可视化安装器 (.exe)。
 * 特性：
 * 1. 从 assets/logo.png 生成多尺寸 PNG-in-ICO 图标；
 * 2. 每次构建随机生成 256-bit 主密钥与独立 128-bit 盐值，对作者/GitHub/QQ 群/防倒卖声明/下载源执行流加密与分散掩码；
 * 3. 计算受保护品牌字段的复合 SHA-256 摘要并掩码嵌入，运行时每次切步与安装前交叉自校验防篡改；
 * 4. 调用 MinGW-w64 g++ + windres 编译零外部运行依赖的静态单文件 x64 GUI exe，并自动做二进制零明文安全扫描。
 */
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BRAND_META } from '../src/meta/brand.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');
const INSTALLER_SRC_DIR = path.join(REPO_ROOT, 'installer', 'win');
const TMP_BUILD_DIR = path.join(REPO_ROOT, 'tmp', 'win-installer');
const OUT_RELEASE_DIR = path.join(REPO_ROOT, 'dist-release');

function rotl32(x, r) {
  return (((x << r) | (x >>> (32 - r))) >>> 0);
}

/**
 * 与 installer/win/vault_crypto.hpp 逐位一致的非线性 ARX 密钥流发生器。
 */
function createStreamState(masterBuf, salts) {
  const m = new Uint32Array(8);
  for (let i = 0; i < 8; i++) {
    m[i] = masterBuf.readUInt32LE(i * 4);
  }
  const st = {
    s0: (m[0] ^ m[4] ^ salts[0]) >>> 0,
    s1: (m[1] ^ m[5] ^ salts[1]) >>> 0,
    s2: (m[2] ^ m[6] ^ salts[2]) >>> 0,
    s3: (m[3] ^ m[7] ^ salts[3]) >>> 0,
  };
  const nextWord = () => {
    st.s0 = (st.s0 + st.s1) >>> 0;
    st.s1 = (rotl32(st.s1, 7) ^ st.s0) >>> 0;
    st.s2 = (st.s2 + st.s3) >>> 0;
    st.s3 = (rotl32(st.s3, 13) ^ st.s2) >>> 0;
    st.s0 = (rotl32(st.s0, 16) ^ st.s3) >>> 0;
    st.s2 = (st.s2 ^ 0x9e3779b9) >>> 0;
    st.s1 = (st.s1 + st.s2) >>> 0;
    return (((st.s0 ^ st.s1) + rotl32((st.s2 ^ st.s3) >>> 0, 5)) >>> 0);
  };
  for (let r = 0; r < 8; r++) nextWord();
  return nextWord;
}

/**
 * 加密单条 UTF-8 字符串，返回密文字节数组与 4 个 uint32 盐值。
 * @param {string} plain
 * @param {Buffer} masterBuf
 */
export function encryptVaultString(plain, masterBuf) {
  const bytes = Buffer.from(String(plain), 'utf8');
  const saltBuf = crypto.randomBytes(16);
  const salts = [
    saltBuf.readUInt32LE(0),
    saltBuf.readUInt32LE(4),
    saltBuf.readUInt32LE(8),
    saltBuf.readUInt32LE(12),
  ];
  const nextWord = createStreamState(masterBuf, salts);
  const cipher = Buffer.alloc(bytes.length);
  let prev = ((salts[0] ^ salts[3]) & 0xff) >>> 0;
  for (let i = 0; i < bytes.length; i++) {
    const w = nextWord();
    const ks = ((w ^ (w >>> 8) ^ (w >>> 16) ^ (w >>> 24)) & 0xff) >>> 0;
    const c = (bytes[i] ^ ks ^ prev) & 0xff;
    cipher[i] = c;
    prev = (c + 31) & 0xff;
  }
  return { cipher, salts };
}

/**
 * 对应 C++ 侧解密函数，用于构建脚本自检与自动化单测校验加解密可逆性。
 */
export function decryptVaultString(cipher, salts, masterBuf) {
  const nextWord = createStreamState(masterBuf, salts);
  const out = Buffer.alloc(cipher.length);
  let prev = ((salts[0] ^ salts[3]) & 0xff) >>> 0;
  for (let i = 0; i < cipher.length; i++) {
    const w = nextWord();
    const ks = ((w ^ (w >>> 8) ^ (w >>> 16) ^ (w >>> 24)) & 0xff) >>> 0;
    const c = cipher[i];
    out[i] = (c ^ ks ^ prev) & 0xff;
    prev = (c + 31) & 0xff;
  }
  return out.toString('utf8');
}

/**
 * 构造受保护的品牌与下载源字典（全部走编译期动态流加密 + 复合 SHA-256 防篡改）。
 */
export function buildProtectedBrandPayload(version = BRAND_META.version) {
  const qqGroup = BRAND_META.sponsor?.qqGroup || '973540084';
  const qqJoinUrl = BRAND_META.sponsor?.qqGroupJoinUrl || '';
  const author = BRAND_META.author?.name || 'AEmbers';
  const repoSlug = BRAND_META.repoSlug || 'AEmbers/gemineko-hive';
  const repoUrl = BRAND_META.repoUrl || `https://github.com/${repoSlug}`;

  return {
    app_title: `Gemineko Hive · 基米窝 安装向导`,
    version_str: String(version || '1.0.1'),
    author_name: author,
    repo_slug: repoSlug,
    repo_url: repoUrl,
    qq_group: qqGroup,
    qq_join_url: qqJoinUrl,
    free_notice:
      `本软件《Gemineko Hive · 基米窝》完全免费开源（引擎 MITNC-1.0 / 同人素材 CC BY-NC-SA 4.0）。\r\n` +
      `官方作者：${author}\r\n` +
      `开源仓库：${repoUrl}\r\n` +
      `官方免费 QQ 交流群：${qqGroup}\r\n\r\n` +
      `【防倒卖声明】如果您是通过咸鱼、淘宝、拼多多或任何第三方渠道付费购买获得本安装器，请立即申请全额退款并举报倒卖商家！`,
    confirm_checkbox: `我已确认本软件为免费开源项目（官方作者 ${author}，官方免费 QQ 群 ${qqGroup}，非付费商品）`,
    badge_free: ` · 免费开源`,
    step0_hint: `第 1 步 / 共 4 步 · 免费开源确认与官方信息核对`,
    must_confirm_msg: `请先勾选确认本软件为免费开源项目，再继续安装。`,
    tamper_title: `安全校验失败`,
    tamper_msg: `检测到本安装程序已被非官方修改或篡改，已中止运行。请前往官方开源仓库免费获取正版安装器。`,
    api_release_url: `https://api.github.com/repos/${repoSlug}/releases/latest`,
    raw_pkg_url: `https://raw.githubusercontent.com/${repoSlug}/main/package.json`,
    mirror_1_prefix: `https://codeload.github.com/${repoSlug}/tar.gz/refs/tags/v`,
    mirror_2_prefix: `https://github.com/${repoSlug}/archive/refs/tags/v`,
    mirror_3_prefix: `https://ghfast.top/https://github.com/${repoSlug}/archive/refs/tags/v`,
    mirror_4_prefix: `https://gh-proxy.com/https://github.com/${repoSlug}/archive/refs/tags/v`,
  };
}

/**
 * 计算受保护核心字段的复合 SHA-256（顺序与 C++ 侧 verifyBrandIntegrity 严格一致）。
 */
export const INTEGRITY_FIELDS = [
  'author_name',
  'repo_slug',
  'repo_url',
  'qq_group',
  'qq_join_url',
  'free_notice',
  'confirm_checkbox',
  'api_release_url',
  'mirror_1_prefix',
  'mirror_2_prefix',
  'mirror_3_prefix',
  'mirror_4_prefix',
];

export function computePayloadIntegrityHash(payload) {
  const joined = INTEGRITY_FIELDS.map((k) => `${k}=${payload[k]}`).join('\n|\n');
  return crypto.createHash('sha256').update(Buffer.from(joined, 'utf8')).digest();
}

function fmtHexBytes(buf) {
  return Array.from(buf)
    .map((b) => `0x${b.toString(16).padStart(2, '0')}`)
    .join(', ');
}

/**
 * 生成 C++ 加密 Vault 头文件（每次构建随机密钥 + 拆分主密钥 + 掩码摘要）。
 */
export function generateVaultHeaderSource(payload) {
  const master = crypto.randomBytes(32);
  const keyA = crypto.randomBytes(32);
  const keyB = Buffer.alloc(32);
  // 令 keyA[i] ^ keyB[31 - i] ^ mix === master[i]
  for (let i = 0; i < 32; i++) {
    const mix = (i * 73 + 0x5a) & 0xff;
    keyB[31 - i] = master[i] ^ keyA[i] ^ mix;
  }

  const digest = computePayloadIntegrityHash(payload);
  const digestMask = crypto.randomBytes(32);
  const digestMasked = Buffer.alloc(32);
  for (let i = 0; i < 32; i++) {
    digestMasked[i] = digest[i] ^ digestMask[i] ^ ((i * 29 + 0x3c) & 0xff);
  }

  const lines = [
    '#pragma once',
    '// Auto-generated by scripts/build-win-installer.mjs — DO NOT COMMIT.',
    '#include "vault_crypto.hpp"',
    '',
    'namespace gk_vault_data {',
    `static const uint8_t K_PART_A[32] = { ${fmtHexBytes(keyA)} };`,
    `static const uint8_t K_PART_B[32] = { ${fmtHexBytes(keyB)} };`,
    `static const uint8_t D_MASK[32]   = { ${fmtHexBytes(digestMask)} };`,
    `static const uint8_t D_VAL[32]    = { ${fmtHexBytes(digestMasked)} };`,
    '',
  ];

  for (const [key, val] of Object.entries(payload)) {
    const { cipher, salts } = encryptVaultString(val, master);
    const roundtrip = decryptVaultString(cipher, salts, master);
    if (roundtrip !== val) {
      throw new Error(`Vault 加密自检失败: ${key}`);
    }
    const id = key.toUpperCase();
    lines.push(`static const uint8_t B_${id}[${cipher.length}] = { ${fmtHexBytes(cipher)} };`);
    lines.push(
      `static const gk_vault::EncodedBlob E_${id} = { B_${id}, ${cipher.length}, ` +
        `0x${salts[0].toString(16)}U, 0x${salts[1].toString(16)}U, ` +
        `0x${salts[2].toString(16)}U, 0x${salts[3].toString(16)}U };`
    );
  }

  lines.push('');
  lines.push('struct DecryptedBrand {');
  for (const key of Object.keys(payload)) {
    lines.push(`  std::string ${key};`);
  }
  lines.push('};');
  lines.push('');
  lines.push('static inline bool loadAndVerifyBrand(DecryptedBrand& out) {');
  lines.push('  uint8_t master[32] = {};');
  lines.push('  gk_vault::deriveMasterKey(K_PART_A, K_PART_B, master);');
  for (const key of Object.keys(payload)) {
    lines.push(`  out.${key} = gk_vault::decryptUtf8(E_${key.toUpperCase()}, master);`);
  }
  lines.push('  std::string joined;');
  for (let i = 0; i < INTEGRITY_FIELDS.length; i++) {
    const f = INTEGRITY_FIELDS[i];
    if (i > 0) lines.push('  joined += "\\n|\\n";');
    lines.push(`  joined += "${f}=";`);
    lines.push(`  joined += out.${f};`);
  }
  lines.push('  uint8_t actual[32] = {};');
  lines.push('  if (!gk_vault::computeSha256(reinterpret_cast<const uint8_t*>(joined.data()), joined.size(), actual)) {');
  lines.push('    SecureZeroMemory(master, sizeof(master));');
  lines.push('    return false;');
  lines.push('  }');
  lines.push('  uint8_t expected[32] = {};');
  lines.push('  for (int i = 0; i < 32; ++i) {');
  lines.push('    expected[i] = static_cast<uint8_t>(D_VAL[i] ^ D_MASK[i] ^ static_cast<uint8_t>((i * 29 + 0x3C) & 0xFF));');
  lines.push('  }');
  lines.push('  SecureZeroMemory(master, sizeof(master));');
  lines.push('  bool ok = gk_vault::constantTimeEquals32(actual, expected);');
  lines.push('  SecureZeroMemory(actual, sizeof(actual));');
  lines.push('  SecureZeroMemory(expected, sizeof(expected));');
  lines.push('  return ok;');
  lines.push('}');
  lines.push('} // namespace gk_vault_data');
  lines.push('');

  return lines.join('\n');
}

/**
 * 将 assets/logo.png 打包为标准 PNG-in-ICO（256x256 原生支持 Vista/Win7/Win10/Win11，零外部依赖）。
 */
function buildPngIcoFromLogo(logoPngPath, outIcoPath) {
  const pngBuf = fs.readFileSync(logoPngPath);
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type = ICO
  header.writeUInt16LE(1, 4); // count = 1

  const entry = Buffer.alloc(16);
  entry[0] = 0; // 0 表示 256px
  entry[1] = 0;
  entry[2] = 0;
  entry[3] = 0;
  entry.writeUInt16LE(1, 4); // planes
  entry.writeUInt16LE(32, 6); // bpp
  entry.writeUInt32LE(pngBuf.length, 8);
  entry.writeUInt32LE(22, 12); // offset = 6 + 16

  fs.writeFileSync(outIcoPath, Buffer.concat([header, entry, pngBuf]));
}

/**
 * 扫描最终 .exe 二进制，强制断言不包含任何敏感品牌明文（UTF-8 与 UTF-16LE 双检）。
 */
export function scanExeForPlaintextLeaks(exePath, forbiddenTokens) {
  const buf = fs.readFileSync(exePath);
  const leaked = [];
  for (const tok of forbiddenTokens) {
    const utf8 = Buffer.from(tok, 'utf8');
    const utf16 = Buffer.from(tok, 'utf16le');
    if (buf.indexOf(utf8) !== -1 || buf.indexOf(utf16) !== -1) {
      leaked.push(tok);
    }
  }
  return leaked;
}

export function buildWindowsInstaller({ version = BRAND_META.version } = {}) {
  fs.mkdirSync(TMP_BUILD_DIR, { recursive: true });
  fs.mkdirSync(OUT_RELEASE_DIR, { recursive: true });

  const payload = buildProtectedBrandPayload(version);
  const vaultHeaderPath = path.join(TMP_BUILD_DIR, 'generated_vault.hpp');
  fs.writeFileSync(vaultHeaderPath, generateVaultHeaderSource(payload), 'utf8');

  // 准备资源文件（复制到 tmp 编译目录，便于 windres 相对路径引用）
  buildPngIcoFromLogo(path.join(REPO_ROOT, 'assets', 'logo.png'), path.join(TMP_BUILD_DIR, 'gemineko.ico'));
  fs.copyFileSync(path.join(INSTALLER_SRC_DIR, 'manifest.xml'), path.join(TMP_BUILD_DIR, 'manifest.xml'));
  fs.copyFileSync(path.join(INSTALLER_SRC_DIR, 'resource.rc'), path.join(TMP_BUILD_DIR, 'resource.rc'));

  const resObj = path.join(TMP_BUILD_DIR, 'resource.o');
  execFileSync('windres', ['-i', path.join(TMP_BUILD_DIR, 'resource.rc'), '-o', resObj, '-O', 'coff'], {
    cwd: TMP_BUILD_DIR,
    stdio: 'inherit',
  });

  const outExe = path.join(OUT_RELEASE_DIR, `Gemineko-Hive-Setup-v${version}-x64.exe`);
  const gppArgs = [
    '-std=c++17',
    '-Os',
    '-s',
    '-fno-ident',
    '-fno-rtti',
    '-fvisibility=hidden',
    '-ffunction-sections',
    '-fdata-sections',
    '-Wl,--gc-sections',
    '-mwindows',
    '-municode',
    '-DUNICODE',
    '-D_UNICODE',
    `-I${INSTALLER_SRC_DIR}`,
    `-I${TMP_BUILD_DIR}`,
    path.join(INSTALLER_SRC_DIR, 'main.cpp'),
    resObj,
    '-o',
    outExe,
    '-static',
    '-static-libgcc',
    '-static-libstdc++',
    '-lwinhttp',
    '-lbcrypt',
    '-lcomctl32',
    '-lshell32',
    '-lole32',
    '-lshlwapi',
    '-lgdi32',
    '-lmsimg32',
    '-luser32',
  ];
  execFileSync('g++', gppArgs, { cwd: REPO_ROOT, stdio: 'inherit' });
  try {
    execFileSync('strip', ['--strip-all', outExe], { stdio: 'ignore' });
  } catch {
    /* 已在 g++ 阶段 -s 剥离符号 */
  }

  // 强制执行二进制零明文防倒卖自检（注意：manifest.xml 里不放敏感品牌字符串）
  const forbidden = [
    payload.author_name,
    payload.qq_group,
    payload.repo_slug,
    'github.com/AEmbers',
    'ghfast.top',
    'gh-proxy.com',
    '防倒卖声明',
    '免费开源',
  ];
  const leaked = scanExeForPlaintextLeaks(outExe, forbidden);
  if (leaked.length > 0) {
    throw new Error(`安全自检失败：生成的 .exe 中检测到未加密明文：${leaked.join(', ')}`);
  }

  const stat = fs.statSync(outExe);
  const sha256 = crypto.createHash('sha256').update(fs.readFileSync(outExe)).digest('hex');
  return { outExe, sizeBytes: stat.size, sha256, version };
}

const isCli = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isCli) {
  const res = buildWindowsInstaller();
  console.log(
    `[build-win-installer] Built ${res.outExe} (${(res.sizeBytes / 1024).toFixed(1)} KB, SHA256=${res.sha256.slice(0, 16)}...)`
  );
  console.log('[build-win-installer] Zero-plaintext anti-tamper scan PASSED.');
}
