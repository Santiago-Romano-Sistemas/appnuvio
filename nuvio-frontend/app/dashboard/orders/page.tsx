"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { PageShell } from "@/components/layout/PageShell";
import { PageHeader } from "@/components/layout/PageHeader";
import { useTheme } from "@/context/ThemeContext";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { listOrders, updateOrderStatus, deleteOrder, getMyBusiness, type Order, type OrderItem } from "@/lib/api";
import { useTranslation } from "@/context/LanguageContext";
import { resolveMediaUrl } from "@/lib/media";
import { notify } from "@/lib/notify";
import ProductGallery from "@/components/ui/ProductGallery";
import { OrderNotificationsCard } from "./OrderNotificationsCard";
import { printReceipt, splitOrderNote, orderSubtotal, orderTotal, orderNumber, orderCustomer, type ReceiptBusiness } from "@/lib/receipt";

type StoredUser = { name: string; email: string };

// ── helpers ───────────────────────────────────────────────────────────────────

function fmtDate(iso: string) {
  return new Date(iso).toLocaleString("es-AR", {
    day: "2-digit", month: "2-digit", year: "numeric",
    hour: "2-digit", minute: "2-digit",
  });
}

function fmtQty(qty: number) {
  // qty almacenada como qty*100 (25 = 0.25 kg, 100 = 1 unidad)
  const v = qty / 100;
  return v === Math.floor(v) ? String(v) : v.toLocaleString("es-AR", { maximumFractionDigits: 2 });
}

function symbolFromCurrencyLabel(label: string | null | undefined): string {
  if (!label) return "$";
  return label.match(/\(([^)]+)\)/)?.[1] ?? "$";
}

// Todas las fotos del producto (portada + galería), sin repetidas.
function itemImages(item: OrderItem): string[] {
  const all = [item.product?.imageUrl, ...(item.product?.images ?? [])].map((u) => resolveMediaUrl(u));
  return Array.from(new Set(all.filter((u): u is string => !!u)));
}

// Miniatura del producto; si no tiene foto (o se borró), la inicial.
// Con onOpen, tocarla abre la foto en grande.
function ItemThumb({ item, size, isLight, onOpen }: { item: OrderItem; size: "sm" | "md"; isLight: boolean; onOpen?: () => void }) {
  const src = itemImages(item)[0] ?? null;
  const [broken, setBroken] = useState(false);
  const box = size === "md" ? "h-14 w-14 sm:h-16 sm:w-16 rounded-xl text-base" : "h-8 w-8 rounded-lg text-xs";
  if (src && !broken) {
    const img = (
      <img
        src={src}
        alt=""
        loading="lazy"
        onError={() => setBroken(true)}
        className={`${box} shrink-0 object-cover border ${isLight ? "border-gray-200" : "border-slate-700"}`}
      />
    );
    if (!onOpen) return img;
    return (
      <button
        type="button"
        onClick={onOpen}
        aria-label={`Ver foto de ${item.nameSnapshot}`}
        className="group relative shrink-0 rounded-xl transition-transform hover:scale-105 active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
      >
        {img}
        <span className="pointer-events-none absolute bottom-1 right-1 flex h-5 w-5 items-center justify-center rounded-full bg-black/55 text-white opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
          <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-4.35-4.35M11 8v6m-3-3h6m5 0a8 8 0 11-16 0 8 8 0 0116 0z" />
          </svg>
        </span>
      </button>
    );
  }
  return (
    <span className={`${box} shrink-0 flex items-center justify-center font-bold border ${isLight ? "bg-gray-100 border-gray-200 text-gray-400" : "bg-slate-800 border-slate-700 text-slate-500"}`}>
      {item.nameSnapshot.trim().charAt(0).toUpperCase() || "?"}
    </span>
  );
}

// Foto en grande, como el detalle del menú: se desliza si hay varias.
function PhotoViewer({ item, onClose }: { item: OrderItem; onClose: () => void }) {
  const srcs = itemImages(item);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [onClose]);

  return (
    <div
      className="anim-overlay fixed inset-0 z-60 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={item.nameSnapshot}
    >
      <div
        className="anim-sheet relative w-full sm:max-w-lg overflow-hidden rounded-t-3xl sm:rounded-3xl bg-slate-900 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative aspect-square w-full bg-black">
          <ProductGallery srcs={srcs} alt={item.nameSnapshot} />
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-sm transition hover:bg-black/75 active:scale-90"
          >
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
        <div className="px-5 py-4 text-slate-100" style={{ paddingBottom: "max(1rem, env(safe-area-inset-bottom))" }}>
          <p className="text-base font-bold leading-snug">{item.nameSnapshot}</p>
        </div>
      </div>
    </div>
  );
}

// ── componente principal ───────────────────────────────────────────────────────

export default function OrdersPage() {
  const router = useRouter();
  const { theme } = useTheme();
  const isLight = theme === "light";
  const { t } = useTranslation();

  const [user, setUser] = useState<StoredUser | null>(null);
  const [business, setBusiness] = useState<ReceiptBusiness>({ name: "" });

  useEffect(() => {
    if (typeof window === "undefined") return;
    const raw = localStorage.getItem("nuvio_user");
    const token = localStorage.getItem("nuvio_token");
    if (!raw || !token) return router.replace("/login");
    try {
      const u = JSON.parse(raw);
      setUser({ name: u.name, email: u.email });
    } catch {
      router.replace("/login");
    }
    setBusiness({
      name: localStorage.getItem("nuvio_business_name") ?? "",
      logo: resolveMediaUrl(localStorage.getItem("nuvio_business_logo")),
    });
    // Datos del encabezado del recibo (dirección, WhatsApp, moneda).
    getMyBusiness()
      .then((b) =>
        setBusiness({
          name: b.name,
          address: b.address,
          whatsapp: b.whatsapp,
          logo: resolveMediaUrl(b.logo),
          currencySymbol: symbolFromCurrencyLabel(b.menuConfig?.currency),
        })
      )
      .catch(() => {});
  }, [router]);

  const handleLogout = () => {
    ["nuvio_user","nuvio_token","nuvio_business_slug","nuvio_business_id","nuvio_business_name","nuvio_business_logo","nuvio_ai_chat"]
      .forEach((k) => localStorage.removeItem(k));
    sessionStorage.removeItem("nuvio_payment_alert_shown");
    router.replace("/login");
  };

  const STATUS_LABEL: Record<string, string> = {
    NEW: t("orders.filter_new"),
    DONE: t("orders.filter_ready"),
    CANCELLED: t("orders.filter_cancelled"),
  };

  const symbol = business.currencySymbol || "$";
  const money = (n: number) => `${symbol} ${new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 }).format(n)}`;

  const bg       = isLight ? "bg-gray-50 text-gray-900"           : "bg-slate-950 text-slate-100";
  const card     = isLight ? "bg-white border-gray-200 shadow-sm" : "bg-slate-800/60 border-slate-700/50";
  const textSub  = isLight ? "text-gray-500"                      : "text-slate-400";
  const divider  = isLight ? "border-gray-100"                    : "border-slate-700/50";
  const btnBase  = isLight ? "border-gray-200 bg-white hover:bg-gray-50 text-gray-700" : "border-slate-600 bg-slate-700 hover:bg-slate-600 text-slate-200";

  const [orders, setOrders] = useState<Order[]>([]);
  const [filter, setFilter] = useState<"ALL" | "NEW" | "DONE" | "CANCELLED">("ALL");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actionId, setActionId] = useState<number | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<number | null>(null);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [removingId, setRemovingId] = useState<number | null>(null);
  const [photoItem, setPhotoItem] = useState<OrderItem | null>(null);

  async function load(opts?: { silent?: boolean }) {
    if (opts?.silent) setRefreshing(true); else setLoading(true);
    setError(null);
    try {
      const res = await listOrders({ limit: 100 });
      setOrders(res.orders);
    } catch (e: any) {
      setError(e.message || t("orders.load_error"));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { load(); }, []);

  // Cuando llega la notificación push de un pedido nuevo, la lista se actualiza sola.
  useEffect(() => {
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
    const onMessage = (e: MessageEvent) => { if (e.data?.type === "nuvio:new-order") load({ silent: true }); };
    navigator.serviceWorker.addEventListener("message", onMessage);
    return () => navigator.serviceWorker.removeEventListener("message", onMessage);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleStatus(id: number, status: Order["status"]) {
    setActionId(id);
    try {
      const res = await updateOrderStatus(id, status);
      setOrders((prev) => prev.map((o) => o.id === id ? res.order : o));
      const no = orderNumber(res.order);
      if (status === "DONE") notify.success(t("orders.marked_ready_toast", { id: no }));
      else if (status === "CANCELLED") notify.info(t("orders.cancelled_toast", { id: no }));
      else notify.info(t("orders.reset_toast", { id: no }));
    } catch (e: any) {
      notify.error(e?.message || t("orders.update_error"));
    } finally {
      setActionId(null);
    }
  }

  async function handleDelete(id: number) {
    setActionId(id);
    const deleted = orders.find((o) => o.id === id);
    const no = deleted ? orderNumber(deleted) : id;
    try {
      await deleteOrder(id);
      // Primero se anima la salida de la tarjeta y después se saca de la lista.
      setRemovingId(id);
      setTimeout(() => {
        setOrders((prev) => prev.filter((o) => o.id !== id));
        setRemovingId(null);
      }, 260);
      notify.success(t("orders.deleted_toast", { id: no }));
    } catch (e: any) {
      notify.error(e?.message || t("orders.delete_error"));
    } finally {
      setActionId(null);
      setDeleteConfirm(null);
    }
  }

  function handlePrint(order: Order) {
    printReceipt(order, { ...business, name: business.name || "Nuvio" });
  }

  const visible = filter === "ALL" ? orders : orders.filter((o) => o.status === filter);

  const counts = {
    ALL: orders.length,
    NEW: orders.filter((o) => o.status === "NEW").length,
    DONE: orders.filter((o) => o.status === "DONE").length,
    CANCELLED: orders.filter((o) => o.status === "CANCELLED").length,
  };

  if (!user) return null;

  return (
    <PageShell>
      <PageHeader
        title={t("orders.title")}
        subtitle={t("orders.subtitle")}
        user={user}
        onLogout={handleLogout}
      />

      <div className={`min-h-screen ${bg} pb-16`}>
        <div className="mx-auto max-w-4xl px-0 sm:px-4 py-4 sm:py-8 space-y-5">

          <OrderNotificationsCard isLight={isLight} />

          {/* Filtros + actualizar */}
          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex gap-2 overflow-x-auto pb-1 -mb-1 flex-1 min-w-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {(["ALL", "NEW", "DONE", "CANCELLED"] as const).map((s) => {
                const active = filter === s;
                const color =
                  s === "NEW"       ? (active ? "bg-blue-600 border-blue-500 text-white"     : `${btnBase} hover:border-blue-400`)
                  : s === "DONE"    ? (active ? "bg-emerald-600 border-emerald-500 text-white" : `${btnBase} hover:border-emerald-400`)
                  : s === "CANCELLED" ? (active ? "bg-red-600 border-red-500 text-white"       : `${btnBase} hover:border-red-400`)
                  : (active ? (isLight ? "bg-gray-800 border-gray-700 text-white" : "bg-slate-200 border-slate-300 text-slate-900") : btnBase);
                return (
                  <button
                    key={s}
                    onClick={() => setFilter(s)}
                    className={`shrink-0 h-9 px-3 rounded-xl border text-xs font-semibold transition-all active:scale-95 ${color}`}
                  >
                    {s === "ALL" ? t("orders.filter_all") : STATUS_LABEL[s]}
                    <span className="ml-1.5 tabular-nums opacity-70">{counts[s]}</span>
                  </button>
                );
              })}
            </div>
            <button
              onClick={() => load({ silent: true })}
              disabled={refreshing}
              className={`shrink-0 h-9 px-3 sm:px-4 rounded-xl border text-sm font-medium transition-all active:scale-95 flex items-center gap-2 ${btnBase}`}
            >
              <svg className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              <span className="hidden sm:inline">{t("orders.update_btn")}</span>
            </button>
          </div>

          {/* Contenido */}
          {loading ? (
            <div className="space-y-3">
              {[0, 1, 2].map((i) => (
                <div key={i} className={`h-16 rounded-2xl border animate-pulse ${card}`} />
              ))}
            </div>
          ) : error ? (
            <div className="py-10 text-center text-red-400 text-sm animate-fade-in">{error}</div>
          ) : visible.length === 0 ? (
            <div className={`py-20 text-center animate-fade-in ${textSub}`}>
              <div className="text-4xl mb-3">📋</div>
              <p className="text-sm font-medium">
                {filter === "ALL" ? t("orders.no_orders") : t("orders.no_orders_status").replace("{status}", STATUS_LABEL[filter as Order["status"]] ?? filter)}
              </p>
              <p className="text-xs mt-1 opacity-60">
                {t("orders.hint")}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {visible.map((order, idx) => {
                const subtotal = orderSubtotal(order);
                const total = orderTotal(order);
                const discount = order.discount ?? 0;
                const expanded = expandedId === order.id;
                const busy = actionId === order.id;
                const { mode, note } = splitOrderNote(order.note);
                const customer = orderCustomer(order);

                const statusBadge =
                  order.status === "NEW"
                    ? "bg-blue-500/15 text-blue-400 border-blue-500/30"
                    : order.status === "DONE"
                    ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/30"
                    : "bg-red-500/15 text-red-400 border-red-500/30";

                return (
                  <div
                    key={order.id}
                    style={{ animationDelay: `${Math.min(idx, 10) * 35}ms` }}
                    className={`rounded-2xl border overflow-hidden transition-all ${removingId === order.id ? "anim-collapse-out" : "anim-list-item"} ${card}`}
                  >
                    {/* Row principal */}
                    <button
                      onClick={() => setExpandedId(expanded ? null : order.id)}
                      aria-expanded={expanded}
                      className="w-full flex items-center gap-3 px-3 sm:px-5 py-3 sm:py-4 text-left min-w-0"
                    >
                      {/* Fotos de los productos, apiladas */}
                      <div className="flex -space-x-3 shrink-0">
                        {order.items.slice(0, 3).map((item) => (
                          <span key={item.id} className={`rounded-lg ring-2 ${isLight ? "ring-white" : "ring-slate-800"}`}>
                            <ItemThumb item={item} size="sm" isLight={isLight} />
                          </span>
                        ))}
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="shrink-0 text-xs font-mono font-bold opacity-50">#{orderNumber(order)}</span>
                          <span className="text-sm font-medium truncate">
                            {order.items.map((i) => i.nameSnapshot).join(", ")}
                          </span>
                        </div>
                        <div className={`text-xs mt-0.5 truncate ${textSub}`}>
                          {customer[0] ? `${customer[0].value} · ` : ""}{fmtDate(order.createdAt)}{mode ? ` · ${mode}` : ""}
                        </div>
                      </div>

                      <div className="shrink-0 flex flex-col items-end gap-1">
                        {subtotal > 0 && (
                          <span className="text-sm font-bold tabular-nums">{money(total)}</span>
                        )}
                        <span className={`px-2 py-0.5 rounded-full border text-[11px] font-semibold ${statusBadge}`}>
                          {STATUS_LABEL[order.status]}
                        </span>
                      </div>

                      <svg
                        className={`w-4 h-4 shrink-0 transition-transform duration-300 ${textSub} ${expanded ? "rotate-180" : ""}`}
                        fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}
                      >
                        <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                      </svg>
                    </button>

                    {/* Detalle expandido (abre/cierra con animación de altura) */}
                    <div className={`grid transition-[grid-template-rows] duration-300 ease-out ${expanded ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}>
                      {/* inert: cerrado, sus botones no se alcanzan con Tab */}
                      <div className="overflow-hidden" inert={!expanded}>
                        <div className={`border-t px-3 sm:px-5 py-4 space-y-4 ${divider}`}>

                          {/* Items con foto */}
                          <div className="space-y-2">
                            {order.items.map((item) => {
                              const lineTotal = item.priceSnapshot != null
                                ? (item.qty / 100) * item.priceSnapshot
                                : null;
                              return (
                                <div key={item.id} className="flex items-center gap-3 text-sm">
                                  <ItemThumb
                                    item={item}
                                    size="md"
                                    isLight={isLight}
                                    onOpen={itemImages(item).length > 0 ? () => setPhotoItem(item) : undefined}
                                  />
                                  <div className="flex-1 min-w-0">
                                    <div className="font-medium leading-snug wrap-break-word">{item.nameSnapshot}</div>
                                    <div className={`text-xs ${textSub}`}>
                                      {fmtQty(item.qty)} ×{item.priceSnapshot != null ? ` ${money(item.priceSnapshot)}` : ""}
                                    </div>
                                  </div>
                                  {lineTotal != null && (
                                    <span className="shrink-0 font-semibold tabular-nums">{money(lineTotal)}</span>
                                  )}
                                </div>
                              );
                            })}

                            {subtotal > 0 && (
                              <div className={`pt-2 mt-1 border-t space-y-1 ${divider}`}>
                                {discount > 0 && (
                                  <>
                                    <div className={`flex justify-between gap-3 text-sm ${textSub}`}>
                                      <span>{t("orders.subtotal")}</span>
                                      <span className="tabular-nums">{money(subtotal)}</span>
                                    </div>
                                    <div className="flex justify-between gap-3 text-sm font-medium text-emerald-500">
                                      <span className="truncate">🏷️ {order.discountLabel || t("orders.discount")}</span>
                                      <span className="tabular-nums shrink-0">−{money(discount)}</span>
                                    </div>
                                  </>
                                )}
                                <div className="flex justify-between gap-3 text-base font-bold">
                                  <span>{t("orders.total")}</span>
                                  <span className="tabular-nums">{money(total)}</span>
                                </div>
                              </div>
                            )}
                          </div>

                          {/* Datos del cliente */}
                          {customer.length > 0 && (
                            <div className={`rounded-xl border px-3 py-2.5 ${isLight ? "bg-slate-50 border-slate-200" : "bg-slate-900/50 border-slate-700"}`}>
                              <p className={`text-[11px] font-bold uppercase tracking-wider mb-1.5 ${textSub}`}>👤 {t("orders.customer_data")}</p>
                              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5 text-sm">
                                {customer.map((f, i) => (
                                  <div key={i} className="min-w-0">
                                    <dt className={`text-xs ${textSub}`}>{f.label}</dt>
                                    <dd className="font-medium wrap-break-word select-text">{f.value}</dd>
                                  </div>
                                ))}
                              </dl>
                            </div>
                          )}

                          {/* Nota */}
                          {note && (
                            <div className={`text-sm rounded-xl px-3 py-2 border whitespace-pre-wrap wrap-break-word ${isLight ? "bg-amber-50 border-amber-200 text-amber-900" : "bg-amber-500/10 border-amber-500/20 text-amber-200"}`}>
                              <span className="font-semibold">{t("orders.note")}: </span>{note}
                            </div>
                          )}

                          {/* Acciones */}
                          <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 sm:flex-wrap">
                            {order.status !== "DONE" && (
                              <button
                                onClick={() => handleStatus(order.id, "DONE")}
                                disabled={busy}
                                className="h-10 sm:h-9 px-4 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white transition-all active:scale-95"
                              >
                                ✓ {t("orders.mark_ready")}
                              </button>
                            )}
                            {order.status !== "CANCELLED" && (
                              <button
                                onClick={() => handleStatus(order.id, "CANCELLED")}
                                disabled={busy}
                                className="h-10 sm:h-9 px-4 rounded-xl text-xs font-bold bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white transition-all active:scale-95"
                              >
                                ✕ {t("orders.cancel_order")}
                              </button>
                            )}
                            {order.status !== "NEW" && (
                              <button
                                onClick={() => handleStatus(order.id, "NEW")}
                                disabled={busy}
                                className={`h-10 sm:h-9 px-4 rounded-xl text-xs font-medium border transition-all active:scale-95 ${btnBase}`}
                              >
                                ↩ {t("orders.reset")}
                              </button>
                            )}
                            <button
                              onClick={() => handlePrint(order)}
                              className={`h-10 sm:h-9 px-4 rounded-xl text-xs font-semibold border transition-all active:scale-95 flex items-center justify-center gap-1.5 ${btnBase}`}
                            >
                              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                <path strokeLinecap="round" strokeLinejoin="round" d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
                              </svg>
                              {t("orders.print_receipt")}
                            </button>

                            <button
                              onClick={() => setDeleteConfirm(order.id)}
                              className={`h-10 sm:h-9 px-3 rounded-xl text-xs border transition-all active:scale-95 sm:ml-auto text-red-400 ${isLight ? "border-red-200 hover:bg-red-50" : "border-red-900/60 hover:bg-red-950/40"}`}
                            >
                              {t("orders.delete")}
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {photoItem && <PhotoViewer item={photoItem} onClose={() => setPhotoItem(null)} />}

      <ConfirmDialog
        open={deleteConfirm !== null}
        title={t("orders.delete_confirm_title", {
          id: (() => { const o = orders.find((x) => x.id === deleteConfirm); return o ? orderNumber(o) : ""; })(),
        })}
        message={t("orders.delete_confirm_msg")}
        confirmText={t("orders.delete")}
        danger
        onConfirm={() => deleteConfirm !== null && handleDelete(deleteConfirm)}
        onClose={() => setDeleteConfirm(null)}
      />
    </PageShell>
  );
}
