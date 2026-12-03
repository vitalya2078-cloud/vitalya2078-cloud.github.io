/* =====================================================================
   «Физпрактикум» · практические занятия: математика записи решения.
   Курсант набирает формулы в строку (как на калькуляторе): v = sqrt(2gh), Q = v·S, p_0 + rho g h = ...
   Здесь: разбор записи (fmParse), вывод в KaTeX с дробями «в два этажа» (fmTex), вычисление (fmEval),
   единицы измерения с приставками и степенями (unParse), перевод в СИ и сравнение величин.
   Без внешних библиотек; работает в WebView2 109 (Windows 7).
   ===================================================================== */
const FM_GREEK = { alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', Delta: 'Δ', epsilon: 'ε', eta: 'η', theta: 'θ', lambda: 'λ', mu: 'μ', nu: 'ν', xi: 'ξ',
  pi: 'π', rho: 'ρ', sigma: 'σ', tau: 'τ', phi: 'φ', omega: 'ω', Omega: 'Ω', chi: 'χ', psi: 'ψ', kappa: 'κ' };
const FM_TEXG = { 'α': '\\alpha', 'β': '\\beta', 'γ': '\\gamma', 'δ': '\\delta', 'Δ': '\\Delta', 'ε': '\\varepsilon', 'η': '\\eta', 'θ': '\\theta', 'λ': '\\lambda', 'μ': '\\mu', 'ν': '\\nu', 'ξ': '\\xi',
  'π': '\\pi', 'ρ': '\\rho', 'σ': '\\sigma', 'τ': '\\tau', 'φ': '\\varphi', 'ω': '\\omega', 'Ω': '\\Omega', 'χ': '\\chi', 'ψ': '\\psi', 'κ': '\\varkappa', 'υ': '\\upsilon' };
const FM_FN = { sqrt: 'sqrt', 'корень': 'sqrt', sin: 'sin', cos: 'cos', tg: 'tg', tan: 'tg', ctg: 'ctg', ln: 'ln', lg: 'lg', log: 'lg', exp: 'exp', arcsin: 'arcsin', asin: 'arcsin', arccos: 'arccos', acos: 'arccos', arctg: 'arctg', atan: 'arctg' };
const FM_WORDS = ['Re'];   // многобуквенные обозначения (число Рейнольдса)
const FM_SUP = { '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9', '⁻': '-' };
/* то, что курсант набирает латиницей, — сразу в греческие буквы и знаки (rho → ρ, * → ·) */
function fmTyping(s) {
  return String(s).replace(/\b(alpha|beta|gamma|delta|Delta|epsilon|eta|theta|lambda|mu|nu|xi|pi|rho|sigma|tau|phi|omega|Omega|chi|psi|kappa)(?![a-z])/g, (m, w) => FM_GREEK[w])
    .replace(/\*/g, '·').replace(/~=/g, '≈');
}
const FM_LET = /[A-Za-zα-ωΑ-ΩΔ]/;
/* ---------- лексер ---------- */
function fmLex(src) {
  const s = String(src).replace(/[  ]/g, ' ').replace(/[−–—]/g, '-').replace(/[×*∙•]/g, '·').replace(/÷|:/g, '/'), T = [];
  let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (c === ' ') { i++; continue; }
    if (/[0-9]/.test(c) || ((c === ',' || c === '.') && /[0-9]/.test(s[i + 1] || ''))) {
      let j = i; while (j < s.length && /[0-9.,]/.test(s[j])) j++;
      let num = s.slice(i, j); if (/[.,]$/.test(num)) { num = num.slice(0, -1); j--; }
      if ((num.match(/[.,]/g) || []).length > 1) throw fmErr('Непонятное число «' + num + '»');
      T.push({ k: 'n', v: parseFloat(num.replace(',', '.')), s: num }); i = j; continue;
    }
    if (c in FM_SUP) { let j = i, e = ''; while (j < s.length && s[j] in FM_SUP) e += FM_SUP[s[j++]]; T.push({ k: 'o', v: '^' }); T.push({ k: 'sup', v: e }); i = j; continue; }
    if (c === '√') { T.push({ k: 'f', v: 'sqrt' }); i++; continue; }
    if ('+-·/^()=≈[]{}'.includes(c)) { T.push({ k: 'o', v: c === '[' || c === '{' ? '(' : c === ']' || c === '}' ? ')' : c }); i++; continue; }
    if (c === '_') { T.push({ k: 'o', v: '_' }); i++; continue; }
    if (FM_LET.test(c) || /[А-Яа-яЁё°%]/.test(c)) {
      let j = i; while (j < s.length && /[A-Za-zА-Яа-яЁёα-ωΑ-ΩΔ°%]/.test(s[j])) j++;
      T.push({ k: 'w', v: s.slice(i, j) }); i = j; continue;
    }
    if (c === "'" || c === '′') { T.push({ k: 'o', v: "'" }); i++; continue; }
    throw fmErr('Непонятный знак «' + c + '»');
  }
  return T;
}
const fmErr = m => { const e = new Error(m); e.fm = true; return e; };
/* слово из букв: функция, греческая буква по имени или несколько однобуквенных величин подряд (gh → g·h) */
function fmWord(w) {
  if (FM_FN[w]) return [{ k: 'f', v: FM_FN[w] }];
  if (FM_GREEK[w]) return [{ k: 's', v: FM_GREEK[w] }];
  if (FM_WORDS.includes(w)) return [{ k: 's', v: w }];
  if (/[А-Яа-яЁё°%]/.test(w)) return [{ k: 'u', v: w }];
  const out = []; let i = 0;
  while (i < w.length) {
    if (w[i] === 'Δ' && i + 1 < w.length) { out.push({ k: 's', v: 'Δ' + w[i + 1] }); i += 2; continue; }
    out.push({ k: 's', v: w[i] }); i++;
  }
  return out;
}
/* ---------- разбор: строка → цепочка сторон «A = B ≈ C», у стороны может быть единица в конце ---------- */
function fmParse(src) {
  const raw = fmLex(src), T = [];
  for (let i = 0; i < raw.length; i++) {
    const t = raw[i];
    if (t.k === 'w') { const prev = T[T.length - 1];
      if (prev && prev.k === 'o' && prev.v === '_') { T.push({ k: 'sub', v: t.v }); continue; }
      T.push(...fmWord(t.v)); continue; }
    if (t.k === 'n' && T.length && T[T.length - 1].k === 'o' && T[T.length - 1].v === '_') { T.push({ k: 'sub', v: t.s }); continue; }
    T.push(t);
  }
  // единицы: всё, что начинается с русской буквы/°/% и идёт до «=» или конца стороны
  let p = 0;
  const sides = [], rels = [];
  function side() {
    const st = p; let unitFrom = -1;
    for (let q = p; q < T.length && !(T[q].k === 'o' && (T[q].v === '=' || T[q].v === '≈')); q++) if (T[q].k === 'u' && unitFrom < 0) unitFrom = q;
    let end = p; while (end < T.length && !(T[end].k === 'o' && (T[end].v === '=' || T[end].v === '≈'))) end++;
    const lim = unitFrom >= 0 ? unitFrom : end, sub = T.slice(st, lim);
    let unit = '';
    if (unitFrom >= 0) unit = fmUnitText(T.slice(unitFrom, end));
    if (!sub.length) throw fmErr('Пустая часть формулы');
    const ast = fmExpr(sub); p = end; return { ast, unit };
  }
  sides.push(side());
  while (p < T.length) { const r = T[p].v; p++; rels.push(r); if (p >= T.length) throw fmErr('После знака «' + r + '» ничего нет'); sides.push(side()); }
  return { sides, rels };
}
/* единица, набранная после числа: восстанавливаем текст из токенов («м/с²», «кг/м³», «Па·с») */
function fmUnitText(toks) {
  return toks.map(t => t.k === 'u' ? t.v : t.k === 'o' ? (t.v === '·' ? '·' : t.v) : t.k === 'sup' ? '^' + t.v : t.k === 'n' ? t.s : t.k === 's' ? t.v : t.v).join('').replace(/\^\^/g, '^');
}
function fmExpr(T) {
  let p = 0;
  const pk = () => T[p], isO = v => T[p] && T[p].k === 'o' && T[p].v === v;
  function expr() { let a = term(); while (isO('+') || isO('-')) { const o = T[p++].v; a = { t: 'op', o, a, b: term() }; } return a; }
  function term() {
    let a = unary();
    for (;;) {
      if (isO('·')) { p++; a = { t: 'op', o: '*', a, b: unary(), x: 1 }; continue; }
      if (isO('/')) { p++; a = { t: 'op', o: '/', a, b: unary() }; continue; }
      const t = pk(); if (t && (t.k === 'n' || t.k === 's' || t.k === 'f' || (t.k === 'o' && t.v === '('))) { a = { t: 'op', o: '*', a, b: power() }; continue; }
      return a;
    }
  }
  function unary() { if (isO('-')) { p++; return { t: 'neg', a: unary() }; } if (isO('+')) { p++; return unary(); } return power(); }
  function power() {
    let a = atom();
    if (isO('^')) { p++; if (pk() && pk().k === 'sup') { const e = T[p++].v; a = { t: 'op', o: '^', a, b: e === '-' ? fmBad() : (e[0] === '-' ? { t: 'neg', a: { t: 'num', v: +e.slice(1), s: e.slice(1) } } : { t: 'num', v: +e, s: e }) }; }
      else a = { t: 'op', o: '^', a, b: unaryPow() }; }
    return a;
  }
  function unaryPow() { if (isO('-')) { p++; return { t: 'neg', a: unaryPow() }; } return atom(); }
  function atom() {
    const t = pk(); if (!t) throw fmErr('Формула оборвана');
    if (t.k === 'n') { p++; return { t: 'num', v: t.v, s: t.s }; }
    if (t.k === 's') { p++; let sub = '';
      if (isO('_')) { p++; const u = pk(); if (!u || (u.k !== 'sub' && u.k !== 's' && u.k !== 'n')) throw fmErr('После «_» нужен индекс'); p++; sub = u.k === 'n' ? u.s : u.v; }
      let pr = ''; while (isO("'")) { p++; pr += "'"; }
      return { t: 'sym', n: t.v, sub, pr }; }
    if (t.k === 'f') { p++; const a = isO('(') ? atom() : power(); return { t: 'fn', f: t.v, a }; }
    if (isO('(')) { p++; const a = expr(); if (!isO(')')) throw fmErr('Не закрыта скобка'); p++; return { t: 'par', a }; }
    if (t.k === 'u') throw fmErr('Единицу «' + t.v + '» пишите в конце, после числа');
    throw fmErr('Лишний знак «' + (t.v || '') + '»');
  }
  const a = expr(); if (p < T.length) { const t = T[p]; throw fmErr(t.k === 'o' && t.v === ')' ? 'Лишняя закрывающая скобка' : 'Лишний знак «' + (t.v || t.s || '') + '»'); }
  return a;
}
function fmBad() { throw fmErr('После «^» нужна степень'); }
/* ---------- вывод в KaTeX ---------- */
const fmKey = (n, sub) => n + (sub ? '_' + sub : '');
function fmSymTex(n, sub, pr) {
  let b = FM_WORDS.includes(n) ? '\\mathrm{' + n + '}' : n.length === 2 && n[0] === 'Δ' ? '\\Delta ' + fmSymTex(n[1]) : (FM_TEXG[n] || n);
  if (sub) b += '_{' + (/[А-Яа-яЁё]/.test(sub) ? '\\text{' + sub + '}' : sub.length > 1 && /^[a-zA-Z]+$/.test(sub) ? '\\mathrm{' + sub + '}' : sub) + '}';
  return b + (pr ? "'".repeat(pr.length) : '');
}
const fmNumTex = s => String(s).replace('.', ',').replace(',', '{,}');
function fmTex(n) {
  switch (n.t) {
    case 'num': return fmNumTex(n.s);
    case 'sym': return fmSymTex(n.n, n.sub, n.pr);
    case 'par': return '\\left(' + fmTex(n.a) + '\\right)';
    case 'neg': return '-' + fmTex(n.a);
    case 'fn': { const a = n.a.t === 'par' ? n.a.a : n.a;
      if (n.f === 'sqrt') return '\\sqrt{' + fmTex(a) + '}';
      return '\\operatorname{' + n.f + '}' + (n.a.t === 'par' ? fmTex(n.a) : '\\,' + fmTex(a)); }
    case 'op': {
      if (n.o === '/') return '\\dfrac{' + fmTex(n.a.t === 'par' ? n.a.a : n.a) + '}{' + fmTex(n.b.t === 'par' ? n.b.a : n.b) + '}';
      if (n.o === '^') return '{' + (n.a.t === 'op' || n.a.t === 'neg' ? '\\left(' + fmTex(n.a) + '\\right)' : fmTex(n.a)) + '}^{' + fmTex(n.b.t === 'par' ? n.b.a : n.b) + '}';
      if (n.o === '*') { const l = fmTex(n.a), r = fmTex(n.b), dot = n.x || fmLastNum(n.a) && fmFirstNum(n.b);
        return l + (dot ? ' \\cdot ' : ' ') + r; }
      return fmTex(n.a) + ' ' + n.o + ' ' + fmTex(n.b);
    }
  }
  return '';
}
const fmFirstNum = n => n.t === 'num' || (n.t === 'op' && n.o !== '/' && fmFirstNum(n.a)) || (n.t === 'neg');
const fmLastNum = n => n.t === 'num' || (n.t === 'op' && n.o === '*' && fmLastNum(n.b)) || (n.t === 'op' && n.o === '^' && n.a.t === 'num');
const fmUnitTex = u => u ? '\\;\\text{' + String(u).replace(/\^?(-?\d)/g, (m, d) => '}^{' + d + '}\\text{').replace(/\\text\{\}/g, '') + '}' : '';
/* вся строка: стороны и знаки между ними */
function fmLineTex(src) {
  const P = fmParse(src);
  return P.sides.map((s, i) => (i ? ' ' + (P.rels[i - 1] === '≈' ? '\\approx' : '=') + ' ' : '') + fmTex(s.ast) + (s.unit ? fmUnitTex(unNice(s.unit)) : '')).join('');
}
/* ---------- вычисление ---------- */
function fmEval(n, env) {
  switch (n.t) {
    case 'num': return n.v;
    case 'sym': { const k = fmKey(n.n, n.sub) + (n.pr || ''); if (k === 'π' && !(k in env)) return Math.PI; if (!(k in env)) { const e = new Error(k); e.unk = k; throw e; } return env[k]; }
    case 'par': return fmEval(n.a, env);
    case 'neg': return -fmEval(n.a, env);
    case 'fn': { const a = fmEval(n.a, env); return ({ sqrt: Math.sqrt, sin: Math.sin, cos: Math.cos, tg: Math.tan, ctg: x => 1 / Math.tan(x), ln: Math.log, lg: Math.log10, exp: Math.exp, arcsin: Math.asin, arccos: Math.acos, arctg: Math.atan })[n.f](a); }
    case 'op': { const a = fmEval(n.a, env), b = fmEval(n.b, env);
      return n.o === '+' ? a + b : n.o === '-' ? a - b : n.o === '*' ? a * b : n.o === '/' ? a / b : Math.pow(a, b); }
  }
  return NaN;
}
function fmSyms(n, out = new Set()) {
  if (!n) return out;
  if (n.t === 'sym' && !(n.n === 'π' && !n.sub)) out.add(fmKey(n.n, n.sub) + (n.pr || ''));
  ['a', 'b'].forEach(k => n[k] && fmSyms(n[k], out)); return out;
}
/* в записи есть только «общий вид»: величины и небольшие целые числа (2, 3, 1/2), без десятичных чисел и единиц */
function fmNums(n, out = []) { if (!n) return out; if (n.t === 'num') out.push(n); ['a', 'b'].forEach(k => n[k] && fmNums(n[k], out)); return out; }
const fmIsGeneral = P => P.sides.every(s => !s.unit && fmNums(s.ast).every(x => Number.isInteger(x.v) && x.v <= 100 && !/[.,]/.test(x.s))) && P.sides.some(s => fmSyms(s.ast).size);
/* число, как его вводит курсант: «2,5», «2·10^-4», «2,5e3», «1/3» → значение */
function fmNumber(src) {
  const s = String(src || '').trim(); if (!s) return NaN;
  try { const P = fmParse(s); if (P.sides.length !== 1 || P.sides[0].unit) return NaN; if (fmSyms(P.sides[0].ast).size) return NaN; return fmEval(P.sides[0].ast, {}); } catch (e) { return NaN; }
}
const fmNumTexSafe = src => { try { const P = fmParse(src); return P.sides.length === 1 ? fmTex(P.sides[0].ast) : ''; } catch (e) { return ''; } };

/* ---------- единицы измерения ---------- */
// размерность: [м, кг, с, К, моль, А]
const UN_BASE = {
  'м': [1, [1, 0, 0, 0, 0, 0]], 'г': [1e-3, [0, 1, 0, 0, 0, 0]], 'с': [1, [0, 0, 1, 0, 0, 0]], 'К': [1, [0, 0, 0, 1, 0, 0]], 'моль': [1, [0, 0, 0, 0, 1, 0]], 'А': [1, [0, 0, 0, 0, 0, 1]],
  'Н': [1, [1, 1, -2, 0, 0, 0]], 'Па': [1, [-1, 1, -2, 0, 0, 0]], 'Дж': [1, [2, 1, -2, 0, 0, 0]], 'Вт': [1, [2, 1, -3, 0, 0, 0]], 'Кл': [1, [0, 0, 1, 0, 0, 1]],
  'В': [1, [2, 1, -3, 0, 0, -1]], 'Ом': [1, [2, 1, -3, 0, 0, -2]], 'Гц': [1, [0, 0, -1, 0, 0, 0]], 'л': [1e-3, [3, 0, 0, 0, 0, 0]], 'т': [1e3, [0, 1, 0, 0, 0, 0]],
  'мин': [60, [0, 0, 1, 0, 0, 0]], 'ч': [3600, [0, 0, 1, 0, 0, 0]], 'сут': [86400, [0, 0, 1, 0, 0, 0]], 'атм': [101325, [-1, 1, -2, 0, 0, 0]], 'бар': [1e5, [-1, 1, -2, 0, 0, 0]],
  'эВ': [1.602e-19, [2, 1, -2, 0, 0, 0]], 'Тл': [1, [0, 1, -2, 0, 0, -1]], 'Вб': [1, [2, 1, -2, 0, 0, -1]], 'Гн': [1, [2, 1, -2, 0, 0, -2]], 'Ф': [1, [-2, -1, 4, 0, 0, 2]],
  'См': [1, [-2, -1, 3, 0, 0, 2]], 'Бк': [1, [0, 0, -1, 0, 0, 0]], 'год': [3.15576e7, [0, 0, 1, 0, 0, 0]], 'аем': [1.66054e-27, [0, 1, 0, 0, 0, 0]], 'град': [Math.PI / 180, [0, 0, 0, 0, 0, 0]], 'кал': [4.19, [2, 1, -2, 0, 0, 0]], 'об': [1, [0, 0, 0, 0, 0, 0]], 'рад': [1, [0, 0, 0, 0, 0, 0]], '%': [0.01, [0, 0, 0, 0, 0, 0]]
};
const UN_PRE = [['мк', 1e-6], ['к', 1e3], ['М', 1e6], ['Г', 1e9], ['м', 1e-3], ['н', 1e-9], ['с', 1e-2], ['д', 1e-1], ['г', 1e2]];
/* приводим набор к виду: «м2» → «м²», «^-1» → «⁻¹», «*» → «·» */
const UN_SUPC = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
function unNice(u) {
  if (/^\s*мм\s*рт/.test(String(u || ''))) return 'мм рт. ст.';
  if (/^\s*а\s*\.\s*е\s*\.\s*м\.?\s*$/.test(String(u || ''))) return 'а.е.м.';
  return String(u || '').trim().replace(/\s*[*·∙×.]\s*(?=[А-Яа-яЁё(])/g, '·').replace(/\^?\s*(-?\d+)/g, (m, d) => d.split('').map(c => UN_SUPC[c]).join(''))
    .replace(/°\s*[CС]/g, '°C');
}
function unParse(src) {
  if (/^\s*мм\s*рт\.?\s*ст\.?\s*$/.test(String(src || ''))) return { f: 133.322, d: [-1, 1, -2, 0, 0, 0] };
  let s = unNice(String(src || '').replace(/а\s*\.\s*е\s*\.\s*м\s*\.?/g, 'аем')).replace(/\s+/g, '');
  if (!s) return { f: 1, d: [0, 0, 0, 0, 0, 0], none: true };
  if (s === '°C') return { f: 1, off: 273.15, d: [0, 0, 0, 1, 0, 0] };
  if (s === '°') return { f: Math.PI / 180, d: [0, 0, 0, 0, 0, 0] };
  s = s.replace(/[⁻⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, m => '^' + m.split('').map(c => FM_SUP[c]).join(''));
  let i = 0;
  const mul = (A, B, k = 1) => ({ f: A.f * Math.pow(B.f, k), d: A.d.map((x, j) => x + k * B.d[j]) });
  function prod() {
    let A = pow();
    for (;;) {
      if (s[i] === '·') { i++; A = mul(A, pow()); continue; }
      if (s[i] === '/') { i++; A = mul(A, pow(), -1); continue; }
      return A;
    }
  }
  function pow() {
    let A = atom();
    if (s[i] === '^') { i++; const m = /^-?\d+/.exec(s.slice(i)); if (!m) throw fmErr('степень'); i += m[0].length; A = { f: Math.pow(A.f, +m[0]), d: A.d.map(x => x * +m[0]) }; }
    return A;
  }
  function atom() {
    if (s[i] === '(') { i++; const A = prod(); if (s[i] !== ')') throw fmErr('скобка'); i++; return A; }
    const m = /^[А-Яа-яЁё%]+/.exec(s.slice(i)); if (!m) throw fmErr('единица');
    const w = m[0]; i += w.length;
    if (UN_BASE[w]) return { f: UN_BASE[w][0], d: UN_BASE[w][1].slice() };
    for (const [pf, k] of UN_PRE) if (w.startsWith(pf) && UN_BASE[w.slice(pf.length)]) { const B = UN_BASE[w.slice(pf.length)]; return { f: k * B[0], d: B[1].slice() }; }
    throw fmErr('Неизвестная единица «' + w + '»');
  }
  const A = prod(); if (i < s.length) throw fmErr('Непонятная единица «' + src + '»');
  return A;
}
const unTry = u => { try { return unParse(u); } catch (e) { return null; } };
const unSame = (A, B) => !!A && !!B && A.d.every((x, j) => Math.abs(x - B.d[j]) < 1e-9);
const unIsSI = A => !!A && !A.off && Math.abs(A.f - 1) < 1e-9;
const unToSI = (v, A) => v * A.f + (A.off || 0);
const fmClose = (a, b, tol) => Number.isFinite(a) && Number.isFinite(b) && (Math.abs(a - b) <= tol * Math.max(Math.abs(a), Math.abs(b)) || a === b);
/* число для показа: 3 значащие цифры, запятая, ·10ⁿ для больших и малых */
function fmShow(v, sig = 3) {
  if (!Number.isFinite(v)) return '—';
  if (v === 0) return '0';
  const e = Math.floor(Math.log10(Math.abs(v)));
  if (e >= -2 && e < 5) { const d = Math.max(0, sig - 1 - e); return (+v.toFixed(d)).toString().replace('.', ','); }
  const m = v / Math.pow(10, e); return (+m.toFixed(sig - 1)).toString().replace('.', ',') + '·10' + String(e).split('').map(c => UN_SUPC[c]).join('');
}
