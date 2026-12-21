import { businessProfileSkills, compareJobs, getJob, groupedProfile, jobsWithProfiles } from "@/lib/queries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const SECTIONS = [
  { key: "technical", title: "Технические навыки" },
  { key: "personal", title: "Личные навыки" },
  { key: "duties", title: "Функциональные обязанности" },
] as const;

function changeLabel(change: string) {
  if (change === "added") return "появилось";
  if (change === "removed") return "пропало";
  if (change === "level") return "изменился уровень";
  if (change === "criteria") return "изменилось ожидание";
  return "без изменений";
}

function formatPresence(type: string, present: boolean, level: number | null) {
  if (!present) return "—";
  if (type === "duty") return "есть";
  if (level == null) return "уровень не задан";
  return `ур. ${level}`;
}

export default async function ComparePage({
  searchParams,
}: {
  searchParams: Promise<{ a?: string; b?: string }>;
}) {
  const jobs = jobsWithProfiles();
  const sp = await searchParams;
  const a = sp.a ?? jobs[0]?.id ?? "";
  const b = sp.b ?? jobs[1]?.id ?? "";
  const result = a && b ? compareJobs(a, b) : null;
  const aJob = a ? getJob(a) : null;
  const bJob = b ? getJob(b) : null;
  const otherJob = a === "architect" ? b : b === "architect" ? a : null;
  const showTransition = (otherJob === "lead" || otherJob === "se-lead") &&
    businessProfileSkills(groupedProfile("architect")?.technical ?? []).some(({ tasks }) =>
      tasks.some((task) => task.id === "asg-architect-transition"),
    );

  return (
    <div className="space-y-6">
      <div className="page-kicker">
        <span className="pulse-dot" />
        <h1 className="page-title">Сравнение профилей</h1>
      </div>
      <form className="panel panel-pad flex flex-wrap items-end gap-4" method="get">
        <label className="lbl">
          Первая должность
          <select name="a" defaultValue={a} className="field">
            {jobs.map((j) => (
              <option key={j.id} value={j.id}>
                {j.name}
              </option>
            ))}
          </select>
        </label>
        <label className="lbl">
          Вторая должность
          <select name="b" defaultValue={b} className="field">
            {jobs.map((j) => (
              <option key={j.id} value={j.id}>
                {j.name}
              </option>
            ))}
          </select>
        </label>
        <button className="btn-primary" type="submit">
          Сравнить
        </button>
      </form>
      {result && "error" in result ? (
        <p className="muted">Сравнивать можно только должности с заполненным профилем.</p>
      ) : result ? (
        <div className="panel panel-pad overflow-x-auto">
          {showTransition && (
            <a href="/jobs/architect/profile#transition-plan">Задание на план перехода</a>
          )}
          <table className="compare-table">
            <thead>
              <tr>
                <th>Компетенция</th>
                <th>{aJob?.name}</th>
                <th>{bJob?.name}</th>
                <th>Изменение</th>
              </tr>
            </thead>
            {SECTIONS.map((section) => {
              const lines = result.lines.filter((line) => line.section === section.key);
              return (
                <tbody key={section.key}>
                  <tr className={`compare-group compare-group--${section.key}`}>
                    <th colSpan={4} scope="rowgroup">
                      {section.title}
                    </th>
                  </tr>
                  {lines.map((line) => (
                    <tr key={line.id} data-change={line.change}>
                      <td>{line.name}</td>
                      <td>
                        {formatPresence(line.type, line.presentA, line.levelA)}
                        {line.change === "criteria" && line.criteriaA ? (
                          <div className="mt-1 muted caption">{line.criteriaA}</div>
                        ) : null}
                      </td>
                      <td>
                        {formatPresence(line.type, line.presentB, line.levelB)}
                        {line.change === "criteria" && line.criteriaB ? (
                          <div className="mt-1 muted caption">{line.criteriaB}</div>
                        ) : null}
                      </td>
                      <td>{changeLabel(line.change)}</td>
                    </tr>
                  ))}
                  {lines.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="muted">
                        Отличий нет
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              );
            })}
          </table>
        </div>
      ) : (
        <p className="muted">Нет профилей для сравнения.</p>
      )}
      <p>
        <a href="/" className="link-accent">
          На граф
        </a>
      </p>
    </div>
  );
}
