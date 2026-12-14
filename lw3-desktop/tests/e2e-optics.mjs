// «Оптическая скамья»: раздел открывается из меню, формула линзы, ход лучей (перетаскивание предмета), скамья - резкое изображение на экране,
// мнимое изображение, рассеивающая линза, без прокрутки страницы на 1366×768 и 1920×1080 в обеих темах.
// Запуск: сервер на 127.0.0.1:4180 (lw3-desktop/dist); node lw3-desktop/tests/e2e-optics.mjs   (SHOTS=папка — снимки)
import { chromium } from 'playwright';
const BASE = process.env.BASE || 'http://127.0.0.1:4180/', SHOTS = process.env.SHOTS;
const b = await chromium.launch(process.env.FZ_CHROME ? { executablePath: process.env.FZ_CHROME } : {}); const page = await b.newPage({ viewport: { width: 1366, height: 768 } });
const errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => m.type() === 'error' && errors.push(m.text()));
const must = (c, m) => { if (!c) { console.error('FAIL:', m); process.exit(1); } };
const W = ms => page.waitForTimeout(ms);
const shot = async n => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/optics-${n}.png` }); };
const st = () => page.evaluate(() => ({ d: OP.d, F: OP.F, L: OP.L, S: OP.S, lens: OP.lens, mode: OP.mode, c: opCalc(), kind: document.querySelector('.op-kind').textContent, scr: (document.querySelector('.op-scr') || {}).textContent || '' }));
const noScroll = () => page.evaluate(() => document.scrollingElement.scrollHeight <= innerHeight + 1 && document.scrollingElement.scrollWidth <= innerWidth + 1);

await page.goto(BASE, { waitUntil: 'networkidle' });
await page.fill('#np-fio', 'Проверкин Пётр Петрович'); await page.fill('#np-group', '103'); await page.fill('#np-pw', '1234'); await page.fill('#np-pw2', '1234');
await page.check('#np-eula'); await page.click('[data-d="register"]'); await W(400); await page.keyboard.press('Escape'); await W(400);

// отдельный раздел «Тренажёры»: в меню нет РБМК и скамьи по отдельности, они - карточки витрины
await page.click('.fz-nav [data-d="page"][data-v="sims"]'); await W(300);
must(await page.locator('.fz-nav [data-v="rbmk"], .fz-nav [data-v="optics"]').count() === 0, 'тренажёры остались в меню отдельными пунктами');
must(await page.locator('.sm-card').count() === 2, 'в «Тренажёрах» должно быть 2 карточки');
must(await noScroll(), 'прокрутка на витрине тренажёров');
await shot('sims');
// «Как пользоваться» - у каждого тренажёра, с карточки витрины
for (const k of ['rbmk', 'optics']) {
  await page.click(`.sm-card[data-v="${k}"] [data-d="simguide"]`); await W(500);
  must(await page.evaluate(() => PAGE) === 'sims' && await page.locator('#modal .sg-art section').count() >= 5, 'нет руководства «Как пользоваться» у тренажёра ' + k);
  await page.keyboard.press('Escape'); await W(150);
}
await page.click('.sm-card[data-v="optics"]'); await W(600);
must(await page.locator('.fz-nav .fz-ni.on[data-v="sims"]').count() === 1, 'пункт «Тренажёры» не подсвечен внутри скамьи');
must(/Тренажёры/.test(await page.locator('.fz-tbt b').textContent()), 'в шапке нет перехода «Тренажёры ›»');
await page.click('.sg-hb'); await W(400); must(/Ход лучей/.test(await page.locator('#modal .sg-nav').textContent()), 'кнопка «Как пользоваться» в шапке скамьи не открывает руководство');
await page.keyboard.press('Escape'); await W(150);
must(await page.locator('#op-cv').count() === 1, 'не открылась оптическая скамья');
let s = await st();
must(Math.abs(s.c.f - 20) < 1e-9 && s.c.real && /Действительное/.test(s.kind) && /перевёрнутое/.test(s.kind) && /уменьшенное/.test(s.kind), 'd=30, F=12: ожидалось f=20, действительное, перевёрнутое, уменьшенное: ' + JSON.stringify(s));
must(await noScroll(), 'прокрутка страницы на 1366×768');
await shot('rays');
// ползунок d
await page.locator('[data-op="d"]').fill('24'); s = await st(); must(s.d === 24 && Math.abs(s.c.f - 24) < 1e-9 && /натуральную/.test(s.kind), 'd = 2F: изображение не в натуральную величину');
// предмет перетаскивается мышью
const box = await page.locator('#op-cv').boundingBox();
const ox = await page.evaluate(() => OP.geo.X(-OP.d) + 0), ay = await page.evaluate(() => OP.geo.ay - 0.5 * OP.h * OP.geo.ky);
await page.mouse.move(box.x + ox, box.y + ay); await page.mouse.down(); await page.mouse.move(box.x + ox + 10 * (await page.evaluate(() => OP.geo.k)), box.y + ay, { steps: 4 }); await page.mouse.up();
s = await st(); must(Math.abs(s.d - 14) < 0.6, 'перетаскивание предмета не меняет d: ' + s.d);
// d < F - мнимое, прямое, увеличенное
await page.click('[data-op="pre"][data-v="0.5"]'); s = await st(); must(s.d === 6 && !s.c.real && /Мнимое/.test(s.kind) && /прямое/.test(s.kind) && /увеличенное/.test(s.kind), 'd < F: не мнимое увеличенное');
// d = F - изображения нет
await page.click('[data-op="pre"][data-v="1"]'); s = await st(); must(s.c.inf && /Изображения нет/.test(s.kind), 'd = F: должно быть «изображения нет»');
// рассеивающая: всегда мнимое, прямое, уменьшенное
await page.click('[data-op="lens"][data-v="-1"]'); await page.locator('[data-op="d"]').fill('30'); s = await st();
must(s.lens === -1 && !s.c.real && s.c.f < 0 && /уменьшенное/.test(s.kind) && /−8,3 дптр/.test(await page.locator('#op-res').textContent()), 'рассеивающая линза: ' + JSON.stringify(s));
await page.click('[data-op="obj"][data-v="lighthouse"]'); await W(200); await shot('diverging');
await page.click('[data-op="lens"][data-v="1"]');

// скамья: вкладка в шапке, экран ловит резкое изображение
await page.click('[data-op="mode"][data-v="bench"]'); await W(500);
s = await st(); must(s.mode === 'bench' && await page.locator('.op.bench').count() === 1, 'не открылась вкладка «Скамья»');
must(/размыто|пятно/.test(s.scr), 'экран не на месте изображения, а написано не «размыто»: ' + s.scr);
const sharpS = await page.evaluate(() => OP.L + opCalc().f);
must(sharpS <= 100, 'изображение не помещается на рельс');
// тянем экран мышью к месту резкого изображения
const sx = await page.evaluate(() => OP.geo.X(OP.S)), tx = await page.evaluate(v => OP.geo.X(v), sharpS), ry = await page.evaluate(() => OP.geo.railY - 60 * OP.geo.sc);
await page.mouse.move(box.x + sx, box.y + ry); await page.mouse.down(); await page.mouse.move(box.x + tx, box.y + ry, { steps: 6 }); await page.mouse.up(); await W(200);
s = await st(); must(Math.abs(s.S - sharpS) <= 0.5 && /Резкое/.test(s.scr), 'экран на месте изображения, а оно не резкое: ' + JSON.stringify(s));
await shot('bench-sharp');
// линза тянется, расстояние до предмета меняется
const lx = await page.evaluate(() => OP.geo.X(OP.L)), d0 = s.d;
await page.mouse.move(box.x + lx, box.y + ry); await page.mouse.down(); await page.mouse.move(box.x + lx - 5 * (await page.evaluate(() => OP.geo.k)), box.y + ry, { steps: 4 }); await page.mouse.up();
s = await st(); must(Math.abs(s.d - (d0 - 5)) < 0.6, 'перетаскивание линзы не меняет d');
// мнимое на скамье - на экране только пятно
await page.click('[data-op="obj"][data-v="candle"]'); await page.click('[data-op="pre"][data-v="0.5"]'); s = await st();
must(/мнимое/.test(s.scr) && /не получить/.test(s.scr), 'мнимое изображение на скамье: ' + s.scr);
await shot('bench-virtual');

// обе темы, два размера экрана - без прокрутки
for (const [w, h] of [[1366, 768], [1920, 1080]]) for (const th of ['light', 'dark']) {
  await page.setViewportSize({ width: w, height: h }); await page.evaluate(t => { document.documentElement.dataset.theme = t; render(); }, th); await W(300);
  for (const m of ['ray', 'bench']) { await page.click(`[data-op="mode"][data-v="${m}"]`); await W(250); must(await noScroll(), `прокрутка страницы: ${w}×${h}, ${th}, ${m}`); }
}
must(!errors.length, 'ошибки в консоли: ' + errors.join(' | '));
console.log('PASS: оптическая скамья - формула линзы, ход лучей (ползунки, перетаскивание, d > 2F, 2F, F, < F, рассеивающая), скамья: экран ловит резкое изображение, линза и экран тянутся мышью, мнимое - только пятно; без прокрутки 1366×768 и 1920×1080 в обеих темах.');
await b.close();
