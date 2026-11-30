import { Link } from "react-router"
import { useResource } from "./commerce-ui"
export function LegalPage({ page }: { page: string }) {
  const cfg = useResource<{
    operator: string
    support: string
    reviewed: boolean
  }>("/public-config", { operator: "CaféMarket", support: "", reviewed: false })
  return (
    <section className="standalone legal-page container">
      <span className="eyebrow">
        INFORMACIÓN DE LA PLATAFORMA · VERSIÓN 2026-11-27
      </span>
      <h1>
        {page === "/terminos"
          ? "Condiciones de uso"
          : page === "/privacidad"
            ? "Privacidad y datos"
            : "Atención de incidencias"}
      </h1>
      <p>
        Operador: {cfg.data.operator}.{" "}
        {cfg.data.support && (
          <>
            Contacto:{" "}
            <a href={"mailto:" + cfg.data.support}>{cfg.data.support}</a>.
          </>
        )}
      </p>
      {!cfg.data.reviewed && (
        <p className="notice">
          Documento operativo pendiente de identificación final del operador y
          revisión para el lanzamiento público. No constituye una certificación
          de cumplimiento legal.
        </p>
      )}
      {page === "/terminos" ? (
        <>
          <h2>Qué ofrece CaféMarket</h2>
          <p>
            Facilitamos la publicación, búsqueda, contacto, propuestas y
            seguimiento de acuerdos de productos y servicios cafeteros. Las
            partes acuerdan precio, calidad, muestras, entrega y pago. La
            plataforma no custodia fondos ni garantiza una cosecha, rendimiento,
            devolución o crédito.
          </p>
          <h2>Publicación y veracidad</h2>
          <p>
            Publica solo ofertas que puedas prestar o vender y fotografías que
            tengas derecho a utilizar. Mantén cantidad, capacidad y condiciones
            actualizadas. El envío de una oferta no supone su aprobación. La
            identidad comercial verificada se refiere al perfil revisado y no
            certifica la calidad de cada lote.
          </p>
          <h2>Propuestas y disponibilidad</h2>
          <p>
            Una propuesta debe indicar cantidad, unidad, vigencia, condiciones y
            responsable de entrega. Su aceptación registra el acuerdo y
            compromete disponibilidad en la plataforma. Las muestras y visitas
            se distinguen de una venta. Un servicio o alquiler reserva capacidad
            para el período indicado. Las partes deben revisar estos datos antes
            de aceptar.
          </p>
          <h2>Conducta y atención</h2>
          <p>
            No se permiten suplantación, ofertas engañosas, acoso ni uso
            abusivo. Puedes denunciar y bloquear contactos. La administración
            puede revisar publicaciones y cuentas, conservando un registro de
            sus decisiones.
          </p>
        </>
      ) : page === "/privacidad" ? (
        <>
          <h2>Datos públicos y privados</h2>
          <p>
            El catálogo, las fotos y la información comercial que publicas son
            públicos. El número de WhatsApp que incluyas en una oferta también
            será público. El correo de la cuenta, documentos de verificación,
            consultas, acuerdos y direcciones privadas se restringen a sus
            titulares, a las partes autorizadas del acuerdo y, cuando
            corresponde, a administración.
          </p>
          <h2>Uso y acceso</h2>
          <p>
            Usamos los datos para autenticar, moderar, comunicar decisiones y
            ejecutar las funciones que solicitas. La sesión utiliza una cookie
            necesaria, HttpOnly. Los correos de recuperación contienen enlaces
            de un solo uso. Los registros de actividad comercial se usan para
            medir consultas, acuerdos y resultados.
          </p>
          <h2>Gestión y conservación</h2>
          <p>
            Puedes modificar tus datos desde Mi cuenta y solicitar exportación,
            rectificación o revisión de conservación mediante soporte. Los
            documentos de un acuerdo pueden necesitar conservarse para atender
            incidencias; no se promete borrado automático de registros
            compartidos o de obligaciones pendientes. El operador debe definir y
            revisar su política de conservación antes del lanzamiento público.
          </p>
        </>
      ) : (
        <>
          <h2>Cómo abrir un caso</h2>
          <p>
            Desde una ficha o un acuerdo, pulsa Reportar incidencia. Describe el
            problema y adjunta únicamente evidencia necesaria. Recibirás un
            identificador de caso, su estado y la respuesta administrativa en tu
            panel.
          </p>
          <h2>Qué puede hacer administración</h2>
          <p>
            Revisar evidencia, solicitar aclaraciones y registrar decisiones
            sobre publicaciones o cuentas. Resolver un caso en la plataforma no
            equivale a una sentencia, un reembolso ni la ejecución forzosa de un
            acuerdo externo.
          </p>
          <Link className="btn primary" to="/mi-espacio/soporte">
            Abrir soporte
          </Link>
        </>
      )}
      <p className="muted">
        No envíes contraseñas, información de tarjetas o datos bancarios
        sensibles en conversaciones o documentos.
      </p>
    </section>
  )
}
