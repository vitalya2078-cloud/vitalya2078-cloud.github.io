# Карта знаний Помощника: helper/*.txt → dist/helper/kb.json
# Запись: «== вид id», ниже строки «ключ: значение». Виды:
#   q    - величина (n: названия через «;», sym: обозначения, u: единица, t: темы/работы, 1:/2:/3: - объяснение
#          просто / как в конспекте / глубже, dep: от чего зависит (id), ex:/navy: примеры, err: типичная ошибка,
#          why: цепочка «почему» (по строке на уровень), chk: проверочный вопрос «вопрос || ключи через ; || пояснение», sec: раздел конспекта)
#   law  - закон/формула (f: TeX, e: выражение для расчёта «а если», v: буква=id величины через «;», use:/no:, der: шаги вывода, wf: пояснение к «а если»)
#   term - понятие без формулы; how - как сделать в программе (go: действие); lab - работа; rb - тренажёр РБМК; topic - тема
#   syms - таблица «буква=id величины» для конспекта (id записи - t1…t9, l1…l14)
#   ph   - варианты фраз (строки «- …»)
# Повторяющиеся ключи (der, ex, navy, err, why, chk, more) собираются в список.
import json, os, re, sys

LIST = {'der', 'ex', 'navy', 'err', 'why', 'chk', 'more'}
SPLIT = {'n', 'sym', 't', 'dep'}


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
    kb = {'v': 1, 'q': [], 'law': [], 'term': [], 'how': [], 'lab': [], 'rb': [], 'topic': [], 'syms': {}, 'ph': {}, 'syn': {}}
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
                    e[k] = [x.strip() for x in re.split(r';' if k == 'n' else r'[;\s]+', v) if x.strip()]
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
    ids = {e['id'] for k in ('q', 'law', 'term', 'how', 'lab', 'rb', 'topic') for e in kb[k]}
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
    for q in kb['q']:
        for d in q.get('dep', []):
            if d not in ids:
                bad.append('величина %s: dep %s - нет такой' % (q['id'], d))
    for note, m in kb['syms'].items():
        for s, q in m.items():
            if q not in ids:
                bad.append('буквы %s: %s=%s - нет такой величины' % (note, s, q))
    if bad:
        raise SystemExit('карта знаний Помощника:\n  ' + '\n  '.join(bad))
    # понятия из конспектов («**Термин** - определение.») - там, где нет своей записи
    if notes_dir:
        known = {n.lower() for k in ('q', 'law', 'term') for e in kb[k] for n in e.get('n', [])}
        auto = 0
        for f in sorted(os.listdir(notes_dir)):
            if not f.endswith('.md'):
                continue
            note = f[:-3]
            sec, h2 = '', 0
            for line in open(os.path.join(notes_dir, f), encoding='utf-8'):
                if line.startswith('## ') or line.startswith('### '):
                    h2 += 1; sec = '%s-%d' % (note, h2)
                for m in re.finditer(r'(?:^|[.>]\s+|\*\*Определение\.\*\*\s+)\*\*([^*]{3,60})\*\*\s+-\s+([^.]{15,400}\.)', line):
                    t, d = m.group(1).strip(), m.group(2).strip()
                    if t.lower() in known or '$' in t:
                        continue
                    known.add(t.lower())
                    d = re.sub(r'\$([^$]+)\$', r'$\1$', d)
                    kb['term'].append({'id': 'auto.%s.%d' % (note, auto), 'n': [t], 't': [note], 'd': [cap(t) + ' - ' + d], 'sec': sec, 'auto': 1})
                    auto += 1
        # лабораторные работы: заголовок и первый абзац конспекта работы (если своей записи нет)
        have = {e['id'] for e in kb['lab']}
        for f in sorted(os.listdir(notes_dir)):
            m = re.match(r'^l(\d+)\.md$', f)
            if not m or 'lab' + m.group(1) in have:
                continue
            n = m.group(1); lines = open(os.path.join(notes_dir, f), encoding='utf-8').read().split('\n')
            title = lines[0].lstrip('# ').strip()
            para = next((l for l in lines[1:] if l.strip() and not l.startswith('#') and not l.startswith('$')), '')
            para = re.sub(r'\*\*|__', '', para).strip()
            kb['lab'].append({'id': 'lab' + n, 'n': ['лабораторная работа %s' % n, 'лабораторная %s' % n, 'лр %s' % n, 'работа %s' % n, 'лаба %s' % n, title],
                              't': ['l' + n], 'd': ['ЛР %s «%s». %s' % (n, title, para)], 'sec': 'l%s-1' % n, 'go': 'lab:' + n})
    return kb


def cap(s):
    return s[:1].upper() + s[1:]


if __name__ == '__main__':
    D = os.path.dirname(os.path.abspath(__file__))
    kb = build(os.path.join(D, 'helper'), os.path.join(D, 'notes'))
    out = sys.argv[1] if len(sys.argv) > 1 else os.path.join(D, 'dist', 'helper', 'kb.json')
    os.makedirs(os.path.dirname(out), exist_ok=True)
    json.dump(kb, open(out, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print('kb:', {k: len(v) for k, v in kb.items() if isinstance(v, (list, dict))}, os.path.getsize(out) // 1024, 'КБ')
