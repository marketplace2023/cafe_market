import { Hono } from "hono"
import { HTTPException } from "hono/http-exception"
import { randomUUID } from "node:crypto"
import { z } from "zod"
import type { AdminSummary } from "@workspace/shared"
import { loadFile, saveFile } from "./storage.js"
import {
  requireUser,
  producer,
  admin,
  digest,
  hashPassword,
  type AppEnv,
} from "./auth.js"
import { query, transaction, pool } from "./db/connection.js"
import { json, uuid, notFound, listing, listingSelect } from "./helpers.js"
import { env } from "./env.js"
import { mailEnabled } from "./mail-transport.js"
import { accountLink, notify, quota } from "./services.js"
import { runtime } from "./runtime.js"
export const platform = new Hono<AppEnv>()
platform.get("/admin/summary", async (c) => {
  admin(c)
  const [summary] = await query<AdminSummary>(`
    WITH published AS (
      SELECT l.category, btrim(regexp_replace(l.location, '^.*,', '')) AS region
      FROM listings l JOIN users u ON u.id = l.owner_id
      WHERE l.status = 'activo' AND u.status = 'activo'
    ), regions AS (
      SELECT COALESCE(NULLIF(region, ''), 'Sin estado') AS label, count(*)::int AS total
      FROM published GROUP BY 1 ORDER BY total DESC, label LIMIT 8
    ), categories AS (
      SELECT category AS label, count(*)::int AS total FROM published GROUP BY category
    )
    SELECT
      (SELECT count(*)::int FROM listings WHERE status = 'pendiente') AS "pendingListings",
      (SELECT count(*)::int FROM business_profiles WHERE verification = 'pendiente') AS "pendingProfiles",
      (SELECT count(*)::int FROM tickets WHERE status <> 'resuelto') AS "openTickets",
      (SELECT count(*)::int FROM users) AS users,
      (SELECT count(*)::int FROM users WHERE role = 'productor') AS producers,
      (SELECT count(*)::int FROM farms) AS farms,
      (SELECT count(*)::int FROM published) AS published,
      (SELECT count(*)::int FROM inquiries) AS inquiries,
      COALESCE((SELECT jsonb_agg(categories ORDER BY total DESC, label) FROM categories), '[]'::jsonb) AS "byCategory",
      COALESCE((SELECT jsonb_agg(regions ORDER BY total DESC, label) FROM regions), '[]'::jsonb) AS "byRegion"
  `)
  return c.json(summary)
})
platform.get("/admin/operations", async (c) => {
  admin(c)
  return c.json({
    ...runtime,
    mail: await query(
      "SELECT status,count(*)::int AS count FROM mail_outbox GROUP BY status"
    ),
    tickets: await query(
      "SELECT status,count(*)::int AS count FROM tickets GROUP BY status"
    ),
  })
})
platform.post("/admin/mail/:id/retry", async (c) => {
  admin(c)
  await query(
    "UPDATE mail_outbox SET status='pendiente',attempts=0,next_attempt_at=now() WHERE id=$1 AND status='fallido'",
    [uuid(c.req.param("id"))]
  )
  return c.json({ ok: true })
})
platform.get("/public-config", (c) =>
  c.json({
    operator: process.env.OPERATOR_NAME || "CaféMarket",
    support: process.env.SUPPORT_EMAIL || "",
    reviewed: process.env.LEGAL_REVIEWED === "true",
    mailEnabled: mailEnabled(),
  })
)
platform.post("/auth/accept-policy", async (c) => {
  const u = requireUser(c)
  await query(
    "UPDATE users SET policy_version='2026-11-27',policy_accepted_at=now() WHERE id=$1",
    [u.id]
  )
  return c.json({ ok: true })
})
platform.get("/me/export", async (c) => {
  const u = requireUser(c)
  c.header(
    "Content-Disposition",
    'attachment; filename="mis-datos-cafemarket.json"'
  )
  return c.json({
    account: u,
    profile:
      (
        await query("SELECT * FROM business_profiles WHERE owner_id=$1", [u.id])
      )[0] || null,
    listings: await query("SELECT * FROM listings WHERE owner_id=$1", [u.id]),
    requests: await query("SELECT * FROM requests WHERE owner_id=$1", [u.id]),
    deals: await query(
      "SELECT * FROM deals WHERE buyer_id=$1 OR seller_id=$1",
      [u.id]
    ),
    inquiries: await query(
      "SELECT * FROM inquiries WHERE sender_id=$1 OR recipient_id=$1",
      [u.id]
    ),
    tickets: await query("SELECT * FROM tickets WHERE reporter_id=$1", [u.id]),
  })
})
platform.get("/catalog", async (c) => {
  const schema = z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(48).default(12),
    q: z.string().max(200).default(""),
    category: z
      .enum([
        "",
        "cafe",
        "semillas",
        "terrenos",
        "servicios",
        "equipos",
        "insumos",
      ])
      .default(""),
    region: z.string().max(100).default(""),
    subcategory: z.string().max(60).default(""),
    owner: z.uuid().optional(),
    sort: z.enum(["recent", "title"]).default("recent"),
    species: z.string().max(20).default(""),
    process: z.string().max(40).default(""),
  })
  const parsed = schema.safeParse(c.req.query())
  if (!parsed.success)
    throw new HTTPException(400, { message: "Filtros inválidos" })
  const d = parsed.data
  const filters = ["l.status='activo'", "u.status='activo'"]
  const params: unknown[] = []
  const add = (sql: string, value: unknown) => {
    params.push(value)
    filters.push(sql.replace("?", `$${params.length}`))
  }
  if (d.q)
    add(
      "translate(lower(l.title||' '||l.description||' '||l.location||' '||l.specs::text),'áéíóúüñ','aeiouun') ILIKE ?",
      "%" +
        d.q
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .toLowerCase() +
        "%"
    )
  if (d.category) add("l.category=?", d.category)
  if (d.region) add("l.location ILIKE ?", `%, ${d.region}`)
  if (d.subcategory) add("l.subcategory=?", d.subcategory)
  if (d.owner) add("l.owner_id=?", d.owner)
  if (d.species) add("l.attributes->>'species'=?", d.species)
  if (d.process) add("l.specs->>'Proceso'=?", d.process)
  const where = filters.join(" AND ")
  const [count] = await query(
    "SELECT count(*)::int AS total FROM listings l JOIN users u ON u.id=l.owner_id WHERE " +
      where,
    params
  )
  const rows = await query(
    `${listingSelect} WHERE ${where} ORDER BY ${d.sort === "title" ? "l.title ASC,l.id" : "l.created_at DESC,l.id"} LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
    [...params, d.limit, (d.page - 1) * d.limit]
  )
  return c.json({
    items: rows.map((r) => listing(r, c.get("user")?.id)),
    total: count.total,
    page: d.page,
    limit: d.limit,
  })
})
platform.get("/suppliers/:id", async (c) => {
  const id = uuid(c.req.param("id"))
  const [p] = await query(
    "SELECT u.id AS owner_id,COALESCE(p.business_name,u.name) AS business_name,COALESCE(p.description,'') AS description,COALESCE(p.coverage,'') AS coverage,COALESCE(p.verification,'sin_verificar') AS verification,(SELECT count(*)::int FROM deals d WHERE d.seller_id=u.id AND d.status='completada') AS completed FROM users u LEFT JOIN business_profiles p ON u.id=p.owner_id WHERE u.id=$1 AND u.status='activo'",
    [id]
  )
  if (!p) throw notFound()
  return c.json(p)
})
platform.get("/me/profile", async (c) => {
  const u = requireUser(c)
  const [p] = await query("SELECT * FROM business_profiles WHERE owner_id=$1", [
    u.id,
  ])
  return c.json(p || null)
})
platform.put("/me/profile", async (c) => {
  const u = producer(c)
  const d = await json(
    c,
    z.object({
      businessName: z.string().trim().min(2).max(120),
      documentNumber: z.string().trim().min(4).max(60),
      description: z.string().trim().min(20).max(3000),
      coverage: z.string().trim().min(3).max(300),
      address: z.string().trim().min(4).max(500),
      documents: z.array(z.uuid()).max(5).default([]),
    })
  )
  for (const id of d.documents) {
    const [doc] = await query(
      "SELECT id FROM documents WHERE id=$1 AND owner_id=$2",
      [id, u.id]
    )
    if (!doc) throw notFound()
  }
  await query(
    `INSERT INTO business_profiles(owner_id,business_name,document_number,description,coverage,address,documents) VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT(owner_id) DO UPDATE SET business_name=$2,document_number=$3,description=$4,coverage=$5,address=$6,documents=$7,verification='sin_verificar',reason=NULL,updated_at=now()`,
    [
      u.id,
      d.businessName,
      d.documentNumber,
      d.description,
      d.coverage,
      d.address,
      JSON.stringify(d.documents),
    ]
  )
  return c.json({ ok: true })
})
platform.post("/me/profile/verify", async (c) => {
  const u = producer(c)
  const [p] = await query("SELECT * FROM business_profiles WHERE owner_id=$1", [
    u.id,
  ])
  if (!p || !p.documents.length)
    throw new HTTPException(400, {
      message:
        "Completa el perfil y adjunta evidencia privada antes de solicitar revisión",
    })
  await query(
    "UPDATE business_profiles SET verification='pendiente',reason=NULL WHERE owner_id=$1",
    [u.id]
  )
  return c.json({ ok: true })
})
platform.get("/admin/profiles", async (c) => {
  admin(c)
  return c.json(
    await query(
      "SELECT p.*,u.name,u.email FROM business_profiles p JOIN users u ON u.id=p.owner_id ORDER BY p.updated_at DESC"
    )
  )
})
platform.patch("/admin/profiles/:id", async (c) => {
  const a = admin(c)
  const id = uuid(c.req.param("id"))
  const d = await json(
    c,
    z.object({
      verification: z.enum(["verificado", "rechazado"]),
      reason: z.string().trim().min(10).max(1000),
    })
  )
  await transaction(async (tx) => {
    const {
      rows: [p],
    } = await tx.query(
      "UPDATE business_profiles SET verification=$2,reason=$3 WHERE owner_id=$1 AND verification='pendiente' RETURNING owner_id",
      [id, d.verification, d.reason]
    )
    if (!p)
      throw new HTTPException(409, {
        message: "El perfil ya no está pendiente de revisión",
      })
    await tx.query(
      "INSERT INTO audit(actor_id,action,entity_id,reason) VALUES($1,$2,$3,$4)",
      [a.id, "perfil:" + d.verification, id, d.reason]
    )
    await notify(
      id,
      "Revisión de perfil comercial",
      d.reason,
      "/mi-espacio/perfil",
      tx
    )
  })
  return c.json({ ok: true })
})
platform.post("/documents", async (c) => {
  const u = requireUser(c)
  await quota(u.id, "documents", 15)
  const count = await query(
    "SELECT count(*)::int AS n FROM documents WHERE owner_id=$1",
    [u.id]
  )
  if (count[0].n >= 100)
    throw new HTTPException(429, {
      message: "Alcanzaste el límite de documentos de esta cuenta",
    })
  const form = await c.req.parseBody()
  const f = form.file
  if (!f || typeof f === "string" || Array.isArray(f) || !("arrayBuffer" in f))
    throw new HTTPException(400, {
      message: "Adjunta un PDF o imagen",
    })
  if (f.size > env.uploadLimitMiB * 1024 * 1024)
    throw new HTTPException(413, {
      message: `El documento supera ${env.uploadLimitMiB} MB`,
    })
  const bytes = Buffer.from(await f.arrayBuffer())
  const pdf = bytes.toString("ascii", 0, 5) === "%PDF-"
  const png = bytes
    .subarray(0, 8)
    .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
  const jpg = bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255
  if (!pdf && !png && !jpg)
    throw new HTTPException(400, {
      message: "Formato de documento no permitido",
    })
  const id = randomUUID(),
    name = id + (pdf ? ".pdf" : png ? ".png" : ".jpg")
  await saveFile("private-documents", name, bytes)
  await query(
    "INSERT INTO documents(id,owner_id,filename,mime,stored_name) VALUES($1,$2,$3,$4,$5)",
    [
      id,
      u.id,
      f.name.slice(0, 150),
      pdf ? "application/pdf" : png ? "image/png" : "image/jpeg",
      name,
    ]
  )
  return c.json({ id, filename: f.name }, 201)
})
platform.get("/documents/:id", async (c) => {
  const u = requireUser(c)
  const id = uuid(c.req.param("id"))
  const [doc] = await query(
    `SELECT d.* FROM documents d WHERE d.id=$1 AND (d.owner_id=$2 OR $3::boolean OR EXISTS(SELECT 1 FROM deal_documents dd JOIN deals a ON a.id=dd.deal_id WHERE dd.document_id=d.id AND (a.buyer_id=$2 OR a.seller_id=$2)))`,
    [id, u.id, u.role === "admin"]
  )
  if (!doc) throw notFound()
  const content = await loadFile("private-documents", doc.stored_name)
  if (!content) throw notFound()
  c.header("Content-Type", doc.mime)
  c.header(
    "Content-Disposition",
    'attachment; filename="documento' +
      (doc.mime === "application/pdf"
        ? ".pdf"
        : doc.mime === "image/png"
          ? ".png"
          : ".jpg") +
      '"'
  )
  return c.body(content)
})
platform.get("/me/notifications", async (c) => {
  const u = requireUser(c)
  return c.json(
    await query(
      "SELECT * FROM notifications WHERE user_id=$1 ORDER BY created_at DESC LIMIT 100",
      [u.id]
    )
  )
})
platform.patch("/notifications/:id/read", async (c) => {
  const u = requireUser(c)
  await query(
    "UPDATE notifications SET read_at=now() WHERE id=$1 AND user_id=$2",
    [uuid(c.req.param("id")), u.id]
  )
  return c.json({ ok: true })
})
platform.get("/me/mail", async (c) => {
  const u = requireUser(c)
  return c.json(
    await query(
      "SELECT id,subject,status,attempts,created_at,sent_at FROM mail_outbox WHERE user_id=$1 ORDER BY created_at DESC LIMIT 100",
      [u.id]
    )
  )
})
platform.post("/auth/forgot-password", async (c) => {
  if (!mailEnabled())
    return c.json(
      { message: "La recuperación por correo aún no está disponible." },
      503
    )
  const d = await json(
    c,
    z.object({ email: z.email().transform((e) => e.toLowerCase()) })
  )
  const [u] = await query(
    "SELECT id FROM users WHERE email=$1 AND status='activo'",
    [d.email]
  )
  if (u) await accountLink(u.id, "reset")
  return c.json({
    message: "Si la cuenta existe, recibirás un enlace de recuperación.",
  })
})
platform.post("/auth/send-verification", async (c) => {
  const u = requireUser(c)
  if (!mailEnabled())
    return c.json(
      { message: "La verificación por correo aún no está disponible." },
      503
    )
  await quota(u.id, "verify", 3)
  await accountLink(u.id, "verify")
  return c.json({ message: "Revisa tu correo para verificar la cuenta." })
})
platform.post("/auth/consume-token", async (c) => {
  const d = await json(
    c,
    z
      .object({
        token: z.string().regex(/^[a-f0-9]{64}$/),
        kind: z.enum(["reset", "verify"]),
        password: z.string().min(12).max(128).optional(),
      })
      .refine(
        (d) => d.kind !== "reset" || Boolean(d.password),
        "Indica una contraseña nueva"
      )
  )
  const hash = d.kind === "reset" ? await hashPassword(d.password!) : null
  await transaction(async (tx) => {
    const {
      rows: [ref],
    } = await tx.query(
      "SELECT user_id FROM account_tokens WHERE token_hash=$1 AND kind=$2",
      [digest(d.token), d.kind]
    )
    if (!ref)
      throw new HTTPException(400, {
        message: "El enlace venció o ya fue utilizado",
      })
    const {
      rows: [u],
    } = await tx.query(
      "SELECT id FROM users WHERE id=$1 AND status='activo' FOR UPDATE",
      [ref.user_id]
    )
    if (!u) throw notFound()
    const {
      rows: [t],
    } = await tx.query(
      "SELECT * FROM account_tokens WHERE token_hash=$1 AND kind=$2 AND used_at IS NULL AND expires_at>now() FOR UPDATE",
      [digest(d.token), d.kind]
    )
    if (!t)
      throw new HTTPException(400, {
        message: "El enlace venció o ya fue utilizado",
      })
    await tx.query(
      "UPDATE account_tokens SET used_at=now() WHERE token_hash=$1",
      [digest(d.token)]
    )
    if (d.kind === "reset") {
      await tx.query("UPDATE users SET password_hash=$2 WHERE id=$1", [
        u.id,
        hash,
      ])
      await tx.query("DELETE FROM sessions WHERE user_id=$1", [u.id])
      await tx.query(
        "UPDATE account_tokens SET used_at=now() WHERE user_id=$1 AND kind='reset'",
        [u.id]
      )
    } else
      await tx.query("UPDATE users SET email_verified_at=now() WHERE id=$1", [
        u.id,
      ])
  })
  return c.json({ ok: true })
})
platform.post("/tickets", async (c) => {
  const u = requireUser(c)
  await quota(u.id, "tickets", 10)
  const d = await json(
    c,
    z.object({
      listingId: z.uuid().optional(),
      dealId: z.uuid().optional(),
      subject: z.string().trim().min(8).max(150),
      message: z.string().trim().min(20).max(4000),
      documents: z.array(z.uuid()).max(5).default([]),
    })
  )
  if (d.listingId) {
    const [l] = await query("SELECT id FROM listings WHERE id=$1", [
      d.listingId,
    ])
    if (!l) throw notFound()
  }
  if (d.dealId) {
    const [a] = await query(
      "SELECT id FROM deals WHERE id=$1 AND (buyer_id=$2 OR seller_id=$2)",
      [d.dealId, u.id]
    )
    if (!a) throw notFound()
  }
  for (const id of d.documents) {
    const [doc] = await query(
      "SELECT id FROM documents WHERE id=$1 AND owner_id=$2",
      [id, u.id]
    )
    if (!doc) throw notFound()
  }
  const id = randomUUID()
  await query(
    "INSERT INTO tickets(id,reporter_id,listing_id,deal_id,subject,message,documents) VALUES($1,$2,$3,$4,$5,$6,$7)",
    [
      id,
      u.id,
      d.listingId || null,
      d.dealId || null,
      d.subject,
      d.message,
      JSON.stringify(d.documents),
    ]
  )
  return c.json({ id }, 201)
})
platform.get("/me/tickets", async (c) => {
  const u = requireUser(c)
  return c.json(
    await query(
      "SELECT * FROM tickets WHERE reporter_id=$1 ORDER BY created_at DESC",
      [u.id]
    )
  )
})
platform.get("/admin/tickets", async (c) => {
  admin(c)
  const openOnly = c.req.query("status") === "abiertas"
  return c.json(
    await query(
      `SELECT t.*,u.name AS reporter FROM tickets t JOIN users u ON u.id=t.reporter_id
       ${openOnly ? "WHERE t.status<>'resuelto'" : ""} ORDER BY t.created_at DESC LIMIT 200`
    )
  )
})
platform.patch("/admin/tickets/:id", async (c) => {
  const a = admin(c)
  const id = uuid(c.req.param("id"))
  const d = await json(
    c,
    z.object({
      status: z.enum(["en_revision", "resuelto"]),
      resolution: z.string().trim().min(10).max(3000),
    })
  )
  await transaction(async (tx) => {
    const {
      rows: [t],
    } = await tx.query(
      "UPDATE tickets SET status=$2,resolution=$3,updated_at=now() WHERE id=$1 RETURNING reporter_id",
      [id, d.status, d.resolution]
    )
    if (!t) throw notFound()
    await notify(
      t.reporter_id,
      "Actualización de tu incidencia",
      d.resolution,
      "/mi-espacio/soporte",
      tx
    )
    await tx.query(
      "INSERT INTO audit(actor_id,action,entity_id,reason) VALUES($1,$2,$3,$4)",
      [a.id, "incidencia:" + d.status, id, d.resolution]
    )
  })
  return c.json({ ok: true })
})
platform.get("/me/blocks", async (c) => {
  const u = requireUser(c)
  return c.json(
    await query(
      "SELECT b.blocked_id,u.name FROM blocks b JOIN users u ON u.id=b.blocked_id WHERE b.user_id=$1",
      [u.id]
    )
  )
})
platform.put("/blocks/:id", async (c) => {
  const u = requireUser(c)
  const id = uuid(c.req.param("id"))
  if (id === u.id)
    throw new HTTPException(400, { message: "No puedes bloquear tu cuenta" })
  await query(
    "INSERT INTO blocks(user_id,blocked_id) VALUES($1,$2) ON CONFLICT DO NOTHING",
    [u.id, id]
  )
  return c.json({ ok: true })
})
platform.delete("/blocks/:id", async (c) => {
  const u = requireUser(c)
  await query("DELETE FROM blocks WHERE user_id=$1 AND blocked_id=$2", [
    u.id,
    uuid(c.req.param("id")),
  ])
  return c.json({ ok: true })
})
platform.get("/admin/metrics", async (c) => {
  admin(c)
  return c.json({
    events: await query(
      "SELECT kind,count(*)::int AS count FROM activity_events GROUP BY kind"
    ),
    deals: await query(
      "SELECT status,count(*)::int AS count,COALESCE(sum(total),0) AS amount FROM deals GROUP BY status"
    ),
    mail: await query(
      "SELECT status,count(*)::int AS count FROM mail_outbox GROUP BY status"
    ),
    tickets: await query(
      "SELECT status,count(*)::int AS count FROM tickets GROUP BY status"
    ),
  })
})
