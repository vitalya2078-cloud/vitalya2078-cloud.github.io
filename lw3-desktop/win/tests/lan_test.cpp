// Проверка сети училища (lan.cpp) в Linux: два узла в одном процессе на разных портах обмениваются файлами,
// из двух копий остаётся новая, файлы преподавателя без подписи кафедры не принимаются.
// Сборка: clang++ -std=c++17 lan.cpp license.cpp tests/lan_test.cpp tweetnacl.o -lpthread
// Запуск: lan_test <seed hex> <открытый ключ hex>   (из python3 lan_key.py) → печатает PASS
#include "../lan.h"
#include <cstdio>
#include <cstdlib>
#include <string>
#include <unistd.h>

static int bad = 0;
#define CHECK(c, msg) do { if (!(c)) { printf("FAIL: %s\n", msg); bad++; } else printf("ok: %s\n", msg); } while (0)

static std::string get(lan::Node& n, const std::string& name) { for (auto& f : n.files()) if (f.first == name) return f.second; return ""; }
static bool wait_for(lan::Node& n, const std::string& name, const std::string& part, int ms = 15000) {
  for (int t = 0; t < ms; t += 100) { if (get(n, name).find(part) != std::string::npos) return true; usleep(100000); }
  return false;
}

int main(int argc, char** argv) {
  if (argc < 3) { printf("lan_test <seed> <pk>\n"); return 2; }
  std::string seed = argv[1], pk = argv[2], err, out;
  // ---- без сети ----
  CHECK(lan::pubkey_from_seed("9d61b19deffd5a60ba844af492ec2cc44449c5697b326919703bac031cae7f60") == "d75a980182b10ab7d54bfed3c964073a0ee172f3daa62325af021a68f707511a", "ключ RFC 8032 (тест 1)");
  CHECK(lan::pubkey_from_seed(seed) == pk, "открытый ключ совпадает с build.py (lan_key.py)");
  CHECK(lan::valid_name("fzn-u-0123abcd.lw3") && !lan::valid_name("../fzn-u.lw3") && !lan::valid_name("fzn-a/b.lw3") && !lan::valid_name("x.lw3"), "имена файлов");
  CHECK(lan::teacher_file("fzn-j-1a-x.lw3") && lan::teacher_file("fzn-p-x.lw3") && !lan::teacher_file("fzn-u-x.lw3"), "файлы преподавателя");
  CHECK(lan::sign_json("{\"kind\":\"fzn-journal\",\"at\":\"2026-12-01\",\"marks\":{\"a\":1}}", seed, out, err), "подпись журнала");
  CHECK(lan::verify_json(out, pk), "подпись проходит проверку");
  { std::string t = out; size_t p = t.find("\"a\":1"); t.replace(p, 5, "\"a\":5"); CHECK(!lan::verify_json(t, pk), "исправленная оценка - подпись не сходится"); }
  CHECK(!lan::verify_json(out, std::string(64, '0')), "чужой ключ - не сходится");
  { std::string o2; lan::sign_json(out, seed, o2, err); CHECK(o2 == out, "повторная подпись того же файла не меняет его"); }

  // ---- два узла ----
  const char* tmp = getenv("TMPDIR"); std::string base = std::string(tmp ? tmp : "/tmp") + "/fzlan" + std::to_string(getpid());
  system(("rm -rf " + base + " && mkdir -p " + base).c_str());
  lan::Node a, b;
  a.set_pubkey(pk); b.set_pubkey(pk);
  CHECK(a.start(base + "/a", 47391, 47392), "узел A запущен");
  CHECK(b.start(base + "/b", 47391, 47402), "узел B запущен (тот же порт UDP)");
  int pa = a.status().tcp, pb = b.status().tcp;
  CHECK(pa > 0 && pb > 0 && pa != pb, "у узлов разные порты TCP");
  a.add_peer("127.0.0.1:" + std::to_string(pb)); b.add_peer("127.0.0.1:" + std::to_string(pa));

  CHECK(a.put("fzn-u-aaaa.lw3", "{\"kind\":\"fzn-user\",\"id\":\"aaaa\",\"at\":\"2026-12-01T10:00:00Z\",\"fio\":\"Иванов\"}", "", err), "курсант A кладёт свой файл");
  CHECK(wait_for(b, "fzn-u-aaaa.lw3", "Иванов"), "B получил файл A");
  CHECK(b.put("fzn-u-aaaa.lw3", "{\"kind\":\"fzn-user\",\"id\":\"aaaa\",\"at\":\"2026-12-01T11:00:00Z\",\"fio\":\"Иванов И.\"}", "", err), "у B новее копия");
  CHECK(wait_for(a, "fzn-u-aaaa.lw3", "Иванов И."), "A взял более новую копию");
  CHECK(a.put("fzn-u-aaaa.lw3", "{\"kind\":\"fzn-user\",\"id\":\"aaaa\",\"at\":\"2026-11-30T00:00:00Z\",\"fio\":\"Старый\"}", "", err), "A кладёт старую копию (свой файл заменяется всегда)");
  usleep(3500000);
  CHECK(get(b, "fzn-u-aaaa.lw3").find("Старый") == std::string::npos, "B не меняет новую копию на старую");

  CHECK(!a.put("fzn-j-1a-t.lw3", "{\"kind\":\"fzn-journal\",\"at\":\"2026-12-02\"}", "", err), "журнал без подписи не принимается");
  CHECK(a.put("fzn-j-1a-t.lw3", "{\"kind\":\"fzn-journal\",\"at\":\"2026-12-02\",\"marks\":{\"k\":90}}", seed, err), "журнал с ключом кафедры подписан и принят");
  CHECK(wait_for(b, "fzn-j-1a-t.lw3", "\"k\":90"), "B получил подписанный журнал");
  CHECK(!a.put("fzn-k-x.lw3", "{\"kind\":\"fzn-note\",\"at\":\"2026-12-03\",\"pk\":\"" + pk + "\",\"ed\":\"" + std::string(128, 'a') + "\"}", "", err), "поддельная подпись не принимается");
  CHECK(!a.put("fzn-u-b.lw3", "не JSON", "", err), "не JSON - отказ");
  CHECK(!a.put("evil.lw3", "{}", "", err), "чужое имя - отказ");
  lan::Status s = a.status();
  CHECK(s.on && s.peers >= 1 && s.files == 2, "статус: сосед и два файла");

  // файлы сохраняются: новый узел в той же папке видит их
  b.stop();
  lan::Node c; c.set_pubkey(pk);
  CHECK(c.start(base + "/b", 47391, 47412), "узел C в папке B");
  CHECK(get(c, "fzn-j-1a-t.lw3").find("\"k\":90") != std::string::npos && get(c, "fzn-u-aaaa.lw3").find("Иванов И.") != std::string::npos, "файлы сети сохранились на диске");
  a.stop(); c.stop();
  system(("rm -rf " + base).c_str());
  if (bad) { printf("FAILED: %d\n", bad); return 1; }
  printf("PASS lan\n");
  return 0;
}
