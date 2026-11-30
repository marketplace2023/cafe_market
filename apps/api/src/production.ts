import { env } from "./env.js"
import { query } from "./db/connection.js"
export async function checkProduction() {
  if (!env.production) return
  if (!env.origin.startsWith("https://"))
    throw new Error("Producción requiere HTTPS.")
  const [demo] = await query(
    "SELECT count(*)::int AS count FROM users WHERE email LIKE '%@cafemarket.local' AND status='activo'"
  )
  if (demo.count)
    throw new Error(
      "No se puede iniciar producción con cuentas de ejemplo activas. Usa una base separada o desactiva explícitamente esas cuentas."
    )
  const [migration] = await query(
    "SELECT name FROM schema_migrations WHERE name=$1",
    [env.netlify ? "004_auth_rate_limits.sql" : "003_farms.sql"]
  )
  if (!migration) throw new Error("Faltan migraciones de CaféMarket")
}
