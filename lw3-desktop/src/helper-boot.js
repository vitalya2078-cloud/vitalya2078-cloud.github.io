/* =====================================================================
   Помощник: кнопка в углу и Ctrl+Пробел. Сам Помощник (ядро, окно, карта знаний) подгружается
   при первом открытии - js/helper.js и helper/kb.json, чтобы не замедлять запуск программы.
   ===================================================================== */
// где сейчас курсант: для ответов «вернёмся к …», подсказок по месту и запрета на экзамене, допуске и защите
function hpCtx() {
  const c = { name: PROFILE && PROFILE.fio && String(PROFILE.fio).split(/\s+/)[1] ? ', ' + String(PROFILE.fio).split(/\s+/).slice(1, 3).join(' ') : '', where: 'курсу', whereN: '' };
  // экзамен - молчит; самопроверка - только после ответа на текущий вопрос (разбор ошибки, место 7)
  const selfAns = typeof TQ !== 'undefined' && TQ && TQ.kind === 'self' && !TQ.result && TQ.ans && TQ.ids && TQ.ans[TQ.ids[TQ.i]];
  if (SCREEN === 'test' && !(typeof TQ !== 'undefined' && TQ && TQ.result) && !selfAns) { c.locked = true; c.where = 'тестам'; }
  else if (SCREEN === 'test' && selfAns) { c.where = 'разбору вопроса'; c.whereN = 'Разбор вопроса самопроверки'; }
  else if (SCREEN === 'test') { c.where = 'разбору теста'; c.whereN = 'Разбор теста'; }
  else if (SCREEN === 'work' && typeof curLab === 'function') {
    try { const L = curLab(), S = L.S(); const st = S && L.steps[S.step][0]; c.lab = LAB; c.step = st; c.note = 'l' + LAB; c.where = 'ЛР ' + LAB; c.whereN = 'ЛР ' + LAB + (st ? ', шаг «' + ((L.steps[S.step] || [])[1] || st) + '»' : '');
      if (st === 'admit' || st === 'concl') c.locked = true;
      // «ЛР по шагам»: что на экране сейчас - задание опыта и подсказка установки (их и разбирает Помощник)
      const tx = sel => { const e = document.querySelector(sel); return e ? e.textContent.replace(/\s+/g, ' ').trim() : ''; };
      c.stepInfo = { id: st, title: (L.steps[S.step] || [])[1] || st, i: S.step + 1, n: L.steps.length, task: tx('.lw-cond p') || tx('.lw-cond'), now: tx('#lw-msg'), next: ((L.steps[S.step + 1] || [])[1] || '') };
    } catch (e) { /* работа ещё не открыта */ }
  } else if (SCREEN === 'rbmk' || (SCREEN === 'labs' && PAGE === 'rbmk')) { c.where = 'тренажёру РБМК'; c.whereN = 'Тренажёр РБМК'; c.rb = true; }
  else if (SCREEN === 'labs' && PAGE === 'notes' && typeof NOTE === 'string' && NOTE) { c.note = NOTE; const n = NOTES && NOTES.byId && NOTES.byId[NOTE]; c.where = 'конспекту'; c.whereN = 'Конспект' + (n ? ' «' + n.title + '»' : ''); if (/^t\d$/.test(NOTE)) c.topic = +NOTE.slice(1); if (/^l\d+$/.test(NOTE)) c.lab = +NOTE.slice(1); }
  else if (SCREEN === 'labs' && PAGE === 'tasks') { c.where = 'задачам'; c.whereN = 'Практические занятия'; c.task = typeof TK === 'string' ? TK : ''; if (c.task) try { c.taskInfo = hpTaskInfo(); } catch (e) { /* лист задачи ещё не открыт */ } }
  else if (SCREEN === 'labs' && PAGE === 'tests') { c.where = 'тестам'; c.whereN = 'Тесты и экзамены'; }
  else if (SCREEN === 'teacher') { c.where = 'кабинету'; c.whereN = 'Кабинет преподавателя'; c.teacher = true; }
  // идёт решение (тест, лабораторная, открытая задача): решать задачи и открывать Помощника во весь экран нельзя - только наводки
  c.solving = !!c.locked || SCREEN === 'test' || SCREEN === 'work' || (SCREEN === 'labs' && PAGE === 'tasks' && typeof TK === 'string' && !!TK);
  // разбирать вопрос теста по номеру можно, только если курсант на него уже отвечал (самопроверка, экзамен)
  c.qok = id => { try { if (typeof TQ !== 'undefined' && TQ && TQ.ans && TQ.ans[id]) return true; const T = typeof tsLoad === 'function' ? tsLoad() : null; return !!T && (T.self[id] != null || (T.att || []).some(a => (a.items || []).some(x => x.id === id))); } catch (e) { return true; } };
  return c;
}
/* открытая задача практического занятия: условие разобрано по ролям - что дано, константы, что найти, какие единицы перевести в СИ.
   Только названия и единицы, без чисел и без законов: законы - в платных подсказках листа, считает курсант. */
const HP_SI = ['м', 'кг', 'с', 'К', 'моль', 'А'];
const HP_SUP = s => String(s).split('').map(ch => ({ '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' })[ch]).join('');
function hpSiName(d) {
  // производная единица со своим именем (Дж, Па, Н…) - её и называем
  const named = typeof UN_BASE === 'object' && Object.entries(UN_BASE).find(([k, [f, dd]]) => f === 1 && dd.join() === d.join() && !HP_SI.includes(k) && k !== 'Бк');
  if (named) return named[0];
  const t = (i, k) => HP_SI[i] + (k === 1 ? '' : String(k).split('').map(ch => ({ '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' })[ch]).join(''));
  const up = d.map((k, i) => k > 0 ? t(i, k) : '').filter(Boolean), dn = d.map((k, i) => k < 0 ? t(i, -k) : '').filter(Boolean);
  return (up.join('·') || '1') + (dn.length ? '/' + (dn.length > 1 ? '(' + dn.join('·') + ')' : dn[0]) : '');
}
function hpTaskInfo() {
  if (typeof TKV === 'undefined' || !TKV || !TKV.T || TKV.T.id !== TK) return null;
  const V = TKV, T = V.T, tp = typeof tkTopic === 'function' ? tkTopic(T.topic) : null, Q = Object.values(V.Q);
  const nm = d => (Array.isArray(d.s) ? d.s[0] : d.s) + (d.n ? ' - ' + d.n : '');
  const si = []; Q.filter(d => d.role === 'given').forEach(d => { try { const U = unParse(d.u); if (U.off || U.none || Math.abs(U.f - 1) < 1e-12) return; const lg = Math.log10(U.f), e = Math.floor(lg + 1e-9), m = +(U.f / Math.pow(10, e)).toPrecision(4);
      const f = Math.abs(lg - Math.round(lg)) < 1e-9 ? '10' + HP_SUP(Math.round(lg)) : Math.abs(e) <= 4 ? String(+U.f.toPrecision(5)).replace('.', ',') : String(m).replace('.', ',') + '·10' + HP_SUP(e);
    const s = `${unNice(d.u)} → ${hpSiName(U.d)} (1 ${unNice(d.u)} = ${f} ${hpSiName(U.d)})`; if (!si.includes(s)) si.push(s); } catch (e) { /* единица без перевода */ } });
  return { title: T.title, topic: T.topic, topicT: tp ? tp.t : '', note: tp && tp.note || '', sec: T.sec || '', custom: !!T.custom,
    given: Q.filter(d => d.role === 'given' || d.role === 'fixed').map(d => nm(d) + (d.u ? ` (${unNice(d.u)})` : '')),
    consts: Q.filter(d => d.role === 'const').map(d => nm(Object.assign({}, d, { n: d.n ? d.n[0].toLowerCase() + d.n.slice(1) : '' }))), find: Q.filter(d => d.role === 'find').map(d => (Array.isArray(d.s) ? d.s[0] : d.s) + (d.u ? ` (${unNice(d.u)})` : '')), si };
}
// подсказки по месту (буква в формуле, «Объяснить» у выделения, «Застряли?», «Почему?» в разборе) можно выключить в профиле
const hpSetKey = () => (PROFILE ? workKey(PROFILE.id) + '-hpset' : 'lw3d-hpset');
function hpHints() { try { return (store.get(hpSetKey(), {}) || {}).hints !== false; } catch (e) { return true; } }
function hpHintsSet(on) { try { const v = store.get(hpSetKey(), {}) || {}; v.hints = !!on; store.set(hpSetKey(), v); } catch (e) { /* не сохранилось - останется как было */ } }
// Помощник доступен: вошёл курсант или преподаватель и сейчас не проверка знаний
function hpOn() { return (!!PROFILE || SCREEN === 'teacher') && !hpCtx().locked; }
function hpOpen(q, shown) {
  fzChunk('helper').then(ok => { if (ok) hpShow(q, shown); else toast('Не удалось открыть Помощника: файл программы повреждён. Переустановите программу.', 'bad'); });
}
// кнопка в углу: только когда есть кому помогать (вошёл курсант или преподаватель)
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-hpbtn]'); if (b) { e.preventDefault(); if (window.hpToggle) hpToggle(); else hpOpen(); } });
function hpFab() {
  document.querySelectorAll('[data-hpbtn]').forEach(x => x.classList.toggle('on', document.body.classList.contains('hp-open')));
  let b = document.getElementById('hp-fab');
  const on = ((!!PROFILE && SCREEN !== 'home') || SCREEN === 'teacher') && !document.querySelector('[data-hpbtn], .fz-hpn') && !(SCREEN === 'labs' && PAGE === 'helper');   // есть своя кнопка (меню слева, панель работы) - угловая не нужна
  if (!on) { if (b) b.hidden = true; return; }
  if (!b) { b = document.createElement('button'); b.id = 'hp-fab'; b.className = 'hp-fab'; b.title = 'Помощник (Ctrl+Пробел)'; b.setAttribute('aria-label', 'Помощник'); b.innerHTML = hpMascot('idle', 46); b.addEventListener('click', () => (window.hpToggle ? hpToggle() : hpOpen())); document.body.appendChild(b); }
  b.hidden = !!document.body.classList.contains('hp-open');
}
// Ctrl+Пробел - раньше всех остальных обработчиков (в работах пробел управляет опытом)
window.addEventListener('keydown', e => {
  if (!(e.ctrlKey && e.code === 'Space') || e.altKey || e.metaKey) return;
  e.preventDefault(); e.stopImmediatePropagation();
  if (!PROFILE && SCREEN !== 'teacher') return;
  if (window.hpToggle) hpToggle(); else hpOpen();
}, true);

/* ---------- подсказки по месту ---------- */
// кнопка «Спросить Помощника» в разборе теста, на защите после ответа и т. п.: q - вопрос для Помощника, shown - что видно в чате
// маскот «Штурманёнок»: состояния idle (обычный), think (думает), tip (подсказывает), joy (радуется). Рисунки - img/hp/mascot[-состояние].svg
function hpMascot(st, px) { return `<img class="hp-masc" src="img/hp/mascot${st && st !== 'idle' ? '-' + st : ''}.webp" width="${px || 32}" height="${px || 32}" alt="" draggable="false">`; }
// сообщение Помощника без вопроса (разбор смены РБМК и т. п.): открыть чат и сказать
function hpSay(blocks, chips, shown) {
  fzChunk('helper').then(ok => { if (!ok || !window.hpShow) return; hpShow(); hpData().then(() => { if (shown) hpAdd('u', shown); hpAdd('a', { b: blocks, chips: chips || [], links: [] }); }); });
}
function hpBtn(q, shown, t) { return hpHints() && hpOn() ? `<button class="btn ghost fz-hpask" data-hpq="${esc(q)}" data-hps="${esc(shown || '')}">${hpMascot('tip', 22)} ${esc(t || 'Спросить Помощника')}</button>` : ''; }
// буква в формуле конспекта: основа и нижний индекс (v_0, H_кат); степень (v²) отбрасываем
function hpSymAt(el) {
  let base = (el.textContent || '').trim(); if (!/^[A-Za-zα-ωΑ-Ωℰ]$/.test(base)) return null;
  if (base === 'E' && el.classList.contains('mathcal')) base = 'ℰ';   // \mathcal E - ЭДС, а не напряжённость
  const ss = el.nextElementSibling && el.nextElementSibling.classList.contains('msupsub') ? el.nextElementSibling : null;
  const sub = ss && ss.querySelector('.vlist-t2') ? (ss.textContent || '').replace(/\s+/g, '').replace(/[′'*]/g, '') : '';
  return { base, sub };
}
let HP_SEL = null;
function hpSelHide() { const b = document.getElementById('hp-sel'); if (b) b.hidden = true; HP_SEL = null; }
document.addEventListener('click', e => {
  const t = e.target; if (!t || !t.closest) return;
  const b = t.closest('[data-hpq]'); if (b) { e.preventDefault(); hpOpen(b.dataset.hpq, b.dataset.hps); return; }
  if (t.closest('#hp-sel')) { e.preventDefault(); const q = HP_SEL; hpSelHide(); if (q) hpOpen('объясни: ' + q, 'Объясните: «' + (q.length > 80 ? q.slice(0, 80) + '…' : q) + '»'); return; }
  if (!t.closest('#hp-card')) { const c = document.getElementById('hp-card'); if (c) c.remove(); }
  if (!hpHints() || !hpOn()) return;
  if (!t.closest('.fz-note .katex')) return;
  // буква под стрелкой вектора или чертой: берём самую верхнюю букву под курсором
  const m = (document.elementsFromPoint ? document.elementsFromPoint(e.clientX, e.clientY) : [t]).find(x => x.matches && x.matches('.fz-note .katex .mord') && !x.children.length); if (!m) return;
  const s = hpSymAt(m); if (!s) return;
  const note = (hpCtx().note) || ''; const rc = m.getBoundingClientRect(); fzChunk('helper').then(ok => { if (ok && window.hpCard) hpCard(rc, s, note); });
});
// выделили текст в конспекте - рядом кнопка «Объяснить»
document.addEventListener('mouseup', e => {
  if (e.target && e.target.closest && (e.target.closest('#hp-sel') || e.target.closest('#hp'))) return;
  setTimeout(() => {
    const sel = window.getSelection && window.getSelection(); const txt = sel ? String(sel).replace(/\s+/g, ' ').trim() : '';
    if (!txt || txt.length < 3 || txt.length > 300 || !hpHints() || !hpOn() || !sel.rangeCount) { hpSelHide(); return; }
    const a = sel.anchorNode && (sel.anchorNode.nodeType === 1 ? sel.anchorNode : sel.anchorNode.parentElement);
    if (!a || !a.closest('.fz-note')) { hpSelHide(); return; }
    const r = sel.getRangeAt(0).getBoundingClientRect(); let b = document.getElementById('hp-sel');
    if (!b) { b = document.createElement('button'); b.id = 'hp-sel'; b.className = 'hp-selbtn'; b.innerHTML = ic('message-circle') + ' Объяснить'; document.body.appendChild(b); }
    HP_SEL = txt; b.hidden = false; hpSelPos(r);
  }, 0);
});
function hpSelPos(r) { const b = document.getElementById('hp-sel'); if (!b) return; b.style.left = Math.max(8, Math.min(window.innerWidth - 130, r.left + r.width / 2 - 55)) + 'px'; b.style.top = Math.max(8, r.top - 42) + 'px'; }
// прокрутка: кнопка едет за выделением, карточка буквы закрывается
document.addEventListener('scroll', () => {
  const c = document.getElementById('hp-card'); if (c) c.remove();
  if (!HP_SEL) return; const sel = window.getSelection(); if (!sel || !sel.rangeCount || !String(sel).trim()) { hpSelHide(); return; }
  const r = sel.getRangeAt(0).getBoundingClientRect(); if (r.bottom < 0 || r.top > window.innerHeight) hpSelHide(); else hpSelPos(r);
}, true);

// работа стоит на месте: тот же шаг больше 6 минут и 2 минуты без действий - один раз предложить помощь
const HP_IDLE = { key: '', since: 0, act: Date.now(), told: {} };
['keydown', 'mousedown', 'input'].forEach(t => document.addEventListener(t, () => { HP_IDLE.act = Date.now(); }, true));
function hpIdleTick() {
  const c = (PROFILE && SCREEN === 'work') ? hpCtx() : null;
  const key = c && c.lab ? c.lab + ':' + c.step : '';
  if (key !== HP_IDLE.key) { HP_IDLE.key = key; HP_IDLE.since = Date.now(); hpNudge(null); return; }
  if (!key || c.locked || !hpHints() || HP_IDLE.told[key] || document.body.classList.contains('hp-open')) return;
  const now = Date.now(); if (now - HP_IDLE.since < (window.FZ_HPIDLE || 360000) || now - HP_IDLE.act < (window.FZ_HPIDLE ? 0 : 120000)) return;
  HP_IDLE.told[key] = true; hpNudge(c);
}
function hpNudge(c) {
  let n = document.getElementById('hp-nudge');
  if (!c) { if (n) n.remove(); return; }
  if (!n) { n = document.createElement('div'); n.id = 'hp-nudge'; n.className = 'hp-nudge'; document.body.appendChild(n); }
  n.innerHTML = `${hpMascot('think', 44)}<p>Застряли на шаге «${esc(c.whereN.replace(/^ЛР \d+, шаг «|»$/g, ''))}»? Подскажу, что делать дальше.</p><div class="row"><button class="btn" data-hpq="что делать на этом шаге" data-hps="${esc('Что делать дальше в ЛР ' + c.lab + '?')}">Подскажите</button><button class="btn ghost" data-hpnx>Не надо</button></div>`;
}
document.addEventListener('click', e => { if (e.target.closest && (e.target.closest('[data-hpnx]') || e.target.closest('#hp-nudge [data-hpq]'))) hpNudge(null); });
setInterval(hpIdleTick, 15000);
