/* =====================================================================
   Помощник: окно чата справа (js/helper.js вместе с helper-core.js).
   Один разговор на сеанс; последние сообщения хранятся под учётной записью.
   ===================================================================== */
let HPLOG = [], HPREADY = null, HPBUSY = false;
const hpKey = () => (PROFILE ? workKey(PROFILE.id) + '-hp' : 'lw3d-hp-teacher');
function hpData() {
  if (HPREADY) return HPREADY;
  HPREADY = Promise.all([fetch('helper/kb.json').then(r => r.json()), notesLoad(), bankLoad()]).then(([kb]) => { HP.load(kb, NOTES, BANK); return true; })
    .catch(e => { HPREADY = null; console.warn('Помощник', e); return false; });
  return HPREADY;
}
function hpPanel() {
  let p = document.getElementById('hp');
  if (p) return p;
  p = document.createElement('aside'); p.id = 'hp'; p.className = 'hp'; p.setAttribute('aria-label', 'Помощник');
  p.innerHTML = `<header class="hp-h"><span class="hp-av">${ic('message-circle')}</span><div><b>Помощник</b><small id="hp-where"></small></div><div class="sp"></div>
      <button class="hp-ib" data-hp="clear" title="Начать разговор заново">${ic('trash-2')}</button><button class="hp-ib" data-hp="close" title="Закрыть (Esc)">${ic('x')}</button></header>
    <div class="hp-log" id="hp-log" aria-live="polite"></div>
    <form class="hp-in" id="hp-form" autocomplete="off"><textarea id="hp-q" rows="1" maxlength="600" placeholder="Ваш вопрос…"></textarea><button class="hp-send" title="Отправить (Enter)">${ic('send')}</button></form>`;
  document.body.appendChild(p);
  const q = p.querySelector('#hp-q');
  // набор в чате не должен управлять работой или тренажёром (у них свои клавиши на документе)
  q.addEventListener('keydown', e => {
    e.stopPropagation();
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); hpSend(q.value); }
    else if (e.key === 'Escape') { e.preventDefault(); hpClose(); }
  });
  q.addEventListener('keyup', e => e.stopPropagation());
  q.addEventListener('input', () => { q.style.height = 'auto'; q.style.height = Math.min(120, q.scrollHeight) + 'px'; });
  p.querySelector('#hp-form').addEventListener('submit', e => { e.preventDefault(); hpSend(q.value); });
  p.addEventListener('click', e => {
    const b = e.target.closest('[data-hp]'); if (!b) return;
    const a = b.dataset.hp;
    if (a === 'close') hpClose();
    else if (a === 'clear') { HPLOG = []; HP.reset(); hpSave(); hpDraw(); hpHello(); }
    else if (a === 'chip') hpSend(b.dataset.q);
    else if (a === 'note') { openNote(b.dataset.n, b.dataset.s || ''); }
    else if (a === 'go') hpGo(b.dataset.g);
  });
  return p;
}
function hpShow(q) {
  const p = hpPanel(); document.body.classList.add('hp-open'); p.classList.add('on'); hpFab();
  if (!HPLOG.length) { try { HPLOG = (store.get(hpKey(), []) || []).slice(-30); } catch (e) { HPLOG = []; } }
  hpWhere(); hpDraw();
  hpData().then(ok => {
    if (!ok) { hpAdd('a', { b: [{ p: 'Не удалось прочитать записи Помощника. Переустановите программу.' }], chips: [], links: [] }); return; }
    if (!HPLOG.length) hpHello();
    if (q) hpSend(q);
  });
  setTimeout(() => { const t = document.getElementById('hp-q'); if (t) t.focus(); }, 30);
}
function hpClose() { const p = document.getElementById('hp'); if (p) p.classList.remove('on'); document.body.classList.remove('hp-open'); hpFab(); }
function hpToggle() { const p = document.getElementById('hp'); if (p && p.classList.contains('on')) hpClose(); else hpShow(); }
function hpWhere() { const c = hpCtx(), w = document.getElementById('hp-where'); if (w) w.textContent = c.locked ? 'на проверке знаний молчу' : (c.whereN || 'физика курса и программа'); }
function hpHello() {
  const c = hpCtx(); const r = HP.answer('привет', c);
  r.chips = c.locked ? [] : (c.lab ? [{ t: 'О чём ЛР ' + c.lab + '?', q: 'лр ' + c.lab }, { t: 'Что ты умеешь?', q: 'что ты умеешь' }] : [{ t: 'Что ты умеешь?', q: 'что ты умеешь' }, { t: 'Что такое импульс?', q: 'что такое импульс' }, { t: 'Как сдать работу?', q: 'как сдать работу' }]);
  hpAdd('a', r);
}
function hpSend(text) {
  const t = String(text || '').trim(); const q = document.getElementById('hp-q');
  if (!t || HPBUSY) return; if (q) { q.value = ''; q.style.height = 'auto'; }
  hpAdd('u', t); HPBUSY = true;
  hpData().then(ok => {
    HPBUSY = false; if (!ok) return;
    hpWhere(); let r;
    try { r = HP.answer(t, hpCtx()); } catch (e) { console.warn('Помощник', e); r = { b: [{ p: 'Что-то пошло не так с этим вопросом. Попробуйте сформулировать иначе.' }], chips: [], links: [] }; }
    setTimeout(() => hpAdd('a', r), 120 + Math.min(500, JSON.stringify(r.b).length));   // «думает» - чуть дольше над длинным ответом
  });
}
function hpAdd(who, m) { HPLOG.push({ w: who, m, at: Date.now() }); if (HPLOG.length > 60) HPLOG.splice(0, HPLOG.length - 60); hpSave(); hpDraw(); }
function hpSave() { try { store.set(hpKey(), HPLOG.slice(-30)); } catch (e) { /* место кончилось - разговор просто не сохранится */ } }
function hpTex(s) {   // текст ответа: **жирный**, $формула$ (KaTeX, если уже загружен; иначе как есть)
  return esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\$([^$]+)\$/g, (m, t) => hpK(t.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>'), false));
}
function hpK(t, disp) {
  if (window.katex) { try { return window.katex.renderToString(t, { throwOnError: false, displayMode: disp }); } catch (e) { /* ниже - как текст */ } }
  return `<code class="hp-tx">${esc(t)}</code>`;
}
function hpDraw() {
  const L = document.getElementById('hp-log'); if (!L) return;
  if (!window.katex && typeof katexLoad === 'function') katexLoad().then(k => { if (k) hpDraw(); });
  const last = HPLOG.length - 1;
  L.innerHTML = HPLOG.map((x, i) => x.w === 'u' ? `<div class="hp-m u"><p>${esc(x.m)}</p></div>`
    : `<div class="hp-m a">${(x.m.b || []).map(b => b.f ? `<div class="hp-f">${hpK(b.f, true)}</div>` : `<p>${hpTex(b.p)}</p>`).join('')}
        ${(x.m.links || []).length ? `<div class="hp-ln">${x.m.links.slice(0, 3).map(l => `<button data-hp="note" data-n="${esc(l.note)}" data-s="${esc(l.s || '')}">${ic('book-open')} ${esc(l.h || 'Конспект')}</button>`).join('')}</div>` : ''}
        ${x.m.go ? `<div class="hp-ln"><button data-hp="go" data-g="${esc(x.m.go)}">${ic('chevron-right')} Открыть</button></div>` : ''}
        ${i === last && (x.m.chips || []).length ? `<div class="hp-ch">${x.m.chips.map(c => `<button data-hp="chip" data-q="${esc(c.q)}">${esc(c.t)}</button>`).join('')}</div>` : ''}</div>`).join('')
    + (HPBUSY ? '<div class="hp-m a typing"><i></i><i></i><i></i></div>' : '');
  L.scrollTop = L.scrollHeight;
}
// «Открыть»: раздел программы или работа
function hpGo(g) {
  const [k, v] = String(g).split(':');
  if (k === 'page' && PROFILE) { SCREEN = 'labs'; PAGE = v; if (v === 'tasks') TK = ''; NOTE = ''; render(); }
  else if (k === 'lab' && PROFILE && typeof openLab === 'function') openLab(+v);
  hpWhere();
}
