/* =====================================================================
   Помощник: чтение текста условия с картинки - без интернета (Tesseract.js, Apache 2.0, ocr/).
   Все файлы читаются на главной странице и передаются в Worker готовыми (blob), поэтому
   Worker сам ничего не скачивает - так работает и в WebView2 109 (Windows 7).
   ===================================================================== */
let HPOCR = null, HPOCR_T = 0;
function hpOcrLoad() {
  if (HPOCR) return HPOCR;
  const get = (f, bin) => fetch('ocr/' + f).then(r => { if (!r.ok) throw new Error(f + ': ' + r.status); return bin ? r.arrayBuffer() : r.text(); });
  const js = t => URL.createObjectURL(new Blob([t], { type: 'text/javascript' }));
  // WebAssembly SIMD (быстрее примерно вдвое) - если процессор и браузер умеют
  let simd = false; try { simd = WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11])); } catch (e) { /* нет SIMD */ }
  HPOCR = new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'ocr/tesseract.min.js'; s.onload = res; s.onerror = () => rej(new Error('tesseract.min.js')); document.head.appendChild(s); })
    .then(() => Promise.all([get('worker.min.js'), get(simd ? 'tesseract-core-simd-lstm.wasm.js' : 'tesseract-core-lstm.wasm.js'), get('rus.traineddata.gz', true), get('eng.traineddata.gz', true)]))
    .then(([w, core, rus, eng]) => window.Tesseract.createWorker([{ code: 'rus', data: new Uint8Array(rus) }, { code: 'eng', data: new Uint8Array(eng) }], 1,
      { workerPath: js(w), corePath: js(core) + '#core.js', workerBlobURL: false, cacheMethod: 'none', gzip: true, logger: () => {} }))
    .then(wk => wk.setParameters({ preserve_interword_spaces: '1', user_defined_dpi: '300' }).then(() => wk))
    .catch(e => { HPOCR = null; throw e; });
  return HPOCR;
}
// картинка (canvas) → текст условия; мелкие снимки увеличиваем, цвет убираем
function hpOcr(cv) {
  clearTimeout(HPOCR_T);
  return hpOcrLoad().then(wk => {
    const src = cv, k = Math.max(1, Math.min(3, 1600 / Math.max(src.width, src.height)));
    const c = document.createElement('canvas'); c.width = Math.round(src.width * k); c.height = Math.round(src.height * k);
    const x = c.getContext('2d'); x.filter = 'grayscale(1) contrast(1.25)'; x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, c.width, c.height);
    return wk.recognize(c).then(r => {
      HPOCR_T = setTimeout(() => { if (HPOCR) HPOCR.then(w => w.terminate()).catch(() => {}); HPOCR = null; }, 180000);   // через 3 минуты без дела - освободить память
      return hpOcrFix(r.data && r.data.text || '');
    });
  });
}
// типичные ошибки распознавания: переносы, латиница вместо кириллицы в единицах, «м/с2», «°С»
function hpOcrFix(t) {
  return String(t).replace(/^\s*\d{1,4}[.)]\s+/, '').replace(/-\n(?=[а-яё])/g, '').replace(/\s*\n\s*/g, ' ').replace(/[|]/g, 'I')
    .replace(/(\d)\s*[oO°]\s*[CС](?![а-яa-z])/g, '$1 °C')
    .replace(/(\d)\s*(кr|kг|kr)(?![а-яa-z])/g, '$1 кг').replace(/(\d)\s*(M|м)\s*\/\s*(c|с)\s*(2|²)(?!\d)/g, '$1 м/с²').replace(/(\d)\s*(M|м)\s*\/\s*(c|с)(?![а-яa-z²\d])/g, '$1 м/с')
    .replace(/(\d)\s*(?:x|х|\*)\s*10\s*([-–]?\d{1,2})(?=\s)/g, '$1·10^$2')
    .replace(/(\d),\s+(\d)/g, '$1,$2').replace(/\s{2,}/g, ' ').trim();
}
