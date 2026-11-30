import test, { after, before } from "node:test"
import assert from "node:assert/strict"
import { config } from "dotenv"
import { resolve } from "node:path"
import pg from "pg"
config({ path: resolve(process.cwd(), "../../.env"), quiet: true })
const dbUrl = new URL(process.env.DATABASE_URL!)
dbUrl.pathname = "/cafemarket_test"
const manager = new pg.Pool({ connectionString: process.env.DATABASE_URL })
if (
  !(
    await manager.query(
      "SELECT 1 FROM pg_database WHERE datname='cafemarket_test'"
    )
  ).rowCount
)
  await manager.query("CREATE DATABASE cafemarket_test")
await manager.end()
process.env.DATABASE_URL = dbUrl.toString()
const { app } = await import("./app.js")
const { pool, query } = await import("./db/connection.js")
const { migrate } = await import("./db/migrate.js")
before(async () => {
  await migrate()
  assert.equal(new URL(process.env.DATABASE_URL!).pathname, "/cafemarket_test")
  await query(
    "TRUNCATE users,media,listings,requests,favorites,inquiries,replies,sessions,audit RESTART IDENTITY CASCADE"
  )
})
after(async () => {
  await pool.end()
})
const password = "PruebaSegura2026!"
async function call(
  method: string,
  path: string,
  body?: unknown,
  cookie?: string
) {
  return app.request("/api" + path, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(cookie ? { Cookie: cookie } : {}),
    },
    body:
      body === undefined
        ? undefined
        : JSON.stringify(
            path === "/auth/register"
              ? { ...(body as object), policyAccepted: true }
              : body
          ),
  })
}
async function account(name: string, role = "productor") {
  const res = await call("POST", "/auth/register", {
    name,
    email: name + "@test.local",
    password,
    role,
  })
  assert.equal(res.status, 201)
  const user = await res.json()
  return {
    id: user.id,
    cookie: res.headers.get("set-cookie")!.split(";")[0],
    user,
  }
}
async function photo(cookie: string) {
  const form = new FormData()
  form.append(
    "file",
    new Blob(
      [
        Buffer.from(
          "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl6gG0AAAAASUVORK5CYII=",
          "base64"
        ),
      ],
      { type: "image/png" }
    ),
    "foto.png"
  )
  const res = await app.request("/api/media", {
    method: "POST",
    headers: { Cookie: cookie },
    body: form,
  })
  assert.equal(res.status, 201)
  return (await res.json()).url as string
}

test("API PostgreSQL: ownership, moderation, sessions, validation and persistent conversations", async (t) => {
  const seller = await account("productor")
  const buyer = await account("comprador", "comprador")
  const stranger = await account("tercero")
  const moderator = await account("moderador")
  await query("UPDATE users SET role='admin' WHERE id=$1", [moderator.id])
  let id = "",
    slug = "",
    image = "",
    inquiryId = ""
  const payload: any = {
    title: "Secado solar de café en camas",
    category: "servicios",
    location: "Boconó, Trujillo",
    price: 0.5,
    unit: "kg de entrada",
    description: "Secado solar con separación por lote y control de humedad.",
    tags: ["Secado"],
    specs: {
      Servicio: "Secado",
      Capacidad: "500 kg por ciclo",
      "Base de cobro": "kg de entrada",
      Condiciones: "Previa reserva",
    },
    phone: "",
  }
  await t.test(
    "registration rejects admin escalation; server stores hashed passwords",
    async () => {
      const res = await call("POST", "/auth/register", {
        name: "Intruso",
        email: "admin2@test.local",
        password,
        role: "admin",
      })
      assert.equal(res.status, 400)
      const [row] = await query("SELECT password_hash FROM users WHERE id=$1", [
        seller.id,
      ])
      assert.notEqual(row.password_hash, password)
      assert.equal(
        (await call("GET", "/admin/users", undefined, buyer.cookie)).status,
        403
      )
    }
  )
  await t.test(
    "HttpOnly session persists in PostgreSQL and logout revokes it",
    async () => {
      const res = await call("POST", "/auth/login", {
        email: "comprador@test.local",
        password,
      })
      assert.equal(res.status, 200)
      assert.match(res.headers.get("set-cookie")!, /HttpOnly/)
      const cookie = res.headers.get("set-cookie")!.split(";")[0]
      assert.equal(
        (await (await call("GET", "/auth/me", undefined, cookie)).json()).id,
        buyer.id
      )
      await call("POST", "/auth/logout", undefined, cookie)
      assert.equal(
        await (await call("GET", "/auth/me", undefined, cookie)).json(),
        null
      )
    }
  )
  await t.test(
    "unauthed uploads, spoofed files and external origins are rejected",
    async () => {
      assert.equal((await call("POST", "/listings", payload)).status, 401)
      const res = await app.request("/api/auth/login", {
        method: "POST",
        headers: {
          Origin: "https://externo.invalid",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email: "comprador@test.local", password }),
      })
      assert.equal(res.status, 403)
      const form = new FormData()
      form.append(
        "file",
        new Blob(["not an image"], { type: "image/png" }),
        "fake.png"
      )
      assert.equal(
        (
          await app.request("/api/media", {
            method: "POST",
            headers: { Cookie: seller.cookie },
            body: form,
          })
        ).status,
        400
      )
    }
  )
  await t.test(
    "photos persist on disk; publisher ownership is checked",
    async () => {
      image = await photo(seller.cookie)
      assert.equal((await app.request(image)).status, 200)
      const res = await call(
        "POST",
        "/listings",
        { ...payload, image, images: [image] },
        stranger.cookie
      )
      assert.equal(res.status, 400)
    }
  )
  await t.test(
    "new publication is stored pending and hidden from public/other accounts",
    async () => {
      const res = await call(
        "POST",
        "/listings",
        { ...payload, image, images: [image] },
        seller.cookie
      )
      assert.equal(res.status, 201)
      ;({ id, slug } = await res.json())
      const [row] = await query(
        "SELECT status,owner_id FROM listings WHERE id=$1",
        [id]
      )
      assert.equal(row.status, "pendiente")
      assert.equal(row.owner_id, seller.id)
      assert.equal((await call("GET", "/listings/" + slug)).status, 404)
      assert.equal(
        (await call("GET", "/listings/" + slug, undefined, seller.cookie))
          .status,
        200
      )
      assert.equal(
        (await call("GET", "/listings/" + slug, undefined, stranger.cookie))
          .status,
        404
      )
    }
  )
  await t.test(
    "ownership and state machine prevent unauthorized writes and self-approval",
    async () => {
      assert.equal(
        (
          await call(
            "PATCH",
            "/listings/" + id + "/status",
            { status: "cerrado" },
            stranger.cookie
          )
        ).status,
        404
      )
      assert.equal(
        (
          await call(
            "PATCH",
            "/listings/" + id + "/status",
            { status: "activo" },
            seller.cookie
          )
        ).status,
        409
      )
      assert.equal(
        (
          await call(
            "PATCH",
            "/admin/listings/" + id,
            { status: "activo" },
            seller.cookie
          )
        ).status,
        403
      )
      assert.equal(
        (
          await call(
            "POST",
            "/listings",
            { ...payload, image, images: [image] },
            buyer.cookie
          )
        ).status,
        403
      )
    }
  )
  await t.test(
    "moderation publishes the database record and records audit",
    async () => {
      assert.equal(
        (
          await call(
            "PATCH",
            "/admin/listings/" + id,
            { status: "activo" },
            moderator.cookie
          )
        ).status,
        200
      )
      const item = await (await call("GET", "/listings/" + slug)).json()
      assert.equal(item.id, id)
      assert.equal(item.price, 0.5)
      assert.equal(item.unit, "kg de entrada")
      assert.equal(item.status, "activo")
      const rows = await query("SELECT action FROM audit WHERE entity_id=$1", [
        id,
      ])
      assert.equal(rows.length, 1)
    }
  )
  await t.test("favorites are idempotent and isolated by account", async () => {
    assert.equal(
      (await call("PUT", "/favorites/" + id, undefined, buyer.cookie)).status,
      200
    )
    await call("PUT", "/favorites/" + id, undefined, buyer.cookie)
    assert.deepEqual(
      await (await call("GET", "/favorites", undefined, buyer.cookie)).json(),
      [id]
    )
    assert.deepEqual(
      await (
        await call("GET", "/favorites", undefined, stranger.cookie)
      ).json(),
      []
    )
    assert.equal((await call("GET", "/favorites")).status, 401)
  })
  await t.test(
    "inquiries derive recipient server-side; only the parties see and reply",
    async () => {
      const res = await call(
        "POST",
        "/inquiries",
        {
          listingId: id,
          message: "Me interesa contratar el secado para mi cosecha.",
        },
        buyer.cookie
      )
      assert.equal(res.status, 201)
      inquiryId = (await res.json()).id
      const inbox = await (
        await call("GET", "/me/inquiries", undefined, seller.cookie)
      ).json()
      assert.equal(inbox.length, 1)
      assert.equal(inbox[0].senderId, buyer.id)
      assert.deepEqual(
        await (
          await call("GET", "/me/inquiries", undefined, stranger.cookie)
        ).json(),
        []
      )
      assert.equal(
        (
          await call(
            "POST",
            "/inquiries/" + inquiryId + "/replies",
            { message: "Respuesta ajena" },
            stranger.cookie
          )
        ).status,
        404
      )
      assert.equal(
        (
          await call(
            "POST",
            "/inquiries/" + inquiryId + "/replies",
            { message: "Tenemos capacidad esta semana." },
            seller.cookie
          )
        ).status,
        201
      )
      const thread = await (
        await call("GET", "/me/inquiries", undefined, buyer.cookie)
      ).json()
      assert.equal(thread[0].replies.length, 1)
    }
  )
  await t.test(
    "editing approved content returns it to moderation and preserves its URL",
    async () => {
      const res = await call(
        "PUT",
        "/listings/" + id,
        {
          ...payload,
          title: "Secado solar de café por encargo",
          image,
          images: [image],
        },
        seller.cookie
      )
      assert.equal(res.status, 200)
      assert.equal((await res.json()).slug, slug)
      assert.equal((await call("GET", "/listings/" + slug)).status, 404)
      await call(
        "PATCH",
        "/admin/listings/" + id,
        { status: "activo" },
        moderator.cookie
      )
    }
  )
  await t.test(
    "pause/reactivate/close are persistent, and closed records refuse new contacts",
    async () => {
      await call(
        "PATCH",
        "/listings/" + id + "/status",
        { status: "pausado" },
        seller.cookie
      )
      assert.equal((await call("GET", "/listings/" + slug)).status, 404)
      await call(
        "PATCH",
        "/listings/" + id + "/status",
        { status: "activo" },
        seller.cookie
      )
      assert.equal((await call("GET", "/listings/" + slug)).status, 200)
      await call(
        "PATCH",
        "/listings/" + id + "/status",
        { status: "cerrado" },
        seller.cookie
      )
      assert.equal((await call("GET", "/listings/" + slug)).status, 200)
      assert.equal(
        (
          await call(
            "POST",
            "/inquiries",
            { listingId: id, message: "Otra consulta para este anuncio" },
            buyer.cookie
          )
        ).status,
        404
      )
      assert.equal(
        (
          await call(
            "PATCH",
            "/listings/" + id + "/status",
            { status: "activo" },
            seller.cookie
          )
        ).status,
        409
      )
    }
  )
  await t.test(
    "price units, terrain contracts, negative prices and missing fields validated on server",
    async () => {
      for (const change of [
        { price: -2 },
        { unit: "planta" },
        { specs: {} },
        { location: "Lugar desconocido" },
      ])
        assert.equal(
          (
            await call(
              "POST",
              "/listings",
              { ...payload, image, images: [image], ...change },
              seller.cookie
            )
          ).status,
          400
        )
      assert.equal(
        (
          await call(
            "POST",
            "/listings",
            {
              ...payload,
              category: "terrenos",
              unit: "ha / año",
              specs: {
                Operación: "Venta",
                Superficie: "12 ha",
                Condiciones: "Acceso rural",
              },
              image,
              images: [image],
            },
            seller.cookie
          )
        ).status,
        400
      )
    }
  )
  await t.test(
    "purchase requests persist and only their owner can close them",
    async () => {
      const res = await call(
        "POST",
        "/requests",
        {
          title: "Busco café verde para tostar",
          location: "Caracas, Distrito Capital",
          quantity: "300 kg",
          budget: "USD 7 / kg",
          description:
            "Busco suministro mensual de café verde lavado de origen venezolano.",
        },
        buyer.cookie
      )
      assert.equal(res.status, 201)
      const r = await res.json()
      assert.equal(
        (
          await call(
            "PATCH",
            "/requests/" + r.id + "/close",
            undefined,
            stranger.cookie
          )
        ).status,
        404
      )
      assert.equal((await call("GET", "/requests")).status, 401)
      assert.equal((await call("GET", "/requests/" + r.id)).status, 401)
      assert.equal(
        (await call("GET", "/requests/" + r.id, undefined, buyer.cookie))
          .status,
        200
      )
      assert.equal(
        (await call("GET", "/requests/" + r.id, undefined, seller.cookie))
          .status,
        200
      )
      const otherBuyer = await account("otrocomprador", "comprador")
      assert.deepEqual(
        await (
          await call("GET", "/requests", undefined, otherBuyer.cookie)
        ).json(),
        []
      )
      assert.equal(
        (await call("GET", "/requests/" + r.id, undefined, otherBuyer.cookie))
          .status,
        404
      )
      assert.equal(
        (
          await call(
            "POST",
            "/inquiries",
            { requestId: r.id, message: "Quiero responder a esta solicitud" },
            otherBuyer.cookie
          )
        ).status,
        403
      )
      assert.equal(
        (
          await call(
            "POST",
            "/inquiries",
            {
              requestId: r.id,
              message: "Tengo café disponible para tu pedido",
            },
            seller.cookie
          )
        ).status,
        201
      )
      assert.equal(
        (
          await call(
            "PATCH",
            "/requests/" + r.id + "/close",
            undefined,
            buyer.cookie
          )
        ).status,
        200
      )
      assert.equal(
        (await call("GET", "/requests/" + r.id, undefined, seller.cookie))
          .status,
        404
      )
      assert.equal(
        (await call("GET", "/requests/" + r.id, undefined, buyer.cookie))
          .status,
        200
      )
    }
  )
  await t.test(
    "suspension revokes sessions, hides offers and keeps admin accounts protected",
    async () => {
      assert.equal(
        (
          await call(
            "PATCH",
            "/admin/users/" + stranger.id,
            { status: "suspendido" },
            moderator.cookie
          )
        ).status,
        200
      )
      assert.equal(
        await (
          await call("GET", "/auth/me", undefined, stranger.cookie)
        ).json(),
        null
      )
      assert.equal(
        (
          await call("POST", "/auth/login", {
            email: "tercero@test.local",
            password,
          })
        ).status,
        403
      )
      assert.equal(
        (
          await call(
            "PATCH",
            "/admin/users/" + moderator.id,
            { status: "suspendido" },
            moderator.cookie
          )
        ).status,
        400
      )
    }
  )
})

test("account profile and producer activation cannot grant administrator privileges", async () => {
  const owner = await account("perfil", "comprador")
  assert.equal((await call("POST", "/auth/producer")).status, 401)
  assert.equal(
    (await call("POST", "/auth/producer", undefined, owner.cookie)).status,
    200
  )
  assert.equal(
    (await (await call("GET", "/auth/me", undefined, owner.cookie)).json())
      .role,
    "productor"
  )
  assert.equal(
    (
      await call(
        "PUT",
        "/auth/me",
        {
          name: "Nuevo nombre de productor",
          phone: "584121234567",
          role: "admin",
        },
        owner.cookie
      )
    ).status,
    200
  )
  const user = await (
    await call("GET", "/auth/me", undefined, owner.cookie)
  ).json()
  assert.equal(user.name, "Nuevo nombre de productor")
  assert.equal(user.role, "productor")
  assert.equal(
    (
      await call(
        "PUT",
        "/auth/me",
        { name: "Nombre", phone: "123" },
        owner.cookie
      )
    ).status,
    400
  )
})

test("commerce: quotations, concurrent capacity, evidence, privacy, mail and catalog pagination", async (t) => {
  const seller = await account("comercio-vendedor"),
    a = await account("comercio-a", "comprador"),
    b = await account("comercio-b", "comprador"),
    mod = await account("comercio-admin")
  await query("UPDATE users SET role='admin' WHERE id=$1", [mod.id])
  const image = await photo(seller.cookie)
  const input = {
    title: "Secado por lote y reserva de capacidad",
    category: "servicios",
    location: "Boconó, Trujillo",
    price: null,
    priceKind: "cotizar",
    unit: "kg de entrada",
    image,
    images: [image],
    description:
      "Secado solar por lotes, con medición de humedad de entrada y salida.",
    tags: ["Secado"],
    specs: {
      Servicio: "Secado",
      Capacidad: "10 kg por período",
      "Base de cobro": "kg de entrada",
      Condiciones: "Reserva previa",
    },
    phone: "",
    stock: 10,
    minQuantity: 1,
    stockUnit: "kg",
    subcategory: "secado",
    attributes: {
      input: "Café recién lavado",
      output: "Humedad objetivo a acordar",
    },
  }
  let listingId = "",
    slug = "",
    winner: any,
    loser: any
  const tomorrow = new Date(Date.now() + 86400000).toISOString(),
    end = new Date(Date.now() + 172800000).toISOString()
  await t.test(
    "precise prices and quality values are validated server-side",
    async () => {
      const base = {
        ...input,
        category: "cafe",
        unit: "kg",
        specs: {
          Variedad: "Caturra",
          Presentación: "Verde / almendra",
          Proceso: "Lavado",
          Disponibilidad: "10 kg",
          Humedad: "999%",
        },
      }
      assert.equal(
        (await call("POST", "/listings", base, seller.cookie)).status,
        400
      )
      assert.equal(
        (
          await call(
            "POST",
            "/listings",
            { ...input, price: 0.001, priceKind: "fijo" },
            seller.cookie
          )
        ).status,
        400
      )
      assert.equal(
        (
          await call(
            "POST",
            "/listings",
            { ...input, price: 0, priceKind: "cotizar" },
            seller.cookie
          )
        ).status,
        400
      )
    }
  )
  await t.test(
    "quote-only listing survives approval and has structured stock",
    async () => {
      const r = await call("POST", "/listings", input, seller.cookie)
      assert.equal(r.status, 201)
      const created = await r.json()
      listingId = created.id
      slug = created.slug
      await call(
        "PATCH",
        "/admin/listings/" + listingId,
        { status: "activo" },
        mod.cookie
      )
      const listing = await (await call("GET", "/listings/" + slug)).json()
      assert.equal(listing.price, null)
      assert.equal(listing.stock, 10)
      assert.equal(listing.priceKind, "cotizar")
    }
  )
  async function proposal(buyer: any) {
    const r = await call(
      "POST",
      "/service-requests",
      {
        listingId,
        kind: "cotizacion",
        quantity: 7,
        message: "Necesito reservar secado para siete kg de café",
        startsAt: tomorrow,
        endsAt: end,
      },
      buyer.cookie
    )
    assert.equal(r.status, 201)
    const invite = await r.json()
    const response = await call(
      "POST",
      "/proposals",
      {
        listingId,
        buyerId: buyer.id,
        serviceRequestId: invite.id,
        kind: "servicio",
        quantity: 7,
        unitPrice: 2.5,
        shippingPrice: 5,
        validUntil: new Date(Date.now() + 3600000).toISOString(),
        startsAt: tomorrow,
        endsAt: end,
        terms: "Pago externo contra entrega, con medición de humedad.",
        deliveryAddress: "Beneficio de Boconó, Trujillo",
        logisticsResponsible: "Retira el comprador",
        expectedResult: "Lote separado y humedad final registrada",
      },
      seller.cookie
    )
    assert.equal(
      response.status,
      201,
      JSON.stringify(await response.clone().json())
    )
    return { ...buyer, dealId: (await response.json()).id }
  }
  const pa = await proposal(a),
    pb = await proposal(b)
  await t.test(
    "two competing acceptances cannot oversubscribe service capacity",
    async () => {
      const results = await Promise.all([
        call(
          "POST",
          "/deals/" + pa.dealId + "/action",
          { action: "aceptar" },
          a.cookie
        ),
        call(
          "POST",
          "/deals/" + pb.dealId + "/action",
          { action: "aceptar" },
          b.cookie
        ),
      ])
      assert.deepEqual(results.map((r) => r.status).sort(), [200, 409])
      winner = results[0].status === 200 ? pa : pb
      loser = winner === pa ? pb : pa
      assert.equal((await call("GET", "/me/deals")).status, 401)
      const own = await (
        await call("GET", "/me/deals", undefined, winner.cookie)
      ).json()
      assert.equal(own[0].total, "22.50")
      assert.equal(
        (
          await call(
            "POST",
            "/deals/" + winner.dealId + "/action",
            { action: "aceptar" },
            loser.cookie
          )
        ).status,
        404
      )
    }
  )
  await t.test(
    "cancellation releases capacity; delivery and receipt require their respective parties",
    async () => {
      assert.equal(
        (
          await call(
            "POST",
            "/deals/" + winner.dealId + "/action",
            {
              action: "cancelar",
              note: "No puedo prestar el servicio en la fecha pactada.",
            },
            seller.cookie
          )
        ).status,
        200
      )
      assert.equal(
        (
          await call(
            "POST",
            "/deals/" + loser.dealId + "/action",
            { action: "aceptar" },
            loser.cookie
          )
        ).status,
        200
      )
      assert.equal(
        (
          await call(
            "POST",
            "/deals/" + loser.dealId + "/action",
            { action: "entregar", note: "Entregado" },
            seller.cookie
          )
        ).status,
        409
      )
      assert.equal(
        (
          await call(
            "POST",
            "/deals/" + loser.dealId + "/action",
            { action: "iniciar" },
            seller.cookie
          )
        ).status,
        200
      )
      assert.equal(
        (
          await call(
            "POST",
            "/deals/" + loser.dealId + "/action",
            {
              action: "entregar",
              note: "Se entregaron 5 kg secos a 11% de humedad, lote separado.",
            },
            seller.cookie
          )
        ).status,
        200
      )
      assert.equal(
        (
          await call(
            "POST",
            "/deals/" + loser.dealId + "/action",
            { action: "confirmar" },
            seller.cookie
          )
        ).status,
        409
      )
      assert.equal(
        (
          await call(
            "POST",
            "/deals/" + loser.dealId + "/action",
            { action: "confirmar" },
            loser.cookie
          )
        ).status,
        200
      )
    }
  )
  let docId = ""
  await t.test(
    "verification evidence is private and admin decisions are audited",
    async () => {
      const form = new FormData()
      form.append(
        "file",
        new Blob(["%PDF-1.4\nEvidence for automated testing only.\n%%EOF"], {
          type: "application/pdf",
        }),
        "evidencia.pdf"
      )
      const r = await app.request("/api/documents", {
        method: "POST",
        headers: { Cookie: seller.cookie },
        body: form,
      })
      assert.equal(r.status, 201)
      docId = (await r.json()).id
      assert.equal((await call("GET", "/documents/" + docId)).status, 401)
      assert.equal(
        (await call("GET", "/documents/" + docId, undefined, a.cookie)).status,
        404
      )
      assert.equal(
        (
          await call(
            "PUT",
            "/me/profile",
            {
              businessName: "Beneficio de prueba",
              documentNumber: "J-123456789",
              description:
                "Negocio de secado y beneficio del café de origen local.",
              coverage: "Trujillo y Mérida",
              address: "Dirección de verificación privada",
              documents: [docId],
            },
            seller.cookie
          )
        ).status,
        200
      )
      await call("POST", "/me/profile/verify", undefined, seller.cookie)
      assert.equal(
        (
          await call(
            "PATCH",
            "/admin/profiles/" + seller.id,
            {
              verification: "verificado",
              reason: "Se revisó el documento aportado para esta prueba.",
            },
            a.cookie
          )
        ).status,
        403
      )
      assert.equal(
        (
          await call(
            "PATCH",
            "/admin/profiles/" + seller.id,
            {
              verification: "verificado",
              reason: "Se revisó el documento aportado para esta prueba.",
            },
            mod.cookie
          )
        ).status,
        200
      )
      const p = await (await call("GET", "/suppliers/" + seller.id)).json()
      assert.equal(p.verification, "verificado")
      assert.equal(p.document_number, undefined)
      assert.equal(p.documents, undefined)
    }
  )
  await t.test(
    "documents can be shared only through a deal to its two parties",
    async () => {
      assert.equal(
        (
          await call(
            "POST",
            "/deals/" + loser.dealId + "/documents",
            { documentId: docId },
            seller.cookie
          )
        ).status,
        200
      )
      assert.equal(
        (await call("GET", "/documents/" + docId, undefined, loser.cookie))
          .status,
        200
      )
      assert.equal(
        (await call("GET", "/documents/" + docId, undefined, winner.cookie))
          .status,
        404
      )
    }
  )
  await t.test(
    "incidents remain private and receive a traceable administrative resolution",
    async () => {
      const r = await call(
        "POST",
        "/tickets",
        {
          dealId: loser.dealId,
          subject: "Consulta sobre resultado del secado",
          message: "Solicito una revisión del informe de calidad de mi lote.",
        },
        loser.cookie
      )
      assert.equal(r.status, 201)
      const id = (await r.json()).id
      assert.equal(
        (
          await call(
            "PATCH",
            "/admin/tickets/" + id,
            {
              status: "resuelto",
              resolution:
                "Se registró la revisión y la respuesta al comprador.",
            },
            mod.cookie
          )
        ).status,
        200
      )
      assert.equal(
        (
          await (
            await call("GET", "/me/tickets", undefined, winner.cookie)
          ).json()
        ).length,
        0
      )
      const own = await (
        await call("GET", "/me/tickets", undefined, loser.cookie)
      ).json()
      assert.equal(own[0].status, "resuelto")
      assert.equal(
        (await call("GET", "/admin/tickets", undefined, loser.cookie)).status,
        403
      )
    }
  )
  await t.test(
    "notifications are account scoped and blocking prevents new contacts",
    async () => {
      const n = await (
        await call("GET", "/me/notifications", undefined, a.cookie)
      ).json()
      assert.ok(n.length > 0)
      await call("PUT", "/blocks/" + seller.id, undefined, a.cookie)
      assert.equal(
        (
          await call(
            "POST",
            "/service-requests",
            {
              listingId,
              kind: "cotizacion",
              quantity: 1,
              message: "Intento de nueva consulta tras bloqueo.",
            },
            a.cookie
          )
        ).status,
        403
      )
      await call("DELETE", "/blocks/" + seller.id, undefined, a.cookie)
    }
  )
  await t.test(
    "search reaches a matching offer beyond the former 200 record boundary",
    async () => {
      const values = Array.from({ length: 205 }, (_, i) => ({
        id: crypto.randomUUID(),
        slug: "pagina-" + i,
      }))
      await pool.query(
        `INSERT INTO listings(id,slug,owner_id,title,category,location,price,unit,image,images,description,tags,specs,status) SELECT x.id::uuid,x.slug,$2,'Relleno de catálogo '||x.slug,'insumos','Boconó, Trujillo',10,'kg',$3,$4::jsonb,'Producto para prueba de paginación','[]','{}','activo' FROM jsonb_to_recordset($1::jsonb) AS x(id text,slug text)`,
        [JSON.stringify(values), seller.id, image, JSON.stringify([image])]
      )
      const r = await (
        await call("GET", "/catalog?category=servicios&q=secado")
      ).json()
      assert.ok(r.items.some((l: any) => l.id === listingId))
      const page = await (
        await call("GET", "/catalog?category=insumos&page=18&limit=12")
      ).json()
      assert.equal(page.total, 205)
      assert.equal(page.items.length, 1)
      assert.equal(page.page, 18)
    }
  )
  await t.test(
    "password reset is single-use and revokes all prior sessions",
    async () => {
      await call("POST", "/auth/forgot-password", {
        email: "comercio-a@test.local",
      })
      const [mail] = await query(
        "SELECT body FROM mail_outbox WHERE user_id=$1 AND subject LIKE 'Recupera%' ORDER BY created_at DESC LIMIT 1",
        [a.id]
      )
      const token = mail.body.match(/token=([a-f0-9]{64})/)[1]
      assert.equal(
        (
          await call(
            "POST",
            "/auth/consume-token",
            { token, kind: "reset", password: "NuevaPrueba2026!" },
            a.cookie
          )
        ).status,
        200
      )
      assert.equal(
        await (await call("GET", "/auth/me", undefined, a.cookie)).json(),
        null
      )
      assert.equal(
        (
          await call("POST", "/auth/consume-token", {
            token,
            kind: "reset",
            password: "OtraPrueba2026!",
          })
        ).status,
        400
      )
    }
  )
  await t.test(
    "email verification consumes its token without exposing it in delivery statuses",
    async () => {
      await call("POST", "/auth/send-verification", undefined, b.cookie)
      const [mail] = await query(
        "SELECT body FROM mail_outbox WHERE user_id=$1 AND subject LIKE 'Verifica%' ORDER BY created_at DESC LIMIT 1",
        [b.id]
      )
      const token = mail.body.match(/token=([a-f0-9]{64})/)[1]
      assert.equal(
        (await call("POST", "/auth/consume-token", { token, kind: "verify" }))
          .status,
        200
      )
      const delivery = await (
        await call("GET", "/me/mail", undefined, b.cookie)
      ).json()
      assert.equal(delivery[0].body, undefined)
      assert.equal(
        (
          await query("SELECT email_verified_at FROM users WHERE id=$1", [b.id])
        )[0].email_verified_at instanceof Date,
        true
      )
    }
  )
})
