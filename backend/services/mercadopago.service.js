// services/mercadopago.service.js
import { MercadoPagoConfig, PreApproval, Payment } from "mercadopago";

// Anual = 9 meses (3 de regalo), en los tres planes.
// Cambiar esto solo afecta suscripciones NUEVAS: las preapprovals ya creadas
// en Mercado Pago conservan el monto con el que se dieron de alta.
export const PLAN_PRICES = {
  BASICO:      { monthly: 25000, annual: 225000 },
  PROFESIONAL: { monthly: 35000, annual: 315000 },
  PREMIUM:     { monthly: 40000, annual: 360000 },
};

// Nuvio Links — pricing inicial. Ajustable hasta lanzar.
// FREE no pasa por MP (se maneja como plan gratuito en requireActiveLinkPage).
export const LINKS_PLAN_PRICES = {
  PRO:      { monthly: 5000,  annual: 45000 },
  BUSINESS: { monthly: 12000, annual: 108000 },
};

export const SETUP_FEE = 40000;

// Actualización semanal de productos: fotos, precios, altas y bajas, SÓLO los
// lunes. Mensual y aparte de la cuota del plan: no se suma a la preapproval,
// se marca en el negocio y se cobra por fuera, igual que el armado.
export const ACTUALIZACION_SEMANAL_PRECIO = 20000;

export function getMpClient() {
  return new MercadoPagoConfig({
    accessToken: process.env.MP_ACCESS_TOKEN,
  });
}

export async function createPreapproval({ businessId, businessName, plan, cycle, payerEmail }) {
  const mp = getMpClient();
  const preapproval = new PreApproval(mp);

  const prices = PLAN_PRICES[plan];
  if (!prices) throw new Error(`Plan inválido: ${plan}`);

  const amount = cycle === "annual" ? prices.annual : prices.monthly;
  const frequency = cycle === "annual" ? 12 : 1;
  const cycleLabel = cycle === "annual" ? "Anual" : "Mensual";

  const body = {
    reason: `Nuvio Studio — Plan ${plan} (${cycleLabel})`,
    auto_recurring: {
      frequency,
      frequency_type: "months",
      transaction_amount: amount,
      currency_id: "ARS",
    },
    back_url: `${(process.env.FRONTEND_URL || "").includes("localhost") ? "https://app.nuviostudio.com" : process.env.FRONTEND_URL}/bienvenido`,
    external_reference: String(businessId),
    status: "pending",
  };

  if (payerEmail) body.payer_email = payerEmail;

  const result = await preapproval.create({ body });
  return result;
}

// Versión genérica (product-agnostic). El caller arma el external_reference
// como "menu:<id>" o "links:<id>" y el reason apropiado.
export async function createPreapprovalGeneric({ externalReference, reason, amount, cycle, payerEmail, backPath = "/bienvenido" }) {
  if (!externalReference) throw new Error("externalReference requerido");
  if (!reason) throw new Error("reason requerido");
  if (typeof amount !== "number" || amount <= 0) throw new Error(`amount inválido: ${amount}`);

  const mp = getMpClient();
  const preapproval = new PreApproval(mp);
  const frequency = cycle === "annual" ? 12 : 1;
  const frontendUrl = (process.env.FRONTEND_URL || "").includes("localhost")
    ? "https://app.nuviostudio.com"
    : process.env.FRONTEND_URL;

  const body = {
    reason,
    auto_recurring: {
      frequency,
      frequency_type: "months",
      transaction_amount: amount,
      currency_id: "ARS",
    },
    back_url: `${frontendUrl}${backPath}`,
    external_reference: externalReference,
    status: "pending",
  };

  if (payerEmail) body.payer_email = payerEmail;

  return preapproval.create({ body });
}

export async function getPreapproval(id) {
  const mp = getMpClient();
  const preapproval = new PreApproval(mp);
  return preapproval.get({ id });
}

export async function cancelPreapproval(id) {
  const mp = getMpClient();
  const preapproval = new PreApproval(mp);
  return preapproval.update({ id, body: { status: "cancelled" } });
}

export async function getPayment(id) {
  const mp = getMpClient();
  const payment = new Payment(mp);
  return payment.get({ id });
}
