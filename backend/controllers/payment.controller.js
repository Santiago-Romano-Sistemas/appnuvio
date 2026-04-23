// controllers/payment.controller.js
import { createHmac } from "crypto";
import prisma from "../prismaClient.js";
import { sendSubscriptionActiveEmail, sendSubscriptionCancelledEmail } from "../services/email.service.js";
import {
  createPreapproval,
  getPreapproval,
  cancelPreapproval,
  getPayment,
  PLAN_PRICES,
} from "../services/mercadopago.service.js";
import { emitPendingInvoice } from "../services/invoice.service.js";
import { renderInvoiceHTML, getDummyInvoiceData } from "../services/invoice-template.service.js";

// Validación de CUIT (11 dígitos + dígito verificador AFIP)
function isValidCuit(raw) {
  const s = String(raw).replace(/\D/g, "");
  if (s.length !== 11) return false;
  const mult = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];
  let sum = 0;
  for (let i = 0; i < 10; i++) sum += Number(s[i]) * mult[i];
  const rem = sum % 11;
  let dv = 11 - rem;
  if (dv === 11) dv = 0;
  if (dv === 10) return false;
  return dv === Number(s[10]);
}

// GET /api/payments/invoices  (auth)
export const listInvoices = async (req, res) => {
  try {
    const business = await prisma.business.findUnique({
      where: { ownerId: req.user.id },
      select: { id: true },
    });
    if (!business) return res.status(404).json({ message: "Negocio no encontrado" });

    const invoices = await prisma.invoice.findMany({
      where: { businessId: business.id },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        amount: true,
        currency: true,
        status: true,
        puntoVenta: true,
        numeroComprobante: true,
        tipoComprobante: true,
        cae: true,
        emittedAt: true,
        createdAt: true,
        errorMessage: true,
      },
    });

    return res.json({ invoices });
  } catch (e) {
    console.error("listInvoices error:", e);
    return res.status(500).json({ message: "Error obteniendo facturas" });
  }
};

// GET /api/payments/invoices/:id/html  (auth) — devuelve HTML imprimible
export const getInvoiceHtml = async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!id || isNaN(id)) return res.status(400).send("ID inválido");

    // Dummy para dev: ver el template sin datos reales
    if (req.params.id === "preview") {
      const dummy = getDummyInvoiceData();
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      return res.send(renderInvoiceHTML(dummy));
    }

    const invoice = await prisma.invoice.findUnique({ where: { id } });
    if (!invoice) return res.status(404).send("Factura no encontrada");

    // Verificar ownership
    const business = await prisma.business.findUnique({
      where: { id: invoice.businessId },
      select: { ownerId: true },
    });
    if (!business || business.ownerId !== req.user.id) {
      return res.status(403).send("Sin permisos sobre esta factura");
    }

    const emitter = {
      name: process.env.EMITTER_NAME || "Nuvio Studio",
      cuit: process.env.EMITTER_CUIT || "",
      fiscalCondition: process.env.EMITTER_FISCAL_CONDITION || "MONOTRIBUTO",
      address: process.env.EMITTER_ADDRESS || "Ciudad Autónoma de Buenos Aires, Argentina",
      email: process.env.EMITTER_EMAIL || "soporte@nuviostudio.com",
    };

    res.setHeader("Content-Type", "text/html; charset=utf-8");
    return res.send(renderInvoiceHTML({ invoice, emitter }));
  } catch (e) {
    console.error("getInvoiceHtml error:", e);
    return res.status(500).send("Error generando factura");
  }
};

// GET /api/payments/fiscal-info  (auth)
export const getFiscalInfo = async (req, res) => {
  try {
    const business = await prisma.business.findUnique({
      where: { ownerId: req.user.id },
      select: {
        fiscalDocType: true,
        fiscalDocNumber: true,
        fiscalName: true,
        fiscalCondition: true,
        fiscalAddress: true,
      },
    });
    if (!business) return res.status(404).json({ message: "Negocio no encontrado" });
    return res.json(business);
  } catch (e) {
    console.error("getFiscalInfo error:", e);
    return res.status(500).json({ message: "Error obteniendo datos fiscales" });
  }
};

// PUT /api/payments/fiscal-info  (auth)
export const updateFiscalInfo = async (req, res) => {
  try {
    const {
      fiscalDocType,
      fiscalDocNumber,
      fiscalName,
      fiscalCondition,
      fiscalAddress,
    } = req.body || {};

    const allowedDocType = ["DNI", "CUIT", "CUIL", "CF"];
    const allowedCondition = ["CF", "MONOTRIBUTO", "RI", "EXENTO"];

    if (!allowedDocType.includes(fiscalDocType)) {
      return res.status(400).json({ message: "Tipo de documento inválido (DNI, CUIT, CUIL, CF)" });
    }
    if (!allowedCondition.includes(fiscalCondition)) {
      return res.status(400).json({ message: "Condición IVA inválida (CF, MONOTRIBUTO, RI, EXENTO)" });
    }
    if (!fiscalName || String(fiscalName).trim().length < 2) {
      return res.status(400).json({ message: "Nombre/razón social requerido" });
    }
    if (!fiscalDocNumber) {
      return res.status(400).json({ message: "Número de documento requerido" });
    }

    const cleanDoc = String(fiscalDocNumber).replace(/\D/g, "");

    // Validación por tipo
    if (fiscalDocType === "CUIT" || fiscalDocType === "CUIL") {
      if (!isValidCuit(cleanDoc)) {
        return res.status(400).json({ message: "CUIT/CUIL inválido (verificá el dígito verificador)" });
      }
    } else if (fiscalDocType === "DNI") {
      if (cleanDoc.length < 7 || cleanDoc.length > 8) {
        return res.status(400).json({ message: "DNI inválido (7 u 8 dígitos)" });
      }
    }

    // Monotributo y RI requieren CUIT
    if ((fiscalCondition === "MONOTRIBUTO" || fiscalCondition === "RI") && fiscalDocType !== "CUIT") {
      return res.status(400).json({ message: `${fiscalCondition} requiere CUIT` });
    }

    const business = await prisma.business.update({
      where: { ownerId: req.user.id },
      data: {
        fiscalDocType,
        fiscalDocNumber: cleanDoc,
        fiscalName: String(fiscalName).trim().slice(0, 255),
        fiscalCondition,
        fiscalAddress: fiscalAddress ? String(fiscalAddress).trim().slice(0, 500) : null,
      },
      select: {
        fiscalDocType: true,
        fiscalDocNumber: true,
        fiscalName: true,
        fiscalCondition: true,
        fiscalAddress: true,
      },
    });

    return res.json(business);
  } catch (e) {
    console.error("updateFiscalInfo error:", e);
    return res.status(500).json({ message: "Error actualizando datos fiscales" });
  }
};

// POST /api/payments/subscribe  (auth)
export const subscribe = async (req, res) => {
  try {
    const userId = req.user.id;
    const { plan, cycle, includeSetup } = req.body;

    if (!["BASICO", "PROFESIONAL", "PREMIUM"].includes(plan)) {
      return res.status(400).json({ message: "Plan inválido" });
    }
    if (!["monthly", "annual"].includes(cycle)) {
      return res.status(400).json({ message: "Ciclo inválido (monthly | annual)" });
    }

    const business = await prisma.business.findUnique({ where: { ownerId: userId } });
    if (!business) return res.status(404).json({ message: "Negocio no encontrado" });

    if (business.subscriptionStatus === "ACTIVE" && business.mpSubscriptionId) {
      return res.status(409).json({ message: "Ya tenés una suscripción activa. Cancelala antes de cambiar de plan." });
    }

    // Buscar email del usuario para pasarlo a MP
    const userRecord = await prisma.user.findUnique({
      where: { id: userId },
      select: { email: true },
    });

    const result = await createPreapproval({
      businessId: business.id,
      businessName: business.name,
      plan,
      cycle,
      payerEmail: userRecord?.email,
    });

    // Guardar ID de suscripción pendiente
    await prisma.business.update({
      where: { id: business.id },
      data: {
        mpSubscriptionId: result.id,
        subscriptionStatus: "PENDING",
        subscriptionCycle: cycle,
        setupFeePaid: includeSetup ? false : undefined,
      },
    });

    return res.json({ init_point: result.init_point, subscriptionId: result.id });
  } catch (e) {
    console.error("subscribe error:", e?.cause ?? e);
    const mpMsg = e?.cause?.message || e?.message || "Error creando suscripción";
    return res.status(500).json({ message: mpMsg });
  }
};

// GET /api/payments/subscription  (auth)
export const getSubscription = async (req, res) => {
  try {
    const userId = req.user.id;
    const business = await prisma.business.findUnique({
      where: { ownerId: userId },
      select: {
        plan: true,
        subscriptionStatus: true,
        subscriptionCycle: true,
        mpSubscriptionId: true,
        planExpiresAt: true,
        setupFeePaid: true,
      },
    });

    if (!business) return res.status(404).json({ message: "Negocio no encontrado" });

    // Obtener fecha de próximo cobro si tiene suscripción activa
    let nextPaymentDate = null;
    if (business.mpSubscriptionId && business.subscriptionStatus === "ACTIVE") {
      try {
        const preapproval = await getPreapproval(business.mpSubscriptionId);
        nextPaymentDate = preapproval.next_payment_date ?? null;
      } catch {}
    }

    return res.json({
      plan: business.plan,
      status: business.subscriptionStatus,
      cycle: business.subscriptionCycle,
      nextPaymentDate,
      planExpiresAt: business.planExpiresAt,
      setupFeePaid: business.setupFeePaid,
      prices: PLAN_PRICES,
    });
  } catch (e) {
    console.error("getSubscription error:", e);
    return res.status(500).json({ message: "Error obteniendo suscripción" });
  }
};

// DELETE /api/payments/subscription  (auth)
export const cancelSubscription = async (req, res) => {
  try {
    const userId = req.user.id;
    const business = await prisma.business.findUnique({ where: { ownerId: userId } });
    if (!business) return res.status(404).json({ message: "Negocio no encontrado" });
    if (!business.mpSubscriptionId) {
      return res.status(400).json({ message: "No tenés una suscripción activa" });
    }

    await cancelPreapproval(business.mpSubscriptionId);

    await prisma.business.update({
      where: { id: business.id },
      data: { subscriptionStatus: "CANCELLED" },
    });

    return res.json({ message: "Suscripción cancelada. Tu acceso se mantiene hasta el próximo ciclo." });
  } catch (e) {
    console.error("cancelSubscription error:", e);
    return res.status(500).json({ message: "Error cancelando suscripción" });
  }
};

// Registra un cobro aprobado como Invoice PENDING_INVOICE (idempotente por mpPaymentId).
// La emisión AFIP la dispara otro proceso (tarea 3).
async function handlePaymentEvent(paymentId) {
  if (!paymentId) return;

  const payment = await getPayment(paymentId);
  if (!payment) return;

  // Solo nos interesan cobros aprobados. Pendientes / rechazados los ignoramos.
  if (payment.status !== "approved") return;

  // El preapproval lleva external_reference = businessId; el payment hereda ese campo
  // y además expone preapproval_id cuando es un cobro de suscripción.
  const businessId = Number(payment.external_reference);
  if (!businessId || isNaN(businessId)) return;

  let business = await prisma.business.findUnique({
    where: { id: businessId },
    select: {
      name: true,
      fiscalDocType: true,
      fiscalDocNumber: true,
      fiscalName: true,
      fiscalCondition: true,
    },
  });
  if (!business) return;

  // Auto-completar los datos fiscales del Business con lo que vino en el payment
  // de MP (DNI/CUIT del pagador). Sólo lo hacemos si el usuario no los cargó
  // manualmente, para no pisar datos deliberados.
  if (!business.fiscalDocNumber && payment.payer?.identification?.number) {
    const mpDocType = (payment.payer.identification.type || "").toUpperCase();
    const mpDocNumber = String(payment.payer.identification.number).replace(/\D/g, "");
    const first = payment.payer.first_name || "";
    const last = payment.payer.last_name || "";
    const mpName = `${first} ${last}`.trim() || business.name;

    // Normalizamos: MP usa "DNI" o "CUIT" (también puede venir "CUIL", "CF")
    const allowedDocType = ["DNI", "CUIT", "CUIL", "CF"];
    const docTypeSafe = allowedDocType.includes(mpDocType) ? mpDocType : "DNI";

    // Si el tipo es CUIT asumimos Monotributo; si es DNI lo dejamos como CF y
    // el usuario puede corregir desde el dashboard.
    const conditionSafe = docTypeSafe === "CUIT" ? "MONOTRIBUTO" : "CF";

    try {
      await prisma.business.update({
        where: { id: businessId },
        data: {
          fiscalDocType: docTypeSafe,
          fiscalDocNumber: mpDocNumber,
          fiscalName: mpName.slice(0, 255),
          fiscalCondition: conditionSafe,
        },
      });
      business = {
        ...business,
        fiscalDocType: docTypeSafe,
        fiscalDocNumber: mpDocNumber,
        fiscalName: mpName,
        fiscalCondition: conditionSafe,
      };
    } catch (e) {
      console.error("[payment] no se pudo autocompletar fiscal data del payer MP:", e?.message || e);
    }
  }

  // Snapshot del receptor al momento del cobro. Si todavía no tenemos datos
  // (ni cargados ni de MP), registramos como CF sin identificar y la emisión
  // AFIP quedará FAILED hasta que el user complete desde el dashboard.
  const docType = business.fiscalDocType || "CF";
  const docNumber = business.fiscalDocNumber || "0";
  const receiverName = business.fiscalName || business.name || "Consumidor Final";
  const fiscalCondition = business.fiscalCondition || "CF";

  // upsert por mpPaymentId: si MP repega el mismo webhook, no duplicamos
  const invoice = await prisma.invoice.upsert({
    where: { mpPaymentId: String(payment.id) },
    create: {
      businessId,
      mpPaymentId: String(payment.id),
      mpPreapprovalId: payment.preapproval_id ? String(payment.preapproval_id) : null,
      amount: payment.transaction_amount,
      currency: payment.currency_id || "ARS",
      docType,
      docNumber,
      receiverName,
      fiscalCondition,
      status: "PENDING_INVOICE",
    },
    update: {}, // ya existe → no tocar (el snapshot se reescribe en el momento de emitir)
    select: { id: true, status: true },
  });

  // Emisión AFIP: si falla, queda FAILED y se puede reintentar. No bloquea el 200 a MP.
  if (invoice.status === "PENDING_INVOICE") {
    emitPendingInvoice(invoice.id).catch((e) => {
      console.error(`[invoice] emit async error (invoice ${invoice.id}):`, e?.message || e);
    });
  }
}

// POST /api/webhooks/mercadopago  (público — llamado por MP)
export const mpWebhook = async (req, res) => {
  try {
    // Verificar firma si está configurado el secret
    const webhookSecret = process.env.MP_WEBHOOK_SECRET;
    if (webhookSecret) {
      const xSignature = req.headers["x-signature"];
      const xRequestId = req.headers["x-request-id"];
      if (!xSignature) return res.status(200).send("OK");
      const ts = xSignature.match(/ts=([^,]+)/)?.[1];
      const v1 = xSignature.match(/v1=([^,]+)/)?.[1];
      if (ts && v1) {
        const manifest = `id:${req.body?.data?.id};request-id:${xRequestId};ts:${ts};`;
        const hmac = createHmac("sha256", webhookSecret).update(manifest).digest("hex");
        if (hmac !== v1) return res.status(200).send("OK");
      }
    }

    const { type, data } = req.body;

    // Cobro individual (cada débito mensual dispara un payment aparte del preapproval)
    if (type === "payment") {
      await handlePaymentEvent(data?.id);
    }

    // MP también manda notificaciones de "payment" dentro de la suscripción
    if (type === "subscription_preapproval" || type === "preapproval") {
      if (!data?.id) return res.status(200).send("OK");
      const preapproval = await getPreapproval(data.id);
      const businessId = Number(preapproval.external_reference);

      if (!businessId || isNaN(businessId)) {
        return res.status(200).send("OK"); // ignorar
      }

      const statusMap = {
        authorized: "ACTIVE",
        paused:     "PAUSED",
        cancelled:  "CANCELLED",
      };

      const newStatus = statusMap[preapproval.status];
      if (!newStatus) return res.status(200).send("OK");

      // Extraer plan del reason: "Nuvio Studio — Plan PROFESIONAL (Mensual)"
      const reasonMatch = preapproval.reason?.match(/Plan\s+(BASICO|PROFESIONAL|PREMIUM)/i);
      const planFromReason = reasonMatch ? reasonMatch[1].toUpperCase() : null;

      const business = await prisma.business.update({
        where: { id: businessId },
        data: {
          subscriptionStatus: newStatus,
          isActive: newStatus === "ACTIVE",
          ...(newStatus === "ACTIVE" && planFromReason ? { plan: planFromReason } : {}),
        },
        select: { plan: true, subscriptionCycle: true, ownerId: true },
      });

      // Email transaccional — fire and forget
      const owner = await prisma.user.findUnique({
        where: { id: business.ownerId },
        select: { email: true, name: true },
      });
      if (owner) {
        if (newStatus === "ACTIVE") {
          sendSubscriptionActiveEmail({ to: owner.email, name: owner.name, plan: business.plan, cycle: business.subscriptionCycle }).catch(() => {});
        } else if (newStatus === "CANCELLED") {
          sendSubscriptionCancelledEmail({ to: owner.email, name: owner.name, plan: business.plan }).catch(() => {});
        }
      }
    }

    return res.status(200).send("OK");
  } catch (e) {
    console.error("mpWebhook error:", e);
    return res.status(200).send("OK"); // siempre 200 para MP
  }
};
