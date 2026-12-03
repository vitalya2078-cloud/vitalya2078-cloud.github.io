// Практические занятия: проверка решений по всем задачам сборника и полное решение одной задачи через интерфейс,
// затем файл решения в кабинете преподавателя.
// Запуск: сервер на 127.0.0.1:4180 (lw3-desktop/dist); node lw3-desktop/tests/e2e-tasks.mjs   (SHOTS=папка — снимки)
import { chromium } from 'playwright';
const BASE = process.env.BASE || 'http://127.0.0.1:4180/', SHOTS = process.env.SHOTS;
const b = await chromium.launch(process.env.FZ_CHROME ? { executablePath: process.env.FZ_CHROME } : {}); const page = await b.newPage({ viewport: { width: 1440, height: 900 } });
const errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => m.type() === 'error' && errors.push(m.text()));
page.on('dialog', d => d.accept());
const must = (c, m) => { if (!c) { console.error('FAIL:', m); process.exit(1); } };
const W = ms => page.waitForTimeout(ms);
const shot = async n => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/tasks-${n}.png`, fullPage: false }); };

await page.goto(BASE, { waitUntil: 'networkidle' });
await page.fill('#np-fio', 'Решалкин Иван Иванович'); await page.fill('#np-group', '103'); await page.fill('#np-pw', '1234'); await page.fill('#np-pw2', '1234');
await page.check('#np-eula'); await page.click('[data-d="register"]'); await W(400); await page.keyboard.press('Escape'); await W(300);

// 1. разбор записи формул
const parse = await page.evaluate(() => {
  const t = s => { try { return fmLineTex(fmTyping(s)); } catch (e) { return 'ERR ' + e.message; } };
  return { frac: t('p_0 + rho g h = p_0 + rho v^2/2'), root: t('v = sqrt(2gh)'), num: fmNumber('2·10^-4'), u1: unParse('кг/м³').f, u2: unParse('мм рт. ст.').f, c: unToSI(20, unParse('°C')), err: t('v = (2gh') };
});
must(parse.frac.includes('\\dfrac{\\rho {v}^{2}}{2}') && parse.frac.includes('p_{0}'), 'дробь/индекс в формуле: ' + parse.frac);
must(parse.root.includes('\\sqrt{2 g h}'), 'корень: ' + parse.root);
must(Math.abs(parse.num - 2e-4) < 1e-12 && parse.u1 === 1 && Math.abs(parse.u2 - 133.322) < 1e-6 && Math.abs(parse.c - 293.15) < 1e-9, 'числа и единицы ' + JSON.stringify(parse));
must(parse.err.startsWith('ERR') && parse.err.includes('скобка'), 'ошибка скобки не распознана: ' + parse.err);

// 2. все задачи: эталонное решение → «5»; ошибки находятся
const all = await page.evaluate(() => {
  const SIU = { 'см': 'м', 'мм': 'м', 'км': 'м', 'см²': 'м²', 'мм²': 'м²', 'кПа': 'Па', 'МПа': 'Па', 'л': 'м³', '°C': 'К', 'г': 'кг', 'мин': 'с' };
  const num = v => { if (v === 0) return '0'; const e = Math.floor(Math.log10(Math.abs(v))); if (e >= -2 && e < 6) return String(+v.toPrecision(6)).replace('.', ','); const m = v / Math.pow(10, e); return String(+m.toPrecision(6)).replace('.', ',') + '·10^' + e; };
  const out = [];
  for (const T of TK_BANK) {
    for (let s = 0; s < 4; s++) {
      const V = tkVariant(T, 'test|' + T.id + '|' + s), w = { id: T.id, att: 1, seed: 'x', given: [], find: [], lines: T.sol.slice(), ans: {}, hints: 0, checks: 0 };
      // псевдонимы в задаче не должны повторяться
      const seen = {}; Object.values(V.Q).forEach(d => d.s.forEach(x => { const k = tkNormSym(x); if (seen[k] && seen[k] !== d.k) out.push(`${T.id}: обозначение ${x} у ${seen[k]} и ${d.k}`); seen[k] = d.k; }));
      for (const d of Object.values(V.Q)) {
        if (d.role === 'given') { const su = SIU[d.u]; w.given.push({ s: d.s[0], v: d.u === '°C' ? String(d.v) : num(d.v), u: d.u, sv: su ? num(d.si) : '', su: su || '' }); }
        if (d.role === 'const') w.given.push({ s: d.s[0], v: num(d.v), u: d.u, sv: '', su: '' });
        if (d.role === 'find') { w.find.push(d.s[0]); w.ans[tkNormSym(d.s[0])] = { v: num(d.si), u: d.u }; }
      }
      const M = tkCheck(V, w, true), G = tkGrade(M, w);
      const bad = [...M.GV.rows.filter(x => x.st !== 'ok' || x.si_st === 'bad').map(x => 'дано ' + w.given[x.i].s + ': ' + (x.m || x.si_m)), ...M.LV.filter(x => x.st === 'bad').map(x => 'строка ' + w.lines[x.i] + ': ' + x.m),
        ...Object.entries(M.AV).filter(([, x]) => x.st !== 'ok').map(([k, x]) => 'ответ ' + k + ': ' + x.m)];
      if (M.GV.missing || M.FV.missing) bad.push('не хватает ' + M.GV.missing + '/' + M.FV.missing);
      if (!M.LV.some(x => x.st === 'ok')) bad.push('нет ни одной засчитанной строки');
      if (s === 0) M.LV.filter(x => x.st === 'warn' && !(T.id === 'g7' && x.i === 0)).forEach(x => out.push(`${T.id}: эталонная строка не проверяется: ${w.lines[x.i]}`));
      if (G.g !== 5 || bad.length) out.push(`${T.id} (вариант ${s}): «${G.g}» ${bad.join('; ')}`);
      if (Object.values(V.Q).some(d => d.si !== undefined && !Number.isFinite(d.si))) out.push(`${T.id}: нечисловое значение`);
      // ошибки: неверная формула, неверный ответ, неверный перевод
      if (s === 0) {
        const w2 = JSON.parse(JSON.stringify(w)); w2.lines = [T.sol[T.sol.length - 1] + '·2'];
        if (tkCheck(V, w2, true).LV[0].st !== 'bad') out.push(`${T.id}: неверная формула не замечена (${w2.lines[0]})`);
        const w3 = JSON.parse(JSON.stringify(w)); const k = Object.keys(w3.ans)[0]; w3.ans[k].v = num(fmNumber(w3.ans[k].v) * 1.1);
        const M3 = tkCheck(V, w3, true); if (M3.aOk || tkGrade(M3, w3).g > 3) out.push(`${T.id}: неверный ответ не замечен`);
        const gi = w.given.findIndex(g => g.su); if (gi >= 0) { const w4 = JSON.parse(JSON.stringify(w)); w4.given[gi].sv = num(fmNumber(w4.given[gi].sv) * 10); if (!tkCheck(V, w4, true).sBad) out.push(`${T.id}: неверный перевод в СИ не замечен`); }
      }
    }
  }
  return { n: TK_BANK.length, out };
});
must(all.n >= 20, 'в сборнике меньше 20 задач');
must(!all.out.length, 'проверка сборника:\n  ' + all.out.join('\n  '));

// 3. интерфейс: раздел, задача, ввод с клавиатуры, проверка, подсказка, сдача
await page.click('[data-d="page"][data-v="tasks"]'); await W(300);
must(await page.locator('.tk-card').count() === all.n, 'не все задачи в списке');
await shot('list');
await page.click('[data-tk="open"][data-v="f1"]'); await W(600);
must(await page.locator('.tk-sheet').count() === 1, 'нет листа решения');
const V = await page.evaluate(() => ({ h: TKV.Q.h.v, S: TKV.Q.S.v, v: TKV.Q.v.si, Q: TKV.Q.Q.si }));
const typeIn = async (sel, text) => { await page.click(sel); await page.keyboard.type(text); };
await typeIn('[data-tkk="gs"][data-i="0"]', 'h'); await page.keyboard.press('Tab'); await page.keyboard.type(String(V.h).replace('.', ',')); await page.keyboard.press('Tab'); await page.keyboard.type('см');
await page.keyboard.press('Enter'); await W(200);
await page.keyboard.type('S'); await page.keyboard.press('Tab'); await page.keyboard.type(String(V.S).replace('.', ',')); await page.keyboard.press('Tab'); await page.keyboard.type('см2');
await page.click('[data-tk="ref"][data-s="g"]'); await W(200);
await typeIn('[data-tkk="sv"][data-i="0"]', String(V.h / 100).replace('.', ',')); await page.keyboard.press('Tab'); await page.keyboard.type('м');
await typeIn('[data-tkk="sv"][data-i="1"]', String(V.S).replace('.', ',') + '*10^-2'); await page.keyboard.press('Tab'); await page.keyboard.type('м2');   // ошибка: надо 10^-4
await typeIn('[data-tkk="fs"][data-i="0"]', 'v'); await page.keyboard.press('Enter'); await W(200); await page.keyboard.type('Q'); await page.click('.tk-cond'); await W(200);
// формулы — с кнопок и с клавиатуры
await page.click('[data-tkk="l"][data-i="0"]'); await page.keyboard.type('v = ');
await page.click('[data-tkins="sqrt"]'); await page.keyboard.type('2gh');
must(await page.locator('.tk-pre .katex').count() === 1, 'нет живого просмотра формулы');
await shot('typing');
await page.keyboard.press('Enter'); await W(200); await page.keyboard.type('Q = vS'); await page.keyboard.press('Enter'); await W(200);
await page.keyboard.type('Q = v^3 S'); await page.click('.tk-cond'); await W(200);   // неверная строка
must(await page.locator('.tk-line .tk-v .katex .sqrt').count() >= 1, 'корень не нарисован на листе');
await page.click('[data-tk="check"]'); await W(400);
must(await page.locator('.tk-cs .tk-row.bad').count() === 1, 'ошибка перевода в СИ не подсвечена');
must(await page.locator('.tk-cg .tk-row.ok').count() >= 3, 'верные данные не подсвечены зелёным');
must(await page.locator('.tk-line.ok').count() === 2 && await page.locator('.tk-line.bad').count() === 1, 'проверка строк решения неверна');
must((await page.textContent('.tk-msgs')).includes('перевод'), 'нет замечания о переводе');
await shot('check');
// исправляем: перевод, лишняя строка; ответ
await page.click('.tk-cs .tk-row.bad .tk-f.num'); await page.keyboard.press('Control+A'); await page.keyboard.type(String(V.S).replace('.', ',') + '*10^-4');
await page.click('.tk-line.bad .tk-f'); await page.keyboard.press('Control+A'); await page.keyboard.press('Backspace'); await page.keyboard.press('Backspace'); await W(200);
await page.click('[data-tk="hint"]'); await W(300);
must(await page.locator('.tk-hint.open').count() === 1 && (await page.textContent('.tk-top')).includes('Оценка не выше 4'), 'подсказка не открылась / оценка не ограничена');
const f3 = x => { const e = Math.floor(Math.log10(x)), m = x / 10 ** e; return e > -3 ? String(+x.toPrecision(3)).replace('.', ',') : String(+m.toPrecision(3)).replace('.', ',') + '*10^' + e; };
await typeIn('[data-tkk="av"][data-i="v"]', f3(V.v)); await page.keyboard.press('Tab'); await page.keyboard.type('м/с');
await typeIn('[data-tkk="av"][data-i="Q"]', f3(V.Q)); await page.keyboard.press('Tab'); await page.keyboard.type('м3/с');
await page.click('.tk-cond'); await W(200);
await page.click('[data-tk="submit"]'); await W(500);
must(await page.locator('.tk-result').count() === 1, 'решение не сдано');
const grade = await page.textContent('.tk-grade');
must(grade.includes('4'), 'оценка должна быть «4» (одна подсказка), а не ' + grade);
await shot('done');
const file = await page.evaluate(() => packTask(tkWork('f1')));

// 4. кабинет преподавателя: файл решения, лист курсанта, своя оценка, журнал
await page.evaluate(() => { SCREEN = 'teacher'; TLAB = 'home'; render(); });
await page.evaluate(t => teacherAddTexts([{ name: 'Задача_f1.lw3', text: t }]), file); await W(300);
await page.evaluate(() => { TLAB = 'task'; render(); }); await W(300);
must(await page.locator('table.tt tr.r').count() === 1, 'решение не появилось у преподавателя');
must((await page.textContent('table.tt')).includes('подлинный'), 'подпись файла не подтверждена');
await page.click('table.tt tr.r'); await W(500);
must(await page.locator('#modal .tk-sheet').count() === 1 && await page.locator('#modal .tk-line.ok').count() >= 2, 'преподаватель не видит лист решения');
await shot('teacher');
await page.click('#modal [data-t="tgrade"][data-v="5"]'); await W(300);
must((await page.textContent('table.tt')).includes('преп.'), 'оценка преподавателя не сохранилась');
await page.evaluate(() => { TLAB = 'journal'; render(); }); await W(200);
must((await page.textContent('table.tj')).includes('1 · ср. 5'), 'журнал: нет колонки задач');
// подделка файла
const fake = JSON.parse(file); fake.state.task.grade = 5; fake.summary.grade = 5; fake.state.task.W.hints = 0;
await page.evaluate(t => { TROWS = []; teacherAddTexts([{ name: 'x.lw3', text: t }]); TLAB = 'task'; render(); }, JSON.stringify(fake)); await W(200);
must((await page.textContent('table.tt')).includes('изменён'), 'подделка файла не обнаружена');

must(!errors.length, 'ошибки в консоли: ' + errors.join(' | '));
console.log(`OK: практические занятия — ${all.n} задач, проверка решений, ввод, подсказки, сдача, кабинет преподавателя`);
await b.close();
