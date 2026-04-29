// services/subscription.service.js
// Capa agnóstica: orquesta suscripciones MercadoPago para cualquier producto
// del ecosistema Nuvio (MENU = Nuvio Studio, LINKS = Nuvio Links).
// El controller valida ownership + input y delega acá.

import prisma from "../prismaClient.js";
import {
  createPreapprovalGeneric,
  getPreapproval,
  cancelPreapproval,
  PLAN_PRICES,
  LINKS_PLAN_PRICES,
} from "./mercadopago.service.js";

const PRODUCT_CONFIG = {
  MENU: {
    planPrices: PLAN_PRICES,
    reasonPrefix: "Nuvio Studio",
    backPath: "/bienvenido",
  },
  LINKS: {
    planPrices: LINKS_PLAN_PRICES,
    reasonPrefix: "Nuvio Links",
    backPath: "/links/bienvenido",
  },
};

export function buildExternalReference(productType, productId) {
  const t = String(productType).toLowerCase();
  return `${t}:${productId}`;
}

/**
 * Parsea un external_reference devuelto por MP y detecta producto + id.
 * Retrocompat: si es numérico puro (suscripciones existentes pre-Links),
 * asume MENU.
 *
 * @param {string} raw
 * @returns {{ productType: "MENU"|"LINKS", productId: number } | null}
 */
export function parseExternalReference(raw) {
  if (!raw) return null;
  const s = String(raw).trim();

  // Formato nuevo: "menu:<id>" o "links:<id>"
  if (s.includes(":")) {
    const [prefix, id] = s.split(":");
    const productId = Number(id);
    if (!productId || isNaN(productId)) return null;
    const p = prefix.toUpperCase();
    if (p !== "MENU" && p !== "LINKS") return null;
    return { productType: p, productId };
  }

  // Formato legacy: numérico puro → asumir MENU (suscripciones pre-migración)
  const productId = Number(s);
  if (!productId || isNaN(productId)) return null;
  return { productType: "MENU", productId };
}

/**
 * Parsea el plan desde el texto del reason de la preapproval MP.
 * Usado cuando un webhook de preapproval trae el plan implícito.
 *
 * @param {string} reason
 * @param {"MENU"|"LINKS"} productType
 */
export function parsePlanFromReason(reason, productType) {
  if (!reason) return null;
  const menuPlans = /Plan\s+(BASICO|PROFESIONAL|PREMIUM)/i;
  const linksPlans = /Plan\s+(FREE|PRO|BUSINESS)/i;
  const rx = productType === "LINKS" ? linksPlans : menuPlans;
  const m = reason.match(rx);
  return m ? m[1].toUpperCase() : null;
}

/**
 * Crea una preapproval MP para cualquier producto.
 * El caller asegura que `productId` pertenece al user y que `plan` es válido.
 *
 * @param {Object} args
 * @param {"MENU"|"LINKS"} args.productType
 * @param {number} args.productId
 * @param {string} args.plan
 * @param {"monthly"|"annual"} args.cycle
 * @param {string} [args.payerEmail]
 */
export async function createProductPreapproval({ productType, productId, plan, cycle, payerEmail }) {
  const cfg = PRODUCT_CONFIG[productType];
  if (!cfg) throw new Error(`productType inválido: ${productType}`);

  const prices = cfg.planPrices[plan];
  if (!prices) throw new Error(`Plan inválido para ${productType}: ${plan}`);

  const amount = cycle === "annual" ? prices.annual : prices.monthly;
  const cycleLabel = cycle === "annual" ? "Anual" : "Mensual";

  return createPreapprovalGeneric({
    externalReference: buildExternalReference(productType, productId),
    reason: `${cfg.reasonPrefix} — Plan ${plan} (${cycleLabel})`,
    amount,
    cycle,
    payerEmail,
    backPath: cfg.backPath,
  });
}

/**
 * Devuelve el registro del producto (Business o LinkPage) que corresponde
 * a un external_reference. Útil para el webhook.
 */
export async function findProductByReference(productType, productId) {
  if (productType === "MENU") {
    return prisma.business.findUnique({ where: { id: productId } });
  }
  if (productType === "LINKS") {
    return prisma.linkPage.findUnique({ where: { id: productId } });
  }
  return null;
}

/**
 * Actualiza el estado de suscripción del producto correcto.
 */
export async function updateProductSubscriptionStatus({
  productType,
  productId,
  newStatus,
  plan,
}) {
  if (productType === "MENU") {
    return prisma.business.update({
      where: { id: productId },
      data: {
        subscriptionStatus: newStatus,
        isActive: newStatus === "ACTIVE",
        ...(newStatus === "ACTIVE" && plan ? { plan } : {}),
      },
      select: { plan: true, subscriptionCycle: true, ownerId: true, name: true },
    });
  }
  if (productType === "LINKS") {
    return prisma.linkPage.update({
      where: { id: productId },
      data: {
        subscriptionStatus: newStatus,
        isActive: newStatus === "ACTIVE" ? true : newStatus !== "CANCELLED",
        ...(newStatus === "ACTIVE" && plan ? { plan } : {}),
      },
      select: { plan: true, subscriptionCycle: true, ownerId: true, title: true, slug: true },
    });
  }
  throw new Error(`productType inválido: ${productType}`);
}

export { getPreapproval, cancelPreapproval };
