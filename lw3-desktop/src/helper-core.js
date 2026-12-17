/* =====================================================================
   «Физпрактикум» - Помощник: ядро без окна (работает и в программе, и в тестах node).
   Полностью свой и автономный: без интернета и без нейросетей. Понимает русский текст
   (формы слов, опечатки, латиница вместо кириллицы, разговорные слова), находит в карте знаний
   величины, законы, термины, работы, вопросы о программе и отвечает живой речью на «Вы».
   Карта знаний - dist/helper/kb.json (собирает helper_kb.py из helper/*.txt).
   ===================================================================== */
const HP = (() => {
  /* ---------- текст: нормализация, раскладка, основа слова ---------- */
  const LAT = 'qwertyuiop[]asdfghjkl;\'zxcvbnm,.`', CYR = 'йцукенгшщзхъфывапролджэячсмитьбюё';
  const fixLayout = s => {   // «xnj nfrjt cbkf» → «что такое сила» (если латиница не похожа на обозначения)
    const w = s.split(/\s+/).filter(Boolean);
    if (w.length < 2 || /[а-яё]/i.test(s)) return s;
    const lat = w.filter(x => /^[a-z;\[\]',.`]{3,}$/i.test(x)).length; if (lat < Math.max(2, w.length * 0.6)) return s;
    return s.toLowerCase().split('').map(ch => { const i = LAT.indexOf(ch); return i >= 0 ? CYR[i] : ch; }).join('');
  };
  const norm = s => fixLayout(String(s || '')).toLowerCase().replace(/ё/g, 'е').replace(/[«»"“”„]/g, ' ').replace(/[–—]/g, '-');
  // основа слова: Snowball для русского (Портер), без внешних библиотек
  const RVRE = /^(.*?[аеиоуыэюя])(.*)$/;
  const PG1 = /([ая])(в|вши|вшись)$/, PG2 = /(ив|ивши|ившись|ыв|ывши|ывшись)$/, REFL = /(ся|сь)$/;
  const ADJ = /(ее|ие|ые|ое|ими|ыми|ей|ий|ый|ой|ем|им|ым|ом|его|ого|ему|ому|их|ых|ую|юю|ая|яя|ою|ею)$/;
  const PART1 = /([ая])(ем|нн|вш|ющ|щ)$/, PART2 = /(ивш|ывш|ующ)$/;
  const VERB1 = /([ая])(ла|на|ете|йте|ли|й|л|ем|н|ло|но|ет|ют|ны|ть|ешь|нно)$/;
  const VERB2 = /(ила|ыла|ена|ейте|уйте|ите|или|ыли|ей|уй|ил|ыл|им|ым|ен|ило|ыло|ено|ят|ует|уют|ит|ыт|ены|ить|ыть|ишь|ую|ю)$/;
  const NOUN = /(а|ев|ов|ие|ье|е|иями|ями|ами|еи|ии|и|ией|ей|ой|ий|й|иям|ям|ием|ем|ам|ом|о|у|ах|иях|ях|ы|ь|ию|ью|ю|ия|ья|я)$/;
  const DER = /ость?$/, SUP = /(ейше|ейш)$/;
  const STEMC = new Map();
  function stem(w) {
    if (w.length < 3 || !/[а-я]/.test(w)) return w;
    const c = STEMC.get(w); if (c) return c;
    // «напряжённость» (поля) и «напряжение» (вольты) - разные величины, общую основу им не даём
    if (/^напряж[её]нност/.test(w)) return 'напряженност';
    const m = RVRE.exec(w); if (!m) return w;
    const pre = m[1]; let rv = m[2], t;
    if ((t = rv.replace(PG1, '$1')) !== rv || (t = rv.replace(PG2, '')) !== rv) rv = t;
    else {
      rv = rv.replace(REFL, '');
      if ((t = rv.replace(ADJ, '')) !== rv) { rv = t; if ((t = rv.replace(PART1, '$1')) !== rv || (t = rv.replace(PART2, '')) !== rv) rv = t; }
      else if ((t = rv.replace(VERB1, '$1')) !== rv || (t = rv.replace(VERB2, '')) !== rv) rv = t;
      else rv = rv.replace(NOUN, '');
    }
    rv = rv.replace(/и$/, '');
    // R2 для словообразовательного окончания: упрощённо - если основа достаточно длинная
    if (rv.length > 4) rv = rv.replace(DER, '');
    if (/нн$/.test(rv)) rv = rv.slice(0, -1); else if ((t = rv.replace(SUP, '')) !== rv) { rv = t; if (/нн$/.test(rv)) rv = rv.slice(0, -1); } else rv = rv.replace(/ь$/, '');
    const r = pre + rv; STEMC.set(w, r); return r;
  }
  // греческие буквы словами → обозначение
  const GREEK = { альфа: 'α', бета: 'β', гамма: 'γ', дельта: 'Δ', эпсилон: 'ε', дзета: 'ζ', эта: 'η', тета: 'θ', каппа: 'κ', лямбда: 'λ', лямбду: 'λ', мю: 'μ', ню: 'ν', кси: 'ξ', пи: 'π', ро: 'ρ', сигма: 'σ', тау: 'τ', фи: 'φ', хи: 'χ', пси: 'ψ', омега: 'ω', омегу: 'ω', омеги: 'ω', лямбды: 'λ', эпсилона: 'ε', сигмы: 'σ' };
  const words = s => norm(s).match(/[a-zа-я0-9α-ωΔΦΨΩΛ]+(?:_[a-zа-я0-9]+)?/gi) || [];

  /* ---------- карта знаний: загрузка и указатели ---------- */
  let KB = null, NOTES = null, BANK = null;
  const IX = { alias: new Map(), sym: new Map(), vocab: new Map(), raw: new Map(), byId: new Map(), secs: [], df: new Map(), qa: [], qidf: new Map(), qmax: 1, syn: new Map() };
  const key = ws => ws.map(stem).join(' ');
  function addAlias(name, ent, w = 1) {
    const ws = words(name); if (!ws.length) return;
    const k = key(ws); const a = IX.alias.get(k) || []; if (!a.some(x => x.e === ent)) a.push({ e: ent, w, n: ws.length }); IX.alias.set(k, a);
    ws.forEach(x => { const s = stem(x); IX.vocab.set(s, (IX.vocab.get(s) || 0) + 3); if (x.length > 3 && /[а-я]/.test(x)) IX.raw.set(x, s); });
  }
  function load(kb, notes, bank) {
    KB = kb; NOTES = notes || NOTES; BANK = bank || BANK;
    IX.alias.clear(); IX.raw.clear(); FZC.clear(); IX.sym.clear(); IX.byId.clear(); IX.vocab.clear(); IX.secs = []; IX.df.clear();
    // сначала свои записи, потом понятия, набранные из конспектов: те не перебивают готовые статьи («фотоэффекте» ≠ фотоэффект)
    for (const pass of [0, 1]) for (const kind of ['q', 'law', 'term', 'how', 'lab', 'rb', 'topic']) for (const e of (KB[kind] || [])) {
      if (!e.auto !== !pass) continue;
      e.kind = kind; IX.byId.set(e.id, e);
      (e.n || []).forEach((n, i) => { if (!pass || !IX.alias.has(key(words(n)))) addAlias(n, e, pass ? 0.85 : i ? 0.9 : 1); });
      (e.sym || []).forEach(s => { const a = IX.sym.get(s) || []; a.push(e); IX.sym.set(s, a); });
      // формула словами из букв: «I=U/R», «F = m*a»
      if (kind === 'law' && e.e && words(e.e).length >= 3) addAlias(e.e, e, 0.9);
    }
    Object.entries(KB.syn || {}).forEach(([w, c]) => IX.vocab.set(stem(norm(w)), 1));
    if (NOTES) indexNotes(NOTES);
    indexQa();
  }
  // разделы конспектов - запасной поиск (BM25 по основам слов), когда в карте ответа нет
  function indexNotes(N) {
    IX.secs = [];
    (N.notes || []).forEach(n => (n.idx || []).forEach(x => {
      const ws = words(x.h + ' ' + x.t).map(stem).filter(s => s.length > 2 && !STOP.has(s));
      const tf = new Map(); ws.forEach(s => tf.set(s, (tf.get(s) || 0) + 1));
      IX.secs.push({ note: n.id, s: x.s, h: x.h, t: x.t, tf, len: ws.length, title: n.title });
      new Set(ws).forEach(s => { IX.df.set(s, (IX.df.get(s) || 0) + 1); IX.vocab.set(s, (IX.vocab.get(s) || 0) + 1); });
    }));
    IX.avg = IX.secs.reduce((a, x) => a + x.len, 0) / Math.max(1, IX.secs.length);
  }
  const STOP = new Set(['что', 'кто', 'как', 'так', 'это', 'для', 'при', 'или', 'его', 'она', 'они', 'оно', 'был', 'быт', 'есть', 'тако', 'котор', 'чем', 'тем', 'все', 'вся', 'всё', 'где', 'когд', 'почему', 'зачем', 'можн', 'нужн', 'над', 'под', 'про', 'без', 'мен', 'мне', 'вам', 'вы', 'ты', 'мы', 'на', 'по', 'из', 'за', 'от', 'до', 'не', 'же', 'ли', 'бы', 'то', 'и', 'а', 'в', 'с', 'к', 'у', 'о', 'об', 'объясн', 'расскаж', 'скаж', 'подскаж', 'пожалуйст', 'плиз', 'пж', 'такое', 'тако', 'значит', 'означа', 'чтот', 'вообщ', 'ещ', 'еще', 'очен', 'прост', 'вот', 'там', 'тут', 'этот', 'эт', 'эта', 'эти', 'этих', 'какой', 'как', 'кака', 'каки', 'чему', 'чем', 'чег', 'зна', 'хоч', 'хот', 'понима', 'понял', 'поня']);
  function searchNotes(q, ctx, k = 3) {
    const ws = [...new Set(words(q).map(stem).map(fuzzy).filter(s => s.length > 2 && !STOP.has(s)))];
    if (!ws.length || !IX.secs.length) return [];
    const N = IX.secs.length, k1 = 1.4, b = 0.7;
    const res = IX.secs.map(x => {
      let sc = 0; ws.forEach(w => { const f = x.tf.get(w); if (!f) return; const idf = Math.log(1 + (N - (IX.df.get(w) || 0) + 0.5) / ((IX.df.get(w) || 0) + 0.5)); sc += idf * f * (k1 + 1) / (f + k1 * (1 - b + b * x.len / IX.avg)); });
      if (ctx && ctx.note && x.note === ctx.note) sc *= 1.25; return { x, sc };
    }).filter(r => r.sc > 0).sort((a, b) => b.sc - a.sc);
    // какую долю вопроса (по весу слов) раздел покрывает: «как работает радар» в разделе про технику безопасности - 0
    const idf = w => Math.log(1 + (N - (IX.df.get(w) || 0) + 0.5) / ((IX.df.get(w) || 0) + 0.5)), wq = ws.filter(w => !QSTOP.has(w)).reduce((a, w) => a + idf(w), 0) || 1;
    return res.slice(0, k).map(r => ({ ...r.x, sc: r.sc, need: ws.length, cov: ws.filter(w => !QSTOP.has(w) && r.x.tf.get(w)).reduce((a, w) => a + idf(w), 0) / wq }));
  }
  // опечатки: незнакомую основу заменяем ближайшей знакомой (расстояние Дамерау-Левенштейна 1-2)
  function dl(a, b, max) {
    if (Math.abs(a.length - b.length) > max) return max + 1;
    const d = []; for (let i = 0; i <= a.length; i++) { d[i] = [i]; }
    for (let j = 1; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++) { let best = 99; for (let j = 1; j <= b.length; j++) {
      const c = a[i - 1] === b[j - 1] ? 0 : 1; let v = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + c);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, d[i - 2][j - 2] + 1);
      d[i][j] = v; if (v < best) best = v; } if (best > max) return max + 1; }
    return d[a.length][b.length];
  }
  const FZC = new Map();
  function fuzzy(s) {
    if (s.length < 4 || IX.vocab.has(s) || !/[а-я]/.test(s) || STOP.has(s)) return s;
    if (FZC.has(s)) return FZC.get(s);
    const max = s.length < 8 ? 1 : 2; let best = s, bd = max + 1, bf = 0;
    for (const [v, f] of IX.vocab) { if (v.length < 3 || Math.abs(v.length - s.length) > max) continue; const d = dl(s, v, max); if (d <= max && (d < bd || (d === bd && f > bf))) { bd = d; best = v; bf = f; } }
    FZC.set(s, best); if (best !== s) FZD.set(best + '<' + s, bd); return best;
  }
  const FZD = new Map();   // «исправленная<исходная» → сколько правок понадобилось

  // слово с опечаткой: основа может не совпасть ни с чем («ёмкасть» → «емкаст»), сравним всё слово с известными словами
  function fixWord(w) {
    const s = stem(w); if (IX.vocab.has(s) || w.length < 5 || !/[а-я]/.test(w) || STOP.has(s)) return fuzzy(s);
    const k = '#' + w; if (FZC.has(k)) return FZC.get(k);
    const max = w.length < 8 ? 1 : 2; let best = null, bd = max + 1;
    for (const [r, rs] of IX.raw) { if (Math.abs(r.length - w.length) > max) continue; const d = dl(w, r, max); if (d < bd) { bd = d; best = rs; } }
    const out = best || fuzzy(s); FZC.set(k, out); if (best && best !== s) FZD.set(best + '<' + s, bd); return out;
  }

  /* ---------- что спрашивают: тип вопроса ---------- */
  // \b и \w в JavaScript не знают кириллицу - свои границы слова
  const WC = '[а-яёa-z0-9_]', WB = `(?:(?<!${WC})(?=${WC})|(?<=${WC})(?!${WC}))`;
  const cy = re => new RegExp(re.source.replace(/\\b/g, WB).replace(/\\w/g, WC), re.flags);
  const IN = [
    ['greet', /^(привет\w*|здравств\w*|здраст\w*|добр\w* (день|утро|вечер|ночи)|здравия желаю|хай|салют|доброго времени)\b/],
    ['thanks', /(спасиб|благодар|сенкс|пасиб|спс\b)/],
    ['bye', /^(пока|до свидания|до встречи|всего доброго|бывай)\b/],
    ['who', /(\bкто ты\b|\bты кто\b|\bкто вы\b|\bвы кто\b|что ты умеешь|что вы умеете|что ты можешь|что вы можете|как тобой пользоваться|как с тобой|чем (ты|вы) можете помочь|ты бот|вы бот|ты робот|ты нейросеть|ты ии|ты чатгпт|ты gpt)/],
    ['mood', /(не понимаю|ничего не понял|ничего не понятно|не догоняю|не врубаюсь|туплю|сложно|трудно|тяжело|надоел|устал|бесит|достал|не получается|запутал|я тупой|я глупый|сдаюсь|скучно|не хочу учить)/],
    ['simpler', /(проще|попроще|на пальцах|для чайника|простыми словами|понятнее|по-человечески|по человечески|без формул)/],
    ['deeper', /(подробнее|подробней|глубже|детальнее|поподробнее|больше деталей|а дальше|продолж|еще расскажи|ещ[её] подробн|как в конспекте|строже)/],
    ['example', /(пример|например|из жизни|в жизни|на практике|где (это )?встречается|где применяется|где используется|на корабле|на флоте|в море)/],
    ['whatif', /(а если|что будет,? если|что если|что произойдет,? если|если (увеличить|уменьшить|удвоить|утроить|увеличит|уменьшит)|вдвое|втрое|в \d+ раз|на луне|в воде|в вакууме|без трения|без сопротивления)/],
    ['derive', /(вывод\w* формул|вывести|выводится|как вывест|откуда (берется|взялась|взялся|получается|формула)|как получ\w+ формул|доказа)/],
    ['express', /(вырази|выразить|выражается|как найти \S+ из|найти \S+ из формулы)/],
    ['convert', /(переведи|перевести|перевод|сколько (будет )?\S+ в \S+|в си\b|в систему си)/],
    ['unit', /(единиц|в ч[её]м измеря|чем измеря|размерност|в каких единицах)/],
    ['formula', /(формул|как (найти|посчитать|вычислить|рассчитать|определить|узнать|считать)|чему равн|как считается|по какой)/],
    ['why', /(почему|зачем|отчего|с чего бы|с какой стати|в ч[её]м причина|из-за чего|как так)/],
    ['define', /(что так\w*|что значит|что означает|что обозначает|что за\b|ч[её] за\b|это что|определени|означает|кто так\w*|расскажи (про|о|об)|объясни\w*|что это|понятие)/],
    ['check', /(провер(ь|ьте) меня|спроси(те)? меня|задай(те)? (мне )?вопрос|потренируй|погоняй|проэкзаменуй|проверочн|хочу проверить себя|тест меня|экзаменуй)/],
    ['plan', /(что (мне )?(с?делать|повторить|дальше|сегодня|заняться|учить)|чем (мне )?заняться|с чего начать|план на сегодня|мой план|что осталось|какие (у меня )?долги|что я не сдал)/],
    ['yes', /^(да|ага|угу|давай\w*|хочу|конечно|ок|окей|можно|go|поехали|давайте|разумеется|ну да|естественно)\b/],
    ['no', /^(нет|не надо|не хочу|неа|не нужно|потом|не сейчас|в другой раз)\b/],
  ];
  IN.forEach(x => { x[1] = cy(x[1]); });
  // болтовня: только короткая реплика целиком, чтобы «как дела» не уходило в поиск по конспекту
  const ST = [
    ['st_how', /^(ну )?(а )?(как (у тебя |у вас )?(дела|делишки|жизнь|жизня|сам|сама|ты|вы|поживаешь|поживаете|настроение|служба|оно)|как дела у тебя|что нового|как ты там|ты как|вы как)( сам| у тебя| у вас)?$/],
    ['st_doing', /^(а )?(что|чем|че|чо|чё) (ты |вы )?(делаешь|делаете|занят|занимаешься|занимаетесь|поделываешь)$/],
    ['st_name', /^(а )?(как (тебя|вас) (зовут|звать|называть)|тво[её] имя|у тебя есть имя|кто ты такой)$/],
    ['st_real', /^(а )?(ты|вы) (человек|робот|бот|ии|нейросеть|живой|настоящий|компьютер|программа)$/],
    ['st_joke', /^(расскажи|расскажите|давай|скажи)? ?(анекдот|шутку|что-нибудь смешное|прикол)$|^пошути\w*$/],
    ['st_laugh', /^(ха)+$|^(ах)+а?$|^(хах)+а?$|^лол$|^смешно$|^ржака$/],
    ['st_praise', /^(ты )?(молодец|молодчина|умница|красава|красавчик|гений|лучший|крут|крутой)$|^(круто|класс|классно|супер|отлично|здорово|шикарно|огонь|топ|четко|офигенно|отличный ответ|хороший ответ)$/],
    ['st_rude', /^(ты )?(тупой|туп|дурак|глупый|бесполезный|бестолковый|идиот|тупица|не умеешь ничего|ничего не знаешь)$|^(ну )?ты (тупой|дурак|глупый|бесполезный|ничего не знаешь)$/],
    ['st_bored', /^(мне )?(скучно|скука|скукота|нечего делать|делать нечего)$/],
    ['st_age', /^(а )?(сколько (тебе|вам) лет|какой (у тебя|у вас|твой|ваш) возраст|ты (старый|молодой))$/],
    ['st_creator', /^(а )?(кто (тебя|вас) (создал|сделал|придумал|написал|разработал|обучил|научил)|откуда (ты|вы)( взялся| появился)?|кто твой (создатель|автор|разработчик))$/],
    ['st_night', /^(спокойной|доброй) ночи$|^я (спать|пошел спать|пошла спать)$|^пора спать$/],
    ['st_love', /^(я )?(тебя|вас) люблю$|^(ты|вы) мне нравишься$|^(ты|вы) мне нравитесь$|^люблю тебя$/],
    ['st_sad', /^(мне )?(грустно|плохо|тоскливо|одиноко|печально|не по себе)$|^у меня (плохое настроение|депрессия)$/],
    ['st_where', /^(а )?(где (ты|вы) (живешь|живете|находишься|находитесь|обитаешь)|ты где)$/],
    ['st_fav', /^(а )?(какой|какая|какое|какие) (у тебя |у вас )?(тво[йяеи] |ваш[аеи]? )?любим\S* (предмет|цвет|закон|планета|формула|величина|наука|учёный|ученый|фильм|музыка|еда)$/],
    ['st_sleep', /^(а )?(ты|вы) (спишь|спите|устаешь|устаете|ешь|едите|отдыхаешь|мечтаешь)$|^о ч[её]м (ты|вы) мечта\S*$/],
    ['st_smart', /^(а )?(ты|вы) (умный|умная|думаешь|думаете|понимаешь|понимаете меня|меня понимаешь)$|^(а )?(ты|вы) (все|вс[её]) знаешь$/],
    ['st_here', /^(ты (тут|здесь)|вы (тут|здесь)|ау|алло|эй|прием|ты живой|есть кто)$/],
    ['st_weather', /^(а )?(какая|что за|какой) (сейчас |сегодня |завтра )?(погода|прогноз погоды)( (на улице|сейчас|сегодня|завтра|в городе))?$|^(будет ли|пойдет ли) (дождь|снег)( (сегодня|завтра))?$/],
    ['st_news', /^(что нового в мире|какие новости|расскажи новости|новости|что в мире происходит)$/],
    ['st_ack', /^(ок|окей|ok|хорошо|понятно|ясно|понял|поняла|понятненько|ладно|ну ладно|принято|нормально|норм|угу|ага|ясненько|отлично понял|вс[её] понятно|теперь понятно|теперь ясно)$/],
  ];
  const chat = t => { const s = norm(t).trim().replace(/[?!.,)( ]+$/, '').replace(/\s+/g, ' '); const f = ST.find(([, re]) => re.test(s)); return f && f[0]; };
  function intents(t) { const s = norm(t).trim(); return IN.filter(([, re]) => re.test(s)).map(([k]) => k); }

  /* ---------- что упомянули: величины, законы, термины, обозначения ---------- */
  function entities(text, ctx) {
    const raw = norm(text).replace(/(^|\s)(полу|само|электро|магнито|термо|радио|фото|гидро|микро|макро)\s+(?=[а-я])/g, '$1$2'), ws = words(raw), st = ws.map(w => GREEK[w] ? stem(w) : fixWord(w));
    const found = [], labw = /(^|[^а-я])(лаб|лр|работ)/.test(raw);
    for (let n = Math.min(5, st.length); n >= 1; n--) for (let i = 0; i + n <= st.length; i++) {
      const a = IX.alias.get(st.slice(i, i + n).join(' ')); if (!a) continue;
      let fz = ''; for (let k = i; k < i + n; k++) { const s0 = stem(ws[k]); if (st[k] !== s0 && (FZD.get(st[k] + '<' + s0) || 0) >= 2 && st[k].slice(0, 5) !== s0.slice(0, 5)) fz = ws[k]; }   // «заземлитель» → «замедлитель» - сомнительно, «сверхпроводящий» → «сверхпроводник» - нет
      a.forEach(x => found.push({ e: x.e, sc: n * 2 * x.w + (x.e.kind === 'law' && n > 1 ? 1 : 0) + (x.e.kind === 'lab' && labw ? 1 : 0) - (fz ? 1.5 : 0), at: i, n, fz }));
    }
    // обозначения: «буква g», «что такое λ», «лямбда», одиночные латинские буквы в вопросе
    const syms = [];
    String(text).replace(/(?:^|[\s(«"'])([a-zA-Zα-ωΔΦΨΩΛ])(?:_?\{?([a-zA-Zа-яА-Я0-9]+)\}?)?(?=$|[\s?,.!)»"':])/g, (m, s, sub) => { syms.push(sub ? s + '_' + sub : s); return m; });
    ws.forEach(w => { if (GREEK[w]) syms.push(GREEK[w]); });
    syms.forEach(s => {
      const c = symCands(s, ctx); c.forEach((e, k) => found.push({ e, sc: 3 - k * 0.5, sym: s, amb: c.length > 1 ? c : null }));
    });
    // лучшие, без пересечений
    found.sort((a, b) => b.sc - a.sc);
    const out = [], used = new Set();
    for (const f of found) { if (out.some(o => o.e === f.e)) continue; if (f.at != null) { let clash = false; for (let k = f.at; k < f.at + f.n; k++) if (used.has(k)) clash = true; if (clash && f.n === 1) continue; for (let k = f.at; k < f.at + f.n; k++) used.add(k); } out.push(f); }
    out.st = st; return out;
  }
  // буква → величины; одинаковые буквы различаем по теме (T - период / температура)
  function symCands(s, ctx) {
    const pool = (IX.sym.get(s) || []).filter(e => e.kind === 'q');
    const topic = ctx && (ctx.note || (ctx.lab ? 'l' + ctx.lab : ctx.topic ? 't' + ctx.topic : ''));
    const own = symMeta(s, topic); if (own.length) return own.map(x => x.e);
    if (pool.length < 2) return pool;
    if (topic) { const own = pool.filter(e => (e.t || []).includes(topic)); if (own.length === 1) return own; if (own.length) return own; }
    return pool;
  }

  // таблица букв темы: «r=dist:между зарядами|r_int» - у буквы в теме может быть несколько смыслов, у каждого своё пояснение
  function symMeta(s, topic) {
    const map = topic && KB.syms && KB.syms[topic]; const v = map && map[s]; if (!v) return [];
    return String(v).split('|').map(p => { const i = p.indexOf(':'); const id = i < 0 ? p : p.slice(0, i); return { e: IX.byId.get(id.trim()), x: i < 0 ? '' : p.slice(i + 1).trim() }; }).filter(x => x.e);
  }
  // нижние индексы словами: F_тр - «сила трения», v_0 - «начальная скорость»
  const SUBW = { '0': 'начальное значение или значение в покое', '1': 'первое тело, состояние или опыт', '2': 'второе тело, состояние или опыт', '3': 'третье', '12': 'действие первого на второе', '21': 'действие второго на первое',
    i: 'i-е слагаемое (номер тела, опыта или участка)', k: 'k-е слагаемое (номер)', n: 'n-е по счёту', max: 'максимальное значение', min: 'минимальное значение', m: 'амплитудное (наибольшее) значение', 'ср': 'среднее значение',
    'тр': 'трения', 'упр': 'упругости', 'ин': 'инерции', 'А': 'Архимеда (выталкивающая)', 'Л': 'Лоренца', 'К': 'Кориолиса', 'кр': 'критическое значение', 'доп': 'допустимое значение', 'ф': 'фон', 'нач': 'в начале', 'кон': 'в конце',
    'до': 'до удара', 'после': 'после удара', 'исх': 'исходных частиц', 'прод': 'продуктов реакции', 'кв': 'средняя квадратичная', 'в': 'наиболее вероятная', 'пар': 'при параллельном соединении', 'посл': 'при последовательном соединении',
    'э': 'эталонного', x: 'неизвестного (искомого)', 'кз': 'короткого замыкания', 'п': 'полезная', 'т': 'теряемая', 'ст': 'сторонних сил', 'др': 'дрейфа (упорядоченного движения)', 'вр': 'вращения', 'к': 'кинетическая', 'рез': 'при резонансе',
    'з': 'задерживающее', 'вых': 'выхода', 'св': 'связи', 'я': 'ядра', p: 'протона', e: 'электрона', C: 'центра масс', 'шара': 'шара', 'с': 'с препаратом', 'пр': 'предельный', 'Б': 'Брюстера', 'ест': 'естественного света', 'F': 'на уровне Ферми', 'г': 'горизонтальная составляющая', 'кат': 'катушки' };
  const subWord = sub => SUBW[sub] || (/^\d+$/.test(sub) ? 'номер ' + sub : /^[a-zа-я]+i$/i.test(sub) ? 'i-й опыт' : '');

  /* ---------- вопрос - ответ: смысл всего вопроса, а не одно знакомое слово ---------- */
  // тип вопроса: почему / как устроено / сколько / чем отличается / что будет если / можно ли
  // «как решать задачу на …» - алгоритм решения; «где применяется …» - применение, а не определение
  const QT = [['solve', /(как (решать|решить|решаются) (задач|такие)|алгоритм решени|порядок решени|как реша\S* задач)/], ['use', /(где (применя|использ|встреча)|как (применя|использу)|для чего (нужн|применя|использ)|зачем (нужн|применя)|практическ\S* (значени|применени))/],
    ['diff', /(чем отлича|в ч[её]м разниц|разниц[аы] между|отличие|отличия|сравни|отличаются|vs\s)/], ['if', /(что будет|что если|а если|что случится|что произойд[её]т|что станет)/],
    ['yn', /^(а |и )?(можно ли|бывает ли|правда ли|верно ли|может ли|могут ли|есть ли|существует ли|возможно ли|опасно ли|вредно ли|нужно ли)/],
    ['why', /(^|\s)(почему|отчего|зачем|из-за чего|по какой причине|с какой целью)(\s|$)/], ['how', /(^|\s)как(им образом)? (работа|устро|действ|получа|дела|измер|определ|узна|возника|появля|образу|вычисл|найти|сделать|защит|избеж|спаст|увелич|уменьш)/],
    ['num', /(^|\s)(сколько|какова|каков|какой величины|во сколько|насколько|как далеко|как быстро|как долго|как высоко|как глубоко)(\s|$)/], ['what', /(^|\s)(что так|кто так|что за |что значит|что означает)/]];
  const qtype = t => { const s = norm(t); const f = QT.find(([, re]) => re.test(s)); return f ? f[0] : ''; };
  // слова-рамки вопроса: смысл в типе вопроса, а не в них
  const QSTOP = new Set(['объясн', 'объяснит', 'пожалуйст', 'попрощ', 'расскаж', 'подскаж', 'почем', 'отчег', 'зач', 'сколък', 'скольк', 'каков', 'работа', 'работают', 'устро', 'устроен', 'действ', 'действует', 'происход', 'быва', 'называ', 'нужн', 'нуж', 'можн', 'мож', 'получа', 'возника', 'появля', 'образу', 'отлича', 'отличи', 'разниц', 'сравн', 'случ', 'случа', 'будет', 'буд', 'станет', 'стан', 'правд', 'верн', 'вообщ', 'именн', 'вс', 'всег', 'всегд', 'никогд', 'сам', 'сама', 'само', 'сами', 'делают', 'дела', 'если', 'между', 'друг', 'ли', 'какую', 'какие', 'каких', 'како', 'причин', 'причина', 'цел', 'образ', 'наш', 'ваш', 'сво', 'свой', 'своя']);
  // те же слова-рамки в живых формах: основа «почему» - «поч», «отчего» - «отч»
  'почему отчего зачем сколько какова каков каково какой какая какое какие как кто что где когда куда откуда работает работают устроен устроена устроено действует происходит бывает бывают называется нужен нужна нужно нужны можно может могут получается возникает появляется образуется отличается отличаются отличие разница сравни случится будет станет правда верно вообще всегда никогда он она оно они его её их ему ей им мой моя мое мои меня мне я ты вы вас вам себя свой своя своё свои такой такая такое такие так тоже также ещё уже очень просто вот это этот эта эти тот та те там тут здесь же ли бы ну а и но да нет если чтобы потому поэтому из-за через при для без над под про об о в во на по с со у к ко от до за из'.split(' ').forEach(w => QSTOP.add(stem(w)));
  const canon = s => IX.syn.get(s) || s;
  const GENERIC = /^(выполня|соблюда|сохраня|зависит|завис|измеря|обознача|найти|наход|вычисл|определя|счита|применя|использ|формул|закон|величин|единиц|физик|тел|предмет|вещест|пример|простым|слов|подробн|обыч|сейчас|сегодн|случа)/;
  function qaStems(t, fix) {
    const ws = words(t); const out = [];
    ws.forEach(w => { const s0 = stem(w); let s = fix ? fixWord(w) : s0; if (s !== s0 && (FZD.get(s + '<' + s0) || 0) >= 2 && s.slice(0, 5) !== s0.slice(0, 5)) s = s0; s = canon(s); if (s.length > 1 && !STOP.has(s) && !QSTOP.has(s) && !/^\d+$/.test(s) && !out.includes(s)) out.push(s); });
    return out;
  }
  function indexQa() {
    IX.qa = []; IX.qidf.clear(); IX.syn.clear();
    Object.entries(KB.syn || {}).forEach(([w, c]) => { const a = stem(norm(w)), b = stem(norm(c)); if (a !== b) IX.syn.set(a, b); });
    const df = new Map();
    (KB.qa || []).forEach(it => {
      it.kind = 'qa'; IX.byId.set(it.id, it);
      const ph = (it.q || []).map(q => { const st = qaStems(q); st.forEach(x => { IX.vocab.set(x, (IX.vocab.get(x) || 0) + 2); }); words(q).forEach(w => { if (w.length > 3 && /[а-я]/.test(w)) IX.raw.set(w, canon(stem(w))); }); return { st, ty: qtype(q) }; });
      new Set(ph.flatMap(x => x.st)).forEach(x => df.set(x, (df.get(x) || 0) + 1));
      IX.qa.push({ it, ph });
    });
    const N = IX.qa.length || 1; df.forEach((d, x) => IX.qidf.set(x, Math.log(1 + N / d))); IX.qmax = Math.log(1 + N);
    IX.qa.forEach(q => q.ph.forEach(p => { p.set = new Set(p.st); p.pre = new Set(p.st.filter(x => x.length >= 5).map(x => x.slice(0, 5))); p.w = p.st.reduce((a, x) => a + (IX.qidf.get(x) || IX.qmax), 0); }));
  }
  // лучший готовый ответ: доля смысла вопроса, покрытая формулировкой, и наоборот (F-мера по весу слов)
  function qaFind(t) {
    if (!IX.qa.length) return null;
    const ty = qtype(t), U = qaStems(t, true); if (!U.length) return null;
    const idf = x => IX.qidf.get(x) || IX.qmax, wU = U.reduce((a, x) => a + idf(x), 0);
    let best = null;
    for (const q of IX.qa) for (const p of q.ph) {
      let m = 0; U.forEach(x => { if (p.set.has(x)) m += idf(x); else if (x.length >= 5 && p.pre.has(x.slice(0, 5))) m += 0.7 * idf(x); }); if (!m) continue;
      const pr = m / wU, rc = m / p.w; let sc = 2 * pr * rc / (pr + rc);
      if (ty && p.ty && ty !== p.ty && !(ty === 'what' || p.ty === 'what')) sc *= 0.8; else if ((ty === 'diff') !== (p.ty === 'diff')) sc *= 0.75;   // «чем отличается» - особый вопрос
      if (!best || sc > best.sc) best = { it: q.it, sc, pr, rc };
    }
    return best;
  }
  // слова уточнений: «объясни проще», «приведи пример из жизни», «а почему?»
  const FOLLOW = /^(почем|зач|подробн|прощ|пример|например|ещ|дальш|глубж|понятн|жизн|практик|объясн|расскаж|покаж|привед|дава|можн|пожалуйст|друг)/;
  function qaAnswer(it, lvl) {
    // тот же вопрос ещё раз: не повторяем слово в слово - добавляем «подробнее» или напоминаем коротко
    if (lvl !== 2 && M.seen.has('qa:' + it.id)) {
      const r = R(); M.qa = it;
      if ((it.more || []).length && !M.seen.has('qam:' + it.id)) { M.seen.add('qam:' + it.id); P(r, 'Об этом я только что рассказал. Добавлю:'); it.more.forEach(x => P(r, x)); }
      else { P(r, 'Об этом я уже рассказал выше. Коротко: ' + first((it.a || [])[0])); P(r, 'Если что-то осталось непонятным - спросите, какое место, разберём его отдельно.'); }
      r.chips = (it.see || []).slice(0, 2).map(id => IX.byId.get(id)).filter(e => e && e.kind !== 'qa').map(e => ({ t: cap(nm(e)), q: 'что такое ' + nm(e) })); return r;
    }
    M.seen.add('qa:' + it.id); if (lvl === 2) M.seen.add('qam:' + it.id);
    M.qa = it; M.ent = (it.see || []).map(id => IX.byId.get(id)).find(Boolean) || null; M.level = 1;
    const r = R(); (lvl === 2 && (it.more || []).length ? it.more : it.a || []).forEach(x => P(r, x));
    if (lvl !== 2 && hpNv(it.navy).length && Math.random() < 0.6) P(r, it.navy[0]);
    const c = [];
    if (lvl !== 2 && (it.more || []).length) c.push({ t: 'Подробнее', q: 'подробнее' });
    (it.chip || []).forEach(x => { const [a, b] = x.split('||').map(y => y.trim()); c.push({ t: a, q: b || a }); });
    (it.see || []).slice(0, 2).forEach(id => { const e = IX.byId.get(id); if (e && e.kind !== 'qa' && c.length < 5) c.push({ t: cap(nm(e)), q: 'что такое ' + nm(e) }); });
    r.chips = c.slice(0, 5); if (it.sec) r.links = [{ note: it.sec.split('-')[0], s: it.sec }];
    return r;
  }

  /* ---------- формулы: «а если удвоить», «выразить» ---------- */
  // выражение в простом виде: F = m*a, T = 2*pi*sqrt(l/g), E = m*v^2/2
  function parseExpr(src) {
    const t = src.replace(/\s+/g, '').match(/\d+(?:\.\d+)?(?:e-?\d+)?|[A-Za-zα-ωΔ][A-Za-z0-9_α-ω]*|[-+*/^()]/g) || []; let i = 0;
    const peek = () => t[i], take = () => t[i++];
    function prim() { const x = take(); if (x === '(') { const e = add(); take(); return e; } if (x === '-') return { op: 'neg', a: prim() };
      if (/^\d/.test(x)) return { num: +x }; if (peek() === '(') { take(); const a = add(); take(); return { fn: x, a }; } return { v: x }; }
    function pow() { let a = prim(); while (peek() === '^') { take(); a = { op: '^', a, b: prim() }; } return a; }
    function mul() { let a = pow(); while (peek() === '*' || peek() === '/') { const o = take(); a = { op: o, a, b: pow() }; } return a; }
    function add() { let a = mul(); while (peek() === '+' || peek() === '-') { const o = take(); a = { op: o, a, b: mul() }; } return a; }
    return add();
  }
  const CONST = { pi: Math.PI, π: Math.PI, e_: Math.E };
  function ev(n, env) {
    if (n.num != null) return n.num; if (n.v) return n.v in env ? env[n.v] : (CONST[n.v] != null ? CONST[n.v] : 1);
    if (n.fn) { const a = ev(n.a, env); return ({ sqrt: Math.sqrt, sin: Math.sin, cos: Math.cos, tg: Math.tan, tan: Math.tan, ln: Math.log, exp: Math.exp, lg: Math.log10, abs: Math.abs })[n.fn](a); }
    if (n.op === 'neg') return -ev(n.a, env);
    const a = ev(n.a, env), b = ev(n.b, env);
    return n.op === '+' ? a + b : n.op === '-' ? a - b : n.op === '*' ? a * b : n.op === '/' ? a / b : Math.pow(a, b);
  }
  const vars = (n, s = new Set()) => { if (n.v && !(n.v in CONST)) s.add(n.v); ['a', 'b'].forEach(k => n[k] && vars(n[k], s)); return s; };
  // во сколько раз изменится левая часть, если переменную x умножить на k (числом, на случайных значениях остальных)
  function scale(law, x, k) {
    const [lhs, rhs] = law.e.split('='); const ast = parseExpr(rhs); const vs = [...vars(ast)];
    if (!vs.includes(x)) return null;
    const rs = []; for (let r = 0; r < 4; r++) { const env = {}; vs.forEach(v => { env[v] = 0.5 + ((r * 7 + v.charCodeAt(0) * 13) % 17) / 7; }); const f0 = ev(ast, env); env[x] *= k; const f1 = ev(ast, env); rs.push(f1 / f0); }
    const exact = rs.every(v => Math.abs(v - rs[0]) < 1e-9 * Math.max(1, Math.abs(rs[0])));
    return { lhs: lhs.trim(), ratio: rs[0], exact };
  }
  // степень, с которой x входит в одночлен (для «выразить»)
  function power(law, x) {
    const r1 = scale(law, x, 2), r2 = scale(law, x, 3); if (!r1 || !r1.exact) return null;
    const p = Math.log(r1.ratio) / Math.log(2); if (Math.abs(Math.log(r2.ratio) / Math.log(3) - p) > 1e-9) return null;
    return Math.round(p * 1000) / 1000;
  }

  /* ---------- перевод единиц ---------- */
  const UN = {   // множитель к СИ
    'м': [1, 'L'], 'км': [1e3, 'L'], 'см': [1e-2, 'L'], 'мм': [1e-3, 'L'], 'мкм': [1e-6, 'L'], 'нм': [1e-9, 'L'], 'миля': [1852, 'L'], 'мили': [1852, 'L'], 'миль': [1852, 'L'], 'кабельтов': [185.2, 'L'],
    'с': [1, 'T'], 'мин': [60, 'T'], 'ч': [3600, 'T'], 'час': [3600, 'T'], 'мс': [1e-3, 'T'], 'мкс': [1e-6, 'T'], 'сут': [86400, 'T'],
    'кг': [1, 'M'], 'г': [1e-3, 'M'], 'т': [1e3, 'M'], 'мг': [1e-6, 'M'],
    'м/с': [1, 'V'], 'км/ч': [1 / 3.6, 'V'], 'узел': [1852 / 3600, 'V'], 'узла': [1852 / 3600, 'V'], 'узлов': [1852 / 3600, 'V'], 'уз': [1852 / 3600, 'V'], 'см/с': [1e-2, 'V'],
    'па': [1, 'P'], 'кпа': [1e3, 'P'], 'мпа': [1e6, 'P'], 'атм': [101325, 'P'], 'бар': [1e5, 'P'], 'мм рт ст': [133.322, 'P'], 'ммртст': [133.322, 'P'],
    'дж': [1, 'E'], 'кдж': [1e3, 'E'], 'мдж': [1e6, 'E'], 'эв': [1.602176634e-19, 'E'], 'кэв': [1.602176634e-16, 'E'], 'мэв': [1.602176634e-13, 'E'], 'кал': [4.1868, 'E'], 'ккал': [4186.8, 'E'], 'квт*ч': [3.6e6, 'E'], 'квтч': [3.6e6, 'E'],
    'вт': [1, 'W'], 'квт': [1e3, 'W'], 'мвт': [1e6, 'W'], 'л.с.': [735.5, 'W'], 'лс': [735.5, 'W'],
    'л': [1e-3, 'Vol'], 'мл': [1e-6, 'Vol'], 'м3': [1, 'Vol'], 'см3': [1e-6, 'Vol'], 'дм3': [1e-3, 'Vol'],
    'н': [1, 'F'], 'кн': [1e3, 'F'], 'мн': [1e6, 'F'], 'кгс': [9.80665, 'F'],
    'гц': [1, 'f'], 'кгц': [1e3, 'f'], 'мгц': [1e6, 'f'], 'об/мин': [1 / 60, 'f'], 'об/с': [1, 'f'],
    'мка': [1e-6, 'I'], 'ма': [1e-3, 'I'], 'а': [1, 'I'], 'ка': [1e3, 'I'],
    'мв': [1e-3, 'U'], 'в': [1, 'U'], 'кв': [1e3, 'U'],
    'ом': [1, 'R'], 'ком': [1e3, 'R'], 'мом': [1e6, 'R'],
    'пф': [1e-12, 'C'], 'нф': [1e-9, 'C'], 'мкф': [1e-6, 'C'], 'ф': [1, 'C'],
    'кл': [1, 'Q'], 'мкл': [1e-6, 'Q'], 'нкл': [1e-9, 'Q'], 'а*ч': [3600, 'Q'], 'ач': [3600, 'Q'],
    'тл': [1, 'B'], 'мтл': [1e-3, 'B'], 'гс': [1e-4, 'B'],
    'бк': [1, 'A'], 'ки': [3.7e10, 'A'], 'зв': [1, 'D'], 'мзв': [1e-3, 'D'], 'мкзв': [1e-6, 'D'], 'бэр': [1e-2, 'D'], 'гр': [1, 'Dg'], 'рад': [1e-2, 'Dg'],
  };
  // как писать единицы в ответе (в вопросе всё строчными)
  const UPR = { 'па': 'Па', 'кпа': 'кПа', 'мпа': 'МПа', 'дж': 'Дж', 'кдж': 'кДж', 'мдж': 'МДж', 'эв': 'эВ', 'кэв': 'кэВ', 'мэв': 'МэВ', 'квт*ч': 'кВт·ч', 'квтч': 'кВт·ч', 'вт': 'Вт', 'квт': 'кВт', 'мвт': 'МВт', 'н': 'Н', 'кн': 'кН', 'мн': 'МН', 'гц': 'Гц', 'кгц': 'кГц', 'мгц': 'МГц',
    'мка': 'мкА', 'ма': 'мА', 'а': 'А', 'ка': 'кА', 'мв': 'мВ', 'в': 'В', 'кв': 'кВ', 'ом': 'Ом', 'ком': 'кОм', 'мом': 'МОм', 'пф': 'пФ', 'нф': 'нФ', 'мкф': 'мкФ', 'ф': 'Ф', 'кл': 'Кл', 'мкл': 'мкКл', 'нкл': 'нКл', 'а*ч': 'А·ч', 'ач': 'А·ч',
    'тл': 'Тл', 'мтл': 'мТл', 'гс': 'Гс', 'бк': 'Бк', 'ки': 'Ки', 'зв': 'Зв', 'мзв': 'мЗв', 'мкзв': 'мкЗв', 'гр': 'Гр', 'м3': 'м³', 'см3': 'см³', 'дм3': 'дм³', 'атм': 'атм', 'мм рт ст': 'мм рт. ст.', 'ммртст': 'мм рт. ст.' };
  const up = u => UPR[u] || u;
  const TEMP = { 'k': 'K', 'к': 'K', '°c': 'C', 'c': 'C', 'с°': 'C', 'градус': 'C', 'градусов': 'C', 'градуса': 'C', '°f': 'F', 'f': 'F', 'фаренгейт': 'F' };
  function convert(text) {
    const s = norm(text).replace(/,/g, '.').replace(/\bм\s*\/\s*с\b/g, 'м/с').replace(/\bкм\s*\/\s*ч\b/g, 'км/ч').replace(/кв\.?\s*\*?\s*ч|квт\s*ч/g, 'квт*ч').replace(/мм\.?\s*рт\.?\s*ст\.?/g, 'мм рт ст').replace(/м\s*³|м\^?3/g, 'м3').replace(/см\s*³|см\^?3/g, 'см3');
    const m = s.match(/(-?\d+(?:\.\d+)?(?:e-?\d+)?)\s*([a-zа-я°/.*0-9 ]+?)\s+(?:в|во|на)\s+([a-zа-я°/.*0-9 ]+?)\s*\??$/) || s.match(/(-?\d+(?:\.\d+)?)\s*([a-zа-я°/.*0-9 ]+?)\s+(?:это сколько|сколько)\s+([a-zа-я°/.*0-9 ]+?)\s*\??$/);
    if (!m) return null;
    const v = +m[1], a = m[2].trim(), b = m[3].trim().replace(/^си$/, '');
    const ta = TEMP[a], tb = TEMP[b];
    if (ta && (tb || !b)) { const C = ta === 'K' ? v - 273.15 : ta === 'F' ? (v - 32) * 5 / 9 : v; const to = tb || 'K'; const r = to === 'K' ? C + 273.15 : to === 'F' ? C * 9 / 5 + 32 : C; return { v, a, b: to === 'K' ? 'К' : to === 'F' ? '°F' : '°C', r }; }
    const A = UN[a]; if (!A) return { bad: a };
    if (!b) { const si = { L: 'м', T: 'с', M: 'кг', V: 'м/с', P: 'Па', E: 'Дж', W: 'Вт', Vol: 'м³', F: 'Н', f: 'Гц', I: 'А', U: 'В', R: 'Ом', C: 'Ф', Q: 'Кл', B: 'Тл', A: 'Бк', D: 'Зв', Dg: 'Гр' }[A[1]]; return { v, a, b: si, r: v * A[0] }; }
    const B = UN[b]; if (!B) return { bad: b }; if (A[1] !== B[1]) return { mism: [a, b] };
    return { v, a, b, r: v * A[0] / B[0] };
  }
  const fmt = x => { if (!isFinite(x)) return String(x); const a = Math.abs(x); let s; if (a !== 0 && (a >= 1e6 || a < 1e-3)) { const e = Math.floor(Math.log10(a)); s = (x / Math.pow(10, e)).toPrecision(4).replace(/\.?0+$/, '') + ' · 10^' + e; } else s = String(+x.toPrecision(5)); return s.replace('.', ','); };

  /* ---------- живая речь: варианты фраз без повторов ---------- */
  const said = [];
  function say(pool, vars) {
    const P = Array.isArray(pool) ? pool : ((KB && KB.ph && KB.ph[pool]) || [pool]);
    const fresh = P.filter(p => !said.includes(p)); const pick = (fresh.length ? fresh : P)[Math.floor(Math.random() * (fresh.length || P.length))];
    said.push(pick); if (said.length > 40) said.shift();
    return String(pick).replace(/\{(\w+)\}/g, (m, k) => (vars && vars[k] != null ? vars[k] : ''));
  }
  const cap = s => s ? s[0].toUpperCase() + s.slice(1) : s;
  const nm = e => (e.n && e.n[0]) || e.id;

  /* ---------- память разговора ---------- */
  const M = { ent: null, level: 1, last: null, check: null, offer: null, hist: [], whatif: null, seen: new Set(), asked: new Set(), lastA: '' };
  function reset() { M.ent = null; M.level = 1; M.last = null; M.check = null; M.offer = null; M.hist = []; M.seen = new Set(); M.asked = new Set(); M.lastA = ''; M.said = []; }
  // первая фраза текста (для «короче» и «напомню»)
  const first = x => { const m = /^(.{25,}?[.!?])\s/.exec(String(x || '') + ' '); return (m ? m[1] : String(x || '')).trim(); };

  /* ---------- ответы ---------- */
  // ответ - список блоков: { p: 'текст с $формулами$' }, { f: 'TeX' }, chips: [{ t, q }], links: [{ note, s, h }]
  function R() { return { b: [], chips: [], links: [] }; }
  const P = (r, s) => { if (s) r.b.push({ p: s }); return r; };
  const F = (r, s) => { if (s) r.b.push({ f: s }); return r; };
  function chipsFor(r, e) {
    const c = [];
    if (e.kind === 'q' || e.kind === 'term') { if ((M.level || 1) < 3 && (e.d || [])[M.level]) c.push({ t: 'Подробнее', q: 'подробнее' }); if ((M.level || 1) > 1) c.push({ t: 'Проще', q: 'проще' }); }
    if (e.kind === 'q' && lawsWith(e).length) c.push({ t: 'Формулы', q: 'формулы ' + nm(e) });
    if ((e.ex || []).length || hpNv(e.navy).length) c.push({ t: 'Пример', q: 'пример' });
    if (e.kind === 'law' && (e.der || []).length) c.push({ t: 'Вывод', q: 'как вывести' });
    if (e.kind === 'law' && e.e) c.push({ t: 'А если…', q: 'а если' });
    if (checksFor(e).length) c.push({ t: 'Проверить себя', q: 'проверь меня' });
    if (e.sec) r.links.push({ note: e.sec.split('-')[0], s: e.sec, h: 'Раздел конспекта' });
    r.chips = c.slice(0, 4); return r;
  }
  const lawsWith = q => (KB.law || []).filter(l => Object.values(l.v || {}).includes(q.id));
  function defText(e, lvl) { const d = e.d || []; return d[Math.min(lvl, d.length) - 1] || d[0] || ''; }
  function explain(e, lvl, intro) {
    M.ent = e; M.level = lvl; const r = R();
    const head = intro !== false ? say('intro', { x: nm(e) }) : '';
    if (e.kind === 'q') {
      P(r, (head ? head + ' ' : '') + defText(e, lvl));
      if (lvl >= 2 && e.u) P(r, say('unit', { x: nm(e), u: e.u }));
      if (lvl >= 2 && (e.dep || []).length) P(r, 'От чего зависит: ' + e.dep.map(id => { const d = IX.byId.get(id); return d ? nm(d) : id; }).join(', ') + '.');
    } else if (e.kind === 'law') {
      P(r, (head ? head + ' ' : '') + defText(e, lvl)); if (e.f) F(r, e.f);
      if (lvl >= 2 && e.v) P(r, 'Здесь ' + Object.entries(e.v).map(([s, id]) => { const q = IX.byId.get(id); return `$${s}$ - ${q ? (q.n[0] + (q.u ? ', ' + q.u : '')) : id}`; }).join('; ') + '.');
      if (lvl >= 2 && e.use) P(r, 'Когда применять: ' + e.use);
      if (lvl >= 3 && e.no) P(r, 'Когда нельзя: ' + e.no);
    } else P(r, (head ? head + ' ' : '') + defText(e, lvl));
    if (lvl === 1 && Math.random() < 0.5 && ((e.ex || []).length || hpNv(e.navy).length || (e.chk || []).length || (e.kind === 'q' && lawsWith(e).length))) P(r, say('offer'));
    return chipsFor(r, e);
  }
  function checksFor(e) {
    // работа или тема: вопросы всех понятий и законов, которые к ней относятся (подготовка к защите)
    if (e.kind === 'lab' || e.kind === 'topic') { const tt = (e.t || []).length ? e.t : [e.id.replace(/^topic/, 't').replace(/^lab/, 'l')]; const all = []; for (const kind of ['q', 'law']) (KB[kind] || []).forEach(x => { if ((x.t || []).some(z => tt.includes(z))) (x.chk || []).forEach(c => all.push({ q: c[0], a: c[1], r: c[2] })); }); if (all.length) return all; const tn = /^t(\d)$/.exec(tt[0]); if (tn && BANK) return (BANK.q || []).filter(q => !q.broken && !(q.p && q.p.length) && String(q.id).split('.')[0] === tn[1]).slice(0, 40).map(q => ({ bank: q })); }
    const own = (e.chk || []).map(c => ({ q: c[0], a: c[1], r: c[2] }));
    if (own.length || !BANK || !e.n || (e.t || []).some(x => x === 'space' || x === 'gen')) return own;
    // вопросы банка, где встречается название (самопроверка по понятию)
    const k = stem(words(e.n[0])[0] || ''); if (k.length < 4) return own;
    return (BANK.q || []).filter(q => !q.p || !q.p.length).filter(q => words(q.t).some(w => stem(w) === k)).slice(0, 30).map(q => ({ bank: q }));
  }
  function askCheck(e) {
    // не повторяем заданные вопросы и не спрашиваем то, что в этом разговоре уже обсуждали
    const recent = M.hist.slice(-8, -1).concat(M.said || []);
    const ok = c => { const q = c.bank ? c.bank.t : c.q; return !M.asked.has(q) && !recent.some(h => overlap(q, h) > 0.5); };
    let cs = checksFor(e).filter(ok);
    if (!cs.length && e.kind !== 'topic') { const tp = (KB.topic || []).find(x => (e.t || []).includes(x.id.replace(/^topic/, 't'))); if (tp) cs = checksFor(tp).filter(ok); }   // по понятию кончились - по его теме
    if (!cs.length) return null;
    const c = cs[Math.floor(Math.random() * cs.length)]; const r = R(); M.asked.add(c.bank ? c.bank.t : c.q);
    if (c.bank) {
      const opts = [c.bank.a, ...c.bank.x].map((s, i) => ({ s, k: Math.random() })).sort((a, b) => a.k - b.k).map(x => x.s);
      M.check = { bank: c.bank, opts }; P(r, say('askq')); P(r, c.bank.t); r.chips = opts.slice(0, 4).map((s, i) => ({ t: (i + 1) + ') ' + (s.length > 60 ? s.slice(0, 57) + '…' : s), q: String(i + 1) })); return r;
    }
    M.check = c; P(r, say('askq')); P(r, c.q); return r;
  }
  function gradeCheck(t) {
    const c = M.check; M.check = null; const r = R(); const s = norm(t).trim();
    if (c.bank) {
      const n = parseInt(s, 10); let pick = n >= 1 && n <= c.opts.length ? c.opts[n - 1] : null;
      if (!pick) { const sc = c.opts.map(o => overlap(o, s)); const i = sc.indexOf(Math.max(...sc)); if (sc[i] > 0.4) pick = c.opts[i]; }
      if (!pick) { P(r, 'Не разобрал, какой вариант Вы выбрали. Правильный ответ: ' + c.bank.a + '.'); }
      else if (pick === c.bank.a) P(r, say('right') + (c.bank.e && c.bank.e.r ? ' ' + c.bank.e.r : ''));
      else P(r, say('wrong', { a: c.bank.a }) + (c.bank.e && c.bank.e.r ? ' ' + c.bank.e.r : ''));
    } else {
      const keys = (c.a || '').split(';').map(x => x.trim()).filter(Boolean); const ok = keys.some(k => overlap(k, s) > 0.6 || norm(s).includes(norm(k)));
      P(r, ok ? say('right') + (c.r ? ' ' + c.r : '') : say('wrong', { a: keys[0] }) + (c.r ? ' ' + c.r : ''));
    }
    r.chips = [{ t: 'Ещё вопрос', q: 'проверь меня' }, ...(M.ent ? [{ t: 'Объясни ещё раз', q: 'проще' }] : [])];
    return r;
  }
  function overlap(a, b) { const A = new Set(words(a).map(stem).filter(x => x.length > 2)), B = new Set(words(b).map(stem).filter(x => x.length > 2)); if (!A.size) return 0; let k = 0; A.forEach(x => { if (B.has(x)) k++; }); return k / A.size; }

  function whatIf(t, law) {
    const s = norm(t); const r = R();
    let k = /вдвое|в 2 раза|удво/.test(s) ? 2 : /втрое|в 3 раза|утро/.test(s) ? 3 : (s.match(/в (\d+(?:[.,]\d+)?) раз/) || [])[1];
    k = k ? parseFloat(String(k).replace(',', '.')) : 2; if (/уменьш|меньше|короче|ниже|сократ|слабее/.test(s)) k = 1 / k;
    // какую величину меняют: обозначение или название из формулы
    const es = entities(t, {}).map(x => x.e).filter(e => e.kind === 'q'); let x = null;
    for (const [sym, id] of Object.entries(law.v || {})) if (es.some(e => e.id === id)) { x = sym; break; }
    if (!x) { P(r, 'Какую величину меняем? Например: «а если ' + Object.keys(law.v || {}).filter(v => v !== law.e.split('=')[0].trim()).slice(0, 2).map(v => 'увеличить ' + v + ' вдвое').join('» или «') + '».'); return r; }
    const sc = scale(law, x, k); if (!sc) { P(r, `В формулу ${nm(law)} величина $${x}$ не входит - от неё ${sc ? '' : 'результат'} не зависит.`); return r; }
    const q = IX.byId.get(law.v[sc.lhs]); const rn = sc.ratio;
    const how = Math.abs(rn - 1) < 1e-9 ? 'не изменится' : rn > 1 ? `увеличится в ${fmt(rn)} раза` : `уменьшится в ${fmt(1 / rn)} раза`;
    P(r, `Если ${k > 1 ? 'увеличить' : 'уменьшить'} $${x}$ в ${fmt(k > 1 ? k : 1 / k)} раза, то $${sc.lhs}$${q ? ' (' + q.n[0] + ')' : ''} ${how}${sc.exact ? '' : ' (примерно - зависимость не степенная)'}.`);
    const p = power(law, x); if (p != null && p !== 1 && p !== 0) P(r, `Почему так: по формуле $${law.f || law.e}$ величина $${sc.lhs}$ пропорциональна $${x}^{${fmt(p)}}$, а ${fmt(k > 1 ? k : 1 / k)}^{${fmt(p)}} = ${fmt(Math.pow(k > 1 ? k : 1 / k, Math.abs(p)))}.`.replace(/\^\{([^}]*)\} =/, '^$1 ='));
    if (law.wf) P(r, law.wf);
    r.chips = [{ t: 'Ещё «а если»', q: 'а если уменьшить вдвое' }, { t: 'Вывод формулы', q: 'как вывести' }];
    return r;
  }
  function express(t, law) {
    const r = R(); const s = norm(t);
    const target = Object.keys(law.v || {}).find(v => new RegExp('(выраз\\w*|найти)\\s+' + v.replace(/[\\^$.*+?()[\]{}|]/g, '\\$&') + '\\b', 'i').test(t)) || (entities(t, {}).map(x => x.e).filter(e => e.kind === 'q').map(e => Object.keys(law.v).find(k => law.v[k] === e.id)).find(Boolean));
    if (!target) { P(r, 'Какую величину выразить? Например: «выразить ' + Object.keys(law.v || {})[1] + '».'); return r; }
    if ((law.ex2 || {})[target]) { P(r, 'Выражаем $' + target + '$ по шагам:'); law.ex2[target].forEach(st => F(r, st)); P(r, say('selfcheck')); return r; }
    const p = power(law, target);
    if (p == null) { P(r, 'Здесь $' + target + '$ входит не простым множителем, поэтому выражать нужно аккуратно, переносом слагаемых. Попробуйте сами: перенесите всё, что без $' + target + '$, в другую часть, а потом разделите. Я проверю результат.'); return r; }
    P(r, `В формуле $${law.f || law.e}$ величина $${target}$ стоит в степени ${fmt(p)}. Значит:`);
    P(r, p === 1 ? `1) Разделите обе части на всё, что умножается на $${target}$. 2) Что было в знаменателе - перейдёт в числитель другой части.` : p === -1 ? `1) Умножьте обе части на $${target}$ - он уйдёт из знаменателя. 2) Разделите на левую часть.` : p === 2 ? `1) Оставьте $${target}^2$ одну: разделите на остальные множители. 2) Извлеките квадратный корень.` : p === 0.5 ? `1) Уберите всё, кроме корня. 2) Возведите обе части в квадрат. 3) Оставьте $${target}$ одну.` : `1) Оставьте множитель с $${target}$ один. 2) Возведите обе части в степень ${fmt(1 / p)}.`);
    P(r, say('selfcheck')); return r;
  }

  /* ---------- часы и календарь: «сколько время», «какое сегодня число» (часы компьютера) ---------- */
  const MON = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
  const WD = ['воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота'];
  const plural = (n, a, b, c) => { const m = Math.abs(n) % 100, k = m % 10; return m > 10 && m < 20 ? c : k === 1 ? a : k > 1 && k < 5 ? b : c; };
  const pad = x => String(x).padStart(2, '0');
  function clockTalk(t, ctx) {
    const s = norm(t).replace(/[?!.,]+/g, ' ').replace(/\s+/g, ' ').trim(); if (/\d/.test(s.replace(/\b\d{4}\b/, '')) && !/(до|через)/.test(s)) return null;
    const ws = s.split(' '); if (ws.length > 8) return null;
    const now = ctx.now != null ? new Date(ctx.now) : new Date();
    const hm = pad(now.getHours()) + ':' + pad(now.getMinutes());
    const date = now.getDate() + ' ' + MON[now.getMonth()] + ' ' + now.getFullYear() + ' года';
    if (cy(/(сколько|который|какое|скажи|подскажи)?\s*(сейчас |щас |счас )?(врем(я|ени)|час)\b/).test(s) && /^(а |и |ну )?(сколько|который|какое|скажи|подскажи|точное|текущее|время|сейчас|щас|счас)/.test(s) && !/(падени|полет|движени|разгон|торможени|колебани|распад|жизни|работ|нужно|надо|займ|ид[её]т|тело|свет|до )/.test(s))
      return P(R(), say('clock', { t: hm, d: now.getHours() < 5 ? 'ночь' : now.getHours() < 12 ? 'утро' : now.getHours() < 17 ? 'день' : now.getHours() < 23 ? 'вечер' : 'ночь' }));
    if (cy(/день недели|какой (сегодня |сейчас )?день\b|какой сегодня день/).test(s)) return P(R(), `Сегодня ${WD[now.getDay()]}, ${date}.`);
    if (/(какое|какой) (сегодня |сейчас |щас )?(число|дата|месяц)|^(сегодня|дата)( какое| какая)?( число| дата)?$|какая (сегодня |сейчас )?дата|сегодняшн\S* (число|дата)/.test(s)) return P(R(), `Сегодня ${date}, ${WD[now.getDay()]}.`);
    if (/^(а )?(какой|который) (сейчас |сегодня |щас )?год$|^какой год( сейчас)?$/.test(s)) return P(R(), `Сейчас ${now.getFullYear()} год.`);
    const ny = /(сколько|скоро ли).*(до|осталось до) (нового года|нг)/.test(s);
    if (ny) { const d = Math.ceil((new Date(now.getFullYear() + 1, 0, 1) - now) / 864e5); return P(R(), `До Нового года ${d} ${plural(d, 'день', 'дня', 'дней')}.`); }
    if (/^(какое )?время года|какой сезон/.test(s)) { const m = now.getMonth(); return P(R(), 'Сейчас ' + (m < 2 || m === 11 ? 'зима' : m < 5 ? 'весна' : m < 8 ? 'лето' : 'осень') + '.'); }
    return null;
  }

  /* ---------- калькулятор: «сколько будет 2+2», «корень из 144», «15% от 200», «sin 30» ---------- */
  const FN = { sqrt: Math.sqrt, ln: Math.log, lg: Math.log10, log: Math.log10, exp: Math.exp, abs: Math.abs, sin: 1, cos: 1, tg: 1, tan: 1, ctg: 1, arcsin: 2, arccos: 2, arctg: 2 };
  const NUMW = { ноль: 0, нуль: 0, один: 1, одна: 1, два: 2, две: 2, три: 3, четыре: 4, пять: 5, шесть: 6, семь: 7, восемь: 8, девять: 9, десять: 10, одиннадцать: 11, двенадцать: 12, тринадцать: 13, четырнадцать: 14, пятнадцать: 15, шестнадцать: 16, семнадцать: 17, восемнадцать: 18, девятнадцать: 19, двадцать: 20, тридцать: 30, сорок: 40, пятьдесят: 50, шестьдесят: 60, семьдесят: 70, восемьдесят: 80, девяносто: 90, сто: 100, двести: 200, триста: 300, четыреста: 400, пятьсот: 500, тысяча: 1000, тысячу: 1000, миллион: 1e6 };
  function calcPrep(t) {
    let s = norm(t).replace(/ё/g, 'е').trim().replace(/(\?|=|(?<!\d)!)+\s*$/, '').trim()
      .replace(/^(а |и |ну )?(сколько (будет|получится|выйдет)|посчитай(те)?|вычисли(те)?|подсчитай(те)?|реши(те)?|чему равн\S*|найди(те)?|сосчитай(те)?|скажи(те)?|калькулятор)( мне| пожалуйста)?[:, ]*/, '')
      .replace(/(чему )?равн\S*\s*$/, '').replace(/\s*(сколько будет|будет)\s*$/, '').trim();
    if (!s) return null;
    s = s.replace(/(\d)\s*,\s*(\d)/g, '$1.$2').replace(/×|·|х(?=\s*\d)/g, '*').replace(/÷|:/g, '/').replace(/−|–/g, '-').replace(/√\s*/g, 'sqrt ').replace(/π/g, 'pi').replace(/\^\s*/g, '^').replace(/²/g, '^2').replace(/³/g, '^3')
      .replace(/(квадратн\S* )?корень (квадратн\S* )?(из|от)\s*/g, 'sqrt ').replace(/кубическ\S* корень (из|от)\s*/g, 'cbrt ')
      .replace(/(\d+(?:\.\d+)?)\s*(%|процент\S*) от\s*/g, '$1/100*').replace(/\s*(%|процент\S*)/g, '/100')
      .replace(cy(/\bплюс\b|\bприбавить\b|\bсложить с\b/g), '+').replace(cy(/\bминус\b|\bотнять\b|\bвычесть\b/g), '-').replace(cy(/\b(умножить|умноженное|помножить) на\b|\bраз(а)? по\b/g), '*').replace(cy(/\bразделить на\b|\bподелить на\b|\bделить на\b|\bделенное на\b/g), '/')
      .replace(cy(/\bв (\S+ )?степен\S*\s*/g), '^').replace(cy(/\bв квадрате\b/g), '^2').replace(cy(/\bв кубе\b/g), '^3').replace(cy(/\bсинус\S*/g), 'sin').replace(cy(/\bкосинус\S*/g), 'cos').replace(cy(/\bтангенс\S*/g), 'tg').replace(cy(/\bкотангенс\S*/g), 'ctg').replace(cy(/\bлогарифм\S* натуральн\S*|натуральн\S* логарифм\S*/g), 'ln').replace(cy(/\bдесятичн\S* логарифм\S*|логарифм\S*/g), 'lg').replace(cy(/\bпи\b/g), 'pi').replace(cy(/\bградус\S*|°/g), ' deg').replace(cy(/\bфакториал\S*( от| из)?\s*(\d+)/g), '$2!').replace(/\btan\b/g, 'tg').replace(/\barctan\b/g, 'arctg');
    s = s.replace(/[а-я]+/g, w => NUMW[w] != null ? String(NUMW[w]) : w).replace(/\b([2-9])0 ([1-9])\b/g, '$1$2').replace(/\b(\d)00 (\d\d?)\b/g, (m, a, b) => String(a * 100 + +b));
    s = s.replace(/\s+/g, ' ').trim();
    if (!/^[\d\s.+\-*/^()!a-z]*$/.test(s) || !/\d|pi/.test(s)) return null;
    if (/[a-z]{2,}/.test(s) && !s.match(/[a-z]+/g).every(w => FN[w] || w === 'pi' || w === 'deg' || w === 'e' || w === 'cbrt')) return null;
    if (!/[+\-*/^!]|[a-z]/.test(s.replace(/^-/, ''))) return null;
    return s;
  }
  function calcEval(s) {
    const tk = s.match(/\d+(?:\.\d+)?(?:e[+-]?\d+)?|[a-z]+|[+\-*/^()!]/g) || []; let i = 0; const peek = () => tk[i], take = () => tk[i++];
    let rad = false;
    function trig(f, x) { const k = rad ? 1 : Math.PI / 180; if (FN[f] === 1) { const v = f === 'sin' ? Math.sin(x * k) : f === 'cos' ? Math.cos(x * k) : f === 'ctg' ? 1 / Math.tan(x * k) : Math.tan(x * k); return Math.abs(v) < 1e-12 ? 0 : v; } const v = f === 'arcsin' ? Math.asin(x) : f === 'arccos' ? Math.acos(x) : Math.atan(x); return v / k; }
    function atom() {
      const x = take(); if (x == null) throw 0;
      if (x === '(') { const v = add(); if (take() !== ')') throw 0; return v; }
      if (x === '-') return -pw(); if (x === '+') return pw();
      if (/^\d/.test(x)) { let v = +x; if (peek() === 'deg') take(); return v; }
      if (x === 'pi') { rad = true; return Math.PI; } if (x === 'e') return Math.E;
      if (x === 'cbrt') return Math.cbrt(pw());
      if (FN[x]) { const a = pw(); return typeof FN[x] === 'function' ? FN[x](a) : trig(x, a); }
      throw 0;
    }
    function post() { let v = atom(); while (peek() === '!') { take(); if (v < 0 || v > 170 || v % 1) throw 0; let f = 1; for (let k = 2; k <= v; k++) f *= k; v = f; } return v; }
    function pw() { const b = post(); if (peek() === '^') { take(); return Math.pow(b, pw()); } return b; }
    function mul() { let v = pw(); for (;;) { const o = peek(); if (o === '*') { take(); v *= pw(); } else if (o === '/') { take(); v /= pw(); } else if (o && (o === '(' || /^[a-z\d]/.test(o)) && o !== 'deg') v *= pw(); else return v; } }
    function add() { let v = mul(); for (;;) { const o = peek(); if (o === '+') { take(); v += mul(); } else if (o === '-') { take(); v -= mul(); } else return v; } }
    if (/pi/.test(s)) rad = true;
    const v = add(); if (i < tk.length) throw 0; return v;
  }
  function calcTalk(t) {
    const s = calcPrep(t); if (!s) return null;
    let v; try { v = calcEval(s); } catch (e) { return null; }
    if (Number.isNaN(v)) return P(R(), 'Так посчитать нельзя: например, корень из отрицательного числа или логарифм нуля в обычных числах не существуют.');
    if (!isFinite(v)) return P(R(), 'Получается бесконечность - на ноль делить нельзя.');
    const pretty = s.replace(/(\S)([+-])/g, '$1 $2 ').replace(/\*/g, ' · ').replace(/\//g, ' / ').replace(/sqrt\s*/g, '√').replace(/cbrt\s*/g, '∛').replace(/\bpi\b/g, 'π').replace(/\s*deg/g, '°').replace(/\./g, ',').replace(/\s+/g, ' ').replace(/\s*\^\s*/g, '^');
    const r = P(R(), `${pretty} = **${fmt(Math.abs(v - Math.round(v)) < 1e-9 ? Math.round(v) : v)}**`);
    if (/sin|cos|tg|ctg/.test(s) && !/pi|deg/.test(s)) P(r, 'Угол я считаю в градусах. Если нужен в радианах - запишите через π, например sin(π/6).');
    return r;
  }

  /* ---------- разделы работы: «порядок выполнения ЛР 5», «техника безопасности» (в работе) ---------- */
  const LSEC = [[/цел[ьи] (работ|лаб)|зачем (эта |эту )?(работ|лаб)|^цель$/, 'Цель работы'], [/оборудовани|приборы? (для|в|на|работ|лаб)|какие приборы|установк[аи] (для|в|работ)|^приборы$/, 'Оборудование'],
    [/порядок (выполнени|работ|действ)|ход работ|как (выполнять|делать|проводить|сделать) (работ|лаб|опыт)|этапы работ|шаги работ|что делать (по шагам|в работе|на работе)/, 'Порядок выполнения'],
    [/обработк\S* (результат|данн|измерен)|как (обработать|считать) (результат|данн)/, 'Обработка результатов'], [cy(/техник\S* безопасност|\bтб\b|правила безопасност|безопасност\S* (в|на|при) (работ|лаб)/), 'Техника безопасности'],
    [/самоконтрол|вопрос\S* (для|к) (защит|самопровер)|контрольн\S* вопрос|вопросы к работ/, 'Вопросы для самоконтроля'], [/метод измерени|как измеряют в работ|методик/, 'Метод измерения'], [/теори[яюи] (к |для |по )?(работ|лаб)|теоретическ\S* част/, 'Теория']];
  function labSection(t, ctx) {
    const s = norm(t); const hit = LSEC.find(([re]) => re.test(s)); if (!hit || !NOTES) return null;
    const m = /(?:лр|лаб\S*|работ\S*)\s*(?:№\s*)?(\d{1,2})\b|\b(\d{1,2})\s*(?:-?(?:я|ой|й))?\s*(?:лр|лаб\S*|работ\S*)/.exec(s);
    const id = m ? 'l' + (m[1] || m[2]) : (ctx.lab ? 'l' + ctx.lab : (/^l\d+$/.test(ctx.note || '') ? ctx.note : null));
    if (!id) { const r = P(R(), `Подскажите, какой работы - например: «${hit[1].toLowerCase()} ЛР 5».`); r.chips = [1, 2, 3, 4].map(k => ({ t: 'ЛР ' + k, q: hit[1].toLowerCase() + ' лр ' + k })); return r; }
    const n = (NOTES.notes || []).find(x => x.id === id); const sec = n && (n.idx || []).find(x => x.h === hit[1]);
    if (!sec) return P(R(), `В конспекте ${id.replace('l', 'ЛР ')} нет раздела «${hit[1]}».`);
    const r = P(R(), `**${hit[1]}** - ${n.title}:`);
    const parts = sec.t.split(/(?<=[.!?;])\s+(?=[А-ЯA-Z0-9])/); let acc = '';
    parts.forEach(p => { if ((acc + p).length < 900) { acc += p + ' '; P(r, p); } });
    if (acc.length < sec.t.length - 5) P(r, 'Полностью - в конспекте, по ссылке ниже.');
    r.links = [{ note: id, s: sec.s, h: sec.h }]; return r;
  }

  // главный вход: текст курсанта + где он сейчас → ответ
  // последний ответ помним, чтобы «проще» и «проверь меня» не повторяли его слово в слово
  function answer(text, ctx = {}) { if (typeof orgIn === 'function') text = orgIn(text); const r = answer0(text, ctx); M.lastA = (r.b || []).map(b => b.p || '').join(' '); M.said = (M.said || []).concat([M.lastA]).slice(-8); return r; }
  function answer0(text, ctx = {}) {
    // вводные слова - не часть вопроса: «у меня вопрос по физике: почему лёд скользкий»
    const t = String(text || '').trim().replace(/^(у меня (есть )?(такой )?вопрос( по физике)?|(есть )?вопрос( по физике)?|объясни(те)?,? пожалуйста|подскажи(те)?,? пожалуйста)\s*[:,.-]?\s+(?=\S)/i, ''); const r0 = R();
    if (!KB) return P(r0, 'Минутку, загружаю свои записи…');
    if (ctx.locked) return P(r0, say('locked'));
    if (!t) return P(r0, say('empty'));
    M.hist.push(t); if (M.hist.length > 20) M.hist.shift();
    // «Спросить Помощника» из разбора теста: вопрос банка по номеру
    const qm = /^#q\s+(\S+)(?:\s+#a\s+([\s\S]*))?$/.exec(t);
    if (qm) { const q = BANK && (BANK.byId ? BANK.byId[qm[1]] : (BANK.q || []).find(x => x.id === qm[1])); if (!q) return P(R(), 'Не нашёл этот вопрос.'); return bankTalk(q, ctx, (qm[2] || '').trim()); }
    const it = intents(t); const has = k => it.includes(k);
    // ждём ответ на проверочный вопрос
    if (M.check && (/\?\s*$/.test(t) || ['who', 'greet', 'thanks', 'bye', 'plan', 'convert', 'define', 'formula', 'unit', 'derive', 'express', 'simpler', 'deeper', 'example'].some(has))) M.check = null;   // новый вопрос вместо ответа
    if (M.check && !has('no') && !has('check')) { if (/^(не знаю|хз|без понятия|сдаюсь|подскажи)/.test(norm(t))) { const c = M.check; M.check = null; return P(R(), say('giveup') + ' ' + (c.bank ? 'Правильный ответ: ' + c.bank.a + '. ' + ((c.bank.e || {}).r || '') : 'Правильно: ' + (c.a || '').split(';')[0] + '. ' + (c.r || ''))); } return gradeCheck(t); }
    // согласие на предложение
    if (has('yes') && t.length < 25 && M.offer) { const o = M.offer; M.offer = null; return answer(o, ctx); }
    if (has('no') && t.length < 25) { M.check = null; M.offer = null; return P(R(), say('ok_no')); }
    if (has('greet') && t.length < 40) { const r = P(R(), say('greet', { name: ctx.name || '' })); if (ctx.whereN) P(r, say('ctxoffer', { w: ctx.whereN })); return r; }
    if (has('thanks') && t.length < 40) return P(R(), say('thanks'));
    if (has('bye') && t.length < 30) return P(R(), say('bye'));
    { const c = chat(t); if (c) return P(R(), say(c)); }
    if (/(^|[^а-я])(х[уy][йяеёию]|пизд|бля|[её]б[аеуи]|сук[аи]|муда[кч]|залуп|г[ао]вн)/.test(norm(t).replace(/ё/g, 'е'))) return P(R(), 'Давайте без крепких слов - я на службе и разговариваю вежливо. Спросите про физику, море, космос или пришлите задачу - разберём.');
    if (/^((а )?(какая |как(ая|ой) у (тебя|вас) )?(тво[яй]|ваша?) верси[яи]|верси[яи]( помощника| программы)?|какая (у тебя |у вас )?верси[яи])\??$/.test(norm(t))) return P(R(), 'Я Помощник курса «Физпрактикум». В моей карте знаний сейчас ' + (KB.q || []).length + ' величин, ' + (KB.law || []).length + ' законов и формул, ' + (KB.term || []).length + ' понятий и ' + (KB.qa || []).length + ' готовых ответов.' + (ctx.ver ? ' Версия ' + ctx.ver + '.' : ''));
    if (/^[-+]?\d+([.,]\d+)?$/.test(t.trim()) && !M.check) return P(R(), 'Число ' + t.trim() + ' - а что с ним сделать? Например: «' + t.trim() + ' км в метры» или «' + t.trim() + ' * 3». Или напишите вопрос целиком.');
    { const c = clockTalk(t, ctx) || calcTalk(t) || labSection(t, ctx); if (c) return c; }
    if (has('who') && ctx.mobile) { const r = P(R(), 'Я Помощник - штурманёнок курса физики. Работаю прямо в телефоне, без интернета. Вот что умею:');
      ['**Отвечаю на вопросы** про величины, законы и формулы, про море, корабли, космос и природу: «что такое импульс», «почему корабль не тонет». Можно голосом - кнопка с микрофоном.',
        '**Разбираю задачи** «как в тетради»: Дано, СИ, решение, ответ. Напишите условие или сфотографируйте его: «+» → «Камера» или «Галерея».',
        '**«Проверь меня»** - задам вопрос по теме, а Вы ответите. **«Проще»** и **«Пример»** - про то, о чём мы только что говорили. **«Интересное»** - расскажу что-нибудь из жизни.',
        '**Диалоги** - в меню слева: новый начинается кнопкой с карандашом, ненужный удаляется корзиной.'].forEach(x => P(r, x));
      r.chips = [{ t: 'Что такое импульс?', q: 'что такое импульс' }, { t: 'Почему корабль не тонет?', q: 'почему корабль не тонет' }, { t: 'Проверь меня', q: 'проверь меня' }]; return r; }
    if (has('who')) { const r = P(R(), say('who')); r.chips = [{ t: 'Что такое импульс?', q: 'что такое импульс' }, { t: 'Как сдать работу?', q: 'как сдать работу' }, { t: 'Проверь меня', q: 'проверь меня' }]; return r; }
    if (ctx.stepInfo && ctx.lab && !ctx.locked && STEP_RE.test(norm(t))) return stepTalk(ctx);
    if (ctx.taskInfo && (TASK_RE.test(norm(t)) || STEP_RE.test(norm(t)))) return taskTalk(ctx);
    if ((has('plan') || /^(что|чем) (мне )?(заняться|делать|повторить)/.test(norm(t))) && !PLAN_NOT.test(norm(t))) return planTalk(ctx);
    if (/сводк|итоги класса|как (идут|дела у) (дела|класс|курсант|учени|студент)|кто отста/.test(norm(t)) && ctx.teacher) return classTalk(ctx);
    // переводы единиц и числа
    if (has('convert') || /\d\s*[a-zа-я°]+\s+(в|во)\s+[a-zа-я°]/i.test(norm(t))) { const c = convert(t); if (c && c.r != null) return P(R(), `${fmt(c.v)} ${up(c.a)} = ${fmt(c.r)} ${up(c.b)}.` + (Math.random() < 0.5 ? ' ' + say('convtip') : '')); if (c && c.mism) return P(R(), `«${c.mism[0]}» и «${c.mism[1]}» - единицы разных величин, их друг в друга не переводят.`); }
    // продолжение готового ответа: «подробнее» после вопроса «почему небо голубое»
    if (M.qa && has('deeper') && t.length < 30 && (M.qa.more || []).length) { const it = M.qa; return qaAnswer(it, 2); }
    // готовый ответ на вопрос целиком - если формулировка совпала по смыслу почти полностью
    const ents = entities(t, ctx);
    {
      // простое название понятия («момент инерции», «что такое чёрная дыра») - это статья о понятии, а не готовый ответ на особый вопрос
      const ty = qtype(t), used = new Set(); ents.forEach(x => { if (x.at != null && !x.fz) for (let k = x.at; k < x.at + x.n; k++) used.add(k); });
      const covered = ents.length && !ents[0].sym && (ents.st || []).every((x, k) => used.has(k) || x.length <= 3 || STOP.has(x) || QSTOP.has(canon(x)) || GENERIC.test(x));
      const plain = covered && (!ty || ty === 'what');
      // «как работает компас» - статья о компасе; готовый ответ - только если вопрос совпал почти дословно
      // короткое уточнение к текущей теме («пример», «проще», «почему?») - не новый вопрос: «пример» ≠ «где применяется…»
      const bare = (has('example') || has('simpler') || has('deeper') || has('why')) && (words(t).length <= 1 || (M.ent && words(t).length <= 3 && !has('why')) || words(t).map(stem).every(x => x.length <= 2 || STOP.has(x) || FOLLOW.test(x)));
      const q = !plain && !bare && qaFind(t); if (q && q.sc >= (covered && ty === 'how' ? 0.9 : 0.62) && q.pr >= 0.6) return qaAnswer(q.it, 1);
    }
    // «проще», «пример» после готового ответа, у которого нет своей статьи
    if (M.qa && !M.ent && words(t).length <= 3 && words(t).map(stem).every(x => x.length <= 2 || STOP.has(x) || FOLLOW.test(x)) && (has('simpler') || has('example'))) { const it = M.qa;
      if (has('simpler')) { const s = 'Если совсем коротко: ' + first((it.a || [])[0]); return P(R(), (M.said || []).some(x => x.includes(s)) ? 'Проще, чем сказал, у меня в записях нет. Скажите, какое слово или место непонятно, - разберём именно его.' : s); }
      const nw = hpNv(it.navy).filter(x => !M.seen.has('ex:' + x)); if (nw.length) { M.seen.add('ex:' + nw[0]); return P(R(), say('exintro') + ' ' + nw[0]); }
      return P(R(), 'Отдельного примера к этому вопросу у меня в записях нет. Спросите про величину или закон из ответа - к ним примеры есть.'); }
    M.qa = null;
    // буква из формулы, о которой сейчас говорим: «выразить m» после второго закона Ньютона - это масса
    if (ents[0] && ents[0].amb && M.ent && M.ent.kind === 'law' && M.ent.v) { const v = M.ent.v[ents[0].sym] || M.ent.v[ents[0].sym.replace('_', '')]; const e = v && IX.byId.get(v); if (e) ents[0] = { e, sym: ents[0].sym }; }
    let top = ents[0] && ents[0].e;
    // вопрос шире найденного понятия: «почему лёд скользкий» - про лёд знаю, а про скользкость записи нет
    const partialQ = (() => { if (!top || ents[0].sym) return false; const ty = qtype(t); if (!ty || ty === 'what' || ty === 'diff') return false;
      const used = new Set(); ents.forEach(x => { if (x.at != null) for (let k = x.at; k < x.at + x.n; k++) used.add(k); });
      return (ents.st || []).some((x, k) => !used.has(k) && x.length > 3 && !STOP.has(x) && !QSTOP.has(canon(x)) && !GENERIC.test(x)); })();
    // неоднозначная буква: T - период или температура?
    if (ents[0] && ents[0].amb && !ents.some(x => !x.sym)) { const r = P(R(), `Буквой $${ents[0].sym}$ обозначают разное. Вы о чём?`); r.chips = ents[0].amb.slice(0, 4).map(e => ({ t: nm(e), q: 'что такое ' + nm(e) })); return r; }
    // «проще / подробнее / пример / почему / а если» - о том, о чём говорили
    // «почему?», «а пример?» - о прошлом; «почему лёд плавает?» - новый вопрос, прошлую тему не подставляем
    const own = words(t).map(stem).filter(x => x.length > 2 && !STOP.has(x) && !FOLLOW.test(x));
    // «объясни проще», «пример из жизни» без темы - не ищем понятие по похожему слову («проще» ≠ «пробой»)
    const follow = !own.length && ['simpler', 'example', 'deeper', 'why'].some(has);
    if (follow) top = null;
    const cur = top || (own.length <= 1 ? M.ent : null);
    if (follow && !cur && (has('simpler') || has('example'))) { const r = P(R(), has('simpler')
      ? 'Проще - о чём? Сначала спросите про величину, закон или явление, например «что такое импульс», - а потом попросите «проще», и объясню попроще.'
      : 'Пример к чему? Назовите тему - например, «пример на импульс», - или сначала спросите про что-нибудь, и тогда приведу пример из жизни или с флота.');
      r.chips = [{ t: 'Что такое импульс?', q: 'что такое импульс' }, { t: 'Почему корабль не тонет?', q: 'почему корабль не тонет' }]; return r; }
    if (has('check')) { const e = cur || null; const q = e ? askCheck(e) : null; if (q) return q; M.check = null; const r = P(R(), e && checksFor(e).length ? 'По «' + nm(e) + '» вопросы у меня закончились (или мы их только что разобрали). Выберите другую тему:' : 'По какой теме Вас проверить?'); r.chips = (KB.topic || []).slice(0, 4).map(x => ({ t: nm(x), q: 'проверь меня ' + nm(x) })); return r; }
    if (has('simpler') && cur) { const r = explain(cur, Math.max(1, (cur === M.ent ? M.level : 2) - 1), false), p0 = (r.b[0] || {}).p || '';
      const said = M.said || [], short = 'Если совсем коротко: ' + first(p0);
      if (p0 && said.some(x => x.includes(short))) r.b = [{ p: 'Проще, чем «' + first(p0).replace(/[.!?]$/, '') + '», у меня в записях не сказано.' }, { p: 'Скажите, какое слово или место непонятно, - объясню именно его. Или попросите пример.' }];
      else if (p0 && said.some(x => x.includes(p0))) r.b = [{ p: short }, { p: 'Скажите, какое слово или место непонятно, - объясню именно его. Или попросите пример.' }];
      return r; }
    if (has('deeper') && cur && !top) return explain(cur, Math.min(3, (M.level || 1) + 1), false);
    if (has('example') && cur) { const ex = [...(cur.ex || []), ...hpNv(cur.navy)]; if (ex.length) { M.ent = cur; const nw = ex.filter(x => !M.seen.has('ex:' + x));
      if (!nw.length) { const r = P(R(), 'Других примеров про «' + nm(cur) + '» у меня в записях нет - всё, что знаю, уже привёл.'); return chipsFor(r, cur); }
      const x = nw[Math.floor(Math.random() * nw.length)]; M.seen.add('ex:' + x); const r = P(R(), say('exintro') + ' ' + x); return chipsFor(r, cur); } }
    const law = (top && top.kind === 'law' && top) || (M.ent && M.ent.kind === 'law' && M.ent) || (top && top.kind === 'q' && lawsWith(top)[0]) || null;
    if (has('whatif') && law && law.e && /увелич|уменьш|удво|утро|вдвое|втрое|раз(а)?(\s|$)|больше|меньше|длинн|короч|выше|ниже|тяжел|легч|быстр|медлен|сильн|слаб|растян|сократ/.test(norm(t))) { M.ent = law; return whatIf(t, law); }
    if (has('express') && law && law.e) { M.ent = law; return express(t, law); }
    if (has('derive') && law) { M.ent = law; const r = R(); if ((law.der || []).length) { P(r, say('derintro', { x: nm(law) })); law.der.forEach((d, i) => P(r, (i + 1) + '. ' + d)); } else P(r, 'Вывод этой формулы в курсе не разбирают - её принимают как закон, установленный опытом.' + (law.why ? ' ' + law.why[0] : '')); return chipsFor(r, law); }
    if (has('why') && cur && (cur.why || []).length && !partialQ) { M.ent = cur; const r = P(R(), cur.why[Math.min((M.whyDepth = (M.ent === cur ? (M.whyDepth || 0) : 0)), cur.why.length - 1)]); M.whyDepth++; if (M.whyDepth < cur.why.length) r.chips = [{ t: 'А почему?', q: 'почему' }]; return r; }
    if (has('unit') && top && top.kind === 'q') { M.ent = top; const r = P(R(), say('unit', { x: nm(top), u: top.u || 'безразмерная величина' })); if (top.ud) P(r, top.ud); return chipsFor(r, top); }
    if (has('formula') && top && top.kind === 'q') { const ls = lawsWith(top); M.ent = top; if (ls.length) { const r = P(R(), say('formintro', { x: nm(top) })); ls.slice(0, 4).forEach(l => { P(r, '**' + cap(nm(l)) + '**'); F(r, l.f); }); r.chips = ls.slice(0, 3).map(l => ({ t: nm(l), q: 'что такое ' + nm(l) })); return r; } }
    if (top && (top.kind === 'how' || top.kind === 'lab' || top.kind === 'rb' || top.kind === 'topic')) { M.ent = top; const r = P(R(), defText(top, 1)); (top.more || []).forEach(m => P(r, m)); if (top.go) r.go = top.go; return chipsFor(r, top); }
    if (top) {
      const ty = qtype(t);
      // «чем отличается масса от веса» - два понятия рядом
      if (ty === 'diff') { const two = ents.filter(x => !x.sym).map(x => x.e).filter((e, i, a) => a.indexOf(e) === i).slice(0, 2);
        if (two.length === 2) { const r = P(R(), 'Сравним.'); two.forEach(e => P(r, '**' + cap(nm(e)) + '.** ' + defText(e, 1))); P(r, 'Если нужно глубже - спросите про каждое отдельно, разберу подробно.'); r.chips = two.map(e => ({ t: cap(nm(e)), q: 'что такое ' + nm(e) })); M.ent = two[0]; return r; } }
      // слово узнано только после сильного исправления опечатки - не гадаем, а переспрашиваем
      const f0 = ents[0]; if (f0 && f0.fz && !ents.some(x => x !== f0 && !x.sym && !x.fz)) { const r = P(R(), `Не уверен, что понял слово «${f0.fz}». Вы про «${nm(top)}»?`); r.chips = [{ t: 'Да, про ' + nm(top), q: 'что такое ' + nm(top) }, { t: 'Нет', q: 'нет' }]; return r; }
      // вопрос шире найденного понятия («почему лёд скользкий» - про лёд знаю, про скользкость нет): честно говорим
      if (partialQ) { const r = explain(top, 1); r.b.unshift({ p: say('partial', { x: nm(top) }) }); return r; }
      return explain(top, has('deeper') ? 2 : (has('simpler') ? 1 : 1));
    }
    if (has('mood')) { const r = P(R(), say('mood')); if (M.ent) r.chips = [{ t: 'Объясни проще', q: 'проще' }, { t: 'Пример из жизни', q: 'пример' }]; return r; }
    if ((has('simpler') || has('deeper') || has('why') || has('example')) && !cur) return P(R(), 'Подскажите, о чём именно - о какой величине, законе или шаге работы?');
    // запасной путь: поиск по конспектам
    const hits = searchNotes(t, ctx);
    if (hits.length && hits[0].sc > 2.5 && hits[0].cov >= 0.6) {
      const h = hits[0]; const r = P(R(), say('found', { h: h.h, n: h.title }));
      P(r, snippet(h.t, t)); r.links = hits.filter(x => x.sc > hits[0].sc * 0.6).map(x => ({ note: x.note, s: x.s, h: x.h })); return r;
    }
    if (physicsish(t)) return P(R(), say('unknown'));
    return P(R(), say('offtopic', { w: ctx.where || 'работе' }));
  }
  // разбор вопроса теста: что спрашивают, идея, решение; дальше - разговор о главном понятии вопроса
  // разбор вопроса теста: верный ответ, разбор из банка (строкой или «условие / идея / решение»), чем плох выбранный ответ,
  // а если разбор короткий - откуда это берётся (понятие или закон из карты знаний). Только для вопросов, на которые курсант уже ответил
  function bankTalk(q, ctx, chosen) {
    const r = R(), e = q.e, eo = e && typeof e === 'object' ? e : {}, es = typeof e === 'string' ? e.trim() : '';
    const top = +String(q.id).split('.')[0], nid = typeof noteAlias === 'function' ? noteAlias('t' + top) : 't' + top, note = NOTES && (NOTES.notes || []).find(n => n.id === nid);
    if (ctx.qok && !ctx.qok(q.id)) { P(r, 'Вопрос № ' + q.id + ' Вы ещё не решали. Сначала ответьте на него сами в «Тестах» (самопроверка) - потом разберём, почему ответ такой.'); P(r, 'А пока могу объяснить физику по теме: спросите про величину, закон или явление.'); r.chips = [{ t: 'Проверь меня', q: 'проверь меня' }]; return r; }
    const pick = (txt, kinds) => entities(txt, ctx).map(x => x.e).filter(x => kinds.includes(x.kind));
    // главное понятие вопроса: сначала закон или величина из верного ответа и разбора, потом из условия
    // понятие должно быть названо словами в вопросе или ответе: буква формулы (i, ρ) - не повод говорить о другом
    // ищем в условии (в ответе - только если он короткий: «ампер», «свинец»), однословный синоним («угол») не в счёт - только главное имя
    const why = [eo.i, eo.r, es].filter(Boolean).join(' '), src = String(q.t).replace(/<[^>]+>/g, ' ') + (words(q.a).length <= 2 ? ' ' + q.a : '');
    const ent = pick(src, ['law', 'q', 'term']).find(x => (x.n || []).some((n, i) => (i === 0 || words(n).length >= 2) && overlap(n, src) >= 0.99));
    P(r, 'Разберём вопрос № ' + q.id + '. Верный ответ: **' + q.a + '**.');
    if (chosen && chosen !== q.a) {
      // выбранный вариант - другое понятие? «ватт» - это единица мощности, а не силы
      const ws = words(chosen).length, ce = ws && ws <= 4 ? pick(chosen, ['q', 'law', 'term', 'unit'])[0] : null, own = ce && overlap(nm(ce), chosen) > 0.5 && ce !== ent;
      P(r, 'Вы выбрали «' + chosen + '».' + (own ? ' Это о другом: ' + first(defText(ce, 1)) : (why && norm(why).includes(norm(chosen).slice(0, 12)) ? ' Почему он не подходит - в разборе ниже.' : ' Разберём, почему верен другой.')));
    }
    if (eo.s) P(r, '**Что спрашивают.** ' + eo.s);
    if (eo.i) P(r, '**Идея.** ' + eo.i);
    if (eo.r) P(r, '**Почему так.** ' + eo.r);
    if (es) P(r, '**Почему так.** ' + es);
    // короткий разбор («Ампер - единица силы тока») или его нет - добавим, откуда это берётся
    const brief = (eo.r || es || '').length < 100;
    if (ent && brief) {
      P(r, (why ? '**Откуда это.** ' : 'Отдельного разбора к этому вопросу в банке нет, но он про «' + nm(ent) + '». ') + defText(ent, 1));
      if (ent.kind === 'law' && ent.f && !defText(ent, 1).includes('$')) F(r, ent.f);
    } else if (!why) P(r, 'Отдельного разбора к этому вопросу у меня нет. Посмотрите раздел конспекта ниже - там объяснена эта тема.');
    if (ent) { M.ent = ent; M.level = 2; M.whyDepth = 0; r.chips = [{ t: 'Что такое ' + nm(ent) + '?', q: 'что такое ' + nm(ent) }].concat((ent.why || []).length ? [{ t: 'А почему?', q: 'почему?' }] : [], [{ t: 'Пример', q: 'пример' }, { t: 'Похожий вопрос', q: 'проверь меня' }]).slice(0, 4); }
    else r.chips = [{ t: 'Похожий вопрос', q: 'проверь меня' }];
    if (note) { const h = searchNotes(q.t + ' ' + q.a, { note: note.id }).filter(x => x.note === note.id)[0]; r.links = [{ note: note.id, s: h ? h.s : '', h: h ? h.h : note.title }]; }
    return r;
  }
  // «что делать, если мощность растёт» - это вопрос о ситуации, а не о личном плане
  const PLAN_NOT = /(^|[\s,])(если|когда|при|в случае)(\s|$)|пада[её]т|раст[её]т|отключ|мигает|горит|сломал|не работает/;
  // ЛР по шагам: «что делать дальше?» на шаге работы - что это за шаг, зачем он, задание и подсказка с экрана, типичные ошибки
  const STEP_RE = /^(а )?(что|чего) (мне |теперь |сейчас )?(дальше |тут |здесь |теперь |сейчас )?(делать|нажимать|нажать|сделать|писать|записывать)( дальше| тут| здесь| теперь| сейчас| на этом шаге)?\??$|что делать на (этом|данном) (шаге|этапе)|(какой|что) (следующ\S*|дальше) шаг|^(дальше|а дальше|и дальше|что дальше)\??$|застрял|не (знаю|понимаю|пойму),? (что|как) (делать|дальше|тут|здесь)|с чего (начать|начинать)( тут| здесь)?|как (тут|здесь) (быть|работать|делать)|^(помоги|подскажи)(те)?( пожалуйста)?\??$|что (нужно|надо) (сделать|делать)( тут| здесь| на этом шаге| дальше)?\??$/;
  const STEP_KIND = {
    prep: 'Подготовка - привести установку в рабочее состояние: собрать схему, выставить начальные значения, проверить нули приборов. Это нужно, чтобы измерения были верными с первого опыта: ошибка подготовки потом тянется через всю таблицу. Когда всё готово - кнопка «Проверить», программа сверит установку.',
    exp: 'Опыт - снять измерения: выполнить действие на установке, дождаться показаний и записать их в таблицу кнопкой «Записать». Измерений несколько, потому что каждое немного отличается: по нескольким считают среднее и оценивают случайную погрешность.',
    proc: 'Обработка - посчитать по своим измерениям то, что требует работа: средние значения, искомую величину, погрешность. Считаете Вы сами (калькулятор - кнопка вверху), программа только проверяет: если значение не принято, под полем появится подсказка, где ошибка.',
    report: 'Отчёт - проверить таблицы и выводы и сохранить файл работы для преподавателя: «Сохранить файл для преподавателя» (Ctrl+S). Файл .lw3 сдают на флешке или кладут в папку класса.'
  };
  function stepTalk(ctx) {
    const s = ctx.stepInfo, n = ctx.lab, kind = STEP_KIND[s.id] ? s.id : 'exp', r = R();
    P(r, `**ЛР ${labNo(n)}, шаг «${s.title}»** (${s.i} из ${s.n}). ${STEP_KIND[kind]}`);
    if (s.task && kind === 'exp') P(r, `**Задание опыта.** ${s.task.replace(/^Задание\s*/, '')}`);
    if (s.now && !/выполнен/.test(s.now)) P(r, `**Сейчас.** ${s.now}`);
    else if (s.now) P(r, `**Сейчас.** ${s.now}${s.next ? ` Можно переходить к шагу «${s.next}».` : ''}`);
    // из конспекта работы: порядок выполнения (подготовка, опыты) или обработка
    const note = NOTES && (NOTES.notes || []).find(x => x.id === 'l' + n), want = kind === 'proc' ? 'Обработка результатов' : kind === 'report' ? '' : 'Порядок выполнения';
    const sec = want && note && (note.idx || []).find(x => x.h === want);
    const e = IX && IX.byId && IX.byId.get('lab' + n);
    // в тексте разделов конспекта формулы вырезаны - для обработки берём главную формулу работы из карты знаний
    const fd = e && [...(e.d || []), ...(e.more || [])].find(x => /\$/.test(x) && !/^Частые ошибки|^Ошибки/.test(x));
    if (kind === 'proc' && fd) P(r, `**Что считаем.** ${fd.replace(/^ЛР \d+ «[^»]+»\.\s*/, '')} Все формулы обработки - в конспекте, раздел «Обработка результатов» (ссылка ниже).`);
    else if (sec && !s.task) { const parts = sec.t.split(/(?<=[.!?;])\s+(?=[А-ЯA-Z0-9])/).slice(0, 3).join(' '); if (parts) P(r, `**По конспекту (${want.toLowerCase()}).** ${parts}`); }
    if (e && (e.more || []).length && kind !== 'report' && !(kind === 'proc' && fd === e.more[e.more.length - 1])) P(r, `**Обратите внимание.** ${e.more[e.more.length - 1]}`);
    r.chips = [{ t: 'Порядок выполнения', q: 'порядок выполнения лр ' + n }, kind === 'proc' ? { t: 'Как считать погрешность?', q: 'как считать погрешность' } : { t: 'Техника безопасности', q: 'техника безопасности лр ' + n }, { t: 'О чём ЛР ' + n + '?', q: 'лр ' + n }];
    if (sec) r.links = [{ note: 'l' + n, s: sec.s, h: sec.h }];
    return r;
  }
  // задача практического занятия: разобрать условие (дано, найти, СИ) и навести, но не решать - законы и формулы остаются за курсантом
  const TASK_RE = /как (её |ее |эту задачу |задачу )?решать|как (её |ее )?решить|с чего начать|не (знаю|понимаю|пойму),? (как|с чего|что)|не понимаю (задачу|условие)|что (тут |здесь )?дано|что (тут |здесь )?(найти|искать)|что (тут |здесь )?(нужно|надо) найти|разбер(и|ём|ем)(те)? (условие|задачу)|подскаж(и|ите)( с задачей| по задаче)?\??$|помоги(те)?( с задачей| решить)?\??$|^(а )?(что|как) дальше\??$|в си|перевести в си|какие единицы перевести/;
  function taskTalk(ctx) {
    const k = ctx.taskInfo, r = R();
    P(r, `**Задача «${k.title}»** (тема ${k.topic}${k.topicT ? ' - ' + k.topicT.toLowerCase() : ''}${k.sec && !/преподавател/.test(k.sec) ? ', ' + k.sec.toLowerCase() : ''}). Разберём условие, а решаете Вы - так и задумано.`);
    if (k.given.length) P(r, `**Дано:** ${k.given.join('; ')}.`);
    if (k.consts.length) P(r, `**Из справочника:** ${k.consts.join('; ')}.`);
    if (k.find.length) P(r, `**Найти:** ${k.find.join(', ')}.`);
    P(r, k.si.length ? `**В СИ:** ${k.si.join('; ')}. Остальное уже в СИ.` : '**В СИ:** все данные уже в единицах СИ - переводить ничего не нужно.');
    P(r, `**Дальше.** Запишите «Дано» и «Найти» на листе. Подумайте, какое явление описано и какой закон связывает данные с искомым - это материал темы ${k.topic}. Подсказки на листе называют закон и формулы, но каждая снижает оценку на 1 балл: сначала попробуйте сами, а понятие из условия я объясню - спросите «что такое …».`);
    // понятие для кнопки - только то, что прямо названо в условии: иначе кнопка подскажет закон (а это платная подсказка листа)
    const tt = norm(k.title + ' ' + k.sec), inT = e => words(nm(e)).every(w => tt.includes(w.slice(0, Math.max(4, w.length - 2))));
    const e0 = entities(k.title + ' ' + k.sec, {}).find(x => !x.sym && x.e && ['term', 'law', 'q'].includes(x.e.kind) && inT(x.e)), e = e0 && e0.e;
    r.chips = [e ? { t: 'Что такое ' + nm(e) + '?', q: 'что такое ' + nm(e) } : null, { t: 'Как перевести в СИ?', q: 'как переводить единицы в си' }].filter(Boolean);
    if (k.note) r.links = [{ note: k.note, s: '', h: 'Конспект темы ' + k.topic }];
    return r;
  }
  // личный план: просроченные и начатые работы, слабые темы, ошибки на повторение
  function planTalk(ctx) {
    const p = ctx.plan, r = R();
    if (!p) return P(r, ctx.mobile ? 'Ваши работы и оценки хранятся в программе «Физпрактикум» - план подскажу там. А здесь давайте разберём тему или задачу: спросите, что непонятно.' : 'Войдите под своей учётной записью - тогда подскажу, что сделать в первую очередь.');
    const late = p.labs.filter(l => l.late && !l.done), go = p.labs.filter(l => l.go && !l.late), next = p.labs.find(l => !l.done && !l.go && !l.late), due = p.labs.filter(l => l.due && !l.done && !l.late).sort((a, b) => a.due.localeCompare(b.due))[0];
    const items = [], wk = p.week && p.week.st === 'in' ? p.week.items.filter(x => !x.done && x.k !== 'x') : [];
    if (wk.length) items.push(`По плану занятий на этой неделе (${p.week.n}-я): ${wk.slice(0, 3).map(x => x.s || x.t).join('; ')}${wk.length > 3 ? ' и ещё ' + (wk.length - 3) : ''}.`);
    late.forEach(l => items.push(`**ЛР ${labNo(l.n)}** - срок сдачи прошёл (${l.due.split('-').reverse().join('.')}), работа ${l.st}. Это первым делом.`));
    go.slice(0, 2).forEach(l => items.push(`Закончить **ЛР ${labNo(l.n)}** «${l.t}» - сейчас ${l.st}.`));
    if (due && !go.includes(due)) items.push(`Ближайший срок - **ЛР ${labNo(due.n)}** до ${due.due.split('-').reverse().join('.')}.`);
    if (!go.length && next) items.push(`Начать **ЛР ${labNo(next.n)}** «${next.t}».`);
    if (p.wrong) items.push(`Повторить вопросы с ошибками: их ${p.wrong} - раздел «Тесты», «Работа над ошибками».`);
    if (p.weak[0]) items.push(`Подтянуть тему **«${p.weak[0].t}»** - по ней больше всего ошибок.`);
    if (!items.length) { P(r, 'Долгов нет - все работы защищены, ошибок на повторение нет. Можно пройти экзамен по теме или потренироваться на тренажёре РБМК.'); return r; }
    P(r, say('plan')); items.slice(0, 5).forEach((x, i) => P(r, (i + 1) + '. ' + x));
    const l0 = late[0] || go[0] || next; r.chips = [];
    if (l0) { r.go = 'lab:' + l0.n; r.chips.push({ t: 'О чём ЛР ' + l0.n + '?', q: 'лр ' + l0.n }); }
    if (p.weak[0]) r.chips.push({ t: 'Проверь меня: ' + p.weak[0].t, q: 'проверь меня ' + p.weak[0].t });
    return r;
  }
  // преподавателю: сводка класса словами
  // слово «курсант» по профилю заведения (app-core.js); ядро без программы (телефон, тесты) - как в училище
  const HP_W = { n: 'курсант', g: 'курсанта', gp: 'курсантов' };
  const hpNv = x => (typeof orgNavy !== 'function' || orgNavy()) ? (x || []) : [];   // морские примеры - только при морской теме профиля
  const hpWho = (f, up) => typeof who === 'function' ? who(f, up) : HP_W[f] || 'курсант';
  const HP_G = { n: 'класс', g: 'класса', d: 'классу', p: 'классе' };
  const hpGrp = (f, up) => typeof grpW === 'function' ? grpW(f, up) : HP_G[f] || 'класс';
  function classTalk(ctx) {
    const c = ctx.cls, r = R();
    if (ctx.mobile) return P(r, 'Журнал ' + hpGrp('g') + ' - в кабинете преподавателя программы «Физпрактикум». Здесь я отвечаю на вопросы по физике и разбираю задачи.');
    if (!c || !c.n) return P(r, 'Пока нет данных по ' + hpGrp('d') + ': загрузите файлы работ ' + hpWho('gp') + ' в кабинете («Загрузить работы») - и я расскажу, как идут дела.');
    P(r, `В ${hpGrp('p')} ${c.n} ${c.n % 10 === 1 && c.n % 100 !== 11 ? hpWho('n') : c.n % 10 >= 2 && c.n % 10 <= 4 && (c.n % 100 < 10 || c.n % 100 >= 20) ? hpWho('g') : hpWho('gp')}, загружено работ: ${c.files}.`);
    if (c.labs && c.labs.length) P(r, 'По работам: ' + c.labs.map(l => `ЛР ${labNo(l.n)} - защищено ${l.done} из ${c.n}${l.late ? `, просрочено ${l.late}` : ''}`).join('; ') + '.');
    if (c.behind && c.behind.length) P(r, 'Больше всего отстают: ' + c.behind.slice(0, 5).map(x => `${x.fio} (${x.left} ${x.left === 1 ? 'работа' : x.left < 5 ? 'работы' : 'работ'})`).join(', ') + '.');
    if (c.weakQ) P(r, c.weakQ);
    r.go = 'page:teacher'; return r;
  }
  function snippet(txt, q) {
    const qs = new Set(words(q).map(stem).filter(x => x.length > 2 && !STOP.has(x)));
    const ss = txt.split(/(?<=[.!?])\s+/); let best = 0, bi = 0;
    ss.forEach((s, i) => { const k = words(s).map(stem).filter(x => qs.has(x)).length; if (k > best) { best = k; bi = i; } });
    return ss.slice(bi, bi + 2).join(' ').slice(0, 420);
  }
  function physicsish(t) { const ws = words(t).map(stem).filter(x => x.length > 2 && !STOP.has(x)); return ws.some(w => (IX.df.get(w) || 0) >= 2); }

  // карточка буквы формулы (нажатие на букву в конспекте): смысл, единица, где встречается
  // карточка буквы: что значит в этой теме (и что ещё), единица, коротко; для «F_тр» без своей записи - «сила» + «трения»
  function symbolCard(sym, note) {
    const ctx = { note }; let c = symCands(sym, ctx), sub = '';
    const m = /^(.+?)_(.+)$/.exec(sym);
    if (!c.length && m) { c = symCands(m[1], ctx); sub = subWord(m[2]); if (!c.length) return null; if (!sub) sub = 'индекс «' + m[2] + '»'; }
    if (!c.length) return null;
    const meta = sub ? symMeta(m[1], note) : symMeta(sym, note);   // своя строка у «x_0» или, если её нет, у основы (только для поясняемого индекса)
    const e = c[0], x = (meta[0] && meta[0].e === e && meta[0].x) || '';
    return { e, name: nm(e), u: e.u || '', d: defText(e, 1), x, sub, also: meta.slice(1).map(o => o.x || nm(o.e)),
      laws: lawsWith(e).slice(0, 3).map(l => ({ n: nm(l), f: l.f })), amb: !meta.length && c.length > 1 ? c.map(nm) : null };
  }

  return { load, answer, intents, entities, stem, norm, words, fuzzy, convert, scale, power, parseExpr, symbolCard, searchNotes, reset, calcTalk, clockTalk, mem: M, fixLayout, get kb() { return KB; } };
})();
if (typeof module !== 'undefined') module.exports = HP;
