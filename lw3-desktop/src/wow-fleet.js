/* =====================================================================
   п. 38. «Флот класса» в кабинете преподавателя: каждый курсант - корабль, идёт от буя «Старт» к маяку «Экзамен».
   Ход корабля - защищённые работы, сданные экзамены по темам и итоговый экзамен (по загруженным файлам).
   «Режим проектора» - во весь экран, для показа на занятии. Море и корабли рисуются кодом.
   ===================================================================== */
(function () {
  const g = TNAVG.find(x => x[0] === 'Проверка'); if (g && !g[1].some(x => x[0] === 'fleet')) { g[1].push(['fleet', 'Флот класса', 'ship']); TNAV.push(['fleet', 'Флот класса', 'ship']); }
})();
let FLT = { raf: 0, full: false, t0: performance.now(), data: null, at: 0 };
function fltShips() {
  const all = tJournal(), rows = TJG ? all.filter(x => x.group === TJG) : all, nl = labNums().length;
  const ships = rows.map(x => {
    const done = Object.values(x.labs).filter(l => l.done).length, best = {};
    x.ex.forEach(e => { const t = e.a.topic; if (!best[t] || e.a.score > best[t].score) best[t] = e.a; });
    const topics = Object.keys(best).filter(t => t !== 'final' && best[t].grade >= 3).length, fin = best.final;
    const p = (done + topics * .5 + (fin && fin.grade >= 3 ? 2 : 0)) / (nl + 4.5 + 2);
    return { fio: x.fio, group: x.group, p: Math.min(1, p), done, topics, fin: fin ? fin.grade : 0 };
  });
  if (ships.length) return { ships, demo: false };
  // демо-класс: показать, как это выглядит, пока файлов нет
  const names = ['Алексеев А. В.', 'Борисов Д. С.', 'Васильев И. П.', 'Григорьев М. А.', 'Дмитриев К. О.', 'Егоров Н. Р.', 'Жуков П. Л.', 'Зайцев С. Е.', 'Иванов Т. Г.', 'Козлов Ю. Д.', 'Лебедев Р. М.', 'Морозов Е. И.'];
  let s = 7; const rnd = () => (s = (s * 9301 + 49297) % 233280) / 233280;
  return { demo: true, ships: names.map((fio, i) => { const p = i === 0 ? 1 : Math.min(.96, .1 + rnd() * .85); return { fio, group: 'демо', p, done: Math.round(p * nl), topics: Math.round(p * 9), fin: p >= 1 ? (i === 0 ? 5 : 4) : 0 }; }) };
}
const fltShort = fio => { const w = String(fio || '').trim().split(/\s+/); return w.length > 1 && !/\./.test(w[1]) ? `${w[0]} ${w.slice(1, 3).map(x => x[0] + '.').join(' ')}` : String(fio || ''); };
function fltDraw(cv) {
  if (!cv || !cv.isConnected) return false;
  const r = cv.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1), W = r.width, H = r.height; if (W < 10 || H < 10) return true;
  if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
  if (!FLT.data || performance.now() - FLT.at > 10000) { FLT.data = fltShips(); FLT.at = performance.now(); }
  const c = cv.getContext('2d'), t = (performance.now() - FLT.t0) / 1000, calm = typeof wowCalm === 'function' && wowCalm(), T = calm ? 0 : t;
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  const hz = H * .26;
  // небо, солнце, облака
  let gr = c.createLinearGradient(0, 0, 0, hz); gr.addColorStop(0, '#5DA9E9'); gr.addColorStop(1, '#CFE8F7'); c.fillStyle = gr; c.fillRect(0, 0, W, hz);
  gr = c.createRadialGradient(W * .82, hz * .45, 4, W * .82, hz * .45, hz * .7); gr.addColorStop(0, 'rgba(255,246,200,1)'); gr.addColorStop(.25, 'rgba(255,236,170,.8)'); gr.addColorStop(1, 'rgba(255,236,170,0)'); c.fillStyle = gr; c.fillRect(0, 0, W, hz);
  c.fillStyle = 'rgba(255,255,255,.85)'; [[.15, .35, 1], [.42, .22, .8], [.63, .5, .7]].forEach(([x, y, s]) => { const X = ((x * W + T * 6 * s) % (W + 200)) - 100, Y = y * hz, R = 18 * s * (H / 600 + .5);
    c.beginPath(); c.arc(X, Y, R, 0, 7); c.arc(X + R, Y - R * .4, R * 1.1, 0, 7); c.arc(X + R * 2.1, Y, R * .9, 0, 7); c.fill(); });
  // море
  gr = c.createLinearGradient(0, hz, 0, H); gr.addColorStop(0, '#2F7FB8'); gr.addColorStop(.5, '#1D5C93'); gr.addColorStop(1, '#0F3A66'); c.fillStyle = gr; c.fillRect(0, hz, W, H - hz);
  c.strokeStyle = 'rgba(255,255,255,.16)'; c.lineWidth = 1.2;
  for (let k = 0; k < 14; k++) { const y = hz + (H - hz) * Math.pow(k / 14, 1.6) + 4, a = 1.5 + k * .5; c.beginPath(); for (let x = 0; x <= W; x += 10) c.lineTo(x, y + Math.sin(x / (30 + k * 6) + T * (1 + k * .08) + k) * a); c.stroke(); }
  // старт (буй) и маяк (экзамен)
  const x0 = W * .08, x1 = W * .9;
  c.fillStyle = '#E5484D'; c.beginPath(); c.moveTo(x0 - 10, hz + 34); c.lineTo(x0 + 10, hz + 34); c.lineTo(x0 + 4, hz + 10); c.lineTo(x0 - 4, hz + 10); c.fill(); c.fillStyle = '#fff'; c.fillRect(x0 - 6, hz + 20, 12, 4);
  const lx = x1 + W * .05, lb = hz + 6, lh = Math.min(120, hz * 1.1);
  c.fillStyle = '#3B4A5E'; c.fillRect(lx - 26, lb - 4, 52, 10);
  for (let i = 0; i < 5; i++) { c.fillStyle = i % 2 ? '#E5484D' : '#F7F7F2'; const y0 = lb - lh * i / 5, y1 = lb - lh * (i + 1) / 5, w0 = 14 - i * 1.4, w1 = 14 - (i + 1) * 1.4; c.beginPath(); c.moveTo(lx - w0, y0); c.lineTo(lx + w0, y0); c.lineTo(lx + w1, y1); c.lineTo(lx - w1, y1); c.fill(); }
  c.fillStyle = '#2B3443'; c.fillRect(lx - 9, lb - lh - 16, 18, 16);
  const beam = T * .9; c.save(); c.globalAlpha = .35 + .25 * Math.sin(T * 3); c.fillStyle = '#FFF2A8'; c.beginPath(); c.moveTo(lx, lb - lh - 8); c.lineTo(lx - Math.cos(beam) * W * .3, lb - lh - 8 - 26); c.lineTo(lx - Math.cos(beam) * W * .3, lb - lh - 8 + 26); c.fill(); c.restore();
  c.fillStyle = '#FFE680'; c.beginPath(); c.arc(lx, lb - lh - 8, 6, 0, 7); c.fill();
  c.fillStyle = '#fff'; c.font = `700 ${Math.round(Math.max(11, H / 50))}px "Golos UI", system-ui`; c.textAlign = 'center'; c.fillText('Экзамен', lx, lb + 22); c.fillText('Старт', x0, hz + 50);
  // корабли: дальние - мельче и выше, ближние - крупнее
  const S = FLT.data.ships.slice().sort((a, b) => a.fio.localeCompare(b.fio, 'ru')), n = S.length, rowsN = Math.max(1, n), top = hz + 46, bot = H - 30;
  const lanes = S.map((s, i) => ({ s, k: rowsN === 1 ? .5 : i / (rowsN - 1) }));
  lanes.forEach(({ s, k }, i) => {
    const y = top + (bot - top) * k, sc = (.55 + k * .65) * Math.min(1.4, Math.max(.55, (bot - top) / Math.max(1, n) / 34)), x = x0 + 20 + (x1 - x0 - 20) * s.p;
    const bob = Math.sin(T * 1.6 + i * 1.3) * 2.2 * sc, roll = Math.sin(T * 1.2 + i) * .03;
    // след за кормой
    c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 2 * sc; c.beginPath(); c.moveTo(x - 30 * sc, y + 4 * sc); c.lineTo(Math.max(x0, x - 30 * sc - 60 * sc * s.p - 10), y + 6 * sc); c.stroke();
    c.save(); c.translate(x, y + bob); c.rotate(roll); c.scale(sc, sc);
    c.fillStyle = '#1F2A3A'; c.beginPath(); c.moveTo(-34, -6); c.lineTo(32, -6); c.lineTo(24, 6); c.lineTo(-30, 6); c.closePath(); c.fill();   // корпус
    c.fillStyle = '#C0392B'; c.fillRect(-30, 3, 54, 3);
    c.fillStyle = '#DCE3EA'; c.fillRect(-18, -14, 26, 8); c.fillRect(-12, -20, 14, 6);   // надстройка
    c.fillStyle = '#5B6B80'; c.fillRect(-8, -26, 6, 6);
    c.strokeStyle = '#1F2A3A'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(0, -20); c.lineTo(0, -38); c.stroke();   // мачта
    if (s.fin >= 3) { c.fillStyle = s.fin === 5 ? '#E8B64A' : s.fin === 4 ? '#C7D0DC' : '#C58A4A'; const w = Math.sin(T * 4 + i) * 2; c.beginPath(); c.moveTo(0, -38); c.lineTo(14, -34 + w); c.lineTo(0, -30); c.fill(); }
    else { c.fillStyle = '#fff'; c.beginPath(); c.moveTo(0, -38); c.lineTo(10, -35); c.lineTo(0, -32); c.fill(); c.fillStyle = '#2B5CD6'; c.fillRect(0, -34.6, 10, 1.6); }
    c.restore();
    c.font = `600 ${Math.round(Math.max(10, 11 * sc))}px "Golos UI", system-ui`; c.textAlign = 'left'; c.textBaseline = 'middle';
    const lab = fltShort(s.fio), tw = c.measureText(lab).width, lxp = Math.min(W - tw - 8, x + 38 * sc);
    c.fillStyle = 'rgba(8,24,48,.55)'; c.fillRect(lxp - 4, y - 8 * sc - 8, tw + 8, 16); c.fillStyle = '#fff'; c.fillText(lab, lxp, y - 8 * sc);
  });
  if (FLT.data.demo) { c.font = '600 12px "Golos UI", system-ui'; const dm = 'Демо-' + grpW('n') + ': загрузите файлы работ - здесь поплывут ваши ' + who('np'), dw = c.measureText(dm).width + 20; c.fillStyle = 'rgba(8,24,48,.6)'; c.fillRect(W / 2 - dw / 2, hz - 34, dw, 24); c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(dm, W / 2, hz - 22); }
  return true;
}
function fltLoop() { cancelAnimationFrame(FLT.raf); const go = () => { const cv = $('#flt-full canvas') || $('#flt-cv'); if (!cv || !fltDraw(cv)) { FLT.raf = 0; return; } FLT.raf = requestAnimationFrame(go); }; FLT.raf = requestAnimationFrame(go); }
function vTeacherFleet() {
  const all = tJournal(), groups = [...new Set(all.map(x => x.group).filter(Boolean))]; FLT.data = null;
  ui.main.innerHTML = `<div class="head"><div><h1>Флот ${grpW('g')}</h1><p class="mute">Каждый ${who('n')} - корабль: ход прибавляют защищённые работы, экзамены по темам и итоговый экзамен (флаг на мачте: золото - «5», серебро - «4», бронза - «3»). По загруженным файлам; обновляется сам.</p></div><div class="sp"></div>
      <button class="btn" data-flt="full">${ic('maximize-2')} Режим проектора</button></div>
    ${groups.length > 1 ? `<div class="ttabs mb"><button data-t="jgroup" data-v="" class="${TJG ? '' : 'on'}">Все ${grpW('np')}</button>${groups.map(g => `<button data-t="jgroup" data-v="${esc(g)}" class="${TJG === g ? 'on' : ''}">${esc(g)}</button>`).join('')}</div>` : ''}
    <section class="card flt-card"><canvas id="flt-cv"></canvas></section>`;
  setTimeout(fltLoop, 0);
}
function fltFull(on) {
  let o = $('#flt-full');
  if (!on) { if (o) o.remove(); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); fltLoop(); return; }
  o = wowEl('div', '', `<canvas></canvas><div class="flt-ft"><b>Флот ${TJG ? esc(TJG) + ' ' + grpW('g') : grpW('g')}</b><span>Курс к маяку «Экзамен»</span></div><button class="flt-x" data-flt="exit" title="Выйти (Esc)">${ic('x')} Esc</button>`); o.id = 'flt-full';
  document.body.appendChild(o); try { if (o.requestFullscreen) o.requestFullscreen().catch(() => {}); } catch (e) {} FLT.data = null; fltLoop();
}
document.addEventListener('click', e => { const b = e.target.closest('[data-flt]'); if (!b) return; e.preventDefault(); fltFull(b.dataset.flt === 'full'); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('#flt-full')) { e.preventDefault(); e.stopImmediatePropagation(); fltFull(false); } }, true);
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && $('#flt-full')) fltFull(false); });
const _wowVTL = vTeacherLab;
vTeacherLab = function () { if (TLAB === 'fleet') return vTeacherFleet(); return _wowVTL.apply(this, arguments); };
