# Tesseract.js для Помощника (распознавание текста условия с картинки, без интернета)

- `tesseract.min.js`, `worker.min.js` — tesseract.js 5.1.1 (Apache 2.0, LICENSE-tesseract.js.md).
- `tesseract-core-lstm.wasm.js`, `tesseract-core-simd-lstm.wasm.js` — tesseract.js-core 5.1.1 (Apache 2.0), только LSTM; SIMD-вариант — если процессор умеет.
- `rus.traineddata.gz`, `eng.traineddata.gz` — @tesseract.js-data/rus и /eng 1.0.0, модели `4.0.0_best_int` (tessdata, Apache 2.0).

Правка в `worker.min.js`: в `initialize` языки, переданные объектом `{ code, data }`, склеивались по `data`
(ошибка 5.1.1) — заменено на `code`. Без неё модели нельзя передать в Worker готовыми данными.

Все файлы читаются на главной странице (`src/helper-ocr.js`) и передаются в Worker через blob:
Worker сам ничего не скачивает (в WebView2 109 запросы из Worker могут не доходить до встроенных файлов программы).
