/* =====================================================================
   Входной контроль: школьная физика 7–11 классов перед курсом.
   30 вопросов из банка в 180 (entry-bank.js): по 2 из каждого из 12 разделов и 6 случайных; у каждого курсанта свой набор.
   Попытка одна: идёт как экзамен (время на вопрос, без возврата; прерванный засчитывается с данными ответами).
   Ответы курсанту не показываются (банк не «расходится» по классу) — только итог по разделам и что повторить.
   Результат: запись kind 'entry' в тестах курсанта, файл .lw3 (как у экзамена) — в папку класса, и сводка в сети училища.
   Преподаватель: раздел «Входной контроль» — баллы по разделам, слабые разделы класса и динамика (входной → экзамены курса).
   ===================================================================== */
const ENTRY_N = 30, ENTRY_PER = 2;
const entrySecOf = qid => +String(qid).replace(/^В/, '').split('.')[0];
const entrySec = id => ENTRY_SEC.find(s => s.id === +id);
function entryMerge(B) { if (!B || B.entryOk) return; ENTRY_Q.forEach(q => { B.byId[q.id] = q; }); B.entryOk = true; }
const entryAtt = () => tsLoad().att.find(a => a.kind === 'entry') || null;
const exitAtt = () => tsLoad().att.find(a => a.kind === 'exit') || null;
/* выходной контроль (п. 61): те же 12 разделов и тот же банк, но другие вопросы, чем на входном; одна попытка.
   Открывается после итогового экзамена, в последние две недели плана занятий или когда преподаватель открыл его в плане (plan.exit). */
function exitOpen() {
  const T = tsLoad(); if (T.att.some(a => a.kind === 'exam' && a.topic === 'final')) return true;
  try { const p = typeof plEff === 'function' && plEff(); if (p && (p.exit || (plNow(p).i >= p.weeks.length - 2 && plNow(p).st !== 'before'))) return true; } catch (e) {}
  return false;
}
const exitCan = () => !!entryAtt() && !exitAtt() && exitOpen();
// набор: по ENTRY_PER из каждого раздела + случайные из остальных; порядок — от 7 класса к 11; avoid - вопросы входного контроля (для выходного)
function entryPick(avoid) {
  const no = new Set(avoid || []), fresh = l => l.filter(id => !no.has(id)).concat(l.filter(id => no.has(id)));
  const SS = entrySecs(), by = SS.map(s => fresh(shuffle(ENTRY_Q.filter(q => q.sec === s.id)).map(q => q.id)));
  const rest = shuffle(by.flatMap(l => l.slice(ENTRY_PER))), extra = rest.filter(id => !no.has(id)).concat(rest.filter(id => no.has(id)));
  const ids = by.flatMap(l => l.slice(0, ENTRY_PER)).concat(extra.slice(0, Math.max(0, ENTRY_N - SS.length * ENTRY_PER)));
  return ids.sort((a, b) => entrySecOf(a) - entrySecOf(b));
}
// итог по разделам: { 1: [верно, всего], … }
function entrySecStat(items) { const S = {}; (items || []).forEach(x => { const k = entrySecOf(x.id), s = S[k] = S[k] || [0, 0]; s[1]++; if (x.ok) s[0]++; }); return S; }
const entryPct = s => s && s[1] ? Math.round(s[0] / s[1] * 100) : null;
const entryLvl = p => 'e-' + (p == null ? 'none' : p >= 75 ? 'ok' : p >= 50 ? 'warn' : 'bad');
/* разделы контроля - то, что пройдено к этому классу (course.js: 8 класс - физика 7 класса и т. д.); ЧВВМУ и вуз - все 12 */
const entrySecs = () => { const E = typeof crsEntrySec === 'function' ? crsEntrySec() : null; return E ? ENTRY_SEC.filter(s => E.includes(s.id)) : ENTRY_SEC; };
function entryRange() { const L = entrySecs(); if (!L.length) return ''; const lo = parseInt(L[0].g, 10), hi = +String(L[L.length - 1].g).split('–').pop(); return lo === hi ? `${lo} класса` : `${lo}–${hi} классов`; }
const entryNum = () => Math.min(ENTRY_N, ENTRY_Q.filter(q => entrySecs().some(s => s.id === q.sec)).length);
const ENTRY_NAME = 'Входной контроль: физика 7–11 классов';   // в файлах и сводках прежних версий
const entrySecName = s => `${s.g} кл. ${s.t}`;

/* ---------- курсант ---------- */
// разделы с результатом: полоски по разделам (две колонки)
function entrySecHtml(sec) {
  return `<div class="ec-secs">${entrySecs().map(s => { const v = sec ? sec[s.id] : null, p = entryPct(v);
    return `<div class="ec-sec ${entryLvl(p)}"><span class="ec-g">${s.g}</span><span class="ec-t" title="${esc(entrySecName(s))}">${esc(s.t)}</span>${v ? `<b>${v[0]} из ${v[1]}</b>` : '<b class="mute">—</b>'}<span class="fz-bar"><i style="width:${p == null ? 0 : Math.max(4, p)}%"></i></span></div>`; }).join('')}</div>`;
}
function entryWeakHtml(sec) {
  const weak = entrySecs().filter(s => { const p = entryPct(sec[s.id]); return p != null && p < 50; });
  return weak.length ? `<div class="ec-weak"><b>${ic('book-open')} Что повторить</b><p>${weak.map(s => esc(entrySecName(s))).join('; ')}.</p></div>`
    : `<div class="ec-weak e-ok"><b>${ic('circle-check')} Пробелов по разделам нет</b><p>Во всех разделах верно не меньше половины ответов.</p></div>`;
}
function pgEntry() {
  const a = entryAtt();
  if (typeof entryOn === 'function' && !entryOn()) return pgHead('Входной контроль', 'В этом курсе его нет') + `<section class="fz-tile"><p class="mute">Входной контроль проверяет школьную физику прошлых классов. В 7 классе физика только начинается — проверять пока нечего.</p></section>`;
  if (!a) return pgHead('Входной контроль', `Школьная физика ${entryRange()}: что вы помните перед курсом`) +
    `<div class="ec-wrap"><section class="fz-tile ec-start"><span class="fz-n">Входной контроль</span><h2>${entryNum()} вопросов по ${entrySecs().length === ENTRY_SEC.length ? 'всем разделам школьной физики' : 'физике ' + entryRange()}</h2>
      <ul class="ec-rules"><li>${ic('list-checks')}<span>По 2–3 вопроса из каждого раздела (${entrySecs().length}), физика ${entryRange()}. У каждого ${who('g')} свой набор вопросов.</span></li>
        <li>${ic('timer')}<span>На вопрос — 1–2 минуты. Вернуться к предыдущему вопросу нельзя.</span></li>
        <li>${ic('lock')}<span><b>Попытка одна.</b> Если закрыть программу, контроль засчитается с данными ответами.</span></li>
        <li>${ic('graduation-cap')}<span>Результат увидит преподаватель: по нему видно, с чем вы пришли на курс, и как потом вырастут оценки.</span></li></ul>
      <p class="mute small">Калькулятор и справочник не нужны: все числа подобраны так, чтобы считать в уме. Помощник на контроле выключен.</p>
      <button class="btn cta big" data-fz="entry">${ic('play')} Начать входной контроль</button></section>
      <section class="fz-tile ec-side"><h2>Разделы</h2>${entrySecHtml(null)}</section></div>`;
  const x = exitAtt(), sa = a.sec || entrySecStat(a.items), sx = x ? x.sec || entrySecStat(x.items) : null;
  const exitBox = x ? `<div class="ec-exit"><span class="fz-n">Выходной контроль</span><div class="ec-score"><span class="fz-big g${x.grade}">${x.score}</span><div><b>Оценка «${x.grade}» · ${tDeltaTxt(x.score - a.score)} к входному</b><p class="mute">Верно ${x.right} из ${x.n}${x.aborted ? ' · контроль был прерван' : ''}. Пройден ${new Date(x.date).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })}.</p></div></div>
        <button class="btn line" data-fz="examfile" data-v="${x.id}">${ic('file-text')} Файл выходного контроля</button></div>`
    : exitCan() ? `<div class="ec-exit on"><span class="fz-n">Выходной контроль открыт</span><p>Те же 12 разделов, но другие вопросы. Сравните, что изменилось за курс. Попытка одна.</p><button class="btn" data-fz="exit">${ic('play')} Начать выходной контроль</button></div>`
    : `<p class="mute small ec-xlock">${ic('lock')} Выходной контроль по тем же разделам откроется в конце курса: после итогового экзамена или когда его откроет преподаватель.</p>`;
  return pgHead('Входной контроль', `Пройден ${new Date(a.date).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' })}`) +
    `<div class="ec-wrap"><section class="fz-tile ec-start"><span class="fz-n">Ваш результат</span>
      <div class="ec-score"><span class="fz-big g${a.grade}">${a.score}</span><div><b>Оценка «${a.grade}» — ${GRADE_T[a.grade]}</b><p class="mute">Верно ${a.right} из ${a.n}${a.aborted ? ' · контроль был прерван' : ''}. Время — ${Math.floor(a.spent / 60)} мин.</p></div></div>
      ${x ? '' : entryWeakHtml(sa)}
      ${x ? '' : `<p class="mute small">Попытка одна: пройти контроль заново можно только с разрешения преподавателя. Правильные ответы не показываются — разберите слабые разделы по конспектам и в самопроверке.</p>
      <div class="row"><button class="btn line" data-fz="examfile" data-v="${a.id}">${ic('file-text')} Файл результата для преподавателя</button></div>`}
      ${exitBox}</section>
      <section class="fz-tile ec-side"><h2>${x ? 'Входной → выходной' : 'По разделам'}</h2>${x ? entryCmpHtml(sa, sx) : entrySecHtml(sa)}</section></div>`;
}
const tDeltaTxt = d => `${d > 0 ? '+' : d < 0 ? '−' : '±'}${Math.abs(d)}`;
// разделы: было → стало (выходной контроль)
function entryCmpHtml(a, b) {
  return `<div class="ec-secs">${entrySecs().map(s => { const p = entryPct(a[s.id]), q = entryPct(b[s.id]), d = p != null && q != null ? q - p : null;
    return `<div class="ec-sec ${entryLvl(q)}"><span class="ec-g">${s.g}</span><span class="ec-t" title="${esc(entrySecName(s))}">${esc(s.t)}</span><b>${p == null ? '—' : p + ' %'} → ${q == null ? '—' : q + ' %'}${d ? ` <small class="${d > 0 ? 'ok' : 'bad'}">${tDeltaTxt(d)}</small>` : ''}</b><span class="fz-bar"><i style="width:${q == null ? 0 : Math.max(4, q)}%"></i></span></div>`; }).join('')}</div>`;
}
function entryResultHtml(r) {
  const sec = r.sec || entrySecStat(r.items);
  return `<div class="fz-qwrap"><div class="fz-qcard fz-res ec-res"><span class="fz-big g${r.grade}">${r.score}</span><h2>${r.kind === 'exit' ? 'Выходной' : 'Входной'} контроль пройден: «${r.grade}» — ${GRADE_T[r.grade]}</h2>
      <p class="mute">Верно ${r.right} из ${r.n}${r.aborted ? ' (контроль прерван)' : ''}. Время — ${Math.floor(r.spent / 60)} мин ${r.spent % 60} с.</p>
      ${entrySecHtml(sec)}${entryWeakHtml(sec)}
      <div class="row center"><button class="btn" data-fz="examfile" data-v="${r.id}">${ic('graduation-cap')} Файл результата для преподавателя</button><button class="btn line" data-fz="entryback">${ic('chevron-left')} Готово</button></div></div></div>`;
}
// сводка для сети училища (в файле участника): преподаватель видит контроль и динамику без файлов
function entryNetSum() {
  if (!PROFILE) return null; const T = tsLoad(), a = T.att.find(x => x.kind === 'entry'), xa = T.att.find(x => x.kind === 'exit'), ex = T.att.filter(x => x.kind === 'exam' && !x.aborted);
  const best = t => ex.filter(x => x.topic === t).reduce((m, x) => Math.max(m, x.score), -1), tb = crsTopics().map(best).filter(v => v >= 0), fin = best('final');
  const res = { fin: fin >= 0 ? fin : null, tavg: tb.length ? Math.round(tb.reduce((s, v) => s + v, 0) / tb.length) : null, tn: tb.length };
  const sum = a => a ? { id: a.id, date: a.date, n: a.n, right: a.right, score: a.score, grade: a.grade, aborted: !!a.aborted, spent: a.spent, sec: a.sec || entrySecStat(a.items) } : null;
  return { entry: sum(a), exit: sum(xa), res };
}
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-fz]'); if (!b) return;
  if (b.dataset.fz === 'entry') {
    if (entryAtt()) return toast('Входной контроль уже пройден: попытка одна.', 'bad');
    fzAsk(`${entryNum()} вопросов по физике ${entryRange()}, на каждый — своё время. Вернуться к вопросу нельзя. <b>Попытка одна</b>: прервать контроль — значит закончить его с данными ответами.`, () => tStart('exam', 'entry'), { title: 'Начать входной контроль?', yes: 'Начать', icon: 'list-checks' });
  }
  if (b.dataset.fz === 'exit') {
    if (!exitCan()) return toast('Выходной контроль пока закрыт.', 'bad');
    fzAsk(`${entryNum()} вопросов по тем же разделам, но других. <b>Попытка одна</b>: прервать контроль - значит закончить его с данными ответами.`, () => tStart('exam', 'exit'), { title: 'Начать выходной контроль?', yes: 'Начать' });
  }
  if (b.dataset.fz === 'entryback') { TQ = null; clearInterval(tTimer.h); SCREEN = 'labs'; if (typeof PAGE !== 'undefined') PAGE = 'entry'; render(); }
});

/* ---------- преподаватель ---------- */
const tEcTopic = r => r && r.d && r.d.lab === 'exam' && r.d.state && r.d.state.exam ? r.d.state.exam.topic : null;
const tIsEntry = r => tEcTopic(r) === 'entry' || tEcTopic(r) === 'exit';   // входной и выходной контроль - один раздел кабинета
// строки раздела кабинета: экзамены и входной контроль — из одних и тех же файлов результата
const tViewRows = v => v === 'entry' ? tLabRows('exam').filter(tIsEntry) : v === 'exam' ? tLabRows('exam').filter(r => !tIsEntry(r)) : tLabRows(v);
let TEG = '';   // класс в разделе «Входной контроль»
// курсанты с входным контролем: из файлов (подписаны) и из сети училища; к каждому — результаты курса для динамики
function tEntryList() {
  const M = new Map(), J = new Map(tJournal().map(x => [x.k, x]));
  const X = new Map();
  tViewRows('entry').forEach((r, i) => { const x = tRowExam(r), k = tKey(x.fio, x.group);
    if (x.a.topic === 'exit') { const q = X.get(k); if (!q || String(x.a.date) > String(q.a.date)) X.set(k, { a: x.a, i }); return; }
    const p = M.get(k); if (!p || String(x.a.date) > String(p.a.date)) M.set(k, { k, fio: x.fio, group: x.group, a: x.a, auth: x.auth, old: x.old, src: 'file', i }); });
  if (typeof NET !== 'undefined' && NET.users) Object.values(NET.users).forEach(u => { if (!u || u.role !== 's' || !u.entry) return; const k = tKey(u.fio, u.group);
    if (!M.has(k)) M.set(k, { k, fio: u.fio, group: u.group || '', a: u.entry, auth: null, src: 'net', res: u.res || null }); else if (u.res) M.get(k).res = u.res;
    if (u.exit && !X.has(k)) X.set(k, { a: u.exit, net: true }); });
  M.forEach((x, k) => { const q = X.get(k); if (q) { x.exit = q.a; x.exitI = q.i; x.xsec = q.a.sec || entrySecStat(q.a.items); } });
  return [...M.values()].map(x => {
    const j = J.get(x.k), ex = j ? j.ex.filter(e => e.a.topic !== 'entry') : [], best = l => l.reduce((m, e) => Math.max(m, e.a.score), -1);
    const fin = best(ex.filter(e => e.a.topic === 'final')), tp = {}; ex.filter(e => typeof e.a.topic === 'number').forEach(e => { tp[e.a.topic] = Math.max(tp[e.a.topic] || 0, e.a.score); });
    const tv = Object.values(tp), r = x.res || {};
    x.fin = fin >= 0 ? fin : r.fin != null ? r.fin : null; x.tavg = tv.length ? Math.round(tv.reduce((s, v) => s + v, 0) / tv.length) : r.tavg != null ? r.tavg : null; x.tn = tv.length || r.tn || 0;
    x.course = x.fin != null ? x.fin : x.tavg; x.sec = x.a.sec || entrySecStat(x.a.items);
    x.delta = x.exit ? x.exit.score - x.a.score : x.course != null ? x.course - x.a.score : null;   // динамика: выходной контроль, а пока его нет - экзамены курса
    return x; }).sort((a, b) => String(a.group).localeCompare(String(b.group), 'ru') || String(a.fio).localeCompare(String(b.fio), 'ru'));
}
function tEntryClass(rows) {   // средний процент по разделам у класса
  return ENTRY_SEC.map(s => { let r = 0, n = 0; rows.forEach(x => { const v = x.sec[s.id]; if (v) { r += v[0]; n += v[1]; } }); return { s, p: n ? Math.round(r / n * 100) : null, n }; });
}
const tDelta = d => d == null ? '<span class="mute">—</span>' : `<span class="ec-d ${d > 0 ? 'up' : d < 0 ? 'down' : ''}">${ic(d > 0 ? 'chevron-up' : d < 0 ? 'chevron-down' : 'minus')}${d > 0 ? '+' : ''}${d}</span>`;
function vTeacherEntry() {
  const all = tEntryList(), groups = [...new Set(all.map(x => x.group).filter(Boolean))]; if (TEG && !groups.includes(TEG)) TEG = '';
  const rows = TEG ? all.filter(x => x.group === TEG) : all, C = tEntryClass(rows), avg = rows.length ? Math.round(rows.reduce((s, x) => s + x.a.score, 0) / rows.length) : null;
  const dl = rows.filter(x => x.delta != null), dAvg = dl.length ? Math.round(dl.reduce((s, x) => s + x.delta, 0) / dl.length) : null, weak = C.filter(c => c.p != null).sort((a, b) => a.p - b.p).slice(0, 3);
  const cells = x => `<span class="ec-cells">${ENTRY_SEC.map(s => { const v = x.sec[s.id], p = entryPct(v); return `<i class="${entryLvl(p)}" title="${esc(entrySecName(s))}: ${v ? `${v[0]} из ${v[1]}` : 'не было вопросов'}"></i>`; }).join('')}</span>`;
  ui.main.innerHTML = `<div class="head"><div><h1>Входной контроль</h1><p class="mute">Школьная физика 7–11 классов перед курсом: ${ENTRY_N} вопросов по 12 разделам, попытка одна. Динамика — разница между итоговым экзаменом (или средним по экзаменам тем) и входным контролем.</p></div><div class="sp"></div>
      ${typeof plLocal === 'function' ? `<button class="btn line" data-t="exitopen">${ic(plLocal() && plLocal().exit ? 'lock' : 'unlock')} ${plLocal() && plLocal().exit ? 'Закрыть' : 'Открыть'} выходной контроль</button>` : ''}${rows.length ? `<button class="btn line" data-t="ecsv">${ic('grid-3x3')} В Excel (CSV)</button>` : ''}<button class="btn" data-t="add">${ic('plus')} Добавить файлы</button></div>
    ${groups.length > 1 ? `<div class="ttabs mb"><button data-t="egroup" data-v="" class="${TEG ? '' : 'on'}">Все ${grpW('np')}</button>${groups.map(g => `<button data-t="egroup" data-v="${esc(g)}" class="${TEG === g ? 'on' : ''}">${esc(g)}</button>`).join('')}</div>` : ''}
    <div class="stats${rows.length ? '' : ' none'}"><div class="stat"><small>Прошли контроль</small><b>${rows.length}</b></div><div class="stat"><small>Средний балл</small><b>${avg == null ? '—' : avg}</b></div>
      <div class="stat"><small>Динамика: выходной или экзамены</small><b>${dAvg == null ? '—' : tDelta(dAvg)}</b></div><div class="stat"><small>Слабые разделы ${grpW('g')}</small><b class="ec-wk">${weak.length ? weak.map(c => `<span title="${esc(c.s.t)}">${esc(c.s.t.split(/[,:]/)[0])} · ${c.p} %</span>`).join('<br>') : '—'}</b></div></div>
    ${rows.length ? `<div class="ec-tgrid mt"><section class="card ec-tbl" style="padding:0"><table class="tt"><tr><th>${who('n', 1)}</th><th>${grpW('n', 1)}</th><th>Дата</th><th>Входной</th><th title="Цвет — доля верных ответов по разделам с 7 по 11 класс">По разделам</th><th title="Выходной контроль в конце курса: те же разделы, другие вопросы">Выходной</th><th title="Итоговый экзамен, а если его нет — средний лучший балл по экзаменам тем">Курс</th><th title="Выходной минус входной, а пока выходного нет - экзамены курса минус входной">Динамика</th></tr>
      ${rows.map(x => `<tr class="r" data-t="eopen" data-v="${esc(x.k)}"><td><div style="display:flex; gap:10px; align-items:center">${ava(x.fio)}<b>${esc(x.fio)}</b></div></td><td>${esc(x.group)}</td><td data-s="${x.a.date ? +new Date(x.a.date) : ''}">${x.a.date ? new Date(x.a.date).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' }) : ''}</td>
        <td><div class="ec-in"><span class="fz-best g${x.a.grade}">${x.a.score} · «${x.a.grade}»</span>${x.src === 'net' ? ' <span class="pill" title="Сводка пришла по сети ' + orgW('g') + ', без файла с подписью">сеть</span>' : x.auth ? '' : x.old ? ' <span class="pill warn" title="Файл подписан программой версии до 2.23">до 2.23</span>' : ' <span class="pill bad">изменён</span>'}${x.a.aborted ? ' <span class="pill bad">прерван</span>' : ''}</div></td>
        <td>${cells(x)}</td><td>${x.exit ? `<span class="fz-best g${x.exit.grade}">${x.exit.score}</span>` : '<span class="mute">—</span>'}</td><td class="n">${x.course == null ? '<span class="mute">—</span>' : `${x.course}<small class="mute"> ${x.fin != null ? 'итог.' : 'темы'}</small>`}</td><td>${tDelta(x.delta)}</td></tr>`).join('')}</table></section>
      <section class="card ec-cls"><h3>${grpW('n', 1)} по разделам</h3>${C.map(c => `<div class="ec-sec ${entryLvl(c.p)}"><span class="ec-g">${c.s.g}</span><span class="ec-t" title="${esc(entrySecName(c.s))}">${esc(c.s.t)}</span><b>${c.p == null ? '—' : c.p + ' %'}</b><span class="fz-bar"><i style="width:${c.p == null ? 0 : Math.max(3, c.p)}%"></i></span></div>`).join('')}
        <p class="mute small">Зелёный — 75 % и выше, жёлтый — 50–74 %, красный — меньше половины верных ответов.</p></section></div>`
      : `<section class="card mt"><p class="mute center" style="padding:30px">Результатов входного контроля пока нет. ${who('np', 1)} проходят его в разделе «Входной контроль»; файл результата сам уходит в папку класса, а в сети ${orgW('g')} сводка приходит сюда без файлов.</p></section>`}`;
}
function tEntryOpen(k) {
  const x = tEntryList().find(y => y.k === k); if (!x) return;
  if (x.src === 'file') { TVIEW = tViewRows('entry'); return tOpenExam(TVIEW[x.i]); }
  modal(`${esc(x.fio)} · ${esc(x.group)} · входной контроль`, `<p class="pill" style="margin-bottom:12px">Сводка по сети ${orgW('g')}: ответы по вопросам — в файле результата ${who('g')}</p>
    <div class="stats"><div class="stat"><small>Баллы</small><b>${x.a.score}</b></div><div class="stat"><small>Оценка</small><b>«${x.a.grade}» ${GRADE_T[x.a.grade] || ''}</b></div><div class="stat"><small>Верно</small><b>${x.a.right} из ${x.a.n}</b></div></div>${entrySecHtml(x.sec)}`);
}
function tCsvEntry() {
  const q = v => { const s = String(v ?? ''); return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }, all = tEntryList(), rows = TEG ? all.filter(x => x.group === TEG) : all;
  const head = ['ФИО', grpW('n', 1), 'Дата', 'Верно', 'Вопросов', 'Баллы', 'Оценка', ...ENTRY_SEC.map(s => `${s.g} кл. ${s.t}, %`), 'Выходной контроль', 'Итоговый экзамен', 'Средний по экзаменам тем', 'Динамика', 'Источник'];
  const lines = rows.map(x => [x.fio, x.group, x.a.date ? new Date(x.a.date).toLocaleString('ru-RU') : '', x.a.right, x.a.n, x.a.score, x.a.grade, ...ENTRY_SEC.map(s => { const p = entryPct(x.sec[s.id]); return p == null ? '' : p; }), x.exit ? x.exit.score : '', x.fin ?? '', x.tavg ?? '', x.delta ?? '', x.src === 'net' ? 'сеть ' + orgW('g') : 'файл, ' + sigWord(x.auth, x.old)].map(q).join(';'));
  return '﻿' + [head.map(q).join(';'), ...lines].join('\r\n');
}
// повторная попытка (только на компьютере, где учётная запись курсанта): прежний результат сохраняется в истории
function entryReset(pid) {
  const k = testKey(pid), T = store.get(k, null); if (!T || !T.att) return false;
  const a = T.att.find(x => x.kind === 'entry'); if (!a) return false;
  a.kind = 'entry-old'; a.reset = new Date().toISOString(); store.set(k, T); return true;
}
const entryOf = pid => { const T = store.get(testKey(pid), null); return T && T.att ? T.att.find(x => x.kind === 'entry') : null; };
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-t]'); if (!b || SCREEN !== 'teacher') return; const d = b.dataset;
  if (d.t === 'egroup') { TEG = d.v; render(); }
  else if (d.t === 'eopen') tEntryOpen(d.v);
  else if (d.t === 'exitopen') { const p = plLocal(); if (!p) return toast('Выходной контроль открывается через план занятий: составьте план (раздел «План занятий»), и он уйдёт ' + who('dp') + ' по сети или файлом. Без плана контроль откроется сам после итогового экзамена.', 'bad');
    p.exit = !p.exit; plSave(p); toast(p.exit ? 'Выходной контроль открыт: ' + who('np') + ' увидят его, когда получат план (по сети - сразу, иначе - файлом плана).' : 'Выходной контроль закрыт.'); render(); }
  else if (d.t === 'ecsv') saveFile(`Входной_контроль_${new Date().toLocaleDateString('ru-RU').replace(/\./g, '-')}.csv`, tCsvEntry(), 'csv', 'Таблица для Excel');
  else if (d.t === 'ereset') { const p = profiles().find(x => x.id === d.v); if (p) fzAsk('Прежний результат останется в истории, а ' + who('n') + ' сможет пройти входной контроль ещё раз (с новым набором вопросов).', () => { entryReset(p.id); render(); toast('Входной контроль можно пройти заново'); }, { title: `Разрешить «${esc(p.fio)}» пройти контроль заново?`, yes: 'Разрешить', icon: 'rotate-ccw' }); }
});
