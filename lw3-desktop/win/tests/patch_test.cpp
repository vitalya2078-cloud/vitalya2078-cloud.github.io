// Патч-обновления на C++: подпись, формат, подмена, версии, откат. Запуск: см. CI (шаг «Patch updates in C++»).
#include "../patch.h"
#include <cstdio>
#include <cstring>
#include <string>
extern "C" {
int crypto_sign_ed25519_tweet(unsigned char*, unsigned long long*, const unsigned char*, unsigned long long, const unsigned char*);
int crypto_sign_ed25519_tweet_keypair(unsigned char*, unsigned char*);
static unsigned char SEED = 7;
void randombytes(unsigned char* x, unsigned long long n) { for (unsigned long long i = 0; i < n; i++) x[i] = (unsigned char)(SEED + i * 13); }
}
static std::string hex(const unsigned char* d, size_t n) { static const char* H = "0123456789abcdef"; std::string s; for (size_t i = 0; i < n; i++) { s += H[d[i] >> 4]; s += H[d[i] & 15]; } return s; }
static std::vector<unsigned char> pak(const std::map<std::string, std::string>& files) {
  std::vector<unsigned char> head = {'F', 'Z', 'P', 'K'}, data; auto u32 = [](std::vector<unsigned char>& v, uint32_t x) { for (int i = 0; i < 4; i++) v.push_back((unsigned char)(x >> (8 * i))); };
  u32(head, (uint32_t)files.size());
  for (auto& f : files) { head.push_back((unsigned char)f.first.size()); head.push_back(0); head.insert(head.end(), f.first.begin(), f.first.end()); u32(head, (uint32_t)data.size()); u32(head, (uint32_t)f.second.size()); data.insert(data.end(), f.second.begin(), f.second.end()); }
  head.insert(head.end(), data.begin(), data.end()); return head;
}
static std::vector<unsigned char> sign(const std::vector<unsigned char>& m, const unsigned char sk[64]) {
  std::vector<unsigned char> sm(m.size() + 64); unsigned long long n = 0; crypto_sign_ed25519_tweet(sm.data(), &n, m.data(), m.size(), sk); sm.resize((size_t)n); return sm;
}
int main(int argc, char** argv) {
  int fails = 0; auto must = [&](bool c, const char* m) { if (!c) { printf("FAIL: %s\n", m); fails++; } };
  unsigned char pk[32], sk[64], pk2[32], sk2[64];
  crypto_sign_ed25519_tweet_keypair(pk, sk); SEED = 99; crypto_sign_ed25519_tweet_keypair(pk2, sk2);
  std::string PK = hex(pk, 32);
  auto p = pak({{"index.html", "<!doctype html>новый интерфейс"}, {"app.js", "console.log(1)"}});
  std::map<std::string, fzp::Entry> idx; must(fzp::pak_index(p.data(), p.size(), idx) && idx.size() == 2, "разбор pak");
  must(std::string((const char*)p.data() + idx["index.html"].off, idx["index.html"].size) == "<!doctype html>новый интерфейс", "файл внутри pak");
  auto f = sign(fzp::message("2.10.1", "2.10.0", p), sk);
  fzp::Info i; std::string err;
  must(fzp::verify(f, PK, i, err), ("подписанное обновление не принято: " + err).c_str());
  must(i.version == "2.10.1" && i.min_shell == "2.10.0", "версии из файла");
  must(fzp::pak_index(f.data() + i.pak_off, i.pak_size, idx) && idx.count("app.js"), "pak внутри обновления");
  // подделки
  auto g = f; g[g.size() - 3] ^= 1; must(!fzp::verify(g, PK, i, err), "изменённый файл принят");
  auto h = sign(fzp::message("2.10.1", "2.10.0", p), sk2); must(!fzp::verify(h, PK, i, err), "чужая подпись принята");
  auto k = f; k[64] = 'X'; must(!fzp::verify(k, PK, i, err), "чужой формат принят");
  must(!fzp::verify(std::vector<unsigned char>(f.begin(), f.begin() + 50), PK, i, err), "обрезанный файл принят");
  must(!fzp::verify(sign(fzp::message("2.10", "2.10.0", p), sk), PK, i, err), "неверная версия принята");
  must(!fzp::verify(sign(fzp::message("2.10.1", "2.10.0", pak({{"app.js", "x"}})), sk), PK, i, err), "обновление без index.html принято");
  // подпись лицензии («FZ1|код|срок») не годится как обновление
  std::string lic = "FZ1|FZ-XMX8-RQPD-QMDR-2H5C|"; auto L = sign(std::vector<unsigned char>(lic.begin(), lic.end()), sk); must(!fzp::verify(L, PK, i, err), "подпись лицензии принята как обновление");
  must(!fzp::verify(f, "abc", i, err), "без открытого ключа принято");
  // версии
  must(fzp::ver_cmp("2.10.0", "2.9.9") > 0 && fzp::ver_cmp("2.10.1", "2.10.1") == 0 && fzp::ver_cmp("2.9.0", "2.10.0") < 0 && fzp::ver_cmp("3.0.0", "2.99.99") > 0, "сравнение версий");
  must(fzp::ver_ok("2.10.0") && !fzp::ver_ok("2.10") && !fzp::ver_ok("2.x.0") && !fzp::ver_ok("2..0") && !fzp::ver_ok("2.10.0."), "проверка версии");
  // испытание и откат
  fzp::Trial t; t.version = "2.10.1"; t.starts = 1; auto t2 = fzp::trial_parse(fzp::trial_text(t));
  must(t2.version == "2.10.1" && t2.starts == 1, "состояние испытания");
  must(fzp::trial_parse("pending=../x\nstarts=5\n").version.empty() && fzp::trial_parse("").version.empty() && fzp::trial_text(fzp::Trial()).empty(), "пустое/плохое состояние");
  // файл от pack_patch.py (аргумент): подписанный проверочным ключом принимается, index.html на месте
  if (argc > 1) {
    FILE* fp = fopen(argv[1], "rb"); std::vector<unsigned char> m; int ch; if (fp) { while ((ch = fgetc(fp)) != EOF) m.push_back((unsigned char)ch); fclose(fp); }
    auto sf = sign(m, sk); must(fzp::verify(sf, PK, i, err), ("файл pack_patch.py не принят: " + err).c_str());
    std::map<std::string, fzp::Entry> ix; must(fzp::pak_index(sf.data() + i.pak_off, i.pak_size, ix) && ix.count("index.html") && !ix.count("video/t1.mp4"), "состав обновления pack_patch.py");
    printf("  %s: версия %s, программа от %s, файлов %zu\n", argv[1], i.version.c_str(), i.min_shell.c_str(), ix.size());
  }
  printf(fails ? "patch: ошибок %d\n" : "PASS: патч-обновления - подпись, подделки, версии, откат\n", fails);
  return fails ? 1 : 0;
}
