/* =====================================================================
   «Физпрактикум» · кабинет преподавателя: конструктор задач.
   Преподаватель составляет задачу (тема, условие, величины, формулы ответа, подсказки, эталонное решение),
   программа проверяет её на случайном варианте: эталонное решение должно получать «5».
   Задачи хранятся на этом компьютере (lw3d-tbank) и передаются курсантам файлом задач (.lw3, с подписью).
   Описание задачи — JSON без кода; в задачу сборника его превращает tkHydrate (tasks.js).
   ===================================================================== */
const TBKEY = 'lw3d-tbank';
let TBE = null;              // редактируемая задача (копия описания) или null — список
let TBCHK = null;            // результат проверки задачи
let TBSEL = new Set();       // выбранные для файла задачи
const tbDefs = () => store.get(TBKEY, []);
const tbSave = A => store.set(TBKEY, A);
const TB_ROLES = [['given', 'Дано (случайное)'], ['const', 'Справочная'], ['find', 'Найти'], ['aux', 'Промежуточная']];
const tbNewRow = role => ({ s: '', n: '', role, a: '', b: '', st: '', f: '', u: '' });
const tbNew = () => ({ id: 'u' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), topic: 1, sec: '', title: '', text: '',
  q: [tbNewRow('given'), tbNewRow('find')], hints: ['', '', ''], sol: [''] });

/* проверка задачи: разбор, случайный вариант, эталонное решение → «5» */
function tbCheck(def) {
  const errs = [], warns = [];
  if (!String(def.title || '').trim()) errs.push('Нет названия задачи.');
  if (!String(def.text || '').trim()) errs.push('Нет условия задачи.');
  const rows = def.q.filter(r => tkSymList(r).length);
  if (!rows.some(r => r.role === 'given')) errs.push('Нет ни одной величины «Дано».');
  if (!rows.some(r => r.role === 'find')) errs.push('Нет ни одной искомой величины («Найти»).');
  if (def.q.some(r => !tkSymList(r).length && (r.n || r.a || r.f || r.u))) warns.push('Строки величин без обозначения не учитываются.');
  let T; try { T = tkHydrate(JSON.parse(JSON.stringify(def))); } catch (e) { errs.push(e.message); }
  if (errs.length) return { errs, warns };
  rows.filter(r => r.role === 'given' || r.role === 'const').forEach(r => { const s = tkSymList(r)[0], n = tkNormSym(s);
    if (!new RegExp('\\{\\s*(' + tkSymList(r).map(x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')\\s*\\}').test(def.text) && r.role === 'given') warns.push(`Величина ${s} не вставлена в условие (напишите {${s}} в тексте).`); void n; });
  if (!T.sol.length) warns.push('Нет эталонного решения — ' + who('n') + ' не увидит его после сдачи, проверка формул по нему не выполнена.');
  if (T.hints.length < 3) warns.push('Подсказок меньше трёх.');
  const out = [];
  for (let s = 0; s < 3; s++) {
    const V = tkVariant(T, 'check|' + T.id + '|' + s);
    const bad = Object.values(V.Q).filter(d => !Number.isFinite(d.si)); if (bad.length) { errs.push(`Вариант ${s + 1}: не получилось вычислить ${bad.map(d => d.s[0]).join(', ')} (деление на ноль, корень из отрицательного?)`); break; }
    const w = tbPerfect(V);
    const M = tkCheck(V, w, true), G = tkGrade(M, w);
    out.push({ V, w, M, G });
    if (s === 0) {
      M.LV.forEach(x => { if (x.st === 'bad') errs.push(`Эталонное решение, строка ${x.i + 1} «${T.sol[x.i]}»: ${x.m || 'не сходится с ответом'}`); else if (x.st === 'warn') warns.push(`Эталонное решение, строка ${x.i + 1}: ${x.m || 'не проверяется'}`); });
      M.GV.rows.filter(x => x.st && x.st !== 'ok').forEach(x => errs.push(`Дано: ${x.m}`));
      Object.entries(M.AV || {}).filter(([, x]) => x.st !== 'ok').forEach(([, x]) => errs.push(`Ответ: ${x.m}`));
      const dim = Object.values(V.Q).filter(d => d.role === 'find' && !(unTry(d.u) || {}).none && !Number.isFinite(d.si)); void dim;
    }
  }
  return { errs, warns, T, out };
}
/* «идеальное» решение варианта: всё как в задаче, ответы — в единицах задачи */
function tbPerfect(V) {
  const num = v => { if (v === 0) return '0'; const e = Math.floor(Math.log10(Math.abs(v))); if (e >= -2 && e < 6) return String(+v.toPrecision(6)).replace('.', ','); return String(+(v / Math.pow(10, e)).toPrecision(6)).replace('.', ',') + '·10^' + e; };
  const w = { id: V.T.id, att: 1, seed: 'x', given: [], find: [], lines: V.T.sol.slice(), ans: {}, hints: 0, checks: 0 };
  for (const d of Object.values(V.Q)) {
    const U = unTry(d.u) || { f: 1 }, si = unIsSI(U) || U.none;
    if (d.role === 'given' || d.role === 'const' || d.role === 'fixed') w.given.push({ s: d.s[0], v: num(d.v), u: d.u, sv: si ? '' : num(d.si), su: si ? '' : tbSIUnit(U) });
    if (d.role === 'find') { w.find.push(d.s[0]); w.ans[tkNormSym(d.s[0])] = { v: num((d.si - (U.off || 0)) / U.f), u: d.u }; }
  }
  return w;
}
/* единица СИ с той же размерностью: м, кг, с, К, моль, А */
function tbSIUnit(U) {
  if (U.off) return 'К'; if (U.d.every(x => !x)) return '';
  const names = ['м', 'кг', 'с', 'К', 'моль', 'А'], sup = n => String(n).replace('-', '⁻').replace(/\d/g, c => '⁰¹²³⁴⁵⁶⁷⁸⁹'[c]);
  return U.d.map((x, j) => x ? names[j] + (x !== 1 ? sup(x) : '') : '').filter(Boolean).join('·');
}

/* ---------- экраны ---------- */
function vTeacherTBank() {
  if (TBE) return tbEditor();
  const A = tbDefs();
  ui.main.innerHTML = `<div class="head"><div><h1>Конструктор задач</h1><p class="mute">Составьте свои задачи по темам курса. ${who('np', 1)} получают их файлом: «Сохранить файл задач» → передайте файл → у ${who('g')} «Практические занятия» → «Загрузить задачи преподавателя».</p></div><div class="sp"></div>
      <button class="btn line" data-t="tb-load">${ic('upload')} Открыть файл задач</button>
      <button class="btn line" data-t="tb-export" ${A.length ? '' : 'disabled'}>${ic('download')} Сохранить файл задач${TBSEL.size ? ` (${TBSEL.size})` : ''}</button>
      <button class="btn" data-t="tb-new">${ic('plus')} Новая задача</button></div>
    ${A.length ? tkTopicsEd().map(tp => { const list = A.filter(d => +d.topic === tp.id); if (!list.length) return '';
      return `<section class="card mt tb-topic"><h2><span class="tk-tn">${tp.id}</span>${esc(tp.t)} <small class="mute">· ${list.length}</small></h2>
        ${list.map(d => { let ok = true; try { tkHydrate(JSON.parse(JSON.stringify(d))); } catch (e) { ok = false; }
          return `<div class="tb-row"><label class="tb-sel"><input type="checkbox" data-tbsel="${esc(d.id)}" ${TBSEL.has(d.id) ? 'checked' : ''}></label><b>${esc(d.title || 'Без названия')}</b>${ok ? '' : ` <span class="pill bad">${ic('circle-x')} с ошибками</span>`}<span class="mute small">${esc(String(d.text || '').slice(0, 90))}${String(d.text || '').length > 90 ? '…' : ''}</span><span class="sp"></span>
            <button class="btn ghost" data-t="tb-edit" data-v="${esc(d.id)}">${ic('pencil')} Изменить</button><button class="btn ghost" data-t="tb-dup" data-v="${esc(d.id)}" title="Копия">${ic('copy')}</button><button class="btn ghost" data-t="tb-del" data-v="${esc(d.id)}" title="Удалить">${ic('trash-2')}</button></div>`; }).join('')}</section>`; }).join('')
      + `<p class="mute small mt">Отметьте задачи галочками, чтобы сохранить в файл только их; без отметок в файл попадут все задачи (${A.length}).</p>`
    : `<section class="card mt center" style="padding:36px"><p>${ic('square-function')}</p><p>Своих задач пока нет.</p><p class="mute">Нажмите «Новая задача». Встроенный сборник (${nPl(TK_BANK.length, 'задача', 'задачи', 'задач')} по 9 темам) у ${who('gp')} уже есть.</p></section>`}`;
}
function tbEditor() {
  const E = TBE, C = TBCHK;
  const inp = (f, v, ph = '', cls = '') => `<input class="${cls}" data-tbf="${f}" value="${esc(v == null ? '' : v)}" placeholder="${esc(ph)}" autocomplete="off" spellcheck="false">`;
  const rows = E.q.map((r, i) => { const calc = r.role === 'find' || r.role === 'aux';
    return `<tr><td>${inp(`q.${i}.s`, r.s, 'h, H', 'tb-sym')}</td><td>${inp(`q.${i}.n`, r.n, 'высота уровня')}</td>
      <td><select data-tbf="q.${i}.role">${TB_ROLES.map(([k, t]) => `<option value="${k}" ${r.role === k ? 'selected' : ''}>${t}</option>`).join('')}</select></td>
      ${calc ? `<td colspan="3">${inp(`q.${i}.f`, r.f, r.role === 'find' ? 'sqrt(2 g h)' : 'S v', 'tb-f')}</td>`
        : r.role === 'const' ? `<td colspan="3">${inp(`q.${i}.a`, r.a, '9,81', 'tb-n')}</td>`
        : `<td>${inp(`q.${i}.a`, r.a, 'от', 'tb-n')}</td><td>${inp(`q.${i}.b`, r.b, 'до', 'tb-n')}</td><td>${inp(`q.${i}.st`, r.st, 'шаг', 'tb-n')}</td>`}
      <td>${inp(`q.${i}.u`, r.u, 'см', 'tb-u')}</td><td><button class="btn ghost" data-t="tb-qdel" data-v="${i}" title="Убрать">${ic('x')}</button></td></tr>`; }).join('');
  const chk = !C ? '' : C.errs.length ? `<div class="tb-res bad"><b>${ic('circle-x')} Задачу нужно исправить</b><ul>${C.errs.map(x => `<li>${esc(x)}</li>`).join('')}</ul>${C.warns.length ? `<ul class="warn">${C.warns.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}</div>`
    : (() => { const o = C.out[0], V = o.V;
      return `<div class="tb-res ok"><b>${ic('circle-check')} Задача работает: эталонное решение получает «${o.G.g}» во всех пробных вариантах</b>${C.warns.length ? `<ul class="warn">${C.warns.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
        <div class="tk-cond mt">${tkText(V)}</div>
        <table class="tt mt"><tr><th>Величина</th><th>Вариант 1</th><th>Вариант 2</th><th>Вариант 3</th></tr>
          ${Object.values(V.Q).map(d => `<tr><td>${tkTexSym(d.s[0])} <small class="mute">${esc(d.n || TB_ROLES.find(r => r[0] === (d.role === 'fixed' ? 'given' : d.role))[1])}</small></td>${C.out.map(x => { const q = x.V.Q[d.k], U = unTry(q.u) || { f: 1 };
            return `<td>${q.role === 'find' || q.role === 'aux' ? `<b>${fmShow((q.si - (U.off || 0)) / U.f, 4)}</b>` : fmShow(q.v, 4)} ${esc(unNice(q.u))}</td>`; }).join('')}</tr>`).join('')}</table></div>`; })();
  ui.main.innerHTML = `<div class="head"><div><h1>${E._new ? 'Новая задача' : 'Задача'}</h1><p class="mute">Формулы — в той же записи, что у ${who('gp')}: <code>sqrt(2 g h)</code>, <code>rho g h</code>, <code>m v^2/2</code>, <code>p_0</code>. Числа — в единицах из колонки «Единица».</p></div><div class="sp"></div>
      <button class="btn ghost" data-t="tb-cancel">${ic('chevron-left')} К списку</button><button class="btn line" data-t="tb-check">${ic('list-checks')} Проверить задачу</button><button class="btn" data-t="tb-save">${ic('circle-check')} Сохранить</button></div>
    <div class="tb-ed">
      ${tbAutoHtml(E)}
      <section class="card mt"><div class="tb-g3"><label class="field">Тема<select data-tbf="topic">${tkTopicsEd().map(tp => `<option value="${tp.id}" ${+E.topic === tp.id ? 'selected' : ''}>${esc(tkTopicLbl(tp))}</option>`).join('')}</select></label>
        <label class="field">Название${inp('title', E.title, 'Истечение воды из бака')}</label><label class="field">Подраздел${inp('sec', E.sec, 'Необязательно: Механика жидкостей')}</label></div>
        <label class="field mt">Условие <small class="mute">- числа вставляйте обозначением в фигурных скобках: <code>{h}</code>; программа подставит значение варианта с единицей</small>
          <textarea data-tbf="text" rows="3" placeholder="Вода вытекает из бака через отверстие площадью {S}, уровень воды над отверстием {h}. Определите скорость истечения.">${esc(E.text)}</textarea></label>${tbImgHtml(E)}</section>
      <section class="card mt"><h2>Величины <span class="th-info" tabindex="0" data-tip="«Дано» - случайное значение от … до … с шагом (у каждого ${who('g')} свой вариант; для постоянного числа заполните только «от»). «Справочная» - постоянная (g, плотность…). «Найти» и «Промежуточная» - вычисляются по формуле из других величин; это эталон для проверки ответа. Через запятую можно указать другие допустимые обозначения: v, υ. Формулы: sqrt(2 g h), rho g h, m v^2/2, p_0.">${ic('info')}</span></h2>
        <table class="tt tb-q"><tr><th>Обозначение</th><th>Что это</th><th>Роль</th><th colspan="3">Значение / формула</th><th>Единица</th><th></th></tr>${rows}</table>
        <div class="row mt"><button class="btn line" data-t="tb-qadd" data-v="given">${ic('plus')} Дано</button><button class="btn line" data-t="tb-qadd" data-v="const">${ic('plus')} Справочная</button><button class="btn line" data-t="tb-qadd" data-v="find">${ic('plus')} Найти</button><button class="btn line" data-t="tb-qadd" data-v="aux">${ic('plus')} Промежуточная</button></div></section>
      <section class="card mt tb-g2"><div><h2>Подсказки</h2><p class="mute small">Каждая снижает оценку на 1 балл.</p>${[0, 1, 2].map(i => `<label class="field">Подсказка ${i + 1}<input data-tbf="hints.${i}" value="${esc(E.hints[i] || '')}" autocomplete="off"></label>`).join('')}</div>
        <div><h2>Эталонное решение</h2><p class="mute small">По строке на формулу, в общем виде. ${who('n', 1)} видит его после сдачи; программа проверяет, что формулы верны.</p>
          <textarea data-tbf="sol" rows="6" placeholder="v = sqrt(2 g h)&#10;Q = S v">${esc(E.sol.join('\n'))}</textarea></div></section>
      <section class="mt" id="tb-res">${chk}</section>
      ${E._new ? '' : `<div class="row mt"><button class="btn ghost" data-t="tb-del" data-v="${esc(E.id)}">${ic('trash-2')} Удалить задачу</button></div>`}${tbPalHtml()}</div>`;
  if (!window.katex) katexLoad().then(() => { if (SCREEN === 'teacher' && TLAB === 'tbank' && TBE) render(); });
}
const tbClean = E => { const { _new, _src, _amsg, ...d } = E; if (!d.img) delete d.img; d.topic = +d.topic; d.q = d.q.map(r => ({ ...r })); d.hints = d.hints.map(x => String(x || '').trim()); d.sol = d.sol.map(x => String(x).trim()).filter(Boolean); return d; };
function tbImportFile(text) {
  const r = tkUnpackDefs(text); if (r.err) return toast(r.err, 'bad');
  const A = tbDefs(); r.defs.forEach(d => { const i = A.findIndex(x => x.id === d.id); if (i >= 0) A[i] = d; else A.push(d); }); tbSave(A);
  TLAB = 'tbank'; TBE = null; render(); toast(`${ic('circle-check')} Задач из файла: ${r.defs.length}${r.bad ? ` (пропущено с ошибками: ${r.bad})` : ''}`);
}
function tbExport() {
  const A = tbDefs(), list = TBSEL.size ? A.filter(d => TBSEL.has(d.id)) : A;
  const good = list.filter(d => { try { tkHydrate(JSON.parse(JSON.stringify(d))); return true; } catch (e) { return false; } });
  if (!good.length) return toast('Нет задач без ошибок для сохранения.', 'bad');
  const go = () => saveFile(`Задачи_преподавателя_${new Date().toLocaleDateString('ru-RU').replace(/\./g, '-')}.lw3`, tkPackDefs(good), 'lw3', 'Файл задач');
  if (good.length < list.length) return fzAsk(`${nPl(list.length - good.length, 'задача', 'задачи', 'задач')} с ошибками не попадут в файл.`, go, { title: 'Сохранить остальные?', yes: 'Сохранить' });
  go();
}
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-t^="tb-"]'); if (!b || SCREEN !== 'teacher') return; const d = b.dataset;
  switch (d.t) {
    case 'tb-new': TBE = Object.assign(tbNew(), { _new: true }); TBCHK = null; render(); ui.main.scrollTop = 0; break;
    case 'tb-edit': { const x = tbDefs().find(q => q.id === d.v); if (!x) break; TBE = JSON.parse(JSON.stringify(x)); while (TBE.hints.length < 3) TBE.hints.push(''); if (!TBE.sol.length) TBE.sol = ['']; TBCHK = null; render(); ui.main.scrollTop = 0; break; }
    case 'tb-dup': { const A = tbDefs(), x = A.find(q => q.id === d.v); if (!x) break; const c = JSON.parse(JSON.stringify(x)); c.id = tbNew().id; c.title = (c.title || '') + ' (копия)'; A.splice(A.indexOf(x) + 1, 0, c); tbSave(A); render(); break; }
    case 'tb-del': { const x = tbDefs().find(q => q.id === d.v); if (!x) break; fzAsk('У ' + who('gp') + ', уже загрузивших её, она останется.', () => { tbSave(tbDefs().filter(q => q.id !== x.id)); TBSEL.delete(x.id); TBE = null; render(); toast('Задача удалена'); }, { title: `Удалить задачу «${esc(x.title || 'без названия')}»?`, yes: 'Удалить', danger: true }); break; }
    case 'tb-cancel': TBE = null; TBCHK = null; render(); break;
    case 'tb-qadd': TBE.q.push(tbNewRow(d.v)); render(); break;
    case 'tb-qdel': TBE.q.splice(+d.v, 1); if (!TBE.q.length) TBE.q.push(tbNewRow('given')); render(); break;
    case 'tb-check': TBCHK = tbCheck(tbClean(TBE)); render(); setTimeout(() => { const r = $('#tb-res'); if (r) ui.main.scrollTo({ top: ui.main.scrollTop + r.getBoundingClientRect().top - ui.main.getBoundingClientRect().top - 16, behavior: 'smooth' }); }, 0); break;
    case 'tb-save': { const def = tbClean(TBE), C = tbCheck(def); TBCHK = C;
      const save = () => { const A = tbDefs(), i = A.findIndex(x => x.id === def.id); def.at = new Date().toISOString(); if (i >= 0) A[i] = def; else A.push(def); tbSave(A);
        TBE = null; TBCHK = null; render(); toast(`${ic('circle-check')} Задача «${esc(def.title || 'без названия')}» сохранена`); };
      if (C.errs.length) { render(); fzAsk(who('np', 1) + ' не смогут её решать, в файл задач она не попадёт.', save, { title: 'В задаче есть ошибки. Сохранить черновик?', yes: 'Сохранить черновик' }); break; }
      save(); break; }
    case 'tb-load': pickFiles('tbank'); break;
    case 'tb-export': tbExport(); break;
  }
});
document.addEventListener('input', e => {
  const t = e.target; if (SCREEN !== 'teacher' || !TBE || !t.dataset) return;
  if (t.dataset.tbf) { const path = t.dataset.tbf.split('.'), v = t.value;
    if (path[0] === 'sol') TBE.sol = v.split('\n');
    else if (path.length === 1) TBE[path[0]] = v;
    else if (path[0] === 'hints') TBE.hints[+path[1]] = v;
    else if (path[0] === 'q') TBE.q[+path[1]][path[2]] = v;
    if (path[2] === 'role') render(); }
});
document.addEventListener('change', e => {
  const t = e.target; if (SCREEN !== 'teacher') return;
  if (t.dataset && t.dataset.tbsel) { if (t.checked) TBSEL.add(t.dataset.tbsel); else TBSEL.delete(t.dataset.tbsel); render(); }
  else if (TBE && t.dataset && t.dataset.tbf && t.tagName === 'SELECT') { const path = t.dataset.tbf.split('.'); if (path[0] === 'q') { TBE.q[+path[1]].role = t.value; render(); } else TBE[path[0]] = t.value; }
});
