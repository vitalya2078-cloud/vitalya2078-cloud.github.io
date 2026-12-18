import { chromium } from 'playwright';
// «Физпрактикум» 3.0.2: экраны «Ядра» по концепту - конспект («Чтение / На проектор», вкладки занятий, «Занятие N из M»),
// поиск в справочнике, обзор темы, «Внешний вид», «Класс сейчас» с вызовом преподавателя, журнал, пульт РБМК.
const ok = (c, m) => { if (!c) { console.error('FAIL:', m); process.exit(1); } };
const b = await chromium.launch(process.env.FZ_CHROME ? { executablePath: process.env.FZ_CHROME } : {});
const errors = [];
const mk = async (demo, w = 1366, h = 768) => { const p = await b.newPage({ viewport: { width: w, height: h } }); p.on('pageerror', e => errors.push(e.message));
  if (demo) await p.addInitScript(() => { if (!sessionStorage.getItem('_d')) { localStorage.setItem('fz-net-demo', '1'); sessionStorage.setItem('_d', '1'); } }); return p; };
const noScroll = p => p.evaluate(() => ui.main.scrollHeight <= ui.main.clientHeight + 2 && document.scrollingElement.scrollHeight <= innerHeight + 2);
const reg = async (p, fio, g) => { await p.goto('http://127.0.0.1:4180/', { waitUntil: 'networkidle' });
  await p.fill('#np-fio', fio); await p.fill('#np-group', g); await p.fill('#np-pw', '1234'); await p.fill('#np-pw2', '1234');
  await p.check('#np-eula'); await p.click('[data-d="register"]'); await p.waitForTimeout(500); await p.keyboard.press('Escape'); await p.waitForTimeout(300); };

const page = await mk(false), W = ms => page.waitForTimeout(ms);
await reg(page, 'Ядров Яков Ярославович', '31');
ok(await page.evaluate(() => coreOn()), 'вид «Ядро» не включён');

/* конспект: переключатель, вкладки занятий, строка внизу, проектор */
await page.evaluate(() => { SCREEN = 'labs'; openNote('t4'); }); await W(1500);
ok(await page.isVisible('.fz-nhead .cx-nseg [data-core-nv="p"]'), 'нет «На проектор» в шапке конспекта');
const les = await page.evaluate(() => [document.querySelectorAll('.cx-ltabs button').length, document.querySelectorAll('.fz-note h2.les').length]);
ok(les[0] > 1 && les[0] === les[1], `вкладок занятий ${les[0]}, занятий ${les[1]}`);
ok(await page.evaluate(() => !!document.querySelector('.fz-note .tn') && [...document.querySelectorAll('.fz-note .tn')].every(x => !x.offsetHeight)), 'пометки преподавателя видны курсанту');
await page.evaluate(() => { ui.main.scrollTop = ui.main.scrollHeight * .45; }); await W(500);
const foot = await page.evaluate(() => document.querySelector('.cx-nfoot b').textContent);
ok(new RegExp(`^Занятие [2-9] из ${les[1]}$`).test(foot), `строка внизу: «${foot}»`);
ok(await page.evaluate(() => document.querySelector('.cx-ltabs button.on') === document.querySelectorAll('.cx-ltabs button')[+document.querySelector('.cx-nfoot b').textContent.split(' ')[1] - 1]), 'вкладка занятия не совпадает со строкой внизу');
await page.click('.cx-nfp'); await W(600);
ok(await page.evaluate(() => document.body.classList.contains('cx-proj') && !document.querySelector('.fz-nav').offsetHeight && parseFloat(getComputedStyle(document.querySelector('.fz-note')).fontSize) >= 24), 'режим проектора');
ok(await page.evaluate(() => document.querySelector('.cx-nfoot b').textContent) === foot, 'проектор открылся не с того занятия');
await page.keyboard.press('ArrowRight'); await W(300); await page.keyboard.press('Escape'); await W(300);
ok(await page.evaluate(() => !document.body.classList.contains('cx-proj') && document.querySelector('.fz-nav').offsetHeight > 0), 'Esc не закрыл проектор');

/* справочник: поиск по формулам, величинам, постоянным */
await page.evaluate(() => { PAGE = 'ref'; SCREEN = 'labs'; render(); }); await W(300);
await page.fill('#fz-refq', 'сила тока'); await W(1500);
ok(await page.evaluate(() => document.querySelectorAll('.fz-rfl .fz-rfr').length) > 0, 'поиск в справочнике ничего не нашёл');
ok(await noScroll(page), 'справочник с поиском прокручивается');

/* обзор темы и «Внешний вид» */
await page.evaluate(() => { PAGE = 'main'; render(); }); await W(400);
// кнопка «Обзор темы» - или (главная тесная, тема ужата до круга тем) выбранная тема ещё раз
if (await page.isVisible('[data-core-ov="1"]')) await page.click('[data-core-ov="1"]'); else await page.click('.cx-dial button.on'); await W(500);
ok(await page.evaluate(() => !!document.querySelector('.cx-ov .cx-ovl') && document.body.classList.contains('cx-ovm')), 'нет обзора темы');
ok(await noScroll(page), 'обзор темы прокручивается');
await page.keyboard.press('Escape'); await W(300);
ok(!(await page.evaluate(() => !!document.querySelector('.cx-ov'))), 'Esc не закрыл обзор темы');
await page.evaluate(() => { PAGE = 'profile'; PTAB = 'look'; render(); }); await W(400);
ok(await page.evaluate(() => document.querySelectorAll('.cx-look .cx-lrow').length >= 4), 'нет вкладки «Внешний вид»');
ok(await page.evaluate(() => !!document.querySelector('.cx-look [data-v="sys"]') && !!document.querySelector('.cx-look [data-v="2"]')), 'нет «Как в Windows» или «Для проектора»');

/* главная: тема крупно, строка «сейчас», «Все дела» открывает прежнюю главную */
await page.evaluate(() => { PAGE = 'main'; CORE_NOW = false; render(); }); await W(400);
ok(await page.isVisible('.cx-now'), 'нет строки «сейчас» на главной');
ok(await noScroll(page), 'главная прокручивается');
if (await page.isVisible('.cx-now [data-core-now="1"]')) { await page.click('.cx-now [data-core-now="1"]'); await W(300);
  ok(await page.evaluate(() => CORE_NOW && !!document.querySelector('.cx-nowb')), '«Все дела» не открыли список дел');
  await page.click('.cx-nowb'); await W(300); ok(await page.evaluate(() => !CORE_NOW), '«Курс» не вернул главную'); }

/* тренажёры: переключатель внизу, главное число крупно */
await page.evaluate(() => { PAGE = 'gas'; render(); }); await W(1500);
ok(await page.evaluate(() => (document.querySelector('#cx-simsw button.on') || {}).textContent) === 'Газ в цилиндре', 'нет переключателя тренажёров внизу');
ok(await page.evaluate(() => parseFloat(getComputedStyle(document.querySelector('.op-res .op-nums > div:first-child b')).fontSize) >= 28), 'главное число тренажёра не крупное');
ok(await noScroll(page), 'тренажёр с переключателем прокручивается');
await page.click('#cx-simsw [data-v="waves"]'); await W(1200);
ok(await page.evaluate(() => PAGE === 'waves' && document.querySelector('#cx-simsw button.on').dataset.v === 'waves'), 'переключатель не открыл другой тренажёр');
await page.evaluate(() => { PAGE = 'main'; render(); }); await W(200);
ok(await page.evaluate(() => !document.getElementById('cx-simsw')), 'переключатель тренажёров остался вне тренажёров');

/* пульт РБМК: мощность крупно */
await page.evaluate(() => fzChunk('rbmk').then(() => rbStart('free'))); await W(1500);
ok(await page.evaluate(() => parseFloat(getComputedStyle(document.querySelector('.rb-big > div:first-child b')).fontSize) >= 40), 'мощность РБМК не крупная');
await page.keyboard.press('Enter'); await W(600);   // памятка смены
ok(await page.isVisible('#rb-sumw') && /\d/.test(await page.textContent('#rb-sP')), 'РБМК: нет вида «Обзор»');
await page.click('#rb-saz'); await W(200);
ok(await page.evaluate(() => window.__rb.G.cover && !window.__rb.G.S.az), 'АЗ-5 в обзоре: первый щелчок должен открыть крышку');
await page.click('#rb-saz'); await W(200); ok(await page.evaluate(() => window.__rb.G.S.az), 'АЗ-5 в обзоре не сработала');
await page.click('[data-rb="view"][data-v="2d"]'); await W(200); ok(await page.isVisible('.rb-grid') && !(await page.isVisible('#rb-sumw')), 'вкладка 2D не открыла пульт');
await page.evaluate(() => rbExit()); await W(300);

/* сеть (демо): курсант зовёт преподавателя - у преподавателя загорается плитка в «Классе сейчас» */
const p2 = await mk(true);
await reg(p2, 'Зовущий Захар Захарович', '31');
await p2.evaluate(() => openLab(8)); await p2.waitForTimeout(1000);
ok(await p2.isVisible('[data-d="callt"]'), 'нет кнопки «Позвать» в работе');
await p2.click('[data-d="callt"]'); await p2.waitForTimeout(800);
ok(await p2.evaluate(() => { const n = netNow(); return n.k === 'lab' && n.n === 8 && !!n.help; }), 'вызов не попал в «где я сейчас»');
await p2.evaluate(() => { SCREEN = 'home'; render(); }); await p2.waitForTimeout(300);
await p2.click('[data-d="teacher"]'); await p2.fill('#tp', 'test-teacher'); await p2.click('[data-t="unlock"]'); await p2.waitForTimeout(800); await p2.keyboard.press('Escape');
await p2.evaluate(() => netSync(true)); await p2.waitForTimeout(600);
await p2.evaluate(() => { TLAB = 'now'; render(); }); await p2.waitForTimeout(600);
ok(await p2.evaluate(() => [...document.querySelectorAll('.cn-t.help')].some(t => /Зовущий/.test(t.textContent) && /ЛР 8 · шаг 1/.test(t.textContent))), 'плитка курсанта не горит в «Классе сейчас»');
ok(await p2.evaluate(() => !document.querySelector('.cn-demo')), 'при данных из сети показан демо-класс');
ok(await noScroll(p2), '«Класс сейчас» прокручивается');
await p2.click('.cn-acts [data-cn="proj"]'); await p2.waitForTimeout(300);
ok(await p2.evaluate(() => document.body.classList.contains('cn-proj')) && await p2.isVisible('.cn-px'), '«Показать на проекторе» не включил показ');
await p2.keyboard.press('Escape'); await p2.waitForTimeout(300); ok(await p2.evaluate(() => !document.body.classList.contains('cn-proj')), 'Esc не закрыл показ класса');
// конспект у преподавателя: «Ученик / Преподаватель / На проектор»
await p2.evaluate(() => { TLAB = 'knotes'; KNV = 't4'; render(); }); await p2.waitForTimeout(1200);
const tn = () => p2.evaluate(() => [...document.querySelectorAll('.kn-tview .fz-note .tn')].filter(x => x.offsetHeight).length);
ok(await tn() > 0, 'преподаватель не видит своих пометок');
await p2.click('[data-core-nv="s"]'); await p2.waitForTimeout(200); ok(await tn() === 0, '«Ученик» показывает пометки преподавателя');
await p2.click('[data-core-nv="t"]'); await p2.waitForTimeout(200);
await p2.click('[data-core-nv="p"]'); await p2.waitForTimeout(400); ok(await tn() === 0, 'на проекторе видны пометки преподавателя');
await p2.keyboard.press('Escape'); await p2.waitForTimeout(200); ok(await tn() > 0, 'после проектора пометки преподавателя пропали');

ok(!errors.length, 'ошибки на странице: ' + errors.slice(0, 3).join(' | '));
console.log('PASS: экраны «Ядра» 3.0.2 - конспект и проектор, справочник, обзор темы, «Класс сейчас», РБМК');
await b.close();
