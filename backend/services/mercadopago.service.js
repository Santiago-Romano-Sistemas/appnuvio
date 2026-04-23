// services/mercadopago.service.js
import { MercadoPagoConfig, PreApproval, Payment } from "mercadopago";

export const PLAN_PRICES = {
  BASICO:      { monthly: 20000, annual: 180000 },
  PROFESIONAL: { monthly: 30000, annual: 270000 },
  PREMIUM:     { monthly: 50000, annual: 450000 },
};

export const SETUP_FEE = 40000;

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

  const isProduction = process.env.NODE_ENV === "production";
  const effectivePayerEmail = isProduction ? payerEmail : (process.env.MP_TEST_PAYER_EMAIL || payerEmail);
  if (effectivePayerEmail) body.payer_email = effectivePayerEmail;

  const result = await preapproval.create({ body });
  return result;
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
