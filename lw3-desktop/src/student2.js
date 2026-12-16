/* =====================================================================
   Программа курсанта, 2.22 (TODO п. 64): попытки экзаменов по темам и экзамены по плану.
   Число попыток и «экзамены по плану» задаёт преподаватель в «Плане занятий» (plan.tries, plan.byPlan);
   без плана - EXAM_TRIES попытки. Дополнительную попытку даёт преподаватель («Курсанты» → «+1 попытка»): T.bonus.
   ===================================================================== */
const EXAM_TRIES = 3;
/* 2.23: учёт попыток на компьютере ведётся по ФИО и классу, а не по учётной записи - новая (или удалённая и
   заведённая заново) запись того же курсанта лишних попыток не даёт; номер попытки уходит в файл экзамена */
const EXLOG = 'lw3d-exlog';
const exWho = (fio, group) => String(fio || '').toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ').trim() + '|' + String(group || '').trim().toLowerCase();
function exLogN(topic) { return PROFILE ? +(store.get(EXLOG, {})[exWho(PROFILE.fio, PROFILE.group) + '|' + topic] || 0) : 0; }
function exLogAdd(topic, used) { if (!PROFILE) return 0; const L = store.get(EXLOG, {}), k = exWho(PROFILE.fio, PROFILE.group) + '|' + topic; L[k] = Math.max(+(L[k] || 0), used || 0) + 1; store.set(EXLOG, L); return L[k]; }
function examTries(topic) {
  if (topic === 'entry' || topic === 'exit') return null;
  let p = null; try { p = typeof plEff === 'function' ? plEff() : null; } catch (e) {}
  const lim = p && p.tries != null ? +p.tries : EXAM_TRIES; if (!lim) return null;
  const T = tsLoad(), used = Math.max(T.att.filter(a => a.kind === 'exam' && String(a.topic) === String(topic)).length, exLogN(topic));
  return { lim: lim + (+(T.bonus || 0)), used, left: Math.max(0, lim + (+(T.bonus || 0)) - used) };
}
// неделя, с которой экзамен открыт по плану (null - открыт)
function examPlanWeek(topic) {
  let p = null; try { p = typeof plEff === 'function' ? plEff() : null; } catch (e) {} if (!p || !p.byPlan) return null;
  const N = plNow(p), W = p.weeks.length;
  let w = topic === 'final' ? Math.max(0, W - 2) : p.weeks.findIndex(x => (x.items || []).some(i => i.k === 'test' && String(i.v) === String(topic)));
  if (w < 0) return null;
  const cur = N.st === 'before' ? -1 : N.st === 'after' ? W : N.i;
  return cur >= w ? null : { w, txt: plWeek(p, w).txt };
}
function examLock(topic) {
  const w = examPlanWeek(topic); if (w) return `Экзамен ${topic === 'final' ? 'итоговый' : 'по теме ' + topic} откроется по плану занятий: неделя ${w.w + 1} (${w.txt}). Пока - самопроверка.`;
  const t = examTries(topic); if (t && !t.left) return `Попытки экзамена ${topic === 'final' ? 'итогового' : 'по теме ' + topic} закончились (${t.used} из ${t.lim}). Ещё одну может дать преподаватель.`;
  return '';
}
// подпись под кнопкой «Экзамен»: сколько попыток осталось
function examBtnNote(topic) {
  const w = examPlanWeek(topic); if (w) return `<small class="fz-tries fzt-no" title="Откроется по плану занятий">${ic('lock')} с ${w.txt}</small>`;
  const t = examTries(topic); if (!t) return '';
  return `<small class="fz-tries ${t.left ? '' : 'fzt-no'}" title="Попыток экзамена: ${t.lim}">${t.left ? `попыток: ${t.left} из ${t.lim}` : `${ic('lock')} попытки закончились`}</small>`;
}
// то же коротко - внутри кнопки «Экзамен» в таблице тем (кнопки «Самопроверка» и «Экзамен» на одной линии)
function examBtnTag(topic) {
  const w = examPlanWeek(topic); if (w) return { h: `<span class="fz-xt no">${ic('lock')}</span>`, title: `Экзамен откроется по плану занятий: ${w.txt}` };
  const t = examTries(topic); if (!t) return { h: '', title: '' };
  return { h: `<span class="fz-xt ${t.left ? '' : 'no'}">${t.left}/${t.lim}</span>`, title: t.left ? `Осталось попыток: ${t.left} из ${t.lim}` : 'Попытки экзамена закончились - ещё одну может дать преподаватель' };
}
// кабинет: +1 попытка всем экзаменам курсанта (учётная запись на этом компьютере)
function examBonus(pid) { const k = testKey(pid), T = store.get(k, null) || { self: {}, att: [] }; T.bonus = (+(T.bonus || 0)) + 1; store.set(k, T); return T.bonus; }

/* =====================================================================
   Главная курсанта, 2.22 (TODO п. 66, 70, 78): одна область «Что делать сейчас».
   Порядок: входной контроль → задания преподавателя → выходной контроль → план этой недели → следующая ЛР → работа над ошибками.
   Первый пункт - крупно с единственной оранжевой кнопкой (Enter), остальные - строками.
   ===================================================================== */
function fzNowList() {
  const out = [], P = PROFILE;
  try { if (typeof entryAtt === 'function' && !entryAtt() && (typeof entryOn !== 'function' || entryOn())) out.push({ tag: 'Сначала', ic: 'list-checks', t: 'Пройдите входной контроль', s: `${entryNum()} вопросов по школьной физике ${entryRange()}. Преподаватель увидит, с чем вы пришли на курс, и в конце сравнит с выходным.`, go: c => `<button class="${c}" data-d="page" data-v="entry">Начать</button>` }); } catch (e) {}
  try { if (typeof asgMine === 'function') asgMine().filter(x => !x.done).forEach(x => out.push({ tag: 'Задание преподавателя', ic: asgKinds[x.k][0], t: asgText(x), s: `${x.due ? `Срок - ${asgDueTxt(x.due)}` : 'Без срока'}${x.by ? ` · ${x.by}` : ''}`, late: x.due && asgLate(x.due), asg: x.id, go: c => asgGo(x, c) })); } catch (e) {}
  try { if (typeof exitCan === 'function' && exitCan()) out.push({ tag: 'Конец курса', ic: 'list-checks', t: 'Пройдите выходной контроль', s: 'Те же разделы, что на входном, - посмотрите, что изменилось за курс.', go: c => `<button class="${c}" data-d="page" data-v="entry">Начать</button>` }); } catch (e) {}
  try {
    const p = typeof plEff === 'function' ? plEff() : null;
    if (p) { const N = plNow(p); if (N.st === 'in') (p.weeks[N.i].items || []).filter(x => x.k !== 'x' && !(x.k === 'lab' && !LABS[x.v])).forEach(x => { const s = plSt(x); if (!s.done) out.push({ tag: 'По плану на этой неделе', ic: PL_K[x.k][2], t: plText(x), s: `По плану, неделя ${N.i + 1} · ${s.t}`, late: s.late, go: c => plGo(x, c), lab: x.k === 'lab' ? x.v : 0 }); });
      if (N.st === 'in' && p.weeks[N.i].memo) out.push({ tag: 'Заметка преподавателя', ic: 'calendar', t: p.weeks[N.i].memo, s: `По плану, неделя ${N.i + 1}`, go: () => '' }); }
  } catch (e) {}
  const n = fzNext();
  if (n && !out.some(x => x.lab === n)) { const S = labState(n, P.id), on = S && S.max;
    out.push({ tag: on ? 'Продолжить' : 'Следующая работа', ic: 'flask-conical', cover: n, t: `ЛР № ${labNo(n)}. ${labTitle(n)}`, s: on ? labStatus(n, S) : FZWHY || 'Работа ещё не начата.', go: c => `<button class="${c}" data-d="lab" data-v="${n}">${on ? 'Продолжить' : 'Начать'}</button>` }); }
  try { const T = tsLoad(), w = BANK ? bankTopicsOn().map(tp => [tp, bankTopic(tp.id).filter(q => T.self[q.id] === 0).length]).filter(x => x[1]).sort((a, b) => b[1] - a[1])[0] : null;
    if (w) out.push({ tag: 'Повторить', ic: 'rotate-ccw', t: `Работа над ошибками: ${w[0].title}`, s: `Ошибок в самопроверке: ${w[1]}`, go: c => `<button class="${c}" data-fz="selfw" data-v="${w[0].id}">Решать</button>` }); } catch (e) {}
  return out;
}
function fzNowHtml() {
  const L = fzNowList(), m = L[0], rest = L.slice(1, 5), hasPlan = typeof plEff === 'function' && !!plEff();
  const done = typeof asgMine === 'function' ? asgMine().filter(x => x.done) : [];
  const mk = (x, big) => x.asg ? `<button class="btn ${big ? 'line' : 'ghost'} fz-ndone" data-asg="done" data-v="${x.asg}" title="Отметить: сделано">${ic('check')}${big ? ' Сделано' : ''}</button>` : '';
  const main = m ? `<div class="fz-nwm${m.late ? ' late' : ''}">${m.cover ? `<img src="${cover(m.cover)}" alt="">` : `<span class="fz-nbig">${ic(m.ic)}</span>`}<div>
      <span class="fz-n">${esc(m.tag)}${m.late ? ' · срок прошёл' : ''}</span><h2>${esc(m.t)}</h2><p>${esc(m.s)}</p>
      <div class="fz-nact">${(m.go('btn cta') || '').replace('<button ', '<button data-go ').replace('</button>', ` ${ic('chevron-right')}<kbd class="fz-kb">Enter</kbd></button>`)}${mk(m, true)}</div></div></div>`
    : `<div class="fz-nwm"><span class="fz-nbig">${ic('circle-check')}</span><div><span class="fz-n">Всё сделано</span><h2>Все лабораторные работы защищены</h2><p>Результаты - в разделе «Мои результаты».</p><div class="fz-nact"><button class="btn" data-d="page" data-v="results" data-go>Мои результаты</button></div></div></div>`;
  const row = x => `<div class="fz-nrow${x.late ? ' late' : ''}"><span class="fz-nic">${ic(x.ic)}</span><div><b title="${esc(x.t)}">${esc(x.t)}</b><small>${esc(x.tag === 'Следующая работа' || x.tag === 'Продолжить' ? x.s : x.s)}</small></div>${x.go('btn line') || ''}${mk(x)}</div>`;
  return `<section class="fz-tile fz-now"><div class="fz-wh"><h2>Что делать сейчас</h2>${hasPlan ? `<button class="btn ghost" data-pl="all">${ic('calendar')} Весь план</button>` : ''}</div>
    ${main}${rest.length ? `<div class="fz-nrows">${rest.map(row).join('')}</div>` : ''}
    ${done.length ? `<p class="fz-ndl">${ic('circle-check')} Сделано заданий преподавателя: ${done.length}${done.some(x => x.mark) ? ` <button class="lnk" data-asg="list">показать</button>` : ''}</p>` : ''}</section>`;
}
