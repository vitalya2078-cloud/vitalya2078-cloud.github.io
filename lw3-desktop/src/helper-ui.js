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
  p.innerHTML = `<header class="hp-h"><span class="hp-av" id="hp-av">${hpMascot('idle', 40)}</span><div><b>Помощник</b><small id="hp-where"></small></div><div class="sp"></div>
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
function hpShow(q, shown) {
  const p = hpPanel(); document.body.classList.add('hp-open'); p.classList.add('on'); hpFab();
  if (!HPLOG.length) { try { HPLOG = (store.get(hpKey(), []) || []).slice(-30); } catch (e) { HPLOG = []; } }
  hpWhere(); hpDraw();
  hpData().then(ok => {
    if (!ok) { hpAdd('a', { b: [{ p: 'Не удалось прочитать записи Помощника. Переустановите программу.' }], chips: [], links: [] }); return; }
    if (!HPLOG.length) hpHello();
    if (q) hpSend(q, shown);
  });
  setTimeout(() => { const t = document.getElementById('hp-q'); if (t) t.focus(); }, 30);
}
function hpClose() { const p = document.getElementById('hp'); if (p) p.classList.remove('on'); document.body.classList.remove('hp-open'); hpFab(); }
function hpToggle() { const p = document.getElementById('hp'); if (p && p.classList.contains('on')) hpClose(); else hpShow(); }
function hpWhere() { const c = hpCtx(), w = document.getElementById('hp-where'); if (w) w.textContent = c.locked ? 'на проверке знаний молчу' : (c.whereN || 'физика курса и программа'); }
function hpHello() {
  const c = hpCtxFull(); const r = HP.answer('привет', c);
  r.chips = c.locked ? [] : c.rb ? [{ t: 'Что такое ОЗР?', q: 'что такое озр' }, { t: 'Зачем нужна АЗ-5?', q: 'аз-5' }, { t: 'Почему взорвался реактор?', q: 'причины аварии' }] : c.teacher ? [{ t: 'Сводка по классу', q: 'сводка по классу' }, { t: 'Как проверить работу?', q: 'как проверить работу' }] : (c.lab ? [{ t: 'О чём ЛР ' + c.lab + '?', q: 'лр ' + c.lab }, { t: 'Потренируй к защите', q: 'проверь меня лр ' + c.lab }, { t: 'Что ты умеешь?', q: 'что ты умеешь' }] : [{ t: 'Что мне сделать сегодня?', q: 'что мне делать' }, { t: 'Что ты умеешь?', q: 'что ты умеешь' }, { t: 'Как сдать работу?', q: 'как сдать работу' }]);
  if (c.rb && !c.locked) {   // на тренажёре РБМК Помощник говорит как старший инженер смены
    r.b = [{ p: '**Старший инженер смены на связи.** Я рядом с пультом: подскажу, что значат показания, зачем нужна каждая защита и почему нельзя спешить с подъёмом мощности.' },
      { p: 'Правило смены: сначала смотри на ОЗР и период разгона, потом трогай стержни. Спрашивай — объясню по регламенту.' }];
    r.chips = [{ t: 'Что такое ОЗР?', q: 'что такое озр' }, { t: 'Зачем нужна АЗ-5?', q: 'аз-5' }, { t: 'Что такое йодная яма?', q: 'йодная яма' }, { t: 'Почему взорвался реактор?', q: 'причины аварии' }];
  }
  hpAdd('a', r);
}
function hpSend(text, shown) {
  const t = String(text || '').trim(); const q = document.getElementById('hp-q');
  if (!t || HPBUSY) return; if (q && !shown) { q.value = ''; q.style.height = 'auto'; }
  hpAdd('u', shown || t); HPBUSY = true; hpMood('think');
  hpData().then(ok => {
    HPBUSY = false; if (!ok) return;
    hpWhere(); let r;
    try { r = HP.answer(t, hpCtxFull()); } catch (e) { console.warn('Помощник', e); r = { b: [{ p: 'Что-то пошло не так с этим вопросом. Попробуйте сформулировать иначе.' }], chips: [], links: [] }; }
    setTimeout(() => { hpAdd('a', r); const f = String((r.b[0] || {}).p || ''); hpMood(/^(\*\*)?(Верно|Правильно|Точно|Отлично|Да,)/.test(f) ? 'joy' : r.chips && r.chips.length ? 'tip' : 'idle', 4500); }, 120 + Math.min(500, JSON.stringify(r.b).length));   // «думает» - чуть дольше над длинным ответом
  });
}
let HPMOOD_T = 0;
function hpMood(st, back) { const el = document.getElementById('hp-av'); if (!el) return; el.innerHTML = hpMascot(st, 40); el.className = 'hp-av m-' + st; clearTimeout(HPMOOD_T); if (back) HPMOOD_T = setTimeout(() => hpMood('idle'), back); }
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

// карточка буквы в формуле конспекта: что обозначает, единица, коротко и «Подробнее»
function hpCard(r, s, note) {
  hpData().then(ok => {
    if (!ok) return;
    const c = (s.sub && HP.symbolCard(s.base + '_' + s.sub, note)) || HP.symbolCard(s.base, note);
    let box = document.getElementById('hp-card'); if (box) box.remove();
    const sym = s.sub && c && c.e.sym && c.e.sym.includes(s.base + '_' + s.sub) ? s.base + '_{' + s.sub + '}' : s.base;
    box = document.createElement('div'); box.id = 'hp-card'; box.className = 'hp-card'; box.setAttribute('role', 'dialog');
    box.innerHTML = c ? `<div class="hp-ch1"><span class="hp-sym">${hpK(sym, false)}</span><div><b>${esc(cap1(c.name))}</b>${c.u ? `<small>${esc(c.u)}</small>` : ''}</div></div>
        <p>${hpTex(c.d)}</p>${c.amb ? `<p class="hp-amb">В других темах этой буквой обозначают: ${esc(c.amb.slice(1, 4).join(', '))}.</p>` : ''}
        <div class="hp-ln"><button data-hpq="${esc('что такое ' + c.name)}" data-hps="">${ic('message-circle')} Подробнее</button>${c.laws.length ? `<button data-hpq="${esc('формула ' + c.name)}" data-hps="">${ic('sigma')} Где встречается</button>` : ''}</div>`
      : `<p>Про букву ${hpK(s.base, false)} здесь я пока не знаю. Спросите в чате - поищу в конспекте.</p><div class="hp-ln"><button data-hpq="${esc('что такое ' + s.base)}" data-hps="">${ic('message-circle')} Спросить</button></div>`;
    document.body.appendChild(box);
    const w = Math.min(340, window.innerWidth - 16);
    box.style.width = w + 'px'; box.style.left = Math.max(8, Math.min(window.innerWidth - w - 8, r.left - 20)) + 'px';
    const h = box.offsetHeight; box.style.top = (r.bottom + 8 + h < window.innerHeight ? r.bottom + 8 : Math.max(8, r.top - h - 8)) + 'px';
  });
}
const cap1 = x => String(x || '').charAt(0).toUpperCase() + String(x || '').slice(1);

// для ответов «что мне делать», «сводка по классу»: успехи курсанта или класса - считаются только по запросу
function hpCtxFull() {
  const c = hpCtx();
  Object.defineProperty(c, 'plan', { get: () => { try { return hpPlanData(); } catch (e) { return null; } } });
  Object.defineProperty(c, 'cls', { get: () => { try { return typeof hpClassData === 'function' ? hpClassData() : null; } catch (e) { return null; } } });
  return c;
}
function hpPlanData() {
  if (!PROFILE) return null;
  const labs = labNums().map(n => { const S = labState(n, PROFILE.id); return { n, t: labTitle(n), done: !!(S && S.done), go: !!(S && !S.done && (S.max || 0) > 0), st: S ? labStatus(n, S) : 'не начата', due: typeof tDue === 'function' ? tDue(n) : '', late: typeof tLate === 'function' ? tLate(n, !!(S && S.done), S && S.saved) : false }; });
  const W = typeof fzWeak === 'function' ? fzWeak() : {}; const weak = Object.keys(W).map(k => ({ id: k, t: W[k].title, k: W[k].k })).sort((a, b) => b.k - a.k);
  const wrong = typeof stWrongIds === 'function' ? stWrongIds().length : 0;
  return { labs, weak, wrong };
}
// преподавателю: те же данные, что на экране «Сводка по классу», для ответа словами
function hpClassData() {
  if (SCREEN !== 'teacher' || typeof tJournal !== 'function' || typeof tSummaryData !== 'function') return null;
  const all = tJournal(), rows = (typeof TJG === 'string' && TJG) ? all.filter(x => x.group === TJG) : all; if (!rows.length) return { n: 0 };
  const D = tSummaryData(rows);
  const labs = D.exp.map(n => ({ n, done: rows.filter(x => x.labs[n] && x.labs[n].done).length, late: rows.filter(x => !(x.labs[n] && x.labs[n].done) && tLate(n, false)).length }));
  const behind = D.miss.map(m => ({ fio: m.x.fio, left: m.list.length })).sort((a, b) => b.left - a.left);
  const w = D.topics[0]; const tName = t => (BANK && BANK.topics[t - 1] ? BANK.topics[t - 1].title : 'тема ' + t);
  const weakQ = w && w.n >= 5 && w.ok / w.n < 0.75 ? `Слабее всего тема «${tName(w.t)}»: верно ${Math.round(w.ok / w.n * 100)} % ответов на экзаменах.` + (D.hard[0] ? ` Чаще всего ошибаются в вопросе № ${D.hard[0].id} - его стоит разобрать на занятии.` : '') : '';
  return { n: rows.length, files: rows.reduce((s, x) => s + Object.keys(x.labs).length + x.ex.length, 0), labs, behind, weakQ };
}
