import { DatabaseSync } from "node:sqlite";
import { workerDbPath } from "./env";
import { expect, test } from "./fixtures";

const SKILLS = [
  ["comp-target-business-architecture", "Целевая бизнес-архитектура"],
  ["comp-transition-plan", "Планирование перехода"],
] as const;
const ASSIGNMENT = "План перехода для закупок в 1С";

test("архитектор обосновывает переход, владелец утверждает правило, одной схемы систем недостаточно", async ({ page }) => {
  await page.goto("/jobs/architect/profile");
  const section = page.locator("section", {
    has: page.getByRole("heading", { level: 2, name: "Бизнес-архитектура", exact: true }),
  });
  for (const phrase of [
    "Результат обследования",
    "цель организации, нужные возможности бизнеса",
    "поток создания ценности",
    "владельцев процессов и данных",
    "промежуточные состояния",
    "Проверяет непрерывность работы",
    "После запуска сверяет факт с целью",
    "Изменение бизнес-правила утверждает владелец процесса.",
  ]) {
    await expect(section.getByText(phrase).first()).toBeVisible();
  }
  const task = section.locator("li", { has: page.getByText(ASSIGNMENT, { exact: true }) });
  await expect(task).toBeVisible();
  for (const phrase of [
    "регламент",
    "настройк",
    "разработк",
    "стоимость владения",
    "риски",
    "ответственность",
    "подтверждение владельца процесса",
    "допустимый простой и откат",
    "эффект",
    "Одной схемы систем недостаточно",
  ]) {
    await expect(task).toContainText(phrase, { ignoreCase: true });
  }
});

for (const source of ["lead", "se-lead"]) {
  test(`сравнение ${source} → architect показывает новые навыки и ведёт к заданию`, async ({ page }) => {
    await page.goto(`/compare?a=${source}&b=architect`);
    for (const [, name] of SKILLS) {
      const row = page.locator('tr[data-change="added"]', { has: page.getByRole("cell", { name, exact: true }) });
      await expect(row.locator("td").nth(2)).toHaveText("ур. 3");
    }
    const link = page.getByRole("link", { name: "Задание на план перехода", exact: true });
    await expect(link).toHaveAttribute("href", "/jobs/architect/profile#transition-plan");
    await link.click();
    await expect(page.locator("#transition-plan")).toBeInViewport();
    await expect(page.getByText(ASSIGNMENT, { exact: true })).toBeVisible();
  });
}

test("сравнение не ведёт к заданию, перенесённому из бизнес-архитектуры", async ({ page }, testInfo) => {
  const db = new DatabaseSync(workerDbPath(testInfo.parallelIndex));
  const move = db.prepare("UPDATE idp_assignments SET competency_id = ? WHERE id = 'asg-architect-transition'");
  try {
    expect(move.run("comp-navyki-programmirovaniya-na-yazyke-1s").changes).toBe(1);
    await page.goto("/compare?a=architect&b=lead");
    await expect(page.getByRole("cell", { name: "Планирование перехода", exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "Задание на план перехода" })).toHaveCount(0);
    await page.goto("/jobs/architect/profile");
    await expect(page.getByRole("heading", { level: 2, name: "Бизнес-архитектура", exact: true })).toBeVisible();
    await expect(page.locator("#transition-plan")).toHaveCount(0);
  } finally {
    move.run("comp-transition-plan");
    db.close();
  }
});

test.describe("ИПР будущего архитектора", () => {
  test.use({ asAdmin: true });

  for (const source of ["lead", "se-lead"]) {
    test(`${source} → architect добавляет оба новых навыка и задание, равный уровень исключён`, async ({ page }) => {
      const key = `${source}.${Date.now()}`;
      const name = `Архитектор ${key}`;
      await page.goto("/people");
      const person = page.locator("form", { has: page.getByRole("heading", { name: "Новый сотрудник" }) });
      await person.getByLabel("Логин").fill(`e2e.arch.${key}`);
      await person.getByLabel("Имя").fill(name);
      await person.getByLabel("Пароль").fill("e2e-architect-password");
      await person.getByLabel(/^Должность/).selectOption(source);
      await person.getByRole("button", { name: "Создать" }).click();
      await expect(page.getByRole("link", { name, exact: true })).toBeVisible();

      await page.goto("/idps");
      await page.getByLabel(/^Сотрудник/).selectOption({ label: name });
      await page.getByLabel(/^Цель/).selectOption("architect");
      await page.getByLabel("Начало").fill("2026-03-01");
      await page.getByLabel("Конец").fill("2026-09-30");
      await page.getByRole("button", { name: "Создать" }).click();
      await page.locator("li", { hasText: name }).getByRole("link", { name: /→/ }).click();

      const form = page.locator("form", { has: page.getByRole("heading", { name: "Добавить задание" }) });
      const gap = form.locator('optgroup[label="Разрыв"]');
      for (const [id, skill] of SKILLS) {
        await expect(gap.locator(`option[value="${id}"]`)).toHaveText(`${skill} · ур. 3`);
      }
      await expect(gap.locator('option[value="comp-se-domain"]')).toHaveCount(0);
      await form.getByLabel(/^Компетенция/).selectOption("comp-transition-plan");
      const catalog = form.getByLabel(/^Из справочника/);
      await expect(catalog.locator('option[value="asg-architect-transition"]')).toHaveText(`${ASSIGNMENT} · ур. 3`);
      await catalog.selectOption("asg-architect-transition");
      await form.getByRole("button", { name: "Добавить" }).click();
      await expect(page.getByRole("row", { name: new RegExp(ASSIGNMENT) })).toBeVisible();
    });
  }
});
