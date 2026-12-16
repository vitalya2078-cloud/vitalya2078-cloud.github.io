/* =====================================================================
   Тренажёры в курсе (TODO п. 71): короткие задания внутри тренажёров с отметкой о выполнении
   и кнопки «Попробовать в тренажёре» в конспектах и задачах.
   Задание проверяется само (раз в полсекунды, пока открыт тренажёр): test() смотрит на состояние тренажёра.
   Отметки - у курсанта: workKey + '-simch' = { id: дата }.
   ===================================================================== */
const SIM_CH = {
  ship: [
    { id: 'sh1', t: 'Загрузите судно до осадки от 4,5 до 5 м', s: 'Вкладка «Судно». Остойчивость не ниже нормы (GM ≥ 0,15 м), крен меньше 2°.',
      test: () => { if (SH.mode !== 'ship' || SH.cap) return false; const s = shStab(); return !s.sink && s.T >= 4.5 && s.T <= 5 && s.GM >= 0.15 && Math.abs(SH.th) < 0.035; } },
    { id: 'sh2', t: 'Примите не меньше 1000 т груза, не утопив грузовую марку', s: 'Вкладка «Судно». Остойчивость не ниже нормы, крен меньше 2°: тяжёлое - вниз, в трюм, поровну по бортам.',
      test: () => { if (SH.mode !== 'ship' || SH.cap) return false; const s = shStab(); return !s.sink && !s.over && s.M.cargo >= 1000 && s.GM >= 0.15 && Math.abs(SH.th) < 0.035; } }],
  circuits: [
    { id: 'ec1', t: 'Соберите цепь, в которой амперметр показывает 0,5 А', s: 'Допуск - от 0,45 до 0,55 А. Подберите сопротивление резистора или число ламп.',
      test: () => Object.values(EC.el).some(e => e.t === 'amm' && Math.abs(e.I || 0) >= 0.45 && Math.abs(e.I || 0) <= 0.55) },
    { id: 'ec2', t: 'Добейтесь, чтобы вольтметр показал 6 В', s: 'Допуск - от 5,8 до 6,2 В. Подсказка: делитель напряжения из двух резисторов.',
      test: () => Object.values(EC.el).some(e => e.t === 'volt' && Math.abs(e.U || 0) >= 5.8 && Math.abs(e.U || 0) <= 6.2) }],
  gas: [
    { id: 'gs1', t: 'Изотермически сожмите газ до давления 200 кПа', s: 'Вкладка «Изопроцессы», процесс «Изотермический». Допуск ±5 кПа.',
      test: () => GS.mode === 'iso' && GS.proc === 'T' && Math.abs(gsP(GS.V, GS.T) - 200) <= 5 },
    { id: 'gs2', t: 'Нагрейте газ при постоянном объёме до 600 К', s: 'Процесс «Изохорный». Допуск ±10 К. Посмотрите, во сколько раз выросло давление.',
      test: () => GS.mode === 'iso' && GS.proc === 'V' && Math.abs(GS.T - 600) <= 10 },
    { id: 'gs3', t: 'Подберите цикл дизеля с КПД больше 68 %', s: 'Вкладка «Цикл дизеля»: степень сжатия и предварительное расширение.',
      test: () => GS.mode === 'diesel' && gsDiesel().eta > 0.68 }],
  waves: [
    { id: 'wv1', t: 'Подберите длину маятника с периодом 1 с', s: 'Вкладка «Маятник», нитяной маятник на Земле. Допуск ±0,03 с. Сначала посчитайте длину по формуле.',
      test: () => WV.mode === 'osc' && WV.kind === 'pend' && WV.gk === 'earth' && Math.abs(2 * Math.PI * Math.sqrt(WV.L / wvG()) - 1) <= 0.03 },
    { id: 'wv2', t: 'Добейтесь резонанса', s: 'Вкладка «Резонанс»: частота мотора отличается от собственной частоты груза не больше чем на 3 %.',
      test: () => { if (WV.mode !== 'res') return false; const n0 = Math.sqrt(WV.rk / WV.rm) / (2 * Math.PI); return Math.abs(WV.rf - n0) / n0 <= 0.03; } }],
  compass: [
    { id: 'cp1', t: 'Уничтожьте девиацию компаса', s: 'Вкладка «Девиация», судно с железом: наибольшая остаточная девиация не больше 1°.',
      test: () => CP.mode === 'dev' && CP.ship !== 'none' && cpMaxDev() <= 1 + 1e-9 }],
  optics: [
    { id: 'op1', t: 'Получите действительное изображение, увеличенное в 2 раза', s: 'Собирающая линза. Допуск ±0,1. Где должен стоять предмет относительно фокуса?',
      test: () => { if (OP.lens !== 1 || OP.d <= OP.F) return false; const G = OP.F / (OP.d - OP.F); return Math.abs(G - 2) <= 0.1; } },
    { id: 'op2', t: 'Получите изображение в натуральную величину', s: 'Собирающая линза: действительное, перевёрнутое, увеличение 1 (±0,05).',
      test: () => { if (OP.lens !== 1 || OP.d <= OP.F) return false; return Math.abs(OP.F / (OP.d - OP.F) - 1) <= 0.05; } }]
};
// тема курса → тренажёры («Попробовать в тренажёре»)
const SIM_OF_TOPIC = { 1: ['ship'], 2: ['circuits'], 3: ['compass'], 4: ['gas'], 5: ['waves'], 6: ['waves'], 9: ['rbmk'] };
const simChKey = () => (typeof PROFILE !== 'undefined' && PROFILE ? workKey(PROFILE.id) + '-simch' : '');
const simChDone = () => { const k = simChKey(); return k ? store.get(k, {}) || {} : {}; };
function simChBtn(page) {
  const L = SIM_CH[page]; if (!L || !simChKey()) return '';
  const D = simChDone(), n = L.filter(c => D[c.id]).length;
  return `<button class="btn line sch-b${n === L.length ? ' all' : ''}" data-d="simch" data-v="${page}" title="Задания в тренажёре">${ic(n === L.length ? 'circle-check' : 'target')} Задания <small>${n}/${L.length}</small></button>`;
}
function simChModal(page) {
  const L = SIM_CH[page] || [], D = simChDone();
  modal(`${ic('target')} Задания в тренажёре`, `<p class="mute">Выполните задание в тренажёре - программа заметит сама и поставит отметку.</p>
    <div class="sch-list">${L.map(c => `<div class="sch-it${D[c.id] ? ' ok' : ''}"><span class="fz-nic">${ic(D[c.id] ? 'check' : 'target')}</span><div><b>${esc(c.t)}</b><small>${esc(c.s)}</small></div>${D[c.id] ? `<em>${new Date(D[c.id]).toLocaleDateString('ru-RU')}</em>` : ''}</div>`).join('')}</div>`);
}
// проверка: пока открыт тренажёр с заданиями
let SIMCH_T = 0;
function simChTick() {
  if (typeof SCREEN === 'undefined' || SCREEN !== 'labs' || !SIM_CH[PAGE] || !simChKey()) return;
  const D = simChDone(); let got = null;
  for (const c of SIM_CH[PAGE]) { if (D[c.id]) continue; let ok = false; try { ok = !!c.test(); } catch (e) { ok = false; } if (ok) { D[c.id] = new Date().toISOString(); got = c; } }
  if (!got) return;
  store.set(simChKey(), D); toast(`${ic('circle-check')} Задание выполнено: ${got.t}`);
  const b = document.querySelector(`.sch-b[data-v="${PAGE}"]`); if (b) b.outerHTML = simChBtn(PAGE);
}
if (!SIMCH_T) SIMCH_T = setInterval(simChTick, 500);
// «Попробовать в тренажёре» - для темы t (конспект темы или ЛР, задача)
function simTryBtns(t, cls) {
  const L = (SIM_OF_TOPIC[t] || []).map(k => (typeof SIMS !== 'undefined' ? simsOn().find(s => s[0] === k) : null)).filter(Boolean); if (!L.length) return '';
  return L.map(s => `<button class="${cls || 'btn line'} sch-try" data-d="page" data-v="${s[0]}" title="Попробовать в тренажёре «${esc(s[1])}»">${ic(s[3] || 'gauge')} В тренажёре</button>`).join('');
}
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-d="simch"]'); if (!b) return; e.stopPropagation(); simChModal(b.dataset.v); }, true);
