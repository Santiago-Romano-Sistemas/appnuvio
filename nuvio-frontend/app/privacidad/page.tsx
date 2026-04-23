import { LegalShell } from "@/components/layout/LegalShell";

export const metadata = {
  title: "Política de Privacidad — Nuvio Studio",
  description: "Política de privacidad y tratamiento de datos personales de Nuvio Studio.",
};

export default function PrivacidadPage() {
  return (
    <LegalShell
      title="Política de Privacidad"
      subtitle="Protección de datos personales — Ley 25.326"
    >
      <p>
        En <strong>Nuvio Studio</strong> respetamos su privacidad. Esta política explica qué
        datos personales recolectamos, con qué finalidad, con quién los compartimos y cómo puede
        ejercer sus derechos, en cumplimiento de la <strong>Ley 25.326</strong> de Protección de
        los Datos Personales y normativa concordante.
      </p>

      <h2>1. Responsable del tratamiento</h2>
      <p>
        El responsable del tratamiento es el titular de Nuvio Studio, identificado en la sección
        de contacto al pie, con domicilio en la República Argentina.
      </p>

      <h2>2. Datos que recolectamos</h2>
      <ul>
        <li><strong>Datos de registro:</strong> nombre, email y contraseña (almacenada con hash bcrypt).</li>
        <li><strong>Datos del negocio:</strong> nombre comercial, dirección, teléfono / WhatsApp, redes sociales, horarios, logo — los que el Usuario decide publicar.</li>
        <li><strong>Datos fiscales:</strong> CUIT / DNI, razón social, condición frente al IVA, domicilio fiscal, necesarios para emitir factura electrónica AFIP.</li>
        <li><strong>Datos de pago:</strong> no almacenamos tarjetas de crédito. Los pagos son procesados por <a href="https://www.mercadopago.com.ar" target="_blank" rel="noreferrer">Mercado Pago</a>, que nos devuelve únicamente un identificador de suscripción y datos agregados del cobro.</li>
        <li><strong>Datos técnicos:</strong> dirección IP, user-agent y URL de referer para métricas anónimas de uso y prevención de abuso.</li>
      </ul>

      <h2>3. Finalidad</h2>
      <ul>
        <li>Prestar y operar el servicio contratado.</li>
        <li>Emitir factura electrónica ante AFIP por cada cobro.</li>
        <li>Comunicaciones transaccionales (estados de suscripción, avisos de pago, recuperación de contraseña).</li>
        <li>Estadísticas agregadas de uso de la plataforma.</li>
        <li>Cumplir obligaciones legales, fiscales y judiciales.</li>
      </ul>

      <h2>4. Base de licitud</h2>
      <p>
        El tratamiento se basa en (i) el consentimiento otorgado por el Usuario al registrarse,
        (ii) la ejecución del contrato de servicio y (iii) el cumplimiento de obligaciones
        legales y tributarias del responsable.
      </p>

      <h2>5. Encargados y transferencias</h2>
      <p>
        Compartimos estrictamente los datos necesarios con los siguientes encargados:
      </p>
      <ul>
        <li><strong>Mercado Pago</strong> (cobros y suscripciones) — Argentina.</li>
        <li><strong>Supabase</strong> (base de datos y storage de imágenes) — hosting en infraestructura internacional.</li>
        <li><strong>Google (Gemini)</strong> (funciones de IA cuando el Usuario las utiliza).</li>
        <li><strong>Proveedor de email transaccional</strong> para los correos de sistema.</li>
        <li><strong>AFIP</strong> (solo los datos fiscales necesarios para emitir la factura electrónica).</li>
      </ul>

      <h2>6. Cookies y analítica</h2>
      <p>
        Utilizamos almacenamiento local del navegador (<code>localStorage</code> /{" "}
        <code>sessionStorage</code>) para mantener la sesión y preferencias del Usuario, y
        cookies técnicas estrictamente necesarias. No usamos cookies publicitarias de terceros.
      </p>

      <h2>7. Conservación</h2>
      <p>
        Conservamos los datos mientras la cuenta esté activa y hasta <strong>10 años</strong>{" "}
        después de la baja respecto de los comprobantes fiscales, conforme al plazo de guarda
        exigido por AFIP. Los datos no fiscales se eliminan o anonimizan dentro de los 30 días
        posteriores a la baja, salvo que una obligación legal requiera conservarlos.
      </p>

      <h2>8. Derechos del titular</h2>
      <p>
        Usted puede ejercer en cualquier momento los derechos de <strong>acceso, rectificación,
        actualización y supresión</strong> de sus datos, escribiéndonos a{" "}
        <a href="mailto:nuviostudioarg@gmail.com">nuviostudioarg@gmail.com</a>. Responderemos en
        los plazos previstos por la Ley 25.326 (10 días corridos para acceso).
      </p>
      <p>
        <em>
          &ldquo;El titular de los datos personales tiene la facultad de ejercer el derecho de
          acceso a los mismos en forma gratuita a intervalos no inferiores a seis meses, salvo
          que se acredite un interés legítimo al efecto conforme lo establecido en el artículo
          14, inciso 3 de la Ley Nº 25.326.&rdquo;
        </em>
      </p>
      <p>
        <em>
          &ldquo;La AGENCIA DE ACCESO A LA INFORMACIÓN PÚBLICA, en su carácter de Órgano de
          Control de la Ley Nº 25.326, tiene la atribución de atender las denuncias y reclamos
          que se interpongan con relación al incumplimiento de las normas sobre protección de
          datos personales.&rdquo;
        </em>
      </p>

      <h2>9. Seguridad</h2>
      <p>
        Aplicamos medidas técnicas y organizativas razonables: contraseñas hasheadas,
        conexiones TLS, autenticación por JWT, control de acceso por roles, verificación
        anti-bot y registros de acceso.
      </p>

      <h2>10. Menores</h2>
      <p>
        El Servicio está dirigido a mayores de 18 años. No recolectamos datos conscientes de
        menores; si llegara a detectarse alguno, procederemos a su eliminación inmediata.
      </p>

      <h2>11. Cambios a esta política</h2>
      <p>
        Podemos actualizar esta política notificando por email o dentro del panel con al menos
        10 días de anticipación. La versión vigente será siempre la publicada en esta página.
      </p>

      <h2>12. Contacto</h2>
      <p>
        Para consultas, ejercicio de derechos o reclamos relativos a la protección de datos:{" "}
        <a href="mailto:nuviostudioarg@gmail.com">nuviostudioarg@gmail.com</a>.
      </p>
    </LegalShell>
  );
}
