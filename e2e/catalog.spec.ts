import { expect, test, type Page } from "@playwright/test";

const PROFILED = [
  ["intern", "Программист-стажер"],
  ["junior", "Младший программист"],
  ["programmer", "Программист"],
  ["senior", "Старший программист"],
  ["lead", "Ведущий программист"],
  ["architect", "Системный архитектор"],
  ["team-lead", "Руководитель команды разработки"],
] as const;

/** Ссылки на должность со схемы и из списка на главной: обе должны вести на `href`. */
async function expectJobLinks(page: Page, name: string, href: string) {
  const links = page.getByRole("link", { name, exact: true });
  await expect(links).toHaveCount(2);
  for (const link of await links.all()) {
    await expect(link).toHaveAttribute("href", href);
  }
}

test("гость видит схему, ссылки на семь заполненных профилей ведут сразу на профиль", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "Схема развития" })).toBeVisible();
  for (const [id, name] of PROFILED) {
    await expectJobLinks(page, name, `/jobs/${id}/profile`);
  }
  await expectJobLinks(page, "Технический руководитель проектов", "/jobs/tech-pm");
  for (const name of ["Программист-консультант", "DevOps инженер", "Наставник", "Функциональный эксперт"]) {
    await expect(page.getByRole("link", { name, exact: true })).toHaveCount(0);
  }
});

test("должность с профилем — одна страница: сведения, следующие должности и три блока", async ({ page }) => {
  await page.goto("/jobs/junior/profile");
  await expect(page.getByRole("heading", { level: 1, name: "Младший программист" })).toBeVisible();
  for (const term of ["Ветка", "Требуемый опыт, лет", "Профстандарт"]) {
    await expect(page.getByRole("term").filter({ hasText: term })).toBeVisible();
  }
  await expect(page.getByRole("heading", { level: 2, name: "Следующие должности" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Программист", exact: true })).toHaveAttribute(
    "href",
    "/jobs/programmer/profile",
  );
  for (const section of ["Технические навыки", "Личные навыки", "Функциональные обязанности"]) {
    await expect(page.getByRole("heading", { level: 2, name: section })).toBeVisible();
  }
  await expect(page.getByText("Алгоритмизация поставленных задач (A/01.3)")).toBeVisible();
  await expect(page.getByRole("link", { name: /←/ })).toHaveCount(0);
});

test("адрес должности с профилем сразу открывает профиль", async ({ page }) => {
  await page.goto("/jobs/junior");
  await expect(page).toHaveURL(/\/jobs\/junior\/profile$/);
  await expect(page.getByRole("heading", { level: 1, name: "Младший программист" })).toBeVisible();
});

test("должность без профиля остаётся карточкой, гость не создаёт профиль", async ({ page }) => {
  await page.goto("/jobs/tech-pm");
  await expect(page).toHaveURL(/\/jobs\/tech-pm$/);
  await expect(page.getByRole("heading", { level: 1, name: "Технический руководитель проектов" })).toBeVisible();
  await expect(page.getByText("Профиль не заполнен.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Создать пустой профиль" })).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 2, name: "Правка должности" })).toHaveCount(0);

  await page.goto("/jobs/tech-pm/profile");
  await expect(page).toHaveURL(/\/jobs\/tech-pm$/);
});

test("гость не видит правку должности на странице профиля", async ({ page }) => {
  await page.goto("/jobs/junior/profile");
  await expect(page.getByRole("heading", { level: 2, name: "Правка должности" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Добавить ребро" })).toHaveCount(0);
});

const SECTIONS = ["Технические навыки", "Личные навыки", "Функциональные обязанности"];

/** Раскрываемые группы и карточки навыков в блоке профиля. */
function sectionDetails(page: Page, section: string) {
  return page.locator("section", { has: page.getByRole("heading", { level: 2, name: section }) }).locator("details");
}

async function expectAllDetails(page: Page, open: boolean) {
  for (const section of SECTIONS) {
    const details = sectionDetails(page, section);
    expect(await details.count()).toBeGreaterThan(0);
    await expect(details.and(page.locator(open ? "details:not([open])" : "details[open]"))).toHaveCount(0);
  }
}

test("профиль открывается со свёрнутыми группами и карточками", async ({ page }) => {
  await page.goto("/jobs/junior/profile");
  await expect(page.getByRole("button", { name: "Развернуть все" })).toHaveCount(1);
  await expectAllDetails(page, false);
});

test("«Развернуть все» раскрывает все три блока, «Свернуть все» сворачивает", async ({ page }) => {
  await page.goto("/jobs/junior/profile");
  await page.getByRole("button", { name: "Развернуть все" }).click();
  await expectAllDetails(page, true);
  await expect(page.getByRole("button", { name: "Развернуть все" })).toHaveCount(0);

  await page.getByRole("button", { name: "Свернуть все" }).click();
  await expectAllDetails(page, false);
  await expect(page.getByRole("button", { name: "Развернуть все" })).toHaveCount(1);
});

test("раскрытие не запоминается: после перезагрузки всё снова свёрнуто", async ({ page }) => {
  await page.goto("/jobs/junior/profile");
  await page.getByRole("button", { name: "Развернуть все" }).click();
  await expectAllDetails(page, true);

  await page.reload();
  await expect(page.getByRole("button", { name: "Развернуть все" })).toHaveCount(1);
  await expectAllDetails(page, false);
});

test("ручное раскрытие одной карточки не раскрывает остальные", async ({ page }) => {
  await page.goto("/jobs/junior/profile");
  await page.getByText("Алгоритмизация поставленных задач (A/01.3)", { exact: true }).click();

  const opened = page.locator("details[open]");
  await expect(opened).toHaveCount(1);
  await expect(opened).toContainText("Алгоритмизация поставленных задач (A/01.3)");
  await expect(page.getByRole("button", { name: "Развернуть все" })).toHaveCount(1);
});

test("шрифт страницы — JetBrains Mono из файлов приложения, без Google Fonts", async ({ page }) => {
  const fontRequests: string[] = [];
  page.on("request", (request) => {
    if (request.resourceType() === "font" || /fonts\.(googleapis|gstatic)\.com/.test(request.url())) {
      fontRequests.push(request.url());
    }
  });
  await page.goto("/");

  const font = await page.evaluate(async () => {
    await document.fonts.ready;
    const unquote = (name: string) => name.trim().replace(/^['"]|['"]$/g, "");
    const family = unquote(getComputedStyle(document.body).fontFamily.split(",")[0]);
    const loaded = [...document.fonts].filter((face) => face.status === "loaded" && unquote(face.family) === family);
    return { family, loaded: loaded.length };
  });
  expect(font.family).not.toMatch(/Fallback/);
  expect(font.loaded).toBeGreaterThan(0);
  expect(fontRequests.length).toBeGreaterThan(0);
  for (const url of fontRequests) {
    expect(new URL(url).pathname).toMatch(/^\/_next\/static\/media\/[^/]+\.woff2$/);
  }
});

test("несуществующая должность — 404", async ({ page }) => {
  const response = await page.goto("/jobs/no-such-job");
  expect(response?.status()).toBe(404);
});
