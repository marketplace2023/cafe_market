import pg from "pg"
import { neonConfig, Pool as WebSocketPool } from "@neondatabase/serverless"
import WebSocket from "ws"
import { env } from "../env.js"

export type DbQuery = {
  query<T extends pg.QueryResultRow = pg.QueryResultRow>(
    sql: string,
    params?: unknown[]
  ): Promise<{ rows: T[]; rowCount: number | null }>
}
type DbClient = DbQuery & { release(): void }
type DbPool = DbQuery & { connect(): Promise<DbClient>; end(): Promise<void> }

const useWebSocket =
  process.env.CAFEMARKET_DB_TRANSPORT === "websocket" ||
  (env.netlify &&
    !env.netlifyDev &&
    !process.env.DATABASE_URL &&
    Boolean(process.env.NETLIFY_DB_URL))
const options = {
  connectionString: env.databaseUrl,
  max: env.netlify ? 3 : 10,
  connectionTimeoutMillis: useWebSocket ? 15000 : 8000,
}
if (useWebSocket && typeof globalThis.WebSocket === "undefined")
  neonConfig.webSocketConstructor = WebSocket
const driver = useWebSocket ? new WebSocketPool(options) : new pg.Pool(options)
driver.on("error", (error: Error) =>
  console.error(
    JSON.stringify({
      event: "database_pool_error",
      code: (error as NodeJS.ErrnoException).code || "internal",
    })
  )
)
export const pool: DbPool = driver
export async function query<T extends pg.QueryResultRow = pg.QueryResultRow>(
  sql: string,
  params: unknown[] = []
): Promise<T[]> {
  return (await pool.query<T>(sql, params)).rows
}
export async function transaction<T>(
  fn: (client: DbClient) => Promise<T>
): Promise<T> {
  const client = await pool.connect()
  try {
    await client.query("BEGIN")
    const result = await fn(client)
    await client.query("COMMIT")
    return result
  } catch (e) {
    await client.query("ROLLBACK")
    throw e
  } finally {
    client.release()
  }
}
