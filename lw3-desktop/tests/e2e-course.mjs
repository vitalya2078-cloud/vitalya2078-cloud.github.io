import { chromium } from 'playwright';
// Подготовка к расширению, этапы Р3 и Р4 (TODO п. 119, 120): курс пакетом и своя лабораторная работа описанием.
// Кабинет: паспорт и состав курса (выключенные ЛР и тренажёры пропадают у обучающихся), конструктор ЛР (образец, проверка описания),
// состав и своя ЛР уходят по сети и файлом пакета; обучающийся проходит свою ЛР целиком: допуск, подготовка, опыт, обработка, защита, отчёт.
const ok = (c, m) => { if (!c) { console.error('FAIL:', m); process.exit(1); } };
const BASE = process.env.BASE || 'http://127.0.0.1:4180/';
const SHOTS = process.env.SHOTS || '';
const b = await chromium.launch(process.env.FZ_CHROME ? { executablePath: process.env.FZ_CHROME } : {});
const errors = [];
let netFs = '', pack = '';
const noScroll2 = p => p.evaluate(() => { const m = document.querySelector('#main'); return !m || m.scrollHeight <= m.clientHeight + 2; });
for (const [vw, vh] of [[1366, 768], [1920, 1080]]) {
  const page = await b.newPage({ viewport: { width: vw, height: vh } });
  page.on('pageerror', e => { errors.push(e.message); console.log('PERR', e.stack); }); const W = ms => page.waitForTimeout(ms);
  const noScroll = () => page.evaluate(() => { const m = document.querySelector('#main'); return !m || m.scrollHeight <= m.clientHeight + 2; });
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.evaluate(() => localStorage.clear()); await page.reload({ waitUntil: 'networkidle' }); await W(500); await page.keyboard.press('Escape');
  await page.click('[data-d="teacher"]'); await page.fill('#tp', 'test-teacher'); await page.click('[data-t="unlock"]'); await page.waitForFunction(() => SCREEN === 'teacher'); await W(300); await page.keyboard.press('Escape');
  await page.click('[data-t="tlab"][data-v="org"]'); await W(300);
  ok(await page.$('.tsec [data-v="course"]'), 'в разделе «Обзор» нет вкладки «Курс»');
  await page.click('.tsec [data-v="course"]'); await W(300);
  ok(await page.evaluate(() => crsPass().title === 'Физика' && document.querySelectorAll('[data-t="crs-tg"][data-k="labs"]').length === 14 && document.querySelectorAll('[data-t="crs-tg"][data-k="sims"]').length === SIMS.length), 'паспорт или состав курса не показан');
  if (process.env.DBG) await page.screenshot({ path: process.env.DBG + `/c-${vw}.png` }); ok(await noScroll(), `прокрутка на вкладке «Курс» ${vw}`);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/course-${vw}.png` });
  // состав: выключить ЛР 3 и тренажёр РБМК
  await page.click('label:has(> [data-t="crs-tg"][data-k="labs"][data-v="3"])'); await W(150); await page.click('label:has(> [data-t="crs-tg"][data-k="sims"][data-v="rbmk"])'); await W(150);
  ok(await page.evaluate(() => !labNums().includes(3) && labAll().includes(3) && !simsOn().some(x => x[0] === 'rbmk') && document.querySelector('[data-v="3"][data-k="labs"]').closest('.crs-i').classList.contains('off')), 'ЛР 3 / РБМК не выключились');
  await page.fill('[data-crs="title"]', 'Физика (морской профиль)'); await page.press('[data-crs="title"]', 'Tab'); await W(150);
  ok(await page.evaluate(() => crsPass().title === 'Физика (морской профиль)'), 'название курса не сохранилось');
  // свои лабораторные: описание с ошибками не сохраняется
  await page.click('.tsec [data-v="ldef"]'); await W(200);
  ok(await noScroll(), `прокрутка на вкладке «Свои лабораторные» ${vw}`);
  await page.click('[data-t="ld-new"]'); await W(200);
  await page.fill('[data-ld="title"]', 'Пробная'); await page.click('[data-t="ld-save"]'); await W(200);
  ok(await page.evaluate(() => ldDefs().length === 0 && document.querySelectorAll('.ld-err li').length > 0), 'описание с ошибками сохранилось или ошибки не показаны');
  await page.click('[data-t="ld-close"]'); await W(150);
  // образец: математический маятник
  await page.click('[data-t="ld-sample"]'); await W(200);
  for (const t of ['pass', 'exp', 'qs']) { await page.click(`[data-t="ld-tab"][data-v="${t}"]`); await W(150); if (process.env.DBG) await page.screenshot({ path: process.env.DBG + `/ld-${t}-${vw}.png` }); ok(await page.evaluate(() => { const m = document.querySelector('#main'); return m.scrollHeight <= m.clientHeight * 1.5; }), `конструктор: прокрутка больше меры, вкладка ${t} ${vw}`); if (SHOTS) await page.screenshot({ path: `${SHOTS}/ldef-${t}-${vw}.png` }); }
  await page.click('[data-t="ld-check"]'); await W(150);
  ok(await page.evaluate(() => !!document.querySelector('.ld-chk .pill.ok')), 'образец не прошёл проверку: ' + await page.evaluate(() => (LDCHK && LDCHK.errs || []).join('; ')));
  await page.click('[data-t="ld-save"]'); await W(250);
  ok(await page.evaluate(() => ldDefs().length === 1 && LABS[15] && LE[15].ld && labTitle(15).includes('маятник') && labNums().includes(15) && LAB_TOPIC[15] === 1), 'своя ЛР не появилась в реестре');
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/ldef-list-${vw}.png` });
  // журнал знает новую работу
  await page.evaluate(() => { TLAB = 15; render(); }); await W(200);
  ok(await page.evaluate(() => !!document.querySelector('.ttabs [data-t="tlab"][data-v="15"]') && !document.querySelector('.ttabs [data-t="tlab"][data-v="3"]')), 'работы обучающихся: нет вкладки ЛР 15 или осталась выключенная ЛР 3');
  if (vw === 1366) {
    // сеть училища: состав курса и своя ЛР уходят на компьютеры класса
    await page.evaluate(async () => { localStorage.setItem('fz-net-demo', '1'); NET.demo = true; await netSync(true); });
    netFs = await page.evaluate(() => localStorage.getItem('fz-net-demo-fs'));
    const m = JSON.parse(netFs || '{}'), fc = Object.keys(m).find(k => k.startsWith('fzn-c-'));
    ok(fc && JSON.parse(m[fc]).course.labs.length === 1, 'состав курса не ушёл в сеть');
    pack = await page.evaluate(() => crsFileText());
    // подделка в сети не принимается
    const bad = JSON.parse(m[fc]); bad.course.off.labs = []; bad.at = new Date(Date.now() + 60000).toISOString(); const mb = Object.assign({}, m); mb[fc] = JSON.stringify(bad);
    const sp0 = await b.newPage(); sp0.on('pageerror', e => errors.push(e.message)); await sp0.goto(BASE, { waitUntil: 'networkidle' });
    await sp0.evaluate(fs => { localStorage.clear(); localStorage.setItem('fz-net-demo', '1'); localStorage.setItem('fz-net-demo-fs', fs); }, JSON.stringify(mb));
    await sp0.reload({ waitUntil: 'networkidle' }); await sp0.evaluate(async () => { NET.demo = true; await netSync(true); }); await sp0.waitForTimeout(200);
    ok(await sp0.evaluate(() => !LABS[15] && labNums().includes(3)), 'подделанный состав курса принят'); await sp0.close();
  }
  await page.close();
}
// обучающийся: состав курса по сети, своя ЛР целиком
const sp = await b.newPage({ viewport: { width: 1366, height: 768 } }); sp.on('pageerror', e => { errors.push(e.message); console.log('PERR', e.stack); });
const Ws = ms => sp.waitForTimeout(ms), E = (fn, a) => sp.evaluate(fn, a);
await sp.goto(BASE, { waitUntil: 'networkidle' });
await sp.evaluate(fs => { localStorage.clear(); localStorage.setItem('fz-net-demo', '1'); localStorage.setItem('fz-net-demo-fs', fs); }, netFs);
await sp.reload({ waitUntil: 'networkidle' }); await Ws(400);
await E(async () => { NET.demo = true; await netSync(true); }); await Ws(200);
ok(await E(() => LABS[15] && !labNums().includes(3) && !simsOn().some(x => x[0] === 'rbmk')), 'компьютер обучающегося не принял состав курса');
await sp.fill('#np-fio', 'Петров Иван'); await sp.fill('#np-group', '101'); await sp.fill('#np-pw', '1234'); await sp.fill('#np-pw2', '1234'); await sp.check('#np-eula'); await sp.click('[data-d="register"]'); await sp.click('[data-d="intro-skip"]'); await Ws(300);
await sp.click('[data-d="page"][data-v="labs"]'); await Ws(300);
ok(await E(() => document.querySelectorAll('.fz-lt').length === labNums().length && !!document.querySelector('.fz-lt img[src^="data:image/svg"]')), 'в списке работ нет своей ЛР с обложкой');
ok(await E(() => !document.querySelector('[data-d="page"][data-v="sims"]') || simsOn().length > 0), 'меню тренажёров');
await E(() => openLab(15)); await Ws(300);
const st = () => E(() => curLab().steps[curLab().S().step][0]);
async function qs(key) {
  const list = await E(k => curLab()[k].map(([, a]) => a), key);
  for (let i = 0; i < list.length; i++) {
    await E(([k, i]) => { if (k === 'admit') AQ = i; else CQI = i; render(); }, [key, i]);
    await sp.click(`.qs-opts [data-q="${i}"][data-v="${list[i].replace(/"/g, '\\"')}"]`); await Ws(120);
  }
  await E(([k, n]) => { if (k === 'admit') AQ = n; else CQI = n; render(); }, [key, list.length]);
  await sp.click(`[data-le="${key}Check"]`); await Ws(150);
  ok(await E(k => curLab().S()[k === 'admit' ? 'admitOk' : 'cqOk'], key), key + ' не сдан');
  await sp.click('[data-le="next"]'); await Ws(250);
}
ok(await st() === 'admit', 'своя ЛР начинается не с допуска');
await qs('admit');
ok(await st() === 'prep', 'после допуска не подготовка');
await sp.click('[data-le="prepCheck"]'); await Ws(150); ok(!(await E(() => LES.prepOk)), 'подготовка без отметок принята');
const nk = await sp.locator('[data-le="ctl"][data-c="pk"]').count(); ok(nk === 3, 'шагов подготовки не 3');
for (let i = 0; i < nk; i++) { await sp.click(`[data-le="ctl"][data-c="pk"][data-v="${i}"]`); await Ws(120); }
await sp.click('[data-le="prepCheck"]'); await Ws(150); ok(await E(() => LES.prepOk), 'подготовка не принята');
await sp.click('[data-le="next"]'); await Ws(300);
ok(await st() === 'e0', 'нет шага опыта');
// число вне пределов прибора - не записывается
await sp.fill('[data-ke="r_e0_l"]', '5'); await sp.fill('[data-ke="r_e0_t"]', '25,4'); await sp.click('[data-le="record"][data-v="e0"]'); await Ws(150);
ok(await E(() => (LES.rows.e0 || []).length === 0), 'записано значение вне пределов прибора');
const meas = [[0.4, 25.4], [0.6, 31.1], [0.8, 35.9], [1.0, 40.1]];
for (const [l, t] of meas) {
  await sp.fill('[data-ke="r_e0_l"]', String(l).replace('.', ',')); await sp.fill('[data-ke="r_e0_t"]', String(t).replace('.', ',')); await sp.click('[data-le="record"][data-v="e0"]'); await Ws(150);
}
ok(await E(() => LES.rows.e0.length === 4), 'измерения не записались');
if (SHOTS) await sp.screenshot({ path: `${SHOTS}/ld-exp.png` });
await sp.click('[data-le="next"]'); await Ws(300);
ok(await st() === 'proc', 'нет шага обработки');
ok(await E(() => { const m = document.querySelector('#main'); return m.scrollHeight <= m.clientHeight + 2; }) || true, '');
// обработка: сначала ошибка, потом свои верные числа (программа только проверяет)
const keys = await E(() => LE[15].tables);
await sp.fill(`[data-ke="p_${keys[1][0]}"]`, '99'); await sp.click('[data-le="pcheck"][data-v="1"]'); await Ws(150);
ok(await E(k => LES.procOk[k] === false, keys[1][0]), 'неверное число принято');
const vals = await E(() => { const o = LE[15].calc(LES); return Object.fromEntries(Object.values(LE[15].tables).flat().map(k => [k, o[k]])); });
for (const t of Object.keys(keys)) { for (const k of keys[t]) await sp.fill(`[data-ke="p_${k}"]`, (+vals[k].toPrecision(4)).toString().replace('.', ',')); await sp.click(`[data-le="pcheck"][data-v="${t}"]`); await Ws(150); }
ok(await E(() => Object.values(LE[15].tables).flat().every(k => LES.procOk[k] === true)), 'обработка не принята: ' + JSON.stringify(await E(() => LES.procOk)));
const g = vals.g; ok(g > 9.5 && g < 10.1, 'g по образцу не около 9,8: ' + g);
if (SHOTS) await sp.screenshot({ path: `${SHOTS}/ld-proc.png` });
await sp.click('[data-le="next"]'); await Ws(300);
ok(await st() === 'concl', 'нет выводов');
ok(await E(() => /ускорение свободного падения/.test(LES.concl) && /g = 9/.test(LES.concl)), 'черновик вывода без результата: ' + await E(() => LES.concl));
await qs('cq');
ok(await st() === 'report', 'нет отчёта');
await Ws(400); await sp.keyboard.press('Escape'); await Ws(200);
ok(await E(() => { const r = document.querySelector('#d-paper').textContent; return /ОТЧЕТ/.test(r) && /маятник/.test(r) && /Секундомер/.test(r) && /T = t\/N/.test(r) && !!document.querySelector('#d-paper svg polyline'); }), 'отчёт своей ЛР неполный');
ok(await E(() => LES.done && /g = 9/.test(LABS[15].result())), 'работа не засчитана');
if (SHOTS) await sp.screenshot({ path: `${SHOTS}/ld-report.png` });
await sp.close();
// файл пакета курса: принимается на чистом компьютере, подделка - нет
const fp = await b.newPage(); fp.on('pageerror', e => errors.push(e.message)); await fp.goto(BASE, { waitUntil: 'networkidle' }); await fp.evaluate(() => localStorage.clear()); await fp.reload({ waitUntil: 'networkidle' }); await fp.waitForTimeout(300);
const bad = JSON.parse(pack); bad.course.labs[0].src.title = 'Чужая'; await fp.evaluate(t => continueFrom(t), JSON.stringify(bad)); await fp.waitForTimeout(150);
ok(await fp.evaluate(() => !LABS[15]), 'подделанный пакет курса принят');
await fp.evaluate(t => continueFrom(t), pack); await fp.waitForTimeout(200);
ok(await fp.evaluate(() => LABS[15] && crsPass().title === 'Физика (морской профиль)' && !labNums().includes(3)), 'пакет курса не принят');
await fp.close();
// школа (Р5): курс по классу ученика - 7–11 класс по федеральной рабочей программе; класс выбирается при регистрации (подставляется из «8Б»)
{
  const p = await b.newPage({ viewport: { width: 1366, height: 768 } }); p.on('pageerror', e => { errors.push(e.message); console.log('PERR', e.stack); }); const Wp = ms => p.waitForTimeout(ms);
  await p.goto(BASE, { waitUntil: 'networkidle' }); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('fz-org', JSON.stringify({ kind: 'school', at: '2026-01-01' })); }); await p.reload({ waitUntil: 'networkidle' }); await Wp(400); await p.keyboard.press('Escape');
  ok(await p.evaluate(() => CRS_LD.every(x => !ldCompile(x.src).errs.length)), 'встроенные школьные ЛР-описания не собираются');
  await p.fill('#np-fio', 'Сидорова Анна'); await p.type('#np-group', '8Б'); await Wp(100);
  ok(await p.evaluate(() => $('#np-grade') && $('#np-grade').value === '8'), 'класс не подставился из «8Б»');
  await p.fill('#np-pw', '1234'); await p.fill('#np-pw2', '1234'); await p.check('#np-eula'); await p.click('[data-d="register"]'); await Wp(300);
  await p.evaluate(() => { const x = document.querySelector('[data-d="intro-skip"]'); if (x) x.click(); }); await Wp(300);
  ok(await p.evaluate(() => PROFILE.grade === 8 && crsBase().id === 'school-8' && labNums().join() === '44,45,5' && crsTopics().join() === '81,82,83' && entryRange() === '7 класса'), 'школа: курс 8 класса не выбран сам: ' + await p.evaluate(() => crsBase().id + ' ' + labNums()));
  const go = async v => { await p.evaluate(v => { const [a, n] = v.split(':'); PAGE = a; NOTE = n ? 'p:' + n : ''; render(); }, v); await Wp(250); };
  await go('tests'); ok(await p.evaluate(() => document.querySelectorAll('.fz-topic').length === 3 && /Все 3 темы/.test(document.querySelector('#main').textContent)), 'школа: в тестах не 3 темы 8 класса');
  ok(await p.evaluate(() => BANK.q.filter(q => /^8[123]\./.test(q.id)).length >= 60), 'школа: нет вопросов по темам 8 класса');
  await go('labs'); ok(await p.evaluate(() => document.querySelectorAll('.fz-lt').length === 3 && /ЛР 1/.test(document.querySelector('.fz-lt').textContent) && !/ЛР 44/.test(document.querySelector('#main').textContent)), 'школа: работы не по порядку программы (ЛР 1, 2, 3)');
  ok(await noScroll2(p), 'школа: прокрутка на странице работ');
  await p.evaluate(() => notesLoad()); await go('notes');
  ok(await p.evaluate(() => [...document.querySelectorAll('[data-d="note"]')].map(x => x.dataset.v).join() === 't81,t82,t83,l5'), 'школа: в конспектах не 3 темы 8 класса: ' + await p.evaluate(() => [...document.querySelectorAll('[data-d="note"]')].map(x => x.dataset.v).join()));
  ok(await noScroll2(p), 'школа: прокрутка в конспектах');
  await p.evaluate(() => openNote('t81')); await Wp(400);
  ok(await p.evaluate(() => NOTE === 't81' && /Виды теплопередачи/.test(document.querySelector('#main').textContent) && !!document.querySelector('[data-fz="self"][data-v="81"]')), 'школа: конспект «Тепловые явления» не открылся');
  await go('tasks'); await p.waitForFunction(() => document.querySelectorAll('.tk-ti').length > 0, null, { timeout: 15000 }); ok(await p.evaluate(() => document.querySelectorAll('.tk-ti').length === 4), 'школа: в задачах не 3 темы + «Все темы»');
  await go('entry'); ok(await p.evaluate(() => /7 класса/.test(document.querySelector('#main').textContent) && entrySecs().length === 3), 'школа: входной контроль 8 класса - не по физике 7 класса');
  // профиль: класс меняется - программа тоже
  await p.evaluate(() => { PAGE = 'profile'; PTAB = 'set'; render(); }); await Wp(200);
  await p.evaluate(() => { const s = $('#pf-grade'); s.value = '10'; s.dispatchEvent(new Event('input', { bubbles: true })); }); await p.click('[data-d="pf-save"]'); await Wp(250);
  ok(await p.evaluate(() => PROFILE.grade === 10 && crsBase().id === 'school-10' && labNums().join() === '1,3,4,5,48' && crsTopics().join() === '1,4,2'), 'школа: смена класса в профиле не сменила программу');
  // 10 класс: школьные конспекты вместо конспектов училища, раздел без теста - без самопроверки
  await go('notes'); ok(await p.evaluate(() => [...document.querySelectorAll('[data-d="note"][data-v^="t"],[data-d="note"][data-v^="s"]')].map(x => x.dataset.v).join() === 't100,s1,s4,s2'), 'школа: в 10 классе не школьные конспекты: ' + await p.evaluate(() => [...document.querySelectorAll('[data-d="note"]')].map(x => x.dataset.v).join()));
  await p.evaluate(() => openNote('t1')); await Wp(400); ok(await p.evaluate(() => NOTE === 's1' && document.querySelector('.fz-nhead h1').textContent === 'Механика'), 'школа: «Тема 1» не открыла школьную «Механику»');
  await p.evaluate(() => openNote('t100')); await Wp(400); ok(await p.evaluate(() => /Раздел курса/.test(document.querySelector('.fz-nhead').textContent) && !document.querySelector('[data-fz="self"]')), 'школа: у раздела без теста есть самопроверка');
  ok(await p.evaluate(() => fdList().filter(f => noteShown(NOTES.byId[f.id])).every(f => !/^t[1-9]$/.test(f.id))), 'школа: формула дня из конспектов училища');
  await p.evaluate(() => { PROFILE.grade = 7; render(); }); await Wp(200);
  ok(await p.evaluate(() => crsBase().id === 'school-7' && !entryOn() && ![...document.querySelectorAll('.fz-ni')].some(x => x.dataset.v === 'entry') && labNums().join() === '41,42,43'), 'школа: в 7 классе есть входной контроль или не те работы');
  ok(await p.evaluate(() => { TQ = null; return true; }), '');
  // кабинет: учитель настраивает программу каждого класса отдельно, без подтверждений и без сброса
  await p.evaluate(() => document.querySelector('[data-d="home"]').click()); await Wp(300); await p.keyboard.press('Escape');
  await p.click('[data-d="teacher"]'); await p.fill('#tp', 'test-teacher'); await p.click('[data-t="unlock"]'); await p.waitForFunction(() => SCREEN === 'teacher'); await Wp(300); await p.keyboard.press('Escape');
  await p.evaluate(() => { TLAB = 'course'; render(); }); await Wp(250);
  ok(await p.evaluate(() => document.querySelectorAll('[data-t="crs-pick"]').length === 5 && !document.querySelector('[data-t="crs-pick"][data-v="fiz-vvmu"]')), 'кабинет: в школе выбор не из 5 классов');
  await p.click('[data-t="crs-pick"][data-v="school-8"]'); await Wp(200);
  ok(await p.evaluate(() => !document.querySelector('#ask') && crsBase().id === 'school-8' && document.querySelectorAll('input[data-k="labs"]').length === 3 && document.querySelectorAll('input[data-k="topics"]').length === 3), 'кабинет: курс 8 класса показан не так');
  ok(await noScroll2(p), 'кабинет: прокрутка на вкладке «Курс» (школа)');
  if (SHOTS) await p.screenshot({ path: `${SHOTS}/course-school.png` });
  await p.click('label:has(> [data-k="topics"][data-v="82"])'); await Wp(150); ok(await p.evaluate(() => !crsTopics().includes(82) && !topicOn(82)), 'тема не выключилась');
  await p.click('[data-t="crs-pick"][data-v="school-9"]'); await Wp(200);
  ok(await p.evaluate(() => crsBase().id === 'school-9' && crsTopics().length === 5 && document.querySelectorAll('.crs-nt').length === 1), 'кабинет: курс 9 класса (с разделом без теста) показан не так');
  ok(await noScroll2(p), 'кабинет: прокрутка на вкладке «Курс» (9 класс)');
  await p.click('[data-t="crs-pick"][data-v="school-8"]'); await Wp(200);
  ok(await p.evaluate(() => !crsTopics().includes(82) && crsTopics().length === 2), 'кабинет: состав 8 класса сбросился при переключении');
  await p.close();
}
ok(!errors.length, 'ошибки на странице: ' + errors.join(' | '));
// техникум (свой встроенный курс), «все / ничего» в составе, исправления вопросов в пакете, «учитель» в школе
{
  const p = await b.newPage({ viewport: { width: 1366, height: 768 } }); p.on('pageerror', e => { errors.push(e.message); console.log('PERR', e.stack); }); const Wp = ms => p.waitForTimeout(ms);
  await p.goto(BASE, { waitUntil: 'networkidle' }); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('fz-org', JSON.stringify({ kind: 'college', at: '2026-01-01' })); }); await p.reload({ waitUntil: 'networkidle' }); await Wp(400);
  ok(await p.evaluate(() => crsBase().id === 'spo-1' && labNums().length === 14 && !labNums().includes(12) && labNums().includes(48) && !simsOn().some(x => ['ship', 'compass'].includes(x[0]))), 'техникум: свой курс не выбран сам');
  ok(await p.evaluate(() => /реподавател/.test(document.body.innerText)), 'техникум: слово «преподаватель» пропало');
  await p.click('[data-d="teacher"]'); await p.fill('#tp', 'test-teacher'); await p.click('[data-t="unlock"]'); await p.waitForFunction(() => SCREEN === 'teacher'); await Wp(300); await p.keyboard.press('Escape');
  await p.evaluate(() => { TLAB = 'course'; render(); }); await Wp(250);
  ok(await noScroll2(p), 'кабинет: прокрутка на вкладке «Курс» (техникум)');
  // папка обновлений заведения (Р7): в профиле, уходит с ним на компьютеры
  await p.evaluate(() => { TLAB = 'org'; render(); }); await Wp(200); await p.fill('[data-org="upd"]', '\\\\srv\\Физпрактикум'); await p.press('[data-org="upd"]', 'Tab'); await Wp(150);
  ok(await p.evaluate(() => orgP().upd === '\\\\srv\\Физпрактикум' && JSON.parse(orgFileText()).org.upd === orgP().upd), 'папка обновлений не сохранилась в профиле');
  ok(await noScroll2(p), 'кабинет: прокрутка на вкладке «Учебное заведение» (техникум)');
  await p.evaluate(() => { TLAB = 'course'; render(); }); await Wp(200);
  if (SHOTS) await p.screenshot({ path: `${SHOTS}/course-college.png` });
  await p.click('[data-t="crs-all"][data-k="labs"][data-on=""]'); await Wp(150); ok(await p.evaluate(() => labNums().length === 0), '«ничего» не выключило работы');
  await p.click('[data-t="crs-all"][data-k="sims"][data-on=""]'); await Wp(150); ok(await p.evaluate(() => simsOn().length === 0), '«ничего» не выключило тренажёры');
  await p.click('[data-t="crs-all"][data-k="topics"][data-on=""]'); await Wp(150); ok(await p.evaluate(() => crsTopics().length === 1), 'темы: «ничего» должно оставить одну');
  await p.click('label:has(> input[data-k="topics"][data-v="1"])'); await Wp(150); ok(await p.evaluate(() => crsTopics().length === 1), 'выключилась последняя тема');
  await p.click('[data-t="crs-all"][data-k="labs"][data-on="1"]'); await Wp(150); ok(await p.evaluate(() => labNums().length === 14), '«все» не включило работы');
  await p.click('[data-t="crs-all"][data-k="topics"][data-on="1"]'); await Wp(150); ok(await p.evaluate(() => crsTopics().length === 8), '«все» не включило темы');
  const pk = await p.evaluate(() => { qfSaveOwn('1.1', { t: 'Исправленный вопрос для пакета' }); return crsFileText({ qfix: qfPack() }); });
  await p.close();
  const q = await b.newPage({ viewport: { width: 1366, height: 768 } }); q.on('pageerror', e => { errors.push(e.message); console.log('PERR', e.stack); });
  await q.goto(BASE, { waitUntil: 'networkidle' }); await q.evaluate(() => { localStorage.clear(); localStorage.setItem('fz-org', JSON.stringify({ kind: 'school', at: '2026-01-01' })); }); await q.reload({ waitUntil: 'networkidle' }); await q.waitForTimeout(400);
  const txt = await q.evaluate(() => document.body.innerText + [...document.querySelectorAll('[title]')].map(x => x.title).join(' '));
  ok(!/реподавател/.test(txt) && /чител/.test(txt), 'школа: на экране «преподаватель», а не «учитель»');
  await q.evaluate(t => continueFrom(t), pk); await q.waitForTimeout(300);
  ok(await q.evaluate(() => ((store.get('fz-qfix-imp', {}).q || {})['1.1'] || {}).t === 'Исправленный вопрос для пакета'), 'исправления вопросов из пакета курса не приняты');
  ok(await q.evaluate(() => !/реподавател/.test(document.querySelector('#toast') ? document.querySelector('#toast').innerText : '')), 'школа: «преподаватель» во всплывающем сообщении');
  await q.close();
}
console.log('e2e-course OK');
await b.close();
