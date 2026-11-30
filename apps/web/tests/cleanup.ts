import { readFile } from "node:fs/promises"
import pg from "pg"
import { resolve } from "node:path"
// Only synthetic e2e accounts created by this suite are eligible for deletion.
export default async function cleanup() {
  const text = await readFile(resolve(process.cwd(), "../../.env"), "utf8")
  const url =
    process.env.DATABASE_URL || text.match(/^DATABASE_URL=(.+)$/m)?.[1]?.trim()
  if (!url)
    throw new Error(
      "DATABASE_URL no disponible para limpiar las cuentas sintéticas"
    )
  const pool = new pg.Pool({ connectionString: url })
  const client = await pool.connect()
  try {
    await client.query("BEGIN")
    const { rows } = await client.query(
      "SELECT id FROM users WHERE email ~ '^e2e-[0-9]{13}-[a-z0-9]+@test[.]local$'"
    )
    const ids = rows.map((r) => r.id)
    if (ids.length) {
      const deals="SELECT id FROM deals WHERE buyer_id=ANY($1::uuid[]) OR seller_id=ANY($1::uuid[])"
      await client.query(`DELETE FROM deal_documents WHERE deal_id IN (${deals}) OR document_id IN(SELECT id FROM documents WHERE owner_id=ANY($1::uuid[]))`,[ids])
      await client.query(`DELETE FROM deal_events WHERE deal_id IN (${deals}) OR actor_id=ANY($1::uuid[])`,[ids])
      await client.query(`DELETE FROM tickets WHERE reporter_id=ANY($1::uuid[]) OR deal_id IN (${deals}) OR listing_id IN(SELECT id FROM listings WHERE owner_id=ANY($1::uuid[]))`,[ids])
      await client.query(`DELETE FROM deals WHERE id IN (${deals})`,[ids])
      await client.query('DELETE FROM service_requests WHERE buyer_id=ANY($1::uuid[]) OR listing_id IN(SELECT id FROM listings WHERE owner_id=ANY($1::uuid[]))',[ids])
      for(const table of ['business_profiles','farms','documents'])await client.query(`DELETE FROM ${table} WHERE owner_id=ANY($1::uuid[])`,[ids])
      for(const table of ['notifications','mail_outbox','account_tokens','quotas'])await client.query(`DELETE FROM ${table} WHERE user_id=ANY($1::uuid[])`,[ids])
      await client.query('DELETE FROM blocks WHERE user_id=ANY($1::uuid[]) OR blocked_id=ANY($1::uuid[])',[ids])
      await client.query('DELETE FROM activity_events WHERE actor_id=ANY($1::uuid[]) OR listing_id IN(SELECT id FROM listings WHERE owner_id=ANY($1::uuid[]))',[ids])
      await client.query(
        "DELETE FROM replies WHERE author_id=ANY($1::uuid[]) OR inquiry_id IN(SELECT id FROM inquiries WHERE sender_id=ANY($1::uuid[]) OR recipient_id=ANY($1::uuid[]))",
        [ids]
      )
      await client.query(
        "DELETE FROM inquiries WHERE sender_id=ANY($1::uuid[]) OR recipient_id=ANY($1::uuid[])",
        [ids]
      )
      await client.query(
        "DELETE FROM favorites WHERE user_id=ANY($1::uuid[]) OR listing_id IN(SELECT id FROM listings WHERE owner_id=ANY($1::uuid[]))",
        [ids]
      )
      await client.query(
        "DELETE FROM audit WHERE actor_id=ANY($1::uuid[]) OR entity_id=ANY($1::uuid[]::text[]) OR entity_id IN(SELECT id::text FROM listings WHERE owner_id=ANY($1::uuid[]))",
        [ids]
      )
      await client.query(
        "DELETE FROM listings WHERE owner_id=ANY($1::uuid[])",
        [ids]
      )
      await client.query(
        "DELETE FROM requests WHERE owner_id=ANY($1::uuid[])",
        [ids]
      )
      await client.query("DELETE FROM media WHERE owner_id=ANY($1::uuid[])", [
        ids,
      ])
      await client.query("DELETE FROM users WHERE id=ANY($1::uuid[])", [ids])
    }
    await client.query("COMMIT")
  } catch (e) {
    await client.query("ROLLBACK")
    throw e
  } finally {
    client.release()
    await pool.end()
  }
}
