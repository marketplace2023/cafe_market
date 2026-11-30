import { readyRuntime } from "../lib/runtime.js"

const runtime = readyRuntime(() => import("../../apps/api/dist/netlify-api.js"))

export const config = {
  path: [
    "/api",
    "/api/*",
    "/uploads/*",
    "/sitemap.xml",
    "/robots.txt",
    "/anuncios/:slug",
  ],
}

export default async function handler(
  request: Request,
  context: { ip: string }
) {
  try {
    const { app } = await runtime()
    return await app.fetch(request, {
      netlify: {
        clientIp: context.ip,
        requestOrigin: new URL(request.url).origin,
      },
    })
  } catch (error) {
    console.error(
      JSON.stringify({
        event: "netlify_api_unavailable",
        code: (error as { code?: string }).code || "configuration",
      })
    )
    return Response.json(
      { message: "CaféMarket no está disponible temporalmente." },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    )
  }
}
