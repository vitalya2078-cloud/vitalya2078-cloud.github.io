/* =====================================================================
   «Помощник» для телефона: только чат с Помощником «Физпрактикума», без регистрации и без интернета.
   Ядро (helper-core, helper-solve, helper-phys, helper-ocr, сборник задач) - то же, что в программе: js/helper.js.
   Несколько диалогов (боковое меню), картинки (камера и галерея, текст условия читается с фото),
   кнопки быстрых действий у поля ввода, вопрос голосом (системное распознавание речи Android).
   ===================================================================== */
'use strict';
const NATIVE = window.PomoshnikNative || null;
const $ = id => document.getElementById(id);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ICONS = {
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>', plus: '<path d="M12 5v14M5 12h14"/>', send: '<path d="M22 2 11 13"/><path d="m22 2-7 20-4-9-9-4z"/>',
  mic: '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0M12 17v5M8 22h8"/>',
  camera: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3z"/><circle cx="12" cy="13" r="3.5"/>',
  image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-5-5L5 21"/>',
  clip: '<rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2M9 12h6M9 16h4"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  bulb: '<path d="M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7V16h8v-1.3A7 7 0 0 0 12 2z"/>',
  ship: '<path d="M2 20c2 1 4 1 6 0s4-1 6 0 4 1 6 0M4 17l-1-5h18l-2 5M12 3v9M12 5l5 3h-5"/>',
  star: '<path d="m12 2 3 6.5 7 .9-5.1 4.8 1.3 7L12 17.8 5.8 21.2l1.3-7L2 9.4l7-.9z"/>',
  help: '<circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01"/>',
  pen: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>', trash: '<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
};
const ic = n => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n] || ''}</svg>`;
const icons = root => root.querySelectorAll('[data-i]').forEach(s => { s.outerHTML = ic(s.dataset.i); });

/* ---------- хранение: диалоги только на телефоне ---------- */
const KEY = 'pm-chats', SKEY = 'pm-set';
let CH = [], CUR = 0, BUSY = false, ATT = null, SET = {};
function load() {
  try { CH = JSON.parse(localStorage.getItem(KEY) || '[]') || []; } catch (e) { CH = []; }
  try { SET = JSON.parse(localStorage.getItem(SKEY) || '{}') || {}; } catch (e) { SET = {}; }
  CH = CH.filter(c => c && Array.isArray(c.log));
  CUR = SET.cur && CH.some(c => c.id === SET.cur) ? SET.cur : 0;
}
function save() {
  const put = () => localStorage.setItem(KEY, JSON.stringify(CH));
  try { put(); } catch (e) {   // место кончилось: у старых диалогов картинки заменяем отметкой «картинка»
    for (let i = CH.length - 1; i >= 0; i--) {
      CH[i].log.forEach(x => { if (x.m && x.m.img && x.m.img !== 1) x.m.img = 1; });
      try { put(); return; } catch (e2) { /* дальше */ }
    }
    try { CH = CH.slice(0, 30); put(); } catch (e3) { toast('Память телефона для диалогов заполнена: удалите старые диалоги.'); }
  }
}
function saveSet() { SET.cur = CUR; try { localStorage.setItem(SKEY, JSON.stringify(SET)); } catch (e) { /* не важно */ } }
const cur = () => CH.find(c => c.id === CUR) || null;
const uText = m => (typeof m === 'string' ? m : (m && m.t) || '');
function title(c) {
  if (c.name) return c.name;
  const u = c.log.find(x => x.w === 'u'); if (!u) return 'Новый диалог';
  const t = uText(u.m).replace(/\s+/g, ' ').trim(); return t ? (t.length > 48 ? t.slice(0, 46) + '…' : t) : 'Картинка';
}

/* ---------- ядро Помощника ---------- */
let READY = null;
function data() {
  if (READY) return READY;
  const j = f => fetch(f).then(r => { if (!r.ok) throw new Error(f); return r.json(); });
  READY = Promise.all([j('helper/kb.json'), j('notes/notes.json'), j('bank/bank.json')])
    .then(([kb, notes, bank]) => { window.NOTES = notes; window.BANK = bank; HP.load(kb, notes, bank); return true; })
    .catch(e => { READY = null; console.warn('Помощник', e); return false; });
  return READY;
}
const ctx = () => ({ name: '', where: 'курсу', whereN: '', mobile: true, plan: null, cls: null });

// задача по условию: полное решение «как в тетради»; задачи «Практических занятий» и вопросы тестов - только наводки
const words4 = x => new Set(String(x).toLowerCase().replace(/ё/g, 'е').replace(/\{[^}]*\}/g, ' ').match(/[а-я]{4,}/g) || []);
function like(t, list, txt, min) {
  const u = words4(t); let best = null, bs = 0;
  list.forEach(k => { const w = words4(txt(k)); if (w.size < 3) return; let n = 0; w.forEach(x => { if (u.has(x)) n++; }); const sc = n / (w.size < min ? Math.max(w.size, u.size) : w.size); if (sc > bs) { bs = sc; best = k; } });
  return bs >= 0.7 ? best : null;
}
function solve(t, pre) {
  if (typeof HPSOLVE === 'undefined' || !HPSOLVE.looks(t)) return null;
  let r; try { r = HPSOLVE.solve(t); } catch (e) { console.warn('Помощник: решение', e); return null; }
  if (r.kind === 'none') return null;
  const head = pre ? pre.b : [], Q = HPSOLVE.QS;
  const tq = window.BANK && BANK.q ? like(t, BANK.q, q => q.t, 5) : null;
  if (tq) return { b: head.concat([{ p: '**Это вопрос из тестов** (тема ' + tq.id.split('.')[0] + '). Отвечаете на него Вы сами - решение за Вас не пишу.' }, { p: 'Могу объяснить физику по теме: спросите, например, «что такое момент инерции» или «как связаны частота и период».' }]), chips: [] };
  const own = typeof TK_BANK !== 'undefined' ? like(t, TK_BANK, k => k.text, 6) : null;
  if (own) {
    const h = r.kind === 'ok' ? HPSOLVE.hints(r) : [];
    return { b: head.concat([{ p: '**Это задача из «Практических занятий»** («' + own.title + '»). Её Вы решаете сами - числа за Вас не подставляю.' + (h.length ? ' Подскажу ход решения:' : '') }],
      h.map(x => ({ p: x.t + ': $' + x.f + '$' })), [{ p: 'Сначала запишите «Дано» и переведите единицы в СИ, потом выразите искомое и подставьте числа.' }]), chips: [] };
  }
  const gv = r.r ? r.r.G.map(g => '$' + Q[g.id].tex + ' = ' + HPSOLVE.show(g.id, g.si) + '$').join(', ') : '';
  if (r.kind === 'nofind') return { b: head.concat([{ p: 'Вижу данные: ' + gv + '. Но не понял, что нужно найти.' }, { p: 'Допишите вопрос, например: «Найдите скорость» или «Найти: v».' }]), chips: [] };
  if (r.kind === 'stuck') {
    const fd = r.r.find.map(id => '$' + Q[id].tex + '$ (' + Q[id].name + ')').join(', ');
    return { b: head.concat([{ p: 'Я понял условие так: дано ' + gv + '; найти ' + fd + '.' },
      { p: 'Связать их известными мне формулами не получилось: возможно, в условии не хватает величины, или задача из нескольких тел и этапов. Проверьте, всё ли указано; данные можно записать буквами: «m = 2 кг, v = 10 м/с, найти: Ek».' }]), chips: [] };
  }
  const n = HPSOLVE.notebook(r);
  return { b: head.concat([{ nb: n }]), chips: [{ t: 'Откуда эта формула?', q: n.names[n.names.length - 1] }] };
}
// несколько задач на листе - делит распознавание (helper-ocr.js): по номерам и по смыслу
function tasks(t) { return typeof hpOcrTasks === 'function' ? hpOcrTasks(t) : []; }
function reply(t) {
  try { return solve(t) || HP.answer(t, ctx()); }
  catch (e) { console.warn('Помощник', e); return { b: [{ p: 'Что-то пошло не так с этим вопросом. Попробуйте сформулировать иначе.' }], chips: [] }; }
}
function hello() {
  const r = HP.answer('привет', ctx());
  r.b = [{ p: '**Здравия желаю!** Я Помощник - штурманёнок курса физики.' }, { p: 'Спрашивайте про законы, величины и формулы, про море, корабли, космос и природу. Пришлите условие задачи текстом, фото или голосом - разберу «как в тетради».' }];
  r.chips = [{ t: 'Что ты умеешь?', q: 'что ты умеешь' }, { t: 'Почему корабль не тонет?', q: 'почему корабль не тонет' }, { t: 'Проверь меня', q: 'проверь меня' }];
  return r;
}

/* ---------- разговор ---------- */
function ensure() {
  let c = cur();
  if (!c) { c = { id: Date.now(), at: Date.now(), log: [] }; CH.unshift(c); CUR = c.id; saveSet(); }
  return c;
}
function add(w, m) { const c = ensure(); c.log.push({ w, m, at: Date.now() }); if (c.log.length > 200) c.log.splice(0, c.log.length - 200); c.at = Date.now(); CH.sort((a, b) => b.at - a.at); save(); draw(); side(); }
function send(text, opts) {
  opts = opts || {};
  let t = String(text || '').trim(); const att = ATT;
  if ((!t && !att) || BUSY) return;
  if (!att && !opts.r && /^(расскажи|давай|скажи)\s+(мне\s+)?(что-?\s?нибудь|что-?\s?то)\s+интересн/i.test(t)) { $('q').value = ''; grow(); return fact(); }
  $('q').value = ''; grow(); trayShow(false);
  if (att) { ATT = null; attDraw(); }
  add('u', att ? { t, img: att.thumb } : opts.voice ? { t, voice: 1 } : t);
  const needOcr = !!att && !(typeof HPSOLVE !== 'undefined' && HPSOLVE.looks(t));
  BUSY = needOcr ? 'Читаю текст с картинки…' : true; mood('think'); draw(); inputs();
  const read = needOcr ? hpOcr(att.full).catch(e => { console.warn('распознавание', e); return ''; }) : Promise.resolve('');
  Promise.all([data(), read]).then(([ok, ocr]) => {
    if (!ok) { BUSY = false; inputs(); add('a', { b: [{ p: 'Не удалось прочитать записи Помощника. Переустановите приложение.' }], chips: [] }); return; }
    let r, pre = null;
    if (needOcr) { const o = String(ocr || '').trim(); if (o) { const s = o.replace(/\s+/g, ' '); pre = { b: [{ p: 'Прочитал на картинке: «' + (s.length > 400 ? s.slice(0, 400) + '…' : s) + '»', edit: s }] }; t = (o + ' ' + t).trim(); } }
    const many = pre ? tasks(t) : [];
    if (many.length > 1) r = { b: [{ p: 'На листе ' + many.length + ' ' + (many.length < 5 ? 'задачи' : 'задач') + '. Какую разобрать? Нажмите на номер внизу.' }].concat(many.map((x, i) => ({ p: '**' + (i + 1) + ')** ' + x, edit: x })),
      [{ p: 'Проверьте числа: фото читается не идеально (особенно степени в «10^5»). Если что-то не так - нажмите на текст задачи, он встанет в поле ввода: исправьте и отправьте.' }]), chips: many.map((x, i) => ({ t: 'Задача ' + (i + 1), q: x })) };
    else if (!t) r = { b: [{ p: 'Текст на картинке я не разобрал. Сфотографируйте условие ближе и ровнее, при хорошем свете, или наберите его словами - разберу задачу.' }], chips: [] };
    else if (pre) r = (x => (x && x.b.length > 1 && x.b.push({ p: 'Если число прочитано неверно - нажмите на распознанный текст выше, исправьте его в поле ввода и отправьте.' }), x))(solve(t, pre)) || { b: pre.b.concat([{ p: 'Задачу в этом тексте я не нашёл. Если это условие - проверьте, что числа и единицы прочитаны верно, и пришлите его текстом.' }]), chips: [] };
    else r = opts.r ? opts.r() : reply(t);
    { const n = x => String(x || '').toLowerCase().replace(/ё/g, 'е').replace(/[^а-яa-z0-9 ]/g, '').trim(); if (r.chips) r.chips = r.chips.filter(c => n(c.t) !== n(t)); }   // не предлагать только что заданный вопрос
    setTimeout(() => {
      BUSY = false; inputs(); add('a', r);
      const f = String((r.b[0] || {}).p || ''); mood(/^(\*\*)?(Верно|Правильно|Точно|Отлично|Да,)/.test(f) ? 'joy' : r.chips && r.chips.length ? 'tip' : 'idle', 4000);
    }, 150 + Math.min(450, JSON.stringify(r.b).length / 2));
  });
}

/* ---------- отрисовка ---------- */
function tex(s) {
  return esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\$([^$]+)\$/g, (m, t) => K(t.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'"), false));
}
function K(t, disp) {
  if (window.katex) { try { return katex.renderToString(t, { throwOnError: false, displayMode: disp }); } catch (e) { /* ниже - как текст */ } }
  return `<code>${esc(t)}</code>`;
}
function nb(n) {
  return `<div class="nb"><div class="nb-g"><b class="nb-h">Дано:</b>${n.given.map(g => `<div class="nb-r"><span>${K(g[0], false)}</span>${g[1] ? `<span class="nb-si">${K(g[1], false)}</span>` : ''}${g[2] ? `<small>${esc(g[2])}</small>` : ''}</div>`).join('')}
      <div class="nb-f">${n.find.map(f => K(f, false)).join('<br>')}</div></div>
    <div class="nb-s"><b class="nb-h">Решение:</b>${n.sol.map(x => (x.t ? `<p class="nb-t">${esc(x.t)}</p>` : '') + `<div class="fm">${K(x.f, !x.br)}</div>`).join('')}
      <p class="nb-a"><b>Ответ:</b> ${n.ans.map(a => K(a, false)).join('; ')}.</p></div></div>`;
}
const MAV = '<img class="mav" src="img/mascot.webp" alt="" width="34" height="34">';
function draw() {
  const L = $('log'), c = cur(), log = c ? c.log : [];
  $('title').textContent = c ? title(c) : 'Новый диалог';
  const last = log.length - 1;
  const user = m => { const t = uText(m), im = m && typeof m === 'object' && m.img;
    return `<div class="m u${im ? ' wimg' : ''}">${im === 1 ? `<span class="noimg">${ic('image')} картинка</span>` : im ? `<img src="${esc(im)}" alt="картинка">` : ''}${t ? `<p>${m.voice ? `<span class="vtag">${ic('mic')}</span>` : ''}${esc(t)}</p>` : ''}</div>`; };
  L.innerHTML = log.map((x, i) => x.w === 'u' ? user(x.m)
    : `<div class="ma${(x.m.b || []).some(b => b.nb) ? ' wnb' : ''}">${MAV}<div class="m a${(x.m.b || []).some(b => b.nb) ? ' wnb' : ''}">${(x.m.b || []).map(b => b.nb ? nb(b.nb) : b.f ? `<div class="fm">${K(b.f, true)}</div>` : b.edit ? `<p class="ed" data-a="edit" data-q="${esc(b.edit)}">${tex(b.p || '')}<span class="ed-i">${ic('pen')}</span></p>` : `<p>${tex(b.p || '')}</p>`).join('')}
      ${i === last && (x.m.chips || []).length ? `<div class="chips">${x.m.chips.map(h => `<button data-a="chip" data-q="${esc(h.q)}">${esc(h.t)}</button>`).join('')}</div>` : ''}</div></div>`).join('')
    + (BUSY ? `<div class="ma typing"><img class="mav" src="img/mascot-think.webp" alt="" width="34" height="34"><div class="m a typing"><i></i><i></i><i></i>${typeof BUSY === 'string' ? `<span>${esc(BUSY)}</span>` : ''}</div></div>` : '');
  const m = L.lastElementChild;
  L.scrollTop = m && m.classList.contains('wnb') && m.offsetHeight > L.clientHeight - 40 ? m.offsetTop - 12 : L.scrollHeight;
  L.querySelectorAll('img').forEach(im => { if (!im.complete) im.addEventListener('load', () => { L.scrollTop = L.scrollHeight; }, { once: true }); });
}
function side() {
  const when = at => { const d = new Date(at), n = new Date(); return d.toDateString() === n.toDateString() ? d.toTimeString().slice(0, 5) : d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' }); };
  const list = CH.filter(c => c.log.some(x => x.w === 'u') || c.name || c.id === CUR);
  $('list').innerHTML = list.length ? list.map(c => `<div class="d${c.id === CUR ? ' on' : ''}"><button class="d-t" data-a="pick" data-id="${c.id}"><b>${esc(title(c))}</b><small>${when(c.at)}</small></button><button class="ib d-r" data-a="rename" data-id="${c.id}" aria-label="Переименовать диалог">${ic('pen')}</button><button class="ib d-x" data-a="del" data-id="${c.id}" aria-label="Удалить диалог">${ic('trash')}</button></div>`).join('')
    : '<p class="empty">Пока нет диалогов</p>';
}
function mood(st, back) {
  $('av').innerHTML = `<img src="img/mascot${st && st !== 'idle' ? '-' + st : ''}.webp" alt="" width="44" height="44">`; $('av').className = 'av m-' + st;
  $('status').textContent = st === 'think' ? 'думает…' : 'на связи';
  clearTimeout(mood.t); if (back) mood.t = setTimeout(() => mood('idle'), back);
}
function toast(t) { const d = document.createElement('div'); d.className = 'toast'; d.textContent = t; document.body.appendChild(d); setTimeout(() => d.classList.add('on'), 10); setTimeout(() => { d.classList.remove('on'); setTimeout(() => d.remove(), 300); }, 3200); }

/* ---------- диалоги ---------- */
function menu(on) { document.body.classList.toggle('side-on', on === undefined ? !document.body.classList.contains('side-on') : on); }
function newChat() {
  if (BUSY) return;
  // пустой диалог (только приветствие) не копим: убираем его и начинаем заново - чтобы нажатие было видно
  const c = cur(); if (c && !c.log.some(x => x.w === 'u')) CH = CH.filter(x => x !== c);
  CUR = 0; toast('Новый диалог'); ensure(); HP.reset && HP.reset(); data().then(ok => { if (ok) add('a', hello()); }); saveSet(); side(); draw(); menu(false); $('q').focus();
}
function pick(id) { if (BUSY) return; CUR = id; saveSet(); HP.reset && HP.reset(); draw(); side(); menu(false); }
function del(id) {
  const c = CH.find(x => x.id === id); if (!c) return;
  ask('Удалить диалог?', '«' + title(c) + '» будет удалён с телефона насовсем.', 'Удалить', () => {
    CH = CH.filter(x => x.id !== id); save();
    if (CUR === id) { CUR = CH[0] ? CH[0].id : 0; saveSet(); HP.reset && HP.reset(); if (!CUR) { ensure(); data().then(ok => { if (ok) add('a', hello()); }); } }
    draw(); side();
  });
}
// переименовать диалог: своё название вместо первого вопроса; пустое поле - снова по первому вопросу
function rename(id) {
  if (BUSY) return;
  const c = id ? CH.find(x => x.id === id) : ensure(); if (!c) return;
  const M = $('modal');
  M.innerHTML = `<form class="dlg" role="dialog" id="rnf"><b>Название диалога</b><input id="rn" maxlength="60" autocomplete="off" value="${esc(c.name || (c.log.some(x => x.w === 'u') ? title(c) : ''))}" placeholder="Например: Газовые законы">
    <div class="dlg-b"><button type="button" data-m="no">Отмена</button><button type="submit" class="ok">Сохранить</button></div></form>`;
  M.hidden = false; menu(false); trayShow(false);
  const close = () => { M.hidden = true; M.onclick = null; };
  M.onclick = e => { if (e.target === M || e.target.closest('[data-m=no]')) close(); };
  $('rnf').onsubmit = e => { e.preventDefault(); const v = $('rn').value.replace(/\s+/g, ' ').trim();
    if (v) c.name = v; else delete c.name; close(); save(); side(); draw(); toast(v ? 'Диалог переименован' : 'Название - снова по первому вопросу'); };
  const i = $('rn'); i.focus(); i.select();
}
function ask(h, p, yes, fn) {
  const M = $('modal');
  M.innerHTML = `<div class="dlg" role="dialog"><b>${esc(h)}</b><p>${esc(p)}</p><div class="dlg-b"><button data-m="no">Отмена</button><button class="danger" data-m="yes">${esc(yes)}</button></div></div>`;
  M.hidden = false;
  M.onclick = e => { const b = e.target.closest('[data-m]'); if (!b && e.target !== M) return; M.hidden = true; M.onclick = null; if (b && b.dataset.m === 'yes') fn(); };
}

/* ---------- поле ввода, кнопки, картинки ---------- */
function grow() { const q = $('q'); q.style.height = 'auto'; q.style.height = Math.min(140, q.scrollHeight) + 'px'; inputs(); }
function inputs() {   // пустое поле - микрофон (как в мессенджерах), есть текст или картинка - «Отправить»
  const has = !!$('q').value.trim() || !!ATT, mic = !!(NATIVE && NATIVE.canListen && NATIVE.canListen());
  $('send').hidden = !has && mic; $('mic').hidden = has || !mic;
  $('send').disabled = !!BUSY; $('mic').disabled = !!BUSY;
}
function trayShow(on) { const t = $('tray'); on = on === undefined ? t.hidden : on; t.hidden = !on; $('plus').classList.toggle('on', on); }
function attDraw() {
  const a = $('att'); a.hidden = !ATT;
  a.innerHTML = ATT ? `<img src="${esc(ATT.thumb)}" alt=""><span><b>Картинка</b><small>Допишите вопрос или просто отправьте - прочитаю условие</small></span><button type="button" class="ib" data-a="unatt" aria-label="Убрать">${ic('x')}</button>` : '';
  inputs();
}
function attach(inp) {
  const f = inp.files && inp.files[0]; inp.value = ''; if (!f) return;
  if (f.size > 30 * 1024 * 1024) { toast('Картинка слишком большая.'); return; }
  const url = URL.createObjectURL(f), im = new Image();
  im.onload = () => {
    const pic = (mx, q) => { const k = Math.min(1, mx / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(im.naturalWidth * k)); c.height = Math.max(1, Math.round(im.naturalHeight * k)); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height); return q ? c.toDataURL('image/jpeg', q) : c; };
    ATT = { thumb: pic(640, 0.72), full: pic(4000) }; URL.revokeObjectURL(url); attDraw(); trayShow(false);
  };
  im.onerror = () => { URL.revokeObjectURL(url); toast('Не удалось открыть картинку.'); };
  im.src = url;
}
const TASK = 'Дано: m = 2 кг, v = 3 м/с\nНайти: кинетическую энергию';
const QA_SKIP = /^(add_|errorqa|engqa|labqa|algorithm_|formulaqa|audit_qa|deep_qa|diff)/,
  QA_FUN = /^(почему|отчего|зачем|как |можно ли|что будет|что произойд|правда ли|сколько|куда|откуда)/;
function fact() {
  return data().then(ok => { if (!ok) return;
    const L = (HP.kb.qa || []).filter(x => !QA_SKIP.test(x.id) && x.q && x.q[0] && QA_FUN.test(x.q[0]) && (x.a || []).length);
    let seen = []; try { seen = JSON.parse(localStorage.getItem('pm-facts') || '[]'); } catch (e) { /* пусто */ }
    let M = L.filter(x => !seen.includes(x.id)); if (!M.length) { seen = []; M = L; }
    const x = M[Math.floor(Math.random() * M.length)]; if (!x) return;
    seen.push(x.id); try { localStorage.setItem('pm-facts', JSON.stringify(seen.slice(-400))); } catch (e) { /* пусто */ }
    const q = x.q[0].charAt(0).toUpperCase() + x.q[0].slice(1) + '?';
    send('Расскажи что-нибудь интересное', { r: () => { const r = HP.answer(x.q[0], ctx()); r.b.unshift({ p: '**' + q + '**' }); r.chips = [{ t: 'Ещё интересное', q: '#fact' }].concat((r.chips || []).slice(0, 2)); return r; } });
  });
}

/* ---------- вопрос голосом: распознавание речи телефона (служба Android) ---------- */
window.pmVoice = t => { mood('idle'); t = String(t || '').trim(); if (t) send(t, { voice: true }); };
window.pmVoiceErr = m => { mood('idle'); if (m) toast(m); };
function listen() { if (!NATIVE || BUSY) return; trayShow(false); mood('tip'); $('status').textContent = 'слушаю…'; NATIVE.listen(); }

/* ---------- кнопка «Назад» телефона ---------- */
window.pmBack = () => {
  if (!$('modal').hidden) { $('modal').hidden = true; return true; }
  if (document.body.classList.contains('side-on')) { menu(false); return true; }
  if (!$('tray').hidden) { trayShow(false); return true; }
  return false;
};

/* ---------- запуск ---------- */
document.addEventListener('click', e => {
  const b = e.target.closest('[data-a]'); if (!b) return;
  const a = b.dataset.a;
  if (a === 'menu') menu();
  else if (a === 'new') newChat();
  else if (a === 'pick') pick(+b.dataset.id);
  else if (a === 'del') del(+b.dataset.id);
  else if (a === 'rename') rename(+b.dataset.id || 0);
  else if (a === 'tray') trayShow();
  else if (a === 'chip') { if (b.dataset.q === '#fact') fact(); else send(b.dataset.q); }
  else if (a === 'camera') $('fCam').click();
  else if (a === 'gallery') $('fGal').click();
  else if (a === 'edit') { const q = $('q'); q.value = b.dataset.q; grow(); trayShow(false); q.focus(); toast('Исправьте условие и отправьте'); }
  else if (a === 'unatt') { ATT = null; attDraw(); }
  else if (a === 'task') { const q = $('q'); q.value = TASK; grow(); trayShow(false); q.focus(); q.setSelectionRange(0, q.value.length); }
  else if (a === 'quiz') send('Проверь меня');
  else if (a === 'simple') send('Объясни проще');
  else if (a === 'example') send('Пример из жизни');
  else if (a === 'fact') { trayShow(false); fact(); }
  else if (a === 'help') send('Что ты умеешь?');
  else if (a === 'mic') listen();
});
$('form').addEventListener('submit', e => { e.preventDefault(); send($('q').value); });
$('q').addEventListener('input', grow);
$('q').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !('ontouchstart' in window)) { e.preventDefault(); send($('q').value); } });
$('q').addEventListener('focus', () => trayShow(false));
$('fCam').addEventListener('change', e => attach(e.target));
$('fGal').addEventListener('change', e => attach(e.target));
icons(document);
load(); inputs(); side(); draw();
data().then(ok => {
  if (!ok) { add('a', { b: [{ p: 'Не удалось прочитать записи Помощника. Переустановите приложение.' }], chips: [] }); return; }
  const c = cur(); if (!c || !c.log.length) add('a', hello());
});
