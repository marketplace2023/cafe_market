import { config } from "dotenv"
import { fileURLToPath } from "node:url"
import { resolve, dirname } from "node:path"
// The same location works from src/env.ts and dist/index.js.
export const apiRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..")
config({ path: resolve(apiRoot, "../../.env"), quiet: true })
if (!process.env.DATABASE_URL)
  throw new Error(
    "Falta DATABASE_URL. Ejecuta npm run setup:local o configura .env."
  )
export const env = {
  databaseUrl: process.env.DATABASE_URL,
  port: Number(process.env.PORT || 4001),
  production: process.env.NODE_ENV === "production",
  origin: process.env.APP_ORIGIN || "http://localhost:5173",
  uploads: resolve(process.env.UPLOADS_DIR || resolve(apiRoot, "uploads")),
}
