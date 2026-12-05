/* =====================================================================
   Помощник: решение задач по физике по текстовому условию - без интернета и нейросетей.
   Условие → числа с единицами → величины (по единице и словам рядом) → цепочка формул
   из базы всего курса физики → запись «как в тетради»: Дано / СИ / Найти / Решение / Ответ.
   Работает и в браузере (HPS), и в node (тесты).
   ===================================================================== */
const HPS = (() => {
  /* ---------- единицы ---------- */
  const BASE = ['kg', 'm', 's', 'A', 'K', 'mol'];
  const dim = s => { const v = [0, 0, 0, 0, 0, 0]; String(s || '').split(' ').filter(Boolean).forEach(t => { const m = t.match(/^(kg|m|s|A|K|mol)(-?\d+)?$/); v[BASE.indexOf(m[1])] += m[2] ? +m[2] : 1; }); return v; };
  const dkey = v => v.join(',');
  const NONE = dkey([0, 0, 0, 0, 0, 0]);
  // обозначение → [множитель в СИ, размерность]; приставки только у «приставочных»
  const UP = { 'м': [1, 'm'], 'г': [1e-3, 'kg'], 'с': [1, 's'], 'А': [1, 'A'], 'К': [1, 'K'], 'моль': [1, 'mol'], 'Н': [1, 'kg m s-2'], 'Дж': [1, 'kg m2 s-2'], 'Вт': [1, 'kg m2 s-3'],
    'Па': [1, 'kg m-1 s-2'], 'Гц': [1, 's-1'], 'Кл': [1, 's A'], 'В': [1, 'kg m2 s-3 A-1'], 'Ом': [1, 'kg m2 s-3 A-2'], 'Ф': [1, 'kg-1 m-2 s4 A2'], 'Тл': [1, 'kg s-2 A-1'],
    'Вб': [1, 'kg m2 s-2 A-1'], 'Гн': [1, 'kg m2 s-2 A-2'], 'эВ': [1.602176634e-19, 'kg m2 s-2'], 'л': [1e-3, 'm3'], 'Бк': [1, 's-1'] };
  const UF = { 'мин': [60, 's'], 'ч': [3600, 's'], 'час': [3600, 's'], 'сут': [86400, 's'], 'год': [3.156e7, 's'], 'лет': [3.156e7, 's'], 'т': [1000, 'kg'], 'ц': [100, 'kg'], 'атм': [101325, 'kg m-1 s-2'],
    'рад': [1, ''], 'об': [1, ''], 'дптр': [1, 'm-1'], 'аем': [1.66054e-27, 'kg'], 'кал': [4.19, 'kg m2 s-2'], 'ккал': [4190, 'kg m2 s-2'], 'мл': [1e-6, 'm3'] };
  const PREF = [['мк', 1e-6], ['Г', 1e9], ['М', 1e6], ['к', 1e3], ['д', 1e-1], ['с', 1e-2], ['м', 1e-3], ['н', 1e-9], ['п', 1e-12]];
  const LAT = { m: 'м', s: 'с', kg: 'кг', g: 'г', N: 'Н', J: 'Дж', W: 'Вт', Pa: 'Па', Hz: 'Гц', C: 'Кл', V: 'В', A: 'А', K: 'К', T: 'Тл', F: 'Ф', H: 'Гн', l: 'л', L: 'л', h: 'ч', min: 'мин', km: 'км', cm: 'см', mm: 'мм', kJ: 'кДж', kW: 'кВт', kPa: 'кПа', MPa: 'МПа', eV: 'эВ', MeV: 'МэВ' };
  function unit1(w) {   // одно обозначение без степени → { f, d } или null
    if (LAT[w]) w = LAT[w];
    if (UF[w]) return { f: UF[w][0], d: dim(UF[w][1]) };
    if (UP[w]) return { f: UP[w][0], d: dim(UP[w][1]) };
    for (const [p, k] of PREF) if (w.startsWith(p) && UP[w.slice(p.length)]) { const u = UP[w.slice(p.length)]; return { f: u[0] * k, d: dim(u[1]) }; }
    return null;
  }
  // единицы словами: «5 секунд», «3 часа», «20 километров в час»
  const WU = { 'километр\\S* в час': [1 / 3.6, 'm s-1', 'км/ч'], 'метр\\S* в секунду': [1, 'm s-1', 'м/с'], 'секунд[аыу]?': [1, 's', 'с'], 'минут[аыу]?': [60, 's', 'мин'], 'час(а|ов)?': [3600, 's', 'ч'],
    'сут(ок|ки)': [86400, 's', 'сут'], 'дн(я|ей)|день': [86400, 's', 'сут'], 'недел[ьиюя]': [604800, 's', 'нед'], 'год(а)?|лет': [3.156e7, 's', 'лет'], 'метр(а|ов)?': [1, 'm', 'м'], 'километр(а|ов)?': [1000, 'm', 'км'],
    'сантиметр(а|ов)?': [0.01, 'm', 'см'], 'миллиметр(а|ов)?': [1e-3, 'm', 'мм'], 'грамм(а|ов)?': [1e-3, 'kg', 'г'], 'килограмм(а|ов)?': [1, 'kg', 'кг'], 'тонн[аы]?': [1000, 'kg', 'т'], 'литр(а|ов)?': [1e-3, 'm3', 'л'],
    'ньютон(а|ов)?': [1, 'kg m s-2', 'Н'], 'джоул(ь|я|ей)': [1, 'kg m2 s-2', 'Дж'], 'ватт(а|ов)?': [1, 'kg m2 s-3', 'Вт'], 'киловатт(а|ов)?': [1000, 'kg m2 s-3', 'кВт'], 'вольт(а|ов)?': [1, 'kg m2 s-3 A-1', 'В'],
    'ампер(а|ов)?': [1, 'A', 'А'], 'ом(а|ов)?': [1, 'kg m2 s-3 A-2', 'Ом'], 'кельвин(а|ов)?': [1, 'K', 'К'], 'моль|молей|моля': [1, 'mol', 'моль'], 'герц(а|ов)?': [1, 's-1', 'Гц'] };
  const WORDU = new RegExp('^(' + Object.keys(WU).join('|') + ')(?![а-яё])', 'i');
  const SUP = { '²': 2, '³': 3, '⁴': 4, '⁵': 5, '⁶': 6, '⁻¹': -1, '⁻²': -2, '⁻³': -3 };
  // единица сразу за числом: «м/с²», «км/ч», «Дж/(кг·°C)», «мм рт. ст.», «°C», «%», «°»
  function unitAt(s, i) {
    let j = i; while (s[j] === ' ' && j - i < 2) j++;
    const rest = s.slice(j);
    let m;
    if ((m = rest.match(/^(°\s?[CС]|℃)(?![а-яa-z])/i)) || (m = rest.match(/^градус\S*\s+(Цельси\S*|по\s+Цельсию)/i))) return { f: 1, d: dim('K'), cel: true, end: j + m[0].length, tx: '°C' };
    if ((m = rest.match(/^(°|градус\S*)(?!\s?[CС])/))) return { f: Math.PI / 180, d: dim(''), ang: true, end: j + m[0].length, tx: '°' };
    if ((m = rest.match(/^(%|процент\S*)/))) return { f: 0.01, d: dim(''), pct: true, end: j + m[0].length, tx: '%' };
    if ((m = rest.match(WORDU))) { const w = m[1].toLowerCase(), k = Object.keys(WU).find(x => new RegExp('^(' + x + ')$').test(w)); if (k) return { f: WU[k][0], d: dim(WU[k][1]), end: j + m[0].length, tx: WU[k][2] }; }
    if ((m = rest.match(/^мм\s?рт\.?\s?ст\.?/))) return { f: 133.322, d: dim('kg m-1 s-2'), end: j + m[0].length, tx: 'мм рт. ст.' };
    if ((m = rest.match(/^а\.?\s?е\.?\s?м\.?/))) return { f: 1.66054e-27, d: dim('kg'), end: j + m[0].length, tx: 'а. е. м.' };
    let k = 0, f = 1, d = [0, 0, 0, 0, 0, 0], sign = 1, tx = '', ok = false, par = 0;
    while (k < rest.length) {
      let t = rest.slice(k);
      if (ok && /^[/·*⋅.]/.test(t) && !/^\.\s/.test(t) && !/^\.$/.test(t)) {
        const sep = t[0]; let t2 = t.slice(1), op = 0; if (t2[0] === '(') { t2 = t2.slice(1); op = 1; }
        const w2 = t2.match(/^(°\s?[CС]|[A-Za-zА-Яа-яЁё]+)/); if (!w2 || (!unit1(w2[1]) && !/^°/.test(w2[1]))) break;
        if (sep === '/') sign = -1; tx += sep === '/' ? '/' : '·'; if (op) { tx += '('; par++; }
        k += 1 + op; t = rest.slice(k);
      } else if (ok) break;
      const w = t.match(/^(°\s?[CС]|[A-Za-zА-Яа-яЁё]+)/); if (!w) break;
      const u = /^°/.test(w[1]) ? { f: 1, d: dim('K') } : unit1(w[1]); if (!u) break;
      k += w[1].length; let p = 1;
      const e = rest.slice(k).match(/^(\^\(?(-?\d)\)?|[²³⁴⁵⁶]|⁻[¹²³]|\d(?![\d,.]))/);
      if (e) { p = e[2] != null ? +e[2] : SUP[e[1]] != null ? SUP[e[1]] : +e[1]; k += e[1].length; }
      f *= Math.pow(u.f, p * sign); for (let q = 0; q < 6; q++) d[q] += u.d[q] * p * sign;
      tx += (/^°/.test(w[1]) ? '°C' : (LAT[w[1]] || w[1])) + (p !== 1 ? (p === 2 ? '²' : p === 3 ? '³' : '^' + p) : ''); ok = true;
      while (par && rest[k] === ')') { k++; par--; tx += ')'; }
    }
    if (!ok) return null;
    if (/^[а-яё]/i.test(rest.slice(k))) return null;   // «2 мальчика» - это не единица «м»
    return { f, d, end: j + k, tx };
  }
  /* ---------- числа ---------- */
  const SUPD = { '⁰': 0, '¹': 1, '²': 2, '³': 3, '⁴': 4, '⁵': 5, '⁶': 6, '⁷': 7, '⁸': 8, '⁹': 9 };
  const NUM = /(?<![A-Za-zА-Яа-яЁё\d_.,])([-−–]?\d+(?:[.,]\d+)?)(?:\s*(?:·|\*|×|⋅|x|х)\s*10\s*(?:\^\s*\(?\s*([-−–]?\d+)\s*\)?|([⁻]?[⁰¹²³⁴⁵⁶⁷⁸⁹]+)))?(?:[eE]([-+]?\d+))?/g;
  function numVal(m) {
    let v = parseFloat(m[1].replace(/[−–]/, '-').replace(',', '.'));
    if (m[2] != null) v *= Math.pow(10, +m[2].replace(/[−–]/, '-'));
    if (m[3] != null) v *= Math.pow(10, (m[3][0] === '⁻' ? -1 : 1) * +m[3].replace('⁻', '').split('').map(c => SUPD[c]).join(''));
    if (m[4] != null) v *= Math.pow(10, +m[4]);
    return v;
  }
  const WORDN = { 'один': 1, 'одна': 1, 'одно': 1, 'два': 2, 'две': 2, 'три': 3, 'четыре': 4, 'пять': 5, 'шесть': 6, 'семь': 7, 'восемь': 8, 'девять': 9, 'десять': 10, 'двадцать': 20, 'тридцать': 30, 'сто': 100 };

  /* ---------- выражения: разбор, вычисление, выражение величины, запись в TeX ---------- */
  function parse(src) {
    const T = src.match(/\d+(?:\.\d+)?(?:e-?\d+)?|[A-Za-z_][A-Za-z0-9_]*|[-+*/^(),]/g); let i = 0;
    const peek = () => T[i], eat = x => { if (T[i] !== x) throw new Error('ожидалось ' + x + ' в ' + src); i++; };
    function prim() {
      const t = T[i++];
      if (t === '(') { const e = expr(); eat(')'); return e; }
      if (t === '-') return { k: 'neg', a: pow() };
      if (/^\d/.test(t)) return { k: 'n', v: +t };
      if (peek() === '(') { i++; const a = expr(); eat(')'); return { k: 'f', fn: t, a }; }
      if (t === 'pi') return { k: 'c', id: 'pi', v: Math.PI };
      return { k: 'v', id: t };
    }
    function pow() { const b = prim(); if (peek() === '^') { i++; return { k: '^', a: b, b: pow() }; } return b; }
    function term() { let a = pow(); while (peek() === '*' || peek() === '/') { const o = T[i++]; a = { k: o, a, b: pow() }; } return a; }
    function expr() { let a = term(); while (peek() === '+' || peek() === '-') { const o = T[i++]; a = { k: o, a, b: term() }; } return a; }
    const e = expr(); if (i < T.length) throw new Error('лишнее в ' + src); return e;
  }
  const FN = { sqrt: Math.sqrt, sin: Math.sin, cos: Math.cos, tan: Math.tan, asin: Math.asin, acos: Math.acos, atan: Math.atan, ln: Math.log, exp: Math.exp, abs: Math.abs };
  function ev(e, V) {
    switch (e.k) {
      case 'n': case 'c': return e.v;
      case 'v': if (V[e.id] == null) throw new Error('нет ' + e.id); return V[e.id];
      case 'neg': return -ev(e.a, V);
      case '+': return ev(e.a, V) + ev(e.b, V); case '-': return ev(e.a, V) - ev(e.b, V);
      case '*': return ev(e.a, V) * ev(e.b, V); case '/': return ev(e.a, V) / ev(e.b, V);
      case '^': return Math.pow(ev(e.a, V), ev(e.b, V));
      case 'f': return FN[e.fn](ev(e.a, V));
    }
  }
  const vars = (e, s = new Set()) => { if (e.k === 'v') s.add(e.id); ['a', 'b'].forEach(x => e[x] && vars(e[x], s)); return s; };
  const cnt = (e, x) => (e.k === 'v' && e.id === x ? 1 : 0) + (e.a ? cnt(e.a, x) : 0) + (e.b ? cnt(e.b, x) : 0);
  const N = v => ({ k: 'n', v }), B = (k, a, b) => ({ k, a, b });
  // нулевые величины (из покоя, до остановки) - убрать из формулы: v² - v₀² = 2as → v² = 2as
  function zero(e, Z) {
    if (e.k === 'v') return Z.has(e.id) ? N(0) : e;
    if (e.k === 'n' || e.k === 'c') return e;
    const a = e.a && zero(e.a, Z), b = e.b && zero(e.b, Z), z = x => x && x.k === 'n' && x.v === 0;
    switch (e.k) {
      case '+': return z(a) ? b : z(b) ? a : B('+', a, b);
      case '-': return z(b) ? a : z(a) ? { k: 'neg', a: b } : B('-', a, b);
      case '*': return z(a) || z(b) ? N(0) : B('*', a, b);
      case '/': return z(a) ? N(0) : B('/', a, b);
      case '^': return z(a) ? N(0) : B('^', a, b);
      case 'neg': return z(a) ? N(0) : { k: 'neg', a };
      case 'f': return z(a) && (e.fn === 'sin' || e.fn === 'tan' || e.fn === 'sqrt') ? N(0) : { k: 'f', fn: e.fn, a };
    }
    return e;
  }
  // выразить x из L = R (x входит один раз)
  function isolate(L, R, x) {
    let S, O; if (cnt(L, x) === 1 && cnt(R, x) === 0) { S = L; O = R; } else if (cnt(R, x) === 1 && cnt(L, x) === 0) { S = R; O = L; } else return null;
    for (let g = 0; g < 40; g++) {
      if (S.k === 'v') return O;
      const inA = S.a && cnt(S.a, x) > 0;
      switch (S.k) {
        case '+': O = B('-', O, inA ? S.b : S.a); S = inA ? S.a : S.b; break;
        case '-': if (inA) { O = B('+', O, S.b); S = S.a; } else { O = B('-', S.a, O); S = S.b; } break;
        case '*': O = B('/', O, inA ? S.b : S.a); S = inA ? S.a : S.b; break;
        case '/': if (inA) { O = B('*', O, S.b); S = S.a; } else { O = B('/', S.a, O); S = S.b; } break;
        case '^': if (inA) { const p = S.b.k === 'n' ? S.b.v : null; O = p === 2 ? { k: 'f', fn: 'sqrt', a: O } : B('^', O, p != null ? N(1 / p) : B('/', N(1), S.b)); S = S.a; }
          else { O = B('/', { k: 'f', fn: 'ln', a: O }, { k: 'f', fn: 'ln', a: S.a }); S = S.b; } break;
        case 'neg': O = { k: 'neg', a: O }; S = S.a; break;
        case 'f': { const inv = { sqrt: null, sin: 'asin', cos: 'acos', tan: 'atan', ln: 'exp', exp: 'ln' }[S.fn];
          O = S.fn === 'sqrt' ? B('^', O, N(2)) : { k: 'f', fn: inv, a: O }; S = S.a; break; }
        default: return null;
      }
    }
    return null;
  }
  // упрощение записи: a/(b/c) → ac/b, (a/b)/c → a/(bc), 1·x → x
  function tidy(e) {
    if (!e || e.k === 'n' || e.k === 'v' || e.k === 'c') return e;
    const a = tidy(e.a), b = e.b && tidy(e.b);
    if (e.k === '/' && b.k === '/') return tidy(B('/', B('*', a, b.b), b.a));
    if (e.k === '/' && a.k === '/') return tidy(B('/', a.a, B('*', a.b, b)));
    if (e.k === '*' && a.k === '/') return tidy(B('/', B('*', a.a, b), a.b));
    if (e.k === '*' && b.k === '/') return tidy(B('/', B('*', a, b.a), b.b));
    if (e.k === '*' && a.k === 'n' && a.v === 1) return b;
    if (e.k === '*' && b.k === 'n' && b.v === 1) return a;
    if (e.k === '/' && b.k === 'n' && b.v === 1) return a;
    if (e.k === '-' && b.k === 'neg') return B('+', a, b.a);
    if (e.k === 'neg' && a.k === 'neg') return a.a;
    if (e.k === '-' && a.k === 'neg') return { k: 'neg', a: B('+', a.a, b) };
    if (e.k === '^' && b.k === 'n' && b.v === 1) return a;
    return e.k === 'f' ? { k: 'f', fn: e.fn, a } : e.k === 'neg' ? { k: 'neg', a } : B(e.k, a, b);
  }
  // числа в записи: 0,25; 3,2·10⁵ (3 значащие цифры)
  function fmt(v, tex = true) {
    if (!isFinite(v)) return '?';
    if (v === 0) return '0';
    const a = Math.abs(v), sg = v < 0 ? '-' : '';
    const comma = s => tex ? s.replace('.', '{,}') : s.replace('.', ',');
    if (a >= 1e-2 && a < 1e5) {
      const p = Math.max(0, 2 - Math.floor(Math.log10(a)));
      let s = (+a.toFixed(Math.min(p, 10))).toString(); if (/e/.test(s)) s = a.toPrecision(3);
      if (a >= 1000 && Number.isInteger(+s)) s = s.replace(/\B(?=(\d{3})+$)/g, tex ? '\\,' : ' ');
      return sg + comma(s);
    }
    let ex = Math.floor(Math.log10(a)), m = +(a / Math.pow(10, ex)).toFixed(2);
    if (m >= 10) { m /= 10; ex++; }
    return sg + (m === 1 ? '' : comma(String(m)) + (tex ? ' \\cdot ' : '·')) + (tex ? '10^{' + ex + '}' : '10^' + ex);
  }
  // TeX: буквы величин; num - подставлять значения (в СИ), Q - таблица величин
  function tex(e, Q, num, V, parent) {
    const P = { '+': 1, '-': 1, '*': 2, '/': 3, neg: 2, '^': 4 };
    const wrap = (s, need) => need ? '\\left(' + s + '\\right)' : s;
    const atomic = x => x.k === 'v' || (x.k === 'n' && x.v >= 0) || x.k === 'c' || x.k === 'f';
    switch (e.k) {
      case 'n': return fmt(e.v);
      case 'c': return '\\pi';
      case 'v': { if (!num) return Q[e.id] ? Q[e.id].tex : e.id; const q = Q[e.id], v = V[e.id]; let s = q && q.ang ? fmt(v * 180 / Math.PI) + '^\\circ' : fmt(v); if (v < 0 || /cdot|\^/.test(s) && parent === '^') s = wrap(s, true); return s; }
      case 'neg': return '-' + wrap(tex(e.a, Q, num, V, 'neg'), !atomic(e.a) && e.a.k !== '*' && e.a.k !== '/');
      case '+': return tex(e.a, Q, num, V, '+') + ' + ' + tex(e.b, Q, num, V, '+');
      case '-': return tex(e.a, Q, num, V, '-') + ' - ' + wrap(tex(e.b, Q, num, V, '-'), e.b.k === '+' || e.b.k === '-' || e.b.k === 'neg');
      case '/': return '\\frac{' + tex(e.a, Q, num, V, '/') + '}{' + tex(e.b, Q, num, V, '/') + '}';
      case '^': { if (e.b.k === 'n' && e.b.v === 0.5) return '\\sqrt{' + tex(e.a, Q, num, V) + '}';
        const bs = tex(e.a, Q, num, V, '^'); return wrap(bs, !atomic(e.a) || (num && e.a.k === 'v' && /cdot|\^|-/.test(bs) && !/^\\left\(/.test(bs)) || e.a.k === 'f' && e.a.fn !== 'sqrt') + '^{' + tex(e.b, Q, num, V) + '}'; }
      case 'f': { const a = tex(e.a, Q, num, V); if (e.fn === 'sqrt') return '\\sqrt{' + a + '}'; if (e.fn === 'abs') return '\\left|' + a + '\\right|';
        const nm = { sin: '\\sin', cos: '\\cos', tan: '\\operatorname{tg}', asin: '\\arcsin', acos: '\\arccos', atan: '\\operatorname{arctg}', ln: '\\ln', exp: '\\exp' }[e.fn];
        return nm + (atomic(e.a) && e.a.k !== 'f' ? ' ' + a : '\\left(' + a + '\\right)'); }
      case '*': {
        const fl = []; (function walk(x) { if (x.k === '*') { walk(x.a); walk(x.b); } else fl.push(x); })(e);
        fl.sort((x, y) => (x.k === 'n' ? 0 : 1) - (y.k === 'n' ? 0 : 1));
        let s = '', prev = null;
        fl.forEach(x => { let t = tex(x, Q, num, V, '*'); if (x.k === '+' || x.k === '-' || x.k === 'neg') t = wrap(t, true);
          if (prev) s += (num || x.k === 'n' || prev.k === 'n' && !(x.k === 'v' || x.k === 'c' || x.k === 'f' || x.k === '^') || /^[\d\\(-]/.test(t) && !/^\\(pi|sqrt|sin|cos|left|operatorname|ln|alpha|beta|gamma|lambda|mu|nu|rho|eta|omega|varphi|Phi|Delta|varepsilon|sigma|tau|Gamma|mathcal)/.test(t)) ? ' \\cdot ' : (/^\\/.test(t) ? ' ' : '\\,');
          s += t; prev = x; });
        return s;
      }
    }
    return '';
  }

  return { unitAt, unit1, dim, dkey, NONE, NUM, numVal, WORDN, parse, ev, vars, cnt, zero, isolate, tidy, fmt, tex };
})();
if (typeof module !== 'undefined') module.exports = HPS;
