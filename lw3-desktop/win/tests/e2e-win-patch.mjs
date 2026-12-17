// Патч-обновление интерфейса в настоящей программе (Windows, проверочная сборка FZ_TEST):
// установка подписанного .fzp из файла и из папки класса, запуск с новым интерфейсом, откат к встроенному,
// отказ от изменённого файла, самовозврат после «сломанного» обновления, установка без прав администратора. Ключ проверочный: FZ_TEST_PATCH_PUBKEY (подписывает tests/fzp_testsign.cpp).
// Запуск (Windows): FZ_EXE=… FZ_PATCH=…\test.fzp FZ_PATCH_VER=3.98.0 FZ_TEST_PATCH_PUBKEY=… node e2e-win-patch.mjs
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const EXE = process.env.FZ_EXE, FZP = process.env.FZ_PATCH, VER = process.env.FZ_PATCH_VER, PORT = 9334;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'fzp-')), cls = path.join(tmp, 'class'); fs.mkdirSync(cls);
for (const d of [process.env.ProgramData, process.env.LOCALAPPDATA]) if (d) fs.rmSync(path.join(d, 'Fizpraktikum3', 'ui'), { recursive: true, force: true });
let proc = null, browser = null;
const stop = async () => { try { await browser?.close(); } catch (e) {} try { proc?.kill(); } catch (e) {} proc = null; browser = null; await new Promise(r => setTimeout(r, 2500)); };
const fail = async m => { console.error('FAIL:', m); await stop(); process.exit(1); };
const must = async (c, m) => { if (!c) await fail(m); };
async function start(env = {}) {
  proc = spawn(EXE, [], { env: { ...process.env, FZ_CDP_PORT: String(PORT), ...env }, stdio: 'ignore' });
  for (let i = 0; i < 60 && !browser; i++) { await new Promise(r => setTimeout(r, 1000)); try { browser = await chromium.connectOverCDP(`http://127.0.0.1:${PORT}`); } catch (e) {} }
  await must(browser, 'не удалось подключиться к окну программы');
  let page; for (let i = 0; i < 30 && !page; i++) { page = browser.contexts().flatMap(c => c.pages()).find(p => p.url().startsWith('http://tauri.localhost/')); if (!page) await new Promise(r => setTimeout(r, 500)); }
  await must(page, 'интерфейс не открылся');
  await page.waitForFunction(() => document.querySelector('#np-fio, .fz-lfeat'), null, { timeout: 30000 });
  await page.waitForTimeout(1500);
  return page;
}
const inv = (page, cmd, args = {}) => page.evaluate(([c, a]) => window.__TAURI__.core.invoke(c, a).then(v => ({ ok: true, v }), e => ({ ok: false, e: String(e) })), [cmd, args]);

// 1. встроенный интерфейс; изменённый файл обновления не ставится; подписанный - ставится из файла
let page = await start({ FZ_TEST_OPEN_FILE: FZP + '.bad' });
const bad = fs.readFileSync(FZP); bad[bad.length - 10] ^= 1; fs.writeFileSync(FZP + '.bad', bad);
let s = await inv(page, 'patch_status'); await must(s.ok && !s.v.patched && s.v.ui === s.v.base, 'до установки: ' + JSON.stringify(s));
const base = s.v.base;
let r = await inv(page, 'patch_pick'); await must(!r.ok && /подпись/.test(r.e), 'изменённое обновление не отклонено: ' + JSON.stringify(r));
await stop();
page = await start({ FZ_TEST_OPEN_FILE: FZP });
r = await inv(page, 'patch_pick'); await must(r.ok && r.v === VER, 'обновление из файла не установлено: ' + JSON.stringify(r));
await stop();
// 2. после перезапуска - новый интерфейс; ui_ready снимает «испытание»
page = await start();
s = await inv(page, 'patch_status'); await must(s.ok && s.v.patched && s.v.ui === VER, 'после перезапуска не обновление: ' + JSON.stringify(s));
r = await inv(page, 'app_info'); await must(r.ok && r.v.version === VER && r.v.base === base, 'app_info: ' + JSON.stringify(r));
// видео из программы (в обновлении его нет) по-прежнему отдаётся
const vid = await page.evaluate(() => fetch('http://fzv.localhost/video/t1.jpg').then(x => x.status).catch(() => 0));
console.log('  видео/обложка из программы:', vid);
// 3. откат к встроенному
r = await inv(page, 'patch_rollback'); await must(r.ok, 'откат: ' + JSON.stringify(r));
await stop();
page = await start();
s = await inv(page, 'patch_status'); await must(s.ok && !s.v.patched && s.v.ui === base, 'после отката: ' + JSON.stringify(s));
// 4. из папки класса - само
fs.copyFileSync(FZP, path.join(cls, 'Fizpraktikum-' + VER + '.fzp'));
r = await inv(page, 'patch_scan', { folders: [cls] }); await must(r.ok && r.v === VER, 'обновление из папки класса: ' + JSON.stringify(r));
r = await inv(page, 'patch_scan', { folders: [cls] }); await must(r.ok && r.v === VER, 'повторная проверка папки');
await stop();
page = await start();
s = await inv(page, 'patch_status'); await must(s.ok && s.v.patched && s.v.ui === VER, 'после установки из папки: ' + JSON.stringify(s));
r = await inv(page, 'patch_scan', { folders: [cls] }); await must(r.ok && r.v == null, 'то же обновление поставлено повторно');
await inv(page, 'patch_rollback');
await stop();
page = await start();   // повторная проверка папки не должна была сделать «прежним» ту же версию: откат - к встроенному
s = await inv(page, 'patch_status'); await must(s.ok && !s.v.patched && s.v.ui === base, 'откат после установки из папки: ' + JSON.stringify(s));
await stop();
// 5. самовозврат: «сломанное» обновление (интерфейс не открывается) — после двух неудачных запусков программа сама возвращает прежний
const BAD = process.env.FZ_PATCH_BAD, BADVER = process.env.FZ_PATCH_BAD_VER;
if (BAD) {
  page = await start({ FZ_TEST_OPEN_FILE: BAD });
  r = await inv(page, 'patch_pick'); await must(r.ok && r.v === BADVER, 'сломанное обновление не установилось: ' + JSON.stringify(r));
  await stop();
  for (let k = 1; k <= 2; k++) {   // запуск, интерфейс не сообщает «открылся» — закрываем, как закрыл бы курсант
    proc = spawn(EXE, [], { env: { ...process.env, FZ_CDP_PORT: String(PORT) }, stdio: 'ignore' }); await new Promise(res => setTimeout(res, 9000));
    const st = ['ProgramData', 'LOCALAPPDATA'].map(e => path.join(process.env[e] || '', 'Fizpraktikum3', 'ui', 'state.txt')).filter(f => fs.existsSync(f)).map(f => fs.readFileSync(f, 'utf8')).join();
    console.log(`  неудачный запуск ${k}: ${st.replace(/\n/g, ' ').trim()}`);
    await must(st.includes('pending=' + BADVER) && st.includes('starts=' + k), 'счётчик неудачных запусков: ' + st);
    await stop();
  }
  page = await start();
  s = await inv(page, 'patch_status'); await must(s.ok && !s.v.patched && s.v.ui === base && s.v.rolled_back === BADVER, 'самовозврат не сработал: ' + JSON.stringify(s));
  await stop();
}
// 6. без прав администратора: в общую папку писать нельзя — обновление ставится в папку пользователя и работает
const deny = path.join(tmp, 'pd'); fs.mkdirSync(deny); fs.writeFileSync(path.join(deny, 'Fizpraktikum3'), 'файл вместо папки: записать нельзя');
const user = path.join(process.env.LOCALAPPDATA, 'Fizpraktikum3', 'ui', 'current.fzp');
page = await start({ FZ_TEST_PROGRAMDATA: deny, FZ_TEST_OPEN_FILE: FZP });
r = await inv(page, 'patch_pick'); await must(r.ok && r.v === VER, 'без прав администратора не установилось: ' + JSON.stringify(r));
await must(fs.existsSync(user), 'обновление не в папке пользователя ' + user);
await stop();
page = await start({ FZ_TEST_PROGRAMDATA: deny });
s = await inv(page, 'patch_status'); await must(s.ok && s.v.patched && s.v.ui === VER, 'обновление из папки пользователя не работает: ' + JSON.stringify(s));
await inv(page, 'patch_rollback');
await stop();
console.log(`PASS: патч-обновление в программе - ${base} → ${VER} из файла и из папки класса, изменённый файл отклонён, откат${BAD ? ', самовозврат после двух неудачных запусков' : ''}, без прав администратора - в папку пользователя`);
process.exit(0);
