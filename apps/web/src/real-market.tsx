import { useState, useEffect, type FormEvent } from "react"
import { Link, useSearchParams } from "react-router"
import { FaWhatsapp, FaSeedling, FaRegUserCircle } from "react-icons/fa"
import {
  FiArrowLeft,
  FiMail,
  FiMapPin,
  FiCheckCircle,
  FiHeart,
} from "react-icons/fi"
import { api } from "./api"
import { priceLabel } from "@workspace/shared"
import { BusinessRequest, AdminOperations } from "./commerce-ui"
import type { Listing, Request, User, Inquiry } from "@workspace/shared"
import { imagePath } from "./data"
import { OfferAttributes } from "./offer-attributes"
import { BackgroundGradient } from "./components/ui/background-gradient"
import { BorderBeam } from "./components/ui/border-beam"
import { AdminListingsTable } from "./admin-listings"
export function AuthForm({
  onSuccess,
  portal,
  onNavigate,
}: {
  onSuccess: (user: User) => Promise<void>
  portal?: "admin" | "agricultor"
  onNavigate?: () => void
}) {
  const [register, setRegister] = useState(false)
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError("")
    setBusy(true)
    const d = new FormData(e.currentTarget)
    try {
      const user = await api<User>(
        "/auth/" + (register ? "register" : "login"),
        {
          method: "POST",
          body: JSON.stringify({
            ...Object.fromEntries(d),
            portal,
            ...(register && portal === "agricultor"
              ? { role: "productor" }
              : {}),
            policyAccepted: d.get("policyAccepted") === "on",
          }),
        }
      )
      await onSuccess(user)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      {!portal && (
        <>
          <span className="eyebrow">TU NEGOCIO, CON RAÍCES</span>
          <h2>
            {register ? "Forma parte de CaféMarket." : "Bienvenido de nuevo."}
          </h2>
          <p className="muted">
            Accede a tus publicaciones, favoritos y conversaciones desde
            cualquier dispositivo.
          </p>
        </>
      )}
      <form className="publish-form" onSubmit={submit}>
        {register && (
          <>
            <label>
              Nombre o negocio
              <input
                name="name"
                required
                minLength={2}
                maxLength={100}
                autoComplete="name"
              />
            </label>
            {!portal && (
              <label>
                Tipo de cuenta
                <select name="role">
                  <option value="comprador">Quiero comprar o contratar</option>
                  <option value="productor">
                    Soy productor o prestador de servicios
                  </option>
                </select>
              </label>
            )}
            <label>
              Móvil venezolano · opcional
              <input name="phone" placeholder="584121234567" type="tel" />
            </label>
          </>
        )}
        <label>
          Correo electrónico
          <input name="email" type="email" required autoComplete="email" />
        </label>
        <label>
          Contraseña
          <input
            name="password"
            type="password"
            required
            minLength={register ? 12 : 1}
            maxLength={128}
            autoComplete={register ? "new-password" : "current-password"}
          />
        </label>
        {register && (
          <small className="muted">
            Usa al menos 12 caracteres. Las publicaciones se revisan antes de
            aparecer en el catálogo.
          </small>
        )}
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        {register && (
          <label className="checkbox">
            <input type="checkbox" required name="policyAccepted" />
            Acepto las{" "}
            <Link to="/terminos" onClick={onNavigate}>
              condiciones
            </Link>{" "}
            y la{" "}
            <Link to="/privacidad" onClick={onNavigate}>
              política de privacidad
            </Link>
            .
          </label>
        )}
        <button className="btn primary" disabled={busy}>
          {busy ? "Procesando…" : register ? "Crear mi cuenta" : "Entrar"}
        </button>
      </form>
      <Link
        className="text-link auth-switch"
        to="/recuperar"
        onClick={onNavigate}
      >
        Olvidé mi contraseña
      </Link>
      {portal !== "admin" && (
        <button
          className="text-link auth-switch"
          onClick={() => {
            setRegister(!register)
            setError("")
          }}
        >
          {register ? "Ya tengo una cuenta" : "Crear una cuenta nueva"}
        </button>
      )}
    </>
  )
}
function ContactForm({
  listingId,
  requestId,
  user,
  onLogin,
  onSent,
}: {
  listingId?: string
  requestId?: string
  user: User | null
  onLogin: () => void
  onSent: () => void
}) {
  const [sent, setSent] = useState(false)
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const d = new FormData(e.currentTarget)
    setBusy(true)
    setError("")
    try {
      await api("/inquiries", {
        method: "POST",
        body: JSON.stringify({
          listingId,
          requestId,
          message: d.get("message"),
        }),
      })
      setSent(true)
      onSent()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  if (!user)
    return (
      <button className="btn primary" onClick={onLogin}>
        <FiMail /> Inicia sesión para consultar
      </button>
    )
  if (sent)
    return (
      <div className="notice" role="status">
        <FiCheckCircle /> Consulta enviada. Sigue la conversación en Mi espacio.
      </div>
    )
  return (
    <form className="publish-form" onSubmit={submit}>
      <label>
        Tu consulta
        <textarea
          name="message"
          required
          minLength={10}
          maxLength={3000}
          rows={4}
          placeholder="Consulta disponibilidad, calidad o condiciones de entrega…"
        />
      </label>
      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
      <button className="btn primary" disabled={busy}>
        <FiMail />
        {busy ? "Enviando…" : "Enviar consulta"}
      </button>
    </form>
  )
}
export function ProductPage({
  slug,
  user,
  onLogin,
  onFavorite,
  favorite,
  onSent,
  onEdit,
}: {
  slug: string
  user: User | null
  onLogin: () => void
  onFavorite: (id: string) => void
  favorite: (id: string) => boolean
  onSent: () => void
  onEdit: (item: Listing) => void
}) {
  const [item, setItem] = useState<Listing | null>(null)
  const [error, setError] = useState("")
  const [active, setActive] = useState("")
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError("")
    api<Listing>("/listings/" + encodeURIComponent(slug))
      .then((i) => {
        if (!cancelled) {
          setItem(i)
          setActive((current) =>
            current && i.images.includes(current) ? current : i.image
          )
        }
      })
      .catch((e) => {
        if (!cancelled) setError(e.message)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [slug, user?.id])
  // Refetching the same listing (e.g. when the session finishes loading) must
  // keep the page mounted so half-filled forms are not lost.
  if (loading && item?.slug !== slug)
    return (
      <section className="standalone container" role="status">
        Cargando publicación…
      </section>
    )
  if (error || !item)
    return (
      <section className="standalone container">
        <h1>Publicación no disponible</h1>
        <p role="alert">{error}</p>
        <Link className="btn primary" to="/marketplace">
          Volver al catálogo
        </Link>
      </section>
    )
  const available = item.status === "activo"
  return (
    <section className="product-page container">
      <Link to="/marketplace" className="text-link">
        <FiArrowLeft /> Volver al marketplace
      </Link>
      <div className="product-heading">
        <div>
          <span className="eyebrow">
            {item.category.toUpperCase()} ·{" "}
            {item.isDemo ? "PUBLICACIÓN DE EJEMPLO" : "DIRECTO DEL ORIGEN"}
          </span>
          <h1>{item.title}</h1>
          <span className="location">
            <FiMapPin />
            {item.location}
          </span>
        </div>
        <button
          className="btn outline"
          onClick={() => onFavorite(item.id)}
          aria-pressed={favorite(item.id)}
        >
          <FiHeart />
          {favorite(item.id) ? "Guardado" : "Guardar"}
        </button>
      </div>
      {!available && (
        <div className="notice">
          Estado: {item.status}.{" "}
          {item.rejectionReason ||
            "Esta publicación no está disponible para nuevas consultas."}
        </div>
      )}
      <div className="product-layout">
        <div>
          <div className="product-gallery">
            <img src={imagePath(active)} alt={item.title} />
            <BorderBeam
              size={140}
              colorFrom="#d5c98c"
              colorTo="#769b62"
              duration={9}
            />
          </div>
          {item.images.length > 1 && (
            <div className="gallery-thumbs">
              {item.images.map((src) => (
                <button
                  key={src}
                  aria-label="Ver fotografía"
                  aria-pressed={src === active}
                  onClick={() => setActive(src)}
                >
                  <img src={imagePath(src)} alt="" />
                </button>
              ))}
            </div>
          )}
          <div className="product-description">
            <h2>Acerca de esta oferta</h2>
            <p>{item.description}</p>
            <h2>Características y condiciones</h2>
            <p className="notice">
              {item.stock === null
                ? "Disponibilidad cuantitativa pendiente de confirmar"
                : `Disponibilidad / capacidad: ${item.available} ${item.stockUnit} · mínimo ${item.minQuantity}`}
              . En servicios y alquileres, la capacidad se valida para las
              fechas del acuerdo.
            </p>
            <OfferAttributes attributes={item.attributes || {}} />
            <p className="muted">
              Datos técnicos declarados por el anunciante. Solicita muestras o
              informes antes de acordar calidad. Verificar identidad comercial
              no certifica un lote.
            </p>
            <div className="specs">
              {Object.entries(item.specs).map(([k, v]) => (
                <div key={k}>
                  <span>{k}</span>
                  <strong>{v}</strong>
                </div>
              ))}
            </div>
          </div>
        </div>
        <aside>
          <BackgroundGradient containerClassName="contact-gradient">
            <div className="product-contact">
              <span className="eyebrow">PRECIO PUBLICADO</span>
              <div className="detail-price">{priceLabel(item)}</div>
              <div className="provider-line">
                <FaRegUserCircle size={28} />
                <div>
                  <strong>
                    <Link to={"/proveedores/" + item.ownerId}>
                      {item.seller}
                    </Link>
                  </strong>
                  <small>
                    {item.own ? "Tu publicación" : "Productor o prestador"} ·
                    Identidad: {item.verification || "sin_verificar"}
                  </small>
                </div>
              </div>
              {item.own ? (
                <>
                  <Link className="btn primary" to="/mi-espacio">
                    Administrar mi anuncio
                  </Link>
                  {item.status !== "cerrado" && (
                    <button
                      className="btn outline"
                      onClick={() => onEdit(item)}
                    >
                      Editar publicación
                    </button>
                  )}
                </>
              ) : available ? (
                <>
                  {item.phone && (
                    <a
                      className="btn whatsapp"
                      href={`https://wa.me/${item.phone}?text=${encodeURIComponent("Hola, me interesa tu publicación en CaféMarket: " + window.location.href)}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <FaWhatsapp size={19} /> Contactar por WhatsApp
                    </a>
                  )}
                  <BusinessRequest item={item} user={user} onLogin={onLogin} />
                  <ContactForm
                    listingId={item.id}
                    user={user}
                    onLogin={onLogin}
                    onSent={onSent}
                  />
                </>
              ) : null}
              <Link
                className="text-link"
                to={"/mi-espacio/soporte?oferta=" + item.id}
              >
                Denunciar esta publicación
              </Link>
              <p className="muted">
                Verifica identidad, calidad, unidad de cobro y condiciones antes
                de acordar. CaféMarket no procesa pagos.
              </p>
            </div>
          </BackgroundGradient>
          <div className="notice">
            <FaSeedling size={20} />
            <span>
              Del origen a tu negocio. Acuerda muestras, entrega y
              disponibilidad con el anunciante.
            </span>
          </div>
        </aside>
      </div>
    </section>
  )
}
export function RequestPage({
  id,
  workspaceBase = "/mi-espacio",
  user,
  onLogin,
  onSent,
}: {
  id: string
  workspaceBase?: string
  user: User | null
  onLogin: () => void
  onSent: () => void
}) {
  const [request, setRequest] = useState<Request | null>(null)
  const [error, setError] = useState("")
  useEffect(() => {
    let active = true
    api<Request>("/requests/" + id)
      .then((r) => {
        if (active) setRequest(r)
      })
      .catch((e) => {
        if (active) setError(e.message)
      })
    return () => {
      active = false
    }
  }, [id, user?.id])
  return (
    <section className="standalone request-detail container">
      <Link className="text-link" to={workspaceBase + "/solicitudes"}>
        <FiArrowLeft /> Volver a solicitudes
      </Link>
      {error ? (
        <p role="alert">{error}</p>
      ) : request ? (
        <>
          <span className="eyebrow">
            SOLICITUD {request.isDemo ? "DE EJEMPLO" : "DE COMPRA"}
          </span>
          <h1>{request.title}</h1>
          <p className="location">
            <FiMapPin />
            {request.location}
          </p>
          <div className="notice">
            {request.quantity} · {request.budget}
          </div>
          <p>{request.description}</p>
          {request.status !== "activo" ? (
            <p className="notice">Esta solicitud está cerrada.</p>
          ) : request.own ? (
            <Link className="btn primary" to={workspaceBase}>
              Administrar mi solicitud
            </Link>
          ) : (
            <>
              <Link
                className="btn primary"
                to={workspaceBase + "/negocios?solicitud=" + id}
              >
                Enviar propuesta vinculada
              </Link>
              <ContactForm
                requestId={id}
                user={user}
                onLogin={onLogin}
                onSent={onSent}
              />
            </>
          )}
        </>
      ) : (
        <p role="status">Cargando solicitud…</p>
      )}
    </section>
  )
}
export function Inbox({
  inquiries,
  onRefresh,
  standalone = false,
}: {
  inquiries: Inquiry[]
  onRefresh: () => Promise<void>
  standalone?: boolean
}) {
  const [error, setError] = useState("")
  const [busy, setBusy] = useState("")
  async function reply(e: FormEvent<HTMLFormElement>, id: string) {
    e.preventDefault()
    const form = e.currentTarget
    setBusy(id)
    setError("")
    try {
      await api("/inquiries/" + id + "/replies", {
        method: "POST",
        body: JSON.stringify({ message: new FormData(form).get("message") }),
      })
      form.reset()
      await onRefresh()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy("")
    }
  }
  return (
    <section className="inbox">
      {standalone ? <h1>Conversaciones</h1> : <h2>Conversaciones</h2>}
      {!inquiries.length && (
        <p className="muted">
          Las consultas que envíes o recibas aparecerán aquí.
        </p>
      )}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      {inquiries.map((i) => (
        <article className="inquiry-card" key={i.id}>
          <h3>{i.title}</h3>
          <small>
            {i.sender} → {i.recipient} ·{" "}
            {new Date(i.createdAt).toLocaleDateString("es-VE")}
          </small>
          <p>{i.message}</p>
          <button
            className="text-link"
            onClick={async () => {
              try {
                const me = await api<User>("/auth/me")
                await api(
                  "/blocks/" +
                    (i.senderId === me.id ? i.recipientId : i.senderId),
                  { method: "PUT" }
                )
                await onRefresh()
              } catch (e) {
                setError((e as Error).message)
              }
            }}
          >
            Bloquear interlocutor
          </button>
          {i.replies.map((r) => (
            <div className="reply" key={r.id}>
              <strong>{r.author}</strong>
              <p>{r.message}</p>
            </div>
          ))}
          <form onSubmit={(e) => reply(e, i.id)} className="reply-form">
            <input
              name="message"
              required
              minLength={2}
              maxLength={3000}
              aria-label={`Responder sobre ${i.title}`}
              placeholder="Escribe tu respuesta…"
            />
            <button className="btn primary" disabled={busy === i.id}>
              {busy === i.id ? "Enviando…" : "Responder"}
            </button>
          </form>
        </article>
      ))}
    </section>
  )
}
const adminTitles: Record<string, string> = {
  anuncios: "Publicaciones",
  usuarios: "Usuarios",
  verificacion: "Verificación comercial",
  incidencias: "Incidencias",
  historial: "Historial",
}

export function AdminPanel({ section }: { section: string }) {
  const [params] = useSearchParams()
  const pendingOnly = params.get("status") === "pendiente"
  const openOnly = params.get("status") === "abiertas"
  const [listings, setListings] = useState<Listing[]>([])
  const [users, setUsers] = useState<User[]>([])
  const [audit, setAudit] = useState<
    {
      id: string
      action: string
      actor: string
      reason: string
      created_at: string
    }[]
  >([])
  const [error, setError] = useState("")
  const [busy, setBusy] = useState("")
  const [loading, setLoading] = useState(true)
  async function load() {
    try {
      if (section === "anuncios")
        setListings(
          await api<Listing[]>(
            "/admin/listings" + (pendingOnly ? "?status=pendiente" : "")
          )
        )
      if (section === "usuarios") setUsers(await api<User[]>("/admin/users"))
      if (section === "historial")
        setAudit(await api<typeof audit>("/admin/audit"))
      setError("")
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setLoading(false)
    }
  }
  useEffect(() => {
    void load()
  }, [])
  async function moderate(
    id: string,
    decision: { status: "activo" | "rechazado"; reason: string }
  ) {
    await api("/admin/listings/" + id, {
      method: "PATCH",
      body: JSON.stringify(decision),
    })
    await load()
  }
  async function suspend(u: User) {
    setBusy(u.id)
    try {
      await api("/admin/users/" + u.id, {
        method: "PATCH",
        body: JSON.stringify({
          status: u.status === "activo" ? "suspendido" : "activo",
        }),
      })
      await load()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy("")
    }
  }
  return (
    <section className="standalone container">
      <h1>{adminTitles[section]}</h1>
      {section === "anuncios" && (
        <nav className="admin-filter" aria-label="Filtrar publicaciones">
          <Link
            to="/admin/anuncios"
            aria-current={!pendingOnly ? "page" : undefined}
          >
            Todas
          </Link>
          <Link
            to="/admin/anuncios?status=pendiente"
            aria-current={pendingOnly ? "page" : undefined}
          >
            Pendientes
          </Link>
        </nav>
      )}
      {section === "incidencias" && (
        <nav className="admin-filter" aria-label="Filtrar incidencias">
          <Link
            to="/admin/incidencias"
            aria-current={!openOnly ? "page" : undefined}
          >
            Todas
          </Link>
          <Link
            to="/admin/incidencias?status=abiertas"
            aria-current={openOnly ? "page" : undefined}
          >
            Abiertas
          </Link>
        </nav>
      )}
      {(section === "verificacion" || section === "incidencias") && (
        <AdminOperations section={section} openOnly={openOnly} />
      )}
      {loading && ["anuncios", "usuarios", "historial"].includes(section) && (
        <p role="status">Cargando…</p>
      )}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      {!loading &&
        !error &&
        ((section === "anuncios" && !listings.length) ||
          (section === "usuarios" && !users.length) ||
          (section === "historial" && !audit.length)) && (
          <p className="notice">
            {section === "anuncios" && pendingOnly
              ? "No hay publicaciones pendientes de revisión."
              : "Todavía no hay registros."}
          </p>
        )}
      {section === "anuncios" && (
        <AdminListingsTable listings={listings} onModerate={moderate} />
      )}
      {section === "usuarios" &&
        users.map((u) => (
          <div className="panel-row" key={u.id}>
            <div>
              <strong>{u.name}</strong>
              <small>
                {u.email} · {u.role}
              </small>
            </div>
            <span className="status">{u.status}</span>
            {u.role !== "admin" && (
              <button disabled={busy === u.id} onClick={() => suspend(u)}>
                {u.status === "activo" ? "Suspender" : "Reactivar"}
              </button>
            )}
          </div>
        ))}
      {section === "historial" &&
        audit.map((a) => (
          <div className="panel-row" key={a.id}>
            <div>
              <strong>{a.action}</strong>
              <small>
                {a.actor} · {new Date(a.created_at).toLocaleString("es-VE")}
              </small>
              {a.reason && <p>{a.reason}</p>}
            </div>
          </div>
        ))}
    </section>
  )
}
