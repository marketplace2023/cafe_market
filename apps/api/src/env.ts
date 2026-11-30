import { fileURLToPath } from "node:url"
import { resolve, dirname } from "node:path"
// The same location works from src/env.ts and dist/index.js.
export const apiRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..")
const netlify = process.env.CAFEMARKET_RUNTIME === "netlify"
const netlifyDev = netlify && process.env.NETLIFY_DEV === "true"
const databaseUrl = process.env.DATABASE_URL || process.env.NETLIFY_DB_URL
if (!databaseUrl)
  throw new Error(
    "Falta DATABASE_URL. Ejecuta npm run setup:local o configura .env."
  )
export const env = {
  databaseUrl,
  port: Number(process.env.PORT || 4001),
  netlify,
  netlifyDev,
  production: netlify ? !netlifyDev : process.env.NODE_ENV === "production",
  origin:
    process.env.APP_ORIGIN ||
    (netlify && !netlifyDev ? process.env.URL : undefined) ||
    (netlifyDev ? "http://localhost:8888" : "http://localhost:5173"),
  uploadLimitMiB: netlify ? 4 : 5,
  uploads: resolve(process.env.UPLOADS_DIR || resolve(apiRoot, "uploads")),
}
