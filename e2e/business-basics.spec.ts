import { expect } from "@playwright/test";
import { test } from "./fixtures";

const PAIRS = [
  ["intern", "se-intern"],
  ["junior", "se-junior"],
  ["programmer", "se-engineer"],
  ["senior", "se-senior"],
  ["lead", "se-lead"],
] as const;

const CRITERIA = {
  intern: ["Объясняет хозяйственную операцию"],
  junior: ["Уточняет причину запроса у пользователя"],
  programmer: ["Сравнивает изменение регламента без разработки, типовую настройку и доработку"],
  senior: ["Проектирует сквозной процесс от заявки до исполнения"],
  lead: ["Защищает экономику решения перед владельцем процесса", "Проверяет эффект после запуска"],
};

const FIRST_ASSIGNMENTS = {
  intern: ["Путь хозяйственной операции"],
  junior: ["Причина ручной сверки"],
  programmer: ["Согласование правила с владельцем процесса", "Экономика вариантов"],
  senior: ["Пересмотр согласования закупки", "Окупаемость автоматизации"],
  lead: ["Проверка эффекта после запуска"],
};

test("программист видит критерии, полномочия владельца процесса и задания в пределах своей ступени", async ({ page }) => {
  const available = new Set<string>();
  for (const [jobId] of PAIRS) {
    await page.goto(`/jobs/${jobId}/profile`);
    const section = page.locator("section", {
      has: page.getByRole("heading", { level: 2, name: "Бизнес-архитектура", exact: true }),
    });
    await expect(section).toContainText("Изменение бизнес-правила подтверждает владелец процесса.");
    await expect(section).toContainText("Самостоятельная смена правила не засчитывается.");
    for (const criterion of CRITERIA[jobId]) await expect(section.getByText(criterion)).toBeVisible();

    for (const name of FIRST_ASSIGNMENTS[jobId]) available.add(name);
    for (const name of Object.values(FIRST_ASSIGNMENTS).flat()) {
      const task = section.getByText(name, { exact: true });
      if (available.has(name)) await expect(task).toBeVisible();
      else await expect(task).toHaveCount(0);
    }
  }
});

test("в сравнении парных должностей каждый общий бизнес-навык занимает одну строку с двумя уровнями", async ({ page }) => {
  const shared = [
    ["Предметная область 1С", [1, 1, 2, 2, 3], [1, 1, 2, 2, 3]],
    ["Выявление причин бизнес-проблемы", [0, 1, 1, 2, 2], [0, 1, 1, 2, 3]],
    ["Бизнес-анализ решения", [0, 0, 2, 2, 3], [1, 1, 2, 2, 3]],
    ["Проектирование бизнес-процессов", [0, 0, 0, 2, 2], [0, 1, 1, 2, 3]],
    ["Экономика изменения", [0, 0, 0, 2, 3], [0, 0, 1, 2, 3]],
  ] as const;
  for (const [index, [programmer, engineer]] of PAIRS.entries()) {
    await page.goto(`/compare?a=${programmer}&b=${engineer}`);
    for (const [name, left, right] of shared) {
      if (!left[index]) continue;
      const row = page.locator("table.compare-table tr", { has: page.getByRole("cell", { name, exact: true }) });
      await expect(row).toHaveCount(1);
      await expect(row.locator("td").nth(1)).toContainText(`ур. ${left[index]}`);
      await expect(row.locator("td").nth(2)).toContainText(`ур. ${right[index]}`);
    }
  }
});
