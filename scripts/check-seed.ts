/**
 * Проверка seed/data.json и seed/fixtures/junior.json по docs/seed-contract.md.
 * Базу не открывает: годится и для локальной проверки, и для CI.
 */
import fs from "node:fs";
import path from "node:path";
import {
  ACHIEVEMENT_CATEGORIES,
  ACHIEVEMENT_CATALOG_SIZE,
  ACHIEVEMENT_ICONS,
  ACHIEVEMENT_RULES,
  ruleNeedsParam,
  type AchievementRecord,
} from "../src/lib/achievement-catalog";
import { PREREQUISITES, prerequisiteProblems } from "../src/lib/skill-tree-graph";

type Job = {
  id: string;
  name: string;
  rankOrder: number;
  lane: string;
  yearsRequired: number | null;
  professionalStandard: string | null;
};
type Transition = { fromJobId: string; toJobId: string; kind: string };
type Competency = { id: string; name: string; description: string | null; type: string; parentId: string | null };
type Skill = { competencyId: string; level: number | null; criteria: string | null; sortOrder: number };
type Profile = { jobId: string; skills: Skill[] };
type Seed = { jobs: Job[]; transitions: Transition[]; competencies: Competency[]; profiles: Profile[] };

const FILLED_PROFILES = [
  "intern",
  "junior",
  "programmer",
  "senior",
  "lead",
  "architect",
  "team-lead",
  "se-intern",
  "se-junior",
  "se-engineer",
  "se-senior",
  "se-lead",
];
const LANES = new Set(["executor", "manager", "other"]);
const KINDS = new Set(["linear", "level_change"]);
const TYPES = new Set(["professional", "universal", "duty"]);
/** Корни дерева предпосылок: базовые навыки, с которых начинаются ветви (ADR 0009). */
const EXPECTED_ROOTS = [
  "comp-gramotnaya-pismennaya-rech",
  "comp-kommunikabelnost",
  "comp-oop-i-algoritmy",
  "comp-samostoyatelnost",
  "comp-vladenie-sredstvami-razrabotki-i-administrirovaniya-platformy-1s-8-3",
  "comp-yazyk-sql",
];

/** Читает JSON seed и проверяет, что файл кончается переводом строки. */
function readSeed(rel: string, errors: string[]): Seed {
  const text = fs.readFileSync(path.join(process.cwd(), rel), "utf8");
  if (!text.endsWith("\n")) errors.push(`${rel}: нет перевода строки в конце файла`);
  return JSON.parse(text) as Seed;
}

/** Возвращает значения, встречающиеся больше одного раза. */
function duplicates(values: string[]): string[] {
  const seen = new Set<string>();
  const repeated = new Set<string>();
  for (const value of values) {
    if (seen.has(value)) repeated.add(value);
    seen.add(value);
  }
  return [...repeated];
}

/** Инварианты должностей и переходов между ними. */
function checkJobs(data: Seed, errors: string[]) {
  for (const id of duplicates(data.jobs.map((j) => j.id))) errors.push(`jobs: повтор id ${id}`);
  for (const name of duplicates(data.jobs.map((j) => j.name))) errors.push(`jobs: повтор name ${name}`);
  for (const job of data.jobs) {
    if (!LANES.has(job.lane)) errors.push(`jobs.${job.id}: lane ${job.lane} вне ${[...LANES].join("|")}`);
  }

  const jobIds = new Set(data.jobs.map((j) => j.id));
  for (const tr of data.transitions) {
    const key = `${tr.fromJobId} -> ${tr.toJobId}`;
    if (!jobIds.has(tr.fromJobId) || !jobIds.has(tr.toJobId)) errors.push(`transitions ${key}: нет такой должности`);
    if (tr.fromJobId === tr.toJobId) errors.push(`transitions ${key}: переход в саму себя`);
    if (!KINDS.has(tr.kind)) errors.push(`transitions ${key}: kind ${tr.kind} вне ${[...KINDS].join("|")}`);
  }
  for (const pair of duplicates(data.transitions.map((t) => `${t.fromJobId} -> ${t.toJobId}`))) {
    errors.push(`transitions: повтор ${pair}`);
  }
}

/** Инварианты справочника компетенций: тип, глубина дерева, уникальность имени в корне. */
function checkCompetencies(data: Seed, errors: string[]) {
  const byId = new Map(data.competencies.map((c) => [c.id, c]));
  for (const id of duplicates(data.competencies.map((c) => c.id))) errors.push(`competencies: повтор id ${id}`);
  for (const c of data.competencies) {
    if (!TYPES.has(c.type)) errors.push(`competencies.${c.id}: type ${c.type} вне ${[...TYPES].join("|")}`);
    if (!c.parentId) continue;
    const parent = byId.get(c.parentId);
    if (!parent) {
      errors.push(`competencies.${c.id}: нет родителя ${c.parentId}`);
      continue;
    }
    if (parent.parentId) errors.push(`competencies.${c.id}: родитель ${parent.id} не корень (глубина > 1)`);
    if (parent.type !== c.type) errors.push(`competencies.${c.id}: type ${c.type} не совпадает с корнем ${parent.type}`);
  }
  for (const key of duplicates(data.competencies.map((c) => `${c.parentId ?? ""}/${c.name}`))) {
    errors.push(`competencies: повтор имени внутри корня ${key}`);
  }
}

/** Инварианты профилей: состав заполненных должностей и уровни строк. */
function checkProfiles(data: Seed, errors: string[]) {  const jobIds = new Set(data.jobs.map((j) => j.id));
  const competencyById = new Map(data.competencies.map((c) => [c.id, c]));
  const profileJobIds = data.profiles.map((p) => p.jobId);

  for (const id of duplicates(profileJobIds)) errors.push(`profiles: повтор jobId ${id}`);
  const expected = [...FILLED_PROFILES].sort().join(",");
  const actual = [...new Set(profileJobIds)].sort().join(",");
  if (expected !== actual) errors.push(`profiles: ожидаются ровно ${expected}, есть ${actual}`);

  for (const profile of data.profiles) {
    if (!jobIds.has(profile.jobId)) errors.push(`profiles.${profile.jobId}: нет такой должности`);
    for (const id of duplicates(profile.skills.map((s) => s.competencyId))) {
      errors.push(`profiles.${profile.jobId}: компетенция ${id} дважды`);
    }
    for (const skill of profile.skills) {
      const where = `profiles.${profile.jobId}.${skill.competencyId}`;
      const competency = competencyById.get(skill.competencyId);
      if (!competency) {
        errors.push(`${where}: нет такой компетенции`);
        continue;
      }
      if (competency.type === "duty" && skill.level !== null) errors.push(`${where}: у обязанности level должен быть null`);
      if (competency.type !== "duty" && ![1, 2, 3].includes(skill.level as number)) {
        errors.push(`${where}: level ${skill.level}, ожидается 1, 2 или 3`);
      }
    }
  }
}

/**
 * Дерево навыков (ADR 0009): предпосылки покрывают все навыки справочника, у навыка один
 * родитель, циклов нет, рёбра не ведут на обязанности и группы разделов.
 */
function checkPrerequisites(data: Seed, errors: string[]) {
  const skills = data.competencies.filter((row) => row.parentId !== null && row.type !== "duty");
  const ids = skills.map((row) => row.id);
  for (const problem of prerequisiteProblems(ids)) errors.push(`prerequisites: ${problem}`);

  const covered = new Set<string>();
  for (const [parent, child] of PREREQUISITES) {
    covered.add(parent);
    covered.add(child);
  }
  for (const id of ids) {
    if (!covered.has(id)) errors.push(`prerequisites.${id}: навык не стоит в дереве предпосылок`);
  }

  const roots = [...new Set(ids)].filter((id) => !PREREQUISITES.some(([, child]) => child === id)).sort();
  const expected = [...EXPECTED_ROOTS].sort();
  if (roots.join(",") !== expected.join(",")) {
    errors.push(`prerequisites: корни ${roots.join(", ") || "нет"}, ожидаются ${expected.join(", ")}`);
  }
}

/**
 * Фикстура — подмножество data.json: каждая её запись совпадает с одноимённой в основных данных.
 * И сама по себе целая: ссылки профиля, переходов и родителей ведут внутрь фикстуры.
 */
function checkFixture(data: Seed, fixture: Seed, errors: string[]) {
  /** Одинаковые ли записи: сравниваем целые объекты, а не отдельные поля. */
  const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
  /** Сверяет раздел фикстуры с основными данными по ключу записи. */
  const compare = <T>(section: string, items: T[], source: T[], key: (item: T) => string) => {
    const sourceByKey = new Map(source.map((item) => [key(item), item]));
    for (const item of items) {
      const original = sourceByKey.get(key(item));
      if (!original) errors.push(`fixture ${section}.${key(item)}: нет в data.json`);
      else if (!same(item, original)) errors.push(`fixture ${section}.${key(item)}: расходится с data.json`);
    }
  };
  compare("jobs", fixture.jobs, data.jobs, (j) => j.id);
  compare("transitions", fixture.transitions, data.transitions, (t) => `${t.fromJobId}->${t.toJobId}`);
  compare("competencies", fixture.competencies, data.competencies, (c) => c.id);
  compare("profiles", fixture.profiles, data.profiles, (p) => p.jobId);

  const jobIds = new Set(fixture.jobs.map((j) => j.id));
  const competencyIds = new Set(fixture.competencies.map((c) => c.id));
  for (const c of fixture.competencies) {
    if (c.parentId && !competencyIds.has(c.parentId)) errors.push(`fixture competencies.${c.id}: нет родителя ${c.parentId}`);
  }
  for (const tr of fixture.transitions) {
    if (!jobIds.has(tr.fromJobId) || !jobIds.has(tr.toJobId)) {
      errors.push(`fixture transitions ${tr.fromJobId} -> ${tr.toJobId}: нет должности в фикстуре`);
    }
  }
  for (const profile of fixture.profiles) {
    if (!jobIds.has(profile.jobId)) errors.push(`fixture profiles.${profile.jobId}: нет должности в фикстуре`);
    for (const skill of profile.skills) {
      if (!competencyIds.has(skill.competencyId)) {
        errors.push(`fixture profiles.${profile.jobId}.${skill.competencyId}: нет компетенции в фикстуре`);
      }
    }
  }
}

/** Читает каталог достижений и проверяет, что файл кончается переводом строки. */
function readAchievements(errors: string[]): AchievementRecord[] {
  const rel = path.join("seed", "achievements.json");
  const text = fs.readFileSync(path.join(process.cwd(), rel), "utf8");
  if (!text.endsWith("\n")) errors.push(`${rel}: нет перевода строки в конце файла`);
  return (JSON.parse(text) as { achievements: AchievementRecord[] }).achievements;
}

/**
 * Каталог достижений (ADR 0010): ровно 30 записей, ключи и названия уникальны, у каждой записи есть
 * описание, категория, правило и иконка из закрытых списков. Параметр правила ссылается на должность.
 */
function checkAchievements(seed: Seed, achievements: AchievementRecord[], errors: string[]) {
  if (achievements.length !== ACHIEVEMENT_CATALOG_SIZE) {
    errors.push(`achievements: записей ${achievements.length}, ожидается ${ACHIEVEMENT_CATALOG_SIZE}`);
  }

  const categories = new Set<string>(ACHIEVEMENT_CATEGORIES);
  const rules = new Set<string>(ACHIEVEMENT_RULES);
  const icons = new Set<string>(ACHIEVEMENT_ICONS);
  const jobIds = new Set(seed.jobs.map((job) => job.id));

  for (const id of duplicates(achievements.map((row) => row.id))) errors.push(`achievements: повтор ключа ${id}`);
  for (const title of duplicates(achievements.map((row) => row.title))) {
    errors.push(`achievements: повтор названия ${title}`);
  }

  for (const row of achievements) {
    const where = `achievements.${String(row.id)}`;
    // Ключ приходит из JSON без схемы: нестроковое значение не должно пройти проверку slug по приведению.
    if (typeof row.id !== "string" || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(row.id)) {
      errors.push(`${where}: ключ не slug`);
    }
    if (typeof row.title !== "string" || !row.title.trim()) errors.push(`${where}: пустое название`);
    if (typeof row.description !== "string" || !row.description.trim()) errors.push(`${where}: пустое описание`);
    if (!categories.has(row.category)) {
      errors.push(`${where}: category ${row.category} вне ${ACHIEVEMENT_CATEGORIES.join("|")}`);
    }
    if (!rules.has(row.rule)) errors.push(`${where}: rule ${row.rule} вне списка правил`);
    if (!icons.has(row.icon)) errors.push(`${where}: icon ${row.icon} вне набора иконок`);
    if (ruleNeedsParam(row.rule)) {
      if (!row.ruleParam) errors.push(`${where}: правилу ${row.rule} нужен ruleParam`);
      else if (!jobIds.has(row.ruleParam)) errors.push(`${where}: нет должности ${row.ruleParam}`);
    } else if (row.ruleParam !== null) {
      errors.push(`${where}: у правила ${row.rule} ruleParam должен быть null`);
    }
  }
}

/** Точка входа: читает seed и каталог, гоняет проверки и печатает отчёт. */
function main() {
  const errors: string[] = [];
  const data = readSeed(path.join("seed", "data.json"), errors);
  const fixture = readSeed(path.join("seed", "fixtures", "junior.json"), errors);
  const achievements = readAchievements(errors);

  checkJobs(data, errors);
  checkCompetencies(data, errors);
  checkProfiles(data, errors);
  checkPrerequisites(data, errors);
  checkFixture(data, fixture, errors);
  checkAchievements(data, achievements, errors);

  if (errors.length > 0) {
    console.error(`seed: ${errors.length} нарушений`);
    for (const error of errors) console.error(`- ${error}`);
    process.exit(1);
  }
  console.log(
    `seed ok: jobs=${data.jobs.length} transitions=${data.transitions.length} competencies=${data.competencies.length} profiles=${data.profiles.length} achievements=${achievements.length}`,
  );
}

main();
