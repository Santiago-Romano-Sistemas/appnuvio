// lib/stock.ts
// Stock del producto: null/undefined = ilimitado; un número = lo que queda,
// en la unidad de venta del producto (unidades, kg, docenas…).

export type SaleUnitLike = "UNIT" | "KG" | "G100" | "DOCENA" | string | null | undefined;

/** El backend manda el stock como string decimal ("12.50") o null. */
export function parseStock(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

/** Cantidad mínima que se puede pedir de este producto (paso del carrito). */
export function stockStep(unit: SaleUnitLike): number {
  return unit === "KG" ? 0.25 : unit === "DOCENA" ? 0.5 : 1;
}

/** "3", "2,5 kg", "500 g", "1 doc." — para mostrar lo que queda. */
export function formatStock(n: number, unit: SaleUnitLike): string {
  const num = (x: number) => x.toLocaleString("es-AR", { maximumFractionDigits: 2 });
  if (unit === "KG") return n < 1 ? `${Math.round(n * 1000)} g` : `${num(n)} kg`;
  if (unit === "G100") return `${Math.round(n * 100)} g`;
  if (unit === "DOCENA") return `${num(n)} doc.`;
  return num(n);
}

/** Por debajo de esto se avisa "¡Últimas N!" en el menú. */
export function isLowStock(n: number, unit: SaleUnitLike): boolean {
  return unit === "KG" || unit === "G100" ? n > 0 && n <= 1 : n > 0 && n <= 5;
}
