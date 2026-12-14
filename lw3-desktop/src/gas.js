/* =====================================================================
   Тренажёр «Газ в цилиндре» (свободные опыты, без оценок). Всё рисуется кодом.
   «Изопроцессы» - воздух (ν = 0,06 моль, i = 5) под поршнем: изотермический, изобарный, изохорный, адиабатный.
     Ведущая величина - объём (поршень мышью) или температура (нагреватель); вторая находится из условия процесса.
     Считаются работа газа A = ∫p dV, изменение внутренней энергии ΔU = ν·(5/2)R·ΔT и теплота Q = ΔU + A; путь - на pV-диаграмме.
   «Цикл дизеля» - идеальный цикл: адиабатное сжатие, подвод теплоты при p = const (впрыск), адиабатное расширение,
     отвод теплоты при V = const (выпуск). Кривошип вращается равномерно; площадь цикла - работа, КПД - по формуле цикла.
   ===================================================================== */
const GS = { mode: 'iso', proc: 'T', V: 1.5, T: 300, Vt: 1.5, Tt: 300, T0: 300, A: 0, tr: [], lim: '',
  eps: 16, rho: 2, play: true, spd: 1, u: 0, mol: [], cv: 'gs-cv', raf: 0, last: 0, t: 0, on: 0, geo: null, drag: null, uiT: 0 };
const GS_R = 8.314, GS_NU = 0.06, GS_G = 1.4, GS_CV = 2.5 * GS_R, GS_VMIN = 0.4, GS_VMAX = 3, GS_TMIN = 150, GS_TMAX = 900, GS_PMAX = 1000;
const GS_PROC = [['T', 'Изотермический', 'T = const'], ['P', 'Изобарный', 'p = const'], ['V', 'Изохорный', 'V = const'], ['S', 'Адиабатный', 'Q = 0']];
const gsP = (V, T, nu) => (nu || GS_NU) * GS_R * T / (V / 1000) / 1000;   // кПа при V в литрах
const gsDrivesV = () => GS.proc === 'T' || GS.proc === 'S';

/* ---------- изопроцессы ---------- */
function gsReset(keepState) {
  if (!keepState) { GS.V = GS.Vt = 1.5; GS.T = GS.Tt = 300; }
  GS.Vt = GS.V; GS.Tt = GS.T; GS.T0 = GS.T; GS.A = 0; GS.tr = [[GS.V, gsP(GS.V, GS.T)]]; GS.lim = '';
}
function gsIsoStep(dt) {
  let V = GS.V, T = GS.T; GS.lim = '';
  if (gsDrivesV()) { const dV = Math.max(-1.4 * dt, Math.min(1.4 * dt, GS.Vt - V)); if (Math.abs(dV) < 1e-6) return; V += dV; if (GS.proc === 'S') T = GS.T * Math.pow(GS.V / V, GS_G - 1); }
  else { const dT = Math.max(-320 * dt, Math.min(320 * dt, GS.Tt - T)); if (Math.abs(dT) < 1e-4) return; T += dT; if (GS.proc === 'P') V = GS.V * T / GS.T; }
  const p = gsP(V, T);
  if (V < GS_VMIN - 1e-9 || V > GS_VMAX + 1e-9 || T < GS_TMIN || T > GS_TMAX || p > GS_PMAX) { GS.lim = V < GS_VMIN || V > GS_VMAX ? 'объём' : T < GS_TMIN || T > GS_TMAX ? 'температура' : 'давление'; GS.Vt = GS.V; GS.Tt = GS.T; gsSync(); return; }
  GS.A += (gsP(GS.V, GS.T) + p) / 2 * (V - GS.V);   // кПа·л = Дж
  GS.V = V; GS.T = T; const l = GS.tr[GS.tr.length - 1]; if (!l || Math.abs(l[0] - V) > 0.004 || Math.abs(l[1] - p) > 1.5) GS.tr.push([V, p]);
}
function gsSync() { const k = gsDrivesV() ? 'Vt' : 'Tt', i = document.querySelector(`input[data-gs="${k}"]`), v = gsDrivesV() ? GS.Vt : GS.Tt; if (i) i.value = v; simOut('gs', k, gsDrivesV() ? simN(v, 2) + ' л' : simN(v, 0) + ' К'); }
// молекулы: координаты в долях ширины/высоты сосуда, скорость ∝ √T
function gsMolStep(dt, T, hRel) {
  if (!GS.mol.length) for (let i = 0; i < 70; i++) { const a = Math.random() * 7; GS.mol.push({ x: Math.random(), y: Math.random() * 0.4, vx: Math.cos(a), vy: Math.sin(a) }); }
  const sp = 0.55 * Math.sqrt(T / 300);
  GS.mol.forEach(m => { m.x += m.vx * sp * dt; m.y += m.vy * sp * dt * 0.8;
    if (m.x < 0) { m.x = -m.x; m.vx = Math.abs(m.vx); } if (m.x > 1) { m.x = 2 - m.x; m.vx = -Math.abs(m.vx); }
    if (m.y < 0) { m.y = -m.y; m.vy = Math.abs(m.vy); } if (m.y > hRel) { m.y = Math.max(0, 2 * hRel - m.y); m.vy = -Math.abs(m.vy); } });
}

/* ---------- цикл дизеля ---------- */
function gsDiesel() {
  const V1 = 2, p1 = 100, T1 = 320, nu = p1 * V1 / (GS_R * T1), e = GS.eps, r = GS.rho, V2 = V1 / e, V3 = r * V2;
  const T2 = T1 * Math.pow(e, GS_G - 1), p2 = p1 * Math.pow(e, GS_G), T3 = T2 * r, p3 = p2, T4 = T3 * Math.pow(V3 / V1, GS_G - 1), p4 = p3 * Math.pow(V3 / V1, GS_G);
  const Q1 = nu * GS_G * GS_CV * (T3 - T2), Q2 = nu * GS_CV * (T4 - T1), A = Q1 - Q2, eta = A / Q1, etaF = 1 - (Math.pow(r, GS_G) - 1) / (GS_G * Math.pow(e, GS_G - 1) * (r - 1));
  const ph3 = Math.acos(Math.max(-1, Math.min(1, 1 - 2 * (V3 - V2) / (V1 - V2))));
  return { V1, V2, V3, p1, p2, p3, p4, T1, T2, T3, T4, nu, Q1, Q2, A, eta, etaF, etaC: 1 - T1 / T3, ph3 };
}
const GS_PAUSE = 0.6;   // выпуск в нижней мёртвой точке, рад «времени» кривошипа
// состояние по фазе u ∈ [0; 2π + пауза): сжатие (φ: π→2π), впрыск (φ: 0→φ3), расширение (φ3→π), выпуск (пауза)
function gsCycleAt(D, u) {
  const Vp = ph => D.V2 + (D.V1 - D.V2) * (1 - Math.cos(ph)) / 2;
  if (u < Math.PI) { const ph = Math.PI + u, V = Vp(ph); return { leg: 0, ph, V, p: D.p1 * Math.pow(D.V1 / V, GS_G) }; }
  u -= Math.PI;
  if (u < D.ph3) { const V = Vp(u); return { leg: 1, ph: u, V, p: D.p2 }; }
  if (u < Math.PI) { const V = Vp(u); return { leg: 2, ph: u, V, p: D.p3 * Math.pow(D.V3 / V, GS_G) }; }
  const f = Math.min(1, (u - Math.PI) / GS_PAUSE); return { leg: 3, ph: Math.PI, V: D.V1, p: D.p4 + (D.p1 - D.p4) * f };
}

/* ---------- страница ---------- */
function pgGas() {
  return pgHead('Газ в цилиндре', GS.mode === 'iso' ? 'Изопроцессы: давление, объём и температура газа, работа и теплота' : 'Идеальный цикл судового дизеля: сжатие, впрыск, расширение, выпуск', simGuideBtn('gas') + simTabs('gs', [['iso', 'Изопроцессы'], ['diesel', 'Цикл дизеля']], GS.mode)) +
    `<div class="op gs gs-${GS.mode}"><section class="fz-tile op-stage"><canvas id="gs-cv" aria-label="Газ в цилиндре"></canvas><div class="op-tip" id="gs-tip"></div></section>
      <aside class="fz-tile op-side" id="gs-side">${gsPanel()}</aside></div>`;
}
function gsPanel() {
  if (GS.mode === 'iso') return `<div class="op-g"><span class="op-l">Процесс</span><div class="gs-proc">${GS_PROC.map(([k, t, f]) => `<button data-gs="proc" data-v="${k}" class="${GS.proc === k ? 'on' : ''}"><b>${t}</b><small>${f}</small></button>`).join('')}</div></div>
    ${gsDrivesV() ? simRange('gs', 'Vt', 'Объём <i class="m">V</i> (поршень)', GS_VMIN, GS_VMAX, 0.05, GS.Vt, simN(GS.Vt, 2) + ' л') : simRange('gs', 'Tt', 'Температура <i class="m">T</i> (нагреватель)', GS_TMIN, GS_TMAX, 5, GS.Tt, simN(GS.Tt, 0) + ' К')}
    <div class="sh-btns"><button class="btn line" data-gs="zero">${ic('rotate-ccw')} Начать отсчёт</button><button class="btn line" data-gs="reset">${ic('trash-2')} Сбросить</button></div>
    <div class="op-res" id="gs-res">${gsRes()}</div>`;
  return `${simRange('gs', 'eps', 'Степень сжатия <i class="m">ε = V<sub>1</sub>/V<sub>2</sub></i>', 10, 22, 0.5, GS.eps, simN(GS.eps, 1))}
    ${simRange('gs', 'rho', 'Предварительное расширение <i class="m">ρ = V<sub>3</sub>/V<sub>2</sub></i>', 1.2, 3, 0.1, GS.rho, simN(GS.rho, 1))}
    ${simRange('gs', 'spd', 'Скорость показа', 0.2, 2, 0.1, GS.spd, simN(GS.spd, 1) + '×')}
    <button class="btn line" data-gs="play">${ic(GS.play ? 'pause' : 'play')} ${GS.play ? 'Пауза' : 'Пуск'}</button>
    <div class="op-res" id="gs-res">${gsRes()}</div>`;
}
function gsRes() {
  if (GS.mode === 'iso') {
    const p = gsP(GS.V, GS.T), dU = GS_NU * GS_CV * (GS.T - GS.T0), Q = dU + GS.A, P = GS_PROC.find(q => q[0] === GS.proc);
    const law = { T: '<i class="m">pV = const</i> · <i class="m">ΔU = 0</i>, <i class="m">Q = A</i>', P: '<i class="m">V/T = const</i> · <i class="m">A = pΔV</i>', V: '<i class="m">p/T = const</i> · <i class="m">A = 0</i>, <i class="m">Q = ΔU</i>', S: '<i class="m">pV<sup>γ</sup> = const</i>, γ = 1,4 · <i class="m">Q = 0</i>, <i class="m">A = −ΔU</i>' }[GS.proc];
    return `<div class="op-kind"><i class="re">${P[1]}</i>${GS.lim ? `<i class="vi">Предел: ${GS.lim}</i>` : ''}</div>
      <div class="op-nums">${simRow('<i class="m">p</i>', simN(p, 1) + ' кПа') + simRow('<i class="m">V</i>', simN(GS.V, 2) + ' л') + simRow('<i class="m">T</i>', simN(GS.T, 0) + ' К') + simRow('<i class="m">t</i>', simN(GS.T - 273, 0) + ' °C') +
        simRow('Работа газа <i class="m">A</i>', simN(GS.A, 1) + ' Дж') + simRow('<i class="m">ΔU</i>', simN(dU, 1) + ' Дж') + simRow('Теплота <i class="m">Q</i>', simN(Math.abs(Q) < 0.05 ? 0 : Q, 1) + ' Дж') + simRow('Газ', 'воздух, 0,06 моль')}</div>
      <p class="op-f">${law} · <i class="m">Q = ΔU + A</i>. <i class="m">Q</i> &gt; 0 - газ получил теплоту, <i class="m">A</i> &gt; 0 - газ совершил работу.</p>`;
  }
  const D = gsDiesel();
  return `<div class="op-kind"><i class="re">КПД цикла ${simN(D.eta * 100, 1)} %</i></div>
    <div class="op-nums">${simRow('<i class="m">T</i> после сжатия', simN(D.T2, 0) + ' К') + simRow('<i class="m">p</i> после сжатия', simN(D.p2 / 1000, 2) + ' МПа') + simRow('<i class="m">T</i><sub>max</sub>', simN(D.T3, 0) + ' К') + simRow('<i class="m">T</i> выпуска', simN(D.T4, 0) + ' К') +
      simRow('Теплота <i class="m">Q</i><sub>1</sub>', simN(D.Q1, 0) + ' Дж') + simRow('Отдано <i class="m">Q</i><sub>2</sub>', simN(D.Q2, 0) + ' Дж') + simRow('Работа за цикл', simN(D.A, 0) + ' Дж') + simRow('КПД Карно', simN(D.etaC * 100, 1) + ' %')}</div>
    <p class="op-f"><i class="m">η = 1 − (ρ<sup>γ</sup> − 1) / (γ ε<sup>γ−1</sup> (ρ − 1))</i>. Воздух сжат до ${simN(D.T2, 0)} К - топливо при впрыске воспламеняется само, без свечи. Больше <i class="m">ε</i> - выше КПД.</p>`;
}

/* ---------- рисование ---------- */
const gsHot = T => { const f = Math.max(0, Math.min(1, (T - 200) / 700)); return [Math.round(70 + 185 * f), Math.round(130 - 60 * f), Math.round(230 - 190 * f)]; };
function gsFrame(dt, now, cv) {
  GS.t += dt; const { x, W, H } = simCanvas(cv), C = simCss();
  if (GS.mode === 'iso') { gsIsoStep(dt); gsDrawIso(x, W, H, C, dt); } else { if (GS.play) { GS.u = (GS.u + dt * GS.spd * 1.6) % (2 * Math.PI + GS_PAUSE); } gsDrawDiesel(x, W, H, C, dt); }
  if (now - GS.uiT > 200) { GS.uiT = now; const e = document.getElementById('gs-res'); if (e) { const h = gsRes(); if (e.innerHTML !== h) e.innerHTML = h; } }
}
function gsTip(t) { const e = document.getElementById('gs-tip'); if (e && e.textContent !== t) e.textContent = t; }
// pV-диаграмма в прямоугольнике; возвращает преобразование
function gsAxes(x, X0, Y0, w, h, Vmax, pmax, C, vUnit, pUnit, pDiv) {
  const X = V => X0 + V / Vmax * w, Y = p => Y0 + h - p / pmax * h;
  x.strokeStyle = C.tx; x.lineWidth = 1.5; x.beginPath(); x.moveTo(X0, Y0 - 6); x.lineTo(X0, Y0 + h); x.lineTo(X0 + w + 6, Y0 + h); x.stroke();
  x.font = '600 10.5px "Golos UI", sans-serif'; x.fillStyle = C.mute; x.textAlign = 'right';
  const ps = pmax / 5; for (let i = 1; i <= 5; i++) { const yy = Y(i * ps); x.fillRect(X0 - 4, yy, 4, 1); x.fillText(simN(i * ps / (pDiv || 1), pDiv ? 1 : 0), X0 - 7, yy + 4); }
  x.textAlign = 'center'; const vs = Vmax > 2.5 ? 0.5 : 0.25; for (let v = vs; v <= Vmax + 1e-9; v += vs) { x.fillRect(X(v), Y0 + h, 1, 4); x.fillText(simN(v, 2), X(v), Y0 + h + 15); }
  x.font = '700 12px "Golos UI", sans-serif'; x.fillStyle = C.tx; x.textAlign = 'left'; x.fillText('p, ' + pUnit, X0 + 6, Y0 - 2); x.textAlign = 'right'; x.fillText('V, ' + vUnit, X0 + w + 6, Y0 + h - 8);
  return { X, Y };
}
function gsCylinder(x, cx, by, cw, hMax, hGas, T, C, opts) {   // вертикальный цилиндр, поршень сверху, газ - точками
  const x0 = cx - cw / 2, ty = by - hGas, [r, g, b] = gsHot(T);
  if (opts.bath) { x.fillStyle = C.dark ? 'rgba(60,150,220,.18)' : 'rgba(60,150,220,.16)'; x.fillRect(x0 - 22, by - hMax - 6, cw + 44, hMax + 18); x.font = '600 11px "Golos UI", sans-serif'; x.fillStyle = C.cold; x.textAlign = 'center'; x.fillText('термостат: T = const', cx, by + 26); }
  if (opts.insul) { x.fillStyle = C.dark ? '#3A3F49' : '#C9CED6'; x.fillRect(x0 - 14, by - hMax - 4, 14, hMax + 18); x.fillRect(x0 + cw, by - hMax - 4, 14, hMax + 18); x.fillRect(x0 - 14, by, cw + 28, 12); x.font = '600 11px "Golos UI", sans-serif'; x.fillStyle = C.mute; x.textAlign = 'center'; x.fillText('теплоизоляция: Q = 0', cx, by + 28); }
  x.fillStyle = `rgba(${r},${g},${b},.16)`; x.fillRect(x0, ty, cw, hGas);
  gsMolStep(opts.dt, T, 1); x.fillStyle = `rgb(${r},${g},${b})`; GS.mol.forEach(m => { x.beginPath(); x.arc(x0 + 5 + m.x * (cw - 10), by - 5 - m.y * (hGas - 10), 3, 0, 7); x.fill(); });
  x.strokeStyle = C.dark ? '#AEB8C6' : '#4E5B6E'; x.lineWidth = 3; x.beginPath(); x.moveTo(x0, by - hMax); x.lineTo(x0, by); x.lineTo(x0 + cw, by); x.lineTo(x0 + cw, by - hMax); x.stroke();
  // поршень и шток
  x.fillStyle = C.dark ? '#7D8899' : '#7E8A9B'; x.fillRect(x0 + 2, ty - 16, cw - 4, 16); x.fillStyle = C.dark ? '#5E6878' : '#6B7686'; x.fillRect(cx - 5, ty - 16 - 60, 10, 60);
  if (opts.weight) { x.fillStyle = C.dark ? '#4A5160' : '#3E4757'; simRR(x, cx - 34, ty - 16 - 60 - 34, 68, 34, 5); x.fill(); x.fillStyle = '#fff'; x.font = '700 12px "Golos UI", sans-serif'; x.textAlign = 'center'; x.fillText('груз', cx, ty - 16 - 60 - 12); }
  if (opts.pins) { x.fillStyle = '#E5484D'; x.fillRect(x0 - 10, ty - 22, 16, 6); x.fillRect(x0 + cw - 6, ty - 22, 16, 6); x.font = '600 11px "Golos UI", sans-serif'; x.fillStyle = C.mute; x.textAlign = 'center'; x.fillText('поршень закреплён', cx, ty - 92); }
  return ty;
}
function gsGauge(x, cx, cy, r, val, max, lbl, C) {   // стрелочный прибор
  x.fillStyle = C.dark ? '#EEF1F5' : '#fff'; x.strokeStyle = C.dark ? '#8693A6' : '#5D6B7E'; x.lineWidth = 2.5; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); x.stroke();
  x.strokeStyle = '#2B3A55'; x.lineWidth = 1.2; for (let i = 0; i <= 10; i++) { const a = Math.PI * (0.75 + 1.5 * i / 10); x.beginPath(); x.moveTo(cx + Math.cos(a) * r * 0.78, cy + Math.sin(a) * r * 0.78); x.lineTo(cx + Math.cos(a) * r * 0.92, cy + Math.sin(a) * r * 0.92); x.stroke(); }
  const a = Math.PI * (0.75 + 1.5 * Math.max(0, Math.min(1, val / max))); x.strokeStyle = '#E4571B'; x.lineWidth = 2.5; x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + Math.cos(a) * r * 0.8, cy + Math.sin(a) * r * 0.8); x.stroke();
  x.fillStyle = '#2B3A55'; x.font = '700 10px "Golos UI", sans-serif'; x.textAlign = 'center'; x.fillText(lbl, cx, cy + r * 0.55);
}
function gsThermo(x, X, top, bot, T, C) {
  const f = Math.max(0, Math.min(1, (T - GS_TMIN) / (GS_TMAX - GS_TMIN))); x.fillStyle = C.dark ? '#EEF1F5' : '#fff'; x.strokeStyle = C.dark ? '#8693A6' : '#5D6B7E'; x.lineWidth = 2; simRR(x, X - 7, top, 14, bot - top, 7); x.fill(); x.stroke();
  x.beginPath(); x.arc(X, bot + 6, 11, 0, 7); x.fillStyle = '#E5484D'; x.fill(); x.stroke(); x.fillRect(X - 3, top + 6 + (bot - top - 6) * (1 - f), 6, (bot - top - 6) * f + 4);
  x.font = '700 12px "Golos UI", sans-serif'; x.fillStyle = C.tx; x.textAlign = 'center'; x.fillText(simN(T, 0) + ' К', X, top - 8);
}
function gsDrawIso(x, W, H, C, dt) {
  const cw = Math.min(150, W * 0.16), cx = W * 0.17, by = H - 60, hMax = Math.min(H - 220, 380), hGas = GS.V / GS_VMAX * hMax;
  const ty = gsCylinder(x, cx, by, cw, hMax, hGas, GS.T, C, { dt, bath: GS.proc === 'T', insul: GS.proc === 'S', weight: GS.proc === 'P', pins: GS.proc === 'V' });
  GS.geo = { cx, by, cw, hMax, ty };
  // нагреватель/охладитель
  if (!gsDrivesV()) { const d = GS.Tt - GS.T; if (Math.abs(d) > 1) { const hot = d > 0; for (let i = 0; i < 5; i++) { const fx = cx - cw / 2 + cw * (i + 0.5) / 5, fl = 14 + 8 * Math.sin(GS.t * 12 + i * 2); x.fillStyle = hot ? `rgba(255,${120 + i * 20},40,.9)` : 'rgba(110,190,255,.9)'; x.beginPath(); x.moveTo(fx - 7, by + 22); x.quadraticCurveTo(fx, by + 22 - fl * (hot ? 1.6 : 0.6), fx + 7, by + 22); x.fill(); }
    x.font = '600 11px "Golos UI", sans-serif'; x.fillStyle = hot ? '#E4571B' : C.cold; x.textAlign = 'center'; x.fillText(hot ? 'нагрев' : 'охлаждение', cx, by + 42); } }
  gsGauge(x, cx + cw / 2 + 62, by - hMax + 30, 34, gsP(GS.V, GS.T), GS_PMAX, simN(gsP(GS.V, GS.T), 0) + ' кПа', C);
  gsThermo(x, cx + cw / 2 + 62, by - hMax + 110, by - 16, GS.T, C);
  // pV-диаграмма с изотермами
  const X0 = W * 0.43, Y0 = 56, w = W * 0.52, h = H - 130, A = gsAxes(x, X0, Y0, w, h, 3.2, GS_PMAX, C, 'л', 'кПа');
  x.save(); x.beginPath(); x.rect(X0, Y0 - 6, w + 6, h + 6); x.clip();
  for (let T = 200; T <= 900; T += 100) { x.strokeStyle = C.dark ? 'rgba(255,255,255,.12)' : 'rgba(40,60,90,.13)'; x.lineWidth = 1; x.beginPath(); for (let V = 0.2; V <= 3.2; V += 0.04) { const yy = A.Y(gsP(V, T)); V === 0.2 ? x.moveTo(A.X(V), yy) : x.lineTo(A.X(V), yy); } x.stroke(); if (T % 200 === 100) { const vl = 3.05, yl = A.Y(gsP(vl, T)); x.font = '600 10px "Golos UI", sans-serif'; x.fillStyle = C.mute; x.textAlign = 'right'; x.fillText(T + ' К', A.X(vl), yl - 3); } }
  if (GS.tr.length > 1) {
    x.beginPath(); x.moveTo(A.X(GS.tr[0][0]), A.Y(0)); GS.tr.forEach(([V, p]) => x.lineTo(A.X(V), A.Y(p))); x.lineTo(A.X(GS.tr[GS.tr.length - 1][0]), A.Y(0)); x.closePath(); x.fillStyle = GS.A >= 0 ? 'rgba(228,87,27,.14)' : 'rgba(47,111,176,.16)'; x.fill();
    x.strokeStyle = C.acc; x.lineWidth = 3; x.beginPath(); GS.tr.forEach(([V, p], i) => i ? x.lineTo(A.X(V), A.Y(p)) : x.moveTo(A.X(V), A.Y(p))); x.stroke();
  }
  x.restore();
  const p = gsP(GS.V, GS.T); x.fillStyle = C.acc; x.beginPath(); x.arc(A.X(GS.V), A.Y(p), 6.5, 0, 7); x.fill(); x.strokeStyle = '#fff'; x.lineWidth = 2; x.stroke();
  if (GS.tr.length > 1 && Math.abs(GS.A) > 0.5) simLabel(x, 'площадь = работа газа ' + simN(GS.A, 0) + ' Дж', X0 + w - 4, Y0 + h - 14, C.acc, C, 'right');
  gsTip(GS.lim ? 'Дальше нельзя: ' + GS.lim + ' вышли бы за пределы опыта. Нажмите «Сбросить» или идите в другую сторону.' : gsDrivesV() ? 'Тяните поршень вверх и вниз мышью (или ползунком «Объём») и следите за путём на pV-диаграмме.' : 'Меняйте температуру ползунком «Температура»: нагреватель под цилиндром греет или охлаждает газ.');
}
function gsDrawDiesel(x, W, H, C, dt) {
  const D = gsDiesel(), s = gsCycleAt(D, GS.u), T = s.p * s.V / (D.nu * GS_R);   // кПа·л = Дж
  // двигатель: цилиндр, головка с форсункой, поршень, шатун, кривошип
  const cx = W * 0.2, cw = Math.min(130, W * 0.13), top = 70, stroke = Math.min(H * 0.26, 190), rc = stroke / 2, hc = stroke / (D.V1 - D.V2) * D.V2;   // hc - высота камеры сгорания
  const pistY = top + hc + (s.V - D.V2) / (D.V1 - D.V2) * stroke, crankY = top + hc + stroke + rc + Math.min(100, H * 0.12);
  const [r, g, b] = gsHot(T), x0 = cx - cw / 2;
  x.fillStyle = `rgba(${r},${g},${b},${0.18 + 0.5 * Math.min(1, (T - 300) / 1800)})`; x.fillRect(x0, top, cw, pistY - top);
  if (s.leg === 1) { for (let i = 0; i < 18; i++) { const a = (Math.random() - 0.5) * 1.1 + Math.PI / 2, l = 10 + Math.random() * (pistY - top - 8); x.fillStyle = `rgba(255,${150 + Math.random() * 80 | 0},40,.7)`; x.beginPath(); x.arc(cx + Math.cos(a) * l * 0.6, top + 8 + Math.sin(a) * l * 0.8, 2 + Math.random() * 3, 0, 7); x.fill(); } }
  if (s.leg === 3) { for (let i = 0; i < 8; i++) { x.fillStyle = `rgba(140,140,150,${0.5 - i * 0.05})`; x.beginPath(); x.arc(x0 + cw + 18 + i * 9 + Math.sin(GS.t * 5 + i) * 3, top - 8 - i * 7, 6 + i, 0, 7); x.fill(); } }
  x.strokeStyle = C.dark ? '#AEB8C6' : '#4E5B6E'; x.lineWidth = 4; x.beginPath(); x.moveTo(x0, top + hc + stroke + 30); x.lineTo(x0, top); x.lineTo(x0 + cw, top); x.lineTo(x0 + cw, top + hc + stroke + 30); x.stroke();
  x.fillStyle = C.dark ? '#5E6878' : '#6B7686'; x.fillRect(cx - 6, top - 22, 12, 22); x.fillRect(x0 + cw - 20, top - 12, 14, 12);
  x.font = '600 10.5px "Golos UI", sans-serif'; x.fillStyle = C.mute; x.textAlign = 'center'; x.fillText('форсунка', cx, top - 28); x.textAlign = 'left'; x.fillText('выпуск', x0 + cw - 4, top - 16);
  const pY = pistY; x.fillStyle = C.dark ? '#8C97A8' : '#7E8A9B'; simRR(x, x0 + 3, pY, cw - 6, 46, 4); x.fill(); x.fillStyle = C.dark ? '#69717F' : '#5C6676'; for (let i = 0; i < 3; i++) x.fillRect(x0 + 3, pY + 7 + i * 7, cw - 6, 2.5);
  const pinPY = crankY - rc * Math.cos(s.ph), pinPX = cx + rc * Math.sin(s.ph);   // φ = 0 - палец кривошипа вверху (верхняя мёртвая точка)
  x.strokeStyle = C.dark ? '#B9C3D1' : '#4A5568'; x.lineWidth = 9; x.lineCap = 'round'; x.beginPath(); x.moveTo(cx, pY + 28); x.lineTo(pinPX, pinPY); x.stroke(); x.lineCap = 'butt';
  x.fillStyle = C.dark ? '#59626F' : '#6B7686'; x.beginPath(); x.arc(cx, crankY, rc + 18, 0, 7); x.fill(); x.strokeStyle = C.dark ? '#B9C3D1' : '#3E4757'; x.lineWidth = 12; x.beginPath(); x.moveTo(cx, crankY); x.lineTo(pinPX, pinPY); x.stroke();
  x.fillStyle = '#E4571B'; x.beginPath(); x.arc(pinPX, pinPY, 6, 0, 7); x.fill(); x.fillStyle = C.panel; x.beginPath(); x.arc(cx, crankY, 6, 0, 7); x.fill();
  const legT = ['1→2 сжатие (адиабата)', '2→3 впрыск и горение (p = const)', '3→4 расширение - рабочий ход (адиабата)', '4→1 выпуск (V = const)'][s.leg];
  simLabel(x, legT, cx, Math.min(H - 12, crankY + rc + 40), [C.cold, '#E4571B', C.acc, C.mute][s.leg], C, 'center');
  gsGauge(x, x0 + cw + 64, top + 70, 32, T, 2600, simN(T, 0) + ' К', C);
  // pV-диаграмма цикла
  const X0 = W * 0.44, Y0 = 56, w = W * 0.5, h = H - 130, pm = Math.ceil(D.p2 * 1.15 / 1000) * 1000, A = gsAxes(x, X0, Y0, w, h, Math.ceil(D.V1 * 1.1 * 4) / 4, pm, C, 'л', 'МПа', 1000);
  const legPts = (lg, n) => { const out = []; for (let i = 0; i <= n; i++) { const st = gsCycleAt(D, lg === 0 ? Math.PI * i / n : lg === 1 ? Math.PI + D.ph3 * i / n : lg === 2 ? Math.PI + D.ph3 + (Math.PI - D.ph3) * i / n : 2 * Math.PI + GS_PAUSE * i / n); out.push([A.X(st.V), A.Y(st.p)]); } return out; };
  const all = [0, 1, 2, 3].map(l => legPts(l, 60));
  x.beginPath(); all.flat().forEach((p, i) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.closePath(); x.fillStyle = 'rgba(228,87,27,.13)'; x.fill();
  const cols = [C.cold, '#E4571B', C.acc, C.mute]; all.forEach((pts, l) => { x.strokeStyle = cols[l]; x.lineWidth = l === s.leg ? 4 : 2.5; x.beginPath(); pts.forEach((p, i) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.stroke(); });
  [[D.V1, D.p1, '1'], [D.V2, D.p2, '2'], [D.V3, D.p3, '3'], [D.V1, D.p4, '4']].forEach(([V, p, t]) => { x.fillStyle = C.tx; x.beginPath(); x.arc(A.X(V), A.Y(p), 4, 0, 7); x.fill(); x.font = '800 13px "Golos UI", sans-serif'; x.textAlign = 'left'; x.fillText(t, A.X(V) + 7, A.Y(p) - 6); });
  x.fillStyle = cols[s.leg]; x.beginPath(); x.arc(A.X(s.V), A.Y(s.p), 7, 0, 7); x.fill(); x.strokeStyle = '#fff'; x.lineWidth = 2; x.stroke();
  simLabel(x, 'площадь цикла = работа ' + simN(D.A, 0) + ' Дж', X0 + w - 4, Y0 + 20, C.acc, C, 'right');
  gsTip('Меняйте ε и ρ - следите за КПД. Площадь цикла - работа за оборот.');
}

/* ---------- управление ---------- */
function gsSet(k, v) {
  if (k === 'mode') { GS.mode = v; render(); return; }
  if (k === 'proc') { GS.proc = v; gsReset(true); const p = document.getElementById('gs-side'); if (p) p.innerHTML = gsPanel(); return; }
  if (k === 'Vt') { GS.Vt = +v; simOut('gs', k, simN(+v, 2) + ' л'); }
  if (k === 'Tt') { GS.Tt = +v; simOut('gs', k, simN(+v, 0) + ' К'); }
  if (k === 'zero') gsReset(true);
  if (k === 'reset') { gsReset(false); const p = document.getElementById('gs-side'); if (p) p.innerHTML = gsPanel(); }
  if (k === 'eps' || k === 'rho') { GS[k] = +v; simOut('gs', k, simN(+v, 1)); }
  if (k === 'spd') { GS.spd = +v; simOut('gs', k, simN(+v, 1) + '×'); }
  if (k === 'play') { GS.play = !GS.play; const p = document.getElementById('gs-side'); if (p) p.innerHTML = gsPanel(); }
}
function gsMount() {
  const cv = document.getElementById('gs-cv'); if (!cv || cv.dataset.on) return; cv.dataset.on = '1';
  if (!GS.on) { GS.on = 1; simEvents('gs', 'gas', gsSet); gsReset(true); }
  const onPiston = p => { const G = GS.geo; return G && GS.mode === 'iso' && Math.abs(p[0] - G.cx) < G.cw / 2 + 10 && p[1] > G.ty - 90 && p[1] < G.ty + 10; };
  cv.addEventListener('pointerdown', e => { const p = simPos(cv, e); if (!onPiston(p)) return; if (!gsDrivesV()) return toast(GS.proc === 'V' ? 'В изохорном процессе поршень закреплён' : 'В изобарном процессе поршень двигает сам газ: меняйте температуру'); GS.drag = { dy: p[1] - GS.geo.ty }; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', e => { const p = simPos(cv, e), G = GS.geo; if (!GS.drag) { cv.style.cursor = onPiston(p) && gsDrivesV() ? 'ns-resize' : ''; return; }
    GS.Vt = Math.max(GS_VMIN, Math.min(GS_VMAX, Math.round((G.by - (p[1] - GS.drag.dy)) / G.hMax * GS_VMAX * 20) / 20)); gsSync(); });
  const up = () => { GS.drag = null; }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  simRun(GS, 'gas', gsFrame);
}
SIM_MOUNT.gas = gsMount;
