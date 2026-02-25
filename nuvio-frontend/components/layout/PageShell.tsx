"use client";

import { ReactNode } from "react";
import { useTheme } from "@/context/ThemeContext";

interface PageShellProps {
  children: ReactNode;
}

/**
 * Contenedor general de páginas del panel.
 * Aplica la clase theme-dark o theme-light según la preferencia del usuario.
 */
export function PageShell({ children }: PageShellProps) {
  const { theme } = useTheme();
  return (
    <div
      className={
        theme === "light"
          ? "theme-light min-h-screen bg-slate-50 text-slate-900"
          : "theme-dark min-h-screen bg-slate-950 text-slate-100"
      }
    >
      {children}
    </div>
  );
}
