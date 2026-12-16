/* =====================================================================
   «Физпрактикум» · конструктор задач: помощь преподавателю.
   1) «Заполнить по условию» - обычный текст задачи с числами (или картинка с ним) разбирается решателем Помощника
      (helper-solve.js, helper-phys.js - без интернета): условие с местами {x}, величины, роли, единицы, диапазоны,
      формулы искомых, эталонное решение, подсказки. Затем - обычная проверка задачи (tbCheck).
   2) Панель символов: греческие буквы, индексы, степени, знаки - вставка в поле, где стоит курсор.
   3) Картинка к задаче: уменьшается и сжимается, хранится в описании задачи (img) и уходит в файл задач.
   ===================================================================== */
const TB_GR = { lambda: 'λ', nu: 'ν', omega: 'ω', mu: 'μ', eta: 'η', rho: 'ρ', varphi: 'φ', phi: 'φ', Phi: 'Φ', Gamma: 'Γ', alpha: 'α', beta: 'β', gamma: 'γ', varepsilon: 'ε', epsilon: 'ε', Delta: 'Δ', pi: 'π', sigma: 'σ', tau: 'τ', theta: 'θ' };
// единицы решателя, которых нет в записи конструктора
const TB_UFIX = { 'Дж/(кг·°C)': 'Дж/(кг·К)', 'дптр': 'м⁻¹', 'Па·м^6/моль²': 'Па·м⁶/моль²' };
// число в записи конструктора: 0,25 · 1,6·10^-19
function tbNumTx(v) {
  if (!Number.isFinite(v)) return '';
  if (v === 0) return '0';
  const e = Math.floor(Math.log10(Math.abs(v)));
  if (e >= -3 && e < 6) return String(+v.toPrecision(6)).replace('.', ',');
  return String(+(v / Math.pow(10, e)).toPrecision(5)).replace('.', ',') + '·10^' + e;
}
// обозначение величины решателя (TeX) → запись конструктора: \lambda_{кр} → λ_кр, \Delta U → ΔU
function tbSymTx(tex) {
  return String(tex).replace(/\\mathcal\{E\}/g, 'E').replace(/\\([A-Za-z]+)\s*/g, (m, w) => TB_GR[w] || w).replace(/[{}\s]/g, '').replace(/_1\/2$/, '_пол');
}
// формула решателя (дерево) → строка конструктора: sqrt(2·g·h), m·v^2/2
function tbPlain(e, sym) {
  const fn = { sqrt: 'sqrt', sin: 'sin', cos: 'cos', tan: 'tg', asin: 'arcsin', acos: 'arccos', atan: 'arctg', ln: 'ln', exp: 'exp' };
  const go = (x, p) => {
    let s, q;
    switch (x.k) {
      case 'n': s = tbNumTx(x.v); return x.v < 0 || /·/.test(s) ? '(' + s + ')' : s;
      case 'c': return 'π';
      case 'v': return sym(x.id);
      case 'neg': s = '-' + go(x.a, 3); q = 3; break;
      case '+': s = go(x.a, 1) + ' + ' + go(x.b, 1); q = 1; break;
      case '-': s = go(x.a, 1) + ' - ' + go(x.b, 2); q = 1; break;
      case '*': s = go(x.a, 2) + '·' + go(x.b, 2); q = 2; break;
      case '/': s = go(x.a, 2) + '/' + go(x.b, 3); q = 2; break;
      case '^': if (x.b.k === 'n' && x.b.v === 0.5) return 'sqrt(' + go(x.a, 0) + ')';
        s = go(x.a, 5) + '^' + go(x.b, 5); q = 4; break;
      case 'f': if (!fn[x.fn]) throw new Error('функция ' + x.fn); return fn[x.fn] + '(' + go(x.a, 0) + ')';
      default: throw new Error('запись ' + x.k);
    }
    return q < p ? '(' + s + ')' : s;
  };
  return go(e, 0);
}
// диапазон «от … до … шаг» вокруг числа из условия: у каждого курсанта свой вариант
function tbRange(v, kind) {
  if (!v) return { a: '0', b: '', st: '' };
  const x = Math.abs(v), e = Math.floor(Math.log10(x)), m = Math.pow(10, e), r = x / m;
  let st = m / 10 * (r >= 5 ? 5 : r >= 2 ? 2 : 1);
  if (kind === 'int' || (Number.isInteger(v) && x >= 2 && x < 20)) st = Math.max(1, Math.round(st));
  const nice = y => +(Math.round(y / st) * st).toPrecision(6);
  let a = Math.max(st, nice(x * 0.8)), b = nice(x * 1.2);
  if (kind === 'ang') { a = Math.max(5, a); b = Math.min(85, b); }
  if (kind === 'pct') b = Math.min(95, b);
  if (b <= a) b = +(a + 4 * st).toPrecision(6);
  if (v < 0) [a, b] = [-b, -a];
  return { a: tbNumTx(a), b: tbNumTx(b), st: tbNumTx(st) };
}
const tbCap = s => String(s || '').charAt(0).toUpperCase() + String(s || '').slice(1);
/* текст задачи → поля конструктора. Возвращает { def, ok, note } или { err } */
function tbAutoFill(src, base) {
  if (typeof HPSOLVE === 'undefined' || typeof HPS === 'undefined') return { err: 'Разбор условия не загрузился. Перезапустите программу.' };
  const text = String(src || '').replace(/\r/g, '').replace(/\s*\n\s*/g, ' ').trim();
  if (!text) return { err: 'Вставьте текст задачи: условие с числами и единицами и вопрос.' };
  let res; try { res = HPSOLVE.solve(text); } catch (e) { return { err: 'Не удалось разобрать условие: ' + e.message }; }
  if (res.kind === 'none') return { err: 'В тексте не нашлось величин с числами. Нужны данные с единицами, например «массой 2 кг», «со скоростью 10 м/с».' };
  const Q = HPSOLVE.QS, r = res.r, c = res.c, ok = res.kind === 'ok';
  // обозначения: свои у каждой величины, без повторов
  const symOf = {}, used = new Set();
  const sym = id => {
    if (symOf[id]) return symOf[id];
    let s = tbSymTx(Q[id] ? Q[id].tex : id); if (!tkNormSym(s)) s = id.replace(/[^A-Za-z0-9]/g, '') || 'x';
    let k = tkNormSym(s), i = 1; const b = s;
    while (used.has(k)) { s = b.includes('_') ? b + i : b + '_' + i; k = tkNormSym(s); i++; }
    used.add(k); return (symOf[id] = s);
  };
  const unitOk = u => { u = TB_UFIX[u] || u || ''; return unTry(u) ? u : null; };
  const qu = id => { const u = Q[id] ? Q[id].u : ''; return id === 'dT' ? 'К' : unitOk(u) || ''; };
  const rows = [], note = [];
  // 1) данные из условия (только нужные решению, если решение найдено)
  const need = ok ? r.G.filter(g => c.need.has(g.id) || r.find.includes(g.id)) : r.G;
  (need.length ? need : r.G).forEach(g => {
    const q = Q[g.id] || {}, kind = g.ang ? 'ang' : g.pct ? 'pct' : !q.u ? 'int' : '';
    let u = g.ang ? '°' : g.pct ? '%' : g.id === 'dT' ? (g.utx === '°C' ? 'К' : unitOk(g.utx)) : unitOk(g.utx), v = g.v;
    if (u == null) { u = qu(g.id); v = g.si; }   // единицу из условия конструктор не знает - число в СИ
    // число словом («третьего максимума», «5R/2») и номера уровней - постоянные: в тексте условия они не подставляются
    if (g.id === 'nup') {   // верхний уровень - свой у каждого варианта, выше нижнего
      const lo = (r.G.find(x => x.id === 'nlo') || { v: 1 }).v;
      return rows.push({ s: sym(g.id), n: tbCap(q.name || ''), role: 'given', a: String(Math.max(lo + 1, v - 2)), b: String(v + 2), st: '1', f: '', u: '', _g: g });
    }
    if (g.word || g.imp || /^(nlo|nup)$/.test(g.id)) return rows.push({ s: sym(g.id), n: tbCap(q.name || ''), role: 'const', a: tbNumTx(v), b: '', st: '', f: '', u });
    const R = tbRange(v, kind);
    rows.push({ s: sym(g.id), n: tbCap(q.name || ''), role: 'given', a: R.a, b: R.b, st: R.st, f: '', u, _g: g });
  });
  // 2) нули («из состояния покоя»), табличные значения, постоянные
  if (ok) {
    r.Z.filter(z => c.need.has(z)).forEach(z => rows.push({ s: sym(z), n: tbCap(Q[z].name), role: 'const', a: '0', b: '', st: '', f: '', u: qu(z) }));
    res.tab.forEach(x => rows.push({ s: sym(x.id), n: tbCap(Q[x.id].name) + (x.nm ? ' (' + x.nm + ')' : ''), role: 'const', a: tbNumTx(x.v), b: '', st: '', f: '', u: qu(x.id) }));
    Object.keys(c.src).forEach(k => { if (c.src[k] === 'c' && c.need.has(k)) rows.push({ s: sym(k), n: tbCap(Q[k].name), role: 'const', a: tbNumTx(c.V[k]), b: '', st: '', f: '', u: qu(k) }); });
  }
  // задача без чисел в условии («газ - водяной пар, постоянные из справочника»): данные - табличные значения
  if (ok && !rows.some(x => x.role === 'given')) rows.forEach(x => { if (x.role === 'const' && res.tab.some(t => sym(t.id) === x.s)) x.role = 'given'; });
  // 3) искомые и промежуточные - формулами; эталонное решение - те же формулы по строкам
  const sol = [], hints = [];
  if (ok) {
    for (const s of c.steps) {
      let f; try { f = tbPlain(s.ex, sym); } catch (e) { note.push('Формулу для ' + sym(s.x) + ' записать не удалось - допишите её.'); f = ''; }
      rows.push({ s: sym(s.x), n: tbCap(Q[s.x].name), role: r.find.includes(s.x) ? 'find' : 'aux', a: '', b: '', st: '', f, u: qu(s.x) });
      if (f) sol.push(sym(s.x) + ' = ' + f);
      const h = tbCap(s.f.name); if (h && !hints.includes(h) && hints.length < 3) hints.push(h);
    }
  } else r.find.forEach(id => rows.push({ s: sym(id), n: tbCap(Q[id].name), role: 'find', a: '', b: '', st: '', f: '', u: qu(id) }));
  // одна искомая - в конце списка; сначала то, что считается раньше
  rows.sort((x, y) => ({ given: 0, const: 1, aux: 2, find: 3 })[x.role] - ({ given: 0, const: 1, aux: 2, find: 3 })[y.role]);
  if (hints.length < 3) ['Запишите «Дано» и переведите величины в СИ.', 'Выразите искомую величину из формулы, потом подставьте числа.'].forEach(h => { if (hints.length < 3) hints.push(h); });
  // 4) условие: числа с единицами → {обозначение}
  const raw = text.replace(/[ \t]+/g, ' ').replace(/(^|[^\d.,·*×⋅\s]\s?|\s)10\s*\^\s*\(?\s*([-−–]?\d+)\s*\)?/g, '$11·10^$2');
  const spans = rows.filter(x => x._g && Number.isFinite(x._g.at)).map(x => { const g = x._g, i = g.at, j = i + g.raw.length, u = HPS.unitAt(raw, j); return { i, j: u && u.end ? u.end : j, s: x.s, w: g.word }; })
    .filter(x => x.w || raw.slice(x.i, x.i + 1).match(/[\d+-]/)).sort((a, b) => b.i - a.i);
  let cond = raw; spans.forEach(x => { cond = cond.slice(0, x.i) + '{' + x.s + '}' + (x.w ? '-го' : '') + cond.slice(x.j); });
  rows.forEach(x => { delete x._g; });
  if (!ok) note.push(res.kind === 'nofind' ? 'Не понял, что нужно найти: добавьте искомую величину («Найти») и её формулу.' : 'Связать данные с искомым известными формулами не получилось (несколько тел, этапы, рисунок?) - допишите формулы и решение вручную.');
  const names = r.find.map(id => Q[id].name);
  // тема сборника - по величинам задачи
  const ids = new Set([...r.G.map(g => g.id), ...r.find, ...(ok ? c.steps.map(x => x.x) : [])]), has = L => L.some(x => ids.has(x));
  const topic = has(['T12', 'lamd', 'Ac', 'N0', 'mdef', 'Eb']) ? 9 : has(['Eph', 'Aout', 'Uz', 'lamk', 'hP', 'nlo', 'nup']) || (ids.has('p') && ids.has('lam')) ? 7 : has(['B', 'dB', 'Phi', 'dPhi', 'Ei', 'Li', 'Wm', 'XL', 'XC', 'Um', 'Im']) ? 3
    : has(['dx', 'xk', 'dsl', 'Lsc', 'dfl', 'dfl2', 'dg', 'Nl']) ? 6 : r.F.has('dulong') ? 8
    : has(['avw', 'bvw', 'Tkr', 'pkr', 'Vmk', 'rhok', 'pin', 'prid', 'Cv']) ? 4 : has(['etav', 'Re', 'Rek', 'vk', 'dpr', 'dh', 'Qv']) ? 1
    : has(['U', 'U1', 'U2', 'I', 'I1', 'I2', 'Ik', 'Rr', 'Rr1', 'Rr2', 'rr', 'rhoe', 'qe', 'qe1', 'qe2', 'C', 'Ef', 'phi', 'Ee', 'Wc']) ? 2
    : has(['Q', 'Q1', 'Q2', 'c', 'tc', 'tc1', 'tc2', 'dT', 'TK', 'TK1', 'TK2', 'L', 'lamf', 'q', 'nmol', 'M', 'Ui', 'dUi', 'nc']) ? 4
    : has(['nu', 'w', 'lam']) || (ids.has('T') && !ids.has('TK')) ? 5 : has(['Dopt', 'ff', 'Gam', 'n']) ? 6 : 1;
  const def = Object.assign({}, base, { topic, text: cond, q: rows, sol: sol.length ? sol : [''], hints,
    title: String(base.title || '').trim() || tbCap(names.join(' и ')) || 'Задача' });
  return { def, ok, note };
}
/* ---------- панель символов: вставка в поле с курсором ---------- */
const TB_PAL = [['Греческие', 'α β γ δ Δ ε η θ λ μ ν ξ π ρ σ τ φ Φ ω Ω'], ['Индексы', '₀ ₁ ₂ ₃ _'], ['Степени', '² ³ ⁻¹ ⁻² ^'], ['Знаки', '· / √ ° ± ≈ { }']];
let TB_LASTF = null;
const tbPalHtml = () => `<div class="tb-pal" id="tb-pal" title="Нажмите символ - он встанет туда, где курсор. Можно набирать и латиницей: rho → ρ, eta → η, lambda → λ, Delta → Δ.">${TB_PAL.map(([g, s]) => `<span class="tb-pg"><small>${g}</small>${s.split(' ').map(ch => `<button type="button" data-tbch="${esc(ch)}">${esc(ch)}</button>`).join('')}</span>`).join('')}</div>`;
function tbInsert(ch) {
  const el = TB_LASTF && document.contains(TB_LASTF) ? TB_LASTF : null; if (!el) return toast('Сначала нажмите на поле, куда вставить символ.');
  // в обозначениях и формулах «√» - это sqrt(), индекс «₁» - это _1 (так понимает запись)
  const f = el.classList.contains('tb-sym') || el.classList.contains('tb-f') || el.dataset.tbf === 'sol';
  let t = ch; if (f) t = ({ '√': 'sqrt(', '₀': '_0', '₁': '_1', '₂': '_2', '₃': '_3', '²': '^2', '³': '^3', '⁻¹': '^-1', '⁻²': '^-2' })[ch] || ch;
  el.focus(); const a = el.selectionStart ?? el.value.length, b = el.selectionEnd ?? a;
  el.setRangeText(t, a, b, 'end'); el.dispatchEvent(new Event('input', { bubbles: true }));
}
document.addEventListener('focusin', e => { const t = e.target; if (SCREEN === 'teacher' && TBE && t.matches && t.matches('.tb-ed input:not([type]), .tb-ed input[type="text"], .tb-ed textarea')) TB_LASTF = t; });
document.addEventListener('mousedown', e => { if (e.target.closest && e.target.closest('[data-tbch]')) e.preventDefault(); });   // фокус остаётся в поле
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-tbch]'); if (b && SCREEN === 'teacher') tbInsert(b.dataset.tbch); });
/* ---------- картинка к задаче ---------- */
function tbImgRead(f, max, cb) {
  if (!f) return; if (!/^image\//.test(f.type) && !/\.(png|jpe?g|bmp|webp|gif)$/i.test(f.name || '')) return toast('Нужна картинка: PNG, JPG, BMP или WebP.', 'bad');
  if (f.size > 25 * 1024 * 1024) return toast('Картинка слишком большая (больше 25 МБ).', 'bad');
  const url = URL.createObjectURL(f), im = new Image();
  im.onload = () => { URL.revokeObjectURL(url); cb(im); };
  im.onerror = () => { URL.revokeObjectURL(url); toast('Не удалось открыть картинку: файл повреждён или формат не поддерживается.', 'bad'); };
  im.src = url;
}
function tbCanvas(im, max) { const k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(im.naturalWidth * k)); c.height = Math.max(1, Math.round(im.naturalHeight * k)); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height); return c; }
// для курсанта: до 1000 px, не больше ~250 КБ (файл задач передаётся на флешке)
function tbImgData(im) {
  for (const [mx, q] of [[1000, 0.85], [900, 0.75], [760, 0.7], [600, 0.65]]) {
    const c = tbCanvas(im, mx); let d = c.toDataURL('image/webp', q); if (!/^data:image\/webp/.test(d)) d = c.toDataURL('image/jpeg', q);
    if (d.length < 340000 || mx === 600) return d;
  }
}
document.addEventListener('change', e => {
  const t = e.target; if (SCREEN !== 'teacher' || !TBE) return;
  if (t.id === 'tb-imgf') { const f = t.files && t.files[0]; t.value = ''; tbImgRead(f, 1000, im => { TBE.img = tbImgData(im); render(); toast(`${ic('circle-check')} Картинка добавлена - ${who('n')} увидит её под условием`); }); }
  if (t.id === 'tb-ocrf') { const f = t.files && t.files[0]; t.value = ''; tbImgRead(f, 2400, im => {
    const m = $('#tb-amsg'); if (m) m.innerHTML = `<span class="mute">${ic('loader')} Читаю текст с картинки…</span>`;
    fzChunk('helper').then(okc => { if (!okc || typeof hpOcr !== 'function') throw new Error('нет распознавания');
      return hpOcr(tbCanvas(im, 2400)); }).then(txt => { TBE._src = String(txt || '').trim(); if (!TBE._src) { const m2 = $('#tb-amsg'); if (m2) m2.innerHTML = `<span class="bad">Текст на картинке не разобрал. Вставьте условие текстом.</span>`; return; } tbDoAuto(); })
      .catch(() => { const m2 = $('#tb-amsg'); if (m2) m2.innerHTML = `<span class="bad">Не удалось прочитать картинку. Вставьте условие текстом.</span>`; }); }); }
});
function tbDoAuto() {
  const src = TBE._src || '';
  fzChunk('helper').then(okc => {
    if (!okc) return toast('Не удалось загрузить разбор условия: файл программы повреждён.', 'bad');
    const R = tbAutoFill(src, tbClean(TBE));
    if (R.err) { TBE._amsg = { bad: true, t: R.err }; render(); return; }
    const keep = { id: TBE.id, _new: TBE._new, img: TBE.img, _src: src };
    TBE = Object.assign(R.def, keep); while (TBE.hints.length < 3) TBE.hints.push('');
    TBCHK = tbCheck(tbClean(TBE));
    TBE._amsg = { bad: !R.ok, t: R.ok ? (TBCHK.errs.length ? 'Заполнил по условию, но проверка нашла ошибки - поправьте отмеченное ниже.' : 'Заполнил по условию и проверил: задача работает. Посмотрите диапазоны чисел и названия.') : 'Заполнил, что понял.', notes: R.note };
    render();
  });
}
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-t="tb-auto"], [data-t="tb-ocr"], [data-t="tb-img"], [data-t="tb-imgdel"]'); if (!b || SCREEN !== 'teacher' || !TBE) return;
  if (b.dataset.t === 'tb-auto') { const s = $('#tb-src'); TBE._src = s ? s.value : ''; tbDoAuto(); }
  if (b.dataset.t === 'tb-ocr') $('#tb-ocrf').click();
  if (b.dataset.t === 'tb-img') $('#tb-imgf').click();
  if (b.dataset.t === 'tb-imgdel') { delete TBE.img; render(); }
});
document.addEventListener('input', e => { if (e.target.id === 'tb-src' && TBE) TBE._src = e.target.value; });
// блок «Заполнить по условию» над формой
function tbAutoHtml(E) {
  const m = E._amsg;
  return `<section class="card tb-auto"><div class="tb-ah">${ic('square-pen')}<div><b>Заполнить по условию</b><small>Вставьте обычный текст задачи с числами - программа сама заполнит условие, величины, формулы и решение. Можно и с картинки.</small></div></div>
    <textarea id="tb-src" rows="3" placeholder="Тело массой 200 г движется с ускорением 3 м/с². Найдите силу, действующую на тело.">${esc(E._src || '')}</textarea>
    <div class="row tb-arow"><button class="btn" data-t="tb-auto">${ic('list-checks')} Заполнить</button><button class="btn line" data-t="tb-ocr">${ic('image')} С картинки</button><input type="file" id="tb-ocrf" accept="image/png,image/jpeg,image/bmp,image/webp,image/gif" hidden>
      <span id="tb-amsg">${m ? `<span class="${m.bad ? 'bad' : 'ok'}">${esc(m.t)}</span>${(m.notes || []).map(x => `<span class="bad">${esc(x)}</span>`).join('')}` : ''}</span></div></section>`;
}
function tbImgHtml(E) {
  return `<div class="tb-img">${E.img ? `<img src="${E.img}" alt="Рисунок к задаче"><button class="btn ghost" data-t="tb-img">${ic('image')} Заменить</button><button class="btn ghost" data-t="tb-imgdel">${ic('trash-2')} Убрать</button>`
    : `<button class="btn line" data-t="tb-img">${ic('paperclip')} Картинка к задаче</button><small class="mute">рисунок, схема или график - ${who('n')} увидит под условием</small>`}<input type="file" id="tb-imgf" accept="image/png,image/jpeg,image/bmp,image/webp,image/gif" hidden></div>`;
}
