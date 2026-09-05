"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "@/context/LanguageContext";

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
  const resolvedTitle = title ?? t("confirm.default_title");
  const resolvedConfirmText = confirmText ?? t("confirm.default_confirm");
  const resolvedCancelText = cancelText ?? t("common.cancel");
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "Enter") {
        onConfirm();
        onClose();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = "";
    };
  }, [open, onClose, onConfirm]);

  if (!open || !mounted) return null;

  return createPortal(
    <div className="fixed inset-0 z-60 flex items-center justify-center p-4 confirm-dialog-overlay">
      <button
        aria-label={t("confirm.close_aria")}
        onClick={onClose}
        className="absolute inset-0 bg-black/70 backdrop-blur-sm"
      />

      <div className="relative w-full max-w-sm rounded-2xl border border-slate-800 bg-slate-900 shadow-2xl confirm-dialog-panel">
        <div className="px-6 pt-7 pb-5 text-center">
          {danger && (
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-red-500/10 border border-red-500/20">
              <svg className="h-6 w-6 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
              </svg>
            </div>
          )}
          <h3 className="text-base font-bold text-slate-100">{resolvedTitle}</h3>
          {message && <p className="mt-2 text-sm text-slate-400">{message}</p>}
        </div>

        <div className="px-5 pb-5 flex gap-3">
          <button
            onClick={onClose}
            className="flex-1 rounded-xl border border-slate-700 bg-slate-800/60 px-4 py-2.5 text-sm font-semibold text-slate-200 hover:bg-slate-700/60 transition-colors"
          >
            {resolvedCancelText}
          </button>
          <button
            onClick={() => {
              onConfirm();
              onClose();
            }}
            className={`flex-1 rounded-xl px-4 py-2.5 text-sm font-semibold text-white transition-colors shadow-lg ${
              danger
                ? "bg-red-600 hover:bg-red-500 shadow-red-500/20"
                : "bg-indigo-600 hover:bg-indigo-500 shadow-indigo-500/20"
            }`}
          >
            {resolvedConfirmText}
          </button>
        </div>
      </div>

      <style jsx global>{`
        @keyframes confirm-fade-in {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        @keyframes confirm-pop-in {
          0% { opacity: 0; transform: scale(0.92) translateY(8px); }
          100% { opacity: 1; transform: scale(1) translateY(0); }
        }
        .confirm-dialog-overlay {
          animation: confirm-fade-in 0.18s ease-out;
        }
        .confirm-dialog-panel {
          animation: confirm-pop-in 0.22s cubic-bezier(0.22, 1, 0.36, 1);
        }
      `}</style>
    </div>,
    document.body
  );
}
