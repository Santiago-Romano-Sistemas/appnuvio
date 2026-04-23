// Orquestador: toma una Invoice en PENDING_INVOICE, pide CAE al provider AFIP,
// y la actualiza a EMITTED o FAILED. Pensado para llamarse:
//   - inmediatamente después de crear la Invoice desde el webhook MP
//   - desde un endpoint admin de reintento
//   - desde un cron que barre PENDING_INVOICE viejas

import prisma from "../prismaClient.js";
import { getAfipProvider } from "./afip/index.js";
import { sendInvoiceEmittedEmail } from "./email.service.js";

function isSnapshotComplete(inv) {
  if (!inv) return false;
  if (!inv.docNumber || inv.docNumber === "0") return false;
  if (!inv.receiverName) return false;
  if (!inv.docType || !inv.fiscalCondition) return false;
  return true;
}

/**
 * Emite una factura AFIP contra una Invoice en PENDING_INVOICE.
 * Es idempotente: si ya está EMITTED la saltea. Si falla, registra el error
 * y deja la Invoice en FAILED para reintento manual.
 *
 * @param {number} invoiceId
 * @returns {Promise<{ok: boolean, status: string, error?: string}>}
 */
export async function emitPendingInvoice(invoiceId) {
  const invoice = await prisma.invoice.findUnique({ where: { id: invoiceId } });
  if (!invoice) return { ok: false, status: "NOT_FOUND", error: "Invoice no encontrada" };

  if (invoice.status === "EMITTED") return { ok: true, status: "EMITTED" };
  if (invoice.status === "CANCELLED") return { ok: false, status: "CANCELLED", error: "Factura ya anulada" };

  // Refrescamos snapshot con los datos fiscales actuales del Business (el
  // usuario puede haber completado el formulario después del cobro).
  const business = await prisma.business.findUnique({
    where: { id: invoice.businessId },
    select: {
      name: true,
      fiscalDocType: true,
      fiscalDocNumber: true,
      fiscalName: true,
      fiscalCondition: true,
    },
  });

  if (business?.fiscalDocNumber && business.fiscalDocNumber !== invoice.docNumber) {
    await prisma.invoice.update({
      where: { id: invoice.id },
      data: {
        docType: business.fiscalDocType || invoice.docType,
        docNumber: business.fiscalDocNumber,
        receiverName: business.fiscalName || business.name || invoice.receiverName,
        fiscalCondition: business.fiscalCondition || invoice.fiscalCondition,
      },
    });
    // reusamos el objeto en memoria con los valores nuevos
    Object.assign(invoice, {
      docType: business.fiscalDocType || invoice.docType,
      docNumber: business.fiscalDocNumber,
      receiverName: business.fiscalName || business.name || invoice.receiverName,
      fiscalCondition: business.fiscalCondition || invoice.fiscalCondition,
    });
  }

  if (!isSnapshotComplete(invoice)) {
    // Faltan datos fiscales → no podemos emitir. Queda en PENDING_INVOICE.
    return {
      ok: false,
      status: "PENDING_INVOICE",
      error: "Faltan datos fiscales del receptor (CUIT/DNI, nombre, condición).",
    };
  }

  const provider = getAfipProvider();

  try {
    const result = await provider.emitFacturaC({
      amount: Number(invoice.amount),
      fiscalCondition: invoice.fiscalCondition,
      docType: invoice.docType,
      docNumber: invoice.docNumber,
      receiverName: invoice.receiverName,
      concept: "Suscripción Nuvio Studio",
    });

    const emitted = await prisma.invoice.update({
      where: { id: invoice.id },
      data: {
        status: "EMITTED",
        cae: result.cae,
        caeVtoDate: result.caeVtoDate,
        puntoVenta: result.puntoVenta,
        numeroComprobante: result.numeroComprobante,
        tipoComprobante: result.tipoComprobante,
        emittedAt: new Date(),
        errorMessage: null,
      },
      include: {
        business: { select: { owner: { select: { email: true, name: true } } } },
      },
    });

    // Email al cliente con el link para ver/imprimir la factura
    const owner = emitted.business?.owner;
    if (owner?.email) {
      const base = process.env.FRONTEND_URL || "https://app.nuviostudio.com";
      const viewUrl = `${base}/dashboard/invoices/${emitted.id}`;
      sendInvoiceEmittedEmail({
        to: owner.email,
        name: owner.name || "",
        invoice: emitted,
        viewUrl,
      }).catch((e) => console.error("[invoice] email send fail:", e?.message || e));
    }

    return { ok: true, status: "EMITTED" };
  } catch (e) {
    const msg = e?.message || "Error desconocido al emitir factura";
    console.error(`[invoice] emit fallo para invoice ${invoice.id}:`, msg);
    await prisma.invoice.update({
      where: { id: invoice.id },
      data: { status: "FAILED", errorMessage: msg },
    });
    return { ok: false, status: "FAILED", error: msg };
  }
}

/**
 * Emite todas las Invoices en PENDING_INVOICE. Pensado para correrse en cron.
 * Limita por `maxBatch` para no saturar AFIP si hay una cola grande.
 */
export async function emitAllPending(maxBatch = 50) {
  const pending = await prisma.invoice.findMany({
    where: { status: "PENDING_INVOICE" },
    select: { id: true },
    take: maxBatch,
    orderBy: { createdAt: "asc" },
  });

  const results = [];
  for (const { id } of pending) {
    const r = await emitPendingInvoice(id);
    results.push({ id, ...r });
  }
  return results;
}
