/* =====================================================================
   Тренажёр «Оптика 2: зеркала, призма, световод» (свободные опыты, без оценок). Всё рисуется кодом.
   «Зеркала» - плоское, вогнутое, выпуклое: три главных луча (приосевое приближение), 1/d + 1/f = 1/F, Γ = f/d.
   «Преломление» - граница двух сред: закон Снеллиуса, отражённый луч по Френелю, предельный угол и полное внутреннее отражение;
     световод - стеклянный стержень с изгибом: луч бежит внутри, пока угол падения на стенку больше предельного.
   «Призма» - преломление на двух гранях, отклонение, разложение белого света (n зависит от длины волны).
   «Перископ» - два зеркала или две призмы полного отражения в трубе; луч от цели до глаза.
   «Бинокль» - зрительная труба Кеплера (объектив + окуляр, Γ = Fоб/Fок) и призмы Порро, которые переворачивают изображение и складывают ход лучей.
   Лучи в «Преломлении», «Призме» и «Перископе» считает общий трассировщик (o2Trace): отражение и преломление на отрезках.
   ===================================================================== */
const O2 = { mode: 'mirror', mt: 'concave', d: 30, F: 12, h: 6,
  n1: 'air', n2: 'water', ang: 40, side: 'top', ref: 'edge', fn: 'glass', fa: 30, fr: 120,
  pm: 'crown', A: 60, pi: 48, white: true,
  pk: 'mirror', pmat: 'glass', pa: 45,
  bF: 17.5, bf: 2.5, bD: 50, bp: '1',
  cv: 'o2-cv', raf: 0, last: 0, t: 0, drag: null, on: 0, geo: null, uiT: 0, res: null };
const O2_N = [['air', 'Воздух', 1.0003], ['water', 'Вода', 1.333], ['glass', 'Стекло', 1.5], ['diamond', 'Алмаз', 2.417]];
// материалы призмы: показатель преломления для жёлтого света (589 нм) и коэффициент дисперсии B (мкм²): n(λ) = n + B·(1/λ² − 1/0,589²)
const O2_PM = [['crown', 'Стекло-крон', 1.517, 0.0042], ['flint', 'Стекло-флинт', 1.62, 0.0095], ['water', 'Вода', 1.333, 0.0031], ['diamond', 'Алмаз', 2.417, 0.012]];
const O2_SPEC = [[0.656, '#FF3B30'], [0.610, '#FF9500'], [0.580, '#FFD60A'], [0.530, '#34C759'], [0.490, '#32ADE6'], [0.460, '#0A84FF'], [0.410, '#AF52DE']];
const o2nOf = k => O2_N.find(x => x[0] === k)[2];
const o2Deg = r => r * 180 / Math.PI, o2Rad = d => d * Math.PI / 180;

/* ---------- общий трассировщик лучей ---------- */
// пересечение луча p + t·d с отрезком a-b
function o2Hit(p, d, a, b) {
  const ex = b[0] - a[0], ey = b[1] - a[1], den = d[0] * ey - d[1] * ex; if (Math.abs(den) < 1e-12) return null;
  const wx = a[0] - p[0], wy = a[1] - p[1], t = (wx * ey - wy * ex) / den, u = (wx * d[1] - wy * d[0]) / den;
  return t > 1e-6 && u >= -1e-9 && u <= 1 + 1e-9 ? { t, ex, ey } : null;
}
const o2nGlass = (o, lam) => o.n + (o.B || 0) * (1 / (lam * lam) - 1 / (0.589 * 0.589));
// объекты: {k:'m', a, b} - зеркало (отражает с обеих сторон), {k:'w', a, b} - стенка (поглощает), {k:'g', P:[…], n, B} - стекло (многоугольник)
function o2Trace(p, d, objs, lam, L) {
  const pts = [p.slice()], wall = []; let n = 1, inside = null, rem = L, tir = 0, stop = false, exit = null;
  for (let it = 0; it < 40 && rem > 0; it++) {
    let best = null;
    for (const o of objs) {
      const segs = o.P ? o.P.map((q, i) => [q, o.P[(i + 1) % o.P.length], i]) : [[o.a, o.b, 0]];
      for (const [a, b, i] of segs) { const h = o2Hit(p, d, a, b); if (h && (!best || h.t < best.t)) best = { t: h.t, ex: h.ex, ey: h.ey, o, i }; }
    }
    if (!best || best.t > rem) { pts.push([p[0] + d[0] * rem, p[1] + d[1] * rem]); break; }
    p = [p[0] + d[0] * best.t, p[1] + d[1] * best.t]; rem -= best.t; pts.push(p);
    if (best.o.k === 'w') { stop = true; break; }
    let nx = -best.ey, ny = best.ex; const l = Math.hypot(nx, ny); nx /= l; ny /= l; if (nx * d[0] + ny * d[1] > 0) { nx = -nx; ny = -ny; }
    const ci = -(nx * d[0] + ny * d[1]);
    if (best.o.k === 'm') { d = [d[0] + 2 * ci * nx, d[1] + 2 * ci * ny]; continue; }
    const out = inside === best.o, n2 = out ? 1 : o2nGlass(best.o, lam), r = n / n2, k = 1 - r * r * (1 - ci * ci);
    if (out) wall.push({ a: o2Deg(Math.acos(Math.min(1, ci))), i: best.i, tir: k < 0 });
    if (k < 0) { d = [d[0] + 2 * ci * nx, d[1] + 2 * ci * ny]; tir++; continue; }
    const ct = Math.sqrt(k); d = [r * d[0] + (r * ci - ct) * nx, r * d[1] + (r * ci - ct) * ny]; const dl = Math.hypot(d[0], d[1]); d = [d[0] / dl, d[1] / dl];
    if (out) exit = { o: best.o, i: best.i, p };
    inside = out ? null : best.o; n = n2;
  }
  return { pts, tir, d, stop, exit, inside, wall };
}
// коэффициент отражения (средний для двух поляризаций) при падении под углом a из среды n1 в n2
function o2Fresnel(n1, n2, a) {
  const s = n1 / n2 * Math.sin(a); if (s >= 1) return 1; const b = Math.asin(s), ca = Math.cos(a), cb = Math.cos(b);
  const rs = (n1 * ca - n2 * cb) / (n1 * ca + n2 * cb), rp = (n1 * cb - n2 * ca) / (n1 * cb + n2 * ca); return (rs * rs + rp * rp) / 2;
}

/* ---------- зеркала: приосевое приближение ---------- */
const o2F = () => O2.mt === 'plane' ? Infinity : O2.mt === 'concave' ? O2.F : -O2.F;   // фокусное расстояние со знаком, см
function o2Mirror() {
  const F = o2F(), d = O2.d, f = isFinite(F) ? (Math.abs(d - F) < 1e-9 ? Infinity : 1 / (1 / F - 1 / d)) : -d, G = isFinite(f) ? -f / d : Infinity;
  return { F, d, f, G, h2: G * O2.h, real: isFinite(f) && f > 0, inf: !isFinite(f) };
}

/* ---------- страница ---------- */
function pgOptics2() {
  const sub = { mirror: 'Зеркала: плоское, вогнутое и выпуклое - ход лучей и изображение', refr: 'Преломление на границе сред, полное внутреннее отражение и световод', prism: 'Призма: отклонение луча и разложение белого света в спектр', peri: 'Перископ: два зеркала или две призмы полного отражения' , bino: 'Бинокль: объектив, окуляр и призмы Порро - кратность и выходной зрачок' }[O2.mode];
  return pgHead('Оптика 2', sub, simGuideBtn('optics2') + simTabs('o2', [['mirror', 'Зеркала'], ['refr', 'Преломление'], ['prism', 'Призма'], ['peri', 'Перископ'], ['bino', 'Бинокль']], O2.mode)) +
    `<div class="op o2 o2-${O2.mode}"><section class="fz-tile op-stage"><canvas id="o2-cv" aria-label="Оптика 2"></canvas><div class="op-tip" id="o2-tip"></div></section>
      <aside class="fz-tile op-side" id="o2-side">${o2Panel()}</aside></div>`;
}
function o2Panel() {
  const m = O2.mode;
  if (m === 'mirror') return `<div class="op-g"><span class="op-l">Зеркало</span>${simSeg('o2', 'mt', [['plane', 'Плоское'], ['concave', 'Вогнутое'], ['convex', 'Выпуклое']], O2.mt)}</div>
    ${simRange('o2', 'd', 'Расстояние до предмета <i class="m">d</i>', 2, 60, 0.5, O2.d, simN(O2.d, 1) + ' см')}
    ${O2.mt === 'plane' ? '' : simRange('o2', 'F', 'Фокусное расстояние |<i class="m">F</i>|', 4, 25, 0.5, O2.F, simN(O2.F, 1) + ' см')}
    ${simRange('o2', 'h', 'Высота предмета <i class="m">h</i>', 1, 10, 0.5, O2.h, simN(O2.h, 1) + ' см')}
    <div class="sh-btns o2-pos">${[['far', 'd > 2F'], ['2f', 'd = 2F'], ['mid', 'F < d < 2F'], ['f', 'd = F'], ['near', 'd < F']].map(([v, t]) => `<button class="btn line" data-o2="pos" data-v="${v}"${O2.mt === 'plane' ? ' disabled' : ''}>${t}</button>`).join('')}</div>
    <div class="op-res" id="o2-res">${o2Res()}</div>`;
  if (m === 'refr') return `<div class="op-g">${simSeg('o2', 'ref', [['edge', 'Граница сред'], ['fiber', 'Световод']], O2.ref)}</div>` + (O2.ref === 'edge' ?
    `<div class="op-g"><span class="op-l">Сверху</span>${simSeg('o2', 'n1', O2_N.map(x => [x[0], x[1]]), O2.n1)}</div>
     <div class="op-g"><span class="op-l">Снизу</span>${simSeg('o2', 'n2', O2_N.map(x => [x[0], x[1]]), O2.n2)}</div>
     ${simRange('o2', 'ang', 'Угол падения <i class="m">α</i>', 0, 89, 1, O2.ang, O2.ang + '°')}
     <div class="op-g">${simSeg('o2', 'side', [['top', 'Лазер сверху'], ['bottom', 'Лазер снизу']], O2.side)}</div>` :
    `<div class="op-g"><span class="op-l">Стержень</span>${simSeg('o2', 'fn', [['glass', 'Стекло'], ['water', 'Струя воды']], O2.fn)}</div>
     ${simRange('o2', 'fa', 'Угол входа луча', -75, 75, 1, O2.fa, O2.fa + '°')}
     ${simRange('o2', 'fr', 'Радиус изгиба', 20, 200, 2, O2.fr, simN(O2.fr / 10, 1) + ' см')}`) + `<div class="op-res" id="o2-res">${o2Res()}</div>`;
  if (m === 'prism') return `<div class="op-g"><span class="op-l">Материал</span>${simSeg('o2', 'pm', O2_PM.map(x => [x[0], x[1].replace('Стекло-', '')]), O2.pm)}</div>
    ${simRange('o2', 'A', 'Преломляющий угол <i class="m">A</i>', 20, 80, 1, O2.A, O2.A + '°')}
    ${simRange('o2', 'pi', 'Угол падения <i class="m">i</i>', -20, 85, 1, O2.pi, O2.pi + '°')}
    <div class="op-g">${simSeg('o2', 'white', [['1', 'Белый свет'], ['0', 'Красный лазер']], O2.white ? '1' : '0')}</div>
    <button class="btn line" data-o2="mindev">${ic('crosshair')} Наименьшее отклонение</button>
    <div class="op-res" id="o2-res">${o2Res()}</div>`;
  if (m === 'bino') return `<div class="op-g"><span class="op-l">Готовые бинокли</span><div class="sh-btns o2-pos">${O2_BINO.map(([k, t]) => `<button class="btn line" data-o2="bpre" data-v="${k}">${t}</button>`).join('')}</div></div>
    ${simRange('o2', 'bF', 'Фокусное расстояние объектива <i class="m">F</i><sub>об</sub>', 10, 30, 0.5, O2.bF, simN(O2.bF, 1) + ' см')}
    ${simRange('o2', 'bf', 'Фокусное расстояние окуляра <i class="m">F</i><sub>ок</sub>', 1.5, 5, 0.1, O2.bf, simN(O2.bf, 1) + ' см')}
    ${simRange('o2', 'bD', 'Диаметр объектива <i class="m">D</i>', 20, 60, 2, O2.bD, O2.bD + ' мм')}
    <div class="op-g"><span class="op-l">Призмы Порро</span>${simSeg('o2', 'bp', [['1', 'Есть'], ['0', 'Убрать (труба Кеплера)']], O2.bp)}</div>
    <div class="op-res" id="o2-res">${o2Res()}</div>`;
  return `<div class="op-g"><span class="op-l">Отражатели</span>${simSeg('o2', 'pk', [['mirror', 'Зеркала'], ['prism', 'Призмы']], O2.pk)}</div>
    ${O2.pk === 'prism' ? `<div class="op-g"><span class="op-l">Призмы из</span>${simSeg('o2', 'pmat', [['glass', 'Стекла (n = 1,5)'], ['water', 'Воды (n = 1,33)']], O2.pmat)}</div>` : ''}
    ${simRange('o2', 'pa', 'Наклон верхнего отражателя', 30, 60, 0.5, O2.pa, simN(O2.pa, 1) + '°')}
    <div class="op-res" id="o2-res">${o2Res()}</div>`;
}
function o2Res() {
  const kind = (a, b) => `<div class="op-kind">${a.map(([c, t]) => `<i class="${c}">${t}</i>`).join('')}</div>` + (b || '');
  if (O2.mode === 'mirror') {
    const M = o2Mirror(), aG = Math.abs(M.G);
    if (M.inf) return kind([['no', 'Изображения нет']], `<p class="op-scr">${ic('info')}<span>Предмет в фокусе: отражённые лучи идут параллельно и нигде не сходятся.</span></p><p class="op-f"><i class="m">1/d + 1/f = 1/F</i></p>`);
    return kind([[M.real ? 're' : 'vi', M.real ? 'Действительное' : 'Мнимое'], ['no', M.G < 0 ? 'перевёрнутое' : 'прямое'], ['no', Math.abs(aG - 1) < 0.005 ? 'в натуральную величину' : aG > 1 ? 'увеличенное' : 'уменьшенное']],
      `<div class="op-nums">${simRow('<i class="m">d</i>', simN(M.d, 1) + ' см') + simRow('<i class="m">f</i>', simN(M.f, 1) + ' см') + simRow('<i class="m">F</i>', isFinite(M.F) ? simN(M.F, 1) + ' см' : '∞') + simRow('<i class="m">D</i>', isFinite(M.F) ? simN(100 / M.F, 1) + ' дптр' : '0') +
      simRow('<i class="m">Γ</i>', simN(M.G, 2)) + simRow('<i class="m">h′</i>', simN(M.h2, 1) + ' см')}</div><p class="op-f"><i class="m">1/d + 1/f = 1/F</i> · <i class="m">Γ = −f/d</i> · за зеркалом <i class="m">f</i> &lt; 0, у выпуклого <i class="m">F</i> &lt; 0</p>`);
  }
  const R = O2.res; if (!R) return '';
  if (O2.mode === 'refr' && O2.ref === 'edge') {
    return kind([R.tir ? ['vi', 'Полное внутреннее отражение'] : ['re', 'Преломление и отражение']], `<div class="op-nums">${simRow('<i class="m">n</i> падения', simN(R.nin, 3)) + simRow('<i class="m">n</i> второй среды', simN(R.nout, 3)) + simRow('Угол падения <i class="m">α</i>', simN(R.a, 1) + '°') + simRow('Отражения <i class="m">γ</i>', simN(R.a, 1) + '°') +
      simRow('Преломления <i class="m">β</i>', R.tir ? 'нет' : simN(R.b, 1) + '°') + simRow('Отражается', simN(R.R * 100, 0) + ' %') + simRow('Предельный угол', R.crit ? simN(R.crit, 1) + '°' : 'нет')}</div>
      <p class="op-f"><i class="m">n<sub>1</sub> sin α = n<sub>2</sub> sin β</i> · <i class="m">sin α<sub>пр</sub> = n<sub>2</sub>/n<sub>1</sub></i></p>`);
  }
  if (O2.mode === 'refr') return kind([R.leak ? ['vi', 'Свет выходит через стенку'] : ['re', 'Свет дошёл до конца']], `<div class="op-nums">${simRow('<i class="m">n</i> стержня', simN(R.n, 3)) + simRow('Предельный угол', simN(R.crit, 1) + '°') + simRow('Отражений', R.tir) + simRow('Наименьший угол на стенку', R.minw != null ? simN(R.minw, 1) + '°' : '-')}</div>
      <p class="op-f">Внутри стержня луч падает на стенку под углом больше предельного и отражается полностью. На крутом изгибе угол становится меньше предельного - и свет уходит наружу.</p>`);
  if (O2.mode === 'prism') return kind([R.tir ? ['vi', 'Полное отражение на второй грани'] : ['re', 'Луч прошёл призму']], `<div class="op-nums">${simRow('<i class="m">n</i> (жёлтый)', simN(R.n, 3)) + simRow('Предельный угол', simN(R.crit, 1) + '°') + simRow('Угол падения <i class="m">i</i>', simN(O2.pi, 1) + '°') + simRow('Отклонение <i class="m">δ</i>', R.dev != null ? simN(R.dev, 1) + '°' : '-') +
      (O2.white && R.spread != null ? simRow('Ширина спектра', simN(R.spread, 2) + '°') : '') + simRow('Наименьшее <i class="m">δ</i>', simN(R.dmin, 1) + '°')}</div>
      <p class="op-f"><i class="m">n</i> зависит от длины волны: фиолетовый преломляется сильнее красного - это дисперсия. При наименьшем отклонении луч внутри призмы идёт параллельно основанию.</p>`);
  if (O2.mode === 'bino') { const B = o2Bino();
    return kind([[B.up ? 're' : 'vi', B.up ? 'Изображение прямое' : 'Изображение перевёрнутое'], ['no', B.pupil >= 5 ? 'годится для сумерек и ночи' : 'для дневного света']],
      `<div class="op-nums">${simRow('Кратность <i class="m">Γ</i>', simN(B.G, 1) + '×') + simRow('Обозначение', simN(B.G, 0) + '×' + O2.bD) + simRow('Выходной зрачок', simN(B.pupil, 1) + ' мм') + simRow('Поле зрения', '≈ ' + simN(B.field, 1) + '°') +
      simRow('Ход лучей', simN(O2.bF + O2.bf, 1) + ' см') + simRow('Светосила', simN(B.pupil * B.pupil, 0))}</div>
      <p class="op-f"><i class="m">Γ = F<sub>об</sub> / F<sub>ок</sub></i> · выходной зрачок <i class="m">d = D / Γ</i>. Зрачок глаза ночью расширяется до 5-7 мм, поэтому вахтенный бинокль - 7×50: зрачок 7 мм, картинка яркая и не дрожит на качке.</p>`); }
  return kind([R.ok === 3 ? ['re', 'Цель видна'] : R.ok ? ['no', 'Видна частично'] : ['vi', 'Цель не видна']], `<div class="op-nums">${simRow('Лучей дошло до глаза', R.ok + ' из 3') + simRow('Наклон отражателя', simN(O2.pa, 1) + '°') + (O2.pk === 'prism' ? simRow('Предельный угол', simN(R.crit, 1) + '°') + simRow('Угол на гипотенузе', '45°') : '')}</div>
    <p class="op-f">${O2.pk === 'prism' ? 'Призма работает как зеркало, только если угол падения на гипотенузу (45°) больше предельного: у стекла 41,8° - отражение полное, у воды 48,8° - свет уходит насквозь.' : 'Зеркала стоят параллельно под 45°: луч поворачивает дважды на 90° и выходит параллельно входящему, изображение прямое.'}</p>`);
}

/* ---------- рисование ---------- */
function o2Frame(dt, now, cv) {
  O2.t += dt; const { x, W, H } = simCanvas(cv), C = simCss();
  ({ mirror: o2DrawMirror, refr: O2.ref === 'edge' ? o2DrawEdge : o2DrawFiber, prism: o2DrawPrism, peri: o2DrawPeri, bino: o2DrawBino })[O2.mode](x, W, H, C);
  if (now - O2.uiT > 180) { O2.uiT = now; const e = document.getElementById('o2-res'); if (e) { const h = o2Res(); if (e.innerHTML !== h) e.innerHTML = h; } }
}
const o2Tip = t => { const e = document.getElementById('o2-tip'); if (e && e.textContent !== t) e.textContent = t; };
function o2Ray(x, pts, col, w, a) { x.save(); x.globalAlpha = a == null ? 1 : a; x.strokeStyle = col; x.lineWidth = w || 2.2; x.lineJoin = 'round'; x.beginPath(); pts.forEach((p, i) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.stroke();
  // стрелка направления посередине первого отрезка
  if (pts.length > 1) { const [p, q] = pts, mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2, an = Math.atan2(q[1] - p[1], q[0] - p[0]); if (Math.hypot(q[0] - p[0], q[1] - p[1]) > 40) { x.fillStyle = col; x.beginPath(); x.moveTo(mx + 6 * Math.cos(an), my + 6 * Math.sin(an)); x.lineTo(mx - 6 * Math.cos(an - 0.5), my - 6 * Math.sin(an - 0.5)); x.lineTo(mx - 6 * Math.cos(an + 0.5), my - 6 * Math.sin(an + 0.5)); x.closePath(); x.fill(); } }
  x.restore(); }
function o2Dash(x, p, q, col, w) { x.save(); x.setLineDash([6, 5]); x.strokeStyle = col; x.lineWidth = w || 1.5; x.globalAlpha = 0.85; x.beginPath(); x.moveTo(p[0], p[1]); x.lineTo(q[0], q[1]); x.stroke(); x.restore(); }
function o2Laser(x, p, ang, C) {   // лазер: корпус, повернутый по направлению луча
  x.save(); x.translate(p[0], p[1]); x.rotate(ang); x.fillStyle = C.dark ? '#3B4250' : '#4A5263'; simRR(x, -46, -9, 46, 18, 4); x.fill(); x.fillStyle = '#E5484D'; x.fillRect(-4, -4, 5, 8); x.fillStyle = C.dark ? '#69717F' : '#7C8596'; x.fillRect(-40, -9, 6, 18); x.restore();
}
function o2Arc(x, c, r, a0, a1, col, lbl) { x.save(); x.strokeStyle = col; x.lineWidth = 1.5; x.beginPath(); x.arc(c[0], c[1], r, Math.min(a0, a1), Math.max(a0, a1)); x.stroke(); if (lbl) { const am = (a0 + a1) / 2; x.font = '700 12px "Golos UI", sans-serif'; x.fillStyle = col; x.textAlign = 'center'; x.fillText(lbl, c[0] + (r + 14) * Math.cos(am), c[1] + (r + 14) * Math.sin(am) + 4); } x.restore(); }

/* «Зеркала» */
function o2DrawMirror(x, W, H, C) {
  const M = o2Mirror(), y0 = H * 0.52, X0 = W * 0.64, fa = isFinite(M.f) ? M.f : 0;
  const Lleft = Math.min(85, Math.max(M.d, isFinite(M.F) && M.F > 0 ? 2 * M.F : 0, fa > 0 ? fa : 0) * 1.12 + 3), Lright = Math.min(85, Math.max(12, (fa < 0 ? -fa : 0) * 1.15 + 3, isFinite(M.F) && M.F < 0 ? -2 * M.F * 1.1 : 0));
  const kx = Math.min((X0 - 30) / Lleft, (W - X0 - 26) / Lright), hImg = Math.min(Math.abs(M.h2), 4 * O2.h), ky = Math.min(H * 0.34 / Math.max(O2.h, hImg || 0, 3), kx * 3);
  const X = c => X0 + c * kx, Y = y => y0 - y * ky; O2.geo = { X, Y, kx, ky, X0, y0 };
  // ось и деления
  x.strokeStyle = C.line; x.lineWidth = 1; x.setLineDash([5, 4]); x.beginPath(); x.moveTo(14, y0); x.lineTo(W - 14, y0); x.stroke(); x.setLineDash([]);
  x.fillStyle = C.mute; x.font = '600 10px "Golos UI", sans-serif'; x.textAlign = 'center';
  const stp = kx * 5 < 26 ? 10 : 5; for (let c = -Math.floor(Lleft / stp) * stp; c <= Lright; c += stp) { x.fillRect(X(c) - 0.5, y0 - 3, 1, 6); if (c) x.fillText(String(Math.abs(c)), X(c), y0 + 15); }
  // зеркало: дуга (вогнутое - края к предмету), штриховка сзади
  const hm = Math.min(H * 0.42, Math.max(O2.h * ky * 1.35, 90)), sag = M.mt === 'plane' || !isFinite(M.F) ? 0 : Math.min(28, hm * hm / (4 * Math.abs(M.F) * kx)) * (M.F > 0 ? -1 : 1);
  x.strokeStyle = C.dark ? '#B9C6D6' : '#5D6B7E'; x.lineWidth = 4; x.beginPath(); x.moveTo(X0 + sag, y0 - hm); x.quadraticCurveTo(X0 - sag, y0, X0 + sag, y0 + hm); x.stroke();
  x.lineWidth = 1.2; for (let i = -hm; i < hm; i += 9) { const t = (i + hm) / (2 * hm), sx = X0 + sag * (1 - 2 * t) * (1 - 2 * t) + 3; x.beginPath(); x.moveTo(sx + 2, y0 + i); x.lineTo(sx + 10, y0 + i + 8); x.stroke(); }
  // фокус и центр
  if (isFinite(M.F)) [[-M.F, 'F'], [-2 * M.F, 'C']].forEach(([c, t]) => { if (X(c) < 8 || X(c) > W - 8) return; x.fillStyle = t === 'F' ? C.vio : C.mute; x.beginPath(); x.arc(X(c), y0, t === 'F' ? 5.5 : 4, 0, 7); x.fill(); x.font = '800 13px "Golos UI", sans-serif'; x.fillText(t, X(c), y0 - 10); });
  // лучи от верхней точки предмета
  const Ox = -M.d, Oh = O2.h, left = -Lleft - 2, right = Lright;
  const refl = (yM, s, col, dashTo) => {   // луч пришёл в зеркало на высоте yM с наклоном s; отражённый: y(t) = yM + (s − yM/F)·t, t - расстояние влево
    const k = s - (isFinite(M.F) ? yM / M.F : 0), tEnd = -left; o2Ray(x, [[X(0), Y(yM)], [X(-tEnd), Y(yM + k * tEnd)]], col, 2.2);
    if (dashTo != null) o2Dash(x, [X(0), Y(yM)], [X(dashTo), Y(yM - k * dashTo)], col);
  };
  const dashTo = !M.real && !M.inf ? Math.min(right, -M.f + 4) : null, rays = [];
  rays.push([[Ox, Oh], [0, Oh], 0, C.acc]);
  rays.push([[Ox, Oh], [0, 0], -Oh / M.d, C.cold]);
  if (isFinite(M.F) && Math.abs(M.d - M.F) > 0.3) { const s = -Oh / (M.d - M.F), y3 = Oh + s * M.d; if (Math.abs(y3) * ky < hm * 1.6) rays.push([[Ox, Oh], [0, y3], s, C.ok]); }
  rays.forEach(([a, b, s, col]) => { o2Ray(x, [[X(a[0]), Y(a[1])], [X(b[0]), Y(b[1])]], col, 2.2); refl(b[1], s, col, dashTo); });
  // предмет и изображение
  const arrow = (c, h, col, ghost) => { x.save(); x.globalAlpha = ghost ? 0.55 : 1; x.strokeStyle = col; x.fillStyle = col; x.lineWidth = 4; if (ghost) x.setLineDash([5, 4]); x.beginPath(); x.moveTo(X(c), y0); x.lineTo(X(c), Y(h) + Math.sign(h) * 10); x.stroke(); x.setLineDash([]);
    x.beginPath(); x.moveTo(X(c), Y(h)); x.lineTo(X(c) - 8, Y(h) + Math.sign(h) * 14); x.lineTo(X(c) + 8, Y(h) + Math.sign(h) * 14); x.closePath(); x.fill(); x.restore(); };
  arrow(Ox, Oh, C.acc, false);
  let tip = 'Тяните предмет за основание (расстояние) и за верх (высоту), фокус F - влево-вправо.';
  if (M.inf) tip = 'Предмет в фокусе: отражённые лучи параллельны, изображения нет.';
  else { const ic0 = -M.f; if (X(ic0) < 6 || X(ic0) > W - 6 || Math.abs(M.h2) > 4 * O2.h) tip = 'Изображение очень далеко - за краем чертежа.'; else arrow(ic0, M.h2, C.vio, !M.real); }
  o2Tip(tip);
}
function o2PickMirror(p) {
  const G = O2.geo; if (!G) return null; const M = o2Mirror(), ox = G.X(-M.d);
  if (Math.abs(p[0] - ox) < 14 && Math.abs(p[1] - G.Y(O2.h)) < 16) return 'h';
  if (Math.abs(p[0] - ox) < 14 && p[1] > G.Y(O2.h) && p[1] < G.y0 + 14) return 'd';
  if (isFinite(M.F) && Math.abs(p[0] - G.X(-M.F)) < 12 && Math.abs(p[1] - G.y0) < 14) return 'F';
  return null;
}

/* «Преломление»: граница двух сред */
function o2DrawEdge(x, W, H, C) {
  const O = [W * 0.5, H * 0.53], R = Math.min(W * 0.42, H * 0.42), n1 = o2nOf(O2.n1), n2 = o2nOf(O2.n2), top = O2.side === 'top', nin = top ? n1 : n2, nout = top ? n2 : n1;
  const tint = k => ({ air: C.dark ? 'rgba(255,255,255,.02)' : 'rgba(255,255,255,.0)', water: 'rgba(60,150,220,.22)', glass: 'rgba(150,210,200,.28)', diamond: 'rgba(200,220,255,.35)' })[k];
  x.fillStyle = tint(O2.n1); x.fillRect(0, 0, W, O[1]); x.fillStyle = tint(O2.n2); x.fillRect(0, O[1], W, H - O[1]);
  x.strokeStyle = C.dark ? '#8FA3BA' : '#56677D'; x.lineWidth = 2; x.beginPath(); x.moveTo(0, O[1]); x.lineTo(W, O[1]); x.stroke();
  x.font = '700 13px "Golos UI", sans-serif'; x.fillStyle = C.mute; x.textAlign = 'left';
  x.fillText(O2_N.find(q => q[0] === O2.n1)[1] + ', n = ' + simN(n1, 3), 16, O[1] - 12); x.fillText(O2_N.find(q => q[0] === O2.n2)[1] + ', n = ' + simN(n2, 3), 16, O[1] + 24);
  o2Dash(x, [O[0], O[1] - R * 1.05], [O[0], O[1] + R * 1.05], C.mute, 1);
  const a = o2Rad(O2.ang), sg = top ? -1 : 1, L = [O[0] - R * Math.sin(a), O[1] + sg * R * Math.cos(a)];
  O2.geo = { O, R };
  const s = nin / nout * Math.sin(a), tir = s >= 1, Rf = o2Fresnel(nin, nout, a), b = tir ? null : Math.asin(s), crit = nin > nout ? o2Deg(Math.asin(nout / nin)) : null;
  O2.res = { nin, nout, a: O2.ang, b: b != null ? o2Deg(b) : null, tir, R: Rf, crit };
  if (crit != null) { const c = o2Rad(crit); o2Dash(x, O, [O[0] - R * 0.9 * Math.sin(c), O[1] + sg * R * 0.9 * Math.cos(c)], C.vio, 1.2); simLabel(x, 'α пр = ' + simN(crit, 1) + '°', O[0] - R * 0.9 * Math.sin(c) - 6, O[1] + sg * R * 0.9 * Math.cos(c) + (top ? -6 : 16), C.vio, C, 'right'); }
  const red = '#FF453A';
  o2Ray(x, [L, O], red, 3);
  o2Ray(x, [O, [O[0] + R * Math.sin(a), O[1] + sg * R * Math.cos(a)]], red, 3, 0.15 + 0.85 * Rf);
  if (!tir) o2Ray(x, [O, [O[0] + R * Math.sin(b), O[1] - sg * R * Math.cos(b)]], red, 3, 0.2 + 0.8 * (1 - Rf));
  o2Laser(x, L, Math.atan2(O[1] - L[1], O[0] - L[0]), C);
  // углы
  const up = -Math.PI / 2, dn = Math.PI / 2;
  if (O2.ang > 2) { o2Arc(x, O, 48, top ? up - a : dn, top ? up : dn + a, C.acc, 'α'); o2Arc(x, O, 62, top ? up : dn - a, top ? up + a : dn, C.cold, 'γ'); if (!tir && b > 0.03) o2Arc(x, O, 48, top ? dn - b : up, top ? dn : up + b, C.ok, 'β'); }
  o2Tip(tir ? 'Угол падения больше предельного: свет не выходит во вторую среду, а целиком отражается.' : 'Тяните лазер по кругу - меняйте угол падения. Яркость лучей показывает, какая доля света отразилась и какая прошла.');
}
function o2AngFromPointer(p) {
  const G = O2.geo; if (!G) return; const dx = Math.min(-1, p[0] - G.O[0]), dy = p[1] - G.O[1];
  O2.side = dy < 0 ? 'top' : 'bottom'; O2.ang = Math.round(Math.min(89, o2Deg(Math.atan2(-dx, Math.abs(dy)))));
  const i = document.querySelector('input[data-o2="ang"]'); if (i) i.value = O2.ang; simOut('o2', 'ang', O2.ang + '°'); simSegOn('o2', 'side', O2.side);
}

/* «Преломление»: световод - стержень с изгибом на 90° */
function o2FiberObj(W, H) {
  const w = Math.min(46, H * 0.08), yc = H * 0.26, x0 = W * 0.16, xb = W * 0.5, Rb = Math.max(w * 0.6, O2.fr * Math.min(W, H) / 420), P = [];
  const n = O2.fn === 'glass' ? 1.5 : 1.333, segs = 28, cy = yc + Rb;
  P.push([x0, yc - w / 2], [xb, yc - w / 2]);
  for (let i = 1; i <= segs; i++) { const a = Math.PI / 2 * i / segs; P.push([xb + (Rb + w / 2) * Math.sin(a), cy - (Rb + w / 2) * Math.cos(a)]); }
  const yEnd = Math.min(H - 20, cy + Math.max(40, H * 0.86 - cy)), endI = P.length;
  P.push([xb + Rb + w / 2, yEnd], [xb + Rb - w / 2, yEnd]);
  for (let i = segs; i >= 1; i--) { const a = Math.PI / 2 * i / segs; P.push([xb + Math.max(0.5, Rb - w / 2) * Math.sin(a), cy - Math.max(0.5, Rb - w / 2) * Math.cos(a)]); }
  P.push([xb, yc + w / 2], [x0, yc + w / 2]);
  return { k: 'g', P, n, endI, x0, yc, w };
}
function o2DrawFiber(x, W, H, C) {
  const g = o2FiberObj(W, H), a = o2Rad(O2.fa), ent = [g.x0, g.yc], d = [Math.cos(a), Math.sin(a)], src = [ent[0] - d[0] * 110, ent[1] - d[1] * 110];
  x.fillStyle = O2.fn === 'glass' ? (C.dark ? 'rgba(150,210,200,.22)' : 'rgba(120,190,180,.28)') : 'rgba(60,150,220,.28)'; x.strokeStyle = C.dark ? '#8FB8B0' : '#4E8A80'; x.lineWidth = 1.5;
  x.beginPath(); g.P.forEach((q, i) => i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1])); x.closePath(); x.fill(); x.stroke();
  const tr = o2Trace(src, d, [g], 0.589, 6000), crit = o2Deg(Math.asin(1 / g.n));
  // наименьший угол падения на стенку внутри (по точкам отражения)
  const sides = tr.wall.filter(w => w.i !== g.endI), minw = sides.length ? Math.min(...sides.map(w => w.a)) : null;
  const leak = !tr.exit || tr.exit.i !== g.endI;
  O2.res = { n: g.n, crit, tir: tr.tir, minw, leak };
  o2Ray(x, tr.pts, '#FF453A', 2.6); o2Laser(x, src, a, C);
  if (!leak) { const e = tr.pts[tr.pts.length - 2]; const gr = x.createRadialGradient(e[0], e[1] + 10, 2, e[0], e[1] + 10, 40); gr.addColorStop(0, 'rgba(255,69,58,.7)'); gr.addColorStop(1, 'rgba(255,69,58,0)'); x.fillStyle = gr; x.beginPath(); x.arc(e[0], e[1] + 10, 40, 0, 7); x.fill(); }
  o2Tip(leak ? 'Луч упал на стенку под углом меньше предельного и вышел наружу. Сделайте изгиб плавнее или уменьшите угол входа.' : 'Луч бежит внутри стержня, отражаясь от стенок полностью. Меняйте угол входа и радиус изгиба.');
}

/* «Призма» */
function o2PrismObj(W, H) {
  const A = o2Rad(O2.A), cx = W * 0.5, by = H * 0.8; let hp = H * 0.6, half = hp * Math.tan(A / 2); if (half > W * 0.2) { half = W * 0.2; hp = half / Math.tan(A / 2); }
  const m = O2_PM.find(q => q[0] === O2.pm); return { k: 'g', P: [[cx, by - hp], [cx + half, by], [cx - half, by]], n: m[2], B: m[3] };
}
function o2PrismIn(g) {   // точка и направление падения на левую грань при угле i
  const [T, , L] = g.P, M = [(T[0] + L[0]) / 2, (T[1] + L[1]) / 2], ex = T[0] - L[0], ey = T[1] - L[1], l = Math.hypot(ex, ey);
  const nin = [-ey / l, ex / l], i = o2Rad(O2.pi), d = [nin[0] * Math.cos(i) + nin[1] * Math.sin(i), -nin[0] * Math.sin(i) + nin[1] * Math.cos(i)];   // поворот нормали против часовой стрелки на i
  return { M, d, nin };
}
const o2Dmin = () => { const m = O2_PM.find(q => q[0] === O2.pm), A = o2Rad(O2.A), s = m[2] * Math.sin(A / 2); return s >= 1 ? null : o2Deg(2 * Math.asin(s) - A); };
function o2DrawPrism(x, W, H, C) {
  const g = o2PrismObj(W, H), { M, d } = o2PrismIn(g), src = [M[0] - d[0] * W * 0.34, M[1] - d[1] * W * 0.34];
  x.fillStyle = C.dark ? 'rgba(160,210,230,.16)' : 'rgba(120,180,210,.22)'; x.strokeStyle = C.dark ? '#9FC3D6' : '#4F7E96'; x.lineWidth = 1.6; x.beginPath(); g.P.forEach((q, i) => i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1])); x.closePath(); x.fill(); x.stroke();
  // нормаль к первой грани
  const nl = 70, ni = o2PrismIn(g).nin; o2Dash(x, [M[0] - ni[0] * nl, M[1] - ni[1] * nl], [M[0] + ni[0] * nl * 0.7, M[1] + ni[1] * nl * 0.7], C.mute, 1);
  const L = Math.max(W, H) * 1.6, lams = O2.white ? O2_SPEC : [O2_SPEC[0]], outs = []; let tir = false;
  x.save(); x.globalCompositeOperation = C.dark ? 'lighter' : 'source-over';
  lams.forEach(([lam, col], k) => { const tr = o2Trace(src, d, [g], lam, L); if (tr.tir) tir = true; const pts = tr.pts.slice(); pts[0] = M; if (k === 0 || !O2.white) o2Ray(x, [src, M], O2.white ? (C.dark ? '#F5F5F5' : '#8A93A3') : col, 3); o2Ray(x, pts, col, O2.white ? 2 : 2.6, 0.95); if (!tr.inside) outs.push(Math.atan2(tr.d[1], tr.d[0])); });
  x.restore(); o2Laser(x, src, Math.atan2(d[1], d[0]), C);
  const m = O2_PM.find(q => q[0] === O2.pm), a0 = Math.atan2(d[1], d[0]), devs = outs.map(o => { let v = o2Deg(o - a0); while (v > 180) v -= 360; while (v < -180) v += 360; return Math.abs(v); });
  O2.res = { n: m[2], crit: o2Deg(Math.asin(1 / m[2])), tir, dev: devs.length ? devs[0] : null, spread: devs.length > 1 ? Math.abs(devs[devs.length - 1] - devs[0]) : null, dmin: o2Dmin() };
  O2.geo = { M, src };
  o2Tip(tir ? 'На второй грани угол падения больше предельного - луч полностью отражается внутри призмы.' : O2.white ? 'Белый свет разложился в спектр: фиолетовые лучи отклоняются сильнее красных. Тяните источник - меняйте угол падения.' : 'Тяните лазер - меняйте угол падения и найдите наименьшее отклонение.');
}

/* «Перископ» */
function o2PeriObjs(W, H) {
  const tw = Math.min(W * 0.13, 92), xc = W * 0.5, x0 = xc - tw / 2, x1 = xc + tw / 2, yT = H * 0.12, yB = H * 0.9, cu = [xc, yT + tw / 2], cl = [xc, yB - tw / 2];
  const objs = [{ k: 'w', a: [x0, yT + tw + 2], b: [x0, yB] }, { k: 'w', a: [x1, yT], b: [x1, yB - tw - 2] }, { k: 'w', a: [x0, yT], b: [x1, yT] }, { k: 'w', a: [x0, yB], b: [x1, yB] }];
  const mk = (c, deg, low) => { const a = o2Rad(deg), u = [Math.cos(a), Math.sin(a)], l = tw * 0.62;
    if (O2.pk === 'mirror') return { k: 'm', a: [c[0] - u[0] * l, c[1] - u[1] * l], b: [c[0] + u[0] * l, c[1] + u[1] * l] };
    const nr = low ? [Math.sin(a), -Math.cos(a)] : [-Math.sin(a), Math.cos(a)], P1 = [c[0] - u[0] * l * 0.92, c[1] - u[1] * l * 0.92], P2 = [c[0] + u[0] * l * 0.92, c[1] + u[1] * l * 0.92];
    return { k: 'g', P: [P1, P2, [c[0] + nr[0] * l * 0.92, c[1] + nr[1] * l * 0.92]], n: O2.pmat === 'glass' ? 1.5 : 1.333 }; };
  objs.push(mk(cu, O2.pa, false), mk(cl, 45, true));
  return { objs, tw, x0, x1, yT, yB, cu, cl, xc };
}
function o2Ship(x, cx, cy, s, col) {   // силуэт корабля (цель)
  x.save(); x.translate(cx, cy); x.scale(s, s); x.fillStyle = col; x.beginPath(); x.moveTo(-30, 0); x.lineTo(30, 0); x.lineTo(24, 9); x.lineTo(-26, 9); x.closePath(); x.fill();
  x.fillRect(-14, -9, 22, 9); x.fillRect(-6, -17, 9, 8); x.fillRect(-2, -28, 2, 11); x.fillRect(10, -6, 10, 6); x.restore();
}
function o2DrawPeri(x, W, H, C) {
  const P = o2PeriObjs(W, H), sea = P.cu[1] + 36;
  x.fillStyle = C.dark ? 'rgba(30,90,130,.35)' : 'rgba(46,134,171,.18)'; x.fillRect(0, sea, P.x0 - 4, H - sea); x.fillRect(P.x1 + 4, sea, W - P.x1 - 4, H - sea);
  x.fillStyle = C.dark ? '#14506A' : '#2E86AB'; x.fillRect(0, sea, P.x0 - 4, 3); x.fillRect(P.x1 + 4, sea, W - P.x1 - 4, 3);
  const shx = P.x0 * 0.3; o2Ship(x, shx, sea - 4, 2.1, C.dark ? '#C9D3E0' : '#3A4A60');
  // отсек подводной лодки вокруг окуляра
  const hy = P.cl[1] - P.tw * 0.9; x.fillStyle = C.dark ? '#1E2633' : '#F3F5F8'; x.strokeStyle = C.dark ? '#59626F' : '#8E99A8'; x.lineWidth = 3; simRR(x, P.x0 - 30, hy, W - P.x0 + 60, H - hy + 40, 26); x.fill(); x.stroke();
  simLabel(x, 'отсек подводной лодки', W - 16, H - 14, C.mute, C, 'right');
  // труба
  x.fillStyle = C.dark ? '#2A3240' : '#E7ECF2'; x.fillRect(P.x0, P.yT, P.tw, P.yB - P.yT); x.strokeStyle = C.dark ? '#8693A6' : '#5D6B7E'; x.lineWidth = 3;
  P.objs.filter(o => o.k === 'w').forEach(o => { x.beginPath(); x.moveTo(o.a[0], o.a[1]); x.lineTo(o.b[0], o.b[1]); x.stroke(); });
  P.objs.filter(o => o.k !== 'w').forEach(o => { if (o.k === 'm') { x.strokeStyle = C.dark ? '#D9E4F0' : '#3D4A5C'; x.lineWidth = 5; x.beginPath(); x.moveTo(o.a[0], o.a[1]); x.lineTo(o.b[0], o.b[1]); x.stroke(); }
    else { x.fillStyle = O2.pmat === 'glass' ? 'rgba(150,210,200,.45)' : 'rgba(60,150,220,.4)'; x.strokeStyle = C.dark ? '#9FC3D6' : '#4F7E96'; x.lineWidth = 1.5; x.beginPath(); o.P.forEach((q, i) => i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1])); x.closePath(); x.fill(); x.stroke(); } });
  // глаз
  const ex = P.x1 + Math.min(70, (W - P.x1) * 0.35), ey = P.cl[1];
  x.save(); x.fillStyle = C.dark ? '#EDEFF3' : '#FFFFFF'; x.strokeStyle = C.tx; x.lineWidth = 1.5; x.beginPath(); x.ellipse(ex, ey, 18, 11, 0, 0, 7); x.fill(); x.stroke(); x.fillStyle = '#3B6EA8'; x.beginPath(); x.arc(ex - 5, ey, 6.5, 0, 7); x.fill(); x.fillStyle = '#111'; x.beginPath(); x.arc(ex - 6, ey, 3, 0, 7); x.fill(); x.restore();
  let ok = 0; const col = '#FF9F0A';
  [-P.tw * 0.22, 0, P.tw * 0.22].forEach(off => { const tr = o2Trace([shx + 10, P.cu[1] + off], [1, 0], P.objs, 0.589, W * 3); const pts = tr.pts; const e = pts[pts.length - 1];
    if (!tr.stop && e[0] > P.x1 + 10 && Math.abs(tr.d[1]) < 0.12 && tr.d[0] > 0) { ok++; const t = (ex - 20 - pts[pts.length - 2][0]) / tr.d[0]; pts[pts.length - 1] = [pts[pts.length - 2][0] + tr.d[0] * t, pts[pts.length - 2][1] + tr.d[1] * t]; }
    o2Ray(x, pts, col, 2.2, 0.95); });
  const crit = O2.pk === 'prism' ? o2Deg(Math.asin(1 / (O2.pmat === 'glass' ? 1.5 : 1.333))) : null; O2.res = { ok, crit };
  // что видит глаз
  const vr = Math.min(64, (W - ex) * 0.4, H * 0.12), vx = Math.min(W - vr - 12, ex + vr + 30), vy = ey - vr - 30;
  x.save(); x.beginPath(); x.arc(vx, vy, vr, 0, 7); x.fillStyle = C.dark ? '#0B1422' : '#DDEBF7'; x.fill(); x.clip();
  if (ok) { x.globalAlpha = ok / 3; x.fillStyle = C.dark ? '#14506A' : '#2E86AB'; x.fillRect(vx - vr, vy + 8, 2 * vr, vr); o2Ship(x, vx, vy + 6, vr / 42, C.dark ? '#C9D3E0' : '#3A4A60'); }
  x.restore(); x.strokeStyle = C.tx; x.lineWidth = 2; x.beginPath(); x.arc(vx, vy, vr, 0, 7); x.stroke(); simLabel(x, 'вид в окуляр', vx, vy + vr + 18, C.mute, C, 'center');
  o2Tip(ok === 3 ? 'Лучи от цели дважды повернули на 90° и пришли в глаз: цель видна прямой.' : O2.pk === 'prism' && O2.pmat === 'water' ? 'Угол падения на гипотенузу меньше предельного: свет проходит призму насквозь и в глаз не попадает.' : 'Отражатель наклонён не под 45°: лучи уходят в стенку трубы. Поставьте 45°.');
}

/* ---------- бинокль ---------- */
// готовые: [ключ, подпись, Fоб, Fок (см), D (мм)]
const O2_BINO = [['m750', '7×50 морской', 17.5, 2.5, 50], ['t830', '8×30', 12, 1.5, 30], ['b1050', '10×50', 20, 2, 50]];
const O2_FIELD = 50;   // видимое поле окуляра, °
function o2Bino() { const G = O2.bF / O2.bf; return { G, pupil: O2.bD / G, field: O2_FIELD / G, up: O2.bp === '1' }; }
function o2Lens(x, X, y0, R, col) {   // тонкая собирающая линза: двояковыпуклый контур
  x.save(); x.fillStyle = 'rgba(120,190,240,.35)'; x.strokeStyle = col; x.lineWidth = 1.6; const w = Math.max(5, R * 0.16);
  x.beginPath(); x.moveTo(X, y0 - R); x.quadraticCurveTo(X + w * 2, y0, X, y0 + R); x.quadraticCurveTo(X - w * 2, y0, X, y0 - R); x.fill(); x.stroke(); x.restore();
}
function o2DrawBino(x, W, H, C) {
  const B = o2Bino(), up = B.up, y0 = H * 0.3, X0 = W * 0.13, s = Math.min((W * 0.62) / (O2.bF + O2.bf), 40), Xf = X0 + O2.bF * s, Xe = Xf + O2.bf * s;
  const R = Math.max(16, Math.min(H * 0.13, O2.bD / 20 * s)), Re = Math.max(10, R * 0.45), ta = Math.tan(o2Rad(3));
  // ось, объектив, окуляр, фокальная плоскость
  x.save(); x.setLineDash([6, 5]); x.strokeStyle = C.mute; x.lineWidth = 1; x.beginPath(); x.moveTo(16, y0); x.lineTo(W - 16, y0); x.stroke();
  x.beginPath(); x.moveTo(Xf, y0 - R * 1.1); x.lineTo(Xf, y0 + R * 1.1); x.stroke(); x.restore();
  // призмы Порро - блок на пути между объективом и фокусом (на развёрнутой схеме)
  const P0 = X0 + O2.bF * s * 0.3, P1 = X0 + O2.bF * s * 0.72;
  if (up) { x.fillStyle = 'rgba(150,210,200,.35)'; x.strokeStyle = C.dark ? '#9FC3D6' : '#4F7E96'; x.lineWidth = 1.5; simRR(x, P0, y0 - R * 1.15, P1 - P0, R * 2.3, 6); x.fill(); x.stroke(); simLabel(x, 'призмы Порро', (P0 + P1) / 2, y0 - R * 1.15 - 8, C.mute, C, 'center'); }
  // лучи: три параллельных от далёкой цели (угол для наглядности 3°), через объектив - в точку фокальной плоскости, дальше - через окуляр
  const Yi = y0 + O2.bF * s * ta, col = '#FF9F0A', flip = (X, Y) => up && X > P1 ? 2 * y0 - Y : Y;
  const lineY = (h, X) => { const ya = y0 + h, k = (Yi - ya) / (Xf - X0); return ya + k * (X - X0); };
  const Yi2 = flip(Xf + 1, Yi), slope = (y0 - Yi2) / (O2.bf * s);   // выходит параллельный пучок под углом Γα
  [-R * 0.8, 0, R * 0.8].forEach(h => {
    const pts = [[16, y0 + h - (X0 - 16) * ta], [X0, y0 + h]];
    if (up) { pts.push([P1, lineY(h, P1)]); pts.push([P1, flip(P1 + 1, lineY(h, P1))]); }
    const ye = flip(Xe, lineY(h, Xe)); pts.push([Xe, ye]); const L = Math.min(W - 30 - Xe, 150); pts.push([Xe + L, ye + slope * L]);
    o2Ray(x, pts, col, 2, 0.95);
  });
  o2Lens(x, X0, y0, R, C.tx); o2Lens(x, Xe, y0, Re, C.tx);
  x.fillStyle = C.vio; x.beginPath(); x.arc(Xf, Yi2, 4.5, 0, 7); x.fill();
  simLabel(x, 'объектив', X0, y0 + R + 18, C.tx, C, 'center'); simLabel(x, 'окуляр', Xe, y0 + Re + 18, C.tx, C, 'center');
  simLabel(x, 'изображение в фокусе', Xf, y0 + R * 1.1 + 16, C.vio, C, 'center');
  const sl = (a, b) => { x.strokeStyle = C.mute; x.lineWidth = 1; x.beginPath(); x.moveTo(a, y0 + R * 1.45); x.lineTo(b, y0 + R * 1.45); x.stroke(); [a, b].forEach(q => { x.beginPath(); x.moveTo(q, y0 + R * 1.45 - 4); x.lineTo(q, y0 + R * 1.45 + 4); x.stroke(); }); };
  sl(X0, Xf); sl(Xf, Xe); x.font = '600 11.5px "Golos UI", sans-serif'; x.fillStyle = C.mute; x.textAlign = 'center';
  x.fillText('Fоб = ' + simN(O2.bF, 1) + ' см', (X0 + Xf) / 2, y0 + R * 1.45 + 15); x.fillText('Fок', (Xf + Xe) / 2, y0 + R * 1.45 + 15);
  // глаз
  const gx = Math.min(W - 30, Xe + Math.min(W - 30 - Xe, 150)) - 4; x.save(); x.fillStyle = C.dark ? '#EDEFF3' : '#FFFFFF'; x.strokeStyle = C.tx; x.lineWidth = 1.5; x.beginPath(); x.ellipse(gx, y0, 11, 17, 0, 0, 7); x.fill(); x.stroke(); x.fillStyle = '#3B6EA8'; x.beginPath(); x.arc(gx - 4, y0, 6, 0, 7); x.fill(); x.restore();
  // внизу слева - как идёт свет в призмах Порро (вид сбоку: две призмы, 4 отражения)
  const by = H * 0.6, bh = H - by - 20, bx = 24, bw = Math.min(W * 0.4, bh * 1.6);
  x.fillStyle = C.dark ? 'rgba(255,255,255,.04)' : 'rgba(0,0,0,.03)'; simRR(x, bx - 8, by - 8, bw + 16, bh + 12, 12); x.fill();
  simLabel(x, up ? 'Призмы Порро: 4 отражения, изображение прямое' : 'Призм нет: изображение перевёрнутое', bx + bw / 2, by + 8, up ? C.ok : C.bad, C, 'center');
  // две прямоугольные призмы: свет входит в гипотенузу, дважды отражается от катетов и идёт обратно; вторая призма возвращает его вперёд
  const h = Math.min((bh - 34) / 3.2, bw / 5), A = bx + bw * 0.6, Bp = bx + bw * 0.4, ya = by + 26, y1 = ya + 0.5 * h, y2 = ya + 1.5 * h, y3 = ya + 2.5 * h;
  if (up) {
    const tri = pts => { x.fillStyle = 'rgba(150,210,200,.5)'; x.strokeStyle = C.dark ? '#9FC3D6' : '#4F7E96'; x.lineWidth = 1.5; x.beginPath(); pts.forEach((q, i) => i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1])); x.closePath(); x.fill(); x.stroke(); };
    tri([[A, ya], [A + h, ya + h], [A, ya + 2 * h]]); tri([[Bp, ya + h], [Bp - h, ya + 2 * h], [Bp, ya + 3 * h]]);
    o2Ray(x, [[bx + 4, y1], [A + 0.5 * h, y1], [A + 0.5 * h, y2], [Bp - 0.5 * h, y2], [Bp - 0.5 * h, y3], [bx + bw - 4, y3]], col, 2, 0.95);
    [[A + 0.5 * h, y1], [A + 0.5 * h, y2], [Bp - 0.5 * h, y2], [Bp - 0.5 * h, y3]].forEach(q => { x.fillStyle = col; x.beginPath(); x.arc(q[0], q[1], 3, 0, 7); x.fill(); });
  } else o2Ray(x, [[bx + 4, y1], [bx + bw - 4, y1]], col, 2, 0.95);
  // внизу справа: что видно глазом и в бинокль
  const vr = Math.min(bh * 0.42, (W - bw - 60) / 5), cy = by + bh * 0.52, c1 = W * 0.6, c2 = W * 0.83;
  const view = (cx, k, inv, t) => { x.save(); x.beginPath(); x.arc(cx, cy, vr, 0, 7); x.fillStyle = C.dark ? '#0B1422' : '#DDEBF7'; x.fill(); x.clip(); x.translate(cx, cy); if (inv) x.scale(1, -1);
    x.fillStyle = C.dark ? '#14506A' : '#2E86AB'; x.fillRect(-vr, 4, 2 * vr, vr); o2Ship(x, 0, 2, Math.min(vr / 34, 0.12 * k), C.dark ? '#C9D3E0' : '#3A4A60'); x.restore();
    x.strokeStyle = C.tx; x.lineWidth = 2; x.beginPath(); x.arc(cx, cy, vr, 0, 7); x.stroke(); simLabel(x, t, cx, cy + vr + 16, C.mute, C, 'center'); };
  view(c1, 1, false, 'глазом'); view(c2, B.G, !up, 'в бинокль, ' + simN(B.G, 1) + '×');
  O2.res = { G: B.G, pupil: B.pupil, up };
  o2Tip(up ? 'Объектив строит перевёрнутое изображение, призмы Порро переворачивают его обратно, окуляр работает как лупа. Меняйте фокусные расстояния - следите за кратностью.' : 'Без призм это труба Кеплера: цель видна вверх ногами. Верните призмы Порро.');
}

/* ---------- управление ---------- */
function o2Set(k, v) {
  if (k === 'mode') { O2.mode = v; O2.res = null; render(); return; }
  if (['mt', 'n1', 'n2', 'side', 'pm', 'fn', 'pmat'].includes(k)) { O2[k] = v; simSegOn('o2', k, v); if (k === 'mt') o2Side(); }
  if (k === 'ref' || k === 'pk') { O2[k] = v; O2.res = null; o2Side(); }
  if (k === 'white') { O2.white = v === '1'; simSegOn('o2', k, v); }
  if (k === 'd' || k === 'F' || k === 'h') { O2[k] = +v; simOut('o2', k, simN(+v, 1) + ' см'); }
  if (k === 'ang' || k === 'A' || k === 'pi' || k === 'fa') { O2[k] = +v; simOut('o2', k, v + '°'); }
  if (k === 'fr') { O2.fr = +v; simOut('o2', k, simN(v / 10, 1) + ' см'); }
  if (k === 'pa') { O2.pa = +v; simOut('o2', k, simN(+v, 1) + '°'); }
  if (k === 'bF' || k === 'bf') { O2[k] = +v; simOut('o2', k, simN(+v, 1) + ' см'); }
  if (k === 'bD') { O2.bD = +v; simOut('o2', k, v + ' мм'); }
  if (k === 'bp') { O2.bp = v; simSegOn('o2', k, v); }
  if (k === 'bpre') { const b = O2_BINO.find(q => q[0] === v); O2.bF = b[2]; O2.bf = b[3]; O2.bD = b[4]; o2Side(); }
  if (k === 'pos') { const F = O2.F; O2.d = Math.min(60, { far: 2.6 * F, '2f': 2 * F, mid: 1.5 * F, f: F, near: 0.55 * F }[v]); o2Side(); }
  if (k === 'mindev') { const m = O2_PM.find(q => q[0] === O2.pm), s = m[2] * Math.sin(o2Rad(O2.A) / 2); if (s >= 1) return toast('При таком угле призмы луч не выходит из неё'); O2.pi = Math.round(o2Deg(Math.asin(s))); o2Side(); }
}
function o2Side() { const p = document.getElementById('o2-side'); if (p) p.innerHTML = o2Panel(); }
function o2Sync(k, v, t) { const i = document.querySelector(`input[data-o2="${k}"]`); if (i) i.value = v; simOut('o2', k, t); }
function o2Mount() {
  const cv = document.getElementById('o2-cv'); if (!cv || cv.dataset.on) return; cv.dataset.on = '1';
  if (!O2.on) { O2.on = 1; simEvents('o2', 'optics2', o2Set); }
  cv.addEventListener('pointerdown', e => {
    const p = simPos(cv, e), G = O2.geo; if (!G) return;
    if (O2.mode === 'mirror') { const k = o2PickMirror(p); if (k) { O2.drag = k; cv.setPointerCapture(e.pointerId); } }
    else if (O2.mode === 'refr' && O2.ref === 'edge') { O2.drag = 'laser'; o2AngFromPointer(p); cv.setPointerCapture(e.pointerId); }
    else if (O2.mode === 'prism' && Math.hypot(p[0] - G.src[0], p[1] - G.src[1]) < 60) { O2.drag = 'src'; cv.setPointerCapture(e.pointerId); }
  });
  cv.addEventListener('pointermove', e => {
    const p = simPos(cv, e), G = O2.geo; if (!G) return;
    if (!O2.drag) { cv.style.cursor = O2.mode === 'mirror' ? ({ d: 'ew-resize', h: 'ns-resize', F: 'ew-resize' }[o2PickMirror(p)] || '') : O2.mode === 'refr' && O2.ref === 'edge' ? 'grab' : O2.mode === 'prism' && Math.hypot(p[0] - G.src[0], p[1] - G.src[1]) < 60 ? 'grab' : ''; return; }
    if (O2.drag === 'd') { O2.d = Math.round(Math.max(2, Math.min(60, (G.X0 - p[0]) / G.kx)) * 2) / 2; o2Sync('d', O2.d, simN(O2.d, 1) + ' см'); }
    if (O2.drag === 'h') { O2.h = Math.round(Math.max(1, Math.min(10, (G.y0 - p[1]) / G.ky)) * 2) / 2; o2Sync('h', O2.h, simN(O2.h, 1) + ' см'); }
    if (O2.drag === 'F') { const c = (p[0] - G.X0) / G.kx; O2.F = Math.round(Math.max(4, Math.min(25, Math.abs(c))) * 2) / 2; o2Sync('F', O2.F, simN(O2.F, 1) + ' см'); }
    if (O2.drag === 'laser') o2AngFromPointer(p);
    if (O2.drag === 'src') { const g = o2PrismObj(cv.getBoundingClientRect().width, cv.getBoundingClientRect().height), nin = o2PrismIn(g).nin, v = [G.M[0] - p[0], G.M[1] - p[1]], a = Math.atan2(nin[1], nin[0]) - Math.atan2(v[1], v[0]);
      let dg = o2Deg(a); while (dg > 180) dg -= 360; while (dg < -180) dg += 360; O2.pi = Math.round(Math.max(-20, Math.min(85, dg))); o2Sync('pi', O2.pi, O2.pi + '°'); }
  });
  const up = () => { O2.drag = null; }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  simRun(O2, 'optics2', o2Frame);
}
SIM_MOUNT.optics2 = o2Mount;
