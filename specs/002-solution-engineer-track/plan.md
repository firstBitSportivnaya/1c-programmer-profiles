# Implementation Plan: Ветка «Инженер решений 1С»

**Branch**: `002-solution-engineer-track` | **Date**: 2026-12-15 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/002-solution-engineer-track/spec.md`

## Summary

Добавить пять должностей инженера решений, пять профилей и одиннадцать переходов, не меняя существующие идентификаторы. Карта получает вторую колонку с явными координатами. Профиль группирует навыки по уже существующим разделам справочника и на новых карточках показывает три направления вместе с заданиями этих компетенций. Разрыв, план и назначение остаются прежними механизмами. Живая база получает новые строки добавочным обновлением, которое можно применить дважды.

## Technical Context

**Language/Version**: TypeScript, Next.js 15, React 19

**Primary Dependencies**: Drizzle, `node:sqlite`, Playwright

**Storage**: `seed/data.json` и sqlite после `migrate()`

**Testing**: Playwright (`e2e/`), `npm run check:seed`, `npm run check:upgrade`

**Target Platform**: внутренний сайт отдела на Windows

**Project Type**: web-приложение

**Performance Goals**: карта и карточка открываются как текущий каталог, без отдельного бюджета

**Constraints**: не стирать строки людей, планов и старых профилей; не вводить новую колонку схемы, пока хватает раздела компетенции и списка заданий

**Scale/Scope**: пять профилей, одиннадцать переходов, правка карты, словаря и правила «семь профилей»

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- Спека, план и задачи появляются до кода. Этот файл — план.
- Экранные критерии US1–US3 закрываются e2e, включая отказ в назначении. US4 — `npm run check:upgrade` на копии, результат в pull request.
- Смена правила «семь профилей» и слова ступень / горизонтальный переход пишутся в `CONTEXT.md`, конституцию и `docs/adr/` вместе с кодом. Строки базы не удаляются, отдельное подтверждение на стирание не нужно.
- Стек не меняется. Схема меняется только если без новой колонки карточку нельзя собрать. Текущее решение — без новой колонки.
- Ветка `002-solution-engineer-track` от `origin/main`. В `main` не коммитить.

Повтор после дизайна: гейты те же. Новой колонки нет, стирания строк нет.

## Project Structure

### Documentation (this feature)

```text
specs/002-solution-engineer-track/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/profile-card.md
└── tasks.md
```

### Source Code (repository root)

```text
seed/data.json
seed/fixtures/junior.json
scripts/extract_drawio.py
scripts/check-seed.ts
scripts/upgrade-base.ts
src/components/CareerGraph.tsx
src/app/jobs/[jobId]/profile/page.tsx
src/lib/queries.ts
CONTEXT.md
.specify/memory/constitution.md
AGENTS.md
docs/workflow.md
docs/engineering-decisions.md
docs/profstandards.md
docs/content-decisions.md
e2e/catalog.spec.ts
e2e/solution-engineer.spec.ts
```

## Phase 0

Решения собраны в [research.md](./research.md). Открытых вопросов нет.

## Phase 1

Модель — [data-model.md](./data-model.md). Карточка — [contracts/profile-card.md](./contracts/profile-card.md). Проверка — [quickstart.md](./quickstart.md).

Идентификаторы должностей: `se-intern`, `se-junior`, `se-engineer`, `se-senior`, `se-lead`. Ступень совпадает с `rankOrder` парной должности программистов: 10, 20, 30, 40, 50. Дорожка `executor`. Требуемый опыт как у пары: 0, 1, 2, 3, 4 года. В поле стандарта должности остаётся `06.001`; три стандарта расписаны в `docs/profstandards.md`.

Переходы `level_change`: пять горизонтальных и два выхода ведущего инженера к `architect` и `team-lead`. Переходы `linear`: четыре шага внутри ветки. Существующие рёбра не переписываются.

Координаты программистов и боковых ролей исполнителя не сдвигаются. Колонка инженера решений встаёт на x=668. Рамка «Исполнитель» расширяется, колонки руководителя и глав сдвигаются вправо на 280, иначе карточки налезают друг на друга.

Профили пишутся в `seed/data.json` и в таблицы генератора `scripts/extract_drawio.py`, иначе следующий запуск генератора затрёт ручные строки. `seed/fixtures/junior.json` обновляется только если фикстура включает затронутые должности; содержимое профиля `junior` не меняется.

На карточке новой должности разделы справочника, которые относятся к трём направлениям, подписываются как направления, и под каждым показываются задания этих компетенций из действующего каталога. Отдельного поля «вектор» в базе нет.

`scripts/upgrade-base.ts` добавляет недостающие должности, компетенции, профили, строки профилей и переходы идемпотентно, после должностей — профили и переходы. Повторный запуск не вставляет второй ряд.

`scripts/check-seed.ts` ждёт двенадцать заполненных профилей. Конституция, `AGENTS.md`, `docs/workflow.md`, `docs/engineering-decisions.md` и `CONTEXT.md` говорят то же.
