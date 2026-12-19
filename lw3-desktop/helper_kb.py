# Карта знаний Помощника: helper/*.txt → dist/helper/kb.json
# Запись: «== вид id», ниже строки «ключ: значение». Виды:
#   q    - величина (n: названия через «;», sym: обозначения, u: единица, t: темы/работы, 1:/2:/3: - объяснение
#          просто / как в конспекте / глубже, dep: от чего зависит (id), ex:/navy: примеры, err: типичная ошибка,
#          why: цепочка «почему» (по строке на уровень), chk: проверочный вопрос «вопрос || ключи через ; || пояснение», sec: раздел конспекта)
#   law  - закон/формула (f: TeX, e: выражение для расчёта «а если», v: буква=id величины через «;», use:/no:, der: шаги вывода, wf: пояснение к «а если»)
#   term - понятие без формулы; how - как сделать в программе (go: действие); lab - работа; rb - тренажёр РБМК; topic - тема
#   syms - таблица «буква=id величины» для конспекта (id записи - t1…t9, l1…l14);
#          строка «r = dist: пояснение | r_int» - одна буква, несколько смыслов в этой теме, у каждого пояснение
#   ph   - варианты фраз (строки «- …»)
#   qa   - готовый ответ на вопрос целиком (q: формулировки через «;», a: абзацы ответа, more: подробнее, chip: «текст || вопрос», see: id понятий, sec: раздел)
#   syn  - синонимы для вопросов: «основное: синоним; синоним»
# Повторяющиеся ключи (der, ex, navy, err, why, chk, more) собираются в список.
import json, os, re, sys

LIST = {'der', 'ex', 'navy', 'err', 'why', 'chk', 'more', 'a', 'chip'}
SPLIT = {'n', 'sym', 't', 'dep', 'q', 'see'}


def parse(path):
    recs, cur = [], None
    for ln, raw in enumerate(open(path, encoding='utf-8'), 1):
        line = raw.rstrip('\n')
        if not line.strip() or line.lstrip().startswith('#'):
            continue
        m = re.match(r'^==\s*(\w+)\s+(\S+)\s*$', line)
        if m:
            cur = {'kind': m.group(1), 'id': m.group(2), '_src': '%s:%d' % (os.path.basename(path), ln)}
            recs.append(cur)
            continue
        if cur is None:
            raise SystemExit('%s:%d: строка вне записи' % (path, ln))
        if cur['kind'] == 'ph':
            if line.startswith('-'):
                cur.setdefault('items', []).append(line[1:].strip())
                continue
        if cur['kind'] == 'syms':
            # «r = dist: между зарядами | r_int» - одна буква на строке, с пояснениями и несколькими смыслами
            m = re.match(r'^\s*(\S+)\s+=\s+(.+)$', line)
            if m:
                cur.setdefault('map', {})[m.group(1)] = ' | '.join(p.strip() for p in m.group(2).split('|'))
                continue
            for a, b in re.findall(r'(\S+?)=(\S+)', line):
                cur.setdefault('map', {})[a] = b
            continue
        m = re.match(r'^(\w+):\s?(.*)$', line)
        if not m:   # продолжение предыдущего значения
            k = cur.get('_last')
            if not k:
                raise SystemExit('%s:%d: непонятная строка' % (path, ln))
            if isinstance(cur[k], list):
                cur[k][-1] += ' ' + line.strip()
            else:
                cur[k] += ' ' + line.strip()
            continue
        k, v = m.group(1), m.group(2).strip()
        cur['_last'] = k
        if k in LIST:
            cur.setdefault(k, []).append(v)
        else:
            cur[k] = v
    return recs


def build(src_dir, notes_dir=None):
    kb = {'v': 1, 'q': [], 'law': [], 'term': [], 'how': [], 'lab': [], 'rb': [], 'topic': [], 'qa': [], 'syms': {}, 'ph': {}, 'syn': {}}
    seen = {}
    for f in sorted(os.listdir(src_dir)):
        if not f.endswith('.txt'):
            continue
        for r in parse(os.path.join(src_dir, f)):
            kind = r.pop('kind'); src = r.pop('_src'); r.pop('_last', None)
            if kind == 'ph':
                kb['ph'].setdefault(r['id'], []).extend(r.get('items', []))
                continue
            if kind == 'syms':
                kb['syms'].setdefault(r['id'], {}).update(r.get('map', {}))
                continue
            if kind == 'syn':
                for k, v in r.items():
                    if k != 'id':
                        for w in v.split(';'):
                            if w.strip():
                                kb['syn'][w.strip()] = k
                continue
            if kind not in kb:
                raise SystemExit('%s: неизвестный вид «%s»' % (src, kind))
            if r['id'] in seen:
                raise SystemExit('%s: повтор id %s (первый: %s)' % (src, r['id'], seen[r['id']]))
            seen[r['id']] = src
            e = {'id': r['id']}
            for k, v in r.items():
                if k == 'id':
                    continue
                if k in SPLIT:
                    e[k] = [x.strip() for x in re.split(r';' if k in ('n', 'q') else r'[;\s]+', v) if x.strip()]
                elif k in ('1', '2', '3'):
                    e.setdefault('d', ['', '', ''])[int(k) - 1] = v
                elif k == 'v':
                    e['v'] = dict(x.strip().split('=', 1) for x in v.split(';') if '=' in x)
                elif k == 'chk':
                    e['chk'] = [[p.strip() for p in c.split('||')] + [''] * (3 - len(c.split('||'))) for c in v]
                elif k == 'go':
                    e['go'] = v
                else:
                    e[k] = v
            if 'd' in e:
                e['d'] = [x for x in e['d'] if x] or ['']
            if kind == 'law' and 'f' in e and 'n' not in e:
                e['n'] = [e['id']]
            kb[kind].append(e)
    ids = {e['id'] for k in ('q', 'law', 'term', 'how', 'lab', 'rb', 'topic', 'qa') for e in kb[k]}
    # проверки ссылок: величины в формулах, «зависит от», таблицы букв
    bad = []
    for l in kb['law']:
        for s, q in (l.get('v') or {}).items():
            if q not in ids:
                bad.append('закон %s: %s=%s - нет такой величины' % (l['id'], s, q))
        if l.get('e'):
            lhs, rhs = l['e'].split('=', 1)
            used = set(re.findall(r'[A-Za-zα-ωΔ][A-Za-z0-9_α-ω]*', rhs)) - {'pi', 'π', 'sqrt', 'sin', 'cos', 'tg', 'tan', 'ln', 'exp', 'lg', 'abs'}
            miss = used - set(l.get('v', {}))
            if miss or lhs.strip() not in l.get('v', {}):
                bad.append('закон %s: в e есть буквы без величины: %s' % (l['id'], ', '.join(sorted(miss | ({lhs.strip()} - set(l.get('v', {})))))))
    for a in kb['qa']:
        for d in a.get('see', []):
            if d not in ids:
                bad.append('ответ %s: see %s - нет такой записи' % (a['id'], d))
        if not a.get('q') or not a.get('a'):
            bad.append('ответ %s: нужны q: и a:' % a['id'])
    for q in kb['q']:
        for d in q.get('dep', []):
            if d not in ids:
                bad.append('величина %s: dep %s - нет такой' % (q['id'], d))
    for note, m in kb['syms'].items():
        for s, v in m.items():
            for q in (p.split(':')[0].strip() for p in v.split('|')):
                if q not in ids:
                    bad.append('буквы %s: %s=%s - нет такой величины' % (note, s, q))
    if bad:
        raise SystemExit('карта знаний Помощника:\n  ' + '\n  '.join(bad))
    # ссылки на раздел конспекта - по названию («sec: t2#Закон Кулона»): конспекты перестраиваются, номера разделов меняются
    if notes_dir:
        sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
        import notes_md
        hs, miss = {}, []
        hk = lambda h: re.sub(r'\s+', ' ', re.sub(r'\*\*|__|\$', '', h)).strip().lower().replace('ё', 'е')
        for k in kb:
            if not isinstance(kb[k], list):
                continue
            for e in kb[k]:
                v = e.get('sec')
                if not isinstance(v, str) or '#' not in v:
                    continue
                note, h = v.split('#', 1)
                if note not in hs:
                    f = os.path.join(notes_dir, note + '.md')
                    hs[note] = {hk(x['h']): x['id'] for x in reversed(notes_md.parse(f, note)['secs'])} if os.path.exists(f) else {}
                sid = hs[note].get(hk(h))
                if sid:
                    e['sec'] = sid
                else:
                    miss.append('%s: раздела «%s» нет в конспекте %s' % (e['id'], h, note))
                    e['sec'] = note + '-1'
        if miss:
            raise SystemExit('карта знаний Помощника - ссылки на разделы:\n  ' + '\n  '.join(sorted(set(miss))))
    # понятия из конспектов: каждое выделенное **слово** - со своим предложением, там, где нет своей записи
    if notes_dir:
        known = {key(n) for k in ('q', 'law', 'term', 'how', 'lab', 'rb', 'topic') for e in kb[k] for n in e.get('n', [])}
        for f in sorted(os.listdir(notes_dir), key=lambda f: ({'s': 1, 'p': 2, 'u': 3}.get(f[0], 0), f)):   # школа s*, техникум p*, вуз u* - после конспектов училища: номера понятий t* не сдвигаются
            if f.endswith('.md'):
                notes_terms(kb, known, f[:-3], open(os.path.join(notes_dir, f), encoding='utf-8').read())
        # лабораторные работы: заголовок и первый абзац конспекта работы (если своей записи нет)
        have = {e['id'] for e in kb['lab']}
        for f in sorted(os.listdir(notes_dir)):
            m = re.match(r'^l(\d+)\.md$', f)
            if not m or 'lab' + m.group(1) in have:
                continue
            n = m.group(1); lines = open(os.path.join(notes_dir, f), encoding='utf-8').read().split('\n')
            title = lines[0].lstrip('# ').strip()
            para = next((l for l in lines[1:] if l.strip() and not l.startswith('#') and not l.startswith('$') and not l.startswith('>!')), '')
            para = re.sub(r'\*\*|__', '', para).strip()
            kb['lab'].append({'id': 'lab' + n, 'n': ['лабораторная работа %s' % n, 'лабораторная %s' % n, 'лр %s' % n, 'работа %s' % n, 'лаба %s' % n, title],
                              't': ['l' + n], 'd': ['ЛР %s «%s». %s' % (n, title, para)], 'sec': 'l%s-1' % n, 'go': 'lab:' + n})
    return kb



# ключ для сравнения названий: слова без окончаний («импульсом тела» = «импульс тела»)
def key(s):
    ws = re.findall(r'[a-zа-яё0-9]+', s.lower().replace('ё', 'е'))
    return ' '.join(w[:max(4, len(w) - 2)] if len(w) > 4 else w for w in ws)


SKIP = {'определение', 'пример', 'внимание', 'замечание', 'вывод', 'следствие', 'запомните', 'важно', 'итог', 'итак', 'цель', 'задача', 'решение', 'ответ', 'приборы', 'указание', 'закон', 'правило', 'формула', 'примечание', 'смысл', 'опыт', 'порядок'}


def names(t):
    """«Тангенциальное (касательное) ускорение» → полное название, без скобок и со словом из скобок."""
    t = t.strip().rstrip('.:').strip()
    out = [t]
    m = re.match(r'^(.*?)\s*\(([^)]+)\)\s*(.*)$', t)
    if m:
        a, inner, b = m.groups()
        out.append((a + ' ' + b).strip())
        if len(inner.split()) <= 3 and not re.search(r'[A-Za-z0-9]', inner):
            if b:
                out.append((inner + ' ' + b).strip())
            elif ' ' not in a:
                out.append(inner)
            else:
                out.append(inner)
    return [re.sub(r'\s+', ' ', x) for x in dict.fromkeys(out) if len(x) > 2]


def notes_terms(kb, known, note, text):
    """Каждое **понятие** конспекта → запись term с предложением-определением и ссылкой на раздел."""
    sec, h2, auto = '', 0, sum(1 for e in kb['term'] if e['id'].startswith('auto.%s.' % note))
    for line in text.split('\n'):
        if line.startswith('>!'):      # слой преподавателя - не для Помощника
            continue
        if line.startswith('## ') or line.startswith('### '):
            h2 += 1; sec = '%s-%d' % (note, h2); continue
        if '**' not in line or line.startswith('#') or line.startswith('|'):
            continue
        body = re.sub(r'^>\s*', '', line).strip()
        math = []
        def mask(m):
            math.append(m.group(0)); return '\x00%d\x00' % (len(math) - 1)
        masked = re.sub(r'\$\$.+?\$\$|\$[^$]+\$', mask, body)
        unmask = lambda x: re.sub(r'\x00(\d+)\x00', lambda m: math[int(m.group(1))], x)
        sents = re.split(r'(?<=[.!?])\s+(?=[А-ЯЁA-Z*\x00«(])', masked)
        for i, st in enumerate(sents):
            for m in re.finditer(r'\*\*([^*]{3,70})\*\*', st):
                raw = m.group(1).strip()
                t = raw.rstrip('.:').strip()
                if '\x00' in t or t.lower() in SKIP or re.match(r'^[\d.,%]+', t) or len(t) < 3:
                    continue
                # «самогасящимися», «волновую», «считает», «три выстрела» - не названия понятий
                if (' ' not in t and t[0].islower() and re.search(r'(ую|юю|ыми|ими|ает|яет|ают|ят|ит|ется|ится|ся|ть|ой|ым|им|ого|его|ему|ому)$', t)) or \
                        re.match(r'^(один|одним|два|три|четыре|пять|любыми|временем|сама)\b', t.lower()) or (t[0].isupper() and ' ' not in t and re.search(r'(ую|ой)$', t)):
                    continue
                ns = names(t)
                if any(key(n) in known for n in ns):
                    continue
                if raw.endswith('.') or raw.endswith(':'):
                    # «**Закон сохранения импульса.** Суммарный импульс…» - определение дальше
                    rest = st[m.end():].strip()
                    j = i + 1
                    while len(rest) < 60 and j < len(sents):
                        rest = (rest + ' ' + sents[j]).strip(); j += 1
                    d = t + ': ' + rest[:1].lower() + rest[1:] if rest else ''
                else:
                    d = st
                    if m.start() > 0 and len(st) > 260:
                        d = st[m.start():]
                    if len(d) < 50 and i + 1 < len(sents):
                        d = d + ' ' + sents[i + 1]
                d = unmask(re.sub(r'\*\*|__', '', d)).strip()
                d = re.sub(r'^(-\s+|(Определение|Важно|Внимание|Закон|Правило|Запомни|Запомните)[.:]\s*)+', '', d)
                if len(d) < 25:
                    continue
                if re.match(r'[а-яёa-z]', d[0]):
                    d = d[0].upper() + d[1:]
                for n in ns:
                    known.add(key(n))
                kb['term'].append({'id': 'auto.%s.%d' % (note, auto), 'n': [n.lower() if n[1:2].islower() else n for n in ns], 't': [note], 'd': [d[:700]], 'sec': sec, 'auto': 1})
                auto += 1

def cap(s):
    return s[:1].upper() + s[1:]


if __name__ == '__main__':
    D = os.path.dirname(os.path.abspath(__file__))
    kb = build(os.path.join(D, 'helper'), os.path.join(D, 'notes'))
    out = sys.argv[1] if len(sys.argv) > 1 else os.path.join(D, 'dist', 'helper', 'kb.json')
    os.makedirs(os.path.dirname(out), exist_ok=True)
    json.dump(kb, open(out, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print('kb:', {k: len(v) for k, v in kb.items() if isinstance(v, (list, dict))}, os.path.getsize(out) // 1024, 'КБ')
