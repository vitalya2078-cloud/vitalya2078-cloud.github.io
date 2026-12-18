/* =====================================================================
   «Физпрактикум» · раздел «Практические занятия»: решение задач.
   Курсант получает только условие и сам оформляет решение, как в тетради: «Дано» с переводом в СИ, «Найти»,
   «Решение» (формулы в строку, на листе — с дробями «в два этажа»), «Ответ».
   Проверка: данные и перевод в СИ — по значениям; формулы — по смыслу (подстановкой чисел варианта и двух
   случайных наборов, поэтому засчитывается любая верная запись); ответ — с допуском и единицами.
   ПРАВИЛО: в задаче курсанта ничего не считается автоматически — только ручная запись, как в тетради, и проверка.
   Калькулятор (если есть) — отдельный, курсант сам набирает и сам переносит результат. Автоподсчёт — только в образцах.
   Подсказки снижают оценку. Сданное решение — файл .lw3 (с подписью) для кабинета преподавателя.
   Математика записи — tasks-math.js, задачи — tasks-bank.js.
   ===================================================================== */
let TKV = null;              // вариант открытой задачи: { T, vals, K, gas }
let TKMARK = null;           // результат последней проверки (для подсветки)
let TKFOCUS = null;          // последнее поле ввода (для кнопок формул)
const TK_CHECKS = 3, TK_TOL = 0.02;
const tkKey = () => workKey(PROFILE.id) + '-tasks';
const tkAll = () => store.get(tkKey(), {});
const tkSaveAll = A => store.set(tkKey(), A);
const TK_OLDTOPIC = { fluid: 1, gas: 4 };            // темы в файлах прежней версии
const tkTopicsOn = () => { if (typeof crsTopics !== 'function') return TK_TOPICS;   // темы курса (course.js) в его порядке; темы без сборника (школа 7–9) - пустые, для задач преподавателя
  return crsTopics().map(n => TK_TOPICS.find(tp => tp.id === n) || { id: n, t: tpTitle(n), sub: 'Задачи по теме добавляет преподаватель в кабинете' }); };
/* темы для конструктора задач: темы выбранного курса, потом остальные темы сборника; у школьных тем (71+) номер не пишется */
const tkTopicsEd = () => { const on = tkTopicsOn(); return on.concat(TK_TOPICS.filter(t => !on.some(x => x.id === t.id))); };
const tkTopicLbl = tp => (tp.id < 10 ? `${tp.id}. ` : '') + tp.t;
const tkTopic = id => TK_TOPICS.find(t => t.id === (TK_OLDTOPIC[id] || +id)) || (+id >= 10 && typeof tpTitle === 'function' ? { id: +id, t: tpTitle(+id), sub: '', ref: [] } : undefined);   // школьная тема (71+) - без справочных величин
/* ---------- задачи преподавателя: описание (JSON, без кода) → задача сборника ----------
   def = { id, topic, sec?, title, text (величины в {обозначение}), q: [{ s: 'h, H', n, role: given|const|find|aux, a, b, st, f, u }], hints: [], sol: [] } */
const TK_CKEY = 'lw3d-ctasks';                      // задачи преподавателя, загруженные курсантом из файла (на весь компьютер)
const tkSymList = r => String(r.s || '').split(/[,;]/).map(x => x.trim()).filter(Boolean);
function tkHydrate(def) {
  const rows = (def.q || []).filter(r => r && tkSymList(r).length), keyOf = {}, asts = {}, q = {};
  rows.forEach((r, i) => { r = rows[i]; const k = 'x' + i; tkSymList(r).forEach(x => { const n = tkNormSym(x); if (!n) throw fmErr(`Непонятное обозначение «${x}»`); if (n in keyOf && keyOf[n] !== k) throw fmErr(`Обозначение «${x}» встречается дважды`); keyOf[n] = k; }); });
  rows.forEach((r, i) => { if (r.role === 'find' || r.role === 'aux') {
    if (!String(r.f || '').trim()) throw fmErr(`Нет формулы для ${tkSymList(r)[0]}`);
    let P; try { P = fmParse(fmTyping(r.f)); } catch (e) { throw fmErr(`Формула для ${tkSymList(r)[0]}: ${e.message}`); }
    const ast = P.sides[P.sides.length - 1].ast; fmSyms(ast).forEach(x => { if (!(x in keyOf)) throw fmErr(`В формуле для ${tkSymList(r)[0]} неизвестная величина ${x}`); });
    asts['x' + i] = ast; } });
  const order = [], mark = {}, visit = k => { if (mark[k] === 2) return; if (mark[k] === 1) throw fmErr('Формулы ссылаются друг на друга по кругу'); mark[k] = 1; fmSyms(asts[k]).forEach(x => asts[keyOf[x]] && visit(keyOf[x])); mark[k] = 2; order.push(k); };
  Object.keys(asts).forEach(visit);
  const envOf = K => { const e = {}; for (const [n, k] of Object.entries(keyOf)) if (k in K) e[n] = K[k]; return e; };
  rows.forEach((r, i) => { const k = 'x' + i, s = tkSymList(r), u = String(r.u || '').trim(), n = String(r.n || '').trim();
    if (unTry(u) === null) throw fmErr(`Непонятная единица «${u}» у ${s[0]}`);
    if (r.role === 'const') { const v = fmNumber(r.a); if (!Number.isFinite(v)) throw fmErr(`Нет значения у ${s[0]}`); q[k] = { s, cv: v, u, n }; }
    else if (r.role === 'given') { const a = fmNumber(r.a), b = String(r.b || '').trim() ? fmNumber(r.b) : a, st = String(r.st || '').trim() ? fmNumber(r.st) : 0;
      if (!Number.isFinite(a) || !Number.isFinite(b) || b < a) throw fmErr(`Неверный диапазон у ${s[0]}`);
      if (b > a && !(st > 0)) throw fmErr(`Укажите шаг для ${s[0]}`);
      q[k] = { s, v: b > a ? [a, b, st] : [a, a, 1], u, n }; } });
  order.forEach(k => { const r = rows[+k.slice(1)]; q[k] = { s: tkSymList(r), [r.role === 'find' ? 'find' : 'aux']: 1, u: String(r.u || '').trim(), n: String(r.n || '').trim(), f: K => fmEval(asts[k], envOf(K)) }; });
  const text = String(def.text || '').replace(/\{([^{}]+)\}/g, (m, x) => { const n = tkNormSym(x); return keyOf[n] ? `{${keyOf[n]}}` : m; });
  const img = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(String(def.img || '')) ? def.img : '';   // рисунок преподавателя
  return { id: def.id, topic: +def.topic || 1, sec: def.sec || '', title: def.title || 'Задача', text, img, q, hints: (def.hints || []).filter(Boolean), sol: (def.sol || []).filter(x => String(x).trim()), custom: true, def };
}
let TK_CUST = null;
const tkCustomDefs = () => store.get(TK_CKEY, []);
function tkCustom() { if (!TK_CUST) TK_CUST = tkCustomDefs().map(d => { try { return tkHydrate(d); } catch (e) { return null; } }).filter(Boolean); return TK_CUST; }
const tkAllTasks = () => TK_BANK.concat(tkCustom());
TK_EXAMPLES.forEach(x => { x.ex = true; x.sol = x.steps.map(st => st.f); x.hints = []; });
const tkTask = id => tkAllTasks().find(t => t.id === id) || TK_EXAMPLES.find(t => t.id === id);
const tkExList = id => TK_EXAMPLES.filter(t => t.topic === id);
const tkTopicList = id => tkAllTasks().filter(t => (TK_OLDTOPIC[t.topic] || t.topic) === id);
/* файл задач преподавателя: подписан, правка вручную обнаруживается */
const TK_FFORMAT = 'fz-tasks';
function tkPackDefs(defs) { const body = { format: TK_FFORMAT, v: 1, app: APP_VER, saved: new Date().toISOString(), tasks: defs }; return JSON.stringify(Object.assign({}, body, { sig: hmac256(SIG_KEY, JSON.stringify(body)) })); }
function tkUnpackDefs(text) {
  let d; try { d = JSON.parse(text); } catch (e) { return { err: 'Это не файл задач.' }; }
  if (!d || d.format !== TK_FFORMAT || !Array.isArray(d.tasks)) return { err: d && d.format === RESULT_FORMAT ? 'Это файл результата, а не файл задач преподавателя.' : 'Это не файл задач.' };
  const { sig, ...body } = d; if (sig !== hmac256(SIG_KEY, JSON.stringify(body)) && sig !== hmac256(SIG_KEY_V1, JSON.stringify(body))) return { err: 'Файл задач изменён вручную - открыть его нельзя.' };
  const ok = d.tasks.filter(t => { try { tkHydrate(t); return true; } catch (e) { return false; } });
  return { defs: ok, bad: d.tasks.length - ok.length };
}
function tkImportFile(text) {
  const r = tkUnpackDefs(text); if (r.err) return toast(r.err, 'bad');
  const A = tkCustomDefs(); r.defs.forEach(d => { const i = A.findIndex(x => x.id === d.id); if (i >= 0) A[i] = d; else A.push(d); });
  store.set(TK_CKEY, A); TK_CUST = null; render();
  toast(`${ic('circle-check')} Задач преподавателя загружено: ${r.defs.length}${r.bad ? ` (пропущено с ошибками: ${r.bad})` : ''}`);
}
/* ---------- вариант: числа условия по зерну ---------- */
function tkRnd(seed) {
  let h = 2166136261; for (const ch of String(seed)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;   // FNV-1a + перемешивание: похожие зёрна дают разные числа
  h ^= h >>> 16; h = Math.imul(h, 2246822507) >>> 0; h ^= h >>> 13; h = Math.imul(h, 3266489909) >>> 0; h = (h ^ (h >>> 16)) >>> 0;
  let s = (h % 2147483646) + 1; const next = () => (s = (s * 16807) % 2147483647) / 2147483647; next(); next(); return next;
}
function tkConstFor(T, spec, gas) {
  if (spec.c.startsWith('gas.')) { const k = spec.c.slice(4), G = TK_GAS[gas], Q = TK_GAS_Q[k]; return { v: G[k], u: Q.u, s: spec.s || Q.s, n: `${Q.n} (${G.n})` }; }
  const C = TK_CONST[spec.c]; return { v: C.v, u: C.u, s: spec.s || C.s, n: C.n };
}
function tkVariant(T, seed) {
  const r = tkRnd(seed), gas = T.gas ? T.gas[Math.floor(r() * T.gas.length)] : '', Q = {}, vals = {}, K = {};
  const pick = T.pick && T.pick.length ? Math.floor(r() * T.pick.length) : -1, P = pick >= 0 ? T.pick[pick] : null;
  for (const [k, q] of Object.entries(T.q)) {
    let d;
    if (q.c) { const c = tkConstFor(T, q, gas); d = { k, role: 'const', s: c.s, v: c.v, u: c.u, n: c.n }; }
    else if (q.find || q.aux) d = { k, role: q.find ? 'find' : 'aux', s: q.s, u: q.u, f: q.f };
    else if (q.pv) d = { k, role: 'given', s: q.s, v: P ? +P.v[q.pv] : NaN, u: q.u, n: q.n };
    else if (q.cv != null) d = { k, role: 'const', s: q.s, v: +q.cv, u: q.u, n: q.n };
    else if (q.fixed != null) d = { k, role: 'fixed', s: q.s, v: q.fixed, u: q.u, n: q.n };
    else if (q.gasv) { const G = TK_GAS[gas], U = unParse(q.show || q.u); d = { k, role: 'given', s: q.s, v: G[q.gasv] / U.f, u: q.show || q.u, n: q.n }; }
    else { const [a, b, st] = q.v, n = Math.round((b - a) / st), v = +(a + Math.floor(r() * (n + 1)) * st).toFixed(6); d = { k, role: 'given', s: q.s, v, u: q.u, n: q.n }; }
    if (d.role !== 'find' && d.role !== 'aux') { const U = unParse(d.u); d.si = unToSI(d.v, U); K[k] = d.si; vals[k] = d.v; }
    Q[k] = d;
  }
  for (const d of Object.values(Q)) if (d.f) { d.si = d.f(K); K[d.k] = d.si; }
  for (const d of Object.values(Q)) d.dims = (unTry(d.u) || { d: [0, 0, 0, 0, 0, 0] }).d;
  const no = 1 + (Math.floor(r() * 1e6) % 30);
  return { T, Q, K, vals, gas, pick, no };
}
const tkVal = (d) => (d.u === '°C' ? `${String(d.v).replace('.', ',')} °C` : `${fmShow(d.v, 4)} ${unNice(d.u)}`).trim();
function tkText(V) {
  const G = V.gas && TK_GAS[V.gas];
  return esc(V.T.text).replace(/\{(\w+)\}/g, (m, k) => k === 'gas' ? `${esc(G.n)}, ${G.f}` : k === 'pick' && V.pick >= 0 ? esc(V.T.pick[V.pick].n) : V.Q[k] ? `<em>${esc(tkVal(V.Q[k]))}</em>` : m).replace(/\.<\/em>\./g, '.</em>');
}
/* ---------- рабочее состояние задачи ---------- */
function tkNewWork(id, att = 1) {
  return { id, att, seed: `${PROFILE.id}|${id}|${att}`, given: [{ s: '', v: '', u: '', sv: '', su: '' }], find: [''], lines: [''], ans: {}, hints: 0, checks: 0, started: new Date().toISOString() };
}
function tkWork(id) { const A = tkAll(); return A[id] || null; }
function tkPut(W) { const A = tkAll(); A[W.id] = W; tkSaveAll(A); }
/* ---------- проверка ---------- */
/* обозначение курсанта → ключ величины задачи; среди нескольких подходящих — с тем же значением */
const tkNormSym = s => { try { const P = fmParse(fmTyping(s)); const a = P.sides[0].ast; return P.sides.length === 1 && a.t === 'sym' ? fmKey(a.n, a.sub) + (a.pr || '') : ''; } catch (e) { return ''; } };
function tkMatch(V, sym, roles) { const out = []; for (const d of Object.values(V.Q)) if ((!roles || roles.includes(d.role)) && d.s.includes(sym)) out.push(d); return out; }
function tkCheckGiven(V, W) {
  const rows = W.given.map((g, i) => ({ i, g }));
  const res = [], used = new Set();
  for (const { i, g } of rows) {
    if (!g.s.trim() && !g.v.trim() && !g.u.trim() && !(g.sv || '').trim()) { res.push({ i, st: '' }); continue; }
    const sym = tkNormSym(g.s), val = fmNumber(g.v), U = unTry(g.u);
    if (!sym) { res.push({ i, st: 'bad', m: 'Не понятно обозначение величины' }); continue; }
    if (!Number.isFinite(val)) { res.push({ i, st: 'bad', m: `${g.s}: не понятно число` }); continue; }
    if (!U) { res.push({ i, st: 'bad', m: `${g.s}: не понятна единица «${g.u}»` }); continue; }
    if (tkMatch(V, sym, ['find']).length && !tkMatch(V, sym, ['given', 'const', 'fixed', 'aux']).length) { res.push({ i, st: 'bad', m: `${g.s} — это искомая величина, ей место в «Найти»` }); continue; }
    const cands = tkMatch(V, sym, ['given', 'const', 'fixed', 'aux']), si = unToSI(val, U);
    if (!cands.length) { res.push({ i, st: 'warn', m: `${g.s}: такой величины в задаче нет`, extra: { sym, si } }); continue; }
    const d = cands.find(c => unSame(U, { d: c.dims }) && fmClose(si, c.si, c.role === 'const' ? 0.03 : 0.005)) || cands[0];
    if (!unSame(U, { d: d.dims })) { res.push({ i, st: 'bad', m: `${g.s}: единица «${g.u}» не подходит для этой величины` }); continue; }
    if (!fmClose(si, d.si, d.role === 'const' ? 0.03 : 0.005)) { res.push({ i, st: 'bad', m: `${g.s}: значение не совпадает с ${d.role === 'const' ? 'справочным' : 'условием'}` }); continue; }
    used.add(d.k);
    // перевод в СИ
    const sv = (g.sv || '').trim(), su = (g.su || '').trim();
    let si_st = 'ok', si_m = '';
    if (!sv && !su) { if (!unIsSI(U)) { si_st = 'bad'; si_m = `${g.s}: переведите в СИ`; } else si_st = ''; }
    else { const v2 = fmNumber(sv), U2 = unTry(su);
      if (!Number.isFinite(v2) || !U2) { si_st = 'bad'; si_m = `${g.s}: в колонке СИ нужно число и единица`; }
      else if (!unIsSI(U2)) { si_st = 'bad'; si_m = `${g.s}: «${su}» — не единица СИ`; }
      else if (!unSame(U2, U) || !fmClose(unToSI(v2, U2), d.si, 0.005)) { si_st = 'bad'; si_m = `${g.s}: перевод в СИ неверный`; } }
    res.push({ i, st: 'ok', k: d.k, sym, si: d.si, si_st, si_m });
  }
  const need = Object.values(V.Q).filter(d => d.role === 'given' && !used.has(d.k));
  return { rows: res, missing: need.length };
}
function tkCheckFind(V, W) {
  const res = [], got = new Set();
  W.find.forEach((s, i) => {
    if (!s.trim()) return res.push({ i, st: '' });
    const sym = tkNormSym(s), d = sym && tkMatch(V, sym, ['find'])[0];
    if (!sym) return res.push({ i, st: 'bad', m: 'Не понятно обозначение в «Найти»' });
    if (!d) return res.push({ i, st: 'bad', m: `${s}: эту величину в задаче искать не нужно` });
    got.add(d.k); res.push({ i, st: 'ok', k: d.k, sym });
  });
  const need = Object.values(V.Q).filter(d => d.role === 'find' && !got.has(d.k));
  return { rows: res, missing: need.length };
}
/* окружение значений: обозначения курсанта → числа (в СИ); для «общего вида» — ещё два случайных набора */
function tkEnvs(V, GV) {
  const envs = [], r = tkRnd(V.T.id + '|perturb');
  for (let n = 0; n < 3; n++) {
    const K = {};
    for (const d of Object.values(V.Q)) if (d.role !== 'find' && d.role !== 'aux') K[d.k] = n ? d.si * (0.6 + r() * 0.9) : d.si;
    for (const d of Object.values(V.Q)) if (d.f) K[d.k] = d.f(K);
    const env = {}; for (const d of Object.values(V.Q)) for (const s of d.s) { const k = tkNormSym(s); if (k && !(k in env)) env[k] = K[d.k]; }
    // свои обозначения курсанта из «Дано» (с верным значением — то же, что в задаче; лишние — как записаны)
    GV.rows.forEach(x => { if (x.st === 'ok' && x.sym) env[x.sym] = K[x.k]; else if (x.st === 'warn' && x.extra && !(x.extra.sym in env)) env[x.extra.sym] = x.extra.si; });
    envs.push(env);
  }
  return envs;
}
function tkSideVal(s, env) {
  let v = fmEval(s.ast, env);
  if (s.unit) { const U = unTry(s.unit); if (!U) throw fmErr(`Непонятная единица «${s.unit}»`); v = unToSI(v, U); }
  return v;
}
function tkCheckLines(V, W, GV) {
  const envs = tkEnvs(V, GV), known = new Set(Object.keys(envs[0])), res = [];
  const extraSyms = new Set(GV.rows.filter(x => x.st === 'warn' && x.extra).map(x => x.extra.sym));
  W.lines.forEach((src, i) => {
    if (!src.trim()) return res.push({ i, st: '' });
    let P; try { P = fmParse(fmTyping(src)); } catch (e) { return res.push({ i, st: 'bad', m: e.fm ? e.message : 'Не удалось разобрать запись' }); }
    if (P.sides.length < 2) return res.push({ i, st: 'warn', m: 'Нет знака «=» — строка не проверяется' });
    const syms = new Set(); P.sides.forEach(s => fmSyms(s.ast, syms));
    const gen = fmIsGeneral(P) && ![...syms].some(s => extraSyms.has(s));
    const n = gen ? 3 : 1; let st = 'ok', m = '', def = '';
    for (let e = 0; e < n; e++) {
      const env = envs[e];
      const unk = [...syms].filter(s => !(s in env));
      if (unk.length) {
        const a = P.sides[0].ast;
        if (unk.length === 1 && a.t === 'sym' && fmKey(a.n, a.sub) + (a.pr || '') === unk[0] && P.sides.slice(1).every(s => fmSyms(s.ast).size === 0 || [...fmSyms(s.ast)].every(x => x in env))) {
          try { env[unk[0]] = tkSideVal(P.sides[1], env); def = unk[0]; continue; } catch (err) { st = 'bad'; m = err.fm ? err.message : 'Не удалось вычислить'; break; }
        }
        // величины, которые сокращаются (например, p₀ и ρ в уравнении Бернулли): равенство верно при любых их значениях
        const rr = tkRnd(src + e); let same = true;
        for (let t = 0; t < 3 && same; t++) { const env2 = Object.assign({}, env); unk.forEach(u => { env2[u] = 0.3 + rr() * 3; });
          try { const vs = P.sides.map(s => tkSideVal(s, env2)); for (let j = 1; j < vs.length; j++) if (!fmClose(vs[j - 1], vs[j], 1e-6)) same = false; } catch (err) { same = false; } }
        if (same) continue;
        st = 'warn'; m = `Строка не проверяется: в задаче нет величин ${unk.join(', ')}. Если это данные — запишите их в «Дано», если промежуточная величина — сначала выразите её отдельной строкой`; break;
      }
      let vals; try { vals = P.sides.map(s => tkSideVal(s, env)); } catch (err) { st = 'bad'; m = err.fm ? err.message : 'Не удалось вычислить'; break; }
      if (e > 0 && vals.some(v => !isFinite(v))) continue;   // пробный набор вне области формулы (корень из отрицательного) - не довод против неё
      const tol = gen ? 0.005 : TK_TOL;
      for (let j = 1; j < vals.length; j++) if (!fmClose(vals[j - 1], vals[j], P.rels[j - 1] === '≈' ? Math.max(tol, 0.03) : tol)) { st = 'bad'; m = j === 1 && vals.length > 2 ? 'Формула неверна' : vals.length > 2 ? 'Ошибка в вычислении' : gen ? 'Формула неверна' : 'Равенство не выполняется: проверьте подстановку и вычисления'; break; }
      if (st === 'bad') break;
    }
    if (def && st === 'ok') { st = 'def'; m = `Введено обозначение ${def}`; known.add(def); }
    res.push({ i, st, m, gen: gen && st === 'ok' });
  });
  return res;
}
function tkCheckAns(V, W, FV) {
  const res = {};
  FV.rows.filter(x => x.st === 'ok').forEach(x => {
    const a = W.ans[x.sym] || {}, d = V.Q[x.k], val = fmNumber(a.v), U = unTry(a.u || '');
    if (!String(a.v || '').trim()) return (res[x.sym] = { st: 'bad', m: `Ответ для ${x.sym} не записан` });
    if (!Number.isFinite(val)) return (res[x.sym] = { st: 'bad', m: `Ответ ${x.sym}: не понятно число` });
    if (!U || !unSame(U, { d: d.dims })) return (res[x.sym] = { st: 'bad', m: `Ответ ${x.sym}: ${a.u ? `единица «${a.u}» не подходит` : 'не указана единица'}` });
    res[x.sym] = fmClose(unToSI(val, U), d.si, V.T.gas ? 0.03 : TK_TOL) ? { st: 'ok' } : { st: 'bad', m: `Ответ ${x.sym} неверный` };
  });
  return res;
}
function tkCheck(V, W, withAns) {
  const GV = tkCheckGiven(V, W), FV = tkCheckFind(V, W), LV = tkCheckLines(V, W, GV), AV = withAns ? tkCheckAns(V, W, FV) : null;
  const gBad = GV.rows.some(x => x.st === 'bad') || GV.missing > 0, sBad = GV.rows.some(x => x.si_st === 'bad'), fBad = FV.rows.some(x => x.st === 'bad') || FV.missing > 0;
  const lBad = LV.some(x => x.st === 'bad'), lGen = LV.some(x => x.gen), aOk = AV ? FV.missing === 0 && Object.keys(AV).length > 0 && Object.values(AV).every(x => x.st === 'ok') : null;
  return { GV, FV, LV, AV, gBad, sBad, fBad, lBad, lGen, aOk };
}
function tkGrade(M, W) {
  const why = []; let g = 5;
  if (!M.aOk) { g = M.lGen ? 3 : 2; why.push(M.lGen ? 'ответ неверный, но есть верные формулы — не выше «3»' : 'ответ неверный — «2»'); }
  if (M.gBad || M.sBad || M.fBad) { g -= 1; why.push('ошибки в «Дано», переводе в СИ или «Найти»: −1'); }
  if (M.lBad) { g -= 1; why.push('неверные строки в решении: −1'); }
  if (W.hints) { g -= W.hints; why.push(`подсказки (${W.hints}): −${W.hints}`); }
  return { g: Math.max(2, Math.min(5, g)), why };
}
const tkCap = W => Math.max(2, 5 - (W.hints || 0));
/* ---------- список задач ---------- */
function tkStatus(id) { const W = tkWork(id); if (!W) return { t: 'Не начата', c: '' }; if (W.done) return { t: `Решена · «${W.grade}»`, c: 'done g' + W.grade }; return { t: 'В работе', c: 'go' }; }
const tkSecOf = t => t.custom ? (t.sec ? `${t.sec} · от преподавателя` : 'От преподавателя') : t.sec || '';
let TKF = 1;                  // выбранная тема (0 — все)
try { const v = +localStorage.getItem('fz-tkf'); if (v >= 0 && v < 100 && localStorage.getItem('fz-tkf') !== null) TKF = v; } catch (e) {}
function tkTopicHtml(tp, solo) {
  const list = tkTopicList(tp.id), done = list.filter(t => { const W = tkWork(t.id); return W && W.done; });
  let sec = null; const cards = list.map((t, i) => { const s = tkStatus(t.id), sl = tkSecOf(t), head = sl !== sec && list.some(x => tkSecOf(x) !== sl) ? `<h3 class="tk-sec">${esc(sl || 'Задачи')}</h3>` : ''; sec = sl;
    return `${head}<button class="tk-card ${s.c}${t.custom ? ' cust' : ''}" data-tk="open" data-v="${esc(t.id)}" title="${esc(t.title)}"><span class="tk-no">${i + 1}</span><span><b>${esc(t.title)}</b><small>${esc(s.t)}${t.custom ? ' · <i>от преподавателя</i>' : ''}</small></span>${ic('chevron-right')}</button>`; }).join('');
  const exs = tkExList(tp.id), exCards = exs.map(x => `<button class="tk-card ex" data-tk="open" data-v="${x.id}"><span class="tk-no">${ic('book-open-check')}</span><span><b>${esc(x.title)}</b><small>Образец с объяснением</small></span>${ic('chevron-right')}</button>`).join('');
  return `<section class="tk-topic${solo ? ' solo' : ''}"><div class="tk-th"><div><h2><span class="tk-tn">${tpNo(tp.id)}</span>${esc(tp.t)}</h2><p>${esc(tp.sub)}</p></div><span class="tk-cnt">${done.length} / ${list.length}</span>${tp.note ? `<button class="btn ghost" data-d="note" data-v="${tp.note}">${ic('notebook-pen')} Конспект</button>` : ''}</div>
    ${exCards ? `<div class="tk-grid tk-exg"><h3 class="tk-sec">Образцы решения</h3>${exCards}</div>` : ''}
    <div class="tk-grid">${exCards && cards ? '<h3 class="tk-sec">Задачи для самостоятельного решения</h3>' : ''}${cards || '<p class="mute">Задач по этой теме пока нет.</p>'}</div></section>`;
}
function pgTasks() {
  if (TK) return tkScreen();
  const cust = tkCustom().length;
  const nAll = tkTopicsOn().reduce((a, tp) => a + tkTopicList(tp.id).length, 0);
  const nDone = tkTopicsOn().reduce((a, tp) => a + tkTopicList(tp.id).filter(t => { const W = tkWork(t.id); return W && W.done; }).length, 0);
  const item = (v, no, t, sub, d, n) => `<button class="tk-ti${TKF === v ? ' on' : ''}${n && d === n ? ' full' : ''}" data-tk="flt" data-v="${v}" title="${esc(t)}"><span class="tk-tn">${no}</span><span class="tk-tt"><b>${esc(t)}</b><small>${sub}</small></span><span class="tk-tp"><i style="width:${n ? Math.round(d / n * 100) : 0}%"></i></span></button>`;
  const side = `<nav class="tk-tl" aria-label="Темы">${tkTopicsOn().map(tp => { const l = tkTopicList(tp.id), d = l.filter(t => { const W = tkWork(t.id); return W && W.done; }).length;
      return item(tp.id, tpNo(tp.id), tp.t, `${d} из ${nPl(l.length, 'задачи', 'задач', 'задач')}${l.some(t => t.custom) ? ' · <i>от преподавателя</i>' : ''}`, d, l.length); }).join('')}
    ${item(0, ic('layers'), 'Все темы', `${nDone} из ${nPl(nAll, 'задачи', 'задач', 'задач')}, ${nPl(tkTopicsOn().reduce((a, tp) => a + tkExList(tp.id).length, 0), 'образец', 'образца', 'образцов')}`, nDone, nAll)}</nav>`;
  if (TKF && !tkTopicsOn().some(tp => tp.id === TKF)) TKF = 0;   // тема не из этого курса (другой класс)
  const topics = tkTopicsOn().filter(tp => !TKF || tp.id === TKF);
  return pgHead('Практические занятия', `Решено ${nDone} из ${nAll}`) +
    `<div class="tk-two">${side}<div class="tk-rp fz-swap">${topics.map(tp => tkTopicHtml(tp, !!TKF)).join('')}</div></div>`;
}
function tkHowto() {
  const row = (a, b) => `<tr><td><code>${esc(a)}</code></td><td class="tk-hw">${tkTex(b)}</td></tr>`;
  modal(`${ic('keyboard')} Как набирать формулы`, `<p>Формулы набираются в строку, как на калькуляторе, — на листе они сразу показываются как в тетради. Знак умножения можно не ставить: <code>2gh</code> — это 2·g·h.</p>
    <table class="tt tk-howto"><tr><th>Набираете</th><th>На листе</th></tr>${row('v = sqrt(2gh)', 'v = sqrt(2gh)')}${row('p_0 + rho g h', 'p_0 + ρ g h')}${row('E = m v^2/2', 'E = m v^2/2')}
    ${row('(p + a nu^2/V^2)(V - nu b)', '(p + aν^2/V^2)(V - νb)')}${row('T_к = 8a/(27Rb)', 'T_к = 8a/(27Rb)')}${row('S = 2*10^-4', 'S = 2·10^-4')}${row('v = sqrt(2·9,8·1,25) ≈ 4,95 м/с', 'v = sqrt(2·9,8·1,25) ≈ 4,95 м/с')}</table>
    <p class="mt"><b>/</b> — дробь (числитель и знаменатель в скобках, если в них несколько слагаемых), <b>sqrt( )</b> или √ — корень, <b>^</b> — степень, <b>_</b> — индекс, <b>*</b> — точка умножения, <b>~=</b> — «приблизительно».
    Греческие буквы — кнопками или словом: rho → ρ, eta → η, nu → ν, Delta → Δ, pi → π. Единицу пишите после числа: <code>4,95 м/с</code>, <code>2·10^-4 м^2</code>.</p>
    <p><b>Enter</b> — новая строка решения, <b>Backspace</b> в пустой строке — удалить её.</p>`);
}
/* ---------- экран задачи ---------- */
const tkTex = src => { if (!window.katex) return esc(src); try { return katex.renderToString(fmLineTex(fmTyping(src)), { throwOnError: false }); } catch (e) { return `<span class="tk-raw">${esc(src)}</span>`; } };
const tkTexNum = src => { if (!window.katex) return esc(src); const t = fmNumTexSafe(fmTyping(src)); return t ? katex.renderToString(t, { throwOnError: false }) : `<span class="tk-raw">${esc(src)}</span>`; };
const tkTexSym = src => { if (!window.katex) return esc(src); try { const P = fmParse(fmTyping(src)); return katex.renderToString(fmTex(P.sides[0].ast), { throwOnError: false }); } catch (e) { return `<span class="tk-raw">${esc(src)}</span>`; } };
const tkMk = st => st === 'ok' ? `<span class="tk-mk ok" title="Верно">${ic('check')}</span>` : st === 'bad' ? `<span class="tk-mk bad" title="Ошибка">${ic('x')}</span>` : st === 'warn' ? `<span class="tk-mk warn" title="Не проверено">?</span>` : st === 'def' ? `<span class="tk-mk def" title="Обозначение">≡</span>` : '';
/* поле: на листе — красиво (KaTeX), при наведении фокуса — строка ввода */
function tkField(kind, key, i, val, ro, cls = '', ph = '') {
  const view = !val ? '' : kind === 'line' ? tkTex(val) : kind === 'num' ? tkTexNum(val) : kind === 'sym' ? tkTexSym(val) : esc(unNice(val));
  if (ro) return `<span class="tk-f ro ${cls}">${view || '<span class="tk-raw mute">—</span>'}</span>`;
  return `<label class="tk-f ${val ? 'has' : ''} ${cls}"><span class="tk-v">${view}</span><input data-tkk="${key}" data-i="${i}" data-kind="${kind}" value="${esc(val || '')}" placeholder="${ph}" autocomplete="off" spellcheck="false"${kind === 'unit' ? ' list="tk-units"' : ''}></label>`;
}
function tkAnsHtml(W, M, ro) {
  const fsyms = W.find.map(s => tkNormSym(s)).filter(Boolean).filter((s, i, a) => a.indexOf(s) === i);
  return fsyms.length ? fsyms.map(s => { const a = W.ans[s] || {}, m = M && M.AV && M.AV[s];
    return `<div class="tk-arow ${m ? m.st : ''}"><span class="tk-asym">${tkTexSym(s)}</span><span class="tk-eq">=</span>${tkField('num', 'av', s, a.v, ro, 'num', '')}${tkField('unit', 'au', s, a.u, ro, 'unit', '')}${m ? tkMk(m.st) : ''}</div>`; }).join('')
    : '<span class="tk-mute">сначала заполните «Найти»</span>';
}
function tkSheet(V, W, M, ro) {
  const gm = i => M && M.GV.rows.find(x => x.i === i), fm = i => M && M.FV.rows.find(x => x.i === i), lm = i => M && M.LV.find(x => x.i === i);
  const given = W.given.map((g, i) => { const m = gm(i);
    return `<div class="tk-row ${m ? m.st : ''}">${tkField('sym', 'gs', i, g.s, ro, 'sym', 'h')}<span class="tk-eq">=</span>${tkField('num', 'gv', i, g.v, ro, 'num', '125')}${tkField('unit', 'gu', i, g.u, ro, 'unit', 'см')}
      ${ro ? '' : `<button class="tk-del" data-tk="del-given" data-i="${i}" title="Удалить строку" tabindex="-1">${ic('x')}</button>`}${m ? tkMk(m.st) : ''}</div>`; }).join('');
  const si = W.given.map((g, i) => { const m = gm(i);
    if (ro && !String(g.sv || '').trim() && !String(g.su || '').trim()) return '<div class="tk-row"></div>';
    return `<div class="tk-row ${m && m.si_st ? m.si_st : ''}">${tkField('num', 'sv', i, g.sv, ro, 'num', '')}${tkField('unit', 'su', i, g.su, ro, 'unit', '')}${m && m.si_st ? tkMk(m.si_st) : ''}</div>`; }).join('');
  const find = W.find.map((s, i) => { const m = fm(i);
    return `<div class="tk-row ${m ? m.st : ''}">${tkField('sym', 'fs', i, s, ro, 'sym', 'v')}<span class="tk-eq">— ?</span>${ro ? '' : `<button class="tk-del" data-tk="del-find" data-i="${i}" title="Удалить строку" tabindex="-1">${ic('x')}</button>`}${m ? tkMk(m.st) : ''}</div>`; }).join('');
  const lines = W.lines.map((s, i) => { const m = lm(i);
    return `<div class="tk-line ${m ? m.st : ''}">${tkField('line', 'l', i, s, ro, 'line', i ? '' : 'например: v = sqrt(2gh)')}${m ? tkMk(m.st) : ''}${ro ? '' : '<span class="tk-pre"></span>'}</div>`; }).join('');
  const ans = tkAnsHtml(W, M, ro);
  return `<div class="tk-sheet"><div class="tk-cols">
    <div class="tk-c tk-cg"><div class="tk-lbl">Дано:</div>${given}${ro ? '' : `<button class="tk-add" data-tk="add-given">${ic('plus')} величина</button>`}
      <div class="tk-hr"></div><div class="tk-lbl">Найти:</div>${find}${ro ? '' : `<button class="tk-add" data-tk="add-find">${ic('plus')} искомая</button>`}</div>
    <div class="tk-c tk-cs"><div class="tk-lbl">СИ</div>${si}</div>
    <div class="tk-c tk-cl"><div class="tk-lbl">Решение:</div>${lines}${ro ? '' : `<button class="tk-add" data-tk="add-line">${ic('plus')} строка</button>`}
      <div class="tk-ans"><b>Ответ:</b><div>${ans}</div></div></div>
  </div></div>`;
}
const TK_KEYS = [['frac', '<span class="tk-kf"><i>a</i><i>b</i></span>', '()/()', 1, 'Дробь'], ['sqrt', '√<span class="tk-ko"><i>x</i></span>', 'sqrt()', 5, 'Корень'], ['pow', '<i>x</i><sup>2</sup>', '^', 1, 'Степень'], ['sub', '<i>x</i><sub>0</sub>', '_', 1, 'Индекс'], ['e10', '·10<sup><i>n</i></sup>', '·10^', 4, 'Степень десяти'], ['dot', '·', '·', 1, 'Умножение'], ['par', '( )', '()', 1, 'Скобки']];
const TK_GR = ['ρ', 'η', 'ν', 'Δ', 'π', 'α', 'λ', 'μ', 'ω', 'σ'];
const TK_UNITS = ['м', 'см', 'мм', 'км', 'м²', 'см²', 'мм²', 'м³', 'см³', 'л', 'дм³', 'мл', 'кг', 'г', 'т', 'с', 'мин', 'ч', 'м/с', 'км/ч', 'м/с²', 'м³/с', 'л/с', 'кг/м³', 'г/см³', 'Па', 'кПа', 'МПа', 'атм', 'мм рт. ст.', 'Па·с', 'Н', 'Дж', 'кДж', 'Вт', 'К', '°C', 'моль', 'кг/моль', 'г/моль', 'Дж/(моль·К)', 'Па·м⁶/моль²', 'м³/моль'];
function tkRef(V) {
  const tp = tkTopic(V.T.topic), items = tp.ref.map(k => ({ k, ...TK_CONST[k] }));
  const gases = tp.gas ? Object.entries(TK_GAS) : [];
  const add = (sym, v, u) => `data-tk="ref" data-s="${esc(sym)}" data-vv="${esc(fmShow(v, 4).replace(/·10([⁻⁰¹²³⁴⁵⁶⁷⁸⁹]+)/, (m, e) => '·10^' + e.split('').map(c => FM_SUP[c]).join('')))}" data-u="${esc(u)}"`;
  return `<div class="tk-ref">${items.map(c => `<button class="tk-refi" ${add(c.s[0], c.v, c.u)} title="Добавить в «Дано»"><span>${esc(c.n)}</span><b>${tkTexSym(c.s[0])} = ${esc(fmShow(c.v, 4))} ${esc(c.u)}</b></button>`).join('')}
    ${gases.length ? `<table class="tk-gt"><tr><th>Газ</th><th>a, Па·м⁶/моль²</th><th>b, 10⁻⁵ м³/моль</th><th>M, кг/моль</th><th>T<sub>к</sub>, К</th><th>p<sub>к</sub>, МПа</th></tr>${gases.map(([k, G]) => `<tr class="${k === V.gas ? 'on' : ''}"><td>${esc(G.n)}, ${G.f}</td>
      <td><button ${add('a', G.a, 'Па·м⁶/моль²')}>${String(G.a).replace('.', ',')}</button></td><td><button ${add('b', G.b, 'м³/моль')}>${(G.b * 1e5).toFixed(2).replace('.', ',')}</button></td>
      <td><button ${add('M', G.M, 'кг/моль')}>${String(G.M).replace('.', ',')}</button></td><td><button ${add('T_к', G.T, 'К')}>${String(G.T).replace('.', ',')}</button></td><td><button ${add('p_к', G.p / 1e6, 'МПа')}>${String(G.p / 1e6).replace('.', ',')}</button></td></tr>`).join('')}</table>` : ''}
    <p class="tk-mute">Нажмите на величину — она добавится в «Дано».</p></div>`;
}
// Помощник у ошибки в решении: подсказка метода, без ответа
function tkHpLine(T, msgs, ro) {
  if (ro || typeof hpBtn !== 'function') return '';
  const m = msgs.find(([w, , st]) => /^Решение/.test(w) && st === 'bad'); if (!m) return '';
  return `<div class="tk-hp">${hpBtn(`Задача «${T.title || T.id}». ${m[0]}: ${m[1]}. Подскажи, что не так, без готового ответа.`, `${m[0]}: ошибка`, 'Подсказка Помощника')}</div>`;
}
function tkScreen() {
  const T = tkTask(TK); if (!T) { TK = ''; return pgTasks(); }
  if (T.ex) return tkExample(T);
  if (!window.katex) { katexLoad().then(() => { if (PAGE === 'tasks' && TK) render(); }); }
  let W = tkWork(TK); if (!W) { W = tkNewWork(TK); tkPut(W); }
  TKV = tkVariant(T, W.seed); const V = TKV, ro = !!W.done, tp = tkTopic(T.topic), list = tkTopicList(tp ? tp.id : T.topic), no = list.indexOf(T) + 1;
  const M = ro ? tkCheck(V, W, true) : TKMARK && TKMARK.id === W.id ? TKMARK.M : null;
  const msgs = M ? [...M.GV.rows.filter(x => x.m && x.st !== 'ok').map(x => ['Дано', x.m, x.st]), ...M.GV.rows.filter(x => x.si_m).map(x => ['СИ', x.si_m, 'bad']),
    ...(M.GV.missing ? [['Дано', `Записаны не все величины из условия (не хватает: ${M.GV.missing})`, 'bad']] : []),
    ...M.FV.rows.filter(x => x.m).map(x => ['Найти', x.m, x.st]), ...(M.FV.missing ? [['Найти', `Записаны не все искомые величины (не хватает: ${M.FV.missing})`, 'bad']] : []),
    ...M.LV.filter(x => x.m && x.st !== 'def').map(x => [`Решение, строка ${x.i + 1}`, x.m, x.st]), ...(M.AV ? Object.values(M.AV).filter(x => x.m).map(x => ['Ответ', x.m, 'bad']) : [])] : [];
  const chip = (st, t) => `<span class="tk-st ${st}">${t}</span>`;
  const status = M ? [chip(M.gBad ? 'bad' : 'ok', M.gBad ? 'Дано: есть ошибки' : 'Дано ✓'), chip(M.sBad ? 'bad' : 'ok', M.sBad ? 'СИ: есть ошибки' : 'СИ ✓'), chip(M.fBad ? 'bad' : 'ok', M.fBad ? 'Найти: есть ошибки' : 'Найти ✓'),
    chip(M.lBad ? 'bad' : M.LV.some(x => x.st === 'ok') ? 'ok' : 'w', M.lBad ? 'Решение: есть ошибки' : M.LV.some(x => x.st === 'ok') ? 'Решение ✓' : 'Решение: нет проверенных строк'), M.AV ? chip(M.aOk ? 'ok' : 'bad', M.aOk ? 'Ответ ✓' : 'Ответ неверный') : chip('w', 'Ответ проверяется при сдаче')].join('') : '';
  const hints = T.hints.map((h, i) => i < W.hints ? `<div class="tk-hint open"><span class="n">${i + 1}</span><div>${esc(h)}</div></div>`
    : `<button class="tk-hint tk-hl" data-tk="hint" ${ro || i > W.hints ? 'disabled' : ''}><span class="n">${i + 1}</span><div>${['Какой закон применить', 'Какие формулы', 'Как довести до ответа'][i]}<small>${ro ? 'не использована' : i === W.hints ? 'открыть — оценка снизится на 1 балл' : 'сначала откройте предыдущую'}</small></div></button>`).join('');
  const res = ro ? tkGrade(M, W) : null, cx = typeof coreOn === 'function' && coreOn();
  return `<div class="tk-top"><div><div class="tk-crumb"><button class="lnk" data-tk="back">${ic('chevron-left')} Практические занятия</button> · ${esc(tp.t)} · Задача ${no} из ${list.length}</div><h1>${esc(T.title)}</h1></div><span class="sp"></span>
      ${calcBtn('ghost')}${typeof simTryBtns === 'function' ? simTryBtns(T.topic === 1 && T.sec && !/жидкост/i.test(T.sec) ? 0 : T.topic, 'btn ghost') : ''}<span class="tk-chip">Вариант <b>${V.no}</b></span>${W.att > 1 ? `<span class="tk-chip">Попытка <b>${W.att}</b></span>` : ''}${ro ? '' : `<span class="tk-chip">Проверок осталось <b>${TK_CHECKS - W.checks}</b></span>`}${!ro && W.hints ? `<span class="tk-chip acc">Оценка не выше <b>${tkCap(W)}</b></span>` : ''}</div>
    ${ro ? `<section class="tk-result g${W.grade}"><div class="tk-grade">«${W.grade}»</div><div><b>Решение сдано ${new Date(W.at).toLocaleString('ru-RU', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}</b><p>${res.why.length ? esc(res.why.join('; ')) : 'Всё решено верно, без подсказок.'}</p></div><span class="sp"></span>
      <button class="btn line" data-tk="file">${ic('file-text')} ${IS_TAURI && typeof FOLDER !== 'undefined' && FOLDER ? 'Сдать в папку класса' : 'Файл для преподавателя'}</button><button class="btn ghost" data-tk="print">${ic('printer')} Печать</button><button class="btn ghost" data-tk="again">${ic('rotate-ccw')} Решить другой вариант</button></section>` : ''}
    <div class="tk-grid2">
      <div class="tk-colL">
        <section class="tk-card2"><h3>Условие</h3><div class="tk-cond">${tkText(V)}</div>${T.fig ? `<div class="tk-fig">${TK_FIG[T.fig]}</div>` : ''}${T.img ? `<div class="tk-fig tk-img"><img src="${T.img}" alt="Рисунок к задаче" draggable="false"></div>` : ''}</section>
        ${cx ? `<section class="tk-card2 cx-tkhp"><h3><img src="img/hp/mascot.webp" alt="" draggable="false">Помощник</h3>${hints}</section>
        <section class="tk-card2 cx-tkdash"><h3>Решено в теме <b>${list.filter(t => { const w = tkWork(t.id); return w && w.done && w.grade >= 3; }).length} из ${list.length}</b></h3><div class="cx-dash">${list.map((t, i) => { const w = tkWork(t.id); return `<i class="${t === T ? 'cur' : w && w.done ? (w.grade >= 3 ? 'ok' : 'bad') : w ? 'go' : ''}" title="Задача ${i + 1}${w && w.done ? ': «' + w.grade + '»' : ''}"></i>`; }).join('')}</div><p class="tk-mute">Решение проверяет программа. Считаете вы.</p></section>
        <section class="tk-card2"><h3>Справочник</h3>${tkRef(V)}</section>` : `<section class="tk-card2"><h3>Справочник</h3>${tkRef(V)}</section>
        <section class="tk-card2"><h3>Подсказки</h3>${hints}</section>`}
        ${ro ? `<section class="tk-card2"><h3>Эталонное решение</h3>${T.sol.map(s => `<div class="tk-solr">${tkTex(s)}</div>`).join('')}
          <div class="tk-solr">${Object.values(V.Q).filter(d => d.role === 'find').map(d => tkTex(`${d.s[0]} = ${fmShow(d.si / (unTry(d.u) || { f: 1 }).f, 3).replace(/·10([⁻⁰¹²³⁴⁵⁶⁷⁸⁹]+)/, (m, e) => '·10^' + e.split('').map(c => FM_SUP[c]).join(''))} ${d.u}`)).join('<br>')}</div></section>` : ''}
      </div>
      <div class="tk-colR">
        ${tkSheet(V, W, M, ro)}
        ${ro ? '' : `<div class="tk-kbd">${TK_KEYS.map(([k, h, , , t]) => `<button class="tk-k" data-tkins="${k}" title="${t}" tabindex="-1">${h}</button>`).join('')}<span class="tk-sep"></span>${TK_GR.map(g => `<button class="tk-k gr" data-tkins="g" data-g="${g}" tabindex="-1">${g}</button>`).join('')}<span class="tk-sep"></span><button class="tk-k w" data-tk="howto" tabindex="-1">${ic('keyboard')} Справка</button></div>`}
        ${status ? `<div class="tk-status">${status}</div>` : ''}
        ${msgs.length ? `<div class="tk-msgs">${msgs.map(([w, m, st]) => `<div class="${st}"><b>${esc(w)}:</b> ${esc(m)}</div>`).join('')}${tkHpLine(T, msgs, ro)}</div>` : ''}
        ${ro ? '' : `<div class="tk-bar fz-dock"><span class="tk-mute">Решение сохраняется само.</span><span class="sp"></span><button class="btn line" data-tk="check" ${W.checks >= TK_CHECKS ? 'disabled' : ''}>${ic('list-checks')} Проверить (${TK_CHECKS - W.checks})</button><button class="btn" data-tk="submit">${ic('graduation-cap')} Сдать решение</button></div>`}
      </div></div>
    <datalist id="tk-units">${TK_UNITS.map(u => `<option value="${esc(u)}">`).join('')}</datalist>`;
}
/* ---------- ввод ---------- */
function tkInputUpd(el) {
  const W = tkWork(TK); if (!W || W.done) return;
  const k = el.dataset.tkk, i = el.dataset.i; let v = el.value;
  if (el.dataset.kind !== 'unit') { const t = fmTyping(v); if (t !== v) { const pos = el.selectionStart - (v.length - t.length); el.value = v = t; try { el.setSelectionRange(pos, pos); } catch (e) {} } }
  if (k === 'gs') W.given[i].s = v; else if (k === 'gv') W.given[i].v = v; else if (k === 'gu') W.given[i].u = v; else if (k === 'sv') W.given[i].sv = v; else if (k === 'su') W.given[i].su = v;
  else if (k === 'fs') W.find[i] = v; else if (k === 'l') W.lines[i] = v;
  else if (k === 'av' || k === 'au') { W.ans[i] = W.ans[i] || {}; W.ans[i][k === 'av' ? 'v' : 'u'] = v; }
  tkPut(W);
  if (el._mf && !el._mfIn) tkMfSet(el);
  const f = el.closest('.tk-f'); f.classList.toggle('has', !!v);
  if (k === 'l') { const pre = f.parentNode.querySelector('.tk-pre'); if (pre) { let h = ''; try { h = v.trim() && window.katex ? katex.renderToString(fmLineTex(v), { throwOnError: true }) : ''; pre.classList.remove('bad'); } catch (e) { h = e.fm ? esc(e.message) : ''; pre.classList.add('bad'); } pre.innerHTML = h; } }
}
function tkViewUpd(el) {   // после ввода: обновить красивый вид поля
  const f = el.closest('.tk-f'), vw = f && f.querySelector('.tk-v'); if (!vw) return; const v = el.value, kind = el.dataset.kind;
  vw.innerHTML = !v ? '' : kind === 'line' ? tkTex(v) : kind === 'num' ? tkTexNum(v) : kind === 'sym' ? tkTexSym(v) : esc(unNice(v));
  if (el.dataset.tkk === 'fs') { const W = tkWork(TK), box = document.querySelector('.tk-ans>div'); if (W && box) box.innerHTML = tkAnsHtml(W, null, false); }
}
function tkRender(focus) {
  tkMfSync(); const st = ui.main.scrollTop; render(); ui.main.scrollTop = st;
  if (focus) { const el = document.querySelector(`[data-tkk="${focus[0]}"][data-i="${focus[1]}"]`); if (el && el._mf) { tkMfFocus(el._mf); return; } if (el) { el.focus(); const n = el.value.length; try { el.setSelectionRange(n, n); } catch (e) {} } }
}
function tkInsert(kind, g) {
  const el = TKFOCUS && document.body.contains(TKFOCUS) ? TKFOCUS : document.querySelector('[data-tkk="l"]'); if (!el) return;
  const K = TK_KEYS.find(x => x[0] === kind), ins = kind === 'g' ? g : K[2], back = kind === 'g' ? 0 : K[2].length - K[3];
  if (el._mf) { el._mf.focus(); el._mf.executeCommand(['insert', kind === 'g' ? g : TK_MFK[kind], { selectionMode: 'placeholder' }]); return; }
  el.focus(); const a = el.selectionStart ?? el.value.length, b = el.selectionEnd ?? a, sel = el.value.slice(a, b);
  let text = ins, caret = a + ins.length - back;
  if (sel && (kind === 'sqrt' || kind === 'par')) { text = kind === 'sqrt' ? `sqrt(${sel})` : `(${sel})`; caret = a + text.length; }
  else if (sel && kind === 'frac') { text = `(${sel})/()`; caret = a + text.length - 1; }
  el.value = el.value.slice(0, a) + text + el.value.slice(b); try { el.setSelectionRange(caret, caret); } catch (e) {}
  tkInputUpd(el);
}
function tkAddRef(sym, v, u) {
  const W = tkWork(TK); if (!W || W.done) return;
  if (W.given.some(g => tkNormSym(g.s) === tkNormSym(sym) && g.v.trim())) return toast(`${esc(sym)} уже есть в «Дано»`);
  const empty = W.given.findIndex(g => !g.s.trim() && !g.v.trim() && !g.u.trim());
  const row = { s: sym, v: v, u: u, sv: '', su: '' }; if (empty >= 0) W.given[empty] = row; else W.given.push(row);
  tkPut(W); tkRender();
}
function tkPrint(V, W) {
  const M = tkCheck(V, W, true), G = tkGrade(M, W);
  $('#printroot').innerHTML = `<div class="tk-print"><h2>${esc(V.T.title)}</h2><p>${esc(PROFILE.fio)}${PROFILE.group ? ', ' + esc(PROFILE.group) + ' ' + grpW('n') : ''} · вариант ${V.no} · ${new Date(W.at || Date.now()).toLocaleDateString('ru-RU')}</p>
    <p class="tk-pcond">${tkText(V)}</p>${tkSheet(V, W, M, true)}<p><b>Оценка программы: «${G.g}»</b>${G.why.length ? ' — ' + esc(G.why.join('; ')) : ''}</p></div>`;
  window.print();
}
/* ---------- файл результата для преподавателя ---------- */
function packTask(W) {
  const V = tkVariant(tkTask(W.id), W.seed), M = tkCheck(V, W, true), G = tkGrade(M, W);
  const state = { fio: PROFILE.fio, group: PROFILE.group || '', task: { tid: W.id, title: V.T.title, topic: V.T.topic, def: V.T.custom ? V.T.def : undefined, no: V.no, gas: V.gas, vals: V.vals, grade: W.grade, why: G.why, W } };
  const body = { format: RESULT_FORMAT, v: 1, kind: 'task', lab: 'task', app: APP_VER, saved: new Date().toISOString(), student: { fio: PROFILE.fio, group: PROFILE.group || '' }, state, summary: { grade: W.grade } };
  return JSON.stringify(Object.assign({}, body, { sig: hmac256(SIG_KEY, JSON.stringify(body)) }));
}
const taskFileName = W => `Задача_${W.id}_${safeName(PROFILE.fio) || who('n')}${PROFILE.group ? '_' + safeName(PROFILE.group) : ''}.lw3`;
async function tkSubmitFile(W, auto) {
  if (IS_TAURI && typeof FOLDER !== 'undefined' && FOLDER) {
    try { const p = await tauri('write_lw3', { dir: FOLDER, name: taskFileName(W), contents: packTask(W) }); toast(`${ic('circle-check')} Решение сдано в папку: ${esc(p)}`); return; }
    catch (e) { toast(`Не удалось сдать в папку (${esc(String(e))}). Сохраните файл вручную.`, 'bad'); if (auto) return; }
  }
  if (!auto) saveFile(taskFileName(W), packTask(W), 'lw3', 'Файл решения');
}
/* ---------- образец решения ---------- */
/* число в записи курсанта: 4 значащие цифры, «·10^n» для больших и малых */
function tkNumSrc(v) {
  if (v === 0) return '0'; const a = Math.abs(v), e = Math.floor(Math.log10(a));
  if (Number.isInteger(v) && a < 1e6) return String(v);
  if (e >= -2 && e < 5) return String(+v.toPrecision(4)).replace('.', ',');
  const m = +(v / Math.pow(10, e)).toPrecision(4); return `${String(m).replace('.', ',')}·10^${e}`;
}
function tkSubst(n, env) {
  if (!n) return n;
  if (n.t === 'sym') { const k = fmKey(n.n, n.sub) + (n.pr || ''); if (!(k in env)) return n; const node = fmParse(tkNumSrc(Math.abs(env[k]))).sides[0].ast; return env[k] < 0 ? { t: 'par', a: { t: 'neg', a: node } } : node; }
  const o = Object.assign({}, n); ['a', 'b'].forEach(k => { if (n[k]) o[k] = tkSubst(n[k], env); }); return o;
}
function tkExEnv(V) { const env = {}; for (const d of Object.values(V.Q)) for (const s of d.s) { const k = tkNormSym(s); if (k && !(k in env)) env[k] = d.si; } return env; }
/* строка шага: формула; при calc — подстановка чисел (в СИ) и результат в нужной единице */
function tkStepTex(st, env) {
  const P = fmParse(fmTyping(st.f)), main = fmLineTex(fmTyping(st.f)); if (!st.calc) return { main };
  const L = P.sides[0].ast, Rr = P.sides[P.sides.length - 1].ast, v = fmEval(Rr, env), U = unParse(st.calc), shown = (v - (U.off || 0)) / U.f;
  return { main, calc: `${fmTex(L)} = ${fmTex(tkSubst(Rr, env))} \\approx ${fmTex(fmParse(tkNumSrc(+shown.toPrecision(3))).sides[0].ast)}${fmUnitTex(unNice(st.calc))}`, v };
}
function tkExample(T) {
  if (!window.katex) { katexLoad().then(() => { if (PAGE === 'tasks' && TK) render(); }); return `<p class="mute">Загрузка…</p>`; }
  const V = tkVariant(T, 'example'), env = tkExEnv(V), tp = tkTopic(T.topic), kt = s => katex.renderToString(s, { throwOnError: false });
  const val = d => `${fmShow(d.v, 4)} ${unNice(d.u)}`.trim();
  const given = Object.values(V.Q).filter(d => d.role !== 'find' && d.role !== 'aux');
  const giv = given.map(d => { const U = unTry(d.u) || { f: 1 }, si = unIsSI(U) || U.none;
    return `<tr title="${esc((d.n || '') + (d.role === 'const' ? ' (справочник)' : ''))}"><td>${tkTexSym(d.s[0])} = ${esc(val(d))}</td><td>${si ? '' : `${esc(fmShow(d.si, 4))} ${esc(tbSIUnit(U))}`}</td></tr>`; }).join('');
  const finds = Object.values(V.Q).filter(d => d.role === 'find');
  let k = 0; const steps = T.steps.map(st => { const S = tkStepTex(st, env); return `<li class="tk-xs"><span class="tk-xn">${++k}</span><div><p>${esc(st.e)}</p><div class="tk-xf">${kt(S.main)}</div>${S.calc ? `<div class="tk-xf calc">${kt(S.calc)}</div>` : ''}</div></li>`; }).join('');
  const ans = finds.map(d => { const U = unTry(d.u) || { f: 1 }; return `${tkTexSym(d.s[0])} ≈ <b>${esc(fmShow((d.si - (U.off || 0)) / U.f, 3))}</b> ${esc(unNice(d.u))}`; }).join('; ');
  const others = tkExList(T.topic), i = others.indexOf(T), nxt = others[i + 1];
  return `<div class="tk-top"><div><div class="tk-crumb"><button class="lnk" data-tk="back">${ic('chevron-left')} Практические занятия</button> · ${esc(tp.t)} · Образец ${i + 1} из ${others.length}</div><h1>${esc(T.title)}</h1></div><span class="sp"></span>
      ${tp.note ? `<button class="btn ghost" data-d="note" data-v="${tp.note}">${ic('notebook-pen')} Конспект</button>` : ''}</div>
    <div class="tk-ex">
      <section class="card"><h3>${ic('file-text')} Условие</h3><div class="tk-cond">${tkText(V)}</div>${T.img ? `<div class="tk-fig tk-img"><img src="${T.img}" alt="Рисунок к задаче" draggable="false"></div>` : ''}</section>
      <section class="card tk-xidea"><h3>${ic('lightbulb')} С чего начать</h3><p>${esc(T.idea)}</p></section>
      <section class="tk-sheet tk-xsheet"><div class="tk-xgrid"><div><h4>Дано</h4><table class="tk-xg"><tr><th></th><th>СИ</th></tr>${giv}</table>
          <h4>Найти</h4><p>${finds.map(d => tkTexSym(d.s[0])).join(', ')} — ?</p></div>
        <div><h4>Решение</h4><ol class="tk-xsteps">${steps}</ol><h4>Ответ</h4><p class="tk-xans">${ans}</p></div></div></section>
      ${T.note ? `<section class="card tk-xnote">${ic('info')} ${esc(T.note)}</section>` : ''}
      <div class="row fz-dock"><button class="btn ghost" data-tk="back">${ic('chevron-left')} К списку</button><span class="sp"></span>${nxt ? `<button class="btn line" data-tk="open" data-v="${nxt.id}">Следующий образец ${ic('chevron-right')}</button>` : ''}${(() => { const t = tkTopicList(T.topic)[0]; return t ? `<button class="btn" data-tk="open" data-v="${esc(t.id)}">${ic('pencil')} Решить задачу самому</button>` : ''; })()}</div>
    </div>`;
}
/* ---------- действия ---------- */
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-tk]'); if (!b || !PROFILE) return; const d = b.dataset;
  if (TK) tkMfSync();
  const W = TK ? tkWork(TK) : null;
  switch (d.tk) {
    case 'open': TK = d.v; TKMARK = null; PAGE = 'tasks'; SCREEN = 'labs'; render(); ui.main.scrollTop = 0; break;
    case 'back': TK = ''; TKMARK = null; render(); ui.main.scrollTop = 0; break;
    case 'howto': tkHowto(); break;
    case 'flt': TKF = +d.v; try { localStorage.setItem('fz-tkf', TKF); } catch (e) {} render(); break;
    case 'cload': pickFiles('ctasks'); break;
    case 'cdel': fzAsk('Уже начатые решения сохранятся, задачи можно загрузить из файла снова.', () => { store.set(TK_CKEY, []); TK_CUST = null; render(); toast('Задачи преподавателя убраны'); }, { title: `Убрать задачи преподавателя (${tkCustom().length})?`, yes: 'Убрать', danger: true }); break;
    case 'add-given': W.given.push({ s: '', v: '', u: '', sv: '', su: '' }); tkPut(W); tkRender(['gs', W.given.length - 1]); break;
    case 'add-find': W.find.push(''); tkPut(W); tkRender(['fs', W.find.length - 1]); break;
    case 'add-line': W.lines.push(''); tkPut(W); tkRender(['l', W.lines.length - 1]); break;
    case 'del-given': W.given.splice(+d.i, 1); if (!W.given.length) W.given.push({ s: '', v: '', u: '', sv: '', su: '' }); tkPut(W); TKMARK = null; tkRender(); break;
    case 'del-find': W.find.splice(+d.i, 1); if (!W.find.length) W.find.push(''); tkPut(W); TKMARK = null; tkRender(); break;
    case 'ref': tkAddRef(d.s, d.vv, d.u); break;
    case 'hint': if (W.done || W.hints >= 3) break; fzAsk('Оценка за задачу снизится на 1 балл.', () => { W.hints++; tkPut(W); tkRender(); }, { title: `Открыть подсказку ${W.hints + 1}?`, yes: 'Открыть', icon: 'lightbulb' }); break;
    case 'check': { if (W.checks >= TK_CHECKS) break; W.checks++; tkPut(W); TKMARK = { id: W.id, M: tkCheck(TKV, W, false) }; tkRender();
      const M = TKMARK.M; toast(M.gBad || M.sBad || M.fBad || M.lBad ? 'Есть ошибки — они отмечены красным.' : 'Ошибок не найдено. Ответ проверяется при сдаче.', M.gBad || M.sBad || M.fBad || M.lBad ? 'bad' : ''); break; }
    case 'submit': {
      const fsyms = W.find.map(tkNormSym).filter(Boolean);
      const part = !fsyms.length || fsyms.some(s => !(W.ans[s] && String(W.ans[s].v || '').trim()));
      fzAsk(part ? 'Ответ записан не полностью. После сдачи изменить решение будет нельзя.' : 'После сдачи изменить его будет нельзя.', () => {
        const M = tkCheck(TKV, W, true), G = tkGrade(M, W); W.done = true; W.grade = G.g; W.at = new Date().toISOString(); tkPut(W); TKMARK = null; render(); ui.main.scrollTop = 0;
        toast(`${ic('award')} Решение сдано. Оценка «${G.g}».`); tkSubmitFile(W, true); }, { title: part ? 'Сдать решение так?' : 'Сдать решение?', yes: 'Сдать', icon: 'graduation-cap' }); break; }
    case 'file': tkSubmitFile(W); break;
    case 'print': tkPrint(TKV, W); break;
    case 'again': fzAsk('Прежнее решение останется в сданном файле, если Вы его сохранили.', () => { const N = tkNewWork(W.id, (W.att || 1) + 1); tkPut(N); TKMARK = null; render(); ui.main.scrollTop = 0; }, { title: 'Решить заново с другими числами?', yes: 'Решить заново', icon: 'rotate-ccw' }); break;
  }
});
document.addEventListener('mousedown', e => { const b = e.target.closest && e.target.closest('[data-tkins]'); if (!b) return; e.preventDefault(); tkInsert(b.dataset.tkins, b.dataset.g); });
document.addEventListener('focusin', e => { const t = e.target._tkin || e.target; if (t.dataset && t.dataset.tkk) { TKFOCUS = t; if (t.dataset.tkk === 'l' && !t._mf) tkInputUpd(t); } });
document.addEventListener('input', e => { if (e.target.dataset && e.target.dataset.tkk) tkInputUpd(e.target); });
document.addEventListener('focusout', e => { const t = e.target._tkin || e.target; if (t.dataset && t.dataset.tkk) tkViewUpd(t); });
document.addEventListener('keydown', e => {
  const el = e.target._tkin || e.target; if (!el.dataset || !el.dataset.tkk || PAGE !== 'tasks' || !TK) return;
  if (el._mf) tkMfSync();
  const W = tkWork(TK); if (!W || W.done) return; const k = el.dataset.tkk, i = +el.dataset.i;
  const W2 = W;
  if (e.key === 'Enter' && k === 'l') { e.preventDefault(); W2.lines.splice(i + 1, 0, ''); tkPut(W2); tkRender(['l', i + 1]); }
  else if (e.key === 'Enter' && (k === 'gs' || k === 'gv' || k === 'gu' || k === 'sv' || k === 'su')) { e.preventDefault(); if (i === W2.given.length - 1) { W2.given.push({ s: '', v: '', u: '', sv: '', su: '' }); tkPut(W2); } tkRender(['gs', i + 1]); }
  else if (e.key === 'Enter' && k === 'fs') { e.preventDefault(); if (i === W2.find.length - 1) { W2.find.push(''); tkPut(W2); } tkRender(['fs', i + 1]); }
  else if (e.key === 'Backspace' && k === 'l' && !el.value && W2.lines.length > 1) { e.preventDefault(); W2.lines.splice(i, 1); tkPut(W2); tkRender(['l', Math.max(0, i - 1)]); }
  else if (e.key === 'ArrowDown' && k === 'l' && i < W2.lines.length - 1) { e.preventDefault(); tkRender(['l', i + 1]); }
  else if (e.key === 'ArrowUp' && k === 'l' && i > 0) { e.preventDefault(); tkRender(['l', i - 1]); }
});

/* ---------- кабинет преподавателя: решения задач ---------- */
const TGKEY = 'lw3d-tgrades';
function tRowTask(r) {
  const S = r.d.state, x = S.task || {}, same = !!r.d.summary && r.d.summary.grade === x.grade, ok = r.ok && same;
  const man = store.get(TGKEY, {})[tKey(S.fio, S.group) + '|' + x.tid];
  return { fio: S.fio || r.d.student.fio || '—', group: S.group || r.d.student.group || '', x, auth: ok, old: r.old && same, man, final: man || x.grade };
}
function vTeacherTask() {
  const rows = TVIEW.map(tRowTask), fake = rows.filter(r => !r.auth).length, avg = rows.length ? (rows.reduce((s, r) => s + (r.final || 0), 0) / rows.length).toFixed(1).replace('.', ',') : '—';
  ui.main.innerHTML = `<div class="head"><div><h1>Решения задач</h1><p class="mute">Файлы решений с практических занятий. Откройте решение, чтобы увидеть лист ${who('g')} целиком и при необходимости поставить свою оценку.</p></div><div class="sp"></div>
      <button class="btn line" data-t="csv" ${rows.length ? '' : 'disabled'}>${ic('grid-3x3')} В Excel (CSV)</button><button class="btn" data-t="add">${ic('plus')} Добавить файлы</button></div>
    <div class="stats"><div class="stat"><small>Решений</small><b>${rows.length}</b></div><div class="stat"><small>Средняя оценка</small><b>${avg}</b></div>
      <div class="stat"><small>Подлинность</small><b style="color:${fake ? 'var(--bad)' : 'var(--ok)'}">${rows.length ? (fake ? `${fake} под вопросом` : 'всё в порядке') : '—'}</b></div></div>
    <section class="card mt" style="padding:0; overflow:hidden">${rows.length ? `<table class="tt"><tr><th>${who('n', 1)}</th><th>${grpW('n', 1)}</th><th>Задача</th><th>Вариант</th><th>Сдано</th><th>Подсказки</th><th>Программа</th><th>Итог</th><th>Подлинность</th></tr>
      ${rows.map((r, i) => `<tr class="r" data-t="open" data-v="${i}"><td><div style="display:flex; gap:10px; align-items:center">${ava(r.fio)}<b>${esc(r.fio)}</b></div></td><td>${esc(r.group)}</td>
        <td>${esc(r.x.title || r.x.tid)}${r.x.W && r.x.W.att > 1 ? ` <span class="pill warn">попытка ${r.x.W.att}</span>` : ''}</td><td class="n">${r.x.no || ''}</td><td data-s="${r.x.W && r.x.W.at ? +new Date(r.x.W.at) : ''}">${r.x.W && r.x.W.at ? new Date(r.x.W.at).toLocaleString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : ''}</td>
        <td class="n">${r.x.W ? r.x.W.hints : ''}</td><td><span class="fz-best g${r.x.grade}">«${r.x.grade}»</span></td><td>${r.man ? `<span class="fz-best g${r.man}">«${r.man}»</span> <small class="mute">преп.</small>` : `<span class="fz-best g${r.final}">«${r.final}»</span>`}</td>
        <td>${sigPill(r.auth, r.old)}</td></tr>`).join('')}</table>`
      : '<p class="mute center" style="padding:30px">Файлов решений пока нет. ' + who('n', 1) + ' сохраняет файл после сдачи задачи (или он сам попадает в папку класса).</p>'}</section>`;
}
function tOpenTask(r) {
  const row = tRowTask(r), x = row.x; let T = tkTask(x.tid); if (!T && x.def) try { T = tkHydrate(x.def); } catch (e) {}
  if (!T || !x.W) return modal('Решение задачи', '<p>Эта задача отсутствует в сборнике этой версии программы.</p>');
  const V = tkVariant(T, x.W.seed), M = tkCheck(V, x.W, true);
  const k = tKey(row.fio, row.group) + '|' + x.tid;
  const show = () => { modal(`${esc(row.fio)} · ${esc(row.group)} · ${esc(T.title)}`, `${sigWarn(row.auth, row.old)}
    <div class="stats"><div class="stat"><small>Оценка программы</small><b>«${x.grade}»</b></div><div class="stat"><small>Подсказки</small><b>${x.W.hints}</b></div><div class="stat"><small>Проверок</small><b>${x.W.checks}</b></div><div class="stat"><small>Вариант</small><b>${V.no}</b></div></div>
    <p class="mute small">${esc((x.why || []).join('; ') || 'Решено верно, без подсказок.')}</p>
    <div class="tk-cond mt">${tkText(V)}</div><div class="mt">${tkSheet(V, x.W, M, true)}</div>
    <details class="mt"><summary>Эталонное решение</summary>${T.sol.map(s => `<div class="tk-solr">${tkTex(s)}</div>`).join('')}</details>
    <div class="tk-man mt"><b>Ваша оценка:</b>${[5, 4, 3, 2].map(g => `<button class="btn ${row.man === g ? '' : 'line'}" data-t="tgrade" data-v="${g}" data-k="${esc(k)}">«${g}»</button>`).join('')}${row.man ? `<button class="btn ghost" data-t="tgrade" data-v="0" data-k="${esc(k)}">${ic('x')} Убрать</button>` : ''}</div>`); };
  if (!window.katex) katexLoad().then(show); else show();
}
function tCsvTask() {
  const q = v => { const s = String(v ?? ''); return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const head = ['ФИО', grpW('n', 1), 'Тема', 'Задача', 'Вариант', 'Попытка', 'Сдано', 'Подсказки', 'Оценка программы', 'Оценка преподавателя', 'Подлинность'];
  const lines = TVIEW.map(tRowTask).map(r => [r.fio, r.group, (tkTopic(r.x.topic) || {}).t || '', r.x.title, r.x.no, r.x.W ? r.x.W.att : '', r.x.W && r.x.W.at ? new Date(r.x.W.at).toLocaleString('ru-RU') : '', r.x.W ? r.x.W.hints : '', r.x.grade, r.man || '', sigWord(r.auth, r.old)].map(q).join(';'));
  return '﻿' + [head.map(q).join(';'), ...lines].join('\r\n');
}

document.addEventListener('change', e => { const t = e.target; if (t && t.dataset && 'tkf' in t.dataset) { TKF = +t.value; render(); ui.main.scrollTop = 0; } });

/* ---------- формулы «как в тетради» прямо при вводе (MathLive) ----------
   Строки решения набираются в поле, которое сразу показывает дробь, корень, степень, индекс и греческие буквы.
   Внутри по-прежнему хранится привычный текст (v = sqrt(2gh)): проверка, файлы и кабинет преподавателя не меняются.
   Если MathLive не загрузился - остаётся обычное поле с подсказкой-просмотром. */
const TK_MFK = { frac: '\\frac{#@}{#?}', sqrt: '\\sqrt{#@}', pow: '^{#?}', sub: '_{#?}', e10: '\\cdot10^{#?}', dot: '\\cdot', par: '\\left(#@\\right)' };
let MLP = null;
function mlLoad() {
  if (MLP) return MLP;
  MLP = new Promise(res => { const sc = document.createElement('script'); sc.src = 'mathlive/mathlive.min.js';
    sc.onload = () => { try { const M = window.MathfieldElement; M.fontsDirectory = new URL('katex/fonts/', location.href).href; M.soundsDirectory = null; M.keypressSound = null; M.plonkSound = null; } catch (e) {} res(!!window.MathfieldElement); };
    sc.onerror = () => res(false); document.head.appendChild(sc); });
  return MLP;
}
/* MathLive -> наш текст: ascii-math почти совпадает с привычной записью */
function tkFromMf(mf) {
  let a = ''; try { a = mf.getValue('ascii-math'); } catch (e) { return ''; }
  return fmTyping(a.replace(/"([^"]*)"/g, ' $1').replace(/_\(([0-9A-Za-zА-Яа-яЁёα-ωΑ-Ω]+)\)/g, '_$1').replace(/\s*\*\s*/g, '·').replace(/\s+/g, ' ').trim()).replace(/(?<![A-Za-z])([A-Za-zα-ωΑ-ΩΔ0-9]) (?=[A-Za-zα-ωΑ-ΩΔ](?![A-Za-z]))/g, '$1');   // «2g h» -> «2gh», «ρ g h» -> «ρgh»
}
function tkMfSet(inp) { let t = ''; try { t = inp.value.trim() ? fmLineTex(fmTyping(inp.value)) : ''; } catch (e) { t = inp.value; } try { inp._mf.setValue(t, { silenceNotifications: true }); } catch (e) {} }
/* новое поле формулы готово к вводу не сразу (~0,1 с): нажатое за это время не теряется, а вводится, когда поле готово */
let TKPEND = null, TKBUF = '';
function tkMfReady(m) { return !!(m.shadowRoot && m.shadowRoot.activeElement); }
function tkMfFocus(m) {
  TKPEND = m; TKBUF = ''; const t0 = Date.now();
  (function wait() {
    if (TKPEND !== m) return;
    try { m.focus(); } catch (e) {}
    if (!(tkMfReady(m) || !m.isConnected || Date.now() - t0 > 2000)) return setTimeout(wait, 15);
    TKPEND = null; const buf = TKBUF; TKBUF = ''; if (!buf || !tkMfReady(m)) return;
    const n = buf.indexOf('\n'), text = n < 0 ? buf : buf.slice(0, n);
    if (text) try { m.executeCommand(['typedText', text]); } catch (e) {}
    if (n >= 0) { m.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); if (TKPEND) TKBUF = buf.slice(n + 1); }   // Enter создал следующую строку - остальное туда
  })();
}
document.addEventListener('keydown', e => {
  // пока накопленное не вставлено - все нажатия в очередь, иначе на медленном движке (Windows 7) буквы перемешиваются
  if (!TKPEND || e.ctrlKey || e.altKey || e.metaKey || !(e.key.length === 1 || e.key === 'Enter')) return;
  e.preventDefault(); e.stopPropagation(); TKBUF += e.key === 'Enter' ? '\n' : e.key;
}, true);
function tkMfSync() {   // MathLive сообщает о вводе с задержкой: перед перерисовкой и клавишами забрать строки прямо из полей
  document.querySelectorAll('math-field.tk-mf').forEach(m => { const inp = m._tkin; if (!inp || !inp.isConnected) return; const v = tkFromMf(m); if (v !== inp.value) { inp._mfIn = true; inp.value = v; tkInputUpd(inp); inp._mfIn = false; } });
}
function tkMfUp() {
  if (window.FZ_PLAINMATH || PAGE !== 'tasks' || !TK) return;
  const ins = [...document.querySelectorAll('.tk-f:not(.ro) input[data-kind="line"]')].filter(i => !i._mf); if (!ins.length) return;
  if (!window.MathfieldElement) { mlLoad().then(ok => { if (ok) tkMfUp(); }); return; }
  ins.forEach(inp => {
    const mf = new MathfieldElement(); mf.className = 'tk-mf'; mf._tkin = inp; inp._mf = mf;
    mf.mathVirtualKeyboardPolicy = 'manual'; mf.smartFence = true; mf.smartSuperscript = true;
    try { mf.menuItems = []; } catch (e) {}
    mf.setAttribute('aria-label', 'Строка решения');
    inp.closest('.tk-f').classList.add('mf'); inp.after(mf); tkMfSet(inp);
    mf.addEventListener('input', () => { inp._mfIn = true; inp.value = tkFromMf(mf); tkInputUpd(inp); inp._mfIn = false; });
    if (!inp.value && inp.placeholder) mf.placeholder = '\\text{' + inp.placeholder.replace(/[{}\\]/g, '') + '}';
  });
}
