import { notFound, redirect } from "next/navigation";
import { ActionForm } from "@/components/ActionForm";
import { ExpandAll } from "@/components/ExpandAll";
import { PrintStamp } from "@/components/PrintStamp";
import { JobAdminPanel, JobFacts, NextJobs } from "@/components/JobOverview";
import { deleteSkillAction, upsertSkillAction } from "@/app/actions";
import { CompetencyLinks } from "@/components/CompetencyLinks";
import { getSessionEmployee } from "@/lib/auth";
import { Fragment } from "react";
import {
  clusterSkillRows,
  getJob,
  groupedProfile,
  listActiveIdpAssignmentsFor,
  listCompetencyLinks,
  unusedCompetencies,
  type CompetencyLink,
  type ProfileSkillRow,
} from "@/lib/queries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const SOLUTION_JOBS = new Set(["se-intern", "se-junior", "se-engineer", "se-senior", "se-lead"]);
const PROGRAMMER_JOBS = new Set(["intern", "junior", "programmer", "senior", "lead"]);

const VECTOR_GROUPS = [
  { id: "group-engineering-1c", title: "Инженерия 1С" },
  { id: "group-system-analysis", title: "Системный анализ" },
  { id: "group-business-analysis", title: "Бизнес-анализ" },
] as const;

const LEVELS = [
  { value: "1", label: "1 · базовый" },
  { value: "2", label: "2 · уверенный" },
  { value: "3", label: "3 · эксперт" },
];

function levelLabel(level: number | null) {
  if (level === 1) return "базовый";
  if (level === 2) return "уверенный";
  if (level === 3) return "эксперт";
  return "—";
}

function skillCountLabel(n: number) {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return `${n} навык`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${n} навыка`;
  return `${n} навыков`;
}

function SkillCard({
  row,
  admin,
  jobId,
  links,
}: {
  row: ProfileSkillRow;
  admin: boolean;
  jobId: string;
  links: Map<string, CompetencyLink[]>;
}) {
  return (
    <>
    <details className="skill-card">
      <summary className="skill-summary">
        <span className="skill-summary-body">
          <span className="skill-name">{row.competency.name}</span>
          {row.competency.type !== "duty" && row.skill.level != null ? (
            <span className="skill-level">
              Уровень {row.skill.level}: {levelLabel(row.skill.level)}
            </span>
          ) : null}
        </span>
      </summary>
      {admin ? (
        <ActionForm action={upsertSkillAction} className="mt-2 space-y-2">
          <input type="hidden" name="jobId" value={jobId} />
          <input type="hidden" name="competencyId" value={row.competency.id} />
          {row.competency.type !== "duty" ? (
            <select name="level" defaultValue={row.skill.level == null ? "" : String(row.skill.level)} className="field">
              <option value="">уровень не задан</option>
              {LEVELS.map((l) => (
                <option key={l.value} value={l.value}>
                  {l.label}
                </option>
              ))}
            </select>
          ) : (
            <p className="muted">Входит в профиль</p>
          )}
          <textarea name="criteria" defaultValue={row.skill.criteria ?? ""} rows={3} className="field" />
          <button className="btn-primary" type="submit">
            Сохранить
          </button>
        </ActionForm>
      ) : row.skill.criteria ? (
        <p className="skill-criteria print-hide">{row.skill.criteria}</p>
      ) : null}
      <CompetencyLinks links={links.get(row.competency.id) ?? []} />
      {admin ? (
        <ActionForm action={deleteSkillAction} className="mt-2">
          <input type="hidden" name="jobId" value={jobId} />
          <input type="hidden" name="skillId" value={row.skill.id} />
          <button className="btn-danger" type="submit">
            Убрать строку
          </button>
        </ActionForm>
      ) : null}
    </details>
    {row.skill.criteria ? <p className="skill-criteria print-only">{row.skill.criteria}</p> : null}
    </>
  );
}

function Section({
  title,
  className,
  rows,
  admin,
  jobId,
  type,
  unused,
  links,
}: {
  title: string;
  className: string;
  rows: ProfileSkillRow[];
  admin: boolean;
  jobId: string;
  type: string;
  unused: ReturnType<typeof unusedCompetencies>;
  links: Map<string, CompetencyLink[]>;
}) {
  const clusters = clusterSkillRows(rows);
  return (
    <section className={`panel panel-pad ${className}`}>
      <h2 className="section-title">{title}</h2>
      <div className="space-y-3">
        {clusters.map((cluster) =>
          cluster.title ? (
            <details key={cluster.key} className="skill-card">
              <summary className="skill-summary">
                <span className="skill-summary-body">
                  <span className="skill-name">{cluster.title}</span>
                  <span className="skill-level">{skillCountLabel(cluster.rows.length)}</span>
                </span>
              </summary>
              <div className="skill-group-body">
                {cluster.rows.map((row) => (
                  <SkillCard key={row.skill.id} row={row} admin={admin} jobId={jobId} links={links} />
                ))}
              </div>
            </details>
          ) : (
            <Fragment key={cluster.key}>
              {cluster.rows.map((row) => (
                <SkillCard key={row.skill.id} row={row} admin={admin} jobId={jobId} links={links} />
              ))}
            </Fragment>
          ),
        )}
      </div>
      {admin && unused.length > 0 ? (
        <ActionForm action={upsertSkillAction} className="mt-4 space-y-2">
          <input type="hidden" name="jobId" value={jobId} />
          {type === "duty" ? <input type="hidden" name="level" value="" /> : null}
          <select name="competencyId" className="field">
            {unused.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          {type !== "duty" ? (
            <select name="level" defaultValue="" className="field">
              <option value="">уровень не задан</option>
              {LEVELS.map((l) => (
                <option key={l.value} value={l.value}>
                  {l.label}
                </option>
              ))}
            </select>
          ) : null}
          <textarea name="criteria" placeholder="Ожидание на грейде" className="field" rows={2} />
          <button className="btn" type="submit">
            Добавить
          </button>
        </ActionForm>
      ) : null}
    </section>
  );
}

function BusinessBasics({ rows }: { rows: ProfileSkillRow[] }) {
  const skills = rows.filter((row) => row.competency.parentId === "group-business-analysis");
  if (!skills.length) return null;
  const assignments = listActiveIdpAssignmentsFor(skills.map((row) => row.competency.id));
  return (
    <section className="panel panel-pad space-y-4">
      <h2 className="section-title">Бизнес-архитектура</h2>
      {skills.map(({ competency, skill }) => {
        const tasks = assignments.filter(
          (task) => task.competencyId === competency.id && task.level != null && task.level <= (skill.level ?? 0),
        );
        return (
          <div key={competency.id} className="space-y-2">
            <h3 className="font-medium">{competency.name}</h3>
            {skill.criteria && <p>{skill.criteria}</p>}
            {tasks.length > 0 && (
              <ul className="space-y-2">
                {tasks.map((task) => (
                  <li key={task.id}>
                    <p className="font-medium">{task.name}</p>
                    <p className="muted">Уровень {task.level} · {task.verifyText}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        );
      })}
    </section>
  );
}

function VectorDirections({ rows }: { rows: ProfileSkillRow[] }) {
  const ids = rows
    .filter((row) => VECTOR_GROUPS.some((group) => group.id === row.competency.parentId))
    .map((row) => row.competency.id);
  const assignments = listActiveIdpAssignmentsFor(ids);
  return (
    <section className="panel panel-pad space-y-4">
      <h2 className="section-title">Направления</h2>
      {VECTOR_GROUPS.map((group) => {
        const skills = rows.filter((row) => row.competency.parentId === group.id);
        const bars = new Map(skills.map((row) => [row.competency.id, row.skill.level ?? 0]));
        const tasks = assignments.filter((row) => {
          const bar = bars.get(row.competencyId);
          return bar != null && row.level != null && row.level <= bar;
        });
        return (
          <div key={group.id} data-vector={group.title} className="space-y-2">
            <h3 className="font-medium">{group.title}</h3>
            {skills.map((row) => (
              <p key={row.competency.id}>
                <span className="skill-name">{row.competency.name}</span>
                {row.skill.level != null ? (
                  <span className="skill-level">
                    {" "}
                    Уровень {row.skill.level}: {levelLabel(row.skill.level)}
                  </span>
                ) : null}
              </p>
            ))}
            {tasks.length === 0 ? (
              <p className="muted">В каталоге нет заданий этого направления на текущую планку.</p>
            ) : (
              <ul className="space-y-2">
                {tasks.map((task) => (
                  <li key={task.id}>
                    <p className="font-medium">{task.name}</p>
                    <p>{task.verifyText}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        );
      })}
    </section>
  );
}

export default async function ProfilePage({ params }: { params: Promise<{ jobId: string }> }) {
  const { jobId } = await params;
  const job = getJob(jobId);
  if (!job) notFound();
  const grouped = groupedProfile(jobId);
  if (!grouped) {
    redirect(`/jobs/${jobId}`);
  }
  const viewer = await getSessionEmployee();
  const admin = Boolean(viewer?.isAdmin);
  // Материалы внутренние: гостю каталога не показываются, пока это не согласовано с ИБ.
  const links = viewer ? listCompetencyLinks() : new Map<string, CompetencyLink[]>();
  const unusedTech = unusedCompetencies(grouped.profile.id, "professional");
  const unusedSoft = unusedCompetencies(grouped.profile.id, "universal");
  const unusedDuty = unusedCompetencies(grouped.profile.id, "duty");

  return (
    <article className="space-y-6">
      <div className="page-kicker">
        <span className="pulse-dot" />
        <h1 className="page-title">{job.name}</h1>
      </div>
      <PrintStamp />
      <JobFacts job={job} />
      <NextJobs jobId={jobId} admin={admin} />
      <ExpandAll className="grid gap-4 md:grid-cols-3">
        <Section
          title="Технические навыки"
          className="lane-tech"
          rows={grouped.technical}
          admin={admin}
          jobId={jobId}
          type="professional"
          unused={unusedTech}
          links={links}
        />
        <Section
          title="Личные навыки"
          className="lane-soft"
          rows={grouped.personal}
          admin={admin}
          jobId={jobId}
          type="universal"
          unused={unusedSoft}
          links={links}
        />
        <Section
          title="Функциональные обязанности"
          className="lane-duty"
          rows={grouped.duties}
          admin={admin}
          jobId={jobId}
          type="duty"
          unused={unusedDuty}
          links={links}
        />
      </ExpandAll>
      {PROGRAMMER_JOBS.has(jobId) ? <BusinessBasics rows={grouped.technical} /> : null}
      {SOLUTION_JOBS.has(jobId) ? <VectorDirections rows={grouped.technical} /> : null}
      {admin ? <JobAdminPanel job={job} /> : null}
    </article>
  );
}
