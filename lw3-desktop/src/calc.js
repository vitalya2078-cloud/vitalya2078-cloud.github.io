/* ---------- Калькулятор: экран задачи и «Обработка» в лабораторных (отдельный файл js/calc.js) ----------
   Отдельное окно: курсант сам набирает выражение и сам переносит число на лист или в таблицу.
   Никуда ничего не вставляется и не считается само. Разбор выражения - свой (без eval). */
const CALC_KEY = 'fz-calc';
let CALC = null;   // { el, inp, res, prev, deg, ans, fresh, h, hi, on }

/* разбор: число, константы, функции, скобки, ^, ², √, неявное умножение (2π, 3(4+1)) */
const CALC_FN = {
  sin: 'sin', cos: 'cos', tg: 'tg', tan: 'tg', ctg: 'ctg', cot: 'ctg',
  arcsin: 'asin', asin: 'asin', arccos: 'acos', acos: 'acos', arctg: 'atg', arctan: 'atg', atan: 'atg', atg: 'atg',
  ln: 'ln', lg: 'lg', log: 'lg', exp: 'exp', sqrt: 'sqrt', abs: 'abs'
};
function calcErr(m) { const e = new Error(m); e.calc = true; return e; }
function calcLex(s) {
  const T = []; let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (/\s/.test(c)) { i++; continue; }
    const m = /^(\d+(?:[.,]\d*)?|[.,]\d+)(?:[eE]([+\-−]?\d+))?/.exec(s.slice(i));
    if (m) {
      const v = parseFloat(m[1].replace(',', '.') + (m[2] ? 'e' + m[2].replace('−', '-') : ''));
      T.push({ t: 'n', v }); i += m[0].length; continue;
    }
    const w = /^[a-zA-Zа-яА-ЯёЁ]+/.exec(s.slice(i));
    if (w) {
      const x = w[0].toLowerCase();
      if (CALC_FN[x]) T.push({ t: 'f', v: CALC_FN[x] });
      else if (x === 'pi' || x === 'пи') T.push({ t: 'n', v: Math.PI });
      else if (x === 'e') T.push({ t: 'n', v: Math.E });
      else if (x === 'ans') T.push({ t: 'n', v: CALC ? CALC.ans : null, ans: true });
      else throw calcErr(`Непонятное слово «${w[0]}»`);
      i += x.length; continue;
    }
    if (c === 'π') { T.push({ t: 'n', v: Math.PI }); i++; continue; }
    if (c === '√') { T.push({ t: 'f', v: 'sqrt' }); i++; continue; }
    const op = { '+': '+', '-': '-', '−': '-', '–': '-', '*': '*', '×': '*', '·': '*', '/': '/', '÷': '/', ':': '/', '^': '^', '(': '(', ')': ')', '²': '²', '³': '³' }[c];
    if (!op) throw calcErr(`Непонятный знак «${c}»`);
    T.push({ t: op }); i++;
  }
  return T;
}
function calcEval(src, deg) {
  const T = calcLex(src); let p = 0;
  if (!T.length) throw calcErr('Наберите выражение');
  const peek = () => T[p], take = t => { if (T[p] && T[p].t === t) { p++; return true; } return false; };
  const starts = x => x && (x.t === 'n' || x.t === 'f' || x.t === '(');
  const rad = x => deg ? x * Math.PI / 180 : x, back = x => deg ? x * 180 / Math.PI : x;
  const snap = x => Math.abs(x) < 1e-14 ? 0 : x;
  const dom = (ok, what) => { if (!ok) throw calcErr(what); };
  const F = {
    sin: x => snap(Math.sin(rad(x))), cos: x => snap(Math.cos(rad(x))),
    tg: x => { const c = snap(Math.cos(rad(x))); dom(c !== 0, 'Тангенс здесь не определён'); return snap(Math.sin(rad(x))) / c; },
    ctg: x => { const s = snap(Math.sin(rad(x))); dom(s !== 0, 'Котангенс здесь не определён'); return snap(Math.cos(rad(x))) / s; },
    asin: x => { dom(Math.abs(x) <= 1, 'Арксинус: число от −1 до 1'); return back(Math.asin(x)); },
    acos: x => { dom(Math.abs(x) <= 1, 'Арккосинус: число от −1 до 1'); return back(Math.acos(x)); },
    atg: x => back(Math.atan(x)),
    ln: x => { dom(x > 0, 'Логарифм только от положительного числа'); return Math.log(x); },
    lg: x => { dom(x > 0, 'Логарифм только от положительного числа'); return Math.log10(x); },
    exp: x => Math.exp(x), abs: x => Math.abs(x),
    sqrt: x => { dom(x >= 0, 'Корень из отрицательного числа'); return Math.sqrt(x); }
  };
  function expr() {
    let v = term();
    for (;;) { if (take('+')) v += term(); else if (take('-')) v -= term(); else return v; }
  }
  function term() {
    let v = unary();
    for (;;) {
      if (take('*')) v *= unary();
      else if (take('/')) { const d = unary(); if (d === 0) throw calcErr('Деление на ноль'); v /= d; }
      else if (starts(peek())) v *= unary();   // 2π, 3(4+1), 2sin30
      else return v;
    }
  }
  function unary() { if (take('-')) return -unary(); if (take('+')) return unary(); return power(); }
  function power() {
    const b = post();
    if (take('^')) { const e = unary(); const v = Math.pow(b, e); if (isNaN(v)) throw calcErr('Дробная степень отрицательного числа'); return v; }
    return b;
  }
  function post() { let v = prim(); for (;;) { if (take('²')) v = v * v; else if (take('³')) v = v * v * v; else return v; } }
  function prim() {
    const x = T[p++];
    if (!x) throw calcErr('Выражение не закончено');
    if (x.t === 'n') { if (x.ans && x.v == null) throw calcErr('ANS пока пуст - сначала посчитайте что-нибудь'); return x.v; }
    if (x.t === '(') { const v = expr(); if (!take(')') && p < T.length) throw calcErr('Не хватает скобки «)»'); return v; }
    if (x.t === 'f') return F[x.v](peek() && peek().t === '(' ? prim() : power());
    if (x.t === ')') throw calcErr('Лишняя скобка «)» или пустые скобки');
    throw calcErr('Знак не на своём месте');
  }
  const v = expr();
  if (p < T.length) throw calcErr(T[p].t === ')' ? 'Лишняя скобка «)»' : 'Знак не на своём месте');
  if (!isFinite(v)) throw calcErr('Слишком большое число');
  return v;
}
/* 12 345,678 · 1,5·10⁻⁵ - как пишут на листе */
const CALC_SUP = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
function calcFmt(v) {
  if (v === 0) return '0';
  const neg = v < 0; let a = Math.abs(v), ex = Math.floor(Math.log10(a));
  let m = +(a / Math.pow(10, ex)).toPrecision(10); if (m >= 10) { m /= 10; ex++; }
  let s;
  if (ex >= 10 || ex < -4) s = String(m).replace('.', ',') + '·10' + String(ex).split('').map(c => CALC_SUP[c]).join('');
  else {
    s = String(+a.toPrecision(10)); if (/e/.test(s)) s = a.toFixed(Math.min(20, 9 - ex));
    let [i, f] = s.split('.'); if (i.length > 4) i = i.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
    s = i + (f ? ',' + f : '');
  }
  return (neg ? '−' : '') + s;
}

/* ---------- окно ---------- */
const CALC_KEYS = [
  ['deg', 'π', 'e', '1/x', '±'],
  ['sin', 'cos', 'tg', 'ln', 'lg'],
  ['x²', 'xʸ', '√', '(', ')'],
  ['7', '8', '9', '⌫', 'C'],
  ['4', '5', '6', '×', '÷'],
  ['1', '2', '3', '+', '−'],
  ['0', ',', 'exp', 'ANS', '=']
];
const CALC_INS = { sin: 'sin(', cos: 'cos(', tg: 'tg(', ln: 'ln(', lg: 'lg(', 'x²': '²', 'xʸ': '^', '√': '√(', exp: '·10^' };
const CALC_TIP = { deg: 'Градусы или радианы для sin, cos, tg', exp: 'Умножить на 10 в степени: 1,5·10^-3', ANS: 'Предыдущий ответ', '1/x': 'Обратное число: 1/(выражение)', '±': 'Сменить знак', '⌫': 'Стереть знак (Backspace)', C: 'Очистить (Delete)', '=': 'Посчитать (Enter)' };
function calcKeyCls(k) { return /^[0-9,]$/.test(k) ? 'd' : k === '=' ? 'eq' : /^[×÷+−]$/.test(k) ? 'op' : k === 'C' || k === '⌫' ? 'cl' : 'fn'; }
function calcBuild() {
  const S = store.get(CALC_KEY, {}) || {};
  const el = document.createElement('div');
  el.id = 'fz-calc'; el.className = 'fz-calc'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Калькулятор'); el.hidden = true;
  el.innerHTML = `<div class="fc-head" data-fc-drag><span class="fc-t">${ic('calculator')} Калькулятор</span><span class="fc-mode"></span><button class="fc-x" data-fc="close" title="Закрыть (Esc)" aria-label="Закрыть">${ic('x')}</button></div>
    <div class="fc-lcd"><div class="fc-prev" aria-live="off"></div><input class="fc-in" spellcheck="false" autocomplete="off" aria-label="Выражение" placeholder="Наберите выражение"><div class="fc-res" aria-live="polite">0</div></div>
    <div class="fc-keys">${CALC_KEYS.map(r => r.map(k => `<button class="fc-k ${calcKeyCls(k)}" data-fc="${esc(k)}" tabindex="-1"${CALC_TIP[k] ? ` title="${esc(CALC_TIP[k])}"` : ''}>${k === 'exp' ? '×10<sup>x</sup>' : k === 'xʸ' ? 'x<sup>y</sup>' : k === 'deg' ? '<span class="fc-dg"></span>' : esc(k)}</button>`).join('')).join('')}</div>
    <div class="fc-note">Результат перенесите на лист сами</div>`;
  document.body.appendChild(el);
  CALC = { el, inp: el.querySelector('.fc-in'), res: el.querySelector('.fc-res'), prev: el.querySelector('.fc-prev'), deg: S.deg !== false, ans: null, fresh: false, h: Array.isArray(S.h) ? S.h.slice(-20) : [], hi: -1, on: false, x: S.x, y: S.y };
  calcMode();
  el.addEventListener('mousedown', e => { if (e.target.closest('.fc-k')) e.preventDefault(); });   // фокус остаётся в строке ввода
  el.addEventListener('click', e => { const b = e.target.closest('[data-fc]'); if (b) calcKey(b.dataset.fc); });
  CALC.inp.addEventListener('keydown', calcKeyDown);
  CALC.inp.addEventListener('input', () => {   // * / - → × ÷ − (длина та же, курсор не сдвигается)
    const i = CALC.inp, a = i.selectionStart, v = i.value.replace(/\*/g, '×').replace(/\//g, '÷').replace(/-/g, '−').replace(/\./g, ',');
    if (v !== i.value) { i.value = v; i.setSelectionRange(a, a); }
    CALC.hi = -1; CALC.res.classList.remove('err');
  });
  el.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); calcShow(false); } });
  calcDrag(el.querySelector('[data-fc-drag]'));
}
function calcSave() { store.set(CALC_KEY, { deg: CALC.deg, h: CALC.h.slice(-20), x: CALC.x, y: CALC.y }); }
function calcMode() {
  CALC.el.querySelector('.fc-mode').textContent = CALC.deg ? 'ГРАД' : 'РАД';
  CALC.el.querySelector('.fc-dg').textContent = CALC.deg ? 'Град' : 'Рад';
}
function calcIns(s) {
  const i = CALC.inp;
  if (CALC.fresh) { i.value = /^[×÷+−^²]/.test(s) ? 'ANS' : ''; CALC.fresh = false; i.setSelectionRange(i.value.length, i.value.length); }
  const a = i.selectionStart, b = i.selectionEnd;
  i.value = i.value.slice(0, a) + s + i.value.slice(b); i.setSelectionRange(a + s.length, a + s.length);
  CALC.res.classList.remove('err'); i.focus();
}
function calcKey(k) {
  const i = CALC.inp;
  if (k === 'close') return calcShow(false);
  if (k === '=') return calcRun();
  if (k === 'deg') { CALC.deg = !CALC.deg; calcMode(); calcSave(); if (CALC.fresh && CALC.prev.dataset.x) calcRun(CALC.prev.dataset.x); i.focus(); return; }
  if (k === 'C') { i.value = ''; i.placeholder = 'Наберите выражение'; CALC.fresh = false; CALC.prev.textContent = ''; CALC.prev.dataset.x = ''; CALC.res.textContent = '0'; CALC.res.classList.remove('err'); i.focus(); return; }
  if (k === '⌫') {
    CALC.fresh = false; const a = i.selectionStart, b = i.selectionEnd;
    if (a !== b) { i.value = i.value.slice(0, a) + i.value.slice(b); i.setSelectionRange(a, a); }
    else if (a > 0) { const m = /(sin\(|cos\(|tg\(|ln\(|lg\(|√\(|·10\^|ANS)$/.exec(i.value.slice(0, a)), n = m ? m[0].length : 1; i.value = i.value.slice(0, a - n) + i.value.slice(a); i.setSelectionRange(a - n, a - n); }
    i.focus(); return;
  }
  if (k === '1/x' || k === '±') {
    let v = CALC.fresh || !i.value.trim() ? (CALC.ans == null ? '' : 'ANS') : i.value; CALC.fresh = false;
    if (!v) return i.focus();
    if (k === '1/x') v = '1÷(' + v + ')';
    else v = /^−\(.*\)$/.test(v) ? v.slice(2, -1) : '−(' + v + ')';
    i.value = v; i.setSelectionRange(v.length, v.length); i.focus(); return;
  }
  calcIns(CALC_INS[k] || k);
}
function calcRun(src) {
  const s = src != null ? src : CALC.inp.value.trim(); if (!s) return;
  if (src == null && CALC.h[CALC.h.length - 1] !== s) { CALC.h.push(s); calcSave(); }   // и с ошибкой - чтобы стрелкой вверх вернуть и поправить
  try {
    const v = calcEval(s, CALC.deg);
    CALC.ans = v; CALC.res.textContent = calcFmt(v); CALC.res.classList.remove('err');
    CALC.prev.textContent = s + ' ='; CALC.prev.dataset.x = s; CALC.fresh = true;
    if (src == null) { CALC.inp.value = ''; CALC.inp.placeholder = ''; }   // выражение уходит в верхнюю строку, не повторяется
    CALC.hi = -1;
  } catch (e) {
    if (!e.calc) throw e;
    CALC.res.textContent = e.message; CALC.res.classList.add('err'); CALC.fresh = false;
  }
}
function calcKeyDown(e) {
  const i = CALC.inp;
  if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); calcShow(false); return; }
  if (e.key === 'Enter' || e.key === '=') { e.preventDefault(); e.stopPropagation(); calcRun(); return; }
  if (e.key === 'Delete' && (e.ctrlKey || !i.value || CALC.fresh)) { e.preventDefault(); calcKey('C'); return; }
  if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {   // прошлые выражения
    e.preventDefault(); if (!CALC.h.length) return;
    CALC.hi = e.key === 'ArrowUp' ? (CALC.hi < 0 ? CALC.h.length - 1 : Math.max(0, CALC.hi - 1)) : (CALC.hi < 0 ? -1 : CALC.hi + 1);
    if (CALC.hi >= CALC.h.length) CALC.hi = -1;
    i.value = CALC.hi < 0 ? '' : CALC.h[CALC.hi]; i.setSelectionRange(i.value.length, i.value.length); CALC.fresh = false; return;
  }
  if (CALC.fresh && e.key.length === 1 && !e.ctrlKey && !e.altKey) {   // после «=»: знак действия продолжает от ответа, остальное начинает заново
    i.value = /[+\-*/×÷−^²]/.test(e.key) ? 'ANS' : ''; i.setSelectionRange(i.value.length, i.value.length); CALC.fresh = false;
  }
  e.stopPropagation();
}
function calcDrag(h) {
  let sx, sy, ox, oy;
  h.addEventListener('pointerdown', e => {
    if (e.button !== 0 || e.target.closest('button')) return;
    const r = CALC.el.getBoundingClientRect(); sx = e.clientX; sy = e.clientY; ox = r.left; oy = r.top;
    h.setPointerCapture(e.pointerId); h.classList.add('drag'); e.preventDefault();
  });
  h.addEventListener('pointermove', e => { if (!h.classList.contains('drag')) return; calcPlace(ox + e.clientX - sx, oy + e.clientY - sy); });
  const end = () => { if (!h.classList.contains('drag')) return; h.classList.remove('drag'); calcSave(); };
  h.addEventListener('pointerup', end); h.addEventListener('pointercancel', end);
}
function calcPlace(x, y) {
  const el = CALC.el, w = el.offsetWidth, hh = el.offsetHeight;
  if (x == null) { const r = document.querySelector(".fz-app > .fz-rail, .rail"), rl = r ? r.getBoundingClientRect().left : window.innerWidth; x = rl - w - 16; y = window.innerHeight - hh - 24; }   // слева от капсулы инструментов
  const rr = document.querySelector('.fz-app > .fz-rail'), rx = rr ? rr.getBoundingClientRect().left - 8 : window.innerWidth;   // не закрывать капсулу инструментов
  x = Math.max(4, Math.min(Math.min(window.innerWidth, rx) - w - 4, x)); y = Math.max(4, Math.min(window.innerHeight - hh - 4, y));
  el.style.left = x + 'px'; el.style.top = y + 'px'; CALC.x = x; CALC.y = y;
}
function calcShow(on) {
  if (!CALC) calcBuild();
  CALC.on = on; calcSync();
  if (on) { calcPlace(CALC.x, CALC.y); CALC.inp.focus(); CALC.inp.select(); }
  document.querySelectorAll('[data-calc]').forEach(b => b.classList.toggle('on', on));
}
function calcSync() {   // окно живёт только там, где считают (calcHere); вернулись - оно снова на месте
  if (!CALC) return;
  const vis = CALC.on && calcHere();
  if (CALC.el.hidden === !vis) return;
  CALC.el.hidden = !vis; if (vis) calcPlace(CALC.x, CALC.y);
}
const _calcRender = render;
render = function () { _calcRender.apply(this, arguments); calcSync(); if (CALC) document.querySelectorAll('[data-calc]').forEach(b => b.classList.toggle('on', CALC.on)); };
window.addEventListener('resize', () => { if (CALC && !CALC.el.hidden) calcPlace(CALC.x, CALC.y); });
