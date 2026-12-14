"""Ключ подписи сети училища (lan.cpp): seed Ed25519 выводится из пароля кафедры, открытый ключ встраивается в интерфейс.
seed = PBKDF2-SHA256(пароль, 'fz-lan-ed25519', 150000) - так же считает teacher.js при входе в кабинет.
Открытый ключ - по RFC 8032 (чистый Python, без сторонних пакетов).
Запуск: python3 lan_key.py <пароль>  → seed и открытый ключ (для проверок)."""
import hashlib, sys

SALT, IT = b'fz-lan-ed25519', 150000
P = 2 ** 255 - 19
L = 2 ** 252 + 27742317777372353535851937790883648493
D = -121665 * pow(121666, P - 2, P) % P
GY = 4 * pow(5, P - 2, P) % P


def _x(y, sign):
    xx = (y * y - 1) * pow(D * y * y + 1, P - 2, P) % P
    x = pow(xx, (P + 3) // 8, P)
    if (x * x - xx) % P: x = x * pow(2, (P - 1) // 4, P) % P
    if x & 1 != sign: x = P - x
    return x


def _add(a, b):   # расширенные координаты (X, Y, Z, T)
    x1, y1, z1, t1 = a; x2, y2, z2, t2 = b
    A = (y1 - x1) * (y2 - x2) % P; B = (y1 + x1) * (y2 + x2) % P
    C = 2 * t1 * t2 * D % P; Dd = 2 * z1 * z2 % P
    E, F, G, H = B - A, Dd - C, Dd + C, B + A
    return (E * F % P, G * H % P, F * G % P, E * H % P)


def _mul(s, p):
    q = (0, 1, 1, 0)
    while s:
        if s & 1: q = _add(q, p)
        p = _add(p, p); s >>= 1
    return q


def seed(pw):
    return hashlib.pbkdf2_hmac('sha256', pw.encode('utf-8'), SALT, IT)


def pubkey(sd):
    h = hashlib.sha512(sd).digest()
    a = int.from_bytes(h[:32], 'little'); a &= (1 << 254) - 8; a |= 1 << 254
    gx = _x(GY, 0); B = (gx, GY, 1, gx * GY % P)
    X, Y, Z, _ = _mul(a, B); zi = pow(Z, P - 2, P); x, y = X * zi % P, Y * zi % P
    return (y | ((x & 1) << 255)).to_bytes(32, 'little').hex()


if __name__ == '__main__':
    s = seed(sys.argv[1] if len(sys.argv) > 1 else 'test-teacher')
    print(s.hex(), pubkey(s))
