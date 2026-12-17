#!/usr/bin/env python3
"""Сборка интерфейса программы «ЛР № 3» для Windows: dist/index.html + dist/fonts/.

Сама работа (модель установки, вопросы, расчёты и проверки, действия, отчёт) берётся без
изменений из fizika2/src/lw3-core.js — того же файла, что и на сайте. Общие помощники
($, esc, f1, lwNum, lwGauss, lwShuf, lwMsg, LW_LIST, значки) вырезаются из исходников сайта,
чтобы не держать копий. Оболочка программы — src/shell.html и src/*.js.

Запуск: python3 lw3-desktop/build.py
"""
import json, os, re, shutil
import sys

try:   # консоль Windows в CI (cp1252) не печатает кириллицу
    sys.stdout.reconfigure(encoding='utf-8')
except Exception:
    pass

D = os.path.dirname(os.path.abspath(__file__))
SITE = os.path.normpath(os.path.join(D, '..', 'fizika2', 'src'))
OLD = os.path.normpath(os.path.join(D, '..', 'fizika', 'src'))
DIST = os.path.join(D, 'dist')


def rd(path):
    with open(path, encoding='utf-8') as f:
        return f.read()


def take(src, name):
    """Однострочное объявление `const name = …` / `function name(…) {…}` из исходника сайта."""
    m = re.search(r'^(?:const %s = .*|function %s\(.*)$' % (re.escape(name), re.escape(name)), src, re.M)
    if not m:
        raise SystemExit('не найдено объявление %s' % name)
    return m.group(0)


app_js, lab_js, shell = rd(os.path.join(SITE, 'app.js')), rd(os.path.join(SITE, 'labwork.js')), rd(os.path.join(SITE, 'shell.html'))
lw_list = re.search(r'^const LW_LIST = \[.*?^\];', lab_js, re.M | re.S).group(0)
# ЛР 1 и ЛР 2 — модули сайта целиком (там же LW_LIST, lwNum, lwGauss, lwShuf, lwMsg, LAB_DEPT)
helpers = '\n'.join([take(app_js, n) for n in ('$', 'esc', 'f1')] + [lab_js, rd(os.path.join(SITE, 'labwork2.js'))])
icons = rd(os.path.join(SITE, 'icons.js'))
core = rd(os.path.join(SITE, 'lw3-core.js'))
# стили бланка отчёта — те же, что на сайте (правила .lwp / .lwr)
report_css = '\n'.join(l for l in shell.split('\n') if re.match(r'\.lw(p|r)\b', l))
# экраны ЛР 1 и ЛР 2 (подготовка, опыты, обработка) — стили сайта; цвета берутся из темы программы
LAB_CSS_RE = r'(\.lw-(pucks|row|ta|hint|screw|scroll|tbl|res|aim|arrows|ctl|ctl-row|who|stage|cond|intro)\b|\.lwi\b|\.lp-btn\b|\.seg\b|\.l2-cal\b|#lw-cv\b|#l2-cv\b)'
report_css += '\n' + '\n'.join(l for l in shell.split('\n') if re.match(LAB_CSS_RE, l))

meta = json.loads(rd(os.path.join(D, 'src-tauri', 'tauri.conf.json')))
version = meta['version']
# фон установки (необязательно): assets/lab-bg.(webp|jpg|png) → dist/img/; без файла сцена рисует фон сама
bg = next((f for f in ('lab-bg.webp', 'lab-bg.jpg', 'lab-bg.png') if os.path.exists(os.path.join(D, 'assets', f))), None)
bgl = next((f for f in ('lab-bg-light.webp', 'lab-bg-light.jpg', 'lab-bg-light.png') if os.path.exists(os.path.join(D, 'assets', f))), None)
def bg_cfg(f, meta):
    m = os.path.join(D, 'assets', meta)
    return dict(json.loads(rd(m)) if os.path.exists(m) else {}, src='img/' + f) if f else None
# пароль кабинета преподавателя: только хеш PBKDF2-SHA256 (пароль — секрет сборки FZ_TEACHER_PASS, в репозитории его нет).
# Для выпуска (FZ_REQUIRE_TEACHER_PASS=1) пароль обязателен; локальная и тестовая сборка без секрета берут пароль «test-teacher».
def teacher_pw():
    import hashlib, secrets
    pw = os.environ.get('FZ_TEACHER_PASS', '')
    if not pw:
        if os.environ.get('FZ_REQUIRE_TEACHER_PASS') == '1':
            raise SystemExit('нет пароля преподавателя: задайте секрет FZ_TEACHER_PASS в настройках репозитория')
        pw = 'test-teacher'
    salt = secrets.token_bytes(16); it = 150000
    # lanpk - открытый ключ подписи файлов преподавателя в сети училища (win/lan_key.py; seed считает teacher.js при входе)
    sys.path.insert(0, os.path.join(D, 'win')); import lan_key
    return {'salt': salt.hex(), 'it': it, 'hash': hashlib.pbkdf2_hmac('sha256', pw.encode('utf-8'), salt, it).hex(), 'lanpk': lan_key.pubkey(lan_key.seed(pw)),
            # sk - ключ подписи файлов результатов (result.js): из пароля кафедры, в открытом коде его нет
            'sk': hashlib.pbkdf2_hmac('sha256', pw.encode('utf-8'), b'fz-result-hmac-v2', it).hex()}


# редко нужные части - отдельными файлами dist/js/<имя>.js, подгружаются при первом входе в раздел (fzChunk в desktop.js)
LAZY = {'rbmk': ('rbmk.js', 'rbmk-task.js', 'rbmk3d.js', 'rbmk3d-ctl.js', 'wow-rbmk.js'),
        'work': ('tasks-bank.js', 'tasks.js', 'tasks-editor.js', 'tasks-autofill.js', 'teacher.js', 'notes-edit.js', 'wow-fleet.js', 'cls-now.js', 'umk-docx.js', 'umk.js', 'plan-edit.js', 'umk2.js', 'teacher2.js', 'course-ed.js'),
        'calc': ('calc.js',),
        'optics': ('optics.js',),
        'simguide': ('sims-guide.js',),
        'ship': ('ship.js',),
        'optics2': ('optics2.js',),
        'circuits': ('circuits.js',),
        'gas': ('gas.js',),
        'waves': ('waves.js',),
        'compass': ('compass.js',),
        'helper': ('helper-core.js', 'helper-solve.js', 'helper-phys.js', 'helper-ocr.js', 'helper-ui.js')}
LAZY_OF = {f: k for k, fs in LAZY.items() for f in fs}

# число вопросов банка по темам (без испорченных) - одно на входе, в приветствии и в «Тестах»
def bank_n():   # число вопросов тестов - как в программе: банк кафедры + вопросы к ЛР 9-14 + проверенные исправления, без скрытых
    B = os.path.join(D, 'bank'); q = json.load(open(os.path.join(B, 'bank.json'), encoding='utf-8'))['q']
    if os.path.exists(os.path.join(B, 'nuc-extra.json')):
        have = {x['id'] for x in q}; q += [x for x in json.load(open(os.path.join(B, 'nuc-extra.json'), encoding='utf-8')) if x['id'] not in have]
    fx = os.path.join(B, 'pc', 'pc-fix.json')
    fix = json.load(open(fx, encoding='utf-8')) if os.path.exists(fx) else {}
    ok = set(fix.get('q', {})) if fix.get('approved') else set()
    return sum(1 for x in q if (not x.get('broken') or x['id'] in ok) and str(x['id']).split('.')[0].isdigit())
BANK_N = bank_n()
# встроенные курсы (course/*.json, первый - училище) и встроенные работы-описания (course/labs.json) - строки 'const COURSES', 'const COURSE_LD' в списке ниже
js = '\n'.join(['const APP_VER = %s;' % json.dumps(version), 'const BANK_N = %d;' % BANK_N, 'const COURSES = %s;' % json.dumps([json.load(open(os.path.join(D, 'course', f), encoding='utf-8')) for f in sorted(os.listdir(os.path.join(D, 'course')), key=lambda f: (f != 'fiz-vvmu.json', __import__('re').sub(r'\d+', lambda m: m.group().zfill(3), f))) if f.endswith('.json') and f != 'labs.json'], ensure_ascii=False), 'const COURSE_LD = %s;' % json.dumps(json.load(open(os.path.join(D, 'course', 'labs.json'), encoding='utf-8')), ensure_ascii=False), 'const TEACHER_PW = %s;' % json.dumps(teacher_pw()), 'const EULA_TXT = %s;' % json.dumps(open(os.path.join(D, 'src-tauri', 'license.txt'), encoding='utf-8-sig').read(), ensure_ascii=False), 'const LAB_BG = %s;' % json.dumps(bg_cfg(bg, 'lab-bg.json'), ensure_ascii=False),
                'const LAB_BG_LIGHT = %s;' % json.dumps(bg_cfg(bgl, 'lab-bg-light.json'), ensure_ascii=False),
                'const LAB_BG2 = %s;' % json.dumps(bg_cfg('lab-bg2.webp', 'lab-bg2.json'), ensure_ascii=False),
                'const RB3D_TEX = %s;' % json.dumps(sorted(f[:-5] for f in os.listdir(os.path.join(D, 'assets', 'rbmk3d')) if f.endswith('.webp')) if os.path.isdir(os.path.join(D, 'assets', 'rbmk3d')) else []),
                'const LAB_BG2_LIGHT = %s;' % json.dumps(bg_cfg('lab-bg2-light.webp', 'lab-bg2-light.json'), ensure_ascii=False), helpers, icons, rd(os.path.join(D, 'src', 'icons-x.js')), core] +
               [(rd(os.path.join(D, 'src', f)) if f not in LAZY_OF else '') for f in ('sha256.js', 'result.js', 'hints.js', 'summary-core.js', 'desktop.js', 'layout2.js', 'hod.js', 'extras.js', 'summary.js', 'labs-core.js', 'labs-e.js', 'le4.js', 'le5.js', 'le6.js', 'le7.js', 'le8.js', 'le-nuc.js', 'le9.js', 'le10.js', 'le11.js', 'le12.js', 'le13.js', 'le14.js', 'app-core.js', 'qpool.js', 'labs.js', 'rbmk-core.js', 'rbmk.js', 'rbmk-task.js', 'rbmk3d.js', 'rbmk3d-ctl.js', 'notes.js', 'notes-md.js', 'tasks-math.js', 'course.js', 'tasks-bank.js', 'tasks.js', 'calc.js', 'tasks-editor.js', 'tasks-autofill.js', 'widgets.js', 'net.js', 'about-win.js', 'safety.js', 'teacher.js', 'notes-edit.js', 'umk-docx.js', 'umk.js', 'plan-edit.js', 'umk2.js', 'entry-bank.js', 'entry.js', 'student2.js', 'qfix.js', 'asg.js', 'sim-ch.js', 'teacher2.js', 'guard.js', 'study.js', 'plan.js', 'license-ui.js', 'wow-core.js', 'wow-lab.js', 'helper-boot.js', 'helper-core.js', 'helper-solve.js', 'helper-phys.js', 'helper-ocr.js', 'helper-ui.js', 'sim-kit.js', 'optics.js', 'sims-guide.js', 'ship.js', 'optics2.js', 'circuits.js', 'gas.js', 'waves.js', 'compass.js', 'core.js')] + ['render();'])
# одно имя функции в двух файлах - работает последнее объявление, первое молча пропадает: предупреждаем при сборке
_fn = {}
for _m in re.finditer(r'^(?:async )?function ([A-Za-z_$][\w$]*)\s*\(', js, re.M):
    _fn[_m.group(1)] = _fn.get(_m.group(1), 0) + 1
_dup = sorted(k for k, v in _fn.items() if v > 1)
if _dup:
    print('ВНИМАНИЕ: функции объявлены дважды (работает последнее объявление):', ', '.join(_dup))
html = rd(os.path.join(D, 'src', 'shell.html')).replace('/*{{REPORT_CSS}}*/', report_css + '\n' + rd(os.path.join(D, 'src', 'app.css')) + '\n' + rd(os.path.join(D, 'src', 'core.css'))).replace('{{JS}}', js.replace('</script', '<\\/script'))
assert not re.search(r'\{\{[A-Z_]+\}\}', html), 'остались незаполненные метки'
# тексты Windows-версии: обращение на «Вы», дефис вместо длинного тире (исходники общие с сайтом и телефоном не меняются)
sys.path.insert(0, D)
import textfix
html = textfix.fix(html)
# Windows 7: движок WebView2 109. Перед каждым свойством с color-mix() ставим запасное значение без смешивания:
# если движок color-mix не знает, он возьмёт запасное, а не оставит элемент без фона/рамки.
_CM = re.compile(r'color-mix\(in srgb,\s*((?:[^,()]|\([^()]*\))+?)\s+(\d+)%,\s*((?:[^,()]|\([^()]*\))+?)\s*\)')
def _cm_fallback(m):
    prop, val = m.group(1), m.group(2)
    fb = _CM.sub(lambda c: c.group(1) if int(c.group(2)) >= 50 else c.group(3), val)
    return f'{prop}:{fb}; {prop}:{val}'
html = re.sub(r'(?<![\w-])([a-z-]+)\s*:\s*([^;{}<>]*color-mix\([^;{}<>]*)', _cm_fallback, html)

if os.path.exists(DIST):
    shutil.rmtree(DIST)
os.makedirs(os.path.join(DIST, 'js'))
for k, fs in LAZY.items():
    with open(os.path.join(DIST, 'js', k + '.js'), 'w', encoding='utf-8') as fh:
        src = '\n'.join(rd(os.path.join(D, 'src', f)) for f in fs)
        fh.write(src if k == 'helper' else textfix.fix(src))   # Помощник понимает речь курсанта «на ты» - его шаблоны не трогаем (свои тексты он и так пишет на «Вы»)
os.makedirs(os.path.join(DIST, 'fonts'))
for w in ('400', '600', '700'):
    shutil.copy2(os.path.join(OLD, 'g%s.woff2' % w), os.path.join(DIST, 'fonts', 'golos-%s.woff2' % w))
for f in os.listdir(os.path.join(SITE, 'fonts')):
    if f.endswith('.woff2') or f.startswith('LICENSE'):
        shutil.copy2(os.path.join(SITE, 'fonts', f), os.path.join(DIST, 'fonts', f))
for f in (bg, bgl, 'lab-bg2.webp', 'lab-bg2-light.webp'):
    if f:
        os.makedirs(os.path.join(DIST, 'img'), exist_ok=True)
        shutil.copy2(os.path.join(D, 'assets', f), os.path.join(DIST, 'img', f))
# приборы установки (необязательно): assets/parts/*.webp → dist/img/parts/; без файла прибор рисуется кодом
# конспекты (notes/*.md → dist/notes/notes.json) и KaTeX для формул (vendor/katex → dist/katex), видеоуроки (assets/video → dist/video)
sys.path.insert(0, D)
import notes_md
os.makedirs(os.path.join(DIST, 'notes'), exist_ok=True)
# карта знаний Помощника (helper/*.txt → dist/helper/kb.json; ошибки в записях останавливают сборку)
import helper_kb
os.makedirs(os.path.join(DIST, 'helper'), exist_ok=True)
with open(os.path.join(DIST, 'helper', 'kb.json'), 'w', encoding='utf-8') as fh:
    fh.write(textfix.fix(json.dumps(helper_kb.build(os.path.join(D, 'helper'), os.path.join(D, 'notes')), ensure_ascii=False, separators=(',', ':'))))
with open(os.path.join(DIST, 'notes', 'notes.json'), 'w', encoding='utf-8') as fh:
    NOTES = notes_md.build(os.path.join(D, 'notes'))
    CH = json.load(open(os.path.join(D, 'assets', 'video', 'chapters.json'), encoding='utf-8')) if os.path.exists(os.path.join(D, 'assets', 'video', 'chapters.json')) else {}
    for x in NOTES['notes']:
        x['video'] = os.path.exists(os.path.join(D, 'assets', 'video', x['id'] + '.mp4'))
        x['chapters'] = CH.get(x['id'], [])
    import textfix
    fh.write(textfix.fix(json.dumps(NOTES, ensure_ascii=False, separators=(',', ':'))))
# УМК дисциплины: тексты документов (umk/*.md) - без замены тире: это документы для печати, не экран программы
with open(os.path.join(DIST, 'notes', 'umk.json'), 'w', encoding='utf-8') as fh:
    fh.write(json.dumps({f[:-3]: open(os.path.join(D, 'umk', f), encoding='utf-8').read() for f in sorted(os.listdir(os.path.join(D, 'umk'))) if f.endswith('.md')}, ensure_ascii=False, separators=(',', ':')))
# исходные тексты встроенных конспектов - для правки в конструкторе кабинета преподавателя (загружаются только там)
with open(os.path.join(DIST, 'notes', 'md.json'), 'w', encoding='utf-8') as fh:
    fh.write(textfix.fix(json.dumps({x['id']: open(os.path.join(D, 'notes', x['id'] + '.md'), encoding='utf-8').read() for x in NOTES['notes']}, ensure_ascii=False, separators=(',', ':'))))
shutil.copytree(os.path.join(D, 'vendor', 'katex'), os.path.join(DIST, 'katex'), dirs_exist_ok=True)
# MathLive - ввод формул в готовом виде в задачах (шрифты берёт из katex/fonts)
shutil.copytree(os.path.join(D, 'vendor', 'mathlive'), os.path.join(DIST, 'mathlive'), dirs_exist_ok=True)
# three.js для 3D-вида тренажёра РБМК (загружается по требованию) и текстуры моделей assets/rbmk3d/*.webp
shutil.copytree(os.path.join(D, 'vendor', 'three'), os.path.join(DIST, 'three'), dirs_exist_ok=True)
# распознавание текста с картинки для Помощника (Tesseract.js, Apache 2.0): ядро WebAssembly и русская/английская модели
shutil.copytree(os.path.join(D, 'vendor', 'tesseract'), os.path.join(DIST, 'ocr'), dirs_exist_ok=True)
if os.path.isdir(os.path.join(D, 'assets', 'rbmk')): shutil.copytree(os.path.join(D, 'assets', 'rbmk'), os.path.join(DIST, 'img', 'rbmk'), dirs_exist_ok=True)
if os.path.isdir(os.path.join(D, 'assets', 'rbmk3d')): shutil.copytree(os.path.join(D, 'assets', 'rbmk3d'), os.path.join(DIST, 'img', 'rbmk3d'), dirs_exist_ok=True)
if os.path.isdir(os.path.join(D, 'assets', 'video')):
    shutil.copytree(os.path.join(D, 'assets', 'video'), os.path.join(DIST, 'video'), dirs_exist_ok=True, ignore=shutil.ignore_patterns('src*', '*.txt', '*.json'))
# маскот Помощника (assets/hp → dist/img/hp): рисунки mascot.webp, mascot-think/-tip/-joy.webp; позы для анимаций - mascot-wave/-salute/-fly/-blink.webp
if os.path.isdir(os.path.join(D, 'assets', 'hp')): shutil.copytree(os.path.join(D, 'assets', 'hp'), os.path.join(DIST, 'img', 'hp'), dirs_exist_ok=True)
for k in ('rank', 'medal', 'optics'):   # погоны званий и медали (2.14), приборы оптической скамьи (assets/optics)
    if os.path.isdir(os.path.join(D, 'assets', k)): shutil.copytree(os.path.join(D, 'assets', k), os.path.join(DIST, 'img', k), dirs_exist_ok=True)
# иконка программы для интерфейса (assets/brand → dist/img/brand)
shutil.copytree(os.path.join(D, 'assets', 'brand'), os.path.join(DIST, 'img', 'brand'), dirs_exist_ok=True)
# рамка-доска вокруг плеера видеоуроков (assets/frame → dist/img/frame)
shutil.copytree(os.path.join(D, 'assets', 'frame'), os.path.join(DIST, 'img', 'frame'), dirs_exist_ok=True)
# корпус калькулятора на экране задачи (assets/calc/body-light.webp, body-dark.webp) → dist/img/calc
shutil.copytree(os.path.join(D, 'assets', 'calc'), os.path.join(DIST, 'img', 'calc'), dirs_exist_ok=True)
# общий фон страниц (assets/bg/light.webp, dark.webp) → dist/img/bg
shutil.copytree(os.path.join(D, 'assets', 'bg'), os.path.join(DIST, 'img', 'bg'), dirs_exist_ok=True, ignore=shutil.ignore_patterns('src-*'))
# обложки лабораторных (assets/covers) и банк вопросов (bank/bank.json + bank/img) — в dist
COV = os.path.join(D, 'assets', 'covers')
if os.path.isdir(COV):
    shutil.copytree(COV, os.path.join(DIST, 'img', 'covers'), dirs_exist_ok=True)
BANK_DIR = os.path.join(D, 'bank')
shutil.rmtree(os.path.join(DIST, 'bank'), ignore_errors=True)
os.makedirs(os.path.join(DIST, 'bank'))
shutil.copy2(os.path.join(BANK_DIR, 'bank.json'), os.path.join(DIST, 'bank', 'bank.json'))
# школьный банк 7–9 классов: bank/school.txt (строка - вопрос) → dist/bank/school.json; ошибка в строке останавливает сборку
def school_bank(path):
    topics, qs, cur = [], [], None
    for no, line in enumerate(open(path, encoding='utf-8'), 1):
        line = line.strip()
        if not line or (line.startswith('#') and not re.match(r'#\s*\d+\s*\|', line)): continue
        if line.startswith('#'):
            n, t = [x.strip() for x in line[1:].split('|', 1)]; cur = {'id': int(n), 'title': t, 'n': 0}; topics.append(cur); continue
        f = [x.strip() for x in line.split('|')]
        tm = 1
        if len(f) == 6 and f[5].isdigit(): tm = int(f.pop())
        if len(f) != 5 or not all(f) or len(set(f[1:])) != 4 or cur is None: sys.exit('bank/school.txt, строка %d: нужно «вопрос | верный | три неверных», варианты разные' % no)
        cur['n'] += 1; qs.append({'id': '%d.%d' % (cur['id'], cur['n']), 't': f[0], 'a': f[1], 'x': f[2:], 'p': [], 'time': tm})
    return {'v': 1, 'source': 'bank/school.txt', 'topics': [{'id': t['id'], 'title': t['title']} for t in topics], 'q': qs}
SB = school_bank(os.path.join(BANK_DIR, 'school.txt'))
json.dump(SB, open(os.path.join(DIST, 'bank', 'school.json'), 'w', encoding='utf-8'), ensure_ascii=False)
shutil.copytree(os.path.join(BANK_DIR, 'img'), os.path.join(DIST, 'bank', 'img'))
# вопросы к лабораторным работам раздела 9 (ЛР 9–14) — дополнение к банку кафедры (bank/nuc-extra.json)
NUC = os.path.join(BANK_DIR, 'nuc-extra.json')
if os.path.exists(NUC):
    bk = json.load(open(os.path.join(DIST, 'bank', 'bank.json'), encoding='utf-8'))
    have = {q['id'] for q in bk['q']}; bk['q'] += [q for q in json.load(open(NUC, encoding='utf-8')) if q['id'] not in have]
    for tp in bk['topics']:
        if tp['id'] == 9: tp['title'] = 'Физика атомного ядра и элементарных частиц'
    json.dump(bk, open(os.path.join(DIST, 'bank', 'bank.json'), 'w', encoding='utf-8'), ensure_ascii=False)
# картинки к вопросам без рисунка (только ПК-версия): в банк — после проверки преподавателем (bank/pc/pc-fix.json, approved)
PC_FIX = os.path.join(BANK_DIR, 'pc', 'pc-fix.json')
if os.path.exists(PC_FIX):
    fx = json.load(open(PC_FIX, encoding='utf-8'))
    if fx.get('approved'):
        bk = json.load(open(os.path.join(DIST, 'bank', 'bank.json'), encoding='utf-8'))
        for q in bk['q']:
            if q['id'] in fx['q']:
                q.pop('broken', None)
                q.update(fx['q'][q['id']])
                for f in fx['q'][q['id']].get('p', []):
                    shutil.copy2(os.path.join(BANK_DIR, 'pc', 'img', f), os.path.join(DIST, 'bank', 'img', f))
        json.dump(bk, open(os.path.join(DIST, 'bank', 'bank.json'), 'w', encoding='utf-8'), ensure_ascii=False)
PARTS = os.path.join(D, 'assets', 'parts')
if os.path.isdir(PARTS):
    os.makedirs(os.path.join(DIST, 'img', 'parts'), exist_ok=True)
    for f in os.listdir(PARTS):
        if f.endswith('.webp'): shutil.copy2(os.path.join(PARTS, f), os.path.join(DIST, 'img', 'parts', f))
with open(os.path.join(DIST, 'index.html'), 'w', encoding='utf-8') as f:
    f.write(html)
print('dist/index.html %d КБ, версия %s, фон: %s / %s' % (len(html.encode()) // 1024, version, bg or 'рисованный', bgl or 'рисованный'))
