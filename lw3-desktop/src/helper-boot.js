/* =====================================================================
   Помощник: кнопка в углу и Ctrl+Пробел. Сам Помощник (ядро, окно, карта знаний) подгружается
   при первом открытии - js/helper.js и helper/kb.json, чтобы не замедлять запуск программы.
   ===================================================================== */
// где сейчас курсант: для ответов «вернёмся к …», подсказок по месту и запрета на экзамене, допуске и защите
function hpCtx() {
  const c = { name: PROFILE && PROFILE.fio && String(PROFILE.fio).split(/\s+/)[1] ? ', ' + String(PROFILE.fio).split(/\s+/).slice(1, 3).join(' ') : '', where: 'курсу', whereN: '' };
  if (SCREEN === 'test') { c.locked = true; c.where = 'тестам'; }
  else if (SCREEN === 'work' && typeof curLab === 'function') {
    try { const L = curLab(), S = L.S(); const st = S && L.steps[S.step][0]; c.lab = LAB; c.step = st; c.note = 'l' + LAB; c.where = 'ЛР ' + LAB; c.whereN = 'ЛР ' + LAB + (st ? ', шаг «' + ((L.steps[S.step] || [])[1] || st) + '»' : '');
      if (st === 'admit' || st === 'concl') c.locked = true; } catch (e) { /* работа ещё не открыта */ }
  } else if (SCREEN === 'rbmk' || (SCREEN === 'labs' && PAGE === 'rbmk')) { c.where = 'тренажёру РБМК'; c.whereN = 'Тренажёр РБМК'; c.rb = true; }
  else if (SCREEN === 'labs' && PAGE === 'notes' && typeof NOTE === 'string' && NOTE) { c.note = NOTE; const n = NOTES && NOTES.byId && NOTES.byId[NOTE]; c.where = 'конспекту'; c.whereN = 'Конспект' + (n ? ' «' + n.title + '»' : ''); if (/^t\d$/.test(NOTE)) c.topic = +NOTE.slice(1); if (/^l\d+$/.test(NOTE)) c.lab = +NOTE.slice(1); }
  else if (SCREEN === 'labs' && PAGE === 'tasks') { c.where = 'задачам'; c.whereN = 'Практические занятия'; c.task = typeof TK === 'string' ? TK : ''; }
  else if (SCREEN === 'labs' && PAGE === 'tests') { c.where = 'тестам'; c.whereN = 'Тесты и экзамены'; }
  else if (SCREEN === 'teacher') { c.where = 'кабинету'; c.whereN = 'Кабинет преподавателя'; c.teacher = true; }
  return c;
}
function hpOpen(q) {
  fzChunk('helper').then(ok => { if (ok) hpShow(q); else toast('Не удалось открыть Помощника: файл программы повреждён. Переустановите программу.', 'bad'); });
}
// кнопка в углу: только когда есть кому помогать (вошёл курсант или преподаватель)
function hpFab() {
  let b = document.getElementById('hp-fab');
  const on = (!!PROFILE && SCREEN !== 'home') || SCREEN === 'teacher';
  if (!on) { if (b) b.hidden = true; return; }
  if (!b) { b = document.createElement('button'); b.id = 'hp-fab'; b.className = 'hp-fab'; b.title = 'Помощник (Ctrl+Пробел)'; b.innerHTML = ic('message-circle') + '<span>Помощник</span>'; b.addEventListener('click', () => (window.hpToggle ? hpToggle() : hpOpen())); document.body.appendChild(b); }
  b.hidden = !!document.body.classList.contains('hp-open');
}
// Ctrl+Пробел - раньше всех остальных обработчиков (в работах пробел управляет опытом)
window.addEventListener('keydown', e => {
  if (!(e.ctrlKey && e.code === 'Space') || e.altKey || e.metaKey) return;
  e.preventDefault(); e.stopImmediatePropagation();
  if (!PROFILE && SCREEN !== 'teacher') return;
  if (window.hpToggle) hpToggle(); else hpOpen();
}, true);
