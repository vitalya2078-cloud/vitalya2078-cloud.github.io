/* =====================================================================
   «Физпрактикум» для Windows и Linux — оболочка программы.
   Работы — модули lw3-core.js, labwork*.js, labs-e.js (общие с сайтом и телефоном), тесты и учётные записи —
   app-core.js. Здесь: вход, экраны ЛР 3, горячие клавиши, график давления, звук, файлы результата.
   ===================================================================== */
const IS_TAURI = !!(window.__TAURI__ && window.__TAURI__.core);
const ui = { main: $('#main'), side: $('#side') };
let SCREEN = 'home';            // home | work | lock | teacher
let PROFILE = null;
let TAB = 'theory';
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { if (typeof fzStoreFail === 'function') fzStoreFail(k, e); return false; } },
  del(k) { try { localStorage.removeItem(k); } catch (e) {} }
};

/* ---------- то, чего ядро ждёт от оболочки ---------- */
function toast(html, kind = '') { const box = $('#toasts'); while (box.children.length >= 3) box.firstChild.remove(); const t = document.createElement('div'); t.className = 'toast ' + kind; t.innerHTML = html; $('#toasts').appendChild(t); setTimeout(() => t.classList.add('out'), 3200); setTimeout(() => t.remove(), 3700); }
function addXP() { toast(`${ic('award')} Работа защищена. Сохраните файл результата для преподавателя на шаге «Отчёт».`); }
/* Редко нужные части программы (тренажёр РБМК; практические занятия и кабинет преподавателя) лежат отдельными
   файлами js/*.js и подгружаются при первом входе в раздел: при запуске браузеру меньше разбирать. */
const FZ_LAZY = {}, FZ_LAZY_P = {};
const fzHas = n => !!FZ_LAZY[n];
let TK = '';     // открытая задача практических занятий (id) или '' - список задач (сами задачи - в js/work.js)
let TPDF = '';   // чей отчёт сейчас в области печати (для имени PDF)
function fzChunk(n) {
  if (FZ_LAZY[n]) return Promise.resolve(true);
  return FZ_LAZY_P[n] || (FZ_LAZY_P[n] = new Promise(res => {
    const s = document.createElement('script'); s.src = 'js/' + n + '.js';
    s.onload = () => { FZ_LAZY[n] = true; res(true); };
    s.onerror = () => { delete FZ_LAZY_P[n]; s.remove(); res(false); };
    document.head.appendChild(s);
  }));
}
function fzLoadingHtml(n) { return `<div class="fz-lazy" data-lazy="${n}"><i></i>Загрузка…</div>`; }
// раздел ещё не загружен: показать «Загрузка…», загрузить и перерисовать (если файл не открылся - сказать об этом)
function fzWait(n) {
  if (!document.querySelector(`.fz-lazy[data-lazy="${n}"]`)) ui.main.innerHTML = fzLoadingHtml(n);
  fzChunk(n).then(ok => { if (ok) render(); else toast('Не удалось открыть раздел: файл программы повреждён. Переустановите программу.', 'bad'); });
}
function fzNeed(n, fn) {
  if (FZ_LAZY[n]) return fn();
  fzChunk(n).then(ok => { if (ok) render(); else toast('Не удалось открыть раздел: файл программы повреждён. Переустановите программу.', 'bad'); });
  return fzLoadingHtml(n);
}
function render() {
  document.body.classList.remove('full', 'fzapp', 'rbscr');
  if (SCREEN !== 'work' && typeof lnoteHide === 'function') lnoteHide();
  if (SCREEN === 'lock' || SCREEN === 'teacher') { if (!fzHas('work')) return fzWait('work'); return SCREEN === 'lock' ? vLock() : vTeacher(); }
  if (SCREEN === 'home' || !PROFILE) return vHome();
  if (SCREEN === 'labs') return vApp();
  if (SCREEN === 'test') return vTest();
  if (SCREEN === 'rbmk') return fzHas('rbmk') ? vRbmk() : fzWait('rbmk');
  if (PROFILE) qApply(LAB, curLab().load());
  if (LAB !== 3) return vWorkLab();
  vWork();
}
/* После каждой отрисовки: этапы работы в шапке, которые не помещаются по ширине, показываются цифрами (подпись остаётся у текущего). */
function fzFitSteps() { document.querySelectorAll('.tb-steps').forEach(n => { n.classList.remove('fit'); if (n.scrollWidth > n.clientWidth + 1) n.classList.add('fit'); }); }
/* Плавность: при смене экрана, раздела, конспекта, задачи или этапа работы содержимое мягко проявляется.
   Обычная перерисовка (ввод, проверка) не анимируется - ничего не мигает. Только opacity/transform. */
let FZ_PK = null;
function fzPageKey() {
  let st = ''; try { if (SCREEN === 'work' && typeof curLab === 'function') st = curLab().load().step; } catch (e) { st = ''; }
  return [SCREEN, PAGE, typeof NOTE !== 'undefined' ? NOTE : '', typeof TK !== 'undefined' ? TK : '', LAB, st, document.body.classList.contains('noside')].join('|');
}
function fzPageAnim() {
  const k = fzPageKey(); if (k === FZ_PK) return; const first = FZ_PK === null; FZ_PK = k; if (first) return;
  const el = document.querySelector('.fz-page') || document.querySelector('body.full #main > .pg, body.full #main > .slab, body.full #main > div:not(.rail):not(.tb)') || ui.main.firstElementChild;
  if (!el) return; el.classList.remove('fz-pgin'); void el.offsetWidth; el.classList.add('fz-pgin');
}
/* Отчёт на экране - постранично («Страница 1 из 4»), как бланк; печать и PDF берут все страницы из #printroot */
let REP_PG = { k: '', i: 0 };
function repPager() {
  const paper = document.getElementById('d-paper'); if (!paper) return;
  const pages = [...paper.querySelectorAll('.lwp')]; if (pages.length < 2) return;
  const k = LAB + ':' + pages.length; if (REP_PG.k !== k) REP_PG = { k, i: 0 };
  const i = REP_PG.i = Math.max(0, Math.min(pages.length - 1, REP_PG.i));
  paper.classList.add('paged'); paper.dataset.pg = i;   // страница выбирается через атрибут - переживает обновление шапки отчёта при вводе ФИО
  let bar = paper.querySelector('.rep-pg');
  if (!bar) { bar = document.createElement('div'); bar.className = 'rep-pg'; paper.prepend(bar); }
  bar.innerHTML = `<button class="btn ghost" data-reppg="-1" ${i ? '' : 'disabled'} title="Предыдущая страница (PgUp)">${ic('chevron-left')}</button><span>Страница <b>${i + 1}</b> из ${pages.length}</span>
    <span class="rep-dots">${pages.map((_, j) => `<i class="${j === i ? 'on' : ''}" data-reppgi="${j}"></i>`).join('')}</span><button class="btn ghost" data-reppg="1" ${i < pages.length - 1 ? '' : 'disabled'} title="Следующая страница (PgDn)">${ic('chevron-right')}</button>`;
}
function repGo(i) { REP_PG.i = i; repPager(); const p = document.getElementById('d-paper'); if (p) { p.scrollTop = 0; const on = p.querySelectorAll('.lwp')[REP_PG.i]; if (on) { on.classList.remove('fz-pgin'); void on.offsetWidth; on.classList.add('fz-pgin'); } } }
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-reppg],[data-reppgi]'); if (!b) return; repGo(b.dataset.reppgi != null ? +b.dataset.reppgi : REP_PG.i + +b.dataset.reppg); });
document.addEventListener('keydown', e => { if (!document.getElementById('d-paper') || !/^Page(Up|Down)$/.test(e.key) || e.target.closest('input,textarea')) return; e.preventDefault(); repGo(REP_PG.i + (e.key === 'PageDown' ? 1 : -1)); });
/* ЛР 1 и ЛР 2, «Обработка» (вёрстка общая с сайтом): таблицы по одной, переключатель «Таблица 1 · 2 · 3 · 4» с отметкой готовности */
let PROC_PG = { k: '', i: 0 };
function procSecs() {
  if (SCREEN !== 'work' || (LAB !== 1 && LAB !== 2)) return [];
  return [...document.querySelectorAll('#main section.card')].filter(x => { const h = x.querySelector('b.h'); return h && /^Таблица \d/.test(h.textContent); });
}
function procPager() {
  const secs = procSecs(); if (secs.length < 2) return;
  if (PROC_PG.k !== String(LAB)) PROC_PG = { k: String(LAB), i: 0 };
  const i = PROC_PG.i = Math.max(0, Math.min(secs.length - 1, PROC_PG.i));
  const st = x => { const ins = [...x.querySelectorAll('input.lwi')]; return ins.length && ins.every(e => e.classList.contains('ok')) ? 'ok' : ins.some(e => e.classList.contains('bad')) ? 'bad' : ''; };
  secs.forEach((x, j) => x.classList.toggle('pt-hide', j !== i));
  let bar = document.getElementById('proc-pg');
  if (!bar) { bar = document.createElement('div'); bar.id = 'proc-pg'; bar.className = 'proc-pg'; secs[0].before(bar); }
  bar.innerHTML = secs.map((x, j) => { const t = x.querySelector('b.h').textContent.replace(/^Таблица (\d+)\.?\s*/, ''), s = st(x);
    return `<button class="${j === i ? 'on' : ''} ${s}" data-procpg="${j}" title="${esc(t)}"><span class="pn">${s === 'ok' ? ic('check') : j + 1}</span><span class="pt"><b>Таблица ${j + 1}</b><small>${esc(t.length > 34 ? t.slice(0, 33) + '…' : t)}</small></span></button>`; }).join('');
}
function procGo(i) { PROC_PG.i = i; procPager(); const s = procSecs()[PROC_PG.i]; if (s) { s.classList.remove('fz-pgin'); void s.offsetWidth; s.classList.add('fz-pgin'); } }
// таблица, где лежит поле: для перехода по Tab и для тестов
function procTabFor(el) { const secs = procSecs(), j = secs.findIndex(x => x.contains(el)); if (j >= 0 && j !== PROC_PG.i) procGo(j); }
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-procpg]'); if (b) procGo(+b.dataset.procpg); });
// таблица проверена и верна - сразу к следующей незаполненной
document.addEventListener('click', e => { if (!(e.target.closest && e.target.closest('[data-lw="pcheck"],[data-l2="pcheck"]'))) return;
  setTimeout(() => { const secs = procSecs(), ok = x => { const ins = [...x.querySelectorAll('input.lwi')]; return ins.length && ins.every(t => t.classList.contains('ok')); };
    if (!secs[PROC_PG.i] || !ok(secs[PROC_PG.i])) return; const nx = secs.findIndex((x, j) => j > PROC_PG.i && !ok(x)); if (nx > 0) procGo(nx); }, 60); });
/* ЛР 1 и ЛР 2, живые шаги: карточки справа от установки - в одну колонку со своей прокруткой (как в остальных работах), страница не едет */
function lwSideWrap() {
  if (SCREEN !== 'work' || (LAB !== 1 && LAB !== 2)) return;
  const sl = document.querySelector('#main .slab.live'); if (!sl || sl.querySelector(':scope > .lw-side')) return;
  const rest = [...sl.children].filter(x => !x.classList.contains('lw-stage')); if (rest.length < 2) return;
  const side = document.createElement('div'); side.className = 'lw-side lw-sidex'; rest[0].before(side); rest.forEach(x => side.appendChild(x));
}
/* «лёгкий режим» без анимаций: включается сам на слабом компьютере (те же признаки, что у 3D в РБМК), можно включить или выключить в профиле */
let FZWEAK = null;
function fzWeak() {
  if (FZWEAK != null) return FZWEAK; FZWEAK = false;
  try { const cores = navigator.hardwareConcurrency || 4, mem = navigator.deviceMemory || 4; let n = '';
    const c = document.createElement('canvas'), gl = c.getContext('webgl') || c.getContext('experimental-webgl');
    if (gl) { const di = gl.getExtension('WEBGL_debug_renderer_info'); n = String((di ? gl.getParameter(di.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)) || ''); const lose = gl.getExtension('WEBGL_lose_context'); if (lose) lose.loseContext(); }
    FZWEAK = !gl || cores <= 2 || mem <= 2 || /swiftshader|llvmpipe|softpipe|basic render|gdi generic/i.test(n) || (/intel/i.test(n) && /gma|hd graphics( [234]000)?(?![\d ]*\d)/i.test(n));
  } catch (e) {}
  return FZWEAK;
}
function fzLite() { const v = typeof lsGet === 'function' ? lsGet('fz-lite', '') : ''; return v === '1' || (v !== '0' && fzWeak()); }
function fzLiteApply() { const B = document.body.classList, g = k => typeof lsGet === 'function' && lsGet(k, '') === '1'; B.toggle('fz-lite', fzLite()); const bg = typeof lsGet === 'function' ? lsGet('fz-big', '') : ''; B.toggle('fz-lg', bg === '1' || bg === '2'); B.toggle('fz-xl', bg === '2'); B.toggle('fz-hc', g('fz-hc')); }   // п. 98: крупный текст, контраст для проектора
function fzAfterRender() { if (FZWEAK == null) fzLiteApply(); document.body.classList.toggle('fz-art', SCREEN === 'home' || (SCREEN === 'labs' && PAGE === 'main')); fzPageAnim(); lwSideWrap(); repPager(); procPager(); fzFitSteps(); fzSelects(); if (typeof tkMfUp === "function") tkMfUp(); fzPatchBoot(); if (typeof hpFab === "function") hpFab(); if (typeof opMount === "function") opMount(); if (typeof shMount === "function") shMount(); if (typeof simMountAll === "function") simMountAll(); if (window.hpWhere && document.body.classList.contains("hp-open")) hpWhere(); }
/* Свои выпадающие списки в стиле программы. Системный <select> остаётся источником значения (скрыт):
   выбор пункта ставит его value и посылает input/change - прежние обработчики работают без изменений. */
let FZS = null;   // открытый список: { sel, btn, i }
function fzSelects(root = document) {
  root.querySelectorAll('select:not([data-fzs])').forEach(s => {
    s.dataset.fzs = '1'; s.classList.add('fzs-native'); s.tabIndex = -1;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'fzs'; b.setAttribute('aria-haspopup', 'listbox');
    if (s.getAttribute('aria-label')) b.setAttribute('aria-label', s.getAttribute('aria-label'));
    s.after(b); fzsLabel(s, b);
  });
}
function fzsLabel(s, b) { const o = s.options[s.selectedIndex]; b.innerHTML = `<span>${esc(o ? o.textContent : '')}</span>${ic('chevron-down')}`; }
function fzsOpen(b) {
  const s = b.previousElementSibling; if (!s || s.tagName !== 'SELECT') return; fzsClose();
  const r = b.getBoundingClientRect(), pop = document.createElement('div'); pop.id = 'fzs-pop'; pop.setAttribute('role', 'listbox');
  pop.innerHTML = [...s.options].map((o, i) => `<button type="button" role="option" data-fzsi="${i}" class="${i === s.selectedIndex ? 'on' : ''}"${o.disabled ? ' disabled' : ''}><span>${esc(o.textContent)}</span>${i === s.selectedIndex ? ic('check') : ''}</button>`).join('');
  document.body.appendChild(pop);
  const h = Math.min(pop.scrollHeight, 340), below = innerHeight - r.bottom - 12, up = below < Math.min(h, 220) && r.top > below;
  pop.style.minWidth = r.width + 'px'; pop.style.left = Math.max(8, Math.min(r.left, innerWidth - pop.offsetWidth - 8)) + 'px';
  pop.style.maxHeight = Math.max(160, Math.min(340, up ? r.top - 12 : below)) + 'px';
  pop.style.top = (up ? Math.max(8, r.top - 6 - Math.min(pop.offsetHeight, parseFloat(pop.style.maxHeight))) : r.bottom + 6) + 'px';
  b.classList.add('open'); FZS = { sel: s, btn: b, i: s.selectedIndex }; fzsHi(s.selectedIndex);
}
function fzsHi(i) { const pop = $('#fzs-pop'); if (!pop || !FZS) return; const n = FZS.sel.options.length; i = (i + n) % n; FZS.i = i; pop.querySelectorAll('[data-fzsi]').forEach(x => x.classList.toggle('hi', +x.dataset.fzsi === i)); const c = pop.querySelector(`[data-fzsi="${i}"]`); if (c) c.scrollIntoView({ block: 'nearest' }); }
function fzsPick(i) { if (!FZS) return; const { sel, btn } = FZS; fzsClose(); btn.focus(); if (sel.selectedIndex === i) return; sel.selectedIndex = i; fzsLabel(sel, btn); sel.dispatchEvent(new Event('input', { bubbles: true })); sel.dispatchEvent(new Event('change', { bubbles: true })); }
function fzsClose() { const p = $('#fzs-pop'); if (p) p.remove(); if (FZS) FZS.btn.classList.remove('open'); FZS = null; }
document.addEventListener('click', e => {
  const o = e.target.closest && e.target.closest('[data-fzsi]'); if (o) { e.stopPropagation(); fzsPick(+o.dataset.fzsi); return; }
  const b = e.target.closest && e.target.closest('button.fzs'); if (b) { e.preventDefault(); e.stopPropagation(); if (FZS && FZS.btn === b) fzsClose(); else fzsOpen(b); return; }
  if (FZS && !(e.target.closest && e.target.closest('#fzs-pop'))) fzsClose();
}, true);
document.addEventListener('keydown', e => {
  if (FZS) { const k = e.key;
    if (k === 'ArrowDown' || k === 'ArrowUp') { e.preventDefault(); e.stopImmediatePropagation(); fzsHi(FZS.i + (k === 'ArrowDown' ? 1 : -1)); }
    else if (k === 'Enter' || k === ' ') { e.preventDefault(); e.stopImmediatePropagation(); fzsPick(FZS.i); }
    else if (k === 'Escape' || k === 'Tab') { if (k === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); } const b = FZS.btn; fzsClose(); if (k === 'Escape') b.focus(); }
    return; }
  const b = document.activeElement; if (b && b.classList && b.classList.contains('fzs') && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) { e.preventDefault(); fzsOpen(b); }
}, true);
window.addEventListener('resize', fzsClose); document.addEventListener('scroll', e => { if (FZS && !(e.target.closest && e.target.closest('#fzs-pop'))) fzsClose(); }, true);
window.addEventListener('resize', fzFitSteps);
const LOGO = '<img class="logo img" src="img/brand/icon-128.png" alt="">';
const isLight = () => document.documentElement.dataset.theme === 'light';
function setTheme(t) { document.documentElement.dataset.theme = t; try { localStorage.setItem('lw3d-theme', t); } catch (e) {} render(); }
const themeBtn = () => `<button class="btn ghost" data-d="theme">${ic(isLight() ? 'moon' : 'sun')} ${isLight() ? 'Тёмная тема' : 'Светлая тема'}</button>`;

/* ---------- профили курсантов ---------- */
const PKEY = 'lw3d-profiles';
const profiles = () => store.get(PKEY, []);
const workKey = id => 'lw3d-w-' + id;
const initials = fio => String(fio || '?').trim().split(/\s+/).slice(0, 2).map(w => w[0] || '').join('').toUpperCase() || '?';
const hue = s => { let h = 0; for (const ch of String(s)) h = (h * 31 + ch.charCodeAt(0)) % 360; return h; };
const ava = (fio, size = '') => `<span class="ava ${size}" style="background:hsl(${hue(fio)} 70% 68%)">${esc(initials(fio))}</span>`;
/* отметка о принятии лицензионного соглашения (редакция и дата) */
function acctEula(id) { const list = profiles(), p = list.find(x => x.id === id); if (!p) return; p.eula = { v: '1.2', at: new Date().toISOString() }; store.set(PKEY, list); }
function addProfile(fio, group, grade) {
  const p = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), fio: fio.trim(), group: group.trim(), created: new Date().toISOString() };
  if (grade) p.grade = +grade;
  store.set(PKEY, [p, ...profiles()]); return p;
}
function ensureMeta(S) {
  if (!S.fio && PROFILE) S.fio = PROFILE.fio;
  if (!S.group && PROFILE) S.group = PROFILE.group;
  if (!S.dx) S.dx = { started: new Date().toISOString(), admitTries: 0, procTries: 0, cqTries: 0 };
}
function openProfile(p, intro = false, lab = 0) {   // курсант → экран выбора работы (или сразу работа lab)
  PROFILE = p; L3S = null; LWS = null; L2S = null; CH.pts = []; CH.marks = []; tRecover();
  if (lab) openLab(lab); else { SCREEN = 'labs'; PAGE = 'main'; render(); ui.main.scrollTop = 0; }
  if (intro) showIntro(0);
}
function profileState(p) { return store.get(workKey(p.id), null); }
function profileStatus(p) {   // кратко по всем работам курсанта
  const st = labNums().map(n => [n, labState(n, p.id)]).filter(([, S]) => S && (S.max || S.done));
  if (!st.length) return 'работы не начаты';
  return st.map(([n, S]) => `ЛР ${labNo(n)}: ${S.done ? 'защищена' : 'шаг ' + ((S.max || 0) + 1)}`).join(' · ');
}

/* ---------- вход и регистрация (пароль хранится только как хеш — app-core.js) ---------- */
let AUTH = 'in', ASEL = '';
function vHome() {
  document.body.classList.add('noside'); ui.side.innerHTML = '';
  const ps = profiles(); if (!ps.length) AUTH = 'up';
  const sel = ps.find(p => p.id === ASEL) || null;
  const pwField = (id, lab, ac = 'current-password') => `<label class="field">${lab}<input type="password" id="${id}" autocomplete="${ac}"></label>`;
  const login = !ps.length ? `<p class="mute">На этом компьютере ещё нет учётных записей. Зарегистрируйтесь, это займёт минуту.</p>`
    : `<p class="mute small">Выберите свою учётную запись:</p><div class="fz-acc">${ps.map(p => `<button data-d="acc" data-v="${p.id}" class="${p.id === ASEL ? 'on' : ''}">${ava(p.fio)}<span><b>${esc(p.fio)}</b><small>${esc(p.group || grpW('n') + grpG(' не указан', ' не указана'))}</small></span></button>`).join('')}</div>
      ${sel ? (acctHasPw(sel) ? `${pwField('au-pw', 'Пароль')}<button class="btn cta wide big mt" data-d="login" data-primary>Войти ${kbd('Enter')}</button><p class="mute small" style="margin-top:10px">Забыли пароль? Его сбросит преподаватель в режиме преподавателя.</p>`
        : `<p class="mute small">${sel.pwReset ? 'Пароль сброшен преподавателем.' : 'У этой учётной записи ещё нет пароля.'} Придумайте новый:</p>${pwField('au-n1', 'Новый пароль', 'new-password')}${pwField('au-n2', 'Ещё раз', 'new-password')}<button class="btn wide big mt" data-d="setpw" data-primary>Сохранить и войти ${kbd('Enter')}</button>`) : ''}
      ${sel ? `<button type="button" class="fz-lnk fz-dell" data-d="acc-del" data-v="${sel.id}">${ic('trash-2')} Удалить эту учётную запись</button>` : ''}`;
  const reg = `<div style="display:grid; gap:12px"><label class="field">ФИО<input id="np-fio" placeholder="Иванов Иван Иванович" autocomplete="off"></label>
      ${(g => g ? `<div class="fz-pw2">` : '')(crsGradeSel('np-grade'))}<label class="field">${grpW('n', 1)}<input id="np-group" placeholder="${{ school: '8Б', college: '1-ТМ' }[orgP().kind] || '103'}" autocomplete="off"></label>${(g => g ? g + '</div>' : '')(crsGradeSel('np-grade'))}<div class="fz-pw2">${pwField('np-pw', 'Пароль', 'new-password')}${pwField('np-pw2', 'Пароль ещё раз', 'new-password')}</div>
      <label class="fz-eula-ok"><input type="checkbox" id="np-eula"><span>Я принимаю условия <button type="button" class="fz-lnk" data-fz="eula">лицензионного соглашения</button></span></label>
      <button class="btn cta wide big mt" data-d="register" data-primary>Зарегистрироваться ${kbd('Enter')}</button>
      <p class="mute small">Учётная запись и результаты хранятся только на этом компьютере.</p></div>`;
  const KC = crsList().filter(x => (x.kinds || []).includes(orgP().kind)), kTop = new Set(KC.flatMap(x => (x.topics || []).filter(t => t.test !== false && t.n != null).map(t => t.n))), kLab = new Set(KC.flatMap(x => x.labs || [])), many = KC.length > 1;
  const nQ = BANK ? BANK.q.filter(q => kTop.has(+String(q.id).split('.')[0])).length : BANK_N;   // вопросы тем этого заведения (школа: и темы 7–9 классов)
  const feat = [['flask-conical', many ? nPl(kLab.size, 'лабораторная работа', 'лабораторные работы', 'лабораторных работ') : '14 лабораторных работ', orgP().kind === 'vvmu' ? 'По методическим указаниям ' + depW('g') + ': допуск, опыты, обработка результатов, отчёт и защита.' : `По программе ${CRS_GR[orgP().kind] && CRS_GR[orgP().kind].w === 'Класс' ? 'каждого класса' : 'каждого курса'}: допуск, опыты, обработка результатов, отчёт и защита.`],
    ['graduation-cap', `${nPl(nQ, 'вопрос', 'вопроса', 'вопросов')} по ${nPl(kTop.size, 'теме', 'темам', 'темам')}`, 'Самопроверка с разбором, экзамены по темам и итоговый экзамен по 100-балльной шкале.'],
    ['notebook-pen', 'Конспекты и видеоуроки', 'Определения, законы и формулы по каждой теме курса физики.'],
    ['shield-check', 'Результаты для преподавателя', 'Отчёты и результаты экзаменов сохраняются в файлы, защищённые от изменения.']];
  ui.main.innerHTML = `<div class="login fz-login">
    <div class="fz-lgrid">
      <section class="fz-lhero">
        <div class="fz-lbrand">${LOGO}<div><h1>Физпрактикум</h1><p>Виртуальный лабораторный практикум по физике</p></div></div>
        <div class="fz-lfeat">${feat.map(([i, t, d]) => `<div>${ic(i)}<div><b>${t}</b><span>${d}</span></div></div>`).join('')}</div>
        <p class="fz-org">${esc(ORG.school)}<br>${esc(ORG.dept)}</p>
      </section>
      <div class="login-box fz-auth">
        <div class="fz-lbar">${themeBtn()}</div>
        <div class="card"><h2 class="fz-ah">${AUTH === 'in' ? 'Вход в программу' : 'Новая учётная запись'}</h2><div class="fz-seg"><button data-d="atab" data-v="in" class="${AUTH === 'in' ? 'on' : ''}">Вход</button><button data-d="atab" data-v="up" class="${AUTH === 'up' ? 'on' : ''}">Регистрация</button></div>
          ${AUTH === 'in' ? login : reg}<p class="fz-msg" id="au-msg"></p></div>
      </div>
    </div>
    <div class="corner bl">Версия ${esc(APP_VER)}${UPD ? ` · <button class="btn ghost" data-d="upd" style="color:var(--acc)">${ic('sparkles')} Вышла версия ${esc(UPD.v)} — скачать</button>` : ''}</div>
    <div class="corner br"><button class="btn ghost" data-d="import">${ic('file-text')} Открыть файл работы</button><button class="btn ghost" data-d="teacher">${ic('lock')} Преподаватель</button></div>
  </div>`;
  setTimeout(() => { const f = $('#au-pw') || $('#au-n1') || $('#np-fio'); if (f && SCREEN === 'home' && $('#modal').hidden) f.focus(); }, 0);
}
const auMsg = t => { const m = $('#au-msg'); if (m) m.textContent = t; };
function vTest() {
  document.body.classList.add('noside', 'full'); ui.side.innerHTML = '';
  const st = !TQ ? '' : TQ.done ? (TQ.result && TQ.result.kind === 'exam' ? ' rs rx' : ' rs') : TQ.kind === 'exam' ? ' ex' : ' sf';
  ui.main.innerHTML = `<div class="fz-test${st}">${testScreen()}</div>`; ui.main.scrollTop = 0;
}
const fzModal = (t, html) => modal(t, html);
const fzSaveExam = a => saveFile(examFileName(a), packExam(a), 'lw3', 'Файл результата');
async function fzExamAuto(a) {
  if (!IS_TAURI || typeof FOLDER === 'undefined' || !FOLDER) return;
  try { const p = await tauri('write_lw3', { dir: FOLDER, name: examFileName(a), contents: packExam(a) }); toast(`${ic('circle-check')} Результат экзамена сдан в папку класса: ${esc(p)}`); }
  catch (e) { toast(`Не удалось сдать результат в папку класса (${esc(String(e))}). Сохраните файл вручную.`, 'bad'); }
}

/* ---------- работа: боковая панель ---------- */

/* ---------- работа: экраны шагов ---------- */
const kbd = k => `<kbd>${k}</kbd>`;
const lt = 'АБВГДЕ';
const inp = (k, val, cls = '', ph = '') => `<input class="inp l3i ${cls}" data-k3="${k}" inputmode="decimal" autocomplete="off" value="${esc(val ?? '')}" placeholder="${ph}">`;
const nextBtn = label => `<button class="btn wide big next" data-l3="next" data-primary>${label} ${ic('chevron-right')} ${kbd('Enter')}</button>`;
function head(S, extra = '') {   // шаг виден в верхней полосе; здесь — только отметки (всё верно, ошибки…)
  return extra ? `<div class="head"><div class="sp"></div>${extra}</div>` : '';
}
function vWork() {
  document.body.classList.add('noside', 'full'); ui.side.innerHTML = '';   // верхняя полоса шагов вместо боковой панели
  const S = l3Load(); ensureMeta(S);
  const st = L3.steps[S.step][0];
  S.dx.t = S.dx.t || {}; if (!S.dx.t[st]) { S.dx.t[st] = new Date().toISOString(); l3Save(); }   // когда курсант впервые дошёл до шага
  ui.main.innerHTML = st === 'admit' ? vAdmitStep(S) : st === 'prep' || st === 'exp' ? vTrainer(S, st)
    : topbar(S) + `<div class="pg">${({ proc: wProc, concl: wConcl, report: wReport })[st](S)}</div>`;
  $('#printroot').innerHTML = st === 'report' ? l3ReportHtml() : '';
  if (st === 'prep' || st === 'exp') { l3Draw(); l3Run(); liveTick(true); }
}
function quiz(list, S, act, seed, key) {
  const chosen = S[key], checked = S[key === 'admit' ? 'admitChecked' : 'cqChecked'];
  return list.map(([q, a, x], i) => { const opts = lwShuf(i + seed, [a, ...x]), ch = chosen[i];
    return `<div class="q"><b>${i + 1}. ${esc(q)}</b><div class="opts">${opts.map((o, j) => `<button data-l3="${act}" data-q="${i}" data-v="${esc(o)}" class="${ch === o ? (checked ? (o === a ? 'ok' : 'bad') : 'pick') : ''}"><span class="lt">${lt[j]}</span><span>${esc(o)}</span></button>`).join('')}</div></div>`; }).join('');
}
const PLAN = ['Открыть K, закрыть K₀', 'Накачать 210…220 мм, закрыть K', 'Выждать 1 минуту', 'Записать h₁', 'Выпустить воздух через K₀', 'Закрыть K₀, выждать 1 минуту', 'Записать h₂'];
const PLAN_AT = { ready: 0, pump: 1, wait1: 2, read1: 3, vent: 4, vented: 5, wait2: 5, read2: 6 };
function expControls(S) {
  const V = L3V, n = S.runs.length + 1;
  if (V.phase === 'ready' && S.kOpen && !S.k0Open) V.phase = 'pump';     // как на сайте: краны уже готовы — сразу накачка
  const ph = V.phase;
  if (ph === 'ready') return `<p class="say">Опыт ${n}. Откройте кран <b>K</b> и закройте кран <b>K₀</b>.</p><div class="ctl">
      <button class="btn ${S.kOpen ? 'on' : 'off'}" data-l3="kv" data-key="K">Кран K: ${S.kOpen ? 'открыт' : 'закрыт'} ${kbd('K')}</button>
      <button class="btn ${!S.k0Open ? 'on' : 'off'}" data-l3="k0" data-key="O">Кран K₀: ${S.k0Open ? 'открыт' : 'закрыт'} ${kbd('O')}</button></div>`;
  if (ph === 'pump') return `<p class="say">Держите компрессор, пока разность уровней не станет <b>210…220 мм</b>. Сейчас: <b id="l3-h">${Math.round(V.p)}</b> мм</p>
      <div class="bar zone"><div id="d-pbar" style="width:0%"></div></div><div class="ctl">
      <button class="btn big hold" id="l3-pump" data-l3="nop">${ic('zap')} Компрессор — держите ${kbd('Пробел')}</button>
      <button class="btn line" data-l3="closeK" data-primary>${ic('timer')} Закрыть K и пустить секундомер ${kbd('Enter')}</button></div>`;
  if (ph === 'wait1' || ph === 'wait2') return `<p class="say">Секундомер идёт. Выждите <b>1 минуту</b>: температура газа сравняется с комнатной, и давление установится.</p>
      <div class="bar"><div id="d-wbar" style="width:0%"></div></div>
      <div class="ctl"><button class="btn big" data-l3="waitMin" data-primary ${V.speed > 1 ? 'disabled' : ''}>${ic('timer')} Ждать 1 минуту (ускоренно) ${kbd('Enter')}</button></div>`;
  if (ph === 'read1' || ph === 'read2') { const j = ph === 'read1' ? '₁' : '₂';
    return `<p class="say">Секундомер остановлен. По лупам на схеме прочитайте уровни в <b>обоих коленах</b> и запишите <b>h${j}</b> — разность уровней (правое минус левое), мм.</p>
      <div class="read-in"><input class="inp l3i" data-k3="ch" inputmode="decimal" autocomplete="off" value="${esc(V.cur[ph === 'read1' ? 'r1' : 'r2'] || '')}" placeholder="h${j}, мм" id="d-read"><button class="btn" data-l3="rec${ph === 'read1' ? 1 : 2}" data-primary>${ic('pencil')} Записать ${kbd('Enter')}</button></div>`; }
  if (ph === 'vent') return `<p class="say">h₁ = <b>${l3Fix(V.cur.h1, 0)} мм</b> записано. Откройте кран <b>K₀</b> и закройте его, как только давление сравняется с атмосферным: уровни выровняются, шипение прекратится.</p>
      <div class="ctl"><button class="btn" data-l3="k0open" data-key="O" ${S.k0Open ? 'disabled' : ''}>Открыть K₀ ${kbd('O')}</button><button class="btn line" data-l3="k0close" data-key="O" ${S.k0Open ? '' : 'disabled'}>Закрыть K₀ ${kbd('O')}</button></div>`;
  if (ph === 'vented') return `<p class="say">Кран K₀ закрыт. Запустите секундомер и выждите <b>1 минуту</b>, пока газ нагреется до комнатной температуры.</p>
      <div class="ctl"><button class="btn big" data-l3="startSw" data-primary>${ic('timer')} Пуск секундомера ${kbd('Enter')}</button></div>`;
  return '';
}
function wProc(S) {
  const o = l3Calc(), P = S.proc, cls = k => S.procOk[k] === true ? 'ok' : S.procOk[k] === false ? 'bad' : '', I = k => inp('p_' + k, P[k], cls(k));
  const all = L3_KEYS.every(k => S.procOk[k] === true), bad = L3_KEYS.filter(k => S.procOk[k] === false).length;
  const fl = (lab, k) => `<div class="flab"><span>${lab}</span>${I(k)}</div>`;
  return head(S, all ? `<span class="pill ok">${ic('circle-check')} всё верно</span>` : bad ? `<span class="pill bad">ошибок: ${bad}</span>` : '') + `<div class="grid2">
    <div><section class="card"><h2>${ic('grid-3x3')} Таблица 1 · показатель адиабаты</h2><p class="mute small">γᵢ = h₁/(h₁ − h₂) — с точностью до 0,001. Дробную часть можно писать через запятую.</p>
      <table class="t"><tr><th>№</th><th>h₁, мм</th><th>h₂, мм</th><th>γᵢ</th></tr>${o.a.map((x, i) => `<tr><td>${i + 1}</td><td>${x.h1}</td><td>${x.h2}</td><td>${I('g' + (i + 1))}</td></tr>`).join('')}
      <tr class="sum"><td colspan="3">Среднее ⟨γ⟩ = Σγᵢ / N</td><td>${I('gm')}</td></tr></table></section>
    <section class="card"><h2>${ic('target')} Погрешности и теория</h2>
      ${fl('<span class="m">⟨Δγ⟩</span> — средняя абсолютная погрешность', 'dg')}${fl('<span class="m">ε<sub>γ</sub></span> — относительная погрешность, %', 'eg')}
      ${fl('<span class="m">γ<sub>T</sub></span> — теоретическое значение для воздуха', 'gT')}${fl('<span class="m">ε</span> — расхождение с теорией, %', 'e')}
      <button class="btn wide big mt ${all ? 'line' : ''}" data-l3="pcheck" ${all ? '' : 'data-primary'}>${ic('circle-check')} Проверить ${all ? '' : kbd('Enter')}</button>
      ${['gm', 'dg'].every(k => S.procOk[k]) ? `<div class="res">γ = ${l3Res(o)}</div>` : ''}
      <p class="lw-msg" id="lw-msg"></p>${all ? nextBtn('К выводам') : '<p class="mute small center">Когда все значения будут верны, откроются выводы.</p>'}</section></div>
    <section class="card sticky"><h2>${ic('book-open')} Расчётные формулы</h2>
      <div class="fcard"><small>Показатель адиабаты в опыте</small><span class="m">γ = h₁ / (h₁ − h₂)</span></div>
      <div class="fcard"><small>Среднее значение</small><span class="m">⟨γ⟩ = Σγᵢ / N</span></div>
      <div class="fcard"><small>Средняя абсолютная погрешность</small><span class="m">⟨Δγ⟩ = Σ|⟨γ⟩ − γᵢ| / √(N(N − 1))</span></div>
      <div class="fcard"><small>Относительная погрешность</small><span class="m">ε<sub>γ</sub> = ⟨Δγ⟩ / ⟨γ⟩ · 100</span></div>
      <div class="fcard"><small>Теория: двухатомный газ, i = 5</small><span class="m">γ<sub>T</sub> = (i + 2) / i</span></div>
      <div class="fcard"><small>Расхождение с теорией</small><span class="m">ε = |γ<sub>T</sub> − ⟨γ⟩| / γ<sub>T</sub> · 100</span></div>
      <p class="mute small">N = 3 — число опытов. Проценты — с точностью до 0,1.</p></section></div>`;
}
function wConcl(S) {
  if (!S.concl) { S.concl = l3AutoConcl(l3Calc()); l3Save(); }
  const n = Object.keys(S.cq).length;
  return head(S, S.cqOk ? `<span class="pill ok">${ic('circle-check')} защита принята</span>` : '') + `<div class="grid2 even">
    <section class="card sticky"><h2>${ic('pencil')} Выводы</h2><p class="mute small">Черновик собран по вашим результатам. Проверьте и допишите своими словами — он попадёт в отчёт.</p>
      <textarea class="inp l3i" data-k3="concl" rows="12">${esc(S.concl)}</textarea>
      <button class="btn line wide mt" data-l3="reconcl">${ic('rotate-ccw')} Собрать черновик заново</button></section>
    <section class="card"><h2>${ic('graduation-cap')} Контрольные вопросы <span class="pill ${n === L3_CQ.length ? 'ok' : ''}">${n} из ${L3_CQ.length}</span></h2><p class="mute small">Защита работы: нужно не меньше 6 верных ответов.</p>
      ${quiz(L3_CQ, S, 'cq', 90, 'cq')}
      <button class="btn wide big ${S.cqOk ? 'line' : ''}" data-l3="cqCheck" ${S.cqOk ? '' : 'data-primary'}>${ic('circle-check')} Проверить ответы ${S.cqOk ? '' : kbd('Enter')}</button>${S.cqOk ? nextBtn('К отчёту') : ''}</section></div>`;
}
function wReport(S) {
  const o = l3Calc();
  const f = (k, lab, ph) => `<label class="field">${lab}<input class="l3i" data-k3="${k}" value="${esc(S[k] || '')}" placeholder="${ph}" autocomplete="off"></label>`;
  return head(S) + `<div class="rep"><div class="sticky">
    <section class="card"><div class="done-badge">${ic('trophy')}<div><b>Работа выполнена</b><span class="mute small">γ = ${l3Res(o)} · ε = ${f1(o.e, 1)} %</span></div></div>
      <div style="display:grid; gap:10px">${f('fio', 'ФИО', 'Иванов И. И.')}${f('group', 'Класс / группа', '')}${f('date', 'Дата', 'дд.мм.гггг')}</div>
      ${S.dx && S.dx.submitted ? `<p class="pill ok mt">${ic('circle-check')} Работа сдана ${new Date(S.dx.submitted).toLocaleString('ru-RU', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}</p>` : ''}
      <button class="btn wide big mt" data-d="submit" ${S.dx && S.dx.submitted ? '' : 'data-primary'}>${ic('graduation-cap')} ${IS_TAURI && FOLDER ? 'Сдать работу в папку класса' : 'Сохранить файл для преподавателя'} ${S.dx && S.dx.submitted ? '' : kbd('Enter')}</button>
      ${IS_TAURI && FOLDER ? `<p class="mute small">Папка: ${esc(FOLDER)}</p><button class="btn ghost wide" data-d="save">${ic('file-text')} Сохранить копию файла ${kbd('Ctrl+S')}</button>` : ''}
      <div class="rep-ib mt"><button class="btn line" data-d="pdf" title="Сохранить PDF">${ic('file-text')}</button><button class="btn line" data-l3="print" title="Печать (Ctrl+P)">${ic('printer')}</button><button class="btn line" data-d="summary" title="Что рассказать на защите">${ic('graduation-cap')}</button><button class="btn line" data-l3="restart" title="Выполнить работу заново">${ic('rotate-ccw')}</button></div></section></div>
    <div class="paper" id="d-paper">${l3ReportHtml()}</div></div>`;
}

/* ---------- живые показания, график давления, звук ---------- */
const CH = { t: 0, acc: 0, pts: [], marks: [], prev: '' };
const _l3Step = l3Step;
l3Step = function (dt) {               // тот же шаг модели + запись истории для графика
  _l3Step(dt); CH.t += dt; CH.acc += dt;
  if (CH.acc >= .1) { CH.acc = 0; CH.pts.push([CH.t, L3V.p, L3V.th]); if (CH.pts.length > 6000) CH.pts.splice(0, 2000); }
};
function procName() {
  const S = L3S, V = L3V; if (!S) return '—';
  if (V.pump && S.kOpen && !S.k0Open) return 'сжатие (накачка)';
  if (S.k0Open) return V.hiss > .05 ? 'адиабатное расширение' : 'сообщается с атмосферой';
  if (S.kOpen) return V.th > .0003 ? 'изохорное охлаждение' : 'равновесие';
  return V.th > .0003 ? 'изохорное охлаждение' : V.th < -.0003 ? 'изохорное нагревание' : 'равновесие';
}
let liveRaf = 0;
function liveTick(start) {
  if (start) { if (liveRaf) return; }
  const cv = $('#l3-cv'); if (!cv) { liveRaf = 0; sndTick(false); return; }
  const V = L3V, S = L3S;
  if (CH.prev === 'read1' && V.phase === 'vent' && V.cur.h1 != null) CH.marks.push([CH.t, V.cur.h1, 'h₁']);
  if (CH.prev === 'read2' && V.phase !== 'read2' && S.runs.length) CH.marks.push([CH.t, S.runs[S.runs.length - 1].h2, 'h₂']);
  CH.prev = V.phase;
  const set = (id, v) => { const e = document.getElementById(id); if (e && e.textContent !== v) e.textContent = v; };
  set('d-h', String(Math.round(V.p))); set('d-sw', S && S.power ? l3Fix(V.sw, 1) + ' с' : 'выкл'); set('d-proc', procName());
  const pb = $('#d-pbar'); if (pb) pb.style.width = Math.min(100, V.p / 240 * 100) + '%';
  const wb = $('#d-wbar'); if (wb) wb.style.width = Math.min(100, V.sw / L3.wait * 100) + '%';
  const hb = $('#l3-pump'); if (hb) hb.classList.toggle('pressed', !!V.pump);
  drawChart(); sndTick(true);
  liveRaf = requestAnimationFrame(() => liveTick(false));
}
let CHC = null;   // цвета графика из темы (обновляются при смене темы)
const chartColors = () => { const th = document.documentElement.dataset.theme; if (!CHC || CHC.th !== th) { const v = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim(); CHC = { th, grid: v('--line'), tx: v('--mute'), ok: v('--ok-soft'), h: v('--cold'), t: v('--hot'), mark: v('--tx') }; } return CHC; };
function drawChart() {
  const cv = $('#d-chart'); if (!cv) return; const K = chartColors();
  const W = cv.clientWidth, H = cv.clientHeight, dpr = Math.min(2, devicePixelRatio || 1);
  if (cv.width !== Math.round(W * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
  const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
  const span = 150, t1 = Math.max(CH.t, span), t0 = t1 - span, L = 34, R = W - 8, T = 6, B = H - 18;
  const X = t => L + (t - t0) / span * (R - L), Y = p => B - Math.max(-10, Math.min(250, p)) / 250 * (B - T);
  c.fillStyle = K.ok; c.fillRect(L, Y(220), R - L, Y(210) - Y(220));
  c.strokeStyle = K.grid; c.lineWidth = 1; c.fillStyle = K.tx; c.font = '600 10px "Golos UI"'; c.textAlign = 'right'; c.textBaseline = 'middle';
  for (let p = 0; p <= 250; p += 50) { c.beginPath(); c.moveTo(L, Y(p)); c.lineTo(R, Y(p)); c.stroke(); c.fillText(p, L - 6, Y(p)); }
  c.textAlign = 'center'; c.textBaseline = 'top';
  for (let s = Math.ceil(t0 / 30) * 30; s <= t1; s += 30) { const x = X(s); c.beginPath(); c.moveTo(x, T); c.lineTo(x, B); c.stroke(); c.fillText(Math.round(s) + ' с', x, B + 4); }
  const pts = CH.pts.filter(q => q[0] >= t0 - 1);
  if (pts.length > 1) {
    c.strokeStyle = K.t; c.lineWidth = 1.5; c.setLineDash([4, 3]); c.beginPath();
    pts.forEach(([t, , th], i) => { const y = Y(120 + th / .006 * 100); i ? c.lineTo(X(t), y) : c.moveTo(X(t), y); }); c.stroke(); c.setLineDash([]);
    c.globalAlpha = .14; c.beginPath(); pts.forEach(([t, p], i) => i ? c.lineTo(X(t), Y(p)) : c.moveTo(X(t), Y(p))); c.lineTo(X(pts[pts.length - 1][0]), B); c.lineTo(X(pts[0][0]), B); c.closePath(); c.fillStyle = K.h; c.fill(); c.globalAlpha = 1;
    c.strokeStyle = K.h; c.lineWidth = 2.2; c.beginPath(); pts.forEach(([t, p], i) => i ? c.lineTo(X(t), Y(p)) : c.moveTo(X(t), Y(p))); c.stroke();
  }
  CH.marks.filter(m => m[0] >= t0).forEach(([t, h, lab]) => { const x = X(t), y = Y(h); c.fillStyle = K.t; c.beginPath(); c.arc(x, y, 4, 0, 7); c.fill(); c.fillStyle = K.mark;
    c.font = '700 11px "Golos UI"'; c.textAlign = 'left'; c.textBaseline = 'bottom'; c.fillText(`${lab} = ${h}`, x + 6, y - 3); });
}
const SND = { on: store.get('lw3d-sound', false), ctx: null, hum: null, hiss: null };
function sndInit() {
  if (SND.ctx || !SND.on) return;
  try {
    const C = new (window.AudioContext || window.webkitAudioContext)();
    const buf = C.createBuffer(1, C.sampleRate * 2, C.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const src = C.createBufferSource(); src.buffer = buf; src.loop = true;
    const hp = C.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 2200; const hg = C.createGain(); hg.gain.value = 0;
    src.connect(hp).connect(hg).connect(C.destination); src.start();
    const o = C.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 92; const lp = C.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 380; const og = C.createGain(); og.gain.value = 0;
    o.connect(lp).connect(og).connect(C.destination); o.start();
    Object.assign(SND, { ctx: C, hiss: hg, hum: og });
  } catch (e) { SND.ctx = null; }
}
function sndTick(active) {
  if (!SND.ctx) return; const t = SND.ctx.currentTime, on = SND.on && active && L3S;
  SND.hum.gain.setTargetAtTime(on && L3V.pump && L3S.kOpen && !L3S.k0Open ? .05 : 0, t, .04);
  const hs = Number.isFinite(L3V.hiss) ? Math.min(.22, L3V.hiss * .25) : 0;   // при dt = 0 модель даёт 0/0
  SND.hiss.gain.setTargetAtTime(on ? hs : 0, t, .03);
}

/* ---------- файл результата ---------- */
/* packResult, unpackResult, safeName — в result.js  */
async function saveFile(name, text, ext, label) {
  if (IS_TAURI) {
    try { const p = await window.__TAURI__.core.invoke('save_file', { name, contents: text, ext, label }); if (p) toast(`${ic('circle-check')} Сохранено: ${esc(p)}`); return !!p; }
    catch (e) { toast('Не удалось сохранить файл: ' + esc(String(e)), 'bad'); return false; }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'application/octet-stream' })); a.download = name;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  toast(`${ic('circle-check')} Файл «${esc(name)}» сохранён в загрузки`); return true;
}
function saveWork() {
  const S = curLab().load(); ensureMeta(S);
  return saveFile(workFileName(S), packResult(), 'lw3', 'Файл работы');
}
let PICKM = '';
function pickFiles(mode) { const i = $('#file-in'); PICKM = mode || ''; i.value = ''; i.multiple = mode === 'teacher'; i.accept = mode === 'backup' ? '.fzb,.lw3' : '.lw3,application/json'; i.click(); }
const readFile = f => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = () => no(r.error); r.readAsText(f, 'utf-8'); });
$('#file-in').addEventListener('change', async e => {
  const files = Array.from(e.target.files || []); if (!files.length) return;
  const m = PICKM; PICKM = '';
  if (m === 'ctasks' || m === 'tbank' || SCREEN === 'teacher') await fzChunk('work');
  if (m === 'ctasks') return tkImportFile(await readFile(files[0]));
  if (m === 'tbank') return tbImportFile(await readFile(files[0]));
  if (m === 'knotes') return knImport(await readFile(files[0]));
  if (m === 'plan') return plImport(await readFile(files[0]));
  if (m === 'qfix') return qfImport(await readFile(files[0]));
  if (m === 'course') return crsImport(await readFile(files[0]));
  if (m === 'backup') return fzBackupLoad(await readFile(files[0]));
  if (SCREEN === 'teacher') return teacherAdd(files);
  continueFrom(await readFile(files[0]));
});
function continueFrom(text) {
  if (/"format"\s*:\s*"fz-notes"/.test(text.slice(0, 200))) return knImport(text);
  if (/"format"\s*:\s*"fz-org"/.test(text.slice(0, 200))) return orgImport(text);
  if (/"format"\s*:\s*"fz-course"/.test(text.slice(0, 200))) return crsImport(text);   // пакет курса (course.js)   // профиль учебного заведения (app-core.js)
  if (/"format"\s*:\s*"fz-plan"/.test(text.slice(0, 200))) return plImport(text);
  if (/"format"\s*:\s*"fz-qfix"/.test(text.slice(0, 200))) return qfImport(text);
  if (/"format"\s*:\s*"fz-backup"/.test(text.slice(0, 200))) return fzBackupLoad(text);
  if (/"format"\s*:\s*"fz-asg"/.test(text.slice(0, 200))) return SCREEN === 'teacher' ? toast('Файл заданий открывает ' + who('n') + ' на своём компьютере.', 'bad') : asgImport(text);
  if (/"format"\s*:\s*"fz-tasks"/.test(text.slice(0, 200))) return fzChunk('work').then(() => SCREEN === 'teacher' ? tbImportFile(text) : tkImportFile(text));
  const r = unpackResult(text);
  if (r.err) return toast(r.err, 'bad');
  if (!r.ok && !r.old) return toast('Файл изменён вручную — продолжить по нему нельзя.', 'bad');
  if (r.d.kind === 'task') return toast('Это файл решения задачи - его открывает преподаватель в режиме преподавателя.', 'bad');
  if (r.d.kind === 'exam') return toast('Это файл результата экзамена — его открывает преподаватель в режиме преподавателя.', 'bad');
  const S = r.d.state; if (S.v !== 1) return toast('Файл от другой версии работы.', 'bad');
  const fio = (S.fio || r.d.student.fio || who('n', 1)).trim(), group = (S.group || r.d.student.group || '').trim();
  let p = profiles().find(x => x.fio.toLowerCase() === fio.toLowerCase() && (x.group || '') === group);
  const put = q => { store.set(LABS[r.d.lab || 3].key(q.id), S); toast(`Работа «${esc(fio)}» загружена из файла`); openProfile(q, false, r.d.lab || 3); };
  if (p) { const cur = profileState(p); if (cur && (cur.max || 0) > (S.max || 0)) return fzAsk(`У «${esc(fio)}» на этом компьютере работа продвинута дальше, чем в файле.`, () => put(p), { title: 'Заменить работу?', yes: 'Заменить', danger: true }); }
  else p = addProfile(fio, group);
  put(p);
}

/* ---------- окна ---------- */
function modal(title, body, actions = '') {
  const m = $('#modal'); m.innerHTML = `<div class="mbox"><header><h2>${title}</h2>${actions}<button class="btn line" data-d="mclose">${ic('x')} ${kbd('Esc')}</button></header><div class="mb">${body}</div></div>`; m.hidden = false; fzSelects(m);
}
/* Своё окно подтверждения вместо системного confirm() («Сообщение с tauri.localhost»). Enter - да, Esc - отмена. */
let ASKCB = null;
function fzAskUI(msg, yes, o = {}) {
  if (window.FZ_AUTOASK) { yes(); return; }
  let el = $('#ask'); if (!el) { el = document.createElement('div'); el.id = 'ask'; document.body.appendChild(el); }
  ASKCB = yes;
  el.innerHTML = `<div class="ask-box" role="alertdialog" aria-modal="true"><div class="ask-ic ${o.danger ? 'bad' : ''}">${ic(o.icon || (o.danger ? 'triangle-alert' : 'circle-help'))}</div>
    <div class="ask-tx">${o.title ? `<h3>${o.title}</h3>` : ''}<p>${msg}</p></div>
    <div class="ask-act"><button class="btn line" data-ask="no">${o.no || 'Отмена'} ${kbd('Esc')}</button><button class="btn ${o.danger ? 'fz-danger' : ''}" data-ask="yes">${o.yes || 'Да'} ${kbd('Enter')}</button></div></div>`;
  el.hidden = false; setTimeout(() => { const b = el.querySelector('[data-ask="yes"]'); if (b) b.focus(); }, 0);
}
function askClose(ok) { const el = $('#ask'); if (!el || el.hidden) return; el.hidden = true; el.innerHTML = ''; const cb = ASKCB; ASKCB = null; if (ok && cb) cb(); }
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-ask]'); if (b) { e.stopPropagation(); askClose(b.dataset.ask === 'yes'); return; } if (e.target.id === 'ask') askClose(false); }, true);
document.addEventListener('keydown', e => { const el = $('#ask'); if (!el || el.hidden) return; if (e.key === 'Escape' || e.key === 'Enter') { e.preventDefault(); e.stopImmediatePropagation(); askClose(e.key === 'Enter'); } }, true);
function closeModal() { const m = $('#modal'); m.hidden = true; m.innerHTML = ''; if (SCREEN === 'work' && PROFILE) { const L = curLab(), S = L.S(); if (S && L.steps[S.step][0] === 'report') $('#printroot').innerHTML = L.report(); } }
/* Удаление учётной записи — из настроек профиля и с окна входа. Подтверждение паролем этой записи (если он задан). */
function acctDelete(id) { store.set(PKEY, profiles().filter(x => x.id !== id)); labAll().forEach(n => store.del(LABS[n].key(id))); store.del(testKey(id)); store.del(workKey(id) + '-rbmk'); }
function askDelete(id) {
  const p = profiles().find(x => x.id === id); if (!p) return;
  modal(`${ic('trash-2')} Удалить учётную запись`, `<div class="fz-delbox">
    <p>Будут удалены учётная запись <b>${esc(p.fio)}</b>${p.group ? ` (${esc(p.group)} ${grpW('n')})` : ''}, все её лабораторные работы и результаты тестов на этом компьютере. <b>Вернуть их будет нельзя.</b></p>
    <p class="mute small">Файлы работ и экзаменов, уже сохранённые для преподавателя, не удаляются.</p>
    ${acctHasPw(p) ? `<label class="field">Пароль этой учётной записи<input type="password" id="del-pw" autocomplete="current-password"></label>` : ''}
    <p class="fz-msg" id="del-msg"></p>
    <div class="fz-delact"><button class="btn fz-danger" data-d="acc-del-ok" data-v="${p.id}">${ic('trash-2')} Удалить навсегда</button><button class="btn line" data-d="mclose">Отмена</button></div></div>`);
  setTimeout(() => { const f = $('#del-pw'); if (f) f.focus(); }, 0);
}
function confirmDelete(id) {
  const p = profiles().find(x => x.id === id); if (!p) { closeModal(); return; }
  const f = $('#del-pw'), m = $('#del-msg');
  if (acctHasPw(p) && !acctCheck(p, f ? f.value : '')) { if (m) m.textContent = 'Неверный пароль. Учётная запись не удалена.'; if (f) f.select(); return; }
  acctDelete(id); closeModal();
  if (PROFILE && PROFILE.id === id) { PROFILE = null; SCREEN = 'home'; }
  ASEL = ''; render(); toast('Учётная запись удалена');
}
/* Знакомство: 4 слайда после первого входа, потом — по F1 */
const INTRO = [
  { t: 'Добро пожаловать в «Физпрактикум»', p: 'Начните с входного контроля: 30 вопросов по школьной физике, преподаватель увидит, с чем вы пришли на курс. Дальше всё, что нужно сделать, - на главной в «Что делать сейчас». Работа сохраняется автоматически.',
    art: () => `<div class="isteps c5">${[['Входной контроль', 'с него начать'], ['Работы', '14 лабораторных'], ['Тесты', nPl(BANK_N, 'вопрос', 'вопроса', 'вопросов')], ['Экзамены', 'по темам и итоговый'], ['Результаты', 'файлы для преподавателя']].map(([b, sm], i) => `<div><i>${i + 1}</i><b>${b}</b><small>${sm}</small></div>`).join('')}</div>` },
  { t: 'Как проходит лабораторная работа', p: 'Шаги идут по порядку: следующий открывается, когда выполнен предыдущий. Порядок выполнения по методичке всегда под рукой — кнопка «Ход работы» (клавиша H).',
    art: () => `<div class="isteps">${[['Допуск', '8 вопросов'], ['Подготовка', 'установка и приборы'], ['Опыты', 'измерения'], ['Обработка', 'таблицы и расчёты'], ['Защита', 'выводы и вопросы'], ['Отчёт', 'печать или PDF']].map(([b, sm], i) => `<div><i>${i + 1}</i><b>${b}</b><small>${sm}</small></div>`).join('')}</div>` },
  { t: 'Клавиши', p: 'Работать можно мышью или клавишами. Кнопка с подсказкой Enter выполняет главное действие на экране.',
    art: () => `<div class="keys">${[['Enter', 'главное действие'], ['1 – 4', 'ответ в тесте'], ['Ctrl+S', 'сохранить файл работы'], ['H', 'ход работы (порядок по методичке)'], ['Пробел', 'компрессор (ЛР 3)'], ['F1', 'это знакомство'], ['Ctrl + / −', 'крупнее / мельче (Ctrl 0 — как было)'], ['F11', 'во весь экран']].map(([k, t]) => `${kbd(k)}<span>${t}</span>`).join('')}</div>` },
  { t: 'Как сдать работу', p: 'В конце работы нажмите «Сохранить файл для преподавателя» (Ctrl+S) и передайте файл на флешке или через общую папку. Результат экзамена сохраняется так же — в разделе «Мои результаты».', art: () => introFile() }
];
let INTRO_AT = 0;
function showIntro(i = 0) {
  INTRO_AT = Math.max(0, Math.min(INTRO.length - 1, i)); const s = INTRO[INTRO_AT], last = INTRO_AT === INTRO.length - 1, m = $('#modal');
  m.innerHTML = `<div class="intro" data-intro><div class="intro-art">${s.art()}</div><div class="intro-tx"><h2>${s.t}</h2><p>${s.p}</p></div>
    <div class="intro-ft"><div class="dots">${INTRO.map((_, j) => `<i class="${j === INTRO_AT ? 'on' : ''}"></i>`).join('')}</div>
    ${last ? '' : '<button class="btn ghost" data-d="intro-skip">Пропустить</button>'}${INTRO_AT ? '<button class="btn line" data-d="intro-prev">Назад</button>' : ''}
    <button class="btn cta" data-d="intro-next">${last ? 'Начать' : 'Дальше'} ${kbd('Enter')}</button></div></div>`;
  m.hidden = false;
}
const introOpen = () => !$('#modal').hidden && !!$('#modal [data-intro]');
function introRig() {
  // схема сдвинута вправо на 170; подписи — слева (K₀, K, Н) и справа (М, Б), линия-выноска к детали
  const L = (y, t, d, ax, ay) => `<path d="M150 ${y} H${ax - 14} L${ax} ${ay}" fill="none" stroke="var(--line2)" stroke-width="1.5"/><circle cx="${ax}" cy="${ay}" r="4" fill="var(--acc)"/>
    <text x="140" y="${y - 3}" text-anchor="end" font-size="16" font-weight="800" fill="var(--tx)">${t}</text><text x="140" y="${y + 15}" text-anchor="end" font-size="12.5" fill="var(--mute)">${d}</text>`;
  const R = (y, t, d, ax, ay) => `<path d="M${ax} ${ay} L${ax + 14} ${y} H650" fill="none" stroke="var(--line2)" stroke-width="1.5"/><circle cx="${ax}" cy="${ay}" r="4" fill="var(--acc)"/>
    <text x="660" y="${y - 3}" font-size="16" font-weight="800" fill="var(--tx)">${t}</text><text x="660" y="${y + 15}" font-size="12.5" fill="var(--mute)">${d}</text>`;
  return `<svg viewBox="0 0 860 250" font-family="Golos UI" width="860">
    <g transform="translate(170 0)">
    <path d="M30 40 H400 V62 M90 40 V170 M220 40 V62" fill="none" stroke="var(--line2)" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M202 60 H238 V72 C290 82 294 120 290 230 H150 C146 120 150 82 202 72 Z" fill="var(--cold-soft)" stroke="var(--cold)" stroke-width="2"/>
    <text x="220" y="180" text-anchor="middle" font-size="20" font-weight="800" fill="var(--tx)">Б</text>
    <rect x="60" y="170" width="60" height="52" rx="8" fill="var(--panel2)" stroke="var(--line2)"/><text x="90" y="202" text-anchor="middle" font-size="16" font-weight="800" fill="var(--tx)">Н</text>
    <circle cx="90" cy="110" r="10" fill="var(--panel2)" stroke="var(--line2)"/><rect x="73" y="107" width="34" height="6" rx="3" fill="var(--ok)"/>
    <circle cx="30" cy="40" r="10" fill="var(--panel2)" stroke="var(--line2)"/><rect x="27" y="23" width="6" height="34" rx="3" fill="var(--bad)"/>
    <rect x="380" y="62" width="44" height="168" rx="6" fill="var(--panel2)" stroke="var(--line2)"/>
    <rect x="389" y="150" width="8" height="74" fill="var(--cold)"/><rect x="407" y="100" width="8" height="124" fill="var(--cold)"/><rect x="389" y="220" width="26" height="6" fill="var(--cold)"/>
    </g>
    ${L(40, 'K₀', 'кран к атмосфере', 186, 40)}${L(110, 'K', 'кран к компрессору', 246, 110)}${L(200, 'Н', 'компрессор', 230, 200)}
    ${R(90, 'М', 'манометр, h — разность уровней', 594, 120)}${R(190, 'Б', 'стеклянный баллон', 460, 190)}</svg>`;
}
function introFile() {
  return `<svg viewBox="0 0 560 200" font-family="Golos UI" width="560">
    <rect x="30" y="40" width="120" height="130" rx="14" fill="var(--panel)" stroke="var(--line2)" stroke-width="2"/><path d="M118 40 V72 H150" fill="none" stroke="var(--line2)" stroke-width="2"/>
    <text x="90" y="112" text-anchor="middle" font-size="16" font-weight="800" fill="var(--acc)">файл</text><text x="90" y="134" text-anchor="middle" font-size="12" fill="var(--mute)">результата</text>
    <path d="M180 105 H330" stroke="var(--acc)" stroke-width="3" stroke-dasharray="8 8"/><path d="M322 95 L336 105 L322 115" fill="none" stroke="var(--acc)" stroke-width="3"/>
    <text x="255" y="90" text-anchor="middle" font-size="13" fill="var(--tx2)">флешка или общая папка</text>
    <rect x="360" y="40" width="170" height="130" rx="14" fill="var(--panel)" stroke="var(--line2)" stroke-width="2"/>
    ${[0, 1, 2].map(i => `<rect x="378" y="${66 + i * 30}" width="20" height="20" rx="6" fill="var(--ok-soft)"/><path d="M383 ${76 + i * 30} l4 4 l7 -8" fill="none" stroke="var(--ok)" stroke-width="2.5"/><rect x="408" y="${71 + i * 30}" width="${100 - i * 18}" height="10" rx="5" fill="var(--line)"/>`).join('')}
    <text x="445" y="190" text-anchor="middle" font-size="13" fill="var(--tx2)">преподаватель</text></svg>`;
}
async function toggleFull() {
  if (IS_TAURI) { try { await window.__TAURI__.core.invoke('toggle_fullscreen'); } catch (e) {} return; }
  try { if (document.fullscreenElement) await document.exitFullscreen(); else await document.documentElement.requestFullscreen(); } catch (e) {}
}

/* ---------- действия оболочки (data-d) ---------- */
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-d]'); if (!b) return; const d = b.dataset;
  switch (d.d) {
    case 'atab': AUTH = d.v; render(); break;
    case 'acc': ASEL = d.v; render(); break;
    case 'acc-del': askDelete(d.v); break;
    case 'acc-del-ok': confirmDelete(d.v); break;
    case 'login': { const p = profiles().find(x => x.id === ASEL); if (acctCheck(p, $('#au-pw').value)) { ASEL = ''; openProfile(p); } else { auMsg('Неверный пароль.'); $('#au-pw').select(); } break; }
    case 'setpw': { const a = $('#au-n1').value, c = $('#au-n2').value; if (a.length < 4) { auMsg('Пароль — не короче 4 символов.'); break; } if (a !== c) { auMsg('Пароли не совпадают.'); break; }
      const p = acctSetPw(ASEL, a); ASEL = ''; if (p) { toast('Пароль сохранён'); openProfile(p); } break; }
    case 'register': {
      const fio = $('#np-fio').value.trim(), group = $('#np-group').value.trim(), pw = $('#np-pw').value, pw2 = $('#np-pw2').value, err = acctValidate(fio, group, pw, pw2);
      if (err) { auMsg(err); break; }
      if (!$('#np-eula').checked) { auMsg('Чтобы продолжить, примите условия лицензионного соглашения.'); break; }
      if (crsGradeSel('x') && !crsGradeOf('np-grade')) { auMsg(`Выберите ${CRS_GR[orgP().kind].w.toLowerCase()}: от него зависит программа.`); break; }
      const p = acctSetPw(addProfile(fio, group, crsGradeOf('np-grade')).id, pw); acctEula(p.id); openProfile(p, true); break;
    }
    case 'import': pickFiles('continue'); break;
    case 'teacher': SCREEN = 'lock'; render(); break;
    case 'home': if (TQ && !TQ.done && TQ.kind === 'exam') break; PROFILE = null; L3S = null; LES = null; TQ = null; SCREEN = 'home'; AUTH = 'in'; render(); break;
    case 'tab': TAB = d.v; render(); break;
    case 'save': saveWork(); break;
    case 'sound': SND.on = !SND.on; store.set('lw3d-sound', SND.on); if (SND.on) sndInit(); render(); break;
    case 'full': toggleFull(); break;
    case 'help': showIntro(0); break;
    case 'intro-next': if (INTRO_AT < INTRO.length - 1) showIntro(INTRO_AT + 1); else closeModal(); break;
    case 'intro-prev': showIntro(INTRO_AT - 1); break;
    case 'intro-skip': closeModal(); break;
    case 'theme': setTheme(isLight() ? 'dark' : 'light'); break;
    case 'mclose': closeModal(); break;
  }
});
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal') closeModal(); });
// учёт попыток (для преподавателя): до обработчика ядра
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-l3]'); if (!b || !L3S || !L3S.dx) return;
  const k = { admitCheck: 'admitTries', pcheck: 'procTries', cqCheck: 'cqTries' }[b.dataset.l3]; if (k) L3S.dx[k] = (L3S.dx[k] || 0) + 1;
  if (b.dataset.l3 === 'cqCheck' && !L3S.dx.finished) setTimeout(() => { if (L3S && L3S.done && !L3S.dx.finished) { L3S.dx.finished = new Date().toISOString(); l3Save(); } }, 0);
}, true);
// отчёт: шапка меняется — обновить лист
document.addEventListener('input', e => {
  const k = e.target.dataset && e.target.dataset.k3; if (!k || !['fio', 'group', 'date'].includes(k)) return;
  clearTimeout(window.__rep); window.__rep = setTimeout(() => { const html = l3ReportHtml(), p = $('#d-paper'); if (p) { p.innerHTML = html; repPager(); } $('#printroot').innerHTML = html; }, 250);
});
document.addEventListener('pointerdown', () => sndInit(), { once: false, passive: true });

/* ---------- клавиатура ---------- */
document.addEventListener('keydown', e => {
  const tag = (e.target.tagName || ''), typing = tag === 'INPUT' || tag === 'TEXTAREA';
  if (e.key === 'F1') { e.preventDefault(); if (PROFILE) showIntro(0); return; }
  if (introOpen()) {
    if (e.key === 'Enter' || e.key === 'ArrowRight') { e.preventDefault(); $('[data-d="intro-next"]').click(); }
    else if (e.key === 'ArrowLeft' && INTRO_AT) { e.preventDefault(); showIntro(INTRO_AT - 1); }
    else if (e.key === 'Escape') closeModal();
    return;
  }
  if (e.key === 'F11') { e.preventDefault(); toggleFull(); return; }
  if (e.key === 'F5' || (e.ctrlKey && e.code === 'KeyR')) { e.preventDefault(); return; }
  if (e.key === 'Escape' && !$('#modal').hidden) { closeModal(); return; }
  if (e.key === 'Enter' && e.target.id === 'del-pw') { e.preventDefault(); const b = $('[data-d="acc-del-ok"]'); if (b) b.click(); return; }
  if (e.ctrlKey && e.code === 'KeyS') { e.preventDefault(); if (SCREEN === 'work' && PROFILE) saveWork(); return; }
  if (e.ctrlKey && e.code === 'KeyP') { e.preventDefault(); if (SCREEN === 'work' && PROFILE) { const L = curLab(), S = L.S(); if (S && L.steps[S.step][0] === 'report') window.print(); } return; }
  if (!$('#modal').hidden) return;
  if (SCREEN === 'home') { if (e.key === 'Enter') { const p = $('[data-primary]'); if (p) { e.preventDefault(); p.click(); } } return; }
  if (SCREEN === 'test') { if (typing) return; const n = +e.key; if (n >= 1 && n <= 4) { const o = document.querySelectorAll('.fz-opt')[n - 1]; if (o && !o.disabled) { e.preventDefault(); o.click(); } return; }
    if (e.key === 'Enter') { const p = $('[data-fz="next"]'); if (p) { e.preventDefault(); p.click(); } } return; }
  if (SCREEN === 'lock') { if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); const b = $('[data-t="unlock"],[data-t="setpass"]'); if (b) b.click(); } return; }
  if (SCREEN !== 'work') return;
  if (e.key === 'Enter') { if (tag === 'TEXTAREA') return; const p = $('[data-primary]'); if (p && !p.disabled) { e.preventDefault(); p.click(); } return; }
  if (typing || e.ctrlKey || e.altKey) return;
  if (e.code === 'Space' && $('#l3-pump')) { e.preventDefault(); if (!e.repeat) { sndInit(); L3V.pump = true; } return; }
  const sel = { KeyK: '[data-key="K"]', KeyO: '[data-key="O"]:not([disabled])', KeyP: '[data-key="P"]' }[e.code];
  const b = sel && $(sel); if (b && !b.disabled) { e.preventDefault(); b.click(); }
});
document.addEventListener('keyup', e => { if (e.code === 'Space' && L3V.pump) { e.preventDefault(); L3V.pump = false; const el = $('#l3-h'); if (el) el.textContent = Math.round(L3V.p); } });
window.addEventListener('blur', () => { L3V.pump = false; });
document.addEventListener('contextmenu', e => { if (!(e.target.closest && e.target.closest('input,textarea'))) e.preventDefault(); });
document.addEventListener('dragover', e => e.preventDefault());
document.addEventListener('drop', e => { e.preventDefault(); const fs = Array.from(e.dataTransfer.files || []).filter(f => /\.lw3$/i.test(f.name)); if (!fs.length) return;
  if (SCREEN === 'teacher') teacherAdd(fs); else if (SCREEN === 'home') readFile(fs[0]).then(continueFrom); });

/* ---------- патч-обновления интерфейса (только программа для Windows) ----------
   Файл обновления .fzp подписан кафедрой. Ставится из «О программе» или сам - из папки класса, общей папки обновлений заведения (профиль) и папки программы.
   После установки нужен перезапуск; если новый интерфейс не откроется, программа сама вернёт прежний. */
let FZPATCH = null, FZBOOT = false;
function fzPatchBoot() {
  if (FZBOOT || !IS_TAURI) return; FZBOOT = true;
  tauri('ui_ready').catch(() => {});
  tauri('patch_status').then(s => { FZPATCH = s || null; if (s && (s.rolled_back || s.app_rolled_back)) toast(`${ic('triangle-alert')} Обновление ${esc(s.rolled_back || s.app_rolled_back)} не запустилось - возвращена прежняя версия.`, 'bad'); }).catch(() => {});
  // папка класса и общая папка обновлений заведения (профиль, Р7): кафедра кладёт туда подписанный .fzp - он доходит до всех компьютеров без интернета
  const dirs = [typeof FOLDER !== 'undefined' && FOLDER, typeof orgP === 'function' && orgP().upd].filter(Boolean);
  setTimeout(() => tauri('patch_scan', { folders: dirs })
    .then(v => { if (v) fzPatchDone(v); }).catch(e => toast(`Обновление из папки класса не установлено: ${esc(String(e))}`, 'bad')), 4000);
}
function fzPatchDone(v) {
  if (SCREEN === 'test' || SCREEN === 'work') { toast(`${ic('download')} Установлено обновление ${esc(v)}. Оно заработает после перезапуска программы.`); return; }
  fzAsk('Новая версия заработает после перезапуска. Все работы и результаты сохранены.', () => tauri('app_restart').catch(() => {}), { title: `Установлено обновление ${esc(v)}`, yes: 'Перезапустить', icon: 'download' });
}
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-fz="upd-file"],[data-fz="upd-back"]'); if (!b || !IS_TAURI) return;
  if (b.dataset.fz === 'upd-file') tauri('patch_pick').then(v => { if (v) fzPatchDone(v); }).catch(er => toast(`Обновление не установлено: ${esc(String(er))}`, 'bad'));
  else fzAsk('Программа перезапустится с прежним интерфейсом. Работы и результаты сохранятся.', () => tauri('patch_rollback').then(() => tauri('app_restart')).catch(er => toast(esc(String(er)), 'bad')),
    { title: 'Вернуть прежнюю версию?', yes: 'Вернуть и перезапустить', danger: true });
});
// мышь над пунктом списка - пункт подсвечивается (как стрелками), без прокрутки списка
document.addEventListener('mouseover', e => {
  const o = e.target.closest && e.target.closest('#fzs-pop [data-fzsi]'); if (!o || !FZS || o.disabled) return;
  const i = +o.dataset.fzsi; if (FZS.i === i && o.classList.contains('hi')) return; FZS.i = i;
  o.parentNode.querySelectorAll('[data-fzsi]').forEach(x => x.classList.toggle('hi', x === o));
});
