/* =====================================================================
   «Физпрактикум» 2.24: исправления вопросов тестов (TODO п. 99-100).
   Преподаватель в кабинете («Вопросы тестов») правит вопрос, ответы, ключ и разбор или скрывает вопрос.
   Исправления доходят до курсантов по сети училища (файл fzn-q-*.lw3) или файлом исправлений (.lw3, формат fz-qfix),
   подписаны ключом программы - правленый вручную файл не принимается.
   Курсант в разборе отмечает «Здесь ошибка?»: замечание уходит преподавателю по сети и в файле экзамена.
   Хранение: fz-qfix - свои исправления преподавателя, fz-qfix-imp - принятые из файла; запись {id: {t,a,x,e,hide,why,rev,at,by}}.
   rev - «вернуть исходный» (нужен, чтобы отмена дошла до курсантов).
   ===================================================================== */
const QF_KEY = 'fz-qfix', QF_IMP = 'fz-qfix-imp', QF_FMT = 'fz-qfix', QR_KEY = 'fz-qrep';
const QF_WHY = [['key', 'Неверный правильный ответ'], ['none', 'Нет верного ответа среди вариантов'], ['two', 'Верных ответов несколько'], ['typo', 'Опечатка в вопросе или ответах'], ['pic', 'Рисунок не соответствует вопросу'], ['other', 'Другое']];
const qfWhyTxt = k => (QF_WHY.find(w => w[0] === k) || [0, k || ''])[1];
const qfOwn = () => store.get(QF_KEY, { q: {} });
const qfImp = () => store.get(QF_IMP, { q: {} });
const qfSig = d => hmac256(SIG_KEY, JSON.stringify([d.q || {}, d.at || '', d.by || '']));
const qfNow = () => new Date().toISOString();

/* все исправления: свои, из файла, из сети - по каждому вопросу берётся самое новое */
function qfAll() {
  const M = {}, put = q => Object.keys(q || {}).forEach(id => { const f = q[id]; if (f && (!M[id] || String(f.at || '') > String(M[id].at || ''))) M[id] = f; });
  put(qfImp().q);
  if (typeof NET === 'object' && NET.qfix) Object.values(NET.qfix).forEach(d => put(d.q));
  put(qfOwn().q);
  return M;
}
const QF_F = ['t', 'a', 'x', 'e', 'broken'];
function qfApply() {
  if (!BANK || !BANK.byId) return 0;
  const O = BANK.qfOrig = BANK.qfOrig || {};
  Object.keys(O).forEach(id => { const q = BANK.byId[id]; if (!q) return; QF_F.forEach(k => { if (O[id][k] === undefined) delete q[k]; else q[k] = JSON.parse(JSON.stringify(O[id][k])); }); delete q.qf; delete q.qfHide; });
  const M = qfAll(); let n = 0;
  Object.keys(M).forEach(id => {
    const f = M[id], q = BANK.byId[id]; if (!q || !f || f.rev) return;
    if (!O[id]) { O[id] = {}; QF_F.forEach(k => { O[id][k] = q[k] === undefined ? undefined : JSON.parse(JSON.stringify(q[k])); }); }
    if (typeof f.t === 'string' && f.t.trim()) q.t = f.t;
    if (typeof f.a === 'string' && f.a.trim()) q.a = f.a;
    if (Array.isArray(f.x) && f.x.length) q.x = f.x.slice();
    if (f.e && typeof f.e === 'object') q.e = Object.assign({}, f.e);
    if (f.hide === true) { q.broken = true; q.qfHide = f.why || 'скрыт преподавателем'; } else if (f.hide === false) delete q.broken;
    q.qf = f.at || true; n++;
  });
  return n;
}
/* исходный вид вопроса (до исправлений) - для кнопки «Вернуть исходный» и сравнения */
const qfOrigOf = q => (BANK && BANK.qfOrig && BANK.qfOrig[q.id]) || q;

function qfSaveOwn(id, f) {
  const L = qfOwn(), me = typeof netMe === 'function' ? netMe() : null;
  L.q[id] = Object.assign({}, f, { at: qfNow(), by: me ? me.fio : '' }); L.at = qfNow();
  store.set(QF_KEY, L); if (typeof netLocSet === 'function') { netLocSet('qdirty', true); if (typeof netSync === 'function') netSync(); }
  qfApply();
}
function qfPack(src) {
  const me = typeof netMe === 'function' ? netMe() : null, d = { format: QF_FMT, v: 1, at: qfNow(), by: me ? me.fio : '', q: src || qfOwn().q };
  d.sig = qfSig(d); return JSON.stringify(d);
}
function qfImport(text) {
  let d; try { d = JSON.parse(text); } catch (e) { return toast('Это не файл исправлений вопросов.', 'bad'); }
  if (!d || d.format !== QF_FMT || typeof d.q !== 'object') return toast('Это не файл исправлений вопросов.', 'bad');
  if (d.sig !== qfSig(d)) return toast('Файл исправлений изменён вне программы - не принят.', 'bad');
  const n = Object.keys(d.q).length;
  if (typeof SCREEN !== 'undefined' && SCREEN === 'teacher') {   // преподаватель: исправления коллеги - к своим (новее - заменяют)
    const L = qfOwn(); Object.keys(d.q).forEach(id => { if (!L.q[id] || String(d.q[id].at || '') > String(L.q[id].at || '')) L.q[id] = d.q[id]; });
    L.at = qfNow(); store.set(QF_KEY, L); if (typeof netLocSet === 'function') netLocSet('qdirty', true);
  } else store.set(QF_IMP, { q: d.q, at: d.at, by: d.by || '' });
  bankLoad().then(() => { qfApply(); render(); });
  toast(`${ic('circle-check')} Исправления вопросов приняты: ${n}${d.by ? ` (${esc(d.by)})` : ''}`, 'ok');
}

/* ---------- замечания курсантов ---------- */
const qrList = () => store.get(QR_KEY, []);
const qrMine = () => PROFILE ? qrList().filter(r => r.pid === PROFILE.id) : [];
function qrBtn(q) {
  if (!q || !PROFILE || (typeof SCREEN !== 'undefined' && SCREEN === 'teacher')) return '';
  const sent = qrMine().some(r => r.id === q.id);
  return `<button class="btn ghost fz-qrep${sent ? ' sent' : ''}" data-fz="qrep" data-v="${esc(q.id)}" ${sent ? 'disabled' : ''} title="Сообщить преподавателю об ошибке в вопросе">${ic(sent ? 'circle-check' : 'flag')} ${sent ? 'Замечание отправлено' : 'Здесь ошибка?'}</button>`;
}
function qrOpen(id) {
  const q = BANK && BANK.byId[id]; if (!q) return;
  modal(`${ic('flag')} Ошибка в вопросе № ${esc(id)}`, `<p class="mute">Замечание увидит преподаватель: по сети ${orgW('g')} или в файле экзамена. Ответ на тест от этого не меняется.</p>
    <div class="qf-q">${esc(q.t)}</div>
    <div class="qr-why">${QF_WHY.map(([k, t], i) => `<label class="fz-eula-ok"><input type="radio" name="qr-why" value="${k}" ${i ? '' : 'checked'}><span>${t}</span></label>`).join('')}</div>
    <label class="field">Что не так (по желанию)<textarea id="qr-t" class="inp" rows="3" maxlength="400" placeholder="Например: верный ответ - 25 %, а не 33 %"></textarea></label>
    <div class="row"><button class="btn" data-fz="qrsend" data-v="${esc(id)}">${ic('flag')} Отправить замечание</button><button class="btn line" data-d="mclose">Отмена</button></div>`);
}
function qrSend(id) {
  const w = document.querySelector('input[name="qr-why"]:checked'), t = ($('#qr-t') || {}).value || '';
  const L = qrList(); L.push({ id, why: w ? w.value : 'other', t: t.trim().slice(0, 400), at: qfNow(), pid: PROFILE.id, fio: PROFILE.fio, group: PROFILE.group || '' });
  store.set(QR_KEY, L.slice(-500)); $('#modal').hidden = true;
  if (typeof netLocSet === 'function') { netLocSet('dirty', true); if (typeof netSync === 'function') netSync(); }
  toast(`${ic('circle-check')} Замечание сохранено - преподаватель увидит его`, 'ok'); render();
}
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-fz="qrep"], [data-fz="qrsend"]'); if (!b) return;
  e.stopPropagation(); if (b.dataset.fz === 'qrep') qrOpen(b.dataset.v); else qrSend(b.dataset.v);
}, true);
/* все замечания, что видит преподаватель: этот компьютер, сеть училища, загруженные файлы экзаменов */
function qrAll() {
  const A = [], seen = new Set(), add = r => { if (!r || !r.id) return; const k = [r.id, r.fio, r.at].join('|'); if (seen.has(k)) return; seen.add(k); A.push(r); };
  qrList().forEach(add);
  if (typeof NET === 'object' && NET.users) Object.values(NET.users).forEach(u => (u.qrep || []).forEach(r => add(Object.assign({ fio: u.fio, group: u.group }, r))));
  if (typeof TROWS !== 'undefined') TROWS.forEach(r => { const s = r.d && r.d.state; if (s && Array.isArray(s.qrep)) s.qrep.forEach(x => add(Object.assign({ fio: s.fio, group: s.group }, x))); });
  return A.sort((a, b) => String(b.at).localeCompare(String(a.at)));
}
const qrDone = () => store.get('fz-qrep-done', {});   // замечания, разобранные преподавателем: {id: дата}
const qrOpenFor = id => qrAll().filter(r => r.id === id && !(qrDone()[id] && qrDone()[id] >= r.at));

/* ---------- кабинет: «Вопросы тестов» ---------- */
let QF_TAB = '1', QF_FIND = '';
function vTeacherQBank() {
  if (!BANK) { ui.main.innerHTML = '<div class="head"><div><h1>Вопросы тестов</h1><p class="mute">Загрузка банка вопросов…</p></div></div>'; bankLoad().then(() => { qfApply(); if (TLAB === 'qbank') render(); }); return; }
  const own = qfOwn().q, M = qfAll(), reps = qrAll(), open = reps.filter(r => !(qrDone()[r.id] && qrDone()[r.id] >= r.at));
  const all = BANK.q.filter(q => /^\d+$/.test(String(q.id).split('.')[0]));
  const edited = all.filter(q => M[q.id] && !M[q.id].rev), hidden = all.filter(q => q.broken), withRep = all.filter(q => open.some(r => r.id === q.id));
  const find = QF_FIND.trim().toLowerCase();
  let L = QF_TAB === 'fix' ? edited : QF_TAB === 'hide' ? hidden : QF_TAB === 'rep' ? withRep : all.filter(q => String(q.id).split('.')[0] === QF_TAB);
  if (find) L = (QF_TAB.length === 1 ? all : L).filter(q => q.id === find || String(q.id).startsWith(find + '.') || (q.t + ' ' + q.a).toLowerCase().includes(find));
  const tab = (k, t) => `<button data-t="qf-tab" data-v="${k}" class="${QF_TAB === k ? 'on' : ''}">${t}</button>`;
  const short = s => esc(s.length > 140 ? s.slice(0, 140) + '…' : s);
  const rows = L.slice(0, 400).map(q => { const nr = open.filter(r => r.id === q.id).length, f = M[q.id];
    return `<tr class="r" data-t="qf-ed" data-v="${esc(q.id)}"><td class="qf-id">${esc(q.id)}</td><td>${short(q.t)}</td><td class="qf-a">${short(q.a)}</td>
      <td>${q.broken ? `<span class="pill bad">${ic('circle-x')} скрыт</span>` : ''}${f && !f.rev ? `<span class="pill ok" title="${esc(f.by || '')}">${ic('pencil')} исправлен</span>` : ''}${nr ? `<span class="pill warn">${ic('flag')} замечаний: ${nr}</span>` : ''}</td>
      <td><button class="btn ghost" data-t="qf-ed" data-v="${esc(q.id)}" title="Изменить">${ic('pencil')}</button></td></tr>`; }).join('');
  ui.main.innerHTML = `<div class="head"><div><h1>Вопросы тестов</h1><p class="mute">Исправьте вопрос, варианты, правильный ответ или разбор; неверный вопрос можно скрыть. ${who('np', 1)} получают исправления по сети ${orgW('g')} или файлом исправлений.</p></div><div class="sp"></div>
      <button class="btn line" data-t="qf-load">${ic('upload')} Загрузить файл</button>${Object.keys(own).length ? `<button class="btn" data-t="qf-file">${ic('download')} Файл исправлений</button>` : ''}</div>
    <div class="qf-bar"><div class="ttabs"><span class="qf-tl">Тема</span>${BANK.topics.map(tp => tab(String(tp.id), String(tp.id))).join('')}${tab('fix', `Исправленные <small>${edited.length}</small>`)}${tab('hide', `Скрытые <small>${hidden.length}</small>`)}${tab('rep', `Замечания <small>${withRep.length}</small>`)}</div>
      <label class="qf-find">${ic('search')}<input id="qf-find" value="${esc(QF_FIND)}" placeholder="№ или слова из вопроса" autocomplete="off"></label></div>
    <section class="card qf-list">${L.length ? `<table class="tt qf-t"><tr><th>№</th><th>Вопрос</th><th>Правильный ответ</th><th>Состояние</th><th></th></tr>${rows}</table>` : `<p class="mute qf-none">${QF_TAB === 'rep' ? 'Замечаний ' + who('gp') + ' нет.' : QF_TAB === 'fix' ? 'Исправлений пока нет.' : QF_TAB === 'hide' ? 'Скрытых вопросов нет.' : 'Ничего не найдено.'}</p>`}</section>`;
}
function qfEdit(id) {
  const q = BANK.byId[id]; if (!q) return; const o = qfOrigOf(q), f = qfAll()[id], e = q.e && typeof q.e === 'object' ? q.e : { r: typeof q.e === 'string' ? q.e : '' };
  const reps = qrAll().filter(r => r.id === id), done = qrDone()[id] || '';
  const xs = q.x.map((x, i) => `<div class="qf-xr"><input class="inp qf-x" value="${esc(x)}" maxlength="300"><button class="btn ghost" data-t="qf-xdel" title="Убрать вариант">${ic('x')}</button></div>`).join('');
  modal(`${ic('pencil')} Вопрос № ${esc(id)} · ${esc(topicName(+String(id).split('.')[0]) || '')}`, `<div class="qf-ed">
    ${q.p && q.p.length ? `<div class="qf-pics">${q.p.map(p => `<img src="bank/img/${encodeURIComponent(p)}" alt="">`).join('')}</div>` : ''}
    <label class="field">Вопрос<textarea id="qf-t" class="inp" rows="3">${esc(q.t)}</textarea></label>
    <label class="field qf-ok"><span>${ic('circle-check')} Правильный ответ</span><input id="qf-a" class="inp" value="${esc(q.a)}" maxlength="300"></label>
    <div class="field">Неверные варианты<div id="qf-xs">${xs}</div><button class="btn line qf-xadd" data-t="qf-xadd" ${q.x.length >= 5 ? 'hidden' : ''}>${ic('plus')} Вариант</button></div>
    <details class="qf-ex" ${f && f.e ? 'open' : ''}><summary>Разбор для ${who('g')} (в самопроверке)</summary>
      <label class="field">Условие<textarea id="qf-es" class="inp" rows="2">${esc(e.s || '')}</textarea></label><label class="field">Идея<textarea id="qf-ei" class="inp" rows="2">${esc(e.i || '')}</textarea></label><label class="field">Решение<textarea id="qf-er" class="inp" rows="3">${esc(e.r || '')}</textarea></label></details>
    <label class="fz-eula-ok qf-hide"><input type="checkbox" id="qf-hide" ${q.broken ? 'checked' : ''}><span>Скрыть вопрос: не попадает в самопроверку и экзамены</span></label>
    <label class="field">Причина (видна в списке)<input id="qf-why" class="inp" value="${esc(q.qfHide && q.qfHide !== true ? q.qfHide : (f && f.why) || '')}" maxlength="200" placeholder="Например: два верных ответа"></label>
    ${reps.length ? `<div class="qf-reps"><b>${ic('flag')} Замечания ${who('gp')} (${reps.length})</b>${reps.map(r => `<p class="${done && done >= r.at ? 'mute' : ''}"><b>${esc(r.fio || who('n'))}</b>${r.group ? `, ${esc(r.group)}` : ''} · ${esc(qfWhyTxt(r.why))}${r.t ? ` - «${esc(r.t)}»` : ''} <small>${new Date(r.at).toLocaleDateString('ru-RU')}</small></p>`).join('')}</div>` : ''}
    ${f && !f.rev ? `<p class="mute small">Исправлен ${new Date(f.at).toLocaleString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}${f.by ? `, ${esc(f.by)}` : ''}. Было: «${esc(o.a)}».</p>` : ''}
    <div class="row"><button class="btn" data-t="qf-save" data-v="${esc(id)}">${ic('save')} Сохранить</button>${f && !f.rev ? `<button class="btn line" data-t="qf-rev" data-v="${esc(id)}">${ic('undo-2')} Вернуть исходный</button>` : ''}${reps.length ? `<button class="btn line" data-t="qf-repok" data-v="${esc(id)}">${ic('circle-check')} Замечания разобраны</button>` : ''}<button class="btn ghost" data-d="mclose">Отмена</button></div></div>`);
}
function qfCollect(id) {
  const q = BANK.byId[id], o = qfOrigOf(q), t = $('#qf-t').value.trim(), a = $('#qf-a').value.trim(), x = [...document.querySelectorAll('.qf-x')].map(i => i.value.trim()).filter(Boolean);
  if (!t) return toast('Напишите текст вопроса.', 'bad');
  if (!a) return toast('Укажите правильный ответ.', 'bad');
  if (!x.length) return toast('Нужен хотя бы один неверный вариант.', 'bad');
  const low = [a, ...x].map(s => s.toLowerCase()); if (new Set(low).size !== low.length) return toast('Варианты ответа повторяются.', 'bad');
  const e = { s: $('#qf-es').value.trim(), i: $('#qf-ei').value.trim(), r: $('#qf-er').value.trim() }, hide = $('#qf-hide').checked, why = $('#qf-why').value.trim();
  const f = {}; if (t !== o.t) f.t = t; if (a !== o.a) f.a = a; if (JSON.stringify(x) !== JSON.stringify(o.x)) f.x = x;
  const oe = o.e && typeof o.e === 'object' ? o.e : {}; if (['s', 'i', 'r'].some(k => (e[k] || '') !== (oe[k] || ''))) f.e = e;
  if (hide !== !!o.broken) f.hide = hide; if (hide && why) f.why = why;
  return f;
}
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-t^="qf-"]'); if (!b || typeof SCREEN === 'undefined' || SCREEN !== 'teacher') return; const d = b.dataset;
  switch (d.t) {
    case 'qf-tab': QF_TAB = d.v; render(); break;
    case 'qf-ed': qfEdit(d.v); break;
    case 'qf-xadd': { const box = $('#qf-xs'); box.insertAdjacentHTML('beforeend', `<div class="qf-xr"><input class="inp qf-x" maxlength="300"><button class="btn ghost" data-t="qf-xdel" title="Убрать вариант">${ic('x')}</button></div>`); box.lastElementChild.querySelector('input').focus(); if (box.children.length >= 5) b.hidden = true; break; }
    case 'qf-xdel': { const r = b.closest('.qf-xr'); if (document.querySelectorAll('.qf-xr').length > 1) { r.remove(); const a = document.querySelector('[data-t="qf-xadd"]'); if (a) a.hidden = false; } break; }
    case 'qf-save': { const f = qfCollect(d.v); if (!f) break; if (!Object.keys(f).length && !(qfAll()[d.v] && !qfAll()[d.v].rev)) { $('#modal').hidden = true; toast('Изменений нет.'); break; }
      qfSaveOwn(d.v, Object.keys(f).length ? f : { rev: true }); $('#modal').hidden = true; render(); toast(`${ic('circle-check')} Вопрос № ${esc(d.v)} ${f.hide ? 'скрыт' : 'исправлен'} - ${who('np')} получат исправление`, 'ok'); break; }
    case 'qf-rev': fzAsk(`Вернуть вопрос № ${d.v} к исходному виду?`, () => { qfSaveOwn(d.v, { rev: true }); $('#modal').hidden = true; render(); toast('Вопрос возвращён к исходному виду.', 'ok'); }); break;
    case 'qf-repok': { const D = qrDone(); D[d.v] = qfNow(); store.set('fz-qrep-done', D); $('#modal').hidden = true; render(); break; }
    case 'qf-file': saveFile('Исправления_вопросов.lw3', qfPack(), 'lw3', 'Файл исправлений вопросов'); break;
    case 'qf-load': pickFiles('qfix'); break;
  }
});
document.addEventListener('input', e => { if (e.target && e.target.id === 'qf-find') { QF_FIND = e.target.value; const pos = e.target.selectionStart; setTimeout(() => { if ($('#qf-find') && $('#qf-find').value === QF_FIND) { render(); const i = $('#qf-find'); if (i) { i.focus(); i.setSelectionRange(pos, pos); } } }, 250); } });
