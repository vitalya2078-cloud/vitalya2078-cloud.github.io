import { chromium } from 'playwright';
// кабинет в виде «Ядро»: разделы собраны в группы - сначала открыть группу, потом раздел
const tnav = async (p, v) => { const s = `.fz-nav [data-t="tlab"][data-v="${v}"]`; if (!(await p.isVisible(s))) { const g = await p.evaluate(v => typeof tNavGrp === 'function' ? tNavGrp(v) : '', v); if (g) { await p.click(`.fz-nav [data-t="tgrp"][data-v="${g}"]`); await p.waitForTimeout(200); } } if (await p.isVisible(s)) await p.click(s); };
// «Физпрактикум» 2.21: входной контроль - школьная физика 7–11 классов. 30 вопросов из 180 (по 2 из 12 разделов + 6 случайных),
// попытка одна, у разных учётных записей разные наборы; результат по разделам без ключа ответов; файл в папку класса;
// раздел преподавателя: баллы по разделам, слабые разделы класса, динамика к экзаменам курса, CSV, повторная попытка; без прокрутки
const O = process.env.O;
const ok = (c, m) => { if (!c) { console.error('FAIL:', m); process.exit(1); } };
const b = await chromium.launch(process.env.FZ_CHROME ? { executablePath: process.env.FZ_CHROME } : {});
const page = await b.newPage({ viewport: { width: 1366, height: 768 }, acceptDownloads: true });
const errors = []; page.on('pageerror', e => { errors.push(e.message); console.log('PERR', e.stack); }); const W = ms => page.waitForTimeout(ms);
// курсор уводим с меню: иначе меню раскрывается поверх страницы и попадает в кадр на середине анимации
const shot = async n => { if (!O) return; await page.mouse.move(700, 760); await W(700); await page.screenshot({ path: `${O}/entry-${n}.png` }); };
const noScroll = () => page.evaluate(() => { const m = document.querySelector('.fz-page') || ui.main; return m.scrollHeight <= m.clientHeight + 2; });
await page.goto('http://127.0.0.1:4180/', { waitUntil: 'networkidle' });

// банк: 180 вопросов, 12 разделов по 15, у каждого 4 разных варианта
const bank = await page.evaluate(() => ({ n: ENTRY_Q.length, secs: ENTRY_SEC.length, per: ENTRY_SEC.map(s => ENTRY_Q.filter(q => q.sec === s.id).length), bad: ENTRY_Q.filter(q => new Set([q.a, ...q.x]).size !== 4).map(q => q.id) }));
ok(bank.n === 180 && bank.secs === 12 && bank.per.every(k => k === 15), 'банк входного контроля не 12×15: ' + JSON.stringify(bank));
ok(!bank.bad.length, 'вопросы с повторяющимися вариантами: ' + bank.bad);
// набор: 30, все разделы не меньше 2 раз, по порядку классов; разные наборы при разных запусках
const picks = await page.evaluate(() => [0, 1, 2, 3, 4].map(() => entryPick()));
const entrySecOf = id => +String(id).replace(/^В/, '').split('.')[0];
for (const p of picks) { ok(p.length === 30 && new Set(p).size === 30, 'в наборе не 30 разных вопросов');
  const c = {}; p.forEach(id => { const s = entrySecOf(id); c[s] = (c[s] || 0) + 1; }); ok(Object.keys(c).length === 12 && Object.values(c).every(k => k >= 2), 'не все разделы в наборе: ' + JSON.stringify(c));
  ok(p.every((id, i) => !i || entrySecOf(p[i - 1]) <= entrySecOf(id)), 'вопросы не по порядку классов'); }
ok(new Set(picks.map(p => p.join())).size === 5, 'наборы повторяются');

// курсант 1: вкладка, правила, прохождение
const reg = async (fio, g) => {
  await page.fill('#np-fio', fio); await page.fill('#np-group', g); await page.fill('#np-pw', '1234'); await page.fill('#np-pw2', '1234');
  await page.check('#np-eula'); await page.click('[data-d="register"]'); await W(400); await page.keyboard.press('Escape'); await W(300);
};
await reg('Первов Пётр Петрович', '103');
ok(await page.locator('.fz-nav [data-d="page"][data-v="entry"]').count() === 1, 'нет вкладки «Входной контроль» в меню');
await page.click('.fz-nav [data-d="page"][data-v="entry"]'); await page.waitForSelector('.ec-start'); await shot('start');
ok(await noScroll(), 'страница входного контроля не помещается на 1366×768');
ok(/Попытка одна/.test(await page.locator('.ec-start').textContent()) && await page.locator('.ec-side .ec-sec').count() === 12, 'нет правил или 12 разделов');
await page.click('[data-fz="entry"]'); await W(300); await shot('ask'); await page.click('[data-ask="yes"]');
await page.waitForFunction(() => SCREEN === 'test' && TQ && TQ.topic === 'entry', null, { timeout: 5000 });
ok(/Входной контроль/.test(await page.locator('.fz-ttl').textContent()), 'в заголовке теста нет «Входной контроль»');
ok(await page.evaluate(() => typeof hpOn !== 'function' || !document.querySelector('.fz-test [data-hpbtn]')), 'на контроле есть кнопка Помощника');
const ids1 = await page.evaluate(() => TQ.ids.slice()); await shot('q');
// отвечаем: первые 20 верно, остальные неверно
for (let i = 0; i < 30; i++) {
  const right = i < 20; await page.evaluate(r => { const q = tCur(); tAnswer(r ? q.a : q.x[0]); }, right); await W(20);
}
await page.waitForSelector('.ec-res'); await shot('res'); ok(await noScroll(), 'итог контроля не помещается');
const r1 = await page.evaluate(() => TQ.result); ok(r1.kind === 'entry' && r1.n === 30 && r1.right === 20 && r1.score === 67 && r1.grade === 3, 'итог не тот: ' + JSON.stringify({ k: r1.kind, n: r1.n, r: r1.right, s: r1.score }));
ok(Object.keys(r1.sec).length === 12, 'нет итога по разделам');
const resTxt = await page.locator('.ec-res').textContent(); ok(/Что повторить/.test(resTxt), 'нет «Что повторить»');
ok(await page.locator('.ec-res .fz-verdict.ok').count() === 0 && !resTxt.includes('Правильный ответ'), 'курсанту показаны правильные ответы');
ok((await page.evaluate(() => Object.keys(tsLoad().self).filter(k => /^В/.test(k)).length)) === 0, 'вопросы контроля попали в «Работу над ошибками»');
// попытка одна
await page.click('[data-fz="entryback"]'); await page.waitForSelector('.ec-score'); await shot('done'); ok(await noScroll(), 'страница результата не помещается');
ok(await page.locator('[data-fz="entry"]').count() === 0, 'после контроля снова есть кнопка «Начать»');
await page.evaluate(() => tStart('exam', 'entry')); await W(200); ok(await page.evaluate(() => SCREEN !== 'test'), 'второй раз контроль начался');
// в «Моих результатах» и в сводке для сети; экзамены курса не смешиваются
ok(await page.evaluate(() => resultsHtml('data-d').includes('Входной контроль')), 'контроля нет в «Моих результатах»');
const ns = await page.evaluate(() => entryNetSum()); ok(ns.entry && ns.entry.score === 67 && ns.entry.sec && Object.keys(ns.entry.sec).length === 12, 'нет сводки контроля для сети');
ok(await page.evaluate(() => tsLoad().att.filter(a => a.kind === 'exam').length === 0), 'контроль записан как экзамен курса');
// файл результата: подписан, понятное имя
const file = await page.evaluate(() => { const a = entryAtt(); return { name: examFileName(a), txt: packExam(a) }; });
ok(/^Входной_контроль_/.test(file.name) && JSON.parse(file.txt).state.exam.topic === 'entry', 'файл результата: ' + file.name);
// итоговый экзамен курса для динамики (быстро, все верно)
await page.evaluate(() => { tStart('exam', 'final'); while (TQ && !TQ.done) { const q = tCur(); tAnswer(q.a); } });
const fin = await page.evaluate(() => { const a = tsLoad().att.find(x => x.topic === 'final'); return { a, f: packExam(a) }; });
await page.evaluate(() => { TQ = null; clearInterval(tTimer.h); SCREEN = 'labs'; render(); });

// курсант 2: свой набор вопросов, прерванный контроль засчитывается
await page.evaluate(() => { PROFILE = null; SCREEN = 'home'; AUTH = 'up'; render(); }); await W(300);
await reg('Вторых Василий Васильевич', '103');
await page.evaluate(() => tStart('exam', 'entry'));
const ids2 = await page.evaluate(() => TQ.ids.slice()); ok(ids2.join() !== ids1.join(), 'у второго курсанта тот же набор');
await page.evaluate(() => { for (let i = 0; i < 5; i++) tAnswer(tCur().a); tRunSave(); });
await page.evaluate(() => { TQ = null; tRecover(); });   // закрыл программу посреди контроля - засчитан с данными ответами
const r2 = await page.evaluate(() => entryAtt()); ok(r2 && r2.right === 5 && r2.aborted, 'прерванный контроль не засчитан');
const f2 = await page.evaluate(() => packExam(entryAtt()));

// преподаватель: раздел, таблица, слабые разделы, динамика, CSV, повторная попытка
await page.evaluate(() => { PROFILE = null; SCREEN = 'home'; render(); }); await W(200);
await page.click('[data-d="teacher"]'); await page.fill('#tp', 'test-teacher'); await page.click('[data-t="unlock"]'); await page.waitForFunction(() => SCREEN === 'teacher'); await W(300); await page.keyboard.press('Escape');
await page.evaluate(([a, b, c]) => teacherAddTexts([{ name: 'e1.lw3', text: a }, { name: 'e2.lw3', text: b }, { name: 'f1.lw3', text: c }], true), [file.txt, f2, fin.f]); await W(300);
ok(await page.locator('.fz-nav [data-t="tlab"][data-v="entry"]').count() === 1, 'нет раздела «Входной контроль» у преподавателя');
await tnav(page, 'entry'); await page.waitForSelector('.ec-tgrid'); await shot('teacher');
if (O) { await page.hover('.fz-nav [data-t="tlab"][data-v="entry"]'); await W(900); await page.screenshot({ path: `${O}/entry-menu.png` }); } ok(await noScroll(), 'раздел преподавателя не помещается');
const rows = await page.evaluate(() => tEntryList()); ok(rows.length === 2, 'в разделе не 2 курсанта: ' + rows.length);
const p1 = rows.find(x => /Первов/.test(x.fio)); ok(p1 && p1.fin === 100 && p1.delta === 33, 'динамика к итоговому экзамену не та: ' + JSON.stringify(p1 && { fin: p1.fin, d: p1.delta }));
ok(await page.locator('.ec-cls .ec-sec').count() === 12 && await page.locator('.ec-cells').count() === 2, 'нет разделов класса или ячеек по разделам');
ok(/\+33/.test(await page.locator('.ec-tbl').textContent()), 'в таблице нет динамики +33');
// экзамены и входной контроль не смешиваются
ok(await page.evaluate(() => tViewRows('exam').length === 1 && tViewRows('entry').length === 2), 'экзамены и входной контроль смешались');
await page.click('.ec-tbl tr.r >> nth=0'); await W(300); ok(await page.locator('#modal .ec-secs').count() === 1 && /верно:/.test(await page.locator('#modal').textContent()), 'в подробностях нет разделов или верных ответов'); await shot('open'); await page.keyboard.press('Escape'); await W(200);
const csv = await page.evaluate(() => tCsvEntry()); ok(csv.split('\r\n').length === 3 && /Динамика/.test(csv) && /7 кл\./.test(csv), 'CSV входного контроля');
// журнал: столбец «Входной»
await tnav(page, 'grades'); await W(300); await page.click('.tsec [data-t="tlab"][data-v="journal"]'); await W(300); ok(/Входной/.test(await page.locator('.tj').textContent()), 'в журнале нет столбца «Входной»');
// сеть училища: курсант без файла - сводка из его файла участника
await page.evaluate(() => { NET.users.x = { id: 'x', role: 's', fio: 'Сетевой Семён Семёнович', group: '104', entry: { id: 'n', date: new Date().toISOString(), n: 30, right: 15, score: 50, grade: 2, sec: { 1: [1, 2], 12: [0, 3] } }, res: { fin: 70, tavg: null, tn: 0 } }; });
await tnav(page, 'entry'); await W(300);
const rn = await page.evaluate(() => tEntryList().find(x => /Сетевой/.test(x.fio))); ok(rn && rn.src === 'net' && rn.delta === 20, 'сводка по сети не попала в раздел');
ok(await page.locator('.ttabs [data-t="egroup"]').count() === 3, 'нет вкладок классов'); await page.evaluate(() => { delete NET.users.x; });
// повторная попытка (учётная запись на этом компьютере)
await tnav(page, 'acc'); await W(300);
ok(await page.locator('[data-t="ereset"]').count() === 2, 'нет кнопки «Заново» у курсантов');
const pid = await page.evaluate(() => profiles().find(p => /Вторых/.test(p.fio)).id);
await page.evaluate(id => entryReset(id), pid); ok(await page.evaluate(id => !entryOf(id), pid), 'повторная попытка не разрешена');
// тёмная и светлая темы
await tnav(page, 'entry'); await W(200);
await page.evaluate(() => setTheme(isLight() ? 'dark' : 'light')); await W(300); await shot('teacher-theme'); ok(await noScroll(), 'раздел преподавателя в другой теме не помещается');
ok(!errors.length, 'ошибки на странице: ' + errors.join('; '));
console.log('PASS: входной контроль — банк 180 вопросов по 12 разделам 7–11 классов, набор 30 по всем разделам, разные наборы, одна попытка, прерванный засчитан, итог по разделам без ключа, файл, раздел преподавателя с динамикой, сеть, CSV, журнал, повторная попытка.');
await b.close();
