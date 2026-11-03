"use client";

import { ReactNode, useEffect } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "@/context/LanguageContext";
import { useTheme } from "@/context/ThemeContext";
import { usePresence } from "@/components/ui/usePresence";

export function Modal({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title?: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const isLight = theme === "light";
  const { mounted, closing } = usePresence(open, 180);

  useEffect(() => {
    if (!open) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };

    document.addEventListener("keydown", onKeyDown);
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);

  if (!mounted || typeof document === "undefined") return null;

  return createPortal(
    <div className={`fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 ${closing ? "anim-overlay-out" : "anim-overlay"}`}>
      {/* overlay */}
      <button
        aria-label={t("modal.close_aria")}
        onClick={onClose}
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
      />

      {/* dialog */}
      <div
        role="dialog"
        aria-modal="true"
        className={`relative w-full sm:max-w-xl max-h-[92dvh] overflow-y-auto rounded-t-3xl sm:rounded-2xl border shadow-xl ${
          isLight ? "border-slate-200 bg-white text-slate-900" : "border-slate-800 bg-slate-950 text-slate-100"
        } ${closing ? "anim-sheet-out" : "anim-sheet"}`}
      >
        {(title ?? "").length > 0 && (
          <div className={`flex items-center justify-between border-b px-5 py-4 ${isLight ? "border-slate-200" : "border-slate-800"}`}>
            <h3 className="text-sm font-semibold">{title}</h3>
            <button
              onClick={onClose}
              className={`rounded-lg border px-3 py-1.5 text-xs transition-colors ${
                isLight ? "border-slate-200 bg-white hover:bg-slate-50" : "border-slate-800 bg-slate-900 text-slate-200 hover:bg-slate-800"
              }`}
            >
              {t("modal.close")}
            </button>
          </div>
        )}

        <div className="px-5 py-4">{children}</div>
      </div>
    </div>,
    document.body
  );
}
