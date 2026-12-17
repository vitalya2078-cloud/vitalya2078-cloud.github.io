import { chromium } from 'playwright';
// «Физпрактикум» 2.24: взгляд сеньор-дизайнера (TODO п. 92-98). Главная: «Что делать сейчас» крупно, работы - лентой номеров;
// «Тесты» - таблица по темам; крупный текст и контраст для проектора в профиле; видимый фокус с клавиатуры;
// таблицы кабинета - сортировка по столбцу (ещё раз - обратно), подсветка строки, закреплённая шапка; без прокрутки страницы.
const ok = (c, m) => { if (!c) { console.error('FAIL:', m); process.exit(1); } };
const b = await chromium.launch(process.env.FZ_CHROME ? { executablePath: process.env.FZ_CHROME } : {});
const errors = [];
const mk = async (w = 1366, h = 768) => { const p = await b.newPage({ viewport: { width: w, height: h } }); p.on('pageerror', e => errors.push(e.message)); return p; };
const noScroll = p => p.evaluate(() => ui.main.scrollHeight <= ui.main.clientHeight + 2 && document.scrollingElement.scrollHeight <= innerHeight + 2);

for (const [w, h, theme] of [[1366, 768, 'light'], [1920, 1080, 'dark']]) {
  const page = await mk(w, h), W = ms => page.waitForTimeout(ms);
  await page.goto('http://127.0.0.1:4180/', { waitUntil: 'networkidle' });
  await page.evaluate(t => { try { localStorage.setItem('fz-theme', t); } catch (e) {} }, theme);
  await page.fill('#np-fio', 'Дизайнов Денис Денисович'); await page.fill('#np-group', '104'); await page.fill('#np-pw', '1234'); await page.fill('#np-pw2', '1234');
  await page.check('#np-eula'); await page.click('[data-d="register"]'); await W(500); await page.keyboard.press('Escape'); await W(500);
  await page.evaluate(t => { document.documentElement.dataset.theme = t; }, theme);
  // главная: «Что делать сейчас», лента 14 работ, без отдельной плитки «Прогресс»
  ok(await page.locator('.fz-hero .fz-now').count() === 1, 'нет «Что делать сейчас» на главной');
  ok(await page.locator('.fz-labst .fz-mlabs .fz-ml').count() === 14, 'на главной не 14 работ');
  ok(/0 из 14 защищено/.test(await page.locator('.fz-labst .fz-lsp').textContent()), 'нет строки «N из 14 защищено»');
  ok(await page.locator('.fz-labst img').count() === 0, 'в ленте работ картинки');
  const rows1 = await page.evaluate(() => new Set([...document.querySelectorAll('.fz-mlabs .fz-ml')].map(e => Math.round(e.getBoundingClientRect().top))).size);
  const core = await page.evaluate(() => document.body.classList.contains('core'));   // «Ядро»: лента - одной строкой кружков на любом экране
  ok(w < 1500 || core ? rows1 === 1 : rows1 === 2, `лента работ: строк ${rows1} на ${w}×${h}`);
  ok(await noScroll(page), `главная с прокруткой ${w}×${h}`);
  // «Тесты» - таблица: строка на тему, конспект по названию, две кнопки
  await page.evaluate(() => { PAGE = 'tests'; SCREEN = 'labs'; render(); }); await W(400);
  ok(await page.locator('table.fz-ttab tr.fz-topic').count() === 9, '«Тесты» не таблицей из 9 тем');
  const r1 = page.locator('tr.fz-topic').first();
  ok(await r1.locator('.fz-ttl').count() === 1 && /из \d+/.test(await r1.locator('.fz-ttp').textContent()) && await r1.locator('.fz-tta button').count() >= 2, 'строка темы неполная');
  ok(await noScroll(page), `«Тесты» с прокруткой ${w}×${h}`);
  await r1.locator('.fz-ttl').click(); await W(300);
  ok(await page.evaluate(() => PAGE === 'notes' && NOTE === 't1'), 'название темы не открывает конспект');
  // профиль: крупный текст и контраст для проектора
  await page.evaluate(() => { PAGE = 'profile'; PTAB = 'set'; SCREEN = 'labs'; render(); }); await W(300);
  await page.check('#pf-big'); await page.check('#pf-hc'); await W(200);
  ok(await page.evaluate(() => document.body.classList.contains('fz-lg') && document.body.classList.contains('fz-hc') && localStorage.getItem('fz-big') !== null), 'крупный текст или контраст не включились');
  ok(await page.evaluate(() => getComputedStyle(document.body).getPropertyValue('--tx').trim()) === (theme === 'light' ? '#000000' : '#FFFFFF'), 'контраст для проектора не меняет цвет текста');
  ok(await noScroll(page), `настройки с прокруткой ${w}×${h}`);
  for (const p of ['main', 'tests']) { await page.evaluate(p => { PAGE = p; render(); }, p); await W(300); ok(await noScroll(page), `${p} с прокруткой в крупном режиме ${w}×${h}`); }
  await page.evaluate(() => { PAGE = 'tests'; render(); }); await W(200); await page.click('.fz-tta button >> nth=0'); await W(500);
  ok(parseFloat(await page.evaluate(() => getComputedStyle(document.querySelector('.fz-q')).fontSize)) >= 21, 'вопрос теста не крупнее в крупном режиме');
  ok(await noScroll(page), `вопрос теста с прокруткой в крупном режиме ${w}×${h}`);
  // видимый фокус с клавиатуры
  await page.keyboard.press('Tab'); await page.keyboard.press('Tab'); await W(100);
  ok(await page.evaluate(() => { const a = document.activeElement; return a && a !== document.body && parseFloat(getComputedStyle(a).outlineWidth) >= 3; }), 'фокус с клавиатуры не виден');
  await page.close();
}

/* ---------- кабинет: сортировка таблиц ---------- */
const page = await mk(), W = ms => page.waitForTimeout(ms);
await page.goto('http://127.0.0.1:4180/', { waitUntil: 'networkidle' });
await page.evaluate(() => { [['Яковлев Ян', '101', '2026-09-03'], ['Абрамов Антон', '103', '2026-09-01'], ['Миронов Марк', '102', '2026-09-02']].forEach(([f, g, d]) => { const p = addProfile(f, g); const L = store.get(PKEY, []); const x = L.find(q => q.id === p.id); if (x) { x.created = d; store.set(PKEY, L); } }); });
await page.click('[data-d="teacher"]'); await page.fill('#tp', 'test-teacher'); await page.click('[data-t="unlock"]'); await page.waitForFunction(() => SCREEN === 'teacher'); await W(300); await page.keyboard.press('Escape');
await page.evaluate(() => { TLAB = 'acc'; render(); }); await page.waitForSelector('table.tt-s'); await W(200);
const col = i => page.evaluate(i => [...document.querySelectorAll('table.tt-s tr')].slice(1).map(r => r.cells[i].textContent.replace(/^[А-ЯЁ]{1,3}(?=[А-ЯЁ][а-яё])/, '').trim().split(/\s/)[0]), i);
const th = i => page.locator('table.tt-s tr').first().locator('th').nth(i);
ok(await page.locator('table.tt-s th.ts').count() >= 3, 'заголовки таблицы курсантов не сортируются');
await th(0).click(); ok((await col(0)).join() === 'Абрамов,Миронов,Яковлев', 'сортировка по ФИО: ' + await col(0));
ok(await th(0).evaluate(e => e.classList.contains('ts-up')), 'нет стрелки сортировки');
await th(0).click(); ok((await col(0)).join() === 'Яковлев,Миронов,Абрамов', 'обратная сортировка по ФИО');
await th(1).click(); ok((await col(1)).join() === '101,102,103', 'сортировка по классу: ' + await col(1));
await th(2).click(); ok((await col(0)).join() === 'Абрамов,Миронов,Яковлев', 'сортировка по дате регистрации: ' + await col(0));
await page.evaluate(() => render()); await W(200);
ok((await col(0)).join() === 'Абрамов,Миронов,Яковлев' && await th(2).evaluate(e => e.classList.contains('ts-up')), 'порядок сбился после перерисовки');
ok(await page.evaluate(() => getComputedStyle(document.querySelector('table.tt-s th')).position) === 'sticky' && await page.evaluate(() => getComputedStyle(document.querySelector('table.tt-s').closest('.card')).overflow) !== 'hidden', 'шапка таблицы не закреплена');
ok(await noScroll(page), 'курсанты с прокруткой');
ok(!errors.length, 'ошибки страницы: ' + errors.join('; '));
console.log('OK: 2.24 - главная, «Тесты» таблицей, крупный текст, контраст, фокус, сортировка таблиц кабинета');
await b.close();
