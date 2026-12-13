// «Вау» (2.14): заставка, звания и награды с церемонией, итог экзамена, рентген в ЛР, живые формулы,
// атмосфера РБМК, флот класса, живая чайка. Автоанимации включаются в тесте флагом localStorage fz-wow-test.
// Запуск: python3 lw3-desktop/build.py; сервер на 127.0.0.1:4180 (папка lw3-desktop/dist); node lw3-desktop/tests/e2e-wow.mjs
import { chromium } from 'playwright';
import path from 'node:path';

const BASE = process.env.BASE || 'http://127.0.0.1:4180/';
const SHOTS = process.env.SHOTS || '';
const browser = await chromium.launch(process.env.FZ_CHROME ? { executablePath: process.env.FZ_CHROME } : {});
const errors = [];
const must = (cond, msg) => { if (!cond) throw new Error(msg); };
const watch = p => { p.on('pageerror', e => errors.push(e.message)); p.on('console', m => { if (m.type() === 'error') errors.push(m.text()); }); p.on('dialog', d => d.accept()); };
const shot = async (p, name) => { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, `wow-${name}.png`) }); };
const register = async p => {
  await p.fill('#np-fio', 'Кравченко Виталий Артурович'); await p.fill('#np-group', '103'); await p.fill('#np-pw', '1234'); await p.fill('#np-pw2', '1234'); await p.check('#np-eula'); await p.press('#np-pw2', 'Enter');
  await p.waitForTimeout(300); await p.evaluate(() => { if (!$('#modal').hidden) closeModal(); });
};
try {
  // без флага (автотест) заставки нет - остальные тесты не ждут анимаций
  {
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 } }); const p = await ctx.newPage(); watch(p);
    await p.goto(BASE); await p.waitForTimeout(300);
    must(await p.locator('.wow-spl').count() === 0, 'заставка мешает автотестам');
    await ctx.close();
  }
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 } });
  const p = await ctx.newPage(); watch(p);
  await p.addInitScript(() => localStorage.setItem('fz-wow-test', '1'));
  await p.goto(BASE); await p.waitForTimeout(500);
  must(await p.locator('.wow-spl').count() === 1, 'нет заставки при запуске'); await shot(p, '1-splash');
  await p.waitForTimeout(2600); must(await p.locator('.wow-spl').count() === 0, 'заставка не ушла');
  await register(p);

  // звания и награды: вкладка профиля помещается без прокрутки
  await p.evaluate(() => { PAGE = 'profile'; PTAB = 'sum'; render(); });
  must(await p.locator('[data-d="ptab"][data-v="awards"]').count() === 1, 'нет вкладки «Звание и награды»');
  await p.click('[data-d="ptab"][data-v="awards"]');
  must(await p.locator('.wow-mi').count() === 12 && await p.locator('.wow-lad > div').count() === 11, 'нет медалей или лестницы званий');
  must(await p.evaluate(() => document.querySelector('.wow-kit h2').textContent === 'Матрос'), 'новичок не матрос');
  must(await p.evaluate(() => ui.main.scrollHeight <= ui.main.clientHeight + 2), 'вкладка наград не помещается на 1366×768');
  await shot(p, '2-awards');

  // экзамен на 100: звание «Матрос» и награда - церемония на главной
  await p.evaluate(() => { const T = tsLoad(); T.att.unshift({ kind: 'exam', topic: 1, score: 100, grade: 5, date: Date.now(), items: [], right: 30, n: 30, spent: 600, id: 'w1', no: 1 }); tsSave(T); PAGE = 'main'; render(); });
  await p.waitForSelector('.wow-cer', { timeout: 3000 });
  must(await p.evaluate(() => document.querySelector('.wow-crank').textContent === 'Старший матрос' && document.querySelectorAll('.wow-cmd .wow-md').length === 1), 'церемония без звания или наград');
  await p.waitForTimeout(900); await shot(p, '3-ceremony');
  await p.keyboard.press('Enter'); await p.waitForTimeout(400); must(await p.locator('.wow-cer').count() === 0, 'церемония не закрылась по Enter');
  await p.evaluate(() => render()); await p.waitForTimeout(700); must(await p.locator('.wow-cer').count() === 0, 'церемония повторилась');

  // итог экзамена: медаль по оценке, баллы считаются
  await p.evaluate(() => { TQ = { kind: 'exam', topic: 1, done: true, ids: [], ans: {}, result: { kind: 'exam', grade: 5, score: 94, items: [], topic: 1, right: 28, n: 30, spent: 610, id: 'x', no: 1 } }; SCREEN = 'test'; render(); });
  must(await p.locator('.wow-ex.gold').count() === 1, 'нет золотой медали за «5»');
  await p.waitForTimeout(1500); must(await p.evaluate(() => document.querySelector('.wow-exc .fz-big').textContent.trim() === '94'), 'баллы не досчитались');
  await shot(p, '4-exam');
  await p.evaluate(() => { TQ.result.grade = 2; TQ.result.score = 40; render(); }); must(await p.locator('.wow-ex.none').count() === 1, 'медаль за «2»');
  await p.evaluate(() => { TQ = null; SCREEN = 'labs'; PAGE = 'labs'; render(); });

  // рентген: ЛР 3, ЛР 2, ЛР 5; на защите (выводы) - выключен
  await p.click('[data-d="lab"][data-v="3"]'); await p.evaluate(() => { if (!$('#modal').hidden) closeModal(); L3S.max = 3; L3S.step = 2; render(); });
  must(await p.locator('[data-xray]').count() === 1, 'нет рентгена в ЛР 3');
  await p.click('[data-xray]'); await p.waitForTimeout(400); must(await p.evaluate(() => WX.on), 'рентген не включился'); await shot(p, '5-l3');
  await p.evaluate(() => { L3S.max = 4; L3S.step = 4; render(); });
  must(await p.evaluate(() => !WX.on && !document.querySelector('[data-xray]')), 'рентген на защите');
  await p.evaluate(() => { SCREEN = 'labs'; PAGE = 'labs'; render(); });
  await p.click('[data-d="lab"][data-v="2"]'); await p.evaluate(() => { if (!$('#modal').hidden) closeModal(); L2S.max = 3; L2S.step = 2; render(); });
  await p.click('[data-xray]'); await p.waitForTimeout(300); must(await p.evaluate(() => WX.on), 'рентген ЛР 2'); await shot(p, '6-l2');
  await p.click('[data-xray]'); must(await p.evaluate(() => !WX.on), 'рентген не выключился');
  await p.evaluate(() => { SCREEN = 'labs'; PAGE = 'labs'; render(); });
  await p.click('[data-d="lab"][data-v="5"]'); await p.evaluate(() => { if (!$('#modal').hidden) closeModal(); LES.max = 2; LES.step = 1; LES.rig.on = true; render(); });
  await p.waitForSelector('[data-xray]'); await p.click('[data-xray]'); await p.waitForTimeout(400);
  must(await p.evaluate(() => WX.on && WX.leW > 0 && WX.raf > 0), 'нет потока электронов в ЛР 5'); await shot(p, '7-l5');
  await p.click('[data-xray]');

  // живые формулы: кнопки под законами, ползунок меняет график
  await p.evaluate(() => { SCREEN = 'labs'; openNote('t5'); }); await p.waitForSelector('.lf-b', { timeout: 5000 });
  must(await p.locator('.lf-b').count() >= 5, 'мало живых формул в теме 5');
  await p.locator('.lf-b').first().click(); await p.waitForSelector('#lf-cv');
  const sl = p.locator('#modal input[type=range]').first(); const v0 = await p.locator('[data-lfv]').first().textContent();
  await sl.fill(await sl.getAttribute('max')); must(await p.locator('[data-lfv]').first().textContent() !== v0, 'ползунок не меняет величину');
  await p.mouse.move(683, 380); await p.waitForTimeout(100); await shot(p, '8-live');
  await p.keyboard.press('Escape');
  await p.evaluate(() => openNote('t4')); await p.waitForTimeout(800); must(await p.locator('.lf-b').count() >= 3, 'мало живых формул в теме 4');

  // чайка прилетает к ошибке
  await p.evaluate(() => { PAGE = 'main'; render(); const d = document.createElement('div'); d.className = 'fz-verdict bad'; d.textContent = 'ошибка'; d.style.cssText = 'position:fixed;left:500px;top:400px;padding:10px'; document.body.appendChild(d); toast('Неверно', 'bad'); });
  await p.waitForSelector('.wow-fly', { timeout: 2000 }); await p.waitForTimeout(300); await shot(p, '9-fly');
  await p.evaluate(() => document.querySelectorAll('.fz-verdict.bad').forEach(e => e.remove()));

  // РБМК: тревога и ночная смена
  await p.evaluate(async () => { await fzChunk('rbmk'); RBG = { S: { clock: 23 * 3600, P: .5 }, alarms: { pw: true }, ackA: {} }; SCREEN = 'rbmk'; });
  await p.waitForTimeout(600); must(await p.evaluate(() => document.body.classList.contains('rb-alarm') && document.body.classList.contains('rb-night')), 'нет тревоги или ночи на РБМК');
  await p.evaluate(() => { RBG.ackA.pw = true; RBG.S.clock = 12 * 3600; }); await p.waitForTimeout(600);
  must(await p.evaluate(() => !document.body.classList.contains('rb-alarm') && !document.body.classList.contains('rb-night')), 'тревога после квитирования');
  await p.evaluate(() => { RBG = null; SCREEN = 'labs'; render(); });

  // флот класса в кабинете преподавателя
  await p.evaluate(async () => { await fzChunk('work'); TLAB = 'fleet'; SCREEN = 'teacher'; render(); });
  must(await p.locator('.fz-ni[data-v="fleet"]').count() === 1, 'нет «Флота класса» в меню кабинета');
  must(await p.locator('#flt-cv').count() === 1, 'нет моря с кораблями'); await p.waitForTimeout(400); await shot(p, '10-fleet');
  await p.click('[data-flt="full"]'); must(await p.locator('#flt-full canvas').count() === 1, 'нет режима проектора'); await p.waitForTimeout(400); await shot(p, '11-projector');
  await p.keyboard.press('Escape'); await p.waitForTimeout(200); must(await p.locator('#flt-full').count() === 0, 'режим проектора не закрылся по Esc');

  must(!errors.length, 'ошибки на странице: ' + errors.join(' | '));
  console.log('e2e-wow: OK');
} finally { await browser.close(); }
