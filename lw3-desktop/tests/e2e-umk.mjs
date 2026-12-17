import { chromium } from 'playwright';
import fs from 'fs';
// кабинет в виде «Ядро»: разделы собраны в группы - сначала открыть группу, потом раздел
const tnav = async (p, v) => { const s = `.fz-nav [data-t="tlab"][data-v="${v}"]`; if (!(await p.isVisible(s))) { const g = await p.evaluate(v => typeof tNavGrp === 'function' ? tNavGrp(v) : '', v); if (g) { await p.click(`.fz-nav [data-t="tgrp"][data-v="${g}"]`); await p.waitForTimeout(200); } } if (await p.isVisible(s)) await p.click(s); };
// «Физпрактикум» 2.17: УМК дисциплины в кабинете преподавателя - данные для титульных листов, пять документов
// (методички к ЛР, вопросы к экзамену с правкой, билеты, рекомендации преподавателю, глоссарий), Word (.docx), печать;
// экраны без прокрутки страницы на 1366×768
const O = process.env.O, OUT = process.env.UMK_OUT || '';
const ok = (c, m) => { if (!c) { console.error('FAIL:', m); process.exit(1); } };
const b = await chromium.launch(process.env.FZ_CHROME ? { executablePath: process.env.FZ_CHROME } : {});
const page = await b.newPage({ viewport: { width: 1366, height: 768 }, acceptDownloads: true });
const errors = []; page.on('pageerror', e => { errors.push(e.message); console.log('PERR', e.stack); }); const W = ms => page.waitForTimeout(ms);
const shot = async n => { if (!O) return; await W(300); await page.screenshot({ path: `${O}/umk-${n}.png` }); };
const noScroll = () => page.evaluate(() => ui.main.scrollHeight <= ui.main.clientHeight + 2);
await page.goto('http://127.0.0.1:4180/', { waitUntil: 'networkidle' });
await page.click('[data-d="teacher"]'); await page.fill('#tp', 'test-teacher'); await page.click('[data-t="unlock"]'); await page.waitForFunction(() => SCREEN === 'teacher'); await W(400); await page.keyboard.press('Escape');
await tnav(page, 'umk'); await page.waitForSelector('.uk-docs'); await W(300);
ok(await page.locator('.uk-doc').count() === 11, 'не одиннадцать документов УМК');
ok(await noScroll(), 'список документов УМК не помещается на 1366×768'); await shot('list');
// данные вуза сохраняются сами и попадают на титульный лист
await page.fill('[data-uk="vuz"]', 'Тестовое высшее военно-морское училище'); await page.fill('[data-uk="city"]', 'Севастополь'); await page.fill('[data-uk="author"]', 'капитан 3 ранга Иванов И. И.');
ok(await page.evaluate(() => ukData().vuz) === 'Тестовое высшее военно-морское училище', 'данные вуза не сохранились');
await page.evaluate(() => { const o = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { window.__ukLastName = this.download; return o.call(this); }; });
const open = async k => { await page.click(`[data-t="uk-open"][data-v="${k}"]`); await page.waitForSelector('.uk-paper, #uk-qta'); await W(900); };
const back = async () => { await page.click('[data-t="uk-back"]'); await page.waitForSelector('.uk-docs'); };
const dl = async (k, name) => {
  const [d] = await Promise.all([page.waitForEvent('download'), page.click(`[data-t="uk-word"][data-v="${k}"]`)]);
  // безголовый Chromium отдаёт русские имена скачиваний как «download» - имя берём у ссылки
  const fn = await page.evaluate(() => window.__ukLastName || ''); ok(fn.endsWith('.docx'), 'Word: не .docx — ' + fn);
  const p = await d.path(), buf = fs.readFileSync(p); ok(buf[0] === 0x50 && buf[1] === 0x4b && buf.length > 3000, 'Word: файл не zip или пустой');
  if (OUT) fs.copyFileSync(p, `${OUT}/${name}.docx`); return buf.length;
};
// 1. методички к ЛР
await open('labs'); await shot('labs');
ok(await noScroll(), 'просмотр методичек выходит за экран 1366×768');
ok(await page.locator('.uk-paper h1').count() === 16, 'в методичках не 14 работ + введение + литература: ' + await page.locator('.uk-paper h1').count());
ok(/Тестовое высшее военно-морское училище/.test(await page.locator('.uk-paper').textContent()), 'наименование вуза не на титульном листе');
ok(/Вопросы к допуску/.test(await page.locator('.uk-paper').textContent()) && /Контрольные вопросы к защите/.test(await page.locator('.uk-paper').textContent()), 'нет вопросов допуска и защиты');
ok(await page.locator('.uk-paper .katex').count() > 300, 'формулы методичек не нарисованы');
ok(!/ - /.test(await page.locator('.uk-paper').textContent()), 'в документе остался дефис вместо тире между словами');
await page.click('[data-t="uk-lab"][data-v="3"]'); await W(700);
ok(await page.locator('.uk-paper h1').count() === 2 && /показателя адиабаты/i.test(await page.locator('.uk-paper h1').first().textContent()), 'методичка одной ЛР 3 не открылась');
const s1 = await dl('labs', 'labs3');
await page.click('[data-t="uk-lab"][data-v="0"]'); await W(700); const sAll = await dl('labs', 'labs');
ok(sAll > s1 * 5, 'файл всех работ не больше файла одной работы');
// печать: документ уходит в #printroot с формулами
await page.evaluate(() => { window.print = () => { window.__printed = (window.__printed || 0) + 1; }; });
await page.click('[data-t="uk-print"]'); await W(1500);
ok(await page.evaluate(() => window.__printed) === 1 && await page.locator('#printroot .uk-paper h1').count() === 16 && await page.locator('#printroot .katex').count() > 300, 'печать: документ не попал в #printroot');
await page.evaluate(() => { document.querySelector('#printroot').innerHTML = ''; });
await back();
// 2. вопросы к экзамену: перечень и правка
await open('exq'); await shot('exq');
const nq = await page.evaluate(() => ukDocExq().n); ok(nq >= 60 && nq <= 140, 'вопросов к экзамену странное число: ' + nq);
ok(await page.locator('.uk-paper h2').count() === 9, 'вопросы не разбиты по 9 темам');
await page.click('[data-t="uk-qedit"]'); await page.waitForSelector('#uk-qta'); ok(await noScroll(), 'правка перечня выходит за экран');
await page.evaluate(() => { const t = document.getElementById('uk-qta'); t.value = t.value + '\nКорабельный гирокомпас: принцип действия.'; });
await page.click('[data-t="uk-qsave"]'); await W(600);
ok(await page.evaluate(() => ukDocExq().n) === nq + 1 && /гирокомпас: принцип/.test(await page.locator('.uk-paper').textContent()), 'правка перечня не сохранилась');
await dl('exq', 'exq'); await back();
// 3. билеты
await open('tickets'); await shot('tickets');
ok(await page.locator('.uk-paper p.b, .uk-paper p:has(b)').filter({ hasText: 'ЭКЗАМЕНАЦИОННЫЙ БИЛЕТ №' }).count() === 25, 'не 25 билетов');
const T = await page.evaluate(() => ukTickets());
ok(T.every(t => t.q.length === 2 && t.q[0].si !== t.q[1].si), 'в билете вопросы из одной темы или не по два');
ok(T.every(t => t.task && t.task.length > 30 && !/\{\w+\}/.test(t.task)), 'в билете нет задачи или в условии остались метки');
await page.fill('[data-uk-t="nT"]', '10'); await page.dispatchEvent('[data-uk-t="nT"]', 'change'); await W(700);
await page.evaluate(() => { const s = document.querySelector('[data-uk-t="nQ"]'); s.value = '3'; s.dispatchEvent(new Event('change', { bubbles: true })); }); await W(700);
const T2 = await page.evaluate(() => ukTickets()); ok(T2.length === 10 && T2.every(t => t.q.length === 3), 'настройки билетов не применились');
const first = T2[0].q.map(x => x.q).join('|'); await page.click('[data-t="uk-shuffle"]'); await W(600);
ok((await page.evaluate(() => ukTickets()))[0].q.map(x => x.q).join('|') !== first, '«Другой набор» не меняет билеты');
await dl('tickets', 'tickets'); await back();
// 4. методические рекомендации
await open('metod'); await shot('metod');
ok(await page.locator('.uk-paper h2').count() >= 10 && /Лабораторное занятие/.test(await page.locator('.uk-paper').textContent()) && await page.locator('.uk-paper table').count() >= 2, 'методические рекомендации неполные');
await dl('metod', 'metod'); await back();
// 5. глоссарий
await open('gloss'); await shot('gloss');
const ng = await page.evaluate(() => ukGloss().length); ok(ng > 250, 'в глоссарии мало понятий: ' + ng);
ok(!(await page.evaluate(() => ukGloss().some(e => /вселенн|галактик|комет/i.test(e.name)))), 'в глоссарии понятия не из курса');
await dl('gloss', 'gloss'); await back();
// тёмная тема: бумага документа остаётся белой
await page.click('[data-t="theme"]'); await open('metod');
ok(await page.evaluate(() => getComputedStyle(document.querySelector('.uk-paper')).backgroundColor) === 'rgb(255, 255, 255)', 'в тёмной теме бумага не белая'); await shot('dark');
ok(!errors.length, 'ошибки: ' + errors.join(' | ')); await b.close();
console.log(`PASS: УМК дисциплины - 10 документов, Word, печать, правка перечня (${nq} вопросов), билеты, глоссарий (${ng} понятий), экраны без прокрутки`);
