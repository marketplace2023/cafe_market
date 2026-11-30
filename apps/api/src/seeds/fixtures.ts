export type Category =
  "cafe" | "semillas" | "terrenos" | "servicios" | "equipos" | "insumos"
export type Listing = {
  id: string
  title: string
  category: Category
  location: string
  price: number
  unit: string
  image: string
  seller: string
  description: string
  tags: string[]
  specs: Record<string, string>
  own?: boolean
  status?: "activo" | "pausado" | "cerrado"
  phone?: string
}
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
export const listings: Listing[] = [
  {
    id: "1",
    title: "Café verde de altura · Caturra",
    category: "cafe",
    location: "Boconó, Trujillo",
    price: 6.5,
    unit: "kg",
    image: "green",
    seller: "Finca La Esperanza",
    description:
      "Lote de café arábica de origen único, cultivado bajo sombra. Beneficio lavado y selección manual. Disponible para tostadores y compradores al mayor; muestra y transporte a convenir.",
    tags: ["Lavado", "1.650 m s. n. m.", "Cosecha 2026"],
    specs: {
      Variedad: "Caturra",
      Presentación: "Verde / almendra",
      Proceso: "Lavado",
      Disponibilidad: "600 kg",
      "Pedido mínimo": "30 kg",
      Humedad: "11,2 %",
      "Puntaje declarado": "85 puntos · sin informe adjunto",
      Trazabilidad: "Lote LE-26-04",
    },
  },
  {
    id: "2",
    title: "Plantas de café Catuaí rojo",
    category: "semillas",
    location: "Biscucuy, Portuguesa",
    price: 0.85,
    unit: "planta",
    image: "seedlings",
    seller: "Vivero El Renacer",
    description:
      "Plántulas de Catuaí rojo en bolsa, listas para trasplante. Coordina una visita al vivero y consulta disponibilidad por volumen y procedencia de la semilla.",
    tags: ["Catuaí rojo", "6 meses", "En bolsa"],
    specs: {
      Variedad: "Catuaí rojo",
      Edad: "6 meses",
      Disponibilidad: "5.000 plantas",
      "Pedido mínimo": "100 plantas",
      Procedencia: "Vivero El Renacer",
      Documentación: "Consultar con el vivero",
    },
  },
  {
    id: "3",
    title: "Secado de café en camas africanas",
    category: "servicios",
    location: "Santa Cruz de Mora, Mérida",
    price: 0.4,
    unit: "kg de entrada",
    image: "drying",
    seller: "Beneficio Los Andes",
    description:
      "Servicio de secado solar con manejo por lotes separados y control de humedad. Cotización según volumen, estado del café y disponibilidad. El precio se calcula por kilogramo recibido.",
    tags: ["Secado solar", "Lotes separados", "Bajo reserva"],
    specs: {
      Servicio: "Secado solar",
      Capacidad: "1.000 kg por ciclo",
      "Base de cobro": "kg de café recibido",
      "Humedad objetivo": "10–12 %",
      Disponibilidad: "Previa coordinación",
      Entrega: "A convenir según clima y lote",
    },
  },
  {
    id: "4",
    title: "12 hectáreas para cultivar café",
    category: "terrenos",
    location: "Sanare, Lara",
    price: 180,
    unit: "ha / año",
    image: "farm",
    seller: "Finca Las Nubes",
    description:
      "Terreno en alquiler con acceso por vía rural y disponibilidad de agua a evaluar en visita. Contrato y condiciones de uso se negocian directamente con el propietario.",
    tags: ["Alquiler", "1.400 m s. n. m.", "12 ha"],
    specs: {
      Operación: "Alquiler",
      Superficie: "12 hectáreas",
      Altitud: "1.400 m s. n. m.",
      "Plazo mínimo": "3 años",
      "Precio total anual": "USD 2.160",
      Acceso: "Vía rural",
      Agua: "Verificar en visita",
    },
  },
  {
    id: "5",
    title: "Café pergamino seco · Bourbon",
    category: "cafe",
    location: "Rubio, Táchira",
    price: 4.2,
    unit: "kg",
    image: "drying",
    seller: "Cafetal La Montaña",
    description:
      "Café pergamino seco, proceso lavado. Precio por kg de pergamino; el rendimiento en trilla debe acordarse sobre muestra. No se compara directamente con un precio por kg de café verde.",
    tags: ["Pergamino seco", "Bourbon", "Lavado"],
    specs: {
      Variedad: "Bourbon",
      Presentación: "Pergamino seco",
      Humedad: "11 %",
      Disponibilidad: "1.200 kg",
      "Pedido mínimo": "60 kg",
      "Factor de rendimiento": "Por determinar sobre muestra",
    },
  },
  {
    id: "6",
    title: "Tueste por encargo para tu marca",
    category: "servicios",
    location: "Barquisimeto, Lara",
    price: 2.5,
    unit: "kg de entrada",
    image: "roasted",
    seller: "Origen Tostadores",
    description:
      "Desarrollo de perfil y tueste por encargo. Recibimos tu café verde y acordamos el perfil, la merma y la entrega antes de procesar. Empaque se cotiza por separado.",
    tags: ["Tueste", "Marca propia", "Desde 15 kg"],
    specs: {
      Servicio: "Tueste por encargo",
      "Lote mínimo": "15 kg",
      "Base de cobro": "kg de café verde recibido",
      Capacidad: "120 kg / día",
      Empaque: "Se cotiza aparte",
    },
  },
  {
    id: "7",
    title: "Despulpadora de café de 300 kg/h",
    category: "equipos",
    location: "Valera, Trujillo",
    price: 680,
    unit: "equipo",
    image: "equipment",
    seller: "Agroequipos Andinos",
    description:
      "Despulpadora de segunda mano con motor. Coordina inspección de funcionamiento, transporte y revisión del estado antes de comprar.",
    tags: ["Usada", "300 kg/h", "Con motor"],
    specs: {
      Estado: "Usada",
      Capacidad: "300 kg de cereza / hora",
      Incluye: "Motor eléctrico",
      Garantía: "A convenir con vendedor",
    },
  },
  {
    id: "8",
    title: "Abono orgánico para cafetales",
    category: "insumos",
    location: "Guanare, Portuguesa",
    price: 12,
    unit: "saco de 40 kg",
    image: "farm",
    seller: "BioCampo",
    description:
      "Compost para aplicación en cafetales. Consulta ficha técnica, composición y recomendaciones con un agrónomo según análisis del suelo.",
    tags: ["Compost", "40 kg", "Venta al mayor"],
    specs: {
      Presentación: "Saco de 40 kg",
      Disponibilidad: "200 sacos",
      Composición: "Solicitar ficha técnica",
      Entrega: "Retiro o flete a convenir",
    },
  },
  {
    id: "9",
    title: "Catación y análisis de tu lote",
    category: "servicios",
    location: "Mérida, Mérida",
    price: 25,
    unit: "muestra",
    image: "roasted",
    seller: "Laboratorio Origen",
    description:
      "Evaluación sensorial y física con informe por muestra. Consulta protocolo, tamaño de muestra y plazo de entrega con el prestador.",
    tags: ["Catación", "Análisis físico", "Informe"],
    specs: {
      Servicio: "Control de calidad",
      "Muestra requerida": "500 g",
      Entregable: "Informe de evaluación",
      "Plazo estimado": "5 días hábiles",
    },
  },
  {
    id: "10",
    title: "Semilla de café seleccionada · Typica",
    category: "semillas",
    location: "Boconó, Trujillo",
    price: 18,
    unit: "kg de semilla",
    image: "green",
    seller: "Semillas del Valle",
    description:
      "Semilla para siembra con procedencia declarada. Solicita evidencia de germinación, fecha de recolección y condiciones de almacenamiento.",
    tags: ["Typica", "Para siembra", "Origen declarado"],
    specs: {
      Variedad: "Typica",
      Destino: "Siembra",
      Disponibilidad: "50 kg",
      Germinación: "Solicitar ensayo al proveedor",
    },
  },
  {
    id: "11",
    title: "Trilla y clasificación por lote",
    category: "servicios",
    location: "Rubio, Táchira",
    price: 0.3,
    unit: "kg de entrada",
    image: "green",
    seller: "Beneficio Frontera",
    description:
      "Trilla de pergamino seco y clasificación de café verde. Rendimiento, mermas y manejo de subproductos acordados antes de recibir el lote.",
    tags: ["Trilla", "Clasificación", "Por lote"],
    specs: {
      Servicio: "Trilla",
      "Base de cobro": "kg de pergamino recibido",
      "Lote mínimo": "100 kg",
      Capacidad: "500 kg / hora",
    },
  },
  {
    id: "12",
    title: "Transporte de café entre fincas",
    category: "servicios",
    location: "San Cristóbal, Táchira",
    price: 80,
    unit: "viaje desde",
    image: "farm",
    seller: "Fletes Andinos",
    description:
      "Traslado de café en sacos. Cotización final según ruta, distancia, peso, acceso y condiciones de carga. Coordina directamente la disponibilidad del vehículo.",
    tags: ["Transporte", "Hasta 3 t", "Cotización por ruta"],
    specs: {
      Servicio: "Logística",
      Capacidad: "3 toneladas",
      Cobertura: "Táchira y Mérida",
      "Precio final": "Según ruta y carga",
    },
  },
]
export type Request = {
  id: string
  title: string
  location: string
  quantity: string
  budget: string
  description: string
  own?: boolean
}
export const requests: Request[] = [
  {
    id: "r1",
    title: "Busco café verde lavado para tostar",
    location: "Caracas, Distrito Capital",
    quantity: "300 kg / mes",
    budget: "Hasta USD 7 / kg",
    description:
      "Buscamos suministro recurrente de café verde de origen venezolano. Enviar ficha del lote y condiciones de entrega.",
  },
  {
    id: "r2",
    title: "Necesito servicio de secado en Mérida",
    location: "Mérida, Mérida",
    quantity: "800 kg de cereza",
    budget: "Recibo cotizaciones",
    description:
      "Requiero disponibilidad para la próxima cosecha. Indicar capacidad, base de cobro y plazo estimado.",
  },
  {
    id: "r3",
    title: "Busco 2.000 plantas de Catuaí",
    location: "Sanare, Lara",
    quantity: "2.000 plantas",
    budget: "Hasta USD 1 / planta",
    description:
      "Para renovación de cafetal. Solicito procedencia y edad de las plantas, entrega a convenir.",
  },
]
export const imagePath = (key: string) => `/images/${key}.jpg`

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
