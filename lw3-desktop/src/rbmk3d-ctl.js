/* ---------- пульт СИУР и щит в 3D: каждая клавиша, крутилка, лампа и прибор живые ----------
   Картинки desk-top и desk-panel (2000×667) — подложка. Поверх рисуем состояние: клавиши светятся,
   когда агрегат включён; крутилки показывают положение; приборы — шкалы, стрелки и цифры. */
const R3COL = { on: '#22c55e', warn: '#f59e0b', bad: '#dc2626', blue: '#38bdf8', white: '#f8fafc', off: '#3b4656' };
const R3RED = ['ozr', 'per', 'pw', 'press', 'lvl'];
const r3Fmt = (v, d) => v.toFixed(d).replace('.', ',');
// команда с пульта: в автоматической реконструкции управлять нельзя (как и с 2D-пульта)
function r3Do(rb, v, g) {
  if (RBG && RBG.auto && !RB_AUTO_FREE.includes(rb)) { toast('Идёт автоматическая реконструкция. Управлять можно в обычном режиме «Ночь 25–26 апреля».'); return; }
  r3Cmd(rb, v, g);
}
const r3LampTest = () => RBG && RBG.lampT > performance.now();
function r3Ctls() {
  if (R3._ctl) return R3._ctl;
  const L = [], sq = (x, y, s = 74) => [x - s / 2, y - s / 2, s, s], add = o => L.push(o);
  const S = () => RBG.S, G = () => RBG;
  const onoff = (on, a, b) => on ? a : b;
  // пульт, левый блок 3 × 4: ГЦН-1…8, ПЭН-1…3, БРУ-К
  const lc = [116, 238, 362], lr = [140, 248, 418, 526], slot = s => sq(lc[s % 3], lr[Math.floor(s / 3)]);
  for (let i = 0; i < 8; i++) add({ id: 'gcn' + i, f: 'con', box: slot(i), lbl: ['ГЦН', String(i + 1)],
    st: () => { const q = S().pumps[i]; return q.on ? (q.vib > 60 || q.cav > 0.2 ? 'warn' : 'on') : q.spin > 0.05 ? 'blue' : 'off'; },
    tip: () => { const q = S().pumps[i]; return `ГЦН-${i + 1}: ${q.on ? (q.cav > 0.2 ? 'кавитация' : q.vib > 60 ? 'вибрация' : 'работает') : q.spin > 0.05 ? 'выбег' : 'в резерве'} — щелчок: ${q.on ? 'остановить' : 'пустить'}`; }, cmd: () => ['pump', i] });
  for (let j = 0; j < 3; j++) add({ id: 'pen' + j, f: 'con', box: slot(8 + j), lbl: ['ПЭН', String(j + 1)], st: () => onoff(S().fwPumps[j], 'on', 'off'),
    tip: () => `Питательный насос ПЭН-${j + 1}: ${S().fwPumps[j] ? 'работает' : 'в резерве'} — щелчок: ${S().fwPumps[j] ? 'отключить' : 'включить'}`, cmd: () => ['pen', j] });
  add({ id: 'bru', f: 'con', box: slot(11), lbl: ['БРУ-К', ''], st: () => onoff(S().bru > 0, 'warn', 'off'), tip: () => `БРУ-К (сброс пара в конденсатор): ${S().bru > 0 ? 'открыт' : 'закрыт'}`, cmd: () => ['bru'] });
  // пульт, правый блок 2 × 4
  const rc = [1292, 1414], rbox = (k, r) => sq(rc[k], lr[r]);
  add({ id: 'ar', f: 'con', box: rbox(0, 0), lbl: ['АР', ''], st: () => onoff(S().ar.on, 'on', 'off'), tip: () => `Автоматический регулятор: ${S().ar.on ? 'включён' : 'отключён'}`, cmd: () => ['ar'] });
  add({ id: 'fwauto', f: 'con', box: rbox(1, 0), lbl: ['ПИТ.', 'АВТО'], st: () => onoff(S().fwAuto, 'on', 'off'), tip: () => `Регулятор питания барабанов: ${S().fwAuto ? 'автомат' : 'ручной'}`, cmd: () => ['fwauto'] });
  add({ id: 'tgauto', f: 'con', box: rbox(0, 1), lbl: ['РЕГ.', 'ТГ'], st: () => onoff(S().tgAuto, 'on', 'off'), tip: () => `Регулятор турбин (держит давление): ${S().tgAuto ? 'автомат' : 'ручной'}`, cmd: () => ['tgauto'] });
  add({ id: 'eccs', f: 'con', box: rbox(1, 1), lbl: ['САОР', ''], st: () => onoff(S().eccs, 'on', 'bad'), tip: () => `САОР (аварийное охлаждение): ${S().eccs ? 'в работе' : 'отключена'}`, cmd: () => ['eccs'] });
  [0, 1].forEach(i => add({ id: 'tg' + i, f: 'con', box: rbox(i, 2), lbl: ['ТГ-' + (i + 7), ''], st: () => onoff(S().tg[i].on, 'on', 'off'), tip: () => `Турбогенератор ТГ-${i + 7}: ${S().tg[i].on ? 'в сети' : 'отключён'}`, cmd: () => ['tg', i] }));
  add({ id: 'snd', f: 'con', box: rbox(0, 3), lbl: ['ЗВУК', ''], st: () => onoff(rbSnd.on, 'white', 'off'), tip: () => `Звук: ${rbSnd.on ? 'включён' : 'выключен'}`, cmd: () => ['snd'] });
  add({ id: 'pause', f: 'con', box: rbox(1, 3), lbl: ['ПАУЗА', ''], st: () => onoff(G().paused, 'warn', 'off'), tip: () => G().paused ? 'Пауза — щелчок: продолжить' : 'Поставить на паузу', cmd: () => ['pause'] });
  // три большие клавиши
  add({ id: 'speed', f: 'con', box: [1560, 414, 88, 132], big: 1, lbl: ['УСКОР.', ''], st: () => onoff(G().speed > 1, 'on', 'off'), val: () => '×' + G().speed, tip: () => `Ускорение времени: ×${G().speed}`, cmd: () => ['speed'] });
  add({ id: 'ack', f: 'con', box: [1701, 414, 88, 132], big: 1, lbl: ['КВИТИ-', 'РОВАТЬ'], st: () => onoff(R3RED.some(k => (G().alarms || {})[k] && !(G().ackA || {})[k]), 'warn', 'off'), tip: () => 'Квитирование: снять звук сирены, табло горят ровно', cmd: () => ['ack'] });
  add({ id: 'lamp', f: 'con', box: [1844, 414, 88, 132], big: 1, lbl: ['ОПРОБ.', 'ЛАМП'], st: () => onoff(r3LampTest(), 'white', 'off'), tip: () => 'Опробование ламп: все лампы и табло загораются на 2 с', cmd: () => ['lamptest'] });
  // крутилки: левая половина — меньше / вывести, правая — больше / погрузить
  const ARMAX = 1.05;
  add({ id: 'kar', f: 'con', knob: [578, 195, 80], lbl: ['УСТАВКА АР', ''], v: () => S().ar.set / ARMAX, val: () => RBN(S().ar.set) + ' МВт', tip: () => `Уставка АР ${RBN(S().ar.set)} МВт — левая половина: −80 МВт, правая: +80 МВт`, cmd: u => ['arset', u < 0.5 ? -0.025 : 0.025] });
  add({ id: 'kspd', f: 'con', knob: [580, 465, 62], lbl: ['ВРЕМЯ', ''], v: () => [1, 5, 20].indexOf(G().speed) / 2, val: () => '×' + G().speed, tip: () => `Скорость времени ×${G().speed} — щелчок: переключить`, cmd: () => ['speed'] });
  [['RR', 1615, 'РР'], ['USP', 1857, 'УСП']].forEach(([g, x, n]) => add({ id: 'k' + g, f: 'con', knob: [x, 195, 80], lbl: [n, ''], v: () => S().rods[g], val: () => (S().rods[g] * 100).toFixed(0) + ' %',
    tip: () => `Стержни ${n}: погружены на ${(S().rods[g] * 100).toFixed(1)} % — держите левую половину: вывести, правую: погрузить`, hold: u => ({ g, v: u < 0.5 ? -1 : 1 }) }));
  // панель: табло (щелчок — квитирование)
  const ann = [['az', 'АЗ-5'], ['ozr', 'ОЗР', '<15'], ['per', 'ПЕРИОД', '<20 с'], ['pw', 'N', '>105%'], ['press', 'ДАВЛ.', 'БС'], ['lvl', 'УРОВ.', 'БС']];
  ann.forEach(([k, a, b], j) => add({ id: 'ann' + k, f: 'pan', box: [783 + j * 75.5, 62, 55, 58], small: 1, lbl: [a, b || ''],
    st: () => { const on = (G().alarms || {})[k] || (k === 'az' && S().az); if (r3LampTest()) return 'bad'; if (!on) return 'off'; return k === 'az' || (G().ackA || {})[k] || Math.floor(performance.now() / 400) % 2 ? 'bad' : 'off'; },
    tip: () => `Табло «${RB_ANN.find(x => x[0] === k)[1]}»: ${(G().alarms || {})[k] ? 'горит' : 'не горит'} — щелчок: квитировать`, cmd: () => ['ack'] }));
  // панель: боковые лампы
  const lamp = (id, x, y, l, st, tip) => add({ id, f: 'pan', box: [x - 29, y - 28, 58, 56], small: 1, lbl: l, st, tip, lampOnly: 1 });
  const ly = [350, 420, 490, 560];
  lamp('lar', 95, ly[0], ['АР', 'ВКЛ'], () => onoff(S().ar.on, 'on', 'off'), () => `Лампа «АР включён»: ${S().ar.on ? 'горит' : 'не горит'}`);
  lamp('lrr', 95, ly[1], ['РР', 'ЗАЕЛ'], () => onoff(G().stuck > 0, 'warn', 'off'), () => G().stuck > 0 ? 'Привод РР заело' : 'Привод РР исправен');
  lamp('lxe', 95, ly[2], ['КСЕ-', 'НОН'], () => onoff(S().X > 1.35, 'warn', 'off'), () => `Отравление ксеноном: ${(S().X * 100).toFixed(0)} %`);
  lamp('lflt', 95, ly[3], ['НЕИС-', 'ПРАВН.'], () => onoff((G().faults || []).some(f => !f.fixed), 'warn', 'off'), () => (G().faults || []).some(f => !f.fixed) ? 'Есть неисправность оборудования' : 'Неисправностей нет');
  lamp('lgcn', 1905, ly[0], ['ГЦН', ''], () => (G().alarms || {}).pump ? 'warn' : onoff(S().pumps.some(q => q.on), 'on', 'off'), () => `ГЦН в работе: ${S().pumps.filter(q => q.on).length} из 8`);
  lamp('lpen', 1905, ly[1], ['ПЭН', ''], () => S().fwPumps.filter(Boolean).length >= 2 ? 'on' : S().fwPumps.some(Boolean) ? 'warn' : 'off', () => `ПЭН в работе: ${S().fwPumps.filter(Boolean).length} из 3`);
  [0, 1].forEach(i => lamp('ltg' + i, 1905, ly[2 + i], ['ТГ-' + (i + 7), ''], () => onoff(S().tg[i].on, 'on', 'off'), () => `ТГ-${i + 7}: ${S().tg[i].on ? 'в сети' : 'отключён'}`));
  // панель: круглые кнопки
  const rnd = (id, x, y, l, o) => add(Object.assign({ id, f: 'pan', circ: [x, y, 37], lbl: [l, ''] }, o));
  rnd('arm', 568, 395, 'АР −', { st: () => 'on', tip: () => `Уставка АР ${RBN(S().ar.set)} МВт — щелчок: −80 МВт`, cmd: () => ['arset', -0.025] });
  rnd('arp', 675, 395, 'АР +', { st: () => 'on', tip: () => `Уставка АР ${RBN(S().ar.set)} МВт — щелчок: +80 МВт`, cmd: () => ['arset', 0.025] });
  const rod = (id, x, y, g, n, v) => rnd(id, x, y, n + (v < 0 ? ' ▲' : ' ▼'), { st: () => 'warn', tip: () => `${n}: ${(S().rods[g] * 100).toFixed(1)} % — держите, чтобы ${v < 0 ? 'выводить' : 'погружать'}${g === 'AR' && S().ar.on ? ' (сначала отключите АР)' : ''}`, hold: () => ({ g, v }) });
  rod('rru', 568, 515, 'RR', 'РР', -1); rod('rrd', 675, 515, 'RR', 'РР', 1);
  rnd('aru', 1310, 395, 'АР ▲', { st: () => 'on', tip: () => `Стержни АР вручную: ${(S().rods.AR * 100).toFixed(1)} % — держите, чтобы выводить${S().ar.on ? ' (сначала отключите АР)' : ''}`, hold: () => ({ g: 'AR', v: -1 }) });
  rnd('ard', 1418, 395, 'АР ▼', { st: () => 'on', tip: () => `Стержни АР вручную: ${(S().rods.AR * 100).toFixed(1)} % — держите, чтобы погружать${S().ar.on ? ' (сначала отключите АР)' : ''}`, hold: () => ({ g: 'AR', v: 1 }) });
  rod('usu', 1310, 515, 'USP', 'УСП', -1); rod('usd', 1418, 515, 'USP', 'УСП', 1);
  return (R3._ctl = L);
}
// элемент под точкой картинки (px, py) на пульте ('con') или панели ('pan'); u — доля по ширине элемента
function r3CtlAt(f, px, py) {
  for (const c of r3Ctls()) {
    if (c.f !== f) continue;
    if (c.box) { const [x, y, w, h] = c.box; if (px >= x - 6 && px <= x + w + 6 && py >= y - 6 && py <= y + h + 6) return [c, (px - x) / w]; }
    else { const [x, y, r] = c.knob || c.circ; if (Math.hypot(px - x, py - y) <= r + 8) return [c, (px - x + r) / (2 * r)]; }
  }
  return null;
}
// какой элемент под последним лучом: грань пульта — материал 2 плиты, грань щита — материал 4
function r3CtlHit(id) {
  if (!R3.lastUV || R3.kind !== 'desk') return null; const f = id === 'console' && R3.lastFace === 2 ? 'con' : id === 'desk' && R3.lastFace === 4 ? 'pan' : null; if (!f) return null;
  return r3CtlAt(f, R3.lastUV.x * 2000, (1 - R3.lastUV.y) * 667);
}
// щелчок или нажатие с удержанием по элементу
function r3CtlClick(hit) { const [c, u] = hit; if (c.lampOnly) return; if (c.hold) return; const a = c.cmd && c.cmd(u); if (a) r3Do(a[0], a[1]); }
function r3CtlHold(hit) {
  const [c, u] = hit; if (!c.hold) return false;
  if (RBG.auto) { r3Do('rod'); return true; }
  RBG.btnRod = c.hold(u); R3.holdCtl = c.id; if (R3.ctl) R3.ctl.enabled = false; return true;
}

/* ---------- рисование ---------- */
function r3RR(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.quadraticCurveTo(x + w, y, x + w, y + r); c.lineTo(x + w, y + h - r); c.quadraticCurveTo(x + w, y + h, x + w - r, y + h); c.lineTo(x + r, y + h); c.quadraticCurveTo(x, y + h, x, y + h - r); c.lineTo(x, y + r); c.quadraticCurveTo(x, y, x + r, y); c.closePath(); }
function r3Txt(c, lines, x, y, size, col, lh) {
  c.fillStyle = col; c.font = `700 ${size}px Arial`; c.textAlign = 'center'; c.textBaseline = 'middle';
  const ls = lines.filter(Boolean), h = lh || size * 1.05; ls.forEach((t, k) => c.fillText(t, x, y + (k - (ls.length - 1) / 2) * h));
}
function r3DrawCtl(c, o) {
  const st0 = o.knob ? '' : o.st(), st = r3LampTest() && st0 === 'off' ? 'white' : st0, hov = R3.hovCtl === o.id, held = R3.holdCtl === o.id;
  if (o.knob) {
    const [x, y, r] = o.knob, v = Math.max(0, Math.min(1, o.v())), a = -Math.PI / 2 + (v - 0.5) * Math.PI * 1.5;
    const g = c.createRadialGradient(x - r * 0.25, y - r * 0.3, r * 0.1, x, y, r * 0.8); g.addColorStop(0, '#4b5563'); g.addColorStop(1, '#16191e');
    c.fillStyle = g; c.beginPath(); c.arc(x, y, r * 0.78, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#f8fafc'; c.lineWidth = r * 0.12; c.lineCap = 'round'; c.beginPath(); c.moveTo(x + Math.cos(a) * r * 0.2, y + Math.sin(a) * r * 0.2); c.lineTo(x + Math.cos(a) * r * 0.68, y + Math.sin(a) * r * 0.68); c.stroke();
    // шкала-дуга и метки краёв
    c.strokeStyle = 'rgba(248,250,252,.55)'; c.lineWidth = 4; c.beginPath(); c.arc(x, y, r * 0.98, Math.PI * 0.75, Math.PI * 2.25); c.stroke();
    if (o.hold || o.id === 'kar') { r3Txt(c, ['−'], x - r * 1.18, y + r * 0.62, 30, '#e2e8f0'); r3Txt(c, ['+'], x + r * 1.18, y + r * 0.62, 30, '#e2e8f0'); }
    // табличка с названием и значением
    const py = y + r + 30, pw = 220; c.fillStyle = 'rgba(15,20,27,.88)'; r3RR(c, x - pw / 2, py - 20, pw, 40, 8); c.fill();
    r3Txt(c, [o.lbl[0] + ' · ' + o.val()], x, py + 1, 21, '#f1f5f9');
    if (hov || held) { c.strokeStyle = held ? '#f59e0b' : '#60a5fa'; c.lineWidth = 6; c.beginPath(); c.arc(x, y, r + 4, 0, Math.PI * 2); c.stroke(); }
    return;
  }
  if (o.circ) {
    const [x, y, r] = o.circ, col = R3COL[st] || R3COL.off;
    c.fillStyle = held ? '#fef3c7' : col; c.beginPath(); c.arc(x, y, r * 0.86, 0, Math.PI * 2); c.fill();
    const g = c.createRadialGradient(x - r * 0.3, y - r * 0.35, 1, x, y, r); g.addColorStop(0, 'rgba(255,255,255,.55)'); g.addColorStop(0.5, 'rgba(255,255,255,0)'); c.fillStyle = g; c.beginPath(); c.arc(x, y, r * 0.86, 0, Math.PI * 2); c.fill();
    c.fillStyle = 'rgba(15,20,27,.85)'; r3RR(c, x - 50, y + r + 4, 100, 30, 6); c.fill(); r3Txt(c, [o.lbl[0]], x, y + r + 20, 19, '#f1f5f9');
    if (hov || held) { c.strokeStyle = held ? '#f59e0b' : '#60a5fa'; c.lineWidth = 6; c.beginPath(); c.arc(x, y, r + 3, 0, Math.PI * 2); c.stroke(); }
    return;
  }
  const [x, y, w, h] = o.box, lit = st !== 'off', col = R3COL[st] || R3COL.off;
  c.save(); if (lit) { c.shadowColor = col; c.shadowBlur = 22; }
  c.fillStyle = col; r3RR(c, x, y, w, h, 8); c.fill(); c.restore();
  const g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, lit ? 'rgba(255,255,255,.45)' : 'rgba(255,255,255,.12)'); g.addColorStop(0.45, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(0,0,0,.18)');
  c.fillStyle = g; r3RR(c, x, y, w, h, 8); c.fill();
  const tc = lit ? '#0f172a' : '#cbd5e1';
  if (o.big) { r3Txt(c, o.lbl, x + w / 2, y + h / 2 - (o.val ? 14 : 0), 17, tc, 20); if (o.val) r3Txt(c, [o.val()], x + w / 2, y + h - 22, 24, tc); }
  else r3Txt(c, o.lbl, x + w / 2, y + h / 2, o.small ? 14 : (o.lbl[0].length > 4 ? 16 : 20), tc, o.small ? 16 : 21);
  if (hov) { c.strokeStyle = '#60a5fa'; c.lineWidth = 6; r3RR(c, x - 5, y - 5, w + 10, h + 10, 10); c.stroke(); }
}
// цифровой индикатор
function r3Disp(c, x, y, w, label, val, col) {
  r3Txt(c, [label], x + w / 2, y - 14, 17, '#e2e8f0');
  c.fillStyle = '#07090c'; r3RR(c, x, y, w, 60, 6); c.fill(); c.strokeStyle = '#2b3440'; c.lineWidth = 3; c.stroke();
  c.fillStyle = col; c.font = '700 40px "Courier New", monospace'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(val, x + w / 2, y + 32);
}
const r3Per2 = S => !isFinite(S.period) || Math.abs(S.period) > 999 ? '∞' : (S.period > 0 ? '+' : '') + S.period.toFixed(0);
function r3ConDraw(D) {
  const G = RBG, S = G.S, c = D.c; c.drawImage(D.base, 0, 0);
  r3Ctls().forEach(o => { if (o.f === 'con') r3DrawCtl(c, o); });
  // индикаторы в центре вокруг АЗ-5
  const per = S.period > 0 && S.period < 40 && isFinite(S.period);
  r3Disp(c, 752, 128, 190, 'МОЩНОСТЬ, МВт', RBN(S.P).replace(/\s/g, ''), S.P > 1.05 ? '#f87171' : '#fbbf24');
  r3Disp(c, 970, 128, 190, 'ПЕРИОД, с', r3Per2(S), per ? '#f87171' : '#fbbf24');
  r3Disp(c, 752, 468, 190, 'ОЗР, стержней', r3Fmt(RB.ozr(S), 1), RB.ozr(S) < 15 ? '#f87171' : '#4ade80');
  r3Disp(c, 970, 468, 190, 'ВРЕМЯ', rbClock(S.clock, true), '#93c5fd');
  r3Txt(c, ['АЗ-5'], 956, 238, 22, '#fecaca');
}
// приборы щита: шкалы с цифрами, стрелки, цифровые табло
const R3GSPEC = [
  { n: 'МОЩНОСТЬ', u: '×1000 МВт', lab: ['0', '1', '2', '3', '4'], v: S => S.P * 3200 / 4000, d: S => RBN(S.P).replace(/\s/g, ''), bad: S => S.P > 1.05 },
  { n: 'ПЕРИОД', u: 'с', lab: ['∞', '240', '120', '60', '20'], v: S => !isFinite(S.period) || S.period <= 0 || S.period > 999 ? 0 : Math.max(0, Math.min(1, Math.log2(480 / S.period) / Math.log2(24) * 0.95 + 0.05)), d: S => r3Per2(S), bad: S => S.period > 0 && S.period < 20 },
  { n: 'ОЗР', u: 'стержней', lab: ['0', '15', '30', '45', '60'], v: S => RB.ozr(S) / 60, d: S => r3Fmt(RB.ozr(S), 1), bad: S => RB.ozr(S) < 15, red: [0, 0.25] },
  { n: 'ДАВЛ. БС', u: 'МПа', lab: ['5', '6', '7', '8', '9'], v: S => (S.p - 5) / 4, d: S => r3Fmt(S.p, 2), bad: S => S.p > 7.45 || S.p < 6.4, red: [0.86, 1] },
  { n: 'УРОВЕНЬ БС', u: 'мм', lab: ['−900', '−450', '0', '450', '900'], v: S => (S.lvl + 900) / 1800, d: S => (S.lvl > 0 ? '+' : '') + S.lvl.toFixed(0), bad: S => Math.abs(S.lvl) > 300, red: [0.83, 1], red2: [0, 0.17] },
  { n: 'РАСХОД КМПЦ', u: 'тыс. м³/ч', lab: ['0', '15', '30', '45', '60'], v: S => S.G * 48 / 60, d: S => String(Math.round(S.G * 48)), bad: S => S.G < 0.95 && S.P > 0.3 },
];
function r3Gauge(c, x, y, sp, S, face) {
  const R = 90, A = v => Math.PI * (0.75 + 1.5 * v);
  c.fillStyle = face; c.beginPath(); c.arc(x, y, R, 0, Math.PI * 2); c.fill();
  [[sp.red, '#ef4444'], [sp.red2, '#ef4444']].forEach(([r, col]) => { if (!r) return; c.strokeStyle = col; c.lineWidth = 9; c.lineCap = 'butt'; c.beginPath(); c.arc(x, y, R - 8, A(r[0]), A(r[1])); c.stroke(); });
  c.strokeStyle = '#1f2937'; c.lineCap = 'butt';
  for (let k = 0; k <= 20; k++) { const a = A(k / 20), big = k % 5 === 0, r0 = big ? R - 20 : R - 13; c.lineWidth = big ? 4 : 2; c.beginPath(); c.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0); c.lineTo(x + Math.cos(a) * (R - 3), y + Math.sin(a) * (R - 3)); c.stroke(); }
  sp.lab.forEach((t, k) => { const a = A(k / 4); r3Txt(c, [t], x + Math.cos(a) * (R - 36), y + Math.sin(a) * (R - 36), 15, '#1f2937'); });
  r3Txt(c, [sp.n], x, y - 30, 13, '#334155'); r3Txt(c, [sp.u], x, y + 22, 12, '#475569');
  const bad = sp.bad(S); c.fillStyle = '#0b0d10'; r3RR(c, x - 46, y + 38, 92, 30, 5); c.fill();
  c.fillStyle = bad ? '#f87171' : '#fbbf24'; c.font = '700 22px "Courier New", monospace'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(sp.d(S), x, y + 54);
  const v = Math.max(-0.02, Math.min(1.02, sp.v(S))), a = A(v);
  c.strokeStyle = bad ? '#dc2626' : '#111827'; c.lineWidth = 6; c.lineCap = 'round'; c.beginPath(); c.moveTo(x - Math.cos(a) * 14, y - Math.sin(a) * 14); c.lineTo(x + Math.cos(a) * 74, y + Math.sin(a) * 74); c.stroke();
  c.fillStyle = '#111827'; c.beginPath(); c.arc(x, y, 9, 0, Math.PI * 2); c.fill();
}
function r3PanDraw(D) {
  const G = RBG, S = G.S, c = D.c; c.drawImage(D.base, 0, 0);
  R3GAUGE.forEach(([x, y], i) => r3Gauge(c, x, y, R3GSPEC[i], S, D.face));
  // картограмма: 6 × 6, цвет — мощность (поле прижато к низу → верх светлее)
  const P = Math.min(1.4, S.P);
  for (let r = 0; r < 6; r++) for (let k = 0; k < 6; k++) {
    const x = 871 + k * 45, y = 246 + r * 44.6, rad = Math.hypot(k - 2.5, r - 2.5) / 3.6, loc = P * (1.15 - rad * 0.5) * (1 + (S.axial - 0.3) * (r - 2.5) * 0.12);
    const h = Math.max(0, Math.min(1, loc / 1.3)); c.fillStyle = S.broken ? '#e11d48' : `hsl(${150 - h * 135},85%,${28 + h * 30}%)`; c.fillRect(x, y, 33, 33);
  }
  // столбики: ОЗР, ксенон | уровень, давление — с подписями
  [[230, RB.ozr(S) / 60, 'ОЗР'], [385, S.X / 2, 'КСЕНОН'], [1565, (S.lvl + 900) / 1800, 'УРОВЕНЬ'], [1720, (S.p - 5.5) / 3.5, 'ДАВЛ.']].forEach(([x, v, n], j) => {
    for (let s = 0; s < 10; s++) { const y = 542 - s * 25.6, on = s < Math.round(Math.max(0, Math.min(1, v)) * 10) || r3LampTest(); c.fillStyle = on ? (s > 7 ? '#f59e0b' : j === 1 ? '#a855f7' : '#22c55e') : '#6b7280'; c.fillRect(x, y, 51, 20); }
    c.fillStyle = 'rgba(15,20,27,.85)'; r3RR(c, x - 22, 597, 95, 28, 5); c.fill(); r3Txt(c, [n], x + 25.5, 611, 15, '#f1f5f9');
  });
  r3Ctls().forEach(o => { if (o.f === 'pan') r3DrawCtl(c, o); });
  r3Txt(c, ['КАРТОГРАММА МОЩНОСТИ'], 1000, 640, 15, '#e2e8f0');
}
// живые текстуры пульта и щита (заливаем в видеокарту только при изменении показаний)
function r3DeskTex(panelMat, conMat) {
  const mk = (name, mat, draw, key) => r3Img(name).then(im => {
    if (!im || !R3.ren || !mat) return; const T = window.THREE, k = R3.low ? 0.5 : 0.8, cv = document.createElement('canvas'); cv.width = Math.round(2000 * k); cv.height = Math.round(667 * k);
    const c = cv.getContext('2d'); c.setTransform(k, 0, 0, k, 0, 0);
    const base = document.createElement('canvas'); base.width = 2000; base.height = 667; const bc = base.getContext('2d'); bc.drawImage(im, 0, 0, 2000, 667);
    const px = bc.getImageData(R3GAUGE[0][0] - 40, R3GAUGE[0][1] + 40, 1, 1).data, face = `rgb(${px[0]},${px[1]},${px[2]})`;
    const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.anisotropy = R3.low ? 1 : 8; mat.map = t; mat.color.set(0xffffff); mat.needsUpdate = true;
    R3[key] = { cv, c, base, t, face, draw }; draw(R3[key]); t.needsUpdate = true;
  });
  mk('desk-panel', panelMat, r3PanDraw, 'desk'); mk('desk-top', conMat, r3ConDraw, 'con');
}
function r3DeskDraw() { [R3.desk, R3.con].forEach(D => { if (D && RBG) { D.draw(D); D.t.needsUpdate = true; } }); }
function r3CtlSig() {
  const G = RBG; if (!G) return ''; const S = G.S;
  return [R3.hovCtl, R3.holdCtl, r3LampTest(), G.speed, G.paused, rbSnd.on, Math.round(S.ar.set * 400), S.ar.on, Math.round(S.rods.RR * 1000), Math.round(S.rods.USP * 1000), Math.round(S.rods.AR * 1000), Math.floor(S.clock),
    S.pumps.map(q => [q.on, q.vib > 60, q.cav > 0.2, q.spin > 0.05].join('')).join(), S.bru > 0, S.fwAuto, S.tgAuto, S.eccs, G.stuck > 0, (G.faults || []).filter(f => !f.fixed).length, JSON.stringify(G.ackA || {})].join('|');
}

/* ---------- блочный щит: стены, мнемосхема, самописцы, шкафы СКАЛА, кресла ---------- */
function r3LiveCanvas(w, h, mat, draw) {
  const T = window.THREE, k = R3.low ? 0.5 : 0.8, cv = document.createElement('canvas'); cv.width = Math.round(w * k); cv.height = Math.round(h * k);
  const c = cv.getContext('2d'); c.setTransform(k, 0, 0, k, 0, 0);
  const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; mat.map = t; mat.color.set(0xffffff); mat.needsUpdate = true;
  const L = { c, im: null, t, draw: (cc) => draw(cc, w, h) }; R3.live.push(L); L.draw(c); t.needsUpdate = true; return L;
}
// мнемосхема блока: реактор, барабаны, ГЦН, турбины, питание; линии горят по состоянию
function r3MnemoDraw(c, W, H) {
  const G = RBG; if (!G) return; const S = G.S, now = performance.now();
  c.fillStyle = '#1b2631'; c.fillRect(0, 0, W, H); c.strokeStyle = '#3d4d5d'; c.lineWidth = 10; c.strokeRect(5, 5, W - 10, H - 10);
  r3Txt(c, ['МНЕМОСХЕМА ЭНЕРГОБЛОКА № 4 · РБМК-1000'], 700, 56, 34, '#cbd5e1');
  c.fillStyle = '#07090c'; r3RR(c, W - 470, 22, 440, 76, 8); c.fill(); c.fillStyle = '#f87171'; c.font = '700 58px "Courier New", monospace'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(rbClock(S.clock, true), W - 250, 62);
  const ln = (pts, on, col) => { c.strokeStyle = on ? col : '#4b5563'; c.lineWidth = on ? 12 : 9; c.lineJoin = 'round'; c.lineCap = 'round'; c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke(); };
  const flowL = S.pumps.slice(0, 4).some(q => q.spin > 0.05), flowR = S.pumps.slice(4).some(q => q.spin > 0.05), tgOn = r3Steam() > 0.02 && S.tg.some(t => t.on);
  // опускные трубы → ГЦН → напорный коллектор → низ реактора
  ln([[620, 270], [620, 620], [160, 620]], flowL, '#38bdf8'); ln([[1780, 270], [1780, 620], [2240, 620]], flowR, '#38bdf8');
  ln([[160, 735], [1080, 735], [1080, 640]], flowL, '#38bdf8'); ln([[2240, 735], [1320, 735], [1320, 640]], flowR, '#38bdf8');
  // верх реактора → барабаны: пароводяная смесь
  ln([[1120, 320], [1120, 230], [820, 230]], S.phi > 0.02, '#e2e8f0'); ln([[1280, 320], [1280, 230], [1580, 230]], S.phi > 0.02, '#e2e8f0');
  // пар на турбины, питательная вода в барабаны
  ln([[620, 170], [620, 130], [2270, 130]], tgOn, '#f8fafc'); ln([[1780, 170], [1780, 130]], tgOn, '#f8fafc'); [2090, 2270].forEach((x, j) => ln([[x, 130], [x, 175]], tgOn && S.tg[j].on, '#f8fafc'));
  ln([[185, 345], [185, 220], [420, 220]], S.fw > 0.02, '#3b82f6');
  // реактор: цвет — мощность
  const v = Math.max(0, Math.min(1, Math.log10(1 + S.P * 60) / Math.log10(1 + 1.4 * 60)));
  c.fillStyle = S.broken ? '#e11d48' : `hsl(${200 - v * 180},70%,${22 + v * 25}%)`; r3RR(c, 1040, 320, 320, 320, 14); c.fill(); c.strokeStyle = '#94a3b8'; c.lineWidth = 5; c.stroke();
  r3Txt(c, ['РЕАКТОР', RBN(S.P) + ' МВт'], 1200, 440, 34, '#f8fafc', 44);
  r3Txt(c, ['ОЗР ' + r3Fmt(RB.ozr(S), 1), 'T ' + r3Per2(S) + ' с'], 1200, 565, 26, RB.ozr(S) < 15 ? '#fecaca' : '#e2e8f0', 32);
  // барабаны-сепараторы
  [[420, 'БС-1,2'], [1580, 'БС-3,4']].forEach(([x, n]) => { c.fillStyle = '#334155'; r3RR(c, x, 170, 400, 100, 50); c.fill(); c.strokeStyle = Math.abs(S.lvl) > 300 || S.p > 7.45 ? '#f87171' : '#94a3b8'; c.lineWidth = 5; c.stroke(); r3Txt(c, [n, r3Fmt(S.p, 2) + ' МПа · ' + (S.lvl > 0 ? '+' : '') + S.lvl.toFixed(0) + ' мм'], x + 200, 220, 23, '#f1f5f9', 30); });
  // ГЦН: зелёный — работает, жёлтый — вибрация или кавитация, голубой — выбег
  S.pumps.forEach((q, i) => { const x = i < 4 ? 160 + i * 120 : 1880 + (i - 4) * 120, col = q.on ? (q.vib > 60 || q.cav > 0.2 ? '#f59e0b' : '#22c55e') : q.spin > 0.05 ? '#38bdf8' : '#475569';
    c.strokeStyle = flowL && i < 4 || flowR && i >= 4 ? '#38bdf8' : '#4b5563'; c.lineWidth = 8; c.beginPath(); c.moveTo(x, 620); c.lineTo(x, 735); c.stroke();
    c.fillStyle = col; c.beginPath(); c.arc(x, 678, 42, 0, Math.PI * 2); c.fill(); c.strokeStyle = '#0f172a'; c.lineWidth = 4; c.stroke(); r3Txt(c, ['ГЦН', String(i + 1)], x, 678, 20, '#0f172a', 22); });
  // турбогенераторы
  [0, 1].forEach(j => { const on = S.tg[j].on, x = 2090 + j * 180; c.fillStyle = on ? '#16a34a' : '#475569'; r3RR(c, x - 82, 175, 164, 95, 12); c.fill(); r3Txt(c, ['ТГ-' + (j + 7), on ? Math.round(Math.max(0, S.tg[j].load) * 1000) + ' МВт' : 'откл.'], x, 222, 23, '#f8fafc', 30); });
  // питательные насосы
  S.fwPumps.forEach((on, j) => { const x = 110 + j * 75; c.fillStyle = on ? '#22c55e' : '#475569'; c.beginPath(); c.arc(x, 380, 30, 0, Math.PI * 2); c.fill(); r3Txt(c, ['П' + (j + 1)], x, 380, 18, '#0f172a'); });
  r3Txt(c, ['ПЭН · ' + Math.round(S.fw * 100) + ' %'], 185, 440, 22, '#cbd5e1');
  // табло состояния между трубами
  const st = [['АР', S.ar.on ? 'вкл · ' + RBN(S.ar.set) : 'откл.', S.ar.on], ['САОР', S.eccs ? 'в работе' : 'отключена', S.eccs], ['РАСХОД', Math.round(S.G * 48) + ' тыс. м³/ч', S.G > 0.95 || S.P < 0.3], ['АЗ-5', S.az ? 'СРАБОТАЛА' : 'нет', !S.az]];
  st.forEach(([k, val, ok], j) => { const x = j < 2 ? 670 : 1410, y = 340 + (j % 2) * 80; c.fillStyle = '#0b0f14'; r3RR(c, x, y, 330, 60, 8); c.fill(); r3Txt(c, [k + ': ' + val], x + 165, y + 31, 23, ok ? '#86efac' : '#fca5a5'); });
  if (S.broken && Math.floor(now / 400) % 2) { c.fillStyle = 'rgba(225,29,72,.35)'; c.fillRect(0, 0, W, H); }
}
// самописец: бумага с сеткой, перья пишут последние 3 минуты (новое — вверху, у перьев)
function r3RecDraw(c, W, H, spec) {
  const G = RBG; if (!G) return; const S = G.S, h = S.hist.slice(-720);
  c.fillStyle = '#3a4554'; c.fillRect(0, 0, W, H); c.fillStyle = '#0f141a'; r3RR(c, 20, 18, W - 40, 70, 8); c.fill(); r3Txt(c, [spec.t], W / 2, 53, 28, '#e2e8f0');
  const x0 = 50, y0 = 130, w = W - 100, hh = H - 250; c.fillStyle = '#f5efdc'; c.fillRect(x0, y0, w, hh);
  const shift = h.length ? (h[h.length - 1].t % 20) / 180 * hh : 0;
  c.strokeStyle = 'rgba(190,80,80,.35)'; c.lineWidth = 1.5; for (let k = 0; k <= 10; k++) { const x = x0 + k * w / 10; c.beginPath(); c.moveTo(x, y0); c.lineTo(x, y0 + hh); c.stroke(); }
  for (let y = y0 + shift; y < y0 + hh; y += hh / 9) { c.beginPath(); c.moveTo(x0, y); c.lineTo(x0 + w, y); c.stroke(); }
  if (h.length > 1) {
    const t1 = h[h.length - 1].t, Y = t => y0 + (t1 - t) / 180 * hh;
    spec.pens.forEach(p => { c.strokeStyle = p.col; c.lineWidth = 3.5; c.beginPath(); let st = false; h.forEach(q => { if (t1 - q.t > 180) return; const x = x0 + Math.max(0, Math.min(1, p.v(q))) * w; st ? c.lineTo(x, Y(q.t)) : c.moveTo(x, Y(q.t)); st = true; }); c.stroke();
      const q = h[h.length - 1], x = x0 + Math.max(0, Math.min(1, p.v(q))) * w; c.fillStyle = p.col; c.beginPath(); c.moveTo(x, y0 - 4); c.lineTo(x - 12, y0 - 26); c.lineTo(x + 12, y0 - 26); c.closePath(); c.fill(); });
  }
  spec.pens.forEach((p, j) => { const y = H - 95 + j * 44; c.fillStyle = p.col; c.fillRect(54, y - 9, 30, 18); r3Txt(c, [p.n(S)], W / 2 + 20, y, 22, '#f1f5f9'); });
}
// шкаф СКАЛА / СУЗ: панель с рядами ламп (рисуется один раз)
function r3SkalaTex(name) {
  const T = window.THREE, cv = document.createElement('canvas'); cv.width = 512; cv.height = 1024; const c = cv.getContext('2d');
  c.fillStyle = '#8b96a5'; c.fillRect(0, 0, 512, 1024); c.fillStyle = '#7a8594'; c.fillRect(24, 24, 464, 976); c.strokeStyle = '#5b6573'; c.lineWidth = 6; c.strokeRect(24, 24, 464, 976);
  c.fillStyle = '#1f2937'; r3RR(c, 120, 60, 272, 70, 6); c.fill(); r3Txt(c, [name], 256, 95, 40, '#e5e7eb');
  let s = name.length * 7; const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  for (let r = 0; r < 10; r++) for (let k = 0; k < 8; k++) { const x = 80 + k * 50, y = 190 + r * 48, v = rnd(); c.fillStyle = v > 0.82 ? '#f59e0b' : v > 0.55 ? '#22c55e' : v > 0.5 ? '#ef4444' : '#374151'; c.beginPath(); c.arc(x, y, 13, 0, Math.PI * 2); c.fill(); }
  c.fillStyle = '#111827'; r3RR(c, 70, 700, 372, 110, 8); c.fill(); c.fillStyle = '#4ade80'; c.font = '700 40px "Courier New", monospace'; c.textAlign = 'center'; c.fillText(name === 'СКАЛА' ? 'ОПРОС 1 С' : 'ГОТОВ', 256, 768);
  for (let k = 0; k < 4; k++) { c.fillStyle = '#d1d5db'; c.fillRect(90 + k * 90, 860, 60, 90); c.fillStyle = '#6b7280'; c.fillRect(110 + k * 90, 880, 20, 50); }
  const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
}
function r3Chair() {
  const T = window.THREE, g = new T.Group(), fab = r3MS({ color: 0x2b3440, roughness: 0.9 }), mt = r3MS({ color: 0x9ca3af, metalness: 0.6, roughness: 0.35 });
  const seat = new T.Mesh(new T.BoxGeometry(1.1, 0.18, 1.05), fab); seat.position.y = 1.05; g.add(seat);
  const back = new T.Mesh(new T.BoxGeometry(1.05, 1.25, 0.14), fab); back.position.set(0, 1.8, 0.5); back.rotation.x = -0.12; g.add(back);
  const col = new T.Mesh(new T.CylinderGeometry(0.07, 0.07, 0.8, 8), mt); col.position.y = 0.6; g.add(col);
  for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2, leg = new T.Mesh(new T.BoxGeometry(0.1, 0.07, 0.7), mt); leg.position.set(Math.sin(a) * 0.33, 0.18, Math.cos(a) * 0.33); leg.rotation.y = a; g.add(leg); }
  [-1, 1].forEach(sd => { const arm = new T.Mesh(new T.BoxGeometry(0.1, 0.08, 0.7), fab); arm.position.set(sd * 0.58, 1.45, 0.05); g.add(arm); const p = new T.Mesh(new T.BoxGeometry(0.06, 0.35, 0.06), mt); p.position.set(sd * 0.58, 1.25, 0.05); g.add(p); });
  return g;
}
function r3CtrlRoom(scene) {
  const T = window.THREE, Y0 = -6.2, room = new T.Group(); room.position.y = Y0; scene.add(room);
  // стены помещения щита: панельные, с плинтусом (изнутри видно, снаружи прозрачны)
  const wm = r3Mat(0x8a96a6, r3Full('wall', { rep: [6, 1] }), { roughness: 0.8 }), back = new T.Mesh(new T.PlaneGeometry(70, 17), wm); back.position.set(0, 8.5, -10.5); room.add(back);
  [-1, 1].forEach(sd => { const w = new T.Mesh(new T.PlaneGeometry(36, 17), r3Mat(0x8a96a6, r3Full('wall', { rep: [3, 1] }), { roughness: 0.8 })); w.rotation.y = -sd * Math.PI / 2; w.position.set(sd * 35, 8.5, 7.5); room.add(w); });
  // мнемосхема над пультом и самописцы по бокам
  const frame = r3Metal([3, 1]);
  const mm = r3MS({ color: 0x1b2631, roughness: 0.6 }), mn = new T.Mesh(new T.BoxGeometry(22.4, 7.6, 0.4), [frame, frame, frame, frame, mm, frame]); mn.position.set(0, 8.9, -10.1); room.add(r3Tag(mn, 'mnemo', 'mnemo'));
  r3LiveCanvas(2400, 812, mm, r3MnemoDraw);
  const recs = [
    { t: 'САМОПИСЕЦ МОЩНОСТИ', pens: [{ col: '#dc2626', v: q => q.P / 1.2, n: S => 'N ' + RBN(S.P) + ' МВт' }, { col: '#2563eb', v: q => q.ozr / 60, n: S => 'ОЗР ' + r3Fmt(RB.ozr(S), 1) + ' ст.' }] },
    { t: 'САМОПИСЕЦ КОНТУРА', pens: [{ col: '#16a34a', v: q => (q.p - 5.5) / 3.5, n: S => 'p ' + r3Fmt(S.p, 2) + ' МПа' }, { col: '#7c3aed', v: q => q.G / 1.4, n: S => 'G ' + Math.round(S.G * 48) + ' тыс. м³/ч' }] },
  ];
  recs.forEach((spec, j) => { const sd = j ? 1 : -1, m = r3MS({ color: 0x3a4554, roughness: 0.6 }), b = new T.Mesh(new T.BoxGeometry(4.2, 7.6, 0.9), [frame, frame, frame, frame, m, frame]); b.position.set(sd * 13.6, 3.8, -9.9); room.add(r3Tag(b, 'rec', 'rec:' + j)); r3LiveCanvas(560, 1000, m, (c, W, H) => r3RecDraw(c, W, H, spec)); });
  // шкафы СКАЛА и СУЗ вдоль задней стены
  const tex = { 'СКАЛА': r3SkalaTex('СКАЛА'), 'СУЗ': r3SkalaTex('СУЗ'), 'КГО': r3SkalaTex('КГО') };
  const cabs = [[-19, 'СКАЛА'], [-22, 'СКАЛА'], [-25, 'СКАЛА'], [-28, 'СУЗ'], [19, 'СУЗ'], [22, 'КГО'], [25, 'КГО'], [28, 'СКАЛА']];
  cabs.forEach(([x, n]) => { const fm = r3MS({ color: 0xffffff, roughness: 0.7, map: tex[n] }), b = new T.Mesh(new T.BoxGeometry(2.7, 5.4, 1.4), [frame, frame, frame, frame, fm, frame]); b.position.set(x, 2.7, -9.6); room.add(r3Tag(b, 'skala', 'skala:' + n)); });
  // кабельный короб и светильники по верху стены
  const tray = new T.Mesh(new T.BoxGeometry(66, 0.5, 0.9), r3Metal([12, 1])); tray.position.set(0, 13.6, -10); room.add(tray);
  const lm = r3MS({ color: 0xf8fafc, emissive: 0xf1f5f9, emissiveIntensity: 0.9 });
  for (let k = -3; k <= 3; k++) { const l = new T.Mesh(new T.BoxGeometry(5, 0.18, 0.7), lm); l.position.set(k * 9, 14.6, -9.7); room.add(l); }
  // кресла операторов
  const ch = r3Chair(); ch.position.set(0, 0, 4.4); ch.rotation.y = Math.PI; room.add(ch);
  const ch2 = r3Chair(); ch2.position.set(13.2, 0, 7.4); ch2.rotation.y = Math.PI - 0.55; room.add(ch2);
  return room;
}
Object.assign(R3INFO, {
  mnemo: ['Мнемосхема энергоблока', 'Схема контура на стене щита: лампы и линии показывают, какие насосы и турбины работают, куда идут вода и пар. Над ней — часы блока.'],
  rec: ['Самописец', 'Перья записывают показания на бумажную ленту: по записи видно, как менялись мощность, ОЗР, давление и расход за последние минуты.'],
  skala: ['Шкаф системы контроля', 'СКАЛА — вычислительная система контроля: каждую секунду опрашивает датчики и считает ОЗР. СУЗ — шкафы управления стержнями, КГО — контроль целостности каналов.'],
});
