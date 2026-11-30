import { serve } from "@hono/node-server"
import { config } from "dotenv"
import { fileURLToPath } from "node:url"

config({
  path: fileURLToPath(new URL("../../../.env", import.meta.url)),
  quiet: true,
})
const [{ app }, { env }, { pool }, { checkProduction }, { deliverMail }] =
  await Promise.all([
    import("./app.js"),
    import("./env.js"),
    import("./db/connection.js"),
    import("./production.js"),
    import("./services.js"),
  ])
await checkProduction()
const mailTimer = setInterval(() => {
  void deliverMail().catch(() => console.error("Mail worker failed"))
}, 15000)
mailTimer.unref()
const server = serve({ fetch: app.fetch, port: env.port }, (info) =>
  console.log(`CaféMarket API: http://localhost:${info.port}`)
)
for (const signal of ["SIGINT", "SIGTERM"] as const)
  process.on(signal, () => {
    server.close(async () => {
      await pool.end()
      process.exit(0)
    })
  })
