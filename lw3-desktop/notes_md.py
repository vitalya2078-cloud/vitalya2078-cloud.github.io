# Конспекты «Физпрактикума»: notes/*.md → notes.json (HTML + оглавление + указатель для поиска).
# Разметка: «# Заголовок» (первая строка), «## Раздел», «### Подраздел», абзацы, списки «- » и «1. »,
# таблицы «| … |», врезки «> » (определение, важно), формулы $…$ и $$…$$ (рисует KaTeX в программе),
# **термин** — жирный и попадает в указатель терминов, *курсив*.
# Файлы: t1…t9.md — темы курса (номер темы банка вопросов), l1…l14.md — лабораторные работы.
import html, json, os, re

INLINE = re.compile(r'\$([^$]+)\$')


def esc(s):
    return html.escape(s, quote=False)


def inline(s, terms):
    # формулы заменяются метками, разметка (**, __, *) применяется ко всей строке - выделение может охватывать формулу
    maths = []

    def keep(m):
        v = m.group(1).strip()
        maths.append('<span class="tx" data-t="%s">%s</span>' % (html.escape(v, quote=True), esc(v)))
        return '\x00%d\x00' % (len(maths) - 1)
    v = esc(INLINE.sub(keep, s))

    def bold(m):
        t = re.sub(r'<[^>]+>|\x00\d+\x00', '', m.group(1)).strip()
        if t.rstrip('.') in BOX or LABEL.match(t):   # метка врезки «Определение.», «Закон.», «Задача 2.» — без цвета и не в указатель
            return '<b class="lb">%s</b>' % m.group(1)
        terms.append(t)
        return '<b class="%s">%s</b>' % (bkind(t), m.group(1))
    v = re.sub(r'\*\*(.+?)\*\*', bold, v)
    v = re.sub(r'__(.+?)__', r'<span class="wv">\1</span>', v)
    v = re.sub(r'(?<![\w*])\*(?!\s)(.+?)(?<!\s)\*(?![\w*])', r'<i>\1</i>', v)
    return re.sub(r'\x00(\d+)\x00', lambda m: maths[int(m.group(1))], v)


def plain(s):
    s = re.sub(r'\$\$?([^$]+)\$\$?', lambda m: ' ' + re.sub(r'\\[a-zA-Z]+|[{}^_\\]', ' ', m.group(1)) + ' ', s)
    s = re.sub(r'[*>|#]', ' ', s)
    return re.sub(r'\s+', ' ', s).strip()


UNITS = set('''ньютон джоуль ватт паскаль кельвин моль герц кулон вольт ампер ом сименс фарад тесла вебер генри беккерель грей
зиверт электронвольт килограмм метр секунда радиан бэр кюри рентген'''.split())
LAW = re.compile(r'(закон|принцип|правил|уравнени|теорем|постулат|гипотез|формул[аы] |соотношени|условие|начало термодинамики|^первое начало|^второе начало|^третье начало)', re.I)


def bkind(t):
    w = t.lower().strip(' .,:')
    if w in UNITS or any(w.startswith(u) and len(w) - len(u) <= 2 for u in UNITS if len(u) > 2):
        return 'un'
    if LAW.search(w):
        return 'lw'
    return 'tm'


# цвет в выносных формулах: вычисляемая (левая) часть каждого равенства — \htmlClass{fq}, постоянные — \htmlClass{fc}
CONST = [r'\varepsilon_0', r'\mu_0', r'\hbar', r'N_A', r'\lambda_C']


def _segments(tex):
    out, depth, cur, i = [], 0, '', 0
    while i < len(tex):
        ch = tex[i]
        if ch == '{': depth += 1
        elif ch == '}': depth -= 1
        m = re.match(r'(,?\s*\\q?quad\s*)', tex[i:]) if depth == 0 else None
        if m:
            out.append(cur); out.append(m.group(1)); cur = ''; i += len(m.group(1)); continue
        cur += ch; i += 1
    out.append(cur)
    return out


def color_tex(tex):
    for c in CONST:
        tex = re.sub(r'(?<!\\htmlClass\{fc\}\{)' + re.escape(c) + r'(?![A-Za-z])', lambda m: r'\htmlClass{fc}{' + m.group(0) + '}', tex)
    parts = _segments(tex)
    for k in range(0, len(parts), 2):
        seg = parts[k]; depth = 0
        for j, ch in enumerate(seg):
            if ch == '{': depth += 1
            elif ch == '}': depth -= 1
            elif depth == 0 and ch == '=' and j > 0:
                left = seg[:j].rstrip()
                if left.strip() and not re.search(r'\\(text|Rightarrow)', left) and '<' not in left and '>' not in left:
                    parts[k] = r'\htmlClass{fq}{' + left + '} ' + seg[j:]
                break
    return ''.join(parts)


LABEL = re.compile(r'^(Задача \d+|Попробуйте дома|Опыт|Решение|Ответ)\.?$')
BOX = {'Определение': 'def', 'Закон': 'law', 'Важно': 'warn', 'Пример': 'ex', 'Запомни': 'warn', 'Запомните': 'warn'}


def parse(path, nid):
    lines = open(path, encoding='utf-8').read().replace('\r', '').split('\n')
    assert lines[0].startswith('# '), path + ': первая строка — «# Заголовок»'
    title = lines[0][2:].strip()
    terms, secs, idx, cheat = [], [], [], []
    out, i, n = [], 1, len(lines)
    cur = {'id': '', 'h': title, 'text': []}
    allw = []   # весь текст курсанта: по нему - число слов и время чтения (idx режется до 4000 знаков)

    def flush_sec():
        allw.extend(cur['text'])
        if cur['text']:
            idx.append({'s': cur['id'], 'h': cur['h'], 't': plain(' '.join(cur['text']))[:4000]})

    while i < n:
        ln = lines[i]
        st = ln.strip()
        if not st:
            i += 1
            continue
        if st.startswith('## ') or st.startswith('### '):
            lvl = 2 if st.startswith('## ') else 3
            h = st[lvl + 1:].strip()
            sid = '%s-%d' % (nid, len(secs) + 1)
            secs.append({'id': sid, 'h': h, 'l': lvl})
            flush_sec()      # поиск - по разделам и подразделам: длинное занятие не режется на 4000 знаках
            cur = {'id': sid, 'h': h, 'text': []}
            if lvl == 3:
                cur['text'].append(h)
            les = re.match(r'^(Занятие|Урок)\s+(\d+)\.\s*(.+?)\s*·\s*(\d+)\s*мин$', h) if lvl == 2 else None
            if les:
                # «## Занятие 2. Законы Ньютона · 90 мин» - начало пары; в школе «## Урок 3. … · 45 мин»
                secs[-1]['h'] = h = les.group(3)
                cur['h'] = h
                secs[-1]['les'] = int(les.group(2))
                secs[-1]['min'] = int(les.group(4))
                if les.group(1) == 'Урок':
                    secs[-1]['lw'] = 'Урок'
                out.append('<h2 id="%s" class="les"><span class="les-n">%s %s</span><span class="les-h">%s</span><span class="les-t">%s мин</span></h2>' % (
                    sid, les.group(1), les.group(2), inline(h, terms), les.group(4)))
            else:
                out.append('<h%d id="%s">%s</h%d>' % (lvl, sid, inline(h, terms), lvl))
            i += 1
            continue
        if st.startswith('>!'):
            # слой преподавателя: в поиск, время чтения и Помощника не идёт, курсанту не показывается
            buf = []
            while i < n and lines[i].strip().startswith('>!'):
                buf.append(lines[i].strip()[2:].strip())
                i += 1
            parts, items = [], []
            for b in buf:
                if b.startswith('- '):
                    items.append(b[2:])
                    continue
                if items:
                    parts.append('<ul>%s</ul>' % ''.join('<li>%s</li>' % inline(t, []) for t in items))
                    items = []
                if b:
                    parts.append('<p>%s</p>' % inline(b, []))
            if items:
                parts.append('<ul>%s</ul>' % ''.join('<li>%s</li>' % inline(t, []) for t in items))
            out.append('<div class="tn"><span class="tn-h">Преподавателю</span>%s</div>' % ''.join(parts))
            continue
        if st.startswith('$$'):
            body = st[2:]
            if body.endswith('$$') and len(body) >= 2:
                tex = body[:-2]
                i += 1
            else:
                buf = [body]
                i += 1
                while i < n and not lines[i].strip().endswith('$$'):
                    buf.append(lines[i])
                    i += 1
                buf.append(lines[i].strip()[:-2])
                i += 1
                tex = '\n'.join(buf)
            tex = tex.strip()
            cur['text'].append('$' + tex + '$')
            if len(tex) < 72 and (not cheat or cheat[-1]['s'] != (secs[-1]['id'] if secs else '')):
                cheat.append({'s': secs[-1]['id'] if secs else '', 'h': secs[-1]['h'] if secs else title, 't': color_tex(tex)})
            tex = color_tex(tex)
            out.append('<div class="tx d" data-t="%s">%s</div>' % (html.escape(tex, quote=True), esc(tex)))
            continue
        if st.startswith('>'):
            buf = []
            while i < n and lines[i].strip().startswith('>') and not lines[i].strip().startswith('>!'):
                buf.append(lines[i].strip()[1:].strip())
                i += 1
            text = ' '.join(buf)
            m = re.match(r'\*\*([А-ЯЁа-яё]+)', text)
            cls = BOX.get(m.group(1), 'def') if m else 'def'
            cur['text'].append(text)
            out.append('<div class="nb %s"><p>%s</p></div>' % (cls, inline(text, terms)))
            continue
        if re.match(r'^(- |\d+\. )', st):
            ordered = bool(re.match(r'^\d+\. ', st))
            items = []
            while i < n and re.match(r'^(- |\d+\. )', lines[i].strip()):
                t = re.sub(r'^(- |\d+\. )', '', lines[i].strip())
                i += 1
                while i < n and lines[i].startswith('  ') and lines[i].strip() and not re.match(r'^(- |\d+\. )', lines[i].strip()):
                    t += ' ' + lines[i].strip()
                    i += 1
                items.append(t)
            cur['text'].extend(items)
            tag = 'ol' if ordered else 'ul'
            out.append('<%s>%s</%s>' % (tag, ''.join('<li>%s</li>' % inline(t, terms) for t in items), tag))
            continue
        if st.startswith('|'):
            rows = []
            while i < n and lines[i].strip().startswith('|'):
                rows.append([c.strip() for c in lines[i].strip().strip('|').split('|')])
                i += 1
            head, body = rows[0], [r for r in rows[1:] if not all(re.match(r'^:?-+:?$', c) for c in r)]
            cur['text'].append(' '.join(' '.join(r) for r in rows))
            out.append('<div class="ntbl"><table><tr>%s</tr>%s</table></div>' % (
                ''.join('<th>%s</th>' % inline(c, terms) for c in head),
                ''.join('<tr>%s</tr>' % ''.join('<td>%s</td>' % inline(c, terms) for c in r) for r in body)))
            continue
        buf = []
        while i < n and lines[i].strip() and not re.match(r'^(#{2,3} |\$\$|>|- |\d+\. |\|)', lines[i].strip()):
            buf.append(lines[i].strip())
            i += 1
        text = ' '.join(buf)
        cur['text'].append(text)
        out.append('<p>%s</p>' % inline(text, terms))
    flush_sec()
    words = len(plain(' '.join(allw)).split())
    les = sum(x.get('min', 0) for x in secs)
    seen, tl = set(), []
    for t in terms:
        k = t.lower()
        if k not in seen and len(t) < 80:
            seen.add(k)
            tl.append(t)
    return {'id': nid, 'title': title, 'html': '\n'.join(out), 'secs': secs, 'idx': idx, 'terms': tl, 'words': words, 'min': les, 'cheat': cheat[:14]}


def build(src_dir):
    # t<n>.md - тема n (1-9 - курс училища и вуза, 71-95 - школа 7-9 классов), l<n>.md - ЛР n,
    # s<n>.md - школьный вариант темы n (10-11 класс: проще вузовского; в школе показывается вместо t<n>),
    # p<n>.md - вариант для техникума (курс spo-*), u<n>.md - для гражданского вуза (курсы vuz-*)
    notes = []
    files = [(re.match(r'^([tlspu])(\d+)\.md$', f), f) for f in os.listdir(src_dir)]
    files = sorted([(m.group(1), int(m.group(2))) for m, f in files if m], key=lambda x: ('tspul'.index(x[0]), x[1]))
    for pre, k in files:
        d = parse(os.path.join(src_dir, '%s%d.md' % (pre, k)), '%s%d' % (pre, k))
        d.update({'kind': 'lab' if pre == 'l' else 'topic', 'n': k})
        if pre in 'spu':
            d['lvl'] = {'s': 'school', 'p': 'spo', 'u': 'vuz'}[pre]
        notes.append(d)
    return {'notes': notes}


if __name__ == '__main__':
    import sys
    r = build(sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), 'notes'))
    for x in r['notes']:
        print(x['id'], x['words'], 'слов,', len(x['secs']), 'разделов,', len(x['terms']), 'терминов —', x['title'])
