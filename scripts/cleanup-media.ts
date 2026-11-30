import { readFile, readdir, unlink } from "node:fs/promises"
import { resolve } from "node:path"
import { pool, query } from "../apps/api/src/db/connection.js"
import { env } from "../apps/api/src/env.js"
import { inMaintenance } from "../apps/api/src/maintenance.js"
if (!inMaintenance())
  throw new Error(
    "La limpieza requiere mantenimiento para evitar nuevas referencias durante la operación."
  )
const rows = await query(
  "SELECT m.path FROM media m WHERE m.created_at<now()-interval '7 days' AND NOT EXISTS(SELECT 1 FROM listings l WHERE l.images ? m.path)"
)
for (const row of rows) {
  const name = row.path.replace("/uploads/", "")
  if (!/^[a-f0-9-]+\.(jpg|png|webp)$/.test(name)) continue
  if (process.argv.includes("--apply")) {
    await unlink(resolve(env.uploads, name)).catch((e) => {
      if (e.code !== "ENOENT") throw e
    })
    await query("DELETE FROM media WHERE path=$1", [row.path])
  }
}
console.log(
  JSON.stringify({
    candidates: rows.length,
    applied: process.argv.includes("--apply"),
  })
)
if (process.argv.includes("--apply"))
  await query("DELETE FROM quotas WHERE bucket<now()-interval '30 days'")
if (process.argv.includes("--apply"))
  await query(
    "DELETE FROM account_tokens WHERE expires_at<now()-interval '7 days'"
  )
await pool.end()
