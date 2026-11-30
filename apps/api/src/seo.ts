import { Hono } from "hono"
import { readFile } from "node:fs/promises"
import { resolve } from "node:path"
import { query } from "./db/connection.js"
import { apiRoot, env } from "./env.js"
const escape = (v: string) =>
  v
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
export const seo = new Hono()
seo.get("/robots.txt", (c) =>
  c.text(
    "User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /mi-espacio\nDisallow: /agricultor\nDisallow: /admin\nDisallow: /recuperar\nDisallow: /verificar\nSitemap: " +
      env.origin +
      "/sitemap.xml"
  )
)
seo.get("/sitemap.xml", async (c) => {
  const rows = await query(
    "SELECT l.slug,l.updated_at FROM listings l JOIN users u ON u.id=l.owner_id WHERE l.status='activo' AND u.status='activo'"
  )
  c.header("Content-Type", "application/xml; charset=utf-8")
  return c.body(
    '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
      ["/", "/categorias", "/marketplace"]
        .map(
          (path) => "<url><loc>" + escape(env.origin + path) + "</loc></url>"
        )
        .join("") +
      rows
        .map(
          (r) =>
            "<url><loc>" +
            escape(env.origin + "/anuncios/" + r.slug) +
            "</loc><lastmod>" +
            new Date(r.updated_at).toISOString() +
            "</lastmod></url>"
        )
        .join("") +
      "</urlset>"
  )
})
if (env.production || env.netlify)
  seo.get("/anuncios/:slug", async (c) => {
    const [l] = await query(
      "SELECT l.*,u.name AS seller FROM listings l JOIN users u ON u.id=l.owner_id WHERE l.slug=$1 AND l.status IN ('activo','cerrado') AND u.status='activo'",
      [c.req.param("slug")]
    )
    let html = await readFile(
      env.netlify
        ? resolve(process.cwd(), "apps/web/dist/index.html")
        : resolve(apiRoot, "../web/dist/index.html"),
      "utf8"
    )
    if (!l) {
      c.header("X-Robots-Tag", "noindex, nofollow")
      c.header("Cache-Control", "no-store")
      return c.html(html, 404)
    }
    const url = env.origin + "/anuncios/" + l.slug
    const image =
      env.origin +
      (l.image.startsWith("/") ? l.image : "/images/" + l.image + ".jpg")
    const title = l.title + " · CaféMarket"
    const description = l.description.slice(0, 220)
    html = html
      .replace(
        /<title>.*?<\/title>/s,
        () => "<title>" + escape(title) + "</title>"
      )
      .replace(
        /<meta\s+name="description"[^>]*>/s,
        () => '<meta name="description" content="' + escape(description) + '"/>'
      )
    const product = {
      "@context": "https://schema.org",
      "@type": l.category === "servicios" ? "Service" : "Product",
      name: l.title,
      description,
      image,
      url,
      ...(l.price !== null
        ? {
            offers: {
              "@type": "Offer",
              price: String(l.price),
              priceCurrency: "USD",
              availability:
                l.status === "activo"
                  ? "https://schema.org/InStock"
                  : "https://schema.org/OutOfStock",
            },
          }
        : {}),
    }
    html = html.replace(
      "</head>",
      () =>
        `<link rel="canonical" href="${escape(url)}"/><meta property="og:type" content="product"/><meta property="og:title" content="${escape(title)}"/><meta property="og:description" content="${escape(description)}"/><meta property="og:image" content="${escape(image)}"/><meta property="og:url" content="${escape(url)}"/><script type="application/ld+json">${JSON.stringify(product).replaceAll("<", "\\u003c")}</script></head>`
    )
    return c.html(html)
  })
