export {
  categories,
  states,
  type Category,
  type Listing,
  type Request,
} from "@workspace/shared"
export const imagePath = (key: string) =>
  key.startsWith("/") ? key : `/images/${key}.jpg`

export const categoryImages = {
  cafe: "green",
  semillas: "seedlings",
  terrenos: "farm",
  servicios: "drying",
  equipos: "category-machinery",
  insumos: "category-supplies",
} as const

export const categoryDetails = {
  cafe: {
    description:
      "Café para transformar, tostar o consumir. Encuentra ofertas de cereza, pergamino, café verde, tostado y molido, con su variedad, proceso y unidad de venta.",
    examples: ["Café verde", "Pergamino seco", "Café tostado"],
    action: "Ver ofertas de café",
  },
  semillas: {
    description:
      "Material para iniciar o renovar tu cafetal. Encuentra semillas para siembra y plantas de vivero; consulta su variedad, procedencia, edad y disponibilidad.",
    examples: ["Semillas para siembra", "Plántulas", "Viveros"],
    action: "Ver semillas y plantas",
  },
  terrenos: {
    description:
      "Espacios para cultivar y desarrollar tu proyecto cafetero. Explora fincas y terrenos en venta o alquiler y revisa superficie, altitud, acceso, agua y condiciones de uso.",
    examples: ["Alquiler de terrenos", "Venta de fincas", "Áreas de cultivo"],
    action: "Ver fincas y terrenos",
  },
  servicios: {
    description:
      "Personas y negocios que te apoyan en cada etapa del café: beneficio, secado, trilla, tueste, empaque, catación, transporte y asistencia técnica.",
    examples: ["Secado y trilla", "Tueste y catación", "Transporte"],
    action: "Ver servicios cafeteros",
  },
  equipos: {
    description:
      "Equipos para cultivar, procesar y preparar café. Compara maquinaria en venta o alquiler y consulta estado, capacidad, mantenimiento y condiciones de entrega.",
    examples: ["Despulpadoras", "Tostadoras", "Equipos en alquiler"],
    action: "Ver maquinaria",
  },
  insumos: {
    description:
      "Materiales que acompañan la producción y el cuidado del cafetal. Encuentra abonos, sustratos y otros insumos; revisa composición, presentación y recomendaciones de uso.",
    examples: ["Abonos", "Sustratos", "Materiales de cultivo"],
    action: "Ver insumos",
  },
} as const
