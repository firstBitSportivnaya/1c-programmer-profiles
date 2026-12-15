# Data Model: базовая спецификация

Снимок таблиц из `src/db/schema.ts` на 2026-12-15. Имена колонок оставлены как в базе. Смысл — в `spec.md` и `CONTEXT.md`.

| Таблица | Смысл | Связи, которые нельзя перепутать |
|---|---|---|
| `jobs`, `job_transitions` | Должности и рёбра лестницы | Грейд сотрудника — `employees.job_id`, не отдельная таблица |
| `profiles`, `profile_skills` | Профиль должности | `level` пустой у обязанности (`competencies.type = duty`) |
| `competencies` | Навык, личная компетенция или обязанность | `parent_id` — группа справочника глубины 1, не ребро дерева роста |
| `competency_links` | Материал http(s): ИТС, обучение, видео | Не строка ИПР |
| `employees` | Учётка, должность, `manager_id`, `is_admin`, `is_active` | Руководитель — оргсвязь. Чата нет |
| `idps` | Документ плана | Снимок `source_job_id` / `target_job_id`. Статусы: active, completed, cancelled |
| `idp_pool` | Пул навыков плана | Имена скопированы, это не живая ссылка на справочник |
| `idp_assignments` и вопросы | Справочник заданий и тест | `archived` прячет из новых планов. `level` 1–3 или пусто |
| `idp_items` | Строка плана | `kind`: assignment или competency. Тексты — снимок |
| `idp_item_questions`, `idp_item_attempts` | Снимок теста и попытки | `passed` — все ответы верны, не приёмка |
| `employee_competency_marks` | Личная пометка | Статусы has, lacks, in_progress. Не подтверждение |
| `employee_competency_confirmations` | Ручное подтверждение | Отзыв заполняет `revoked_at`, строку не удаляет |
| `achievements`, `employee_achievements` | Каталог и выдача | Пара сотрудник × достижение. Отзыв не удаляет строку |
| `suggestions` | Предложение | Не меняет справочник |

Ребро «родитель → навык» на холсте живёт в `src/lib/skill-tree-graph.ts` (`PREREQUISITES`), не в `competencies.parent_id`.

Привязки чата в схеме нет.
