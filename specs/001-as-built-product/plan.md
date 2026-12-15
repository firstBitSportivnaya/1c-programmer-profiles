# Implementation Plan: Справочник карьеры как он уже работает

**Branch**: `001-as-built-product` | **Date**: 2026-12-15 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/001-as-built-product/spec.md`

## Summary

Продукт уже собран. Этот план фиксирует, где лежит поведение базовой спецификации, чтобы `/speckit-converge` сверял код с ней, а не предлагал строить справочник заново. Новая доработка идёт отдельным каталогом `specs/<ветка>/`.

## Technical Context

**Language/Version**: TypeScript, Node.js 24

**Primary Dependencies**: Next.js 15 App Router, React 19, Drizzle

**Storage**: SQLite через `node:sqlite` (`src/db/sqlite.ts`). Схема — `src/db/schema.ts` и `src/db/migrate.ts` одним изменением.

**Testing**: Playwright, каталог `e2e/`. Контракт seed — `npm run check:seed`. Паритет схемы — `npm run check:schema`.

**Target Platform**: внутренний сайт отдела, локально `127.0.0.1:3000`, выкладка Windows по `docs/deploy-iis.md`.

**Project Type**: web application, один пакет в корне репозитория

**Performance Goals**: один локальный отдел, одно соединение SQLite, WAL

**Constraints**: внутренние ссылки — `<a href>`, не `next/link`. Сессия — POST `/api/session`. Секреты, `.env.local`, `*.sqlite`, `tmp/` в git не входят. `db:seed` на живой базе не запускают.

**Scale/Scope**: семь заполненных профилей, каталог из 30 достижений, экраны каталога, кабинета, ИПР, заданий, дерева навыков и админки.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Принцип | База |
|---|---|
| I. Spec Before Code | Этот каталог и есть спецификация уже сделанного. Новые правки кода без своей тройки файлов не начинаются. |
| II. Acceptance Is Tested | Критерии базы закрыты существующими файлами `e2e/` (таблица ниже). Новая фича добавляет свой сценарий. |
| III. Domain Rules Stay Written | Правила лежат в `CONTEXT.md` и `docs/adr/0001`–`0012`. Этот план их не меняет. |
| IV. Stack And Data Safety | Стек и запреты совпадают с конституцией. Миграций эта сверка не добавляет. |
| V. Protected Main | Каталог лежит на ветке `spec-kit`. В `main` коммит не делается. |

Повтор после описания структуры: нарушений нет. Код приложения этим планом не меняется.

## Project Structure

### Documentation (this feature)

```text
specs/001-as-built-product/
├── spec.md
├── plan.md
├── data-model.md
├── tasks.md
├── audit.md
└── checklists/requirements.md
```

### Source Code (repository root)

```text
src/app/                  экраны: каталог, кабинет, /idps, /assignments, админка
src/app/actions.ts        справочник и люди
src/app/idp-actions.ts    планы, строки, приёмка
src/db/schema.ts          таблицы
src/db/migrate.ts         миграции
src/lib/invariants.ts     права и запреты
src/lib/skill-tree-graph.ts   редакционные предпосылки
src/lib/achievement-catalog.ts
seed/data.json            профили
seed/achievements.json    30 достижений
e2e/                      сквозные сценарии
docs/adr/                 решения предметной области
CONTEXT.md                словарь
```

**Structure Decision**: один веб-пакет. Браузерные страницы в `src/app`, правила в `src/lib`, таблицы в `src/db`.

## Mapping To Existing Tests

| История | Сценарии, которые уже есть |
|---|---|
| US1 каталог | `e2e/catalog.spec.ts`, `e2e/compare.spec.ts`, `e2e/competency-content.spec.ts` |
| US2 вход | `e2e/session.spec.ts`, `e2e/security-session.spec.ts`, `e2e/me-cabinet.spec.ts` |
| US3 документ ИПР | `e2e/staff-idp-table.spec.ts`, `e2e/staff-idp-edit.spec.ts`, `e2e/staff-idp-pool-refresh.spec.ts`, `e2e/staff-idp-cancel.spec.ts` |
| US4 задания и приёмка | `e2e/staff-assignments.spec.ts`, `e2e/staff-assignment-level.spec.ts`, `e2e/staff-item-test-take.spec.ts`, `e2e/staff-idp-competency-row.spec.ts` |
| US5 пометки и дерево | `e2e/staff-marks.spec.ts`, `e2e/staff-skill-tree.spec.ts`, `e2e/staff-skill-tree-manager-marks.spec.ts` |
| US6 подтверждение, достижения, предложения | `e2e/staff-competency-confirmation.spec.ts`, `e2e/staff-achievements.spec.ts`, `e2e/suggestions.spec.ts` |

## Complexity Tracking

Нарушений конституции, которые нужно оправдывать, нет.
