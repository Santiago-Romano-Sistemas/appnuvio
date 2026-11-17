// lib/receipt.ts
// Recibo imprimible de un pedido. Se arma como HTML aparte y se imprime desde
// un iframe oculto: funciona igual con impresora térmica (58/80 mm) o A4.
import type { Order } from "@/lib/api";

export type ReceiptBusiness = {
  name: string;
  address?: string | null;
  whatsapp?: string | null;
  logo?: string | null;
  currencySymbol?: string;
};

function esc(v: unknown): string {
  return String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function money(n: number, symbol: string) {
  return `${symbol} ${new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 }).format(n)}`;
}

function fmtQty(qty: number) {
  const v = qty / 100;
  return v === Math.floor(v) ? String(v) : v.toLocaleString("es-AR", { maximumFractionDigits: 2 });
}

/** Número que ve el negocio: el propio (#1, #2…) o, si no hay, el id. */
export function orderNumber(order: Pick<Order, "id" | "number">): number {
  return order.number ?? order.id;
}

/** La nota del pedido viene como "Modalidad: X | nota del cliente". */
export function splitOrderNote(note: string | null | undefined): { mode: string | null; note: string | null } {
  if (!note) return { mode: null, note: null };
  if (!note.startsWith("Modalidad: ")) return { mode: null, note };
  const [first, ...rest] = note.split(" | ");
  return { mode: first.replace("Modalidad: ", "") || null, note: rest.join(" | ") || null };
}

/** Datos del cliente del formulario (vacío si el pedido no los tiene). */
export function orderCustomer(order: Pick<Order, "customerData">): { label: string; value: string }[] {
  return Array.isArray(order.customerData)
    ? order.customerData.filter((f) => f && typeof f.label === "string" && typeof f.value === "string" && f.value)
    : [];
}

export function orderSubtotal(order: Order): number {
  return order.items.reduce((s, i) => (i.priceSnapshot == null ? s : s + (i.qty / 100) * i.priceSnapshot), 0);
}

export function orderTotal(order: Order): number {
  return Math.max(0, orderSubtotal(order) - (order.discount ?? 0));
}

export function buildReceiptHtml(order: Order, business: ReceiptBusiness): string {
  const symbol = business.currencySymbol || "$";
  const { mode, note } = splitOrderNote(order.note);
  const subtotal = orderSubtotal(order);
  const discount = order.discount ?? 0;
  const total = Math.max(0, subtotal - discount);
  const customer = orderCustomer(order);
  const date = new Date(order.createdAt).toLocaleString("es-AR", {
    day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit",
  });

  const rows = order.items
    .map((i) => {
      const line = i.priceSnapshot != null ? (i.qty / 100) * i.priceSnapshot : null;
      return `<tr>
        <td class="qty">${esc(fmtQty(i.qty))}×</td>
        <td class="name">${esc(i.nameSnapshot)}${
          i.priceSnapshot != null && i.qty !== 100 ? `<div class="unit">${esc(money(i.priceSnapshot, symbol))} c/u</div>` : ""
        }</td>
        <td class="amount">${line != null ? esc(money(line, symbol)) : ""}</td>
      </tr>`;
    })
    .join("");

  return `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><title>Pedido #${orderNumber(order)}</title>
<style>
  @page { margin: 6mm; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace; color: #000; font-size: 12px; }
  .ticket { max-width: 300px; margin: 0 auto; padding: 4px; }
  .center { text-align: center; }
  .logo { max-width: 64px; max-height: 64px; margin: 0 auto 6px; display: block; filter: grayscale(1); }
  h1 { font-size: 16px; margin: 0 0 2px; }
  .muted { color: #333; font-size: 11px; }
  hr { border: 0; border-top: 1px dashed #000; margin: 8px 0; }
  table { width: 100%; border-collapse: collapse; }
  td { vertical-align: top; padding: 2px 0; }
  .qty { width: 34px; white-space: nowrap; }
  .amount { text-align: right; white-space: nowrap; padding-left: 6px; }
  .unit { font-size: 10px; color: #444; }
  .row { display: flex; justify-content: space-between; gap: 8px; }
  .total { font-size: 15px; font-weight: 700; }
  .note { white-space: pre-wrap; word-break: break-word; }
  .thanks { margin-top: 10px; }
</style></head>
<body><div class="ticket">
  <div class="center">
    ${business.logo ? `<img class="logo" src="${esc(business.logo)}" alt="">` : ""}
    <h1>${esc(business.name)}</h1>
    ${business.address ? `<div class="muted">${esc(business.address)}</div>` : ""}
    ${business.whatsapp ? `<div class="muted">WhatsApp: ${esc(business.whatsapp)}</div>` : ""}
  </div>
  <hr>
  <div class="row"><strong>Pedido #${orderNumber(order)}</strong><span>${esc(date)}</span></div>
  ${mode ? `<div>Modalidad: ${esc(mode)}</div>` : ""}
  ${customer.length ? `<hr><div><strong>Cliente</strong></div>${customer.map((f) => `<div class="note">${esc(f.label)}: ${esc(f.value)}</div>`).join("")}` : ""}
  <hr>
  <table>${rows}</table>
  <hr>
  ${discount > 0 ? `
  <div class="row"><span>Subtotal</span><span>${esc(money(subtotal, symbol))}</span></div>
  <div class="row"><span>Descuento${order.discountLabel ? ` (${esc(order.discountLabel)})` : ""}</span><span>-${esc(money(discount, symbol))}</span></div>` : ""}
  ${subtotal > 0 ? `<div class="row total"><span>TOTAL</span><span>${esc(money(total, symbol))}</span></div>` : ""}
  ${note ? `<hr><div><strong>Nota:</strong></div><div class="note">${esc(note)}</div>` : ""}
  <hr>
  <div class="center thanks">¡Gracias por tu compra!</div>
  <div class="center muted">Comprobante no válido como factura</div>
</div></body></html>`;
}

/** Abre el diálogo de impresión con el recibo del pedido. */
export function printReceipt(order: Order, business: ReceiptBusiness) {
  if (typeof window === "undefined") return;
  const iframe = document.createElement("iframe");
  iframe.setAttribute("aria-hidden", "true");
  Object.assign(iframe.style, { position: "fixed", right: "0", bottom: "0", width: "0", height: "0", border: "0" });
  document.body.appendChild(iframe);

  const doc = iframe.contentDocument;
  const win = iframe.contentWindow;
  if (!doc || !win) { iframe.remove(); return; }
  doc.open();
  doc.write(buildReceiptHtml(order, business));
  doc.close();

  const cleanup = () => setTimeout(() => iframe.remove(), 500);
  const go = () => {
    win.focus();
    win.print();
    cleanup();
  };

  // Esperar el logo (si hay) para que salga en la impresión; con tope de 1,5 s.
  const imgs = Array.from(doc.images);
  if (imgs.length === 0) return setTimeout(go, 50);
  let pending = imgs.length;
  let done = false;
  const finish = () => { if (!done) { done = true; go(); } };
  imgs.forEach((img) => {
    if (img.complete) { if (--pending === 0) finish(); return; }
    img.onload = img.onerror = () => { if (--pending === 0) finish(); };
  });
  setTimeout(finish, 1500);
}
