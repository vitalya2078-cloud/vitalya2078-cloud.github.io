// Сеть училища: см. lan.h. Три потока: маяк UDP (обнаружение соседей), сервер TCP (отдаёт список и файлы),
// сборщик (забирает у соседей новые и изменившиеся файлы). Общие данные - под одной блокировкой.
#ifdef _WIN32
#ifndef WIN32_LEAN_AND_MEAN
#define WIN32_LEAN_AND_MEAN
#endif
#include <winsock2.h>
#include <ws2tcpip.h>
#include <windows.h>
typedef SOCKET sock_t;
typedef int socklen_t;
#define BADSOCK INVALID_SOCKET
#define closesock closesocket
#else
#include <arpa/inet.h>
#include <dirent.h>
#include <fcntl.h>
#include <netinet/in.h>
#include <pthread.h>
#include <sys/select.h>
#include <sys/socket.h>
#include <sys/time.h>
#include <unistd.h>
typedef int sock_t;
#define BADSOCK (-1)
#define closesock close
#endif

#include "lan.h"
#include "json.h"
#include "platform.h"
#include <cstdint>
#include <cstring>
#include <ctime>
#include <map>

extern "C" {
#include "tweetnacl.h"
int crypto_sign_ed25519_tweet(unsigned char*, unsigned long long*, const unsigned char*, unsigned long long, const unsigned char*);
int crypto_sign_ed25519_tweet_open(unsigned char*, unsigned long long*, const unsigned char*, unsigned long long, const unsigned char*);
int crypto_sign_ed25519_tweet_keypair(unsigned char*, unsigned char*);
extern const unsigned char* fz_rand_seed;   // license.cpp: источник «случайных» байтов для ключа из seed
}

namespace lan {

static const int UDP_DEF = 47321, TCP_DEF = 47322;
static const size_t MAX_FILE = 4u << 20, MAX_FILES = 3000;

// ---------- мелочи ----------
static int64_t now_ms() {
#ifdef _WIN32
  return (int64_t)GetTickCount64();
#else
  struct timeval tv; gettimeofday(&tv, nullptr); return (int64_t)tv.tv_sec * 1000 + tv.tv_usec / 1000;
#endif
}
static void sleep_ms(int ms) {
#ifdef _WIN32
  Sleep(ms);
#else
  usleep(ms * 1000);
#endif
}
static uint64_t fnv(const std::string& s) { uint64_t h = 1469598103934665603ull; for (unsigned char c : s) { h ^= c; h *= 1099511628211ull; } return h; }
static std::string hex(const unsigned char* p, size_t n) { static const char* d = "0123456789abcdef"; std::string s; for (size_t i = 0; i < n; i++) { s += d[p[i] >> 4]; s += d[p[i] & 15]; } return s; }
static bool unhex(const std::string& h, std::vector<unsigned char>& out) {
  if (h.size() % 2) return false;
  out.clear();
  for (size_t i = 0; i < h.size(); i += 2) {
    int v = 0; for (int k = 0; k < 2; k++) { char c = h[i + k]; v <<= 4; if (c >= '0' && c <= '9') v |= c - '0'; else if (c >= 'a' && c <= 'f') v |= c - 'a' + 10; else if (c >= 'A' && c <= 'F') v |= c - 'A' + 10; else return false; }
    out.push_back((unsigned char)v);
  }
  return true;
}
static bool utf8_ok(const std::string& s) {
  size_t i = 0, n = s.size();
  while (i < n) {
    unsigned char c = (unsigned char)s[i]; int k = c < 0x80 ? 0 : (c >> 5) == 6 ? 1 : (c >> 4) == 14 ? 2 : (c >> 3) == 30 ? 3 : -1;
    if (k < 0 || i + k >= n + (k ? 0 : 1)) { if (k) return false; }
    if (k < 0) return false;
    for (int j = 1; j <= k; j++) if (i + j >= n || ((unsigned char)s[i + j] >> 6) != 2) return false;
    i += k + 1;
  }
  return true;
}

bool valid_name(const std::string& n) {
  if (n.size() < 9 || n.size() > 120 || n.compare(0, 4, "fzn-") != 0 || n.compare(n.size() - 4, 4, ".lw3") != 0) return false;
  for (char c : n) if (!((c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || (c >= '0' && c <= '9') || c == '-' || c == '_' || c == '.')) return false;
  return n.find("..") == std::string::npos;
}
bool teacher_file(const std::string& n) { return n.compare(0, 6, "fzn-j-") == 0 || n.compare(0, 6, "fzn-k-") == 0 || n.compare(0, 6, "fzn-p-") == 0; }
bool newer(const std::string& a, const std::string& b) { return a > b; }

// ---------- подпись Ed25519 ----------
static bool keypair(const std::string& seed_hex, unsigned char pk[32], unsigned char sk[64]) {
  std::vector<unsigned char> seed; if (!unhex(seed_hex, seed) || seed.size() != 32) return false;
  fz_rand_seed = seed.data(); crypto_sign_ed25519_tweet_keypair(pk, sk); fz_rand_seed = nullptr;
  return true;
}
std::string pubkey_from_seed(const std::string& seed_hex) { unsigned char pk[32], sk[64]; return keypair(seed_hex, pk, sk) ? hex(pk, 32) : ""; }
bool sign_json(const std::string& text, const std::string& seed_hex, std::string& out, std::string& err) {
  Json j; if (!Json::parse(text, j) || j.t != Json::Obj) { err = "файл не JSON"; return false; }
  unsigned char pk[32], sk[64]; if (!keypair(seed_hex, pk, sk)) { err = "неверный ключ подписи"; return false; }
  j.o.erase("ed"); j.o["pk"] = Json::str(hex(pk, 32));
  std::string msg = j.dump(); std::vector<unsigned char> sm(msg.size() + 64); unsigned long long smlen = 0;
  crypto_sign_ed25519_tweet(sm.data(), &smlen, (const unsigned char*)msg.data(), msg.size(), sk);
  j.o["ed"] = Json::str(hex(sm.data(), 64)); out = j.dump(); return true;
}
bool verify_json(const std::string& text, const std::string& pubkey_hex) {
  Json j; if (!Json::parse(text, j) || j.t != Json::Obj) return false;
  if (j["pk"].text() != pubkey_hex) return false;
  std::vector<unsigned char> sig, pk; if (!unhex(j["ed"].text(), sig) || sig.size() != 64 || !unhex(pubkey_hex, pk) || pk.size() != 32) return false;
  j.o.erase("ed"); std::string msg = j.dump();
  std::vector<unsigned char> sm(sig), m(msg.size() + 64); sm.insert(sm.end(), msg.begin(), msg.end()); unsigned long long mlen = 0;
  return crypto_sign_ed25519_tweet_open(m.data(), &mlen, sm.data(), sm.size(), pk.data()) == 0;
}

// ---------- блокировка и потоки ----------
struct Lock {
#ifdef _WIN32
  CRITICAL_SECTION cs; Lock() { InitializeCriticalSection(&cs); } ~Lock() { DeleteCriticalSection(&cs); } void on() { EnterCriticalSection(&cs); } void off() { LeaveCriticalSection(&cs); }
#else
  pthread_mutex_t mu; Lock() { pthread_mutex_init(&mu, nullptr); } ~Lock() { pthread_mutex_destroy(&mu); } void on() { pthread_mutex_lock(&mu); } void off() { pthread_mutex_unlock(&mu); }
#endif
};
struct Hold { Lock& l; explicit Hold(Lock& x) : l(x) { l.on(); } ~Hold() { l.off(); } };
typedef void (*ThreadFn)(Node::Impl*);
struct Thr {
#ifdef _WIN32
  HANDLE h = nullptr;
#else
  pthread_t h; bool on = false;
#endif
};
struct ThrArg { ThreadFn f; Node::Impl* m; };
#ifdef _WIN32
static DWORD WINAPI thr_main(LPVOID p) { ThrArg a = *(ThrArg*)p; delete (ThrArg*)p; a.f(a.m); return 0; }
static void thr_start(Thr& t, ThreadFn f, Node::Impl* m) { t.h = CreateThread(nullptr, 0, thr_main, new ThrArg{f, m}, 0, nullptr); }
static void thr_join(Thr& t) { if (t.h) { WaitForSingleObject(t.h, 10000); CloseHandle(t.h); t.h = nullptr; } }
#else
static void* thr_main(void* p) { ThrArg a = *(ThrArg*)p; delete (ThrArg*)p; a.f(a.m); return nullptr; }
static void thr_start(Thr& t, ThreadFn f, Node::Impl* m) { t.on = pthread_create(&t.h, nullptr, thr_main, new ThrArg{f, m}) == 0; }
static void thr_join(Thr& t) { if (t.on) { pthread_join(t.h, nullptr); t.on = false; } }
#endif

// ---------- состояние узла ----------
struct Entry { std::string text, at; uint64_t hash = 0; };
struct Peer { std::string id; uint32_t rev = 0, synced = 0xffffffffu; int64_t seen = 0, sync_at = 0; int fails = 0; bool manual = false; };
struct Node::Impl {
  Lock lk;
  std::map<std::string, Entry> files;
  std::map<std::string, Peer> peers;          // «адрес:порт» → сосед
  std::string dir, id, pk, err;
  uint32_t rev = 1;
  int udp_port = UDP_DEF, tcp_port = 0;
  sock_t us = BADSOCK, ts = BADSOCK;
  volatile bool run = false, on = false;
  Thr t_udp, t_tcp, t_sync;

  // принять файл (свой или от соседа). Возвращает false и причину, если файл не годится.
  bool accept(const std::string& name, const std::string& text, bool own, std::string& why) {
    if (!valid_name(name)) { why = "недопустимое имя файла"; return false; }
    if (text.size() > MAX_FILE || !utf8_ok(text)) { why = "файл слишком большой или не в UTF-8"; return false; }
    Json j; if (!Json::parse(text, j) || j.t != Json::Obj) { why = "файл не JSON"; return false; }
    std::string at = j["at"].text();
    std::string key; { Hold h(lk); key = pk; }
    if (teacher_file(name) && !key.empty() && !verify_json(text, key)) { why = "нет подписи преподавателя"; return false; }
    Hold h(lk);
    auto it = files.find(name); uint64_t hs = fnv(text);
    if (it != files.end()) {
      if (it->second.hash == hs) return true;
      if (!own && !newer(at, it->second.at)) return true;            // у нас новее или такой же - оставляем свой
    } else if (files.size() >= MAX_FILES) { why = "слишком много файлов в сети"; return false; }
    Entry& e = files[name]; e.text = text; e.at = at; e.hash = hs; rev++;
    if (!dir.empty()) write_file(dir + PATH_SEP + name, text);
    return true;
  }
  void load_dir();
};

// ---------- сокеты ----------
static void nonblock(sock_t s, bool on) {
#ifdef _WIN32
  u_long v = on ? 1 : 0; ioctlsocket(s, FIONBIO, &v);
#else
  int f = fcntl(s, F_GETFL, 0); fcntl(s, F_SETFL, on ? (f | O_NONBLOCK) : (f & ~O_NONBLOCK));
#endif
}
static void timeouts(sock_t s, int ms) {
#ifdef _WIN32
  DWORD t = (DWORD)ms;
#else
  struct timeval t; t.tv_sec = ms / 1000; t.tv_usec = (ms % 1000) * 1000;
#endif
  setsockopt(s, SOL_SOCKET, SO_RCVTIMEO, (const char*)&t, sizeof t); setsockopt(s, SOL_SOCKET, SO_SNDTIMEO, (const char*)&t, sizeof t);
}
static bool wait_rd(sock_t s, int ms) { fd_set f; FD_ZERO(&f); FD_SET(s, &f); struct timeval tv; tv.tv_sec = ms / 1000; tv.tv_usec = (ms % 1000) * 1000; return select((int)s + 1, &f, nullptr, nullptr, &tv) > 0; }
static bool send_all(sock_t s, const std::string& d) { size_t o = 0; while (o < d.size()) { int k = send(s, d.data() + o, (int)(d.size() - o), 0); if (k <= 0) return false; o += (size_t)k; } return true; }
static bool split_hp(const std::string& hp, std::string& host, int& port) { size_t c = hp.rfind(':'); if (c == std::string::npos) return false; host = hp.substr(0, c); port = atoi(hp.c_str() + c + 1); return port > 0 && port < 65536; }

// HTTP GET у соседа: тело ответа или false (нет связи, не 200, слишком большой)
static bool http_get(const std::string& hp, const std::string& path, std::string& body, size_t limit) {
  std::string host; int port; if (!split_hp(hp, host, port)) return false;
  sock_t s = socket(AF_INET, SOCK_STREAM, IPPROTO_TCP); if (s == BADSOCK) return false;
  struct sockaddr_in a; memset(&a, 0, sizeof a); a.sin_family = AF_INET; a.sin_port = htons((unsigned short)port);
  if (inet_pton(AF_INET, host.c_str(), &a.sin_addr) != 1) { closesock(s); return false; }
  nonblock(s, true); connect(s, (struct sockaddr*)&a, sizeof a);   // соединение - не дольше 2 с: выключенный сосед не держит сборщик
  fd_set w; FD_ZERO(&w); FD_SET(s, &w); struct timeval tv; tv.tv_sec = 2; tv.tv_usec = 0;
  if (select((int)s + 1, nullptr, &w, nullptr, &tv) <= 0) { closesock(s); return false; }
  int e = 0; socklen_t el = sizeof e; getsockopt(s, SOL_SOCKET, SO_ERROR, (char*)&e, &el); if (e) { closesock(s); return false; }
  nonblock(s, false); timeouts(s, 4000);
  if (!send_all(s, "GET " + path + " HTTP/1.0\r\nHost: fzlan\r\n\r\n")) { closesock(s); return false; }
  std::string r; char buf[16384]; int k;
  while ((k = recv(s, buf, sizeof buf, 0)) > 0) { r.append(buf, (size_t)k); if (r.size() > limit + 4096) { closesock(s); return false; } }
  closesock(s);
  size_t he = r.find("\r\n\r\n"); if (he == std::string::npos || r.compare(0, 12, "HTTP/1.0 200") != 0) return false;
  body = r.substr(he + 4); return true;
}

// ---------- потоки ----------
static std::string beacon(Node::Impl* m) { Hold h(m->lk); return "FZLAN1 " + m->id + " " + std::to_string(m->tcp_port) + " " + std::to_string(m->rev) + "\n"; }
static void udp_loop(Node::Impl* m) {
  int64_t last = 0;
  while (m->run) {
    if (now_ms() - last > 3000) {   // маяк в подсеть раз в 3 с
      last = now_ms(); std::string b = beacon(m);
      struct sockaddr_in a; memset(&a, 0, sizeof a); a.sin_family = AF_INET; a.sin_port = htons((unsigned short)m->udp_port); a.sin_addr.s_addr = htonl(INADDR_BROADCAST);
      sendto(m->us, b.data(), (int)b.size(), 0, (struct sockaddr*)&a, sizeof a);
    }
    if (!wait_rd(m->us, 300)) continue;
    char buf[256]; struct sockaddr_in from; socklen_t fl = sizeof from;
    int k = recvfrom(m->us, buf, sizeof buf - 1, 0, (struct sockaddr*)&from, &fl); if (k <= 0) continue; buf[k] = 0;
    char id[40] = {0}; int port = 0; unsigned rev = 0;
    if (sscanf(buf, "FZLAN1 %39s %d %u", id, &port, &rev) != 3 || port <= 0 || port > 65535) continue;
    char ip[INET_ADDRSTRLEN] = {0}; inet_ntop(AF_INET, &from.sin_addr, ip, sizeof ip);
    bool fresh = false;
    { Hold h(m->lk); if (m->id == id) continue;
      std::string key = std::string(ip) + ":" + std::to_string(port); Peer& p = m->peers[key]; fresh = p.seen == 0; p.id = id; p.rev = rev; p.seen = now_ms(); }
    if (fresh) { std::string b = beacon(m); sendto(m->us, b.data(), (int)b.size(), 0, (struct sockaddr*)&from, fl); }   // новый сосед узнаёт о нас сразу
  }
}
static void serve_one(Node::Impl* m, sock_t c) {
  timeouts(c, 3000); std::string req; char buf[1024]; int k;
  while (req.find("\r\n\r\n") == std::string::npos && req.size() < 4096 && (k = recv(c, buf, sizeof buf, 0)) > 0) req.append(buf, (size_t)k);
  std::string body, st = "200 OK";
  if (req.compare(0, 17, "GET /fzlan/index ") == 0) {
    Hold h(m->lk); body = "FZLAN1 " + m->id + " " + std::to_string(m->rev) + "\n";
    char hs[20]; for (auto& kv : m->files) { snprintf(hs, sizeof hs, "%016llx", (unsigned long long)kv.second.hash); body += kv.first + "\t" + kv.second.at + "\t" + hs + "\n"; }
  } else if (req.compare(0, 13, "GET /fzlan/f/") == 0) {
    size_t e = req.find(' ', 13); std::string name = req.substr(13, e == std::string::npos ? std::string::npos : e - 13);
    Hold h(m->lk); auto it = valid_name(name) ? m->files.find(name) : m->files.end();
    if (it == m->files.end()) st = "404 Not Found"; else body = it->second.text;
  } else st = "400 Bad Request";
  send_all(c, "HTTP/1.0 " + st + "\r\nContent-Type: text/plain; charset=utf-8\r\nContent-Length: " + std::to_string(body.size()) + "\r\nConnection: close\r\n\r\n" + body);
  closesock(c);
}
static void tcp_loop(Node::Impl* m) {
  while (m->run) {
    if (!wait_rd(m->ts, 300)) continue;
    struct sockaddr_in a; socklen_t al = sizeof a; sock_t c = accept(m->ts, (struct sockaddr*)&a, &al);
    if (c != BADSOCK) serve_one(m, c);
  }
}
static void sync_peer(Node::Impl* m, const std::string& hp, uint32_t rev) {
  std::string idx;
  if (!http_get(hp, "/fzlan/index", idx, 1u << 20)) { Hold h(m->lk); auto it = m->peers.find(hp); if (it != m->peers.end()) { it->second.fails++; it->second.sync_at = now_ms(); } return; }
  size_t p = idx.find('\n'); if (p == std::string::npos || idx.compare(0, 7, "FZLAN1 ") != 0) return;
  { // в ответе - свежая ревизия соседа; для соседа, заданного вручную, это единственный способ её узнать
    unsigned r = 0; char id[40] = {0}; if (sscanf(idx.c_str(), "FZLAN1 %39s %u", id, &r) == 2) rev = r;
    Hold h(m->lk); if (m->id == id) { m->peers.erase(hp); return; }
  }
  std::vector<std::string> want;
  while (p < idx.size()) {
    size_t e = idx.find('\n', p + 1); std::string line = idx.substr(p + 1, (e == std::string::npos ? idx.size() : e) - p - 1); p = e == std::string::npos ? idx.size() : e;
    size_t t1 = line.find('\t'), t2 = line.find('\t', t1 + 1); if (t1 == std::string::npos || t2 == std::string::npos) continue;
    std::string name = line.substr(0, t1), at = line.substr(t1 + 1, t2 - t1 - 1), hs = line.substr(t2 + 1);
    if (!valid_name(name)) continue;
    Hold h(m->lk); auto it = m->files.find(name); char mine[20] = {0};
    if (it != m->files.end()) { snprintf(mine, sizeof mine, "%016llx", (unsigned long long)it->second.hash); if (hs == mine || !newer(at, it->second.at)) continue; }
    want.push_back(name);
  }
  for (auto& name : want) { std::string t, why; if (http_get(hp, "/fzlan/f/" + name, t, MAX_FILE)) m->accept(name, t, false, why); }
  Hold h(m->lk); auto it = m->peers.find(hp); if (it != m->peers.end()) { it->second.synced = rev; it->second.fails = 0; it->second.sync_at = now_ms(); }
}
static void sync_loop(Node::Impl* m) {
  while (m->run) {
    std::vector<std::pair<std::string, uint32_t>> todo;
    { Hold h(m->lk); int64_t t = now_ms();
      for (auto it = m->peers.begin(); it != m->peers.end();) {
        Peer& p = it->second;
        if (!p.manual && t - p.seen > 90000) { it = m->peers.erase(it); continue; }   // сосед пропал полторы минуты назад
        int64_t gap = p.fails ? 15000 : 30000;
        if (p.rev != p.synced || t - p.sync_at > gap) todo.push_back({it->first, p.rev});
        ++it;
      } }
    for (auto& x : todo) { if (!m->run) break; sync_peer(m, x.first, x.second); }
    for (int i = 0; i < 10 && m->run; i++) sleep_ms(100);
  }
}

void Node::Impl::load_dir() {
  if (dir.empty()) return;
#ifdef _WIN32
  WIN32_FIND_DATAW fd; HANDLE h = FindFirstFileW(W(dir + "\\fzn-*.lw3").c_str(), &fd);
  if (h == INVALID_HANDLE_VALUE) return;
  do { std::string n = U(fd.cFileName), t, why; if (valid_name(n) && read_file(dir + "\\" + n, t, MAX_FILE)) accept(n, t, true, why); } while (FindNextFileW(h, &fd));
  FindClose(h);
#else
  DIR* d = opendir(dir.c_str()); if (!d) return;
  while (struct dirent* e = readdir(d)) { std::string n = e->d_name, t, why; if (valid_name(n) && read_file(dir + "/" + n, t, MAX_FILE)) accept(n, t, true, why); }
  closedir(d);
#endif
}

// ---------- узел ----------
Node::Node() : m(new Impl) {}
Node::~Node() { stop(); delete m; }
bool Node::start(const std::string& dir, int udp_port, int tcp_port) {
  if (m->on) return true;
#ifdef _WIN32
  WSADATA w; if (WSAStartup(MAKEWORD(2, 2), &w) != 0) { m->err = "сеть Windows недоступна"; return false; }
#endif
  m->dir = dir; if (!dir.empty()) make_dir(dir);
  { char b[24]; snprintf(b, sizeof b, "%08x%08x", (unsigned)now_ms() ^ (unsigned)(uintptr_t)this, (unsigned)time(nullptr) * 2654435761u); m->id = b; }
  m->udp_port = udp_port > 0 ? udp_port : UDP_DEF;
  // UDP: маяк и приём маяков соседей
  m->us = socket(AF_INET, SOCK_DGRAM, IPPROTO_UDP);
  if (m->us == BADSOCK) { m->err = "нет сокета UDP"; return false; }
  int one = 1; setsockopt(m->us, SOL_SOCKET, SO_REUSEADDR, (const char*)&one, sizeof one); setsockopt(m->us, SOL_SOCKET, SO_BROADCAST, (const char*)&one, sizeof one);
#ifdef SO_REUSEPORT
  setsockopt(m->us, SOL_SOCKET, SO_REUSEPORT, (const char*)&one, sizeof one);
#endif
  struct sockaddr_in a; memset(&a, 0, sizeof a); a.sin_family = AF_INET; a.sin_addr.s_addr = htonl(INADDR_ANY); a.sin_port = htons((unsigned short)m->udp_port);
  if (bind(m->us, (struct sockaddr*)&a, sizeof a) != 0) { closesock(m->us); m->us = BADSOCK; m->err = "порт UDP " + std::to_string(m->udp_port) + " занят"; return false; }
  // TCP: свой порт или следующий свободный (на одном компьютере могут работать две программы)
  int base = tcp_port > 0 ? tcp_port : TCP_DEF;
  for (int p = base; p < base + 20 && m->ts == BADSOCK; p++) {
    sock_t s = socket(AF_INET, SOCK_STREAM, IPPROTO_TCP); if (s == BADSOCK) break;
    a.sin_port = htons((unsigned short)p);
    if (bind(s, (struct sockaddr*)&a, sizeof a) == 0 && listen(s, 16) == 0) { m->ts = s; m->tcp_port = p; } else closesock(s);
  }
  if (m->ts == BADSOCK) { closesock(m->us); m->us = BADSOCK; m->err = "нет свободного порта TCP"; return false; }
  m->load_dir();
  m->run = true; m->on = true;
  thr_start(m->t_udp, udp_loop, m); thr_start(m->t_tcp, tcp_loop, m); thr_start(m->t_sync, sync_loop, m);
  return true;
}
void Node::stop() {
  if (!m->on) return;
  m->run = false; thr_join(m->t_udp); thr_join(m->t_tcp); thr_join(m->t_sync);
  if (m->us != BADSOCK) closesock(m->us);
  if (m->ts != BADSOCK) closesock(m->ts);
  m->us = m->ts = BADSOCK; m->on = false;
#ifdef _WIN32
  WSACleanup();
#endif
}
void Node::set_pubkey(const std::string& h) { std::vector<unsigned char> b; Hold x(m->lk); m->pk = (unhex(h, b) && b.size() == 32) ? h : ""; }
bool Node::put(const std::string& name, const std::string& text, const std::string& seed_hex, std::string& err) {
  std::string t = text;
  if (teacher_file(name) && !seed_hex.empty() && !sign_json(text, seed_hex, t, err)) return false;
  if (!m->accept(name, t, true, err)) return false;
  return true;
}
std::vector<std::pair<std::string, std::string>> Node::files() { Hold h(m->lk); std::vector<std::pair<std::string, std::string>> r; for (auto& kv : m->files) r.push_back({kv.first, kv.second.text}); return r; }
Status Node::status() { Hold h(m->lk); Status s; s.on = m->on; s.id = m->id; s.err = m->err; s.tcp = m->tcp_port; s.udp = m->udp_port; s.files = (int)m->files.size(); for (auto& kv : m->peers) if (kv.second.synced != 0xffffffffu) s.peers++; return s; }
void Node::add_peer(const std::string& hp) { std::string host; int port; if (!split_hp(hp, host, port)) return; Hold h(m->lk); Peer& p = m->peers[hp]; p.manual = true; p.seen = now_ms(); }

}  // namespace lan
