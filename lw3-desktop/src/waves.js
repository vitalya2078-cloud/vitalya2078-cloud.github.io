/* =====================================================================
   Тренажёр «Колебания и волны» (свободные опыты, без оценок). Всё рисуется кодом.
   «Маятник и пружина» - θ'' = −(g/L)·sin θ − 2β θ' и x'' = −(k/m)·x − 2β x'; период меряется по прохождению положения равновесия.
   «Резонанс» - груз на пружине, верхний конец которой качает мотор: x'' = −(k/m)(x − A₀cos ωt) − 2β x'; резонансная кривая.
   «Качка» - бортовая качка судна на волне: θ'' + 2μθ' + ω₀²θ = ω₀²·α(t), α - наклон волны; T₀ = c·B/√GM.
   «Волны» - бегущая волна на шнуре, стоячая волна (гармоники), интерференция двух источников на воде.
   ===================================================================== */
const WV = { mode: 'osc', kind: 'pend', L: 1, gk: 'earth', b: 0.03, th: 0.35, om: 0, m: 0.5, k: 20, xs: 0.12, vs: 0, cross: [], hist: [],
  rf: 0.6, rm: 0.5, rk: 20, rb: 0.3, rx: 0, rv: 0, ramp: 0, rpk: [],
  gm: 1.2, tw: 9, hw: 2.5, rth: 0, rom: 0, rmax: 0, rpk2: [],
  wk: 'travel', wf: 1, wA: 0.4, wsp: 3, d: 2, dph: '0', avg: false,
  cv: 'wv-cv', raf: 0, last: 0, t: 0, on: 0, geo: null, drag: null, uiT: 0, img: null };
const WV_G = [['earth', 'Земля', 9.81], ['moon', 'Луна', 1.62], ['mars', 'Марс', 3.71]];
const wvG = () => WV_G.find(q => q[0] === WV.gk)[2];
const WV_B = 18, WV_C = 0.8, WV_A0 = 0.01;   // ширина судна, м; коэффициент в формуле периода бортовой качки
const wvT0 = () => WV_C * WV_B / Math.sqrt(WV.gm);

/* ---------- физика ---------- */
function wvOscStep(dt) {
  const n = Math.max(1, Math.ceil(dt / 0.002)), h = dt / n;
  for (let i = 0; i < n; i++) {
    WV.t += h;
    if (WV.drag) continue;
    if (WV.kind === 'pend') { const prev = WV.th; WV.om += (-(wvG() / WV.L) * Math.sin(WV.th) - 2 * WV.b * WV.om) * h; WV.th += WV.om * h; if (prev < 0 && WV.th >= 0) WV.cross.push(WV.t); }
    else { const prev = WV.xs; WV.vs += (-(WV.k / WV.m) * WV.xs - 2 * WV.b * WV.vs) * h; WV.xs += WV.vs * h; if (prev < 0 && WV.xs >= 0) WV.cross.push(WV.t); }
  }
  if (WV.cross.length > 6) WV.cross.shift();
  WV.hist.push([WV.t, WV.kind === 'pend' ? WV.th * 180 / Math.PI : WV.xs * 100]); if (WV.hist.length > 900) WV.hist.shift();
}
const wvTmeas = () => { const c = WV.cross; if (c.length < 3) return null; return (c[c.length - 1] - c[0]) / (c.length - 1); };
function wvResStep(dt) {
  const n = Math.max(1, Math.ceil(dt / 0.002)), h = dt / n, w = 2 * Math.PI * WV.rf, A0 = WV_A0;
  for (let i = 0; i < n; i++) { WV.t += h; const ys = A0 * Math.cos(w * WV.t); WV.rv += (-(WV.rk / WV.rm) * (WV.rx - ys) - 2 * WV.rb * WV.rv) * h; WV.rx += WV.rv * h; }
  WV.rpk.push([WV.t, Math.abs(WV.rx)]); const T = 1 / WV.rf; while (WV.rpk.length && WV.rpk[0][0] < WV.t - Math.max(T, 1)) WV.rpk.shift();
  WV.ramp = Math.max(...WV.rpk.map(q => q[1]));
  WV.hist.push([WV.t, WV.rx * 100]); if (WV.hist.length > 900) WV.hist.shift();
}
const wvResCurve = nu => { const w0 = Math.sqrt(WV.rk / WV.rm), w = 2 * Math.PI * nu; return WV_A0 * w0 * w0 / Math.sqrt((w0 * w0 - w * w) ** 2 + (2 * WV.rb * w) ** 2); };
function wvRollAlpha(t) { const lam = 9.81 * WV.tw * WV.tw / (2 * Math.PI), am = Math.min(0.5, Math.PI * WV.hw / lam); return am * Math.sin(2 * Math.PI * t / WV.tw); }
function wvRollStep(dt) {
  const n = Math.max(1, Math.ceil(dt / 0.004)), h = dt / n, w0 = 2 * Math.PI / wvT0(), mu = 0.05 * w0;
  for (let i = 0; i < n; i++) { WV.t += h; WV.rom += (-2 * mu * WV.rom - w0 * w0 * WV.rth + w0 * w0 * wvRollAlpha(WV.t)) * h; WV.rth += WV.rom * h; }
  WV.rpk2.push([WV.t, Math.abs(WV.rth)]); while (WV.rpk2.length && WV.rpk2[0][0] < WV.t - Math.max(WV.tw, wvT0()) * 1.5) WV.rpk2.shift();
  WV.rmax = Math.max(...WV.rpk2.map(q => q[1]));
  WV.hist.push([WV.t, WV.rth * 180 / Math.PI]); if (WV.hist.length > 1500) WV.hist.shift();
}

/* ---------- страница ---------- */
function pgWaves() {
  const sub = { osc: 'Маятник и груз на пружине: период, затухание, энергия', res: 'Вынужденные колебания и резонанс', roll: 'Бортовая качка судна на волне и резонансная качка', wave: 'Бегущая и стоячая волна, интерференция' }[WV.mode];
  return pgHead('Колебания и волны', sub, simGuideBtn('waves') + simTabs('wv', [['osc', 'Маятник'], ['res', 'Резонанс'], ['roll', 'Качка'], ['wave', 'Волны']], WV.mode)) +
    `<div class="op wv wv-${WV.mode}"><section class="fz-tile op-stage"><canvas id="wv-cv" aria-label="Колебания и волны"></canvas><div class="op-tip" id="wv-tip"></div></section>
      <aside class="fz-tile op-side" id="wv-side">${wvPanel()}</aside></div>`;
}
function wvPanel() {
  const m = WV.mode, res = `<div class="op-res" id="wv-res">${wvRes()}</div>`;
  if (m === 'osc') return `<div class="op-g">${simSeg('wv', 'kind', [['pend', 'Маятник'], ['spring', 'Пружина']], WV.kind)}</div>` + (WV.kind === 'pend' ?
    `<div class="op-g"><span class="op-l">Где опыт</span>${simSeg('wv', 'gk', WV_G.map(q => [q[0], q[1]]), WV.gk)}</div>${simRange('wv', 'L', 'Длина нити <i class="m">l</i>', 0.2, 2, 0.05, WV.L, simN(WV.L, 2) + ' м')}` :
    simRange('wv', 'm', 'Масса груза <i class="m">m</i>', 0.1, 2, 0.05, WV.m, simN(WV.m, 2) + ' кг') + simRange('wv', 'k', 'Жёсткость <i class="m">k</i>', 5, 100, 1, WV.k, simN(WV.k, 0) + ' Н/м')) +
    simRange('wv', 'b', 'Затухание <i class="m">β</i>', 0, 0.5, 0.01, WV.b, simN(WV.b, 2) + ' 1/с') + `<button class="btn line" data-wv="kick">${ic('play')} Отклонить и отпустить</button>` + res;
  if (m === 'res') return simRange('wv', 'rf', 'Частота мотора <i class="m">ν</i>', 0.1, 2, 0.01, WV.rf, simN(WV.rf, 2) + ' Гц') + simRange('wv', 'rm', 'Масса груза <i class="m">m</i>', 0.1, 2, 0.05, WV.rm, simN(WV.rm, 2) + ' кг') +
    simRange('wv', 'rk', 'Жёсткость <i class="m">k</i>', 5, 100, 1, WV.rk, simN(WV.rk, 0) + ' Н/м') + simRange('wv', 'rb', 'Затухание <i class="m">β</i>', 0.1, 1, 0.01, WV.rb, simN(WV.rb, 2) + ' 1/с') + `<button class="btn line" data-wv="tune">${ic('crosshair')} Поставить ν = ν₀</button>` + res;
  if (m === 'roll') return simRange('wv', 'gm', 'Метацентрическая высота <i class="m">GM</i>', 0.3, 3, 0.05, WV.gm, simN(WV.gm, 2) + ' м') + simRange('wv', 'tw', 'Период волн <i class="m">τ</i>', 4, 20, 0.1, WV.tw, simN(WV.tw, 1) + ' с') +
    simRange('wv', 'hw', 'Высота волны <i class="m">h</i>', 0.5, 6, 0.1, WV.hw, simN(WV.hw, 1) + ' м') + `<button class="btn line" data-wv="still">${ic('rotate-ccw')} Остановить качку</button>` + res;
  return `<div class="op-g">${simSeg('wv', 'wk', [['travel', 'Бегущая'], ['stand', 'Стоячая'], ['interf', 'Интерференция']], WV.wk)}</div>` +
    simRange('wv', 'wf', 'Частота <i class="m">ν</i>', 0.2, 3, 0.01, WV.wf, simN(WV.wf, 2) + ' Гц') + simRange('wv', 'wsp', 'Скорость волны <i class="m">v</i>', 1, 6, 0.1, WV.wsp, simN(WV.wsp, 1) + ' м/с') +
    (WV.wk === 'travel' ? simRange('wv', 'wA', 'Амплитуда <i class="m">A</i>', 0.1, 0.8, 0.05, WV.wA, simN(WV.wA, 2) + ' м') : WV.wk === 'stand' ? `<div class="sh-btns wv-harm">${[1, 2, 3, 4, 5].map(n => `<button class="btn line" data-wv="harm" data-v="${n}">n = ${n}</button>`).join('')}</div>` :
      simRange('wv', 'd', 'Расстояние между источниками', 0.5, 5, 0.1, WV.d, simN(WV.d, 1) + ' м') + `<div class="op-g">${simSeg('wv', 'dph', [['0', 'В фазе'], ['1', 'В противофазе']], WV.dph)}</div><div class="op-g">${simSeg('wv', 'avg', [['0', 'Мгновенная картина'], ['1', 'Средняя амплитуда']], WV.avg ? '1' : '0')}</div>`) + res;
}
function wvRes() {
  const m = WV.mode, k = (c, t) => `<div class="op-kind"><i class="${c}">${t}</i></div>`;
  if (m === 'osc') {
    const Tt = WV.kind === 'pend' ? 2 * Math.PI * Math.sqrt(WV.L / wvG()) : 2 * Math.PI * Math.sqrt(WV.m / WV.k), Tm = wvTmeas();
    const amp = WV.kind === 'pend' ? Math.abs(WV.th * 180 / Math.PI) : Math.abs(WV.xs * 100);
    return k('re', WV.kind === 'pend' ? 'Математический маятник' : 'Пружинный маятник') + `<div class="op-nums">${simRow('Период по формуле', simN(Tt, 3) + ' с') + simRow('Период замер', Tm ? simN(Tm, 3) + ' с' : '…') + simRow('Частота', simN(1 / Tt, 3) + ' Гц') + simRow('Отклонение', simN(amp, 1) + (WV.kind === 'pend' ? '°' : ' см'))}</div>
      <p class="op-f">${WV.kind === 'pend' ? '<i class="m">T = 2π√(l/g)</i> - при малых углах; от массы груза период не зависит. При больших углах (≥ 30°) замер чуть больше формулы.' : '<i class="m">T = 2π√(m/k)</i>; от <i class="m">g</i> период пружинного маятника не зависит.'}</p>`;
  }
  if (m === 'res') {
    const nu0 = Math.sqrt(WV.rk / WV.rm) / (2 * Math.PI), near = Math.abs(WV.rf / nu0 - 1) < 0.08;
    return k(near ? 'vi' : 're', near ? 'Резонанс!' : 'Вынужденные колебания') + `<div class="op-nums">${simRow('Собственная <i class="m">ν</i>₀', simN(nu0, 2) + ' Гц') + simRow('Частота мотора', simN(WV.rf, 2) + ' Гц') + simRow('Ход мотора', '±1 см') + simRow('Амплитуда груза', simN(WV.ramp * 100, 1) + ' см')}</div>
      <p class="op-f">Груз раскачивается сильнее всего, когда частота мотора равна собственной частоте <i class="m">ν<sub>0</sub> = (1/2π)·√(k/m)</i>. Чем меньше затухание, тем выше и острее резонансный пик.</p>`;
  }
  if (m === 'roll') {
    const T0 = wvT0(), r = WV.tw / T0, near = Math.abs(r - 1) < 0.15, lam = 9.81 * WV.tw * WV.tw / (2 * Math.PI);
    return k(near ? 'vi' : WV.rmax * 57.3 > 15 ? 'no' : 're', near ? 'Резонансная качка - опасно!' : WV.rmax * 57.3 > 15 ? 'Сильная качка' : 'Качка умеренная') + `<div class="op-nums">${simRow('Период качки <i class="m">T</i>₀', simN(T0, 1) + ' с') + simRow('Период волн <i class="m">τ</i>', simN(WV.tw, 1) + ' с') + simRow('<i class="m">τ</i> / <i class="m">T</i>₀', simN(r, 2)) + simRow('Длина волны', simN(lam, 0) + ' м') + simRow('Наибольший крен', simN(WV.rmax * 180 / Math.PI, 1) + '°') + simRow('Ширина судна', WV_B + ' м')}</div>
      <p class="op-f"><i class="m">T<sub>0</sub> = c·B/√GM</i>, <i class="m">c</i> ≈ 0,8. Большая <i class="m">GM</i> - качка частая и резкая, малая - плавная. Если период волн близок к <i class="m">T<sub>0</sub></i> - резонанс: штурман меняет курс или скорость.</p>`;
  }
  const lam = WV.wsp / WV.wf;
  if (WV.wk === 'interf') return k('re', WV.dph === '0' ? 'Источники в фазе' : 'Источники в противофазе') + `<div class="op-nums">${simRow('Длина волны <i class="m">λ</i>', simN(lam, 2) + ' м') + simRow('Расстояние <i class="m">d</i>', simN(WV.d, 1) + ' м') + simRow('<i class="m">d</i> / <i class="m">λ</i>', simN(WV.d / lam, 2))}</div>
    <p class="op-f">Максимум, где разность хода <i class="m">Δ = kλ</i>, минимум - где <i class="m">Δ = (2k + 1)·λ/2</i> (для источников в фазе). В противофазе - наоборот.</p>`;
  if (WV.wk === 'stand') { const n = 2 * 10 * WV.wf / WV.wsp; return k(Math.abs(n - Math.round(n)) < 0.04 ? 're' : 'no', Math.abs(n - Math.round(n)) < 0.04 ? `Стоячая волна, n = ${Math.round(n)}` : 'Нет резонанса - волны гасят друг друга') + `<div class="op-nums">${simRow('Длина волны <i class="m">λ</i>', simN(lam, 2) + ' м') + simRow('Длина шнура <i class="m">L</i>', '10 м') + simRow('<i class="m">2L/λ</i>', simN(n, 2)) + simRow('Частота <i class="m">ν</i><sub>1</sub>', simN(WV.wsp / 20, 3) + ' Гц')}</div>
    <p class="op-f">Стоячая волна получается, если на шнуре укладывается целое число полуволн: <i class="m">L = n·λ/2</i>, <i class="m">ν<sub>n</sub> = n·v/(2L)</i>. Узлы стоят на месте, пучности качаются сильнее всего.</p>`; }
  return k('re', 'Бегущая волна') + `<div class="op-nums">${simRow('Длина волны <i class="m">λ</i>', simN(lam, 2) + ' м') + simRow('Период <i class="m">T</i>', simN(1 / WV.wf, 2) + ' с') + simRow('Скорость <i class="m">v</i>', simN(WV.wsp, 1) + ' м/с') + simRow('Амплитуда', simN(WV.wA, 2) + ' м')}</div>
    <p class="op-f"><i class="m">v = λν</i>, <i class="m">λ = vT</i>. Красная бусина качается только вверх-вниз: волна переносит энергию, а не вещество.</p>`;
}

/* ---------- рисование ---------- */
function wvFrame(dt, now, cv) {
  const { x, W, H } = simCanvas(cv), C = simCss();
  if (WV.mode === 'osc') { wvOscStep(dt); wvDrawOsc(x, W, H, C); }
  else if (WV.mode === 'res') { wvResStep(dt); wvDrawRes(x, W, H, C); }
  else if (WV.mode === 'roll') { wvRollStep(dt * 2); wvDrawRoll(x, W, H, C); }
  else { WV.t += dt; wvDrawWave(x, W, H, C); }
  if (now - WV.uiT > 200) { WV.uiT = now; const e = document.getElementById('wv-res'); if (e) { const h = wvRes(); if (e.innerHTML !== h) e.innerHTML = h; } }
}
const wvTip = t => { const e = document.getElementById('wv-tip'); if (e && e.textContent !== t) e.textContent = t; };
function wvSpring(x, x0, y0, y1, n, w, col) { x.strokeStyle = col; x.lineWidth = 2.2; x.beginPath(); x.moveTo(x0, y0); const seg = (y1 - y0 - 16) / n; x.lineTo(x0, y0 + 8); for (let i = 0; i < n; i++) x.lineTo(x0 + (i % 2 ? -w : w), y0 + 8 + seg * (i + 0.5)); x.lineTo(x0, y1 - 8); x.lineTo(x0, y1); x.stroke(); }
function wvBars(x, X, Y, h, ek, ep, C) {   // энергия: кинетическая, потенциальная, полная
  const tot = ek + ep || 1, bw = 22; [[ek, C.acc, 'Eк'], [ep, C.cold, 'Eп'], [ek + ep, C.ok, 'E']].forEach(([v, col, t], i) => { const bh = v / tot * h; x.fillStyle = C.dark ? 'rgba(255,255,255,.06)' : 'rgba(0,0,0,.05)'; x.fillRect(X + i * (bw + 10), Y, bw, h); x.fillStyle = col; x.fillRect(X + i * (bw + 10), Y + h - bh, bw, bh); x.font = '700 11px "Golos UI", sans-serif'; x.textAlign = 'center'; x.fillStyle = C.tx; x.fillText(t, X + i * (bw + 10) + bw / 2, Y + h + 14); });
}
function wvDrawOsc(x, W, H, C) {
  const sh = Math.min(140, H * 0.24), stY = H - sh - 16, cx = W * 0.3;
  x.fillStyle = C.dark ? '#59626F' : '#6B7686'; x.fillRect(cx - 120, 40, 240, 10);
  if (WV.kind === 'pend') {
    const s = (stY - 90) / 2.05, L = WV.L * s, bx = cx + L * Math.sin(WV.th), by = 50 + L * Math.cos(WV.th);
    x.save(); x.setLineDash([4, 4]); x.strokeStyle = C.mute; x.lineWidth = 1; x.beginPath(); x.moveTo(cx, 50); x.lineTo(cx, 50 + L + 30); x.stroke(); x.restore();
    x.strokeStyle = C.tx; x.lineWidth = 1.6; x.beginPath(); x.moveTo(cx, 50); x.lineTo(bx, by); x.stroke();
    const gr = x.createRadialGradient(bx - 5, by - 5, 2, bx, by, 16); gr.addColorStop(0, '#9FC2EA'); gr.addColorStop(1, '#2F6FB0'); x.fillStyle = gr; x.beginPath(); x.arc(bx, by, 15, 0, 7); x.fill();
    WV.geo = { bx, by, cx, py: 50, s };
    const g = wvG(), m = 1, ek = 0.5 * m * (WV.L * WV.om) ** 2, ep = m * g * WV.L * (1 - Math.cos(WV.th)); wvBars(x, W * 0.62, 70, stY - 120, ek, ep, C);
    simStrip(x, WV.hist, 16, stY, W - 32, sh, 10, Math.max(5, Math.min(90, Math.abs(WV.th0 || 20))), C.acc, C, 'угол отклонения θ(t), последние 10 с', '°');
  } else {
    const s = (stY - 120) / 0.9, ext = WV.m * 9.81 / WV.k, y0 = 50 + Math.min(0.55, 0.15 + ext * 0.6) * s, by = y0 + WV.xs * s;
    x.save(); x.setLineDash([4, 4]); x.strokeStyle = C.mute; x.lineWidth = 1; x.beginPath(); x.moveTo(cx - 70, y0 + 22); x.lineTo(cx + 70, y0 + 22); x.stroke(); x.restore();
    x.font = '600 11px "Golos UI", sans-serif'; x.fillStyle = C.mute; x.textAlign = 'left'; x.fillText('положение равновесия', cx + 74, y0 + 26);
    wvSpring(x, cx, 50, by, 14, 14, C.tx);
    x.fillStyle = '#2F6FB0'; simRR(x, cx - 26, by, 52, 44, 6); x.fill(); x.fillStyle = '#fff'; x.font = '700 12px "Golos UI", sans-serif'; x.textAlign = 'center'; x.fillText(simN(WV.m, 2) + ' кг', cx, by + 27);
    WV.geo = { bx: cx, by: by + 22, cx, y0, s };
    const ek = 0.5 * WV.m * WV.vs ** 2, ep = 0.5 * WV.k * WV.xs ** 2; wvBars(x, W * 0.62, 70, stY - 120, ek, ep, C);
    simStrip(x, WV.hist, 16, stY, W - 32, sh, 10, Math.max(2, Math.abs(WV.x0 || 12)), C.acc, C, 'смещение x(t), последние 10 с', 'см');
  }
  wvTip('Возьмите груз мышью, отведите и отпустите - или нажмите «Отклонить и отпустить».');
}
function wvDrawRes(x, W, H, C) {
  const cx = W * 0.2, top = 60, s = 500, w = 2 * Math.PI * WV.rf, ys = WV_A0 * Math.cos(w * WV.t);   // s - пикселей на метр
  const supY = top + 40 + ys * s, y0 = supY + Math.min(170, H * 0.26), by = Math.max(supY + 30, Math.min(H - 60, y0 + (WV.rx - ys) * s));
  // мотор с эксцентриком
  x.fillStyle = C.dark ? '#59626F' : '#6B7686'; simRR(x, cx + 34, top - 24, 60, 44, 8); x.fill(); x.fillStyle = C.dark ? '#8693A6' : '#8E99A8'; x.beginPath(); x.arc(cx, top, 20, 0, 7); x.fill();
  const ex = cx + 14 * Math.sin(w * WV.t), ey = top - 14 * Math.cos(w * WV.t); x.strokeStyle = C.tx; x.lineWidth = 4; x.beginPath(); x.moveTo(cx, top); x.lineTo(ex, ey); x.stroke();
  x.lineWidth = 3; x.beginPath(); x.moveTo(ex, ey); x.lineTo(cx, supY); x.stroke(); x.fillStyle = C.acc; x.beginPath(); x.arc(ex, ey, 4, 0, 7); x.fill();
  x.fillStyle = C.tx; x.fillRect(cx - 18, supY - 3, 36, 6);
  wvSpring(x, cx, supY, by, 14, 13, C.tx);
  x.fillStyle = '#2F6FB0'; simRR(x, cx - 24, by, 48, 40, 6); x.fill();
  // резонансная кривая
  const X0 = W * 0.42, Y0 = 52, w2 = W * 0.53, h2 = H * 0.46, nmax = 2, amax = Math.max(0.05, ...Array.from({ length: 80 }, (_, i) => wvResCurve(0.05 + i * 0.025))) * 1.1;
  x.strokeStyle = C.tx; x.lineWidth = 1.5; x.beginPath(); x.moveTo(X0, Y0); x.lineTo(X0, Y0 + h2); x.lineTo(X0 + w2, Y0 + h2); x.stroke();
  x.font = '600 10.5px "Golos UI", sans-serif'; x.fillStyle = C.mute; x.textAlign = 'center'; for (let v = 0.5; v <= nmax; v += 0.5) { const px = X0 + v / nmax * w2; x.fillRect(px, Y0 + h2, 1, 4); x.fillText(simN(v, 1), px, Y0 + h2 + 15); }
  x.font = '700 12px "Golos UI", sans-serif'; x.fillStyle = C.tx; x.textAlign = 'left'; x.fillText('амплитуда груза', X0 + 6, Y0 + 4); x.textAlign = 'right'; x.fillText('ν, Гц', X0 + w2, Y0 + h2 - 8);
  x.strokeStyle = C.cold; x.lineWidth = 2.5; x.beginPath(); for (let i = 0; i <= 200; i++) { const v = 0.02 + i / 200 * (nmax - 0.02), py = Y0 + h2 - Math.min(1.05, wvResCurve(v) / amax) * h2; i ? x.lineTo(X0 + v / nmax * w2, py) : x.moveTo(X0 + v / nmax * w2, py); } x.stroke();
  const nu0 = Math.sqrt(WV.rk / WV.rm) / (2 * Math.PI); x.save(); x.setLineDash([4, 4]); x.strokeStyle = C.vio; x.lineWidth = 1.2; x.beginPath(); x.moveTo(X0 + nu0 / nmax * w2, Y0); x.lineTo(X0 + nu0 / nmax * w2, Y0 + h2); x.stroke(); x.restore();
  if (nu0 < nmax) simLabel(x, 'ν₀ = ' + simN(nu0, 2) + ' Гц', X0 + nu0 / nmax * w2 + 6, Y0 + 22, C.vio, C);
  const mx = X0 + WV.rf / nmax * w2, my = Y0 + h2 - Math.min(1.05, WV.ramp / amax) * h2; x.fillStyle = C.acc; x.beginPath(); x.arc(mx, my, 7, 0, 7); x.fill(); x.strokeStyle = '#fff'; x.lineWidth = 2; x.stroke();
  simStrip(x, WV.hist, X0, Y0 + h2 + 34, w2, H - (Y0 + h2 + 34) - 14, 10, Math.max(2, WV.ramp * 100 * 1.15), C.acc, C, 'смещение груза x(t)', 'см');
  wvTip('Меняйте частоту мотора и найдите, когда груз раскачивается сильнее всего.');
}
function wvShip(x, cx, cy, s, th, C) {   // разрез судна, вид с кормы
  x.save(); x.translate(cx, cy); x.rotate(-th); x.scale(s, s);
  x.fillStyle = C.dark ? '#22304A' : '#2B3A55'; x.beginPath(); x.moveTo(-9, -6); x.lineTo(9, -6); x.lineTo(9, 3); x.quadraticCurveTo(9, 6, 6, 6); x.lineTo(-6, 6); x.quadraticCurveTo(-9, 6, -9, 3); x.closePath(); x.fill();
  x.fillStyle = '#A3392C'; x.fillRect(-9, 1.2, 18, 1.2); x.fillStyle = C.dark ? '#C9D3E0' : '#F2F2F2'; x.fillRect(-4, -11, 8, 5); x.fillRect(-2, -14, 4, 3); x.fillStyle = '#E4571B'; x.fillRect(-0.4, -18, 0.8, 4);
  x.restore();
}
function wvDrawRoll(x, W, H, C) {
  const wy = H * 0.36, s = Math.min(W / 60, 11), lam = 9.81 * WV.tw * WV.tw / (2 * Math.PI), kx = 2 * Math.PI / lam, om = 2 * Math.PI / WV.tw, amp = WV.hw / 2, pxm = s;   // один масштаб для судна и волны: s пикселей на метр
  const sky = x.createLinearGradient(0, 0, 0, wy); sky.addColorStop(0, C.dark ? '#0B1422' : '#CFE6FA'); sky.addColorStop(1, C.dark ? '#1B2A40' : '#F2F8FD'); x.fillStyle = sky; x.fillRect(0, 0, W, wy + 60);
  const eta = px => amp * Math.sin(kx * (px - W / 2) / pxm - om * WV.t) * pxm;
  const cy = wy - eta(W / 2);
  wvShip(x, W / 2, cy + 6, s, WV.rth, C);
  const sb = H * 0.58; x.beginPath(); x.moveTo(0, sb); for (let px = 0; px <= W; px += 6) x.lineTo(px, wy - eta(px)); x.lineTo(W, sb); x.closePath();
  const sea = x.createLinearGradient(0, wy - 40, 0, H); sea.addColorStop(0, C.dark ? 'rgba(20,80,106,.88)' : 'rgba(46,134,171,.85)'); sea.addColorStop(1, C.dark ? '#061A26' : '#12475E'); x.fillStyle = sea; x.fill(); x.fillStyle = C.dark ? '#061A26' : '#12475E';
  // крен и линия наклона волны
  simLabel(x, 'крен ' + simN(WV.rth * 180 / Math.PI, 1) + '°', W / 2 + 12 * s, cy - 8 * s, C.tx, C);
  simStrip(x, WV.hist, 16, H * 0.61, W - 32, H * 0.37, 60, Math.max(5, WV.rmax * 180 / Math.PI * 1.15), C.acc, C, 'крен θ(t), последние 60 с (время ускорено вдвое)', '°');
  wvTip(Math.abs(WV.tw / wvT0() - 1) < 0.15 ? 'Период волн почти равен периоду качки судна - резонанс: размахи растут. Измените период волн (курс или скорость).' : 'Меняйте период волн и GM. Самая сильная качка - когда период волн равен собственному периоду качки.');
}
function wvDrawWave(x, W, H, C) {
  const lam = WV.wsp / WV.wf, om = 2 * Math.PI * WV.wf, k = 2 * Math.PI / lam;
  if (WV.wk === 'interf') return wvDrawInterf(x, W, H, C, k, om);
  const L = 10, x0 = 40, x1 = W - 40, s = (x1 - x0) / L, y0 = H * 0.45, ys = Math.min(H * 0.3, 120);
  x.strokeStyle = C.line; x.lineWidth = 1; x.beginPath(); x.moveTo(x0, y0); x.lineTo(x1, y0); x.stroke();
  x.font = '600 10.5px "Golos UI", sans-serif'; x.fillStyle = C.mute; x.textAlign = 'center'; for (let m = 0; m <= L; m++) { x.fillRect(x0 + m * s, y0 + ys + 26, 1, 6); x.fillText(m + ' м', x0 + m * s, y0 + ys + 46); }
  let yf;
  if (WV.wk === 'travel') yf = X => WV.wA * Math.sin(k * X - om * WV.t);
  else { const n = 2 * L / lam, f = Math.min(1, 0.06 / Math.max(1e-6, Math.abs(Math.sin(Math.PI * n)))), A = 0.35 * f; yf = X => 2 * A * Math.sin(k * X) * Math.cos(om * WV.t);
    if (f > 0.9) for (let j = 0; j <= Math.round(n); j++) { const X = j * lam / 2; if (X > L + 1e-6) break; x.fillStyle = C.vio; x.beginPath(); x.arc(x0 + X * s, y0, 5, 0, 7); x.fill(); if (j === 0 && Math.round(n) > 0) { simLabel(x, 'пучность', x0 + (X + lam / 4) * s, y0 - ys - 6, C.acc, C, 'center'); } }
    x.fillStyle = C.tx; x.fillRect(x0 - 10, y0 - 40, 10, 80); x.fillRect(x1, y0 - 40, 10, 80); }
  const ysc = ys / 0.8;
  x.strokeStyle = C.acc; x.lineWidth = 3; x.beginPath(); for (let px = x0; px <= x1; px += 3) { const X = (px - x0) / s, py = y0 - yf(X) * ysc; px === x0 ? x.moveTo(px, py) : x.lineTo(px, py); } x.stroke();
  for (let i = 0; i <= 40; i++) { const X = i * L / 40, px = x0 + X * s, py = y0 - yf(X) * ysc; x.fillStyle = WV.wk === 'travel' && i === 12 ? '#E5484D' : C.cold; x.beginPath(); x.arc(px, py, WV.wk === 'travel' && i === 12 ? 7 : 4.5, 0, 7); x.fill(); }
  if (WV.wk === 'travel' && lam < L * 0.9) { // линейка длины волны между двумя гребнями
    let Xc = ((om * WV.t / k + lam / 4) % lam + lam) % lam; if (Xc + lam > L) Xc -= lam; if (Xc < 0) Xc += lam; if (Xc + lam <= L) { const pa = x0 + Xc * s, pb = x0 + (Xc + lam) * s, py = y0 - WV.wA * ysc - 22; x.strokeStyle = C.vio; x.lineWidth = 1.5; x.beginPath(); x.moveTo(pa, py); x.lineTo(pb, py); x.moveTo(pa, py - 6); x.lineTo(pa, py + 6); x.moveTo(pb, py - 6); x.lineTo(pb, py + 6); x.stroke(); simLabel(x, 'λ = ' + simN(lam, 2) + ' м', (pa + pb) / 2, py - 8, C.vio, C, 'center'); } }
  wvTip(WV.wk === 'travel' ? 'Волна бежит вправо, а каждая бусина качается на месте вверх-вниз. Меняйте частоту и скорость - следите за длиной волны.' : 'Шнур закреплён с двух концов. Подберите частоту (или нажмите n = 1…5), чтобы получилась стоячая волна.');
}
function wvDrawInterf(x, W, H, C, k, om) {
  const L = 10, s = W / L, gw = 160, gh = Math.round(gw * H / W), sc = W / gw;
  if (!WV.img || WV.img.width !== gw || WV.img.height !== gh) { WV.img = document.createElement('canvas'); WV.img.width = gw; WV.img.height = gh; }
  const g = WV.img.getContext('2d'), id = g.createImageData(gw, gh), d = id.data, s1 = [L / 2 - WV.d / 2, 0.6], s2 = [L / 2 + WV.d / 2, 0.6], ph = WV.dph === '1' ? Math.PI : 0;
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
    const X = (i + 0.5) * sc / s, Y = (j + 0.5) * sc / s, r1 = Math.hypot(X - s1[0], Y - s1[1]), r2 = Math.hypot(X - s2[0], Y - s2[1]);
    let v = WV.avg ? Math.abs(Math.cos((k * (r1 - r2) + ph) / 2)) * 2 - 1 : (Math.cos(k * r1 - om * WV.t) / Math.sqrt(1 + r1) + Math.cos(k * r2 - om * WV.t + ph) / Math.sqrt(1 + r2)) * 0.9;
    v = Math.max(-1, Math.min(1, v)); const o = (j * gw + i) * 4;
    d[o] = 20 + 60 * (v + 1); d[o + 1] = 70 + 75 * (v + 1); d[o + 2] = 120 + 65 * (v + 1); d[o + 3] = 255;
  }
  g.putImageData(id, 0, 0); x.imageSmoothingEnabled = true; x.drawImage(WV.img, 0, 0, W, H);
  [s1, s2].forEach(p => { x.fillStyle = '#E4571B'; x.beginPath(); x.arc(p[0] * s, p[1] * s, 7, 0, 7); x.fill(); x.strokeStyle = '#fff'; x.lineWidth = 2; x.stroke(); });
  wvTip(WV.avg ? 'Светлые полосы - максимумы (волны усиливают друг друга), тёмные - минимумы (гасят).' : 'Два источника на воде. Переключите «Средняя амплитуда» - станут видны полосы максимумов и минимумов.');
}

/* ---------- управление ---------- */
function wvSet(k, v) {
  if (k === 'mode') { WV.mode = v; WV.hist = []; WV.cross = []; render(); return; }
  const num = { L: [2, ' м'], m: [2, ' кг'], k: [0, ' Н/м'], b: [2, ' 1/с'], rf: [2, ' Гц'], rm: [2, ' кг'], rk: [0, ' Н/м'], rb: [2, ' 1/с'], gm: [2, ' м'], tw: [1, ' с'], hw: [1, ' м'], wf: [2, ' Гц'], wsp: [1, ' м/с'], wA: [2, ' м'], d: [1, ' м'] };
  if (num[k]) { WV[k] = +v; simOut('wv', k, simN(+v, num[k][0]) + num[k][1]); if (k === 'L' || k === 'm' || k === 'k') WV.cross = []; return; }
  if (k === 'kind' || k === 'gk' || k === 'wk' || k === 'dph') { WV[k] = v; WV.cross = []; WV.hist = []; if (k === 'kind' || k === 'wk') { const p = document.getElementById('wv-side'); if (p) p.innerHTML = wvPanel(); } else simSegOn('wv', k, v); return; }
  if (k === 'avg') { WV.avg = v === '1'; simSegOn('wv', k, v); return; }
  if (k === 'kick') { if (WV.kind === 'pend') { WV.th = 0.35; WV.om = 0; WV.th0 = 20; } else { WV.xs = 0.12; WV.vs = 0; WV.x0 = 12; } WV.cross = []; WV.hist = []; }
  if (k === 'tune') { WV.rf = Math.round(Math.sqrt(WV.rk / WV.rm) / (2 * Math.PI) * 100) / 100; const i = document.querySelector('input[data-wv="rf"]'); if (i) i.value = WV.rf; simOut('wv', 'rf', simN(WV.rf, 2) + ' Гц'); }
  if (k === 'still') { WV.rth = 0; WV.rom = 0; WV.rpk2 = []; WV.hist = []; }
  if (k === 'harm') { WV.wf = Math.round(+v * WV.wsp / 20 * 100) / 100; const i = document.querySelector('input[data-wv="wf"]'); if (i) i.value = WV.wf; simOut('wv', 'wf', simN(WV.wf, 2) + ' Гц'); }
}
function wvMount() {
  const cv = document.getElementById('wv-cv'); if (!cv || cv.dataset.on) return; cv.dataset.on = '1';
  if (!WV.on) { WV.on = 1; simEvents('wv', 'waves', wvSet); }
  const near = p => WV.mode === 'osc' && WV.geo && Math.hypot(p[0] - WV.geo.bx, p[1] - WV.geo.by) < 34;
  cv.addEventListener('pointerdown', e => { const p = simPos(cv, e); if (!near(p)) return; WV.drag = true; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', e => { const p = simPos(cv, e), G = WV.geo; if (!WV.drag) { cv.style.cursor = near(p) ? 'grab' : ''; return; }
    if (WV.kind === 'pend') { WV.th = Math.max(-1.4, Math.min(1.4, Math.atan2(p[0] - G.cx, p[1] - G.py))); WV.om = 0; WV.th0 = Math.abs(WV.th * 180 / Math.PI); }
    else { WV.xs = Math.max(-0.25, Math.min(0.25, (p[1] - 22 - G.y0) / G.s)); WV.vs = 0; WV.x0 = Math.abs(WV.xs * 100); } });
  const up = () => { if (WV.drag) { WV.drag = false; WV.cross = []; WV.hist = []; } }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  simRun(WV, 'waves', wvFrame);
}
SIM_MOUNT.waves = wvMount;
