/* =====================================================================
   «Вау»: звания и награды (TODO п. 37), торжественный итог экзамена (п. 43),
   анимация запуска (п. 39), живая чайка-Помощник (п. 42).
   Всё рисуется кодом (canvas, SVG, CSS), без интернета и без библиотек; Chromium 109.
   «Уменьшить движение» в Windows - спокойный вариант; звук - только если он включён в программе (SND.on).
   Автоматические анимации (заставка, церемонии, перелёты чайки) не мешают автотестам:
   при управлении браузером из теста они выключены, если не задано localStorage fz-wow-test = 1.
   ===================================================================== */
Object.assign(ICONS, {   // значки Lucide (ISC)
  ship: '<path d="M12 10.189V14"/><path d="M12 2v3"/><path d="M19 13V7a2 2 0 0 0-2-2H7a2 2 0 0 0-2 2v6"/><path d="M19.38 20A11.6 11.6 0 0 0 21 14l-8.188-3.639a2 2 0 0 0-1.624 0L3 14a11.6 11.6 0 0 0 2.81 7.76"/><path d="M2 21c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1s1.2 1 2.5 1c2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1"/>',
  medal: '<path d="M7.21 15 2.66 7.14a2 2 0 0 1 .13-2.2L4.4 2.8A2 2 0 0 1 6 2h12a2 2 0 0 1 1.6.8l1.6 2.14a2 2 0 0 1 .14 2.2L16.79 15"/><path d="M11 12 5.12 2.2"/><path d="m13 12 5.88-9.8"/><path d="M8 7h8"/><circle cx="12" cy="17" r="5"/><path d="M12 18v-2h-.5"/>',
  anchor: '<path d="M12 22V8"/><path d="M5 12H2a10 10 0 0 0 20 0h-3"/><circle cx="12" cy="5" r="3"/>',
  'scan-eye': '<path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/><circle cx="12" cy="12" r="1"/><path d="M18.944 12.33a1 1 0 0 0 0-.66 7.5 7.5 0 0 0-13.888 0 1 1 0 0 0 0 .66 7.5 7.5 0 0 0 13.888 0"/>',
  'chart-spline': '<path d="M3 3v16a2 2 0 0 0 2 2h16"/><path d="M7 16c.5-2 1.5-7 4-7 2 0 2 3 4 3 2.5 0 4.5-5 5-7"/>',
  'book-check': '<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H19a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H6.5a1 1 0 0 1 0-5H20"/><path d="m9 9.5 2 2 4-4"/>',
  moon: ICONS.moon || '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
  flame: '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>',
});
const WOW_T = (() => { try { return !navigator.webdriver || localStorage.getItem('fz-wow-test') === '1'; } catch (e) { return true; } })();
const wowCalm = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };
const wowEl = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };

/* ---------- звук: горн и фанфары синтезом (WebAudio), только при включённом звуке ---------- */
let WOW_AC = null;
function wowHorn(kind = 'rank') {
  if (typeof SND === 'undefined' || !SND.on) return;
  try {
    WOW_AC = WOW_AC || new (window.AudioContext || window.webkitAudioContext)(); const ac = WOW_AC, t0 = ac.currentTime + .03;
    const notes = kind === 'rank' ? [[392, 0, .18], [523, .2, .18], [659, .4, .18], [784, .6, .7]] : kind === 'medal' ? [[659, 0, .12], [784, .13, .12], [1047, .26, .45]] : [[523, 0, .14], [659, .15, .14], [784, .3, .14], [1047, .45, .6]];
    const out = ac.createGain(); out.gain.value = .16; out.connect(ac.destination);
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2400; lp.connect(out);
    notes.forEach(([f, at, d]) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sawtooth'; o.frequency.value = f;
      g.gain.setValueAtTime(0, t0 + at); g.gain.linearRampToValueAtTime(1, t0 + at + .03); g.gain.setValueAtTime(.85, t0 + at + d * .7); g.gain.linearRampToValueAtTime(0, t0 + at + d);
      o.connect(g); g.connect(lp); o.start(t0 + at); o.stop(t0 + at + d + .05); });
  } catch (e) {}
}

/* =====================================================================
   п. 37. Звания и награды
   Баллы службы считаются из сданного (не накручиваются): защищённые работы, лучшие экзамены по темам,
   итоговый экзамен, верные ответы самопроверки, смены тренажёра РБМК.
   ===================================================================== */
const WOW_RANKS = [
  [0, 'Юнга', 'plain'], [100, 'Матрос', 'anchor'], [250, 'Старший матрос', 's1'], [450, 'Старшина 2 статьи', 's2'],
  [700, 'Старшина 1 статьи', 's3'], [1000, 'Главный старшина', 'w1'], [1350, 'Главный корабельный старшина', 'w2'],
  [1700, 'Мичман', 'm2'], [2100, 'Старший мичман', 'm3'], [2500, 'Лейтенант физики', 'o2'], [2900, 'Капитан физики', 'o4'], [3200, 'Адмирал физики', 'adm'],
];
const WOW_MEDALS = [
  ['first', 'Первая защита', 'Защитить первую лабораторную работу', 'flask-conical', '#3E7BFA'],
  ['flawless', 'Безупречная ЛР', 'Защитить работу с первой попытки: допуск, обработка и защита', 'circle-check', '#22A06B'],
  ['half', 'Полпути', 'Защитить 7 лабораторных работ', 'flag', '#F2B544'],
  ['all', 'Все работы', 'Защитить все лабораторные работы', 'trophy', '#E8B64A'],
  ['exam100', 'Экзамен на 100', 'Сдать экзамен на 100 баллов', 'award', '#E5484D'],
  ['final5', 'Итоговый на «5»', 'Сдать итоговый экзамен на «отлично»', 'graduation-cap', '#8B5CF6'],
  ['topics', 'Все темы', 'Сдать экзамены по всем 9 темам (от 60 баллов)', 'book-open', '#0EA5E9'],
  ['solver', '500 верных', 'Решить верно 500 вопросов самопроверки', 'circle-check', '#14B8A6'],
  ['reader', 'Книжный червь', 'Прочитать все конспекты', 'book-check', '#A16207'],
  ['rbmk', 'Оператор РБМК', 'Пройти все смены карьеры тренажёра РБМК', 'atom', '#F97316'],
  ['night', 'Ночь 26 апреля', 'Провести блок через «Ночь 25-26 апреля 1986 г.» без аварии', 'moon', '#334155'],
  ['streak', '10 дней подряд', 'Заниматься в программе 10 дней подряд', 'flame', '#DC2626'],
];
const wowDaysKey = () => 'fz-days:' + (PROFILE ? PROFILE.id : '');
function wowVisit() {   // дни занятий - для награды «10 дней подряд»
  if (!PROFILE) return; const d = new Date(), day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const L = store.get(wowDaysKey(), []); if (L[L.length - 1] !== day) { L.push(day); store.set(wowDaysKey(), L.slice(-60)); }
}
function wowStreak() {
  const L = new Set(store.get(wowDaysKey(), [])); let n = 0; const d = new Date();
  for (;;) { const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; if (!L.has(k)) break; n++; d.setDate(d.getDate() - 1); }
  return n;
}
function wowStats() {
  const id = PROFILE.id, ns = labNums(), st = ns.map(n => labState(n, id)).filter(Boolean), done = st.filter(S => S.done);
  const T = tsLoad(), ex = T.att.filter(a => a.kind === 'exam' && !a.aborted), best = t => ex.filter(a => a.topic === t).reduce((m, a) => Math.max(m, a.score), -1);
  const tb = [1, 2, 3, 4, 5, 6, 7, 8, 9].map(best), fin = best('final'), self = Object.values(T.self).filter(v => v === 1).length;
  const R = Object.assign({ career: {}, history: { safe: 0 } }, store.get(workKey(id) + '-rbmk', {}));
  const shifts = Object.keys(R.career || {}).length, nightSafe = (R.history && R.history.safe) || 0;
  let read = 0, notesN = 23; try { const by = typeof NOTES !== 'undefined' && NOTES && NOTES.byId; const R = store.get('fz-nread-' + id, {}); read = Object.keys(R).filter(k => !by || by[k]).length; if (by) notesN = Object.keys(by).length; } catch (e) {}
  const flawless = done.some(S => !S.dx || ((S.dx.admitTries || 0) <= 1 && (S.dx.procTries || 0) <= 1 && (S.dx.cqTries || 0) <= 1));
  const pts = done.length * 100 + tb.reduce((s, v) => s + Math.max(0, v), 0) + Math.max(0, fin) * 2 + Math.min(480, Math.round(self / 2)) + Math.min(7, shifts) * 40 + (nightSafe ? 60 : 0);
  const m = {
    first: done.length >= 1, flawless, half: done.length >= 7, all: done.length >= ns.length, exam100: ex.some(a => a.score >= 100),
    final5: ex.some(a => a.topic === 'final' && a.grade === 5), topics: tb.every(v => v >= 60), solver: self >= 500,
    reader: notesN > 0 && read >= notesN, rbmk: shifts >= 7, night: nightSafe > 0, streak: wowStreak() >= 10,
  };
  return { pts, medals: m, done: done.length, self };
}
const wowRankIdx = pts => WOW_RANKS.reduce((k, r, i) => (pts >= r[0] ? i : k), 0);

/* погон: SVG по званию - юнга без знаков, лычки старшин, звёзды мичманов и офицеров, адмирал - золотой с большой звездой */
function wowPogon(kind, w = 64) {
  const h = w * 2, gold = '#E8B64A', navy = '#13234A', star = (x, y, r) => { let d = ''; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * .42 : r; d += (i ? 'L' : 'M') + (x + Math.cos(a) * rr).toFixed(1) + ' ' + (y + Math.sin(a) * rr).toFixed(1); } return `<path d="${d}Z" fill="${gold}" stroke="#8A6414" stroke-width=".6"/>`; };
  const adm = kind === 'adm', base = adm ? 'url(#wpgA)' : navy;
  let marks = '';
  const bar = (y, hh) => `<rect x="6" y="${y}" width="${w - 12}" height="${hh}" rx="1" fill="${gold}"/>`;
  if (kind === 'anchor' || kind === 'plain') marks += kind === 'anchor' ? `<g transform="translate(${w / 2 - 12} ${h * .5}) scale(1)" fill="none" stroke="${gold}" stroke-width="2.4" stroke-linecap="round"><path d="M12 22V8"/><path d="M5 12H2a10 10 0 0 0 20 0h-3"/><circle cx="12" cy="5" r="3"/></g>` : '';
  if (/^s\d/.test(kind)) for (let i = 0; i < +kind[1]; i++) marks += bar(h * .62 + i * 9, 4.5);
  if (kind === 'w1') marks += bar(h * .6, 14);
  if (kind === 'w2') { marks += `<rect x="${w / 2 - 6}" y="${h * .22}" width="12" height="${h * .62}" rx="1" fill="${gold}"/>`; }
  if (/^m\d/.test(kind)) { marks += `<rect x="4" y="10" width="2.5" height="${h - 20}" fill="${gold}"/><rect x="${w - 6.5}" y="10" width="2.5" height="${h - 20}" fill="${gold}"/>`; for (let i = 0; i < +kind[1]; i++) marks += star(w / 2, h * .48 + i * 18, 7); }
  if (/^o\d/.test(kind)) { marks += `<rect x="${w / 2 - 1.6}" y="8" width="3.2" height="${h - 16}" fill="${gold}"/>`; const n = +kind[1];
    const ps = n === 2 ? [[w * .25, h * .62], [w * .75, h * .62]] : [[w * .25, h * .6], [w * .75, h * .6], [w * .5, h * .44], [w * .5, h * .3]]; ps.forEach(([x, y]) => { marks += star(x, y, 6.5); }); }
  if (adm) marks += `<path d="M6 ${h * .2} l${(w - 12) / 6} 8 l${(w - 12) / 6} -8 l${(w - 12) / 6} 8 l${(w - 12) / 6} -8 l${(w - 12) / 6} 8 l${(w - 12) / 6} -8" fill="none" stroke="#9A6E12" stroke-width="2"/>` + star(w / 2, h * .55, 15).replace(gold, '#1A2440');
  return `<svg class="wow-pg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true"><defs><linearGradient id="wpgA" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F7D774"/><stop offset=".5" stop-color="#D9A23A"/><stop offset="1" stop-color="#F2C85B"/></linearGradient>
    <linearGradient id="wpgS" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000" stop-opacity=".25"/><stop offset=".5" stop-color="#fff" stop-opacity=".08"/><stop offset="1" stop-color="#000" stop-opacity=".25"/></linearGradient></defs>
    <path d="M2 ${h - 2} V18 L${w / 2} 2 L${w - 2} 18 V${h - 2} Z" fill="${base}" stroke="${adm ? '#9A6E12' : '#0A1430'}" stroke-width="2"/>${marks}
    <path d="M2 ${h - 2} V18 L${w / 2} 2 L${w - 2} 18 V${h - 2} Z" fill="url(#wpgS)"/><circle cx="${w / 2}" cy="16" r="5" fill="${gold}" stroke="#8A6414"/></svg>`;
}
const wowMedalSvg = (m, on) => `<span class="wow-md${on ? ' on' : ''}" style="--mc:${m[4]}" title="${esc(m[1])} - ${esc(m[2])}${on ? '' : ' (ещё не получена)'}">
  <i class="wow-rib"></i><b>${ic(m[3])}</b></span>`;

/* профиль: вкладка «Звание и награды» - китель (погоны, звание, путь до следующего) и медали */
function wowAwardsHtml() {
  const s = wowStats(), k = wowRankIdx(s.pts), r = WOW_RANKS[k], nx = WOW_RANKS[k + 1];
  const pr = nx ? Math.round((s.pts - r[0]) / (nx[0] - r[0]) * 100) : 100, got = WOW_MEDALS.filter(m => s.medals[m[0]]).length;
  return `<div class="wow-aw"><section class="fz-tile wow-kit"><div class="wow-pgs">${wowPogon(r[2])}${wowPogon(r[2])}</div>
      <div class="wow-kt"><span class="fz-n">Звание</span><h2>${esc(r[1])}</h2><p>${nPl(s.pts, 'балл службы', 'балла службы', 'баллов службы')}</p>
      <div class="wow-next">${nx ? `<span>До звания «${esc(nx[1])}» - ${nPl(nx[0] - s.pts, 'балл', 'балла', 'баллов')}</span>` : '<span>Высшее звание. Так держать!</span>'}<span class="fz-bar"><i style="width:${pr}%"></i></span></div>
      <p class="wow-how">Баллы службы: защищённая работа - 100, лучший экзамен по теме - его баллы, итоговый - вдвое, верный ответ самопроверки - ½, смена тренажёра РБМК - 40.</p></div></section>
    <section class="fz-tile wow-mds"><h2>${ic('medal')} Награды <small>${got} из ${WOW_MEDALS.length}</small></h2><div class="wow-mgrid">${WOW_MEDALS.map(m => `<div class="wow-mi${s.medals[m[0]] ? ' on' : ''}">${wowMedalSvg(m, s.medals[m[0]])}<span><b>${esc(m[1])}</b><small>${esc(m[2])}</small></span></div>`).join('')}</div></section>
    <section class="fz-tile wow-ladder"><h2>${ic('anchor')} Лестница званий</h2><div class="wow-lad">${WOW_RANKS.map((x, i) => `<div class="${i < k ? 'past' : i === k ? 'cur' : ''}"><i>${wowPogon(x[2])}</i><b>${esc(x[1])}</b><small>${x[0]}</small></div>`).join('')}</div></section></div>`;
}
const _wowPgProfile = pgProfile;
pgProfile = function () {
  const tabBtn = `<button class="${PTAB === 'awards' ? 'on' : ''}" data-d="ptab" data-v="awards">${ic('medal')} Звание и награды</button>`;
  if (PTAB === 'awards') {
    const head = `<div class="fz-ph fz-phx"><div><h1>Профиль</h1></div><div class="fz-pt"><button data-d="ptab" data-v="sum">${ic('chart-column')} Успехи</button>${tabBtn}<button data-d="ptab" data-v="set">${ic('settings')} Настройки</button></div></div>`;
    return head + wowAwardsHtml();
  }
  return _wowPgProfile().replace(/(<button[^>]*data-d="ptab" data-v="sum">[\s\S]*?<\/button>)/, '$1' + tabBtn);
};

/* церемония: новое звание и новые награды - погоны прилетают, чайка отдаёт честь, горн */
const wowRankKey = () => 'fz-rank:' + (PROFILE ? PROFILE.id : '');
function wowCheckRank() {
  if (!PROFILE || SCREEN !== 'labs' || document.querySelector('.wow-cer') || !$('#modal') || !$('#modal').hidden) return;
  const s = wowStats(), k = wowRankIdx(s.pts), prev = store.get(wowRankKey(), null), have = WOW_MEDALS.filter(m => s.medals[m[0]]).map(m => m[0]);
  if (!prev) { store.set(wowRankKey(), { k, m: have }); if (k === 0 && !have.length) return; }   // первое знакомство: юнгу без наград не поздравляем
  const p = prev || { k: 0, m: [] }, newM = have.filter(x => !p.m.includes(x)), up = k > p.k;
  if (!up && !newM.length) { if (k < p.k || have.length < p.m.length) store.set(wowRankKey(), { k, m: have }); return; }
  store.set(wowRankKey(), { k, m: have });
  if (WOW_T) wowCeremony(up ? WOW_RANKS[k] : null, WOW_MEDALS.filter(m => newM.includes(m[0])));
}
function wowCeremony(rank, medals) {
  const o = wowEl('div', 'wow-cer' + (wowCalm() ? ' calm' : ''));
  o.innerHTML = `<div class="wow-cbox" role="dialog" aria-label="${rank ? 'Новое звание' : 'Новая награда'}"><canvas class="wow-cfx"></canvas>
    <img class="wow-cgull" src="img/hp/mascot-salute.webp" alt="">
    ${rank ? `<div class="wow-cpg">${wowPogon(rank[2], 70)}${wowPogon(rank[2], 70)}</div><span class="fz-n">Приказом по Физпрактикуму</span><h2>Присвоено звание</h2><b class="wow-crank">${esc(rank[1])}</b>` : `<span class="fz-n">За отличие в учёбе</span><h2>${medals.length > 1 ? 'Новые награды' : 'Новая награда'}</h2>`}
    ${medals.length ? `<div class="wow-cmd">${medals.map(m => `<div>${wowMedalSvg(m, true)}<span>${esc(m[1])}</span></div>`).join('')}</div>` : ''}
    <button class="btn big" data-wowok>Служу физике! <kbd class="fz-kb">Enter</kbd></button></div>`;
  document.body.appendChild(o); requestAnimationFrame(() => o.classList.add('in'));
  wowHorn(rank ? 'rank' : 'medal'); if (!wowCalm()) wowConfetti(o.querySelector('.wow-cfx'), 2600);
  const close = () => { o.classList.remove('in'); setTimeout(() => o.remove(), 260); document.removeEventListener('keydown', key, true); };
  const key = e => { if (e.key === 'Enter' || e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); close(); } };
  o.addEventListener('click', e => { if (e.target === o || e.target.closest('[data-wowok]')) close(); }); document.addEventListener('keydown', key, true);
}
/* конфетти: ленточки флотских цветов (белый, синий, золото) */
function wowConfetti(cv, ms = 2400) {
  if (!cv) return; const box = cv.parentNode.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1); cv.width = box.width * dpr; cv.height = box.height * dpr;
  const c = cv.getContext('2d'), W = box.width, H = box.height, cols = ['#FFFFFF', '#2B5CD6', '#E8B64A', '#13234A', '#7FB2FF'], N = Math.min(140, Math.round(W * H / 2600));
  const P = Array.from({ length: N }, () => ({ x: W / 2 + (Math.random() - .5) * 60, y: H * .35, vx: (Math.random() - .5) * 9, vy: -4 - Math.random() * 7, r: Math.random() * 6.3, vr: (Math.random() - .5) * .35, w: 5 + Math.random() * 5, h: 3 + Math.random() * 3, col: cols[Math.floor(Math.random() * cols.length)] }));
  const t0 = performance.now(); const f = now => { const t = now - t0; c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H); c.globalAlpha = Math.max(0, Math.min(1, (ms - t) / 500));
    for (const p of P) { p.vy += .22; p.vx *= .99; p.x += p.vx; p.y += p.vy; p.r += p.vr; c.save(); c.translate(p.x, p.y); c.rotate(p.r); c.fillStyle = p.col; c.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * Math.abs(Math.cos(p.r * 2))); c.restore(); }
    if (t < ms && cv.isConnected) requestAnimationFrame(f); else c.clearRect(0, 0, W, H); };
  requestAnimationFrame(f);
}

/* =====================================================================
   п. 43. Итог экзамена - торжественно: медаль по оценке, баллы считаются на глазах, путь до звания
   ===================================================================== */
const _wowTestResult = testResult;
testResult = function () {
  const h = _wowTestResult(); const r = TQ && TQ.result; if (!r || r.kind !== 'exam' || !PROFILE) return h;
  const s = wowStats(), k = wowRankIdx(s.pts), nx = WOW_RANKS[k + 1], g = r.grade, kind = g === 5 ? 'gold' : g === 4 ? 'silver' : g === 3 ? 'bronze' : 'none';
  const t = { gold: 'Золотая медаль', silver: 'Серебряная медаль', bronze: 'Бронзовая медаль', none: 'Медали нет - в следующий раз получится' }[kind];
  const medal = `<div class="wow-ex ${kind}"><div class="wow-exm"><svg viewBox="0 0 120 150" aria-hidden="true"><path d="M38 0h18l14 52H52z" fill="#2B5CD6"/><path d="M64 0h18L68 52H50z" fill="#E5484D"/><path d="M50 0h20v8H50z" fill="#fff" opacity=".9"/>
      <circle cx="60" cy="92" r="44" class="wow-exd"/><circle cx="60" cy="92" r="35" fill="none" stroke="rgba(255,255,255,.45)" stroke-width="2" stroke-dasharray="3 4"/></svg><b class="wow-exn">${g}</b></div>
    <div class="wow-ext"><span class="fz-n">${esc(t)}</span><span class="wow-exr">${esc(WOW_RANKS[k][1])}${nx ? ` · до звания «${esc(nx[1])}» ${nPl(nx[0] - s.pts, 'балл', 'балла', 'баллов')}` : ''}</span></div></div>`;
  return h.replace('<div class="fz-qcard fz-res">', '<div class="fz-qcard fz-res wow-exc">' + medal);
};
function wowExamAfter() {
  const n = document.querySelector('.wow-exc .fz-big:not(.wow-done)'); if (!n) return; n.classList.add('wow-done');
  const to = parseInt(n.textContent, 10) || 0, card = n.closest('.wow-exc');
  if (wowCalm()) { n.textContent = to; return; }
  const t0 = performance.now(), dur = 1100; const f = now => { const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3); n.textContent = Math.round(to * e); if (k < 1) requestAnimationFrame(f); else if (card && card.querySelector('.wow-ex.gold')) { const cv = wowEl('canvas', 'wow-cfx'); card.appendChild(cv); wowConfetti(cv, 2600); wowHorn('exam'); } }; requestAnimationFrame(f);
}

/* =====================================================================
   п. 39. Запуск программы: атомы слетаются в эмблему, якорь опускается, проходит волна. 2 с, пропуск - щелчок или клавиша.
   ===================================================================== */
function wowSplash() {
  if (!WOW_T || document.querySelector('.wow-spl')) return;
  const o = wowEl('div', 'wow-spl' + (wowCalm() ? ' calm' : ''), `<canvas></canvas><div class="wow-slogo"><img src="img/brand/icon-128.png" alt=""><b>Физпрактикум</b><small>ЧВВМУ им. П.С. Нахимова</small></div>`);
  document.body.appendChild(o);
  const cv = o.querySelector('canvas'), c = cv.getContext('2d'), dpr = Math.min(2, devicePixelRatio || 1);
  const W = innerWidth, H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; const cx = W / 2, cy = H / 2 - 40, R = 84;
  const N = wowCalm() ? 0 : Math.min(160, Math.round(W * H / 9000));
  const P = Array.from({ length: N }, (_, i) => { const a = Math.random() * 6.283, d = Math.max(W, H) * (.45 + Math.random() * .4), orb = i % 3;
    return { x0: cx + Math.cos(a) * d, y0: cy + Math.sin(a) * d, orb, ph: Math.random() * 6.283, sp: .9 + Math.random() * .6, r: 1.2 + Math.random() * 1.8, col: i % 5 ? '#7FB2FF' : '#F2B544' }; });
  const DUR = wowCalm() ? 900 : 2300; let done = false; const t0 = performance.now();
  const end = fast => { if (done) return; done = true; o.classList.add('out'); setTimeout(() => o.remove(), fast ? 220 : 520); removeEventListener('pointerdown', skip, true); removeEventListener('keydown', skip, true); };
  const skip = () => end(true); addEventListener('pointerdown', skip, true); addEventListener('keydown', skip, true);
  const frame = now => {
    if (done) return; const t = (now - t0) / 1000; c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
    // три орбиты-эллипса, как у атома на эмблеме
    const k = Math.min(1, t / 1.1), e = 1 - Math.pow(1 - k, 3);
    c.lineWidth = 1.2; for (let j = 0; j < 3; j++) { c.save(); c.translate(cx, cy); c.rotate(j * Math.PI / 3 + t * .25); c.strokeStyle = `rgba(127,178,255,${.28 * e})`; c.beginPath(); c.ellipse(0, 0, R * 1.5, R * .55, 0, 0, 7); c.stroke(); c.restore(); }
    for (const p of P) {
      const ang = p.ph + t * 2.2 * p.sp, rot = p.orb * Math.PI / 3 + t * .25, ox = Math.cos(ang) * R * 1.5, oy = Math.sin(ang) * R * .55;
      const tx = cx + ox * Math.cos(rot) - oy * Math.sin(rot), ty = cy + ox * Math.sin(rot) + oy * Math.cos(rot);
      const x = p.x0 + (tx - p.x0) * e, y = p.y0 + (ty - p.y0) * e;
      c.fillStyle = p.col; c.globalAlpha = .9; c.beginPath(); c.arc(x, y, p.r, 0, 7); c.fill();
    }
    c.globalAlpha = 1;
    // волна снизу - бежит слева направо
    if (t > 1.2) { const wk = Math.min(1, (t - 1.2) / .9), wx = -W * .2 + wk * W * 1.4; const gr = c.createLinearGradient(wx - 260, 0, wx + 60, 0); gr.addColorStop(0, 'rgba(43,92,214,0)'); gr.addColorStop(.8, 'rgba(43,92,214,.55)'); gr.addColorStop(1, 'rgba(127,178,255,.85)');
      c.fillStyle = gr; c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W; x += 12) c.lineTo(x, H - 70 - Math.sin(x / 70 + t * 5) * 14 * Math.exp(-Math.pow((x - wx) / 260, 2)) * 3 - 30 * Math.exp(-Math.pow((x - wx) / 220, 2))); c.lineTo(W, H); c.fill(); }
    if (t * 1000 >= DUR) return end(false);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

/* =====================================================================
   п. 42. Живая чайка: моргает, радуется верному ответу, прилетает к ошибке, дремлет, когда долго ничего не происходит
   ===================================================================== */
const WOW_EYES = [[.342, .371, .062, .064], [.588, .41, .066, .064]];   // глаза на mascot.webp: центр и полуоси (доли рисунка)
const wowGulls = () => [...document.querySelectorAll('#hp-fab img, .rl-hp img, .fz-hpn img')].filter(i => i.getClientRects().length && /\/mascot\.webp$/.test(i.getAttribute('src') || ''));
function wowBlink() {
  if (!WOW_T || document.hidden || wowCalm()) return;
  wowGulls().forEach(img => { const r = img.getBoundingClientRect(); if (r.width < 20) return;
    const lid = wowEl('div', 'wow-lid'); lid.style.cssText = `left:${r.left}px; top:${r.top}px; width:${r.width}px; height:${r.height}px`;
    lid.innerHTML = WOW_EYES.map(([x, y, a, b]) => `<i style="left:${(x - a) * 100}%; top:${(y - b) * 100}%; width:${a * 200}%; height:${b * 200}%"></i>`).join('');
    document.body.appendChild(lid); setTimeout(() => lid.remove(), 190); });
}
(function wowBlinkLoop() { setTimeout(() => { wowBlink(); if (Math.random() < .25) setTimeout(wowBlink, 260); wowBlinkLoop(); }, 3200 + Math.random() * 4200); })();
function wowGullMood(st, ms = 1600) {   // радость/подсказка: картинка на время меняется и подпрыгивает
  if (!WOW_T) return;
  wowGulls().concat([...document.querySelectorAll('.wow-mood')]).forEach(img => { if (!img.dataset.src0) img.dataset.src0 = img.getAttribute('src');
    img.src = `img/hp/mascot-${st}.webp`; img.classList.add('wow-mood', 'wow-hop'); clearTimeout(img._wt);
    img._wt = setTimeout(() => { img.src = img.dataset.src0; img.classList.remove('wow-hop', 'wow-mood'); }, ms); });
}
let WOW_FLY_AT = 0;
const wowLocked = () => { try { return typeof hpCtx === 'function' && !!hpCtx().locked; } catch (e) { return false; } };   // экзамен, допуск, защита: Помощник молчит - и чайка не подсказывает
function wowFlyTo(el) {   // чайка перелетает от своей кнопки к месту ошибки и показывает на неё
  if (!WOW_T || wowCalm() || !el || Date.now() - WOW_FLY_AT < 9000 || wowLocked()) return; const from = wowGulls()[0]; if (!from) return;
  const a = from.getBoundingClientRect(), b = el.getBoundingClientRect(); if (!b.width || b.top < 0 || b.bottom > innerHeight) return; WOW_FLY_AT = Date.now();
  const s = wowEl('img', 'wow-fly'); s.src = 'img/hp/mascot-fly.webp'; s.alt = ''; document.body.appendChild(s);
  const x0 = a.left + a.width / 2 - 36, y0 = a.top + a.height / 2 - 36, x1 = Math.min(innerWidth - 80, b.right + 6), y1 = Math.max(4, b.top - 58);
  const anim = s.animate([{ transform: `translate(${x0}px,${y0}px) scale(.6) rotate(-8deg)`, opacity: 0 }, { transform: `translate(${(x0 + x1) / 2}px,${Math.min(y0, y1) - 90}px) scale(1) rotate(6deg)`, opacity: 1, offset: .5 }, { transform: `translate(${x1}px,${y1}px) scale(.9) rotate(0)`, opacity: 1 }], { duration: 900, easing: 'cubic-bezier(.3,.7,.4,1)', fill: 'forwards' });
  anim.onfinish = () => { s.src = 'img/hp/mascot-tip.webp'; s.classList.add('wow-hop');
    setTimeout(() => { s.animate([{ opacity: 1 }, { opacity: 0, transform: `translate(${x1}px,${y1 - 30}px) scale(.8)` }], { duration: 400, fill: 'forwards' }).onfinish = () => s.remove(); }, 1600); };
}
const wowBadEls = () => [...document.querySelectorAll('.lwi.bad, input.bad, .fz-verdict.bad, .opts button.bad')].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.top >= 0 && r.bottom <= innerHeight; });
const _wowToast = toast;
toast = function (html, kind) {
  const r = _wowToast.apply(this, arguments);
  if (kind === 'bad') setTimeout(() => wowFlyTo(wowBadEls().pop()), 60);
  return r;
};
/* дремота: 3 минуты без действий - чайка засыпает (глаза закрыты, «з-з-з»); любое действие будит */
let WOW_IDLE = Date.now(), WOW_SLEEP = false;
['pointerdown', 'keydown', 'wheel', 'pointermove'].forEach(ev => addEventListener(ev, () => { WOW_IDLE = Date.now(); if (WOW_SLEEP) wowWake(); }, { passive: true, capture: true }));
function wowWake() { WOW_SLEEP = false; document.querySelectorAll('.wow-zz').forEach(z => z.remove()); document.querySelectorAll('img.wow-sleep').forEach(i => { i.src = i.dataset.src0 || 'img/hp/mascot.webp'; i.classList.remove('wow-sleep'); }); }
setInterval(() => {
  if (!WOW_T || WOW_SLEEP || Date.now() - WOW_IDLE < 180000 || SCREEN === 'test' || SCREEN === 'rbmk') return;
  const gs = wowGulls(); if (!gs.length) return; WOW_SLEEP = true;
  gs.forEach(img => { img.dataset.src0 = img.getAttribute('src'); img.src = 'img/hp/mascot-blink.webp'; img.classList.add('wow-sleep');
    const r = img.getBoundingClientRect(), z = wowEl('div', 'wow-zz', '<i>з</i><i>з</i><i>з</i>'); z.style.cssText = `left:${r.right - 12}px; top:${r.top - 18}px`; document.body.appendChild(z); });
}, 15000);

/* ---------- после каждой отрисовки ---------- */
let WOW_OKN = 0, WOW_BADN = 0;
const _wowRender = render;
render = function () {
  _wowRender.apply(this, arguments);
  try {
    if (PROFILE) wowVisit();
    if (SCREEN === 'labs') setTimeout(wowCheckRank, 450);
    wowExamAfter();
    const ok = document.querySelectorAll('.fz-verdict.ok').length; if (ok > WOW_OKN) wowGullMood('joy'); WOW_OKN = ok;
    const bad = wowBadEls(); if (bad.length > WOW_BADN) setTimeout(() => wowFlyTo(bad.pop()), 80); WOW_BADN = bad.length;
    if (WOW_SLEEP) wowWake();
    if (typeof wowLabAfter === 'function') wowLabAfter();
  } catch (e) { console.warn('wow', e); }
};
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wowSplash); else wowSplash();
/* удаление учётной записи: вместе с ней - звание и дни занятий */
const _wowAcctDelete = acctDelete;
acctDelete = function (id) { _wowAcctDelete.apply(this, arguments); store.del('fz-rank:' + id); store.del('fz-days:' + id); };
