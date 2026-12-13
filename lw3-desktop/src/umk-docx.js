/* =====================================================================
   «Физпрактикум» · УМК дисциплины: документ → файл Word (.docx) по ГОСТ 7.32
   (Times New Roman 14, интервал 1,5, отступ 1,25 см, поля 30/15/20/20 мм, номер страницы внизу по центру).
   Формулы — настоящие формулы Word (OMML), их можно править в редакторе формул; индексы и степени — тоже формулы.
   Документ — список блоков (общий с просмотром на экране, umk.js):
     { k: 'h', l: 1|2|3, r, pb, c }   заголовок (pb — с новой страницы, c — по центру)
     { k: 'p', r, al: 'c'|'l'|'r'|'j', ni, sz, b, sa, sb }   абзац (ni — без абзацного отступа, sa/sb — отбивка после/до, пт)
     { k: 'li', r, mk }   пункт списка (mk — «–» или «1)»)
     { k: 'm', tex }      формула отдельной строкой
     { k: 'tbl', rows, w }  таблица (первая строка — шапка; w — доли ширины столбцов)
     { k: 'pb' }          новая страница
     { k: 'toc', l }      содержание (поле Word, заполняется при открытии)
   Части абзаца r: строка, { t, b, i, sub, sup } или { m: TeX } — формула в строке.
   ===================================================================== */
const DX_TW = 9355;   // ширина текста, twips (210 − 30 − 15 мм)
const dxX = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');

/* ---------- TeX → формула Word (OMML) ---------- */
const TX_SYM = { alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ϵ', varepsilon: 'ε', zeta: 'ζ', eta: 'η', theta: 'θ', vartheta: 'ϑ', iota: 'ι', kappa: 'κ', varkappa: 'ϰ',
  lambda: 'λ', mu: 'μ', nu: 'ν', xi: 'ξ', pi: 'π', varpi: 'ϖ', rho: 'ρ', varrho: 'ϱ', sigma: 'σ', varsigma: 'ς', tau: 'τ', upsilon: 'υ', phi: 'ϕ', varphi: 'φ', chi: 'χ', psi: 'ψ', omega: 'ω',
  Gamma: 'Γ', Delta: 'Δ', Theta: 'Θ', Lambda: 'Λ', Xi: 'Ξ', Pi: 'Π', Sigma: 'Σ', Upsilon: 'Υ', Phi: 'Φ', Psi: 'Ψ', Omega: 'Ω',
  cdot: '·', times: '×', div: '÷', pm: '±', mp: '∓', approx: '≈', sim: '∼', simeq: '≃', cong: '≅', equiv: '≡', ne: '≠', neq: '≠', le: '≤', leq: '≤', ge: '≥', geq: '≥',
  ll: '≪', gg: '≫', lesssim: '≲', gtrsim: '≳', propto: '∝', infty: '∞', partial: '∂', nabla: '∇', hbar: 'ℏ', ell: 'ℓ', circ: '∘', degree: '°', prime: '′',
  to: '→', rightarrow: '→', leftarrow: '←', Rightarrow: '⇒', Leftarrow: '⇐', Leftrightarrow: '⇔', leftrightarrow: '↔', uparrow: '↑', downarrow: '↓',
  perp: '⊥', parallel: '∥', angle: '∠', ldots: '…', cdots: '⋯', dots: '…', langle: '⟨', rangle: '⟩', lbrace: '{', rbrace: '}', vert: '|', Vert: '‖', mid: '|',
  quad: ' ', qquad: '  ', ',': ' ', ':': ' ', ';': ' ', '!': '', ' ': ' ', '{': '{', '}': '}', '%': '%', '#': '#', '&': '&', '_': '_', '|': '‖', in: '∈', cdotp: '·' };
const TX_ACC = { vec: '⃗', dot: '̇', ddot: '̈', tilde: '̃', hat: '̂', check: '̌', breve: '̆' };
const TX_FN = ['sin', 'cos', 'tg', 'ctg', 'tan', 'cot', 'arcsin', 'arccos', 'arctg', 'sh', 'ch', 'th', 'ln', 'lg', 'log', 'exp', 'max', 'min', 'lim', 'det', 'sinh', 'cosh', 'tanh'];
const TX_NARY = { sum: '∑', prod: '∏', int: '∫', iint: '∬', oint: '∮' };
const TX_CAL = { A: '𝒜', B: 'ℬ', C: '𝒞', D: '𝒟', E: 'ℰ', F: 'ℱ', G: '𝒢', H: 'ℋ', I: 'ℐ', J: '𝒥', K: '𝒦', L: 'ℒ', M: 'ℳ', N: '𝒩', O: '𝒪', P: '𝒫', Q: '𝒬', R: 'ℛ', S: '𝒮', T: '𝒯', U: '𝒰', V: '𝒱', W: '𝒲', X: '𝒳', Y: '𝒴', Z: '𝒵' };

function txTokens(s) {
  const T = []; let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (c === '\\') {
      const m = /^[A-Za-z]+/.exec(s.slice(i + 1));
      if (m) { T.push({ t: 'c', v: m[0] }); i += 1 + m[0].length; while (s[i] === ' ') i++; }
      else { T.push({ t: 'c', v: s[i + 1] || '' }); i += 2; }
    } else if (c === '{' || c === '}' || c === '^' || c === '_') { T.push({ t: c }); i++; }
    else if (/\s/.test(c)) i++;
    else { const cp = s.codePointAt(i), ch = String.fromCodePoint(cp); T.push({ t: 'ch', v: ch }); i += ch.length; }
  }
  return T;
}
/* разбор в дерево: run {s, p (прямой), n (обычный текст)}, f, rad, acc, bar, sc (индексы), nary, d (скобки) */
function txParse(src) {
  const T = txTokens(src); let i = 0;
  const peek = () => T[i], next = () => T[i++];
  const raw = () => {   // содержимое {…} как есть (для \text)
    if (!peek() || peek().t !== '{') { const a = next(); return a ? (a.v || '') : ''; }
    next(); let d = 1, out = '';
    while (i < T.length) { const a = next(); if (a.t === '{') d++; if (a.t === '}' && !--d) break; out += a.t === 'c' ? (TX_SYM[a.v] != null ? TX_SYM[a.v] : a.v.length === 1 ? a.v : '\\' + a.v + ' ') : a.t === 'ch' ? a.v : a.t; }
    return out;
  };
  const arg = () => { const a = peek(); if (!a) return []; if (a.t === '{') { next(); const L = expr('}'); return L; } const x = atom(); return x ? [x] : []; };
  function expr(end) {
    const L = [];
    while (i < T.length) {
      const a = peek();
      if (end === '}' && a.t === '}') { next(); break; }
      if (end === 'right' && a.t === 'c' && a.v === 'right') break;
      if (a.t === '^' || a.t === '_') { L.push(scripts({ k: 'run', s: '' })); continue; }
      const x = atom(); if (!x) continue;
      L.push(peek() && (peek().t === '^' || peek().t === '_') ? scripts(x) : x);
    }
    return L;
  }
  function scripts(base) {
    let sub = null, sup = null;
    while (peek() && (peek().t === '^' || peek().t === '_')) { const t = next().t, a = arg(); if (t === '^') sup = a; else sub = a; }
    if (sup && !sub && sup.length === 1 && sup[0].k === 'run' && sup[0].s === '∘') return { k: 'grp', L: [base, { k: 'run', s: '°', p: 1 }] };
    // одинокий знак в индексе (e⁺, e⁻) - обычным текстом: иначе LibreOffice ждёт второе слагаемое
    [sub, sup].forEach(a => { if (a && a.length === 1 && a[0].k === 'run' && /^[+\u2212]$/.test(a[0].s)) a[0].n = 1; });
    if (base.k === 'nary') { base.sub = sub || base.sub; base.sup = sup || base.sup; return base; }
    return { k: 'sc', e: [base], sub, sup };
  }
  function delim() { const a = next(); if (!a) return ''; if (a.t === 'ch') return a.v === '.' ? '' : a.v; if (a.t === 'c') return TX_SYM[a.v] != null ? TX_SYM[a.v] : a.v; return a.t === '{' || a.t === '}' ? a.t : ''; }
  function atom() {
    const a = next(); if (!a) return null;
    if (a.t === '{') return { k: 'grp', L: expr('}') };
    if (a.t === '}') return null;
    if (a.t === 'ch') return { k: 'run', s: a.v === "'" ? '′' : a.v === '*' ? '∗' : a.v === '-' ? '−' : a.v, p: /[А-Яа-яЁё]/.test(a.v) ? 1 : 0 };
    const v = a.v;
    if (v === 'frac' || v === 'dfrac' || v === 'tfrac' || v === 'cfrac') { const n = arg(), d = arg(); return { k: 'f', n, d }; }
    if (v === 'sqrt') {
      let deg = null; if (peek() && peek().t === 'ch' && peek().v === '[') { next(); deg = []; while (i < T.length && !(peek().t === 'ch' && peek().v === ']')) { const x = atom(); if (x) deg.push(x); } next(); }
      return { k: 'rad', deg, e: arg() };
    }
    if (TX_ACC[v]) return { k: 'acc', c: TX_ACC[v], e: arg() };
    if (v === 'bar' || v === 'overline') return { k: 'bar', e: arg() };
    if (v === 'text' || v === 'textrm' || v === 'mbox' || v === 'textit' || v === 'textbf') return { k: 'run', s: raw(), n: 1 };
    if (v === 'operatorname' || v === 'mathrm' || v === 'rm') return { k: 'run', s: raw(), p: 1 };
    if (v === 'mathbf' || v === 'boldsymbol' || v === 'bm') return { k: 'grp', L: arg() };
    if (v === 'mathcal' || v === 'mathscr') return { k: 'run', s: raw().replace(/[A-Z]/g, c => TX_CAL[c] || c) };
    if (v === 'htmlClass') { raw(); return { k: 'grp', L: arg() }; }
    if (v === 'cst' || v === 'displaystyle' || v === 'textstyle' || v === 'limits' || v === 'nolimits') return v === 'cst' ? { k: 'grp', L: arg() } : { k: 'run', s: '' };
    if (v === 'left') { const b = delim(), L = expr('right'); next(); const e = delim(); return { k: 'd', b, e, L }; }
    if (v === 'right') { delim(); return null; }
    if (TX_NARY[v]) return { k: 'nary', c: TX_NARY[v], sub: null, sup: null, e: [] };
    if (TX_FN.includes(v)) return { k: 'run', s: v, p: 1 };
    if (TX_SYM[v] != null) return { k: 'run', s: TX_SYM[v], p: /^[A-Z]/.test(v) ? 1 : 0 };
    return { k: 'run', s: v, p: 1 };
  }
  const L = expr(null);
  // у знака суммы/интеграла выражение под знаком - следующий элемент
  const fix = L => { for (let j = 0; j < L.length; j++) { const x = L[j]; ['L', 'e', 'n', 'd', 'sub', 'sup', 'deg'].forEach(k => { if (Array.isArray(x[k])) fix(x[k]); }); if (x.k === 'nary' && !x.e.length && L[j + 1]) x.e = L.splice(j + 1, 1); } return L; };
  // |x| - скобки модуля (одинокая «|» ломает формулу в LibreOffice)
  const isBar = x => x && x.k === 'run' && x.s === '|' && !x.n, barOf = x => isBar(x) ? 1 : x && x.k === 'sc' && x.e.length === 1 && isBar(x.e[0]) ? 2 : 0;
  const abs = L => { L.forEach(x => ['L', 'e', 'n', 'd', 'sub', 'sup', 'deg'].forEach(k => { if (Array.isArray(x[k])) abs(x[k]); }));
    for (let j = 0; j < L.length; j++) { if (!isBar(L[j])) continue; let k = j + 1; while (k < L.length && !barOf(L[k])) k++; if (k >= L.length) break;
      const d = { k: 'd', b: '|', e: '|', L: L.slice(j + 1, k) }, end = L[k]; L.splice(j, k - j + 1, barOf(end) === 2 ? Object.assign({}, end, { e: [d] }) : d); }
    return L; };
  return abs(fix(L));
}
const OM_RPR = '<w:rPr><w:rFonts w:ascii="Cambria Math" w:hAnsi="Cambria Math"/></w:rPr>';
function omRun(x) {
  if (!x.s) return '';
  const pr = x.n ? '<m:rPr><m:nor/></m:rPr><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/></w:rPr>' : (x.p ? '<m:rPr><m:sty m:val="p"/></m:rPr>' : '') + OM_RPR;
  // переменные - по одной латинской букве в прогоне: «It» - это I·t (и LibreOffice не путает с командой it)
  const parts = x.n || x.p ? [x.s] : x.s.match(/[A-Za-z]|[^A-Za-z]+/g);
  return parts.map(t => `<m:r>${pr}<m:t xml:space="preserve">${dxX(t)}</m:t></m:r>`).join('');
}
function omList(L) {
  let out = '', buf = null;
  const flush = () => { if (buf) { out += omRun(buf); buf = null; } };
  for (const x of L || []) {
    if (x.k === 'run') { if (buf && !!buf.p === !!x.p && !!buf.n === !!x.n) buf.s += x.s; else { flush(); buf = Object.assign({}, x); } continue; }
    flush(); out += omNode(x);
  }
  flush(); return out;
}
const omE = (tag, L) => `<m:${tag}>${omList(L)}</m:${tag}>`;
function omNode(x) {
  switch (x.k) {
    case 'grp': return omList(x.L);
    case 'f': return `<m:f>${omE('num', x.n)}${omE('den', x.d)}</m:f>`;
    case 'rad': return x.deg ? `<m:rad>${omE('deg', x.deg)}${omE('e', x.e)}</m:rad>` : `<m:rad><m:radPr><m:degHide m:val="1"/></m:radPr><m:deg/>${omE('e', x.e)}</m:rad>`;
    case 'acc': return `<m:acc><m:accPr><m:chr m:val="${x.c}"/></m:accPr>${omE('e', x.e)}</m:acc>`;
    case 'bar': return `<m:bar><m:barPr><m:pos m:val="top"/></m:barPr>${omE('e', x.e)}</m:bar>`;
    case 'sc':
      if (x.sub && x.sup) return `<m:sSubSup>${omE('e', x.e)}${omE('sub', x.sub)}${omE('sup', x.sup)}</m:sSubSup>`;
      if (x.sub) return `<m:sSub>${omE('e', x.e)}${omE('sub', x.sub)}</m:sSub>`;
      return `<m:sSup>${omE('e', x.e)}${omE('sup', x.sup || [])}</m:sSup>`;
    case 'nary': return `<m:nary><m:naryPr><m:chr m:val="${x.c}"/>${x.c === '∑' || x.c === '∏' ? '<m:limLoc m:val="undOvr"/>' : '<m:limLoc m:val="subSup"/>'}${x.sub ? '' : '<m:subHide m:val="1"/>'}${x.sup ? '' : '<m:supHide m:val="1"/>'}</m:naryPr>${omE('sub', x.sub || [])}${omE('sup', x.sup || [])}${omE('e', x.e)}</m:nary>`;
    case 'd': return `<m:d><m:dPr><m:begChr m:val="${dxX(x.b)}"/><m:endChr m:val="${dxX(x.e)}"/></m:dPr>${omE('e', x.L)}</m:d>`;
  }
  return '';
}
const txOmml = tex => { try { return `<m:oMath>${omList(txParse(String(tex)))}</m:oMath>`; } catch (e) { return `<m:oMath>${omRun({ s: String(tex), n: 1 })}</m:oMath>`; } };

/* ---------- документ Word ---------- */
const dxRun = (t, o = {}) => {
  if (t === '\t') return '<w:r><w:tab/></w:r>';
  const pr = (o.b ? '<w:b/><w:bCs/>' : '') + (o.i ? '<w:i/><w:iCs/>' : '') + (o.sz ? `<w:sz w:val="${o.sz * 2}"/><w:szCs w:val="${o.sz * 2}"/>` : '') + (o.sub ? '<w:vertAlign w:val="subscript"/>' : o.sup ? '<w:vertAlign w:val="superscript"/>' : '');
  return String(t).split('\t').map((s, k) => (k ? '<w:r><w:tab/></w:r>' : '') + (s ? `<w:r>${pr ? `<w:rPr>${pr}</w:rPr>` : ''}<w:t xml:space="preserve">${dxX(s)}</w:t></w:r>` : '')).join('');
};
function dxRuns(r, base = {}) {
  return (Array.isArray(r) ? r : [r]).map(x => {
    if (x == null || x === '') return '';
    if (typeof x === 'string') return dxRun(x, base);
    if (x.m != null) {
      // формула со знака отношения («= 1,66·10⁻²⁷») - знак текстом: формула без левой части ломается в LibreOffice
      const m = String(x.m).match(/^\s*(=|<|>|\\approx|\\sim|\\le|\\ge|\\to|\\Rightarrow)(?![a-zA-Z])\s*/);
      return m && m[0].length < x.m.length ? dxRun({ '=': '= ', '<': '< ', '>': '> ', '\\approx': '≈ ', '\\sim': '~ ', '\\le': '≤ ', '\\ge': '≥ ', '\\to': '→ ', '\\Rightarrow': '⇒ ' }[m[1]], base) + txOmml(x.m.slice(m[0].length)) : txOmml(x.m);
    }
    return dxRun(x.t, { b: x.b || base.b, i: x.i || base.i, sub: x.sub, sup: x.sup, sz: x.sz || base.sz });
  }).join('');
}
const DX_JC = { c: 'center', l: 'left', r: 'right', j: 'both' };
function dxPPr(o) {
  let s = '';
  if (o.st) s += `<w:pStyle w:val="${o.st}"/>`;
  if (o.kn) s += '<w:keepNext/>';
  if (o.pb) s += '<w:pageBreakBefore/>';
  if (o.tabs) s += `<w:tabs>${o.tabs.map(([v, p, ld]) => `<w:tab w:val="${v}"${ld ? ` w:leader="${ld}"` : ''} w:pos="${p}"/>`).join('')}</w:tabs>`;
  if (o.sb != null || o.sa != null || o.ls) s += `<w:spacing${o.sb != null ? ` w:before="${o.sb * 20}"` : ''}${o.sa != null ? ` w:after="${o.sa * 20}"` : ''}${o.ls ? ` w:line="${o.ls}" w:lineRule="auto"` : ''}/>`;
  if (o.ind) s += `<w:ind${o.ind.l != null ? ` w:left="${o.ind.l}"` : ''}${o.ind.f != null ? ` w:firstLine="${o.ind.f}"` : ''}${o.ind.h != null ? ` w:hanging="${o.ind.h}"` : ''}/>`;
  if (o.jc) s += `<w:jc w:val="${o.jc}"/>`;
  return s ? `<w:pPr>${s}</w:pPr>` : '';
}
function dxColW(rows, w) {
  const n = Math.max(...rows.map(r => r.length));
  if (w && w.length === n) { const s = w.reduce((a, b) => a + b, 0); return w.map(x => Math.round(DX_TW * x / s)); }
  const txt = c => (Array.isArray(c) ? c : [c]).map(x => typeof x === 'string' ? x : x && x.t ? x.t : x && x.m ? x.m : '').join('');
  const minw = [], wt = [];
  for (let j = 0; j < n; j++) {
    const col = rows.map(r => txt(r[j] || '')), lw = Math.max(3, ...col.map(t => Math.max(0, ...t.split(/\s+/).map(x => x.length))));
    minw.push(Math.min(1930, lw * 125 + 200)); const body = col.slice(1).length ? col.slice(1) : col;
    wt.push(Math.max(2, body.reduce((a, t) => a + t.length, 0) / body.length));
  }
  let ws = minw.map((m, j) => Math.max(m, DX_TW * wt[j] / wt.reduce((a, b) => a + b, 0)));
  for (let k = 0; k < 20; k++) { const ex = ws.reduce((a, b) => a + b, 0) - DX_TW; if (ex <= 5) break; const fr = ws.map((x, j) => x - minw[j]), fs = fr.reduce((a, b) => a + b, 0) || 1; ws = ws.map((x, j) => x - ex * fr[j] / fs); }
  return ws.map(Math.round);
}
function dxTable(b) {
  const W = dxColW(b.rows, b.w), bd = ['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(s => `<w:${s} w:val="single" w:sz="4" w:space="0" w:color="000000"/>`).join('');
  const cell = (c, wd, head) => `<w:tc><w:tcPr><w:tcW w:w="${wd}" w:type="dxa"/></w:tcPr><w:p>${dxPPr({ ls: 240, ind: { f: 0 }, jc: head || b.cc ? 'center' : 'left' })}${dxRuns(c, { sz: 12, b: head })}</w:p></w:tc>`;
  return `<w:tbl><w:tblPr><w:tblW w:w="${DX_TW}" w:type="dxa"/><w:tblBorders>${bd}</w:tblBorders><w:tblLayout w:type="fixed"/><w:tblCellMar><w:left w:w="80" w:type="dxa"/><w:right w:w="80" w:type="dxa"/></w:tblCellMar></w:tblPr>`
    + `<w:tblGrid>${W.map(x => `<w:gridCol w:w="${x}"/>`).join('')}</w:tblGrid>`
    + b.rows.map((r, i) => `<w:tr><w:trPr><w:cantSplit/>${i === 0 && b.head !== false ? '<w:tblHeader/>' : ''}</w:trPr>${W.map((wd, j) => cell(r[j] == null ? '' : r[j], wd, i === 0 && b.head !== false)).join('')}</w:tr>`).join('')
    + '</w:tbl><w:p>' + dxPPr({ ls: 240, sa: 0 }) + '</w:p>';
}
function dxBlock(b) {
  switch (b.k) {
    case 'h': return `<w:p>${dxPPr({ st: 'Heading' + b.l, pb: b.pb, jc: b.c ? 'center' : null, ind: b.c ? { f: 0 } : null })}${dxRuns(b.r)}</w:p>`;
    case 'p': return `<w:p>${dxPPr({ kn: b.kn, jc: DX_JC[b.al || 'j'], ind: b.ni ? { f: 0, l: b.li || 0 } : null, sa: b.sa, sb: b.sb, ls: b.ls, tabs: b.tabs })}${dxRuns(b.r, { b: b.b, sz: b.sz })}</w:p>`;
    case 'li': return `<w:p>${dxPPr({ jc: 'both' })}${dxRun((b.mk || '–') + ' ')}${dxRuns(b.r)}</w:p>`;
    case 'm': return `<w:p>${dxPPr({ jc: 'center', ind: { f: 0 }, sb: 6, sa: 6 })}<m:oMathPara>${txOmml(b.tex)}</m:oMathPara></w:p>`;
    case 'tbl': return dxTable(b);
    case 'pb': return '<w:p><w:r><w:br w:type="page"/></w:r></w:p>';
    case 'toc': {
      const L = b.items || [];
      const fb = `<w:r><w:fldChar w:fldCharType="begin" w:dirty="true"/></w:r><w:r><w:instrText xml:space="preserve"> TOC \\o "1-${b.l || 1}" \\h \\z \\u </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r>`;
      const rows = L.length ? L.map((t, k) => `<w:p>${dxPPr({ st: 'TOC1', tabs: [['right', DX_TW, 'dot']] })}${k ? '' : fb}${dxRun(t)}${k === L.length - 1 ? '<w:r><w:fldChar w:fldCharType="end"/></w:r>' : ''}</w:p>`).join('')
        : `<w:p>${fb}<w:r><w:fldChar w:fldCharType="end"/></w:r></w:p>`;
      return rows;
    }
  }
  return '';
}
const DX_NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math"';
function dxStyles() {
  const rf = '<w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:eastAsia="Times New Roman" w:cs="Times New Roman"/>';
  const h = (id, name, lvl, extra, rpr) => `<w:style w:type="paragraph" w:styleId="${id}"><w:name w:val="${name}"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:keepLines/>${extra}<w:outlineLvl w:val="${lvl}"/></w:pPr><w:rPr><w:b/><w:bCs/>${rpr || ''}</w:rPr></w:style>`;
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<w:styles ${DX_NS}><w:docDefaults><w:rPrDefault><w:rPr>${rf}<w:sz w:val="28"/><w:szCs w:val="28"/><w:lang w:val="ru-RU" w:eastAsia="ru-RU" w:bidi="ar-SA"/></w:rPr></w:rPrDefault>`
    + `<w:pPrDefault><w:pPr><w:widowControl/><w:spacing w:after="0" w:line="360" w:lineRule="auto"/><w:ind w:firstLine="709"/><w:jc w:val="both"/></w:pPr></w:pPrDefault></w:docDefaults>`
    + `<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>`
    + h('Heading1', 'heading 1', 0, '<w:spacing w:before="0" w:after="240"/><w:ind w:firstLine="0"/><w:jc w:val="center"/>')
    + h('Heading2', 'heading 2', 1, '<w:spacing w:before="240" w:after="120"/><w:jc w:val="left"/>')
    + h('Heading3', 'heading 3', 2, '<w:spacing w:before="120" w:after="60"/><w:jc w:val="left"/>')
    + `<w:style w:type="paragraph" w:styleId="TOC1"><w:name w:val="toc 1"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:pPr><w:tabs><w:tab w:val="right" w:leader="dot" w:pos="${DX_TW}"/></w:tabs><w:ind w:firstLine="0"/><w:jc w:val="left"/></w:pPr></w:style>`
    + `<w:style w:type="paragraph" w:styleId="TOC2"><w:name w:val="toc 2"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:pPr><w:tabs><w:tab w:val="right" w:leader="dot" w:pos="${DX_TW}"/></w:tabs><w:ind w:left="400" w:firstLine="0"/><w:jc w:val="left"/></w:pPr></w:style>`
    + `<w:style w:type="paragraph" w:styleId="Footer"><w:name w:val="footer"/><w:basedOn w:val="Normal"/><w:pPr><w:spacing w:line="240" w:lineRule="auto"/><w:ind w:firstLine="0"/><w:jc w:val="center"/></w:pPr><w:rPr><w:sz w:val="24"/><w:szCs w:val="24"/></w:rPr></w:style>`
    + `<w:style w:type="table" w:default="1" w:styleId="TableNormal"><w:name w:val="Normal Table"/><w:tblPr><w:tblInd w:w="0" w:type="dxa"/><w:tblCellMar><w:top w:w="0" w:type="dxa"/><w:left w:w="108" w:type="dxa"/><w:bottom w:w="0" w:type="dxa"/><w:right w:w="108" w:type="dxa"/></w:tblCellMar></w:tblPr></w:style>`
    + '</w:styles>';
}
/* blocks → .docx (Uint8Array). opt: { title, num: номер страницы внизу (по умолчанию да), first: без номера на первой (титул), toc: обновить поля при открытии } */
function dxDocx(blocks, opt = {}) {
  const num = opt.num !== false;
  const body = blocks.map(dxBlock).join('');
  const sect = `<w:sectPr>${num ? '<w:footerReference w:type="default" r:id="rIdF"/>' : ''}<w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="851" w:bottom="1134" w:left="1701" w:header="567" w:footer="567" w:gutter="0"/>${num && opt.first ? '<w:titlePg/>' : ''}</w:sectPr>`;
  const doc = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<w:document ${DX_NS}><w:body>${body}${sect}</w:body></w:document>`;
  const foot = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<w:ftr ${DX_NS}><w:p><w:pPr><w:pStyle w:val="Footer"/></w:pPr><w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve"> PAGE </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:t>1</w:t></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r></w:p></w:ftr>`;
  const settings = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<w:settings ${DX_NS}><w:zoom w:percent="100"/><w:defaultTabStop w:val="709"/><w:autoHyphenation/>${opt.toc ? '<w:updateFields w:val="true"/>' : ''}<m:mathPr><m:mathFont m:val="Cambria Math"/><m:dispDef/><m:lMargin m:val="0"/><m:rMargin m:val="0"/><m:defJc m:val="centerGroup"/><m:wrapIndent m:val="1440"/><m:intLim m:val="subSup"/><m:naryLim m:val="undOvr"/></m:mathPr></w:settings>`;
  const now = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
  const R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  return stZip([
    ['[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/settings.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml"/><Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>`],
    ['_rels/.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>`],
    ['docProps/core.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${dxX(opt.title || '')}</dc:title><dc:creator>Физпрактикум</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">${now}</dcterms:created></cp:coreProperties>`],
    ['word/_rels/document.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdS" Type="${R}/styles" Target="styles.xml"/><Relationship Id="rIdT" Type="${R}/settings" Target="settings.xml"/><Relationship Id="rIdF" Type="${R}/footer" Target="footer1.xml"/></Relationships>`],
    ['word/document.xml', doc], ['word/styles.xml', dxStyles()], ['word/settings.xml', settings], ['word/footer1.xml', foot],
  ]);
}
