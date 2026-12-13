/* =====================================================================
   п. 41. Атмосфера тренажёра РБМК: черенковское свечение активной зоны (ярче с мощностью),
   красная пульсация по краям экрана при несквитированной аварийной сигнализации,
   ночная смена (22:00–06:00 по часам смены) - пульт в полумраке. На модель реактора не влияет.
   ===================================================================== */
if (typeof rbDraw === 'function') {
  const _rbDraw = rbDraw;
  rbDraw = function () {
    _rbDraw.apply(this, arguments);
    const G = RBG, c = $('#rb-core'); if (!G || !c) return; const S = G.S, x = c.getContext('2d'), W = c.width, H = c.height, R = Math.min(W, H) / 2 - 6, cx = W / 2, cy = H / 2;
    const p = Math.max(0, Math.min(1.4, S.P || 0)); if (p < .004 && !S.broken) return;
    const t = performance.now() / 1000, fl = 1 + Math.sin(t * 7.3) * .03 + Math.sin(t * 2.1) * .04, a = Math.min(.75, (.12 + Math.sqrt(p) * .55) * fl);
    x.save(); x.globalCompositeOperation = 'lighter';
    const g = x.createRadialGradient(cx, cy, R * .05, cx, cy, R * 1.02);
    if (S.broken) { g.addColorStop(0, `rgba(255,90,60,${a})`); g.addColorStop(.6, `rgba(200,30,30,${a * .5})`); g.addColorStop(1, 'rgba(120,0,0,0)'); }
    else { g.addColorStop(0, `rgba(120,200,255,${a})`); g.addColorStop(.55, `rgba(40,110,255,${a * .55})`); g.addColorStop(1, 'rgba(20,40,160,0)'); }
    x.fillStyle = g; x.beginPath(); x.arc(cx, cy, R, 0, Math.PI * 2); x.fill(); x.restore();
  };
}
setInterval(() => {
  const b = document.body, G = typeof RBG !== 'undefined' ? RBG : null, on = SCREEN === 'rbmk' && G && G.S;
  let alarm = false, night = false;
  if (on) { const A = G.alarms || {}, K = G.ackA || {}; alarm = ['ozr', 'per', 'pw', 'press', 'lvl'].some(k => A[k] && !K[k]) || !!G.S.broken;
    const h = Math.floor((((G.S.clock || 0) % 86400) + 86400) % 86400 / 3600); night = h >= 22 || h < 6; }
  b.classList.toggle('rb-alarm', !!alarm); b.classList.toggle('rb-night', !!night);
}, 400);
