// Сеть училища (п. 34): обмен файлами «Физпрактикума» между компьютерами одной локальной сети без сервера.
// Обнаружение - широковещательный UDP (маяк «FZLAN1 id порт ревизия»), обмен - HTTP/1.0 по TCP.
// Каждый компьютер хранит и раздаёт все файлы сети (свои и собранные у соседей): журнал преподавателя
// доходит до курсантов, даже если компьютер преподавателя уже выключен. Из двух копий одного файла
// остаётся более новая (поле «at» в JSON файла).
// Файлы преподавателя (журнал fzn-j-, конспекты fzn-k-, план fzn-p-) подписаны Ed25519 ключом, выведенным
// из пароля кафедры; открытый ключ приходит из интерфейса (подставляет build.py). Неподписанные
// и подделанные - не принимаются, так курсант не может разослать поддельный журнал.
// Код переносимый: Winsock в Windows, сокеты BSD в Linux (там его проверяют автотесты).
#pragma once
#include <string>
#include <utility>
#include <vector>

namespace lan {

struct Status { bool on = false; std::string id, err; int tcp = 0, udp = 0, peers = 0, files = 0; };

class Node {
 public:
  Node();
  ~Node();
  // dir - папка для файлов сети (сохраняются между запусками); порты 0 - по умолчанию (47321 UDP, 47322 TCP и дальше, если занят)
  bool start(const std::string& dir, int udp_port = 0, int tcp_port = 0);
  void stop();
  // открытый ключ кафедры (64 hex-символа) для проверки файлов преподавателя; пустой - проверка выключена
  void set_pubkey(const std::string& hex);
  // свой файл: name - fzn-*.lw3, text - JSON; seed_hex - ключ кафедры для подписи (только у преподавателя)
  bool put(const std::string& name, const std::string& text, const std::string& seed_hex, std::string& err);
  std::vector<std::pair<std::string, std::string>> files();
  Status status();
  // сосед, заданный вручную (проверки и сети, где широковещание закрыто): «адрес:порт»
  void add_peer(const std::string& host_port);
  struct Impl;
 private:
  Impl* m;
};

// ---------- проверяемые без сети части ----------
bool valid_name(const std::string& n);                          // fzn-[A-Za-z0-9_.-]+.lw3, до 120 символов
bool teacher_file(const std::string& n);                        // fzn-j-, fzn-k-, fzn-p-
bool newer(const std::string& at_new, const std::string& at_old);  // ISO-время: строки сравниваются как есть
std::string pubkey_from_seed(const std::string& seed_hex);      // hex открытого ключа по 32-байтному seed
// подписать JSON-объект (поля pk и ed добавляются) и проверить подпись: подписывается JSON без ed в порядке ключей
bool sign_json(const std::string& text, const std::string& seed_hex, std::string& out, std::string& err);
bool verify_json(const std::string& text, const std::string& pubkey_hex);

}  // namespace lan
