"use client";

import { useTheme } from "@/context/ThemeContext";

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

function SunIcon() {
  return (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v1m0 16v1m8.66-9H21M3 12H2m15.07-6.07-.71.71M6.64 17.36l-.71.71M17.66 17.36l.71.71M6.64 6.64l.71.71M12 7a5 5 0 100 10A5 5 0 0012 7z" />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z" />
    </svg>
  );
}

function WhatsAppIcon() {
  return (
    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
    </svg>
  );
}

export function PageHeader({ title, subtitle, user, onLogout }: PageHeaderProps) {
  const { theme, toggle } = useTheme();

  return (
    <header className="border-b border-slate-800 pb-4">
      <div className="flex items-start justify-between gap-6">
        <div>
          <h1 className="text-xl font-semibold text-slate-100">{title}</h1>
          {subtitle && <p className="mt-1 text-sm text-slate-400">{subtitle}</p>}
        </div>

        <div className="flex items-center gap-2">
          {/* Botón de soporte por WhatsApp */}
          <a
            href="https://wa.me/5491173713810?text=Hola%2C%20necesito%20ayuda%20con%20Nuvio.%20"
            target="_blank"
            rel="noreferrer"
            title="Contactar soporte"
            className="px-4 py-2.5 rounded-lg border border-emerald-700/60 bg-emerald-900/30 hover:bg-emerald-800/40 text-emerald-400 hover:text-emerald-300 transition-colors font-medium inline-flex items-center gap-2"
          >
            <WhatsAppIcon />
            <span className="text-sm">Soporte</span>
          </a>

          {/* Toggle modo claro/oscuro */}
          <button
            onClick={toggle}
            title={theme === "dark" ? "Cambiar a modo claro" : "Cambiar a modo oscuro"}
            className="px-4 py-2.5 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 hover:text-slate-100 transition-colors font-medium inline-flex items-center gap-2"
          >
            <span className="text-lg">{theme === "dark" ? "☀️" : "🌙"}</span>
            <span className="text-base">{theme === "dark" ? "Modo claro" : "Modo oscuro"}</span>
          </button>

          {user && (
            <div className="flex items-center gap-3 text-sm">
              <div className="text-right">
                <div className="font-medium text-slate-100">{user.name}</div>
                <div className="text-slate-400">{user.email}</div>
              </div>

              {onLogout && (
                <button
                  onClick={onLogout}
                  className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-slate-200 hover:bg-slate-800"
                >
                  Cerrar sesión
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
