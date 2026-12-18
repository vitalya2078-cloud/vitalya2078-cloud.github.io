/* =====================================================================
   «Физпрактикум»: несколько лабораторных работ в одной программе.
   Реестр работ — labs-core.js. Здесь — экран выбора,
   общие экраны (допуск по одному вопросу, выводы и защита, отчёт, сводка) для ЛР 1 и ЛР 2.
   ЛР 3 идёт своими экранами (desktop.js, layout2.js) — как раньше.
   ===================================================================== */
/* ---------- выбор работы ---------- */
/* ---------- приложение: меню слева и разделы ----------
   Меню прижато к левому краю; кнопкой внизу меню или Ctrl+B оно сворачивается до значков (выбор запоминается).
   Клик по названию программы — на главную. Пока курсант не открыл «Что нового» этой версии, у названия метка «Новое». */
let PAGE = 'main';
/* Меню: главная, «Учёба», «Инструменты». Редкое (результаты, профиль, «О программе», выход) - в меню по клику на имя внизу. */
const NAVG = [['', [['main', 'Главная', 'house']]], ['Учёба', [['notes', 'Конспекты', 'notebook-pen'], ['tasks', 'Практические занятия', 'square-function'], ['labs', 'Лабораторные работы', 'flask-conical'], ['tests', 'Тесты и экзамены', 'graduation-cap'], ['entry', 'Входной контроль', 'list-checks']]], ['Связь', [['journal', 'Журнал', 'clipboard-list'], ['chat', 'Чат кафедры', 'message-square-text']]], ['Инструменты', [['ref', 'Справочник', 'library'], ['sims', 'Тренажёры', 'gauge']]]];
/* все тренажёры живут в разделе «Тренажёры»: новый - одна строка здесь (+ страница в page-карте vApp); k - страница, pic - картинка карточки */
const SIMS = [['rbmk', 'Пульт РБМК-1000', 'Смены оператора, свободная смена и ночь 26 апреля 1986 г. · 2D и 3D', 'atom', ''],
  ['optics', 'Оптическая скамья', 'Тонкая линза: ход лучей, изображение на экране, собирающая и рассеивающая · свободные опыты', 'optics', ''],
  ['ship', 'Плавучесть и остойчивость', 'Закон Архимеда и судно: осадка, грузовая марка, балласт, крен и опрокидывание · свободные опыты', 'ship', ''],
  ['optics2', 'Оптика 2', 'Зеркала, преломление и полное внутреннее отражение, световод, призма и спектр, перископ · свободные опыты', 'triangle', ''],
  ['circuits', 'Электрические цепи', 'Конструктор схем: батарея, резисторы, лампы, ключи, амперметр, вольтметр, предохранитель, короткое замыкание · свободные опыты', 'zap', ''],
  ['gas', 'Газ в цилиндре', 'Изопроцессы на pV-диаграмме: работа, теплота, внутренняя энергия; идеальный цикл судового дизеля и его КПД · свободные опыты', 'thermometer', ''],
  ['waves', 'Колебания и волны', 'Маятник и пружина, резонанс, бортовая качка судна на волне, бегущая и стоячая волна, интерференция · свободные опыты', 'activity', ''],
  ['compass', 'Компас и девиация', 'Магнитное поле Земли, наклонение и склонение, девиация судового компаса и её уничтожение · свободные опыты', 'compass', '']];
const SIM_PAGES = SIMS.map(x => x[0]);
const NAVME = [['results', 'Мои результаты', 'trophy'], ['profile', 'Профиль и пароль', 'user'], ['about', 'О программе', 'book-open']];
const NAV = [...NAVG.flatMap(g => g[1]), ...NAVME];
let UMENU = false;
const short = f => { const w = String(f || '').trim().split(/\s+/); return w.length > 1 ? w[0] + ' ' + w.slice(1, 3).map(x => x[0] + '.').join(' ') : w[0] || ''; };
function fzUmenu(on) { UMENU = on; const m = $('.fz-me'), u = $('.fz-umenu'); if (!m || !u) return; m.classList.toggle('open', on); u.hidden = !on; const b = m.querySelector('[data-d="umenu"]'); if (b) b.setAttribute('aria-expanded', on); }
document.addEventListener('click', e => { if (UMENU && !(e.target.closest && e.target.closest('.fz-me'))) fzUmenu(false); });
document.addEventListener('keydown', e => { if (UMENU && e.key === 'Escape') { e.stopImmediatePropagation(); fzUmenu(false); } }, true);
const lsGet = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { if (typeof fzStoreFail === 'function') fzStoreFail(k, e); } };
let NAVMINI = lsGet('fz-nav-mini', '') ? lsGet('fz-nav-mini', '1') === '1' : window.innerWidth < 1280;   // 2.22: от 1280 px меню с подписями (п. 77)
function vApp() {
  document.body.classList.add('noside', 'fzapp'); document.body.classList.remove('full'); ui.side.innerHTML = '';
  const p = PROFILE, page = ({ main: () => { const h = pgMain(), i = h.indexOf('<div class="fz-hero">'); return h.slice(0, i) + '<div class="fz-mainx v2">' + h.slice(i) + fzWidgets() + '</div>'; }, labs: pgLabs, tests: pgTests, entry: pgEntry, results: pgResults, profile: pgProfile, about: pgAbout, notes: pgNotes, ref: pgRef, journal: pgJournal, chat: pgChat, sims: pgSims, rbmk: () => fzNeed('rbmk', () => pgRbmk()), optics: () => fzNeed('optics', () => pgOptics()), ship: () => fzNeed('ship', () => pgShip()), optics2: () => fzNeed('optics2', () => pgOptics2()), circuits: () => fzNeed('circuits', () => pgCircuits()), gas: () => fzNeed('gas', () => pgGas()), waves: () => fzNeed('waves', () => pgWaves()), compass: () => fzNeed('compass', () => pgCompass()), helper: () => fzNeed('helper', () => pgHelper()), tasks: () => fzNeed('work', () => pgTasks()) })[PAGE] || pgMain;
  const tip = t => (NAVMINI || (PAGE === 'tasks' && TK)) ? ` title="${t}"` : '';
  const mini = !(typeof coreOn === 'function' && coreOn()) && (NAVMINI || (PAGE === 'tasks' && TK));   // в задаче меню свёрнуто: листу решения нужна ширина (в «Ядре» меню - строкой сверху, сворачивать нечего)
  PGH = null; let body = page(), H = PGH; if (H && body.includes(H.h)) body = body.replace(H.h, ''); else if (!(H && H.lead)) H = null;
  if (PAGE === 'tasks' && TK) { const m = /<div class="tk-crumb">([\s\S]*?)<\/div>/.exec(body); if (m) { body = body.replace(m[0], ''); H = { t: m[1].replace(/<button class="lnk" data-tk="back">[\s\S]*?<\/button>/, `<button class="fz-cr" data-tk="back">Практические занятия</button>`).replace(/ · /g, () => ic('chevron-right')), sub: '', extra: '' }; } }
  ui.main.innerHTML = `<div class="fz-app ${mini ? 'mini' : ''} ${mini && !NAVMINI ? 'force' : ''}"><nav class="fz-nav">
      <div class="fz-brow"><button class="fz-brand" data-d="brand" title="На главную">${LOGO}<span class="fz-bt"><b>Физпрактикум</b><small>${esc(orgShort())}</small></span></button><button class="tb-ic fz-nmb" data-d="navmini" title="${NAVMINI ? 'Закрепить меню открытым' : 'Сворачивать меню (раскрывается при наведении)'} (Ctrl+B)">${ic(NAVMINI ? 'pin' : 'panel-left-close')}</button></div>
      <button class="fz-ni fz-sbtn" data-d="search"${tip('Поиск (Ctrl+K)')}>${ic('search')}<span>Поиск</span><kbd>Ctrl K</kbd></button>
      ${NAVG.map(([g, items]) => (g ? `<div class="fz-ng"><span>${grpTxt(g)}</span></div>` : '') + items.filter(x => (x[0] !== 'sims' || simsOn().length) && (x[0] !== 'entry' || typeof entryOn !== 'function' || entryOn())).map(([k, t0, i], _, __, t = grpTxt(t0)) => `<button class="fz-ni ${PAGE === k || (k === 'sims' && SIM_PAGES.includes(PAGE)) ? 'on' : ''}" data-d="page" data-v="${k}"${tip(t)}>${ic(i)}<span>${t}</span>${k === 'chat' || k === 'journal' ? netNavCnt(k) : ''}</button>`).join('')).join('')}
      <span class="fz-sp"></span>
    </nav><div class="fz-col">${fzBar(H)}<main class="fz-page ${(PAGE === 'notes' && NOTE) || (PAGE === 'tasks' && TK) ? 'wide' : ''} ${PAGE === 'tasks' && TK ? 'tkpage' : ''} ${PAGE === 'helper' ? 'hpxpage' : ''}">${body}</main></div><div class="fz-right">${fzRail()}<div class="fz-acts" hidden></div></div><div class="fz-cap">${fzCapTmr()}<button class="tb-ic" data-d="theme" title="${isLight() ? 'Тёмная тема' : 'Светлая тема'}">${ic(isLight() ? 'moon' : 'sun')}</button>
      <div class="fz-me ${NAVME.some(x => x[0] === PAGE) ? 'on' : ''} ${UMENU ? 'open' : ''}">
        <div class="fz-umenu" ${UMENU ? '' : 'hidden'}><div class="fz-umh">${ava(p.fio)}<div><b>${esc(p.fio)}</b><small>${esc(p.group ? p.group + ' ' + grpW('n') : '')}</small></div></div>
          ${NAVME.map(([k, t, i]) => `<button class="fz-ui ${PAGE === k ? 'on' : ''}" data-d="page" data-v="${k}">${ic(i)}<span>${t}</span></button>`).join('')}
          <button class="fz-ui" data-d="import">${ic('file-text')}<span>Открыть файл работы</span></button>
          <button class="fz-ui" data-d="help">${ic('circle-help')}<span>Как проходит работа</span></button>
          <button class="fz-ui out" data-d="home">${ic('log-out')}<span>Выйти</span></button></div>
        <button class="fz-meb" data-d="umenu" title="Мои результаты, профиль, выход" aria-expanded="${UMENU}"><span class="fz-mt"><b>${esc(short(p.fio))}</b><small>${esc(p.group ? p.group + ' ' + grpW('n') : '')}</small></span>${ava(p.fio)}</button>
        </div></div></div>`;
  fzAfter(); fzRailAfter();
}
/* «Тренажёры»: витрина карточек всех тренажёров */
const SM_SHIP_ART = `<svg class="sm-svg" viewBox="0 0 200 132" aria-hidden="true"><defs><linearGradient id="smsky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#CFE6FA"/><stop offset="1" stop-color="#F2F8FD"/></linearGradient><linearGradient id="smsea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2E86AB"/><stop offset="1" stop-color="#12475E"/></linearGradient></defs>
  <rect width="200" height="132" fill="url(#smsky)"/><g transform="rotate(-6 100 80)"><path d="M46 70 H154 V96 Q154 106 144 106 H56 Q46 106 46 96 Z" fill="#2B3A55"/><path d="M46 92 H154 V96 Q154 106 144 106 H56 Q46 106 46 96 Z" fill="#A3392C"/>
  ${[0, 1, 2, 3, 4, 5].map(i => `<rect x="${52 + i * 16.5}" y="56" width="15" height="13" fill="${['#C94A3F', '#2F6FB0', '#E39A2D', '#3D8B5A', '#7A5AA6', '#1F8A8A'][i]}"/>`).join('')}${[1, 2, 3, 4].map(i => `<rect x="${52 + i * 16.5}" y="42" width="15" height="13" fill="${['#E39A2D', '#1F8A8A', '#C94A3F', '#2F6FB0'][i - 1]}"/>`).join('')}
  <circle cx="100" cy="62" r="4" fill="#FF7A45" stroke="#fff" stroke-width="1.5"/><circle cx="100" cy="96" r="4" fill="#58A6FF" stroke="#fff" stroke-width="1.5"/></g>
  <path d="M0 88 Q25 84 50 88 T100 88 T150 88 T200 88 V132 H0 Z" fill="url(#smsea)" opacity=".88"/></svg>`;
// картинки карточек, нарисованные кодом (viewBox 200×132)
const SM_ART = {
  // п. 82, 93: плоские рисунки кодом для всех тренажёров (раньше у РБМК и оптической скамьи были объёмные картинки)
  rbmk: `<svg class="sm-svg" viewBox="0 0 200 132" aria-hidden="true"><rect width="200" height="132" fill="#1B2B3F"/><rect x="0" y="104" width="200" height="28" fill="#142233"/>
    <rect x="14" y="14" width="88" height="88" rx="6" fill="#0E1A28" stroke="#3E5675" stroke-width="2"/>
    ${Array.from({ length: 49 }, (_, i) => { const r = Math.floor(i / 7), c = i % 7, d = Math.hypot(r - 3, c - 3), col = (r + c) % 5 === 0 ? '#E4571B' : d < 1.5 ? '#F5B83D' : d < 3.2 ? '#3DD68C' : '#2F6FB0'; return d > 3.9 ? '' : `<rect x="${21 + c * 11}" y="${21 + r * 11}" width="8" height="8" rx="1.5" fill="${col}"/>`; }).join('')}
    ${[[134, 36], [172, 36]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="17" fill="#F4F1E8" stroke="#8CA3BF" stroke-width="3"/><path d="M${x - 11} ${y + 6} A12 12 0 0 1 ${x + 11} ${y + 6}" stroke="#2B3A55" stroke-width="1.5" fill="none"/><path d="M${x} ${y} L${x + 7} ${y - 9}" stroke="#C94A3F" stroke-width="2.5" stroke-linecap="round"/><circle cx="${x}" cy="${y}" r="2.5" fill="#2B3A55"/>`).join('')}
    <rect x="118" y="64" width="70" height="20" rx="3" fill="#0E1A28" stroke="#3E5675" stroke-width="2"/><text x="153" y="79" font-size="13" font-weight="800" text-anchor="middle" fill="#3DD68C" font-family="monospace">3200 МВт</text>
    ${[0, 1, 2].map(i => `<rect x="${118 + i * 14}" y="92" width="10" height="7" rx="2" fill="${['#3DD68C', '#F5B83D', '#2F6FB0', '#3DD68C'][i]}"/>`).join('')}
    <circle cx="178" cy="96" r="9" fill="#C94A3F" stroke="#F4F1E8" stroke-width="2"/><text x="178" y="99.5" font-size="7" font-weight="800" text-anchor="middle" fill="#fff" font-family="sans-serif">АЗ</text>
    ${[20, 46, 72, 98, 124, 150, 176].map(x => `<rect x="${x - 6}" y="112" width="12" height="12" rx="2" fill="#2B4160"/>`).join('')}</svg>`,
  optics: `<svg class="sm-svg" viewBox="0 0 200 132" aria-hidden="true"><rect width="200" height="132" fill="#EEF3F8"/><path d="M6 68 H194" stroke="#8CA3BF" stroke-width="1" stroke-dasharray="4 4"/><rect x="6" y="110" width="188" height="9" rx="2" fill="#5D6B7E"/>
    ${Array.from({ length: 19 }, (_, i) => `<path d="M${12 + i * 10} 110 V${i % 5 ? 113 : 116}" stroke="#EEF3F8" stroke-width="1"/>`).join('')}
    <path d="M34 40 L100 32 L164 96 M34 40 L100 68 L164 96 M34 40 L100 104 L164 96" stroke="#E4571B" stroke-width="2.2" fill="none" stroke-linejoin="round"/>
    <rect x="25" y="52" width="18" height="58" rx="2" fill="#F4F1E8" stroke="#C9A46E" stroke-width="2.5"/><path d="M34 22 Q45 38 34 51 Q23 38 34 22 Z" fill="#FFB020"/><path d="M34 33 Q39 42 34 50 Q29 42 34 33 Z" fill="#FFE58A"/>
    <path d="M100 26 Q114 68 100 110 Q86 68 100 26 Z" fill="rgba(120,190,230,.5)" stroke="#2F6FB0" stroke-width="2.5"/>
    <rect x="160" y="24" width="12" height="86" rx="2" fill="#fff" stroke="#5D6B7E" stroke-width="2.5"/><path d="M166 110 Q160 98 166 88 Q172 98 166 110 Z" transform="rotate(180 166 96)" fill="#FFB020"/></svg>`,
  optics2: `<svg class="sm-svg" viewBox="0 0 200 132" aria-hidden="true"><rect width="200" height="132" fill="#101826"/><path d="M0 74 L92 62" stroke="#F5F5F5" stroke-width="3"/>
    ${['#FF3B30', '#FF9500', '#FFD60A', '#34C759', '#32ADE6', '#0A84FF', '#AF52DE'].map((c, i) => `<path d="M112 64 L200 ${70 + i * 7}" stroke="${c}" stroke-width="3" opacity=".95"/><path d="M92 62 L112 64" stroke="${c}" stroke-width="1.6" opacity=".7"/>`).join('')}
    <path d="M100 22 L136 98 H64 Z" fill="rgba(140,200,230,.22)" stroke="#9FC3D6" stroke-width="2"/></svg>`,
  circuits: `<svg class="sm-svg" viewBox="0 0 200 132" aria-hidden="true"><rect width="200" height="132" fill="#F4F1E8"/><g stroke="#2B3A55" stroke-width="3" fill="none"><path d="M40 30 H160 V102 H40 Z"/></g>
    <rect x="30" y="56" width="20" height="22" fill="#F4F1E8"/><path d="M28 60 H52 M34 70 H46" stroke="#2B3A55" stroke-width="3"/><path d="M28 60 H52" stroke="#C94A3F" stroke-width="3"/>
    <rect x="80" y="22" width="40" height="16" fill="#F4F1E8" stroke="#2B3A55" stroke-width="3"/><circle cx="160" cy="66" r="24" fill="#FFE58A" opacity=".55"/><circle cx="160" cy="66" r="12" fill="#FFF3C4" stroke="#2B3A55" stroke-width="3"/><path d="M152 58 L168 74 M168 58 L152 74" stroke="#2B3A55" stroke-width="2.5"/>
    <circle cx="100" cy="102" r="11" fill="#fff" stroke="#2B3A55" stroke-width="3"/><text x="100" y="107" font-size="13" font-weight="800" text-anchor="middle" fill="#2B3A55" font-family="sans-serif">A</text>
    ${[52, 68, 124, 140].map(x => `<circle cx="${x}" cy="30" r="3" fill="#E39A2D"/>`).join('')}</svg>`,
  gas: `<svg class="sm-svg" viewBox="0 0 200 132" aria-hidden="true"><rect width="200" height="132" fill="#EEF3F8"/><rect x="26" y="30" width="62" height="86" rx="4" fill="#fff" stroke="#5D6B7E" stroke-width="3"/><rect x="28" y="48" width="58" height="10" fill="#8793A3"/><rect x="53" y="12" width="8" height="36" fill="#6B7686"/>
    ${[[38, 70], [60, 66], [74, 80], [44, 92], [66, 100], [52, 84], [78, 104], [36, 108], [70, 92]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.2" fill="#E4571B"/>`).join('')}
    <path d="M108 112 H186 M108 112 V24" stroke="#2B3A55" stroke-width="2"/><path d="M116 30 Q124 96 182 104" stroke="#2F6FB0" stroke-width="3" fill="none"/><path d="M116 30 L116 70 Q132 100 182 104" stroke="#E4571B" stroke-width="3" fill="rgba(228,87,27,.15)"/></svg>`,
  waves: `<svg class="sm-svg" viewBox="0 0 200 132" aria-hidden="true"><rect width="200" height="132" fill="#E8F3F8"/><path d="M0 100 Q12 88 25 100 T50 100 T75 100 T100 100 T125 100 T150 100 T175 100 T200 100 V132 H0 Z" fill="#2E86AB"/>
    <path d="M10 60 Q30 30 50 60 T90 60 T130 60 T170 60 T210 60" stroke="#E4571B" stroke-width="3" fill="none"/><path d="M150 8 H190" stroke="#5D6B7E" stroke-width="3"/><path d="M170 8 L156 44" stroke="#5D6B7E" stroke-width="2"/><circle cx="156" cy="48" r="7" fill="#2F6FB0"/></svg>`,
  compass: `<svg class="sm-svg" viewBox="0 0 200 132" aria-hidden="true"><rect width="200" height="132" fill="#12304A"/><circle cx="100" cy="66" r="52" fill="#F4F1E8" stroke="#C9A46E" stroke-width="5"/>
    ${Array.from({ length: 36 }, (_, i) => { const a = i * Math.PI / 18, r0 = i % 9 ? 44 : 38; return `<path d="M${100 + 48 * Math.sin(a)} ${66 - 48 * Math.cos(a)} L${100 + r0 * Math.sin(a)} ${66 - r0 * Math.cos(a)}" stroke="#2B3A55" stroke-width="${i % 9 ? 1.2 : 2.5}"/>`; }).join('')}
    <path d="M100 26 L108 66 L100 106 L92 66 Z" fill="#2B3A55"/><path d="M100 26 L108 66 H92 Z" fill="#C94A3F"/><circle cx="100" cy="66" r="4" fill="#C9A46E"/><text x="100" y="22" font-size="11" font-weight="800" text-anchor="middle" fill="#F4F1E8" font-family="sans-serif">N</text></svg>`
};
function pgSims() {
  const art = (k, pic) => pic ? `<img src="img/${k}/${pic}" alt="">` : k === 'ship' ? SM_SHIP_ART : SM_ART[k] ? SM_ART[k] : k === 'optics' ? `<div class="sm-op"><img src="img/optics/candle.webp" alt=""><img src="img/optics/holder.webp" alt=""><img src="img/optics/screen.webp" alt=""></div>` : '';
  return pgHead('Тренажёры', 'Опыты и тренировки, где можно пробовать без оценок и без записи в журнал') +
    `<div class="sm-grid">${simsOn().map(([k, t, sub, i, pic]) => `<div class="sm-card" data-d="page" data-v="${k}" role="button" tabindex="0"><span class="sm-art">${art(k, pic)}</span><span class="sm-tx"><b>${ic(i)}${t}</b><small>${sub}</small>
      <span class="sm-act"><button class="btn line" data-d="page" data-v="${k}">${ic('play')} Открыть</button><button class="btn ghost" data-d="simguide" data-v="${k}">${ic('book-open')} Как пользоваться</button></span></span></div>`).join('')}</div>`;
}
// «Как пользоваться» тренажёром: окно с оглавлением слева (sims-guide.js, грузится при первом открытии)
const simGuideBtn = k => `<button class="btn line sg-hb" data-d="simguide" data-v="${k}" title="Как пользоваться тренажёром">${ic('book-open')} Как пользоваться</button>` + (typeof simChBtn === 'function' ? simChBtn(k) : '');
function simGuide(k) {
  fzChunk('simguide').then(ok => {
    if (!ok) return toast('Не удалось открыть руководство: файл программы повреждён. Переустановите программу.', 'bad');
    const x = SIMS.find(s => s[0] === k); modal(`${ic('book-open')} Как пользоваться: ${x ? x[1] : ''}`, simGuideHtml(k));
  });
}
/* шапка страницы: одна панель с правой колонкой (буквой Г, как в работе); заголовок страницы - в шапке */
function fzBar(H) {
  const x0 = PAGE === 'notes' && NOTE && NOTES && NOTES.byId[NOTE], x = x0 && typeof noteEff === 'function' ? noteEff(x0) : x0;
  const lbl = grpTxt(([...NAVG.flatMap(g => g[1]), ...NAVME, ['about', 'О программе'], ['helper', 'Помощник']].find(a => a[0] === PAGE) || [])[1] || '');
  const crumb = (a, t) => `<button class="fz-cr" ${a}>${t}</button>${ic('chevron-right')}`;
  let t = H ? H.t : lbl, sub = H ? H.sub : '', extra = H ? H.extra : '', lead = H && H.lead ? H.lead : '';
  if (SIM_PAGES.includes(PAGE) && !x) { t = crumb('data-d="page" data-v="sims"', 'Тренажёры') + `<span>${t}</span>`; }
  if (x) { t = crumb('data-d="notes"', 'Конспекты') + `<span>${nKind(x).replace('Раздел курса', 'Раздел')}</span>`; sub = ''; }
  return `<header class="fz-tb">${lead}<div class="fz-tbt"><b>${t}</b>${sub ? `<small>${sub}</small>` : ''}</div>${extra ? `<div class="fz-tbx">${extra}</div>` : ''}</header>`;
}
/* правая колонка: всегда свёрнута - значки с подписями; содержимое - по экрану, панели всплывают рядом */
let RPOP = '';
function fzCapTmr() { const run = typeof TMR !== 'undefined' && TMR.end > Date.now(); return `<button class="fz-ctm" data-d="rpop" data-v="tmr" title="Таймер" ${run ? '' : 'hidden'}>${ic('timer')}<span class="rl-tml">${run ? tmrFmt() : ''}</span></button>`; }
function fzRail() {
  if (PAGE === 'about') return ''; // «О программе»: инструменты здесь не нужны
  const b = (attr, i, t, tip) => `<button class="rl-b" ${attr} title="${tip || t}">${ic(i)}<span>${t}</span></button>`;
  const pb = (k, i, t, tip) => b(`data-d="rpop" data-v="${k}"`, i, t, tip);
  const pop = (k, i, t, body, cls = '') => `<div class="rl-pop ${cls}" data-pop="${k}" hidden><div class="rl-ph">${ic(i)}<b>${t}</b><button class="rl-px" data-d="rpop" data-v="${k}" title="Закрыть (Esc)">${ic('x')}</button></div><div class="rl-pb">${body}</div></div>`;
  const calc = `<button class="rl-b${typeof CALC !== 'undefined' && CALC && CALC.on ? ' on' : ''}" data-calc title="Калькулятор (F2)">${ic('calculator')}<span>Калькулятор</span></button>`;
  const x0 = PAGE === 'notes' && NOTE && NOTES && NOTES.byId[NOTE], x = x0 && typeof noteEff === 'function' ? noteEff(x0) : x0, L = [];
  let pops = '';
  if (x) {
    L.push(pb('toc', 'list-checks', 'Содержание', 'Содержание конспекта'));
    pops += pop('toc', 'list-checks', 'Содержание', x.secs.map(s => `<button class="fz-tl l${s.l}" data-d="ntoc" data-v="${s.id}">${esc(s.h)}</button>`).join(''), 'rl-toc');
    if ((x.cheat || []).length) { L.push(pb('cheat', 'sigma', 'Шпаргалка', 'Шпаргалка формул'));
      pops += pop('cheat', 'sigma', 'Шпаргалка', x.cheat.map(c => `<button class="fz-cs" data-d="ntoc" data-v="${c.s}" title="${esc(c.h)}"><span class="tx" data-t="${esc(c.t)}"></span><small>${esc(c.h)}</small></button>`).join(''), 'rl-cheat'); }
    L.push(b(`data-fz="pin" data-v="${x.kind === 'topic' ? x.n : 'lab' + x.n}"`, 'bookmark', 'Закрепить', 'Закрепить прочитанное: три быстрых вопроса'));
  } else if (PAGE === 'tasks' && TK) {
    L.push(b('data-tk="howto"', 'keyboard', 'Формулы', 'Как набирать формулы'));
  } else if (PAGE === 'tasks') {
    L.push(b('data-tk="howto"', 'keyboard', 'Формулы', 'Как набирать формулы')); L.push(b('data-tk="cload"', 'upload', 'Загрузить', 'Загрузить задачи преподавателя'));
    if (typeof tkCustom === 'function' && tkCustom().length) L.push(b('data-tk="cdel"', 'trash-2', 'Удалить', 'Удалить загруженные задачи преподавателя'));
  } else if (PAGE === 'notes') {
    const last = lsGet('fz-last-note', ''); if (last && NOTES && NOTES.byId[last] && (typeof noteShown !== 'function' || noteShown(NOTES.byId[last]))) L.push(b(`data-d="note" data-v="${last}"`, 'book-open', 'Продолжить', 'Продолжить чтение: ' + NOTES.byId[last].title));
  }
  // общее для всех экранов: калькулятор, постоянные, свои заметки (поиск и справочник - в левом меню, не дублируем)
  if (typeof calcHere === 'function' && calcHere()) L.push(calc);
  L.push(pb('fit', 'trending-up', 'График', 'График по точкам: прямая по методу наименьших квадратов'));
  pops += pop('fit', 'trending-up', 'График по точкам', `<p class="rl-hint">Введите пары «x y» - каждую с новой строки. Программа построит точки и прямую y = kx + b по методу наименьших квадратов.</p>
    <textarea class="rl-memo rl-errin" id="fz-fitin" rows="4" placeholder="Например:\n1 2,1\n2 3,9\n3 6,2\n4 7,8" spellcheck="false">${esc(lsGet('fz-fitin', ''))}</textarea>
    <div class="rl-erro" id="fz-fito">${fitHtml(lsGet('fz-fitin', ''))}</div>`, 'rl-errp');
  L.push(pb('err', 'ruler', 'Погрешности', 'Обработка измерений: среднее, погрешности, запись результата'));
  pops += pop('err', 'ruler', 'Погрешности измерений', `<p class="rl-hint">Введите результаты измерений одной величины через пробел или с новой строки - как в лабораторной работе.</p>
    <textarea class="rl-memo rl-errin" id="fz-errin" rows="3" placeholder="Например: 9,78 9,83 9,80 9,85 9,79" spellcheck="false">${esc(lsGet('fz-errin', ''))}</textarea>
    <div class="rl-erro" id="fz-erro">${errHtml(lsGet('fz-errin', ''))}</div>`, 'rl-errp');
  L.push(`<button class="rl-b rl-tmb${TMR.end ? ' run' : ''}" data-d="rpop" data-v="tmr" title="Таймер занятий">${ic('timer')}<span class="rl-tml">${TMR.end ? tmrFmt() : 'Таймер'}</span></button>`);
  pops += pop('tmr', 'timer', 'Таймер', `<div class="rl-tmbig" id="fz-tmbig">${tmrFmt(TMR.end ? 0 : TMR.dur)}</div>
    <div class="rl-tmset">${[5, 10, 15, 25, 45].map(m => `<button class="rl-chip${!TMR.end && TMR.dur === m * 60 ? ' on' : ''}" data-tmr="${m}">${m} мин</button>`).join('')}</div>
    <button class="btn ${TMR.end ? 'line' : 'pri'} rl-tmgo" data-tmr="go">${TMR.end ? ic('pause') + ' Остановить' : ic('play') + ' Запустить'}</button>
    <p class="rl-hint">Например: 25 минут занятий, затем 5 минут отдыха. Когда время выйдет, программа покажет сообщение. Таймер идёт и на других страницах.</p>`);
  L.push(pb('memo', 'notebook-pen', 'Заметки', 'Мои заметки: сохраняются на этом компьютере'));
  pops += pop('memo', 'notebook-pen', 'Мои заметки', `<textarea class="rl-memo" id="fz-memo" placeholder="Запишите здесь что угодно: формулу, вопрос к преподавателю, план на занятие. Сохраняется само." spellcheck="true">${esc(lsGet(memoKey(), ''))}</textarea><small class="rl-note">Хранится только на этом компьютере.</small>`, 'rl-memop');
  return `<aside class="rail fz-rail" aria-label="Инструменты">${L.join('')}<span class="rl-sp"></span></aside><div class="rl-pops">${pops}</div>`;
}
/* обработка измерений по методике лабораторных: среднее, абсолютные отклонения, средняя абсолютная, относительная */
const errNums = t => (String(t || '').match(/[-−]?\d+(?:[.,]\d+)?(?:\s*[eе]\s*[-−]?\d+)?/g) || []).map(x => +x.replace(/\s/g, '').replace(',', '.').replace('−', '-').replace(/е/, 'e')).filter(isFinite);
const errFmt = v => { if (!isFinite(v)) return '-'; const a = Math.abs(v); const d = a === 0 ? 2 : Math.max(0, Math.min(6, 2 - Math.floor(Math.log10(a)))); return v.toFixed(d).replace('.', ','); };
function errHtml(t) {
  const x = errNums(t), n = x.length;
  if (n < 2) return `<p class="rl-hint">${n ? 'Нужно хотя бы два измерения.' : 'Здесь появятся среднее значение, погрешности и запись результата.'}</p>`;
  const m = x.reduce((a, b) => a + b, 0) / n, dx = x.map(v => Math.abs(v - m)), da = dx.reduce((a, b) => a + b, 0) / n, e = m ? da / Math.abs(m) * 100 : NaN;
  // погрешность - две значащие цифры, среднее - до того же разряда
  const dec = da > 0 ? Math.max(0, Math.min(8, 1 - Math.floor(Math.log10(da)))) : null, f = v => dec == null ? errFmt(v) : v.toFixed(dec).replace('.', ',');
  return `<div class="rl-erk"><span>Измерений</span><b>${n}</b></div><div class="rl-erk"><span>Среднее значение</span><b>${f(m)}</b></div>
    <div class="rl-erk"><span>Средняя абсолютная погрешность</span><b>${f(da)}</b></div><div class="rl-erk"><span>Относительная погрешность</span><b>${isFinite(e) ? e.toFixed(e < 10 ? 1 : 0).replace('.', ',') + ' %' : '-'}</b></div>
    <div class="rl-erres">x = ${f(m)} ± ${f(da)}</div>
    <h4>Отклонения от среднего</h4><div class="rl-erdx">${x.map((v, i) => `<span><i>${i + 1}</i>${f(dx[i])}</span>`).join('')}</div>`;
}
document.addEventListener('input', e => { if (e.target && e.target.id === 'fz-errin') { lsSet('fz-errin', e.target.value); const o = $('#fz-erro'); if (o) o.innerHTML = errHtml(e.target.value); } });
/* график по точкам: МНК, y = kx + b, погрешности k и b, коэффициент корреляции, рисунок */
function fitHtml(t) {
  const P = String(t || '').split(/\n+/).map(l => (l.replace(/(\d),(\d)/g, '$1.$2').match(/-?\d+(?:\.\d+)?(?:e-?\d+)?/gi) || []).map(Number)).filter(r => r.length >= 2 && r.every(isFinite)).map(r => [r[0], r[1]]);
  const n = P.length; if (n < 2) return '<p class="rl-hint">Нужно хотя бы две точки.</p>';
  const mx = P.reduce((a, p) => a + p[0], 0) / n, my = P.reduce((a, p) => a + p[1], 0) / n;
  const sxx = P.reduce((a, p) => a + (p[0] - mx) ** 2, 0), sxy = P.reduce((a, p) => a + (p[0] - mx) * (p[1] - my), 0), syy = P.reduce((a, p) => a + (p[1] - my) ** 2, 0);
  if (!sxx) return '<p class="rl-hint">Все x одинаковые - прямую не построить.</p>';
  const k = sxy / sxx, b = my - k * mx, r = syy ? sxy / Math.sqrt(sxx * syy) : 1;
  const s2 = n > 2 ? P.reduce((a, p) => a + (p[1] - k * p[0] - b) ** 2, 0) / (n - 2) : 0, dk = Math.sqrt(s2 / sxx), db = Math.sqrt(s2 * (1 / n + mx * mx / sxx));
  const xs = P.map(p => p[0]), ys = P.map(p => p[1]).concat([k * Math.min(...xs) + b, k * Math.max(...xs) + b]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), W = 300, H = 170, m = 14;
  const X = x => m + (x - x0) / ((x1 - x0) || 1) * (W - 2 * m), Y = y => H - m - (y - y0) / ((y1 - y0) || 1) * (H - 2 * m);
  const svg = `<svg class="rl-fitsvg" viewBox="0 0 ${W} ${H}"><line x1="${m}" y1="${H - m}" x2="${W - m}" y2="${H - m}" class="ax"/><line x1="${m}" y1="${m}" x2="${m}" y2="${H - m}" class="ax"/>
    <line x1="${X(x0)}" y1="${Y(k * x0 + b)}" x2="${X(x1)}" y2="${Y(k * x1 + b)}" class="ln"/>${P.map(p => `<circle cx="${X(p[0])}" cy="${Y(p[1])}" r="4" class="pt"/>`).join('')}</svg>`;
  const f = errFmt;
  return `${svg}<div class="rl-erres">y = ${f(k)}·x ${b < 0 ? '−' : '+'} ${f(Math.abs(b))}</div>
    <div class="rl-erk"><span>Наклон k</span><b>${f(k)}${n > 2 ? ' ± ' + f(dk) : ''}</b></div><div class="rl-erk"><span>Сдвиг b</span><b>${f(b)}${n > 2 ? ' ± ' + f(db) : ''}</b></div>
    <div class="rl-erk"><span>Точек</span><b>${n}</b></div><div class="rl-erk"><span>Коэффициент корреляции r</span><b>${r.toFixed(4).replace('.', ',')}</b></div>`;
}
document.addEventListener('input', e => { if (e.target && e.target.id === 'fz-fitin') { lsSet('fz-fitin', e.target.value); const o = $('#fz-fito'); if (o) o.innerHTML = fitHtml(e.target.value); } });
/* таймер занятий: идёт на всех страницах, по окончании - сообщение */
const TMR = { dur: 25 * 60, end: 0, iv: 0 };
const tmrFmt = (sec) => { const s = sec != null && !TMR.end ? sec : Math.max(0, Math.round((TMR.end - Date.now()) / 1000)); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };
function tmrTick() {
  if (TMR.end && Date.now() >= TMR.end) { TMR.end = 0; clearInterval(TMR.iv); TMR.iv = 0; toast(`${ic('timer')} Время вышло: ${TMR.dur / 60} мин`); if (typeof render === 'function' && SCREEN === 'labs') render(); return; }
  document.querySelectorAll('.rl-tml').forEach(el => { el.textContent = TMR.end ? tmrFmt() : 'Таймер'; });
  document.querySelectorAll('.fz-ctm').forEach(el => { el.hidden = !TMR.end; }); fzCapW();
  const big = $('#fz-tmbig'); if (big) big.textContent = tmrFmt(TMR.end ? null : TMR.dur);
}
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-tmr]'); if (!b) return;
  const v = b.dataset.tmr;
  if (v === 'go') { if (TMR.end) { TMR.end = 0; clearInterval(TMR.iv); TMR.iv = 0; } else { TMR.end = Date.now() + TMR.dur * 1000; TMR.iv = setInterval(tmrTick, 1000); } }
  else if (!TMR.end) TMR.dur = +v * 60;
  render();
});
const memoKey = () => 'fz-memo:' + (PROFILE && PROFILE.fio ? PROFILE.fio : '');
document.addEventListener('input', e => { if (e.target && e.target.id === 'fz-memo') lsSet(memoKey(), e.target.value); });
function fzCapW() { const c = document.querySelector('.fz-cap'); if (c) document.body.style.setProperty('--capw', c.offsetWidth + 'px'); }
function fzActs() {
  const box = document.querySelector('.fz-acts'), dock = document.querySelector('.fz-page .fz-dock'); if (!box) return;
  box.innerHTML = ''; box.hidden = !dock; if (!dock) return;
  const keep = typeof coreOn === 'function' && coreOn() && !document.querySelector('.fz-app.tch'); if (keep) box.hidden = true;
  const hdr = document.querySelector('header.fz-tb');
  dock.querySelectorAll('button').forEach(b => {
    const t = b.textContent.replace(/\s+/g, ' ').trim();
    if (b.dataset.tk === 'back' && hdr) { b.className = 'fz-back'; b.title = t; b.innerHTML = ic('chevron-left') + `<span>${esc(t)}</span>`; hdr.prepend(b); return; }
    if (keep) return;   // «Ядро»: кнопки задачи - с подписями под листом (как в концепте), не значками в верхней строке
    const i = b.querySelector('.ic'); b.dataset.tip = t; b.setAttribute('aria-label', t);
    b.className = 'fz-ab' + (/\bbtn\b/.test(b.className) && !/\b(line|ghost)\b/.test(b.className) ? ' pri' : '');
    b.innerHTML = i ? i.outerHTML : ic('check'); box.appendChild(b);
  });
  if (keep) { dock.classList.add('cx-dockin'); return; }
  dock.remove();
}
function fzRailAfter() {
  fzActs();
  // 2.22 (п. 69, 77): инструменты с подписями - в верхней строке, в одной капсуле с темой и пользователем; правой плавающей панели нет
  const cap = document.querySelector('.fz-cap'), rail = document.querySelector('.fz-right > .fz-rail'), acts = document.querySelector('.fz-right > .fz-acts');
  if (cap && rail) { cap.prepend(rail); if (acts) rail.after(acts); document.body.classList.add('fz-topbar');
    const pops = document.querySelector('.fz-right > .rl-pops'), right = document.querySelector('.fz-right'); if (pops && right) right.after(pops); }   // всплывающие панели - вне скрытой колонки
  fzCapW();
  document.querySelectorAll('.fz-right > .fz-rail .rl-b[title]').forEach(b => { const l = b.querySelector('span'); b.dataset.tip = (l && l.textContent.trim() && !b.classList.contains('rl-tmb') ? l.textContent.trim() : b.title.replace(/ \(.*\)$/, '')); b.setAttribute('aria-label', b.title); b.removeAttribute('title'); });
  const box = $('.rl-pops'); if (!box) return;
  if (box.querySelector('.rl-cheat') && typeof texRender === 'function') texRender(box);
  if (RPOP) rpop(RPOP, true); else document.body.classList.remove('rpop-on');
}
function rpop(k, force) {
  const box = $('.rl-pops'); if (!box) return;
  const el = k && box.querySelector(`[data-pop="${k}"]`), open = el && (force || el.hidden);
  box.querySelectorAll('.rl-pop').forEach(p => { p.hidden = true; });
  document.querySelectorAll('.fz-rail .rl-b[data-d="rpop"]').forEach(b => b.classList.remove('on'));
  RPOP = open ? k : ''; document.body.classList.toggle('rpop-on', !!open);
  if (!open) return;
  el.hidden = false; const b = $(`.fz-rail .rl-b[data-d="rpop"][data-v="${k}"]`); if (b) b.classList.add('on');
  const cur = el.querySelector('.fz-tl.on'); if (cur) cur.scrollIntoView({ block: 'nearest' });
  const ta = el.querySelector('textarea'); if (ta && !force) { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); }
}
document.addEventListener('click', e => {
  const t = e.target.closest ? e.target : null; if (!t || !RPOP) return;
  if (t.closest('[data-d="rpop"]') || t.closest('.rl-pop')) return;
  rpop('');
});
document.addEventListener('keydown', e => { if (e.key === 'Escape' && RPOP) { rpop(''); e.stopPropagation(); } }, true);
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-d="rpop"]'); if (b) { e.stopPropagation(); rpop(b.dataset.v); } }, true);
/* свёрнутое меню раскрывается при наведении: с задержкой (чтобы не выскакивало, когда курсор просто проходит мимо),
   поверх страницы - страница не сдвигается; уводим курсор - через мгновение снова сворачивается */
let PEEKT = 0;
// «Ядро»: меню сверху не раскрывается при наведении
const fzPeek = (a, on) => { if (!a || !a.isConnected || (typeof coreOn === 'function' && coreOn())) return; a.classList.toggle('peek', on); a.classList.toggle('mini', !on); };
document.addEventListener('mouseover', e => {
  const n = e.target.closest && e.target.closest('.fz-app > .fz-nav'), p = document.querySelector('.fz-app.peek');
  if (n && n.parentElement.classList.contains('mini')) { clearTimeout(PEEKT); const a = n.parentElement; PEEKT = setTimeout(() => { if (n.matches(':hover')) fzPeek(a, true); }, 280); }
  else if (n && p) clearTimeout(PEEKT);
  else if (!n) { clearTimeout(PEEKT); if (p) PEEKT = setTimeout(() => { if (!p.querySelector('.fz-nav:hover') && !p.querySelector('.fz-me.open')) fzPeek(p, false); }, 380); }
});
document.documentElement.addEventListener('mouseleave', () => { clearTimeout(PEEKT); const p = document.querySelector('.fz-app.peek'); if (p) PEEKT = setTimeout(() => fzPeek(p, false), 380); });
const fzNav = () => { NAVMINI = !NAVMINI; lsSet('fz-nav-mini', NAVMINI ? '1' : '0'); const a = $('.fz-app'); if (a) render(); };
document.addEventListener('keydown', e => {   // Enter на главной - продолжить работу
  if (e.key !== 'Enter' || e.defaultPrevented || e.repeat || SCREEN !== 'labs' || PAGE !== 'main' || !PROFILE || e.ctrlKey || e.altKey || UMENU) return;
  if ((typeof introOpen === 'function' && introOpen()) || document.querySelector('#fz-sr:not([hidden])')) return;
  const t = e.target.tagName || ''; if (t === 'INPUT' || t === 'TEXTAREA' || t === 'BUTTON' || t === 'A' || t === 'SELECT') return;
  if (!$('#modal').hidden || ($('#ask') && !$('#ask').hidden)) return;
  const b = $('[data-go]'); if (b) { e.preventDefault(); b.click(); }
});
document.addEventListener('keydown', e => {
  if (SCREEN !== 'labs' || !PROFILE || !(e.ctrlKey || e.metaKey) || e.altKey) return;
  if (e.code === 'KeyB') { e.preventDefault(); fzNav(); }
});
let PGH = null;   // заголовок текущей страницы - уходит в шапку
const pgHead = (t, sub = '', extra = '') => { const h = `<div class="fz-ph"><div><h1>${t}</h1>${sub ? `<p>${sub}</p>` : ''}</div>${extra}</div>`; PGH = { t, sub, extra, h }; return h; };
/* тема тестов, к которой относится работа (для выбора следующей работы по слабым темам) */
const LAB_TOPIC = { 1: 1, 2: 1, 3: 4, 4: 2, 5: 2, 6: 3, 7: 3, 8: 3, 9: 9, 10: 9, 11: 9, 12: 9, 13: 9, 14: 9 };
function fzWeakTopics() {   // слабость темы по тестам: ошибки самопроверки и баллы экзаменов; пусто, если тестов не было
  if (typeof BANK === 'undefined' || !BANK) return {};
  const T = tsLoad(), ex = T.att.filter(a => a.kind === 'exam'), W = {};
  bankTopicsOn().forEach(tp => { const q = bankTopic(tp.id), wrong = q.filter(x => T.self[x.id] === 0).length, b = ex.filter(a => a.topic === tp.id).reduce((m, a) => Math.max(m, a.score), -1);
    const k = wrong * 3 + (b >= 0 && b < 70 ? (100 - b) / 10 : 0); if (k > 0) W[tp.id] = { k, title: tp.title }; });
  return W;
}
let FZWHY = '';   // почему предложена эта работа (подпись на главной)
function fzNext() {   // продолжить: начатая и не защищённая работа; иначе - не начатая по самой слабой теме тестов, иначе - первая не начатая
  FZWHY = '';
  const st = labNums().map(n => [n, labState(n, PROFILE.id)]);
  const cont = st.filter(([, S]) => S && (S.max || 0) > 0 && !S.done).sort((a, b) => (b[1].max || 0) - (a[1].max || 0))[0];
  if (cont) return cont[0];
  const free = st.filter(([, S]) => !S || !(S.max || S.done)).map(x => x[0]); if (!free.length) return 0;
  const W = fzWeakTopics(), best = free.filter(n => W[LAB_TOPIC[n]]).sort((a, b) => W[LAB_TOPIC[b]].k - W[LAB_TOPIC[a]].k)[0];
  if (best) { FZWHY = `По тестам тема «${W[LAB_TOPIC[best]].title}» - слабая: работа поможет её подтянуть.`; return best; }
  return free[0];
}
function pgMain() {
  const name = PROFILE.fio.split(/\s+/).slice(1).join(' ') || PROFILE.fio;
  return pgHead(`Здравствуйте, ${esc(name)}!`, `${esc(PROFILE.group ? PROFILE.group + ' ' + grpW('n') + ' · ' : '')}${new Date().toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' })}`,
    '') + `<div class="fz-hero">${fzNowHtml()}</div>`;
}
// лабораторные: все 14 работ компактными плитками на одном экране; справа - выбранная работа крупно
// (наведение показывает работу справа, щелчок открывает её сразу)
function labInfo(n) {
  const L = LABS[n], S = PROFILE ? labState(n, PROFILE.id) : null, N = L.steps.length, at = S ? Math.min((S.max || 0) + (S.done ? 1 : 0), N) : 0;
  const st = !S || !(S.max || S.done) ? 'Не начата' : S.done ? 'Защищена' : `Шаг ${(S.max || 0) + 1} из ${N}: ${L.steps[Math.min(S.max || 0, N - 1)][1].toLowerCase()}`;
  return { L, S, N, at, st, k: S && S.done ? 'done' : S && (S.max || 0) > 0 ? 'go' : '' };
}
function labSelHtml(n) {
  const x = labInfo(n); let res = ''; if (x.S && x.S.done) { try { res = withLabState(n, x.S, () => x.L.result()); } catch (e) { res = ''; } }
  return `<span class="fz-lsc"><img src="${cover(n)}" alt="" onerror="this.parentNode.classList.add('nocov')"><span class="fz-sec">${LAB_SEC[n]}</span></span>
    <div class="fz-lsb"><span class="fz-n">Лабораторная работа № ${labNo(n)}</span><h2>${esc(labTitle(n))}</h2>
    <p class="fz-lsa">${esc(labAim(n))}</p>
    <div class="fz-lss ${x.k}"><span>${esc(x.st)}</span><span class="fz-bar"><i style="width:${Math.round(x.at / x.N * 100)}%"></i></span></div>${res ? `<p class="fz-lres">${esc(res)}</p>` : ''}
    <div class="fz-lsx"><button class="btn cta big" data-d="lab" data-v="${n}">${ic(x.k === 'done' ? 'rotate-ccw' : 'play')} ${x.k === 'done' ? 'Открыть' : x.k === 'go' ? 'Продолжить' : 'Начать'}</button><button class="btn line big" data-d="note" data-v="l${n}">${ic('notebook-pen')} Конспект</button>${x.at > 0 && typeof hpBtn === 'function' ? hpBtn(`Потренируй меня к защите ЛР ${labNo(n)}`, `Подготовка к защите ЛР ${labNo(n)}`, 'К защите') : ''}</div></div>`;
}
let LSEL = 0;
function pgLabs() {
  const ns = labNums(); if (!ns.includes(LSEL)) LSEL = ns.find(n => labInfo(n).k === 'go') || ns.find(n => !labInfo(n).k) || ns[0];
  const done = ns.filter(n => labInfo(n).k === 'done').length;
  const tiles = ns.map(n => { const x = labInfo(n);
    return `<button class="fz-lt ${x.k}${n === LSEL ? ' sel' : ''}" data-d="lab" data-v="${n}" data-lsel="${n}" title="${esc(labTitle(n))}">
      <span class="fz-ltc"><img src="${cover(n)}" alt="" loading="lazy" onerror="this.parentNode.classList.add('nocov')">${x.k === 'done' ? `<span class="fz-ok">${ic('circle-check')}</span>` : ''}</span>
      <span class="fz-ltb"><span class="fz-n">ЛР ${labNo(n)}</span><b>${esc(labTitle(n).replace(/\.+$/, ''))}</b><span class="fz-bar"><i style="width:${Math.round(x.at / x.N * 100)}%"></i></span></span></button>`; }).join('');
  return pgHead('Лабораторные работы', `Защищено ${done} из ${ns.length}`) +
    `<div class="fz-labsx"><div class="fz-ltg">${tiles}</div><aside class="fz-lsel" id="fz-lsel">${labSelHtml(LSEL)}</aside></div>`;
}
document.addEventListener('mouseover', e => {
  const t = e.target.closest && e.target.closest('[data-lsel]'); if (!t) return; const n = +t.dataset.lsel; if (n === LSEL) return;
  LSEL = n; const a = document.getElementById('fz-lsel'); if (a) { a.innerHTML = labSelHtml(n); a.classList.remove('fz-swap'); void a.offsetWidth; a.classList.add('fz-swap'); }
  document.querySelectorAll('.fz-lt.sel').forEach(x => x.classList.remove('sel')); t.classList.add('sel');
  if (typeof coreOn === 'function' && coreOn() && typeof CORE_FX !== 'undefined') CORE_FX.scene(coreSceneFor());   // «Ядро»: сцена - по теме выбранной работы
});
/* «Тесты» - таблица (2.23, TODO п. 95): строка на тему - решено, лучший экзамен, попытки, действия */
function pgTests() {
  const P = testsHome(true); if (typeof P === 'string') return pgHead('Тесты и экзамены', '') + P;
  const T = tsLoad(), best = t => T.att.filter(a => a.topic === t).reduce((m, a) => (m && m.score >= a.score ? m : a), null);
  const rows = bankTopicsOn().map(tp => { const t = tp.id, q = bankTopic(t), solved = q.filter(x => T.self[x.id] === 1).length, wrong = q.filter(x => T.self[x.id] === 0).length, b = best(t), lock = typeof examLock === 'function' && examLock(t);
    return `<tr class="fz-topic"><td class="fz-ttn"><span class="fz-tn">${tp.no}</span></td>
      <td class="fz-ttt"><button class="fz-ttl" data-d="note" data-v="t${t}" title="Открыть конспект темы">${esc(tp.title)}</button></td>
      <td class="fz-ttp"><span class="n">${solved}<small> из ${q.length}</small></span><span class="fz-bar"><i style="width:${Math.round(solved / Math.max(1, q.length) * 100)}%"></i></span></td>
      <td class="fz-ttb">${b ? `<span class="fz-best g${b.grade}" title="Лучший экзамен">${b.score} · «${b.grade}»</span>` : '<span class="mute">—</span>'}</td>
      <td class="fz-tta"><button class="btn line" data-fz="self" data-v="${t}" title="Самопроверка с разбором, без времени">${ic('book-open')} Самопроверка</button>${wrong ? `<button class="btn ghost fz-ib fz-wr" data-fz="selfw" data-v="${t}" title="Повторить ошибки темы">${ic('rotate-ccw')}<small>${wrong}</small></button>` : ''}
        ${(xt => `<button class="btn line fz-xb ${lock ? 'off' : ''}" data-fz="exam" data-v="${t}" title="${esc(xt.title)}">${ic('timer')} Экзамен${xt.h}</button>`)(typeof examBtnTag === 'function' ? examBtnTag(t) : { h: '', title: '' })}</td></tr>`; }).join('');
  return pgHead('Тесты и экзамены') +
    `<div class="fz-testsx"><div class="fz-ttw"><table class="fz-ttab"><thead><tr><th></th><th>Тема <small>(нажмите - конспект)</small></th><th>Решено</th><th>Экзамен</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>
    <aside class="fz-tside">${P.head}${P.study}</aside></div>`;
}
let RTAB = 'lab';
function pgResults() {
  const h = resultsHtml('data-d'), i = h.indexOf('<p class="fz-h">Экзамены</p>'), labs = h.slice(0, i).replace('<p class="fz-h">Лабораторные работы</p>', ''), exams = h.slice(i).replace('<p class="fz-h">Экзамены</p>', '');
  const nEx = tsLoad().att.filter(a => a.kind === 'exam').length, nDone = labNums().filter(n => { const S = labState(n, PROFILE.id); return S && S.done; }).length;
  const tb = (k, t, c) => `<button class="${RTAB === k ? 'on' : ''}" data-d="rtab" data-v="${k}">${t} <small>${c}</small></button>`;
  return pgHead('Мои результаты', '', `<div class="fz-pt">${tb('lab', 'Лабораторные работы', `${nDone}/${labNums().length}`)}${tb('ex', 'Экзамены', nEx)}</div>`) +
    (RTAB === 'ex' ? `<div class="fz-resx">${resChart()}<div class="fz-resl">${exams}</div></div>` : `<div class="fz-resx fz-resl1">${resSplit(labs)}</div>`);
}
// список работ - двумя столбцами (ЛР 1-7 | ЛР 8-14), а не одной длинной таблицей на всю ширину
function resSplit(h) {
  const i = h.indexOf('<tr><td>'), j = h.lastIndexOf('</table>'); if (i < 0 || j < 0) return h;
  const head = h.slice(h.indexOf('<tr>'), i).replace('<th>Результат</th>', ''), k0 = h.slice(i, j).split('</tr>').filter(x => x.trim()).map(x => x + '</tr>');
  // результат - мелкой строкой под названием, без отдельного (чаще пустого) столбца
  const rows = k0.map(r => r.replace(/<td title="([^"]*)">([^<]*)<\/td><td>([^<]*)<\/td><td>([^<]*)<\/td>/, (m, t, n, st, res) => `<td title="${t}">${n}${res ? `<small class="fz-rres">${res}</small>` : ''}</td><td>${st}</td>`)), k = Math.ceil(rows.length / 2);
  const t = r => `<div class="fz-tbl"><table>${head}${r.join('')}</table></div>`;
  return `<div class="fz-res2">${t(rows.slice(0, k))}${t(rows.slice(k))}</div>`;
}
const pgAbout = () => aboutHtml('data-d');
let PTAB = 'sum';
function pgProfile() {
  const p = PROFILE, T = tsLoad(), ex = T.att.filter(a => a.kind === 'exam'), nl = labNums().length;
  const st = labNums().map(n => [n, labState(n, p.id)]), done = st.filter(([, S]) => S && S.done).length, started = st.filter(([, S]) => S && (S.max || S.done)).length;
  const solved = Object.values(T.self).filter(v => v === 1).length, wrong = Object.values(T.self).filter(v => v === 0).length, total = BANK ? BANK.q.filter(q => !q.broken).length : 900;
  const avg = ex.length ? Math.round(ex.reduce((s, a) => s + a.score, 0) / ex.length) : null, best = ex.length ? ex.reduce((m, a) => (a.score > m.score ? a : m)) : null;
  const topics = BANK ? bankTopicsOn().map(tp => { const q = bankTopic(tp.id), ok = q.filter(x => T.self[x.id] === 1).length, b = ex.filter(a => a.topic === tp.id).sort((x, y) => y.score - x.score)[0];
    return `<div class="fz-ptop"><span class="fz-tn">${tp.no}</span><div><b>${esc(tp.title)}</b><span class="fz-bar"><i style="width:${q.length ? Math.round(ok / q.length * 100) : 0}%"></i></span></div><small>${ok} / ${q.length}</small>${b ? `<span class="fz-best g${b.grade}">${b.score}</span>` : '<span class="fz-best none">—</span>'}</div>`; }).join('') : '';
  const labs = st.map(([n, S]) => `<button class="fz-plab ${S && S.done ? 'done' : S && (S.max || 0) > 0 ? 'go' : ''}" data-d="lab" data-v="${n}" title="${esc(labTitle(n))} - ${S && S.done ? 'защищена' : S && (S.max || 0) > 0 ? 'в работе' : 'не начата'}"><b>${n}</b></button>`).join('');
  const last = ex.slice(0, 5).map(a => `<div class="fz-pact">${ic('graduation-cap')}<div><b>${esc(topicName(a.topic))}</b><small>${new Date(a.date).toLocaleString('ru-RU', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}</small></div><span class="fz-best g${a.grade}">${a.score} · «${a.grade}»</span></div>`).join('');
  const tb = (k, t, i) => `<button class="${PTAB === k ? 'on' : ''}" data-d="ptab" data-v="${k}">${ic(i)} ${t}</button>`;
  const head = `<div class="fz-ph fz-phx"><div><h1>Профиль</h1></div><div class="fz-pt">${tb('sum', 'Успехи', 'chart-column')}${tb('set', 'Настройки', 'settings')}</div></div>`;
  if (PTAB === 'set') return head + `<div class="fz-pcards fz-pcx"><div class="fz-pccol"><section class="fz-tile"><h2>${ic('user-pen')} Данные</h2><div class="fz-form"><label class="field">ФИО<input id="pf-fio" value="${esc(p.fio)}" autocomplete="off"></label>
      ${(g => `${g ? '<div class="fz-pw2">' : ''}<label class="field">${grpW('n', 1)}<input id="pf-group" value="${esc(p.group || '')}" autocomplete="off"></label>${g ? g + '</div>' : ''}`)(crsGradeSel('pf-grade', profGrade(p)))}${CRS_GR[orgP().kind] ? `<p class="mute small">Программа: ${esc(crsBase().title || '')}</p>` : ''}<div class="fz-frow"><button class="btn" data-d="pf-save">${ic('circle-check')} Сохранить</button><button class="btn line" data-d="home">${ic('log-out')} Выйти</button></div></div></section></div><div class="fz-pccol"><section class="fz-tile"><h2>${ic('key-round')} Пароль</h2><div class="fz-form"><label class="field">Текущий пароль<input type="password" id="pf-old" autocomplete="current-password"></label>
      <label class="field">Новый пароль<input type="password" id="pf-n1" autocomplete="new-password"></label><label class="field">Ещё раз<input type="password" id="pf-n2" autocomplete="new-password"></label>
      <button class="btn" data-d="pf-pw">${ic('lock')} Сменить пароль</button><p class="fz-msg" id="pf-msg"></p></div></section></div><div class="fz-pccol"><section class="fz-tile"><h2>${ic('message-circle')} Помощник и экран</h2>
      <label class="fz-eula-ok"><input type="checkbox" id="pf-hp" ${hpHints() ? 'checked' : ''}><span>Подсказки по месту: буква в формуле, «Объяснить», «Почему?»</span></label>
      <label class="fz-eula-ok"><input type="checkbox" id="pf-lite" ${fzLite() ? 'checked' : ''}><span>Лёгкий режим: без анимаций${fzWeak() ? ' (включён сам: компьютер слабый)' : ''}</span></label>
      <label class="fz-eula-ok"><input type="checkbox" id="pf-big" ${/^[12]$/.test(lsGet('fz-big', '')) ? 'checked' : ''}><span>Крупный текст: конспекты, вопросы, задачи, Помощник</span></label>
      <label class="fz-eula-ok"><input type="checkbox" id="pf-hc" ${lsGet('fz-hc', '') === '1' ? 'checked' : ''}><span>Контраст для проектора: темнее текст, чётче рамки</span></label></section>
    <section class="fz-tile fz-dangert"><h2>${ic('trash-2')} Удаление учётной записи</h2><p>Вместе со всеми работами и результатами. Понадобится пароль.</p>
      <div class="fz-form"><button class="btn fz-danger" data-d="acc-del" data-v="${p.id}">${ic('trash-2')} Удалить учётную запись</button></div></section></div></div>`;
  return head + `<div class="fz-prof fz-profx"><div class="fz-ptop2"><section class="fz-tile fz-pid">${ava(p.fio, 'big')}<div><h2>${esc(p.fio)}</h2>${p.group ? `<p>${esc(p.group)} ${grpW('n')}</p>` : ''}</div></section>
    <div class="fz-pstats">
      <div class="fz-pst" title="Лабораторных работ защищено${started > done ? `, ещё ${started - done} в работе` : ''}">${ic('flask-conical')}<b>${done}<small> / ${nl}</small></b><span>защищено</span></div>
      <div class="fz-pst" title="Вопросов тестов решено верно">${ic('circle-check')}<b>${solved}<small> / ${total}</small></b><span>решено</span></div>
      <div class="fz-pst" title="Вопросов с ошибками — на повторение">${ic('rotate-ccw')}<b>${wrong}</b><span>повторить</span></div>
      <div class="fz-pst" title="${avg == null ? 'Экзамены ещё не сдавались' : `Средний балл экзаменов (${ex.length})${best ? `, лучший — ${best.score}` : ''}`}">${ic('award')}<b>${avg == null ? '—' : avg}</b><span>ср. балл</span></div>
    </div></div>
    <div class="fz-pgrid">
      <section class="fz-tile fz-pwide"><h2>${ic('chart-column')} Темы курса</h2><div class="fz-ptops">${topics}</div></section>
      <div class="fz-pcol">
        <section class="fz-tile"><h2>${ic('flask-conical')} Лабораторные работы</h2><div class="fz-plabs">${labs}</div></section>
        <section class="fz-tile"><h2>${ic('history')} Последние экзамены</h2>${last || '<p>Экзамены ещё не сдавались.</p>'}</section>
      </div>
    </div></div>`;
}
const pfMsg = t => { const m = $('#pf-msg'); if (m) m.textContent = t; };
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-d]'); if (!b || !PROFILE) return; const d = b.dataset;
  switch (d.d) {
    case 'umenu': fzUmenu(!UMENU); break;
    case 'ptab': PTAB = d.v; render(); break;
    case 'rtab': RTAB = d.v; render(); break;
    case 'simguide': simGuide(d.v); break;
    case 'page': UMENU = false; PAGE = d.v; NOTE = ''; if (d.v === 'tasks') TK = ''; SCREEN = 'labs'; render(); ui.main.scrollTop = 0; break;
    case 'brand': PAGE = 'main'; NOTE = ''; SCREEN = 'labs'; render(); ui.main.scrollTop = 0; break;
    case 'navmini': fzNav(); break;
    case 'pf-save': { const fio = $('#pf-fio').value.trim(), group = $('#pf-group').value.trim();
      if (fio.split(/\s+/).length < 2) { toast('Впиши фамилию и инициалы.', 'bad'); break; }
      const list = profiles(), p = list.find(x => x.id === PROFILE.id); p.fio = fio; p.group = group; const gr = crsGradeOf('pf-grade'); if (gr) p.grade = gr; store.set(PKEY, list); PROFILE = p; render(); toast('Сохранено'); break; }
    case 'pf-pw': { if (!acctCheck(PROFILE, $('#pf-old').value)) { pfMsg('Текущий пароль неверный.'); break; } const a = $('#pf-n1').value;
      if (a.length < 4) { pfMsg('Новый пароль — не короче 4 символов.'); break; } if (a !== $('#pf-n2').value) { pfMsg('Пароли не совпадают.'); break; }
      PROFILE = acctSetPw(PROFILE.id, a); render(); toast('Пароль изменён'); break; }
  }
});
function openLab(n) {
  LAB = n; const L = curLab(); L.setKey(L.key(PROFILE.id));
  const S = L.load(); ensureMeta(S); L.save(); if (n === 3) l3Reset();
  AQ = 0; CQI = 0; SCREEN = 'work'; PAGE = 'labs'; render(); ui.main.scrollTop = 0;
}

/* ---------- общие экраны ЛР 1 и ЛР 2 ---------- */
let CQI = 0;   // текущий вопрос защиты (по одному)
function gTop(S, L) {
  const fin = L.steps[S.max][0] === 'report';
  return `<header class="tb">
    <div class="tb-brand"><button class="tb-ic" data-d="labs" title="К списку работ">${ic('chevron-left')}</button>${LOGO}<b>ЛР ${labNo(L.no)}<small>${esc(L.short)}</small></b></div>
    <nav class="tb-steps${L.steps.length > 7 || L.steps.map(x => x[1]).join('').length > 58 ? ' many' : ''}">${L.steps.map(([, t], i) => { const ok = i < S.max || (i === S.max && fin && S.done), on = i === S.step;
      return `<button data-${L.act}="go" data-v="${i}" class="${on ? 'on' : ''}${ok ? ' ok' : ''}" ${i > S.max ? 'disabled' : ''}><i>${ok && !on ? '✓' : i + 1}</i><span>${t}</span></button>`; }).join('<s></s>')}</nav>
    ${gMe(S.fio || PROFILE.fio)}</header>${gRail({ calc: L.steps[S.step][0] === 'proc' })}`;
}
/* правая панель инструментов работы: одна панель с верхней полосой (буквой Г), без разделителей */
function gRail(o = {}) {
  const b = (attr, i, t, tip) => `<button class="rl-b" ${attr} title="${tip || t}">${ic(i)}<span>${t}</span></button>`;
  const calcOn = typeof CALC !== 'undefined' && CALC && CALC.on;
  return `<aside class="rail" aria-label="Инструменты">
    ${o.calc ? `<button class="rl-b${calcOn ? ' on' : ''}" data-calc title="Калькулятор (F2)">${ic('calculator')}<span>Калькулятор</span></button>` : ''}
    ${b('data-d="lnote"', 'notebook-pen', 'Конспект', 'Конспект работы рядом с установкой')}
    ${b('data-d="hod"', 'clipboard-list', 'Ход работы', 'Ход работы (H)')}
    ${b(`data-d="${o.help || 'theory'}"`, 'book-open', 'Теория', o.help ? 'Подсказка (F1)' : 'Теория и установка')}
    ${b('data-d="save"', 'file-text', 'Сохранить', 'Сохранить файл работы (Ctrl+S)')}
    ${o.sound != null ? b('data-d="sound"', o.sound ? 'volume-2' : 'volume-x', 'Звук') : ''}
    ${typeof netHelpBtn === 'function' ? netHelpBtn() : ''}
    <span class="rl-sp"></span></aside>`;
}
const hpRailBtn = () => `<button class="rl-b rl-hp" data-hpbtn title="Помощник (Ctrl+Пробел)"><img src="img/hp/mascot.webp" alt="" draggable="false"><span>Помощник</span></button>`;
/* аватар в правом верхнем углу: меню с темой и выходом к списку работ */
function gMe(fio) {
  return `<div class="tb-me"><button class="tb-meb" data-d="tbum" title="${esc(fio)}" aria-haspopup="true">${ava(fio)}</button>
    <div class="tb-um" hidden><div class="tb-umh">${ava(fio)}<b>${esc(fio)}</b></div>
      <button data-d="theme">${ic(isLight() ? 'moon' : 'sun')}<span>${isLight() ? 'Тёмная тема' : 'Светлая тема'}</span></button>
      <button data-d="labs">${ic('chevron-left')}<span>К списку работ</span></button></div></div>`;
}
document.addEventListener('click', e => {
  const t = e.target.closest ? e.target : null; if (!t) return;
  const m = document.querySelector('.tb-me'); if (!m) return;
  if (t.closest('[data-d="tbum"]')) { const u = m.querySelector('.tb-um'); u.hidden = !u.hidden; m.classList.toggle('open', !u.hidden); return; }
  if (!t.closest('.tb-um')) { const u = m.querySelector('.tb-um'); if (u && !u.hidden) { u.hidden = true; m.classList.remove('open'); } }
});
document.addEventListener('keydown', e => { if (e.key !== 'Escape') return; const u = document.querySelector('.tb-um:not([hidden])'); if (u) { u.hidden = true; u.parentNode.classList.remove('open'); } });
function gQuestion(list, S, key, i, act, seed, checked) {
  const [q, a, x] = list[i], opts = lwShuf(i + seed, [a, ...x]), ch = S[key][i];
  return `<div class="qs-n">Вопрос ${i + 1} из ${list.length}</div><h2 class="qs-q">${esc(q)}</h2>
    <div class="qs-opts">${opts.map((o, j) => `<button data-${act}="${key}" data-q="${i}" data-v="${esc(o)}" class="${ch === o ? (checked ? (o === a ? 'ok' : 'bad') : 'pick') : ''}"><span class="lt">${j + 1}</span><span>${esc(o)}</span></button>`).join('')}</div>`;
}
function gDots(list, S, key, cur, checked, nav) {
  return `<div class="qs-dots">${list.map(([, a], i) => { const ch = S[key][i]; const cls = i === cur ? 'on' : ch ? (checked ? (ch === a ? 'ok' : 'bad') : 'ans') : '';
    return `<button data-d="${nav}" data-v="${i}" class="${cls}">${i + 1}</button>`; }).join('')}<button data-d="${nav}" data-v="${list.length}" class="fin ${cur === list.length ? 'on' : ''}" title="Сдать">${ic('flag')}</button></div>`;
}
function gTheorySide(L, locked) {
  if (locked) return qLockSide(TAB === 'safety', L.text.safety);
  return `<aside class="qs-side card"><div class="tabs">${[['theory', 'Теория и установка'], ['safety', 'Безопасность']].map(([k, t]) => `<button data-d="stab" data-v="${k}" class="${(TAB === 'safety' ? 'safety' : 'theory') === k ? 'on' : ''}">${t}</button>`).join('')}</div>
    <div class="read">${TAB === 'safety' ? L.text.safety : `${L.text.theory}<div class="paper-mini">${L.scheme()}</div>${L.text.equip}`}</div></aside>`;
}
function gAdmit(S, L) {
  const list = L.admit, N = list.length, answered = Object.keys(S.admit).length; AQ = Math.max(0, Math.min(N, AQ));
  const body = AQ < N
    ? gQuestion(list, S, 'admit', AQ, L.act, 40 + L.no * 20, S.admitChecked) + `<div class="qs-nav"><button class="btn ghost" data-d="aq" data-v="${AQ - 1}" ${AQ ? '' : 'disabled'}>${ic('chevron-left')} Назад</button><span class="mute small">1–4 — выбрать ответ</span>
      <button class="btn ${S.admit[AQ] ? '' : 'line'}" data-d="aq" data-v="${AQ + 1}" data-primary>${AQ === N - 1 ? 'К сдаче' : 'Дальше'} ${kbd('Enter')}</button></div>`
    : `<div class="qs-n">Сдача допуска</div><h2 class="qs-q">${S.admitOk ? 'Допуск сдан' : `Отвечено ${answered} из ${N}`}</h2>
      <p class="mute">${S.admitOk ? 'Можно переходить к подготовке установки.' : `Нужно не меньше ${lePass(N)} верных ответов из ${N}. Вернуться к любому вопросу — кнопки с номерами вверху.`}</p>
      <div class="qs-nav"><button class="btn ghost" data-d="aq" data-v="${N - 1}">${ic('chevron-left')} Назад</button><span></span>
      ${S.admitOk ? `<button class="btn" data-${L.act}="next" data-primary>К подготовке ${kbd('Enter')}</button>` : `<button class="btn" data-${L.act}="admitCheck" data-primary ${answered ? '' : 'disabled'}>${ic('circle-check')} Сдать допуск ${kbd('Enter')}</button>`}</div>`;
  return gTop(S, L) + `<div class="qs"><div class="qs-main"><div class="qs-aim"><span class="kicker">Цель работы</span>${esc(labAim(L.no))}</div>${qWaitBox(S, 'admit')}${gDots(list, S, 'admit', AQ, S.admitChecked, 'aq')}<section class="qs-card">${body}</section></div>${gTheorySide(L, !S.admitOk)}</div>`;
}
function gConcl(S, L) {
  if (!S.concl) { S.concl = L.autoConcl(); L.save(); }
  const list = L.cq, N = list.length, answered = Object.keys(S.cq).length; CQI = Math.max(0, Math.min(N, CQI));
  const q = CQI < N
    ? gQuestion(list, S, 'cq', CQI, L.act, 70 + L.no * 20, S.cqChecked) + `<div class="qs-nav"><button class="btn ghost" data-d="cqi" data-v="${CQI - 1}" ${CQI ? '' : 'disabled'}>${ic('chevron-left')} Назад</button><span></span>
      <button class="btn ${S.cq[CQI] ? '' : 'line'}" data-d="cqi" data-v="${CQI + 1}">${CQI === N - 1 ? 'К сдаче' : 'Дальше'}</button></div>`
    : `<div class="qs-n">Защита</div><h2 class="qs-q">${S.cqOk ? 'Защита принята' : `Отвечено ${answered} из ${N}`}</h2><p class="mute">${S.cqOk ? 'Отчёт готов.' : `Нужно не меньше ${lePass(N)} верных ответов из ${N}.`}</p>
      <div class="qs-nav"><button class="btn ghost" data-d="cqi" data-v="${N - 1}">${ic('chevron-left')} Назад</button><span></span>
      ${S.cqOk ? `<button class="btn" data-${L.act}="next" data-primary>К отчёту ${kbd('Enter')}</button>` : `<button class="btn" data-${L.act}="cqCheck" data-primary ${answered ? '' : 'disabled'}>${ic('circle-check')} Проверить ответы ${kbd('Enter')}</button>`}</div>`;
  return gTop(S, L) + `<div class="pg"><div class="grid2 even">
    <section class="card sticky"><h2>${ic('pencil')} Выводы</h2><p class="mute small">Черновик собран по вашим результатам. Проверьте и допишите своими словами — он попадёт в отчёт.</p>
      ${L.ta(S.concl)}<button class="btn line wide mt" data-${L.act}="reconcl">${ic('rotate-ccw')} Собрать черновик заново</button></section>
    <section class="card"><h2>${ic('graduation-cap')} Контрольные вопросы <span class="pill ${S.cqOk ? 'ok' : ''}">${answered} из ${N}</span></h2>${qWaitBox(S, 'cq')}${gDots(list, S, 'cq', CQI, S.cqChecked, 'cqi')}<div class="qs-card flat">${q}</div></section></div></div>`;
}
function gReport(S, L) {
  let res = ''; try { res = L.result(); } catch (e) {}
  const sent = S.dx && S.dx.submitted;
  if (!(S.dx && S.dx.sumSeen)) setTimeout(() => { if (SCREEN === 'work' && LAB === L.no && L.steps[L.S().step][0] === 'report' && $('#modal').hidden) openSummary(); }, 0);
  return gTop(S, L) + `<div class="pg"><div class="rep"><div class="sticky">
    <section class="card"><div class="done-badge">${ic('trophy')}<div><b>Работа выполнена</b><span class="mute small">${esc(res)}</span></div></div>
      <div style="display:grid; gap:10px"><label class="field">ФИО${L.inp('fio', S.fio, 'Иванов И. И.')}</label><label class="field">Класс / группа${L.inp('group', S.group, '')}</label><label class="field">Дата${L.inp('date', S.date, 'дд.мм.гггг')}</label></div>
      ${sent ? `<p class="pill ok mt">${ic('circle-check')} Работа сдана ${new Date(sent).toLocaleString('ru-RU', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}</p>` : ''}
      <button class="btn wide big mt" data-d="submit" ${sent ? '' : 'data-primary'}>${ic('graduation-cap')} ${IS_TAURI && FOLDER ? 'Сдать работу в папку класса' : 'Сохранить файл для преподавателя'}</button>
      <div class="rep-ib mt"><button class="btn line" data-d="pdf" title="Сохранить PDF">${ic('file-text')}</button><button class="btn line" data-${L.act}="print" title="Печать (Ctrl+P)">${ic('printer')}</button><button class="btn line" data-d="summary" title="Что рассказать на защите">${ic('graduation-cap')}</button><button class="btn line" data-${L.act}="restart" title="Выполнить работу заново">${ic('rotate-ccw')}</button></div></section></div>
    <div class="paper" id="d-paper"><div class="lwr">${L.report()}</div></div></div></div>`;
}
function gWork(S, L) {
  const st = L.steps[S.step][0];
  if (st === 'admit') return gAdmit(S, L);
  if (st === 'concl') return gConcl(S, L);
  if (st === 'report') return gReport(S, L);
  return gTop(S, L) + `<div class="pg"><div class="slab ${L.live.includes(st) ? 'live' : ''}">${L.view[st]()}</div></div>`;
}
function vWorkLab() {
  document.body.classList.add('noside', 'full'); ui.side.innerHTML = '';
  const L = curLab(), S = L.load(); ensureMeta(S);
  const st = L.steps[S.step][0];
  S.dx.t = S.dx.t || {}; if (!S.dx.t[st]) { S.dx.t[st] = new Date().toISOString(); L.save(); }
  ui.main.innerHTML = gWork(S, L);
  $('#printroot').innerHTML = st === 'report' ? L.report() : '';
  L.after(st);
}
function showTheoryLab() {
  const L = curLab();
  modal('Теория и установка', `<div class="tabs">${[['theory', 'Теория'], ['equip', 'Установка'], ['safety', 'Безопасность']].map(([k, t]) => `<button data-d="ttab" data-v="${k}" class="${TAB === k ? 'on' : ''}">${t}</button>`).join('')}</div>
    <div class="read">${TAB === 'equip' ? `<div class="paper-mini">${L.scheme()}</div>` : ''}${L.text[TAB] || L.text.theory}</div>`);
}

/* ---------- события ---------- */
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-d]'); if (!b) return; const d = b.dataset;
  if (d.d === 'lab') openLab(+d.v);
  if (d.d === 'labs' && PROFILE) { closeModal(); SCREEN = 'labs'; PAGE = 'labs'; render(); }
  if (d.d === 'cqi') { CQI = +d.v; render(); }
});
// ответ выбран — следующий вопрос без ответа (ЛР 1 и ЛР 2)
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-lw="admit"],[data-l2="admit"],[data-le="admit"],[data-lw="cq"],[data-l2="cq"],[data-le="cq"]'); if (!b || LAB === 3) return;
  const L = curLab(), S = L.S(), adm = (b.dataset.lw || b.dataset.l2 || b.dataset.le) === 'admit', list = adm ? L.admit : L.cq;
  if (!S || (adm ? S.admitChecked : S.cqChecked)) return;
  setTimeout(() => { const ans = adm ? S.admit : S.cq, cur = adm ? AQ : CQI; let nx = list.findIndex((_, j) => j > cur && !ans[j]); if (nx < 0) nx = list.findIndex((_, j) => !ans[j]); if (nx < 0) nx = list.length;
    if (adm) AQ = nx; else CQI = nx; render(); }, 260);
});
// учёт попыток и времени — как у ЛР 3 (для преподавателя)
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-lw],[data-l2],[data-le]'); if (!b || LAB === 3) return;
  const L = curLab(), S = L.S(); if (!S || !S.dx) return; const a = b.dataset.lw || b.dataset.l2 || b.dataset.le;
  const k = { admitCheck: 'admitTries', pcheck: 'procTries', cqCheck: 'cqTries' }[a]; if (k) S.dx[k] = (S.dx[k] || 0) + 1;
  if (a === 'cqCheck') setTimeout(() => { if (S.done && !S.dx.finished) { S.dx.finished = new Date().toISOString(); L.save(); } if (S.done && !S.dx.submitted && FOLDER && IS_TAURI) submitWork(true); }, 50);
  if (a === 'next' || a === 'go') { AQ = 0; CQI = 0; }
}, true);

document.addEventListener('change', e => { const id = e.target && e.target.id, M = { 'pf-big': ['fz-big', 'Крупный текст'], 'pf-hc': ['fz-hc', 'Контраст для проектора'] }; if (!M[id]) return; lsSet(M[id][0], e.target.checked ? '1' : '0'); fzLiteApply(); toast(M[id][1] + (e.target.checked ? ' включён' : ' выключен'), 'ok'); });
document.addEventListener('change', e => { if (e.target && e.target.id === 'pf-lite') { lsSet('fz-lite', e.target.checked ? '1' : '0'); fzLiteApply(); toast(e.target.checked ? 'Лёгкий режим включён: без анимаций' : 'Лёгкий режим выключен', 'ok'); } });
document.addEventListener('change', e => { if (e.target && e.target.id === 'pf-hp') { hpHintsSet(e.target.checked); toast(e.target.checked ? 'Подсказки Помощника включены' : 'Подсказки Помощника выключены. Сам Помощник по-прежнему открывается по Ctrl+Пробел.'); } });
