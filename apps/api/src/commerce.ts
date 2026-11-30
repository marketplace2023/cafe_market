import { Hono } from "hono"
import { HTTPException } from "hono/http-exception"
import { randomUUID } from "node:crypto"
import { z } from "zod"
import { proposalSchema } from "@workspace/shared"
import { query, transaction, pool } from "./db/connection.js"
import { requireUser, producer, admin, type AppEnv } from "./auth.js"
import { json, uuid, notFound, listing, listingSelect } from "./helpers.js"
import { assertNotBlocked, notify, quota } from "./services.js"
export const commerce = new Hono<AppEnv>()
const conflict = (message: string) => new HTTPException(409, { message })
commerce.post("/service-requests", async (c) => {
  const u = requireUser(c)
  const d = await json(
    c,
    z.object({
      listingId: z.uuid(),
      kind: z.enum(["cotizacion", "muestra", "visita"]),
      quantity: z.number().positive().max(100000000).multipleOf(0.001),
      startsAt: z.iso.datetime().nullable().default(null),
      endsAt: z.iso.datetime().nullable().default(null),
      message: z.string().trim().min(10).max(3000),
    })
  )
  await quota(u.id, "service_request", 30)
  if (
    (d.startsAt === null) !== (d.endsAt === null) ||
    (d.startsAt && d.endsAt && d.endsAt <= d.startsAt)
  )
    throw conflict("Indica un período válido")
  const [l] = await query(
    "SELECT l.* FROM listings l JOIN users u ON u.id=l.owner_id WHERE l.id=$1 AND l.status='activo' AND u.status='activo'",
    [d.listingId]
  )
  if (!l) throw notFound()
  if (l.owner_id === u.id) throw conflict("Esta es tu propia publicación")
  if (
    (d.kind === "muestra" && l.category !== "cafe") ||
    (d.kind === "visita" && l.category !== "terrenos")
  )
    throw conflict("Solicitud no disponible para esta categoría")
  await assertNotBlocked(u.id, l.owner_id)
  const id = randomUUID()
  await transaction(async (tx) => {
    await tx.query(
      "INSERT INTO service_requests(id,listing_id,buyer_id,kind,quantity,starts_at,ends_at,message) VALUES($1,$2,$3,$4,$5,$6,$7,$8)",
      [id, l.id, u.id, d.kind, d.quantity, d.startsAt, d.endsAt, d.message]
    )
    await notify(
      l.owner_id,
      "Nueva solicitud de " + d.kind,
      "Recibiste una solicitud para " + l.title,
      "/mi-espacio/negocios",
      tx
    )
  })
  return c.json({ id }, 201)
})
commerce.get("/me/service-requests", async (c) => {
  const u = requireUser(c)
  return c.json(
    await query(
      `SELECT r.*,l.title,l.owner_id AS seller_id,u.name AS buyer FROM service_requests r JOIN listings l ON l.id=r.listing_id JOIN users u ON u.id=r.buyer_id WHERE r.buyer_id=$1 OR l.owner_id=$1 ORDER BY r.created_at DESC`,
      [u.id]
    )
  )
})
commerce.post("/proposals", async (c) => {
  const u = producer(c)
  const d = await json(c, proposalSchema)
  await quota(u.id, "proposal", 50)
  if (new Date(d.validUntil) <= new Date())
    throw conflict("La vigencia debe ser futura")
  if(Boolean(d.requestId)===Boolean(d.serviceRequestId))throw conflict('Vincula la propuesta a una solicitud de compra o de cotización')
  if(d.startsAt&&new Date(d.startsAt)<=new Date())throw conflict('El período debe comenzar en el futuro')
  if(d.kind==='servicio'&&d.expectedResult.trim().length<10)throw conflict('Describe el resultado y las mediciones del servicio')
  await assertNotBlocked(u.id, d.buyerId)
  const id = randomUUID()
  await transaction(async (tx) => {
    const {
      rows: [l],
    } = await tx.query(
      "SELECT l.*,u.status AS owner_status FROM listings l JOIN users u ON u.id=l.owner_id WHERE l.id=$1 AND l.owner_id=$2 FOR UPDATE OF l",
      [d.listingId, u.id]
    )
    if (!l || l.status !== "activo" || l.owner_status !== "activo")
      throw notFound()
    const {
      rows: [buyer],
    } = await tx.query("SELECT id FROM users WHERE id=$1 AND status='activo'", [
      d.buyerId,
    ])
    if (!buyer || buyer.id === u.id) throw conflict("Comprador no disponible")
    if (d.requestId) {
      const {
        rows: [r],
      } = await tx.query(
        "SELECT id FROM requests WHERE id=$1 AND owner_id=$2 AND status='activo' AND (deadline IS NULL OR deadline>now()) FOR SHARE",
        [d.requestId, d.buyerId]
      )
      if (!r) throw notFound()
    }
    if (d.serviceRequestId) {
      const {
        rows: [r],
      } = await tx.query(
        "SELECT id FROM service_requests WHERE id=$1 AND buyer_id=$2 AND listing_id=$3 AND status<>'cerrada' FOR UPDATE",
        [d.serviceRequestId, d.buyerId, l.id]
      )
      if (!r) throw notFound()
    }
    const allowed =
      l.category === "servicios"
        ? ["servicio"]
        : l.category === "cafe"
          ? ["producto", "muestra"]
          : l.category === "terrenos"
            ? l.specs.Operación === "Alquiler"
              ? ["alquiler", "visita"]
              : ["producto", "visita"]
            : l.category === "equipos" && l.unit === "día de alquiler"
              ? ["alquiler"]
              : ["producto"]
    if (!allowed.includes(d.kind))
      throw conflict("La operación no corresponde a esta oferta")
    if (
      d.quantity < Number(l.min_quantity) &&
      !["muestra", "visita"].includes(d.kind)
    )
      throw conflict("La cantidad no alcanza el pedido mínimo")
    await tx.query(
      `INSERT INTO deals(id,listing_id,request_id,service_request_id,seller_id,buyer_id,kind,quantity,quantity_unit,unit_price,shipping_price,total,valid_until,starts_at,ends_at,terms,delivery_address,logistics_responsible,expected_result,listing_snapshot) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,round($8::numeric*$10::numeric+$11::numeric,2),$12,$13,$14,$15,$16,$17,$18,$19)`,
      [
        id,
        l.id,
        d.requestId || null,
        d.serviceRequestId || null,
        u.id,
        d.buyerId,
        d.kind,
        d.quantity,
        l.stock_unit,
        d.unitPrice,
        d.shippingPrice,
        d.validUntil,
        d.startsAt,
        d.endsAt,
        d.terms,
        d.deliveryAddress,
        d.logisticsResponsible,
        d.expectedResult,
        JSON.stringify({
          title: l.title,
          category: l.category,
          specs: l.specs,
          attributes: l.attributes,
          unit: l.unit,
          priceKind: l.price_kind,
          version:l.version,
        }),
      ]
    )
    await tx.query(
      "INSERT INTO deal_events(deal_id,actor_id,status) VALUES($1,$2,'propuesta')",
      [id, u.id]
    )
    await tx.query(
      "INSERT INTO activity_events(actor_id,listing_id,kind) VALUES($1,$2,'proposal')",
      [u.id, l.id]
    )
    if (d.serviceRequestId)
      await tx.query(
        "UPDATE service_requests SET status='cotizada' WHERE id=$1",
        [d.serviceRequestId]
      )
    await notify(
      d.buyerId,
      "Recibiste una cotización",
      l.title,
      "/mi-espacio/negocios",
      tx
    )
  })
  return c.json({ id }, 201)
})
commerce.get("/me/deals", async (c) => {
  const u = requireUser(c)
  return c.json(
    await query(
      `SELECT d.*,s.name AS seller,b.name AS buyer,d.listing_snapshot->>'title' AS title,COALESCE((SELECT jsonb_agg(jsonb_build_object('status',e.status,'note',e.note,'created_at',e.created_at) ORDER BY e.id) FROM deal_events e WHERE e.deal_id=d.id),'[]') AS events,COALESCE((SELECT jsonb_agg(jsonb_build_object('id',x.id,'filename',x.filename)) FROM deal_documents dd JOIN documents x ON x.id=dd.document_id WHERE dd.deal_id=d.id),'[]') AS documents FROM deals d JOIN users s ON s.id=d.seller_id JOIN users b ON b.id=d.buyer_id WHERE d.seller_id=$1 OR d.buyer_id=$1 ORDER BY d.created_at DESC`,
      [u.id]
    )
  )
})
commerce.post("/deals/:id/action", async (c) => {
  const u = requireUser(c)
  const id = uuid(c.req.param("id"))
  const d = await json(
    c,
    z.object({
      action: z.enum([
        "aceptar",
        "rechazar",
        "iniciar",
        "entregar",
        "confirmar",
        "cancelar",
      ]),
      note: z.string().trim().max(3000).default(""),
    })
  )
  await transaction(async (tx) => {
    // Always lock the listing before its deals, so competing acceptances serialize.
    const {
      rows: [ref],
    } = await tx.query(
      "SELECT listing_id FROM deals WHERE id=$1 AND (buyer_id=$2 OR seller_id=$2)",
      [id, u.id]
    )
    if (!ref) throw notFound()
    const {
      rows: [l],
    } = await tx.query("SELECT * FROM listings WHERE id=$1 FOR UPDATE", [
      ref.listing_id,
    ])
    const {
      rows: [deal],
    } = await tx.query("SELECT * FROM deals WHERE id=$1 FOR UPDATE", [id])
    if (!deal) throw notFound()
    let status = ""
    const buyer = deal.buyer_id === u.id
    const seller = deal.seller_id === u.id
    if (d.action === "aceptar") {
      if (!buyer || deal.status !== "propuesta")
        throw conflict("Solo el comprador puede aceptar una propuesta vigente")
      if (new Date(deal.valid_until) <= new Date() || l.status !== "activo")
        throw conflict(
          "La propuesta venció o la publicación ya no está disponible"
        )
      if(deal.listing_snapshot.version!==undefined&&deal.listing_snapshot.version!==l.version)throw conflict('La oferta cambió. Solicita una nueva propuesta antes de aceptar')
      if(deal.starts_at&&new Date(deal.starts_at)<=new Date())throw conflict('El período propuesto ya comenzó. Solicita una nueva fecha')
      const {
        rows: [active],
      } = await tx.query(
        "SELECT count(*)::int AS n FROM users WHERE id IN ($1,$2) AND status='activo'",
        [deal.buyer_id, deal.seller_id]
      )
      if (active.n !== 2)
        throw conflict("Una de las cuentas no está disponible")
      await assertNotBlocked(deal.buyer_id, deal.seller_id, tx)
      if (!["muestra", "visita"].includes(deal.kind)) {
        if (l.stock === null)
          throw conflict(
            "El vendedor debe registrar la disponibilidad cuantitativa antes de aceptar"
          )
        const timed = deal.kind === "servicio" || deal.kind === "alquiler"
        const {
          rows: [usage],
        } = await tx.query(
          timed?`WITH commitments AS (SELECT quantity,starts_at,ends_at FROM deals WHERE listing_id=$1 AND id<>$2 AND kind IN ('servicio','alquiler') AND status IN ('aceptada','en_proceso','entregada','completada') AND starts_at<$4::timestamptz AND ends_at>$3::timestamptz), points AS (SELECT $3::timestamptz AS at UNION SELECT starts_at FROM commitments WHERE starts_at>=$3::timestamptz) SELECT COALESCE(max((SELECT COALESCE(sum(quantity),0) FROM commitments WHERE starts_at<=points.at AND ends_at>points.at)),0) AS used FROM points`:`SELECT COALESCE(sum(quantity),0) AS used FROM deals WHERE listing_id=$1 AND id<>$2 AND kind NOT IN ('muestra','visita') AND status IN ('aceptada','en_proceso','entregada','completada')`,
          [l.id, id, ...(timed ? [deal.starts_at, deal.ends_at] : [])]
        )
        if (Number(usage.used) + Number(deal.quantity) > Number(l.stock))
          throw conflict(
            "La cantidad o capacidad disponible ya está comprometida"
          )
      }
      if (deal.request_id) {
        const {
          rows: [r],
        } = await tx.query(
          "SELECT id FROM requests WHERE id=$1 AND status='activo' AND (deadline IS NULL OR deadline>now()) FOR UPDATE",
          [deal.request_id]
        )
        if (!r)
          throw conflict("La solicitud de compra ya fue cerrada o adjudicada")
      }
      if (deal.service_request_id) {
        const {
          rows: [r],
        } = await tx.query(
          "SELECT id FROM service_requests WHERE id=$1 AND status<>'cerrada' FOR UPDATE",
          [deal.service_request_id]
        )
        if (!r) throw conflict("Esta solicitud ya tiene un acuerdo aceptado")
      }
      status = "aceptada"
      await tx.query(
        "INSERT INTO activity_events(actor_id,listing_id,kind) VALUES($1,$2,'agreement')",
        [u.id, l.id]
      )
      if (deal.request_id)
        await tx.query("UPDATE requests SET status='cerrado' WHERE id=$1", [
          deal.request_id,
        ])
      if (deal.service_request_id)
        await tx.query(
          "UPDATE service_requests SET status='cerrada' WHERE id=$1",
          [deal.service_request_id]
        )
    } else if (d.action === "rechazar" && buyer && deal.status === "propuesta")
      status = "rechazada"
    else if (d.action === "iniciar" && seller && deal.status === "aceptada")
      status = "en_proceso"
    else if (
      d.action === "entregar" &&
      seller &&
      ["aceptada", "en_proceso"].includes(deal.status)
    ) {
      if (d.note.length < 10)
        throw conflict("Describe la entrega, resultado y mediciones")
      status = "entregada"
    } else if (
      d.action === "confirmar" &&
      buyer &&
      deal.status === "entregada"
    ) {
      status = "completada"
      await tx.query(
        "INSERT INTO activity_events(actor_id,listing_id,kind) VALUES($1,$2,'completed')",
        [u.id, l.id]
      )
    } else if (
      d.action === "cancelar" &&
      (deal.status === "propuesta" || (seller && deal.status === "aceptada"))
    ) {
      if (d.note.length < 10) throw conflict("Indica el motivo de cancelación")
      status = "cancelada"
      await tx.query(
        "INSERT INTO activity_events(actor_id,listing_id,kind) VALUES($1,$2,'cancelled')",
        [u.id, l.id]
      )
    } else throw conflict("Esta acción no está permitida en el estado actual")
    await tx.query(
      "UPDATE deals SET status=$2,outcome=CASE WHEN $3<>'' THEN $3 ELSE outcome END,updated_at=now() WHERE id=$1",
      [id, status, d.note]
    )
    await tx.query(
      "INSERT INTO deal_events(deal_id,actor_id,status,note) VALUES($1,$2,$3,$4)",
      [id, u.id, status, d.note]
    )
    await notify(
      buyer ? deal.seller_id : deal.buyer_id,
      "Acuerdo: " + status,
      l.title,
      "/mi-espacio/negocios",
      tx
    )
  })
  return c.json({ ok: true })
})
commerce.post("/deals/:id/documents", async (c) => {
  const u = requireUser(c)
  const id = uuid(c.req.param("id"))
  const d = await json(c, z.object({ documentId: z.uuid() }))
  const [deal] = await query(
    "SELECT id FROM deals WHERE id=$1 AND (buyer_id=$2 OR seller_id=$2)",
    [id, u.id]
  )
  const [doc] = await query(
    "SELECT id FROM documents WHERE id=$1 AND owner_id=$2",
    [d.documentId, u.id]
  )
  if (!deal || !doc) throw notFound()
  await query(
    "INSERT INTO deal_documents(deal_id,document_id) VALUES($1,$2) ON CONFLICT DO NOTHING",
    [id, d.documentId]
  )
  return c.json({ ok: true })
})
