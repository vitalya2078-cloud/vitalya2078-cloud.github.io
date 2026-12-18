/* =====================================================================
   Тренажёр «Плавучесть и остойчивость» (свободные опыты, без оценок).
   «Архимед» - тело в жидкости: свободно или на динамометре; F_A = ρж g Vпогр, уровень жидкости поднимается.
   «Судно» - поперечный разрез контейнеровоза (вид с кормы): трюм, палуба, балластные танки двойного дна,
   морская или пресная вода. Осадка - из условия плавания (площадь погружённой части разреза × длина × ρ = Δ),
   крен - из пары сил: вес в G и архимедова сила в B (ход по времени, с затуханием). Отсюда сами получаются
   угол заваливания при отрицательной метацентрической высоте и опрокидывание. Всё рисуется кодом.
   ===================================================================== */
const SH = { mode: 'ship', mat: 'pine', liq: 'fresh', a: 0.12, dyn: false, y: null, v: 0, yh: null, drag: null,
  water: 'sea', hold: [0, 0, 0, 0, 0, 0, 0], deck: [0, 0, 0, 0, 0, 0, 0], bl: 0, br: 0, th: 0, om: 0, z0: -2, cap: 0, capT: 0, fall: [], undo: [],
  geo: null, raf: 0, last: 0, ro: null, on: 0, t: 0, uiT: 0 };
const SH_MAT = [['cork', 'Пробка', 240, '#C9A46E'], ['pine', 'Сосна', 500, '#E0B47A'], ['ice', 'Лёд', 900, '#CDEBFA'], ['pe', 'Полиэтилен', 950, '#EEF1F4'], ['al', 'Алюминий', 2700, '#B7C1CB'], ['steel', 'Сталь', 7800, '#6E7884'], ['lead', 'Свинец', 11300, '#585F6A']];
const SH_LIQ = [['kero', 'Керосин', 800, [235, 196, 92]], ['fresh', 'Вода', 1000, [70, 150, 225]], ['sea', 'Морская', 1025, [34, 128, 160]], ['hg', 'Ртуть', 13600, [176, 182, 192]]];
const SHG = 9.81;
// Архимед: бак (м)
const SHA = { W: 0.6, Dp: 0.4, H: 0.5, H0: 0.3 };
// Судно: размеры (м), массы (т)
const SHP = { L: 80, B: 18, D: 8, R: 1.6, M0: 3000, KG0: 5.2, MS: 130, BAL: 600, CW: 2.44, CH: 2.6, IB: 1.5, DK: 8.3, NH: 2, ND: 5, TS: 5.8, k: 6.5 };
SHP.TF = +(SHP.TS * 1.025).toFixed(2);
const shN = (v, k = 1) => { const m = Math.pow(10, k), r = Math.round(v * m) / m; return (Object.is(r, -0) ? 0 : r).toLocaleString('ru-RU', { minimumFractionDigits: 0, maximumFractionDigits: k }).replace('-', '−'); };
const shRho = () => SH_LIQ.find(x => x[0] === SH.liq)[2];
const shMat = () => SH_MAT.find(x => x[0] === SH.mat);

/* ---------- Архимед: физика ---------- */
// уровень жидкости при положении тела y (низ тела над дном), погружённая глубина s
function shLevel(y) {
  const a = SH.a, A = SHA.W * SHA.Dp; let h = SHA.H0;
  for (let i = 0; i < 8; i++) { const s = Math.max(0, Math.min(a, h - y)); h = SHA.H0 + a * a * s / A; }
  return { h, s: Math.max(0, Math.min(a, h - y)) };
}
function shFA(y) { const { s } = shLevel(y); return shRho() * SHG * SH.a * SH.a * s; }
const shW = () => shMat()[2] * SH.a ** 3 * SHG;
// положение равновесия свободного тела: плавает (FA = W) или лежит на дне
function shFloatY() {
  const W = shW(); if (shFA(0) <= W) return 0;
  let lo = 0, hi = SHA.H + 0.3; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (shFA(m) > W) lo = m; else hi = m; } return lo;
}
// динамометр: пружина с ценой шкалы до «круглого» предела, удлинение шкалы 8 см
function shDynRange() { const W = shW(), st = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000]; return st.find(x => x >= W * 1.05) || 5000; }
const SH_STR = 0.05;   // нить от крючка до тела, м
// тело на динамометре: корпус динамометра (крючок без нагрузки) на высоте yh, нить SH_STR; крючок опускается на T/k.
// Натяжение T = mg − F_A, пока нить натянута; если тело всплывает (F_A ≥ mg) - нить провисает, тело плавает; если не достаёт - лежит на дне.
function shHang(yh) {
  const W = shW(), a = SH.a, k = shDynRange() / 0.08, free = yh - SH_STR - a, T = y => Math.max(0, W - shFA(y)), g = y => y - (free - T(y) / k);
  if (g(0) >= 0) { const t = Math.max(0, Math.min(W - shFA(0), k * free)); return { y: 0, T: t }; }
  let lo = 0, hi = Math.max(0, free) + 0.01; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (g(m) > 0) hi = m; else lo = m; }
  let y = lo; const yf = shFloatY();
  if (shFA(yf) >= W - 1e-9 && y < yf) y = yf;   // нить провисла - тело плавает
  return { y, T: T(y) <= 1e-9 ? 0 : Math.max(0, free - y) * k > 0 ? T(y) : 0 };
}
function shArchState() {
  const W = shW(), m = W / SHG, rt = shMat()[2], rl = shRho();
  let y = SH.y, T = 0, onBottom = false;
  if (SH.dyn) { const r = shHang(SH.yh); y = r.y; T = r.T; onBottom = y <= 1e-4; }
  else onBottom = y <= 1e-4;
  const L = shLevel(y), FA = rl * SHG * SH.a * SH.a * L.s, N = onBottom ? Math.max(0, W - FA - T) : 0;
  return { y, W, m, FA, T, N, s: L.s, h: L.h, V: SH.a ** 3, Vs: SH.a * SH.a * L.s, rt, rl };
}
function shArchStep(dt) {
  if (SH.dyn) { SH.y = shHang(SH.yh).y; return; }
  if (SH.drag === 'body') return;
  const W = shW(), m = W / SHG;
  for (let i = 0; i < 6; i++) {
    const h = dt / 6, FA = shFA(SH.y), sub = shLevel(SH.y).s / SH.a, acc = (FA - W) / m - (0.4 + 5 * sub) * SH.v;
    SH.v += acc * h; SH.y += SH.v * h;
    if (SH.y < 0) { SH.y = 0; SH.v = Math.abs(SH.v) > 0.3 ? -SH.v * 0.2 : 0; }
  }
}

/* ---------- Судно: геометрия и физика ---------- */
const SH_HULL = (() => {   // разрез корпуса в координатах судна (u - поперёк, v - вверх от киля)
  const { B, D, R } = SHP, p = [[-B / 2, D]], arc = (cx, cy, a0, a1) => { for (let i = 0; i <= 8; i++) { const a = a0 + (a1 - a0) * i / 8; p.push([cx + R * Math.cos(a), cy + R * Math.sin(a)]); } };
  p.push([-B / 2, R]); arc(-B / 2 + R, R, Math.PI, 1.5 * Math.PI); arc(B / 2 - R, R, 1.5 * Math.PI, 2 * Math.PI); p.push([B / 2, D]); return p;
})();
const shPolyArea = p => { let a = 0, cx = 0, cy = 0; for (let i = 0; i < p.length; i++) { const [x1, y1] = p[i], [x2, y2] = p[(i + 1) % p.length], c = x1 * y2 - x2 * y1; a += c; cx += (x1 + x2) * c; cy += (y1 + y2) * c; } a /= 2; return a ? { a: Math.abs(a), x: cx / (6 * a), y: cy / (6 * a) } : { a: 0, x: 0, y: 0 }; };
const SH_HULL_A = shPolyArea(SH_HULL).a;
const shColU = c => (c - 3) * SHP.CW;
function shToW(u, v, th, z0) { const c = Math.cos(th), s = Math.sin(th); return [u * c - v * s, u * s + v * c + z0]; }
// погружённая часть (y ≤ 0) разреза при крене th и подъёме z0
function shSub(th, z0) {
  const P = SH_HULL.map(([u, v]) => shToW(u, v, th, z0)), out = [];
  for (let i = 0; i < P.length; i++) {
    const a = P[i], b = P[(i + 1) % P.length], ia = a[1] <= 0, ib = b[1] <= 0;
    if (ia) out.push(a);
    if (ia !== ib) { const t = a[1] / (a[1] - b[1]); out.push([a[0] + (b[0] - a[0]) * t, 0]); }
  }
  return out.length > 2 ? shPolyArea(out) : { a: 0, x: 0, y: 0 };
}
const shRhoW = () => SH.water === 'sea' ? 1.025 : 1.0;
// массы и центр тяжести (в координатах судна)
function shMass() {
  const P = SHP; let m = P.M0, mu = 0, mv = P.M0 * P.KG0, cargo = 0;
  for (let c = 0; c < 7; c++) {
    for (let t = 0; t < SH.hold[c]; t++) { const v = P.IB + P.CH * t + P.CH / 2; m += P.MS; cargo += P.MS; mu += P.MS * shColU(c); mv += P.MS * v; }
    for (let t = 0; t < SH.deck[c]; t++) { const v = P.DK + P.CH * t + P.CH / 2; m += P.MS; cargo += P.MS; mu += P.MS * shColU(c); mv += P.MS * v; }
  }
  [[SH.bl, -4.5], [SH.br, 4.5]].forEach(([f, u]) => { const b = f * P.BAL; m += b; mu += b * u; mv += b * 0.75; });
  return { m, cargo, bal: (SH.bl + SH.br) * P.BAL, Gu: mu / m, Gv: mv / m };
}
// подъём z0, при котором погружённая площадь × L × ρ = Δ; null - не удержит (тонет)
function shZ0(th, A) {
  if (A >= SH_HULL_A * 0.995) return null;
  let lo = -30, hi = 12; for (let i = 0; i < 34; i++) { const m = (lo + hi) / 2; if (shSub(th, m).a > A) lo = m; else hi = m; } return (lo + hi) / 2;
}
function shStab() {   // начальная остойчивость на ровном киле: T, KB, BM, KM, GM
  const M = shMass(), A = M.m / (shRhoW() * SHP.L), z0 = shZ0(0, A);
  if (z0 == null) return { M, sink: true, A };
  const sub = shSub(0, z0), T = -z0, KB = sub.y - z0, BM = SHP.B ** 3 / (12 * sub.a), KM = KB + BM;
  return { M, A, T, KB, BM, KM, GM: KM - M.Gv, sink: false, over: T > (SH.water === 'sea' ? SHP.TS : SHP.TF) + 1e-3 };
}
function shShipStep(dt) {
  if (SH.cap) { SH.capT += dt; shCapAnim(dt); return; }
  const M = shMass(), A = M.m / (shRhoW() * SHP.L);
  if (shZ0(0, A) == null) { SH.cap = 2; SH.capT = 0; return; }
  const n = Math.max(1, Math.ceil(dt * 3 / 0.02)), h = dt * 3 / n;
  for (let i = 0; i < n; i++) {
    const z0 = shZ0(SH.th, A); if (z0 == null) { SH.cap = 2; SH.capT = 0; return; }
    const sub = shSub(SH.th, z0), G = shToW(M.Gu, M.Gv, SH.th, z0), acc = SHG * (sub.x - G[0]) / (SHP.k * SHP.k) - 0.35 * SH.om + 0.004 * Math.sin(0.9 * SH.t);   // + лёгкая зыбь: без неё судно с GM < 0 «стояло» бы ровно
    SH.om += acc * h; SH.th += SH.om * h; SH.z0 = z0;
  }
  if (Math.abs(SH.th) > 0.8) { SH.cap = 1; SH.capT = 0; SH.capDir = Math.sign(SH.th); shCapStart(); }
}
// опрокидывание: палубный груз падает за борт, корпус ложится на борт
function shCapStart() {
  SH.fall = [];
  for (let c = 0; c < 7; c++) for (let t = 0; t < SH.deck[c]; t++) {
    const p = shToW(shColU(c), SHP.DK + SHP.CH * t + SHP.CH / 2, SH.th, SH.z0);
    SH.fall.push({ x: p[0], y: p[1], vx: SH.capDir * -(2 + Math.random() * 3), vy: Math.random() * 2, a: SH.th, va: (Math.random() - 0.5) * 2, col: shCol('d', c, t) });
  }
}
function shCapAnim(dt) {
  if (SH.cap === 1) { const target = SH.capDir * 1.75; SH.th += (target - SH.th) * Math.min(1, dt * 0.9); SH.z0 += (-SHP.B / 2 + 1.5 - SH.z0) * Math.min(1, dt * 0.6); }
  else SH.z0 -= dt * (1.5 + SH.capT * 2);
  SH.fall.forEach(f => { f.vy -= SHG * dt * (f.y < 0 ? 0.08 : 1); if (f.y < 0) { f.vx *= 0.96; f.vy *= 0.9; } f.x += f.vx * dt; f.y += f.vy * dt; f.a += f.va * dt; if (f.y < -1.3) f.vy += 0.6 * dt * 10; });
}
function shCol(z, c, t) { const P = ['#C94A3F', '#2F6FB0', '#E39A2D', '#3D8B5A', '#7A5AA6', '#1F8A8A', '#B5651D', '#D35F8D', '#5B7083']; return P[(c * 7 + t * 3 + (z === 'h' ? 5 : 0)) % P.length]; }
function shPush() { SH.undo.push(JSON.stringify({ hold: SH.hold, deck: SH.deck, bl: SH.bl, br: SH.br, water: SH.water })); if (SH.undo.length > 60) SH.undo.shift(); }
function shRestore(s) { const o = JSON.parse(s); Object.assign(SH, o); SH.cap = 0; SH.fall = []; SH.th = 0; SH.om = 0; }

/* ---------- страница ---------- */
function pgShip() {
  const tabs = `<div class="fz-seg op-tabs">${[['arch', 'Архимед'], ['ship', 'Судно']].map(([k, t]) => `<button data-sh="mode" data-v="${k}" class="${SH.mode === k ? 'on' : ''}">${t}</button>`).join('')}</div>`;
  return pgHead('Плавучесть и остойчивость', SH.mode === 'ship' ? 'Разрез судна, вид с кормы: груз, балласт, осадка и крен' : 'Тело в жидкости: сила Архимеда и вес в жидкости', simGuideBtn('ship') + tabs) +
    `<div class="op sh ${SH.mode}"><section class="fz-tile op-stage"><canvas id="sh-cv" aria-label="Плавучесть и остойчивость"></canvas><div class="op-tip" id="sh-tip"></div></section>
      <aside class="fz-tile op-side" id="sh-side">${SH.mode === 'ship' ? shPanelShip() : shPanelArch()}</aside></div>`;
}
const shSeg = (k, items, cur) => `<div class="fz-seg sh-seg">${items.map(([v, t]) => `<button data-sh="${k}" data-v="${v}" class="${cur === v ? 'on' : ''}">${t}</button>`).join('')}</div>`;
function shPanelArch() {
  return `<div class="op-g"><span class="op-l">Тело</span><div class="sh-mats">${SH_MAT.map(([k, t, r, c]) => `<button data-sh="mat" data-v="${k}" class="${SH.mat === k ? 'on' : ''}"><i style="background:${c}"></i><span>${t}</span><small>${r} кг/м³</small></button>`).join('')}</div></div>
    <div class="op-g"><span class="op-l">Жидкость</span>${shSeg('liq', SH_LIQ.map(x => [x[0], x[1]]), SH.liq)}</div>
    <label class="op-s"><span>Ребро куба <i class="m">a</i></span><input type="range" min="5" max="20" step="1" value="${Math.round(SH.a * 100)}" data-sh="a"><b id="sh-av">${Math.round(SH.a * 100)} см</b></label>
    <div class="op-g">${shSeg('dyn', [['0', 'Свободно'], ['1', 'На динамометре']], SH.dyn ? '1' : '0')}</div>
    <div class="op-res" id="sh-res">${shResArch()}</div>`;
}
function shResArch() {
  const s = shArchState(), row = (t, v) => `<div><span>${t}</span><b>${v}</b></div>`, frac = s.Vs / s.V;
  const kind = s.rt < s.rl ? (frac > 0.999 ? ['Под водой', 'вытолкнет'] : frac > 0 ? ['Плавает', `погружено ${Math.round(frac * 100)} %`] : ['В воздухе', '']) : s.rt > s.rl ? (s.N > 0 ? ['Тонет', 'лежит на дне'] : SH.dyn && s.T > 0 ? ['Висит на динамометре', ''] : ['Тонет', '']) : ['Плавает внутри жидкости', 'ρ тела = ρ жидкости'];
  const mS = s.m >= 1 ? shN(s.m, 2) + ' кг' : shN(s.m * 1000, 0) + ' г';
  return `<div class="op-kind"><i class="${s.rt < s.rl ? 're' : s.rt > s.rl ? 'vi' : 'no'}">${kind[0]}</i>${kind[1] ? `<i>${kind[1]}</i>` : ''}</div>
    <div class="op-nums">${row('Масса <i class="m">m</i>', mS) + row('Сила тяжести <i class="m">mg</i>', shN(s.W, 2) + ' Н') + row('Объём <i class="m">V</i>', shN(s.V * 1e6, 0) + ' см³') + row('Погружено', shN(s.Vs * 1e6, 0) + ' см³') +
      row('Сила Архимеда', shN(s.FA, 2) + ' Н') + (SH.dyn ? row('Динамометр', shN(s.T, 2) + ' Н') : row('Опора дна <i class="m">N</i>', shN(s.N, 2) + ' Н'))}</div>
    <p class="op-f"><i class="m">F<sub>A</sub> = ρ<sub>ж</sub> g V<sub>погр</sub></i>${SH.dyn ? ' · вес в жидкости: <i class="m">P = mg − F<sub>A</sub></i>' : ''}</p>`;
}
function shPanelShip() {
  return `<div class="op-g"><span class="op-l">Вода</span>${shSeg('water', [['sea', 'Морская'], ['fresh', 'Пресная (река)']], SH.water)}</div>
    <div class="op-g"><span class="op-l">Груз - 1 ряд = 10 контейнеров вдоль судна, ${SHP.MS} т</span><div class="sh-btns">
      <button class="btn line" data-sh="tier" data-v="h">${ic('box')} Ярус в трюм</button><button class="btn line" data-sh="tier" data-v="d">${ic('box')} Ярус на палубу</button>
      <button class="btn line" data-sh="clear">${ic('trash-2')} Разгрузить</button><button class="btn line" data-sh="undo">${ic('undo-2')} Отменить</button></div></div>
    <label class="op-s"><span>Балласт, левый борт</span><input type="range" min="0" max="100" step="5" value="${Math.round(SH.bl * 100)}" data-sh="bl"><b id="sh-blv">${Math.round(SH.bl * SHP.BAL)} т</b></label>
    <label class="op-s"><span>Балласт, правый борт</span><input type="range" min="0" max="100" step="5" value="${Math.round(SH.br * 100)}" data-sh="br"><b id="sh-brv">${Math.round(SH.br * SHP.BAL)} т</b></label>
    <div class="op-res" id="sh-res">${shResShip()}</div>`;
}
function shResShip() {
  const S = shStab(), row = (t, v) => `<div><span>${t}</span><b>${v}</b></div>`, M = S.M, deg = SH.th * 180 / Math.PI;
  if (SH.cap === 1) return `<div class="op-kind"><i class="vi">Судно опрокинулось</i></div><p class="op-scr">${ic('triangle-alert')}<span>Центр тяжести оказался слишком высоко: пара сил не вернула судно, а положила его на борт. Нажмите «Отменить» и попробуйте по-другому: тяжёлое - вниз, в трюм, или примите балласт.</span></p>`;
  if (SH.cap === 2 || S.sink) return `<div class="op-kind"><i class="vi">Судно затонуло</i></div><p class="op-scr">${ic('triangle-alert')}<span>Масса судна с грузом (${shN(M.m, 0)} т) больше, чем вес воды, которую может вытеснить весь корпус. Нажмите «Отменить».</span></p>`;
  const st = S.GM < 0 ? ['vi', 'Остойчивость отрицательная'] : S.GM < 0.15 ? ['vi', 'Остойчивость ниже нормы'] : S.GM < 0.5 ? ['no', 'Остойчивость мала'] : ['re', 'Остойчиво'];
  const heel = Math.abs(deg) < 0.3 ? 'нет' : `${shN(Math.abs(deg), 1)}° на ${deg < 0 ? 'правый' : 'левый'} борт`;
  return `<div class="op-kind"><i class="${st[0]}">${st[1]}</i>${S.over ? '<i class="vi">Перегруз: марка в воде</i>' : ''}</div>
    <div class="op-nums">${row('Водоизмещение', shN(M.m, 0) + ' т') + row('Груз', shN(M.cargo, 0) + ' т') + row('Осадка <i class="m">T</i>', shN(S.T, 2) + ' м') + row('Надв. борт', shN(SHP.D - S.T, 2) + ' м') +
      row('<i class="m">KG</i>', shN(M.Gv, 2) + ' м') + row('<i class="m">GM</i>', shN(S.GM, 2) + ' м') + row('Крен', heel) + row('Балласт', shN(M.bal, 0) + ' т')}</div>
    <p class="op-f"><i class="m">GM = KB + BM − KG</i> · норма <i class="m">GM</i> ≥ 0,15 м · марка «Л» - ${shN(SHP.TS, 1)} м, «П» - ${shN(SHP.TF, 2)} м</p>`;
}

/* ---------- рисование ---------- */
function shCss() { const st = getComputedStyle(document.documentElement), g = k => st.getPropertyValue(k).trim(); return { tx: g('--tx'), mute: g('--mute'), line: g('--line'), acc: g('--hot'), cold: g('--cold'), ok: g('--ok'), panel: g('--sim-panel') || g('--panel'), panel2: g('--sim-panel2') || g('--panel2'), vio: '#9B7BFF', dark: document.documentElement.dataset.theme !== 'light' }; }
function shDraw(now) {
  cancelAnimationFrame(SH.raf); SH.raf = 0;
  const cv = document.getElementById('sh-cv'); if (!cv || PAGE !== 'ship') return;
  const dt = Math.min(0.05, SH.last ? (now - SH.last) / 1000 : 0.016); SH.last = now; SH.t += dt;
  if (SH.mode === 'ship') shShipStep(dt); else shArchStep(dt);
  const r = cv.getBoundingClientRect(), dpr = window.devicePixelRatio || 1, W = Math.max(10, Math.round(r.width)), H = Math.max(10, Math.round(r.height));
  if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
  const x = cv.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, W, H);
  const C = shCss(); if (SH.mode === 'ship') shDrawShip(x, W, H, C); else shDrawArch(x, W, H, C);
  if (now - SH.uiT > 160) { SH.uiT = now; const e = document.getElementById('sh-res'); if (e) { const h = SH.mode === 'ship' ? shResShip() : shResArch(); if (e.innerHTML !== h) e.innerHTML = h; } }
  SH.raf = requestAnimationFrame(shDraw);
}
function shArrow(x, x0, y0, x1, y1, col, lbl, C) {
  const a = Math.atan2(y1 - y0, x1 - x0); x.strokeStyle = col; x.fillStyle = col; x.lineWidth = 3; x.beginPath(); x.moveTo(x0, y0); x.lineTo(x1 - 8 * Math.cos(a), y1 - 8 * Math.sin(a)); x.stroke();
  x.beginPath(); x.moveTo(x1, y1); x.lineTo(x1 - 13 * Math.cos(a - 0.4), y1 - 13 * Math.sin(a - 0.4)); x.lineTo(x1 - 13 * Math.cos(a + 0.4), y1 - 13 * Math.sin(a + 0.4)); x.closePath(); x.fill();
  if (lbl) { x.font = '700 12.5px "Golos UI", sans-serif'; x.textAlign = 'left'; const tw = x.measureText(lbl).width + 10, ly = (y0 + y1) / 2; x.fillStyle = C.panel; x.globalAlpha = 0.85; x.fillRect(x0 + 10, ly - 10, tw, 20); x.globalAlpha = 1; x.fillStyle = col; x.fillText(lbl, x0 + 15, ly + 4.5); }
}

/* «Архимед»: стол, стеклянный бак, жидкость, куб, стрелки сил, динамометр на штативе */
function shDrawArch(x, W, H, C) {
  const s = Math.min((W - 140) / 1.05, (H - 50) / 0.9), cx = W * 0.44, by = H - 34, X = v => cx + v * s, Y = v => by - v * s;   // v - высота над дном бака, м
  SH.geo = { s, cx, by, X, Y }; SH.yhMax = Math.min(SHA.H + 0.45, (by - 110) / s); SH.yMax = (by - 24) / s - SH.a;
  const st = shArchState(), L = SH_LIQ.find(q => q[0] === SH.liq), [lr, lg, lb] = L[3], mt = shMat();
  // стол
  x.fillStyle = C.dark ? '#2A2F37' : '#D9CBB4'; x.fillRect(0, by + 6, W, H - by); x.fillStyle = C.dark ? '#3A414B' : '#C2B194'; x.fillRect(0, by + 6, W, 5);
  const x0 = X(-SHA.W / 2), x1 = X(SHA.W / 2), top = Y(SHA.H);
  // жидкость
  const lv = Y(st.h), wave = t => Math.sin(SH.t * 2 + t * 0.05) * 1.2;
  x.beginPath(); x.moveTo(x0, by); for (let px = x0; px <= x1; px += 6) x.lineTo(px, lv + wave(px)); x.lineTo(x1, by); x.closePath();
  const gr = x.createLinearGradient(0, lv, 0, by); gr.addColorStop(0, `rgba(${lr},${lg},${lb},${SH.liq === 'hg' ? 0.92 : 0.38})`); gr.addColorStop(1, `rgba(${lr},${lg},${lb},${SH.liq === 'hg' ? 0.98 : 0.62})`); x.fillStyle = gr; x.fill();
  // тело (куб в разрезе - квадрат)
  const bx = X(-SH.a / 2), bw = SH.a * s, byT = Y(st.y + SH.a);
  x.save(); x.fillStyle = mt[3]; x.strokeStyle = C.dark ? 'rgba(255,255,255,.35)' : 'rgba(0,0,0,.35)'; x.lineWidth = 1.5; x.fillRect(bx, byT, bw, bw); x.strokeRect(bx, byT, bw, bw);
  if (SH.mat === 'pine' || SH.mat === 'cork') { x.strokeStyle = 'rgba(120,70,20,.35)'; x.lineWidth = 1; for (let i = 1; i < 6; i++) { x.beginPath(); x.moveTo(bx, byT + bw * i / 6); x.bezierCurveTo(bx + bw * 0.3, byT + bw * i / 6 - 3, bx + bw * 0.7, byT + bw * i / 6 + 3, bx + bw, byT + bw * i / 6); x.stroke(); } }
  else { const hl = x.createLinearGradient(bx, byT, bx + bw, byT + bw); hl.addColorStop(0, 'rgba(255,255,255,.35)'); hl.addColorStop(0.5, 'rgba(255,255,255,0)'); hl.addColorStop(1, 'rgba(0,0,0,.18)'); x.fillStyle = hl; x.fillRect(bx, byT, bw, bw); }
  x.restore();
  // жидкость поверх погружённой части (тело видно сквозь неё)
  if (st.s > 0 && SH.liq !== 'hg') { x.fillStyle = `rgba(${lr},${lg},${lb},0.28)`; x.fillRect(bx, Math.max(lv, byT), bw, Y(st.y) - Math.max(lv, byT)); }
  if (SH.liq === 'hg' && st.s > 0) { x.fillStyle = `rgba(${lr},${lg},${lb},0.85)`; x.fillRect(bx, Math.max(lv, byT), bw, Y(st.y) - Math.max(lv, byT)); }
  // стенки бака и шкала уровня
  x.strokeStyle = C.dark ? 'rgba(190,215,240,.75)' : 'rgba(60,100,140,.75)'; x.lineWidth = 3; x.beginPath(); x.moveTo(x0, top); x.lineTo(x0, by); x.lineTo(x1, by); x.lineTo(x1, top); x.stroke();
  x.strokeStyle = 'rgba(255,255,255,.25)'; x.lineWidth = 6; x.beginPath(); x.moveTo(x0 + 8, top + 10); x.lineTo(x0 + 8, by - 10); x.stroke();
  x.fillStyle = C.mute; x.font = '600 10.5px "Golos UI", sans-serif'; x.textAlign = 'right';
  for (let c = 0; c <= 50; c += 2) { const yy = Y(c / 100); x.fillRect(x0 - (c % 10 ? 5 : 9), yy - 0.5, c % 10 ? 5 : 9, 1); if (!(c % 10)) x.fillText(c, x0 - 12, yy + 4); }
  x.fillText('см', x0 - 12, top - 8);
  x.textAlign = 'right'; x.fillStyle = C.tx; x.font = '700 12px "Golos UI", sans-serif'; x.fillText('уровень ' + shN(st.h * 100, 1) + ' см', x1 - 10, lv - 22);
  if (Math.abs(st.h - SHA.H0) > 0.0005) { x.fillStyle = C.mute; x.font = '600 11px "Golos UI", sans-serif'; x.fillText('поднялся на ' + shN((st.h - SHA.H0) * 100, 1) + ' см', x1 - 10, lv - 8); }
  // динамометр на штативе: корпус на высоте yh (его двигает мышь), крючок опускается на удлинение пружины
  if (SH.dyn) {
    const hx = X(0), R = shDynRange(), k = R / 0.08, ext = st.T / k, hb = Y(SH.yh), bodyLen = Math.max(70, 0.1 * s), ht = hb - bodyLen, hook = Y(SH.yh - ext);
    const px = X(SHA.W / 2 + 0.2), stTop = Math.min(ht - 22, Y(SHA.H + 0.35));
    x.fillStyle = C.dark ? '#59626F' : '#8B95A3'; x.fillRect(px - 5, stTop, 10, by - stTop); x.fillRect(px - 40, by - 2, 80, 10);
    x.fillRect(hx - 4, ht - 16, px - hx + 4, 7); x.beginPath(); x.arc(px, ht - 12.5, 9, 0, 7); x.fill();
    x.fillRect(hx - 2, ht - 12, 4, 12);
    x.fillStyle = C.dark ? '#E9EDF2' : '#FFFFFF'; x.strokeStyle = C.dark ? '#9AA4B1' : '#6B7482'; x.lineWidth = 1.5; x.beginPath(); x.roundRect ? x.roundRect(hx - 17, ht, 34, bodyLen, 6) : x.rect(hx - 17, ht, 34, bodyLen); x.fill(); x.stroke();
    x.fillStyle = '#2A2F37'; x.font = '600 8.5px "Golos UI", sans-serif'; x.textAlign = 'right';
    const sc0 = ht + 10, sc1 = hb - 12; for (let i = 0; i <= 10; i++) { const yy = sc0 + (sc1 - sc0) * i / 10; x.fillRect(hx - 15, yy, i % 5 ? 5 : 9, 1); if (!(i % 5)) x.fillText(shN(R * i / 10, 1), hx + 14, yy + 3); }
    const py = sc0 + (sc1 - sc0) * Math.min(1, st.T / R); x.fillStyle = '#E4571B'; x.beginPath(); x.moveTo(hx - 17, py); x.lineTo(hx - 7, py - 4); x.lineTo(hx - 7, py + 4); x.closePath(); x.fill();
    x.strokeStyle = C.dark ? '#C9D1DB' : '#5B6472'; x.lineWidth = 2; x.beginPath(); x.moveTo(hx, hb); x.lineTo(hx, hook - 8); x.stroke(); x.beginPath(); x.arc(hx, hook - 4, 4, -1.2, Math.PI); x.stroke();
    x.lineWidth = 1.2; x.setLineDash(st.T > 0 ? [] : [3, 3]); x.beginPath(); x.moveTo(hx, hook); x.quadraticCurveTo(hx + (st.T > 0 ? 0 : 10), (hook + byT) / 2, hx, byT); x.stroke(); x.setLineDash([]);
    x.font = '700 13px "Golos UI", sans-serif'; x.fillStyle = C.tx; x.textAlign = 'right'; x.fillText(shN(st.T, 2) + ' Н', hx - 24, ht + 16);
    x.font = '600 11px "Golos UI", sans-serif'; x.fillStyle = C.mute; x.fillText('предел ' + R + ' Н', hx - 24, ht + 31);
    SH.geo.dyn = { x: hx, y0: ht - 18, y1: hb };
  }
  // стрелки сил (масштаб - по наибольшей)
  const Fmax = Math.max(st.W, st.FA, 1e-6), fl = f => Math.max(0, f / Fmax) * Math.min(110, H * 0.22), mx = X(0), my = byT + bw / 2;
  shArrow(x, mx - 10, my, mx - 10, my + fl(st.W) + 0.01, C.acc, 'mg = ' + shN(st.W, 2) + ' Н', C);
  if (st.FA > 1e-4) shArrow(x, mx + 10, my, mx + 10, my - fl(st.FA) - 0.01, C.cold, 'FA = ' + shN(st.FA, 2) + ' Н', C);
  if (st.N > 1e-4) shArrow(x, mx + 30, Y(0), mx + 30, Y(0) - fl(st.N), C.ok, 'N = ' + shN(st.N, 2) + ' Н', C);
  if (SH.dyn && st.T > 1e-4) shArrow(x, mx - 30, byT, mx - 30, byT - fl(st.T), C.vio, 'T = ' + shN(st.T, 2) + ' Н', C);
  const tp = document.getElementById('sh-tip'); if (tp) tp.textContent = SH.dyn ? 'Тяните динамометр вверх и вниз - опускайте тело в жидкость и следите за показанием.' : 'Возьмите тело мышью: поднимите и отпустите, утопите и отпустите.';
}

/* «Судно»: небо, море, разрез корпуса с трюмом, палубой и танками; G, B, M и пара сил; грузовая марка на борту */
function shDrawShip(x, W, H, C) {
  const P = SHP, s = Math.min((W - 40) / 30, H * 0.63 / 19.5), cx = W * 0.55, wy = H * 0.63, X = v => cx + v * s, Y = v => wy - v * s;
  SH.geo = { s, cx, wy, X, Y };
  // небо и море
  const sky = x.createLinearGradient(0, 0, 0, wy); sky.addColorStop(0, C.dark ? '#0B1422' : '#CFE6FA'); sky.addColorStop(1, C.dark ? '#1B2A40' : '#F2F8FD'); x.fillStyle = sky; x.fillRect(0, 0, W, wy);
  const sea = x.createLinearGradient(0, wy, 0, H); sea.addColorStop(0, SH.water === 'sea' ? (C.dark ? '#14506A' : '#2E86AB') : (C.dark ? '#2C5A4E' : '#5C9E8C')); sea.addColorStop(1, C.dark ? '#061A26' : '#12475E'); x.fillStyle = sea; x.fillRect(0, wy, W, H - wy);
  const z0 = SH.z0, th = SH.th, M = shMass();
  // судно в координатах судна (u, v): одна трансформация холста
  x.save(); x.translate(X(0), Y(z0)); x.rotate(-th); x.scale(s, -s);
  const path = pts => { x.beginPath(); pts.forEach(([u, v], i) => i ? x.lineTo(u, v) : x.moveTo(u, v)); x.closePath(); };
  path(SH_HULL); x.fillStyle = C.dark ? '#22304A' : '#2B3A55'; x.fill();
  x.save(); path(SH_HULL); x.clip(); x.fillStyle = '#A3392C'; x.fillRect(-P.B, -1, 2 * P.B, P.TS + 1); x.fillStyle = '#F2F2F2'; x.fillRect(-P.B, P.TS, 2 * P.B, 0.18); x.restore();
  // внутренность (разрез): обшивка 0,3 м
  const inner = SH_HULL.map(([u, v]) => [u * (P.B / 2 - 0.3) / (P.B / 2), 0.3 + v * (P.D - 0.3) / P.D]);
  path(inner); x.fillStyle = C.dark ? '#3A4352' : '#DDE3EA'; x.fill();
  // двойное дно: два танка, вода по заполнению
  x.save(); path(inner); x.clip();
  [[SH.bl, -1], [SH.br, 1]].forEach(([f, sd]) => { if (f > 0) { x.fillStyle = 'rgba(60,140,210,.75)'; x.fillRect(sd < 0 ? -P.B / 2 : 0.1, 0.3, P.B / 2 - 0.1, (P.IB - 0.3) * f); } });
  x.fillStyle = C.dark ? '#59626F' : '#8E99A8'; x.fillRect(-P.B / 2, P.IB - 0.12, P.B, 0.18); x.fillRect(-0.08, 0.3, 0.16, P.IB - 0.3);
  x.restore();
  // контейнеры
  const box = (u, v, col) => { x.fillStyle = col; x.fillRect(u - P.CW / 2 + 0.05, v + 0.05, P.CW - 0.1, P.CH - 0.1); x.strokeStyle = 'rgba(0,0,0,.28)'; x.lineWidth = 0.06; for (let i = 1; i < 6; i++) { x.beginPath(); x.moveTo(u - P.CW / 2 + 0.05 + (P.CW - 0.1) * i / 6, v + 0.15); x.lineTo(u - P.CW / 2 + 0.05 + (P.CW - 0.1) * i / 6, v + P.CH - 0.15); x.stroke(); } x.strokeRect(u - P.CW / 2 + 0.05, v + 0.05, P.CW - 0.1, P.CH - 0.1); };
  for (let c = 0; c < 7; c++) {
    for (let t = 0; t < SH.hold[c]; t++) box(shColU(c), P.IB + P.CH * t, shCol('h', c, t));
    if (!SH.cap) for (let t = 0; t < SH.deck[c]; t++) box(shColU(c), P.DK + P.CH * t, shCol('d', c, t));
  }
  // палуба и крышки люков
  x.fillStyle = C.dark ? '#59626F' : '#6B7686'; x.fillRect(-P.B / 2, P.D - 0.25, P.B, 0.3); x.fillStyle = C.dark ? '#6E7886' : '#8793A3'; x.fillRect(-P.B / 2 + 0.6, P.D, P.B - 1.2, 0.3);
  x.fillStyle = C.dark ? '#22304A' : '#2B3A55'; x.fillRect(-P.B / 2 - 0.05, P.D - 0.2, 0.25, 1.2); x.fillRect(P.B / 2 - 0.2, P.D - 0.2, 0.25, 1.2);
  // перетаскиваемый контейнер: место, откуда взят
  if (SH.drag && SH.drag.k === 'box' && SH.drag.moved) { const d = SH.drag; x.strokeStyle = C.acc; x.lineWidth = 0.12; x.setLineDash([0.4, 0.3]); x.strokeRect(shColU(d.c) - P.CW / 2 + 0.05, (d.z === 'h' ? P.IB : P.DK) + P.CH * d.t + 0.05, P.CW - 0.1, P.CH - 0.1); x.setLineDash([]); }
  x.restore();
  // падающий палубный груз
  SH.fall.forEach(f => { x.save(); x.translate(X(f.x), Y(f.y)); x.rotate(-f.a); x.scale(s, -s); box(0, -P.CH / 2, f.col); x.restore(); });
  // вода поверх подводной части (корпус виден сквозь неё)
  const wave = px => Math.sin(SH.t * 1.3 + px / 38) * 2.2 + Math.sin(SH.t * 0.7 + px / 91) * 1.6;
  x.beginPath(); x.moveTo(0, H); for (let px = 0; px <= W; px += 8) x.lineTo(px, wy + wave(px)); x.lineTo(W, H); x.closePath();
  x.fillStyle = SH.water === 'sea' ? 'rgba(20,95,130,.55)' : 'rgba(50,115,100,.55)'; x.fill();
  x.strokeStyle = 'rgba(255,255,255,.55)'; x.lineWidth = 1.5; x.beginPath(); for (let px = 0; px <= W; px += 8) px ? x.lineTo(px, wy + wave(px)) : x.moveTo(px, wy + wave(px)); x.stroke();
  // перетаскиваемый контейнер под мышью
  if (SH.drag && SH.drag.k === 'box' && SH.drag.moved) { const d = SH.drag; x.save(); x.translate(d.px, d.py); x.rotate(-th); x.scale(s, -s); x.globalAlpha = 0.85; box(0, -P.CH / 2, d.col); x.restore(); }
  if (SH.cap) { shShipTip(SH.cap === 1 ? 'Судно опрокинулось. Нажмите «Отменить».' : 'Судно затонуло. Нажмите «Отменить».'); return; }
  // точки G, B, M и пара сил
  const S = shStab(); if (S.sink) return;
  const sub = shSub(th, z0), G = shToW(M.Gu, M.Gv, th, z0), Mc = shToW(0, S.KM, th, z0), Bp = [sub.x, sub.y];
  const pt = (p, col, t, dx) => { x.beginPath(); x.arc(X(p[0]), Y(p[1]), 6, 0, 7); x.fillStyle = col; x.fill(); x.strokeStyle = '#fff'; x.lineWidth = 2; x.stroke(); x.font = '800 14px "Golos UI", sans-serif'; x.textAlign = 'left'; x.fillStyle = col; x.fillText(t, X(p[0]) + (dx || 10), Y(p[1]) - 8); };
  const Lf = Math.min(4.5 * s, H * 0.16);
  x.save(); x.setLineDash([4, 4]); x.strokeStyle = C.mute; x.lineWidth = 1; const cl0 = shToW(0, -1, th, z0), cl1 = shToW(0, P.DK + P.CH * 5.6, th, z0); x.beginPath(); x.moveTo(X(cl0[0]), Y(cl0[1])); x.lineTo(X(cl1[0]), Y(cl1[1])); x.stroke(); x.restore();
  shArrow(x, X(G[0]), Y(G[1]), X(G[0]), Y(G[1]) + Lf, C.acc, '', C);
  shArrow(x, X(Bp[0]), Y(Bp[1]), X(Bp[0]), Y(Bp[1]) - Lf, C.cold, '', C);
  if (Math.abs(Bp[0] - G[0]) * s > 4) { x.strokeStyle = C.ok; x.lineWidth = 2.5; x.beginPath(); x.moveTo(X(G[0]), Y(G[1])); x.lineTo(X(Bp[0]), Y(G[1])); x.stroke(); x.font = '700 12px "Golos UI", sans-serif'; x.fillStyle = C.ok; x.textAlign = 'center'; x.fillText('плечо GZ = ' + shN(Math.abs(Bp[0] - G[0]), 2) + ' м', X((G[0] + Bp[0]) / 2), Y(G[1]) - 8); }
  pt(Mc, C.ok, 'M'); pt(G, C.acc, 'G'); pt(Bp, C.cold, 'B');
  // грузовая марка на борту (врезка)
  shLoadMark(x, W, H, C, S);
  shShipTip(SH.drag && SH.drag.k === 'box' ? 'Отпустите контейнер над другим штабелем в трюме или на палубе.' : S.GM < 0 ? 'Центр тяжести G выше метацентра M: пара сил не выпрямляет, а валит судно.' : Math.abs(th) > 0.01 ? 'Вес в G и сила Архимеда в B образуют пару сил - она возвращает судно к ровному килю.' : 'Щёлкните над штабелем - поставить контейнер, по контейнеру - снять; верхний можно перетащить.');
}
function shShipTip(t) { const tp = document.getElementById('sh-tip'); if (tp && tp.textContent !== t) tp.textContent = t; }
function shLoadMark(x, W, H, C, S) {
  const w = 150, h = 130, x0 = 14, y0 = H - h - 14, sc = 15, wl = y0 + h * 0.66;   // sc - пикселей на метр осадки
  x.fillStyle = C.dark ? '#1C2638' : '#2B3A55'; x.strokeStyle = C.line; x.lineWidth = 1; x.beginPath(); x.roundRect ? x.roundRect(x0, y0, w, h, 10) : x.rect(x0, y0, w, h); x.fill();
  const yT = t => wl - (t - S.T) * sc;   // глубина t по марке
  x.save(); x.beginPath(); x.rect(x0, y0, w, h); x.clip();
  x.fillStyle = 'rgba(46,134,171,.75)'; x.fillRect(x0, wl, w, h); x.strokeStyle = 'rgba(255,255,255,.7)'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(x0, wl); x.lineTo(x0 + w, wl); x.stroke();
  x.strokeStyle = '#F5F5F5'; x.fillStyle = '#F5F5F5'; x.lineWidth = 2; const dc = x0 + 46, dy = yT(SHP.TS);
  x.beginPath(); x.arc(dc, dy, 16, 0, 7); x.stroke(); x.beginPath(); x.moveTo(dc - 24, dy); x.lineTo(dc + 24, dy); x.stroke();
  x.font = '700 10px "Golos UI", sans-serif'; x.textAlign = 'center'; x.fillText('Р', dc - 9, dy - 4); x.fillText('Р', dc + 9, dy - 4);
  x.beginPath(); x.moveTo(dc + 34, dy - 26); x.lineTo(dc + 34, dy + 12); x.stroke();
  [['П', SHP.TF, -8], ['Л', SHP.TS, 4]].forEach(([t, d, o]) => { const yy = yT(d); x.beginPath(); x.moveTo(dc + 34, yy); x.lineTo(dc + 62, yy); x.stroke(); x.textAlign = 'left'; x.fillText(t, dc + 66, Math.round(yy) + o + 3); });   // подписи разведены: метки П и Л отстоят всего на 15 см
  const yd = yT(SHP.D); x.fillStyle = C.dark ? '#59626F' : '#6B7686'; x.fillRect(x0, yd - 3, w, 4);
  x.restore();
  x.font = '700 11px "Golos UI", sans-serif'; x.fillStyle = C.tx; x.textAlign = 'left'; x.fillText('Грузовая марка на борту', x0, y0 - 6);
  x.font = '600 10.5px "Golos UI", sans-serif'; x.fillStyle = '#fff'; x.textAlign = 'right'; x.fillText('осадка ' + shN(S.T, 2) + ' м', x0 + w - 8, y0 + h - 9);
}

/* ---------- управление ---------- */
function shSet(k, v) {
  if (k === 'mode') { SH.mode = v; render(); return; }
  if (k === 'mat' || k === 'liq') { SH[k] = v; shArchReset(); }
  if (k === 'a') { SH.a = v / 100; shArchReset(); const b = document.getElementById('sh-av'); if (b) b.textContent = v + ' см'; }
  if (k === 'dyn') { SH.dyn = v === '1'; shArchReset(); }
  if (k === 'water') { shPush(); SH.water = v; }
  if (k === 'bl' || k === 'br') { if (!SH._bal) { shPush(); SH._bal = 1; } SH[k] = v / 100; const b = document.getElementById('sh-' + k + 'v'); if (b) b.textContent = Math.round(SH[k] * SHP.BAL) + ' т'; }
  if (k === 'tier') { if (SH.cap) return toast('Сначала нажмите «Отменить»'); shPush(); const arr = v === 'h' ? SH.hold : SH.deck, max = v === 'h' ? SHP.NH : SHP.ND, lvl = Math.min(...arr); if (lvl >= max) { SH.undo.pop(); return toast(v === 'h' ? 'Трюм заполнен' : 'На палубе уже 5 ярусов'); } for (let c = 0; c < 7; c++) if (arr[c] === lvl) arr[c]++; }
  if (k === 'clear') { shPush(); SH.hold = [0, 0, 0, 0, 0, 0, 0]; SH.deck = [0, 0, 0, 0, 0, 0, 0]; SH.cap = 0; SH.fall = []; SH.th = 0; SH.om = 0; }
  if (k === 'undo') { const s = SH.undo.pop(); if (!s) return toast('Отменять нечего'); shRestore(s); const p = document.getElementById('sh-side'); if (p) p.innerHTML = shPanelShip(); }
  document.querySelectorAll('[data-sh="' + k + '"]').forEach(b => { if (b.tagName === 'BUTTON' && b.dataset.v != null && ['mat', 'liq', 'dyn', 'water'].includes(k)) b.classList.toggle('on', b.dataset.v === String(v)); });
  if (SH.mode === 'arch') { const e = document.getElementById('sh-res'); if (e) e.innerHTML = shResArch(); }
}
function shArchReset() { SH.v = 0; SH.y = shFloatY(); SH.yh = Math.min(SH.yhMax || 0.7, Math.max(SHA.H0 + 0.08 + SH.a + SH_STR + 0.08, 0.55)); if (!SH.dyn) { SH.y = Math.max(SH.y, 0); } }
function shEvents() {
  document.addEventListener('input', e => { const i = e.target.closest('input[data-sh]'); if (i && PAGE === 'ship') shSet(i.dataset.sh, +i.value); });
  document.addEventListener('change', e => { const i = e.target.closest('input[data-sh]'); if (i && (i.dataset.sh === 'bl' || i.dataset.sh === 'br')) SH._bal = 0; });
  document.addEventListener('click', e => { const b = e.target.closest('button[data-sh]'); if (!b || PAGE !== 'ship') return; shSet(b.dataset.sh, b.dataset.v); });
}
// мышь: координаты судна под курсором
function shPick(p) {
  const G = SH.geo; if (!G) return null; const wx = (p[0] - G.cx) / G.s, wy = (G.wy - p[1]) / G.s, c0 = Math.cos(-SH.th), s0 = Math.sin(-SH.th), yy = wy - SH.z0;
  const u = wx * c0 - yy * s0, v = wx * s0 + yy * c0, c = Math.round(u / SHP.CW + 3);
  if (c < 0 || c > 6 || Math.abs(u - shColU(c)) > SHP.CW / 2) return { u, v, c: -1 };
  if (v >= SHP.IB && v < SHP.IB + SHP.CH * SHP.NH) return { u, v, c, z: 'h', t: Math.floor((v - SHP.IB) / SHP.CH) };
  if (v >= SHP.DK && v < SHP.DK + SHP.CH * (SHP.ND + 0.6)) return { u, v, c, z: 'd', t: Math.min(SHP.ND, Math.floor((v - SHP.DK) / SHP.CH)) };
  return { u, v, c: -1 };
}
function shMount() {
  const cv = document.getElementById('sh-cv'); if (!cv || cv.dataset.on) return; cv.dataset.on = '1';
  if (!SH.on) { SH.on = 1; shEvents(); }
  if (SH.y == null) shArchReset();
  const pos = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  cv.addEventListener('pointerdown', e => {
    const p = pos(e), G = SH.geo; if (!G) return;
    if (SH.mode === 'arch') {
      if (SH.dyn) { const d = G.dyn; if (d && Math.abs(p[0] - d.x) < 40 && p[1] > d.y0 - 10 && p[1] < G.Y(shArchState().y)) { SH.drag = { k: 'dyn', dy: p[1] - G.Y(SH.yh) }; cv.setPointerCapture(e.pointerId); } return; }
      const st = shArchState(), bx = G.X(-SH.a / 2), bt = G.Y(st.y + SH.a); if (p[0] > bx - 6 && p[0] < bx + SH.a * G.s + 6 && p[1] > bt - 6 && p[1] < bt + SH.a * G.s + 6) { SH.drag = 'body'; SH._dy = p[1] - G.Y(st.y); SH._py = SH.y; cv.setPointerCapture(e.pointerId); }
      return;
    }
    if (SH.cap) return; const k = shPick(p); if (!k || k.c < 0) return;
    const arr = k.z === 'h' ? SH.hold : SH.deck;
    SH.drag = { k: 'box', c: k.c, z: k.z, t: k.t, on: k.t < arr[k.c], top: k.t === arr[k.c] - 1, x0: p[0], y0: p[1], px: p[0], py: p[1], moved: false, col: shCol(k.z, k.c, arr[k.c] - 1) };
    cv.setPointerCapture(e.pointerId);
  });
  cv.addEventListener('pointermove', e => {
    const p = pos(e), G = SH.geo; if (!G) return;
    if (!SH.drag) { if (SH.mode === 'ship') { const k = shPick(p); cv.style.cursor = k && k.c >= 0 ? 'pointer' : ''; } else cv.style.cursor = SH.dyn ? 'ns-resize' : 'grab'; return; }
    if (SH.drag === 'body') { const ny = Math.max(0, Math.min(SH.yMax || SHA.H + 0.25, (G.by - (p[1] - SH._dy)) / G.s)); SH.v = (ny - SH.y) / 0.016; SH.y = ny; return; }
    if (SH.drag.k === 'dyn') { SH.yh = Math.max(SH.a + SH_STR + 0.02, Math.min(SH.yhMax || SHA.H + 0.45, (G.by - (p[1] - SH.drag.dy)) / G.s)); return; }
    const d = SH.drag; d.px = p[0]; d.py = p[1]; if (Math.hypot(p[0] - d.x0, p[1] - d.y0) > 6 && d.top) d.moved = true;
  });
  const up = e => {
    const d = SH.drag; SH.drag = null; if (!d || d === 'body' || d.k === 'dyn') { if (d === 'body') SH.v = Math.max(-3, Math.min(3, SH.v)); return; }
    const src = d.z === 'h' ? SH.hold : SH.deck;
    if (d.moved) {
      const k = shPick(pos(e)); if (!k || k.c < 0 || (k.c === d.c && k.z === d.z)) return;
      const dst = k.z === 'h' ? SH.hold : SH.deck, max = k.z === 'h' ? SHP.NH : SHP.ND;
      if (dst[k.c] >= max) return toast(k.z === 'h' ? 'Этот штабель трюма полон' : 'Выше 5 ярусов на палубе ставить нельзя');
      shPush(); src[d.c]--; dst[k.c]++; return;
    }
    const max = d.z === 'h' ? SHP.NH : SHP.ND;
    if (d.on) { shPush(); src[d.c]--; }
    else if (src[d.c] < max) { shPush(); src[d.c]++; }
  };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', () => { SH.drag = null; });
  SH.last = 0; SH.raf = requestAnimationFrame(shDraw);
}
