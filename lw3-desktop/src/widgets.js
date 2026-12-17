/* =====================================================================
   «Физпрактикум» для Windows: поиск (Ctrl+K) и полезные блоки на страницах.
   Поиск — по разделам программы, лабораторным работам, конспектам (заголовки разделов и текст) и терминам.
   Блоки главной: вопрос дня, формула дня, что повторить, физические постоянные, перевод единиц.
   В «Моих результатах» — лучший балл экзамена по каждой теме.
   ===================================================================== */
const fzNorm = s => String(s || '').toLowerCase().replace(/ё/g, 'е');
const fzHash = s => { let h = 2166136261; for (const ch of String(s)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
const fzToday = () => new Date().toISOString().slice(0, 10);

/* ---------- поиск ---------- */
let SR = { q: '', items: [], sel: 0 };
function srIndex() {
  const it = [];
  NAV.forEach(([k, t, i]) => it.push({ g: 'Разделы', t, i, a: { k: 'page', v: k }, h: fzNorm(t) }));
  simsOn().forEach(([k, t, sub, i]) => it.push({ g: 'Тренажёры', t, sub, i, a: { k: 'page', v: k }, h: fzNorm(`${t} тренажёр опыт ${sub}`) }));
  labNums().forEach(n => it.push({ g: 'Лабораторные работы', t: `ЛР № ${labNo(n)}. ${labTitle(n)}`, i: 'flask-conical', a: { k: 'lab', v: n }, h: fzNorm(`лр ${n} ${labTitle(n)} лабораторная работа`) }));
  if (NOTES) NOTES.notes.filter(x => typeof noteShown !== 'function' || noteShown(x)).forEach(x => {   // только конспекты своего курса
    it.push({ g: 'Конспекты', t: x.title, sub: nKind(x), i: 'notebook-pen', a: { k: 'note', v: x.id }, h: fzNorm(`${x.title} ${nKind(x)} конспект`) });
    x.idx.forEach(s => it.push({ g: 'Разделы конспектов', t: s.h, sub: `${nKind(x)}. ${x.title}`, i: 'book-open', a: { k: 'note', v: x.id, s: s.s }, h: fzNorm(s.h), body: s.t, nb: fzNorm(s.t) }));
    x.terms.forEach(term => { const k = fzNorm(term), s = x.idx.find(z => fzNorm(z.t).includes(k)) || x.idx[0];
      it.push({ g: 'Термины', t: term, sub: `${nKind(x)}. ${x.title}`, i: 'bookmark', a: { k: 'note', v: x.id, s: s ? s.s : '' }, h: k }); });
  });
  return it;
}
let SR_IDX = null;
function srFind(q) {
  const toks = fzNorm(q).split(/\s+/).filter(Boolean); if (!toks.length) return [];
  if (!SR_IDX || (NOTES && !SR_IDX.notes)) { SR_IDX = srIndex(); SR_IDX.notes = !!NOTES; }
  const out = [];
  for (const x of SR_IDX) {
    let sc = 0, inBody = false;
    for (const t of toks) {
      if (x.h.includes(t)) sc += x.h.startsWith(t) || x.h.includes(' ' + t) ? 3 : 2;
      else if (x.nb && x.nb.includes(t)) { sc += 1; inBody = true; }
      else { sc = -1; break; }
    }
    if (sc <= 0) continue;
    sc += { 'Разделы': 2, 'Лабораторные работы': 2, 'Конспекты': 2, 'Термины': 1.5, 'Разделы конспектов': 1 }[x.g] || 0;
    if (inBody) sc -= 1.5;
    out.push({ x, sc, inBody });
  }
  out.sort((a, b) => b.sc - a.sc);
  // не больше 6 в группе, всего до 24
  const per = {}, res = [];
  for (const r of out) { per[r.x.g] = (per[r.x.g] || 0) + 1; if (per[r.x.g] <= 6) res.push(r); if (res.length >= 24) break; }
  return res;
}
function srSnippet(text, q) {
  const n = fzNorm(text), t = fzNorm(q).split(/\s+/).filter(Boolean)[0] || '', i = n.indexOf(t); if (i < 0) return '';
  const a = Math.max(0, i - 50), b = Math.min(text.length, i + t.length + 70);
  return (a ? '…' : '') + esc(text.slice(a, i)) + '<mark>' + esc(text.slice(i, i + t.length)) + '</mark>' + esc(text.slice(i + t.length, b)) + (b < text.length ? '…' : '');
}
function srList() {
  const box = $('#fz-srl'); if (!box) return;
  if (!SR.q.trim()) { box.innerHTML = `<div class="fz-srhint"><p>Ищи по темам курса, конспектам, терминам и лабораторным работам.</p><div class="fz-srchips">${['Закон Ома', 'сила Лоренца', 'момент инерции', 'фотоэффект', 'адиабата', 'дифракционная решётка', 'период полураспада'].map(s => `<button data-sr-q="${s}">${s}</button>`).join('')}</div></div>`; SR.items = []; return; }
  const res = srFind(SR.q);
  if (hpOn()) { const ask = { x: { g: 'Помощник', t: 'Спросить Помощника', sub: '«' + SR.q.trim() + '»', i: 'message-circle', a: { k: 'hp', v: SR.q.trim() } }, sc: 0 };
    if (srAsks(SR.q) || !res.length) res.unshift(ask); else res.push(ask); }
  SR.items = res; SR.sel = Math.min(SR.sel, Math.max(0, res.length - 1));
  if (!res.length) { box.innerHTML = `<p class="fz-srnone">Ничего не найдено по запросу «${esc(SR.q)}».</p>`; return; }
  let g = '', html = '';
  res.forEach((r, k) => {
    if (r.x.g !== g) { g = r.x.g; html += `<p class="fz-srg">${g}</p>`; }
    const sn = r.inBody && r.x.body ? srSnippet(r.x.body, SR.q) : '';
    html += `<button class="fz-sri ${k === SR.sel ? 'on' : ''}" data-sr="${k}">${ic(r.x.i)}<span><b>${esc(r.x.t)}</b>${r.x.sub ? `<small>${esc(r.x.sub)}</small>` : ''}${sn ? `<em>${sn}</em>` : ''}</span>${ic('chevron-right')}</button>`;
  });
  box.innerHTML = html;
  const on = box.querySelector('.fz-sri.on'); if (on) on.scrollIntoView({ block: 'nearest' });
}
function srOpen() {
  if (!PROFILE || SCREEN !== 'labs') return;
  let el = $('#fz-sr');
  if (!el) {
    el = document.createElement('div'); el.id = 'fz-sr';
    el.innerHTML = `<div class="fz-srbox" role="dialog" aria-label="Поиск"><label class="fz-srin">${ic('search')}<input id="fz-sq" autocomplete="off" spellcheck="false" placeholder="Поиск: темы, конспекты, термины, работы"><kbd>Esc</kbd></label><div id="fz-srl"></div>
      <div class="fz-srft"><span><kbd>↑</kbd><kbd>↓</kbd> выбрать</span><span><kbd>Enter</kbd> открыть</span><span><kbd>Esc</kbd> закрыть</span></div></div>`;
    document.body.appendChild(el);
    el.addEventListener('mousedown', e => { if (e.target === el) srClose(); });
    el.addEventListener('input', e => { if (e.target.id === 'fz-sq') { SR.q = e.target.value; SR.sel = 0; srList(); } });
    el.addEventListener('click', e => {
      const c = e.target.closest('[data-sr-q]'); if (c) { const f = $('#fz-sq'); f.value = SR.q = c.dataset.srQ; SR.sel = 0; srList(); f.focus(); return; }
      const b = e.target.closest('[data-sr]'); if (b) srGo(+b.dataset.sr);
    });
  }
  notesLoad().then(() => { SR_IDX = null; if (!el.hidden) srList(); });
  el.hidden = false; const f = $('#fz-sq'); f.value = SR.q; srList(); setTimeout(() => { f.focus(); f.select(); }, 0);
}
const srClose = () => { const el = $('#fz-sr'); if (el) el.hidden = true; };
const srIsOpen = () => { const el = $('#fz-sr'); return !!el && !el.hidden; };
// похоже на вопрос, а не на поиск: «почему…», «как найти…», «?» или длинная фраза
const srAsks = q => /\?\s*$/.test(q) || /^(что|как|почему|зачем|чем|чему|где|когда|сколько|какой|какая|какие|объясни|расскажи|переведи|выраз)/i.test(q.trim()) || q.trim().split(/\s+/).length >= 4;
function srGo(k) {
  const r = SR.items[k]; if (!r) return; srClose(); const a = r.x.a;
  if (a.k === 'hp') hpOpen(a.v);
  else if (a.k === 'page') { PAGE = a.v; NOTE = ''; SCREEN = 'labs'; render(); ui.main.scrollTop = 0; }
  else if (a.k === 'lab') openLab(a.v);
  else if (a.k === 'note') openNote(a.v, a.s || '');
}
document.addEventListener('keydown', e => {
  if (srIsOpen()) {
    if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); srClose(); return; }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); e.stopImmediatePropagation(); const n = SR.items.length; if (n) { SR.sel = (SR.sel + (e.key === 'ArrowDown' ? 1 : n - 1)) % n; srList(); } return; }
    if (e.key === 'Enter') { e.preventDefault(); e.stopImmediatePropagation(); srGo(SR.sel); return; }
    if (!(e.ctrlKey && e.code === 'KeyK')) { e.stopImmediatePropagation(); return; }   // остальные клавиши — только в поле поиска
  }
  if ((e.ctrlKey || e.metaKey) && !e.altKey && e.code === 'KeyK' && PROFILE && SCREEN === 'labs') { e.preventDefault(); srIsOpen() ? srClose() : srOpen(); }
}, true);

/* ---------- вопрос дня ---------- */
let WQ_OFF = 0, WQ_PICK = null;
function wqPool() { return BANK ? BANK.q.filter(q => (typeof topicOn !== 'function' || topicOn(+q.id.split('.')[0])) && /^\d+\./.test(q.id) && !q.broken && !(q.p && q.p.length) && !/^Вариант \d$/.test(q.a) && q.x && q.x.length >= 2 && q.t.length < 260) : []; }
function wqCur() { const P = wqPool(); if (!P.length) return null; return P[(fzHash(fzToday() + (PROFILE ? PROFILE.id : '')) + WQ_OFF * 7919) % P.length]; }
function wqHtml() {
  const q = wqCur(); if (!q) return '';
  const opts = [q.a, ...q.x].map(o => [o, fzHash(q.id + o)]).sort((a, b) => a[1] - b[1]).map(o => o[0]);
  const t = +q.id.split('.')[0], ans = WQ_PICK != null;
  return `<section class="fz-tile fz-w fz-wq"><div class="fz-wh"><h2>${ic('circle-help')} Вопрос дня</h2><span class="fz-wtag">Тема ${tpNo(t)}</span></div>
    <p class="fz-wqt">${qTx(q.t)}</p><div class="fz-wqo">${opts.map((o, i) => `<button class="${ans ? (o === q.a ? 'ok' : i === WQ_PICK ? 'bad' : '') : ''}" data-d="wq" data-v="${i}" ${ans ? 'disabled' : ''}>${qTx(o)}</button>`).join('')}</div>
    ${ans ? `<p class="fz-verdict ${opts[WQ_PICK] === q.a ? 'ok' : 'bad'}">${opts[WQ_PICK] === q.a ? 'Верно!' : `Неверно. Правильный ответ: ${qTx(q.a)}.`}${q.e && q.e.r ? `<span class="fz-wqe">${qTx(q.e.r)}</span>` : ''}</p>` : ''}
    <div class="row fz-wrow"><button class="btn ghost" data-d="wq-next">${ic('repeat')} Другой вопрос</button><button class="btn ghost" data-d="note" data-v="t${t}">${ic('notebook-pen')} Конспект темы</button></div></section>`;
}
function wqAnswer(i) {
  const q = wqCur(); if (!q || WQ_PICK != null) return;
  const opts = [q.a, ...q.x].map(o => [o, fzHash(q.id + o)]).sort((a, b) => a[1] - b[1]).map(o => o[0]);
  WQ_PICK = i; const T = tsLoad(); T.self[q.id] = opts[i] === q.a ? 1 : 0; tsSave(T); render();
}

/* ---------- формула дня ---------- */
let FD = null;
function fdList() {
  if (FD || !NOTES || !NOTES.notes.length) return FD || [];
  FD = [];
  NOTES.notes.filter(x => x.kind === 'topic').forEach(x => {
    let h = x.title, sec = '';
    const re = /<h[23] id="([^"]+)">(.*?)<\/h[23]>|<div class="tx d" data-t="([^"]*)">/g; let m;
    while ((m = re.exec(x.html))) { if (m[1]) { sec = m[1]; h = m[2].replace(/<[^>]+>/g, ''); } else if (m[3].length < 110 && !/\\text\{[^}]*\}\s*\\$/.test(m[3])) FD.push({ id: x.id, n: x.n, sec, h, t: m[3] }); }
  });
  return FD;
}
function fdHtml() {
  const L = fdList().filter(f => typeof noteShown !== 'function' || noteShown(NOTES.byId[f.id])); if (!L.length) return '';   // только свой курс
  const f = L[fzHash('f' + fzToday()) % L.length];
  return `<section class="fz-tile fz-w fz-fd"><div class="fz-wh"><h2>${ic('sigma')} Формула дня</h2><span class="fz-wtag">${typeof nKind === 'function' ? nKind(NOTES.byId[f.id]) : 'Тема ' + f.n}</span></div>
    <div class="fz-fdf"><div class="tx d" data-t="${f.t}">${f.t}</div></div><p class="fz-fdh">${esc(f.h)}</p>
    <button class="btn ghost" data-d="fd" data-v="${f.id}" data-s="${f.sec}">${ic('book-open')} Открыть в конспекте</button></section>`;
}

/* ---------- что повторить ---------- */
function rpHtml() {
  if (!BANK) return '';
  const T = tsLoad(), ex = T.att.filter(a => a.kind === 'exam');
  const rows = bankTopicsOn().map(tp => { const q = bankTopic(tp.id), wrong = q.filter(x => T.self[x.id] === 0).length, ok = q.filter(x => T.self[x.id] === 1).length, b = ex.filter(a => a.topic === tp.id).reduce((m, a) => Math.max(m, a.score), -1);
    return { tp, wrong, ok, n: q.length, b, k: wrong * 3 + (b >= 0 ? (100 - b) / 10 : 4) - ok / 20 }; }).sort((a, b) => b.k - a.k).slice(0, 3);
  const P = typeof plEff === 'function' ? plEff() : null, tab = P && lsGet('fz-rptab', 'plan') === 'plan';
  const head = P ? `<div class="fz-wh pl-tabs"><div class="pl-tb"><button class="${tab ? '' : 'on'}" data-pl="tab" data-v="rp">${ic('target')} Что повторить</button><button class="${tab ? 'on' : ''}" data-pl="tab" data-v="plan">${ic('calendar')} На этой неделе</button></div>${tab ? `<button class="btn ghost pl-allb" data-pl="all">Весь план</button>` : ''}</div>` : `<div class="fz-wh"><h2>${ic('target')} Что повторить</h2></div>`;
  if (tab) return `<section class="fz-tile fz-w pl-tile">${head}${plTabHtml(P)}</section>`;
  return `<section class="fz-tile fz-w">${head}
    ${rows.map(r => `<div class="fz-rp"><span class="fz-tn">${r.tp.id}</span><div><b>${esc(r.tp.title)}</b><small>${r.wrong ? `ошибок: ${r.wrong}` : `решено ${r.ok} из ${r.n}`}${r.b >= 0 ? ` · лучший экзамен ${r.b}` : ''}</small></div>
      ${r.wrong ? `<button class="btn line" data-fz="selfw" data-v="${r.tp.id}">Ошибки</button>` : `<button class="btn line" data-fz="self" data-v="${r.tp.id}">Решать</button>`}<button class="tb-ic" data-d="note" data-v="t${r.tp.id}" title="Конспект">${ic('notebook-pen')}</button></div>`).join('')}</section>`;
}

/* ---------- физические постоянные ---------- */
const CONSTS = [['g', 'Ускорение свободного падения', '9,81 м/с²'], ['G', 'Гравитационная постоянная', '6,67·10⁻¹¹ Н·м²/кг²'], ['c', 'Скорость света в вакууме', '3,00·10⁸ м/с'],
  ['e', 'Элементарный заряд', '1,60·10⁻¹⁹ Кл'], ['mₑ', 'Масса электрона', '9,11·10⁻³¹ кг'], ['h', 'Постоянная Планка', '6,63·10⁻³⁴ Дж·с'], ['k', 'Постоянная Больцмана', '1,38·10⁻²³ Дж/К'],
  ['Nₐ', 'Постоянная Авогадро', '6,02·10²³ моль⁻¹'], ['R', 'Молярная газовая постоянная', '8,31 Дж/(моль·К)'], ['ε₀', 'Электрическая постоянная', '8,85·10⁻¹² Ф/м'], ['μ₀', 'Магнитная постоянная', '4π·10⁻⁷ Гн/м'], ['σ', 'Постоянная Стефана — Больцмана', '5,67·10⁻⁸ Вт/(м²·К⁴)']];
const cnHtml = () => `<section class="fz-tile fz-w"><div class="fz-wh"><h2>${ic('atom')} Физические постоянные</h2></div><div class="fz-cn">${CONSTS.map(([s, t, v]) => `<div><i>${s}</i><span>${t}</span><b>${v}</b></div>`).join('')}</div></section>`;

/* ---------- перевод единиц ---------- */
const UNITS = {
  'Давление': [['Па', 1], ['кПа', 1e3], ['МПа', 1e6], ['бар', 1e5], ['атм', 101325], ['мм рт. ст.', 133.322]],
  'Энергия': [['Дж', 1], ['кДж', 1e3], ['эВ', 1.602176634e-19], ['МэВ', 1.602176634e-13], ['кал', 4.1868], ['кВт·ч', 3.6e6]],
  'Длина': [['м', 1], ['км', 1e3], ['см', 1e-2], ['мм', 1e-3], ['мкм', 1e-6], ['нм', 1e-9], ['морская миля', 1852]],
  'Скорость': [['м/с', 1], ['км/ч', 1 / 3.6], ['узел', 1852 / 3600]],
  'Температура': [['°C', 'C'], ['K', 'K'], ['°F', 'F']],
  'Угол': [['градус', Math.PI / 180], ['радиан', 1]],
};
let UC = { cat: 'Давление', a: 4, b: 0, v: '1' };
function ucCalc() {
  const L = UNITS[UC.cat], v = parseFloat(String(UC.v).replace(',', '.')); if (!isFinite(v)) return '—';
  let r;
  if (UC.cat === 'Температура') { const k = { C: x => x + 273.15, K: x => x, F: x => (x - 32) * 5 / 9 + 273.15 }[L[UC.a][1]](v); r = { C: k - 273.15, K: k, F: (k - 273.15) * 9 / 5 + 32 }[L[UC.b][1]]; }
  else r = v * L[UC.a][1] / L[UC.b][1];
  const s = Math.abs(r) >= 1e6 || (Math.abs(r) < 1e-3 && r !== 0) ? r.toExponential(4).replace(/e([+-]\d+)/, (m, p) => '·10^' + (+p)) : String(+r.toPrecision(6));
  return s.replace('.', ',').replace(/\^(-?\d+)/, (m, p) => p.split('').map(ch => '⁰¹²³⁴⁵⁶⁷⁸⁹'['0123456789'.indexOf(ch)] || '⁻').join(''));
}
function ucHtml() {
  const L = UNITS[UC.cat], opt = sel => L.map(([n], i) => `<option value="${i}" ${i === sel ? 'selected' : ''}>${n}</option>`).join('');
  return `<section class="fz-tile fz-w fz-uc"><div class="fz-wh"><h2>${ic('arrow-right-left')} Перевод единиц</h2></div>
    <div class="fz-ucc">${Object.keys(UNITS).map(c => `<button class="${c === UC.cat ? 'on' : ''}" data-d="uc-cat" data-v="${c}">${c}</button>`).join('')}</div>
    <div class="fz-ucr"><input id="uc-v" value="${esc(UC.v)}" inputmode="decimal" autocomplete="off"><select id="uc-a">${opt(UC.a)}</select></div>
    <div class="fz-ucr"><output id="uc-r">${ucCalc()}</output><select id="uc-b">${opt(UC.b)}</select></div></section>`;
}
document.addEventListener('input', e => {
  const t = e.target; if (!t.id || !/^uc-/.test(t.id)) return;
  if (t.id === 'uc-v') UC.v = t.value; else UC[t.id === 'uc-a' ? 'a' : 'b'] = +t.value;
  const r = $('#uc-r'); if (r) r.textContent = ucCalc();
});

/* ---------- блоки главной ---------- */
// 2.23 (TODO п. 94): без картинок - номерки работ со статусом и тонкая полоса прогресса в одной карточке
function fzWidgets() {
  if (!BANK || !NOTES) { Promise.all([bankLoad(), notesLoad()]).then(() => { if (SCREEN === 'labs' && PAGE === 'main') render(); }); }
  const T = tsLoad(), N = labNums().length, ex = T.att.filter(a => a.kind === 'exam'), last = ex[0], solved = Object.values(T.self).filter(v => v === 1).length;
  let done = 0, go = 0;
  const labs = labNums().map(n => { const S = labState(n, PROFILE.id), st = S && S.done ? 'done' : S && (S.max || 0) > 0 ? 'go' : '', sw = st === 'done' ? 'защищена' : st === 'go' ? 'в работе' : 'не начата';
    if (st === 'done') done++; else if (st === 'go') go++;
    return `<button class="fz-ml ${st}" data-d="lab" data-v="${n}" title="ЛР ${labNo(n)}. ${esc(labTitle(n).replace(/\.+$/, ''))} - ${sw}"><b>${labNo(n)}</b><i class="fz-mln">${esc((LABS[n].short || labTitle(n)).replace(/\.+$/, ''))}</i><small>${sw}</small></button>`; }).join('');
  return `<section class="fz-tile fz-labst"><div class="fz-lsh"><h2>Лабораторные работы</h2>
      <span class="fz-lsp" title="Лабораторных работ защищено"><b>${done}</b> из ${N} защищено${go ? ` · ${go} в работе` : ''}</span>
      <span class="fz-lss"><span title="Вопросов тестов решено верно">${ic('circle-check')} ${solved}</span><span title="${last ? `Последний экзамен: ${nPl(last.score, 'балл', 'балла', 'баллов')}, оценка «${last.grade}»` : 'Экзамены ещё не сдавались'}">${ic('graduation-cap')} ${last ? last.score + ' · «' + last.grade + '»' : '—'}</span></span></div>
    <span class="fz-bar fz-lsbar"><i style="width:${Math.round(done / Math.max(1, N) * 100)}%"></i></span>
    <div class="fz-mlabs">${labs}</div></section>
    <div class="fz-widgets two">${wqHtml()}</div>`;
}

/* ---------- результаты: лучший балл по темам ---------- */
function resChart() {
  if (!BANK) return '';
  const ex = tsLoad().att.filter(a => a.kind === 'exam'); if (!ex.length) return '';
  const best = t => ex.filter(a => a.topic === t).reduce((m, a) => (!m || a.score > m.score ? a : m), null);
  const fin = best('final'), n = new Set(ex.map(a => a.topic)).size, avg = Math.round(ex.reduce((s, a) => s + a.score, 0) / ex.length);
  const bars = bankTopicsOn().map(tp => { const b = best(tp.id);
    return `<div class="fz-cb" title="${esc(topicName(tp.id))}: ${b ? `лучший балл ${b.score}, оценка «${b.grade}»` : 'экзамен не сдавался'}"><span class="fz-cbl">${tp.no}. ${esc(tp.title)}</span><span class="fz-cbt">${b ? `<i style="width:${Math.max(b.score, 1)}%"></i>` : ''}<s style="left:60%"></s></span><b>${b ? b.score : '—'}</b>${b ? `<span class="fz-best g${b.grade}">«${b.grade}»</span>` : '<span></span>'}</div>`; }).join('');
  return `<div class="fz-rsum"><div class="fz-pst">${ic('graduation-cap')}<b>${ex.length}</b><span>экзаменов сдано</span></div><div class="fz-pst">${ic('layers')}<b>${n}<small> / ${crsTopicN() + 1}</small></b><span>тем с экзаменом (с итоговым)</span></div>
    <div class="fz-pst">${ic('award')}<b>${avg}</b><span>средний балл</span></div><div class="fz-pst">${ic('trophy')}<b>${fin ? fin.score : '—'}</b><span>${fin ? `итоговый экзамен, «${fin.grade}»` : 'итоговый экзамен не сдавался'}</span></div></div>
    <section class="fz-tile fz-chart"><h2>${ic('chart-column')} Лучший балл экзамена по темам</h2><p>Шкала от 0 до 100. Вертикальная черта показывает порог оценки «3» (60 баллов).</p>${bars}</section>`;
}

document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-d]'); if (!b || !PROFILE || SCREEN !== 'labs') return; const d = b.dataset;
  switch (d.d) {
    case 'search': srOpen(); break;
    case 'wq': wqAnswer(+d.v); break;
    case 'wq-next': WQ_OFF++; WQ_PICK = null; render(); break;
    case 'fd': openNote(d.v, d.s); break;
    case 'uc-cat': UC = { cat: d.v, a: d.v === 'Давление' ? 4 : 1, b: 0, v: UC.v }; render(); break;
  }
});

/* ---------- справочник: то, что нужно при обработке результатов ---------- */
const REF = [
  ['Плотность веществ', 'кг/м³', [['Вода', '1000'], ['Лёд', '900'], ['Алюминий', '2700'], ['Сталь, железо', '7800'], ['Медь', '8900'], ['Свинец', '11 300'], ['Ртуть', '13 600'], ['Стекло', '2500'], ['Воздух (0 °C)', '1,29']]],
  ['Удельное сопротивление при 20 °C', 'Ом·мм²/м', [['Медь', '0,017'], ['Алюминий', '0,028'], ['Никелин', '0,40'], ['Манганин', '0,43'], ['Константан', '0,50'], ['Нихром', '1,10'], ['Фехраль', '1,30']], '1 Ом·мм²/м = 10⁻⁶ Ом·м. Значения те же, что в ЛР 5.'],
  ['Удельная теплоёмкость', 'Дж/(кг·К)', [['Вода', '4200'], ['Лёд', '2100'], ['Алюминий', '920'], ['Сталь', '460'], ['Медь', '380'], ['Свинец', '130'], ['Воздух (p = const)', '1005']]],
  ['Показатель преломления', '', [['Воздух', '1,0003'], ['Лёд', '1,31'], ['Вода', '1,33'], ['Спирт этиловый', '1,36'], ['Глицерин', '1,47'], ['Стекло', '1,5'], ['Кварц', '1,54'], ['Алмаз', '2,42']]],
];
const PREF = [['гига', 'Г', '10⁹'], ['мега', 'М', '10⁶'], ['кило', 'к', '10³'], ['санти', 'с', '10⁻²'], ['милли', 'м', '10⁻³'], ['микро', 'мк', '10⁻⁶'], ['нано', 'н', '10⁻⁹'], ['пико', 'п', '10⁻¹²']];
const GREEK = 'α альфа,β бета,γ гамма,δ дельта,ε эпсилон,ζ дзета,η эта,θ тета,κ каппа,λ лямбда,μ мю,ν ню,π пи,ρ ро,σ сигма,τ тау,φ фи,χ хи,ψ пси,ω омега,Δ дельта,Σ сигма,Φ фи,Ω омега'.split(',');
// атом и ядро: массы частиц, периоды полураспада, дозиметрия (раздел 9, ЛР 9-14)
const PART = [['Протон, mₚ', '1,00728', '938,3'], ['Нейтрон, mₙ', '1,00866', '939,6'], ['Электрон, mₑ', '0,000549', '0,511'], ['Атом водорода ¹H', '1,00783', '938,8'], ['α-частица', '4,00151', '3727'], ['Атом гелия ⁴He', '4,00260', '3728']];
const HALF = [['Уран-238', '4,47·10⁹ лет'], ['Уран-235', '7,04·10⁸ лет'], ['Плутоний-239', '24 100 лет'], ['Углерод-14', '5730 лет'], ['Радий-226', '1600 лет'], ['Цезий-137', '30,2 года'], ['Стронций-90', '28,8 года'], ['Кобальт-60', '5,27 года'], ['Иод-131', '8,02 сут'], ['Радон-222', '3,82 сут'], ['Иод-135', '6,6 ч'], ['Ксенон-135', '9,1 ч']];
const DOSE = [['Активность: 1 Бк', '1 распад/с'], ['1 Ки (кюри)', '3,7·10¹⁰ Бк'], ['Поглощённая доза: 1 Гр', '1 Дж/кг'], ['1 рад', '0,01 Гр'], ['Эквивалентная доза: 1 Зв', 'Гр × W'], ['1 бэр', '0,01 Зв'], ['Экспозиционная доза: 1 Р', '2,58·10⁻⁴ Кл/кг'], ['W: β, γ / нейтроны / α', '1 / 5-20 / 20'], ['Естественный фон', '0,1-0,2 мкЗв/ч'], ['Предел: население', '1 мЗв/год'], ['Предел: персонал', '20 мЗв/год']];
const NUCE = [['1 а.е.м.', '1,6605·10⁻²⁷ кг = 931,5 МэВ'], ['1 эВ', '1,602·10⁻¹⁹ Дж'], ['Деление ²³⁵U', '≈ 200 МэВ'], ['Связь на нуклон, max', '≈ 8,8 МэВ (⁵⁶Fe)']];
const REFTABS = [['base', 'Постоянные и единицы', 'sigma', 'Перевод единиц, приставки СИ, мировые постоянные'], ['mat', 'Свойства веществ', 'layers', 'Плотность, теплоёмкость, сопротивление'],
  ['nuc', 'Атом и ядро', 'atom', 'Массы частиц, полураспад, дозиметрия'], ['greek', 'Греческие буквы', '', 'Как читаются обозначения в формулах']];
let REFT = 'base';
try { REFT = localStorage.getItem('fz-reft') || 'base'; } catch (e) { /* без хранилища - первая вкладка */ }
function pgRef() {
  if (!REFTABS.some(t => t[0] === REFT)) REFT = 'base';
  const head = (i, t, u) => `<div class="fz-wh"><h2>${ic(i)} ${t}</h2>${u ? `<span class="fz-wtag">${u}</span>` : ''}</div>`;
  const rows = r => `<div class="fz-rt">${r.map(([a, b]) => `<div><span>${a}</span><b>${b}</b></div>`).join('')}</div>`;
  const tbl = ([t, u, r, note]) => `<section class="fz-tile fz-w">${head('layers', t, u)}${rows(r)}${note ? `<p class="fz-rn">${note}</p>` : ''}</section>`;
  const nav = `<nav class="tk-tl fz-refnav" aria-label="Разделы справочника">${REFTABS.map(([k, t, i, sub]) => `<button class="tk-ti${k === REFT ? ' on' : ''}" data-d="reft" data-v="${k}" title="${t}"><span class="tk-tn">${i ? ic(i) : '<i class="fz-gl">α</i>'}</span><span class="tk-tt"><b>${t}</b><small>${sub}</small></span></button>`).join('')}</nav>`;
  const pref = `<section class="fz-tile fz-w">${head('sigma', 'Приставки СИ')}${rows(PREF.map(([a, b, c]) => [a + ' (' + b + ')', c]))}</section>`;
  let body;
  if (REFT === 'mat') body = `<div class="fz-refx c4">${REF.map(tbl).join('')}</div>`;
  else if (REFT === 'nuc') body = `<div class="fz-refx c3">
      <div class="fz-refc"><section class="fz-tile fz-w">${head('atom', 'Массы частиц')}<div class="fz-rt fz-rt3"><div class="th"><span></span><b>а.е.м.</b><b>МэВ</b></div>${PART.map(([a, b, c]) => `<div><span>${a}</span><b>${b}</b><b>${c}</b></div>`).join('')}</div></section>
        <section class="fz-tile fz-w">${head('zap', 'Энергии')}${rows(NUCE)}</section></div>
      <section class="fz-tile fz-w">${head('timer', 'Периоды полураспада')}${rows(HALF)}</section>
      <section class="fz-tile fz-w">${head('radiation', 'Дозиметрия')}${rows(DOSE)}<p class="fz-rn">W - коэффициент качества излучения. Пределы - по нормам радиационной безопасности.</p></section></div>`;
  else if (REFT === 'greek') body = `<section class="fz-tile fz-w fz-greekp"><div class="fz-greek">${GREEK.map(g => { const [l, n] = g.split(' '); return `<div><i>${l}</i><span>${n}</span></div>`; }).join('')}</div></section>`;
  else body = `<div class="fz-refx c2"><div class="fz-refc">${ucHtml()}${pref}</div>${cnHtml()}</div>`;
  const qbox = `<label class="fz-refs">${ic('search')}<input id="fz-refq" type="search" autocomplete="off" spellcheck="false" placeholder="Формула, величина, постоянная, вещество…" value="${esc(REFQ)}"></label>`;
  return pgHead('Справочник', typeof HPSOLVE !== 'undefined' ? `${nPl(refCount(), 'формула и величина', 'формулы и величины', 'формул и величин')}` : '') + qbox
    + `<div class="tk-two fz-refw${REFQ ? ' q' : ''}">${nav}<div class="fz-refp fz-swap">${REFQ ? refFind(REFQ) : body}</div></div>`;
}
/* ---------- поиск по справочнику: формулы курса (из Помощника), величины, постоянные, таблицы ---------- */
let REFQ = '';
const refNorm = t => String(t || '').toLowerCase().replace(/ё/g, 'е').replace(/<[^>]+>/g, '');
const refCount = () => HPSOLVE.FORM.length + Object.values(HPSOLVE.QS).filter(q => !q.base && q.name).length + CONSTS.length;
function refFind(q) {
  if (typeof HPSOLVE === 'undefined' && typeof fzChunk === 'function') fzChunk('helper').then(ok => { if (ok && REFQ && PAGE === 'ref') refShow(); });
  if (!window.katex && typeof katexLoad === 'function') katexLoad().then(() => { if (REFQ && PAGE === 'ref') refShow(); });
  const w = refNorm(q).trim().split(/\s+/).filter(Boolean), hit = t => { const n = refNorm(t); return w.every(x => n.includes(x)); };
  const tex = t => window.katex ? katex.renderToString(t, { throwOnError: false }) : `<i>${esc(t.replace(/\\/g, ''))}</i>`;
  const grp = (t, rows) => rows.length ? `<section class="fz-rfg"><span class="fz-rfh">${t}</span>${rows.join('')}</section>` : '';
  const row = (a, b, c) => `<div class="fz-rfr"><span class="fz-rfa">${a}</span><b>${b}</b><small>${c || ''}</small></div>`;
  let F = [], V = [];
  if (typeof HPSOLVE !== 'undefined') {
    const QS = HPSOLVE.QS;
    F = HPSOLVE.FORM.filter(f => hit(f.name + ' ' + f.src + ' ' + f.vs.map(v => QS[v] ? QS[v].name : '').join(' '))).slice(0, 14)
      .map(f => row(refTex(f.src, QS), esc(f.name[0].toUpperCase() + f.name.slice(1)), esc(f.vs.map(v => QS[v] && QS[v].u ? QS[v].u : '').filter(Boolean).slice(0, 1).join(''))));
    V = Object.values(QS).filter(x => !x.base && x.name && !x.c && hit(x.name + ' ' + x.tex)).slice(0, 10).map(x => row(tex(x.tex), esc(x.name[0].toUpperCase() + x.name.slice(1)), esc(x.u || '')));
  }
  const C = CONSTS.filter(c => hit(c.join(' '))).map(([a, b, c]) => row(`<i>${a}</i>`, esc(b), c));
  const T = [...REF.flatMap(([t, u, r]) => r.map(([a, b]) => [a, b, t])), ...PREF.map(([a, b, c]) => [`${a} (${b})`, c, 'Приставки СИ']), ...PART.map(([a, b, c]) => [a, `${b} а.е.м. · ${c} МэВ`, 'Массы частиц']),
    ...HALF.map(([a, b]) => [a, b, 'Период полураспада']), ...NUCE.map(([a, b]) => [a, b, 'Энергии']), ...DOSE.map(([a, b]) => [a, b, 'Дозиметрия']),
    ...GREEK.map(g => { const [l, n] = g.split(' '); return [l, n, 'Греческие буквы']; })].filter(x => hit(x.join(' '))).slice(0, 14).map(([a, b, t]) => row(a, b, esc(t)));
  const all = grp('Формулы', F) + grp('Величины', V) + grp('Постоянные', C) + grp('Таблицы', T);
  return `<div class="fz-rfl">${all || `<p class="mute">Ничего не нашлось по запросу «${esc(q)}». Попробуйте часть слова: «индукц», «плотн», «период».</p>`}</div>`;
}
// формула Помощника (v0*t + a*t^2/2, rho, qe) → TeX с обозначениями величин курса
function refTex(src, QS) {
  const FN = { sin: '\\sin', cos: '\\cos', tg: '\\operatorname{tg}', tan: '\\operatorname{tg}', ln: '\\ln', log: '\\lg', exp: '\\exp' };
  let t = String(src);
  for (let k = 0; k < 3; k++) t = t.replace(/sqrt\(([^()]*)\)/g, '\\sqrt{$1}');
  t = t.replace(/[A-Za-z_][A-Za-z0-9_]*/g, w => FN[w] || (w === 'pi' ? '\\pi' : QS[w] ? `{${QS[w].tex}}` : w))
    .replace(/\*/g, ' \\cdot ').replace(/\^(\d+|\([^()]*\))/g, (m, e) => `^{${e.replace(/^\((.*)\)$/, '$1')}}`);
  if (!window.katex) return `<span class="fz-rfraw">${esc(src)}</span>`;
  try { return katex.renderToString(t, { throwOnError: true }); } catch (e) { return `<span class="fz-rfraw">${esc(src)}</span>`; }
}
function refShow() { const p = document.querySelector('.fz-refp'), w = document.querySelector('.fz-refw'); if (!p) return; p.innerHTML = REFQ ? refFind(REFQ) : ''; if (w) w.classList.toggle('q', !!REFQ); if (!REFQ) render(); }
document.addEventListener('input', e => { if (e.target && e.target.id === 'fz-refq') { REFQ = e.target.value.trim() ? e.target.value : ''; refShow(); } });
document.addEventListener('keydown', e => { if (e.target && e.target.id === 'fz-refq' && e.key === 'Escape' && REFQ) { e.preventDefault(); e.stopPropagation(); REFQ = ''; render(); setTimeout(() => { const i = document.getElementById('fz-refq'); if (i) i.focus(); }, 0); } }, true);
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-d="reft"]'); if (!b) return; REFT = b.dataset.v; try { localStorage.setItem('fz-reft', REFT); } catch (er) { /* не запомнится */ } render(); });

/* ---------- калькулятор: кнопка и F2 там, где считают руками (окно - js/calc.js, грузится при первом открытии) ---------- */
function calcHere() {
  if (!PROFILE) return false;
  if (SCREEN === 'labs') return PAGE === 'tasks' && !!TK;   // калькулятор - там, где считают: в задаче и при обработке опытов
  if (SCREEN === 'work') { try { const L = curLab(), S = L.S(); return !!S && L.steps[S.step][0] === 'proc'; } catch (e) { return false; } }
  return false;
}
const calcBtn = (k = 'line') => `<button class="btn ${k} tk-calcb${typeof CALC !== 'undefined' && CALC && CALC.on ? ' on' : ''}" data-calc title="Калькулятор (F2)">${ic('calculator')} Калькулятор</button>`;
function calcToggle() { fzChunk('calc').then(ok => { if (ok) calcShow(!(CALC && CALC.on)); else toast('Калькулятор не загрузился'); }); }
document.addEventListener('click', e => { if (e.target.closest && e.target.closest('[data-calc]')) calcToggle(); });
document.addEventListener('keydown', e => { if (e.key === 'F2' && calcHere()) { e.preventDefault(); calcToggle(); } });
