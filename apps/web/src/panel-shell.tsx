import { useEffect, useState, type ReactNode } from "react"
import {
  Bell,
  BookOpen,
  Boxes,
  ChevronRight,
  ClipboardList,
  Coffee,
  ExternalLink,
  Handshake,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Menu,
  MessagesSquare,
  ShieldCheck,
  Store,
  Trees,
  Users,
  UserRound,
  X,
  type LucideIcon,
} from "lucide-react"
import { Link, useLocation } from "react-router"
import type { User } from "@workspace/shared"

type NavItem = { title: string; href: string; icon: LucideIcon }
type NavGroup = { label: string; items: NavItem[] }

const roleLabel: Record<User["role"], string> = {
  comprador: "Comprador",
  productor: "Agricultor / prestador",
  admin: "Administración",
}

export type Portal = "admin" | "agricultor"

const adminNav: NavGroup[] = [
  {
    label: "Administración",
    items: [{ title: "Resumen", href: "/admin", icon: LayoutDashboard }],
  },
  {
    label: "Moderación",
    items: [
      { title: "Publicaciones", href: "/admin/anuncios", icon: Boxes },
      {
        title: "Verificación comercial",
        href: "/admin/verificacion",
        icon: ShieldCheck,
      },
      { title: "Incidencias", href: "/admin/incidencias", icon: LifeBuoy },
    ],
  },
  {
    label: "Comunidad",
    items: [{ title: "Usuarios", href: "/admin/usuarios", icon: Users }],
  },
  {
    label: "Sistema",
    items: [{ title: "Historial", href: "/admin/historial", icon: BookOpen }],
  },
]

function navFor(user: User, portal?: Portal): NavGroup[] {
  if (portal === "admin") return adminNav
  const base = portal === "agricultor" ? "/agricultor" : "/mi-espacio"
  const seller = user.role !== "comprador"
  return [
    {
      label: "General",
      items: [
        { title: "Resumen", href: base, icon: LayoutDashboard },
        ...(!portal && user.role === "productor"
          ? [{ title: "Panel agricultor", href: "/agricultor", icon: Trees }]
          : []),
      ],
    },
    {
      label: "Comercio",
      items: [
        ...(portal === "agricultor"
          ? [{ title: "Mis anuncios", href: base + "/anuncios", icon: Boxes }]
          : []),
        {
          title: "Cotizaciones y acuerdos",
          href: base + "/negocios",
          icon: Handshake,
        },
        {
          title: "Solicitudes de compra",
          href: base + "/solicitudes",
          icon: ClipboardList,
        },
        ...(seller
          ? [
              {
                title: "Perfil comercial",
                href: base + "/perfil",
                icon: Store,
              },
              { title: "Mis fincas", href: base + "/fincas", icon: Trees },
            ]
          : []),
      ],
    },
    {
      label: "Comunicación",
      items: [
        ...(portal === "agricultor"
          ? [
              {
                title: "Conversaciones",
                href: base + "/conversaciones",
                icon: MessagesSquare,
              },
            ]
          : []),
        { title: "Avisos", href: base + "/avisos", icon: Bell },
        { title: "Soporte", href: base + "/soporte", icon: LifeBuoy },
      ],
    },
    {
      label: "Cuenta",
      items: [
        { title: "Mi cuenta", href: base + "/cuenta", icon: UserRound },
        ...(user.role === "admin"
          ? [{ title: "Administración", href: "/admin", icon: ShieldCheck }]
          : []),
      ],
    },
  ]
}

/**
 * Private workspace layout: fixed sidebar on desktop, drawer on mobile.
 * Replaces the public header/footer for every /mi-espacio page.
 */
export function PanelShell({
  user,
  portal,
  onLogout,
  actions,
  children,
}: {
  user: User
  portal?: Portal
  onLogout: () => void
  actions?: ReactNode
  children: ReactNode
}) {
  const { pathname } = useLocation()
  const [open, setOpen] = useState(false)
  const nav = navFor(user, portal)
  const title =
    portal === "admin"
      ? "Panel administrador"
      : portal === "agricultor"
        ? "Panel agricultor"
        : "Mi espacio"
  const isActive = (href: string) =>
    pathname === href ||
    (!["/mi-espacio", "/agricultor", "/admin"].includes(href) &&
      pathname.startsWith(href + "/"))
  const group = nav.find((g) => g.items.some((i) => isActive(i.href)))
  const current = group?.items.find((i) => isActive(i.href))
  const initials = user.name
    .split(" ")
    .slice(0, 2)
    .map((n) => n[0])
    .join("")
    .toUpperCase()

  useEffect(() => setOpen(false), [pathname])
  useEffect(() => {
    if (!open) return
    const close = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false)
    window.addEventListener("keydown", close)
    return () => window.removeEventListener("keydown", close)
  }, [open])

  return (
    <div className="panel-shell">
      <a href="#contenido" className="skip-link">
        Saltar al contenido
      </a>
      {open && (
        <div
          className="panel-backdrop"
          aria-hidden="true"
          onClick={() => setOpen(false)}
        />
      )}
      <aside
        className={open ? "panel-sidebar open" : "panel-sidebar"}
        aria-label={title}
      >
        <div className="panel-brand">
          <Link to="/" className="brand" aria-label="CaféMarket, inicio">
            <span className="brand-mark">
              <Coffee size={22} />
            </span>
            <span>
              Café<span className="brand-light">Market</span>
              <small>{title.toUpperCase()}</small>
            </span>
          </Link>
          <button
            className="panel-close"
            aria-label="Cerrar menú"
            onClick={() => setOpen(false)}
          >
            <X size={20} />
          </button>
        </div>
        <nav className="panel-nav" aria-label={title}>
          {nav.map((g) => (
            <div key={g.label}>
              <p>{g.label}</p>
              <ul>
                {g.items.map((item) => {
                  const active = isActive(item.href)
                  return (
                    <li key={item.href}>
                      <Link
                        to={item.href}
                        className={active ? "active" : undefined}
                        aria-current={
                          active
                            ? pathname === item.href
                              ? "page"
                              : "location"
                            : undefined
                        }
                      >
                        <item.icon size={17} />
                        <span>{item.title}</span>
                      </Link>
                    </li>
                  )
                })}
              </ul>
            </div>
          ))}
        </nav>
        <div className="panel-user">
          <span className="panel-avatar">{initials}</span>
          <div>
            <strong>{user.name}</strong>
            <small>{roleLabel[user.role] || user.role}</small>
          </div>
          <button
            aria-label="Cerrar sesión"
            title="Cerrar sesión"
            onClick={onLogout}
          >
            <LogOut size={17} />
          </button>
        </div>
      </aside>
      <div className="panel-main">
        <header className="panel-topbar">
          <button
            className="panel-menu"
            aria-label="Abrir menú"
            aria-expanded={open}
            onClick={() => setOpen(true)}
          >
            <Menu size={21} />
          </button>
          <div className="panel-crumbs">
            {group && (
              <span className="panel-crumb-group">
                {group.label} <ChevronRight size={14} />
              </span>
            )}
            <strong>{current?.title ?? title}</strong>
          </div>
          <div className="panel-actions">
            <Link
              to="/marketplace"
              className="panel-link"
              aria-label="Ver marketplace"
            >
              <span>Marketplace</span> <ExternalLink size={15} />
            </Link>
            {actions}
            <button
              className="panel-logout-mobile"
              aria-label="Cerrar sesión"
              onClick={onLogout}
            >
              <LogOut size={18} />
            </button>
          </div>
        </header>
        <div className="panel-content">{children}</div>
      </div>
    </div>
  )
}

/** Renders the private shell only for signed-in workspace pages. */
export function MaybePanel({
  user,
  portal,
  enabled,
  onLogout,
  actions,
  children,
}: {
  user: User | null
  portal?: Portal
  enabled: boolean
  onLogout: () => void
  actions?: ReactNode
  children: ReactNode
}) {
  if (!enabled || !user) return <>{children}</>
  return (
    <PanelShell
      user={user}
      portal={portal}
      onLogout={onLogout}
      actions={actions}
    >
      {children}
    </PanelShell>
  )
}
