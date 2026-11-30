/**
 * @file Gemineko Hive · 基米窝 Windows 原生高 DPI 4 步可视化安装向导。
 * - 零外部运行时依赖（Win32 + ComCtl32 v6 + WinHTTP + CNG SHA-256）；
 * - 启动时与每步切换前执行加密品牌 Vault 复合 SHA-256 自校验，防倒卖者篡改作者与 QQ 群；
 * - 第 1 步强制勾选「已确认本软件为免费开源」，未勾选禁止进入下一步；
 * - 支持一键安装/更新与一键无损卸载还原。
 */
#include <windows.h>
#include <commctrl.h>
#include <shellapi.h>

#include <atomic>
#include <string>
#include <thread>

#include "generated_vault.hpp"
#include "installer_engine.hpp"

namespace {

constexpr UINT WM_APP_PROGRESS = WM_APP + 101;
constexpr UINT WM_APP_FINISHED = WM_APP + 102;

enum ControlId {
  ID_BTN_BACK = 1001,
  ID_BTN_NEXT = 1002,
  ID_BTN_CANCEL = 1003,
  ID_BTN_UNINSTALL = 1004,
  ID_BTN_OPEN_GH = 1005,
  ID_BTN_COPY_QQ = 1006,
  ID_BTN_JOIN_QQ = 1007,
  ID_CHK_CONFIRM_FREE = 1010,
  ID_CHK_OPT_MAIN = 1011,
  ID_CHK_OPT_SWARM = 1012,
  ID_CHK_OPT_ASAR = 1013,
  ID_EDIT_NOTICE = 1020,
  ID_EDIT_ENV = 1021,
  ID_PROGRESS_BAR = 1030,
  ID_LBL_PROG_HEAD = 1031,
  ID_EDIT_LOG = 1032,
  ID_EDIT_DONE = 1040,
  ID_BTN_DONE_GH = 1041,
  ID_BTN_DONE_QQ = 1042,
};

struct AppState {
  HWND hwnd = nullptr;
  HICON hIconBig = nullptr;
  HICON hIconSmall = nullptr;
  HFONT hFontTitle = nullptr;
  HFONT hFontSub = nullptr;
  HFONT hFontBody = nullptr;
  HFONT hFontBold = nullptr;
  HFONT hFontMono = nullptr;
  HBRUSH hBrBg = nullptr;
  HBRUSH hBrCard = nullptr;
  HBRUSH hBrWarn = nullptr;

  int dpi = 96;
  int step = 0; // 0: 免费开源确认, 1: 环境与选项, 2: 执行进度, 3: 完成
  bool uninstallMode = false;
  bool working = false;
  std::atomic<bool> cancelled{false};

  gk_vault_data::DecryptedBrand brand;
  gk_engine::EnvProbe env;
  gk_engine::InstallOptions opts;
  gk_engine::ActionResult lastResult;

  // Step 0 控件
  HWND hEditNotice = nullptr;
  HWND hBtnOpenGh = nullptr;
  HWND hBtnCopyQq = nullptr;
  HWND hBtnJoinQq = nullptr;
  HWND hChkConfirm = nullptr;

  // Step 1 控件
  HWND hEditEnv = nullptr;
  HWND hChkMain = nullptr;
  HWND hChkSwarm = nullptr;
  HWND hChkAsar = nullptr;

  // Step 2 控件
  HWND hLblProgHead = nullptr;
  HWND hProgBar = nullptr;
  HWND hEditLog = nullptr;

  // Step 3 控件
  HWND hEditDone = nullptr;
  HWND hBtnDoneGh = nullptr;
  HWND hBtnDoneQq = nullptr;

  // 底部常驻栏
  HWND hBtnUninstall = nullptr;
  HWND hBtnBack = nullptr;
  HWND hBtnNext = nullptr;
  HWND hBtnCancel = nullptr;

  std::thread worker;
};

static AppState g_app;

int sc(int px) {
  return MulDiv(px, g_app.dpi, 96);
}

void abortIfTampered(HWND owner) {
  gk_vault_data::DecryptedBrand check;
  if (!gk_vault_data::loadAndVerifyBrand(check)) {
    MessageBoxW(
        owner,
        gk_vault::utf8ToWide(g_app.brand.tamper_msg.empty() ? "检测到安装程序被非官方篡改，已中止运行。" : g_app.brand.tamper_msg).c_str(),
        gk_vault::utf8ToWide(g_app.brand.tamper_title.empty() ? "安全校验失败" : g_app.brand.tamper_title).c_str(),
        MB_OK | MB_ICONERROR);
    ExitProcess(0xDEAD);
  }
}

void copyTextToClipboard(HWND owner, const std::wstring& text) {
  if (!OpenClipboard(owner)) return;
  EmptyClipboard();
  size_t bytes = (text.size() + 1) * sizeof(wchar_t);
  HGLOBAL hMem = GlobalAlloc(GMEM_MOVEABLE, bytes);
  if (hMem) {
    void* ptr = GlobalLock(hMem);
    if (ptr) {
      memcpy(ptr, text.c_str(), bytes);
      GlobalUnlock(hMem);
      SetClipboardData(CF_UNICODETEXT, hMem);
    }
  }
  CloseClipboard();
}

void openUrlSafe(const std::string& utf8Url) {
  if (utf8Url.rfind("https://", 0) != 0) return;
  std::wstring w = gk_vault::utf8ToWide(utf8Url);
  ShellExecuteW(nullptr, L"open", w.c_str(), nullptr, nullptr, SW_SHOWNORMAL);
}

void appendLogLine(const std::wstring& line) {
  if (!g_app.hEditLog || line.empty()) return;
  int len = GetWindowTextLengthW(g_app.hEditLog);
  SendMessageW(g_app.hEditLog, EM_SETSEL, len, len);
  std::wstring chunk = (len > 0 ? L"\r\n" : L"") + line;
  SendMessageW(g_app.hEditLog, EM_REPLACESEL, FALSE, reinterpret_cast<LPARAM>(chunk.c_str()));
  SendMessageW(g_app.hEditLog, EM_SCROLLCARET, 0, 0);
}

void refreshEnvSummaryText() {
  g_app.env = gk_engine::probeEnvironment();
  std::wstring txt;
  txt += L"【本机环境检测结果】\r\n";
  txt += L"• Google Antigravity：";
  if (g_app.env.antigravityInstalled) {
    txt += g_app.env.antigravityRunning
               ? L"已安装（当前正在运行中）\r\n"
               : L"已安装（未运行，可直接写入全部可选组件）\r\n";
  } else {
    txt += L"未在默认路径检测到（仍可提前安装插件至 ~/.gemini 全局目录）\r\n";
  }
  txt += L"• Node.js 运行环境：";
  txt += g_app.env.nodeAvailable ? L"已就绪（支持自动同步原生 Swarm 换肤）\r\n" : L"未检测到全局 node（不影响安装主体，可在打开插件后启用换肤）\r\n";
  txt += L"• 当前插件状态：";
  if (g_app.env.pluginAlreadyInstalled) {
    txt += L"已安装" + (g_app.env.installedVersion.empty() ? L"" : L"（v" + gk_vault::utf8ToWide(g_app.env.installedVersion) + L"）") + L" — 将执行无损升级并完整保留个人配置与壁纸\r\n";
  } else {
    txt += L"全新安装\r\n";
  }
  txt += L"• 安装目标目录：" + g_app.env.pluginDir;
  SetWindowTextW(g_app.hEditEnv, txt.c_str());
}

void updateStepVisibility() {
  abortIfTampered(g_app.hwnd);

  auto show = [](HWND h, bool vis) {
    if (h) ShowWindow(h, vis ? SW_SHOW : SW_HIDE);
  };

  bool s0 = (g_app.step == 0);
  bool s1 = (g_app.step == 1);
  bool s2 = (g_app.step == 2);
  bool s3 = (g_app.step == 3);

  show(g_app.hEditNotice, s0);
  show(g_app.hBtnOpenGh, s0);
  show(g_app.hBtnCopyQq, s0);
  show(g_app.hBtnJoinQq, s0);
  show(g_app.hChkConfirm, s0);

  show(g_app.hEditEnv, s1);
  show(g_app.hChkMain, s1);
  show(g_app.hChkSwarm, s1);
  show(g_app.hChkAsar, s1);

  show(g_app.hLblProgHead, s2);
  show(g_app.hProgBar, s2);
  show(g_app.hEditLog, s2);

  show(g_app.hEditDone, s3);
  show(g_app.hBtnDoneGh, s3);
  show(g_app.hBtnDoneQq, s3);

  show(g_app.hBtnUninstall, s0);
  show(g_app.hBtnBack, s1);
  show(g_app.hBtnNext, s0 || s1 || s3);
  show(g_app.hBtnCancel, s0 || s1 || s2);

  if (s0) {
    bool confirmed = (SendMessageW(g_app.hChkConfirm, BM_GETCHECK, 0, 0) == BST_CHECKED);
    SetWindowTextW(g_app.hBtnNext, L"下一步 >");
    EnableWindow(g_app.hBtnNext, confirmed ? TRUE : FALSE);
    EnableWindow(g_app.hBtnCancel, TRUE);
    SetWindowTextW(g_app.hBtnCancel, L"取消");
  } else if (s1) {
    refreshEnvSummaryText();
    SetWindowTextW(g_app.hBtnNext, L"开始安装");
    EnableWindow(g_app.hBtnNext, TRUE);
    EnableWindow(g_app.hBtnBack, TRUE);
    EnableWindow(g_app.hBtnCancel, TRUE);
    SetWindowTextW(g_app.hBtnCancel, L"取消");
  } else if (s2) {
    SetWindowTextW(g_app.hBtnCancel, L"中止");
    EnableWindow(g_app.hBtnCancel, !g_app.uninstallMode ? TRUE : FALSE);
  } else if (s3) {
    SetWindowTextW(g_app.hBtnNext, L"完成并退出");
    EnableWindow(g_app.hBtnNext, TRUE);
  }

  InvalidateRect(g_app.hwnd, nullptr, TRUE);
}

void startBackgroundWorker(bool isUninstall) {
  abortIfTampered(g_app.hwnd);
  g_app.uninstallMode = isUninstall;
  g_app.working = true;
  g_app.cancelled.store(false);
  g_app.step = 2;

  SetWindowTextW(g_app.hEditLog, L"");
  SetWindowTextW(g_app.hLblProgHead, isUninstall ? L"正在执行无损卸载与官方还原..." : L"正在准备安装...");
  SendMessageW(g_app.hProgBar, PBM_SETPOS, 3, 0);
  updateStepVisibility();

  gk_engine::EnvProbe envCopy = g_app.env;
  gk_engine::InstallOptions optsCopy = g_app.opts;
  HWND targetHwnd = g_app.hwnd;

  if (g_app.worker.joinable()) g_app.worker.join();
  g_app.worker = std::thread([isUninstall, envCopy, optsCopy, targetHwnd]() {
    auto cb = [targetHwnd](const gk_engine::ProgressUpdate& u) {
      auto* heapCopy = new gk_engine::ProgressUpdate(u);
      PostMessageW(targetHwnd, WM_APP_PROGRESS, 0, reinterpret_cast<LPARAM>(heapCopy));
    };
    gk_engine::ActionResult result = isUninstall
        ? gk_engine::runUninstallFlow(envCopy, cb)
        : gk_engine::runInstallFlow(envCopy, optsCopy, g_app.cancelled, cb);
    auto* heapRes = new gk_engine::ActionResult(result);
    PostMessageW(targetHwnd, WM_APP_FINISHED, 0, reinterpret_cast<LPARAM>(heapRes));
  });
}

void paintHeaderBanner(HDC hdc, const RECT& client) {
  int headerH = sc(92);
  // 深空紫蓝平滑线性渐变横幅（#0F132A -> #2A1F5A -> #3B2878）
  TRIVERTEX verts[2] = {};
  verts[0].x = 0;
  verts[0].y = 0;
  verts[0].Red = 0x1000;
  verts[0].Green = 0x1400;
  verts[0].Blue = 0x2E00;
  verts[0].Alpha = 0xFF00;

  verts[1].x = client.right;
  verts[1].y = headerH;
  verts[1].Red = 0x3D00;
  verts[1].Green = 0x2600;
  verts[1].Blue = 0x7E00;
  verts[1].Alpha = 0xFF00;

  GRADIENT_RECT gRect = {0, 1};
  GdiGradientFill(hdc, verts, 2, &gRect, 1, GRADIENT_FILL_RECT_H);

  // 底部 2px 霓虹紫青高光线
  HBRUSH accentBr = CreateSolidBrush(RGB(139, 92, 246));
  RECT lineR = {0, headerH - sc(2), client.right, headerH};
  FillRect(hdc, &lineR, accentBr);
  DeleteObject(accentBr);

  // 左侧图标
  if (g_app.hIconBig) {
    DrawIconEx(hdc, sc(22), sc(18), g_app.hIconBig, sc(54), sc(54), 0, nullptr, DI_NORMAL);
  }

  SetBkMode(hdc, TRANSPARENT);
  SetTextColor(hdc, RGB(248, 250, 255));
  HFONT oldF = static_cast<HFONT>(SelectObject(hdc, g_app.hFontTitle));
  std::wstring title = gk_vault::utf8ToWide(g_app.brand.app_title);
  RECT tr = {sc(90), sc(18), client.right - sc(130), sc(50)};
  DrawTextW(hdc, title.c_str(), -1, &tr, DT_LEFT | DT_VCENTER | DT_SINGLELINE);

  SelectObject(hdc, g_app.hFontSub);
  SetTextColor(hdc, RGB(203, 213, 255));
  std::wstring step0Hint = gk_vault::utf8ToWide(g_app.brand.step0_hint);
  const wchar_t* stepHints[] = {
      step0Hint.c_str(),
      L"第 2 步 / 共 4 步 · 环境检测与安装组件选择",
      L"第 3 步 / 共 4 步 · 正在执行安装与校验",
      L"第 4 步 / 共 4 步 · 向导已完成",
  };
  RECT sr = {sc(90), sc(50), client.right - sc(20), sc(76)};
  DrawTextW(hdc, stepHints[g_app.step], -1, &sr, DT_LEFT | DT_VCENTER | DT_SINGLELINE);

  // 右上角版本徽章
  std::wstring verBadge = L"v" + gk_vault::utf8ToWide(g_app.brand.version_str) + gk_vault::utf8ToWide(g_app.brand.badge_free);
  SetTextColor(hdc, RGB(233, 213, 255));
  RECT vr = {client.right - sc(160), sc(20), client.right - sc(20), sc(44)};
  DrawTextW(hdc, verBadge.c_str(), -1, &vr, DT_RIGHT | DT_VCENTER | DT_SINGLELINE);

  // 底部分隔线
  int footTop = client.bottom - sc(58);
  HBRUSH sepBr = CreateSolidBrush(RGB(224, 228, 240));
  RECT sepR = {0, footTop, client.right, footTop + 1};
  FillRect(hdc, &sepR, sepBr);
  DeleteObject(sepBr);

  SelectObject(hdc, oldF);
}

void createWizardControls(HWND hwnd) {
  HINSTANCE hInst = GetModuleHandleW(nullptr);
  RECT rc{};
  GetClientRect(hwnd, &rc);
  int W = rc.right;
  int H = rc.bottom;
  int pad = sc(24);
  int contentTop = sc(108);
  int footY = H - sc(44);

  auto setFont = [](HWND h, HFONT f) {
    SendMessageW(h, WM_SETFONT, reinterpret_cast<WPARAM>(f), TRUE);
  };

  // --- Step 0：免费开源声明 + 官方直达按钮 + 强制确认勾选 ---
  g_app.hEditNotice = CreateWindowExW(
      WS_EX_CLIENTEDGE, L"EDIT", gk_vault::utf8ToWide(g_app.brand.free_notice).c_str(),
      WS_CHILD | ES_MULTILINE | ES_READONLY | ES_AUTOVSCROLL | WS_VSCROLL,
      pad, contentTop, W - pad * 2, sc(178), hwnd, reinterpret_cast<HMENU>(ID_EDIT_NOTICE), hInst, nullptr);
  setFont(g_app.hEditNotice, g_app.hFontBody);

  int btnRowY = contentTop + sc(190);
  int btnW = sc(176);
  int btnH = sc(32);
  g_app.hBtnOpenGh = CreateWindowExW(0, L"BUTTON", L"打开官方 GitHub 仓库", WS_CHILD | BS_PUSHBUTTON,
      pad, btnRowY, btnW, btnH, hwnd, reinterpret_cast<HMENU>(ID_BTN_OPEN_GH), hInst, nullptr);
  g_app.hBtnCopyQq = CreateWindowExW(0, L"BUTTON", (L"复制官方 QQ 群 " + gk_vault::utf8ToWide(g_app.brand.qq_group)).c_str(), WS_CHILD | BS_PUSHBUTTON,
      pad + btnW + sc(12), btnRowY, sc(196), btnH, hwnd, reinterpret_cast<HMENU>(ID_BTN_COPY_QQ), hInst, nullptr);
  g_app.hBtnJoinQq = CreateWindowExW(0, L"BUTTON", L"一键加入官方 QQ 群", WS_CHILD | BS_PUSHBUTTON,
      pad + btnW + sc(12) + sc(196) + sc(12), btnRowY, sc(166), btnH, hwnd, reinterpret_cast<HMENU>(ID_BTN_JOIN_QQ), hInst, nullptr);
  setFont(g_app.hBtnOpenGh, g_app.hFontBody);
  setFont(g_app.hBtnCopyQq, g_app.hFontBody);
  setFont(g_app.hBtnJoinQq, g_app.hFontBody);

  g_app.hChkConfirm = CreateWindowExW(
      0, L"BUTTON", gk_vault::utf8ToWide(g_app.brand.confirm_checkbox).c_str(),
      WS_CHILD | BS_AUTOCHECKBOX | BS_MULTILINE,
      pad, btnRowY + sc(48), W - pad * 2, sc(44), hwnd, reinterpret_cast<HMENU>(ID_CHK_CONFIRM_FREE), hInst, nullptr);
  setFont(g_app.hChkConfirm, g_app.hFontBold);

  // --- Step 1：环境检测与选项 ---
  g_app.hEditEnv = CreateWindowExW(
      WS_EX_CLIENTEDGE, L"EDIT", L"",
      WS_CHILD | ES_MULTILINE | ES_READONLY | ES_AUTOVSCROLL | WS_VSCROLL,
      pad, contentTop, W - pad * 2, sc(136), hwnd, reinterpret_cast<HMENU>(ID_EDIT_ENV), hInst, nullptr);
  setFont(g_app.hEditEnv, g_app.hFontBody);

  int optY = contentTop + sc(150);
  g_app.hChkMain = CreateWindowExW(0, L"BUTTON", L"安装 / 更新 Gemineko Hive 插件主体（必选，完整保留你的配置、壁纸与皮肤）",
      WS_CHILD | BS_AUTOCHECKBOX, pad, optY, W - pad * 2, sc(26), hwnd, reinterpret_cast<HMENU>(ID_CHK_OPT_MAIN), hInst, nullptr);
  SendMessageW(g_app.hChkMain, BM_SETCHECK, BST_CHECKED, 0);
  EnableWindow(g_app.hChkMain, FALSE);

  g_app.hChkSwarm = CreateWindowExW(0, L"BUTTON", L"同步为官方原生 Swarm 面板换肤（推荐，可随时一键无损还原）",
      WS_CHILD | BS_AUTOCHECKBOX, pad, optY + sc(34), W - pad * 2, sc(26), hwnd, reinterpret_cast<HMENU>(ID_CHK_OPT_SWARM), hInst, nullptr);
  SendMessageW(g_app.hChkSwarm, BM_SETCHECK, BST_CHECKED, 0);

  g_app.hChkAsar = CreateWindowExW(0, L"BUTTON", L"写入极薄 app.asar 首帧防白屏引导钩子（需先关闭 Antigravity，保留其他补丁）",
      WS_CHILD | BS_AUTOCHECKBOX, pad, optY + sc(68), W - pad * 2, sc(26), hwnd, reinterpret_cast<HMENU>(ID_CHK_OPT_ASAR), hInst, nullptr);
  SendMessageW(g_app.hChkAsar, BM_SETCHECK, BST_UNCHECKED, 0);

  setFont(g_app.hChkMain, g_app.hFontBody);
  setFont(g_app.hChkSwarm, g_app.hFontBody);
  setFont(g_app.hChkAsar, g_app.hFontBody);

  // --- Step 2：进度条与日志 ---
  g_app.hLblProgHead = CreateWindowExW(0, L"STATIC", L"正在准备...", WS_CHILD,
      pad, contentTop, W - pad * 2, sc(24), hwnd, reinterpret_cast<HMENU>(ID_LBL_PROG_HEAD), hInst, nullptr);
  setFont(g_app.hLblProgHead, g_app.hFontBold);

  g_app.hProgBar = CreateWindowExW(0, PROGRESS_CLASSW, nullptr, WS_CHILD | PBS_SMOOTH,
      pad, contentTop + sc(30), W - pad * 2, sc(22), hwnd, reinterpret_cast<HMENU>(ID_PROGRESS_BAR), hInst, nullptr);
  SendMessageW(g_app.hProgBar, PBM_SETRANGE, 0, MAKELPARAM(0, 100));

  g_app.hEditLog = CreateWindowExW(
      WS_EX_CLIENTEDGE, L"EDIT", L"",
      WS_CHILD | ES_MULTILINE | ES_READONLY | ES_AUTOVSCROLL | WS_VSCROLL,
      pad, contentTop + sc(64), W - pad * 2, sc(216), hwnd, reinterpret_cast<HMENU>(ID_EDIT_LOG), hInst, nullptr);
  setFont(g_app.hEditLog, g_app.hFontMono);

  // --- Step 3：完成页 ---
  g_app.hEditDone = CreateWindowExW(
      WS_EX_CLIENTEDGE, L"EDIT", L"",
      WS_CHILD | ES_MULTILINE | ES_READONLY | ES_AUTOVSCROLL | WS_VSCROLL,
      pad, contentTop, W - pad * 2, sc(215), hwnd, reinterpret_cast<HMENU>(ID_EDIT_DONE), hInst, nullptr);
  setFont(g_app.hEditDone, g_app.hFontBody);

  g_app.hBtnDoneGh = CreateWindowExW(0, L"BUTTON", L"访问 GitHub 官方仓库", WS_CHILD | BS_PUSHBUTTON,
      pad, contentTop + sc(230), sc(186), sc(34), hwnd, reinterpret_cast<HMENU>(ID_BTN_DONE_GH), hInst, nullptr);
  g_app.hBtnDoneQq = CreateWindowExW(0, L"BUTTON", (L"加入官方 QQ 交流群 " + gk_vault::utf8ToWide(g_app.brand.qq_group)).c_str(), WS_CHILD | BS_PUSHBUTTON,
      pad + sc(198), contentTop + sc(230), sc(216), sc(34), hwnd, reinterpret_cast<HMENU>(ID_BTN_DONE_QQ), hInst, nullptr);
  setFont(g_app.hBtnDoneGh, g_app.hFontBody);
  setFont(g_app.hBtnDoneQq, g_app.hFontBody);

  // --- 底部常驻按钮栏 ---
  g_app.hBtnUninstall = CreateWindowExW(0, L"BUTTON", L"卸载 / 还原官方原版", WS_CHILD | BS_PUSHBUTTON,
      pad, footY, sc(158), sc(32), hwnd, reinterpret_cast<HMENU>(ID_BTN_UNINSTALL), hInst, nullptr);
  g_app.hBtnBack = CreateWindowExW(0, L"BUTTON", L"< 上一步", WS_CHILD | BS_PUSHBUTTON,
      W - pad - sc(312), footY, sc(96), sc(32), hwnd, reinterpret_cast<HMENU>(ID_BTN_BACK), hInst, nullptr);
  g_app.hBtnNext = CreateWindowExW(0, L"BUTTON", L"下一步 >", WS_CHILD | BS_DEFPUSHBUTTON,
      W - pad - sc(206), footY, sc(108), sc(32), hwnd, reinterpret_cast<HMENU>(ID_BTN_NEXT), hInst, nullptr);
  g_app.hBtnCancel = CreateWindowExW(0, L"BUTTON", L"取消", WS_CHILD | BS_PUSHBUTTON,
      W - pad - sc(88), footY, sc(88), sc(32), hwnd, reinterpret_cast<HMENU>(ID_BTN_CANCEL), hInst, nullptr);

  setFont(g_app.hBtnUninstall, g_app.hFontBody);
  setFont(g_app.hBtnBack, g_app.hFontBody);
  setFont(g_app.hBtnNext, g_app.hFontBold);
  setFont(g_app.hBtnCancel, g_app.hFontBody);
}

LRESULT CALLBACK wndProc(HWND hwnd, UINT msg, WPARAM wp, LPARAM lp) {
  switch (msg) {
    case WM_CREATE:
      createWizardControls(hwnd);
      updateStepVisibility();
      return 0;

    case WM_PAINT: {
      PAINTSTRUCT ps{};
      HDC hdc = BeginPaint(hwnd, &ps);
      RECT rc{};
      GetClientRect(hwnd, &rc);
      FillRect(hdc, &rc, g_app.hBrBg);
      paintHeaderBanner(hdc, rc);
      EndPaint(hwnd, &ps);
      return 0;
    }

    case WM_CTLCOLORSTATIC: {
      HDC hdc = reinterpret_cast<HDC>(wp);
      HWND ctrl = reinterpret_cast<HWND>(lp);
      SetBkMode(hdc, OPAQUE);
      if (ctrl == g_app.hEditNotice) {
        SetTextColor(hdc, RGB(127, 29, 29));
        SetBkColor(hdc, RGB(255, 245, 245));
        return reinterpret_cast<LRESULT>(g_app.hBrWarn);
      }
      if (ctrl == g_app.hEditEnv || ctrl == g_app.hEditLog || ctrl == g_app.hEditDone) {
        SetTextColor(hdc, RGB(24, 30, 52));
        SetBkColor(hdc, RGB(255, 255, 255));
        return reinterpret_cast<LRESULT>(g_app.hBrCard);
      }
      SetTextColor(hdc, RGB(24, 30, 52));
      SetBkColor(hdc, RGB(246, 248, 253));
      return reinterpret_cast<LRESULT>(g_app.hBrBg);
    }

    case WM_CTLCOLORBTN: {
      HDC hdc = reinterpret_cast<HDC>(wp);
      SetTextColor(hdc, RGB(24, 30, 52));
      SetBkColor(hdc, RGB(246, 248, 253));
      return reinterpret_cast<LRESULT>(g_app.hBrBg);
    }

    case WM_COMMAND: {
      int id = LOWORD(wp);
      if (id == ID_CHK_CONFIRM_FREE) {
        bool confirmed = (SendMessageW(g_app.hChkConfirm, BM_GETCHECK, 0, 0) == BST_CHECKED);
        EnableWindow(g_app.hBtnNext, confirmed ? TRUE : FALSE);
        return 0;
      }
      if (id == ID_BTN_OPEN_GH || id == ID_BTN_DONE_GH) {
        openUrlSafe(g_app.brand.repo_url);
        return 0;
      }
      if (id == ID_BTN_COPY_QQ) {
        std::wstring qq = gk_vault::utf8ToWide(g_app.brand.qq_group);
        copyTextToClipboard(hwnd, qq);
        MessageBoxW(hwnd, (L"已复制官方免费 QQ 交流群号：" + qq).c_str(), L"提示", MB_OK | MB_ICONINFORMATION);
        return 0;
      }
      if (id == ID_BTN_JOIN_QQ || id == ID_BTN_DONE_QQ) {
        openUrlSafe(g_app.brand.qq_join_url);
        return 0;
      }
      if (id == ID_BTN_UNINSTALL) {
        int ans = MessageBoxW(
            hwnd,
            L"确定要卸载《Gemineko Hive · 基米窝》并无损还原官方原版 Swarm 与 app.asar 吗？\r\n（你的个人配置与壁纸路径将安全保留，不会误删）",
            L"确认卸载与还原",
            MB_YESNO | MB_ICONQUESTION);
        if (ans == IDYES) {
          g_app.env = gk_engine::probeEnvironment();
          startBackgroundWorker(true);
        }
        return 0;
      }
      if (id == ID_BTN_BACK) {
        if (g_app.step == 1) {
          g_app.step = 0;
          updateStepVisibility();
        }
        return 0;
      }
      if (id == ID_BTN_NEXT) {
        if (g_app.step == 0) {
          if (SendMessageW(g_app.hChkConfirm, BM_GETCHECK, 0, 0) != BST_CHECKED) {
            MessageBoxW(hwnd, gk_vault::utf8ToWide(g_app.brand.must_confirm_msg).c_str(), L"请先确认", MB_OK | MB_ICONWARNING);
            return 0;
          }
          g_app.step = 1;
          updateStepVisibility();
        } else if (g_app.step == 1) {
          g_app.opts.applySwarmPatch = (SendMessageW(g_app.hChkSwarm, BM_GETCHECK, 0, 0) == BST_CHECKED);
          g_app.opts.applyHostAsar = (SendMessageW(g_app.hChkAsar, BM_GETCHECK, 0, 0) == BST_CHECKED);
          if (g_app.opts.applyHostAsar && gk_engine::isProcessRunningByName(L"Antigravity.exe")) {
            int ans = MessageBoxW(
                hwnd,
                L"检测到 Google Antigravity 当前正在运行。\r\n为保护你未保存的工作，本安装器不会强行关闭 IDE。\r\n\r\n请先手动关闭 Antigravity 后点「重试」，或点「忽略」先跳过 app.asar 仅安装插件主体。",
                L"Antigravity 正在运行",
                MB_ABORTRETRYIGNORE | MB_ICONWARNING);
            if (ans == IDRETRY) {
              refreshEnvSummaryText();
              return 0;
            }
            if (ans == IDABORT) return 0;
            g_app.opts.applyHostAsar = false;
            SendMessageW(g_app.hChkAsar, BM_SETCHECK, BST_UNCHECKED, 0);
          }
          startBackgroundWorker(false);
        } else if (g_app.step == 3) {
          DestroyWindow(hwnd);
        }
        return 0;
      }
      if (id == ID_BTN_CANCEL) {
        if (g_app.working) {
          g_app.cancelled.store(true);
          EnableWindow(g_app.hBtnCancel, FALSE);
          appendLogLine(L"• 正在安全中止当前任务，请稍候...");
          return 0;
        }
        DestroyWindow(hwnd);
        return 0;
      }
      return 0;
    }

    case WM_APP_PROGRESS: {
      auto* u = reinterpret_cast<gk_engine::ProgressUpdate*>(lp);
      if (u) {
        if (u->percent >= 0 && u->percent <= 100) {
          SendMessageW(g_app.hProgBar, PBM_SETPOS, u->percent, 0);
        }
        if (!u->headline.empty()) SetWindowTextW(g_app.hLblProgHead, u->headline.c_str());
        if (!u->logLine.empty()) appendLogLine(u->logLine);
        delete u;
      }
      return 0;
    }

    case WM_APP_FINISHED: {
      auto* r = reinterpret_cast<gk_engine::ActionResult*>(lp);
      g_app.working = false;
      if (r) {
        g_app.lastResult = *r;
        delete r;
      }
      g_app.step = 3;
      std::wstring body = g_app.lastResult.ok
          ? g_app.lastResult.summary
          : (L"操作未能完成：\r\n\r\n" + g_app.lastResult.errorMsg + L"\r\n\r\n如需帮助，欢迎点击下方按钮访问 GitHub 或加入官方免费 QQ 交流群。");
      SetWindowTextW(g_app.hEditDone, body.c_str());
      updateStepVisibility();
      return 0;
    }

    case WM_CLOSE:
      if (g_app.working) {
        MessageBoxW(hwnd, L"正在执行安装/卸载，请等待当前步骤完成或点击「中止」。", L"请稍候", MB_OK | MB_ICONINFORMATION);
        return 0;
      }
      DestroyWindow(hwnd);
      return 0;

    case WM_DESTROY:
      g_app.cancelled.store(true);
      if (g_app.worker.joinable()) g_app.worker.join();
      PostQuitMessage(0);
      return 0;
  }
  return DefWindowProcW(hwnd, msg, wp, lp);
}

}  // namespace

int WINAPI wWinMain(HINSTANCE hInst, HINSTANCE, LPWSTR, int nCmdShow) {
  // 1. 启用 Per-Monitor V2 高 DPI 清晰渲染
  HMODULE hUser32 = GetModuleHandleW(L"user32.dll");
  if (hUser32) {
    using SetDpiCtxFn = BOOL(WINAPI*)(DPI_AWARENESS_CONTEXT);
    auto fn = reinterpret_cast<SetDpiCtxFn>(GetProcAddress(hUser32, "SetProcessDpiAwarenessContext"));
    if (fn) fn(DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2);
  }

  // 2. 启动第一时间执行加密 Vault 解密与复合 SHA-256 防篡改自校验
  if (!gk_vault_data::loadAndVerifyBrand(g_app.brand)) {
    MessageBoxW(
        nullptr,
        L"检测到本安装程序已被非官方修改或篡改，已中止运行。请前往官方开源仓库免费获取正版安装器。",
        L"安全校验失败",
        MB_OK | MB_ICONERROR);
    return 1;
  }

  INITCOMMONCONTROLSEX icc{};
  icc.dwSize = sizeof(icc);
  icc.dwICC = ICC_PROGRESS_CLASS | ICC_STANDARD_CLASSES;
  InitCommonControlsEx(&icc);

  // 获取主屏 DPI
  HDC screenDc = GetDC(nullptr);
  g_app.dpi = screenDc ? GetDeviceCaps(screenDc, LOGPIXELSX) : 96;
  if (screenDc) ReleaseDC(nullptr, screenDc);

  g_app.hIconBig = static_cast<HICON>(LoadImageW(hInst, MAKEINTRESOURCEW(101), IMAGE_ICON, sc(54), sc(54), 0));
  g_app.hIconSmall = static_cast<HICON>(LoadImageW(hInst, MAKEINTRESOURCEW(101), IMAGE_ICON, sc(16), sc(16), 0));

  auto makeFont = [](int pt, int weight, const wchar_t* face) {
    return CreateFontW(-MulDiv(pt, g_app.dpi, 72), 0, 0, 0, weight, FALSE, FALSE, FALSE,
                       DEFAULT_CHARSET, OUT_DEFAULT_PRECIS, CLIP_DEFAULT_PRECIS, CLEARTYPE_QUALITY,
                       DEFAULT_PITCH | FF_DONTCARE, face);
  };
  g_app.hFontTitle = makeFont(14, FW_BOLD, L"Microsoft YaHei UI");
  g_app.hFontSub = makeFont(9, FW_NORMAL, L"Microsoft YaHei UI");
  g_app.hFontBody = makeFont(9, FW_NORMAL, L"Microsoft YaHei UI");
  g_app.hFontBold = makeFont(9, FW_SEMIBOLD, L"Microsoft YaHei UI");
  g_app.hFontMono = makeFont(9, FW_NORMAL, L"Microsoft YaHei UI");

  g_app.hBrBg = CreateSolidBrush(RGB(246, 248, 253));
  g_app.hBrCard = CreateSolidBrush(RGB(255, 255, 255));
  g_app.hBrWarn = CreateSolidBrush(RGB(255, 245, 245));

  const wchar_t* clsName = L"GeminekoHiveSetupWizardClass";
  WNDCLASSEXW wc{};
  wc.cbSize = sizeof(wc);
  wc.lpfnWndProc = wndProc;
  wc.hInstance = hInst;
  wc.hIcon = g_app.hIconBig;
  wc.hIconSm = g_app.hIconSmall;
  wc.hCursor = LoadCursorW(nullptr, IDC_ARROW);
  wc.hbrBackground = g_app.hBrBg;
  wc.lpszClassName = clsName;
  RegisterClassExW(&wc);

  int winW = sc(640);
  int winH = sc(486);
  DWORD style = WS_OVERLAPPED | WS_CAPTION | WS_SYSMENU | WS_MINIMIZEBOX;
  RECT wr = {0, 0, winW, winH};
  AdjustWindowRect(&wr, style, FALSE);
  int fullW = wr.right - wr.left;
  int fullH = wr.bottom - wr.top;
  int posX = (GetSystemMetrics(SM_CXSCREEN) - fullW) / 2;
  int posY = (GetSystemMetrics(SM_CYSCREEN) - fullH) / 2;

  std::wstring winTitle = gk_vault::utf8ToWide(g_app.brand.app_title) + L" v" + gk_vault::utf8ToWide(g_app.brand.version_str);
  g_app.hwnd = CreateWindowExW(0, clsName, winTitle.c_str(), style, posX, posY, fullW, fullH, nullptr, nullptr, hInst, nullptr);
  if (!g_app.hwnd) return 1;

  ShowWindow(g_app.hwnd, nCmdShow);
  UpdateWindow(g_app.hwnd);

  MSG msg{};
  while (GetMessageW(&msg, nullptr, 0, 0) > 0) {
    if (!IsDialogMessageW(g_app.hwnd, &msg)) {
      TranslateMessage(&msg);
      DispatchMessageW(&msg);
    }
  }

  DeleteObject(g_app.hFontTitle);
  DeleteObject(g_app.hFontSub);
  DeleteObject(g_app.hFontBody);
  DeleteObject(g_app.hFontBold);
  DeleteObject(g_app.hFontMono);
  DeleteObject(g_app.hBrBg);
  DeleteObject(g_app.hBrCard);
  DeleteObject(g_app.hBrWarn);
  if (g_app.hIconBig) DestroyIcon(g_app.hIconBig);
  if (g_app.hIconSmall) DestroyIcon(g_app.hIconSmall);
  return static_cast<int>(msg.wParam);
}
