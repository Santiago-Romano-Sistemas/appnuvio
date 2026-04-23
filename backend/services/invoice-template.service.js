// Template HTML de Factura C. Se renderiza como página imprimible — el usuario
// puede "Imprimir → Guardar como PDF" desde el navegador. Diseñado con estilos
// inline para ser autocontenido (email + impresión).

const CONDITION_LABEL = {
  CF: "Consumidor Final",
  MONOTRIBUTO: "Monotributo",
  RI: "Responsable Inscripto",
  EXENTO: "Exento",
};

const TIPO_COMPROBANTE_LABEL = {
  11: "Factura C",
  13: "Nota de Crédito C",
};

function money(n, currency = "ARS") {
  const num = Number(n);
  if (isNaN(num)) return "—";
  return new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
  }).format(num);
}

function fmtDate(d) {
  if (!d) return "—";
  const date = new Date(d);
  return date.toLocaleDateString("es-AR", { day: "2-digit", month: "2-digit", year: "numeric" });
}

function pad(n, w) {
  return String(n ?? "").padStart(w, "0");
}

/**
 * Datos que necesita el template.
 * @typedef {Object} InvoiceTemplateData
 * @property {Object} invoice   Registro de prisma invoice
 * @property {Object} emitter   Datos del emisor (Nuvio Studio — titular monotributista)
 */

export function renderInvoiceHTML({ invoice, emitter }) {
  const tipoLabel = TIPO_COMPROBANTE_LABEL[invoice.tipoComprobante] || "Comprobante";
  const numeroFmt = `${pad(invoice.puntoVenta, 5)}-${pad(invoice.numeroComprobante, 8)}`;
  const emittedAt = invoice.emittedAt || invoice.createdAt;

  return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8"/>
<title>${tipoLabel} ${numeroFmt}</title>
<style>
  @page { size: A4; margin: 16mm 14mm; }
  * { box-sizing: border-box; }
  body {
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    color: #111827;
    font-size: 12px;
    background: #fff;
    margin: 0;
    padding: 24px;
  }
  .sheet { max-width: 780px; margin: 0 auto; background: #fff; }
  .header {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 24px;
    padding-bottom: 16px;
    border-bottom: 2px solid #111827;
    margin-bottom: 22px;
  }
  .brand-block h1 {
    margin: 0 0 4px; font-size: 20px; letter-spacing: -0.02em;
  }
  .brand-block p { margin: 2px 0; color: #4b5563; font-size: 11px; }
  .letter-box {
    width: 64px; height: 64px; border: 2px solid #111827; border-radius: 6px;
    display: flex; align-items: center; justify-content: center;
    font-size: 32px; font-weight: 900; color: #111827;
  }
  .doc-meta { text-align: right; }
  .doc-meta h2 {
    margin: 0 0 4px; font-size: 16px; text-transform: uppercase; letter-spacing: 0.03em;
  }
  .doc-meta p { margin: 2px 0; font-size: 11px; color: #374151; }
  .doc-meta .numero { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 14px; color: #111827; font-weight: 700; }
  .grid {
    display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-bottom: 22px;
  }
  .panel {
    border: 1px solid #e5e7eb; border-radius: 8px; padding: 12px 14px; background: #fafafa;
  }
  .panel h3 {
    margin: 0 0 8px; font-size: 10px; text-transform: uppercase; letter-spacing: 0.1em; color: #6b7280;
  }
  .panel p { margin: 2px 0; font-size: 12px; color: #111827; }
  .panel strong { color: #111827; }
  table.items {
    width: 100%; border-collapse: collapse; margin-bottom: 18px;
    border: 1px solid #e5e7eb; border-radius: 8px; overflow: hidden;
  }
  table.items th, table.items td {
    padding: 10px 12px; text-align: left; border-bottom: 1px solid #f3f4f6; font-size: 12px;
  }
  table.items th {
    background: #f9fafb; color: #374151; font-weight: 600; font-size: 10px;
    text-transform: uppercase; letter-spacing: 0.06em;
  }
  table.items td.right, table.items th.right { text-align: right; }
  table.items tr:last-child td { border-bottom: none; }
  .totals {
    margin-left: auto; width: 260px; font-size: 12px;
  }
  .totals div {
    display: flex; justify-content: space-between; padding: 6px 0;
  }
  .totals .total {
    border-top: 2px solid #111827; margin-top: 6px; padding-top: 10px;
    font-size: 15px; font-weight: 700;
  }
  .footer-cae {
    margin-top: 24px; padding: 14px 16px;
    border: 1px dashed #9ca3af; border-radius: 8px;
    display: flex; justify-content: space-between; gap: 20px; font-size: 11px; color: #374151;
  }
  .footer-cae strong { color: #111827; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
  .footnote { margin-top: 18px; color: #6b7280; font-size: 10px; line-height: 1.5; }
  .status-badge {
    display: inline-block; padding: 3px 8px; border-radius: 4px;
    font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em;
  }
  .status-emitted { background: #ecfdf5; color: #065f46; border: 1px solid #a7f3d0; }
  .status-pending { background: #fffbeb; color: #92400e; border: 1px solid #fde68a; }
  .status-failed { background: #fef2f2; color: #991b1b; border: 1px solid #fecaca; }
  @media print {
    body { padding: 0; }
    .no-print { display: none !important; }
  }
</style>
</head>
<body>
<div class="sheet">

  <!-- Header -->
  <div class="header">
    <div class="brand-block">
      <h1>${emitter.name || "Nuvio Studio"}</h1>
      <p>CUIT: ${emitter.cuit || "—"} · ${CONDITION_LABEL[emitter.fiscalCondition] || emitter.fiscalCondition || "Monotributo"}</p>
      <p>${emitter.address || ""}</p>
      <p>${emitter.email || ""}</p>
    </div>
    <div style="text-align:center;">
      <div class="letter-box">C</div>
      <p style="margin:6px 0 0;font-size:10px;color:#6b7280;">Cód. 011</p>
    </div>
    <div class="doc-meta">
      <h2>${tipoLabel}</h2>
      <p class="numero">${numeroFmt}</p>
      <p>Fecha: <strong>${fmtDate(emittedAt)}</strong></p>
      <p>
        ${invoice.status === "EMITTED"
          ? `<span class="status-badge status-emitted">Emitida</span>`
          : invoice.status === "PENDING_INVOICE"
          ? `<span class="status-badge status-pending">Pendiente de emisión</span>`
          : invoice.status === "FAILED"
          ? `<span class="status-badge status-failed">Emisión fallida</span>`
          : `<span class="status-badge">${invoice.status}</span>`
        }
      </p>
    </div>
  </div>

  <!-- Emisor + Receptor -->
  <div class="grid">
    <div class="panel">
      <h3>Emisor</h3>
      <p><strong>${emitter.name || "—"}</strong></p>
      <p>CUIT: ${emitter.cuit || "—"}</p>
      <p>${CONDITION_LABEL[emitter.fiscalCondition] || "Monotributo"}</p>
      <p>Pto. Venta: ${pad(invoice.puntoVenta, 5)}</p>
    </div>
    <div class="panel">
      <h3>Receptor</h3>
      <p><strong>${invoice.receiverName || "—"}</strong></p>
      <p>${invoice.docType || "—"}: ${invoice.docNumber || "—"}</p>
      <p>${CONDITION_LABEL[invoice.fiscalCondition] || invoice.fiscalCondition || "—"}</p>
    </div>
  </div>

  <!-- Items -->
  <table class="items">
    <thead>
      <tr>
        <th style="width:70%;">Descripción</th>
        <th class="right" style="width:15%;">Cantidad</th>
        <th class="right" style="width:15%;">Subtotal</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td>Suscripción Nuvio Studio</td>
        <td class="right">1</td>
        <td class="right">${money(invoice.amount, invoice.currency)}</td>
      </tr>
    </tbody>
  </table>

  <div class="totals">
    <div><span>Subtotal</span><span>${money(invoice.amount, invoice.currency)}</span></div>
    <div class="total"><span>Total</span><span>${money(invoice.amount, invoice.currency)}</span></div>
  </div>

  <!-- CAE -->
  ${invoice.cae ? `
  <div class="footer-cae">
    <div>
      <p style="margin:0 0 4px;color:#6b7280;">CAE</p>
      <strong>${invoice.cae}</strong>
    </div>
    <div>
      <p style="margin:0 0 4px;color:#6b7280;">Vencimiento CAE</p>
      <strong>${fmtDate(invoice.caeVtoDate)}</strong>
    </div>
  </div>
  ` : `
  <div class="footer-cae" style="border-color:#fbbf24;">
    <div>Esta factura <strong>aún no fue emitida</strong> ante AFIP.</div>
    ${invoice.errorMessage ? `<div style="color:#b91c1c;">${invoice.errorMessage}</div>` : ""}
  </div>
  `}

  <p class="footnote">
    Comprobante generado electrónicamente. Régimen de Monotributo — Factura C.
    Las operaciones no discriminan IVA. Conserve este documento por 10 años según la normativa AFIP vigente.
    Ante cualquier inconsistencia, escribinos a ${emitter.email || "soporte@nuviostudio.com"}.
  </p>

  <div class="no-print" style="margin-top:24px;text-align:center;">
    <button onclick="window.print()" style="background:#4f46e5;color:#fff;border:none;border-radius:8px;padding:10px 22px;font-size:13px;font-weight:600;cursor:pointer;">
      Imprimir / Guardar PDF
    </button>
  </div>

</div>
</body>
</html>`;
}

/**
 * Render de ejemplo con dummy data. Útil para ver el template en dev:
 * GET /api/payments/invoices/preview  (admin)
 */
export function getDummyInvoiceData() {
  return {
    invoice: {
      id: 0,
      status: "EMITTED",
      amount: 30000,
      currency: "ARS",
      docType: "CUIT",
      docNumber: "20123456789",
      receiverName: "Restaurante Ejemplo S.A.",
      fiscalCondition: "MONOTRIBUTO",
      cae: "74123456789012",
      caeVtoDate: new Date(Date.now() + 10 * 86400_000),
      puntoVenta: 1,
      numeroComprobante: 42,
      tipoComprobante: 11,
      emittedAt: new Date(),
      createdAt: new Date(),
      errorMessage: null,
    },
    emitter: {
      name: "Leandro Romano",
      cuit: "20000000000",
      fiscalCondition: "MONOTRIBUTO",
      address: "Ciudad Autónoma de Buenos Aires, Argentina",
      email: "leandrogromano@gmail.com",
    },
  };
}
