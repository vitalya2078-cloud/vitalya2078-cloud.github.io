import { chromium } from 'playwright';
import fs from 'fs';
// кабинет в виде «Ядро»: разделы собраны в группы - сначала открыть группу, потом раздел
const tnav = async (p, v) => { const s = `.fz-nav [data-t="tlab"][data-v="${v}"]`; if (!(await p.isVisible(s))) { const g = await p.evaluate(v => typeof tNavGrp === 'function' ? tNavGrp(v) : '', v); if (g) { await p.click(`.fz-nav [data-t="tgrp"][data-v="${g}"]`); await p.waitForTimeout(200); } } if (await p.isVisible(s)) await p.click(s); };
// «Физпрактикум» 2.21: календарно-тематический план (п. 46). Преподаватель: «План занятий» - составить по порядку курса,
// поправить, сроки ЛР в журнал, файл для курсантов, КТП в Word и в УМК. Курсант: вкладка «На этой неделе» на главной,
// «Весь план» с отметками; план по сети для своего класса. Экраны без прокрутки на 1366×768 и 1920×1080, светлая и тёмная тема.
const O = process.env.SHOTS || '';
const ok = (c, m) => { if (!c) { console.error('FAIL:', m); process.exit(1); } };
const b = await chromium.launch(process.env.FZ_CHROME ? { executablePath: process.env.FZ_CHROME } : {});
const errors = [];
const mk = async (w = 1366, h = 768) => { const p = await b.newPage({ viewport: { width: w, height: h }, acceptDownloads: true }); p.on('pageerror', e => { errors.push(e.message); console.log('PERR', e.stack); }); return p; };
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const t0 = new Date(); const mon = new Date(t0.getFullYear(), t0.getMonth(), t0.getDate() - ((t0.getDay() + 6) % 7) - 14);   // понедельник две недели назад: сейчас 3-я неделя
const START = iso(mon);

/* ---------- 1. преподаватель ---------- */
let page = await mk(); const W = ms => page.waitForTimeout(ms);
const noScroll = () => page.evaluate(() => ui.main.scrollHeight <= ui.main.clientHeight + 2 && document.scrollingElement.scrollHeight <= innerHeight + 2);
await page.goto('http://127.0.0.1:4180/', { waitUntil: 'networkidle' });
await page.click('[data-d="teacher"]'); await page.fill('#tp', 'test-teacher'); await page.click('[data-t="unlock"]'); await page.waitForFunction(() => SCREEN === 'teacher'); await W(400); await page.keyboard.press('Escape');
await tnav(page, 'plan'); await page.waitForSelector('.pe-empty');
ok(await noScroll(), 'пустой «План занятий» с прокруткой');
await page.fill('[data-pe-f="start0"]', START); await page.dispatchEvent('[data-pe-f="start0"]', 'change');
await page.click('[data-pe="auto"]'); await page.waitForSelector('.pe-t');
let P = await page.evaluate(() => plLocal());
ok(P.start === START && P.weeks.length === 18, 'план не на 18 недель с заданного начала');
const flat = P.weeks.flatMap(w => w.items);
ok(flat.filter(x => x.k === 'lab').length === 14 && flat.filter(x => x.k === 'note').length === 9 && flat.filter(x => x.k === 'task').length === 9 && flat.filter(x => x.k === 'test').length === 9, 'в плане не все 14 ЛР и 9 тем: ' + JSON.stringify(flat.map(x => x.k + x.v)));
ok(P.weeks[0].items.map(x => x.k + x.v).join() === 'note1,lab1' && P.weeks[2].items.map(x => x.k + x.v).join() === 'note2,lab4', 'порядок курса нарушен: ' + JSON.stringify(P.weeks.slice(0, 3)));
ok(flat.every(x => x.k !== 'lab' || x.due), 'у ЛР нет сроков');
const labW = n => P.weeks.findIndex(w => w.items.some(x => x.k === 'lab' && x.v === n));
ok(flat.filter(x => x.k === 'lab').every(x => labW(x.v) <= labW(Math.min(14, x.v + 1)) || [2, 3, 8].includes(x.v)), 'ЛР внутри темы не по порядку');
ok(await page.locator('.pe-t tr').count() === 19 && await page.locator('.pe-t tr.now').count() === 1, 'в таблице не 18 недель или не отмечена текущая');
ok(await noScroll(), '«План занятий» с прокруткой страницы');
if (O) await page.screenshot({ path: `${O}/plan-teacher.png` });
// правка: добавить тест в неделю 2, заметку, убрать пункт, сдвинуть начало (сроки ЛР едут вместе)
await page.selectOption('[data-pe-add="1"]', 'test:5'); await W(150);
P = await page.evaluate(() => plLocal()); ok(P.weeks[1].items.some(x => x.k === 'test' && x.v === 5), 'пункт не добавился');
await page.fill('[data-pe-memo="2"]', 'Контрольная работа по теме 1'); await page.dispatchEvent('[data-pe-memo="2"]', 'change'); await W(150);
const n1 = (await page.evaluate(() => plLocal())).weeks[1].items.length;
await page.click('[data-pe="del"][data-v="1:' + (n1 - 1) + '"]'); await W(150);
P = await page.evaluate(() => plLocal()); ok(P.weeks[1].items.length === n1 - 1 && P.weeks[2].memo === 'Контрольная работа по теме 1', 'удаление пункта или заметка не сохранились');
const due1 = P.weeks[0].items[1].due;
await page.fill('[data-pe-f="start"]', iso(new Date(mon.getTime() + 7 * 864e5))); await page.dispatchEvent('[data-pe-f="start"]', 'change'); await W(150);
P = await page.evaluate(() => plLocal()); ok(new Date(P.weeks[0].items[1].due) - new Date(due1) === 7 * 864e5, 'срок ЛР не сдвинулся вместе с началом');
await page.fill('[data-pe-f="start"]', START); await page.dispatchEvent('[data-pe-f="start"]', 'change'); await W(150);
// сроки ЛР в журнал
await page.click('[data-pe="due"]'); await page.click('[data-ask="yes"]'); await W(150);
const TD = await page.evaluate(() => store.get(TDKEY, {}));
P = await page.evaluate(() => plLocal());
ok(Object.keys(TD).length === 14 && TD[1] === P.weeks[0].items[1].due, 'сроки ЛР не перенесены в журнал');
// файл для курсантов (безголовый Chromium отдаёт русские имена скачиваний как «download» - имя берём у ссылки)
await page.evaluate(() => { const o = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { window.__plName = this.download; return o.call(this); }; });
let [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-pe="file"]')]);
const planText = fs.readFileSync(await dl.path(), 'utf8'), PF = JSON.parse(planText);
ok(/^План_занятий.*\.lw3$/.test(await page.evaluate(() => window.__plName)), 'имя файла плана');
ok(PF.format === 'fz-plan' && PF.weeks.length === 18 && PF.start === START, 'файл плана неверный');
// КТП в Word
[dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-pe="word"]')]);
const docx = fs.readFileSync(await dl.path());
ok(docx.length > 3000 && docx[0] === 0x50 && docx[1] === 0x4b && /Календарно.*\.docx$/.test(await page.evaluate(() => window.__plName || '')), 'КТП в Word не сохранился');
// КТП среди документов УМК
await tnav(page, 'umk'); await page.waitForSelector('.uk-docs');
ok(await page.locator('.uk-doc').count() === 11 && await page.locator('.uk-doc', { hasText: 'Календарно-тематический план' }).count() === 1, 'КТП нет в УМК');
await page.click('[data-t="uk-open"][data-v="ktp"]'); await page.waitForSelector('.uk-paper table');
const ktp = await page.locator('.uk-paper').textContent();
ok(/КАЛЕНДАРНО-ТЕМАТИЧЕСКИЙ ПЛАН/.test(ktp) && /Лабораторная работа/.test(ktp) && /Практическое занятие/.test(ktp) && /Контрольная работа по теме 1/.test(ktp) && /Аудиторных часов: \d+/.test(ktp), 'документ КТП неполный');
ok(await page.locator('.uk-paper table tr').count() >= 1 + 14 + 9 + 9 + 9, 'в КТП не все занятия');
ok(await noScroll(), 'КТП с прокруткой страницы');
await page.close();

/* ---------- 2. курсант: файл плана, «На этой неделе», «Весь план» ---------- */
for (const [w, h, theme] of [[1366, 768, 'light'], [1920, 1080, 'dark']]) {
  page = await mk(w, h);
  await page.goto('http://127.0.0.1:4180/', { waitUntil: 'networkidle' });
  await page.evaluate(t => { try { localStorage.setItem('fz-theme', t); } catch (e) {} }, theme);
  await page.fill('#np-fio', 'Планов Пётр Петрович'); await page.fill('#np-group', '103'); await page.fill('#np-pw', '1234'); await page.fill('#np-pw2', '1234');
  await page.check('#np-eula'); await page.click('[data-d="register"]'); await page.waitForTimeout(500); await page.keyboard.press('Escape'); await page.waitForTimeout(600);
  await page.evaluate(t => { document.documentElement.dataset.theme = t; }, theme);
  await page.evaluate(() => { if (typeof CORE_NOW !== 'undefined') { CORE_NOW = true; render(); } }); await page.waitForTimeout(200);   // «Ядро» 3.0.2: прежняя главная - вид «Все дела»
  ok(await page.locator('.fz-now [data-pl="all"]').count() === 0, 'кнопка «Весь план» без плана');
  await page.evaluate(t => continueFrom(t), planText); await page.waitForTimeout(400);
  ok(await page.evaluate(() => !!plLocal()), 'план из файла не загрузился');
  await page.waitForSelector('.fz-now [data-pl="all"]');
  const tile = await page.locator('.fz-now').textContent();
  ok(/По плану, неделя 3/.test(tile) && /Конспект темы 2/.test(tile) && /ЛР 4/.test(tile) && /Контрольная работа по теме 1/.test(tile), '«Что делать сейчас» без пунктов 3-й недели: ' + tile);
  ok(await page.evaluate(() => ui.main.scrollHeight <= ui.main.clientHeight + 2 && document.scrollingElement.scrollHeight <= innerHeight + 2), `главная с прокруткой ${w}×${h}`);
  if (O) await page.screenshot({ path: `${O}/plan-main-${w}.png` });
  // прочитать конспект - пункт отмечен сам
  await page.evaluate(() => document.querySelector('.fz-now [data-d="note"][data-v="t2"]').click()); await page.waitForFunction(() => PAGE === 'notes' && NOTE === 't2');
  await page.evaluate(() => { PAGE = 'main'; NOTE = ''; render(); }); await page.waitForSelector('.fz-now');
  ok(!/Конспект темы 2/.test(await page.locator('.fz-now').textContent()), 'прочитанный конспект остался в «Что делать сейчас»');
  // Помощник: «что мне сделать?» - по плану недели и со сроком ЛР из плана
  const hp = await page.evaluate(async () => { await fzChunk('helper'); await hpData(); const r = HP.answer('что мне сделать сегодня?', hpCtxFull()); return r.b.map(x => x.p || '').join(' ¶ '); });
  ok(/По плану занятий на этой неделе \(3-я\): подготовить допуск к ЛР 4/.test(hp) && /срок/i.test(hp), 'Помощник не знает план: ' + hp);
  // вкладки переключаются и запоминаются
  // весь план
  await page.click('[data-pl="all"]'); await page.waitForSelector('.pl-all');
  ok(await page.locator('.pl-w').count() === 18 && await page.locator('.pl-w.now').count() === 1 && /Выполнено 1 из/.test(await page.locator('#modal').textContent()), '«Весь план» неполный');
  ok(await page.evaluate(() => document.scrollingElement.scrollHeight <= innerHeight + 2), '«Весь план» с прокруткой страницы');
  if (O) await page.screenshot({ path: `${O}/plan-all-${w}.png` });
  // задачи темы из плана
  await page.click('.pl-w:nth-child(2) [data-pl="tasks"]'); await page.waitForFunction(() => PAGE === 'tasks' && typeof TKF !== 'undefined' && TKF === 1);
  await page.close();
}

/* ---------- 3. план по сети: для своего класса - главнее своего на компьютере ---------- */
page = await mk();
await page.goto('http://127.0.0.1:4180/', { waitUntil: 'networkidle' });
await page.fill('#np-fio', 'Сетев Иван Иванович'); await page.fill('#np-group', '103'); await page.fill('#np-pw', '1234'); await page.fill('#np-pw2', '1234');
await page.check('#np-eula'); await page.click('[data-d="register"]'); await page.waitForTimeout(500); await page.keyboard.press('Escape'); await page.waitForTimeout(400);
const r = await page.evaluate(start => {
  const mk = (g, wk) => Object.assign(plAuto(start, wk), { group: g, at: new Date().toISOString(), tid: 't-' + g, kind: 'fzn-plan' });
  NET.plans = { a: mk('205', 10), b: mk('103', 12) };
  const x = plEff().weeks.length; NET.plans = { a: mk('205', 10) }; const y = plEff(); NET.plans = {};
  return [x, !!y];
}, START);
ok(r[0] === 12 && !r[1], 'план из сети не для своего класса: ' + r);

await page.close();

/* ---------- 4. по сети училища (демо-сеть): преподаватель публикует, курсант 103 класса видит без файла ---------- */
page = await mk();
await page.goto('http://127.0.0.1:4180/', { waitUntil: 'networkidle' });
await page.evaluate(() => { localStorage.clear(); localStorage.setItem('fz-net-demo', '1'); localStorage.setItem('fz-net-demo-fs', '{}'); });
await page.reload({ waitUntil: 'networkidle' });
await page.click('[data-d="teacher"]'); await page.fill('#tp', 'test-teacher'); await page.click('[data-t="unlock"]'); await page.waitForFunction(() => SCREEN === 'teacher'); await page.waitForTimeout(400); await page.keyboard.press('Escape');
await tnav(page, 'plan'); await page.waitForSelector('.pe-empty');
await page.fill('[data-pe-f="start0"]', START); await page.dispatchEvent('[data-pe-f="start0"]', 'change'); await page.click('[data-pe="auto"]'); await page.waitForSelector('.pe-t');
await page.fill('[data-pe-f="group"]', '103'); await page.dispatchEvent('[data-pe-f="group"]', 'change'); await page.waitForTimeout(200);
await page.evaluate(() => netSync(true)); await page.waitForTimeout(300);
const pub = await page.evaluate(() => Object.entries(JSON.parse(localStorage.getItem('fz-net-demo-fs') || '{}')).filter(([k]) => /^fzn-p-/.test(k)).map(([, v]) => JSON.parse(v)));
ok(pub.length === 1 && pub[0].kind === 'fzn-plan' && pub[0].group === '103' && pub[0].weeks.length === 18, 'план не опубликован в сети: ' + JSON.stringify(pub).slice(0, 200));
// компьютер курсанта: своего плана нет, только сеть
await page.evaluate(() => { store.set(PL_KEY, null); });
await page.goto('http://127.0.0.1:4180/', { waitUntil: 'networkidle' });
await page.evaluate(() => { const fs = localStorage.getItem('fz-net-demo-fs'); localStorage.clear(); localStorage.setItem('fz-net-demo', '1'); localStorage.setItem('fz-net-demo-fs', fs); });
await page.reload({ waitUntil: 'networkidle' });
await page.fill('#np-fio', 'Сетевой Олег Олегович'); await page.fill('#np-group', '103'); await page.fill('#np-pw', '1234'); await page.fill('#np-pw2', '1234');
await page.check('#np-eula'); await page.click('[data-d="register"]'); await page.waitForTimeout(500); await page.keyboard.press('Escape');
await page.evaluate(() => netSync(true)); await page.waitForTimeout(300); await page.evaluate(() => { lsSet('fz-rptab', 'plan'); render(); });
ok(await page.evaluate(() => !plLocal() && !!plEff()), 'курсант не получил план по сети');
ok(/По плану, неделя 3/.test(await page.locator('.fz-now').textContent()) && await page.locator('.fz-now [data-pl="all"]').count() === 1, 'план по сети не на главной');

ok(!errors.length, 'ошибки на странице: ' + errors.join(' | '));
console.log('e2e-plan: PASS');
await b.close();
