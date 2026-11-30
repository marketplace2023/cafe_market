import { readyRuntime } from "../lib/runtime.js"

const load = () => import("../../apps/api/dist/netlify-mail.js")
const runtime = readyRuntime(load)

export const config = { schedule: "* * * * *" }

export default async function handler() {
  const { mailEnabled } = await load()
  const cleanRateLimits = new Date().getUTCMinutes() === 0
  if (!mailEnabled() && !cleanRateLimits)
    return new Response(null, { status: 204 })

  const { deliverMail, query } = await runtime()
  if (cleanRateLimits)
    await query(
      "DELETE FROM auth_rate_limits WHERE bucket < now() - interval '1 day'"
    )
  await deliverMail()
  return new Response(null, { status: 204 })
}
