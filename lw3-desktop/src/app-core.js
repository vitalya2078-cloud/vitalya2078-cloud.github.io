/* =====================================================================
   «Физпрактикум»: общее ядро программы.
   Учётные записи (ФИО, класс, пароль — хранится только хеш с солью, данные только на устройстве),
   тесты по банку вопросов (bank/bank.json: 9 тем × 100 вопросов) — самопроверка, экзамен по теме,
   итоговый экзамен; раздел «О программе». Экраны строит оболочка (desktop.js) из этих блоков.
   Действия — data-fz. Ждёт от оболочки: store, profiles, PKEY, workKey, PROFILE, render, toast, ic, esc,
   SCREEN, sha256/hmac256 (sha256.js), SIG_KEY/RESULT_FORMAT (result.js), fzModal(title, html) — окно оболочки.
   ===================================================================== */
const APP_NAME = 'Физпрактикум';
const ORG = { copy: '© 2026 ЧВВМУ им. П.С. Нахимова, кафедра физики и общетехнических дисциплин, к.т.н., доцент Жидкова Е.Ю.',
  school: 'Черноморское высшее военно-морское училище имени П.С. Нахимова', dept: 'Кафедра физики и общетехнических дисциплин',
  devs: ['гв. ст. м-с Кравченко В.А.', 'ст. м-с Соколов В.В.', 'ефр. Шевченко А.В.'], devsNote: 'курсанты 103 класса 1 факультета' };

/* ---------- профиль учебного заведения (TODO п. 117, подготовка к расширению) ----------
   Тип заведения задаёт, как называть обучающихся и учебную группу; название, кафедра и ведомство - для шапки меню и документов.
   ORG выше - авторство программы (кто и где её сделал), оно от профиля не зависит.
   По умолчанию - училище, всё как раньше. Хранится в store 'fz-org' на этом компьютере. */
const ORG_W = {   // падежи: n - кто? (ед.), np - (мн.), g/gp - кого? нет, d/dp - кому?, a/ap - кого? вижу, i/ip - кем?, p/pp - о ком?
  kursant: { n: 'курсант', np: 'курсанты', g: 'курсанта', gp: 'курсантов', d: 'курсанту', dp: 'курсантам', a: 'курсанта', ap: 'курсантов', i: 'курсантом', ip: 'курсантами', p: 'курсанте', pp: 'курсантах' },
  uchenik: { n: 'ученик', np: 'ученики', g: 'ученика', gp: 'учеников', d: 'ученику', dp: 'ученикам', a: 'ученика', ap: 'учеников', i: 'учеником', ip: 'учениками', p: 'ученике', pp: 'учениках' },
  student: { n: 'студент', np: 'студенты', g: 'студента', gp: 'студентов', d: 'студенту', dp: 'студентам', a: 'студента', ap: 'студентов', i: 'студентом', ip: 'студентами', p: 'студенте', pp: 'студентах' },
  klass: { n: 'класс', np: 'классы', g: 'класса', gp: 'классов', d: 'классу', dp: 'классам', a: 'класс', ap: 'классы', i: 'классом', ip: 'классами', p: 'классе', pp: 'классах' },
  uchil: { n: 'училище', g: 'училища', d: 'училищу', a: 'училище', i: 'училищем', p: 'училище' },
  shkola: { n: 'школа', g: 'школы', d: 'школе', a: 'школу', i: 'школой', p: 'школе' },
  kolledzh: { n: 'колледж', g: 'колледжа', d: 'колледжу', a: 'колледж', i: 'колледжем', p: 'колледже' },
  vuzw: { n: 'вуз', g: 'вуза', d: 'вузу', a: 'вуз', i: 'вузом', p: 'вузе' },
  kafedra: { n: 'кафедра', g: 'кафедры', d: 'кафедре', a: 'кафедру', i: 'кафедрой', p: 'кафедре' },
  gruppa: { n: 'группа', np: 'группы', g: 'группы', gp: 'групп', d: 'группе', dp: 'группам', a: 'группу', ap: 'группы', i: 'группой', ip: 'группами', p: 'группе', pp: 'группах' }
};
const ORG_KINDS = {
  vvmu: { t: 'Военно-морское училище', who: 'kursant', grp: 'klass', org: 'uchil', dep: 'kafedra', short: 'ЧВВМУ им. П.С. Нахимова', school: ORG.school, dept: ORG.dept, min: 'Министерство обороны Российской Федерации', city: 'Севастополь' },
  school: { t: 'Школа', who: 'uchenik', grp: 'klass', org: 'shkola', dep: 'shkola', short: '', school: '', dept: '', min: 'Министерство просвещения Российской Федерации', city: '' },
  college: { t: 'Техникум, колледж', who: 'student', grp: 'gruppa', org: 'kolledzh', dep: 'kolledzh', short: '', school: '', dept: '', min: '', city: '' },
  vuz: { t: 'Вуз, университет', who: 'student', grp: 'gruppa', org: 'vuzw', dep: 'kafedra', short: '', school: '', dept: '', min: 'Министерство науки и высшего образования Российской Федерации', city: '' }
};
const ORG_KEY = 'fz-org', ORG_TXT = ['short', 'school', 'dept', 'min', 'city', 'upd'];   // upd - общая папка обновлений заведения (Р7)
// профиль: пресет типа + то, что преподаватель вписал сам (пустое поле - значение пресета)
let ORG_C = null;   // профиль читается на каждом слове - держим разобранным, сбрасываем при изменении
function orgP() {
  if (ORG_C) return ORG_C;
  const o = (typeof store !== 'undefined' && store.get(ORG_KEY, null)) || {}, kind = ORG_KINDS[o.kind] ? o.kind : 'vvmu', P = Object.assign({ kind }, ORG_KINDS[kind]);
  ORG_TXT.forEach(k => { if (typeof o[k] === 'string' && o[k].trim()) P[k] = o[k].trim(); });
  if (typeof store !== 'undefined') ORG_C = P;
  return P;
}
function orgSet(k, v) {
  const o = store.get(ORG_KEY, null) || {}; if (v === '' || v == null) delete o[k]; else o[k] = v;
  o.at = new Date().toISOString(); delete o.from; store.set(ORG_KEY, o); ORG_C = null;
  if (typeof netLocSet === 'function') netLocSet('odirty', true);   // сеть училища: профиль уйдёт на компьютеры класса (net.js)
}
// профиль от преподавателя по сети училища: подпись ключом программы, новее своего - принять (TODO п. 118)
const orgSig = d => hmac256(SIG_KEY, JSON.stringify(['fzn-org', d.org || {}, d.at || '', d.by || '']));
function orgFromNet(d, force) {
  const o = store.get(ORG_KEY, null) || {}; if (!d || !d.org || (!force && String(d.at || '') <= String(o.at || ''))) return false;
  const n = {}; ['kind'].concat(ORG_TXT).forEach(k => { if (typeof d.org[k] === 'string') n[k] = d.org[k]; }); if (typeof d.org.navy === 'boolean') n.navy = d.org.navy;
  n.at = d.at; n.from = d.by || ''; store.set(ORG_KEY, n); ORG_C = null; return true;
}
const orgCap = s => s ? s[0].toUpperCase() + s.slice(1) : s;
/* школа: «учитель» вместо «преподаватель» на всём экране (TODO п. 121). Слово стоит в сотне строк программы - вместо правки каждой
   экран сам меняет его во всех падежах в новых текстах и подсказках; набранное в полях ввода и редакторах не трогается. */
const TCH_RE = /([Пп])реподавател(и(?![а-яё])|[а-яё]*)/g;
const tchFix = s => s.replace(/(^|[^а-яёА-ЯЁ])([Оо]) (?=преподавател)/g, '$1$2б ').replace(TCH_RE, (m, p, e) => (p === 'П' ? 'У' : 'у') + 'чител' + (e === 'и' ? 'я' : e));
const TCH_SKIP = 'textarea,input,select,[contenteditable],script,style,.no-org';
function tchWalk(root) {
  if (!root || orgP().kind !== 'school') return;
  if (root.nodeType === 3) { if (root.data.includes('реподавател') && !(root.parentElement && root.parentElement.closest(TCH_SKIP))) root.data = tchFix(root.data); return; }
  if (root.nodeType !== 1 || root.closest(TCH_SKIP) || !(root.textContent.includes('реподавател') || root.outerHTML.includes('реподавател'))) return;
  const W = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n;
  while ((n = W.nextNode())) { if (n.data.includes('реподавател') && !n.parentElement.closest(TCH_SKIP)) n.data = tchFix(n.data); }
  [root, ...root.querySelectorAll('[title],[placeholder],[aria-label]')].forEach(el => ['title', 'placeholder', 'aria-label'].forEach(a => { const v = el.getAttribute && el.getAttribute(a); if (v && v.includes('реподавател')) el.setAttribute(a, tchFix(v)); }));
}
if (typeof document !== 'undefined' && typeof MutationObserver === 'function') {
  const tchObs = new MutationObserver(L => { if (orgP().kind !== 'school') return; L.forEach(m => m.addedNodes.forEach(tchWalk)); });
  const tchGo = () => { tchObs.observe(document.body, { childList: true, subtree: true }); tchWalk(document.body); };
  if (document.body) tchGo(); else document.addEventListener('DOMContentLoaded', tchGo);
}
// who('gp') - «курсантов» / «учеников» / «студентов»; who('np', 1) - «Курсанты»; grpW('p') - «классе» / «группе»
const who = (f = 'n', up) => { const s = ORG_W[orgP().who][f] || ''; return up ? orgCap(s) : s; };
const grpW = (f = 'n', up) => { const s = ORG_W[orgP().grp][f] || ''; return up ? orgCap(s) : s; };
// orgW('g') - «училища» / «школы» / «колледжа» / «вуза» (сеть, шкала, библиотека); depW - кафедра, а в школе и колледже - само заведение (чат, пароль)
const orgW = (f = 'n', up) => { const s = ORG_W[orgP().org][f] || ''; return up ? orgCap(s) : s; };
const depW = (f = 'n', up) => { const s = ORG_W[orgP().dep][f] || ''; return up ? orgCap(s) : s; };
const depAll = () => ({ kafedra: 'всей кафедре', shkola: 'всей школе', kolledzh: 'всему колледжу' })[orgP().dep];
const grpG = (m, f) => orgP().grp === 'gruppa' ? f : m;   // слово при «класс / группа»: «весь класс» - «вся группа»
// подписи меню и вкладок (собраны при загрузке, а профиль можно сменить): «класс» в любом падеже - слово из профиля
const GRP_END = { '': 'n', 'а': 'g', 'у': 'd', 'ом': 'i', 'е': 'p', 'ы': 'np', 'ов': 'gp', 'ам': 'dp', 'ами': 'ip', 'ах': 'pp' };
const DEP_END = { 'а': 'n', 'ы': 'g', 'е': 'd', 'у': 'a', 'ой': 'i' };
const grpTxt = s => { if (!s) return s; const P = orgP(); s = String(s);
  if (P.grp !== 'klass') s = s.replace(/(^|[^А-Яа-яЁё])([Кк])ласс(ами|ах|ам|ов|ом|ы|а|у|е)?(?![А-Яа-яЁё])/g, (m, pre, k, e) => pre + grpW(GRP_END[e || ''], k === 'К'));
  if (P.dep !== 'kafedra') s = s.replace(/(^|[^А-Яа-яЁё])([Кк])афедр(ой|а|ы|е|у)(?![А-Яа-яЁё])/g, (m, pre, k, e) => pre + depW(DEP_END[e], k === 'К'));
  return s; };
// морская тема (звания ВМФ и погоны, «Флот класса», морские примеры Помощника): по умолчанию - только у училища, преподаватель может сменить
const orgNavy = () => { const o = (typeof store !== 'undefined' && store.get(ORG_KEY, null)) || {}; return typeof o.navy === 'boolean' ? o.navy : orgP().kind === 'vvmu'; };
const orgShort = () => { const P = orgP(); return P.short || P.t.split(',')[0]; };   // «Техникум, колледж» в одну строку меню
// файл профиля (TODO п. 118): поставить программу на весь класс без сети - преподаватель сохраняет, на компьютерах открывают «Открыть файл работы»
const ORG_FMT = 'fz-org';
function orgFileText() {
  const o = store.get(ORG_KEY, null) || { kind: orgP().kind }, me = typeof netMe === 'function' ? netMe() : null;
  const d = { format: ORG_FMT, v: 1, at: o.at || new Date().toISOString(), by: me ? me.fio : '', org: o }; d.sig = orgSig(d); return JSON.stringify(d);
}
function orgImport(text) {
  let d; try { d = JSON.parse(text); } catch (e) { d = null; }
  if (!d || d.format !== ORG_FMT || !d.org || typeof d.org !== 'object') return toast('Это не файл профиля учебного заведения.', 'bad');
  if (d.sig !== orgSig(d)) return toast('Файл профиля изменён вне программы - не принят.', 'bad');
  orgFromNet(d, true); render(); toast(`${ic('circle-check')} Профиль принят: ${esc(orgP().t)}${orgP().short ? ' · ' + esc(orgP().short) : ''}. Обучающиеся теперь - ${who('np')}.`, 'ok');
}
// готовый текст (карта знаний Помощника, методические указания УМК): «курсант» в любом падеже - слово из профиля
const ORG_END = { '': 'n', 'ы': 'np', 'а': 'g', 'ов': 'gp', 'у': 'd', 'ам': 'dp', 'ом': 'i', 'ами': 'ip', 'е': 'p', 'ах': 'pp' };
// обратно: вопрос Помощнику про ученика или студента - его карта знаний написана словом «курсант»
const orgIn = s => String(s || '').replace(/(^|[^А-Яа-яЁё])([УуСс])(ченик|тудент)(ами|ах|ам|ов|ом|и|ы|а|у|е)?(?![А-Яа-яЁё])/g, (m, pre, c, w, e = '') => pre + (c === 'У' || c === 'С' ? 'К' : 'к') + 'урсант' + (e === 'и' ? 'ы' : e));
function orgTxt(s) {
  if (!s || orgP().who === 'kursant') return s;
  return String(s).replace(/(^|[^А-Яа-яЁё])([Кк])урсант(ами|ах|ам|ов|ом|ы|а|у|е)?(?![А-Яа-яЁё])/g, (m, pre, k, e) => pre + who(ORG_END[e || ''], k === 'К'));
}

/* ---------- учётные записи ---------- */
const pwHash = (salt, pw) => { let h = sha256(salt + '|' + pw); for (let i = 0; i < 1200; i++) h = sha256(h + salt); return h; };
const acctHasPw = p => !!(p && p.hash);
function acctSetPw(id, pw) {
  const list = profiles(), p = list.find(x => x.id === id); if (!p) return null;
  p.salt = Math.random().toString(36).slice(2) + Date.now().toString(36); p.hash = pwHash(p.salt, pw); delete p.pwReset;
  store.set(PKEY, list); return p;
}
const acctCheck = (p, pw) => !!p && acctHasPw(p) && pwHash(p.salt, pw) === p.hash;
function acctResetPw(id) { const list = profiles(), p = list.find(x => x.id === id); if (!p) return; delete p.hash; delete p.salt; p.pwReset = new Date().toISOString(); store.set(PKEY, list); }
function acctValidate(fio, group, pw, pw2) {
  if (fio.trim().split(/\s+/).length < 2 || fio.trim().length < 5) return 'Впиши фамилию и инициалы или ФИО полностью, например: Иванов И. И.';
  if (!group.trim()) return 'Укажите ' + grpW('a') + ' (учебную группу).';
  if (pw.length < 4) return 'Пароль — не короче 4 символов.';
  if (pw !== pw2) return 'Пароли не совпадают.';
  const nk = (f, g) => String(f || '').trim().toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ') + '|' + String(g || '').trim().toLowerCase().replace(/\s+/g, '');
  if (profiles().some(x => nk(x.fio, x.group) === nk(fio, group))) return 'Такая учётная запись уже есть на этом компьютере - войдите в неё со своим паролем.';
  // одна учётная запись на человека: если такой курсант уже есть в сети училища (зарегистрирован на другом компьютере) - вторую не создаём
  if (typeof NET !== 'undefined' && typeof netId === 'function' && typeof netKeyOf === 'function' && NET.users && NET.users[netId('s|' + netKeyOf(fio, typeof netGroup === 'function' ? netGroup(group) : group))])
    return 'Такая учётная запись уже есть в сети училища (создана на другом компьютере). Войдите на том компьютере или перенесите её сюда кнопкой «Продолжить из файла».';
  return '';
}

/* ---------- обложки и разделы лабораторных ---------- */
const LAB_SEC = { 1: 'Механика', 2: 'Механика', 3: 'Термодинамика', 4: 'Электричество', 5: 'Электричество', 6: 'Магнетизм', 7: 'Магнетизм', 8: 'Магнетизм', 9: 'Ядерная физика', 10: 'Ядерная физика', 11: 'Ядерная физика', 12: 'Ядерная физика', 13: 'Ядерная физика', 14: 'Ядерная физика' };
const cover = n => (typeof LE !== 'undefined' && LE[n] && LE[n].cover) || `img/covers/c${n}.webp`;   // своя ЛР (course.js) - обложка рисунком в коде
function labCards(attr) {
  return `<div class="fz-grid">${labNums().map(n => {
    const L = LABS[n], S = PROFILE ? labState(n, PROFILE.id) : null, N = L.steps.length, at = S ? Math.min((S.max || 0) + (S.done ? 1 : 0), N) : 0;
    let res = ''; if (S && S.done) { try { res = withLabState(n, S, () => L.result()); } catch (e) { res = ''; } }
    const st = !S || !(S.max || S.done) ? 'Не начата' : S.done ? 'Защищена' : `Шаг ${(S.max || 0) + 1} из ${N}: ${L.steps[Math.min(S.max || 0, N - 1)][1].toLowerCase()}`;
    return `<button class="fz-card ${S && S.done ? 'done' : ''}" ${attr}="lab" data-v="${n}">
      <span class="fz-cov"><img src="${cover(n)}" alt="" loading="lazy" onerror="this.parentNode.classList.add('nocov')"><span class="fz-sec">${LAB_SEC[n]}</span>${S && S.done ? `<span class="fz-ok">${ic('circle-check')}</span>` : ''}</span>
      <span class="fz-body"><span class="fz-n"><span class="fz-long">Лабораторная работа</span><span class="fz-short">ЛР</span> № ${labNo(n)}</span><b>${esc(labTitle(n))}</b>
      <span class="fz-st">${esc(st)}</span>${res ? `<span class="fz-res">${esc(res)}</span>` : ''}
      <span class="fz-bar"><i style="width:${Math.round(at / N * 100)}%"></i></span></span></button>`; }).join('')}</div>`;
}

/* ---------- банк вопросов ---------- */
let BANK = null, BANK_ERR = '';
async function bankLoad() {
  if (BANK) return BANK;
  try { const r = await fetch('bank/bank.json'); BANK = await r.json();
    try { const S = await (await fetch('bank/school.json')).json(); BANK.topics = BANK.topics.concat(S.topics); BANK.q = BANK.q.concat(S.q); } catch (e) { /* школьного банка нет - только банк кафедры */ }
    BANK.byId = {}; BANK.q.forEach(q => { BANK.byId[q.id] = q; }); if (typeof entryMerge === 'function') entryMerge(BANK); if (typeof qfApply === 'function') qfApply(); }
  catch (e) { BANK_ERR = 'Не удалось загрузить банк вопросов.'; }
  return BANK;
}
const crsTopicN = () => (typeof crsTopics === 'function' && crsTopics().length) || 9;   // тем в курсе (course.js)
const bankTopic = t => BANK ? BANK.q.filter(q => q.id.split('.')[0] === String(t) && !q.broken) : [];
const TOPIC_SHORT = { 1: 'Механика', 2: 'Электростатика и постоянный ток', 3: 'Электромагнетизм', 4: 'Молекулярная физика и термодинамика', 5: 'Колебания и волны', 6: 'Волновая оптика', 7: 'Квантовая физика', 8: 'Физика твёрдого тела', 9: 'Атомное ядро и элементарные частицы' };
const EXAM_N = 30;
/* темы курса (course.js): номер по порядку в программе курса, название - как в программе (школьный банк - темы 71+) */
const bankTp = t => BANK && BANK.topics ? BANK.topics.find(x => x.id === +t) : null;
const tpTitle = t => (typeof crsTopicT === 'function' && crsTopicT(t)) || (bankTp(t) || {}).title || TOPIC_SHORT[t] || '';
const tpNo = t => { const L = typeof crsBase === 'function' ? (crsBase().topics || []).filter(x => x.test !== false).map(x => x.n) : []; const i = L.indexOf(+t); return i >= 0 ? i + 1 : t; };
const bankTopicsOn = () => { if (!BANK) return []; const L = typeof crsTopics === 'function' ? crsTopics() : BANK.topics.map(x => x.id); return L.map(n => bankTp(n)).filter(Boolean).map(tp => ({ id: tp.id, title: tpTitle(tp.id), no: tpNo(tp.id) })); };
/* экзамен по теме: 30 вопросов из большого банка; у небольшого банка (школа 7–9) - около двух третей вопросов темы */
const examN = t => { const n = bankTopic(t).length; return n >= 60 ? EXAM_N : Math.max(Math.min(n, 10), Math.round(n * 0.6)); };
const examGrade = s => (s >= 90 ? 5 : s >= 75 ? 4 : s >= 60 ? 3 : 2);
const GRADE_T = { 5: 'отлично', 4: 'хорошо', 3: 'удовлетворительно', 2: 'неудовлетворительно' };
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const testKey = id => workKey(id) + '-t';
const tsLoad = () => (PROFILE ? store.get(testKey(PROFILE.id), null) : null) || { self: {}, att: [] };
const tsSave = T => { if (PROFILE) store.set(testKey(PROFILE.id), T); };
/* идущий экзамен сохраняется после каждого ответа: закрыть программу и начать заново, чтобы «переиграть», нельзя */
const runKey = () => testKey(PROFILE.id) + '-run';
const tRunSave = () => { if (PROFILE && TQ && TQ.kind === 'exam' && !TQ.done) store.set(runKey(), TQ); };
function tRecover() {   // при входе: незавершённый экзамен засчитывается с теми ответами, что были даны
  if (!PROFILE) return; const R = store.get(runKey(), null); if (!R || R.kind !== 'exam') return;
  store.del(runKey()); TQ = R; tFinish(true); TQ = null;
  toast('Предыдущий экзамен не был завершён — он засчитан с данными ответами.', 'bad');
}

/* ---------- сеанс теста: самопроверка или экзамен ---------- */
let TQ = null;          // { kind: 'self'|'exam', topic: 1..9|'final', ids: [...], i, opts: {id: [...]}, ans: {id: {v, ok, t}}, start, qStart, deadline }
function tStart(kind, topic, onlyWrong) {
  if (!BANK) return toast('Банк вопросов ещё загружается — попробуйте через секунду.', 'bad');
  const T = tsLoad(); let ids;
  if ((topic === 'entry' || topic === 'exit') && typeof entryOn === 'function' && !entryOn()) return toast('В этом курсе входного контроля нет.', 'bad');
  if (topic === 'entry' && (typeof entryAtt !== 'function' || entryAtt())) return toast('Входной контроль уже пройден: попытка одна.', 'bad');
  if (topic === 'exit' && (typeof exitCan !== 'function' || !exitCan())) return toast('Выходной контроль откроется в конце курса: после итогового экзамена или когда его откроет преподаватель.', 'bad');
  if (kind === 'exam' && typeof examLock === 'function') { const L = examLock(topic); if (L) return toast(L, 'bad'); }
  if (kind === 'exam' && (topic === 'entry' || topic === 'exit')) ids = entryPick(topic === 'exit' ? ((entryAtt() || {}).items || []).map(x => x.id) : []);
  else if (kind === 'exam' && topic === 'final') {
    const per = (typeof crsTopics === 'function' ? crsTopics() : [1, 2, 3, 4, 5, 6, 7, 8, 9]).map(t => shuffle(bankTopic(t)).map(q => q.id));
    ids = per.flatMap(l => l.slice(0, 3)); const extra = shuffle(per.flatMap(l => l.slice(3))).slice(0, EXAM_N - ids.length); ids = shuffle(ids.concat(extra));
  } else if (kind === 'exam') ids = shuffle(bankTopic(topic).map(q => q.id)).slice(0, examN(topic));
  else { let pool = (typeof studyPool === 'function' && studyPool(topic)) || bankTopic(topic).map(q => q.id); if (onlyWrong) pool = pool.filter(id => T.self[id] === 0); if (!pool.length) return toast(onlyWrong ? 'Ошибок по этой теме нет — всё решено верно.' : 'В теме нет вопросов.', onlyWrong ? '' : 'bad');
    const fresh = pool.filter(id => T.self[id] == null), rest = pool.filter(id => T.self[id] != null); ids = shuffle(fresh).concat(shuffle(rest)); if (/^lab/.test(String(topic))) ids = shuffle(pool).slice(0, 10); }
  const opts = {}; ids.forEach(id => { const q = BANK.byId[id]; opts[id] = /^Вариант \d$/.test(q.a) ? [q.a, ...q.x].sort() : shuffle([q.a, ...q.x]); });
  TQ = { kind, topic, onlyWrong: !!onlyWrong, ids, i: 0, opts, ans: {}, start: Date.now(), qStart: Date.now() };
  if (kind === 'exam') TQ.deadline = Date.now() + BANK.byId[ids[0]].time * 60000;
  tRunSave(); SCREEN = 'test'; render(); tTimer();
}
const tCur = () => TQ && BANK.byId[TQ.ids[TQ.i]];
function tAnswer(v) {
  const q = tCur(); if (!q || TQ.ans[q.id]) return;
  const ok = v === q.a; TQ.ans[q.id] = { v, ok, t: Math.round((Date.now() - TQ.qStart) / 1000) };
  if (TQ.kind === 'self') { const T = tsLoad(); T.self[q.id] = ok ? 1 : 0; tsSave(T); render(); }
  else tNext();
}
function tNext() {
  if (!TQ) return;
  if (TQ.i >= TQ.ids.length - 1) return tFinish();
  TQ.i++; TQ.pick = ''; TQ.qStart = Date.now(); if (TQ.kind === 'exam') TQ.deadline = Date.now() + tCur().time * 60000;
  tRunSave(); render(); tTimer();
}
function tFinish(aborted) {
  clearInterval(tTimer.h); if (!TQ) return; if (PROFILE) store.del(runKey());
  if (TQ.kind === 'exam') {
    const n = TQ.ids.length, right = TQ.ids.filter(id => TQ.ans[id] && TQ.ans[id].ok).length, score = Math.round(right / n * 100);
    const T0 = tsLoad(), no = T0.att.filter(a => a.topic === TQ.topic).length + 1;
    const att = { id: Date.now().toString(36), kind: 'exam', topic: TQ.topic, no, aborted: !!aborted, date: new Date().toISOString(), n, right, score, grade: examGrade(score), spent: Math.round((Date.now() - TQ.start) / 1000),
      items: TQ.ids.map(id => ({ id, v: TQ.ans[id] ? TQ.ans[id].v : null, ok: !!(TQ.ans[id] && TQ.ans[id].ok), t: TQ.ans[id] ? TQ.ans[id].t : null })) };
    if (TQ.topic === 'entry' || TQ.topic === 'exit') { att.kind = TQ.topic; att.no = 1; att.sec = entrySecStat(att.items); }   // входной контроль: отдельная запись, в «Работу над ошибками» не идёт
    if (att.kind === 'exam' && typeof exLogAdd === 'function') att.no = exLogAdd(att.topic, no - 1);   // попытки - по ФИО и классу на этом компьютере (student2.js)
    const T = tsLoad(); T.att.unshift(att); if (att.kind === 'exam') att.items.forEach(x => { if (!x.ok) T.self[x.id] = 0; }); tsSave(T); TQ.result = att;   // ошибки экзамена — в «Работу над ошибками»
    if (typeof fzExamAuto === 'function') fzExamAuto(att);
    if (typeof netLocSet === 'function') netLocSet('dirty', true);   // сеть училища: обновить сводку курсанта (входной контроль, баллы)   // компьютер: результат сам уходит в папку класса, если она выбрана
  } else TQ.result = { kind: 'self' };
  TQ.done = true; if (!aborted) render();
}
function tTimer() {
  clearInterval(tTimer.h); if (!TQ || TQ.kind !== 'exam' || TQ.done) return;
  const tick = () => { if (!TQ || TQ.done || SCREEN !== 'test') return clearInterval(tTimer.h);
    const left = Math.max(0, TQ.deadline - Date.now()), q = tCur(), all = q.time * 60000, el = document.getElementById('fz-timer'), bar = document.getElementById('fz-tbar');
    if (el) el.textContent = `${Math.floor(left / 60000)}:${String(Math.floor(left / 1000) % 60).padStart(2, '0')}`;
    if (bar) { bar.style.width = (left / all * 100) + '%'; bar.parentNode.classList.toggle('low', left < 20000); }
    const rg = document.getElementById('fz-tring'); if (rg) { rg.style.strokeDashoffset = 100 - left / all * 100; rg.parentNode.classList.toggle('low', left < 20000); }
    if (left <= 0) { if (TQ.pick) { const v = TQ.pick; TQ.pick = ''; toast('Время на вопрос вышло - засчитан выбранный вариант.'); return tAnswer(v); }   // выбран, но не подтверждён - засчитывается выбранный
      TQ.ans[q.id] = { v: null, ok: false, t: q.time * 60, late: true }; toast('Время на вопрос вышло — ответ не засчитан.', 'bad'); tNext(); } };
  tick(); tTimer.h = setInterval(tick, 250);
}
const topicName = t => t === 'entry' ? `Входной контроль: физика ${typeof entryRange === 'function' ? entryRange() : '7–11 классов'}` : t === 'exit' ? `Выходной контроль: физика ${typeof entryRange === 'function' ? entryRange() : '7–11 классов'}` : (typeof studyTopicName === 'function' && studyTopicName(t)) || (t === 'final' ? 'Итоговый экзамен (все темы)' : `Тема ${tpNo(t)}. ${tpTitle(t)}`);

/* ---------- экраны тестов (общие блоки) ---------- */
function testsHome(parts) {
  if (!BANK) { bankLoad().then(() => { if (SCREEN === 'labs' && (typeof PAGE === 'undefined' || PAGE === 'tests')) render(); }); return `<p class="mute">${BANK_ERR || 'Загрузка банка вопросов…'}</p>`; }
  const T = tsLoad(), best = t => T.att.filter(a => a.topic === t).reduce((m, a) => (m && m.score >= a.score ? m : a), null);
  const fin = best('final');
  const head = `<section class="fz-final"><div><span class="fz-n">Итоговый экзамен</span><b>Все ${nPl(crsTopicN(), 'тема', 'темы', 'тем')} · ${EXAM_N} вопросов</b><p>По 3 из каждой темы, остальные случайно · до 5 мин на вопрос</p>
      ${fin ? `<span class="fz-best g${fin.grade}">Лучший результат: ${nPl(fin.score, 'балл', 'балла', 'баллов')} — «${fin.grade}»</span>` : ''}</div>
    <button class="btn cta big ${typeof examLock === 'function' && examLock('final') ? 'off' : ''}" data-fz="exam" data-v="final">${ic('graduation-cap')} Начать итоговый экзамен</button>${typeof examBtnNote === 'function' ? examBtnNote('final') : ''}</section>`;
  const rows = bankTopicsOn().map(tp => { const t = tp.id, q = bankTopic(t), solved = q.filter(x => T.self[x.id] === 1).length, wrong = q.filter(x => T.self[x.id] === 0).length, b = best(t);
    return `<div class="fz-topic"><span class="fz-tn">${tp.no}</span><div class="fz-tt"><b>${esc(tp.title)}</b><small>${nPl(q.length, 'вопрос', 'вопроса', 'вопросов')} · решено верно ${solved}${wrong ? ` · ошибок ${wrong}` : ''}</small>
        <span class="fz-bar"><i style="width:${Math.round(solved / Math.max(1, q.length) * 100)}%"></i></span></div>
      ${b ? `<span class="fz-best g${b.grade}" title="Лучший экзамен">${b.score} · «${b.grade}»</span>` : '<span class="fz-best none"></span>'}
      <div class="fz-tb"><button class="btn line" data-fz="self" data-v="${t}">${ic('book-open')} Самопроверка</button>${wrong ? `<button class="btn ghost" data-fz="selfw" data-v="${t}">${ic('rotate-ccw')} Ошибки (${wrong})</button>` : ''}<span class="fz-exb"><button class="btn line ${typeof examLock === 'function' && examLock(t) ? 'off' : ''}" data-fz="exam" data-v="${t}">${ic('timer')} Экзамен</button>${typeof examBtnNote === 'function' ? examBtnNote(t) : ''}</span></div></div>`; }).join('');
  if (parts) return { head, study: typeof studyBlock === 'function' ? studyBlock() : '', rows };
  return head + (typeof studyBlock === 'function' ? studyBlock() : '') + `<p class="fz-h">Темы курса</p><div class="fz-topics">${rows}</div>
    <p class="mute small">Экзамен по теме — ${bankTopicsOn().every(tp => examN(tp.id) === EXAM_N) ? `${EXAM_N} вопросов из банка темы (100–160)` : 'около двух третей вопросов темы'}, при каждом запуске разные. Шкала: до 60 баллов — «2», 60–74 — «3», 75–89 — «4», 90–100 — «5». Самопроверка — без ограничения времени, с разбором каждого ответа.</p>`;
}
// буква со стрелкой вектора (U+20D7): шрифт её не рисует - стрелка над буквой стилем (.vec)
const qTx = s => esc(s).replace(/([A-Za-zА-Яа-яЁёΑ-Ωα-ω])\u20D7/g, '<span class="vec">$1</span>').replace(/\u20D7/g, '');
function qHtml(q) {
  return `<div class="fz-q">${qTx(q.t).replace(/\n/g, '<br>')}</div>${q.p.length ? `<div class="fz-qims">${q.p.map(p => `<div class="fz-qimg"><img src="bank/img/${encodeURIComponent(p)}" alt="Рисунок к вопросу"></div>`).join('')}</div>` : ''}`;
}
function explainHtml(q) {
  const e = q.e; let body = '';
  if (e && typeof e === 'object') body = [['s', 'Условие'], ['i', 'Идея'], ['r', 'Решение']].filter(([k]) => e[k]).map(([k, t]) => `<p><b>${t}.</b> ${qTx(e[k]).replace(/\n/g, '<br>')}</p>`).join('');
  else if (typeof e === 'string') body = `<p>${esc(e)}</p>`;
  const disp = 'disp' in q ? `<p class="fz-disp">${ic('circle-x')} На экзамене засчитывается ответ из ключа${q.disp ? `. Строго по физике: ${esc(q.disp)}` : ''}.</p>` : '';
  return body || disp ? `<div class="fz-expl">${body}${disp}</div>` : '';
}
function testScreen() {
  if (!TQ) return '';
  if (TQ.done) return testResult();
  const q = tCur(), a = TQ.ans[q.id], n = TQ.ids.length, self = TQ.kind === 'self';
  const two = !self && typeof coreOn === 'function' && coreOn();   // 3.0.2 (концепт): на экзамене - выбрать вариант, затем «Ответить и дальше»
  const opts = TQ.opts[q.id].map((o, j) => { const cls = a ? (o === q.a ? 'ok' : o === a.v ? 'bad' : 'dim') : two && TQ.pick === o ? 'pick' : '';
    return `<button class="fz-opt ${cls}" data-fz="${two ? 'pick' : 'ans'}" data-v="${esc(o)}" ${a ? 'disabled' : ''}><span class="lt">${j + 1}</span><span>${qTx(o)}</span></button>`; }).join('');
  const solved = self ? Object.values(TQ.ans).filter(x => x.ok).length : 0;
  const top = `<div class="fz-thead"><button class="btn ghost fz-quit" data-fz="quit">${ic('chevron-left')} ${self ? 'Завершить' : 'Прервать'}</button>
      <div class="fz-ttl"><b>${self ? 'Самопроверка' : TQ.topic === 'entry' ? 'Входной контроль' : TQ.topic === 'exit' ? 'Выходной контроль' : 'Экзамен'}</b><small>${esc(topicName(TQ.topic))}${TQ.onlyWrong ? ' · работа над ошибками' : ''}</small></div>
      <span class="fz-cnt">Вопрос ${TQ.i + 1} из ${n}${self ? ` · верно ${solved}` : ''}</span></div>
    <div class="fz-prog"><i style="width:${Math.round(TQ.i / n * 100)}%"></i></div>`;
  const dash = !self && n <= 60 ? `<div class="fz-dash" aria-hidden="true">${TQ.ids.map((id, j) => `<i class="${j === TQ.i ? 'c' : TQ.ans[id] ? 'd' : ''}"></i>`).join('')}</div>` : '';
  const timer = self ? '' : `<div class="fz-timerbox"><svg class="fz-tring" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="29"/><circle id="fz-tring" cx="32" cy="32" r="29" pathLength="100"/></svg><span><span class="fz-tt1">${ic('timer')} На этот вопрос: </span><b id="fz-timer">${q.time}:00</b><span class="fz-tt2"> из ${q.time} мин</span></span><span class="fz-tb2"><i id="fz-tbar"></i></span></div>`;
  const go = two && !a ? `<div class="fz-ansrow"><button class="btn big fz-next fz-ansgo" data-fz="ansgo" data-primary ${TQ.pick ? '' : 'disabled'}>${TQ.i >= n - 1 ? 'Ответить и завершить' : 'Ответить и дальше'} ${ic('chevron-right')} ${kbd('Enter')}</button></div>` : '';
  const after = self && a ? `<div class="fz-verdict ${a.ok ? 'ok' : 'bad'}">${a.ok ? `${ic('circle-check')} Верно` : `${ic('circle-x')} Неверно. Правильный ответ: <b>${qTx(q.a)}</b>`}</div>${explainHtml(q)}<div class="fz-aft">${!a.ok && typeof stNoteBtn === 'function' ? stNoteBtn(q) : ''}${typeof qrBtn === 'function' ? qrBtn(q) : ''}${typeof hpBtn === 'function' ? hpBtn('#q ' + q.id + (a.ok ? '' : ' #a ' + a.v), 'Почему верный ответ такой?', 'Почему так?') : ''}</div>
      <button class="btn big fz-next" data-fz="next" data-primary>${TQ.i >= n - 1 ? 'Завершить' : 'Следующий вопрос'} ${ic('chevron-right')}</button>` : '';
  return top.replace('<span class="fz-cnt">', dash + '<span class="fz-cnt">') + `<div class="fz-qwrap">${timer}<div class="fz-qcard${q.p.length ? ' img' : ''}"><span class="fz-qk">Вопрос ${TQ.i + 1} из ${n}<small>№ ${q.id}</small></span><span class="fz-qid">№ ${q.id}</span>${qHtml(q)}<div class="fz-opts">${opts}</div>${go}${after}</div>
    ${self ? '' : `<p class="mute small center fz-exnote">${two ? 'Выберите вариант (клавиши 1–4) и нажмите «Ответить и дальше». Пока не нажали - ответ можно поменять.' : 'Ответ засчитывается сразу после выбора варианта.'} Вернуться к предыдущему вопросу нельзя.<span class="fz-exoff">Помощник и справочник на экзамене выключены</span></p>`}</div>`;
}
function testResult() {
  const r = TQ.result;
  if ((r.kind === 'entry' || r.kind === 'exit') && typeof entryResultHtml === 'function') return entryResultHtml(r);
  if (r.kind === 'self') { const n = Object.keys(TQ.ans).length, ok = Object.values(TQ.ans).filter(x => x.ok).length;
    return `<div class="fz-qwrap"><div class="fz-qcard fz-res"><span class="fz-rk">Самопроверка · ${esc(topicName(TQ.topic))}</span><span class="fz-big">${ok} / ${n}</span><h2>Самопроверка завершена</h2><p class="mute">${esc(topicName(TQ.topic))}. Верно ${ok} из ${n} отвеченных. Неверно решённые вопросы можно повторить в режиме «Ошибки».</p>
      <div class="row center"><button class="btn" data-fz="back">${ic('chevron-left')} К тестам</button></div></div></div>`; }
  const wrong = r.items.filter(x => !x.ok), mn = Math.max(1, Math.round(r.spent / 60));
  const cx = `<span class="fz-rk g${r.grade}">${r.aborted ? 'Экзамен прерван' : r.grade > 2 ? 'Экзамен сдан' : 'Экзамен не сдан'} · ${esc(topicName(r.topic))} · попытка ${r.no || 1}</span><span class="fz-gbig g${r.grade}">${r.grade}</span>
      <p class="fz-rline">${r.right} из ${r.n} · ${r.score} ${nPl(r.score, 'балл', 'балла', 'баллов').replace(/^\d+\s*/, '')} · ${nPl(mn, 'минута', 'минуты', 'минут')}</p>`;
  return `<div class="fz-qwrap"><div class="fz-qcard fz-res">${cx}<span class="fz-big g${r.grade}">${r.score}</span><h2>Оценка «${r.grade}» — ${GRADE_T[r.grade]}</h2>
      <p class="mute">${esc(topicName(r.topic))}, попытка ${r.no || 1}${r.aborted ? ' (прервана)' : ''}. Верно ${r.right} из ${r.n}. Время — ${Math.floor(r.spent / 60)} мин ${r.spent % 60} с.</p>
      <div class="row center">${wrong.length ? `<button class="btn line fz-revgo" data-fz="revgo">${ic('circle-x')} Разбор ошибок</button>` : ''}<button class="btn" data-fz="examfile" data-v="${r.id}">${ic('graduation-cap')} Файл результата для преподавателя</button><button class="btn line" data-fz="back">${ic('chevron-left')} К тестам</button></div></div>
    ${wrong.length ? `<p class="fz-h" id="fz-revh">Разбор ошибок (${wrong.length})</p>${wrong.map(x => { const q = BANK.byId[x.id]; return `<div class="fz-qcard fz-rev"><span class="fz-qid">№ ${q.id}</span>${qHtml(q)}
      <p class="fz-verdict bad">${x.v == null ? 'Нет ответа (время вышло)' : `Ваш ответ: ${qTx(x.v)}`}</p><p class="fz-verdict ok">Правильный ответ: <b>${qTx(q.a)}</b></p>${explainHtml(q)}${typeof stNoteBtn === 'function' ? stNoteBtn(q) : ''}${typeof qrBtn === 'function' ? qrBtn(q) : ''}${typeof hpBtn === 'function' ? hpBtn('#q ' + q.id + (x.v != null ? ' #a ' + x.v : ''), 'Почему в вопросе № ' + q.id + ' верный ответ такой?', 'Почему так?') : ''}</div>`; }).join('')}` : ''}</div>`;
}
function resultsHtml(attr) {
  const T = tsLoad(), labs = labNums().map(n => { const S = labState(n, PROFILE.id); let res = ''; if (S && S.done) { try { res = withLabState(n, S, () => LABS[n].result()); } catch (e) {} }
    return `<tr><td>ЛР ${labNo(n)}</td><td title="${esc(labTitle(n))}">${esc(labTitle(n))}</td><td>${S ? esc(labStatus(n, S)) : 'не начата'}</td><td>${esc(res)}</td><td>${S && (S.max || S.done) ? `<button class="btn ghost" ${attr}="lab" data-v="${n}">Открыть</button>` : ''}</td></tr>`; }).join('');
  const ex = T.att.filter(a => a.kind === 'exam' || a.kind === 'entry' || a.kind === 'exit');
  return `<p class="fz-h">Лабораторные работы</p><div class="fz-tbl"><table><tr><th>№</th><th>Работа</th><th>Состояние</th><th>Результат</th><th></th></tr>${labs}</table></div>
    <p class="fz-h">Экзамены</p>${ex.length ? `<div class="fz-tbl"><table><tr><th>Дата</th><th>Экзамен</th><th>Верно</th><th>Баллы</th><th>Оценка</th><th></th></tr>${ex.map(a => `<tr><td>${new Date(a.date).toLocaleString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</td><td>${esc(topicName(a.topic))}</td><td>${a.right} из ${a.n}</td><td><b>${a.score}</b></td><td><span class="fz-best g${a.grade}">«${a.grade}»</span></td><td><button class="btn ghost" data-fz="examfile" data-v="${a.id}">${ic('file-text')} Файл</button></td></tr>`).join('')}</table></div>` : '<p class="mute">Экзамены ещё не сдавались.</p>'}`;
}

/* ---------- файл результата экзамена (тот же формат и подпись, что у лабораторных) ---------- */
function packExam(att) {
  const body = { format: RESULT_FORMAT, v: 1, kind: 'exam', lab: 'exam', app: APP_VER, saved: new Date().toISOString(), student: { fio: PROFILE.fio, group: PROFILE.group || '' },
    state: Object.assign({ v: 1, fio: PROFILE.fio, group: PROFILE.group || '', exam: att }, typeof qrMine === 'function' && qrMine().length ? { qrep: qrMine().slice(-30).map(({ id, why, t, at }) => ({ id, why, t, at })) } : {}), summary: { score: att.score, grade: att.grade, right: att.right, n: att.n } };
  return JSON.stringify(Object.assign({}, body, { sig: hmac256(SIG_KEY, JSON.stringify(body)) }));
}
const examFileName = att => `${att.topic === 'entry' ? 'Входной_контроль' : att.topic === 'exit' ? 'Выходной_контроль' : 'Экзамен_' + (att.topic === 'final' ? 'итоговый' : 'тема' + att.topic)}_${safeName(PROFILE.fio) || who('n')}${PROFILE.group ? '_' + safeName(PROFILE.group) : ''}.lw3`;

/* ---------- О программе: aboutHtml() — в about-win.js ---------- */
const devsHtml = () => `<div class="fz-devlist"><p class="mute">${esc(ORG.devsNote[0].toUpperCase() + ORG.devsNote.slice(1))}</p>${ORG.devs.map(d => `<div class="fz-dev">${ava(d.split(' ').slice(-2, -1)[0] || d)}<b>${esc(d)}</b></div>`).join('')}<p class="mute small">${esc(ORG.dept)}, ${esc(ORG.school)}</p></div>`;

/* ---------- действия ---------- */
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-fz]'); if (!b) return; const d = b.dataset;
  switch (d.fz) {
    case 'self': tStart('self', +d.v); break;
    case 'pin': { const v = /^lab/.test(d.v) ? d.v : +d.v; tStart('self', v); if (TQ && TQ.kind === 'self' && SCREEN === 'test') { TQ.ids = TQ.ids.slice(0, 3); TQ.pin = 1; tRunSave(); render(); } break; }
    case 'selfw': tStart('self', +d.v, true); break;
    case 'exam': { const t = d.v === 'final' ? 'final' : +d.v;
      fzAsk(`${topicName(t)}: ${examN(t)} вопросов, на каждый — своё время. Вернуться к вопросу нельзя, прервать экзамен — значит не сдать его.`, () => tStart('exam', t), { title: 'Начать экзамен?', yes: 'Начать', icon: 'graduation-cap' }); break; }
    case 'ans': tAnswer(d.v); break;
    case 'pick': if (!TQ || TQ.done || TQ.ans[tCur().id]) break; TQ.pick = d.v;
      document.querySelectorAll('.fz-opt[data-fz="pick"]').forEach(o => o.classList.toggle('pick', o === b)); { const g = document.querySelector('.fz-ansgo'); if (g) { g.disabled = false; } } break;
    case 'ansgo': if (TQ && TQ.pick) { const v = TQ.pick; TQ.pick = ''; tAnswer(v); } break;
    case 'next': tNext(); break;
    case 'revgo': { const h = document.getElementById('fz-revh'); if (h) h.scrollIntoView({ behavior: 'smooth', block: 'start' }); break; }
    case 'quit': if (!TQ) break;
      if (TQ.kind === 'exam' && !TQ.done) { const en = TQ.topic === 'entry' || TQ.topic === 'exit'; fzAsk(en ? 'Попытка одна: контроль закончится, неотвеченные вопросы будут засчитаны как неверные.' : 'Неотвеченные вопросы будут засчитаны как неверные.', () => tFinish(true), { title: en ? `Прервать ${TQ.topic === 'exit' ? 'выходной' : 'входной'} контроль?` : 'Прервать экзамен?', yes: 'Прервать', danger: true }); break; }
      if (TQ.kind === 'self' && !TQ.done && Object.keys(TQ.ans).length) return tFinish();
      TQ = null; clearInterval(tTimer.h); SCREEN = 'labs'; render(); break;
    case 'back': TQ = null; clearInterval(tTimer.h); SCREEN = 'labs'; if (typeof PAGE !== 'undefined') PAGE = 'tests'; render(); break;
    case 'examfile': { const a = tsLoad().att.find(x => x.id === d.v); if (a) fzSaveExam(a); break; }
    case 'devs': fzModal('Разработчики', devsHtml()); break;
    case 'legal': if (typeof legalWin === 'function') fzModal('Правовая информация', legalWin()); break;
  }
});
bankLoad();

/* Окно подтверждения: на компьютере - своё окно в стиле программы (fzAskUI из desktop.js), на телефоне - системное. */
function fzAsk(msg, yes, o = {}) { if (typeof fzAskUI === 'function') return fzAskUI(msg, yes, o); if (window.FZ_AUTOASK || confirm(((o.title ? o.title + ' ' : '') + msg).replace(/<[^>]+>/g, ''))) yes(); }
/* Склонение по числу: nPl(5, 'задача', 'задачи', 'задач') -> «5 задач». */
function nPl(n, one, few, many) { const a = Math.abs(n) % 100, b = a % 10; return `${n} ${a > 10 && a < 20 ? many : b === 1 ? one : b >= 2 && b <= 4 ? few : many}`; }
