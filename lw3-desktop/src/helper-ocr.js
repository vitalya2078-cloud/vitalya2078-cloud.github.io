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
// картинка (canvas) → текст условия. Фото листа с телефона: находим лист и вырезаем его, увеличиваем так, чтобы буквы
// были крупными, выравниваем освещение (тени, жёлтый свет); если текст не читается - пробуем повернуть на 90°
function hpOcrCanvas(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; }
// где на снимке светлый лист: по уменьшенной копии - строки и столбцы, где светлых точек больше трети
function hpOcrPaper(src) {
  const k = Math.min(1, 360 / Math.max(src.width, src.height)), c = hpOcrCanvas(src.width * k, src.height * k), x = c.getContext('2d');
  x.drawImage(src, 0, 0, c.width, c.height); const d = x.getImageData(0, 0, c.width, c.height).data, W = c.width, H = c.height, g = new Float32Array(W * H);
  const hist = new Array(256).fill(0);
  for (let i = 0; i < W * H; i++) { const v = (d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11) | 0; g[i] = v; hist[v]++; }
  let sum = 0, sumB = 0, wB = 0, best = 0, th = 128; for (let i = 0; i < 256; i++) sum += i * hist[i];
  for (let i = 0; i < 256; i++) { wB += hist[i]; if (!wB || wB === W * H) continue; sumB += i * hist[i]; const mB = sumB / wB, mF = (sum - sumB) / (W * H - wB), v = wB * (W * H - wB) * (mB - mF) * (mB - mF); if (v > best) { best = v; th = i; } }   // порог Оцу
  const run = (n, frac) => { let a = 0, b = -1, s0 = -1; for (let i = 0; i <= n; i++) { if (i < n && frac(i) > 0.35) { if (s0 < 0) s0 = i; } else if (s0 >= 0) { if (i - s0 > b - a) { a = s0; b = i; } s0 = -1; } } return b > a ? [a, b] : [0, n]; };
  const rows = run(H, y => { let n = 0; for (let i = 0; i < W; i++) if (g[y * W + i] > th) n++; return n / W; });
  const cols = run(W, i => { let n = 0; for (let y = rows[0]; y < rows[1]; y++) if (g[y * W + i] > th) n++; return n / Math.max(1, rows[1] - rows[0]); });
  const area = (rows[1] - rows[0]) * (cols[1] - cols[0]) / (W * H);
  if (area < 0.12 || area > 0.92) return { x: 0, y: 0, w: src.width, h: src.height };
  const px = Math.round(W * 0.015), py = Math.round(H * 0.015);
  return { x: Math.max(0, cols[0] - px) / k, y: Math.max(0, rows[0] - py) / k, w: Math.min(W, cols[1] + px) / k - Math.max(0, cols[0] - px) / k, h: Math.min(H, rows[1] + py) / k - Math.max(0, rows[0] - py) / k };
}
// вырезать, повернуть, увеличить и выровнять освещение: каждая точка - относительно фона вокруг (тень и неровный свет не мешают)
function hpOcrPrep(src, box, rot) {
  const side = rot % 180 ? [box.h, box.w] : [box.w, box.h], k = Math.max(0.5, Math.min(3, 2400 / Math.max(side[0], side[1])));
  const c = hpOcrCanvas(side[0] * k, side[1] * k), x = c.getContext('2d'); x.imageSmoothingQuality = 'high';
  x.translate(c.width / 2, c.height / 2); x.rotate(rot * Math.PI / 180); x.drawImage(src, box.x, box.y, box.w, box.h, -box.w * k / 2, -box.h * k / 2, box.w * k, box.h * k);
  const W = c.width, H = c.height, im = x.getImageData(0, 0, W, H), d = im.data, I = new Float64Array((W + 1) * (H + 1));
  for (let y = 0; y < H; y++) { let row = 0; for (let i = 0; i < W; i++) { const p = (y * W + i) * 4, v = d[p] * 0.3 + d[p + 1] * 0.59 + d[p + 2] * 0.11; d[p] = v; row += v; I[(y + 1) * (W + 1) + i + 1] = I[y * (W + 1) + i + 1] + row; } }
  const r = Math.max(8, Math.round(Math.max(W, H) / 60));
  for (let y = 0; y < H; y++) { const y0 = Math.max(0, y - r), y1 = Math.min(H, y + r + 1);
    for (let i = 0; i < W; i++) { const x0 = Math.max(0, i - r), x1 = Math.min(W, i + r + 1), n = (y1 - y0) * (x1 - x0);
      const m = (I[y1 * (W + 1) + x1] - I[y0 * (W + 1) + x1] - I[y1 * (W + 1) + x0] + I[y0 * (W + 1) + x0]) / n, p = (y * W + i) * 4, v = Math.max(0, Math.min(255, (d[p] / Math.max(1, m) - 0.62) / 0.3 * 255));   // яркость относительно фона вокруг: тень и крапинки - белые, буквы - тёмные
      d[p] = d[p + 1] = d[p + 2] = v; d[p + 3] = 255; } }
  x.setTransform(1, 0, 0, 1, 0, 0); x.putImageData(im, 0, 0); return c;
}
// качество распознавания: уверенность и доля осмысленных слов (русских и чисел)
function hpOcrScore(r) { const t = (r.data && r.data.text) || '', w = t.split(/\s+/).filter(Boolean), ok = w.filter(x => /^[а-яё]{3,}[,.:;?]?$/i.test(x) || /^\d+([.,]\d+)?$/.test(x)).length; return { t, s: (r.data ? r.data.confidence : 0) * (w.length ? ok / w.length : 0) * Math.min(1, ok / 6) }; }
function hpOcr(cv) {
  clearTimeout(HPOCR_T);
  return hpOcrLoad().then(wk => {
    let box; try { box = hpOcrPaper(cv); } catch (e) { box = { x: 0, y: 0, w: cv.width, h: cv.height }; }
    const once = rot => wk.recognize(hpOcrPrep(cv, box, rot)).then(hpOcrScore);
    return once(0).then(a => a.s >= 45 ? a : once(90).then(b => (b.s > a.s ? b : a)).then(m => m.s >= 45 ? m : once(270).then(c => (c.s > m.s ? c : m))))
      .then(best => {
        HPOCR_T = setTimeout(() => { if (HPOCR) HPOCR.then(w => w.terminate()).catch(() => {}); HPOCR = null; }, 180000);   // через 3 минуты без дела - освободить память
        return best.s >= 8 ? hpOcrFix(best.t) : '';
      });
  });
}
// типичные ошибки распознавания: переносы, латиница вместо кириллицы в единицах, «м/с2», «°С»
function hpOcrFix(t) {
  return String(t).replace(/^\s*\d{1,4}[.)]\s+/, '').replace(/-\n(?=[а-яё])/g, '').replace(/\s*\n\s*/g, ' ').replace(/[|]/g, 'I')
    .replace(/(\d)\s*[oO°]\s*[CС](?![а-яa-z])/g, '$1 °C')
    .replace(/(\d)\s*(кr|kг|kr)(?![а-яa-z])/g, '$1 кг').replace(/(\d)\s*(M|м)\s*\/\s*(c|с)\s*(2|²)(?!\d)/g, '$1 м/с²').replace(/(\d)\s*(M|м)\s*\/\s*(c|с)(?![а-яa-z²\d])/g, '$1 м/с')
    .replace(/(\d)\s*(?:x|х|\*)\s*10\s*([-–]?\d{1,2})(?=\s)/g, '$1·10^$2')
    .replace(/(\d)\s*[:·•*xх\-–]\s*10\s*[\^AЛл]\s*([-–]?\d{1,2})(?!\d)/g, '$1·10^$2')   // «2,5:10^5», «1.4-10^5» - точка умножения
    .replace(/(\d),\s+(\d)/g, '$1,$2').replace(/\s{2,}/g, ' ').trim();
}
