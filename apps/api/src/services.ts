import { randomUUID, randomBytes } from "node:crypto"
import nodemailer from "nodemailer"
import { pool, transaction } from "./db/connection.js"
import { env } from "./env.js"
import { digest } from "./auth.js"
import type pg from "pg"
export async function notify(
  userId: string,
  title: string,
  body: string,
  link = "/mi-espacio",
  db: pg.Pool | pg.PoolClient = pool
) {
  await db.query(
    "INSERT INTO notifications(id,user_id,title,body,link) VALUES($1,$2,$3,$4,$5)",
    [randomUUID(), userId, title, body, link]
  )
  await db.query(
    "INSERT INTO mail_outbox(id,user_id,subject,body) VALUES($1,$2,$3,$4)",
    [randomUUID(), userId, title, body + "\n" + env.origin + link]
  )
}
export async function quota(userId: string, action: string, max: number) {
  const {
    rows: [r],
  } = await pool.query(
    "INSERT INTO quotas(user_id,action,bucket,count) VALUES($1,$2,date_trunc('day',now()),1) ON CONFLICT(user_id,action,bucket) DO UPDATE SET count=quotas.count+1 RETURNING count",
    [userId, action]
  )
  if (r.count > max) {
    const { HTTPException } = await import("hono/http-exception")
    throw new HTTPException(429, {
      message: "Alcanzaste el límite diario de esta operación",
    })
  }
}
export async function assertNotBlocked(
  a: string,
  b: string,
  db: pg.Pool | pg.PoolClient = pool
) {
  const { rows } = await db.query(
    "SELECT 1 FROM blocks WHERE (user_id=$1 AND blocked_id=$2) OR (user_id=$2 AND blocked_id=$1)",
    [a, b]
  )
  if (rows.length) {
    const { HTTPException } = await import("hono/http-exception")
    throw new HTTPException(403, {
      message: "No es posible contactar a esta cuenta",
    })
  }
}
export async function accountLink(userId: string, kind: "verify" | "reset") {
  const token = randomBytes(32).toString("hex")
  await transaction(async (tx) => {
    await tx.query("SELECT id FROM users WHERE id=$1 FOR UPDATE", [userId])
    await tx.query(
      "UPDATE account_tokens SET used_at=now() WHERE user_id=$1 AND kind=$2 AND used_at IS NULL",
      [userId, kind]
    )
    await tx.query(
      "INSERT INTO account_tokens(token_hash,user_id,kind,expires_at) VALUES($1,$2,$3,now()+interval '1 hour')",
      [digest(token), userId, kind]
    )
    const path =
      (kind === "reset" ? "/recuperar" : "/verificar") + "?token=" + token
    await tx.query(
      "INSERT INTO mail_outbox(id,user_id,subject,body) VALUES($1,$2,$3,$4)",
      [
        randomUUID(),
        userId,
        kind === "reset"
          ? "Recupera tu acceso a CaféMarket"
          : "Verifica tu correo en CaféMarket",
        "Abre este enlace de un solo uso. Vence en una hora.\n" +
          env.origin +
          path,
      ]
    )
  })
}
import { inMaintenance } from "./maintenance.js"
let sending = false
export async function deliverMail() {
  if (sending || inMaintenance()) return
  sending = true
  try {
    const smtp = nodemailer.createTransport({
      host: process.env.SMTP_HOST || "127.0.0.1",
      port: Number(process.env.SMTP_PORT || 1025),
      secure: process.env.SMTP_SECURE === "true",
      ...(process.env.SMTP_USER
        ? {
            auth: {
              user: process.env.SMTP_USER,
              pass: process.env.SMTP_PASSWORD,
            },
          }
        : {}),
      connectionTimeout: 5000,
      socketTimeout: 10000,
    })
    const { rows } = await pool.query(
      "UPDATE mail_outbox SET status='enviando',next_attempt_at=now()+interval '5 minutes' WHERE id IN (SELECT id FROM mail_outbox WHERE ((status IN ('pendiente','fallido') AND attempts<5) OR (status='enviando' AND next_attempt_at<now())) AND next_attempt_at<=now() ORDER BY created_at LIMIT 10 FOR UPDATE SKIP LOCKED) RETURNING *"
    )
    for (const row of rows) {
      try {
        const {
          rows: [user],
        } = await pool.query("SELECT email,status FROM users WHERE id=$1", [
          row.user_id,
        ])
        if (!user || user.status !== "activo")
          throw new Error("Cuenta no disponible")
        await smtp.sendMail({
          from:
            process.env.SMTP_FROM || "CaféMarket <no-reply@cafemarket.local>",
          to: user.email,
          subject: row.subject,
          text: row.body,
        })
        await pool.query(
          "UPDATE mail_outbox SET status='enviado',sent_at=now(),attempts=attempts+1,last_error=NULL WHERE id=$1",
          [row.id]
        )
      } catch {
        await pool.query(
          "UPDATE mail_outbox SET status='fallido',attempts=attempts+1,last_error='No se pudo entregar por SMTP',next_attempt_at=now()+interval '5 minutes' WHERE id=$1",
          [row.id]
        )
      }
    }
    smtp.close()
  } finally {
    sending = false
  }
}
