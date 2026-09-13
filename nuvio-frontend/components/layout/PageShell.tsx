"use client";

import { ReactNode, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTheme } from "@/context/ThemeContext";
import { useTranslation } from "@/context/LanguageContext";
import { PLAN_LIMITS, getSubscription, getMyBusiness, type PlanType } from "@/lib/api";
import { copyOf, type BusinessType } from "@/lib/businessType";

interface PageShellProps {
  children: ReactNode;
}

// `gate` dice qué capability del plan habilita el link. Antes era un booleano
// que solo servía para el editor masivo; ahora cada feature paga nombra la
// suya, y el badge cambia según desde qué plan se desbloquea.
const NAV_LINK_DEFS = [
  { key: "nav.dashboard",    href: "/dashboard",               icon: "🏠",  gate: null },
  { key: "nav.products",     href: "/dashboard/products",      icon: "📦",  gate: null },
  { key: "nav.categories",   href: "/dashboard/categories",    icon: "🏷️", gate: null },
  { key: "nav.bulk_editor",  href: "/dashboard/products/bulk", icon: "📝",  gate: "bulk" },
  { key: "nav.analytics",    href: "/dashboard/analytics",     icon: "📊",  gate: "analytics" },
  { key: "nav.orders",       href: "/dashboard/orders",        icon: "📋",  gate: null },
  { key: "nav.promotions",   href: "/dashboard/promotions",    icon: "🎁",  gate: null },
  { key: "nav.qr",           href: "/dashboard/qr",            icon: "📱",  gate: null },
  { key: "nav.ai_assistant", href: "/dashboard/ai",            icon: "✨",  gate: "ai" },
] as const;

const NAV_CONFIG_STATIC_DEF = { key: "nav.my_account", href: "/dashboard/settings", icon: "⚙️" };

export function PageShell({ children }: PageShellProps) {
  const { theme, toggle } = useTheme();
  const { t } = useTranslation();
  const pathname = usePathname();
  const router = useRouter();
  const [plan, setPlan] = useState<PlanType | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [userName, setUserName] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [subscriptionBlocked, setSubscriptionBlocked] = useState(false);
  const [businessType, setBusinessType] = useState<BusinessType>("GASTRO");

  // Label dinámico según rubro.
  const catalogLabel = copyOf(businessType).catalog;
  const configLabel = `${t("shell.configure")} ${catalogLabel.charAt(0).toUpperCase() + catalogLabel.slice(1)}`;

  const NAV_LINKS = NAV_LINK_DEFS.map((d) => ({ ...d, label: t(d.key) }));
  const NAV_CONFIG = [
    { label: configLabel, href: "/dashboard/settings/menu", icon: "🎨" },
    { label: t(NAV_CONFIG_STATIC_DEF.key), href: NAV_CONFIG_STATIC_DEF.href, icon: NAV_CONFIG_STATIC_DEF.icon },
  ];

  const isLight = theme === "light";

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const raw = localStorage.getItem("nuvio_user");
      if (raw) {
        const u = JSON.parse(raw);
        setPlan(u.plan ?? "BASICO");
        setUserName(u.name ?? null);
        setUserEmail(u.email ?? null);
        // Superadmin nunca está bloqueado
        if (u.role === "SUPERADMIN") return;
      }
    } catch {}

    // Rubro (para parametrizar copy como "Configurar Menú" / "Configurar Catálogo")
    getMyBusiness()
      .then((b) => { if (b?.businessType) setBusinessType(b.businessType as BusinessType); })
      .catch(() => {}); // silencioso — si falla queda GASTRO y el copy no cambia

    // Verificar suscripción activa (solo en rutas de dashboard, no en /subscription)
    if (pathname.startsWith("/dashboard/subscription")) return;
    getSubscription()
      .then((sub) => { if (!sub.status || sub.status !== "ACTIVE") setSubscriptionBlocked(true); })
      .catch(() => {}); // silencioso — si falla la API no bloqueamos
  }, [pathname]);

  function handleDrawerLogout() {
    sessionStorage.removeItem("nuvio_payment_alert_shown");
    localStorage.removeItem("nuvio_user");
    localStorage.removeItem("nuvio_token");
    localStorage.removeItem("nuvio_business_slug");
    localStorage.removeItem("nuvio_business_id");
    localStorage.removeItem("nuvio_business_name");
    localStorage.removeItem("nuvio_ai_chat");
    setMenuOpen(false);
    router.replace("/login");
  }

  const rootClass =
    theme === "light"
      ? "theme-light min-h-screen bg-slate-50 text-slate-900"
      : "theme-dark min-h-screen bg-slate-950 text-slate-100";

  function isActive(href: string) {
    if (href === "/dashboard") return pathname === "/dashboard";
    if (href === "/dashboard/products") {
      return pathname === "/dashboard/products" ||
        (pathname.startsWith("/dashboard/products/") && !pathname.startsWith("/dashboard/products/bulk"));
    }
    if (href === "/dashboard/settings") {
      return pathname === "/dashboard/settings";
    }
    return pathname.startsWith(href);
  }

  const linkClass = (href: string) => {
    const base = "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-all";
    if (isActive(href)) {
      return isLight
        ? `${base} bg-indigo-600 text-white shadow-md shadow-indigo-500/25`
        : `${base} bg-indigo-600 text-white shadow-sm`;
    }
    return isLight
      ? `${base} text-slate-700 hover:bg-slate-100 hover:text-slate-900`
      : `${base} text-slate-400 hover:bg-slate-800/70 hover:text-slate-100`;
  };

  const actionLinkClass = isLight
    ? "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-all text-slate-700 hover:bg-slate-100 hover:text-slate-900"
    : "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-all text-slate-400 hover:bg-slate-800/70 hover:text-slate-100";

  const lockedLinkClass = isLight
    ? "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-slate-300 cursor-not-allowed select-none"
    : "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 cursor-not-allowed select-none";

  const sidebarClass = isLight
    ? "hidden lg:flex lg:flex-col lg:w-56 lg:shrink-0 border-r border-slate-200 bg-white py-6 px-3 gap-0.5"
    : "hidden lg:flex lg:flex-col lg:w-56 lg:shrink-0 border-r border-slate-800/60 py-6 px-3 gap-0.5";

  const dividerClass = isLight
    ? "my-3 border-t border-slate-200"
    : "my-3 border-t border-slate-800/60";

  const canUseBulk = plan ? PLAN_LIMITS[plan].hasBulkEditor : true;
  const canUseAi = plan ? PLAN_LIMITS[plan].hasAiAssistant : true;
  const canUseAnalytics = plan ? PLAN_LIMITS[plan].hasAnalytics : true;

  // Mientras el plan no cargó (null) nada se bloquea: es preferible mostrar de
  // más un instante que hacer parpadear el candado en cada navegación.
  const isLocked = (gate: string | null) =>
    gate === "bulk" ? !canUseBulk
    : gate === "ai" ? !canUseAi
    : gate === "analytics" ? !canUseAnalytics
    : false;
  const esPremium = (gate: string | null) => gate === "ai" || gate === "analytics";
  const gateBadge = (gate: string | null) => (esPremium(gate) ? "Premium" : "Pro");
  const gateHint = (gate: string | null) =>
    esPremium(gate) ? t("shell.premium_locked_hint") : t("shell.pro_locked_hint");

  if (subscriptionBlocked) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center px-4">
        <div className="w-full max-w-md text-center space-y-6">
          <div className="mx-auto w-16 h-16 rounded-2xl bg-amber-500/20 border border-amber-500/30 flex items-center justify-center text-3xl">
            🔒
          </div>
          <div>
            <h1 className="text-xl font-bold text-white">{t("shell.subscription_blocked_title")}</h1>
            <p className="mt-2 text-sm text-slate-400 leading-relaxed">
              {t("shell.subscription_blocked_msg")}
            </p>
          </div>
          <div className="space-y-3">
            <a
              href="/dashboard/subscription"
              className="block w-full rounded-xl bg-indigo-600 hover:bg-indigo-500 px-4 py-3 text-sm font-semibold text-white transition-all"
            >
              {t("shell.activate_subscription")}
            </a>
            <button
              onClick={handleDrawerLogout}
              className="block w-full rounded-xl border border-slate-700 bg-slate-900 hover:bg-slate-800 px-4 py-3 text-sm font-medium text-slate-300 transition-all"
            >
              {t("common.logout")}
            </button>
          </div>
          <p className="text-xs text-slate-600">
            {t("shell.already_paid")}{" "}
            <button
              onClick={() => { setSubscriptionBlocked(false); window.location.reload(); }}
              className="text-indigo-400 hover:underline"
            >
              {t("shell.retry")}
            </button>
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className={rootClass}>

      {/* ── Mobile drawer overlay ── */}
      {menuOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          onClick={() => setMenuOpen(false)}
        >
          {/* Panel izquierdo */}
          <div
            className={`w-72 flex flex-col shadow-2xl overflow-y-auto ${
              isLight
                ? "bg-white border-r border-slate-200"
                : "bg-slate-950 border-r border-slate-800/60"
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Logo + cerrar */}
            <div className="flex items-center justify-between px-4 py-4 border-b border-slate-800/60 shrink-0">
              <Link href="/dashboard" onClick={() => setMenuOpen(false)}>
                <img
                  src="/nuvio-logo-full.png"
                  alt="Nuvio"
                  className={`h-9 w-auto object-contain opacity-90 ${!isLight ? "invert" : ""}`}
                />
              </Link>
              <button
                onClick={() => setMenuOpen(false)}
                className={`rounded-lg p-2 transition-colors ${
                  isLight
                    ? "text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                    : "text-slate-400 hover:bg-slate-800 hover:text-white"
                }`}
                aria-label={t("shell.close_menu")}
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                  <line x1="18" y1="6" x2="6" y2="18"/>
                  <line x1="6" y1="6" x2="18" y2="18"/>
                </svg>
              </button>
            </div>

            <div className="flex flex-col flex-1 px-3 py-4 gap-0.5">

              {/* Nav principal */}
              <nav className="flex flex-col gap-0.5">
                {NAV_LINKS.map(({ label, href, icon, gate }) => {
                  if (isLocked(gate)) {
                    return (
                      <div key={href} className={lockedLinkClass} title={gateHint(gate)}>
                        <span className="text-base leading-none opacity-40">{icon}</span>
                        <span className="opacity-40">{label}</span>
                        <span className={`ml-auto text-xs rounded-full px-1.5 py-0.5 font-semibold ${
                          isLight
                            ? "bg-amber-100 text-amber-600 border border-amber-200"
                            : "bg-amber-950/40 text-amber-400 border border-amber-800/40"
                        }`}>{gateBadge(gate)}</span>
                      </div>
                    );
                  }
                  return (
                    <Link key={href} href={href} className={linkClass(href)} onClick={() => setMenuOpen(false)}>
                      <span className="text-base leading-none">{icon}</span>
                      <span>{label}</span>
                    </Link>
                  );
                })}
              </nav>

              <div className={dividerClass} />

              {/* Nav configuración */}
              <nav className="flex flex-col gap-0.5">
                {NAV_CONFIG.map(({ label, href, icon }) => (
                  <Link key={href} href={href} className={linkClass(href)} onClick={() => setMenuOpen(false)}>
                    <span className="text-base leading-none">{icon}</span>
                    <span>{label}</span>
                  </Link>
                ))}
              </nav>

              <div className={dividerClass} />

              {/* Acciones extra */}
              <nav className="flex flex-col gap-0.5">
                <Link href="/manual" target="_blank" className={actionLinkClass} onClick={() => setMenuOpen(false)}>
                  <span className="text-base leading-none">📖</span>
                  <span>{t("nav.manual")}</span>
                </Link>
                <a
                  href="https://wa.me/5491173713810?text=Hola%2C%20necesito%20ayuda%20con%20Nuvio."
                  target="_blank"
                  rel="noreferrer"
                  className={actionLinkClass}
                  onClick={() => setMenuOpen(false)}
                >
                  <span className="text-base leading-none">💬</span>
                  <span>{t("nav.support_wa")}</span>
                </a>
                <button onClick={toggle} className={actionLinkClass}>
                  <span className="text-base leading-none">{isLight ? "🌙" : "☀️"}</span>
                  <span>{isLight ? t("common.toggle_dark") : t("common.toggle_light")}</span>
                </button>
              </nav>

              {/* Spacer */}
              <div className="flex-1" />

              {/* User info + logout */}
              <div className={`mt-4 rounded-xl border p-3 ${
                isLight ? "border-slate-200 bg-slate-50" : "border-slate-800 bg-slate-900/50"
              }`}>
                {/* Plan */}
                {plan && (
                  <div className="mb-3 pb-3 border-b border-slate-800/40">
                    <div className={`text-xs font-semibold uppercase tracking-wider mb-0.5 ${
                      isLight ? "text-slate-400" : "text-slate-500"
                    }`}>{t("shell.plan_label")}</div>
                    <div className={`text-sm font-bold ${
                      plan === "PREMIUM"
                        ? "text-amber-500"
                        : plan === "PROFESIONAL"
                          ? "text-indigo-500"
                          : isLight ? "text-slate-600" : "text-slate-300"
                    }`}>
                      {PLAN_LIMITS[plan].label}
                    </div>
                  </div>
                )}

                {/* Usuario */}
                {userName && (
                  <div className="mb-3">
                    <div className={`text-sm font-semibold ${isLight ? "text-slate-800" : "text-slate-100"}`}>
                      {userName}
                    </div>
                    {userEmail && (
                      <div className="text-xs text-slate-500 truncate">{userEmail}</div>
                    )}
                  </div>
                )}

                {/* Cerrar sesión */}
                <button
                  onClick={handleDrawerLogout}
                  className="w-full flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-red-400 hover:bg-red-950/30 hover:text-red-300 transition-colors"
                >
                  <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                  </svg>
                  {t("common.logout")}
                </button>
              </div>

            </div>
          </div>

          {/* Overlay oscuro */}
          <div className="flex-1 bg-black/50 backdrop-blur-sm" />
        </div>
      )}

      <div className="lg:max-w-350 lg:mx-auto lg:flex lg:min-h-screen">

        {/* ── Sidebar: desktop only ── */}
        <aside className={sidebarClass}>
          <Link href="/dashboard" className="px-3 mb-6 block group">
            <img
              src="/nuvio-logo-full.png"
              alt="Nuvio"
              className={`h-14 w-auto object-contain opacity-90 group-hover:opacity-100 transition-opacity ${!isLight ? "invert" : ""}`}
            />
          </Link>

          <nav className="flex flex-col gap-0.5">
            {NAV_LINKS.map(({ label, href, icon, gate }) => {
              if (isLocked(gate)) {
                return (
                  <div key={href} className={lockedLinkClass} title={gateHint(gate)}>
                    <span className="text-base leading-none opacity-40">{icon}</span>
                    <span className="opacity-40">{label}</span>
                    <span className={`ml-auto text-xs rounded-full px-1.5 py-0.5 font-semibold ${
                      isLight
                        ? "bg-amber-100 text-amber-600 border border-amber-200"
                        : "bg-amber-950/40 text-amber-400 border border-amber-800/40"
                    }`}>{gateBadge(gate)}</span>
                  </div>
                );
              }
              return (
                <Link key={href} href={href} className={linkClass(href)}>
                  <span className="text-base leading-none">{icon}</span>
                  <span>{label}</span>
                </Link>
              );
            })}
          </nav>

          <div className={dividerClass} />

          <nav className="flex flex-col gap-0.5">
            {NAV_CONFIG.map(({ label, href, icon }) => (
              <Link key={href} href={href} className={linkClass(href)}>
                <span className="text-base leading-none">{icon}</span>
                <span>{label}</span>
              </Link>
            ))}
          </nav>

          {plan && (
            <div className="mt-auto pt-4">
              <div className={`rounded-xl border p-3 ${
                isLight ? "border-slate-200 bg-slate-50" : "border-slate-800 bg-slate-900/50"
              }`}>
                <div className={`text-xs font-semibold uppercase tracking-wider mb-0.5 ${
                  isLight ? "text-slate-400" : "text-slate-500"
                }`}>Tu plan</div>
                <div className={`text-sm font-bold ${
                  plan === "PREMIUM"
                    ? "text-amber-500"
                    : plan === "PROFESIONAL"
                      ? "text-indigo-500"
                      : isLight ? "text-slate-600" : "text-slate-300"
                }`}>
                  {PLAN_LIMITS[plan].label}
                </div>
              </div>
            </div>
          )}
        </aside>

        {/* ── Main content area ── */}
        <div className="flex-1 min-w-0">
          {/* Mobile top bar con hamburguesa */}
          <div className={`lg:hidden sticky top-0 z-40 grid grid-cols-3 items-center px-4 py-3 border-b ${
            isLight
              ? "bg-white border-slate-200"
              : "bg-slate-950 border-slate-800/60"
          }`}>
            {/* Izquierda: botón menú */}
            <div className="flex items-center">
              <button
                onClick={() => setMenuOpen(true)}
                className={`flex items-center gap-2 rounded-xl px-3 py-2 border font-medium text-sm transition-colors ${
                  isLight
                    ? "border-slate-200 bg-slate-100 text-slate-700 hover:bg-slate-200"
                    : "border-slate-700 bg-slate-800 text-slate-100 hover:bg-slate-700"
                }`}
                aria-label={t("shell.open_menu")}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                  <line x1="3" y1="6" x2="21" y2="6"/>
                  <line x1="3" y1="12" x2="21" y2="12"/>
                  <line x1="3" y1="18" x2="21" y2="18"/>
                </svg>
                {t("shell.mobile_menu")}
              </button>
            </div>

            {/* Centro: logo clickeable */}
            <div className="flex justify-center">
              <Link href="/dashboard">
                <img
                  src="/nuvio-logo-full.png"
                  alt="Nuvio"
                  className={`h-8 w-auto object-contain opacity-90 hover:opacity-100 transition-opacity ${!isLight ? "invert" : ""}`}
                />
              </Link>
            </div>

            {/* Derecha: espacio vacío para balance */}
            <div />
          </div>

          <div className="px-4 sm:px-6 lg:px-8 py-5 sm:py-7 space-y-5 sm:space-y-6">
            {children}
          </div>
        </div>

      </div>
    </div>
  );
}
