import { useEffect, useRef, useState, type FormEvent } from "react"
import {
  ArrowDownUp,
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronDown,
  Coffee,
  Heart,
  Leaf,
  MapPin,
  Menu,
  Mountain,
  Plus,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sprout,
  Sun,
  Tractor,
  Truck,
  Users,
  X,
} from "lucide-react"
import {
  categories,
  categoryImages,
  categoryDetails,
  imagePath,
  states,
  type Category,
  type Listing,
  type Request,
} from "./data"
import { Link, Navigate, useLocation, useNavigate } from "react-router"
import { api, useMarket } from "./api"
import {
  subcategories,
  priceLabel,
  type ListingInput,
  type RequestInput,
} from "@workspace/shared"
import { Workspace, SupplierPage, RecoveryPage } from "./commerce-ui"
import { ListingFields, readListingFields } from "./listing-fields"
import { LegalPage } from "./legal-page"
import {
  AuthForm,
  ProductPage,
  RequestPage,
  AdminPanel,
  Inbox,
} from "./real-market"
import { BorderBeam } from "./components/ui/border-beam"
import { BackgroundGradient } from "./components/ui/background-gradient"
import { AdminDashboard } from "./admin-dashboard"
import { MaybePanel, type Portal } from "./panel-shell"
import "./market.css"
import { CategoriesPage } from "./categories-page"

type Page =
  | "inicio"
  | "catalogo"
  | "categorias"
  | "solicitudes"
  | "favoritos"
  | "panel"
  | "detalle"
  | "solicitud"
  | "admin"
  | "portal-login"
  | "mis-anuncios"
  | "conversaciones"
  | "workspace"
  | "supplier"
  | "recovery"
  | "verify"
  | "legal"
  | "no-encontrado"
type Modal =
  | { type: "publish"; item?: Listing }
  | { type: "auth" }
  | { type: "upgrade" }
  | { type: "request"; request?: Request }
  | { type: "guide" }
  | null
const icons = {
  coffee: Coffee,
  sprout: Sprout,
  mountain: Mountain,
  sun: Sun,
  tractor: Tractor,
  leaf: Leaf,
}
const normalize = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()

const pages: Record<string, Page> = {
  "/": "inicio",
  "/marketplace": "catalogo",
  "/categorias": "categorias",
  "/favoritos": "favoritos",
  "/recuperar": "recovery",
  "/verificar": "verify",
  "/terminos": "legal",
  "/privacidad": "legal",
  "/reclamaciones": "legal",
  "/mi-espacio": "panel",
  "/mi-espacio/solicitudes": "solicitudes",
  "/agricultor": "panel",
  "/agricultor/anuncios": "mis-anuncios",
  "/agricultor/conversaciones": "conversaciones",
  "/agricultor/solicitudes": "solicitudes",
  "/agricultor/login": "portal-login",
  "/admin/login": "portal-login",
  "/admin": "admin",
  "/admin/anuncios": "admin",
  "/admin/usuarios": "admin",
  "/admin/verificacion": "admin",
  "/admin/incidencias": "admin",
  "/admin/historial": "admin",
}
const workspaceSections = [
  "negocios",
  "perfil",
  "fincas",
  "avisos",
  "soporte",
  "cuenta",
]

function resolvePage(
  pathname: string,
  workspaceBase: string,
  section: string
): Page {
  if (Object.hasOwn(pages, pathname)) return pages[pathname]!
  if (pathname.startsWith("/anuncios/")) return "detalle"
  if (pathname.startsWith("/proveedores/")) return "supplier"
  if (pathname.startsWith(workspaceBase + "/solicitudes/")) return "solicitud"
  if (
    pathname === workspaceBase + "/" + section &&
    workspaceSections.includes(section)
  )
    return "workspace"
  return "no-encontrado"
}

export function App() {
  const route = useNavigate()
  const location = useLocation()
  const pathname = location.pathname.replace(/\/+$/, "") || "/"
  const portal: Portal | undefined =
    pathname === "/admin" || pathname.startsWith("/admin/")
      ? "admin"
      : pathname === "/agricultor" || pathname.startsWith("/agricultor/")
        ? "agricultor"
        : undefined
  const workspaceBase = portal === "agricultor" ? "/agricultor" : "/mi-espacio"
  const section = pathname.split("/")[2] || ""
  const page = resolvePage(pathname, workspaceBase, section)
  const {
    user,
    items,
    requests,
    favorites,
    inquiries,
    loading,
    error,
    refresh,
  } = useMarket()
  const params = new URLSearchParams(location.search)
  const accountHome = (role?: string) =>
    role === "admin"
      ? "/admin"
      : role === "productor"
        ? "/agricultor"
        : "/mi-espacio"
  const [category, setCategory] = useState<Category | "">(
    categories.find((c) => c.id === params.get("categoria"))?.id || ""
  )
  const [query, setQuery] = useState(params.get("q") || "")
  const [region, setRegion] = useState(params.get("estado") || "")
  const [sort, setSort] = useState("recent")
  const [subcat, setSubcat] = useState(""),
    [species, setSpecies] = useState(""),
    [process, setProcess] = useState("")
  const [catalogPage, setCatalogPage] = useState(1),
    [catalog, setCatalog] = useState<{ items: Listing[]; total: number }>({
      items: [],
      total: 0,
    }),
    [catalogError, setCatalogError] = useState(""),
    [catalogLoading, setCatalogLoading] = useState(false)
  useEffect(() => {
    setCatalogPage(1)
  }, [category, query, region, sort, subcat, species, process])
  useEffect(() => {
    if (page !== "catalogo") return
    let active = true
    setCatalogLoading(true)
    const timer = setTimeout(() => {
      const p = new URLSearchParams({
        page: String(catalogPage),
        limit: "12",
        q: query,
        category,
        region,
        sort: sort === "title" ? "title" : "recent",
        subcategory: subcat,
        species,
        process,
      })
      api<{ items: Listing[]; total: number }>("/catalog?" + p)
        .then((r) => {
          if (active) {
            setCatalog(r)
            setCatalogError("")
          }
        })
        .catch((e) => {
          if (active) setCatalogError(e.message)
        })
        .finally(() => {
          if (active) setCatalogLoading(false)
        })
    }, 200)
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [
    page,
    catalogPage,
    category,
    query,
    region,
    sort,
    subcat,
    species,
    process,
  ])
  const [modal, setModal] = useState<Modal>(null)
  const [menu, setMenu] = useState(false)
  const [toast, setToast] = useState("")
  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(""), 4500)
    return () => clearTimeout(t)
  }, [toast])
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" })
  }, [location.pathname])
  useEffect(() => {
    const search = new URLSearchParams(location.search)
    const selected = search.get("categoria")
    setCategory(
      categories.some((c) => c.id === selected) ? (selected as Category) : ""
    )
    setQuery(search.get("q") || "")
    setRegion(search.get("estado") || "")
  }, [location.pathname, location.search])
  function navigate(next: Page, cat: Category | "" = "") {
    const path: Record<string, string> = {
      inicio: "/",
      catalogo: "/marketplace",
      categorias: "/categorias",
      solicitudes: workspaceBase + "/solicitudes",
      favoritos: "/favoritos",
      panel: portal === "agricultor" ? "/agricultor" : "/mi-espacio",
      admin: "/admin",
    }
    setCategory(cat)
    setSubcat("")
    setSpecies("")
    setProcess("")
    setQuery("")
    setRegion("")
    setMenu(false)
    route((path[next] || "/") + (cat ? "?categoria=" + cat : ""))
  }
  async function offer(item?: Listing) {
    try {
      const current =
        user ||
        (loading
          ? await api<import("@workspace/shared").User | null>("/auth/me")
          : null)
      if (!current) {
        setModal({ type: "auth" })
        return
      }
      if (current.role === "comprador") {
        setModal({ type: "upgrade" })
        return
      }
      setModal({ type: "publish", item })
    } catch (e) {
      setToast((e as Error).message)
    }
  }
  async function demand() {
    try {
      const current = user || (loading ? await api("/auth/me") : null)
      setModal(current ? { type: "request" } : { type: "auth" })
    } catch (e) {
      setToast((e as Error).message)
    }
  }
  function openListing(item: Listing) {
    route("/anuncios/" + item.slug)
  }
  async function toggleFavorite(id: string) {
    // While the session is still loading we cannot tell a guest from a member.
    if (loading) return
    if (!user) {
      setModal({ type: "auth" })
      return
    }
    try {
      await api("/favorites/" + id, {
        method: favorites.includes(id) ? "DELETE" : "PUT",
      })
      await refresh()
    } catch (e) {
      setToast((e as Error).message)
    }
  }
  async function changeStatus(
    item: Listing,
    status: "activo" | "pausado" | "cerrado"
  ) {
    try {
      await api("/listings/" + item.id + "/status", {
        method: "PATCH",
        body: JSON.stringify({ status }),
      })
      await refresh()
      setToast("Estado actualizado.")
    } catch (e) {
      setToast((e as Error).message)
    }
  }
  async function closeRequest(id: string) {
    try {
      await api("/requests/" + id + "/close", { method: "PATCH" })
      await refresh()
    } catch (e) {
      setToast((e as Error).message)
    }
  }
  function search(e: FormEvent) {
    e.preventDefault()
    const p = new URLSearchParams()
    if (query) p.set("q", query)
    if (category) p.set("categoria", category)
    if (region) p.set("estado", region)
    route("/marketplace?" + p.toString())
  }
  const filtered = (page === "catalogo" ? catalog.items : items)
    .filter(
      (i) =>
        (i.status === "activo" ||
          (page === "favoritos" && i.status === "cerrado")) &&
        (!category || i.category === category) &&
        (!region || i.location.includes(region)) &&
        (!query ||
          normalize(
            `${i.title} ${i.description} ${i.tags.join(" ")} ${i.location}`
          ).includes(normalize(query))) &&
        (page !== "favoritos" || favorites.includes(i.id))
    )
    .sort((a, b) => (sort === "title" ? a.title.localeCompare(b.title) : 0))
  const shown = page === "inicio" ? filtered.slice(0, 4) : filtered
  const regions = states
  const privateGate = loading ? (
    <section className="standalone container" role="status">
      Comprobando sesión…
    </section>
  ) : !user ? (
    <section className="standalone container">
      <span className="eyebrow">ÁREA PRIVADA</span>
      <h1>Solicitudes de compra</h1>
      <p>
        Esta sección pertenece al panel de compradores y vendedores. Inicia
        sesión para acceder a tus solicitudes.
      </p>
      <button
        className="btn primary auth-switch"
        onClick={() => setModal({ type: "auth" })}
      >
        Iniciar sesión
      </button>
    </section>
  ) : null
  if (
    location.pathname === "/solicitudes" ||
    location.pathname.startsWith("/solicitudes/")
  )
    return <Navigate to={"/mi-espacio" + location.pathname} replace />
  const panelMode =
    Boolean(user) &&
    page !== "portal-login" &&
    (Boolean(portal) ||
      ["panel", "solicitudes", "solicitud", "workspace"].includes(page))
  const portalAllowed =
    portal === "admin" ? user?.role === "admin" : user?.role === "productor"
  const hidePublicChrome = Boolean(portal) || panelMode
  async function logout() {
    try {
      await api("/auth/logout", { method: "POST" })
      await refresh()
      if (portal) route("/" + portal + "/login", { replace: true })
      else navigate("inicio")
    } catch (e) {
      setToast((e as Error).message)
    }
  }
  if (portal && loading && !user)
    return (
      <main className="standalone container" role="status">
        Comprobando sesión…
      </main>
    )

  if (portal && !portalAllowed && page !== "portal-login")
    return (
      <Navigate
        to={`/${portal}/login`}
        replace
        state={{ returnTo: pathname + location.search }}
      />
    )

  if (portal && page === "portal-login") {
    const landing = "/" + portal
    const requested = (location.state as { returnTo?: string } | null)?.returnTo
    const destination =
      typeof requested === "string" &&
      requested.startsWith(landing + "/") &&
      !requested.startsWith(landing + "/login")
        ? requested
        : landing
    if (portalAllowed) return <Navigate to={destination} replace />
    const title =
      portal === "admin" ? "Panel administrador" : "Panel agricultor"
    return (
      <main className={`portal-entry portal-entry-${portal}`}>
        <div className="portal-entry-image" aria-hidden="true" />
        <div className="portal-entry-body">
          <Link className="brand" to="/">
            <span className="brand-mark">
              <Coffee size={25} />
            </span>
            <span>
              Café<span className="brand-light">Market</span>
            </span>
          </Link>
          <section className="portal-entry-form">
            <h1>{title}</h1>
            <p>
              {portal === "admin"
                ? "Revisa publicaciones y gestiona la comunidad de CaféMarket."
                : "Gestiona tus fincas, anuncios, cotizaciones y servicios cafeteros."}
            </p>
            {user && (
              <p className="notice">
                Iniciaste sesión como {user.name}. Usa una cuenta con acceso a
                este panel o vuelve a{" "}
                <Link to={accountHome(user.role)}>tu panel</Link>.
              </p>
            )}
            <AuthForm
              key={portal}
              portal={portal}
              onSuccess={async () => {
                await refresh()
                route(destination, { replace: true })
              }}
            />
          </section>
          <Link className="text-link" to="/marketplace">
            Volver al marketplace
          </Link>
        </div>
      </main>
    )
  }

  return (
    <>
      {!hidePublicChrome && (
        <>
          <div className="topbar">
            <span>
              De la tierra a la taza. Conectamos a quienes hacen el café.
            </span>
            <button onClick={() => setModal({ type: "guide" })}>
              Conoce CaféMarket <ArrowUpRight size={12} />
            </button>
          </div>
          <header className="header">
            <div className="header-inner">
              <button
                className="brand"
                onClick={() => navigate("inicio")}
                aria-label="CaféMarket, inicio"
              >
                <span className="brand-mark">
                  <Coffee size={25} />
                </span>
                <span>
                  Café<span className="brand-light">Market</span>
                  <small>EL ORIGEN DE BUENOS NEGOCIOS</small>
                </span>
              </button>
              <nav
                className={menu ? "nav open" : "nav"}
                aria-label="Navegación principal"
              >
                <button
                  className={page === "inicio" ? "active" : ""}
                  onClick={() => navigate("inicio")}
                >
                  Inicio
                </button>
                <button
                  className={
                    page === "catalogo" && category !== "servicios"
                      ? "active"
                      : ""
                  }
                  onClick={() => navigate("catalogo")}
                >
                  Marketplace <ChevronDown size={13} />
                </button>
                <button
                  className={category === "servicios" ? "active" : ""}
                  onClick={() => navigate("catalogo", "servicios")}
                >
                  Servicios
                </button>
                <Link to="/agricultor" onClick={() => setMenu(false)}>
                  Panel agricultor
                </Link>
              </nav>
              <div className="header-actions">
                <button
                  className="icon-button"
                  aria-label={`Ver favoritos, ${favorites.length} guardados`}
                  onClick={() => navigate("favoritos")}
                >
                  <Heart size={20} />
                  {favorites.length > 0 && (
                    <span className="count">{favorites.length}</span>
                  )}
                </button>
                <span className="header-divider" />
                <button
                  className="account"
                  onClick={() => route(accountHome(user?.role))}
                >
                  {user?.role === "admin" ? "Administración" : "Mi espacio"}
                </button>
                <button
                  className="btn primary publish-nav"
                  onClick={() => offer()}
                >
                  <Plus size={16} /> Publicar anuncio
                </button>
                <button
                  className="icon-button mobile-menu"
                  aria-label="Abrir menú"
                  aria-expanded={menu}
                  onClick={() => setMenu(!menu)}
                >
                  <Menu />
                </button>
              </div>
            </div>
          </header>
        </>
      )}
      <MaybePanel
        user={user}
        portal={portal}
        enabled={panelMode}
        onLogout={() => void logout()}
        actions={
          portal === "admin" ? null : user?.role === "comprador" ? (
            <button className="btn primary panel-cta" onClick={demand}>
              <Plus size={16} /> Nueva solicitud
            </button>
          ) : (
            <button className="btn primary panel-cta" onClick={() => offer()}>
              <Plus size={16} /> Publicar
            </button>
          )
        }
      >
        <main id="contenido" tabIndex={-1}>
          {loading && (
            <div className="api-status container" role="status">
              Cargando marketplace…
            </div>
          )}
          {error && (
            <div className="api-error container" role="alert">
              <strong>No se pudo cargar el marketplace.</strong>
              <p>{error}</p>
              <button className="btn outline" onClick={() => void refresh()}>
                Reintentar
              </button>
            </div>
          )}
          {page === "inicio" && (
            <>
              <section className="hero">
                <BorderBeam
                  size={200}
                  duration={12}
                  colorFrom="#e8d4a1"
                  colorTo="#7eac69"
                />
                <img
                  className="hero-image"
                  src={imagePath("hero")}
                  alt="Cultivo de café en una ladera montañosa, fotografía ilustrativa"
                  fetchPriority="high"
                />
                <div className="hero-shade" />
                <div className="hero-content container">
                  <span className="eyebrow light">
                    <span /> CULTIVAMOS CONEXIONES, COSECHAMOS OPORTUNIDADES
                  </span>
                  <h1>
                    Todo un mundo
                    <br />
                    alrededor del <em>café.</em>
                  </h1>
                  <p>
                    Compra, vende y encuentra lo que tu negocio necesita.
                    <br className="desktop" /> Del primer brote al último grano,
                    en un solo lugar.
                  </p>
                  <div className="hero-buttons">
                    <button
                      className="btn cream"
                      onClick={() => navigate("catalogo")}
                    >
                      Explorar marketplace <ArrowUpRight size={18} />
                    </button>
                    <button className="hero-link" onClick={() => offer()}>
                      Quiero ofrecer <ArrowRight size={17} />
                    </button>
                  </div>
                  <div className="hero-bottom">
                    <span>
                      <MapPin size={14} /> Hecho para el campo venezolano
                    </span>
                    <span className="hero-caption">
                      UNA PASIÓN. MUCHAS OPORTUNIDADES.
                    </span>
                  </div>
                </div>
              </section>
              <section className="search-wrap container">
                <form className="search-panel" onSubmit={search}>
                  <label className="search-main">
                    <span>¿QUÉ ESTÁS BUSCANDO?</span>
                    <div>
                      <Search size={19} />
                      <input
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="Café, semillas, secado, terrenos…"
                      />
                    </div>
                  </label>
                  <label>
                    <span>CATEGORÍA</span>
                    <select
                      value={category}
                      onChange={(e) =>
                        setCategory(e.target.value as Category | "")
                      }
                    >
                      <option value="">Todas las categorías</option>
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    <span>UBICACIÓN</span>
                    <div>
                      <MapPin size={17} />
                      <select
                        value={region}
                        onChange={(e) => setRegion(e.target.value)}
                      >
                        <option value="">Toda Venezuela</option>
                        {regions.map((r) => (
                          <option key={r}>{r}</option>
                        ))}
                      </select>
                    </div>
                  </label>
                  <button className="btn primary search-button">
                    <Search size={18} /> Buscar
                  </button>
                </form>
                <div className="search-hints">
                  <span>Lo más buscado:</span>
                  {[
                    "Café verde",
                    "Secado",
                    "Semillas",
                    "Alquiler de terrenos",
                  ].map((t, i) => (
                    <button
                      key={t}
                      onClick={() =>
                        navigate(
                          "catalogo",
                          (
                            [
                              "cafe",
                              "servicios",
                              "semillas",
                              "terrenos",
                            ] as Category[]
                          )[i]
                        )
                      }
                    >
                      {t}
                      <ArrowUpRight size={12} />
                    </button>
                  ))}
                </div>
              </section>
              <section className="category-section container">
                <div className="section-heading">
                  <div>
                    <span className="eyebrow">CADA ETAPA, UNA OPORTUNIDAD</span>
                    <h2>¿Qué necesitas para crecer?</h2>
                  </div>
                  <button
                    className="text-link"
                    onClick={() => navigate("categorias")}
                  >
                    Ver todas las categorías <ArrowRight size={16} />
                  </button>
                </div>
                <div className="category-grid">
                  {categories.map((c) => {
                    const Icon = icons[c.icon]
                    return (
                      <button
                        className="category-card"
                        key={c.id}
                        onClick={() => navigate("catalogo", c.id)}
                      >
                        <span className="category-photo">
                          <img
                            src={imagePath(categoryImages[c.id])}
                            alt=""
                            loading="lazy"
                            decoding="async"
                          />
                          <span className={`category-icon ${c.id}`}>
                            <Icon size={20} strokeWidth={1.5} />
                          </span>
                        </span>
                        <span className="category-copy">
                          <strong>{c.name}</strong>
                          <small>{c.detail}</small>
                        </span>
                        <ArrowUpRight className="category-arrow" size={16} />
                      </button>
                    )
                  })}
                </div>
              </section>
            </>
          )}
          {page === "categorias" && <CategoriesPage />}
          {(page === "inicio" ||
            page === "catalogo" ||
            page === "favoritos") && (
            <section
              className={`catalog-section ${page !== "inicio" ? "full-catalog" : ""}`}
              id="catalogo"
            >
              <div className="container">
                <div className="section-heading">
                  <div>
                    <span className="eyebrow">
                      {page === "favoritos"
                        ? "TUS PRÓXIMAS OPORTUNIDADES"
                        : "CONECTA DIRECTAMENTE CON EL ORIGEN"}
                    </span>
                    <h2>
                      {page === "inicio"
                        ? "Oportunidades que se cosechan hoy"
                        : page === "favoritos"
                          ? "Tus favoritos"
                          : category
                            ? categories.find((c) => c.id === category)?.name
                            : "Explora el marketplace"}
                    </h2>
                    <p>
                      {page === "inicio"
                        ? "Productos, espacios y servicios para llevar tu café más lejos."
                        : `${page === "catalogo" ? catalog.total : filtered.length} anuncios disponibles · precios en USD`}
                    </p>
                    {page === "catalogo" && category && (
                      <p className="category-catalog-description">
                        {categoryDetails[category].description}
                      </p>
                    )}
                  </div>
                  {page === "inicio" && (
                    <button
                      className="text-link"
                      onClick={() => navigate("catalogo")}
                    >
                      Ver todos los anuncios <ArrowRight size={16} />
                    </button>
                  )}
                </div>
                <div className="catalog-toolbar">
                  <div className="tabs" role="group" aria-label="Categorías">
                    <button
                      className={!category ? "selected" : ""}
                      onClick={() => setCategory("")}
                    >
                      Todo el marketplace
                    </button>
                    {categories.map((c) => (
                      <button
                        key={c.id}
                        className={category === c.id ? "selected" : ""}
                        onClick={() => {
                          setCategory(c.id)
                          setSubcat("")
                          setSpecies("")
                          setProcess("")
                        }}
                      >
                        {c.name}
                      </button>
                    ))}
                  </div>
                </div>
                {page !== "inicio" && (
                  <form
                    className="filters"
                    onSubmit={(e) => e.preventDefault()}
                  >
                    <label>
                      <Search size={17} />
                      <input
                        aria-label="Buscar anuncios"
                        placeholder="Buscar en el marketplace…"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                      />
                    </label>
                    <label>
                      <MapPin size={16} />
                      <select
                        aria-label="Filtrar por estado"
                        value={region}
                        onChange={(e) => setRegion(e.target.value)}
                      >
                        <option value="">Todos los estados</option>
                        {regions.map((r) => (
                          <option key={r}>{r}</option>
                        ))}
                      </select>
                    </label>
                    <label>
                      <ArrowDownUp size={16} />
                      <select
                        aria-label="Ordenar anuncios"
                        value={sort}
                        onChange={(e) => setSort(e.target.value)}
                      >
                        <option value="recent">Orden original</option>
                        <option value="title">Nombre A–Z</option>
                      </select>
                    </label>
                    <button
                      className="text-link"
                      type="button"
                      onClick={() => {
                        setQuery("")
                        setRegion("")
                        setCategory("")
                      }}
                    >
                      <SlidersHorizontal size={15} /> Limpiar filtros
                    </button>
                  </form>
                )}
                {page === "catalogo" && (
                  <div className="catalog-extra-filters">
                    <label>
                      Subcategoría
                      <select
                        aria-label="Subcategoría"
                        value={subcat}
                        onChange={(e) => setSubcat(e.target.value)}
                      >
                        <option value="">Todas</option>
                        {(category ? subcategories[category] : []).map((v) => (
                          <option key={v}>{v}</option>
                        ))}
                      </select>
                    </label>
                    {category === "cafe" && (
                      <>
                        <label>
                          Especie
                          <select
                            aria-label="Especie"
                            value={species}
                            onChange={(e) => setSpecies(e.target.value)}
                          >
                            <option value="">Todas</option>
                            <option>Arábica</option>
                            <option>Robusta</option>
                          </select>
                        </label>
                        <label>
                          Proceso
                          <select
                            aria-label="Proceso"
                            value={process}
                            onChange={(e) => setProcess(e.target.value)}
                          >
                            <option value="">Todos</option>
                            {["Lavado", "Natural", "Honey", "Otro"].map((v) => (
                              <option key={v}>{v}</option>
                            ))}
                          </select>
                        </label>
                      </>
                    )}
                    {catalogLoading && (
                      <span role="status">Buscando en todo el catálogo…</span>
                    )}
                    {catalogError && (
                      <p className="form-error" role="alert">
                        {catalogError}
                      </p>
                    )}
                  </div>
                )}
                <div className="listing-grid">
                  {shown.map((item) => (
                    <article className="listing-card" key={item.id}>
                      <div className="listing-photo">
                        <button
                          className="photo-open"
                          onClick={() => openListing(item)}
                          aria-label={`Ver ${item.title}`}
                        >
                          <img
                            src={imagePath(item.image)}
                            alt={`Imagen ilustrativa: ${item.title}`}
                            loading="lazy"
                          />
                        </button>
                        <span className={`listing-label ${item.category}`}>
                          {categories.find((c) => c.id === item.category)?.name}
                        </span>
                        <button
                          aria-label={`${favorites.includes(item.id) ? "Quitar de" : "Guardar en"} favoritos: ${item.title}`}
                          aria-pressed={favorites.includes(item.id)}
                          className={`favorite ${favorites.includes(item.id) ? "saved" : ""}`}
                          disabled={loading}
                          onClick={() => toggleFavorite(item.id)}
                        >
                          <Heart
                            size={17}
                            fill={
                              favorites.includes(item.id)
                                ? "currentColor"
                                : "none"
                            }
                          />
                        </button>
                        {item.category === "terrenos" && (
                          <span className="photo-bottom">EN ALQUILER</span>
                        )}
                      </div>
                      <div className="listing-content">
                        <span className="location">
                          <MapPin size={12} />
                          {item.location}
                        </span>
                        <button
                          className="listing-title"
                          onClick={() => openListing(item)}
                        >
                          {item.title}
                        </button>
                        <div className="tags">
                          {item.tags.slice(0, 2).map((t) => (
                            <span key={t}>{t}</span>
                          ))}
                        </div>
                        <div className="price">
                          <strong className="price-label">
                            {priceLabel(item)}
                          </strong>
                          <button
                            aria-label={`Ver detalles de ${item.title}`}
                            onClick={() => openListing(item)}
                          >
                            <ArrowUpRight size={19} />
                          </button>
                        </div>
                        <div className="seller">
                          <span className="seller-avatar">
                            {item.seller.charAt(0)}
                          </span>
                          {item.seller}
                          <span className="demo-label">
                            {item.isDemo ? "EJEMPLO" : ""}
                          </span>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
                {page === "catalogo" && (
                  <div className="pagination">
                    <button
                      className="btn outline"
                      disabled={catalogPage === 1 || catalogLoading}
                      onClick={() => setCatalogPage((p) => p - 1)}
                    >
                      Anterior
                    </button>
                    <span>
                      Página {catalogPage} de{" "}
                      {Math.max(1, Math.ceil(catalog.total / 12))}
                    </span>
                    <button
                      className="btn outline"
                      disabled={
                        catalogPage * 12 >= catalog.total || catalogLoading
                      }
                      onClick={() => setCatalogPage((p) => p + 1)}
                    >
                      Siguiente
                    </button>
                  </div>
                )}
                {!loading && !error && !catalogLoading && !shown.length && (
                  <div className="empty">
                    <Search size={32} />
                    <h3>
                      {page === "favoritos"
                        ? "Guarda lo que te interesa"
                        : "Todavía no hay coincidencias"}
                    </h3>
                    <p>
                      {page === "favoritos"
                        ? "Toca el corazón de un anuncio para encontrarlo aquí."
                        : "Prueba con otra palabra, categoría o ubicación."}
                    </p>
                    <button
                      className="btn primary"
                      onClick={() => navigate("catalogo")}
                    >
                      Explorar todos los anuncios
                    </button>
                  </div>
                )}
                {page === "inicio" && (
                  <div className="catalog-foot">
                    <span>
                      <ShieldCheck size={16} /> Contacto directo, acuerdos
                      claros.
                    </span>
                    <span>Tu próxima conexión empieza en el origen.</span>
                  </div>
                )}
              </div>
            </section>
          )}
          {page === "inicio" && (
            <>
              <section className="ecosystem container">
                <BackgroundGradient containerClassName="ecosystem-gradient">
                  <div className="ecosystem-art">
                    <img
                      src={imagePath("seedlings")}
                      alt="Plantas jóvenes para una nueva cosecha"
                      loading="lazy"
                    />
                    <div>
                      <Sprout size={28} />
                      <span>
                        Un buen café empieza
                        <br />
                        <strong>con buenas conexiones.</strong>
                      </span>
                    </div>
                  </div>
                </BackgroundGradient>
                <div className="ecosystem-copy">
                  <span className="eyebrow">MÁS QUE COMPRA Y VENTA</span>
                  <h2>
                    Un ecosistema completo.
                    <br />
                    <em>Tu misma pasión.</em>
                  </h2>
                  <p>
                    Productores, viveristas, tostadores y expertos. Encuentra a
                    las personas que hacen posible cada etapa de tu café.
                  </p>
                  <div className="service-links">
                    {[
                      { icon: Sun, name: "Beneficio, secado y trilla" },
                      { icon: Coffee, name: "Tueste, empaque y catación" },
                      { icon: Truck, name: "Transporte y asistencia técnica" },
                    ].map((s) => (
                      <button
                        key={s.name}
                        onClick={() => navigate("catalogo", "servicios")}
                      >
                        <s.icon size={19} />
                        {s.name}
                        <ArrowUpRight size={16} />
                      </button>
                    ))}
                  </div>
                  <button
                    className="text-link"
                    onClick={() => navigate("catalogo", "servicios")}
                  >
                    Encontrar un servicio <ArrowRight size={17} />
                  </button>
                </div>
              </section>
              <section className="join-banner container">
                <div>
                  <span className="eyebrow light">
                    TU TRABAJO MERECE LLEGAR MÁS LEJOS
                  </span>
                  <h2>
                    Lo que tú ofreces,
                    <br />
                    alguien lo está buscando.
                  </h2>
                  <p>
                    Abre las puertas de tu finca, tu producto o tu servicio.
                  </p>
                </div>
                <button className="btn cream" onClick={() => offer()}>
                  Publicar mi primer anuncio <Plus size={18} />
                </button>
                <Leaf className="banner-leaf" size={190} strokeWidth={0.6} />
              </section>
            </>
          )}
          {page === "solicitudes" &&
            (privateGate || (
              <section className="standalone container">
                <div className="section-heading">
                  <div>
                    <span className="eyebrow">SOLICITUDES · ÁREA PRIVADA</span>
                    <h1>
                      {user?.role === "comprador"
                        ? "Mis solicitudes de compra"
                        : "Solicitudes de compradores"}
                    </h1>
                    <p>
                      {user?.role === "comprador"
                        ? "Publica lo que necesitas y gestiona las propuestas desde tu panel."
                        : "Encuentra necesidades de compradores y responde con tu producto o servicio."}
                    </p>
                  </div>
                  <button className="btn primary" onClick={demand}>
                    <Plus size={16} /> Publicar solicitud
                  </button>
                </div>
                <div className="request-grid">
                  {requests
                    .filter((r) => r.status === "activo")
                    .map((r) => (
                      <RequestCard
                        key={r.id}
                        request={r}
                        onOpen={() =>
                          route(workspaceBase + "/solicitudes/" + r.id)
                        }
                      />
                    ))}
                </div>
                {!loading && !requests.some((r) => r.status === "activo") && (
                  <div className="empty">
                    <h2>No hay solicitudes activas</h2>
                    <p>
                      Las solicitudes que publiques aparecerán en este espacio
                      privado.
                    </p>
                  </div>
                )}
              </section>
            ))}
          {page === "detalle" && (
            <ProductPage
              slug={decodeURIComponent(location.pathname.split("/")[2] || "")}
              user={user}
              onLogin={() => setModal({ type: "auth" })}
              onFavorite={toggleFavorite}
              favorite={(id) => favorites.includes(id)}
              onSent={() => void refresh()}
              onEdit={offer}
            />
          )}
          {page === "solicitud" &&
            (privateGate || (
              <RequestPage
                id={location.pathname.split("/")[3] || ""}
                workspaceBase={workspaceBase}
                user={user}
                onLogin={() => setModal({ type: "auth" })}
                onSent={() => void refresh()}
              />
            ))}
          {page === "workspace" &&
            (privateGate || (
              <Workspace
                user={user!}
                section={location.pathname.split("/")[2] || "cuenta"}
              />
            ))}
          {page === "supplier" && (
            <SupplierPage id={location.pathname.split("/")[2] || ""} />
          )}
          {page === "recovery" && <RecoveryPage />}
          {page === "verify" && <RecoveryPage verify />}
          {page === "legal" && <LegalPage page={location.pathname} />}
          {page === "admin" &&
            user?.role === "admin" &&
            (section ? (
              <AdminPanel key={section + location.search} section={section} />
            ) : (
              <AdminDashboard />
            ))}
          {page === "no-encontrado" && (
            <section className="standalone container">
              <h1>Página no encontrada</h1>
              <button
                className="btn primary"
                onClick={() => navigate("inicio")}
              >
                Volver al inicio
              </button>
            </section>
          )}
          {(page === "panel" ||
            page === "mis-anuncios" ||
            page === "conversaciones") && (
            <section className="standalone container">
              {!user ? (
                <>
                  <span className="eyebrow">MI ESPACIO</span>
                  <h1>Tu negocio, desde el origen.</h1>
                  <p>
                    Inicia sesión para gestionar tus publicaciones, favoritos y
                    consultas.
                  </p>
                  <button
                    className="btn primary"
                    onClick={() => setModal({ type: "auth" })}
                  >
                    Iniciar sesión
                  </button>
                </>
              ) : (
                <>
                  {page === "panel" && (
                    <>
                      <div className="section-heading">
                        <div>
                          <span className="eyebrow">
                            {portal === "agricultor"
                              ? "PANEL AGRICULTOR"
                              : "MI ESPACIO"}
                          </span>
                          <h1>Hola, {user.name}.</h1>
                          <p>{user.email}</p>
                        </div>
                      </div>
                      <div className="panel-stats">
                        <div>
                          <strong>{items.filter((i) => i.own).length}</strong>
                          {portal === "agricultor" ? (
                            <Link to="/agricultor/anuncios">
                              Anuncios propios
                            </Link>
                          ) : (
                            "Anuncios propios"
                          )}
                        </div>
                        <div>
                          <strong>{favorites.length}</strong>Favoritos
                        </div>
                        <div>
                          <strong>{inquiries.length}</strong>
                          {portal === "agricultor" ? (
                            <Link to="/agricultor/conversaciones">
                              Conversaciones
                            </Link>
                          ) : (
                            "Conversaciones"
                          )}
                        </div>
                      </div>
                    </>
                  )}
                  {(page === "mis-anuncios" ||
                    (page === "panel" && portal !== "agricultor")) && (
                    <>
                      <div className="section-heading">
                        {page === "mis-anuncios" ? (
                          <h1>Mis anuncios</h1>
                        ) : (
                          <h2>Mis anuncios</h2>
                        )}
                        {user.role !== "comprador" && (
                          <button
                            className="btn primary"
                            onClick={() => offer()}
                          >
                            <Plus size={16} />
                            Crear anuncio
                          </button>
                        )}
                      </div>
                      {!items.some((i) => i.own) && (
                        <div className="empty">
                          <Sprout size={35} />
                          <h3>Tu próxima oportunidad empieza aquí</h3>
                          <p>
                            {user.role === "comprador"
                              ? "Publica una solicitud de compra o consulta a un proveedor."
                              : "Publica tu producto, terreno o servicio para la comunidad."}
                          </p>
                        </div>
                      )}
                      {items
                        .filter((i) => i.own)
                        .map((i) => (
                          <div className="panel-row" key={i.id}>
                            <img src={imagePath(i.image)} alt="" />
                            <div>
                              <strong>{i.title}</strong>
                              <small>
                                {i.location} · {priceLabel(i)}
                              </small>
                              {i.rejectionReason && (
                                <p className="form-error">
                                  {i.rejectionReason}
                                </p>
                              )}
                            </div>
                            <span className={"status " + i.status}>
                              {i.status}
                            </span>
                            <button onClick={() => openListing(i)}>
                              Ver ficha
                            </button>
                            {i.status !== "cerrado" && (
                              <button onClick={() => offer(i)}>Editar</button>
                            )}
                            {(i.status === "activo" ||
                              i.status === "pausado") && (
                              <button
                                onClick={() =>
                                  changeStatus(
                                    i,
                                    i.status === "pausado"
                                      ? "activo"
                                      : "pausado"
                                  )
                                }
                              >
                                {i.status === "pausado"
                                  ? "Reactivar"
                                  : "Pausar"}
                              </button>
                            )}
                            {i.status !== "cerrado" && (
                              <button
                                onClick={() => changeStatus(i, "cerrado")}
                              >
                                Cerrar
                              </button>
                            )}
                          </div>
                        ))}
                    </>
                  )}
                  {page === "panel" && (
                    <>
                      <div className="section-heading panel-subtitle">
                        <h2>Mis solicitudes</h2>
                        <button
                          className="btn outline"
                          onClick={() => navigate("solicitudes")}
                        >
                          {user.role === "comprador"
                            ? "Gestionar solicitudes de compra"
                            : "Ver solicitudes de compradores"}
                        </button>
                        <button className="text-link" onClick={demand}>
                          Publicar solicitud <Plus size={16} />
                        </button>
                      </div>
                      {requests
                        .filter((r) => r.own)
                        .map((r) => (
                          <div className="panel-row" key={r.id}>
                            <div>
                              <strong>{r.title}</strong>
                              <small>
                                {r.quantity} · {r.location} · {r.status}
                              </small>
                            </div>
                            {r.status === "activo" && (
                              <button onClick={() => closeRequest(r.id)}>
                                Cerrar solicitud
                              </button>
                            )}
                          </div>
                        ))}
                    </>
                  )}
                  {(page === "conversaciones" ||
                    (page === "panel" && portal !== "agricultor")) && (
                    <Inbox
                      inquiries={inquiries}
                      onRefresh={refresh}
                      standalone={page === "conversaciones"}
                    />
                  )}
                </>
              )}
            </section>
          )}
        </main>
      </MaybePanel>
      {!hidePublicChrome && (
        <footer className="footer">
          <div className="footer-top container">
            <div>
              <button className="brand" onClick={() => navigate("inicio")}>
                <Coffee size={27} />
                <span>
                  Café<span className="brand-light">Market</span>
                </span>
              </button>
              <p>
                Conectamos el campo.
                <br />
                Impulsamos el café.
              </p>
            </div>
            <div>
              <strong>Explora</strong>
              <button onClick={() => navigate("catalogo")}>Marketplace</button>
              <button onClick={() => navigate("categorias")}>Categorías</button>
              <button onClick={() => navigate("catalogo", "servicios")}>
                Servicios cafeteros
              </button>
            </div>
            <div>
              <strong>Haz crecer tu negocio</strong>
              <button onClick={() => offer()}>Publicar un anuncio</button>
              <Link to={accountHome(user?.role)}>Mi espacio</Link>
              <Link to="/agricultor">Panel agricultor</Link>
              <Link to="/admin">Acceso administrador</Link>
              <Link to="/terminos">Condiciones de uso</Link>
              <Link to="/privacidad">Privacidad</Link>
              <Link to="/reclamaciones">Atención de incidencias</Link>
              <button onClick={() => setModal({ type: "guide" })}>
                Cómo funciona
              </button>
            </div>
            <div className="footer-note">
              <Leaf size={24} />
              <strong>Del origen, para todos.</strong>
              <p>
                Un espacio para toda la cadena
                <br />
                de valor del café venezolano.
              </p>
            </div>
          </div>
          <div className="footer-bottom container">
            <span>
              © {new Date().getFullYear()} CaféMarket · Hecho con raíces
              venezolanas.
            </span>
            <span>Compra, vende y contrata directamente con el origen.</span>
          </div>
        </footer>
      )}
      {toast && (
        <div className="toast" role="status">
          <Check size={18} />
          {toast}
        </div>
      )}
      {modal && (
        <ModalView onClose={() => setModal(null)}>
          {modal.type === "upgrade" ? (
            <>
              <span className="eyebrow">HAZ CRECER TU NEGOCIO</span>
              <h2>También puedes ofrecer.</h2>
              <p>
                Activa tu perfil de productor o prestador para publicar café,
                semillas, terrenos y servicios. Conservas tus favoritos,
                solicitudes y conversaciones.
              </p>
              <button
                className="btn primary auth-switch"
                onClick={async () => {
                  try {
                    await api("/auth/producer", { method: "POST" })
                    await refresh()
                    setModal({ type: "publish" })
                  } catch (e) {
                    setToast((e as Error).message)
                  }
                }}
              >
                Activar mi perfil de productor
              </button>
            </>
          ) : modal.type === "auth" ? (
            <AuthForm
              onNavigate={() => setModal(null)}
              onSuccess={async (account) => {
                await refresh()
                setModal(null)
                if (page !== "solicitudes" && page !== "solicitud")
                  route(accountHome(account.role))
              }}
            />
          ) : modal.type === "publish" ? (
            <PublishForm
              key={modal.item?.id || "new"}
              initial={modal.item}
              onPublish={async (input) => {
                await api(
                  modal.item ? "/listings/" + modal.item.id : "/listings",
                  {
                    method: modal.item ? "PUT" : "POST",
                    body: JSON.stringify(input),
                  }
                )
                await refresh()
                setModal(null)
                if (portal === "agricultor") route("/agricultor/anuncios")
                else navigate("panel")
                setToast("Publicación enviada a revisión.")
              }}
            />
          ) : modal.type === "request" ? (
            <RequestForm
              onPublish={async (input) => {
                await api("/requests", {
                  method: "POST",
                  body: JSON.stringify(input),
                })
                await refresh()
                setModal(null)
                setToast("Solicitud publicada.")
              }}
            />
          ) : (
            <>
              <span className="eyebrow">BIENVENIDO AL ORIGEN</span>
              <h2>
                Buenas conexiones.
                <br />
                Mejores cosechas.
              </h2>
              <div className="guide-step">
                <Search />
                <div>
                  <h3>1. Encuentra tu oportunidad</h3>
                  <p>
                    Explora por categoría, ubicación o palabra clave y guarda
                    tus favoritos.
                  </p>
                </div>
              </div>
              <div className="guide-step">
                <Users />
                <div>
                  <h3>2. Conoce la oferta</h3>
                  <p>
                    Revisa unidad de precio, disponibilidad, condiciones y
                    características del lote o servicio.
                  </p>
                </div>
              </div>
              <div className="guide-step">
                <ShieldCheck />
                <div>
                  <h3>3. Acuerda directamente</h3>
                  <p>
                    Valida la identidad, solicita muestras y acuerda precio,
                    entrega y forma de pago con el proveedor.
                  </p>
                </div>
              </div>
              <div className="notice">
                Las publicaciones se revisan antes de aparecer. Tus datos y
                consultas están asociados a tu cuenta. Los anuncios marcados
                como ejemplo sirven para conocer el catálogo; los pagos se
                acuerdan entre las partes.
              </div>
              <p className="muted">
                Modelo cafetero inspirado en la{" "}
                <a
                  href="https://magdalena.federaciondecafeteros.org/servicios-al-caficultor/aprenda-a-vender-su-cafe/"
                  target="_blank"
                  rel="noreferrer"
                >
                  Federación Nacional de Cafeteros
                </a>{" "}
                y las{" "}
                <a
                  href="https://publicaciones.cenicafe.org/index.php/infografias/article/view/2878"
                  target="_blank"
                  rel="noreferrer"
                >
                  prácticas de beneficio de Cenicafé
                </a>
                . Las condiciones de cada operación se acuerdan localmente.
              </p>
            </>
          )}
        </ModalView>
      )}
    </>
  )
}
function RequestCard({
  request,
  onOpen,
}: {
  request: Request
  onOpen: () => void
}) {
  return (
    <article className="request-card">
      <span className="request-type">
        <span /> SOLICITUD{" "}
        {request.own ? "PROPIA" : request.isDemo ? "DE EJEMPLO" : "DE COMPRA"}
      </span>
      <h3>{request.title}</h3>
      <span className="location">
        <MapPin size={13} />
        {request.location}
      </span>
      <div className="request-quantity">
        {request.quantity}
        <small>{request.budget}</small>
      </div>
      <button className="text-link" onClick={onOpen}>
        Ver solicitud <ArrowUpRight size={16} />
      </button>
    </article>
  )
}
function ModalView({
  children,
  onClose,
}: {
  children: React.ReactNode
  onClose: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current
    const previous = document.activeElement as HTMLElement | null
    const overflow = document.body.style.overflow
    document.body.style.overflow = "hidden"
    dialog?.showModal()
    return () => {
      document.body.style.overflow = overflow
      dialog?.close()
      previous?.focus()
    }
  }, [])
  return (
    <dialog
      ref={ref}
      className="modal"
      aria-label="Información de CaféMarket"
      onCancel={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="modal-inner">
        <button
          className="modal-close icon-button"
          aria-label="Cerrar ventana"
          onClick={onClose}
        >
          <X size={21} />
        </button>
        {children}
      </div>
    </dialog>
  )
}
function PublishForm({
  onPublish,
  initial,
}: {
  onPublish: (item: ListingInput) => Promise<void>
  initial?: Listing
}) {
  const [cat, setCat] = useState<Category>(initial?.category || "cafe")
  const [operation, setOperation] = useState(
    initial?.specs.Operación || "Alquiler"
  )
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  const [photos, setPhotos] = useState<string[]>(initial?.images || [])
  const formRef = useRef<HTMLFormElement>(null)
  useEffect(() => {
    if (!initial || !formRef.current) return
    const parts = initial.location.split(", ")
    const region = parts.pop()
    const values: Record<string, string | number | undefined> = {
      title: initial.title,
      price: initial.price ?? "",
      unit: initial.unit,
      city: parts.join(", "),
      region,
      description: initial.description,
      phone: initial.phone,
      variety: initial.specs.Variedad,
      presentation: initial.specs.Presentación,
      process: initial.specs.Proceso,
      humidity: parseFloat(initial.specs.Humedad || "") || "",
      quantity: initial.specs.Disponibilidad || initial.specs.Capacidad,
      operation: initial.specs.Operación,
      area: parseFloat(initial.specs.Superficie || "") || "",
      altitude: parseFloat(initial.specs.Altitud || "") || "",
      conditions: initial.specs.Condiciones || initial.specs.Características,
      service: initial.specs.Servicio,
    }
    for (const [key, value] of Object.entries(values)) {
      const field = formRef.current.elements.namedItem(key)
      if (
        field instanceof HTMLInputElement ||
        field instanceof HTMLSelectElement ||
        field instanceof HTMLTextAreaElement
      )
        field.value = String(value ?? "")
    }
  }, [initial])
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const d = new FormData(e.currentTarget)
    const get = (k: string) => String(d.get(k) || "").trim()
    const phone = get("phone").replace(/\D/g, "")
    if (phone && !/^58(412|414|416|424|426)\d{7}$/.test(phone)) {
      setError("Usa un móvil venezolano con código de país: 584121234567.")
      return
    }
    if (
      (get("priceKind") !== "cotizar" && Number(get("price")) <= 0) ||
      !get("title") ||
      !get("city") ||
      !get("description")
    ) {
      setError("Completa los campos y usa un precio mayor que cero.")
      return
    }
    const fields: Record<string, string> =
      cat === "cafe"
        ? {
            Variedad: get("variety"),
            Presentación: get("presentation"),
            Proceso: get("process"),
            Disponibilidad: get("quantity"),
            Humedad: get("humidity") ? `${get("humidity")} %` : "No declarada",
          }
        : cat === "terrenos"
          ? {
              Operación: get("operation"),
              Superficie: `${get("area")} ha`,
              Altitud: get("altitude")
                ? `${get("altitude")} m s. n. m.`
                : "No declarada",
              Condiciones: get("conditions"),
            }
          : cat === "servicios"
            ? {
                Servicio: get("service"),
                Capacidad: get("quantity"),
                "Base de cobro": get("unit"),
                Condiciones: get("conditions"),
              }
            : {
                Disponibilidad: get("quantity"),
                Características: get("conditions"),
              }
    setBusy(true)
    setError("")
    try {
      const files = d
        .getAll("photos")
        .filter((f): f is File => f instanceof File && f.size > 0)
      if (files.length + photos.length > 8)
        throw new Error("Puedes adjuntar hasta ocho fotografías.")
      const uploaded = [...photos]
      for (const file of files) {
        const form = new FormData()
        form.append("file", file)
        const result = await api<{ url: string }>("/media", {
          method: "POST",
          body: form,
        })
        uploaded.push(result.url)
      }
      if (!uploaded.length)
        throw new Error("Adjunta al menos una fotografía de tu oferta.")
      setPhotos(uploaded)
      const fileInput = formRef.current?.elements.namedItem("photos")
      if (fileInput instanceof HTMLInputElement) fileInput.value = ""
      await onPublish({
        title: get("title"),
        category: cat,
        price: get("priceKind") === "cotizar" ? null : Number(get("price")),
        ...readListingFields(d),
        version: initial?.version,
        unit: get("unit"),
        location: `${get("city")}, ${get("region")}`,
        phone,
        description: get("description"),
        image: uploaded[0]!,
        images: uploaded,
        tags: [categories.find((c) => c.id === cat)!.name],
        specs: fields,
      })
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <span className="eyebrow">UNA NUEVA OPORTUNIDAD</span>
      <h2>Comparte lo que ofreces.</h2>
      <p className="muted">
        Tu anuncio se enviará a revisión. La identidad del anunciante
        corresponde a tu cuenta.
      </p>
      <form ref={formRef} className="publish-form" onSubmit={submit}>
        <ListingFields category={cat} initial={initial} />
        <label>
          Categoría
          <select
            aria-label="Categoría"
            value={cat}
            onChange={(e) => setCat(e.target.value as Category)}
          >
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Título del anuncio
          <input
            name="title"
            required
            maxLength={90}
            placeholder="Ej. Café verde Caturra de Boconó"
          />
        </label>
        <div className="form-grid">
          <label>
            Precio en USD
            <input
              name="price"
              type="number"
              min="0.01"
              step="0.01"
              placeholder="Dejar vacío para cotizar"
            />
          </label>
          <label>
            Unidad de cobro
            <select name="unit" key={cat + operation}>
              {(cat === "terrenos"
                ? operation === "Venta"
                  ? ["ha", "finca"]
                  : ["ha / año", "ha / mes", "finca / mes"]
                : cat === "servicios"
                  ? ["kg de entrada", "muestra", "hora", "viaje", "servicio"]
                  : cat === "semillas"
                    ? ["planta", "kg de semilla", "lote"]
                    : cat === "equipos"
                      ? ["equipo", "día de alquiler"]
                      : cat === "insumos"
                        ? ["saco de 40 kg", "kg", "litro", "unidad"]
                        : ["kg", "saco de 60 kg", "lote"]
              ).map((u) => (
                <option key={u}>{u}</option>
              ))}
            </select>
          </label>
        </div>
        <div className="form-grid">
          <label>
            Municipio / localidad
            <input name="city" required maxLength={60} placeholder="Boconó" />
          </label>
          <label>
            Estado
            <select name="region">
              {states.map((r) => (
                <option key={r}>{r}</option>
              ))}
            </select>
          </label>
        </div>
        {cat === "cafe" && (
          <div className="form-grid">
            <label>
              Variedad
              <input
                name="variety"
                required
                placeholder="Caturra, Bourbon, Typica…"
              />
            </label>
            <label>
              Presentación
              <select name="presentation">
                <option>Verde / almendra</option>
                <option>Pergamino seco</option>
                <option>Cereza</option>
                <option>Tostado en grano</option>
                <option>Molido</option>
              </select>
            </label>
            <label>
              Proceso
              <select name="process">
                <option>Lavado</option>
                <option>Natural</option>
                <option>Honey</option>
                <option>Otro</option>
              </select>
            </label>
            <label>
              Humedad (%) · opcional
              <input
                type="number"
                name="humidity"
                min="0"
                max="100"
                step="0.1"
              />
            </label>
          </div>
        )}
        {cat === "terrenos" ? (
          <div className="form-grid">
            <label>
              Operación
              <select
                name="operation"
                value={operation}
                onChange={(e) => setOperation(e.target.value)}
              >
                <option>Alquiler</option>
                <option>Venta</option>
              </select>
            </label>
            <label>
              Superficie (ha)
              <input
                name="area"
                required
                type="number"
                min="0.01"
                step="0.01"
              />
            </label>
            <label>
              Altitud (m) · opcional
              <input name="altitude" type="number" min="0" max="6000" />
            </label>
            <label>
              Plazo, acceso y agua
              <input name="conditions" required />
            </label>
          </div>
        ) : (
          <>
            <label>
              {cat === "servicios"
                ? "Capacidad y disponibilidad"
                : "Cantidad y pedido mínimo"}
              <input
                name="quantity"
                required
                placeholder={
                  cat === "servicios"
                    ? "Ej. 1.000 kg por ciclo, previa reserva"
                    : "Ej. 600 kg, mínimo 30 kg"
                }
              />
            </label>
            {cat === "servicios" && (
              <label>
                Tipo de servicio
                <select name="service">
                  {[
                    "Secado",
                    "Beneficio húmedo",
                    "Trilla y clasificación",
                    "Tueste",
                    "Empaque",
                    "Catación y laboratorio",
                    "Transporte",
                    "Asistencia agronómica",
                    "Cosecha y mano de obra",
                    "Almacenamiento",
                    "Mantenimiento de equipos",
                  ].map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </label>
            )}
            {cat !== "cafe" && (
              <label>
                Características y condiciones
                <input
                  name="conditions"
                  required
                  placeholder="Procedencia, plazos, estado, requisitos…"
                />
              </label>
            )}
          </>
        )}
        <label>
          Descripción
          <textarea
            name="description"
            required
            minLength={20}
            maxLength={2000}
            rows={3}
            placeholder="Describe tu oferta y las condiciones para negociar (mín. 20 caracteres)."
          />
        </label>
        <label>
          Fotografías reales (JPG, PNG o WebP · hasta 5 MB cada una)
          <input
            name="photos"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            required={!photos.length}
          />
        </label>
        {photos.length > 0 && (
          <div className="upload-thumbs">
            {photos.map((src) => (
              <div key={src}>
                <img src={imagePath(src)} alt="Fotografía adjunta" />
                <button
                  type="button"
                  onClick={() =>
                    setPhotos((prev) => prev.filter((p) => p !== src))
                  }
                >
                  Quitar
                </button>
              </div>
            ))}
          </div>
        )}
        <label>
          WhatsApp · opcional
          <input name="phone" type="tel" placeholder="584121234567" />
          <small>
            Se mostrará en tu ficha. Incluye 58, sin el cero inicial.
          </small>
        </label>
        <label className="checkbox">
          <input type="checkbox" required />
          Confirmo que puedo ofrecer este producto o servicio y que los datos
          son correctos.
        </label>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <button className="btn primary" type="submit" disabled={busy}>
          {busy ? "Enviando…" : "Enviar a revisión"} <ArrowRight size={17} />
        </button>
      </form>
    </>
  )
}
function RequestForm({
  onPublish,
}: {
  onPublish: (r: RequestInput) => Promise<void>
}) {
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  return (
    <>
      <span className="eyebrow">CUÉNTANOS QUÉ NECESITAS</span>
      <h2>Publica una solicitud.</h2>
      <p className="muted">
        Describe tu necesidad para recibir propuestas de productores y
        prestadores.
      </p>
      <form
        className="publish-form"
        onSubmit={async (e) => {
          e.preventDefault()
          const d = new FormData(e.currentTarget)
          const get = (key: string) => String(d.get(key) || "").trim()
          if (
            ["title", "location", "quantity", "budget", "description"].some(
              (k) => !get(k)
            )
          )
            return
          setBusy(true)
          setError("")
          try {
            await onPublish({
              title: get("title"),
              location: get("location"),
              quantity: get("quantity"),
              budget: get("budget"),
              description: get("description"),
              deadline: get("deadline")
                ? new Date(get("deadline")).toISOString()
                : null,
              quantityValue: get("quantityValue")
                ? Number(get("quantityValue"))
                : undefined,
              quantityUnit: get("quantityUnit") || undefined,
              budgetValue: get("budgetValue")
                ? Number(get("budgetValue"))
                : undefined,
            })
          } catch (e) {
            setError((e as Error).message)
          } finally {
            setBusy(false)
          }
        }}
      >
        <label>
          ¿Qué buscas?
          <input
            name="title"
            required
            maxLength={90}
            placeholder="Busco café verde para mi tostadora"
          />
        </label>
        <label>
          Ubicación
          <input
            name="location"
            required
            maxLength={100}
            placeholder="Municipio, estado"
          />
        </label>
        <div className="form-grid">
          <label>
            Cantidad y unidad
            <input
              name="quantity"
              required
              maxLength={80}
              placeholder="300 kg / mes"
            />
          </label>
          <label>
            Presupuesto y unidad
            <input
              name="budget"
              required
              maxLength={80}
              placeholder="Hasta USD 7 / kg"
            />
          </label>
        </div>
        <div className="form-grid">
          <label>
            Cantidad numérica
            <input
              name="quantityValue"
              type="number"
              min="0.001"
              step="0.001"
            />
          </label>
          <label>
            Unidad
            <input name="quantityUnit" maxLength={40} />
          </label>
          <label>
            Presupuesto numérico (USD)
            <input name="budgetValue" type="number" min="0.01" step="0.01" />
          </label>
          <label>
            Fecha límite
            <input name="deadline" type="datetime-local" />
          </label>
        </div>
        <label>
          Detalles
          <textarea
            name="description"
            required
            rows={4}
            minLength={20}
            maxLength={2000}
          />
        </label>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <button className="btn primary" disabled={busy}>
          {busy ? "Publicando…" : "Publicar solicitud"} <ArrowRight size={16} />
        </button>
      </form>
    </>
  )
}
