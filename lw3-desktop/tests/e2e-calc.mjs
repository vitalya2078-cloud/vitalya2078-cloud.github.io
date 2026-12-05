// Калькулятор на экране задачи: открыть кнопкой и F2, набор клавишами и мышью, ошибки, градусы/радианы,
// ANS, история, перетаскивание, Esc; окно только на экране задачи; в лист решения ничего не попадает.
// Запуск: сервер на 127.0.0.1:4180 (lw3-desktop/dist); node lw3-desktop/tests/e2e-calc.mjs   (SHOTS=папка — снимки)
import { chromium } from 'playwright';
const BASE = process.env.BASE || 'http://127.0.0.1:4180/', SHOTS = process.env.SHOTS;
const b = await chromium.launch(process.env.FZ_CHROME ? { executablePath: process.env.FZ_CHROME } : {});
const page = await b.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: SHOTS ? 2 : 1 });
const errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => m.type() === 'error' && errors.push(m.text()));
page.on('dialog', d => d.accept()); await page.addInitScript(() => { window.FZ_AUTOASK = true; });
const must = (c, m) => { if (!c) { console.error('FAIL:', m); process.exit(1); } };
const W = ms => page.waitForTimeout(ms);
const shot = async n => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/calc-${n}.png` }); };
const res = () => page.textContent('.fc-res').then(s => s.replace(/ /g, ' '));
const key = async k => page.click(`.fc-k[data-fc="${k}"]`);

await page.goto(BASE, { waitUntil: 'networkidle' });
await page.fill('#np-fio', 'Счётов Пётр Петрович'); await page.fill('#np-group', '103'); await page.fill('#np-pw', '1234'); await page.fill('#np-pw2', '1234');
await page.check('#np-eula'); await page.click('[data-d="register"]'); await W(400); await page.keyboard.press('Escape'); await W(300);
await page.evaluate(() => setTheme('dark')); await W(200);
await page.click('[data-d="page"][data-v="tasks"]'); await W(500);
await page.click('[data-tk="open"][data-v="f1"]'); await W(700);
const sheet0 = await page.evaluate(() => JSON.stringify(tkWork(TK)));

// 1. кнопка открывает окно, фокус в строке ввода
await page.click('[data-calc]'); await W(250);
must(await page.isVisible('#fz-calc'), 'окно калькулятора не открылось');
must(await page.evaluate(() => document.activeElement === document.querySelector('.fc-in')), 'фокус не в строке калькулятора');
const bg = await page.$eval('#fz-calc', e => getComputedStyle(e).backgroundImage);
must(/body-(dark|light)\.webp/.test(bg), 'нет текстуры корпуса: ' + bg);
const img = await page.evaluate(u => new Promise(r => { const i = new Image(); i.onload = () => r(i.naturalWidth); i.onerror = () => r(0); i.src = u; }), bg.match(/url\("?([^")]+)/)[1]);
must(img > 0, 'текстура корпуса не загрузилась');

// 2. набор с клавиатуры: * / - превращаются в × ÷ −, Enter считает, запятая
await page.keyboard.type('9.81*2.5^2/2'); must(await page.inputValue('.fc-in') === '9,81×2,5^2÷2', 'замена знаков: ' + await page.inputValue('.fc-in'));
await page.keyboard.press('Enter'); must(await res() === '30,65625', 'g t²/2: ' + await res());
// после «=» знак действия продолжает от ответа
await page.keyboard.type('*2'); must(await page.inputValue('.fc-in') === 'ANS×2', 'продолжение от ответа: ' + await page.inputValue('.fc-in'));
await page.keyboard.press('Enter'); must(await res() === '61,3125', 'ANS×2: ' + await res());
// цифра после «=» начинает заново
await page.keyboard.type('6.63e-34*3e8/500e-9'); await page.keyboard.press('Enter'); must(await res() === '3,978·10⁻¹⁹', 'энергия фотона: ' + await res());
await shot('dark');

// 3. мышью: sin 30 в градусах, переключение на радианы, ×10ˣ, √, x², ⌫, C
await key('C'); for (const k of ['sin', '3', '0', ')', '=']) await key(k); must(await res() === '0,5', 'sin30° мышью: ' + await res());
await key('deg'); must((await page.textContent('.fc-mode')) === 'РАД' && await res() !== '0,5', 'радианы: пересчёт не выполнен');
await key('deg'); must(await res() === '0,5', 'обратно в градусы: ' + await res());
await key('C'); for (const k of ['1', ',', '5', 'exp', '−', '3', '×', '2', '=']) await key(k); must(await res() === '0,003', '1,5·10^−3×2: ' + await res());
await key('C'); for (const k of ['√', '1', '6', ')', '+', '3', 'x²', '=']) await key(k); must(await res() === '13', '√16+3²: ' + await res());
await key('C'); for (const k of ['1', '2', '3', '⌫', '=']) await key(k); must(await res() === '12', '⌫: ' + await res());
must(await page.inputValue('.fc-in') === '' && (await page.textContent('.fc-prev')) === '12 =', 'после «=» выражение вверху');
await key('1/x'); await key('='); must(await res() === '0,08333333333', '1/x: ' + await res());
await key('C'); for (const k of ['5', '±', '=']) await key(k); must(await res() === '−5', '±: ' + await res());

// 4. ошибки понятным языком, окно не ломается
await key('C'); await page.keyboard.type('1/0'); await page.keyboard.press('Enter');
must(await page.$eval('.fc-res', e => e.classList.contains('err')) && (await res()).includes('ноль'), 'деление на ноль: ' + await res());
await key('C'); await page.keyboard.type('2+'); await page.keyboard.press('Enter'); must((await res()).includes('не закончено'), 'незаконченное: ' + await res());
await key('C'); await page.keyboard.type('tg90'); await page.keyboard.press('Enter'); must((await res()).includes('не определён'), 'tg90: ' + await res());
await shot('error');

// 5. история стрелкой вверх
await key('C'); await page.keyboard.press('ArrowUp'); must(await page.inputValue('.fc-in') === 'tg90', 'история: ' + await page.inputValue('.fc-in'));

// 6. перетаскивание за заголовок, положение запоминается
const r0 = await page.$eval('#fz-calc', e => e.getBoundingClientRect().toJSON());
await page.mouse.move(r0.x + 60, r0.y + 34); await page.mouse.down(); await page.mouse.move(r0.x - 300, r0.y - 200, { steps: 6 }); await page.mouse.up();
const r1 = await page.$eval('#fz-calc', e => e.getBoundingClientRect().toJSON());
must(Math.abs(r1.x - (r0.x - 360)) < 3 && Math.abs(r1.y - (r0.y - 234)) < 3, `перетаскивание: ${r0.x},${r0.y} → ${r1.x},${r1.y}`);
must(await page.evaluate(() => store.get('fz-calc').x) === r1.x, 'положение не сохранено');

// 7. в лист решения ничего не попало
must(await page.evaluate(() => JSON.stringify(tkWork(TK))) === sheet0, 'калькулятор изменил лист решения');

// 8. Esc закрывает, F2 открывает снова на том же месте
await page.focus('.fc-in'); await page.keyboard.press('Escape'); await W(100);
must(!(await page.isVisible('#fz-calc')), 'Esc не закрыл калькулятор');
must(await page.locator('.tk-sheet').count() === 1, 'Esc в калькуляторе увёл с экрана задачи');
await page.keyboard.press('F2'); await W(150); must(await page.isVisible('#fz-calc'), 'F2 не открыл калькулятор');
const r2 = await page.$eval('#fz-calc', e => e.getBoundingClientRect().toJSON());
must(Math.abs(r2.x - r1.x) < 2 && Math.abs(r2.y - r1.y) < 2, 'место окна не сохранилось');
must(await page.$eval('[data-calc]', e => e.classList.contains('on')), 'кнопка не подсвечена');

// 9. калькулятор - общий инструмент правой капсулы: на списке задач он остаётся открытым
await page.click('.fz-tb [data-tk="back"]'); await W(300);
must(await page.isVisible('#fz-calc'), 'калькулятор пропал на списке задач');
await page.click('[data-tk="open"][data-v="f1"]'); await W(500);
must(await page.isVisible('#fz-calc'), 'калькулятор не вернулся на экран задачи');

// 10. светлая тема - светлый корпус
await page.evaluate(() => setTheme('light')); await W(300);
must(/body-light\.webp/.test(await page.$eval('#fz-calc', e => getComputedStyle(e).backgroundImage)), 'светлая тема: нет светлого корпуса');
await page.click('.fc-in'); await key('C'); await page.keyboard.type('1.38e-23*300'); await page.keyboard.press('Enter');
must(await res() === '4,14·10⁻²¹', 'kT: ' + await res());
await shot('light');

must(!errors.length, 'ошибки на странице:\n  ' + errors.join('\n  '));
console.log('e2e-calc: PASS');
await b.close();
