import { readFileSync } from "node:fs";
import { expect, test } from "./fixtures";

test.use({ asAdmin: true });

const seed = JSON.parse(readFileSync("seed/data.json", "utf8")) as {
  competencies: { id: string; type: string }[];
};
const duties = new Set(seed.competencies.filter((row) => row.type === "duty").map((row) => row.id));
const promotions = [
  ["intern", "junior"],
  ["junior", "programmer"],
  ["programmer", "senior"],
  ["senior", "lead"],
] as const;

// Ожидания для каждой пары независимы от уровней в seed. Прочерк в плане и равный уровень дают пустой разрыв.
const expected = [
  ["comp-se-domain", [null, 2, null, 3]],
  ["comp-se-problem", [1, null, 2, null]],
  ["comp-biznes-analiz-resheniya", [null, 2, null, 3]],
  ["comp-se-process", [null, null, 2, null]],
  ["comp-se-economics", [null, null, 2, 3]],
] as const;

for (const [index, [source, target]] of promotions.entries()) {
  test(`ИПР ${source} → ${target} включает только новые и выросшие бизнес-навыки`, async ({ page }) => {
    const key = `${source}.${Date.now()}`;
    const name = `Повышение ${key}`;
    await page.goto("/people");
    const person = page.locator("form", { has: page.getByRole("heading", { name: "Новый сотрудник" }) });
    await person.getByLabel("Логин").fill(`e2e.gap.${key}`);
    await person.getByLabel("Имя").fill(name);
    await person.getByLabel("Пароль").fill("e2e-business-gap-password");
    await person.getByLabel(/^Должность/).selectOption(source);
    await person.getByRole("button", { name: "Создать" }).click();
    await expect(page.getByRole("link", { name, exact: true })).toBeVisible();

    await page.goto("/idps");
    await page.getByLabel(/^Сотрудник/).selectOption({ label: name });
    await page.getByLabel(/^Цель/).selectOption(target);
    await page.getByLabel("Начало").fill("2026-03-01");
    await page.getByLabel("Конец").fill("2026-09-30");
    await page.getByRole("button", { name: "Создать" }).click();
    await page.locator("li", { hasText: name }).getByRole("link", { name: /→/ }).click();

    const gap = page.locator('optgroup[label="Разрыв"]');
    for (const [id, levels] of expected) {
      const option = gap.locator(`option[value="${id}"]`);
      const level = levels[index];
      if (level === null) await expect(option).toHaveCount(0);
      else await expect(option).toContainText(`· ур. ${level}`);
    }
    const ids = await gap.locator("option").evaluateAll((options) => options.map((row) => row.getAttribute("value")));
    expect(ids.filter((id) => id && duties.has(id))).toEqual([]);
  });
}
