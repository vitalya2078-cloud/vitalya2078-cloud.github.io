/* ---------- Кабинет преподавателя: «План занятий» (п. 46) и документ «Календарно-тематический план» в УМК ----------
   Данные и вид у курсанта - plan.js. Здесь: составить план по порядку курса, поправить по неделям, перенести сроки ЛР
   в журнал (lw3d-tdue), отдать курсантам файлом или по сети, сохранить КТП в Word. */
const plNextMon = () => { const d = new Date(), k = (8 - d.getDay()) % 7 || 7; return plIso(plAdd(d, k)); };
let PE_START = '', PE_W = 18;
function peOpts() {
  const o = (v, t) => `<option value="${v}">${esc(t)}</option>`, T = Array.from({ length: 9 }, (_, i) => i + 1);
  return `<option value="">+ Добавить…</option><optgroup label="Лекция (конспект темы)">${T.map(t => o('note:' + t, `Тема ${t}. ${plTopic(t)}`)).join('')}</optgroup>
    <optgroup label="Лабораторная работа">${labNums().map(n => o('lab:' + n, `ЛР ${n}. ${labTitle(n)}`)).join('')}</optgroup>
    <optgroup label="Практическое занятие (задачи)">${T.map(t => o('task:' + t, `Задачи, тема ${t}. ${plTopic(t)}`)).join('')}</optgroup>
    <optgroup label="Тест (самопроверка)">${T.map(t => o('test:' + t, `Тест, тема ${t}. ${plTopic(t)}`)).join('')}</optgroup><optgroup label="Другое">${o('x:0', 'Своё занятие (контрольная, экскурсия…)')}</optgroup>`;
}
function peChip(x, i, j) {
  const short = x.k === 'note' ? `Лекция · тема ${x.v}` : x.k === 'lab' ? `ЛР ${x.v}` : x.k === 'task' ? `Задачи · тема ${x.v}` : x.k === 'test' ? `Тест · тема ${x.v}` : '';
  return `<span class="pe-it k-${x.k}" title="${esc(plText(x, 't'))}">${ic(PL_K[x.k][2])}${x.k === 'x' ? `<input class="inp pe-x" data-pe-x="${i}:${j}" value="${esc(x.t || '')}" placeholder="Название занятия" size="22">` : `<span>${short}</span>`}
    ${x.k === 'lab' ? `<input type="date" data-pe-due="${i}:${j}" value="${esc(x.due || '')}" title="Срок сдачи ЛР">` : ''}<button data-pe="del" data-v="${i}:${j}" title="Убрать">${ic('x')}</button></span>`;
}
function vTeacherPlan() {
  const p = plLocal();
  if (!PE_START) PE_START = plNextMon();
  if (!p) {
    ui.main.innerHTML = `<div class="head"><div><h1>План занятий</h1><p class="mute">Календарно-тематический план семестра и план самоподготовки ${who('gp')}.</p></div></div>
      <section class="fz-tile pe-empty">${ic('calendar')}<h2>План ещё не составлен</h2>
        <p>Программа расставит курс по неделям по порядку тем: лекция по конспекту, лабораторные работы со сроками сдачи, практическое занятие и тест в конце темы. Потом всё можно поправить.</p>
        <div class="pe-bar" style="justify-content:center"><label>Начало семестра <input class="inp" type="date" data-pe-f="start0" value="${PE_START}"></label><label>Недель <input class="inp" type="number" min="4" max="30" data-pe-f="w0" value="${PE_W}"></label></div>
        <div class="row" style="justify-content:center"><button class="btn" data-pe="auto">${ic('sparkles')} Составить по порядку курса</button><button class="btn line" data-pe="blank">Пустой план</button><button class="btn line" data-pe="load">${ic('upload')} Открыть файл плана</button></div></section>`;
    return;
  }
  const N = plNow(p), opts = peOpts();
  const rows = p.weeks.map((w, i) => `<tr class="${i === N.i && N.st === 'in' ? 'now' : ''}"><td class="pe-n">${i + 1}</td><td class="pe-d">${plWeek(p, i).txt}</td>
    <td><div class="pe-its">${(w.items || []).map((x, j) => peChip(x, i, j)).join('')}<select class="pe-add" data-fzs="1" data-pe-add="${i}">${opts}</select></div>
    <input class="pe-memo" data-pe-memo="${i}" value="${esc(w.memo || '')}" placeholder="Заметка для ${who('gp')} на эту неделю (необязательно)"></td></tr>`).join('');
  const net = typeof NET !== 'undefined' && (NET.lan || NET.demo);
  ui.main.innerHTML = `<div class="head uk-head"><div><h1>План занятий</h1><p class="mute">${who('np', 1)} видят его на главной во вкладке «На этой неделе»${net ? ' - по сети ' + orgW('g') + ' сразу' : ' - отдайте им файл плана'}.</p></div><div class="sp"></div>
      <button class="btn line" data-pe="file" title="Файл .lw3 для ${who('gp')}: «Открыть файл работы» на их компьютере">${ic('download')} Файл для ${who('gp')}</button><button class="btn" data-pe="word">${ic('file-text')} КТП в Word</button></div>
    <div class="pe-bar"><label>Начало <input class="inp" type="date" data-pe-f="start" value="${esc(p.start)}"></label><label>Недель <input class="inp" type="number" min="4" max="30" data-pe-f="w" value="${p.weeks.length}"></label>
      <label>${grpW('n', 1)} <input class="inp pe-g" data-pe-f="group" value="${esc(p.group || '')}" placeholder="все ${grpW('np')}"></label>
      <label title="Сколько раз ${who('n')} может сдавать экзамен по одной теме">Попыток экзамена <select class="inp" data-pe-f="tries">${[[1, '1'], [2, '2'], [3, '3'], [5, '5'], [0, 'без ограничения']].map(([v, t]) => `<option value="${v}" ${(p.tries ?? EXAM_TRIES) === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
      <label title="Экзамен по теме открывается в неделю теста по этой теме, итоговый - в последние две недели"><input type="checkbox" data-pe-f="byplan" ${p.byPlan ? 'checked' : ''}> Экзамены по плану</label><span class="sp"></span>
      <button class="btn line" data-pe="due" title="Сроки сдачи ЛР из плана - в журнал и сводку по ${grpW('d')}">${ic('calendar')} Сроки ЛР в журнал</button>
      <button class="btn ghost" data-pe="redo" title="Составить план заново по порядку курса">${ic('rotate-ccw')} Заново</button><button class="btn ghost" data-pe="drop" title="Удалить план">${ic('trash-2')}</button></div>
    <div class="pe-scroll"><table class="pe-t"><tr><th>Нед.</th><th>Даты</th><th>Занятия и задания</th></tr>${rows}</table></div>`;
  setTimeout(() => { const r = ui.main.querySelector('.pe-t tr.now'), s = ui.main.querySelector('.pe-scroll'); if (r && s && !s.scrollTop) s.scrollTop = Math.max(0, r.offsetTop - 60); }, 0);
}
const peBy = () => (typeof ukData === 'function' ? ukData().author : '') || '';
const peSet = fn => { const p = plLocal(); if (!p) return; fn(p); p.by = peBy(); plSave(p); setTimeout(render, 0); };   // render не в обработчике change: поле может терять фокус как раз сейчас
const peIJ = v => v.split(':').map(Number);
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-pe]'); if (!b || SCREEN !== 'teacher') return;
  const a = b.dataset.pe;
  if (a === 'auto' || a === 'blank') { const p = a === 'auto' ? plAuto(PE_START, PE_W) : { format: PL_FMT, v: 1, start: PE_START, weeks: Array.from({ length: PE_W }, () => ({ items: [], memo: '' })), group: '' }; p.by = peBy(); plSave(p); render(); }
  else if (a === 'load') pickFiles('plan');
  else if (a === 'redo') fzAsk('Все правки плана пропадут, занятия расставятся заново по порядку курса.', () => { const p = plLocal(); const q = plAuto(p.start, p.weeks.length); q.group = p.group || ''; q.by = peBy(); plSave(q); render(); }, { title: 'Составить заново?', yes: 'Заново', danger: true });
  else if (a === 'drop') fzAsk('План занятий будет удалён с этого компьютера. У ' + who('gp') + ', которые уже получили его файлом, он останется.', () => { store.set(PL_KEY, null); if (typeof netLocSet === 'function') { netLocSet('pdirty', true); netSync(); } render(); }, { title: 'Удалить план?', yes: 'Удалить', danger: true });
  else if (a === 'del') { const [i, j] = peIJ(b.dataset.v); peSet(p => p.weeks[i].items.splice(j, 1)); }
  else if (a === 'due') {
    const p = plLocal(), L = p.weeks.flatMap(w => w.items || []).filter(x => x.k === 'lab' && x.due);
    if (!L.length) return toast('В плане нет ЛР со сроками сдачи.', 'bad');
    fzAsk(`Сроки сдачи ${nPl(L.length, 'работы', 'работ', 'работ')} из плана заменят сроки в журнале и сводке по ${grpW('d')}.`, () => { const D = store.get(TDKEY, {}) || {}; L.forEach(x => { D[x.v] = x.due; }); store.set(TDKEY, D); toast(`${ic('circle-check')} Сроки ЛР перенесены в журнал`); render(); }, { title: 'Перенести сроки?', yes: 'Перенести' });
  }
  else if (a === 'file') { const p = plLocal(); saveFile(`План_занятий${p.group ? '_' + p.group.replace(/[^\wА-Яа-яЁё-]+/g, '_') : ''}.lw3`, plPack(p), 'lw3', 'Файл плана'); }
  else if (a === 'word') ukSaveDocx(ukDocKtp());
});
document.addEventListener('change', e => {
  const t = e.target; if (SCREEN !== 'teacher' || TLAB !== 'plan' || !t.dataset) return;
  const d = t.dataset;
  if (d.peF === 'start0') PE_START = t.value || plNextMon();
  else if (d.peF === 'w0') PE_W = Math.max(4, Math.min(30, +t.value || 18));
  else if (d.peF === 'start') {
    const p = plLocal(), a = plDate(p.start), b = plDate(t.value); if (!b) return render();
    const sh = Math.round((b - a) / PL_DAY);   // сдвинуть и сроки ЛР вместе с началом
    peSet(q => { q.start = t.value; q.weeks.forEach(w => (w.items || []).forEach(x => { if (x.due && plDate(x.due)) x.due = plIso(plAdd(plDate(x.due), sh)); })); });
  }
  else if (d.peF === 'w') {
    const p = plLocal(), n = Math.max(4, Math.min(30, +t.value || p.weeks.length)), lost = p.weeks.slice(n).reduce((s, w) => s + (w.items || []).length, 0);
    const go = () => peSet(q => { while (q.weeks.length < n) q.weeks.push({ items: [], memo: '' }); q.weeks.length = n; });
    if (lost) fzAsk(`В последних неделях есть занятия (${lost}) - они будут убраны из плана.`, go, { title: 'Сократить план?', yes: 'Сократить', danger: true }); else go();
  }
  else if (d.peF === 'group') peSet(q => { q.group = t.value.trim(); });
  else if (d.peF === 'tries') peSet(q => { q.tries = +t.value; });
  else if (d.peF === 'byplan') peSet(q => { q.byPlan = !!t.checked; });
  else if (d.peAdd != null && t.value) {
    const [k, v] = t.value.split(':'), x = { k, v: +v };
    if (k === 'lab') { const p = plLocal(); x.due = plIso(plAdd(plDate(p.start), 7 * Math.min(p.weeks.length, +d.peAdd + 2) - 1)); }
    if (k === 'x') { x.v = 0; x.t = ''; }
    peSet(p => p.weeks[+d.peAdd].items.push(x));
    if (k === 'x') setTimeout(() => { const el = ui.main.querySelector(`[data-pe-x="${d.peAdd}:${plLocal().weeks[+d.peAdd].items.length - 1}"]`); if (el) el.focus(); }, 0);
  }
  else if (d.peDue) { const [i, j] = peIJ(d.peDue); peSet(p => { p.weeks[i].items[j].due = t.value; }); }
  else if (d.peX) { const [i, j] = peIJ(d.peX); peSet(p => { p.weeks[i].items[j].t = t.value.trim(); }); }
  else if (d.peMemo != null) peSet(p => { p.weeks[+d.peMemo].memo = t.value.trim(); });
});

/* ---------- документ УМК «Календарно-тематический план» ---------- */
const PE_H = 2;   // академических часов на аудиторное занятие (в Word можно поправить)
function ukDocKtp() {
  const p = plLocal(), B = [...ukTitle('Календарно-тематический план', [ukDisc(), p && p.group ? `для ${grpW('g')} ${p.group}` : ''].filter(Boolean))];
  if (!p) { B.push({ k: 'p', r: ['План занятий ещё не составлен: откройте в кабинете раздел «План занятий» и составьте его по порядку курса.'] }); return { title: 'Календарно-тематический план', file: 'КТП', B }; }
  const rows = [['№ нед.', 'Даты', 'Вид занятия', 'Тема занятия', 'Часы', 'Самостоятельная работа ' + who('gp'), 'Отметка о выполнении']], H = { note: 0, lab: 0, task: 0, x: 0 };
  p.weeks.forEach((w, i) => {
    const L = (w.items || []).filter(x => x.k !== 'x' || x.t);
    if (!L.length) { rows.push([String(i + 1), plWeek(p, i).txt, '', w.memo || '', '', '', '']); return; }
    L.forEach((x, j) => {
      const aud = x.k !== 'test'; if (aud) H[x.k] += PE_H;
      const self = x.k === 'note' ? `Изучение конспекта темы ${x.v}` : x.k === 'lab' ? `Подготовка к допуску, оформление отчёта${x.due ? `; срок сдачи ${plDm(plDate(x.due))}` : ''}` : x.k === 'task' ? `Решение задач по теме ${x.v} (не менее трёх)` : x.k === 'test' ? 'Самопроверка в программе «Физпрактикум»' : '';
      rows.push([j ? '' : String(i + 1), j ? '' : plWeek(p, i).txt, x.k === 'test' ? 'Самостоятельная работа' : PL_K[x.k][1], plText(x, 't') + (j === L.length - 1 && w.memo ? `. ${w.memo}` : ''), aud ? String(PE_H) : '—', self, '']);
    });
  });
  const tot = H.note + H.lab + H.task + H.x;
  B.push({ k: 'p', r: [`Начало занятий ${plDate(p.start).toLocaleDateString('ru-RU')}, недель: ${p.weeks.length}. Аудиторных часов: ${tot} (лекции ${H.note}, лабораторные работы ${H.lab}, практические занятия ${H.task}${H.x ? `, прочие ${H.x}` : ''}). На каждое занятие отведено ${PE_H} ч; часы можно поправить в документе.`] },
    { k: 'tbl', rows, w: [5, 9, 13, 31, 5, 27, 10] },
    { k: 'p', ni: 1, sb: 12, r: [`Составитель: ${ukPh(ukData().pos, 'должность')} ${ukPh(ukData().author, 'звание, Фамилия И. О.')}`] });
  return { title: 'Календарно-тематический план', file: 'Календарно-тематический_план', B };
}
UK_DOCS.push(['ktp', 'Календарно-тематический план', 'calendar', 'По неделям семестра из раздела «План занятий»: лекции, ЛР, практические, контроль, самоподготовка']);
UK_GEN.ktp = ukDocKtp; UK_NEED.ktp = [];
