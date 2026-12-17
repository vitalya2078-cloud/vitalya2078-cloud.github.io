import { chromium } from 'playwright';
// кабинет в виде «Ядро»: разделы собраны в группы - сначала открыть группу, потом раздел
const tnav = async (p, v) => { const s = `.fz-nav [data-t="tlab"][data-v="${v}"]`; if (!(await p.isVisible(s))) { const g = await p.evaluate(v => typeof tNavGrp === 'function' ? tNavGrp(v) : '', v); if (g) { await p.click(`.fz-nav [data-t="tgrp"][data-v="${g}"]`); await p.waitForTimeout(200); } } if (await p.isVisible(s)) await p.click(s); };
// «Физпрактикум» 2.23: замечания комиссии. Подпись файлов ключом из секрета сборки (старые файлы - «подпись до 2.23»),
// попытки экзамена по ФИО и классу (новая учётная запись лишних попыток не даёт), «нет в списке класса»,
// соглашение и «Правовая информация» про сеть училища, обращение на «Вы», УМК: реквизиты, список литературы,
// «Описание программы для комиссии», без повторов в банке вопросов
const ok = (c, m) => { if (!c) { console.error('FAIL:', m); process.exit(1); } };
const b = await chromium.launch(process.env.FZ_CHROME ? { executablePath: process.env.FZ_CHROME } : {});
const page = await b.newPage({ viewport: { width: 1366, height: 768 } });
const errors = []; page.on('pageerror', e => { errors.push(e.message); console.log('PERR', e.stack); }); const W = ms => page.waitForTimeout(ms);
const noScroll = () => page.evaluate(() => { const m = document.querySelector('#main'); return !m || m.scrollHeight <= m.clientHeight + 2; });
await page.goto('http://127.0.0.1:4180/', { waitUntil: 'networkidle' });

// ---------- подпись ----------
const sig = await page.evaluate(() => {
  const body = { format: RESULT_FORMAT, v: 1, lab: 1, app: APP_VER, saved: new Date().toISOString(), student: { fio: 'А', group: '1' }, state: { v: 1 } };
  const mk = k => JSON.stringify(Object.assign({}, body, { sig: hmac256(k, JSON.stringify(body)) }));
  const a = unpackResult(mk(SIG_KEY)), o = unpackResult(mk(SIG_KEY_V1)), x = unpackResult(mk('чужой ключ'));
  return { differ: SIG_KEY !== SIG_KEY_V1 && SIG_KEY.length === 64, a: [a.ok, a.old], o: [o.ok, o.old], x: [x.ok, x.old], pill: sigPill(false, true), word: sigWord(false, false) };
});
ok(sig.differ, 'ключ подписи не из секрета сборки');
ok(JSON.stringify(sig.a) === '[true,false]' && JSON.stringify(sig.o) === '[false,true]' && JSON.stringify(sig.x) === '[false,false]', 'проверка подписи: ' + JSON.stringify(sig));
ok(/до 2\.23/.test(sig.pill) && sig.word === 'ИЗМЕНЁН', 'отметки подписи');

// ---------- соглашение и правовая информация ----------
ok(await page.evaluate(() => /Редакция 1\.2/.test(EULA_TXT) && /локальной сети Училища/.test(EULA_TXT) && /GitHub/.test(EULA_TXT) && !/не передаёт эти данные по сети/.test(EULA_TXT)), 'соглашение не про сеть училища');
ok(await page.evaluate(() => !/по сети не передаются\./.test(legalWin()) && /локальной сети училища/.test(legalWin())), '«Правовая информация» не обновлена');
ok(await page.evaluate(() => { NET.lan = false; NET.on = false; NET.lanErr = ''; return !/появится/.test(netOffCard('Журнал')); }), 'в журнале осталась строка «появится со следующим обновлением»');
ok(await page.evaluate(() => !AUTHORS.devs.some(d => /Спонсор/.test(d[0]))), '«Спонсор» в разработчиках');

// ---------- обращение на «Вы» в программе курсанта ----------
const ty = await page.evaluate(() => { const s = [...document.scripts].map(x => x.textContent).join('\n'); return (s.match(/(^|[^А-Яа-яЁё])(Нажми|Выбери|Запиши|Включи|Установи|Открой|Дождись|Проверь и|по твоим|Твой ответ)(?![А-Яа-яЁё])/g) || []).slice(0, 5); });
ok(!ty.length, 'остались обращения на «ты»: ' + ty.join(' | '));

// ---------- банк: без повторов ----------
const dup = await page.evaluate(async () => { await bankLoad(); const seen = new Map(), d = []; BANK.q.filter(q => !q.broken).forEach(q => { const k = q.t.toLowerCase().replace(/[^а-яёa-z0-9]/g, '') + '|' + q.a + '|' + (q.p || []).join(); if (seen.has(k)) d.push(q.id + '=' + seen.get(k)); else seen.set(k, q.id); }); return d; });
ok(!dup.length, 'повторы в банке: ' + dup.join(', '));

// ---------- попытки экзамена по ФИО и классу ----------
await page.fill('#np-fio', 'Первов Пётр Петрович'); await page.fill('#np-group', '103'); await page.fill('#np-pw', '1234'); await page.fill('#np-pw2', '1234');
await page.check('#np-eula'); await page.click('[data-d="register"]'); await W(800); await page.keyboard.press('Escape'); await W(300);
ok(await page.evaluate(() => profiles()[0].eula && profiles()[0].eula.v === '1.2'), 'не записана редакция соглашения 1.2');
await page.evaluate(() => { tStart('exam', 1); }); await W(300); ok(await page.evaluate(() => SCREEN === 'test'), 'экзамен не начался');
await page.evaluate(() => tFinish(true)); await W(300);
const t1 = await page.evaluate(() => ({ used: examTries(1).used, no: tsLoad().att[0].no }));
ok(t1.used === 1 && t1.no === 1, 'первая попытка: ' + JSON.stringify(t1));
// «запасная» учётная запись того же курсанта (е вместо ё, другой регистр) - попытки те же
await page.evaluate(() => { const p = addProfile('первов петр петрович', '103'); openProfile(p); }); await W(300);
ok(await page.evaluate(() => examTries(1).used) === 1, 'новая учётная запись обнулила попытки');
await page.evaluate(() => { tStart('exam', 1); }); await W(300); await page.evaluate(() => tFinish(true)); await W(300);
ok(await page.evaluate(() => tsLoad().att[0].no) === 2 && await page.evaluate(() => examTries(1).left) === 1, 'номер попытки в новой учётной записи');

// ---------- конспекты: краткие, полный курс - по учебникам ----------
await page.evaluate(() => { SCREEN = 'labs'; PAGE = 'notes'; NOTE = ''; localStorage.setItem('fz-ntab', 'topic'); render(); }); await W(800);
ok(/учебниках из рабочей программы/.test(await page.locator('.fz-nlit').textContent()) && await noScroll(), 'на странице конспектов нет ссылки на учебники или прокрутка');

// ---------- кабинет: «нет в списке класса», УМК ----------
await page.evaluate(() => { PROFILE = null; SCREEN = 'home'; render(); }); await W(300);
await page.click('[data-d="teacher"]'); await page.fill('#tp', 'test-teacher'); await page.click('[data-t="unlock"]'); await page.waitForFunction(() => SCREEN === 'teacher'); await W(300); await page.keyboard.press('Escape');
await page.evaluate(() => { tRosterModal('103'); }); await page.fill('#tr-t', 'Вторых Василий Васильевич'); await page.click('[data-t="rosterok"]'); await W(200);
ok(await page.evaluate(() => tNotInRoster('Первов Пётр Петрович', '103') && !tNotInRoster('Вторых Василий Васильевич', '103') && !tNotInRoster('Кто Угодно', '999')), 'проверка «нет в списке класса»');
await tnav(page, 'umk'); await W(800);
ok(await noScroll(), 'УМК не помещается на 1366×768');
ok(await page.evaluate(() => ukData().vuz.includes('Нахимова') && ukData().kaf === 'Кафедра физики и общетехнических дисциплин' && ukData().city === 'Севастополь'), 'реквизиты УМК по умолчанию');
await page.click('[data-t="uk-lit"]'); await W(200); await page.fill('#uk-lit', '1. Тестов Т. Т. Физика. — М. : Тест, 2025. — 100 с.'); await page.click('[data-t="uk-litsave"]'); await W(200);
await page.click('[data-t="uk-open"][data-v="rp"]'); await page.waitForSelector('.uk-paper'); await W(500);
ok(/Тестов Т\. Т\. Физика/.test(await page.locator('.uk-paper').textContent()) && /Задачник по физике/.test(await page.locator('.uk-paper').textContent()), 'список литературы не попал в рабочую программу');
await page.click('[data-t="uk-back"]'); await W(300);
await page.click('[data-t="uk-open"][data-v="pass"]'); await page.waitForSelector('.uk-paper'); await W(500);
const pass = await page.locator('.uk-paper').textContent();
ok(/Описание программного комплекса/i.test(pass) && /Контроль знаний и объективность/.test(pass) && /РБМК/.test(pass) && /UDP 47321/.test(pass) && /941 вопрос/.test(pass), 'описание программы для комиссии неполное');

ok(!errors.length, 'ошибки на странице: ' + errors.join('; '));
console.log('e2e-v223 ok'); await b.close();
