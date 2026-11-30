import { expect, test } from "@playwright/test"

test("admin summary shows database totals and opens its review queue filters", async ({
  page,
}) => {
  expect((await page.request.get("/api/admin/summary")).status()).toBe(401)
  await page.goto("/admin")
  await expect(page).toHaveURL(/\/admin\/login$/)
  await page.getByLabel("Correo electrónico").fill("admin@cafemarket.local")
  await page.getByLabel("Contraseña", { exact: true }).fill("CafeLocal2026!")
  const loadSummary = page.waitForResponse(
    (response) => response.url().endsWith("/api/admin/summary") && response.ok()
  )
  await page.getByRole("button", { name: "Entrar", exact: true }).click()
  const summary = await (await loadSummary).json()
  await expect(
    page.getByRole("heading", { name: "Control del marketplace" })
  ).toBeVisible()
  const queue = page.getByRole("region", { name: "Cola de revisión" })
  const publications = queue.getByRole("link", {
    name: /Publicaciones pendientes/,
  })
  await expect(publications).toContainText(String(summary.pendingListings))
  await expect(
    page.getByRole("heading", { name: "Publicaciones por categoría" })
  ).toBeVisible()
  expect(
    summary.byCategory.reduce(
      (total: number, row: { total: number }) => total + row.total,
      0
    )
  ).toBe(summary.published)
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth
    )
  ).toBe(true)

  const pendingResponse = page.waitForResponse(
    (response) =>
      response.url().endsWith("/api/admin/listings?status=pendiente") &&
      response.ok()
  )
  await publications.click()
  expect(
    (await (await pendingResponse).json()).every(
      (row: { status: string }) => row.status === "pendiente"
    )
  ).toBe(true)
  await expect(
    page
      .getByRole("navigation", { name: "Filtrar publicaciones" })
      .getByRole("link", { name: "Pendientes" })
  ).toHaveAttribute("aria-current", "page")
  await page.goBack()

  const incidentsResponse = page.waitForResponse(
    (response) =>
      response.url().endsWith("/api/admin/tickets?status=abiertas") &&
      response.ok()
  )
  await queue.getByRole("link", { name: /Incidencias abiertas/ }).click()
  expect(
    (await (await incidentsResponse).json()).every(
      (row: { status: string }) => row.status !== "resuelto"
    )
  ).toBe(true)
  await expect(
    page
      .getByRole("navigation", { name: "Filtrar incidencias" })
      .getByRole("link", { name: "Abiertas" })
  ).toHaveAttribute("aria-current", "page")
})

test("the farmer portal keeps its own navigation and rejects other roles at sign-in", async ({
  page,
}) => {
  await page.goto("/")
  const mobileMenu = page.getByRole("button", { name: "Abrir menú" })
  if (await mobileMenu.isVisible()) await mobileMenu.click()
  await page
    .getByRole("navigation", { name: "Navegación principal" })
    .getByRole("link", { name: "Panel agricultor" })
    .click()
  await expect(page).toHaveURL(/\/agricultor\/login$/)
  await expect(
    page.getByRole("heading", { name: "Panel agricultor" })
  ).toBeVisible()

  const email = page.getByLabel("Correo electrónico")
  await email.fill("comprador@cafemarket.local")
  await page.getByLabel("Contraseña", { exact: true }).fill("CafeLocal2026!")
  const enter = page.getByRole("button", { name: "Entrar", exact: true })
  await enter.click()
  await expect(page.getByRole("alert")).toContainText(
    "requiere una cuenta de agricultor"
  )
  expect(await (await page.request.get("/api/auth/me")).json()).toBeNull()

  await email.fill("productor@cafemarket.local")
  await enter.click()
  await expect(page).toHaveURL(/\/agricultor$/)
  const panelMenu = page.getByRole("button", { name: "Abrir menú" })
  if (await panelMenu.isVisible()) await panelMenu.click()
  const nav = page.getByRole("navigation", { name: "Panel agricultor" })
  await expect(nav.getByRole("link", { name: "Mis anuncios" })).toBeVisible()
  await nav.getByRole("link", { name: "Mis fincas" }).click()
  await expect(page.getByRole("heading", { name: "Mis fincas" })).toBeVisible()
  await expect(page).toHaveURL(/\/agricultor\/fincas$/)
  await page.reload()
  await expect(page.getByRole("heading", { name: "Mis fincas" })).toBeVisible()
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth
    )
  ).toBe(true)

  await page.goto("/admin/usuarios")
  await expect(page).toHaveURL(/\/admin\/login$/)
  await expect(
    page.getByRole("button", { name: "Crear una cuenta nueva" })
  ).toHaveCount(0)
  expect((await page.request.get("/api/admin/users")).status()).toBe(403)
})
