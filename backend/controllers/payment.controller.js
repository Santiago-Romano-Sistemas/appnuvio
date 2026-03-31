// controllers/payment.controller.js
import { createHmac } from "crypto";
import prisma from "../prismaClient.js";
import { sendSubscriptionActiveEmail, sendSubscriptionCancelledEmail } from "../services/email.service.js";
import {
  createPreapproval,
  getPreapproval,
  cancelPreapproval,
  PLAN_PRICES,
} from "../services/mercadopago.service.js";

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
