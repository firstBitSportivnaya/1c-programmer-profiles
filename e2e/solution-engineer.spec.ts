import { expect, type Page } from "@playwright/test";
import { login, logout, test } from "./fixtures";

const PROFILED = [
  ["se-intern", "Стажёр по разработке решений 1С"],
  ["se-junior", "Младший инженер решений 1С"],
  ["se-engineer", "Инженер решений 1С"],
  ["se-senior", "Старший инженер решений 1С"],
  ["se-lead", "Ведущий инженер решений 1С"],
] as const;

const FACTS_DUTY = "Систематизация фактов, требований и открытых вопросов (B/01.5)";
const DUTIES_BY_FIRST_JOB = {
  "se-intern": [
    "Написание программного кода на языке 1С по техническому заданию (A/02.3)",
    "Сбор исходных данных обследования (A/01.4)",
  ],
  "se-junior": ["Постановка задачи на элемент поставки (A/06.4)"],
  "se-engineer": [
    "Проверка работоспособности доработок конфигурации (B/03.4)",
    FACTS_DUTY,
    "Сбор информации о бизнес-проблеме (C/001.5)",
  ],
  "se-senior": ["Управление изменениями требований и проектных решений (B/06.5)"],
  "se-lead": ["Формирование возможных решений (D/01.6)"],
};

const VECTORS = ["Инженерия 1С", "Системный анализ", "Бизнес-анализ"] as const;

const ASSIGNMENTS = [
  ["Доработка с проверкой сценария", "Есть код или настройка, запрос и проверка основного сценария и исключения."],
  ["Описание сценария и данных", "Описан сценарий пользователя, приведены примеры данных и названо исключение."],
  ["Согласование правила с владельцем процесса", "Владелец процесса подтвердил правило или записан его отказ."],
] as const;

async function expectJobLinks(page: Page, name: string, href: string) {
  const links = page.getByRole("link", { name, exact: true });
  await expect(links).toHaveCount(2);
  for (const link of await links.all()) {
    await expect(link).toHaveAttribute("href", href);
  }
}

test("карта показывает пять новых профилей, прежние ссылки на месте", async ({ page }) => {
  await page.goto("/");
  for (const [id, name] of PROFILED) {
    await expectJobLinks(page, name, `/jobs/${id}/profile`);
  }
  await expectJobLinks(page, "Программист-стажер", "/jobs/intern/profile");
  await expectJobLinks(page, "Программист", "/jobs/programmer/profile");
});

test("горизонтальный переход и шаги ветки ведут на профили", async ({ page }) => {
  await page.goto("/jobs/programmer/profile");
  const next = page.locator("section", { has: page.getByRole("heading", { level: 2, name: "Следующие должности" }) });
  const engineer = next.getByRole("link", { name: "Инженер решений 1С", exact: true });
  await expect(engineer).toHaveAttribute("href", "/jobs/se-engineer/profile");
  await expect(engineer.locator("xpath=ancestor::li[1]")).toContainText("смена уровня");

  await page.goto("/jobs/se-intern/profile");
  await expect(page.getByRole("link", { name: "Младший инженер решений 1С", exact: true })).toHaveAttribute(
    "href",
    "/jobs/se-junior/profile",
  );

  await page.goto("/jobs/se-lead/profile");
  await expect(page.getByRole("link", { name: "Системный архитектор", exact: true })).toHaveAttribute(
    "href",
    "/jobs/architect/profile",
  );
  await expect(page.getByRole("link", { name: "Руководитель команды разработки", exact: true })).toHaveAttribute(
    "href",
    "/jobs/team-lead/profile",
  );
});

test("карточка новой должности показывает ожидание, три направления и задания", async ({ page }) => {
  const expectedDuties = new Set<string>();
  for (const [id, name] of PROFILED) {
    await page.goto(`/jobs/${id}/profile`);
    await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
    for (const duty of DUTIES_BY_FIRST_JOB[id]) expectedDuties.add(duty);
    for (const duty of Object.values(DUTIES_BY_FIRST_JOB).flat()) {
      const row = page.getByText(duty);
      if (expectedDuties.has(duty)) await expect(row).toBeVisible();
      else await expect(row).toHaveCount(0);
    }
    const technical = page.locator("section", { has: page.getByRole("heading", { level: 2, name: "Технические навыки" }) });
    await technical.getByText("DevOps", { exact: true }).click();
    await technical.getByText("Инструменты ИИ", { exact: true }).click();
    await expect(
      technical.getByRole("paragraph").filter({ hasText: /принял или исправил|принято или исправлено/ }),
    ).toBeVisible();
    for (const title of VECTORS) {
      const vector = page.locator("[data-vector]", { hasText: title });
      await expect(vector).toBeVisible();
    }
    const business = page.locator('[data-vector="Бизнес-анализ"]');
    await expect(business.getByText("Предметная область 1С", { exact: true })).toBeVisible();
    const economics = business.getByText("Экономика вариантов", { exact: true });
    if (id === "se-intern" || id === "se-junior") await expect(economics).toHaveCount(0);
    else await expect(economics).toBeVisible();
    const effect = business.getByText("Проверка эффекта после запуска", { exact: true });
    if (id === "se-lead") await expect(effect).toBeVisible();
    else await expect(effect).toHaveCount(0);
    for (const [assignment, verify] of ASSIGNMENTS) {
      await expect(page.getByText(assignment, { exact: true })).toBeVisible();
      await expect(page.getByText(verify, { exact: true })).toBeVisible();
    }
  }
  await page.goto("/jobs/programmer/profile");
  await expect(page.locator("[data-vector]")).toHaveCount(0);
});

test.describe("план и назначение", () => {
  test.describe.configure({ mode: "serial" });
  test.use({ asAdmin: true });

  const stamp = Date.now();
  const manager = { login: `e2e.se.lead.${stamp}`, name: `Руководитель ИР ${stamp}`, password: "e2e-se-lead-password" };
  const person = { login: `e2e.se.dev.${stamp}`, name: `Программист ИР ${stamp}`, password: "e2e-se-dev-password" };
  const peer = { login: `e2e.se.peer.${stamp}`, name: `Коллега ИР ${stamp}`, password: "e2e-se-peer-password" };
  let personPath = "";

  async function addPerson(
    page: Page,
    account: { login: string; name: string; password: string },
    jobId: string,
    managerName?: string,
  ) {
    const form = page.locator("form", { has: page.getByRole("heading", { name: "Новый сотрудник" }) });
    await form.getByLabel("Логин").fill(account.login);
    await form.getByLabel("Имя").fill(account.name);
    await form.getByLabel("Пароль").fill(account.password);
    await form.getByLabel(/^Должность/).selectOption(jobId);
    await form.getByLabel(/^Руководитель/).selectOption(managerName ? { label: managerName } : "");
    await form.getByRole("button", { name: "Создать" }).click();
    await expect(page.getByRole("link", { name: account.name, exact: true })).toBeVisible();
  }

  async function createPlan(page: Page, employee: string, target: string, transition: string) {
    await page.goto("/idps");
    await page.getByLabel(/^Сотрудник/).selectOption({ label: employee });
    await page.getByLabel(/^Цель/).selectOption(target);
    await page.getByLabel("Начало").fill("2026-03-01");
    await page.getByLabel("Конец").fill("2026-09-30");
    await page.getByRole("button", { name: "Создать" }).click();
    await page.locator("li", { hasText: employee }).getByRole("link", { name: transition }).click();
  }

  test("пул берёт отсутствующий навык, исключает обязанность и тот же уровень", async ({ page }) => {
    await page.goto("/people");
    await addPerson(page, manager, "lead");
    await addPerson(page, person, "programmer", manager.name);
    await addPerson(page, peer, "junior");
    await page.getByRole("link", { name: person.name, exact: true }).click();
    personPath = new URL(page.url()).pathname;
    await expect(page.getByRole("link", { name: "Программист", exact: true })).toBeVisible();

    await logout(page);
    await login(page, manager);
    await createPlan(page, person.name, "se-engineer", "Программист → Инженер решений 1С");

    const gap = page.locator("optgroup[label='Разрыв']");
    await expect(gap.locator("option", { hasText: "Инженерная самостоятельность 1С" })).toHaveCount(1);
    await expect(gap.locator("option", { hasText: "Экономика изменения" })).toHaveCount(1);
    await expect(gap.locator("option", { hasText: "Навыки программирования на языке 1С" })).toHaveCount(0);
    await expect(gap.locator("option", { hasText: "Инструменты ИИ" })).toHaveCount(0);
    await expect(
      page.locator("optgroup[label='Предыдущие должности'] option", { hasText: "Инструменты ИИ" }),
    ).toHaveCount(1);

    const add = page.locator("form", { has: page.getByRole("heading", { name: "Добавить задание" }) });
    const competency = add.getByLabel(/^Компетенция/);
    await expect(competency.locator("option", { hasText: FACTS_DUTY })).toHaveCount(0);
    const engineering = await competency
      .locator("option", { hasText: "Инженерная самостоятельность 1С" })
      .getAttribute("value");
    await competency.selectOption(engineering ?? "");
    await add.getByLabel("Название (если новое)").fill("Кейс инженера");
    await add.getByLabel("Узнать").fill("Как довести изменение");
    await add.getByLabel("Проверить").fill("Приёмка записана");
    await add.getByRole("button", { name: "Добавить" }).click();
    await page.getByRole("row", { name: /Кейс инженера/ }).getByRole("button", { name: "Подтвердить" }).click();
    await expect(page.getByText("выполнен", { exact: true })).toBeVisible();

    await page.goto(personPath);
    await expect(page.getByRole("link", { name: "Программист", exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "Инженер решений 1С", exact: true })).toHaveCount(0);
  });

  test("чужое назначение отклоняется, отдельное назначение руководителем меняет карточку", async ({ page }) => {
    await page.goto(personPath);
    await logout(page);
    await login(page, manager);
    await page.goto(personPath);
    const form = page.locator("form", { has: page.getByText("Назначить должность") });
    await form.getByLabel("Назначить должность").selectOption("se-engineer");
    const post = await capturePeoplePost(page, () => form.getByRole("button", { name: "Сохранить" }).click());

    await logout(page);
    await login(page, peer);
    const denied = await replay(page, post);
    expect(await denied.text()).toContain("Нельзя менять должность этого сотрудника");

    await logout(page);
    await login(page);
    await page.goto(personPath);
    await expect(page.getByRole("link", { name: "Программист", exact: true })).toBeVisible();

    await logout(page);
    await login(page, manager);
    const allowed = await replay(page, post);
    expect(await allowed.text()).not.toContain("Нельзя менять должность этого сотрудника");
    await page.goto(personPath);
    await expect(page.getByRole("link", { name: "Инженер решений 1С", exact: true })).toBeVisible();
  });

  test("в ИПР старшего инженера на ведущего оба вида анализа растут до уровня 3", async ({ page }) => {
    const mentor = { login: `e2e.se.mentor.${stamp}`, name: `Наставник ИР ${stamp}`, password: "e2e-se-mentor-password" };
    const senior = { login: `e2e.se.senior.${stamp}`, name: `Старший ИР ${stamp}`, password: "e2e-se-senior-password" };
    await page.goto("/people");
    await addPerson(page, mentor, "lead");
    await addPerson(page, senior, "se-senior", mentor.name);
    await logout(page);
    await login(page, mentor);
    await createPlan(page, senior.name, "se-lead", "Старший инженер решений 1С → Ведущий инженер решений 1С");
    const gap = page.locator("optgroup[label='Разрыв']");
    for (const skill of ["Системный анализ решения", "Бизнес-анализ решения"]) {
      await expect(gap.locator("option", { hasText: skill })).toHaveText(`${skill} · ур. 3`);
    }
  });
});

async function capturePeoplePost(page: Page, submit: () => Promise<void>) {
  let release!: (value: { url: string; headers: Record<string, string>; body: Buffer }) => void;
  const captured = new Promise<{ url: string; headers: Record<string, string>; body: Buffer }>((resolve) => {
    release = resolve;
  });
  await page.route("**/people/**", async (route) => {
    const request = route.request();
    if (request.method() !== "POST" || !request.headers()["next-action"]) {
      await route.continue();
      return;
    }
    release({
      url: request.url(),
      headers: request.headers(),
      body: request.postDataBuffer() ?? Buffer.alloc(0),
    });
    await route.abort();
  });
  try {
    const pending = submit().catch(() => undefined);
    const post = await Promise.race([
      captured,
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error("форма назначения не отправила POST")), 20_000)),
    ]);
    await pending;
    return post;
  } finally {
    await page.unroute("**/people/**");
  }
}

async function replay(
  page: Page,
  post: { url: string; headers: Record<string, string>; body: Buffer },
) {
  return page.request.post(post.url, {
    headers: {
      "next-action": post.headers["next-action"],
      "content-type": post.headers["content-type"],
      accept: post.headers.accept ?? "text/x-component",
    },
    data: post.body,
    maxRedirects: 0,
  });
}
