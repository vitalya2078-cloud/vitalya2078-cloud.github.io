// «Физпрактикум» для Windows 7 и новее: окно программы на C++ (Win32 + Microsoft WebView2).
// Интерфейс (dist/) встроен в .exe ресурсом app.pak и отдаётся по адресу http://tauri.localhost/ (как раньше),
// видеоуроки — по http://fzv.localhost/video/… с перемоткой (Range). Движок — своя копия WebView2 версии 109
// в папке WebView2Runtime рядом с программой: последняя версия, которая работает в Windows 7.
// Команды интерфейса (window.__TAURI__.core.invoke) те же, что были в версии на Rust: интерфейс не меняется.
#ifndef UNICODE
#define UNICODE
#endif
#define NOMINMAX
#include <windows.h>
#include <shellapi.h>
#include <shlobj.h>
#include <shobjidl.h>
#include <shlwapi.h>
#include <deque>
#include <functional>
#include <map>
#include <string>
#include <vector>
#include "WebView2.h"
#include "json.h"
#include "lan.h"
#include "license.h"
#include "patch.h"
#include "platform.h"
#include "resource.h"

#ifndef FZ_VERSION
#define FZ_VERSION "0.0.0"
#endif

// ---------- обработчики WebView2 (COM) без WRL: работает и в MSVC, и в MinGW ----------
template <class I, const IID* PIID, class... A>
class Handler : public I {
  LONG rc_ = 1;
  std::function<HRESULT(A...)> f_;
 public:
  explicit Handler(std::function<HRESULT(A...)> f) : f_(std::move(f)) {}
  virtual ~Handler() {}
  HRESULT STDMETHODCALLTYPE QueryInterface(REFIID riid, void** p) override {
    if (riid == IID_IUnknown || riid == *PIID) { *p = static_cast<I*>(this); AddRef(); return S_OK; }
    *p = nullptr; return E_NOINTERFACE;
  }
  ULONG STDMETHODCALLTYPE AddRef() override { return (ULONG)InterlockedIncrement(&rc_); }
  ULONG STDMETHODCALLTYPE Release() override { LONG r = InterlockedDecrement(&rc_); if (!r) delete this; return (ULONG)r; }
  HRESULT STDMETHODCALLTYPE Invoke(A... a) override { return f_(a...); }
};
template <class H, class F> H* make(F f) { return new H(f); }
using EnvDone = Handler<ICoreWebView2CreateCoreWebView2EnvironmentCompletedHandler, &IID_ICoreWebView2CreateCoreWebView2EnvironmentCompletedHandler, HRESULT, ICoreWebView2Environment*>;
using CtlDone = Handler<ICoreWebView2CreateCoreWebView2ControllerCompletedHandler, &IID_ICoreWebView2CreateCoreWebView2ControllerCompletedHandler, HRESULT, ICoreWebView2Controller*>;
using ResReq = Handler<ICoreWebView2WebResourceRequestedEventHandler, &IID_ICoreWebView2WebResourceRequestedEventHandler, ICoreWebView2*, ICoreWebView2WebResourceRequestedEventArgs*>;
using MsgRecv = Handler<ICoreWebView2WebMessageReceivedEventHandler, &IID_ICoreWebView2WebMessageReceivedEventHandler, ICoreWebView2*, ICoreWebView2WebMessageReceivedEventArgs*>;
using NavStart = Handler<ICoreWebView2NavigationStartingEventHandler, &IID_ICoreWebView2NavigationStartingEventHandler, ICoreWebView2*, ICoreWebView2NavigationStartingEventArgs*>;
using NewWin = Handler<ICoreWebView2NewWindowRequestedEventHandler, &IID_ICoreWebView2NewWindowRequestedEventHandler, ICoreWebView2*, ICoreWebView2NewWindowRequestedEventArgs*>;
using ProcFail = Handler<ICoreWebView2ProcessFailedEventHandler, &IID_ICoreWebView2ProcessFailedEventHandler, ICoreWebView2*, ICoreWebView2ProcessFailedEventArgs*>;
using ScriptDone = Handler<ICoreWebView2AddScriptToExecuteOnDocumentCreatedCompletedHandler, &IID_ICoreWebView2AddScriptToExecuteOnDocumentCreatedCompletedHandler, HRESULT, LPCWSTR>;
using PdfDone = Handler<ICoreWebView2PrintToPdfCompletedHandler, &IID_ICoreWebView2PrintToPdfCompletedHandler, HRESULT, BOOL>;

template <class T> struct Ptr {  // простой умный указатель для COM
  T* p = nullptr;
  ~Ptr() { if (p) p->Release(); }
  T** put() { if (p) { p->Release(); p = nullptr; } return &p; }
  T* operator->() const { return p; }
  explicit operator bool() const { return p != nullptr; }
};
struct CoStr {  // строка, выделенная WebView2 (освобождается CoTaskMemFree)
  LPWSTR s = nullptr;
  ~CoStr() { if (s) CoTaskMemFree(s); }
  std::wstring str() const { return s ? s : L""; }
};

// ---------- состояние ----------
static HWND g_wnd;
static ICoreWebView2Environment* g_env;
static ICoreWebView2Controller* g_ctl;
static ICoreWebView2* g_wv;
static bool g_full = false;
static WINDOWPLACEMENT g_place = {sizeof(WINDOWPLACEMENT)};
static LONG g_style;
static const UINT WM_FZ_CMD = WM_APP + 1;
struct Req { double id; std::string cmd; Json args; };
static std::deque<Req> g_queue;

// ---------- папки программы ----------
// 3.0: «Физпрактикум 3» ставится рядом с прежней версией 2.x и её не трогает: свои папки данных (Fizpraktikum3),
// своё окно (класс Fizpraktikum3). Лицензия - общая с прежней версией (%LOCALAPPDATA%\Fizpraktikum, license.cpp).
#define FZ_DATA "Fizpraktikum3"
#define FZ_OLD_DATA "Fizpraktikum"
// Обновление программы целиком: новая версия .exe лежит в папке обновлений (app\<версия>\Fizpraktikum.exe),
// установленная программа запускает её сама (см. app_launch) и передаёт ей свою папку: --fz-base <папка> --fz-shell <версия>.
static std::string g_base_dir, g_base_exe, g_shell_ver = FZ_VERSION, g_app_fzp, g_app_dir, g_app_ver, g_app_rolled;
static bool g_child = false;   // эта программа запущена как обновление установленной
static std::string base_dir() { return g_base_dir.empty() ? exe_dir() : g_base_dir; }

// ---------- встроенный интерфейс: app.pak (FZPK, число файлов, [длина имени, имя, смещение, размер], данные) ----------
struct Asset { const unsigned char* data; DWORD size; };
static std::map<std::string, Asset> g_assets;
static bool load_pak(HMODULE mod = nullptr) {
  HRSRC r = FindResourceW(mod, MAKEINTRESOURCEW(IDR_APP_PAK), RT_RCDATA); if (!r) return false;
  HGLOBAL h = LoadResource(mod, r); if (!h) return false;
  const unsigned char* p = (const unsigned char*)LockResource(h); DWORD total = SizeofResource(mod, r);
  if (!p || total < 8 || memcmp(p, "FZPK", 4)) return false;
  auto u32 = [&](size_t o) { return (DWORD)p[o] | (DWORD)p[o + 1] << 8 | (DWORD)p[o + 2] << 16 | (DWORD)p[o + 3] << 24; };
  DWORD n = u32(4); size_t o = 8;
  std::vector<std::pair<std::string, std::pair<DWORD, DWORD>>> idx;
  for (DWORD i = 0; i < n; i++) {
    if (o + 2 > total) return false;
    DWORD len = p[o] | p[o + 1] << 8; o += 2;
    if (o + len + 8 > total) return false;
    std::string name((const char*)p + o, len); o += len;
    idx.push_back({name, {u32(o), u32(o + 4)}}); o += 8;
  }
  for (auto& e : idx) { if (o + e.second.first + e.second.second > total) return false; g_assets[e.first] = {p + o + e.second.first, e.second.second}; }
  return true;
}
// ---------- патч-обновления интерфейса (.fzp, подпись кафедры; описание — patch.h) ----------
// Установленное обновление лежит в %ProgramData%\Fizpraktikum3\ui (общее для всех пользователей компьютера) или,
// если туда нельзя писать, в %LOCALAPPDATA%\Fizpraktikum3\ui: current.fzp — действующее, previous.fzp — прежнее (для отката),
// state.txt — «на испытании»: пока интерфейс не сообщил, что открылся, после двух неудачных запусков возвращается прежний.
#ifndef FZ_LICENSE_PUBKEY
#define FZ_LICENSE_PUBKEY ""
#endif
static std::vector<unsigned char> g_patch;            // действующее обновление: данные нужны всё время работы
static std::string g_ui_ver = FZ_VERSION, g_patch_dir, g_rolled_back;
static std::string patch_pubkey() {
#ifdef FZ_TEST
  wchar_t b[80]; DWORD n = GetEnvironmentVariableW(L"FZ_TEST_PATCH_PUBKEY", b, 80); if (n && n < 80) return U(std::wstring(b, n));
#endif
  return FZ_LICENSE_PUBKEY;
}
static std::string program_data() {
#ifdef FZ_TEST
  // проверка «без прав администратора»: автотест подставляет папку, куда писать нельзя
  { wchar_t t[MAX_PATH]; DWORD n = GetEnvironmentVariableW(L"FZ_TEST_PROGRAMDATA", t, MAX_PATH); if (n && n < MAX_PATH) return U(std::wstring(t, n)); }
#endif
  wchar_t b[MAX_PATH]; return SUCCEEDED(SHGetFolderPathW(nullptr, CSIDL_COMMON_APPDATA, nullptr, 0, b)) ? U(b) : "";
}
static std::vector<std::string> patch_dirs() {
  std::vector<std::string> d; std::string p = program_data();
  if (!p.empty()) d.push_back(p + "\\" FZ_DATA "\\ui");
  d.push_back(local_appdata() + "\\" FZ_DATA "\\ui"); return d;
}
// обновления программы целиком (.fzp с _app/Fizpraktikum.exe внутри): current.fzp, previous.fzp, state.txt, <версия>\Fizpraktikum.exe
static std::vector<std::string> app_dirs() {
  std::vector<std::string> d; std::string p = program_data();
  if (!p.empty()) d.push_back(p + "\\" FZ_DATA "\\app");
  d.push_back(local_appdata() + "\\" FZ_DATA "\\app"); return d;
}
static const char* APP_EXE = "_app/Fizpraktikum.exe";
static std::string b64_decode(const std::string& in) {
  std::string out; int v = 0, bits = 0;
  for (unsigned char c : in) {
    int d = c >= 'A' && c <= 'Z' ? c - 'A' : c >= 'a' && c <= 'z' ? c - 'a' + 26 : c >= '0' && c <= '9' ? c - '0' + 52 : c == '+' ? 62 : c == '/' ? 63 : -1;
    if (d < 0) continue; v = (v << 6) | d; bits += 6; if (bits >= 8) { bits -= 8; out += (char)((v >> bits) & 0xFF); }
  }
  return out;
}
static bool read_bin(const std::string& path, std::vector<unsigned char>& out, size_t limit = 400u << 20) {
  std::string t; if (!read_file(path, t, limit)) return false; out.assign(t.begin(), t.end()); return true;
}
static bool exists(const std::string& p) { return GetFileAttributesW(W(p).c_str()) != INVALID_FILE_ATTRIBUTES; }
static bool move_over(const std::string& a, const std::string& b) { return MoveFileExW(W(a).c_str(), W(b).c_str(), MOVEFILE_REPLACE_EXISTING | MOVEFILE_WRITE_THROUGH) != 0; }
static bool dir_writable(const std::string& d) {
  size_t k = d.find_last_of('\\'); if (k != std::string::npos) make_dir(d.substr(0, k));
  if (!make_dir(d)) return false;
  std::string t = d + "\\.write-test"; bool ok = write_file(t, "1"); DeleteFileW(W(t).c_str()); return ok;
}
// содержит ли обновление саму программу (.exe): тогда это обновление программы целиком (3.0)
static bool patch_app_entry(const std::vector<unsigned char>& f, const fzp::Info& i, fzp::Entry& e) {
  std::map<std::string, fzp::Entry> idx;
  if (!fzp::pak_index(f.data() + i.pak_off, i.pak_size, idx)) return false;
  auto it = idx.find(APP_EXE); if (it == idx.end() || it->second.size < 4096) return false;
  e = it->second; return true;
}
// годно ли обновление: подпись кафедры, новее работающей программы; обновлению программы целиком нужна установленная
// программа не старше min_shell (она его запускает), обновлению интерфейса - работающая программа не старше min_shell
static bool patch_usable(const std::vector<unsigned char>& f, fzp::Info& i, std::string& err, bool* app = nullptr) {
  if (!fzp::verify(f, patch_pubkey(), i, err)) return false;
  fzp::Entry e; bool is_app = patch_app_entry(f, i, e); if (app) *app = is_app;
  std::string host = is_app ? g_shell_ver : std::string(FZ_VERSION);
  if (fzp::ver_cmp(i.min_shell, host) > 0) { err = "обновлению " + i.version + " нужна программа не старше " + i.min_shell + ": установите новую версию программы"; return false; }
  if (fzp::ver_cmp(i.version, FZ_VERSION) <= 0) { err = "это обновление не новее самой программы (" + std::string(FZ_VERSION) + ")"; return false; }
  return true;
}
static void trial_write(const std::string& dir, const fzp::Trial& t) {
  std::string p = dir + "\\state.txt";
  if (t.version.empty()) DeleteFileW(W(p).c_str()); else write_file(p, fzp::trial_text(t));
}
static void patch_rollback_in(const std::string& dir) {
  std::string cur = dir + "\\current.fzp", prev = dir + "\\previous.fzp";
  if (exists(prev)) move_over(prev, cur); else DeleteFileW(W(cur).c_str());
  trial_write(dir, fzp::Trial());
}
// «на испытании»: каждый запуск без ui_ready считается; после двух - возврат прежнего
static void trial_boot(const std::vector<std::string>& dirs, std::string& rolled) {
  for (auto& d : dirs) {
    std::string st; if (!read_file(d + "\\state.txt", st, 4096)) continue;
    fzp::Trial t = fzp::trial_parse(st); if (t.version.empty()) continue;
    if (t.starts >= fzp::MAX_TRIAL_STARTS) { patch_rollback_in(d); rolled = t.version; continue; }
    t.starts++; trial_write(d, t);
  }
}
// при запуске: откат неудачного обновления, затем самое новое годное обновление поверх встроенного интерфейса
static void patch_boot() {
  trial_boot(patch_dirs(), g_rolled_back);
  std::vector<unsigned char> best; fzp::Info bi; std::string bdir;
  for (auto& d : patch_dirs()) {
    std::vector<unsigned char> f; fzp::Info i; std::string err; bool app = false;
    if (!read_bin(d + "\\current.fzp", f) || !patch_usable(f, i, err, &app) || app || fzp::ver_cmp(i.version, g_ui_ver) <= 0) continue;
    if (best.empty() || fzp::ver_cmp(i.version, bi.version) > 0) { best.swap(f); bi = i; bdir = d; }
  }
  if (best.empty()) return;
  g_patch.swap(best);
  std::map<std::string, fzp::Entry> idx;
  if (!fzp::pak_index(g_patch.data() + bi.pak_off, bi.pak_size, idx)) { g_patch.clear(); return; }
  for (auto& e : idx) g_assets[e.first] = {g_patch.data() + bi.pak_off + e.second.off, (DWORD)e.second.size};   // чего нет в обновлении — из программы
  g_ui_ver = bi.version; g_patch_dir = bdir;
}

// ---------- обновление программы целиком (3.0) ----------
// Файл обновления тот же (.fzp, подпись кафедры), внутри - ещё и сама программа _app/Fizpraktikum.exe.
// Установленная программа (её ставит установщик, она же «запускалка») при каждом запуске ищет самое новое годное
// обновление в папке app, кладёт его .exe в app\<версия>\ (сверяя с подписанным файлом) и запускает вместо себя.
// Новая версия берёт движок WebView2 и видеоуроки у установленной программы, интерфейс - из файла обновления.
// Если новая версия дважды не открылась (нет ui_ready), установленная возвращает прежнюю - как с обновлением интерфейса.
static std::vector<unsigned char> g_app_patch;
static std::string fzp_version(const std::string& path) {
  std::vector<unsigned char> f; fzp::Info i; std::string e;
  return read_bin(path, f) && fzp::verify(f, patch_pubkey(), i, e) ? i.version : "";
}
static void app_cleanup(const std::string& dir, const std::string& keep1, const std::string& keep2) {   // старые папки версий
  WIN32_FIND_DATAW fd; HANDLE h = FindFirstFileW(W(dir + "\\*").c_str(), &fd); if (h == INVALID_HANDLE_VALUE) return;
  std::vector<std::string> old;
  do {
    if (!(fd.dwFileAttributes & FILE_ATTRIBUTE_DIRECTORY)) continue;
    std::string n = U(fd.cFileName); if (fzp::ver_ok(n) && n != keep1 && n != keep2) old.push_back(n);
  } while (old.size() < 50 && FindNextFileW(h, &fd));
  FindClose(h);
  for (auto& n : old) { DeleteFileW(W(dir + "\\" + n + "\\Fizpraktikum.exe").c_str()); RemoveDirectoryW(W(dir + "\\" + n).c_str()); }
}
static bool app_launch() {
  trial_boot(app_dirs(), g_app_rolled);
  std::vector<unsigned char> best; fzp::Info bi; std::string bdir; fzp::Entry be;
  for (auto& d : app_dirs()) {
    std::vector<unsigned char> f; fzp::Info i; std::string err; bool app = false; fzp::Entry e;
    if (!read_bin(d + "\\current.fzp", f) || !patch_usable(f, i, err, &app) || !app || !patch_app_entry(f, i, e)) continue;
    if (best.empty() || fzp::ver_cmp(i.version, bi.version) > 0) { best.swap(f); bi = i; bdir = d; be = e; }
  }
  if (best.empty()) return false;
  std::string vdir = bdir + "\\" + bi.version, exe = vdir + "\\Fizpraktikum.exe";
  std::string want((const char*)best.data() + bi.pak_off + be.off, be.size), have;
  if (!read_file(exe, have, want.size() + 1) || have != want) {   // нет или не совпадает с подписанным - записать заново
    make_dir(vdir); std::string tmp = exe + ".tmp";
    if (!write_file(tmp, want) || !move_over(tmp, exe)) { DeleteFileW(W(tmp).c_str()); return false; }
  }
  app_cleanup(bdir, bi.version, fzp_version(bdir + "\\previous.fzp"));
  std::wstring cmd = L"\"" + W(exe) + L"\" --fz-base \"" + W(exe_dir()) + L"\" --fz-shell " + W(FZ_VERSION) + L" --fz-app \"" + W(bdir + "\\current.fzp") + L"\"";
  if (!g_app_rolled.empty()) cmd += L" --fz-rolled " + W(g_app_rolled);
  STARTUPINFOW si = {sizeof si}; PROCESS_INFORMATION pi = {};
  if (!CreateProcessW(W(exe).c_str(), &cmd[0], nullptr, nullptr, FALSE, 0, nullptr, W(vdir).c_str(), &si, &pi)) return false;
  CloseHandle(pi.hThread); CloseHandle(pi.hProcess); return true;
}
static void parse_args() {
  int n = 0; LPWSTR* a = CommandLineToArgvW(GetCommandLineW(), &n); if (!a) return;
  for (int i = 1; i + 1 < n; i++) {
    std::wstring k = a[i]; std::string v = U(a[i + 1]);
    if (k == L"--fz-base") { g_base_dir = v; i++; }
    else if (k == L"--fz-shell") { if (fzp::ver_ok(v)) g_shell_ver = v; i++; }
    else if (k == L"--fz-app") { g_app_fzp = v; i++; }
    else if (k == L"--fz-rolled") { if (fzp::ver_ok(v)) g_app_rolled = v; i++; }
  }
  LocalFree(a);
  while (!g_base_dir.empty() && (g_base_dir.back() == '\\' || g_base_dir.back() == '"')) g_base_dir.pop_back();
  g_child = !g_base_dir.empty() && !g_app_fzp.empty();
  if (!g_child) { g_base_dir.clear(); g_app_fzp.clear(); g_shell_ver = FZ_VERSION; }
  else g_base_exe = g_base_dir + "\\Fizpraktikum.exe";
}
// новая версия: интерфейс установленной программы (видеоуроки и всё, чего нет в обновлении), поверх - из файла обновления
static bool app_child_assets() {
  HMODULE m = LoadLibraryExW(W(g_base_exe).c_str(), nullptr, LOAD_LIBRARY_AS_DATAFILE | 0x20 /* LOAD_LIBRARY_AS_IMAGE_RESOURCE */);
  if (!m || !load_pak(m)) return false;   // модуль не выгружается: его данные нужны всё время работы
  load_pak();                             // своё (в обновлении обычно пусто)
  fzp::Info i; std::string err; fzp::Entry e;
  if (!read_bin(g_app_fzp, g_app_patch) || !fzp::verify(g_app_patch, patch_pubkey(), i, err) || !patch_app_entry(g_app_patch, i, e)) return false;
  if (fzp::ver_cmp(i.min_shell, g_shell_ver) > 0) return false;
  std::map<std::string, fzp::Entry> idx; if (!fzp::pak_index(g_app_patch.data() + i.pak_off, i.pak_size, idx) || !idx.count("index.html")) return false;
  for (auto& x : idx) if (x.first != APP_EXE) g_assets[x.first] = {g_app_patch.data() + i.pak_off + x.second.off, (DWORD)x.second.size};
  g_app_ver = g_ui_ver = i.version;
  size_t k = g_app_fzp.find_last_of('\\'); g_app_dir = k == std::string::npos ? "" : g_app_fzp.substr(0, k);
  return true;
}
// первый запуск 3.0: учётные записи, результаты и настройки прежней версии 2.x копируются (у прежней всё остаётся как было)
static void migrate_old(const std::string& data) {
  std::string old = local_appdata() + "\\" FZ_OLD_DATA "\\WebView\\EBWebView\\Default";
  if (exists(data + "\\EBWebView") || !exists(old)) return;
  std::string dst = data + "\\EBWebView"; make_dir(dst); dst += "\\Default"; make_dir(dst);
  for (const char* sub : {"Local Storage", "IndexedDB"}) {
    std::string src = old + "\\" + sub; if (!exists(src)) continue;
    std::wstring from = W(src), to = W(dst); from.push_back(0); from.push_back(0); to.push_back(0); to.push_back(0);
    SHFILEOPSTRUCTW op = {}; op.wFunc = FO_COPY; op.pFrom = from.c_str(); op.pTo = to.c_str();
    op.fFlags = FOF_SILENT | FOF_NOCONFIRMATION | FOF_NOERRORUI | FOF_NOCONFIRMMKDIR;
    SHFileOperationW(&op);
  }
}

// установка файла обновления: проверка, прежнее — в previous.fzp, новое — current.fzp «на испытании»
static bool patch_install_file(const std::string& path, std::string& ver, std::string& err) {
  std::vector<unsigned char> f; fzp::Info i; bool app = false;
  if (!read_bin(path, f)) { err = path + ": не удалось прочитать файл"; return false; }
  if (!patch_usable(f, i, err, &app)) return false;
  if (fzp::ver_cmp(i.version, g_ui_ver) <= 0) { err = "уже работает версия " + g_ui_ver + " - обновление " + i.version + " не новее"; return false; }
  std::string dir;
  for (auto& d : app ? app_dirs() : patch_dirs()) if (dir_writable(d)) { dir = d; break; }
  if (dir.empty()) { err = "нет папки для обновления: нет прав на запись"; return false; }
  std::string cur = dir + "\\current.fzp", tmp = dir + "\\current.tmp";
  {  // та же версия уже ждёт перезапуска (повторная проверка папки класса): ничего не трогаем, иначе previous.fzp станет её копией и откат вернёт её же
    std::vector<unsigned char> c; fzp::Info ci; std::string e2;
    if (read_bin(cur, c) && fzp::verify(c, patch_pubkey(), ci, e2) && fzp::ver_cmp(ci.version, i.version) == 0) { ver = i.version; return true; }
  }
  if (!write_file(tmp, std::string(f.begin(), f.end()))) { err = "не удалось записать обновление"; DeleteFileW(W(tmp).c_str()); return false; }
  if (exists(cur)) move_over(cur, dir + "\\previous.fzp");
  if (!move_over(tmp, cur)) { err = "не удалось записать обновление"; return false; }
  fzp::Trial t; t.version = i.version; t.starts = 0; trial_write(dir, t);
  ver = i.version; return true;
}
static void find_fzp(const std::string& dir, std::vector<std::string>& out) {
  WIN32_FIND_DATAW fd; HANDLE h = FindFirstFileW(W(dir + "\\*.fzp").c_str(), &fd); if (h == INVALID_HANDLE_VALUE) return;
  do {
    if (fd.dwFileAttributes & FILE_ATTRIBUTE_DIRECTORY) continue;
    std::string n = U(fd.cFileName); if (n.size() < 4) continue;
    std::string low = n.substr(n.size() - 4); for (auto& ch : low) ch = (char)tolower((unsigned char)ch);
    if (low == ".fzp") out.push_back(dir + "\\" + n);
  } while (out.size() < 200 && FindNextFileW(h, &fd));
  FindClose(h);
}
// перезапуск - всегда через установленную программу: она сама выберет версию (новую, прежнюю после отката)
static void restart_app() {
  std::wstring exe;
  if (g_child) exe = W(g_base_exe);
  else { wchar_t b[MAX_PATH * 4]; DWORD n = GetModuleFileNameW(nullptr, b, (DWORD)(sizeof b / sizeof b[0])); if (!n) return; exe.assign(b, n); }
  std::wstring cmd = L"\"" + exe + L"\"";
  STARTUPINFOW si = {sizeof si}; PROCESS_INFORMATION pi = {};
  if (CreateProcessW(nullptr, &cmd[0], nullptr, nullptr, FALSE, 0, nullptr, nullptr, &si, &pi)) { CloseHandle(pi.hThread); CloseHandle(pi.hProcess); PostMessageW(g_wnd, WM_CLOSE, 0, 0); }
}

static const wchar_t* mime(const std::string& path) {
  std::string ext = path.substr(path.find_last_of('.') + 1);
  static const std::map<std::string, const wchar_t*> M = {
    {"html", L"text/html; charset=utf-8"}, {"js", L"text/javascript; charset=utf-8"}, {"css", L"text/css; charset=utf-8"},
    {"json", L"application/json; charset=utf-8"}, {"txt", L"text/plain; charset=utf-8"}, {"svg", L"image/svg+xml"},
    {"png", L"image/png"}, {"jpg", L"image/jpeg"}, {"jpeg", L"image/jpeg"}, {"webp", L"image/webp"}, {"gif", L"image/gif"},
    {"ico", L"image/x-icon"}, {"woff2", L"font/woff2"}, {"woff", L"font/woff"}, {"ttf", L"font/ttf"}, {"mp4", L"video/mp4"},
    {"mp3", L"audio/mpeg"}, {"pdf", L"application/pdf"}};
  auto it = M.find(ext); return it == M.end() ? L"application/octet-stream" : it->second;
}
static std::string url_path(const std::wstring& uri) {  // http://host/a/b%20c.png?x → a/b c.png
  size_t s = uri.find(L"://"); s = uri.find(L'/', s == std::wstring::npos ? 0 : s + 3);
  std::wstring p = s == std::wstring::npos ? L"" : uri.substr(s + 1);
  size_t q = p.find_first_of(L"?#"); if (q != std::wstring::npos) p = p.substr(0, q);
  std::string u = U(p), out;
  for (size_t i = 0; i < u.size(); i++) {
    if (u[i] == '%' && i + 2 < u.size() && isxdigit((unsigned char)u[i + 1]) && isxdigit((unsigned char)u[i + 2])) { out += (char)strtol(u.substr(i + 1, 2).c_str(), nullptr, 16); i += 2; }
    else out += u[i];
  }
  return out;
}

static void respond(ICoreWebView2WebResourceRequestedEventArgs* args, int status, const wchar_t* reason, const unsigned char* data, DWORD size, const std::wstring& headers) {
  Ptr<ICoreWebView2WebResourceResponse> resp;
  IStream* stream = data ? SHCreateMemStream(data, size) : nullptr;
  if (SUCCEEDED(g_env->CreateWebResourceResponse(stream, status, reason, headers.c_str(), resp.put()))) args->put_Response(resp.p);
  if (stream) stream->Release();
}
static void serve(ICoreWebView2WebResourceRequestedEventArgs* args) {
  Ptr<ICoreWebView2WebResourceRequest> req; if (FAILED(args->get_Request(req.put()))) return;
  CoStr uri; req->get_Uri(&uri.s); std::wstring u = uri.str();
  bool video = u.rfind(L"http://fzv.localhost/", 0) == 0;
  CoStr method; req->get_Method(&method.s);
  if (method.str() == L"OPTIONS") {  // предварительный запрос CORS (fetch с заголовком Range с другой страницы)
    respond(args, 204, L"No Content", nullptr, 0, L"Access-Control-Allow-Origin: *\r\nAccess-Control-Allow-Methods: GET, HEAD\r\nAccess-Control-Allow-Headers: Range\r\nAccess-Control-Expose-Headers: Content-Range, Content-Length, Accept-Ranges");
    return;
  }
  std::string path = url_path(u);
  if (path.empty()) path = "index.html";
  if (video && (path.rfind("video/", 0) != 0 || !(path.size() > 4 && (path.substr(path.size() - 4) == ".mp4" || path.substr(path.size() - 4) == ".jpg")))) path = "";
  auto it = path.find("..") == std::string::npos ? g_assets.find(path) : g_assets.end();
  if (it == g_assets.end()) { respond(args, 404, L"Not Found", nullptr, 0, L"Content-Type: text/plain\r\nAccess-Control-Allow-Origin: *"); return; }
  const Asset& a = it->second;
  std::wstring h = std::wstring(L"Content-Type: ") + mime(path) + L"\r\nAccept-Ranges: bytes\r\nAccess-Control-Allow-Origin: *\r\nAccess-Control-Expose-Headers: Content-Range, Content-Length, Accept-Ranges\r\nCache-Control: no-cache";
  // Range: bytes=a-b, bytes=a-, bytes=-n (перемотка видео); без Range — весь файл
  Ptr<ICoreWebView2HttpRequestHeaders> hdrs; CoStr range;
  if (SUCCEEDED(req->get_Headers(hdrs.put())) && hdrs) hdrs->GetHeader(L"Range", &range.s);
  std::string r = U(range.str());
  if (r.rfind("bytes=", 0) == 0 && a.size > 0) {
    std::string spec = r.substr(6); spec = spec.substr(0, spec.find(','));
    size_t dash = spec.find('-');
    if (dash != std::string::npos) {
      const unsigned long long CHUNK = 2ull * 1024 * 1024, len = a.size;
      std::string sa = spec.substr(0, dash), sb = spec.substr(dash + 1);
      unsigned long long s, e; bool ok = true;
      if (sa.empty()) { unsigned long long n = strtoull(sb.c_str(), nullptr, 10); s = n >= len ? 0 : len - n; e = len - 1; ok = !sb.empty(); }
      else { s = strtoull(sa.c_str(), nullptr, 10); e = sb.empty() ? s + CHUNK - 1 : strtoull(sb.c_str(), nullptr, 10); if (e > len - 1) e = len - 1; }
      if (ok && s <= e && s < len) {
        wchar_t cr[96]; swprintf(cr, 96, L"\r\nContent-Range: bytes %llu-%llu/%llu", s, e, len);
        respond(args, 206, L"Partial Content", a.data + s, (DWORD)(e - s + 1), h + cr);
        return;
      }
    }
  }
  respond(args, 200, L"OK", a.data, a.size, h);
}

// ---------- ответ интерфейсу ----------
static void reply(double id, bool ok, const Json& value) {
  if (!g_wv) return;
  Json m = Json::obj(); m.o["id"] = Json::num(id); m.o["ok"] = Json::boolean(ok); m.o[ok ? "value" : "error"] = value;
  g_wv->PostWebMessageAsJson(W(m.dump()).c_str());
}
static void fail(double id, const std::string& e) { reply(id, false, Json::str(e)); }
static Json opt_str(const std::string& s, bool has) { return has ? Json::str(s) : Json(); }
static bool valid_utf8(const std::string& s) {
  for (size_t i = 0; i < s.size();) {
    unsigned char c = s[i]; int n = c < 0x80 ? 0 : (c >> 5) == 6 ? 1 : (c >> 4) == 14 ? 2 : (c >> 3) == 30 ? 3 : -1;
    if (n < 0 || i + n >= s.size() + (n ? 0 : 1)) return false;
    for (int k = 1; k <= n; k++) if (((unsigned char)s[i + k] >> 6) != 2) return false;
    i += n + 1;
  }
  return true;
}

// ---------- окна Windows: «Сохранить как», выбор папки ----------
#ifdef FZ_TEST
// проверочная сборка: вместо окон выбора — папка из FZ_TEST_SAVE_DIR (автотесты не могут нажимать кнопки в окнах Windows)
static std::string test_save_dir() { wchar_t b[MAX_PATH]; DWORD n = GetEnvironmentVariableW(L"FZ_TEST_SAVE_DIR", b, MAX_PATH); return n && n < MAX_PATH ? U(std::wstring(b, n)) : ""; }
#endif
static bool pick_save(const std::string& name, const std::string& ext, const std::string& label, std::string& out) {
#ifdef FZ_TEST
  { std::string d = test_save_dir(); if (!d.empty()) { out = d + "\\" + name; if (out.size() < ext.size() + 1 || out.substr(out.size() - ext.size() - 1) != "." + ext) out += "." + ext; return true; } }
#endif
  Ptr<IFileSaveDialog> d;
  if (FAILED(CoCreateInstance(CLSID_FileSaveDialog, nullptr, CLSCTX_INPROC_SERVER, IID_IFileSaveDialog, (void**)d.put()))) return false;
  std::wstring lbl = W(label + " (*." + ext + ")"), pat = W("*." + ext), wext = W(ext);
  COMDLG_FILTERSPEC f[] = {{lbl.c_str(), pat.c_str()}};
  d->SetFileTypes(1, f); d->SetDefaultExtension(wext.c_str()); d->SetFileName(W(name).c_str());
  DWORD opt = 0; d->GetOptions(&opt); d->SetOptions(opt | FOS_OVERWRITEPROMPT | FOS_FORCEFILESYSTEM);
  if (d->Show(g_wnd) != S_OK) return false;
  Ptr<IShellItem> it; if (FAILED(d->GetResult(it.put()))) return false;
  CoStr p; if (FAILED(it->GetDisplayName(SIGDN_FILESYSPATH, &p.s))) return false;
  out = U(p.str()); return true;
}
static bool pick_open(const std::string& ext, const std::string& label, std::string& out) {
#ifdef FZ_TEST
  { wchar_t b[MAX_PATH * 2]; DWORD n = GetEnvironmentVariableW(L"FZ_TEST_OPEN_FILE", b, MAX_PATH * 2); if (n && n < MAX_PATH * 2) { out = U(std::wstring(b, n)); return true; } }
#endif
  Ptr<IFileOpenDialog> d;
  if (FAILED(CoCreateInstance(CLSID_FileOpenDialog, nullptr, CLSCTX_INPROC_SERVER, IID_IFileOpenDialog, (void**)d.put()))) return false;
  std::wstring lbl = W(label + " (*." + ext + ")"), pat = W("*." + ext);
  COMDLG_FILTERSPEC f[] = {{lbl.c_str(), pat.c_str()}};
  d->SetFileTypes(1, f);
  DWORD opt = 0; d->GetOptions(&opt); d->SetOptions(opt | FOS_FORCEFILESYSTEM | FOS_FILEMUSTEXIST);
  if (d->Show(g_wnd) != S_OK) return false;
  Ptr<IShellItem> it; if (FAILED(d->GetResult(it.put()))) return false;
  CoStr p; if (FAILED(it->GetDisplayName(SIGDN_FILESYSPATH, &p.s))) return false;
  out = U(p.str()); return true;
}
static bool pick_folder(std::string& out) {
#ifdef FZ_TEST
  { std::string d = test_save_dir(); if (!d.empty()) { out = d; return true; } }
#endif
  Ptr<IFileOpenDialog> d;
  if (FAILED(CoCreateInstance(CLSID_FileOpenDialog, nullptr, CLSCTX_INPROC_SERVER, IID_IFileOpenDialog, (void**)d.put()))) return false;
  DWORD opt = 0; d->GetOptions(&opt); d->SetOptions(opt | FOS_PICKFOLDERS | FOS_FORCEFILESYSTEM | FOS_PATHMUSTEXIST);
  if (d->Show(g_wnd) != S_OK) return false;
  Ptr<IShellItem> it; if (FAILED(d->GetResult(it.put()))) return false;
  CoStr p; if (FAILED(it->GetDisplayName(SIGDN_FILESYSPATH, &p.s))) return false;
  out = U(p.str()); return true;
}
static void toggle_full() {
  if (!g_full) {
    MONITORINFO mi = {sizeof mi};
    if (GetWindowPlacement(g_wnd, &g_place) && GetMonitorInfoW(MonitorFromWindow(g_wnd, MONITOR_DEFAULTTOPRIMARY), &mi)) {
      g_style = GetWindowLongW(g_wnd, GWL_STYLE);
      SetWindowLongW(g_wnd, GWL_STYLE, g_style & ~WS_OVERLAPPEDWINDOW);
      SetWindowPos(g_wnd, HWND_TOP, mi.rcMonitor.left, mi.rcMonitor.top, mi.rcMonitor.right - mi.rcMonitor.left, mi.rcMonitor.bottom - mi.rcMonitor.top, SWP_NOOWNERZORDER | SWP_FRAMECHANGED);
      g_full = true;
    }
  } else {
    SetWindowLongW(g_wnd, GWL_STYLE, g_style);
    SetWindowPlacement(g_wnd, &g_place);
    SetWindowPos(g_wnd, nullptr, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOZORDER | SWP_NOOWNERZORDER | SWP_FRAMECHANGED);
    g_full = false;
  }
}
static bool safe_lw3_name(const std::string& n) {
  return n.size() > 4 && n.size() < 200 && n.substr(n.size() - 4) == ".lw3" && n.find_first_of("/\\:") == std::string::npos && n[0] != '.';
}

// ---------- сеть училища (lan.cpp): узел запускается при первом lan_status из net.js ----------
static lan::Node g_lan;
static bool g_lan_on = false;
static Json lan_status_json() {
  lan::Status s = g_lan.status(); Json j = Json::obj();
  j.o["on"] = Json::boolean(s.on); j.o["id"] = Json::str(s.id); j.o["tcp"] = Json::num(s.tcp); j.o["peers"] = Json::num(s.peers); j.o["files"] = Json::num(s.files);
  return j;
}

// ---------- команды интерфейса (выполняются вне обработчиков WebView2: окна выбора файлов модальные) ----------
static void run(const Req& q) {
  const Json& a = q.args; const std::string& c = q.cmd;
  if (c == "license_status") {
    std::vector<std::string> folders; for (auto& f : a["folders"].a) if (f.t == Json::Str) folders.push_back(f.s);
    reply(q.id, true, lic::status(folders).json());
  } else if (c == "license_activate") {
    lic::Status s; std::string err;
    if (lic::activate(a["text"].text(), s, err)) reply(q.id, true, s.json()); else fail(q.id, err);
  } else if (c == "save_file") {
    std::string path;
    if (!pick_save(a["name"].text(), a["ext"].text("txt"), a["label"].text("Файл"), path)) { reply(q.id, true, Json()); return; }
    std::string body = a["contents"].text(); if (a["b64"].t == Json::Bool && a["b64"].b) body = b64_decode(body);   // двоичный файл (xlsx) приходит в base64
    if (!write_file(path, body)) { fail(q.id, path + ": не удалось записать файл"); return; }
    reply(q.id, true, Json::str(path));
  } else if (c == "save_pdf") {
    std::string path;
    if (!pick_save(a["name"].text(), "pdf", "PDF", path)) { reply(q.id, true, Json()); return; }
    ICoreWebView2_7* w7 = nullptr;
    if (FAILED(g_wv->QueryInterface(IID_ICoreWebView2_7, (void**)&w7)) || !w7) { fail(q.id, "Эта версия WebView2 не умеет сохранять PDF"); return; }
    double id = q.id;
    HRESULT hr = w7->PrintToPdf(W(path).c_str(), nullptr, make<PdfDone>([id, path](HRESULT r, BOOL ok) -> HRESULT {
      if (SUCCEEDED(r) && ok) reply(id, true, Json::str(path)); else fail(id, "PDF не создан");
      return S_OK;
    }));
    w7->Release();
    if (FAILED(hr)) fail(q.id, "PDF не создан");
  } else if (c == "pick_folder") {
    std::string p; bool ok = pick_folder(p); reply(q.id, true, opt_str(p, ok));
  } else if (c == "write_lw3") {
    std::string name = a["name"].text(), path = a["dir"].text() + "\\" + name;
    if (!safe_lw3_name(name)) { fail(q.id, "недопустимое имя файла"); return; }
    std::string body = a["contents"].text(); if (a["b64"].t == Json::Bool && a["b64"].b) body = b64_decode(body);   // двоичный файл (xlsx) приходит в base64
    if (!write_file(path, body)) { fail(q.id, path + ": не удалось записать файл"); return; }
    reply(q.id, true, Json::str(path));
  } else if (c == "read_lw3_dir") {
    std::string dir = a["dir"].text(); Json out = Json::arr();
    WIN32_FIND_DATAW fd; HANDLE h = FindFirstFileW(W(dir + "\\*.lw3").c_str(), &fd);
    if (h == INVALID_HANDLE_VALUE) {
      DWORD e = GetLastError();
      if (e != ERROR_FILE_NOT_FOUND) { fail(q.id, dir + ": папка недоступна"); return; }
    } else {
      do {
        if (fd.dwFileAttributes & FILE_ATTRIBUTE_DIRECTORY) continue;
        if (fd.nFileSizeHigh || fd.nFileSizeLow > 4000000) continue;
        std::string name = U(fd.cFileName), text;
        if (name.size() < 4) continue;
        std::string low = name.substr(name.size() - 4); for (auto& ch : low) ch = (char)tolower((unsigned char)ch);
        if (low != ".lw3") continue;  // *.lw3 в Windows находит и «.lw3x» по короткому имени
        if (!read_file(dir + "\\" + name, text, 4000000) || !valid_utf8(text)) continue;
        Json pair = Json::arr(); pair.a.push_back(Json::str(name)); pair.a.push_back(Json::str(text)); out.a.push_back(pair);
      } while (out.a.size() < 1000 && FindNextFileW(h, &fd));
      FindClose(h);
    }
    reply(q.id, true, out);
  } else if (c == "lan_status") {         // включить сеть (один раз) и сообщить, сколько соседей и файлов
    if (a["pk"].t == Json::Str) g_lan.set_pubkey(a["pk"].s);
    if (!g_lan_on) {
      std::string dir = local_appdata() + "\\" FZ_DATA; make_dir(dir); dir += "\\lan";
      if (!g_lan.start(dir)) { fail(q.id, "Сеть училища недоступна: " + g_lan.status().err); return; }
      g_lan_on = true;
      // сети, где широковещание закрыто: адреса соседей «10.0.0.5:47322» по одному в строке в lan-peers.txt рядом с программой
      std::string pl; if (read_file(base_dir() + "\\lan-peers.txt", pl, 65536)) {
        size_t p = 0; while (p < pl.size()) { size_t e = pl.find_first_of("\r\n", p); std::string h = pl.substr(p, e == std::string::npos ? std::string::npos : e - p);
          if (!h.empty() && h[0] != '#') g_lan.add_peer(h.find(':') == std::string::npos ? h + ":47322" : h);
          p = e == std::string::npos ? pl.size() : e + 1; }
      }
    }
    reply(q.id, true, lan_status_json());
  } else if (c == "lan_put") {            // свой файл в сеть; файлы преподавателя подписываются ключом кафедры (sign)
    if (!g_lan_on) { fail(q.id, "сеть училища не включена"); return; }
    std::string err, name = a["name"].text();
    if (!g_lan.put(name, a["contents"].text(), a["sign"].text(), err)) { fail(q.id, name + ": " + err); return; }
    reply(q.id, true, Json::str(name));
  } else if (c == "lan_files") {          // все файлы сети: [[имя, текст], ...]
    Json out = Json::arr();
    if (g_lan_on) for (auto& f : g_lan.files()) { Json p = Json::arr(); p.a.push_back(Json::str(f.first)); p.a.push_back(Json::str(f.second)); out.a.push_back(p); }
    reply(q.id, true, out);
  } else if (c == "app_config") {
    std::string t; bool ok = read_file(base_dir() + "\\adiabata.json", t, 1u << 20) && valid_utf8(t);
    reply(q.id, true, opt_str(t, ok));
  } else if (c == "set_zoom") {
    double s = a["scale"].number(1); s = s < 0.6 ? 0.6 : s > 2.0 ? 2.0 : s;
    g_ctl->put_ZoomFactor(s); reply(q.id, true, Json());
  } else if (c == "toggle_fullscreen") {
    toggle_full(); reply(q.id, true, Json());
  } else if (c == "open_release") {
    std::string url = a["url"].text();
    if (url.rfind("https://github.com/vitalya2078-cloud/vitalya2078-cloud.github.io/releases", 0) != 0) { fail(q.id, "ссылка не разрешена"); return; }
    ShellExecuteW(g_wnd, L"open", W(url).c_str(), nullptr, nullptr, SW_SHOWNORMAL); reply(q.id, true, Json());
  } else if (c == "ui_ready") {          // интерфейс открылся: обновление прошло испытание
    if (!g_patch_dir.empty()) { std::string st; if (read_file(g_patch_dir + "\\state.txt", st, 4096) && fzp::trial_parse(st).version == g_ui_ver) trial_write(g_patch_dir, fzp::Trial()); }
    if (g_child && !g_app_dir.empty()) { std::string st; if (read_file(g_app_dir + "\\state.txt", st, 4096) && fzp::trial_parse(st).version == g_app_ver) trial_write(g_app_dir, fzp::Trial()); }
    reply(q.id, true, Json());
  } else if (c == "patch_status") {
    Json j = Json::obj(); j.o["ui"] = Json::str(g_ui_ver); j.o["base"] = Json::str(FZ_VERSION); j.o["patched"] = Json::boolean(!g_patch.empty());
    j.o["rolled_back"] = opt_str(g_rolled_back, !g_rolled_back.empty());
    j.o["shell"] = Json::str(g_shell_ver); j.o["app"] = opt_str(g_app_ver, g_child);   // 3.0: установленная программа и обновление программы целиком
    j.o["app_rolled_back"] = opt_str(g_app_rolled, !g_app_rolled.empty());
    reply(q.id, true, j);
  } else if (c == "patch_scan") {        // папка класса и папка программы: самое новое годное обновление ставится само
    std::vector<std::string> files, dirs; for (auto& f : a["folders"].a) if (f.t == Json::Str && !f.s.empty()) dirs.push_back(f.s);
    dirs.push_back(base_dir()); for (auto& d : dirs) find_fzp(d, files);
    std::string best, bver; fzp::Info i; std::string err;
    for (auto& f : files) { std::vector<unsigned char> b; if (!read_bin(f, b) || !patch_usable(b, i, err)) continue; if (fzp::ver_cmp(i.version, g_ui_ver) > 0 && (bver.empty() || fzp::ver_cmp(i.version, bver) > 0)) { best = f; bver = i.version; } }
    if (best.empty()) { reply(q.id, true, Json()); return; }
    std::string ver; if (!patch_install_file(best, ver, err)) { fail(q.id, err); return; }
    reply(q.id, true, Json::str(ver));
  } else if (c == "patch_pick") {        // «Установить обновление из файла»
    std::string path; if (!pick_open("fzp", "Обновление Физпрактикума", path)) { reply(q.id, true, Json()); return; }
    std::string ver, err; if (!patch_install_file(path, ver, err)) { fail(q.id, err); return; }
    reply(q.id, true, Json::str(ver));
  } else if (c == "patch_rollback") {    // вернуть прежний интерфейс или прежнюю версию программы (после перезапуска)
    if (!g_patch_dir.empty()) patch_rollback_in(g_patch_dir);
    else if (g_child && !g_app_dir.empty()) patch_rollback_in(g_app_dir);
    else { fail(q.id, "обновлений не установлено"); return; }
    reply(q.id, true, Json());
  } else if (c == "app_restart") {
    reply(q.id, true, Json()); restart_app();
  } else if (c == "app_info") {
    Json j = Json::obj(); j.o["version"] = Json::str(g_ui_ver); j.o["base"] = Json::str(FZ_VERSION); j.o["host"] = Json::str("win32"); j.o["shell"] = Json::str(g_shell_ver); j.o["features"] = Json::arr(); j.o["features"].a.push_back(Json::str("b64")); j.o["features"].a.push_back(Json::str("app-update"));
    reply(q.id, true, j);
  } else {
    fail(q.id, "неизвестная команда: " + c);
  }
}

// мост: window.__TAURI__.core.invoke(cmd, args) → сообщение программе → ответ по id
static const wchar_t* BRIDGE = LR"JS((() => {
  if (window.__TAURI__ || !window.chrome || !window.chrome.webview) return;
  const wv = window.chrome.webview, wait = new Map(); let n = 0;
  wv.addEventListener('message', e => { const m = e.data; const p = m && wait.get(m.id); if (!p) return; wait.delete(m.id); m.ok ? p[0](m.value) : p[1](m.error); });
  const invoke = (cmd, args) => new Promise((ok, no) => { const id = ++n; wait.set(id, [ok, no]); wv.postMessage(JSON.stringify({ id, cmd, args: args || {} })); });
  Object.defineProperty(window, '__TAURI__', { value: Object.freeze({ core: Object.freeze({ invoke }) }), writable: false });
})();)JS";

static void error_box(const std::wstring& what, HRESULT hr) {
  wchar_t code[32]; swprintf(code, 32, L"0x%08X", (unsigned)hr);
  std::wstring msg = what + L"\n\nКод ошибки: " + code +
    L"\n\nЧто проверить:\n• рядом с программой есть папка WebView2Runtime (переустановите программу);\n"
    L"• в Windows 7 установлен Service Pack 1 и обновления;\n• программа запущена не из архива, а из распакованной папки.";
  MessageBoxW(g_wnd, msg.c_str(), L"Физпрактикум", MB_ICONERROR | MB_OK);
}

static void on_controller(ICoreWebView2Controller* ctl) {
  g_ctl = ctl; g_ctl->AddRef();
  g_ctl->get_CoreWebView2(&g_wv);
  RECT rc; GetClientRect(g_wnd, &rc); g_ctl->put_Bounds(rc);
  ICoreWebView2Controller2* c2 = nullptr;
  if (SUCCEEDED(g_ctl->QueryInterface(IID_ICoreWebView2Controller2, (void**)&c2)) && c2) { c2->put_DefaultBackgroundColor({255, 8, 13, 26}); c2->Release(); }
  Ptr<ICoreWebView2Settings> st;
  if (SUCCEEDED(g_wv->get_Settings(st.put())) && st) {
#ifdef FZ_TEST
    st->put_AreDevToolsEnabled(TRUE);
#else
    st->put_AreDevToolsEnabled(FALSE);
#endif
    st->put_IsZoomControlEnabled(FALSE);
    st->put_IsStatusBarEnabled(FALSE);
    st->put_AreHostObjectsAllowed(FALSE);
    st->put_IsWebMessageEnabled(TRUE);
  }
  EventRegistrationToken t;
  g_wv->AddScriptToExecuteOnDocumentCreated(BRIDGE, make<ScriptDone>([](HRESULT, LPCWSTR) -> HRESULT { return S_OK; }));
  g_wv->AddWebResourceRequestedFilter(L"http://tauri.localhost/*", COREWEBVIEW2_WEB_RESOURCE_CONTEXT_ALL);
  g_wv->AddWebResourceRequestedFilter(L"http://fzv.localhost/*", COREWEBVIEW2_WEB_RESOURCE_CONTEXT_ALL);
  g_wv->add_WebResourceRequested(make<ResReq>([](ICoreWebView2*, ICoreWebView2WebResourceRequestedEventArgs* a) -> HRESULT { serve(a); return S_OK; }), &t);
  // только свои страницы: переходы на другие адреса не открываются
  g_wv->add_NavigationStarting(make<NavStart>([](ICoreWebView2*, ICoreWebView2NavigationStartingEventArgs* a) -> HRESULT {
    CoStr u; a->get_Uri(&u.s); std::wstring s = u.str();
    if (s.rfind(L"http://tauri.localhost/", 0) != 0 && s.rfind(L"about:blank", 0) != 0) a->put_Cancel(TRUE);
    return S_OK;
  }), &t);
  g_wv->add_NewWindowRequested(make<NewWin>([](ICoreWebView2*, ICoreWebView2NewWindowRequestedEventArgs* a) -> HRESULT { a->put_Handled(TRUE); return S_OK; }), &t);
  g_wv->add_WebMessageReceived(make<MsgRecv>([](ICoreWebView2*, ICoreWebView2WebMessageReceivedEventArgs* a) -> HRESULT {
    CoStr src; a->get_Source(&src.s);
    if (src.str().rfind(L"http://tauri.localhost/", 0) != 0) return S_OK;
    CoStr msg; if (FAILED(a->TryGetWebMessageAsString(&msg.s))) return S_OK;
    Json j; if (!Json::parse(U(msg.str()), j) || j.t != Json::Obj) return S_OK;
    g_queue.push_back({j["id"].number(), j["cmd"].text(), j["args"]});
    PostMessageW(g_wnd, WM_FZ_CMD, 0, 0);
    return S_OK;
  }), &t);
  g_wv->add_ProcessFailed(make<ProcFail>([](ICoreWebView2* w, ICoreWebView2ProcessFailedEventArgs* a) -> HRESULT {
    COREWEBVIEW2_PROCESS_FAILED_KIND k; a->get_ProcessFailedKind(&k);
    if (k == COREWEBVIEW2_PROCESS_FAILED_KIND_RENDER_PROCESS_EXITED || k == COREWEBVIEW2_PROCESS_FAILED_KIND_RENDER_PROCESS_UNRESPONSIVE) w->Reload();
    else if (k == COREWEBVIEW2_PROCESS_FAILED_KIND_BROWSER_PROCESS_EXITED) { MessageBoxW(g_wnd, L"Встроенный движок программы неожиданно завершился. Перезапустите программу.", L"Физпрактикум", MB_ICONERROR); PostMessageW(g_wnd, WM_CLOSE, 0, 0); }
    return S_OK;
  }), &t);
  g_wv->Navigate(L"http://tauri.localhost/");
}

static LRESULT CALLBACK wnd_proc(HWND h, UINT m, WPARAM w, LPARAM l) {
  switch (m) {
    case WM_SIZE: if (g_ctl) { RECT rc; GetClientRect(h, &rc); g_ctl->put_Bounds(rc); } return 0;
    case WM_MOVE: case WM_MOVING: if (g_ctl) g_ctl->NotifyParentWindowPositionChanged(); break;
    case WM_SETFOCUS: if (g_ctl) g_ctl->MoveFocus(COREWEBVIEW2_MOVE_FOCUS_REASON_PROGRAMMATIC); return 0;
    case WM_GETMINMAXINFO: {
      HDC dc = GetDC(h); int dpi = dc ? GetDeviceCaps(dc, LOGPIXELSX) : 96; if (dc) ReleaseDC(h, dc);
      auto* mm = (MINMAXINFO*)l; mm->ptMinTrackSize.x = MulDiv(1100, dpi, 96); mm->ptMinTrackSize.y = MulDiv(680, dpi, 96);
      return 0;
    }
    case WM_FZ_CMD:
      while (!g_queue.empty()) { Req q = g_queue.front(); g_queue.pop_front(); if (g_wv) run(q); }
      return 0;
    case WM_DESTROY:
      if (g_ctl) { g_ctl->Close(); }
      PostQuitMessage(0); return 0;
  }
  return DefWindowProcW(h, m, w, l);
}

static void dpi_aware() {  // Windows 8.1+: по мониторам; Windows 7: системный
  if (HMODULE u = LoadLibraryW(L"user32.dll")) {
    typedef BOOL(WINAPI * Ctx)(HANDLE);
    if (auto f = (Ctx)GetProcAddress(u, "SetProcessDpiAwarenessContext")) { if (f((HANDLE)-4)) return; }
  }
  if (HMODULE s = LoadLibraryW(L"shcore.dll")) {
    typedef HRESULT(WINAPI * Aw)(int);
    if (auto f = (Aw)GetProcAddress(s, "SetProcessDpiAwareness")) { if (SUCCEEDED(f(2))) return; }
  }
  SetProcessDPIAware();
}

int WINAPI wWinMain(HINSTANCE inst, HINSTANCE, LPWSTR, int show) {
#ifndef FZ_TEST
  // настройки WebView2 из переменных окружения не принимаем: никакой отладки и чужого движка у курсантов
  for (const wchar_t* v : {L"WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS", L"WEBVIEW2_BROWSER_EXECUTABLE_FOLDER", L"WEBVIEW2_USER_DATA_FOLDER",
                           L"WEBVIEW2_RELEASE_CHANNEL_PREFERENCE", L"WEBVIEW2_PIPE_FOR_SCRIPT_DEBUGGER"})
    SetEnvironmentVariableW(v, nullptr);
#endif
  dpi_aware();
  if (FAILED(CoInitializeEx(nullptr, COINIT_APARTMENTTHREADED))) return 1;
  parse_args();
  if (!g_child && app_launch()) { CoUninitialize(); return 0; }   // есть обновление программы целиком: работает оно
  if (g_child) {
    if (!app_child_assets()) {   // обновление повреждено: возврат к прежней версии и запуск установленной программы
      if (!g_app_dir.empty()) patch_rollback_in(g_app_dir);
      else { size_t k = g_app_fzp.find_last_of('\\'); if (k != std::string::npos) patch_rollback_in(g_app_fzp.substr(0, k)); }
      MessageBoxW(nullptr, L"Обновление программы повреждено - возвращаю прежнюю версию.", L"Физпрактикум", MB_ICONWARNING);
      std::wstring cmd = L"\"" + W(g_base_exe) + L"\""; STARTUPINFOW si = {sizeof si}; PROCESS_INFORMATION pi = {};
      if (CreateProcessW(nullptr, &cmd[0], nullptr, nullptr, FALSE, 0, nullptr, nullptr, &si, &pi)) { CloseHandle(pi.hThread); CloseHandle(pi.hProcess); }
      CoUninitialize(); return 0;
    }
  } else if (!load_pak()) { MessageBoxW(nullptr, L"Файлы программы повреждены. Переустановите программу.", L"Физпрактикум", MB_ICONERROR); return 1; }
  patch_boot();   // установленное обновление интерфейса (если есть и подпись верна) — поверх встроенного

  WNDCLASSEXW wc = {sizeof wc};
  wc.lpfnWndProc = wnd_proc; wc.hInstance = inst; wc.lpszClassName = L"Fizpraktikum3";
  wc.hCursor = LoadCursorW(nullptr, IDC_ARROW); wc.hbrBackground = CreateSolidBrush(RGB(8, 13, 26));
  wc.hIcon = LoadIconW(inst, MAKEINTRESOURCEW(IDI_APP)); wc.hIconSm = wc.hIcon;
  RegisterClassExW(&wc);
  g_wnd = CreateWindowExW(0, L"Fizpraktikum3", L"Физпрактикум", WS_OVERLAPPEDWINDOW, CW_USEDEFAULT, CW_USEDEFAULT, 1440, 900, nullptr, nullptr, inst, nullptr);
  if (!g_wnd) return 1;
  ShowWindow(g_wnd, show == SW_SHOWMINIMIZED || show == SW_MINIMIZE ? show : SW_SHOWMAXIMIZED); UpdateWindow(g_wnd);

  std::string runtime = base_dir() + "\\WebView2Runtime", data = local_appdata() + "\\" FZ_DATA;
  make_dir(data); data += "\\WebView"; make_dir(data);
  migrate_old(data);
  if (GetFileAttributesW(W(runtime + "\\msedgewebview2.exe").c_str()) == INVALID_FILE_ATTRIBUTES) {
    MessageBoxW(g_wnd, L"Не найдена папка WebView2Runtime рядом с программой. Переустановите программу.", L"Физпрактикум", MB_ICONERROR);
    return 1;
  }
  ICoreWebView2EnvironmentOptions* opts = nullptr;
#ifdef FZ_TEST
  // проверочная сборка: порт отладки для автоматических тестов (FZ_CDP_PORT)
  wchar_t port[16];
  if (GetEnvironmentVariableW(L"FZ_CDP_PORT", port, 16)) {
    struct Opts : ICoreWebView2EnvironmentOptions {
      std::wstring args; LONG rc = 1; virtual ~Opts() {}
      HRESULT STDMETHODCALLTYPE QueryInterface(REFIID r, void** p) override { if (r == IID_IUnknown || r == IID_ICoreWebView2EnvironmentOptions) { *p = this; AddRef(); return S_OK; } *p = nullptr; return E_NOINTERFACE; }
      ULONG STDMETHODCALLTYPE AddRef() override { return InterlockedIncrement(&rc); }
      ULONG STDMETHODCALLTYPE Release() override { LONG r = InterlockedDecrement(&rc); if (!r) delete this; return r; }
      static HRESULT dup(const std::wstring& s, LPWSTR* out) { *out = (LPWSTR)CoTaskMemAlloc((s.size() + 1) * 2); if (!*out) return E_OUTOFMEMORY; memcpy(*out, s.c_str(), (s.size() + 1) * 2); return S_OK; }
      HRESULT STDMETHODCALLTYPE get_AdditionalBrowserArguments(LPWSTR* v) override { return dup(args, v); }
      HRESULT STDMETHODCALLTYPE put_AdditionalBrowserArguments(LPCWSTR v) override { args = v; return S_OK; }
      HRESULT STDMETHODCALLTYPE get_Language(LPWSTR* v) override { return dup(L"", v); }
      HRESULT STDMETHODCALLTYPE put_Language(LPCWSTR) override { return S_OK; }
      HRESULT STDMETHODCALLTYPE get_TargetCompatibleBrowserVersion(LPWSTR* v) override { return dup(L"109.0.1518.46", v); }
      HRESULT STDMETHODCALLTYPE put_TargetCompatibleBrowserVersion(LPCWSTR) override { return S_OK; }
      HRESULT STDMETHODCALLTYPE get_AllowSingleSignOnUsingOSPrimaryAccount(BOOL* v) override { *v = FALSE; return S_OK; }
      HRESULT STDMETHODCALLTYPE put_AllowSingleSignOnUsingOSPrimaryAccount(BOOL) override { return S_OK; }
    };
    auto* o = new Opts(); o->args = std::wstring(L"--remote-debugging-port=") + port; opts = o;
  }
#endif
  HRESULT hr = CreateCoreWebView2EnvironmentWithOptions(W(runtime).c_str(), W(data).c_str(), opts,
    make<EnvDone>([](HRESULT r, ICoreWebView2Environment* env) -> HRESULT {
      if (FAILED(r) || !env) { error_box(L"Не удалось запустить встроенный движок программы (WebView2).", r); PostMessageW(g_wnd, WM_CLOSE, 0, 0); return S_OK; }
      g_env = env; g_env->AddRef();
      return g_env->CreateCoreWebView2Controller(g_wnd, make<CtlDone>([](HRESULT r2, ICoreWebView2Controller* c) -> HRESULT {
        if (FAILED(r2) || !c) { error_box(L"Не удалось открыть окно программы (WebView2).", r2); PostMessageW(g_wnd, WM_CLOSE, 0, 0); return S_OK; }
        on_controller(c); return S_OK;
      }));
    }));
  if (opts) opts->Release();
  if (FAILED(hr)) { error_box(L"Не удалось запустить встроенный движок программы (WebView2).", hr); return 1; }

  MSG msg;
  while (GetMessageW(&msg, nullptr, 0, 0) > 0) { TranslateMessage(&msg); DispatchMessageW(&msg); }
  CoUninitialize();
  return 0;
}
