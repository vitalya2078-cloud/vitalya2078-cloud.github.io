/* =====================================================================
   Тренажёр «Электрические цепи» (свободные опыты, без оценок). Конструктор схем на сетке, обозначения по ГОСТ.
   Элемент занимает отрезок между соседними узлами сетки. Расчёт - методом узловых потенциалов: каждый элемент -
   проводимость, батарея - ЭДС с внутренним сопротивлением (эквивалент: источник тока E/r и проводимость 1/r).
   Провод, ключ и амперметр - малое сопротивление, вольтметр - большое. Предохранитель перегорает, если ток долго
   больше номинала; лампа перегорает, если мощность больше номинальной вдвое. Точки на проводах - направление тока (от + к −).
   ===================================================================== */
const EC = { el: {}, tool: 'sel', sel: null, undo: [], cv: 'ec-cv', raf: 0, last: 0, t: 0, on: 0, geo: null, hov: null, paint: null, sparks: [], uiT: 0, warn: '', preset: 'series' };
const EC_NX = 9, EC_NY = 6;
const EC_T = { wire: 'Провод', bat: 'Батарея', res: 'Резистор', lamp: 'Лампа', sw: 'Ключ', amm: 'Амперметр', volt: 'Вольтметр', fuse: 'Предохранитель' };
const EC_TOOLS = [['sel', 'Выбор', 'mouse-pointer-2'], ['wire', 'Провод', 'minus'], ['bat', 'Батарея', 'battery'], ['res', 'Резистор', 'square'], ['lamp', 'Лампа', 'lightbulb'], ['sw', 'Ключ', 'toggle-left'], ['amm', 'Амперметр', 'gauge'], ['volt', 'Вольтметр', 'gauge'], ['fuse', 'Предохранитель', 'zap'], ['del', 'Ластик', 'eraser']];
const EC_LAMP = { w: ['белая', '#FFF3C4'], y: ['жёлтая', '#FFD66B'], r: ['красная', '#FF5A4E'], g: ['зелёная', '#4CD964'] };
const EC_PN = 5;   // номинальная мощность ламп, Вт
const ecNew = t => ({ t, E: 12, r: 0.5, R: 10, Un: 12, c: 'w', on: false, flip: false, Im: 2, blown: false, burnt: false, ph: 0, heat: 0, I: 0, U: 0 });
const ecR = e => e.t === 'lamp' ? e.Un * e.Un / EC_PN : e.R;
function ecG(e) {   // проводимость элемента, См (0 - разрыв)
  switch (e.t) {
    case 'wire': case 'amm': return 200;
    case 'sw': return e.on ? 200 : 0;
    case 'fuse': return e.blown ? 0 : 50;
    case 'res': return 1 / e.R;
    case 'lamp': return e.burnt ? 0 : 1 / ecR(e);
    case 'volt': return 1e-6;
    case 'bat': return 1 / e.r;
  }
  return 0;
}
// узлы: n = i + j·NX; ключ отрезка - «a-b», a < b, соседние узлы
const ecKey = (a, b) => a < b ? a + '-' + b : b + '-' + a;
const ecNode = (i, j) => i + j * EC_NX;

/* ---------- расчёт ---------- */
function ecSolve() {
  const map = new Map(), id = n => { if (!map.has(n)) map.set(n, map.size); return map.get(n); };
  const items = Object.keys(EC.el).map(k => { const [a, b] = k.split('-').map(Number); return { k, a: id(a), b: id(b), e: EC.el[k] }; });
  const N = map.size; if (!N) return;
  const A = Array.from({ length: N }, () => new Float64Array(N + 1));
  for (let i = 0; i < N; i++) A[i][i] += 1e-9;   // утечка на «землю»: у оторванных кусков схемы тоже есть потенциал
  for (const it of items) {
    const g = ecG(it.e); if (g) { A[it.a][it.a] += g; A[it.b][it.b] += g; A[it.a][it.b] -= g; A[it.b][it.a] -= g; }
    if (it.e.t === 'bat') { const J = it.e.E / it.e.r * (it.e.flip ? -1 : 1); A[it.b][N] += J; A[it.a][N] -= J; }
  }
  // Гаусс с выбором главного элемента
  for (let c = 0; c < N; c++) {
    let p = c; for (let r = c + 1; r < N; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
    if (p !== c) { const t = A[p]; A[p] = A[c]; A[c] = t; }
    const d = A[c][c]; if (Math.abs(d) < 1e-30) continue;
    for (let r = c + 1; r < N; r++) { const f = A[r][c] / d; if (f) for (let k = c; k <= N; k++) A[r][k] -= f * A[c][k]; }
  }
  const v = new Float64Array(N); for (let r = N - 1; r >= 0; r--) { let s = A[r][N]; for (let k = r + 1; k < N; k++) s -= A[r][k] * v[k]; v[r] = Math.abs(A[r][r]) < 1e-30 ? 0 : s / A[r][r]; }
  for (const it of items) {
    const e = it.e, va = v[it.a], vb = v[it.b];
    e.U = va - vb; e.I = e.t === 'bat' ? (e.flip ? -(e.E - (va - vb)) / e.r : (e.E - (vb - va)) / e.r) : (va - vb) * ecG(e);
  }
}
// за кадр: нагрев предохранителей, перегорание ламп, искры
function ecStep(dt) {
  let again = false; EC.warn = ''; const hot = [];
  for (const k in EC.el) {
    const e = EC.el[k], I = Math.abs(e.I);
    e.ph += Math.sign(e.I) * Math.min(90, I * 60) * dt;
    if (e.t === 'fuse' && !e.blown) { e.heat = I > e.Im ? e.heat + dt * (I / e.Im) * (I / e.Im) : Math.max(0, e.heat - dt); if (e.heat > 0.35) hot.push([k, I / e.Im]); }
    if (e.t === 'lamp' && !e.burnt) { const P = e.U * e.U / ecR(e); e.heat = P > 2 * EC_PN ? e.heat + dt : 0; if (e.heat > 0.25) { e.burnt = true; again = true; ecSparks(k, 10); } }
    if (e.t === 'bat' && I > 8) EC.warn = 'short';
  }
  // за один кадр сгорает только самый перегруженный предохранитель: цепь разорвана, остальные остаются горячими, но целыми (избирательность защиты)
  if (hot.length) { hot.sort((a, b) => b[1] - a[1]); const [k] = hot[0]; EC.el[k].blown = true; again = true; ecSparks(k, 18); hot.slice(1).forEach(([q]) => { EC.el[q].heat = 0.3; }); }
  if (again) ecSolve();
  EC.sparks.forEach(s => { s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 300 * dt; s.l -= dt; }); EC.sparks = EC.sparks.filter(s => s.l > 0);
}
function ecSparks(k, n) { const G = EC.geo; if (!G) return; const [p, q] = ecEnds(k); for (let i = 0; i < n; i++) EC.sparks.push({ x: (p[0] + q[0]) / 2, y: (p[1] + q[1]) / 2, vx: (Math.random() - 0.5) * 260, vy: -Math.random() * 220, l: 0.4 + Math.random() * 0.5 }); }

/* ---------- готовые схемы ---------- */
function ecPreset(name) {
  const el = {}, put = (i0, j0, i1, j1, t, o) => { el[ecKey(ecNode(i0, j0), ecNode(i1, j1))] = Object.assign(ecNew(t), o || {}); };
  const line = (i0, j0, i1, j1) => { if (j0 === j1) for (let i = Math.min(i0, i1); i < Math.max(i0, i1); i++) put(i, j0, i + 1, j0, 'wire'); else for (let j = Math.min(j0, j1); j < Math.max(j0, j1); j++) put(i0, j, i0, j + 1, 'wire'); };
  if (name === 'series') {
    line(1, 1, 7, 1); line(7, 1, 7, 4); line(1, 4, 7, 4); line(1, 1, 1, 4); line(4, 0, 4, 1); line(5, 0, 5, 1);
    put(1, 2, 1, 3, 'bat', { flip: true }); put(2, 1, 3, 1, 'sw'); put(4, 1, 5, 1, 'lamp'); put(5, 1, 6, 1, 'res', { R: 14 }); put(4, 0, 5, 0, 'volt'); put(3, 4, 4, 4, 'amm');
  } else if (name === 'parallel') {
    line(1, 1, 7, 1); line(1, 4, 7, 4); line(1, 1, 1, 4);
    put(1, 2, 1, 3, 'bat', { flip: true }); put(2, 1, 3, 1, 'amm'); put(1, 4, 2, 4, 'sw', { on: true });
    [3, 5, 7].forEach((i, n) => { put(i, 1, i, 2, n === 2 ? 'amm' : 'wire'); put(i, 2, i, 3, 'lamp'); put(i, 3, i, 4, 'wire'); });
  } else if (name === 'mixed') {
    line(1, 1, 3, 1); line(1, 1, 1, 4); line(1, 4, 7, 4); line(3, 0, 3, 2); line(7, 0, 7, 4); line(3, 0, 7, 0); line(3, 2, 7, 2);
    put(1, 2, 1, 3, 'bat', { flip: true }); put(2, 1, 3, 1, 'res', { R: 4 }); put(4, 0, 5, 0, 'res', { R: 10 }); put(5, 0, 6, 0, 'amm'); put(4, 2, 5, 2, 'res', { R: 20 }); put(5, 2, 6, 2, 'amm'); put(4, 4, 5, 4, 'amm'); put(2, 4, 3, 4, 'sw', { on: true });
  } else if (name === 'short') {
    line(1, 1, 7, 1); line(7, 1, 7, 4); line(1, 4, 7, 4); line(1, 1, 1, 4); line(5, 1, 5, 2); line(5, 3, 5, 4);
    put(1, 2, 1, 3, 'bat', { flip: true }); put(2, 1, 3, 1, 'fuse', { Im: 2 }); put(7, 2, 7, 3, 'lamp'); put(5, 2, 5, 3, 'sw'); put(3, 4, 4, 4, 'amm');
  } else if (name === 'lights') {
    line(1, 1, 8, 1); line(1, 1, 1, 5); line(1, 5, 8, 5);
    put(1, 2, 1, 3, 'bat', { flip: true, E: 24 }); put(2, 1, 3, 1, 'sw', { on: true }); put(3, 1, 4, 1, 'fuse', { Im: 3 }); put(2, 5, 3, 5, 'amm');
    [[4, 'r'], [6, 'g'], [8, 'w']].forEach(([i, c]) => { put(i, 1, i, 2, 'sw', { on: true }); put(i, 2, i, 3, 'wire'); put(i, 3, i, 4, 'lamp', { Un: 24, c }); put(i, 4, i, 5, 'wire'); });
  } else if (name === 'board') {   // судовой щит: шины 24 В, общий предохранитель, три фидера со своими предохранителями и выключателями
    line(1, 1, 7, 1); line(1, 1, 1, 5); line(1, 5, 7, 5); line(2, 2, 2, 5);
    put(1, 2, 1, 3, 'bat', { flip: true, E: 24, r: 0.1 }); put(1, 1, 2, 1, 'fuse', { Im: 5 }); put(2, 5, 3, 5, 'amm'); put(2, 1, 2, 2, 'volt');
    [[3, 'lamp', { Un: 24, c: 'w' }, 1, true], [5, 'res', { R: 48 }, 1, true], [7, 'res', { R: 8 }, 3, false]].forEach(([i, t, o, Im, on]) => {
      put(i, 1, i, 2, 'fuse', { Im }); put(i, 2, i, 3, 'sw', { on }); put(i, 3, i, 4, t, o); put(i, 4, i, 5, 'wire'); });
  }
  return el;
}

/* ---------- страница ---------- */
function pgCircuits() {
  return pgHead('Электрические цепи', 'Конструктор схем: источник, резисторы, лампы, ключи, приборы и предохранитель', simGuideBtn('circuits')) +
    `<div class="op ec"><section class="fz-tile op-stage"><canvas id="ec-cv" aria-label="Схема"></canvas><div class="op-tip" id="ec-tip"></div></section>
      <aside class="fz-tile op-side" id="ec-side">${ecPanel()}</aside></div>`;
}
function ecPanel() {
  return `<div class="op-g"><span class="op-l">Инструмент</span><div class="ec-tools">${EC_TOOLS.map(([k, t, i]) => `<button data-ec="tool" data-v="${k}" class="${EC.tool === k ? 'on' : ''}">${ic(i)}<span>${t}</span></button>`).join('')}</div></div>
    <div class="op-g"><span class="op-l">Готовые схемы</span><div class="ec-pre">${[['series', 'Последовательно'], ['parallel', 'Параллельно'], ['mixed', 'Смешанное'], ['short', 'Короткое замыкание'], ['lights', 'Ходовые огни'], ['board', 'Судовой щит']].map(([k, t]) => `<button class="btn line" data-ec="preset" data-v="${k}">${t}</button>`).join('')}</div>
      <div class="sh-btns"><button class="btn line" data-ec="undo">${ic('undo-2')} Отменить</button><button class="btn line" data-ec="clear">${ic('trash-2')} Очистить</button></div></div>
    <div id="ec-selp">${ecSelPanel()}</div>
    <div class="op-res" id="ec-res">${ecRes()}</div>`;
}
function ecSelPanel() {
  const e = EC.sel && EC.el[EC.sel]; if (!e) return '';
  const head = `<span class="op-l">${EC_T[e.t]}${e.t === 'lamp' ? ' (' + EC_LAMP[e.c][0] + ')' : ''}</span>`, btn = (k, t, i) => `<button class="btn line" data-ec="${k}">${ic(i)} ${t}</button>`;
  let body = '';
  if (e.t === 'bat') body = simRange('ec', 'E', 'ЭДС <i class="m">ℰ</i>', 1.5, 24, 0.5, e.E, simN(e.E, 1) + ' В') + simRange('ec', 'r', 'Внутреннее сопротивление <i class="m">r</i>', 0.1, 2, 0.1, e.r, simN(e.r, 1) + ' Ом') + `<div class="sh-btns">${btn('flip', 'Повернуть', 'repeat')}${btn('rm', 'Удалить', 'trash-2')}</div>`;
  else if (e.t === 'res') body = simRange('ec', 'R', 'Сопротивление <i class="m">R</i>', 1, 100, 1, e.R, simN(e.R, 0) + ' Ом') + `<div class="sh-btns">${btn('rm', 'Удалить', 'trash-2')}</div>`;
  else if (e.t === 'lamp') body = `<div class="op-g">${simSeg('ec', 'Un', [['6', '6 В'], ['12', '12 В'], ['24', '24 В']], e.Un)}</div><div class="op-g">${simSeg('ec', 'c', Object.keys(EC_LAMP).map(k => [k, EC_LAMP[k][0]]), e.c)}</div><div class="sh-btns">${e.burnt ? btn('fix', 'Заменить', 'rotate-ccw') : ''}${btn('rm', 'Удалить', 'trash-2')}</div>`;
  else if (e.t === 'fuse') body = simRange('ec', 'Im', 'Номинальный ток', 0.5, 5, 0.5, e.Im, simN(e.Im, 1) + ' А') + `<div class="sh-btns">${e.blown ? btn('fix', 'Заменить', 'rotate-ccw') : ''}${btn('rm', 'Удалить', 'trash-2')}</div>`;
  else if (e.t === 'sw') body = `<div class="sh-btns">${btn('toggle', e.on ? 'Разомкнуть' : 'Замкнуть', 'toggle-left')}${btn('rm', 'Удалить', 'trash-2')}</div>`;
  else body = `<div class="sh-btns">${btn('rm', 'Удалить', 'trash-2')}</div>`;
  return `<div class="op-g ec-sel">${head}${body}<div class="op-nums" id="ec-seln">${ecSelNums(e)}</div></div>`;
}
function ecSelNums(e) {
  if (e.t === 'volt') return simRow('Показание', simN(Math.abs(e.U), 2) + ' В');
  if (e.t === 'amm') return simRow('Показание', simN(Math.abs(e.I), 2) + ' А');
  if (e.t === 'wire' || e.t === 'sw') return simRow('Ток', simN(Math.abs(e.I), 2) + ' А');
  const U = e.t === 'bat' ? Math.abs(e.U) : Math.abs(e.U), I = Math.abs(e.I);
  return simRow('Напряжение <i class="m">U</i>', simN(U, 2) + ' В') + simRow('Ток <i class="m">I</i>', simN(I, 2) + ' А') + simRow('Мощность <i class="m">P</i>', simN(e.t === 'bat' ? U * I : U * I, 2) + ' Вт') + (e.t === 'res' || e.t === 'lamp' ? simRow('<i class="m">R</i>', simN(ecR(e), 1) + ' Ом') : '');
}
function ecRes() {
  const els = Object.values(EC.el), bats = els.filter(e => e.t === 'bat'), bad = [];
  if (EC.warn === 'short') bad.push(['vi', 'Короткое замыкание!']);
  if (els.some(e => e.t === 'fuse' && e.blown)) bad.push(['vi', 'Предохранитель сгорел']);
  if (els.some(e => e.t === 'lamp' && e.burnt)) bad.push(['vi', 'Лампа перегорела']);
  const on = els.filter(e => e.t === 'lamp' && !e.burnt && Math.abs(e.I) > 1e-3).length;
  if (!bats.length) return `<div class="op-kind"><i class="no">Нет источника тока</i></div><p class="op-f">Поставьте батарею и замкните цепь проводами.</p>`;
  const b = bats[0], I = Math.abs(b.I), U = Math.abs(b.U), st = bad.length ? bad : I < 1e-4 ? [['no', 'Цепь разомкнута - тока нет']] : [['re', on ? `Горит ламп: ${on}` : 'Ток идёт']];
  return `<div class="op-kind">${st.map(([c, t]) => `<i class="${c}">${t}</i>`).join('')}</div>
    <div class="op-nums">${simRow('Ток источника', simN(I, 2) + ' А') + simRow('<i class="m">U</i> на зажимах', simN(U, 2) + ' В') + simRow('Внешнее <i class="m">R</i>', I > 1e-4 ? simN(U / I, 2) + ' Ом' : '∞') + simRow('Мощность', simN(U * I, 1) + ' Вт')}</div>
    <p class="op-f"><i class="m">I = U / R</i> · <i class="m">I = ℰ / (R + r)</i> · последовательно <i class="m">R = R<sub>1</sub> + R<sub>2</sub></i>, параллельно <i class="m">1/R = 1/R<sub>1</sub> + 1/R<sub>2</sub></i></p>`;
}

/* ---------- рисование ---------- */
function ecEnds(k) { const G = EC.geo, [a, b] = k.split('-').map(Number); return [[G.ox + (a % EC_NX) * G.g, G.oy + Math.floor(a / EC_NX) * G.g], [G.ox + (b % EC_NX) * G.g, G.oy + Math.floor(b / EC_NX) * G.g]]; }
function ecFrame(dt, now, cv) {
  EC.t += dt; ecStep(dt); const { x, W, H } = simCanvas(cv), C = simCss();
  const g = Math.min((W - 70) / (EC_NX - 1), (H - 80) / (EC_NY - 1)), ox = (W - g * (EC_NX - 1)) / 2, oy = (H - g * (EC_NY - 1)) / 2 + 14; EC.geo = { g, ox, oy };
  x.fillStyle = C.dark ? 'rgba(255,255,255,.12)' : 'rgba(40,60,90,.16)';
  for (let j = 0; j < EC_NY; j++) for (let i = 0; i < EC_NX; i++) { x.beginPath(); x.arc(ox + i * g, oy + j * g, 2.2, 0, 7); x.fill(); }
  // подсветка отрезка под мышью
  if (EC.hov && EC.tool !== 'sel') { const [p, q] = ecEnds(EC.hov); x.strokeStyle = EC.tool === 'del' ? 'rgba(229,72,77,.35)' : 'rgba(228,87,27,.3)'; x.lineWidth = 14; x.lineCap = 'round'; x.beginPath(); x.moveTo(p[0], p[1]); x.lineTo(q[0], q[1]); x.stroke(); x.lineCap = 'butt'; }
  // число соединений в узлах - точки на развилках
  const deg = {}; Object.keys(EC.el).forEach(k => k.split('-').forEach(n => { deg[n] = (deg[n] || 0) + 1; }));
  const ink = C.dark ? '#D5DDE8' : '#25324A', hot = EC.warn === 'short';
  Object.keys(EC.el).forEach(k => ecDrawEl(x, k, EC.el[k], ink, C, hot));
  Object.keys(deg).forEach(n => { if (deg[n] >= 3) { x.fillStyle = ink; x.beginPath(); x.arc(ox + (n % EC_NX) * g, oy + Math.floor(n / EC_NX) * g, 4.5, 0, 7); x.fill(); } });
  Object.keys(EC.el).forEach(k => ecDrawDots(x, k, EC.el[k], C));
  Object.keys(EC.el).forEach(k => ecDrawRead(x, k, EC.el[k], C));
  EC.sparks.forEach(s => { x.fillStyle = `rgba(255,${150 + Math.random() * 100 | 0},60,${Math.min(1, s.l * 2)})`; x.fillRect(s.x - 1.5, s.y - 1.5, 3, 3); });
  const tip = EC.warn === 'short' ? 'Короткое замыкание: ток идёт мимо нагрузки, он огромный и греет провода. Нужен предохранитель!' : { sel: 'Щёлкните по элементу - выбрать и настроить; по ключу - замкнуть или разомкнуть.', wire: 'Ведите мышью по сетке - прокладывайте провода.', del: 'Щёлкните по элементу - удалить.' }[EC.tool] || `Щёлкните по отрезку сетки - поставить: ${EC_T[EC.tool].toLowerCase()}.`;
  const te = document.getElementById('ec-tip'); if (te && te.textContent !== tip) te.textContent = tip;
  if (now - EC.uiT > 200) { EC.uiT = now; const r = document.getElementById('ec-res'); if (r) { const h = ecRes(); if (r.innerHTML !== h) r.innerHTML = h; } const e = EC.sel && EC.el[EC.sel], n = document.getElementById('ec-seln'); if (e && n) { const h = ecSelNums(e); if (n.innerHTML !== h) n.innerHTML = h; } }
}
// элемент в локальных координатах: ось x вдоль отрезка длиной L
function ecDrawEl(x, k, e, ink, C, hot) {
  const [p, q] = ecEnds(k), L = Math.hypot(q[0] - p[0], q[1] - p[1]), sel = EC.sel === k;
  x.save(); x.translate(p[0], p[1]); x.rotate(Math.atan2(q[1] - p[1], q[0] - p[0]));
  if (sel) { x.strokeStyle = 'rgba(228,87,27,.35)'; x.lineWidth = 16; x.lineCap = 'round'; x.beginPath(); x.moveTo(4, 0); x.lineTo(L - 4, 0); x.stroke(); x.lineCap = 'butt'; }
  const I = Math.abs(e.I), wcol = hot && I > 8 ? `rgb(255,${Math.max(60, 200 - I * 4) | 0},60)` : ink;
  x.strokeStyle = wcol; x.fillStyle = ink; x.lineWidth = 2.4;
  const lead = (a, b) => { x.beginPath(); x.moveTo(a, 0); x.lineTo(b, 0); x.stroke(); }, m = L / 2;
  if (e.t === 'wire') lead(0, L);
  else if (e.t === 'res' || e.t === 'fuse') {
    const w = L * 0.42, h = L * (e.t === 'fuse' ? 0.14 : 0.17); lead(0, m - w / 2); lead(m + w / 2, L);
    x.fillStyle = C.panel; x.fillRect(m - w / 2, -h / 2, w, h); x.strokeStyle = ink; x.strokeRect(m - w / 2, -h / 2, w, h);
    if (e.t === 'fuse') { if (e.blown) { x.strokeStyle = '#E5484D'; lead(m - w / 2, m - 5); lead(m + 6, m + w / 2); } else { const hf = Math.min(1, e.heat / 0.35); x.strokeStyle = hf > 0 ? `rgb(${120 + hf * 135 | 0},${80 - hf * 40 | 0},40)` : ink; lead(m - w / 2, m + w / 2); } }
  } else if (e.t === 'lamp') {
    const r = L * 0.17, P = e.burnt ? 0 : e.U * e.U / ecR(e), br = Math.min(1.6, P / EC_PN); lead(0, m - r); lead(m + r, L);
    if (br > 0.02) { const col = EC_LAMP[e.c][1], gr = x.createRadialGradient(m, 0, 2, m, 0, r * (1.4 + 2.2 * Math.min(1, br))); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(255,240,180,0)'); x.globalAlpha = Math.min(1, 0.25 + br); x.fillStyle = gr; x.beginPath(); x.arc(m, 0, r * 3.6, 0, 7); x.fill(); x.globalAlpha = 1; }
    x.fillStyle = br > 0.02 ? EC_LAMP[e.c][1] : C.panel; x.beginPath(); x.arc(m, 0, r, 0, 7); x.fill(); x.strokeStyle = e.c === 'w' ? ink : EC_LAMP[e.c][1]; x.lineWidth = e.c === 'w' ? 2.4 : 3; x.stroke(); x.strokeStyle = ink; x.lineWidth = 2;
    const d = r * 0.7; x.beginPath(); x.moveTo(m - d, -d); x.lineTo(m + d, d); x.moveTo(m + d, -d); x.lineTo(m - d, d); x.stroke();
    if (e.burnt) { x.strokeStyle = '#E5484D'; x.lineWidth = 3; x.beginPath(); x.moveTo(m - r * 1.2, r * 1.2); x.lineTo(m + r * 1.2, -r * 1.2); x.stroke(); }
  } else if (e.t === 'bat') {
    const gp = L * 0.06, hl = L * 0.2, hs = L * 0.1, sp = e.flip ? -1 : 1, xp = m + sp * gp, xn = m - sp * gp;   // длинная тонкая пластина - «+»
    lead(0, Math.min(xp, xn)); lead(Math.max(xp, xn), L);
    x.lineWidth = 2.4; x.beginPath(); x.moveTo(xp, -hl); x.lineTo(xp, hl); x.stroke(); x.lineWidth = 6; x.beginPath(); x.moveTo(xn, -hs); x.lineTo(xn, hs); x.stroke();
    x.restore(); x.save(); const dir = [(q[0] - p[0]) / L, (q[1] - p[1]) / L], nx = -dir[1], ny = dir[0], cx = (p[0] + q[0]) / 2, cy = (p[1] + q[1]) / 2;
    x.font = '800 15px "Golos UI", sans-serif'; x.fillStyle = '#E5484D'; x.textAlign = 'center'; x.fillText('+', cx + dir[0] * sp * gp * 3.2 + nx * L * 0.2, cy + dir[1] * sp * gp * 3.2 + ny * L * 0.2 + 5);
    x.fillStyle = C.mute; x.font = '700 12px "Golos UI", sans-serif'; x.fillText(simN(e.E, 1) + ' В', cx - nx * L * 0.33, cy - ny * L * 0.33 + 4);
  } else if (e.t === 'sw') {
    const a = m - L * 0.2, b = m + L * 0.2; lead(0, a); lead(b, L); x.beginPath(); x.arc(a, 0, 3.2, 0, 7); x.fill(); x.beginPath(); x.arc(b, 0, 3.2, 0, 7); x.fill();
    const an = e.on ? 0 : -0.5; x.beginPath(); x.moveTo(a, 0); x.lineTo(a + (b - a + 4) * Math.cos(an), (b - a + 4) * Math.sin(an)); x.stroke();
  } else if (e.t === 'amm' || e.t === 'volt') {
    const r = L * 0.19; lead(0, m - r); lead(m + r, L); x.fillStyle = C.panel; x.beginPath(); x.arc(m, 0, r, 0, 7); x.fill(); x.stroke();
    x.restore(); x.save(); const cx = (p[0] + q[0]) / 2, cy = (p[1] + q[1]) / 2; x.font = `800 ${Math.round(r * 1.05)}px "Golos UI", sans-serif`; x.fillStyle = ink; x.textAlign = 'center'; x.fillText(e.t === 'amm' ? 'A' : 'V', cx, cy + r * 0.38);
  }
  if (e.t === 'res') { x.restore(); x.save(); const dir = [(q[0] - p[0]) / L, (q[1] - p[1]) / L], cx = (p[0] + q[0]) / 2 - dir[1] * L * 0.2, cy = (p[1] + q[1]) / 2 + dir[0] * L * 0.2; x.font = '700 12px "Golos UI", sans-serif'; x.fillStyle = C.mute; x.textAlign = 'center'; x.fillText(simN(e.R, 0) + ' Ом', cx, cy + 4); }
  if (e.t === 'lamp') { x.restore(); x.save(); const dir = [(q[0] - p[0]) / L, (q[1] - p[1]) / L], cx = (p[0] + q[0]) / 2 - dir[1] * L * 0.32, cy = (p[1] + q[1]) / 2 + dir[0] * L * 0.32; x.font = '700 11.5px "Golos UI", sans-serif'; x.fillStyle = C.mute; x.textAlign = 'center'; x.fillText(e.Un + ' В', cx, cy + 4); }
  x.restore();
}
// бегущие точки тока (от + к −) - только на проводах и выводах
function ecDrawDots(x, k, e, C) {
  const I = Math.abs(e.I); if (I < 2e-3 || e.t === 'volt') return; const [p, q] = ecEnds(k), L = Math.hypot(q[0] - p[0], q[1] - p[1]), sp = 16, off = ((e.ph % sp) + sp) % sp;
  x.fillStyle = EC.warn === 'short' && I > 8 ? '#FFB020' : C.acc; x.globalAlpha = Math.min(1, 0.35 + I * 0.4);
  for (let s = off; s < L; s += sp) { const t = s / L; if (e.t !== 'wire' && t > 0.28 && t < 0.72) continue; x.beginPath(); x.arc(p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, 2.6, 0, 7); x.fill(); }
  x.globalAlpha = 1;
}
// показания приборов - табличка рядом
function ecDrawRead(x, k, e, C) {
  if (e.t !== 'amm' && e.t !== 'volt') return; const [p, q] = ecEnds(k), L = Math.hypot(q[0] - p[0], q[1] - p[1]), dir = [(q[0] - p[0]) / L, (q[1] - p[1]) / L], cx = (p[0] + q[0]) / 2 + dir[1] * L * 0.42, cy = (p[1] + q[1]) / 2 - dir[0] * L * 0.42;
  const t = e.t === 'amm' ? simN(Math.abs(e.I), 2) + ' А' : simN(Math.abs(e.U), 2) + ' В';
  x.font = '700 13px "Golos UI", sans-serif'; const w = x.measureText(t).width + 14; x.fillStyle = C.dark ? '#0E1A12' : '#1B2A20'; simRR(x, cx - w / 2, cy - 11, w, 22, 6); x.fill();
  x.fillStyle = '#7CFC9A'; x.textAlign = 'center'; x.fillText(t, cx, cy + 5);
}

/* ---------- управление ---------- */
function ecPush() { EC.undo.push(JSON.stringify(EC.el)); if (EC.undo.length > 80) EC.undo.shift(); }
function ecChanged() { ecSolve(); const s = document.getElementById('ec-selp'); if (s) s.innerHTML = ecSelPanel(); const r = document.getElementById('ec-res'); if (r) r.innerHTML = ecRes(); }
function ecSet(k, v) {
  const e = EC.sel && EC.el[EC.sel];
  if (k === 'tool') { EC.tool = v; simSegOn('ec', 'tool', v); if (v !== 'sel') { EC.sel = null; ecChanged(); } return; }
  if (k === 'preset') { ecPush(); EC.el = ecPreset(v); EC.sel = null; EC.preset = v; ecChanged(); return; }
  if (k === 'clear') { ecPush(); EC.el = {}; EC.sel = null; ecChanged(); return; }
  if (k === 'undo') { const s = EC.undo.pop(); if (!s) return toast('Отменять нечего'); EC.el = JSON.parse(s); EC.sel = null; ecChanged(); return; }
  if (!e) return;
  if (k === 'E' || k === 'r' || k === 'R' || k === 'Im') { if (!EC._sl) { ecPush(); EC._sl = 1; setTimeout(() => { EC._sl = 0; }, 600); } e[k] = +v; simOut('ec', k, simN(+v, k === 'R' ? 0 : 1) + (k === 'Im' ? ' А' : k === 'E' ? ' В' : ' Ом')); if (k === 'Im') e.heat = 0; ecSolve(); return; }
  ecPush();
  if (k === 'Un') { e.Un = +v; e.burnt = false; e.heat = 0; } if (k === 'c') e.c = v;
  if (k === 'flip') e.flip = !e.flip; if (k === 'toggle') e.on = !e.on;
  if (k === 'fix') { e.blown = false; e.burnt = false; e.heat = 0; }
  if (k === 'rm') { delete EC.el[EC.sel]; EC.sel = null; }
  ecChanged();
}
function ecPick(p) {   // ближайший отрезок сетки
  const G = EC.geo; if (!G) return null; const fx = (p[0] - G.ox) / G.g, fy = (p[1] - G.oy) / G.g; let best = null;
  const i0 = Math.floor(fx), j0 = Math.round(fy); if (i0 >= 0 && i0 < EC_NX - 1 && j0 >= 0 && j0 < EC_NY) { const dd = Math.abs(fy - j0); if (dd < 0.3) best = { k: ecKey(ecNode(i0, j0), ecNode(i0 + 1, j0)), d: dd }; }
  const i1 = Math.round(fx), j1 = Math.floor(fy); if (i1 >= 0 && i1 < EC_NX && j1 >= 0 && j1 < EC_NY - 1) { const dd = Math.abs(fx - i1); if (dd < 0.3 && (!best || dd < best.d)) best = { k: ecKey(ecNode(i1, j1), ecNode(i1, j1 + 1)), d: dd }; }
  return best && best.k;
}
function ecApply(k) {   // инструмент на отрезок
  const t = EC.tool, e = EC.el[k];
  if (t === 'sel') { if (!e) { EC.sel = null; ecChanged(); return; } if (e.t === 'sw') { ecPush(); e.on = !e.on; } EC.sel = k; ecChanged(); return; }
  if (t === 'del') { if (e) { ecPush(); delete EC.el[k]; if (EC.sel === k) EC.sel = null; ecChanged(); } return; }
  if (e && e.t === t) { if (t === 'sw') { ecPush(); e.on = !e.on; ecChanged(); } else { EC.sel = k; ecChanged(); } return; }
  ecPush(); EC.el[k] = ecNew(t); if (t !== 'wire') EC.sel = k; ecChanged();
}
function ecMount() {
  const cv = document.getElementById('ec-cv'); if (!cv || cv.dataset.on) return; cv.dataset.on = '1';
  if (!EC.on) { EC.on = 1; simEvents('ec', 'circuits', ecSet); if (!Object.keys(EC.el).length) EC.el = ecPreset('series'); }
  ecSolve();
  cv.addEventListener('pointerdown', e => { const k = ecPick(simPos(cv, e)); if (!k) { if (EC.tool === 'sel') { EC.sel = null; ecChanged(); } return; } if (EC.tool === 'wire') { EC.paint = new Set([k]); if (!EC.el[k]) { ecPush(); EC.el[k] = ecNew('wire'); ecChanged(); } cv.setPointerCapture(e.pointerId); } else ecApply(k); });
  cv.addEventListener('pointermove', e => { const k = ecPick(simPos(cv, e)); EC.hov = k; cv.style.cursor = k ? (EC.tool === 'sel' ? (EC.el[k] ? 'pointer' : '') : 'crosshair') : '';
    if (EC.paint && k && !EC.paint.has(k)) { EC.paint.add(k); if (!EC.el[k]) { EC.el[k] = ecNew('wire'); ecChanged(); } } });
  const up = () => { EC.paint = null; }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('pointerleave', () => { EC.hov = null; });
  simRun(EC, 'circuits', ecFrame);
}
SIM_MOUNT.circuits = ecMount;
