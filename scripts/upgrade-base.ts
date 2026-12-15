/**
 * Заполняет базу после `npm run db:seed` строками в таблицах, которые seed не трогает:
 * сотрудники, ИПР, задания, пул и пункты плана. Нужна проверке обновления в CI:
 * базу собирает код `main`, затем `check:upgrade` открывает её кодом ветки.
 *
 * Скрипт пишет в схему той ветки, из которой запущен. Меняешь таблицы — правь и его,
 * тогда следующий pull request получит базу уже с новыми колонками.
 */
import { getDb, getSqlite, now } from "../src/db";
import { migrate } from "../src/db/migrate";
import fs from "node:fs";
import path from "node:path";
import {
  competencies,
  competencyLinks,
  employeeAchievements,
  employeeCompetencyConfirmations,
  employeeCompetencyMarks,
  employees,
  idpAssignmentOptions,
  idpAssignmentQuestions,
  idpAssignments,
  idpItemAttempts,
  idpItemOptions,
  idpItemQuestions,
  idpItems,
  idpPool,
  idps,
  jobTransitions,
  jobs,
  profileSkills,
  profiles,
} from "../src/db/schema";
import { hashPassword } from "../src/lib/password";
import { SOLUTION_ASSIGNMENTS } from "./solution-assignments";

type TargetSkill = { competencyId: string; competencyName: string; level: number | null };

/** Первые строки профиля целевой должности: из них собираются пул и задания. */
function targetSkills(jobId: string, limit: number): TargetSkill[] {
  const rows = getSqlite()
    .prepare(
      `SELECT ps.competency_id AS competencyId, c.name AS competencyName, ps.level AS level
       FROM profile_skills ps
       JOIN profiles p ON p.id = ps.profile_id
       JOIN competencies c ON c.id = ps.competency_id
       WHERE p.job_id = ? AND c.type <> 'duty'
       ORDER BY ps.sort_order
       LIMIT ?`,
    )
    .all(jobId, limit) as TargetSkill[];
  if (rows.length < limit) throw new Error(`в профиле ${jobId} меньше ${limit} навыков, seed не загружен?`);
  return rows;
}

/** Отказ до записи: без DB_PATH или с путём в data/ скрипт попал бы в рабочую базу. */
function assertSafeDbPath() {
  const given = process.env.DB_PATH?.trim();
  if (!given) {
    console.error("DB_PATH не задан. upgrade-base.ts не пишет в data/profiles.sqlite.");
    process.exit(1);
  }
  const abs = path.resolve(given);
  const dataDir = path.resolve("data");
  const fromData = path.relative(dataDir, abs);
  if (fromData === "" || (!fromData.startsWith("..") && !path.isAbsolute(fromData))) {
    console.error("DB_PATH указывает в data/. Рабочую базу скрипт не меняет.");
    process.exit(1);
  }
}

type CatalogSeed = {
  jobs: {
    id: string;
    name: string;
    rankOrder: number;
    lane: "executor" | "manager" | "other";
    yearsRequired: number | null;
    professionalStandard: string | null;
  }[];
  transitions: { fromJobId: string; toJobId: string; kind: "linear" | "level_change" }[];
  competencies: {
    id: string;
    name: string;
    description: string | null;
    type: "professional" | "universal" | "duty";
    parentId: string | null;
  }[];
  profiles: {
    jobId: string;
    skills: { competencyId: string; level: number | null; criteria: string | null; sortOrder: number }[];
  }[];
};

/**
 * Добавляет из seed должности, компетенции, профили, строки, переходы и задания направлений, которых ещё нет.
 * Уже существующие строки не переписывает: люди, планы и старые профили остаются.
 */
export function ensureMissingCatalog(stamp: number) {
  const data = JSON.parse(fs.readFileSync(path.join("seed", "data.json"), "utf8")) as CatalogSeed;
  const db = getDb();
  const added = { jobs: 0, competencies: 0, profiles: 0, transitions: 0, assignments: 0 };
  const presentJobs = new Set(db.select({ id: jobs.id }).from(jobs).all().map((row) => row.id));
  for (const job of data.jobs) {
    if (presentJobs.has(job.id)) continue;
    db.insert(jobs).values({ ...job, updatedAt: stamp }).run();
    presentJobs.add(job.id);
    added.jobs += 1;
  }
  const presentCompetencies = new Set(db.select({ id: competencies.id }).from(competencies).all().map((row) => row.id));
  const ordered = [
    ...data.competencies.filter((row) => !row.parentId),
    ...data.competencies.filter((row) => row.parentId),
  ];
  for (const row of ordered) {
    if (presentCompetencies.has(row.id)) continue;
    db.insert(competencies)
      .values({
        id: row.id,
        name: row.name,
        description: row.description,
        type: row.type,
        parentId: row.parentId,
        updatedAt: stamp,
      })
      .run();
    presentCompetencies.add(row.id);
    added.competencies += 1;
  }
  const presentProfiles = new Set(db.select({ jobId: profiles.jobId }).from(profiles).all().map((row) => row.jobId));
  for (const profile of data.profiles) {
    if (presentProfiles.has(profile.jobId) || !presentJobs.has(profile.jobId)) continue;
    const profileId = `profile-${profile.jobId}`;
    db.insert(profiles).values({ id: profileId, jobId: profile.jobId, updatedAt: stamp }).run();
    for (const skill of profile.skills) {
      if (!presentCompetencies.has(skill.competencyId)) continue;
      db.insert(profileSkills)
        .values({
          profileId,
          competencyId: skill.competencyId,
          level: skill.level,
          criteria: skill.criteria,
          sortOrder: skill.sortOrder,
          updatedAt: stamp,
        })
        .run();
    }
    presentProfiles.add(profile.jobId);
    added.profiles += 1;
  }
  const transitionExists = getSqlite().prepare(
    "SELECT 1 AS ok FROM job_transitions WHERE from_job_id = ? AND to_job_id = ?",
  );
  for (const transition of data.transitions) {
    if (transitionExists.get(transition.fromJobId, transition.toJobId)) continue;
    if (!presentJobs.has(transition.fromJobId) || !presentJobs.has(transition.toJobId)) continue;
    db.insert(jobTransitions).values(transition).run();
    added.transitions += 1;
  }
  const presentAssignments = new Set(
    db.select({ id: idpAssignments.id }).from(idpAssignments).all().map((row) => row.id),
  );
  for (const row of SOLUTION_ASSIGNMENTS) {
    if (presentAssignments.has(row.id) || !presentCompetencies.has(row.competencyId)) continue;
    db.insert(idpAssignments)
      .values({ ...row, archived: 0, updatedAt: stamp })
      .run();
    presentAssignments.add(row.id);
    added.assignments += 1;
  }
  return added;
}

/** Должности специализаций, снятые со схемы, пока для них нет отдельной рамки. */
export const RETIRED_SIDE_ROLES = ["consultant", "mentor", "devops", "functional-expert"] as const;

/**
 * Удаляет снятые должности и их переходы, если на них нет сотрудников и планов.
 * Занятую должность не трогает и останавливает обновление.
 */
export function retireSideRoles(): string[] {
  const sqlite = getSqlite();
  const removed: string[] = [];
  for (const id of RETIRED_SIDE_ROLES) {
    const row = sqlite.prepare("SELECT id FROM jobs WHERE id = ?").get(id) as { id: string } | undefined;
    if (!row) continue;
    const people = sqlite.prepare("SELECT login FROM employees WHERE job_id = ?").all(id) as { login: string }[];
    const plans = sqlite
      .prepare("SELECT id FROM idps WHERE source_job_id = ? OR target_job_id = ?")
      .all(id, id) as { id: string }[];
    if (people.length > 0 || plans.length > 0) {
      const who = people.map((person) => person.login).join(", ");
      const which = plans.map((plan) => plan.id).join(", ");
      throw new Error(
        `Должность ${id} не снята: сотрудники [${who}] планы [${which}]. Переведите их на другую должность и повторите обновление.`,
      );
    }
    sqlite.prepare("DELETE FROM job_transitions WHERE from_job_id = ? OR to_job_id = ?").run(id, id);
    sqlite
      .prepare("DELETE FROM profile_skills WHERE profile_id IN (SELECT id FROM profiles WHERE job_id = ?)")
      .run(id);
    sqlite.prepare("DELETE FROM profiles WHERE job_id = ?").run(id);
    sqlite.prepare("DELETE FROM jobs WHERE id = ?").run(id);
    removed.push(id);
  }
  return removed;
}

function main() {
  assertSafeDbPath();
  // migrate() создаёт таблицу предложений. На базе для обновления она остаётся пустой.
  migrate();
  const db = getDb();
  const t = now();
  const password = hashPassword("upgrade-base-password");
  const skills = targetSkills("programmer", 3);

  const catalog = { jobs: 0, competencies: 0, profiles: 0, transitions: 0, assignments: 0 };
  getSqlite()
    .transaction(() => {
      const added = ensureMissingCatalog(t);
      catalog.jobs = added.jobs;
      catalog.competencies = added.competencies;
      catalog.profiles = added.profiles;
      catalog.transitions = added.transitions;
      catalog.assignments = added.assignments;
      db.insert(employees)
        .values([
          { id: "emp-admin", login: "admin", name: "Админ", passwordHash: password, jobId: "team-lead", managerId: null, isAdmin: 1, isActive: 1, sessionVersion: 0, updatedAt: t },
          { id: "emp-manager", login: "manager", name: "Руководитель", passwordHash: password, jobId: "lead", managerId: null, isAdmin: 0, isActive: 1, sessionVersion: 0, updatedAt: t },
          { id: "emp-junior", login: "junior", name: "Младший", passwordHash: password, jobId: "junior", managerId: "emp-manager", isAdmin: 0, isActive: 1, sessionVersion: 0, updatedAt: t },
          { id: "emp-left", login: "left", name: "Уволен", passwordHash: password, jobId: "junior", managerId: "emp-manager", isAdmin: 0, isActive: 0, sessionVersion: 0, updatedAt: t },
        ])
        .run();

      db.insert(idpAssignments)
        .values(
          skills.slice(0, 2).map((s, i) => ({
            id: `asg-${i + 1}`,
            competencyId: s.competencyId,
            name: `Задание ${i + 1}`,
            learnText: "Что изучить",
            verifyText: "Как проверить",
            level: i === 0 ? 1 : null,
            archived: 0,
            updatedAt: t,
          })),
        )
        .run();

      db.insert(idpAssignmentQuestions)
        .values({ id: "q-asg-1", assignmentId: "asg-1", prompt: "Что сделать сначала?", sortOrder: 0 })
        .run();
      db.insert(idpAssignmentOptions)
        .values([
          { id: "opt-asg-1-a", questionId: "q-asg-1", text: "Прочитать", isCorrect: 1, sortOrder: 0 },
          { id: "opt-asg-1-b", questionId: "q-asg-1", text: "Пропустить", isCorrect: 0, sortOrder: 1 },
        ])
        .run();

      db.insert(idps)
        .values([
          { id: "idp-active", employeeId: "emp-junior", sourceJobId: "junior", targetJobId: "programmer", createdById: "emp-manager", periodStart: "2026-01-01", periodEnd: "2026-06-30", status: "active", updatedAt: t },
          { id: "idp-done", employeeId: "emp-junior", sourceJobId: "intern", targetJobId: "junior", createdById: "emp-manager", periodStart: "2025-01-01", periodEnd: "2025-06-30", status: "completed", updatedAt: t },
        ])
        .run();

      db.insert(idpPool)
        .values(skills.map((s) => ({ idpId: "idp-active", competencyId: s.competencyId, competencyName: s.competencyName, requiredLevel: s.level })))
        .run();

      const items = db
        .insert(idpItems)
        .values([
          {
            idpId: "idp-active",
            kind: "assignment",
            assignmentId: "asg-1",
            competencyId: skills[0].competencyId,
            competencyName: skills[0].competencyName,
            requiredLevel: skills[0].level,
            assignmentName: "Задание 1",
            assignmentLevel: 1,
            learnText: "Что изучить",
            verifyText: "Как проверить",
            dueOn: "2026-03-31",
            status: "done",
            acceptedById: "emp-manager",
            acceptedAt: t,
            sortOrder: 0,
          },
          {
            idpId: "idp-active",
            kind: "assignment",
            assignmentId: null,
            competencyId: skills[1].competencyId,
            competencyName: skills[1].competencyName,
            requiredLevel: skills[1].level,
            assignmentName: "Своё задание",
            assignmentLevel: null,
            learnText: "Что изучить",
            verifyText: "Как проверить",
            dueOn: null,
            status: "in_progress",
            acceptedById: null,
            acceptedAt: null,
            sortOrder: 1,
          },
          {
            // Строка по компетенции без задания (ADR 0012): одно текстовое поле, теста нет.
            idpId: "idp-active",
            kind: "competency",
            assignmentId: null,
            competencyId: skills[2].competencyId,
            competencyName: skills[2].competencyName,
            requiredLevel: skills[2].level,
            assignmentName: "Практика на проекте",
            assignmentLevel: null,
            learnText: "",
            verifyText: "",
            dueOn: null,
            status: "not_started",
            acceptedById: null,
            acceptedAt: null,
            sortOrder: 2,
          },
        ])
        .returning({ id: idpItems.id, assignmentId: idpItems.assignmentId })
        .all();
      const withTest = items.find((item) => item.assignmentId === "asg-1");
      if (withTest) {
        db.insert(idpItemQuestions)
          .values({ id: "iq-asg-1", itemId: withTest.id, prompt: "Что сделать сначала?", sortOrder: 0 })
          .run();
        db.insert(idpItemOptions)
          .values([
            { id: "iopt-asg-1-a", questionId: "iq-asg-1", text: "Прочитать", isCorrect: 1, sortOrder: 0 },
            { id: "iopt-asg-1-b", questionId: "iq-asg-1", text: "Пропустить", isCorrect: 0, sortOrder: 1 },
          ])
          .run();
        db.insert(idpItemAttempts)
          .values({ id: "att-asg-1", itemId: withTest.id, passed: 1, createdAt: t })
          .run();
      }

      db.insert(employeeCompetencyMarks)
        .values([
          { employeeId: "emp-junior", competencyId: skills[0].competencyId, status: "has", note: "Уже разбирал", updatedAt: t },
          { employeeId: "emp-junior", competencyId: skills[1].competencyId, status: "in_progress", note: "", updatedAt: t },
        ])
        .run();

      db.insert(competencyLinks)
        .values([
          { competencyId: skills[0].competencyId, kind: "its", title: "Стандарты разработки", url: "https://its.1c.ru/db/v8std", sortOrder: 0, updatedAt: t },
          { competencyId: skills[0].competencyId, kind: "video", title: "Разбор", url: "https://example.org/video", sortOrder: 1, updatedAt: t },
        ])
        .run();

      // Каталог заполняет migrate(); здесь — выдачи, чтобы следующая проверка обновления видела их до и после.
      db.insert(employeeAchievements)
        .values([
          { employeeId: "emp-junior", achievementId: "idp-first-step", source: "auto", ruleKey: "idp.first-accepted-item", sourceRef: "idp-active", grantedAt: t },
          { employeeId: "emp-junior", achievementId: "idp-completed", source: "auto", ruleKey: "idp.completed", sourceRef: "idp-done", grantedAt: t },
        ])
        .run();

      // Ручные подтверждения (ADR 0011): одна действующая, одна отозванная, чтобы проверка видела обе.
      db.insert(employeeCompetencyConfirmations)
        .values([
          { employeeId: "emp-junior", competencyId: skills[0].competencyId, competencyName: skills[0].competencyName, note: "Проект на проде", confirmedAt: t, confirmedById: "emp-manager" },
          { employeeId: "emp-junior", competencyId: skills[1].competencyId, competencyName: skills[1].competencyName, note: "Наставничество", confirmedAt: t, confirmedById: "emp-manager", revokedAt: t, revokedById: "emp-admin", revokeReason: "Подтвердили по ошибке" },
        ])
        .run();
      return true;
    })
    .deferred(null);

  console.log(
    "upgrade base: employees=4 idps=2 idp_assignments=3 idp_pool=3 idp_items=3 employee_competency_marks=2 competency_links=2 idp_assignment_questions=1 idp_item_questions=1 idp_item_attempts=1 achievements=30 employee_achievements=2 employee_competency_confirmations=2 suggestions=0",
  );
  console.log(
    `catalog added jobs=${catalog.jobs} competencies=${catalog.competencies} profiles=${catalog.profiles} transitions=${catalog.transitions} assignments=${catalog.assignments}`,
  );
}

if (process.argv[1]?.includes("upgrade-base")) {
  main();
}
