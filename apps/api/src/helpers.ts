import { HTTPException } from "hono/http-exception"
import type { Context } from "hono"
import { z } from "zod"
import type { Listing, Request } from "@workspace/shared"
export async function json<T>(c: Context, schema: z.ZodType<T>): Promise<T> {
  let body: unknown
  try {
    body = await c.req.json()
  } catch {
    throw new HTTPException(400, { message: "JSON inválido" })
  }
  const result = schema.safeParse(body)
  if (!result.success)
    throw new HTTPException(400, {
      message: result.error.issues.map((i) => i.message).join(". "),
    })
  return result.data
}
export function uuid(value: string) {
  if (!z.uuid().safeParse(value).success)
    throw new HTTPException(400, { message: "Identificador inválido" })
  return value
}
export const listingSelect = `SELECT l.*,u.name AS seller,p.verification,CASE WHEN l.stock IS NULL THEN NULL WHEN l.category='servicios' OR l.unit LIKE '% / %' OR l.unit='día de alquiler' THEN l.stock ELSE GREATEST(0,l.stock-COALESCE((SELECT sum(d.quantity) FROM deals d WHERE d.listing_id=l.id AND d.kind NOT IN ('muestra','visita') AND d.status IN ('aceptada','en_proceso','entregada','completada')),0)) END AS available FROM listings l JOIN users u ON u.id=l.owner_id LEFT JOIN business_profiles p ON p.owner_id=u.id`
export function listing(row: Record<string, any>, userId?: string): Listing {
  return {
    id: row.id,
    slug: row.slug,
    ownerId: row.owner_id,
    title: row.title,
    category: row.category,
    location: row.location,
    price: row.price === null ? null : Number(row.price),
    priceKind: row.price_kind,
    stock: row.stock === null ? null : Number(row.stock),
    minQuantity: Number(row.min_quantity),
    stockUnit: row.stock_unit,
    available: row.available === null ? null : Number(row.available),
    subcategory: row.subcategory,
    attributes: row.attributes,
    version: row.version,
    verification: row.verification || "sin_verificar",
    unit: row.unit,
    image: row.image,
    images: row.images,
    seller: row.seller,
    description: row.description,
    tags: row.tags,
    specs: row.specs,
    phone: row.phone,
    own: row.owner_id === userId,
    status: row.status,
    isDemo: row.is_demo,
    rejectionReason: row.rejection_reason,
    createdAt: row.created_at?.toISOString?.() || row.created_at,
  }
}
export function request(row: Record<string, any>, userId?: string): Request {
  return {
    id: row.id,
    ownerId: row.owner_id,
    title: row.title,
    location: row.location,
    quantity: row.quantity,
    budget: row.budget,
    description: row.description,
    own: row.owner_id === userId,
    status: row.status,
    isDemo: row.is_demo,
    deadline: row.deadline,
  }
}
export const notFound = () =>
  new HTTPException(404, {
    message: "Publicación no encontrada o no disponible",
  })
