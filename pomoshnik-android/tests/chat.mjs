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
must(/телефоне/.test(await last()) && !/РБМК|сдать работу/i.test(await last()), '«Помощь» - про приложение, а не про программу на ПК');
must(await p.locator('.ma .mav').count() >= 3, 'чайка рядом с ответами, как у Помощника в программе');
must(await p.evaluate(() => getComputedStyle(document.querySelector('.top')).paddingTop) === '8px', 'без шторок - обычный отступ шапки');
await p.evaluate(() => document.documentElement.style.setProperty('--sat', '30px'));
must(await p.evaluate(() => getComputedStyle(document.querySelector('.top')).paddingTop) === '38px', 'шапка уходит под строку состояния');
await p.evaluate(() => document.documentElement.style.setProperty('--sat', '0px'));
await p.click('#plus'); await p.click('[data-a=fact]'); await waitAns(5);
{ const t = await last(); must(/^\S.*\?/.test(t) && t.length > 80 && /интересное/.test(await p.evaluate(() => [...document.querySelectorAll('.m.u')].pop().textContent)), '«Интересное» - рассказ с заголовком: ' + t.slice(0, 80)); }
const f1 = await last(); await p.click('.chips button[data-q="#fact"]'); await waitAns(6);
must((await last()) !== f1, '«Ещё интересное» - другой рассказ');
await p.click('#plus'); await p.click('[data-a=task]');
must(/Дано/.test(await p.inputValue('#q')), 'шаблон задачи в поле');
await p.fill('#q', '');
// задача сборника «Практических занятий» - не решать за курсанта
const tk = await p.evaluate(() => { const k = TK_BANK.find(x => /\{/.test(x.text)); return k.text.replace(/\{[^}]*\}/g, '5'); });
await p.fill('#q', tk); await p.click('#send'); await waitAns(7);
must(!(await p.$$('.m.a')).pop() || !/Ответ:/.test(await last()) || /Практических занятий|тест/.test(await last()), 'задача сборника - без готового ответа');
// второй диалог, список, удаление
await p.click('.top [data-a=menu]'); await p.click('.side-new'); await waitAns(1);
await p.fill('#q', 'что такое импульс'); await p.click('#send'); await waitAns(2);
await p.click('.top [data-a=menu]');
must((await p.$$('.d')).length === 2, 'два диалога в меню');
await p.click('.d:not(.on) .d-t'); await p.waitForTimeout(200);
must(/Тело массой/.test(await p.textContent('#title')), 'переключение диалога');
await p.click('.top [data-a=menu]'); await p.click('.d.on .d-x'); await p.click('[data-m=yes]'); await p.waitForTimeout(200);
must((await p.$$('.d')).length === 1, 'удаление диалога');
const back = await p.evaluate(() => { document.body.classList.add('side-on'); return [pmBack(), document.body.classList.contains('side-on'), pmBack()]; });
must(back[0] === true && !back[1] && back[2] === false, '«Назад» закрывает меню, затем выход');
// переименование: карандаш в шапке
await p.click('.top [data-a=rename]'); must(await p.isVisible('#rn'), 'окно переименования');
await p.fill('#rn', 'Импульс тела'); await p.click('#rnf .ok'); await p.waitForTimeout(200);
must((await p.textContent('#title')) === 'Импульс тела' && !(await p.isVisible('#modal')), 'диалог переименован');
await p.reload(); await p.waitForTimeout(800);
must((await p.textContent('#title')) === 'Импульс тела', 'диалоги и название сохраняются');
await p.click('.top [data-a=menu]'); await p.click('.d.on .d-r'); await p.fill('#rn', ''); await p.keyboard.press('Enter'); await p.waitForTimeout(200);
must(/импульс/.test(await p.textContent('#title')) && !(await p.isVisible('#modal')), 'пустое название - снова по первому вопросу');
// фото условия - Помощник читает текст и решает
const png = path.join(os.tmpdir(), 'pm-task.png');
fs.writeFileSync(png, Buffer.from(await p.evaluate(() => { const c = document.createElement('canvas'); c.width = 1000; c.height = 200; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 1000, 200); x.fillStyle = '#000'; x.font = '34px sans-serif';
  ['Автомобиль массой 1000 кг движется', 'со скоростью 20 м/с. Найдите', 'кинетическую энергию автомобиля.'].forEach((t, i) => x.fillText(t, 20, 60 + i * 55)); return c.toDataURL('image/png').split(',')[1]; }), 'base64'));
const n0 = (await p.$$('.m.a')).length;
await p.click('#plus'); const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.click('[data-a=gallery]')]);
await fc.setFiles(png); await p.waitForSelector('#att img'); await p.click('#send'); await waitAns(n0 + 1);
must(/Прочитал на картинке/.test(await last()) && await p.$('.wimg img'), 'картинка: чтение текста');
must(/Ответ/.test(await last()), 'картинка: решение задачи');
// фото листа контрольной: повёрнут на 90°, лежит на тёмном столе, несколько задач - Помощник спрашивает, какую разобрать
const sheet = path.join(os.tmpdir(), 'pm-sheet.png');
fs.writeFileSync(sheet, Buffer.from(await p.evaluate(() => {
  const c = document.createElement('canvas'); c.width = 1500; c.height = 2000; const x = c.getContext('2d'); x.fillStyle = '#6b4a30'; x.fillRect(0, 0, 1500, 2000);
  x.translate(1000, 400); x.rotate(Math.PI / 2); x.fillStyle = '#ecebe4'; x.fillRect(0, 0, 1300, 700); x.fillStyle = '#222'; x.font = '24px serif';
  ['Контрольная работа. Вариант 3', '1) Газ получил 4500 Дж теплоты и совершил работу 1200 Дж.', 'Определите изменение внутренней энергии.', '2) Давление газа равно 2,5·10^5 Па при температуре 390 К.', 'Определите концентрацию молекул.',
    '3) 0,55 моль идеального газа находятся при давлении 1,1·10^5 Па и температуре 300 К.', 'Какой объём занимает газ?'].forEach((t, i) => x.fillText(t, 30, 60 + i * 60));
  return c.toDataURL('image/png').split(',')[1]; }), 'base64'));
const n1 = (await p.$$('.m.a')).length;
await p.click('#plus'); const [fc2] = await Promise.all([p.waitForEvent('filechooser'), p.click('[data-a=gallery]')]);
await fc2.setFiles(sheet); await p.waitForSelector('#att img'); await p.click('#send'); await waitAns(n1 + 1);
must(/На листе 3 задачи/.test(await last()), 'лист из нескольких задач, повёрнутый: ' + (await last()).slice(0, 200));
const ch3 = await p.$$('.chips button'); if (ch3[2]) { await ch3[2].click(); await waitAns(n1 + 2); must(/Ответ/.test(await last()) && await p.evaluate(() => [...document.querySelectorAll('.m.a')].pop().innerHTML.includes('0{,}0125')), 'задача с листа решена'); }
must(!(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)), 'без прокрутки вбок');
must(!errs.length, 'ошибки на странице: ' + errs.join(' | '));
await b.close();
console.log(bad ? `FAIL: ${bad}` : 'PASS: Помощник для телефона - диалоги, задачи, голос, картинки');
process.exit(bad ? 1 : 0);
