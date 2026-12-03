// Патч-обновления интерфейса «Физпрактикума» без переустановки программы.
// Файл обновления .fzp = подпись Ed25519 (64 байта) + сообщение:
//   «FZP1», u16 длина + версия интерфейса («2.10.1»), u16 длина + наименьшая версия программы («2.10.0»), затем app.pak (FZPK).
// Подписывает генератор ключей кафедры тем же секретным ключом, что и лицензии (в программе только открытый ключ).
// Начало «FZP1» не совпадает со строкой ключа лицензии «FZ1|…», поэтому подпись лицензии не подходит как обновление и наоборот.
// В обновлении могут быть не все файлы: чего в нём нет (например, видеоуроки), берётся из самой программы.
#pragma once
#include <cstdint>
#include <map>
#include <string>
#include <vector>

namespace fzp {
struct Entry { size_t off, size; };
// разбор app.pak: имя файла → место внутри буфера; false — повреждён
bool pak_index(const unsigned char* p, size_t total, std::map<std::string, Entry>& out);
// сравнение версий «2.10.1» и «2.9.0» по числам: <0, 0, >0
int ver_cmp(const std::string& a, const std::string& b);
bool ver_ok(const std::string& v);   // только «число.число.число»
struct Info { std::string version, min_shell; size_t pak_off = 0, pak_size = 0; };
// проверка файла обновления: подпись открытым ключом (64 hex), формат, pak внутри; err — понятная причина
bool verify(const std::vector<unsigned char>& file, const std::string& pubkey_hex, Info& out, std::string& err);
// сообщение для подписи (без подписи): то, что собирает pack-patch и подписывает генератор
std::vector<unsigned char> message(const std::string& version, const std::string& min_shell, const std::vector<unsigned char>& pak);

// Откат: после установки обновление «на испытании», пока интерфейс не сообщит, что открылся (ui_ready).
// Если программа дважды запустилась с ним и интерфейс так и не открылся — возвращается прежний интерфейс.
struct Trial { std::string version; int starts = 0; };
Trial trial_parse(const std::string& text);        // «pending=2.10.1\nstarts=1\n»
std::string trial_text(const Trial& t);
const int MAX_TRIAL_STARTS = 2;
}
