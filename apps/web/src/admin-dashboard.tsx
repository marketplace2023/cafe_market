import { Link } from "react-router"
import {
  FiArrowUpRight,
  FiFlag,
  FiInbox,
  FiMap,
  FiPackage,
  FiShield,
  FiUsers,
} from "react-icons/fi"
import { categories, type AdminSummary } from "@workspace/shared"
import { AdminOperations, useResource } from "./commerce-ui"
import { BackgroundGradient } from "./components/ui/background-gradient"
import { BorderBeam } from "./components/ui/border-beam"
import { NumberTicker } from "./components/ui/number-ticker"
import "./admin-dashboard.css"

const format = new Intl.NumberFormat("es-VE")

function RankedBars({
  title,
  rows,
  loading,
}: {
  title: string
  rows: { label: string; total: number }[]
  loading: boolean
}) {
  const max = Math.max(1, ...rows.map((row) => row.total))
  return (
    <section className="admin-ranking">
      <h2>{title}</h2>
      {loading ? (
        <div className="admin-skeleton" aria-hidden="true" />
      ) : rows.length ? (
        <ul>
          {rows.map(({ label, total }) => (
            <li key={label}>
              <span>{label}</span>
              <meter aria-hidden="true" value={total} max={max} />
              <strong>{format.format(total)}</strong>
            </li>
          ))}
        </ul>
      ) : (
        <p>Todavía no hay publicaciones activas para mostrar.</p>
      )}
    </section>
  )
}

export function AdminDashboard() {
  const { data, loading, error, load } = useResource<AdminSummary | null>(
    "/admin/summary",
    null
  )
  const queue = [
    {
      label: "Publicaciones pendientes",
      value: data?.pendingListings,
      to: "/admin/anuncios?status=pendiente",
      icon: FiPackage,
    },
    {
      label: "Verificación comercial",
      value: data?.pendingProfiles,
      to: "/admin/verificacion",
      icon: FiShield,
    },
    {
      label: "Incidencias abiertas",
      value: data?.openTickets,
      to: "/admin/incidencias?status=abiertas",
      icon: FiFlag,
    },
  ]
  const pending = data
    ? data.pendingListings + data.pendingProfiles + data.openTickets
    : undefined
  const stats = [
    {
      label: "Usuarios registrados",
      value: data?.users,
      hint: data
        ? format.format(data.producers) + " con perfil productor"
        : undefined,
      icon: FiUsers,
    },
    { label: "Fincas registradas", value: data?.farms, icon: FiMap },
    { label: "Anuncios publicados", value: data?.published, icon: FiPackage },
    { label: "Consultas recibidas", value: data?.inquiries, icon: FiInbox },
  ]
  return (
    <div className="admin-dashboard container" aria-busy={loading}>
      <BackgroundGradient
        className="admin-overview"
        containerClassName="admin-gradient"
      >
        <div className="admin-overview-copy">
          <h1>Control del marketplace</h1>
          <p>
            Revisa las publicaciones, verifica proveedores y atiende las
            incidencias de CaféMarket.
          </p>
          <div className="admin-backlog">
            <strong>
              {pending === undefined ? "—" : <NumberTicker value={pending} />}
            </strong>
            <span>por revisar</span>
          </div>
        </div>
        <section className="admin-queue" aria-labelledby="admin-queue-title">
          <BorderBeam
            colorFrom="#dce8ae"
            colorTo="#a6c881"
            duration={12}
            size={105}
          />
          <h2 id="admin-queue-title">Cola de revisión</h2>
          <ul>
            {queue.map(({ label, value, to, icon: Icon }) => (
              <li key={to}>
                <Link to={to}>
                  <Icon aria-hidden="true" />
                  <span>{label}</span>
                  <strong className={value ? "admin-has-work" : undefined}>
                    {value === undefined ? "—" : format.format(value)}
                  </strong>
                  <FiArrowUpRight aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </BackgroundGradient>
      {loading && (
        <p className="sr-only" role="status">
          Cargando cifras del marketplace…
        </p>
      )}
      {error && (
        <div className="admin-summary-error" role="alert">
          <p>No se pudieron cargar las cifras del marketplace.</p>
          <button
            type="button"
            className="btn outline"
            onClick={() => void load()}
          >
            Reintentar
          </button>
        </div>
      )}
      <section aria-labelledby="admin-activity-title">
        <h2 id="admin-activity-title">Actividad del marketplace</h2>
        <ul className="admin-stat-grid">
          {stats.map(({ label, value, hint, icon: Icon }) => (
            <li className="admin-stat" key={label}>
              <Icon className="admin-stat-icon" aria-hidden="true" />
              <span>{label}</span>
              <strong>
                {value === undefined ? "—" : <NumberTicker value={value} />}
              </strong>
              {hint && <small>{hint}</small>}
            </li>
          ))}
        </ul>
      </section>
      {!error && (
        <div className="admin-rankings">
          <RankedBars
            title="Publicaciones por estado"
            rows={data?.byRegion ?? []}
            loading={loading}
          />
          <RankedBars
            title="Publicaciones por categoría"
            rows={
              data?.byCategory.map((row) => ({
                ...row,
                label:
                  categories.find((item) => item.id === row.label)?.name ??
                  row.label,
              })) ?? []
            }
            loading={loading}
          />
        </div>
      )}
      <details className="admin-activity-details">
        <summary>Detalle operativo</summary>
        <AdminOperations section="resumen" />
      </details>
    </div>
  )
}
