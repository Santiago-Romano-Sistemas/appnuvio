"use client";

import { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "@/context/ThemeContext";

interface PageShellProps {
  children: ReactNode;
}

const NAV_LINKS = [
  { label: "Dashboard",        href: "/dashboard",               icon: "🏠" },
  { label: "Productos",        href: "/dashboard/products",      icon: "📦" },
  { label: "Categorías",       href: "/dashboard/categories",    icon: "🏷️" },
  { label: "Editor Masivo",    href: "/dashboard/products/bulk", icon: "📝" },
  { label: "Analítica",        href: "/dashboard/analytics",     icon: "📊" },
  { label: "QR",               href: "/dashboard/qr",            icon: "📱" },
];

const NAV_CONFIG = [
  { label: "Configurar Menú",  href: "/dashboard/settings/menu", icon: "🎨" },
  { label: "Mi Cuenta",        href: "/dashboard/settings",      icon: "⚙️" },
];

export function PageShell({ children }: PageShellProps) {
  const { theme } = useTheme();
  const pathname = usePathname();

  const rootClass =
    theme === "light"
      ? "theme-light min-h-screen bg-slate-50 text-slate-900"
      : "theme-dark min-h-screen bg-slate-950 text-slate-100";

  const isLight = theme === "light";

  function isActive(href: string) {
    if (href === "/dashboard") return pathname === "/dashboard";
    // For /dashboard/products, don't activate when on a sub-page that has its own nav item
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

  const sidebarClass = isLight
    ? "hidden lg:flex lg:flex-col lg:w-56 lg:shrink-0 border-r border-slate-200 bg-white py-6 px-3 gap-0.5"
    : "hidden lg:flex lg:flex-col lg:w-56 lg:shrink-0 border-r border-slate-800/60 py-6 px-3 gap-0.5";

  const dividerClass = isLight
    ? "my-4 border-t border-slate-200"
    : "my-4 border-t border-slate-800/60";

  return (
    <div className={rootClass}>
      {/* ── Outer wrapper: 1400px centered ≈ 73% on 1920px ── */}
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
            {NAV_LINKS.map(({ label, href, icon }) => (
              <Link key={href} href={href} className={linkClass(href)}>
                <span className="text-base leading-none">{icon}</span>
                <span>{label}</span>
              </Link>
            ))}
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
        </aside>

        {/* ── Main content area ── */}
        <div className="flex-1 min-w-0 px-4 sm:px-6 lg:px-8 py-5 sm:py-7 space-y-5 sm:space-y-6">
          {children}
        </div>

      </div>
    </div>
  );
}
