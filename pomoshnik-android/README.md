# Помощник для телефона (Android)

Отдельное приложение: только чат с Помощником «Физпрактикума» — без регистрации, без интернета, только тёмная тема в стиле программы.

- Несколько диалогов в боковом меню, удаление диалогов (хранятся только на телефоне, `localStorage`).
- Картинки: камера и галерея; текст условия читается с фото (Tesseract, как в программе), задача разбирается «как в тетради».
- Вопрос голосом: кнопка микрофона вместо «Отправить», пока поле пустое (распознавание речи телефона; офлайн — если скачан пакет русского языка).
- Скрывающиеся кнопки у поля ввода («+»): Камера, Галерея, Задача (шаблон «Дано/Найти»), Проверь меня, Проще, Пример, Интересное, Помощь.
- Правила Помощника те же: задачи «Практических занятий» и вопросы тестов не решает, только наводит.

Ядро (`helper-core.js`, `helper-solve.js`, `helper-phys.js`, `helper-ocr.js`, сборник задач) и карта знаний берутся из `lw3-desktop`.

```bash
python3 lw3-desktop/build.py && python3 pomoshnik-android/build_web.py      # веб-часть → pomoshnik-android/web-dist/web
python3 -m http.server 4190 --directory pomoshnik-android/web-dist/web &
node pomoshnik-android/tests/chat.mjs                                        # проверка чата на экране телефона
cd pomoshnik-android && ./gradlew assembleRelease                            # APK (нужен Android SDK)
```

CI: задание `pomoshnik` в `.github/workflows/lw3-desktop.yml` — пуш в `fizpraktikum` → APK и выпуск `pomoshnik-v<versionName>` (версия в `app/build.gradle`).
Подпись — секреты `POMOSHNIK_KS` (keystore .p12 в base64, псевдоним `pomoshnik`) и `POMOSHNIK_KS_PASS`; без них — отладочный ключ сборки.
