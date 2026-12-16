/* ---------- Календарно-тематический план и план самоподготовки (п. 46) ----------
   Преподаватель расставляет по неделям семестра темы, ЛР, практические занятия и тесты (кабинет → «План занятий», plan-edit.js).
   План хранится на компьютере (lw3d-plan), уходит курсантам файлом .lw3 («Открыть файл работы») или по сети училища.
   Курсант видит на главной вкладку «На этой неделе» в блоке «Что повторить» и окно «Весь план» с отметками, что уже сделано.
   Пункт недели: { k: 'note' | 'lab' | 'task' | 'test' | 'x', v: номер темы или ЛР, due: срок ЛР 'ГГГГ-ММ-ДД', t: текст для 'x' }. */
const PL_KEY = 'lw3d-plan', PL_FMT = 'fz-plan', PL_DAY = 864e5;
const PL_TOPICS = ['Механика', 'Электростатика и постоянный ток', 'Электромагнетизм', 'Молекулярная физика и термодинамика', 'Колебания и волны', 'Волновая оптика', 'Квантовая физика', 'Физика твёрдого тела', 'Атомное ядро и элементарные частицы'];
// вид пункта: [для курсанта, вид занятия в КТП, значок]
const PL_K = { note: ['Конспект', 'Лекция', 'book-open'], lab: ['Лабораторная работа', 'Лабораторная работа', 'flask-conical'], task: ['Задачи', 'Практическое занятие', 'square-function'], test: ['Тест', 'Контроль знаний', 'list-checks'], x: ['Занятие', 'Занятие', 'pencil'] };
// задачи сборника по темам: буква номера задачи → тема (если раздел задач ещё не загружен)
const PL_TKP = { f: 1, e: 2, m: 3, g: 4, k: 5, o: 6, q: 7, s: 8, n: 9 };

const plIso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const plDate = s => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(String(s || '')); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; };
const plDm = d => `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}`;
const plAdd = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const plTopic = n => (typeof NOTES !== 'undefined' && NOTES && NOTES.byId && NOTES.byId['t' + n] ? NOTES.byId['t' + n].title : '') || (n > 9 && typeof tpTitle === 'function' ? tpTitle(n) : '') || PL_TOPICS[n - 1] || `Тема ${n}`;   // школьные темы (71+) - из курса
const plOk = p => !!(p && p.format === PL_FMT && plDate(p.start) && Array.isArray(p.weeks) && p.weeks.length);
const plLocal = () => { const p = store.get(PL_KEY, null); return plOk(p) ? p : null; };
function plSave(p) { p.format = PL_FMT; p.v = 1; p.at = new Date().toISOString(); store.set(PL_KEY, p); if (typeof netLocSet === 'function') { netLocSet('pdirty', true); if (typeof netSync === 'function') netSync(); } }
/* план, который видит курсант: свой на компьютере или опубликованный преподавателем в сети (для его класса - новее) */
function plEff() {
  let p = plLocal();
  const L = typeof NET !== 'undefined' && NET.plans ? Object.values(NET.plans) : [];
  if (L.length && typeof PROFILE !== 'undefined' && PROFILE) {
    const g = (typeof netGroup === 'function' ? netGroup(PROFILE.group || '') : String(PROFILE.group || '')).toLowerCase();
    const mine = L.filter(x => plOk(x) && (!x.group || (typeof netGroup === 'function' ? netGroup(x.group) : x.group).toLowerCase() === g))
      .sort((a, b) => (b.group ? 1 : 0) - (a.group ? 1 : 0) || String(b.at || '').localeCompare(String(a.at || '')))[0];
    if (mine && (!p || mine.group || String(mine.at || '') > String(p.at || ''))) p = mine;
  }
  return p;
}
/* неделя i плана: даты с понедельника (с даты начала) по воскресенье */
function plWeek(p, i) { const a = plAdd(plDate(p.start), 7 * i); return { a, b: plAdd(a, 6), txt: `${plDm(a)}–${plDm(plAdd(a, 6))}` }; }
/* где мы сейчас: номер недели и состояние (до начала, идёт, план закончился) */
function plNow(p, today) {
  const t = today || new Date(), d0 = plDate(p.start), k = Math.floor((new Date(t.getFullYear(), t.getMonth(), t.getDate()) - d0) / PL_DAY / 7 + 1e-9);
  if (k < 0) return { i: 0, st: 'before' };
  if (k >= p.weeks.length) return { i: p.weeks.length - 1, st: 'after' };
  return { i: k, st: 'in' };
}
/* распределить курс по неделям по порядку тем: в теме - лекция (конспект), её ЛР по одной в неделю, в конце темы - задачи и тест.
   Срок ЛР - конец следующей недели. 18 недель - ровно одна «единица» темы в неделю. */
function plAuto(start, W) {
  const units = [];
  for (let t = 1; t <= 9; t++) {
    const labs = labNums().filter(n => LAB_TOPIC[n] === t), u = Math.max(1, labs.length);
    for (let j = 0; j < u; j++) {
      const it = [];
      if (!j) it.push({ k: 'note', v: t });
      if (labs[j]) it.push({ k: 'lab', v: labs[j] });
      if (j === u - 1) it.push({ k: 'task', v: t }, { k: 'test', v: t });
      units.push(it);
    }
  }
  const weeks = Array.from({ length: W }, () => ({ items: [], memo: '' })), d0 = plDate(start);
  units.forEach((it, u) => { const w = Math.min(W - 1, Math.floor(u * W / units.length)); it.forEach(x => { if (x.k === 'lab') x.due = plIso(plAdd(d0, 7 * Math.min(W, w + 2) - 1)); weeks[w].items.push(x); }); });
  return { format: PL_FMT, v: 1, start, weeks, group: '', by: '' };
}
/* подпись пункта: для курсанта (что сделать) и для преподавателя (содержание занятия) */
function plText(x, who) {
  const T = who === 't';
  if (x.k === 'note') return T ? `Тема ${x.v}. ${plTopic(x.v)}` : `Конспект темы ${x.v}: ${plTopic(x.v)}`;
  if (x.k === 'lab') return `ЛР ${x.v}. ${LABS[x.v] ? labTitle(x.v) : ''}`;
  if (x.k === 'task') return T ? `Решение задач по теме ${x.v}. ${plTopic(x.v)}` : `Задачи по теме ${x.v}: ${plTopic(x.v)}`;
  if (x.k === 'test') return T ? `Тест по теме ${x.v}. ${plTopic(x.v)}` : `Самопроверка по теме ${x.v}: ${plTopic(x.v)}`;
  return String(x.t || '');
}
/* что курсанту сделать по пункту - и сделано ли (по его же данным на этом компьютере) */
function plSt(x) {
  const P = typeof PROFILE !== 'undefined' && PROFILE;
  if (x.k === 'note') { const r = P && typeof nRead === 'function' ? nRead()[typeof noteAlias === 'function' ? noteAlias('t' + x.v) : 't' + x.v] : 0; return { done: !!r, t: r ? 'прочитан' : 'прочитать к занятию' }; }
  if (x.k === 'lab') {
    const S = P && LABS[x.v] ? labState(x.v, P.id) : null, done = !!(S && S.done), go = !!(S && !done && (S.max || 0) > 0);
    const due = plDate(x.due), late = !done && due && Date.now() > plAdd(due, 1).getTime();
    return { done, late, t: (done ? 'защищена' : go ? 'в работе' : 'подготовить допуск') + (!done && due ? ` · срок ${plDm(due)}` : '') };
  }
  if (x.k === 'test') {
    const q = typeof bankTopic === 'function' ? bankTopic(x.v) : [], S = typeof tsLoad === 'function' && P ? tsLoad().self : {}, a = q.filter(z => S[z.id] != null).length, need = Math.min(10, q.length || 10);
    return { done: a >= need, t: q.length ? `отвечено ${a} из ${q.length}` : 'самопроверка' };
  }
  if (x.k === 'task') {
    let d = 0, n = 0;
    if (P && typeof tkTopicList === 'function') { const l = tkTopicList(x.v); n = l.length; d = l.filter(t => { const W = tkWork(t.id); return W && W.done; }).length; }
    else if (P) { const A = store.get(workKey(P.id) + '-tasks', {}) || {}; d = Object.keys(A).filter(id => PL_TKP[id[0]] === x.v && /^[a-z]\d+$/.test(id) && A[id] && A[id].done).length; }
    return { done: d >= 3, t: d ? `решено ${d}${n ? ' из ' + n : ''}` : 'решить 3 задачи' };
  }
  return { done: false, t: '' };
}
/* кнопка перехода к пункту */
function plGo(x, cls = 'btn line') {
  if (x.k === 'note') return `<button class="${cls}" data-d="note" data-v="t${x.v}">Читать</button>`;
  if (x.k === 'lab') return LABS[x.v] ? `<button class="${cls}" data-d="lab" data-v="${x.v}">Открыть</button>` : '';
  if (x.k === 'test') return `<button class="${cls}" data-fz="self" data-v="${x.v}">Решать</button>`;
  if (x.k === 'task') return `<button class="${cls}" data-pl="tasks" data-v="${x.v}">Задачи</button>`;
  return '';
}
const plRow = x => { const s = plSt(x); return `<div class="fz-rp pl-row${s.done ? ' done' : ''}${s.late ? ' late' : ''}"><span class="fz-tn pl-ic k-${x.k}">${ic(s.done ? 'check' : PL_K[x.k][2])}</span><div><b title="${esc(plText(x))}">${esc(plText(x))}</b><small>${esc(PL_K[x.k][0])}${s.t ? ' · ' + esc(s.t) : ''}</small></div>${s.done ? '' : plGo(x)}</div>`; };

/* вкладка «На этой неделе» в блоке «Что повторить» на главной */
function plTabHtml(p) {
  const N = plNow(p), w = p.weeks[N.i], W = plWeek(p, N.i), L = w.items || [];
  const head = N.st === 'before' ? `План начнётся ${plDm(plDate(p.start))} · неделя 1` : N.st === 'after' ? `Семестр по плану закончился · неделя ${N.i + 1}` : `Неделя ${N.i + 1} из ${p.weeks.length} · ${W.txt}`;
  // на главной место есть на три строки: если пунктов больше - две несделанные первыми и строка «ещё»
  const ord = L.map(x => [x, plSt(x).done]).sort((a, b) => a[1] - b[1]).map(a => a[0]), show = L.length > 3 ? ord.slice(0, 2) : L;
  return `<p class="pl-wk">${ic('calendar')} ${head}${w.memo ? ` · <i title="${esc(w.memo)}">${esc(w.memo)}</i>` : ''}</p>
    ${show.length ? show.map(plRow).join('') : '<p class="mute small pl-free">На этой неделе по плану заданий нет.</p>'}
    ${L.length > show.length ? `<button class="lnk pl-more" data-pl="all">И ещё ${nPl(L.length - show.length, 'задание', 'задания', 'заданий')} на этой неделе ${ic('chevron-right')}</button>` : ''}`;
}
/* окно «Весь план» - план самоподготовки на семестр */
function plAll() {
  const p = plEff(); if (!p) return;
  const N = plNow(p); let all = 0, done = 0;
  const body = p.weeks.map((w, i) => {
    const W = plWeek(p, i), L = w.items || []; L.forEach(x => { if (x.k !== 'x') { all++; if (plSt(x).done) done++; } });
    return `<section class="pl-w${i === N.i && N.st === 'in' ? ' now' : ''}${i < N.i || N.st === 'after' ? ' past' : ''}" ${i === N.i ? 'id="pl-now"' : ''}><h3><span>Неделя ${i + 1}</span><small>${W.txt}</small>${i === N.i && N.st === 'in' ? '<em>сейчас</em>' : ''}</h3>
      ${w.memo ? `<p class="pl-memo">${esc(w.memo)}</p>` : ''}${L.length ? L.map(plRow).join('') : '<p class="mute small">Заданий нет.</p>'}</section>`;
  }).join('');
  modal(`${ic('calendar')} План самоподготовки`, `<p class="mute">${p.by ? `Составил ${esc(p.by)}. ` : ''}Начало ${plDm(plDate(p.start))}, недель: ${p.weeks.length}. Выполнено ${done} из ${all}. Отметки ставятся сами: прочитан конспект, защищена ЛР, решены задачи, пройдена самопроверка.</p><div class="pl-all">${body}</div>`,
    `<button class="btn line" data-d="import" title="Загрузить план из файла преподавателя (.lw3)">${ic('upload')} Файл плана</button>`);
  setTimeout(() => { const e = $('#pl-now'); if (e && e.scrollIntoView) e.scrollIntoView({ block: 'start' }); }, 0);
}
/* план из файла (кнопка «Открыть файл работы» / «Файл плана») */
function plImport(text) {
  let d; try { d = JSON.parse(text); } catch (e) { return toast('Файл повреждён.', 'bad'); }
  if (!plOk(d)) return toast('Это не файл плана занятий.', 'bad');
  const go = () => { store.set(PL_KEY, Object.assign({}, d, { at: d.at || new Date().toISOString() })); lsSet('fz-rptab', 'plan'); $('#modal').hidden = true; toast(`${ic('circle-check')} План занятий загружен: недель ${d.weeks.length}, начало ${plDm(plDate(d.start))}`); render(); };
  if (plLocal() && SCREEN !== 'teacher') return fzAsk('На этом компьютере уже есть план занятий. Заменить его планом из файла?', go, { title: 'Заменить план?', yes: 'Заменить' });
  go();
}
const plPack = p => JSON.stringify({ format: PL_FMT, v: 1, at: p.at || new Date().toISOString(), start: p.start, group: p.group || '', by: p.by || '', weeks: p.weeks });

document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-pl]'); if (!b) return;
  const a = b.dataset.pl;
  if (a === 'tab') { lsSet('fz-rptab', b.dataset.v); render(); }
  else if (a === 'all') plAll();
  else if (a === 'tasks') {   // TKF объявлен в разделе задач (js/work.js): до его загрузки тему берёт из localStorage
    const v = +b.dataset.v; lsSet('fz-tkf', v); $('#modal').hidden = true;
    fzChunk('work').then(() => { if (typeof tkTopicList === 'function') TKF = v; PAGE = 'tasks'; TK = ''; NOTE = ''; SCREEN = 'labs'; render(); ui.main.scrollTop = 0; });
  }
});
