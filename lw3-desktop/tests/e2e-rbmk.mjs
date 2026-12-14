// Тренажёр «Пульт РБМК-1000»: раздел, свободная смена, карьера (смена 1 открывает смену 2), «Ночь 26 апреля» — оба исхода.
// Запуск: сервер на 127.0.0.1:4180 (lw3-desktop/dist); node lw3-desktop/tests/e2e-rbmk.mjs   (SHOTS=папка — снимки)
import { chromium } from 'playwright';
const BASE = process.env.BASE || 'http://127.0.0.1:4180/', SHOTS = process.env.SHOTS;
const b = await chromium.launch(process.env.FZ_CHROME ? { executablePath: process.env.FZ_CHROME } : {}); const page = await b.newPage({ viewport: { width: 1366, height: 768 } });
const errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => m.type() === 'error' && errors.push(m.text()));
const must = (c, m) => { if (!c) { console.error('FAIL:', m); process.exit(1); } };
const W = ms => page.waitForTimeout(ms);
const shot = async n => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/rbmk-${n}.png` }); };
const G = () => page.evaluate(() => { const g = window.__rb.G; if (!g) return null; const S = g.S; return { P: S.P, ozr: window.__rb.RB.ozr(S), az: S.az, broken: S.broken && S.broken.kind, done: g.done, step: g.hist && g.hist.step, t: g.t }; });
const tick = (sec, step = 1) => page.evaluate(([s, d]) => { for (let i = 0; i < s / d; i++) window.__rb.tick(d); }, [sec, step]);
const rec = () => page.evaluate(() => store.get(workKey(PROFILE.id) + '-rbmk', null));

await page.goto(BASE, { waitUntil: 'networkidle' });
await page.fill('#np-fio', 'Проверкин Пётр Петрович'); await page.fill('#np-group', '103'); await page.fill('#np-pw', '1234'); await page.fill('#np-pw2', '1234');
await page.check('#np-eula'); await page.click('[data-d="register"]'); await W(400); await page.keyboard.press('Escape'); await W(400);

// раздел
await page.click('.fz-nav [data-d="page"][data-v="sims"]'); await W(300); await page.click('.sm-card[data-v="rbmk"]'); await W(300);
must(await page.locator('.rb-mode').count() === 3, 'нет режимов тренажёра');
must(await page.locator('.rb-shc').count() === 7 && await page.locator('.rb-shc:disabled').count() === 6, 'карьера: должна быть открыта только смена 1');
await page.click('.rb-mode.help'); await W(200); must(await page.locator('#modal .rb-help > div').count() >= 6, 'нет справки о РБМК'); await page.keyboard.press('Escape'); await W(150);
await shot('land');

// 1. свободная смена: пульт, ход времени, АЗ-5 под крышкой
await page.click('[data-rb="start"][data-m="free"]'); await W(300);
must(await page.locator('#rb-ov .rb-dlg').count() === 1, 'нет вводного окна смены');
await page.keyboard.press('Enter'); await W(300);
for (const id of ['rb-core', 'rb-chart', 'rb-axial', 'rb-press']) must(await page.locator('#' + id).count() === 1, 'на пульте нет ' + id);
must(await page.locator('.rb-pump').count() === 8, 'на пульте не 8 ГЦН');
await tick(90); await W(300);
let g = await G(); must(!g.az && g.P > 0.85 && g.P < 1.1 && !g.broken, 'свободная смена: реактор не держит мощность с АР ' + JSON.stringify(g));
must((await page.textContent('#rb-pt')).replace(/\s/g, '').length >= 3, 'не показывается мощность');
// клавиши: W выводит стержни РР
await page.evaluate(() => { const G = window.__rb.G; G.stuck = 0; G.nextFault = 999; });
const rr0 = await page.evaluate(() => window.__rb.G.S.rods.RR); await page.keyboard.down('w'); await W(1200); await page.keyboard.up('w'); const rr1 = await page.evaluate(() => window.__rb.G.S.rods.RR);
must(rr1 < rr0, 'клавиша W не выводит стержни РР');
await shot('free');
// живые подсказки: по умолчанию выключены, есть предложение включить; L включает; подсказка подсвечивает кнопку
must(await page.locator('#rb-hnudge').isVisible() && !(await page.locator('#rb-hint').isVisible()), 'подсказки должны быть выключены и предложены');
await page.keyboard.press('l'); await page.evaluate(() => { window.__rb.G.target = 0.7; }); await W(1300);
must(await page.locator('#rb-hint').isVisible() && await page.locator('.rb-hl').count() >= 1, 'подсказка не появилась или не подсветила кнопку');
must(await page.evaluate(() => window.__rb.G.usedHints === true), 'включённые подсказки не отмечены для оценки');
await shot('hint'); await page.keyboard.press('l'); await page.evaluate(() => { window.__rb.G.target = 1; }); await W(700);
must(!(await page.locator('#rb-hint').isVisible()), 'подсказка не скрылась после выключения');
// электрическая часть: вкладка, перевод секции 6 кВ на резерв, включение ТГ только по синхроноскопу
await page.click('[data-rb="view"][data-v="elec"]'); await W(500);
must(await page.locator('#rb-elcv').count() === 1 && /кА/.test(await page.textContent('#rb-elr0')), 'нет вкладки «Электрика» или показаний генератора');
await page.click('[data-rb="sec"][data-v="0"]'); await W(200); must(await page.evaluate(() => window.__rb.G.E.sec[0] === 'res'), 'секция 6 кВ не перевелась на резерв');
await page.click('[data-rb="sec"][data-v="0"]'); await W(200);
await page.click('#rb-tgsw1'); await W(200); must(await page.evaluate(() => !window.__rb.G.S.tg[1].on), 'ТГ-8 не отключился');
await page.evaluate(() => { window.__rb.G.E.tg[1].sync = false; }); await page.dispatchEvent('#rb-tgsw1', 'click'); await W(100);
must(await page.evaluate(() => !window.__rb.G.S.tg[1].on), 'ТГ-8 включился без синхронизма');
// панель электрики кликабельна: квадрат секции 6 кВ № 2 переводит её на резерв и обратно
const ex0 = await page.evaluate(() => window.__rb.G.E.sec[1]);
await page.evaluate(() => document.querySelector('#rb-elcv').scrollIntoView({ block: 'center' })); await W(100);
const exy = await page.evaluate(() => { const r = document.querySelector('#rb-elcv').getBoundingClientRect(); return [r.left + RB_ELP.sec[1][0] / 2172 * r.width, r.top + RB_ELP.sec[1][1] / 724 * r.height]; });
await page.mouse.click(exy[0], exy[1]); await W(150); must(await page.evaluate(() => window.__rb.G.E.sec[1]) !== ex0, 'щелчок по панели электрики не переключил секцию');
await page.mouse.click(exy[0], exy[1]); await W(150);
// пульт СИУР в 3D: каждая клавиша и крутилка — команда (проверяем разметку без видеокарты)
must(await page.evaluate(() => { const S = window.__rb.G.S, h = r3CtlAt('con', 116, 140); if (!h || h[0].id !== 'gcn0') return false; const on = S.pumps[0].on; r3CtlClick(h); const ok = S.pumps[0].on === !on; r3CtlClick(h); return ok && S.pumps[0].on === on; }), 'клавиша ГЦН-1 на пульте не работает');
must(await page.evaluate(() => { const S = window.__rb.G.S, s0 = S.ar.set; r3CtlClick(r3CtlAt('con', 620, 195)); const up = S.ar.set > s0; r3CtlClick(r3CtlAt('con', 540, 195)); return up && Math.abs(S.ar.set - s0) < 1e-9; }), 'крутилка уставки АР не работает');
must(await page.evaluate(() => { const L = r3Ctls(); return ['con', 'pan'].every(f => L.filter(c => c.f === f).every(c => (c.cmd || c.hold || c.lampOnly) && c.tip())) && L.length >= 40; }), 'не у всех элементов пульта есть действие и подсказка');
// квитирование: сирена смолкает, сигнал остаётся, новая тревога снова включает сирену
await page.evaluate(() => { const G = window.__rb.G; G.S.tg[1].on = true; G.S.p = 7.5; window.__rb.tick(0.25); });
must(await page.evaluate(() => window.__rb.G.alarms.press && window.__rb.G._sir), 'нет тревоги по давлению');
await page.evaluate(() => r3Cmd('ack')); await page.evaluate(() => { window.__rb.G.S.p = 7.5; window.__rb.tick(0.25); });
must(await page.evaluate(() => window.__rb.G.alarms.press && !window.__rb.G._sir && window.__rb.G.ackA.press), 'квитирование не сняло сирену');
await page.evaluate(() => { const G = window.__rb.G; G.S.p = 7; window.__rb.tick(1); });
await shot('elec'); await page.evaluate(() => { window.__rb.G.S.tg[1].on = true; }); await page.click('[data-rb="view"][data-v="2d"]'); await W(300);
await page.dispatchEvent('[data-rb="az"]', 'click'); await W(150); must(!(await G()).az, 'АЗ-5 нажалась без открытой крышки');
await page.click('[data-rb="cover"]'); await W(400); await page.click('[data-rb="az"]'); await W(100);
must((await G()).az, 'АЗ-5 не сработала'); await tick(25, 0.25); await W(400);
must(await page.locator('#rb-ov .rb-dlg h2').textContent() === 'Реактор заглушен защитой', 'нет итога после АЗ-5 в свободной смене');
must(((await rec()) || {}).free > 60, 'не сохранён рекорд свободной смены');
await page.click('#rb-ov [data-rb="exit"]'); await W(300);

// 2. карьера: смена 1 (АР заблокирован) — держим мощность, смена сдаётся, открывается смена 2
await page.click('[data-rb="start"][data-m="career"][data-k="0"]'); await W(300); await page.keyboard.press('Enter'); await W(200);
must(await page.locator('#rb-arbtn').isDisabled(), 'в смене 1 АР должен быть заблокирован');
await tick(160); await W(300); g = await G();
must(g.done === 'done', 'смена 1 не закончилась ' + JSON.stringify(g));
must(/Смена сдана/.test(await page.textContent('#rb-ov h2')), 'нет итога смены 1');
await page.click('#rb-ov [data-rb="exit"]'); await W(300);
must(await page.locator('.rb-shc.done').count() === 1 && !(await page.locator('.rb-shc[data-k="1"]').isDisabled()), 'после смены 1 не открылась смена 2');

// 3. «Ночь 26 апреля»: правильное решение — заглушить реактор
await page.click('[data-rb="start"][data-m="history"]'); await W(300); await page.keyboard.press('Enter'); await W(200);
await page.evaluate(() => { window.__rb.G.S.ar.set = 0.25; }); for (let i = 0; i < 20 && (await G()).step === 'reduce'; i++) await tick(10);
must((await G()).step === 'drop' && await page.locator('[data-rb="hchoice"]').count() === 2, 'нет выбора после провала мощности');
await shot('choice');
await page.click('[data-rb="hchoice"][data-v="stop"]'); await W(1800); await tick(5); await W(300);
g = await G(); must(g.done === 'safe' && !g.broken, 'решение «заглушить» не привело к безопасному исходу ' + JSON.stringify(g));
must(/регламенту/.test(await page.textContent('#rb-ov')), 'нет объяснения правильного решения');
await page.click('#rb-ov [data-rb="again"]'); await W(300);

// 4. «Ночь 26 апреля» как в 1986 г.: малый ОЗР, 8 ГЦН, защиты заблокированы, выбег, АЗ-5 → разгон
await page.keyboard.press('Enter'); await W(200);
await page.evaluate(() => { window.__rb.G.S.ar.set = 0.25; }); for (let i = 0; i < 20 && (await G()).step === 'reduce'; i++) await tick(10);
await page.click('[data-rb="hchoice"][data-v="raise"]'); await W(200);
// оператор поднимает мощность до ~200 МВт, выводя стержни (по показаниям реактивности)
const hold = (target, sec) => page.evaluate(([t, sec]) => { const G = window.__rb.G, S = G.S; for (let i = 0; i < sec * 40; i++) { if (G.done) break;
  const rt = Math.max(-0.15, Math.min(0.12, Math.log(t / Math.max(1e-6, S.P)) * 0.08)), v = Math.max(-0.006, Math.min(0.006, (S.rho - rt) * 0.05)) * 0.025;
  S.rods.RR = Math.max(0, Math.min(1, S.rods.RR + v)); if (S.rods.RR <= 0 && v < 0) { S.rods.USP = Math.max(0, S.rods.USP + v); if (S.rods.USP <= 0) S.rods.AR = Math.max(0, S.rods.AR + v); } window.__rb.tick(0.025); } }, [target, sec]);
for (let i = 0; i < 12 && (await G()).step === 'raise'; i++) await hold(0.065, 15);
must((await G()).step === 'pumps', 'не удалось поднять мощность до 200 МВт ' + JSON.stringify(await G()));
await page.locator('#rb-pump3').scrollIntoViewIfNeeded(); await page.click('#rb-pump3'); await page.click('#rb-pump7'); await W(100); await hold(0.065, 2);
must((await G()).step === 'prot', 'после включения 8 ГЦН нет шага защит');
for (const k of ['tg', 'level', 'press']) await page.click('#rb-prot-' + k);
must(await page.locator('#rb-htest').isDisabled() === await page.evaluate(() => rbHistEarly()), 'кнопка испытания не следует времени 01:23');
for (let i = 0; i < 30 && await page.locator('#rb-htest').isDisabled(); i++) { await hold(0.065, 10); await W(50); }
g = await G(); must(g.ozr < 15, 'к 01:23 ОЗР не снизился ниже 15: ' + g.ozr.toFixed(1));
await page.click('#rb-htest'); await W(100); for (let i = 0; i < 37 && (await G()).step === 'test'; i++) await tick(1, 0.05);
must((await G()).step === 'az', 'испытание не закончилось');
await shot('test');
await page.click('[data-rb="cover"]'); await W(400); await page.click('[data-rb="az"]'); await tick(8, 0.02); await W(500);
must(await page.locator('#rb-crashbar').isVisible(), 'при аварии не началась визуализация');
await W(2600); await shot('crash-viz'); await page.click('#rb-crashbar [data-rb="crashskip"]'); await W(400);
g = await G(); must(g.broken === 'reactor' && g.done === 'crash', 'АЗ-5 при малом ОЗР не привела к разгону: ' + JSON.stringify(g));
must(await page.locator('#rb-ov .rb-why li').count() >= 2 && /концевой эффект/.test(await page.textContent('#rb-ov .rb-why')), 'нет разбора причин аварии');
await shot('crash');
// «Эпилог»: как это было в 1986 году — открывается из разбора, закрывается Esc, разбор возвращается
await page.click('#rb-ov [data-rb="epi"]'); await W(2500);
must(await page.locator('#rb-epi').isVisible() && (await page.textContent('#rb-epi .rb-epi-t')).length > 5, 'эпилог не открылся');
await shot('epilogue'); await page.keyboard.press('Escape'); await W(400);
must(await page.locator('#rb-epi').count() === 0 && await page.locator('#rb-ov .rb-why').count() === 1, 'после эпилога не вернулся разбор аварии');
const R = await rec(); must(R.history.played === 2 && R.history.safe === 1 && R.history.crash === 1, 'статистика «Ночи 26 апреля» не сохранена ' + JSON.stringify(R.history));
await page.click('#rb-ov [data-rb="exit"]'); await W(300);
must(await page.evaluate(() => SCREEN === 'labs' && PAGE === 'rbmk'), 'выход из тренажёра не вернул в раздел');
must(errors.length === 0, 'ошибки на странице: ' + errors.join(' | '));
// 5. автоматическая реконструкция: программа сама доводит до взрыва, ручное управление заблокировано, в статистику не идёт
const before = await rec();
await page.click('[data-rb="exit"]').catch(() => {}); await W(300);
if (!(await page.locator('.rb-autobtn').count())) { await page.click('.fz-nav [data-d="page"][data-v="sims"]'); await W(300); await page.click('.sm-card[data-v="rbmk"]'); await W(300); }
await page.click('.rb-autobtn'); await W(300);
must(await page.evaluate(() => !!(window.__rb.G && window.__rb.G.auto && window.__rb.G.started)), 'автоматическая реконструкция не запустилась');
must(await page.locator('#rb-autocap').isVisible(), 'нет пояснений автоматической реконструкции');
const pumpOn = () => page.evaluate(() => window.__rb.G.S.pumps[3].on);
const p0 = await pumpOn(); await page.click('#rb-pump3'); await W(100); must(await pumpOn() === p0, 'во время автоматической реконструкции курсант может управлять пультом');
for (let i = 0; i < 4000; i++) {
  const st = await page.evaluate(() => { for (let k = 0; k < 10; k++) { window.__rb.tick(0.1); window.__rb.auto(0.1); } const G = window.__rb.G; return { b: !!G.S.broken, step: G.hist.step }; });
  if (st.b) break;
}
g = await G(); must(g.broken === 'reactor', 'автоматическая реконструкция не дошла до разгона: ' + JSON.stringify(g));
await shot('auto');
const after = await rec(); must(JSON.stringify(after.history) === JSON.stringify(before.history) && after.shifts === before.shifts, 'автоматическая реконструкция попала в статистику курсанта');
console.log('PASS: тренажёр РБМК — раздел, кликабельный электрощит, клавиши и крутилки пульта СИУР, квитирование, свободная смена (клавиши, АЗ-5 под крышкой), смена 1 → смена 2, «Ночь 26 апреля»: по регламенту — без аварии, как в 1986 г. — разгон и разбор, автоматическая реконструкция до взрыва.');
await b.close();
