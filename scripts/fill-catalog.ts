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
import { ensureMissingCatalog } from "./upgrade-base";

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
    .transaction(() => ensureMissingCatalog(now()))
    .immediate(null) as ReturnType<typeof ensureMissingCatalog>;
  console.log(
    `catalog added jobs=${added.jobs} competencies=${added.competencies} profiles=${added.profiles} transitions=${added.transitions} assignments=${added.assignments}`,
  );
  resetDbConnection();
}

main();
