import { env } from "./env.js"
import { query } from "./db/connection.js"
export async function checkProduction() {
  if (!env.production) return
  const required = ["SMTP_HOST", "SMTP_FROM", "OPERATOR_NAME", "SUPPORT_EMAIL"]
  if (
    required.some((k) => !process.env[k]) ||
    process.env.LEGAL_REVIEWED !== "true" ||
    !env.origin.startsWith("https://")
  )
    throw new Error(
      "Producción requiere HTTPS, correo, operador, soporte y revisión de los documentos de operación."
    )
  const [demo] = await query(
    "SELECT count(*)::int AS count FROM users WHERE email LIKE '%@cafemarket.local' AND status='activo'"
  )
  if (demo.count)
    throw new Error(
      "No se puede iniciar producción con cuentas de ejemplo activas. Usa una base separada o desactiva explícitamente esas cuentas."
    )
  const [migration] = await query(
    "SELECT name FROM schema_migrations WHERE name='002_commerce.sql'"
  )
  if (!migration) throw new Error("Falta aplicar la migración de comercio")
}
