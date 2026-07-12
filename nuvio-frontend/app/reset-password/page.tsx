"use client";

import { FormEvent, Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { useTranslation } from "@/context/LanguageContext";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:3001";

function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token");
  const { t, locale, setLocale } = useTranslation();

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dark, setDark] = useState(true);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (password !== confirm) {
      setError(t("reset.no_match"));
      return;
    }

    if (password.length < 6) {
      setError(t("reset.min_6_error"));
      return;
    }

    setLoading(true);

    try {
      const res = await fetch(`${API_BASE}/api/auth/reset-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });

      if (!res.ok) {
        const ct = res.headers.get("content-type") || "";
        let msg = `Error ${res.status}`;
        if (ct.includes("application/json")) {
          const j = await res.json().catch(() => null);
          if (j?.message) msg = j.message;
        }
        throw new Error(msg);
      }

      setSuccess(true);
      setTimeout(() => router.replace("/login"), 2000);
    } catch (err: any) {
      setError(err?.message || "Error al restablecer la contraseña.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className={`min-h-screen flex items-center justify-center relative overflow-hidden transition-colors duration-300 ${
      dark ? "bg-slate-950" : "bg-slate-100"
    }`}>

      {/* Blobs de fondo */}
      <div className="absolute inset-0 pointer-events-none">
        <div className={`absolute -top-48 -right-48 w-125 h-125 rounded-full blur-3xl transition-opacity duration-300 ${
          dark ? "bg-indigo-600/25" : "bg-indigo-300/40"
        }`} />
        <div className={`absolute -bottom-48 -left-48 w-125 h-125 rounded-full blur-3xl transition-opacity duration-300 ${
          dark ? "bg-violet-600/20" : "bg-violet-300/30"
        }`} />
        <div className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-72 h-72 rounded-full blur-3xl transition-opacity duration-300 ${
          dark ? "bg-indigo-500/10" : "bg-indigo-200/30"
        }`} />
      </div>

      {/* Language toggle */}
      <button
        onClick={() => setLocale(locale === "es" ? "en" : "es")}
        className={`absolute top-5 left-5 px-3 py-1.5 rounded-xl border text-xs font-bold transition-all duration-200 ${
          dark
            ? "border-slate-700 bg-slate-800/80 text-slate-300 hover:text-white"
            : "border-slate-300 bg-white/80 text-slate-500 hover:text-slate-800"
        }`}
      >
        {locale === "es" ? "EN" : "ES"}
      </button>

      {/* Toggle dark/light */}
      <button
        onClick={() => setDark(!dark)}
        aria-label="Cambiar tema"
        className={`absolute top-5 right-5 p-2.5 rounded-xl border transition-all duration-200 ${
          dark
            ? "border-slate-700 bg-slate-800/80 text-slate-300 hover:text-white hover:border-slate-500"
            : "border-slate-300 bg-white/80 text-slate-500 hover:text-slate-800 hover:border-slate-400"
        }`}
      >
        {dark ? (
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364-6.364l-.707.707M6.343 17.657l-.707.707m12.728 0l-.707-.707M6.343 6.343l-.707-.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
          </svg>
        ) : (
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
          </svg>
        )}
      </button>

      {/* Card */}
      <div className={`relative w-full max-w-100 mx-4 rounded-2xl border shadow-2xl p-8 transition-all duration-300 ${
        dark
          ? "bg-slate-900/80 border-slate-700/60 backdrop-blur-xl shadow-black/50"
          : "bg-white/90 border-slate-200/80 backdrop-blur-xl shadow-slate-300/40"
      }`}>

        {/* Logo + Brand */}
        <div className="flex items-center gap-3 mb-8">
          <div className="h-10 w-10 rounded-xl overflow-hidden bg-white shadow-md shadow-indigo-500/20 shrink-0">
            <img src="/nuvio-icon.png" alt="Nuvio" className="h-full w-full object-contain" />
          </div>
          <div>
            <p className={`font-bold tracking-tight leading-none ${dark ? "text-white" : "text-slate-900"}`}>
              {t("login.brand")}
            </p>
            <p className={`text-xs mt-0.5 ${dark ? "text-slate-400" : "text-slate-500"}`}>
              {t("login.admin_panel")}
            </p>
          </div>
        </div>

        {/* Sin token */}
        {!token ? (
          <div>
            <div className="flex justify-center mb-5">
              <div className="h-14 w-14 rounded-full bg-red-500/15 border border-red-500/30 flex items-center justify-center">
                <svg className="w-7 h-7 text-red-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
              </div>
            </div>
            <h1 className={`text-xl font-bold tracking-tight text-center mb-2 ${dark ? "text-white" : "text-slate-900"}`}>
              {t("reset.invalid_link_title")}
            </h1>
            <p className={`text-sm text-center mb-6 ${dark ? "text-slate-400" : "text-slate-500"}`}>
              {t("reset.invalid_link_msg")}
            </p>
            <Link
              href="/forgot-password"
              className="flex items-center justify-center w-full rounded-xl bg-linear-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 transition-all duration-200"
            >
              {t("reset.request_new")}
            </Link>
            <div className="mt-4 text-center">
              <Link
                href="/login"
                className={`text-xs transition-colors ${
                  dark ? "text-slate-500 hover:text-slate-300" : "text-slate-400 hover:text-slate-600"
                }`}
              >
                {t("forgot.back_login")}
              </Link>
            </div>
          </div>
        ) : success ? (
          <div>
            {/* Éxito */}
            <div className="flex justify-center mb-5">
              <div className="h-14 w-14 rounded-full bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center">
                <svg className="w-7 h-7 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
              </div>
            </div>
            <h1 className={`text-xl font-bold tracking-tight text-center mb-2 ${dark ? "text-white" : "text-slate-900"}`}>
              {t("reset.success_title")}
            </h1>
            <p className={`text-sm text-center mb-6 ${dark ? "text-slate-400" : "text-slate-500"}`}>
              {t("reset.success_msg")}
            </p>
            <Link
              href="/login"
              className={`flex items-center justify-center gap-2 w-full rounded-xl border px-4 py-2.5 text-sm font-medium transition-colors ${
                dark
                  ? "border-slate-700 text-slate-300 hover:bg-slate-800"
                  : "border-slate-200 text-slate-600 hover:bg-slate-50"
              }`}
            >
              {t("reset.go_login")}
            </Link>
          </div>
        ) : (
          <>
            {/* Heading */}
            <div className="mb-6">
              <h1 className={`text-2xl font-bold tracking-tight ${dark ? "text-white" : "text-slate-900"}`}>
                {t("reset.title")}
              </h1>
              <p className={`text-sm mt-1 ${dark ? "text-slate-400" : "text-slate-500"}`}>
                {t("reset.subtitle")}
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">

              {/* Nueva contraseña */}
              <div>
                <label className={`block text-xs font-medium mb-1.5 ${dark ? "text-slate-300" : "text-slate-700"}`}>
                  {t("reset.new_password")}
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={t("reset.min_6")}
                    className={`w-full rounded-xl border px-4 py-2.5 pr-11 text-sm outline-none transition-all duration-150 ${
                      dark
                        ? "bg-slate-800/80 border-slate-700 text-white placeholder-slate-500 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
                        : "bg-slate-50 border-slate-200 text-slate-900 placeholder-slate-400 focus:border-indigo-400 focus:ring-2 focus:ring-indigo-400/20"
                    }`}
                  />
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={() => setShowPassword((v) => !v)}
                    className={`absolute inset-y-0 right-0 flex items-center px-3 transition-colors ${
                      dark ? "text-slate-500 hover:text-slate-300" : "text-slate-400 hover:text-slate-600"
                    }`}
                  >
                    {showPassword ? (
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
                      </svg>
                    ) : (
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                      </svg>
                    )}
                  </button>
                </div>
              </div>

              {/* Confirmar contraseña */}
              <div>
                <label className={`block text-xs font-medium mb-1.5 ${dark ? "text-slate-300" : "text-slate-700"}`}>
                  {t("reset.confirm_password")}
                </label>
                <div className="relative">
                  <input
                    type={showConfirm ? "text" : "password"}
                    autoComplete="new-password"
                    required
                    value={confirm}
                    onChange={(e) => setConfirm(e.target.value)}
                    placeholder={t("reset.confirm_placeholder")}
                    className={`w-full rounded-xl border px-4 py-2.5 pr-11 text-sm outline-none transition-all duration-150 ${
                      dark
                        ? "bg-slate-800/80 border-slate-700 text-white placeholder-slate-500 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
                        : "bg-slate-50 border-slate-200 text-slate-900 placeholder-slate-400 focus:border-indigo-400 focus:ring-2 focus:ring-indigo-400/20"
                    }`}
                  />
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={() => setShowConfirm((v) => !v)}
                    className={`absolute inset-y-0 right-0 flex items-center px-3 transition-colors ${
                      dark ? "text-slate-500 hover:text-slate-300" : "text-slate-400 hover:text-slate-600"
                    }`}
                  >
                    {showConfirm ? (
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
                      </svg>
                    ) : (
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                      </svg>
                    )}
                  </button>
                </div>
                {confirm.length > 0 && password !== confirm && (
                  <p className="text-xs text-red-400 mt-1">{t("reset.no_match")}</p>
                )}
              </div>

              {/* Error */}
              {error && (
                <div className="flex items-start gap-2.5 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-3 text-sm text-red-400">
                  <svg className="w-4 h-4 mt-0.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                  </svg>
                  {error}
                </div>
              )}

              {/* Botón submit */}
              <button
                type="submit"
                disabled={loading}
                className="w-full mt-2 rounded-xl bg-linear-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 disabled:opacity-60 disabled:cursor-not-allowed transition-all duration-200 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25"
              >
                {loading ? (
                  <span className="flex items-center justify-center gap-2">
                    <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                    </svg>
                    {t("reset.saving")}
                  </span>
                ) : t("reset.submit")}
              </button>

            </form>

            <div className="mt-5 text-center">
              <Link
                href="/login"
                className={`text-xs transition-colors ${
                  dark ? "text-slate-500 hover:text-slate-300" : "text-slate-400 hover:text-slate-600"
                }`}
              >
                ← Volver al inicio de sesión
              </Link>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense>
      <ResetPasswordForm />
    </Suspense>
  );
}
