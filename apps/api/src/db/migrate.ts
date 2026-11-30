import { readFile, readdir } from "node:fs/promises"
import { resolve } from "node:path"
import { apiRoot } from "../env.js"
import { pool, transaction } from "./connection.js"
export async function migrate() {
  await transaction(async (client) => {
    await client.query("SELECT pg_advisory_xact_lock(7426139)")
    await client.query(
      "CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())"
    )
    const files = (await readdir(resolve(apiRoot, "migrations")))
      .filter((f) => f.endsWith(".sql"))
      .sort()
    for (const file of files) {
      const existing = await client.query(
        "SELECT name FROM schema_migrations WHERE name=$1",
        [file]
      )
      if (existing.rowCount) continue
      await client.query(
        await readFile(resolve(apiRoot, "migrations", file), "utf8")
      )
      await client.query("INSERT INTO schema_migrations(name) VALUES($1)", [
        file,
      ])
      console.log("Migración aplicada:", file)
    }
  })
}
if (process.argv[1]?.replaceAll("\\", "/").endsWith("/db/migrate.ts")) {
  await migrate()
  await pool.end()
}
