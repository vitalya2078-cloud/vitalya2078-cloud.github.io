// Генератор ключей подписывает обновление (.fzu → .fzp), программа его принимает; чужой ключ - нет.
// Запуск: см. CI (шаг «Patch updates in C++»): аргумент - файл .fzu от pack_patch.py.
#include "../patch.h"
#include "../../../license-generator/win/keygen-core.h"
#include <cstdio>
#include <string>
int main(int argc, char** argv) {
  int fails = 0; auto must = [&](bool c, const std::string& m) { if (!c) { printf("FAIL: %s\n", m.c_str()); fails++; } };
  if (argc < 2) { printf("нужен файл .fzu\n"); return 2; }
  std::string fzu; { FILE* f = fopen(argv[1], "rb"); int ch; if (f) { while ((ch = fgetc(f)) != EOF) fzu += (char)ch; fclose(f); } }
  unsigned char seed[32], seed2[32], pk[32]; for (int i = 0; i < 32; i++) { seed[i] = (unsigned char)(i * 7 + 1); seed2[i] = (unsigned char)(i * 5 + 3); }
  kg::public_key(seed, pk); std::string PK = kg::hex(pk, 32);
  std::string fzp, ver, err; must(kg::sign_patch(seed, fzu, fzp, ver, err), "генератор не подписал: " + err);
  fzp::Info i; must(fzp::verify(std::vector<unsigned char>(fzp.begin(), fzp.end()), PK, i, err), "программа не приняла подписанное генератором: " + err);
  must(i.version == ver, "версия");
  std::string other; must(kg::sign_patch(seed2, fzu, other, ver, err), "подпись другим ключом");
  must(!fzp::verify(std::vector<unsigned char>(other.begin(), other.end()), PK, i, err), "обновление с чужим ключом принято");
  std::string junk = "FZ1|FZ-XMX8|"; must(!kg::sign_patch(seed, junk, other, ver, err), "генератор подписал не обновление");
  if (fails) printf("patch sign: ошибок %d\n", fails); else printf("PASS: генератор подписывает обновление %s, программа принимает, чужой ключ - нет\n", ver.c_str());
  return fails ? 1 : 0;
}
