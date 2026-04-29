// nuvio-frontend/lib/saleUnit.ts
// Utilidades para mostrar precios y manejar cantidades según la unidad de venta.

import type { SaleUnit } from "@/lib/api";

export const SALE_UNIT_LABELS: Record<SaleUnit, string> = {
  UNIT:   "Por unidad",
  KG:     "Por kilo",
  G100:   "Por 100g",
  DOCENA: "Por docena",
};

/** Sufijo corto que va al lado del precio en las tarjetas. */
export const SALE_UNIT_SUFFIX: Record<SaleUnit, string> = {
  UNIT:   "",
  KG:     "/kg",
  G100:   "/100g",
  DOCENA: "/doc",
};

/** Chips precargados para el modal de cantidad. */
export const QUANTITY_PRESETS: Record<SaleUnit, Array<{ label: string; value: number }>> = {
  UNIT: [
    { label: "1",  value: 1 },
    { label: "2",  value: 2 },
    { label: "3",  value: 3 },
    { label: "5",  value: 5 },
  ],
  KG: [
    { label: "¼ kg",  value: 0.25 },
    { label: "½ kg",  value: 0.5  },
    { label: "1 kg",  value: 1    },
    { label: "1½ kg", value: 1.5  },
    { label: "2 kg",  value: 2    },
  ],
  G100: [
    { label: "100g", value: 1 },   // 1 unidad de "100g" = 100g
    { label: "200g", value: 2 },
    { label: "300g", value: 3 },
    { label: "500g", value: 5 },
  ],
  DOCENA: [
    { label: "½ doc", value: 0.5 },
    { label: "1 doc", value: 1   },
    { label: "2 doc", value: 2   },
  ],
};

/** Step y mínimo del input numérico libre. */
export function quantityStep(unit: SaleUnit): number {
  if (unit === "KG")     return 0.05;  // 50g
  if (unit === "G100")   return 0.5;   // 50g (en unidades de 100g)
  if (unit === "DOCENA") return 0.5;
  return 1;
}

export function quantityMin(unit: SaleUnit): number {
  if (unit === "KG")     return 0.05;
  if (unit === "G100")   return 0.5;
  if (unit === "DOCENA") return 0.5;
  return 1;
}

/** Texto humano de la cantidad — para tarjeta del carrito y mensaje WhatsApp. */
export function formatQuantity(qty: number, unit: SaleUnit): string {
  if (unit === "UNIT") return String(qty);
  if (unit === "KG") {
    if (qty < 1) return `${Math.round(qty * 1000)}g`;
    return `${qty.toLocaleString("es-AR", { maximumFractionDigits: 2 })} kg`;
  }
  if (unit === "G100") return `${Math.round(qty * 100)}g`;
  if (unit === "DOCENA") return qty === 0.5 ? "½ doc" : `${qty.toLocaleString("es-AR")} doc`;
  return String(qty);
}

/** Subtotal: precio (en la unidad declarada) × cantidad seleccionada. */
export function lineSubtotal(unitPrice: number, qty: number): number {
  return Math.round(unitPrice * qty * 100) / 100;
}
