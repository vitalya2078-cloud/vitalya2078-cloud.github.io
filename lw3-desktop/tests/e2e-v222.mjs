import { chromium } from 'playwright';
// кабинет в виде «Ядро»: разделы собраны в группы - сначала открыть группу, потом раздел
const tnav = async (p, v) => { const s = `.fz-nav [data-t="tlab"][data-v="${v}"]`; if (!(await p.isVisible(s))) { const g = await p.evaluate(v => typeof tNavGrp === 'function' ? tNavGrp(v) : '', v); if (g) { await p.click(`.fz-nav [data-t="tgrp"][data-v="${g}"]`); await p.waitForTimeout(200); } } if (await p.isVisible(s)) await p.click(s); };
// «Физпрактикум» 2.22: задания преподавателя (файл → курсант → «Что делать сейчас» → «Сделано»), попытки экзаменов и «+1 попытка»,
// список класса, карточка курсанта, отчёт по классу, задания в тренажёрах, лёгкий режим, цвета (синий основной, одна оранжевая кнопка),
// без стекла и без прокрутки страницы на 1366×768
const O = process.env.O;
const ok = (c, m) => { if (!c) { console.error('FAIL:', m); process.exit(1); } };
const b = await chromium.launch(process.env.FZ_CHROME ? { executablePath: process.env.FZ_CHROME } : {});
const page = await b.newPage({ viewport: { width: 1366, height: 768 }, acceptDownloads: true });
const errors = []; page.on('pageerror', e => { errors.push(e.message); console.log('PERR', e.stack); }); const W = ms => page.waitForTimeout(ms);
const shot = async n => { if (!O) return; await page.mouse.move(700, 760); await W(500); await page.screenshot({ path: `${O}/v222-${n}.png` }); };
const noScroll = () => page.evaluate(() => { const m = document.querySelector('#main'); return !m || m.scrollHeight <= m.clientHeight + 2; });
await page.goto('http://127.0.0.1:4180/', { waitUntil: 'networkidle' });

// ---------- преподаватель ----------
await page.click('[data-d="teacher"]'); await page.fill('#tp', 'test-teacher'); await page.click('[data-t="unlock"]'); await page.waitForFunction(() => SCREEN === 'teacher'); await W(300); await page.keyboard.press('Escape');
ok(await page.evaluate(() => { const n = document.querySelector('.fz-nav'); return n.scrollHeight <= n.clientHeight + 1; }), 'меню кабинета не помещается на 768');
// список класса из Excel: номера, табуляции и лишние столбцы отброшены
const parsed = await page.evaluate(() => tRosterParse('1.\tПервов Пётр Петрович\t103\n2) Вторых Василий Васильевич;  хорошист\n\nИванов И.И.\nПервов Пётр Петрович'));
ok(parsed.length === 3 && parsed[0] === 'Первов Пётр Петрович' && parsed[1] === 'Вторых Василий Васильевич', 'список класса разобран неверно: ' + JSON.stringify(parsed));
await page.evaluate(() => tRosterModal('103')); await page.fill('#tr-t', '1. Первов Пётр Петрович\n2. Вторых Василий Васильевич'); await page.click('[data-t="rosterok"]'); await W(300);
ok(await page.evaluate(() => tClass('103').length) === 2, 'список класса 103 не сохранён');
// задание классу 103: задачи темы 2, срок через неделю
await tnav(page, 'grades'); await W(300);
await page.evaluate(() => { const b = [...document.querySelectorAll('.tsec button, .ttabs button')].find(x => /Задания/.test(x.textContent)); if (b) b.click(); else { TLAB = 'asg'; render(); } }); await W(400);
ok(await page.locator('[data-t="asgnew"]').count() >= 1, 'нет кнопки «Новое задание»');
await page.locator('[data-t="asgnew"]').first().click(); await W(300);
await page.evaluate(() => { $('#asg-to').value = 'g:103'; $('#asg-what').value = 'task:2'; $('#asg-t').value = 'задачи 1–3'; });
await page.click('[data-t="asgok"]'); await W(300);
const own = await page.evaluate(() => asgOwn()); ok(own.length === 1 && own[0].to === 'g:103' && own[0].k === 'task' && own[0].v === 2 && own[0].due, 'задание не сохранено: ' + JSON.stringify(own));
ok(/Сделали/.test(await page.locator('#main').textContent()) && await noScroll(), 'таблица заданий без «Сделали» или не помещается'); await shot('t-asg');
const asgFile = await page.evaluate(() => JSON.stringify({ format: ASG_FMT, v: 1, at: new Date().toISOString(), by: 'Преподаватель', list: asgOwn() }));
// карточка курсанта и отчёт по классу
await page.evaluate(() => tStudentCard(tClass('103')[0].key)); await W(300);
ok(await page.locator('#modal .sc').count() === 1 && /Лабораторные работы/.test(await page.locator('#modal .sc').textContent()), 'карточка курсанта не открылась'); await shot('t-card');
await page.evaluate(() => { $('#modal').hidden = true; });
const rep = await page.evaluate(() => tReportHtml('103')); ok(/Итоговый экзамен/.test(rep) && /Лабораторных работ/.test(rep), 'отчёт по классу пуст');

// ---------- курсант ----------
await page.evaluate(() => { SCREEN = 'home'; render(); }); await W(300);
await page.fill('#np-fio', 'Первов Пётр Петрович'); await page.fill('#np-group', '103'); await page.fill('#np-pw', '1234'); await page.fill('#np-pw2', '1234');
await page.check('#np-eula'); await page.click('[data-d="register"]'); await W(600); await page.keyboard.press('Escape'); await W(300);
await page.evaluate(() => { if (typeof CORE_NOW !== 'undefined') { CORE_NOW = true; render(); } }); await W(200);   // «Ядро» 3.0.2: прежняя главная - вид «Все дела»
// цвета: основной - тёмная морская волна (с 2.24), терракотовый - только главная кнопка; фон-картинка только на главной; без стекла
const col = await page.evaluate(() => { const s = getComputedStyle(document.documentElement); return { acc: s.getPropertyValue('--acc').trim(), hot: s.getPropertyValue('--hot').trim() }; });
ok(/^#C2410C$/i.test(col.acc) && col.hot, 'основной цвет не оранжевый (2.24.1, светлая тема): ' + JSON.stringify(col));
const ctas = await page.evaluate(() => [...document.querySelectorAll('.btn.cta')].filter(e => e.offsetParent).length); ok(ctas === 1, 'на главной не одна оранжевая кнопка: ' + ctas);
ok(await page.evaluate(() => document.body.classList.contains('fz-art')), 'на главной нет фона с формулами');
ok(await page.evaluate(() => [...document.querySelectorAll('*')].every(e => { const v = getComputedStyle(e).backdropFilter; return !v || v === 'none'; })), 'осталось размытие (backdrop-filter)');
// главная: «Что делать сейчас» - сначала входной контроль
ok(/входной контроль/i.test(await page.locator('.fz-now .fz-nwm').textContent()), 'первым на главной не входной контроль');
// задание из файла
await page.evaluate(t => asgImport(t), asgFile); await W(400);
const mine = await page.evaluate(() => asgMine()); ok(mine.length === 1 && !mine[0].done, 'курсант не получил задание: ' + JSON.stringify(mine));
ok(/Задачи по теме 2/.test(await page.locator('.fz-now').textContent()), 'задания нет в «Что делать сейчас»'); await shot('s-home');
ok(await noScroll(), 'главная с заданием не помещается');
await page.evaluate(id => asgToggle(id), mine[0].id); await page.evaluate(() => render()); await W(300);
ok(await page.evaluate(() => asgMine()[0].done) && /Сделано заданий преподавателя: 1/.test(await page.locator('.fz-now').textContent()), 'отметка «Сделано» не работает');
await page.evaluate(() => { PAGE = 'labs'; render(); }); await W(300);
ok(await page.evaluate(() => !document.body.classList.contains('fz-art')), 'фон с формулами остался на рабочем экране');
// попытки экзаменов: 3, после трёх - закрыто, «+1 попытка» - ещё одна
ok(await page.evaluate(() => JSON.stringify(examTries(1))) === JSON.stringify({ lim: 3, used: 0, left: 3 }), 'по умолчанию не 3 попытки');
await page.evaluate(() => { const T = tsLoad(); for (let i = 0; i < 3; i++) T.att.unshift({ kind: 'exam', topic: 1, score: 40 + i, grade: 3, date: new Date().toISOString() }); tsSave(T); });
ok(/закончились/.test(await page.evaluate(() => examLock(1))), 'после трёх экзаменов попытки не закончились');
await page.evaluate(() => { PAGE = 'tests'; render(); }); await W(300);
ok(/0\/3/.test(await page.locator('.fz-topic [data-fz="exam"]').first().textContent()) && /закончились/.test(await page.locator('.fz-topic [data-fz="exam"]').first().getAttribute('title')), 'на «Тестах» нет «попытки закончились» (0/3 в кнопке)');
ok(await page.locator('.btn.cta').count() === 1 && /итоговый/i.test(await page.locator('.btn.cta').textContent()), 'на «Тестах» оранжевая не только кнопка итогового экзамена');
await page.evaluate(() => examBonus(PROFILE.id)); ok(await page.evaluate(() => examTries(1).left) === 1 && !(await page.evaluate(() => examLock(1))), '«+1 попытка» не дала попытку');
// задания в тренажёре «Электрические цепи»: амперметр 0,5 А - отметка сама
await page.evaluate(() => { PAGE = 'circuits'; render(); }); await W(1500);
ok(/Задания/.test(await page.locator('.sch-b').textContent()), 'в тренажёре нет кнопки «Задания»');
await page.evaluate(() => { for (const e of Object.values(EC.el)) if (e.t === 'amm') e.I = 0.5; }); await W(1200);
ok(await page.evaluate(() => !!simChDone().ec1), 'задание ec1 не засчитано'); await shot('s-circ');
// «В тренажёре» в конспекте темы 2 и видеоурок по кнопке
await page.evaluate(() => openNote('t2')); await W(1200);
ok(await page.locator('.sch-try').count() >= 1, 'в конспекте нет «В тренажёре»');
ok(await page.evaluate(() => { const v = document.getElementById('fz-video'); return !v || v.classList.contains('off'); }), 'видео в конспекте открыто сразу');
// лёгкий режим: переключатель в профиле
await page.evaluate(() => { PAGE = 'profile'; PTAB = 'set'; render(); }); await W(300);
const lite0 = await page.evaluate(() => document.body.classList.contains('fz-lite'));
await page.locator('#pf-lite').setChecked(!lite0); await W(200);
ok(await page.evaluate(() => document.body.classList.contains('fz-lite')) === !lite0, 'лёгкий режим не переключается');
// без прокрутки
for (const p of ['main', 'labs', 'tests', 'entry', 'tasks', 'sims', 'chat', 'profile']) {
  await page.evaluate(p => { PAGE = p; NOTE = ''; render(); }, p); await W(500);
  ok(await noScroll(), `страница «${p}» не помещается на 1366×768`);
}
await page.evaluate(() => { PAGE = 'main'; render(); }); await page.evaluate(() => setTheme(isLight() ? 'dark' : 'light')); await W(300); await shot('s-home-theme');
ok(await noScroll(), 'главная в другой теме не помещается');
ok(!errors.length, 'ошибки на странице: ' + errors.join('; '));
console.log('OK: 2.22 — задания преподавателя, попытки экзаменов, список класса, карточка, отчёт, задания в тренажёрах, лёгкий режим, цвета, без прокрутки');
await b.close();
