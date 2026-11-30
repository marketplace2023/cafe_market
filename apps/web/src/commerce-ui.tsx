import { useState, useEffect, type FormEvent } from "react"
import { Link, useLocation } from "react-router"
import { api } from "./api"
import type { Listing, User, Request, Deal, Notice } from "@workspace/shared"
import { priceLabel } from "@workspace/shared"
import { FarmsPanel } from "./farms-panel"
import { imagePath } from "./data"
export function useResource<T>(path: string | null, initial: T) {
  const [data, setData] = useState(initial),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(true)
  async function load() {
    if (!path) return
    try {
      setData(await api<T>(path))
      setError("")
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setLoading(false)
    }
  }
  useEffect(() => {
    void load()
  }, [path])
  return { data, error, loading, load }
}
function ErrorMessage({ error }: { error: string }) {
  return error ? (
    <p className="form-error" role="alert">
      {error}
    </p>
  ) : null
}
export async function uploadDocument(file: File) {
  const body = new FormData()
  body.append("file", file)
  return api<{ id: string; filename: string }>("/documents", {
    method: "POST",
    body,
  })
}
export function BusinessRequest({
  item,
  user,
  onLogin,
}: {
  item: Listing
  user: User | null
  onLogin: () => void
}) {
  const [kind, setKind] = useState("cotizacion"),
    [sent, setSent] = useState(false),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false)
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!user) {
      onLogin()
      return
    }
    const f = new FormData(e.currentTarget)
    setBusy(true)
    try {
      await api("/service-requests", {
        method: "POST",
        body: JSON.stringify({
          listingId: item.id,
          kind,
          quantity: Number(f.get("quantity")),
          message: f.get("message"),
          startsAt: f.get("startsAt")
            ? new Date(String(f.get("startsAt"))).toISOString()
            : null,
          endsAt: f.get("endsAt")
            ? new Date(String(f.get("endsAt"))).toISOString()
            : null,
        }),
      })
      setSent(true)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="business-request">
      <h3>Solicita una propuesta</h3>
      {sent ? (
        <p className="notice" role="status">
          Solicitud enviada. Sigue la cotización en{" "}
          <Link
            to={
              user?.role === "productor"
                ? "/agricultor/negocios"
                : "/mi-espacio/negocios"
            }
          >
            Mis negocios
          </Link>
          .
        </p>
      ) : (
        <form className="publish-form" onSubmit={submit}>
          <label>
            Tipo de solicitud
            <select value={kind} onChange={(e) => setKind(e.target.value)}>
              <option value="cotizacion">Cotización</option>
              {item.category === "cafe" && (
                <option value="muestra">Muestra de café</option>
              )}
              {item.category === "terrenos" && (
                <option value="visita">Visita al terreno</option>
              )}
            </select>
          </label>
          <label>
            Cantidad solicitada ({item.stockUnit || "unidad"})
            <input
              name="quantity"
              type="number"
              min="0.001"
              step="0.001"
              defaultValue={item.minQuantity || 1}
              required
            />
          </label>
          {["servicios", "terrenos", "equipos"].includes(item.category) && (
            <div className="form-grid">
              <label>
                Inicio deseado
                <input name="startsAt" type="datetime-local" />
              </label>
              <label>
                Fin deseado
                <input name="endsAt" type="datetime-local" />
              </label>
            </div>
          )}
          <label>
            Necesidad y condiciones
            <textarea
              name="message"
              minLength={10}
              maxLength={3000}
              required
              rows={3}
            />
          </label>
          <ErrorMessage error={error} />
          <button className="btn primary" disabled={busy}>
            {busy
              ? "Enviando…"
              : user
                ? "Solicitar propuesta"
                : "Inicia sesión para solicitar"}
          </button>
        </form>
      )}
    </div>
  )
}
function ProposalForm({
  listings,
  buyerId,
  requestId,
  invitation,
  onDone,
}: {
  listings: Listing[]
  buyerId: string
  requestId?: string
  invitation?: any
  onDone: () => void
}) {
  const [selected, setSelected] = useState(
      invitation?.listing_id || listings[0]?.id || ""
    ),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false)
  const item = listings.find((i) => i.id === selected)
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const d = new FormData(e.currentTarget)
    setBusy(true)
    setError("")
    try {
      await api("/proposals", {
        method: "POST",
        body: JSON.stringify({
          listingId: selected,
          buyerId,
          requestId,
          serviceRequestId: invitation?.id,
          kind: d.get("kind"),
          quantity: Number(d.get("quantity")),
          unitPrice: Number(d.get("unitPrice")),
          shippingPrice: Number(d.get("shippingPrice")),
          validUntil: new Date(String(d.get("validUntil"))).toISOString(),
          startsAt: d.get("startsAt")
            ? new Date(String(d.get("startsAt"))).toISOString()
            : null,
          endsAt: d.get("endsAt")
            ? new Date(String(d.get("endsAt"))).toISOString()
            : null,
          terms: d.get("terms"),
          deliveryAddress: d.get("deliveryAddress"),
          logisticsResponsible: d.get("logisticsResponsible"),
          expectedResult: d.get("expectedResult"),
        }),
      })
      onDone()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  if (!listings.length)
    return (
      <p className="notice">
        Necesitas una oferta publicada para enviar una propuesta.
      </p>
    )
  return (
    <form className="publish-form proposal-form" onSubmit={submit}>
      <h3>Nueva propuesta comercial</h3>
      <label>
        Oferta vinculada
        <select
          value={selected}
          onChange={(e) => setSelected(e.target.value)}
          disabled={Boolean(invitation)}
        >
          {listings.map((l) => (
            <option value={l.id} key={l.id}>
              {l.title}
            </option>
          ))}
        </select>
      </label>
      <label>
        Operación
        <select
          name="kind"
          key={selected}
          defaultValue={
            invitation?.kind === "muestra"
              ? "muestra"
              : invitation?.kind === "visita"
                ? "visita"
                : item?.category === "servicios"
                  ? "servicio"
                  : item?.category === "terrenos" &&
                      item.specs.Operación === "Alquiler"
                    ? "alquiler"
                    : "producto"
          }
        >
          <option value="producto">Venta de producto o terreno</option>
          <option value="servicio">Servicio</option>
          <option value="alquiler">Alquiler</option>
          <option value="muestra">Muestra</option>
          <option value="visita">Visita</option>
        </select>
      </label>
      <div className="form-grid">
        <label>
          Cantidad ({item?.stockUnit || "unidad"})
          <input
            name="quantity"
            type="number"
            required
            min="0.001"
            step="0.001"
            defaultValue={invitation?.quantity || 1}
          />
        </label>
        <label>
          Precio pactado por unidad (USD)
          <input
            name="unitPrice"
            type="number"
            required
            min="0.01"
            step="0.01"
            defaultValue={item?.price || ""}
          />
        </label>
        <label>
          Entrega / logística (USD)
          <input
            name="shippingPrice"
            type="number"
            required
            min="0"
            step="0.01"
            defaultValue="0"
          />
        </label>
        <label>
          Válida hasta
          <input name="validUntil" type="datetime-local" required />
        </label>
        <label>
          Inicio del servicio/alquiler/visita
          <input
            name="startsAt"
            type="datetime-local"
            defaultValue={invitation?.starts_at?.slice(0, 16) || ""}
          />
        </label>
        <label>
          Fin del período
          <input
            name="endsAt"
            type="datetime-local"
            defaultValue={invitation?.ends_at?.slice(0, 16) || ""}
          />
        </label>
      </div>
      <label>
        Condiciones, pago externo y plazo
        <textarea
          name="terms"
          required
          minLength={10}
          maxLength={4000}
          rows={3}
        />
      </label>
      <label>
        Dirección o lugar de entrega / visita
        <input name="deliveryAddress" required minLength={4} maxLength={500} />
      </label>
      <label>
        Responsable de la logística
        <input
          name="logisticsResponsible"
          required
          minLength={2}
          maxLength={200}
        />
      </label>
      <label>
        Resultado esperado, calidad, mermas y mediciones
        <textarea name="expectedResult" rows={3} maxLength={2000} />
      </label>
      <p className="muted">
        Total: cantidad × precio por unidad + logística. El comprador debe
        aceptar antes de reservar disponibilidad. El pago se acuerda entre las
        partes.
      </p>
      <ErrorMessage error={error} />
      <button className="btn primary" disabled={busy}>
        {busy ? "Enviando…" : "Enviar propuesta"}
      </button>
    </form>
  )
}
function DealCard({
  deal,
  user,
  onRefresh,
}: {
  deal: Deal
  user: User
  onRefresh: () => Promise<void>
}) {
  const { pathname } = useLocation()
  const workspaceBase = pathname.startsWith("/agricultor/")
    ? "/agricultor"
    : "/mi-espacio"
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [note, setNote] = useState("")
  const buyer = deal.buyer_id === user.id
  async function action(action: string) {
    setBusy(true)
    try {
      await api("/deals/" + deal.id + "/action", {
        method: "POST",
        body: JSON.stringify({ action, note }),
      })
      await onRefresh()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  async function attach(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget).get("file") as File
    setBusy(true)
    try {
      const doc = await uploadDocument(f)
      await api("/deals/" + deal.id + "/documents", {
        method: "POST",
        body: JSON.stringify({ documentId: doc.id }),
      })
      await onRefresh()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <article className="deal-card">
      <div className="section-heading">
        <div>
          <span className="eyebrow">
            {deal.kind} · {buyer ? "COMPRADOR" : "VENDEDOR"}
          </span>
          <h3>{deal.title}</h3>
        </div>
        <span className="status">{deal.status}</span>
      </div>
      <p>
        {deal.seller} → {deal.buyer}
      </p>
      <div className="specs">
        <div>
          <span>Cantidad</span>
          <strong>
            {deal.quantity} {deal.quantity_unit}
          </strong>
        </div>
        <div>
          <span>Total acordable</span>
          <strong>
            USD {deal.total} · logística USD {deal.shipping_price}
          </strong>
        </div>
        <div>
          <span>Vigencia de la propuesta</span>
          <strong>{new Date(deal.valid_until).toLocaleString("es-VE")}</strong>
        </div>
        {deal.starts_at && (
          <div>
            <span>Período reservado</span>
            <strong>
              {new Date(deal.starts_at).toLocaleString()} —{" "}
              {new Date(deal.ends_at!).toLocaleString()}
            </strong>
          </div>
        )}
        <div>
          <span>Entrega y responsable</span>
          <strong>
            {deal.delivery_address} · {deal.logistics_responsible}
          </strong>
        </div>
        <div>
          <span>Condiciones</span>
          <strong>{deal.terms}</strong>
        </div>
        <div>
          <span>Resultado esperado</span>
          <strong>{deal.expected_result || "Según condiciones"}</strong>
        </div>
      </div>
      <details>
        <summary>Historial del acuerdo</summary>
        {deal.events.map((e, i) => (
          <p key={i}>
            {e.status} · {e.note} · {new Date(e.created_at).toLocaleString()}
          </p>
        ))}
      </details>
      <label className="action-note">
        Resultado, mediciones o motivo
        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          rows={2}
          maxLength={3000}
        />
      </label>
      <div className="workspace-actions">
        {buyer && deal.status === "propuesta" && (
          <>
            <button
              className="btn primary"
              disabled={busy}
              onClick={() => action("aceptar")}
            >
              Aceptar propuesta
            </button>
            <button
              className="btn outline"
              disabled={busy}
              onClick={() => action("rechazar")}
            >
              Rechazar
            </button>
          </>
        )}
        {!buyer && deal.status === "aceptada" && (
          <button
            className="btn primary"
            disabled={busy}
            onClick={() => action("iniciar")}
          >
            Iniciar trabajo / preparación
          </button>
        )}
        {!buyer && ["aceptada", "en_proceso"].includes(deal.status) && (
          <button
            className="btn primary"
            disabled={busy}
            onClick={() => action("entregar")}
          >
            Registrar entrega
          </button>
        )}
        {buyer && deal.status === "entregada" && (
          <button
            className="btn primary"
            disabled={busy}
            onClick={() => action("confirmar")}
          >
            Confirmar recepción
          </button>
        )}
        {(deal.status === "propuesta" ||
          (!buyer && deal.status === "aceptada")) && (
          <button
            className="btn outline"
            disabled={busy}
            onClick={() => action("cancelar")}
          >
            Cancelar con motivo
          </button>
        )}
        <Link
          className="text-link"
          to={workspaceBase + "/soporte?acuerdo=" + deal.id}
        >
          Reportar incidencia
        </Link>
      </div>
      <form className="attachment-form" onSubmit={attach}>
        <label>
          Adjuntar informe o documento privado
          <input
            name="file"
            type="file"
            accept="application/pdf,image/jpeg,image/png"
            required
          />
        </label>
        <button className="btn outline" disabled={busy}>
          Adjuntar
        </button>
      </form>
      {deal.documents.map((d) => (
        <a
          className="document-link"
          key={d.id}
          href={"/api/documents/" + d.id}
          target="_blank"
          rel="noreferrer"
        >
          {d.filename}
        </a>
      ))}
      <ErrorMessage error={error} />
    </article>
  )
}
export function DealsPanel({ user }: { user: User }) {
  const deals = useResource<Deal[]>("/me/deals", []),
    invitations = useResource<any[]>("/me/service-requests", []),
    mine = useResource<Listing[]>("/me/listings", [])
  const [selected, setSelected] = useState<any>(null),
    [request, setRequest] = useState<Request | null>(null),
    [error, setError] = useState("")
  const location = useLocation()
  const requestId = new URLSearchParams(location.search).get("solicitud")
  useEffect(() => {
    if (requestId)
      api<Request>("/requests/" + requestId)
        .then(setRequest)
        .catch((e) => setError(e.message))
  }, [requestId])
  async function refresh() {
    await Promise.all([deals.load(), invitations.load()])
  }
  return (
    <>
      <h1>Cotizaciones y acuerdos</h1>
      <p className="muted">
        Propuestas, reservas de disponibilidad, trabajo y entrega en un mismo
        lugar.
      </p>
      <ErrorMessage error={error || deals.error || invitations.error} />
      {request && user.role !== "comprador" && (
        <ProposalForm
          listings={mine.data.filter((l) => l.status === "activo")}
          requestId={request.id}
          buyerId={request.ownerId}
          onDone={() => {
            setRequest(null)
            void refresh()
          }}
        />
      )}
      <h2 className="panel-subtitle">
        Solicitudes de cotización, muestras y visitas
      </h2>
      {invitations.data.map((i) => (
        <article className="inquiry-card" key={i.id}>
          <h3>
            {i.title} · {i.kind}
          </h3>
          <p>{i.message}</p>
          <p className="muted">
            {i.quantity} · {i.status} · {i.buyer}
          </p>
          {i.seller_id === user.id && i.status !== "cerrada" && (
            <button className="btn outline" onClick={() => setSelected(i)}>
              Preparar propuesta
            </button>
          )}
          {selected?.id === i.id && (
            <ProposalForm
              listings={mine.data.filter(
                (l) => l.id === i.listing_id && l.status === "activo"
              )}
              buyerId={i.buyer_id}
              invitation={i}
              onDone={() => {
                setSelected(null)
                void refresh()
              }}
            />
          )}
        </article>
      ))}
      <h2 className="panel-subtitle">Mis propuestas y acuerdos</h2>
      {!deals.data.length && (
        <p className="notice">
          Todavía no tienes acuerdos. Solicita una cotización en una oferta o
          responde a una solicitud de compra.
        </p>
      )}
      {deals.data.map((d) => (
        <DealCard key={d.id} deal={d} user={user} onRefresh={refresh} />
      ))}
    </>
  )
}
export function ProfilePanel() {
  const profile = useResource<any>("/me/profile", null)
  const [docs, setDocs] = useState<{ id: string; filename: string }[]>([]),
    [error, setError] = useState(""),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false)
  useEffect(() => {
    if (profile.data)
      setDocs(
        profile.data.documents.map((id: string) => ({
          id,
          filename: "Documento de verificación",
        }))
      )
  }, [profile.data])
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setBusy(true)
    const f = new FormData(e.currentTarget)
    try {
      const uploaded = [...docs]
      const file = f.get("file") as File
      if (file?.size) uploaded.push(await uploadDocument(file))
      await api("/me/profile", {
        method: "PUT",
        body: JSON.stringify({
          businessName: f.get("businessName"),
          documentNumber: f.get("documentNumber"),
          description: f.get("description"),
          coverage: f.get("coverage"),
          address: f.get("address"),
          documents: uploaded.map((d) => d.id),
        }),
      })
      setDocs(uploaded)
      await profile.load()
      setMessage(
        "Perfil guardado. Puedes solicitar revisión de identidad comercial."
      )
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <h1>Mi perfil comercial</h1>
      <p className="notice">
        Estado: {profile.data?.verification || "sin_verificar"}. La revisión de
        identidad no certifica la calidad de cada producto.
      </p>
      {profile.data?.reason && <p>{profile.data.reason}</p>}
      <form
        key={profile.data?.updated_at || "new"}
        className="publish-form workspace-form"
        onSubmit={submit}
      >
        <label>
          Nombre comercial
          <input
            name="businessName"
            defaultValue={profile.data?.business_name}
            required
            minLength={2}
          />
        </label>
        <label>
          Documento / RIF (privado)
          <input
            name="documentNumber"
            defaultValue={profile.data?.document_number}
            required
            minLength={4}
          />
        </label>
        <label>
          Descripción del negocio
          <textarea
            name="description"
            defaultValue={profile.data?.description}
            required
            minLength={20}
            rows={4}
          />
        </label>
        <label>
          Cobertura y zona de servicio
          <input
            name="coverage"
            defaultValue={profile.data?.coverage}
            required
            minLength={3}
          />
        </label>
        <label>
          Dirección de verificación (privada)
          <input
            name="address"
            defaultValue={profile.data?.address}
            required
            minLength={4}
          />
        </label>
        <label>
          Evidencia privada (PDF, JPG o PNG)
          <input
            name="file"
            type="file"
            accept="application/pdf,image/jpeg,image/png"
          />
        </label>
        {docs.map((d) => (
          <a key={d.id} href={"/api/documents/" + d.id}>
            {d.filename}
          </a>
        ))}
        <ErrorMessage error={error || profile.error} />
        {message && (
          <p className="notice" role="status">
            {message}
          </p>
        )}
        <button className="btn primary" disabled={busy}>
          Guardar perfil
        </button>
      </form>
      {profile.data && (
        <div className="workspace-actions">
          <button
            className="btn outline"
            onClick={async () => {
              try {
                await api("/me/profile/verify", { method: "POST" })
                await profile.load()
              } catch (e) {
                setError((e as Error).message)
              }
            }}
          >
            Solicitar revisión comercial
          </button>
          <Link
            className="text-link"
            to={"/proveedores/" + profile.data.owner_id}
          >
            Ver mi página pública
          </Link>
        </div>
      )}
    </>
  )
}
export function NoticesPanel() {
  const { pathname } = useLocation()
  const notices = useResource<Notice[]>("/me/notifications", []),
    mail = useResource<any[]>("/me/mail", [])
  return (
    <>
      <h1>Avisos y entregas de correo</h1>
      <ErrorMessage error={notices.error} />
      {notices.data.map((n) => (
        <article className="inquiry-card" key={n.id}>
          <h3>{n.title}</h3>
          <p>{n.body}</p>
          <p className="muted">{n.read_at ? "Leído" : "Sin leer"}</p>
          <Link
            className="text-link"
            to={
              pathname.startsWith("/agricultor/")
                ? n.link.replace(/^\/mi-espacio(?=\/|$)/, "/agricultor")
                : n.link
            }
            onClick={() =>
              void api("/notifications/" + n.id + "/read", { method: "PATCH" })
            }
          >
            Abrir
          </Link>
        </article>
      ))}
      <h2 className="panel-subtitle">Entrega por correo</h2>
      {mail.data.map((m) => (
        <div className="panel-row" key={m.id}>
          <div>
            <strong>{m.subject}</strong>
            <small>
              {m.status} · {m.attempts} intentos
            </small>
          </div>
        </div>
      ))}
    </>
  )
}
export function SupportPanel() {
  const tickets = useResource<any[]>("/me/tickets", [])
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false)
  const params = new URLSearchParams(useLocation().search)
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    const f = new FormData(form)
    setBusy(true)
    try {
      const doc = f.get("file") as File
      const documents = doc?.size ? [(await uploadDocument(doc)).id] : []
      await api("/tickets", {
        method: "POST",
        body: JSON.stringify({
          listingId: params.get("oferta") || undefined,
          dealId: params.get("acuerdo") || undefined,
          subject: f.get("subject"),
          message: f.get("message"),
          documents,
        }),
      })
      form.reset()
      await tickets.load()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <h1>Soporte y denuncias</h1>
      <p className="muted">
        Describe la situación y adjunta evidencia. La administración registrará
        su revisión y respuesta; esto no garantiza un reembolso.
      </p>
      <form className="publish-form workspace-form" onSubmit={submit}>
        <label>
          Asunto
          <input name="subject" required minLength={8} maxLength={150} />
        </label>
        <label>
          Descripción
          <textarea
            name="message"
            required
            minLength={20}
            maxLength={4000}
            rows={4}
          />
        </label>
        <label>
          Evidencia privada
          <input
            name="file"
            type="file"
            accept="application/pdf,image/jpeg,image/png"
          />
        </label>
        <ErrorMessage error={error || tickets.error} />
        <button className="btn primary" disabled={busy}>
          Enviar incidencia
        </button>
      </form>
      {tickets.data.map((t) => (
        <article className="inquiry-card" key={t.id}>
          <h3>{t.subject}</h3>
          <span className="status">{t.status}</span>
          <p>{t.message}</p>
          {t.resolution && <p className="notice">{t.resolution}</p>}
        </article>
      ))}
    </>
  )
}
export function AccountPanel({ user }: { user: User }) {
  const [error, setError] = useState(""),
    [message, setMessage] = useState("")
  const blocks = useResource<any[]>("/me/blocks", [])
  const config = useResource<{ mailEnabled?: boolean }>("/public-config", {})
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    try {
      await api("/auth/me", {
        method: "PUT",
        body: JSON.stringify({ name: f.get("name"), phone: f.get("phone") }),
      })
      setMessage("Datos actualizados.")
    } catch (e) {
      setError((e as Error).message)
    }
  }
  return (
    <>
      <h1>Mi cuenta</h1>
      <p className="notice">
        {user.email_verified
          ? "Correo verificado"
          : config.data.mailEnabled === false
            ? "La verificación por correo aún no está disponible."
            : "Correo pendiente de verificar"}
      </p>
      <form className="publish-form workspace-form" onSubmit={save}>
        <label>
          Nombre
          <input name="name" defaultValue={user.name} required minLength={2} />
        </label>
        <label>
          Móvil
          <input name="phone" defaultValue={user.phone} />
        </label>
        <button className="btn primary">Guardar datos</button>
      </form>
      <div className="workspace-actions">
        <a className="btn outline" href="/api/me/export">
          Descargar mis datos
        </a>
        <button
          className="btn outline"
          onClick={async () => {
            try {
              await api("/auth/accept-policy", { method: "POST" })
              setMessage("Aceptación de condiciones y privacidad registrada.")
            } catch (e) {
              setError((e as Error).message)
            }
          }}
        >
          Registrar aceptación de condiciones y privacidad
        </button>
        <Link to="/terminos">Leer condiciones</Link>
        <Link to="/privacidad">Leer privacidad</Link>
        {config.data.mailEnabled && (
          <>
            {!user.email_verified && (
              <button
                className="btn outline"
                onClick={async () => {
                  try {
                    const r = await api<{ message: string }>(
                      "/auth/send-verification",
                      { method: "POST" }
                    )
                    setMessage(r.message)
                  } catch (e) {
                    setError((e as Error).message)
                  }
                }}
              >
                Enviar verificación de correo
              </button>
            )}
            <Link className="text-link" to="/recuperar">
              Cambiar / recuperar contraseña
            </Link>
          </>
        )}
      </div>
      {message && (
        <p className="notice" role="status">
          {message}
        </p>
      )}
      <ErrorMessage error={error} />
      <h2 className="panel-subtitle">Cuentas bloqueadas</h2>
      {blocks.data.map((b) => (
        <div className="panel-row" key={b.blocked_id}>
          <strong>{b.name}</strong>
          <button
            onClick={async () => {
              await api("/blocks/" + b.blocked_id, { method: "DELETE" })
              await blocks.load()
            }}
          >
            Desbloquear
          </button>
        </div>
      ))}
    </>
  )
}
export function Workspace({ user, section }: { user: User; section: string }) {
  return (
    <section className="standalone workspace container">
      {section === "negocios" ? (
        <DealsPanel user={user} />
      ) : section === "perfil" && user.role !== "comprador" ? (
        <ProfilePanel />
      ) : section === "fincas" && user.role !== "comprador" ? (
        <FarmsPanel />
      ) : section === "avisos" ? (
        <NoticesPanel />
      ) : section === "soporte" ? (
        <SupportPanel />
      ) : (
        <AccountPanel user={user} />
      )}
    </section>
  )
}
export function SupplierPage({ id }: { id: string }) {
  const profile = useResource<any>("/suppliers/" + id, null)
  const [page, setPage] = useState(1)
  const catalog = useResource<{ items: Listing[]; total: number }>(
    "/catalog?owner=" + id + "&page=" + page,
    { items: [], total: 0 }
  )
  return (
    <section className="standalone container">
      <span className="eyebrow">DIRECTORIO COMERCIAL</span>
      <h1>{profile.data?.business_name || "Perfil del proveedor"}</h1>
      <ErrorMessage error={profile.error} />
      <p>{profile.data?.description}</p>
      <p className="notice">
        {profile.data?.coverage} · Identidad comercial:{" "}
        {profile.data?.verification || "sin_verificar"}
      </p>
      <h2>Ofertas de este proveedor</h2>
      <div className="supplier-grid">
        {catalog.data.items.map((l) => (
          <Link className="supplier-card" key={l.id} to={"/anuncios/" + l.slug}>
            <img src={imagePath(l.image)} alt="" />
            <h3>{l.title}</h3>
            <p>{priceLabel(l)}</p>
          </Link>
        ))}
      </div>
      <div className="pagination">
        <button disabled={page === 1} onClick={() => setPage(page - 1)}>
          Anterior
        </button>
        <span>Página {page}</span>
        <button
          disabled={page * 12 >= catalog.data.total}
          onClick={() => setPage(page + 1)}
        >
          Siguiente
        </button>
      </div>
    </section>
  )
}
export function RecoveryPage({ verify = false }: { verify?: boolean }) {
  const token = new URLSearchParams(useLocation().search).get("token")
  const config = useResource<{ mailEnabled?: boolean }>(
    token ? null : "/public-config",
    {}
  )
  const [message, setMessage] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false)
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setBusy(true)
    const f = new FormData(e.currentTarget)
    try {
      const r = await api<{ message?: string }>(
        token ? "/auth/consume-token" : "/auth/forgot-password",
        {
          method: "POST",
          body: JSON.stringify(
            token
              ? {
                  token,
                  kind: verify ? "verify" : "reset",
                  password: f.get("password") || undefined,
                }
              : { email: f.get("email") }
          ),
        }
      )
      setMessage(
        r.message ||
          (verify
            ? "Correo verificado."
            : "Contraseña actualizada. Inicia sesión nuevamente.")
      )
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  if (!token && config.data.mailEnabled === false)
    return (
      <section className="standalone container">
        <h1>{verify ? "Verificar mi correo" : "Recuperar acceso"}</h1>
        <p className="notice">El envío de correos aún no está disponible.</p>
      </section>
    )
  return (
    <section className="standalone container">
      <h1>{verify ? "Verificar mi correo" : "Recuperar acceso"}</h1>
      <form className="publish-form workspace-form" onSubmit={submit}>
        {!token ? (
          <label>
            Correo electrónico
            <input type="email" name="email" required />
          </label>
        ) : !verify ? (
          <label>
            Nueva contraseña
            <input
              type="password"
              name="password"
              minLength={12}
              maxLength={128}
              required
            />
          </label>
        ) : (
          <p>Confirma la verificación de este correo.</p>
        )}
        <ErrorMessage error={error} />
        {message ? (
          <p className="notice" role="status">
            {message}
          </p>
        ) : (
          <button className="btn primary" disabled={busy}>
            {busy ? "Procesando…" : "Continuar"}
          </button>
        )}
      </form>
    </section>
  )
}
const metricLabels: Record<string, string> = {
  view: "Vistas",
  inquiry: "Consultas",
  proposal: "Propuestas",
  agreement: "Acuerdos",
  completed: "Operaciones completadas",
  cancelled: "Operaciones canceladas",
  propuesta: "En propuesta",
  aceptada: "Aceptadas",
  en_proceso: "En proceso",
  entregada: "Entregadas",
  completada: "Completadas",
  rechazada: "Rechazadas",
  cancelada: "Canceladas",
  pendiente: "Pendientes",
  enviando: "En envío",
  enviado: "Enviados",
  fallido: "Con error",
  abierto: "Abiertas",
  en_revision: "En revisión",
  resuelto: "Resueltas",
}

export function AdminOperations({
  section,
  openOnly = false,
}: {
  section: string
  openOnly?: boolean
}) {
  const profiles = useResource<any[]>(
      section === "verificacion" ? "/admin/profiles" : null,
      []
    ),
    tickets = useResource<any[]>(
      section === "incidencias"
        ? "/admin/tickets" + (openOnly ? "?status=abiertas" : "")
        : null,
      []
    ),
    metrics = useResource<any>(
      section === "resumen" ? "/admin/metrics" : null,
      {}
    )
  const [error, setError] = useState("")
  async function decide(e: FormEvent<HTMLFormElement>, path: string) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    try {
      await api(path, {
        method: "PATCH",
        body: JSON.stringify(Object.fromEntries(f)),
      })
      await (section === "verificacion" ? profiles.load() : tickets.load())
    } catch (e) {
      setError((e as Error).message)
    }
  }
  return (
    <section className="admin-operations">
      <ErrorMessage
        error={error || profiles.error || tickets.error || metrics.error}
      />
      {section === "verificacion" && (
        <>
          {profiles.loading ? (
            <p role="status">Cargando perfiles…</p>
          ) : (
            !profiles.error &&
            !profiles.data.some((p) => p.verification === "pendiente") && (
              <p className="notice">No hay perfiles pendientes de revisión.</p>
            )
          )}
          {profiles.data
            .filter((p) => p.verification === "pendiente")
            .map((p) => (
              <article className="moderation-card" key={p.owner_id}>
                <div>
                  <h3>{p.business_name}</h3>
                  <p>
                    {p.document_number} · {p.address}
                  </p>
                  {p.documents.map((id: string) => (
                    <a
                      className="document-link"
                      key={id}
                      href={"/api/documents/" + id}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Revisar evidencia privada
                    </a>
                  ))}
                </div>
                <form
                  className="publish-form"
                  onSubmit={(e) => decide(e, "/admin/profiles/" + p.owner_id)}
                >
                  <label>
                    Decisión
                    <select name="verification">
                      <option value="verificado">
                        Verificar identidad comercial
                      </option>
                      <option value="rechazado">Rechazar</option>
                    </select>
                  </label>
                  <label>
                    Fundamento
                    <textarea name="reason" required minLength={10} />
                  </label>
                  <button className="btn primary">Guardar revisión</button>
                </form>
              </article>
            ))}
        </>
      )}
      {section === "incidencias" && (
        <>
          {tickets.loading ? (
            <p role="status">Cargando incidencias…</p>
          ) : (
            !tickets.error &&
            !tickets.data.length && (
              <p className="notice">
                {openOnly
                  ? "No hay incidencias abiertas."
                  : "No hay incidencias registradas."}
              </p>
            )
          )}
          {tickets.data.map((t) => (
            <article className="moderation-card" key={t.id}>
              <div>
                <h3>{t.subject}</h3>
                <p>
                  {t.reporter} · {t.status}
                </p>
                <p>{t.message}</p>
                {t.documents.map((id: string) => (
                  <a
                    className="document-link"
                    key={id}
                    href={"/api/documents/" + id}
                  >
                    Ver evidencia
                  </a>
                ))}
              </div>
              <form
                className="publish-form"
                onSubmit={(e) => decide(e, "/admin/tickets/" + t.id)}
              >
                <label>
                  Estado
                  <select name="status">
                    <option value="en_revision">En revisión</option>
                    <option value="resuelto">Resuelto</option>
                  </select>
                </label>
                <label>
                  Respuesta
                  <textarea name="resolution" required minLength={10} />
                </label>
                <button className="btn primary">Actualizar caso</button>
              </form>
            </article>
          ))}
        </>
      )}
      {section === "resumen" && (
        <>
          <h2>Registros de actividad</h2>
          {metrics.loading && <p role="status">Cargando actividad…</p>}
          {["events", "deals", "mail", "tickets"].map((group) => (
            <div className="metrics-group" key={group}>
              <strong>
                {
                  (
                    {
                      events: "Actividad",
                      deals: "Acuerdos",
                      mail: "Correo",
                      tickets: "Incidencias",
                    } as Record<string, string>
                  )[group]
                }
              </strong>
              {!metrics.loading &&
                !metrics.error &&
                !metrics.data[group]?.length && (
                  <span>Sin actividad registrada</span>
                )}
              {(metrics.data[group] || []).map((r: any) => (
                <span key={r.kind || r.status}>
                  {metricLabels[r.kind || r.status] ?? (r.kind || r.status)}:{" "}
                  {r.count}
                  {r.amount ? " · USD " + r.amount : ""}
                </span>
              ))}
            </div>
          ))}
        </>
      )}
    </section>
  )
}
