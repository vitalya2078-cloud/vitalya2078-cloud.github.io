/* =====================================================================
   Программа курсанта, 2.22 (TODO п. 64): попытки экзаменов по темам и экзамены по плану.
   Число попыток и «экзамены по плану» задаёт преподаватель в «Плане занятий» (plan.tries, plan.byPlan);
   без плана - EXAM_TRIES попытки. Дополнительную попытку даёт преподаватель («Курсанты» → «+1 попытка»): T.bonus.
   ===================================================================== */
const EXAM_TRIES = 3;
function examTries(topic) {
  if (topic === 'entry' || topic === 'exit') return null;
  let p = null; try { p = typeof plEff === 'function' ? plEff() : null; } catch (e) {}
  const lim = p && p.tries != null ? +p.tries : EXAM_TRIES; if (!lim) return null;
  const T = tsLoad(), used = T.att.filter(a => a.kind === 'exam' && String(a.topic) === String(topic)).length;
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
// кабинет: +1 попытка всем экзаменам курсанта (учётная запись на этом компьютере)
function examBonus(pid) { const k = testKey(pid), T = store.get(k, null) || { self: {}, att: [] }; T.bonus = (+(T.bonus || 0)) + 1; store.set(k, T); return T.bonus; }
