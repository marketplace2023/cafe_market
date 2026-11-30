import { test, expect } from "@playwright/test"
import { resolve } from "node:path"
const password = "PruebaSegura2026!"
const unique = () =>
  `e2e-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
async function register(
  page: import("@playwright/test").Page,
  role = "productor"
) {
  const name = unique(),
    email = name + "@test.local"
  const response = await page.request.post("/api/auth/register", {
    data: { name, email, password, role,policyAccepted:true },
  })
  expect(response.status()).toBe(201)
  return { name, email, password }
}

test("product opens as a database-backed page with shareable URL and not-found state", async ({
  page,
}) => {
  const errors: string[] = []
  page.on("pageerror", (e) => errors.push(e.message))
  // Parallel suites publish newer offers, so locate the seed offer by search.
  await page.goto("/marketplace?q=Caturra")
  const card = page
    .locator(".listing-card")
    .filter({ hasText: "Café verde de altura · Caturra" })
    .first()
  const title = await card.locator(".listing-title").innerText()
  await card.locator(".listing-title").click()
  await expect(page).toHaveURL(/\/anuncios\//)
  await expect(
    page.getByRole("heading", { name: title, exact: true })
  ).toBeVisible()
  await expect(page.getByRole("dialog")).toHaveCount(0)
  await expect(
    page.getByRole("heading", { name: "Características y condiciones" })
  ).toBeVisible()
  const url = page.url()
  await page.reload()
  await expect(
    page.getByRole("heading", { name: title, exact: true })
  ).toBeVisible()
  expect(page.url()).toBe(url)
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth
    )
  ).toBe(true)
  await page.screenshot({
    path: `test-results/product-${page.viewportSize()?.width}.png`,
    fullPage: true,
  })
  await page.goto("/anuncios/no-existe-este-producto")
  await expect(
    page.getByRole("heading", { name: "Publicación no disponible" })
  ).toBeVisible()
  await page.getByRole("link", { name: "Volver al catálogo" }).click()
  await expect(page).toHaveURL(/\/marketplace/)
  expect(errors).toEqual([])
})

test("register through UI, centered dialog, persistent favorites and logout", async ({
  page,
  browser,
}) => {
  const email = unique() + "@test.local"
  await page.goto("/")
  await page
    .getByRole("button", { name: "Quiero ofrecer", exact: true })
    .click()
  const dialog = page.getByRole("dialog")
  await expect(dialog).toBeVisible()
  const box = await dialog.boundingBox()
  const viewport = page.viewportSize()!
  expect(Math.abs(box!.x + box!.width / 2 - viewport.width / 2)).toBeLessThan(2)
  await dialog.getByRole("button", { name: "Crear una cuenta nueva" }).click()
  await dialog.getByLabel("Nombre o negocio").fill("Productor de integración")
  await dialog.getByLabel("Correo electrónico").fill(email)
  await dialog.getByLabel("Contraseña", { exact: true }).fill(password)
  await dialog.getByRole('checkbox').check()
  await dialog.getByRole("button", { name: "Crear mi cuenta" }).click()
  await expect(
    page.getByRole("heading", { name: "Hola, Productor de integración." })
  ).toBeVisible()
  const cookies = await page.context().cookies()
  expect(cookies.find((c) => c.name === "cafe_session")?.httpOnly).toBe(true)
  await page.goto("/marketplace?q=Caturra")
  const first = page
    .locator(".listing-card")
    .filter({ hasText: "Café verde de altura · Caturra" })
    .first()
  const title = await first.locator(".listing-title").innerText()
  await first.getByRole("button", { name: /Guardar en favoritos:/ }).click()
  await page.getByRole("button", { name: "Ver favoritos, 1 guardados" }).click()
  await expect(page.locator(".listing-card")).toHaveCount(1)
  await page.reload()
  await expect(page.locator(".listing-card")).toHaveCount(1)
  const other = await browser.newContext()
  await other.request.post("http://localhost:5173/api/auth/login", {
    data: { email, password },
  })
  const response = await other.request.get(
    "http://localhost:5173/api/favorites/listings"
  )
  const items = await response.json()
  expect(items[0].title).toBe(title)
  await other.close()
  await page.goto("/mi-espacio")
  await Promise.all([
    page.waitForResponse((r) => r.url().endsWith("/api/auth/logout")),
    page.getByRole("button", { name: "Cerrar sesión", exact: true }).click(),
  ])
  await expect(
    page.request.get("/api/auth/me").then((r) => r.json())
  ).resolves.toBeNull()
})

test("real photo upload, publication, administrative approval, edit and state lifecycle", async ({
  page,
  browser,
}) => {
  const account = await register(page)
  await page.goto("/agricultor/anuncios")
  await page.getByRole("button", { name: "Crear anuncio", exact: true }).click()
  const dialog = page.getByRole("dialog")
  const title = "Secado de café " + account.name
  await dialog
    .getByLabel("Categoría", { exact: true })
    .selectOption("servicios")
  await dialog.getByLabel("Título del anuncio").fill(title)
  await dialog.getByLabel("Precio en USD").fill("0.5")
  await dialog.getByLabel('Capacidad por período',{exact:true}).fill('500')
  await dialog.getByLabel("Municipio / localidad").fill("Boconó")
  await dialog.locator('select[name="region"]').selectOption("Trujillo")
  await dialog.getByLabel("Capacidad y disponibilidad").fill("500 kg por ciclo")
  await dialog
    .getByLabel("Características y condiciones")
    .fill("Lotes separados, previa reserva")
  await dialog
    .getByLabel("Descripción", { exact: true })
    .fill("Servicio de secado de café con control de humedad por lote.")
  await dialog
    .locator('input[name="photos"]')
    .setInputFiles(resolve("public/images/drying.jpg"))
  await dialog.getByRole("checkbox").check()
  await dialog
    .getByRole("button", { name: "Enviar a revisión", exact: true })
    .click()
  const row = page.locator(".panel-row").filter({ hasText: title })
  await expect(row).toContainText("pendiente")
  await row.getByRole("button", { name: "Ver ficha" }).click()
  const url = page.url()
  await expect(
    page.getByRole("heading", { name: title, exact: true })
  ).toBeVisible()
  const image = page.locator(".product-gallery>img")
  await expect(image).toHaveAttribute("src", /^\/uploads\//)
  await expect
    .poll(() =>
      image.evaluate(
        (img: HTMLImageElement) => img.complete && img.naturalWidth > 0
      )
    )
    .toBe(true)
  const moderator = await browser.newPage()
  await moderator.goto("http://localhost:5173/admin/anuncios")
  await expect(moderator).toHaveURL(/\/admin\/login$/)
  await moderator.getByLabel("Correo electrónico").fill("admin@cafemarket.local")
  await moderator.getByLabel("Contraseña", { exact: true }).fill("CafeLocal2026!")
  await moderator.getByRole("button", { name: "Entrar", exact: true }).click()
  await expect(moderator).toHaveURL(/\/admin\/anuncios$/)
  await expect(moderator.getByRole("heading", { name: "Publicaciones", exact: true })).toBeVisible()
  if (await moderator.getByRole("button", { name: "Abrir menú" }).isVisible())
    await moderator.getByRole("button", { name: "Abrir menú" }).click()
  const adminMenu = moderator.getByRole("navigation", { name: "Panel administrador" })
  await expect(adminMenu.getByRole("link", { name: "Publicaciones" })).toHaveAttribute("aria-current", "page")
  const closeMenu = moderator.getByRole("button", { name: "Cerrar menú" })
  if (await closeMenu.isVisible()) await closeMenu.click()
  const moderation = moderator
    .getByRole("table", { name: "Publicaciones de CaféMarket" })
    .getByRole("row")
    .filter({ hasText: title })
  await expect(moderation).toContainText("Pendiente")
  const review = moderation.getByRole("button", { name: /^Revisar/ })
  const reviewDialog = moderator.getByRole("dialog", { name: title })
  await review.click()
  await expect(reviewDialog).toBeVisible()
  await reviewDialog.getByRole("button", { name: "Cancelar" }).click()
  await expect(review).toBeFocused()
  await review.click()
  await reviewDialog.getByRole("button", { name: "Aplicar decisión" }).click()
  await expect(reviewDialog).toHaveCount(0)
  await expect(moderation.locator(".status")).toHaveText("Activo")
  const publicPage = await browser.newPage()
  await publicPage.goto(url)
  await expect(
    publicPage.getByRole("heading", { name: title, exact: true })
  ).toBeVisible()
  await page.goto("/agricultor/anuncios")
  await expect(row).toContainText("activo")
  await row.getByRole("button", { name: "Editar", exact: true }).click()
  await expect(dialog.getByLabel("Título del anuncio")).toHaveValue(title)
  await dialog.getByLabel("Precio en USD").fill("0.6")
  await dialog.getByRole("checkbox").check()
  await dialog
    .getByRole("button", { name: "Enviar a revisión", exact: true })
    .click()
  await expect(row).toContainText("pendiente")
  await publicPage.reload()
  await expect(
    publicPage.getByRole("heading", { name: "Publicación no disponible" })
  ).toBeVisible()
  await moderator.reload()
  await review.click()
  await reviewDialog.getByRole("button", { name: "Aplicar decisión" }).click()
  await page.reload()
  await expect(row).toContainText("activo")
  await row.getByRole("button", { name: "Pausar", exact: true }).click()
  await expect(row).toContainText("pausado")
  await row.getByRole("button", { name: "Reactivar", exact: true }).click()
  await expect(row).toContainText("activo")
  await row.getByRole("button", { name: "Cerrar", exact: true }).click()
  await expect(row).toContainText("cerrado")
  await publicPage.reload()
  await expect(publicPage.locator(".notice").first()).toContainText("cerrado")
  await moderator.close()
  await publicPage.close()
})

test("purchase request, inquiry and private reply between two real accounts", async ({
  page,
  browser,
}) => {
  const buyer = await register(page, "comprador")
  const title = "Busco semilla " + buyer.name
  await page.goto("/mi-espacio")
  await page
    .getByRole("button", {
      name: "Gestionar solicitudes de compra",
      exact: true,
    })
    .click()
  await expect(page).toHaveURL(/\/mi-espacio\/solicitudes$/)
  await page
    .getByRole("button", { name: "Publicar solicitud", exact: true })
    .click()
  const dialog = page.getByRole("dialog")
  await dialog.getByLabel("¿Qué buscas?").fill(title)
  await dialog.getByLabel("Ubicación").fill("Sanare, Lara")
  await dialog.getByLabel("Cantidad y unidad").fill("25 kg")
  await dialog.getByLabel("Presupuesto y unidad").fill("USD 18 / kg")
  await dialog
    .getByLabel("Detalles")
    .fill("Solicito semilla con procedencia y fecha de cosecha declaradas.")
  await dialog
    .getByRole("button", { name: "Publicar solicitud", exact: true })
    .click()
  const card = page.locator(".request-card").filter({ hasText: title })
  await expect(card).toBeVisible()
  await card.getByRole("button", { name: "Ver solicitud" }).click()
  await expect(page).toHaveURL(/\/solicitudes\//)
  const context = await browser.newContext()
  const seller = await context.newPage()
  await register(seller)
  await seller.goto("http://localhost:5173/mi-espacio")
  await seller
    .getByRole("button", {
      name: "Ver solicitudes de compradores",
      exact: true,
    })
    .click()
  await seller
    .locator(".request-card")
    .filter({ hasText: title })
    .getByRole("button", { name: "Ver solicitud" })
    .click()
  await seller
    .getByLabel("Tu consulta")
    .fill("Tengo semilla disponible de origen declarado, conversemos.")
  await seller
    .getByRole("button", { name: "Enviar consulta", exact: true })
    .click()
  await expect(seller.getByRole("status")).toContainText("Consulta enviada")
  await page.goto("/mi-espacio")
  const thread = page.locator(".inquiry-card").filter({ hasText: title })
  await expect(thread).toContainText("Tengo semilla disponible")
  await thread
    .getByRole("textbox")
    .fill("Gracias, necesito conocer la fecha de cosecha.")
  await thread.getByRole("button", { name: "Responder" }).click()
  await expect(thread).toContainText("Gracias, necesito conocer")
  await seller.goto("http://localhost:5173/mi-espacio")
  await expect(seller.locator(".inquiry-card")).toContainText(
    "Gracias, necesito conocer"
  )
  await page
    .locator(".panel-row")
    .filter({ hasText: title })
    .getByRole("button", { name: "Cerrar solicitud" })
    .click()
  await expect(
    page.locator(".panel-row").filter({ hasText: title })
  ).toContainText("cerrado")
  await context.close()
})

test("category directory explains all six categories and links to the matching offers", async ({
  page,
}) => {
  await page.goto("/")
  await page
    .getByRole("button", { name: "Ver todas las categorías", exact: true })
    .click()
  await expect(page).toHaveURL(/\/categorias$/)
  await expect(
    page.getByRole("heading", { name: "Todas las categorías", exact: true })
  ).toBeVisible()
  await expect(page.locator(".category-directory-card")).toHaveCount(6)
  const choices = [
    { id: "cafe", name: "Café en grano", action: "Ver ofertas de café" },
    {
      id: "semillas",
      name: "Semillas y viveros",
      action: "Ver semillas y plantas",
    },
    {
      id: "terrenos",
      name: "Fincas y terrenos",
      action: "Ver fincas y terrenos",
    },
    {
      id: "servicios",
      name: "Servicios cafeteros",
      action: "Ver servicios cafeteros",
    },
    { id: "equipos", name: "Maquinaria", action: "Ver maquinaria" },
    { id: "insumos", name: "Insumos", action: "Ver insumos" },
  ]
  for (const choice of choices) {
    const card = page.locator(".category-directory-card").filter({
      has: page.getByRole("heading", { name: choice.name, exact: true }),
    })
    await expect(
      card.locator(".category-directory-content > p")
    ).not.toBeEmpty()
    await expect(card.locator(".category-examples li")).toHaveCount(3)
    await card.getByRole("link", { name: choice.action, exact: true }).click()
    await expect(page).toHaveURL(
      new RegExp("/marketplace\\?categoria=" + choice.id + "$")
    )
    await expect(
      page.getByRole("heading", { name: choice.name, exact: true })
    ).toBeVisible()
    await expect(page.locator(".listing-card").first()).toBeVisible()
    const labels = await page
      .locator(".listing-card .listing-label")
      .allTextContents()
    expect(labels.every((label) => label === choice.name)).toBe(true)
    await page.reload()
    await expect(
      page.getByRole("heading", { name: choice.name, exact: true })
    ).toBeVisible()
    await expect(page.locator(".listing-card").first()).toBeVisible()
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth
      )
    ).toBe(true)
    await page.goBack()
    await expect(
      page.getByRole("heading", { name: "Todas las categorías", exact: true })
    ).toBeVisible()
  }
  await page.reload()
  await expect(page.locator(".category-directory-card")).toHaveCount(6)
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth
    )
  ).toBe(true)
  await page
    .locator(".category-directory img")
    .evaluateAll((images) => images.forEach((img) => (img.loading = "eager")))
  await expect
    .poll(() =>
      page
        .locator(".category-directory img")
        .evaluateAll((images) =>
          images.every((img) => img.complete && img.naturalWidth > 0)
        )
    )
    .toBe(true)
  await page.screenshot({
    path: `test-results/categories-page-${page.viewportSize()?.width}.png`,
    fullPage: true,
  })
})

test("purchase requests are private and absent from the public site", async ({
  page,
}) => {
  const requests: string[] = []
  page.on("request", (r) => {
    if (new URL(r.url()).pathname === "/api/requests") requests.push(r.url())
  })
  await page.goto("/")
  await expect(page.locator(".category-card").first()).toBeVisible()
  await expect(page.locator(".request-preview")).toHaveCount(0)
  await expect(
    page
      .getByRole("navigation")
      .getByRole("button", { name: "Solicitudes de compra" })
  ).toHaveCount(0)
  await expect(
    page
      .locator("footer")
      .getByRole("button", { name: "Solicitudes de compra" })
  ).toHaveCount(0)
  expect(requests).toEqual([])
  expect((await page.request.get("/api/requests")).status()).toBe(401)
  await page.goto("/solicitudes")
  await expect(page).toHaveURL(/\/mi-espacio\/solicitudes$/)
  await expect(
    page.getByText(
      "Esta sección pertenece al panel de compradores y vendedores.",
      { exact: false }
    )
  ).toBeVisible()
  await expect(page.locator(".request-card")).toHaveCount(0)
  await page
    .getByRole("button", { name: "Iniciar sesión", exact: true })
    .click()
  const dialog = page.getByRole("dialog")
  await dialog
    .getByLabel("Correo electrónico")
    .fill("comprador@cafemarket.local")
  await dialog.getByLabel("Contraseña", { exact: true }).fill("CafeLocal2026!")
  await dialog.getByRole("button", { name: "Entrar", exact: true }).click()
  await expect(
    page.getByRole("heading", {
      name: "Mis solicitudes de compra",
      exact: true,
    })
  ).toBeVisible()
  await expect(page).toHaveURL(/\/mi-espacio\/solicitudes$/)
  expect((await page.request.get("/api/requests")).status()).toBe(200)
  const response = await page.request.get("/api/auth/me")
  const user = await response.json()
  const own = await (await page.request.get("/api/requests")).json()
  expect(own.every((r: { ownerId: string }) => r.ownerId === user.id)).toBe(
    true
  )
  await page.goto("/mi-espacio")
  await page.getByRole("button", { name: "Cerrar sesión", exact: true }).click()
  await expect(page).toHaveURL("http://localhost:5173/")
  await page.goto(
    "/mi-espacio/solicitudes/00000000-0000-4000-8000-000000000000"
  )
  await expect(
    page.getByRole("button", { name: "Iniciar sesión", exact: true })
  ).toBeVisible()
  expect(
    (
      await page.request.get(
        "/api/requests/00000000-0000-4000-8000-000000000000"
      )
    ).status()
  ).toBe(401)
})
