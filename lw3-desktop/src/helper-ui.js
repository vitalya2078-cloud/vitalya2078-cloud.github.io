/* =====================================================================
   Помощник: окно чата справа (js/helper.js вместе с helper-core.js).
   Текущий разговор и прошлые диалоги хранятся под учётной записью; тот же разговор открывается
   во весь экран (раздел «Помощник» в меню) - там список диалогов и «Прикрепить файл».
   ===================================================================== */
let HPLOG = [], HPREADY = null, HPBUSY = false, HPLOGK = '', HPATT = null;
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
      ${PROFILE ? `<button class="hp-fullb" data-hp="full" title="Полный чат: решение задач, диалоги, прикрепление файлов">${ic('maximize-2')}<span>Полный чат</span></button>` : ''}<button class="hp-ib" data-hp="clear" title="Начать разговор заново">${ic('trash-2')}</button><button class="hp-ib" data-hp="close" title="Закрыть (Esc)">${ic('x')}</button></header>
    <div class="hp-log" id="hp-log" aria-live="polite"></div>
    <form class="hp-in" id="hp-form" autocomplete="off"><textarea id="hp-q" class="hp-q" rows="1" maxlength="600" placeholder="Ваш вопрос…"></textarea><button class="hp-send" title="Отправить (Enter)">${ic('send')}</button></form>`;
  document.body.appendChild(p);
  hpInput(p.querySelector('#hp-q'), p.querySelector('#hp-form'), 120, hpClose);
  p.addEventListener('click', e => { const b = e.target.closest('[data-hp]'); if (b) hpAct(b); });
  return p;
}
// поле вопроса: Enter - отправить, Shift+Enter - новая строка; набор не должен управлять работой или тренажёром (у них свои клавиши на документе)
function hpInput(q, form, maxH, esc) {
  q.addEventListener('keydown', e => {
    e.stopPropagation();
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); hpSend(q.value); }
    else if (e.key === 'Escape' && esc) { e.preventDefault(); esc(); }
  });
  q.addEventListener('keyup', e => e.stopPropagation());
  q.addEventListener('input', () => { q.style.height = 'auto'; q.style.height = Math.min(maxH, q.scrollHeight) + 'px'; });
  form.addEventListener('submit', e => { e.preventDefault(); hpSend(q.value); });
}
function hpAct(b) {
  const a = b.dataset.hp;
  if (a === 'close') hpClose();
  else if (a === 'clear') { HPLOG = []; HP.reset(); hpSave(); hpDraw(); hpHello(); }
  else if (a === 'chip') hpSend(b.dataset.q);
  else if (a === 'note') { openNote(b.dataset.n, b.dataset.s || ''); }
  else if (a === 'go') hpGo(b.dataset.g);
  else if (a === 'full') { if (hpCtx().solving) return toast('Во время решения (тест, лабораторная, задача) Помощник во весь экран недоступен.', 'bad'); hpClose(); hpGo('page:helper'); }
  else if (a === 'tofull') { if (hpCtx().solving) return toast('Во время решения (тест, лабораторная, задача) Помощник во весь экран недоступен.', 'bad'); const q = b.dataset.q; hpClose(); hpGo('page:helper');
    setTimeout(() => { if (!hpFullOn()) return; const r = hpSolve(q, hpCtx()); if (r) { hpAdd('a', r); hpMood('joy', 4500); } }, 250); }
  else if (a === 'new') hpNew();
  else if (a === 'pick') hpPick(+b.dataset.id);
  else if (a === 'del') hpDel(+b.dataset.id);
  else if (a === 'attach') { const f = document.getElementById('hpx-file'); if (f) f.click(); }
  else if (a === 'unatt') { HPATT = null; hpAttDraw(); }
}
// разговор этой учётной записи (при смене курсанта - его разговор)
function hpLoad() {
  if (HPLOGK === hpKey()) return;
  HPLOGK = hpKey(); HPARCH = null; HPATT = null;
  try { HPLOG = (store.get(hpKey(), []) || []).slice(-30); } catch (e) { HPLOG = []; }
  if (window.HP && HP.reset) HP.reset();
}
function hpShow(q, shown) {
  const p = hpPanel(); document.body.classList.add('hp-open'); p.classList.add('on'); hpFab();
  hpLoad(); hpWhere(); hpDraw();
  hpData().then(ok => {
    if (!ok) { hpAdd('a', { b: [{ p: 'Не удалось прочитать записи Помощника. Переустановите программу.' }], chips: [], links: [] }); return; }
    if (!HPLOG.length) hpHello();
    if (q) hpSend(q, shown);
  });
  setTimeout(() => { const t = document.getElementById('hp-q'); if (t) t.focus(); }, 30);
}
function hpClose() { const p = document.getElementById('hp'); if (p) p.classList.remove('on'); document.body.classList.remove('hp-open'); hpFab(); }
function hpToggle() {
  if (hpFullOn()) { const t = document.querySelector('.hpx .hp-q'); if (t) t.focus(); return; }   // разговор и так во весь экран
  const p = document.getElementById('hp'); if (p && p.classList.contains('on')) hpClose(); else hpShow(); }
const hpFullOn = () => SCREEN === 'labs' && PAGE === 'helper' && !!document.querySelector('.hpx');
function hpWhere() { const c = hpCtx(), w = document.getElementById('hp-where'); if (w) w.textContent = c.locked ? 'на проверке знаний молчу' : (c.whereN || 'физика курса и программа');
  document.querySelectorAll('#hp [data-hp="full"]').forEach(b => { b.style.display = c.solving ? 'none' : ''; }); }
function hpHello() {
  const c = hpCtxFull(); const r = HP.answer('привет', c);
  r.chips = c.locked ? [] : c.rb ? [{ t: 'Что такое ОЗР?', q: 'что такое озр' }, { t: 'Зачем нужна АЗ-5?', q: 'аз-5' }, { t: 'Почему взорвался реактор?', q: 'причины аварии' }] : c.teacher ? [{ t: 'Сводка по ' + grpW('d'), q: 'сводка по ' + grpW('d') }, { t: 'Как проверить работу?', q: 'как проверить работу' }] : (c.lab ? [{ t: 'О чём ЛР ' + c.lab + '?', q: 'лр ' + c.lab }, { t: 'Потренируй к защите', q: 'проверь меня лр ' + c.lab }, { t: 'Что ты умеешь?', q: 'что ты умеешь' }] : [{ t: 'Что мне сделать сегодня?', q: 'что мне делать' }, { t: 'Что ты умеешь?', q: 'что ты умеешь' }, { t: 'Как сдать работу?', q: 'как сдать работу' }]);
  if (c.rb && !c.locked) {   // на тренажёре РБМК Помощник говорит как старший инженер смены
    r.b = [{ p: '**Старший инженер смены на связи.** Я рядом с пультом: подскажу, что значат показания, зачем нужна каждая защита и почему нельзя спешить с подъёмом мощности.' },
      { p: 'Правило смены: сначала смотри на ОЗР и период разгона, потом трогай стержни. Спрашивай — объясню по регламенту.' }];
    r.chips = [{ t: 'Что такое ОЗР?', q: 'что такое озр' }, { t: 'Зачем нужна АЗ-5?', q: 'аз-5' }, { t: 'Что такое йодная яма?', q: 'йодная яма' }, { t: 'Почему взорвался реактор?', q: 'причины аварии' }];
  }
  hpAdd('a', r);
}
function hpSend(text, shown) {
  let t = String(text || '').trim(); const att = hpFullOn() ? HPATT : null;
  if ((!t && !att) || HPBUSY) return;
  if (!shown) document.querySelectorAll('.hp-q').forEach(q => { q.value = ''; q.style.height = 'auto'; });
  if (att) { HPATT = null; hpAttDraw(); }
  hpAdd('u', att ? { t: shown || t, img: att.thumb, f: att.name } : shown || t); const needOcr = !!att && typeof hpOcr === 'function' && !(typeof HPSOLVE !== 'undefined' && HPSOLVE.looks(t));
  HPBUSY = needOcr ? 'Читаю текст с картинки…' : true; hpMood('think'); hpDraw();
  // картинка без вопроса: сначала прочитать с неё текст условия (если распознавание есть в программе)
  const read = needOcr ? hpOcr(att.full).catch(e => { console.warn('Помощник: распознавание', e); return ''; }) : Promise.resolve('');
  // задачи «Практических занятий» узнаём по тексту - нужен сборник задач (часть программы «work»)
  const bank = typeof HPSOLVE !== 'undefined' && typeof TK_BANK === 'undefined' && typeof fzChunk === 'function' ? fzChunk('work') : Promise.resolve(true);
  const tb = typeof HPSOLVE !== 'undefined' && typeof bankLoad === 'function' ? bankLoad() : Promise.resolve(null);   // и банк вопросов тестов
  Promise.all([hpData(), read, bank, tb]).then(([ok, ocr]) => {
    HPBUSY = false; if (!ok) return;
    hpWhere(); let r;
    if (needOcr) { const o = String(ocr || '').trim(); if (o) { r = hpOcrSay(o); t = (o + ' ' + t).trim(); } }
    try { r = !t ? { b: [{ p: 'Текст на картинке я не разобрал. Наберите, пожалуйста, условие словами (можно прямо с числами и единицами) - разберу задачу и запишу решение, как в тетради.' }], chips: [], links: [] }
      : (/^#q\s/.test(t) ? null : hpSolve(t, hpCtx(), r)) || (r ? { b: r.b.concat([{ p: 'Задачу в этом тексте я не нашёл. Если это условие - проверьте, что числа и единицы прочитаны верно, и пришлите его текстом.' }]), chips: [], links: [] } : HP.answer(t, hpCtxFull())); } catch (e) { console.warn('Помощник', e); r = { b: [{ p: 'Что-то пошло не так с этим вопросом. Попробуйте сформулировать иначе.' }], chips: [], links: [] }; }
    setTimeout(() => { hpAdd('a', r); const f = String((r.b[0] || {}).p || ''); hpMood(/^(\*\*)?(Верно|Правильно|Точно|Отлично|Да,)/.test(f) ? 'joy' : r.chips && r.chips.length ? 'tip' : 'idle', 4500); }, 120 + Math.min(500, JSON.stringify(r.b).length));   // «думает» - чуть дольше над длинным ответом
  });
}
// задача по условию: решение «как в тетради»; задачи «Практических занятий» - только подсказки (правило «без автоподсчёта»)
function hpSolve(t, c, pre) {
  if (c.locked || typeof HPSOLVE === 'undefined' || !HPSOLVE.looks(t)) return null;
  if (c.solving && !hpOwnTask(t)) return { b: (pre ? pre.b : []).concat([{ p: '**Сейчас идёт решение** (' + (c.whereN || 'тест, работа или задача') + '), поэтому задачи за Вас не решаю - только объясняю физику.' }, { p: 'Спросите, что непонятно: смысл величины, закон, как выразить букву из формулы. Целиком разобрать задачу можно на экране «Помощник», когда закончите.' }]), chips: [], links: [] };
  let r; try { r = HPSOLVE.solve(t); } catch (e) { console.warn('Помощник: решение', e); return null; }
  if (r.kind === 'none') return null;
  const head = pre ? pre.b : [], Q = HPSOLVE.QS;
  const tq = hpOwnTest(t);
  if (tq) return { b: head.concat([{ p: '**Это вопрос из тестов** (тема ' + tq.id.split('.')[0] + '). Отвечаете на него Вы сами - решение за Вас не пишу.' }, { p: 'Могу объяснить физику по теме: спросите, например, «что такое момент инерции» или «как связаны частота и период».' }]), chips: [], links: [] };
  const own = hpOwnTask(t);
  if (own) {   // задача сборника: числа не подставляем, только ход решения
    const h = r.kind === 'ok' ? HPSOLVE.hints(r) : [];
    return { b: head.concat([{ p: '**Это задача из «Практических занятий»** («' + own.title + '»). Её Вы решаете сами - числа за Вас не подставляю.' + (h.length ? ' Подскажу ход решения:' : ' Подсказки к ней есть на экране задачи.') }],
      h.map(x => ({ p: x.t + ': $' + x.f + '$' })), [{ p: 'Сначала запишите «Дано» и переведите единицы в СИ, потом выразите искомое и подставьте числа.' }]), chips: [], links: [], go: 'page:tasks' };
  }
  // целиком задачи решаются только в полноценном чате (экран «Помощник»); в маленьком - предложение перейти
  if (!hpFullOn()) return { b: head.concat([{ p: '**Вижу задачу.** Полное решение «как в тетради» (Дано / СИ / Найти / Решение / Ответ) пишу в полноценном чате - там удобнее читать формулы и прикрепить фото условия.' }, { p: 'Нажмите «Решить в полном чате» - перенесу задачу туда и сразу решу. А здесь могу объяснить закон или величину.' }]), chips: [], links: [], solveQ: t };
  const gv = r.r ? r.r.G.map(g => '$' + Q[g.id].tex + ' = ' + HPSOLVE.show(g.id, g.si) + '$').join(', ') : '';
  if (r.kind === 'nofind') return { b: head.concat([{ p: 'Вижу данные: ' + gv + '. Но не понял, что нужно найти.' }, { p: 'Допишите вопрос, например: «Найдите скорость» или «Найти: v».' }]), chips: [], links: [] };
  if (r.kind === 'stuck') {
    const fd = r.r.find.map(id => '$' + Q[id].tex + '$ (' + Q[id].name + ')').join(', ');
    return { b: head.concat([{ p: 'Я понял условие так: дано ' + gv + '; найти ' + fd + '.' },
      { p: 'Связать их известными мне формулами не получилось: возможно, в условии не хватает величины, или задача из нескольких тел и этапов. Проверьте, всё ли указано; данные можно записать буквами: «m = 2 кг, v = 10 м/с, найти: Ek».' }]), chips: [], links: [] };
  }
  const n = HPSOLVE.notebook(r);
  return { b: head.concat([{ nb: n }]), chips: [{ t: 'Откуда эта формула?', q: n.names[n.names.length - 1] }], links: [] };
}
// похож ли текст на задачу сборника или вопрос теста (слова условия без чисел варианта)
const hpWords = x => new Set(String(x).toLowerCase().replace(/ё/g, 'е').replace(/\{[^}]*\}/g, ' ').match(/[а-я]{4,}/g) || []);
function hpLike(t, list, txt, min) {
  const u = hpWords(t); let best = null, bs = 0;
  list.forEach(k => { const w = hpWords(txt(k)); if (w.size < 3) return; let n = 0; w.forEach(x => { if (u.has(x)) n++; }); const sc = n / (w.size < min ? Math.max(w.size, u.size) : w.size); if (sc > bs) { bs = sc; best = k; } });   // короткий вопрос - только если и текст такой же короткий
  return bs >= 0.7 ? best : null;
}
function hpOwnTask(t) { return typeof TK_BANK === 'undefined' ? null : hpLike(t, TK_BANK, k => k.text, 6); }
function hpOwnTest(t) { return typeof BANK === 'undefined' || !BANK || !BANK.q ? null : hpLike(t, BANK.q, q => q.t, 5); }
function hpOcrSay(t) { const s = t.replace(/\s+/g, ' ').trim(); return { b: [{ p: 'Прочитал на картинке: «' + (s.length > 400 ? s.slice(0, 400) + '…' : s) + '»' }] }; }
// запись решения: Дано (и СИ) | Решение, Ответ
function hpNb(n) {
  return `<div class="hp-nb"><div class="hp-nbg"><b class="hp-nbh">Дано:</b>${n.given.map(g => `<div class="hp-nbr"><span>${hpK(g[0], false)}</span>${g[1] ? `<span class="hp-si">${hpK(g[1], false)}</span>` : ''}${g[2] ? `<small>${esc(g[2])}</small>` : ''}</div>`).join('')}
      <div class="hp-nbf">${n.find.map(f => hpK(f, false)).join('<br>')}</div></div>
    <div class="hp-nbs"><b class="hp-nbh">Решение:</b>${n.sol.map(x => (x.t ? `<p class="hp-nbt">${esc(x.t)}</p>` : '') + `<div class="hp-f${x.br ? ' br' : ''}">${hpK(x.f, !x.br)}</div>`).join('')}
      <p class="hp-nba"><b>Ответ:</b> ${n.ans.map(a => hpK(a, false)).join('; ')}.</p></div></div>`;
}
let HPMOOD_T = 0;
function hpMood(st, back) { ['hp-av', 'hp-av2'].forEach(id => { const el = document.getElementById(id); if (el) { el.innerHTML = hpMascot(st, 40); el.className = 'hp-av m-' + st; } }); clearTimeout(HPMOOD_T); if (back) HPMOOD_T = setTimeout(() => hpMood('idle'), back); }
function hpAdd(who, m) { HPLOG.push({ w: who, m, at: Date.now() }); if (HPLOG.length > 60) HPLOG.splice(0, HPLOG.length - 60); hpSave(); hpDraw(); }
// картинки занимают место: в текущем разговоре храним 3 последние, в прошлых диалогах - только отметку «картинка»
const hpUT = m => (typeof m === 'string' ? m : (m && m.t) || '');
function hpNoImg(log, keep) {
  let n = 0;
  return log.slice().reverse().map(x => { if (x.w !== 'u' || typeof x.m === 'string' || !x.m.img) return x; if (++n <= keep) return x; return { ...x, m: { t: x.m.t, img: 1, f: x.m.f } }; }).reverse();
}
function hpSave() {
  if (!PROFILE && SCREEN !== 'teacher') return;
  try { store.set(hpKey(), hpNoImg(HPLOG.slice(-30), 3)); } catch (e) { try { store.set(hpKey(), hpNoImg(HPLOG.slice(-30), 0)); } catch (e2) { /* место кончилось - разговор просто не сохранится */ } }
  if (hpFullOn()) hpSideDraw();
}
function hpTex(s) {   // текст ответа: **жирный**, $формула$ (KaTeX, если уже загружен; иначе как есть)
  return esc(orgTxt(s)).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\$([^$]+)\$/g, (m, t) => hpK(t.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>'), false));
}
function hpK(t, disp) {
  if (window.katex) { try { return window.katex.renderToString(t, { throwOnError: false, displayMode: disp }); } catch (e) { /* ниже - как текст */ } }
  return `<code class="hp-tx">${esc(t)}</code>`;
}
function hpDraw() {
  if (!document.querySelector('.hp-log')) return;
  if (!window.katex && typeof katexLoad === 'function') katexLoad().then(k => { if (k) hpDraw(); });
  const last = HPLOG.length - 1;
  const user = m => { const t = hpUT(m), im = typeof m === 'object' && m && m.img; return `<div class="hp-m u${im ? ' wimg' : ''}">${im === 1 ? `<span class="hp-noimg">${ic('image')} ${esc(m.f || 'картинка')}</span>` : im ? `<img class="hp-img" src="${esc(im)}" alt="${esc(m.f || 'картинка')}" title="${esc(m.f || '')}">` : ''}${t ? `<p>${esc(t)}</p>` : ''}</div>`; };
  const html = HPLOG.map((x, i) => x.w === 'u' ? user(x.m)
    : `<div class="hp-m a${(x.m.b || []).some(b => b.nb) ? ' wnb' : ''}">${(x.m.b || []).map(b => b.nb ? hpNb(b.nb) : b.f ? `<div class="hp-f">${hpK(b.f, true)}</div>` : `<p>${hpTex(b.p)}</p>`).join('')}
        ${(x.m.links || []).length ? `<div class="hp-ln">${x.m.links.slice(0, 3).map(l => `<button data-hp="note" data-n="${esc(l.note)}" data-s="${esc(l.s || '')}">${ic('book-open')} ${esc(l.h || 'Конспект')}</button>`).join('')}</div>` : ''}
        ${x.m.solveQ && !hpFullOn() ? `<div class="hp-ln"><button data-hp="tofull" data-q="${esc(x.m.solveQ)}">${ic('maximize-2')} Решить в полном чате</button></div>` : ''}
        ${x.m.go ? `<div class="hp-ln"><button data-hp="go" data-g="${esc(x.m.go)}">${ic('chevron-right')} Открыть</button></div>` : ''}
        ${i === last && (x.m.chips || []).length ? `<div class="hp-ch">${x.m.chips.map(c => `<button data-hp="chip" data-q="${esc(c.q)}">${esc(orgTxt(c.t))}</button>`).join('')}</div>` : ''}</div>`).join('')
    + (HPBUSY ? `<div class="hp-m a typing"><i></i><i></i><i></i>${typeof HPBUSY === 'string' ? `<span>${esc(HPBUSY)}</span>` : ''}</div>` : '');
  // длинный ответ (решение задачи) - показать с начала, короткий - прокрутить вниз
  const bottom = L => { const m = L.lastElementChild; if (m && !m.classList.contains('wnb')) { L.scrollTop = L.scrollHeight; return; } L.scrollTop = m && m.offsetHeight > L.clientHeight - 40 ? m.offsetTop - 12 : L.scrollHeight; };
  document.querySelectorAll('.hp-log').forEach(L => { L.innerHTML = html; bottom(L); L.querySelectorAll('img.hp-img').forEach(i => { if (!i.complete) i.addEventListener('load', () => bottom(L), { once: true }); }); });
}
// «Открыть»: раздел программы или работа
function hpGo(g) {
  const [k, v] = String(g).split(':');
  if (k === 'page' && v === 'helper' && hpCtx().solving) return;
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
        ${c.sub ? `<p class="hp-amb">Индекс: ${esc(c.sub)}.</p>` : ''}${c.x ? `<p><b>Здесь:</b> ${hpTex(c.x)}</p>` : ''}<p>${hpTex(c.d)}</p>${c.also && c.also.length ? `<p class="hp-amb">В этой же теме ${hpK(s.base, false)} - ещё ${esc(c.also.join('; '))}.</p>` : ''}${c.amb ? `<p class="hp-amb">В других темах этой буквой обозначают: ${esc(c.amb.slice(1, 4).join(', '))}.</p>` : ''}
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
  // план занятий преподавателя (plan.js): сроки ЛР, если в журнале этого компьютера их нет, и задания текущей недели
  const PL = typeof plEff === 'function' ? plEff() : null, pdue = {};
  if (PL) PL.weeks.forEach(w => (w.items || []).forEach(x => { if (x.k === 'lab' && x.due) pdue[x.v] = x.due; }));
  const labs = labNums().map(n => { const S = labState(n, PROFILE.id), done = !!(S && S.done), due = (typeof tDue === 'function' ? tDue(n) : '') || pdue[n] || '';
    const late = typeof tLate === 'function' && tDue(n) ? tLate(n, done, S && S.saved) : !done && !!due && Date.now() > new Date(due + 'T23:59:59').getTime();
    return { n, t: labTitle(n), done, go: !!(S && !done && (S.max || 0) > 0), st: S ? labStatus(n, S) : 'не начата', due, late }; });
  let week = null;
  if (PL) { const N = plNow(PL), w = PL.weeks[N.i]; week = { n: N.i + 1, st: N.st, memo: w.memo || '', items: (w.items || []).map(x => ({ k: x.k, v: x.v, t: plText(x), s: { note: `прочитать конспект темы ${x.v}`, lab: `подготовить допуск к ЛР ${labNo(x.v)}`, task: `решить задачи по теме ${x.v}`, test: `самопроверка по теме ${x.v}` }[x.k] || plText(x), done: plSt(x).done })) }; }
  const W = typeof fzWeakTopics === 'function' ? fzWeakTopics() : {}; const weak = Object.keys(W).map(k => ({ id: k, t: W[k].title, k: W[k].k })).sort((a, b) => b.k - a.k);
  const wrong = typeof stWrongIds === 'function' ? stWrongIds().length : 0;
  return { labs, weak, wrong, week };
}
// преподавателю: те же данные, что на экране «Сводка по классу», для ответа словами
function hpClassData() {
  if (SCREEN !== 'teacher' || typeof tJournal !== 'function' || typeof tSummaryData !== 'function') return null;
  const all = tJournal(), rows = (typeof TJG === 'string' && TJG) ? all.filter(x => x.group === TJG) : all; if (!rows.length) return { n: 0 };
  const D = tSummaryData(rows);
  const labs = D.exp.map(n => ({ n, done: rows.filter(x => x.labs[n] && x.labs[n].done).length, late: rows.filter(x => !(x.labs[n] && x.labs[n].done) && tLate(n, false)).length }));
  const behind = D.miss.map(m => ({ fio: m.x.fio, left: m.list.length })).sort((a, b) => b.left - a.left);
  const w = D.topics[0]; const tName = t => tpTitle(t) || 'тема ' + t;
  const weakQ = w && w.n >= 5 && w.ok / w.n < 0.75 ? `Слабее всего тема «${tName(w.t)}»: верно ${Math.round(w.ok / w.n * 100)} % ответов на экзаменах.` + (D.hard[0] ? ` Чаще всего ошибаются в вопросе № ${D.hard[0].id} - его стоит разобрать на занятии.` : '') : '';
  return { n: rows.length, files: rows.reduce((s, x) => s + Object.keys(x.labs).length + x.ex.length, 0), labs, behind, weakQ };
}

/* ---------- Помощник во весь экран: диалоги слева, разговор, «Прикрепить файл» ---------- */
let HPARCH = null;   // прошлые диалоги [{ id, t, at, log }], новые сверху
const hpArchKey = () => hpKey() + 's';
function hpArch() { if (!HPARCH) { try { HPARCH = store.get(hpArchKey(), []) || []; } catch (e) { HPARCH = []; } } return HPARCH; }
function hpArchSave() {
  HPARCH = hpArch().slice(0, 20);
  try { store.set(hpArchKey(), HPARCH); } catch (e) { HPARCH = HPARCH.slice(0, 8); try { store.set(hpArchKey(), HPARCH); } catch (e2) { /* не сохранилось */ } }
}
const hpAsked = log => log.some(x => x.w === 'u');
function hpTitle(log) { const u = log.find(x => x.w === 'u'); if (!u) return 'Новый диалог'; const t = hpUT(u.m).replace(/\s+/g, ' ').trim(); return t ? (t.length > 60 ? t.slice(0, 58) + '…' : t) : 'Картинка ' + (u.m.f || ''); }
function hpPut() { if (hpAsked(HPLOG)) hpArch().unshift({ id: Date.now(), t: hpTitle(HPLOG), at: HPLOG[HPLOG.length - 1].at, log: hpNoImg(HPLOG.slice(-30), 0) }); }
function hpNew() { if (HPBUSY) return; hpPut(); hpArchSave(); HPLOG = []; HP.reset(); hpSave(); hpDraw(); hpHello(); hpFocus(); }
function hpPick(id) {
  if (HPBUSY) return; const A = hpArch(), i = A.findIndex(d => d.id === id); if (i < 0) return;
  const d = A.splice(i, 1)[0]; hpPut(); HPARCH = hpArch(); hpArchSave(); HPLOG = d.log || []; HP.reset(); hpSave(); hpDraw(); hpFocus();
}
function hpDel(id) {
  if (!id) { if (HPBUSY) return; HPLOG = []; HP.reset(); hpSave(); hpDraw(); hpHello(); return; }   // текущий: очистить
  HPARCH = hpArch().filter(d => d.id !== id); hpArchSave(); hpSideDraw();
}
const hpWhen = at => { const d = new Date(at), n = new Date(); return d.toDateString() === n.toDateString() ? 'сегодня, ' + d.toTimeString().slice(0, 5) : d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' }); };
function hpSideDraw() {
  const L = document.getElementById('hpx-list'); if (!L) return;
  const row = (id, t, at, on) => `<div class="hpx-d ${on ? 'on' : ''}"><button class="hpx-dt" ${on ? 'disabled' : `data-hp="pick" data-id="${id}"`}><b>${esc(t)}</b><small>${at ? hpWhen(at) : 'сейчас'}</small></button><button class="hp-ib" data-hp="del" data-id="${id}" title="${on ? 'Очистить диалог' : 'Удалить диалог'}">${ic('trash-2')}</button></div>`;
  const cur = HPLOG.length ? HPLOG[HPLOG.length - 1].at : 0;
  L.innerHTML = row(0, hpTitle(HPLOG), cur, true) + hpArch().map(d => row(d.id, d.t, d.at, false)).join('');
}
function hpFocus() { setTimeout(() => { const t = document.querySelector('.hpx .hp-q'); if (t) t.focus(); }, 30); }
function pgHelper() {
  setTimeout(hpFullInit, 0);
  if (typeof PGH !== 'undefined') PGH = { t: 'Помощник', sub: 'Физика, космос и природа, задачи по условию, работа с программой', extra: '', h: '', lead: `<span class="hp-av" id="hp-av2">${hpMascot('idle', 34)}</span>` };
  return `<div class="hpx">
    <aside class="hpx-side"><div class="hpx-me" aria-hidden="true"><span class="hpx-mav">${hpMascot('idle', 132)}</span><b>Помощник</b><small>Знает курс, конспекты и задачи. Работает без интернета.</small></div><button class="btn hpx-new" data-hp="new">${ic('square-pen')} Новый диалог</button>
      <div class="hpx-list" id="hpx-list"></div></aside>
    <section class="hpx-main">
      <div class="hp-log hpx-log" aria-live="polite"></div>
      <form class="hp-in hpx-in" id="hpx-form" autocomplete="off"><div class="hpx-att" id="hpx-att" hidden></div>
        <div class="hpx-row"><button type="button" class="hp-ib hpx-clip" data-hp="attach" title="Прикрепить файл: фото или скан условия (PNG, JPG) или текстовый файл">${ic('paperclip')}</button>
        <textarea class="hp-q" rows="1" maxlength="2000" placeholder="Вопрос или условие задачи…"></textarea><button class="hp-send" title="Отправить (Enter)">${ic('send')}</button></div>
        <input type="file" id="hpx-file" hidden accept="image/png,image/jpeg,image/bmp,image/webp,image/gif,.txt,text/plain"></form></section></div>`;
}
function hpFullInit() {
  const box = document.querySelector('.hpx'); if (!box || box.dataset.on) return; box.dataset.on = '1';
  if (document.body.classList.contains('hp-open')) hpClose();
  box.addEventListener('click', e => { const b = e.target.closest('[data-hp]'); if (b) hpAct(b); });
  hpInput(box.querySelector('.hp-q'), box.querySelector('#hpx-form'), 200, null);
  box.querySelector('#hpx-file').addEventListener('change', e => hpAttach(e.target));
  hpLoad(); hpSideDraw(); hpAttDraw(); hpDraw();
  hpData().then(ok => {
    if (!ok) { hpAdd('a', { b: [{ p: 'Не удалось прочитать записи Помощника. Переустановите программу.' }], chips: [], links: [] }); return; }
    if (!HPLOG.length) hpHello();
  });
  hpFocus();
}
function hpAttDraw() {
  const a = document.getElementById('hpx-att'); if (!a) return;
  a.hidden = !HPATT; a.innerHTML = HPATT ? `<img src="${esc(HPATT.thumb)}" alt=""><span><b>${esc(HPATT.name)}</b><small>Картинка будет отправлена с сообщением</small></span><button type="button" class="hp-ib" data-hp="unatt" title="Убрать картинку">${ic('x')}</button>` : '';
}
// «Прикрепить файл»: картинка - уменьшенная копия в разговор и полная для чтения текста; текстовый файл - в поле вопроса
function hpAttach(inp) {
  const f = inp.files && inp.files[0]; inp.value = ''; if (!f) return;
  const nm = f.name || 'файл';
  if (/^text\//.test(f.type) || /\.txt$/i.test(nm)) {
    if (f.size > 200000) { toast('Текстовый файл слишком большой: прикрепите только условие задачи.', 'bad'); return; }
    const r = new FileReader();
    r.onload = () => { let t = String(r.result || ''); if (/�/.test(t)) { const r2 = new FileReader(); r2.onload = () => hpPutText(String(r2.result || '')); r2.readAsText(f, 'windows-1251'); return; } hpPutText(t); };
    r.readAsText(f, 'utf-8'); return;
  }
  if (!/^image\//.test(f.type) && !/\.(png|jpe?g|bmp|webp|gif)$/i.test(nm)) { toast('Прикрепить можно картинку (PNG, JPG) или текстовый файл с условием.', 'bad'); return; }
  if (f.size > 25 * 1024 * 1024) { toast('Картинка слишком большая (больше 25 МБ).', 'bad'); return; }
  const url = URL.createObjectURL(f), im = new Image();
  im.onload = () => {
    const pic = (mx, q) => { const k = Math.min(1, mx / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(im.naturalWidth * k)); c.height = Math.max(1, Math.round(im.naturalHeight * k)); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height); return q ? c.toDataURL('image/jpeg', q) : c; };
    HPATT = { name: nm, thumb: pic(480, 0.78), full: pic(2400) }; URL.revokeObjectURL(url); hpAttDraw(); hpFocus();
  };
  im.onerror = () => { URL.revokeObjectURL(url); toast('Не удалось открыть картинку: файл повреждён или такой формат не поддерживается.', 'bad'); };
  im.src = url;
}
function hpPutText(t) {
  const q = document.querySelector('.hpx .hp-q'); if (!q) return;
  t = t.replace(/\r/g, '').replace(/\n{3,}/g, '\n\n').trim().slice(0, 2000);
  q.value = (q.value ? q.value.trim() + '\n' : '') + t; q.dispatchEvent(new Event('input')); q.focus();
}
