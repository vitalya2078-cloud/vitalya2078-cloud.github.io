// Помощник в программе: кнопка и Ctrl+Пробел, ответы с формулами, кнопки-подсказки, переход в конспект,
// разговор сохраняется, набор в чате не управляет работой, на экзамене и допуске молчит.
// Запуск: сервер на 127.0.0.1:4180 (lw3-desktop/dist); node lw3-desktop/tests/e2e-helper.mjs   (SHOTS=папка - снимки)
import { chromium } from 'playwright'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const BASE = process.env.BASE || 'http://127.0.0.1:4180/', SHOTS = process.env.SHOTS;
const b = await chromium.launch(process.env.FZ_CHROME ? { executablePath: process.env.FZ_CHROME } : {}); const page = await b.newPage({ viewport: { width: 1366, height: 768 } });
const errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => m.type() === 'error' && errors.push(m.text()));
const must = (c, m) => { if (!c) { console.error('FAIL:', m); process.exit(1); } };
const W = ms => page.waitForTimeout(ms);
const shot = async n => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/helper-${n}.png` }); };
const lastA = () => page.locator('.hp-m.a:not(.typing)').last().innerText();
const ask = async q => { if (process.env.DBG) console.log('ASK', q, await page.evaluate(() => (document.getElementById('hp') || {}).className)); const k = await page.locator('.hp-m.a:not(.typing)').count(); await page.fill('#hp-q', q); await page.keyboard.press('Enter'); await page.waitForFunction(k => document.querySelectorAll('.hp-m.a:not(.typing)').length > k, k); await W(80); return lastA(); };

await page.goto(BASE, { waitUntil: 'networkidle' });
must(await page.evaluate(() => !fzHas('helper') && typeof HP === 'undefined'), 'Помощник загружен при запуске, а должен - при первом открытии');
must(await page.locator('#hp-fab:visible, [data-hpbtn]:visible').count() === 0, 'кнопка Помощника на экране входа');
await page.fill('#np-fio', 'Проверкин Пётр Петрович'); await page.fill('#np-group', '103'); await page.fill('#np-pw', '1234'); await page.fill('#np-pw2', '1234');
await page.check('#np-eula'); await page.click('[data-d="register"]'); await W(400); await page.keyboard.press('Escape'); await W(400);
must(await page.locator('.fz-hpn').count() === 0 && await page.locator('#hp-fab:visible').count() === 1, 'кнопка Помощника должна быть отдельной (поверх интерфейса), а не в меню');
// 1. открытие по Ctrl+Пробел, приветствие с именем
await page.keyboard.press('Control+Space'); await page.waitForSelector('#hp.on'); await page.waitForSelector('.hp-m.a:not(.typing)');
must(/Пётр|Чем помочь|О чём поговорим|Спрашивайте|на связи/.test(await lastA()), 'нет приветствия');
must(await page.locator('#hp-fab:visible').count() === 0, 'угловая кнопка при открытом чате');
// 2. вопрос с опечаткой - ответ, формулы KaTeX, кнопки
let a = await ask('чё такое импульс'); must(/масс/.test(a), 'ответ про импульс: ' + a);
a = await ask('подробнее'); must(/вектор|dp/i.test(a), 'подробнее: ' + a);
must(await page.locator('.hp-m.a:not(.typing)').last().locator('.katex').count() >= 1, 'формулы не отрисованы KaTeX');
await shot('impulse');
a = await ask('закон всемирного тяготения'); a = await ask('а если расстояние увеличить вдвое?'); must(/уменьшится в 4 раза/.test(a), '«а если»: ' + a);
a = await ask('переведи 20 узлов в м/с'); must(/10,2\d* м\/с/.test(a), 'перевод: ' + a);
a = await ask('Тело падает с высоты 20 м. Найдите скорость в момент удара о землю.');
must(/полноценном чате/.test(a) && await page.locator('#hp [data-hp="tofull"]').count() >= 1 && await page.locator('#hp .hp-nb, #hp .nb').count() === 0, 'маленький чат решил задачу (должен предлагать полный чат): ' + a);
// кнопка-подсказка
a = await ask('второй закон ньютона'); const chips = page.locator('.hp-m.a:not(.typing)').last().locator('.hp-ch button'); must(await chips.count() >= 2, 'нет кнопок-подсказок');
const k0 = await page.locator('.hp-m.a:not(.typing)').count(); await chips.first().click(); await page.waitForFunction(k => document.querySelectorAll('.hp-m.a:not(.typing)').length > k, k0);
// 3. переход в конспект из ответа
a = await ask('что такое момент инерции'); await page.locator('.hp-m.a:not(.typing)').last().locator('[data-hp="note"]').first().click(); await W(500);
must(await page.evaluate(() => PAGE === 'notes' && NOTE === 't1'), 'ссылка не открыла конспект');
must(/Механика/.test(await page.locator('#hp-where').innerText()), 'Помощник не знает, где курсант: ' + await page.locator('#hp-where').innerText());
await shot('note');
// 3а. буква в формуле конспекта - карточка; выделенный текст - «Объяснить»
await page.keyboard.press('Escape'); await W(200);
await page.waitForSelector('.fz-note .katex:not(.tn .katex)');
const letter = page.locator('.fz-note .katex:not(.tn .katex) .mord.mathnormal', { hasText: /^[mvp]$/ }).first();
await letter.scrollIntoViewIfNeeded(); await W(500); { const lb = await letter.boundingBox(); await page.mouse.click(lb.x + lb.width / 2, lb.y + lb.height * 0.7); } await page.waitForSelector('#hp-card', { timeout: 4000 });
must(/масс|скорост|импульс/i.test(await page.locator('#hp-card').innerText()), 'карточка буквы: ' + await page.locator('#hp-card').innerText());
await shot('letter');
// буква с пояснением «здесь»: j в r = xi + yj + zk - орт, а не плотность тока
{ const lj = page.locator('.fz-note .katex:not(.tn .katex) .mord.mathnormal', { hasText: /^j$/ }).first(); await page.keyboard.press('Escape'); await lj.scrollIntoViewIfNeeded(); await W(300);
  const b = await lj.boundingBox(); await page.mouse.click(b.x + b.width / 2, b.y + b.height * 0.6); await page.waitForSelector('#hp-card', { timeout: 4000 });
  const tx = await page.locator('#hp-card').innerText(); must(/орт/i.test(tx) && /Здесь/.test(tx), 'карточка буквы j: ' + tx); await shot('letter-here'); }
await page.locator('#hp-card [data-hpq]').first().click(); await page.waitForSelector('#hp.on'); await page.waitForFunction(() => document.querySelectorAll('.hp-m.a:not(.typing)').length > 0);
await page.keyboard.press('Escape'); await W(200);
const para = page.locator('.fz-note p').nth(2); await para.scrollIntoViewIfNeeded();
const bb = await para.boundingBox(); await page.mouse.move(bb.x + 5, bb.y + 8); await page.mouse.down(); await page.mouse.move(bb.x + Math.min(260, bb.width - 5), bb.y + 8); await page.mouse.up(); await W(150);
must(await page.locator('#hp-sel:visible').count() === 1, 'нет кнопки «Объяснить» у выделения: ' + JSON.stringify(await page.evaluate(() => [String(getSelection()), !!document.getElementById('hp-sel'), document.getElementById('hp-sel') && document.getElementById('hp-sel').hidden, hpHints(), hpOn()])));
await shot('select');
let k1 = await page.locator('.hp-m.a:not(.typing)').count(); await page.click('#hp-sel'); await page.waitForFunction(k => document.querySelectorAll('.hp-m.a:not(.typing)').length > k, k1);
must(/Объясните: «/.test(await page.locator('.hp-m.u').last().innerText()), 'в чате не видно, что объясняем');
await page.keyboard.press('Escape'); await W(200);
// 3б. Ctrl+K: вопрос - первым пунктом «Спросить Помощника»
await page.keyboard.press('Control+KeyK'); await page.waitForSelector('#fz-sq'); await page.fill('#fz-sq', 'почему лёд плавает?'); await W(200);
must(/Спросить Помощника/.test(await page.locator('.fz-sri').first().innerText()), 'в поиске нет «Спросить Помощника» первым: ' + await page.locator('.fz-sri').first().innerText());
await shot('search');
k1 = await page.locator('.hp-m.a:not(.typing)').count(); await page.keyboard.press('Enter'); await page.waitForSelector('#hp.on'); await page.waitForFunction(k => document.querySelectorAll('.hp-m.a:not(.typing)').length > k, k1);
// 3в. план на сегодня
must(await page.locator('#hp.on').count() === 1, 'чат закрылся после поиска: ' + await page.evaluate(() => document.body.className + ' | ' + [...document.querySelectorAll('.hp-m')].slice(-2).map(x => x.innerText.slice(0, 60)).join(' / ')));
a = await ask('что мне сделать сегодня?'); must(/ЛР \d+/.test(a), 'план: ' + a);
await shot('plan');
await page.keyboard.press('Escape'); await W(200);
// 3г. подсказки по месту выключаются в профиле
await page.evaluate(() => { PAGE = 'profile'; PTAB = 'set'; SCREEN = 'labs'; render(); }); await page.waitForSelector('#pf-hp');
await page.uncheck('#pf-hp'); await W(100); must(await page.evaluate(() => !hpHints()), 'подсказки не выключились');
await page.evaluate(() => openNote('t1')); await page.waitForSelector('.fz-note .katex:not(.tn .katex)');
{ const l2 = page.locator('.fz-note .katex:not(.tn .katex) .mord.mathnormal').first(); await l2.scrollIntoViewIfNeeded(); const lb = await l2.boundingBox(); await page.mouse.click(lb.x + lb.width / 2, lb.y + lb.height * 0.7); } await W(500); must(await page.locator('#hp-card').count() === 0, 'карточка буквы при выключенных подсказках');
await page.evaluate(() => { PAGE = 'profile'; PTAB = 'set'; render(); }); await page.waitForSelector('#pf-hp'); await page.check('#pf-hp'); await W(100);
await page.keyboard.press('Control+Space'); await page.waitForSelector('#hp.on'); await W(200);
// 4. не по теме и как сдать работу
a = await ask('кто выиграл чемпионат по футболу'); must(/ничего нет|пока не знаю|не в курсе/.test(a), 'не по теме: ' + a);
a = await ask('как сдать работу'); must(/Сохранить файл для преподавателя/.test(a), 'как сдать работу: ' + a);
// 5. Esc закрывает, разговор сохраняется
await page.keyboard.press('Escape'); await W(300); must(await page.locator('#hp.on').count() === 0, 'Esc не закрыл чат');
const n = await page.locator('.hp-m').count(); await page.keyboard.press('Control+Space'); await W(300); must(await page.locator('.hp-m').count() === n, 'разговор пропал после закрытия');
// 5а. Помощник во весь экран: тот же разговор, решение задачи «как в тетради», картинка → текст → решение, диалоги
await page.click('[data-hp="full"]'); await page.waitForSelector('.hpx .hp-log .hp-m'); await W(500);
must(await page.locator('#hp.on').count() === 0 && await page.locator('#hp-fab:visible').count() === 0, 'экран Помощника: боковой чат не закрылся или видна лишняя кнопка');
must(await page.locator('.hpx .hp-m').count() === n, 'на весь экран - другой разговор');
const askX = async q => { const k = await page.locator('.hpx .hp-m.a:not(.typing)').count(); await page.fill('.hpx .hp-q', q); await page.keyboard.press('Enter'); await page.waitForFunction(k => document.querySelectorAll('.hpx .hp-m.a:not(.typing)').length > k, k, { timeout: 60000 }); await W(300); return page.locator('.hpx .hp-m.a:not(.typing)').last(); };
let m = await askX('Тело массой 200 г движется с ускорением 3 м/с². Найдите силу, действующую на тело.');
must(await m.locator('.hp-nb').count() === 1 && /Дано/.test(await m.innerText()) && /Ответ/.test(await m.innerText()), 'нет записи решения');
must(/F\s*=\s*0,6\s*Н/.test((await m.locator('.hp-nba').innerText()).replace(/\s+/g, ' ')), 'ответ задачи: ' + await m.locator('.hp-nba').innerText());
must(await m.locator('.hp-nb .katex').count() > 4 && await m.locator('.katex-error').count() === 0, 'формулы решения не отрисованы');
await shot('solve');
// задача из «Практических занятий» - только ход решения, без чисел
m = await askX('Вода течёт по трубе диаметром 4 см со скоростью 2 м/с. Затем труба сужается до диаметра 2 см. Определите скорость воды в узкой части и объёмный расход.');
must(/Практических занятий/.test(await m.innerText()) && await m.locator('.hp-nb').count() === 0, 'задача курса решена за курсанта');
// вопрос из тестов (с другими словами вокруг) - тоже не решает
{ const q1 = await page.evaluate(() => bankLoad().then(B => B.q.find(q => q.id === '1.14').t));
  m = await askX('Помогите решить: ' + q1); must(/вопрос из тестов/.test(await m.innerText()) && await m.locator('.hp-nb').count() === 0, 'вопрос теста решён за курсанта: ' + await m.innerText()); }
// картинка с условием: «Прикрепить файл» → чтение текста → решение
const img = path.join(path.dirname(fileURLToPath(import.meta.url)), 'data', 'task-gas.jpg');
await page.setInputFiles('#hpx-file', img); await page.waitForSelector('#hpx-att:not([hidden]) img');
{ const k = await page.locator('.hpx .hp-m.a:not(.typing)').count(); await page.click('.hpx .hp-send');
  await page.waitForFunction(k => document.querySelectorAll('.hpx .hp-m.a:not(.typing)').length > k, k, { timeout: 90000 }); await W(300); }
m = page.locator('.hpx .hp-m.a:not(.typing)').last();
must(await page.locator('.hpx .hp-m.u img.hp-img').count() === 1, 'картинка не показана в разговоре');
must(/Прочитал на картинке/.test(await m.innerText()) && await m.locator('.hp-nb').count() === 1, 'картинка: текст не прочитан или задача не решена: ' + (await m.innerText()).slice(0, 300));
must(/1,33/.test(await m.locator('.hp-nba').innerText()), 'картинка: ответ ' + await m.locator('.hp-nba').innerText());
await shot('ocr');
// диалоги: новый, вернуться к прежнему, удалить
const d0 = await page.locator('.hpx-d').count();
await page.click('[data-hp="new"]'); await W(400);
must(await page.locator('.hpx-d').count() === d0 + 1 && await page.locator('.hpx .hp-m.u').count() === 0, 'новый диалог не начался');
await page.locator('[data-hp="pick"]').first().click(); await W(400);
must(await page.locator('.hpx .hp-m.u').count() >= 3 && await page.locator('.hpx .hp-noimg').count() === 1, 'прежний диалог не открылся (или картинка не заменена отметкой)');
must(await page.locator('.hpx-d').count() === d0, 'после возврата к диалогу лишняя строка в списке');
await page.click('[data-hp="new"]'); await W(300); await page.locator('.hpx-d:not(.on) [data-hp="del"]').first().click(); await W(300);
must(await page.locator('.hpx-d').count() === d0, 'диалог не удалился');
await page.click('[data-d="page"][data-v="main"]'); await W(300);
// 5б. пока открыта задача - Помощник во весь экран недоступен, в боковом чате задачи не решает
await page.evaluate(() => fzChunk('work').then(() => { SCREEN = 'labs'; PAGE = 'tasks'; TK = TK_BANK[0].id; render(); })); await W(600);
await page.keyboard.press('Control+Space'); await page.waitForSelector('#hp.on'); await W(200);
must(!(await page.locator('#hp [data-hp="full"]').isVisible()), 'в задаче доступна кнопка «во весь экран»');
a = await ask('Тело массой 200 г движется с ускорением 3 м/с². Найдите силу, действующую на тело.');
must(await page.locator('#hp .hp-m.a:not(.typing)').last().locator('.hp-nb').count() === 0 && /Сейчас идёт решение/.test(a), 'в задаче боковой чат решил задачу: ' + a);
await shot('task-lock');
await page.evaluate(() => hpGo('page:helper')); await W(300); must(await page.locator('.hpx').count() === 0, 'из задачи открылся Помощник во весь экран');
await page.keyboard.press('Escape'); await W(200);
await page.click('[data-d="page"][data-v="main"]'); await W(300);
// 6. набор в чате не управляет работой: в ЛР 1 клавиши работы не срабатывают из поля чата
await page.click('[data-d="page"][data-v="labs"]'); await W(300); await page.evaluate(() => openLab(1)); await W(500);
const st0 = await page.evaluate(() => { const L = curLab(), S = L.S(); return S.step; });
await page.keyboard.press('Control+Space'); await W(300); must(/ЛР 1/.test(await page.locator('#hp-where').innerText()) || /молчу/.test(await page.locator('#hp-where').innerText()), 'в работе нет места: ' + await page.locator('#hp-where').innerText());
// на допуске молчит
a = await ask('что такое импульс'); must(/не подсказываю|молчу/.test(a), 'на допуске должен молчать: ' + a);
must(await page.evaluate(() => { const L = curLab(), S = L.S(); return S.step; }) === st0, 'Enter в чате переключил шаг работы');
await page.keyboard.press('Escape'); await W(200);
// 6б. «Почему так?» в самопроверке: верный ответ и разбор из банка; вопрос, который курсант не решал, не разбирает
await page.evaluate(() => { SCREEN = 'labs'; PAGE = 'tests'; render(); }); await page.waitForSelector('.fz-topic');
await page.click('[data-fz="self"][data-v="1"]'); await W(400);
{ const q = await page.evaluate(() => { const q = tCur(); return { id: q.id, a: q.a, w: TQ.opts[q.id].find(o => o !== q.a) }; });
  await page.evaluate(w => { const b = [...document.querySelectorAll('[data-fz="ans"]')].find(x => x.dataset.v === w); b.click(); }, q.w); await W(300);
  const k = await page.locator('.hp-m.a:not(.typing)').count(); await page.click('.fz-hpask'); await page.waitForFunction(k => document.querySelectorAll('.hp-m.a:not(.typing)').length > k, k, { timeout: 8000 }); await W(200);
  a = await page.locator('.hp-m.a:not(.typing)').last().innerText();
  must(a.includes('Верный ответ') && a.includes(q.a.slice(0, 20)) && /Почему так|Идея/.test(a) && a.includes('Вы выбрали'), '«Почему так?» в самопроверке не объясняет ответ: ' + a.slice(0, 300));
  const other = await page.evaluate(id => BANK.q.find(x => x.id.startsWith('2.') && x.id !== id).id, q.id);
  a = await ask('#q ' + other); must(/ещё не решали/.test(a) && !a.includes('Верный ответ'), 'Помощник разобрал вопрос, на который курсант не отвечал: ' + a.slice(0, 200)); }
await page.keyboard.press('Escape'); await W(150); await page.click('[data-fz="quit"]'); await W(300);
// 6в. ЛР по шагам: «что делать дальше?» на шаге работы - этот шаг, задание опыта и подсказка с экрана
await page.evaluate(async () => { SCREEN = 'labs'; openLab(4); await new Promise(r => setTimeout(r, 400)); const L = curLab(), S = L.S(); S.step = 2; S.max = Math.max(S.max || 0, 2); L.save(); render(); });
await W(400); await page.keyboard.press('Control+Space'); await W(300);
a = await ask('что делать дальше?'); must(/ЛР 4, шаг «Cэ»/.test(a) && /Задание опыта/.test(a) && /Сейчас/.test(a) && /интегратор/.test(a), 'шаг ЛР не разобран: ' + a.slice(0, 300));
await page.keyboard.press('Escape'); await W(150);
// 6г. задача: разбор условия (дано, найти, СИ) без законов и формул - они в платных подсказках листа
await page.evaluate(async () => { await fzChunk('work'); SCREEN = 'labs'; PAGE = 'tasks'; TK = 'q1'; render(); }); await W(500);
await page.keyboard.press('Control+Space'); await W(300);
a = await ask('с чего начать?'); must(/Фотоэффект/.test(a) && /Дано:/.test(a) && /Найти:/.test(a) && /эВ → Дж/.test(a) && !/Эйнштейн|hν|h\s*ν/.test(a), 'разбор условия задачи: ' + a.slice(0, 400));
await page.keyboard.press('Escape'); await W(150);
await page.evaluate(() => { TK = ''; PAGE = 'main'; render(); }); await W(200);
// 6д. тренажёр РБМК: ситуации «что делать, если…» - не личный план
await page.keyboard.press('Control+Space'); await W(300);
a = await ask('что делать если мощность растёт'); must(/период/.test(a) && /стержни/.test(a), 'РБМК: мощность растёт - ' + a.slice(0, 200));
a = await ask('как пройти смену 4'); must(/ПЭН/.test(a), 'РБМК: смена 4 - ' + a.slice(0, 200));
await page.keyboard.press('Escape'); await W(150);
// 7. на экзамене молчит
await page.evaluate(() => { window.FZ_AUTOASK = true; SCREEN = 'labs'; PAGE = 'tests'; render(); }); await page.waitForSelector('.fz-topic');
await page.click('[data-fz="exam"][data-v="1"]'); await page.waitForSelector('#fz-timer');
await page.keyboard.press('Control+Space'); await W(300); a = await ask('какой тут ответ?'); must(/не подсказываю|молчу/.test(a), 'на экзамене должен молчать: ' + a);
await shot('exam');
must(!errors.length, 'ошибки на странице: ' + errors.join(' | '));
console.log('PASS: Помощник в программе - загрузка по требованию, Ctrl+Пробел, ответы с формулами, «а если», перевод единиц, кнопки-подсказки, переход в конспект, место курсанта, буква в формуле, «Объяснить», Ctrl+K, план, выключение подсказок, разговор сохраняется, молчит на допуске и экзамене');
await b.close();
