"use client";

import { useEffect, useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

import { PageShell } from "@/components/layout/PageShell";
import { PageHeader } from "@/components/layout/PageHeader";
import { useTheme } from "@/context/ThemeContext";
import { notify } from "@/lib/notify";

type StoredUser = { name: string; email: string };

type AnalyticsSummary = {
  totalViews: number;
  viewsToday: number;
  viewsLast7Days: number;
  viewsLast30Days: number;
  totalClicks: number;
  clicksLast7Days: number;
};

type TopProduct = {
  productId: number;
  productName: string;
  clicks: number;
};

type ViewByDay = {
  date: string;
  count: number;
};

type PremiumAnalytics = {
  hourlyVisits: { hour: number; count: number }[];
  weeklyTrend: {
    thisWeekViews: number;
    lastWeekViews: number;
    thisWeekClicks: number;
    lastWeekClicks: number;
  };
  categoryClicks: { name: string; clicks: number }[];
};

type Period = "today" | "7d" | "30d" | "all";
type ActiveTab = "visits" | "products" | "premium";

const PERIODS: { key: Period; label: string }[] = [
  { key: "today", label: "Hoy" },
  { key: "7d", label: "7 días" },
  { key: "30d", label: "30 días" },
  { key: "all", label: "Todo" },
];

function TrendBadge({ current, previous, label }: { current: number; previous: number; label: string }) {
  const diff = current - previous;
  const pct = previous > 0 ? Math.round((diff / previous) * 100) : null;
  const isUp = diff >= 0;
  return (
    <div className="flex flex-col items-center gap-0.5">
      <span className={`text-xs font-semibold ${isUp ? "text-emerald-400" : "text-red-400"}`}>
        {pct !== null ? `${isUp ? "+" : ""}${pct}%` : "—"}
      </span>
      <span className="text-[10px] text-slate-500">{label}</span>
    </div>
  );
}

export default function AnalyticsPage() {
  const router = useRouter();
  const { theme } = useTheme();
  const isLight = theme === "light";

  const [user, setUser] = useState<StoredUser | null>(null);
  const [businessId, setBusinessId] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [period, setPeriod] = useState<Period>("7d");
  const [activeTab, setActiveTab] = useState<ActiveTab>("visits");

  const [summary, setSummary] = useState<AnalyticsSummary | null>(null);
  const [topProducts, setTopProducts] = useState<TopProduct[]>([]);
  const [viewsByDay, setViewsByDay] = useState<ViewByDay[]>([]);

  const [premiumData, setPremiumData] = useState<PremiumAnalytics | null>(null);
  const [premiumLocked, setPremiumLocked] = useState(false);
  const [premiumLoading, setPremiumLoading] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const raw = localStorage.getItem("nuvio_user");
    const token = localStorage.getItem("nuvio_token");
    if (!raw || !token) return router.replace("/login");
    try {
      const u = JSON.parse(raw);
      setUser({ name: u.name, email: u.email });
      const bizId = localStorage.getItem("nuvio_business_id");
      if (bizId) setBusinessId(Number(bizId));
    } catch {
      router.replace("/login");
    }
  }, [router]);

  const handleLogout = () => {
    localStorage.removeItem("nuvio_user");
    localStorage.removeItem("nuvio_token");
    localStorage.removeItem("nuvio_business_slug");
    localStorage.removeItem("nuvio_business_id");
    localStorage.removeItem("nuvio_business_name");
    localStorage.removeItem("nuvio_business_logo");
    sessionStorage.removeItem("nuvio_payment_alert_shown");
    localStorage.removeItem("nuvio_ai_chat");
    router.replace("/login");
  };

  async function loadAnalytics() {
    if (!businessId) return;
    try {
      setLoading(true);
      const token = localStorage.getItem("nuvio_token");
      const apiBase = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:3001";
      const res = await fetch(`${apiBase}/api/analytics/business/${businessId}/summary`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error("Error cargando analytics");
      const data = await res.json();
      setSummary(data.summary);
      setTopProducts(data.topProducts || []);
      setViewsByDay(data.viewsByDay || []);
    } catch (e: any) {
      notify.error(e?.message || "Error cargando estadísticas");
    } finally {
      setLoading(false);
    }
  }

  async function loadPremiumAnalytics() {
    if (!businessId || premiumData || premiumLocked) return;
    try {
      setPremiumLoading(true);
      const token = localStorage.getItem("nuvio_token");
      const apiBase = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:3001";
      const res = await fetch(`${apiBase}/api/analytics/business/${businessId}/premium`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 403) {
        setPremiumLocked(true);
        return;
      }
      if (!res.ok) throw new Error("Error cargando analytics premium");
      const data = await res.json();
      setPremiumData(data);
    } catch (e: any) {
      notify.error(e?.message || "Error cargando estadísticas premium");
    } finally {
      setPremiumLoading(false);
    }
  }

  useEffect(() => {
    if (!user || !businessId) return;
    loadAnalytics();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, businessId]);

  useEffect(() => {
    if (activeTab === "premium" && businessId && !premiumData && !premiumLocked) {
      loadPremiumAnalytics();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, businessId]);

  const periodViews = useMemo(() => {
    if (!summary) return 0;
    if (period === "today") return summary.viewsToday;
    if (period === "7d") return summary.viewsLast7Days;
    if (period === "30d") return summary.viewsLast30Days;
    return summary.totalViews;
  }, [summary, period]);

  const periodClicks = useMemo(() => {
    if (!summary) return null;
    if (period === "7d") return summary.clicksLast7Days;
    if (period === "all") return summary.totalClicks;
    return null;
  }, [summary, period]);

  const conversionRate = useMemo(() => {
    if (!periodViews || periodViews === 0) return null;
    if (periodClicks === null || periodClicks === 0) return null;
    return ((periodClicks / periodViews) * 100).toFixed(1);
  }, [periodViews, periodClicks]);

  const filteredDays = useMemo(() => {
    if (period === "today") {
      const today = new Date().toISOString().split("T")[0];
      return viewsByDay.filter(d => d.date === today);
    }
    if (period === "7d") return viewsByDay.slice(-7);
    if (period === "30d") return viewsByDay.slice(-30);
    return viewsByDay;
  }, [viewsByDay, period]);

  const maxDayCount = filteredDays.length > 0 ? Math.max(...filteredDays.map((d) => d.count), 1) : 1;

  if (!user) return null;

  // ── Style tokens ───────────────────────────────────────────────────────────
  const backLinkClass = isLight
    ? "inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 shadow-sm transition-all"
    : "inline-flex items-center gap-2 rounded-xl border border-slate-700/60 bg-slate-900/60 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800 hover:border-slate-500 hover:text-slate-100 transition-all";

  const filterWrapClass = isLight
    ? "flex rounded-xl border border-slate-200 bg-white p-1 gap-0.5 shadow-sm"
    : "flex rounded-xl border border-slate-700 bg-slate-900/80 p-1 gap-0.5";

  const filterBtnInactive = isLight
    ? "text-slate-500 hover:text-slate-800 hover:bg-slate-100"
    : "text-slate-400 hover:text-slate-200";

  const refreshBtnClass = isLight
    ? "rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50 shadow-sm transition-colors"
    : "rounded-xl border border-slate-700 bg-slate-900/80 px-3 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800 disabled:opacity-50 transition-colors";

  const mainCardClass = isLight
    ? "rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
    : "rounded-2xl border border-slate-700/50 bg-slate-900 p-6";

  const chartBarBg = isLight ? "bg-slate-200" : "bg-slate-800";

  const tabsBorderClass = isLight ? "flex gap-0 border-b border-slate-200" : "flex gap-0 border-b border-slate-700/50";

  const tabInactiveClass = isLight
    ? "border-transparent text-slate-400 hover:text-slate-700"
    : "border-transparent text-slate-500 hover:text-slate-300";

  const badgeClass = isLight
    ? "text-slate-500 bg-slate-100 px-2.5 py-1 rounded-full border border-slate-200"
    : "text-slate-500 bg-slate-800 px-2.5 py-1 rounded-full border border-slate-700";

  const dateClass = isLight ? "text-xs text-slate-500 w-20 shrink-0 text-right" : "text-xs text-slate-400 w-20 shrink-0 text-right";

  const miniCardClass = isLight
    ? "rounded-2xl border border-slate-200 bg-white p-4 text-center shadow-sm"
    : "rounded-2xl border border-slate-700/40 bg-slate-900/60 p-4 text-center";

  const infoFooterClass = isLight
    ? "rounded-2xl border border-slate-200 bg-slate-50 p-5"
    : "rounded-2xl border border-slate-700/30 bg-slate-900/30 p-5";

  return (
    <PageShell>
      <PageHeader
        title="Analytics"
        subtitle="Estadísticas de visitas y engagement de tu menú"
        user={user}
        onLogout={handleLogout}
      />

      <main className="space-y-6">
        {/* Top bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link href="/dashboard" className={backLinkClass}>
            🏠 Volver al Dashboard
          </Link>

          <div className="flex items-center gap-2">
            {/* Period filter — only relevant for basic tabs */}
            {activeTab !== "premium" && (
              <div className={filterWrapClass}>
                {PERIODS.map((p) => (
                  <button
                    key={p.key}
                    onClick={() => setPeriod(p.key)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                      period === p.key
                        ? "bg-indigo-600 text-white shadow-md shadow-indigo-900/50"
                        : filterBtnInactive
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            )}

            <button
              onClick={activeTab === "premium" ? loadPremiumAnalytics : loadAnalytics}
              disabled={loading || premiumLoading}
              className={refreshBtnClass}
            >
              {loading || premiumLoading ? "⟳ Cargando..." : "↻ Refrescar"}
            </button>
          </div>
        </div>

        {!summary ? (
          <div className={`${isLight ? "rounded-2xl border border-slate-200 bg-white shadow-sm" : "rounded-2xl border border-slate-700/50 bg-slate-900/50"} p-16 text-center`}>
            <div className="text-5xl mb-4">{loading ? "⏳" : "📭"}</div>
            <p className={`text-sm ${isLight ? "text-slate-500" : "text-slate-400"}`}>
              {loading ? "Cargando estadísticas..." : "No hay datos disponibles"}
            </p>
          </div>
        ) : (
          <>
            {/* KPI Cards */}
            <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
              {/* Visitas */}
              <div className={`rounded-2xl border p-5 flex flex-col gap-2 ${
                isLight ? "border-slate-200 bg-white shadow-sm" : "border-slate-700/50 bg-slate-900"
              }`}>
                <div className="flex items-center justify-between">
                  <span className={`text-xs font-semibold uppercase tracking-wider ${isLight ? "text-slate-500" : "text-slate-400"}`}>Visitas</span>
                  <span className="text-2xl">👁️</span>
                </div>
                <div className={`text-3xl font-bold ${isLight ? "text-slate-900" : "text-slate-100"}`}>
                  {periodViews.toLocaleString("es-AR")}
                </div>
                <div className={`text-xs ${isLight ? "text-slate-400" : "text-slate-500"}`}>
                  {period === "today" && "hoy"}
                  {period === "7d" && "últimos 7 días"}
                  {period === "30d" && "últimos 30 días"}
                  {period === "all" && "desde el inicio"}
                </div>
              </div>

              {/* Clicks WA */}
              <div className={`rounded-2xl border p-5 flex flex-col gap-2 ${
                isLight
                  ? "border-emerald-200 bg-emerald-50"
                  : "border-emerald-900/40 bg-emerald-950/20"
              }`}>
                <div className="flex items-center justify-between">
                  <span className={`text-xs font-semibold uppercase tracking-wider ${isLight ? "text-emerald-600/80" : "text-emerald-400/70"}`}>Clicks WA</span>
                  <span className="text-2xl">💬</span>
                </div>
                <div className={`text-3xl font-bold ${isLight ? "text-emerald-600" : "text-emerald-400"}`}>
                  {periodClicks !== null ? periodClicks.toLocaleString("es-AR") : "—"}
                </div>
                <div className={`text-xs ${isLight ? "text-slate-400" : "text-slate-500"}`}>
                  {periodClicks === null ? "cambiá el período" : "pedidos iniciados"}
                </div>
              </div>

              {/* Conversión */}
              <div className={`rounded-2xl border p-5 flex flex-col gap-2 ${
                isLight
                  ? "border-indigo-200 bg-indigo-50"
                  : "border-indigo-900/40 bg-indigo-950/20"
              }`}>
                <div className="flex items-center justify-between">
                  <span className={`text-xs font-semibold uppercase tracking-wider ${isLight ? "text-indigo-600/80" : "text-indigo-400/70"}`}>Conversión</span>
                  <span className="text-2xl">🎯</span>
                </div>
                <div className={`text-3xl font-bold ${isLight ? "text-indigo-600" : "text-indigo-400"}`}>
                  {conversionRate !== null ? `${conversionRate}%` : "—"}
                </div>
                <div className={`text-xs ${isLight ? "text-slate-400" : "text-slate-500"}`}>clicks ÷ visitas</div>
              </div>

              {/* Top producto */}
              <div className={`rounded-2xl border p-5 flex flex-col gap-2 ${
                isLight
                  ? "border-amber-200 bg-amber-50"
                  : "border-yellow-900/30 bg-yellow-950/10"
              }`}>
                <div className="flex items-center justify-between">
                  <span className={`text-xs font-semibold uppercase tracking-wider ${isLight ? "text-amber-600/80" : "text-yellow-400/70"}`}>Top producto</span>
                  <span className="text-2xl">🏆</span>
                </div>
                <div className={`text-base font-bold leading-snug line-clamp-2 ${isLight ? "text-amber-700" : "text-yellow-400"}`}>
                  {topProducts[0]?.productName ?? "—"}
                </div>
                <div className={`text-xs ${isLight ? "text-slate-400" : "text-slate-500"}`}>
                  {topProducts[0] ? `${topProducts[0].clicks} clicks` : "sin datos aún"}
                </div>
              </div>
            </div>

            {/* Tabs */}
            <div className={tabsBorderClass}>
              {(
                [
                  ["visits", "📊", "Visitas"],
                  ["products", "🍽️", "Productos"],
                  ["premium", "⭐", "Premium"],
                ] as [ActiveTab, string, string][]
              ).map(([tab, emoji, label]) => (
                <button
                  key={tab}
                  onClick={() => setActiveTab(tab)}
                  className={`px-5 py-3 text-sm font-semibold border-b-2 transition-all -mb-px flex items-center gap-1.5 ${
                    activeTab === tab
                      ? `border-indigo-500 ${isLight ? "text-indigo-600" : "text-indigo-300"}`
                      : tabInactiveClass
                  }`}
                >
                  <span>{emoji}</span>
                  {label}
                </button>
              ))}
            </div>

            {/* Tab: Visitas */}
            {activeTab === "visits" && (
              <div className="space-y-4">
                <div className={mainCardClass}>
                  <div className="flex items-center justify-between mb-6">
                    <h2 className={`text-sm font-semibold flex items-center gap-2 ${isLight ? "text-slate-800" : "text-slate-100"}`}>
                      📈 Visitas por día
                    </h2>
                    <span className={`text-xs ${badgeClass}`}>
                      {filteredDays.length} {filteredDays.length === 1 ? "día" : "días"}
                    </span>
                  </div>

                  {filteredDays.length === 0 ? (
                    <div className="text-center py-12">
                      <div className="text-5xl mb-3">📭</div>
                      <p className={`text-sm ${isLight ? "text-slate-500" : "text-slate-400"}`}>No hay datos para este período</p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {filteredDays.map((day) => {
                        const pct = (day.count / maxDayCount) * 100;
                        const dateLabel = new Date(day.date).toLocaleDateString("es-AR", {
                          day: "2-digit",
                          month: "short",
                        });
                        return (
                          <div key={day.date} className="flex items-center gap-3">
                            <div className={dateClass}>{dateLabel}</div>
                            <div className={`flex-1 ${chartBarBg} rounded-full h-7 overflow-hidden`}>
                              <div
                                className="bg-linear-to-r from-indigo-600 to-purple-600 h-full rounded-full flex items-center justify-end pr-2.5 transition-all duration-500 min-w-8"
                                style={{ width: `${Math.max(pct, 6)}%` }}
                              >
                                <span className="text-xs font-semibold" style={{ color: "#fff" }}>{day.count}</span>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Mini summary */}
                <div className="grid grid-cols-3 gap-4">
                  {[
                    { emoji: "📅", value: summary.viewsToday, label: "Hoy", color: isLight ? "text-slate-800" : "text-slate-100" },
                    { emoji: "📆", value: summary.viewsLast7Days, label: "Esta semana", color: isLight ? "text-indigo-600" : "text-indigo-400" },
                    { emoji: "🗓️", value: summary.viewsLast30Days, label: "Este mes", color: isLight ? "text-purple-600" : "text-purple-400" },
                  ].map(({ emoji, value, label, color }) => (
                    <div key={label} className={miniCardClass}>
                      <div className="text-2xl mb-1.5">{emoji}</div>
                      <div className={`text-2xl font-bold ${color}`}>{value.toLocaleString("es-AR")}</div>
                      <div className={`text-xs mt-1 ${isLight ? "text-slate-400" : "text-slate-500"}`}>{label}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Tab: Productos */}
            {activeTab === "products" && (
              <div className={mainCardClass}>
                <div className="flex items-center justify-between mb-6">
                  <h2 className={`text-sm font-semibold flex items-center gap-2 ${isLight ? "text-slate-800" : "text-slate-100"}`}>
                    🔥 Productos más clickeados
                  </h2>
                  {topProducts.length > 0 && (
                    <span className={`text-xs ${badgeClass}`}>
                      Top {topProducts.length}
                    </span>
                  )}
                </div>

                {topProducts.length === 0 ? (
                  <div className="text-center py-12">
                    <div className="text-5xl mb-3">🍽️</div>
                    <p className={`text-sm ${isLight ? "text-slate-500" : "text-slate-400"}`}>Todavía no hay clicks en productos</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {topProducts.map((product, index) => {
                      const maxClicks = topProducts[0].clicks;
                      const pct = maxClicks > 0 ? (product.clicks / maxClicks) * 100 : 0;
                      const medals = ["🥇", "🥈", "🥉"];
                      return (
                        <div key={product.productId} className="flex items-center gap-3">
                          <div className="w-8 text-center shrink-0">
                            {index < 3 ? (
                              <span className="text-xl">{medals[index]}</span>
                            ) : (
                              <span className={`text-xs font-bold ${isLight ? "text-slate-400" : "text-slate-500"}`}>{index + 1}</span>
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between mb-1.5">
                              <span className={`text-sm font-medium truncate ${isLight ? "text-slate-800" : "text-slate-100"}`}>
                                {product.productName}
                              </span>
                              <span className={`text-sm font-bold ml-3 shrink-0 ${isLight ? "text-emerald-600" : "text-emerald-400"}`}>
                                {product.clicks}{" "}
                                <span className={`text-xs font-normal ${isLight ? "text-slate-400" : "text-slate-500"}`}>clicks</span>
                              </span>
                            </div>
                            <div className={`h-2 ${chartBarBg} rounded-full overflow-hidden`}>
                              <div
                                className="h-full rounded-full bg-linear-to-r from-emerald-600 to-teal-500 transition-all duration-500"
                                style={{ width: `${Math.max(pct, 3)}%` }}
                              />
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Tab: Premium */}
            {activeTab === "premium" && (
              <>
                {premiumLoading && (
                  <div className="text-center py-16">
                    <div className="text-5xl mb-4">⏳</div>
                    <p className={`text-sm ${isLight ? "text-slate-500" : "text-slate-400"}`}>Cargando analytics premium...</p>
                  </div>
                )}

                {!premiumLoading && premiumLocked && (
                  <div className={`rounded-2xl border p-10 text-center ${isLight ? "border-amber-200 bg-amber-50" : "border-yellow-800/40 bg-yellow-950/20"}`}>
                    <div className="text-6xl mb-4">🔒</div>
                    <h3 className={`text-xl font-bold mb-2 ${isLight ? "text-slate-800" : "text-slate-100"}`}>
                      Analytics avanzado — Plan Premium
                    </h3>
                    <p className={`text-sm mb-6 max-w-md mx-auto ${isLight ? "text-slate-500" : "text-slate-400"}`}>
                      Accedé a estadísticas por hora, comparativas semanales y clicks por categoría.
                      Disponible en el plan Premium.
                    </p>
                    <Link
                      href="/dashboard/subscription"
                      className="inline-flex items-center gap-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-white font-semibold px-6 py-3 transition-colors"
                    >
                      ⭐ Ver planes
                    </Link>
                  </div>
                )}

                {!premiumLoading && premiumData && (
                  <div className="space-y-6">
                    {/* Weekly trend */}
                    <div className={mainCardClass}>
                      <h2 className={`text-sm font-semibold mb-5 flex items-center gap-2 ${isLight ? "text-slate-800" : "text-slate-100"}`}>
                        📅 Tendencia semanal
                      </h2>
                      <div className="grid grid-cols-2 gap-4">
                        {/* Views comparison */}
                        <div className={`rounded-xl p-4 ${isLight ? "bg-slate-50 border border-slate-200" : "bg-slate-800/60 border border-slate-700/40"}`}>
                          <p className={`text-xs font-semibold uppercase tracking-wider mb-3 ${isLight ? "text-slate-500" : "text-slate-400"}`}>
                            👁️ Visitas
                          </p>
                          <div className="flex items-end justify-between gap-2">
                            <div>
                              <p className={`text-2xl font-bold ${isLight ? "text-slate-800" : "text-slate-100"}`}>
                                {premiumData.weeklyTrend.thisWeekViews.toLocaleString("es-AR")}
                              </p>
                              <p className={`text-xs ${isLight ? "text-slate-400" : "text-slate-500"}`}>esta semana</p>
                            </div>
                            <div className="text-right">
                              <p className={`text-base font-medium ${isLight ? "text-slate-500" : "text-slate-400"}`}>
                                {premiumData.weeklyTrend.lastWeekViews.toLocaleString("es-AR")}
                              </p>
                              <p className={`text-xs ${isLight ? "text-slate-400" : "text-slate-500"}`}>sem. pasada</p>
                            </div>
                            <TrendBadge
                              current={premiumData.weeklyTrend.thisWeekViews}
                              previous={premiumData.weeklyTrend.lastWeekViews}
                              label="cambio"
                            />
                          </div>
                        </div>
                        {/* Clicks comparison */}
                        <div className={`rounded-xl p-4 ${isLight ? "bg-slate-50 border border-slate-200" : "bg-slate-800/60 border border-slate-700/40"}`}>
                          <p className={`text-xs font-semibold uppercase tracking-wider mb-3 ${isLight ? "text-slate-500" : "text-slate-400"}`}>
                            💬 Clicks WA
                          </p>
                          <div className="flex items-end justify-between gap-2">
                            <div>
                              <p className={`text-2xl font-bold ${isLight ? "text-slate-800" : "text-slate-100"}`}>
                                {premiumData.weeklyTrend.thisWeekClicks.toLocaleString("es-AR")}
                              </p>
                              <p className={`text-xs ${isLight ? "text-slate-400" : "text-slate-500"}`}>esta semana</p>
                            </div>
                            <div className="text-right">
                              <p className={`text-base font-medium ${isLight ? "text-slate-500" : "text-slate-400"}`}>
                                {premiumData.weeklyTrend.lastWeekClicks.toLocaleString("es-AR")}
                              </p>
                              <p className={`text-xs ${isLight ? "text-slate-400" : "text-slate-500"}`}>sem. pasada</p>
                            </div>
                            <TrendBadge
                              current={premiumData.weeklyTrend.thisWeekClicks}
                              previous={premiumData.weeklyTrend.lastWeekClicks}
                              label="cambio"
                            />
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Hourly visits */}
                    <div className={mainCardClass}>
                      <div className="flex items-center justify-between mb-5">
                        <h2 className={`text-sm font-semibold flex items-center gap-2 ${isLight ? "text-slate-800" : "text-slate-100"}`}>
                          🕐 Visitas por hora del día
                        </h2>
                        <span className={`text-xs ${badgeClass}`}>últimos 30 días</span>
                      </div>

                      {premiumData.hourlyVisits.length === 0 ? (
                        <div className="text-center py-8">
                          <p className={`text-sm ${isLight ? "text-slate-500" : "text-slate-400"}`}>Sin datos aún</p>
                        </div>
                      ) : (() => {
                        const maxH = Math.max(...premiumData.hourlyVisits.map(h => h.count), 1);
                        // Build full 24h array
                        const hourMap = Object.fromEntries(premiumData.hourlyVisits.map(h => [h.hour, h.count]));
                        const hours = Array.from({ length: 24 }, (_, i) => ({ hour: i, count: hourMap[i] ?? 0 }));
                        return (
                          <div className="flex items-end gap-1 h-28">
                            {hours.map(({ hour, count }) => {
                              const pct = (count / maxH) * 100;
                              const isActive = count > 0;
                              return (
                                <div key={hour} className="flex-1 flex flex-col items-center gap-1 group relative">
                                  <div className="w-full flex flex-col justify-end" style={{ height: "80px" }}>
                                    <div
                                      className={`w-full rounded-t transition-all duration-300 ${
                                        isActive
                                          ? "bg-linear-to-t from-indigo-600 to-purple-500"
                                          : isLight ? "bg-slate-200" : "bg-slate-800"
                                      }`}
                                      style={{ height: `${Math.max(pct, isActive ? 8 : 4)}%` }}
                                    />
                                  </div>
                                  {/* Tooltip on hover */}
                                  {isActive && (
                                    <div className="absolute bottom-full mb-1 left-1/2 -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-10">
                                      <div className={`text-[10px] font-semibold px-1.5 py-0.5 rounded whitespace-nowrap ${isLight ? "bg-slate-800 text-white" : "bg-slate-700 text-white"}`}>
                                        {count}
                                      </div>
                                    </div>
                                  )}
                                  {(hour % 6 === 0) && (
                                    <span className={`text-[9px] ${isLight ? "text-slate-400" : "text-slate-600"}`}>{hour}h</span>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        );
                      })()}
                    </div>

                    {/* Category clicks */}
                    <div className={mainCardClass}>
                      <div className="flex items-center justify-between mb-5">
                        <h2 className={`text-sm font-semibold flex items-center gap-2 ${isLight ? "text-slate-800" : "text-slate-100"}`}>
                          🗂️ Clicks por categoría
                        </h2>
                        <span className={`text-xs ${badgeClass}`}>últimos 30 días</span>
                      </div>

                      {premiumData.categoryClicks.length === 0 ? (
                        <div className="text-center py-8">
                          <p className={`text-sm ${isLight ? "text-slate-500" : "text-slate-400"}`}>Sin datos aún</p>
                        </div>
                      ) : (() => {
                        const maxC = premiumData.categoryClicks[0].clicks;
                        return (
                          <div className="space-y-3">
                            {premiumData.categoryClicks.map((cat, i) => {
                              const pct = maxC > 0 ? (cat.clicks / maxC) * 100 : 0;
                              return (
                                <div key={cat.name} className="flex items-center gap-3">
                                  <div className="w-5 text-center shrink-0">
                                    <span className={`text-xs font-bold ${isLight ? "text-slate-400" : "text-slate-500"}`}>{i + 1}</span>
                                  </div>
                                  <div className="flex-1 min-w-0">
                                    <div className="flex items-center justify-between mb-1">
                                      <span className={`text-sm font-medium truncate ${isLight ? "text-slate-800" : "text-slate-100"}`}>
                                        {cat.name}
                                      </span>
                                      <span className={`text-sm font-bold ml-3 shrink-0 ${isLight ? "text-indigo-600" : "text-indigo-400"}`}>
                                        {cat.clicks}{" "}
                                        <span className={`text-xs font-normal ${isLight ? "text-slate-400" : "text-slate-500"}`}>clicks</span>
                                      </span>
                                    </div>
                                    <div className={`h-2 ${chartBarBg} rounded-full overflow-hidden`}>
                                      <div
                                        className="h-full rounded-full bg-linear-to-r from-indigo-600 to-violet-500 transition-all duration-500"
                                        style={{ width: `${Math.max(pct, 3)}%` }}
                                      />
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        );
                      })()}
                    </div>
                  </div>
                )}
              </>
            )}

            {/* Info footer */}
            <div className={infoFooterClass}>
              <div className="flex items-start gap-3">
                <span className="text-xl shrink-0 mt-0.5">💡</span>
                <div className={`space-y-1 text-xs leading-relaxed ${isLight ? "text-slate-500" : "text-slate-500"}`}>
                  <p>
                    Las <span className={`font-medium ${isLight ? "text-slate-700" : "text-slate-400"}`}>visitas</span> se registran cada vez que
                    alguien abre tu menú público.
                  </p>
                  <p>
                    Los <span className={`font-medium ${isLight ? "text-slate-700" : "text-slate-400"}`}>clicks</span> se registran cuando alguien
                    presiona "Pedir por WhatsApp".
                  </p>
                  <p>
                    La <span className={`font-medium ${isLight ? "text-slate-700" : "text-slate-400"}`}>conversión</span> muestra qué porcentaje de
                    visitantes inicia un pedido (disponible en períodos 7 días / todo).
                  </p>
                </div>
              </div>
            </div>
          </>
        )}
      </main>
    </PageShell>
  );
}
