"use client";

import { ReactNode, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "@/context/ThemeContext";
import { PLAN_LIMITS, type PlanType } from "@/lib/api";

interface PageShellProps {
  children: ReactNode;
}

const NAV_LINKS = [
  { label: "Dashboard",        href: "/dashboard",               icon: "🏠",  planGated: false },
  { label: "Productos",        href: "/dashboard/products",      icon: "📦",  planGated: false },
  { label: "Categorías",       href: "/dashboard/categories",    icon: "🏷️", planGated: false },
  { label: "Editor Masivo",    href: "/dashboard/products/bulk", icon: "📝",  planGated: true  },
  { label: "Analítica",        href: "/dashboard/analytics",     icon: "📊",  planGated: false },
  { label: "QR",               href: "/dashboard/qr",            icon: "📱",  planGated: false },
];

const NAV_CONFIG = [
  { label: "Configurar Menú",  href: "/dashboard/settings/menu", icon: "🎨" },
  { label: "Mi Cuenta",        href: "/dashboard/settings",      icon: "⚙️" },
];

export function PageShell({ children }: PageShellProps) {
  const { theme } = useTheme();
  const pathname = usePathname();
  const [plan, setPlan] = useState<PlanType | null>(null);

  const isLight = theme === "light";

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const raw = localStorage.getItem("nuvio_user");
      if (raw) {
        const u = JSON.parse(raw);
        setPlan(u.plan ?? "BASICO");
      }
    } catch {}
  }, []);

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
      ? `${base} text-slate-600 hover:bg-slate-100 hover:text-slate-900`
      : `${base} text-slate-400 hover:bg-slate-800/70 hover:text-slate-100`;
  };

  const lockedLinkClass = isLight
    ? "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-slate-300 cursor-not-allowed select-none"
    : "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 cursor-not-allowed select-none";

  const sidebarClass = isLight
    ? "hidden lg:flex lg:flex-col lg:w-56 lg:shrink-0 border-r border-slate-200 bg-white py-6 px-3 gap-0.5"
    : "hidden lg:flex lg:flex-col lg:w-56 lg:shrink-0 border-r border-slate-800/60 py-6 px-3 gap-0.5";

  const dividerClass = isLight
    ? "my-4 border-t border-slate-200"
    : "my-4 border-t border-slate-800/60";

  // Determina si el plan permite el editor masivo
  const canUseBulk = plan ? PLAN_LIMITS[plan].hasBulkEditor : true;

  return (
    <div className={rootClass}>
      <div className="lg:max-w-350 lg:mx-auto lg:flex lg:min-h-screen">

        {/* ── Sidebar: desktop only ── */}
        <aside className={sidebarClass}>
          {/* Logo / brand */}
          <Link href="/dashboard" className="px-3 mb-6 block group">
            <img
              src="/nuvio-logo-full.png"
              alt="Nuvio"
              className={`h-14 w-auto object-contain opacity-90 group-hover:opacity-100 transition-opacity ${!isLight ? "invert" : ""}`}
            />
          </Link>

          {/* Primary nav */}
          <nav className="flex flex-col gap-0.5">
            {NAV_LINKS.map(({ label, href, icon, planGated }) => {
              const locked = planGated && !canUseBulk;
              if (locked) {
                return (
                  <div
                    key={href}
                    className={lockedLinkClass}
                    title="Disponible desde el plan Profesional"
                  >
                    <span className="text-base leading-none opacity-40">{icon}</span>
                    <span className="opacity-40">{label}</span>
                    <span className={`ml-auto text-xs rounded-full px-1.5 py-0.5 font-semibold ${
                      isLight
                        ? "bg-amber-100 text-amber-600 border border-amber-200"
                        : "bg-amber-950/40 text-amber-400 border border-amber-800/40"
                    }`}>
                      Pro
                    </span>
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

          {/* Divider */}
          <div className={dividerClass} />

          {/* Config nav */}
          <nav className="flex flex-col gap-0.5">
            {NAV_CONFIG.map(({ label, href, icon }) => (
              <Link key={href} href={href} className={linkClass(href)}>
                <span className="text-base leading-none">{icon}</span>
                <span>{label}</span>
              </Link>
            ))}
          </nav>

          {/* Plan badge */}
          {plan && (
            <div className="mt-auto pt-4">
              <div className={`rounded-xl border p-3 ${
                isLight ? "border-slate-200 bg-slate-50" : "border-slate-800 bg-slate-900/50"
              }`}>
                <div className={`text-xs font-semibold uppercase tracking-wider mb-0.5 ${
                  isLight ? "text-slate-400" : "text-slate-500"
                }`}>
                  Tu plan
                </div>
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
        <div className="flex-1 min-w-0 px-4 sm:px-6 lg:px-8 py-5 sm:py-7 space-y-5 sm:space-y-6">
          {children}
        </div>

      </div>
    </div>
  );
}
