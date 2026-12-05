// Помощник в программе: кнопка и Ctrl+Пробел, ответы с формулами, кнопки-подсказки, переход в конспект,
// разговор сохраняется, набор в чате не управляет работой, на экзамене и допуске молчит.
// Запуск: сервер на 127.0.0.1:4180 (lw3-desktop/dist); node lw3-desktop/tests/e2e-helper.mjs   (SHOTS=папка - снимки)
import { chromium } from 'playwright';
const BASE = process.env.BASE || 'http://127.0.0.1:4180/', SHOTS = process.env.SHOTS;
const b = await chromium.launch(process.env.FZ_CHROME ? { executablePath: process.env.FZ_CHROME } : {}); const page = await b.newPage({ viewport: { width: 1366, height: 768 } });
const errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => m.type() === 'error' && errors.push(m.text()));
const must = (c, m) => { if (!c) { console.error('FAIL:', m); process.exit(1); } };
const W = ms => page.waitForTimeout(ms);
const shot = async n => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/helper-${n}.png` }); };
const lastA = () => page.locator('.hp-m.a').last().innerText();
const ask = async q => { if (process.env.DBG) console.log('ASK', q, await page.evaluate(() => (document.getElementById('hp') || {}).className)); const k = await page.locator('.hp-m.a').count(); await page.fill('#hp-q', q); await page.keyboard.press('Enter'); await page.waitForFunction(k => document.querySelectorAll('.hp-m.a').length > k, k); await W(80); return lastA(); };

await page.goto(BASE, { waitUntil: 'networkidle' });
must(await page.evaluate(() => !fzHas('helper') && typeof HP === 'undefined'), 'Помощник загружен при запуске, а должен - при первом открытии');
must(await page.locator('#hp-fab:visible, [data-hpbtn]:visible').count() === 0, 'кнопка Помощника на экране входа');
await page.fill('#np-fio', 'Проверкин Пётр Петрович'); await page.fill('#np-group', '103'); await page.fill('#np-pw', '1234'); await page.fill('#np-pw2', '1234');
await page.check('#np-eula'); await page.click('[data-d="register"]'); await W(400); await page.keyboard.press('Escape'); await W(400);
must(await page.locator('[data-hpbtn]:visible').count() === 1 && await page.locator('#hp-fab:visible').count() === 0, 'нет кнопки Помощника в меню (или лишняя угловая)');
// 1. открытие по Ctrl+Пробел, приветствие с именем
await page.keyboard.press('Control+Space'); await page.waitForSelector('#hp.on'); await page.waitForSelector('.hp-m.a');
must(/Пётр|Чем помочь|О чём поговорим|Спрашивайте|на связи/.test(await lastA()), 'нет приветствия');
must(await page.locator('#hp-fab:visible').count() === 0 && await page.locator('[data-hpbtn].on').count() === 1, 'кнопка Помощника не отмечена при открытом чате');
// 2. вопрос с опечаткой - ответ, формулы KaTeX, кнопки
let a = await ask('чё такое импульс'); must(/масс/.test(a), 'ответ про импульс: ' + a);
a = await ask('подробнее'); must(/вектор|dp/i.test(a), 'подробнее: ' + a);
must(await page.locator('.hp-m.a').last().locator('.katex').count() >= 1, 'формулы не отрисованы KaTeX');
await shot('impulse');
a = await ask('закон всемирного тяготения'); a = await ask('а если расстояние увеличить вдвое?'); must(/уменьшится в 4 раза/.test(a), '«а если»: ' + a);
a = await ask('переведи 20 узлов в м/с'); must(/10,2\d* м\/с/.test(a), 'перевод: ' + a);
// кнопка-подсказка
a = await ask('второй закон ньютона'); const chips = page.locator('.hp-m.a').last().locator('.hp-ch button'); must(await chips.count() >= 2, 'нет кнопок-подсказок');
const k0 = await page.locator('.hp-m.a').count(); await chips.first().click(); await page.waitForFunction(k => document.querySelectorAll('.hp-m.a').length > k, k0);
// 3. переход в конспект из ответа
a = await ask('что такое момент инерции'); await page.locator('.hp-m.a').last().locator('[data-hp="note"]').first().click(); await W(500);
must(await page.evaluate(() => PAGE === 'notes' && NOTE === 't1'), 'ссылка не открыла конспект');
must(/Механика/.test(await page.locator('#hp-where').innerText()), 'Помощник не знает, где курсант: ' + await page.locator('#hp-where').innerText());
await shot('note');
// 3а. буква в формуле конспекта - карточка; выделенный текст - «Объяснить»
await page.keyboard.press('Escape'); await W(200);
await page.waitForSelector('.fz-note .katex');
const letter = page.locator('.fz-note .katex .mord.mathnormal', { hasText: /^[mvp]$/ }).first();
await letter.scrollIntoViewIfNeeded(); await W(500); { const lb = await letter.boundingBox(); await page.mouse.click(lb.x + lb.width / 2, lb.y + lb.height * 0.7); } await page.waitForSelector('#hp-card', { timeout: 4000 });
must(/масс|скорост|импульс/i.test(await page.locator('#hp-card').innerText()), 'карточка буквы: ' + await page.locator('#hp-card').innerText());
await shot('letter');
await page.locator('#hp-card [data-hpq]').first().click(); await page.waitForSelector('#hp.on'); await page.waitForFunction(() => document.querySelectorAll('.hp-m.a').length > 0);
await page.keyboard.press('Escape'); await W(200);
const para = page.locator('.fz-note p').nth(2); await para.scrollIntoViewIfNeeded();
const bb = await para.boundingBox(); await page.mouse.move(bb.x + 5, bb.y + 8); await page.mouse.down(); await page.mouse.move(bb.x + Math.min(260, bb.width - 5), bb.y + 8); await page.mouse.up(); await W(150);
must(await page.locator('#hp-sel:visible').count() === 1, 'нет кнопки «Объяснить» у выделения: ' + JSON.stringify(await page.evaluate(() => [String(getSelection()), !!document.getElementById('hp-sel'), document.getElementById('hp-sel') && document.getElementById('hp-sel').hidden, hpHints(), hpOn()])));
await shot('select');
let k1 = await page.locator('.hp-m.a').count(); await page.click('#hp-sel'); await page.waitForFunction(k => document.querySelectorAll('.hp-m.a').length > k, k1);
must(/Объясните: «/.test(await page.locator('.hp-m.u').last().innerText()), 'в чате не видно, что объясняем');
await page.keyboard.press('Escape'); await W(200);
// 3б. Ctrl+K: вопрос - первым пунктом «Спросить Помощника»
await page.keyboard.press('Control+KeyK'); await page.waitForSelector('#fz-sq'); await page.fill('#fz-sq', 'почему лёд плавает?'); await W(200);
must(/Спросить Помощника/.test(await page.locator('.fz-sri').first().innerText()), 'в поиске нет «Спросить Помощника» первым: ' + await page.locator('.fz-sri').first().innerText());
await shot('search');
k1 = await page.locator('.hp-m.a').count(); await page.keyboard.press('Enter'); await page.waitForSelector('#hp.on'); await page.waitForFunction(k => document.querySelectorAll('.hp-m.a').length > k, k1);
// 3в. план на сегодня
must(await page.locator('#hp.on').count() === 1, 'чат закрылся после поиска: ' + await page.evaluate(() => document.body.className + ' | ' + [...document.querySelectorAll('.hp-m')].slice(-2).map(x => x.innerText.slice(0, 60)).join(' / ')));
a = await ask('что мне сделать сегодня?'); must(/ЛР \d+/.test(a), 'план: ' + a);
await shot('plan');
await page.keyboard.press('Escape'); await W(200);
// 3г. подсказки по месту выключаются в профиле
await page.evaluate(() => { PAGE = 'profile'; PTAB = 'set'; SCREEN = 'labs'; render(); }); await page.waitForSelector('#pf-hp');
await page.uncheck('#pf-hp'); await W(100); must(await page.evaluate(() => !hpHints()), 'подсказки не выключились');
await page.evaluate(() => openNote('t1')); await page.waitForSelector('.fz-note .katex');
{ const l2 = page.locator('.fz-note .katex .mord.mathnormal').first(); await l2.scrollIntoViewIfNeeded(); const lb = await l2.boundingBox(); await page.mouse.click(lb.x + lb.width / 2, lb.y + lb.height * 0.7); } await W(500); must(await page.locator('#hp-card').count() === 0, 'карточка буквы при выключенных подсказках');
await page.evaluate(() => { PAGE = 'profile'; PTAB = 'set'; render(); }); await page.waitForSelector('#pf-hp'); await page.check('#pf-hp'); await W(100);
await page.keyboard.press('Control+Space'); await page.waitForSelector('#hp.on'); await W(200);
// 4. не по теме и как сдать работу
a = await ask('кто выиграл чемпионат по футболу'); must(/конспекту|не моя тема|по физике|в физике/.test(a), 'не по теме: ' + a);
a = await ask('как сдать работу'); must(/Сохранить файл для преподавателя/.test(a), 'как сдать работу: ' + a);
// 5. Esc закрывает, разговор сохраняется
await page.keyboard.press('Escape'); await W(300); must(await page.locator('#hp.on').count() === 0, 'Esc не закрыл чат');
const n = await page.locator('.hp-m').count(); await page.click('[data-hpbtn]'); await W(300); must(await page.locator('.hp-m').count() === n, 'разговор пропал после закрытия');
await page.keyboard.press('Escape'); await W(200);
// 6. набор в чате не управляет работой: в ЛР 1 клавиши работы не срабатывают из поля чата
await page.click('[data-d="page"][data-v="labs"]'); await W(300); await page.evaluate(() => openLab(1)); await W(500);
const st0 = await page.evaluate(() => { const L = curLab(), S = L.S(); return S.step; });
await page.keyboard.press('Control+Space'); await W(300); must(/ЛР 1/.test(await page.locator('#hp-where').innerText()) || /молчу/.test(await page.locator('#hp-where').innerText()), 'в работе нет места: ' + await page.locator('#hp-where').innerText());
// на допуске молчит
a = await ask('что такое импульс'); must(/не подсказываю|молчу/.test(a), 'на допуске должен молчать: ' + a);
must(await page.evaluate(() => { const L = curLab(), S = L.S(); return S.step; }) === st0, 'Enter в чате переключил шаг работы');
await page.keyboard.press('Escape'); await W(200);
// 7. на экзамене молчит
await page.evaluate(() => { window.FZ_AUTOASK = true; SCREEN = 'labs'; PAGE = 'tests'; render(); }); await page.waitForSelector('.fz-topic');
await page.click('[data-fz="exam"][data-v="1"]'); await page.waitForSelector('#fz-timer');
await page.keyboard.press('Control+Space'); await W(300); a = await ask('какой тут ответ?'); must(/не подсказываю|молчу/.test(a), 'на экзамене должен молчать: ' + a);
await shot('exam');
must(!errors.length, 'ошибки на странице: ' + errors.join(' | '));
console.log('PASS: Помощник в программе - загрузка по требованию, Ctrl+Пробел, ответы с формулами, «а если», перевод единиц, кнопки-подсказки, переход в конспект, место курсанта, буква в формуле, «Объяснить», Ctrl+K, план, выключение подсказок, разговор сохраняется, молчит на допуске и экзамене');
await b.close();
