// «Помощник» для телефона: чат в браузере на экране телефона (собранная веб-часть на http://localhost:4190).
// Запуск: python3 lw3-desktop/build.py && python3 pomoshnik-android/build_web.py
//         python3 -m http.server 4190 --directory pomoshnik-android/web-dist/web &  node pomoshnik-android/tests/chat.mjs
import { chromium, devices } from 'playwright';
import os from 'node:os'; import path from 'node:path'; import fs from 'node:fs';
const URL = process.env.PM_URL || 'http://localhost:4190/index.html';
let bad = 0; const must = (c, m) => { if (!c) { bad++; console.error('FAIL:', m); } };
const b = await chromium.launch(process.env.FZ_CHROME ? { executablePath: process.env.FZ_CHROME } : {});
const ctx = await b.newContext({ ...devices['Pixel 7'] });
const p = await ctx.newPage(); const errs = [];
p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
await p.addInitScript(() => { window.PomoshnikNative = { canListen: () => true, listen: () => setTimeout(() => window.pmVoice('почему лёд скользкий'), 100) }; });
await p.goto(URL);
const last = () => p.evaluate(() => { const a = [...document.querySelectorAll('.m.a')].pop(); return a ? a.textContent : ''; });
const waitAns = n => p.waitForFunction(k => document.querySelectorAll('.m.a').length >= k && !document.querySelector('.typing'), n, { timeout: 60000 });
await waitAns(1);
must(/Здравия желаю/.test(await last()), 'приветствие');
must(await p.isVisible('#mic') && !(await p.isVisible('#send')), 'пустое поле - микрофон');
// задача по условию - решение «как в тетради»
await p.fill('#q', 'Тело массой 2 кг движется со скоростью 3 м/с. Найти кинетическую энергию.');
must(await p.isVisible('#send'), 'есть текст - «Отправить»');
await p.click('#send'); await waitAns(2);
must(await p.$('.nb') && /Ответ/.test(await last()) && /9/.test(await last()), 'решение задачи');
// вопрос голосом
await p.click('#mic'); await waitAns(3);
must(await p.$('.m.u .vtag') && /квазижидк|скольз/i.test(await last()), 'голосовой вопрос и ответ');
// быстрые кнопки
await p.click('#plus'); must(await p.isVisible('#tray'), 'кнопки открываются');
await p.click('[data-a=help]'); await waitAns(4);
must(!(await p.isVisible('#tray')), 'кнопки прячутся после действия');
await p.click('#plus'); await p.click('[data-a=task]');
must(/Дано/.test(await p.inputValue('#q')), 'шаблон задачи в поле');
await p.fill('#q', '');
// задача сборника «Практических занятий» - не решать за курсанта
const tk = await p.evaluate(() => { const k = TK_BANK.find(x => /\{/.test(x.text)); return k.text.replace(/\{[^}]*\}/g, '5'); });
await p.fill('#q', tk); await p.click('#send'); await waitAns(5);
must(!(await p.$$('.m.a')).pop() || !/Ответ:/.test(await last()) || /Практических занятий|тест/.test(await last()), 'задача сборника - без готового ответа');
// второй диалог, список, удаление
await p.click('.top [data-a=new]'); await waitAns(1);
await p.fill('#q', 'что такое импульс'); await p.click('#send'); await waitAns(2);
await p.click('.top [data-a=menu]');
must((await p.$$('.d')).length === 2, 'два диалога в меню');
await p.click('.d:not(.on) .d-t'); await p.waitForTimeout(200);
must(/Тело массой/.test(await p.textContent('#title')), 'переключение диалога');
await p.click('.top [data-a=menu]'); await p.click('.d.on .d-x'); await p.click('[data-m=yes]'); await p.waitForTimeout(200);
must((await p.$$('.d')).length === 1, 'удаление диалога');
const back = await p.evaluate(() => { document.body.classList.add('side-on'); return [pmBack(), document.body.classList.contains('side-on'), pmBack()]; });
must(back[0] === true && !back[1] && back[2] === false, '«Назад» закрывает меню, затем выход');
await p.reload(); await p.waitForTimeout(800);
must(/импульс/.test(await p.textContent('#title')), 'диалоги сохраняются');
// фото условия - Помощник читает текст и решает
const png = path.join(os.tmpdir(), 'pm-task.png');
fs.writeFileSync(png, Buffer.from(await p.evaluate(() => { const c = document.createElement('canvas'); c.width = 1000; c.height = 200; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 1000, 200); x.fillStyle = '#000'; x.font = '34px sans-serif';
  ['Автомобиль массой 1000 кг движется', 'со скоростью 20 м/с. Найдите', 'кинетическую энергию автомобиля.'].forEach((t, i) => x.fillText(t, 20, 60 + i * 55)); return c.toDataURL('image/png').split(',')[1]; }), 'base64'));
const n0 = (await p.$$('.m.a')).length;
await p.click('#plus'); const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.click('[data-a=gallery]')]);
await fc.setFiles(png); await p.waitForSelector('#att img'); await p.click('#send'); await waitAns(n0 + 1);
must(/Прочитал на картинке/.test(await last()) && await p.$('.wimg img'), 'картинка: чтение текста');
must(/Ответ/.test(await last()), 'картинка: решение задачи');
must(!(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)), 'без прокрутки вбок');
must(!errs.length, 'ошибки на странице: ' + errs.join(' | '));
await b.close();
console.log(bad ? `FAIL: ${bad}` : 'PASS: Помощник для телефона - диалоги, задачи, голос, картинки');
process.exit(bad ? 1 : 0);
