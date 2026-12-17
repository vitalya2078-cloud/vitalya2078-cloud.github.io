// Задачи: проверка решений по всем задачам сборника и полное решение одной задачи через интерфейс,
// затем файл решения в кабинете преподавателя.
// Запуск: сервер на 127.0.0.1:4180 (lw3-desktop/dist); node lw3-desktop/tests/e2e-tasks.mjs   (SHOTS=папка — снимки)
import { chromium } from 'playwright';
// кабинет в виде «Ядро»: разделы собраны в группы - сначала открыть группу, потом раздел
const tnav = async (p, v) => { const s = `.fz-nav [data-t="tlab"][data-v="${v}"]`; if (!(await p.isVisible(s))) { const g = await p.evaluate(v => typeof tNavGrp === 'function' ? tNavGrp(v) : '', v); if (g) { await p.click(`.fz-nav [data-t="tgrp"][data-v="${g}"]`); await p.waitForTimeout(200); } } if (await p.isVisible(s)) await p.click(s); };
const BASE = process.env.BASE || 'http://127.0.0.1:4180/', SHOTS = process.env.SHOTS;
const b = await chromium.launch(process.env.FZ_CHROME ? { executablePath: process.env.FZ_CHROME } : {}); const page = await b.newPage({ viewport: { width: 1440, height: 900 } });
const errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => m.type() === 'error' && errors.push(m.text()));
page.on('dialog', d => d.accept()); await page.addInitScript(() => { window.FZ_AUTOASK = true; });
const pick = async (sel, v) => { await page.click(`${sel} + button.fzs`); await page.waitForSelector('#fzs-pop'); const i = await page.$eval(sel, (s, v) => [...s.options].findIndex(o => o.value === v), v); await page.click(`#fzs-pop [data-fzsi="${i}"]`); await page.waitForTimeout(150); };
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
// задачи лежат отдельным файлом js/work.js и подгружаются при первом входе в раздел - загружаем заранее
must(await page.evaluate(() => !fzHas('work') && typeof TK_BANK === 'undefined'), 'задачи загружены при запуске, а должны - при входе в раздел');
must(await page.evaluate(() => fzChunk('work')) === true && await page.evaluate(() => fzHas('work') && TK_BANK.length > 0), 'файл задач не подгрузился');
const all = await page.evaluate(() => {
  const SIU = { 'см': 'м', 'мм': 'м', 'км': 'м', 'см²': 'м²', 'мм²': 'м²', 'кПа': 'Па', 'МПа': 'Па', 'л': 'м³', '°C': 'К', 'г': 'кг', 'мин': 'с', 'нКл': 'Кл', 'мТл': 'Тл', 'нм': 'м', 'мс': 'с', 'мкг': 'кг', 'сут': 'с', 'год': 'с', 'эВ': 'Дж', 'а.е.м.': 'кг', '°': 'рад', 'мм⁻¹': 'м⁻¹', 'г/моль': 'кг/моль', 'т': 'кг', 'кН': 'Н', 'мГн': 'Гн', 'нФ': 'Ф', 'кГц': 'Гц', 'мкм': 'м', 'мВт': 'Вт', 'МэВ': 'Дж', 'МВт': 'Вт' };
  const num = v => { if (v === 0) return '0'; const e = Math.floor(Math.log10(Math.abs(v))); if (e >= -2 && e < 6) return String(+v.toPrecision(6)).replace('.', ','); const m = v / Math.pow(10, e); return String(+m.toPrecision(6)).replace('.', ',') + '·10^' + e; };
  const out = [];
  for (const T of TK_BANK) {
    for (let s = 0; s < 4; s++) {
      const V = tkVariant(T, 'test|' + T.id + '|' + s), w = { id: T.id, att: 1, seed: 'x', given: [], find: [], lines: T.sol.slice(), ans: {}, hints: 0, checks: 0 };
      // псевдонимы в задаче не должны повторяться
      const seen = {}; Object.values(V.Q).forEach(d => d.s.forEach(x => { const k = tkNormSym(x); if (seen[k] && seen[k] !== d.k) out.push(`${T.id}: обозначение ${x} у ${seen[k]} и ${d.k}`); seen[k] = d.k; }));
      for (const d of Object.values(V.Q)) {
        if (d.role === 'given') { const su = SIU[d.u]; w.given.push({ s: d.s[0], v: d.u === '°C' ? String(d.v) : num(d.v), u: d.u, sv: su ? num(d.si) : '', su: su || '' }); }
        if (d.role === 'const' || d.role === 'fixed') { const su = SIU[d.u]; w.given.push({ s: d.s[0], v: num(d.v), u: d.u, sv: su ? num(d.si) : '', su: su || '' }); }
        if (d.role === 'find') { w.find.push(d.s[0]); w.ans[tkNormSym(d.s[0])] = { v: num(unIsSI(unParse(d.u)) ? d.si : (d.si - (unParse(d.u).off || 0)) / unParse(d.u).f), u: d.u }; }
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
must(all.n >= 68, 'в сборнике меньше 68 задач');
must(!all.out.length, 'проверка сборника:\n  ' + all.out.join('\n  '));

// 2б. образцы решения: формулы шагов верны, результат расчёта совпадает с ответом, всё рисуется
const exs = await page.evaluate(() => {
  const out = [];
  for (const T of TK_EXAMPLES) {
    const V = tkVariant(T, 'example'), w = tbPerfect(V), M = tkCheck(V, w, true), env = tkExEnv(V);
    M.LV.forEach(x => { if (x.st !== 'ok' && x.st !== 'def') out.push(`${T.id}: шаг ${x.i + 1} «${T.sol[x.i]}» — ${x.st} ${x.m || ''}`); });
    Object.entries(M.AV).forEach(([k, x]) => { if (x.st !== 'ok') out.push(`${T.id}: ответ ${k} ${x.m}`); });
    T.steps.forEach((st, i) => { if (!st.calc) return; let S; try { S = tkStepTex(st, env); } catch (e) { return out.push(`${T.id}: шаг ${i + 1}: ${e.message}`); }
      if (!Number.isFinite(S.v)) out.push(`${T.id}: шаг ${i + 1} не вычисляется`);
      const lhs = tkNormSym(st.f.split('=')[0]); const d = Object.values(V.Q).find(q => q.s.some(x => tkNormSym(x) === lhs));
      if (d && !fmClose(S.v, d.si, 1e-6)) out.push(`${T.id}: шаг ${i + 1} даёт ${S.v}, а ${lhs} = ${d.si}`);
      if (/undefined|NaN/.test(S.calc)) out.push(`${T.id}: шаг ${i + 1}: ${S.calc}`); });
    if (!T.idea || T.steps.some(st => !st.e)) out.push(`${T.id}: нет объяснения`);
  }
  return out;
});
must(!exs.length, 'образцы решения:\n  ' + exs.join('\n  '));

// 3. интерфейс: раздел, задача, ввод с клавиатуры, проверка, подсказка, сдача
await page.click('[data-d="page"][data-v="tasks"]'); await W(300);
await page.click('[data-tk="flt"][data-v="0"]'); await W(300);
must(await page.locator('.tk-card:not(.ex)').count() === all.n && await page.locator('.tk-card.ex').count() === 18, 'не все задачи / образцы в списке');
await shot('list');
for (const id of ['x2', 'x8', 'x12', 'x17']) { await page.click(`[data-tk="open"][data-v="${id}"]`); await W(500);
  must(await page.locator('.tk-xs').count() >= 1 && await page.locator('.tk-xf.calc .katex').count() >= 1 && !(await page.textContent('.tk-ex')).includes('undefined') && await page.evaluate(() => { const t = [...document.querySelectorAll('.tk-xf.calc .katex-html')].map(e => e.textContent).join(' '); return t.includes('≈') && !t.includes('approx'); }), 'образец ' + id + ' не показан');
  await shot('example-' + id); await page.click('.fz-tb [data-tk="back"]'); await W(300); }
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
await page.waitForSelector('math-field.tk-mf', { timeout: 10000 }); await page.click('math-field.tk-mf'); await page.keyboard.type('v = ');
await page.click('[data-tkins="sqrt"]'); await page.keyboard.type('2gh');
must(/\\sqrt\{2gh\}/.test(await page.$eval('math-field.tk-mf', m => m.value)), 'корень не виден сразу при вводе');
await page.waitForFunction(() => tkWork(TK).lines[0].replace(/ /g, '') === 'v=sqrt(2gh)', null, { timeout: 2000 }).catch(() => {});   // MathLive сообщает о вводе с задержкой
must((await page.evaluate(() => tkWork(TK).lines[0])).replace(/ /g, '') === 'v=sqrt(2gh)', 'строка с корнем сохранена неверно: ' + await page.evaluate(() => tkWork(TK).lines[0]));
await shot('typing');
await page.keyboard.press('Enter'); await page.keyboard.type('Q = vS'); await page.keyboard.press('Enter');   // сразу, без пауз: набранное не теряется
await page.keyboard.type('Q = v^3 S'); await page.click('.tk-cond'); await W(200);   // неверная строка
must(await page.locator('math-field.tk-mf').count() === 3, 'строки решения не в виде формул: ' + await page.locator('math-field.tk-mf').count());
console.log('  строки:', JSON.stringify(await page.evaluate(() => tkWork(TK).lines)));
await page.click('[data-tk="check"]'); await W(400);
must(await page.locator('.tk-cs .tk-row.bad').count() === 1, 'ошибка перевода в СИ не подсвечена');
must(await page.locator('.tk-cg .tk-row.ok').count() >= 3, 'верные данные не подсвечены зелёным');
must(await page.locator('.tk-line.ok').count() === 2 && await page.locator('.tk-line.bad').count() === 1, 'проверка строк решения неверна');
must((await page.textContent('.tk-msgs')).includes('перевод'), 'нет замечания о переводе');
await shot('check');
// исправляем: перевод, лишняя строка; ответ
await page.click('.tk-cs .tk-row.bad .tk-f.num'); await page.keyboard.press('Control+A'); await page.keyboard.type(String(V.S).replace('.', ',') + '*10^-4');
await page.click('.tk-line.bad .tk-f'); await page.keyboard.press('Control+A'); await page.keyboard.press('Backspace'); await page.keyboard.press('Backspace'); await W(200);
await page.evaluate(() => { window.FZ_AUTOASK = false; });
await page.click('[data-tk="hint"]'); await W(200);
must(await page.locator('#ask .ask-box').isVisible() && (await page.textContent('#ask')).includes('Открыть подсказку 1'), 'нет своего окна подтверждения для подсказки');
await page.keyboard.press('Escape'); await W(150); must(await page.locator('#ask').isHidden() && await page.locator('.tk-hint.open').count() === 0, 'Esc не отменил подсказку');
const hb = await page.locator('.tk-hint.tk-hl').first().boundingBox(), hb2 = await page.locator('.tk-hint.tk-hl').nth(1).boundingBox(); must(hb && hb2 && hb2.y - (hb.y + hb.height) < 12, 'подсказки разъехались: ' + JSON.stringify([hb, hb2]));
await page.click('[data-tk="hint"]'); await W(150); await page.keyboard.press('Enter'); await W(300); await page.evaluate(() => { window.FZ_AUTOASK = true; });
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


// 5. конструктор задач: преподаватель составляет задачу → файл задач → курсант решает → «5»; преподаватель видит лист
await page.evaluate(() => { TROWS = []; SCREEN = 'teacher'; render(); });
await tnav(page, 'tbank'); await W(200);
await page.click('[data-t="tb-new"]'); await W(200);
await pick('[data-tbf="topic"]', '1');
await page.fill('[data-tbf="title"]', 'Тело на горке'); await page.fill('[data-tbf="sec"]', 'Законы сохранения');
await page.fill('[data-tbf="text"]', 'Тело массой {m} соскальзывает без трения с горки высотой {h}. Определите потенциальную энергию тела на вершине и его скорость у основания.');
await page.fill('[data-tbf="q.0.s"]', 'm'); await page.fill('[data-tbf="q.0.n"]', 'масса'); await page.fill('[data-tbf="q.0.a"]', '1'); await page.fill('[data-tbf="q.0.b"]', '5'); await page.fill('[data-tbf="q.0.st"]', '0,5'); await page.fill('[data-tbf="q.0.u"]', 'кг');
await page.fill('[data-tbf="q.1.s"]', 'E, E_п'); await page.fill('[data-tbf="q.1.f"]', 'm g h'); await page.fill('[data-tbf="q.1.u"]', 'Дж');
await page.click('[data-t="tb-qadd"][data-v="given"]'); await W(150);
await page.fill('[data-tbf="q.2.s"]', 'h'); await page.fill('[data-tbf="q.2.a"]', '20'); await page.fill('[data-tbf="q.2.b"]', '80'); await page.fill('[data-tbf="q.2.st"]', '10'); await page.fill('[data-tbf="q.2.u"]', 'см');
await page.click('[data-t="tb-qadd"][data-v="const"]'); await W(150);
await page.fill('[data-tbf="q.3.s"]', 'g'); await page.fill('[data-tbf="q.3.a"]', '9,81'); await page.fill('[data-tbf="q.3.u"]', 'м/с^2');
await page.click('[data-t="tb-qadd"][data-v="find"]'); await W(150);
await page.fill('[data-tbf="q.4.s"]', 'v, υ'); await page.fill('[data-tbf="q.4.f"]', 'sqrt(2 g h)'); await page.fill('[data-tbf="q.4.u"]', 'м/с');
for (let i = 0; i < 3; i++) await page.fill(`[data-tbf="hints.${i}"]`, 'Подсказка ' + (i + 1));
// ошибка в эталоне ловится
await page.fill('[data-tbf="sol"]', 'E = m g h\nv = sqrt(g h)'); await page.click('[data-t="tb-check"]'); await W(300);
must(await page.locator('.tb-res.bad').count() === 1 && (await page.textContent('.tb-res')).includes('строка 2'), 'ошибка в эталонном решении не найдена');
await page.fill('[data-tbf="sol"]', 'E = m g h\nm g h = m v^2/2\nv = sqrt(2 g h)'); await page.click('[data-t="tb-check"]'); await W(300);
must(await page.locator('.tb-res.ok').count() === 1, 'задача преподавателя не прошла проверку: ' + await page.textContent('#tb-res'));
// картинка к задаче (уходит в файл задач, курсант видит под условием)
await page.setInputFiles('#tb-imgf', new URL('data/task-gas.jpg', import.meta.url).pathname); await page.waitForSelector('.tb-img img');
must(await page.evaluate(() => /^data:image\/(webp|jpeg);base64,/.test(TBE.img) && TBE.img.length < 360000), 'картинка задачи не сжата');
// панель символов: буква вставляется в поле с курсором
await page.click('[data-tbf="q.0.n"]'); await page.press('[data-tbf="q.0.n"]', 'End'); await page.click('[data-tbch="ρ"]');
must((await page.inputValue('[data-tbf="q.0.n"]')) === 'массаρ', 'панель символов не вставила букву: ' + await page.inputValue('[data-tbf="q.0.n"]'));
await page.fill('[data-tbf="q.0.n"]', 'масса');
await shot('constructor');
await page.click('[data-t="tb-save"]'); await W(200);
// «Заполнить по условию»: обычный текст задачи → величины, формулы, решение, проверка
await page.click('[data-t="tb-new"]'); await W(200);
await page.fill('#tb-src', 'Какое количество теплоты необходимо, чтобы нагреть 3 кг воды от 20 °C до 80 °C?');
await page.click('[data-t="tb-auto"]'); await page.waitForSelector('#tb-amsg .ok, #tb-amsg .bad', { timeout: 20000 });
must(/задача работает/.test(await page.textContent('#tb-amsg')) && await page.locator('.tb-res.ok').count() === 1, 'заполнение по условию: ' + await page.textContent('#tb-amsg'));
must(await page.evaluate(() => TBE.text.includes('{m}') && +TBE.topic === 4 && TBE.q.some(r => r.role === 'find' && r.s === 'Q' && /c·m·Δt|m·c·Δt/.test(r.f)) && TBE.sol.length >= 2), 'заполнение по условию: ' + await page.evaluate(() => JSON.stringify([TBE.text, TBE.topic, TBE.q, TBE.sol])));
await shot('constructor-auto');
// вузовские задачи: газ Ван-дер-Ваальса (постоянные из справочника), атом водорода (уровни словами)
for (const [txt, top, re] of [['Углекислый газ количеством вещества 3 моль изотермически расширяется при температуре 300 К от объёма 1 л до объёма 6 л. Определите работу газа, считая его газом Ван-дер-Ваальса.', 4, /ln\(/],
  ['Определите длину волны фотона, который излучает атом водорода при переходе с четвёртого уровня на второй.', 7, /R_H/]]) {
  const R = await page.evaluate(t => { const R = tbAutoFill(t, tbClean(tbNew())); if (R.err) return { err: R.err }; const C = tbCheck(tbClean(R.def)); return { ok: R.ok, errs: C.errs, topic: R.def.topic, f: R.def.q.filter(r => r.role === 'find').map(r => r.f).join(' ') }; }, txt);
  must(R.ok && !R.errs.length && R.topic === top && re.test(R.f), 'вузовская задача по условию: ' + JSON.stringify(R) + ' - ' + txt);
}
await page.click('[data-t="tb-cancel"]'); await W(200);
must(await page.locator('.tb-row').count() === 1, 'задача не сохранилась в списке');
const tfile = await page.evaluate(() => tkPackDefs(tbDefs()));
const tfake = JSON.parse(tfile); tfake.tasks[0].q[0].a = '100';
must((await page.evaluate(t => tkUnpackDefs(t).err || '', JSON.stringify(tfake))).includes('изменён'), 'подделка файла задач не обнаружена');
// курсант загружает файл задач
await page.evaluate(() => { SCREEN = 'labs'; PAGE = 'tasks'; TK = ''; TKF = 0; store.set(TBKEY, []); render(); });
await page.evaluate(t => continueFrom(t), tfile); await W(300);
must(await page.locator('.tk-card:not(.ex)').count() === all.n + 1 && await page.locator('.tk-card.cust').count() === 1, 'задача преподавателя не появилась у курсанта');
await page.click('[data-tk="flt"][data-v="1"]'); await W(200);
must(await page.locator('.tk-topic').count() === 1 && (await page.textContent('.tk-topic')).includes('Законы сохранения · от преподавателя'), 'фильтр по теме / подраздел преподавателя');
await page.click('[data-tk="flt"][data-v="2"]'); await W(200);
must(await page.locator('.tk-card:not(.ex)').count() === 6 && await page.locator('.tk-card.ex').count() === 2, 'в теме 2 должно быть 6 задач и 2 образца');
await page.click('[data-tk="flt"][data-v="0"]'); await W(200);
await shot('list-all');
await page.click('.tk-card.cust'); await W(500);
must((await page.textContent('.tk-cond')).includes('кг'), 'в условии нет значений варианта');
must(await page.locator('.tk-img img').count() === 1, 'курсант не видит картинку к задаче');
const cg = await page.evaluate(() => { const V = TKV, w = tbPerfect(V), W0 = tkWork(V.T.id); Object.assign(W0, { given: w.given, find: w.find, lines: w.lines, ans: w.ans }); tkPut(W0); return V.T.id; });
await page.evaluate(() => render()); await W(300);
await page.click('[data-tk="submit"]'); await W(500);
must((await page.textContent('.tk-grade')).includes('5'), 'решение задачи преподавателя не оценено на «5»');
const cfile = await page.evaluate(id => packTask(tkWork(id)), cg);
await page.evaluate(() => { store.set(TK_CKEY, []); TK_CUST = null; TROWS = []; SCREEN = 'teacher'; TLAB = 'task'; render(); });   // другой компьютер: задачи в файле решения
await page.evaluate(t => teacherAddTexts([{ name: 'c.lw3', text: t }]), cfile); await page.evaluate(() => { TLAB = 'task'; render(); }); await W(300);
await page.click('table.tt tr.r'); await W(500);
must(await page.locator('#modal .tk-sheet').count() === 1 && (await page.textContent('#modal')).includes('Тело на горке'), 'преподаватель не видит решение своей задачи');
await page.keyboard.press('Escape');

must(!errors.length, 'ошибки в консоли: ' + errors.join(' | '));
console.log(`OK: задачи — ${all.n} задач по 9 темам, проверка решений, ввод, подсказки, сдача, кабинет преподавателя, конструктор задач и файл задач`);
await b.close();
