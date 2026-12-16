/* =====================================================================
   «Физпрактикум»: курс пакетом (TODO п. 119, Р3) и лабораторная работа описанием (п. 120, Р4).
   Курс — паспорт (название, для кого, уровень, часы, темы) из course/*.json (COURSES, вставляет build.py; встроенных курсов несколько - училище, школа 10–11 класс)
   и состав, который выбирает преподаватель: какие ЛР и тренажёры видят обучающиеся, свои ЛР.
   Состав хранится в 'fz-course', уходит на компьютеры класса по сети (fzn-c-*.lw3) и файлом пакета курса (fz-course).
   Своя ЛР — описание текстом (цель, оборудование, теория, опыты с таблицами, формулы обработки, допуск, защита);
   ldCompile превращает его в описание для общего движка ЛР (labs-e.js), и работа идёт как ЛР 4–14:
   допуск → подготовка → опыты → обработка (программа только проверяет) → выводы и защита → отчёт.
   ===================================================================== */
const CRS_KEY = 'fz-course', CRS_FMT = 'fz-course';
let CRS_C = null;
function crsGet() { if (CRS_C) return CRS_C; const c = (typeof store !== 'undefined' && store.get(CRS_KEY, null)) || {}; CRS_C = c; return c; }
const crsList = () => (typeof COURSES !== 'undefined' ? COURSES : []);
/* класс или курс обучающегося (школа 7–11, техникум и вуз - курс): выбран при регистрации, иначе - из названия класса («8Б» → 8) */
const CRS_GR = { school: { w: 'Класс', lbl: 'Параллель', min: 7, max: 11 }, college: { w: 'Курс', min: 1, max: 4 }, vuz: { w: 'Курс', min: 1, max: 6 } };
function profGrade(p) {
  const G = CRS_GR[typeof orgP === 'function' ? orgP().kind : 'vvmu']; if (!G || !p) return null;
  if (+p.grade >= G.min && +p.grade <= G.max) return +p.grade;
  const m = /(\d{1,2})/.exec(String(p.group || '')); return m && +m[1] >= G.min && +m[1] <= G.max && (G.min > 1 || String(p.group).trim().length <= 3) ? +m[1] : null;
}
/* выбор класса (школа) или курса (техникум, вуз) при регистрации и в профиле; '' - для ЧВВМУ */
function crsGradeSel(id, cur) {
  const G = CRS_GR[typeof orgP === 'function' ? orgP().kind : 'vvmu']; if (!G) return '';
  const o = []; for (let g = G.min; g <= G.max; g++) o.push(`<option value="${g}" ${+cur === g ? 'selected' : ''}>${g} ${G.w.toLowerCase()}</option>`);
  return `<label class="field">${G.lbl || G.w}<select id="${id}" aria-label="${G.lbl || G.w}">${cur ? '' : '<option value="">- выберите -</option>'}${o.join('')}</select></label>`;
}
/* по номеру группы «8Б» сразу подставить класс, пока его не выбрали руками */
function crsGradeAuto(grpEl, selId) {
  const s = document.getElementById(selId); if (!s || s.dataset.hand) return;
  const g = profGrade({ group: grpEl.value }); if (!g || +s.value === g) return;
  s.value = String(g); const b = s.nextElementSibling; if (b && b.classList.contains('fzs') && typeof fzsLabel === 'function') fzsLabel(s, b);
}
document.addEventListener('input', e => {
  const t = e.target; if (!t || !t.id) return;
  if (t.id === 'np-group') crsGradeAuto(t, 'np-grade'); else if (t.id === 'pf-group') crsGradeAuto(t, 'pf-grade');
  else if (t.id === 'np-grade' || t.id === 'pf-grade') t.dataset.hand = '1';
});
const crsGradeOf = id => { const s = document.getElementById(id); return s && s.value ? +s.value : null; };
/* курс для типа заведения и класса: ЧВВМУ - всегда свой курс; школа, техникум, вуз - по классу или курсу */
function crsFor(kind, grade) {
  const L = crsList().filter(x => (x.kinds || []).includes(kind)); if (!L.length) return crsList()[0] || { id: 'none', topics: [], labs: [], sims: [] };
  return (grade && L.find(x => (x.grades || []).includes(+grade))) || L[0];
}
var CRS_LAST = null, LD_ON = false;   // var: функции ниже зовут их и до своего объявления (один общий сценарий)
function crsResolve() {
  const L = crsList(), c = crsGet(), k = typeof orgP === 'function' ? orgP().kind : 'vvmu';
  if (typeof PROFILE !== 'undefined' && PROFILE && (typeof SCREEN === 'undefined' || SCREEN !== 'teacher') && CRS_GR[k]) return crsFor(k, profGrade(PROFILE));
  return L.find(x => x.id === c.id && (x.kinds || []).includes(k)) || crsFor(k, null);
}
/* встроенный курс сейчас: у обучающегося - его класса, у преподавателя - выбранный во вкладке «Курс» */
function crsBase() {
  const B = crsResolve();
  if (CRS_LAST !== B.id) { CRS_LAST = B.id; if (LD_ON) ldSync(); }   // другой курс - другие встроенные работы-описания
  return B;
}
/* состав курса правится отдельно у каждого курса (offs[id]); прежний общий off - у курса, что был выбран */
function crsOffs(id) { const c = crsGet(); return (c.offs && c.offs[id]) || ((c.id || (crsList()[0] || {}).id) === id && c.off) || {}; }
const crsOff = k => new Set(((crsOffs(crsBase().id)[k]) || []).map(String));
/* что входит в курс: встроенный состав минус выключенное преподавателем; свои ЛР преподавателя - всегда, пока не выключены */
const crsOwnLab = n => ldDefs().some(x => x.n === +n);
const crsLabOn = n => !crsOff('labs').has(String(n)) && (crsOwnLab(n) || !crsBase().labs || crsBase().labs.includes(+n));
const crsTopics = () => { const off = crsOff('topics'); return (crsBase().topics || []).filter(t => t.test !== false).map(t => t.n).filter(n => !off.has(String(n))); };
const topicOn = n => { const L = crsBase().topics; return !L || !L.length || crsTopics().includes(+n); };
const crsTopicT = n => ((crsBase().topics || []).find(t => t.n === +n) || {}).t || '';   // название темы так, как в программе курса
/* паспорт курса: встроенный пакет + правки преподавателя */
const CRS_TXT = ['title', 'for', 'level', 'hours', 'about'];
function crsPass() { const c = crsGet(), B = crsBase(), P = Object.assign({}, B), own = c.id === B.id || (!c.id && B === crsList()[0]); CRS_TXT.forEach(k => { if (own && typeof c[k] === 'string' && c[k].trim()) P[k] = c[k].trim(); }); return P; }
/* своя отметка вместо стандартной галочки: скруглённый маркер, «птичка» дорисовывается при включении */
const CRS_X = '<i class="crs-x" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.2 4.2L19 7"/></svg></i>';
const simsOn = () => { const off = crsOff('sims'), B = crsBase().sims; return SIMS.filter(x => !off.has(x[0]) && (!B || B.includes(x[0]))); };
/* входной и выходной контроль: разделы школьной физики, которые уже пройдены к этому классу (7 класс - контроля нет) */
const crsEntrySec = () => { const E = crsBase().entry; return Array.isArray(E) ? E : null; };
const entryOn = () => { const E = crsEntrySec(); return !E || E.length > 0; };
function crsSave(c) {
  c.at = new Date().toISOString(); delete c.from; store.set(CRS_KEY, c); CRS_C = null; ldSync();
  if (typeof netLocSet === 'function') netLocSet('cdirty', true);   // сеть: состав курса уйдёт на компьютеры класса (net.js)
}
/* курс, который преподаватель смотрит и правит (у школы - по классам, состав каждого класса свой) */
function crsPick(id) { const c = Object.assign({}, crsGet()); if (!c.offs && c.off) { c.offs = { [c.id || crsList()[0].id]: c.off }; } delete c.off; c.id = id; crsSave(c); }
function crsSet(k, v) { const c = Object.assign({}, crsGet()); if (v === '' || v == null) delete c[k]; else c[k] = v; if (!c.id) c.id = crsBase().id; crsSave(c); }
function crsOffSet(fn) {
  const c = Object.assign({}, crsGet()), id = crsBase().id, offs = Object.assign({}, c.offs || {});
  if (!c.offs && c.off) offs[c.id || crsList()[0].id] = c.off;
  const off = Object.assign({ labs: [], sims: [], topics: [] }, offs[id] || {}); fn(off); offs[id] = off; c.offs = offs; delete c.off; crsSave(c);
}
function crsToggle(kind, id) {
  const s = String(id), L = (crsOff(kind) ? [...crsOff(kind)] : []);
  if (kind === 'topics' && !L.includes(s) && crsTopics().length <= 1) return false;   // хоть одна тема - иначе тестам и экзамену не из чего брать вопросы
  crsOffSet(off => { off[kind] = L.includes(s) ? L.filter(x => x !== s) : L.concat(s); }); return true;
}
/* «все» / «ничего» по разделу: курс с нуля - выключить встроенное и собрать своё; темы - не меньше одной */
function crsAll(kind, ids, on) {
  const S = ids.map(String), L = [...crsOff(kind)];
  crsOffSet(off => { off[kind] = on ? L.filter(x => !S.includes(x)) : [...new Set(L.concat(kind === 'topics' ? S.slice(1) : S))]; });
}
const crsSig = d => hmac256(SIG_KEY, JSON.stringify(['fzn-course', d.course || {}, d.at || '', d.by || '']));
/* принять состав курса из сети или из файла: только строки, числа и описания ЛР (они компилируются заново) */
function crsClean(x) {
  const n = {}; if (!x || typeof x !== 'object') return n;
  CRS_TXT.concat('id').forEach(k => { if (typeof x[k] === 'string') n[k] = x[k].slice(0, 400); });
  const off = x.off || {}; n.off = { labs: (Array.isArray(off.labs) ? off.labs : []).map(String).slice(0, 200), sims: (Array.isArray(off.sims) ? off.sims : []).map(String).slice(0, 50), topics: (Array.isArray(off.topics) ? off.topics : []).map(String).slice(0, 30) };
  n.labs = (Array.isArray(x.labs) ? x.labs : []).map(ldClean).filter(Boolean).slice(0, 40);
  const oc = o => ({ labs: (Array.isArray(o.labs) ? o.labs : []).map(String).slice(0, 200), sims: (Array.isArray(o.sims) ? o.sims : []).map(String).slice(0, 50), topics: (Array.isArray(o.topics) ? o.topics : []).map(String).slice(0, 30) });
  if (x.offs && typeof x.offs === 'object') { n.offs = {}; Object.keys(x.offs).slice(0, 30).forEach(k => { if (/^[\w-]{1,40}$/.test(k) && x.offs[k] && typeof x.offs[k] === 'object') n.offs[k] = oc(x.offs[k]); }); }
  return n;
}
function crsFromNet(d, force) {
  const c = store.get(CRS_KEY, null) || {}; if (!d || !d.course || (!force && String(d.at || '') <= String(c.at || ''))) return false;
  const n = crsClean(d.course); n.at = d.at; n.from = d.by || ''; store.set(CRS_KEY, n); CRS_C = null; ldSync(); return true;
}
/* файл пакета курса: паспорт, состав, свои ЛР; у преподавателя — ещё свои конспекты, задачи и исправления вопросов тестов */
function crsFileText(extra) {
  const c = store.get(CRS_KEY, null) || {}, me = typeof netMe === 'function' ? netMe() : null, P = crsPass();
  const course = Object.assign(crsClean(c), { id: P.id || 'course' }); CRS_TXT.forEach(k => { if (P[k] && !course[k]) course[k] = P[k]; });
  const d = { format: CRS_FMT, v: 1, at: c.at || new Date().toISOString(), by: me ? me.fio : '', course }; d.sig = crsSig(d);
  if (extra) d.extra = extra;   // конспекты, задачи и исправления вопросов несут свои подписи (fz-notes, fz-tasks, fz-qfix)
  return JSON.stringify(d);
}
function crsImport(text) {
  let d = null; try { d = JSON.parse(text); } catch (e) { d = null; }
  if (!d || d.format !== CRS_FMT || !d.course || typeof d.course !== 'object') return toast('Это не файл пакета курса.', 'bad');
  if (d.sig !== crsSig(d)) return toast('Пакет курса изменён вне программы - не принят.', 'bad');
  crsFromNet(d, true); const x = d.extra || {}, nl = ldDefs().length;
  if (typeof x.notes === 'string' && typeof knImport === 'function') knImport(x.notes);
  if (typeof x.qfix === 'string' && typeof qfImport === 'function') qfImport(x.qfix);   // исправления вопросов тестов - со своей подписью (fz-qfix)
  if (typeof x.tasks === 'string' && typeof fzChunk === 'function') fzChunk('work').then(() => (SCREEN === 'teacher' ? tbImportFile : tkImportFile)(x.tasks));
  render(); toast(`${ic('circle-check')} Курс принят: ${esc(crsPass().title || 'курс')}${nl ? ` · своих лабораторных работ: ${nl}` : ''}.`, 'ok');
}

/* ---------- лабораторная работа описанием ---------- */
/* описание — только тексты (src), как их набрал преподаватель; всё остальное программа строит сама */
const LD_SRC = ['title', 'short', 'aim', 'sec', 'topic', 'equip', 'hod', 'prep', 'theory', 'safety', 'consts', 'exps', 'calc', 'result', 'graph', 'concl', 'admit', 'cq'];
function ldClean(x) {
  if (!x || typeof x !== 'object' || !x.src || typeof x.src !== 'object') return null;
  const src = {}; LD_SRC.forEach(k => { if (typeof x.src[k] === 'string') src[k] = x.src[k].slice(0, 20000); });
  const n = Math.round(+x.n); if (!(n >= 15 && n <= 99)) return null;
  return { id: String(x.id || 'ld' + n).slice(0, 40), n, at: String(x.at || ''), src };
}
const ldDefs = () => (crsGet().labs || []);
/* встроенные работы-описания (course/labs.json, вставляет build.py): номера 41+, у каждого курса - свои */
const CRS_LD = typeof COURSE_LD !== 'undefined' ? COURSE_LD : [];
const ldCourse = () => { const L = crsBase().labs || []; return CRS_LD.filter(x => L.includes(x.n)).map(x => ({ id: 'crs' + x.n, n: x.n, at: 'v' + (x.v || 1), src: x.src, builtin: true })); };
const LD_REG = {};          // n → id описания, зарегистрированного в реестре работ
const ldLines = s => String(s || '').split('\n').map(x => x.trim()).filter(Boolean);
const ldParts = s => s.split(';').map(x => x.trim());
const ldNum = s => { const v = typeof fmNumber === 'function' ? fmNumber(s) : parseFloat(String(s).replace(',', '.')); return Number.isFinite(v) ? v : NaN; };
/* обозначение величины: «R_A», «Δt», «T_ср» → ключ, как его видит разбор формул; html — с нижним индексом */
function ldKey(s) {
  const P = fmParse(s); if (P.sides.length !== 1 || P.sides[0].unit) throw new Error(`«${s}» - не обозначение величины`);
  const a = P.sides[0].ast; if (a.t !== 'sym') throw new Error(`«${s}» - не обозначение величины (одна буква, можно с индексом: R_A, T_ср)`);
  return fmKey(a.n, a.sub) + (a.pr || '');
}
const ldSymH = k => esc(k).replace(/_(.+)$/, '<sub>$1</sub>');
const ldParas = s => String(s || '').split(/\n\s*\n/).map(p => p.trim()).filter(Boolean).map(p => `<p>${esc(p).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\n/g, '<br>')}</p>`).join('');
/* вопросы: блоки через пустую строку; первая строка — вопрос, «+» — верный ответ, «-» — неверные */
function ldQs(s, what) {
  const out = [], errs = [];
  String(s || '').split(/\n\s*\n/).map(b => b.trim()).filter(Boolean).forEach((b, i) => {
    const L = b.split('\n').map(x => x.trim()).filter(Boolean), q = L[0], ok = L.filter(x => /^\+/.test(x)).map(x => x.slice(1).trim()), no = L.filter(x => /^[-−–]/.test(x)).map(x => x.slice(1).trim());
    if (ok.length !== 1 || no.length < 1) errs.push(`${what}, вопрос ${i + 1}: нужен один верный ответ (строка с «+») и хотя бы один неверный (строки с «-»)`);
    else out.push([q, ok[0], no.slice(0, 3)]);
  });
  return { list: out, errs };
}
/* описание → работа для движка labs-e.js; errs — что поправить в описании */
function ldCompile(src0) {
  const src = src0 || {}, errs = [], E = m => errs.push(m);
  const title = (src.title || '').trim(); if (!title) E('Нет названия работы');
  const aim = (src.aim || '').trim(); if (!aim) E('Нет цели работы');
  const consts = {}, constL = [], known = new Map();   // ключ → { kind: 'c' | 'm' | 'r' | 's', exp }
  ldLines(src.consts).forEach(l => {
    const [h, name = '', unit = ''] = ldParts(l), m = h.match(/^(.+?)=(.+)$/); if (!m) return E(`Постоянная «${l}»: нужно «обозначение = число; название; единица»`);
    try { const k = ldKey(m[1].trim()), v = ldNum(m[2].trim()); if (!Number.isFinite(v)) return E(`Постоянная ${k}: значение не число`);
      consts[k] = v; constL.push({ k, v, name, unit }); known.set(k, { kind: 'c' }); } catch (e) { E(e.message); }
  });
  /* опыты: блоки через пустую строку; первая строка «Название; число строк», дальше столбцы «обозначение; название; единица; мин; макс; знаков» */
  const exps = [];
  String(src.exps || '').split(/\n\s*\n/).map(b => b.trim()).filter(Boolean).forEach((b, i) => {
    const L = b.split('\n').map(x => x.trim()).filter(Boolean), [t0, n0] = ldParts(L[0]), need = Math.round(ldNum(n0 || '3'));
    if (!(need >= 1 && need <= 12)) E(`Опыт ${i + 1}: число измерений - от 1 до 12`);
    const cols = [];
    L.slice(1).forEach(l => {
      const [s, name = '', unit = '', mn = '', mx = '', dd = ''] = ldParts(l);
      try { const k = ldKey(s); if (known.has(k)) return E(`Опыт ${i + 1}: обозначение ${k} уже занято`);
        const min = mn === '' ? -Infinity : ldNum(mn), max = mx === '' ? Infinity : ldNum(mx), d = dd === '' ? 2 : Math.round(ldNum(dd));
        if (Number.isNaN(min) || Number.isNaN(max) || !(d >= 0 && d <= 6)) return E(`Опыт ${i + 1}, ${k}: пределы и число знаков - числами`);
        cols.push({ k, name, unit, min, max, d }); known.set(k, { kind: 'm', exp: i }); } catch (e) { E(`Опыт ${i + 1}: ${e.message}`); }
    });
    if (!cols.length) E(`Опыт ${i + 1}: нет ни одной измеряемой величины`);
    exps.push({ id: 'e' + i, title: t0 || `Опыт ${i + 1}`, need: need >= 1 && need <= 12 ? need : 3, cols });
  });
  if (!exps.length) E('Нет ни одного опыта');
  /* обработка: «T = t/N; период; с; 2 %», «T_ср = среднее(T)», «ΔT = полуразмах(T)» */
  const calc = [];
  ldLines(src.calc).forEach(l => {
    const [h, name = '', unit = '', tl = ''] = ldParts(l), m = h.match(/^(.+?)=(.+)$/); if (!m) return E(`Обработка «${l}»: нужно «обозначение = формула; название; единица»`);
    let k; try { k = ldKey(m[1].trim()); } catch (e) { return E(e.message); }
    if (known.has(k)) return E(`Обработка: обозначение ${k} уже занято`);
    const tol = tl === '' ? 2 : ldNum(tl.replace('%', '')); if (!(tol > 0 && tol <= 50)) return E(`Обработка, ${k}: допуск - от 0 до 50 %`);
    const f = m[2].trim(), ag = f.match(/^(среднее|полуразмах)\s*\((.+)\)$/i), it = { k, name, unit, tol, f };
    if (ag) {
      let of; try { of = ldKey(ag[2].trim()); } catch (e) { return E(`Обработка, ${k}: ${e.message}`); }
      const w = known.get(of); if (!w || (w.kind !== 'm' && w.kind !== 'r')) return E(`Обработка, ${k}: ${ag[1].toLowerCase()} можно найти только по величине из таблицы опыта (${of} - нет такой)`);
      Object.assign(it, { kind: /^с/i.test(ag[1]) ? 'mean' : 'half', of, exp: w.exp }); known.set(k, { kind: 's' });
    } else {
      let P; try { P = fmParse(f); if (P.sides.length !== 1 || P.sides[0].unit) throw new Error('в формуле только правая часть, без единиц'); } catch (e) { return E(`Обработка, ${k}: ${e.message}`); }
      const syms = [...fmSyms(P.sides[0].ast)], unk = syms.filter(s => !known.has(s)); if (unk.length) return E(`Обработка, ${k}: неизвестная величина ${unk.join(', ')} - сначала её надо измерить, задать постоянной или вычислить выше`);
      const ex = [...new Set(syms.map(s => known.get(s)).filter(w => w.kind === 'm' || w.kind === 'r').map(w => w.exp))];
      if (ex.length > 1) return E(`Обработка, ${k}: в одной формуле величины из разных опытов - сначала найдите средние`);
      Object.assign(it, { ast: P.sides[0].ast, kind: ex.length ? 'row' : 'one', exp: ex[0] });
      known.set(k, ex.length ? { kind: 'r', exp: ex[0] } : { kind: 's' });
    }
    calc.push(it);
  });
  if (!calc.length) E('Нет ни одной формулы обработки');
  const result = String(src.result || '').split(/[,;]/).map(x => x.trim()).filter(Boolean).map(s => { try { return ldKey(s); } catch (e) { E(`Результат: ${e.message}`); return ''; } }).filter(Boolean);
  result.forEach(k => { if (!calc.some(c => c.k === k)) E(`Результат: ${k} - нет такой величины в обработке`); });
  let graph = null; const gs = ldParts(String(src.graph || '').trim());
  if (gs[0] && gs[1]) { try { const x = ldKey(gs[0]), y = ldKey(gs[1]), wx = known.get(x), wy = known.get(y);
    if (!wx || !wy || wx.exp == null || wx.exp !== wy.exp) E('График: обе величины должны быть из таблицы одного опыта'); else graph = { x, y, exp: wx.exp }; } catch (e) { E(`График: ${e.message}`); } }
  const A = ldQs(src.admit, 'Допуск'), C = ldQs(src.cq, 'Защита'); errs.push(...A.errs, ...C.errs);
  if (A.list.length < 4) E('Допуск: нужно не меньше 4 вопросов');
  if (C.list.length < 4) E('Защита: нужно не меньше 4 вопросов');
  const equip = ldLines(src.equip).map(l => { const [a, b = '', c = ''] = ldParts(l); return [a, b || '—', c || '—']; });
  if (!equip.length) E('Нет оборудования');
  const topic = Math.round(ldNum(src.topic || '0'));
  return { errs, title, aim, short: (src.short || '').trim() || title.split(/\s+/).slice(0, 3).join(' '), sec: (src.sec || '').trim() || 'Своя работа', topic: topic >= 1 && topic <= 99 ? topic : 0,
    equip, hod: ldLines(src.hod), prep: ldLines(src.prep), theory: src.theory || '', safety: src.safety || '', consts, constL, exps, calc, result, graph, concl: (src.concl || '').trim(), admit: A.list, cq: C.list };
}
/* значения обработки по записям курсанта (для проверки его чисел, отчёта и сводки) */
function ldCalc(C, S) {
  const o = { $rows: {} }, env = Object.assign({}, C.consts), rowEnv = C.exps.map((E, i) => (S.rows[E.id] || []).map(r => Object.assign({}, r)));
  const ev = (ast, e) => { try { return fmEval(ast, e); } catch (er) { return NaN; } };
  C.calc.forEach(it => {
    if (it.kind === 'row') { const R = rowEnv[it.exp]; o.$rows[it.k] = R.map((r, j) => { const v = ev(it.ast, Object.assign({}, env, r)); r[it.k] = v; o[it.k + '#' + j] = v; return v; }); return; }
    if (it.kind === 'one') { const v = ev(it.ast, env); env[it.k] = o[it.k] = v; return; }
    const xs = rowEnv[it.exp].map(r => r[it.of]).filter(Number.isFinite), v = !xs.length ? NaN : it.kind === 'mean' ? xs.reduce((a, b) => a + b, 0) / xs.length : (Math.max(...xs) - Math.min(...xs)) / 2;
    env[it.k] = o[it.k] = v;
  });
  o.$env = rowEnv; return o;
}
const ldUnit = u => (u ? ', ' + esc(u) : '');
/* обложка своей работы — рисунок в коде: колба и номер */
function ldCover(n, C, noNum) {
  const t = esc((C.short || '').slice(0, 26));
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1E4E79"/><stop offset="1" stop-color="#0E2A44"/></linearGradient></defs><rect width="320" height="180" fill="url(#g)"/>
    <g fill="none" stroke="#F2B544" stroke-width="5" stroke-linejoin="round"><path d="M138 40h44M148 40v38l-34 58a10 10 0 0 0 9 15h74a10 10 0 0 0 9-15l-34-58V40"/></g><path d="M124 120h72l12 21a6 6 0 0 1-5 9h-86a6 6 0 0 1-5-9z" fill="#3FA7D6" opacity=".85"/>
    <circle cx="150" cy="128" r="5" fill="#fff" opacity=".7"/><circle cx="170" cy="138" r="3.5" fill="#fff" opacity=".6"/><text x="300" y="40" text-anchor="end" font-family="Golos UI, sans-serif" font-size="34" font-weight="700" fill="#fff" opacity=".9">${noNum ? '' : n}</text>
    <text x="20" y="168" font-family="Golos UI, sans-serif" font-size="15" fill="#DCE8F5">${t}</text></svg>`);
}
/* описание → D для leRegister */
function ldMake(n, C, builtin) {   // builtin - работа курса (школа): номер на обложке не рисуется, у ученика он по порядку в программе
  const mk = id => C.exps.find(e => e.id === id);
  const D = {
    title: C.title, short: C.short, aim: C.aim, icon: 'flask-conical', ld: true, cover: ldCover(n, C, builtin),
    hidden: () => ({}), rig0: () => ({ pk: {} }),
    prep: {
      view: () => leCard('Подготовка установки', `<p class="mute small">Соберите установку на лабораторном столе по описанию и схеме. Отметьте каждый выполненный шаг и нажмите «Проверить».</p>`),
      ctl: S => (C.prep.length ? C.prep : ['Проверить комплектность оборудования по списку', 'Собрать установку по описанию', 'Проверить приборы: нулевые показания, пределы измерения'])
        .map((t, i) => `<button class="crs-i ld-pk ${S.rig.pk && S.rig.pk[i] ? 'on' : 'off'}" data-le="ctl" data-c="pk" data-v="${i}" aria-pressed="${!!(S.rig.pk && S.rig.pk[i])}">${CRS_X}<span>${esc(t)}</span></button>`).join(''),
      check: S => (C.prep.length ? C.prep : [0, 1, 2]).map((t, i) => (S.rig.pk && S.rig.pk[i] ? '' : `не отмечен шаг ${i + 1}`)).filter(Boolean)
    },
    act(S, c, v) { if (c === 'pk') { S.rig.pk = S.rig.pk || {}; S.rig.pk[v] = !S.rig.pk[v]; S.prepOk = false; } return ''; },
    exps: C.exps.map((E, i) => ({
      id: E.id, tab: C.exps.length > 1 ? `Опыт ${i + 1}` : 'Опыт', need: E.need, title: E.title, tableTitle: `Таблица ${i + 1}. ${E.title}`,
      desc: () => `Выполните на установке ${E.need} ${E.need === 1 ? 'измерение' : E.need < 5 ? 'измерения' : 'измерений'} и записывайте показания приборов: ${E.cols.map(c => `${c.k}${c.name ? ' - ' + c.name : ''}${c.unit ? ', ' + c.unit : ''}`).join('; ')}.`,
      cols: E.cols.map(c => ({ k: c.k, label: `${ldSymH(c.k)}${ldUnit(c.unit)}`, ph: '', tol: 0, d: c.d,
        err: `${c.k}: нужно число${Number.isFinite(c.min) && Number.isFinite(c.max) ? ` от ${leSig(c.min, 6)} до ${leSig(c.max, 6)}` : Number.isFinite(c.min) ? ` не меньше ${leSig(c.min, 6)}` : Number.isFinite(c.max) ? ` не больше ${leSig(c.max, 6)}` : ''} (предел прибора)` })),
      ctl: () => '', hint: (S, k) => `Измерение ${k + 1} из ${E.need}: снимите показания приборов на установке и запишите их.`,
      truth: S => { const t = {}; E.cols.forEach(c => { const u = lwNum(S.inp['r_' + E.id + '_' + c.k]); t[c.k] = Number.isFinite(u) && u >= c.min && u <= c.max ? u : NaN; }); return t; }
    })),
    draw(c, S, st) {   // общий вид: доска с названием и ходом опыта, приборы на столе
      leRR(c, 40, 26, 500, 150, 10); c.fillStyle = '#1F3B2E'; c.fill(); c.strokeStyle = '#8A6A3B'; c.lineWidth = 6; c.stroke();
      leText(c, `ЛР № ${n}`, 290, 52, { size: 13, color: '#E9F3EC', weight: 700 });
      const tw = C.title.length > 46 ? C.title.slice(0, 45) + '…' : C.title; leText(c, tw, 290, 76, { size: 14, color: '#FFFFFF', weight: 700 });
      const E = mk(st);
      if (E) { const k = (S.rows[E.id] || []).length; leText(c, `${E.title}: записано ${k} из ${E.need}`, 290, 112, { size: 12, color: '#CFE8D6' });
        leText(c, E.cols.map(x => x.k + (x.unit ? ', ' + x.unit : '')).join('   ·   '), 290, 140, { size: 12, color: '#F2D28A', weight: 700 }); }
      else leText(c, 'Соберите установку по описанию', 290, 120, { size: 12, color: '#CFE8D6' });
      const eq = C.equip.slice(0, 4), w = Math.min(130, 520 / Math.max(1, eq.length) - 14);
      eq.forEach((x, i) => { const cx = 30 + (520 / eq.length) * (i + .5), y = 300; const h = leImg(c, 'miniblock', cx - w / 2, y, w, .55);
        leText(c, String(i + 1), cx, y + h / 2, { size: 18, color: '#1D2633', weight: 800 });
        const nm = x[0].length > 22 ? x[0].slice(0, 21) + '…' : x[0]; leText(c, nm, cx, y + h + 14, { size: 10 }); });
    },
    calc: S => ldCalc(C, S),
    tables: (() => { const T = {}; let t = 1;
      C.exps.forEach((E, i) => { const its = C.calc.filter(x => x.kind === 'row' && x.exp === i); if (its.length) T[t++] = { exp: i, its }; });
      const one = C.calc.filter(x => x.kind !== 'row'); if (one.length) T[t] = { its: one };
      return T; })(),
    tol: k => { const it = C.calc.find(x => x.k === k.split('#')[0]); return { rel: (it ? it.tol : 2) / 100, abs: 1e-12 }; },
    procView(S, o, I) {
      return Object.entries(D.tbl).map(([t, T]) => {
        const fl = T.its.map(it => `${ldSymH(it.k)} = ${esc(it.f)}${it.name ? ` <span class="mute">(${esc(it.name)})</span>` : ''}`).join('; ');
        if (T.exp != null) { const E = C.exps[T.exp], R = S.rows[E.id] || [];
          return leCard(`Таблица ${+t + C.exps.length}. Обработка: ${esc(E.title.toLowerCase())}`, `<p class="mute small">${fl}. Допуск при проверке - ${T.its[0].tol} %.</p><div class="lw-scroll"><table class="lw-tbl"><tr><th>№</th>${E.cols.map(c => `<th>${ldSymH(c.k)}${ldUnit(c.unit)}</th>`).join('')}${T.its.map(it => `<th>${ldSymH(it.k)}${ldUnit(it.unit)}</th>`).join('')}</tr>
            ${R.map((r, j) => `<tr><td>${j + 1}</td>${E.cols.map(c => `<td>${leFix(r[c.k], c.d)}</td>`).join('')}${T.its.map(it => `<td>${I(it.k + '#' + j)}</td>`).join('')}</tr>`).join('')}</table></div>${lePCheck(t)}`); }
        return leCard(`Итоговые величины`, `<p class="mute small">${fl}.${C.constL.length ? ` Постоянные: ${C.constL.map(x => `${ldSymH(x.k)} = ${leSig(x.v, 6)}${x.unit ? ' ' + esc(x.unit) : ''}`).join('; ')}.` : ''}</p>
          <div class="lw-row" style="flex-wrap:wrap">${T.its.map(it => `<label>${ldSymH(it.k)}${ldUnit(it.unit)} ${I(it.k)}</label>`).join('')}</div>${lePCheck(t)}`);
      }).join('');
    },
    result: o => C.result.map(k => { const it = C.calc.find(x => x.k === k); return `${k} = ${leSig(o[k], 3)}${it && it.unit ? ' ' + it.unit : ''}`; }).join('; '),
    nums: o => Object.fromEntries(C.result.map(k => [k, o[k]])),
    concl(S, o) {
      const res = D.result(o);
      if (C.concl) return C.concl.replace(/\{([^{}]+)\}/g, (m, s) => { try { const k = ldKey(s.trim()); return Number.isFinite(o[k]) ? leSig(o[k], 3).replace(/\.$/, '') : m; } catch (e) { return m; } });
      return `В работе «${C.title}» ${C.aim.replace(/^[А-ЯЁ]/, ch => ch.toLowerCase()).replace(/\.$/, '')}. По результатам измерений получено: ${res}. ` + 'Расхождение результатов отдельных измерений объясняется погрешностями приборов и округлением показаний.';
    },
    sum: (S, o) => ({
      what: esc(C.aim), res: leTbl(['', 'значение'], C.result.map(k => { const it = C.calc.find(x => x.k === k) || {}; return [`${ldSymH(k)}${it.name ? ', ' + esc(it.name) : ''}${ldUnit(it.unit)}`, leSig(o[k], 3)]; }), 'tt sum-t'),
      concl: esc(D.result(o)), why: C.calc.map(it => `${ldSymH(it.k)} = ${esc(it.f)}`).join('; '),
      err: 'Погрешности измерительных приборов (класс точности, цена деления), округление показаний, разброс значений в повторных измерениях.', qs: [0, 1, 2, 3].filter(i => i < C.cq.length) }),
    equip: () => C.equip,
    scheme: () => `<svg class="lwr-svg scheme" viewBox="0 0 520 150" aria-hidden="true">${C.equip.slice(0, 6).map((x, i, a) => { const w = 500 / a.length, cx = 10 + w * (i + .5);
      return `<rect x="${cx - w / 2 + 8}" y="40" width="${w - 16}" height="56" rx="6" fill="none" stroke="#000" stroke-width="1.5"/><text x="${cx}" y="74" font-size="20" text-anchor="middle">${i + 1}</text>${i ? `<line x1="${cx - w / 2 - 8}" y1="68" x2="${cx - w / 2 + 8}" y2="68" stroke="#000" stroke-width="1.5"/>` : ''}`; }).join('')}</svg>`,
    schemeCap: C.equip.map((x, i) => `${i + 1} - ${x[0]}`).join('; '),
    results: (S, o) => C.exps.map((E, i) => { const R = S.rows[E.id] || [];
      return `<p class="small b">Таблица ${i + 1}. ${esc(E.title)}</p>` + leTbl(['№', ...E.cols.map(c => `${ldSymH(c.k)}${ldUnit(c.unit)}`)], R.map((r, j) => [j + 1, ...E.cols.map(c => leFix(r[c.k], c.d))])); }).join(''),
    formulas: C.calc.map(it => `<p>${ldSymH(it.k)} = ${esc(it.f)}${it.name ? ` - ${esc(it.name)}` : ''}${ldUnit(it.unit)}</p>`).join(''),
    calcText: (S, o) => C.calc.map(it => it.kind === 'row'
      ? `<p class="small">${(o.$rows[it.k] || []).map((v, j) => `${ldSymH(it.k)}<sub>${j + 1}</sub> = ${leSig(v, 4)}`).join('; ')}${it.unit ? ' ' + esc(it.unit) : ''}</p>`
      : `<p class="small">${ldSymH(it.k)} = ${esc(it.f)} = ${leSig(o[it.k], 4)}${it.unit ? ' ' + esc(it.unit) : ''}</p>`).join(''),
    graph(S, o) {
      const G = C.graph; if (!G) return '<p class="small c">В этой работе график не строится.</p>';
      const R = (o.$env || [])[G.exp] || [], pts = R.map(r => [r[G.x], r[G.y]]).filter(p => p.every(Number.isFinite)).sort((a, b) => a[0] - b[0]);
      return pts.length ? leGraphSvg({ series: [{ pts, col: '#1f4fd8', line: true, name: 'измерения' }], xl: G.x, yl: G.y, xmin: Math.min(0, ...pts.map(p => p[0])), ymin: Math.min(0, ...pts.map(p => p[1])) }) : '';
    },
    graphCap: C.graph ? `Зависимость ${C.graph.y} от ${C.graph.x} по результатам измерений.` : '',
    hod: C.hod.length ? C.hod : ['Изучить теорию и описание установки, сдать допуск.', 'Собрать установку и подготовить приборы.', ...C.exps.map(E => `Выполнить опыт «${E.title}» и записать результаты в таблицу.`), 'Обработать результаты, сделать выводы, ответить на контрольные вопросы.'],
    text: {
      theory: ldParas(C.theory) || '<p class="mute">Теория к работе - в методических указаниях кафедры.</p>',
      equip: `<p><b>Оборудование:</b></p><ol>${C.equip.map(x => `<li>${esc(x[0])}${x[1] !== '—' ? ` (предел ${esc(x[1])}${x[2] !== '—' ? `, погрешность ${esc(x[2])}` : ''})` : ''}</li>`).join('')}</ol>`,
      safety: ldParas(C.safety) || '<p>Работу начинают с разрешения преподавателя. Установку собирают и меняют только при выключенном питании. Неисправный прибор не включают - сообщают преподавателю. После работы приборы выключают и приводят рабочее место в порядок.</p>'
    },
    admit: C.admit.slice(), cq: C.cq.slice()
  };
  D.tbl = D.tables; D.tables = Object.fromEntries(Object.entries(D.tbl).map(([t, T]) => [t, T.exp != null ? T.its.flatMap(it => (Array.from({ length: C.exps[T.exp].need }, (_, j) => it.k + '#' + j))) : T.its.map(it => it.k)]));
  /* в таблице обработки столько строк, сколько записано измерений (их ровно need: опыт не закончится раньше) */
  return D;
}
/* регистрация своих работ: новые и изменённые — в реестр, удалённые — из реестра */
const ldQo = () => { try { return QORIG; } catch (e) { return null; } };   // guard.js ещё не загружен - он сам соберёт вопросы всех работ
function ldSync() {
  if (typeof leRegister !== 'function') return;
  const want = {}; ldDefs().forEach(x => { if (x && x.n >= 15 && !want[x.n]) want[x.n] = x; });
  ldCourse().forEach(x => { if (!want[x.n]) want[x.n] = x; });   // встроенные работы-описания курса (школа 7–11): только своего курса
  Object.keys(LD_REG).forEach(n => { const x = want[n]; if (!x || LD_REG[n] !== x.id + '@' + x.at) { delete LABS[n]; delete LE[n]; delete LD_REG[n]; const Q = ldQo(); if (Q) delete Q[n]; } });
  Object.values(want).forEach(x => {
    if (LD_REG[x.n] || (LABS[x.n] && !LE[x.n]) || (LE[x.n] && !LE[x.n].ld)) return;   // встроенные работы не заменяются
    const C = ldCompile(x.src); if (C.errs.length) return;
    try { leRegister(x.n, ldMake(x.n, C, x.builtin)); } catch (e) { return; }
    LD_REG[x.n] = x.id + '@' + x.at; LAB_SEC[x.n] = C.sec; if (C.topic) LAB_TOPIC[x.n] = C.topic; else delete LAB_TOPIC[x.n];
    const Q = ldQo(); if (Q) Q[x.n] = { admit: LABS[x.n].admit.slice(), cq: LABS[x.n].cq.slice() };
  });
}
LD_ON = true; ldSync();
