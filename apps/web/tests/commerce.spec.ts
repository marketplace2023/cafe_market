import { test, expect, type Page } from "@playwright/test"
import { readFile } from "node:fs/promises"
import { resolve } from "node:path"
const password = "PruebaSegura2026!"
const unique = () =>
  `e2e-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
async function register(page: Page, role = "productor") {
  const name = unique()
  const r = await page.request.post("/api/auth/register", {
    data: {
      name,
      email: name + "@test.local",
      password,
      role,
      policyAccepted: true,
    },
  })
  expect(r.status()).toBe(201)
  return r.json()
}
async function admin(page: Page) {
  expect(
    (
      await page.request.post("/api/auth/login", {
        data: { email: "admin@cafemarket.local", password: "CafeLocal2026!" },
      })
    ).status()
  ).toBe(200)
}
test("buyer requests a quotation; seller proposes, delivers and buyer confirms the real agreement", async ({
  page,
  browser,
}) => {
  await register(page, "comprador")
  const sellerContext = await browser.newContext({
      baseURL: "http://localhost:5173",
    }),
    seller = await sellerContext.newPage()
  await register(seller)
  const image = await seller.request.post("/api/media", {
    multipart: {
      file: {
        name: "secado.jpg",
        mimeType: "image/jpeg",
        buffer: await readFile(resolve("public/images/drying.jpg")),
      },
    },
  })
  expect(image.status()).toBe(201)
  const { url } = await image.json()
  const title = "Secado comercial " + unique()
  const publication = await seller.request.post("/api/listings", {
    data: {
      title,
      category: "servicios",
      location: "Boconó, Trujillo",
      price: null,
      priceKind: "cotizar",
      stock: 500,
      minQuantity: 5,
      stockUnit: "kg",
      subcategory: "secado",
      attributes: {
        input: "Café lavado",
        output: "Humedad medida al entregar",
      },
      unit: "kg de entrada",
      image: url,
      images: [url],
      description:
        "Servicio de secado con separación por lote y medición final de humedad.",
      tags: ["Secado"],
      specs: {
        Servicio: "Secado",
        Capacidad: "500 kg por período",
        "Base de cobro": "kg de entrada",
      },
      phone: "",
    },
  })
  expect(publication.status()).toBe(201)
  const listing = await publication.json()
  const adminContext = await browser.newContext({
      baseURL: "http://localhost:5173",
    }),
    moderator = await adminContext.newPage()
  await admin(moderator)
  expect(
    (
      await moderator.request.patch("/api/admin/listings/" + listing.id, {
        data: { status: "activo" },
      })
    ).status()
  ).toBe(200)
  await page.goto("/anuncios/" + listing.slug)
  await expect(
    page.getByText("Precio a consultar", { exact: true }).first()
  ).toBeVisible()
  await page.getByLabel(/Cantidad solicitada/).fill("20")
  await page
    .getByLabel("Necesidad y condiciones")
    .fill("Necesito secar veinte kilos manteniendo mi lote separado.")
  await page
    .getByRole("button", { name: "Solicitar propuesta", exact: true })
    .click()
  await expect(page.getByRole("status")).toContainText("Solicitud enviada")
  await seller.goto("/agricultor/negocios")
  const invite = seller.locator(".inquiry-card").filter({ hasText: title })
  await invite.getByRole("button", { name: "Preparar propuesta" }).click()
  const form = seller.locator(".proposal-form")
  await form.getByLabel(/Cantidad \(/).fill("20")
  await form.getByLabel("Precio pactado por unidad (USD)").fill("1.5")
  await form.getByLabel("Entrega / logística (USD)").fill("5")
  await form
    .getByLabel("Válida hasta")
    .fill(new Date(Date.now() + 86400000).toISOString().slice(0, 16))
  await form
    .getByLabel("Inicio del servicio/alquiler/visita")
    .fill(new Date(Date.now() + 172800000).toISOString().slice(0, 16))
  await form
    .getByLabel("Fin del período")
    .fill(new Date(Date.now() + 259200000).toISOString().slice(0, 16))
  await form
    .getByLabel("Condiciones, pago externo y plazo")
    .fill("Pago externo contra entrega del lote identificado.")
  await form
    .getByLabel("Dirección o lugar de entrega / visita")
    .fill("Beneficio en Boconó, Trujillo")
  await form
    .getByLabel("Responsable de la logística")
    .fill("Retira el comprador")
  await form
    .getByLabel("Resultado esperado, calidad, mermas y mediciones")
    .fill("Humedad final medida e informe por lote.")
  await form
    .getByRole("button", { name: "Enviar propuesta", exact: true })
    .click()
  await expect(
    seller.locator(".deal-card").filter({ hasText: title })
  ).toContainText("propuesta")
  await page.goto("/mi-espacio/negocios")
  const deal = page.locator(".deal-card").filter({ hasText: title })
  await expect(deal).toContainText("35.00")
  await deal
    .getByRole("button", { name: "Aceptar propuesta", exact: true })
    .click()
  await expect(deal.locator(".status")).toHaveText("aceptada")
  await page.reload()
  await expect(deal.locator(".status")).toHaveText("aceptada")
  await seller.reload()
  const sold = seller.locator(".deal-card").filter({ hasText: title })
  await sold
    .getByRole("button", { name: "Iniciar trabajo / preparación", exact: true })
    .click()
  await expect(sold.locator(".status")).toHaveText("en_proceso")
  await sold
    .getByLabel("Resultado, mediciones o motivo")
    .fill("Se entregaron 17 kg secos a 11% de humedad, informe por lote.")
  await sold
    .getByRole("button", { name: "Registrar entrega", exact: true })
    .click()
  await expect(sold.locator(".status")).toHaveText("entregada")
  await page.reload()
  await deal
    .getByRole("button", { name: "Confirmar recepción", exact: true })
    .click()
  await expect(deal.locator(".status")).toHaveText("completada")
  await deal.getByText("Historial del acuerdo").click()
  await expect(deal).toContainText("Se entregaron 17 kg secos")
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth
    )
  ).toBe(true)
  await page.screenshot({
    path: `test-results/agreement-${page.viewportSize()?.width}.png`,
    fullPage: true,
  })
  await sellerContext.close()
  await adminContext.close()
})
test("commercial identity and farm evidence stay private; support has an administrative resolution", async ({
  page,
  browser,
}) => {
  const user = await register(page)
  const business = "Beneficio " + unique()
  await page.goto("/agricultor/perfil")
  await page.getByLabel("Nombre comercial").fill(business)
  await page.getByLabel("Documento / RIF (privado)").fill("J-123456789")
  await page
    .getByLabel("Descripción del negocio")
    .fill(
      "Servicio de beneficio y secado del café con identificación de lotes."
    )
  await page
    .getByLabel("Cobertura y zona de servicio")
    .fill("Trujillo y Mérida")
  await page
    .getByLabel("Dirección de verificación (privada)")
    .fill("Dirección privada para verificar identidad")
  await page
    .getByLabel("Evidencia privada (PDF, JPG o PNG)")
    .setInputFiles({
      name: "evidencia.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from("%PDF-1.4\nEvidencia de integración\n%%EOF"),
    })
  await page
    .getByRole("button", { name: "Guardar perfil", exact: true })
    .click()
  await expect(page.getByRole("status")).toContainText("Perfil guardado")
  await page
    .getByRole("button", { name: "Solicitar revisión comercial" })
    .click()
  await expect(page.locator(".notice").first()).toContainText("pendiente")
  const context = await browser.newContext({
      baseURL: "http://localhost:5173",
    }),
    mod = await context.newPage()
  await admin(mod)
  await mod.goto("/admin/verificacion")
  const review = mod.locator(".moderation-card").filter({ hasText: business })
  await review
    .getByLabel("Fundamento")
    .fill("Identidad revisada con los documentos aportados.")
  await review.getByRole("button", { name: "Guardar revisión" }).click()
  await expect(review).toHaveCount(0)
  await page.reload()
  await expect(page.locator(".notice").first()).toContainText("verificado")
  await page.getByRole("link", { name: "Ver mi página pública" }).click()
  await expect(
    page.getByRole("heading", { name: business, exact: true })
  ).toBeVisible()
  await expect(page.locator("main")).not.toContainText("J-123456789")
  await expect(page.locator("main")).not.toContainText("Dirección privada")
  await page.goto("/agricultor/fincas")
  await page
    .getByLabel("Nombre de la finca")
    .fill("Finca de origen " + user.name)
  await page.getByLabel("Localidad", { exact: true }).fill("Boconó")
  await page.getByLabel("Superficie (ha)").fill("4.5")
  await page.getByLabel("Altitud (msnm)").fill("1400")
  await page
    .getByLabel("Descripción pública")
    .fill("Finca cafetera con lotes identificados y acceso previo acuerdo.")
  await page
    .getByLabel("Acceso público orientativo")
    .fill("Vía agrícola, coordinar visita")
  await page
    .getByLabel("Agua y condiciones de uso")
    .fill("Agua de captación con horario acordado")
  await page
    .getByLabel("Dirección precisa (privada)")
    .fill("Coordenadas reservadas para la visita")
  await page.getByRole("button", { name: "Guardar finca", exact: true }).click()
  await expect(page.locator(".inquiry-card")).toContainText("4.500")
  await page.reload()
  await expect(page.locator(".inquiry-card")).toContainText("Finca de origen")
  await page.goto("/agricultor/soporte")
  const subject = "Consulta comercial " + unique()
  await page.getByLabel("Asunto").fill(subject)
  await page
    .getByLabel("Descripción", { exact: true })
    .fill("Necesito una revisión del estado de mi documentación comercial.")
  await page.getByRole("button", { name: "Enviar incidencia" }).click()
  await expect(page.locator(".inquiry-card")).toContainText(subject)
  await mod.goto("/admin/incidencias")
  const ticket = mod.locator(".moderation-card").filter({ hasText: subject })
  await ticket.getByLabel("Estado").selectOption("resuelto")
  await ticket
    .getByLabel("Respuesta", { exact: true })
    .fill("Revisamos la documentación y registramos la respuesta al caso.")
  await ticket.getByRole("button", { name: "Actualizar caso" }).click()
  await page.reload()
  await expect(page.locator(".inquiry-card")).toContainText("resuelto")
  await expect(page.locator(".inquiry-card")).toContainText(
    "Revisamos la documentación"
  )
  await context.close()
})
