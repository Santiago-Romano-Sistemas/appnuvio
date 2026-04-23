import { LegalShell } from "@/components/layout/LegalShell";

export const metadata = {
  title: "Términos y Condiciones — Nuvio Studio",
  description: "Términos y condiciones de uso de Nuvio Studio.",
};

export default function TerminosPage() {
  return (
    <LegalShell
      title="Términos y Condiciones"
      subtitle="Última actualización: abril de 2026"
    >
      <p>
        Los presentes Términos y Condiciones regulan el uso del servicio <strong>Nuvio Studio</strong>{" "}
        (en adelante, &ldquo;el Servicio&rdquo;), una plataforma web de gestión de menú digital
        para comercios gastronómicos. Al registrarse y/o utilizar el Servicio, usted{" "}
        (&ldquo;el Usuario&rdquo;) acepta estos términos en su totalidad.
      </p>

      <h2>1. Titularidad</h2>
      <p>
        El Servicio es prestado por el titular que se identifica en la sección de contacto al pie
        de este documento, con domicilio en la República Argentina, inscripto ante AFIP como
        Monotributista.
      </p>

      <h2>2. Objeto del servicio</h2>
      <p>
        Nuvio Studio brinda al Usuario una plataforma web para crear, publicar y administrar
        un menú digital con categorías, productos, imágenes, promociones y datos de contacto;
        obtener estadísticas básicas y un código QR / enlace público para sus clientes finales.
      </p>

      <h2>3. Registro y uso</h2>
      <p>
        El Usuario declara ser mayor de 18 años, tener capacidad legal para contratar y que la
        información que proporciona es veraz y actual. Es responsable de mantener la
        confidencialidad de su contraseña y de todas las actividades que ocurran bajo su cuenta.
      </p>

      <h2>4. Planes, precios y facturación</h2>
      <ul>
        <li>
          El Servicio se ofrece bajo planes con ciclo mensual o anual. Los precios vigentes se
          muestran dentro del panel del Usuario al momento de contratar y pueden actualizarse
          con aviso previo.
        </li>
        <li>
          Los cobros se realizan automáticamente a través de <strong>Mercado Pago</strong> mediante
          una suscripción recurrente autorizada por el Usuario al momento de contratar.
        </li>
        <li>
          Por cada cobro emitimos la factura electrónica correspondiente (Factura C, régimen de
          Monotributo) utilizando los datos fiscales cargados por el Usuario en su panel.
        </li>
        <li>
          El Usuario es responsable de mantener actualizados sus datos fiscales (CUIT/DNI,
          nombre, condición frente al IVA).
        </li>
      </ul>

      <h2>5. Vigencia y renovación</h2>
      <p>
        La suscripción se renueva automáticamente al final de cada ciclo contratado (mes o año)
        hasta que el Usuario la cancele. El Usuario puede cancelar en cualquier momento desde
        su panel, manteniendo el acceso hasta el fin del período ya pagado.
      </p>

      <h2>6. Derecho de arrepentimiento</h2>
      <p>
        Conforme al art. 34 de la Ley 24.240 y la Res. SCI 424/2020, el Usuario cuenta con{" "}
        <strong>10 (diez) días hábiles</strong> desde la contratación para dejar sin efecto el
        servicio sin costo alguno, con reintegro íntegro de lo abonado. Para ejercer este
        derecho puede utilizar el <a href="/arrepentimiento">botón de arrepentimiento</a> o
        escribirnos al email de contacto.
      </p>

      <h2>7. Obligaciones del Usuario</h2>
      <ul>
        <li>Publicar información veraz sobre sus productos, precios y disponibilidad.</li>
        <li>No subir contenido ilegal, difamatorio, que infrinja derechos de terceros o que viole normas sanitarias o de etiquetado vigentes.</li>
        <li>No utilizar el Servicio para realizar actividades fraudulentas, spam o acciones que afecten la estabilidad del sistema.</li>
      </ul>

      <h2>8. Propiedad intelectual</h2>
      <p>
        El Servicio, su código, diseño, marca y logotipos son propiedad del titular. El Usuario
        conserva todos los derechos sobre el contenido que sube a la plataforma (imágenes,
        textos, nombres de productos) y otorga a Nuvio Studio una licencia no exclusiva para
        alojarlo y mostrarlo en los menús públicos que él mismo publique.
      </p>

      <h2>9. Suspensión y baja</h2>
      <p>
        Podemos suspender o dar de baja cuentas que incumplan estos Términos, adeuden pagos,
        o que a nuestro criterio fundado realicen un uso abusivo del Servicio, con aviso previo
        salvo en casos de urgencia técnica o legal.
      </p>

      <h2>10. Limitación de responsabilidad</h2>
      <p>
        El Servicio se presta &ldquo;en el estado en que se encuentra&rdquo;. Realizamos esfuerzos
        razonables por mantener alta disponibilidad y seguridad, pero no garantizamos
        interrupción nula. En ningún caso nuestra responsabilidad excederá el importe abonado
        por el Usuario en los últimos 3 meses.
      </p>

      <h2>11. Servicios de terceros</h2>
      <p>
        El Servicio se apoya en terceros como <strong>Mercado Pago</strong> (cobros),{" "}
        <strong>Supabase</strong> (almacenamiento de imágenes), <strong>Google Gemini</strong>{" "}
        (funciones de inteligencia artificial) y proveedores de email transaccional. Cada uno
        opera bajo sus propias políticas; el Usuario autoriza el intercambio de datos
        estrictamente necesario para la prestación.
      </p>

      <h2>12. Modificación de los términos</h2>
      <p>
        Podemos modificar estos Términos avisando al Usuario por email o dentro del panel con
        al menos 10 días de anticipación. Si el Usuario no acepta las modificaciones, puede
        cancelar su suscripción sin penalidad.
      </p>

      <h2>13. Legislación y jurisdicción</h2>
      <p>
        Estos Términos se rigen por las leyes de la República Argentina. Cualquier controversia
        se someterá a los tribunales ordinarios del domicilio del consumidor, conforme a la Ley
        24.240.
      </p>

      <h2>14. Contacto</h2>
      <p>
        Para cualquier consulta, notificación o reclamo, puede escribirnos a{" "}
        <a href="mailto:leandrogromano@gmail.com">leandrogromano@gmail.com</a>.
      </p>
    </LegalShell>
  );
}
