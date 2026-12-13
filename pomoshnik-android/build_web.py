#!/usr/bin/env python3
"""«Помощник» для телефона: собрать веб-часть приложения в pomoshnik-android/web-dist/web.

Ядро Помощника, карта знаний, конспекты (для поиска), банк тестов, сборник задач, KaTeX и распознавание
текста с фото берутся из программы «Физпрактикум» (lw3-desktop): сначала её сборка build.py → lw3-desktop/dist.
Запуск: python3 lw3-desktop/build.py && python3 pomoshnik-android/build_web.py
"""
import os, shutil

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
LW = os.path.join(ROOT, 'lw3-desktop')
DIST = os.path.join(LW, 'dist')
OUT = os.path.join(HERE, 'web-dist', 'web')


def rd(p):
    with open(p, encoding='utf-8') as f:
        return f.read()


def main():
    for f in ('helper/kb.json', 'notes/notes.json', 'bank/bank.json', 'katex/katex.min.js', 'ocr/tesseract.min.js'):
        if not os.path.exists(os.path.join(DIST, f)):
            raise SystemExit('Нет lw3-desktop/dist/%s: сначала python3 lw3-desktop/build.py' % f)
    shutil.rmtree(OUT, ignore_errors=True)
    os.makedirs(os.path.join(OUT, 'js'))
    # ядро Помощника - те же файлы, что в программе (сборник задач нужен, чтобы задачи «Практических занятий» не решать за курсанта)
    src = os.path.join(LW, 'src')
    js = '\n;\n'.join(rd(os.path.join(src, f)) for f in ('tasks-bank.js', 'helper-core.js', 'helper-solve.js', 'helper-phys.js', 'helper-ocr.js'))
    with open(os.path.join(OUT, 'js', 'helper.js'), 'w', encoding='utf-8') as f:
        f.write(js)
    for f in ('index.html', 'chat.css', 'chat.js'):
        shutil.copy(os.path.join(HERE, 'web', f), os.path.join(OUT, f))
    for d in ('katex', 'ocr', 'fonts'):
        shutil.copytree(os.path.join(DIST, d), os.path.join(OUT, d))
    for d in ('helper', 'notes'):
        os.makedirs(os.path.join(OUT, d))
    shutil.copy(os.path.join(DIST, 'helper', 'kb.json'), os.path.join(OUT, 'helper', 'kb.json'))
    shutil.copy(os.path.join(DIST, 'notes', 'notes.json'), os.path.join(OUT, 'notes', 'notes.json'))
    os.makedirs(os.path.join(OUT, 'bank'))
    shutil.copy(os.path.join(DIST, 'bank', 'bank.json'), os.path.join(OUT, 'bank', 'bank.json'))
    os.makedirs(os.path.join(OUT, 'img'))
    hp = os.path.join(DIST, 'img', 'hp')
    for f in os.listdir(hp):
        if f.startswith('mascot') and f.endswith('.webp'):
            shutil.copy(os.path.join(hp, f), os.path.join(OUT, 'img', f))
    size = sum(os.path.getsize(os.path.join(a, f)) for a, _, fs in os.walk(OUT) for f in fs)
    print('Помощник: веб-часть собрана, %.1f МБ → %s' % (size / 1048576, OUT))


if __name__ == '__main__':
    main()
