/* =====================================================================
   «Физпрактикум» для Windows: конспекты.
   Тексты — lw3-desktop/notes/*.md, при сборке превращаются в notes/notes.json (notes_md.py).
   Формулы рисует KaTeX (katex/, загружается при первом открытии конспекта).
   К теме курса — видеоурок video/t<n>.mp4 (если он есть в сборке).
   ===================================================================== */
let NOTES = null, NOTE = '', NOTE_SEC = '', KATEX = null;
let NOTES_P = null;
function notesLoad() { return NOTES ? Promise.resolve(NOTES) : (NOTES_P || (NOTES_P = notesFetch())); }
async function notesFetch() {
  let N; try { const r = await fetch('notes/notes.json'); N = await r.json(); } catch (e) { N = { notes: [], err: true }; }
  NOTES = N;
  NOTES.byId = {}; NOTES.notes.forEach(x => { NOTES.byId[x.id] = x; });
  return NOTES;
}
function katexLoad() {
  if (KATEX) return KATEX;
  KATEX = new Promise(res => {
    const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'katex/katex.min.css'; document.head.appendChild(l);
    const s = document.createElement('script'); s.src = 'katex/katex.min.js'; s.onload = () => res(window.katex || null); s.onerror = () => res(null); document.head.appendChild(s);
  });
  return KATEX;
}
/* \\htmlClass — цвета в формулах (вычисляемая величина, постоянные); \\cst{...} — постоянная */
const KX_OPT = d => ({ displayMode: d, throwOnError: false, strict: false, output: 'html', trust: c => c.command === '\\htmlClass', macros: { '\\cst': '\\htmlClass{fc}{#1}' } });
async function texRender(root) {
  if (!root || !root.querySelector('.tx:not(.ok)')) return;
  const k = await katexLoad(); if (!k) return;
  root.querySelectorAll('.tx:not(.ok)').forEach(e => {
    try { k.render(e.dataset.t, e, KX_OPT(e.classList.contains('d'))); e.classList.add('ok'); } catch (x) {}
  });
}
/* в программе Windows видео идёт через свой протокол fzv с перемоткой (Range); в браузере — обычный файл */
const vsrc = id => (IS_TAURI ? 'http://fzv.localhost/video/' : 'video/') + id + '.mp4';
const nReadKey = () => 'fz-nread-' + (PROFILE ? PROFILE.id : '');
const nRead = () => store.get(nReadKey(), {});
const nMark = id => { if (!PROFILE) return; const R = nRead(); R[id] = Date.now(); store.set(nReadKey(), R); };
const nMin = x => Math.max(3, Math.round(x.words / 140));
const nKind = x => (x.kind === 'topic' ? (typeof noteExtra === 'function' && noteExtra().includes(x.id) ? 'Раздел курса' : `Тема ${typeof crsTopics === 'function' && crsTopics().includes(x.n) ? tpNo(x.n) : x.n}`) : `Лабораторная работа № ${typeof labNo === 'function' ? labNo(x.n) : x.n}`);

function pgNotes() {
  if (!NOTES) { notesLoad().then(() => { if (SCREEN === 'labs' && PAGE === 'notes') render(); }); return pgHead('Конспекты') + '<p class="mute">Загрузка…</p>'; }
  if (/^k:/.test(NOTE)) { const k = knAll().find(y => y.id === NOTE.slice(2)); if (k) return knView(k); NOTE = ''; }
  if (/^p:/.test(NOTE)) { const pt = progTopics().find(y => y.id === NOTE); if (pt) return progView(pt); NOTE = ''; }
  if (noteAlias(NOTE) !== NOTE) NOTE = noteAlias(NOTE);
  const x = NOTE && NOTES.byId[NOTE];
  if (x) return noteView(x);
  const R = nRead(), list = k => { const L = NOTES.notes.filter(x => x.kind === k && noteShown(x)); return k === 'topic' ? noteOrder(L) : L; };   // только курс (course.js)
  const card = x => `<button class="fz-ncard ${x.kind}" data-d="note" data-v="${x.id}">
      ${x.kind === 'lab' ? `<img src="${cover(x.n)}" alt="">` : `<span class="fz-tn">${noteExtra().includes(x.id) ? ic('book-open') : typeof crsTopics === 'function' && crsTopics().includes(x.n) ? tpNo(x.n) : x.n}</span>`}
      <span class="fz-nct"><small>${nKind(x)}</small><b>${esc(x.title)}</b>
      <span class="fz-ntags"><i>${ic('clock')} ${nMin(x)} мин</i>${x.video ? `<i>${ic('video')} Видеоурок</i>` : ''}${R[x.id] ? `<i class="ok">${ic('check')} Прочитано</i>` : ''}</span></span></button>`;
  if (!NOTES.notes.length) return pgHead('Конспекты') + '<p class="mute">Конспекты не найдены.</p>';
  const K = knAll().map(k => Object.assign({}, k, { id: 'k:' + k.id }));
  let tab = 'topic'; try { tab = localStorage.getItem('fz-ntab') || 'topic'; } catch (e) {}
  if (!['topic', 'lab', 'kn'].includes(tab) || (tab === 'kn' && !K.length)) tab = 'topic';
  const T = list('topic').concat(progTopics()), L = list('lab'), rd = a => a.filter(x => R[x.id]).length;
  const tb = (k, t, a) => `<button class="${tab === k ? 'on' : ''}" data-d="ntab" data-v="${k}">${t} <small>${rd(a)}/${a.length}</small></button>`;
  const kcard = x => `<button class="fz-ncard kn" data-d="note" data-v="${esc(x.id)}"><span class="fz-tn">${ic('notebook-pen')}</span>
      <span class="fz-nct"><small>${esc(knPlace(x.place))}</small><b>${esc(x.title || 'Конспект')}</b>
      <span class="fz-ntags">${x.video ? `<i>${ic('video')} Видео</i>` : ''}${x.by ? `<i>${esc(x.by)}</i>` : ''}${R[x.id] ? `<i class="ok">${ic('check')} Прочитано</i>` : ''}</span></span></button>`;
  return pgHead('Конспекты', '', `<div class="fz-pt">${tb('topic', 'Темы курса', T)}${tb('lab', 'Лабораторные работы', L)}${K.length ? tb('kn', 'От преподавателя', K) : ''}</div><button class="btn line kn-load" data-d="knload" title="Открыть файл конспектов от преподавателя">${ic('upload')} Файл конспектов</button>`) +
    `<div class="fz-ngrid fz-ngt" data-ntab="topic"${tab === 'topic' ? '' : ' hidden'}>${T.map(x => x.kind === 'prog' ? pcard(x) : card(x)).join('')}</div>
     <p class="mute small fz-nlit" data-ntab="topic"${tab === 'topic' ? '' : ' hidden'}>${ic('book-open')} Конспекты — краткое изложение тем для подготовки к занятиям и экзаменам. ${noteLit()}</p>
     <div class="fz-ngrid fz-ngl" data-ntab="lab"${tab === 'lab' ? '' : ' hidden'}>${L.map(card).join('')}</div>
     ${K.length ? `<div class="fz-ngrid fz-ngt" data-ntab="kn"${tab === 'kn' ? '' : ' hidden'}>${K.map(kcard).join('')}</div>` : ''}`;
}
/* темы курса без готового конспекта (школа 7–9 классов): карточка «что изучаем» по федеральной рабочей программе */
function progTopics() {
  if (typeof crsTopics !== 'function') return [];
  const has = new Set(NOTES.notes.filter(x => x.kind === 'topic' && noteShown(x)).map(x => x.n)), B = crsBase();
  return crsTopics().filter(n => !has.has(n)).map(n => { const t = (B.topics || []).find(y => y.n === n) || {}; return { id: 'p:' + n, kind: 'prog', n, title: tpTitle(n), prog: t.prog || [], h: t.h, labs: t.labs || [] }; });
}
const pcard = x => `<button class="fz-ncard topic" data-d="note" data-v="${x.id}"><span class="fz-tn">${tpNo(x.n)}</span>
    <span class="fz-nct"><small>Программа темы</small><b>${esc(x.title)}</b><span class="fz-ntags">${x.h ? `<i>${ic('clock')} ${nPl(x.h, 'урок', 'урока', 'уроков')}</i>` : ''}${x.prog.length ? `<i>${ic('list')} ${nPl(x.prog.length, 'пункт', 'пункта', 'пунктов')}</i>` : ''}</span></span></button>`;
function noteLit() {
  const k = orgP().kind, g = typeof profGrade === 'function' && PROFILE ? profGrade(PROFILE) : null;
  if (k === 'school') return `Полный курс — в школьном учебнике физики${g ? ` для ${g} класса` : ''} из федерального перечня учебников.`;
  if (k === 'college') return 'Полный курс — в учебнике физики для профессиональных образовательных организаций из рабочей программы.';
  return 'Полный курс — в учебниках из рабочей программы дисциплины: Т. И. Трофимова, И. В. Савельев, А. А. Детлаф и Б. М. Яворский.';
}
function progView(p) {
  const L = p.labs.filter(n => labNums().includes(n));
  return pgHead(`Тема ${tpNo(p.n)}. ${esc(p.title)}`, 'Что изучаем — по федеральной рабочей программе', `<button class="btn line" data-d="notes">${ic('chevron-left')} Все конспекты</button>`) +
    `<div class="fz-prog"><section class="fz-tile"><ol>${p.prog.map(t => `<li>${esc(t)}</li>`).join('') || '<li>Содержание темы - в учебнике и на уроке.</li>'}</ol>
      <p class="mute small">${ic('notebook-pen')} Готового конспекта этой темы пока нет: его может добавить преподаватель в кабинете («Конспекты»). Объяснение — в учебнике и на уроке.</p></section>
    <aside class="fz-tile"><h2>${ic('graduation-cap')} Проверить себя</h2><div class="fz-progb"><button class="btn line" data-fz="self" data-v="${p.n}">${ic('book-open')} Самопроверка по теме</button><button class="btn line" data-fz="exam" data-v="${p.n}">${ic('timer')} Экзамен по теме</button></div>
      ${L.length ? `<h2 class="mt">${ic('flask-conical')} Лабораторные работы</h2><div class="fz-progb">${L.map(n => `<button class="btn line" data-d="lab" data-v="${n}">ЛР ${labNo(n)}. ${esc(LABS[n].short || labTitle(n))}</button>`).join('')}</div>` : ''}</aside></div>`;
}
function noteView(x0) {
  const all = noteShown(x0) ? noteOrder(NOTES.notes.filter(y => y.kind === 'topic' && noteShown(y))).concat(NOTES.notes.filter(y => y.kind === 'lab' && noteShown(y))) : NOTES.notes, i = all.indexOf(x0), prev = all[i - 1], next = all[i + 1];   // соседние - только из своего курса
  const x = noteEff(x0), ov = x.over;   // конспект, изменённый преподавателем: его текст, картинки и видео
  const vid = !ov || (ov.video && ov.video.k === 'course' && ov.video.id === x.id);
  const acts = x.kind === 'topic' && (noteExtra().includes(x.id) || x.n >= 100) ? ''   // раздел без теста (СТО, астрономия)
    : x.kind === 'topic'
    ? `<button class="btn line" data-fz="self" data-v="${x.n}">${ic('book-open')} Самопроверка по теме</button><button class="btn line" data-fz="exam" data-v="${x.n}">${ic('timer')} Экзамен по теме</button>`
    : `<button class="btn line" data-d="lab" data-v="${x.n}">${ic('flask-conical')} Открыть работу</button>`
  const tp = x.kind === 'topic' ? x.n : x.kind === 'lab' && typeof LAB_TOPIC !== 'undefined' ? LAB_TOPIC[x.n] : 0, hasV = !!(x.video && vid);
  const acts2 = (hasV ? `<button class="btn line" data-d="vshow">${ic('video')} Видеоурок</button>` : '') + (typeof simTryBtns === 'function' && tp ? simTryBtns(tp) : '');
  return `<div class="fz-nview"><div class="fz-nmain">
      <div class="fz-nhead"><span class="fz-n">${nKind(x)}${ov ? ` · ${ic('notebook-pen')} дополнен преподавателем` : ''}</span><h1>${esc(x.title)}</h1><div class="row">${acts}${acts2}<span class="mute small">${ic('clock')} ${nMin(x)} мин чтения${(() => { const L = (x.secs || []).filter(s => s.les), k = L.length; return k && typeof knLesW === 'function' ? ` · ${k} ${knLesW(k, L[0].lw)}` : ''; })()}</span></div></div>
      ${ov && !vid ? knVideoHtml(ov.video) : ''}${x.video && vid ? `<div class="fz-video off" id="fz-video"><div class="fz-board"><video controls preload="metadata" poster="video/${x.id}.jpg" src="${vsrc(x.id)}"></video><img class="fz-bframe" src="img/frame/board.webp" alt=""></div>
        ${(x.chapters || []).length ? `<div class="fz-chap"><b>${ic('video')} Видеоурок: главы</b><div style="grid-template-rows:repeat(${Math.ceil(x.chapters.length / 2)}, auto)">${x.chapters.map(([t, h]) => `<button data-d="vchap" data-v="${t}"><i>${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}</i><span>${esc(h)}</span></button>`).join('')}</div></div>` : ''}</div>` : ''}
      <div class="fz-legend"><span class="tm">термин</span><span class="lw">закон, правило</span><span class="un">единица измерения</span><span class="wv">главная мысль</span><span class="fq">искомая величина</span><span class="fc">постоянная</span></div>
      <article class="fz-note">${x.html}</article>
      ${(() => { const A = typeof knFor === 'function' ? knFor(x.id) : []; return A.length ? `<div class="kn-more"><b>${ic('notebook-pen')} Дополнения преподавателя</b>${A.map(k => `<button class="btn line" data-d="note" data-v="k:${esc(k.id)}">${esc(k.title || 'Конспект')}</button>`).join('')}</div>` : ''; })()}
      <div class="fz-pin">${ic('bookmark')}<div><b>Закрепить прочитанное</b><span>Три быстрых вопроса по ${x.kind === 'topic' ? 'этой теме' : 'этой работе'} — сразу видно, что запомнилось.</span></div><button class="btn" data-fz="pin" data-v="${x.kind === 'topic' ? x.n : 'lab' + x.n}">${ic('play')} Закрепить</button></div>
      <div class="fz-nnav">${prev ? `<button class="fz-nl" data-d="note" data-v="${prev.id}" title="${esc(prev.title)}">${ic('chevron-left')}<span>${nKind(prev)}. ${esc(prev.title)}</span></button>` : '<span></span>'}${next ? `<button class="fz-nl nx" data-d="note" data-v="${next.id}" title="${esc(next.title)}"><span>${nKind(next)}. ${esc(next.title)}</span>${ic('chevron-right')}</button>` : ''}</div>
    </div></div>`;
}
function noteScroll(id) { const el = document.getElementById(id); if (el) el.scrollIntoView({ block: 'start', behavior: 'smooth' }); }
/* после отрисовки раздела: формулы и переход к нужному разделу */
function fzAfter() {
  if (PAGE !== 'notes' || !NOTE) return;
  const root = $('.fz-nview'); texRender(root); if (typeof knVideoFill === 'function') knVideoFill(root); setTimeout(() => { if (typeof noteSpy === 'function') noteSpy(); }, 60);
  if (NOTE_SEC) { const s = NOTE_SEC; NOTE_SEC = ''; setTimeout(() => { const el = document.getElementById(s); if (el) { el.scrollIntoView({ block: 'start' }); el.classList.add('fz-hl'); setTimeout(() => el.classList.remove('fz-hl'), 2200); } }, 30); }
}
/* свой конспект темы по уровню курса: школа - s<n>, техникум (курс spo-*) - p<n>, вуз (курс vuz-*) - u<n>; нет своего - конспект училища t<n>;
   разделы курса без теста - свой конспект (поле note в курсе) */
const noteSchool = () => typeof orgP === 'function' && orgP().kind === 'school';
const NOTE_LVL = { school: 's', spo: 'p', vuz: 'u' };
function notePre() { if (noteSchool()) return 's'; const id = typeof crsBase === 'function' ? String((crsBase() || {}).id || '') : ''; return /^spo-/.test(id) ? 'p' : /^vuz-/.test(id) ? 'u' : ''; }
function noteAlias(id) { const m = /^t(\d+)$/.exec(id || ''), p = m && NOTES ? notePre() : ''; return p && NOTES.byId[p + m[1]] ? p + m[1] : id; }
const noteExtra = () => (typeof crsBase === 'function' ? (crsBase().topics || []).filter(t => (t.test === false || t.n == null) && t.note).map(t => t.note) : []);
function noteShown(x) {
  if (x.kind !== 'topic') return typeof labNums !== 'function' || labNums().includes(x.n);
  if (noteExtra().includes(x.id)) return true;
  if (x.lvl) return notePre() === NOTE_LVL[x.lvl] && (typeof topicOn !== 'function' || topicOn(x.n));
  { const p = notePre(); if (p && NOTES.byId[p + x.n]) return false; }
  return typeof topicOn !== 'function' || topicOn(x.n);
}
/* темы - в порядке курса (10 класс: механика, МКТ, электродинамика), разделы без теста - на своём месте */
function noteOrder(L) {
  const O = typeof crsBase === 'function' ? (crsBase().topics || []).map(t => (t.test === false || t.n == null ? t.note : noteAlias('t' + t.n))) : [];
  const k = x => { const i = O.indexOf(x.id); return i < 0 ? 1000 + x.n : i; };
  return L.slice().sort((a, b) => k(a) - k(b));
}
function openNote(id, sec = '') { id = NOTES ? noteAlias(id) : id; PAGE = 'notes'; NOTE = id; lsSet('fz-last-note', id); NOTE_SEC = sec; SCREEN = 'labs'; nMark(id); notesLoad().then(() => { render(); if (!sec) ui.main.scrollTop = 0; }); }
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-d]'); if (!b || !PROFILE || SCREEN !== 'labs') return; const d = b.dataset;
  switch (d.d) {
    case 'notes': PAGE = 'notes'; NOTE = ''; render(); ui.main.scrollTop = 0; break;
    case 'note': openNote(d.v); break;
    case 'ntoc': noteScroll(d.v); break;
    case 'knload': pickFiles('knotes'); break;
    case 'vshow': { const v = $('#fz-video'); if (v) { const on = v.classList.toggle('off'); b.classList.toggle('on', !on); if (!on) { v.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); const vv = v.querySelector('video'); if (vv) vv.play().catch(() => {}); } else { const vv = v.querySelector('video'); if (vv) vv.pause(); } } break; }
    case 'vchap': { const v = $('.fz-board video'); if (v) { v.currentTime = +d.v; v.play().catch(() => {}); v.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } break; }
  }
});
// конспекты (≈0,8 МБ) нужны поиску и ссылкам «раздел конспекта» - читаем после запуска, когда программа уже на экране
setTimeout(() => { if (!NOTES) (window.requestIdleCallback || (f => f()))(() => notesLoad(), { timeout: 2000 }); }, 600);

/* конспект работы в выдвижной панели справа: читать теорию, не уходя от установки */
function lnoteHide() { const el = $('#fz-drw'); if (!el || el.hidden) return; el.hidden = true; document.body.classList.remove('drw'); window.dispatchEvent(new Event('resize')); }
function lnoteToggle() {
  const cur = $('#fz-drw'); if (cur && !cur.hidden) return lnoteHide();
  notesLoad().then(() => {
    const x0 = NOTES.byId['l' + LAB]; if (!x0) { toast('Конспект этой работы не найден.', 'bad'); return; } const x = noteEff(x0);
    let el = $('#fz-drw'); if (!el) { el = document.createElement('aside'); el.id = 'fz-drw'; document.body.appendChild(el); }
    el.innerHTML = `<div class="fz-drh"><div><small>Конспект · лабораторная работа № ${x.n}</small><b>${esc(x.title)}</b></div><button class="tb-ic" data-d="lnote-x" title="Закрыть (Esc)">${ic('x')}</button></div><article class="fz-note">${x.html}</article>`;
    el.hidden = false; el.scrollTop = 0; document.body.classList.add('drw'); window.dispatchEvent(new Event('resize')); texRender(el);
  });
}
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-d="lnote"],[data-d="lnote-x"]'); if (!b) return;
  e.stopImmediatePropagation(); if (b.dataset.d === 'lnote' && qLocked()) return qLockMsg(); b.dataset.d === 'lnote' ? lnoteToggle() : lnoteHide();
}, true);
document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('#fz-drw') && !$('#fz-drw').hidden && $('#modal').hidden) { e.stopImmediatePropagation(); lnoteHide(); } }, true);

document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-d="ntab"]'); if (!b) return; const k = b.dataset.v;
  try { localStorage.setItem('fz-ntab', k); } catch (er) {}
  b.parentNode.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
  document.querySelectorAll('[data-ntab]').forEach(g => { const on = g.dataset.ntab === k; g.hidden = !on; if (on) { g.classList.remove('fz-swap'); void g.offsetWidth; g.classList.add('fz-swap'); } });
});
/* конспект: в содержании подсвечивается раздел, который сейчас читается; сверху - полоска прочитанного */
let NSPY = 0;
function noteSpy() {
  NSPY = 0; if (PAGE !== 'notes' || !NOTE || SCREEN !== 'labs') return;
  const tl = [...document.querySelectorAll('.rl-pop .fz-tl[data-v]')]; if (!tl.length) return;
  const top = ui.main.getBoundingClientRect().top + 90; let cur = tl[0];
  for (const b of tl) { const h = document.getElementById(b.dataset.v); if (h && h.getBoundingClientRect().top <= top) cur = b; else if (h) break; }
  tl.forEach(b => b.classList.toggle('on', b === cur));
  const m = ui.main, p = m.scrollHeight > m.clientHeight ? m.scrollTop / (m.scrollHeight - m.clientHeight) : 0;
  let bar = document.getElementById('fz-nprog');
  if (!bar) { bar = document.createElement('div'); bar.id = 'fz-nprog'; bar.innerHTML = '<i></i>'; const v = $('.fz-nview'); if (!v) return; v.prepend(bar); }
  bar.firstChild.style.transform = `scaleX(${Math.min(1, Math.max(0, p)).toFixed(3)})`;
  const tc = $('.rl-toc:not([hidden]) .rl-pb'); if (tc && cur) { const r = cur.getBoundingClientRect(), rc = tc.getBoundingClientRect(); if (r.top < rc.top + 30 || r.bottom > rc.bottom - 10) tc.scrollTop += r.top - rc.top - rc.height / 3; }
}
ui.main.addEventListener('scroll', () => { if (!NSPY) NSPY = requestAnimationFrame(noteSpy); }, { passive: true });
