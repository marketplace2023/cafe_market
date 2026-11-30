import { serve } from "@hono/node-server"
import { app } from "./app.js"
import { env } from "./env.js"
import { pool } from "./db/connection.js"
import { checkProduction } from "./production.js"
import { deliverMail } from "./services.js"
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
