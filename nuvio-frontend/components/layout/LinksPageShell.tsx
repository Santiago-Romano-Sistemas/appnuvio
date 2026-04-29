"use client";

import { ReactNode, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTheme } from "@/context/ThemeContext";
import { getLinksSubscription } from "@/lib/linksApi";

interface LinksPageShellProps {
  children: ReactNode;
}

const NAV_LINKS = [
  { label: "Mi página",   href: "/links/dashboard",     icon: "🔗" },
  { label: "Analítica",   href: "/links/analytics",     icon: "📊" },
  { label: "Suscripción", href: "/links/subscription",  icon: "💳" },
];

export function LinksPageShell({ children }: LinksPageShellProps) {
  const { theme, toggle } = useTheme();
  const pathname = usePathname();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [userName, setUserName] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [slug, setSlug] = useState<string | null>(null);
  const [subscriptionBlocked, setSubscriptionBlocked] = useState(false);

  const isLight = theme === "light";

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const raw = localStorage.getItem("nuvio_user");
      if (raw) {
        const u = JSON.parse(raw);
        setUserName(u.name ?? null);
        setUserEmail(u.email ?? null);
        if (u.role === "SUPERADMIN") return;
      }
    } catch {}

    if (pathname.startsWith("/links/subscription")) return;
    getLinksSubscription()
      .then((sub) => {
        // FREE pasa igual (no requiere cobro MP)
        if (sub.plan && sub.plan !== "FREE" && sub.status !== "ACTIVE") {
          setSubscriptionBlocked(true);
        }
      })
      .catch(() => {});

    // Cargar slug para link "ver página pública"
    import("@/lib/linksApi").then(({ getMyLinkPage }) => {
      getMyLinkPage().then((r) => setSlug(r.linkPage?.slug ?? null)).catch(() => {});
    });
  }, [pathname]);

  function handleLogout() {
    sessionStorage.clear();
    localStorage.removeItem("nuvio_user");
    localStorage.removeItem("nuvio_token");
    setMenuOpen(false);
    router.replace("/login");
  }

  const rootClass = isLight
    ? "theme-light min-h-screen bg-slate-50 text-slate-900"
    : "theme-dark min-h-screen bg-slate-950 text-slate-100";

  function isActive(href: string) {
    return pathname === href || pathname.startsWith(href + "/");
  }

  const linkClass = (href: string) => {
    const base = "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-all";
    if (isActive(href)) {
      return `${base} bg-violet-600 text-white shadow-sm`;
    }
    return isLight
      ? `${base} text-slate-700 hover:bg-slate-100 hover:text-slate-900`
      : `${base} text-slate-400 hover:bg-slate-800/70 hover:text-slate-100`;
  };

  const actionLinkClass = isLight
    ? "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900 transition-all"
    : "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-slate-400 hover:bg-slate-800/70 hover:text-slate-100 transition-all";

  const sidebarClass = isLight
    ? "hidden lg:flex lg:flex-col lg:w-56 lg:shrink-0 border-r border-slate-200 bg-white py-6 px-3 gap-0.5"
    : "hidden lg:flex lg:flex-col lg:w-56 lg:shrink-0 border-r border-slate-800/60 py-6 px-3 gap-0.5";

  const dividerClass = isLight ? "my-3 border-t border-slate-200" : "my-3 border-t border-slate-800/60";

  if (subscriptionBlocked) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center px-4">
        <div className="w-full max-w-md text-center space-y-6">
          <div className="mx-auto w-16 h-16 rounded-2xl bg-violet-500/20 border border-violet-500/30 flex items-center justify-center text-3xl">
            🔒
          </div>
          <div>
            <h1 className="text-xl font-bold text-white">Suscripción Links inactiva</h1>
            <p className="mt-2 text-sm text-slate-400 leading-relaxed">
              Tu plan pago no está activo. Completá el pago para seguir editando tu página.
            </p>
          </div>
          <a href="/links/subscription" className="block w-full rounded-xl bg-violet-600 hover:bg-violet-500 px-4 py-3 text-sm font-semibold text-white transition-all">
            Activar suscripción →
          </a>
          <button onClick={handleLogout} className="block w-full rounded-xl border border-slate-700 bg-slate-900 hover:bg-slate-800 px-4 py-3 text-sm font-medium text-slate-300">
            Cerrar sesión
          </button>
        </div>
      </div>
    );
  }

  const BrandLogo = ({ className = "" }: { className?: string }) => (
    <div className={`inline-flex items-center gap-2 ${className}`}>
      <img
        src="/nuvio-icon.png"
        alt="Nuvio"
        className="h-7 w-7 rounded-lg object-contain bg-white"
      />
      <div className="flex flex-col leading-tight">
        <span className={`text-sm font-bold ${isLight ? "text-slate-900" : "text-slate-100"}`}>Nuvio</span>
        <span className="text-[10px] font-semibold tracking-[0.18em] uppercase text-violet-500">Links</span>
      </div>
    </div>
  );

  return (
    <div className={rootClass}>

      {menuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden" onClick={() => setMenuOpen(false)}>
          <div
            className={`w-72 flex flex-col shadow-2xl overflow-y-auto ${
              isLight ? "bg-white border-r border-slate-200" : "bg-slate-950 border-r border-slate-800/60"
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-4 border-b border-slate-800/60 shrink-0">
              <Link href="/links/dashboard" onClick={() => setMenuOpen(false)}>
                <BrandLogo />
              </Link>
              <button
                onClick={() => setMenuOpen(false)}
                className={`rounded-lg p-2 transition-colors ${
                  isLight ? "text-slate-500 hover:bg-slate-100" : "text-slate-400 hover:bg-slate-800"
                }`}
                aria-label="Cerrar menú"
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                  <line x1="18" y1="6" x2="6" y2="18"/>
                  <line x1="6" y1="6" x2="18" y2="18"/>
                </svg>
              </button>
            </div>

            <div className="flex flex-col flex-1 px-3 py-4 gap-0.5">
              <nav className="flex flex-col gap-0.5">
                {NAV_LINKS.map(({ label, href, icon }) => (
                  <Link key={href} href={href} className={linkClass(href)} onClick={() => setMenuOpen(false)}>
                    <span className="text-base leading-none">{icon}</span>
                    <span>{label}</span>
                  </Link>
                ))}
                {slug && (
                  <a
                    href={`/l/${slug}`}
                    target="_blank"
                    rel="noreferrer"
                    className={actionLinkClass}
                    onClick={() => setMenuOpen(false)}
                  >
                    <span className="text-base leading-none">👁</span>
                    <span>Ver página pública</span>
                  </a>
                )}
              </nav>

              <div className={dividerClass} />

              <nav className="flex flex-col gap-0.5">
                <Link href="/dashboard" className={actionLinkClass} onClick={() => setMenuOpen(false)}>
                  <span className="text-base leading-none">🏪</span>
                  <span>Ir a Nuvio Menús</span>
                </Link>
                <button onClick={toggle} className={actionLinkClass}>
                  <span className="text-base leading-none">{isLight ? "🌙" : "☀️"}</span>
                  <span>{isLight ? "Modo oscuro" : "Modo claro"}</span>
                </button>
              </nav>

              <div className="flex-1" />

              <div className={`mt-4 rounded-xl border p-3 ${isLight ? "border-slate-200 bg-slate-50" : "border-slate-800 bg-slate-900/50"}`}>
                {userName && (
                  <div className="mb-3">
                    <div className={`text-sm font-semibold ${isLight ? "text-slate-800" : "text-slate-100"}`}>{userName}</div>
                    {userEmail && <div className="text-xs text-slate-500 truncate">{userEmail}</div>}
                  </div>
                )}
                <button
                  onClick={handleLogout}
                  className="w-full flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-red-400 hover:bg-red-950/30 hover:text-red-300 transition-colors"
                >
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                  </svg>
                  Cerrar sesión
                </button>
              </div>
            </div>
          </div>
          <div className="flex-1 bg-black/50 backdrop-blur-sm" />
        </div>
      )}

      <div className="lg:max-w-350 lg:mx-auto lg:flex lg:min-h-screen">
        <aside className={sidebarClass}>
          <Link href="/links/dashboard" className="px-3 mb-6 block">
            <BrandLogo />
          </Link>

          <nav className="flex flex-col gap-0.5">
            {NAV_LINKS.map(({ label, href, icon }) => (
              <Link key={href} href={href} className={linkClass(href)}>
                <span className="text-base leading-none">{icon}</span>
                <span>{label}</span>
              </Link>
            ))}
            {slug && (
              <a href={`/l/${slug}`} target="_blank" rel="noreferrer" className={actionLinkClass}>
                <span className="text-base leading-none">👁</span>
                <span>Ver pública</span>
              </a>
            )}
          </nav>

          <div className={dividerClass} />

          <nav className="flex flex-col gap-0.5">
            <Link href="/dashboard" className={actionLinkClass}>
              <span className="text-base leading-none">🏪</span>
              <span>Nuvio Menús</span>
            </Link>
          </nav>

          <div className="mt-auto pt-4">
            <div className={`rounded-xl border p-3 ${isLight ? "border-slate-200 bg-slate-50" : "border-slate-800 bg-slate-900/50"}`}>
              <div className={`text-xs font-semibold uppercase tracking-wider mb-0.5 ${isLight ? "text-slate-400" : "text-slate-500"}`}>
                Ecosistema
              </div>
              <div className="text-sm font-bold text-violet-500">Nuvio Links</div>
            </div>
          </div>
        </aside>

        <div className="flex-1 min-w-0">
          <div className={`lg:hidden sticky top-0 z-40 grid grid-cols-3 items-center px-4 py-3 border-b ${
            isLight ? "bg-white border-slate-200" : "bg-slate-950 border-slate-800/60"
          }`}>
            <div className="flex items-center">
              <button
                onClick={() => setMenuOpen(true)}
                className={`flex items-center gap-2 rounded-xl px-3 py-2 border font-medium text-sm ${
                  isLight ? "border-slate-200 bg-slate-100 text-slate-700" : "border-slate-700 bg-slate-800 text-slate-100"
                }`}
                aria-label="Abrir menú"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                  <line x1="3" y1="6" x2="21" y2="6"/>
                  <line x1="3" y1="12" x2="21" y2="12"/>
                  <line x1="3" y1="18" x2="21" y2="18"/>
                </svg>
                Menú
              </button>
            </div>
            <div className="flex justify-center">
              <Link href="/links/dashboard"><BrandLogo /></Link>
            </div>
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
