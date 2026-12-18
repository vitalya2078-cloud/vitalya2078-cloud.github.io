/* =====================================================================
   Общее для тренажёров (в основном файле, маленькое): числа, переключатели, ползунки, холст, стрелки, цикл кадров.
   Каждый тренажёр (ленивый файл) регистрирует свой запуск: SIM_MOUNT[страница] = функция; fzAfterRender вызывает simMountAll().
   ===================================================================== */
const SIM_MOUNT = {};
function simMountAll() { const f = SIM_MOUNT[PAGE]; if (f) f(); }
// число по-русски: запятая, минус «−», k знаков после запятой (лишние нули не пишутся)
const simN = (v, k = 1) => { if (!isFinite(v)) return '∞'; const m = Math.pow(10, k), r = Math.round(v * m) / m; return (Object.is(r, -0) ? 0 : r).toLocaleString('ru-RU', { minimumFractionDigits: 0, maximumFractionDigits: k }).replace('-', '−'); };
// переключатель на панели: a - имя атрибута (data-<a>), k - что меняет, items - [[значение, подпись], …]
const simSeg = (a, k, items, cur) => `<div class="fz-seg sh-seg">${items.map(([v, t]) => `<button data-${a}="${k}" data-v="${v}" class="${String(cur) === String(v) ? 'on' : ''}">${t}</button>`).join('')}</div>`;
// вкладки в шапке тренажёра
const simTabs = (a, items, cur) => `<div class="fz-seg op-tabs sim-tabs">${items.map(([v, t]) => `<button data-${a}="mode" data-v="${v}" class="${cur === v ? 'on' : ''}">${t}</button>`).join('')}</div>`;
// ползунок с подписью и значением справа (значение обновляет сам тренажёр по id <a>-<k>-v)
const simRange = (a, k, label, min, max, step, val, out) => `<label class="op-s"><span>${label}</span><input type="range" min="${min}" max="${max}" step="${step}" value="${val}" data-${a}="${k}"><b id="${a}-${k}-v">${out}</b></label>`;
const simOut = (a, k, t) => { const e = document.getElementById(`${a}-${k}-v`); if (e) e.innerHTML = t; };
const simRow = (t, v) => `<div><span>${t}</span><b>${v}</b></div>`;
// переключатель на панели: подсветить выбранную кнопку
function simSegOn(a, k, v) { document.querySelectorAll(`button[data-${a}="${k}"]`).forEach(b => b.classList.toggle('on', b.dataset.v === String(v))); }
// цвета темы для холста
function simCss() { const st = getComputedStyle(document.documentElement), g = k => st.getPropertyValue(k).trim(); return { tx: g('--tx'), mute: g('--mute'), line: g('--line'), acc: g('--hot'), cold: g('--cold'), ok: g('--ok'), bad: g('--bad') || '#E5484D', panel: g('--sim-panel') || g('--panel'), panel2: g('--sim-panel2') || g('--panel2'), card2: g('--sim-panel2') || g('--card2'), vio: '#9B7BFF', dark: document.documentElement.dataset.theme !== 'light' }; }
// холст во весь элемент с учётом плотности пикселей; возвращает контекст и размеры в CSS-пикселях
function simCanvas(cv) {
  const r = cv.getBoundingClientRect(), dpr = window.devicePixelRatio || 1, W = Math.max(10, Math.round(r.width)), H = Math.max(10, Math.round(r.height));
  if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
  const x = cv.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, W, H); return { x, W, H };
}
// стрелка силы/вектора с подписью
function simArrow(x, x0, y0, x1, y1, col, lbl, C, w) {
  const a = Math.atan2(y1 - y0, x1 - x0), L = Math.hypot(x1 - x0, y1 - y0); if (L < 1) return; const hd = Math.min(13, L * 0.6);
  x.strokeStyle = col; x.fillStyle = col; x.lineWidth = w || 3; x.beginPath(); x.moveTo(x0, y0); x.lineTo(x1 - hd * 0.6 * Math.cos(a), y1 - hd * 0.6 * Math.sin(a)); x.stroke();
  x.beginPath(); x.moveTo(x1, y1); x.lineTo(x1 - hd * Math.cos(a - 0.4), y1 - hd * Math.sin(a - 0.4)); x.lineTo(x1 - hd * Math.cos(a + 0.4), y1 - hd * Math.sin(a + 0.4)); x.closePath(); x.fill();
  if (lbl) { x.font = '700 12.5px "Golos UI", sans-serif'; x.textAlign = 'left'; const tw = x.measureText(lbl).width + 10, ly = (y0 + y1) / 2; x.fillStyle = C.panel; x.globalAlpha = 0.85; x.fillRect(x0 + 10, ly - 10, tw, 20); x.globalAlpha = 1; x.fillStyle = col; x.fillText(lbl, x0 + 15, ly + 4.5); }
}
// скруглённый прямоугольник (roundRect есть не во всех движках Chromium 109 для всех вызовов - своя версия)
function simRR(x, X, Y, w, h, r) { r = Math.min(r, w / 2, h / 2); x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + w, Y, X + w, Y + h, r); x.arcTo(X + w, Y + h, X, Y + h, r); x.arcTo(X, Y + h, X, Y, r); x.arcTo(X, Y, X + w, Y, r); x.closePath(); }
// подпись на подложке
function simLabel(x, t, X, Y, col, C, align) { x.font = '700 12px "Golos UI", sans-serif'; x.textAlign = align || 'left'; const w = x.measureText(t).width, x0 = align === 'center' ? X - w / 2 : align === 'right' ? X - w : X; x.fillStyle = C.panel; x.globalAlpha = 0.85; x.fillRect(x0 - 4, Y - 12, w + 8, 17); x.globalAlpha = 1; x.fillStyle = col; x.fillText(t, X, Y); }
// цикл кадров тренажёра: frame(dt) вызывается, пока открыта страница page и на ней есть холст S.cv
function simRun(S, page, frame) {
  cancelAnimationFrame(S.raf); S.last = 0;
  const tick = now => { S.raf = 0; const cv = document.getElementById(S.cv); if (!cv || PAGE !== page) return; const dt = Math.min(0.05, S.last ? (now - S.last) / 1000 : 0.016); S.last = now; frame(dt, now, cv); S.raf = requestAnimationFrame(tick); };
  S.raf = requestAnimationFrame(tick);
}
// делегирование: ползунки (input) и кнопки (click) с data-<a> на странице page → set(k, v, элемент)
function simEvents(a, page, set) {
  document.addEventListener('input', e => { const i = e.target.closest && e.target.closest(`input[data-${a}]`); if (i && PAGE === page) set(i.dataset[a], +i.value, i); });
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest(`button[data-${a}]`); if (b && PAGE === page) set(b.dataset[a], b.dataset.v, b); });
}
// координаты указателя на холсте
const simPos = (cv, e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
// график-лента: массив [t, y], последние span секунд, в прямоугольнике (X, Y, w, h), шкала ±ymax
function simStrip(x, pts, X, Y, w, h, span, ymax, col, C, title, unit) {
  x.save(); x.fillStyle = C.dark ? 'rgba(255,255,255,.04)' : 'rgba(0,0,0,.035)'; simRR(x, X, Y, w, h, 8); x.fill();
  x.strokeStyle = C.line; x.lineWidth = 1; x.beginPath(); x.moveTo(X + 6, Y + h / 2); x.lineTo(X + w - 6, Y + h / 2); x.stroke();
  x.font = '600 11px "Golos UI", sans-serif'; x.fillStyle = C.mute; x.textAlign = 'left'; x.fillText(title, X + 8, Y + 14); x.textAlign = 'right'; x.fillText('±' + simN(ymax, 2) + ' ' + unit, X + w - 8, Y + 14);
  if (pts.length > 1) {
    const t1 = pts[pts.length - 1][0], t0 = t1 - span; x.beginPath(); x.rect(X, Y, w, h); x.clip(); x.strokeStyle = col; x.lineWidth = 2; x.beginPath();
    let first = true; for (const [t, y] of pts) { if (t < t0) continue; const px = X + 6 + (t - t0) / span * (w - 12), py = Y + h / 2 - Math.max(-1.1, Math.min(1.1, y / ymax)) * (h / 2 - 8); if (first) { x.moveTo(px, py); first = false; } else x.lineTo(px, py); } x.stroke();
  }
  x.restore();
}
