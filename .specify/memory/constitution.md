# Programming Profiles Constitution

## Core Principles

### I. Spec Before Code

Доработка поведения начинается со спецификации `specs/<ветка>/spec.md`,
затем `plan.md` и `tasks.md`. Пока этих трёх файлов нет, агент не меняет
код приложения, тесты, seed, ADR и правила.

GitHub issue, скриншот и «сделай» — вход в `/speckit-specify`, не разрешение
на правку. Ответ на ревью уже открытого pull request остаётся на той же
спеке и той же ветке и только по запросу человека.

### II. Acceptance Is Tested

Каждый экранный критерий приёмки из спецификации имеет тест в `e2e/`,
включая один негативный случай. Для областей deploy и документации
спецификация называет ручную проверку или скрипт; в pull request тогда
пишется «проверено вручную» и вывод команды.

`npm run verify` проходит до push. Из `verify` не убираются `lint`,
`check:seed`, `check:schema`, `check:indexes` и полный набор сценариев.

### III. Domain Rules Stay Written

Изменение правила предметной области обновляет `CONTEXT.md` или добавляет
ADR в `docs/adr/` вместе с кодом. Заполненных профилей двенадцать: intern, junior,
programmer, senior, lead, architect, team-lead, se-intern, se-junior,
se-engineer, se-senior, se-lead. Профиль стажёра остаётся
в seed. Уровни компетенций не выводятся из шапки схем и не нумеруются
по грейду. ИПР — документ `/idps`, задания — `/assignments`, не раздел
карточки сотрудника.

### IV. Stack And Data Safety

Приложение остаётся на Next.js App Router, React 19, Drizzle и `node:sqlite`.
Внутренние ссылки — `<a href>`, не `next/link`. Вход и выход — POST
`/api/session`. Схема меняется в `src/db/schema.ts` и `src/db/migrate.ts`
одним изменением. Миграция, которая стирает строки, до кода явно
подтверждается человеком. Секреты, `.env.local`, `*.sqlite` и `tmp/`
в git не попадают.

### V. Protected Main

Работа идёт в ветке `NNN-краткое-имя` от свежего `origin/main`. Её создаёт
агент на `/speckit-specify` до записи спеки, если хук её ещё не создал.
В `main` не коммитят. Агент открывает pull request
и не делает merge. После ссылки на pull request и итога `verify` правки
по ревью, merge и выкладка — только по запросу человека.

## Product Constraints

Локальный справочник карьеры программистов 1С, не публичный сервис.
Источник профилей — `seed/data.json`. Правка seed синхронизирует
`seed/fixtures/junior.json` и `scripts/extract_drawio.py`, затем
`npm run db:seed`. На живой базе `db:seed` не запускают.

Правка экрана проверяется в браузере по сценарию, не по одному скриншоту.
Порядок работы агента — `AGENTS.md`, проверки — `docs/workflow.md`.

## Development Workflow

Цепочка фичи: `/speckit-specify`, при двусмысленности `/speckit-clarify`,
затем `/speckit-plan`, `/speckit-tasks`, `/speckit-analyze`,
`/speckit-implement`. Агент останавливается и спрашивает до плана, если
в спецификации нет критериев, они допускают два прочтения, меняется правило
предметной области или схема стирает строки. Для deploy и документации
отсутствие e2e само по себе не остановка.

Перед push — `npm run verify`. Пока правки идут одна за другой, допустим
`npm run check:fast -- e2e/<файл>.spec.ts`. Pull request ссылается на
каталог `specs/<ветка>/`. `Closes #N` пишется, только если у фичи есть
GitHub issue.

## Governance

Эта конституция главнее привычки «код по номеру issue». Поправка —
через `/speckit-constitution`: MAJOR при отмене или переопределении
принципа, MINOR при новом принципе или новой секции, PATCH при уточнении
формулировки. Дата ратификации не сдвигается. Перед коммитом поправки
человек сверяет отчёт в начале файла и убирает его.

План и реализация сверяются с этим файлом. `AGENTS.md` и `docs/workflow.md`
описывают шаги и команды и не возвращают гейт «без номера issue файлы
не менять».

**Version**: 1.0.1 | **Ratified**: 2026-12-15 | **Last Amended**: 2026-12-15
