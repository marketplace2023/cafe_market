import { Link } from "react-router"
import { ArrowLeft, ArrowUpRight } from "lucide-react"
import { categories, categoryDetails, categoryImages, imagePath } from "./data"

export function CategoriesPage() {
  return (
    <section className="categories-page container">
      <Link to="/" className="text-link">
        <ArrowLeft size={15} /> Volver al inicio
      </Link>
      <div className="categories-intro">
        <span className="eyebrow">CADA ETAPA, UNA OPORTUNIDAD</span>
        <h1>Todas las categorías</h1>
        <p>
          Del primer brote al último grano. Conoce qué puedes encontrar en cada
          categoría y explora las ofertas para tu próximo proyecto.
        </p>
      </div>
      <div className="category-directory">
        {categories.map((category) => {
          const detail = categoryDetails[category.id]
          const href = `/marketplace?categoria=${category.id}`
          return (
            <article className="category-directory-card" key={category.id}>
              <Link
                to={href}
                className="category-directory-image"
                aria-label={`Explorar ${category.name}`}
              >
                <img
                  src={imagePath(categoryImages[category.id])}
                  alt=""
                  loading="lazy"
                  decoding="async"
                />
              </Link>
              <div className="category-directory-content">
                <span className="eyebrow">{category.detail}</span>
                <h2>
                  <Link to={href}>{category.name}</Link>
                </h2>
                <p>{detail.description}</p>
                <ul
                  className="category-examples"
                  aria-label={`Ejemplos de ${category.name}`}
                >
                  {detail.examples.map((example) => (
                    <li key={example}>{example}</li>
                  ))}
                </ul>
                <Link to={href} className="category-directory-action">
                  {detail.action}
                  <ArrowUpRight size={18} />
                </Link>
              </div>
            </article>
          )
        })}
      </div>
      <div className="categories-outro">
        <div>
          <h2>¿Quieres explorar todas las ofertas?</h2>
          <p>
            Encuentra productos, terrenos y servicios de toda la cadena
            cafetera.
          </p>
        </div>
        <Link to="/marketplace" className="btn primary">
          Ver todo el marketplace <ArrowUpRight size={17} />
        </Link>
      </div>
    </section>
  )
}
