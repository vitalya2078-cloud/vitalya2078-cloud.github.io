/* =====================================================================
   «Ядро» (Физпрактикум 3.0): живая сцена из частиц позади интерфейса и новый вид всех экранов (стили - core.css).
   Сцена на каждом экране своя: тема курса (механика - орбиты, электромагнетизм - катушка и поле, оптика - линза и лучи...),
   Помощник - сияние, тренажёры - активная зона реактора. На экранах с текстом и работой (конспект, лабораторная работа,
   экзамен, тренажёр, кабинет преподавателя) частицы не рисуются вовсе - процессор свободен.
   Слабые компьютеры и Windows 7: «Полные» эффекты - 2600 частиц и до 60 кадров в секунду, «Экономные» - 1000 частиц, 30 кадров,
   пониженное разрешение, «Без движения» - кадр рисуется один раз. «Авто» (по умолчанию): на слабом компьютере - без движения,
   иначе полные, а если компьютер не успевает - программа сама переходит на экономные.
   Светлая тема «Утро»: тёмные частицы, цвет темы - в мягком сиянии за ними.
   Классический вид 2.x не удалён: «Профиль» → «Настройки» → «Вид программы».
   ===================================================================== */
const CORE = { look: lsGet('fz-look', 'core'), fx: lsGet('fz-fx', 'auto'), t: lsGet('fz-core-t', '') };
const coreOn = () => CORE.look !== 'classic';
// вид темы: форма из частиц и цвет (по номеру темы банка, для школьных и своих тем - по названию)
const CORE_TV = { 1: ['mech', '#5AA9FF'], 2: ['estat', '#B197FC'], 3: ['emag', '#FF8A3D'], 4: ['gas', '#FF6B9A'], 5: ['wave', '#2DD4BF'], 6: ['optic', '#FFD84D'], 7: ['atom', '#7DD3FC'], 8: ['crys', '#CBD5E1'], 9: ['nuc', '#4ADE80'] };
const CORE_TD = { mech: 'Движение, силы и законы сохранения - основа всей физики.', estat: 'Заряды, поля и потенциалы. Откуда берётся напряжение и как течёт ток.', emag: 'Меняющееся поле рождает ток: магнитное поле, индукция, правило Ленца.',
  gas: 'Газы, температура и тепловые машины: почему двигатель не может отдать всё тепло.', wave: 'Маятники, звук и электромагнитные волны.', optic: 'Как свет преломляется, интерферирует и строит изображения.',
  atom: 'Фотоны, фотоэффект и строение атома.', crys: 'Кристаллы, проводники и полупроводники.', nuc: 'Ядерные силы, радиоактивный распад и энергия звёзд.', sphere: 'Как устроена физика и как её изучают.' };
function coreKind(id, title) {
  if (CORE_TV[id]) return CORE_TV[id];
  const t = String(title || '').toLowerCase();
  const R = [[/ядр|радиоакт|элементарн/, 9], [/квант|атом/, 7], [/твёрд|кристал/, 8], [/свет|оптик/, 6], [/колеб|волн|звук/, 5], [/магнит/, 3], [/электр/, 2], [/тепл|молекул|термодин|вещест|газ/, 4], [/механ|движен|давлен|сил|работа|энерги|тел/, 1]];
  const m = R.find(([r]) => r.test(t)); return m ? CORE_TV[m[1]] : ['sphere', '#8AA4FF'];
}
const coreTopics = () => { try { return typeof bankTopicsOn === 'function' ? bankTopicsOn() : []; } catch (e) { return []; } };
function coreTopic() {
  const L = coreTopics(); if (!L.length) return null;
  return L.find(x => String(x.id) === String(CORE.t)) || L[0];
}
// тема по экрану: конспект - его тема, работа - тема работы, иначе выбранная на главной
function coreTopicOf() {
  try {
    if (PAGE === 'notes' && NOTE && NOTES && NOTES.byId) { const x = NOTES.byId[NOTE]; if (x && x.kind === 'topic') return coreKind(x.n, x.title); if (x) return coreLabKind(x.n); }
    if (PAGE === 'labs' && typeof LSEL === 'number' && LSEL) return coreLabKind(LSEL);
  } catch (e) {}
  const t = coreTopic(); return t ? coreKind(t.id, t.title) : ['sphere', '#8AA4FF'];
}
function coreLabKind(n) {
  const c = (typeof COURSES !== 'undefined' && COURSES[0]) || null, tp = c && (c.topics || []).find(t => (t.labs || []).includes(n));
  return tp ? coreKind(tp.n, tp.t) : ['sphere', '#8AA4FF'];
}

/* ---------- сцена: частицы на canvas позади интерфейса ---------- */
const CORE_FX = (() => {
  const Q = { full: { n: 2600, res: 1, fps: 60, calm: 24, grp: 3 }, eco: { n: 1000, res: .6, fps: 30, calm: 0, grp: 1 }, off: { n: 1400, res: .8, fps: 0, calm: 0, grp: 1 } };
  let QM = 'full', N = Q.full.n, W = 1366, H = 768, DPR = Math.min(2, window.devicePixelRatio || 1), cv = null, x = null, glow = null;
  const rnd = (i, s) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
  function shape(kind, N) {
    const P = new Float32Array(N * 3), cols = Math.round(Math.sqrt(N * 1.6)), rows = Math.ceil(N / cols);
    for (let i = 0; i < N; i++) {
      let a = 0, b = 0, c = 0; const u = rnd(i, 1), v = rnd(i, 2), w = rnd(i, 3), f = i / N;
      const ball = r => { const ph = Math.acos(1 - 2 * u), th = v * 6.283, rr = r * Math.cbrt(w); a = rr * Math.sin(ph) * Math.cos(th); b = rr * Math.cos(ph); c = rr * Math.sin(ph) * Math.sin(th); };
      if (kind === 'sphere') { const ph = Math.acos(1 - 2 * (i + .5) / N), th = Math.PI * (1 + Math.sqrt(5)) * i, r = 1 + (u - .5) * .04; a = r * Math.sin(ph) * Math.cos(th); b = r * Math.cos(ph); c = r * Math.sin(ph) * Math.sin(th); }
      else if (kind === 'mech') { if (f < .19) ball(.22); else { const k = i % 4, R = [.5, .75, 1, 1.25][k], tl = [.3, -.5, .15, .7][k], t = u * 6.283, xx = R * Math.cos(t), zz = R * Math.sin(t); a = xx; b = zz * Math.sin(tl) + (w - .5) * .02; c = zz * Math.cos(tl); } }
      else if (kind === 'estat') { if (f < .3) { ball(.16); a += i % 2 ? .7 : -.7; } else { const az = (i % 12) / 12 * 6.283, h = [.18, .4, .66, .95, 1.3][i % 5], t = u, rr = h * Math.sin(Math.PI * t); a = -.7 + 1.4 * t; b = rr * Math.cos(az); c = rr * Math.sin(az); } }
      else if (kind === 'emag') { if (f < .27) { const t = u * Math.PI * 14; a = .2 * Math.cos(t); c = .2 * Math.sin(t); b = (v - .5) * .9; } else { const az = (i % 10) / 10 * 6.283, L = [.55, .75, .95, 1.15][i % 4], th = .25 + u * (Math.PI - .5), r = L * Math.sin(th) ** 2 * 1.15; a = r * Math.sin(th) * Math.cos(az); c = r * Math.sin(th) * Math.sin(az); b = r * Math.cos(th) * 1.3; } }
      else if (kind === 'wave') { a = (i % cols) / (cols - 1) * 2.4 - 1.2; c = Math.floor(i / cols) / (rows - 1) * 2.4 - 1.2; }
      else if (kind === 'optic') { if (f < .23) { const t = u * 6.283, r = Math.sqrt(v) * .75; a = Math.cos(t) * r * .12; b = Math.sin(t) * r; c = Math.cos(t) * r * .05 + (w - .5) * .02; } else { const k = i % 9, y0 = (k / 8 - .5) * 1.3, s = u * 2.4 - 1.3; a = s; b = s < 0 ? y0 : y0 * (1 - s / .9); c = (w - .5) * .03; } }
      else if (kind === 'atom') { if (f < .115) ball(.12); else { const k = i % 3, t = u * 6.283, tl = [0, 1.05, 2.1][k], xx = Math.cos(t), yy = .38 * Math.sin(t); a = xx * Math.cos(tl) - yy * Math.sin(tl); b = xx * Math.sin(tl) + yy * Math.cos(tl); c = (w - .5) * .05; } }
      else if (kind === 'gas') ball(1.05);
      else if (kind === 'crys') { const g = 7, ix = i % g, iy = Math.floor(i / g) % g, iz = Math.floor(i / 49) % g; a = (ix / 6 - .5) * 1.5 + (u - .5) * .02; b = (iy / 6 - .5) * 1.5 + (v - .5) * .02; c = (iz / 6 - .5) * 1.5; }
      else if (kind === 'nuc') { if (f < .35) ball(.38); else { const ph = Math.acos(1 - 2 * u), th = v * 6.283, r = .55 + w * .45; a = r * Math.sin(ph) * Math.cos(th); b = r * Math.cos(ph); c = r * Math.sin(ph) * Math.sin(th); } }
      else if (kind === 'reactor') { const ch = i % 330, gx = ch % 22, gz = Math.floor(ch / 22); let px = (gx / 21 - .5) * 2, pz = (gz / 14 - .5) * 2 * 14 / 21 * 1.5; if (px * px + pz * pz > 1.05) { const k = Math.atan2(pz, px); px = Math.cos(k) * (.4 + u * .6); pz = Math.sin(k) * (.4 + u * .6); } const rod = rnd(ch, 8) > .86; a = px; c = pz; b = (rod ? .15 + v * .55 : v * .35) - .25; }
      else if (kind === 'halo') { const t = u * 6.283, R = 1 + (v - .5) * .08 + (f > .8 ? (w - .5) * .7 : 0); a = R * Math.cos(t); b = R * Math.sin(t); c = (w - .5) * .12; }
      else if (kind === 'shell') { if (f < .7) { const ph = Math.acos(1 - 2 * (i + .5) / (N * .7)), th = Math.PI * (1 + Math.sqrt(5)) * i; a = Math.sin(ph) * Math.cos(th); b = Math.cos(ph); c = Math.sin(ph) * Math.sin(th); } else { const t = u * 6.283, R = 1.35 + v * .3; a = R * Math.cos(t); c = R * Math.sin(t); b = (w - .5) * .03; } }
      else if (kind === 'dot') { a = (u - .5) * .04; b = (v - .5) * .04; c = (w - .5) * .04; }
      else { a = (u - .5) * 7; b = (v - .5) * 5; c = (w - .5) * 4; }
      P[i * 3] = a; P[i * 3 + 1] = b; P[i * 3 + 2] = c;
    }
    return P;
  }
  const SHC = {}, SH = k => SHC[k + N] || (SHC[k + N] = shape(k, N));
  let cur, from, to, mt = 1, mdur = 1.5, kind = 'sphere', R5, R7;
  function alloc() { cur = new Float32Array(SH(kind)); from = cur; to = SH(kind); R5 = new Float32Array(N); R7 = new Uint8Array(N); for (let i = 0; i < N; i++) { R5[i] = rnd(i, 5); R7[i] = rnd(i, 7) > .93 ? 1 : 0; } }
  const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const SC = { fx: .7, fy: .44, fs: .3, rs: .25, tilt: .35, al: 1, level: 'live', color: '#FF8A3D' };
  let col = hex('#FF8A3D'), colT = col.slice(), cx0 = 0, cy0 = 0, scl = 0, tilt = .35, rot = 0, T = 0, running = false, lastD = 0, dirty = true, slow = 0, slowN = 0, auto = true, fpsN = 0, fpsT = 0, fpsV = 0;
  const tx = () => SC.fx * W, ty = () => SC.fy * H, ts = () => SC.fs * Math.min(W, H * 1.6);
  const light = () => document.documentElement.dataset.theme === 'light';
  function size() {
    if (!cv) return; W = window.innerWidth || 1366; H = window.innerHeight || 768;
    const s = Q[QM].res * DPR; cv.width = Math.round(W * s); cv.height = Math.round(H * s); cv.style.width = W + 'px'; cv.style.height = H + 'px'; x.setTransform(s, 0, 0, s, 0, 0);
    cx0 = tx(); cy0 = ty(); scl = ts(); dirty = true;
  }
  function mount() {
    if (cv) return true; if (!document.body) return false;
    document.body.insertAdjacentHTML('afterbegin', '<canvas id="fz-core" aria-hidden="true"></canvas><div id="fz-glow" aria-hidden="true"></div>');
    cv = document.getElementById('fz-core'); x = cv.getContext('2d'); glow = document.getElementById('fz-glow');
    alloc(); size(); window.addEventListener('resize', () => { size(); wake(); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); });
    return true;
  }
  function morph(k, d) { from = new Float32Array(cur); to = SH(k); kind = k; mt = QM === 'off' ? 1 : 0; mdur = d || 1.5; if (QM === 'off') cur.set(to); wake(); }
  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  function wake() { dirty = true; if (!running && cv) { running = true; requestAnimationFrame(frame); } }
  function frame(now) {
    const q = Q[QM], dist = Math.abs(cx0 - tx()) + Math.abs(cy0 - ty()) + Math.abs(scl - ts()) + Math.abs(tilt - SC.tilt) * 100 + Math.abs(col[0] - colT[0]) + Math.abs(col[1] - colT[1]) + Math.abs(col[2] - colT[2]);
    const moving = QM !== 'off' && (mt < 1 || dist > 1);
    let cap = SC.level === 'live' ? q.fps : SC.level === 'calm' ? q.calm : 0;
    if (moving) cap = q.fps;
    if (document.hidden || SC.al === 0) cap = 0;
    if ((cap === 0 && !dirty) || (SC.al === 0 && !moving)) { running = false; return; }
    if (cap && !dirty && now - lastD < 1000 / cap - 3) { requestAnimationFrame(frame); return; }
    const dt = Math.min(.05, (now - (lastD || now)) / 1000) || .016; lastD = now;
    if (QM === 'off') { cx0 = tx(); cy0 = ty(); scl = ts(); tilt = SC.tilt; col = colT.slice(); mt = 1; cur.set(to); }
    dirty = false; draw(dt);
    fpsN++; if (now - fpsT > 500) { fpsV = Math.round(fpsN * 1000 / (now - fpsT)); fpsN = 0; fpsT = now; }
    // компьютер не успевает (кадр дольше 26 мс в среднем) - экономный режим
    if (auto && QM === 'full' && cap >= 60) { slowN++; slow += dt; if (slowN === 90) { if (slow / 90 > .026) { setQ('eco'); lsSet('fz-fx-auto', 'eco'); if (typeof toast === 'function') toast(`${typeof ic === 'function' ? ic('gauge') : ''} Компьютер не успевает - включены экономные эффекты`); } slowN = 0; slow = 0; } }
    requestAnimationFrame(frame);
  }
  function draw(dt) {
    T += dt; mt = Math.min(1, mt + dt / mdur); const e = ease(mt), k = Math.min(1, dt * 2.2), L = light();
    if (mt < 1) for (let i = 0; i < N * 3; i++) cur[i] = from[i] + (to[i] - from[i]) * e; else cur.set(to);
    for (let j = 0; j < 3; j++) col[j] += (colT[j] - col[j]) * Math.min(1, dt * 2.5);
    cx0 += (tx() - cx0) * k; cy0 += (ty() - cy0) * k; scl += (ts() - scl) * k; tilt += (SC.tilt - tilt) * k; rot += dt * SC.rs;
    x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1;
    if (L || QM === 'off') x.clearRect(0, 0, W, H); else { x.fillStyle = 'rgba(5,5,8,.32)'; x.fillRect(0, 0, W, H); }   // тёмная: короткий след за частицами
    if (!L) { const g = x.createRadialGradient(cx0, cy0, 0, cx0, cy0, scl * 2.2); g.addColorStop(0, `rgba(${col[0] | 0},${col[1] | 0},${col[2] | 0},.07)`); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, W, H); }
    x.globalCompositeOperation = L ? 'source-over' : 'lighter';
    const G = Q[QM].grp, NB = 4, P4 = []; for (let j = 0; j < G * NB + 1; j++) P4.push(new Path2D());
    const cyr = Math.cos(rot), syr = Math.sin(rot), rx = tilt + (SC.rs ? Math.sin(T * .3) * .08 : 0), cxr = Math.cos(rx), sxr = Math.sin(rx), sq = QM === 'eco', ss = scl / 230, wv = kind === 'wave' ? Math.max(0, (mt - .5) * 2) : 0;
    for (let i = 0; i < N; i++) {
      const i3 = i * 3; let a = cur[i3], b = cur[i3 + 1], c = cur[i3 + 2];
      if (wv) b += wv * .28 * Math.sin(a * 4 - T * 2.2) * Math.cos(c * 3.2);
      else if (kind === 'emag' && i > N * .27) { const s = 1 + .04 * Math.sin(T * 2 + i); a *= s; c *= s; }
      else if (kind === 'reactor') b += Math.sin(T * 3 + i) * .008;
      else if (kind === 'halo') { const s = 1 + .03 * Math.sin(T * 3 + i * .1); a *= s; b *= s; }
      let X = a * cyr + c * syr, Z = -a * syr + c * cyr; const Y = b * cxr - Z * sxr; Z = b * sxr + Z * cxr;
      if (3.2 + Z < .4) continue; const p = 3.2 / (3.2 + Z), sx = cx0 + X * scl * p, sy = cy0 - Y * scl * p;
      if (sx < -10 || sx > W + 10 || sy < -10 || sy > H + 10) continue;
      const r = Math.max(.25, (.7 + (1 - Z) * .55) * p * ss), br = Math.max(.15, Math.min(.999, .55 + (-Z) * .35 + R5[i] * .25)), pa = P4[((br * NB) | 0) * G + (i % G)];
      if (sq) pa.rect(sx - r, sy - r, r * 2, r * 2); else { pa.moveTo(sx + r, sy); pa.arc(sx, sy, r, 0, 6.283); }
      if (R7[i] && !L) { if (sq) P4[G * NB].rect(sx - r * .6, sy - r * .6, r * 1.2, r * 1.2); else { P4[G * NB].moveTo(sx + r * .7, sy); P4[G * NB].arc(sx, sy, r * .7, 0, 6.283); } }
    }
    const acs = `rgb(${col[0] | 0},${col[1] | 0},${col[2] | 0})`;
    for (let bk = 0; bk < NB; bk++) {
      x.globalAlpha = Math.min(1, (bk + .6) / NB * (L ? 1 : .62));
      // «Утро» (вариант 6): тёмные частицы, цвет темы - в сиянии за ними (#fz-glow)
      for (let g = 0; g < G; g++) { x.fillStyle = L ? `rgb(${20 + bk * 2},${20 + bk * 2},${28 + bk * 2})` : acs; x.fill(P4[bk * G + g]); }
    }
    if (!L) { x.fillStyle = '#fff'; x.globalAlpha = .45; x.fill(P4[G * NB]); }
    x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
  }
  function setQ(m) { if (!Q[m]) m = 'full'; QM = m; N = Q[m].n; document.body.classList.toggle('cx-eco', m !== 'full'); const k = kind; alloc(); kind = k; to = SH(k); from = SH('dot'); cur = new Float32Array(from); mt = QM === 'off' ? 1 : 0; mdur = 1; if (QM === 'off') cur.set(to); size(); wake(); }
  function glowAt() {
    if (!glow) return; const px = SC.fx * 100, py = SC.fy * 100, c = SC.color;
    glow.style.opacity = SC.al ? Math.min(1, SC.al + .2) : 0;
    glow.style.background = light() ? `radial-gradient(560px 440px at ${px}% ${py}%, ${c}70, ${c}10 55%, transparent 75%), radial-gradient(500px 400px at ${px + 12}% ${py + 18}%, #8AA4FF26, transparent 70%)`
      : `radial-gradient(900px 600px at ${px}% ${py}%, ${c}14, transparent 70%)`;
  }
  return {
    mount, wake, setQ, fps: () => fpsV, q: () => QM, setAuto: a => { auto = a; },
    scene(o) {
      if (!mount()) return;
      const k = o.shape && o.shape !== kind; Object.assign(SC, o); colT = hex(SC.color);
      cv.style.opacity = SC.al; if (k) morph(o.shape, o.dur); glowAt(); wake();
    },
  };
})();

// режим эффектов: выбор пользователя или «авто» (слабый компьютер - без движения; не успевает - экономные)
function coreFxMode() {
  const v = CORE.fx; if (v === 'full' || v === 'eco' || v === 'off') return v;
  if (typeof fzLite === 'function' && fzLite()) return 'off';
  return lsGet('fz-fx-auto', '') === 'eco' ? 'eco' : 'full';
}
let CORE_Q = '';
// сцена по экрану: где стоит, какая форма, живая (live) / спокойная (calm, реже кадры) / неподвижная (still) / нет (al 0)
function coreSceneFor() {
  const tv = coreTopicOf(), [shape, color] = tv;
  const S = typeof SCREEN === 'string' ? SCREEN : '', P = typeof PAGE === 'string' ? PAGE : '';
  const corner = (sh, c, al) => ({ shape: sh || shape, color: c || color, fx: .86, fy: .17, fs: .1, al: al == null ? .7 : al, level: 'calm', tilt: .35, rs: .2 });
  if (S === 'home') { const pick = document.querySelector('.fz-login.cx-in'); return { shape: 'sphere', color: '#8AA4FF', fx: pick ? .76 : .46, fy: pick ? .47 : .5, fs: pick ? .17 : .2, al: 1, level: 'live', tilt: .2, rs: .18 }; }
  if (S === 'teacher') return corner('sphere', '#8AA4FF', .5);
  if (S === 'test') return coreTestScene();
  if (S === 'rbmk' && typeof RBG !== 'undefined' && RBG && RBG.view === 'sum') { const P0 = RBG.S ? RBG.S.P : 1; return { shape: 'sphere', color: RBG.S && RBG.S.az ? '#FF5D6C' : '#5CB8FF', fx: .7, fy: .47, fs: .17, al: Math.max(.35, Math.min(1, P0)), level: P0 > .3 ? 'live' : 'calm', tilt: .2, rs: .18 }; }
  if (S !== 'labs') return { al: 0, level: 'still' };   // работа, РБМК
  if (P === 'main' && CORE_OV) return { shape, color, fx: .74, fy: .32, fs: shape === 'mech' || shape === 'optic' ? .11 : .13, al: 1, level: 'live', tilt: shape === 'wave' ? .6 : .35, rs: .22 };
  if (P === 'main') return { shape, color, fx: .6, fy: .42, fs: shape === 'mech' || shape === 'optic' ? .14 : .17, al: 1, level: 'live', tilt: shape === 'wave' ? .6 : .35, rs: .22 };
  if (P === 'helper') { const a = document.querySelector('.hpx-mav'), r = a && a.getBoundingClientRect(), W = innerWidth, H = innerHeight;   // ореол - вокруг чайки
    return { shape: 'halo', color: '#FF8A3D', fx: r && r.width ? (r.left + r.width / 2) / W : .2, fy: r && r.width ? (r.top + r.height / 2) / H : .4, fs: r && r.width ? r.width * .62 / Math.min(W, H * 1.6) : .07, al: .9, level: 'calm', tilt: 0, rs: .06 }; }
  if (P === 'labs') { const n = typeof LSEL !== 'undefined' ? LSEL : 0, k = typeof coreLabKind === 'function' ? coreLabKind(n) : [shape, color];
    return { shape: k[0], color: k[1], fx: .73, fy: .36, fs: k[0] === 'mech' || k[0] === 'optic' ? .14 : .17, al: 1, level: 'live', tilt: k[0] === 'wave' ? .6 : .35, rs: .2 }; }
  if (P === 'notes' && !NOTE) return { shape, color, fx: .8, fy: .5, fs: .13, al: .9, level: 'calm', tilt: shape === 'wave' ? .6 : .35, rs: .18 };
  if (P === 'notes' && NOTE && /^[tl]\d/.test(NOTE)) return { shape, color, fx: .79, fy: .45, fs: shape === 'mech' || shape === 'optic' ? .11 : .13, al: .85, level: 'calm', tilt: shape === 'wave' ? .6 : .35, rs: .16 };
  if (P === 'notes' && NOTE) return { al: 0, level: 'still' };
  if (P === 'tasks' && typeof TK !== 'undefined' && TK) return { al: 0, level: 'still' };
  if (typeof SIM_PAGES !== 'undefined' && SIM_PAGES.includes(P)) return { al: 0, level: 'still' };
  if (P === 'sims') return corner('reactor', '#5AB4FF');
  if (P === 'tests' || P === 'entry' || P === 'results') return corner('shell', P === 'results' ? '#4ADE80' : color);
  if (P === 'ref') return corner('crys', '#CBD5E1', .55);
  if (P === 'profile' && typeof PTAB !== 'undefined' && PTAB === 'look') return { shape: 'sphere', color: '#8AA4FF', fx: .79, fy: .46, fs: .14, al: 1, level: 'live', tilt: .2, rs: .18 };
  if (P === 'journal' || P === 'chat' || P === 'profile' || P === 'about') return corner('sphere', '#8AA4FF', .5);
  return corner();
}
// экзамен: спокойная сфера справа (цвет темы); итог - оболочка цвета оценки вокруг огромной цифры
function coreTestScene() {
  const T = typeof TQ !== 'undefined' && TQ; if (!T) return { al: 0, level: 'still' };
  const W = innerWidth, H = innerHeight, at = (sel, fx, fy) => { const e = document.querySelector(sel), r = e && e.getBoundingClientRect(); return r && r.width ? [(r.left + r.width / 2) / W, (r.top + r.height / 2) / H] : [fx, fy]; };
  const tc = () => { const t = T.topic; if (typeof t !== 'number') return '#FF8A3D'; try { return coreKind(t, typeof topicName === 'function' ? topicName(t) : '')[1]; } catch (e) { return '#FF8A3D'; } };
  if (T.done) { const r = T.result || {}, ex = r.kind === 'exam', g = r.grade, [x, y] = at(ex ? '.fz-gbig' : '.fz-res > .fz-big', .5, .45);
    if (r.kind === 'entry' || r.kind === 'exit') return { al: 0, level: 'still' };
    return { shape: 'shell', color: !ex ? tc() : g >= 4 ? '#4ADE80' : g === 3 ? '#F5B83D' : '#FF5D6C', fx: x, fy: y, fs: .16, al: ex && g >= 4 ? 1 : .85, level: ex && g >= 4 ? 'live' : 'calm', tilt: .35, rs: .2 }; }
  return { shape: 'sphere', color: tc(), fx: .84, fy: .6, fs: .09, al: .9, level: 'calm', tilt: .25, rs: .16 };
}
// тренажёры (вид «Ядро», курсант): переключатель внизу экрана, как в концепте
const CORE_SIMN = { rbmk: 'РБМК-1000', optics: 'Тонкая линза', ship: 'Плавание тел', optics2: 'Зеркала и призма', circuits: 'Электрические цепи', gas: 'Газ в цилиндре', waves: 'Колебания и волны', compass: 'Компас' };
function coreSimSw() {
  let w = document.getElementById('cx-simsw'); const P = typeof PAGE === 'string' ? PAGE : '';
  const on = typeof SCREEN === 'string' && SCREEN === 'labs' && typeof SIM_PAGES !== 'undefined' && SIM_PAGES.includes(P) && !document.querySelector('.fz-app.tch') && typeof simsOn === 'function' && simsOn().length > 1;
  document.body.classList.toggle('cx-simp', !!on);
  if (!on) { if (w) w.remove(); return; }
  if (!w) { w = document.createElement('nav'); w.id = 'cx-simsw'; w.className = 'cx-simsw'; w.setAttribute('aria-label', 'Тренажёры'); document.body.appendChild(w); }
  const h = simsOn().map(x => `<button class="${x[0] === P ? 'on' : ''}" data-d="page" data-v="${x[0]}"${x[0] === P ? ' aria-current="page"' : ''}>${esc(CORE_SIMN[x[0]] || x[1])}</button>`).join('');
  if (w.dataset.h !== P + h.length) { w.dataset.h = P + h.length; w.innerHTML = h; }
}
// верхнее меню в узком окне (ноутбук, масштаб Windows 125-150 %): меряем, влезает ли строка, и ужимаем по шагам,
// чтобы пункты не налезали на кнопки справа; в кабинете на последнем шаге разделы группы уходят второй строкой
const CORE_NFIT = ['cx-n1', 'cx-n2', 'cx-n3'];
function coreNavFit() {
  const B = document.body.classList, n = [...document.querySelectorAll('.fz-app > .fz-nav')].find(x => x.offsetWidth);
  B.add('cx-nfm'); CORE_NFIT.forEach(c => B.remove(c)); if (!n || !coreOn() || !n.offsetWidth) { B.remove('cx-nfm'); return; }   // cx-nfm: без анимаций на время замера
  const tch = !!n.closest('.tch'), cap = !tch && document.querySelector('.fz-app:not(.tch) .fz-cap');
  const over = () => { const lim = cap && cap.offsetWidth ? cap.getBoundingClientRect().left - 10 : n.getBoundingClientRect().right - 8;
    let r = 0; for (const c of n.querySelectorAll(tch ? ':scope > *, .tgr > *, .tsub > *' : ':scope > *')) if (c.offsetWidth && getComputedStyle(c).position !== 'fixed') r = Math.max(r, c.getBoundingClientRect().right);
    return r > lim || n.scrollWidth > n.clientWidth + 1; };
  for (let i = 0; i < CORE_NFIT.length && over(); i++) B.add(CORE_NFIT[i]);
  void n.offsetWidth; B.remove('cx-nfm');
}
let CORE_NFR = 0, CORE_NFT = 0;
window.addEventListener('resize', () => { cancelAnimationFrame(CORE_NFR); CORE_NFR = requestAnimationFrame(() => { try { coreNavFit(); } catch (e) {} }); });
let CORE_LOOKON = null;
function coreAfter() {
  const B = document.body.classList, on = coreOn();
  B.toggle('core', on); B.toggle('classic', !on); B.toggle('wk', typeof SCREEN === 'string' && SCREEN === 'work');
  B.toggle('cx-ovm', on && CORE_OV && typeof PAGE !== 'undefined' && PAGE === 'main' && typeof SCREEN === 'string' && SCREEN === 'labs');
  window.FZ_CORE = on; if (typeof sceneTheme === 'function' && CORE_LOOKON !== on) { CORE_LOOKON = on; sceneTheme(); }   // стенды ЛР: фон-комната только в классическом виде
  if (!on) { document.documentElement.style.removeProperty('--sim-panel'); document.documentElement.style.removeProperty('--sim-panel2'); }
  if (!on) { const c = document.getElementById('fz-core'), g = document.getElementById('fz-glow'); if (c) c.style.opacity = 0; if (g) g.style.opacity = 0; return; }
  { const R = document.documentElement.style, lt = isLight();   // тренажёры: без тёмных «коробок» - подложки приборов и графиков почти прозрачные
    R.setProperty('--sim-panel', lt ? 'rgba(20,32,60,.035)' : 'rgba(255,255,255,.028)'); R.setProperty('--sim-panel2', lt ? 'rgba(20,32,60,.06)' : 'rgba(255,255,255,.05)'); }
  try { coreNavFit(); } catch (e) {}
  clearTimeout(CORE_NFT); CORE_NFT = setTimeout(() => { try { coreNavFit(); } catch (e) {} }, 400);   // после подгрузки шрифта и счётчиков
  if (!CORE_FX.mount()) return;
  const q = coreFxMode(); if (q !== CORE_Q) { CORE_Q = q; CORE_FX.setAuto(CORE.fx === 'auto'); CORE_FX.setQ(q); }
  B.toggle('cx-still', q === 'off');
  if (typeof PAGE !== 'undefined' && PAGE === 'profile' && typeof PTAB !== 'undefined' && PTAB === 'look') { const t = document.querySelector('.fz-tbt'); if (t) t.innerHTML = '<b>Внешний вид</b><small>Настройки</small>'; }
  if (CORE_PROJ && !coreNoteRoot()) coreProj(false);
  coreNoteDeco();
  coreHeroWire(); coreSimSw();
  const s = coreSceneFor(); B.toggle('cx-dark', !s.al); CORE_FX.scene(s);
  coreFit();
}
// главная без прокрутки: если не помещается, тема ужимается по шагам (t1 - без цифр, t2 - только круг тем, t3 - без темы)
function coreFit() {
  const h = document.querySelector('.cx-hero'); if (!h || !ui.main) return;
  h.classList.remove('t1', 't2', 't3');   // тема только ужимается (без цифр, без строки) - целиком не прячется никогда
  for (const c of ['t1', 't2']) { if (ui.main.scrollHeight <= ui.main.clientHeight + 2) break; h.classList.add(c); }
  clearTimeout(CORE_FITT); CORE_FITT = setTimeout(() => { const x = document.querySelector('.cx-hero'); if (x !== h || !h.isConnected) return; h.classList.remove('t1', 't2');
    for (const c of ['t1', 't2']) { if (ui.main.scrollHeight <= ui.main.clientHeight + 2) break; h.classList.add(c); } }, 450);   // повтор после шрифта и окна приветствия
}
let CORE_FITT = 0;
addEventListener('resize', () => { if (coreOn()) coreFit(); });

/* ---------- главная: тема крупно, сцена темы, круг тем ---------- */
function coreHero() {
  const L = coreTopics(), t = coreTopic(); if (!t) return '';
  const [shape, color] = coreKind(t.id, t.title), T = typeof tsLoad === 'function' ? tsLoad() : { self: {}, att: [] };
  const q = typeof bankTopic === 'function' ? bankTopic(t.id) : [], ok = q.filter(x => T.self[x.id] === 1).length, pct = q.length ? Math.round(ok / q.length * 100) : 0;
  const ex = (T.att || []).filter(a => a.topic === t.id).sort((a, b) => b.score - a.score)[0];
  const labs = ((typeof crsBase === 'function' ? (crsBase().topics || []) : []).find(x => String(x.n) === String(t.id)) || {}).labs || [];
  const ld = labs.filter(n => typeof labState === 'function' && PROFILE && (labState(n, PROFILE.id) || {}).done).length;
  const read = typeof nRead === 'function' && nRead()[typeof noteAlias === 'function' ? noteAlias('t' + t.id) : 't' + t.id];
  const i = L.indexOf(t), no = String(t.no || i + 1).padStart(2, '0'), les = coreLessons(t).L;
  // 3.0.2 (концепт): одна главная кнопка и «Обзор темы»; «Что делать сейчас» - одной строкой, весь список - по кнопке
  let nowL = []; try { nowL = typeof fzNowList === 'function' && PROFILE ? fzNowList() : []; } catch (e) { nowL = []; }
  const nw = nowL[0], now = nw ? `<div class="cx-now${nw.late ? ' late' : ''}"><span class="cx-nk">${esc(nw.tag)}</span><b>${esc(nw.t)}</b>${nw.go ? nw.go('cx-nl') : ''}<button class="cx-nl cx-nall" data-core-now="1">Все дела${nowL.length > 1 ? ' · ' + nowL.length : ''} ${ic('chevron-right')}</button></div>` : `<div class="cx-now"><button class="cx-nl cx-nall" data-core-now="1">Работы, задания и вопрос дня ${ic('chevron-right')}</button></div>`;
  return `<section class="cx-hero" style="--tc:${color}" data-shape="${shape}">
    <div class="cx-hl"><span class="cx-k">Тема ${no}${les.length ? ` · ${nPl(les.length, 'занятие', 'занятия', 'занятий')}` : ` · ${L.length} ${L.length % 10 === 1 && L.length !== 11 ? 'тема' : L.length % 10 >= 2 && L.length % 10 <= 4 && (L.length < 10 || L.length > 20) ? 'темы' : 'тем'} в курсе`}</span>
      <h2 class="cx-h">${esc(t.title)}</h2><p class="cx-p">${esc(CORE_TD[shape] || CORE_TD.sphere)}</p>
      <div class="cx-cta"><button class="cx-b pri" data-d="note" data-v="t${t.id}">${ic(read ? 'book-open' : 'play')} ${read ? 'Повторить конспект' : 'Читать конспект'}</button><button class="cx-b" data-core-ov="1">${ic('list')} Обзор темы</button></div>${now}</div>
    <div class="cx-st"><div><b>${pct}<small>%</small></b><span>вопросов темы решено</span></div><div><b>${ex ? ex.score : '—'}</b><span>${ex ? `лучший экзамен · «${ex.grade}»` : 'экзамен не сдавался'}</span></div>${labs.length ? `<div><b>${ld}<small> / ${labs.length}</small></b><span>работ темы защищено</span></div>` : ''}</div>
    <nav class="cx-dial" aria-label="Темы курса">${L.map((x, j) => `<button class="${x === t ? 'on' : ''}" data-core-t="${x.id}" title="${esc(x.title)}${x === t ? ' - нажмите ещё раз: обзор темы' : ''}"><small>${String(x.no || j + 1).padStart(2, '0')}</small><span>${esc(x.title)}</span></button>`).join('')}</nav>
  </section>`;
}
/* ---------- обзор темы (как в концепте): работы и экзамен темы, линия занятий из конспекта ---------- */
let CORE_OV = false;
function coreLessons(t) {
  const x = typeof NOTES !== 'undefined' && NOTES && NOTES.byId ? NOTES.byId[typeof noteAlias === 'function' ? noteAlias('t' + t.id) : 't' + t.id] || NOTES.byId['t' + t.id] : null; if (!x || !x.html) return { id: '', L: [] };
  const L = []; x.html.replace(/<h2 id="([^"]+)" class="les"><span class="les-n">([^<]*)<\/span><span class="les-h">([^<]*)<\/span>(?:<span class="les-t">([^<]*)<\/span>)?/g, (m, id, n, h, tm) => { L.push({ id, n, h, tm: tm || '' }); return m; });
  return { id: x.id, L };
}
function coreOverview() {
  const L = coreTopics(), t = coreTopic(); if (!t) return '';
  const [shape, color] = coreKind(t.id, t.title), i = L.indexOf(t), no = String(t.no || i + 1).padStart(2, '0'), { id: nid, L: les } = coreLessons(t);
  const mins = les.reduce((a, l) => a + (parseInt(l.tm, 10) || 0), 0), T = typeof tsLoad === 'function' ? tsLoad() : { att: [] };
  const labs = ((typeof crsBase === 'function' ? (crsBase().topics || []) : []).find(x => String(x.n) === String(t.id)) || {}).labs || [];
  const row = (k, a, b, attr) => `<button class="cx-ovr" ${attr}><small>${k}</small><b>${a}</b><span>${b}</span></button>`;
  const lr = labs.filter(n => typeof LABS !== 'undefined' && LABS[n]).map(n => { const S = PROFILE && typeof labState === 'function' ? labState(n, PROFILE.id) : null, st = S && S.done ? `<em class="ok">✓ защищена</em>` : S && S.max ? `<em class="on">идёт · шаг «${esc((LABS[n].steps[S.step] || LABS[n].steps[0])[1])}»</em>` : 'не начата';
    return row(`ЛР ${String(labNo(n)).padStart(2, '0')}`, esc(labTitle(n)), st, `data-core-lab="${n}"`); }).join('');
  const ex = (T.att || []).filter(a => a.topic === t.id).sort((a, b) => b.score - a.score)[0], qn = typeof examN === 'function' && typeof bankTopic === 'function' && bankTopic(t.id).length ? examN(t.id) : 0;
  const er = qn ? row('Экзамен', `Экзамен по теме · ${nPl(qn, 'вопрос', 'вопроса', 'вопросов')}`, ex ? `<em class="ok">лучший: ${ex.score} · «${ex.grade}»</em>` : 'не сдавался', 'data-d="page" data-v="tests"') : '';
  const nr = nid ? row('Конспект', esc(t.title), les.length ? nPl(les.length, 'занятие', 'занятия', 'занятий') : '', `data-d="note" data-v="${nid}"`) : '';
  const tl = les.length ? `<ol class="cx-tl">${les.map((l, j) => `<li><button data-core-les="${esc(l.id)}" data-v="${esc(nid)}"><i></i><small>${String(j + 1).padStart(2, '0')}</small><b>${esc(l.h)}</b><span>${esc(l.tm)}</span></button></li>`).join('')}</ol>` : '';
  return `<section class="cx-ov" style="--tc:${color}" data-shape="${shape}">
    <div class="cx-ovh"><button class="cx-back" data-core-ov="0">${ic('chevron-left')} Курс</button><span class="cx-k">Тема ${no}${les.length ? ` · ${nPl(les.length, 'занятие', 'занятия', 'занятий')}` : ''}${mins ? ` · ${nPl(Math.round(mins / 45), 'урок', 'урока', 'уроков')} по 45 мин` : ''}</span>
      <h2 class="cx-h">${esc(t.title)}</h2><p class="cx-p">${esc(CORE_TD[shape] || CORE_TD.sphere)}</p></div>
    <div class="cx-ovl">${nr}${lr}${er}</div>${tl}</section>`;
}
document.addEventListener('click', e => {
  const o = e.target.closest && e.target.closest('[data-core-ov]'); if (o) { CORE_OV = o.dataset.coreOv === '1'; render(); return; }
  const lb = e.target.closest && e.target.closest('[data-core-lab]'); if (lb) { CORE_OV = false; LSEL = +lb.dataset.coreLab; PAGE = 'labs'; render(); return; }
  const ls = e.target.closest && e.target.closest('[data-core-les]'); if (ls) { CORE_OV = false; const id = ls.dataset.coreLes; NOTE = ls.dataset.v; PAGE = 'notes'; render();
    setTimeout(() => { const h = document.getElementById(id); if (h) h.scrollIntoView({ block: 'start' }); }, 60); return; }
  if (e.target.closest && e.target.closest('[data-d="page"], [data-d="brand"], [data-d="note"]')) CORE_OV = false;
}, true);
document.addEventListener('keydown', e => { if (CORE_OV && e.key === 'Escape' && typeof PAGE !== 'undefined' && PAGE === 'main' && !document.querySelector('#modal:not([hidden])')) { CORE_OV = false; render(); } });
const CORE_AVC = ['linear-gradient(160deg,#5AA9FF,#2F6FD1)', 'linear-gradient(160deg,#F472B6,#B83280)', 'linear-gradient(160deg,#2DD4BF,#0F8A7A)', 'linear-gradient(160deg,#FBBF24,#C77A0A)', 'linear-gradient(160deg,#B197FC,#6D4FD0)', 'linear-gradient(160deg,#FF8A3D,#C2410C)', 'linear-gradient(160deg,#4ADE80,#15803D)'];
// «Все дела»: прежняя главная (что делать сейчас, работы, вопрос дня) - отдельным видом, как «Обзор темы»; «Курс» или Esc - назад
let CORE_NOW = false;
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-core-now]'); if (!b) return; CORE_NOW = b.dataset.coreNow === '1'; CORE_OV = false; render(); if (ui.main) ui.main.scrollTop = 0; });
document.addEventListener('click', e => { const n = e.target.closest && e.target.closest('[data-d="page"][data-v="main"], [data-d="brand"]'); if (n) CORE_NOW = false; }, true);   // «Курс» в меню - снова тема крупно
document.addEventListener('keydown', e => { if (CORE_NOW && e.key === 'Escape' && typeof PAGE !== 'undefined' && PAGE === 'main' && !document.querySelector('#modal:not([hidden])')) { CORE_NOW = false; render(); } });
function coreHeroWire() {
  // вход: крупное приветствие по времени суток вместо списка возможностей (список остаётся в классическом виде)
  if (typeof SCREEN !== 'undefined' && SCREEN === 'home') {
    const h = document.querySelector('.fz-lhero'); if (!h || h.querySelector('.cx-greet')) return;
    const hr = new Date().getHours(), g = hr < 5 ? 'Доброй ночи.' : hr < 12 ? 'Доброе утро.' : hr < 18 ? 'Добрый день.' : 'Добрый вечер.';
    const ps = typeof profiles === 'function' ? profiles() : [], any = ps.length, pick = any && AUTH === 'in', L = h.closest('.fz-login');
    // 3.0.2 (концепт): кружки тех, кто уже занимался на этом компьютере, и «Новый»; пароль - справа, только после выбора
    const name = f => { const w = String(f || '').trim().split(/\s+/); return w[1] || w[0] || '?'; }, col = i => CORE_AVC[i % CORE_AVC.length];
    const avas = pick ? `<div class="cx-avas">${ps.map((p, i) => `<button data-d="acc" data-v="${p.id}" class="${p.id === ASEL ? 'on' : ''}" title="${esc(p.fio)}${p.group ? ' · ' + esc(p.group) : ''}"><i style="background:${col(i)}">${esc(initials(p.fio))}</i><span>${esc(name(p.fio))}</span></button>`).join('')}<button data-d="atab" data-v="up" class="cx-anew"><i>+</i><span>Новый</span></button></div>` : '';
    if (pick && L) L.querySelectorAll('.fz-auth .fz-acc').forEach(x => { const p = x.previousElementSibling; if (p && p.matches('p.small')) p.remove(); x.remove(); });   // список - кружками слева, без дублей
    if (L) { L.classList.add('cx-login'); L.classList.toggle('cx-pick', !!pick && !ps.some(p => p.id === ASEL)); L.classList.toggle('cx-in', !!pick); }
    const grp = ps.length && ps.every(p => p.group && p.group === ps[0].group) ? `${typeof grpW === 'function' ? grpW('n', 1) : 'Группа'} ${esc(ps[0].group)} · Физика` : 'Физика';
    h.querySelector('.fz-lbrand').insertAdjacentHTML('afterend', `<div class="cx-greet"><span class="cx-gk">${grp}</span><h2>${g}<br>${pick ? 'Кто занимается?' : any ? 'Новая учётная запись' : 'Начнём?'}</h2>${pick ? avas : `<p>${any ? 'Заполните форму справа. Чтобы вернуться к списку, нажмите «Вход».' : 'Создайте учётную запись - и откроются конспекты, лабораторные работы, задачи и тесты.'}</p>`}</div>`);
    const card = pick && ASEL && L && L.querySelector('.fz-auth .card'), av = h.querySelector('.cx-avas');   // выбран - пароль прямо под кружками, сфера справа
    if (card && av) { card.classList.add('cx-pw'); av.after(card); const f = card.querySelector('input'); if (f) setTimeout(() => f.focus(), 0); }
  }
}
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-core-t]'); if (!b) return;
  if (b.classList.contains('on') && b.closest('.cx-dial')) { CORE_OV = true; render(); return; }   // выбранная тема - ещё раз: обзор темы
  CORE.t = b.dataset.coreT; lsSet('fz-core-t', CORE.t);
  const h = document.querySelector('.cx-hero'); if (!h) { render(); return; }
  h.outerHTML = coreHero(); coreAfter();
});
// ← → на главной - соседняя тема
document.addEventListener('keydown', e => {
  if (!coreOn() || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') || e.ctrlKey || e.altKey) return;
  if (typeof SCREEN === 'undefined' || SCREEN !== 'labs' || PAGE !== 'main') return;
  const a = document.activeElement; if (a && /INPUT|TEXTAREA|SELECT/.test(a.tagName)) return;
  const L = coreTopics(), t = coreTopic(); if (!t || !document.querySelector('.cx-hero')) return;
  const n = L[(L.indexOf(t) + (e.key === 'ArrowRight' ? 1 : L.length - 1)) % L.length]; CORE.t = String(n.id); lsSet('fz-core-t', CORE.t);
  document.querySelector('.cx-hero').outerHTML = coreHero(); coreAfter();
});

/* ---------- настройки: вид программы и эффекты (профиль → «Настройки») ---------- */
function coreSetHtml() {
  const seg = (k, v, t) => `<button class="${(k === 'look' ? CORE.look : CORE.fx) === v ? 'on' : ''}" data-core-set="${k}" data-v="${v}">${t}</button>`;
  return `<section class="fz-tile cx-set"><h2>${ic('sparkles')} Вид программы</h2>
    <div class="cx-seg">${seg('look', 'core', 'Ядро (3.0)')}${seg('look', 'classic', 'Классический (2.x)')}</div>
    <h2 style="margin-top:10px">${ic('gauge')} Эффекты</h2>
    <div class="cx-seg">${seg('fx', 'auto', 'Авто')}${seg('fx', 'full', 'Полные')}${seg('fx', 'eco', 'Экономные')}${seg('fx', 'off', 'Без движения')}</div>
    <p class="mute small">${CORE.fx === 'full' ? '2600 частиц, до 60 кадров в секунду.' : CORE.fx === 'eco' ? '1000 частиц, 30 кадров - для слабых компьютеров.' : CORE.fx === 'off' ? 'Сцена нарисована один раз и стоит на месте.' : `Сейчас: ${({ full: 'полные', eco: 'экономные', off: 'без движения' })[coreFxMode()]} - по силе компьютера.`}</p></section>`;
}
// «Ядро»: отдельная вкладка «Внешний вид», как в концепте - строки с переключателями, справа живая сфера и кадры в секунду
// тема «Как в Windows»: светлая/тёмная - по настройке Windows (Windows 10/11), меняется вместе с ней
const coreSysTheme = () => (window.matchMedia && matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark');
try { matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (lsGet('fz-theme-sys', '') === '1' && typeof setTheme === 'function') setTheme(coreSysTheme()); }); } catch (e) {}
function coreLookHtml() {
  const seg = (k, v, t, on) => `<button class="${on ? 'on' : ''}" data-core-set="${k}" data-v="${v}">${t}</button>`;
  const lt = isLight(), sys = lsGet('fz-theme-sys', '') === '1', big = lsGet('fz-big', ''), hc = lsGet('fz-hc', '') === '1';
  const row = (t, ctl, note) => `<div class="cx-lrow"><b>${t}</b><div><div class="cx-seg">${ctl}</div>${note ? `<p>${note}</p>` : ''}</div></div>`;
  const fxN = CORE.fx === 'full' ? '2600 частиц, до 60 кадров в секунду. Если компьютер не успевает, программа сама переходит на экономный режим.' : CORE.fx === 'eco' ? '1000 частиц, 30 кадров в секунду - для слабых компьютеров.' : CORE.fx === 'off' ? 'Сцена нарисована один раз и стоит на месте - процессор не занят.' : 'Программа сама выбирает режим по силе компьютера.';
  return `<div class="cx-look"><div class="cx-lrows">
    ${row('Тема', seg('theme', 'dark', 'Тёмная', !sys && !lt) + seg('theme', 'light', 'Утро', !sys && lt) + seg('theme', 'sys', 'Как в Windows', sys), sys ? `Сейчас в Windows - ${lt ? 'светлая' : 'тёмная'} тема; программа переключится вместе с ней.` : 'Светлая тема «Утро» - для яркой аудитории и проектора днём.')}
    ${row('Эффекты', seg('fx', 'auto', 'Авто', CORE.fx === 'auto') + seg('fx', 'full', 'Полные', CORE.fx === 'full') + seg('fx', 'eco', 'Экономные', CORE.fx === 'eco') + seg('fx', 'off', 'Без движения', CORE.fx === 'off'), fxN)}
    ${row('Размер текста', seg('big', '0', 'Обычный', big !== '1' && big !== '2') + seg('big', '1', 'Крупный', big === '1') + seg('big', '2', 'Для проектора', big === '2'), big === '2' ? 'Самый крупный текст - чтобы читали с последних парт.' : 'Конспекты, вопросы, задачи и Помощник.')}
    ${row('Проектор', seg('hc', '0', 'Обычно', !hc) + seg('hc', '1', 'Контраст', hc), 'Темнее текст и чётче рамки - когда изображение на экране бледное.')}
    ${row('Вид программы', seg('look', 'core', 'Ядро (3.0)', true) + seg('look', 'classic', 'Классический (2.x)', false), 'Прежний вид 2.x со всеми разделами - на случай, если так привычнее.')}
  </div><div class="cx-fps"><b id="cx-fps">${CORE_FX.fps() || '—'}</b><span>кадров в секунду сейчас</span><small id="cx-load"></small></div></div>`;
}
setInterval(() => { const b = document.getElementById('cx-fps'); if (!b) return; const v = CORE_FX.fps(), q = CORE_FX.q(), l = document.getElementById('cx-load');
  b.textContent = q === 'off' ? '0' : v || '—'; if (l) l.textContent = q === 'off' ? 'сцена стоит - процессор не занят' : v >= 45 || (q === 'eco' && v >= 24) ? 'нагрузка на процессор низкая' : v ? 'компьютер не успевает - сцена упростится сама' : ''; }, 800);
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-core-set]'); if (!b) return;
  const k = b.dataset.coreSet, v = b.dataset.v;
  if (k === 'theme') { lsSet('fz-theme-sys', v === 'sys' ? '1' : '0'); return setTheme(v === 'sys' ? coreSysTheme() : v); }
  if (k === 'big' || k === 'hc') { lsSet(k === 'big' ? 'fz-big' : 'fz-hc', v === '1' || (k === 'big' && v === '2') ? v : '0'); if (typeof fzLiteApply === 'function') fzLiteApply(); return render(); }
  if (k === 'look') { CORE.look = v; lsSet('fz-look', v); if (v === 'classic' && typeof PTAB !== 'undefined' && PTAB === 'look') PTAB = 'set'; } else { CORE.fx = v; lsSet('fz-fx', v); if (v === 'auto') lsSet('fz-fx-auto', ''); }
  render();
});
if (typeof pgProfile === 'function') { const _pgProfile = pgProfile; pgProfile = function () {
  if (coreOn()) {   // в «Ядре» вид и эффекты - на своей вкладке «Внешний вид»
    const tab = `<button class="${PTAB === 'look' ? 'on' : ''}" data-d="ptab" data-v="look">${ic('sparkles')} Внешний вид</button>`, addTab = x => x.replace('<button class="" data-d="ptab" data-v="set">', tab + '<button class="" data-d="ptab" data-v="set">').replace('<button class="on" data-d="ptab" data-v="set">', tab + '<button class="on" data-d="ptab" data-v="set">');
    if (PTAB !== 'look') return addTab(_pgProfile());
    PTAB = 'set'; const h = _pgProfile(); PTAB = 'look';
    return addTab(h.slice(0, h.indexOf('<div class="fz-pcards')).replace('<button class="on" data-d="ptab" data-v="set">', '<button class="" data-d="ptab" data-v="set">')) + coreLookHtml();
  }
  const h = _pgProfile(); if (PTAB !== 'set') return h; // под «Данными» в первом столбце - там есть место на 1366×768
  const c = h.indexOf('<div class="fz-pccol">'), i = c < 0 ? -1 : h.indexOf('</section>', c); return i < 0 ? h + coreSetHtml() : h.slice(0, i + 10) + coreSetHtml() + h.slice(i + 10); }; }
if (typeof pgMain === 'function') { const _pgMain = pgMain; pgMain = function () { const h = _pgMain(); if (!coreOn()) return h; if (CORE_NOW) return `<button class="cx-back cx-nowb" data-core-now="0">${ic('chevron-left')} Курс</button>` + h; const i = h.indexOf('<div class="fz-hero">'); if (CORE_OV) { const ov = coreOverview(); if (ov) return (i < 0 ? '' : h.slice(0, i)) + ov + '<div class="fz-hero" hidden></div>'; } return i < 0 ? h : h.slice(0, i) + coreHero() + h.slice(i); }; }
if (typeof render === 'function') { const _render = render; render = function () { const r = _render.apply(this, arguments); try { coreAfter(); } catch (e) {} return r; }; }
// прокрутка: текст под закреплёнными кнопками сверху не мешает им - верх области плавно гаснет (только когда страница прокручена)
if (typeof ui !== 'undefined' && ui.main) ui.main.addEventListener('scroll', () => { const s = ui.main.scrollTop > 24; if (s !== document.body.classList.contains('cx-sc')) document.body.classList.toggle('cx-sc', s); }, { passive: true });

/* ---------- конспект по концепту: «Чтение / На проектор» (у преподавателя «Ученик / Преподаватель / На проектор»),
   вкладки занятий сверху, внизу «Занятие N из M» и сколько осталось ---------- */
let CORE_PROJ = false, CORE_NSPY = 0;
function coreNoteRoot() { return document.querySelector('.kn-tview') || (typeof PAGE !== 'undefined' && PAGE === 'notes' && typeof NOTE !== 'undefined' && NOTE ? document.querySelector('.fz-nview') : null); }
/* 3.0.2 (концепт): слой преподавателя - план занятия по минутам. Строки «0-10 мин: ...» из «Преподавателю» становятся
   таймлайном 00:00 / 00:10...; «Начать занятие» - таймер пары: текущая строка подсвечена, прошедшие приглушены. */
const corePlanRun = () => { try { return JSON.parse(localStorage.getItem('fz-les-run') || 'null'); } catch (e) { return null; } };
const coreHM = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
function corePlans(A) {
  A.querySelectorAll('.tn').forEach(tn => {
    if (tn.dataset.cxp) return; const lis = [...tn.querySelectorAll('li')], re = /^\s*(\d+)\s*[-–]\s*(\d+)\s*мин\.?\s*:\s*/;
    const T = lis.map(li => { const m = li.textContent.match(re); return m ? { li, a: +m[1], b: +m[2] } : null; }); if (T.filter(Boolean).length < 2) return;
    tn.dataset.cxp = '1'; const h2 = tn.previousElementSibling && tn.previousElementSibling.matches('h2') ? tn.previousElementSibling : null, id = h2 ? h2.id : '';
    T.forEach(x => { if (!x) return; x.li.classList.add('cx-pl'); x.li.dataset.a = x.a; x.li.dataset.b = x.b;
      const w = document.createTreeWalker(x.li, NodeFilter.SHOW_TEXT); const t = w.nextNode(); if (t) t.textContent = t.textContent.replace(re, '');
      const sp = document.createElement('span'); sp.className = 'cx-plx'; while (x.li.firstChild) sp.appendChild(x.li.firstChild); x.li.appendChild(sp);   // формулы в строке - внутри текста, а не отдельной колонкой
      x.li.insertAdjacentHTML('afterbegin', `<span class="cx-plt">${coreHM(x.a)}</span>`); });
    const head = tn.querySelector('.tn-h'); if (head) head.insertAdjacentHTML('afterend', `<div class="cx-plbar" data-les="${esc(id)}"><b>План занятия</b><span class="cx-plst"></span><span class="sp"></span><button class="cx-nl" data-core-plan="${esc(id)}"></button></div>`);
    tn.classList.add('cx-plan');
  });
  corePlanTick();
}
function corePlanTick() {
  const run = corePlanRun();
  document.querySelectorAll('.fz-note .tn.cx-plan').forEach(tn => {
    const bar = tn.querySelector('.cx-plbar'), id = bar ? bar.dataset.les : '', on = run && run.id === id, min = on ? Math.floor((Date.now() - run.t0) / 60000) : -1;
    const btn = bar && bar.querySelector('[data-core-plan]'), st = bar && bar.querySelector('.cx-plst'); if (btn) btn.innerHTML = on ? `${ic('circle-x')} Закончить` : `${ic('play')} Начать занятие`;
    const total = Math.max(0, ...[...tn.querySelectorAll('li.cx-pl')].map(li => +li.dataset.b));
    if (st) st.textContent = on ? `идёт ${min} мин из ${total}` : `${total} мин`;
    tn.querySelectorAll('li.cx-pl').forEach(li => { li.classList.toggle('now', on && min >= +li.dataset.a && min < +li.dataset.b); li.classList.toggle('past', on && min >= +li.dataset.b); });
  });
}
setInterval(() => { if (document.querySelector('.fz-note .tn.cx-plan')) corePlanTick(); }, 15000);
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-core-plan]'); if (!b) return; const id = b.dataset.corePlan, r = corePlanRun();
  try { localStorage.setItem('fz-les-run', r && r.id === id ? 'null' : JSON.stringify({ id, t0: Date.now() })); } catch (x) {} corePlanTick(); });
function coreNoteDeco() {
  const R = coreNoteRoot(); if (!R || !coreOn()) { if (CORE_PROJ) coreProj(false); return; }
  { const A0 = R.querySelector('.fz-note'); if (A0) corePlans(A0); }
  const A = R.querySelector('.fz-note'), tch = R.classList.contains('kn-tview'), H = R.querySelector(tch ? '.head' : '.fz-nhead'); if (!A || !H || R.querySelector('.cx-nseg')) return;
  const v = tch ? (A.classList.contains('tview') ? 't' : 's') : 'r';
  const seg = document.createElement('div'); seg.className = 'cx-seg cx-nseg'; seg.setAttribute('role', 'group');
  seg.innerHTML = (tch ? [['s', 'Ученик'], ['t', 'Преподаватель'], ['p', 'На проектор']] : [['r', 'Чтение'], ['p', 'На проектор']])
    .map(([k, t]) => `<button data-core-nv="${k}" class="${k === v ? 'on' : ''}">${t}</button>`).join('');
  H.appendChild(seg);
  if (!document.querySelector('.cx-pxs')) { const ps = document.createElement('button'); ps.className = 'cx-pxs'; ps.dataset.coreSl = 'slides'; ps.innerHTML = (typeof ic === 'function' ? ic('presentation') : '') + ' Слайды'; ps.title = 'Одна формула или закон на экран'; document.body.appendChild(ps); }
  if (!document.querySelector('.cx-px')) { const px = document.createElement('button'); px.className = 'cx-px'; px.dataset.corePx = '1'; px.title = 'Выйти из режима проектора (Esc)'; px.innerHTML = typeof ic === 'function' ? ic('x') : '×'; document.body.appendChild(px); }
  let hs = [...A.querySelectorAll('h2.les')]; const les = hs.length > 0; if (!les) hs = [...A.querySelectorAll('h2')];
  if (hs.length > 1) {
    const tabs = document.createElement('nav'); tabs.className = 'cx-ltabs'; tabs.setAttribute('aria-label', les ? 'Занятия' : 'Разделы');
    tabs.innerHTML = hs.map((h, i) => { const t = (h.querySelector('.les-h') || h).textContent.trim(); return `<button data-core-nh="${h.id}"><small>${String(i + 1).padStart(2, '0')}</small><span>${esc(t)}</span></button>`; }).join('');
    const tk = R.querySelector('.kn-les'); if (tk) tk.hidden = true;
    A.parentNode.insertBefore(tabs, tch ? A : (R.querySelector('.fz-legend') || A));
  }
  const f = document.createElement('div'); f.className = 'cx-nfoot'; f.innerHTML = `<b></b><span></span><i><em></em></i><small></small><button class="cx-nfp" data-core-nv="p" title="Показать на проекторе: крупно, без меню">${typeof ic === 'function' ? ic('presentation') : ''}<span>На проектор</span></button>`;
  A.parentNode.insertBefore(f, A.nextSibling);
  if (CORE_PROJ) document.body.classList.add('cx-proj');
  coreNoteSpy();
}
function coreNoteSpy() {
  CORE_NSPY = 0; const R = coreNoteRoot(); if (!R) return; const A = R.querySelector('.fz-note'), f = R.querySelector('.cx-nfoot'); if (!A || !f) return;
  let hs = [...A.querySelectorAll('h2.les')]; const les = hs.length > 0; if (!les) hs = [...A.querySelectorAll('h2')];
  const m = ui.main, top = m.getBoundingClientRect().top + m.clientHeight * .35; let k = 0;
  hs.forEach((h, i) => { if (h.getBoundingClientRect().top <= top) k = i; });
  if (m.scrollTop + m.clientHeight >= m.scrollHeight - 4) k = hs.length - 1;
  R.querySelectorAll('.cx-ltabs button').forEach((b, i) => { b.classList.toggle('on', i === k); b.classList.toggle('ok', i < k); });
  const on = R.querySelector('.cx-ltabs button.on'), nv = R.querySelector('.cx-ltabs'); if (on && nv && nv.scrollWidth > nv.clientWidth) { const a = on.offsetLeft, b = a + on.offsetWidth; if (a < nv.scrollLeft || b > nv.scrollLeft + nv.clientWidth) nv.scrollLeft = a - 40; }
  const p = m.scrollHeight > m.clientHeight ? Math.min(1, m.scrollTop / (m.scrollHeight - m.clientHeight)) : 1;
  const h = hs[k], name = h ? (h.querySelector('.les-h') || h).textContent.trim() : '', lw = h && h.querySelector('.les-n') ? h.querySelector('.les-n').textContent.split(' ')[0] : '';
  f.querySelector('b').textContent = hs.length ? `${les ? lw || 'Занятие' : 'Раздел'} ${k + 1} из ${hs.length}` : 'Конспект';
  f.querySelector(':scope > span').textContent = name;
  f.querySelector('em').style.transform = `scaleX(${p.toFixed(3)})`;
  let left;
  if (les) { const mins = hs.map(x => parseInt(((x.querySelector('.les-t') || {}).textContent || '').replace(/\D+/g, ''), 10) || 0); left = mins.slice(k + 1).reduce((a, b) => a + b, 0); left = left ? `дальше ещё ${nPl(hs.length - k - 1, 'занятие', 'занятия', 'занятий')} · ${left} мин` : 'последнее занятие темы'; }
  else { const w = A.textContent.split(/\s+/).length, r = Math.round(w / 140 * (1 - p)); left = r > 0 ? `читать ещё ≈ ${r} мин` : 'дочитано'; }
  f.querySelector('small').textContent = left;
}
/* 3.0.2 (концепт): на проекторе - слайды «одна мысль на экран»: формула, закон или определение крупно, подпись - раздел.
   Слайды собираются из самого конспекта (выключные формулы .tx.d, рамки «Закон»/«Определение»); «Текст» - прежний крупный текст. */
let CORE_SL = null;
function coreSlides() {
  const R = coreNoteRoot(), A = R && R.querySelector('.fz-note'); if (!A) return [];
  const out = []; let les = '', lh = '', sec = '', secN = 0;
  A.querySelectorAll('h2, h3, .tx.d, .nb.law, .nb.def').forEach(el => {
    if (el.closest('.tn')) return;
    if (el.tagName === 'H2') { les = ((el.querySelector('.les-n') || {}).textContent || '').trim(); lh = ((el.querySelector('.les-h') || el).textContent || '').trim(); sec = ''; secN = 0; out.push({ k: 'les', el, les, h: lh }); return; }
    if (el.tagName === 'H3') { sec = el.textContent.trim(); secN++; return; }
    if (el.matches('.tx.d') && el.closest('.nb')) return;
    if (el.matches('.nb') && el.textContent.trim().length > 340) return;   // длинная рамка на слайд не помещается - остаётся в тексте
    out.push({ k: el.matches('.nb') ? 'nb' : 'f', el, les, lh, sec, secN });
  });
  return out;
}
function coreSlideShow() {
  const S = CORE_SL; if (!S || !S.list.length) return;
  let box = document.getElementById('cx-sl'); if (!box) { box = document.createElement('div'); box.id = 'cx-sl'; document.body.appendChild(box); }
  const x = S.list[S.i], n = S.list.length;
  const body = x.k === 'les' ? `<span class="cx-slk">${esc(x.les)}</span><h1 class="cx-slh">${esc(x.h)}</h1>`
    : x.k === 'f' ? `<div class="cx-slf">${x.el.innerHTML}</div>${x.sec ? `<p class="cx-slc">${esc(x.sec)}</p>` : ''}`
    : `<div class="cx-slb fz-note"><div class="${esc(x.el.className)}">${x.el.innerHTML}</div></div>${x.sec ? `<p class="cx-slc">${esc(x.sec)}</p>` : ''}`;
  box.innerHTML = `<div class="cx-slt"><span>${esc([x.les, x.secN ? 'раздел ' + x.secN : ''].filter(Boolean).join(' · '))}</span><span class="sp"></span><span class="cx-sln">${S.i + 1} / ${n}</span>
      <button data-core-sl="text">${typeof ic === 'function' ? ic('file-text') : ''} Текст</button><button data-core-px="1">Esc - выйти</button></div>
    <div class="cx-slm ${x.k}">${body}</div>
    <div class="cx-slb2"><span>← → слайды</span><i style="width:${Math.round((S.i + 1) / n * 100)}%"></i></div>`;
  const f = box.querySelector('.cx-slf, .cx-slb'); if (f) { let z = 1; f.style.fontSize = ''; const W = innerWidth * .9, H = innerHeight * (f.matches('.cx-slf') ? .56 : .62);   // не влезает - мельче, но не меньше трети
    for (let k = 0; k < 7; k++) { const r = f.getBoundingClientRect(), w = Math.max(r.width, f.scrollWidth); if (w <= W && r.height <= H) break; z *= .86; f.style.fontSize = (z * 100) + '%'; } }
}
function coreSlideGo(d) { const S = CORE_SL; if (!S) return; S.i = Math.max(0, Math.min(S.list.length - 1, S.i + d)); coreSlideShow(); }
function coreSlidesOn(on, from) {
  const old = document.getElementById('cx-sl'); if (old) old.remove();
  document.body.classList.toggle('cx-slides', !!on);
  if (!on) { if (CORE_SL && CORE_SL.list[CORE_SL.i]) { const el = CORE_SL.list[CORE_SL.i].el; CORE_SL = null; if (el && CORE_PROJ) el.scrollIntoView({ block: 'center' }); } CORE_SL = null; return; }
  const list = coreSlides(); if (!list.length) { document.body.classList.remove('cx-slides'); return; }
  let i = 0; if (from) { const y = from.getBoundingClientRect().top; i = list.findIndex(x => x.el.getBoundingClientRect().top >= y - 2); if (i < 0) i = 0; }
  CORE_SL = { list, i }; coreSlideShow();
}
function coreProj(on) {
  const R = coreNoteRoot(), y = ui.main.getBoundingClientRect().top + 160, cur = R ? [...R.querySelectorAll('.fz-note h2, .fz-note h3')].filter(h => h.getBoundingClientRect().top <= y).pop() : null;
  CORE_PROJ = on; document.body.classList.toggle('cx-proj', on);
  if (!on) coreSlidesOn(false);
  if (cur && ui.main.scrollTop > 40) { const go = () => cur.scrollIntoView({ block: 'start' }); go(); setTimeout(go, 90); setTimeout(go, 320); }   // разметка крупного текста досчитывается не сразу if (R) R.querySelectorAll('.cx-nseg button').forEach(b => { const k = b.dataset.coreNv; b.classList.toggle('on', on ? k === 'p' : k === (R.querySelector('.fz-note.tview') ? 't' : R.classList.contains('kn-tview') ? 's' : 'r')); });
  if (on) setTimeout(() => { if (CORE_PROJ && lsGet('fz-proj-text', '') !== '1') coreSlidesOn(true, cur); }, 360);   // слайды - когда крупный текст разложится
  if (on && typeof toast === 'function') toast('На проектор: ← → - дальше и назад, Esc - выйти.', 'ok');
  setTimeout(coreNoteSpy, 50);
}
document.addEventListener('click', e => {
  const sl = e.target.closest && e.target.closest('[data-core-sl]'); if (sl) { const t = sl.dataset.coreSl === 'text'; lsSet('fz-proj-text', t ? '1' : '0'); coreSlidesOn(!t, t ? null : [...((coreNoteRoot() || document).querySelectorAll('.fz-note h2, .fz-note h3'))].filter(h => h.getBoundingClientRect().top <= ui.main.getBoundingClientRect().top + 160).pop()); return; }
  const b = e.target.closest && e.target.closest('[data-core-nv],[data-core-nh],[data-core-px]'); if (!b) return; e.preventDefault();
  if (b.dataset.coreNh) { const h = document.getElementById(b.dataset.coreNh); if (h) h.scrollIntoView({ block: 'start', behavior: CORE_PROJ ? 'auto' : 'smooth' }); return; }
  if (b.dataset.corePx) return coreProj(false);
  const k = b.dataset.coreNv, A = document.querySelector('.kn-tview .fz-note');
  if (k === 'p') return coreProj(!CORE_PROJ);
  if (A) A.classList.toggle('tview', k === 't');
  coreProj(false);
});
document.addEventListener('keydown', e => {
  if (!CORE_PROJ || document.querySelector('#modal:not([hidden])')) return;
  if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); return coreProj(false); }
  const d = { ArrowRight: 1, PageDown: 1, ArrowLeft: -1, PageUp: -1, ' ': 1 }[e.key]; if (!d) return;
  if (CORE_SL) { e.preventDefault(); return coreSlideGo(d); }
  if (e.key === ' ') return;
  const R = coreNoteRoot(), A = R && R.querySelector('.fz-note'); if (!A) return; e.preventDefault();
  const hs = [...A.querySelectorAll('h2, h3')], y = ui.main.getBoundingClientRect().top + 90;
  let i = hs.findIndex(h => h.getBoundingClientRect().top > y + 4); if (i < 0) i = hs.length;
  const t = d > 0 ? hs[i] : hs[Math.max(0, i - 2)]; if (t) t.scrollIntoView({ block: 'start' }); else if (d > 0) ui.main.scrollTop = ui.main.scrollHeight;
}, true);
if (typeof ui !== 'undefined' && ui.main) ui.main.addEventListener('scroll', () => { if (!CORE_NSPY && document.querySelector('.cx-nfoot')) CORE_NSPY = requestAnimationFrame(coreNoteSpy); }, { passive: true });
