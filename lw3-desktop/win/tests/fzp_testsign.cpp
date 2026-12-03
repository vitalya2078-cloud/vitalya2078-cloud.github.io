// Только для проверки на сервере сборки: подписывает .fzu проверочным ключом (не ключом кафедры) и печатает открытый ключ.
// Проверочная сборка программы (FZ_TEST) берёт открытый ключ обновлений из FZ_TEST_PATCH_PUBKEY.
#include "../../../license-generator/win/keygen-core.h"
#include <cstdio>
#include <string>
int main(int argc, char** argv) {
  if (argc < 3) { fprintf(stderr, "fzp_testsign in.fzu out.fzp\n"); return 2; }
  std::string in; { FILE* f = fopen(argv[1], "rb"); if (!f) return 1; int ch; while ((ch = fgetc(f)) != EOF) in += (char)ch; fclose(f); }
  unsigned char seed[32], pk[32]; for (int i = 0; i < 32; i++) seed[i] = (unsigned char)(200 - i * 3);
  std::string out, ver, err; if (!kg::sign_patch(seed, in, out, ver, err)) { fprintf(stderr, "%s\n", err.c_str()); return 1; }
  FILE* o = fopen(argv[2], "wb"); if (!o) return 1; fwrite(out.data(), 1, out.size(), o); fclose(o);
  kg::public_key(seed, pk); printf("%s\n", kg::hex(pk, 32).c_str()); return 0;
}
