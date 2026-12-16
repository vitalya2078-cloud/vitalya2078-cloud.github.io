/* ---------- сохранность данных: место в хранилище, журнал ошибок, резервная копия ----------
   fzStoreFail(k, e) — вызывают store.set (desktop.js) и lsSet (labs.js), когда запись не удалась;
   fzStoreUse() — сколько занято (символов) из ~5 млн, которые даёт движок на одну программу;
   журнал ошибок — fz-errlog (последние 40), кнопка «Отчёт об ошибках» в окне «О программе»;
   резервная копия всех данных этого компьютера — плитка в «Файлы и папка» кабинета преподавателя. */
const FZ_CAP = 5e6, ERR_KEY = 'fz-errlog', BK_FMT = 'fz-backup';
let FZ_FAILT = 0, FZ_ERRSHOWN = false;

function fzStoreUse() {
  let n = 0; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); n += k.length + (localStorage.getItem(k) || '').length; } } catch (e) {}
  return n;
}
function fzStoreFail(k, e) {
  try { fzErrLog('Не сохранено «' + k + '»: ' + (e && (e.name || e.message) || e)); } catch (x) {}
  const t = Date.now(); if (t - FZ_FAILT < 20000 || typeof toast !== 'function') return; FZ_FAILT = t;
  toast(`${ic('triangle-alert')} <b>Не удалось сохранить данные</b> — на этом компьютере закончилось место для программы. Сохраните файл работы (Ctrl+S); преподаватель может сохранить резервную копию и очистить старые файлы ${who('gp')}.`, 'bad');
}

/* журнал ошибок: тихо копится, курсанту — одно короткое сообщение за запуск */
function fzErrLog(msg, src) {
  let a = []; try { a = JSON.parse(localStorage.getItem(ERR_KEY) || '[]'); } catch (e) {}
  if (!Array.isArray(a)) a = [];
  a.push({ at: new Date().toISOString(), v: typeof APP_VER === 'string' ? APP_VER : '', scr: typeof SCREEN === 'string' ? SCREEN : '', msg: String(msg).slice(0, 500), src: src ? String(src).slice(0, 200) : '' });
  try { localStorage.setItem(ERR_KEY, JSON.stringify(a.slice(-40))); } catch (e) {}
}
function fzOnErr(msg, src) {
  if (/ResizeObserver|Script error\.?$/i.test(String(msg))) return;
  fzErrLog(msg, src);
  if (FZ_ERRSHOWN || typeof toast !== 'function') return; FZ_ERRSHOWN = true;
  toast(`${ic('bug')} Что-то пошло не так. Работа сохранена; если повторится — «О программе» → «Отчёт об ошибках».`, 'bad');
}
window.addEventListener('error', e => fzOnErr(e.message || 'ошибка', e.filename ? `${e.filename}:${e.lineno}:${e.colno}` : (e.error && e.error.stack) || ''));
window.addEventListener('unhandledrejection', e => { const r = e.reason; fzOnErr('Promise: ' + (r && (r.message || r)) , r && r.stack); });
function fzErrors() { try { const a = JSON.parse(localStorage.getItem(ERR_KEY) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
function fzErrReport() {
  const a = fzErrors(), use = fzStoreUse();
  const head = [`Физпрактикум ${APP_VER}`, `Отчёт: ${new Date().toLocaleString('ru-RU')}`, `Экран: ${screen.width}×${screen.height}, окно ${innerWidth}×${innerHeight}`,
    `Движок: ${navigator.userAgent}`, `Хранилище: ${(use / 1e6).toFixed(2).replace('.', ',')} из ~5 млн символов`, `Ошибок записано: ${a.length}`, ''];
  return head.concat(a.map(x => `[${x.at}] ${x.v} ${x.scr} — ${x.msg}${x.src ? '\n    ' + x.src.replace(/\n/g, '\n    ') : ''}`)).join('\r\n');
}
function fzMemBar() {
  const u = fzStoreUse(), p = Math.min(100, Math.round(u / FZ_CAP * 100));
  return `<div class="fz-mem ${p >= 80 ? 'hi' : ''}" title="Место для данных программы на этом компьютере"><span>Данные на этом компьютере: <b>${p}%</b> занято</span><i style="--p:${Math.max(2, p)}%"></i></div>`;
}
/* блок в окне «О программе» */
function fzAboutCare() {
  const n = fzErrors().length;
  return `<div class="ab2-btns fz-care">${fzMemBar()}<button class="btn line" data-fz="errrep">${ic('bug')} Отчёт об ошибках${n ? ` (${n})` : ''}</button></div>`;
}

/* резервная копия: все данные программы на этом компьютере одним файлом */
function fzBackupPack() {
  const keys = {}; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k !== ERR_KEY) keys[k] = localStorage.getItem(k); } } catch (e) {}
  const body = { format: BK_FMT, v: 1, app: APP_VER, at: new Date().toISOString(), keys };
  body.sum = sha256(JSON.stringify(keys));
  return JSON.stringify(body);
}
function fzBackupSave() {
  const d = new Date(), p = n => String(n).padStart(2, '0');
  return saveFile(`Физпрактикум-копия-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}.fzb`, fzBackupPack(), 'fzb', 'Резервная копия');
}
function fzBackupParse(text) {
  let b; try { b = JSON.parse(String(text).replace(/^﻿/, '')); } catch (e) { return null; }
  if (!b || b.format !== BK_FMT || !b.keys || typeof b.keys !== 'object' || b.sum !== sha256(JSON.stringify(b.keys))) return null;
  return b;
}
function fzBackupLoad(text) {
  const b = fzBackupParse(text);
  if (!b) return toast(`${ic('triangle-alert')} Это не резервная копия Физпрактикума или файл повреждён.`, 'bad');
  const n = Object.keys(b.keys).length, when = new Date(b.at).toLocaleString('ru-RU');
  fzAsk(`Копия от ${esc(when)} (версия ${esc(b.app || '?')}, записей: ${n}). Всё, что сейчас хранится на этом компьютере, будет заменено данными из копии.`, () => {
    try {
      const keep = localStorage.getItem(ERR_KEY); localStorage.clear(); if (keep) localStorage.setItem(ERR_KEY, keep);
      Object.keys(b.keys).forEach(k => localStorage.setItem(k, b.keys[k]));
    } catch (e) { fzStoreFail('копия', e); return; }
    toast(`${ic('circle-check')} Данные восстановлены, программа перезапускается…`);
    setTimeout(() => location.reload(), 600);
  }, { title: 'Восстановить из копии?', yes: 'Заменить и перезапустить', danger: true });
}
function fzBackupTile() {
  return `<section class="fz-tile"><h2>${ic('archive')} Резервная копия</h2><p>Все данные программы на этом компьютере (профили, журнал, задачи, конспекты, исправления вопросов) одним файлом <b>.fzb</b>. Храните копию на флешке.</p>
    ${fzMemBar()}<div class="fz-row"><button class="btn line" data-fz="bk-save" title="Сохранить всё в файл">${ic('download')} Сохранить</button><button class="btn line" data-fz="bk-load" title="Восстановить из файла">${ic('upload')} Восстановить</button></div></section>`;
}
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-fz="errrep"],[data-fz="bk-save"],[data-fz="bk-load"]'); if (!b) return;
  const f = b.dataset.fz;
  if (f === 'errrep') saveFile(`Физпрактикум-отчёт-${APP_VER}.txt`, '﻿' + fzErrReport(), 'txt', 'Отчёт об ошибках');
  if (f === 'bk-save') fzBackupSave();
  if (f === 'bk-load') pickFiles('backup');
});
