// Тренажёры п. 48–52: «Оптика 2», «Электрические цепи», «Газ в цилиндре», «Колебания и волны», «Компас и девиация».
// Физика по формулам учебника (зеркало, Снеллиус и полное отражение, световод, призма, перископ; закон Ома, параллельное
// соединение, короткое замыкание и предохранитель; изопроцессы и первый закон, цикл дизеля; период маятника, резонанс,
// качка, стоячая волна; наклонение, склонение, девиация и её уничтожение), руководства «Как пользоваться»,
// без прокрутки 1366×768 и 1920×1080 в обеих темах, без ошибок в консоли.
// Запуск: сервер на 127.0.0.1:4180 (lw3-desktop/dist); node lw3-desktop/tests/e2e-sims2.mjs   (SHOTS=папка — снимки)
import { chromium } from 'playwright';
const BASE = process.env.BASE || 'http://127.0.0.1:4180/', SHOTS = process.env.SHOTS;
const b = await chromium.launch(process.env.FZ_CHROME ? { executablePath: process.env.FZ_CHROME } : {}); const page = await b.newPage({ viewport: { width: 1366, height: 768 } });
const errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => m.type() === 'error' && errors.push(m.text()));
const must = (c, m) => { if (!c) { console.error('FAIL:', m); process.exit(1); } };
const W = ms => page.waitForTimeout(ms);
const shot = async n => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/sims2-${n}.png` }); };
const noScroll = () => page.evaluate(() => document.scrollingElement.scrollHeight <= innerHeight + 1 && document.scrollingElement.scrollWidth <= innerWidth + 1);
const near = (a, b, e) => Math.abs(a - b) <= e;
const ev = (f, a) => page.evaluate(f, a);
const set = async (a, k, v) => { await page.locator(`input[data-${a}="${k}"]`).fill(String(v)); await W(60); };
const tap = async (a, k, v) => { await page.click(v == null ? `[data-${a}="${k}"]` : `[data-${a}="${k}"][data-v="${v}"]`); await W(80); };
const res = id => page.locator('#' + id).textContent();

await page.goto(BASE, { waitUntil: 'networkidle' });
await page.fill('#np-fio', 'Проверкин Пётр Петрович'); await page.fill('#np-group', '103'); await page.fill('#np-pw', '1234'); await page.fill('#np-pw2', '1234');
await page.check('#np-eula'); await page.click('[data-d="register"]'); await W(400); await page.keyboard.press('Escape'); await W(400);
await page.click('.fz-nav [data-v="sims"]'); await W(300);

// ---------- витрина и руководства ----------
const GUIDES = { optics2: [7, /Бинокль/], circuits: [5, /Как собирать/], gas: [4, /Цикл дизеля/], waves: [6, /Качка/], compass: [5, /Как уничтожить девиацию/] };
for (const [k, [n, re]] of Object.entries(GUIDES)) {
  must(await page.locator(`.sm-card[data-v="${k}"]`).count() === 1, 'нет карточки тренажёра ' + k);
  await page.click(`.sm-card[data-v="${k}"] [data-d="simguide"]`); await W(400);
  must(await page.locator('#modal .sg-art section').count() === n && re.test(await page.locator('#modal .sg-nav').textContent()), 'нет руководства к тренажёру ' + k);
  await page.keyboard.press('Escape'); await W(150);
}
const open = async k => { await page.click('.fz-nav [data-v="sims"]'); await W(250); await page.click(`.sm-card[data-v="${k}"] .btn[data-d="page"]`); await W(900); };

// ---------- Оптика 2 ----------
await open('optics2'); must(await page.locator('#o2-cv').count() === 1, '«Оптика 2» не открылась');
await tap('o2', 'mt', 'concave'); await set('o2', 'F', 10); await set('o2', 'd', 30);
let M = await ev(() => o2Mirror()); must(M.real && near(M.f, 15, 1e-6) && near(M.G, -0.5, 1e-6), 'вогнутое зеркало F = 10, d = 30: f = 15, Γ = −0,5: ' + JSON.stringify(M));
await set('o2', 'd', 5); M = await ev(() => o2Mirror()); must(!M.real && near(M.f, -10, 1e-6) && near(M.G, 2, 1e-6), 'вогнутое, d < F: мнимое, увеличенное в 2 раза: ' + JSON.stringify(M));
await tap('o2', 'mt', 'convex'); await set('o2', 'd', 30); M = await ev(() => o2Mirror()); must(!M.real && near(M.f, -7.5, 1e-6) && near(M.G, 0.25, 1e-6), 'выпуклое: f = −7,5, Γ = 0,25: ' + JSON.stringify(M));
await tap('o2', 'mt', 'plane'); M = await ev(() => o2Mirror()); must(near(M.f, -30, 1e-6) && near(M.G, 1, 1e-6), 'плоское зеркало: f = −d, Γ = 1');
await shot('mirror');
await tap('o2', 'mode', 'refr'); await tap('o2', 'n1', 'glass'); await tap('o2', 'n2', 'air'); await tap('o2', 'side', 'top'); await set('o2', 'ang', 30); await W(300);
let R = await ev(() => O2.res); must(!R.tir && near(R.b, 48.59, 0.1) && near(R.crit, 41.8, 0.1), 'стекло → воздух, 30°: β = 48,6°, предельный 41,8°: ' + JSON.stringify(R));
await set('o2', 'ang', 45); await W(300); R = await ev(() => O2.res); must(R.tir && R.R > 0.99 && /Полное внутреннее/.test(await res('o2-res')), 'стекло → воздух, 45°: полное внутреннее отражение');
await tap('o2', 'side', 'bottom'); await W(300); R = await ev(() => O2.res); must(!R.tir && near(R.b, 28.13, 0.1), 'воздух → стекло, 45°: β = 28,1°: ' + JSON.stringify(R));
await tap('o2', 'ref', 'fiber'); await tap('o2', 'fn', 'glass'); await set('o2', 'fa', 0); await set('o2', 'fr', 200); await W(300);
R = await ev(() => O2.res); must(!R.leak && R.tir > 0, 'плавный световод: свет доходит до конца: ' + JSON.stringify(R));
await tap('o2', 'fn', 'water'); await set('o2', 'fr', 20); await set('o2', 'fa', 75); await W(300);
R = await ev(() => O2.res); must(R.leak && /выходит через стенку/.test(await res('o2-res')), 'крутой изгиб струи воды: свет выходит наружу: ' + JSON.stringify(R));
await shot('fiber');
await tap('o2', 'mode', 'prism'); await tap('o2', 'pm', 'crown'); await set('o2', 'A', 60); await tap('o2', 'white', '0'); await set('o2', 'pi', 20); await W(300);
const dev20 = (await ev(() => O2.res)).dev; await tap('o2', 'mindev'); await W(300); R = await ev(() => O2.res);
must(R.dev < dev20 && near(R.dev, R.dmin, 0.6) && near(R.n, Math.sin((60 + R.dmin) * Math.PI / 360) / Math.sin(Math.PI / 6), 0.005), 'призма: наименьшее отклонение и n = sin((A + δ)/2) / sin(A/2): ' + JSON.stringify(R) + ' δ(20°) = ' + dev20);
await tap('o2', 'white', '1'); await W(300); R = await ev(() => O2.res); must(R.spread > 0.5, 'белый свет не разложился в спектр');
await tap('o2', 'pm', 'flint'); await W(300); must((await ev(() => O2.res)).spread > R.spread, 'у флинта спектр должен быть шире, чем у крона');
await tap('o2', 'mode', 'peri'); await tap('o2', 'pk', 'mirror'); await set('o2', 'pa', 45); await W(300);
must((await ev(() => O2.res)).ok === 3 && /Цель видна/.test(await res('o2-res')), 'перископ с зеркалами под 45°: цель видна');
await set('o2', 'pa', 35); await W(300); must((await ev(() => O2.res)).ok < 3, 'перископ: зеркало не под 45° - цель видна целиком');
await set('o2', 'pa', 45); await tap('o2', 'pk', 'prism'); await tap('o2', 'pmat', 'glass'); await W(300); must((await ev(() => O2.res)).ok === 3, 'перископ со стеклянными призмами: цель видна');
await tap('o2', 'pmat', 'water'); await W(300); must((await ev(() => O2.res)).ok === 0, 'призмы из воды: полного отражения нет - цель не видна');
await shot('peri');
await tap('o2', 'mode', 'bino'); await tap('o2', 'bpre', 'm750'); await W(300);
let Bn = await ev(() => O2.res); must(near(Bn.G, 7, 1e-9) && near(Bn.pupil, 50 / 7, 1e-9) && Bn.up && /7×50/.test(await res('o2-res')) && /прямое/.test(await res('o2-res')), 'бинокль 7×50: Γ = Fоб/Fок = 7, зрачок D/Γ, изображение прямое: ' + JSON.stringify(Bn));
await set('o2', 'bf', 2); await W(300); Bn = await ev(() => O2.res); must(near(Bn.G, 8.75, 1e-9), 'кратность не пересчиталась: ' + Bn.G);
await tap('o2', 'bp', '0'); await W(300); must(!(await ev(() => O2.res)).up && /перевёрнутое/.test(await res('o2-res')), 'без призм Порро изображение должно быть перевёрнутым');
await shot('bino');

// ---------- Электрические цепи ----------
await open('circuits'); must(await page.locator('#ec-cv').count() === 1, '«Электрические цепи» не открылись');
const box = await page.locator('#ec-cv').boundingBox();
const clickEl = async t => { const p = await ev(t => { const k = Object.keys(EC.el).find(k => EC.el[k].t === t), [a, c] = ecEnds(k); return [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2]; }, t); await page.mouse.click(box.x + p[0], box.y + p[1]); await W(150); };
const el = t => ev(t => Object.values(EC.el).filter(e => e.t === t).map(e => ({ I: Math.abs(e.I), U: Math.abs(e.U), blown: e.blown, burnt: e.burnt })), t);
await tap('ec', 'preset', 'series'); await tap('ec', 'tool', 'sel'); await W(200);
must((await el('amm'))[0].I < 1e-3 && /разомкнута/.test(await res('ec-res')), 'последовательная схема с разомкнутым ключом: тока нет');
await clickEl('sw');
let am = (await el('amm'))[0], vm = (await el('volt'))[0], Iexp = 12 / (0.5 + 28.8 + 14);
must(near(am.I, Iexp, 0.003) && near(vm.U, Iexp * 28.8, 0.02), 'закон Ома: I = ℰ/(R + r), U лампы = I·R: ' + JSON.stringify({ am, vm, Iexp }));
await shot('series');
await tap('ec', 'preset', 'parallel'); await W(200); am = await el('amm');
const Ip = 12 / (0.5 + 28.8 / 3); must(am.length === 2 && near(Math.max(am[0].I, am[1].I), Ip, 0.01) && near(Math.min(am[0].I, am[1].I), Ip / 3, 0.005), 'параллельно 3 лампы: общий ток и ток ветви: ' + JSON.stringify(am));
must(/Горит ламп: 3/.test(await res('ec-res')), 'на панели не 3 горящие лампы');
await tap('ec', 'preset', 'short'); await W(200); await clickEl('sw'); await W(150);
must(/Короткое замыкание/.test(await res('ec-res')) || (await el('fuse'))[0].blown, 'нет предупреждения о коротком замыкании');
await W(1200); must((await el('fuse'))[0].blown && (await el('bat'))[0].I < 1e-3, 'предохранитель не сгорел при коротком замыкании');
must(/Предохранитель сгорел/.test(await res('ec-res')), 'на панели не сказано, что предохранитель сгорел');
await shot('short');
await tap('ec', 'preset', 'lights'); await W(400); am = (await el('amm'))[0];
must(near(am.I, 3 * 5 / 24, 0.03) && (await el('lamp')).every(l => !l.burnt), 'ходовые огни 24 В: ток трёх ламп по 5 Вт: ' + JSON.stringify(am));
await tap('ec', 'preset', 'board'); await W(300); am = (await el('amm'))[0];
must(near(am.I, 24 / 0.1 > 0 ? 24 / (0.1 + 1 / (1 / 115.2 + 1 / 48)) : 0, 0.02), 'судовой щит: ток освещения и радиостанции: ' + JSON.stringify(am));
const sws = await ev(() => Object.keys(EC.el).filter(k => EC.el[k].t === 'sw')); const pumpSw = sws.find(k => k.startsWith('25-') || k.endsWith('-25')) || sws[sws.length - 1];
await ev(k => { EC.el[k].on = true; ecSolve(); }, pumpSw); await W(300); am = (await el('amm'))[0];
must(am.I > 3 && am.I < 5 && !(await el('fuse')).some(f => f.blown), 'щит: насос включён, ток около 3,7 А, предохранители целы: ' + JSON.stringify(am));
await ev(() => { const k = Object.keys(EC.el).find(k => EC.el[k].t === 'res' && EC.el[k].R === 8); EC.el[k].t = 'wire'; ecSolve(); }); await W(1500);
const fz = await ev(() => Object.values(EC.el).filter(e => e.t === 'fuse').map(e => ({ Im: e.Im, blown: e.blown })));
must(fz.find(f => f.Im === 3).blown && !fz.find(f => f.Im === 5).blown && (await el('lamp'))[0].I > 0.1, 'щит: при коротком замыкании насоса сгорает только его предохранитель, освещение горит: ' + JSON.stringify(fz));
await shot('board');

// ---------- Газ в цилиндре ----------
await open('gas'); must(await page.locator('#gs-cv').count() === 1, '«Газ в цилиндре» не открылся');
const gs = () => ev(() => ({ V: GS.V, T: GS.T, p: gsP(GS.V, GS.T), A: GS.A, dU: GS_NU * GS_CV * (GS.T - GS.T0) }));
await tap('gs', 'proc', 'T'); await tap('gs', 'reset'); await set('gs', 'Vt', 0.75); await W(1200);
let g = await gs(); must(near(g.V, 0.75, 1e-6) && near(g.T, 300, 1e-6) && near(g.p * g.V, gsP0V0(), 0.5) && g.A < 0, 'изотерма: pV = const, работа газа < 0 при сжатии: ' + JSON.stringify(g));
function gsP0V0() { return 0.06 * 8.314 * 300; }
must(near(g.A, -0.06 * 8.314 * 300 * Math.log(2), 1.5), 'работа при изотермическом сжатии вдвое: A = −νRT ln 2: ' + g.A);
await tap('gs', 'proc', 'S'); await tap('gs', 'reset'); await set('gs', 'Vt', 0.75); await W(1200);
g = await gs(); must(near(g.T, 300 * Math.pow(2, 0.4), 0.5) && near(g.A + g.dU, 0, 0.5), 'адиабата: T·V^(γ−1) = const, Q = 0: ' + JSON.stringify(g));
await tap('gs', 'proc', 'P'); await tap('gs', 'reset'); await set('gs', 'Tt', 600); await W(1500);
g = await gs(); must(near(g.V, 3, 0.01) && near(g.A, 0.06 * 8.314 * 300, 1) && /Изобарный/.test(await res('gs-res')), 'изобара: V/T = const, A = νRΔT: ' + JSON.stringify(g));
await tap('gs', 'proc', 'V'); await tap('gs', 'reset'); await set('gs', 'Tt', 600); await W(1500);
g = await gs(); must(near(g.V, 1.5, 1e-6) && g.A === 0 && near(g.p, 2 * 0.06 * 8.314 * 300 / 1.5, 0.5), 'изохора: p/T = const, A = 0: ' + JSON.stringify(g));
await set('gs', 'Tt', 900); await W(300); await set('gs', 'Tt', 300); await W(100); // предел давления не превышается
await tap('gs', 'reset'); await tap('gs', 'proc', 'T'); await tap('gs', 'reset'); await set('gs', 'Vt', 0.4); await W(1500);
g = await gs(); must(g.p <= 1000 + 1e-6, 'давление вышло за 1000 кПа');
await shot('iso');
await tap('gs', 'mode', 'diesel'); await set('gs', 'eps', 16); await set('gs', 'rho', 2); await W(300);
let D = await ev(() => gsDiesel()); must(near(D.eta, D.etaF, 1e-9) && D.eta < D.etaC && near(D.T2, 320 * Math.pow(16, 0.4), 0.01), 'цикл дизеля: КПД по формуле, меньше КПД Карно: ' + JSON.stringify(D));
await set('gs', 'eps', 22); await W(100); must((await ev(() => gsDiesel())).eta > D.eta, 'больше ε - выше КПД');
must(/КПД цикла/.test(await res('gs-res')), 'на панели нет КПД цикла');
await shot('diesel');

// ---------- Колебания и волны ----------
await open('waves'); must(await page.locator('#wv-cv').count() === 1, '«Колебания и волны» не открылись');
await tap('wv', 'kind', 'pend'); await tap('wv', 'gk', 'earth'); await set('wv', 'L', 0.25); await set('wv', 'b', 0); await tap('wv', 'kick'); await W(7500);
let Tm = await ev(() => wvTmeas()); must(Tm && near(Tm, 2 * Math.PI * Math.sqrt(0.25 / 9.81), 0.04), 'период маятника l = 0,25 м: T = 2π√(l/g) ≈ 1,00 с: ' + Tm);
await tap('wv', 'kind', 'spring'); await set('wv', 'm', 0.5); await set('wv', 'k', 20); await tap('wv', 'kick'); await W(8000);
Tm = await ev(() => wvTmeas()); must(Tm && near(Tm, 2 * Math.PI * Math.sqrt(0.5 / 20), 0.03), 'период пружинного маятника: T = 2π√(m/k): ' + Tm);
await tap('wv', 'mode', 'res'); await set('wv', 'rm', 0.5); await set('wv', 'rk', 20); await set('wv', 'rb', 1); await tap('wv', 'tune'); await W(6000);
let rs = await ev(() => ({ rf: WV.rf, nu0: Math.sqrt(WV.rk / WV.rm) / (2 * Math.PI), amp: WV.ramp, th: wvResCurve(WV.rf), side: wvResCurve(WV.rf / 2) }));
must(near(rs.rf, rs.nu0, 0.006) && near(rs.amp, rs.th, rs.th * 0.12) && rs.th > 2 * rs.side && /Резонанс/.test(await res('wv-res')), 'резонанс: ν = ν₀, амплитуда по резонансной кривой: ' + JSON.stringify(rs));
await shot('res');
await tap('wv', 'mode', 'roll'); await set('wv', 'gm', 1.2); const T0 = await ev(() => wvT0()); must(near(T0, 0.8 * 18 / Math.sqrt(1.2), 1e-9), 'период качки T₀ = 0,8·B/√GM');
await set('wv', 'tw', Math.round(T0 * 10) / 10); await W(400); must(/Резонансная качка/.test(await res('wv-res')), 'τ = T₀: нет предупреждения о резонансной качке');
await set('wv', 'tw', 6); await W(400); must(!/Резонансная/.test(await res('wv-res')), 'τ далеко от T₀, а предупреждение о резонансе осталось');
await tap('wv', 'mode', 'wave'); await tap('wv', 'wk', 'stand'); await tap('wv', 'harm', 3); await W(300);
must(near(await ev(() => WV.wf), 3 * 3 / 20, 1e-9) && /Стоячая волна, n = 3/.test(await res('wv-res')), 'гармоника n = 3: ν = 3v/(2L)');
await tap('wv', 'wk', 'interf'); await tap('wv', 'avg', '1'); await W(500); await shot('interf');

// ---------- Компас и девиация ----------
await open('compass'); must(await page.locator('#cp-cv').count() === 1, '«Компас и девиация» не открылся');
const fld = lat => ev(l => cpField(l), lat);
let f = await fld(80); must(f.inc > 70, 'у северного полюса стрелка почти вертикальна, вниз: ' + f.inc);
f = await fld(-80); must(f.inc < -60, 'у южного полюса стрелка смотрит вверх: ' + f.inc);
f = await fld(0); must(Math.abs(f.inc) < 30, 'у экватора стрелка почти горизонтальна: ' + f.inc);
await tap('cp', 'port', 'sev'); await set('cp', 'ik', 60); await W(300); must(/МК = 53°/.test(await res('cp-res')), 'Севастополь, ИК 60°: МК = ИК − d = 53°');
await tap('cp', 'port', 'vlk'); await W(300); must(/МК = 71°/.test(await res('cp-res')), 'Владивосток, ИК 60°, d = −11°: МК = 71°');
await shot('earth');
await tap('cp', 'mode', 'dev'); await tap('cp', 'ship', 'new');
let dv = await ev(() => [0, 90, 180, 270].map(K => cpDev(K))); must(near(dv[1], 7, 1e-9) && near(dv[0], 0.5 - 5 + 0.5, 1e-9), 'девиация нового судна: δ(90°) = A + B − E, δ(0°) = A + C + E: ' + dv);
await tap('cp', 'circ'); await W(10500); must((await ev(() => CP.pts.length)) === 8, 'циркуляция не сняла девиацию на 8 курсах: ' + await ev(() => CP.pts.length));
must(/Девиация велика/.test(await res('cp-res')), 'до уничтожения девиация должна быть велика');
await set('cp', 'Bc', 7); await set('cp', 'Cc', -5); await set('cp', 'Dc', 3); await W(300);
must(await ev(() => cpMaxDev()) <= 1 && /Девиация уничтожена/.test(await res('cp-res')), 'магниты и шары не уничтожили девиацию: ' + await ev(() => cpMaxDev()));
must(await ev(() => SIM_CH.compass[0].test()), 'задание «Уничтожьте девиацию» не засчитывается при уничтоженной девиации');
await set('cp', 'K', 30); await W(300);
const cr = await ev(() => { const dv = cpDev(30), d = cpD(), kk = 30 - dv; return { ik: kk + d + dv, d }; }); must(near(cr.ik, 30 + cr.d, 1e-9), 'ИК = КК + ΔК');
await tap('cp', 'ship', 'none'); must(await ev(() => cpMaxDev()) === 0, 'у судна без железа девиации нет');
await tap('cp', 'ship', 'new'); await shot('dev');

// без прокрутки: два размера, две темы, все вкладки
const TABS = { optics2: ['o2', ['mirror', 'refr', 'prism', 'peri', 'bino']], circuits: ['ec', [null]], gas: ['gs', ['iso', 'diesel']], waves: ['wv', ['osc', 'res', 'roll', 'wave']], compass: ['cp', ['earth', 'dev']] };
for (const [w, h] of [[1366, 768], [1920, 1080]]) for (const th of ['light', 'dark']) {
  await page.setViewportSize({ width: w, height: h }); await page.evaluate(t => { document.documentElement.dataset.theme = t; render(); }, th); await W(200);
  for (const [k, [a, ms]] of Object.entries(TABS)) { await open(k); for (const m of ms) { if (m) { await page.click(`[data-${a}="mode"][data-v="${m}"]`); await W(250); } must(await noScroll(), `прокрутка страницы: ${w}×${h}, ${th}, ${k} ${m || ''}`); } }
}
await shot('dark-1920');
must(!errors.length, 'ошибки в консоли: ' + errors.join(' | '));
console.log('PASS: тренажёры п. 48–52 - оптика 2 (зеркала, Снеллиус и полное отражение, световод, призма и дисперсия, перископ), цепи (закон Ома, параллельно, короткое замыкание и предохранитель, ходовые огни), газ (изопроцессы и первый закон, цикл дизеля), колебания (маятник, пружина, резонанс, качка, стоячая волна), компас (наклонение, склонение, девиация и её уничтожение), руководства, без прокрутки в 1366×768 и 1920×1080 в обеих темах');
await b.close();
