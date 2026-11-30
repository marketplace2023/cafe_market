# CaféMarket

Marketplace cafetero con **React + Vite, API Hono y PostgreSQL**. Los anuncios, cuentas, sesiones, favoritos, solicitudes y conversaciones se almacenan en la base de datos. El frontend no usa `localStorage` para datos del negocio.

## Puesta en marcha local

Requisitos: Node >=20.19, npm y Docker en ejecución.

```sh
npm install
npm run setup:local
npm run db:migrate
npm run db:seed
npm run dev
```

`setup:local` crea `.env` con una contraseña aleatoria para PostgreSQL y levanta el contenedor con volumen persistente. No sobrescribe un `.env` existente. `db:seed` carga ejemplos y cuentas **solo para desarrollo**; se niega a ejecutarse con `NODE_ENV=production`. No es necesario sembrar ejemplos para usar el proyecto.

- Web: http://localhost:5173
- API: http://localhost:4001/api/health
- Panel agricultor: http://localhost:5173/agricultor
- Panel administrador: http://localhost:5173/admin
- PostgreSQL local: puerto 5436; volumen Docker `cafe_postgres`.

Cuentas locales del seed, contraseña **`CafeLocal2026!`**:

| Cuenta                       | Rol                   |
| ---------------------------- | --------------------- |
| `admin@cafemarket.local`     | Administrador         |
| `productor@cafemarket.local` | Productor / prestador |
| `comprador@cafemarket.local` | Comprador             |

Las publicaciones del seed se marcan como ejemplos, pero son registros reales en PostgreSQL. Los anuncios creados por usuarios tienen su propia cuenta y fotografías. Los datos de la anterior demo del navegador no se importan automáticamente porque no tenían propietario autenticado.

## Operaciones implementadas

- Registro e inicio/cierre de sesión. Contraseñas derivadas con scrypt, sesiones aleatorias guardadas como hash, cookie HttpOnly/SameSite y revocación al cerrar sesión o suspender una cuenta.
- Compradores y productores; un comprador puede activar su perfil de productor sin perder sus datos. El registro público no permite crear administradores.
- Catálogo de café, semillas/viveros, terrenos, servicios, maquinaria e insumos, con búsqueda y filtros.
- Página `/categorias` con imágenes, explicación y ejemplos de cada categoría, y enlaces a sus ofertas filtradas. Los enlaces de categoría conservan su selección al recargar o volver con el navegador.
- Ficha independiente `/anuncios/:slug`, consultada por API. Conserva su URL al editar; maneja registros no disponibles y anuncios cerrados. No abre una ventana modal para mostrar productos.
- Publicación y edición con características por categoría, precio y unidad explícitos, y hasta ocho fotografías JPG/PNG/WebP de hasta 5 MB cada una.
- Subida persistente en disco y asociación de cada imagen con su propietario. El servidor valida tamaño, firma de archivo y propiedad antes de asociarla a un anuncio.
- Moderación: una publicación nueva o editada pasa a `pendiente`. El administrador aprueba o rechaza con motivo. El productor puede pausar y reactivar anuncios aprobados, o cerrarlos.
- Favoritos asociados a la cuenta y disponibles desde otros dispositivos.
- Solicitudes de compra privadas en `/mi-espacio/solicitudes`: el comprador gestiona sus solicitudes y el productor consulta las activas para responder. Listado y ficha requieren sesión también en la API. Las antiguas URLs `/solicitudes` redirigen al panel privado; la portada, el menú y el pie públicos no muestran solicitudes.
- Consultas y respuestas privadas entre las dos partes de una publicación. El destinatario se determina en el servidor. Los anuncios cerrados no reciben consultas nuevas.
- Panel agricultor `/agricultor`: acceso propio y menú de anuncios, fincas, solicitudes, cotizaciones, conversaciones y perfil comercial.
- Panel administrador `/admin`: acceso propio y menú de publicaciones, usuarios, verificación comercial, incidencias e historial. Los permisos se vuelven a comprobar en BD en cada petición.
- Panel comprador `/mi-espacio`: solicitudes, favoritos y conversaciones. Las rutas existentes de Mi espacio siguen disponibles.
- Validación Zod compartida, consultas SQL parametrizadas, restricciones y claves foráneas, y transacciones con bloqueo para transiciones de estado.

## Interfaz y componentes

Se mantiene el diseño cafetero adaptable y se usan componentes de sus registros oficiales, con las importaciones adaptadas al monorepo y colores cafeteros:

- **Magic UI:** [Border Beam](https://magicui.design/docs/components/border-beam), integrado en portada y galería de producto.
- **Aceternity UI:** [Background Gradient](https://ui.aceternity.com/components/background-gradient), integrado en la sección del ecosistema y la tarjeta de contacto.
- **React Icons:** iconos de WhatsApp, proveedor, ubicación, consulta, favoritos y navegación en las nuevas fichas y cuentas. Lucide se conserva en el catálogo existente.
- **Motion:** animaciones de los componentes; se respeta `prefers-reduced-motion`.

Los componentes de Magic UI y Aceternity se distribuyen como código fuente en `apps/web/src/components/ui`; no necesitan paquetes npm con esos nombres. Los diálogos que quedan se usan para formularios y acceso, tienen centrado explícito y bloquean el desplazamiento de fondo.

## Modelo de negocio cafetero

Las unidades se validan por categoría. Un kg de pergamino, de café verde o recibido para secado no representa el mismo producto. El sistema no ordena todos los anuncios por un precio numérico que mezcle esas unidades. En alquiler de terreno la unidad incluye el plazo; la venta utiliza hectárea o finca.

Se admiten café cereza, pergamino, verde, tostado y molido; variedades y procesos; semillas, plantas; superficie, altitud y condiciones del terreno; capacidad y base de cobro de los servicios. El registro de oferta incluye secado, beneficio, trilla, tueste, empaque, catación, transporte, asistencia agronómica, cosecha, almacenamiento y mantenimiento.

Referencias: [FNC: comercialización](https://magdalena.federaciondecafeteros.org/servicios-al-caficultor/aprenda-a-vender-su-cafe/), [factor de rendimiento](https://federaciondecafeteros.org/app/uploads/2022/06/Factor-de-rendimiento.pdf) y [Cenicafé: beneficio de calidad](https://publicaciones.cenicafe.org/index.php/infografias/article/view/2878). Estas referencias orientan el dominio; no se aplican automáticamente precios ni requisitos colombianos a Venezuela.

GanadoMarket se usó como referencia de arquitectura y de recorridos: propiedad de publicaciones, revisión al editar, permisos actuales desde BD, solicitudes, contacto y paneles. La implementación cafetera usa migraciones SQL y `pg`, no Drizzle. El proyecto ganadero no se modificó.

## Comprobar

```sh
npm run typecheck
npm run build
npm run test:api
npx playwright install chromium
npm run test:e2e
```

Las pruebas del API crean **`cafemarket_test`**, aplican migraciones y verifican sesiones, permisos, fotos, validación, moderación, favoritos, consultas, edición, cierre y suspensión. El usuario de PostgreSQL necesita permiso para crear esa base de pruebas. No vacían la base de desarrollo.

Playwright verifica los recorridos en escritorio y móvil contra la API real: URL y recarga de ficha, estado inexistente, registro, centrado del formulario, favoritos entre sesiones, subida de fotos, publicación/aprobación/edición/cierre y conversación entre dos cuentas. Requiere el seed local para el administrador y catálogo de referencia. Al terminar elimina únicamente las cuentas sintéticas `e2e-<timestamp>-<identificador>@test.local` y sus registros de prueba.

## Estructura y API

```text
apps/api/       API Hono, autenticación, SQL, migraciones y pruebas
apps/web/       React, rutas, fichas, formularios y paneles
packages/shared/ Tipos y validaciones Zod del dominio
packages/ui/    Estilos y componentes compartidos
```

| Ruta                                                     | Uso                                 |
| -------------------------------------------------------- | ----------------------------------- |
| `POST /api/auth/register`, `/login`, `/logout`           | Cuenta y sesión                     |
| `GET /api/auth/me`, `PUT /api/auth/me`                   | Sesión y perfil                     |
| `POST /api/auth/producer`                                | Activar perfil productor            |
| `GET /api/listings`, `/listings/:slug`                   | Catálogo y ficha                    |
| `POST /api/listings`, `PUT /api/listings/:id`            | Crear/editar; productor propietario |
| `PATCH /api/listings/:id/status`                         | Pausar, reactivar o cerrar          |
| `POST /api/media`                                        | Subir imagen autenticada            |
| `GET /api/favorites`, `/favorites/listings`              | Favoritos de la cuenta              |
| `PUT`, `DELETE /api/favorites/:id`                       | Guardar/quitar favorito             |
| `GET`, `POST /api/requests`                              | Solicitudes                         |
| `GET /api/requests/:id`, `PATCH /api/requests/:id/close` | Ficha y cierre                      |
| `POST /api/inquiries`, `POST /api/inquiries/:id/replies` | Consulta y respuesta                |
| `GET /api/me/listings`, `/me/requests`, `/me/inquiries`  | Datos privados de la cuenta         |
| `GET /api/admin/listings`, `/users`, `/audit`            | Administración                      |
| `PATCH /api/admin/listings/:id`, `/admin/users/:id`      | Moderar o suspender/reactivar       |

`GET /api/listings` acepta `q`, `category` y `region`; devuelve hasta 200 anuncios. La interfaz actual filtra el catálogo cargado. La administración devuelve hasta 500 anuncios; el historial, 200 acciones. La paginación para volúmenes mayores es trabajo posterior.

## Ejecución de producción

### Netlify con PostgreSQL

El repositorio se despliega desde la raíz. [`netlify.toml`](netlify.toml) publica la web de Vite y empaqueta las funciones de `netlify/functions`. Las llamadas a `/api` mantienen el mismo dominio del sitio. La función abre la conexión a PostgreSQL con las variables del servidor y aplica los permisos de la API.

1. Enlaza la raíz del repositorio a un proyecto con Netlify Database. Netlify inyecta `NETLIFY_DB_URL` en la función y aplica los archivos de `apps/api/migrations` al publicar. Para usar otro PostgreSQL, define su conexión TLS en `DATABASE_URL` y aplica `npm run db:migrate` antes de publicar. Usa un proyecto sin Netlify Database si todas las operaciones se harán en ese PostgreSQL externo.
2. Una vez aplicado el esquema, crea el administrador con `npm run admin:create` y credenciales propias en el entorno. Si ejecutas el comando localmente contra Netlify Database, pasa la conexión de producción en `DATABASE_URL` y usa `CAFEMARKET_DB_TRANSPORT=websocket`. Las cuentas de ejemplo son para el entorno local.
3. El correo es opcional para el despliegue. Sin proveedor, la verificación y la recuperación por correo quedan desactivadas. Para usar la API de Brevo, configura `BREVO_API_KEY` como secreto de Functions y `BREVO_SENDER_EMAIL` con un remitente verificado. Para usar SMTP, configura `SMTP_HOST`, `SMTP_PORT`, `SMTP_FROM`, `SMTP_USER` y `SMTP_PASSWORD`. Usa `SMTP_SECURE=true` si el proveedor usa TLS implícito. Puedes definir `OPERATOR_NAME` y `SUPPORT_EMAIL` para mostrarlos en las páginas informativas. Activa `LEGAL_REVIEWED=true` cuando hayas revisado los documentos de operación. Netlify ofrece la URL principal de forma automática y puedes definir `APP_ORIGIN` si necesitas fijar el dominio HTTPS.
4. Despliega por Git o con `netlify deploy --filter web --build --prod` desde la raíz del repositorio enlazado. Comprueba `/api/health`, `/marketplace`, `/admin` y la carga de un archivo.

En Netlify, las cargas nuevas admiten hasta 4 MiB por archivo. Las fotos se guardan en el almacén `cafemarket-uploads` y los documentos privados en `cafemarket-private-documents`. La API sigue comprobando permisos antes de descargar un documento. Si trasladas una base existente, importa sus datos, vuelve a aplicar las migraciones y copia los archivos a esos almacenes con sus nombres originales mediante `netlify blobs:set <almacén> <nombre> --input <archivo>`. Conserva junto al respaldo de PostgreSQL una copia de ambos almacenes. El respaldo de Docker cubre el entorno local.

La función `mail` procesa cada minuto el correo pendiente en producción. Para probar las rutas en local, ejecuta `npm run db:migrate`, `npm run build` y `netlify dev --filter web --offline --no-open --skip-gitignore` desde la raíz. El emulador sirve portales y API en `http://localhost:8888`.

Referencias de Netlify para [Functions](https://docs.netlify.com/build/functions/api/), [variables de entorno](https://docs.netlify.com/build/functions/environment-variables/) y [Blobs](https://docs.netlify.com/build/data-and-storage/netlify-blobs/).

### Servidor Node.js

```sh
npm ci --include=dev
npm run db:migrate
npm run build
npm run start --workspace api
```

Configura las variables reales del servidor: `DATABASE_URL`, `NODE_ENV=production`, `APP_ORIGIN` con el origen HTTPS público, `PORT` y `UPLOADS_DIR` en almacenamiento persistente. El servidor compilado sirve la web, `/api`, las fotografías y el fallback de rutas del frontend en un mismo origen. El proxy de Vite se usa solo en desarrollo.

Para crear un administrador propio, define `ADMIN_EMAIL` y `ADMIN_PASSWORD` (mínimo 12 caracteres) en el entorno y ejecuta `npm run admin:create`. No hay una contraseña de administrador predeterminada en producción. El archivo `.env`, las fotografías subidas y los compilados no se versionan.

## Límites explícitos

La plataforma admite cotizaciones, acuerdos y reserva de disponibilidad. Los pagos se gestionan entre las partes y los precios se muestran en USD.

Las imágenes del seed son ilustrativas: [Sucafina](https://sucafina.com/na/offerings/corazon-de-jesus-typica-natural), [Ally Open](https://allyopen.com/blogs/get-inspired/understanding-coffee-nurseries), [Pexels/Rexzone](https://www.pexels.com/photo/17366133/), [LG Botanicals](https://www.lgbotanicals.com/Green-Coffee-Bean-Oil_p_2599.html) y Unsplash. No acreditan las fincas de los ejemplos. Para un catálogo comercial, usa las fotos reales del formulario o imágenes con licencia documentada.

Las categorías usan fotografías locales. Maquinaria: [Amirhossein Soltani / Unsplash](https://unsplash.com/photos/_h8x2FMqiW0). Insumos: [fotografía de jardinería / Unsplash](https://images.unsplash.com/photo-1416879595882-3373a0480b5b).
