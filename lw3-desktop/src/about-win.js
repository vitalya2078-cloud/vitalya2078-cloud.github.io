/* =====================================================================
   «Физпрактикум» для Windows: «О программе», разработчики, правовая информация, лицензионное соглашение.
   Общий код (app-core.js) не меняется — здесь Windows-версия заменяет его функции и окна.
   Текст соглашения — src-tauri/license.txt (он же в установщике), build.py подставляет его в EULA_TXT.
   ===================================================================== */
const AUTHORS = {
  owners: ['Кравченко Виталий Артурович', 'Соколов Василий Владимирович', 'Шевченко Александр Владимирович'],
  short: 'Кравченко В.А., Соколов В.В., Шевченко А.В.',
  // титры: роль, звание (полностью), ФИО
  devs: [
    ['Главный разработчик', 'гвардии старший матрос', 'Кравченко Виталий Артурович'],
    ['Разработчик', 'старший матрос', 'Соколов Василий Владимирович'],
    ['Графический дизайнер', 'ефрейтор', 'Шевченко Александр Владимирович'],
    ['Гейм-дизайнер', 'сержант', 'Сарычев Святослав Юрьевич'],
    ['Поддержка проекта', 'младший сержант', 'Кумов Александр Витальевич'],
  ],
  devsNote: 'Курсанты 103 класса 1 факультета',
  adviser: 'Жидкова Екатерина Юрьевна', adviserShort: 'к.т.н., доцент Жидкова Е.Ю.',
  adviserFull: 'кандидат технических наук, доцент кафедры физики и общетехнических дисциплин',
};
ORG.copy = '© 2026 ЧВВМУ им. П.С. Нахимова, кафедра физики и общетехнических дисциплин';
const ORG_GEN = 'Черноморского высшего военно-морского училища имени П.С. Нахимова';

/* титры: роль, звание и ФИО; научный руководитель - отдельной строкой */
const devsList = () => `<div class="ab2-devs">${AUTHORS.devs.map(([role, rank, n]) => `<div class="ab2-dev">${ava(n)}<span><small>${esc(role)}</small><b>${esc(n)}</b><i>${esc(rank)}</i></span></div>`).join('')}</div>
  <div class="ab2-sep">Научный руководитель и консультант</div>
  <div class="ab2-dev">${ava(AUTHORS.adviser)}<span><b>${esc(AUTHORS.adviser)}</b><i>${esc(AUTHORS.adviserFull)}</i></span></div>`;

/* «О программе»: слева - программа, версия, обновление и документы, училище; справа - разработчики */
function aboutHtml() {
  const patched = FZPATCH && FZPATCH.patched;
  const upd = IS_TAURI ? `<div class="ab2-btns"><button class="btn pri" data-fz="upd-file">${ic('download')} Установить обновление из файла</button>${patched ? `<button class="btn line" data-fz="upd-back">${ic('rotate-ccw')} Вернуть версию ${esc(FZPATCH.base)}</button>` : ''}</div>` : '';
  return `<div class="fz-about fz-ab2">
    <div class="ab2-l">
      <section class="ab2-card ab2-app">
        <div class="ab2-head">${LOGO}<div><h1>Физпрактикум</h1><p>Виртуальный лабораторный практикум по физике</p></div></div>
        <p class="ab2-ver"><b>Версия ${esc(APP_VER)}</b><span class="fz-ver-s">${patched ? `обновление; программа ${esc(FZPATCH.base)}` : ''}</span></p>
        ${upd}
        <div class="ab2-docs"><button class="btn ghost" data-fz="legal">${ic('scale')} Правовая информация</button><button class="btn ghost" data-fz="eula">${ic('file-text')} Лицензионное соглашение</button></div>
      </section>
      <section class="ab2-card ab2-org">
        <p class="fz-ab-org">${esc(ORG.school)}</p><p class="fz-ab-dept">${esc(ORG.dept)}</p>
        <p>Лабораторные работы, конспекты и видеоуроки, практические занятия, тесты и экзамены, справочник и тренажёр РБМК - на компьютерах училища, без интернета. Виртуальная лаборатория не заменяет занятия с преподавателем: она помогает подготовиться и прийти на защиту готовым.</p>
        <p class="ab2-copy">${esc(ORG.copy)}</p>
      </section>
    </div>
    <section class="ab2-card ab2-r"><p class="fz-h">Разработчики</p><p class="ab2-note">${esc(AUTHORS.devsNote)}</p>${devsList()}</section>
  </div>`;
}
const devsWin = () => `<div class="fz-devlist ab2-win">${devsList()}</div>`;
const legalWin = () => `<div class="fz-legal">
  <p><b>Правообладатели.</b> ${AUTHORS.owners.map(esc).join(', ')}.</p>
  <p><b>Научный руководитель и консультант.</b> ${esc(AUTHORS.adviser)}, ${esc(AUTHORS.adviserFull)}.</p>
  <p><b>Назначение.</b> Программа разработана для учебного процесса ${ORG_GEN}. Порядок использования определяет кафедра физики и общетехнических дисциплин. Вне училища программой можно пользоваться только с разрешения кафедры.</p>
  <p><b>Учебные материалы.</b> Лабораторные работы выполнены по методическим указаниям кафедры, вопросы тестов предоставлены кафедрой. Конспекты и видеоуроки подготовлены для программы и предназначены только для учебных целей.</p>
  <p><b>Данные.</b> Учётные записи, пароли (в виде хеша) и результаты хранятся на этом компьютере. Преподавателю результаты передаются файлом или по локальной сети училища: имя, класс, сообщения чата, оценки журнала, сводка входного и выходного контроля и баллов экзаменов. Пароли и подробные ответы по сети не передаются, за пределы сети училища данные не уходят. Если компьютер подключён к интернету, программа только узнаёт у GitHub номер новой версии, без данных пользователей. Файлы результатов защищены цифровой подписью: программа сразу видит, если результат изменён.</p>
  <p><b>Озвучка видеоуроков.</b> Синтезатор речи Piper (лицензия MIT), голос «Irina» из открытого набора голосов Piper.</p>
  <p><b>Сторонние компоненты.</b> KaTeX (MIT), MathLive (MIT), TweetNaCl (общественное достояние), шрифты Golos UI и STIX Two (SIL Open Font License 1.1), значки Lucide (ISC), распознавание текста Tesseract.js и Tesseract OCR с языковыми данными tessdata (Apache License 2.0). Среда Microsoft Edge WebView2 распространяется по условиям лицензии Microsoft.</p>
  <p><b>Вопросы.</b> Кафедра физики и общетехнических дисциплин ${ORG_GEN}.</p>
  <p><button class="btn line" data-fz="eula">Лицензионное соглашение</button></p></div>`;
/* соглашение из текста: заголовки разделов «N. …», пункты «N.N. …», списки «- …» */
function eulaHtml() {
  const L = String(typeof EULA_TXT === 'string' ? EULA_TXT : '').replace(/\r/g, '').split('\n'); let h = '', ul = false;
  const close = () => { if (ul) { h += '</ul>'; ul = false; } };
  L.forEach((ln, i) => { const t = ln.trim(); if (!t) { close(); return; }
    if (i === 0) h += `<h3 class="fz-eu-t">${esc(t)}</h3>`;
    else if (i < 4) h += `<p class="fz-eu-s">${esc(t)}</p>`;
    else if (/^\d+\.\s/.test(t)) { close(); h += `<h4>${esc(t)}</h4>`; }
    else if (/^- /.test(t)) { if (!ul) { h += '<ul>'; ul = true; } h += `<li>${esc(t.slice(2))}</li>`; }
    else { close(); h += `<p>${esc(t)}</p>`; } });
  close(); return `<div class="fz-eula">${h}</div>`;
}
// окна «Разработчики», «Правовая информация», «Лицензионное соглашение» — раньше обработчика общего кода
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-fz="devs"],[data-fz="legal"],[data-fz="eula"]'); if (!b) return;
  e.stopImmediatePropagation(); e.preventDefault();
  const v = b.dataset.fz;
  if (v === 'devs') fzModal('Разработчики', devsWin());
  else if (v === 'legal') fzModal('Правовая информация', legalWin());
  else fzModal('Лицензионное соглашение', eulaHtml());
}, true);
