/**
 * Два прохода добавочного каталога на одной базе.
 * Сначала seed этой ветки, затем из базы убираются новые должности ветки,
 * чтобы первый проход снова их вставил, а второй не добавил ничего.
 * Сотрудник, план и профиль программиста должны остаться прежними.
 */
import { spawnSync } from "node:child_process";
import os from "node:os";
import path from "node:path";
import { getSqlite, now, resetDbConnection } from "../src/db";
import { removeDatabase } from "./lib/sqlite-tools";
import { SOLUTION_ASSIGNMENTS } from "./solution-assignments";
import { ensureMissingCatalog, retireSideRoles } from "./upgrade-base";

const PROFILE_SIZES = { "se-intern": 23, "se-junior": 33, "se-engineer": 52, "se-senior": 59, "se-lead": 66 };
const NEW_JOBS = Object.keys(PROFILE_SIZES);
const NEW_COMPETENCIES = [
  "comp-inzhenernaya-samostoyatelnost-1s",
  "comp-sistemnyi-analiz-resheniya",
  "group-engineering-1c",
  "group-system-analysis",
];
const NEW_ASSIGNMENTS = SOLUTION_ASSIGNMENTS.map((row) => row.id);

function placeholders(ids: string[]) {
  return ids.map(() => "?").join(", ");
}

function fingerprint() {
  const sqlite = getSqlite();
  const programmer = sqlite
    .prepare(
      `SELECT ps.competency_id AS competencyId, ps.level AS level, ps.criteria AS criteria, ps.sort_order AS sortOrder
       FROM profile_skills ps
       JOIN profiles p ON p.id = ps.profile_id
       WHERE p.job_id = 'programmer'
       ORDER BY ps.sort_order, ps.competency_id`,
    )
    .all();
  const employee = sqlite.prepare("SELECT id, login, name, job_id AS jobId FROM employees WHERE id = 'emp-keep'").get();
  const plan = sqlite
    .prepare(
      "SELECT id, employee_id AS employeeId, source_job_id AS sourceJobId, target_job_id AS targetJobId, status FROM idps WHERE id = 'idp-keep'",
    )
    .get();
  const keptJobs = sqlite
    .prepare(`SELECT id, name, rank_order AS rankOrder, lane FROM jobs WHERE id NOT IN (${placeholders(NEW_JOBS)}) ORDER BY id`)
    .all(...NEW_JOBS);
  return JSON.stringify({ programmer, employee, plan, keptJobs });
}

function stripNewCatalog() {
  const sqlite = getSqlite();
  const jobs = placeholders(NEW_JOBS);
  // Сохраняем общие с программистами навыки, включая бизнес-анализ.
  const branchSkills = sqlite
    .prepare("SELECT id FROM competencies WHERE id GLOB 'comp-se-*' AND (type = 'duty' OR id = 'comp-se-data')")
    .all() as { id: string }[];
  const ids = [...NEW_COMPETENCIES, ...branchSkills.map((row) => row.id)];
  const competencies = placeholders(ids);
  const assignments = placeholders(NEW_ASSIGNMENTS);
  sqlite
    .prepare(`DELETE FROM idp_assignments WHERE id IN (${assignments})`)
    .run(...NEW_ASSIGNMENTS);
  sqlite
    .prepare(`DELETE FROM competency_links WHERE competency_id IN (${competencies})`)
    .run(...ids);
  sqlite
    .prepare(`DELETE FROM profile_skills WHERE competency_id IN (${competencies})`)
    .run(...ids);
  sqlite
    .prepare(
      `DELETE FROM profile_skills WHERE profile_id IN (SELECT id FROM profiles WHERE job_id IN (${jobs}))`,
    )
    .run(...NEW_JOBS);
  sqlite
    .prepare(`DELETE FROM profiles WHERE job_id IN (${jobs})`)
    .run(...NEW_JOBS);
  sqlite
    .prepare(`DELETE FROM job_transitions WHERE from_job_id IN (${jobs}) OR to_job_id IN (${jobs})`)
    .run(...NEW_JOBS, ...NEW_JOBS);
  sqlite
    .prepare(`DELETE FROM competencies WHERE id IN (${competencies}) AND parent_id IS NOT NULL`)
    .run(...ids);
  sqlite
    .prepare(`DELETE FROM competencies WHERE id IN (${competencies})`)
    .run(...ids);
  sqlite.prepare(`DELETE FROM jobs WHERE id IN (${jobs})`).run(...NEW_JOBS);
}

function main() {
  const file = path.join(os.tmpdir(), `check-fill-catalog-${process.pid}-${Date.now()}.sqlite`);
  const errors: string[] = [];
  try {
    const seeded = spawnSync("npm", ["run", "db:seed"], {
      cwd: process.cwd(),
      env: { ...process.env, DB_PATH: file },
      shell: process.platform === "win32",
      encoding: "utf8",
    });
    if (seeded.status !== 0) {
      throw new Error(seeded.stderr || seeded.stdout || "db:seed failed");
    }
    process.env.DB_PATH = file;
    resetDbConnection();
    const sqlite = getSqlite();
    sqlite
      .prepare(
        `INSERT INTO employees (id, login, name, password_hash, job_id, manager_id, is_admin, is_active, session_version, updated_at)
         VALUES ('emp-keep', 'keep', 'Keep', 'not-a-password', 'programmer', NULL, 0, 1, 0, 1)`,
      )
      .run();
    sqlite
      .prepare(
        `INSERT INTO idps (id, employee_id, source_job_id, target_job_id, created_by_id, period_start, period_end, status, updated_at)
         VALUES ('idp-keep', 'emp-keep', 'programmer', 'senior', 'emp-keep', '2026-01-01', '2026-06-01', 'active', 1)`,
      )
      .run();
    const examRows = sqlite.prepare(
      `SELECT id, competency_id, name, learn_text, verify_text, level, archived
       FROM idp_assignments WHERE id LIKE 'asg-cert-%' ORDER BY id`,
    );
    const seededExams = examRows.all();
    if (seededExams.length !== 133) errors.push("в seed ожидается 133 экзамена");
    const unreachable = sqlite.prepare(
      `SELECT a.id FROM idp_assignments a WHERE a.id LIKE 'asg-cert-%' AND NOT EXISTS (
        SELECT 1 FROM profile_skills s WHERE s.competency_id = a.competency_id AND s.level >= a.level
      )`,
    ).all();
    if (unreachable.length) errors.push(`вне уровней профилей: ${JSON.stringify(unreachable)}`);
    stripNewCatalog();
    const before = fingerprint();
    const first = ensureMissingCatalog(now());
    const expected = { jobs: 5, competencies: 39, profiles: 5, transitions: 11, assignments: 148 };
    for (const key of Object.keys(expected) as (keyof typeof expected)[]) {
      if (first[key] !== expected[key]) errors.push(`первый проход ${key}: ${first[key]}, ожидалось ${expected[key]}`);
    }
    const profileSize = sqlite.prepare(
      `SELECT COUNT(*) AS n FROM profile_skills s JOIN profiles p ON p.id = s.profile_id WHERE p.job_id = ?`,
    );
    for (const [jobId, size] of Object.entries(PROFILE_SIZES)) {
      const row = profileSize.get(jobId) as { n: number };
      if (row.n !== size) errors.push(`профиль ${jobId}: ${row.n} строк, ожидалось ${size}`);
    }
    if (JSON.stringify(examRows.all()) !== JSON.stringify(seededExams)) {
      errors.push("задания экзаменов в seed и после обновления различаются");
    }
    const examId = "asg-cert-prof-platform";
    sqlite.prepare("UPDATE idp_assignments SET name = ?, archived = 1 WHERE id = ?").run("Своё название", examId);
    const second = ensureMissingCatalog(now());
    if (!sqlite.prepare("SELECT 1 FROM idp_assignments WHERE id = ? AND name = ? AND archived = 1").get(examId, "Своё название")) {
      errors.push("повторный проход потерял правки экзамена");
    }
    for (const key of Object.keys(expected) as (keyof typeof expected)[]) {
      if (second[key] !== 0) errors.push(`повторный проход ${key}: ${second[key]}, ожидалось 0`);
    }
    if (fingerprint() !== before) errors.push("сотрудник, план или прежний профиль изменились");
    for (const id of NEW_JOBS) {
      const row = sqlite.prepare("SELECT COUNT(*) AS n FROM jobs WHERE id = ?").get(id) as { n: number };
      if (row.n !== 1) errors.push(`должность ${id}: ${row.n}`);
    }
    for (const id of NEW_ASSIGNMENTS) {
      const row = sqlite.prepare("SELECT COUNT(*) AS n FROM idp_assignments WHERE id = ?").get(id) as { n: number };
      if (row.n !== 1) errors.push(`задание ${id}: ${row.n}`);
    }
    sqlite
      .prepare(
        `INSERT INTO jobs (id, name, rank_order, lane, years_required, professional_standard, updated_at)
         VALUES ('consultant', 'Программист-консультант', 45, 'executor', NULL, NULL, 1),
                ('mentor', 'Наставник', 55, 'executor', NULL, NULL, 1),
                ('devops', 'DevOps инженер', 55, 'executor', NULL, NULL, 1),
                ('functional-expert', 'Функциональный эксперт', 55, 'executor', NULL, NULL, 1)`,
      )
      .run();
    sqlite
      .prepare(
        `INSERT INTO job_transitions (from_job_id, to_job_id, kind) VALUES ('lead', 'mentor', 'linear')`,
      )
      .run();
    const retired = retireSideRoles();
    if (retired.length !== 4) errors.push(`снято должностей ${retired.length}, ожидалось 4`);
    const left = sqlite
      .prepare(
        "SELECT COUNT(*) AS n FROM jobs WHERE id IN ('consultant', 'mentor', 'devops', 'functional-expert')",
      )
      .get() as { n: number };
    if (left.n !== 0) errors.push(`снятые должности остались: ${left.n}`);
    const edge = sqlite
      .prepare("SELECT COUNT(*) AS n FROM job_transitions WHERE to_job_id = 'mentor'")
      .get() as { n: number };
    if (edge.n !== 0) errors.push("переход на снятую должность остался");
    sqlite
      .prepare(
        `INSERT INTO jobs (id, name, rank_order, lane, years_required, professional_standard, updated_at)
         VALUES ('consultant', 'Программист-консультант', 45, 'executor', NULL, NULL, 1)`,
      )
      .run();
    sqlite
      .prepare(
        `INSERT INTO employees (id, login, name, password_hash, job_id, manager_id, is_admin, is_active, session_version, updated_at)
         VALUES ('emp-side', 'side', 'Side', 'not-a-password', 'consultant', NULL, 0, 1, 0, 1)`,
      )
      .run();
    try {
      retireSideRoles();
      errors.push("занятая должность снята");
    } catch {
      const kept = sqlite.prepare("SELECT COUNT(*) AS n FROM jobs WHERE id = 'consultant'").get() as { n: number };
      if (kept.n !== 1) errors.push("отказ снятия удалил занятую должность");
    }
    console.log(
      `fill ok jobs=${first.jobs} competencies=${first.competencies} profiles=${first.profiles} transitions=${first.transitions} assignments=${first.assignments} repeat=0`,
    );
  } catch (error) {
    errors.push(error instanceof Error ? error.message : String(error));
  } finally {
    resetDbConnection();
    removeDatabase(file);
  }
  if (errors.length > 0) {
    console.error(`fill-catalog: ${errors.length} нарушений`);
    for (const error of errors) console.error(`- ${error}`);
    process.exit(1);
  }
}

main();
