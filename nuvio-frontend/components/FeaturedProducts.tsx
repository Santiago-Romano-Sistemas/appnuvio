"use client";

import { useRef } from "react";
import { resolveMediaUrl } from "@/lib/media";

type Theme = "dark" | "light" | "warm";

interface FeaturedProduct {
  id: number;
  name: string;
  price?: number | string | null;
  imageUrl?: string | null;
  description?: string | null;
  isOnSale?: boolean;
  labels?: string[];
  [key: string]: any;
}

function moneyArs(value: number | string) {
  const n = typeof value === "string" ? Number(value) : value;
  if (!Number.isFinite(n)) return "";
  return new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 }).format(n);
}

export function FeaturedProducts({
  products,
  theme = "dark",
  onOpenDetail,
  onAdd,
  onRemove,
  getQty,
  currencySymbol = "$",
  imageMode = "auto",
}: {
  products: FeaturedProduct[];
  theme?: Theme;
  onOpenDetail?: (product: FeaturedProduct) => void;
  onAdd?: (product: FeaturedProduct) => void;
  onRemove?: (id: number) => void;
  getQty?: (id: number) => number;
  currencySymbol?: string;
  imageMode?: "auto" | "all" | "none";
}) {
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const drag = useRef({ isDown: false, startX: 0, startScroll: 0, moved: false });

  function onScrollerMouseDown(e: React.MouseEvent<HTMLDivElement>) {
    const el = scrollerRef.current;
    if (!el) return;
    drag.current = {
      isDown: true,
      startX: e.pageX - el.offsetLeft,
      startScroll: el.scrollLeft,
      moved: false,
    };
  }

  function onScrollerMouseMove(e: React.MouseEvent<HTMLDivElement>) {
    const el = scrollerRef.current;
    if (!el || !drag.current.isDown) return;
    const x = e.pageX - el.offsetLeft;
    const dx = x - drag.current.startX;
    if (Math.abs(dx) > 5) drag.current.moved = true;
    el.scrollLeft = drag.current.startScroll - dx;
  }

  function onScrollerMouseEnd() {
    drag.current.isDown = false;
  }

  function onScrollerClickCapture(e: React.MouseEvent<HTMLDivElement>) {
    if (drag.current.moved) {
      e.preventDefault();
      e.stopPropagation();
      drag.current.moved = false;
    }
  }

  if (products.length === 0) return null;

  const card =
    theme === "dark" ? "bg-slate-800/70 border-slate-700/60 hover:bg-slate-800"
    : theme === "light" ? "bg-white border-gray-200 shadow-sm hover:shadow-md"
    : "bg-white border-amber-200 hover:bg-amber-50";

  const nameColor =
    theme === "dark" ? "text-slate-100"
    : theme === "light" ? "text-gray-900"
    : "text-amber-950";

  const priceColor =
    theme === "dark" ? "text-emerald-400"
    : theme === "light" ? "text-emerald-600"
    : "text-amber-700";

  const btnMinus =
    theme === "dark" ? "bg-slate-600 hover:bg-slate-500 text-white"
    : theme === "light" ? "bg-gray-200 hover:bg-gray-300 text-gray-700"
    : "bg-amber-200 hover:bg-amber-300 text-amber-900";

  const wrapper =
    theme === "dark" ? "bg-gradient-to-br from-indigo-950/60 to-slate-900/60 border-indigo-800/40"
    : theme === "light" ? "bg-gradient-to-br from-indigo-50 to-purple-50 border-indigo-200"
    : "bg-gradient-to-br from-amber-100 to-orange-50 border-amber-300";

  const badgeStyle =
    theme === "dark" ? "bg-yellow-500/20 text-yellow-300 border-yellow-500/30"
    : "bg-yellow-100 text-yellow-800 border-yellow-300";

  const placeholderBg =
    theme === "dark" ? "bg-gradient-to-br from-indigo-900/50 via-slate-800 to-slate-900"
    : theme === "light" ? "bg-gradient-to-br from-indigo-50 via-white to-purple-50"
    : "bg-gradient-to-br from-amber-100 via-orange-50 to-amber-50";

  const placeholderText =
    theme === "dark" ? "text-slate-200"
    : theme === "light" ? "text-slate-700"
    : "text-amber-900";

  return (
    <section className={`rounded-2xl border overflow-hidden ${wrapper} mb-5`}>
      {/* Header */}
      <div className="flex items-center justify-between px-4 sm:px-5 py-3.5 border-b border-white/10">
        <div className="flex items-center gap-2">
          <span className="text-lg">⭐</span>
          <h2 className="text-base sm:text-lg font-bold">Productos Destacados</h2>
        </div>
        <span className={`text-xs px-2.5 py-1 rounded-full border font-medium ${badgeStyle}`}>
          {products.length} {products.length === 1 ? "producto" : "productos"}
        </span>
      </div>

      {/* Carousel horizontal */}
      <div
        ref={scrollerRef}
        className="flex gap-3 px-4 sm:px-5 py-4 overflow-x-auto cursor-grab active:cursor-grabbing select-none"
        style={{ scrollbarWidth: "none", msOverflowStyle: "none", WebkitOverflowScrolling: "touch" }}
        onMouseDown={onScrollerMouseDown}
        onMouseMove={onScrollerMouseMove}
        onMouseUp={onScrollerMouseEnd}
        onMouseLeave={onScrollerMouseEnd}
        onClickCapture={onScrollerClickCapture}
      >
        {products.map((product) => {
          const imgSrc = resolveMediaUrl(product.imageUrl);
          const hasImageSlot = imageMode !== "none";
          const qty = getQty?.(product.id) ?? 0;
          const price = product.price != null ? `${currencySymbol} ${moneyArs(product.price)}` : null;

          return (
            <div
              key={product.id}
              className={`rounded-xl border overflow-hidden shrink-0 flex flex-col transition-all duration-150 cursor-pointer ${card}`}
              style={{ width: "clamp(140px, 42vw, 180px)" }}
              onClick={() => onOpenDetail?.(product)}
            >
              {/* Imagen o fallback premium con descripción */}
              {hasImageSlot && (
                <div className="relative w-full aspect-square overflow-hidden">
                  {imgSrc ? (
                    <img
                      src={imgSrc}
                      alt={product.name}
                      loading="lazy"
                      className="absolute inset-0 w-full h-full object-cover"
                    />
                  ) : (
                    <div className={`absolute inset-0 flex items-center justify-center p-2.5 text-center ${placeholderBg}`}>
                      {product.description ? (
                        <p className={`text-[11px] sm:text-xs leading-snug font-medium line-clamp-5 ${placeholderText}`}>
                          {product.description}
                        </p>
                      ) : (
                        <span className="text-5xl opacity-60">🍽️</span>
                      )}
                    </div>
                  )}
                  {product.isOnSale && (
                    <span className="absolute top-2 left-2 rounded-full px-2 py-0.5 text-xs font-bold bg-red-500 text-white shadow-md">
                      🔥 Oferta
                    </span>
                  )}
                </div>
              )}
              {!hasImageSlot && product.isOnSale && (
                <span className="inline-flex items-center self-start rounded-full px-2 py-0.5 text-xs font-bold bg-red-500 text-white mt-2 ml-2">
                  🔥 Oferta
                </span>
              )}

              {/* Info */}
              <div className="p-2.5 flex flex-col gap-2 flex-1">
                <p className={`text-xs sm:text-sm font-semibold leading-tight line-clamp-2 ${nameColor}`}>
                  {product.name}
                </p>

                {price && (
                  <p className={`text-sm sm:text-base font-extrabold ${priceColor}`}>{price}</p>
                )}

                {/* Carrito */}
                <div className="mt-auto" onClick={(e) => e.stopPropagation()}>
                  {qty === 0 ? (
                    <button
                      onClick={() => onAdd?.(product)}
                      className="w-full flex items-center justify-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold py-1.5 transition-all active:scale-95"
                    >
                      <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
                      </svg>
                      Agregar
                    </button>
                  ) : (
                    <div className="flex items-center justify-between gap-1.5">
                      <button
                        onClick={() => onRemove?.(product.id)}
                        className={`h-7 w-7 rounded-full flex items-center justify-center text-sm font-bold transition-colors ${btnMinus}`}
                      >
                        −
                      </button>
                      <span className="text-sm font-bold">{qty}</span>
                      <button
                        onClick={() => onAdd?.(product)}
                        className="h-7 w-7 rounded-full flex items-center justify-center text-sm font-bold bg-emerald-600 hover:bg-emerald-500 text-white transition-colors"
                      >
                        +
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
