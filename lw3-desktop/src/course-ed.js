/* =====================================================================
   Кабинет преподавателя: «Курс» (TODO п. 119) и «Свои лабораторные» — конструктор ЛР описанием (п. 120).
   Данные и движок — course.js; здесь только экраны кабинета.
   ===================================================================== */
/* ---------- курс: паспорт, состав, пакет ---------- */
function vTeacherCourse() {
  const P = crsPass(), B = crsBase(), c = crsGet(), offL = crsOff('labs'), offS = crsOff('sims'), offT = crsOff('topics');
  const all = [...new Set([...(B.labs || labAll()).filter(n => LABS[n]), ...labAll().filter(n => crsOwnLab(n))])], KL = crsList().filter(x => (x.kinds || []).includes(orgP().kind)), simL = SIMS.filter(x => !B.sims || B.sims.includes(x[0]));
  const fld = (k, t, wide) => `<label class="field ${wide ? 'org-w' : ''}">${t}${k === 'about' ? `<textarea class="inp" rows="2" data-crs="${k}" placeholder="${esc(P[k] || '')}" title="Пустое поле - значение встроенного курса">${esc(c[k] || '')}</textarea>` : `<input class="inp" data-crs="${k}" value="${esc(c[k] || '')}" placeholder="${esc(P[k] || '')}" autocomplete="off">`}</label>`;
  const nTk = (() => { try { return tkAllTasks().length; } catch (e) { return 0; } })(), nOwn = ldDefs().length;
  const chk = (kind, id, on, t, sub, tip = '') => `<label class="crs-i ${on ? 'on' : 'off'}" title="${esc(tip)}"><input type="checkbox" data-t="crs-tg" data-k="${kind}" data-v="${esc(String(id))}" ${on ? 'checked' : ''}>${CRS_X}<span>${t}</span>${sub ? `<small>${sub}</small>` : ''}</label>`;
  const labs = all.map(n => chk('labs', n, !offL.has(String(n)), `ЛР ${labNo(n)}. ${esc(LABS[n].short || labTitle(n))}`, crsOwnLab(n) ? 'своя' : '', labTitle(n))).join('');
  const sims = simL.map(x => chk('sims', x[0], !offS.has(x[0]), esc(x[1]))).join('');
  let tno = 0; const hrs = t => t.h ? nPl(t.h, 'час', 'часа', 'часов') : '';
  const tops = (B.topics || []).map(t => t.test === false || t.n == null ? `<div class="crs-i crs-nt" title="Раздел без отдельного теста: проходится на уроках и в конспектах"><span>${esc(t.t)}</span><small>${[hrs(t), 'без теста'].filter(Boolean).join(' · ')}</small></div>`
    : chk('topics', t.n, !offT.has(String(t.n)), `${++tno}. ${esc(t.t)}`, hrs(t), t.t)).join('');
  const tIds = (B.topics || []).filter(t => t.test !== false && t.n != null).map(t => t.n);
  const both = (kind, ids) => `<span class="crs-all"><button class="btn ghost" data-t="crs-all" data-k="${kind}" data-v="${ids.join(',')}" data-on="1" title="Включить все">все</button><button class="btn ghost" data-t="crs-all" data-k="${kind}" data-v="${ids.join(',')}" data-on="" title="${kind === 'topics' ? 'Оставить одну тему' : 'Выключить все - курс с нуля'}">ничего</button></span>`;
  const pick = KL.length > 1 ? `<div class="fz-seg crs-pk" title="${CRS_GR[orgP().kind] ? `У каждого ${CRS_GR[orgP().kind].w === 'Класс' ? 'класса' : 'курса'} своя программа. ${who('np', 1)} видят программу своего ${CRS_GR[orgP().kind].w === 'Класс' ? 'класса' : 'курса'} - его выбирают при регистрации.` : ''}">${KL.map(x => `<button class="${x.id === B.id ? 'on' : ''}" data-t="crs-pick" data-v="${esc(x.id)}" title="${esc(x.title + ' - ' + (x.for || ''))}">${esc(x.pick || x.title)}${KL.length > 3 ? '' : `<small>${esc(x.title)}</small>`}</button>`).join('')}</div>` : '';
  ui.main.innerHTML = `<div class="head"><div><h1>Курс</h1><p class="mute">${esc(P.title || 'Курс')}: ${crsTopics().length} тем · ${labNums().length} ЛР · ${simsOn().length} тренажёров · ${BANK_N} вопросов тестов · ${nTk} задач. Состав сам уходит на компьютеры ${grpW('g')} по сети ${orgW('g')}; без сети - файлом пакета.</p></div></div>
    <div class="crs-g"><div class="crs-c"><section class="fz-tile"><h2>${ic('layers')} Курс</h2>${pick}
      <div class="org-f mt">${fld('title', 'Название курса')}${fld('for', 'Для кого')}</div>
      <details class="crs-more"><summary>${ic('chevron-down')} Уровень, часы, описание</summary><div class="org-f">${fld('level', 'Уровень')}${fld('hours', 'Часы')}${fld('about', 'Описание', 1)}</div></details>
      ${c.from ? `<p class="mute small">Состав курса получен по сети ${orgW('g')} от преподавателя ${esc(c.from)}.</p>` : ''}
      <div class="crs-b crs-b2 mt" title="В пакете - паспорт, состав, свои лабораторные работы, конспекты, задачи и исправления вопросов тестов: перенести курс на другой компьютер или в другое учебное заведение"><button class="btn" data-t="crs-file">${ic('download')} Сохранить пакет</button><button class="btn line" data-t="crs-load">${ic('upload')} Открыть пакет</button></div></section>
      <section class="fz-tile"><h2>${ic('book-open')} Темы${both('topics', tIds)}</h2><div class="crs-l ${(B.topics || []).some(t => t.h) ? 'crs-hrs' : 'crs-2'}">${tops}</div></section></div>
    <section class="fz-tile"><h2>${ic('flask-conical')} Лабораторные работы${both('labs', all)}</h2><div class="crs-l crs-2">${labs}</div>
      <h2 class="mt">${ic('gauge')} Тренажёры${both('sims', simL.map(x => x[0]))}</h2><div class="crs-l crs-2">${sims}</div>
      <div class="crs-b mt"><button class="btn line" data-t="tlab" data-v="ldef">${ic('plus')} Своя лабораторная работа</button><span class="mute small">${nOwn ? `Своих работ: ${nOwn}. ` : ''}Выключенное ${who('np')} не видят: темы - в конспектах, тестах и задачах; сданное остаётся в журнале.</span></div></section></div>`;
}
document.addEventListener('change', e => { const i = e.target.closest && e.target.closest('[data-crs]'); if (!i) return; crsSet(i.dataset.crs, i.value.trim()); render(); });

/* ---------- свои лабораторные: список и конструктор ---------- */
let LDE = null, LDT = 'pass', LDCHK = null;   // черновик (id, n, src), вкладка конструктора, итог проверки
try { LDE = JSON.parse(localStorage.getItem('fz-ld-draft') || 'null'); } catch (e) { LDE = null; }
const ldDraftSave = () => { try { localStorage.setItem('fz-ld-draft', JSON.stringify(LDE)); } catch (e) {} };
const ldNextN = () => { const busy = new Set([...labAll(), ...ldDefs().map(x => x.n), ...CRS_LD.map(x => x.n)]); let n = 15; while (busy.has(n)) n++; return n; };   // встроенные работы курсов (41+) номер не отдают
const LD_PH = {
  equip: 'По строке на прибор: наименование; предел измерения; погрешность\nЛинейка измерительная; 100 см; ±1 мм\nСекундомер; 60 мин; ±0,2 с',
  prep: 'По строке на шаг (обучающийся отмечает каждый)\nЗакрепить нить с шариком в лапке штатива\nИзмерить длину маятника',
  hod: 'Ход работы для бланка отчёта - по строке на пункт',
  theory: 'Теория к работе. Абзацы - через пустую строку, **жирный** - в двух звёздочках',
  safety: 'Правила безопасности (пусто - общие правила кабинета)',
  consts: 'Постоянные - по строке: обозначение = число; название; единица\nN = 20; число колебаний',
  exps: 'Опыт: первая строка - название; число измерений,\nдальше по строке на величину: обозначение; название; единица; мин; макс; знаков после запятой\n\nВремя колебаний при разной длине нити; 4\nl; длина маятника; м; 0,1; 2; 3\nt; время 20 колебаний; с; 1; 120; 1\n\nСледующий опыт - через пустую строку',
  calc: 'Формулы обработки - по строке: обозначение = формула; название; единица; допуск в %\nT = t/N; период; с\ng_i = 4*π^2*l/T^2; ускорение; м/с²\ng = среднее(g_i); среднее g; м/с²\nΔg = полуразмах(g_i); погрешность; м/с²',
  result: 'Через запятую: g, Δg',
  graph: 'Ось X; ось Y (величины одного опыта): l; T',
  concl: 'Черновик вывода, {g} - подставится значение. Пусто - программа соберёт сама',
  admit: 'Вопрос - первая строка, «+» верный ответ, «-» неверные; вопросы через пустую строку\nЧему равен период математического маятника?\n+ T = 2π√(l/g)\n- T = 2π√(g/l)\n- T = 2πlg',
  cq: 'Контрольные вопросы защиты - так же, как допуск'
};
const LD_SAMPLE = {
  title: 'Определение ускорения свободного падения с помощью математического маятника', short: 'Математический маятник',
  aim: 'Определить ускорение свободного падения по периоду колебаний математического маятника.', sec: 'Механика', topic: '1',
  equip: 'Штатив с муфтой и лапкой; -; -\nНить с грузом (шарик); -; -\nЛинейка измерительная; 100 см; ±1 мм\nСекундомер; 60 мин; ±0,2 с',
  prep: 'Закрепить нить с шариком в лапке штатива\nПроверить, что шарик свободно качается и не задевает стол\nПодготовить секундомер',
  hod: 'Изучить теорию, сдать допуск.\nЗакрепить нить с шариком, установить длину маятника около 0,4 м.\nОтклонить шарик на 5-8° и измерить время 20 полных колебаний.\nПовторить опыт для длин около 0,6; 0,8 и 1,0 м.\nВычислить период, ускорение свободного падения, его среднее значение и погрешность.\nСделать вывод, ответить на контрольные вопросы.',
  theory: '**Математический маятник** - материальная точка на невесомой нерастяжимой нити. При малых углах отклонения (до 8-10°) колебания гармонические.\n\nПериод колебаний: T = 2π√(l/g). Отсюда g = 4π²l/T².\n\nЧтобы уменьшить погрешность, измеряют время t нескольких (N) полных колебаний: T = t/N.',
  safety: '',
  consts: 'N = 20; число колебаний в одном измерении',
  exps: 'Время 20 колебаний при разной длине нити; 4\nl; длина маятника; м; 0,1; 2; 3\nt; время 20 колебаний; с; 1; 120; 1',
  calc: 'T = t/N; период колебаний; с\ng_i = 4*π^2*l/T^2; ускорение свободного падения; м/с²; 3\ng = среднее(g_i); среднее значение g; м/с²\nΔg = полуразмах(g_i); погрешность g; м/с²; 5',
  result: 'g, Δg', graph: 'l; T', concl: '',
  admit: 'Что называют математическим маятником?\n+ Материальную точку на невесомой нерастяжимой нити\n- Любое тело на пружине\n- Груз на резиновом шнуре\n\nПо какой формуле находят период математического маятника?\n+ T = 2π√(l/g)\n- T = 2π√(g/l)\n- T = 2πlg\n\nЗачем измеряют время 20 колебаний, а не одного?\n+ Чтобы уменьшить погрешность измерения периода\n- Так быстрее\n- Одно колебание измерить нельзя\n\nНа какой угол отклоняют маятник?\n+ На малый, 5-8°\n- На 45°\n- На 90°\n\nОт чего отсчитывают длину маятника?\n+ От точки подвеса до центра шарика\n- От стола до шарика\n- От точки подвеса до низа шарика',
  cq: 'Как зависит период маятника от массы груза?\n+ Не зависит\n- Растёт с массой\n- Убывает с массой\n\nКак изменится период, если длину нити увеличить в 4 раза?\n+ Увеличится в 2 раза\n- Увеличится в 4 раза\n- Не изменится\n\nПочему колебания маятника затухают?\n+ Из-за сопротивления воздуха и трения в подвесе\n- Из-за силы тяжести\n- Из-за упругости нити\n\nКак найти g по графику зависимости T² от l?\n+ g = 4π²/k, где k - угловой коэффициент прямой\n- g равно угловому коэффициенту\n- По графику g найти нельзя\n\nГде на флоте используют маятник?\n+ В кренометре - указателе крена судна\n- В эхолоте\n- В магнитном компасе'
};
function vTeacherLdef() {
  if (LDE) return ldEditor();
  const L = ldDefs().slice().sort((a, b) => a.n - b.n), offL = crsOff('labs');
  const row = x => { const C = ldCompile(x.src), ok = !C.errs.length;
    return `<div class="ld-r"><span class="ld-n">ЛР ${x.n}</span><div><b>${esc(C.title || 'Без названия')}</b><small class="mute">${ok ? `${C.exps.length} оп. · ${C.calc.length} формул · допуск ${C.admit.length} · защита ${C.cq.length}${offL.has(String(x.n)) ? ' · выключена в курсе' : ''}` : `<span class="bad">ошибок в описании: ${C.errs.length} - ${who('np')} работу не видят</span>`}</small></div>
      <button class="btn line" data-t="ld-edit" data-v="${esc(x.id)}">${ic('pencil')} Изменить</button><button class="btn ghost" data-t="ld-del" data-v="${esc(x.id)}" title="Удалить">${ic('trash-2')}</button></div>`; };
  ui.main.innerHTML = `<div class="head"><div><h1>Курс</h1><p class="mute">Своя лабораторная работа описанием - без программиста: цель, оборудование, теория, опыты с таблицами, формулы обработки, допуск и защита. Программа проводит её как остальные работы: проверяет записи и расчёты ${who('gp')}, собирает отчёт.</p></div></div>
    <div class="fz-pgrid"><section class="fz-tile"><h2>${ic('flask-conical')} Свои лабораторные работы</h2>${L.length ? `<div class="ld-list">${L.map(row).join('')}</div>` : '<p class="mute">Своих работ пока нет.</p>'}
      <div class="crs-b mt"><button class="btn" data-t="ld-new">${ic('plus')} Новая работа</button><button class="btn line" data-t="ld-sample">${ic('copy')} Начать с образца</button></div></section>
    <section class="fz-tile"><h2>${ic('circle-help')} Как это устроено</h2><ol class="ld-how">
      <li>Опыт - таблица измерений: ${who('n')} снимает показания на настоящей установке и записывает их; программа проверяет, что число в пределах прибора.</li>
      <li>Обработка - формулы преподавателя: ${who('n')} считает сам, программа сверяет его числа со своими (допуск в процентах). Готовых расчётных столбцов нет.</li>
      <li>Допуск и защита - вопросы с вариантами; на каждой попытке свой порядок.</li>
      <li>Отчёт по бланку ${depW('g')}, сводка «что рассказать на защите», файл работы для журнала - как у ЛР 1-14.</li>
      <li>Работа уходит на компьютеры ${grpW('g')} вместе с составом курса - по сети или файлом пакета курса.</li></ol></section></div>`;
}
function ldEditor() {
  const s = LDE.src, ta = (k, t, rows = 6) => `<label class="field">${t}<textarea class="inp ld-ta" rows="${rows}" data-ld="${k}" placeholder="${esc(LD_PH[k] || '')}" spellcheck="false">${esc(s[k] || '')}</textarea></label>`;
  const inp = (k, t, ph = '') => `<label class="field">${t}<input class="inp" data-ld="${k}" value="${esc(s[k] || '')}" placeholder="${esc(LD_PH[k] || ph)}" autocomplete="off"></label>`;
  const topics = `<label class="field">Тема курса<select class="inp" data-ld="topic"><option value="">- без темы -</option>${[...new Set([...crsTopics(), 1, 2, 3, 4, 5, 6, 7, 8, 9])].map(n => `<option value="${n}" ${+s.topic === n ? 'selected' : ''}>${n < 10 ? n + '. ' : ''}${esc(tpTitle(n))}</option>`).join('')}</select></label>`;
  const tabs = [['pass', 'Паспорт и теория'], ['exp', 'Опыты и обработка'], ['qs', 'Допуск и защита']];
  const body = LDT === 'exp' ? `<div class="ld-g">${ta('consts', 'Постоянные', 3)}${ta('exps', 'Опыты и таблицы измерений', 9)}</div><div class="ld-g">${ta('calc', 'Обработка: формулы', 6)}<div>${inp('result', 'Результат работы')}${inp('graph', 'График (необязательно)')}${ta('concl', 'Черновик вывода (необязательно)', 2)}</div></div>`
    : LDT === 'qs' ? `<div class="ld-g">${ta('admit', 'Допуск: вопросы с вариантами (не меньше 4)', 17)}${ta('cq', 'Защита: контрольные вопросы (не меньше 4)', 17)}</div>`
    : `<div class="ld-g3">${inp('title', 'Название работы', 'Например: Определение ускорения свободного падения')}${inp('short', 'Краткое название', 'Пусто - первые слова названия')}${inp('aim', 'Цель работы', 'Определить …')}${inp('sec', 'Раздел', 'Механика')}${topics}</div>
      <div class="ld-g">${ta('equip', 'Оборудование', 4)}${ta('prep', 'Подготовка установки', 4)}</div><div class="ld-g">${ta('theory', 'Теория', 6)}<div>${ta('hod', 'Ход работы', 3)}${ta('safety', 'Безопасность', 2)}</div></div>`;
  const R = LDCHK, chk = !R ? `<p class="mute small">«Проверить» - программа разберёт описание и покажет, что поправить.</p>`
    : R.errs.length ? `<div class="ld-err"><b>${ic('triangle-alert')} Поправьте (${R.errs.length}):</b><ul>${R.errs.slice(0, 8).map(e => `<li>${esc(e)}</li>`).join('')}</ul>${R.errs.length > 8 ? `<p class="small">и ещё ${R.errs.length - 8}</p>` : ''}</div>`
    : `<p class="pill ok">${ic('circle-check')} Описание верное: опытов ${R.exps.length}, формул ${R.calc.length}, вопросов допуска ${R.admit.length}, защиты ${R.cq.length}</p>`;
  ui.main.innerHTML = `<div class="ld-top"><div class="head"><div><h1>Курс</h1><p class="mute">Лабораторная работа № ${LDE.n}${s.title ? ` · ${esc(s.title)}` : ''}: описание сохраняется по мере ввода как черновик.</p></div>
      <div class="sp"></div><div class="crs-b"><button class="btn line" data-t="ld-check">${ic('circle-check')} Проверить</button><button class="btn" data-t="ld-save">${ic('download')} Сохранить в курс</button><button class="btn ghost" data-t="ld-close">${ic('x')} Закрыть</button></div></div>
    <div class="ttabs mb">${tabs.map(([k, t]) => `<button data-t="ld-tab" data-v="${k}" class="${LDT === k ? 'on' : ''}">${t}</button>`).join('')}</div></div>
    <section class="card ld-ed">${body}<div class="ld-chk mt">${chk}</div></section>`;
}
document.addEventListener('input', e => {
  const i = e.target.closest && e.target.closest('[data-ld]'); if (!i || !LDE) return;
  LDE.src[i.dataset.ld] = i.value; ldDraftSave();
});
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-t]'); if (!b || SCREEN !== 'teacher') return; const d = b.dataset;
  switch (d.t) {
    case 'crs-tg': if (!crsToggle(d.k, d.v)) toast('Хотя бы одна тема должна остаться в курсе: из неё тесты и итоговый экзамен.', 'bad'); render(); break;
    case 'crs-all': crsAll(d.k, d.v.split(',').filter(Boolean), !!d.on); render(); break;
    case 'crs-pick': if (d.v !== crsBase().id) { crsPick(d.v); render(); } break;   // у каждого курса свой состав: переключение ничего не сбрасывает
    case 'crs-file': { let notes = '', tasks = ''; try { const kn = knOwn(); if (kn.length) notes = knPack(kn); } catch (er) {} try { const tb = tbDefs(); if (tb.length) tasks = tkPackDefs(tb); } catch (er) {}
      const ex = {}; if (notes) ex.notes = notes; if (tasks) ex.tasks = tasks; try { if (Object.keys(qfOwn().q).length) ex.qfix = qfPack(); } catch (er) {} saveFile(`Курс ${safeName(crsPass().title || 'курс')}.lw3`, crsFileText(Object.keys(ex).length ? ex : null)); break; }
    case 'crs-load': pickFiles('course'); break;
    case 'ld-new': LDE = { id: 'ld' + Date.now().toString(36), n: ldNextN(), src: {} }; LDT = 'pass'; LDCHK = null; ldDraftSave(); render(); break;
    case 'ld-sample': LDE = { id: 'ld' + Date.now().toString(36), n: ldNextN(), src: Object.assign({}, LD_SAMPLE) }; LDT = 'pass'; LDCHK = null; ldDraftSave(); render(); break;
    case 'ld-edit': { const x = ldDefs().find(y => y.id === d.v); if (!x) break; LDE = { id: x.id, n: x.n, src: Object.assign({}, x.src) }; LDT = 'pass'; LDCHK = null; ldDraftSave(); render(); break; }
    case 'ld-del': { const x = ldDefs().find(y => y.id === d.v); if (!x) break;
      fzAsk(`Работа «${esc(ldCompile(x.src).title || 'без названия')}» пропадёт из курса у всех ${who('gp')}. Сданные файлы работ останутся.`, () => { const c = Object.assign({}, crsGet()); c.labs = (c.labs || []).filter(y => y.id !== x.id); crsSave(c); render(); toast('Работа удалена из курса'); }, { title: 'Удалить работу?', yes: 'Удалить' }); break; }
    case 'ld-tab': LDT = d.v; render(); break;
    case 'ld-check': LDCHK = ldCompile(LDE.src); render(); break;
    case 'ld-save': { const C = ldCompile(LDE.src); LDCHK = C;
      if (C.errs.length) { render(); toast(`В описании ошибок: ${C.errs.length}. Работа не сохранена.`, 'bad'); break; }
      const c = Object.assign({}, crsGet()), L = (c.labs || []).filter(y => y.id !== LDE.id && y.n !== LDE.n);
      L.push({ id: LDE.id, n: LDE.n, at: new Date().toISOString(), src: Object.assign({}, LDE.src) }); c.labs = L; crsSave(c);
      toast(`${ic('circle-check')} ЛР № ${LDE.n} «${esc(C.short)}» сохранена в курс`, 'ok'); LDE = null; LDCHK = null; ldDraftSave(); render(); break; }
    case 'ld-close': LDE = null; LDCHK = null; ldDraftSave(); render(); break;
  }
});
