// Патч-обновления интерфейса: проверка подписи и формата, разбор app.pak, состояние «на испытании». Описание — patch.h.
#include "patch.h"
#include <cctype>
#include <cstdlib>
#include <cstring>

extern "C" int crypto_sign_ed25519_tweet_open(unsigned char*, unsigned long long*, const unsigned char*, unsigned long long, const unsigned char*);

namespace fzp {
static uint32_t u32(const unsigned char* p) { return (uint32_t)p[0] | (uint32_t)p[1] << 8 | (uint32_t)p[2] << 16 | (uint32_t)p[3] << 24; }
static unsigned u16(const unsigned char* p) { return (unsigned)p[0] | (unsigned)p[1] << 8; }

bool pak_index(const unsigned char* p, size_t total, std::map<std::string, Entry>& out) {
  if (!p || total < 8 || memcmp(p, "FZPK", 4)) return false;
  uint32_t n = u32(p + 4); size_t o = 8;
  if (n > 100000) return false;
  std::vector<std::pair<std::string, std::pair<uint32_t, uint32_t>>> idx;
  for (uint32_t i = 0; i < n; i++) {
    if (o + 2 > total) return false;
    unsigned len = u16(p + o); o += 2;
    if (o + len + 8 > total) return false;
    std::string name((const char*)p + o, len); o += len;
    idx.push_back({name, {u32(p + o), u32(p + o + 4)}}); o += 8;
  }
  std::map<std::string, Entry> m;
  for (auto& e : idx) {
    if ((uint64_t)o + e.second.first + e.second.second > total) return false;
    m[e.first] = {o + e.second.first, e.second.second};
  }
  out.swap(m); return true;
}

bool ver_ok(const std::string& v) {
  int parts = 0; size_t i = 0;
  while (i < v.size()) {
    size_t j = i; while (j < v.size() && v[j] >= '0' && v[j] <= '9') j++;
    if (j == i || j - i > 6) return false;
    parts++; i = j;
    if (i < v.size()) { if (v[i] != '.') return false; i++; if (i == v.size()) return false; }
  }
  return parts == 3;
}
int ver_cmp(const std::string& a, const std::string& b) {
  size_t i = 0, j = 0;
  while (i < a.size() || j < b.size()) {
    long x = 0, y = 0;
    while (i < a.size() && a[i] != '.') x = x * 10 + (a[i++] - '0');
    while (j < b.size() && b[j] != '.') y = y * 10 + (b[j++] - '0');
    if (x != y) return x < y ? -1 : 1;
    if (i < a.size()) i++;
    if (j < b.size()) j++;
  }
  return 0;
}

static bool unhex(const std::string& s, std::vector<unsigned char>& out) {
  out.clear();
  if (s.size() % 2) return false;
  for (size_t i = 0; i < s.size(); i += 2) {
    char b[3] = {s[i], s[i + 1], 0}; char* e = nullptr; long v = strtol(b, &e, 16);
    if (*e || !isxdigit((unsigned char)s[i]) || !isxdigit((unsigned char)s[i + 1])) return false;
    out.push_back((unsigned char)v);
  }
  return true;
}

std::vector<unsigned char> message(const std::string& version, const std::string& min_shell, const std::vector<unsigned char>& pak) {
  std::vector<unsigned char> m = {'F', 'Z', 'P', '1'};
  auto str = [&](const std::string& s) { m.push_back((unsigned char)(s.size() & 255)); m.push_back((unsigned char)(s.size() >> 8)); m.insert(m.end(), s.begin(), s.end()); };
  str(version); str(min_shell); m.insert(m.end(), pak.begin(), pak.end());
  return m;
}

bool verify(const std::vector<unsigned char>& file, const std::string& pubkey_hex, Info& out, std::string& err) {
  std::vector<unsigned char> pk;
  if (!unhex(pubkey_hex, pk) || pk.size() != 32) { err = "в программе нет ключа для проверки обновлений"; return false; }
  if (file.size() < 64 + 4 + 2 + 2 + 8 || memcmp(file.data() + 64, "FZP1", 4)) { err = "это не файл обновления «Физпрактикума»"; return false; }
  std::vector<unsigned char> m(file.size()); unsigned long long mlen = 0;
  if (crypto_sign_ed25519_tweet_open(m.data(), &mlen, file.data(), file.size(), pk.data()) != 0) { err = "подпись обновления неверна: файл изменён или выпущен не кафедрой"; return false; }
  size_t o = 4, n = (size_t)mlen;
  auto str = [&](std::string& s) { if (o + 2 > n) return false; unsigned l = u16(m.data() + o); o += 2; if (o + l > n) return false; s.assign((const char*)m.data() + o, l); o += l; return true; };
  Info i;
  if (!str(i.version) || !str(i.min_shell) || !ver_ok(i.version) || !ver_ok(i.min_shell)) { err = "файл обновления повреждён"; return false; }
  std::map<std::string, Entry> idx;
  if (!pak_index(m.data() + o, n - o, idx) || !idx.count("index.html")) { err = "файл обновления повреждён"; return false; }
  i.pak_off = 64 + o; i.pak_size = n - o;   // в исходном файле: подпись (64) + сообщение
  out = i; return true;
}

Trial trial_parse(const std::string& text) {
  Trial t; size_t i = 0;
  while (i < text.size()) {
    size_t e = text.find('\n', i); if (e == std::string::npos) e = text.size();
    std::string line = text.substr(i, e - i); if (!line.empty() && line.back() == '\r') line.pop_back();
    if (line.rfind("pending=", 0) == 0) t.version = line.substr(8);
    else if (line.rfind("starts=", 0) == 0) t.starts = atoi(line.c_str() + 7);
    i = e + 1;
  }
  if (!ver_ok(t.version)) t = Trial();
  return t;
}
std::string trial_text(const Trial& t) { return t.version.empty() ? "" : "pending=" + t.version + "\nstarts=" + std::to_string(t.starts) + "\n"; }
}
