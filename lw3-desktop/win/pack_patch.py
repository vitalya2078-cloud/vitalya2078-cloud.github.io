"""Файл обновления «Физпрактикума» (без переустановки программы).
Собирает app.pak из lw3-desktop/dist (без видеоуроков: они остаются из программы) и пишет сообщение для подписи
Fizpraktikum-<версия>.fzu. Подписывает его генератор ключей кафедры («Подписать обновление»), получается .fzp.
С --app <Fizpraktikum.exe> - обновление программы целиком (3.0): внутри ещё и сама программа (_app/Fizpraktikum.exe),
файл Fizpraktikum-<версия>-full.fzu; установленная программа 3.0 и новее запускает её вместо себя (main.cpp, app_launch).
Формат и проверка - patch.h / patch.cpp. Запуск: python pack_patch.py ../dist out [--min 3.0.0] [--version 3.0.1] [--with-video] [--app путь.exe]"""
import json, os, struct, sys

MIN_SHELL = '3.0.0'   # 3.0 - отдельная программа «Физпрактикум 3»: прежние 2.x такие обновления не ставят (у них свой дизайн)

def pak(src, skip_video=True, app=None):
    files = [('_app/Fizpraktikum.exe', app)] if app else []
    for root, _, names in os.walk(src):
        for n in sorted(names):
            p = os.path.join(root, n); rel = os.path.relpath(p, src).replace(os.sep, '/')
            if skip_video and rel.startswith('video/'): continue
            files.append((rel, p))
    files.sort()
    head, data, off = [b'FZPK', struct.pack('<I', len(files))], [], 0
    for name, p in files:
        b = open(p, 'rb').read(); nb = name.encode('utf-8')
        head.append(struct.pack('<H', len(nb)) + nb + struct.pack('<II', off, len(b))); data.append(b); off += len(b)
    return b''.join(head) + b''.join(data), len(files)

def message(version, min_shell, body):
    s = lambda t: struct.pack('<H', len(t.encode())) + t.encode()
    return b'FZP1' + s(version) + s(min_shell) + body

if __name__ == '__main__':
    args = [a for i, a in enumerate(sys.argv[1:], 1) if not a.startswith('--') and sys.argv[i - 1] not in ('--min', '--version', '--app')]
    src, out = args[0], args[1]
    mn = sys.argv[sys.argv.index('--min') + 1] if '--min' in sys.argv else MIN_SHELL
    here = os.path.dirname(os.path.abspath(__file__))
    ver = sys.argv[sys.argv.index('--version') + 1] if '--version' in sys.argv else json.load(open(os.path.join(here, '..', 'src-tauri', 'tauri.conf.json'), encoding='utf-8'))['version']
    app = sys.argv[sys.argv.index('--app') + 1] if '--app' in sys.argv else None
    body, n = pak(src, '--with-video' not in sys.argv, app)
    os.makedirs(out, exist_ok=True)
    path = os.path.join(out, f'Fizpraktikum-{ver}' + ('-full' if app else '') + '.fzu')
    open(path, 'wb').write(message(ver, mn, body))
    print(f'{path}: обновление {"программы целиком " if app else ""}{ver} (для программы {mn} и новее), {n} файлов, {len(body) / 1048576:.1f} МБ - подпишите генератором ключей')
