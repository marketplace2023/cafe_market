import { randomUUID } from "node:crypto"
import { registerSchema } from "@workspace/shared"
import { hashPassword } from "./auth.js"
import { query, pool } from "./db/connection.js"
const d = registerSchema.parse({
  policyAccepted: true,
  name: process.env.ADMIN_NAME || "Administración",
  email: process.env.ADMIN_EMAIL,
  password: process.env.ADMIN_PASSWORD,
})
await query(
  "INSERT INTO users(id,name,email,password_hash,role) VALUES($1,$2,$3,$4,'admin')",
  [randomUUID(), d.name, d.email, await hashPassword(d.password)]
)
console.log("Cuenta administradora creada.")
await pool.end()
