import { chromium } from 'playwright';
// кабинет в виде «Ядро»: разделы собраны в группы - сначала открыть группу, потом раздел
const tnav = async (p, v) => { const s = `.fz-nav [data-t="tlab"][data-v="${v}"]`; if (!(await p.isVisible(s))) { const g = await p.evaluate(v => typeof tNavGrp === 'function' ? tNavGrp(v) : '', v); if (g) { await p.click(`.fz-nav [data-t="tgrp"][data-v="${g}"]`); await p.waitForTimeout(200); } } if (await p.isVisible(s)) await p.click(s); };
// «Физпрактикум»: конструктор конспектов - набор прямо в готовом виде, оформление кнопками, цитата, формула, картинка с обтеканием и подписью,
// видео только по желанию; правка встроенного конспекта курса; публикация по сети; конспект у курсанта
const O = process.env.O;
const ok = (c, m) => { if (!c) { console.error('FAIL:', m); process.exit(1); } };
const b = await chromium.launch(process.env.FZ_CHROME ? { executablePath: process.env.FZ_CHROME } : {}); const page = await b.newPage({ viewport: { width: 1440, height: 900 } });
const errors = []; page.on('pageerror', e => errors.push(e.message)); const W = ms => page.waitForTimeout(ms);
const shot = async n => { if (!O) return; await W(400); await page.screenshot({ path: `${O}/${n}.png` }); };
await page.goto('http://127.0.0.1:4180/', { waitUntil: 'networkidle' });
await page.evaluate(() => localStorage.setItem('fz-net-demo', '1')); await page.reload({ waitUntil: 'networkidle' });
await page.click('[data-d="teacher"]'); await page.fill('#tp', 'test-teacher'); await page.click('[data-t="unlock"]'); await page.waitForFunction(() => SCREEN === 'teacher'); await W(400); await page.keyboard.press('Escape');
await tnav(page, 'knotes'); await W(600); await shot('list-empty');
ok(await page.locator('[data-t="kn-course"]').count() >= 17, 'нет списка конспектов курса для правки');
await page.click('[data-t="kn-new"] >> nth=0'); await W(500);
await page.fill('#kne-title', 'Импульс: разбор на занятии');
await page.evaluate(() => { const s = document.getElementById('kne-place'); s.value = 't1'; s.dispatchEvent(new Event('change', { bubbles: true })); }); await W(400);
ok(await page.locator('.kne-view .fz-board').count() === 0, 'видео подставилось само, хотя преподаватель его не добавлял');
ok(await page.locator('#kne-ptitle').textContent() === 'Импульс: разбор на занятии', 'название не показывается в конспекте сразу');
// набор прямо в конспекте: преподаватель стирает заготовку и печатает
await page.click('#kne-wy'); await page.keyboard.press('Control+A'); await page.keyboard.press('Delete');
await page.evaluate(() => { const w = document.getElementById('kne-wy'); w.innerHTML = '<p><br></p>'; const r = document.createRange(); r.setStart(w.firstChild, 0); const s = getSelection(); s.removeAllRanges(); s.addRange(r); });
const lines = ['Импульс тела', 'Импульс - векторная величина. Единица импульса - килограмм-метр в секунду.', 'Закон сохранения импульса выполняется в замкнутой системе.', 'Импульсом тела называют произведение массы на скорость.', 'Дайте мне точку опоры, и я переверну мир.', 'Скорость изменения импульса равна силе:'];
for (let i = 0; i < lines.length; i++) { await page.keyboard.type(lines[i]); if (i < lines.length - 1) await page.keyboard.press('Enter'); }
await W(200);
ok(await page.locator('#kne-wy > p').count() === 6, 'абзацы не появились в конспекте при наборе');
// справа - вид курсанта, меняется с каждой буквой
ok(await page.locator('#kne-body > p').count() === 6 && /равна силе:/.test(await page.locator('#kne-body').textContent()), 'вид курсанта не обновился при наборе');
await page.keyboard.type(' Ж'); await W(80); ok(/равна силе: Ж/.test(await page.locator('#kne-body').textContent()), 'вид курсанта отстаёт от набора'); await page.keyboard.press('Backspace'); await page.keyboard.press('Backspace'); await W(80);
// выделить текст в конспекте
const sel = (w, collapse) => page.evaluate(([w, collapse]) => { const root = document.getElementById('kne-wy'), tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n;
  while ((n = tw.nextNode())) { const i = n.nodeValue.indexOf(w); if (i >= 0) { const r = document.createRange(); r.setStart(n, i); r.setEnd(n, i + w.length); if (collapse) r.collapse(false); root.focus(); const s = getSelection(); s.removeAllRanges(); s.addRange(r); return true; } } return false; }, [w, collapse]);
await sel('Импульс тела', true); await page.click('[data-v="h2"]'); await W(100);
await sel('Импульс - вект'); await page.evaluate(() => { const s = getSelection(), r = s.getRangeAt(0); r.setEnd(r.startContainer, r.startOffset + 7); });
await page.click('[data-v="tm"]'); await W(100);
await sel('Закон сохранения импульса'); await page.click('[data-v="lw"]'); await W(100);
await sel('векторная величина'); await page.click('[data-v="wv"]'); await W(100);
await sel('килограмм-метр в секунду'); await page.click('[data-v="un"]'); await W(100);
await sel('произведение массы', true); await page.click('[data-v="bdef"]'); await W(100);
await sel('точку опоры', true); await page.click('[data-v="bq"]'); await W(100);
await sel('Автор'); await page.keyboard.type('Архимед'); await W(100);
ok(await page.locator('#kne-wy > h2').count() === 1 && await page.locator('#kne-wy b.tm').count() === 1 && await page.locator('#kne-wy b.lw').count() === 1 && await page.locator('#kne-wy b.un').count() === 1 && await page.locator('#kne-wy .wv').count() === 1 && await page.locator('#kne-wy .nb.def').count() === 1, 'оформление не применилось в конспекте');
ok(await page.locator('#kne-wy blockquote.kn-q cite').textContent() === 'Архимед', 'цитата без автора');
ok(await page.locator('#kne-body > h2').count() === 1 && await page.locator('#kne-body b.tm').count() === 1 && await page.locator('#kne-body b.lw').count() === 1 && await page.locator('#kne-body b.un').count() === 1 && await page.locator('#kne-body .wv').count() === 1 && await page.locator('#kne-body .nb.def').count() === 1 && await page.locator('#kne-body blockquote.kn-q cite').textContent() === 'Архимед', 'вид курсанта не совпадает с написанным');
// формула после последнего абзаца
await sel('равна силе:', true); await page.click('[data-v="fx"]'); await W(1500); await shot('formula-dialog');
const hasMf = await page.locator('#kn-fxmf').count();
if (hasMf) { await page.click('[data-t="kn-fxk"][title="Дробь"]'); await W(200); await page.keyboard.type('dp'); await page.keyboard.press('Tab'); await page.keyboard.type('dt'); await page.keyboard.press('ArrowRight'); await page.keyboard.type('=F'); }
else { await page.fill('#kn-fxta', '\\frac{dp}{dt} = F'); }
await W(300); await page.click('[data-t="kn-fxok"]'); await W(800);
ok(await page.locator('#kne-wy .tx.d .katex .mfrac').count() === 1, 'многоэтажная формула не появилась в конспекте');
await W(300); ok(await page.locator('#kne-body .tx.d .katex .mfrac').count() === 1, 'формулы нет в виде курсанта');
// картинка справа с обтеканием и подписью - у второго абзаца
const png = Buffer.from((await page.evaluate(() => { const c = document.createElement('canvas'); c.width = 480; c.height = 320; const g = c.getContext('2d'); g.fillStyle = '#dfe9f5'; g.fillRect(0, 0, 480, 320); g.fillStyle = '#2f6fd6'; g.fillRect(60, 180, 140, 60); g.fillStyle = '#d6542f'; g.fillRect(280, 180, 140, 60); g.fillStyle = '#333'; g.fillRect(20, 240, 440, 8); return c.toDataURL('image/png'); })).split(',')[1], 'base64');
await sel('Единица импульса', true); await page.click('[data-v="img"]'); await W(300);
const [fc] = await Promise.all([page.waitForEvent('filechooser'), page.click('[data-t="kn-imfile"]')]); await fc.setFiles({ name: 'telezhki.png', mimeType: 'image/png', buffer: png }); await W(800);
ok(await page.locator('#kn-imp img').count() === 1, 'картинка не показалась в окне');
ok(await page.inputValue('#kn-imcap') === 'Рисунок 1. ', 'подпись по умолчанию не «Рисунок 1.»');
await page.fill('#kn-imcap', 'Рисунок 1. Тележки перед столкновением'); await page.click('.kn-impos label:has(input[value="right"])'); await shot('image-dialog');
await page.click('[data-t="kn-imok"]'); await W(500);
ok(await page.locator('#kne-wy figure.kn-fig.right img').count() === 1 && await page.locator('#kne-wy figure.kn-fig figcaption').textContent() === 'Рисунок 1. Тележки перед столкновением', 'картинка с обтеканием и подписью не вставилась');
ok(await page.locator('#kne-body figure.kn-fig.right img').count() === 1, 'картинки нет в виде курсанта');
await page.evaluate(() => { document.getElementById('kne-wy').blur(); getSelection().removeAllRanges(); }); await page.mouse.move(10, 10); await shot('editor');
const md = await page.evaluate(() => knSer(document.getElementById('kne-wy')));
ok(/^## Импульс тела/.test(md) && /\[\[tm:Импульс\]\]/.test(md) && /\[\[lw:Закон сохранения импульса\]\]/.test(md) && /\[\[un:килограмм-метр в секунду\]\]/.test(md) && /__векторная величина__/.test(md) && /> \*\*Определение\.\*\* Импульсом/.test(md), 'разметка конспекта: ' + md);
ok(/>> Дайте мне точку опоры, и я переверну мир\.\n>> - Архимед/.test(md) && /\$\$\\frac\{.*dp\}\{.*t\}\s*=\s*F\$\$/.test(md) && !/differentialD/.test(md) && /!\[Рисунок 1\. Тележки перед столкновением\]\(img:i[\w-]+ "right"\)/.test(md), 'цитата/формула/картинка: ' + md);
// формулу можно изменить щелчком
await page.click('#kne-wy .tx.d'); await W(1200); ok(await page.locator('[data-t="kn-fxdel"]').count() === 1, 'щелчок по формуле не открывает её правку'); await page.keyboard.press('Escape'); await W(300);
await page.click('[data-t="kn-save"]'); await W(600);
ok(await page.locator('.kn-row').count() === 1, 'конспект не сохранился');
ok(await page.evaluate(() => { const x = knOwn()[0]; return !x.video && Object.keys(x.imgs).length === 1; }), 'видео или картинка сохранились неверно');
// правка встроенного конспекта курса t1: дописать абзац в конце
await page.click('[data-t="kn-course"][data-v="t1"]'); await W(1500);
ok(await page.locator('#kne-wy h2').count() > 2 && await page.locator('#kne-wy .katex').count() > 5 && await page.locator('#kne-body .katex').count() > 5, 'встроенный конспект не открылся для правки');
ok(/дополнен преподавателем/.test(await page.locator('#kne-pv .fz-n').textContent()), 'в виде курсанта нет отметки правки');
await page.evaluate(() => { const w = document.getElementById('kne-wy'), p = document.createElement('p'); p.innerHTML = '<br>'; w.append(p); const r = document.createRange(); r.setStart(p, 0); w.focus(); const s = getSelection(); s.removeAllRanges(); s.addRange(r); });
const t0 = Date.now(); await page.keyboard.type('Дополнение преподавателя: решите задачи 3 и 4 из сборника.'); const dt = Date.now() - t0; await W(200); await shot('course-edit');
ok(/решите задачи 3 и 4 из сборника\./.test(await page.locator('#kne-body').textContent()), 'вид курсанта большого конспекта не обновился'); ok(dt < 15000, 'набор в большом конспекте тормозит: ' + dt + ' мс');
await page.click('[data-t="kn-save"]'); await W(600); await shot('list');
ok(await page.locator('.kn-crow.ov').count() === 1 && await page.locator('[data-t="kn-orig"]').count() === 1, 'изменённый конспект курса не отмечен в списке');
await page.evaluate(() => netSync(true)); await W(600);
const fs = await page.evaluate(() => localStorage.getItem('fz-net-demo-fs'));
ok(/fzn-k-/.test(fs) && /o-t1/.test(fs), 'конспекты не ушли в сеть училища');
// курсант на другом компьютере
const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } }); const sp = await ctx.newPage(); sp.on('pageerror', e => errors.push('S: ' + e.message));
await sp.goto('http://127.0.0.1:4180/', { waitUntil: 'networkidle' });
await sp.evaluate(fs => { localStorage.setItem('fz-net-demo', '1'); localStorage.setItem('fz-net-demo-fs', fs); }, fs); await sp.reload({ waitUntil: 'networkidle' });
await sp.fill('#np-fio', 'Проверкин Пётр Петрович'); await sp.fill('#np-group', '103'); await sp.fill('#np-pw', '1234'); await sp.fill('#np-pw2', '1234');
await sp.check('#np-eula'); await sp.click('[data-d="register"]'); await sp.waitForTimeout(400); await sp.keyboard.press('Escape'); await sp.waitForTimeout(1200);
await sp.evaluate(() => netSync(true)); await sp.waitForTimeout(500);
await sp.evaluate(() => { PAGE = 'notes'; NOTE = ''; localStorage.setItem('fz-ntab', 'kn'); render(); }); await sp.waitForTimeout(800); await sp.mouse.move(800, 500);
if (O) await sp.screenshot({ path: `${O}/student-list.png` });
ok(await sp.locator('.fz-ncard.kn').count() === 1, 'у курсанта в «От преподавателя» лишние или нет конспектов');
await sp.click('.fz-ncard.kn'); await sp.waitForTimeout(1500); if (O) await sp.screenshot({ path: `${O}/student-note.png` });
ok(await sp.locator('.fz-note .katex').count() === 1 && await sp.locator('.fz-note b.tm').count() === 1 && await sp.locator('.fz-note figure.kn-fig.right img').count() === 1 && await sp.locator('.fz-note blockquote.kn-q').count() === 1, 'у курсанта конспект без оформления, картинки или цитаты');
ok(await sp.locator('.fz-board').count() === 0, 'у курсанта появилось видео, которого преподаватель не добавлял');
await sp.evaluate(() => openNote('t1')); await sp.waitForTimeout(1500);
ok(await sp.locator('.kn-more button').count() === 1, 'в конспекте темы нет ссылки на дополнение преподавателя');
ok(/дополнен преподавателем/.test(await sp.locator('.fz-nhead').first().textContent()) && /решите задачи 3 и 4/.test(await sp.locator('.fz-note').first().textContent()), 'у курсанта нет правки конспекта курса');
ok(await sp.locator('.fz-board').count() === 1, 'у изменённого конспекта курса пропал его видеоурок');
await sp.evaluate(() => { const n = [...document.querySelectorAll('.fz-note p')].pop(); n && n.scrollIntoView({ block: 'center' }); }); if (O) await sp.screenshot({ path: `${O}/student-course.png` });
// «Вернуть исходный» - правка исчезает и у курсанта
await page.evaluate(() => { window.FZ_AUTOASK = 1; }); await page.click('[data-t="kn-orig"]'); await W(400); await page.evaluate(() => netSync(true)); await W(500);
const fs2 = await page.evaluate(() => localStorage.getItem('fz-net-demo-fs')); await sp.evaluate(fs => localStorage.setItem('fz-net-demo-fs', fs), fs2);
await sp.evaluate(() => netSync(true)); await sp.waitForTimeout(500); await sp.evaluate(() => openNote('t1')); await sp.waitForTimeout(1200);
ok(!/решите задачи 3 и 4/.test(await sp.locator('.fz-note').first().textContent()), 'после «Вернуть исходный» курсант всё ещё видит правку');
ok(!errors.length, 'ошибки: ' + errors.join(' | ')); await b.close(); console.log('PASS: конструктор конспектов - набор в готовом виде, оформление кнопками, цитата, многоэтажная формула, картинка с обтеканием и подписью, видео только по желанию, правка конспекта курса, публикация по сети, у курсанта');
