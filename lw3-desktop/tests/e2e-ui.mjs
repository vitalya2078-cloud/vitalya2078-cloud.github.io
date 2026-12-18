// «Физпрактикум» для Windows: меню, конспекты (формулы KaTeX), поиск Ctrl+K, полезные блоки, профиль, «О программе».
// Запуск: сервер на 127.0.0.1:4180 (lw3-desktop/dist); node lw3-desktop/tests/e2e-ui.mjs
import { chromium } from 'playwright';
const um = async s => { const l = page.locator(s).first(); if (!(await l.isVisible().catch(() => false)) && await page.locator('[data-d="umenu"]').count()) await page.click('[data-d="umenu"]'); await page.click(s); };
const BASE = process.env.BASE || 'http://127.0.0.1:4180/';
const b = await chromium.launch(process.env.FZ_CHROME ? { executablePath: process.env.FZ_CHROME } : {}); const page = await b.newPage({ viewport: { width: 1440, height: 900 } });
const errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => m.type() === 'error' && errors.push(m.text()));
const must = (c, m) => { if (!c) { console.error('FAIL:', m); process.exit(1); } };
const W = ms => page.waitForTimeout(ms);
const pick = async (sel, v) => { await page.click(`${sel} + button.fzs`); await page.waitForSelector('#fzs-pop'); const i = await page.$eval(sel, (s, v) => [...s.options].findIndex(o => o.value === v), v); await page.click(`#fzs-pop [data-fzsi="${i}"]`); await page.waitForTimeout(150); };
await page.goto(BASE, { waitUntil: 'networkidle' });
must(await page.locator('.fz-lfeat > div').count() === 4, 'на экране входа нет блока о программе');
await page.fill('#np-fio', 'Проверкин Пётр Петрович'); await page.fill('#np-group', '103'); await page.fill('#np-pw', '1234'); await page.fill('#np-pw2', '1234');
await page.click('[data-d="register"]'); await W(200); must(await page.evaluate(() => SCREEN === 'home' && !profiles().length), 'регистрация прошла без согласия с лицензионным соглашением');
await page.click('.fz-eula-ok [data-fz="eula"]'); await W(200); must((await page.locator('.fz-eula h4').count()) >= 8, 'нет текста лицензионного соглашения'); await page.keyboard.press('Escape'); await W(150);
await page.check('#np-eula'); await page.click('[data-d="register"]'); await W(400); await page.keyboard.press('Escape'); await W(800);
await page.evaluate(() => { if (typeof CORE_NOW !== 'undefined') { CORE_NOW = true; render(); } }); await W(200);   // «Ядро» 3.0.2: прежняя главная - вид «Все дела»
// главная: блоки, вопрос дня, перевод единиц
must(await page.locator('.fz-widgets .fz-w').count() >= 1 && await page.locator('.fz-now').count() === 1, 'на главной нет «Что делать сейчас» и «Вопроса дня»');
await page.click('.fz-wqo button >> nth=0'); await W(200); must(await page.locator('.fz-wq .fz-verdict').count() === 1, 'вопрос дня не проверяется');
must(await page.locator('.fz-mlabs .fz-ml').count() === await page.evaluate(() => labNums().length), 'на главной нет карточек работ');
await page.click('[data-d="page"][data-v="ref"]'); await W(300); for (const [k, n] of [['mat', 4], ['nuc', 3], ['greek', 1]]) { await page.click(`[data-d="reft"][data-v="${k}"]`); await W(150); must(await page.locator('.fz-page .fz-w').count() >= n, 'справочник пуст: ' + k); }
await page.click('[data-d="reft"][data-v="base"]'); await W(200);
await page.click('[data-d="uc-cat"][data-v="Скорость"]'); await pick('#uc-a', '1'); await pick('#uc-b', '0'); await page.fill('#uc-v', '36'); await W(100);
must((await page.textContent('#uc-r')).trim() === '10', 'перевод 36 км/ч → м/с неверен: ' + await page.textContent('#uc-r')); await page.click('[data-d="page"][data-v="main"]'); await W(300);
// меню: свернуть и развернуть
// от 1280 px меню по умолчанию с подписями (2.22); Ctrl+B сворачивает в значки, свёрнутое раскрывается при наведении, булавка закрепляет
// в виде «Ядро» меню - строкой сверху, сворачивать нечего: боковое меню проверяется в классическом виде
must(await page.evaluate(() => { const n = document.querySelector('.fz-nav'), r = n.getBoundingClientRect(); return !document.body.classList.contains('core') || (r.top === 0 && r.height < 100 && r.width > 1000); }), '«Ядро»: меню не строкой сверху');
await page.evaluate(() => { CORE.look = 'classic'; render(); }); await W(300);
await page.mouse.move(800, 450); await W(600);
must(await page.locator('.fz-app.mini').count() === 0 && await page.isVisible('.fz-nav [data-v="notes"] span, .fz-nav [data-v="notes"]'), 'на 1366 меню по умолчанию без подписей');
await page.keyboard.press('Control+b'); await W(200); must(await page.locator('.fz-app.mini').count() === 1, 'Ctrl+B не свернул меню');
await page.mouse.move(800, 450); await W(300); await page.hover('.fz-nav [data-v="notes"]'); await W(500); must(await page.locator('.fz-app.peek').count() === 1, 'меню не раскрылось при наведении');
await page.click('[data-d="navmini"]'); await W(200); must(await page.locator('.fz-app.mini, .fz-app.peek').count() === 0, 'булавка не закрепила меню');
await page.keyboard.press('Control+b'); await W(200); must(await page.locator('.fz-app.mini').count() === 1, 'Ctrl+B не свернул меню');
await page.keyboard.press('Control+b'); await W(200); must(await page.locator('.fz-app.mini').count() === 0, 'Ctrl+B не развернул меню');
await page.evaluate(() => { CORE.look = 'core'; render(); }); await W(300);
// «Что нового» и клик по названию
await um('[data-d="page"][data-v="profile"]'); await W(200); must(await page.locator('.fz-pstats .fz-pst').count() === 4, 'профиль без статистики');
await page.click('[data-d="brand"]'); await W(200); must(await page.evaluate(() => PAGE === 'main'), 'клик по названию не ведёт на главную');
must(await page.locator('.fz-new, [data-d="news"]').count() === 0, 'остался блок «Что нового»');
must(await page.evaluate(() => profiles()[0].eula && profiles()[0].eula.v === '1.2'), 'не записано принятие соглашения');
// конспекты: 9 тем и 14 ЛР училища (школьные - не показываются), формулы рисуются, оглавление
await page.click('[data-d="page"][data-v="notes"]'); await W(400);
must(await page.locator('.fz-ncard').count() === await page.evaluate(() => NOTES.notes.filter(noteShown).length) && await page.evaluate(() => NOTES.notes.filter(noteShown).length) === 23, 'показаны не все конспекты');
await page.click('[data-d="note"][data-v="t2"]'); await page.waitForFunction(() => document.querySelectorAll('.fz-note .katex').length > 50, null, { timeout: 8000 });
must(await page.locator('.fz-note .tx:not(.ok)').count() === 0, 'не все формулы нарисованы');
must(await page.locator('.rl-pop .fz-tl').count() > 8, 'нет оглавления');
// правая колонка всегда свёрнута: содержание и шпаргалка - всплывающими панелями, колонка не расширяется
{ const rw = () => page.evaluate(() => document.querySelector('.fz-rail').getBoundingClientRect().width);
  const w0 = await rw(); await page.click('.fz-rail [data-d="rpop"][data-v="toc"]'); await W(250);
  must(await page.locator('.rl-pop[data-pop="toc"]:visible').count() === 1 && await rw() === w0, 'содержание не открылось или колонка расширилась');
  await page.keyboard.press('Escape'); await W(150); must(await page.locator('.rl-pop:visible').count() === 0, 'Esc не закрыл панель');
  must(await page.locator('.fz-tb').count() === 1 && await page.locator('.fz-ntoc:not(.rl-pop)').count() === 0, 'нет шапки или осталась старая колонка оглавления'); }
// правая колонка: без повтора левого меню; погрешности, таймер, заметки
must(await page.locator('.fz-rail [data-d="search"], .fz-rail [data-v="ref"]').count() === 0, 'в правой колонке повторяются пункты левого меню');
await page.click('.fz-rail [data-v="err"]'); await page.fill('#fz-errin', '9,78 9,83 9,80 9,85 9,79'); await W(150);
must((await page.textContent('.rl-erres')).replace(/\s/g, '') === 'x=9,810±0,024', 'погрешности посчитаны неверно: ' + await page.textContent('.rl-erres'));
await page.click('.fz-rail [data-v="tmr"]'); await page.click('[data-tmr="5"]'); await page.click('[data-tmr="go"]'); await W(1300);
must(/^0[45]:\d\d$/.test((await page.textContent('.fz-rail .rl-tml')).trim()), 'таймер не идёт'); await page.click('[data-tmr="go"]'); await W(100);
must((await page.textContent('.fz-rail .rl-tml')).trim() === 'Таймер', 'таймер не остановился');
await page.click('.fz-rail [data-v="memo"]'); await page.keyboard.type('проверка'); must(await page.evaluate(() => lsGet(memoKey(), '')) === 'проверка', 'заметка не сохранилась');
await page.keyboard.press('Escape'); await W(150);
// шпаргалка: формулы не сжимаются в пустые строки при невысоком окне и видны на узком (оглавление тогда скрыто)
{ const vp = page.viewportSize(); await page.click('.fz-rail [data-d="rpop"][data-v="cheat"]'); await W(300); const cs = () => page.evaluate(() => { const L = [...document.querySelectorAll('.rl-pop .fz-cs')]; return L.length && L.every(c => c.getBoundingClientRect().height > 30 && c.querySelector('.katex')); });
  await page.setViewportSize({ width: 1280, height: 650 }); await page.waitForTimeout(300); must(await cs(), 'шпаргалка сжата при невысоком окне');
  await page.setViewportSize({ width: 1024, height: 700 }); await page.waitForTimeout(300); must(await cs(), 'шпаргалки нет на узком окне');
  await page.setViewportSize(vp); await page.waitForTimeout(200); await page.keyboard.press('Escape'); }
must(await page.evaluate(async () => { const v = document.querySelector('.fz-video video'); if (!v) return false; if (!v.canPlayType('video/mp4; codecs="avc1.640028"')) return true; /* открытый Chromium без H.264: сам файл не проверить */ if (v.readyState < 1) await new Promise(r => { v.onloadedmetadata = r; v.onerror = r; }); return v.duration > 240 && v.duration < 400 && !!v.poster; }), 'видеоурок темы не загружается');
// поиск
await page.keyboard.press('Control+k'); await W(200); must(await page.locator('#fz-sr:not([hidden])').count() === 1, 'Ctrl+K не открыл поиск');
await page.keyboard.type('закон джоуля'); await W(300); must(await page.locator('.fz-sri').count() > 0, 'поиск ничего не нашёл');
await page.keyboard.press('Enter'); await W(800); must(await page.evaluate(() => PAGE === 'notes' && NOTE === 't2'), 'результат поиска не открыл конспект');
await page.keyboard.press('Control+k'); await page.keyboard.type('момент инерции'); await W(300); await page.keyboard.press('Escape'); await W(100);
must(await page.locator('#fz-sr[hidden]').count() === 1, 'Esc не закрыл поиск');
// тесты → конспект темы, «О программе» → правовая информация
await page.click('[data-d="page"][data-v="tests"]'); await W(300); await page.click('[data-d="note"][data-v="t5"]'); await W(500); must(await page.evaluate(() => NOTE === 't5'), 'кнопка «Конспект» в тестах не работает');
await um('[data-d="page"][data-v="about"]'); await W(200); await page.click('[data-fz="legal"]'); await W(200); must(await page.locator('.fz-legal').count() === 1, 'нет правовой информации'); await page.keyboard.press('Escape');
must(!errors.length, 'ошибки в консоли: ' + errors.join(' | '));
console.log('PASS: интерфейс — вход, меню (Ctrl+B), главная (работы, вопрос дня), справочник (перевод единиц), без «Что нового», профиль, конспекты с формулами, поиск Ctrl+K, правовая информация.');
await b.close();
