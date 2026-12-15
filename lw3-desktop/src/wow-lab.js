/* =====================================================================
   «Вау» в работах и конспектах:
   п. 36. «Рентген» в лабораторных: кнопка на правой панели показывает то, чего не видно глазом
          (молекулы и температуру газа в ЛР 3, силы и энергию в ЛР 2, поток электронов в проводах ЛР 4–14).
          Только картинка, без чисел, которые нужно получить в работе.
   п. 40. Живые формулы в конспектах: у законов кнопка «Живой график» - ползунки и график.
   ===================================================================== */
const WX = { on: false, raf: 0, wires: [], leW: 0, t0: performance.now() };
const wxCv = () => $('#l3-cv') || $('#l2-cv') || $('#le-cv');
const wxCtx = id => { const cv = $(id); if (!cv) return null; const k = cv.getBoundingClientRect().width / 580 || 1, dpr = Math.min(2.5, devicePixelRatio || 1);
  const c = cv.getContext('2d'); c.setTransform(dpr * k, 0, 0, dpr * k, 0, 0); return c; };
const wxNow = () => (performance.now() - WX.t0) / 1000;
function wxLabel(c, lines, x = 12, y = 12) {   // табличка «рентгена» в углу сцены
  c.save(); c.font = '700 11px "Golos UI", system-ui'; const w = Math.max(...lines.map(l => c.measureText(l).width)) + 34, h = 16 + lines.length * 15;
  c.fillStyle = 'rgba(4,14,30,.78)'; c.strokeStyle = 'rgba(110,200,255,.55)'; c.lineWidth = 1; c.beginPath(); c.rect(x, y, w, h); c.fill(); c.stroke();
  c.fillStyle = '#7FD6FF'; c.beginPath(); c.arc(x + 13, y + 15, 4, 0, 7); c.fill();
  c.textAlign = 'left'; c.textBaseline = 'middle'; lines.forEach((l, i) => { c.fillStyle = i ? '#CFE9FF' : '#7FD6FF'; c.font = (i ? '600 ' : '800 ') + '11px "Golos UI", system-ui'; c.fillText(l, x + 24, y + 15 + i * 15); });
  c.restore();
}
function wxVeil(c, a = .42) { c.save(); c.fillStyle = `rgba(2,10,26,${a})`; c.fillRect(0, 0, 580, 452);
  c.strokeStyle = 'rgba(110,200,255,.06)'; c.lineWidth = 1; for (let y = 0; y < 452; y += 4) { c.beginPath(); c.moveTo(0, y + .5); c.lineTo(580, y + .5); c.stroke(); } c.restore(); }
const wxArrow = (c, x1, y1, x2, y2, col, w = 3) => { const a = Math.atan2(y2 - y1, x2 - x1); c.save(); c.strokeStyle = c.fillStyle = col; c.lineWidth = w; c.lineCap = 'round';
  c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2 - Math.cos(a) * 7, y2 - Math.sin(a) * 7); c.stroke(); c.beginPath(); c.moveTo(x2, y2); c.lineTo(x2 - Math.cos(a - .45) * 11, y2 - Math.sin(a - .45) * 11); c.lineTo(x2 - Math.cos(a + .45) * 11, y2 - Math.sin(a + .45) * 11); c.closePath(); c.fill(); c.restore(); };

/* ---------- ЛР 3: газ в баллоне - молекулы окрашены по температуре, со следами; процесс назван словами ---------- */
if (typeof l3Draw === 'function') {
  const _l3 = l3Draw;
  l3Draw = function () {
    _l3.apply(this, arguments); if (!WX.on || !L3D.mol) return; const c = wxCtx('#l3-cv'); if (!c) return;
    const S = L3S, V = L3V, th = Number.isFinite(V.th) ? V.th : 0, f = Math.max(.25, Math.min(2.2, 1 + th / .006 * .9));
    wxVeil(c, .5);
    c.save(); l3BalloonPath(c); c.clip();
    const hot = Math.max(-1, Math.min(1, th / .012)), g = c.createRadialGradient(236, 280, 10, 236, 280, 170);
    g.addColorStop(0, hot >= 0 ? `rgba(255,120,60,${.12 + .3 * hot})` : `rgba(70,150,255,${.12 - .3 * hot})`); g.addColorStop(1, 'rgba(20,60,120,.18)'); c.fillStyle = g; c.fillRect(120, 120, 240, 300);
    const col = hot >= 0 ? `hsl(${45 - 45 * hot},100%,${62 + 8 * hot}%)` : `hsl(${200 - 20 * hot},100%,${70}%)`;
    c.lineCap = 'round';
    for (const p of L3D.mol) { const len = 7 * p.s * f; c.strokeStyle = col; c.globalAlpha = .35; c.lineWidth = 2.2; c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x - Math.cos(p.a) * len, p.y - Math.sin(p.a) * len); c.stroke();
      c.globalAlpha = 1; c.fillStyle = col; c.beginPath(); c.arc(p.x, p.y, 2.6, 0, 7); c.fill(); }
    c.restore();
    c.save(); l3BalloonPath(c); c.strokeStyle = 'rgba(127,214,255,.9)'; c.lineWidth = 2; c.shadowColor = '#7FD6FF'; c.shadowBlur = 12; c.stroke(); c.restore();
    const pumping = V.pump && S.kOpen && !S.k0Open, out = S.k0Open && (V.hiss || 0) > .02;
    const proc = pumping ? 'Накачка: газ сжимается и нагревается' : out ? 'Выпуск: адиабатное расширение, газ остывает' : Math.abs(th) > .0004 ? (th > 0 ? 'Газ остывает через стенки до комнатной' : 'Газ нагревается через стенки до комнатной') : 'Равновесие с комнатой';
    wxLabel(c, ['Рентген: молекулы воздуха', proc, th > .0004 ? 'Теплее комнаты - молекулы быстрее' : th < -.0004 ? 'Холоднее комнаты - молекулы медленнее' : 'Температура как в комнате']);
  };
}

/* ---------- ЛР 2: маятник Обербека - силы на грузе, вращение крестовины, куда уходит энергия ---------- */
if (typeof l2Draw === 'function') {
  const _l2 = l2Draw;
  l2Draw = function () {
    _l2.apply(this, arguments); if (!WX.on) return; const c = wxCtx('#l2-cv'); if (!c) return;
    const S = L2S, CX = 440, Ys = 398, yAt = hm => Ys - hm * L2.K, h = S.h || .5, s = L2V.s, sm = s * h, wy = yAt(h - sm), x = CX - 40 + 9;
    const plates = (L2V.anim && L2V.anim.plates != null) ? L2V.anim.plates : S.plates, wTop = wy - 26 - (plates || 0) * 5, moving = !!L2V.anim;
    wxVeil(c, .45);
    const mid = (wy + wTop) / 2;
    wxArrow(c, x, mid, x, mid + 58, '#FF6B6B', 3.2); wxArrow(c, x, wTop, x, wTop - (moving ? 44 : 58), '#7FD6FF', 3.2);
    c.save(); c.font = '800 12px "Golos UI", system-ui'; c.textBaseline = 'middle'; c.fillStyle = '#FF9B9B'; c.fillText('mg', x + 10, mid + 46); c.fillStyle = '#9FE3FF'; c.fillText('T', x + 10, wTop - 36);
    if (moving) { c.fillStyle = '#F2B544'; c.fillText('a', x - 26, mid + 24); } c.restore();
    if (moving) wxArrow(c, x - 16, mid, x - 16, mid + 30, '#F2B544', 2.4);
    // вращение крестовины
    const OX = 170, OY = 175; if (moving) { const a0 = wxNow() * 3 % 6.283; c.save(); c.strokeStyle = '#F2B544'; c.lineWidth = 3; c.shadowColor = '#F2B544'; c.shadowBlur = 8; c.beginPath(); c.arc(OX, OY, 128, a0, a0 + 1.6); c.stroke(); c.restore();
      wxArrow(c, OX + Math.cos(a0 + 1.5) * 128, OY + Math.sin(a0 + 1.5) * 128, OX + Math.cos(a0 + 1.65) * 128, OY + Math.sin(a0 + 1.65) * 128, '#F2B544', 3); }
    // энергия: столбики без чисел
    const bx = 30, by = 236, bw = 20, bh = 90, ep = 1 - s, ek = moving ? s * .08 : 0, er = moving ? s * .92 : 0;
    c.save(); c.fillStyle = 'rgba(4,14,30,.78)'; c.fillRect(bx - 10, by - 22, 3 * (bw + 16) + 6, bh + 44); c.font = '700 10px "Golos UI", system-ui'; c.textAlign = 'center';
    [['Eп', ep, '#7FD6FF'], ['Eк', ek, '#5AD3A0'], ['Eвр', er, '#F2B544']].forEach(([t, v, col], i) => { const X = bx + i * (bw + 16);
      c.fillStyle = 'rgba(255,255,255,.08)'; c.fillRect(X, by, bw, bh); c.fillStyle = col; c.fillRect(X, by + bh * (1 - v), bw, bh * v); c.fillStyle = '#CFE9FF'; c.fillText(t, X + bw / 2, by + bh + 12); });
    c.fillStyle = '#7FD6FF'; c.textAlign = 'left'; c.fillText('Энергия груза', bx - 4, by - 11); c.restore();
    wxLabel(c, ['Рентген: силы и энергия', moving ? 'Груз падает: mg больше натяжения нити T' : 'Груз неподвижен: mg и T уравновешены', moving ? 'Энергия уходит во вращение крестовины' : s < .01 ? 'Поднятый груз запас энергию Eп' : 'Груз внизу: запас Eп израсходован'], 12, 12);
  };
}

/* ---------- ЛР 4–14: провода - поток электронов, пока установка включена ---------- */
if (typeof leWire === 'function' && typeof leDraw === 'function') {
  const _lw = leWire, _ld = leDraw;
  leWire = function (c, pts, col) { _lw.apply(this, arguments); if (pts && pts.length > 1) WX.wires.push(pts); };
  leDraw = function () {
    WX.wires = []; _ld.apply(this, arguments); WX.leW = WX.wires.length; if (!WX.on || !WX.leW) return; const c = wxCtx('#le-cv'); if (!c) return;
    const on = !!(LES && LES.rig && LES.rig.on), t = wxNow();
    wxVeil(c, .55);
    const bez = (p0, p1, p2, p3, u) => { const v = 1 - u; return v * v * v * p0 + 3 * v * v * u * p1 + 3 * v * u * u * p2 + u * u * u * p3; };
    c.save(); c.lineCap = 'round'; c.lineJoin = 'round';
    for (const pts of WX.wires) {
      const P = []; for (let i = 1; i < pts.length; i++) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], my = (y0 + y1) / 2 + 18;
        for (let k = 0; k <= 16; k++) { const u = k / 16; P.push([bez(x0, x0, x1, x1, u), bez(y0, my, my, y1, u)]); } }
      c.strokeStyle = on ? 'rgba(127,214,255,.55)' : 'rgba(127,214,255,.22)'; c.lineWidth = 5; c.shadowColor = '#7FD6FF'; c.shadowBlur = on ? 10 : 0;
      c.beginPath(); P.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); c.shadowBlur = 0;
      const L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
      const tot = L[L.length - 1]; if (tot < 4) continue;
      c.fillStyle = on ? '#E8F7FF' : 'rgba(200,230,255,.45)';
      for (let d = (on ? (t * 46) % 14 : 0); d < tot; d += 14) { let j = 1; while (j < L.length - 1 && L[j] < d) j++; const u = (d - L[j - 1]) / ((L[j] - L[j - 1]) || 1);
        const x = P[j - 1][0] + (P[j][0] - P[j - 1][0]) * u, y = P[j - 1][1] + (P[j][1] - P[j - 1][1]) * u; c.beginPath(); c.arc(x, y, on ? 2 : 1.6, 0, 7); c.fill(); }
    }
    c.restore();
    wxLabel(c, ['Рентген: электроны в проводах', on ? 'Установка включена: заряды движутся по цепи' : 'Установка выключена: электроны стоят на месте', 'Показано условно: настоящая скорость - доли мм/с'], 12, 12);
  };
}
function wxLoop() { if (!WX.on || !$('#le-cv')) { WX.raf = 0; return; } leDraw(); WX.raf = requestAnimationFrame(wxLoop); }
function wxRedraw() {
  if ($('#l3-cv')) { l3Draw(); if (typeof l3Run === 'function') l3Run(); }
  if ($('#l2-cv')) { l2Draw(); if (WX.on && !WX.raf) { const f = () => { if (!WX.on || !$('#l2-cv')) { WX.raf = 0; return; } if (L2V.anim) { WX.raf = requestAnimationFrame(f); return; } l2Draw(); WX.raf = requestAnimationFrame(f); }; WX.raf = requestAnimationFrame(f); } }
  if ($('#le-cv')) { leDraw(); if (WX.on && !WX.raf) WX.raf = requestAnimationFrame(wxLoop); }
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-xray]'); if (!b) return; e.preventDefault(); e.stopPropagation();
  WX.on = !WX.on; b.classList.toggle('on', WX.on); if (!WX.on) { cancelAnimationFrame(WX.raf); WX.raf = 0; }
  wxRedraw();
});

/* ---------- п. 40. Живые формулы ---------- */
/* у каждого закона: что узнать в формуле (TeX конспекта), ось x, ползунки, функция; без чисел из лабораторных работ */
const LF = [
  { re: /x_0 \+ v_0 t \+ \\frac\{a t\^2\}/, t: 'Равноускоренное движение', y: 'x, м', x: ['t', 'с', 0, 10], p: [['v0', 'v₀, м/с', -10, 10, 2], ['a', 'a, м/с²', -5, 5, 1]], f: (t, P) => P.v0 * t + P.a * t * t / 2, tex: 'x = v_0 t + \\frac{at^2}{2}' },
  { re: /E_к\} = \\frac\{m v\^2\}\{2\}/, t: 'Кинетическая энергия', y: 'Eк, Дж', x: ['v', 'м/с', 0, 30], p: [['m', 'm, кг', .5, 20, 2]], f: (v, P) => P.m * v * v / 2, tex: 'E_к = \\frac{mv^2}{2}' },
  { re: /\\frac\{\|q_1 q_2\|\}\{\\varepsilon r\^2\}/, t: 'Закон Кулона', y: 'F, Н', x: ['r', 'м', .05, 1], p: [['q1', 'q₁, мкКл', .1, 5, 1], ['q2', 'q₂, мкКл', .1, 5, 1], ['e', 'ε', 1, 81, 1]], f: (r, P) => 8.99e9 * P.q1 * P.q2 * 1e-12 / (P.e * r * r), tex: 'F = \\frac{1}{4\\pi\\varepsilon_0}\\frac{|q_1q_2|}{\\varepsilon r^2}' },
  { re: /\\htmlClass\{fq\}\{W\} = \\frac\{CU\^2\}\{2\}/, t: 'Энергия конденсатора', y: 'W, мДж', x: ['U', 'В', 0, 300], p: [['C', 'C, мкФ', 1, 100, 10]], f: (U, P) => P.C * 1e-6 * U * U / 2 * 1e3, tex: 'W = \\frac{CU^2}{2}' },
  { re: /\\frac\{\\mathcal E\}\{R \+ r\}/, t: 'Закон Ома для полной цепи', y: 'I, А', x: ['R', 'Ом', 0, 20], p: [['E', 'ℰ, В', 1, 24, 12], ['r', 'r, Ом', .1, 5, 1]], f: (R, P) => P.E / (R + P.r), tex: 'I = \\frac{\\mathcal E}{R + r}' },
  { re: /1 - e\^\{-tR\/L\}/, t: 'Ток при замыкании цепи с катушкой', y: 'I, А', x: ['t', 'мс', 0, 50], p: [['I0', 'I₀, А', .5, 5, 2], ['R', 'R, Ом', 1, 100, 20], ['L', 'L, Гн', .01, 1, .2]], f: (t, P) => P.I0 * (1 - Math.exp(-t / 1000 * P.R / P.L)), tex: 'I = I_0\\left(1 - e^{-tR/L}\\right)' },
  { re: /\\htmlClass\{fq\}\{W\} = \\frac\{LI\^2\}\{2\}/, t: 'Энергия магнитного поля катушки', y: 'W, Дж', x: ['I', 'А', 0, 10], p: [['L', 'L, Гн', .01, 2, .5]], f: (I, P) => P.L * I * I / 2, tex: 'W = \\frac{LI^2}{2}' },
  { re: /\\htmlClass\{fq\}\{pV\} = \\frac\{m\}\{M\}RT/, t: 'Изотермы идеального газа', y: 'p, кПа', x: ['V', 'л', 1, 50], p: [['n', 'ν, моль', .1, 2, 1], ['T', 'T, К', 100, 600, 300]], f: (V, P) => P.n * 8.314 * P.T / (V / 1000) / 1000, tex: 'pV = \\nu RT' },
  { re: /\\sqrt\{\\frac\{3\\cst\{k\}T\}\{m_0\}\}/, t: 'Средняя квадратичная скорость молекул', y: 'v, м/с', x: ['T', 'К', 50, 1000], p: [['M', 'M, г/моль', 2, 100, 29]], f: (T, P) => Math.sqrt(3 * 8.314 * T / (P.M / 1000)), tex: '\\langle v_{кв}\\rangle = \\sqrt{\\frac{3RT}{M}}' },
  { re: /\\htmlClass\{fq\}\{pV\^\\gamma\} = \\text\{const\}/, t: 'Адиабата и изотерма', y: 'p, кПа', x: ['V', 'л', 1, 10], p: [['g', 'γ', 1.05, 1.67, 1.4], ['p0', 'p₁ при 1 л, кПа', 100, 1000, 500]], f: (V, P) => P.p0 * Math.pow(1 / V, P.g), f2: (V, P) => P.p0 / V, l2: 'изотерма (для сравнения)', tex: 'pV^\\gamma = \\text{const}' },
  { re: /\\htmlClass\{fq\}\{\\eta\} = \\frac\{T_1 - T_2\}\{T_1\}/, t: 'КПД цикла Карно', y: 'η, %', x: ['T₂', 'К', 200, 600], p: [['T1', 'T₁, К', 400, 1500, 900]], f: (T2, P) => Math.max(0, (P.T1 - T2) / P.T1 * 100), tex: '\\eta = \\frac{T_1 - T_2}{T_1}' },
  { re: /\\htmlClass\{fq\}\{x\} = A\\cos\(\\omega_0 t \+ \\varphi_0\)/, t: 'Гармонические колебания', y: 'x, см', x: ['t', 'с', 0, 10], p: [['A', 'A, см', 1, 10, 5], ['w', 'ω₀, рад/с', .5, 6, 2], ['f', 'φ₀, рад', 0, 6.28, 0]], f: (t, P) => P.A * Math.cos(P.w * t + P.f), tex: 'x = A\\cos(\\omega_0 t + \\varphi_0)' },
  { re: /T\} = 2\\pi\\sqrt\{\\frac\{m\}\{k\}\}/, t: 'Период пружинного маятника', y: 'T, с', x: ['m', 'кг', .05, 5], p: [['k', 'k, Н/м', 5, 500, 50]], f: (m, P) => 2 * Math.PI * Math.sqrt(m / P.k), tex: 'T = 2\\pi\\sqrt{\\frac{m}{k}}' },
  { re: /T\} = 2\\pi\\sqrt\{\\frac\{l\}\{g\}\}/, t: 'Период математического маятника', y: 'T, с', x: ['l', 'м', .05, 5], p: [['g', 'g, м/с²', 1.6, 25, 9.81]], f: (l, P) => 2 * Math.PI * Math.sqrt(l / P.g), tex: 'T = 2\\pi\\sqrt{\\frac{l}{g}}', note: 'g = 1,6 - Луна, 9,81 - Земля, 24,8 - Юпитер' },
  { re: /A_0 e\^\{-\\beta t\}\\cos/, t: 'Затухающие колебания', y: 'x, см', x: ['t', 'с', 0, 20], p: [['A', 'A₀, см', 1, 10, 8], ['b', 'β, 1/с', 0, 1, .15], ['w', 'ω, рад/с', .5, 6, 2]], f: (t, P) => P.A * Math.exp(-P.b * t) * Math.cos(P.w * t), f2: (t, P) => P.A * Math.exp(-P.b * t), l2: 'огибающая A₀e^(-βt)', tex: 'x = A_0 e^{-\\beta t}\\cos\\omega t' },
  { re: /Z\} = \\sqrt\{R\^2 \+ \\left\(\\omega L/, t: 'Резонанс в контуре RLC', y: 'Iₘ, мА', x: ['ν', 'Гц', 10, 1000], p: [['R', 'R, Ом', 5, 200, 30], ['L', 'L, мГн', 10, 500, 100], ['C', 'C, мкФ', 1, 50, 10]], f: (nu, P) => { const w = 2 * Math.PI * nu, Z = Math.sqrt(P.R * P.R + Math.pow(w * P.L / 1000 - 1 / (w * P.C * 1e-6), 2)); return 10 / Z * 1000; }, tex: 'I_m = \\frac{U_m}{\\sqrt{R^2 + \\left(\\omega L - \\frac{1}{\\omega C}\\right)^2}}', note: 'Uₘ = 10 В' },
  { re: /\\htmlClass\{fq\}\{\\lambda\} = vT = \\frac\{v\}\{\\nu\}/, t: 'Длина волны', y: 'λ, м', x: ['ν', 'Гц', 20, 2000], p: [['v', 'v, м/с', 100, 5000, 340]], f: (nu, P) => P.v / nu, tex: '\\lambda = \\frac{v}{\\nu}', note: '340 м/с - звук в воздухе, 1500 м/с - в морской воде' },
  { re: /\\htmlClass\{fq\}\{v\} = \\sqrt\{\\frac\{\\gamma RT\}\{M\}\}/, t: 'Скорость звука в газе', y: 'v, м/с', x: ['T', 'К', 150, 600], p: [['g', 'γ', 1.05, 1.67, 1.4], ['M', 'M, г/моль', 2, 100, 29]], f: (T, P) => Math.sqrt(P.g * 8.314 * T / (P.M / 1000)), tex: 'v = \\sqrt{\\frac{\\gamma RT}{M}}' },
  { re: /\\frac\{\\sin\\alpha\}\{\\sin\\beta\}\} = n_\{21\}/, t: 'Преломление света', y: 'β, °', x: ['α', '°', 0, 89], p: [['n', 'n₂₁', .5, 2.5, 1.33]], f: (a, P) => { const s = Math.sin(a * Math.PI / 180) / P.n; return s > 1 ? NaN : Math.asin(s) * 180 / Math.PI; }, tex: '\\frac{\\sin\\alpha}{\\sin\\beta} = n_{21}', note: 'n₂₁ < 1 - свет выходит в менее плотную среду: есть полное отражение' },
  { re: /\\htmlClass\{fq\}\{p_k\} = \\frac\{\\bar k\^k\}\{k!\}e\^\{-\\bar k\}/, t: 'Распределение Пуассона', y: 'pₖ', x: ['k', '', 0, 25], bars: true, p: [['k', 'k̄', .5, 15, 4]], f: (k, P) => { let f = 1; for (let i = 2; i <= k; i++) f *= i; return Math.pow(P.k, k) / f * Math.exp(-P.k); }, tex: 'p_k = \\frac{\\bar k^k}{k!}e^{-\\bar k}' },
  { re: /\\htmlClass\{fq\}\{N\} = N_0 e\^\{-\\lambda t\}/, t: 'Закон радиоактивного распада', y: 'N, %', x: ['t', 'сут', 0, 60], p: [['T', 'T½, сут', 1, 30, 8]], f: (t, P) => 100 * Math.pow(2, -t / P.T), tex: 'N = N_0 e^{-\\lambda t} = N_0\\cdot 2^{-t/T_{1/2}}', note: '8 сут - иод-131, 30 сут - условный изотоп' },
  { re: /\\htmlClass\{fq\}\{P\} = \\frac\{K_\\gamma A\}\{R\^2\}/, t: 'Мощность дозы от точечного источника', y: 'P, отн.', x: ['R', 'м', .2, 5], p: [['A', 'A, отн.', 1, 10, 5]], f: (R, P) => P.A / (R * R), tex: 'P = \\frac{K_\\gamma A}{R^2}', note: 'Вдвое дальше - вчетверо меньше: защита расстоянием' },
  { re: /\\htmlClass\{fq\}\{P\} = P_0 e\^\{-\\mu d\}/, t: 'Ослабление излучения защитой', y: 'P, %', x: ['d', 'см', 0, 30], p: [['mu', 'μ, 1/см', .05, 1.2, .5]], f: (d, P) => 100 * Math.exp(-P.mu * d), tex: 'P = P_0 e^{-\\mu d}', note: 'μ ≈ 0,06 - вода, 0,5 - сталь, 0,7 - свинец (для γ около 1 МэВ, условно)' },
];
let LFC = null;
function lfOpen(i) {
  const L = LF[i]; if (!L) return; LFC = { L, P: Object.fromEntries(L.p.map(p => [p[0], p[4]])), mx: null };
  const sl = L.p.map(([k, t, a, b, v]) => `<label class="lf-s"><span>${esc(t)}</span><input type="range" min="${a}" max="${b}" step="${(b - a) / 200}" value="${v}" data-lf="${k}"><b data-lfv="${k}"></b></label>`).join('');
  modal(`${ic('chart-spline')} ${esc(L.t)}`, `<div class="lf-w"><div class="lf-top"><span class="tx d" data-t="${esc(L.tex)}">${esc(L.tex)}</span>${L.note ? `<small class="mute">${esc(L.note)}</small>` : ''}</div>
    <canvas id="lf-cv"></canvas><div class="lf-ss">${sl}</div><p class="lf-rd" id="lf-rd">Наведите на график - покажу значение в точке.</p></div>`);
  texRender($('#modal')); lfDraw();
  const cv = $('#lf-cv'); cv.addEventListener('pointermove', e => { const r = cv.getBoundingClientRect(); LFC.mx = (e.clientX - r.left) / r.width; lfDraw(); }); cv.addEventListener('pointerleave', () => { LFC.mx = null; lfDraw(); });
}
const lfNum = v => { if (!Number.isFinite(v)) return '-'; const a = Math.abs(v); if (a >= 100) return Math.round(v).toLocaleString('ru-RU'); if (a < 1e-9) return '0';
  return (a >= 10 ? v.toFixed(1) : a >= 1 ? v.toFixed(2) : v.toPrecision(2)).replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '').replace('.', ','); };
function lfDraw() {
  const cv = $('#lf-cv'); if (!cv || !LFC) return; const { L, P } = LFC, dpr = Math.min(2, devicePixelRatio || 1), W = cv.clientWidth || 640, H = cv.clientHeight || 300;
  if (cv.width !== Math.round(W * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
  const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
  const css = getComputedStyle(document.body), tx = css.getPropertyValue('--mute').trim() || '#889', ln = css.getPropertyValue('--line').trim() || '#ccc', acc = css.getPropertyValue('--hot').trim() || '#2B5CD6';
  L.p.forEach(([k]) => { const b = document.querySelector(`[data-lfv="${k}"]`); if (b) b.textContent = lfNum(P[k]); });
  const [xn, xu, x0, x1] = L.x, N = L.bars ? x1 - x0 + 1 : 240, X = [], Y = [], Y2 = [];
  for (let i = 0; i < N; i++) { const x = L.bars ? x0 + i : x0 + (x1 - x0) * i / (N - 1); X.push(x); Y.push(L.f(x, P)); if (L.f2) Y2.push(L.f2(x, P)); }
  const all = Y.concat(Y2).filter(Number.isFinite); let lo = Math.min(0, ...all), hi = Math.max(...all, 1e-9); if (hi - lo < 1e-9) hi = lo + 1; hi += (hi - lo) * .08; if (lo < 0) lo -= (hi - lo) * .05;
  const ml = 58, mr = 16, mt = 14, mb = 36, gx = x => ml + (x - x0) / (x1 - x0 || 1) * (W - ml - mr), gy = y => mt + (1 - (y - lo) / (hi - lo)) * (H - mt - mb);
  c.strokeStyle = ln; c.lineWidth = 1; c.fillStyle = tx; c.font = '12px "Golos UI", system-ui';
  for (let i = 0; i <= 4; i++) { const y = lo + (hi - lo) * i / 4, Y0 = gy(y); c.beginPath(); c.moveTo(ml, Y0); c.lineTo(W - mr, Y0); c.stroke(); c.textAlign = 'right'; c.textBaseline = 'middle'; c.fillText(lfNum(y), ml - 6, Y0); }
  for (let i = 0; i <= 5; i++) { const x = x0 + (x1 - x0) * i / 5; c.textAlign = 'center'; c.textBaseline = 'top'; c.fillText(lfNum(x), gx(x), H - mb + 6); }
  c.textAlign = 'right'; c.fillText(`${xn}${xu ? ', ' + xu : ''}`, W - mr, H - 14); c.textAlign = 'left'; c.textBaseline = 'top'; c.fillText(L.y, ml + 6, mt);
  if (lo < 0) { c.strokeStyle = tx; c.beginPath(); c.moveTo(ml, gy(0)); c.lineTo(W - mr, gy(0)); c.stroke(); }
  if (L.bars) { const bw = (W - ml - mr) / N * .7; c.fillStyle = acc; X.forEach((x, i) => c.fillRect(gx(x) - bw / 2, gy(Y[i]), bw, gy(lo) - gy(Y[i]))); }
  else {
    const line = (A, col, dash) => { c.strokeStyle = col; c.lineWidth = dash ? 1.6 : 2.6; c.setLineDash(dash ? [6, 5] : []); c.beginPath(); let pen = false; A.forEach((y, i) => { if (!Number.isFinite(y)) { pen = false; return; } pen ? c.lineTo(gx(X[i]), gy(y)) : c.moveTo(gx(X[i]), gy(y)); pen = true; }); c.stroke(); c.setLineDash([]); };
    if (L.f2) line(Y2, tx, true); line(Y, acc, false);
  }
  const rd = $('#lf-rd');
  if (LFC.mx != null && rd) { const x = x0 + (x1 - x0) * Math.max(0, Math.min(1, (LFC.mx * W - ml) / (W - ml - mr))), xx = L.bars ? Math.round(x) : x, y = L.f(xx, P);
    if (Number.isFinite(y)) { c.fillStyle = acc; c.beginPath(); c.arc(gx(xx), gy(y), 5, 0, 7); c.fill(); c.strokeStyle = tx; c.setLineDash([3, 4]); c.beginPath(); c.moveTo(gx(xx), gy(y)); c.lineTo(gx(xx), gy(lo)); c.stroke(); c.setLineDash([]); }
    rd.textContent = `${xn} = ${lfNum(xx)}${xu ? ' ' + xu : ''}  →  ${L.y.split(',')[0]} = ${lfNum(y)}${L.y.includes(',') ? ' ' + L.y.split(',').slice(1).join(',').trim() : ''}${L.f2 && Number.isFinite(L.f2(xx, P)) ? `; ${L.l2}: ${lfNum(L.f2(xx, P))}` : ''}`; }
}
document.addEventListener('input', e => { const k = e.target.dataset && e.target.dataset.lf; if (!k || !LFC) return; LFC.P[k] = +e.target.value; lfDraw(); });
document.addEventListener('click', e => { const b = e.target.closest('[data-lfo]'); if (!b) return; e.preventDefault(); e.stopPropagation(); lfOpen(+b.dataset.lfo); });
function lfMark() {   // в открытом конспекте: кнопка «Живой график» под узнанными формулами
  document.querySelectorAll('.fz-nview, #fz-drw').forEach(root => root.querySelectorAll('.tx.d[data-t]:not([data-lfx])').forEach(el => { el.dataset.lfx = '1'; const t = el.dataset.t, i = LF.findIndex(L => L.re.test(t)); if (i < 0) return;
    const b = wowEl('button', 'lf-b', `${ic('chart-spline')} Живой график`); b.dataset.lfo = i; b.title = 'Подвигать величины и посмотреть, как меняется график'; el.insertAdjacentElement('afterend', b); }));
}
if (typeof texRender === 'function') { const _wowTex = texRender; texRender = function () { const r = _wowTex.apply(this, arguments); try { lfMark(); } catch (e) {} return r; }; }

/* ---------- после отрисовки: кнопка «Рентген» на правой панели работы, живые формулы ---------- */
function wowLabAfter() {
  const cv = wxCv(), rail = document.querySelector('aside.rail'), lock = typeof wowLocked === 'function' && wowLocked();
  if (!cv || lock) { if (WX.on) { WX.on = false; cancelAnimationFrame(WX.raf); WX.raf = 0; if (cv) wxRedraw(); } const xb = document.querySelector('[data-xray]'); if (xb) xb.remove(); } else if (rail && !rail.querySelector('[data-xray]')) {
    const add = () => { if (rail.querySelector('[data-xray]') || (cv.id === 'le-cv' && !WX.leW)) return;
      const b = wowEl('button', 'rl-b' + (WX.on ? ' on' : ''), `${ic('scan-eye')}<span>Рентген</span>`); b.dataset.xray = '1'; b.title = 'Рентген: показать невидимое - молекулы, силы, электроны';
      rail.insertBefore(b, rail.querySelector('.rl-sp')); if (WX.on) wxRedraw(); };
    cv.id === 'le-cv' ? requestAnimationFrame(add) : add();
  }
  lfMark(); setTimeout(lfMark, 400);
}
