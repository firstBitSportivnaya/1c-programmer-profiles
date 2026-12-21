# План #183

Стек Next.js, TypeScript, Drizzle, node:sqlite. Новых таблиц, API и доменных правил нет. Конституция проверена.

1. US1. В seed/data.json переиспользовать пять бизнес-навыков ведущего программиста, добавить два профессиональных навыка в группу бизнес-анализа и дерево src/lib/skill-tree-graph.ts. Синхронизировать PROFILE_LEVELS, проверить fixture junior и docs/profstandards.md.
2. US2. Показывать BusinessBasics на странице архитектора. В сравнении добавить переход к разделу. Использовать общий отбор доступных заданий из src/lib/queries.ts. Проверить оба пути в ИПР без изменений расчёта.
3. US3. Добавить в scripts/solution-assignments.ts задание уровня 3 и проверить идемпотентность в scripts/check-fill-catalog.ts.
4. Проверить локальную базу, Playwright, npm run verify и соответствие требованиям. В PR указать порядок обновления.
