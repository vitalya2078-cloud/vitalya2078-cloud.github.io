/* =====================================================================
   «Физпрактикум»: учёба и класс.
   Курсанту — разбор ошибок со ссылкой на нужный раздел конспекта, работа над ошибками по всем темам
   (ошибки самопроверки и экзаменов), подготовка к защите по контрольным вопросам работы.
   Преподавателю — сроки сдачи работ, сводка по классу одним экраном, весь журнал в Excel (.xlsx, лист на работу).
   ===================================================================== */

/* ---------- раздел конспекта к вопросу: совпадение основ слов вопроса и ответа с текстом разделов ---------- */
const ST_STOP = new Set('какой какая какое какие каком какую чему чего равен равна равно если этого этой этом того тела тело будет может между которые который которая через когда значение величина величины формула формулы определяется называется называют относится выражение указанных утверждений утверждение верно неверно правильно ответ вариант является должна должен будут также более менее раза разу всех всего одного одной дано найти'.split(' '));
const stStems = t => (String(t).toLowerCase().replace(/ё/g, 'е').match(/[а-яa-z]{4,}/g) || []).filter(w => !ST_STOP.has(w)).map(w => w.slice(0, Math.max(4, Math.min(6, w.length - 2))));
const ST_IDX = {};
function stIndex(noteId) {
  if (ST_IDX[noteId]) return ST_IDX[noteId];
  const x = NOTES && NOTES.byId && NOTES.byId[noteId]; if (!x || !x.idx) return null;
  const secs = x.idx.map(s => ({ s: s.s, h: s.h, w: new Set(stStems(s.t)), hw: new Set(stStems(s.h)) })), df = {};
  secs.forEach(s => s.w.forEach(w => { df[w] = (df[w] || 0) + 1; }));
  return (ST_IDX[noteId] = { secs, df, n: secs.length });
}
function stFind(noteId, text) {
  const I = stIndex(noteId); if (!I || !I.n) return null; const q = [...new Set(stStems(text))]; let best = null, bs = 0;
  I.secs.forEach(s => { let sc = 0; q.forEach(w => { const idf = Math.log(1 + I.n / (I.df[w] || I.n)); if (s.w.has(w)) sc += idf; if (s.hw.has(w)) sc += 2 * idf; }); if (sc > bs) { bs = sc; best = s; } });
  return best && bs > 0.5 ? { note: noteId, s: best.s, h: best.h } : { note: noteId, s: '', h: NOTES.byId[noteId].title };
}
const stNoteOf = q => { const m = /^D(\d+)\./.exec(q.id); return m ? 'l' + m[1] : 't' + String(q.id).split('.')[0]; };
function stNoteBtn(q) {
  if (!NOTES || NOTES.err || !q) return ''; const f = stFind(stNoteOf(q), q.t + ' ' + q.a); if (!f) return '';
  return `<button class="btn ghost fz-tonote" data-fz="tonote" data-v="${f.note}" data-s="${f.s}">${ic('book-open')} Повторить в конспекте: ${esc(f.h)}</button>`;
}

/* ---------- работа над ошибками и подготовка к защите ---------- */
const stWrongIds = () => { if (!BANK) return []; const T = tsLoad(); return Object.keys(T.self).filter(id => T.self[id] === 0 && /^\d/.test(id) && BANK.byId[id] && !BANK.byId[id].broken); };
const stLabQ = n => (typeof qFull === 'function' ? qFull(n, 'cq') : LABS[n].cq) || [];
// пул вопросов для самопроверки: тема 1…9, 'all' — ошибки по всем темам, 'labN' — контрольные вопросы ЛР N
function studyPool(topic) {
  if (topic === 'all') return stWrongIds();
  const m = /^lab(\d+)$/.exec(String(topic)); if (!m) return null; const n = +m[1];
  return stLabQ(n).map(([t, a, x], i) => { const id = `D${n}.${i + 1}`; BANK.byId[id] = { id, t, a, x, p: [], time: 5, e: null }; return id; });
}
const studyTopicName = t => t === 'all' ? 'Работа над ошибками: все темы' : /^lab\d+$/.test(String(t)) ? `Подготовка к защите ЛР ${String(t).slice(3)}` : null;
function studyBlock() {
  const w = stWrongIds().length, byT = {}; stWrongIds().forEach(id => { const t = id.split('.')[0]; byT[t] = (byT[t] || 0) + 1; });
  return `<div class="fz-study"><section class="fz-stc"><h3>${ic('rotate-ccw')} Работа над ошибками</h3>
      <p>${w ? `Вопросы, на которые Вы ответили неверно на самопроверке или экзамене: ${nPl(w, 'вопрос', 'вопроса', 'вопросов')}${Object.keys(byT).length > 1 ? ' — ' + Object.keys(byT).sort((a, b) => a - b).map(t => `тема ${t}: ${byT[t]}`).join(', ') : ''}. Ответили верно — вопрос уходит из списка.` : 'Ошибок пока нет. Здесь соберутся вопросы, на которые Вы ответили неверно — на самопроверке и на экзаменах.'}</p>
      <button class="btn" data-fz="selfall" ${w ? '' : 'disabled'}>${ic('rotate-ccw')} Повторить ошибки${w ? ` (${w})` : ''}</button></section>
    <section class="fz-stc"><h3>${ic('shield-check')} Подготовка к защите</h3><p>10 случайных контрольных вопросов работы с разбором — как на защите, но без последствий. На самой защите вопросы будут другими.</p>
      <div class="fz-stl">${labNums().map(n => `<button class="btn line" data-fz="selfd" data-v="${n}" title="${esc(labTitle(n))}">ЛР ${n}</button>`).join('')}</div></section></div>`;
}
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-fz="tonote"],[data-fz="selfall"],[data-fz="selfd"]'); if (!b) return; const d = b.dataset;
  if (d.fz === 'tonote') { if (TQ && TQ.kind === 'exam' && !TQ.done) return; clearInterval(tTimer.h); TQ = null; openNote(d.v, d.s || ''); }
  else if (d.fz === 'selfall') tStart('self', 'all', true);
  else tStart('self', 'lab' + d.v);
});

/* ---------- преподавателю: сроки сдачи ---------- */
const TDKEY = 'lw3d-tdue';
const tDue = n => (store.get(TDKEY, {}) || {})[n] || '';
const tDueEnd = n => { const d = tDue(n); return d ? new Date(d + 'T23:59:59').getTime() : 0; };
const tDueTxt = n => { const d = tDue(n); return d ? d.split('-').reverse().join('.') : ''; };
// работа сдана с опозданием или не сдана к сроку
function tLate(n, done, saved) { const end = tDueEnd(n); if (!end) return false; return done ? (saved ? new Date(saved).getTime() > end : false) : Date.now() > end; }
const tDueInput = n => `<label class="tdue" title="После этой даты несданные работы подсвечиваются в журнале и сводке">${ic('calendar')} Срок сдачи <input type="date" data-tdue="${n}" value="${tDue(n)}"></label>`;
document.addEventListener('change', e => { const t = e.target; if (!t.dataset || !t.dataset.tdue) return; const D = store.get(TDKEY, {}) || {}; if (t.value) D[t.dataset.tdue] = t.value; else delete D[t.dataset.tdue]; store.set(TDKEY, D); toast(t.value ? `Срок ЛР ${t.dataset.tdue}: ${tDueTxt(t.dataset.tdue)}` : 'Срок убран'); render(); });

/* ---------- преподавателю: сводка по классу ---------- */
function tSummaryData(rows) {
  const exp = labNums().filter(n => tDue(n) || rows.some(x => x.labs[n]));   // работы, которые класс сдаёт: есть срок или хоть один файл
  const miss = rows.map(x => ({ x, list: exp.filter(n => !(x.labs[n] && x.labs[n].done)).map(n => ({ n, late: tLate(n, false), stage: x.labs[n] ? x.labs[n].stage : '' })) })).filter(m => m.list.length);
  const items = rows.flatMap(x => x.ex.flatMap(e => e.auth ? (e.a.items || []) : []));
  const byQ = {}, byT = {};
  items.forEach(it => { const q = byQ[it.id] || (byQ[it.id] = { id: it.id, n: 0, bad: 0 }); q.n++; if (!it.ok) q.bad++; const t = String(it.id).split('.')[0], z = byT[t] || (byT[t] = { t, n: 0, ok: 0 }); z.n++; if (it.ok) z.ok++; });
  const hard = Object.values(byQ).filter(q => q.n >= 2 && q.bad).sort((a, b) => b.bad / b.n - a.bad / a.n || b.n - a.n).slice(0, 8);
  const topics = Object.values(byT).sort((a, b) => a.ok / a.n - b.ok / b.n);
  const late = rows.reduce((s, x) => s + labNums().filter(n => x.labs[n] ? tLate(n, x.labs[n].done, x.labs[n].saved) : tLate(n, false)).length, 0);
  return { exp, miss, hard, topics, late, nItems: items.length };
}
function vTeacherSummary() {
  const all = tJournal(), groups = [...new Set(all.map(x => x.group).filter(Boolean))], rows = TJG ? all.filter(x => x.group === TJG) : all, D = tSummaryData(rows);
  const done = rows.reduce((s, x) => s + Object.values(x.labs).filter(l => l.done).length, 0);
  const tName = t => BANK && BANK.topics[t - 1] ? `Тема ${t}. ${BANK.topics[t - 1].title}` : `Тема ${t}`;
  ui.main.innerHTML = `<div class="head"><div><h1>Сводка по классу</h1><p class="mute">Кто какие работы не сдал, слабые темы и трудные вопросы — по загруженным файлам работ и экзаменов.</p></div><div class="sp"></div>
      ${rows.length ? `<button class="btn line" data-t="xlsx">${ic('grid-3x3')} Всё в Excel (.xlsx)</button>` : ''}</div>
    ${groups.length > 1 ? `<div class="ttabs mb"><button data-t="jgroup" data-v="" class="${TJG ? '' : 'on'}">Все классы</button>${groups.map(g => `<button data-t="jgroup" data-v="${esc(g)}" class="${TJG === g ? 'on' : ''}">${esc(g)}</button>`).join('')}</div>` : ''}
    ${rows.length ? `<div class="fz-pstats"><div class="fz-pst">${ic('users')}<b>${rows.length}</b><span>курсантов</span></div><div class="fz-pst">${ic('flask-conical')}<b>${done}</b><span>работ защищено</span></div>
      <div class="fz-pst">${ic('circle-x')}<b style="color:${D.miss.length ? 'var(--bad)' : 'var(--ok)'}">${D.miss.length}</b><span>${D.miss.length ? 'курсантов с долгами' : 'долгов нет'}</span></div><div class="fz-pst">${ic('calendar')}<b style="color:${D.late ? 'var(--bad)' : 'var(--ok)'}">${D.late}</b><span>${D.late ? 'просрочено работ' : 'просрочек нет'}</span></div></div>
    <div class="fz-pgrid mt"><section class="fz-tile"><h2>${ic('clipboard-list')} Не сдали</h2>${D.exp.length ? '' : '<p>Работы класса появятся, когда будут загружены файлы или задан срок сдачи.</p>'}
        ${D.miss.length ? D.miss.map(m => `<div class="tsm-row">${ava(m.x.fio)}<span><b>${esc(m.x.fio)}</b><small>${esc(m.x.group)}</small></span><span class="tsm-ch">${m.list.map(l => `<i class="${l.late ? 'late' : ''}" title="${l.stage ? 'остановился: ' + esc(l.stage) : 'файла нет'}${l.late ? ' · срок ' + tDueTxt(l.n) + ' прошёл' : ''}">ЛР ${l.n}</i>`).join('')}</span></div>`).join('') : D.exp.length ? '<p>Все курсанты сдали работы класса.</p>' : ''}
        <p class="mute small">Работы класса: ${D.exp.length ? D.exp.map(n => `ЛР ${n}${tDue(n) ? ` (до ${tDueTxt(n)})` : ''}`).join(', ') : '—'}. Красным — срок прошёл.</p></section>
      <section class="fz-tile"><h2>${ic('target')} Слабые темы</h2>${D.topics.length ? D.topics.map(z => { const p = Math.round(z.ok / z.n * 100); return `<div class="tsm-bar"><span>${esc(tName(z.t))}</span><b class="${p < 60 ? 'bad' : p < 75 ? 'warn' : 'ok'}">${p} %</b><span class="fz-bar"><i style="width:${p}%"></i></span><small>${nPl(z.n, 'ответ', 'ответа', 'ответов')} на экзаменах</small></div>`; }).join('') : '<p>Нет загруженных экзаменов: слабые темы видны по ответам на экзаменах.</p>'}</section></div>
    ${D.hard.length ? `<p class="fz-h">Трудные вопросы экзаменов</p><section class="card" style="padding:0; overflow:hidden"><table class="tt"><tr><th>Вопрос</th><th>Текст</th><th>Ошиблись</th></tr>${D.hard.map(q => { const b = BANK && BANK.byId[q.id];
      return `<tr><td>№ ${esc(q.id)}</td><td>${b ? esc(b.t.slice(0, 140)) + (b.t.length > 140 ? '…' : '') : ''}</td><td class="n"><b>${q.bad} из ${q.n}</b> (${Math.round(q.bad / q.n * 100)} %)</td></tr>`; }).join('')}</table></section>
      <p class="mute small mt">Стоит разобрать на занятии: эти вопросы чаще всего решают неверно.</p>` : ''}`
    : '<p class="mute center" style="padding:30px">Загрузите файлы работ и экзаменов — здесь появится сводка по классу.</p>'}`;
}

/* ---------- весь журнал в Excel: .xlsx, листы — журнал, каждая работа, экзамены, задачи ---------- */
const ST_CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const stCrc = b => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = ST_CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
// zip без сжатия (stored): Excel открывает такие файлы
function stZip(files) {
  const enc = new TextEncoder(), parts = [], cen = []; let off = 0;
  const u16 = v => [v & 255, (v >>> 8) & 255], u32 = v => [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255];
  files.forEach(([name, text]) => {
    const nb = enc.encode(name), data = enc.encode(text), crc = stCrc(data);
    const loc = [0x50, 0x4b, 3, 4, ...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0x21), ...u32(crc), ...u32(data.length), ...u32(data.length), ...u16(nb.length), ...u16(0)];
    parts.push(new Uint8Array(loc), nb, data);
    cen.push(new Uint8Array([0x50, 0x4b, 1, 2, ...u16(20), ...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0x21), ...u32(crc), ...u32(data.length), ...u32(data.length), ...u16(nb.length), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(off)]), nb);
    off += loc.length + nb.length + data.length;
  });
  const csz = cen.reduce((s, x) => s + x.length, 0), end = new Uint8Array([0x50, 0x4b, 5, 6, ...u16(0), ...u16(0), ...u16(files.length), ...u16(files.length), ...u32(csz), ...u32(off), ...u16(0)]);
  const all = [...parts, ...cen, end], out = new Uint8Array(all.reduce((s, x) => s + x.length, 0)); let p = 0; all.forEach(x => { out.set(x, p); p += x.length; }); return out;
}
const stX = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
const stCol = i => { let s = ''; i++; while (i) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };
function stSheet(rows) {
  const w = []; rows.forEach(r => r.forEach((v, i) => { w[i] = Math.min(60, Math.max(w[i] || 8, String(v ?? '').length + 2)); }));
  const cell = (v, r, c) => { const ref = stCol(c) + (r + 1), st = r === 0 ? ' s="1"' : '';
    if (r > 0 && typeof v === 'string' && /^-?\d{1,12}([.,]\d+)?$/.test(v.trim()) && !/^0\d/.test(v.trim())) return `<c r="${ref}"${st}><v>${v.trim().replace(',', '.')}</v></c>`;
    if (typeof v === 'number' && isFinite(v)) return `<c r="${ref}"${st}><v>${v}</v></c>`;
    return v === '' || v == null ? '' : `<c r="${ref}" t="inlineStr"${st}><is><t xml:space="preserve">${stX(v)}</t></is></c>`; };
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>`
    + `<cols>${w.map((x, i) => `<col min="${i + 1}" max="${i + 1}" width="${x}" customWidth="1"/>`).join('')}</cols><sheetData>${rows.map((r, i) => `<row r="${i + 1}">${r.map((v, c) => cell(v, i, c)).join('')}</row>`).join('')}</sheetData></worksheet>`;
}
function stXlsx(sheets) {
  const name = (n, i) => (String(n).replace(/[\[\]:*?\/\\]/g, ' ').slice(0, 31) || 'Лист ' + (i + 1));
  const files = [
    ['[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`],
    ['_rels/.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheets.map((s, i) => `<sheet name="${stX(name(s[0], i))}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`],
    ...sheets.map((s, i) => [`xl/worksheets/sheet${i + 1}.xml`, stSheet(s[1])]),
  ];
  return stZip(files);
}
// CSV программы → строки таблицы (те же столбцы, что и в выгрузке по одной работе)
function stCsvRows(csv) {
  const s = String(csv).replace(/^﻿/, ''), rows = []; let row = [], cur = '', q = false;
  for (let i = 0; i < s.length; i++) { const ch = s[i];
    if (q) { if (ch === '"') { if (s[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; continue; }
    if (ch === '"') q = true; else if (ch === ';') { row.push(cur); cur = ''; } else if (ch === '\n') { row.push(cur.replace(/\r$/, '')); rows.push(row); row = []; cur = ''; } else cur += ch; }
  row.push(cur.replace(/\r$/, '')); if (row.length > 1 || row[0]) rows.push(row); return rows;
}
function tXlsxSheets() {
  const keep = TVIEW, sh = [['Журнал', stCsvRows(tCsvJournal())]];
  try {
    const sum = tSummaryData(TJG ? tJournal().filter(x => x.group === TJG) : tJournal());
    sh.push(['Не сдали', [['ФИО', 'Класс', 'Не сдано', 'Просрочено'], ...sum.miss.map(m => [m.x.fio, m.x.group, m.list.map(l => 'ЛР ' + l.n).join(', '), m.list.filter(l => l.late).map(l => 'ЛР ' + l.n).join(', ')])]]);
    labNums().forEach(n => { const rs = tLabRows(n); if (!rs.length) return; TVIEW = rs; sh.push([`ЛР ${n}`, stCsvRows(n === 3 ? tCsv() : tCsvLab())]); });
    if (tLabRows('exam').length) { TVIEW = tLabRows('exam'); sh.push(['Экзамены', stCsvRows(tCsvExam())]); }
    if (tLabRows('task').length && typeof tCsvTask === 'function') { TVIEW = tLabRows('task'); sh.push(['Задачи', stCsvRows(tCsvTask())]); }
  } finally { TVIEW = keep; }
  return sh;
}
let ST_FEAT = null;
async function stCanBin() { if (!IS_TAURI) return true; if (!ST_FEAT) { try { ST_FEAT = ((await tauri('app_info')) || {}).features || []; } catch (e) { ST_FEAT = []; } } return ST_FEAT.includes('b64'); }
async function tSaveXlsx() {
  const name = `Журнал_все_работы_${new Date().toLocaleDateString('ru-RU').replace(/\./g, '-')}.xlsx`;
  if (!(await stCanBin())) { toast('Эта версия программы сохраняет журнал только в CSV — сохраняю CSV.'); return saveFile(name.replace(/xlsx$/, 'csv'), tCsvJournal(), 'csv', 'Таблица для Excel'); }
  const bin = stXlsx(tXlsxSheets());
  if (IS_TAURI) {
    let b = ''; for (let i = 0; i < bin.length; i += 0x8000) b += String.fromCharCode.apply(null, bin.subarray(i, i + 0x8000));
    try { const p = await window.__TAURI__.core.invoke('save_file', { name, contents: btoa(b), b64: true, ext: 'xlsx', label: 'Книга Excel' }); if (p) toast(`${ic('circle-check')} Сохранено: ${esc(p)}`); } catch (e) { toast('Не удалось сохранить файл: ' + esc(String(e)), 'bad'); }
    return;
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([bin], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })); a.download = name;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); toast(`${ic('circle-check')} Файл «${esc(name)}» сохранён в загрузки`);
}
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-t="xlsx"]'); if (!b || SCREEN !== 'teacher') return; tSaveXlsx(); });
