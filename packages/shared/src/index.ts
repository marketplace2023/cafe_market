import { z } from "zod"
export const categories = [
  {
    id: "cafe",
    name: "Café en grano",
    detail: "Del origen a tu negocio",
    icon: "coffee",
  },
  {
    id: "semillas",
    name: "Semillas y viveros",
    detail: "Todo empieza aquí",
    icon: "sprout",
  },
  {
    id: "terrenos",
    name: "Fincas y terrenos",
    detail: "Espacio para crecer",
    icon: "mountain",
  },
  {
    id: "servicios",
    name: "Servicios cafeteros",
    detail: "Expertos en cada proceso",
    icon: "sun",
  },
  {
    id: "equipos",
    name: "Maquinaria",
    detail: "Equipa tu producción",
    icon: "tractor",
  },
  { id: "insumos", name: "Insumos", detail: "Cuida tu cultivo", icon: "leaf" },
] as const
export const states = [
  "Amazonas",
  "Anzoátegui",
  "Apure",
  "Aragua",
  "Barinas",
  "Bolívar",
  "Carabobo",
  "Cojedes",
  "Delta Amacuro",
  "Distrito Capital",
  "Falcón",
  "Guárico",
  "La Guaira",
  "Lara",
  "Mérida",
  "Miranda",
  "Monagas",
  "Nueva Esparta",
  "Portuguesa",
  "Sucre",
  "Táchira",
  "Trujillo",
  "Yaracuy",
  "Zulia",
]
export type Category = (typeof categories)[number]["id"]
export type AdminSummary = {
  pendingListings: number
  pendingProfiles: number
  openTickets: number
  users: number
  producers: number
  farms: number
  published: number
  inquiries: number
  byCategory: { label: Category; total: number }[]
  byRegion: { label: string; total: number }[]
}
export type ListingStatus =
  "pendiente" | "activo" | "pausado" | "cerrado" | "rechazado"
export type User = {
  id: string
  name: string
  email: string
  phone: string
  role: "comprador" | "productor" | "admin"
  status: "activo" | "suspendido"
  email_verified?: boolean
}
export type Listing = {
  id: string
  slug: string
  ownerId: string
  title: string
  category: Category
  location: string
  price: number | null
  priceKind?: "fijo" | "desde" | "negociable" | "cotizar"
  stock?: number | null
  minQuantity?: number
  stockUnit?: string
  available?: number | null
  subcategory?: string
  attributes?: Record<string, string | number>
  version?: number
  verification?: string
  unit: string
  image: string
  images: string[]
  seller: string
  description: string
  tags: string[]
  specs: Record<string, string>
  own?: boolean
  status: ListingStatus
  phone?: string
  isDemo: boolean
  rejectionReason?: string
  createdAt: string
}
export type Request = {
  id: string
  ownerId: string
  title: string
  location: string
  quantity: string
  budget: string
  description: string
  own?: boolean
  status: "activo" | "cerrado"
  isDemo: boolean
  deadline?: string | null
}
export type Inquiry = {
  id: string
  senderId: string
  recipientId: string
  sender: string
  recipient: string
  title: string
  message: string
  createdAt: string
  replies: { id: string; author: string; message: string; createdAt: string }[]
}
const text = (min = 1, max = 200) => z.string().trim().min(min).max(max)
export const phoneSchema = z
  .string()
  .trim()
  .regex(
    /^$|^58(412|414|416|424|426)\d{7}$/,
    "Usa un móvil venezolano: 584121234567"
  )
export const registerSchema = z.object({
  name: text(2, 100),
  email: z
    .email()
    .max(254)
    .transform((v) => v.toLowerCase()),
  password: z.string().min(12, "Usa al menos 12 caracteres").max(128),
  phone: phoneSchema.default(""),
  role: z.enum(["comprador", "productor"]).default("comprador"),
  policyAccepted: z.literal(true, "Debes aceptar las condiciones y privacidad"),
})
export const loginSchema = z.object({
  portal: z.enum(["agricultor", "admin"]).optional(),
  email: z
    .email()
    .max(254)
    .transform((v) => v.toLowerCase()),
  password: z.string().min(1).max(128),
})
export const listingSchema = z
  .object({
    title: text(8, 120),
    category: z.enum([
      "cafe",
      "semillas",
      "terrenos",
      "servicios",
      "equipos",
      "insumos",
    ]),
    location: text(4, 150),
    price: z
      .number()
      .finite()
      .positive()
      .max(100000000)
      .multipleOf(0.01, "El precio admite dos decimales")
      .nullable(),
    priceKind: z
      .enum(["fijo", "desde", "negociable", "cotizar"])
      .default("fijo"),
    stock: z
      .number()
      .finite()
      .min(0)
      .max(100000000)
      .multipleOf(0.001)
      .nullable()
      .default(null),
    minQuantity: z
      .number()
      .finite()
      .positive()
      .max(100000000)
      .multipleOf(0.001)
      .default(1),
    stockUnit: text(1, 40).default("unidad"),
    subcategory: text(0, 60).default(""),
    attributes: z
      .record(text(1, 60), z.union([text(0, 500), z.number().finite()]))
      .default({}),
    version: z.number().int().positive().optional(),
    unit: text(1, 60),
    image: text(1, 200),
    images: z.array(text(1, 200)).min(1).max(8),
    description: text(20, 4000),
    tags: z.array(text(1, 60)).max(8),
    specs: z
      .record(text(1, 60), text(0, 500))
      .refine((v) => Object.keys(v).length <= 20),
    phone: phoneSchema.default(""),
  })
  .superRefine((v, c) => {
    const add = (message: string) => c.addIssue({ code: "custom", message })
    if ((v.priceKind === "cotizar") !== (v.price === null))
      add("Indica un precio o selecciona a cotizar")
    if (v.stock !== null && v.stock > 0 && v.minQuantity > v.stock)
      add("El mínimo no puede superar la disponibilidad total")
    if (v.subcategory && !subcategories[v.category].includes(v.subcategory))
      add("La subcategoría no corresponde a la oferta")
    if (v.category === "cafe") {
      if (
        ![
          "Verde / almendra",
          "Pergamino seco",
          "Cereza",
          "Tostado en grano",
          "Molido",
        ].includes(v.specs.Presentación)
      )
        add("Presentación de café inválida")
      if (!["Lavado", "Natural", "Honey", "Otro"].includes(v.specs.Proceso))
        add("Proceso de café inválido")
      const h = v.specs.Humedad
      if (
        h &&
        h !== "No declarada" &&
        (!/^\d+(?:[.,]\d+)?\s*%?$/.test(h) ||
          Number(h.replace("%", "").replace(",", ".")) > 100)
      )
        add("Humedad inválida")
    }
    if (Object.values(v.specs).some((value) => /^\s*-\d/.test(value)))
      add("Las cantidades y características numéricas no pueden ser negativas")
    const a = v.attributes
    for (const [key, min, max] of [
      ["moisture", 0, 100],
      ["score", 0, 100],
      ["harvestYear", 2000, 2100],
      ["altitude", 0, 6000],
      ["germination", 0, 100],
    ] as const)
      if (
        a[key] !== undefined &&
        (typeof a[key] !== "number" || a[key] < min || a[key] > max)
      )
        add("Valor inválido: " + key)
    if (
      a.species !== undefined &&
      !["Arábica", "Robusta"].includes(String(a.species))
    )
      add("Especie inválida")
    const units: Record<Category, string[]> = {
      cafe: ["kg", "saco de 60 kg", "lote"],
      semillas: ["planta", "kg de semilla", "lote"],
      terrenos:
        v.specs.Operación === "Venta"
          ? ["ha", "finca"]
          : ["ha / año", "ha / mes", "finca / mes"],
      servicios: ["kg de entrada", "muestra", "hora", "viaje", "servicio"],
      equipos: ["equipo", "día de alquiler"],
      insumos: ["saco de 40 kg", "kg", "litro", "unidad"],
    }
    if (!units[v.category].includes(v.unit))
      add("La unidad de precio no corresponde a esta categoría y operación")
    if (!states.some((s) => v.location.endsWith(", " + s)))
      add("Selecciona un estado válido de Venezuela")
    const required =
      v.category === "cafe"
        ? ["Variedad", "Presentación", "Proceso", "Disponibilidad"]
        : v.category === "terrenos"
          ? ["Operación", "Superficie", "Condiciones"]
          : v.category === "servicios"
            ? ["Servicio", "Capacidad", "Base de cobro"]
            : ["Disponibilidad", "Características"]
    if (required.some((k) => !v.specs[k]?.trim()))
      add("Completa las características obligatorias de la categoría")
    if (
      v.category === "terrenos" &&
      (!["Alquiler", "Venta"].includes(v.specs.Operación) ||
        !(parseFloat(v.specs.Superficie) > 0))
    )
      add("Indica operación y superficie válidas")
    if (!v.images.includes(v.image))
      add("La portada debe pertenecer a las fotos del anuncio")
  })
export const requestSchema = z.object({
  title: text(8, 120),
  location: text(4, 150),
  quantity: text(2, 150),
  budget: text(2, 150),
  description: text(20, 4000),
  deadline: z.iso
    .datetime()
    .refine((v) => new Date(v) > new Date(), "La fecha límite debe ser futura")
    .nullable()
    .optional(),
  quantityValue: z
    .number()
    .max(100000000)
    .positive()
    .multipleOf(0.001)
    .optional(),
  quantityUnit: text(1, 40).optional(),
  budgetValue: z.number().max(100000000).positive().multipleOf(0.01).optional(),
})
export type ListingInput = z.infer<typeof listingSchema>
export type RequestInput = z.infer<typeof requestSchema>

export const subcategories: Record<Category, string[]> = {
  cafe: ["verde", "pergamino", "cereza", "tostado", "molido"],
  semillas: ["semillas", "plantulas", "viveros"],
  terrenos: ["venta", "alquiler"],
  servicios: [
    "secado",
    "beneficio",
    "trilla",
    "tueste",
    "empaque",
    "laboratorio",
    "transporte",
    "agronomia",
    "cosecha",
    "almacenamiento",
    "mantenimiento",
    "formacion",
    "turismo",
    "infraestructura",
  ],
  equipos: [
    "despulpadoras",
    "tostadoras",
    "molinos",
    "laboratorio",
    "barismo",
    "herramientas",
  ],
  insumos: ["abonos", "sustratos", "empaques", "cultivo"],
}
export const moneySchema = z
  .number()
  .finite()
  .positive()
  .max(100000000)
  .multipleOf(0.01)
export const proposalSchema = z
  .object({
    listingId: z.uuid(),
    requestId: z.uuid().optional(),
    serviceRequestId: z.uuid().optional(),
    buyerId: z.uuid(),
    kind: z.enum(["producto", "servicio", "alquiler", "muestra", "visita"]),
    quantity: z.number().positive().max(100000000).multipleOf(0.001),
    unitPrice: moneySchema,
    shippingPrice: z.number().min(0).max(100000000).multipleOf(0.01).default(0),
    validUntil: z.iso.datetime(),
    startsAt: z.iso.datetime().nullable().default(null),
    endsAt: z.iso.datetime().nullable().default(null),
    terms: text(10, 4000),
    deliveryAddress: text(4, 500),
    logisticsResponsible: text(2, 200),
    expectedResult: text(0, 2000).default(""),
  })
  .superRefine((d, c) => {
    if (
      (d.startsAt === null) !== (d.endsAt === null) ||
      (d.startsAt && d.endsAt && d.endsAt <= d.startsAt)
    )
      c.addIssue({ code: "custom", message: "El período no es válido" })
    if (["servicio", "alquiler", "visita"].includes(d.kind) && !d.startsAt)
      c.addIssue({ code: "custom", message: "Indica inicio y fin del período" })
  })
export type Deal = {
  id: string
  listing_id: string
  seller_id: string
  buyer_id: string
  kind: string
  status: string
  quantity: string
  quantity_unit: string
  unit_price: string
  shipping_price: string
  total: string
  valid_until: string
  starts_at: string | null
  ends_at: string | null
  terms: string
  delivery_address: string
  logistics_responsible: string
  expected_result: string
  outcome: string
  title: string
  buyer: string
  seller: string
  events: { status: string; note: string; created_at: string }[]
  documents: { id: string; filename: string }[]
}
export type Notice = {
  id: string
  title: string
  body: string
  link: string
  read_at: string | null
  created_at: string
}
export const priceLabel = (item: {
  price: number | null
  priceKind?: string
  unit: string
}) =>
  item.price === null
    ? "Precio a consultar"
    : (item.priceKind === "desde"
        ? "Desde "
        : item.priceKind === "negociable"
          ? "Negociable · "
          : "") +
      "USD " +
      new Intl.NumberFormat("es-VE", { maximumFractionDigits: 2 }).format(
        item.price
      ) +
      " / " +
      item.unit
