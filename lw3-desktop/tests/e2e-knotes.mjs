import { chromium } from 'playwright';
// «Физпрактикум»: конструктор конспектов - оформление, формула, видео в рамке, публикация по сети, конспект у курсанта
const O = process.env.O;
const ok = (c, m) => { if (!c) { console.error('FAIL:', m); process.exit(1); } };
const b = await chromium.launch(process.env.FZ_CHROME ? { executablePath: process.env.FZ_CHROME } : {}); const page = await b.newPage({ viewport: { width: 1440, height: 900 } });
const errors = []; page.on('pageerror', e => errors.push(e.message)); const W = ms => page.waitForTimeout(ms);
const shot = async n => { if (!O) return; await W(400); await page.screenshot({ path: `${O}/${n}.png` }); };
await page.goto('http://127.0.0.1:4180/', { waitUntil: 'networkidle' });
await page.evaluate(() => localStorage.setItem('fz-net-demo', '1')); await page.reload({ waitUntil: 'networkidle' });
await page.click('[data-d="teacher"]'); await page.fill('#tp', 'test-teacher'); await page.click('[data-t="unlock"]'); await page.waitForFunction(() => SCREEN === 'teacher'); await W(400); await page.keyboard.press('Escape');
await page.click('[data-t="tlab"][data-v="knotes"]'); await W(500); await shot('list-empty');
await page.click('[data-t="kn-new"] >> nth=0'); await W(500);
await page.fill('#kne-title', 'Импульс: разбор на занятии');
await page.evaluate(() => { const s = document.getElementById('kne-place'); s.value = 't1'; s.dispatchEvent(new Event('change', { bubbles: true })); }); await W(500);
// выделить слово «Главное» в первой строке и сделать термином
const md = `## Импульс тела

Импульс - векторная величина. Единица импульса - килограмм-метр в секунду.

Закон сохранения импульса выполняется в замкнутой системе.`;
await page.fill('#kne-md', md); await W(300);
const sel = async (word) => page.evaluate(w => { const t = document.getElementById('kne-md'); const i = t.value.indexOf(w); t.focus(); t.setSelectionRange(i, i + w.length); }, word);
await sel('Импульс -'); await page.evaluate(() => { const t = document.getElementById('kne-md'); t.setSelectionRange(t.selectionStart, t.selectionStart + 7); });
await page.click('[data-v="tm"]'); await W(100);
await sel('Закон сохранения импульса'); await page.click('[data-v="lw"]'); await W(100);
await sel('векторная величина'); await page.click('[data-v="wv"]'); await W(100);
await page.evaluate(() => { const t = document.getElementById('kne-md'); t.focus(); t.setSelectionRange(t.value.length, t.value.length); });
await page.click('[data-v="bdef"]'); await page.keyboard.type('Импульсом тела называют произведение массы на скорость.'); await W(100);
await page.evaluate(() => { const t = document.getElementById('kne-md'); t.focus(); t.setSelectionRange(t.value.length, t.value.length); });
await page.click('[data-v="fx"]'); await W(1500); await shot('formula-dialog');
const hasMf = await page.locator('#kn-fxmf').count();
if (hasMf) { await page.click('[data-t="kn-fxk"][title="Дробь"]'); await W(200); await page.keyboard.type('dp'); await page.keyboard.press('Tab'); await page.keyboard.type('dt'); await page.keyboard.press('ArrowRight'); await page.keyboard.type('=F'); }
else { await page.fill('#kn-fxta', '\\frac{dp}{dt} = F'); }
await W(300); await shot('formula-typed');
await page.click('[data-t="kn-fxok"]'); await W(800);
await shot('editor');
const md2 = await page.inputValue('#kne-md'); ok(/\[\[tm:Импульс\]\]/.test(md2) && /\[\[lw:Закон сохранения импульса\]\]/.test(md2) && /__векторная величина__/.test(md2) && /> \*\*Определение\.\*\* Импульсом/.test(md2), 'оформление не применилось: ' + md2); ok(/\$\$\\frac\{.*dp\}\{.*t\}\s*=\s*F\$\$/.test(md2) && !/differentialD/.test(md2), 'формула: ' + md2);
ok(await page.locator('#kne-body article b.tm').count() === 1 && await page.locator('#kne-body article b.lw').count() === 1 && await page.locator('#kne-body article .wv').count() === 1 && await page.locator('#kne-body .nb.def').count() === 1 && await page.locator('#kne-body .katex .mfrac').count() === 1, 'просмотр не совпадает с текстом'); ok(await page.locator('#kne-body .fz-board video').count() === 1, 'видеоурок темы не подставился в рамке по умолчанию');
await page.click('[data-t="kn-save"]'); await W(600); await shot('list');
await page.evaluate(() => netSync(true)); await W(600);
const fs = await page.evaluate(() => localStorage.getItem('fz-net-demo-fs'));
ok(/fzn-k-/.test(fs), 'конспект не ушёл в сеть училища');
// курсант на другом компьютере
const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } }); const sp = await ctx.newPage(); sp.on('pageerror', e => errors.push('S: ' + e.message));
await sp.goto('http://127.0.0.1:4180/', { waitUntil: 'networkidle' });
await sp.evaluate(fs => { localStorage.setItem('fz-net-demo', '1'); localStorage.setItem('fz-net-demo-fs', fs); }, fs); await sp.reload({ waitUntil: 'networkidle' });
await sp.fill('#np-fio', 'Проверкин Пётр Петрович'); await sp.fill('#np-group', '103'); await sp.fill('#np-pw', '1234'); await sp.fill('#np-pw2', '1234');
await sp.check('#np-eula'); await sp.click('[data-d="register"]'); await sp.waitForTimeout(400); await sp.keyboard.press('Escape'); await sp.waitForTimeout(1200);
await sp.evaluate(() => netSync(true)); await sp.waitForTimeout(500);
await sp.evaluate(() => { PAGE = 'notes'; NOTE = ''; localStorage.setItem('fz-ntab', 'kn'); render(); }); await sp.waitForTimeout(800); await sp.mouse.move(800, 500);
if (O) await sp.screenshot({ path: `${O}/student-list.png` });
await sp.click('.fz-ncard.kn'); await sp.waitForTimeout(1500); if (O) await sp.screenshot({ path: `${O}/student-note.png` });
ok(await sp.locator('.fz-note .katex').count() === 1 && await sp.locator('.fz-note b.tm').count() === 1, 'у курсанта конспект без оформления');
await sp.evaluate(() => openNote('t1')); await sp.waitForTimeout(1200); ok(await sp.locator('.kn-more button').count() === 1, 'в конспекте темы нет ссылки на дополнение преподавателя');
ok(!errors.length, 'ошибки: ' + errors.join(' | ')); await b.close(); console.log('PASS: конструктор конспектов - оформление кнопками, многоэтажная формула, видео в рамке по умолчанию, публикация по сети, конспект и ссылка у курсанта');
