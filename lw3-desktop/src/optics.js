/* =====================================================================
   Оптическая скамья: свободные опыты с тонкой линзой (не задание - ничего не проверяется и не записывается).
   «Ход лучей» - схема с тремя главными лучами; «Скамья» - приборы на рельсе с линейкой, изображение ловится на экран.
   Обозначения школьные: F - фокусное расстояние (у рассеивающей < 0), d - до предмета, f - до изображения,
   1/F = 1/d + 1/f, Γ = f/d. Приборы - картинки assets/optics (рейтер, стержень, оправа), стекло линзы, лучи,
   рельс и изображение на экране рисуются кодом.
   ===================================================================== */
const OP = { mode: 'ray', lens: 1, F: 12, d: 30, h: 5, obj: 'arrow', L: 52, S: 82, drag: null, hover: '', ro: null, raf: 0 };
// замеры картинок (точки в пикселях файла): x - ось стержня, rider - высота рейтера, ось линзы - на высоте OPA от низа
const OPM = { lamp: { w: 257, h: 345, x: 125.5, disc: [193.5, 89.5, 39.5, 59.5], rider: 80 }, holder: { w: 191, h: 363, x: 95.5, cx: 99.2, cy: 104.8, ra: 40, rb: 85.6, rider: 81 },
  screen: { w: 208, h: 356, x: 94, plate: [[16, 26], [185, 7], [198, 187], [25, 202]], rider: 81 }, stop: { w: 204, h: 192, x: 102 },
  candle: { w: 199, h: 354, x: 96.5, rider: 73 }, lighthouse: { w: 199, h: 354, x: 99.5, rider: 74 }, boat: { w: 212, h: 354, x: 104.5, rider: 73 } };
const OPA = 257;
const OP_OBJ = [['arrow', 'Стрелка'], ['candle', 'Свеча'], ['lighthouse', 'Маяк'], ['boat', 'Кораблик']];
const OP_IMG = {};
function opImg(n) {
  if (!OP_IMG[n]) { const im = new Image(); im.onload = () => opDraw(); im.src = 'img/optics/' + n + '.webp'; OP_IMG[n] = im; }
  return OP_IMG[n].complete && OP_IMG[n].naturalWidth ? OP_IMG[n] : null;
}
const opN = (v, k = 1) => { const m = Math.pow(10, k), r = Math.round(v * m) / m; return (Object.is(r, -0) ? 0 : r).toString().replace('.', ',').replace('-', '−'); };
// расчёт по формуле тонкой линзы
function opCalc() {
  const F = OP.lens * OP.F, d = OP.d;
  if (Math.abs(d - F) < 0.05) return { F, d, inf: true };
  const f = d * F / (d - F), G = f / d;
  return { F, d, f, G, H: -OP.h * G, real: f > 0 };
}
function opKind(c) {
  if (c.inf) return ['Изображения нет', 'лучи после линзы идут параллельно - «изображение в бесконечности»'];
  const g = Math.abs(c.G);
  return [c.real ? 'Действительное' : 'Мнимое', c.real ? 'перевёрнутое' : 'прямое', g > 1.02 ? 'увеличенное' : g < 0.98 ? 'уменьшенное' : 'в натуральную величину'];
}

/* ---------- страница ---------- */
function pgOptics() {
  const tabs = `<div class="fz-seg op-tabs">${[['ray', 'Ход лучей'], ['bench', 'Скамья']].map(([k, t]) => `<button data-op="mode" data-v="${k}" class="${OP.mode === k ? 'on' : ''}">${t}</button>`).join('')}</div>`;
  return pgHead('Оптическая скамья', 'Тонкая линза: ход лучей и изображение. Свободные опыты - двигайте предмет, линзу и экран.', simGuideBtn('optics') + tabs) +
    `<div class="op ${OP.mode}">
      <section class="fz-tile op-stage"><canvas id="op-cv" aria-label="Оптическая скамья"></canvas><div class="op-tip" id="op-tip"></div></section>
      <aside class="fz-tile op-side">${opPanel()}</aside>
    </div>`;
}
function opPanel() {
  const sl = (k, t, a, b, st, v, u) => `<label class="op-s"><span>${t}</span><input type="range" min="${a}" max="${b}" step="${st}" value="${v}" data-op="${k}"><b data-opv="${k}">${opN(v)} ${u}</b></label>`;
  const pre = [['3', 'd > 2F'], ['2', 'd = 2F'], ['1.5', 'F < d < 2F'], ['1', 'd = F'], ['0.5', 'd < F']];
  return `<div class="op-g"><div class="fz-seg">${[[1, 'Собирающая'], [-1, 'Рассеивающая']].map(([v, t]) => `<button data-op="lens" data-v="${v}" class="${OP.lens === v ? 'on' : ''}">${t}</button>`).join('')}</div></div>
    ${sl('F', 'Фокусное расстояние |<i class="m">F</i>|', 5, 25, 0.5, OP.F, 'см')}
    ${sl('d', 'До предмета <i class="m">d</i>', 2, 45, 0.5, OP.d, 'см')}
    <div class="op-hs">${sl('h', 'Высота предмета <i class="m">h</i>', 1, 9, 0.5, OP.h, 'см')}</div>
    <div class="op-g"><span class="op-l">Предмет</span><div class="op-objs">${OP_OBJ.map(([k, t]) => `<button data-op="obj" data-v="${k}" class="${OP.obj === k ? 'on' : ''}" title="${t}"><img src="img/optics/${k === 'arrow' ? 'lamp' : k}.webp" alt=""><span>${t}</span></button>`).join('')}</div></div>
    <div class="op-g op-pre"><span class="op-l">Поставить предмет</span><div>${pre.map(([v, t]) => `<button data-op="pre" data-v="${v}">${t}</button>`).join('')}</div></div>
    <div class="op-res" id="op-res">${opRes()}</div>`;
}
function opRes() {
  const c = opCalc(), k = opKind(c), D = 100 / c.F;
  const row = (t, v) => `<div><span>${t}</span><b>${v}</b></div>`;
  let s = `<div class="op-kind">${k.map((x, i) => `<i class="${i ? '' : c.inf ? 'no' : c.real ? 're' : 'vi'}">${x}</i>`).join('')}</div><div class="op-nums">` +
    row('Фокус <i class="m">F</i>', opN(c.F) + ' см') + row('Сила <i class="m">D</i>', opN(D) + ' дптр') + row('Предмет <i class="m">d</i>', opN(c.d) + ' см') +
    (c.inf ? row('Изображение <i class="m">f</i>', '∞') : row('Изображение <i class="m">f</i>', opN(c.f) + ' см') + row('Увеличение <i class="m">Γ</i>', opN(Math.abs(c.G), 2)) + row('Высота <i class="m">H</i>', opN(Math.abs(c.H)) + ' см'));
  s += `</div><p class="op-f"><i class="m">1/F = 1/d + 1/f</i>${c.F < 0 ? ' · у рассеивающей <i class="m">F</i> < 0' : ''}${!c.inf && !c.real ? ' · мнимое: <i class="m">f</i> < 0' : ''}</p>`;
  if (OP.mode === 'bench') { const sc = opScreen(c); s += `<p class="op-scr ${sc.cls}">${ic(sc.cls === 'ok' ? 'check' : 'info')}<span>${sc.t}</span></p>`; }
  return s;
}
// что видно на экране скамьи
function opScreen(c) {
  const s = OP.S - OP.L, D = 2 * OPM.holder.rb * 0.8 / 8;   // экран от линзы (см); апертура - условно
  if (c.inf) return { s, blur: 99, cls: '', t: `Экран в ${opN(s)} см от линзы. Предмет в фокусе: на экране только ровное пятно света.` };
  if (!c.real) return { s, blur: 99, cls: '', t: `Изображение мнимое (${opN(-c.f)} см перед линзой со стороны предмета) - на экране его не получить, только пятно света. Его видно, если смотреть в линзу.` };
  const b = D * Math.abs(s - c.f) / c.f;
  if (b < 0.12) return { s, blur: b, cls: 'ok', t: `Резкое изображение! Экран в ${opN(s)} см от линзы.` };
  return { s, blur: b, cls: '', t: `Экран в ${opN(s)} см от линзы - изображение размыто. Двигайте экран, пока оно не станет резким.` };
}

/* ---------- рисование ---------- */
function opCss() { const st = getComputedStyle(document.documentElement), g = k => st.getPropertyValue(k).trim(); return { tx: g('--tx'), mute: g('--mute'), line: g('--line'), acc: g('--hot'), cold: g('--cold'), ok: g('--ok'), panel: g('--sim-panel') || g('--panel'), panel2: g('--sim-panel2') || g('--panel2'), vio: '#9B7BFF', dark: document.documentElement.dataset.theme !== 'light' }; }
function opCanvas() {
  const cv = document.getElementById('op-cv'); if (!cv) return null;
  const r = cv.getBoundingClientRect(), dpr = window.devicePixelRatio || 1, W = Math.max(10, Math.round(r.width)), H = Math.max(10, Math.round(r.height));
  if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
  const x = cv.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, W, H); return { cv, x, W, H };
}
function opDraw() {
  cancelAnimationFrame(OP.raf); OP.raf = requestAnimationFrame(() => { const g = opCanvas(); if (!g) return; const C = opCss(); if (OP.mode === 'bench') opBench(g, C); else opRays(g, C); });
}
// фигура предмета: часть картинки над рейтером
function opFig(n) { const m = OPM[n]; return { sx: 0, sy: 0, sw: m.w, sh: m.h - m.rider }; }
function opDash(x, on) { x.setLineDash(on ? [7, 6] : []); }
function opLine(x, a, b, col, w, dash) { x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(b[0], b[1]); x.strokeStyle = col; x.lineWidth = w; opDash(x, dash); x.stroke(); opDash(x, false); }
// стекло линзы: толщина зависит от F (короткофокусная - толще)
function opGlass(x, cx, cy, hh, conv, F, C, scale) {
  const t = Math.max(3, Math.min(hh * 0.42, 140 / F)) * scale, e = 2.2 * scale;
  x.beginPath();
  if (conv) { x.moveTo(cx, cy - hh); x.quadraticCurveTo(cx + t * 2, cy, cx, cy + hh); x.quadraticCurveTo(cx - t * 2, cy, cx, cy - hh); }
  else { const w = t * 0.9 + e; x.moveTo(cx - w, cy - hh); x.lineTo(cx + w, cy - hh); x.quadraticCurveTo(cx + e - w * 0.9, cy, cx + w, cy + hh); x.lineTo(cx - w, cy + hh); x.quadraticCurveTo(cx - e + w * 0.9, cy, cx - w, cy - hh); }
  x.closePath();
  const gr = x.createLinearGradient(cx - t, 0, cx + t, 0); gr.addColorStop(0, 'rgba(150,200,255,.30)'); gr.addColorStop(.5, 'rgba(210,235,255,.55)'); gr.addColorStop(1, 'rgba(120,180,240,.30)');
  x.fillStyle = gr; x.fill(); x.strokeStyle = C.dark ? 'rgba(170,210,255,.9)' : 'rgba(40,110,190,.85)'; x.lineWidth = 1.4; x.stroke();
}
function opArrow(x, px, y0, y1, col, w, dash) {
  opLine(x, [px, y0], [px, y1], col, w, dash); const s = Math.sign(y1 - y0) || -1;
  x.beginPath(); x.moveTo(px, y1); x.lineTo(px - 6, y1 - s * 10); x.lineTo(px + 6, y1 - s * 10); x.closePath(); x.fillStyle = col; x.globalAlpha = dash ? 0.7 : 1; x.fill(); x.globalAlpha = 1;
}
// картинка предмета (или его изображение): ноги на оси, высота hp пикселей (< 0 - перевёрнута)
function opSprite(x, n, px, ay, hp, alpha) {
  const im = opImg(n); if (!im || !hp) return; const f = opFig(n), m = OPM[n], k = Math.abs(hp) / f.sh, w = f.sw * k;
  x.save(); x.globalAlpha = alpha; x.translate(px, ay); if (hp < 0) x.scale(1, -1);
  x.drawImage(im, f.sx, f.sy, f.sw, f.sh, -m.x * k, -Math.abs(hp), w, Math.abs(hp)); x.restore();
}

/* «Ход лучей»: линза в центре, окно ±50 см */
function opRays(g, C) {
  const { x, W, H } = g, c = opCalc(), pad = 26, k = (W - 2 * pad) / 100, X = v => W / 2 + v * k, ay = H * 0.53, ky = Math.min(H * 0.42 / 11, 3.2 * k), Y = v => ay - v * ky;
  OP.geo = { k, ky, X, Y, ay };   // по высоте масштаб крупнее, как на рисунках в учебнике: прямые остаются прямыми
  // сетка и ось
  x.fillStyle = C.mute; x.font = '600 11px "Golos UI", sans-serif'; x.textAlign = 'center';
  for (let v = -50; v <= 50; v += 5) { x.globalAlpha = v % 10 ? 0.25 : 0.5; x.fillRect(X(v) - 0.5, ay - (v % 10 ? 3 : 5), 1, v % 10 ? 6 : 10); if (!(v % 10) && v) x.fillText(Math.abs(v), X(v), ay + 20); }
  x.globalAlpha = 1; opLine(x, [pad - 10, ay], [W - pad + 10, ay], C.line, 1, true);
  x.fillText('см', W - pad, ay + 34);
  // фокусы
  const F = c.F, Fa = Math.abs(F);
  [[-Fa, 'F'], [Fa, 'F′'], [-2 * Fa, '2F'], [2 * Fa, '2F′']].forEach(([v, t]) => { if (Math.abs(v) > 50) return; x.beginPath(); x.arc(X(v), ay, t.length > 2 || t[0] === '2' ? 3.5 : 5, 0, 7); x.fillStyle = t[0] === '2' ? C.mute : C.vio; x.fill();
    x.fillStyle = t[0] === '2' ? C.mute : C.vio; x.font = '700 13px "Golos UI", sans-serif'; x.fillText(t, X(v), ay - 12); });
  // линза
  const lh = Math.min(H * 0.46, 11.5 * ky); opGlass(x, X(0), ay, lh, OP.lens > 0, Fa, C, 1);
  opLine(x, [X(0), ay - lh - 6], [X(0), ay + lh + 6], C.line, 1, false);
  const T = [-c.d, OP.h];
  // лучи: падающий - от верхней точки предмета к линзе; после линзы все идут через изображение (или от него - мнимое)
  const y3 = Math.abs(c.d - F) < 0.05 ? null : -OP.h * F / (c.d - F);
  const rays = [[OP.h, C.acc], [0, C.cold], [y3, C.ok]];
  const YM = H / ky;
  const edge = (P, dx, dy) => { const t = Math.min(dx > 0 ? (55 - P[0]) / dx : dx < 0 ? (-55 - P[0]) / dx : 1e9, dy > 0 ? (YM - P[1]) / dy : dy < 0 ? (-YM - P[1]) / dy : 1e9); return [P[0] + dx * t, P[1] + dy * t]; };
  const Px = p => [X(p[0]), Y(p[1])];
  rays.forEach(([yl, col]) => {
    if (yl == null || Math.abs(yl) > YM) return;
    const P = [0, yl]; opLine(x, Px(T), Px(P), col, 2, false);
    let dx, dy;
    if (c.inf) { dx = 1; dy = -OP.h / c.d; }
    else if (c.real) { dx = c.f; dy = c.H - yl; }
    else { dx = -c.f; dy = yl - c.H; opLine(x, Px(P), Px([c.f, c.H]), col, 1.3, true); }
    opLine(x, Px(P), Px(edge(P, dx, dy)), col, 2, false);
  });
  // изображение
  if (!c.inf && Math.abs(c.f) <= 52 && Math.abs(c.H) * ky < H * 0.5) {
    if (OP.obj === 'arrow') opArrow(x, X(c.f), ay, Y(c.H), c.real ? C.acc : C.acc, c.real ? 3 : 2, !c.real);
    else opSprite(x, OP.obj, X(c.f), ay, c.H * ky, c.real ? 0.95 : 0.35);
  }
  // предмет
  if (OP.obj === 'arrow') opArrow(x, X(T[0]), ay, Y(T[1]), C.acc, 3, false); else opSprite(x, OP.obj, X(T[0]), ay, OP.h * ky, 1);
  // подсказка
  const tip = c.inf ? 'Предмет в фокусе: лучи после линзы параллельны, изображения нет.' : Math.abs(c.f) > 52 ? 'Изображение за краем окна - ' + opN(Math.abs(c.f)) + ' см ' + (c.real ? 'за линзой.' : 'перед линзой.') : c.real ? 'Сплошные лучи сходятся - изображение действительное.' : 'Лучи расходятся; пунктир - их продолжения назад: изображение мнимое.';
  const tp = document.getElementById('op-tip'); if (tp) tp.textContent = tip + ' Перетаскивайте предмет, его верх и фокус F.';
}

/* «Скамья»: рельс 0-100 см, приборы - картинки, изображение на экране - картинка предмета, перевёрнутая и размытая */
function opBench(g, C) {
  const { x, W, H } = g, c = opCalc(), pad = 40, k = (W - 2 * pad) / 100, X = v => pad + v * k, railY = H * 0.74, sc = Math.min(H * 0.5 / OPM.holder.h, k * 13 / OPM.holder.w);   // ширина оправы - около 13 см рельса
  OP.geo = { k, X, sc, railY };
  const axisY = railY - OPA * sc, objX = OP.L - OP.d;
  // рельс с линейкой
  const rg = x.createLinearGradient(0, railY, 0, railY + 26); rg.addColorStop(0, C.dark ? '#59626F' : '#8B95A3'); rg.addColorStop(.45, C.dark ? '#3A414B' : '#6B7482'); rg.addColorStop(1, C.dark ? '#262B32' : '#4D5562');
  x.fillStyle = rg; x.beginPath(); x.roundRect ? x.roundRect(X(-3), railY, X(103) - X(-3), 24, 5) : x.rect(X(-3), railY, X(103) - X(-3), 24); x.fill();
  x.fillStyle = C.dark ? '#D9DDE3' : '#F4F5F7'; x.fillRect(X(0) - 4, railY + 4, X(100) - X(0) + 8, 12);
  x.fillStyle = '#2A2F37'; x.font = '700 9px "Golos UI", sans-serif'; x.textAlign = 'center';
  for (let v = 0; v <= 100; v++) { const big = !(v % 10), mid = !(v % 5); x.fillRect(X(v) - 0.5, railY + 4, 1, big ? 7 : mid ? 5 : 3); if (big && k * 10 > 26) x.fillText(v, X(v), railY + 15.5); }
  const stop = opImg('stop'); if (stop) { const s2 = sc * 0.7, w = OPM.stop.w * s2, h = OPM.stop.h * s2; x.drawImage(stop, X(-3) - w * 0.35, railY - h + 4, w, h); x.save(); x.translate(X(103) + w * 0.35, 0); x.scale(-1, 1); x.drawImage(stop, 0, railY - h + 4, w, h); x.restore(); }
  const put = (n, px) => { const im = opImg(n), m = OPM[n]; if (im) x.drawImage(im, px - m.x * sc, railY - m.h * sc + 2, m.w * sc, m.h * sc); };
  // световой пучок: от предмета к линзе, после линзы - к точке изображения (до экрана)
  const ap = OPM.holder.rb * 0.8 * sc, Lx = X(OP.L), Sx = X(OP.S), Ox = X(objX), src = [Ox + (OP.obj === 'arrow' ? (OPM.lamp.disc[0] - OPM.lamp.x) * sc : 0), axisY];
  x.save(); x.globalCompositeOperation = C.dark ? 'lighter' : 'source-over';
  const beam = (pts, a) => { x.beginPath(); pts.forEach((p, i) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.closePath(); const gr = x.createLinearGradient(pts[0][0], 0, pts[2][0], 0); gr.addColorStop(0, `rgba(255,196,110,${a})`); gr.addColorStop(1, `rgba(255,196,110,${a * 0.6})`); x.fillStyle = gr; x.fill(); };
  beam([src, [Lx, axisY - ap], [Lx, axisY + ap]], C.dark ? 0.10 : 0.16);
  const s = OP.S - OP.L, endX = OP.S > OP.L ? Sx : W - pad;
  const hit = yEdge => { const P = [OP.L, yEdge / k]; let dx, dy; if (c.inf) { dx = 1; dy = 0; } else if (c.real) { dx = c.f; dy = -P[1]; } else { dx = -c.f; dy = P[1]; } const t = ((endX - Lx) / k) / dx; return [endX, axisY - (P[1] + dy * t) * k]; };
  beam([[Lx, axisY - ap], hit(ap), hit(-ap), [Lx, axisY + ap]], C.dark ? 0.09 : 0.14);
  x.restore();
  // мнимое изображение - бледный «призрак» со стороны предмета (его видно, если смотреть в линзу)
  if (!c.inf && !c.real && OP.obj !== 'arrow' && OP.L + c.f > -2) { const m = OPM[OP.obj], hp = (m.h - m.rider) * sc * Math.abs(c.G); opSprite(x, OP.obj, X(OP.L + c.f), railY - m.rider * sc + 2, hp, 0.22); }
  // приборы
  if (OP.obj === 'arrow') put('lamp', Ox); else put(OP.obj, Ox);
  put('holder', Lx);
  const hm = OPM.holder; opGlass(x, Lx + (hm.cx - hm.x) * sc, railY - (hm.h - hm.cy) * sc + 2, hm.rb * sc * 0.97, OP.lens > 0, OP.F, C, sc * 1.6);
  put('screen', Sx);
  // изображение на экране
  const sm = OPM.screen, pl = sm.plate.map(([a, b]) => [Sx - sm.x * sc + a * sc, railY - sm.h * sc + 2 + b * sc]);
  const sr = opScreen(c);
  x.save(); x.beginPath(); pl.forEach((p, i) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.closePath(); x.clip();
  if (s > 0.5) {
    const blurPx = Math.min(40, sr.blur * k), mS = -s / OP.d;   // увеличение в плоскости экрана (главный луч через центр)
    const spot = Math.min(1, 6 / (2 + blurPx));
    if (c.real && blurPx < 38) {
      x.filter = blurPx > 0.6 ? `blur(${blurPx.toFixed(1)}px)` : 'none';
      x.globalAlpha = 0.25 + 0.75 * spot;
      if (OP.obj === 'arrow') {   // светлый круг с тёмной стрелкой, перевёрнутый
        const d0 = OPM.lamp.disc, r = d0[3] * sc * Math.abs(mS), cy = axisY;
        x.fillStyle = 'rgba(255,214,140,.95)'; x.beginPath(); x.ellipse(Sx, cy, r * 0.7, r, 0, 0, 7); x.fill();
        x.fillStyle = '#2A2016'; const a = r * 0.75; x.beginPath(); x.moveTo(Sx, cy + a); x.lineTo(Sx - a * 0.32, cy + a * 0.45); x.lineTo(Sx - a * 0.12, cy + a * 0.45); x.lineTo(Sx - a * 0.12, cy - a * 0.8); x.lineTo(Sx + a * 0.12, cy - a * 0.8); x.lineTo(Sx + a * 0.12, cy + a * 0.45); x.lineTo(Sx + a * 0.32, cy + a * 0.45); x.closePath(); x.fill();
      } else {
        const m = OPM[OP.obj], f = opFig(OP.obj), im = opImg(OP.obj);
        if (im) { const kk = sc * Math.abs(mS); x.save(); x.translate(Sx, axisY); x.scale(1, -1);   // перевёрнуто: верх предмета - вниз
          x.drawImage(im, f.sx, f.sy, f.sw, f.sh, -m.x * kk, (OPA - m.rider - f.sh) * kk, f.sw * kk, f.sh * kk); x.restore(); }
      }
      x.filter = 'none'; x.globalAlpha = 1;
    }
    // пятно света (всегда немного, при размытии - больше)
    const rad = Math.min(220, 18 + (c.real ? sr.blur : 4) * k * 0.8);
    const gl = x.createRadialGradient(Sx, axisY, 0, Sx, axisY, rad); gl.addColorStop(0, `rgba(255,205,130,${c.real && sr.blur < 0.3 ? 0.10 : 0.35})`); gl.addColorStop(1, 'rgba(255,205,130,0)');
    x.fillStyle = gl; x.fillRect(Sx - rad, axisY - rad, rad * 2, rad * 2);
  }
  x.restore();
  // подписи расстояний
  x.font = '700 12px "Golos UI", sans-serif'; x.textAlign = 'center';
  const tag = (a, b, t, yy) => { if (Math.abs(b - a) < 24) return; opLine(x, [a, yy], [b, yy], C.mute, 1, false); [a, b].forEach(p => opLine(x, [p, yy - 4], [p, yy + 4], C.mute, 1, false)); const tw = x.measureText(t).width + 10; x.fillStyle = C.panel; x.fillRect((a + b) / 2 - tw / 2, yy - 9, tw, 18); x.fillStyle = C.tx; x.fillText(t, (a + b) / 2, yy + 4); };
  tag(Ox, Lx, 'd = ' + opN(OP.d) + ' см', railY + 44); if (s > 0) tag(Lx, Sx, 'до экрана ' + opN(s) + ' см', railY + 44);
  const tp = document.getElementById('op-tip'); if (tp) tp.textContent = 'Перетаскивайте предмет, линзу и экран мышью. ' + (sr.cls === 'ok' ? 'Изображение резкое.' : '');
}

/* ---------- управление ---------- */
function opSet(k, v) {
  if (k === 'F') OP.F = v; else if (k === 'h') OP.h = v;
  else if (k === 'd') { OP.d = v; if (OP.mode === 'bench') { OP.L = Math.max(OP.L, OP.d + 1); if (OP.S < OP.L + 2) OP.S = Math.min(100, OP.L + 2); } }
  OP.d = Math.max(1, Math.min(OP.mode === 'bench' ? OP.L - 1 : 49, OP.d));
  opSync();
}
function opSync() {
  document.querySelectorAll('[data-op][type=range]').forEach(i => { const k = i.dataset.op, v = OP[k]; if (+i.value !== v) i.value = v; const b = document.querySelector(`[data-opv="${k}"]`); if (b) b.textContent = opN(v) + ' см'; });
  const r = document.getElementById('op-res'); if (r) r.innerHTML = opRes();
  opDraw();
}
// ползунки и кнопки - один раз на весь документ (вкладки лежат в шапке, вне страницы)
function opEvents() {
  document.addEventListener('input', e => { const i = e.target.closest('[data-op][type=range]'); if (i && PAGE === 'optics') opSet(i.dataset.op, +i.value); });
  document.addEventListener('click', e => {
    const b = e.target.closest('button[data-op]'); if (!b || PAGE !== 'optics') return; const k = b.dataset.op, v = b.dataset.v;
    if (k === 'mode') { OP.mode = v; render(); return; }
    if (k === 'lens') { OP.lens = +v; b.parentNode.querySelectorAll('button').forEach(z => z.classList.toggle('on', z === b)); }
    if (k === 'obj') { OP.obj = v; b.parentNode.querySelectorAll('button').forEach(z => z.classList.toggle('on', z === b)); }
    if (k === 'pre') { const want = Math.round(OP.F * +v * 2) / 2; if (OP.mode === 'bench') { OP.L = Math.max(OP.L, Math.min(70, want + 3)); } OP.d = want; opSet('d', want); if (OP.mode === 'bench' && OP.lens > 0 && +v > 1) { const c = opCalc(); if (c.real && OP.L + c.f <= 100) OP.S = Math.round((OP.L + c.f) * 2) / 2 + 6; } }
    opSync();
  });
}
function opMount() {
  const cv = document.getElementById('op-cv'); if (!cv || cv.dataset.on) return; cv.dataset.on = '1';
  ['lamp', 'holder', 'screen', 'stop', 'candle', 'lighthouse', 'boat'].forEach(opImg);
  if (OP.ro) OP.ro.disconnect(); OP.ro = new ResizeObserver(() => opDraw()); OP.ro.observe(cv);
  if (!OP.on) { OP.on = 1; opEvents(); }
  const pos = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const pick = p => {
    const G = OP.geo; if (!G) return '';
    if (OP.mode === 'bench') { const c = [['obj', G.X(OP.L - OP.d)], ['lens', G.X(OP.L)], ['screen', G.X(OP.S)]].map(([n, px]) => [n, Math.abs(p[0] - px)]).sort((a, b) => a[1] - b[1])[0];
      return c[1] < 70 * G.sc + 8 && p[1] < G.railY + 30 ? c[0] : ''; }
    const ox = G.X(-OP.d), top = G.Y(OP.h), Fx = [G.X(-OP.F), G.X(OP.F)];
    if (Math.abs(p[0] - ox) < 14 && Math.abs(p[1] - top) < 14) return 'top';
    if (Fx.some(fx => Math.abs(p[0] - fx) < 10 && Math.abs(p[1] - G.ay) < 12)) return 'F';
    if (Math.abs(p[0] - ox) < 16 && p[1] > top - 10 && p[1] < G.ay + 10) return 'obj';
    return '';
  };
  cv.addEventListener('pointerdown', e => { const n = pick(pos(e)); if (!n) return; OP.drag = n; cv.setPointerCapture(e.pointerId); e.preventDefault(); });
  cv.addEventListener('pointermove', e => {
    const p = pos(e), G = OP.geo; if (!G) return;
    if (!OP.drag) { const n = pick(p); cv.style.cursor = n === 'top' ? 'ns-resize' : n ? 'ew-resize' : ''; return; }
    const cm = OP.mode === 'bench' ? (p[0] - G.X(0)) / G.k : (p[0] - G.X(0)) / G.k, r2 = v => Math.round(v * 2) / 2;
    if (OP.mode === 'bench') {
      if (OP.drag === 'obj') OP.d = Math.max(1, Math.min(OP.L - 1, r2(OP.L - Math.max(0, cm))));
      if (OP.drag === 'lens') { const objX = OP.L - OP.d; OP.L = Math.max(objX + 1, Math.min(OP.S - 1, r2(cm))); OP.d = OP.L - objX; }
      if (OP.drag === 'screen') OP.S = Math.max(OP.L + 1, Math.min(100, r2(cm)));
      OP.d = Math.max(1, Math.min(45, OP.d));
    } else {
      if (OP.drag === 'obj') OP.d = Math.max(1, Math.min(49, r2(-cm)));
      if (OP.drag === 'top') OP.h = Math.max(1, Math.min(9, r2((G.ay - p[1]) / G.ky)));
      if (OP.drag === 'F') OP.F = Math.max(5, Math.min(25, r2(Math.abs(cm))));
    }
    opSync();
  });
  const up = () => { OP.drag = null; }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  opDraw();
}
