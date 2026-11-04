"use client";

import { useTranslation } from "@/context/LanguageContext";
import type { SaleUnitLike } from "@/lib/stock";

/**
 * Campo de stock del producto. Vacío = ilimitado. El valor es string para
 * poder dejarlo vacío; quien lo usa lo convierte al guardar.
 */
export function StockField({
  value,
  onChange,
  saleUnit,
  compact = false,
}: {
  value: string;
  onChange: (next: string) => void;
  saleUnit?: SaleUnitLike;
  compact?: boolean;
}) {
  const { t } = useTranslation();
  const unitLabel =
    saleUnit === "KG" ? "kg" : saleUnit === "G100" ? t("stock.unit_100g") : saleUnit === "DOCENA" ? t("stock.unit_doz") : t("stock.unit_units");
  const unlimited = value.trim() === "";
  const out = !unlimited && Number(value) <= 0;

  return (
    <div>
      <label className={`block mb-1 ${compact ? "text-xs text-slate-400" : "text-sm text-slate-300"}`}>
        {t("stock.label")}
      </label>
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <input
            type="number"
            min="0"
            step={saleUnit === "KG" || saleUnit === "DOCENA" ? "0.01" : "1"}
            inputMode="decimal"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={t("stock.unlimited")}
            className="w-full rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 pr-16 text-sm text-white outline-none focus:border-indigo-500"
          />
          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-500">
            {unlimited ? "∞" : unitLabel}
          </span>
        </div>
        {!unlimited && (
          <button
            type="button"
            onClick={() => onChange("")}
            className="shrink-0 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-2 text-xs text-slate-300 hover:bg-slate-800 transition-colors"
          >
            {t("stock.set_unlimited")}
          </button>
        )}
      </div>
      <p className={`mt-1 text-xs ${out ? "text-red-400" : "text-slate-500"}`}>
        {out ? t("stock.hint_out") : t("stock.hint")}
      </p>
    </div>
  );
}

/** Etiqueta chica para listas: "Stock: 3", "Agotado" o nada si es ilimitado. */
export function StockBadge({ stock, saleUnit, formatted }: { stock: number | null; saleUnit?: SaleUnitLike; formatted: string }) {
  const { t } = useTranslation();
  if (stock === null) return null;
  if (stock <= 0) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-red-800/60 bg-red-950/40 text-red-300 px-2 py-0.5 text-xs font-semibold">
        {t("stock.out")}
      </span>
    );
  }
  const low = saleUnit === "KG" || saleUnit === "G100" ? stock <= 1 : stock <= 5;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold ${
        low ? "border-amber-800/60 bg-amber-950/30 text-amber-300" : "border-slate-700 bg-slate-800/60 text-slate-300"
      }`}
    >
      📦 {t("stock.badge", { n: formatted })}
    </span>
  );
}
