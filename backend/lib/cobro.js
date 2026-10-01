// lib/cobro.js — por dónde se cobra una suscripción.
//
// Mientras no esté la facturación en regla, las altas NO se cobran por Mercado
// Pago: se registran igual (el negocio queda PENDING) y el pedido llega por
// WhatsApp para arreglar el pago a mano.
//
// Nada de Mercado Pago se borró: con COBRO_MERCADOPAGO=true en el .env, el
// alta vuelve a generar la preapproval como antes, sin tocar una línea de código.

import { PLAN_PRICES, LINKS_PLAN_PRICES, SETUP_FEE, ACTUALIZACION_SEMANAL_PRECIO } from "../services/mercadopago.service.js";

/** WhatsApp de ventas, en formato internacional y sin símbolos. */
export const WHATSAPP_VENTAS = (process.env.WHATSAPP_VENTAS || "5491173713810").replace(/\D/g, "");

/** Vuelve TODO a Mercado Pago, como estaba antes. */
export function mercadoPagoSiempre() {
  return process.env.COBRO_MERCADOPAGO === "true";
}

/**
 * Corte opcional por fecha: los registros anteriores siguen por Mercado Pago.
 *
 * Por defecto NO hay corte, y el criterio es el de abajo (tener o no suscripción
 * en Mercado Pago). Un corte por fecha mandaría a Mercado Pago a un negocio
 * viejo que todavía no paga, y ese cobro es justo el que no se puede facturar.
 */
export const CORTE_WHATSAPP = process.env.COBRO_WHATSAPP_DESDE
  ? new Date(process.env.COBRO_WHATSAPP_DESDE)
  : null;

/**
 * ¿Esta alta se cierra por WhatsApp?
 *
 * Los negocios que ya vienen de Mercado Pago no se tocan: su débito está andando
 * y cambiarles el circuito les rompería la renovación. Para el resto —los que se
 * dan de alta de ahora en adelante— el pedido va por WhatsApp.
 *
 * @param {{ createdAt?: Date, mpSubscriptionId?: string|null }} registro
 */
export function cobraPorWhatsapp(registro) {
  if (mercadoPagoSiempre()) return false;
  if (registro?.mpSubscriptionId) return false;
  if (CORTE_WHATSAPP && registro?.createdAt && new Date(registro.createdAt) < CORTE_WHATSAPP) return false;
  return true;
}

const ETIQUETA_PLAN = { BASICO: "Básico", PROFESIONAL: "Profesional", PREMIUM: "Premium", PRO: "Pro", BUSINESS: "Business" };

const pesos = (n) => `$${Number(n || 0).toLocaleString("es-AR")}`;

/**
 * Arma el link de WhatsApp con el pedido listo para mandar.
 *
 * El mensaje lo escribe el cliente desde su teléfono, así queda su número en la
 * conversación y se le puede responder sin pedírselo.
 */
export function linkPedidoWhatsapp({
  productType,
  plan,
  cycle,
  negocio,
  nombre,
  email,
  includeSetup,
  setupTier,
  includeWeeklyUpdates,
}) {
  const precios = productType === "LINKS" ? LINKS_PLAN_PRICES : PLAN_PRICES;
  const monto = precios?.[plan]?.[cycle === "annual" ? "annual" : "monthly"];
  const producto = productType === "LINKS" ? "Nuvio Links" : "Nuvio Menús";

  const lineas = [
    `¡Hola! Quiero contratar ${producto}.`,
    "",
    `*Plan:* ${ETIQUETA_PLAN[plan] ?? plan} (${cycle === "annual" ? "anual" : "mensual"})`,
  ];
  if (monto) lineas.push(`*Precio:* ${pesos(monto)} ${cycle === "annual" ? "por año" : "por mes"}`);

  if (includeSetup) {
    // El armado grande cuesta distinto: sin decir cuál eligió, hay que volver
    // a preguntárselo por chat.
    const precioArmado = setupTier === "large" ? 70000 : SETUP_FEE;
    const detalle = setupTier === "large" ? "hasta 250 productos" : "hasta 100 productos";
    lineas.push(`*Armado del menú:* sí (${detalle}) — ${pesos(precioArmado)} por única vez`);
  }
  if (includeWeeklyUpdates) {
    lineas.push(`*Actualización semanal:* sí (sólo lunes) — ${pesos(ACTUALIZACION_SEMANAL_PRECIO)} por mes`);
  }

  lineas.push("");
  if (negocio) lineas.push(`*Negocio:* ${negocio}`);
  if (nombre) lineas.push(`*Nombre:* ${nombre}`);
  if (email) lineas.push(`*Email:* ${email}`);
  lineas.push("", "¿Cómo seguimos con el pago?");

  return `https://wa.me/${WHATSAPP_VENTAS}?text=${encodeURIComponent(lineas.join("\n"))}`;
}
