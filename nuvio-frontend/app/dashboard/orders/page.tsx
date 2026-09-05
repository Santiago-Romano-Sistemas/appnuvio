"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { PageShell } from "@/components/layout/PageShell";
import { PageHeader } from "@/components/layout/PageHeader";
import { useTheme } from "@/context/ThemeContext";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { listOrders, updateOrderStatus, deleteOrder, type Order } from "@/lib/api";
import { useTranslation } from "@/context/LanguageContext";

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

function fmtMoney(n: number) {
  return `$ ${new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 }).format(n)}`;
}

function orderTotal(order: Order): number {
  return order.items.reduce((s, i) => {
    if (i.priceSnapshot == null) return s;
    return s + (i.qty / 100) * i.priceSnapshot;
  }, 0);
}

// ── componente principal ───────────────────────────────────────────────────────

export default function OrdersPage() {
  const router = useRouter();
  const { theme } = useTheme();
  const isLight = theme === "light";
  const { t } = useTranslation();

  const [user, setUser] = useState<StoredUser | null>(null);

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

  const bg       = isLight ? "bg-gray-50 text-gray-900"           : "bg-slate-950 text-slate-100";
  const card     = isLight ? "bg-white border-gray-200 shadow-sm" : "bg-slate-800/60 border-slate-700/50";
  const textSub  = isLight ? "text-gray-500"                      : "text-slate-400";
  const divider  = isLight ? "border-gray-100"                    : "border-slate-700/50";
  const btnBase  = isLight ? "border-gray-200 bg-white hover:bg-gray-50 text-gray-700" : "border-slate-600 bg-slate-700 hover:bg-slate-600 text-slate-200";

  const [orders, setOrders] = useState<Order[]>([]);
  const [filter, setFilter] = useState<"ALL" | "NEW" | "DONE" | "CANCELLED">("ALL");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionId, setActionId] = useState<number | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<number | null>(null);
  const [expandedId, setExpandedId] = useState<number | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await listOrders({ limit: 100 });
      setOrders(res.orders);
    } catch (e: any) {
      setError(e.message || "Error cargando pedidos");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  async function handleStatus(id: number, status: Order["status"]) {
    setActionId(id);
    try {
      const res = await updateOrderStatus(id, status);
      setOrders((prev) => prev.map((o) => o.id === id ? res.order : o));
    } catch {
      // silently ignore
    } finally {
      setActionId(null);
    }
  }

  async function handleDelete(id: number) {
    setActionId(id);
    try {
      await deleteOrder(id);
      setOrders((prev) => prev.filter((o) => o.id !== id));
    } catch {
      // silently ignore
    } finally {
      setActionId(null);
      setDeleteConfirm(null);
    }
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
        <div className="mx-auto max-w-4xl px-4 py-8 space-y-6">

          {/* Header */}
          <div className="flex items-center justify-end gap-4 flex-wrap">
            <button
              onClick={load}
              className={`h-9 px-4 rounded-xl border text-sm font-medium transition-colors ${btnBase}`}
            >
              {t("orders.update_btn")}
            </button>
          </div>

          {/* Filtros de estado */}
          <div className="flex gap-2 flex-wrap">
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
                  className={`h-8 px-3 rounded-lg border text-xs font-semibold transition-colors ${color}`}
                >
                  {s === "ALL" ? t("orders.filter_all") : STATUS_LABEL[s]} ({counts[s]})
                </button>
              );
            })}
          </div>

          {/* Contenido */}
          {loading ? (
            <div className={`py-20 text-center text-sm ${textSub}`}>{t("orders.loading")}</div>
          ) : error ? (
            <div className="py-10 text-center text-red-400 text-sm">{error}</div>
          ) : visible.length === 0 ? (
            <div className={`py-20 text-center ${textSub}`}>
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
              {visible.map((order) => {
                const total = orderTotal(order);
                const expanded = expandedId === order.id;
                const busy = actionId === order.id;

                const statusBadge =
                  order.status === "NEW"
                    ? "bg-blue-500/15 text-blue-400 border-blue-500/30"
                    : order.status === "DONE"
                    ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/30"
                    : "bg-red-500/15 text-red-400 border-red-500/30";

                return (
                  <div key={order.id} className={`rounded-2xl border overflow-hidden ${card}`}>
                    {/* Row principal */}
                    <button
                      onClick={() => setExpandedId(expanded ? null : order.id)}
                      className="w-full flex items-center gap-2 sm:gap-3 px-4 sm:px-5 py-3 sm:py-4 text-left min-w-0"
                    >
                      {/* Número */}
                      <span className={`shrink-0 text-xs font-mono font-bold opacity-40`}>#{order.id}</span>

                      {/* Fecha — oculta en mobile */}
                      <span className={`shrink-0 text-xs hidden sm:inline ${textSub}`}>{fmtDate(order.createdAt)}</span>

                      {/* Items resumidos */}
                      <span className="flex-1 text-sm truncate min-w-0">
                        {order.items.map((i) => i.nameSnapshot).join(", ")}
                      </span>

                      {/* Total — más chico en mobile */}
                      {total > 0 && (
                        <span className="shrink-0 text-xs sm:text-sm font-bold tabular-nums">{fmtMoney(total)}</span>
                      )}

                      {/* Estado badge */}
                      <span className={`shrink-0 px-2.5 py-1 rounded-full border text-xs font-semibold ${statusBadge}`}>
                        {STATUS_LABEL[order.status]}
                      </span>

                      {/* Chevron */}
                      <svg
                        className={`w-4 h-4 shrink-0 transition-transform ${textSub} ${expanded ? "rotate-180" : ""}`}
                        fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}
                      >
                        <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                      </svg>
                    </button>

                    {/* Detalle expandido */}
                    {expanded && (
                      <div className={`border-t px-4 sm:px-5 py-4 space-y-4 ${divider}`}>

                        {/* Fecha (visible solo en mobile) */}
                        <p className={`text-xs sm:hidden ${textSub}`}>{fmtDate(order.createdAt)}</p>

                        {/* Items */}
                        <div className="space-y-1.5">
                          {order.items.map((item) => {
                            const qty = fmtQty(item.qty);
                            const lineTotal = item.priceSnapshot != null
                              ? (item.qty / 100) * item.priceSnapshot
                              : null;
                            return (
                              <div key={item.id} className="flex items-baseline justify-between gap-3 text-sm">
                                <span>{qty}× {item.nameSnapshot}</span>
                                {lineTotal != null && (
                                  <span className={`shrink-0 font-medium ${textSub}`}>{fmtMoney(lineTotal)}</span>
                                )}
                              </div>
                            );
                          })}
                          {total > 0 && (
                            <div className={`flex items-baseline justify-between gap-3 text-sm font-bold pt-1 border-t mt-1 ${divider}`}>
                              <span>Total</span>
                              <span>{fmtMoney(total)}</span>
                            </div>
                          )}
                        </div>

                        {/* Nota */}
                        {order.note && (
                          <div className={`text-xs rounded-xl px-3 py-2 border ${isLight ? "bg-gray-50 border-gray-200 text-gray-600" : "bg-slate-900/50 border-slate-700 text-slate-400"}`}>
                            {order.note}
                          </div>
                        )}

                        {/* Acciones de estado */}
                        <div className="flex items-center gap-2 flex-wrap">
                          {order.status !== "DONE" && (
                            <button
                              onClick={() => handleStatus(order.id, "DONE")}
                              disabled={busy}
                              className="h-8 px-4 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white transition-colors"
                            >
                              ✓ Marcar como listo
                            </button>
                          )}
                          {order.status !== "CANCELLED" && (
                            <button
                              onClick={() => handleStatus(order.id, "CANCELLED")}
                              disabled={busy}
                              className="h-8 px-4 rounded-xl text-xs font-bold bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white transition-colors"
                            >
                              ✕ Cancelar pedido
                            </button>
                          )}
                          {order.status !== "NEW" && (
                            <button
                              onClick={() => handleStatus(order.id, "NEW")}
                              disabled={busy}
                              className={`h-8 px-4 rounded-xl text-xs font-medium border transition-colors ${btnBase}`}
                            >
                              ↩ Restablecer
                            </button>
                          )}

                          {/* Eliminar */}
                          <div className="ml-auto">
                            <button
                              onClick={() => setDeleteConfirm(order.id)}
                              className={`h-8 px-3 rounded-xl text-xs border transition-colors ${btnBase} opacity-60 hover:opacity-100`}
                            >
                              Eliminar
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={deleteConfirm !== null}
        title={`¿Eliminar pedido #${deleteConfirm ?? ""}?`}
        message="Esta acción no se puede deshacer."
        confirmText="Eliminar"
        danger
        onConfirm={() => deleteConfirm !== null && handleDelete(deleteConfirm)}
        onClose={() => setDeleteConfirm(null)}
      />
    </PageShell>
  );
}
