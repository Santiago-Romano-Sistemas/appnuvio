"use client";

import { useMemo, useState, useEffect, useRef } from "react";
import type { MenuBusiness, MenuCategory, MenuProduct, MenuPromotion, MenuVariantGroup, Money } from "./types";
import { resolveMediaUrl } from "@/lib/media";
import { FeaturedProducts } from "@/components/FeaturedProducts";
import GoogleReviewsSection from "./GoogleReviewsSection";
import ProductGallery from "@/components/ui/ProductGallery";
import MusicaDeFondo from "./MusicaDeFondo";
import CintaAnuncios, { type TamanoCinta, type AnuncioEntrada, type MomentoPopup } from "./CintaAnuncios";
import { spotifyEmbedUrl } from "@/lib/spotify";
import { useTranslation } from "@/context/LanguageContext";
import { findPromoForProduct, computeCartDiscount, promoBadgeLabel } from "./promos";
import { parseStock, formatStock, isLowStock } from "@/lib/stock";
import { notify } from "@/lib/notify";
import { activeFields, normalizeCheckoutForm, fieldLabel, fieldInputProps, type CheckoutField } from "@/lib/checkoutForm";

// ── Mesero Virtual ─────────────────────────────────────────────────────────────
type WaiterMessage = { role: "user" | "assistant"; content: string };

// Límites del historial para evitar bloat de sessionStorage + costo de Gemini.
// El backend corta a últimos 20 igual; acá limitamos lo que guardamos/enviamos.
const MAX_STORED_MESSAGES = 40;
const MAX_SENT_HISTORY = 20;
const MAX_MESSAGE_LENGTH = 2000;

function VirtualWaiter({ slug, businessName, theme }: { slug: string; businessName: string; theme: "dark" | "light" | "warm" }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [showHint, setShowHint] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => setShowHint(false), 15000);
    return () => clearTimeout(timer);
  }, []);
  const [messages, setMessages] = useState<WaiterMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const storageKey = `nuvio_waiter_${slug}`;
  const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:3001";

  const welcomeMsg: WaiterMessage = {
    role: "assistant",
    content: t("menu.waiter_welcome", { name: businessName }),
  };

  // Aviso fijo al pie del chat: es un asistente automático y puede equivocarse.
  // Va siempre a la vista y no como un mensaje más, que se perdería al scrollear.
  const avisoIa = t("menu.waiter_ai_disclaimer");

  // Cargar historial de sesión
  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(storageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setMessages(parsed);
          return;
        }
      }
    } catch {}
    setMessages([welcomeMsg]);
  }, [slug]);

  // Guardar en sesión (cap a últimos N para no bloatear storage)
  useEffect(() => {
    if (messages.length > 0) {
      const toStore = messages.length > MAX_STORED_MESSAGES
        ? messages.slice(-MAX_STORED_MESSAGES)
        : messages;
      try { sessionStorage.setItem(storageKey, JSON.stringify(toStore)); } catch {}
    }
  }, [messages]);

  useEffect(() => {
    if (open) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [open, messages, loading]);

  async function send() {
    const text = input.trim();
    if (!text || loading) return;
    if (text.length > MAX_MESSAGE_LENGTH) return;
    setInput("");

    const userMsg: WaiterMessage = { role: "user", content: text };
    const next = [...messages, userMsg];
    setMessages(next);
    setLoading(true);

    try {
      // Mandamos sólo los últimos N mensajes: el backend los capea igual,
      // pero así evitamos bandwidth inútil cuando la sesión es larga.
      const history = next.slice(0, -1)
        .slice(-MAX_SENT_HISTORY)
        .map(m => ({ role: m.role, content: m.content }));
      const res = await fetch(`${API_BASE}/api/ai/menu-chat/${slug}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text, history }),
      });
      const data = await res.json();
      setMessages(prev => [...prev, { role: "assistant", content: data.message || t("menu.waiter_no_response") }]);
    } catch {
      setMessages(prev => [...prev, { role: "assistant", content: t("menu.waiter_error") }]);
    } finally {
      setLoading(false);
    }
  }

  // Colores según tema
  const isDark = theme === "dark";
  const isWarm = theme === "warm";
  const panelBg  = isDark ? "bg-slate-900 border-slate-700"  : isWarm ? "bg-amber-50 border-amber-200"  : "bg-white border-gray-200";
  const headerBg = isDark ? "bg-slate-800"                   : isWarm ? "bg-amber-100"                   : "bg-indigo-600";
  const headerTx = isDark ? "text-slate-100"                 : isWarm ? "text-amber-900"                  : "text-white";
  const msgsBg   = isDark ? "bg-slate-950/50"                : isWarm ? "bg-amber-50/80"                  : "bg-gray-50";
  const inputBg  = isDark ? "bg-slate-800 border-slate-600 text-slate-100 placeholder:text-slate-500" : isWarm ? "bg-white border-amber-300 text-amber-900 placeholder:text-amber-400" : "bg-white border-gray-300 text-gray-900 placeholder:text-gray-400";
  const userBubble = "bg-indigo-600 text-white";
  const aiBubble = isDark ? "bg-slate-700 text-slate-100" : isWarm ? "bg-amber-200 text-amber-900" : "bg-gray-200 text-gray-800";

  function renderText(text: string) {
    return text.split(/(\*\*[^*]+\*\*)/g).map((p, i) =>
      p.startsWith("**") && p.endsWith("**")
        ? <strong key={i}>{p.slice(2, -2)}</strong>
        : <span key={i}>{p}</span>
    );
  }

  return (
    <>
      {/* Panel de chat */}
      {open && (
        <div className={`fixed bottom-20 left-4 z-40 w-[calc(100vw-2rem)] sm:w-96 rounded-2xl border shadow-2xl flex flex-col overflow-hidden ${panelBg}`} style={{ maxHeight: "70vh" }}>
          {/* Header */}
          <div className={`flex items-center justify-between px-4 py-3 ${headerBg}`}>
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-full bg-white/20 flex items-center justify-center text-sm">🤖</div>
              <div>
                <p className={`text-sm font-semibold leading-tight ${headerTx}`}>{t("menu.waiter_title")}</p>
                <p className={`text-xs opacity-70 ${headerTx}`}>{businessName}</p>
              </div>
            </div>
            <button onClick={() => setOpen(false)} className={`w-7 h-7 rounded-full flex items-center justify-center hover:bg-white/10 ${headerTx}`}>
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          {/* Mensajes */}
          <div className={`flex-1 overflow-y-auto p-3 space-y-3 ${msgsBg}`} style={{ minHeight: 200 }}>
            {messages.map((m, i) => (
              <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                <div className={`max-w-[85%] px-3 py-2 rounded-2xl text-sm leading-relaxed ${m.role === "user" ? `${userBubble} rounded-tr-sm` : `${aiBubble} rounded-tl-sm`}`}>
                  {m.content.split("\n").map((line, j) => (
                    <span key={j}>{renderText(line)}{j < m.content.split("\n").length - 1 && <br />}</span>
                  ))}
                </div>
              </div>
            ))}
            {loading && (
              <div className="flex justify-start">
                <div className={`px-3 py-2.5 rounded-2xl rounded-tl-sm ${aiBubble}`}>
                  <div className="flex gap-1 items-center">
                    <span className="w-1.5 h-1.5 rounded-full bg-current opacity-60 animate-bounce [animation-delay:0ms]" />
                    <span className="w-1.5 h-1.5 rounded-full bg-current opacity-60 animate-bounce [animation-delay:150ms]" />
                    <span className="w-1.5 h-1.5 rounded-full bg-current opacity-60 animate-bounce [animation-delay:300ms]" />
                  </div>
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {/* Input */}
          <div className={`p-3 border-t ${isDark ? "border-slate-700" : isWarm ? "border-amber-200" : "border-gray-200"}`}>
            <div className="flex gap-2">
              <input
                ref={inputRef}
                value={input}
                onChange={e => setInput(e.target.value.slice(0, MAX_MESSAGE_LENGTH))}
                onKeyDown={e => e.key === "Enter" && send()}
                placeholder={t("menu.waiter_input_placeholder")}
                maxLength={MAX_MESSAGE_LENGTH}
                className={`flex-1 text-sm px-3 py-2 rounded-lg border outline-none focus:ring-2 focus:ring-indigo-500 ${inputBg}`}
              />
              <button
                onClick={send}
                disabled={loading || !input.trim()}
                className="w-9 h-9 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white flex items-center justify-center shrink-0 transition-all"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                </svg>
              </button>
            </div>
            {/* Reemplaza al "Powered by Nuvio AI": dice lo mismo (que es IA) y
                además avisa que puede equivocarse, que es lo que importa cuando
                el comensal pregunta un precio. */}
            <p className="text-center text-[11px] leading-snug opacity-50 mt-1.5">{avisoIa}</p>
          </div>
        </div>
      )}

      {/* Botón flotante + hint */}
      <div className="fixed bottom-5 left-5 z-30 flex flex-col items-start gap-2">
        {!open && showHint && (
          <div className="bg-white text-slate-800 text-xs font-semibold px-3 py-2 rounded-2xl shadow-lg whitespace-nowrap flex items-center gap-1.5 animate-bounce">
            {t("menu.waiter_hint")}
          </div>
        )}
        <button
          onClick={() => { setOpen(v => !v); setShowHint(false); }}
          className="w-14 h-14 rounded-full bg-indigo-600 hover:bg-indigo-700 text-white shadow-xl shadow-indigo-500/30 flex items-center justify-center transition-all animate-pulse"
        >
          {open ? (
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          ) : (
            <span className="text-2xl">💬</span>
          )}
        </button>
      </div>
    </>
  );
}

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:3001";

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
  }).catch(() => {});
}

type Theme = "dark" | "light" | "warm";

type CartItem = {
  // lineKey identifica una línea del carrito; el mismo producto con distintos
  // sabores genera líneas distintas, por eso no usamos solo el id.
  lineKey: string;
  id: number;
  name: string;
  price: number | null;        // precio por unidad de venta (no el total)
  qty: number;                  // en unidades de venta (1 unidad / 0.5 kg / 2 "100g")
  saleUnit?: "UNIT" | "KG" | "G100" | "DOCENA";
  flavors?: string[];          // nombres de sabores elegidos
  variants?: Record<number, string[]>; // groupId → opción(es) elegidas
  categoryName?: string;
};

// ── Cart Drawer ──────────────────────────────────────────────────────────────

const ORDER_MODES = [
  { id: "takeaway" as const,  icon: "🏃", labelKey: "menu.mode_takeaway" },
  { id: "delivery" as const,  icon: "🚗", labelKey: "menu.mode_delivery" },
  { id: "dinein"   as const,  icon: "🍽️", labelKey: "menu.mode_dinein"  },
  { id: "custom"   as const,  icon: "✍️", labelKey: "menu.mode_custom"  },
] as const;

type OrderMode = (typeof ORDER_MODES)[number]["id"];

function CartDrawer({
  cart,
  onAdd,
  onRemove,
  onClose,
  onClear,
  waBase,
  businessName,
  currencySymbol,
  dateEnabled,
  availableModes,
  theme,
  promotions = [],
  businessSlug,
  productCategory,
  canAddMore,
  checkoutFields = [],
}: {
  cart: CartItem[];
  onAdd: (id: number) => void;
  onRemove: (id: number) => void;
  onClose: () => void;
  onClear: () => void;
  waBase: string | null;
  businessName: string;
  currencySymbol: string;
  dateEnabled: boolean;
  availableModes: OrderMode[];
  theme: Theme;
  promotions?: MenuPromotion[];
  businessSlug: string;
  productCategory: Record<number, number | null>;
  canAddMore: (item: CartItem) => boolean;
  checkoutFields?: CheckoutField[];
}) {
  const { t } = useTranslation();

  // Datos del cliente (formulario del negocio). Se recuerdan en este celular
  // para no tener que escribirlos en cada pedido.
  const customerKey = `nuvio_customer_${businessSlug}`;
  const [customer, setCustomer] = useState<Record<string, string>>(() => {
    if (typeof window === "undefined") return {};
    try { return JSON.parse(localStorage.getItem(customerKey) || "{}") || {}; } catch { return {}; }
  });
  const [missing, setMissing] = useState<Set<string>>(new Set());
  const formRef = useRef<HTMLDivElement>(null);
  const linePrice = (item: CartItem) => item.price ?? 0;

  const cartSubtotal = cart.reduce((s, i) => s + linePrice(i) * i.qty, 0);
  // Las promos descuentan sobre el total, no producto por producto.
  const discount = computeCartDiscount(
    cart.map((i) => ({ productId: i.id, categoryId: productCategory[i.id], lineTotal: linePrice(i) * i.qty })),
    promotions
  );
  const cartTotal = Math.max(0, cartSubtotal - discount.total);
  const discountLabel = discount.lines.map((l) => l.promo.name).join(" + ");
  // Lo que se pide por peso recién se cobra exacto cuando lo pesan en el local:
  // 300 g de queso nunca salen 300 g justos. Si hay algo así en el carrito, se
  // avisa, para que el total no se lea como un precio cerrado.
  const hayPorPeso = cart.some((i) => i.saleUnit === "KG" || i.saleUnit === "G100");
  const cartCount = cart.reduce((s, i) => s + i.qty, 0);

  const [orderMode, setOrderMode] = useState<OrderMode | null>(null);
  const [customMode, setCustomMode] = useState("");
  const [orderDate, setOrderDate] = useState("");
  const [note, setNote] = useState("");
  const [clearConfirm, setClearConfirm] = useState(false);

  const visibleModes = ORDER_MODES.filter((m) => availableModes.includes(m.id));

  useEffect(() => {
    if (orderMode && !availableModes.includes(orderMode)) setOrderMode(null);
  }, [availableModes, orderMode]);

  useEffect(() => {
    if (!clearConfirm) return;
    const t = setTimeout(() => setClearConfirm(false), 3000);
    return () => clearTimeout(t);
  }, [clearConfirm]);

  const cardBg  = theme === "dark" ? "bg-slate-900 border-slate-700"       : theme === "light" ? "bg-white border-gray-200"     : "bg-amber-50 border-amber-200";
  const textMain = theme === "dark" ? "text-slate-100"                      : theme === "light" ? "text-gray-900"                : "text-amber-950";
  const textSub  = theme === "dark" ? "text-slate-400"                      : theme === "light" ? "text-gray-500"                : "text-amber-700";
  const itemBg   = theme === "dark" ? "bg-slate-800/60 border-slate-700/60" : theme === "light" ? "bg-gray-50 border-gray-200"   : "bg-amber-100/60 border-amber-200";
  const btnCtrl  = theme === "dark" ? "bg-slate-700 hover:bg-slate-600 text-slate-200" : theme === "light" ? "bg-gray-200 hover:bg-gray-300 text-gray-700" : "bg-amber-200 hover:bg-amber-300 text-amber-900";
  const divider  = theme === "dark" ? "border-slate-700" : theme === "light" ? "border-gray-200" : "border-amber-200";
  const inputBg  = theme === "dark" ? "bg-slate-800 border-slate-600 text-slate-100 placeholder:text-slate-500" : theme === "light" ? "bg-gray-50 border-gray-300 text-gray-900 placeholder:text-gray-400" : "bg-white border-amber-300 text-amber-900 placeholder:text-amber-400";

  const modeLabel =
    orderMode === "takeaway" ? t("menu.mode_takeaway_full")
    : orderMode === "delivery" ? t("menu.mode_delivery_full")
    : orderMode === "dinein"   ? t("menu.mode_dinein_full")
    : orderMode === "custom"   ? (customMode.trim() || t("menu.mode_custom_default"))
    : null;

  const docLabel = t("menu.unit_doz");

  function fmtQtyForLine(item: CartItem): string {
    const u = item.saleUnit ?? "UNIT";
    if (u === "UNIT")   return `${item.qty}x`;
    if (u === "KG")     return item.qty < 1 ? `${Math.round(item.qty * 1000)}g` : `${item.qty.toLocaleString("es-AR", { maximumFractionDigits: 2 })} kg`;
    if (u === "G100")   return `${Math.round(item.qty * 100)}g`;
    if (u === "DOCENA") return item.qty === 0.5 ? `½ ${docLabel}` : `${item.qty} ${docLabel}`;
    return `${item.qty}x`;
  }

  function setCustomerField(id: string, value: string) {
    setCustomer((prev) => ({ ...prev, [id]: value.slice(0, 200) }));
    if (missing.has(id) && value.trim()) {
      setMissing((prev) => { const next = new Set(prev); next.delete(id); return next; });
    }
  }

  function handleCheckout() {
    if (typeof window === "undefined") return;

    // Formulario del negocio: los obligatorios tienen que estar completos.
    const faltan = checkoutFields.filter((f) => f.required && !(customer[f.id] ?? "").trim());
    if (faltan.length > 0) {
      setMissing(new Set(faltan.map((f) => f.id)));
      notify.error(t("checkout.missing_fields", { fields: faltan.map((f) => fieldLabel(f, t)).join(", ") }));
      const first = formRef.current?.querySelector<HTMLInputElement>(`[data-field="${faltan[0].id}"]`);
      first?.scrollIntoView({ behavior: "smooth", block: "center" });
      first?.focus({ preventScroll: true });
      return;
    }
    const customerData = checkoutFields
      .map((f) => ({ label: fieldLabel(f, t), value: (customer[f.id] ?? "").trim() }))
      .filter((f) => f.value);
    try {
      const saved: Record<string, string> = {};
      for (const f of checkoutFields) if ((customer[f.id] ?? "").trim()) saved[f.id] = customer[f.id].trim();
      localStorage.setItem(customerKey, JSON.stringify(saved));
    } catch {}

    const lines = cart.map((item) => {
      const qtyLabel = fmtQtyForLine(item);
      const flavorsLabel = item.flavors && item.flavors.length > 0 ? ` (${item.flavors.join(", ")})` : "";
      const variantsLabel = item.variants && Object.keys(item.variants).length > 0
        ? ` [${Object.values(item.variants).flat().join(", ")}]` : "";
      const price = linePrice(item);
      const priceLabel = price ? ` - ${formatMoney(price * item.qty, currencySymbol)}` : "";
      return `• ${qtyLabel} ${item.name}${flavorsLabel}${variantsLabel}${priceLabel}`;
    });
    const discountLines = discount.total > 0
      ? `\nSubtotal: ${formatMoney(cartSubtotal, currencySymbol)}` +
        discount.lines.map((l) => `\nDescuento (${l.promo.name}): -${formatMoney(l.amount, currencySymbol)}`).join("")
      : "";
    const totalLine = cartTotal > 0 ? `${discountLines}\nTotal: ${formatMoney(cartTotal, currencySymbol)}` : "";
    const modeLine  = modeLabel ? `\nModalidad: ${modeLabel}` : "";
    const dateLine  = orderDate
      ? `\nFecha: ${new Date(orderDate).toLocaleString("es-AR", { dateStyle: "long", timeStyle: "short" })}`
      : "";
    const noteLine  = note.trim() ? `\nNota: ${note.trim()}` : "";
    const customerLines = customerData.length > 0
      ? `\n\n*Mis datos*\n${customerData.map((f) => `${f.label}: ${f.value}`).join("\n")}`
      : "";
    const menuUrl   = window.location.href;
    const msg = `Hola! Quiero hacer el siguiente pedido en ${businessName}:${modeLine}${dateLine}\n\n${lines.join("\n")}${totalLine}${noteLine}${customerLines}\n\nMenú: ${menuUrl}`;
    const base = waBase ?? "https://wa.me/";
    window.open(buildWaLink(base, msg), "_blank", "noopener,noreferrer");

    // Registrar pedido en segundo plano (fire-and-forget)
    fetch(`${API_BASE}/api/orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        businessSlug,
        items: cart.map((item) => ({
          productId: item.id,
          nameSnapshot: item.name,
          priceSnapshot: Math.round(linePrice(item)),
          // Cantidad real (0.25 kg, 2 unidades…): el backend la guarda ×100.
          // Va en qtyUnits; qty se manda igual por compatibilidad.
          qtyUnits: item.qty,
          qty: item.qty,
        })),
        note: note.trim() || null,
        orderMode: modeLabel ?? null,
        discount: discount.total > 0 ? discount.total : null,
        discountLabel: discount.total > 0 ? discountLabel : null,
        customer: customerData.length > 0 ? customerData : null,
      }),
    }).catch(() => {});
  }

  return (
    <div
      className="anim-overlay fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end md:items-center justify-center md:p-4"
      onClick={onClose}
    >
      <div
        className={`anim-sheet w-full md:max-w-md max-h-[90dvh] flex flex-col rounded-t-2xl md:rounded-2xl border-t md:border ${cardBg} ${textMain} shadow-2xl`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className={`flex items-center justify-between px-5 py-4 border-b ${divider}`}>
          <div>
            <h2 className="text-lg font-bold">{t("menu.cart_title")}</h2>
            <p className={`text-xs ${textSub}`}>
              {cartCount === 0 ? t("menu.cart_no_products") : `${cartCount} ${cartCount === 1 ? t("menu.product_singular") : t("menu.product_plural")}`}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {cart.length > 0 && (
              clearConfirm ? (
                <button
                  onClick={() => { onClear(); setClearConfirm(false); }}
                  className="px-3 py-1.5 rounded-lg text-xs font-bold bg-red-600 hover:bg-red-500 text-white transition-colors animate-pulse"
                >
                  {t("menu.confirm_question")}
                </button>
              ) : (
                <button
                  onClick={() => setClearConfirm(true)}
                  className={`h-8 px-3 rounded-lg flex items-center gap-1.5 text-xs font-medium transition-colors ${btnCtrl}`}
                >
                  <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                  </svg>
                  {t("menu.clear")}
                </button>
              )
            )}
            <button
              onClick={onClose}
              className={`h-8 w-8 rounded-full flex items-center justify-center transition-colors ${btnCtrl}`}
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        {/* Items */}
        <div className="flex-1 overflow-y-auto px-5 py-3 space-y-2">
          {cart.length === 0 ? (
            <div className="py-10 text-center">
              <div className="text-4xl mb-3">🛒</div>
              <p className={`text-sm ${textSub}`}>{t("menu.cart_empty_state")}</p>
            </div>
          ) : (
            cart.map((item) => {
              const u = item.saleUnit ?? "UNIT";
              const unitSuffix = u === "KG" ? "/kg" : u === "G100" ? "/100g" : u === "DOCENA" ? `/${docLabel}` : "";
              const qtyLabel =
                u === "UNIT"   ? String(item.qty)
                : u === "KG"     ? (item.qty < 1 ? `${Math.round(item.qty * 1000)}g` : `${item.qty.toLocaleString("es-AR", { maximumFractionDigits: 2 })} kg`)
                : u === "G100"   ? `${Math.round(item.qty * 100)}g`
                : item.qty === 0.5 ? `½ ${docLabel}` : `${item.qty} ${docLabel}`;

              return (
                <div key={item.lineKey} className={`flex items-center gap-3 rounded-xl border px-4 py-3 ${itemBg}`}>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-semibold truncate">{item.name}</div>
                    {item.flavors && item.flavors.length > 0 && (
                      <div className={`text-[11px] mt-0.5 italic ${textSub}`}>
                        {item.flavors.join(", ")}
                      </div>
                    )}
                    {item.variants && Object.keys(item.variants).length > 0 && (
                      <div className={`text-[11px] mt-0.5 ${textSub}`}>
                        {Object.values(item.variants).flat().join(" · ")}
                      </div>
                    )}
                    {item.price != null && (
                      <div className={`text-xs mt-0.5 ${textSub}`}>
                        {formatMoney(item.price, currencySymbol)}{unitSuffix}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button onClick={() => onRemove(item.id)} className={`h-8 w-8 rounded-full flex items-center justify-center text-sm font-bold transition-colors ${btnCtrl}`}>−</button>
                    <span className="min-w-12 px-1 text-center text-xs font-semibold whitespace-nowrap">{qtyLabel}</span>
                    <button onClick={() => onAdd(item.id)} disabled={!canAddMore(item)} className="h-8 w-8 rounded-full flex items-center justify-center text-sm font-bold bg-emerald-600 hover:bg-emerald-500 disabled:opacity-35 disabled:hover:bg-emerald-600 text-white transition-colors">+</button>
                    {item.price != null && (
                      <div className="w-20 text-right text-sm font-semibold">{formatMoney(linePrice(item) * item.qty, currencySymbol)}</div>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        {cart.length > 0 && (
          <div className={`px-5 py-4 border-t space-y-4 overflow-y-auto ${divider}`} style={{ maxHeight: "55vh" }}>

            {/* ── Modalidad ── */}
            <div>
              <p className={`text-xs font-bold uppercase tracking-wider mb-2.5 ${textSub}`}>{t("menu.how_receive")}</p>
              <div className={`grid gap-2 ${
                visibleModes.length === 1 ? "grid-cols-1"
                : visibleModes.length === 3 ? "grid-cols-1 sm:grid-cols-3"
                : "grid-cols-2"
              }`}>
                {visibleModes.map(({ id, icon, labelKey }) => (
                  <button
                    key={id}
                    onClick={() => setOrderMode(id)}
                    className={`flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold border transition-all ${
                      orderMode === id
                        ? "bg-emerald-600 border-emerald-500 text-white shadow-md shadow-emerald-500/20"
                        : `${btnCtrl} border-transparent`
                    }`}
                  >
                    <span>{icon}</span>{t(labelKey)}
                  </button>
                ))}
              </div>
              {orderMode === "custom" && (
                <input
                  value={customMode}
                  onChange={(e) => setCustomMode(e.target.value)}
                  placeholder={t("menu.custom_mode_placeholder")}
                  className={`mt-2 w-full text-sm px-3 py-2.5 rounded-xl border outline-none focus:ring-2 focus:ring-emerald-500/50 ${inputBg}`}
                />
              )}
            </div>

            {/* ── Fecha/hora (configurable) ── */}
            {dateEnabled && orderMode && (
              <div>
                <p className={`text-xs font-bold uppercase tracking-wider mb-2 ${textSub}`}>{t("menu.when_for")}</p>
                <input
                  type="datetime-local"
                  value={orderDate}
                  onChange={(e) => setOrderDate(e.target.value)}
                  className={`w-full text-sm px-3 py-2.5 rounded-xl border outline-none focus:ring-2 focus:ring-emerald-500/50 ${inputBg}`}
                />
              </div>
            )}

            {/* ── Datos del cliente (formulario del negocio) ── */}
            {checkoutFields.length > 0 && (
              <div ref={formRef}>
                <p className={`text-xs font-bold uppercase tracking-wider mb-2.5 ${textSub}`}>{t("checkout.your_data")}</p>
                <div className="space-y-2.5">
                  {checkoutFields.map((f) => {
                    const label = fieldLabel(f, t);
                    const bad = missing.has(f.id);
                    return (
                      <label key={f.id} className="block">
                        <span className={`block text-xs font-medium mb-1 ${textSub}`}>
                          {label}
                          {f.required
                            ? <span className="text-red-500"> *</span>
                            : <span className="font-normal opacity-60"> ({t("common.optional")})</span>}
                        </span>
                        <input
                          {...fieldInputProps(f.id)}
                          data-field={f.id}
                          value={customer[f.id] ?? ""}
                          onChange={(e) => setCustomerField(f.id, e.target.value)}
                          aria-invalid={bad}
                          className={`w-full text-sm px-3 py-2.5 rounded-xl border outline-none focus:ring-2 transition-colors ${inputBg} ${
                            bad ? "border-red-500! focus:ring-red-500/40 animate-shake" : "focus:ring-emerald-500/50"
                          }`}
                        />
                        {bad && <span className="block mt-1 text-xs text-red-500">{t("checkout.required_error")}</span>}
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ── Nota ── */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <p className={`text-xs font-bold uppercase tracking-wider ${textSub}`}>
                  {t("menu.note_label")} <span className="font-normal opacity-60 normal-case tracking-normal">({t("common.optional")})</span>
                </p>
                <span className={`text-xs ${textSub} opacity-50`}>{note.length}/280</span>
              </div>
              <textarea
                value={note}
                onChange={(e) => { if (e.target.value.length <= 280) setNote(e.target.value); }}
                rows={2}
                className={`w-full text-sm px-3 py-2.5 rounded-xl border outline-none focus:ring-2 focus:ring-emerald-500/50 resize-none ${inputBg}`}
              />
            </div>

            {/* ── Total ── */}
            {cartSubtotal > 0 && (
              <div>
                {discount.total > 0 && (
                  <div className="space-y-1 mb-2">
                    <div className={`flex items-center justify-between text-sm ${textSub}`}>
                      <span>{t("menu.subtotal")}</span>
                      <span className="tabular-nums">{formatMoney(cartSubtotal, currencySymbol)}</span>
                    </div>
                    {discount.lines.map((l) => (
                      <div key={l.promo.id} className="flex items-center justify-between gap-3 text-sm font-semibold text-emerald-500 animate-fade-in">
                        <span className="flex items-center gap-1.5 min-w-0">
                          <span aria-hidden>🏷️</span>
                          <span className="truncate">{l.promo.name}</span>
                          <span className="shrink-0 text-[10px] font-bold rounded-full px-1.5 py-0.5 bg-emerald-500/15">{promoBadgeLabel(l.promo, currencySymbol)}</span>
                        </span>
                        <span className="tabular-nums shrink-0">−{formatMoney(l.amount, currencySymbol)}</span>
                      </div>
                    ))}
                  </div>
                )}
                <div className={`flex items-center justify-between ${discount.total > 0 ? `pt-2 border-t ${divider}` : ""}`}>
                  <span className={`text-sm font-medium ${textSub}`}>{t("menu.total_estimated")}</span>
                  <span className="text-xl font-bold tabular-nums">{formatMoney(cartTotal, currencySymbol)}</span>
                </div>
                {hayPorPeso && (
                  <p className={`mt-2 text-xs leading-relaxed ${textSub}`}>
                    ⚖️ {t("menu.weight_estimate_note")}
                  </p>
                )}
              </div>
            )}

            {/* ── CTA ── */}
            <button
              onClick={handleCheckout}
              className="w-full flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-3.5 text-sm font-semibold text-white transition-colors shadow-lg shadow-emerald-500/20"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="currentColor">
                <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
              </svg>
              {t("menu.send_order_whatsapp")}
            </button>
            <p className={`text-center text-xs pb-1 ${textSub}`}>{t("menu.whatsapp_open_hint")}</p>
          </div>
        )}
      </div>
    </div>
  );
}

// ── Label map shared ────────────────────────────────────────────────────────

const LABEL_STYLES: Record<string, { icon: string; dark: string; light: string; warm: string }> = {
  chef:        { icon: "⭐", dark: "border-amber-500/40 bg-amber-500/10 text-amber-300",   light: "border-amber-300 bg-amber-50 text-amber-700",   warm: "border-amber-400 bg-amber-100 text-amber-800" },
  popular:     { icon: "🔥", dark: "border-orange-500/40 bg-orange-500/10 text-orange-300", light: "border-orange-300 bg-orange-50 text-orange-700", warm: "border-orange-400 bg-orange-100 text-orange-800" },
  compartir:   { icon: "👥", dark: "border-violet-500/40 bg-violet-500/10 text-violet-300", light: "border-violet-300 bg-violet-50 text-violet-700", warm: "border-violet-400 bg-violet-100 text-violet-800" },
  infantil:    { icon: "🧸", dark: "border-pink-500/40 bg-pink-500/10 text-pink-300",       light: "border-pink-300 bg-pink-50 text-pink-700",       warm: "border-pink-400 bg-pink-100 text-pink-800" },
  vegetariano: { icon: "🥦", dark: "border-emerald-500/40 bg-emerald-500/10 text-emerald-300", light: "border-emerald-300 bg-emerald-50 text-emerald-700", warm: "border-emerald-400 bg-emerald-100 text-emerald-800" },
  vegano:      { icon: "🌱", dark: "border-green-500/40 bg-green-500/10 text-green-300",   light: "border-green-300 bg-green-50 text-green-700",   warm: "border-green-400 bg-green-100 text-green-800" },
  sin_tacc:    { icon: "🌾", dark: "border-yellow-500/40 bg-yellow-500/10 text-yellow-300", light: "border-yellow-300 bg-yellow-50 text-yellow-700", warm: "border-yellow-400 bg-yellow-100 text-yellow-800" },
  sin_lactosa: { icon: "🥛", dark: "border-sky-500/40 bg-sky-500/10 text-sky-300",         light: "border-sky-300 bg-sky-50 text-sky-700",         warm: "border-sky-400 bg-sky-100 text-sky-800" },
  picante:     { icon: "🌶️", dark: "border-red-500/40 bg-red-500/10 text-red-300",         light: "border-red-300 bg-red-50 text-red-700",         warm: "border-red-400 bg-red-100 text-red-800" },
  nuevo:       { icon: "✨", dark: "border-indigo-500/40 bg-indigo-500/10 text-indigo-300", light: "border-indigo-300 bg-indigo-50 text-indigo-700", warm: "border-indigo-400 bg-indigo-100 text-indigo-800" },

  // Panadería
  integral:     { icon: "🌰", dark: "border-amber-500/40 bg-amber-500/10 text-amber-300",    light: "border-amber-300 bg-amber-50 text-amber-700",    warm: "border-amber-400 bg-amber-100 text-amber-800" },
  dulce:        { icon: "🍯", dark: "border-yellow-500/40 bg-yellow-500/10 text-yellow-300", light: "border-yellow-300 bg-yellow-50 text-yellow-700", warm: "border-yellow-400 bg-yellow-100 text-yellow-800" },
  salado:       { icon: "🧂", dark: "border-slate-500/40 bg-slate-500/10 text-slate-300",    light: "border-slate-300 bg-slate-50 text-slate-700",    warm: "border-stone-400 bg-stone-100 text-stone-800" },
  del_dia:      { icon: "🥖", dark: "border-orange-500/40 bg-orange-500/10 text-orange-300", light: "border-orange-300 bg-orange-50 text-orange-700", warm: "border-orange-400 bg-orange-100 text-orange-800" },
  con_semillas: { icon: "🌻", dark: "border-lime-500/40 bg-lime-500/10 text-lime-300",       light: "border-lime-300 bg-lime-50 text-lime-700",       warm: "border-lime-400 bg-lime-100 text-lime-800" },
  artesanal:    { icon: "🤲", dark: "border-rose-500/40 bg-rose-500/10 text-rose-300",       light: "border-rose-300 bg-rose-50 text-rose-700",       warm: "border-rose-400 bg-rose-100 text-rose-800" },

  // Carnicería
  premium:      { icon: "👑", dark: "border-amber-500/40 bg-amber-500/10 text-amber-300",    light: "border-amber-300 bg-amber-50 text-amber-700",    warm: "border-amber-400 bg-amber-100 text-amber-800" },
  parrilla:     { icon: "🔥", dark: "border-red-500/40 bg-red-500/10 text-red-300",          light: "border-red-300 bg-red-50 text-red-700",          warm: "border-red-400 bg-red-100 text-red-800" },
  guiso:        { icon: "🍲", dark: "border-orange-500/40 bg-orange-500/10 text-orange-300", light: "border-orange-300 bg-orange-50 text-orange-700", warm: "border-orange-400 bg-orange-100 text-orange-800" },
  fresco:       { icon: "❄️", dark: "border-cyan-500/40 bg-cyan-500/10 text-cyan-300",       light: "border-cyan-300 bg-cyan-50 text-cyan-700",       warm: "border-cyan-400 bg-cyan-100 text-cyan-800" },
  congelado:    { icon: "🧊", dark: "border-sky-500/40 bg-sky-500/10 text-sky-300",          light: "border-sky-300 bg-sky-50 text-sky-700",          warm: "border-sky-400 bg-sky-100 text-sky-800" },
  por_kg:       { icon: "⚖️", dark: "border-slate-500/40 bg-slate-500/10 text-slate-300",    light: "border-slate-300 bg-slate-50 text-slate-700",    warm: "border-stone-400 bg-stone-100 text-stone-800" },

  // Verdulería
  organico:        { icon: "🌿", dark: "border-green-500/40 bg-green-500/10 text-green-300",   light: "border-green-300 bg-green-50 text-green-700",   warm: "border-green-400 bg-green-100 text-green-800" },
  de_estacion:     { icon: "🍂", dark: "border-amber-500/40 bg-amber-500/10 text-amber-300",   light: "border-amber-300 bg-amber-50 text-amber-700",   warm: "border-amber-400 bg-amber-100 text-amber-800" },
  por_atado:       { icon: "🌾", dark: "border-lime-500/40 bg-lime-500/10 text-lime-300",      light: "border-lime-300 bg-lime-50 text-lime-700",      warm: "border-lime-400 bg-lime-100 text-lime-800" },
  oferta_del_dia:  { icon: "🔖", dark: "border-red-500/40 bg-red-500/10 text-red-300",         light: "border-red-300 bg-red-50 text-red-700",         warm: "border-red-400 bg-red-100 text-red-800" },

  // Fiambrería
  importado:    { icon: "🌍", dark: "border-blue-500/40 bg-blue-500/10 text-blue-300",       light: "border-blue-300 bg-blue-50 text-blue-700",       warm: "border-blue-400 bg-blue-100 text-blue-800" },
  light:        { icon: "🪶", dark: "border-teal-500/40 bg-teal-500/10 text-teal-300",       light: "border-teal-300 bg-teal-50 text-teal-700",       warm: "border-teal-400 bg-teal-100 text-teal-800" },
  por_100g:     { icon: "⚖️", dark: "border-slate-500/40 bg-slate-500/10 text-slate-300",    light: "border-slate-300 bg-slate-50 text-slate-700",    warm: "border-stone-400 bg-stone-100 text-stone-800" },

  // Heladería
  sin_azucar:   { icon: "🚫", dark: "border-purple-500/40 bg-purple-500/10 text-purple-300", light: "border-purple-300 bg-purple-50 text-purple-700", warm: "border-purple-400 bg-purple-100 text-purple-800" },
  cremoso:      { icon: "🍦", dark: "border-pink-500/40 bg-pink-500/10 text-pink-300",       light: "border-pink-300 bg-pink-50 text-pink-700",       warm: "border-pink-400 bg-pink-100 text-pink-800" },
  frutal:       { icon: "🍓", dark: "border-red-500/40 bg-red-500/10 text-red-300",          light: "border-red-300 bg-red-50 text-red-700",          warm: "border-red-400 bg-red-100 text-red-800" },
  al_agua:      { icon: "💧", dark: "border-cyan-500/40 bg-cyan-500/10 text-cyan-300",       light: "border-cyan-300 bg-cyan-50 text-cyan-700",       warm: "border-cyan-400 bg-cyan-100 text-cyan-800" },
};

function LabelBadge({ lbl, theme, size = "sm" }: { lbl: string; theme: Theme; size?: "sm" | "md" }) {
  const { t } = useTranslation();
  const def = LABEL_STYLES[lbl];
  const style = def
    ? def[theme] ?? def.dark
    : theme === "dark" ? "border-slate-600 bg-slate-700/50 text-slate-300" : theme === "warm" ? "border-stone-300 bg-stone-100 text-stone-700" : "border-slate-300 bg-slate-50 text-slate-600";
  const px = size === "md" ? "px-2.5 py-1 text-xs" : "px-2 py-0.5 text-xs";
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border font-semibold ${px} ${style}`}>
      {def ? `${def.icon} ${t(`menu.label_${lbl}`)}` : lbl}
    </span>
  );
}

// ── ProductRow ───────────────────────────────────────────────────────────────

function ProductRow({
  p,
  qty,
  onAdd,
  onRemove,
  onViewDetail,
  businessId,
  theme,
  currencySymbol,
  imageMode = "auto",
  promo,
  cartEnabled = true,
}: {
  p: MenuProduct;
  qty: number;
  onAdd: () => void;
  onRemove: () => void;
  onViewDetail: () => void;
  businessId: number;
  theme: Theme;
  currencySymbol: string;
  imageMode?: "auto" | "all" | "none";
  promo?: MenuPromotion;
  cartEnabled?: boolean;
}) {
  const { t } = useTranslation();
  const _saleUnit = ((p as any).saleUnit ?? "UNIT") as "UNIT" | "KG" | "G100" | "DOCENA";
  const _unitSuffix = _saleUnit === "KG" ? "/kg" : _saleUnit === "G100" ? "/100g" : _saleUnit === "DOCENA" ? "/doc" : "";
  const stock = parseStock(p.stock);
  const soldOut = stock !== null && stock <= 0;
  const atMax = stock !== null && qty >= stock;
  const rawPrice = p.price != null ? Number(p.price) : null;
  // El descuento se aplica sobre el total del pedido: acá se muestra el precio
  // normal y un aviso de que el producto entra en la promo.
  const priceLabel = rawPrice != null ? `${formatMoney(rawPrice, currencySymbol)}${_unitSuffix}` : null;
  const promoBadge = promo ? promoBadgeLabel(promo, currencySymbol) : null;
  const imgSrc = useMemo(() => resolveMediaUrl(p.imageUrl), [p.imageUrl]);
  const showImage = imageMode === "all" || (imageMode === "auto" && !!imgSrc);
  const hasLabels = (p.labels?.length ?? 0) > 0;
  const hasDetail = !!(p.description || hasLabels);

  const cardBg =
    theme === "dark"
      ? "bg-slate-800/60 border-slate-700/50 hover:bg-slate-800/90"
      : theme === "light"
      ? "bg-white border-gray-200 hover:bg-gray-50/80 shadow-sm"
      : "bg-amber-50/60 border-amber-200 hover:bg-amber-50";

  const textSub =
    theme === "dark" ? "text-slate-400" : theme === "light" ? "text-gray-400" : "text-amber-700";

  const btnMinus =
    theme === "dark"
      ? "bg-slate-600 hover:bg-slate-500 text-white"
      : theme === "light"
      ? "bg-gray-200 hover:bg-gray-300 text-gray-700"
      : "bg-amber-200 hover:bg-amber-300 text-amber-900";

  const imgPlaceholder =
    theme === "dark" ? "bg-slate-700/60" : theme === "light" ? "bg-gray-100" : "bg-amber-100";

  function handleAdd() {
    if (soldOut) return;
    trackProductClick(businessId, p.id);
    onAdd();
  }

  return (
    <li className={`rounded-xl border overflow-hidden transition-all duration-150 h-full ${cardBg}`}>
      <div className="flex min-h-36 h-full">
        {/* Left: text content — tap = same as "+" */}
        <div
          onClick={handleAdd}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && handleAdd()}
          className={`flex-1 p-3 sm:p-4 flex flex-col min-w-0 gap-2 text-left focus:outline-none h-full ${soldOut ? "cursor-default" : "cursor-pointer"}`}
        >
          {/* Top: badge + name */}
          <div className="space-y-1">
            {p.isOnSale && (
              <span className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold bg-red-500 text-white shadow-sm">
                {t("menu.on_sale_badge")}
              </span>
            )}
            <p className={`font-bold text-sm sm:text-base leading-snug ${soldOut ? "opacity-60" : ""}`}>{p.name}</p>
            {stock !== null && isLowStock(stock, (p as any).saleUnit) && (
              <p className="text-xs font-semibold text-amber-500">{t("stock.last_units", { n: formatStock(stock, (p as any).saleUnit) })}</p>
            )}
            {p.description && (
              <p className={`text-xs sm:text-sm leading-snug line-clamp-2 ${textSub}`}>{p.description}</p>
            )}
          </div>

          {/* Labels: máx 2 visibles */}
          {hasLabels && (
            <div className="flex flex-wrap gap-1">
              {p.labels!.slice(0, 2).map((lbl) => <LabelBadge key={lbl} lbl={lbl} theme={theme} />)}
              {p.labels!.length > 2 && (
                <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-semibold ${
                  theme === "dark" ? "border-slate-600 bg-slate-700/50 text-slate-300"
                  : theme === "light" ? "border-gray-300 bg-gray-100 text-gray-500"
                  : "border-stone-300 bg-stone-100 text-stone-600"
                }`}>
                  +{p.labels!.length - 2} {t("menu.more_suffix")}
                </span>
              )}
            </div>
          )}

          {/* Ver detalle link */}
          {hasDetail && (
            <button
              onClick={(e) => { e.stopPropagation(); onViewDetail(); }}
              className={`self-start text-xs font-semibold underline underline-offset-2 transition-colors ${
                theme === "dark" ? "text-slate-300 hover:text-white"
                : theme === "light" ? "text-gray-500 hover:text-gray-900"
                : "text-amber-700 hover:text-amber-900"
              }`}
            >
              {t("menu.view_detail")} →
            </button>
          )}

          {/* Bottom: price + cart controls */}
          <div className="flex items-center justify-between gap-2 mt-auto">
            {promoBadge && priceLabel ? (
              <div className="flex flex-col gap-1">
                <span className="font-bold text-base sm:text-lg whitespace-nowrap">{priceLabel}</span>
                <span
                  title={promo?.name}
                  className="self-start px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-500 text-white leading-tight shadow-sm"
                >
                  {promoBadge}
                </span>
              </div>
            ) : priceLabel ? (
              <span className="font-bold text-base sm:text-lg whitespace-nowrap">{priceLabel}</span>
            ) : (
              <span />
            )}
            {soldOut ? (
              <span className="shrink-0 rounded-full border border-red-500/40 bg-red-500/10 px-3 py-1.5 text-xs font-bold text-red-500">
                {t("stock.out")}
              </span>
            ) : cartEnabled && (qty === 0 ? (
              <button
                onClick={(e) => { e.stopPropagation(); handleAdd(); }}
                className="h-9 w-9 rounded-full flex items-center justify-center bg-emerald-600 hover:bg-emerald-500 text-white shadow-md shadow-emerald-500/40 transition-all active:scale-90 shrink-0"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
                </svg>
              </button>
            ) : (
              <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                <button onClick={onRemove} className={`h-8 w-8 rounded-full flex items-center justify-center text-sm font-bold transition-colors shrink-0 ${btnMinus}`}>−</button>
                <span className="min-w-10 text-center text-sm font-bold tabular-nums px-1">{qty}</span>
                <button onClick={handleAdd} disabled={atMax} aria-disabled={atMax} className="h-8 w-8 rounded-full flex items-center justify-center text-sm font-bold bg-emerald-600 hover:bg-emerald-500 disabled:opacity-35 disabled:hover:bg-emerald-600 text-white transition-colors shrink-0">+</button>
              </div>
            ))}
          </div>
        </div>

        {/* Right: image — tap opens detail */}
        {showImage && (
          <button
            onClick={onViewDetail}
            className="w-28 sm:w-36 shrink-0 focus:outline-none relative overflow-hidden"
            aria-label={t("menu.view_detail_aria", { name: p.name })}
          >
            {imgSrc ? (
              <img
                src={imgSrc}
                alt={p.name}
                loading="lazy"
                decoding="async"
                className="absolute inset-0 w-full h-full object-cover"
              />
            ) : (
              <div className={`absolute inset-0 flex items-center justify-center ${imgPlaceholder}`}>
                <span className="text-3xl opacity-20">🍽️</span>
              </div>
            )}
          </button>
        )}
      </div>
    </li>
  );
}

// ── Product Detail Modal ─────────────────────────────────────────────────────

function ProductDetailModal({
  p,
  qty,
  onAdd,
  onRemove,
  onClose,
  theme,
  currencySymbol,
  imageMode = "auto",
}: {
  p: MenuProduct;
  qty: number;
  onAdd: () => void;
  onRemove: () => void;
  onClose: () => void;
  theme: Theme;
  currencySymbol: string;
  imageMode?: "auto" | "all" | "none";
}) {
  const { t } = useTranslation();
  const detailStock = parseStock(p.stock);
  // Portada + fotos extra, sin repetidas.
  const gallery = Array.from(
    new Set([p.imageUrl, ...(p.images ?? [])].map((u) => resolveMediaUrl(u)).filter((u): u is string => !!u))
  );
  const showImage = imageMode === "all" || (imageMode === "auto" && gallery.length > 0);
  const _saleUnit = ((p as any).saleUnit ?? "UNIT") as "UNIT" | "KG" | "G100" | "DOCENA";
  const _unitSuffix = _saleUnit === "KG" ? "/kg" : _saleUnit === "G100" ? "/100g" : _saleUnit === "DOCENA" ? "/doc" : "";
  const priceLabel = p.price != null ? `${formatMoney(p.price, currencySymbol)}${_unitSuffix}` : null;

  const isLight = theme === "light";
  const isWarm = theme === "warm";

  const cardBg = isLight ? "bg-white text-gray-900" : isWarm ? "bg-amber-50 text-amber-950" : "bg-slate-900 text-slate-100";
  const divider = isLight ? "border-gray-100" : isWarm ? "border-amber-200" : "border-slate-800";
  const textSub = isLight ? "text-gray-500" : isWarm ? "text-amber-700" : "text-slate-400";
  const btnMinus = isLight ? "bg-gray-100 hover:bg-gray-200 text-gray-700" : isWarm ? "bg-amber-100 hover:bg-amber-200 text-amber-900" : "bg-slate-700 hover:bg-slate-600 text-white";
  const modeBadge = isLight ? "border-gray-200 bg-gray-50 text-gray-500" : isWarm ? "border-amber-200 bg-amber-50 text-amber-700" : "border-slate-700 bg-slate-800/80 text-slate-400";
  const closeBtnCls = isLight ? "bg-white/90 text-gray-500 hover:text-gray-900 shadow" : isWarm ? "bg-white/90 text-amber-700 hover:text-amber-900 shadow" : "bg-slate-800/90 text-slate-400 hover:text-white shadow";

  return (
    <div
      className="anim-overlay fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4"
      onClick={onClose}
    >
      {/*
        Mobile  → bottom sheet, single column, max 92dvh
        Desktop → centered dialog, two columns (image left + content right)
      */}
      <div
        className={`anim-sheet w-full sm:max-w-2xl rounded-t-3xl sm:rounded-3xl overflow-hidden shadow-2xl flex flex-col sm:flex-row ${cardBg}`}
        style={{ maxHeight: "92dvh" }}
        onClick={(e) => e.stopPropagation()}
      >

        {/* ── Image panel (mobile: full-width top | desktop: left column) ── */}
        {showImage && (
          <div className="relative w-full sm:w-[42%] shrink-0 aspect-4/3 sm:aspect-auto overflow-hidden">
            {gallery.length > 0 ? (
              <ProductGallery srcs={gallery} alt={p.name} />
            ) : (
              <div className={`absolute inset-0 flex items-center justify-center text-6xl ${isLight ? "bg-gray-100" : isWarm ? "bg-amber-100" : "bg-slate-800"}`}>
                🍽️
              </div>
            )}
            {/* gradient on mobile only */}
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-linear-to-t from-black/50 to-transparent sm:hidden" />
            {p.isOnSale && (
              <span className="absolute top-3 left-3 inline-flex items-center rounded-full px-3 py-1 text-xs font-bold bg-red-500 text-white shadow-lg">
                {t("menu.on_sale_badge")}
              </span>
            )}
            {/* Close button on image */}
            <button
              onClick={onClose}
              className={`absolute top-3 right-3 w-8 h-8 rounded-full flex items-center justify-center transition-colors ${closeBtnCls}`}
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        )}

        {/* ── Content panel ── */}
        <div className="flex flex-col flex-1 min-h-0">

          {/* Close button when no image */}
          {!showImage && (
            <div className="flex items-center justify-between px-5 pt-4 shrink-0">
              {p.isOnSale ? (
                <span className="inline-flex items-center rounded-full px-3 py-1 text-xs font-bold bg-red-500 text-white">
                  {t("menu.on_sale_badge")}
                </span>
              ) : <span />}
              <button onClick={onClose} className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors ${closeBtnCls}`}>
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          )}

          {/* Scrollable content */}
          <div className="flex-1 overflow-y-auto px-5 pt-5 pb-2 space-y-3">
            <div>
              <h2 className="text-xl sm:text-2xl font-extrabold leading-snug">{p.name}</h2>
              {priceLabel && (
                <p className="text-2xl font-extrabold mt-1">{priceLabel}</p>
              )}
              {detailStock !== null && isLowStock(detailStock, (p as any).saleUnit) && (
                <p className="mt-1 text-sm font-semibold text-amber-500">{t("stock.last_units", { n: formatStock(detailStock, (p as any).saleUnit) })}</p>
              )}
            </div>

            {p.description && (
              <p className={`text-sm leading-relaxed ${textSub}`}>{p.description}</p>
            )}

            {(p.labels?.length ?? 0) > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {p.labels!.map((lbl) => <LabelBadge key={lbl} lbl={lbl} theme={theme} size="md" />)}
              </div>
            )}

            {(p.deliveryModes?.length ?? 0) > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {p.deliveryModes!.map((mode) => (
                  <span key={mode} className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium border ${modeBadge}`}>
                    {mode === "DELIVERY" ? t("menu.delivery_home") : mode === "PICKUP" ? t("menu.delivery_pickup") : t("menu.delivery_dinein")}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Footer sticky */}
          <div className={`px-5 py-4 border-t ${divider} flex items-center justify-between gap-3 shrink-0`}>
            {detailStock !== null && detailStock <= 0 ? (
              <>
                <span />
                <span className="rounded-xl border border-red-500/40 bg-red-500/10 px-6 py-3 text-sm font-bold text-red-500">
                  {t("stock.out")}
                </span>
              </>
            ) : qty === 0 ? (
              <>
                <span />
                <button
                  onClick={onAdd}
                  className="flex items-center gap-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-white px-6 py-3 text-sm font-bold shadow-lg shadow-emerald-500/20 transition-all active:scale-95"
                >
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
                  </svg>
                  {t("menu.add")}
                </button>
              </>
            ) : (
              <>
                <div className="flex items-center gap-2.5">
                  <button onClick={onRemove} className={`h-10 w-10 rounded-full flex items-center justify-center text-lg font-bold transition-colors ${btnMinus}`}>−</button>
                  <span className="w-7 text-center text-lg font-bold tabular-nums">{qty}</span>
                  <button onClick={onAdd} disabled={detailStock !== null && qty >= detailStock} className="h-10 w-10 rounded-full flex items-center justify-center text-lg font-bold bg-emerald-500 hover:bg-emerald-400 disabled:opacity-35 disabled:hover:bg-emerald-500 text-white transition-colors">+</button>
                </div>
                <button
                  onClick={onClose}
                  className={`text-xs font-semibold px-4 py-2 rounded-xl border ${isLight ? "border-gray-300 text-gray-600 hover:bg-gray-50" : isWarm ? "border-amber-300 text-amber-800 hover:bg-amber-100" : "border-slate-700 text-slate-300 hover:bg-slate-800"}`}
                >
                  {t("menu.done")}
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Main component ───────────────────────────────────────────────────────────

// ── Modal de configuración: cantidad (saleUnit) + sabores ─────────────────
function ConfigureProductModal({
  product,
  flavors,
  variantGroups = [],
  onClose,
  onConfirm,
  theme,
  currencySymbol,
}: {
  product: MenuProduct;
  flavors: import("./types").MenuFlavor[];
  variantGroups?: MenuVariantGroup[];
  onClose: () => void;
  onConfirm: (qty: number, selectedFlavors: string[], selectedVariants: Record<number, string[]>) => void;
  theme: Theme;
  currencySymbol: string;
}) {
  const { t } = useTranslation();
  const unit = ((product as any).saleUnit ?? "UNIT") as "UNIT" | "KG" | "G100" | "DOCENA";
  const allowFlavors = !!(product as any).allowFlavorSelection;
  const maxFlavors = Math.max(1, Number((product as any).maxFlavors ?? 1));
  const allowedCats: string[] = (product as any).flavorCategories ?? [];
  const imgSrc = resolveMediaUrl(product.imageUrl);

  const applicableFlavors = flavors.filter((f) => {
    if (!allowedCats || allowedCats.length === 0) return true;
    return f.category ? allowedCats.includes(f.category) : false;
  });

  const docLabel = t("menu.unit_doz");

  const presets =
    unit === "UNIT"
      ? [{ label: "1", value: 1 }, { label: "2", value: 2 }, { label: "3", value: 3 }, { label: "5", value: 5 }]
      : unit === "KG"
        ? [{ label: "¼ kg", value: 0.25 }, { label: "½ kg", value: 0.5 }, { label: "1 kg", value: 1 }, { label: "1½ kg", value: 1.5 }, { label: "2 kg", value: 2 }]
        : unit === "G100"
          ? [{ label: "100g", value: 1 }, { label: "200g", value: 2 }, { label: "300g", value: 3 }, { label: "500g", value: 5 }]
          : [{ label: `½ ${docLabel}`, value: 0.5 }, { label: `1 ${docLabel}`, value: 1 }, { label: `2 ${docLabel}`, value: 2 }];

  const step = unit === "KG" ? 0.05 : unit === "G100" ? 0.5 : unit === "DOCENA" ? 0.5 : 1;
  const min = step;

  const [qty, setQty] = useState<number>(presets[1]?.value ?? presets[0].value);
  const [selectedFlavors, setSelectedFlavors] = useState<string[]>([]);
  // groupId → opción(es) seleccionadas
  const [selectedVariants, setSelectedVariants] = useState<Record<number, string[]>>({});

  function toggleVariantOption(groupId: number, optName: string, multi: boolean) {
    setSelectedVariants((prev) => {
      const current = prev[groupId] ?? [];
      if (multi) {
        const next = current.includes(optName)
          ? current.filter((x) => x !== optName)
          : [...current, optName];
        return { ...prev, [groupId]: next };
      }
      // selección única: deseleccionar si ya estaba elegida
      return { ...prev, [groupId]: current.includes(optName) ? [] : [optName] };
    });
  }

  function toggleFlavor(name: string) {
    setSelectedFlavors((prev) => {
      if (prev.includes(name)) return prev.filter((x) => x !== name);
      if (prev.length >= maxFlavors) return prev;
      return [...prev, name];
    });
  }

  function fmtQty(q: number) {
    if (unit === "UNIT") return String(q);
    if (unit === "KG") return q < 1 ? `${Math.round(q * 1000)}g` : `${q.toLocaleString("es-AR", { maximumFractionDigits: 2 })} kg`;
    if (unit === "G100") return `${Math.round(q * 100)}g`;
    return q === 0.5 ? `½ ${docLabel}` : `${q} ${docLabel}`;
  }

  const unitPrice = product.price != null ? Number(product.price) : 0;
  const subtotal = Math.round(unitPrice * qty * 100) / 100;

  const isLight = theme === "light";
  const isWarm = theme === "warm";
  const cardBg = isLight ? "bg-white text-gray-900" : isWarm ? "bg-amber-50 text-amber-950" : "bg-slate-900 text-slate-100";
  const borderCol = isLight ? "border-gray-100" : isWarm ? "border-amber-200" : "border-slate-700/60";
  const textMuted = isLight ? "text-gray-500" : isWarm ? "text-amber-700" : "text-slate-400";
  const chipBase = isLight ? "border-gray-200 bg-gray-50 text-gray-700 hover:bg-gray-100" : isWarm ? "border-amber-200 bg-amber-100 text-amber-900 hover:bg-amber-200" : "border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700";
  const chipActive = "border-indigo-500 bg-indigo-600 text-white";
  const inputBg = isLight ? "bg-white border-gray-200 text-gray-900" : isWarm ? "bg-amber-100 border-amber-200 text-amber-900" : "bg-slate-800 border-slate-700 text-slate-100";
  const closeBtnCls = isLight ? "bg-gray-100 text-gray-500 hover:text-gray-900" : isWarm ? "bg-amber-100 text-amber-700 hover:text-amber-900" : "bg-slate-800 text-slate-400 hover:text-white";

  const flavorsRequired = allowFlavors && applicableFlavors.length > 0;
  const flavorsOk = !flavorsRequired || selectedFlavors.length > 0;
  const variantsOk = variantGroups.every((g) =>
    !g.required || (selectedVariants[g.id] ?? []).length > 0
  );
  const canConfirm = flavorsOk && variantsOk;
  const unitSuffix = unit === "KG" ? " /kg" : unit === "G100" ? " /100g" : unit === "DOCENA" ? " /doc" : "";

  return (
    <div className="anim-overlay fixed inset-0 z-60 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm" onClick={onClose}>
      <div
        className={`anim-sheet w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl ${cardBg} shadow-2xl flex flex-col overflow-hidden`}
        style={{ maxHeight: "92dvh" }}
        onClick={(e) => e.stopPropagation()}
      >

        {/* ── Header: product image (if any) + name/price + close ── */}
        {imgSrc ? (
          <div className="relative w-full h-52 shrink-0 overflow-hidden">
            <img src={imgSrc} alt={product.name} className="w-full h-full object-cover" />
            <div className="absolute inset-x-0 bottom-0 h-24 bg-linear-to-t from-black/70 to-transparent" />
            <div className="absolute bottom-0 inset-x-0 px-5 pb-4">
              <p className="text-white font-extrabold text-lg leading-snug drop-shadow">{product.name}</p>
              {unitPrice > 0 && (
                <p className="text-white/90 text-sm font-semibold drop-shadow">
                  {currencySymbol}{unitPrice.toLocaleString("es-AR")}{unitSuffix}
                </p>
              )}
            </div>
            <button
              onClick={onClose}
              className={`absolute top-3 right-3 w-8 h-8 rounded-full flex items-center justify-center transition-colors bg-white/20 backdrop-blur-sm text-white hover:bg-white/40`}
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        ) : (
          <div className={`flex items-start justify-between px-5 pt-5 pb-3 border-b ${borderCol} shrink-0`}>
            <div className="min-w-0">
              <h2 className="text-base font-extrabold leading-snug">{product.name}</h2>
              {unitPrice > 0 && (
                <p className={`text-sm font-semibold mt-0.5 ${textMuted}`}>
                  {currencySymbol}{unitPrice.toLocaleString("es-AR")}{unitSuffix}
                </p>
              )}
            </div>
            <button onClick={onClose} className={`ml-3 w-8 h-8 rounded-full flex items-center justify-center ${closeBtnCls} transition-colors`}>
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        )}

        {/* ── Scrollable body ── */}
        <div className="flex-1 overflow-y-auto">

          {/* Quantity section */}
          <div className={`px-5 py-4 border-b ${borderCol}`}>
            <p className={`text-xs font-bold uppercase tracking-widest mb-3 ${textMuted}`}>{t("menu.quantity_label")}</p>
            <div className="flex flex-wrap gap-2 mb-3">
              {presets.map(({ label, value }) => {
                const active = Math.abs(qty - value) < 0.001;
                return (
                  <button
                    key={label}
                    type="button"
                    onClick={() => setQty(value)}
                    className={`rounded-full border px-4 py-1.5 text-sm font-semibold transition-all ${active ? chipActive : chipBase}`}
                  >{label}</button>
                );
              })}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setQty((q) => Math.max(min, Math.round((q - step) * 100) / 100))}
                className={`w-10 h-10 rounded-xl border text-xl font-bold transition-colors ${inputBg}`}
              >−</button>
              <input
                type="number"
                min={min}
                step={step}
                value={qty}
                onChange={(e) => {
                  const n = Number(e.target.value);
                  if (Number.isFinite(n) && n >= min) setQty(Math.round(n * 100) / 100);
                }}
                className={`flex-1 rounded-xl border px-3 py-2.5 text-sm text-center font-mono outline-none focus:ring-2 focus:ring-indigo-500/40 ${inputBg}`}
              />
              <button
                type="button"
                onClick={() => setQty((q) => Math.round((q + step) * 100) / 100)}
                className={`w-10 h-10 rounded-xl border text-xl font-bold transition-colors ${inputBg}`}
              >+</button>
              <span className={`text-sm font-medium w-14 text-right ${textMuted}`}>{fmtQty(qty)}</span>
            </div>
          </div>

          {/* Flavors section — Rappi style list */}
          {allowFlavors && (
            <div>
              {/* Section header */}
              <div className={`flex items-start justify-between px-5 py-3.5 border-b ${borderCol}`}>
                <div>
                  <p className="font-extrabold text-base">{maxFlavors === 1 ? t("menu.choose_flavor_one") : t("menu.choose_flavors_n", { n: maxFlavors })}</p>
                  <p className={`text-xs mt-0.5 ${textMuted}`}>
                    {t("menu.flavors_selected", { count: selectedFlavors.length, max: maxFlavors })}
                  </p>
                </div>
                {flavorsRequired && (
                  <span className="rounded-full bg-orange-500 text-white text-[11px] font-bold px-2.5 py-1 shrink-0 mt-0.5">
                    {t("menu.required")}
                  </span>
                )}
              </div>

              {/* Flavor rows */}
              {applicableFlavors.length === 0 ? (
                <p className={`px-5 py-4 text-sm ${textMuted}`}>{t("menu.no_flavors_loaded")}</p>
              ) : (
                <div>
                  {applicableFlavors.map((f, idx) => {
                    const on = selectedFlavors.includes(f.name);
                    const disabled = !on && selectedFlavors.length >= maxFlavors;
                    return (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => !disabled && toggleFlavor(f.name)}
                        disabled={disabled}
                        className={`w-full flex items-center justify-between px-5 py-3.5 border-b ${borderCol} transition-colors ${
                          on
                            ? (isLight ? "bg-emerald-50" : isWarm ? "bg-emerald-50" : "bg-emerald-900/20")
                            : disabled
                              ? "opacity-40 cursor-not-allowed"
                              : (isLight ? "hover:bg-gray-50" : isWarm ? "hover:bg-amber-50/80" : "hover:bg-slate-800/50")
                        }`}
                      >
                        <span className={`text-sm font-medium ${on ? "font-semibold" : ""}`}>{f.name}</span>
                        {on ? (
                          <span className="w-7 h-7 rounded-full bg-emerald-500 flex items-center justify-center shrink-0">
                            <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                            </svg>
                          </span>
                        ) : (
                          <span className={`w-7 h-7 rounded-full border-2 flex items-center justify-center shrink-0 ${
                            disabled ? "border-gray-300" : "border-emerald-500"
                          }`}>
                            <svg className={`w-3.5 h-3.5 ${disabled ? "text-gray-300" : "text-emerald-500"}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
                            </svg>
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* ── Grupos de variantes ── */}
        {variantGroups.length > 0 && (
          <div className={`px-5 pb-3 space-y-4 border-t ${borderCol} pt-4`}>
            {variantGroups.map((g) => {
              const selected = selectedVariants[g.id] ?? [];
              return (
                <div key={g.id}>
                  <p className={`text-xs font-bold mb-2 ${textMuted}`}>
                    {g.name}
                    {g.required && <span className="ml-1 text-red-400">*</span>}
                    {g.multiSelect && <span className="ml-1 opacity-50">{t("menu.multi_select_hint")}</span>}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {g.options.map((opt) => {
                      const on = selected.includes(opt.name);
                      return (
                        <button
                          key={opt.id}
                          onClick={() => toggleVariantOption(g.id, opt.name, g.multiSelect)}
                          className={`px-3 py-1.5 rounded-full border text-xs font-semibold transition-colors ${
                            on ? chipActive : chipBase
                          }`}
                        >
                          {opt.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* ── Footer: subtotal + add button ── */}
        <div className={`px-5 py-4 border-t ${borderCol} flex items-center justify-between gap-3 shrink-0`}>
          <div>
            <p className={`text-xs ${textMuted}`}>{t("menu.subtotal")}</p>
            <p className="text-lg font-extrabold tabular-nums">{currencySymbol}{subtotal.toLocaleString("es-AR")}</p>
          </div>
          <button
            onClick={() => onConfirm(qty, selectedFlavors, selectedVariants)}
            disabled={!canConfirm || qty < min}
            className="rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 disabled:cursor-not-allowed px-6 py-3 text-sm font-bold text-white shadow-lg shadow-emerald-500/20 transition-all active:scale-95"
          >
            {t("menu.add_to_cart")}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function PublicMenuClient({
  slug,
  business,
  waBase,
  superCategories = [],
  categories,
  ungroupedProducts,
  flavors = [],
  promotions = [],
  variantGroups = [],
}: {
  slug: string;
  business: MenuBusiness & { [key: string]: any };
  waBase: string | null;
  superCategories?: import("./types").MenuSuperCategory[];
  categories: MenuCategory[];
  ungroupedProducts: MenuProduct[];
  flavors?: import("./types").MenuFlavor[];
  promotions?: MenuPromotion[];
  variantGroups?: MenuVariantGroup[];
}) {
  const { t: tr } = useTranslation();
  const tracked = useRef(false);
  const tabsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (tracked.current || !slug) return;
    tracked.current = true;
    // El QR impreso apunta a /m/<slug>?src=qr: ese parámetro es lo único que
    // distingue un escaneo de una visita por link, redes o dirección tipeada.
    const esQr = new URLSearchParams(window.location.search).get("src") === "qr";
    fetch(`${API_BASE}/api/analytics/menu-view/${slug}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ source: esQr ? "QR" : "DIRECT" }),
    }).catch(() => {});
  }, [slug]);

  // ── Cart persistente (localStorage, expira a las 4 h) ──
  const CART_TTL_MS = 4 * 60 * 60 * 1000;
  const cartKey = `nuvio_cart_${slug}`;

  function loadPersistedCart(): CartItem[] {
    try {
      const raw = localStorage.getItem(cartKey);
      if (!raw) return [];
      const { ts, items } = JSON.parse(raw) as { ts: number; items: CartItem[] };
      if (Date.now() - ts > CART_TTL_MS) { localStorage.removeItem(cartKey); return []; }
      // Filtrar líneas de productos que ya no existen en el menú actual
      const validIds = new Set([
        ...categories.flatMap((c) => [...(c.products ?? []), ...(c.sections ?? []).flatMap((s) => s.products ?? [])]),
        ...superCategories.flatMap((sc) => sc.categories.flatMap((c) => [...(c.products ?? []), ...(c.sections ?? []).flatMap((s) => s.products ?? [])])),
        ...ungroupedProducts,
      ].map((p) => p.id));
      return items.filter((i) => validIds.has(i.id));
    } catch { return []; }
  }

  // Categoría de cada producto: las promos por categoría la necesitan en el carrito.
  const productCategory = useMemo(() => {
    const map: Record<number, number | null> = {};
    const all = [
      ...categories.flatMap((c) => [...(c.products ?? []), ...(c.sections ?? []).flatMap((s) => s.products ?? [])]),
      ...superCategories.flatMap((sc) => sc.categories.flatMap((c) => [...(c.products ?? []), ...(c.sections ?? []).flatMap((s) => s.products ?? [])])),
      ...ungroupedProducts,
    ];
    for (const p of all) map[p.id] = p.categoryId ?? null;
    return map;
  }, [categories, superCategories, ungroupedProducts]);

  // Stock de cada producto (null = ilimitado).
  const productStock = useMemo(() => {
    const map: Record<number, number | null> = {};
    const all = [
      ...categories.flatMap((c) => [...(c.products ?? []), ...(c.sections ?? []).flatMap((s) => s.products ?? [])]),
      ...superCategories.flatMap((sc) => sc.categories.flatMap((c) => [...(c.products ?? []), ...(c.sections ?? []).flatMap((s) => s.products ?? [])])),
      ...ungroupedProducts,
    ];
    for (const p of all) map[p.id] = parseStock(p.stock);
    return map;
  }, [categories, superCategories, ungroupedProducts]);

  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartHydrated, setCartHydrated] = useState(false);

  // Un carrito guardado puede tener más de lo que hoy queda: se recorta, y las
  // líneas de productos agotados se quitan.
  function clampCartToStock(items: CartItem[]): CartItem[] {
    const left: Record<number, number> = {};
    const out: CartItem[] = [];
    for (const item of items) {
      const st = productStock[item.id];
      if (st === null || st === undefined) { out.push(item); continue; }
      const avail = left[item.id] ?? st;
      const qty = Math.min(item.qty, avail);
      left[item.id] = Math.max(0, Math.round((avail - qty) * 100) / 100);
      if (qty > 0) out.push({ ...item, qty });
    }
    return out;
  }

  // Cuánto más se puede agregar de un producto (todas sus líneas del carrito
  // juntas, con o sin sabores). Infinity = stock ilimitado.
  function remainingStock(productId: number, inCart: CartItem[] = cart): number {
    const st = productStock[productId];
    if (st === null || st === undefined) return Infinity;
    const used = inCart.filter((i) => i.id === productId).reduce((s, i) => s + i.qty, 0);
    return Math.max(0, Math.round((st - used) * 100) / 100);
  }
  const [cartOpen, setCartOpen] = useState(false);

  // Hidratar carrito desde localStorage tras el mount (evita hydration mismatch SSR)
  useEffect(() => {
    setCart(clampCartToStock(loadPersistedCart()));
    setCartHydrated(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Persistir carrito en cada cambio (solo después de hidratar para no pisar el storage con [])
  useEffect(() => {
    if (!cartHydrated) return;
    try {
      if (cart.length === 0) { localStorage.removeItem(cartKey); return; }
      localStorage.setItem(cartKey, JSON.stringify({ ts: Date.now(), items: cart }));
    } catch {}
  }, [cart, cartHydrated]);

  // ── Product detail modal ──
  const [detailProduct, setDetailProduct] = useState<MenuProduct | null>(null);

  // ── Modal de configuración (cantidad / sabores) ──
  const [configProduct, setConfigProduct] = useState<{ p: MenuProduct; categoryName?: string; pVariantGroups: MenuVariantGroup[] } | null>(null);

  const cartCount = cart.reduce((s, i) => s + i.qty, 0);

  // Construye una clave única por combinación producto+sabores+variantes.
  function buildLineKey(productId: number, flavors?: string[], variants?: Record<number, string[]>): string {
    let key = flavors && flavors.length > 0
      ? `p:${productId}|f:${[...flavors].sort().join("/")}`
      : `p:${productId}`;
    if (variants && Object.keys(variants).length > 0) {
      const vParts = Object.entries(variants)
        .sort(([a], [b]) => Number(a) - Number(b))
        .map(([gId, opts]) => `${gId}:${[...opts].sort().join(",")}`);
      key += `|v:${vParts.join("|")}`;
    }
    return key;
  }

  function addToCart(p: MenuProduct, opts?: { qty?: number; flavors?: string[]; variants?: Record<number, string[]>; categoryName?: string }) {
    const flavors = opts?.flavors;
    const variants = opts?.variants;
    let qty = opts?.qty ?? 1;
    const lineKey = buildLineKey(p.id, flavors, variants);

    // No se puede pedir más de lo que hay en stock.
    const left = remainingStock(p.id);
    if (left <= 0) {
      notify.info(productStock[p.id] === 0 ? tr("stock.out_toast", { name: p.name }) : tr("stock.max_reached_toast", { name: p.name }));
      return;
    }
    if (qty > left) {
      qty = left;
      notify.info(tr("stock.only_left_toast", { n: formatStock(left, (p as any).saleUnit), name: p.name }));
    }

    setCart((prev) => {
      const existing = prev.find((item) => item.lineKey === lineKey);
      if (existing) {
        return prev.map((item) => item.lineKey === lineKey ? { ...item, qty: item.qty + qty } : item);
      }
      const newItem: CartItem = {
        lineKey,
        id: p.id,
        name: p.name,
        price: p.price != null ? Number(p.price) : null,
        qty,
        saleUnit: (p as any).saleUnit ?? "UNIT",
        flavors: flavors && flavors.length > 0 ? flavors : undefined,
        variants: variants && Object.keys(variants).length > 0 ? variants : undefined,
        categoryName: opts?.categoryName,
      };
      return [...prev, newItem];
    });
  }

  // Quita 1 unidad de venta. Si el producto es por kg/100g/docena, baja por el step.
  function removeFromCartByLine(lineKey: string) {
    setCart((prev) => {
      const existing = prev.find((item) => item.lineKey === lineKey);
      if (!existing) return prev;
      const unit = existing.saleUnit ?? "UNIT";
      const step = unit === "KG" ? 0.25 : unit === "G100" ? 1 : unit === "DOCENA" ? 0.5 : 1;
      const next = existing.qty - step;
      if (next <= 0) return prev.filter((item) => item.lineKey !== lineKey);
      return prev.map((item) => item.lineKey === lineKey ? { ...item, qty: Math.round(next * 100) / 100 } : item);
    });
  }

  // Para los productos simples (UNIT sin sabores), incrementa la línea por defecto.
  function addOneByLine(lineKey: string) {
    const line = cart.find((i) => i.lineKey === lineKey);
    if (line) {
      const unit = line.saleUnit ?? "UNIT";
      const step = unit === "KG" ? 0.25 : unit === "G100" ? 1 : unit === "DOCENA" ? 0.5 : 1;
      if (remainingStock(line.id) < step) {
        notify.info(tr("stock.max_reached_toast", { name: line.name }));
        return;
      }
    }
    setCart((prev) => prev.map((item) => {
      if (item.lineKey !== lineKey) return item;
      const unit = item.saleUnit ?? "UNIT";
      const step = unit === "KG" ? 0.25 : unit === "G100" ? 1 : unit === "DOCENA" ? 0.5 : 1;
      return { ...item, qty: Math.round((item.qty + step) * 100) / 100 };
    }));
  }

  // Compat: antes el botón "+" del card pasaba un id. Ahora la línea base de un
  // producto sin sabores es lineKey="p:<id>".
  function removeFromCart(id: number) {
    removeFromCartByLine(`p:${id}`);
  }

  function getQty(id: number): number {
    // Cantidad agregada del producto en líneas sin sabores (la "default")
    return cart.find((item) => item.lineKey === `p:${id}`)?.qty ?? 0;
  }

  function getProductVariantGroups(p: MenuProduct): MenuVariantGroup[] {
    const ids: number[] = (p as any).variantGroupIds ?? [];
    return variantGroups.filter((g) => ids.includes(g.id));
  }

  function productNeedsConfig(p: MenuProduct): boolean {
    const unit = (p as any).saleUnit ?? "UNIT";
    if (unit !== "UNIT") return true;
    if ((p as any).allowFlavorSelection) return true;
    if (getProductVariantGroups(p).length > 0) return true;
    return false;
  }

  // Handler central: si requiere config abre el modal; si no, suma directo.
  function handleAddProduct(p: MenuProduct, opts?: { categoryName?: string }) {
    if (productNeedsConfig(p)) {
      setConfigProduct({ p, categoryName: opts?.categoryName, pVariantGroups: getProductVariantGroups(p) });
      return;
    }
    addToCart(p, opts);
  }

  // ── Theme & UI state ──
  // Super cat open key: use large negative to avoid collision with cat ids
  const scKey = (scId: number) => -(scId + 10000);

  const [open, setOpen] = useState<Record<number, boolean>>(() => {
    const initial: Record<number, boolean> = {};
    superCategories.forEach((sc, idx) => { initial[scKey(sc.id)] = idx === 0; });
    if (superCategories.length === 0) categories.forEach((c, idx) => (initial[c.id] = idx === 0));
    if (ungroupedProducts.length) initial[-1] = true;
    return initial;
  });

  const [searchQuery, setSearchQuery] = useState("");
  const [activeFilters, setActiveFilters] = useState<Set<string>>(new Set());

  function toggleFilter(f: string) {
    setActiveFilters((prev) => {
      const next = new Set(prev);
      if (next.has(f)) next.delete(f); else next.add(f);
      return next;
    });
  }

  const { allLabels, hasOnSale, hasFeatured } = useMemo(() => {
    const labels = new Set<string>();
    let sale = false;
    let feat = false;
    const scan = (p: MenuProduct) => {
      (p.labels ?? []).forEach((l) => labels.add(l));
      if ((p as any).isOnSale) sale = true;
      if ((p as any).isFeatured) feat = true;
    };
    const scanCat = (cat: MenuCategory) => {
      cat.products.forEach(scan);
      cat.sections?.forEach((s) => s.products.forEach(scan));
    };
    superCategories.forEach((sc) => sc.categories.forEach(scanCat));
    categories.forEach(scanCat);
    ungroupedProducts.forEach(scan);
    return { allLabels: [...labels].sort(), hasOnSale: sale, hasFeatured: feat };
  }, [superCategories, categories, ungroupedProducts]);

  function productMatchesFilters(p: MenuProduct): boolean {
    if (activeFilters.size === 0) return true;
    for (const f of activeFilters) {
      if (f === "__sale__" && !(p as any).isOnSale) return false;
      if (f === "__featured__" && !(p as any).isFeatured) return false;
      if (f !== "__sale__" && f !== "__featured__" && !(p.labels ?? []).includes(f)) return false;
    }
    return true;
  }

  const defaultTheme = useMemo(() => {
    const config = (business as any).menuConfig;
    // Si el negocio eligió "Personalizado" como default, elegimos la base (dark/light)
    // según la luminosidad del color principal para que tabs/inputs/cards combinen.
    if (config?.defaultCustom === true) {
      const hex = String(config.primaryColor || "#0f172a").replace("#", "");
      const h = hex.length === 3 ? hex.split("").map((c: string) => c + c).join("") : hex;
      const bigint = parseInt(h, 16);
      if (!Number.isNaN(bigint)) {
        const r = (bigint >> 16) & 255;
        const g = (bigint >> 8) & 255;
        const b = bigint & 255;
        const lum = (r * 299 + g * 587 + b * 114) / 1000;
        return lum >= 160 ? "light" : "dark";
      }
    }
    if (config && typeof config === "object" && config.theme) return config.theme as Theme;
    return "dark";
  }, [business]);

  const menuConfigRaw = (business as any).menuConfig || {};
  const defaultCustom = menuConfigRaw?.defaultCustom === true;

  const [theme, setTheme] = useState<Theme>(defaultTheme);
  const [customBg, setCustomBg] = useState(defaultCustom);
  const [customAll, setCustomAll] = useState(defaultCustom);
  const [customCard, setCustomCard] = useState(defaultCustom);
  const [customSecondary, setCustomSecondary] = useState(defaultCustom);

  const allOpen = useMemo(() => {
    const scAll = superCategories.length ? superCategories.every((sc) => open[scKey(sc.id)] === true) : true;
    const catAll = categories.length ? categories.every((c) => open[c.id] === true) : true;
    const otherAll = ungroupedProducts.length ? open[-1] === true : true;
    return scAll && catAll && otherAll;
  }, [superCategories, categories, open, ungroupedProducts.length]);

  function filterCategory(cat: MenuCategory, query: string) {
    const keep = (p: MenuProduct) =>
      (query === "" || p.name.toLowerCase().includes(query)) && productMatchesFilters(p);
    return {
      ...cat,
      sections: cat.sections?.map((s) => ({ ...s, products: s.products.filter(keep) })).filter((s) => s.products.length > 0),
      products: cat.products.filter(keep),
    };
  }

  const filteredSuperCategories = useMemo(() => {
    const query = searchQuery.toLowerCase().trim();
    if (!query && activeFilters.size === 0) return superCategories;
    return superCategories
      .map((sc) => ({
        ...sc,
        categories: sc.categories
          .map((c) => filterCategory(c, query))
          .filter((c) => (c.sections && c.sections.length > 0) || c.products.length > 0),
      }))
      .filter((sc) => sc.categories.length > 0);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [superCategories, searchQuery, activeFilters]);

  const filteredCategories = useMemo(() => {
    const query = searchQuery.toLowerCase().trim();
    if (!query && activeFilters.size === 0) return categories;
    return categories
      .map((cat) => filterCategory(cat, query))
      .filter((c) => (c.sections && c.sections.length > 0) || c.products.length > 0);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [categories, searchQuery, activeFilters]);

  const filteredUngrouped = useMemo(() => {
    const query = searchQuery.toLowerCase().trim();
    if (!query && activeFilters.size === 0) return ungroupedProducts;
    return ungroupedProducts.filter((p) =>
      (query === "" || p.name.toLowerCase().includes(query)) && productMatchesFilters(p)
    );
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ungroupedProducts, searchQuery, activeFilters]);

  function toggleCat(id: number) {
    setOpen((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  // Mapeo category.id → super-category.id (para abrir el super-cat al clickear un tab de categoría)
  const catToSuperCat = useMemo(() => {
    const m = new Map<number, number>();
    superCategories.forEach((sc) => sc.categories.forEach((c) => m.set(c.id, sc.id)));
    return m;
  }, [superCategories]);

  function goToCat(catId: number) {
    const scId = catToSuperCat.get(catId);
    setOpen((prev) => {
      const next = { ...prev };
      if (scId !== undefined) next[scKey(scId)] = true;
      next[catId] = true;
      return next;
    });
    requestAnimationFrame(() => requestAnimationFrame(() => {
      document.getElementById(`cat-${catId}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
    }));
  }

  function goToUngrouped() {
    setOpen((prev) => ({ ...prev, [-1]: true }));
    requestAnimationFrame(() => requestAnimationFrame(() => {
      document.getElementById("cat-ungrouped")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }));
  }

  // Drag-to-scroll en los tabs (desktop): mantener apretado y arrastrar
  const tabDrag = useRef({ isDown: false, startX: 0, startScroll: 0, moved: false });
  function onTabsMouseDown(e: React.MouseEvent<HTMLDivElement>) {
    const el = tabsRef.current;
    if (!el) return;
    tabDrag.current = {
      isDown: true,
      startX: e.pageX - el.offsetLeft,
      startScroll: el.scrollLeft,
      moved: false,
    };
  }
  function onTabsMouseMove(e: React.MouseEvent<HTMLDivElement>) {
    const el = tabsRef.current;
    const s = tabDrag.current;
    if (!el || !s.isDown) return;
    const x = e.pageX - el.offsetLeft;
    const walk = x - s.startX;
    if (Math.abs(walk) > 5) s.moved = true;
    el.scrollLeft = s.startScroll - walk;
  }
  function onTabsMouseEnd() {
    tabDrag.current.isDown = false;
  }
  function onTabsClickCapture(e: React.MouseEvent<HTMLDivElement>) {
    if (tabDrag.current.moved) {
      e.preventDefault();
      e.stopPropagation();
      tabDrag.current.moved = false;
    }
  }

  function setAll(nextOpen: boolean) {
    const m: Record<number, boolean> = {};
    superCategories.forEach((sc) => (m[scKey(sc.id)] = nextOpen));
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
      // Sólo si hay canción Y está activada: apagarla desde el panel no borra
      // el archivo, así el dueño la puede prender de nuevo sin volver a subirla.
      musicUrl: info.menuConfig?.music?.enabled !== false ? (info.menuConfig?.music?.url || null) : null,
      // Apagado salvo que el dueño lo haya prendido explícitamente.
      spotifyUrl: info.menuConfig?.spotify?.enabled === true ? (info.menuConfig?.spotify?.url || null) : null,
      // Cinta de anuncios: apagada salvo que el dueño la prenda y cargue algo.
      // Cada aviso puede ser texto, imagen o las dos cosas. El formato viejo
      // (solo strings) lo normaliza la propia cinta.
      anuncios: (info.menuConfig?.announcements?.enabled === true
        ? (info.menuConfig?.announcements?.items ?? [])
        : []) as AnuncioEntrada[],
      anunciosTamano: (info.menuConfig?.announcements?.size ?? "md") as TamanoCinta,
      // Vacío = sigue al color principal del menú.
      anunciosColor: (info.menuConfig?.announcements?.color || "") as string,
      anunciosPopup: (info.menuConfig?.announcements?.popup || "off") as MomentoPopup,
      orderDateEnabled: info.menuConfig?.orderDateEnabled === true,
      defaultCustom: info.menuConfig?.defaultCustom === true,
      productImageMode: (info.menuConfig?.productImageMode as "auto" | "all" | "none") || "auto",
      categoryImageMode: (info.menuConfig?.categoryImageMode as "auto" | "all" | "none") || "auto",
      cartOrderModes:
        Array.isArray(info.menuConfig?.cartOrderModes) && info.menuConfig.cartOrderModes.length > 0
          ? (info.menuConfig.cartOrderModes as string[])
          : ["takeaway", "delivery", "dinein", "custom"],
      cartEnabled: info.menuConfig?.cartEnabled !== false,
      checkoutFields: activeFields(normalizeCheckoutForm(info.menuConfig?.checkoutForm)),
    };
  }, [business]);

  const featuredProducts = useMemo(() => {
    const all: MenuProduct[] = [];
    const addFromCat = (cat: MenuCategory) => {
      cat.sections?.forEach((s) => s.products.forEach((p) => { if ((p as any).isFeatured && (p as any).isAvailable !== false) all.push(p); }));
      cat.products.forEach((p) => { if ((p as any).isFeatured && (p as any).isAvailable !== false) all.push(p); });
    };
    superCategories.forEach((sc) => sc.categories.forEach(addFromCat));
    categories.forEach(addFromCat);
    ungroupedProducts.forEach((p) => { if ((p as any).isFeatured && (p as any).isAvailable !== false) all.push(p); });
    return all;
  }, [superCategories, categories, ungroupedProducts]);

  function getContrastColor(hex?: string) {
    if (!hex) return "#ffffff";
    const h = hex.replace("#", "");
    const bigint = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h, 16);
    const r = (bigint >> 16) & 255;
    const g = (bigint >> 8) & 255;
    const b = bigint & 255;
    return (r * 299 + g * 587 + b * 114) / 1000 >= 128 ? "#000000" : "#ffffff";
  }

  const themeClasses = {
    dark: { bg: "bg-slate-950", text: "text-slate-100", card: "bg-slate-900/50 border-slate-800", button: "bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800", input: "bg-slate-800/80 border-slate-700 text-white placeholder-slate-500", divider: "divide-slate-800", sectionHeader: "bg-slate-800/40 border-slate-700", footer: "border-slate-800" },
    light: { bg: "bg-gray-50", text: "text-gray-900", card: "bg-white border-gray-200", button: "bg-white border-gray-300 text-gray-700 hover:bg-gray-50", input: "bg-white border-gray-300 text-gray-900 placeholder-gray-400", divider: "divide-gray-100", sectionHeader: "bg-gray-50 border-gray-200", footer: "border-gray-200" },
    warm: { bg: "bg-amber-50", text: "text-amber-950", card: "bg-white border-amber-200", button: "bg-amber-100 border-amber-300 text-amber-900 hover:bg-amber-200", input: "bg-white border-amber-300 text-amber-900 placeholder-amber-400", divider: "divide-amber-100", sectionHeader: "bg-amber-50 border-amber-200", footer: "border-amber-200" },
  };

  // Sobre fondo claro, las opacidades bajas se vuelven ilegibles: el texto gris
  // al 50% sobre blanco casi desaparece. En oscuro, en cambio, la opacidad baja
  // es lo que da la jerarquía, así que estos ajustes van SOLO en modo claro.
  const esFondoClaro = theme === "light";

  const primaryColor = businessInfo.primaryColor || "#16a34a";
  const primaryTextColor = getContrastColor(primaryColor);
  const cardColor = businessInfo.cardColor || "#0f172a";
  const cardTextColor = getContrastColor(cardColor);
  const secondaryColor = businessInfo.secondaryColor || "#10b981";
  const secondaryTextColor = getContrastColor(secondaryColor);

  // Base theme ideal para el modo Personalizado: claro si el primaryColor es luminoso.
  const customBaseTheme = useMemo<Theme>(() => {
    const hex = primaryColor.replace("#", "");
    const h = hex.length === 3 ? hex.split("").map((c: string) => c + c).join("") : hex;
    const bigint = parseInt(h, 16);
    if (Number.isNaN(bigint)) return "dark";
    const r = (bigint >> 16) & 255;
    const g = (bigint >> 8) & 255;
    const b = bigint & 255;
    const lum = (r * 299 + g * 587 + b * 114) / 1000;
    return lum >= 160 ? "light" : "dark";
  }, [primaryColor]);

  const menuConfigVersion = useMemo(() => { try { return JSON.stringify((business as any).menuConfig || {}); } catch { return ""; } }, [business]);

  useEffect(() => {
    setCustomBg(customAll);
    setCustomCard(customAll);
    setCustomSecondary(customAll);
    // Cuando se activa Personalizado, alineamos la base (claro/oscuro) al color principal.
    if (customAll) setTheme(customBaseTheme);
  }, [customAll, customBaseTheme]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const key = `nuvio_menu_toggles_${business.id}`;
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      // Solo restaurar theme — customAll siempre arranca en false para respetar el default del negocio
      if (parsed?.menuConfigVersion === menuConfigVersion && parsed.theme) {
        setTheme(parsed.theme as Theme);
      }
    } catch { /* ignore */ }
  }, [business.id, menuConfigVersion]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const key = `nuvio_menu_toggles_${business.id}`;
    try {
      localStorage.setItem(key, JSON.stringify({ menuConfigVersion, theme, updatedAt: Date.now() }));
    } catch { /* ignore */ }
  }, [business.id, menuConfigVersion, theme]);

  const t = themeClasses[theme];

  const [waTop, setWaTop] = useState<string | null>(null);

  useEffect(() => {
    if (!waBase) return;
    const text = `Hola! Quiero hacer un pedido en ${business.name}.\nMenú: ${window.location.href}`;
    setWaTop(buildWaLink(waBase, text));
  }, [waBase, business.name]);

  // ── Render ──────────────────────────────────────────────────────────────────

  return (
    <div
      className={`min-h-screen ${t.bg} ${t.text}`}
      style={customBg ? { backgroundColor: primaryColor, color: primaryTextColor } : undefined}
    >
      {/* Product detail modal */}
      {detailProduct && (
        <ProductDetailModal
          p={detailProduct}
          qty={getQty(detailProduct.id)}
          onAdd={() => {
            const p = detailProduct;
            if (productNeedsConfig(p)) {
              setDetailProduct(null);
              setConfigProduct({ p, pVariantGroups: getProductVariantGroups(p) });
            } else {
              addToCart(p);
            }
          }}
          onRemove={() => removeFromCart(detailProduct.id)}
          onClose={() => setDetailProduct(null)}
          theme={theme}
          currencySymbol={businessInfo.currencySymbol}
          imageMode={businessInfo.productImageMode}
        />
      )}

      {/* Cart drawer — solo si cartEnabled */}
      {businessInfo.cartEnabled && cartOpen && (
        <CartDrawer
          cart={cart}
          onAdd={(id) => {
            const item = cart.find((i) => i.id === id);
            if (item) addOneByLine(item.lineKey);
          }}
          onRemove={(id) => {
            const item = cart.find((i) => i.id === id);
            if (item) removeFromCartByLine(item.lineKey);
          }}
          onClose={() => setCartOpen(false)}
          onClear={() => setCart([])}
          waBase={waBase}
          businessName={business.name}
          currencySymbol={businessInfo.currencySymbol}
          dateEnabled={businessInfo.orderDateEnabled}
          availableModes={businessInfo.cartOrderModes as OrderMode[]}
          theme={theme}
          promotions={promotions}
          businessSlug={slug}
          productCategory={productCategory}
          checkoutFields={businessInfo.checkoutFields}
          canAddMore={(item) => {
            const unit = item.saleUnit ?? "UNIT";
            const step = unit === "KG" ? 0.25 : unit === "G100" ? 1 : unit === "DOCENA" ? 0.5 : 1;
            return remainingStock(item.id) >= step;
          }}
        />
      )}

      <div className="mx-auto max-w-6xl px-4 pt-8">

        {/* ── Header ── */}
        <header className="space-y-4 pb-8">
          {/* Hero banner */}
          <div
            className="relative w-full rounded-2xl overflow-hidden"
            style={{
              background: customBg
                ? `linear-gradient(160deg, ${primaryColor}dd 0%, ${primaryColor}88 100%)`
                : theme === "light"
                ? `linear-gradient(160deg, ${primaryColor}22 0%, ${primaryColor}08 100%)`
                : `linear-gradient(160deg, ${primaryColor}55 0%, ${primaryColor}18 100%)`,
              border: `1px solid ${primaryColor}33`,
            }}
          >
            <div className="flex flex-col items-center px-6 py-8 gap-3 text-center">
              {businessInfo.logo && (
                <img
                  src={businessInfo.logo}
                  alt={business.name}
                  className="h-24 w-auto max-w-32 object-contain rounded-2xl shadow-2xl ring-2 ring-white/20"
                />
              )}
              <div>
                <h1 className="text-3xl font-extrabold tracking-tight leading-tight">{business.name}</h1>
                {businessInfo.description && (
                  <p className={`text-sm leading-relaxed mt-1 max-w-sm mx-auto ${esFondoClaro ? "opacity-95" : "opacity-70"}`}>{businessInfo.description}</p>
                )}
                {business.address && (
                  <p className={`text-xs flex items-center justify-center gap-1 mt-2 ${esFondoClaro ? "opacity-80" : "opacity-50"}`}>
                    <span>📍</span>{business.address}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Social links */}
          {(businessInfo.instagram || businessInfo.facebook || businessInfo.website || businessInfo.telegram || businessInfo.twitterX || businessInfo.contactEmail) && (
            <div className="flex flex-wrap gap-2">
              {businessInfo.instagram && (
                <a href={businessInfo.instagram.startsWith("http") ? businessInfo.instagram : `https://instagram.com/${businessInfo.instagram.replace("@", "")}`} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-medium bg-white/10 hover:bg-white/20 transition-colors">
                  <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24"><path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z"/></svg>
                  Instagram
                </a>
              )}
              {businessInfo.facebook && (
                <a href={businessInfo.facebook.startsWith("http") ? businessInfo.facebook : `https://facebook.com/${businessInfo.facebook}`} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-medium bg-white/10 hover:bg-white/20 transition-colors">
                  <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24"><path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/></svg>
                  Facebook
                </a>
              )}
              {businessInfo.twitterX && (
                <a href={businessInfo.twitterX.startsWith("http") ? businessInfo.twitterX : `https://x.com/${businessInfo.twitterX.replace("@", "")}`} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-medium bg-white/10 hover:bg-white/20 transition-colors">
                  <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>
                  Twitter / X
                </a>
              )}
              {businessInfo.telegram && (
                <a href={businessInfo.telegram.startsWith("http") ? businessInfo.telegram : `https://t.me/${businessInfo.telegram.replace("@", "")}`} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-medium bg-white/10 hover:bg-white/20 transition-colors">
                  <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24"><path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z"/></svg>
                  Telegram
                </a>
              )}
              {businessInfo.contactEmail && (
                <a href={`mailto:${businessInfo.contactEmail}`} className="flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-medium bg-white/10 hover:bg-white/20 transition-colors">
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"/></svg>
                  Email
                </a>
              )}
              {businessInfo.website && (
                <a href={businessInfo.website!.startsWith("http") ? businessInfo.website! : `https://${businessInfo.website}`} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-medium bg-white/10 hover:bg-white/20 transition-colors">
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9"/></svg>
                  {tr("menu.website")}
                </a>
              )}
            </div>
          )}

          {/* Controls row */}
          <div className="flex flex-wrap items-center gap-2">
            {waTop && (
              <a
                href={waTop}
                target="_blank"
                rel="noreferrer"
                className={customSecondary
                  ? "inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition-colors"
                  : `inline-flex items-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2 text-sm text-white transition-colors ${esFondoClaro ? "font-bold" : "font-medium"}`}
                style={customSecondary ? { backgroundColor: secondaryColor, color: secondaryTextColor } : undefined}
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>
                {tr("menu.order_whatsapp")}
              </a>
            )}

            <button onClick={() => setAll(!allOpen)} className={`inline-flex items-center justify-center rounded-xl border px-4 py-2 text-sm ${t.button} transition-colors`}>
              {allOpen ? tr("menu.collapse_all") : tr("menu.expand_all")}
            </button>

            <div className="flex gap-1">
              {([
                { th: "dark" as const, icon: "🌙", label: tr("menu.theme_dark") },
                { th: "light" as const, icon: "☀️", label: tr("menu.theme_light") },
              ]).map(({ th, icon, label }) => (
                <button
                  key={th}
                  onClick={() => { setTheme(th); setCustomAll(false); setCustomBg(false); setCustomCard(false); setCustomSecondary(false); }}
                  className={`flex items-center gap-1 px-4 py-2 rounded-xl border text-sm font-medium transition-colors ${theme === th && !customAll ? (th === "dark" ? "bg-slate-700 border-slate-600 text-slate-100" : "bg-gray-200 border-gray-400 text-gray-900") : t.button}`}
                >
                  {icon} {label}
                </button>
              ))}
              <button
                onClick={() => setCustomAll((s) => !s)}
                className={`flex items-center gap-1 px-4 py-2 rounded-xl border text-sm font-medium transition-colors ${customAll ? "bg-indigo-600/20 border-indigo-500/50 text-indigo-400" : t.button}`}
              >
                🎨 {tr("menu.theme_custom")}
              </button>
            </div>
          </div>

          {/* Search */}
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={tr("menu.search_placeholder")}
            className={`w-full rounded-xl border px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-emerald-500/50 ${t.input}`}
          />

          {/* Filter chips */}
          {(hasOnSale || hasFeatured || allLabels.length > 0) && (
            <div className="flex gap-2 overflow-x-auto pb-0.5" style={{ scrollbarWidth: "none" }}>
              {hasOnSale && (
                <button
                  onClick={() => toggleFilter("__sale__")}
                  className={`shrink-0 px-3 py-1.5 rounded-full border text-xs font-semibold transition-colors ${
                    activeFilters.has("__sale__")
                      ? "bg-red-500 border-red-500 text-white"
                      : theme === "dark" ? "border-slate-700 bg-slate-800/60 text-slate-300 hover:bg-slate-700"
                      : theme === "light" ? "border-gray-300 bg-white text-gray-600 hover:bg-gray-100"
                      : "border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100"
                  }`}
                >
                  {tr("menu.filter_on_sale")}
                </button>
              )}
              {hasFeatured && (
                <button
                  onClick={() => toggleFilter("__featured__")}
                  className={`shrink-0 px-3 py-1.5 rounded-full border text-xs font-semibold transition-colors ${
                    activeFilters.has("__featured__")
                      ? "bg-amber-400 border-amber-400 text-black"
                      : theme === "dark" ? "border-slate-700 bg-slate-800/60 text-slate-300 hover:bg-slate-700"
                      : theme === "light" ? "border-gray-300 bg-white text-gray-600 hover:bg-gray-100"
                      : "border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100"
                  }`}
                >
                  {tr("menu.filter_featured")}
                </button>
              )}
              {allLabels.map((lbl) => (
                <button
                  key={lbl}
                  onClick={() => toggleFilter(lbl)}
                  className={`shrink-0 px-3 py-1.5 rounded-full border text-xs font-semibold transition-colors ${
                    activeFilters.has(lbl)
                      ? "bg-indigo-600 border-indigo-600 text-white"
                      : theme === "dark" ? "border-slate-700 bg-slate-800/60 text-slate-300 hover:bg-slate-700"
                      : theme === "light" ? "border-gray-300 bg-white text-gray-600 hover:bg-gray-100"
                      : "border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100"
                  }`}
                >
                  {lbl}
                </button>
              ))}
              {activeFilters.size > 0 && (
                <button
                  onClick={() => setActiveFilters(new Set())}
                  className={`shrink-0 px-3 py-1.5 rounded-full border text-xs font-semibold transition-colors ${
                    theme === "dark" ? "border-slate-600 bg-slate-700 text-slate-400 hover:text-slate-200"
                    : theme === "light" ? "border-gray-300 bg-gray-100 text-gray-500 hover:text-gray-800"
                    : "border-amber-300 bg-amber-100 text-amber-700 hover:text-amber-900"
                  }`}
                >
                  {tr("menu.clear_filters")}
                </button>
              )}
            </div>
          )}
          {/* Cinta de anuncios: entre el buscador/etiquetas y las categorías,
              que es donde la mirada ya está yendo hacia los productos. */}
          {businessInfo.anuncios.length > 0 && (
            <CintaAnuncios
              items={businessInfo.anuncios}
              size={businessInfo.anunciosTamano}
              color={businessInfo.anunciosColor || primaryColor}
              theme={theme}
              popup={businessInfo.anunciosPopup}
            />
          )}
        </header>
      </div>

      {/* Sticky category tabs — after header, sticks on scroll */}
      {(filteredSuperCategories.length > 0 || filteredCategories.length > 0 || filteredUngrouped.length > 0) && (
        <div className={`sticky top-0 z-30 ${t.bg} border-b ${t.footer}`} style={customBg ? { backgroundColor: primaryColor } : undefined}>
          <div className="mx-auto max-w-6xl px-4">
            <div
              ref={tabsRef}
              className="flex gap-1.5 overflow-x-auto py-2.5 cursor-grab active:cursor-grabbing select-none"
              style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
              onWheel={(e) => {
                if (tabsRef.current && Math.abs(e.deltaX) < Math.abs(e.deltaY)) {
                  e.preventDefault();
                  tabsRef.current.scrollLeft += e.deltaY;
                }
              }}
              onMouseDown={onTabsMouseDown}
              onMouseMove={onTabsMouseMove}
              onMouseUp={onTabsMouseEnd}
              onMouseLeave={onTabsMouseEnd}
              onClickCapture={onTabsClickCapture}
            >
              {filteredSuperCategories.flatMap((sc) =>
                sc.categories.map((c) => (
                  <button
                    key={`sc-cat-${c.id}`}
                    type="button"
                    onClick={() => goToCat(c.id)}
                    className={`shrink-0 border px-5 py-2.5 text-base font-semibold rounded-full whitespace-nowrap transition-colors duration-200 ${t.button}`}
                  >
                    {c.name}
                  </button>
                ))
              )}
              {filteredCategories.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => goToCat(c.id)}
                  className={`shrink-0 border px-5 py-2.5 text-base font-semibold rounded-full whitespace-nowrap transition-colors duration-200 ${t.button}`}
                >
                  {c.name}
                </button>
              ))}
              {filteredUngrouped.length > 0 && (
                <button
                  type="button"
                  onClick={goToUngrouped}
                  className={`shrink-0 border px-5 py-2.5 text-base font-semibold rounded-full whitespace-nowrap transition-colors duration-200 ${t.button}`}
                >
                  {tr("menu.others")}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      <div className="mx-auto max-w-6xl px-4 pb-8">

        {/* No results */}
        {(searchQuery || activeFilters.size > 0) && filteredSuperCategories.length === 0 && filteredCategories.length === 0 && filteredUngrouped.length === 0 && (
          <div className={`rounded-2xl border p-8 text-center ${t.card}`}>
            <p className="text-sm opacity-70">
              {searchQuery && activeFilters.size > 0
                ? tr("menu.no_results_search_and_filters", { query: searchQuery })
                : searchQuery
                ? tr("menu.no_results_search", { query: searchQuery })
                : tr("menu.no_results_filters")}
            </p>
          </div>
        )}

        {/* ── Products ── */}
        <div className="space-y-5">
          <FeaturedProducts
            products={featuredProducts}
            theme={theme}
            currencySymbol={businessInfo.currencySymbol}
            onOpenDetail={(product) => setDetailProduct(product as any)}
            onAdd={(product) => addToCart(product as any)}
            onRemove={removeFromCart}
            getQty={getQty}
            imageMode={businessInfo.productImageMode}
          />

          {filteredSuperCategories.map((sc) => {
            const scIsOpen = open[scKey(sc.id)] !== false;
            return (
              <section key={sc.id} id={`sc-${sc.id}`} className="scroll-mt-14 space-y-3">
                {/* Super Category header */}
                <button
                  onClick={() => toggleCat(scKey(sc.id))}
                  className={`w-full flex items-center justify-between px-5 py-4 rounded-2xl border transition-colors ${t.card}`}
                  style={customCard ? { backgroundColor: cardColor, color: cardTextColor, borderColor: cardColor } : undefined}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <h2 className="text-2xl font-extrabold truncate">{sc.name}</h2>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className={`text-xs ${theme === "dark" ? "text-slate-500" : theme === "light" ? "text-gray-400" : "text-amber-600"}`}>
                      {sc.categories.length} {sc.categories.length === 1 ? tr("menu.category_singular") : tr("menu.category_plural")}
                    </span>
                    <svg className={`w-5 h-5 transition-transform ${scIsOpen ? "rotate-180" : ""} ${theme === "dark" ? "text-slate-500" : theme === "light" ? "text-gray-400" : "text-amber-600"}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                    </svg>
                  </div>
                </button>

                {scIsOpen && (
                  <div className="space-y-3 sm:pl-4 border-l-2 ml-2 sm:ml-4" style={{ borderColor: `${primaryColor}55` }}>
                    {sc.categories.map((cat) => {
                      const isOpen = open[cat.id] === true;
                      const catImgSrc = resolveMediaUrl(cat.imageUrl);
                      const showCatImg = businessInfo.categoryImageMode === "all" || (businessInfo.categoryImageMode === "auto" && !!catImgSrc);
                      const totalProducts = (cat.sections?.reduce((s, sec) => s + sec.products.length, 0) ?? 0) + cat.products.length;
                      return (
                        <section key={cat.id} id={`cat-${cat.id}`} className={`scroll-mt-14 rounded-2xl border overflow-hidden ${t.card}`} style={customCard ? { backgroundColor: cardColor, color: cardTextColor, borderColor: cardColor } : undefined}>
                          <button onClick={() => toggleCat(cat.id)} className={`w-full flex items-center justify-between px-5 py-4 border-b transition-colors ${theme === "dark" ? "border-slate-700/60 hover:bg-white/5" : theme === "light" ? "border-gray-200 hover:bg-gray-50" : "border-amber-200 hover:bg-amber-50"}`}>
                            <div className="flex items-center gap-4 min-w-0">
                              {showCatImg && (catImgSrc ? (
                                <img src={catImgSrc} alt={cat.name} className="h-16 w-16 rounded-2xl object-cover shrink-0 shadow-sm" />
                              ) : (
                                <div className={`h-16 w-16 rounded-2xl shrink-0 flex items-center justify-center text-2xl ${theme === "dark" ? "bg-slate-800/60" : theme === "light" ? "bg-gray-100" : "bg-amber-100"}`}>🏷️</div>
                              ))}
                              <h3 className="text-xl font-bold truncate">{cat.name}</h3>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <span className={`text-xs ${theme === "dark" ? "text-slate-500" : theme === "light" ? "text-gray-400" : "text-amber-600"}`}>{totalProducts}</span>
                              <svg className={`w-4 h-4 transition-transform ${isOpen ? "rotate-180" : ""} ${theme === "dark" ? "text-slate-500" : theme === "light" ? "text-gray-400" : "text-amber-600"}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                              </svg>
                            </div>
                          </button>
                          {isOpen && (
                            <div>
                              {cat.sections && cat.sections.length > 0 && cat.sections.map((section) => (
                                <div key={section.id}>
                                  <div className={`px-5 py-3.5 border-b border-l-4 border-l-emerald-500/60 ${t.sectionHeader}`}>
                                    <h4 className="text-base font-bold">{section.name}</h4>
                                  </div>
                                  {section.products.length > 0 && (
                                    <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 p-3">
                                      {section.products.map((p) => (
                                        <ProductRow key={p.id} p={p} qty={getQty(p.id)} onAdd={() => handleAddProduct(p, { categoryName: cat.name })} onRemove={() => removeFromCart(p.id)} onViewDetail={() => setDetailProduct(p)} businessId={business.id} theme={theme} currencySymbol={businessInfo.currencySymbol} imageMode={businessInfo.productImageMode} promo={findPromoForProduct(p.id, p.categoryId, promotions)} cartEnabled={businessInfo.cartEnabled} />
                                      ))}
                                    </ul>
                                  )}
                                </div>
                              ))}
                              {cat.products.length > 0 && (
                                <>
                                  {cat.sections && cat.sections.length > 0 && (
                                    <div className={`px-5 py-3.5 border-b border-t border-l-4 border-l-emerald-500/60 ${t.sectionHeader}`}>
                                      <h4 className="text-base font-bold">{tr("menu.no_subcategory")}</h4>
                                    </div>
                                  )}
                                  <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 p-3">
                                    {cat.products.map((p) => (
                                      <ProductRow key={p.id} p={p} qty={getQty(p.id)} onAdd={() => handleAddProduct(p, { categoryName: cat.name })} onRemove={() => removeFromCart(p.id)} onViewDetail={() => setDetailProduct(p)} businessId={business.id} theme={theme} currencySymbol={businessInfo.currencySymbol} imageMode={businessInfo.productImageMode} promo={findPromoForProduct(p.id, p.categoryId, promotions)} cartEnabled={businessInfo.cartEnabled} />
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
                )}
              </section>
            );
          })}

          {filteredUngrouped.length > 0 && (
            <section id="cat-ungrouped" className={`scroll-mt-14 rounded-2xl border overflow-hidden ${t.card}`} style={customCard ? { backgroundColor: cardColor, color: cardTextColor, borderColor: cardColor } : undefined}>
              <button onClick={() => toggleCat(-1)} className={`w-full flex items-center justify-between px-5 py-4 border-b transition-colors ${theme === "dark" ? "border-slate-700/60 hover:bg-white/5" : theme === "light" ? "border-gray-200 hover:bg-gray-50" : "border-amber-200 hover:bg-amber-50"}`}>
                <h2 className="text-xl font-bold">{tr("menu.others")}</h2>
                <div className="flex items-center gap-2 shrink-0">
                  <span className={`text-xs ${theme === "dark" ? "text-slate-500" : theme === "light" ? "text-gray-400" : "text-amber-600"}`}>{filteredUngrouped.length}</span>
                  <svg className={`w-4 h-4 transition-transform ${open[-1] !== false ? "rotate-180" : ""} ${theme === "dark" ? "text-slate-500" : theme === "light" ? "text-gray-400" : "text-amber-600"}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                  </svg>
                </div>
              </button>
              {open[-1] !== false && (
                <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 p-3">
                  {filteredUngrouped.map((p) => (
                    <ProductRow key={p.id} p={p} qty={getQty(p.id)} onAdd={() => handleAddProduct(p)} onRemove={() => removeFromCart(p.id)} onViewDetail={() => setDetailProduct(p)} businessId={business.id} theme={theme} currencySymbol={businessInfo.currencySymbol} imageMode={businessInfo.productImageMode} promo={findPromoForProduct(p.id, p.categoryId, promotions)} cartEnabled={businessInfo.cartEnabled} />
                  ))}
                </ul>
              )}
            </section>
          )}

          {filteredCategories.map((cat) => {
            const isOpen = open[cat.id] === true;
            const catImgSrc = resolveMediaUrl(cat.imageUrl);
            const showCatImg = businessInfo.categoryImageMode === "all" || (businessInfo.categoryImageMode === "auto" && !!catImgSrc);
            const totalProducts = (cat.sections?.reduce((s, sec) => s + sec.products.length, 0) ?? 0) + cat.products.length;

            return (
              <section key={cat.id} id={`cat-${cat.id}`} className={`scroll-mt-14 rounded-2xl border overflow-hidden ${t.card}`} style={customCard ? { backgroundColor: cardColor, color: cardTextColor, borderColor: cardColor } : undefined}>
                <button onClick={() => toggleCat(cat.id)} className={`w-full flex items-center justify-between px-5 py-4 border-b transition-colors ${theme === "dark" ? "border-slate-700/60 hover:bg-white/5" : theme === "light" ? "border-gray-200 hover:bg-gray-50" : "border-amber-200 hover:bg-amber-50"}`}>
                  <div className="flex items-center gap-4 min-w-0">
                    {showCatImg && (catImgSrc ? (
                      <img src={catImgSrc} alt={cat.name} className="h-16 w-16 rounded-2xl object-cover shrink-0 shadow-sm" />
                    ) : (
                      <div className={`h-16 w-16 rounded-2xl shrink-0 flex items-center justify-center text-2xl ${theme === "dark" ? "bg-slate-800/60" : theme === "light" ? "bg-gray-100" : "bg-amber-100"}`}>
                        🏷️
                      </div>
                    ))}
                    <h2 className="text-xl font-bold truncate">{cat.name}</h2>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className={`text-xs ${theme === "dark" ? "text-slate-500" : theme === "light" ? "text-gray-400" : "text-amber-600"}`}>{totalProducts}</span>
                    <svg className={`w-4 h-4 transition-transform ${isOpen ? "rotate-180" : ""} ${theme === "dark" ? "text-slate-500" : theme === "light" ? "text-gray-400" : "text-amber-600"}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                    </svg>
                  </div>
                </button>

                {isOpen && (
                  <div>
                    {cat.sections && cat.sections.length > 0 && cat.sections.map((section) => (
                      <div key={section.id}>
                        <div className={`px-5 py-3.5 border-b border-l-4 border-l-emerald-500/60 ${t.sectionHeader}`}>
                          <h3 className="text-base font-bold">{section.name}</h3>
                        </div>
                        {section.products.length > 0 && (
                          <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 p-3">
                            {section.products.map((p) => (
                              <ProductRow key={p.id} p={p} qty={getQty(p.id)} onAdd={() => handleAddProduct(p, { categoryName: cat.name })} onRemove={() => removeFromCart(p.id)} onViewDetail={() => setDetailProduct(p)} businessId={business.id} theme={theme} currencySymbol={businessInfo.currencySymbol} imageMode={businessInfo.productImageMode} promo={findPromoForProduct(p.id, p.categoryId, promotions)} cartEnabled={businessInfo.cartEnabled} />
                            ))}
                          </ul>
                        )}
                      </div>
                    ))}

                    {cat.products.length > 0 && (
                      <>
                        {cat.sections && cat.sections.length > 0 && (
                          <div className={`px-5 py-3.5 border-b border-t border-l-4 border-l-emerald-500/60 ${t.sectionHeader}`}>
                            <h3 className="text-base font-bold">{tr("menu.no_subcategory")}</h3>
                          </div>
                        )}
                        <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 p-3">
                          {cat.products.map((p) => (
                            <ProductRow key={p.id} p={p} qty={getQty(p.id)} onAdd={() => handleAddProduct(p, { categoryName: cat.name })} onRemove={() => removeFromCart(p.id)} onViewDetail={() => setDetailProduct(p)} businessId={business.id} theme={theme} currencySymbol={businessInfo.currencySymbol} imageMode={businessInfo.productImageMode} promo={findPromoForProduct(p.id, p.categoryId, promotions)} cartEnabled={businessInfo.cartEnabled} />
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

        {/* ── Footer ── */}
        <footer className={`mt-10 border-t pt-6 text-sm ${esFondoClaro ? "" : "opacity-80"} ${t.footer}`}>
          {businessInfo.hours && (
            <div className="mb-6">
              <div className="font-semibold mb-3 text-base">{tr("menu.hours_title")}</div>
              <div className={`grid grid-cols-2 gap-x-6 gap-y-2 text-sm ${esFondoClaro ? "" : "opacity-85"}`}>
                {[
                  { key: "monday", labelKey: "common.days.monday" }, { key: "tuesday", labelKey: "common.days.tuesday" },
                  { key: "wednesday", labelKey: "common.days.wednesday" }, { key: "thursday", labelKey: "common.days.thursday" },
                  { key: "friday", labelKey: "common.days.friday" }, { key: "saturday", labelKey: "common.days.saturday" },
                  { key: "sunday", labelKey: "common.days.sunday" },
                ].map(({ key, labelKey }) => {
                  const hours = (businessInfo.hours as any)[key];
                  let hoursLabel: string;
                  if (typeof hours === "string") { hoursLabel = hours || tr("menu.closed"); }
                  else if (hours && typeof hours === "object" && "open" in hours) {
                    if (!(hours as any).open) { hoursLabel = tr("menu.closed"); }
                    else { const ranges = (hours as any).ranges as Array<{ from: string; to: string }>; hoursLabel = ranges?.length ? ranges.map((r) => `${r.from} - ${r.to}`).join(" / ") : tr("menu.open_label"); }
                  } else if (Array.isArray(hours)) { hoursLabel = hours.length ? hours.join(" - ") : tr("menu.closed"); }
                  else { hoursLabel = tr("menu.closed"); }
                  return (
                    <div key={key}>
                      <div className={esFondoClaro ? "font-semibold" : "font-medium"}>{tr(labelKey)}</div>
                      <div className={esFondoClaro ? "opacity-90" : "opacity-70"}>{hoursLabel}</div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {(() => {
            if (!businessInfo.mapEmbed) return null;
            const srcMatch = businessInfo.mapEmbed.match(/src="(https:\/\/www\.google\.com\/maps\/embed[^"]+)"/);
            if (!srcMatch) return null;
            return (
              <div className="mb-6">
                <div className="font-semibold mb-3 text-base">{tr("menu.location_title")}</div>
                <div className="rounded-xl overflow-hidden border border-white/10">
                  <iframe src={srcMatch[1]} width="100%" height="260" style={{ border: 0 }} allowFullScreen loading="lazy" referrerPolicy="no-referrer-when-downgrade" />
                </div>
              </div>
            );
          })()}

          {(businessInfo.cbu || businessInfo.alias) && (
            <div className="mb-6">
              <div className="font-semibold mb-3 text-base">{tr("menu.transfer_title")}</div>
              <div className="space-y-2 text-sm opacity-85">
                {businessInfo.cbu && <div className="flex flex-col gap-0.5"><span className="text-xs opacity-60 uppercase tracking-wide">CBU</span><span className="font-mono tracking-wider">{businessInfo.cbu}</span></div>}
                {businessInfo.alias && <div className="flex flex-col gap-0.5"><span className="text-xs opacity-60 uppercase tracking-wide">Alias</span><span className="font-mono">{businessInfo.alias}</span></div>}
              </div>
            </div>
          )}

          {businessInfo.spotifyUrl && spotifyEmbedUrl(businessInfo.spotifyUrl) && (
            <section style={{ marginTop: 32 }} aria-label="Spotify">
              <p style={{ fontSize: 10, letterSpacing: "0.14em", textTransform: "uppercase", fontWeight: 700, opacity: 0.6, margin: "0 0 10px 4px" }}>
                🎵 {tr("menu.spotify_title")}
              </p>
              {/* loading="lazy": el iframe de Spotify pesa, y está al final del
                  menú; no tiene sentido bajarlo antes de que la persona llegue. */}
              <iframe
                src={spotifyEmbedUrl(businessInfo.spotifyUrl, { oscuro: theme !== "light" })!}
                title="Spotify"
                width="100%"
                height={152}
                loading="lazy"
                style={{ border: 0, borderRadius: 12, display: "block" }}
                allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
              />
            </section>
          )}

          {businessInfo.reviewsEnabled && (
            <GoogleReviewsSection slug={slug} theme={theme} primaryColor={businessInfo.primaryColor} cardColor={businessInfo.cardColor} />
          )}

          <p className="mt-6 text-xs text-center opacity-40">
            {tr("menu.made_with")}{" "}
            <a href="https://nuviostudio.com/" target="_blank" rel="noreferrer" className="underline hover:opacity-70">Nuvio</a>
            {" "}· <span className="font-mono">/m/{slug}</span>
          </p>
        </footer>
      </div>

      {/* El mozo virtual es de Premium: el backend decide y lo publica en
          business.features (sin exponer el plan). */}
      {business.features?.mozoVirtual && (
        <VirtualWaiter slug={slug} businessName={business.name} theme={theme} />
      )}

      {businessInfo.musicUrl && (
        <MusicaDeFondo url={businessInfo.musicUrl} slug={slug} conMozo={!!business.features?.mozoVirtual} theme={theme} />
      )}

      {configProduct && (
        <ConfigureProductModal
          product={configProduct.p}
          flavors={flavors}
          variantGroups={configProduct.pVariantGroups}
          theme={theme}
          currencySymbol={businessInfo.currencySymbol}
          onClose={() => setConfigProduct(null)}
          onConfirm={(qty, selectedFlavors, selectedVariants) => {
            addToCart(configProduct.p, {
              qty,
              flavors: selectedFlavors,
              variants: selectedVariants,
              categoryName: configProduct.categoryName,
            });
            setConfigProduct(null);
          }}
        />
      )}

      {/* Floating cart button — oculto en modo catálogo */}
      {businessInfo.cartEnabled && <button
        onClick={() => setCartOpen(true)}
        className={`fixed bottom-5 right-5 z-20 flex items-center gap-2 rounded-full px-4 py-3 text-sm font-semibold shadow-xl transition-all duration-200 ${
          cartCount > 0
            ? "bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-500/40 scale-105"
            : "bg-slate-800/90 hover:bg-slate-700 text-slate-300 shadow-black/20 border border-slate-700"
        }`}
        style={customSecondary && cartCount > 0 ? { backgroundColor: secondaryColor, color: secondaryTextColor } : undefined}
      >
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" />
        </svg>
        {cartCount > 0 ? (
          <span>{cartCount} {cartCount === 1 ? tr("menu.product_singular") : tr("menu.product_plural")}</span>
        ) : (
          <span>{tr("menu.view_order")}</span>
        )}
      </button>}
    </div>
  );
}
