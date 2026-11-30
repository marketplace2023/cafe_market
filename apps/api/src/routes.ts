import { Hono } from "hono"
import { HTTPException } from "hono/http-exception"
import { randomUUID } from "node:crypto"
import { z } from "zod"
import {
  listingSchema,
  requestSchema,
  loginSchema,
  registerSchema,
  phoneSchema,
} from "@workspace/shared"
import type { User } from "@workspace/shared"
import { query, transaction } from "./db/connection.js"
import {
  admin,
  producer,
  requireUser,
  session,
  logout,
  hashPassword,
  checkPassword,
  type AppEnv,
} from "./auth.js"
import {
  json,
  uuid,
  listing,
  listingSelect,
  request,
  notFound,
} from "./helpers.js"
import { accountLink, notify, quota, assertNotBlocked } from "./services.js"
import { runtime } from "./runtime.js"
import { inMaintenance } from "./maintenance.js"
import { validateFarm } from "./farms.js"
import { env } from "./env.js"
import { mailEnabled } from "./mail-transport.js"
export const routes = new Hono<AppEnv>()
routes.get("/health", async (c) => {
  await query("SELECT 1")
  return c.json({
    status: "ok",
    database: "postgresql",
    maintenance: inMaintenance(),
    activeWrites: runtime.activeWrites,
  })
})
routes.get("/auth/me", (c) => c.json(c.get("user")))
routes.post("/auth/producer", async (c) => {
  const u = requireUser(c)
  await query(
    "UPDATE users SET role='productor' WHERE id=$1 AND role='comprador'",
    [u.id]
  )
  return c.json({ ok: true })
})
routes.put("/auth/me", async (c) => {
  const u = requireUser(c)
  const d = await json(
    c,
    z.object({ name: z.string().trim().min(2).max(100), phone: phoneSchema })
  )
  await query("UPDATE users SET name=$2,phone=$3 WHERE id=$1", [
    u.id,
    d.name,
    d.phone,
  ])
  return c.json({ ok: true })
})
routes.post("/auth/register", async (c) => {
  const d = await json(c, registerSchema)
  if (env.production && d.email.endsWith("@cafemarket.local"))
    throw new HTTPException(400, {
      message: "Usa un correo que pueda recibir mensajes.",
    })
  const id = randomUUID()
  const hash = await hashPassword(d.password)
  try {
    await query(
      "INSERT INTO users(id,name,email,password_hash,phone,role,policy_version,policy_accepted_at) VALUES($1,$2,$3,$4,$5,$6,'2026-11-27',now())",
      [id, d.name, d.email, hash, d.phone, d.role]
    )
  } catch (e) {
    if ((e as { code?: string }).code === "23505")
      throw new HTTPException(409, {
        message: "Este correo ya está registrado",
      })
    throw e
  }
  if (mailEnabled()) await accountLink(id, "verify")
  await session(c, id)
  const [u] = await query<User>(
    "SELECT id,name,email,phone,role,status FROM users WHERE id=$1",
    [id]
  )
  return c.json(u, 201)
})
routes.post("/auth/login", async (c) => {
  const d = await json(c, loginSchema)
  const [row] = await query("SELECT * FROM users WHERE email=$1", [d.email])
  const dummy = "e6c73358097c13b8ab2e9cfa57f01d54:" + "00".repeat(64)
  if (!(await checkPassword(d.password, row?.password_hash || dummy)) || !row)
    throw new HTTPException(401, { message: "Correo o contraseña incorrectos" })
  if (row.status !== "activo")
    throw new HTTPException(403, {
      message: "Tu cuenta está suspendida. Contacta a administración.",
    })
  if (d.portal === "admin" && row.role !== "admin")
    throw new HTTPException(403, {
      message: "Este acceso requiere una cuenta de administrador.",
    })
  if (d.portal === "agricultor" && row.role !== "productor")
    throw new HTTPException(403, {
      message: "Este acceso requiere una cuenta de agricultor o prestador.",
    })
  await session(c, row.id)
  const { id, name, email, phone, role, status } = row
  return c.json({ id, name, email, phone, role, status })
})
routes.post("/auth/logout", async (c) => {
  await logout(c)
  return c.json({ ok: true })
})
routes.get("/listings", async (c) => {
  const clauses = ["l.status='activo'", "u.status='activo'"]
  const params: unknown[] = []
  const add = (condition: string, value: unknown) => {
    params.push(value)
    clauses.push(condition.replace("?", `$${params.length}`))
  }
  if (c.req.query("category")) add("l.category=?", c.req.query("category"))
  if (c.req.query("q"))
    add(
      "(l.title||' '||l.description||' '||l.location) ILIKE ?",
      `%${c.req.query("q")!.slice(0, 200)}%`
    )
  if (c.req.query("region"))
    add("l.location ILIKE ?", `%, ${c.req.query("region")!.slice(0, 100)}`)
  return c.json(
    (
      await query(
        `${listingSelect} WHERE ${clauses.join(" AND ")} ORDER BY l.created_at DESC LIMIT 200`,
        params
      )
    ).map((r) => listing(r, c.get("user")?.id))
  )
})
routes.get("/listings/:slug", async (c) => {
  const user = c.get("user")
  const [row] = await query(
    `${listingSelect} WHERE l.slug=$1 AND ((l.status IN ('activo','cerrado') AND u.status='activo') OR l.owner_id=$2 OR $3::boolean)`,
    [c.req.param("slug"), user?.id || null, user?.role === "admin"]
  )
  if (!row) throw notFound()
  if (row.status === "activo" && row.owner_id !== user?.id && !inMaintenance())
    await query(
      "INSERT INTO activity_events(actor_id,listing_id,kind) VALUES($1,$2,'view')",
      [user?.id || null, row.id]
    )
  return c.json(listing(row, user?.id))
})
async function verifyImages(ownerId: string, paths: string[]) {
  const rows = await query(
    "SELECT path FROM media WHERE owner_id=$1 AND path=ANY($2::text[])",
    [ownerId, paths]
  )
  const allowed = new Set(rows.map((r) => r.path))
  if (paths.some((p) => !allowed.has(p)))
    throw new HTTPException(400, {
      message: "Sube las fotografías desde tu cuenta antes de publicar",
    })
}
routes.post("/listings", async (c) => {
  const user = producer(c)
  const d = await json(c, listingSchema)
  await quota(user.id, "listing", 30)
  await verifyImages(user.id, d.images)
  await validateFarm(d.attributes, user.id)
  const id = randomUUID()
  const slug =
    d.title
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 80) +
    "-" +
    id.slice(0, 8)
  await query(
    `INSERT INTO listings(id,slug,owner_id,title,category,location,price,unit,image,images,description,tags,specs,phone,price_kind,stock,min_quantity,stock_unit,subcategory,attributes) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20)`,
    [
      id,
      slug,
      user.id,
      d.title,
      d.category,
      d.location,
      d.price,
      d.unit,
      d.image,
      JSON.stringify(d.images),
      d.description,
      JSON.stringify(d.tags),
      JSON.stringify(d.specs),
      d.phone,
      d.priceKind,
      d.stock,
      d.minQuantity,
      d.stockUnit,
      d.subcategory,
      JSON.stringify(d.attributes),
    ]
  )
  return c.json({ id, slug, status: "pendiente" }, 201)
})
routes.put("/listings/:id", async (c) => {
  const user = producer(c)
  const id = uuid(c.req.param("id"))
  const d = await json(c, listingSchema)
  await verifyImages(user.id, d.images)
  await validateFarm(d.attributes, user.id)
  const result = await transaction(async (tx) => {
    const {
      rows: [current],
    } = await tx.query(
      "SELECT * FROM listings WHERE id=$1 AND owner_id=$2 FOR UPDATE",
      [id, user.id]
    )
    if (!current || current.status === "cerrado") throw notFound()
    if (d.version !== undefined && d.version !== current.version)
      throw new HTTPException(409, {
        message: "La oferta cambió en otra sesión. Recarga antes de editar.",
      })
    const {
      rows: [usage],
    } = await tx.query(
      "SELECT COALESCE(sum(quantity),0) AS used FROM deals WHERE listing_id=$1 AND kind NOT IN ('muestra','visita') AND status IN ('aceptada','en_proceso','entregada','completada')",
      [id]
    )
    if (
      Number(usage.used) > 0 &&
      (d.stock === null ||
        d.stock < Number(usage.used) ||
        d.stockUnit !== current.stock_unit ||
        d.category !== current.category)
    )
      throw new HTTPException(409, {
        message:
          "No puedes reducir ni cambiar la base de disponibilidad ya comprometida",
      })
    const {
      rows: [row],
    } = await tx.query(
      `UPDATE listings SET title=$3,category=$4,location=$5,price=$6,unit=$7,image=$8,images=$9,description=$10,tags=$11,specs=$12,phone=$13,price_kind=$14,stock=$15,min_quantity=$16,stock_unit=$17,subcategory=$18,attributes=$19,status='pendiente',approved_at=NULL,rejection_reason=NULL,updated_at=now(),version=version+1 WHERE id=$1 AND owner_id=$2 RETURNING slug`,
      [
        id,
        user.id,
        d.title,
        d.category,
        d.location,
        d.price,
        d.unit,
        d.image,
        JSON.stringify(d.images),
        d.description,
        JSON.stringify(d.tags),
        JSON.stringify(d.specs),
        d.phone,
        d.priceKind,
        d.stock,
        d.minQuantity,
        d.stockUnit,
        d.subcategory,
        JSON.stringify(d.attributes),
      ]
    )
    return row
  })
  return c.json({ slug: result.slug, status: "pendiente" })
})
routes.get("/me/listings", async (c) => {
  const u = requireUser(c)
  return c.json(
    (
      await query(
        `${listingSelect} WHERE l.owner_id=$1 ORDER BY l.created_at DESC`,
        [u.id]
      )
    ).map((r) => listing(r, u.id))
  )
})
routes.patch("/listings/:id/status", async (c) => {
  const u = producer(c)
  const id = uuid(c.req.param("id"))
  const d = await json(
    c,
    z.object({ status: z.enum(["activo", "pausado", "cerrado"]) })
  )
  await transaction(async (tx) => {
    const {
      rows: [row],
    } = await tx.query(
      "SELECT * FROM listings WHERE id=$1 AND owner_id=$2 FOR UPDATE",
      [id, u.id]
    )
    if (!row) throw notFound()
    if (row.status === "cerrado")
      throw new HTTPException(409, { message: "El anuncio está cerrado" })
    if (d.status === "activo" && (row.status !== "pausado" || !row.approved_at))
      throw new HTTPException(409, {
        message: "Solo puedes reactivar un anuncio aprobado y pausado",
      })
    if (d.status === "pausado" && row.status !== "activo")
      throw new HTTPException(409, {
        message: "Solo puedes pausar un anuncio publicado",
      })
    await tx.query(
      "UPDATE listings SET status=$2,updated_at=now() WHERE id=$1",
      [id, d.status]
    )
    await tx.query(
      "INSERT INTO audit(actor_id,action,entity_id) VALUES($1,$2,$3)",
      [u.id, "anuncio:" + d.status, id]
    )
  })
  return c.json({ ok: true })
})
routes.get("/favorites", async (c) => {
  const u = requireUser(c)
  return c.json(
    (
      await query("SELECT listing_id FROM favorites WHERE user_id=$1", [u.id])
    ).map((r) => r.listing_id)
  )
})
routes.get("/favorites/listings", async (c) => {
  const u = requireUser(c)
  return c.json(
    (
      await query(
        `${listingSelect} JOIN favorites f ON f.listing_id=l.id WHERE f.user_id=$1 AND u.status='activo' AND l.status IN ('activo','cerrado') ORDER BY f.created_at DESC`,
        [u.id]
      )
    ).map((r) => listing(r, u.id))
  )
})
routes.put("/favorites/:id", async (c) => {
  const u = requireUser(c)
  const id = uuid(c.req.param("id"))
  const [row] = await query(
    "SELECT l.id FROM listings l JOIN users u ON u.id=l.owner_id WHERE l.id=$1 AND l.status IN ('activo','cerrado') AND u.status='activo'",
    [id]
  )
  if (!row) throw notFound()
  await query(
    "INSERT INTO favorites(user_id,listing_id) VALUES($1,$2) ON CONFLICT DO NOTHING",
    [u.id, id]
  )
  return c.json({ ok: true })
})
routes.delete("/favorites/:id", async (c) => {
  const u = requireUser(c)
  await query("DELETE FROM favorites WHERE user_id=$1 AND listing_id=$2", [
    u.id,
    uuid(c.req.param("id")),
  ])
  return c.json({ ok: true })
})
routes.get("/requests", async (c) => {
  const viewer = requireUser(c)
  return c.json(
    (
      await query(
        "SELECT r.* FROM requests r JOIN users u ON u.id=r.owner_id WHERE r.status='activo' AND (r.deadline IS NULL OR r.deadline>now()) AND u.status='activo' AND (r.owner_id=$1 OR $2::boolean) ORDER BY r.created_at DESC LIMIT 200",
        [viewer.id, viewer.role !== "comprador"]
      )
    ).map((r) => request(r, viewer.id))
  )
})
routes.get("/me/requests", async (c) => {
  const u = requireUser(c)
  return c.json(
    (
      await query(
        "SELECT * FROM requests WHERE owner_id=$1 ORDER BY created_at DESC",
        [u.id]
      )
    ).map((r) => request(r, u.id))
  )
})
routes.get("/requests/:id", async (c) => {
  const u = requireUser(c)
  const [row] = await query(
    "SELECT r.* FROM requests r JOIN users u ON u.id=r.owner_id WHERE r.id=$1 AND ((r.status='activo' AND (r.deadline IS NULL OR r.deadline>now()) AND u.status='activo' AND $4::boolean) OR r.owner_id=$2 OR $3::boolean)",
    [uuid(c.req.param("id")), u.id, u.role === "admin", u.role === "productor"]
  )
  if (!row) throw notFound()
  return c.json(request(row, u.id))
})
routes.post("/requests", async (c) => {
  const u = requireUser(c)
  await quota(u.id, "request", 20)
  const d = await json(c, requestSchema)
  const id = randomUUID()
  await query(
    "INSERT INTO requests(id,owner_id,title,location,quantity,budget,description,deadline,quantity_value,quantity_unit,budget_value) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)",
    [
      id,
      u.id,
      d.title,
      d.location,
      d.quantity,
      d.budget,
      d.description,
      d.deadline || null,
      d.quantityValue || null,
      d.quantityUnit || null,
      d.budgetValue || null,
    ]
  )
  return c.json({ id }, 201)
})
routes.patch("/requests/:id/close", async (c) => {
  const u = requireUser(c)
  const rows = await query(
    "UPDATE requests SET status='cerrado' WHERE id=$1 AND (owner_id=$2 OR $3::boolean) RETURNING id",
    [uuid(c.req.param("id")), u.id, u.role === "admin"]
  )
  if (!rows.length) throw notFound()
  return c.json({ ok: true })
})
routes.post("/inquiries", async (c) => {
  const u = requireUser(c)
  await quota(u.id, "inquiry", 50)
  const d = await json(
    c,
    z
      .object({
        listingId: z.uuid().optional(),
        requestId: z.uuid().optional(),
        message: z.string().trim().min(10).max(3000),
      })
      .refine(
        (v) => Boolean(v.listingId) !== Boolean(v.requestId),
        "Selecciona una publicación"
      )
  )
  const id = randomUUID()
  await transaction(async (tx) => {
    if (d.requestId) producer(c)
    const table = d.listingId ? "listings" : "requests"
    const {
      rows: [row],
    } = await tx.query(
      `SELECT p.owner_id FROM ${table} p JOIN users u ON u.id=p.owner_id WHERE p.id=$1 AND p.status='activo' AND u.status='activo' FOR SHARE OF p,u`,
      [d.listingId || d.requestId]
    )
    if (!row) throw notFound()
    if (row.owner_id === u.id)
      throw new HTTPException(400, {
        message: "No puedes enviarte una consulta",
      })
    await assertNotBlocked(u.id, row.owner_id, tx)
    await notify(
      row.owner_id,
      "Nueva consulta",
      "Tienes una nueva consulta en tu panel",
      "/mi-espacio",
      tx
    )
    if (d.listingId)
      await tx.query(
        "INSERT INTO activity_events(actor_id,listing_id,kind) VALUES($1,$2,'inquiry')",
        [u.id, d.listingId]
      )
    await tx.query(
      "INSERT INTO inquiries(id,sender_id,recipient_id,listing_id,request_id,message) VALUES($1,$2,$3,$4,$5,$6)",
      [
        id,
        u.id,
        row.owner_id,
        d.listingId || null,
        d.requestId || null,
        d.message,
      ]
    )
  })
  return c.json({ id }, 201)
})
routes.get("/me/inquiries", async (c) => {
  const u = requireUser(c)
  const rows = await query(
    `SELECT i.*,a.name AS sender,b.name AS recipient,COALESCE(l.title,r.title) AS title,COALESCE((SELECT jsonb_agg(jsonb_build_object('id',p.id,'author',x.name,'message',p.message,'createdAt',p.created_at) ORDER BY p.created_at) FROM replies p JOIN users x ON x.id=p.author_id WHERE p.inquiry_id=i.id),'[]'::jsonb) AS replies FROM inquiries i JOIN users a ON a.id=i.sender_id JOIN users b ON b.id=i.recipient_id LEFT JOIN listings l ON l.id=i.listing_id LEFT JOIN requests r ON r.id=i.request_id WHERE i.sender_id=$1 OR i.recipient_id=$1 ORDER BY i.created_at DESC`,
    [u.id]
  )
  return c.json(
    rows.map((r) => ({
      id: r.id,
      senderId: r.sender_id,
      recipientId: r.recipient_id,
      sender: r.sender,
      recipient: r.recipient,
      title: r.title,
      message: r.message,
      createdAt: r.created_at,
      replies: r.replies,
    }))
  )
})
routes.post("/inquiries/:id/replies", async (c) => {
  const u = requireUser(c)
  const id = uuid(c.req.param("id"))
  const d = await json(
    c,
    z.object({ message: z.string().trim().min(2).max(3000) })
  )
  const [row] = await query(
    "SELECT id,sender_id,recipient_id FROM inquiries WHERE id=$1 AND (sender_id=$2 OR recipient_id=$2)",
    [id, u.id]
  )
  if (!row) throw notFound()
  await quota(u.id, "reply", 100)
  const recipient = row.sender_id === u.id ? row.recipient_id : row.sender_id
  await assertNotBlocked(u.id, recipient)
  await notify(
    recipient,
    "Nueva respuesta",
    "Tienes una respuesta en tu conversación"
  )
  await query(
    "INSERT INTO replies(id,inquiry_id,author_id,message) VALUES($1,$2,$3,$4)",
    [randomUUID(), id, u.id, d.message]
  )
  return c.json({ ok: true }, 201)
})
routes.get("/admin/listings", async (c) => {
  admin(c)
  const pendingOnly = c.req.query("status") === "pendiente"
  return c.json(
    (
      await query(
        `${listingSelect} ${pendingOnly ? "WHERE l.status='pendiente'" : ""} ORDER BY l.created_at DESC LIMIT 500`
      )
    ).map((r) => listing(r, c.get("user")!.id))
  )
})
routes.patch("/admin/listings/:id", async (c) => {
  const u = admin(c)
  const id = uuid(c.req.param("id"))
  const d = await json(
    c,
    z
      .object({
        status: z.enum(["activo", "rechazado"]),
        reason: z.string().trim().max(1000).default(""),
      })
      .refine(
        (v) => v.status !== "rechazado" || v.reason.length >= 10,
        "Indica un motivo de rechazo de al menos 10 caracteres"
      )
  )
  await transaction(async (tx) => {
    const {
      rows: [row],
    } = await tx.query(
      "SELECT l.status,l.owner_id,u.status AS owner_status FROM listings l JOIN users u ON u.id=l.owner_id WHERE l.id=$1 FOR UPDATE OF l",
      [id]
    )
    if (!row) throw notFound()
    if (
      row.status === "cerrado" ||
      (d.status === "activo" && row.status !== "pendiente")
    )
      throw new HTTPException(409, {
        message:
          "Solo se aprueban anuncios pendientes; los cerrados no pueden moderarse",
      })
    if (row.owner_status !== "activo")
      throw new HTTPException(409, {
        message: "La cuenta del anunciante está suspendida",
      })
    await tx.query(
      "UPDATE listings SET status=$2,rejection_reason=$3,approved_at=CASE WHEN $2='activo' THEN now() ELSE NULL END,updated_at=now() WHERE id=$1",
      [id, d.status, d.reason || null]
    )
    await notify(
      row.owner_id,
      "Revisión de publicación: " + d.status,
      d.reason || "Tu publicación fue aprobada",
      "/mi-espacio",
      tx
    )
    await tx.query(
      "INSERT INTO audit(actor_id,action,entity_id,reason) VALUES($1,$2,$3,$4)",
      [u.id, "moderación:" + d.status, id, d.reason]
    )
  })
  return c.json({ ok: true })
})
routes.get("/admin/users", async (c) => {
  admin(c)
  return c.json(
    await query(
      "SELECT id,name,email,phone,role,status FROM users ORDER BY created_at DESC"
    )
  )
})
routes.patch("/admin/users/:id", async (c) => {
  const u = admin(c)
  const id = uuid(c.req.param("id"))
  const d = await json(
    c,
    z.object({ status: z.enum(["activo", "suspendido"]) })
  )
  if (id === u.id)
    throw new HTTPException(400, {
      message: "No puedes suspender tu propia cuenta",
    })
  await transaction(async (tx) => {
    const {
      rows: [target],
    } = await tx.query("SELECT role FROM users WHERE id=$1 FOR UPDATE", [id])
    if (!target) throw notFound()
    if (target.role === "admin")
      throw new HTTPException(403, {
        message:
          "Las cuentas administradoras se gestionan por el operador del sistema",
      })
    await tx.query("UPDATE users SET status=$2 WHERE id=$1", [id, d.status])
    if (d.status === "suspendido")
      await tx.query("DELETE FROM sessions WHERE user_id=$1", [id])
    await tx.query(
      "INSERT INTO audit(actor_id,action,entity_id) VALUES($1,$2,$3)",
      [u.id, "usuario:" + d.status, id]
    )
  })
  return c.json({ ok: true })
})
routes.get("/admin/audit", async (c) => {
  admin(c)
  return c.json(
    await query(
      "SELECT a.id,a.action,a.entity_id,a.reason,a.created_at,u.name AS actor FROM audit a LEFT JOIN users u ON u.id=a.actor_id ORDER BY a.id DESC LIMIT 200"
    )
  )
})
