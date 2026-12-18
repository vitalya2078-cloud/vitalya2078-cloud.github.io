/* =====================================================================
   Режим преподавателя (под паролем): открыть файлы работ (.lw3) группы, сводная таблица,
   проверка подлинности, отчёт любого курсанта, выгрузка в Excel (CSV).
   ===================================================================== */
const TKEY = 'lw3d-teacher';
let TROWS = store.get(TKEY, []);          // [{ name, ok, d }] — работы всех лабораторных; d.lab — номер работы
let TLAB = 'home', TLASTLAB = 0, TVIEW = [];   // раздел кабинета (home, 1…8, exam, journal, acc, files) и строки раздела
const tSave = () => store.set(TKEY, TROWS);
const nf = (v, d) => Number.isFinite(v) ? v.toFixed(d).replace('.', ',') : '';

function tRow(r) {
  const S = r.d.state, done = !!S.done, runs = S.runs || [];
  let o = null; if (runs.length === L3.N) { const keep = L3S; L3S = S; try { o = l3Calc(); } finally { L3S = keep; } }
  // проверка: γ из таблицы совпадает с записанной сводкой
  const consistent = !o || !r.d.summary || Math.abs(o.gm - r.d.summary.gm) < 1e-9;
  const demo = !!(S.demo || (S.dx && S.dx.demo));   // демо-прохождение — не работа курсанта
  const stage = demo ? 'демо' : done ? 'защищена' : L3.steps[Math.min(S.max || 0, L3.steps.length - 1)][1].toLowerCase();
  const adm = qCount(3, S, 'admit'), cq = qCount(3, S, 'cq');
  return { fio: S.fio || r.d.student.fio || '—', group: S.group || r.d.student.group || '', date: S.date || '', stage, done, runs, o, adm, cq, dx: S.dx || {}, auth: r.ok && consistent && !demo, old: r.old && consistent && !demo, demo, saved: r.d.saved };
}
async function teacherAdd(files) {
  const list = []; for (const f of files) list.push({ name: f.name, text: await readFile(f) });
  teacherAddTexts(list);
}
function teacherAddTexts(list, quiet) {
  let added = 0, bad = 0;
  for (const { name, text } of list) {
    const r = unpackResult(text);
    if (r.err) { bad++; continue; }
    const kf = x => (x.d.state.fio || '') + '|' + (x.d.state.group || '') + '|' + (x.d.lab || 3) + (x.d.kind === 'exam' ? '|' + x.d.state.exam.id : x.d.kind === 'task' ? '|' + x.d.state.task.tid : ''), key = kf(r);
    TROWS = TROWS.filter(x => kf(x) !== key); TLAB = r.d.lab || 3;   // повторный файл того же курсанта (той же попытки экзамена) заменяет прежний
    TROWS.push({ name, ok: r.ok, old: r.old, d: r.d }); added++;
  }
  TROWS.sort((a, b) => String(a.d.state.fio).localeCompare(String(b.d.state.fio), 'ru'));
  tSave(); render();
  if (!quiet || bad) toast(`Загружено работ: ${added}${bad ? ` · не распознано файлов: ${bad}` : ''}`, bad && !added ? 'bad' : '');
}
async function folderLoad() {
  if (!IS_TAURI || !FOLDER) return;
  try { const list = await tauri('read_lw3_dir', { dir: FOLDER }); teacherAddTexts(list.map(([name, text]) => ({ name, text }))); }
  catch (e) { toast(`Папка недоступна: ${esc(String(e))}`, 'bad'); }
}
function folderCard() {
  if (!IS_TAURI) return `<section class="card mt folder"><b>${ic('layers')} Папка класса для сдачи работ</b><p class="mute small">Доступно в программе для Windows: ${who('np')} сдают работу в общую папку, а вы загружаете все работы одной кнопкой.</p></section>`;
  return `<section class="card mt folder"><div class="folder-row"><div><b>${ic('layers')} Папка класса для сдачи работ</b>
      <p class="mute small">${FOLDER ? esc(FOLDER) : 'Не выбрана. Выберите общую сетевую папку класса — после защиты работа ' + who('g') + ' сама сохранится туда.'}${FOLDER_FIXED ? ' · задана в файле adiabata.json рядом с программой' : ''}</p></div>
      ${FOLDER ? `<button class="btn" data-t="folder-load">${ic('rotate-cw')} Загрузить работы из папки</button>` : ''}
      ${FOLDER_FIXED ? '' : `<button class="btn line" data-t="folder-pick">${ic('layers')} ${FOLDER ? 'Другая папка' : 'Выбрать папку'}</button>${FOLDER ? `<button class="btn ghost" data-t="folder-clear">${ic('x')}</button>` : ''}`}</div>
    <p class="mute small">Папка запоминается на этом компьютере. Чтобы задать её сразу для всех компьютеров класса, положите рядом с программой файл <b>adiabata.json</b> с текстом <code>{"folder": "\\\\сервер\\папка"}</code>.</p></section>`;
}
/* совпадающие измерения у разных курсантов: ≥ 2 одинаковых пары h₁/h₂ из 3 → вероятно, списано */
function tDups(rows) {
  const d = rows.map(() => []);
  for (let i = 0; i < rows.length; i++) for (let j = i + 1; j < rows.length; j++) {
    const a = rows[i].runs, b = rows[j].runs; if (!a.length || !b.length) continue;
    const same = a.filter(x => b.some(y => y.h1 === x.h1 && y.h2 === x.h2)).length;
    if (same >= 2 || (same >= 1 && Math.min(a.length, b.length) === 1)) { d[i].push(rows[j].fio); d[j].push(rows[i].fio); }
  }
  return d;
}
function vTeacher() {
  document.body.classList.add('noside', 'fzapp'); ui.side.innerHTML = '';
  if (typeof TLAB === 'number') TLASTLAB = TLAB;
  TVIEW = tViewRows(TLAB);
  ({ home: vTeacherHome, journal: vTeacherJournal, files: vTeacherFiles, org: vTeacherOrg, exam: vTeacherExam, entry: vTeacherEntry, task: vTeacherTask, tbank: vTeacherTBank, knotes: vTeacherKNotes, umk: vTeacherUmk, plan: vTeacherPlan, acc: vTeacherAcc, summary: vTeacherSummary, grades: vTeacherGrades, tchat: vTeacherChat, asg: vTeacherAsg, qbank: vTeacherQBank, course: vTeacherCourse, ldef: vTeacherLdef })[TLAB] ? ({ home: vTeacherHome, journal: vTeacherJournal, files: vTeacherFiles, org: vTeacherOrg, exam: vTeacherExam, entry: vTeacherEntry, task: vTeacherTask, tbank: vTeacherTBank, knotes: vTeacherKNotes, umk: vTeacherUmk, plan: vTeacherPlan, acc: vTeacherAcc, summary: vTeacherSummary, grades: vTeacherGrades, tchat: vTeacherChat, asg: vTeacherAsg, qbank: vTeacherQBank, course: vTeacherCourse, ldef: vTeacherLdef })[TLAB]()
    : TLAB !== 3 ? vTeacherLab() : vTeacher3();
  ui.main.innerHTML = tShell(ui.main.innerHTML);
  tCompact(); tSecTabs(); if (typeof tAfterView === 'function') tAfterView();
}
// компактная шапка: длинные пояснения не занимают строку, а открываются по наведению на «i»
function tCompact() {
  ui.main.querySelectorAll('.tpage > .head > div > p.mute').forEach(p => {
    const h = p.parentNode.querySelector('h1'); if (!h || !p.textContent.trim()) return;
    const b = document.createElement('span'); b.className = 'th-info'; b.tabIndex = 0; b.setAttribute('data-tip', p.textContent.replace(/\s+/g, ' ').trim()); b.innerHTML = ic('info');
    h.appendChild(b); p.remove();
  });
  // вкладки ЛР - отдельной строкой под шапкой, кнопки остаются справа от заголовка
  const tt = ui.main.querySelector('.tpage > .head .ttabs'), hd = tt && tt.closest('.head'); if (tt) { tt.classList.add('mb'); hd.after(tt); }
}
function vTeacher3() {
  const rows = TVIEW.map(tRow), fin = rows.filter(r => r.o), gms = fin.map(r => r.o.gm), dups = tDups(rows);
  const mean = gms.length ? gms.reduce((s, x) => s + x, 0) / gms.length : NaN, fake = rows.filter((r, i) => !r.auth || dups[i].length).length;
  ui.main.innerHTML = `<div class="head">${tTitle()}<div class="sp"></div>
      <button class="btn line" data-t="demo">${ic('graduation-cap')} Демо-прохождение</button>
      ${rows.length ? `<button class="btn line" data-t="csv">${ic('grid-3x3')} В Excel (CSV)</button>` : ''}
      ${rows.length ? `<button class="btn line" data-t="clear">${ic('trash-2')} Очистить</button>` : ''}
      <button class="btn" data-t="add">${ic('plus')} Добавить файлы</button></div>
    <div class="stats${rows.length ? '' : ' none'}">
      <div class="stat"><small>Работ</small><b>${rows.length}</b></div>
      <div class="stat"><small>Защищено</small><b style="color:var(--ok)">${rows.filter(r => r.done).length}</b></div>
      <div class="stat"><small>Средний ⟨γ⟩ группы</small><b>${gms.length ? nf(mean, 3) : '—'}</b></div>
      <div class="stat"><small>Подлинность</small><b style="color:${fake ? 'var(--bad)' : 'var(--ok)'}">${rows.length ? (fake ? `${fake} под вопросом` : 'всё в порядке') : '—'}</b></div></div>
    ${gms.length ? `<section class="card"><h2>${ic('target')} ⟨γ⟩ по студентам <span class="pill">теория γ = 1,40</span></h2>${tStrip(fin)}</section>` : ''}
    <section class="card mt" style="padding:0; overflow:hidden">${rows.length ? `<table class="tt"><tr><th>${who('n', 1)}</th><th>${grpW('n', 1)}</th><th>Дата</th><th>Этап</th><th>Допуск</th><th>h₁ / h₂, мм</th><th>⟨γ⟩ ± ⟨Δγ⟩</th><th>ε, %</th><th>Защита</th><th>Попытки<br>доп. / обр. / защ.</th><th>Файл</th></tr>
      ${rows.map((r, i) => `<tr class="r" data-t="open" data-v="${i}"><td><div style="display:flex; gap:10px; align-items:center">${ava(r.fio)}<div><b>${esc(r.fio)}</b>${r.dx.device === 'android' ? ' <span class="pill">с телефона</span>' : r.dx.device === 'ios' ? ' <span class="pill">с iPhone</span>' : ''}${dups[i].length ? `<small class="dup">${ic('circle-x')} измерения совпадают: ${esc(dups[i].join(', '))}</small>` : ''}</div></div></td><td>${esc(r.group)}</td><td>${esc(r.date)}</td>
        <td><span class="pill ${r.done ? 'ok' : 'warn'}">${esc(r.stage)}</span>${tLate(r.n, r.done, TVIEW[i].d.saved) ? ` <span class="pill bad" title="Срок ${tDueTxt(r.n)}">${r.done ? 'сдана позже срока' : 'срок прошёл'}</span>` : ''}</td><td class="n">${r.adm}/8</td>
        <td>${r.runs.map(x => `${x.h1}/${x.h2}`).join(' · ') || '—'}</td><td class="n"><b>${r.o ? esc(l3Res(r.o)) : '—'}</b></td><td class="n">${r.o ? nf(r.o.e, 1) : '—'}</td>
        <td class="n">${r.done ? `${r.cq}/8` : '—'}</td><td class="n">${r.dx.admitTries || 0} / ${r.dx.procTries || 0} / ${r.dx.cqTries || 0}</td>
        <td>${r.demo ? `<span class="pill warn">демо</span>` : sigPill(r.auth, r.old)}</td></tr>`).join('')}</table>`
      : '<p class="mute center" style="padding:30px">Пока пусто. Попроси ' + who('gp') + ' сохранить работу (кнопка «Сохранить файл для преподавателя» или Ctrl+S) и собери файлы на флешку или в общую папку.</p>'}</section>
    <p class="mute small mt">Цифровая подпись защищает результат от ручной правки. Файлы хранятся только на этом компьютере, пока вы не очистите список.</p>`;
}
function tStrip(fin) {
  const W = 1000, H = 120, lo = 1.25, hi = 1.55, X = g => 40 + (Math.max(lo, Math.min(hi, g)) - lo) / (hi - lo) * (W - 80);
  const ticks = [1.25, 1.3, 1.35, 1.4, 1.45, 1.5, 1.55];
  return `<svg viewBox="0 0 ${W} ${H}" style="width:100%; height:auto; display:block">
    <line x1="40" x2="${W - 40}" y1="70" y2="70" stroke="#2E3F63" stroke-width="2"/>
    ${ticks.map(t => `<line x1="${X(t)}" x2="${X(t)}" y1="64" y2="76" stroke="#2E3F63"/><text x="${X(t)}" y="96" fill="#7C8BA6" font-size="13" text-anchor="middle" font-family="Golos UI">${nf(t, 2)}</text>`).join('')}
    <rect x="${X(1.4) - 1.5}" y="20" width="3" height="60" fill="#5AD3A0"/><text x="${X(1.4)}" y="14" fill="#5AD3A0" font-size="12" font-weight="700" text-anchor="middle" font-family="Golos UI">γ = 1,40</text>
    ${fin.map((r, i) => { const x = X(r.o.gm), y = 52 - (i % 3) * 12, dx = Math.max(2, r.o.dg / (hi - lo) * (W - 80));
      return `<g><title>${esc(r.fio)}: ${esc(l3Res(r.o))}</title><line x1="${x - dx}" x2="${x + dx}" y1="${y}" y2="${y}" stroke="#6FB3FF" stroke-width="2" opacity=".6"/><circle cx="${x}" cy="${y}" r="6" fill="${r.auth ? '#6FB3FF' : '#F2727E'}" stroke="#0B1020" stroke-width="2"/></g>`; }).join('')}
  </svg>`;
}
/* окно проверки: «‹ 3 из 12 ›» и клавиши ←/→ - к соседней работе без закрытия окна */
let TOPEN = -1;
function tOpen(i) { if (!TVIEW[i]) return; TOPEN = i; tOpen0(i); tNavAdd(); setTimeout(tNavAdd, 0); }
function tNavAdd() {
  const h = $('#modal:not([hidden]) .mbox > header'); if (!h || h.querySelector('.tnav') || TOPEN < 0 || TVIEW.length < 2) return;
  const el = document.createElement('span'); el.className = 'tnav';
  el.innerHTML = `<button class="btn line" data-t="tstep" data-v="-1" ${TOPEN > 0 ? '' : 'disabled'} title="Предыдущая работа (←)">${ic('chevron-left')}</button><b>${TOPEN + 1} из ${TVIEW.length}</b><button class="btn line" data-t="tstep" data-v="1" ${TOPEN < TVIEW.length - 1 ? '' : 'disabled'} title="Следующая работа (→)">${ic('chevron-right')}</button>`;
  h.insertBefore(el, h.querySelector('h2').nextSibling);
}
document.addEventListener('keydown', e => {
  if (SCREEN !== 'teacher' || TOPEN < 0 || $('#modal').hidden || !$('#modal .tnav') || !(e.key === 'ArrowLeft' || e.key === 'ArrowRight') || e.ctrlKey || e.altKey) return;
  const t = e.target.tagName || ''; if (t === 'INPUT' || t === 'TEXTAREA' || t === 'SELECT') return;
  const j = TOPEN + (e.key === 'ArrowLeft' ? -1 : 1); if (TVIEW[j]) { e.preventDefault(); tOpen(j); }
}, true);
function tOpen0(i) {
  const r = TVIEW[i]; if (!r) return; if (r.d.lab === 'exam') return tOpenExam(r); if (r.d.lab === 'task') return tOpenTask(r); if ((r.d.lab || 3) !== 3) return tOpenLab(r); const row = tRow(r);
  const keep = L3S; L3S = r.d.state; let html; try { html = row.runs.length === L3.N && r.d.state.concl ? l3ReportHtml() : ''; } finally { L3S = keep; }
  $('#printroot').innerHTML = html; TPDF = row.fio;
  modal(`${esc(row.fio)} · ${esc(row.group)}`, `${sigWarn(row.auth, row.old)}
    ${tDetails(r.d.state)}
    ${html ? `<div class="paper" style="max-height:none">${html}</div>` : `<p class="mute">Работа не доведена до отчёта: этап — ${esc(row.stage)}. Опытов выполнено: ${row.runs.length} из ${L3.N}.</p>`}`,
    html ? `<button class="btn" data-t="pdf">${ic('file-text')} Сохранить PDF</button><button class="btn line" data-t="print">${ic('printer')} Печать</button>` : '');
}
/* Помощник преподавателю (место 12): на что обратить внимание при защите - по ошибкам курсанта в этой работе */
function tDefense(S, n, dx, wrongAdmit, wrongCq) {
  const tips = [], pk = dx.pk || {};
  if (wrongAdmit.length) tips.push(`На допуске ошибся в ${nPl(wrongAdmit.length, 'вопросе', 'вопросах', 'вопросах')}: спросите заново - «${esc(wrongAdmit[0])}»${wrongAdmit[1] ? ` и «${esc(wrongAdmit[1])}»` : ''}.`);
  if (dx.fails && dx.fails.admit >= 2) tips.push(`Допуск сдан с ${dx.admitTries || dx.fails.admit + 1}-й попытки - проверьте, понимает ли цель работы и порядок измерений, а не запомнил ответы.`);
  const pkn = Object.entries(pk).sort((x, y) => y[1] - x[1]);
  if (pkn.length) tips.push(`Ошибки в обработке: ${pkn.slice(0, 3).map(([k, c]) => `${esc(PK_NAME[k] || k)} (${c})`).join(', ')}. Попросите вывести расчётную формулу и показать подстановку с единицами.`);
  if ((dx.procTries || 0) >= 3) tips.push('Таблицы обработки проверял много раз - мог подбирать числа. Попросите пересчитать одну строку при Вас.');
  if (wrongCq.length) tips.push(`На защите в программе ошибся: «${esc(wrongCq[0])}» - задайте похожий вопрос своими словами.`);
  const t = dx.t || {}, a0 = t.admit ? new Date(t.admit).getTime() : NaN, end = dx.finished ? new Date(dx.finished).getTime() : NaN;
  if (Number.isFinite(a0) && Number.isFinite(end) && end - a0 < 15 * 60000) tips.push('Вся работа заняла меньше 15 минут - уточните, проводил ли опыты сам: спросите, какие показания приборов получились.');
  if (!tips.length) tips.push('Ошибок почти не было. Спросите вывод главной формулы и как оценить погрешность - этого достаточно.');
  return `<div class="tdef">${typeof hpMascot === 'function' ? hpMascot('tip', 34) : ic('lightbulb')}<div><b>На что обратить внимание при защите</b><ul>${tips.map(x => `<li>${x}</li>`).join('')}</ul></div></div>`;
}
/* подробности: ответы допуска и защиты, время по шагам, попытки */
function tDetails(S, n = 3) {
  const LL = LABS[n], dx = S.dx || {}, t = dx.t || {}, keys = LL.steps.map(([k]) => k), NS = keys.length - 1;
  const at = k => t[k] ? new Date(t[k]).getTime() : NaN, end = dx.finished ? new Date(dx.finished).getTime() : NaN;
  const dur = ms => !Number.isFinite(ms) || ms < 0 ? '—' : ms < 60000 ? '< 1 мин' : ms < 3600000 ? `${Math.round(ms / 60000)} мин` : `${Math.floor(ms / 3600000)} ч ${Math.round(ms % 3600000 / 60000)} мин`;
  const times = keys.slice(0, NS).map((k, i) => `<span class="pill">${LL.steps[i][1]}: ${dur((i < NS - 1 ? at(keys[i + 1]) : end) - at(k))}</span>`).join(' ');
  const qa = (list, ans) => list.map(([q, a], i) => `<li class="${ans && qEq(ans[i], a) ? 'ok' : 'bad'}">${ans && qEq(ans[i], a) ? '✓' : '✗'} ${esc(q)}${ans && ans[i] && !qEq(ans[i], a) ? `<small>ответ: ${esc(ans[i])}</small>` : ''}</li>`).join('');
  const pk = dx.pk || {}, pkTxt = Object.keys(pk).length ? Object.entries(pk).map(([k, n]) => `${PK_NAME[k] || k} — ${n}`).join(', ') : 'нет';
  const wl = (list, ans) => ans ? list.filter(([q, a], i) => ans[i] != null && !qEq(ans[i], a)).map(([q]) => q) : [];
  let wa = [], wc = []; try { wa = wl(S.admitSet ? qList(n, Object.assign({}, S), 'admit') : QORIG[n].admit, S.admit); wc = wl(S.cqSet ? qList(n, Object.assign({}, S), 'cq') : QORIG[n].cq, S.cq); } catch (e) { /* старый файл */ }
  return `<section class="tdet">${tDefense(S, n, dx, wa, wc)}<div class="tdet-row">${times}<span class="pill">всего: ${dur(end - at('admit'))}</span></div>
    <div class="tdet-row mute small">Попытки: допуск — ${dx.admitTries || 0}${dx.fails && dx.fails.admit ? ` (неудачных — ${dx.fails.admit})` : ''}, обработка — ${dx.procTries || 0}, защита — ${dx.cqTries || 0}${dx.fails && dx.fails.cq ? ` (неудачных — ${dx.fails.cq})` : ''}. Ошибки в ячейках обработки: ${esc(pkTxt)}.</div>
    <div class="grid2 even"><div><b>Допуск</b><ul class="tqa">${qa(S.admitSet ? qList(n, Object.assign({}, S), 'admit') : QORIG[n].admit, S.admit)}</ul></div><div><b>Защита</b><ul class="tqa">${S.cqOk || Object.keys(S.cq || {}).length ? qa(S.cqSet ? qList(n, Object.assign({}, S), 'cq') : QORIG[n].cq, S.cq) : '<li class="mute">ещё не проходил</li>'}</ul></div></div></section>`;
}
function tCsv() {
  const q = v => { const s = String(v ?? ''); return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const head = ['ФИО', grpW('n', 1), 'Дата', 'Этап', 'Допуск (верно из 8)', 'h1 опыт 1', 'h2 опыт 1', 'h1 опыт 2', 'h2 опыт 2', 'h1 опыт 3', 'h2 опыт 3', '<γ>', '<Δγ>', 'εγ, %', 'ε, %', 'Защита (верно из 8)', 'Попыток допуска', 'Попыток обработки', 'Попыток защиты', 'Подлинность', 'Измерения совпадают с'];
  const all = TVIEW.map(tRow), dd = tDups(all);
  const lines = all.map((r, k) => [r.fio, r.group, r.date, r.stage, r.adm, ...[0, 1, 2].flatMap(i => r.runs[i] ? [r.runs[i].h1, r.runs[i].h2] : ['', '']),
    r.o ? nf(r.o.gm, 3) : '', r.o ? nf(r.o.dg, 3) : '', r.o ? nf(r.o.eg, 1) : '', r.o ? nf(r.o.e, 1) : '', r.done ? r.cq : '',
    r.dx.admitTries || 0, r.dx.procTries || 0, r.dx.cqTries || 0, r.demo ? 'ДЕМО' : sigWord(r.auth, r.old), dd[k].join(', ')].map(q).join(';'));
  return '﻿' + [head.map(q).join(';'), ...lines].join('\r\n');
}
/* ---------- вход преподавателя ----------
   Пароль кафедры задаётся при сборке программы (секрет FZ_TEACHER_PASS в настройках репозитория) — в программе только
   его хеш PBKDF2-SHA256 (TEACHER_PW, подставляет build.py). Создать или сбросить пароль на компьютере нельзя.
   После 5 неверных попыток подряд вход блокируется на 1 минуту. */
const hexBytes = h => new Uint8Array(h.match(/../g).map(x => parseInt(x, 16)));
async function teacherCheck(pw) {
  try {
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: hexBytes(TEACHER_PW.salt), iterations: TEACHER_PW.it, hash: 'SHA-256' }, key, 256);
    if (hex(new Uint8Array(bits)) !== TEACHER_PW.hash) return false;
    TSEED = await lanSeed(pw); return true;
  } catch (e) { return false; }
}
/* ключ подписи файлов преподавателя в сети училища (журнал, конспекты, план): seed Ed25519 из пароля кафедры.
   Хранится только в памяти до закрытия программы; подписывает сетевой модуль (win/lan.cpp), открытый ключ - TEACHER_PW.lanpk. */
let TSEED = '';
async function lanSeed(pw) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveBits']);
  return hex(new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: new TextEncoder().encode('fz-lan-ed25519'), iterations: 150000, hash: 'SHA-256' }, key, 256)));
}
const TLOCK = { fails: 0, until: 0 };
function vLock() {
  document.body.classList.add('noside'); ui.side.innerHTML = '';
  ui.main.innerHTML = `<div class="lock"><div class="login-brand">${LOGO}<h1 style="font-size:24px">Кабинет преподавателя</h1>
      <p>Введите пароль ${depW('g')}</p></div>
    <div class="card"><label class="field">Пароль<input type="password" id="tp" autocomplete="off"></label>
      <button class="btn wide big mt" data-t="unlock">Войти ${kbd('Enter')}</button>
      <p class="lw-msg bad" id="tp-msg"></p><p class="mute small">Пароль выдаёт ${depW('n')}. Создать или сбросить его в программе нельзя.</p></div>
    <div class="row mt"><button class="btn ghost" data-t="back">${ic('chevron-left')} Назад</button></div></div>`;
  setTimeout(() => { const f = $('#tp'); if (f) f.focus(); }, 0);
}
const lockMsg = t => { const m = $('#tp-msg'); if (m) m.textContent = t; };
document.addEventListener('click', async e => {
  const b = e.target.closest && e.target.closest('[data-t]'); if (!b || SCREEN !== 'lock') return;
  switch (b.dataset.t) {
    case 'back': SCREEN = 'home'; render(); break;
    case 'unlock': {
      if (Date.now() < TLOCK.until) { lockMsg(`Слишком много неверных попыток. Подождите ${Math.ceil((TLOCK.until - Date.now()) / 1000)} с.`); break; }
      const v = $('#tp').value; b.disabled = true;
      const ok = await teacherCheck(v); b.disabled = false;
      if (ok) { TLOCK.fails = 0; TLAB = 'home'; SCREEN = 'teacher'; render(); break; }
      TLOCK.fails++; if (TLOCK.fails >= 5) { TLOCK.fails = 0; TLOCK.until = Date.now() + 60000; }
      lockMsg('Неверный пароль.'); const f = $('#tp'); if (f) f.select(); break;
    }
  }
});
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-t]'); if (!b || SCREEN !== 'teacher') return; const d = b.dataset;
  switch (d.t) {
    case 'back': SCREEN = 'home'; render(); break;
    case 'add': pickFiles('teacher'); break;
    case 'open': tOpen(+d.v); break;
    case 'tstep': tOpen(TOPEN + +d.v); break;
    case 'demo': teacherDemo(); break;
    case 'lprev': tLabPreview(+d.v || TLAB); break;
    case 'print': window.print(); break;
    case 'pdf': savePdf(`Отчёт_ЛР3_${safeName(TPDF) || who('n')}.pdf`); break;
    case 'folder-pick': tauri('pick_folder').then(d => { if (d) { FOLDER = d; store.set('lw3d-folder', d); render(); folderLoad(); } }).catch(e => toast(esc(String(e)), 'bad')); break;
    case 'folder-load': folderLoad(); break;
    case 'folder-clear': FOLDER = ''; store.set('lw3d-folder', ''); render(); break;
    case 'tgrp': { const L = tGrpItems(d.v), k = L.includes(TGLAST[d.v]) ? TGLAST[d.v] : L[0]; if (!k) break; TLAB = k === 'labs' ? (TLASTLAB || tCurLab()) : k; render(); ui.main.scrollTop = 0; break; }
    case 'tlab': if (d.v === 'tbank') { TBE = null; TBCHK = null; } TLAB = d.v === 'labs' ? (TLASTLAB || tCurLab()) : /^\d+$/.test(d.v) ? +d.v : d.v; render(); ui.main.scrollTop = 0; break;
    case 'org-kind': orgSet('kind', d.v); render(); break;
    case 'org-navy': orgSet('navy', !orgNavy()); render(); break;
    case 'org-file': saveFile('Профиль учебного заведения.lw3', orgFileText()); break;
    case 'tlab-open': TLAB = /^\d+$/.test(d.v) ? +d.v : d.v; render(); if (TLAB !== 'entry') setTimeout(() => tOpen(+d.i), 0); break;
    case 'theme': setTheme(isLight() ? 'dark' : 'light'); break;
    case 'navmini': NAVMINI = !NAVMINI; lsSet('fz-nav-mini', NAVMINI ? '1' : '0'); render(); break;
    case 'jcsv': saveFile(`Журнал_${new Date().toLocaleDateString('ru-RU').replace(/\./g, '-')}.csv`, tCsvJournal(), 'csv', 'Таблица для Excel'); break;
    case 'jgroup': TJG = d.v; render(); break;
    case 'ebonus': { const p = profiles().find(x => x.id === d.v); if (p && typeof examBonus === 'function') { examBonus(p.id); render(); toast(`«${p.fio}»: +1 попытка экзаменов`); } break; }
    case 'pwreset': { const p = profiles().find(x => x.id === d.v); if (p) fzAsk('При следующем входе ' + who('n') + ' задаст новый пароль. Работы и результаты сохранятся.', () => { acctResetPw(p.id); render(); toast('Пароль сброшен'); }, { title: `Сбросить пароль «${esc(p.fio)}»?`, yes: 'Сбросить', icon: 'key-round' }); break; }
    case 'tgrade': { const g = store.get(TGKEY, {}); if (+d.v) g[d.k] = +d.v; else delete g[d.k]; store.set(TGKEY, g); closeModal(); render(); toast(+d.v ? `Оценка «${d.v}» поставлена` : 'Оценка преподавателя убрана'); break; }
    case 'csv': if (TLAB === 'task') { saveFile(`Задачи_результаты_${new Date().toLocaleDateString('ru-RU').replace(/\./g, '-')}.csv`, tCsvTask(), 'csv', 'Таблица для Excel'); break; }
      if (TLAB === 'exam') { saveFile(`Экзамены_результаты_${new Date().toLocaleDateString('ru-RU').replace(/\./g, '-')}.csv`, tCsvExam(), 'csv', 'Таблица для Excel'); break; }
      if (TLAB !== 3) { saveFile(`ЛР${TLAB}_результаты_${new Date().toLocaleDateString('ru-RU').replace(/\./g, '-')}.csv`, tCsvLab(), 'csv', 'Таблица для Excel'); break; } saveFile(`Адиабата_результаты_${new Date().toLocaleDateString('ru-RU').replace(/\./g, '-')}.csv`, tCsv(), 'csv', 'Таблица для Excel'); break;
    case 'clear': fzAsk('Сами файлы останутся на диске.', () => { TROWS = []; tSave(); render(); }, { title: 'Убрать все загруженные работы из списка?', yes: 'Убрать', danger: true }); break;
  }
});
document.addEventListener('dragenter', e => { const z = $('.drop'); if (z && SCREEN === 'teacher') z.classList.add('over'); });
document.addEventListener('dragleave', e => { const z = $('.drop'); if (z && !e.relatedTarget) z.classList.remove('over'); });
document.addEventListener('drop', () => { const z = $('.drop'); if (z) z.classList.remove('over'); });

/* ---------- ЛР 1 и ЛР 2 ---------- */
/* ---------- экзамены (файлы результата из раздела «Тесты») ---------- */
function tRowExam(r) {
  const a = r.d.state.exam || {}, S = r.d.state;
  return { fio: S.fio || r.d.student.fio || '—', group: S.group || r.d.student.group || '', a, auth: r.ok && !!r.d.summary && r.d.summary.score === a.score, old: r.old && !!r.d.summary && r.d.summary.score === a.score };
}
function vTeacherExam() {
  const rows = TVIEW.map(tRowExam), fake = rows.filter(r => !r.auth).length;
  const avg = rows.length ? Math.round(rows.reduce((s, r) => s + (r.a.score || 0), 0) / rows.length) : 0;
  ui.main.innerHTML = `<div class="head">${tTitle()}<div class="sp"></div>
      ${rows.length ? `<button class="btn line" data-t="csv">${ic('grid-3x3')} В Excel (CSV)</button>` : ''}
      <button class="btn" data-t="add">${ic('plus')} Добавить файлы</button></div>
    <div class="stats${rows.length ? '' : ' none'}"><div class="stat"><small>Экзаменов</small><b>${rows.length}</b></div><div class="stat"><small>Средний балл</small><b>${rows.length ? avg : '—'}</b></div>
      <div class="stat"><small>Подлинность</small><b style="color:${fake ? 'var(--bad)' : 'var(--ok)'}">${rows.length ? (fake ? `${fake} под вопросом` : 'всё в порядке') : '—'}</b></div></div>
    <section class="card mt" style="padding:0; overflow:hidden">${rows.length ? `<table class="tt"><tr><th>${who('n', 1)}</th><th>${grpW('n', 1)}</th><th>Экзамен</th><th>Дата</th><th>Верно</th><th>Баллы</th><th>Оценка</th><th>Время</th><th>Подлинность</th></tr>
      ${rows.map((r, i) => `<tr class="r" data-t="open" data-v="${i}"><td><div style="display:flex; gap:10px; align-items:center">${ava(r.fio)}<b>${esc(r.fio)}</b>${typeof tNotInRoster === 'function' && tNotInRoster(r.fio, r.group) ? ` <span class="pill warn" title="Такого ФИО нет в списке ${grpW('g')} ${esc(r.group)}">нет в списке</span>` : ''}</div></td><td>${esc(r.group)}</td>
        <td>${esc(topicName(r.a.topic))}${r.a.no > 1 ? ` <span class="pill warn">попытка ${r.a.no}</span>` : ''}${r.a.aborted ? ' <span class="pill bad">прерван</span>' : ''}</td><td data-s="${r.a.date ? +new Date(r.a.date) : ''}">${r.a.date ? new Date(r.a.date).toLocaleString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : ''}</td>
        <td class="n">${r.a.right} из ${r.a.n}</td><td class="n"><b>${r.a.score}</b></td><td><span class="fz-best g${r.a.grade}">«${r.a.grade}»</span></td><td class="n">${Math.floor((r.a.spent || 0) / 60)} мин</td>
        <td>${sigPill(r.auth, r.old)}</td></tr>`).join('')}</table>`
      : '<p class="mute center" style="padding:30px">Файлов экзаменов пока нет.</p>'}</section>`;
}
function tOpenExam(r) {
  const row = tRowExam(r), a = row.a;
  const items = (a.items || []).map((x, k) => { const q = BANK && BANK.byId[x.id];
    return `<tr><td class="n">${k + 1}</td><td>№ ${esc(x.id)}</td><td>${q ? esc(q.t.slice(0, 120)) + (q.t.length > 120 ? '…' : '') : ''}</td><td>${x.v == null ? '<span class="mute">нет ответа</span>' : esc(x.v)}${!x.ok && q ? `<br><small class="mute">верно: ${esc(q.a)}</small>` : ''}</td><td>${x.ok ? `<span class="pill ok">верно</span>` : `<span class="pill bad">неверно</span>`}</td><td class="n">${x.t != null ? x.t + ' с' : ''}</td></tr>`; }).join('');
  modal(`${esc(row.fio)} · ${esc(row.group)} · ${esc(topicName(a.topic))}`, `${sigWarn(row.auth, row.old)}
    <div class="stats"><div class="stat"><small>Баллы</small><b>${a.score}</b></div><div class="stat"><small>Оценка</small><b>«${a.grade}» ${GRADE_T[a.grade] || ''}</b></div><div class="stat"><small>Верно</small><b>${a.right} из ${a.n}</b></div></div>
    ${a.topic === 'entry' && typeof entrySecHtml === 'function' ? `<div class="mt">${entrySecHtml(a.sec || entrySecStat(a.items))}</div>` : ''}
    <table class="tt mt"><tr><th>№</th><th>Вопрос</th><th>Текст</th><th>Ответ ${who('g')}</th><th></th><th>Время</th></tr>${items}</table>`);
}
function tCsvExam() {
  const q = v => { const s = String(v ?? ''); return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const head = ['ФИО', grpW('n', 1), 'Экзамен', 'Дата', 'Верно', 'Вопросов', 'Баллы', 'Оценка', 'Время, мин', 'Подлинность'];
  const lines = TVIEW.map(tRowExam).map(r => [r.fio, r.group, topicName(r.a.topic), r.a.date ? new Date(r.a.date).toLocaleString('ru-RU') : '', r.a.right, r.a.n, r.a.score, r.a.grade, Math.round((r.a.spent || 0) / 60), sigWord(r.auth, r.old)].map(q).join(';'));
  return '\ufeff' + [head.map(q).join(';'), ...lines].join('\r\n');
}
/* ---------- курсанты на этом компьютере: сброс пароля ---------- */
function vTeacherAcc() {
  const ps = profiles();
  ui.main.innerHTML = `<div class="head"><div><h1>${who('np', 1)}</h1><p class="mute">Учётные записи ${who('gp')} на этом компьютере (хранятся только здесь). Если ${who('n')} забыл пароль - сбросьте его: при следующем входе ${who('n')} задаст новый. Работы и результаты при этом сохраняются.</p></div></div>
    <section class="card mt" style="padding:0; overflow:hidden">${ps.length ? `<table class="tt"><tr><th>${who('n', 1)}</th><th>${grpW('n', 1)}</th><th>Зарегистрирован</th><th>Пароль</th><th></th><th>Входной контроль</th><th>Экзамены</th></tr>
      ${ps.map(p => `<tr><td><div style="display:flex; gap:10px; align-items:center">${ava(p.fio)}<b>${esc(p.fio)}</b></div></td><td>${esc(p.group || '')}</td><td data-s="${p.created ? +new Date(p.created) : ''}">${p.created ? new Date(p.created).toLocaleDateString('ru-RU') : ''}</td>
        <td>${acctHasPw(p) ? '<span class="pill ok">задан</span>' : `<span class="pill warn">${p.pwReset ? 'сброшен' : 'не задан'}</span>`}</td><td>${acctHasPw(p) ? `<button class="btn line" data-t="pwreset" data-v="${p.id}">${ic('rotate-ccw')} Сбросить пароль</button>` : ''}</td>
        <td>${(() => { const a = typeof entryOf === 'function' && entryOf(p.id); return a ? `<span class="fz-best g${a.grade}">${a.score}</span> <button class="btn ghost" data-t="ereset" data-v="${p.id}" title="Разрешить пройти ещё раз">${ic('rotate-ccw')} Заново</button>` : '<span class="mute">не пройден</span>'; })()}</td>
        <td>${(() => { const T = store.get(testKey(p.id), null) || {}; const b = +(T.bonus || 0); return `<button class="btn ghost" data-t="ebonus" data-v="${p.id}" title="Дать ещё одну попытку всех экзаменов">${ic('plus')} попытка</button>${b ? ` <span class="mute">+${b}</span>` : ''}`; })()}</td></tr>`).join('')}</table>`
      : '<p class="mute center" style="padding:30px">На этом компьютере нет учётных записей ' + who('gp') + '.</p>'}</section>`;
}
function tRowLab(r) {
  const n = r.d.lab, L = LABS[n], S = r.d.state, demo = !!(S.demo || (S.dx && S.dx.demo)), done = !!S.done;
  let res = ''; if (done) { try { res = withLabState(n, S, () => L.result()); } catch (e) { res = ''; } }
  const adm = qCount(n, S, 'admit'), cq = qCount(n, S, 'cq');
  const stage = demo ? 'демо' : done ? 'защищена' : L.steps[Math.min(S.max || 0, L.steps.length - 1)][1].toLowerCase();
  return { fio: S.fio || r.d.student.fio || '—', group: S.group || r.d.student.group || '', date: S.date || '', stage, done, res, adm, cq, dx: S.dx || {}, auth: r.ok && !demo, old: r.old && !demo, demo, sig: L.sig(S), n };
}
function vTeacherLab() {
  const rows = TVIEW.map(tRowLab), dups = rows.map((r, i) => rows.filter((x, j) => j !== i && r.sig && x.sig === r.sig).map(x => x.fio)), fake = rows.filter((r, i) => !r.auth || dups[i].length).length;
  ui.main.innerHTML = `<div class="head">${tTitle()}<div class="sp"></div>
      <button class="btn line" data-t="lprev" data-v="${TLAB}">${ic('graduation-cap')} Как проходит работа</button>
      ${rows.length ? `<button class="btn line" data-t="csv">${ic('grid-3x3')} В Excel (CSV)</button>` : ''}
      <button class="btn" data-t="add">${ic('plus')} Добавить файлы</button></div>
    <div class="stats${rows.length ? '' : ' none'}"><div class="stat"><small>Работ — ЛР ${TLAB}</small><b>${rows.length}</b></div><div class="stat"><small>Защищено</small><b style="color:var(--ok)">${rows.filter(r => r.done).length}</b></div>
      <div class="stat"><small>Подлинность</small><b style="color:${fake ? 'var(--bad)' : 'var(--ok)'}">${rows.length ? (fake ? `${fake} под вопросом` : 'всё в порядке') : '—'}</b></div></div>
    <section class="card mt" style="padding:0; overflow:hidden">${rows.length ? `<table class="tt"><tr><th>${who('n', 1)}</th><th>${grpW('n', 1)}</th><th>Дата</th><th>Этап</th><th>Допуск</th><th>Результат</th><th>Защита</th><th>Попытки<br>доп. / обр. / защ.</th><th>Файл</th></tr>
      ${rows.map((r, i) => `<tr class="r" data-t="open" data-v="${i}"><td><div style="display:flex; gap:10px; align-items:center">${ava(r.fio)}<div><b>${esc(r.fio)}</b>${r.dx.device === 'android' ? ' <span class="pill">с телефона</span>' : r.dx.device === 'ios' ? ' <span class="pill">с iPhone</span>' : ''}${dups[i].length ? `<small class="dup">${ic('circle-x')} измерения совпадают: ${esc(dups[i].join(', '))}</small>` : ''}</div></div></td><td>${esc(r.group)}</td><td>${esc(r.date)}</td>
        <td><span class="pill ${r.done ? 'ok' : 'warn'}">${esc(r.stage)}</span></td><td class="n">${r.adm}/8</td><td><b>${esc(r.res || '—')}</b></td><td class="n">${r.done ? `${r.cq}/${LABS[r.n].cq.length}` : '—'}</td>
        <td class="n">${r.dx.admitTries || 0} / ${r.dx.procTries || 0} / ${r.dx.cqTries || 0}</td><td>${r.demo ? '<span class="pill warn">демо</span>' : sigPill(r.auth, r.old)}</td></tr>`).join('')}</table>`
      : `<p class="mute center" style="padding:30px">Работ по ЛР ${TLAB} пока нет.</p>`}</section>`;
}
function tOpenLab(r) {
  const n = r.d.lab, L = LABS[n], row = tRowLab(r), S = r.d.state;
  let html = ''; if (S.done) { try { html = withLabState(n, S, () => L.report()); } catch (e) { html = ''; } }
  $('#printroot').innerHTML = html; TPDF = row.fio;
  modal(`${esc(row.fio)} · ${esc(row.group)} · ЛР ${n}`, `${row.demo ? '' : sigWarn(row.auth, row.old)}
    ${tDetails(S, n)}${html ? `<div class="paper" style="max-height:none"><div class="lwr">${html}</div></div>` : `<p class="mute">Работа не доведена до отчёта: этап — ${esc(row.stage)}.</p>`}`,
    html ? `<button class="btn" data-t="pdf">${ic('file-text')} Сохранить PDF</button><button class="btn line" data-t="print">${ic('printer')} Печать</button>` : '');
}
function tCsvLab() {
  const q = v => { const s = String(v ?? ''); return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const head = ['ФИО', grpW('n', 1), 'Дата', 'Этап', 'Допуск (верно из 8)', 'Результат', 'Защита (верно)', 'Попыток допуска', 'Попыток обработки', 'Попыток защиты', 'Подлинность'];
  const lines = TVIEW.map(tRowLab).map(r => [r.fio, r.group, r.date, r.stage, r.adm, r.res, r.done ? r.cq : '', r.dx.admitTries || 0, r.dx.procTries || 0, r.dx.cqTries || 0, r.demo ? 'ДЕМО' : sigWord(r.auth, r.old)].map(q).join(';'));
  return '﻿' + [head.map(q).join(';'), ...lines].join('\r\n');
}

/* ---------- кабинет преподавателя: меню слева и разделы ----------
   Обзор (сводка по всем загруженным файлам), Лабораторные работы (ЛР 1–8), Экзамены, Журнал (курсанты × работы + комментарии),
   Курсанты (учётные записи на этом компьютере), Файлы и папка (загрузка, папка класса, демо, очистка). */
const TNAVG = [['', [['home', 'Обзор', 'house']]], ['Проверка', [['labs', 'Работы ' + who('gp'), 'flask-conical'], ['exam', 'Экзамены', 'graduation-cap'], ['entry', 'Входной контроль', 'list-checks'], ['task', 'Решения задач', 'square-function']]], ['Класс', [['grades', 'Журнал', 'clipboard-list'], ['acc', who('np', 1), 'users'], ['tchat', 'Чат кафедры', 'message-square-text']]], ['Материалы', [['plan', 'План занятий', 'calendar'], ['tbank', 'Конструктор задач', 'pencil'], ['qbank', 'Вопросы тестов', 'list-checks'], ['knotes', 'Конструктор конспектов', 'notebook-pen'], ['umk', 'УМК дисциплины', 'library']]]];
/* разделы с вкладками: «Обзор» (обзор, сводка, файлы) и «Журнал» (оценки, сдача работ) - один пункт меню на раздел */
const TSEC = { home: ['Обзор', [['home', 'Обзор'], ['summary', 'Сводка по классу'], ['files', 'Файлы и папка'], ['org', 'Учебное заведение'], ['course', 'Курс'], ['ldef', 'Свои ЛР']]], grades: ['Журнал', [['grades', 'Оценки'], ['journal', 'Сдача работ'], ['asg', 'Задания']]] };
const tSecOf = k => Object.keys(TSEC).find(s => TSEC[s][1].some(x => x[0] === k)) || k;
function tSecTabs() {
  const sec = tSecOf(TLAB), S = TSEC[sec]; if (!S) return;
  const hd = ui.main.querySelector('.tpage > .head'), h1 = hd && hd.querySelector('h1'); if (!hd) return;
  if (h1 && h1.firstChild && h1.firstChild.nodeType === 3) h1.firstChild.nodeValue = S[0];
  const t = document.createElement('div'); t.className = 'ttabs tsec mb';
  t.innerHTML = S[1].map(([k, n]) => `<button data-t="tlab" data-v="${k}" class="${TLAB === k ? 'on' : ''}">${grpTxt(n)}</button>`).join('');
  hd.after(t);
}
const TNAV = TNAVG.flatMap(g => g[1]);
// подписи меню, зависящие от профиля заведения (TNAVG собран при загрузке, а профиль можно сменить)
const tNavT = (k, t) => ({ labs: 'Работы ' + who('gp'), acc: who('np', 1) })[k] || t;
/* спорные работы (файл изменён после сохранения) - первыми: их надо разобрать в первую очередь */
const TBAD = new WeakMap();
function tBad(r) { if (TBAD.has(r)) return TBAD.get(r); let b = false; try { const n = r.d.lab || 3, x = n === 'exam' ? tRowExam(r) : n === 'task' ? tRowTask(r) : tLabInfo(r); b = !x.auth && !x.demo; } catch (e) {} TBAD.set(r, b); return b; }
const tLabRows = n => { const rs = TROWS.filter(r => (r.d.lab || 3) === n); return rs.filter(tBad).concat(rs.filter(r => !tBad(r))); };
const tKey = (fio, group) => `${String(fio || '').trim()}|${String(group || '').trim()}`;
const TNKEY = 'lw3d-tnotes';
let TJG = '';
/* вид «Ядро»: разделы кабинета - пятью группами в строке сверху; рядом - вкладки разделов выбранной группы */
const TGRP = [['class', 'Класс', ['home', 'acc', 'tchat', 'fleet']], ['check', 'Проверка', ['labs', 'exam', 'entry', 'task']], ['jour', 'Журнал', ['grades']],
  ['less', 'Занятия', ['plan', 'tbank', 'knotes']], ['umk', 'Программа и УМК', ['umk', 'qbank']]];
const tNavGrp = k => { const g = TGRP.find(x => x[2].includes(k)); return g ? g[0] : ''; };
const tGrpItems = g => ((TGRP.find(x => x[0] === g) || [])[2] || []).filter(k => TNAV.some(x => x[0] === k) && (k !== 'fleet' || orgNavy()));
const TGLAST = {};   // последний открытый раздел в каждой группе
function tShell(inner) {
  const cur = typeof TLAB === 'number' ? 'labs' : tSecOf(TLAB), tip = t => NAVMINI ? ` title="${t}"` : '', curG = tNavGrp(cur) || 'class';
  if (curG) TGLAST[curG] = cur;
  const grp = `<div class="tgr" role="tablist">${TGRP.filter(([g]) => tGrpItems(g).length).map(([g, t, ks]) => `<button class="tg ${g === curG ? 'on' : ''}" data-t="tgrp" data-v="${g}" title="${esc(ks.filter(k => tGrpItems(g).includes(k)).map(k => tNavT(k, grpTxt((TNAV.find(x => x[0] === k) || [])[1] || ''))).join(', '))}">${t}</button>`).join('')}</div>`;
  const cnt = { labs: TROWS.filter(r => r.d.lab !== 'exam' && r.d.lab !== 'task').length, exam: tViewRows('exam').length, entry: tViewRows('entry').length, task: tLabRows('task').length, acc: profiles().length };
  const btn = ([k, t0, i]) => { const t = tNavT(k, grpTxt(t0)); return `<button class="fz-ni ${cur === k ? 'on' : ''}" data-t="tlab" data-v="${k}"${tip(t)}>${ic(i)}<span>${t}</span>${cnt[k] ? `<em class="fz-cnt-b">${cnt[k]}</em>` : ''}</button>`; };
  const tmini = NAVMINI && !(typeof coreOn === 'function' && coreOn());   // в «Ядре» меню сверху: свёрнутого бокового меню нет
  return `<div class="fz-app tch ${tmini ? 'mini' : ''}"><nav class="fz-nav">
      <div class="fz-brand">${LOGO}<span class="fz-bt"><b>Физпрактикум</b><small>Кабинет преподавателя</small></span></div>
      ${grp}
      ${typeof coreOn === 'function' && coreOn() && curG ? (() => {   // «Ядро»: вкладки выбранной группы, остальные разделы - в DOM, но скрыты
        const all = TNAVG.flatMap(g => g[1]).filter(x => x[0] !== 'fleet' || orgNavy()), act = tGrpItems(curG), by = k => all.find(x => x[0] === k);
        return `<div class="tsub${act.length < 2 ? ' one' : ''}">${act.map(k => btn(by(k))).join('')}</div><div class="tsubx" hidden>${all.filter(x => !act.includes(x[0])).map(btn).join('')}</div>`; })()
        : TNAVG.map(([g, items]) => (g ? `<div class="fz-ng"><span>${grpTxt(g)}</span></div>` : '') + items.filter(x => x[0] !== 'fleet' || orgNavy()).map(btn).join('')).join('')}
      <span class="fz-sp"></span>
      <button class="fz-hpn" data-hpbtn title="Помощник (Ctrl+Пробел)"><img src="img/hp/mascot.webp" alt="" draggable="false"><span><b>Помощник</b><small>Вопросы по программе</small></span></button>
      <div class="fz-me tme"><span class="fz-meb"><span class="ava tava">${ic('graduation-cap')}</span><span class="fz-mt"><b>Преподаватель</b><small>кабинет</small></span></span>
        <span class="fz-mib"><button class="tb-ic" data-t="theme" title="${isLight() ? 'Тёмная тема' : 'Светлая тема'}">${ic(isLight() ? 'moon' : 'sun')}</button><button class="tb-ic" data-t="navmini" title="${NAVMINI ? 'Развернуть меню' : 'Свернуть меню'}">${ic(NAVMINI ? 'panel-left-open' : 'panel-left-close')}</button><button class="tb-ic" data-t="back" title="Выйти из кабинета">${ic('log-out')}</button></span></div>
    </nav><main class="fz-page tpage">${inner}</main></div>`;
}
function tTitle() {
  if (typeof TLAB === 'number') return `<div><span class="fz-n">Лабораторная работа № ${TLAB}</span><h1>${esc(labTitle(TLAB))}</h1>
    ${typeof tDueInput === 'function' ? tDueInput(TLAB) : ''}<div class="ttabs">${labNums().map(n => { const k = tLabRows(n).length; return `<button data-t="tlab" data-v="${n}" class="${TLAB === n ? 'on' : ''}">ЛР ${n}${k ? ` <small>${k}</small>` : ''}</button>`; }).join('')}</div></div>`;
  if (TLAB === 'exam') return `<div><h1>Экзамены</h1><p class="mute">Файлы результатов экзаменов по темам и итогового экзамена.</p></div>`;
  return '<div><h1>Результаты группы</h1></div>';
}
/* сводка по одному файлу работы: этап, защищена ли, подлинность */
function tLabInfo(r) { const n = r.d.lab || 3; try { const x = n === 3 ? tRow(r) : tRowLab(r); return { n, fio: x.fio, group: x.group, done: x.done, stage: x.stage, auth: x.auth, old: x.old, demo: x.demo, res: n === 3 ? (x.o ? l3Res(x.o) : '') : x.res }; } catch (e) { return { n, fio: r.d.state.fio || '—', group: r.d.state.group || '', done: false, stage: '?', auth: false, demo: false, res: '' }; } }
function vTeacherHome() {
  const labs = TROWS.filter(r => r.d.lab !== 'exam' && r.d.lab !== 'task'), ex = tViewRows('exam').map(tRowExam), li = labs.map(tLabInfo).filter(x => !x.demo);
  const studs = new Set([...li.map(x => tKey(x.fio, x.group)), ...ex.map(x => tKey(x.fio, x.group))]);
  const avg = ex.length ? Math.round(ex.reduce((s, x) => s + (x.a.score || 0), 0) / ex.length) : null;
  const issues = [];
  labNums().forEach(n => tLabRows(n).forEach((r, i) => { const x = tLabInfo(r); if (!x.auth && !x.demo) issues.push({ n, i, fio: x.fio, t: x.old ? `ЛР ${n}: подпись программы до 2.23 - сверить` : `ЛР ${n}: файл изменён после сохранения` }); }));
  tLabRows('task').forEach((r, i) => { const x = tRowTask(r); if (!x.auth) issues.push({ n: 'task', i, fio: x.fio, t: 'решение задачи: файл изменён' }); });
  tViewRows('exam').forEach((r, i) => { const x = tRowExam(r); if (!x.auth) issues.push({ n: 'exam', i, fio: x.fio, t: 'экзамен: файл изменён' }); else if (x.a.aborted) issues.push({ n: 'exam', i, fio: x.fio, t: `экзамен прерван (${topicName(x.a.topic)})` }); });
  tViewRows('entry').forEach((r, i) => { const x = tRowExam(r); if (!x.auth) issues.push({ n: 'entry', i, fio: x.fio, t: 'входной контроль: файл изменён' }); });
  const recent = TROWS.slice().sort((a, b) => String(b.d.saved || '').localeCompare(String(a.d.saved || ''))).slice(0, 6);
  if (!TROWS.length) ui.main.innerHTML = `<div class="head"><div><h1>Обзор</h1><p class="mute">Загрузите файлы, которые сохранили ${who('np')}: работы (.lw3) и результаты экзаменов.</p></div></div>
    <div class="drop" data-t="add">${ic('file-text')} Перетащите сюда файлы <b>.lw3</b> или нажмите, чтобы выбрать.</div>
    <div class="th-steps">${[['users', who('np', 1) + ' выполняют работу', 'После защиты работа сохраняется в файл (Ctrl+S) или сразу в папку класса.'], ['inbox', 'Вы загружаете файлы', 'С флешки, перетаскиванием или одной кнопкой из папки класса.'], ['shield-check', 'Программа проверяет', 'Подпись файла показывает, менялся ли результат; совпадающие измерения отмечаются.'], ['clipboard-list', 'Журнал и отчёты', 'Сводный журнал, отчёт любого ' + who('g') + ', выгрузка в Excel.']].map(([i, t, d], k) => `<div class="fz-tile"><span class="th-no">${k + 1}</span>${ic(i)}<b>${t}</b><p>${d}</p></div>`).join('')}</div>`;
  else ui.main.innerHTML = `<div class="head"><div><h1>Обзор</h1><p class="mute">Сводка по всем загруженным файлам.</p></div><div class="sp"></div><button class="btn line" data-t="tlab" data-v="journal">${ic('clipboard-list')} Журнал</button><button class="btn" data-t="add">${ic('plus')} Добавить файлы</button></div>
    <div class="fz-pstats"><div class="fz-pst">${ic('users')}<b>${studs.size}</b><span>${who('gp')} в файлах</span></div><div class="fz-pst">${ic('flask-conical')}<b>${li.filter(x => x.done).length}<small> / ${li.length}</small></b><span>работ защищено</span></div>
      <div class="fz-pst">${ic('graduation-cap')}<b>${ex.length}</b><span>${avg == null ? 'экзаменов' : `экзаменов, средний балл ${avg}`}</span></div><div class="fz-pst">${ic('shield-check')}<b style="color:${issues.length ? 'var(--bad)' : 'var(--ok)'}">${issues.length}</b><span>${issues.length ? 'требуют внимания' : 'замечаний нет'}</span></div></div>
    <p class="fz-h">Лабораторные работы</p><div class="th-labs">${labNums().map(n => { const rs = tLabRows(n).map(tLabInfo).filter(x => !x.demo), d = rs.filter(x => x.done).length;
      return `<button class="th-lab" data-t="tlab" data-v="${n}"><img src="${cover(n)}" alt=""><span><small>ЛР № ${n}</small><b>${esc(labTitle(n))}</b><i>${rs.length ? `${d} защищено из ${rs.length}` : 'файлов нет'}</i><span class="fz-bar"><i style="width:${rs.length ? Math.round(d / rs.length * 100) : 0}%"></i></span></span></button>`; }).join('')}</div>
    <div class="fz-pgrid mt"><section class="fz-tile"><h2>${ic('circle-x')} Требуют внимания</h2>${issues.length ? issues.slice(0, 10).map(x => `<button class="th-row" data-t="tlab-open" data-v="${x.n}" data-i="${x.i}">${ava(x.fio)}<span><b>${esc(x.fio)}</b><small>${esc(x.t)}</small></span>${ic('chevron-right')}</button>`).join('') : '<p>Все файлы подлинные, прерванных экзаменов нет.</p>'}</section>
      <section class="fz-tile"><h2>${ic('history')} Последние файлы</h2>${recent.map(r => { const isEx = r.d.lab === 'exam', isTk = r.d.lab === 'task', x = isEx ? tRowExam(r) : isTk ? tRowTask(r) : tLabInfo(r), lab = tIsEntry(r) ? 'entry' : r.d.lab || 3, i = tViewRows(lab).indexOf(r);
        return `<button class="th-row" data-t="tlab-open" data-v="${lab}" data-i="${i}">${ava(x.fio)}<span><b>${esc(x.fio)}</b><small>${isTk ? `задача «${esc(x.x.title || '')}» — «${x.final}»` : isEx ? `${esc(topicName(x.a.topic))} — ${nPl(x.a.score, 'балл', 'балла', 'баллов')}, «${x.a.grade}»` : `ЛР ${lab} — ${esc(x.stage)}${x.res ? ', ' + esc(x.res) : ''}`}</small></span>${ic('chevron-right')}</button>`; }).join('')}</section></div>`;
}
/* журнал: курсанты × работы, экзамены, комментарий преподавателя */
function tJournal() {
  const M = new Map(), get = (fio, group) => { const k = tKey(fio, group); if (!M.has(k)) M.set(k, { k, fio, group, labs: {}, ex: [], tk: [] }); return M.get(k); };
  TROWS.forEach(r => { if (r.d.lab === 'exam') { const x = tRowExam(r), st = get(x.fio, x.group); if (x.a.topic === 'entry' || x.a.topic === 'exit') { const k = x.a.topic; if (!st[k] || String(x.a.date) > String(st[k].a.date)) st[k] = x; return; } st.ex.push(x); return; }
    if (r.d.lab === 'task') { const x = tRowTask(r); get(x.fio, x.group).tk.push(x); return; }
    const x = tLabInfo(r); if (x.demo) return; x.saved = r.d.saved; const st = get(x.fio, x.group), prev = st.labs[x.n]; if (!prev || (x.done && !prev.done)) st.labs[x.n] = x; });
  return [...M.values()].sort((a, b) => String(a.group).localeCompare(String(b.group), 'ru') || String(a.fio).localeCompare(String(b.fio), 'ru'));
}
function vTeacherJournal() {
  const all = tJournal(), groups = [...new Set(all.map(x => x.group).filter(Boolean))], rows = TJG ? all.filter(x => x.group === TJG) : all, notes = store.get(TNKEY, {});
  const cell = (x, n) => !x ? `<td class="tj-c none${tLate(n, false) ? ' late' : ''}"${tLate(n, false) ? ` title="Срок ${tDueTxt(n)} прошёл"` : ''}>—</td>` : `<td class="tj-c ${x.done ? 'ok' : 'go'}${x.auth || x.old ? '' : ' bad'}${tLate(n, x.done, x.saved) ? ' late' : ''}" title="${esc(x.stage)}${x.res ? ': ' + esc(x.res) : ''}${x.auth ? '' : x.old ? ' — подпись программы до 2.23' : ' — файл изменён'}">${x.done ? ic('check') : esc(x.stage.slice(0, 5))}${x.auth ? '' : ' !'}</td>`;
  const best = ex => ex.reduce((m, a) => (!m || a.a.score > m.a.score ? a : m), null);
  ui.main.innerHTML = `<div class="head"><div><h1>Журнал</h1><p class="mute">${who('np', 1)} из загруженных файлов: работы, экзамены и ваши комментарии. Комментарии хранятся только на этом компьютере.</p></div><div class="sp"></div>
      ${rows.length ? `<button class="btn line" data-t="jcsv">${ic('download')} В Excel (CSV)</button><button class="btn" data-t="xlsx">${ic('grid-3x3')} Все работы в Excel (.xlsx)</button>` : ''}</div>
    ${groups.length > 1 ? `<div class="ttabs mb"><button data-t="jgroup" data-v="" class="${TJG ? '' : 'on'}">Все ${grpW('np')}</button>${groups.map(g => `<button data-t="jgroup" data-v="${esc(g)}" class="${TJG === g ? 'on' : ''}">${esc(g)}</button>`).join('')}</div>` : ''}
    <section class="card" style="padding:0; overflow:auto">${rows.length ? `<table class="tt tj"><tr><th>${who('n', 1)}</th><th>${grpW('n', 1)}</th>${labNums().map(n => `<th class="c" title="${esc(labTitle(n))}">ЛР ${n}</th>`).join('')}<th title="Входной контроль: физика 7–11 классов">Входной</th><th>Экзамены</th><th>Итоговый</th><th>Задачи</th><th>Комментарий</th></tr>
      ${rows.map(x => { const b = best(x.ex.filter(e => e.a.topic !== 'final')), f = best(x.ex.filter(e => e.a.topic === 'final'));
        return `<tr><td><div style="display:flex; gap:10px; align-items:center">${ava(x.fio)}<b>${esc(x.fio)}</b></div></td><td>${esc(x.group)}</td>${labNums().map(n => cell(x.labs[n], n)).join('')}
        <td>${x.entry ? `<span class="fz-best g${x.entry.a.grade}">${x.entry.a.score}</span>` : '—'}</td><td>${x.ex.filter(e => e.a.topic !== 'final').length ? `${x.ex.filter(e => e.a.topic !== 'final').length} · лучший ${b.a.score}` : '—'}</td><td>${f ? `<span class="fz-best g${f.a.grade}">${f.a.score} · «${f.a.grade}»</span>` : '—'}</td>
        <td title="${esc(x.tk.map(t => `${t.x.title}: «${t.final}»`).join('\n'))}">${x.tk.length ? `${x.tk.length} · ср. ${(x.tk.reduce((s, t) => s + t.final, 0) / x.tk.length).toFixed(1).replace('.', ',')}` : '—'}</td>
        <td><input class="tj-note" data-k="${esc(x.k)}" value="${esc(notes[x.k] || '')}" placeholder="заметка…" autocomplete="off"></td></tr>`; }).join('')}</table>`
      : '<p class="mute center" style="padding:30px">Журнал пуст: загрузите файлы работ и экзаменов.</p>'}</section>
    <p class="mute small mt">${ic('check')} — работа защищена; сокращение — этап, на котором остановился ${who('n')}; «!» — файл изменён после сохранения; красная рамка — срок сдачи прошёл.</p>`;
}
document.addEventListener('change', e => { const t = e.target; if (!t.classList || !t.classList.contains('tj-note')) return; const n = store.get(TNKEY, {}); n[t.dataset.k] = t.value.trim(); if (!n[t.dataset.k]) delete n[t.dataset.k]; store.set(TNKEY, n); toast('Комментарий сохранён'); });
function tCsvJournal() {
  const q = v => { const s = String(v ?? ''); return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }, notes = store.get(TNKEY, {});
  const rows = TJG ? tJournal().filter(x => x.group === TJG) : tJournal();
  const head = ['ФИО', grpW('n', 1), ...labNums().map(n => `ЛР ${n}`), 'Входной контроль', 'Экзаменов по темам', 'Лучший балл по темам', 'Итоговый экзамен', 'Задач решено', 'Средняя оценка за задачи', 'Комментарий'];
  const lines = rows.map(x => { const t = x.ex.filter(e => e.a.topic !== 'final'), f = x.ex.filter(e => e.a.topic === 'final').sort((a, b) => b.a.score - a.a.score)[0];
    return [x.fio, x.group, ...labNums().map(n => x.labs[n] ? (x.labs[n].done ? 'защищена' : x.labs[n].stage) + (x.labs[n].auth ? '' : x.labs[n].old ? ' (подпись до 2.23)' : ' (ИЗМЕНЁН)') : ''), x.entry ? `${x.entry.a.score} («${x.entry.a.grade}»)` : '', t.length, t.length ? Math.max(...t.map(e => e.a.score)) : '', f ? `${f.a.score} («${f.a.grade}»)` : '', x.tk.length, x.tk.length ? (x.tk.reduce((s, t) => s + t.final, 0) / x.tk.length).toFixed(1).replace('.', ',') : '', notes[x.k] || ''].map(q).join(';'); });
  return '﻿' + [head.map(q).join(';'), ...lines].join('\r\n');
}
/* «Учебное заведение» (TODO п. 117): тип и название - как называть обучающихся, шапка меню, титульные листы УМК */
function vTeacherOrg() {
  const P = orgP(), o = store.get(ORG_KEY, null) || {}, K = ORG_KINDS[P.kind];
  const fld = (k, t, ph) => `<label class="field">${t}<input class="inp" data-org="${k}" value="${esc(o[k] || '')}" placeholder="${esc(K[k] || ph)}" autocomplete="off"></label>`;
  const row = (t, v) => `<div class="org-r"><span>${t}</span><b>${v}</b></div>`;
  ui.main.innerHTML = `<div class="head"><div><h1>Обзор</h1><p class="mute">Тип и название учебного заведения: как программа называет обучающихся, что пишет в шапке меню и на титульных листах УМК.</p></div></div>
    <div class="fz-pgrid"><section class="fz-tile"><h2>${ic('school')} Учебное заведение</h2>
      <div class="fz-seg org-k">${Object.entries(ORG_KINDS).map(([k, x]) => `<button class="${P.kind === k ? 'on' : ''}" data-t="org-kind" data-v="${k}">${x.t}</button>`).join('')}</div>
      <div class="org-f mt">${fld('short', 'Краткое название (шапка меню)', 'Например: Лицей № 1')}${fld('school', 'Полное название (титульные листы)', 'Полное название')}${fld('dept', 'Кафедра или методобъединение', 'Не указано')}${fld('city', 'Город', 'Не указан')}<div class="org-w">${fld('min', 'Ведомство', 'Не указано')}</div></div>
      <label class="mt" style="display:flex; gap:8px; align-items:center; cursor:pointer"><input type="checkbox" data-t="org-navy" ${orgNavy() ? 'checked' : ''}> Морская тема: звания ВМФ, «Флот класса», морские примеры</label>
      <p class="mute small mt">Пустое поле - значение для выбранного типа (показано серым). Всё сохраняется само.</p></section>
    <section class="fz-tile"><h2>${ic('eye')} Как будет в программе</h2>
      ${row('Обучающиеся', `${who('np')} · нет ${who('gp')} · ${who('dp')}`)}${row('Учебная группа', grpW('n'))}${row('Заведение', `сеть ${orgW('g')} · чат ${depW('g')}`)}${row('Меню кабинета', `«Работы ${who('gp')}», «${who('np', 1)}»`)}${row('Шапка меню', `Физпрактикум · ${esc(orgShort())}`)}
      <p class="mute small mt">${o.from ? `Профиль получен по сети ${orgW('g')} от преподавателя ${esc(o.from)}. ` : ''}Профиль сам уходит на компьютеры класса по сети ${orgW('g')}: программа и Помощник называют обучающихся так, как выбрано здесь. Без сети - сохраните файл профиля и откройте его на каждом компьютере кнопкой «Открыть файл работы».</p>
      <label class="field mt" title="Положите в эту папку файл обновления .fzp - каждый компьютер ${orgW('g')} при запуске поставит его сам, без интернета">Папка обновлений (общая, в сети ${orgW('g')})<input class="inp" data-org="upd" value="${esc(o.upd || '')}" placeholder="Не указана - обновления из папки класса" autocomplete="off"></label>
      <button class="btn line mt" data-t="org-file">${ic('download')} Сохранить файл профиля</button></section></div>`;
}
document.addEventListener('change', e => { const i = e.target.closest && e.target.closest('[data-org]'); if (!i) return; orgSet(i.dataset.org, i.value.trim()); render(); });

function vTeacherFiles() {
  const by = labNums().map(n => [n, tLabRows(n).length]).filter(x => x[1]), ne = tLabRows('exam').length;
  ui.main.innerHTML = `<div class="head"><div><h1>Файлы и папка</h1><p class="mute">Загрузка файлов ${who('gp')}, общая папка класса, демонстрация работы.</p></div><div class="sp"></div>
      ${TROWS.length ? `<button class="btn line" data-t="clear">${ic('trash-2')} Очистить список</button>` : ''}<button class="btn" data-t="add">${ic('plus')} Добавить файлы</button></div>
    <div class="drop" data-t="add">${ic('file-text')} Перетащите сюда файлы <b>.lw3</b>, которые сохранили ${who('np')}, или нажмите, чтобы выбрать.</div>
    ${folderCard()}
    <div class="fz-pgrid fz-pg3 mt"><section class="fz-tile"><h2>${ic('layers')} Загружено</h2>${TROWS.length ? `<div class="th-files">${by.map(([n, k]) => `<button data-t="tlab" data-v="${n}"><b>${k}</b><span>ЛР ${n}</span></button>`).join('')}${ne ? `<button data-t="tlab" data-v="exam"><b>${ne}</b><span>экзаменов</span></button>` : ''}${tLabRows('task').length ? `<button data-t="tlab" data-v="task"><b>${tLabRows('task').length}</b><span>решений задач</span></button>` : ''}</div>` : '<p>Файлов пока нет.</p>'}
        <p>Файлы хранятся только на этом компьютере, пока вы не очистите список. Повторный файл того же ${who('g')} заменяет прежний.</p></section>
      ${typeof fzBackupTile === 'function' ? fzBackupTile() : ''}<section class="fz-tile"><h2>${ic('graduation-cap')} Демонстрация</h2><p>Программа сама выполняет ЛР 3 и показывает сводку и отчёт. В список группы это не попадает: удобно показать ${who('dp')}, как оформляется работа.</p><button class="btn line" data-t="demo">${ic('play')} Демо-прохождение ЛР 3</button></section></div>`;
}

/* «Работы курсантов» открываются на ЛР, которая идёт сейчас по плану занятий (последняя ЛР до текущей недели), иначе - на ЛР 1 */
function tCurLab() {
  try { const p = typeof plLocal === 'function' && plLocal(); if (p) { const i = plNow(p).i; let n = 0;
    p.weeks.slice(0, i + 1).forEach(w => (w.items || []).forEach(x => { if (x.k === 'lab' && labNums().includes(+x.v)) n = +x.v; }));
    if (!n) { const f = p.weeks.flatMap(w => w.items || []).find(x => x.k === 'lab'); n = f ? +f.v : 0; }
    if (n) return n; } } catch (e) {}
  return labNums()[0] || 1;
}
/* как проходит работа: цель, схема, ход работы и вопросы - показать курсантам на проекторе (для ЛР 3 - ещё и автоматическое прохождение) */
function tLabPreview(n) {
  const L = LABS[n]; if (!L) return;
  let sch = ''; try { sch = L.scheme ? L.scheme() : ''; } catch (e) {}
  const li = a => (a || []).map(x => `<li>${typeof x === 'string' ? esc(x) : esc(x.q || x.t || '')}</li>`).join('');
  modal(`${ic('graduation-cap')} ЛР № ${n}. ${esc(labTitle(n))}`, `<p><b>Цель работы.</b> ${esc(L.aim || '')}</p>
    <p class="mute small">Этапы: ${(L.steps || []).map(x => esc(Array.isArray(x) ? x[1] || x[0] : x.t || x)).join(' → ')}</p>
    ${sch ? `<div class="tlp-sch">${sch}</div>` : ''}
    <h2 class="mt">${ic('clipboard-list')} Ход работы</h2><ol class="tlp-ol">${li(L.hod)}</ol>
    ${L.cq && L.cq.length ? `<h2 class="mt">${ic('circle-help')} Контрольные вопросы</h2><ol class="tlp-ol">${li(L.cq.slice(0, 8))}</ol>` : ''}`,
    `${n === 3 ? `<button class="btn" data-t="demo">${ic('play')} Демо-прохождение ЛР 3</button>` : ''}<button class="btn line" data-t="print">${ic('printer')} Печать</button>`);
  $('#printroot').innerHTML = $('#modal .mb') ? $('#modal .mb').innerHTML : '';
}
