/* =====================================================================
   Задания от преподавателя (TODO п. 70): «к четвергу задачи темы 2 и самопроверка» - классу или курсанту, со сроком.
   Отдельно от «На этой неделе» из плана занятий. Доходит по сети училища (fzn-a-<id>.lw3) и файлом «Задания_….lw3».
   Пункт: { id, to: '' (всем) | 'g:<класс>' | 'k:<ключ курсанта>', k: 'lab'|'note'|'task'|'test'|'x', v, t: пояснение, due: 'ГГГГ-ММ-ДД', at, by }
   Курсант отмечает «Сделано» сам; ЛР, конспект, задачи и самопроверка отмечаются и по его работе (plSt из plan.js).
   ===================================================================== */
const ASG_KEY = 'lw3d-asg', ASG_IN = 'lw3d-asg-in', ASG_FMT = 'fz-asg';
const asgOwn = () => store.get(ASG_KEY, []) || [];
function asgSaveOwn(L) { store.set(ASG_KEY, L); if (typeof netLocSet === 'function') { netLocSet('adirty', true); if (typeof netSync === 'function') netSync(); } }
const asgKinds = { lab: ['flask-conical', 'Лабораторная работа'], note: ['book-open', 'Конспект'], task: ['square-function', 'Задачи'], test: ['circle-help', 'Самопроверка'], x: ['pencil', 'Задание'] };
function asgText(x) {
  const base = x.k === 'x' ? '' : typeof plText === 'function' ? plText(x) : '';
  return base && x.t ? `${base}. ${x.t}` : base || String(x.t || 'Задание');
}
const asgDueTxt = s => { const d = typeof plDate === 'function' ? plDate(s) : null; return d ? d.toLocaleDateString('ru-RU', { weekday: 'short', day: 'numeric', month: 'long' }) : ''; };
const asgLate = s => { const d = plDate(s); return !!d && Date.now() > plAdd(d, 1).getTime(); };
const asgWhoTxt = to => !to ? 'всем' : to.startsWith('g:') ? `${grpW('d')} ${to.slice(2)}` : (to.slice(2).split('|')[0] || '').replace(/(^|\s)\S/g, c => c.toUpperCase());

/* ---------- курсант ---------- */
const asgMarkKey = () => workKey(PROFILE.id) + '-asg';
const asgMarks = () => (PROFILE ? store.get(asgMarkKey(), {}) : {}) || {};
function asgFor(x, P) {
  if (!x || x.del) return false; if (!x.to) return true;
  const g = netGroup(P.group || '').toLowerCase();
  if (x.to.startsWith('g:')) return netGroup(x.to.slice(2)).toLowerCase() === g;
  return x.to.slice(2) === netKeyOf(P.fio, P.group);
}
function asgMine() {
  if (typeof PROFILE === 'undefined' || !PROFILE) return [];
  const all = new Map(), add = L => (L || []).forEach(x => { if (x && x.id && !all.has(x.id)) all.set(x.id, x); });
  try { Object.values((typeof NET !== 'undefined' && NET.asg) || {}).forEach(d => add(d.list)); } catch (e) {}
  Object.values(store.get(ASG_IN, {}) || {}).forEach(d => add(d.list));
  const M = asgMarks();
  return [...all.values()].filter(x => asgFor(x, PROFILE)).map(x => {
    let auto = false; try { auto = x.k !== 'x' && typeof plSt === 'function' && plSt(x).done; } catch (e) {}
    return Object.assign({}, x, { done: !!M[x.id] || auto, mark: !!M[x.id] });
  }).sort((a, b) => a.done - b.done || String(a.due || '9').localeCompare(String(b.due || '9')));
}
function asgToggle(id) { const M = asgMarks(); if (M[id]) delete M[id]; else M[id] = new Date().toISOString(); store.set(asgMarkKey(), M); if (typeof netLocSet === 'function') { netLocSet('dirty', true); if (typeof netSync === 'function') netSync(); } }
function asgDoneModal() {
  const L = asgMine().filter(x => x.done);
  modal(`${ic('circle-check')} Сделанные задания`, `<div class="asg-dl">${L.length ? L.map(x => `<div class="fz-nrow"><span class="fz-nic">${ic(asgKinds[x.k][0])}</span><div><b>${esc(asgText(x))}</b><small>${x.due ? `Срок - ${esc(asgDueTxt(x.due))}` : 'Без срока'}${x.mark ? '' : ' · отмечено по вашей работе'}</small></div>${x.mark ? `<button class="btn ghost" data-asg="done" data-v="${x.id}">${ic('rotate-ccw')} Не сделано</button>` : ''}</div>`).join('') : '<p class="mute">Сделанных заданий нет.</p>'}</div>`);
}
// для сетевого файла курсанта: какие задания сделаны
function asgNetDone() { try { const L = asgMine().filter(x => x.done).map(x => x.id); return L.length ? L : null; } catch (e) { return null; } }
// кнопка перехода к заданию
function asgGo(x, cls) {
  if (x.k === 'x') return '';
  const b = typeof plGo === 'function' ? plGo(x, cls) : ''; return b;
}
function asgImport(text) {
  let d; try { d = JSON.parse(text); } catch (e) { return toast('Файл повреждён.', 'bad'); }
  if (!d || d.format !== ASG_FMT || !Array.isArray(d.list)) return toast('Это не файл заданий.', 'bad');
  const all = store.get(ASG_IN, {}) || {}; all[d.by || 'Преподаватель'] = { at: d.at, list: d.list }; store.set(ASG_IN, all);
  const n = PROFILE ? d.list.filter(x => asgFor(x, PROFILE)).length : d.list.length;
  $('#modal').hidden = true; toast(`${ic('circle-check')} Задания загружены: для вас - ${n}`); render();
}
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-asg]'); if (!b) return;
  if (b.dataset.asg === 'done') { asgToggle(b.dataset.v); if (!$('#modal').hidden && $('#modal .asg-dl')) asgDoneModal(); render(); }
  else if (b.dataset.asg === 'list') asgDoneModal();
});

/* ---------- преподаватель: «Журнал» → «Задания» ---------- */
function asgDoneBy(x) {   // кто из класса отметил (по сети)
  const ids = new Set(); let n = 0;
  try { Object.values(NET.users || {}).forEach(u => { if (u.role === 's' && asgFor(x, u)) { n++; if ((u.asg || []).includes(x.id)) ids.add(u.id); } }); } catch (e) {}
  return { d: ids.size, n };
}
function vTeacherAsg() {
  const L = asgOwn().filter(x => !x.del).sort((a, b) => String(b.at).localeCompare(String(a.at)));
  ui.main.innerHTML = `<div class="head"><div><h1>Задания</h1><p class="mute">Задание ${grpW('d')} или одному ${who('d')} со сроком: ${who('n')} увидит его первым на главной («Что делать сейчас») и отметит «Сделано». Доходит по сети ${orgW('g')} или файлом заданий (${who('n')} открывает его через «Открыть файл работы»).</p></div><div class="sp"></div>
      ${L.length ? `<button class="btn line" data-t="asgfile">${ic('download')} Файл заданий</button>` : ''}<button class="btn" data-t="asgnew">${ic('plus')} Новое задание</button></div>
    <section class="card mt" style="padding:0; overflow:hidden">${L.length ? `<table class="tt asg-t"><tr><th>Задание</th><th>Кому</th><th>Срок</th><th>Сделали</th><th></th></tr>
      ${L.map(x => { const s = asgDoneBy(x); return `<tr><td><span class="asg-k">${ic(asgKinds[x.k][0])}</span> ${esc(asgText(x))}</td><td>${esc(asgWhoTxt(x.to))}</td>
        <td class="${x.due && asgLate(x.due) ? 'bad' : ''}" data-s="${x.due ? +new Date(x.due) || '' : ''}">${x.due ? esc(asgDueTxt(x.due)) : '<span class="mute">без срока</span>'}</td>
        <td class="num">${s.n ? `${s.d} из ${s.n}` : '<span class="mute" title="Отметки приходят по сети ' + orgW('g') + '">-</span>'}</td>
        <td><button class="btn ghost" data-t="asgdel" data-v="${x.id}" title="Снять задание">${ic('trash-2')}</button></td></tr>`; }).join('')}</table>`
      : `<div class="asg-empty">${ic('clipboard-list')}<h2>Заданий пока нет</h2><p class="mute">Например: «к четвергу задачи 3–5 темы 2 и самопроверка» - ${grpW('d')} 103 или одному ${who('d')}.</p><button class="btn line" data-t="asgnew">${ic('plus')} Новое задание</button></div>`}</section>`;
}
function asgNewModal() {
  const gs = typeof netTGroups === 'function' ? netTGroups() : [], kids = typeof tClass === 'function' ? tClass('') : [];
  const to = `<option value="">Всем ${who('dp')}</option>${gs.map(g => `<option value="g:${esc(g)}">${grpW('n', 1)} ${esc(g)}</option>`).join('')}
    ${gs.map(g => { const K = kids.filter(k => k.group === g); return K.length ? `<optgroup label="${who('n', 1)}, ${grpW('n')} ${esc(g)}">${K.map(k => `<option value="k:${esc(k.key)}">${esc(k.fio)}</option>`).join('')}</optgroup>` : ''; }).join('')}`;
  const topics = crsTopics();   // темы курса (у школы - выбранного класса)
  const what = `<optgroup label="Задачи и самопроверка">${topics.map(t => `<option value="task:${t}">Задачи по теме ${tpNo(t)}: ${esc(plTopic(t))}</option>`).join('')}${topics.map(t => `<option value="test:${t}">Самопроверка по теме ${tpNo(t)}</option>`).join('')}</optgroup>
    <optgroup label="Конспекты">${topics.map(t => `<option value="note:${t}">Конспект темы ${tpNo(t)}: ${esc(plTopic(t))}</option>`).join('')}</optgroup>
    <optgroup label="Лабораторные работы">${labNums().map(n => `<option value="lab:${n}">ЛР ${labNo(n)}. ${esc(labTitle(n))}</option>`).join('')}</optgroup>
    <option value="x:0">Своё задание (только текст)</option>`;
  const due = plIso(plAdd(new Date(), 7));
  modal(`${ic('clipboard-list')} Новое задание`, `<div class="asg-form">
      <label>Кому<select id="asg-to">${to}</select></label>
      <label>Что сделать<select id="asg-what">${what}</select></label>
      <label>Пояснение <small class="mute">(необязательно)</small><input id="asg-t" maxlength="160" placeholder="Например: задачи 3–5, остальные - по желанию"></label>
      <label>Срок<input id="asg-due" type="date" value="${due}"></label></div>`,
    `<button class="btn ghost" data-d="mclose">Отмена</button><button class="btn" data-t="asgok">${ic('send')} Дать задание</button>`);
}
function asgNewSave() {
  const [k, v] = ($('#asg-what').value || 'x:0').split(':'), t = ($('#asg-t').value || '').trim();
  if (k === 'x' && !t) { toast('Напишите, что сделать.', 'bad'); $('#asg-t').focus(); return; }
  const me = typeof netMe === 'function' ? netMe() : null;
  const x = { id: 'a' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), to: $('#asg-to').value || '', k, v: k === 'x' ? 0 : +v, t, due: $('#asg-due').value || '', at: new Date().toISOString(), by: me ? me.fio : '' };
  asgSaveOwn(asgOwn().concat(x)); $('#modal').hidden = true; render(); toast(`${ic('circle-check')} Задание дано ${asgWhoTxt(x.to)}`);
}
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-t^="asg"]'); if (!b || SCREEN !== 'teacher') return;
  const t = b.dataset.t;
  if (t === 'asgnew') asgNewModal();
  else if (t === 'asgok') asgNewSave();
  else if (t === 'asgdel') fzAsk(who('np', 1) + ' больше не увидят это задание.', () => { asgSaveOwn(asgOwn().filter(x => x.id !== b.dataset.v)); render(); }, { title: 'Снять задание?', yes: 'Снять', icon: 'trash-2' });
  else if (t === 'asgfile') { const me = netMe(); saveFile('Задания.lw3', JSON.stringify({ format: ASG_FMT, v: 1, at: new Date().toISOString(), by: me ? me.fio : '', list: asgOwn().filter(x => !x.del) }), 'lw3', 'Файл заданий'); }
  else return;
  e.stopPropagation();
}, true);
