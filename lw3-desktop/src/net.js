/* ---------- Сеть училища: журнал успеваемости и чат кафедры ----------
   Обмен - по локальной сети училища (LAN), без общей папки и без интернета. Программы находят друг друга сами:
   каждая раз в несколько секунд объявляет себя широковещательным пакетом в своей подсети, а данные забирает у соседей напрямую.
   Сетевой модуль - в самой программе для Windows (команды lan_status / lan_put / lan_files). Как только он есть
   и компьютер в сети училища, журнал и чат включаются сами; нет сети - работает последняя копия,
   а всё, что выставил преподаватель или написал курсант, хранится на компьютере и уходит, когда сеть появится.

   Каждый раздаёт ТОЛЬКО свои данные (никто не правит чужое):
     fzn-u-<id>.lw3          - участник: имя, класс, роль, его сообщения (последние 300)
     fzn-j-<класс>-<id>.lw3  - журнал класса от одного преподавателя: колонки (за что), баллы 0-100, комментарии
     fzn-k-<id>.lw3, fzn-p-<id>.lw3 - конспекты и план занятий преподавателя
   Курсант собирает журнал своего класса у всех преподавателей. Файлы преподавателя сетевой модуль подписывает
   Ed25519 ключом из пароля кафедры (TSEED в teacher.js) и без верной подписи не принимает: курсант не разошлёт
   поддельный журнал. Каждый компьютер хранит и раздаёт копии всех файлов, так журнал доходит и при выключенном
   компьютере преподавателя. Сверх того журнал подписан ключом самого преподавателя (sig): если копию подменили -
   преподаватель видит предупреждение.
   В браузере сети нет; для проверки экранов есть демо-режим (fz-net-demo). */

const NET = { lan: false, lanErr: '', peers: 0, on: false, demo: false, users: {}, jrn: {}, at: 0, err: '', t: 0, sig: '' };
const netTL = () => (typeof TLAB !== 'undefined' ? TLAB : '');
const NET_POLL = { chat: 6000, other: 40000 };
const netKeyOf = (fio, group) => String(fio || '').trim().toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ') + '|' + String(group || '').trim().toLowerCase();
const netId = s => sha256(s).slice(0, 16);
const netGroup = g => String(g || '').trim();
const netSafe = s => String(s).toLowerCase().replace(/[^a-zа-я0-9]+/gi, '').slice(0, 24) || 'x';
/* шкала училища: до 60 - «2», 60-74 - «3», 75-89 - «4», 90-100 - «5» */
const netGrade = s => s == null || s === '' ? null : s >= 90 ? 5 : s >= 75 ? 4 : s >= 60 ? 3 : 2;
const NET_KINDS = [['lab', 'Лабораторная работа'], ['adm', 'Допуск'], ['def', 'Защита'], ['exam', 'Экзамен'], ['test', 'Контрольная'], ['task', 'Практическое занятие'], ['oral', 'Устный ответ'], ['other', 'Другое']];
const netKind = k => (NET_KINDS.find(x => x[0] === k) || NET_KINDS[NET_KINDS.length - 1])[1];

/* ---------- кто я в сети ---------- */
function netMe() {
  if (SCREEN === 'teacher' || (typeof TEACHER_NET !== 'undefined' && TEACHER_NET)) {
    const fio = lsGet('fz-net-tname', '') || 'Преподаватель';
    let sec = lsGet('fz-net-tsec', ''); if (!sec) { sec = netId(Date.now() + ':' + Math.random()); lsSet('fz-net-tsec', sec); }
    return { role: 't', fio, group: '', key: netKeyOf(fio, '#t'), id: netId('t|' + netKeyOf(fio, '')), sec };
  }
  if (!PROFILE) return null;
  const key = netKeyOf(PROFILE.fio, PROFILE.group);
  return { role: 's', fio: PROFILE.fio, group: netGroup(PROFILE.group), key, id: netId('s|' + key) };
}

/* ---------- хранилище: локальная сеть (модуль программы) или демо (браузер, для проверки) ---------- */
const NETFS = {
  async list() {
    if (NET.demo) { let m = {}; try { m = JSON.parse(localStorage.getItem('fz-net-demo-fs') || '{}'); } catch (e) {} return Object.entries(m); }
    return tauri('lan_files');
  },
  async write(name, text) {
    if (NET.demo) { let m = {}; try { m = JSON.parse(localStorage.getItem('fz-net-demo-fs') || '{}'); } catch (e) {} m[name] = text; try { localStorage.setItem('fz-net-demo-fs', JSON.stringify(m)); } catch (e) {} return name; }
    // файлы преподавателя (журнал, конспекты, план) сетевой модуль подписывает ключом кафедры; без ключа (не входили с паролем) - не отправляются
    const sign = /^fzn-[jkp]-/.test(name) ? (typeof TSEED !== 'undefined' ? TSEED : '') : '';
    if (/^fzn-[jkp]-/.test(name) && !sign) return null;
    return tauri('lan_put', { name, contents: text, sign });
  }
};

/* ---------- локальные копии: свои сообщения, журналы преподавателя, последняя копия сети ---------- */
const netLoc = (k, d) => { try { const v = localStorage.getItem('fz-net:' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
const netLocSet = (k, v) => { try { localStorage.setItem('fz-net:' + k, JSON.stringify(v)); } catch (e) {} };
function netMyFile() {   // свой файл участника
  const me = netMe(); if (!me) return null;
  let msgs = netLoc('msgs:' + me.id, []);
  const prev = (NET.users[me.id] || {}).msgs || []; if (prev.length) { const ids = new Set(msgs.map(m => m.id)); msgs = prev.filter(m => !ids.has(m.id)).concat(msgs).sort((a, b) => String(a.ts).localeCompare(String(b.ts))); }
  msgs = msgs.slice(-300);
  // курсант: сводка входного контроля и лучшие баллы экзаменов — преподаватель видит динамику без файлов (entry.js)
  const es = me.role === 's' && typeof entryNetSum === 'function' ? entryNetSum() : null, ad = me.role === 's' && typeof asgNetDone === 'function' ? asgNetDone() : null;
  return { name: `fzn-u-${me.id}.lw3`, body: Object.assign({ v: 1, kind: 'fzn-user', id: me.id, role: me.role, fio: me.fio, group: me.group, at: new Date().toISOString(), msgs }, me.role === 's' ? { now: netNow() } : {}, ad ? { asg: ad } : {}, es && es.entry ? Object.assign({ entry: es.entry, res: es.res }, es.exit ? { exit: es.exit } : {}) : {}, me.role === 's' && typeof qrMine === 'function' && PROFILE && qrMine().length ? { qrep: qrMine().slice(-50).map(({ id, why, t, at }) => ({ id, why, t, at })) } : {}) };
}
/* журнал преподавателя по классу: { group, cols:[{id,title,kind,topic,date,due}], marks:{studentKey:{colId:{s,why,at}}}, roster:[{key,fio}], open } */
const netTJ = g => netLoc('tj:' + g, null) || { group: g, cols: [], marks: {}, roster: [], open: true, at: '' };
function netTJSave(j) {
  j.at = new Date().toISOString(); netLocSet('tj:' + j.group, j);
  const gs = netLoc('tjg', []); if (!gs.includes(j.group)) { gs.push(j.group); netLocSet('tjg', gs); }
  netLocSet('dirty', true); netSync();
}
const netJSig = (j, sec) => sha256(JSON.stringify([j.group, j.cols, j.marks, j.roster, j.open, j.by]) + '|' + sec);

/* ---------- синхронизация: отдать свои данные, собрать данные соседей ---------- */
let NETBUSY = false;
async function netSync(force) {
  if (NETBUSY || !(NET.lan || NET.demo)) return; NETBUSY = true;
  try {
    const me = netMe();
    const list = await NETFS.list(), users = {}, jrn = {}, kn = {}, pl = {}, asg = {}, qf = {}; let og = null, cg = null;
    for (const [name, text] of list) {
      if (!/^fzn-/.test(name)) continue;
      let d; try { d = JSON.parse(text); } catch (e) { continue; }
      if (d.kind === 'fzn-user' && d.id) users[d.id] = d;
      else if (d.kind === 'fzn-plan' && d.tid) { if (!d.del) pl[d.tid] = d; }
      else if (d.kind === 'fzn-asg' && d.tid) asg[d.tid] = d;
      else if (d.kind === 'fzn-qfix' && d.tid && typeof qfSig === 'function' && d.sig === qfSig(d)) qf[d.tid] = d;   // исправления вопросов тестов (qfix.js)
      else if (d.kind === 'fzn-org' && d.tid && d.sig === orgSig(d)) { if (!og || String(d.at || '') > String(og.at || '')) og = d; }   // профиль учебного заведения (app-core.js)
      else if (d.kind === 'fzn-course' && d.tid && typeof crsSig === 'function' && d.sig === crsSig(d)) { if (!cg || String(d.at || '') > String(cg.at || '')) cg = d; }   // состав курса и свои ЛР (course.js)
      else if (d.kind === 'fzn-note' && d.id) { const c = kn[d.id]; if (!c || String(d.at || '') >= String(c.at || '')) kn[d.id] = d; }
      else if (d.kind === 'fzn-journal' && d.group) {
        const g = netGroup(d.group).toLowerCase(); (jrn[g] = jrn[g] || []).push(d);
        if (me && me.role === 't' && d.tid === me.id && !netLoc('tj:' + netGroup(d.group), null)) {   // новый компьютер преподавателя: забрать свой журнал из сети
          const j = Object.assign({}, d); delete j.v; delete j.kind; delete j.sig; netLocSet('tj:' + j.group, j);
          const gs = netLoc('tjg', []); if (!gs.includes(j.group)) { gs.push(j.group); netLocSet('tjg', gs); }
        } else if (me && me.role === 't' && d.tid === me.id && d.sig !== netJSig(d, me.sec)) NET.err = `Копия журнала ${grpW('g')} ${d.group} в сети отличается от вашей - похоже, её подменили. Ваша копия на этом компьютере верная и при следующей синхронизации заменит подменённую.`;
      }
    }
    const sig = sha256(JSON.stringify([Object.values(users).map(u => [u.id, u.at, u.msgs.length]), Object.values(jrn).flat().map(j => [j.tid, j.at]), Object.values(kn).map(k => [k.id, k.at]), Object.values(pl).map(x => [x.tid, x.at]), Object.values(asg).map(x => [x.tid, x.at])]));
    const changed = sig !== NET.sig; NET.sig = sig;
    // сетевой модуль: сколько компьютеров с программой видно сейчас (без соседей - работаем с копиями на этом компьютере)
    if (!NET.demo) { try { NET.peers = +((await tauri('lan_status', { pk: TEACHER_PW.lanpk || '' })) || {}).peers || 0; } catch (e) { NET.peers = 0; } }
    const qfCh = JSON.stringify(Object.values(qf).map(x => [x.tid, x.at])) !== JSON.stringify(Object.values(NET.qfix || {}).map(x => [x.tid, x.at]));
    NET.users = users; NET.jrn = jrn; NET.knotes = kn; NET.plans = pl; NET.asg = asg; NET.qfix = qf; if (qfCh && typeof qfApply === 'function' && typeof BANK !== 'undefined' && BANK) qfApply();
    const orgCh = (!!og && orgFromNet(og)) | (!!cg && typeof crsFromNet === 'function' && crsFromNet(cg));   // преподаватель сменил тип или название заведения - слова и шапка меню меняются сразу NET.on = NET.demo || NET.peers > 0; NET.at = Date.now();
    // отдать свои данные - после чтения сети, чтобы на новом компьютере не затереть свои прежние сообщения
    const first = !!me && NET.sent !== me.id; if (me) NET.sent = me.id;
    // курсант: «где я сейчас» изменилось или 2 минуты не отмечался - отдать свой файл («Класс сейчас» у преподавателя)
    const nowS = me && me.role === 's' ? JSON.stringify(netNow()) : '', beat = !!nowS && (nowS !== NET.nowSent || Date.now() - (NET.beat || 0) > 120000);
    if (me && (force || first || beat || netLoc('dirty', false))) {
      if (nowS) { NET.nowSent = nowS; NET.beat = Date.now(); }
      const f = netMyFile(); if (f) await NETFS.write(f.name, JSON.stringify(f.body));
      if (me.role === 't') for (const g of netLoc('tjg', [])) {
        const j = netTJ(g); j.by = me.fio; j.tid = me.id; j.sig = netJSig(j, me.sec);
        await NETFS.write(`fzn-j-${netSafe(g)}-${me.id}.lw3`, JSON.stringify(Object.assign({ v: 1, kind: 'fzn-journal' }, j)));
      }
      netLocSet('dirty', false);
    }
    // конспекты преподавателя: опубликованные - в сеть, снятые с публикации и удалённые - отметкой «удалён»
    if (me && me.role === 't' && (force || first || netLoc('kdirty', false)) && typeof knOwn === 'function') {
      for (const x of knOwn()) { const del = x.pub === false; const { pub, ...b } = x;
        await NETFS.write(`fzn-k-${netSafe(x.id)}.lw3`, JSON.stringify(Object.assign({ v: 1, kind: 'fzn-note', tid: me.id }, del ? { id: x.id, del: true, at: x.at } : b))); }
      for (const id of netLoc('kdel', [])) await NETFS.write(`fzn-k-${netSafe(id)}.lw3`, JSON.stringify({ v: 1, kind: 'fzn-note', tid: me.id, id, del: true, at: new Date().toISOString() }));
      netLocSet('kdirty', false);
    }
    // план занятий преподавателя (plan.js): курсанты видят его во вкладке «На этой неделе»
    if (me && me.role === 't' && (force || first || netLoc('pdirty', false)) && typeof plLocal === 'function') {
      const p = plLocal(); await NETFS.write(`fzn-p-${me.id}.lw3`, JSON.stringify(p ? Object.assign({ v: 1 }, JSON.parse(plPack(p)), { kind: 'fzn-plan', tid: me.id, by: p.by || me.fio }) : { v: 1, kind: 'fzn-plan', tid: me.id, del: true, at: new Date().toISOString() }));
      netLocSet('pdirty', false);
    }
    // задания преподавателя (asg.js): классу или курсанту, со сроком
    if (me && me.role === 't' && (force || first || netLoc('adirty', false)) && typeof asgOwn === 'function') {
      await NETFS.write(`fzn-a-${me.id}.lw3`, JSON.stringify({ v: 1, kind: 'fzn-asg', tid: me.id, by: me.fio, at: new Date().toISOString(), list: asgOwn().filter(x => !x.del) }));
      netLocSet('adirty', false);
    }
    // исправления вопросов тестов преподавателя (qfix.js): всем курсантам
    if (me && me.role === 't' && (force || first || netLoc('qdirty', false)) && typeof qfOwn === 'function') {
      const d = { v: 1, kind: 'fzn-qfix', tid: me.id, by: me.fio, at: new Date().toISOString(), q: qfOwn().q }; d.sig = qfSig(d);
      await NETFS.write(`fzn-q-${me.id}.lw3`, JSON.stringify(d)); netLocSet('qdirty', false);
    }
    // профиль учебного заведения (вкладка «Учебное заведение»): на компьютеры класса
    if (me && me.role === 't' && (force || first || netLoc('odirty', false))) {
      const o = store.get(ORG_KEY, null);
      if (o && o.at && !o.from) { const d = { v: 1, kind: 'fzn-org', tid: me.id, by: me.fio, at: o.at, org: o }; d.sig = orgSig(d); await NETFS.write(`fzn-o-${me.id}.lw3`, JSON.stringify(d)); }
      netLocSet('odirty', false);
    }
    // состав курса и свои лабораторные работы (вкладка «Курс»): на компьютеры класса
    if (me && me.role === 't' && (force || first || netLoc('cdirty', false)) && typeof CRS_KEY !== 'undefined') {
      const c = store.get(CRS_KEY, null);
      if (c && c.at && !c.from) { const d = { v: 1, kind: 'fzn-course', tid: me.id, by: me.fio, at: c.at, course: crsClean(c) }; d.sig = crsSig(d); await NETFS.write(`fzn-c-${me.id}.lw3`, JSON.stringify(d)); }
      netLocSet('cdirty', false);
    }
    netLocSet('cache', { users, jrn, kn, pl, asg, qf, at: NET.at });
    if (orgCh) { const a = document.activeElement; if (!(a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName))) render(); }
    netCmds();
    if (changed || first) netRefresh(); else netBadges();
  } catch (e) {
    const was = NET.on; NET.on = false; NET.err = ''; if (was) netRefresh();
  } finally { NETBUSY = false; }
}
/* сменился пользователь (вход курсанта, кабинет преподавателя) - сразу обменяться данными, не ждать очередного круга */
function netKick() { const me = netMe(); if ((NET.lan || NET.demo) && me && NET.sent !== me.id) setTimeout(() => netSync(), 0); }
function netStart() {
  clearTimeout(NET.t);
  const c = netLoc('cache', null); if (c && !NET.at) { NET.users = c.users || {}; NET.jrn = c.jrn || {}; NET.knotes = c.kn || {}; NET.plans = c.pl || {}; NET.asg = c.asg || {}; NET.qfix = c.qf || {}; NET.at = 0; NET.cacheAt = c.at; }
  const loop = async () => { await netSync(); NET.t = setTimeout(loop, (PAGE === 'chat' || netTL() === 'tchat') ? NET_POLL.chat : NET_POLL.other); };
  loop();
}
// включается само: есть сетевой модуль в программе - работаем по сети; демо - только для проверки экранов в браузере
try { NET.demo = localStorage.getItem('fz-net-demo') === '1'; } catch (e) {}
if (NET.demo) setTimeout(netStart, 50);
else if (IS_TAURI) tauri('lan_status', { pk: TEACHER_PW.lanpk || '' }).then(st => { NET.lan = true; NET.peers = +(st || {}).peers || 0; netStart(); }).catch(e => { NET.lan = false; const m = String(e || ''); NET.lanErr = /неизвестная команда/.test(m) ? '' : m; });   // старая программа без модуля - не ошибка, модуль придёт с установщиком

/* обновить экран после новых данных, не мешая набору сообщения */
function netRefresh() {
  if (!(PAGE === 'chat' || PAGE === 'journal' || netTL() === 'tchat' || netTL() === 'grades')) { netBadges(); return; }
  const inp = document.getElementById('ch-in'), typing = inp && document.activeElement === inp;
  if ((PAGE === 'chat' || netTL() === 'tchat') && $('.ch-msgs')) { chUpdate(); return; }
  if (typing || document.querySelector('.nj-ed:not([hidden])')) return;
  render();
}
function netNavCnt(k) { let n = 0; try { n = k === 'chat' ? chUnreadAll() : netMyDebts().length; } catch (e) {} return `<b class="fz-cnt-b nt-bd${k === 'journal' ? ' bad' : ''}" data-netbadge="${k}" ${n ? '' : 'hidden'} title="${k === 'chat' ? 'Непрочитанные сообщения' : 'Задолженности'}">${n || ''}</b>`; }
function netBadges() { document.querySelectorAll('[data-netbadge]').forEach(el => { const n = el.dataset.netbadge === 'chat' ? chUnreadAll() : netMyDebts().length; el.textContent = n || ''; el.hidden = !n; }); }

/* ---------- журнал класса: собрать из файлов всех преподавателей ---------- */
function netClass(group) {
  const g = netGroup(group).toLowerCase(), me = netMe();
  let parts = (NET.jrn[g] || []).slice();
  if (me && me.role === 't') { parts = parts.filter(p => p.tid !== me.id); const j = netTJ(netGroup(group)); if (j.cols.length || j.roster.length) parts.push(Object.assign({ tid: me.id, by: me.fio }, j)); }
  const cols = [], roster = new Map(), marks = {}; let open = true;
  for (const p of parts) {
    if (p.open === false) open = false;
    for (const c of p.cols || []) cols.push(Object.assign({}, c, { uid: p.tid + ':' + c.id, by: p.by }));
    for (const r of p.roster || []) roster.set(r.key, r.fio);
    for (const [sk, row] of Object.entries(p.marks || {})) { marks[sk] = marks[sk] || {}; for (const [cid, m] of Object.entries(row)) marks[sk][p.tid + ':' + cid] = Object.assign({ by: p.by }, m); }
  }
  // курсанты класса, которые есть в сети, - тоже в журнале
  for (const u of Object.values(NET.users)) if (u.role === 's' && netGroup(u.group).toLowerCase() === g) { const k = netKeyOf(u.fio, u.group); if (!roster.has(k)) roster.set(k, u.fio); }
  for (const k of Object.keys(marks)) if (!roster.has(k)) roster.set(k, k.split('|')[0].replace(/(^|\s)\S/g, s => s.toUpperCase()));
  cols.sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')) || String(a.title).localeCompare(String(b.title), 'ru'));
  return { cols, rows: [...roster].map(([key, fio]) => ({ key, fio })), marks, open };
}
const netToday = () => new Date().toISOString().slice(0, 10);
/* задолженность: балл ниже 60 или нет балла после срока сдачи */
function netDebt(col, m) {
  if (m && m.s != null && m.s !== '') return m.s < 60 ? 'low' : '';
  return col.due && col.due < netToday() ? 'late' : '';
}
function netRowStat(J, key) {
  const row = J.marks[key] || {}, sc = J.cols.map(c => row[c.uid]).filter(m => m && m.s != null && m.s !== '').map(m => +m.s);
  const debts = J.cols.filter(c => netDebt(c, row[c.uid]));
  return { avg: sc.length ? Math.round(sc.reduce((a, b) => a + b, 0) / sc.length) : null, n: sc.length, debts };
}
function netMyDebts() { const me = netMe(); if (!me || me.role !== 's') return []; const J = netClass(me.group); return netRowStat(J, me.key).debts.map(c => ({ c, m: (J.marks[me.key] || {})[c.uid] })); }

/* ---------- общие кусочки экранов ---------- */
const netWhen = ts => { if (!ts) return ''; const d = new Date(ts); return isNaN(d) ? '' : d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' }); };
const netTime = ts => { const d = new Date(ts); return isNaN(d) ? '' : d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }); };
function netStatus() {
  if (NET.on) return `<span class="nt-st on" title="${NET.demo ? 'Демо-режим' : `Локальная сеть ${orgW('g')}: видно компьютеров с Физпрактикумом - ${NET.peers}`}">${ic('circle-check')} В сети ${orgW('g')} · обновлено ${netTime(NET.at)}</span>`;
  return `<span class="nt-st off" title="Журнал и чат включатся сами, когда компьютер будет в локальной сети ${orgW('g')}">${ic('circle-x')} Нет сети ${orgW('g')}${NET.cacheAt ? ' · последняя копия ' + netWhen(NET.cacheAt) + ' ' + netTime(NET.cacheAt) : ''}</span>`;
}
function netOffCard(what) {
  if (NET.on) return '';
  const t = SCREEN === 'teacher';
  return `<section class="nt-off"><span class="nt-offi">${ic('link')}</span><div><b>${what} включится сам, когда компьютер будет в сети ${orgW('g')}</b>
    <p>${t ? 'Пока сети нет, всё, что вы выставляете, сохраняется на этом компьютере и уйдёт ' + who('dp') + ' автоматически, как только сеть появится.' : 'Пока сети нет, показана последняя полученная копия.'}
    ${NET.lanErr ? `${esc(NET.lanErr.replace(/^Error:\s*/, ''))}. Обычно помогает перезапуск программы; если не помогло - сообщите в ИТ-отдел, что программе нужны порты UDP 47321 и TCP 47322.` : NET.lan ? 'Сейчас программа не видит других компьютеров с Физпрактикумом. Проверьте сетевой кабель или Wi-Fi ' + orgW('g') + '; при первом запуске Windows может спросить разрешение для сети - нужно разрешить для частной сети.' : (t ? 'На этом компьютере обмен по сети ' + orgW('g') + ' не настроен: работы ' + who('gp') + ' принимайте файлами, журнал можно выгрузить в Excel.' : 'На этом компьютере обмен по сети ' + orgW('g') + ' не настроен: результаты сдаются преподавателю файлом.')}</p></div></section>`;
}
// 3.0.2 (концепт): журнал можно смотреть оценками «2»-«5» - баллы видны в подсказке; хранится всё так же в баллах
const netFive = () => { try { return localStorage.getItem('fz-nj-five') === '1'; } catch (e) { return false; } };
const netChip = (m, col) => {
  const d = netDebt(col, m), s = m && m.s != null && m.s !== '' ? +m.s : null;
  if (s == null) return d ? `<span class="nj-c late">долг</span>` : `<span class="nj-c none">·</span>`;
  return netFive() ? `<span class="nj-c g${netGrade(s)}${d ? ' debt' : ''}" title="${s} баллов">${netGrade(s)}</span>` : `<span class="nj-c g${netGrade(s)}${d ? ' debt' : ''}">${s}</span>`;
};
const netAvgTx = (J, key, st) => { if (st.avg == null) return null; if (!netFive()) return st.avg; const row = J.marks[key] || {}, g = J.cols.map(c => row[c.uid]).filter(m => m && m.s != null && m.s !== '').map(m => netGrade(+m.s));
  return g.length ? (g.reduce((a, b) => a + b, 0) / g.length).toFixed(1).replace('.', ',') : null; };
const netFiveSeg = () => `<div class="nt-seg nj-five" title="Как показывать оценки в журнале"><button class="${netFive() ? '' : 'on'}" data-n="five" data-v="0">Баллы</button><button class="${netFive() ? 'on' : ''}" data-n="five" data-v="1">Оценки</button></div>`;

/* ---------- журнал: курсант ---------- */
let NJ = { sort: 'fio', dir: 1, mine: false, cell: null };
function netSortRows(J, rows) {
  const st = new Map(rows.map(r => [r.key, netRowStat(J, r.key)]));
  const by = { fio: r => r.fio.toLowerCase(), avg: r => st.get(r.key).avg == null ? -1 : st.get(r.key).avg, debts: r => st.get(r.key).debts.length };
  const f = NJ.sort.startsWith('c:') ? (r => { const m = (J.marks[r.key] || {})[NJ.sort.slice(2)]; return m && m.s != null && m.s !== '' ? +m.s : -1; }) : by[NJ.sort] || by.fio;
  return rows.slice().sort((a, b) => { const x = f(a), y = f(b); return (typeof x === 'string' ? x.localeCompare(y, 'ru') : x - y) * NJ.dir; });
}
function netTable(J, o = {}) {
  const me = netMe(), rows = netSortRows(J, o.rows || J.rows), sortI = k => NJ.sort === k ? ic(NJ.dir > 0 ? 'chevron-up' : 'chevron-down') : '';
  if (!J.cols.length && !rows.length) return `<section class="nj-empty">${ic('clipboard-list')}<b>${o.empty || 'В журнале пока нет оценок'}</b><p>${o.emptySub || ''}</p></section>`;
  return `<section class="nj-wrap"><table class="nj"><thead><tr><th class="nj-n">№</th><th class="nj-fio"><button data-n="sort" data-v="fio">${who('n', 1)} ${sortI('fio')}</button></th>
      ${J.cols.map(c => `<th class="nj-col" title="${esc(netKind(c.kind) + (c.topic ? ' · ' + c.topic : '') + (c.due ? ' · срок ' + c.due.split('-').reverse().join('.') : '') + (c.by ? ' · ' + c.by : ''))}"><button data-n="sort" data-v="c:${c.uid}"><b>${esc(c.title)}</b><small>${esc(netKind(c.kind))}${c.date ? ' · ' + netWhen(c.date) : ''}</small>${sortI('c:' + c.uid)}</button>${o.edit ? `<button class="nj-ce" data-n="col" data-v="${c.id}" title="Изменить колонку">${ic('pencil')}</button>` : ''}</th>`).join('')}
      <th class="nj-avg"><button data-n="sort" data-v="avg">Средний ${sortI('avg')}</button></th><th class="nj-dc"><button data-n="sort" data-v="debts">Долги ${sortI('debts')}</button></th></tr></thead>
    <tbody>${rows.map((r, i) => { const st = netRowStat(J, r.key), mine = me && me.key === r.key, row = J.marks[r.key] || {};
      return `<tr class="${mine ? 'me' : ''} ${st.debts.length ? 'hasdebt' : ''}"><td class="nj-n">${i + 1}</td><td class="nj-fio">${esc(r.fio)}${mine ? ' <em>вы</em>' : ''}</td>
        ${J.cols.map(c => `<td><button class="nj-cell" data-n="cell" data-k="${esc(r.key)}" data-c="${c.uid}">${netChip(row[c.uid], c)}</button></td>`).join('')}
        <td class="nj-avg">${st.avg == null ? '<span class="mute">-</span>' : `<b class="g${netGrade(st.avg)}" title="${st.avg} баллов">${netAvgTx(J, r.key, st)}</b>`}</td><td class="nj-dc">${st.debts.length ? `<span class="nj-dn">${st.debts.length}</span>` : '<span class="mute">-</span>'}</td></tr>`; }).join('')}</tbody></table></section>`;
}
function pgJournal() {
  netKick();
  const me = netMe(); if (!me) return '';
  const J = netClass(me.group), st = netRowStat(J, me.key), debts = netMyDebts();
  const rows = (NJ.mine || !J.open) ? J.rows.filter(r => r.key === me.key) : J.rows;
  if (!rows.some(r => r.key === me.key)) rows.push({ key: me.key, fio: me.fio });
  pgHead('Журнал', `${esc(me.group ? me.group + ' ' + grpW('n') : grpW('n', 1) + grpG(' не указан', ' не указана') + ' в профиле')}`, `${netStatus()}${J.open ? `<div class="nt-seg"><button class="${NJ.mine ? '' : 'on'}" data-n="mine" data-v="0">${grpG('Весь класс', 'Вся группа')}</button><button class="${NJ.mine ? 'on' : ''}" data-n="mine" data-v="1">Только мои</button></div>` : ''}`);
  const last = J.cols.map(c => ({ c, m: (J.marks[me.key] || {})[c.uid] })).filter(x => x.m && x.m.s != null && x.m.s !== '').sort((a, b) => String(b.m.at || '').localeCompare(String(a.m.at || '')))[0];
  return `${PGH.h}${netOffCard('Журнал')}
    <div class="nj-sum"><div class="nj-t"><span>Средний балл</span><b class="${st.avg == null ? '' : 'g' + netGrade(st.avg)}">${st.avg == null ? '-' : st.avg}</b><small>${st.avg == null ? 'оценок пока нет' : 'оценка «' + netGrade(st.avg) + '» · ' + nPl(st.n, 'оценка', 'оценки', 'оценок')}</small></div>
      <div class="nj-t ${debts.length ? 'bad' : 'ok'}"><span>Задолженности</span><b>${debts.length}</b><small>${debts.length ? 'нужно закрыть' : 'нет - так держать'}</small></div>
      <div class="nj-t"><span>Последняя оценка</span><b class="${last ? 'g' + netGrade(+last.m.s) : ''}">${last ? last.m.s : '-'}</b><small>${last ? esc(last.c.title) + (last.m.why ? ' · ' + esc(last.m.why) : '') : 'пока нет'}</small></div></div>
    ${debts.length ? `<section class="nj-debts"><h3>${ic('flag')} Что нужно закрыть</h3>${debts.map(({ c, m }) => `<button class="nj-db" data-n="cell" data-k="${esc(me.key)}" data-c="${c.uid}"><b>${esc(c.title)}</b><span>${m && m.s != null && m.s !== '' ? `${m.s} баллов - нужно не меньше 60` : `не сдано, срок был ${c.due.split('-').reverse().join('.')}`}</span>${m && m.why ? `<small>${esc(m.why)}</small>` : ''}</button>`).join('')}</section>` : ''}
    <div class="nj-bar">${netFiveSeg()}</div>
    ${netTable(J, { rows, empty: 'В журнале пока нет оценок', emptySub: 'Когда преподаватель выставит баллы, они появятся здесь сами.' })}
    ${!J.open ? '<p class="mute small">Преподаватель включил режим, в котором видны только ваши оценки.</p>' : ''}`;
}

/* подробности оценки: за что, комментарий, когда, кто */
function netCellInfo(J, key, cid) {
  const c = J.cols.find(x => x.uid === cid), m = (J.marks[key] || {})[cid], r = J.rows.find(x => x.key === key) || { fio: key.split('|')[0] };
  if (!c) return;
  const d = netDebt(c, m), s = m && m.s != null && m.s !== '' ? +m.s : null;
  modal(esc(c.title), `<div class="nj-info"><div class="nj-ib"><span class="nj-c big ${s == null ? (d ? 'late' : 'none') : 'g' + netGrade(s)}">${s == null ? (d ? 'долг' : '-') : s}</span>
      <div><b>${esc(r.fio)}</b><small>${s == null ? (d ? 'Не сдано, срок прошёл' : 'Оценки пока нет') : `Оценка «${netGrade(s)}» по шкале 100 баллов${d ? ' · задолженность: нужно не меньше 60' : ''}`}</small></div></div>
    <dl><dt>Вид работы</dt><dd>${esc(netKind(c.kind))}${c.topic ? ' · ' + esc(c.topic) : ''}</dd>
      ${m && m.why ? `<dt>За что</dt><dd>${esc(m.why)}</dd>` : ''}${m && m.note ? `<dt>Комментарий</dt><dd>${esc(m.note)}</dd>` : ''}
      ${c.due ? `<dt>Срок сдачи</dt><dd>${c.due.split('-').reverse().join('.')}</dd>` : ''}${m && m.at ? `<dt>Выставлено</dt><dd>${netWhen(m.at)} ${netTime(m.at)}${m.by || c.by ? ' · ' + esc(m.by || c.by) : ''}</dd>` : ''}</dl></div>`);
}

/* ---------- журнал: преподаватель (выставление баллов) ---------- */
let NJG = '';
function netTGroups() {
  const s = new Set(netLoc('tjg', []));
  for (const u of Object.values(NET.users)) if (u.role === 's' && u.group) s.add(netGroup(u.group));
  if (typeof tJournal === 'function') for (const x of tJournal()) if (x.group) s.add(netGroup(x.group));
  for (const g of Object.keys(NET.jrn)) for (const p of NET.jrn[g]) s.add(netGroup(p.group));
  return [...s].filter(Boolean).sort((a, b) => a.localeCompare(b, 'ru', { numeric: true }));
}
function vTeacherGrades() {
  netKick();
  const gs = netTGroups(); if (!NJG || !gs.includes(NJG)) NJG = gs[0] || '';
  const me = netMe(), J = NJG ? netClass(NJG) : { cols: [], rows: [], marks: {}, open: true }, tj = NJG ? netTJ(NJG) : null;
  // курсанты из загруженных файлов - тоже в списке
  if (NJG && typeof tJournal === 'function') for (const x of tJournal()) if (netGroup(x.group) === NJG) { const k = netKeyOf(x.fio, x.group); if (!J.rows.some(r => r.key === k)) J.rows.push({ key: k, fio: x.fio }); }
  const mine = J.cols.filter(c => c.uid.startsWith(me.id + ':')).length, debtors = J.rows.filter(r => netRowStat(J, r.key).debts.length).length;
  ui.main.innerHTML = `<div class="head"><div><h1>Журнал успеваемости</h1><p class="mute">Баллы 0-100 по шкале ${orgW('g')}: до 60 - «2», 60-74 - «3», 75-89 - «4», 90-100 - «5». ${who('np', 1)} видят журнал ${grpG('своего класса', 'своей группы')} в программе, как только компьютер в сети ${orgW('g')}.</p></div><div class="sp"></div>${netStatus()}</div>
    ${netOffCard('Журнал')}${NET.err ? `<section class="nt-warn">${ic('circle-help')} ${esc(NET.err)}</section>` : ''}
    <div class="nj-bar">${netFiveSeg()}<div class="nj-gs">${gs.map(g => `<button class="${g === NJG ? 'on' : ''}" data-n="grp" data-v="${esc(g)}">${esc(g)}</button>`).join('')}<button class="nj-addg" data-n="addgrp" title="Добавить ${grpW('a')}">${ic('plus')} ${grpW('n', 1)}</button></div><span class="sp"></span>
      ${NJG ? `<label class="nj-open"><input type="checkbox" data-n="open" ${tj.open ? 'checked' : ''}> ${who('np', 1)} видят оценки ${grpG('всего класса', 'всей группы')}</label>
      <button class="btn line" data-n="addst">${ic('user')} ${who('n', 1)}</button><button class="btn" data-n="col" data-v="">${ic('plus')} Колонка</button>` : ''}</div>
    ${NJG ? `<div class="nj-mini"><span>${nPl(J.rows.length, who('n'), who('g'), who('gp'))}</span><span>${nPl(J.cols.length, 'колонка', 'колонки', 'колонок')}${J.cols.length !== mine ? ` (ваших ${mine})` : ''}</span><span class="${debtors ? 'bad' : ''}">${debtors ? `${ic('flag')} с задолженностями: ${debtors}` : 'задолженностей нет'}</span></div>
      ${netTable(J, { edit: true, empty: 'Добавьте первую колонку', emptySub: 'Колонка - это то, за что ставится балл: лабораторная, допуск, экзамен, контрольная. ' + who('np', 1) + ' ' + grpW('g') + ' появятся сами, когда войдут в программу в сети, или добавьте их кнопкой «' + who('n', 1) + '».' })}`
      : `<section class="nj-empty">${ic('users')}<b>${grpW('gp', 1)} пока нет</b><p>Нажмите «+ ${grpW('n', 1)}» и введите номер ${grpW('g')} - или загрузите файлы работ: ${grpW('np')} появятся из них сами.</p></section>`}`;
}
/* редактор оценки и колонки - во всплывающем окне */
function netEditCell(key, cid) {
  const J = netClass(NJG), c = J.cols.find(x => x.uid === cid), me = netMe(); if (!c) return;
  if (!cid.startsWith(me.id + ':')) return netCellInfo(J, key, cid);   // колонку другого преподавателя - только смотреть
  const id = cid.split(':')[1], tj = netTJ(NJG), m = (tj.marks[key] || {})[id] || {}, r = J.rows.find(x => x.key === key) || { fio: key };
  const why = ['Защита работы', 'Допуск к работе', 'Отчёт', 'Экзамен', 'Контрольная', 'Устный ответ', 'Решение задач'];
  modal(`${esc(r.fio)} · ${esc(c.title)}`, `<div class="nj-ed"><label>Балл (0-100)<input type="number" id="nj-s" min="0" max="100" step="1" value="${m.s != null ? m.s : ''}" placeholder="например, 82"><span id="nj-g" class="nj-g"></span></label>
    <label>За что<input id="nj-why" value="${esc(m.why || '')}" placeholder="Например: защита ЛР 3, ответил на все вопросы" list="nj-whyl" maxlength="160"></label>
    <div class="nj-chips">${why.map(w => `<button data-n="why" data-v="${esc(w)}">${esc(w)}</button>`).join('')}</div>
    <label>Комментарий для ${who('g')} <small>(необязательно)</small><textarea id="nj-note" rows="2" maxlength="400" placeholder="Что исправить, что получилось">${esc(m.note || '')}</textarea></label></div>`,
    `${m.s != null ? `<button class="btn ghost" data-n="cdel" data-k="${esc(key)}" data-c="${id}">${ic('trash-2')} Убрать</button>` : ''}<button class="btn" data-n="csave" data-k="${esc(key)}" data-c="${id}">${ic('check')} Сохранить ${kbd('Enter')}</button>`);
  const inp = $('#nj-s'); if (inp) { inp.focus(); inp.select(); netGradeHint(); }
}
function netGradeHint() { const v = $('#nj-s'), g = $('#nj-g'); if (!v || !g) return; const s = v.value === '' ? null : Math.max(0, Math.min(100, Math.round(+v.value))); g.textContent = s == null ? '' : `оценка «${netGrade(s)}»${s < 60 ? ' · задолженность' : ''}`; g.className = 'nj-g' + (s == null ? '' : ' g' + netGrade(s)); }
function netEditCol(id) {
  const tj = netTJ(NJG), c = tj.cols.find(x => x.id === id) || { id: '', title: '', kind: 'lab', topic: '', date: netToday(), due: '' };
  modal(id ? 'Колонка журнала' : 'Новая колонка журнала', `<div class="nj-ed"><label>Название<input id="nj-ct" value="${esc(c.title)}" placeholder="Например: ЛР 3, Экзамен по теме 2" maxlength="40"></label>
    <label>Вид работы<select id="nj-ck">${NET_KINDS.map(([k, t]) => `<option value="${k}" ${c.kind === k ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
    <label>Тема <small>(необязательно)</small><input id="nj-cp" value="${esc(c.topic || '')}" placeholder="Например: Молекулярная физика" maxlength="80"></label>
    <div class="nj-2"><label>Дата<input type="date" id="nj-cd" value="${c.date || ''}"></label><label>Срок сдачи <small>(после него - долг)</small><input type="date" id="nj-cu" value="${c.due || ''}"></label></div></div>`,
    `${id ? `<button class="btn ghost" data-n="coldel" data-v="${id}">${ic('trash-2')} Удалить колонку</button>` : ''}<button class="btn" data-n="colsave" data-v="${id}">${ic('check')} Сохранить</button>`);
  const t = $('#nj-ct'); if (t) t.focus();
}

/* ---------- чат кафедры ---------- */
let CHR = '';    // открытая комната
function chRooms() {
  const me = netMe(); if (!me) return [];
  const users = Object.values(NET.users).filter(u => u.id !== me.id), R = [];
  if (me.role === 's') {
    if (me.group) R.push({ id: 'g:' + me.group.toLowerCase(), t: `${grpW('n', 1)} ${me.group}`, sub: who('np') + ' и преподаватели', icon: 'users' });
    R.push({ id: 'all', t: depW('n', 1), sub: orgP().dep === 'kafedra' ? 'общий чат кафедры физики' : 'общий чат ' + depW('g'), icon: 'school' });
    for (const u of users.filter(u => u.role === 't')) R.push({ id: chDm(me.id, u.id), t: u.fio, sub: 'преподаватель', icon: 'graduation-cap', peer: u.id });
    // курсанты пишут друг другу: сначала свой класс, потом остальные
    const g = (me.group || '').toLowerCase(), st = users.filter(u => u.role === 's').sort((a, b) => ((b.group || '').toLowerCase() === g) - ((a.group || '').toLowerCase() === g) || a.fio.localeCompare(b.fio, 'ru'));
    for (const u of st) R.push({ id: chDm(me.id, u.id), t: u.fio, sub: u.group ? u.group + ' ' + grpW('n') : who('n'), icon: 'user', peer: u.id });
  } else {
    R.push({ id: 'all', t: depW('n', 1), sub: orgP().dep === 'kafedra' ? 'общий чат кафедры физики' : 'общий чат ' + depW('g'), icon: 'school' });
    for (const g of netTGroups()) R.push({ id: 'g:' + g.toLowerCase(), t: `${grpW('n', 1)} ${g}`, sub: grpG('весь класс', 'вся группа'), icon: 'users' });
    for (const u of users.filter(u => u.role === 't')) R.push({ id: chDm(me.id, u.id), t: u.fio, sub: 'преподаватель', icon: 'graduation-cap', peer: u.id });
    for (const u of users.filter(u => u.role === 's').sort((a, b) => a.fio.localeCompare(b.fio, 'ru'))) R.push({ id: chDm(me.id, u.id), t: u.fio, sub: u.group ? u.group + ' ' + grpW('n') : who('n'), icon: 'user', peer: u.id });
  }
  return R;
}
const chDm = (a, b) => 'd:' + [a, b].sort().join(':');
function chMsgs(room) {
  const me = netMe(), all = [];
  const add = (u, list) => { for (const m of list || []) if (m.to === room) all.push(Object.assign({ from: u.id, fio: u.fio, role: u.role }, m)); };
  for (const u of Object.values(NET.users)) if (!me || u.id !== me.id) add(u, u.msgs);
  if (me) {   // свои: с этого компьютера + то, что уже лежит в сети (например, после переустановки)
    const loc = netLoc('msgs:' + me.id, []), ids = new Set(loc.map(m => m.id)), net = ((NET.users[me.id] || {}).msgs || []).filter(m => !ids.has(m.id));
    add({ id: me.id, fio: me.fio, role: me.role }, net.concat(loc));
  }
  return all.sort((a, b) => String(a.ts).localeCompare(String(b.ts)));
}
const chRead = () => netLoc('read:' + ((netMe() || {}).id || ''), {});
function chUnread(room) { const me = netMe(); if (!me) return 0; const r = chRead()[room] || ''; return chMsgs(room).filter(m => m.from !== me.id && m.ts > r).length; }
function chUnreadAll() { return chRooms().reduce((n, r) => n + chUnread(r.id), 0); }
function chMarkRead(room) { const me = netMe(); if (!me) return; const ms = chMsgs(room); if (!ms.length) return; const r = chRead(); r[room] = ms[ms.length - 1].ts; netLocSet('read:' + me.id, r); }
function chList(rooms) { return rooms.map(r => { const n = chUnread(r.id), last = chMsgs(r.id).slice(-1)[0];
  return `<button class="ch-r ${r.id === CHR ? 'on' : ''}" data-n="room" data-v="${esc(r.id)}"><span class="ch-ri">${ic(r.icon)}</span><span class="ch-rt"><b>${esc(r.t)}</b><small>${last ? esc((last.from === (netMe() || {}).id ? 'Вы: ' : '') + last.t.slice(0, 60)) : esc(r.sub)}</small></span>${n ? `<em>${n}</em>` : ''}</button>`; }).join(''); }
function chBody() {
  const me = netMe(), ms = chMsgs(CHR); let day = '';
  if (!ms.length) return `<div class="ch-none">${ic('message-square-text')}<b>Сообщений пока нет</b><span>Напишите первым.</span></div>`;
  return ms.map(m => { const d = netWhen(m.ts), sep = d !== day ? `<div class="ch-day">${(day = d)}</div>` : '';
    return `${sep}<div class="ch-m ${m.from === me.id ? 'my' : ''} ${m.role === 't' ? 'tch' : ''}">${m.from === me.id ? '' : `<b>${esc(m.fio)}${m.role === 't' ? ' <i>преподаватель</i>' : ''}</b>`}<p>${esc(m.t)}</p><small>${netTime(m.ts)}</small></div>`; }).join('');
}
function chUpdate() {
  const rooms = chActive(chRooms()), box = $('.ch-msgs'), list = $('.ch-list'); if (!box) return;
  const atEnd = box.scrollHeight - box.scrollTop - box.clientHeight < 60;
  box.innerHTML = chBody(); if (list) list.innerHTML = chList(rooms);
  if (atEnd) box.scrollTop = box.scrollHeight;
  chMarkRead(CHR); netBadges();
}
// в списке - только разговоры, где уже есть сообщения (и тот, что открыт сейчас); новый - кнопкой «Написать»
function chActive(rooms) { return rooms.filter(r => r.id === CHR || chMsgs(r.id).length); }
function chPick() {
  const rooms = chRooms(); if (!rooms.length) { toast('Укажите ' + grpW('a') + ' в профиле - тогда появятся собеседники.', 'bad'); return; }
  const grp = [['Группы', r => !r.peer], ['Преподаватели', r => r.icon === 'graduation-cap'], [who('np', 1), r => r.icon === 'user']];
  modal('Новое сообщение', `<label class="ch-find">${ic('search')}<input id="ch-find" placeholder="Найти: фамилия, имя или ${grpW('a')}" autocomplete="off"></label>
    <div class="ch-pick">${grp.map(([h, f]) => { const a = rooms.filter(f); return a.length ? `<div class="ch-pg"><small>${h}</small>${a.map(r => `<button class="ch-r" data-n="room" data-v="${esc(r.id)}" data-q="${esc((r.t + ' ' + r.sub).toLowerCase())}"><span class="ch-ri">${ic(r.icon)}</span><span class="ch-rt"><b>${esc(r.t)}</b><small>${esc(r.sub)}</small></span></button>`).join('')}</div>` : ''; }).join('')}
    <p class="ch-nf" hidden>Никого не нашлось. Собеседники появляются, когда их компьютер в сети ${orgW('g')}.</p></div>`);
  setTimeout(() => { const i = $('#ch-find'); if (i) i.focus(); }, 30);
}
function chFind(q) {
  q = q.trim().toLowerCase().replace(/ё/g, 'е'); let n = 0;
  document.querySelectorAll('.ch-pick .ch-r').forEach(b => { const on = !q || b.dataset.q.replace(/ё/g, 'е').includes(q); b.hidden = !on; n += on; });
  document.querySelectorAll('.ch-pick .ch-pg').forEach(g => { g.hidden = ![...g.querySelectorAll('.ch-r')].some(b => !b.hidden); });
  const nf = $('.ch-nf'); if (nf) nf.hidden = n > 0;
}
function chPage() {
  const all = chRooms(); if (!all.some(r => r.id === CHR)) CHR = '';
  let rooms = chActive(all); if (!CHR && rooms[0]) { CHR = rooms[0].id; rooms = chActive(all); }
  const room = rooms.find(r => r.id === CHR);
  return `<div class="ch">${netOffCard('Чат')}<div class="ch-in">
    <aside class="ch-side"><button class="btn ch-new" data-n="new">${ic('square-pen')} Написать</button><div class="ch-list">${rooms.length ? chList(rooms) : '<p class="ch-empty">Разговоров пока нет</p>'}</div></aside>
    <section class="ch-main">${room ? `<header class="ch-h"><span class="ch-ri">${ic(room.icon)}</span><div><b>${esc(room.t)}</b><small>${esc(room.sub)}</small></div></header>
      <div class="ch-msgs">${chBody()}</div>
      <div class="ch-send"><textarea id="ch-in" rows="1" maxlength="2000" placeholder="${NET.on ? 'Сообщение… (Enter - отправить, Shift+Enter - новая строка)' : 'Нет сети ' + orgW('g') + ': сообщение уйдёт, когда сеть появится'}"></textarea><button class="btn" data-n="send" title="Отправить (Enter)">${ic('send')}<span>Отправить</span></button></div>`
      : `<div class="ch-none">${ic('message-square-text')}<b>Сообщений пока нет</b><span>${all.length ? 'Нажмите «Написать» и выберите, кому: ' + grpW('d') + ', ' + depW('d') + ' или лично.' : 'Укажите ' + grpW('a') + ' в профиле - тогда появятся собеседники.'}</span>${all.length ? `<button class="btn line" data-n="new">${ic('square-pen')} Написать</button>` : ''}</div>`}</section></div></div>`;
}
function pgChat() { netKick(); pgHead('Чат ' + depW('g'), who('np', 1) + ' и преподаватели кафедры физики', netStatus()); setTimeout(() => { const b = $('.ch-msgs'); if (b) b.scrollTop = b.scrollHeight; chMarkRead(CHR); netBadges(); }, 0); return PGH.h + chPage(); }
function vTeacherChat() {
  netKick();
  ui.main.innerHTML = `<div class="head"><div><h1>Чат ${depW('g')}</h1><p class="mute">Сообщения ${who('dp')} и преподавателям: ${grpG('всему классу', 'всей группе')}, ${depAll()} или лично. Работает в сети ${orgW('g')}.</p></div><div class="sp"></div>
    <label class="nj-tname">${ic('user-pen')}<input id="nt-name" value="${esc(lsGet('fz-net-tname', ''))}" placeholder="Ваше имя в чате" maxlength="60"></label></div>${chPage()}`;
  setTimeout(() => { const b = $('.ch-msgs'); if (b) b.scrollTop = b.scrollHeight; chMarkRead(CHR); }, 0);
}
function chSend() {
  const inp = $('#ch-in'), me = netMe(); if (!inp || !me || !CHR) return;
  const t = inp.value.trim(); if (!t) return;
  const ms = netLoc('msgs:' + me.id, []); ms.push({ id: netId(Date.now() + t), to: CHR, t: t.slice(0, 2000), ts: new Date().toISOString() });
  netLocSet('msgs:' + me.id, ms.slice(-300)); netLocSet('dirty', true);
  inp.value = ''; chUpdate(); const b = $('.ch-msgs'); if (b) b.scrollTop = b.scrollHeight; inp.focus();
  netSync();
}

/* простое окно ввода одной строки */
let NETPCB = null;
function netPrompt(title, val, cb) { NETPCB = cb; modal(esc(title), `<div class="nj-ed"><label><input id="nj-pv" value="${esc(val)}" maxlength="80"></label></div>`, `<button class="btn" data-n="pok">${ic('check')} Готово ${kbd('Enter')}</button>`); const i = $('#nj-pv'); if (i) i.focus(); }

/* ---------- события (свои data-n, не мешают остальным экранам) ---------- */
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-n]'); if (!b || b.tagName === 'INPUT') return;
  const v = b.dataset.v, k = b.dataset.k, c = b.dataset.c;
  switch (b.dataset.n) {
    case 'sort': NJ.dir = NJ.sort === v ? -NJ.dir : (v === 'fio' ? 1 : -1); NJ.sort = v; render(); break;
    case 'mine': NJ.mine = v === '1'; render(); break;
    case 'five': try { localStorage.setItem('fz-nj-five', v === '1' ? '1' : '0'); } catch (e) {} render(); break;
    case 'cell': if (SCREEN === 'teacher') netEditCell(k, c); else netCellInfo(netClass(netMe().group), k, c); break;
    case 'grp': NJG = v; render(); break;
    case 'addgrp': netPrompt('Номер ' + grpW('g'), '', g => { g = netGroup(g); if (!g) return; NJG = g; const j = netTJ(g); netTJSave(j); render(); }); break;
    case 'addst': netPrompt('Фамилия, имя, отчество ' + who('g'), '', fio => { fio = String(fio || '').trim(); if (!fio) return; const j = netTJ(NJG), key = netKeyOf(fio, NJG); if (!j.roster.some(r => r.key === key)) j.roster.push({ key, fio }); netTJSave(j); render(); }); break;
    case 'col': netEditCol(v); break;
    case 'colsave': { const t = $('#nj-ct').value.trim(); if (!t) { $('#nj-ct').focus(); return; }
      const j = netTJ(NJG), x = { id: v || netId(Date.now() + t).slice(0, 8), title: t, kind: $('#nj-ck').value, topic: $('#nj-cp').value.trim(), date: $('#nj-cd').value, due: $('#nj-cu').value };
      const i = j.cols.findIndex(y => y.id === v); if (i >= 0) j.cols[i] = x; else j.cols.push(x);
      netTJSave(j); $('#modal').hidden = true; render(); break; }
    case 'coldel': fzAskUI('Удалить колонку вместе с выставленными в ней баллами?', () => { const j = netTJ(NJG); j.cols = j.cols.filter(y => y.id !== v); for (const r of Object.values(j.marks)) delete r[v]; netTJSave(j); $('#modal').hidden = true; render(); }, { yes: 'Удалить', danger: true }); break;
    case 'why': { const w = $('#nj-why'); if (w) { w.value = v; w.focus(); } break; }
    case 'csave': { const sv = $('#nj-s').value; if (sv === '' || isNaN(+sv)) { $('#nj-s').focus(); return; }
      const j = netTJ(NJG), s = Math.max(0, Math.min(100, Math.round(+sv)));
      (j.marks[k] = j.marks[k] || {})[c] = { s, why: $('#nj-why').value.trim(), note: $('#nj-note').value.trim(), at: new Date().toISOString() };
      if (!j.roster.some(r => r.key === k)) { const r = netClass(NJG).rows.find(x => x.key === k); j.roster.push({ key: k, fio: r ? r.fio : k.split('|')[0] }); }
      netTJSave(j); $('#modal').hidden = true; render(); break; }
    case 'cdel': { const j = netTJ(NJG); if (j.marks[k]) delete j.marks[k][c]; netTJSave(j); $('#modal').hidden = true; render(); break; }
    case 'room': CHR = v; if (!$('#modal').hidden) closeModal(); render(); setTimeout(() => { const i = $('#ch-in'); if (i) i.focus(); }, 30); break;
    case 'new': chPick(); break;
    case 'send': chSend(); break;
    case 'pok': { const i = $('#nj-pv'), cb = NETPCB; NETPCB = null; $('#modal').hidden = true; if (cb && i) cb(i.value); break; }
  }
});
document.addEventListener('change', e => {
  const t = e.target; if (!t) return;
  if (t.dataset && t.dataset.n === 'open') { const j = netTJ(NJG); j.open = t.checked; netTJSave(j); }
  if (t.id === 'nt-name') { lsSet('fz-net-tname', t.value.trim()); netLocSet('dirty', true); netSync(true); }
});
document.addEventListener('input', e => { if (e.target && e.target.id === 'ch-find') chFind(e.target.value); if (e.target && e.target.id === 'nj-s') netGradeHint(); if (e.target && e.target.id === 'ch-in') { const x = e.target; x.style.height = 'auto'; x.style.height = Math.min(140, x.scrollHeight) + 'px'; } });
document.addEventListener('keydown', e => {
  if (e.key !== 'Enter' || e.shiftKey) return;
  if (e.target && e.target.id === 'ch-in') { e.preventDefault(); chSend(); return; }
  if (e.target && e.target.id === 'nj-pv') { e.preventDefault(); const b = $('[data-n="pok"]'); if (b) b.click(); return; }
  if (e.target && (e.target.id === 'nj-s' || e.target.id === 'nj-why')) { e.preventDefault(); const b = $('[data-n="csave"]'); if (b) b.click(); }
}, true);

/* ---------- «Класс сейчас»: где курсант сейчас (работа и шаг, экзамен, раздел) и «Позвать преподавателя» ----------
   уходит в его файл участника при каждом обмене (раз в 40 с, при вызове - сразу); у преподавателя - плитки класса (cls-now.js) */
let NET_HELP = 0, NET_HELP_WHO = '';
function netNow() {
  const o = {}; if (NET_HELP && (!PROFILE || PROFILE.id !== NET_HELP_WHO)) NET_HELP = 0;   // вышел или сел другой
  if (NET_HELP && Date.now() - NET_HELP < 20 * 60000) o.help = new Date(NET_HELP).toISOString(); else NET_HELP = 0;
  try {
    if (SCREEN === 'work' && typeof LABS !== 'undefined' && LABS[LAB] && PROFILE) {
      const L = LABS[LAB], S = typeof labState === 'function' ? labState(LAB, PROFILE.id) || {} : {}, st = L.steps || [];
      return Object.assign(o, { k: 'lab', n: LAB, step: Math.min(st.length - 1, S.step || 0), steps: st.length, sn: (st[S.step || 0] || [])[1] || '', done: !!S.done });
    }
    if (typeof TQ !== 'undefined' && TQ && !TQ.done && PAGE === 'tests') return Object.assign(o, { k: TQ.kind === 'exam' || TQ.kind === 'final' ? 'exam' : 'test', topic: TQ.topic, i: TQ.i, n: (TQ.ids || []).length });
    if (PAGE === 'notes' && typeof NOTE !== 'undefined' && NOTE) return Object.assign(o, { k: 'note', id: NOTE });
    return Object.assign(o, { k: String(PAGE || '') });
  } catch (e) { return o; }
}
const netOnline = () => !!(NET.lan || NET.demo);
function netHelpBtn() {
  if (!netOnline() || !PROFILE) return '';
  return `<button class="rl-b${NET_HELP ? ' on rl-help' : ''}" data-d="callt" title="${NET_HELP ? 'Отменить вызов' : 'Позвать преподавателя: на его экране загорится Ваше место'}">${ic('hand')}<span>${NET_HELP ? 'Жду' : 'Позвать'}</span></button>`;
}
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-d="callt"]'); if (!b) return; e.stopImmediatePropagation();
  NET_HELP = NET_HELP ? 0 : Date.now(); NET_HELP_WHO = PROFILE ? PROFILE.id : '';
  if (typeof toast === 'function') toast(NET_HELP ? 'Преподаватель увидит, что Вы просите помощи.' : 'Вызов отменён.', 'ok');
  b.outerHTML = netHelpBtn(); if (!NETBUSY) netSync();
}, true);

/* 3.0.2: курсант - сообщение преподавателя группе всплывает на экране; команда «Остановить экзамен» завершает идущий экзамен */
function netCmds() {
  const me = netMe(); if (!me || me.role !== 's' || !me.group) return;
  const room = 'g:' + me.group.toLowerCase(), seen = netLoc('seen:' + me.id, {}), now = Date.now(); let ch = false;
  for (const u of Object.values(NET.users)) { if (u.role !== 't') continue;
    for (const m of u.msgs || []) { if (m.to !== room || seen[m.id]) continue; seen[m.id] = 1; ch = true; const ts = Date.parse(m.ts) || 0; if (now - ts > 15 * 60000) continue;
      if (m.cmd === 'stopexam') { if (typeof SCREEN !== 'undefined' && SCREEN === 'test' && typeof TQ !== 'undefined' && TQ && TQ.kind === 'exam' && !TQ.done && ts > (TQ.start || 0)) { toast(`${ic('circle-x')} ${esc(m.t)}`, 'bad'); tFinish(); } }
      else toast(`${ic('message-square-text')} <b>${esc(u.fio)}:</b> ${esc(m.t)}`); } }
  if (ch) { const k = Object.keys(seen); if (k.length > 400) k.slice(0, k.length - 400).forEach(x => delete seen[x]); netLocSet('seen:' + me.id, seen); }
}
