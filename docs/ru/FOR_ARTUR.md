# Артур: что осталось по фронтенду

Составлено 22 декабря. Заморозка функций 13 января, видео 14-15, сдача 16. Живой сайт: https://skillpath-lyart-beta.vercel.app/

Бэкенд на Render уже из `main`. Перед работой: `git pull`, `npm ci`. Типы API берутся из `src/api/schema.d.ts`, после изменения контракта `npm run gen:api` (CI проверяет, что файл совпадает).

## 1. До первого студента (блокеры)

| Что | Подробности |
|---|---|
| Посмотреть свою часть в PR #16 | подвал `features/account/Footer.tsx` с кнопкой «Delete my data», он подключён в `main.tsx`; фикстуры и сгенерированный клиент |
| Плеер через `youtube-nocookie.com` | в `YouTubePlayer` указать `host`; сейчас обычный embed ставит cookie до согласия |
| Проверить куку `sid` в Chrome, Firefox, Safari | и замерить первый запрос после сна сервера (у меня было 63 секунды); записать в `docs/DEPLOY_FRONTEND.md` |
| Пометить ответы ИИ | подписи «AI tutor», «AI-generated quiz» и «may be wrong» у ответа тьютора |

## 2. Экраны: бэкенд уже в `main`

В порядке важности.

**Практика с разбором ИИ**
- `POST /skills/{id}/homework` → задание: `title`, `task`, `steps`, `criteria`, `minutes`, `hint`, `practice_done`, `attempts`.
- `POST /homework/{id}/submit` с `{kind: "text" | "code", content}` (20-4000 знаков) → `passed`, по каждому критерию `met` и `comment`, `summary`, `next_step`, `xp_earned`.
- Ошибки: 409 `skill_locked`, 429 с `Retry-After`, 502, 503.
- На карте у навыка есть `practice_done`: стоит отметить пройденную практику.

**Повторение карточек**
- `GET /review/today` → `cards` (`front`, `back`, `skill_name`) и `due_count`.
- `POST /review/{card_id}` с `{known: true | false}`.
- `POST /skills/{id}/cards` создаёт колоду навыка.

**Экран «Сегодня»**
- `GET /me/today?tz=Europe/Kyiv` → `progress`, `due_cards`, `next_skill` (или `null`).

**Выбор языка тьютора**
- Поле `language` в запросе тьютора уже есть (12 языков), сейчас берётся из браузера. Нужен список.

## 3. Новые функции: ждут слияния ветки `feat/standout-features`

| Функция | Запрос | Что показать |
|---|---|---|
| Карта по вакансии | `POST /goals` с необязательным `job_posting` (40-4000 знаков) | поле «вставьте вакансию» на экране цели |
| Объясни своими словами | `POST /skills/{id}/explain` с `{explanation}` (40-2000) → `verdict` (`solid`/`partly`/`off`), `got_right`, `gaps` (`point`, `start_seconds`), `next_step` | блок на странице урока; минуты через готовый `TimeChip` |
| Ошибка → карточка | в ответе квиза `review_card_added` | короткая строка «Added to your review cards» |

| Паспорт навыков | `POST /me/passport` `{name?}` → `token`; `DELETE /me/passport`; публично `GET /passports/{token}` → `name`, `level`, `xp`, `goals[].skills[]` (`passed_on`, `quiz_correct`, `quiz_total`, `practice_passed`) | кнопка «Share my skills» и новая страница `/p/:token` без входа |
| Пропусти то, что знаешь | `POST /goals/{id}/placement` → `placement_id`, `questions` (`skill_name`, `prompt`, `options`), `submitted`; `POST /placements/{id}/submit` `{answers}` → `skipped_skill_ids` | кнопка на карте «I already know some of this», 12 вопросов, потом обновить карту |

Ошибки новых запросов: 409 `nothing_to_place`, `already_submitted`; 404 `passport_not_found`.

### Тест на уровень перед картой (важно: это самое начало пути)

Экран между вводом цели и картой. Правила: `docs/plans/2026-12-22-level-test.md`.

1. Студент вводит цель → `POST /level-tests` `{text}` → `test_id`, 8 `questions` (`prompt`, `options`). Ждать несколько секунд.
2. Ответы → `POST /level-tests/{test_id}/submit` `{answers: [8 номеров]}` → `correct`, `total`, `level` (`beginner`/`some`), `current_level`.
3. Показать счёт и уровень, дать поправить вручную, потом обычный `POST /goals` `{text, level}`.
4. Кнопка «Skip the test»: сразу прежний выбор уровня. Тест не обязателен, XP не даёт.
5. «Retake level test» на карте: тот же `POST /level-tests` с текстом цели даст новые вопросы. Если `level` отличается от `current_level`, предложить новую карту (`POST /goals`); старая и XP остаются.
6. Ошибки: 409 `already_submitted`, 400 `invalid_answer`, 404 `level_test_not_found`, 502 `ai_invalid_output`, 429 и 503 с `Retry-After`. При 502, 503 и 429 студент должен мочь пройти дальше без теста.

## 4. Мелкие исправления из аудита (`docs/ru/CODE_AUDIT_2026-12-22.md`)

- Нет маршрута 404: неизвестный адрес показывает пустую страницу.
- `/dev/ui` открыт в продакшене.
- В `vercel.json` нет заголовков безопасности (CSP, `frame-ancestors`, `nosniff`).
- Тьютор показывает «Try again» при 409 `skill_locked`, а повтор не поможет.
- Полоска прогресса даёт `NaN`, если оба значения XP равны 0.
- `LessonPage.tsx` длиннее 250 строк; новые блоки урока лучше выносить в отдельные компоненты.

## 5. Вместе с Ильёй

- Devpost: оба в проекте, дивизион College/University, страна.
- Пилот на 5-10 студентах (`docs/SURVEY.md`), с 29 декабря.
- Видео: начать со слов «We compete in the College/University division».
- Общая почта команды для вопросов о данных, решение про `LICENSE`.
- Уметь за 2 минуты объяснить жюри свою часть и часть напарника.

## Что режем, если не успеваем

Сначала выбор языка, потом «Сегодня», потом «пропусти то, что знаешь» и повторение карточек. Практика и «объясни своими словами» важнее: их видно в демо.
