import { chromium } from 'playwright';
import fs from 'fs';
// кабинет в виде «Ядро»: разделы собраны в группы - сначала открыть группу, потом раздел
const tnav = async (p, v) => { const s = `.fz-nav [data-t="tlab"][data-v="${v}"]`; if (!(await p.isVisible(s))) { const g = await p.evaluate(v => typeof tNavGrp === 'function' ? tNavGrp(v) : '', v); if (g) { await p.click(`.fz-nav [data-t="tgrp"][data-v="${g}"]`); await p.waitForTimeout(200); } } if (await p.isVisible(s)) await p.click(s); };
// «Физпрактикум» 2.21: УМК, часть 2 (п. 44, 45) - рабочая программа, фонд оценочных средств, тестовая часть билетов,
// методические указания к практическим занятиям по вариантам и образцы решений для преподавателя; Word, без прокрутки страницы
const O = process.env.O;
const ok = (c, m) => { if (!c) { console.error('FAIL:', m); process.exit(1); } };
const b = await chromium.launch(process.env.FZ_CHROME ? { executablePath: process.env.FZ_CHROME } : {});
const page = await b.newPage({ viewport: { width: 1366, height: 768 }, acceptDownloads: true });
const errors = []; page.on('pageerror', e => { errors.push(e.message); console.log('PERR', e.stack); }); const W = ms => page.waitForTimeout(ms);
const shot = async n => { if (!O) return; await W(300); await page.screenshot({ path: `${O}/umk2-${n}.png` }); };
const noScroll = () => page.evaluate(() => ui.main.scrollHeight <= ui.main.clientHeight + 2);
const txt = () => page.locator('.uk-paper').textContent();
await page.goto('http://127.0.0.1:4180/', { waitUntil: 'networkidle' });
await page.click('[data-d="teacher"]'); await page.fill('#tp', 'test-teacher'); await page.click('[data-t="unlock"]'); await page.waitForFunction(() => SCREEN === 'teacher'); await W(400); await page.keyboard.press('Escape');
await tnav(page, 'umk'); await page.waitForSelector('.uk-docs'); await W(300);
ok(await noScroll(), 'список документов УМК не помещается на 1366×768');
const open = async k => { await page.click(`[data-t="uk-open"][data-v="${k}"]`); await page.waitForSelector('.uk-paper'); await W(900); };
const back = async () => { await page.click('[data-t="uk-back"]'); await page.waitForSelector('.uk-docs'); };
const dl = async k => {
  const [d] = await Promise.all([page.waitForEvent('download'), page.click(`[data-t="uk-word"][data-v="${k}"]`)]);
  const buf = fs.readFileSync(await d.path()); ok(buf[0] === 0x50 && buf[1] === 0x4b && buf.length > 3000, `Word ${k}: файл не zip или пустой`); return buf.length;
};
const sel = async (k, v) => { await page.evaluate(([k, v]) => { const s = document.querySelector(`[data-uk-t="${k}"]`); s.value = String(v); s.dispatchEvent(new Event('change', { bubbles: true })); }, [k, v]); await W(800); };

// 1. рабочая программа: 12 разделов, часы из плана курса, содержание 9 тем, связь с профессией, поля кафедры в скобках
await open('rp'); await shot('rp'); ok(await noScroll(), 'рабочая программа выходит за экран');
let t = await txt();
ok(await page.locator('.uk-paper h1').count() === 12, 'в рабочей программе не 12 разделов: ' + await page.locator('.uk-paper h1').count());
ok(await page.locator('.uk-paper h2').count() === 9, 'содержание не по 9 темам');
ok(/Связь с профессией/.test(t) && /\[код\]/.test(t) && /Тематический план/.test(t), 'нет связи с профессией, полей кафедры или тематического плана');
const H = await page.evaluate(() => ukHours().S); ok(H.lec === 18 && H.lab === 28 && H.pr === 18, 'часы не по порядку курса: ' + JSON.stringify(H));
ok(t.includes(`Итого${H.lec}${H.lab}${H.pr}`), 'в тематическом плане нет итога');
await dl('rp'); await back();

// 2. ФОС: паспорт по 9 темам, шкала, критерии, 27 тестовых заданий с ключом, типовые задачи
await open('fos'); await shot('fos'); t = await txt();
ok(/Паспорт фонда оценочных средств/.test(t) && /менее 60/.test(t) && /не менее 6 верных ответов из 8/.test(t), 'нет паспорта, шкалы или критериев');
const key = /Ключ: (.+?)\./.exec(t); ok(key && key[1].split(';').length === 27, 'в ФОС не 27 тестовых заданий с ключом');
ok((await page.evaluate(() => ukDocFos().B.filter(x => x.k === 'li' && /^\d+\.$/.test(x.mk)).length)) >= 27 + 9, 'нет типовых задач');
ok(!/\{\w+\}/.test(t), 'в условиях задач остались метки');
await dl('fos'); await back();

// 3. билеты с тестовой частью и ключом для преподавателя
await open('tickets'); await sel('nT', 6); await sel('nTest', 5); await shot('tickets-test');
const T = await page.evaluate(() => ukTickets());
ok(T.length === 6 && T.every(x => x.test && x.test.length === 5 && x.test.every(q => q.o.length >= 3 && q.k >= 0)), 'тестовая часть билетов не собрана');
const all = T.flatMap(x => x.test.map(q => q.t)); ok(new Set(all).size === all.length, 'тестовые задания повторяются в билетах');
ok(/Ключ к тестовой части/.test(await txt()), 'нет ключа к тестовой части');
await dl('tickets'); await sel('nTest', 0); await back();

// 4. практические занятия: 9 занятий, вариант меняет числа, одна тема; решения с теми же числами
await open('prac'); await shot('prac'); ok(await noScroll(), 'практические занятия выходят за экран');
t = await txt(); ok(await page.locator('.uk-paper h1').count() === 11, 'не 9 занятий + общие указания + литература: ' + await page.locator('.uk-paper h1').count());
ok(/Задачи для решения на занятии/.test(t) && /Задачи для самостоятельного решения/.test(t) && /Справочные данные/.test(t), 'занятие неполное');
const v1 = await page.evaluate(() => ukTaskText(tkTopicList(1)[0], 1));
await sel('prT', 1); await sel('prV', 7);
const v7 = await page.evaluate(() => ukTaskText(tkTopicList(1)[0], 7)); ok(v1 !== v7 && (await txt()).includes(v7.slice(0, 60)), 'вариант не меняет числа в задаче');
ok(await page.locator('.uk-paper h1').count() === 2, 'одна тема: не занятие + литература');
await dl('prac'); await back();
await open('pracs'); await shot('pracs'); t = await txt();
ok(t.includes(v7.slice(0, 60)) && /Только для преподавателя/.test(t), 'решения не для того же варианта');
ok((t.match(/Ответ:/g) || []).length === await page.evaluate(() => tkTopicList(1).length), 'не у каждой задачи есть ответ');
ok(await page.locator('.uk-paper .katex').count() > 5, 'формулы решения не нарисованы');
ok(/= 1,013·10⁵ Па|Дано:/.test(t) && /см = |см² = /.test(t), 'нет перевода в СИ в «Дано»');
await dl('pracs');
await sel('prT', 0); ok((await page.evaluate(() => ukDocPracSol().B.filter(x => x.k === 'h').length)) === 9, 'решения не по 9 темам');
const bad = await page.evaluate(() => ukDocPracSol().B.filter(x => x.k === 'p' && /не удалось/.test(JSON.stringify(x.r))).length); ok(bad === 0, 'не составлены решения: ' + bad);
const nan = await page.evaluate(() => ukDocPracSol().B.filter(x => /Ответ/.test(JSON.stringify(x.r || '')) && /—|NaN|undefined/.test(JSON.stringify(x.r))).length); ok(nan === 0, 'в ответах NaN или прочерк: ' + nan);
await back();

// тёмная тема и 1920×1080
await page.click('[data-t="theme"]'); await page.setViewportSize({ width: 1920, height: 1080 }); await W(400); ok(await noScroll(), 'список УМК 1920×1080 с прокруткой'); await shot('list-dark');
ok(!errors.length, 'ошибки: ' + errors.join(' | ')); await b.close();
console.log('PASS: УМК часть 2 - рабочая программа (часы по плану), ФОС (паспорт, критерии, тест с ключом), тестовая часть билетов, практические занятия по вариантам, образцы решений');
