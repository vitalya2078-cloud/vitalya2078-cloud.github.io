/* =====================================================================
   «Класс сейчас» в кабинете преподавателя: плитка на каждого в сети училища -
   где он сейчас (работа и шаг, экзамен, конспект), кольцо хода, «просит помощи» горит.
   Данные - из файлов участников (net.js: now, help); без сети - демо-класс, как во «Флоте».
   ===================================================================== */
(function () {
  if (!TNAV.some(x => x[0] === 'now')) { const g = TNAVG.find(x => x[0] === '') || TNAVG[0]; g[1].push(['now', 'Класс сейчас', 'users']); TNAV.push(['now', 'Класс сейчас', 'users']); }
  const c = TGRP.find(x => x[0] === 'class'); if (c && !c[2].includes('now')) c[2].splice(1, 0, 'now');
})();
let CNOW_T = 0;
const cnowOn = u => u && u.at && Date.now() - Date.parse(u.at) < 5 * 60000;
function cnowRows() {
  const nl = typeof labNums === 'function' ? labNums().length : 14, J = typeof tJournal === 'function' ? tJournal() : [], byK = new Map(J.map(x => [tKey(x.fio, x.group), x]));
  const U = Object.values(NET.users || {}).filter(u => u.role === 's'), seen = new Set(), rows = [];
  const course = x => { if (!x) return 0; const done = Object.values(x.labs).filter(l => l.done).length; return Math.min(1, done / Math.max(1, nl)); };
  U.forEach(u => { const k = tKey(u.fio, u.group); seen.add(k); rows.push({ fio: u.fio, group: u.group || '', on: cnowOn(u), now: u.now || {}, at: u.at, p: course(byK.get(k)) }); });
  J.forEach(x => { const k = tKey(x.fio, x.group); if (!seen.has(k)) rows.push({ fio: x.fio, group: x.group || '', on: false, now: {}, p: course(x) }); });
  if (rows.length) return { rows, demo: false };
  // демо: как это будет выглядеть, пока никого нет в сети
  const names = ['Алексеев А. В.', 'Борисов Д. С.', 'Васильев И. П.', 'Григорьев М. А.', 'Дмитриев К. О.', 'Егоров Н. Р.', 'Жуков П. Л.', 'Зайцев С. Е.', 'Иванов Т. Г.', 'Козлов Ю. Д.', 'Лебедев Р. М.', 'Морозов Е. И.', 'Никитин А. А.', 'Орлов В. С.'];
  let s = 11; const rnd = () => (s = (s * 9301 + 49297) % 233280) / 233280, L = typeof LABS !== 'undefined' && LABS[8] ? 8 : (labNums()[0] || 1), st = (LABS[L] || {}).steps || [['', 'Опыт']];
  return { demo: true, rows: names.map((fio, i) => { const step = Math.floor(rnd() * st.length), off = i === 12;
    return { fio, group: 'демо', on: !off, p: rnd(), now: off ? {} : i === 9 ? { k: 'exam', topic: 4, i: 7, n: 20 } : { k: 'lab', n: L, step, steps: st.length, sn: st[step][1], done: step === st.length - 1 && rnd() > .5, help: i === 2 || i === 6 ? new Date(Date.now() - (i + 1) * 60000).toISOString() : '' } }; }) };
}
function cnowWhat(r) {
  const n = r.now || {};
  if (!r.on) return ['не в сети', ''];
  if (n.k === 'lab') return [`ЛР ${typeof labNo === 'function' ? labNo(n.n) : n.n} · шаг ${n.step + 1} из ${n.steps}`, n.done ? 'защищена' : n.sn || ''];
  if (n.k === 'exam' || n.k === 'test') return [n.k === 'exam' ? 'Экзамен' : 'Самопроверка', `${typeof n.topic === 'number' && typeof topicName === 'function' ? 'тема ' + n.topic + ' · ' : ''}вопрос ${(n.i || 0) + 1} из ${n.n || '?'}`];
  const P = { note: 'Конспект', notes: 'Конспекты', tasks: 'Практика', sims: 'Тренажёры', ref: 'Справочник', main: 'Главная', labs: 'Лаборатория', tests: 'Экзамены', helper: 'Помощник', chat: 'Чат', journal: 'Журнал' };
  return [P[n.k] || 'в программе', ''];
}
const cnowRing = (p, cls) => { const C = 2 * Math.PI * 20; return `<svg class="cn-ring ${cls || ''}" viewBox="0 0 48 48"><circle cx="24" cy="24" r="20"/><circle class="v" cx="24" cy="24" r="20" stroke-dasharray="${(C * Math.max(0, Math.min(1, p))).toFixed(1)} ${C.toFixed(1)}"/></svg>`; };
const cnowIni = fio => String(fio || '').trim().split(/\s+/).slice(0, 2).map(w => w[0] || '').join('').toUpperCase();
function cnowHtml() {
  const all = cnowRows(), groups = [...new Set(all.rows.map(x => x.group).filter(Boolean))], R = (TJG && !all.demo ? all.rows.filter(x => x.group === TJG) : all.rows).slice();
  const help = r => r.on && r.now && r.now.help;
  R.sort((a, b) => (help(b) ? 1 : 0) - (help(a) ? 1 : 0) || (b.on ? 1 : 0) - (a.on ? 1 : 0) || String(a.fio).localeCompare(String(b.fio), 'ru'));
  const on = R.filter(r => r.on).length, hp = R.filter(help).length, inLab = R.filter(r => r.on && r.now.k === 'lab'), ex = R.filter(r => r.on && (r.now.k === 'exam' || r.now.k === 'test')).length;
  const labN = inLab.length ? Object.entries(inLab.reduce((m, r) => (m[r.now.n] = (m[r.now.n] || 0) + 1, m), {})).sort((a, b) => b[1] - a[1])[0] : null;
  const tile = r => { const n = r.now || {}, [a, b] = cnowWhat(r), h = help(r), p = r.on && n.k === 'lab' ? (n.done ? 1 : (n.step + (n.step ? .5 : 0)) / n.steps) : r.on && n.n && n.k !== 'lab' ? (n.i || 0) / n.n : r.p;
    const mins = h ? Math.max(0, Math.round((Date.now() - Date.parse(n.help)) / 60000)) : 0;
    return `<div class="cn-t${r.on ? '' : ' off'}${h ? ' help' : ''}${n.done ? ' ok' : ''}" title="${esc(r.fio)}${r.group ? ' · ' + esc(r.group) : ''}"><div class="cn-av">${cnowRing(p)}<span>${esc(cnowIni(r.fio))}</span></div>
      <div class="cn-tx"><b>${esc(fltShortN(r.fio))}</b><span>${esc(a)}</span>${h ? `<em>${ic('hand')} просит помощи</em>` : b ? `<small>${esc(b)}</small>` : ''}</div>${h ? `<i class="cn-m">${mins ? mins + ' мин' : 'сейчас'}</i>` : ''}</div>`; };
  return `<div class="head"><div><h1>${R.length && !all.demo ? `${grpW('n', 1)} сейчас` : 'Класс сейчас'}</h1><p class="mute">Плитка - один ${who('n')}: где он сейчас и сколько прошёл. Кнопка «Позвать» в работе зажигает плитку.</p></div></div>
    ${groups.length > 1 && !all.demo ? `<div class="ttabs mb"><button data-t="jgroup" data-v="" class="${TJG ? '' : 'on'}">Все ${grpW('np')}</button>${groups.map(g => `<button data-t="jgroup" data-v="${esc(g)}" class="${TJG === g ? 'on' : ''}">${esc(g)}</button>`).join('')}</div>` : ''}
    <div class="cn-acts"><button class="btn line" data-cn="msg">${ic('message-square-text')} Сообщение ${grpW('d')}</button><button class="btn line" data-cn="proj">${ic('presentation')} Показать на проекторе</button>
      <button class="btn line cn-stop" data-cn="stop" ${ex || all.demo ? '' : 'disabled title="Сейчас никто не на экзамене"'}>${ic('circle-x')} Остановить экзамен${ex ? ` · ${ex}` : ''}</button><button class="btn line cn-px" data-cn="unproj">${ic('x')} Выйти из показа ${kbd('Esc')}</button></div>
    ${all.demo ? `<p class="cn-demo">${ic('sparkles')} Демо: так будет выглядеть ${grpW('n')}, когда ${who('np')} работают в сети училища.</p>` : ''}
    <div class="cn-wrap"><div class="cn-grid">${R.map(tile).join('') || `<p class="mute">Пока никого нет.</p>`}</div>
      <aside class="cn-side">
        <div class="cn-st"><b>${on}<small> / ${R.length}</small></b><span>в сети</span></div>
        <div class="cn-st${hp ? ' hot' : ''}"><b>${hp}</b><span>${hp ? 'просят помощи' : 'никто не зовёт'}</span></div>
        <div class="cn-st"><b>${inLab.length}</b><span>${labN ? `в работе · чаще всего ЛР ${typeof labNo === 'function' ? labNo(+labN[0]) : labN[0]}` : 'в лабораторной работе'}</span></div>
        ${ex ? `<div class="cn-st"><b>${ex}</b><span>на экзамене или самопроверке</span></div>` : ''}
        <p class="mute small">${netOnline() ? `Обновляется само раз в ~40 секунд.` : `${ic('circle-x')} Компьютер не в сети училища: плитки оживут, когда сеть появится.`}</p>
      </aside></div>`;
}
const fltShortN = fio => (typeof fltShort === 'function' ? fltShort(fio) : String(fio || ''));
function vTeacherNow() {
  ui.main.innerHTML = cnowHtml();
  clearInterval(CNOW_T); CNOW_T = setInterval(() => { if (SCREEN !== 'teacher' || TLAB !== 'now' || !$('.cn-wrap')) { clearInterval(CNOW_T); return; } const y = ui.main.scrollTop; ui.main.innerHTML = cnowHtml(); ui.main.scrollTop = y; }, 8000);
}
const _cnowVTL = vTeacherLab;
vTeacherLab = function () { if (TLAB === 'now') return vTeacherNow(); return _cnowVTL.apply(this, arguments); };

/* ---- 3.0.2 (концепт): «Сообщение группе», «Показать на проекторе», «Остановить экзамен» ----
   Сообщение и остановка уходят в чат группы (комната g:<группа>) в своём файле преподавателя: курсанты видят его как сообщение,
   а команда stopexam завершает идущий экзамен (засчитывается то, на что успели ответить) - net.js, netCmds(). */
function cnowGroups() {   // кому: выбранная вкладка или группы тех, кто сейчас в сети
  if (TJG) return [TJG];
  const R = cnowRows(); if (R.demo) return [];
  const on = [...new Set(R.rows.filter(r => r.on && r.group).map(r => r.group))]; return on.length ? on : [...new Set(R.rows.map(r => r.group).filter(Boolean))];
}
function cnowSend(t, cmd) {
  const me = typeof netMe === 'function' ? netMe() : null, G = cnowGroups(); if (!me || !G.length) return 0;
  const ms = netLoc('msgs:' + me.id, []), ts = new Date().toISOString();
  G.forEach(g => ms.push(Object.assign({ id: netId(Date.now() + g + t), to: 'g:' + g.toLowerCase(), t: t.slice(0, 2000), ts }, cmd ? { cmd } : {})));
  netLocSet('msgs:' + me.id, ms.slice(-300)); netLocSet('dirty', true); netSync(); return G.length;
}
function cnowProj(on) { document.body.classList.toggle('cn-proj', !!on); }
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-cn]'); if (!b) return;
  const demo = cnowRows().demo, G = cnowGroups(), to = G.length ? G.join(', ') : '';
  switch (b.dataset.cn) {
    case 'proj': cnowProj(true); break;
    case 'unproj': cnowProj(false); break;
    case 'msg': modal(`Сообщение ${grpW('d')}${to ? ' ' + esc(to) : ''}`, `<div class="nj-ed"><label>${demo ? 'Демо: сообщение никуда не уйдёт - сети нет.' : `Придёт в чат ${grpW('g')} и всплывёт у каждого на экране.`}<textarea id="cn-mt" rows="4" maxlength="600" placeholder="Например: через 5 минут сдаём отчёты"></textarea></label></div>`,
      `<button class="btn" data-cn="msgok">${ic('check')} Отправить</button>`); setTimeout(() => { const i = $('#cn-mt'); if (i) i.focus(); }, 0); break;
    case 'msgok': { const t = ($('#cn-mt') || {}).value || ''; if (!t.trim()) return; closeModal();
      if (demo) { toast('Демо: в сети никого нет, сообщение не отправлено.'); break; }
      const n = cnowSend(t.trim()); toast(n ? `${ic('check')} Отправлено: ${esc(to)}` : 'Некому отправить: нет групп в сети.', n ? '' : 'bad'); break; }
    case 'stop': fzAsk(`Экзамен закончится у всех ${who('gp')}${to ? ' ' + grpW('g') + ' ' + esc(to) : ''}, кто сейчас его сдаёт. Засчитается то, на что они успели ответить.`, () => {
        if (demo) { toast('Демо: в сети никого нет.'); return; }
        const n = cnowSend('Преподаватель остановил экзамен. Засчитаны ответы, которые вы успели дать.', 'stopexam'); toast(n ? `${ic('check')} Команда отправлена - экзамен остановится в течение минуты` : 'Некому отправить.', n ? '' : 'bad'); }, { title: 'Остановить экзамен?', yes: 'Остановить' }); break;
  }
});
document.addEventListener('keydown', e => { if (e.key === 'Escape' && document.body.classList.contains('cn-proj')) { e.preventDefault(); e.stopImmediatePropagation(); cnowProj(false); } }, true);
