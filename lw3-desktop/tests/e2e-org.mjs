import { chromium } from 'playwright';
// Подготовка к расширению, этап Р1 (TODO п. 117): профиль учебного заведения - тип и название.
// По умолчанию всё как было (училище, курсанты, Нахимова); «Школа» - ученики, «Вуз» - студенты; своё название - в шапке меню и в УМК.
const ok = (c, m) => { if (!c) { console.error('FAIL:', m); process.exit(1); } };
const b = await chromium.launch(process.env.FZ_CHROME ? { executablePath: process.env.FZ_CHROME } : {});
const errors = [];
for (const [vw, vh] of [[1366, 768], [1920, 1080]]) {
  const page = await b.newPage({ viewport: { width: vw, height: vh } });
  page.on('pageerror', e => { errors.push(e.message); console.log('PERR', e.stack); }); const W = ms => page.waitForTimeout(ms);
  const noScroll = () => page.evaluate(() => { const m = document.querySelector('#main'); return !m || m.scrollHeight <= m.clientHeight + 2; });
  await page.goto('http://127.0.0.1:4180/', { waitUntil: 'networkidle' });
  await page.evaluate(() => localStorage.clear()); await page.reload({ waitUntil: 'networkidle' }); await W(500); await page.keyboard.press('Escape');
  // по умолчанию - училище, как раньше
  await page.click('[data-d="teacher"]'); await page.fill('#tp', 'test-teacher'); await page.click('[data-t="unlock"]'); await page.waitForFunction(() => SCREEN === 'teacher'); await W(300); await page.keyboard.press('Escape');
  ok(await page.evaluate(() => orgP().kind === 'vvmu' && who('np') === 'курсанты' && orgShort().includes('Нахимова') && ukData().vuz.includes('Нахимова') && ukData().city === 'Севастополь'), 'профиль по умолчанию не училище');
  const nav = () => page.evaluate(() => [...document.querySelectorAll('[data-t="tlab"]')].map(x => x.textContent.trim()).join('|'));
  ok((await nav()).includes('Работы курсантов'), 'в меню нет «Работы курсантов»');
  await page.evaluate(() => { TLAB = 'org'; render(); }); await W(200);
  ok(await page.$('[data-t="org-kind"][data-v="school"]'), 'нет вкладки «Учебное заведение»'); ok(await noScroll(), `прокрутка на вкладке «Учебное заведение» ${vw}`);
  await page.click('[data-t="org-kind"][data-v="school"]'); await W(200);
  ok(/Работы учеников/.test(await nav()) && /Ученики/.test(await nav()), 'школа: в меню не «ученики»');
  await page.fill('[data-org="short"]', 'Лицей № 1'); await page.press('[data-org="short"]', 'Tab'); await W(200);
  ok(await page.evaluate(() => orgShort() === 'Лицей № 1' && /Лицей № 1/.test(document.querySelector('#main').textContent)), 'своё название не сохранилось');
  ok(await page.evaluate(() => ukData().min.includes('просвещения') && !ukData().vuz.includes('Нахимова') && !ukData().city), 'УМК: реквизиты не по профилю школы');
  ok(await noScroll(), `прокрутка после выбора школы ${vw}`);
  await page.click('[data-t="org-kind"][data-v="vuz"]'); await W(200);
  ok(/Работы студентов/.test(await nav()) && await page.evaluate(() => grpW('a') === 'группу'), 'вуз: не «студенты»/«группа»');
  // пустое поле - значение по умолчанию; возврат к училищу возвращает всё как было
  await page.fill('[data-org="short"]', ''); await page.press('[data-org="short"]', 'Tab'); await W(100);
  await page.click('[data-t="org-kind"][data-v="vvmu"]'); await W(200);
  ok(await page.evaluate(() => orgShort().includes('Нахимова') && who('gp') === 'курсантов'), 'не вернулось к училищу');
  await page.close();
}
ok(!errors.length, 'ошибки страницы: ' + errors.join('; '));
console.log('OK: профиль учебного заведения (тип, название, слова в кабинете, УМК)');
await b.close();
