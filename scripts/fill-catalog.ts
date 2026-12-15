/**
 * Добавляет в уже существующую базу должности, компетенции, профили, переходы
 * и задания направлений, которых ещё нет в seed. Сотрудников не создаёт,
 * существующие строки не переписывает.
 *
 *   npm run db:fill-catalog -- <файл базы>
 */
import fs from "node:fs";
import path from "node:path";
import { getSqlite, now, resetDbConnection } from "../src/db";
import { migrate } from "../src/db/migrate";
import { ensureMissingCatalog, retireSideRoles } from "./upgrade-base";

function main() {
  const file = process.argv[2];
  if (!file) {
    console.error("usage: npm run db:fill-catalog -- <файл базы>");
    process.exit(1);
  }
  const abs = path.resolve(file);
  if (!fs.existsSync(abs)) {
    console.error(`Нет файла базы: ${abs}`);
    process.exit(1);
  }
  process.env.DB_PATH = abs;
  resetDbConnection();
  migrate();
  const added = getSqlite()
    .transaction(() => {
      const inserted = ensureMissingCatalog(now());
      const retired = retireSideRoles();
      return { inserted, retired };
    })
    .immediate(null) as { inserted: ReturnType<typeof ensureMissingCatalog>; retired: string[] };
  console.log(
    `catalog added jobs=${added.inserted.jobs} competencies=${added.inserted.competencies} profiles=${added.inserted.profiles} transitions=${added.inserted.transitions} assignments=${added.inserted.assignments} retired=${added.retired.join(",") || "0"}`,
  );
  resetDbConnection();
}

main();
