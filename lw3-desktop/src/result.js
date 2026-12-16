/* =====================================================================
   Файл работы (.lw3): состояние работы + подпись HMAC-SHA256. Общий для программ
   для Windows/Linux и Android — преподаватель проверяет файлы с любого устройства одинаково.
   Ждёт от оболочки: APP_VER, l3Load, ensureMeta, hmac256 (sha256.js).
   ===================================================================== */
/* Ключ подписи с 2.23 выводит build.py из секрета сборки (PBKDF2 от пароля кафедры, как ключ сети училища) —
   в открытом коде на GitHub его нет. SIG_KEY_V1 — ключ версий до 2.23: он был в открытом коде, поэтому файлы
   с такой подписью преподаватель видит как «подпись до 2.23» (не «подлинный»): их стоит проверить вручную. */
const SIG_KEY_V1 = 'lw3:kafedra-fiziki:Clement-Desormes:v1';
const SIG_KEY = (typeof TEACHER_PW === 'object' && TEACHER_PW && TEACHER_PW.sk) || SIG_KEY_V1;
const RESULT_FORMAT = 'lw3-result';
/* lab — номер работы (1, 2, 3); старые файлы без lab — это ЛР 3 */
function packResult() {
  const n = typeof LAB === 'number' ? LAB : 3, L = typeof LABS === 'object' ? LABS[n] : null, S = L ? L.load() : l3Load(); ensureMeta(S);
  let sum = null; try { if (S.done || S.max >= S.step) sum = L ? L.nums() : null; } catch (e) { sum = null; }
  if (n === 3 && !(S.runs && S.runs.length === L3.N)) sum = null;
  const body = { format: RESULT_FORMAT, v: 1, app: APP_VER, saved: new Date().toISOString(), student: { fio: S.fio || '', group: S.group || '' },
    state: S, summary: sum };
  if (n !== 3) body.lab = n;
  return JSON.stringify(Object.assign({}, body, { sig: hmac256(SIG_KEY, JSON.stringify(body)) }));
}
function unpackResult(text) {
  let d; try { d = JSON.parse(text); } catch (e) { return { err: 'это не файл результата «Физпрактикума»' }; }
  if (!d || d.format !== RESULT_FORMAT || !d.state) return { err: 'это не файл результата «Физпрактикума»' };
  const { sig, ...body } = d;
  const txt = JSON.stringify(body), ok = typeof sig === 'string' && sig === hmac256(SIG_KEY, txt);
  const old = !ok && SIG_KEY !== SIG_KEY_V1 && typeof sig === 'string' && sig === hmac256(SIG_KEY_V1, txt);
  if (!body.lab) body.lab = 3;
  return { d: body, ok, old };
}
const safeName = s => String(s || '').trim().replace(/[\\/:*?"<>|]+/g, '').replace(/\s+/g, '_').slice(0, 60);

/* отметка подлинности в таблицах преподавателя: подлинный / подпись до 2.23 / изменён */
function sigPill(auth, old) {
  if (auth) return `<span class="pill ok">${ic('circle-check')} подлинный</span>`;
  if (old) return `<span class="pill warn" title="Файл подписан программой версии до 2.23: тогда ключ подписи был в открытом коде. Сверьте результат с ${who('i')}.">${ic('triangle-alert')} подпись до 2.23</span>`;
  return `<span class="pill bad">${ic('circle-x')} изменён</span>`;
}
const sigWord = (auth, old) => auth ? 'подлинный' : old ? 'подпись до 2.23' : 'ИЗМЕНЁН';
const sigWarn = (auth, old) => auth ? '' : old ? `<p class="pill warn" style="margin-bottom:12px">${ic('triangle-alert')} Файл подписан программой версии до 2.23 — сверьте результат с ${who('i')}</p>` : `<p class="pill bad" style="margin-bottom:12px">${ic('circle-x')} Файл изменён после сохранения в программе — результат не подтверждён</p>`;
