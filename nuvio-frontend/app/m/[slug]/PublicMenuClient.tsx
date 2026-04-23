"use client";

import { useMemo, useState, useEffect, useRef } from "react";
import type { MenuBusiness, MenuCategory, MenuProduct, Money } from "./types";
import { resolveMediaUrl } from "@/lib/media";
import { FeaturedProducts } from "@/components/FeaturedProducts";
import ReviewsSection from "./ReviewsSection";

// ── Mesero Virtual ─────────────────────────────────────────────────────────────
type WaiterMessage = { role: "user" | "assistant"; content: string };

// Límites del historial para evitar bloat de sessionStorage + costo de Gemini.
// El backend corta a últimos 20 igual; acá limitamos lo que guardamos/enviamos.
const MAX_STORED_MESSAGES = 40;
const MAX_SENT_HISTORY = 20;
const MAX_MESSAGE_LENGTH = 2000;

function VirtualWaiter({ slug, businessName, theme }: { slug: string; businessName: string; theme: "dark" | "light" | "warm" }) {
  const [open, setOpen] = useState(false);
  const [showHint, setShowHint] = useState(true);

  useEffect(() => {
    const t = setTimeout(() => setShowHint(false), 15000);
    return () => clearTimeout(t);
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
    content: `¡Hola! Soy el asistente de **${businessName}**. Puedo ayudarte con preguntas sobre el menú, ingredientes, horarios y más. ¿En qué te ayudo?`,
  };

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
      setMessages(prev => [...prev, { role: "assistant", content: data.message || "No pude responder. Intentá de nuevo." }]);
    } catch {
      setMessages(prev => [...prev, { role: "assistant", content: "Ocurrió un error. Intentá de nuevo." }]);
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
                <p className={`text-sm font-semibold leading-tight ${headerTx}`}>Asistente del local</p>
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
                placeholder="Escribí tu pregunta..."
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
            <p className="text-center text-xs opacity-30 mt-1.5">Powered by Nuvio AI</p>
          </div>
        </div>
      )}

      {/* Botón flotante + hint */}
      <div className="fixed bottom-5 left-5 z-30 flex flex-col items-start gap-2">
        {!open && showHint && (
          <div className="bg-white text-slate-800 text-xs font-semibold px-3 py-2 rounded-2xl shadow-lg whitespace-nowrap flex items-center gap-1.5 animate-bounce">
            🤖 ¿Preguntas sobre el menú?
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
  id: number;
  name: string;
  price: number | null;
  qty: number;
  categoryName?: string;
};

// ── Cart Drawer ──────────────────────────────────────────────────────────────

const ORDER_MODES = [
  { id: "takeaway" as const,  icon: "🏃", label: "Retiro"       },
  { id: "delivery" as const,  icon: "🚗", label: "Delivery"     },
  { id: "dinein"   as const,  icon: "🍽️", label: "En el local"  },
  { id: "custom"   as const,  icon: "✍️", label: "Otro"         },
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
}) {
  const cartTotal = cart.reduce((s, i) => s + (i.price ?? 0) * i.qty, 0);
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
    orderMode === "takeaway" ? "Retiro en el local"
    : orderMode === "delivery" ? "Delivery a domicilio"
    : orderMode === "dinein"   ? "Consumir en el local"
    : orderMode === "custom"   ? (customMode.trim() || "Modalidad personalizada")
    : null;

  function handleCheckout() {
    if (typeof window === "undefined") return;
    const lines = cart.map((item) =>
      `• ${item.qty}x ${item.name}${item.price ? ` - ${formatMoney(item.price * item.qty, currencySymbol)}` : ""}`
    );
    const totalLine = cartTotal > 0 ? `\nTotal: ${formatMoney(cartTotal, currencySymbol)}` : "";
    const modeLine  = modeLabel ? `\nModalidad: ${modeLabel}` : "";
    const dateLine  = orderDate
      ? `\nFecha: ${new Date(orderDate).toLocaleString("es-AR", { dateStyle: "long", timeStyle: "short" })}`
      : "";
    const noteLine  = note.trim() ? `\nNota: ${note.trim()}` : "";
    const menuUrl   = window.location.href;
    const msg = `Hola! Quiero hacer el siguiente pedido en ${businessName}:${modeLine}${dateLine}\n\n${lines.join("\n")}${totalLine}${noteLine}\n\nMenú: ${menuUrl}`;
    const base = waBase ?? "https://wa.me/";
    window.open(buildWaLink(base, msg), "_blank", "noopener,noreferrer");
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end md:items-center justify-center md:p-4"
      onClick={onClose}
    >
      <div
        className={`w-full md:max-w-md max-h-[90dvh] flex flex-col rounded-t-2xl md:rounded-2xl border-t md:border ${cardBg} ${textMain} shadow-2xl`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className={`flex items-center justify-between px-5 py-4 border-b ${divider}`}>
          <div>
            <h2 className="text-lg font-bold">Tu pedido</h2>
            <p className={`text-xs ${textSub}`}>
              {cartCount === 0 ? "Sin productos" : `${cartCount} ${cartCount === 1 ? "producto" : "productos"}`}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {cart.length > 0 && (
              clearConfirm ? (
                <button
                  onClick={() => { onClear(); setClearConfirm(false); }}
                  className="px-3 py-1.5 rounded-lg text-xs font-bold bg-red-600 hover:bg-red-500 text-white transition-colors animate-pulse"
                >
                  ¿Confirmar?
                </button>
              ) : (
                <button
                  onClick={() => setClearConfirm(true)}
                  className={`h-8 px-3 rounded-lg flex items-center gap-1.5 text-xs font-medium transition-colors ${btnCtrl}`}
                >
                  <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                  </svg>
                  Limpiar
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
              <p className={`text-sm ${textSub}`}>Todavía no agregaste productos</p>
            </div>
          ) : (
            cart.map((item) => (
              <div key={item.id} className={`flex items-center gap-3 rounded-xl border px-4 py-3 ${itemBg}`}>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-semibold truncate">{item.name}</div>
                  {item.price != null && (
                    <div className={`text-xs mt-0.5 ${textSub}`}>
                      {formatMoney(item.price, currencySymbol)} c/u
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button onClick={() => onRemove(item.id)} className={`h-8 w-8 rounded-full flex items-center justify-center text-sm font-bold transition-colors ${btnCtrl}`}>−</button>
                  <span className="w-5 text-center text-sm font-semibold">{item.qty}</span>
                  <button onClick={() => onAdd(item.id)} className="h-8 w-8 rounded-full flex items-center justify-center text-sm font-bold bg-emerald-600 hover:bg-emerald-500 text-white transition-colors">+</button>
                  {item.price != null && (
                    <div className="w-20 text-right text-sm font-semibold">{formatMoney(item.price * item.qty, currencySymbol)}</div>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        {cart.length > 0 && (
          <div className={`px-5 py-4 border-t space-y-4 overflow-y-auto ${divider}`} style={{ maxHeight: "55vh" }}>

            {/* ── Modalidad ── */}
            <div>
              <p className={`text-xs font-bold uppercase tracking-wider mb-2.5 ${textSub}`}>¿Cómo lo recibís?</p>
              <div className={`grid gap-2 ${
                visibleModes.length === 1 ? "grid-cols-1"
                : visibleModes.length === 3 ? "grid-cols-1 sm:grid-cols-3"
                : "grid-cols-2"
              }`}>
                {visibleModes.map(({ id, icon, label }) => (
                  <button
                    key={id}
                    onClick={() => setOrderMode(id)}
                    className={`flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold border transition-all ${
                      orderMode === id
                        ? "bg-emerald-600 border-emerald-500 text-white shadow-md shadow-emerald-500/20"
                        : `${btnCtrl} border-transparent`
                    }`}
                  >
                    <span>{icon}</span>{label}
                  </button>
                ))}
              </div>
              {orderMode === "custom" && (
                <input
                  value={customMode}
                  onChange={(e) => setCustomMode(e.target.value)}
                  placeholder="Describí tu modalidad..."
                  className={`mt-2 w-full text-sm px-3 py-2.5 rounded-xl border outline-none focus:ring-2 focus:ring-emerald-500/50 ${inputBg}`}
                />
              )}
            </div>

            {/* ── Fecha/hora (configurable) ── */}
            {dateEnabled && orderMode && (
              <div>
                <p className={`text-xs font-bold uppercase tracking-wider mb-2 ${textSub}`}>¿Para cuándo?</p>
                <input
                  type="datetime-local"
                  value={orderDate}
                  onChange={(e) => setOrderDate(e.target.value)}
                  className={`w-full text-sm px-3 py-2.5 rounded-xl border outline-none focus:ring-2 focus:ring-emerald-500/50 ${inputBg}`}
                />
              </div>
            )}

            {/* ── Nota ── */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <p className={`text-xs font-bold uppercase tracking-wider ${textSub}`}>
                  Nota <span className="font-normal opacity-60 normal-case tracking-normal">(opcional)</span>
                </p>
                <span className={`text-xs ${textSub} opacity-50`}>{note.length}/280</span>
              </div>
              <textarea
                value={note}
                onChange={(e) => { if (e.target.value.length <= 280) setNote(e.target.value); }}
                rows={2}
                placeholder="Ej: sin cebolla, alergia al maní..."
                className={`w-full text-sm px-3 py-2.5 rounded-xl border outline-none focus:ring-2 focus:ring-emerald-500/50 resize-none ${inputBg}`}
              />
            </div>

            {/* ── Total ── */}
            {cartTotal > 0 && (
              <div className="flex items-center justify-between">
                <span className={`text-sm font-medium ${textSub}`}>Total estimado</span>
                <span className="text-xl font-bold">{formatMoney(cartTotal, currencySymbol)}</span>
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
              Enviar pedido por WhatsApp
            </button>
            <p className={`text-center text-xs pb-1 ${textSub}`}>Se abrirá WhatsApp con tu pedido listo para enviar</p>
          </div>
        )}
      </div>
    </div>
  );
}

// ── Label map shared ────────────────────────────────────────────────────────

const LABEL_STYLES: Record<string, { icon: string; text: string; dark: string; light: string; warm: string }> = {
  chef:        { icon: "⭐", text: "Recomendación del Chef", dark: "border-amber-500/40 bg-amber-500/10 text-amber-300",   light: "border-amber-300 bg-amber-50 text-amber-700",   warm: "border-amber-400 bg-amber-100 text-amber-800" },
  popular:     { icon: "🔥", text: "Más vendido",            dark: "border-orange-500/40 bg-orange-500/10 text-orange-300", light: "border-orange-300 bg-orange-50 text-orange-700", warm: "border-orange-400 bg-orange-100 text-orange-800" },
  compartir:   { icon: "👥", text: "Para compartir",         dark: "border-violet-500/40 bg-violet-500/10 text-violet-300", light: "border-violet-300 bg-violet-50 text-violet-700", warm: "border-violet-400 bg-violet-100 text-violet-800" },
  infantil:    { icon: "🧸", text: "Infantil",               dark: "border-pink-500/40 bg-pink-500/10 text-pink-300",       light: "border-pink-300 bg-pink-50 text-pink-700",       warm: "border-pink-400 bg-pink-100 text-pink-800" },
  vegetariano: { icon: "🥦", text: "Vegetariano",            dark: "border-emerald-500/40 bg-emerald-500/10 text-emerald-300", light: "border-emerald-300 bg-emerald-50 text-emerald-700", warm: "border-emerald-400 bg-emerald-100 text-emerald-800" },
  vegano:      { icon: "🌱", text: "Vegano",                 dark: "border-green-500/40 bg-green-500/10 text-green-300",   light: "border-green-300 bg-green-50 text-green-700",   warm: "border-green-400 bg-green-100 text-green-800" },
  sin_tacc:    { icon: "🌾", text: "Sin TACC",               dark: "border-yellow-500/40 bg-yellow-500/10 text-yellow-300", light: "border-yellow-300 bg-yellow-50 text-yellow-700", warm: "border-yellow-400 bg-yellow-100 text-yellow-800" },
  sin_lactosa: { icon: "🥛", text: "Sin lactosa",            dark: "border-sky-500/40 bg-sky-500/10 text-sky-300",         light: "border-sky-300 bg-sky-50 text-sky-700",         warm: "border-sky-400 bg-sky-100 text-sky-800" },
  picante:     { icon: "🌶️", text: "Picante",               dark: "border-red-500/40 bg-red-500/10 text-red-300",         light: "border-red-300 bg-red-50 text-red-700",         warm: "border-red-400 bg-red-100 text-red-800" },
  nuevo:       { icon: "✨", text: "Nuevo",                  dark: "border-indigo-500/40 bg-indigo-500/10 text-indigo-300", light: "border-indigo-300 bg-indigo-50 text-indigo-700", warm: "border-indigo-400 bg-indigo-100 text-indigo-800" },
};

function LabelBadge({ lbl, theme, size = "sm" }: { lbl: string; theme: Theme; size?: "sm" | "md" }) {
  const def = LABEL_STYLES[lbl];
  const style = def
    ? def[theme] ?? def.dark
    : theme === "dark" ? "border-slate-600 bg-slate-700/50 text-slate-300" : theme === "warm" ? "border-stone-300 bg-stone-100 text-stone-700" : "border-slate-300 bg-slate-50 text-slate-600";
  const px = size === "md" ? "px-2.5 py-1 text-xs" : "px-2 py-0.5 text-xs";
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border font-semibold ${px} ${style}`}>
      {def ? `${def.icon} ${def.text}` : lbl}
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
}) {
  const priceLabel = p.price != null ? formatMoney(p.price, currencySymbol) : null;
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
    theme === "dark" ? "text-slate-400" : theme === "light" ? "text-gray-600" : "text-amber-800";

  const btnMinus =
    theme === "dark"
      ? "bg-slate-600 hover:bg-slate-500 text-white"
      : theme === "light"
      ? "bg-gray-200 hover:bg-gray-300 text-gray-700"
      : "bg-amber-200 hover:bg-amber-300 text-amber-900";

  const imgPlaceholder =
    theme === "dark" ? "bg-slate-700/60" : theme === "light" ? "bg-gray-100" : "bg-amber-100";

  function handleAdd() {
    trackProductClick(businessId, p.id);
    onAdd();
  }

  return (
    <li className={`rounded-xl border overflow-hidden transition-all duration-150 ${cardBg}`}>
      <div className="flex min-h-36">
        {/* Left: text content */}
        <div className="flex-1 p-3 sm:p-4 flex flex-col min-w-0 gap-2">
          {/* Top: badge + name */}
          <div className="space-y-1">
            {p.isOnSale && (
              <span className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold bg-red-500 text-white shadow-sm">
                🔥 Oferta
              </span>
            )}
            <p className="font-bold text-sm sm:text-base leading-snug">{p.name}</p>
            {p.description && (
              <p className={`text-xs sm:text-sm leading-snug line-clamp-2 ${textSub}`}>{p.description}</p>
            )}
          </div>

          {/* Labels: máx 2 visibles, el resto en el detalle */}
          {hasLabels && (
            <div className="flex flex-wrap gap-1">
              {p.labels!.slice(0, 2).map((lbl) => <LabelBadge key={lbl} lbl={lbl} theme={theme} />)}
              {p.labels!.length > 2 && (
                <button
                  onClick={onViewDetail}
                  className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-semibold ${
                    theme === "dark" ? "border-slate-600 bg-slate-700/50 text-slate-300 hover:bg-slate-700"
                    : theme === "light" ? "border-gray-300 bg-gray-100 text-gray-500 hover:bg-gray-200"
                    : "border-stone-300 bg-stone-100 text-stone-600 hover:bg-stone-200"
                  } transition-colors`}
                >
                  +{p.labels!.length - 2} más
                </button>
              )}
            </div>
          )}

          {/* Ver detalle link */}
          {hasDetail && (
            <button
              onClick={onViewDetail}
              className={`self-start text-xs font-semibold underline underline-offset-2 transition-colors ${
                theme === "dark"
                  ? "text-slate-300 hover:text-white"
                  : theme === "light"
                  ? "text-indigo-600 hover:text-indigo-700"
                  : "text-amber-800 hover:text-amber-900"
              }`}
            >
              Ver detalle →
            </button>
          )}

          {/* Bottom: price + cart controls */}
          <div className="flex items-center justify-between gap-2 mt-auto">
            {priceLabel ? (
              <span className="font-bold text-base sm:text-lg whitespace-nowrap">{priceLabel}</span>
            ) : (
              <span />
            )}
            {qty === 0 ? (
              <button
                onClick={handleAdd}
                className="h-9 w-9 rounded-full flex items-center justify-center bg-emerald-600 hover:bg-emerald-500 text-white shadow-md shadow-emerald-500/40 transition-all active:scale-90 shrink-0"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
                </svg>
              </button>
            ) : (
              <div className="flex items-center gap-1.5 shrink-0">
                <button onClick={onRemove} className={`h-7 w-7 rounded-full flex items-center justify-center text-sm font-bold transition-colors ${btnMinus}`}>−</button>
                <span className="w-5 text-center text-sm font-bold">{qty}</span>
                <button onClick={handleAdd} className="h-7 w-7 rounded-full flex items-center justify-center text-sm font-bold bg-emerald-600 hover:bg-emerald-500 text-white transition-colors">+</button>
              </div>
            )}
          </div>
        </div>

        {/* Right: image */}
        {showImage && (
          <button
            onClick={onViewDetail}
            className="w-28 sm:w-36 shrink-0 focus:outline-none relative overflow-hidden"
            aria-label={`Ver detalle de ${p.name}`}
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
  const imgSrc = resolveMediaUrl(p.imageUrl);
  const showImage = imageMode === "all" || (imageMode === "auto" && !!imgSrc);
  const priceLabel = p.price != null ? formatMoney(p.price, currencySymbol) : null;

  const cardBg = theme === "dark"
    ? "bg-slate-900 text-slate-100"
    : theme === "light"
    ? "bg-white text-gray-900"
    : "bg-amber-50 text-amber-950";

  const divider = theme === "dark" ? "border-slate-800" : theme === "light" ? "border-gray-100" : "border-amber-200";
  const textSub = theme === "dark" ? "text-slate-400" : theme === "light" ? "text-gray-500" : "text-amber-700";
  const btnMinus = theme === "dark" ? "bg-slate-700 hover:bg-slate-600 text-white" : theme === "light" ? "bg-gray-200 hover:bg-gray-300 text-gray-700" : "bg-amber-200 hover:bg-amber-300 text-amber-900";
  const modeBadge = theme === "dark" ? "border-slate-700 bg-slate-800/80 text-slate-400" : theme === "light" ? "border-gray-200 bg-gray-50 text-gray-500" : "border-amber-200 bg-amber-50 text-amber-700";
  const closeBtn = theme === "dark" ? "text-slate-500 hover:text-slate-300 bg-slate-800/80 hover:bg-slate-700" : theme === "light" ? "text-gray-400 hover:text-gray-700 bg-gray-100 hover:bg-gray-200" : "text-amber-600 hover:text-amber-900 bg-amber-100 hover:bg-amber-200";

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4"
      onClick={onClose}
    >
      <div
        className={`w-full sm:max-w-sm rounded-t-3xl sm:rounded-3xl overflow-hidden shadow-2xl flex flex-col ${cardBg}`}
        style={{ maxHeight: "92dvh" }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Imagen con overlay */}
        {showImage ? (
          <div className="relative w-full aspect-4/3 shrink-0 overflow-hidden">
            {imgSrc ? (
              <img src={imgSrc} alt={p.name} className="absolute inset-0 w-full h-full object-cover" />
            ) : (
              <div className={`absolute inset-0 flex items-center justify-center text-6xl ${theme === "dark" ? "bg-slate-800" : theme === "light" ? "bg-gray-100" : "bg-amber-100"}`}>
                🍽️
              </div>
            )}
            {/* Degradado inferior */}
            <div className="absolute inset-x-0 bottom-0 h-20 bg-linear-to-t from-black/60 to-transparent" />
            {/* Oferta badge */}
            {p.isOnSale && (
              <span className="absolute top-3 left-3 inline-flex items-center rounded-full px-3 py-1 text-xs font-bold bg-red-500 text-white shadow-lg">
                🔥 Oferta
              </span>
            )}
            {/* Botón cerrar */}
            <button
              onClick={onClose}
              className={`absolute top-3 right-3 w-8 h-8 rounded-full flex items-center justify-center transition-colors ${closeBtn}`}
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        ) : (
          <div className="relative flex items-center justify-between px-5 pt-4 shrink-0">
            {p.isOnSale ? (
              <span className="inline-flex items-center rounded-full px-3 py-1 text-xs font-bold bg-red-500 text-white shadow-sm">
                🔥 Oferta
              </span>
            ) : <span />}
            <button
              onClick={onClose}
              className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors ${closeBtn}`}
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        )}

        {/* Contenido scrolleable */}
        <div className="flex-1 overflow-y-auto">
          <div className="px-5 pt-4 pb-2 space-y-3">
            <h2 className="text-xl font-extrabold leading-snug">{p.name}</h2>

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
                    {mode === "DELIVERY" ? "🚗 Envío a domicilio" : mode === "PICKUP" ? "🏃 Retiro en local" : "🍽️ Consumir en local"}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer sticky: precio + carrito */}
        <div className={`px-5 py-4 border-t ${divider} flex items-center justify-between gap-3 shrink-0`}>
          {priceLabel
            ? <span className="text-2xl font-extrabold">{priceLabel}</span>
            : <span />
          }
          {qty === 0 ? (
            <button
              onClick={onAdd}
              className="flex items-center gap-2 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white px-5 py-2.5 text-sm font-bold shadow-lg shadow-emerald-500/30 transition-all active:scale-95"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
              </svg>
              Agregar
            </button>
          ) : (
            <div className="flex items-center gap-2.5">
              <button onClick={onRemove} className={`h-9 w-9 rounded-full flex items-center justify-center font-bold transition-colors ${btnMinus}`}>−</button>
              <span className="w-6 text-center text-lg font-bold">{qty}</span>
              <button onClick={onAdd} className="h-9 w-9 rounded-full flex items-center justify-center font-bold bg-emerald-600 hover:bg-emerald-500 text-white transition-colors">+</button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Main component ───────────────────────────────────────────────────────────

export default function PublicMenuClient({
  slug,
  business,
  waBase,
  superCategories = [],
  categories,
  ungroupedProducts,
}: {
  slug: string;
  business: MenuBusiness & { [key: string]: any };
  waBase: string | null;
  superCategories?: import("./types").MenuSuperCategory[];
  categories: MenuCategory[];
  ungroupedProducts: MenuProduct[];
}) {
  const tracked = useRef(false);
  const tabsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (tracked.current || !slug) return;
    tracked.current = true;
    fetch(`${API_BASE}/api/analytics/menu-view/${slug}`, { method: "POST" }).catch(() => {});
  }, [slug]);

  // ── Cart state ──
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);

  // ── Product detail modal ──
  const [detailProduct, setDetailProduct] = useState<MenuProduct | null>(null);

  const cartCount = cart.reduce((s, i) => s + i.qty, 0);

  function addToCart(p: MenuProduct, categoryName?: string) {
    setCart((prev) => {
      const existing = prev.find((item) => item.id === p.id);
      if (existing) {
        return prev.map((item) => item.id === p.id ? { ...item, qty: item.qty + 1 } : item);
      }
      return [...prev, {
        id: p.id,
        name: p.name,
        price: p.price != null ? Number(p.price) : null,
        qty: 1,
        categoryName,
      }];
    });
  }

  function removeFromCart(id: number) {
    setCart((prev) => {
      const existing = prev.find((item) => item.id === id);
      if (existing && existing.qty > 1) {
        return prev.map((item) => item.id === id ? { ...item, qty: item.qty - 1 } : item);
      }
      return prev.filter((item) => item.id !== id);
    });
  }

  function getQty(id: number): number {
    return cart.find((item) => item.id === id)?.qty ?? 0;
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
    return {
      ...cat,
      sections: cat.sections?.map((s) => ({ ...s, products: s.products.filter((p) => p.name.toLowerCase().includes(query)) })).filter((s) => s.products.length > 0),
      products: cat.products.filter((p) => p.name.toLowerCase().includes(query)),
    };
  }

  const filteredSuperCategories = useMemo(() => {
    if (!searchQuery.trim()) return superCategories;
    const query = searchQuery.toLowerCase();
    return superCategories
      .map((sc) => ({
        ...sc,
        categories: sc.categories
          .map((c) => filterCategory(c, query))
          .filter((c) => (c.sections && c.sections.length > 0) || c.products.length > 0),
      }))
      .filter((sc) => sc.categories.length > 0);
  }, [superCategories, searchQuery]);

  const filteredCategories = useMemo(() => {
    if (!searchQuery.trim()) return categories;
    const query = searchQuery.toLowerCase();
    return categories
      .map((cat) => filterCategory(cat, query))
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
      orderDateEnabled: info.menuConfig?.orderDateEnabled === true,
      defaultCustom: info.menuConfig?.defaultCustom === true,
      productImageMode: (info.menuConfig?.productImageMode as "auto" | "all" | "none") || "auto",
      categoryImageMode: (info.menuConfig?.categoryImageMode as "auto" | "all" | "none") || "auto",
      cartOrderModes:
        Array.isArray(info.menuConfig?.cartOrderModes) && info.menuConfig.cartOrderModes.length > 0
          ? (info.menuConfig.cartOrderModes as string[])
          : ["takeaway", "delivery", "dinein", "custom"],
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
          onAdd={() => addToCart(detailProduct)}
          onRemove={() => removeFromCart(detailProduct.id)}
          onClose={() => setDetailProduct(null)}
          theme={theme}
          currencySymbol={businessInfo.currencySymbol}
          imageMode={businessInfo.productImageMode}
        />
      )}

      {/* Cart drawer */}
      {cartOpen && (
        <CartDrawer
          cart={cart}
          onAdd={(id) => {
            const item = cart.find((i) => i.id === id);
            if (item) addToCart({ id: item.id, name: item.name, price: item.price, status: "ACTIVE" }, item.categoryName);
          }}
          onRemove={removeFromCart}
          onClose={() => setCartOpen(false)}
          onClear={() => setCart([])}
          waBase={waBase}
          businessName={business.name}
          currencySymbol={businessInfo.currencySymbol}
          dateEnabled={businessInfo.orderDateEnabled}
          availableModes={businessInfo.cartOrderModes as OrderMode[]}
          theme={theme}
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
                  <p className="text-sm opacity-70 leading-relaxed mt-1 max-w-sm mx-auto">{businessInfo.description}</p>
                )}
                {business.address && (
                  <p className="text-xs opacity-50 flex items-center justify-center gap-1 mt-2">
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
                  Sitio web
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
                  : "inline-flex items-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2 text-sm font-medium text-white transition-colors"}
                style={customSecondary ? { backgroundColor: secondaryColor, color: secondaryTextColor } : undefined}
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>
                Pedir por WhatsApp
              </a>
            )}

            <button onClick={() => setAll(!allOpen)} className={`inline-flex items-center justify-center rounded-xl border px-4 py-2 text-sm ${t.button} transition-colors`}>
              {allOpen ? "Contraer todo" : "Expandir todo"}
            </button>

            <div className="flex gap-1">
              {([
                { th: "dark" as const, icon: "🌙", label: "Oscuro" },
                { th: "light" as const, icon: "☀️", label: "Claro" },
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
                🎨 Personalizado
              </button>
            </div>
          </div>

          {/* Search */}
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar productos..."
            className={`w-full rounded-xl border px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-emerald-500/50 ${t.input}`}
          />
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
                  Otros
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      <div className="mx-auto max-w-6xl px-4 pb-8">

        {/* No results */}
        {searchQuery && filteredSuperCategories.length === 0 && filteredCategories.length === 0 && filteredUngrouped.length === 0 && (
          <div className={`rounded-2xl border p-8 text-center ${t.card}`}>
            <p className="text-sm opacity-70">No se encontraron productos con "{searchQuery}"</p>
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
                      {sc.categories.length} {sc.categories.length === 1 ? "categoría" : "categorías"}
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
                                        <ProductRow key={p.id} p={p} qty={getQty(p.id)} onAdd={() => addToCart(p, cat.name)} onRemove={() => removeFromCart(p.id)} onViewDetail={() => setDetailProduct(p)} businessId={business.id} theme={theme} currencySymbol={businessInfo.currencySymbol} imageMode={businessInfo.productImageMode} />
                                      ))}
                                    </ul>
                                  )}
                                </div>
                              ))}
                              {cat.products.length > 0 && (
                                <>
                                  {cat.sections && cat.sections.length > 0 && (
                                    <div className={`px-5 py-3.5 border-b border-t border-l-4 border-l-emerald-500/60 ${t.sectionHeader}`}>
                                      <h4 className="text-base font-bold">Sin subcategoría</h4>
                                    </div>
                                  )}
                                  <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 p-3">
                                    {cat.products.map((p) => (
                                      <ProductRow key={p.id} p={p} qty={getQty(p.id)} onAdd={() => addToCart(p, cat.name)} onRemove={() => removeFromCart(p.id)} onViewDetail={() => setDetailProduct(p)} businessId={business.id} theme={theme} currencySymbol={businessInfo.currencySymbol} imageMode={businessInfo.productImageMode} />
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
                <h2 className="text-xl font-bold">Otros</h2>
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
                    <ProductRow key={p.id} p={p} qty={getQty(p.id)} onAdd={() => addToCart(p)} onRemove={() => removeFromCart(p.id)} onViewDetail={() => setDetailProduct(p)} businessId={business.id} theme={theme} currencySymbol={businessInfo.currencySymbol} imageMode={businessInfo.productImageMode} />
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
                              <ProductRow key={p.id} p={p} qty={getQty(p.id)} onAdd={() => addToCart(p, cat.name)} onRemove={() => removeFromCart(p.id)} onViewDetail={() => setDetailProduct(p)} businessId={business.id} theme={theme} currencySymbol={businessInfo.currencySymbol} imageMode={businessInfo.productImageMode} />
                            ))}
                          </ul>
                        )}
                      </div>
                    ))}

                    {cat.products.length > 0 && (
                      <>
                        {cat.sections && cat.sections.length > 0 && (
                          <div className={`px-5 py-3.5 border-b border-t border-l-4 border-l-emerald-500/60 ${t.sectionHeader}`}>
                            <h3 className="text-base font-bold">Sin subcategoría</h3>
                          </div>
                        )}
                        <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 p-3">
                          {cat.products.map((p) => (
                            <ProductRow key={p.id} p={p} qty={getQty(p.id)} onAdd={() => addToCart(p, cat.name)} onRemove={() => removeFromCart(p.id)} onViewDetail={() => setDetailProduct(p)} businessId={business.id} theme={theme} currencySymbol={businessInfo.currencySymbol} imageMode={businessInfo.productImageMode} />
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
        <footer className={`mt-10 border-t pt-6 text-sm opacity-80 ${t.footer}`}>
          {businessInfo.hours && (
            <div className="mb-6">
              <div className="font-semibold mb-3 text-base">🕐 Horarios de atención</div>
              <div className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm opacity-85">
                {[
                  { key: "monday", label: "Lunes" }, { key: "tuesday", label: "Martes" },
                  { key: "wednesday", label: "Miércoles" }, { key: "thursday", label: "Jueves" },
                  { key: "friday", label: "Viernes" }, { key: "saturday", label: "Sábado" },
                  { key: "sunday", label: "Domingo" },
                ].map(({ key, label }) => {
                  const hours = (businessInfo.hours as any)[key];
                  let hoursLabel: string;
                  if (typeof hours === "string") { hoursLabel = hours || "Cerrado"; }
                  else if (hours && typeof hours === "object" && "open" in hours) {
                    if (!(hours as any).open) { hoursLabel = "Cerrado"; }
                    else { const ranges = (hours as any).ranges as Array<{ from: string; to: string }>; hoursLabel = ranges?.length ? ranges.map((r) => `${r.from} - ${r.to}`).join(" / ") : "Abierto"; }
                  } else if (Array.isArray(hours)) { hoursLabel = hours.length ? hours.join(" - ") : "Cerrado"; }
                  else { hoursLabel = "Cerrado"; }
                  return (
                    <div key={key}>
                      <div className="font-medium">{label}</div>
                      <div className="opacity-70">{hoursLabel}</div>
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
                <div className="font-semibold mb-3 text-base">📍 Ubicación</div>
                <div className="rounded-xl overflow-hidden border border-white/10">
                  <iframe src={srcMatch[1]} width="100%" height="260" style={{ border: 0 }} allowFullScreen loading="lazy" referrerPolicy="no-referrer-when-downgrade" />
                </div>
              </div>
            );
          })()}

          {(businessInfo.cbu || businessInfo.alias) && (
            <div className="mb-6">
              <div className="font-semibold mb-3 text-base">🏦 Datos para transferencia</div>
              <div className="space-y-2 text-sm opacity-85">
                {businessInfo.cbu && <div className="flex flex-col gap-0.5"><span className="text-xs opacity-60 uppercase tracking-wide">CBU</span><span className="font-mono tracking-wider">{businessInfo.cbu}</span></div>}
                {businessInfo.alias && <div className="flex flex-col gap-0.5"><span className="text-xs opacity-60 uppercase tracking-wide">Alias</span><span className="font-mono">{businessInfo.alias}</span></div>}
              </div>
            </div>
          )}

          {businessInfo.reviewsEnabled && (
            <ReviewsSection slug={slug} theme={theme} primaryColor={businessInfo.primaryColor} cardColor={businessInfo.cardColor} />
          )}

          <p className="mt-6 text-xs text-center opacity-40">
            Hecho con{" "}
            <a href="https://nuviostudio.com/" target="_blank" rel="noreferrer" className="underline hover:opacity-70">Nuvio</a>
            {" "}· <span className="font-mono">/m/{slug}</span>
          </p>
        </footer>
      </div>

      <VirtualWaiter slug={slug} businessName={business.name} theme={theme} />

      {/* Floating cart button */}
      <button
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
          <span>{cartCount} {cartCount === 1 ? "producto" : "productos"}</span>
        ) : (
          <span>Ver pedido</span>
        )}
      </button>
    </div>
  );
}
