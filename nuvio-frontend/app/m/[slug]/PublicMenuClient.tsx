"use client";

import { useMemo, useState, useEffect, useRef } from "react";
import type { MenuBusiness, MenuCategory, MenuProduct, Money } from "./types";
import { resolveMediaUrl } from "@/lib/media";
import { FeaturedProducts } from "@/components/FeaturedProducts";
import ReviewsSection from "./ReviewsSection";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:3001";

/** Extrae el símbolo de una etiqueta como "PESOS ARGENTINOS ($)" → "$" */
function symbolFromCurrencyLabel(label: string | null | undefined): string {
  if (!label) return "$";
  return label.match(/\(([^)]+)\)/)?.[1] ?? "$";
}

function formatMoney(value: Money, symbol: string = "$") {
  const n = typeof value === "string" ? Number(value) : value;
  if (!Number.isFinite(n)) return "";
  const formatted = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 }).format(n);
  return `${symbol} ${formatted}`;
}

function buildWaLink(waBase: string, text: string) {
  try {
    const url = new URL(waBase);
    url.searchParams.set("text", text);
    return url.toString();
  } catch {
    const sep = waBase.includes("?") ? "&" : "?";
    return `${waBase}${sep}text=${encodeURIComponent(text)}`;
  }
}

function trackProductClick(businessId: number, productId?: number) {
  if (!businessId) return;

  fetch(`${API_BASE}/api/analytics/product-click`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ businessId, productId }),
  }).catch((err) => console.error("Error tracking click:", err));
}

type Theme = "dark" | "light" | "warm";

function ProductRow({
  p,
  waBase,
  businessName,
  businessId,
  categoryName,
  theme,
  useSecondary,
  secondaryColor,
  secondaryTextColor,
  currencySymbol = "$",
}: {
  p: MenuProduct;
  waBase: string | null;
  businessName: string;
  businessId: number;
  categoryName?: string;
  theme: Theme;
  useSecondary?: boolean;
  secondaryColor?: string;
  secondaryTextColor?: string;
  currencySymbol?: string;
}) {
  const priceLabel = p.price != null ? formatMoney(p.price, currencySymbol) : null;
  const imgSrc = useMemo(() => resolveMediaUrl(p.imageUrl), [p.imageUrl]);

  const waText = useMemo(() => {
    const parts = [
      `Hola! Quiero pedir en ${businessName}:`,
      `• ${p.name}${priceLabel ? ` (${priceLabel})` : ""}`,
    ];
    if (categoryName) parts.push(`Categoría: ${categoryName}`);
    if (typeof window !== "undefined") parts.push(`Menú: ${window.location.href}`);
    return parts.join("\n");
  }, [businessName, p.name, priceLabel, categoryName]);

  const waHref = waBase ? buildWaLink(waBase, waText) : null;

  const handleWhatsAppClick = () => {
    if (!waHref) return;
    trackProductClick(businessId, p.id);
    window.open(waHref, "_blank", "noopener,noreferrer");
  };

  return (
    <li className="px-4 py-4">
      <div className="flex items-start gap-3">
        {imgSrc ? (
          <img
            src={imgSrc}
            alt={p.name}
            loading="lazy"
            decoding="async"
            className={`h-16 w-16 rounded-lg object-cover border shrink-0 ${
              theme === "dark"
                ? "border-slate-800"
                : theme === "light"
                ? "border-gray-300"
                : "border-amber-700"
            }`}
          />
        ) : (
          <div
            className={`h-16 w-16 rounded-lg border shrink-0 ${
              theme === "dark"
                ? "border-slate-800 bg-slate-900/40"
                : theme === "light"
                ? "border-gray-300 bg-gray-100"
                : "border-amber-700 bg-amber-100"
            }`}
          />
        )}

        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <div className="font-medium truncate">{p.name}</div>
                {p.isOnSale && (
                  <span className="inline-flex items-center rounded-md px-1.5 py-0.5 text-[11px] font-semibold bg-red-500/20 border border-red-500/40 text-red-400 shrink-0">
                    🔥 Oferta
                  </span>
                )}
              </div>
              {p.description ? <div className="mt-1 text-sm opacity-70">{p.description}</div> : null}
              {(p.deliveryModes?.length ?? 0) > 0 && (
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {p.deliveryModes!.map((mode) => (
                    <span
                      key={mode}
                      className={`inline-flex items-center rounded-md px-1.5 py-0.5 text-[11px] border ${
                        theme === "dark"
                          ? "border-slate-700 bg-slate-900/60 text-slate-400"
                          : theme === "light"
                          ? "border-gray-300 bg-gray-100 text-gray-500"
                          : "border-amber-700/40 bg-amber-50 text-amber-700"
                      }`}
                    >
                      {mode === "DELIVERY" ? "🚗 Envío" : mode === "PICKUP" ? "🏃 Retiro" : "🍽️ Local"}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {priceLabel ? (
              <div
                className={`shrink-0 rounded-lg border px-2 py-1 text-sm ${
                  theme === "dark"
                    ? "border-slate-700 bg-slate-950/50 text-slate-200"
                    : theme === "light"
                    ? "border-gray-300 bg-white text-gray-800"
                    : "border-amber-700 bg-amber-50 text-amber-900"
                }`}
              >
                {priceLabel}
              </div>
            ) : null}
          </div>

          {waHref ? (
            <div className="mt-3">
              {useSecondary ? (
                <button
                  onClick={handleWhatsAppClick}
                  className="inline-flex items-center justify-center rounded-xl px-3 py-2 text-xs font-medium transition-colors duration-200 hover:opacity-95"
                  style={{ backgroundColor: secondaryColor, color: secondaryTextColor, borderColor: secondaryColor }}
                >
                  Pedir este producto
                </button>
              ) : (
                <button
                  onClick={handleWhatsAppClick}
                  className="inline-flex items-center justify-center rounded-xl bg-emerald-600 hover:bg-emerald-500 px-3 py-2 text-xs font-medium text-white transition-colors duration-200 hover:opacity-95"
                >
                  Pedir este producto
                </button>
              )}
            </div>
          ) : null}
        </div>
      </div>
    </li>
  );
}

export default function PublicMenuClient({
  slug,
  business,
  waBase,
  categories,
  ungroupedProducts,
}: {
  slug: string;
  business: MenuBusiness & { [key: string]: any };
  waBase: string | null;
  categories: MenuCategory[];
  ungroupedProducts: MenuProduct[];
}) {
  const tracked = useRef(false);

  useEffect(() => {
    if (tracked.current || !slug) return;
    tracked.current = true;

    fetch(`${API_BASE}/api/analytics/menu-view/${slug}`, {
      method: "POST",
    }).catch((err) => console.error("Error tracking view:", err));
  }, [slug]);

  const [open, setOpen] = useState<Record<number, boolean>>(() => {
    const initial: Record<number, boolean> = {};
    categories.forEach((c, idx) => (initial[c.id] = idx === 0));
    if (ungroupedProducts.length) initial[-1] = true;
    return initial;
  });

  const [searchQuery, setSearchQuery] = useState("");
  
  const defaultTheme = useMemo(() => {
    const config = (business as any).menuConfig;
    if (config && typeof config === "object" && config.theme) {
      return config.theme as Theme;
    }
    return "dark";
  }, [business]);

  const [theme, setTheme] = useState<Theme>(defaultTheme);
  const [customBg, setCustomBg] = useState(false);
  const [customAll, setCustomAll] = useState(false);

  const allOpen = useMemo(() => {
    const catAll = categories.length ? categories.every((c) => open[c.id] === true) : true;
    const otherAll = ungroupedProducts.length ? open[-1] === true : true;
    return catAll && otherAll;
  }, [categories, open, ungroupedProducts.length]);

  const waTop = useMemo(() => {
    if (!waBase) return null;
    const text = `Hola! Quiero hacer un pedido en ${business.name}.\nMenú: ${
      typeof window !== "undefined" ? window.location.href : ""
    }`;
    return buildWaLink(waBase, text);
  }, [waBase, business.name]);

  const handleTopWhatsAppClick = () => {
    if (!waTop) return;
    trackProductClick(business.id);
    window.open(waTop, "_blank", "noopener,noreferrer");
  };

  const filteredCategories = useMemo(() => {
    if (!searchQuery.trim()) return categories;

    const query = searchQuery.toLowerCase();

    return categories
      .map((cat) => {
        const filteredSections = cat.sections
          ?.map((section) => ({
            ...section,
            products: section.products.filter((p) => p.name.toLowerCase().includes(query)),
          }))
          .filter((s) => s.products.length > 0);

        const filteredProducts = cat.products.filter((p) => p.name.toLowerCase().includes(query));

        return {
          ...cat,
          sections: filteredSections,
          products: filteredProducts,
        };
      })
      .filter((c) => (c.sections && c.sections.length > 0) || c.products.length > 0);
  }, [categories, searchQuery]);

  const filteredUngrouped = useMemo(() => {
    if (!searchQuery.trim()) return ungroupedProducts;
    const query = searchQuery.toLowerCase();
    return ungroupedProducts.filter((p) => p.name.toLowerCase().includes(query));
  }, [ungroupedProducts, searchQuery]);

  function toggleCat(id: number) {
    setOpen((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  function setAll(nextOpen: boolean) {
    const m: Record<number, boolean> = {};
    categories.forEach((c) => (m[c.id] = nextOpen));
    if (ungroupedProducts.length) m[-1] = nextOpen;
    setOpen(m);
  }

  const businessInfo = useMemo(() => {
    const info = business as any;
    return {
      description: info.description || null,
      logo: info.logo || null,
      instagram: info.instagram || null,
      facebook: info.facebook || null,
      website: info.website || null,
      telegram: info.telegram || null,
      twitterX: info.twitterX || null,
      contactEmail: info.contactEmail || null,
      hours: info.hours || null,
      cbu: info.cbu || null,
      alias: info.alias || null,
      mapEmbed: info.mapEmbed || null,
      primaryColor: info.menuConfig?.primaryColor || info.primaryColor || null,
      cardColor: info.menuConfig?.cardColor || null,
      secondaryColor: info.menuConfig?.secondaryColor || null,
      currencySymbol: symbolFromCurrencyLabel(info.menuConfig?.currency),
      reviewsEnabled: info.menuConfig?.reviewsEnabled !== false,
    };
  }, [business]);

  // ✨ NUEVO: Filtrar productos destacados de TODAS las fuentes
  const featuredProducts = useMemo(() => {
    const allProducts: MenuProduct[] = [];
    
    // Productos de categorías con secciones
    categories.forEach((cat) => {
      cat.sections?.forEach((section) => {
        section.products.forEach((p) => {
          if ((p as any).isFeatured && (p as any).isAvailable !== false) {
            allProducts.push(p);
          }
        });
      });
      
      // Productos sin sección
      cat.products.forEach((p) => {
        if ((p as any).isFeatured && (p as any).isAvailable !== false) {
          allProducts.push(p);
        }
      });
    });
    
    // Productos sin categoría
    ungroupedProducts.forEach((p) => {
      if ((p as any).isFeatured && (p as any).isAvailable !== false) {
        allProducts.push(p);
      }
    });
    
    return allProducts;
  }, [categories, ungroupedProducts]);

  function getContrastColor(hex?: string) {
    if (!hex) return "#ffffff";
    const h = hex.replace("#", "");
    const bigint = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h, 16);
    const r = (bigint >> 16) & 255;
    const g = (bigint >> 8) & 255;
    const b = bigint & 255;
    const yiq = (r * 299 + g * 587 + b * 114) / 1000;
    return yiq >= 128 ? "#000000" : "#ffffff";
  }

  const themeClasses = {
    dark: {
      bg: "bg-slate-950",
      text: "text-slate-100",
      card: "bg-slate-900/40 border-slate-800",
      button: "bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800",
      input: "bg-slate-800 border-slate-700 text-white",
      divider: "divide-slate-800",
      sectionHeader: "bg-slate-800/50 border-slate-700",
      footer: "border-slate-800",
    },
    light: {
      bg: "bg-gray-50",
      text: "text-gray-900",
      card: "bg-white border-gray-200",
      button: "bg-white border-gray-300 text-gray-700 hover:bg-gray-50",
      input: "bg-white border-gray-300 text-gray-900",
      divider: "divide-gray-200",
      sectionHeader: "bg-gray-100 border-gray-300",
      footer: "border-gray-200",
    },
    warm: {
      bg: "bg-amber-50",
      text: "text-amber-950",
      card: "bg-white border-amber-200",
      button: "bg-amber-100 border-amber-300 text-amber-900 hover:bg-amber-200",
      input: "bg-white border-amber-300 text-amber-900",
      divider: "divide-amber-200",
      sectionHeader: "bg-amber-100 border-amber-300",
      footer: "border-amber-200",
    },
  };

  const primaryColor = businessInfo.primaryColor || "#16a34a";
  const primaryTextColor = getContrastColor(primaryColor);
  const cardColor = businessInfo.cardColor || "#0f172a";
  const cardTextColor = getContrastColor(cardColor);
  const secondaryColor = businessInfo.secondaryColor || "#10b981";
  const secondaryTextColor = getContrastColor(secondaryColor);

  const [customCard, setCustomCard] = useState(false);
  const [customSecondary, setCustomSecondary] = useState(false);

  const t = themeClasses[theme];

  const menuConfigVersion = useMemo(() => {
    try {
      return JSON.stringify((business as any).menuConfig || {});
    } catch {
      return "";
    }
  }, [business]);

  useEffect(() => {
    setCustomBg(customAll);
    setCustomCard(customAll);
    setCustomSecondary(customAll);
  }, [customAll]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const key = `nuvio_menu_toggles_${business.id}`;
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed?.menuConfigVersion === menuConfigVersion) {
        if (typeof parsed.customAll === "boolean") setCustomAll(parsed.customAll);
        if (parsed.theme) setTheme(parsed.theme as Theme);
      }
    } catch (e) {
      /* ignore */
    }
  }, [business.id, menuConfigVersion]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const key = `nuvio_menu_toggles_${business.id}`;
    try {
      localStorage.setItem(
        key,
        JSON.stringify({ menuConfigVersion, customAll, theme, updatedAt: Date.now() })
      );
    } catch (e) {
      /* ignore */
    }
  }, [business.id, menuConfigVersion, customAll, theme]);

  return (
    <div
      className={`min-h-screen ${t.bg} ${t.text}`}
      style={
        customBg
          ? { backgroundColor: primaryColor, color: primaryTextColor }
          : undefined
      }
    >
      <div className="mx-auto max-w-3xl px-4 py-10">
        <header className="space-y-3">
          {businessInfo.logo && (
            <div className="flex justify-center mb-4">
              <img
                src={businessInfo.logo}
                alt={business.name}
                className="h-20 w-auto object-contain"
              />
            </div>
          )}

          <div className="space-y-1">
            <h1 className="text-3xl font-semibold tracking-tight">{business.name}</h1>
            
            {businessInfo.description && (
              <p className="text-sm opacity-70 mt-2">{businessInfo.description}</p>
            )}
            
            {business.address ? (
              <p className="text-sm opacity-70">{business.address}</p>
            ) : (
              <p className="text-sm opacity-50">Menú digital</p>
            )}

            {(businessInfo.instagram || businessInfo.facebook || businessInfo.website ||
              businessInfo.telegram || businessInfo.twitterX || businessInfo.contactEmail) && (
              <div className="flex flex-wrap gap-2 mt-3">
                {businessInfo.instagram && (
                  <a
                    href={businessInfo.instagram.startsWith("http") ? businessInfo.instagram : `https://instagram.com/${businessInfo.instagram.replace("@", "")}`}
                    target="_blank" rel="noreferrer"
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium bg-white/10 hover:bg-white/20 transition-colors"
                  >
                    <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z"/>
                    </svg>
                    Instagram
                  </a>
                )}
                {businessInfo.facebook && (
                  <a
                    href={businessInfo.facebook.startsWith("http") ? businessInfo.facebook : `https://facebook.com/${businessInfo.facebook}`}
                    target="_blank" rel="noreferrer"
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium bg-white/10 hover:bg-white/20 transition-colors"
                  >
                    <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
                    </svg>
                    Facebook
                  </a>
                )}
                {businessInfo.twitterX && (
                  <a
                    href={businessInfo.twitterX.startsWith("http") ? businessInfo.twitterX : `https://x.com/${businessInfo.twitterX.replace("@", "")}`}
                    target="_blank" rel="noreferrer"
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium bg-white/10 hover:bg-white/20 transition-colors"
                  >
                    <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                    </svg>
                    Twitter / X
                  </a>
                )}
                {businessInfo.telegram && (
                  <a
                    href={businessInfo.telegram.startsWith("http") ? businessInfo.telegram : `https://t.me/${businessInfo.telegram.replace("@", "")}`}
                    target="_blank" rel="noreferrer"
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium bg-white/10 hover:bg-white/20 transition-colors"
                  >
                    <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z"/>
                    </svg>
                    Telegram
                  </a>
                )}
                {businessInfo.contactEmail && (
                  <a
                    href={`mailto:${businessInfo.contactEmail}`}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium bg-white/10 hover:bg-white/20 transition-colors"
                  >
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"/>
                    </svg>
                    Email
                  </a>
                )}
                {businessInfo.website && (
                  <a
                    href={businessInfo.website!.startsWith("http") ? businessInfo.website! : `https://${businessInfo.website}`}
                    target="_blank" rel="noreferrer"
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium bg-white/10 hover:bg-white/20 transition-colors"
                  >
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9"/>
                    </svg>
                    Sitio web
                  </a>
                )}
              </div>
            )}
          </div>

          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2 pt-2">
              {waTop ? (
                <button
                  onClick={handleTopWhatsAppClick}
                  className={customSecondary ? "inline-flex items-center justify-center rounded-xl px-4 py-2 text-sm font-medium transition-colors duration-200" : "inline-flex items-center justify-center rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2 text-sm font-medium text-white transition-colors duration-200"}
                  style={customSecondary ? { backgroundColor: secondaryColor, color: secondaryTextColor, borderColor: secondaryColor } : undefined}
                >
                  Pedir por WhatsApp
                </button>
              ) : null}

              <button
                onClick={() => setAll(!allOpen)}
                className={`inline-flex items-center justify-center rounded-xl border px-4 py-2 text-sm ${t.button} transition-colors duration-200`}
              >
                {allOpen ? "Contraer todo" : "Expandir todo"}
              </button>

              <div className="flex gap-2">
                <button
                  onClick={() => {
                    setTheme("dark");
                    setCustomBg(false);
                    setCustomCard(false);
                    setCustomSecondary(false);
                  }}
                  className={`px-4 py-2.5 rounded-lg border font-medium transition-colors duration-200 ${
                    theme === "dark" ? "bg-slate-700 border-slate-600" : t.button
                  }`}
                  title="Modo oscuro"
                >
                  <span className="inline-flex items-center gap-2">
                    <span className="text-lg">🌙</span>
                    <span className="text-base">Modo oscuro</span>
                  </span>
                </button>
                <button
                  onClick={() => {
                    setTheme("light");
                    setCustomBg(false);
                    setCustomCard(false);
                    setCustomSecondary(false);
                  }}
                  className={`px-4 py-2.5 rounded-lg border font-medium transition-colors duration-200 ${
                    theme === "light" ? "bg-gray-200 border-gray-400" : t.button
                  }`}
                  title="Modo claro"
                >
                  <span className="inline-flex items-center gap-2">
                    <span className="text-lg">☀️</span>
                    <span className="text-base">Modo claro</span>
                  </span>
                </button>
                <button
                  onClick={() => setCustomAll((s) => !s)}
                  className={`px-4 py-2.5 rounded-lg border font-medium transition-colors duration-200 ${
                    customAll ? "ring-2 ring-offset-1" : t.button
                  }`}
                  title="Personalizado"
                >
                  <span className="inline-flex items-center gap-2">
                    <span className="text-lg">🎨</span>
                    <span className="text-base">Personalizado</span>
                  </span>
                </button>
              </div>
            </div>

            <div>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar productos..."
                className={`w-full rounded-xl border px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-indigo-500 ${t.input}`}
              />
            </div>

            {(filteredCategories.length > 0 || filteredUngrouped.length > 0) && (
              <div className="relative">
                <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none" style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}>
                  {filteredCategories.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        document.getElementById(`cat-${c.id}`)?.scrollIntoView({
                          behavior: "smooth",
                          block: "start",
                        });
                      }}
                      className={`shrink-0 border px-4 py-1.5 text-sm font-medium rounded-full whitespace-nowrap transition-colors duration-200 ${t.button}`}
                    >
                      {c.name}
                    </button>
                  ))}

                  {filteredUngrouped.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        document.getElementById("cat-ungrouped")?.scrollIntoView({
                          behavior: "smooth",
                          block: "start",
                        });
                      }}
                      className={`shrink-0 border px-4 py-1.5 text-sm font-medium rounded-full whitespace-nowrap transition-colors duration-200 ${t.button}`}
                    >
                      Otros
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </header>

        {searchQuery &&
          filteredCategories.length === 0 &&
          filteredUngrouped.length === 0 && (
            <div className={`mt-6 rounded-2xl border p-8 text-center ${t.card}`}>
              <p className="text-sm opacity-70">
                No se encontraron productos con "{searchQuery}"
              </p>
            </div>
          )}

        <div className="mt-6 space-y-6">
          {/* ✨ PRODUCTOS DESTACADOS */}
          <FeaturedProducts products={featuredProducts} theme={theme} />

          {filteredUngrouped.length > 0 && (
            <section id="cat-ungrouped" className={`rounded-2xl border overflow-hidden ${t.card}`} style={
              customCard
                ? { backgroundColor: cardColor, color: cardTextColor, borderColor: cardColor, transition: "background-color 200ms, color 200ms, border-color 200ms" }
                : undefined
            }>
              <button
                onClick={() => toggleCat(-1)}
                className={`w-full flex items-center justify-between border-b px-4 py-3 ${t.button}`}
              >
                <h2 className="text-lg font-medium">Otros</h2>
                <span className="text-xs opacity-70">{open[-1] === false ? "Mostrar" : "Ocultar"}</span>
              </button>

              {open[-1] !== false && (
                <ul className={`divide-y ${t.divider}`}>
                  {filteredUngrouped.map((p) => (
                    <ProductRow
                      key={p.id}
                      p={p}
                      waBase={waBase}
                      businessName={business.name}
                      businessId={business.id}
                      theme={theme}
                      useSecondary={customSecondary}
                      secondaryColor={secondaryColor}
                      secondaryTextColor={secondaryTextColor}
                      currencySymbol={businessInfo.currencySymbol}
                    />
                  ))}
                </ul>
              )}
            </section>
          )}

          {filteredCategories.map((cat) => {
            const isOpen = open[cat.id] === true;
            const catImgSrc = resolveMediaUrl(cat.imageUrl);

            const sectionsProductCount =
              cat.sections?.reduce((sum, s) => sum + (s.products?.length || 0), 0) || 0;
            const directProductCount = cat.products?.length || 0;
            const totalProducts = sectionsProductCount + directProductCount;

            return (
              <section key={cat.id} id={`cat-${cat.id}`} className={`rounded-2xl border overflow-hidden ${t.card}`} style={
                customCard
                  ? { backgroundColor: cardColor, color: cardTextColor, borderColor: cardColor, transition: "background-color 200ms, color 200ms, border-color 200ms" }
                  : undefined
              }>
                <button
                  onClick={() => toggleCat(cat.id)}
                  className={`w-full flex items-center justify-between border-b px-4 py-3 ${t.button}`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {catImgSrc ? (
                      <img
                        src={catImgSrc}
                        alt={cat.name}
                        className={`h-9 w-9 rounded-lg object-cover border ${
                          theme === "dark"
                            ? "border-slate-800"
                            : theme === "light"
                            ? "border-gray-300"
                            : "border-amber-700"
                        }`}
                      />
                    ) : (
                      <div
                        className={`h-9 w-9 rounded-lg border ${
                          theme === "dark"
                            ? "border-slate-800 bg-slate-900/40"
                            : theme === "light"
                            ? "border-gray-300 bg-gray-100"
                            : "border-amber-700 bg-amber-100"
                        }`}
                      />
                    )}
                    <h2 className="text-lg font-medium truncate">{cat.name}</h2>
                  </div>

                  <span className="text-xs opacity-70">
                    {isOpen ? "Ocultar" : "Mostrar"} · {totalProducts}
                  </span>
                </button>

                {isOpen && (
                  <div>
                    {cat.sections && cat.sections.length > 0 && (
                      <div>
                        {cat.sections.map((section) => (
                          <div key={section.id}>
                            <div className={`px-4 py-3 border-b ${t.sectionHeader}`}>
                              <h3 className="text-sm font-bold uppercase tracking-wider">
                                {section.name}
                              </h3>
                            </div>

                            {section.products && section.products.length > 0 && (
                              <ul className={`divide-y ${t.divider}`}>
                                {section.products.map((p) => (
                                  <ProductRow
                                    key={p.id}
                                    p={p}
                                    waBase={waBase}
                                    businessName={business.name}
                                    businessId={business.id}
                                    categoryName={cat.name}
                                    theme={theme}
                                    useSecondary={customSecondary}
                                    secondaryColor={secondaryColor}
                                    secondaryTextColor={secondaryTextColor}
                                  />
                                ))}
                              </ul>
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                    {cat.products && cat.products.length > 0 && (
                      <>
                        {cat.sections && cat.sections.length > 0 && (
                          <div className={`px-4 py-3 border-b border-t ${t.sectionHeader}`}>
                            <h3 className="text-sm font-bold uppercase tracking-wider">Sin sección</h3>
                          </div>
                        )}
                        <ul className={`divide-y ${t.divider}`}>
                          {cat.products.map((p) => (
                            <ProductRow
                              key={p.id}
                              p={p}
                              waBase={waBase}
                              businessName={business.name}
                              businessId={business.id}
                              categoryName={cat.name}
                              theme={theme}
                              useSecondary={customSecondary}
                              secondaryColor={secondaryColor}
                              secondaryTextColor={secondaryTextColor}
                            />
                          ))}
                        </ul>
                      </>
                    )}
                  </div>
                )}
              </section>
            );
          })}
        </div>

        {waTop && (
          <button
            onClick={handleTopWhatsAppClick}
            className={customSecondary ? "fixed bottom-5 right-5 rounded-full px-4 py-3 text-sm font-medium shadow-lg" : "fixed bottom-5 right-5 rounded-full bg-emerald-600 hover:bg-emerald-500 px-4 py-3 text-sm font-medium text-white shadow-lg"}
            style={customSecondary ? { backgroundColor: secondaryColor, color: secondaryTextColor, borderColor: secondaryColor } : undefined}
          >
            WhatsApp
          </button>
        )}

        <footer className={`mt-10 border-t pt-6 text-sm opacity-80 ${t.footer}`}>
          {businessInfo.hours && (
            <div className="mb-6 text-base">
              <div className="font-medium mb-3 text-lg">Horarios de atención:</div>
              <div className="grid grid-cols-2 gap-x-6 gap-y-2 text-base opacity-85">
                {[
                  { key: "monday",    label: "Lunes" },
                  { key: "tuesday",   label: "Martes" },
                  { key: "wednesday", label: "Miércoles" },
                  { key: "thursday",  label: "Jueves" },
                  { key: "friday",    label: "Viernes" },
                  { key: "saturday",  label: "Sábado" },
                  { key: "sunday",    label: "Domingo" },
                ].map(({ key, label }) => {
                  const hours = (businessInfo.hours as any)[key];

                  let hoursLabel: string;
                  if (typeof hours === "string") {
                    hoursLabel = hours || "Cerrado";
                  } else if (hours && typeof hours === "object" && "open" in hours) {
                    // Nuevo formato: { open: boolean, ranges: [{from, to}] }
                    if (!(hours as any).open) {
                      hoursLabel = "Cerrado";
                    } else {
                      const ranges = (hours as any).ranges as Array<{ from: string; to: string }>;
                      hoursLabel =
                        ranges?.length
                          ? ranges.map((r) => `${r.from} - ${r.to}`).join(" / ")
                          : "Abierto";
                    }
                  } else if (Array.isArray(hours)) {
                    hoursLabel = hours.length ? hours.join(" - ") : "Cerrado";
                  } else {
                    hoursLabel = "Cerrado";
                  }

                  return (
                    <div key={key}>
                      <div className="font-medium">{label}</div>
                      <div className="opacity-80">{hoursLabel}</div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {(() => {
            if (!businessInfo.mapEmbed) return null;
            const srcMatch = businessInfo.mapEmbed.match(
              /src="(https:\/\/www\.google\.com\/maps\/embed[^"]+)"/
            );
            if (!srcMatch) return null;
            return (
              <div className="mb-6">
                <div className="font-medium mb-3 text-lg">Ubicación:</div>
                <div className="rounded-xl overflow-hidden border border-white/10">
                  <iframe
                    src={srcMatch[1]}
                    width="100%"
                    height="260"
                    style={{ border: 0 }}
                    allowFullScreen
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                  />
                </div>
              </div>
            );
          })()}

          {(businessInfo.cbu || businessInfo.alias) && (
            <div className="mb-6">
              <div className="font-medium mb-3 text-lg">Datos para transferencia:</div>
              <div className="space-y-2 text-base opacity-85">
                {businessInfo.cbu && (
                  <div className="flex flex-col gap-0.5">
                    <span className="text-xs opacity-60 uppercase tracking-wide">CBU</span>
                    <span className="font-mono text-base tracking-wider">{businessInfo.cbu}</span>
                  </div>
                )}
                {businessInfo.alias && (
                  <div className="flex flex-col gap-0.5">
                    <span className="text-xs opacity-60 uppercase tracking-wide">Alias</span>
                    <span className="font-mono text-base">{businessInfo.alias}</span>
                  </div>
                )}
              </div>
            </div>
          )}

          {businessInfo.reviewsEnabled && (
            <ReviewsSection
              slug={slug}
              theme={theme}
              primaryColor={businessInfo.primaryColor}
              cardColor={businessInfo.cardColor}
            />
          )}

          <p className="mt-6 text-xs text-center opacity-40">
            Hecho con{" "}
            <a
              href="https://nuviostudio.com/"
              target="_blank"
              rel="noreferrer"
              className="underline hover:opacity-70"
            >
              Nuvio
            </a>
            {" "}· <span className="font-mono">/m/{slug}</span>
          </p>
        </footer>
      </div>
    </div>
  );
}