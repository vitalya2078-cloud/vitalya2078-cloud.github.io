// «Плавучесть и остойчивость»: Архимед (плавание, доля погружения = ρт/ρж, сталь в ртути, динамометр: вес в жидкости = mg − F_A),
// судно (груз мышью, крен на борт, выравнивание балластом, отрицательная GM - опрокидывание, «Отменить», пресная вода - осадка больше, перегруз),
// руководство «Как пользоваться», без прокрутки 1366×768 и 1920×1080 в обеих темах.
// Запуск: сервер на 127.0.0.1:4180 (lw3-desktop/dist); node lw3-desktop/tests/e2e-ship.mjs   (SHOTS=папка — снимки)
import { chromium } from 'playwright';
const BASE = process.env.BASE || 'http://127.0.0.1:4180/', SHOTS = process.env.SHOTS;
const b = await chromium.launch(process.env.FZ_CHROME ? { executablePath: process.env.FZ_CHROME } : {}); const page = await b.newPage({ viewport: { width: 1366, height: 768 } });
const errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => m.type() === 'error' && errors.push(m.text()));
const must = (c, m) => { if (!c) { console.error('FAIL:', m); process.exit(1); } };
const W = ms => page.waitForTimeout(ms);
const shot = async n => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/ship-${n}.png` }); };
const noScroll = () => page.evaluate(() => document.scrollingElement.scrollHeight <= innerHeight + 1 && document.scrollingElement.scrollWidth <= innerWidth + 1);
const arch = () => page.evaluate(() => { const s = shArchState(); return { y: s.y, W: s.W, FA: s.FA, T: s.T, N: s.N, frac: s.Vs / s.V, rise: s.h - 0.3 }; });
const ship = () => page.evaluate(() => { const S = shStab(); return { T: S.T, GM: S.GM, over: S.over, deg: SH.th * 180 / Math.PI, cap: SH.cap, m: S.M.m }; });
const near = (a, b, e) => Math.abs(a - b) <= e;

await page.goto(BASE, { waitUntil: 'networkidle' });
await page.fill('#np-fio', 'Проверкин Пётр Петрович'); await page.fill('#np-group', '103'); await page.fill('#np-pw', '1234'); await page.fill('#np-pw2', '1234');
await page.check('#np-eula'); await page.click('[data-d="register"]'); await W(400); await page.keyboard.press('Escape'); await W(400);
await page.click('.fz-nav [data-v="sims"]'); await W(300);
must(await page.locator('.sm-card[data-v="ship"]').count() === 1, 'нет карточки «Плавучесть и остойчивость» на витрине');
await page.click('.sm-card[data-v="ship"] [data-d="simguide"]'); await W(500);
must(await page.locator('#modal .sg-art section').count() >= 6 && /Как грузить/.test(await page.locator('#modal .sg-nav').textContent()), 'нет руководства к тренажёру плавучести');
await page.keyboard.press('Escape'); await W(150);
await page.click('.sm-card[data-v="ship"] .btn[data-d="page"]'); await W(900);
must(await page.locator('#sh-cv').count() === 1, 'тренажёр не открылся');

// ---------- Архимед ----------
await page.click('[data-sh="mode"][data-v="arch"]'); await W(1200);
let a = await arch(); must(near(a.frac, 0.5, 0.02) && near(a.FA, a.W, a.W * 0.02) && a.rise > 0, 'сосна в воде: погружена половина, F_A = mg, уровень поднялся: ' + JSON.stringify(a));
await page.click('[data-sh="mat"][data-v="ice"]'); await W(1200); a = await arch(); must(near(a.frac, 0.9, 0.02), 'лёд в воде: погружено 90 %: ' + a.frac);
await page.click('[data-sh="mat"][data-v="steel"]'); await W(1500); a = await arch(); must(a.y < 1e-3 && a.N > 0 && near(a.N, a.W - a.FA, 0.01), 'сталь в воде тонет и лежит на дне: ' + JSON.stringify(a));
await page.click('[data-sh="liq"][data-v="hg"]'); await W(1500); a = await arch(); must(a.y > 0 && near(a.frac, 7800 / 13600, 0.02), 'сталь в ртути плавает: ' + JSON.stringify(a));
await page.click('[data-sh="liq"][data-v="fresh"]'); await page.click('[data-sh="dyn"][data-v="1"]'); await W(300);
a = await arch(); must(a.FA === 0 && near(a.T, a.W, 1e-6), 'динамометр в воздухе показывает mg: ' + JSON.stringify(a));
await shot('dyn-air');
// тянем динамометр вниз мышью, пока тело не уйдёт в воду целиком
const box = await page.locator('#sh-cv').boundingBox();
const g = await page.evaluate(() => ({ x: SH.geo.dyn.x, y: (SH.geo.dyn.y0 + SH.geo.dyn.y1) / 2, s: SH.geo.s }));
await page.mouse.move(box.x + g.x, box.y + g.y); await page.mouse.down(); await page.mouse.move(box.x + g.x, box.y + g.y + 0.25 * g.s, { steps: 8 }); await page.mouse.up(); await W(200);
a = await arch(); must(near(a.frac, 1, 1e-6) && near(a.T, a.W - a.FA, 1e-6) && a.T < a.W, 'в воде динамометр показывает mg − F_A: ' + JSON.stringify(a));
must(/Динамометр/.test(await page.locator('#sh-res').textContent()), 'на панели нет показания динамометра');
await shot('dyn-water');

// ---------- Судно ----------
await page.click('[data-sh="mode"][data-v="ship"]'); await W(800);
let s0 = await ship(); must(near(s0.T, 2.09, 0.05) && s0.GM > 5 && !s0.over, 'пустое судно: осадка ~2,1 м, большая GM: ' + JSON.stringify(s0));
// контейнер мышью: щелчок над палубой у правого борта - крен на правый борт
const pt = (u, v) => page.evaluate(([u, v]) => { const G = SH.geo, p = shToW(u, v, SH.th, SH.z0); return [G.X(p[0]), G.Y(p[1])]; }, [u, v]);
for (let i = 0; i < 4; i++) { const [px, py] = await pt(3 * 2.44, 8.3 + 1.3 + 2.6 * i); await page.mouse.click(box.x + px, box.y + py); await W(120); }
must(await page.evaluate(() => SH.deck[6]) === 4, 'щелчки над палубой не ставят контейнеры');
await W(5000); let s = await ship(); must(s.deg < -2 && !s.cap, 'груз у правого борта - нет крена на правый борт: ' + JSON.stringify(s));
must(/на правый борт/.test(await page.locator('#sh-res').textContent()), 'на панели не сказано, на какой борт крен');
await shot('heel');
// балласт в левый танк выравнивает
const heel0 = s.deg; await page.locator('[data-sh="bl"]').fill('100'); await W(6000); s = await ship(); must(Math.abs(s.deg) < Math.abs(heel0) * 0.5, 'балласт левого борта не уменьшил крен: ' + heel0 + ' → ' + JSON.stringify(s));
// щелчок по контейнеру снимает верхний
{ const [px, py] = await pt(3 * 2.44, 8.3 + 1.3 + 2.6 * 3); await page.mouse.click(box.x + px, box.y + py); await W(150); }
must(await page.evaluate(() => SH.deck[6]) === 3, 'щелчок по контейнеру не снимает его');
// перетаскивание верхнего контейнера на другой штабель
{ const [x0, y0] = await pt(3 * 2.44, 8.3 + 1.3 + 2.6 * 2), [x1, y1] = await pt(-3 * 2.44, 8.3 + 1.3); await page.mouse.move(box.x + x0, box.y + y0); await page.mouse.down(); await page.mouse.move(box.x + x1, box.y + y1, { steps: 10 }); await page.mouse.up(); await W(150); }
must(await page.evaluate(() => SH.deck[6] === 2 && SH.deck[0] === 1), 'перетаскивание контейнера не работает: ' + await page.evaluate(() => JSON.stringify(SH.deck)));
// тяжёлое на палубу: 4 яруса - GM < 0, опрокидывается
await page.click('[data-sh="clear"]'); await page.locator('[data-sh="bl"]').fill('0'); await W(300);
for (let i = 0; i < 3; i++) await page.click('[data-sh="tier"][data-v="d"]');
await W(1500); s = await ship(); must(s.GM > 0 && s.GM < 0.5 && !s.cap, '3 яруса на палубе: остойчивость мала: ' + JSON.stringify(s));
await page.click('[data-sh="tier"][data-v="d"]'); s = await ship(); must(s.GM < 0, '4 яруса на палубе: GM должна стать отрицательной: ' + JSON.stringify(s));
await W(9000); s = await ship(); must(s.cap === 1 && /опрокинулось/.test(await page.locator('#sh-res').textContent()), 'судно с GM < 0 не опрокинулось: ' + JSON.stringify(s));
await shot('capsize');
await page.click('[data-sh="undo"]'); await W(500); s = await ship(); must(s.cap === 0 && await page.evaluate(() => SH.deck.every(n => n === 3)), '«Отменить» не вернуло судно');
// тяжёлое - вниз: трюм и балласт поднимают GM
const gm3 = s.GM; await page.click('[data-sh="tier"][data-v="h"]'); await page.locator('[data-sh="bl"]').fill('100'); await page.locator('[data-sh="br"]').fill('100'); await W(300);
s = await ship(); must(s.GM > gm3 + 0.3, 'груз в трюм и балласт не прибавили остойчивости: ' + gm3 + ' → ' + s.GM);
// пресная вода: осадка больше; перегруз по марке
const tSea = s.T; await page.click('[data-sh="water"][data-v="fresh"]'); await W(300); s = await ship(); must(near(s.T / tSea, 1.025, 0.01), 'в пресной воде осадка не больше в 1,025 раза');
await page.click('[data-sh="water"][data-v="sea"]'); await page.click('[data-sh="tier"][data-v="h"]'); await W(300); s = await ship(); must(s.over && /Перегруз/.test(await page.locator('#sh-res').textContent()), 'нет перегруза по грузовой марке: ' + JSON.stringify(s));
await shot('overload');

// без прокрутки: два размера, две темы, обе вкладки
for (const [w, h] of [[1366, 768], [1920, 1080]]) for (const th of ['light', 'dark']) {
  await page.setViewportSize({ width: w, height: h }); await page.evaluate(t => { document.documentElement.dataset.theme = t; render(); }, th); await W(300);
  for (const m of ['arch', 'ship']) { await page.click(`[data-sh="mode"][data-v="${m}"]`); await W(300); must(await noScroll(), `прокрутка страницы: ${w}×${h}, ${th}, ${m}`); }
}
await shot('dark-1920');
must(!errors.length, 'ошибки в консоли: ' + errors.join(' | '));
console.log('PASS: плавучесть и остойчивость - Архимед (доля погружения, сталь на дне и в ртути, динамометр mg и mg − F_A), судно (контейнеры мышью: поставить, снять, перетащить; крен, балласт, GM < 0 - опрокидывание, «Отменить», трюм и балласт - остойчивее, пресная вода, перегруз), руководство; без прокрутки.');
await b.close();
