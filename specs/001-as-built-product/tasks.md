# Tasks: Справочник карьеры как он уже работает

**Input**: Design documents from `/specs/001-as-built-product/`

**Prerequisites**: plan.md, spec.md, data-model.md

**Tests**: сквозные сценарии уже лежат в `e2e/`. Новые файлы этой сверкой не создаются.

**Organization**: задачи описывают уже существующий код. Отметки `[x]` значат «поведение есть в дереве на 2026-12-15». `/speckit-converge` всё равно проверяет код, а не отметки.

## Phase 1: Каталог

- [x] T001 Схема должностей и профили без входа в `src/app/page.tsx`, `src/app/jobs/[jobId]/page.tsx`, `src/app/jobs/[jobId]/profile/page.tsx` (US1, FR-001)
- [x] T002 Сравнение профилей и разрыв без обязанностей в `src/app/compare/page.tsx` (US1, FR-004)
- [x] T003 Семь заполненных профилей в `seed/data.json`, проверка `npm run check:seed` (FR-002, FR-003)

## Phase 2: Вход и люди

- [x] T004 Вход, выход и первый админ — POST `/api/session` (US2, FR-005)
- [x] T005 Кабинет и видимость планов по роли в `src/app/me/page.tsx`, `src/app/idps/page.tsx`, `src/lib/invariants.ts` (US2, FR-006)
- [x] T006 Запрет снять последнего админа в `src/lib/invariants.ts` (FR-017)

## Phase 3: ИПР и задания

- [x] T007 Документ плана и один активный план в `src/app/idp-actions.ts`, `src/db/schema.ts` (US3, FR-007)
- [x] T008 Снимок строки и обновление пула без переписывания текстов в `src/app/idp-actions.ts` (US3, FR-008)
- [x] T009 Справочник заданий, планка уровня и скрытые задания в `src/app/assignments/` (US4, FR-009)
- [x] T010 Строка по компетенции без задания (US4, FR-010)
- [x] T011 Приёмка строк, завершение плана и подтверждение компетенции (US4, FR-011)

## Phase 4: Личный слой, достижения, предложения

- [x] T012 Личные пометки и кто их читает в `src/lib/invariants.ts` (`canReadEmployeeMarks`) (US5, FR-012)
- [x] T013 Дерево по `src/lib/skill-tree-graph.ts`, экраны `src/app/me/skills/page.tsx` и `src/app/people/[employeeId]/skills/page.tsx` (US5, FR-013)
- [x] T014 Каталог 30 достижений в `seed/achievements.json` и выдача без удаления строки (US6, FR-014)
- [x] T015 Предложения: запись без правки справочника, список только админу, `src/app/admin/suggestions/page.tsx` (US6, FR-015)
- [x] T016 Материалы навыка только после входа, `src/app/competencies/[competencyId]/page.tsx` (FR-016)

## Phase 5: Сверка

- [x] T017 Расхождения документов и кода записаны в `specs/001-as-built-product/audit.md`, код под них не подгонялся
