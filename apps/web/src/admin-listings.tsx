import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
} from "react"
import { Link } from "react-router"
import { FiEdit3, FiExternalLink, FiX } from "react-icons/fi"
import { categories, priceLabel, type Listing } from "@workspace/shared"
import { imagePath } from "./data"
import "./admin-listings.css"

const statusLabel: Record<Listing["status"], string> = {
  activo: "Activo",
  pendiente: "Pendiente",
  pausado: "Pausado",
  rechazado: "Rechazado",
  cerrado: "Cerrado",
}

type Decision = { status: "activo" | "rechazado"; reason: string }
type Moderate = (id: string, decision: Decision) => Promise<void>

export function AdminListingsTable({
  listings,
  onModerate,
}: {
  listings: Listing[]
  onModerate: Moderate
}) {
  const [selected, setSelected] = useState<Listing | null>(null)
  const [notice, setNotice] = useState("")
  const table = useRef<HTMLTableElement>(null)
  const focusFallback = useCallback(() => table.current?.focus(), [])

  return (
    <>
      {notice && (
        <p className="notice" role="status">
          {notice}
        </p>
      )}
      {listings.length > 0 && (
        <div className="admin-listings-frame">
          <table ref={table} tabIndex={-1} className="admin-listings-table">
            <caption className="sr-only">Publicaciones de CaféMarket</caption>
            <thead>
              <tr>
                <th scope="col">Publicación</th>
                <th scope="col" className="listing-seller-col">
                  Proveedor
                </th>
                <th scope="col" className="listing-price-col">
                  Precio
                </th>
                <th scope="col">Estado</th>
                <th scope="col">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {listings.map((listing) => (
                <tr key={listing.id}>
                  <th scope="row">
                    <div className="admin-listing-name">
                      {listing.image && (
                        <img
                          src={imagePath(listing.image)}
                          alt=""
                          loading="lazy"
                          width={44}
                          height={44}
                        />
                      )}
                      <div>
                        <Link to={"/anuncios/" + listing.slug}>
                          {listing.title}
                        </Link>
                        <small>
                          {
                            categories.find(({ id }) => id === listing.category)
                              ?.name
                          }{" "}
                          · {listing.location}
                        </small>
                      </div>
                    </div>
                  </th>
                  <td className="listing-seller-col">{listing.seller}</td>
                  <td className="listing-price-col">{priceLabel(listing)}</td>
                  <td>
                    <span className={"status " + listing.status}>
                      {statusLabel[listing.status]}
                    </span>
                  </td>
                  <td>
                    {listing.status === "cerrado" ? (
                      <Link
                        className="admin-listing-action"
                        to={"/anuncios/" + listing.slug}
                      >
                        <FiExternalLink aria-hidden="true" /> Ver ficha
                        <span className="sr-only"> de {listing.title}</span>
                      </Link>
                    ) : (
                      <button
                        type="button"
                        className="admin-listing-action"
                        onClick={() => setSelected(listing)}
                      >
                        <FiEdit3 aria-hidden="true" /> Revisar
                        <span className="sr-only"> {listing.title}</span>
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {selected && (
        <ListingReview
          listing={selected}
          onClose={() => setSelected(null)}
          onModerate={async (id, decision) => {
            await onModerate(id, decision)
            setNotice(
              decision.status === "activo"
                ? "Publicación aprobada."
                : "Publicación rechazada o retirada del catálogo."
            )
            setSelected(null)
          }}
          focusFallback={focusFallback}
        />
      )}
    </>
  )
}

function ListingReview({
  listing,
  onClose,
  onModerate,
  focusFallback,
}: {
  listing: Listing
  onClose: () => void
  onModerate: Moderate
  focusFallback: () => void
}) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const [status, setStatus] = useState<Decision["status"]>(
    listing.status === "pendiente" ? "activo" : "rechazado"
  )
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  useEffect(() => {
    const dialog = dialogRef.current
    const trigger = document.activeElement
    const overflow = document.body.style.overflow
    dialog?.showModal()
    document.body.style.overflow = "hidden"
    return () => {
      dialog?.close()
      document.body.style.overflow = overflow
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus()
      else focusFallback()
    }
  }, [focusFallback])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const reason = String(
      new FormData(event.currentTarget).get("reason") ?? ""
    ).trim()
    if (status === "rechazado" && reason.length < 10) {
      setError("Escribe un motivo de al menos 10 caracteres.")
      return
    }
    setBusy(true)
    setError("")
    try {
      await onModerate(listing.id, { status, reason })
    } catch (cause) {
      setError((cause as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className="admin-review-dialog"
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault()
        if (!busy) onClose()
      }}
    >
      <header>
        <div>
          <h2 id={titleId}>{listing.title}</h2>
          <p>
            {listing.seller} · {listing.location} · {priceLabel(listing)}
          </p>
        </div>
        <button
          type="button"
          className="admin-review-close"
          aria-label="Cerrar revisión"
          disabled={busy}
          onClick={onClose}
        >
          <FiX aria-hidden="true" />
        </button>
      </header>
      <form className="moderation-form" onSubmit={submit}>
        <label>
          Decisión
          <select
            value={status}
            onChange={(event) =>
              setStatus(
                event.target.value === "activo" ? "activo" : "rechazado"
              )
            }
            disabled={busy}
          >
            {listing.status === "pendiente" && (
              <option value="activo">Aprobar</option>
            )}
            <option value="rechazado">Rechazar / retirar</option>
          </select>
        </label>
        <label>
          Motivo {status === "activo" ? "(opcional)" : "(mínimo 10 caracteres)"}
          <textarea
            name="reason"
            rows={3}
            maxLength={1000}
            required={status === "rechazado"}
            minLength={status === "rechazado" ? 10 : undefined}
            disabled={busy}
          />
        </label>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <footer>
          <button
            type="button"
            className="btn outline"
            disabled={busy}
            onClick={onClose}
          >
            Cancelar
          </button>
          <button className="btn primary" disabled={busy}>
            {busy ? "Guardando…" : "Aplicar decisión"}
          </button>
        </footer>
      </form>
    </dialog>
  )
}
