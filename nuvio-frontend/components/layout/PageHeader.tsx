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
