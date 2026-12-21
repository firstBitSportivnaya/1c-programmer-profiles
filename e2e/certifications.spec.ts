import { expect, test } from "./fixtures";

test.use({ asAdmin: true });

const skill = "comp-navyki-programmirovaniya-na-yazyke-1s";
const prof = "asg-cert-prof-platform";
const spec = "asg-cert-spec-platform";

test("в каталоге есть ровно 12 выбранных экзаменов 1С", async ({ page }) => {
  const expected = [
    "prof-platform", "prof-technology", "prof-bp", "prof-ut", "prof-zup", "prof-erp",
    "spec-platform", "spec-ut", "spec-bp", "spec-zup",
    "consultant-erp-management", "consultant-erp-production",
  ].map((id) => `/assignments/asg-cert-${id}`);
  await page.goto("/assignments?q=1С%3A");
  const links = page.locator('a[href^="/assignments/asg-cert-"]');
  await expect(links).toHaveCount(expected.length);
  const paths = await links.evaluateAll((rows) => rows.map((row) => row.getAttribute("href")));
  expect(paths.sort()).toEqual(expected.sort());
  const names = await links.allTextContents();
  expect(new Set(names).size).toBe(expected.length);
  expect(names.filter((name) => name.startsWith("1С:Профессионал — "))).toHaveLength(6);
  expect(names.filter((name) => name.startsWith("1С:Специалист — "))).toHaveLength(4);
  expect(names.filter((name) => name.startsWith("1С:Специалист-консультант — "))).toHaveLength(2);
});

for (const [exam, id, level, subject, competency] of [
  ["1С:Профессионал", prof, "1", "Платформа 1С:Предприятие 8", skill],
  ["1С:Специалист", spec, "2", "Платформа 1С:Предприятие 8", skill],
  ["1С:Специалист-консультант", "asg-cert-consultant-erp-management", "2", "1С:ERP · Управленческий учет", "comp-znanie-tipovyh-konfiguracii"],
] as const) {
  test(`${exam} · ${subject} находится через поиск и требует подтверждения сдачи`, async ({ page }) => {
    const title = `${exam} — ${subject}`;
    await page.goto(`/assignments?q=${encodeURIComponent(exam)}`);
    await page.getByRole("link", { name: title, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/assignments/${id}$`));
    await expect(page.locator('select[name="competencyId"]')).toHaveValue(competency);
    await expect(page.locator('select[name="level"]')).toHaveValue(level);
    const preparation = page.locator('textarea[name="learnText"]');
    await expect(preparation).toHaveValue(/https:\/\/(uc1\.)?1c\.ru\//);
    await expect(preparation).toHaveValue(/Разберите ошибки и повторите задания, которые вызвали затруднения\./);
    await expect(page.getByRole("link", { name: "Материалы экзамена на сайте 1С" })).toHaveAttribute(
      "href",
      exam === "1С:Профессионал" ? "https://uc1.1c.ru/ekzameny-1s/prof/" : "https://1c.ru/spec/texts/ekz_1c_spec.htm",
    );
    const criteria = page.locator('textarea[name="verifyText"]');
    await expect(criteria).toHaveValue(
      `Сдайте экзамен «${title}». Предъявите руководителю сертификат или официальное подтверждение сдачи. ` +
        "Сверьте направление и дату. Запись, курс, пробный билет и сертификат другого экзамена не засчитываются.",
    );
  });
}

for (const target of ["se-junior", "programmer"]) {
  test(`ИПР junior → ${target} предлагает экзамены по платформе в пределах планки`, async ({ page }) => {
    const login = `e2e.cert.${Date.now()}`;
    const name = `Сертификация ${login}`;
    await page.goto("/people");
    const person = page.locator("form", { has: page.getByRole("heading", { name: "Новый сотрудник" }) });
    await person.getByLabel("Логин").fill(login);
    await person.getByLabel("Имя").fill(name);
    await person.getByLabel("Пароль").fill("e2e-cert-password");
    await person.getByLabel(/^Должность/).selectOption("junior");
    await person.getByRole("button", { name: "Создать" }).click();
    await expect(page.getByRole("link", { name, exact: true })).toBeVisible();

    await page.goto("/idps");
    await page.getByLabel(/^Сотрудник/).selectOption({ label: name });
    await page.getByLabel(/^Цель/).selectOption(target);
    await page.getByLabel("Начало").fill("2026-03-01");
    await page.getByLabel("Конец").fill("2026-09-30");
    await page.getByRole("button", { name: "Создать" }).click();
    await page.locator("li", { hasText: name }).getByRole("link", { name: /→/ }).click();

    const form = page.locator("form", { has: page.getByRole("heading", { name: "Добавить задание" }) });
    await form.getByLabel(/^Компетенция/).selectOption(skill);
    const catalog = form.getByLabel(/^Из справочника/);
    await expect(catalog.locator(`option[value="${prof}"]`)).toHaveText(/1С:Профессионал .*ур\. 1$/);
    const basic = target === "se-junior";
    await expect(catalog.locator(`option[value="${spec}"]`)).toHaveCount(basic ? 0 : 1);
    await catalog.selectOption(basic ? prof : spec);
    await form.getByRole("button", { name: "Добавить" }).click();
    const exam = basic ? "1С:Профессионал" : "1С:Специалист";
    const row = page.getByRole("row", { name: new RegExp(`${exam} — Платформа 1С:Предприятие 8`) });
    await expect(row.getByRole("link", { name: "Материалы экзамена на сайте 1С" })).toHaveAttribute(
      "href",
      basic ? "https://uc1.1c.ru/ekzameny-1s/prof/" : "https://1c.ru/spec/texts/ekz_1c_spec.htm",
    );
  });
}
