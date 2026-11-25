// lib/orderNotify.js
// Avisos de pedido nuevo al negocio: push a cada dispositivo suscripto y mail
// (si el negocio lo activó). Corre después de responder al cliente: un aviso
// que falla nunca hace fallar ni demora el pedido.
import webpush from "web-push";
import prisma from "../prismaClient.js";
import { sendNewOrderEmail } from "../services/email.service.js";

const { VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT } = process.env;
export const pushEnabled = Boolean(VAPID_PUBLIC_KEY && VAPID_PRIVATE_KEY);
if (pushEnabled) {
  webpush.setVapidDetails(VAPID_SUBJECT || "mailto:soporte@nuviostudio.com", VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
} else {
  console.warn("orderNotify: faltan VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY, no se mandan notificaciones push");
}

// "Modalidad: Delivery | sin cebolla" → { mode: "Delivery", note: "sin cebolla" }
function splitNote(note) {
  if (!note) return { mode: null, note: null };
  const m = note.match(/^Modalidad: ([^|]*?)(?: \| (.*))?$/s);
  return m ? { mode: m[1].trim() || null, note: m[2]?.trim() || null } : { mode: null, note };
}

// Símbolo desde la etiqueta de moneda del menú, ej. "Peso argentino ($)".
function currencySymbol(menuConfig) {
  const label = menuConfig && typeof menuConfig === "object" ? menuConfig.currency : null;
  return (typeof label === "string" && label.match(/\(([^)]+)\)/)?.[1]) || "$";
}

function orderTotal(order) {
  const subtotal = order.items.reduce((s, i) => (i.priceSnapshot == null ? s : s + (i.qty / 100) * i.priceSnapshot), 0);
  return Math.max(0, subtotal - (order.discount ?? 0));
}

// Manda un push a todas las suscripciones del negocio. Las que el navegador
// dio de baja (404/410) se borran.
export async function sendPushToBusiness(businessId, payload) {
  if (!pushEnabled) return { sent: 0 };
  const subs = await prisma.pushSubscription.findMany({ where: { businessId } });
  let sent = 0;
  await Promise.all(
    subs.map(async (s) => {
      try {
        await webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          JSON.stringify(payload),
          { TTL: 60 * 60 * 24, urgency: "high" }
        );
        sent++;
      } catch (e) {
        if (e?.statusCode === 404 || e?.statusCode === 410) {
          await prisma.pushSubscription.delete({ where: { id: s.id } }).catch(() => {});
        } else {
          console.error("push error:", e?.statusCode, e?.body || e?.message);
        }
      }
    })
  );
  return { sent, total: subs.length };
}

export async function notifyNewOrder(order) {
  const business = await prisma.business.findUnique({
    where: { id: order.businessId },
    select: {
      id: true, name: true, menuConfig: true,
      notifyOrdersEmail: true, notifyOrdersEmailTo: true,
      owner: { select: { email: true } },
    },
  });
  if (!business) return;

  const symbol = currencySymbol(business.menuConfig);
  const total = orderTotal(order);
  const units = order.items.length;
  const money = `${symbol} ${new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 }).format(total)}`;
  const { mode, note } = splitNote(order.note);

  const tasks = [
    sendPushToBusiness(business.id, {
      title: `🛎️ Nuevo pedido #${order.number}`,
      body: [`${units} ${units === 1 ? "producto" : "productos"}`, money, mode].filter(Boolean).join(" · "),
      url: "/dashboard/orders",
      tag: `order-${order.id}`,
    }),
  ];

  if (business.notifyOrdersEmail) {
    const to = business.notifyOrdersEmailTo || business.owner?.email;
    if (to) {
      tasks.push(
        sendNewOrderEmail({
          to, businessName: business.name, number: order.number, items: order.items,
          total, symbol, mode, note, customer: Array.isArray(order.customerData) ? order.customerData : [],
        })
      );
    }
  }

  const results = await Promise.allSettled(tasks);
  for (const r of results) if (r.status === "rejected") console.error("notifyNewOrder error:", r.reason);
}
