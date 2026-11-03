"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "@/context/LanguageContext";
import { useTheme } from "@/context/ThemeContext";
import { usePresence } from "@/components/ui/usePresence";

export function ConfirmDialog({
  open,
  title,
  message,
  confirmText,
  cancelText,
  danger = false,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title?: string;
  message?: string;
  confirmText?: string;
  cancelText?: string;
  danger?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const isLight = theme === "light";
  const { mounted, closing } = usePresence(open, 180);
  const cancelRef = useRef<HTMLButtonElement>(null);

  // Mientras se anima la salida, el padre suele limpiar los datos (título con
  // un id que pasa a null, etc.): se muestran los últimos textos que tuvo abierto.
  const [view, setView] = useState({ title, message, confirmText, cancelText, danger });
  if (
    open &&
    (view.title !== title || view.message !== message || view.confirmText !== confirmText ||
      view.cancelText !== cancelText || view.danger !== danger)
  ) {
    setView({ title, message, confirmText, cancelText, danger });
  }

  const resolvedTitle = view.title ?? t("confirm.default_title");
  const resolvedConfirmText = view.confirmText ?? t("confirm.default_confirm");
  const resolvedCancelText = view.cancelText ?? t("common.cancel");

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "Enter") {
        e.preventDefault();
        onConfirm();
        onClose();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    document.body.style.overflow = "hidden";
    // En acciones destructivas el foco arranca en "Cancelar".
    if (danger) setTimeout(() => cancelRef.current?.focus(), 0);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = "";
    };
  }, [open, onClose, onConfirm, danger]);

  if (!mounted || typeof document === "undefined") return null;

  const panel = isLight
    ? "border-slate-200 bg-white text-slate-900"
    : "border-slate-800 bg-slate-900 text-slate-100";
  const sub = isLight ? "text-slate-500" : "text-slate-400";
  const ghost = isLight
    ? "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
    : "border-slate-700 bg-slate-800/60 text-slate-200 hover:bg-slate-700/60";

  return createPortal(
    <div
      className={`fixed inset-0 z-60 flex items-end sm:items-center justify-center sm:p-4 ${closing ? "anim-overlay-out" : "anim-overlay"}`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
    >
      <button
        aria-label={t("confirm.close_aria")}
        onClick={onClose}
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
      />

      <div
        className={`relative w-full sm:max-w-sm rounded-t-3xl sm:rounded-2xl border shadow-2xl ${panel} ${closing ? "anim-sheet-out" : "anim-sheet"}`}
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-slate-500/30 sm:hidden" />
        <div className="px-6 pt-6 pb-5 text-center">
          <div
            className={`mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full border animate-pop ${
              view.danger ? "bg-red-500/10 border-red-500/20" : "bg-indigo-500/10 border-indigo-500/20"
            }`}
          >
            {view.danger ? (
              <svg className="h-6 w-6 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
              </svg>
            ) : (
              <svg className="h-6 w-6 text-indigo-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9.879 7.519c1.171-1.025 3.071-1.025 4.242 0 1.172 1.025 1.172 2.687 0 3.712-.203.179-.43.326-.67.442-.745.361-1.45.999-1.45 1.827v.75M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9 5.25h.008v.008H12v-.008z" />
              </svg>
            )}
          </div>
          <h3 id="confirm-dialog-title" className="text-base font-bold">{resolvedTitle}</h3>
          {view.message && <p className={`mt-2 text-sm ${sub}`}>{view.message}</p>}
        </div>

        <div className="px-5 pb-5 flex flex-col-reverse sm:flex-row gap-2 sm:gap-3">
          <button
            ref={cancelRef}
            onClick={onClose}
            className={`flex-1 rounded-xl border px-4 py-3 sm:py-2.5 text-sm font-semibold transition-all active:scale-[0.97] ${ghost}`}
          >
            {resolvedCancelText}
          </button>
          <button
            onClick={() => {
              onConfirm();
              onClose();
            }}
            className={`flex-1 rounded-xl px-4 py-3 sm:py-2.5 text-sm font-semibold text-white transition-all active:scale-[0.97] shadow-lg ${
              view.danger
                ? "bg-red-600 hover:bg-red-500 shadow-red-500/20"
                : "bg-indigo-600 hover:bg-indigo-500 shadow-indigo-500/20"
            }`}
          >
            {resolvedConfirmText}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
