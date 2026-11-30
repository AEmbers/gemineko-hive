#pragma once
/**
 * @file 运行时加密字符串解密引擎与 Windows CNG SHA-256 防篡改自校验模块。
 * 配合 scripts/build-win-installer.mjs 每次构建随机生成的密钥与分散字节块，
 * 杜绝十六进制编辑器/strings 工具直接搜索并篡改作者、GitHub 地址与 QQ 群号。
 */
#include <windows.h>
#include <bcrypt.h>
#include <cstdint>
#include <cstring>
#include <string>
#include <vector>

namespace gk_vault {

struct EncodedBlob {
  const uint8_t* data;
  size_t len;
  uint32_t salt0;
  uint32_t salt1;
  uint32_t salt2;
  uint32_t salt3;
};

static inline uint32_t rotl32(uint32_t x, unsigned r) {
  return (x << r) | (x >> (32U - r));
}

// 轻量确定性非线性 ARX 密钥流生成器（与 build-win-installer.mjs 严格逐位一致）
static inline uint32_t nextStreamWord(uint32_t& s0, uint32_t& s1, uint32_t& s2, uint32_t& s3) {
  s0 += s1;
  s1 = rotl32(s1, 7) ^ s0;
  s2 += s3;
  s3 = rotl32(s3, 13) ^ s2;
  s0 = rotl32(s0, 16) ^ s3;
  s2 ^= 0x9E3779B9U;
  s1 += s2;
  return (s0 ^ s1) + rotl32(s2 ^ s3, 5);
}

static inline void deriveMasterKey(const uint8_t* kA, const uint8_t* kB, uint8_t out[32]) {
  for (size_t i = 0; i < 32; ++i) {
    uint8_t mix = static_cast<uint8_t>((i * 73U + 0x5AU) & 0xFFU);
    out[i] = static_cast<uint8_t>(kA[i] ^ kB[31 - i] ^ mix);
  }
}

static inline std::string decryptUtf8(const EncodedBlob& blob, const uint8_t master[32]) {
  if (!blob.data || blob.len == 0) return {};
  uint32_t m[8] = {};
  for (int i = 0; i < 8; ++i) {
    m[i] = static_cast<uint32_t>(master[i * 4 + 0]) |
           (static_cast<uint32_t>(master[i * 4 + 1]) << 8) |
           (static_cast<uint32_t>(master[i * 4 + 2]) << 16) |
           (static_cast<uint32_t>(master[i * 4 + 3]) << 24);
  }
  uint32_t s0 = m[0] ^ m[4] ^ blob.salt0;
  uint32_t s1 = m[1] ^ m[5] ^ blob.salt1;
  uint32_t s2 = m[2] ^ m[6] ^ blob.salt2;
  uint32_t s3 = m[3] ^ m[7] ^ blob.salt3;
  // 预热 8 轮扩散状态
  for (int r = 0; r < 8; ++r) {
    (void)nextStreamWord(s0, s1, s2, s3);
  }

  std::string out(blob.len, '\0');
  uint8_t prev = static_cast<uint8_t>((blob.salt0 ^ blob.salt3) & 0xFFU);
  for (size_t i = 0; i < blob.len; ++i) {
    uint32_t w = nextStreamWord(s0, s1, s2, s3);
    uint8_t ks = static_cast<uint8_t>((w ^ (w >> 8) ^ (w >> 16) ^ (w >> 24)) & 0xFFU);
    uint8_t c = blob.data[i];
    uint8_t p = static_cast<uint8_t>(c ^ ks ^ prev);
    out[i] = static_cast<char>(p);
    prev = static_cast<uint8_t>((c + 31U) & 0xFFU);
  }
  return out;
}

static inline std::wstring utf8ToWide(const std::string& utf8) {
  if (utf8.empty()) return {};
  int need = MultiByteToWideChar(CP_UTF8, 0, utf8.data(), static_cast<int>(utf8.size()), nullptr, 0);
  if (need <= 0) return {};
  std::wstring wide(static_cast<size_t>(need), L'\0');
  MultiByteToWideChar(CP_UTF8, 0, utf8.data(), static_cast<int>(utf8.size()), wide.data(), need);
  return wide;
}

static inline std::string wideToUtf8(const std::wstring& wide) {
  if (wide.empty()) return {};
  int need = WideCharToMultiByte(CP_UTF8, 0, wide.data(), static_cast<int>(wide.size()), nullptr, 0, nullptr, nullptr);
  if (need <= 0) return {};
  std::string out(static_cast<size_t>(need), '\0');
  WideCharToMultiByte(CP_UTF8, 0, wide.data(), static_cast<int>(wide.size()), out.data(), need, nullptr, nullptr);
  return out;
}

static inline bool computeSha256(const uint8_t* data, size_t len, uint8_t digest[32]) {
  BCRYPT_ALG_HANDLE hAlg = nullptr;
  BCRYPT_HASH_HANDLE hHash = nullptr;
  if (BCryptOpenAlgorithmProvider(&hAlg, BCRYPT_SHA256_ALGORITHM, nullptr, 0) != 0) {
    return false;
  }
  bool ok = false;
  if (BCryptCreateHash(hAlg, &hHash, nullptr, 0, nullptr, 0, 0) == 0) {
    if (BCryptHashData(hHash, const_cast<PUCHAR>(data), static_cast<ULONG>(len), 0) == 0 &&
        BCryptFinishHash(hHash, digest, 32, 0) == 0) {
      ok = true;
    }
    BCryptDestroyHash(hHash);
  }
  BCryptCloseAlgorithmProvider(hAlg, 0);
  return ok;
}

static inline bool constantTimeEquals32(const uint8_t a[32], const uint8_t b[32]) {
  uint8_t diff = 0;
  for (int i = 0; i < 32; ++i) {
    diff |= static_cast<uint8_t>(a[i] ^ b[i]);
  }
  return diff == 0;
}

}  // namespace gk_vault
