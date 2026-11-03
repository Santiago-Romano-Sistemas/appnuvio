// app/m/[slug]/promos.ts
// Promociones del menú público. El descuento se calcula sobre el total del
// pedido (una línea "Descuento" en el carrito), no bajando el precio de cada
// producto.
import type { MenuPromotion } from "./types";

/** 3 = elegida por producto, 2 = por categoría, 1 = toda la tienda, 0 = no aplica. */
function specificity(promo: MenuPromotion, productId: number, categoryId: number | null | undefined): number {
  const productIds = promo.productIds ?? [];
  const categoryIds = promo.categoryIds ?? [];
  if (productIds.includes(productId)) return 3;
  if (categoryId != null && categoryIds.includes(categoryId)) return 2;
  if (productIds.length === 0 && categoryIds.length === 0) return 1;
  return 0;
}

function strength(promo: MenuPromotion): number {
  // Para desempatar entre promos del mismo nivel: gana la de mayor descuento
  // (los porcentajes pesan más que los montos fijos chicos).
  return promo.discountType === "PERCENTAGE" ? promo.discountValue * 1000 : promo.discountValue;
}

/** La promo que corresponde a un producto: la más específica y, si empatan, la más fuerte. */
export function findPromoForProduct(
  productId: number,
  categoryId: number | null | undefined,
  promotions: MenuPromotion[]
): MenuPromotion | undefined {
  let best: MenuPromotion | undefined;
  let bestLevel = 0;
  for (const promo of promotions) {
    const level = specificity(promo, productId, categoryId);
    if (level === 0) continue;
    if (level > bestLevel || (level === bestLevel && best && strength(promo) > strength(best))) {
      best = promo;
      bestLevel = level;
    }
  }
  return best;
}

export type CartDiscountLine = { promo: MenuPromotion; amount: number };

/**
 * Descuento total del carrito. Cada línea se asigna a su promo; después cada
 * promo descuenta sobre la suma de sus líneas: un % sobre ese subtotal, o un
 * monto fijo una sola vez por pedido (nunca más que ese subtotal).
 */
export function computeCartDiscount(
  lines: { productId: number; categoryId: number | null | undefined; lineTotal: number }[],
  promotions: MenuPromotion[]
): { total: number; lines: CartDiscountLine[] } {
  if (promotions.length === 0) return { total: 0, lines: [] };

  const subtotalByPromo = new Map<number, { promo: MenuPromotion; subtotal: number }>();
  for (const line of lines) {
    if (!(line.lineTotal > 0)) continue;
    const promo = findPromoForProduct(line.productId, line.categoryId, promotions);
    if (!promo) continue;
    const entry = subtotalByPromo.get(promo.id) ?? { promo, subtotal: 0 };
    entry.subtotal += line.lineTotal;
    subtotalByPromo.set(promo.id, entry);
  }

  const result: CartDiscountLine[] = [];
  for (const { promo, subtotal } of subtotalByPromo.values()) {
    const raw =
      promo.discountType === "PERCENTAGE"
        ? (subtotal * promo.discountValue) / 100
        : Math.min(promo.discountValue, subtotal);
    const amount = Math.round(raw);
    if (amount > 0) result.push({ promo, amount });
  }

  return { total: result.reduce((s, l) => s + l.amount, 0), lines: result };
}

/** Texto corto del descuento: "20% OFF" o "-$ 500". */
export function promoBadgeLabel(promo: MenuPromotion, currencySymbol: string): string {
  return promo.discountType === "PERCENTAGE"
    ? `${promo.discountValue}% OFF`
    : `-${currencySymbol} ${Number(promo.discountValue).toLocaleString("es-AR")}`;
}
