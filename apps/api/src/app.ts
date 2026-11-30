import { Hono } from "hono"
import { HTTPException } from "hono/http-exception"
import { bodyLimit } from "hono/body-limit"
import { secureHeaders } from "hono/secure-headers"
import { serveStatic } from "@hono/node-server/serve-static"
import { randomUUID } from "node:crypto"
import { relative, resolve } from "node:path"
import { digest, loadSession, requireUser, type AppEnv } from "./auth.js"
import { routes } from "./routes.js"
import { env, apiRoot } from "./env.js"
import { query } from "./db/connection.js"
import { seo } from "./seo.js"
import { commerce } from "./commerce.js"
import { platform } from "./platform.js"
import { quota } from "./services.js"
import { runtime } from "./runtime.js"
import { inMaintenance } from "./maintenance.js"
import { loadFile, saveFile } from "./storage.js"
import { farms } from "./farms.js"
export const app = new Hono<AppEnv>()
app.use("*", secureHeaders())
app.use(
  "/api/*",
  bodyLimit({
    maxSize: (env.uploadLimitMiB + 1) * 1024 * 1024,
    onError: (c) =>
      c.json(
        { message: `El archivo supera el límite de ${env.uploadLimitMiB} MB` },
        413
      ),
  })
)
app.use("/api/*", async (c, next) => {
  if (!["GET", "HEAD", "OPTIONS"].includes(c.req.method)) {
    const origin = c.req.header("Origin")
    const allowedOrigin = env.netlifyDev
      ? c.env?.netlify?.requestOrigin || env.origin
      : env.origin
    if (origin && origin !== allowedOrigin)
      throw new HTTPException(403, { message: "Origen no autorizado" })
    if (c.req.header("Sec-Fetch-Site") === "cross-site")
      throw new HTTPException(403, {
        message: "Solicitud externa no autorizada",
      })
  }
  if (inMaintenance() && !["GET", "HEAD", "OPTIONS"].includes(c.req.method))
    throw new HTTPException(503, {
      message: "El sitio está en mantenimiento. Intenta más tarde.",
    })
  c.header("Cache-Control", "no-store")
  c.set("user", await loadSession(c))
  if (inMaintenance() && !["GET", "HEAD", "OPTIONS"].includes(c.req.method))
    throw new HTTPException(503, {
      message: "El sitio está en mantenimiento. Intenta más tarde.",
    })
  const requestId = randomUUID()
  c.header("X-Request-ID", requestId)
  runtime.requests++
  const start = Date.now()
  const write = !["GET", "HEAD", "OPTIONS"].includes(c.req.method)
  if (write) runtime.activeWrites++
  try {
    await next()
  } finally {
    if (write) runtime.activeWrites--
    if (c.res.status >= 500) {
      runtime.failures++
      console.error(
        JSON.stringify({
          event: "request_failed",
          requestId,
          path: c.req.path,
          method: c.req.method,
          status: c.res.status,
          durationMs: Date.now() - start,
        })
      )
    }
  }
})
const attempts = new Map<string, { count: number; until: number }>()
const limitedAuthRoutes = new Set([
  "/api/auth/login",
  "/api/auth/register",
  "/api/auth/forgot-password",
  "/api/auth/consume-token",
  "/api/auth/send-verification",
])
app.use("/api/auth/*", async (c, next) => {
  if (c.req.method !== "POST" || !limitedAuthRoutes.has(c.req.path))
    return next()
  const reject = () => {
    c.header("Retry-After", "60")
    throw new HTTPException(429, {
      message: "Demasiados intentos. Intenta en un minuto.",
    })
  }
  if (env.netlify) {
    const [rate] = await query<{ attempts: number }>(
      `INSERT INTO auth_rate_limits(client_hash,route,bucket)
       VALUES($1,$2,date_trunc('minute',now()))
       ON CONFLICT (client_hash,route,bucket) DO UPDATE
       SET attempts=LEAST(auth_rate_limits.attempts+1,31)
       RETURNING attempts`,
      [digest(c.env?.netlify?.clientIp || "unknown"), c.req.path]
    )
    if (rate!.attempts > 30) reject()
    return next()
  }
  const socket =
    (c.env as { incoming?: { socket?: { remoteAddress?: string } } })?.incoming
      ?.socket?.remoteAddress || "local"
  const key = socket + ":" + c.req.path
  const now = Date.now()
  for (const [k, v] of attempts) if (v.until < now) attempts.delete(k)
  const rate = attempts.get(key) || { count: 0, until: now + 60000 }
  if (rate.count >= 30) reject()
  rate.count++
  attempts.set(key, rate)
  await next()
})
app.post("/api/media", async (c) => {
  const u = requireUser(c)
  await quota(u.id, "media", 50)
  const [{ n }] = await query(
    "SELECT count(*)::int AS n FROM media WHERE owner_id=$1",
    [u.id]
  )
  if (n >= 200)
    throw new HTTPException(429, {
      message: "Alcanzaste el límite de imágenes de tu cuenta",
    })
  const body = await c.req.parseBody()
  const file = body.file
  if (
    !file ||
    typeof file === "string" ||
    Array.isArray(file) ||
    !("arrayBuffer" in file)
  )
    throw new HTTPException(400, { message: "Selecciona una imagen" })
  if (file.size < 12)
    throw new HTTPException(400, { message: "Imagen vacía o incompleta" })
  if (file.size > env.uploadLimitMiB * 1024 * 1024)
    throw new HTTPException(413, {
      message: `La imagen supera ${env.uploadLimitMiB} MB`,
    })
  const bytes = Buffer.from(await file.arrayBuffer())
  let ext = ""
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) ext = "jpg"
  if (
    bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
  )
    ext = "png"
  if (
    bytes.toString("ascii", 0, 4) === "RIFF" &&
    bytes.toString("ascii", 8, 12) === "WEBP"
  )
    ext = "webp"
  if (!ext)
    throw new HTTPException(400, {
      message: "Solo se permiten archivos JPG, PNG o WebP válidos",
    })
  const name = randomUUID() + "." + ext
  await saveFile("uploads", name, bytes)
  const path = "/uploads/" + name
  await query("INSERT INTO media(path,owner_id) VALUES($1,$2)", [path, u.id])
  return c.json({ url: path }, 201)
})
app.route("/api", farms)
app.route("/api", platform)
app.route("/api", commerce)
app.route("/api", routes)
app.all("/api/*", (c) => c.json({ message: "Ruta no encontrada" }, 404))
if (env.netlify)
  app.get("/uploads/:name", async (c) => {
    const name = c.req.param("name")
    const extension = name.match(/^[a-f0-9-]{36}\.(jpg|png|webp)$/)?.[1]
    if (!extension) return c.notFound()
    const body = await loadFile("uploads", name)
    if (!body) return c.notFound()
    return c.body(body, 200, {
      "Content-Type": extension === "jpg" ? "image/jpeg" : "image/" + extension,
      "Cache-Control": "public, max-age=86400",
    })
  })
else
  app.use(
    "/uploads/*",
    serveStatic({
      root: relative(process.cwd(), env.uploads).replaceAll("\\", "/"),
      rewriteRequestPath: (p) => p.replace(/^\/uploads/, ""),
      onFound: (_path, c) => {
        c.header("X-Content-Type-Options", "nosniff")
        c.header("Cache-Control", "public, max-age=86400")
      },
    })
  )
app.get("/uploads/*", (c) => c.notFound())
app.route("/", seo)
for (const prefix of ["/mi-espacio", "/agricultor", "/admin"]) {
  app.use(prefix + "/*", async (c, next) => {
    c.header("X-Robots-Tag", "noindex, nofollow")
    await next()
  })
}
if (env.production && !env.netlify) {
  const webRoot = relative(
    process.cwd(),
    resolve(apiRoot, "../web/dist")
  ).replaceAll("\\", "/")
  app.use("*", serveStatic({ root: webRoot }))
  app.get("*", serveStatic({ path: webRoot + "/index.html" }))
}
app.onError((e, c) => {
  if (e instanceof HTTPException)
    return c.json({ message: e.message }, e.status)
  console.error(
    JSON.stringify({
      event: "api_error",
      code: (e as { code?: string }).code || "internal",
    })
  )
  return c.json(
    { message: "Ocurrió un error en el servidor. Intenta de nuevo." },
    500
  )
})
