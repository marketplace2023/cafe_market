# CaféMarket: auditoría de brechas del marketplace cafetero

- **Autor:** developjunior2025, obtenido de la configuración de Git.
- **Fecha de inspección:** 2026-11-27.
- **Estado:** inspección inicial con evidencia de código y fuentes públicas. Pendiente de revisión independiente Goldfish conforme al punto de confirmación de EGM.
- **Base local:** árbol de trabajo actual, incluidos archivos modificados y sin confirmar; HEAD `0493c08` no representa por sí solo lo inspeccionado.
- **Encargo:** auditar una plataforma cuya idea ya está definida. Este documento no autoriza ni implementa funcionalidades.

## Overview — resultado principal

**El mayor hueco está entre contactar y completar una operación.** CaféMarket tiene datos persistentes, cuentas, ofertas, moderación, favoritos y conversaciones. No tiene una representación del acuerdo: cotización, cantidad comprometida, condiciones aceptadas, entrega, resultado del servicio o incidencia. Por eso puede generar contactos, pero todavía no permite reconstruir qué se pactó ni qué se cumplió.

Hay también brechas anteriores a la negociación: precios que solo pueden ser fijos, disponibilidad escrita como texto, atributos cafeteros poco validados, ausencia de perfiles comerciales verificables y búsqueda limitada al catálogo cargado. Agregar más categorías o efectos visuales no resuelve estas diferencias.

Esto no significa que deba copiar toda la operación de un importador internacional. El alcance existente combina café, semillas, terrenos, servicios, maquinaria e insumos en Venezuela. Necesita tratar de forma distinta esas operaciones, manteniendo las solicitudes de compra dentro de los paneles privados de compradores y vendedores.

## Método y límites

Se inspeccionaron esquema SQL, validaciones compartidas, rutas de la API, autenticación, carga de imágenes, formularios, paneles, navegación y pruebas existentes. Se consultaron páginas públicas de cinco referentes. Se hicieron comprobaciones locales de solo lectura y validaciones puras de datos ficticios; no se crearon cuentas, ofertas, pedidos ni mensajes durante esta auditoría.

Los estados usados son:

- **Existe:** hay código y almacenamiento o recorrido identificable.
- **Parcial:** existe una parte, pero no cubre la operación completa.
- **No implementado en el árbol inspeccionado:** no se encontró modelo, ruta o interfaz que lo sostenga.
- **Por comprobar:** hace falta una prueba específica o evidencia externa que no estuvo disponible.

Las funcionalidades de terceros se distinguen entre controles visibles y procesos descritos por el propio proveedor. No se registraron cuentas ni se ejecutaron compras, pagos, muestras o contratos en esas plataformas. No se ha verificado un ranking de tamaño, ventas o cuota de mercado: son **referentes de modelos distintos**, no una clasificación de las plataformas más grandes.

## Analysis — referencias y comparación

### 1. Qué aporta cada referente

| Referente | Evidencia consultada | Diferencia útil para CaféMarket |
| --- | --- | --- |
| **TodoParaCafe** | La tienda permite explorar subcategorías, proveedores, precios fijos y ofertas a consultar, con paginación. Su explicación para vendedores describe verificación inicial, gestión de catálogo, existencias, pedidos y avisos. [Tienda](https://www.todoparacafe.com/shop), [cómo funciona](https://www.todoparacafe.com/como-funciona). | Es el comparable más cercano por combinar productos y servicios. CaféMarket necesita modalidades de precio, ficha comercial del proveedor y seguimiento posterior al contacto. |
| **Algrano** | Describe búsqueda de café, solicitud de muestras, compra, servicios opcionales y seguimiento de entrega. Distingue vendedor registrado de verificado para publicar ofertas públicas. [Compra](https://algrano.com/how-it-works), [alta de vendedores](https://help.algrano.com/how-can-i-sell-coffee-on-algrano-1). | Es referente para lotes, muestras, confianza y acuerdo comercial. Su operación internacional no es un requisito automático para terrenos o servicios locales. |
| **TYPICA** | Wish List recoge preferencias y conecta solicitudes con ofertas; el recorrido descrito pasa por muestras y precompra. Sus ofertas distinguen stock y preorden. [Wish List](https://typica.coffee/en/about-wish-list), [ofertas](https://typica.coffee/en/offer-lists?page=1). | La demanda puede producir propuestas concretas y comparables. En CaféMarket actualmente produce mensajes, sin una oferta comercial vinculada. |
| **Sucafina** | Sus preguntas frecuentes describen muestras y filtros por ubicación del café, origen, certificación y notas sensoriales, además de evaluación de calidad. [Preguntas frecuentes](https://www.sucafina.com/emea/About/FAQ). | Sirve como referencia de descubrimiento y ficha técnica. Es un comerciante de café; no se presupone que su modelo sea el de un marketplace abierto de múltiples vendedores. |
| **Almacena** | Describe verificación de contrapartes, documentación, logística, almacenamiento y financiación vinculados al comercio de café. [Plataforma](https://www.almacenaplatform.com/). | Evidencia que completar una operación necesita procesos y responsables, además de pantallas. La financiación y exportación serían una ampliación de negocio, no una reparación básica. |

**Límites de la evidencia externa.** TodoParaCafe muestra una página de licitaciones, pero el contenido recuperado solo permitió identificar el encabezado; no demuestra un proceso de evaluación o adjudicación. Algunas fichas y tiendas individuales devolvieron tiempo de espera. Su portada anuncia seguridad y compra en línea, mientras sus términos delimitan responsabilidades; no se concluye que exista una garantía de devolución comprobada. [Licitaciones](https://www.todoparacafe.com/licitaciones), [términos](https://www.todoparacafe.com/terms).

Beyco se exploró como referencia adicional, pero el dominio consultado redirigió a una aplicación de acceso que requiere JavaScript. No se atribuyen capacidades actuales de su producto privado ni se usa esa inspección incompleta como prueba de una brecha.

### 2. Qué existe realmente en CaféMarket

| Área | Estado comprobado | Límite actual |
| --- | --- | --- |
| Persistencia y cuentas | PostgreSQL, migraciones, contraseñas derivadas, sesiones en BD, permisos revisados por petición. [E1], [E5]. | No se identifican verificación del correo, recuperación de contraseña ni gestión completa de cuenta en la interfaz. |
| Catálogo | Seis categorías, imágenes, página explicativa y fichas con URL. [E9], [E10]. | Clasificación amplia; no hay subcategorías ni búsqueda por atributos cafeteros. |
| Publicación | Alta y edición con fotos propias; envío a revisión; aprobación o rechazo. [E3], [E9]. | No hay precio a consultar ni validación suficiente de calidad y disponibilidad. |
| Gestión del vendedor | Ver, editar, pausar, reactivar y cerrar publicaciones propias. [E3], [E9]. | Cerrar un anuncio no registra una venta, un alquiler ni un servicio realizado. |
| Demanda privada | Comprador: solicitudes propias. Productor: solicitudes activas para responder. Listado y detalle exigen sesión. [E4]. | Cantidad y presupuesto son texto; no hay propuesta estructurada, fecha límite ni adjudicación. |
| Contacto | WhatsApp opcional y consultas con respuestas privadas. [E4], [E8]. | No hay avisos de mensajes, estado de lectura, adjuntos comerciales o bloqueo de interlocutores. |
| Administración | Moderación, suspensión de usuarios e historial de determinadas acciones. [E3], [E8]. | No hay bandeja de denuncias, verificación comercial documentada ni gestión de incidencias. |

No debe confundirse moderar una publicación con verificar a su vendedor, ni una conversación con una transacción. Son registros y compromisos diferentes.

### 3. Brechas priorizadas

**P0:** requisito operativo antes de exposición pública general. **P1:** afecta a la negociación, confianza o uso del núcleo existente. **P2:** mejora o ampliación que necesita validación de demanda. Las prioridades son conclusiones de esta inspección, todavía sin aprobación de implementación ni revisión Goldfish.

| ID | Prioridad | Hueco y evidencia local | Consecuencia y resultado que habría que conseguir |
| --- | --- | --- | --- |
| G01 | P1 | **Precio únicamente fijo.** `price` debe ser positivo y la columna no admite ausencia de importe. [E1], [E2]. | Un secado que depende del estado del grano o una máquina a medida obliga a inventar un precio. Se necesita distinguir precio fijo, desde, negociable y a cotizar, con unidad y alcance explícitos. La tienda de TodoParaCafe muestra ofertas a consultar; no obliga a copiar su checkout. |
| G02 | P1 | **No existe acuerdo comercial.** No hay tablas ni rutas de cotizaciones, pedidos, contratos o aceptación. [E1], [E3]. | La plataforma pierde el precio pactado, cantidad, condiciones y resultado. Hace falta poder vincular una propuesta y un acuerdo a una oferta o solicitud, aunque el pago siga siendo externo. |
| G03 | P1 | **Disponibilidad sin control operativo.** Cantidad, mínimo y capacidad se guardan en textos dentro de `specs`. Solo hay un estado general del anuncio. [E1], [E2], [E9]. | No se descuentan ventas parciales ni se impide comprometer el mismo lote o capacidad dos veces. Hace falta distinguir cantidad publicada, disponible y comprometida; los servicios necesitan capacidad por período, no solo stock. |
| G04 | P1 | **Datos de café insuficientes para comparar lotes.** No hay campos propios para cosecha, finca, lote, especie, calidad documentada, muestra o rendimiento. Los atributos admiten texto libre. [E2], [E9]. | Una variedad o puntaje escritos no acreditan calidad ni trazabilidad. La ficha debe separar datos declarados, medidos y verificados, con evidencia y fecha cuando corresponda. Muestras y evaluación aparecen en Algrano y TYPICA. |
| G05 | P1 | **Proveedor sin identidad comercial demostrable.** Hay nombre, email, móvil y rol, pero no entidad comercial, finca relacionada, documentación ni estado de verificación. [E1], [E5]. | Un comprador no puede contrastar quién presta el servicio o vende el lote. Se necesita un perfil de negocio y un proceso de revisión; activar el rol productor no debería confundirse con estar verificado. |
| G06 | P1 | **Servicios tratados como anuncios genéricos.** Tipo, capacidad y condiciones existen; no hay orden de trabajo, fechas, recepción, resultado, merma o conformidad. [E1], [E9]. | Para secado, trilla o tueste queda ambiguo qué kg se reciben, qué se entrega y cómo se acepta el resultado. Se necesita una solicitud de servicio y una cotización con condiciones medibles. |
| G07 | P1 | **Terrenos sin recorrido de negociación propio.** Operación, superficie y altitud se guardan junto a una condición de texto. No hay finca independiente, visita, plazo estructurado o documentos privados. [E1], [E9]. | Ver una finca no basta para acordar acceso, duración, uso del agua y responsabilidades. Hacen falta información comercial del terreno y seguimiento de visita/propuesta. Documentos y ubicación precisa no deben publicarse por defecto. |
| G08 | P1 | **Búsqueda incompleta al crecer el catálogo.** La API limita a 200 ofertas; la web descarga sin parámetros y filtra localmente. [E3], [E7], [E9]. | La oferta 201 puede no aparecer aunque coincida con la búsqueda. El buscador debe consultar el servidor y paginar antes de añadir filtros más sofisticados. |
| G09 | P1 | **Cuenta y respuesta sin continuidad.** No hay recuperación de contraseña, verificación de contacto ni notificaciones de consultas o decisiones. [E3], [E5], [E8]. | Un usuario puede perder el acceso o dejar una propuesta sin atender. Hace falta recuperación y avisos con estado de entrega; un mensaje guardado no equivale a que el destinatario se haya enterado. |
| G10 | P1 | **Faltan denuncias y soporte de incidentes.** La administración puede suspender o retirar, pero no hay caso, denunciante, evidencia ni resolución de una incidencia. [E1], [E8]. | Las partes no tienen cómo reportar una oferta falsa o un incumplimiento dentro de la plataforma. Se necesita un canal y un registro de atención, sin prometer una mediación que no se opera. |
| G11 | P2 | **Solicitudes sin propuestas comparables.** La respuesta es un mensaje; no enlaza una oferta propuesta, cantidad, vigencia y precio acordables. [E4]. | El comprador debe comparar conversaciones manualmente. Una propuesta vinculada a la solicitud permitiría aceptarla, rechazarla o pedir cambios. Wish List de TYPICA es referencia de conexión oferta-demanda, no una obligación de copiar su operación internacional. |
| G12 | P2 | **Sin tienda o página comercial del proveedor.** La ficha muestra el nombre de la cuenta; no hay ruta de proveedor con catálogo, cobertura y antecedentes. [E8], [E9]. | Se dificulta evaluar al mismo negocio y comprarle nuevamente. Una página comercial aporta más que agregar un logotipo sin datos verificables. |
| G13 | P2 | **Taxonomía poco profunda.** Empaques quedan repartidos entre insumos/servicios; no se distinguen formación, infraestructura, laboratorio o accesorios de cafetería. [E2], [E9]. | Algunas ofertas encajan solo de forma genérica. La tienda de TodoParaCafe separa estas familias. Se necesita decidir subcategorías según la oferta real; no convertir automáticamente cada una en una aplicación distinta. |
| G14 | P2 | **Entrega y coste final fuera del acuerdo.** Transporte es un servicio anunciado, sin vínculo con una operación ni dirección, responsable, fecha o importe final. [E1], [E9]. | El comprador no puede reconstruir coste puesto en destino ni compromisos de entrega. Primero puede bastar un acuerdo con logística externa; integrar transportistas requiere comprobar uso real. |
| G15 | P2 | **Compartir y adquirir tráfico.** El HTML tiene metadatos generales; no se identifican metadatos de producto, vista previa específica de WhatsApp ni sitemap. [E11]. | Compartir la URL funciona, pero los rastreadores que no ejecutan la aplicación pueden recibir solo el título general. Falta verificar las vistas previas y servir metadatos de cada ficha. |
| G16 | P2 | **Sin medición del resultado comercial.** El historial registra algunas acciones administrativas y estados, pero no pedidos o acuerdos, visitas, respuesta o conversión. [E1], [E3]. | No hay base para afirmar qué categorías generan negocios ni para calcular una comisión por venta. Se necesitan definiciones de consulta útil, acuerdo y cierre antes de construir un tablero. |

**Contrapunto a G02–G03:** si el servicio se mantiene deliberadamente como clasificados de contacto, se puede operar sin carrito o pagos. Aun así conviene conocer disponibilidad y resultado. Convertirse en intermediario de cobro, garantía o financiación exige decisiones de negocio y operación que esta auditoría no toma.

### 4. Hallazgos técnicos reproducidos, separados de la comparación comercial

Estas comprobaciones no enviaron publicaciones a la API ni modificaron la base de datos:

| Prueba | Resultado observado | Alcance de la conclusión |
| --- | --- | --- |
| Validación de un precio `0.001` | El esquema compartido lo acepta. | La precisión de entrada no coincide con los dos decimales de la columna. |
| `SELECT 0.001::numeric(14,2)` | Devuelve `0.00`. | Ese resultado contradice `CHECK(price>0)`. El fallo de inserción y su respuesta HTTP son inferencias del código; no se ejecutó esa escritura. |
| Precio cero para representar una cotización | El esquema lo rechaza. | No hay una modalidad explícita «a consultar». Cero tampoco sería un sustituto adecuado de esa modalidad. |
| Humedad `999%`, disponibilidad `-100 kg` y presentación/proceso inventados | La validación de una oferta ficticia los acepta como texto. | El formulario restringe algunos valores, pero el servidor no aplica esas restricciones al contenido de `specs`. Debe validar reglas del dominio por categoría. |
| `GET /api/health` | HTTP 200. | La API local respondió durante la inspección; no acredita disponibilidad sostenida. |
| `GET /api/requests` sin sesión | HTTP 401. | La restricción privada del listado está activa. No se detectó aquí una exposición pública de solicitudes. |

La corrección de decimales y atributos debe acompañarse de pruebas que esperen errores de validación comprensibles. No procede reportar estas entradas como un ataque explotado ni afirmar que ya causaron ventas incorrectas.

### 5. Preparación para operar con usuarios reales

| ID | Prioridad | Evidencia y límite | Condición que habría que acreditar |
| --- | --- | --- | --- |
| O01 | P0 antes de exposición pública | El seed crea cuentas locales con credenciales conocidas. Se impide ejecutarlo en producción, pero cambiar `NODE_ENV` no elimina registros existentes de una BD de desarrollo. [E12]. | Separación de entornos y eliminación o desactivación controlada de accesos de ejemplo antes de publicar. No se afirma que exista un despliegue público comprometido. |
| O02 | P0 antes de exposición pública | Hay volumen de PostgreSQL y subida a disco; no se encontró procedimiento de copia y restauración probado para ambos. [E6], [E13]. | Recuperar BD e imágenes desde una copia y comprobar consistencia. Persistencia tras reiniciar no es una copia de seguridad. |
| O03 | P0 antes de exposición pública | No se encontraron páginas propias de términos, privacidad o procedimiento de reclamación en las rutas inspeccionadas. [E9]. | Definir el papel de la plataforma, atención y tratamiento de datos; redactar y revisar documentos para la operación local. No copiar condiciones colombianas ni considerar esta inspección una conclusión jurídica. |
| O04 | P1 | Hay límite de intentos en autenticación, pero no cuotas por cuenta para publicaciones, mensajes o archivos. No se identifica limpieza de imágenes huérfanas. [E6]. | Controlar abuso y consumo de disco; conservar evidencia necesaria y retirar archivos sin uso con una política explícita. No se probó un agotamiento de recursos. |
| O05 | P1 | Hay endpoint de salud y errores en consola; no se identifican métricas, alertas, correlación de fallos o ejecución continua de pruebas en el repositorio. [E6], [E13]. | Detectar y reconstruir un fallo de publicación, login o subida, y comprobar quién lo atiende. Una herramienta concreta de monitorización no es por sí misma el requisito. |

### 6. Lectura por tipo de oferta

- **Café:** lote identificable, cosecha y disponibilidad cuantitativa; muestra y evaluación; condiciones aceptadas. Una descripción de sabor no sustituye un informe ni implica una certificación.
- **Semillas y viveros:** variedad, origen, fecha, lote y condición del material; evidencia que el proveedor realmente pueda aportar. El formulario actual solo exige disponibilidad y características generales.
- **Secado, trilla y tueste:** modalidad y cantidad de entrada, capacidad por fecha, resultado esperado, medición y entrega. No asumir que un kg recibido produce un kg entregado.
- **Terrenos:** venta o alquiler, superficie, plazo y visita, con manejo privado de documentación sensible. No tratar una hectárea alquilada por año como un producto de entrega inmediata.
- **Maquinaria:** estado, capacidad, energía, ubicación, garantía declarada, inspección y entrega; precio fijo o cotización según el caso.
- **Insumos y empaques:** presentación, composición o especificación, cantidad, disponibilidad y condiciones de suministro. La clasificación comercial debe permitir encontrarlos sin una búsqueda textual exacta.

## Goals vs. Non-Goals — alcance de esta auditoría

**Incluido:** identificar lo existente, contrastar recorridos con referentes del nicho, reproducir comprobaciones sin escritura y proponer prioridades verificables. Se conservan Venezuela, las seis familias actuales y la demanda dentro de paneles privados.

**Excluido:** inventar una nueva idea de producto, modificar código, ejecutar operaciones reales, contratar servicios, publicar el sitio, implementar pagos, copiar contenido ajeno o declarar cumplimiento normativo. No se reejecutaron las suites completas: sus archivos se revisaron como evidencia de cobertura, no como un resultado nuevo de pruebas.

## Alternatives Weighed — opciones contrastadas, sin decisiones atribuidas al usuario

1. **Añadir un carrito universal.** Puede servir a productos estandarizados. Es insuficiente para alquileres, secado por lote y máquinas a cotizar. No se recomienda como primera respuesta a todas las brechas.
2. **Seguir únicamente con WhatsApp.** Reduce fricción y conserva hábitos existentes. Su límite es la ausencia de disponibilidad y acuerdos reconstruibles en la plataforma. Puede coexistir con un registro mínimo del resultado.
3. **Replicar exportación, financiación y control de calidad de Algrano/Almacena.** Aporta valor en comercio internacional, pero introduce operación, capital, contrapartes y responsabilidad adicionales. No es condición para lanzar servicios cafeteros locales.
4. **Solicitar todos los datos técnicos en toda publicación.** Mejora la información solo si el usuario puede producirla. Puede excluir a pequeños productores o generar valores inventados. Es preferible distinguir dato obligatorio, opcional y verificado según categoría y operación.
5. **Agregar primero cursos, tours y más categorías.** Amplía cobertura visible, pero no repara cotización, confianza o disponibilidad. Las categorías nuevas deben responder a oferta real y a un recorrido viable.
6. **Añadir blockchain o recomendaciones automáticas.** Ninguno resuelve por sí mismo que no existan lotes consistentes o acuerdos. No se encontró evidencia local que justifique priorizarlos.

## Key Decisions & Staging for Next Steps — diagnóstico para revisión

No se aprobaron cambios funcionales en esta inspección. La secuencia candidata, si posteriormente se encarga implementación, es:

1. **Antes de abrir al público:** acreditar entornos separados, acceso administrativo propio, copias recuperables y atención/documentos de operación.
2. **Que una oferta sea negociable:** modalidades de precio, validación de atributos, disponibilidad y búsqueda completa desde el servidor; corregir primero el desajuste de precisión monetaria.
3. **Que las partes puedan acordar:** propuestas vinculadas, cantidades, condiciones, resultado y tratamiento básico de incidencias. Elegir un recorrido por tipo de operación; no un carrito universal.
4. **Que el café sea evaluable:** identidad comercial, lotes, muestras y evidencia de calidad, con procesos manuales cuando aún no se justifique automatizarlos.
5. **Ampliaciones sustentadas en uso:** tienda del proveedor, avisos, logística integrada y taxonomía más detallada. Exportación, financiación y remates requieren un encargo separado.

Los criterios de éxito deberían observar operaciones: encontrar una oferta fuera del primer bloque del catálogo; no comprometer cantidades ya acordadas; recibir y contestar una cotización; identificar quién acordó qué; registrar un servicio entregado o un cierre fallido. Contar visitas o favoritos no demuestra esos resultados.

### Punto de revisión EGM

Hipótesis de trabajo para la revisión independiente: **CaféMarket ya cubre descubrimiento y contacto, pero sus mayores brechas son confianza verificable, datos comparables y seguimiento del acuerdo, con reglas diferentes para café, terrenos y servicios. La prioridad debe justificarse frente a los recorridos existentes y la operación venezolana, no por copiar la lista de funciones de otro sitio.**

La skill exige confirmación de esta base antes de iniciar subagentes. Por tanto, este documento no afirma haber pasado siete revisiones Goldfish ni ser una síntesis independiente de ellas.

## Evidencia local

- [E1 — esquema SQL: entidades y estados](C:/Users/username/demos_2026/cafe-market/cafe-market/apps/api/migrations/001_initial.sql:1).
- [E2 — validación de publicaciones y solicitudes](C:/Users/username/demos_2026/cafe-market/cafe-market/packages/shared/src/index.ts:142).
- [E3 — catálogo, publicación, estados y administración](C:/Users/username/demos_2026/cafe-market/cafe-market/apps/api/src/routes.ts:99).
- [E4 — solicitudes privadas, consultas y respuestas](C:/Users/username/demos_2026/cafe-market/cafe-market/apps/api/src/routes.ts:294).
- [E5 — sesiones y permisos](C:/Users/username/demos_2026/cafe-market/cafe-market/apps/api/src/auth.ts:28).
- [E6 — límites, subida y errores](C:/Users/username/demos_2026/cafe-market/cafe-market/apps/api/src/app.ts:14).
- [E7 — carga del catálogo y datos de la cuenta](C:/Users/username/demos_2026/cafe-market/cafe-market/apps/web/src/api.ts:39).
- [E8 — fichas, contacto, conversaciones y administración](C:/Users/username/demos_2026/cafe-market/cafe-market/apps/web/src/real-market.tsx:194).
- [E9 — rutas y formularios](C:/Users/username/demos_2026/cafe-market/cafe-market/apps/web/src/App.tsx:87).
- [E10 — página de categorías](C:/Users/username/demos_2026/cafe-market/cafe-market/apps/web/src/categories-page.tsx:1).
- [E11 — metadatos iniciales](C:/Users/username/demos_2026/cafe-market/cafe-market/apps/web/index.html:1).
- [E12 — seed local](C:/Users/username/demos_2026/cafe-market/cafe-market/apps/api/src/seeds/run.ts:6).
- [E13 — ejecución y persistencia local](C:/Users/username/demos_2026/cafe-market/cafe-market/docker-compose.yml:1).
- [Pruebas existentes del API](C:/Users/username/demos_2026/cafe-market/cafe-market/apps/api/src/api.test.ts:88) y [recorridos de navegador](C:/Users/username/demos_2026/cafe-market/cafe-market/apps/web/tests/marketplace.spec.ts:19). Su existencia no acredita pruebas de carga, recuperación o actividad comercial real.

[E1]: C:/Users/username/demos_2026/cafe-market/cafe-market/apps/api/migrations/001_initial.sql:1
[E2]: C:/Users/username/demos_2026/cafe-market/cafe-market/packages/shared/src/index.ts:142
[E3]: C:/Users/username/demos_2026/cafe-market/cafe-market/apps/api/src/routes.ts:99
[E4]: C:/Users/username/demos_2026/cafe-market/cafe-market/apps/api/src/routes.ts:294
[E5]: C:/Users/username/demos_2026/cafe-market/cafe-market/apps/api/src/auth.ts:28
[E6]: C:/Users/username/demos_2026/cafe-market/cafe-market/apps/api/src/app.ts:14
[E7]: C:/Users/username/demos_2026/cafe-market/cafe-market/apps/web/src/api.ts:39
[E8]: C:/Users/username/demos_2026/cafe-market/cafe-market/apps/web/src/real-market.tsx:194
[E9]: C:/Users/username/demos_2026/cafe-market/cafe-market/apps/web/src/App.tsx:87
[E10]: C:/Users/username/demos_2026/cafe-market/cafe-market/apps/web/src/categories-page.tsx:1
[E11]: C:/Users/username/demos_2026/cafe-market/cafe-market/apps/web/index.html:1
[E12]: C:/Users/username/demos_2026/cafe-market/cafe-market/apps/api/src/seeds/run.ts:6
[E13]: C:/Users/username/demos_2026/cafe-market/cafe-market/docker-compose.yml:1
