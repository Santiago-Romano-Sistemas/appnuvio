// controllers/payment.controller.js
import { createHmac } from "crypto";
import prisma from "../prismaClient.js";
import {
  sendSubscriptionActiveEmail,
  sendSubscriptionCancelledEmail,
  sendLinksSubscriptionActiveEmail,
  sendLinksSubscriptionCancelledEmail,
} from "../services/email.service.js";
import {
  getPayment,
  PLAN_PRICES,
  LINKS_PLAN_PRICES,
  ACTUALIZACION_SEMANAL_PRECIO,
} from "../services/mercadopago.service.js";
import { cobraPorWhatsapp, linkPedidoWhatsapp } from "../lib/cobro.js";
import {
  createProductPreapproval,
  getPreapproval,
  cancelPreapproval,
  parseExternalReference,
  parsePlanFromReason,
  findProductByReference,
  updateProductSubscriptionStatus,
} from "../services/subscription.service.js";
import { emitPendingInvoice } from "../services/invoice.service.js";
import { renderInvoiceHTML, getDummyInvoiceData } from "../services/invoice-template.service.js";

// Lee y normaliza `product` (query o body). Default: "menu" para retrocompat.
function getProductType(req) {
  const raw = (req.query?.product || req.body?.product || "menu").toString().toLowerCase();
  if (raw === "menu") return "MENU";
  if (raw === "links") return "LINKS";
  return null;
}

// Devuelve el registro del producto (Business o LinkPage) del user, o null.
async function getProductRecordForUser(userId, productType) {
  if (productType === "MENU") {
    return prisma.business.findUnique({ where: { ownerId: userId } });
  }
  if (productType === "LINKS") {
    return prisma.linkPage.findFirst({
      where: { ownerId: userId },
      orderBy: { id: "asc" },
    });
  }
  return null;
}

const VALID_PLANS = {
  MENU: ["BASICO", "PROFESIONAL", "PREMIUM"],
  LINKS: ["PRO", "BUSINESS"], // FREE no pasa por MP
};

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

// GET /api/payments/invoices?product=menu|links  (auth)
// Si product viene, filtra. Sin product devuelve ambos productos mezclados.
export const listInvoices = async (req, res) => {
  try {
    const userId = req.user.id;
    const rawProduct = (req.query?.product || "").toString().toLowerCase();

    const [business, linkPage] = await Promise.all([
      prisma.business.findUnique({ where: { ownerId: userId }, select: { id: true } }),
      prisma.linkPage.findFirst({ where: { ownerId: userId }, select: { id: true }, orderBy: { id: "asc" } }),
    ]);

    const whereOr = [];
    if ((rawProduct === "menu" || rawProduct === "") && business) {
      whereOr.push({ businessId: business.id });
    }
    if ((rawProduct === "links" || rawProduct === "") && linkPage) {
      whereOr.push({ linkPageId: linkPage.id });
    }

    if (whereOr.length === 0) return res.json({ invoices: [] });

    const invoices = await prisma.invoice.findMany({
      where: { OR: whereOr },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        productType: true,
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

    // Ownership: según productType chequeamos Business o LinkPage
    let ownerId = null;
    if (invoice.productType === "MENU" && invoice.businessId) {
      const b = await prisma.business.findUnique({ where: { id: invoice.businessId }, select: { ownerId: true } });
      ownerId = b?.ownerId ?? null;
    } else if (invoice.productType === "LINKS" && invoice.linkPageId) {
      const lp = await prisma.linkPage.findUnique({ where: { id: invoice.linkPageId }, select: { ownerId: true } });
      ownerId = lp?.ownerId ?? null;
    }
    if (!ownerId || ownerId !== req.user.id) {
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

// GET /api/payments/fiscal-info?product=menu|links  (auth)
export const getFiscalInfo = async (req, res) => {
  try {
    const productType = getProductType(req);
    if (!productType) return res.status(400).json({ message: "product inválido" });

    const record = await getProductRecordForUser(req.user.id, productType);
    if (!record) {
      return res.status(404).json({
        message: productType === "MENU" ? "Negocio no encontrado" : "Página de Links no encontrada",
      });
    }
    return res.json({
      fiscalDocType: record.fiscalDocType ?? null,
      fiscalDocNumber: record.fiscalDocNumber ?? null,
      fiscalName: record.fiscalName ?? null,
      fiscalCondition: record.fiscalCondition ?? null,
      fiscalAddress: record.fiscalAddress ?? null,
    });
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

    const productType = getProductType(req);
    if (!productType) return res.status(400).json({ message: "product inválido" });

    const record = await getProductRecordForUser(req.user.id, productType);
    if (!record) {
      return res.status(404).json({
        message: productType === "MENU" ? "Negocio no encontrado" : "Página de Links no encontrada",
      });
    }

    const data = {
      fiscalDocType,
      fiscalDocNumber: cleanDoc,
      fiscalName: String(fiscalName).trim().slice(0, 255),
      fiscalCondition,
      fiscalAddress: fiscalAddress ? String(fiscalAddress).trim().slice(0, 500) : null,
    };

    const updated = productType === "MENU"
      ? await prisma.business.update({
          where: { id: record.id },
          data,
          select: {
            fiscalDocType: true, fiscalDocNumber: true, fiscalName: true,
            fiscalCondition: true, fiscalAddress: true,
          },
        })
      : await prisma.linkPage.update({
          where: { id: record.id },
          data,
          select: {
            fiscalDocType: true, fiscalDocNumber: true, fiscalName: true,
            fiscalCondition: true, fiscalAddress: true,
          },
        });

    return res.json(updated);
  } catch (e) {
    console.error("updateFiscalInfo error:", e);
    return res.status(500).json({ message: "Error actualizando datos fiscales" });
  }
};

// POST /api/payments/subscribe  (auth)
// Body/query: { product?: "menu"|"links", plan, cycle, includeSetup? }
export const subscribe = async (req, res) => {
  try {
    const userId = req.user.id;
    const productType = getProductType(req);
    if (!productType) return res.status(400).json({ message: "product inválido (menu | links)" });

    const { plan, cycle, includeSetup, setupTier, includeWeeklyUpdates } = req.body;

    if (!VALID_PLANS[productType].includes(plan)) {
      return res.status(400).json({ message: `Plan inválido para ${productType}` });
    }
    if (!["monthly", "annual"].includes(cycle)) {
      return res.status(400).json({ message: "Ciclo inválido (monthly | annual)" });
    }

    const record = await getProductRecordForUser(userId, productType);
    if (!record) {
      return res.status(404).json({
        message: productType === "MENU" ? "Negocio no encontrado" : "Todavía no tenés una página de Links creada",
      });
    }

    if (record.subscriptionStatus === "ACTIVE" && record.mpSubscriptionId) {
      return res.status(409).json({ message: "Ya tenés una suscripción activa. Cancelala antes de cambiar de plan." });
    }

    const userRecord = await prisma.user.findUnique({
      where: { id: userId },
      select: { email: true, name: true },
    });

    // ── Alta sin cobro automático ──────────────────────────────────────────
    // Mientras la facturación no esté en regla, las altas NUEVAS no generan
    // preapproval: quedan registradas igual y el pedido se cierra por WhatsApp.
    // Los negocios que ya venían de Mercado Pago siguen por ahí (ver
    // cobraPorWhatsapp). El plan lo activa el admin una vez cobrado.
    if (cobraPorWhatsapp(record)) {
      const datos = {
        subscriptionStatus: "PENDING",
        subscriptionCycle: cycle,
        ...(productType === "MENU" && includeSetup ? { setupFeePaid: false } : {}),
        ...(productType === "MENU" && includeWeeklyUpdates === true ? { weeklyUpdates: true } : {}),
      };
      if (productType === "MENU") {
        await prisma.business.update({ where: { id: record.id }, data: datos });
      } else {
        await prisma.linkPage.update({ where: { id: record.id }, data: datos });
      }

      const url = linkPedidoWhatsapp({
        productType,
        plan,
        cycle,
        negocio: record.name ?? record.title ?? null,
        nombre: userRecord?.name,
        email: userRecord?.email,
        includeSetup,
        setupTier,
        includeWeeklyUpdates,
      });

      console.log(`alta por WhatsApp: ${productType} ${plan} ${cycle} — ${userRecord?.email}`);
      // `init_point` repetido a propósito: el panel viejo manda al navegador a
      // esa clave sin mirar el modo, y backend y frontend no se despliegan
      // juntos. Sin esto, entre un deploy y el otro el alta termina en una
      // pantalla 404 en vez del pedido por WhatsApp.
      return res.json({ modo: "whatsapp", url, init_point: url });
    }

    const result = await createProductPreapproval({
      productType,
      productId: record.id,
      plan,
      cycle,
      payerEmail: userRecord?.email,
    });

    // Persistir ID de preapproval en la tabla correcta
    const updateData = {
      mpSubscriptionId: result.id,
      subscriptionStatus: "PENDING",
      subscriptionCycle: cycle,
      ...(productType === "MENU" && includeSetup ? { setupFeePaid: false } : {}),
      // Se marca sólo si lo eligió: volver a suscribirse sin tildarlo no le da
      // de baja un servicio que ya tenía (eso se hace desde el panel admin).
      ...(productType === "MENU" && includeWeeklyUpdates === true ? { weeklyUpdates: true } : {}),
    };
    if (productType === "MENU") {
      await prisma.business.update({ where: { id: record.id }, data: updateData });
    } else {
      await prisma.linkPage.update({ where: { id: record.id }, data: updateData });
    }

    return res.json({ modo: "mercadopago", init_point: result.init_point, subscriptionId: result.id });
  } catch (e) {
    console.error("subscribe error:", e?.cause ?? e);
    const mpMsg = e?.cause?.message || e?.message || "Error creando suscripción";
    return res.status(500).json({ message: mpMsg });
  }
};

// GET /api/payments/subscription?product=menu|links  (auth)
export const getSubscription = async (req, res) => {
  try {
    const userId = req.user.id;
    const productType = getProductType(req);
    if (!productType) return res.status(400).json({ message: "product inválido" });

    const record = await getProductRecordForUser(userId, productType);
    if (!record) {
      return res.status(404).json({
        message: productType === "MENU" ? "Negocio no encontrado" : "Página de Links no encontrada",
      });
    }

    let nextPaymentDate = null;
    if (record.mpSubscriptionId && record.subscriptionStatus === "ACTIVE") {
      try {
        const preapproval = await getPreapproval(record.mpSubscriptionId);
        nextPaymentDate = preapproval.next_payment_date ?? null;
      } catch {}
    }

    return res.json({
      product: productType,
      plan: record.plan,
      status: record.subscriptionStatus,
      cycle: record.subscriptionCycle,
      nextPaymentDate,
      planExpiresAt: record.planExpiresAt,
      setupFeePaid: record.setupFeePaid ?? false,
      weeklyUpdates: record.weeklyUpdates ?? false,
      weeklyUpdatesPrice: ACTUALIZACION_SEMANAL_PRECIO,
      prices: productType === "LINKS" ? LINKS_PLAN_PRICES : PLAN_PRICES,
    });
  } catch (e) {
    console.error("getSubscription error:", e);
    return res.status(500).json({ message: "Error obteniendo suscripción" });
  }
};

// DELETE /api/payments/subscription?product=menu|links  (auth)
export const cancelSubscription = async (req, res) => {
  try {
    const userId = req.user.id;
    const productType = getProductType(req);
    if (!productType) return res.status(400).json({ message: "product inválido" });

    const record = await getProductRecordForUser(userId, productType);
    if (!record) {
      return res.status(404).json({
        message: productType === "MENU" ? "Negocio no encontrado" : "Página de Links no encontrada",
      });
    }
    if (!record.mpSubscriptionId) {
      return res.status(400).json({ message: "No tenés una suscripción activa" });
    }

    await cancelPreapproval(record.mpSubscriptionId);

    if (productType === "MENU") {
      await prisma.business.update({ where: { id: record.id }, data: { subscriptionStatus: "CANCELLED" } });
    } else {
      await prisma.linkPage.update({ where: { id: record.id }, data: { subscriptionStatus: "CANCELLED" } });
    }

    return res.json({ message: "Suscripción cancelada. Tu acceso se mantiene hasta el próximo ciclo." });
  } catch (e) {
    console.error("cancelSubscription error:", e);
    return res.status(500).json({ message: "Error cancelando suscripción" });
  }
};

// Registra un cobro aprobado como Invoice PENDING_INVOICE (idempotente por mpPaymentId).
// Funciona para MENU y LINKS: parsea el external_reference del payment y usa
// la tabla correcta. Dispara emisión AFIP fire-and-forget.
async function handlePaymentEvent(paymentId) {
  if (!paymentId) return;

  const payment = await getPayment(paymentId);
  if (!payment) return;
  if (payment.status !== "approved") return;

  const ref = parseExternalReference(payment.external_reference);
  if (!ref) return;
  const { productType, productId } = ref;

  let record = await findProductByReference(productType, productId);
  if (!record) return;

  // Auto-completar datos fiscales con payer de MP si faltan (no pisa datos cargados)
  if (!record.fiscalDocNumber && payment.payer?.identification?.number) {
    const mpDocType = (payment.payer.identification.type || "").toUpperCase();
    const mpDocNumber = String(payment.payer.identification.number).replace(/\D/g, "");
    const first = payment.payer.first_name || "";
    const last = payment.payer.last_name || "";
    const fallbackName = productType === "MENU" ? record.name : record.title;
    const mpName = `${first} ${last}`.trim() || fallbackName;

    const allowedDocType = ["DNI", "CUIT", "CUIL", "CF"];
    const docTypeSafe = allowedDocType.includes(mpDocType) ? mpDocType : "DNI";
    const conditionSafe = docTypeSafe === "CUIT" ? "MONOTRIBUTO" : "CF";

    const fiscalData = {
      fiscalDocType: docTypeSafe,
      fiscalDocNumber: mpDocNumber,
      fiscalName: mpName.slice(0, 255),
      fiscalCondition: conditionSafe,
    };

    try {
      if (productType === "MENU") {
        await prisma.business.update({ where: { id: productId }, data: fiscalData });
      } else {
        await prisma.linkPage.update({ where: { id: productId }, data: fiscalData });
      }
      record = { ...record, ...fiscalData };
    } catch (e) {
      console.error("[payment] no se pudo autocompletar fiscal data del payer MP:", e?.message || e);
    }
  }

  const docType = record.fiscalDocType || "CF";
  const docNumber = record.fiscalDocNumber || "0";
  const receiverName = record.fiscalName || (productType === "MENU" ? record.name : record.title) || "Consumidor Final";
  const fiscalCondition = record.fiscalCondition || "CF";

  const createData = {
    productType,
    businessId: productType === "MENU" ? productId : null,
    linkPageId: productType === "LINKS" ? productId : null,
    mpPaymentId: String(payment.id),
    mpPreapprovalId: payment.preapproval_id ? String(payment.preapproval_id) : null,
    amount: payment.transaction_amount,
    currency: payment.currency_id || "ARS",
    docType,
    docNumber,
    receiverName,
    fiscalCondition,
    status: "PENDING_INVOICE",
  };

  const invoice = await prisma.invoice.upsert({
    where: { mpPaymentId: String(payment.id) },
    create: createData,
    update: {},
    select: { id: true, status: true },
  });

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

    // Cambios en la preapproval (autorización / pausa / cancelación)
    if (type === "subscription_preapproval" || type === "preapproval") {
      if (!data?.id) return res.status(200).send("OK");
      const preapproval = await getPreapproval(data.id);
      const ref = parseExternalReference(preapproval.external_reference);
      if (!ref) return res.status(200).send("OK");
      const { productType, productId } = ref;

      const statusMap = {
        authorized: "ACTIVE",
        paused:     "PAUSED",
        cancelled:  "CANCELLED",
      };
      const newStatus = statusMap[preapproval.status];
      if (!newStatus) return res.status(200).send("OK");

      const planFromReason = parsePlanFromReason(preapproval.reason, productType);

      const updated = await updateProductSubscriptionStatus({
        productType,
        productId,
        newStatus,
        plan: planFromReason,
      });

      // Email transaccional — fire and forget (template distinto por producto)
      const owner = await prisma.user.findUnique({
        where: { id: updated.ownerId },
        select: { email: true, name: true },
      });
      if (owner) {
        if (productType === "MENU") {
          if (newStatus === "ACTIVE") {
            sendSubscriptionActiveEmail({ to: owner.email, name: owner.name, plan: updated.plan, cycle: updated.subscriptionCycle }).catch(() => {});
          } else if (newStatus === "CANCELLED") {
            sendSubscriptionCancelledEmail({ to: owner.email, name: owner.name, plan: updated.plan }).catch(() => {});
          }
        } else if (productType === "LINKS") {
          if (newStatus === "ACTIVE") {
            sendLinksSubscriptionActiveEmail({ to: owner.email, name: owner.name, plan: updated.plan, cycle: updated.subscriptionCycle }).catch(() => {});
          } else if (newStatus === "CANCELLED") {
            sendLinksSubscriptionCancelledEmail({ to: owner.email, name: owner.name, plan: updated.plan }).catch(() => {});
          }
        }
      }
    }

    return res.status(200).send("OK");
  } catch (e) {
    console.error("mpWebhook error:", e);
    return res.status(200).send("OK"); // siempre 200 para MP
  }
};
