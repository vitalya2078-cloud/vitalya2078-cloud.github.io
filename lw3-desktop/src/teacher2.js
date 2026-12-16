/* =====================================================================
   Кабинет преподавателя, 2.22 (TODO п. 57–60, 62):
   - список класса одним махом (вставка ФИО из Excel или Word) — в журнале класса (сеть училища, net.js);
   - «С чего начать» на «Обзоре» — список с галочками;
   - «Не сдали» в разделах ЛР, экзаменов, входного контроля и задач, кнопка «Напомнить» (сообщение в чат класса);
   - карточка курсанта: всё по одному человеку на одном экране и «Печать»;
   - отчёт по классу на одну страницу: Word, PDF, печать.
   ===================================================================== */

/* ---------- список класса: все, кого знает кабинет ---------- */
// ключ - netKeyOf(ФИО, класс): регистр и «ё» не важны
function tClass(group) {
  const M = new Map(), add = (fio, g) => { fio = String(fio || '').trim(); g = netGroup(g); if (!fio || fio === '—') return; const k = netKeyOf(fio, g); if (!M.has(k)) M.set(k, { key: k, fio, group: g }); };
  try { netTGroups().forEach(g => netTJ(g).roster.forEach(r => add(r.fio, g))); } catch (e) {}
  try { Object.values(NET.users).forEach(u => { if (u && u.role === 's') add(u.fio, u.group); }); } catch (e) {}
  try { tJournal().forEach(x => add(x.fio, x.group)); } catch (e) {}
  try { profiles().forEach(p => add(p.fio, p.group)); } catch (e) {}
  let L = [...M.values()]; if (group) L = L.filter(x => x.group.toLowerCase() === String(group).toLowerCase());
  return L.sort((a, b) => a.group.localeCompare(b.group, 'ru', { numeric: true }) || a.fio.localeCompare(b.fio, 'ru'));
}
// курсант не из списка своего класса (список задан): так видно «запасные» учётные записи и опечатки в ФИО
const tNotInRoster = (fio, group) => { try { const j = netTJ(netGroup(group)); return !!(j.roster.length && !j.roster.some(r => r.key === netKeyOf(fio, netGroup(group)))); } catch (e) { return false; } };
const tRosterHas = () => { try { return netTGroups().some(g => netTJ(g).roster.length); } catch (e) { return false; } };
// разбор вставленного списка: номера, табуляции, лишние столбцы - прочь; остаётся «Фамилия Имя Отчество»
function tRosterParse(text) {
  const out = [], seen = new Set();
  String(text || '').split(/\r?\n/).forEach(line => {
    let t = line.split('\t').map(x => x.trim()).filter(x => /[А-Яа-яЁёA-Za-z]/.test(x)).join(' ');
    t = t.replace(/^\s*\d+[.)\s]*/, '').replace(/[;,].*$/, '').replace(/\s+/g, ' ').trim();
    const w = t.split(' ').filter(x => /^[А-ЯЁA-Z][а-яёa-z\-]+\.?$/.test(x) || /^[А-ЯЁ]\.([А-ЯЁ]\.)?$/.test(x));
    if (w.length < 2) return; const fio = w.slice(0, 3).join(' '), k = fio.toLowerCase();
    if (!seen.has(k)) { seen.add(k); out.push(fio); }
  });
  return out;
}
function tRosterModal(group) {
  const gs = netTGroups();
  modal(`${ic('users')} Список ${grpW('g')}`, `<p class="mute">Скопируйте столбец с ФИО из Excel или Word и вставьте сюда - по одному ${who('d')} в строке. Номера и лишние столбцы программа уберёт сама.</p>
    <div class="tr-form"><label>${grpW('n', 1)} <input class="inp" id="tr-g" list="tr-gl" value="${esc(group || gs[0] || '')}" placeholder="например, 103" autocomplete="off"><datalist id="tr-gl">${gs.map(g => `<option value="${esc(g)}">`).join('')}</datalist></label>
      <textarea class="inp" id="tr-t" rows="12" placeholder="1. Иванов Иван Иванович&#10;2. Петров Пётр Петрович&#10;…"></textarea><p class="mute small" id="tr-n">${who('gp', 1)} в списке: 0</p></div>`,
    `<button class="btn" data-t="rosterok">${ic('check')} Добавить в ${grpW('a')}</button>`);
  const t = $('#tr-t'); if (t) { t.focus(); t.addEventListener('input', () => { const n = tRosterParse(t.value).length; $('#tr-n').textContent = `${who('gp', 1)} в списке: ${n}`; }); }
}
function tRosterSave() {
  const g = netGroup(($('#tr-g') || {}).value), L = tRosterParse(($('#tr-t') || {}).value);
  if (!g) return toast('Укажите ' + grpW('a') + '.', 'bad'); if (!L.length) return toast('В списке нет ни одного ФИО.', 'bad');
  const j = netTJ(g); let n = 0;
  L.forEach(fio => { const key = netKeyOf(fio, g); if (!j.roster.some(r => r.key === key)) { j.roster.push({ key, fio }); n++; } });
  netTJSave(j); if (typeof NJG !== 'undefined') NJG = g;
  $('#modal').hidden = true; toast(`${ic('circle-check')} ${grpW('n', 1)} ${esc(g)}: добавлено ${nPl(n, who('n'), who('g'), who('gp'))}${L.length - n ? `, ${L.length - n} уже были в списке` : ''}.`); render();
}

/* ---------- «С чего начать» на «Обзоре» ---------- */
function tStartHtml() {
  if (store.get('lw3d-tstart-off', false)) return '';
  const steps = [
    ['users', 'Список ' + grpW('g'), 'Вставьте ФИО из Excel или Word - сразу видно, кто что не сдал.', tRosterHas(), 'roster'],
    ['calendar', 'План занятий', 'Курс по неделям: сроки ЛР, тесты; ' + who('np') + ' видят «На этой неделе».', !!(typeof plLocal === 'function' && plLocal()), 'go-plan'],
    ...(IS_TAURI ? [['layers', 'Папка класса', 'Общая папка: работы ' + who('gp') + ' попадают к вам сами.', !!FOLDER, 'go-files']] : []),
    ['list-checks', 'Входной контроль', 'Попросите ' + who('gp') + ' пройти его на первом занятии.', tViewRows('entry').length > 0 || Object.values(NET.users || {}).some(u => u && u.entry), 'go-entry'],
  ];
  const left = steps.filter(s => !s[3]).length; if (!left) return '';
  return `<section class="tst"><div class="tst-h"><b>${ic('flag')} С чего начать</b><small>готово ${steps.length - left} из ${steps.length}</small><span class="sp"></span><button class="btn ghost" data-t="tstartoff">Скрыть</button></div>
    <div class="tst-l">${steps.map(([i, t, d, ok, act]) => `<button class="tst-i ${ok ? 'ok' : ''}" data-t="${act}">${ic(ok ? 'circle-check' : i)}<span><b>${t}</b><small>${d}</small></span></button>`).join('')}</div></section>`;
}

/* ---------- «Не сдали» в разделах ---------- */
function tMissData(sec) {
  const cls = tClass(); if (!cls.length) return null;
  const k = (fio, g) => netKeyOf(fio, g), have = new Map();
  let what = '', why = '';
  if (typeof sec === 'number') {
    tLabRows(sec).forEach(r => { const x = tLabInfo(r); if (x.demo) return; const kk = k(x.fio, x.group), p = have.get(kk); if (!p || x.done) have.set(kk, x.done ? 'done' : x.stage); });
    what = `ЛР ${sec} «${labTitle(sec)}»`; why = tDue && tDue(sec) ? `срок ${tDueTxt(sec)}` : '';
    const miss = cls.filter(x => have.get(x.key) !== 'done').map(x => Object.assign({ note: have.get(x.key) ? 'остановился: ' + have.get(x.key) : 'файла нет' }, x));
    return { what, why, miss, n: cls.length, title: 'Не защитили' };
  }
  if (sec === 'entry') {
    tViewRows('entry').forEach(r => { const x = tRowExam(r); if (x.a.topic === 'entry') have.set(k(x.fio, x.group), 1); });
    Object.values(NET.users || {}).forEach(u => { if (u && u.entry) have.set(k(u.fio, u.group), 1); });
    return { what: 'входной контроль', why: '', miss: cls.filter(x => !have.has(x.key)), n: cls.length, title: 'Не прошли' };
  }
  if (sec === 'task') {
    tLabRows('task').forEach(r => { const x = tRowTask(r); have.set(k(x.fio, x.group), 1); });
    return { what: 'решения задач', why: '', miss: cls.filter(x => !have.has(x.key)), n: cls.length, title: 'Ни одного решения' };
  }
  if (sec === 'exam') {   // экзамены тем, чьи тесты по плану уже прошли; без плана - итоговый, если его уже кто-то сдал
    const ex = tViewRows('exam').map(tRowExam), by = new Map(); ex.forEach(x => { const kk = k(x.fio, x.group); if (!by.has(kk)) by.set(kk, new Set()); by.get(kk).add(String(x.a.topic)); });
    let topics = [];
    try { const p = plLocal(); if (p) { const i = plNow(p).i; p.weeks.slice(0, i).forEach(w => (w.items || []).forEach(x => { if (x.k === 'test') topics.push(String(x.v)); })); } } catch (e) {}
    if (!topics.length && ex.some(x => x.a.topic === 'final')) topics = ['final'];
    if (!topics.length) return null;
    const miss = cls.map(x => { const h = by.get(x.key) || new Set(), m = topics.filter(t => !h.has(t)); return m.length ? Object.assign({ note: 'нет: ' + m.map(t => t === 'final' ? 'итоговый' : 'тема ' + t).join(', ') }, x) : null; }).filter(Boolean);
    return { what: topics.includes('final') ? 'итоговый экзамен' : 'экзамены по темам ' + topics.join(', '), why: '', miss, n: cls.length, title: 'Не сдали' };
  }
  return null;
}
function tMissHtml(sec) {
  const D = tMissData(sec); if (!D) return '';
  if (!D.miss.length) return `<section class="tmiss ok">${ic('circle-check')} <b>Сдали все</b><span class="mute">${D.n} из ${D.n} по списку ${grpW('g')}</span></section>`;
  return `<section class="tmiss"><div class="tmiss-h"><b>${ic('clipboard-list')} ${D.title}: ${D.miss.length} из ${D.n}</b><span class="mute small">${esc(D.what)}${D.why ? ' · ' + esc(D.why) : ''}</span><span class="sp"></span>
      <button class="btn line" data-t="remind" data-v="${esc(String(sec))}">${ic('message-square-text')} Напомнить</button></div>
    <div class="tmiss-l">${D.miss.slice(0, 40).map(x => `<button class="tmiss-c" data-t="scard" data-v="${esc(x.key)}" title="${esc(x.note || '')}">${esc(short(x.fio))}${tClass().some(y => y.group !== x.group) ? ` <small>${esc(x.group)}</small>` : ''}</button>`).join('')}${D.miss.length > 40 ? `<span class="mute small">и ещё ${D.miss.length - 40}</span>` : ''}</div></section>`;
}
// напоминание: одно сообщение в чат каждого класса - уйдёт по сети училища (сейчас или когда сеть появится)
function tRemind(sec) {
  const D = tMissData(/^\d+$/.test(sec) ? +sec : sec); if (!D || !D.miss.length) return;
  const me = netMe(); if (!me) return;
  const by = {}; D.miss.forEach(x => { (by[x.group] = by[x.group] || []).push(short(x.fio)); });
  const ms = netLoc('msgs:' + me.id, []);
  Object.entries(by).forEach(([g, names]) => { const t = `Напоминание: ${D.what}${D.why ? ` (${D.why})` : ''}. Ещё не сдали: ${names.join(', ')}.`; ms.push({ id: netId(Date.now() + g + t), to: 'g:' + g.toLowerCase(), t, ts: new Date().toISOString() }); });
  netLocSet('msgs:' + me.id, ms.slice(-300)); netLocSet('dirty', true); try { netSync(); } catch (e) {}
  toast(`${ic('circle-check')} Напоминание ${NET.lan || NET.demo ? 'отправлено' : 'уйдёт, как только компьютер будет в сети ' + orgW('g')}: чат ${Object.keys(by).map(g => grpW('g') + ' ' + esc(g)).join(', ')}.`);
}

/* ---------- карточка курсанта ---------- */
function tStudentData(key) {
  const c = tClass().find(x => x.key === key) || { key, fio: key.split('|')[0], group: key.split('|')[1] || '' };
  const j = tJournal().find(x => netKeyOf(x.fio, x.group) === key) || { labs: {}, ex: [], tk: [] };
  const u = Object.values(NET.users || {}).find(u => u && u.role === 's' && netKeyOf(u.fio, u.group) === key) || null;
  const e = typeof tEntryList === 'function' ? tEntryList().find(x => netKeyOf(x.fio, x.group) === key) : null;
  let J = null, st = null; try { if (c.group) { J = netClass(c.group); st = netRowStat(J, key); } } catch (e2) {}
  const best = {}; j.ex.forEach(x => { const t = x.a.topic; if (!best[t] || x.a.score > best[t].score) best[t] = x.a; });
  return { c, j, u, e, J, st, best };
}
function tStudentHtml(key) {
  const D = tStudentData(key), { c, j, e, J, st, best } = D;
  const labs = [...new Set([...labNums(), ...Object.keys(j.labs || {}).map(Number).filter(n => LABS[n])])].map(n => { const x = j.labs[n]; return `<div class="sc-lab ${x ? (x.done ? 'ok' : 'go') : ''}" title="${esc(labTitle(n))}${x ? ': ' + esc(x.stage) : ''}"><b>ЛР ${labNo(n)}</b><small>${x ? (x.done ? 'защищена' : esc(x.stage)) : '—'}</small></div>`; }).join('');
  const tops = [...new Set([...crsTopics(), ...Object.keys(best).filter(k => /^\d+$/.test(k)).map(Number)])].map(t => `<div class="sc-ex" title="${esc(tpTitle(t))}">${best[t] ? `<span class="fz-best g${best[t].grade}">${best[t].score}</span>` : '<span class="mute">—</span>'}<small>тема ${crsTopics().includes(t) ? tpNo(t) : t}</small></div>`).join('');   // темы курса + сданные по другим программам
  const fin = best.final, tk = j.tk || [];
  const marks = J && st ? J.cols.map(col => { const m = (J.marks[key] || {})[col.uid]; return m && m.s != null ? `<span class="sc-m" title="${esc(col.title)}">${esc(col.title.slice(0, 18))}: <b>${m.s}</b></span>` : ''; }).filter(Boolean).join('') : '';
  const debts = st && st.debts ? st.debts.map(d => esc(d.title || d)).join(', ') : '';
  return `<div class="sc">
    <div class="sc-top">${ava(c.fio)}<div><h2>${esc(c.fio)}</h2><p class="mute">${esc(c.group ? c.group + ' ' + grpW('n') : '')}${D.u ? ' · в сети ' + orgW('g') : ''}</p></div></div>
    <div class="stats"><div class="stat"><small>Входной контроль</small><b>${e ? `${e.a.score} «${e.a.grade}»` : '—'}</b></div><div class="stat"><small>Выходной контроль</small><b>${e && e.exit ? `${e.exit.score} «${e.exit.grade}»` : '—'}</b></div>
      <div class="stat"><small>Итоговый экзамен</small><b>${fin ? `${fin.score} «${fin.grade}»` : '—'}</b></div><div class="stat"><small>Динамика</small><b>${e && e.delta != null ? tDelta(e.delta) : '—'}</b></div></div>
    <h3>Лабораторные работы <small class="mute">защищено ${Object.values(j.labs).filter(x => x.done).length} из ${labNums().length}</small></h3><div class="sc-labs">${labs}</div>
    <h3>Экзамены по темам <small class="mute">лучший балл</small></h3><div class="sc-exs">${tops}</div>
    <div class="sc-row"><div><h3>Задачи</h3><p>${tk.length ? `${nPl(tk.length, 'решение', 'решения', 'решений')}, средняя оценка ${(tk.reduce((s, t) => s + t.final, 0) / tk.length).toFixed(1).replace('.', ',')}` : '<span class="mute">решений нет</span>'}</p></div>
      <div><h3>Журнал</h3><p>${marks || '<span class="mute">оценок нет</span>'}</p>${debts ? `<p class="bad small">${ic('flag')} Долги: ${debts}</p>` : ''}</div></div>
    ${e ? `<h3>Входной контроль по разделам${e.exit ? ' → выходной' : ''}</h3>${e.exit ? entryCmpHtml(e.sec, e.xsec) : entrySecHtml(e.sec)}` : ''}
  </div>`;
}
function tStudentCard(key) {
  const html = tStudentHtml(key), c = tStudentData(key).c;
  modal(`${ic('user')} Карточка ${who('g')}`, html, `<button class="btn line" data-t="scprint">${ic('printer')} Печать</button>`);
  $('#printroot').innerHTML = `<div class="sc-print"><p class="mute">Физпрактикум · карточка ${who('g')} · ${new Date().toLocaleDateString('ru-RU')}</p>${html}</div>`;
  TPDF = c.fio;
}

/* ---------- отчёт по классу на одну страницу ---------- */
function tReportData(group) {
  const cls = tClass(group), J = tJournal().filter(x => !group || netGroup(x.group).toLowerCase() === String(group).toLowerCase());
  const E = (typeof tEntryList === 'function' ? tEntryList() : []).filter(x => !group || netGroup(x.group).toLowerCase() === String(group).toLowerCase());
  const fin = J.map(x => x.ex.filter(e => e.a.topic === 'final').reduce((m, e) => Math.max(m, e.a.score), -1)).filter(v => v >= 0);
  const avg = l => l.length ? Math.round(l.reduce((s, v) => s + v, 0) / l.length) : null;
  const S = tSummaryData(J), C = typeof tEntryClass === 'function' ? tEntryClass(E) : [];
  return { group, n: cls.length || J.length, fin: avg(fin), finN: fin.length, entry: avg(E.map(x => x.a.score)), entryN: E.length, exit: avg(E.filter(x => x.exit).map(x => x.exit.score)), exitN: E.filter(x => x.exit).length,
    done: J.reduce((s, x) => s + Object.values(x.labs).filter(l => l.done).length, 0), miss: S.miss, topics: S.topics.slice(0, 3), weakSec: C.filter(c => c.p != null).sort((a, b) => a.p - b.p).slice(0, 3) };
}
const tTopicName = t => tpTitle(t) || `Тема ${t}`;
function tReportHtml(group) {
  const R = tReportData(group);
  return `<div class="trp"><h1>Отчёт по ${grpW('d')}${group ? ' ' + esc(group) : ''}</h1><p class="mute">Физика · ${new Date().toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' })} · ${who('gp')}: ${R.n}</p>
    <table class="tt trp-t"><tr><th>Показатель</th><th>Значение</th></tr>
      <tr><td>Входной контроль, средний балл</td><td>${R.entry ?? '—'}${R.entryN ? ` (прошли ${R.entryN})` : ''}</td></tr>
      <tr><td>Выходной контроль, средний балл</td><td>${R.exit ?? '—'}${R.exitN ? ` (прошли ${R.exitN})` : ''}</td></tr>
      <tr><td>Итоговый экзамен, средний балл</td><td>${R.fin ?? '—'}${R.finN ? ` (сдали ${R.finN})` : ''}</td></tr>
      <tr><td>Лабораторных работ защищено</td><td>${R.done}</td></tr>
      <tr><td>Слабые темы курса</td><td>${R.topics.length ? R.topics.map(z => `${esc(tTopicName(z.t))} - ${Math.round(z.ok / z.n * 100)} %`).join('; ') : '—'}</td></tr>
      <tr><td>Слабые разделы школьной физики</td><td>${R.weakSec.length ? R.weakSec.map(c => `${esc(c.s.g)} кл. ${esc(c.s.t.split(/[,:]/)[0])} - ${c.p} %`).join('; ') : '—'}</td></tr></table>
    <h2>Задолженности по лабораторным работам</h2>${R.miss.length ? `<table class="tt trp-t"><tr><th>${who('n', 1)}</th><th>Не защищены</th></tr>${R.miss.map(m => `<tr><td>${esc(m.x.fio)}</td><td>${m.list.map(l => 'ЛР ' + l.n).join(', ')}</td></tr>`).join('')}</table>` : '<p>Задолженностей нет.</p>'}
    <p class="trp-sign">Преподаватель ____________________</p></div>`;
}
function tReportModal() {
  const gs = [...new Set(tClass().map(x => x.group).filter(Boolean))], g = TJG && gs.includes(TJG) ? TJG : gs.length === 1 ? gs[0] : '';
  modal(`${ic('file-text')} Отчёт по ${grpW('d')}`, `${gs.length > 1 ? `<div class="ttabs mb">${['', ...gs].map(x => `<button data-t="trpg" data-v="${esc(x)}" class="${x === g ? 'on' : ''}">${x ? esc(x) : 'Все ' + grpW('np')}</button>`).join('')}</div>` : ''}<div class="paper trp-paper">${tReportHtml(g)}</div>`,
    `<button class="btn" data-t="trpdocx" data-v="${esc(g)}">${ic('file-text')} Word</button><button class="btn line" data-t="trppdf">${ic('file-text')} PDF</button><button class="btn line" data-t="print">${ic('printer')} Печать</button>`);
  $('#printroot').innerHTML = tReportHtml(g); TPDF = grpW('n') + (g ? '_' + g : '');
}
function tReportDocx(group) {
  const R = tReportData(group), B = [{ k: 'h', l: 1, c: true, r: `Отчёт по ${grpW('d')}${group ? ' ' + group : ''}` }, { k: 'p', al: 'c', r: `Физика · ${new Date().toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' })} · ${who('gp')}: ${R.n}` },
    { k: 'tbl', w: [60, 40], rows: [['Показатель', 'Значение'], ['Входной контроль, средний балл', `${R.entry ?? '—'}${R.entryN ? ` (прошли ${R.entryN})` : ''}`], ['Выходной контроль, средний балл', `${R.exit ?? '—'}${R.exitN ? ` (прошли ${R.exitN})` : ''}`],
      ['Итоговый экзамен, средний балл', `${R.fin ?? '—'}${R.finN ? ` (сдали ${R.finN})` : ''}`], ['Лабораторных работ защищено', String(R.done)],
      ['Слабые темы курса', R.topics.length ? R.topics.map(z => `${tTopicName(z.t)} - ${Math.round(z.ok / z.n * 100)} %`).join('; ') : '—'],
      ['Слабые разделы школьной физики', R.weakSec.length ? R.weakSec.map(c => `${c.s.g} кл. ${c.s.t.split(/[,:]/)[0]} - ${c.p} %`).join('; ') : '—']] },
    { k: 'h', l: 2, r: 'Задолженности по лабораторным работам' },
    R.miss.length ? { k: 'tbl', w: [50, 50], rows: [[who('n', 1), 'Не защищены'], ...R.miss.map(m => [m.x.fio, m.list.map(l => 'ЛР ' + l.n).join(', ')])] } : { k: 'p', r: 'Задолженностей нет.' },
    { k: 'p', sb: 24, r: 'Преподаватель ____________________' }];
  ukSaveDocx({ file: `Отчёт_по_${grpW('d')}${group ? '_' + safeName(group) : ''}_${new Date().toLocaleDateString('ru-RU').replace(/\./g, '-')}`, B, title: 'Отчёт по ' + grpW('d'), num: false });
}

/* ---------- вставка в разделы кабинета (после отрисовки) ---------- */
function tAfterView() {
  const hd = ui.main.querySelector('.tpage > .head'); if (!hd) return;
  const after = ui.main.querySelector('.tpage > .tsec') || ui.main.querySelector('.tpage > .ttabs') || hd;
  if (TLAB === 'home') { const h = tStartHtml(); if (h) after.insertAdjacentHTML('afterend', h); }
  if (typeof TLAB === 'number' || ['exam', 'entry', 'task'].includes(TLAB)) {
    const h = tMissHtml(TLAB); if (h) { const st = ui.main.querySelector('.tpage > .stats') || after; st.insertAdjacentHTML('afterend', h); }
  }
  // курсанты в таблицах - открывают карточку
  const grp = TLAB === 'grades' && typeof NJG !== 'undefined' ? NJG : null;
  ui.main.querySelectorAll('.tpage table.tt td:first-child b, .tpage td.nj-fio').forEach(b => { const tr = b.closest('tr'); if (!tr || tr.dataset.t) return; const t = b.childNodes[0] && b.childNodes[0].nodeType === 3 ? b.childNodes[0].nodeValue.trim() : b.textContent.trim(), g = grp != null ? grp : tr.children[1] ? tr.children[1].textContent.trim() : ''; if (!t || t.length < 5) return;
    const key = tClass().find(x => x.fio === t && (!g || x.group === g)) || tClass().find(x => x.fio === t); if (key) { b.classList.add('sc-link'); b.dataset.t = 'scard'; b.dataset.v = key.key; b.title = 'Карточка ' + who('g'); } });
  // кнопки «Список класса» и «Отчёт по классу»
  const put = btn => { let sp = hd.querySelector(':scope > .sp'); if (!sp) { hd.insertAdjacentHTML('beforeend', '<div class="sp"></div>'); sp = hd.querySelector(':scope > .sp'); } sp.insertAdjacentHTML('afterend', btn); };
  if (TLAB === 'acc' || TLAB === 'grades') put(`<button class="btn line" data-t="roster">${ic('users')} Список ${grpW('g')}</button>`);
  if ((TLAB === 'summary' || TLAB === 'home') && (TROWS.length || tClass().length)) put(`<button class="btn line" data-t="treport">${ic('file-text')} Отчёт по ${grpW('d')}</button>`);
}
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-t]'); if (!b || SCREEN !== 'teacher') return; const d = b.dataset;
  switch (d.t) {
    case 'roster': tRosterModal(typeof NJG !== 'undefined' ? NJG : ''); break;
    case 'rosterok': tRosterSave(); break;
    case 'tstartoff': store.set('lw3d-tstart-off', true); render(); break;
    case 'go-plan': TLAB = 'plan'; render(); break;
    case 'go-files': TLAB = 'files'; render(); break;
    case 'go-entry': TLAB = 'entry'; render(); break;
    case 'remind': tRemind(d.v); break;
    case 'scard': e.stopPropagation(); tStudentCard(d.v); break;
    case 'scprint': window.print(); break;
    case 'treport': tReportModal(); break;
    case 'trpg': TJG = d.v; tReportModal(); break;
    case 'trpdocx': tReportDocx(d.v); break;
    case 'trppdf': savePdf(`Отчёт_по_${grpW('d')}_${safeName(TPDF)}.pdf`); break;
  }
}, true);

/* п. 96: таблицы кабинета - сортировка по щелчку на заголовке (ещё раз - обратно), порядок запоминается и переживает
   перерисовку; строка подсвечивается под мышью; шапка закреплена при прокрутке. Только простые таблицы:
   одна строка заголовков без объединений и одинаковое число ячеек во всех строках. */
const TSORT = {};   // подпись таблицы (заголовки через |) -> [столбец, 1 | -1]
function tsKey(t) { return [...t.rows[0].cells].map(c => c.textContent.trim()).join('|'); }
function tsVal(td) { let s = td.dataset.s != null ? td.dataset.s : [...td.childNodes].map(function t(n) { return n.nodeType === 3 ? n.nodeValue : n.nodeType === 1 && !n.classList.contains('ava') ? [...n.childNodes].map(t).join('') : ''; }).join('').replace(/\s+/g, ' ').trim(); const d = /^(\d{1,2})\.(\d{1,2})\.(\d{4})(?:,? (\d{1,2}):(\d{2}))?/.exec(s); if (d) s = String(+d[3] * 1e8 + +d[2] * 1e6 + +d[1] * 1e4 + +(d[4] || 0) * 100 + +(d[5] || 0)); const m = /^[«"]?(-?\d+(?:[.,]\d+)?)/.exec(s); return { s, n: m ? parseFloat(m[1].replace(',', '.')) : NaN }; }
function tsApply(t) {
  const st = TSORT[tsKey(t)]; [...t.rows[0].cells].forEach((c, i) => { c.classList.toggle('ts-up', !!st && st[0] === i && st[1] > 0); c.classList.toggle('ts-dn', !!st && st[0] === i && st[1] < 0); });
  if (!st) return; const [k, dir] = st, body = t.rows[0].parentNode, rows = [...t.rows].slice(1);
  const v = rows.map(r => ({ r, v: tsVal(r.cells[k]) })), num = v.every(x => !isNaN(x.v.n) || !x.v.s || x.v.s === '-' || x.v.s === '—');
  v.sort((a, b) => { if (num) { const A = isNaN(a.v.n) ? -Infinity : a.v.n, B = isNaN(b.v.n) ? -Infinity : b.v.n; if (A !== B) return (A - B) * dir; } return a.v.s.localeCompare(b.v.s, 'ru') * dir; });
  v.forEach(x => body.appendChild(x.r));
}
function tsInit() {
  if (typeof SCREEN === 'undefined' || SCREEN !== 'teacher' || !ui.main) return;
  ui.main.querySelectorAll('table.tt:not([data-ts])').forEach(t => {
    t.dataset.ts = '0'; if (t.matches('.tk-howto, .trp-t, .tb-q, .sum-t') || t.rows.length < 3) return;
    const h = t.rows[0], n = h.cells.length; if ([...h.cells].some(c => c.tagName !== 'TH' || c.colSpan > 1)) return;
    if ([...t.rows].slice(1).some(r => r.cells.length !== n || [...r.cells].some(c => c.tagName !== 'TD' || c.colSpan > 1))) return;
    t.dataset.ts = '1'; t.classList.add('tt-s'); [...h.cells].forEach(c => { if (c.textContent.trim()) { c.classList.add('ts'); c.title = c.title || 'Упорядочить по этому столбцу'; } });
    tsApply(t);
  });
}
document.addEventListener('click', e => {
  const th = e.target.closest && e.target.closest('table.tt-s th.ts'); if (!th || e.target.closest('button, a, input, select')) return;
  const t = th.closest('table'), k = tsKey(t), i = th.cellIndex, st = TSORT[k];
  TSORT[k] = st && st[0] === i ? (st[1] > 0 ? [i, -1] : null) : [i, 1]; if (!TSORT[k]) delete TSORT[k]; tsApply(t);
});
if (window.MutationObserver && ui.main) { let q = 0; new MutationObserver(() => { if (q) return; q = requestAnimationFrame(() => { q = 0; tsInit(); }); }).observe(ui.main, { childList: true, subtree: true }); }
