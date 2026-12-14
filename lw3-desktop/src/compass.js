/* =====================================================================
   Тренажёр «Магнитный компас и девиация» (свободные опыты, без оценок). Всё рисуется кодом.
   «Поле Земли» - разрез Земли с магнитным диполем (ось наклонена на 11°): силовые линии r = L·sin²θ,
     компас на поверхности показывает направление поля и наклонение; справа - склонение в порту и перевод курсов ИК ↔ МК.
   «Девиация» - судно на разных курсах: девиация δ(K) = A + B·sin K + C·cos K + D·sin 2K + E·cos 2K (коэффициенты в градусах).
     B и C дают постоянный магнетизм корпуса (уничтожаются продольными и поперечными магнитами), D - мягкое железо (шары).
     Компасный курс КК = МК − δ, поправка компаса ΔК = d + δ, ИК = КК + ΔК.
   ===================================================================== */
const CP = { mode: 'earth', lat: 45, port: 'sev', dCustom: 0, ik: 60, K: 30, auto: 0, ship: 'new', Bc: 0, Cc: 0, Dc: 0, pts: [],
  cv: 'cp-cv', raf: 0, last: 0, t: 0, on: 0, geo: null, drag: null, uiT: 0, card: 0 };
// склонение - примерно, на 2025 г.; восточное (E) - со знаком «+»
const CP_PORTS = [['sev', 'Севастополь', 7], ['nvr', 'Новороссийск', 8], ['klg', 'Калининград', 7], ['spb', 'Санкт-Петербург', 12], ['mur', 'Мурманск', 17], ['vlk', 'Владивосток', -11], ['own', 'Своё значение', null]];
const CP_SHIPS = { new: ['Новое судно', { A: 0.5, B: 7, C: -5, D: 3, E: 0.5 }], rep: ['После ремонта', { A: -0.5, B: -4, C: 6, D: 2, E: -0.5 }], none: ['Без железа', { A: 0, B: 0, C: 0, D: 0, E: 0 }] };
const CP_TILT = 11;   // наклон магнитной оси к оси вращения, °
const cpRad = d => d * Math.PI / 180, cpDeg = r => r * 180 / Math.PI, cpNorm = a => ((a % 360) + 360) % 360, cpSigned = a => { a = cpNorm(a); return a > 180 ? a - 360 : a; };
const cpD = () => { const p = CP_PORTS.find(q => q[0] === CP.port); return p[2] == null ? CP.dCustom : p[2]; };
const cpDs = v => (v > 0 ? '+' : '') + simN(v, 1) + '°' + (Math.abs(v) < 0.05 ? '' : v > 0 ? ' E' : ' W');
function cpDev(K) { const c = CP_SHIPS[CP.ship][1], k = cpRad(K); return c.A + (c.B - CP.Bc) * Math.sin(k) + (c.C - CP.Cc) * Math.cos(k) + (c.D - CP.Dc) * Math.sin(2 * k) + c.E * Math.cos(2 * k); }
function cpMaxDev() { let m = 0; for (let K = 0; K < 360; K += 5) m = Math.max(m, Math.abs(cpDev(K))); return m; }

/* ---------- страница ---------- */
function pgCompass() {
  return pgHead('Магнитный компас и девиация', CP.mode === 'earth' ? 'Магнитное поле Земли: наклонение, склонение, истинный и магнитный курс' : 'Девиация на разных курсах и её уничтожение магнитами и шарами', simGuideBtn('compass') + simTabs('cp', [['earth', 'Поле Земли'], ['dev', 'Девиация']], CP.mode)) +
    `<div class="op cp cp-${CP.mode}"><section class="fz-tile op-stage"><canvas id="cp-cv" aria-label="Компас"></canvas><div class="op-tip" id="cp-tip"></div></section>
      <aside class="fz-tile op-side" id="cp-side">${cpPanel()}</aside></div>`;
}
function cpPanel() {
  const port = `<div class="op-g"><span class="op-l">Порт (склонение - примерно, 2025 г.)</span><div class="cp-ports">${CP_PORTS.map(([k, t, d]) => `<button data-cp="port" data-v="${k}" class="${CP.port === k ? 'on' : ''}"><b>${t}</b><small>${d == null ? 'ползунок ниже' : cpDs(d)}</small></button>`).join('')}</div></div>
    ${CP.port === 'own' ? simRange('cp', 'dCustom', 'Склонение <i class="m">d</i>', -30, 30, 0.5, CP.dCustom, cpDs(CP.dCustom)) : ''}`;
  if (CP.mode === 'earth') return `${simRange('cp', 'lat', 'Широта компаса', -85, 85, 1, CP.lat, cpLat(CP.lat))}${port}
    ${simRange('cp', 'ik', 'Истинный курс судна ИК', 0, 359, 1, CP.ik, CP.ik + '°')}<div class="op-res" id="cp-res">${cpRes()}</div>`;
  return `<div class="op-g"><span class="op-l">Судно</span>${simSeg('cp', 'ship', Object.keys(CP_SHIPS).map(k => [k, CP_SHIPS[k][0]]), CP.ship)}</div>
    ${simRange('cp', 'K', 'Магнитный курс МК', 0, 359, 1, Math.round(CP.K), Math.round(CP.K) + '°')}
    <button class="btn line" data-cp="circ">${ic('rotate-cw')} Циркуляция: снять девиацию на 8 курсах</button>
    <div class="op-g"><span class="op-l">Уничтожение девиации</span>
    ${simRange('cp', 'Bc', 'Продольные магниты (против <i class="m">B</i>)', -10, 10, 0.5, CP.Bc, simN(CP.Bc, 1) + '°')}
    ${simRange('cp', 'Cc', 'Поперечные магниты (против <i class="m">C</i>)', -10, 10, 0.5, CP.Cc, simN(CP.Cc, 1) + '°')}
    ${simRange('cp', 'Dc', 'Шары мягкого железа (против <i class="m">D</i>)', 0, 6, 0.5, CP.Dc, simN(CP.Dc, 1) + '°')}</div>
    <div class="op-res" id="cp-res">${cpRes()}</div>`;
}
const cpLat = v => v === 0 ? 'экватор' : simN(Math.abs(v), 0) + '° ' + (v > 0 ? 'с. ш.' : 'ю. ш.');
// поле диполя в точке поверхности: угол наклонения (вниз - «+») и магнитная широта
function cpField(lat) {
  const t = cpRad(CP_TILT), p = [Math.cos(cpRad(lat)), Math.sin(cpRad(lat))], m = [Math.sin(t), -Math.cos(t)];   // x - вправо, y - вверх; диполь Земли направлен примерно на юг
  const mr = m[0] * p[0] + m[1] * p[1], B = [3 * mr * p[0] - m[0], 3 * mr * p[1] - m[1]];
  const tan = [-p[1], p[0]], Bt = B[0] * tan[0] + B[1] * tan[1], Br = B[0] * p[0] + B[1] * p[1];   // по касательной (к северу) и по радиусу (вверх)
  return { B, inc: cpDeg(Math.atan2(-Br, Math.abs(Bt))), north: Bt >= 0 };
}
function cpRes() {
  if (CP.mode === 'earth') {
    const f = cpField(CP.lat), d = cpD(), mk = cpNorm(CP.ik - d);
    return `<div class="op-kind"><i class="re">МК = ${simN(mk, 1)}°</i><i class="no">склонение ${cpDs(d)}</i></div>
      <div class="op-nums">${simRow('Наклонение', simN(f.inc, 0) + '° ' + (f.inc > 0.5 ? 'вниз' : f.inc < -0.5 ? 'вверх' : '')) + simRow('Широта', cpLat(CP.lat)) + simRow('Истинный курс ИК', CP.ik + '°') + simRow('Магнитный курс МК', simN(mk, 1) + '°')}</div>
      <p class="op-f"><i class="m">ИК = МК + d</i> · склонение <i class="m">d</i> - угол между истинным и магнитным меридианом: восточное (E) - «+», западное (W) - «−». На магнитном полюсе стрелка встаёт вертикально, у экватора - горизонтально.</p>`;
  }
  const dv = cpDev(CP.K), d = cpD(), kk = cpNorm(CP.K - dv), dk = d + dv, ik = cpNorm(kk + dk), mx = cpMaxDev();
  const st = mx <= 1 ? ['re', 'Девиация уничтожена'] : mx <= 3 ? ['no', 'Остаточная девиация в норме'] : ['vi', 'Девиация велика'];
  return `<div class="op-kind"><i class="${st[0]}">${st[1]}</i><i class="no">наибольшая ${simN(mx, 1)}°</i></div>
    <div class="op-nums">${simRow('Девиация <i class="m">δ</i>', cpDs(dv)) + simRow('Склонение <i class="m">d</i>', cpDs(d)) + simRow('Компасный КК', simN(kk, 1) + '°') + simRow('Поправка ΔК', cpDs(dk)) + simRow('Магнитный МК', simN(CP.K, 0) + '°') + simRow('Истинный ИК', simN(ik, 1) + '°')}</div>
    <table class="cp-tab"><tr><th>МК</th>${[0, 45, 90, 135, 180, 225, 270, 315].map(K => `<th>${K}°</th>`).join('')}</tr><tr><th><i class="m">δ</i></th>${[0, 45, 90, 135, 180, 225, 270, 315].map(K => `<td>${simN(cpDev(K), 1)}</td>`).join('')}</tr></table>
    <p class="op-f"><i class="m">δ = A + B sin K + C cos K + D sin 2K + E cos 2K</i> · <i class="m">КК = МК − δ</i> · <i class="m">ИК = КК + ΔК</i>, <i class="m">ΔК = d + δ</i></p>`;
}

/* ---------- рисование ---------- */
function cpFrame(dt, now, cv) {
  CP.t += dt; const { x, W, H } = simCanvas(cv), C = simCss();
  if (CP.mode === 'earth') cpDrawEarth(x, W, H, C); else { cpCirc(dt); cpDrawDev(x, W, H, C, dt); }
  if (now - CP.uiT > 200) { CP.uiT = now; const e = document.getElementById('cp-res'); if (e) { const h = cpRes(); if (e.innerHTML !== h) e.innerHTML = h; } }
}
const cpTip = t => { const e = document.getElementById('cp-tip'); if (e && e.textContent !== t) e.textContent = t; };
// картушка компаса: 0 - в направлении угла rot (радианы от «вверх» по часовой)
function cpCard(x, cx, cy, r, rot, C, lbl) {
  x.save(); x.translate(cx, cy); x.fillStyle = C.dark ? '#EDE8DA' : '#F7F3E8'; x.strokeStyle = '#B08A4E'; x.lineWidth = Math.max(2, r * 0.06); x.beginPath(); x.arc(0, 0, r, 0, 7); x.fill(); x.stroke();
  x.rotate(rot); x.strokeStyle = '#2B3A55'; x.fillStyle = '#2B3A55';
  for (let i = 0; i < 72; i++) { const a = i * Math.PI / 36, l = i % 9 === 0 ? 0.2 : i % 2 ? 0.06 : 0.11; x.lineWidth = i % 9 === 0 ? 2 : 1; x.beginPath(); x.moveTo(Math.sin(a) * r * 0.92, -Math.cos(a) * r * 0.92); x.lineTo(Math.sin(a) * r * (0.92 - l), -Math.cos(a) * r * (0.92 - l)); x.stroke(); }
  if (lbl && r > 40) { x.font = `800 ${Math.round(r * 0.15)}px "Golos UI", sans-serif`; x.textAlign = 'center'; [['N', 0], ['E', 90], ['S', 180], ['W', 270]].forEach(([t, a]) => { const q = cpRad(a); x.fillStyle = t === 'N' ? '#C94A3F' : '#2B3A55'; x.fillText(t, Math.sin(q) * r * 0.55, -Math.cos(q) * r * 0.55 + r * 0.05); });
    x.font = `600 ${Math.round(r * 0.08)}px "Golos UI", sans-serif`; x.fillStyle = '#2B3A55'; for (let a = 30; a < 360; a += 30) if (a % 90) { const q = cpRad(a); x.fillText(String(a), Math.sin(q) * r * 0.62, -Math.cos(q) * r * 0.62 + r * 0.03); } }
  x.fillStyle = '#C94A3F'; x.beginPath(); x.moveTo(0, -r * 0.42); x.lineTo(r * 0.06, 0); x.lineTo(-r * 0.06, 0); x.closePath(); x.fill(); x.fillStyle = '#2B3A55'; x.beginPath(); x.moveTo(0, r * 0.42); x.lineTo(r * 0.06, 0); x.lineTo(-r * 0.06, 0); x.closePath(); x.fill();
  x.restore(); x.fillStyle = '#B08A4E'; x.beginPath(); x.arc(cx, cy, Math.max(3, r * 0.05), 0, 7); x.fill();
}
// стрелка из центра под углом ang (° от «вверх» по часовой), подпись у острия; side - сдвиг подписи вбок (−1 влево, 1 вправо), чтобы соседние не налезали
function cpArr(x, cx, cy, ang, col, t, len, side, C) {
  const q = cpRad(ang), tx = cx + Math.sin(q) * len, ty = cy - Math.cos(q) * len; simArrow(x, cx, cy, tx, ty, col, '', C, 3);
  x.font = '800 13px "Golos UI", sans-serif'; x.fillStyle = col; x.textAlign = side > 0 ? 'left' : side < 0 ? 'right' : 'center';
  x.fillText(t, tx + Math.sin(q) * 12 + side * 8, ty - Math.cos(q) * 12 + 4);
}
function cpDrawEarth(x, W, H, C) {
  const R = Math.min(W * 0.2, H * 0.3), ex = W * 0.27, ey = H * 0.52, t = cpRad(CP_TILT);
  // силовые линии r = L·R·sin²θ в системе диполя (ось наклонена на 11°)
  x.save(); x.beginPath(); x.rect(0, 30, W * 0.55, H - 30); x.clip();
  [1.25, 1.6, 2.2, 3.2, 5].forEach(L => [-1, 1].forEach(sd => {
    x.strokeStyle = C.dark ? 'rgba(130,180,255,.4)' : 'rgba(47,111,176,.35)'; x.lineWidth = 1.4; x.beginPath(); let first = true, mid = null;
    for (let i = 1; i < 120; i++) { const th = Math.PI * i / 120, r = L * R * Math.sin(th) ** 2; if (r < R) { first = true; continue; } const u = sd * r * Math.sin(th), v = r * Math.cos(th), X = ex + u * Math.cos(t) + v * Math.sin(t), Y = ey - (-u * Math.sin(t) + v * Math.cos(t)); if (first) { x.moveTo(X, Y); first = false; } else x.lineTo(X, Y); if (i === 60) mid = [X, Y, sd]; }
    x.stroke(); if (mid) { x.fillStyle = x.strokeStyle; x.beginPath(); x.moveTo(mid[0], mid[1] - 6); x.lineTo(mid[0] - 4, mid[1] + 3); x.lineTo(mid[0] + 4, mid[1] + 3); x.closePath(); x.fill(); }   // поле у экватора направлено к северу
  }));
  x.restore();
  // Земля
  const gr = x.createRadialGradient(ex - R * 0.3, ey - R * 0.3, R * 0.2, ex, ey, R); gr.addColorStop(0, C.dark ? '#2E6E9E' : '#5FA8D8'); gr.addColorStop(1, C.dark ? '#163B5C' : '#2B6D9E'); x.fillStyle = gr; x.beginPath(); x.arc(ex, ey, R, 0, 7); x.fill();
  x.fillStyle = 'rgba(90,160,90,.55)'; [[-0.3, -0.45, 0.35, 0.22], [0.25, -0.15, 0.3, 0.35], [-0.1, 0.35, 0.25, 0.2]].forEach(([a, b, w, h]) => { x.beginPath(); x.ellipse(ex + a * R, ey + b * R, w * R, h * R, 0.4, 0, 7); x.fill(); });
  // оси: вращения и магнитная
  x.save(); x.setLineDash([5, 4]); x.strokeStyle = C.tx; x.lineWidth = 1.3; x.beginPath(); x.moveTo(ex, ey - R * 1.25); x.lineTo(ex, ey + R * 1.25); x.stroke();
  x.strokeStyle = '#E5484D'; x.beginPath(); x.moveTo(ex - Math.sin(t) * R * 1.2, ey - Math.cos(t) * R * 1.2); x.lineTo(ex + Math.sin(t) * R * 1.2, ey + Math.cos(t) * R * 1.2); x.stroke(); x.restore();
  x.font = '700 12px "Golos UI", sans-serif'; x.textAlign = 'center'; x.fillStyle = C.tx; x.fillText('С (геогр.)', ex, ey - R * 1.25 - 6); x.fillText('Ю (геогр.)', ex, ey + R * 1.25 + 16);
  x.fillStyle = '#E5484D'; x.fillText('магн. полюс', ex - Math.sin(t) * R * 1.2 - 34, ey - Math.cos(t) * R * 1.2 + 4);
  // компас на поверхности
  const a = cpRad(CP.lat), px = ex + R * Math.cos(a), py = ey - R * Math.sin(a), f = cpField(CP.lat), bl = Math.hypot(f.B[0], f.B[1]), bd = [f.B[0] / bl, -f.B[1] / bl];
  CP.geo = { ex, ey, R };
  x.fillStyle = C.panel; x.strokeStyle = C.tx; x.lineWidth = 2; x.beginPath(); x.arc(px, py, 20, 0, 7); x.fill(); x.stroke();
  x.strokeStyle = '#C94A3F'; x.lineWidth = 4; x.beginPath(); x.moveTo(px, py); x.lineTo(px + bd[0] * 17, py + bd[1] * 17); x.stroke(); x.strokeStyle = '#2B3A55'; x.beginPath(); x.moveTo(px, py); x.lineTo(px - bd[0] * 17, py - bd[1] * 17); x.stroke();
  simLabel(x, 'наклонение ' + simN(f.inc, 0) + '°', px + (Math.cos(a) >= 0 ? 28 : -28), py + 4, C.tx, C, Math.cos(a) >= 0 ? 'left' : 'right');
  // справа - склонение: картушка в порту
  const cx = W * 0.78, cy = H * 0.5, r = Math.min(W * 0.18, H * 0.36), d = cpD();
  cpCard(x, cx, cy, r, cpRad(d), C, true);   // картушка встаёт по магнитному меридиану: по ней читается МК
  const sd = d >= 0 ? 1 : -1;
  cpArr(x, cx, cy, 0, C.tx, 'Nи', r * 1.08, -sd, C); cpArr(x, cx, cy, d, '#2F6FB0', 'Nм', r * 1.08, sd, C); cpArr(x, cx, cy, CP.ik, '#E4571B', 'ИК ' + CP.ik + '°', r * 0.8, 0, C);
  x.strokeStyle = '#2F6FB0'; x.lineWidth = 2; x.beginPath(); x.arc(cx, cy, r * 1.16, -Math.PI / 2 + Math.min(0, cpRad(d)), -Math.PI / 2 + Math.max(0, cpRad(d))); x.stroke();
  simLabel(x, CP_PORTS.find(q => q[0] === CP.port)[1] + ': d = ' + cpDs(d), cx, cy + r + 34, C.tx, C, 'center');
  cpTip('Тяните компас по поверхности Земли - смотрите, как меняется наклонение. Справа - склонение в выбранном порту.');
}
function cpCirc(dt) { if (!CP.auto) return; const st = 40 * dt; CP.K = cpNorm(CP.K + st); CP.auto -= st; const K8 = Math.round(CP.K / 45) * 45 % 360; if (Math.abs(cpSigned(CP.K - K8)) < 3 && !CP.pts.some(p => p[0] === K8)) CP.pts.push([K8, cpDev(K8)]);
  if (CP.auto <= 0) { CP.auto = 0; CP.K = Math.round(CP.K); } const i = document.querySelector('input[data-cp="K"]'); if (i) i.value = Math.round(CP.K); simOut('cp', 'K', Math.round(CP.K) + '°'); }
function cpShip(x, cx, cy, L, hd, C) {   // судно сверху, нос по курсу hd (°)
  x.save(); x.translate(cx, cy); x.rotate(cpRad(hd)); const w = L * 0.2;
  x.fillStyle = C.dark ? '#3A4558' : '#5B6A80'; x.beginPath(); x.moveTo(0, -L / 2); x.bezierCurveTo(w * 0.9, -L * 0.3, w, -L * 0.1, w, L * 0.1); x.lineTo(w * 0.9, L / 2); x.lineTo(-w * 0.9, L / 2); x.lineTo(-w, L * 0.1); x.bezierCurveTo(-w, -L * 0.1, -w * 0.9, -L * 0.3, 0, -L / 2); x.fill();
  x.fillStyle = C.dark ? '#59667A' : '#7A889C'; x.fillRect(-w * 0.7, L * 0.12, w * 1.4, L * 0.25); x.fillStyle = C.dark ? '#C9D3E0' : '#F2F2F2'; x.fillRect(-w * 0.55, L * 0.16, w * 1.1, L * 0.1);
  x.restore();
}
function cpDrawDev(x, W, H, C) {
  const cx = W * 0.25, cy = H * 0.5, L = Math.min(W * 0.36, H * 0.78), dv = cpDev(CP.K), c = CP_SHIPS[CP.ship][1];
  x.fillStyle = C.dark ? 'rgba(20,80,106,.35)' : 'rgba(46,134,171,.14)'; simRR(x, 14, 40, W * 0.5 - 20, H - 54, 14); x.fill();
  cpShip(x, cx, cy, L, CP.K, C);
  // компенсаторы на нактоузе: продольные и поперечные магниты, шары по бортам
  x.save(); x.translate(cx, cy); x.rotate(cpRad(CP.K));
  const nB = Math.min(5, Math.round(Math.abs(CP.Bc) / 2)), nC = Math.min(5, Math.round(Math.abs(CP.Cc) / 2));
  for (let i = 0; i < nB; i++) { x.fillStyle = CP.Bc > 0 ? '#C94A3F' : '#2F6FB0'; x.fillRect(-L * 0.12 + i * 5 - nB * 2.5, L * 0.13, 3, L * 0.07); }
  for (let i = 0; i < nC; i++) { x.fillStyle = CP.Cc > 0 ? '#C94A3F' : '#2F6FB0'; x.fillRect(L * 0.08, -L * 0.11 + i * 5, L * 0.07, 3); }
  if (CP.Dc > 0) { const rs = 4 + CP.Dc * 2.2; x.fillStyle = C.dark ? '#8C97A8' : '#6B7686'; [-1, 1].forEach(sd => { x.beginPath(); x.arc(sd * L * 0.14, 0, rs, 0, 7); x.fill(); }); }
  x.restore();
  // картушка в нактоузе: её N - компасный север (отклонён от магнитного на δ)
  const r = L * 0.11; cpCard(x, cx, cy, r, cpRad(dv), C, false);
  const sv = dv >= 0 ? 1 : -1; cpArr(x, cx, cy, 0, '#2F6FB0', 'Nм', L * 0.56, -sv, C); cpArr(x, cx, cy, dv, '#C94A3F', 'Nк', L * 0.5, sv, C);
  simLabel(x, 'δ = ' + cpDs(dv), cx, 62, '#C94A3F', C, 'center');
  CP.geo = { cx, cy, L };
  // кривая девиации
  const X0 = W * 0.56, Y0 = 56, w = W * 0.4, h = H - 110, dm = Math.max(4, Math.ceil(Math.max(cpMaxDev(), Math.abs(c.B) + Math.abs(c.C) + Math.abs(c.D)) + 1)), X = K => X0 + K / 360 * w, Y = v => Y0 + h / 2 - v / dm * h / 2;
  x.strokeStyle = C.line; x.lineWidth = 1; x.beginPath(); x.moveTo(X0, Y(0)); x.lineTo(X0 + w, Y(0)); x.stroke(); x.strokeStyle = C.tx; x.lineWidth = 1.5; x.beginPath(); x.moveTo(X0, Y0); x.lineTo(X0, Y0 + h); x.stroke();
  x.font = '600 10.5px "Golos UI", sans-serif'; x.fillStyle = C.mute; x.textAlign = 'center'; for (let K = 0; K <= 360; K += 45) { x.fillRect(X(K), Y(0) - 3, 1, 6); x.fillText(K + '°', X(K), Y0 + h + 15); }
  x.textAlign = 'right'; [dm, dm / 2, -dm / 2, -dm].forEach(v => { x.fillText(simN(v, 1) + '°', X0 - 5, Y(v) + 4); x.fillRect(X0 - 3, Y(v), 3, 1); });
  x.fillStyle = 'rgba(46,160,67,.12)'; x.fillRect(X0, Y(3), w, Y(-3) - Y(3));
  x.font = '700 12px "Golos UI", sans-serif'; x.fillStyle = C.tx; x.textAlign = 'left'; x.fillText('девиация δ, °', X0 + 6, Y0 - 4); x.textAlign = 'right'; x.fillText('МК', X0 + w, Y0 + h - 4);
  x.strokeStyle = '#C94A3F'; x.lineWidth = 2.5; x.beginPath(); for (let K = 0; K <= 360; K += 3) { const yy = Y(cpDev(K)); K ? x.lineTo(X(K), yy) : x.moveTo(X(K), yy); } x.stroke();
  CP.pts.forEach(([K, v]) => { x.fillStyle = C.tx; x.beginPath(); x.arc(X(K), Y(v), 4, 0, 7); x.fill(); });
  x.fillStyle = C.acc; x.beginPath(); x.arc(X(CP.K), Y(dv), 6.5, 0, 7); x.fill(); x.strokeStyle = '#fff'; x.lineWidth = 2; x.stroke();
  simLabel(x, 'зелёная полоса - норма ±3°', X0 + w, Y0 + h - 22, C.ok, C, 'right');
  cpTip(CP.auto ? 'Судно делает циркуляцию: девиация снимается на 8 главных и четвертных курсах.' : 'Поворачивайте судно (ползунок или тяните нос мышью). Магнитами и шарами сделайте кривую девиации плоской.');
}

/* ---------- управление ---------- */
function cpSet(k, v) {
  if (k === 'mode') { CP.mode = v; render(); return; }
  if (k === 'lat') { CP.lat = +v; simOut('cp', k, cpLat(+v)); }
  if (k === 'ik') { CP.ik = +v; simOut('cp', k, v + '°'); }
  if (k === 'dCustom') { CP.dCustom = +v; simOut('cp', k, cpDs(+v)); document.querySelectorAll('[data-cp="port"][data-v="own"] small').forEach(e => { e.textContent = 'ползунок ниже'; }); }
  if (k === 'K') { CP.K = +v; CP.auto = 0; simOut('cp', k, v + '°'); }
  if (k === 'Bc' || k === 'Cc' || k === 'Dc') { CP[k] = +v; simOut('cp', k, simN(+v, 1) + '°'); CP.pts = []; }
  if (k === 'port' || k === 'ship') { CP[k] = v; if (k === 'ship') { CP.Bc = CP.Cc = CP.Dc = 0; CP.pts = []; } const p = document.getElementById('cp-side'); if (p) p.innerHTML = cpPanel(); }
  if (k === 'circ') { CP.pts = []; CP.K = 0; CP.auto = 360; }
}
function cpMount() {
  const cv = document.getElementById('cp-cv'); if (!cv || cv.dataset.on) return; cv.dataset.on = '1';
  if (!CP.on) { CP.on = 1; simEvents('cp', 'compass', cpSet); }
  const hit = p => { const G = CP.geo; if (!G) return null; if (CP.mode === 'earth') { const d = Math.hypot(p[0] - G.ex, p[1] - G.ey); return Math.abs(d - G.R) < 30 ? 'lat' : null; } return Math.hypot(p[0] - G.cx, p[1] - G.cy) < G.L * 0.55 ? 'K' : null; };
  const apply = p => { const G = CP.geo; if (CP.drag === 'lat') { let a = cpDeg(Math.atan2(G.ey - p[1], p[0] - G.ex)); if (a > 90) a = 180 - a; if (a < -90) a = -180 - a; CP.lat = Math.round(Math.max(-85, Math.min(85, a))); const i = document.querySelector('input[data-cp="lat"]'); if (i) i.value = CP.lat; simOut('cp', 'lat', cpLat(CP.lat)); }
    else { CP.K = Math.round(cpNorm(cpDeg(Math.atan2(p[0] - G.cx, G.cy - p[1])))); CP.auto = 0; const i = document.querySelector('input[data-cp="K"]'); if (i) i.value = CP.K; simOut('cp', 'K', CP.K + '°'); } };
  cv.addEventListener('pointerdown', e => { const p = simPos(cv, e), k = hit(p); if (!k) return; CP.drag = k; apply(p); cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', e => { const p = simPos(cv, e); if (!CP.drag) { cv.style.cursor = hit(p) ? 'grab' : ''; return; } apply(p); });
  const up = () => { CP.drag = null; }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  simRun(CP, 'compass', cpFrame);
}
SIM_MOUNT.compass = cpMount;
