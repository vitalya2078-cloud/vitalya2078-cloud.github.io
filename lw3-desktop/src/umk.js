/* =====================================================================
   «Физпрактикум» · кабинет преподавателя: УМК дисциплины.
   Документы учебно-методического комплекса собираются из содержания программы:
   методические указания к 14 ЛР (конспект работы + вопросы допуска и защиты), перечень вопросов к экзамену
   (по 9 темам, преподаватель правит), экзаменационные билеты (теория + задача сборника), методические
   рекомендации преподавателю (umk/metod.md), глоссарий (понятия Помощника). Данные вуза для титульных листов
   преподаватель вводит один раз. Каждый документ: просмотр, Word (.docx по ГОСТ, umk-docx.js), PDF, печать.
   Рабочая программа, ФОС, практические занятия и образцы решений - в umk2.js, календарно-тематический план - в plan-edit.js.
   Тире в документах - длинное: в исходниках оно записано как — (сборка заменяет «—» на дефис для экрана).
   ===================================================================== */
const UK_KEY = 'lw3d-umk', UK_QKEY = 'lw3d-umk-q', UKD = '\u2014';
const UK_DEF = { min: 'Министерство обороны Российской Федерации', vuz: 'Черноморское высшее военно-морское училище имени П.С. Нахимова', kaf: 'Кафедра физики и общетехнических дисциплин', disc: 'Физика', spec: '', city: 'Севастополь', year: String(new Date().getFullYear()),
  author: '', pos: 'преподаватель кафедры физики и общетехнических дисциплин', head: 'Начальник кафедры физики и общетехнических дисциплин', lit: '', lit2: '', nT: 25, nQ: 2, task: 1, nTest: 0, seed: 1, prT: 0, prV: 1 };
const ukData = () => { const P = orgP(); return Object.assign({}, UK_DEF, { min: P.min, vuz: P.school, kaf: P.dept, city: P.city }, store.get(UK_KEY, {})); };   // реквизиты по умолчанию - из профиля заведения (TODO п. 117)
const ukSet = (k, v) => { const d = store.get(UK_KEY, {}); d[k] = v; store.set(UK_KEY, d); };
let UKDOC = '', UKLAB = 0, UKEDIT = false, UKSRC = null, UKKB = null;
const UK_DOCS = [
  ['labs', 'Методические указания к лабораторным работам', 'flask-conical', '14 работ: цель, оборудование, теория, порядок выполнения, обработка, вопросы допуска и защиты'],
  ['exq', 'Вопросы к экзамену', 'list-checks', 'По 9 темам курса, из конспектов. Можно править'],
  ['tickets', 'Экзаменационные билеты', 'graduation-cap', 'Теоретические вопросы из перечня и задача из сборника'],
  ['metod', 'Методические рекомендации преподавателю', 'notebook-pen', 'Принципы, проведение занятий, контроль, пример плана занятия'],
  ['gloss', 'Глоссарий', 'book-marked', 'Понятия, величины и законы курса с определениями']];
const UK_FIELDS = [['min', 'Ведомство'], ['vuz', 'Полное наименование вуза'], ['kaf', 'Кафедра'], ['disc', 'Дисциплина'], ['spec', 'Специальность (код и название)'], ['city', 'Город'], ['year', 'Год'],
  ['author', 'Составитель: звание, Фамилия И. О.'], ['pos', 'Должность составителя'], ['head', 'Кто подписывает билеты (должность)']];
/* список литературы: преподаватель правит в «УМК» → «Список литературы» (год, страницы, ЭБС - по фонду библиотеки училища) */
const UK_LIT = ['Трофимова Т. И. Курс физики : учебник для вузов. \u2014 М. : Академия, [год]. \u2014 [число] с.',
  'Савельев И. В. Курс общей физики : учебное пособие : в 3 т. \u2014 СПб. : Лань, [год].',
  'Детлаф А. А., Яворский Б. М. Курс физики : учебное пособие для втузов. \u2014 М. : Академия, [год]. \u2014 [число] с.'];
const UK_LIT2 = ['Чертов А. Г., Воробьёв А. А. Задачник по физике : учебное пособие для втузов. \u2014 М. : Физматлит, [год].',
  'Волькенштейн В. С. Сборник задач по общему курсу физики. \u2014 СПб. : Книжный мир, [год].',
  'Трофимова Т. И. Сборник задач по курсу физики с решениями : учебное пособие. \u2014 М. : Высшая школа, [год].',
  'Электронно-библиотечная система ' + orgW('g') + ': [название ЭБС, адрес в сети ' + orgW('g') + '].'];
const ukLines = s => String(s || '').split(/\r?\n/).map(x => x.replace(/^\s*\d+[.)]\s*/, '').trim()).filter(Boolean);
const ukLit = () => { const L = ukLines(ukData().lit); return L.length ? L : UK_LIT; };
const ukLit2 = () => { const L = ukLines(ukData().lit2); return L.length ? L : UK_LIT2; };
function ukLitModal() {
  const D = ukData(), ta = (id, v) => `<textarea class="inp uk-lta" id="${id}" rows="6">${esc(v.join('\n'))}</textarea>`;
  modal(`${ic('library')} Список литературы`, `<p class="mute small">По одному источнику в строке. Укажите год издания и число страниц по фонду библиотеки ${orgW('g')}: основная литература обычно не старше 5-10 лет; добавьте электронно-библиотечную систему. Список попадёт в рабочую программу, методические указания и ФОС.</p>
    <label class="field">Основная литература${ta('uk-lit', ukLit())}</label><label class="field">Дополнительная литература и ресурсы${ta('uk-lit2', ukLit2())}</label>`,
    `<button class="btn ghost" data-t="uk-litreset">Вернуть исходный</button><button class="btn" data-t="uk-litsave">${ic('check')} Сохранить</button>`);
}

async function ukLoad(need) {
  const P = [notesLoad()];
  if (need.includes('src') && !UKSRC) P.push(fetch('notes/umk.json').then(r => r.json()).then(j => { UKSRC = j; }).catch(() => { UKSRC = {}; }));
  if (need.includes('bank') && !BANK) P.push(bankLoad());
  if (need.includes('kb') && !UKKB) P.push(fetch('helper/kb.json').then(r => r.json()).then(j => { UKKB = j; }).catch(() => { UKKB = {}; }));
  await Promise.all(P);
}
const ukReady = need => NOTES && NOTES.byId && (!need.includes('src') || UKSRC) && (!need.includes('kb') || UKKB) && (!need.includes('bank') || BANK);
const UK_NEED = { labs: [], exq: [], tickets: [], metod: ['src'], gloss: ['kb'] };

/* ---------- текст: дефис между словами → тире, части абзаца ---------- */
const ukDash = s => String(s).replace(/(^|\s)-(?=\s|$)/g, `$1${UKD}`);
const ukPh = (s, d) => (String(s || '').trim() || `[${d}]`);
/* «текст $формула$ текст» → части абзаца */
function ukTexRuns(s, st = {}) {
  const out = []; String(s).split(/(\$[^$]+\$)/).forEach(x => { if (!x) return; if (/^\$[^$]+\$$/.test(x)) out.push({ m: x.slice(1, -1) }); else out.push(Object.assign({ t: ukDash(x) }, st)); });
  return out;
}

/* ---------- HTML конспекта → блоки документа ---------- */
function ukRuns(node, st = {}) {
  const out = [];
  node.childNodes.forEach(c => {
    if (c.nodeType === 3) { const t = c.nodeValue.replace(/\s+/g, ' '); if (t) out.push(Object.assign({ t: ukDash(t) }, st)); return; }
    if (c.nodeType !== 1) return;
    const tg = c.tagName;
    if (c.classList.contains('tx')) { out.push({ m: c.dataset.t || c.textContent }); return; }
    if (tg === 'BR') { out.push({ t: ' ' }); return; }
    if (tg === 'IMG' || tg === 'svg' || tg === 'BUTTON') return;
    out.push(...ukRuns(c, Object.assign({}, st, (tg === 'B' || tg === 'STRONG') && { b: 1 }, (tg === 'I' || tg === 'EM') && { i: 1 }, tg === 'SUB' && { sub: 1 }, tg === 'SUP' && { sup: 1 })));
  });
  return out;
}
const ukTrim = r => { while (r.length && r[0].t != null && !r[0].t.trim()) r.shift(); if (r.length && r[0].t != null) r[0] = Object.assign({}, r[0], { t: r[0].t.replace(/^\s+/, '') }); return r; };
function ukFromHtml(html, hShift = 0) {
  const root = document.createElement('div'); root.innerHTML = html; const B = [];
  const walk = el => el.childNodes.forEach(c => {
    if (c.nodeType !== 1) { if (c.nodeType === 3 && c.nodeValue.trim()) B.push({ k: 'p', r: [{ t: ukDash(c.nodeValue.trim()) }] }); return; }
    const tg = c.tagName;
    if (/^H[1-4]$/.test(tg)) { B.push({ k: 'h', l: Math.min(3, Math.max(2, +tg[1] + hShift)), r: ukTrim(ukRuns(c)) }); return; }
    if (tg === 'P') { const r = ukTrim(ukRuns(c)); if (r.length) B.push({ k: 'p', r }); return; }
    if (c.classList.contains('tx') && c.classList.contains('d')) { B.push({ k: 'm', tex: c.dataset.t || c.textContent }); return; }
    if (tg === 'UL' || tg === 'OL') { let k = 0; c.querySelectorAll(':scope > li').forEach(li => { k++; const sub = li.querySelector('ul,ol'); const cl = li.cloneNode(true); cl.querySelectorAll('ul,ol').forEach(x => x.remove()); B.push({ k: 'li', mk: tg === 'OL' ? k + ')' : '–', r: ukTrim(ukRuns(cl)) }); if (sub) walk({ childNodes: [sub] }); }); return; }
    if (tg === 'TABLE') { const rows = [...c.querySelectorAll('tr')].map(tr => [...tr.children].map(td => ukTrim(ukRuns(td)))); if (rows.length) B.push({ k: 'tbl', rows }); return; }
    if (tg === 'FIGURE') { const cap = c.querySelector('figcaption'); if (cap) B.push({ k: 'p', al: 'c', ni: 1, r: [{ t: '[Рисунок] ' + cap.textContent, i: 1 }] }); return; }
    if (tg === 'BLOCKQUOTE') { const r = ukTrim(ukRuns(c)); if (r.length) B.push({ k: 'p', r: r.map(x => x.t != null ? Object.assign({}, x, { i: 1 }) : x) }); return; }
    if (tg === 'IMG' || tg === 'VIDEO' || tg === 'BUTTON') return;
    walk(c);
  });
  walk(root); return B;
}

/* ---------- титульный лист ---------- */
function ukTitle(title, sub) {
  const D = ukData(), c = (t, o = {}) => Object.assign({ k: 'p', al: 'c', ni: 1, r: [{ t, b: o.b, sz: o.sz }] }, o);
  return [c(ukPh(D.min, 'ведомство').toUpperCase(), { b: 1 }), c(ukPh(D.vuz, 'наименование вуза'), { sb: 6 }), c(ukPh(D.kaf, 'кафедра'), { sb: 18 }),
    { k: 'p', r: [''], sb: 140 },
    c(title.toUpperCase(), { b: 1, sz: 16 }), ...(sub || []).map(s => c(s, { sb: 6 })),
    D.spec ? c(`для ${who('gp')}, обучающихся по специальности ${D.spec}`, { sb: 12 }) : null,
    { k: 'p', r: [''], sb: 110 },
    { k: 'p', al: 'l', ni: 1, li: 5103, r: [{ t: 'Составитель:' }] },
    { k: 'p', al: 'l', ni: 1, li: 5103, r: [{ t: ukPh(D.pos, 'должность') }] },
    { k: 'p', al: 'l', ni: 1, li: 5103, r: [{ t: ukPh(D.author, 'звание, Фамилия И. О.') }] },
    { k: 'p', r: [''], sb: 110 },
    c(`${ukPh(D.city, 'город')} ${ukPh(D.year, 'год')}`), { k: 'pb' }].filter(Boolean);
}
const ukDisc = () => `по дисциплине «${ukPh(ukData().disc, 'дисциплина')}»`;

/* ---------- 1. методические указания к ЛР ---------- */
const ukQText = x => (Array.isArray(x) ? x[0] : x && (x.q || x.t)) || String(x || '');
function ukLabBlocks(n) {
  const x = NOTES.byId['l' + n]; if (!x) return [];
  const N = typeof noteEff === 'function' ? noteEff(x) : x, L = LABS[n] || {};
  const B = [{ k: 'h', l: 1, pb: 1, r: [`Лабораторная работа № ${n}. ${N.title || labTitle(n)}`] }, ...ukFromHtml(N.html)];
  const qs = (t, list) => { if (!list || !list.length) return; B.push({ k: 'h', l: 2, r: [t] }); list.forEach((q, k) => B.push({ k: 'li', mk: (k + 1) + '.', r: ukTexRuns(ukQText(q)) })); };
  qs('Вопросы к допуску', L.admit); qs('Контрольные вопросы к защите', L.cq);
  return B;
}
function ukDocLabs() {
  const one = UKLAB > 0, ns = one ? [UKLAB] : labNums();
  const t = one ? ukTitle('Методические указания', [`к лабораторной работе № ${UKLAB}`, `«${(NOTES.byId['l' + UKLAB] || {}).title || labTitle(UKLAB)}»`, ukDisc()])
    : ukTitle('Методические указания', ['к выполнению лабораторных работ', ukDisc()]);
  const items = ns.map(n => `Лабораторная работа № ${n}. ${(NOTES.byId['l' + n] || {}).title || labTitle(n)}`);
  const B = [...t];
  if (!one) B.push({ k: 'p', al: 'c', ni: 1, b: 1, sa: 12, r: ['СОДЕРЖАНИЕ'] }, { k: 'toc', items: ['Введение', ...items, 'Список литературы'] },
    { k: 'h', l: 1, pb: 1, r: ['Введение'] },
    ...['Методические указания содержат описание лабораторных работ по дисциплине. Каждая работа выполняется в программном комплексе «Физпрактикум» на виртуальной установке или, при её наличии на кафедре, на реальной установке.',
      'Работа выполняется в следующем порядке: изучение теории и порядка выполнения по настоящим указаниям; допуск (ответы на вопросы о цели, методе и порядке выполнения); проведение измерений; обработка результатов; формулирование выводов; защита работы преподавателю.',
      `Все вычисления ${who('n')} выполняет самостоятельно: программа проверяет записанные значения, но не вычисляет их за ${who('g')}. Результаты работы сохраняются в файл, защищённый цифровой подписью, ${UKD} файл сдаётся преподавателю или сохраняется в общую папку учебного класса.`,
      'В конце описания каждой работы приведены вопросы для самоконтроля, вопросы к допуску и контрольные вопросы к защите.'].map(t => ({ k: 'p', r: [t] })));
  ns.forEach(n => B.push(...ukLabBlocks(n)));
  B.push({ k: 'h', l: 1, pb: 1, r: ['Список литературы'] }, ...ukLit().map((t, k) => ({ k: 'li', mk: (k + 1) + '.', r: [t] })));
  return { title: one ? `Методические указания к ЛР № ${UKLAB}` : 'Методические указания к лабораторным работам', file: one ? `Методические_указания_ЛР${UKLAB}` : 'Методические_указания_ЛР_1-14', B, toc: !one };
}

/* ---------- 2. вопросы к экзамену (по конспектам тем; преподаватель правит) ---------- */
const ukLow = s => (s.length > 1 && s[1] === s[1].toLowerCase() ? s[0].toLowerCase() + s.slice(1) : s);
function ukQDefault() {
  const out = [];
  const T = NOTES.notes.filter(x => x.kind === 'topic' && (typeof noteShown !== 'function' || noteShown(x)));
  (typeof noteOrder === 'function' ? noteOrder(T) : T).forEach(x => {
    out.push(`## ${typeof nKind === 'function' ? nKind(x) : 'Тема ' + x.n}. ${x.title}`);
    let cur = null; const flush = () => { if (cur) out.push(cur.h + (cur.s.length ? ': ' + cur.s.map(ukLow).join('; ') : '') + '.'); cur = null; };
    // конспект по занятиям (3.0): занятие - не вопрос, вопросы - его разделы (###), подпункты - ####; служебные разделы пропускаются
    const L = (x.secs || []).some(s => s.les), Q = L ? 3 : 2, skip = /^(Единицы измерения|Вопросы для самоконтроля|Типичные ошибки|Константы|Лабораторные работы раздела|Пример|Итог)/i;
    (x.secs || []).forEach(s => { if (s.l < Q) flush(); else if (s.l === Q) { flush(); if (!skip.test(s.h)) cur = { h: s.h, s: [] }; } else if (s.l === Q + 1 && cur) cur.s.push(s.h); });
    flush();
  });
  return out.join('\n');
}
const ukQText0 = () => store.get(UK_QKEY, '') || ukQDefault();
function ukQParse(txt) {
  const S = []; String(txt).split('\n').forEach(l => { const s = l.trim(); if (!s) return; if (/^##\s*/.test(s)) S.push({ t: s.replace(/^##\s*/, ''), q: [] }); else { if (!S.length) S.push({ t: '', q: [] }); S[S.length - 1].q.push(s.replace(/^\d+[.)]\s*/, '')); } });
  return S.filter(s => s.q.length);
}
function ukDocExq() {
  const S = ukQParse(ukQText0()); let k = 0;
  const B = [...ukTitle('Перечень вопросов к экзамену', [ukDisc()])];
  S.forEach((s, i) => { if (s.t) B.push({ k: 'h', l: 2, r: [s.t] }); s.q.forEach(q => B.push({ k: 'li', mk: (++k) + '.', r: ukTexRuns(q) })); });
  return { title: 'Вопросы к экзамену', file: 'Вопросы_к_экзамену', B, n: k };
}

/* ---------- 3. экзаменационные билеты ---------- */
function ukRnd(seed) { let s = 0; for (const ch of String(seed)) s = (s * 31 + ch.charCodeAt(0)) >>> 0; s = (s % 2147483646) + 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
const ukShuf = (a, r) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
function ukTickets() {
  const D = ukData(), S = ukQParse(ukQText0()), all = S.flatMap((s, si) => s.q.map(q => ({ q, si }))), r = ukRnd('umk-' + D.seed);
  const nT = Math.max(1, Math.min(60, +D.nT || 25)), nQ = Math.max(1, Math.min(3, +D.nQ || 2));
  let pool = []; const T = [];
  for (let i = 0; i < nT; i++) {
    const tk = [];
    for (let k = 0; k < nQ && all.length; k++) {
      if (!pool.length) pool = ukShuf(all, r);
      let j = pool.findIndex(x => !tk.some(y => y.si === x.si)); if (j < 0) j = 0;
      tk.push(pool.splice(j, 1)[0]);
    }
    T.push({ q: tk.sort((a, b) => a.si - b.si) });
  }
  if (+D.task && typeof tkAllTasks === 'function') {
    let tp = [];
    const tasks = tkAllTasks().filter(t => t && t.text);
    T.forEach((t, i) => {
      if (!tasks.length) return; if (!tp.length) tp = ukShuf(tasks, r);
      const Tk = tp.shift(); let txt = '';
      try { const el = document.createElement('div'); el.innerHTML = tkText(tkVariant(Tk, `umk-${D.seed}-${i}`)); txt = el.textContent; } catch (e) { txt = Tk.text; }
      t.task = txt.replace(/\s+/g, ' ').trim();
    });
  }
  // тестовая часть (umk2.js): задания из банка программы по кругу тем, без повторов, пока хватает банка
  const nX = Math.max(0, Math.min(10, +D.nTest || 0));
  if (nX && typeof ukBankTopic === 'function' && BANK) {
    const P = {}; for (let t = 1; t <= 9; t++) P[t] = ukShuf(ukBankTopic(t), r);
    let t0 = 0;
    T.forEach(t => { t.test = []; for (let k = 0; k < nX; k++) { for (let g = 0; g < 9; g++) { const tp = (t0++ % 9) + 1; if (!P[tp].length) P[tp] = ukShuf(ukBankTopic(tp), r); if (P[tp].length) { t.test.push(ukTestQ(P[tp].shift(), r)); break; } } } });
  }
  return T;
}
function ukDocTickets() {
  const D = ukData(), T = ukTickets(), B = [];
  const c = (t, o = {}) => Object.assign({ k: 'p', al: 'c', ni: 1, ls: 240, r: [{ t, b: o.b, sz: o.sz }] }, o);
  T.forEach((t, i) => {
    if (i && (i % 2 === 0 || +D.nTest)) B.push({ k: 'pb' });
    else if (i) B.push({ k: 'p', al: 'c', ni: 1, ls: 240, sb: 10, sa: 10, r: [{ t: '- - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -', sz: 10 }] });
    B.push(c(ukPh(D.vuz, 'наименование вуза'), { sz: 12 }), c(`${ukPh(D.kaf, 'кафедра')}. Дисциплина «${ukPh(D.disc, 'дисциплина')}»`, { sz: 12 }),
      c(`ЭКЗАМЕНАЦИОННЫЙ БИЛЕТ № ${i + 1}`, { b: 1, sb: 8, sa: 6 }));
    t.q.forEach((q, k) => B.push({ k: 'li', ls: 240, mk: (k + 1) + '.', r: ukTexRuns(q.q) }));
    if (t.task) B.push({ k: 'li', ls: 240, mk: (t.q.length + 1) + '.', r: [{ t: 'Задача. ', b: 1 }, { t: ukDash(t.task) }] });
    if (t.test && t.test.length) { B.push({ k: 'p', ni: 1, ls: 240, sb: 6, r: [{ t: 'Тестовая часть', b: 1 }, { t: ' (выберите один ответ)' }] }); t.test.forEach((q, k) => B.push(...ukTestBlocks(q, k + 1))); }
    B.push({ k: 'p', al: 'l', ni: 1, ls: 240, sb: 10, tabs: [['left', 5670]], r: [`${ukPh(D.head, 'должность')}\t____________________`] });
  });
  if (T.some(t => t.test && t.test.length)) {   // ключ к тестовой части - отдельным листом для преподавателя
    B.push({ k: 'pb' }, { k: 'h', l: 2, r: ['Ключ к тестовой части (для преподавателя)'] },
      { k: 'tbl', w: [14, 86], rows: [['Билет', 'Ответы'], ...T.map((t, i) => [String(i + 1), (t.test || []).map((q, k) => `${k + 1} ${UKD} ${UK_ABC[q.k]}`).join(', ')])] });
  }
  return { title: 'Экзаменационные билеты', file: `Экзаменационные_билеты_${T.length}`, B, num: false, n: T.length };
}

/* ---------- 4. методические рекомендации преподавателю ---------- */
function ukDocMetod() {
  const md = orgTxt((UKSRC && UKSRC.metod) || ''), html = typeof nmdParse === 'function' ? nmdParse(md, 'umk').html : '';
  const B = [...ukTitle('Методические рекомендации преподавателю', ['по применению программного комплекса «Физпрактикум»', `в обучении дисциплине «${ukPh(ukData().disc, 'дисциплина')}»`]), ...ukFromHtml(html)];
  return { title: 'Методические рекомендации преподавателю', file: 'Методические_рекомендации_преподавателю', B };
}

/* ---------- 5. глоссарий (понятия Помощника по темам курса и работам) ---------- */
const UK_COURSE = /^(t[1-9]|l(1[0-4]|[1-9]))$/;
const UK_ABBR = /(^|[\s(«-])(мкт|кпд|эдс|аэс|аэу|рбмк|ввэр|гэс|тэц|лэп|си|ик|уф|днк|пп|мэв|кэв|эв)(?=$|[\s),.»-])/gi;
function ukGloss() {
  const K = UKKB || {}, seen = new Set(), E = [], norm = s => s.toLowerCase().replace(/ё/g, 'е');
  // определение без повтора термина в начале: «Ампер - единица силы тока…» → «единица силы тока…»
  const cut = (d, ns) => { for (const n of ns) { const m = d.match(new RegExp('^' + n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?:\\s*[-:\u2014]\\s+|\\s+(?=\\$))', 'i')); if (m) { const r = d.slice(m[0].length); return r[0] === '$' ? r : ukLow(r); } } return d; };
  ['q', 'law', 'term'].forEach(kind => (K[kind] || []).forEach(x => {
    if (!x.n || !x.n.length || !(x.t || []).some(t => UK_COURSE.test(t))) return;
    const D = (x.d || []).filter(Boolean); if (!D.length) return;
    let n = x.n[0]; const hy = x.n.find(v => v.includes('-') && norm(v.replace(/-/g, ' ')) === norm(n)); if (hy) n = hy;
    // ключи поиска Помощника - не термины: «обозначение», «… формула», прилагательное без слова
    if (/^(обозначение|изменение величины)$|\sформула$|^(в|на|по|при)\s/i.test(n) || /^[а-яё]+(ая|ые|ый|яя|ские|ные|ное|ский|ной)(\s*\(.*\))?$/i.test(n)) return;
    let d = cut(D[0], [n, ...x.n]);
    if (x.auto && d === D[0]) return; // выдержка из конспекта - только если это определение самого термина («Замкнутая система - система…»)
    if (d.length < 40 && D[1]) d += ' ' + D[1];
    { let o = 0; d = d.replace(/[()]/g, c => (c === '(' ? (o++, c) : o ? (o--, c) : '')); } // лишняя «)» из выдержки конспекта
    if (d.length < 25) return;
    const name = (n[0].toUpperCase() + n.slice(1)).replace(UK_ABBR, (a, p, w) => p + w.toUpperCase()), key = norm(name);
    if (seen.has(key)) return; seen.add(key);
    E.push({ name, d, sym: kind === 'q' ? (x.sym || [])[0] : '', u: kind === 'q' ? x.u : '' });
  }));
  return E.sort((a, b) => a.name.localeCompare(b.name, 'ru'));
}
// «м^(-3/2)», «с^-1» → степень
const ukUnit = u => String(u).split(/\^\(?([-\u2212]?[\d/.]+)\)?/).map((t, i) => (i % 2 ? { t: t.replace('-', '\u2212'), sup: 1 } : t ? { t } : null)).filter(Boolean);
function ukDocGloss() {
  const E = ukGloss(), B = [...ukTitle('Глоссарий', [ukDisc()])];
  B.push({ k: 'p', r: [`Глоссарий содержит основные понятия, физические величины и законы курса (${E.length}) с краткими определениями. Для величин в скобках указаны обозначение и единица в СИ.`] });
  let L = '';
  E.forEach(e => {
    const l = e.name[0].toUpperCase(); if (l !== L) { L = l; B.push({ k: 'h', l: 2, r: [l] }); }
    const U = e.u ? ukUnit(e.u) : [], meta = e.sym ? [{ t: ' (' }, { m: e.sym }, ...(U.length ? [{ t: ', ' }, ...U] : []), { t: ')' }] : U.length ? [{ t: ' (' }, ...U, { t: ')' }] : [];
    B.push({ k: 'p', r: [{ t: e.name, b: 1 }, ...meta, { t: ` ${UKD} ` }, ...ukTexRuns(e.d)] });
  });
  return { title: 'Глоссарий', file: 'Глоссарий', B, n: E.length };
}
const UK_GEN = { labs: ukDocLabs, exq: ukDocExq, tickets: ukDocTickets, metod: ukDocMetod, gloss: ukDocGloss };

/* ---------- блоки → HTML (просмотр, печать, PDF) ---------- */
function ukRunsHtml(r) {
  return (Array.isArray(r) ? r : [r]).map(x => {
    if (x == null) return ''; if (typeof x === 'string') return esc(x).replace(/\t/g, '<span class="tab"></span>');
    if (x.m != null) return `<span class="tx" data-t="${esc(x.m).replace(/"/g, '&quot;')}">${esc(x.m)}</span>`;
    let h = esc(x.t).replace(/\t/g, '<span class="tab"></span>'); if (x.sub) h = `<sub>${h}</sub>`; if (x.sup) h = `<sup>${h}</sup>`; if (x.i) h = `<i>${h}</i>`; if (x.b) h = `<b>${h}</b>`;
    return x.sz ? `<span style="font-size:${x.sz / 14}em">${h}</span>` : h;
  }).join('');
}
function ukHtml(B) {
  return B.map(b => {
    switch (b.k) {
      case 'h': return `<h${b.l} class="${b.pb ? 'pb' : ''}">${ukRunsHtml(b.r)}</h${b.l}>`;
      case 'p': return `<p class="${b.al || 'j'}${b.ni ? ' ni' : ''}${b.b ? ' b' : ''}" style="${b.sb ? `margin-top:${b.sb}pt;` : ''}${b.sa ? `margin-bottom:${b.sa}pt;` : ''}${b.li ? `margin-left:${(b.li / 567).toFixed(2)}cm;` : ''}${b.ls === 240 ? 'line-height:1.2;' : ''}">${ukRunsHtml(b.r) || '&nbsp;'}</p>`;
      case 'li': return `<p class="li"${b.ls === 240 ? ' style="line-height:1.2"' : ''}>${esc(b.mk || '–')} ${ukRunsHtml(b.r)}</p>`;
      case 'm': return `<div class="tx d" data-t="${esc(b.tex).replace(/"/g, '&quot;')}">${esc(b.tex)}</div>`;
      case 'tbl': return `<table>${b.rows.map((r, i) => `<tr>${r.map(c => i ? `<td>${ukRunsHtml(c)}</td>` : `<th>${ukRunsHtml(c)}</th>`).join('')}</tr>`).join('')}</table>`;
      case 'pb': return '<div class="pbk"></div>';
      case 'toc': return `<div class="toc">${(b.items || []).map(t => `<p class="ni l">${esc(t)}</p>`).join('')}</div>`;
    }
    return '';
  }).join('');
}

/* ---------- сохранение ---------- */
async function ukSaveDocx(doc) {
  const name = doc.file + '.docx', bin = dxDocx(doc.B, { title: doc.title, first: doc.num !== false, num: doc.num !== false, toc: doc.toc });
  if (IS_TAURI) {
    if (!(await stCanBin())) { toast('Эта версия программы не умеет сохранять файлы Word. Сохраните PDF или обновите программу.', 'bad'); return; }
    let b = ''; for (let i = 0; i < bin.length; i += 0x8000) b += String.fromCharCode.apply(null, bin.subarray(i, i + 0x8000));
    try { const p = await window.__TAURI__.core.invoke('save_file', { name, contents: btoa(b), b64: true, ext: 'docx', label: 'Документ Word' }); if (p) toast(`${ic('circle-check')} Сохранено: ${esc(p)}`); } catch (e) { toast('Не удалось сохранить файл: ' + esc(String(e)), 'bad'); }
    return;
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([bin], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' })); a.download = name;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 30000); toast(`${ic('circle-check')} Файл «${esc(name)}» сохранён в загрузки`);
}
async function ukToPrint(doc) {
  const pr = $('#printroot'); pr.innerHTML = `<style>@page{size:A4; margin:20mm 15mm 20mm 30mm}</style><div class="uk-paper uk-print">${ukHtml(doc.B)}</div>`;
  await texRender(pr);
}

/* ---------- экраны ---------- */
function ukDocNow() { const f = UK_GEN[UKDOC]; return f ? f() : null; }
function vTeacherUmk() {
  const need = UKDOC ? UK_NEED[UKDOC] || [] : [];
  if (!ukReady(need)) { ukLoad(need).then(() => { if (SCREEN === 'teacher' && TLAB === 'umk') render(); }); ui.main.innerHTML = '<div class="head"><div><h1>УМК дисциплины</h1><p class="mute">Загрузка…</p></div></div>'; return; }
  if (UKDOC) return vUkDoc();
  const D = ukData();
  ui.main.innerHTML = `<div class="head"><div><h1>УМК дисциплины</h1><p class="mute">Документы учебно-методического комплекса из содержания программы. В Word их можно доработать под формы вуза.</p></div></div>
    <div class="uk-grid"><section class="fz-tile uk-form"><h2>${ic('school')} Данные для титульных листов</h2>
      <div class="uk-fields">${UK_FIELDS.map(([k, t]) => `<label class="${k === 'vuz' || k === 'min' || k === 'spec' ? 'w' : ''}"><span>${t}</span><input class="inp" data-uk="${k}" value="${esc(D[k] || '')}" placeholder="${k === 'vuz' ? 'Например: Черноморское высшее военно-морское училище' : ''}" autocomplete="off"></label>`).join('')}</div>
      <div class="uk-foot"><p class="mute small" title="Пустые поля в документах показаны в квадратных скобках">Сохраняется само. Пустое - в [скобках].</p><button class="btn line" data-t="uk-lit">${ic('library')} Список литературы</button></div></section>
      <section class="fz-tile uk-docs"><h2>${ic('library')} Документы</h2>${UK_DOCS.map(([k, t, i, d]) => `<div class="uk-doc"><span class="uk-di">${ic(i)}</span><span class="uk-dt" title="${esc(t + ': ' + d)}"><b>${t}</b><small>${d}</small></span>
        <span class="uk-da"><button class="btn line uk-eye" data-t="uk-open" data-v="${k}" title="Открыть">${ic('eye')}</button><button class="btn line" data-t="uk-word" data-v="${k}" title="Сохранить файл Word (.docx)">${ic('file-text')} Word</button></span></div>`).join('')}</section></div>`;
}
function vUkDoc() {
  const doc = ukDocNow(), D = ukData(), t = UK_DOCS.find(x => x[0] === UKDOC);
  let bar = '';
  if (UKDOC === 'labs') bar = `<div class="uk-chips"><button class="${UKLAB ? '' : 'on'}" data-t="uk-lab" data-v="0">Все работы</button>${labNums().map(n => `<button class="${UKLAB === n ? 'on' : ''}" data-t="uk-lab" data-v="${n}">ЛР ${n}</button>`).join('')}</div>`;
  if (UKDOC === 'tickets') bar = `<div class="uk-set"><label>Билетов <input class="inp" type="number" min="1" max="60" data-uk-t="nT" value="${D.nT}"></label><label>Вопросов по теории <select class="inp" data-uk-t="nQ">${[1, 2, 3].map(v => `<option ${+D.nQ === v ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
      <label class="chk"><input type="checkbox" data-uk-t="task" ${+D.task ? 'checked' : ''}> Задача из сборника</label><label>Тестовая часть <select class="inp" data-uk-t="nTest">${[0, 3, 5, 10].map(v => `<option value="${v}" ${+D.nTest === v ? 'selected' : ''}>${v ? v + ' заданий' : 'нет'}</option>`).join('')}</select></label><button class="btn line" data-t="uk-shuffle">${ic('repeat')} Другой набор</button><span class="mute small">Вопросы в билете — из разных тем; перечень берётся из «Вопросов к экзамену».</span></div>`;
  if (UKDOC === 'exq') bar = UKEDIT ? `<div class="uk-set"><span class="mute small">Строка «## …» — тема, остальные строки — вопросы. По этому перечню составляются билеты.</span><span class="sp"></span><button class="btn ghost" data-t="uk-qreset">${ic('rotate-ccw')} Исходный перечень</button><button class="btn line" data-t="uk-qcancel">Отмена</button><button class="btn" data-t="uk-qsave">${ic('check')} Сохранить</button></div>`
    : `<div class="uk-set"><span class="mute small">${doc.n} вопросов${store.get(UK_QKEY, '') ? ' · изменён преподавателем' : ' · составлен по конспектам тем'}.</span><span class="sp"></span><button class="btn line" data-t="uk-qedit">${ic('pencil')} Править перечень</button></div>`;
  if (UKDOC === 'prac' || UKDOC === 'pracs') bar = `<div class="uk-set"><label>Тема <select class="inp" data-uk-t="prT"><option value="0">Все 9 тем</option>${Array.from({ length: 9 }, (_, i) => `<option value="${i + 1}" ${+D.prT === i + 1 ? 'selected' : ''}>${i + 1}. ${esc(ukTopicT(i + 1))}</option>`).join('')}</select></label>
      <label>Вариант <input class="inp" type="number" min="1" max="30" data-uk-t="prV" value="${ukPrV()}"></label><span class="mute small">${UKDOC === 'pracs' ? 'Решения с теми же числами, что в указаниях с этим вариантом. ' + who('dp', 1) + ' не выдаётся.' : 'Для каждого варианта — свои числа в задачах; решения — в документе «Образцы решения задач».'}</span></div>`;
  if (UKDOC === 'fos') bar = `<div class="uk-set"><span class="mute small">Коды компетенций — в квадратных скобках, их вписывает кафедра. Другой набор тестовых заданий — кнопкой «Другой набор» в билетах.</span></div>`;
  if (UKDOC === 'rp') bar = `<div class="uk-set"><span class="mute small">Проект: часы — ${plLocal() ? 'по вашему плану занятий' : 'по порядку курса на 18 недель (составьте «План занятий», чтобы взять свои)'}; поля в квадратных скобках заполняет кафедра.</span></div>`;
  if (UKDOC === 'gloss') bar = `<div class="uk-set"><span class="mute small">${doc.n} понятий по 9 темам и 14 работам курса.</span></div>`;
  const body = UKDOC === 'exq' && UKEDIT ? `<textarea class="inp uk-ta" id="uk-qta" spellcheck="false">${esc(ukQText0())}</textarea>` : `<div class="uk-scroll"><div class="uk-paper">${ukHtml(doc.B)}</div></div>`;
  ui.main.innerHTML = `<div class="head uk-head"><button class="btn ghost" data-t="uk-back" title="К списку документов">${ic('chevron-left')}</button><div><span class="fz-n">УМК дисциплины</span><h1>${esc(doc.title || t[1])}</h1></div><div class="sp"></div>
      <button class="btn line" data-t="uk-print" title="Печать">${ic('printer')}</button><button class="btn line" data-t="uk-pdf">${ic('download')} PDF</button><button class="btn" data-t="uk-word" data-v="${UKDOC}">${ic('file-text')} Сохранить в Word</button></div>
    ${bar}${body}`;
  setTimeout(() => { const p = ui.main.querySelector('.uk-paper'); if (p) texRender(p); }, 0);   // vTeacher ещё обернёт страницу в оболочку кабинета
}
document.addEventListener('input', e => {
  const el = e.target; if (SCREEN !== 'teacher' || TLAB !== 'umk') return;
  if (el.dataset && el.dataset.uk) ukSet(el.dataset.uk, el.value);
});
document.addEventListener('change', e => {
  const el = e.target; if (SCREEN !== 'teacher' || TLAB !== 'umk' || !el.dataset || !el.dataset.ukT) return;
  const k = el.dataset.ukT; ukSet(k, el.type === 'checkbox' ? (el.checked ? 1 : 0) : k === 'nT' ? Math.max(1, Math.min(60, +el.value || 25)) : k === 'prV' ? Math.max(1, Math.min(30, +el.value || 1)) : +el.value); setTimeout(render, 0);
});
document.addEventListener('click', async e => {
  const b = e.target.closest && e.target.closest('[data-t^="uk-"]'); if (!b || SCREEN !== 'teacher') return;
  const a = b.dataset.t, v = b.dataset.v;
  if (a === 'uk-open') { UKDOC = v; UKEDIT = false; render(); ui.main.scrollTop = 0; }
  else if (a === 'uk-back') { UKDOC = ''; UKEDIT = false; render(); }
  else if (a === 'uk-lab') { UKLAB = +v; render(); }
  else if (a === 'uk-shuffle') { ukSet('seed', (+ukData().seed || 1) + 1); render(); }
  else if (a === 'uk-qedit') { UKEDIT = true; render(); }
  else if (a === 'uk-lit') ukLitModal();
  else if (a === 'uk-litsave') { ukSet('lit', ($('#uk-lit') || {}).value || ''); ukSet('lit2', ($('#uk-lit2') || {}).value || ''); $('#modal').hidden = true; toast(`${ic('circle-check')} Список литературы сохранён`); }
  else if (a === 'uk-litreset') { ukSet('lit', ''); ukSet('lit2', ''); $('#modal').hidden = true; toast('Вернул исходный список литературы'); }
  else if (a === 'uk-qcancel') { UKEDIT = false; render(); }
  else if (a === 'uk-qsave') { const ta = $('#uk-qta'); const txt = ta ? ta.value : ''; if (!ukQParse(txt).length) return toast('В перечне нет ни одного вопроса', 'bad'); store.set(UK_QKEY, txt.trim() === ukQDefault().trim() ? '' : txt); UKEDIT = false; render(); toast(`${ic('circle-check')} Перечень сохранён`); }
  else if (a === 'uk-qreset') fzAsk('Ваши правки перечня будут удалены.', () => { store.set(UK_QKEY, ''); UKEDIT = false; render(); }, { title: 'Вернуть исходный перечень?', yes: 'Вернуть', danger: true });
  else if (a === 'uk-word' || a === 'uk-pdf' || a === 'uk-print') {
    const k = v || UKDOC; if (!ukReady(UK_NEED[k] || [])) await ukLoad(UK_NEED[k] || []);
    const keep = UKDOC; UKDOC = k; const doc = ukDocNow(); UKDOC = keep; if (!doc) return;
    if (a === 'uk-word') return ukSaveDocx(doc);
    await ukToPrint(doc);
    if (a === 'uk-pdf') savePdf(doc.file + '.pdf'); else window.print();
  }
});
