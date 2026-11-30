import { useState,useEffect } from "react"
import { api } from './api'
import type { Category, Listing } from "@workspace/shared"
import { subcategories } from "@workspace/shared"
export function ListingFields({
  category,
  initial,
}: {
  category: Category
  initial?: Listing
}) {
  const [priceKind, setPriceKind] = useState(initial?.priceKind || "fijo")
  const a = initial?.attributes || {}
  const [farms,setFarms]=useState<{id:string;name:string}[]>([])
  useEffect(()=>{if(['cafe','terrenos'].includes(category))api<{id:string;name:string}[]>('/me/farms').then(setFarms).catch(()=>setFarms([]))},[category])
  return (
    <fieldset className="technical-fields">
      <legend>Disponibilidad y datos de la oferta</legend>
      {['cafe','terrenos'].includes(category)&&<label>Finca registrada de origen<select name="attr.farmId" defaultValue={a.farmId||''}><option value="">Sin vincular</option>{farms.map(f=><option key={f.id} value={f.id}>{f.name}</option>)}</select><small>Gestiona el registro y los documentos en Mi espacio → Mis fincas.</small></label>}
      <div className="form-grid">
        <label>
          Modalidad del precio
          <select
            name="priceKind"
            value={priceKind}
            onChange={(e) => setPriceKind(e.target.value as typeof priceKind)}
          >
            <option value="fijo">Precio fijo</option>
            <option value="desde">Desde</option>
            <option value="negociable">Negociable</option>
            <option value="cotizar">A cotizar</option>
          </select>
        </label>
        <label>
          Subcategoría
          <select
            name="subcategory"
            key={category}
            defaultValue={
              initial?.category === category ? initial.subcategory : ""
            }
          >
            <option value="">General</option>
            {subcategories[category].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
        <label>
          {category === "servicios"
            ? "Capacidad por período"
            : category === "terrenos"
              ? "Superficie o fincas disponibles"
              : "Cantidad total disponible"}
          <input
            name="stock"
            type="number"
            min="0"
            step="0.001"
            defaultValue={initial?.stock ?? ""}
            required
          />
        </label>
        <label>
          Unidad de disponibilidad
          <input
            name="stockUnit"
            defaultValue={
              initial?.stockUnit ||
              (["cafe", "insumos"].includes(category)
                ? "kg"
                : category === "semillas"
                  ? "plantas"
                  : "unidad")
            }
            required
            maxLength={40}
          />
        </label>
        <label>
          Pedido mínimo
          <input
            name="minQuantity"
            type="number"
            min="0.001"
            step="0.001"
            defaultValue={initial?.minQuantity || 1}
            required
          />
        </label>
      </div>
      {priceKind === "cotizar" && (
        <p className="notice">
          Deja el importe vacío. El precio se acordará mediante una propuesta.
        </p>
      )}
      {category === "cafe" && (
        <div className="form-grid">
          <label>
            Especie
            <select name="attr.species" defaultValue={a.species || ""}>
              <option value="">Sin declarar</option>
              <option>Arábica</option>
              <option>Robusta</option>
            </select>
          </label>
          <label>
            Año de cosecha
            <input
              name="attr.harvestYear"
              type="number"
              min="2000"
              max="2100"
              defaultValue={a.harvestYear}
            />
          </label>
          <label>
            Identificador del lote
            <input name="attr.lot" defaultValue={a.lot} maxLength={100} />
          </label>
          <label>
            Finca de origen
            <input name="attr.farm" defaultValue={a.farm} maxLength={150} />
          </label>
          <label>
            Puntaje declarado (0–100)
            <input
              name="attr.score"
              type="number"
              min="0"
              max="100"
              step="0.1"
              defaultValue={a.score}
            />
          </label>
          <label>
            Fecha de evaluación
            <input
              name="attr.evaluatedAt"
              type="date"
              defaultValue={a.evaluatedAt}
            />
          </label>
          <label>
            Evaluador / laboratorio
            <input
              name="attr.evaluator"
              defaultValue={a.evaluator}
              maxLength={150}
            />
          </label>
          <label>
            Notas sensoriales
            <input name="attr.notes" defaultValue={a.notes} maxLength={300} />
          </label>
          <label>
            Factor de rendimiento declarado
            <input
              name="attr.yieldFactor"
              type="number"
              min="1"
              step="0.1"
              defaultValue={a.yieldFactor}
            />
          </label>
          <label>
            Certificación declarada (solicita evidencia)
            <input
              name="attr.certification"
              defaultValue={a.certification}
              maxLength={150}
            />
          </label>
        </div>
      )}
      {category === "semillas" && (
        <div className="form-grid">
          <label>
            Variedad del material
            <input name="attr.variety" defaultValue={a.variety} />
          </label>
          <label>
            Procedencia / vivero
            <input name="attr.origin" defaultValue={a.origin} />
          </label>
          <label>
            Lote del material
            <input name="attr.lot" defaultValue={a.lot} />
          </label>
          <label>
            Fecha de recolección
            <input
              name="attr.collectedAt"
              type="date"
              defaultValue={a.collectedAt}
            />
          </label>
          <label>
            Germinación declarada (%)
            <input
              name="attr.germination"
              type="number"
              min="0"
              max="100"
              step="0.1"
              defaultValue={a.germination}
            />
          </label>
        </div>
      )}
      {category === "terrenos" && (
        <div className="form-grid">
          <label>
            Nombre de finca / referencia
            <input name="attr.farm" defaultValue={a.farm} />
          </label>
          <label>
            Plazo mínimo del alquiler
            <input name="attr.leaseTerm" defaultValue={a.leaseTerm} />
          </label>
          <label>
            Acceso al terreno
            <input name="attr.access" defaultValue={a.access} />
          </label>
          <label>
            Disponibilidad de agua
            <input name="attr.water" defaultValue={a.water} />
          </label>
        </div>
      )}
      {category === "equipos" && (
        <div className="form-grid">
          <label>
            Estado del equipo
            <select name="attr.condition" defaultValue={a.condition || "Usado"}>
              <option>Nuevo</option>
              <option>Usado</option>
              <option>Reacondicionado</option>
            </select>
          </label>
          <label>
            Capacidad técnica
            <input name="attr.capacity" defaultValue={a.capacity} />
          </label>
          <label>
            Alimentación / potencia
            <input name="attr.power" defaultValue={a.power} />
          </label>
          <label>
            Garantía declarada
            <input name="attr.warranty" defaultValue={a.warranty} />
          </label>
          <label>
            Último mantenimiento
            <input
              name="attr.maintainedAt"
              type="date"
              defaultValue={a.maintainedAt}
            />
          </label>
        </div>
      )}
      {category === "servicios" && (
        <div className="form-grid">
          <label>
            Tipo de entrada y estado del grano
            <input name="attr.input" defaultValue={a.input} />
          </label>
          <label>
            Resultado y medición esperados
            <input name="attr.output" defaultValue={a.output} />
          </label>
          <label>
            Plazo orientativo
            <input name="attr.turnaround" defaultValue={a.turnaround} />
          </label>
        </div>
      )}
      {category === "insumos" && (
        <div className="form-grid">
          <label>
            Presentación / peso de empaque
            <input name="attr.packaging" defaultValue={a.packaging} />
          </label>
          <label>
            Composición declarada
            <input name="attr.composition" defaultValue={a.composition} />
          </label>
          <label>
            Lote / referencia
            <input name="attr.lot" defaultValue={a.lot} />
          </label>
        </div>
      )}
    </fieldset>
  )
}
export function readListingFields(f: FormData) {
  const attributes: Record<string, string | number> = {}
  const numeric = new Set([
    "harvestYear",
    "score",
    "yieldFactor",
    "germination",
  ])
  for (const [key, value] of f.entries()) {
    if (key.startsWith("attr.") && typeof value === "string" && value.trim()) {
      const k = key.slice(5)
      attributes[k] = numeric.has(k) ? Number(value) : value.trim()
    }
  }
  return {
    priceKind: String(f.get("priceKind") || "fijo") as
      "fijo" | "desde" | "negociable" | "cotizar",
    stock: f.get("stock") ? Number(f.get("stock")) : null,
    minQuantity: Number(f.get("minQuantity") || 1),
    stockUnit: String(f.get("stockUnit") || "unidad"),
    subcategory: String(f.get("subcategory") || ""),
    attributes,
  }
}
