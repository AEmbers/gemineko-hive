#pragma once
/**
 * @file Gemineko Hive Windows 安装器核心引擎。
 * 职责：环境探测、WinHTTP 自动代理多源下载、系统 tar 解压与防逃逸安全校验、
 * 白名单原子同步与失败回滚、可选 Swarm/ASAR 同步以及一键无损卸载还原。
 */
#include <windows.h>
#include <winhttp.h>
#include <tlhelp32.h>
#include <shlobj.h>
#include <shlwapi.h>

#include <algorithm>
#include <atomic>
#include <cstdint>
#include <filesystem>
#include <fstream>
#include <functional>
#include <map>
#include <sstream>
#include <string>
#include <vector>

#include "generated_vault.hpp"

namespace fs = std::filesystem;

namespace gk_engine {

struct EnvProbe {
  std::wstring userProfile;
  std::wstring pluginDir;
  std::wstring antigravityExe;
  bool antigravityInstalled = false;
  bool antigravityRunning = false;
  bool nodeAvailable = false;
  bool pluginAlreadyInstalled = false;
  std::string installedVersion;
};

struct InstallOptions {
  bool applySwarmPatch = true;
  bool applyHostAsar = false;
};

struct ProgressUpdate {
  int percent = 0;
  std::wstring headline;
  std::wstring logLine;
};

using ProgressCallback = std::function<void(const ProgressUpdate&)>;

struct ActionResult {
  bool ok = false;
  bool cancelled = false;
  std::string targetVersion;
  int updatedFiles = 0;
  std::wstring summary;
  std::wstring errorMsg;
};

static inline std::wstring getEnvWide(const wchar_t* name) {
  DWORD len = GetEnvironmentVariableW(name, nullptr, 0);
  if (len == 0) return {};
  std::wstring buf(len, L'\0');
  DWORD got = GetEnvironmentVariableW(name, buf.data(), len);
  buf.resize(got);
  return buf;
}

static inline bool isProcessRunningByName(const wchar_t* exeName) {
  HANDLE snap = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0);
  if (snap == INVALID_HANDLE_VALUE) return false;
  PROCESSENTRY32W pe{};
  pe.dwSize = sizeof(pe);
  bool found = false;
  if (Process32FirstW(snap, &pe)) {
    do {
      if (_wcsicmp(pe.szExeFile, exeName) == 0) {
        found = true;
        break;
      }
    } while (Process32NextW(snap, &pe));
  }
  CloseHandle(snap);
  return found;
}

static inline bool runHiddenProcess(const std::wstring& cmdLine, const std::wstring& workDir, DWORD timeoutMs, DWORD* exitCodeOut = nullptr, std::string* outputOut = nullptr) {
  SECURITY_ATTRIBUTES sa{};
  sa.nLength = sizeof(sa);
  sa.bInheritHandle = TRUE;

  HANDLE hRead = nullptr;
  HANDLE hWrite = nullptr;
  if (!CreatePipe(&hRead, &hWrite, &sa, 0)) return false;
  SetHandleInformation(hRead, HANDLE_FLAG_INHERIT, 0);

  STARTUPINFOW si{};
  si.cb = sizeof(si);
  si.dwFlags = STARTF_USESHOWWINDOW | STARTF_USESTDHANDLES;
  si.wShowWindow = SW_HIDE;
  si.hStdOutput = hWrite;
  si.hStdError = hWrite;
  si.hStdInput = GetStdHandle(STD_INPUT_HANDLE);

  PROCESS_INFORMATION pi{};
  std::wstring mutableCmd = cmdLine;
  BOOL created = CreateProcessW(
      nullptr,
      mutableCmd.data(),
      nullptr,
      nullptr,
      TRUE,
      CREATE_NO_WINDOW,
      nullptr,
      workDir.empty() ? nullptr : workDir.c_str(),
      &si,
      &pi);
  CloseHandle(hWrite);

  if (!created) {
    CloseHandle(hRead);
    return false;
  }

  std::string captured;
  char buf[2048];
  DWORD readBytes = 0;
  ULONGLONG deadline = GetTickCount64() + timeoutMs;

  while (true) {
    DWORD avail = 0;
    if (PeekNamedPipe(hRead, nullptr, 0, nullptr, &avail, nullptr) && avail > 0) {
      if (ReadFile(hRead, buf, sizeof(buf), &readBytes, nullptr) && readBytes > 0) {
        if (captured.size() < 64 * 1024) captured.append(buf, readBytes);
      }
    } else {
      DWORD wait = WaitForSingleObject(pi.hProcess, 40);
      if (wait == WAIT_OBJECT_0) {
        while (PeekNamedPipe(hRead, nullptr, 0, nullptr, &avail, nullptr) && avail > 0) {
          if (ReadFile(hRead, buf, sizeof(buf), &readBytes, nullptr) && readBytes > 0) {
            if (captured.size() < 64 * 1024) captured.append(buf, readBytes);
          } else {
            break;
          }
        }
        break;
      }
      if (GetTickCount64() > deadline) {
        TerminateProcess(pi.hProcess, 1);
        CloseHandle(pi.hProcess);
        CloseHandle(pi.hThread);
        CloseHandle(hRead);
        return false;
      }
    }
  }

  DWORD code = 1;
  GetExitCodeProcess(pi.hProcess, &code);
  CloseHandle(pi.hProcess);
  CloseHandle(pi.hThread);
  CloseHandle(hRead);

  if (exitCodeOut) *exitCodeOut = code;
  if (outputOut) *outputOut = captured;
  return true;
}

static inline std::string extractJsonStringField(const std::string& json, const std::string& key) {
  std::string needle = "\"" + key + "\"";
  size_t pos = json.find(needle);
  if (pos == std::string::npos) return {};
  size_t colon = json.find(':', pos + needle.size());
  if (colon == std::string::npos) return {};
  size_t q1 = json.find('"', colon + 1);
  if (q1 == std::string::npos) return {};
  size_t q2 = json.find('"', q1 + 1);
  if (q2 == std::string::npos) return {};
  return json.substr(q1 + 1, q2 - q1 - 1);
}

static inline std::string normalizeSemver(const std::string& raw) {
  std::string s = raw;
  while (!s.empty() && (s.front() == ' ' || s.front() == 'v' || s.front() == 'V')) s.erase(s.begin());
  while (!s.empty() && (s.back() == ' ' || s.back() == '\r' || s.back() == '\n')) s.pop_back();
  if (s.empty() || s.size() > 32) return {};
  for (char c : s) {
    bool ok = (c >= '0' && c <= '9') || c == '.' || c == '-' || (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z');
    if (!ok) return {};
  }
  return s;
}

static inline EnvProbe probeEnvironment() {
  EnvProbe p;
  p.userProfile = getEnvWide(L"USERPROFILE");
  if (p.userProfile.empty()) {
    wchar_t pathBuf[MAX_PATH] = {};
    if (SUCCEEDED(SHGetFolderPathW(nullptr, CSIDL_PROFILE, nullptr, 0, pathBuf))) {
      p.userProfile = pathBuf;
    }
  }
  p.pluginDir = (fs::path(p.userProfile) / L".gemini" / L"config" / L"plugins" / L"gemineko-hive").wstring();

  std::wstring localAppData = getEnvWide(L"LOCALAPPDATA");
  if (!localAppData.empty()) {
    fs::path candidate = fs::path(localAppData) / L"Programs" / L"antigravity" / L"Antigravity.exe";
    if (fs::exists(candidate)) {
      p.antigravityInstalled = true;
      p.antigravityExe = candidate.wstring();
    }
  }
  p.antigravityRunning = isProcessRunningByName(L"Antigravity.exe");

  DWORD nodeCode = 1;
  if (runHiddenProcess(L"node.exe --version", L"", 4000, &nodeCode) && nodeCode == 0) {
    p.nodeAvailable = true;
  }

  fs::path pkgPath = fs::path(p.pluginDir) / L"package.json";
  if (fs::exists(pkgPath)) {
    p.pluginAlreadyInstalled = true;
    std::ifstream ifs(pkgPath, std::ios::binary);
    std::ostringstream oss;
    oss << ifs.rdbuf();
    p.installedVersion = normalizeSemver(extractJsonStringField(oss.str(), "version"));
  }
  return p;
}

static inline bool winHttpDownloadToFile(
    const std::wstring& url,
    const std::wstring& destFile,
    size_t maxBytes,
    DWORD timeoutMs,
    std::atomic<bool>& cancelled,
    std::function<void(size_t downloaded, size_t total)> onBytes,
    std::string* memoryOut = nullptr,
    std::wstring* errOut = nullptr) {
  URL_COMPONENTSW uc{};
  uc.dwStructSize = sizeof(uc);
  wchar_t host[256] = {};
  wchar_t urlPath[2048] = {};
  uc.lpszHostName = host;
  uc.dwHostNameLength = 256;
  uc.lpszUrlPath = urlPath;
  uc.dwUrlPathLength = 2048;

  if (!WinHttpCrackUrl(url.c_str(), static_cast<DWORD>(url.size()), 0, &uc)) {
    if (errOut) *errOut = L"下载地址格式无效";
    return false;
  }

  HINTERNET hSession = WinHttpOpen(
      L"GeminekoHive-Setup/1.0",
      WINHTTP_ACCESS_TYPE_AUTOMATIC_PROXY,
      WINHTTP_NO_PROXY_NAME,
      WINHTTP_NO_PROXY_BYPASS,
      0);
  if (!hSession) {
    if (errOut) *errOut = L"初始化 WinHTTP 失败";
    return false;
  }

  WinHttpSetTimeouts(hSession, 15000, 15000, timeoutMs, timeoutMs);
  DWORD redirPolicy = WINHTTP_OPTION_REDIRECT_POLICY_ALWAYS;
  WinHttpSetOption(hSession, WINHTTP_OPTION_REDIRECT_POLICY, &redirPolicy, sizeof(redirPolicy));

  HINTERNET hConnect = WinHttpConnect(hSession, host, uc.nPort, 0);
  if (!hConnect) {
    WinHttpCloseHandle(hSession);
    if (errOut) *errOut = L"无法连接远端服务器";
    return false;
  }

  DWORD flags = (uc.nScheme == INTERNET_SCHEME_HTTPS) ? WINHTTP_FLAG_SECURE : 0;
  HINTERNET hReq = WinHttpOpenRequest(
      hConnect, L"GET", urlPath, nullptr, WINHTTP_NO_REFERER, WINHTTP_DEFAULT_ACCEPT_TYPES, flags);
  if (!hReq) {
    WinHttpCloseHandle(hConnect);
    WinHttpCloseHandle(hSession);
    if (errOut) *errOut = L"创建 HTTP 请求失败";
    return false;
  }

  WinHttpAddRequestHeaders(hReq, L"Accept: */*\r\n", -1L, WINHTTP_ADDREQ_FLAG_ADD);

  bool ok = false;
  if (WinHttpSendRequest(hReq, WINHTTP_NO_ADDITIONAL_HEADERS, 0, WINHTTP_NO_REQUEST_DATA, 0, 0, 0) &&
      WinHttpReceiveResponse(hReq, nullptr)) {
    DWORD statusCode = 0;
    DWORD scSize = sizeof(statusCode);
    WinHttpQueryHeaders(hReq, WINHTTP_QUERY_STATUS_CODE | WINHTTP_QUERY_FLAG_NUMBER, WINHTTP_HEADER_NAME_BY_INDEX, &statusCode, &scSize, WINHTTP_NO_HEADER_INDEX);

    if (statusCode >= 200 && statusCode < 300) {
      wchar_t clBuf[64] = {};
      DWORD clSize = sizeof(clBuf);
      size_t totalExpected = 0;
      if (WinHttpQueryHeaders(hReq, WINHTTP_QUERY_CONTENT_LENGTH, WINHTTP_HEADER_NAME_BY_INDEX, clBuf, &clSize, WINHTTP_NO_HEADER_INDEX)) {
        totalExpected = static_cast<size_t>(_wcstoui64(clBuf, nullptr, 10));
      }

      std::ofstream ofs;
      if (!destFile.empty()) {
        ofs.open(fs::path(destFile), std::ios::binary | std::ios::trunc);
        if (!ofs.is_open()) {
          if (errOut) *errOut = L"无法写入临时下载文件";
          WinHttpCloseHandle(hReq);
          WinHttpCloseHandle(hConnect);
          WinHttpCloseHandle(hSession);
          return false;
        }
      }

      std::vector<char> chunk(64 * 1024);
      size_t downloaded = 0;
      bool streamOk = true;
      while (true) {
        if (cancelled.load()) {
          streamOk = false;
          if (errOut) *errOut = L"用户已取消操作";
          break;
        }
        DWORD avail = 0;
        if (!WinHttpQueryDataAvailable(hReq, &avail)) {
          streamOk = false;
          if (errOut) *errOut = L"网络读取中断";
          break;
        }
        if (avail == 0) break;
        DWORD toRead = (std::min)(avail, static_cast<DWORD>(chunk.size()));
        DWORD got = 0;
        if (!WinHttpReadData(hReq, chunk.data(), toRead, &got)) {
          streamOk = false;
          if (errOut) *errOut = L"下载数据流异常";
          break;
        }
        if (got == 0) break;
        downloaded += got;
        if (downloaded > maxBytes) {
          streamOk = false;
          if (errOut) *errOut = L"下载文件超出安全体积上限";
          break;
        }
        if (memoryOut) memoryOut->append(chunk.data(), got);
        if (ofs.is_open()) ofs.write(chunk.data(), got);
        if (onBytes) onBytes(downloaded, totalExpected);
      }
      if (ofs.is_open()) ofs.close();
      ok = streamOk && downloaded > 0;
    } else {
      if (errOut) *errOut = L"服务器返回 HTTP " + std::to_wstring(statusCode);
    }
  } else {
    if (errOut) *errOut = L"网络连接失败或超时";
  }

  WinHttpCloseHandle(hReq);
  WinHttpCloseHandle(hConnect);
  WinHttpCloseHandle(hSession);
  return ok;
}

static inline bool hasReparsePointRecursive(const fs::path& root) {
  std::error_code ec;
  for (fs::recursive_directory_iterator it(root, fs::directory_options::skip_permission_denied, ec), end; it != end; it.increment(ec)) {
    if (ec) continue;
    DWORD attrs = GetFileAttributesW(it->path().c_str());
    if (attrs != INVALID_FILE_ATTRIBUTES && (attrs & FILE_ATTRIBUTE_REPARSE_POINT)) {
      return true;
    }
  }
  return false;
}

static inline bool verifyExtractedTree(const fs::path& extractDir, fs::path& pluginRootOut, std::string& versionOut, std::wstring& errOut) {
  fs::path candidate = extractDir;
  if (!fs::exists(candidate / L"package.json")) {
    std::vector<fs::path> subdirs;
    for (const auto& entry : fs::directory_iterator(extractDir)) {
      if (entry.is_directory()) subdirs.push_back(entry.path());
    }
    if (subdirs.size() == 1) candidate = subdirs[0];
  }
  if (hasReparsePointRecursive(candidate)) {
    errOut = L"安全拦截：安装包内检测到非法符号链接";
    return false;
  }

  const wchar_t* required[] = {
      L"package.json",
      L"plugin.json",
      L"dist\\gemineko-hive.js",
      L"sidecars\\hive_board\\main.mjs",
      L"src\\sidecar\\server.mjs",
      L"widgets\\registry.json",
  };
  for (const wchar_t* rel : required) {
    if (!fs::is_regular_file(candidate / rel)) {
      errOut = std::wstring(L"安装包不完整，缺少核心文件：") + rel;
      return false;
    }
  }

  std::ifstream ifs(candidate / L"package.json", std::ios::binary);
  std::ostringstream oss;
  oss << ifs.rdbuf();
  std::string pkgText = oss.str();
  if (extractJsonStringField(pkgText, "name") != "gemineko-hive") {
    errOut = L"安装包标识校验失败（非官方 gemineko-hive 包）";
    return false;
  }
  std::string ver = normalizeSemver(extractJsonStringField(pkgText, "version"));
  if (ver.empty()) {
    errOut = L"安装包版本号格式无效";
    return false;
  }
  if (fs::file_size(candidate / L"dist" / L"gemineko-hive.js") < 50 * 1024) {
    errOut = L"安装包前端运行时体积异常";
    return false;
  }

  pluginRootOut = candidate;
  versionOut = ver;
  return true;
}

static inline bool shouldSkipRelPath(const std::wstring& dirName, const fs::path& relPath) {
  if (_wcsicmp(dirName.c_str(), L"assets") != 0) return false;
  std::wstring s = relPath.wstring();
  std::replace(s.begin(), s.end(), L'\\', L'/');
  std::transform(s.begin(), s.end(), s.begin(), ::towlower);
  return s.rfind(L"triviews/", 0) == 0 || s.rfind(L"sprites/heroic/gif/", 0) == 0;
}

static inline bool syncWhitelistWithRollback(const fs::path& srcRoot, const fs::path& dstRoot, const fs::path& backupDir, int& updatedCount, std::wstring& errOut) {
  std::error_code ec;
  fs::create_directories(dstRoot, ec);
  fs::create_directories(backupDir, ec);

  const wchar_t* rootFiles[] = {
      L"plugin.json", L"mcp_config.json", L"agy-market.json", L"package.json",
      L"LICENSE", L"README.md", L"CHANGELOG.md",
  };
  const wchar_t* syncDirs[] = {
      L"assets", L"bin", L"dist", L"docs", L"rules", L"scripts",
      L"sidecars", L"skills", L"src", L"themes", L"widgets",
  };

  std::map<fs::path, fs::path> backedUp;
  std::vector<fs::path> newlyCreated;

  auto backupBeforeWrite = [&](const fs::path& rel) {
    if (backedUp.count(rel)) return;
    fs::path dst = dstRoot / rel;
    if (fs::exists(dst)) {
      fs::path bak = backupDir / rel;
      fs::create_directories(bak.parent_path(), ec);
      fs::copy_file(dst, bak, fs::copy_options::overwrite_existing, ec);
      backedUp[rel] = bak;
    } else {
      newlyCreated.push_back(rel);
    }
  };

  updatedCount = 0;
  try {
    for (const wchar_t* f : rootFiles) {
      fs::path src = srcRoot / f;
      if (!fs::is_regular_file(src)) continue;
      backupBeforeWrite(f);
      fs::copy_file(src, dstRoot / f, fs::copy_options::overwrite_existing);
      updatedCount++;
    }
    for (const wchar_t* d : syncDirs) {
      fs::path srcSub = srcRoot / d;
      if (!fs::is_directory(srcSub)) continue;
      fs::path dstSub = dstRoot / d;
      fs::create_directories(dstSub);
      for (const auto& entry : fs::recursive_directory_iterator(srcSub)) {
        if (!entry.is_regular_file()) continue;
        fs::path relInDir = fs::relative(entry.path(), srcSub);
        if (shouldSkipRelPath(d, relInDir)) continue;
        fs::path fullRel = fs::path(d) / relInDir;
        backupBeforeWrite(fullRel);
        fs::path dstFile = dstRoot / fullRel;
        fs::create_directories(dstFile.parent_path());
        fs::copy_file(entry.path(), dstFile, fs::copy_options::overwrite_existing);
        updatedCount++;
      }
    }
    return true;
  } catch (const std::exception& ex) {
    for (const auto& rel : newlyCreated) {
      fs::remove(dstRoot / rel, ec);
    }
    for (const auto& kv : backedUp) {
      fs::create_directories((dstRoot / kv.first).parent_path(), ec);
      fs::copy_file(kv.second, dstRoot / kv.first, fs::copy_options::overwrite_existing, ec);
    }
    errOut = L"写入插件文件失败，已自动回滚至原状：" + gk_vault::utf8ToWide(ex.what());
    return false;
  }
}

static inline ActionResult runInstallFlow(
    const EnvProbe& env,
    const InstallOptions& opts,
    std::atomic<bool>& cancelled,
    ProgressCallback onProgress) {
  ActionResult res;

  // 二次隐式完整性自校验（安装启动前再次防篡改熔断）
  gk_vault_data::DecryptedBrand brand;
  if (!gk_vault_data::loadAndVerifyBrand(brand)) {
    res.errorMsg = L"安全校验失败：检测到安装程序被非官方篡改，已拒绝执行。";
    return res;
  }

  wchar_t tmpPathBuf[MAX_PATH] = {};
  GetTempPathW(MAX_PATH, tmpPathBuf);
  fs::path workDir = fs::path(tmpPathBuf) / (L"gemineko-setup-" + std::to_wstring(GetCurrentProcessId()) + L"-" + std::to_wstring(GetTickCount64()));
  fs::path archivePath = workDir / L"release.tar.gz";
  fs::path extractDir = workDir / L"extracted";
  fs::path backupDir = workDir / L"backup";

  auto cleanup = [&]() {
    std::error_code ec;
    fs::remove_all(workDir, ec);
  };

  try {
    fs::create_directories(workDir);
    onProgress({5, L"正在查询最新正式版本...", L"• 正在连接 GitHub 获取最新正式版信息..."});

    std::string latestVer;
    {
      std::string apiJson;
      std::wstring ignoreErr;
      if (winHttpDownloadToFile(gk_vault::utf8ToWide(brand.api_release_url), L"", 1024 * 1024, 15000, cancelled, nullptr, &apiJson, &ignoreErr)) {
        latestVer = normalizeSemver(extractJsonStringField(apiJson, "tag_name"));
      }
      if (latestVer.empty() && !cancelled.load()) {
        std::string pkgJson;
        if (winHttpDownloadToFile(gk_vault::utf8ToWide(brand.raw_pkg_url), L"", 256 * 1024, 15000, cancelled, nullptr, &pkgJson, &ignoreErr)) {
          latestVer = normalizeSemver(extractJsonStringField(pkgJson, "version"));
        }
      }
      if (latestVer.empty()) latestVer = brand.version_str;
    }

    if (cancelled.load()) {
      cleanup();
      res.cancelled = true;
      res.errorMsg = L"用户已取消安装";
      return res;
    }

    onProgress({12, L"准备下载 v" + gk_vault::utf8ToWide(latestVer), L"• 目标正式版：v" + gk_vault::utf8ToWide(latestVer)});

    std::vector<std::wstring> urls = {
        gk_vault::utf8ToWide(brand.mirror_1_prefix + latestVer),
        gk_vault::utf8ToWide(brand.mirror_2_prefix + latestVer + ".tar.gz"),
        gk_vault::utf8ToWide(brand.mirror_3_prefix + latestVer + ".tar.gz"),
        gk_vault::utf8ToWide(brand.mirror_4_prefix + latestVer + ".tar.gz"),
    };

    bool downloadedOk = false;
    std::wstring lastDlErr;
    for (size_t i = 0; i < urls.size(); ++i) {
      if (cancelled.load()) break;
      std::wstring lineHint = (i == 0) ? L"• 正在从 GitHub 官方主线路下载安装包..." : (L"• 主线路较慢或受阻，自动切换备用加速线路（" + std::to_wstring(i + 1) + L"/" + std::to_wstring(urls.size()) + L"）...");
      onProgress({15, L"正在下载 v" + gk_vault::utf8ToWide(latestVer) + L"...", lineHint});

      ULONGLONG lastTick = 0;
      bool ok = winHttpDownloadToFile(
          urls[i],
          archivePath.wstring(),
          200ULL * 1024ULL * 1024ULL,
          120000,
          cancelled,
          [&](size_t done, size_t total) {
            ULONGLONG now = GetTickCount64();
            if (now - lastTick < 180) return;
            lastTick = now;
            double mb = static_cast<double>(done) / (1024.0 * 1024.0);
            int pct = 15;
            if (total > 0) {
              pct = 15 + static_cast<int>((static_cast<double>(done) / static_cast<double>(total)) * 50.0);
              if (pct > 65) pct = 65;
            } else {
              pct = (std::min)(62, 15 + static_cast<int>(mb * 0.45));
            }
            wchar_t msg[128];
            swprintf_s(msg, L"正在下载安装包... %.1f MB", mb);
            onProgress({pct, msg, L""});
          },
          nullptr,
          &lastDlErr);
      if (ok && fs::exists(archivePath) && fs::file_size(archivePath) > 100 * 1024) {
        downloadedOk = true;
        double finalMb = static_cast<double>(fs::file_size(archivePath)) / (1024.0 * 1024.0);
        wchar_t doneMsg[128];
        swprintf_s(doneMsg, L"• 下载完成（%.1f MB），准备解压校验...", finalMb);
        onProgress({68, L"正在解压并校验完整性...", doneMsg});
        break;
      }
      std::error_code ec;
      fs::remove(archivePath, ec);
    }

    if (cancelled.load()) {
      cleanup();
      res.cancelled = true;
      res.errorMsg = L"用户已取消安装";
      return res;
    }
    if (!downloadedOk) {
      cleanup();
      res.errorMsg = L"下载安装包失败，请检查网络连接或代理设置（" + lastDlErr + L"）。";
      return res;
    }

    fs::create_directories(extractDir);
    std::wstring tarCmd = L"tar.exe -xzf \"" + archivePath.wstring() + L"\" -C \"" + extractDir.wstring() + L"\"";
    DWORD tarCode = 1;
    if (!runHiddenProcess(tarCmd, workDir.wstring(), 60000, &tarCode) || tarCode != 0) {
      cleanup();
      res.errorMsg = L"调用系统 tar.exe 解压安装包失败，请确认系统为 Windows 10/11。";
      return res;
    }

    fs::path extractedRoot;
    std::string verifiedVer;
    std::wstring verifyErr;
    if (!verifyExtractedTree(extractDir, extractedRoot, verifiedVer, verifyErr)) {
      cleanup();
      res.errorMsg = verifyErr;
      return res;
    }

    onProgress({80, L"正在安装至全局插件目录...", L"• 完整性校验通过（v" + gk_vault::utf8ToWide(verifiedVer) + L"），正在原子写入文件（保留用户配置与壁纸）..."});

    int updatedFiles = 0;
    std::wstring syncErr;
    if (!syncWhitelistWithRollback(extractedRoot, fs::path(env.pluginDir), backupDir, updatedFiles, syncErr)) {
      cleanup();
      res.errorMsg = syncErr;
      return res;
    }
    onProgress({88, L"插件文件写入完成", L"• 已安全同步 " + std::to_wstring(updatedFiles) + L" 个插件文件至：" + env.pluginDir});

    std::wstring extraNotes;
    if (env.nodeAvailable) {
      fs::path cliPath = fs::path(env.pluginDir) / L"bin" / L"gemineko-hive.mjs";
      if (opts.applySwarmPatch && fs::exists(cliPath)) {
        onProgress({92, L"正在同步原生 Swarm 面板换肤...", L"• 正在为官方原生 Swarm 面板应用《基米窝》皮肤..."});
        DWORD applyCode = 1;
        runHiddenProcess(L"node.exe \"" + cliPath.wstring() + L"\" apply", env.pluginDir, 25000, &applyCode);
        if (applyCode == 0) {
          onProgress({94, L"原生 Swarm 换肤完成", L"• 原生 Swarm 面板换肤已同步完成"});
        } else {
          extraNotes += L"\r\n• 原生 Swarm 换肤暂未自动应用（可在打开插件后一键启用）";
        }
      }

      if (opts.applyHostAsar && fs::exists(cliPath)) {
        if (isProcessRunningByName(L"Antigravity.exe")) {
          onProgress({96, L"跳过 app.asar（Antigravity 运行中）", L"• 检测到 Antigravity 正在运行，已安全跳过 app.asar 引导写入（可在关闭后于精细工坊一键应用）"});
          extraNotes += L"\r\n• 因 Antigravity 运行中已安全跳过 app.asar 引导（绝不强杀正在工作的 IDE）";
        } else {
          onProgress({96, L"正在写入极薄 app.asar 引导钩子...", L"• 正在写入极薄 app.asar 首帧防白屏引导（保留原有备份与其他补丁）..."});
          DWORD asarCode = 1;
          runHiddenProcess(L"node.exe \"" + cliPath.wstring() + L"\" host-asar apply", env.pluginDir, 45000, &asarCode);
          if (asarCode == 0) {
            onProgress({98, L"app.asar 引导写入完成", L"• 极薄 app.asar 首帧防白屏引导已就绪"});
          } else {
            extraNotes += L"\r\n• app.asar 引导写入未完成，可稍后在「精细工坊」一键重试";
          }
        }
      }
    } else {
      extraNotes += L"\r\n• 本机未检测到全局 Node.js，启动 Antigravity 后插件仍可正常工作，并在右侧面板内一键同步 Swarm 皮肤";
    }

    cleanup();
    onProgress({100, L"安装完成！", L"• 全部步骤执行成功！现在打开或重启 Google Antigravity 即可启用《Gemineko Hive · 基米窝》。"});

    res.ok = true;
    res.targetVersion = verifiedVer;
    res.updatedFiles = updatedFiles;
    res.summary =
        L"已成功安装 Gemineko Hive · 基米窝 v" + gk_vault::utf8ToWide(verifiedVer) + L"！\r\n\r\n" +
        L"• 安装位置：" + env.pluginDir + L"\r\n" +
        L"• 同步文件数：" + std::to_wstring(updatedFiles) + L" 个（你的个人配置、壁纸与皮肤已完整保留）" +
        extraNotes + L"\r\n\r\n" +
        L"请重新打开 Google Antigravity，并在右上角面板打开《Swarm / 基米窝》开始使用；后续有新版时可直接点击侧栏「一键更新」。";
    return res;
  } catch (const std::exception& ex) {
    cleanup();
    res.errorMsg = L"安装过程出现异常：" + gk_vault::utf8ToWide(ex.what());
    return res;
  }
}

static inline ActionResult runUninstallFlow(const EnvProbe& env, ProgressCallback onProgress) {
  ActionResult res;
  gk_vault_data::DecryptedBrand brand;
  if (!gk_vault_data::loadAndVerifyBrand(brand)) {
    res.errorMsg = L"安全校验失败：检测到安装程序被非官方篡改，已拒绝执行。";
    return res;
  }

  onProgress({15, L"正在准备无损卸载与还原...", L"• 正在检查现有补丁与插件目录..."});
  fs::path pluginRoot(env.pluginDir);
  fs::path cliPath = pluginRoot / L"bin" / L"gemineko-hive.mjs";
  std::wstring notes;

  if (env.nodeAvailable && fs::exists(cliPath)) {
    DWORD code = 0;
    if (!isProcessRunningByName(L"Antigravity.exe")) {
      onProgress({35, L"正在无损剥离 app.asar 引导钩子...", L"• 执行 host-asar restore 与 startup-asar restore..."});
      runHiddenProcess(L"node.exe \"" + cliPath.wstring() + L"\" host-asar restore", env.pluginDir, 45000, &code);
      runHiddenProcess(L"node.exe \"" + cliPath.wstring() + L"\" startup-asar restore", env.pluginDir, 45000, &code);
    } else {
      notes += L"\r\n• 检测到 Antigravity 正在运行，若您曾启用 app.asar 引导，请关闭 Antigravity 后再运行一次本向导卸载";
    }
    onProgress({60, L"正在还原官方原版 Swarm 面板...", L"• 执行原生 Swarm 字节级还原..."});
    runHiddenProcess(L"node.exe \"" + cliPath.wstring() + L"\" restore", env.pluginDir, 25000, &code);
  }

  onProgress({85, L"正在移除插件目录...", L"• 正在清理 " + env.pluginDir});
  std::error_code ec;
  if (fs::exists(pluginRoot)) {
    fs::remove_all(pluginRoot, ec);
    if (ec) {
      res.errorMsg = L"部分插件文件被占用，请先完全关闭 Antigravity 后重试卸载。";
      return res;
    }
  }

  onProgress({100, L"卸载还原完成", L"• 已移除插件主体并还原官方外观（个人配置备份保留于 sidecar_data）。"});
  res.ok = true;
  res.summary =
      L"已完成 Gemineko Hive · 基米窝 无损卸载与官方外观还原！" + notes +
      L"\r\n\r\n感谢体验，欢迎随时前往官方开源仓库重新免费获取最新版。";
  return res;
}

}  // namespace gk_engine
