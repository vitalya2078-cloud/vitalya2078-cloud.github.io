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
  if (vw === 1366) {
    // школа: Помощник и готовые тексты говорят «ученик», вопрос про ученика понимается как про курсанта
    await page.click('[data-t="org-kind"][data-v="school"]'); await W(150);
    ok(await page.evaluate(() => orgTxt('Курсанты и курсантам; курсант забыл, у курсантов, с курсантом') === 'Ученики и ученикам; ученик забыл, у учеников, с учеником'), 'orgTxt: школа');
    await page.click('[data-hpbtn]'); await page.waitForSelector('#hp-q', { state: 'visible' }); await W(300);
    const k = await page.locator('.hp-m.a:not(.typing)').count(); await page.fill('#hp-q', 'как посмотреть работу ученика'); await page.keyboard.press('Enter');
    await page.waitForFunction(k => document.querySelectorAll('.hp-m.a:not(.typing)').length > k, k); await W(100);
    const ans = await page.locator('.hp-m.a:not(.typing)').last().innerText();
    ok(/учеников/.test(ans) && !/курсант/i.test(ans), 'Помощник в школе говорит не «ученик»: ' + ans);
    await page.keyboard.press('Escape'); await W(200);
    // морская тема: у школы по умолчанию выключена - нет «Флота класса», гражданские уровни вместо званий; галочка включает обратно
    const navS = await page.evaluate(() => [...document.querySelectorAll('[data-t="tlab"]')].map(x => x.dataset.v).join(','));
    ok(!navS.includes('fleet') && await page.evaluate(() => !orgNavy() && wowRanks()[0][1] === 'Новичок' && wowN().tab === 'Уровень и награды'), 'школа: морская тема не выключилась');
    await page.click('[data-t="org-navy"]'); await W(150);
    ok(await page.evaluate(() => orgNavy() && wowRanks()[0][1] === 'Матрос') && (await page.evaluate(() => [...document.querySelectorAll('[data-t="tlab"]')].map(x => x.dataset.v).join(','))).includes('fleet'), 'галочка морской темы не включила её');
    await page.click('[data-t="org-navy"]'); await W(150);
    // профиль уходит по сети училища: преподаватель пишет подписанный файл, компьютер ученика его принимает
    await page.evaluate(async () => { localStorage.setItem('fz-net-demo', '1'); NET.demo = true; await netSync(true); });
    const fs = await page.evaluate(() => localStorage.getItem('fz-net-demo-fs'));
    const m = JSON.parse(fs || '{}'), fo = Object.keys(m).find(k => k.startsWith('fzn-o-'));
    ok(fo && JSON.parse(m[fo]).org.kind === 'school', 'профиль не ушёл в сеть училища');
    const sp = await b.newPage({ viewport: { width: vw, height: vh } }); sp.on('pageerror', e => errors.push(e.message));
    await sp.goto('http://127.0.0.1:4180/', { waitUntil: 'networkidle' });
    await sp.evaluate(fs => { localStorage.clear(); localStorage.setItem('fz-net-demo', '1'); localStorage.setItem('fz-net-demo-fs', fs); }, fs);
    await sp.reload({ waitUntil: 'networkidle' }); await sp.waitForTimeout(400);
    await sp.evaluate(async () => { NET.demo = true; await netSync(true); }); await sp.waitForTimeout(200);
    ok(await sp.evaluate(() => orgP().kind === 'school' && who('np') === 'ученики' && JSON.parse(localStorage.getItem('fz-org')).from !== undefined), 'компьютер ученика не принял профиль');
    // подделка: изменённый файл без верной подписи не принимается
    const bad = JSON.parse(m[fo]); bad.org.kind = 'vuz'; bad.at = new Date(Date.now() + 60000).toISOString(); m[fo] = JSON.stringify(bad);
    await sp.evaluate(async fs => { localStorage.setItem('fz-net-demo-fs', fs); await netSync(true); }, JSON.stringify(m));
    ok(await sp.evaluate(() => orgP().kind === 'school'), 'принят подменённый профиль');
    // файл профиля (установка без сети): принимается с верной подписью, подменённый - нет
    const ftxt = await page.evaluate(() => orgFileText());
    await sp.evaluate(() => { localStorage.removeItem('fz-org'); ORG_C = null; });
    await sp.evaluate(t => orgImport(t), ftxt.replace('"school"', '"vuz"')); await sp.waitForTimeout(100);
    ok(await sp.evaluate(() => orgP().kind === 'vvmu'), 'принят подменённый файл профиля');
    await sp.evaluate(t => orgImport(t), ftxt); await sp.waitForTimeout(200);
    ok(await sp.evaluate(() => orgP().kind === 'school'), 'файл профиля не принят');
    // слова: класс / группа, училище, кафедра
    ok(await sp.evaluate(() => grpW('n') === 'класс' && orgW('g') === 'школы' && depW('g') === 'школы' && depAll() === 'всей школе' && grpTxt('Сводка по классу') === 'Сводка по классу' && grpTxt('Чат кафедры') === 'Чат школы'), 'школа: слова заведения');
    await sp.evaluate(() => { localStorage.setItem('fz-org', JSON.stringify({ kind: 'vuz', at: '2030-01-01' })); ORG_C = null; });
    ok(await sp.evaluate(() => grpW('a') === 'группу' && grpG('весь класс', 'вся группа') === 'вся группа' && orgW('g') === 'вуза' && depW('g') === 'кафедры' && grpTxt('Сводка по классу') === 'Сводка по группе' && grpTxt('Чат кафедры') === 'Чат кафедры'), 'вуз: слова заведения');
    await sp.evaluate(() => { localStorage.setItem('fz-org', JSON.stringify({ kind: 'college', at: '2030-01-01' })); ORG_C = null; });
    ok(await sp.evaluate(() => orgW('g') === 'колледжа' && depAll() === 'всему колледжу' && grpTxt('Чат кафедры') === 'Чат колледжа'), 'колледж: слова заведения');
    await sp.close();
    await page.evaluate(() => { localStorage.removeItem('fz-net-demo'); NET.demo = false; });
  }
  await page.close();
}
ok(!errors.length, 'ошибки страницы: ' + errors.join('; '));
console.log('OK: профиль учебного заведения (тип, название, слова в кабинете, УМК)');
await b.close();
