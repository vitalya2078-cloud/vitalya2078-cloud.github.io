/* =====================================================================
   Разметка конспектов в самой программе - для конспектов преподавателя (конструктор в кабинете).
   Повторяет notes_md.py (сборка встроенных конспектов), чтобы свои конспекты выглядели так же:
   «## Раздел», «### Подраздел», абзацы, списки «- »/«1. », таблицы «| … |», врезки «> **Определение.** …»,
   формулы $…$ и $$…$$ (KaTeX, с цветом искомой величины и постоянных), **термин** (цвет по смыслу:
   термин / закон / единица), __главная мысль__, *курсив*. Дополнительно: [[tm:…]], [[lw:…]], [[un:…]] - цвет явно.
   ===================================================================== */
const NMD_UNITS = 'ньютон джоуль ватт паскаль кельвин моль герц кулон вольт ампер ом сименс фарад тесла вебер генри беккерель грей зиверт электронвольт килограмм метр секунда радиан бэр кюри рентген'.split(' ');
const NMD_LAW = /(закон|принцип|правил|уравнени|теорем|постулат|гипотез|формул[аы] |соотношени|условие|начало термодинамики|^первое начало|^второе начало|^третье начало)/i;
const NMD_BOX = { 'Определение': 'def', 'Закон': 'law', 'Важно': 'warn', 'Пример': 'ex', 'Запомни': 'warn', 'Запомните': 'warn' };
const NMD_CONST = ['\\varepsilon_0', '\\mu_0', '\\hbar', 'N_A', '\\lambda_C'];
const nmdEsc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const nmdAttr = s => nmdEsc(s).replace(/"/g, '&quot;');
function nmdKind(t) {
  const w = t.toLowerCase().replace(/^[ .,:]+|[ .,:]+$/g, '');
  if (NMD_UNITS.includes(w) || NMD_UNITS.some(u => u.length > 2 && w.startsWith(u) && w.length - u.length <= 2)) return 'un';
  return NMD_LAW.test(w) ? 'lw' : 'tm';
}
function nmdInline(s, terms) {
  const maths = [];
  let v = nmdEsc(String(s).replace(/\$([^$]+)\$/g, (m, x) => { x = x.trim(); maths.push(`<span class="tx" data-t="${nmdAttr(x)}">${nmdEsc(x)}</span>`); return '\x00' + (maths.length - 1) + '\x00'; }));
  v = v.replace(/\[\[(tm|lw|un|wv):(.+?)\]\]/g, (m, k, t) => { if (k !== 'wv') terms.push(t.replace(/<[^>]+>|\x00\d+\x00/g, '').trim()); return k === 'wv' ? `<span class="wv">${t}</span>` : `<b class="${k}">${t}</b>`; });
  v = v.replace(/\*\*(.+?)\*\*/g, (m, x) => { const t = x.replace(/<[^>]+>|\x00\d+\x00/g, '').trim(); if (NMD_BOX[t.replace(/\.$/, '')]) return `<b class="lb">${x}</b>`; terms.push(t); return `<b class="${nmdKind(t)}">${x}</b>`; });
  v = v.replace(/__(.+?)__/g, '<span class="wv">$1</span>');
  v = v.replace(/(^|[^\w*])\*(?!\s)(.+?)(?<!\s)\*(?![\w*])/g, '$1<i>$2</i>');
  return v.replace(/\x00(\d+)\x00/g, (m, i) => maths[+i]);
}
function nmdSegments(tex) {
  const out = []; let depth = 0, cur = '', i = 0;
  while (i < tex.length) { const ch = tex[i]; if (ch === '{') depth++; else if (ch === '}') depth--;
    const m = depth === 0 ? /^(,?\s*\\q?quad\s*)/.exec(tex.slice(i)) : null;
    if (m) { out.push(cur, m[1]); cur = ''; i += m[1].length; continue; }
    cur += ch; i++; }
  out.push(cur); return out;
}
function nmdColorTex(tex) {
  for (const c of NMD_CONST) tex = tex.replace(new RegExp('(?<!\\\\htmlClass\\{fc\\}\\{)' + c.replace(/[\\^$.*+?()[\]{}|]/g, '\\$&') + '(?![A-Za-z])', 'g'), m => '\\htmlClass{fc}{' + m + '}');
  const p = nmdSegments(tex);
  for (let k = 0; k < p.length; k += 2) { const seg = p[k]; let depth = 0;
    for (let j = 0; j < seg.length; j++) { const ch = seg[j]; if (ch === '{') depth++; else if (ch === '}') depth--;
      else if (depth === 0 && ch === '=' && j > 0) { const left = seg.slice(0, j).trimEnd();
        if (left.trim() && !/\\(text|Rightarrow)/.test(left) && !/[<>]/.test(left)) p[k] = '\\htmlClass{fq}{' + left + '} ' + seg.slice(j);
        break; } } }
  return p.join('');
}
/* md → { html, secs:[{id,h,l}], terms, words } ; pre - приставка для якорей разделов */
const NMD_FIG = /^!\[(.*)\]\((img:[\w-]+)(?:\s+"(center|left|right)")?\)$/;
function nmdParse(md, pre = 'k', imgs = {}) {
  const L = String(md || '').replace(/\r/g, '').split('\n'), n = L.length, out = [], secs = [], terms = []; let i = 0, words = 0;
  const isBlock = s => /^(#{2,3} |\$\$|>|- |\d+\. |\||!\[)/.test(s);
  while (i < n) {
    const st = L[i].trim(); if (!st) { i++; continue; }
    // картинка: ![подпись](img:ключ "left|right|center") - обтекание слева/справа или отдельно по центру
    const fg = NMD_FIG.exec(st);
    if (fg) { const key = fg[2].slice(4), pos = fg[3] || 'center', src = (imgs || {})[key] || '';
      out.push(`<figure class="kn-fig ${pos}" data-key="${nmdAttr(key)}" data-pos="${pos}">${src ? `<img src="${nmdAttr(src)}" alt="${nmdAttr(fg[1])}">` : '<span class="kn-noimg">картинка не найдена</span>'}${fg[1] ? `<figcaption>${nmdInline(fg[1], terms)}</figcaption>` : ''}</figure>`); i++; continue; }
    // цитата: строки «>> …», последняя «>> - Автор» - подпись
    if (st.startsWith('>>')) { const b = []; while (i < n && L[i].trim().startsWith('>>')) b.push(L[i++].trim().slice(2).trim());
      let cite = ''; if (b.length > 1 && /^[-—–]\s*\S/.test(b[b.length - 1])) cite = b.pop().replace(/^[-—–]\s*/, '');
      const t = b.join(' '); words += t.split(/\s+/).length;
      out.push(`<blockquote class="kn-q"><p>${nmdInline(t, terms)}</p>${cite ? `<cite>${nmdInline(cite, terms)}</cite>` : ''}</blockquote>`); continue; }
    if (/^#{2,3} /.test(st)) { const l = st.startsWith('### ') ? 3 : 2, h = st.slice(l + 1).trim(), id = `${pre}-${secs.length + 1}`, ls = l === 2 && /^(Занятие|Урок)\s+(\d+)\.\s*(.+?)\s*·\s*(\d+)\s*мин$/.exec(h);
      if (ls) { secs.push(Object.assign({ id, h: ls[3], l, les: +ls[2], min: +ls[4] }, ls[1] === 'Урок' ? { lw: 'Урок' } : {})); out.push(`<h2 id="${id}" class="les"><span class="les-n">${ls[1]} ${ls[2]}</span><span class="les-h">${nmdInline(ls[3], terms)}</span><span class="les-t">${ls[4]} мин</span></h2>`); i++; continue; }
      secs.push({ id, h, l }); out.push(`<h${l} id="${id}">${nmdInline(h, terms)}</h${l}>`); i++; continue; }
    // слой преподавателя: строки «>! …» - курсанту не показываются, в число слов не входят
    if (st.startsWith('>!')) { const b = []; while (i < n && L[i].trim().startsWith('>!')) b.push(L[i++].trim().slice(2).trim());
      let h = '', it = []; const fl = () => { if (it.length) h += `<ul>${it.map(t => `<li>${nmdInline(t, [])}</li>`).join('')}</ul>`; it = []; };
      b.forEach(t => { if (t.startsWith('- ')) it.push(t.slice(2)); else { fl(); if (t) h += `<p>${nmdInline(t, [])}</p>`; } }); fl();
      out.push(`<div class="tn"><span class="tn-h" contenteditable="false">Преподавателю</span>${h}</div>`); continue; }
    if (st.startsWith('$$')) { let body = st.slice(2), tex;
      if (body.endsWith('$$') && body.length >= 2) { tex = body.slice(0, -2); i++; }
      else { const b = [body]; i++; while (i < n && !L[i].trim().endsWith('$$')) b.push(L[i++]); if (i < n) b.push(L[i++].trim().slice(0, -2)); tex = b.join('\n'); }
      tex = nmdColorTex(tex.trim()); out.push(`<div class="tx d" data-t="${nmdAttr(tex)}">${nmdEsc(tex)}</div>`); continue; }
    if (st.startsWith('>')) { const b = []; while (i < n && L[i].trim().startsWith('>') && !L[i].trim().startsWith('>!')) b.push(L[i++].trim().slice(1).trim());
      const t = b.join(' '), m = /^\*\*([А-ЯЁа-яё]+)/.exec(t); words += t.split(/\s+/).length;
      out.push(`<div class="nb ${(m && NMD_BOX[m[1]]) || 'def'}"><p>${nmdInline(t, terms)}</p></div>`); continue; }
    if (/^(- |\d+\. )/.test(st)) { const ord = /^\d+\. /.test(st), items = [];
      while (i < n && /^(- |\d+\. )/.test(L[i].trim())) { let t = L[i++].trim().replace(/^(- |\d+\. )/, ''); while (i < n && L[i].startsWith('  ') && L[i].trim() && !/^(- |\d+\. )/.test(L[i].trim())) t += ' ' + L[i++].trim(); items.push(t); words += t.split(/\s+/).length; }
      const tg = ord ? 'ol' : 'ul'; out.push(`<${tg}>${items.map(t => `<li>${nmdInline(t, terms)}</li>`).join('')}</${tg}>`); continue; }
    if (st.startsWith('|')) { const rows = []; while (i < n && L[i].trim().startsWith('|')) rows.push(L[i++].trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim()));
      const head = rows[0], body = rows.slice(1).filter(r => !r.every(c => /^:?-+:?$/.test(c)));
      out.push(`<div class="ntbl"><table><tr>${head.map(c => `<th>${nmdInline(c, terms)}</th>`).join('')}</tr>${body.map(r => `<tr>${r.map(c => `<td>${nmdInline(c, terms)}</td>`).join('')}</tr>`).join('')}</table></div>`); continue; }
    const b = []; while (i < n && L[i].trim() && !isBlock(L[i].trim())) b.push(L[i++].trim());
    const t = b.join(' '); words += t.split(/\s+/).length; out.push(`<p>${nmdInline(t, terms)}</p>`);
  }
  return { html: out.join('\n'), secs, terms: [...new Set(terms)].filter(t => t && t.length < 80), words };
}

/* ---------- конспекты преподавателя: хранение, видео, просмотр у курсанта ----------
   свои (на компьютере преподавателя) - fz-kn-own; полученные файлом - fz-kn-imp; по сети училища - NET.knotes.
   Конспект: { id, title, place: 't3' | 'l5' | '', md, video: null | {k:'course', id:'t3'} | {k:'file', key, name}, by, at } */
const knGet = k => { try { return JSON.parse(localStorage.getItem(k) || '[]'); } catch (e) { return []; } };
const knSet = (k, a) => { try { localStorage.setItem(k, JSON.stringify(a)); } catch (e) { if (typeof toast === 'function') toast('Не хватает места для сохранения конспектов.', 'bad'); } };
const knOwn = () => knGet('fz-kn-own');
function knAll(withOver) {
  const m = {};
  const put = x => { if (!x || !x.id) return; const c = m[x.id]; if (!c || String(x.at || '') >= String(c.at || '')) m[x.id] = x; };
  knGet('fz-kn-imp').forEach(put);
  if (typeof NET !== 'undefined' && NET.knotes) Object.values(NET.knotes).forEach(put);
  knOwn().filter(x => x.pub !== false).forEach(put);
  return Object.values(m).filter(x => !x.del && (x.md || '').trim() && (withOver || !x.over)).sort((a, b) => String(b.at || '').localeCompare(String(a.at || '')));
}
const knPlace = p => { const m = /^([tslpu])(\d+)$/.exec(p || ''); if (m && typeof nKind === 'function' && typeof NOTES !== 'undefined' && NOTES && NOTES.byId && NOTES.byId[p]) return nKind(NOTES.byId[p]); return !m ? 'Дополнительный материал' : m[1] !== 'l' ? `Тема ${m[2]}` : `Лабораторная работа № ${m[2]}`; };
/* своё видео преподавателя - в базе браузера (IndexedDB), чтобы не упираться в размер localStorage */
let KNDB = null;
function knDb() { return KNDB || (KNDB = new Promise(res => { try { const r = indexedDB.open('fz-media', 1); r.onupgradeneeded = () => r.result.createObjectStore('v'); r.onsuccess = () => res(r.result); r.onerror = () => res(null); } catch (e) { res(null); } })); }
async function knVidPut(key, blob) { const db = await knDb(); if (!db) return false; return new Promise(res => { const t = db.transaction('v', 'readwrite'); t.objectStore('v').put(blob, key); t.oncomplete = () => res(true); t.onerror = () => res(false); }); }
async function knVidGet(key) { const db = await knDb(); if (!db) return null; return new Promise(res => { const r = db.transaction('v').objectStore('v').get(key); r.onsuccess = () => res(r.result || null); r.onerror = () => res(null); }); }
/* видео в нашей рамке-доске: видеоурок курса или своё видео */
function knVideoHtml(v) {
  if (!v) return '';
  if (v.k === 'course') return `<div class="fz-video"><div class="fz-board"><video controls preload="metadata" poster="video/${v.id}.jpg" src="${vsrc(v.id)}"></video><img class="fz-bframe" src="img/frame/board.webp" alt=""></div></div>`;
  return `<div class="fz-video"><div class="fz-board"><video controls preload="metadata" data-kvid="${nmdAttr(v.key)}"></video><img class="fz-bframe" src="img/frame/board.webp" alt=""></div><p class="kn-vmiss mute small" hidden>${ic('video')} Видео «${nmdEsc(v.name || '')}» хранится на компьютере преподавателя.</p></div>`;
}
const KNURL = {};
function knVideoFill(root) {
  (root || document).querySelectorAll('video[data-kvid]:not([src])').forEach(async el => {
    const k = el.dataset.kvid; if (!KNURL[k]) { const b = await knVidGet(k); if (b) KNURL[k] = URL.createObjectURL(b); }
    if (KNURL[k]) el.src = KNURL[k]; else { const box = el.closest('.fz-video'); if (box) { box.querySelector('.fz-board').hidden = true; const m = box.querySelector('.kn-vmiss'); if (m) m.hidden = false; } }
  });
}
const KN_LEGEND = '<div class="fz-legend"><span class="tm">термин</span><span class="lw">закон, правило</span><span class="un">единица измерения</span><span class="wv">главная мысль</span><span class="fq">искомая величина</span><span class="fc">постоянная</span></div>';
function knBody(x) { const r = nmdParse(x.md, 'k' + x.id, x.imgs); return `${knVideoHtml(x.video)}${KN_LEGEND}<article class="fz-note">${r.html}</article>`; }
/* правка встроенного конспекта преподавателем: { over: 't3', ... } - показывается вместо исходного текста */
const knOver = nid => knAll(true).find(k => k.over === nid) || null;
const KNOV = {};
function noteEff(x) {
  const o = knOver(x.id); if (!o) return x;
  const c = KNOV[x.id]; if (c && c.at === o.at) return c.v;
  const r = nmdParse(o.md, x.id, o.imgs), v = Object.assign({}, x, { title: o.title || x.title, html: r.html, secs: r.secs, over: o });
  KNOV[x.id] = { at: o.at, v }; return v;
}
function knView(x) {
  const base = /^[tl]\d+$/.test(x.place || '') && typeof NOTES !== 'undefined' && NOTES && NOTES.byId[x.place];
  return `<div class="fz-nview"><div class="fz-nmain">
    <div class="fz-nhead"><span class="fz-n">${ic('notebook-pen')} От преподавателя · ${knPlace(x.place)}</span><h1>${nmdEsc(x.title || 'Конспект')}</h1>
      <div class="row"><button class="btn line" data-d="notes">${ic('chevron-left')} Все конспекты</button>${base ? `<button class="btn line" data-d="note" data-v="${base.id}">${ic('book-open')} Конспект «${nmdEsc(base.title)}»</button>` : ''}${x.by ? `<span class="mute small">${nmdEsc(x.by)}</span>` : ''}</div></div>
    ${knBody(x)}</div></div>`;
}
const knFor = place => knAll().filter(x => x.place === place);
/* файл конспектов: преподаватель сохраняет, курсант открывает (там, где нет сети училища) */
function knPack(list) { return JSON.stringify({ format: 'fz-notes', v: 1, at: new Date().toISOString(), notes: list.map(({ pub, ...x }) => x) }); }
function knImport(text) {
  let d; try { d = JSON.parse(text); } catch (e) { return toast('Это не файл конспектов.', 'bad'); }
  if (!d || d.format !== 'fz-notes' || !Array.isArray(d.notes)) return toast('Это не файл конспектов.', 'bad');
  const own = typeof SCREEN !== 'undefined' && SCREEN === 'teacher', key = own ? 'fz-kn-own' : 'fz-kn-imp', A = knGet(key);
  d.notes.filter(x => x && x.id && typeof x.md === 'string').forEach(x => { const i = A.findIndex(y => y.id === x.id); if (i >= 0) A[i] = x; else A.push(x); });
  knSet(key, A); toast(`${ic('circle-check')} Конспектов из файла: ${d.notes.length}`);
  if (own) { TLAB = 'knotes'; } else { SCREEN = 'labs'; PAGE = 'notes'; NOTE = ''; try { localStorage.setItem('fz-ntab', 'kn'); } catch (e) {} }
  render();
}
if (typeof module !== 'undefined') module.exports = { nmdParse, nmdColorTex, nmdKind };
