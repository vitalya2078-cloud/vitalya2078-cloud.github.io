/* =====================================================================
   Кабинет преподавателя: конструктор конспектов.
   Слева - текст с кнопками оформления (выделил слово - нажал «Термин»), справа - сразу готовый вид, как у курсанта:
   цвета терминов, законов и единиц, главная мысль, врезки, формулы KaTeX (подсказки букв при наведении работают сами),
   многоэтажные формулы - в окне с полем MathLive, видео - в нашей рамке-доске.
   Разметка та же, что у встроенных конспектов (notes-md.js). Курсанты получают конспекты по сети училища
   или файлом («Сохранить файл конспектов» → курсант: Конспекты → «Файл конспектов»).
   ===================================================================== */
let KNE = null, KNPV = 0;
const knId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const knTopics = () => (typeof NOTES !== 'undefined' && NOTES && NOTES.notes) ? NOTES.notes : [];
const knHasCourseVideo = p => { const x = knTopics().find(n => n.id === p); return !!(x && x.video); };
const KN_TPL = `## Главное

**Термин** - выделите слово и нажмите «Термин». Законы и единицы получают свой цвет: **закон Ома**, **ньютон**.

__Главная мысль раздела - волнистой линией.__

> **Определение.** Здесь - строгое определение.

$$F = m a$$

- первый пункт
- второй пункт`;
function knNew() { return { id: knId(), title: '', place: '', md: KN_TPL, video: null, pub: true, _new: true }; }
function knSaveOwn(A) { knSet('fz-kn-own', A); if (typeof netLocSet === 'function') { netLocSet('kdirty', true); if (typeof netSync === 'function') netSync(); } }

function vTeacherKNotes() {
  if (!NOTES && typeof notesLoad === 'function') notesLoad().then(() => { if (SCREEN === 'teacher' && TLAB === 'knotes') render(); });
  if (KNE) return knEditor();
  const A = knOwn().slice().sort((a, b) => String(b.at || '').localeCompare(String(a.at || '')));
  const net = typeof NET !== 'undefined' && NET.on;
  ui.main.innerHTML = `<div class="tpage"><div class="head"><div><h1>Конструктор конспектов</h1><p class="mute">Свои конспекты с тем же оформлением, что у встроенных: термины, законы и единицы цветом, главная мысль, определения, формулы любой сложности и видео в рамке. ${net ? 'Опубликованные конспекты курсанты получают по сети училища сами.' : 'Курсантам - по сети училища (включится сама) или файлом.'}</p></div><div class="sp"></div>
      <button class="btn line" data-t="kn-load">${ic('upload')} Открыть файл</button>
      <button class="btn line" data-t="kn-export" ${A.length ? '' : 'disabled'}>${ic('download')} Сохранить файл конспектов</button>
      <button class="btn" data-t="kn-new">${ic('plus')} Новый конспект</button></div>
    ${A.length ? `<div class="kn-list">${A.map(x => `<div class="kn-row card">
        <span class="kn-ico">${ic('notebook-pen')}</span>
        <div class="kn-rt"><b>${esc(x.title || 'Без названия')}</b><small>${esc(knPlace(x.place))}${x.video ? ` · ${ic('video')} видео` : ''} · изменён ${x.at ? new Date(x.at).toLocaleDateString('ru-RU') : '-'}</small></div>
        <button class="kn-pub ${x.pub === false ? '' : 'on'}" data-t="kn-pub" data-v="${esc(x.id)}" title="${x.pub === false ? 'Курсанты его не видят. Нажмите, чтобы опубликовать' : 'Курсанты видят его в «Конспектах». Нажмите, чтобы скрыть'}">${ic(x.pub === false ? 'eye' : 'share-2')} ${x.pub === false ? 'Скрыт' : 'Опубликован'}</button>
        <button class="btn ghost" data-t="kn-edit" data-v="${esc(x.id)}">${ic('pencil')} Изменить</button>
        <button class="btn ghost" data-t="kn-dup" data-v="${esc(x.id)}" title="Копия">${ic('copy')}</button>
        <button class="btn ghost" data-t="kn-del" data-v="${esc(x.id)}" title="Удалить">${ic('trash-2')}</button></div>`).join('')}</div>`
    : `<div class="card kn-empty">${ic('notebook-pen')}<b>Своих конспектов пока нет</b><span>Начните с готового образца: в нём уже есть раздел, термин, определение и формула - останется заменить текст.</span><button class="btn" data-t="kn-new">${ic('plus')} Создать конспект</button></div>`}</div>`;
}

/* кнопки оформления: [действие, значок, подпись, подсказка] */
const KN_TOOLS = [
  ['Текст', [['h2', 'heading', 'Раздел', 'Заголовок раздела - попадёт в содержание'], ['h3', 'heading', 'Подраздел', 'Заголовок поменьше'], ['ul', 'list', 'Список', 'Маркированный список'], ['ol', 'list-ordered', 'Нумерация', 'Нумерованный список'], ['tbl', 'table', 'Таблица', 'Таблица 2×3 - допишите строки']]],
  ['Выделение', [['tm', 'bold', 'Термин', 'Новое понятие - выделяется цветом термина'], ['lw', 'bold', 'Закон', 'Закон, правило, принцип - свой цвет'], ['un', 'bold', 'Единица', 'Единица измерения - свой цвет'], ['wv', 'sparkles', 'Главная мысль', 'Подчёркивание волной'], ['it', 'italic', 'Курсив', 'Курсив']]],
  ['Врезки', [['bdef', 'quote', 'Определение', 'Рамка «Определение»'], ['blaw', 'quote', 'Закон', 'Рамка «Закон»'], ['bwarn', 'triangle-alert', 'Важно', 'Рамка «Важно»'], ['bex', 'lightbulb', 'Пример', 'Рамка «Пример»']]],
  ['Формулы', [['fx', 'sigma', 'Формула', 'Формула любой сложности: дроби, корни, индексы, системы'], ['fxi', 'sigma', 'В строке', 'Короткая формула внутри текста']]],
];
function knEditor() {
  const E = KNE, T = knTopics(), opt = (v, t) => `<option value="${v}" ${E.place === v ? 'selected' : ''}>${esc(t)}</option>`;
  const vlabel = !E.video ? 'Без видео' : E.video.k === 'course' ? `Видеоурок курса: ${esc((T.find(n => n.id === E.video.id) || {}).title || E.video.id)}` : `Своё видео: ${esc(E.video.name || '')}`;
  ui.main.innerHTML = `<div class="tpage kne"><div class="head"><div><h1>${E._new ? 'Новый конспект' : 'Конспект'}</h1><p class="mute">Выделите слово в тексте и нажмите кнопку оформления. Справа - готовый вид, как у курсанта.</p></div><div class="sp"></div>
      <button class="btn line" data-t="kn-cancel">${ic('chevron-left')} К списку</button><button class="btn" data-t="kn-save">${ic('circle-check')} Сохранить</button></div>
    <div class="kne-g">
      <section class="card kne-ed">
        <div class="kne-f"><label class="field">Название<input id="kne-title" value="${esc(E.title)}" placeholder="Например: Импульс и закон сохранения" maxlength="120"></label>
          <label class="field">К чему относится<select id="kne-place">${opt('', 'Дополнительный материал')}<optgroup label="Темы курса">${T.filter(n => n.kind === 'topic').map(n => opt(n.id, `Тема ${n.n}. ${n.title}`)).join('')}</optgroup><optgroup label="Лабораторные работы">${T.filter(n => n.kind === 'lab').map(n => opt(n.id, `ЛР ${n.n}. ${n.title}`)).join('')}</optgroup></select></label></div>
        <div class="kne-vid"><span>${ic('video')} ${vlabel}</span><button class="btn line" data-t="kn-video">${E.video ? 'Изменить' : 'Добавить видео'}</button>${E.video ? `<button class="btn ghost" data-t="kn-novideo" title="Убрать видео">${ic('x')}</button>` : ''}</div>
        <div class="kne-tb">${KN_TOOLS.map(([g, a]) => `<div class="kne-tg"><small>${g}</small><div>${a.map(([k, i, t, h]) => `<button class="kne-b kb-${k}" data-t="kn-fmt" data-v="${k}" title="${h}">${ic(i)}<span>${t}</span></button>`).join('')}</div></div>`).join('')}</div>
        <textarea id="kne-md" spellcheck="true" placeholder="Текст конспекта…">${esc(E.md)}</textarea>
        <details class="kne-help"><summary>${ic('info')} Как это устроено</summary><p>Оформление хранится прямо в тексте: <code>## Раздел</code>, <code>**термин**</code> (цвет подберётся сам: термин, закон или единица), <code>[[lw:текст]]</code> - цвет закона явно, <code>__главная мысль__</code>, <code>*курсив*</code>, <code>&gt; **Определение.** …</code> - рамка, <code>$p = mv$</code> - формула в строке, <code>$$…$$</code> - формула отдельной строкой. В формуле искомая величина и постоянные окрашиваются сами, а при наведении на букву курсант видит, что она значит.</p></details>
      </section>
      <section class="card kne-pv"><div class="kne-pvh">${ic('eye')} Так увидит курсант</div><div class="fz-nview kne-view"><div class="fz-nmain"><div class="fz-nhead"><span class="fz-n">${esc(knPlace(E.place))}</span><h1 id="kne-ptitle">${esc(E.title || 'Без названия')}</h1></div><div id="kne-body">${knBody(E)}</div></div></div></section>
    </div></div>`;
  knPvRender();
}
function knPvRender() { const b = $('#kne-body'); if (!b) return; texRender(b); knVideoFill(b); }
function knPreview() {
  clearTimeout(KNPV); KNPV = setTimeout(() => { const b = $('#kne-body'), t = $('#kne-ptitle'); if (!b || !KNE) return;
    const cur = b.querySelector('video'), keep = cur && !cur.paused; if (keep) { const art = b.querySelector('article'); if (art) { art.outerHTML = `<article class="fz-note">${nmdParse(KNE.md, 'k' + KNE.id).html}</article>`; texRender(b); } }
    else { b.innerHTML = knBody(KNE); knPvRender(); }
    if (t) t.textContent = KNE.title || 'Без названия'; }, 220);
}
/* оформление выделенного текста в поле */
function knApply(k) {
  const ta = $('#kne-md'); if (!ta) return;
  if (k === 'fx' || k === 'fxi') return knFormula(k === 'fxi');
  const s = ta.selectionStart, e = ta.selectionEnd, v = ta.value, sel = v.slice(s, e);
  const lineStart = v.lastIndexOf('\n', s - 1) + 1;
  const wrap = (a, b, ph) => { const t = sel || ph; put(s, e, a + t + b, s + a.length, s + a.length + t.length); };
  const line = (pre, ph) => { const t = sel || ph; const nl = s > 0 && v[s - 1] !== '\n' ? '\n\n' : (s > 1 && v[s - 2] !== '\n' && s > 0 ? '\n' : ''); const txt = nl + pre + t + '\n'; put(s, e, txt, s + nl.length + pre.length, s + nl.length + pre.length + t.length); };
  function put(a, b, txt, ss, se) { ta.focus(); ta.setSelectionRange(a, b); if (!document.execCommand('insertText', false, txt)) { ta.value = v.slice(0, a) + txt + v.slice(b); } ta.setSelectionRange(ss, se); KNE.md = ta.value; knPreview(); }
  const box = { bdef: 'Определение', blaw: 'Закон', bwarn: 'Важно', bex: 'Пример' };
  switch (k) {
    case 'h2': return line('## ', 'Новый раздел');
    case 'h3': return line('### ', 'Подраздел');
    case 'ul': { const t = (sel || 'пункт').split('\n').map(x => '- ' + x.replace(/^(- |\d+\. )/, '')).join('\n'); return line('', t); }
    case 'ol': { const t = (sel || 'пункт').split('\n').map((x, i) => (i + 1) + '. ' + x.replace(/^(- |\d+\. )/, '')).join('\n'); return line('', t); }
    case 'tbl': return line('', '| Величина | Обозначение | Единица |\n|---|---|---|\n| Сила | $F$ | Н |');
    case 'tm': return wrap('[[tm:', ']]', 'термин');
    case 'lw': return wrap('[[lw:', ']]', 'закон');
    case 'un': return wrap('[[un:', ']]', 'единица');
    case 'wv': return wrap('__', '__', 'главная мысль');
    case 'it': return wrap('*', '*', 'курсив');
    default: if (box[k]) return line(`> **${box[k]}.** `, 'текст');
  }
}
/* формула: поле MathLive (дроби, корни, индексы набираются как в тетради); без MathLive - запись LaTeX с просмотром */
const KN_FXK = [['\\frac{#@}{#?}', 'a/b', 'Дробь'], ['#@^{#?}', 'x²', 'Степень'], ['#@_{#?}', 'x₁', 'Индекс'], ['\\sqrt{#@}', '√', 'Корень'], ['\\vec{#@}', 'a→', 'Вектор'], ['\\Delta', 'Δ', 'Дельта'], ['\\cdot', '·', 'Умножить'], ['\\approx', '≈', 'Приближённо'],
  ['\\int_{#?}^{#?}#?\\,dx', '∫', 'Интеграл'], ['\\sum_{i=1}^{n}#?', 'Σ', 'Сумма'], ['\\begin{cases}#?\\\\#?\\end{cases}', '{', 'Система'], ['\\left(#@\\right)', '( )', 'Скобки'],
  ['\\alpha', 'α'], ['\\beta', 'β'], ['\\gamma', 'γ'], ['\\lambda', 'λ'], ['\\mu', 'μ'], ['\\rho', 'ρ'], ['\\varphi', 'φ'], ['\\omega', 'ω'], ['\\varepsilon', 'ε'], ['\\pi', 'π']];
let KNFX = null;
function knFormula(inline) {
  const ta = $('#kne-md'), s = ta.selectionStart, e = ta.selectionEnd, sel = ta.value.slice(s, e).trim();
  const pre = sel.replace(/^\$\$?|\$\$?$/g, '').trim();
  KNFX = { s, e, inline };
  modal(inline ? 'Формула в строке' : 'Формула', `<div class="kn-fx">
      <div class="kn-fxk">${KN_FXK.map(([l, t, h]) => `<button data-t="kn-fxk" data-v="${esc(l)}" title="${h || t}">${esc(t)}</button>`).join('')}</div>
      <div id="kn-fxbox"><textarea id="kn-fxta" rows="3" placeholder="F = m a">${esc(pre)}</textarea></div>
      <div class="kn-fxpv tx d" id="kn-fxpv"></div>
      <p class="mute small">Дробь: нажмите «a/b» или наберите «/». Индекс - «_», степень - «^». Цвет искомой величины и постоянных подставится сам.</p>
      <div class="row"><button class="btn" data-t="kn-fxok">${ic('circle-check')} Вставить</button></div></div>`);
  const ta2 = $('#kn-fxta'); const pv = () => { const p = $('#kn-fxpv'); if (!p) return; p.classList.remove('ok'); p.dataset.t = nmdColorTex(knFxVal()); p.textContent = p.dataset.t; texRender(p.parentNode); };
  ta2.addEventListener('input', pv); pv();
  if (typeof mlLoad === 'function') mlLoad().then(ok => {
    if (!ok || !$('#kn-fxbox')) return;
    const mf = new MathfieldElement(); mf.id = 'kn-fxmf'; mf.className = 'kn-mf'; mf.setAttribute('math-virtual-keyboard-policy', 'manual');
    $('#kn-fxbox').prepend(mf); ta2.hidden = true; try { mf.setValue(pre); } catch (er) {}
    mf.addEventListener('input', () => { ta2.value = knTexClean(mf.getValue('latex')); pv(); }); setTimeout(() => mf.focus(), 60);
  });
  setTimeout(() => ta2.focus(), 30);
}
// MathLive пишет «d» дифференциала и «e» своими командами - KaTeX их не знает
const knTexClean = t => String(t || '').replace(/\\differentialD/g, '\\mathrm{d}').replace(/\\exponentialE/g, '\\mathrm{e}').replace(/\\imaginaryI/g, 'i').replace(/\\mathrm\{d\}\s+/g, '\\mathrm{d}').trim();
const knFxVal = () => { const mf = $('#kn-fxmf'), ta = $('#kn-fxta'); return knTexClean((mf && ta && ta.hidden) ? mf.getValue('latex') : (ta || {}).value || ''); };
function knFxInsert() {
  const tex = knFxVal(); if (!tex) { closeModal(); return; }
  const { s, e, inline } = KNFX; closeModal(); KNFX = null;
  const ta = $('#kne-md'); const v = ta.value; let txt;
  if (inline) txt = '$' + tex + '$';
  else { const before = v.slice(0, s), after = v.slice(e); txt = (before && !before.endsWith('\n\n') ? (before.endsWith('\n') ? '\n' : '\n\n') : '') + '$$' + tex + '$$' + (after.startsWith('\n\n') ? '' : after.startsWith('\n') ? '\n' : '\n\n'); }
  ta.focus(); ta.setSelectionRange(s, e); if (!document.execCommand('insertText', false, txt)) ta.value = v.slice(0, s) + txt + v.slice(e);
  KNE.md = ta.value; knPreview();
}
/* видео: видеоурок курса в нашей рамке или своё видео с компьютера */
function knVideoPick() {
  const T = knTopics().filter(n => n.video);
  modal('Видео к конспекту', `<div class="kn-vp"><p class="mute">Видео показывается вверху конспекта в рамке-доске, как у встроенных видеоуроков.</p>
      <div class="kn-vg"><b>Видеоурок курса</b>${T.map(n => `<button class="btn line ${KNE.video && KNE.video.k === 'course' && KNE.video.id === n.id ? 'on' : ''}" data-t="kn-vcourse" data-v="${n.id}">${ic('video')} ${esc((n.kind === 'topic' ? 'Тема ' : 'ЛР ') + n.n + '. ' + n.title)}</button>`).join('') || '<span class="mute">В этой сборке видеоуроков нет.</span>'}</div>
      <div class="kn-vg"><b>Своё видео</b><button class="btn" data-t="kn-vfile">${ic('upload')} Выбрать файл (MP4, WebM)</button><span class="mute small">Своё видео хранится на этом компьютере и показывается здесь. Курсантам по сети и файлом уходит текст конспекта; видеоурок курса у них есть свой.</span></div></div>`);
}
async function knVideoFile() {
  const i = document.createElement('input'); i.type = 'file'; i.accept = 'video/mp4,video/webm,video/ogg';
  i.onchange = async () => { const f = i.files && i.files[0]; if (!f) return;
    if (f.size > 1.5e9) return toast('Файл больше 1,5 ГБ - сожмите видео и попробуйте снова.', 'bad');
    toast('Сохраняю видео…'); const key = 'v' + knId();
    if (!(await knVidPut(key, f))) return toast('Не удалось сохранить видео на этом компьютере.', 'bad');
    KNE.video = { k: 'file', key, name: f.name }; KNE._vset = true; closeModal(); render(); toast(`${ic('circle-check')} Видео добавлено`); };
  i.click();
}
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-t^="kn-"]'); if (!b || SCREEN !== 'teacher') return; const d = b.dataset;
  switch (d.t) {
    case 'kn-new': KNE = knNew(); render(); ui.main.scrollTop = 0; break;
    case 'kn-edit': { const x = knOwn().find(q => q.id === d.v); if (!x) break; KNE = JSON.parse(JSON.stringify(x)); render(); ui.main.scrollTop = 0; break; }
    case 'kn-dup': { const A = knOwn(), x = A.find(q => q.id === d.v); if (!x) break; const c = JSON.parse(JSON.stringify(x)); c.id = knId(); c.title = (c.title || '') + ' (копия)'; c.pub = false; c.at = new Date().toISOString(); A.push(c); knSaveOwn(A); render(); break; }
    case 'kn-del': { const x = knOwn().find(q => q.id === d.v); if (!x) break; fzAsk(`Конспект «${esc(x.title || 'без названия')}» пропадёт и у курсантов в сети училища.`, () => { knSaveOwn(knOwn().filter(q => q.id !== x.id)); if (typeof netLocSet === 'function') { const D = netLoc('kdel', []); D.push(x.id); netLocSet('kdel', D.slice(-200)); netLocSet('kdirty', true); netSync(); } render(); }, { title: 'Удалить конспект?', yes: 'Удалить', danger: true }); break; }
    case 'kn-pub': { const A = knOwn(), x = A.find(q => q.id === d.v); if (!x) break; x.pub = x.pub === false; x.at = new Date().toISOString(); knSaveOwn(A); render(); toast(x.pub ? 'Конспект опубликован - курсанты увидят его в «Конспектах».' : 'Конспект скрыт от курсантов.'); break; }
    case 'kn-cancel': KNE = null; render(); break;
    case 'kn-save': { const E = KNE; E.title = $('#kne-title').value.trim(); E.md = $('#kne-md').value;
      if (!E.title) { toast('Впишите название конспекта.', 'bad'); $('#kne-title').focus(); break; }
      if (!E.md.trim()) { toast('Конспект пустой.', 'bad'); break; }
      const { _new, _vset, ...x } = E; x.at = new Date().toISOString(); x.by = typeof netMe === 'function' && netMe() ? netMe().fio : (lsGet('fz-net-tname', '') || 'Преподаватель');
      const A = knOwn(), i = A.findIndex(q => q.id === x.id); if (i >= 0) A[i] = x; else A.push(x); knSaveOwn(A);
      KNE = null; render(); toast(`${ic('circle-check')} Конспект «${esc(x.title)}» сохранён${x.pub !== false ? ' и опубликован' : ''}`); break; }
    case 'kn-fmt': knApply(d.v); break;
    case 'kn-fxk': { const mf = $('#kn-fxmf'); if (mf && $('#kn-fxta').hidden) { mf.executeCommand(['insert', d.v, { selectionMode: 'placeholder' }]); mf.focus(); } else { const t = $('#kn-fxta'); const ins = d.v.replace(/#@|#\?/g, ''); t.setRangeText(ins, t.selectionStart, t.selectionEnd, 'end'); t.dispatchEvent(new Event('input')); t.focus(); } break; }
    case 'kn-fxok': knFxInsert(); break;
    case 'kn-video': knVideoPick(); break;
    case 'kn-novideo': KNE.video = null; KNE._vset = true; render(); break;
    case 'kn-vcourse': KNE.video = { k: 'course', id: d.v }; KNE._vset = true; closeModal(); render(); break;
    case 'kn-vfile': knVideoFile(); break;
    case 'kn-load': pickFiles('knotes'); break;
    case 'kn-export': { const A = knOwn(); if (!A.length) break; saveFile(`Конспекты_преподавателя_${new Date().toLocaleDateString('ru-RU').replace(/\./g, '-')}.lw3`, knPack(A), 'lw3', 'Файл конспектов'); break; }
  }
});
document.addEventListener('input', e => {
  if (SCREEN !== 'teacher' || !KNE) return; const t = e.target;
  if (t.id === 'kne-md') { KNE.md = t.value; knPreview(); }
  else if (t.id === 'kne-title') { KNE.title = t.value; knPreview(); }
});
document.addEventListener('change', e => {
  if (SCREEN !== 'teacher' || !KNE || e.target.id !== 'kne-place') return;
  KNE.place = e.target.value; KNE.title = $('#kne-title').value; KNE.md = $('#kne-md').value;
  // по умолчанию - видеоурок курса в нашей рамке, если он есть у выбранной темы (пока преподаватель сам не выбрал видео)
  if (!KNE._vset) KNE.video = knHasCourseVideo(KNE.place) ? { k: 'course', id: KNE.place } : null;
  render();
});
// Ctrl+B / Ctrl+I в поле конспекта - термин и курсив; Ctrl+Enter в окне формулы - вставить
document.addEventListener('keydown', e => {
  if (SCREEN !== 'teacher' || !KNE) return;
  if (e.target && e.target.id === 'kne-md' && (e.ctrlKey || e.metaKey) && !e.shiftKey && (e.code === 'KeyB' || e.code === 'KeyI')) { e.preventDefault(); e.stopPropagation(); knApply(e.code === 'KeyB' ? 'tm' : 'it'); }
  if (KNFX && e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); knFxInsert(); }
}, true);
