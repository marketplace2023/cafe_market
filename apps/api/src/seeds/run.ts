import { randomUUID } from "node:crypto"
import { listings, requests } from "./fixtures.js"
import { hashPassword } from "../auth.js"
import { pool, transaction } from "../db/connection.js"
import { env } from "../env.js"
if (env.production)
  throw new Error("El seed de ejemplo no se permite en producción")
const password = "CafeLocal2026!"
const hashed = await hashPassword(password)
await transaction(async (tx) => {
  for (const [email, name, role] of [
    ["admin@cafemarket.local", "Administración local", "admin"],
    ["productor@cafemarket.local", "Productor de ejemplo", "productor"],
    ["comprador@cafemarket.local", "Comprador de ejemplo", "comprador"],
  ]) {
    await tx.query(
      "INSERT INTO users(id,name,email,password_hash,role) VALUES($1,$2,$3,$4,$5) ON CONFLICT(email) DO NOTHING",
      [randomUUID(), name, email, hashed, role]
    )
  }
  const {
    rows: [owner],
  } = await tx.query(
    "SELECT id FROM users WHERE email='productor@cafemarket.local'"
  )
  for (const [index, l] of listings.entries()) {
    const slug =
      "ejemplo-" +
      l.id +
      "-" +
      l.title
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/-$/, "")
    await tx.query(
      `INSERT INTO listings(id,slug,owner_id,title,category,location,price,unit,image,images,description,tags,specs,phone,status,approved_at,is_demo,created_at) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,'','activo',now(),true,now()-make_interval(secs=>$14)) ON CONFLICT(slug) DO UPDATE SET created_at=EXCLUDED.created_at WHERE listings.is_demo`,
      [
        randomUUID(),
        slug,
        owner.id,
        l.title,
        l.category,
        l.location,
        l.price,
        l.unit,
        l.image,
        JSON.stringify([l.image]),
        l.description,
        JSON.stringify(l.tags),
        JSON.stringify(l.specs),
        index,
      ]
    )
  }
  for (const r of requests) {
    const { rows } = await tx.query(
      "SELECT id FROM requests WHERE is_demo=true AND title=$1",
      [r.title]
    )
    if (!rows.length)
      await tx.query(
        "INSERT INTO requests(id,owner_id,title,location,quantity,budget,description,is_demo) VALUES($1,$2,$3,$4,$5,$6,$7,true)",
        [
          randomUUID(),
          owner.id,
          r.title,
          r.location,
          r.quantity,
          r.budget,
          r.description,
        ]
      )
  }
})
console.log(
  "Datos de ejemplo guardados en PostgreSQL. Cuentas locales documentadas en README."
)
await pool.end()
