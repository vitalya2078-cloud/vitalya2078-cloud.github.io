/* =====================================================================
   Кабинет преподавателя: конструктор конспектов.
   Конспект набирается сразу в том виде, в каком его увидит курсант (поле «как в книге», без разметки):
   выделил слово - нажал «Термин» / «Закон» / «Единица» / «Главная мысль»; абзац превращается в раздел,
   рамку «Определение / Закон / Важно / Пример» или цитату; формулы любой сложности (окно с полем MathLive),
   картинки над абзацем, под ним или с обтеканием, с подписью «Рисунок 1…»; видео - только если преподаватель
   сам его добавил (в нашей рамке-доске). Подсказки букв в формулах работают у курсанта сами.
   Можно править и встроенные конспекты курса: правка показывается курсантам вместо исходного текста,
   «Вернуть исходный» - убирает её. Внутри хранится та же разметка, что у встроенных конспектов (notes-md.js).
   ===================================================================== */
let KNE = null, KNV = '', KNMD = null, KNSEL = null, KNFX = null, KNIM = null;
const knId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const knTopics = () => (typeof NOTES !== 'undefined' && NOTES && NOTES.notes) ? NOTES.notes : [];
const knMine = () => { const A = knTopics().filter(x => typeof noteShown !== 'function' || noteShown(x)), T = A.filter(x => x.kind === 'topic'); return (typeof noteOrder === 'function' ? noteOrder(T) : T).concat(A.filter(x => x.kind === 'lab')); };   // только конспекты своего курса, по порядку курса
const KN_TPL = `## Новый раздел

Начните печатать здесь. Выделите слово и нажмите «Термин», «Закон» или «Единица» - оно получит свой цвет.`;
function knNew() { return { id: knId(), title: '', place: '', md: KN_TPL, video: null, imgs: {}, pub: true, _new: true }; }
function knSaveOwn(A) { knSet('fz-kn-own', A); if (typeof netLocSet === 'function') { netLocSet('kdirty', true); if (typeof netSync === 'function') netSync(); } }
function knDelNet(id) { if (typeof netLocSet !== 'function') return; const D = netLoc('kdel', []); D.push(id); netLocSet('kdel', D.slice(-200)); netLocSet('kdirty', true); netSync(); }
const knMdLoad = () => KNMD ? Promise.resolve(KNMD) : fetch('notes/md.json').then(r => r.json()).then(d => (KNMD = d)).catch(() => ({}));

/* ---------- список: свои конспекты и конспекты курса ---------- */
function vTeacherKNotes() {
  if (!NOTES && typeof notesLoad === 'function') notesLoad().then(() => { if (SCREEN === 'teacher' && TLAB === 'knotes') render(); });
  if (KNE) return knEditor();
  if (KNV) return knTView();
  const own = knOwn(), A = own.filter(x => !x.over).sort((a, b) => String(b.at || '').localeCompare(String(a.at || '')));
  const ovs = {}; own.filter(x => x.over).forEach(x => { ovs[x.over] = x; });
  const net = typeof NET !== 'undefined' && NET.on, T = knMine();
  const pub = x => `<button class="kn-pub ${x.pub === false ? '' : 'on'}" data-t="kn-pub" data-v="${esc(x.id)}" title="${x.pub === false ? who('np', 1) + ' не видят. Нажмите, чтобы опубликовать' : who('np', 1) + ' видят. Нажмите, чтобы скрыть'}">${ic(x.pub === false ? 'eye' : 'share-2')} ${x.pub === false ? 'Скрыт' : 'Опубликован'}</button>`;
  const course = k => T.filter(n => n.kind === k).map(n => { const o = ovs[n.id];
    return `<div class="kn-crow ${o ? 'ov' : ''}"><span class="kn-cn">${n.kind === 'topic' ? (typeof noteExtra === 'function' && noteExtra().includes(n.id) ? ic('book-open') : typeof crsTopics === 'function' && crsTopics().includes(n.n) ? tpNo(n.n) : n.n) : 'ЛР ' + (typeof labNo === 'function' ? labNo(n.n) : n.n)}</span><b>${esc(n.title)}</b>${o ? `<em>${ic('notebook-pen')} изменён</em>${pub(o)}<button class="btn ghost" data-t="kn-orig" data-v="${n.id}" title="Убрать правку - ${who('np')} снова увидят исходный конспект">Вернуть исходный</button>` : ''}<button class="btn ghost" data-t="kn-view" data-v="${n.id}" title="Конспект с пометками для преподавателя: ход занятий, вопросы ${who('dp')}, типичные ошибки">${ic('book-open')} Читать</button><button class="btn ghost" data-t="kn-course" data-v="${n.id}">${ic('pencil')} Изменить</button></div>`; }).join('');
  ui.main.innerHTML = `<div class="tpage kn-page"><div class="head"><div><h1>Конструктор конспектов</h1><p class="mute">Конспект набирается сразу в том виде, в каком его увидят ${who('np')}: термины, законы и единицы цветом, рамки, цитаты, формулы любой сложности, картинки с подписями, видео в рамке. ${net ? 'Опубликованное ' + who('np') + ' получают по сети ' + orgW('g') + ' сами.' : who('dp', 1) + ' - по сети ' + orgW('g') + ' (включится сама) или файлом.'}</p></div><div class="sp"></div>
      <button class="btn line" data-t="kn-load">${ic('upload')} Открыть файл</button>
      <button class="btn line" data-t="kn-export" ${own.length ? '' : 'disabled'}>${ic('download')} Сохранить файл конспектов</button>
      <button class="btn" data-t="kn-new">${ic('plus')} Новый конспект</button></div>
    <h2 class="kn-h">Мои конспекты</h2>
    ${A.length ? `<div class="kn-list">${A.map(x => `<div class="kn-row card">
        <span class="kn-ico">${ic('notebook-pen')}</span>
        <div class="kn-rt"><b>${esc(x.title || 'Без названия')}</b><small>${esc(knPlace(x.place))}${x.video ? ` · ${ic('video')} видео` : ''}${Object.keys(x.imgs || {}).length ? ` · картинок: ${Object.keys(x.imgs).length}` : ''} · изменён ${x.at ? new Date(x.at).toLocaleDateString('ru-RU') : '-'}</small></div>
        ${pub(x)}
        <button class="btn ghost" data-t="kn-edit" data-v="${esc(x.id)}">${ic('pencil')} Изменить</button>
        <button class="btn ghost" data-t="kn-dup" data-v="${esc(x.id)}" title="Копия">${ic('copy')}</button>
        <button class="btn ghost" data-t="kn-del" data-v="${esc(x.id)}" title="Удалить">${ic('trash-2')}</button></div>`).join('')}</div>`
    : `<div class="card kn-empty">${ic('notebook-pen')}<b>Своих конспектов пока нет</b><span>Нажмите «Новый конспект» и печатайте прямо в готовом виде.</span></div>`}
    <h2 class="kn-h">Конспекты курса <small class="mute">- можно дополнить или исправить; ${who('np')} увидят изменённый вариант</small></h2>
    <div class="kn-course card"><div><small>Темы курса</small>${course('topic')}</div><div><small>Лабораторные работы</small>${course('lab')}</div></div></div>`;
}

/* ---------- конспект курса глазами преподавателя: по занятиям, со слоем «Преподавателю» ---------- */
const knLesW = (n, u) => { const f = n % 10 === 1 && n % 100 !== 11 ? 0 : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? 1 : 2; return (u ? ['урок', 'урока', 'уроков'] : ['занятие', 'занятия', 'занятий'])[f]; };
function knTView() {
  const x0 = NOTES && NOTES.byId[KNV]; if (!x0) { KNV = ''; return vTeacherKNotes(); }
  const x = typeof noteEff === 'function' ? noteEff(x0) : x0, L = (x.secs || []).filter(s => s.les), mn = L.reduce((a, s) => a + (s.min || 0), 0);
  ui.main.innerHTML = `<div class="tpage kn-page kn-tview"><div class="head"><div><span class="mute small">${esc(nKind(x))}${x.over ? ` · ${ic('notebook-pen')} дополнен преподавателем` : ''}</span><h1>${esc(x.title)}</h1>
      <p class="mute">${L.length ? `<b>${L.length} ${knLesW(L.length, L[0].lw)} · ${mn} мин.</b> ` : ''}Пометки «Преподавателю» - ход занятия, вопросы ${who('dp')}, типичные ошибки - видны только здесь: ${who('np')} читают тот же конспект без них.</p></div><div class="sp"></div>
      <button class="btn line" data-t="kn-back">${ic('chevron-left')} К списку</button><button class="btn" data-t="kn-course" data-v="${x0.id}">${ic('pencil')} Изменить</button></div>
    ${L.length ? `<div class="kn-les">${L.map(s => `<button data-t="kn-go" data-v="${s.id}"><b>${s.lw || 'Занятие'} ${s.les}</b><span>${esc(s.h)}</span><i>${s.min} мин</i></button>`).join('')}</div>` : ''}
    <article class="fz-note tview">${x.html}</article></div>`;
  texRender(ui.main); if (typeof coreNoteDeco === 'function') coreNoteDeco();
}

/* ---------- редактор «как у курсанта» ---------- */
const KN_TOOLS = [
  ['Абзац', [['p', 'pilcrow', 'Текст', 'Обычный абзац'], ['h2', 'heading', 'Раздел', 'Заголовок раздела - попадёт в содержание'], ['h3', 'heading', 'Подраздел', 'Заголовок поменьше'], ['ul', 'list', 'Список', 'Маркированный список'], ['ol', 'list-ordered', 'Нумерация', 'Нумерованный список']]],
  ['Выделение', [['tm', 'bold', 'Термин', 'Новое понятие - цвет термина'], ['lw', 'bold', 'Закон', 'Закон, правило, принцип - свой цвет'], ['un', 'bold', 'Единица', 'Единица измерения - свой цвет'], ['wv', 'sparkles', 'Главная мысль', 'Подчёркивание волной'], ['it', 'italic', 'Курсив', 'Курсив'], ['clr', 'x', 'Снять', 'Убрать выделение с выделенного текста']]],
  ['Рамка', [['bdef', 'quote', 'Определение', 'Абзац в рамке «Определение»'], ['blaw', 'quote', 'Закон', 'Абзац в рамке «Закон»'], ['bwarn', 'triangle-alert', 'Важно', 'Абзац в рамке «Важно»'], ['bex', 'lightbulb', 'Пример', 'Абзац в рамке «Пример»'], ['bq', 'quote', 'Цитата', 'Цитата с автором']]],
  ['Вставить', [['fx', 'sigma', 'Формула', 'Формула отдельной строкой: дроби, корни, индексы, системы'], ['fxi', 'sigma', 'В строке', 'Короткая формула внутри текста'], ['img', 'image', 'Картинка', 'Картинка с подписью: над абзацем, под ним или с обтеканием'], ['tbl', 'table', 'Таблица', 'Таблица - ячейки заполняются прямо в ней']]],
];
const KN_BOX = { bdef: ['def', 'Определение'], blaw: ['law', 'Закон'], bwarn: ['warn', 'Важно'], bex: ['ex', 'Пример'] };
function knEditor() {
  const E = KNE, T = knTopics(), opt = (v, t) => `<option value="${v}" ${E.place === v ? 'selected' : ''}>${esc(t)}</option>`;
  const base = E.over && T.find(n => n.id === E.over);
  const vlabel = !E.video ? 'Без видео' : E.video.k === 'course' ? `Видеоурок курса: ${esc((T.find(n => n.id === E.video.id) || {}).title || E.video.id)}` : `Своё видео: ${esc(E.video.name || '')}`;
  ui.main.innerHTML = `<div class="tpage kne"><div class="head"><div><h1>${base ? 'Конспект курса' : E._new ? 'Новый конспект' : 'Конспект'}</h1><p class="mute">Пишите слева - справа сразу видно, как конспект увидит ${who('n')}. Выделите текст и нажмите кнопку оформления; формулу или картинку можно изменить щелчком.</p></div><div class="sp"></div>
      <button class="btn line" data-t="kn-cancel">${ic('chevron-left')} К списку</button><button class="btn" data-t="kn-save">${ic('circle-check')} Сохранить</button></div>
    <section class="card kne-set">
      <label class="field">Название<input id="kne-title" value="${esc(E.title)}" placeholder="Например: Импульс и закон сохранения" maxlength="120"></label>
      ${base ? `<div class="field">К чему относится<span class="kne-fix">${esc(knPlace(E.over))}</span></div>` : `<label class="field">К чему относится<select id="kne-place">${opt('', 'Дополнительный материал')}<optgroup label="Темы курса">${knMine().filter(n => n.kind === 'topic').map(n => opt(n.id, `${knPlace(n.id)}. ${n.title}`)).join('')}</optgroup><optgroup label="Лабораторные работы">${knMine().filter(n => n.kind === 'lab').map(n => opt(n.id, `ЛР ${typeof labNo === 'function' ? labNo(n.n) : n.n}. ${n.title}`)).join('')}</optgroup></select></label>`}
      <div class="field">Видео<div class="kne-vid"><span>${ic('video')} ${vlabel}</span><button class="btn line" data-t="kn-video">${E.video ? 'Изменить' : 'Добавить видео'}</button>${E.video ? `<button class="btn ghost" data-t="kn-novideo" title="Убрать видео">${ic('x')}</button>` : ''}</div></div>
    </section>
    <div class="kne-tb card">${KN_TOOLS.map(([g, a]) => `<div class="kne-tg"><small>${g}</small><div>${a.map(([k, i, t, h]) => `<button class="kne-b kb-${k}" data-t="kn-fmt" data-v="${k}" title="${h}">${ic(i)}<span>${t}</span></button>`).join('')}</div></div>`).join('')}</div>
    <div class="kne-g">
      <section class="card kne-pane kne-edp"><div class="kne-ph">${ic('pencil')} Пишете здесь</div>
        <article class="fz-note kne-wy" id="kne-wy" contenteditable="true" spellcheck="true">${nmdParse(E.md, 'e', E.imgs).html}</article></section>
      <section class="card kne-pane kne-pvp"><div class="kne-ph">${ic('eye')} Так увидит ${who('n')} <small>меняется сразу, пока вы пишете</small></div>
        <div class="fz-nview kne-view" id="kne-pv"><div class="fz-nmain">
          <div class="fz-nhead"><span class="fz-n">${knHead()}</span><h1 id="kne-ptitle">${esc(E.title || 'Без названия')}</h1></div>
          ${knVideoHtml(E.video)}${KN_LEGEND}
          <article class="fz-note" id="kne-body"></article></div></div></section>
    </div></div>`;
  setTimeout(knWyInit);   // оболочка кабинета (tShell) пересоздаёт разметку - готовим поле уже после неё
}
const knHead = () => KNE.over ? `${esc(knPlace(KNE.over))} · ${ic('notebook-pen')} дополнен преподавателем` : `${ic('notebook-pen')} От преподавателя · ${esc(knPlace(KNE.place))}`;
function knWyInit() {
  const w = $('#kne-wy'); if (!w) return;
  try { document.execCommand('defaultParagraphSeparator', false, 'p'); } catch (e) {}
  if (!w.textContent.trim() && !w.querySelector('figure,.tx')) w.innerHTML = '<p><br></p>';
  w.querySelectorAll('.tx, figure').forEach(knAtom);
  texRender(w); knVideoFill(ui.main); knLive();
}
const knAtom = el => { el.contentEditable = 'false'; el.classList.add('kn-atom'); };
/* ---------- готовый вид → разметка (для хранения, сети и файла) ---------- */
function knUntex(t) {   // убрать служебную окраску \htmlClass{fq|fc}{…} - её парсер добавит сам
  let s = String(t || ''), i;
  while ((i = s.search(/\\htmlClass\{f[qc]\}\{/)) >= 0) {
    const st = s.indexOf('{', s.indexOf('}', i) + 1); let d = 0, j = st;
    for (; j < s.length; j++) { if (s[j] === '{') d++; else if (s[j] === '}') { d--; if (!d) break; } }
    s = s.slice(0, i) + s.slice(st + 1, j) + s.slice(j + 1);
  }
  return s.trim();
}
function knInl(node) {
  let o = '';
  node.childNodes.forEach(c => {
    if (c.nodeType === 3) { o += c.nodeValue.replace(/ /g, ' ').replace(/\s*\n\s*/g, ' '); return; }
    if (c.nodeType !== 1) return;
    const tg = c.tagName, cl = c.classList, inner = () => knInl(c), wrap = (a, b) => { const t = inner(); return t.trim() ? a + t + b : t; };
    if (cl.contains('tx')) { o += '$' + knUntex(c.dataset.t) + '$'; return; }
    if (tg === 'BR') { o += ' '; return; }
    if (tg === 'B' || tg === 'STRONG') { const k = ['tm', 'lw', 'un'].find(x => cl.contains(x)); o += k ? wrap(`[[${k}:`, ']]') : wrap('**', '**'); return; }
    if (tg === 'SPAN' && cl.contains('wv')) { o += wrap('__', '__'); return; }
    if (tg === 'I' || tg === 'EM') { o += wrap('*', '*'); return; }
    o += inner();
  });
  return o;
}
function knSer(w) {
  const out = [], line = s => { s = s.replace(/[ \t]+/g, ' ').trim(); if (s) out.push(s); };
  const block = el => {
    if (el.nodeType === 3) { line(el.nodeValue); return; }
    if (el.nodeType !== 1) return;
    const tg = el.tagName, cl = el.classList;
    if (tg === 'H2' && cl.contains('les')) { const q = c => { const e = el.querySelector(c); return e ? knInl(e).trim() : ''; }, nn = q('.les-n').replace(/\D/g, '') || '1', lw = /^Урок/.test(q('.les-n')) ? 'Урок' : 'Занятие', mm = q('.les-t').replace(/\D/g, '') || '90', t = q('.les-h');
      if (t) out.push(`## ${lw} ${nn}. ${t} · ${mm} мин`); return; }
    if (cl.contains('tn')) { const r = []; [...el.children].forEach(c => { if (c.classList.contains('tn-h')) return; if (c.tagName === 'UL' || c.tagName === 'OL') [...c.children].forEach(li => { const t = knInl(li).trim(); if (t) r.push('>! - ' + t); }); else { const t = knInl(c).trim(); if (t) r.push('>! ' + t); } });
      if (r.length) out.push(r.join('\n')); return; }
    if (tg === 'H2' || tg === 'H3') { const t = knInl(el).trim(); if (t) out.push((tg === 'H2' ? '## ' : '### ') + t); return; }
    if (tg === 'FIGURE') { const c = el.querySelector('figcaption'); out.push(`![${c ? knInl(c).trim() : ''}](img:${el.dataset.key} "${el.dataset.pos || 'center'}")`); return; }
    if (cl.contains('tx') && cl.contains('d')) { out.push('$$' + knUntex(el.dataset.t) + '$$'); return; }
    if (cl.contains('nb')) { const t = [...el.querySelectorAll('p')].map(knInl).join(' ').trim() || knInl(el).trim(); if (t) out.push('> ' + t); return; }
    if (tg === 'BLOCKQUOTE') { const p = [...el.querySelectorAll('p')].map(knInl).join(' ').trim() || knInl(el).trim(), c = el.querySelector('cite'); if (p) out.push('>> ' + p + (c && c.textContent.trim() ? '\n>> - ' + knInl(c).trim() : '')); return; }
    if (tg === 'UL' || tg === 'OL') { const it = [...el.children].filter(x => x.tagName === 'LI').map(li => knInl(li).trim()).filter(Boolean); if (it.length) out.push(it.map((t, i) => (tg === 'OL' ? (i + 1) + '. ' : '- ') + t).join('\n')); return; }
    if (cl.contains('ntbl') || tg === 'TABLE') { const rows = [...el.querySelectorAll('tr')].map(tr => [...tr.children].map(td => knInl(td).trim().replace(/\|/g, '/')));
      if (rows.length) out.push(rows.map((r, i) => '| ' + r.join(' | ') + ' |' + (i === 0 ? '\n|' + r.map(() => '---').join('|') + '|' : '')).join('\n')); return; }
    if (tg === 'DIV' && el.querySelector('p,h2,h3,ul,ol,figure,.nb,blockquote,.ntbl,div')) { el.childNodes.forEach(block); return; }
    line(knInl(el));
  };
  w.childNodes.forEach(block);
  return out.join('\n\n');
}
/* ---------- оформление ---------- */
function knRange() { const s = getSelection(), w = $('#kne-wy'); if (!s.rangeCount || !w) return null; const r = s.getRangeAt(0); return w.contains(r.commonAncestorContainer) ? r : null; }
function knBlock(node) { const w = $('#kne-wy'); let n = node && node.nodeType === 3 ? node.parentNode : node; while (n && n.parentNode !== w) n = n.parentNode; return n && n !== w ? n : null; }
function knMark(k) {
  const r = knRange(); if (!r) return toast('Поставьте курсор в конспект и выделите текст.', 'bad');
  const sel = { tm: 'b.tm', lw: 'b.lw', un: 'b.un', wv: 'span.wv', it: 'i,em' }, w = $('#kne-wy');
  const up = n => { n = n.nodeType === 3 ? n.parentNode : n; return n; };
  if (k === 'clr') { let n = up(r.commonAncestorContainer); const hits = [];
    while (n && n !== w) { if (n.matches && n.matches('b.tm,b.lw,b.un,span.wv,i,em,b:not(.lb),strong')) hits.push(n); n = n.parentNode; }
    const f = r.cloneContents(); if (!hits.length && f.querySelector && f.querySelector('b,i,em,span.wv,strong')) { const t = document.createTextNode(r.toString()); r.deleteContents(); r.insertNode(t); }
    hits.forEach(h => h.replaceWith(...h.childNodes)); knDirty(); return; }
  const same = up(r.commonAncestorContainer).closest(sel[k]);
  if (same && w.contains(same)) { same.replaceWith(...same.childNodes); knDirty(); return; }
  if (r.collapsed) return toast('Выделите слово или фразу, затем нажмите кнопку.', 'bad');
  const el = document.createElement(k === 'wv' ? 'span' : k === 'it' ? 'i' : 'b'); if (k !== 'it') el.className = k;
  el.appendChild(r.extractContents()); el.querySelectorAll('b.tm,b.lw,b.un').forEach(x => x.replaceWith(...x.childNodes));
  r.insertNode(el); const s = getSelection(); s.removeAllRanges(); const nr = document.createRange(); nr.selectNodeContents(el); s.addRange(nr); knDirty();
}
function knSetBlock(k) {
  const r = knRange(); if (!r) return toast('Поставьте курсор в абзац, который нужно оформить.', 'bad');
  const b = knBlock(r.startContainer); if (!b || b.classList.contains('kn-atom')) return;
  if (k === 'ul' || k === 'ol') { document.execCommand(k === 'ul' ? 'insertUnorderedList' : 'insertOrderedList'); knDirty(); return; }
  if (b.tagName === 'UL' || b.tagName === 'OL') { document.execCommand(b.tagName === 'UL' ? 'insertUnorderedList' : 'insertOrderedList'); return knSetBlock(k); }
  // содержимое абзаца без подписи рамки «Определение.»
  const src = b.matches('.nb, blockquote') ? (b.querySelector('p') || b) : b, tmp = src.cloneNode(true); tmp.querySelectorAll('b.lb').forEach(x => x.remove());
  const html = tmp.innerHTML.replace(/^\s+/, '');
  let el;
  if (k === 'p' || k === 'h2' || k === 'h3') { el = document.createElement(k); el.innerHTML = html || '<br>'; }
  else if (KN_BOX[k]) { const [c, lab] = KN_BOX[k]; if (b.matches('.nb.' + c)) { el = document.createElement('p'); el.innerHTML = html || '<br>'; } else { el = document.createElement('div'); el.className = 'nb ' + c; el.innerHTML = `<p><b class="lb">${lab}.</b> ${html || '<br>'}</p>`; } }
  else if (k === 'bq') { if (b.matches('blockquote')) { el = document.createElement('p'); el.innerHTML = html || '<br>'; } else { el = document.createElement('blockquote'); el.className = 'kn-q'; el.innerHTML = `<p>${html || 'Текст цитаты'}</p><cite>Автор</cite>`; } }
  if (!el) return; b.replaceWith(el);
  const s = getSelection(), nr = document.createRange(), t = el.querySelector('p') || el; nr.selectNodeContents(t); nr.collapse(false); s.removeAllRanges(); s.addRange(nr); knDirty();
}
function knTable() {
  const r = knRange(), b = r && knBlock(r.startContainer), w = $('#kne-wy');
  const t = document.createElement('div'); t.className = 'ntbl'; t.innerHTML = '<table><tr><th>Величина</th><th>Обозначение</th><th>Единица</th></tr><tr><td>Сила</td><td>F</td><td>Н</td></tr><tr><td><br></td><td><br></td><td><br></td></tr></table>';
  const p = document.createElement('p'); p.innerHTML = '<br>';
  if (b) b.after(t, p); else w.append(t, p); knDirty();
}
/* вид курсанта справа обновляется с каждой набранной буквой: разметка -> тот же разбор, что у курсанта.
   Готовые формулы берём из прошлого кадра (KaTeX заново считает только новые и изменённые) */
let KNRAF = 0;
function knDirty() { if (KNRAF) return; KNRAF = requestAnimationFrame(() => { KNRAF = 0; knLive(); }); }
function knLive() {
  const w = $('#kne-wy'), body = $('#kne-body'); if (!w || !KNE) return;
  KNE.md = knSer(w); if (!body) return;
  const cache = new Map(); body.querySelectorAll('.tx.ok').forEach(e => cache.set((e.classList.contains('d') ? 'd' : 'i') + e.dataset.t, e.innerHTML));
  body.innerHTML = nmdParse(KNE.md, 'p', KNE.imgs).html;
  body.querySelectorAll('.tx').forEach(e => { const h = cache.get((e.classList.contains('d') ? 'd' : 'i') + e.dataset.t); if (h != null) { e.innerHTML = h; e.classList.add('ok'); } });
  texRender(body);
  // держим в просмотре то место, которое сейчас пишется
  const r = knRange(), bl = r && knBlock(r.startContainer), i = bl ? [...w.children].indexOf(bl) : -1, pv = $('#kne-pv');
  const t = i >= 0 && body.children[Math.min(i, body.children.length - 1)];
  if (t && pv) { const pr = pv.getBoundingClientRect(), tr = t.getBoundingClientRect(); if (tr.top < pr.top + 40 || tr.bottom > pr.bottom - 20) pv.scrollTop += tr.top - pr.top - pv.clientHeight / 3; }
}

/* ---------- формула: поле MathLive (дроби, корни, индексы - как в тетради); без MathLive - запись LaTeX с просмотром ---------- */
const KN_FXK = [['\\frac{#@}{#?}', 'a/b', 'Дробь'], ['#@^{#?}', 'x²', 'Степень'], ['#@_{#?}', 'x₁', 'Индекс'], ['\\sqrt{#@}', '√', 'Корень'], ['\\vec{#@}', 'a→', 'Вектор'], ['\\Delta', 'Δ', 'Дельта'], ['\\cdot', '·', 'Умножить'], ['\\approx', '≈', 'Приближённо'],
  ['\\int_{#?}^{#?}#?\\,dx', '∫', 'Интеграл'], ['\\sum_{i=1}^{n}#?', 'Σ', 'Сумма'], ['\\begin{cases}#?\\\\#?\\end{cases}', '{', 'Система'], ['\\left(#@\\right)', '( )', 'Скобки'],
  ['\\alpha', 'α'], ['\\beta', 'β'], ['\\gamma', 'γ'], ['\\lambda', 'λ'], ['\\mu', 'μ'], ['\\rho', 'ρ'], ['\\varphi', 'φ'], ['\\omega', 'ω'], ['\\varepsilon', 'ε'], ['\\pi', 'π']];
// MathLive пишет «d» дифференциала и «e» своими командами - KaTeX их не знает
const knTexClean = t => String(t || '').replace(/\\differentialD/g, '\\mathrm{d}').replace(/\\exponentialE/g, '\\mathrm{e}').replace(/\\imaginaryI/g, 'i').replace(/\\mathrm\{d\}\s+/g, '\\mathrm{d}').trim();
const knFxVal = () => { const mf = $('#kn-fxmf'), ta = $('#kn-fxta'); return knTexClean((mf && ta && ta.hidden) ? mf.getValue('latex') : (ta || {}).value || ''); };
function knFormula(inline, atom) {
  const r = knRange(); KNSEL = r ? r.cloneRange() : null;
  const pre = atom ? knUntex(atom.dataset.t) : '';
  KNFX = { inline: atom ? !atom.classList.contains('d') : inline, atom };
  modal(atom ? 'Изменить формулу' : KNFX.inline ? 'Формула в строке' : 'Формула', `<div class="kn-fx">
      <div class="kn-fxk">${KN_FXK.map(([l, t, h]) => `<button data-t="kn-fxk" data-v="${esc(l)}" title="${h || t}">${esc(t)}</button>`).join('')}</div>
      <div id="kn-fxbox"><textarea id="kn-fxta" rows="3" placeholder="F = m a">${esc(pre)}</textarea></div>
      <div class="kn-fxpv"><div class="tx d" id="kn-fxpv"></div></div>
      <p class="mute small">Дробь: кнопка «a/b» или знак «/». Индекс - «_», степень - «^». Цвет искомой величины и постоянных подставится сам. Ctrl+Enter - вставить.</p>
      <div class="row">${atom ? `<button class="btn ghost" data-t="kn-fxdel">${ic('trash-2')} Удалить формулу</button><span class="sp"></span>` : ''}<button class="btn" data-t="kn-fxok">${ic('circle-check')} ${atom ? 'Готово' : 'Вставить'}</button></div></div>`);
  const ta2 = $('#kn-fxta'); const pv = () => { const p = $('#kn-fxpv'); if (!p) return; const n = p.cloneNode(false); n.dataset.t = nmdColorTex(knFxVal()); n.textContent = n.dataset.t; p.replaceWith(n); texRender(n.parentNode); };
  ta2.addEventListener('input', pv); pv();
  if (typeof mlLoad === 'function') mlLoad().then(ok => {
    if (!ok || !$('#kn-fxbox')) return;
    const mf = new MathfieldElement(); mf.id = 'kn-fxmf'; mf.className = 'kn-mf'; mf.setAttribute('math-virtual-keyboard-policy', 'manual');
    $('#kn-fxbox').prepend(mf); ta2.hidden = true; try { mf.setValue(pre); } catch (er) {}
    mf.addEventListener('input', () => { ta2.value = knTexClean(mf.getValue('latex')); pv(); }); setTimeout(() => mf.focus(), 60);
  });
  setTimeout(() => ta2.focus(), 30);
}
function knPlaceAt(el, block) {   // блок - после текущего абзаца (или в конец), строчный элемент - в позицию курсора
  const w = $('#kne-wy'), r = KNSEL && w.contains(KNSEL.startContainer) ? KNSEL : null;
  if (block) { const b = r && knBlock(r.startContainer); if (b) b.after(el); else w.append(el); if (!el.nextSibling) { const p = document.createElement('p'); p.innerHTML = '<br>'; el.after(p); } }
  else if (r) { r.collapse(false); r.insertNode(el); r.setStartAfter(el); } else { let p = w.lastElementChild; if (!p || p.classList.contains('kn-atom')) { p = document.createElement('p'); w.append(p); } p.append(el); }
}
function knFxInsert() {
  const tex = knFxVal(), F = KNFX; closeModal(); KNFX = null; if (!F || !tex) return;
  const el = document.createElement(F.inline ? 'span' : 'div'); el.className = 'tx' + (F.inline ? '' : ' d'); el.dataset.t = F.inline ? tex : nmdColorTex(tex); el.textContent = el.dataset.t; knAtom(el);
  if (F.atom && F.atom.isConnected) F.atom.replaceWith(el); else knPlaceAt(el, !F.inline);
  texRender($('#kne-wy')); knDirty();
}
/* ---------- картинка: файл, место (над абзацем / под абзацем / обтекание слева или справа), подпись ---------- */
const KN_POS = [['above', 'Над абзацем'], ['below', 'Под абзацем'], ['left', 'Слева, текст обтекает'], ['right', 'Справа, текст обтекает']];
function knImage(fig) {
  const r = knRange(); KNSEL = r ? r.cloneRange() : null;
  const n = $('#kne-wy').querySelectorAll('figure').length + (fig ? 0 : 1);
  const cap = fig ? (fig.querySelector('figcaption') || {}).textContent || '' : `Рисунок ${n}. `;
  const pos = fig ? (fig.dataset.pos === 'center' ? 'above' : fig.dataset.pos) : 'above';
  KNIM = { fig, data: '', key: fig ? fig.dataset.key : '' };
  modal(fig ? 'Картинка' : 'Вставить картинку', `<div class="kn-im">
      <div class="kn-imp" id="kn-imp">${fig ? `<img src="${esc(KNE.imgs[fig.dataset.key] || '')}" alt="">` : `<button class="btn line" data-t="kn-imfile">${ic('upload')} Выбрать картинку (PNG, JPG)</button>`}</div>
      ${fig ? `<button class="btn ghost" data-t="kn-imfile">${ic('upload')} Заменить файл</button>` : ''}
      <div class="field">Где разместить<div class="kn-impos">${KN_POS.map(([v, t]) => `<label><input type="radio" name="kn-pos" value="${v}" ${v === pos ? 'checked' : ''}><span class="kn-posi p-${v}"><i></i><i></i><i></i></span>${t}</label>`).join('')}</div></div>
      <label class="field">Подпись под картинкой<input id="kn-imcap" value="${esc(cap)}" placeholder="Рисунок 1. Схема установки" maxlength="200"></label>
      <div class="row">${fig ? `<button class="btn ghost" data-t="kn-imdel">${ic('trash-2')} Удалить картинку</button><span class="sp"></span>` : ''}<button class="btn" data-t="kn-imok">${ic('circle-check')} ${fig ? 'Готово' : 'Вставить'}</button></div></div>`);
}
function knImData(f, done) {   // крупные снимки уменьшаем до 1200 px: конспект уходит по сети и в файл
  const rd = new FileReader();
  rd.onload = () => { const im = new Image(); im.onload = () => {
      const k = Math.min(1, 1200 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
      const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height);
      done(/png|gif/.test(f.type) && f.size < 250000 && k === 1 ? String(rd.result) : c.toDataURL('image/jpeg', 0.85)); };
    im.onerror = () => toast('Не удалось открыть картинку.', 'bad'); im.src = String(rd.result); };
  rd.readAsDataURL(f);
}
function knImFile() {
  const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/png,image/jpeg,image/webp,image/gif,image/bmp'; i.id = 'kn-imin'; i.hidden = true;
  i.onchange = () => { const f = i.files && i.files[0]; i.remove(); if (!f || !KNIM) return; knImData(f, d => { KNIM.data = d; const p = $('#kn-imp'); if (p) p.innerHTML = `<img src="${d}" alt="">`; }); };
  document.body.append(i); i.click();
}
function knImOk() {
  const M = KNIM; if (!M) return; const pos = (document.querySelector('input[name="kn-pos"]:checked') || {}).value || 'above', cap = ($('#kn-imcap') || {}).value || '';
  if (!M.fig && !M.data) return toast('Выберите картинку.', 'bad');
  let key = M.key; if (M.data) { key = 'i' + knId(); KNE.imgs = KNE.imgs || {}; KNE.imgs[key] = M.data; }
  const fpos = pos === 'left' || pos === 'right' ? pos : 'center';
  const el = document.createElement('figure'); el.className = 'kn-fig ' + fpos; el.dataset.key = key; el.dataset.pos = fpos;
  el.innerHTML = `<img src="${esc(KNE.imgs[key])}" alt="">${cap.trim() ? `<figcaption>${esc(cap.trim())}</figcaption>` : ''}`; knAtom(el);
  closeModal(); KNIM = null;
  const w = $('#kne-wy'), r = KNSEL && w.contains(KNSEL.startContainer) ? KNSEL : null;
  if (M.fig && M.fig.isConnected) {   // правка: место меняем относительно соседнего абзаца
    if (pos === 'below' && M.fig.nextElementSibling && M.fig.nextElementSibling.tagName !== 'FIGURE') { const nb = M.fig.nextElementSibling; M.fig.remove(); nb.after(el); }
    else M.fig.replaceWith(el);
  } else { const b = r && knBlock(r.startContainer); if (!b) w.append(el); else if (pos === 'below') b.after(el); else b.before(el); }
  if (!el.nextElementSibling) { const p = document.createElement('p'); p.innerHTML = '<br>'; el.after(p); }
  knDirty();
}
/* ---------- видео: только если преподаватель сам его добавил ---------- */
function knVideoPick() {
  knKeep(); const T = knTopics().filter(n => n.video);
  modal('Видео к конспекту', `<div class="kn-vp"><p class="mute">Видео показывается вверху конспекта в рамке-доске, как у встроенных видеоуроков.</p>
      <div class="kn-vg"><b>Видеоурок курса</b>${T.map(n => `<button class="btn line ${KNE.video && KNE.video.k === 'course' && KNE.video.id === n.id ? 'on' : ''}" data-t="kn-vcourse" data-v="${n.id}">${ic('video')} ${esc((n.kind === 'topic' ? 'Тема ' : 'ЛР ') + n.n + '. ' + n.title)}</button>`).join('') || '<span class="mute">В этой сборке видеоуроков нет.</span>'}</div>
      <div class="kn-vg"><b>Своё видео</b><button class="btn" data-t="kn-vfile">${ic('upload')} Выбрать файл (MP4, WebM)</button><span class="mute small">Своё видео хранится на этом компьютере и показывается здесь. ${who('dp', 1)} по сети и файлом уходит текст конспекта с картинками; видеоурок курса у них есть свой.</span></div></div>`);
}
function knVideoFile() {
  const i = document.createElement('input'); i.type = 'file'; i.accept = 'video/mp4,video/webm,video/ogg';
  i.onchange = async () => { const f = i.files && i.files[0]; if (!f) return;
    if (f.size > 1.5e9) return toast('Файл больше 1,5 ГБ - сожмите видео и попробуйте снова.', 'bad');
    toast('Сохраняю видео…'); const key = 'v' + knId();
    if (!(await knVidPut(key, f))) return toast('Не удалось сохранить видео на этом компьютере.', 'bad');
    KNE.video = { k: 'file', key, name: f.name }; closeModal(); render(); toast(`${ic('circle-check')} Видео добавлено`); };
  i.click();
}
/* перед перерисовкой экрана - забрать набранное из поля */
function knKeep() { const w = $('#kne-wy'), t = $('#kne-title'); if (w && KNE) KNE.md = knSer(w); if (t && KNE) KNE.title = t.value; }
function knCourse(nid) {
  const o = knOwn().find(x => x.over === nid); if (o) { KNE = JSON.parse(JSON.stringify(o)); KNE.imgs = KNE.imgs || {}; render(); ui.main.scrollTop = 0; return; }
  const x = knTopics().find(n => n.id === nid); if (!x) return;
  knMdLoad().then(M => { const md = String(M[nid] || '').replace(/^# .*\n+/, '');
    if (!md.trim()) return toast('Исходный текст этого конспекта не найден в сборке.', 'bad');
    KNE = { id: 'o-' + nid, over: nid, title: x.title, place: nid, md, video: x.video ? { k: 'course', id: nid } : null, imgs: {}, pub: true, _new: true }; render(); ui.main.scrollTop = 0; });
}
document.addEventListener('click', e => {
  if (SCREEN !== 'teacher') return;
  const at = KNE && e.target.closest && e.target.closest('#kne-wy .kn-atom');
  if (at) { e.preventDefault(); if (at.tagName === 'FIGURE') knImage(at); else knFormula(false, at); return; }
  const b = e.target.closest && e.target.closest('[data-t^="kn-"]'); if (!b) return; const d = b.dataset;
  switch (d.t) {
    case 'kn-new': KNE = knNew(); render(); ui.main.scrollTop = 0; break;
    case 'kn-edit': { const x = knOwn().find(q => q.id === d.v); if (!x) break; KNE = JSON.parse(JSON.stringify(x)); KNE.imgs = KNE.imgs || {}; render(); ui.main.scrollTop = 0; break; }
    case 'kn-course': knCourse(d.v); break;
    case 'kn-view': KNV = d.v; render(); ui.main.scrollTop = 0; break;
    case 'kn-back': KNV = ''; render(); ui.main.scrollTop = 0; break;
    case 'kn-go': { const el = document.getElementById(d.v); if (el) el.scrollIntoView({ block: 'start', behavior: 'smooth' }); break; }
    case 'kn-orig': { const o = knOwn().find(q => q.over === d.v); if (!o) break; fzAsk(who('np', 1) + ' снова увидят исходный конспект курса, правка удалится.', () => { knSaveOwn(knOwn().filter(q => q.id !== o.id)); knDelNet(o.id); render(); }, { title: 'Вернуть исходный конспект?', yes: 'Вернуть' }); break; }
    case 'kn-dup': { const A = knOwn(), x = A.find(q => q.id === d.v); if (!x) break; const c = JSON.parse(JSON.stringify(x)); c.id = knId(); c.title = (c.title || '') + ' (копия)'; c.pub = false; c.at = new Date().toISOString(); A.push(c); knSaveOwn(A); render(); break; }
    case 'kn-del': { const x = knOwn().find(q => q.id === d.v); if (!x) break; fzAsk(`Конспект «${esc(x.title || 'без названия')}» пропадёт и у ${who('gp')} в сети ${orgW('g')}.`, () => { knSaveOwn(knOwn().filter(q => q.id !== x.id)); knDelNet(x.id); render(); }, { title: 'Удалить конспект?', yes: 'Удалить', danger: true }); break; }
    case 'kn-pub': { const A = knOwn(), x = A.find(q => q.id === d.v); if (!x) break; x.pub = x.pub === false; x.at = new Date().toISOString(); knSaveOwn(A); render(); toast(x.pub ? 'Опубликован - ' + who('np') + ' увидят его в «Конспектах».' : 'Скрыт от ' + who('gp') + '.'); break; }
    case 'kn-cancel': KNE = null; render(); break;
    case 'kn-save': { knKeep(); const E = KNE;
      if (!E.title.trim()) { toast('Впишите название конспекта.', 'bad'); $('#kne-title').focus(); break; }
      if (!E.md.trim()) { toast('Конспект пустой.', 'bad'); break; }
      const { _new, ...x } = E; x.title = x.title.trim(); x.at = new Date().toISOString();
      x.imgs = {}; Object.keys(E.imgs || {}).forEach(k => { if (E.md.includes('img:' + k)) x.imgs[k] = E.imgs[k]; });   // лишние картинки не храним
      x.by = typeof netMe === 'function' && netMe() ? netMe().fio : (lsGet('fz-net-tname', '') || 'Преподаватель');
      const A = knOwn(), i = A.findIndex(q => q.id === x.id); if (i >= 0) A[i] = x; else A.push(x); knSaveOwn(A);
      KNE = null; render(); toast(`${ic('circle-check')} Конспект «${esc(x.title)}» сохранён${x.pub !== false ? ' и опубликован' : ''}`); break; }
    case 'kn-fmt': { const k = d.v;
      if (k === 'fx' || k === 'fxi') knFormula(k === 'fxi');
      else if (k === 'img') knImage();
      else if (k === 'tbl') knTable();
      else if (['tm', 'lw', 'un', 'wv', 'it', 'clr'].includes(k)) knMark(k);
      else knSetBlock(k);
      break; }
    case 'kn-fxk': { const mf = $('#kn-fxmf'); if (mf && $('#kn-fxta').hidden) { mf.executeCommand(['insert', d.v, { selectionMode: 'placeholder' }]); mf.focus(); } else { const t = $('#kn-fxta'); const ins = d.v.replace(/#@|#\?/g, ''); t.setRangeText(ins, t.selectionStart, t.selectionEnd, 'end'); t.dispatchEvent(new Event('input')); t.focus(); } break; }
    case 'kn-fxok': knFxInsert(); break;
    case 'kn-fxdel': { const F = KNFX; closeModal(); KNFX = null; if (F && F.atom) { F.atom.remove(); knDirty(); } break; }
    case 'kn-imfile': knImFile(); break;
    case 'kn-imok': knImOk(); break;
    case 'kn-imdel': { const M = KNIM; closeModal(); KNIM = null; if (M && M.fig) { M.fig.remove(); knDirty(); } break; }
    case 'kn-video': knVideoPick(); break;
    case 'kn-novideo': knKeep(); KNE.video = null; render(); break;
    case 'kn-vcourse': KNE.video = { k: 'course', id: d.v }; closeModal(); render(); break;
    case 'kn-vfile': knVideoFile(); break;
    case 'kn-load': pickFiles('knotes'); break;
    case 'kn-export': { const A = knOwn(); if (!A.length) break; saveFile(`Конспекты_преподавателя_${new Date().toLocaleDateString('ru-RU').replace(/\./g, '-')}.lw3`, knPack(A), 'lw3', 'Файл конспектов'); break; }
  }
}, true);
// кнопки панели не забирают курсор из конспекта - выделение остаётся на месте
document.addEventListener('mousedown', e => { if (SCREEN === 'teacher' && KNE && e.target.closest && e.target.closest('.kne-tb .kne-b')) e.preventDefault(); }, true);
document.addEventListener('input', e => {
  if (SCREEN !== 'teacher' || !KNE) return; const t = e.target;
  if (t.id === 'kne-wy') knDirty();
  else if (t.id === 'kne-title') { KNE.title = t.value; const h = $('#kne-ptitle'); if (h) h.textContent = t.value || 'Без названия'; }
});
document.addEventListener('change', e => {
  if (SCREEN !== 'teacher' || !KNE || e.target.id !== 'kne-place') return;
  KNE.place = e.target.value; const s = $('.kne-view .fz-n'); if (s) s.innerHTML = knHead();   // видео само не подставляется - только если преподаватель добавит его
});
// вставка из буфера - только текст (чужое оформление и стили не тянем)
document.addEventListener('paste', e => {
  if (SCREEN !== 'teacher' || !KNE || !(e.target.closest && e.target.closest('#kne-wy'))) return;
  e.preventDefault(); const t = (e.clipboardData || window.clipboardData).getData('text/plain'); document.execCommand('insertText', false, t.replace(/\r/g, ''));
}, true);
// Ctrl+B / Ctrl+I - термин и курсив; Ctrl+Enter в окне формулы - вставить
document.addEventListener('keydown', e => {
  if (SCREEN !== 'teacher' || !KNE) return;
  if (e.target && e.target.closest && e.target.closest('#kne-wy') && (e.ctrlKey || e.metaKey) && !e.shiftKey && (e.code === 'KeyB' || e.code === 'KeyI')) { e.preventDefault(); e.stopPropagation(); knMark(e.code === 'KeyB' ? 'tm' : 'it'); }
  if (KNFX && e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); knFxInsert(); }
}, true);
