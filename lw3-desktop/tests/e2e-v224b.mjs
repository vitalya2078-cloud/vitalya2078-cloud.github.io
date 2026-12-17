import { chromium } from 'playwright';
// кабинет в виде «Ядро»: разделы собраны в группы - сначала открыть группу, потом раздел
const tnav = async (p, v) => { const s = `.fz-nav [data-t="tlab"][data-v="${v}"]`; if (!(await p.isVisible(s))) { const g = await p.evaluate(v => typeof tNavGrp === 'function' ? tNavGrp(v) : '', v); if (g) { await p.click(`.fz-nav [data-t="tgrp"][data-v="${g}"]`); await p.waitForTimeout(200); } } if (await p.isVisible(s)) await p.click(s); };
// «Физпрактикум» 2.24 (вторая часть): исправление вопросов тестов преподавателем, «Здесь ошибка?» у курсанта,
// подписанный файл исправлений (изменённый - не принимается), скрытый вопрос не попадает в тесты; соглашение 1.2;
// шрифт не мельче 13 px; стрелки векторов; число вопросов; сохранность данных - нет места, журнал ошибок, резервная копия.
const ok = (c, m) => { if (!c) { console.error('FAIL:', m); process.exit(1); } };
const b = await chromium.launch(process.env.FZ_CHROME ? { executablePath: process.env.FZ_CHROME } : {});
const errors = [];
const mk = async (w = 1366, h = 768) => { const p = await b.newPage({ viewport: { width: w, height: h } }); p.on('pageerror', e => errors.push(e.message)); return p; };
const noScroll = p => p.evaluate(() => ui.main.scrollHeight <= ui.main.clientHeight + 2 && document.scrollingElement.scrollHeight <= innerHeight + 2);
const page = await mk(), W = ms => page.waitForTimeout(ms);
const uneven = () => page.evaluate(() => { const out = [];   // соседние колонки одной строки - одной высоты
  document.querySelectorAll('.fz-labsx, .fz-testsx, .ec-wrap, .tk-two, .uk-grid, .fz-pgrid, .fz-refx.c2, .fz-res2').forEach(par => {
    const k = [...par.children].filter(e => e.getBoundingClientRect().height > 60), r = k.map(e => e.getBoundingClientRect());
    if (k.length > 1 && r.every(x => Math.abs(x.top - r[0].top) < 4) && Math.max(...r.map(x => x.height)) - Math.min(...r.map(x => x.height)) > 3) out.push(par.className + ': ' + r.map(x => Math.round(x.height)).join('/')); });
  return out; });
await page.goto('http://127.0.0.1:4180/', { waitUntil: 'networkidle' });

/* число вопросов */
ok(await page.evaluate(() => BANK_N) === 941, 'число вопросов в программе не 941');

/* соглашение 1.2 и «Правовая информация»: замечания и исправления вопросов по сети, журнал ошибок, резервная копия */
ok(await page.evaluate(() => /Редакция 1\.2/.test(EULA_TXT) && /замечания курсантов к вопросам/.test(EULA_TXT) && /журнал ошибок/.test(EULA_TXT) && /Резервная копия/.test(EULA_TXT) && /хеши паролей/.test(EULA_TXT)), 'соглашение не описывает новые данные 2.24');
ok(await page.evaluate(() => /замечания курсантов/.test(legalWin()) && /Резервная копия/.test(legalWin()) && /журнал ошибок|Журнал ошибок/.test(legalWin())), '«Правовая информация» не описывает новые данные 2.24');

/* курсант: замечание к вопросу */
await page.fill('#np-fio', 'Замечаев Зиновий Захарович'); await page.fill('#np-group', '106'); await page.fill('#np-pw', '1234'); await page.fill('#np-pw2', '1234');
await page.check('#np-eula'); await page.click('[data-d="register"]'); await W(500); await page.keyboard.press('Escape'); await W(300);
const small = () => page.evaluate(() => [...document.querySelectorAll('body *')].filter(e => { if (e.closest('svg,.lwp,#printroot,canvas,kbd,sup,sub')) return false; const r = e.getBoundingClientRect(); if (!r.width || !r.height) return false;
  return [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) < 12.9; }).slice(0, 5).map(e => e.tagName + '.' + e.className + ' ' + getComputedStyle(e).fontSize));
for (const pg of ['main', 'tests', 'notes', 'labs', 'profile', 'ref', 'entry', 'tasks']) { await page.evaluate(x => { PAGE = x; SCREEN = 'labs'; render(); }, pg); await W(250); const sm = await small(); ok(!sm.length, `шрифт мельче 13 px на «${pg}»: ${sm}`);
  const un = await uneven(); ok(!un.length, `блоки разной высоты на «${pg}»: ${un}`); ok(await noScroll(page), `«${pg}» с прокруткой`); }
// «Тесты»: «Самопроверка» и «Экзамен» на одной линии, попытки - внутри кнопки, таблица не шире карточки
await page.evaluate(() => { PAGE = 'tests'; render(); }); await W(250);
ok(await page.evaluate(() => [...document.querySelectorAll('tr.fz-topic')].every(r => { const [a, x] = [r.querySelector('[data-fz="self"]'), r.querySelector('[data-fz="exam"]')].map(e => e.getBoundingClientRect()); return Math.abs(a.top - x.top) < 1 && Math.abs(a.height - x.height) < 1; })), '«Самопроверка» и «Экзамен» на разной высоте');
ok(await page.evaluate(() => /3\/3/.test(document.querySelector('[data-fz="exam"]').textContent) && /Осталось попыток/.test(document.querySelector('[data-fz="exam"]').title)), 'нет попыток в кнопке «Экзамен»');
ok(await page.evaluate(() => document.querySelector('.fz-ttab').getBoundingClientRect().right <= document.querySelector('.fz-ttw').getBoundingClientRect().right + 1), 'таблица тем шире карточки');
await page.evaluate(() => { PAGE = 'main'; render(); }); await W(200);
ok(await page.evaluate(() => getComputedStyle(document.querySelector('.btn.cta')  || document.body).backgroundColor) !== 'rgba(0, 0, 0, 0)', 'нет главной кнопки');
await page.evaluate(() => { PAGE = 'tests'; render(); }); await W(300); await page.click('.fz-tta button >> nth=0'); await W(400);
await page.click('.fz-opt >> nth=0'); await W(300);
ok(await page.locator('.fz-qrep').count() === 1, 'нет кнопки «Здесь ошибка?»');
await page.click('.fz-qrep'); await W(300);
await page.check('input[name="qr-why"][value="key"]'); await page.fill('#qr-t', 'Проверьте ключ'); await page.click('[data-fz="qrsend"]'); await W(300);
const qid = await page.evaluate(() => (JSON.parse(localStorage.getItem('fz-qrep')) || [])[0]?.id);
ok(qid && /отправлено/i.test(await page.locator('.fz-qrep').textContent()), 'замечание курсанта не сохранилось');
/* стрелки векторов: буква с U+20D7 рисуется стрелкой */
await page.evaluate(() => { const q = BANK.byId['1.51']; window.__v = qTx(q.a); });
ok(/class="vec"/.test(await page.evaluate(() => window.__v)) && !(await page.evaluate(() => window.__v)).includes('⃗'), 'вектор не рисуется стрелкой');

/* преподаватель: «Вопросы тестов» */
await page.evaluate(() => { PROFILE = null; SCREEN = 'home'; render(); }); await W(300);
await page.click('[data-d="teacher"]'); await page.fill('#tp', 'test-teacher'); await page.click('[data-t="unlock"]'); await page.waitForFunction(() => SCREEN === 'teacher'); await W(300); await page.keyboard.press('Escape');
await tnav(page, 'qbank'); await W(500);
ok(await page.locator('.qf-t tr').count() > 50, 'список вопросов темы 1 пуст');
ok(await noScroll(page), '«Вопросы тестов» с прокруткой');
await page.click('[data-t="qf-tab"][data-v="rep"]'); await W(300);
ok(await page.locator('.qf-t tr.r').count() === 1, 'замечание курсанта не видно преподавателю');
await page.click('.qf-t tr.r >> nth=0'); await W(300);
ok(await page.locator('#qf-a').count() === 1 && await page.locator('.qf-x').count() >= 1, 'нет окна правки вопроса');
await page.fill('#qf-a', 'Исправленный ответ'); await page.click('[data-t="qf-save"]'); await W(300);
ok(await page.evaluate(id => BANK.byId[id].a === 'Исправленный ответ' && !!BANK.byId[id].qf, qid), 'исправление не применилось к вопросу');
// скрыть вопрос - пропадает из тестов темы
const hid = await page.evaluate(() => bankTopic(2)[0].id), n2 = await page.evaluate(() => bankTopic(2).length);
await page.evaluate(id => qfEdit(id), hid); await W(300); await page.check('#qf-hide'); await page.fill('#qf-why', 'нет рисунка'); await page.click('[data-t="qf-save"]'); await W(300);
ok(await page.evaluate(([id, n]) => bankTopic(2).length === n - 1 && !bankTopic(2).some(q => q.id === id), [hid, n2]), 'скрытый вопрос остался в тестах');
// файл исправлений: подлинный принимается, изменённый - нет
const pack = await page.evaluate(() => qfPack());
const bad = await page.evaluate(t => { const d = JSON.parse(t); d.q[Object.keys(d.q)[0]].a = 'подделка'; return JSON.stringify(d); }, pack);
// вернуть исходный - вопрос как в банке
await page.evaluate(id => qfEdit(id), qid); await W(300); await page.click('[data-t="qf-rev"]'); await W(200); await page.click('[data-ask="yes"]'); await W(300);
ok(await page.evaluate(id => BANK.byId[id].a !== 'Исправленный ответ' && !BANK.byId[id].qf, qid), '«Вернуть исходный» не вернул вопрос');

/* другой компьютер (курсант): принимает файл исправлений */
const p2 = await mk(); await p2.goto('http://127.0.0.1:4180/', { waitUntil: 'networkidle' }); await p2.evaluate(() => bankLoad());
await p2.evaluate(t => qfImport(t), bad); await p2.waitForTimeout(500);
ok(await p2.evaluate(() => !localStorage.getItem('fz-qfix-imp')), 'изменённый файл исправлений принят');
await p2.evaluate(t => qfImport(t), pack); await p2.waitForTimeout(800);
ok(await p2.evaluate(([q, h]) => BANK.byId[q].a === 'Исправленный ответ' && BANK.byId[h].broken === true, [qid, hid]), 'файл исправлений не применился на другом компьютере');

/* сохранность: нет места - предупреждение и запись в журнал */
await page.evaluate(() => { const o = Storage.prototype.setItem; window.__set = o; Storage.prototype.setItem = function (k, v) { if (k !== 'fz-errlog') throw new DOMException('full', 'QuotaExceededError'); return o.call(this, k, v); }; });
await page.evaluate(() => { store.set('fz-test', { a: 1 }); lsSet('fz-test2', '1'); });
await page.evaluate(() => { Storage.prototype.setItem = window.__set; });
ok(/закончилось место/.test(await page.locator('#toasts').textContent()), 'нет предупреждения о нехватке места');
ok(await page.evaluate(() => fzErrors().some(e => /fz-test/.test(e.msg))), 'неудачная запись не попала в журнал');
// журнал ошибок: ошибка в обработчике попадает в журнал и в отчёт
await page.evaluate(() => setTimeout(() => { throw new Error('проверка журнала'); }, 0)); await W(200);
ok(await page.evaluate(() => fzErrors().some(e => /проверка журнала/.test(e.msg)) && /проверка журнала/.test(fzErrReport()) && /Физпрактикум/.test(fzErrReport())), 'ошибка не записана в журнал');
errors.length = 0;
ok(await page.evaluate(() => fzStoreUse() > 0 && /Отчёт об ошибках/.test(fzAboutCare())), 'нет «Отчёта об ошибках» в «О программе»');

/* резервная копия: плитка в «Файлы и папка», сохранение и восстановление */
await page.evaluate(() => { TLAB = 'files'; render(); }); await W(300);
ok(await page.locator('[data-fz="bk-save"]').count() === 1 && await page.locator('[data-fz="bk-load"]').count() === 1 && await page.locator('.fz-tile .fz-mem').count() === 1, 'нет плитки резервной копии');
ok(await noScroll(page), '«Файлы и папка» с прокруткой'); ok(!(await uneven()).length, 'плитки «Файлы и папка» разной высоты: ' + await uneven());
await page.evaluate(() => { TLAB = 'umk'; render(); }); await W(300); ok(!(await uneven()).length, 'блоки УМК разной высоты: ' + await uneven()); await page.evaluate(() => { TLAB = 'files'; render(); }); await W(300);
const bk = await page.evaluate(() => { localStorage.setItem('fz-bk-mark', 'было'); return fzBackupPack(); });
ok(await page.evaluate(t => !fzBackupParse(t.replace('было', 'стало')), bk), 'изменённая копия принята');
await page.evaluate(() => { localStorage.setItem('fz-bk-mark', 'потом'); localStorage.setItem('fz-bk-new', '1'); });
await page.evaluate(t => fzBackupLoad(t), bk); await W(300);
await Promise.all([page.waitForEvent('load'), page.click('[data-ask="yes"]')]); await W(500);
ok(await page.evaluate(() => localStorage.getItem('fz-bk-mark') === 'было' && localStorage.getItem('fz-bk-new') === null), 'данные из копии не восстановились');
ok(await page.evaluate(() => !!JSON.parse(localStorage.getItem('fz-qfix')).q), 'после восстановления пропали исправления вопросов');

ok(!errors.length, 'ошибки страницы: ' + errors.join('; '));
console.log('OK: 2.24 - исправления вопросов, замечания курсантов, соглашение 1.2, шрифт, векторы, нет места, журнал ошибок, резервная копия');
await b.close();
