"use client";

import Link from "next/link";
import { useTheme } from "@/context/ThemeContext";
import { useTranslation } from "@/context/LanguageContext";

type HeaderUser = {
  name: string;
  email: string;
};

type PageHeaderProps = {
  title: string;
  subtitle?: string;
  user?: HeaderUser;
  onLogout?: () => void;
};

function WhatsAppIcon() {
  return (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="currentColor">
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
    </svg>
  );
}

function LogoutIcon() {
  return (
    <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
    </svg>
  );
}

export function PageHeader({ title, subtitle, user, onLogout }: PageHeaderProps) {
  const { theme, toggle } = useTheme();
  const { locale, setLocale, t } = useTranslation();
  const isLight = theme === "light";

  const initial = user?.name?.charAt(0)?.toUpperCase() ?? "U";

  // Hasta xl los botones van cuadrados y sin rótulo. Con los textos puestos, la
  // fila de acciones no entra en una tablet y aplasta el título de la página
  // hasta dejarlo en una letra: el ícono alcanza para reconocer cada acción.
  const btnBase =
    "h-10 w-10 xl:w-auto xl:px-4 rounded-xl border transition-all duration-150 inline-flex items-center justify-center xl:gap-2 text-sm font-medium shrink-0";
  const btnNeutral = isLight
    ? `${btnBase} border-slate-200 bg-white hover:bg-slate-50 text-slate-800 hover:text-slate-900 shadow-sm`
    : `${btnBase} border-slate-700/60 bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white`;

  return (
    <header className={`border-b pb-4 ${isLight ? "border-slate-200" : "border-slate-800"}`}>
      <div className="flex items-center justify-between gap-3">

        {/* Título */}
        <div className="min-w-0 flex-1">
          <h1 className={`text-xl font-bold tracking-tight truncate ${isLight ? "text-slate-900" : "text-white"}`}>{title}</h1>
          {subtitle && (
            <p className={`mt-0.5 text-xs truncate ${isLight ? "text-slate-500" : "text-slate-300"}`}>{subtitle}</p>
          )}
        </div>

        {/* Acciones: ocultas en mobile (están en el drawer del menú hamburguesa) */}
        <div className="hidden md:flex items-center gap-2 shrink-0">

          {/* Manual */}
          <Link
            href="/manual"
            target="_blank"
            title={t("common.manual")}
            className={btnNeutral}
          >
            <span className="text-base leading-none">📖</span>
            <span className="hidden xl:inline">{t("common.manual")}</span>
          </Link>

          {/* WhatsApp soporte */}
          <a
            href="https://wa.me/5491173713810?text=Hola%2C%20necesito%20ayuda%20con%20Nuvio.%20"
            target="_blank"
            rel="noreferrer"
            title={t("common.support_title")}
            className={`${btnBase} ${
              isLight
                ? "border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 hover:text-emerald-800 shadow-sm"
                : "border-emerald-800/60 bg-emerald-950/50 hover:bg-emerald-900/60 text-emerald-400 hover:text-emerald-300"
            }`}
          >
            <WhatsAppIcon />
            <span className="hidden xl:inline">{t("common.support")}</span>
          </a>

          {/* Tema claro/oscuro */}
          <button
            onClick={toggle}
            title={isLight ? t("common.toggle_dark") : t("common.toggle_light")}
            className={btnNeutral}
          >
            <span className="text-base leading-none">{isLight ? "🌙" : "☀️"}</span>
            <span className="hidden xl:inline">
              {isLight ? t("common.dark_mode") : t("common.light_mode")}
            </span>
          </button>

          {/* Language toggle */}
          <button
            onClick={() => setLocale(locale === "es" ? "en" : "es")}
            title={t("common.language")}
            className={btnNeutral}
          >
            <span className="text-sm font-bold">{locale === "es" ? "EN" : "ES"}</span>
          </button>

          {user && (
            <>
              {/* Divider */}
              <div className={`hidden xl:block w-px h-7 mx-1 ${isLight ? "bg-slate-200" : "bg-slate-700/60"}`} />

              {/* User pill */}
              <div className={`flex items-center justify-center xl:justify-start gap-3 rounded-xl border w-10 xl:w-auto xl:px-3 h-10 shrink-0 ${
                isLight
                  ? "border-slate-200 bg-white shadow-sm"
                  : "border-slate-700/50 bg-slate-900/80"
              }`}>
                {/* Avatar */}
                <div className="h-6 w-6 rounded-lg bg-linear-to-br from-indigo-500 to-violet-600 flex items-center justify-center shrink-0 shadow-sm shadow-indigo-500/40">
                  <span className="text-white font-bold text-[10px] leading-none">{initial}</span>
                </div>
                {/* Info */}
                <div className="hidden xl:block leading-tight">
                  <div className={`text-sm font-semibold ${isLight ? "text-slate-900" : "text-slate-100"}`}>{user.name}</div>
                  <div className={`text-xs truncate max-w-35 ${isLight ? "text-slate-400" : "text-slate-500"}`}>{user.email}</div>
                </div>
              </div>

              {/* Logout */}
              {onLogout && (
                <button
                  onClick={onLogout}
                  title={t("common.logout_title")}
                  className={`${btnBase} ${
                    isLight
                      ? "border-slate-200 bg-white hover:bg-red-50 hover:border-red-200 text-slate-500 hover:text-red-600 shadow-sm"
                      : "border-slate-700/60 bg-slate-900 hover:bg-red-950/50 hover:border-red-900/60 text-slate-400 hover:text-red-400"
                  }`}
                >
                  <LogoutIcon />
                  <span className="hidden xl:inline">{t("common.logout")}</span>
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </header>
  );
}
