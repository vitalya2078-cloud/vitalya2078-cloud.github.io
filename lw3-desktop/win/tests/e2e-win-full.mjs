// Обновление программы целиком (3.0) в настоящей программе (Windows, проверочная сборка FZ_TEST):
// установленная программа ставит подписанный .fzp с новой программой внутри (_app/Fizpraktikum.exe), после перезапуска
// запускает новую версию вместо себя (движок и видеоуроки - свои), новая версия «на испытании»; «сломанная» новая версия
// после двух неудачных запусков сама заменяется прежней; откат возвращает установленную программу.
// Запуск (Windows): FZ_EXE=… FZ_FULL=…\full.fzp FZ_FULL_VER=3.99.0 FZ_FULL_BAD=…\bad.fzp FZ_FULL_BAD_VER=3.99.1 FZ_TEST_PATCH_PUBKEY=… node e2e-win-full.mjs
import { chromium } from 'playwright';
import { spawn, execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const EXE = process.env.FZ_EXE, FULL = process.env.FZ_FULL, VER = process.env.FZ_FULL_VER, BAD = process.env.FZ_FULL_BAD, BADVER = process.env.FZ_FULL_BAD_VER, PORT = 9335;
const DIRS = [process.env.ProgramData, process.env.LOCALAPPDATA].filter(Boolean).map(d => path.join(d, 'Fizpraktikum3'));
for (const d of DIRS) for (const s of ['ui', 'app']) fs.rmSync(path.join(d, s), { recursive: true, force: true });
let browser = null;
const killAll = async () => { try { await browser?.close(); } catch (e) {} browser = null; try { execSync('taskkill /F /T /IM Fizpraktikum.exe', { stdio: 'ignore' }); } catch (e) {} await new Promise(r => setTimeout(r, 2500)); };
const fail = async m => { console.error('FAIL:', m); await killAll(); process.exit(1); };
const must = async (c, m) => { if (!c) await fail(m); };
async function start(env = {}) {
  spawn(EXE, [], { env: { ...process.env, FZ_CDP_PORT: String(PORT), ...env }, stdio: 'ignore' });
  for (let i = 0; i < 60 && !browser; i++) { await new Promise(r => setTimeout(r, 1000)); try { browser = await chromium.connectOverCDP(`http://127.0.0.1:${PORT}`); } catch (e) {} }
  await must(browser, 'не удалось подключиться к окну программы');
  let page; for (let i = 0; i < 30 && !page; i++) { page = browser.contexts().flatMap(c => c.pages()).find(p => p.url().startsWith('http://tauri.localhost/')); if (!page) await new Promise(r => setTimeout(r, 500)); }
  await must(page, 'интерфейс не открылся');
  await page.waitForFunction(() => document.querySelector('#np-fio, .fz-lfeat'), null, { timeout: 30000 });
  await page.waitForTimeout(2000);
  return page;
}
const inv = (page, cmd, args = {}) => page.evaluate(([c, a]) => window.__TAURI__.core.invoke(c, a).then(v => ({ ok: true, v }), e => ({ ok: false, e: String(e) })), [cmd, args]);
const appState = () => DIRS.map(d => path.join(d, 'app', 'state.txt')).filter(f => fs.existsSync(f)).map(f => fs.readFileSync(f, 'utf8')).join().replace(/\n/g, ' ').trim();

// 1. установленная программа; обновление программы целиком ставится из файла
let page = await start({ FZ_TEST_OPEN_FILE: FULL });
let s = await inv(page, 'patch_status'); await must(s.ok && s.v.app == null && s.v.shell === s.v.base, 'до установки: ' + JSON.stringify(s));
const base = s.v.base;
let r = await inv(page, 'patch_pick'); await must(r.ok && r.v === VER, 'обновление программы не установлено: ' + JSON.stringify(r));
await killAll();
// 2. перезапуск: работает новая версия программы, установленная - «запускалка»; видео - из установленной
page = await start();
r = await inv(page, 'app_info'); await must(r.ok && r.v.version === VER && r.v.base === VER && r.v.shell === base, 'новая версия не запустилась: ' + JSON.stringify(r));
s = await inv(page, 'patch_status'); await must(s.ok && s.v.app === VER, 'patch_status: ' + JSON.stringify(s));
const vid = await page.evaluate(() => fetch('http://fzv.localhost/video/t1.jpg').then(x => x.status).catch(() => 0));
await must(vid === 200, 'видео установленной программы недоступно новой версии: ' + vid);
await page.waitForTimeout(1500); await must(!appState(), 'испытание не снято после ui_ready: ' + appState());
await must(fs.existsSync(path.join(DIRS.find(d => fs.existsSync(path.join(d, 'app', 'current.fzp'))), 'app', VER, 'Fizpraktikum.exe')), 'нет папки версии с программой');
// 3. «сломанная» новая версия: два запуска без интерфейса - и сама возвращается прежняя
if (BAD) {
  await killAll(); page = await start({ FZ_TEST_OPEN_FILE: BAD });
  r = await inv(page, 'patch_pick'); await must(r.ok && r.v === BADVER, 'сломанное обновление не установилось: ' + JSON.stringify(r));
  await killAll();
  for (let k = 1; k <= 2; k++) {
    spawn(EXE, [], { env: { ...process.env, FZ_CDP_PORT: String(PORT) }, stdio: 'ignore' }); await new Promise(res => setTimeout(res, 9000));
    const st = appState(); console.log(`  неудачный запуск ${k}: ${st}`);
    await must(st.includes('pending=' + BADVER) && st.includes('starts=' + k), 'счётчик неудачных запусков: ' + st);
    await killAll();
  }
  page = await start();
  s = await inv(page, 'patch_status'); await must(s.ok && s.v.app === VER && s.v.app_rolled_back === BADVER, 'самовозврат к прежней версии не сработал: ' + JSON.stringify(s));
}
// 4. откат - к установленной программе
r = await inv(page, 'patch_rollback'); await must(r.ok, 'откат: ' + JSON.stringify(r));
await killAll(); page = await start();
r = await inv(page, 'app_info'); await must(r.ok && r.v.base === base && r.v.shell === base, 'после отката не установленная программа: ' + JSON.stringify(r));
await killAll();
console.log(`PASS: обновление программы целиком - ${base} → ${VER} из файла, запуск новой версии, видео установленной${BAD ? ', самовозврат после двух неудачных запусков' : ''}, откат`);
process.exit(0);
