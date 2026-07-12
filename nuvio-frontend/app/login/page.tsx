"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { GoogleOAuthProvider, useGoogleLogin } from "@react-oauth/google";
import { GoogleReCaptchaProvider, useGoogleReCaptcha } from "react-google-recaptcha-v3";
import { loginRequest, googleAuthRequest, getMyBusiness } from "../../lib/api";
import { useTranslation } from "@/context/LanguageContext";

const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? "";
const RECAPTCHA_KEY = process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY ?? "";

function LoginContent() {
  const router = useRouter();
  const { t, locale, setLocale } = useTranslation();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dark, setDark] = useState(true);

  const { executeRecaptcha } = useGoogleReCaptcha();

  async function afterLogin(data: { token: string; user: { role: string; status?: string }; isNewUser?: boolean }) {
    if (data.user.status === "INACTIVE") {
      throw new Error(t("login.error_inactive"));
    }

    if (data.user.role === "SUPERADMIN") {
      localStorage.removeItem("nuvio_business_slug");
      localStorage.removeItem("nuvio_business_id");
      localStorage.removeItem("nuvio_business_name");
      localStorage.removeItem("nuvio_business_logo");
      router.replace("/admin");
      return;
    }

    const business = await getMyBusiness();
    localStorage.setItem("nuvio_business_slug", business.slug);
    localStorage.setItem("nuvio_business_id", String(business.id));
    localStorage.setItem("nuvio_business_name", business.name);

    if (data.isNewUser) {
      router.push("/dashboard/subscription");
    } else {
      router.push("/dashboard");
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      let recaptchaToken: string | undefined;
      if (executeRecaptcha) {
        recaptchaToken = await executeRecaptcha("login");
      }

      const data = await loginRequest(email, password, recaptchaToken);
      await afterLogin(data);
    } catch (err: any) {
      setError(err?.message || t("login.error_generic"));
    } finally {
      setLoading(false);
    }
  }

  const googleLogin = useGoogleLogin({
    onSuccess: async ({ access_token }) => {
      setError(null);
      setGoogleLoading(true);
      try {
        const data = await googleAuthRequest(access_token, "accessToken");
        await afterLogin(data);
      } catch (err: any) {
        setError(err?.message || t("login.error_google"));
      } finally {
        setGoogleLoading(false);
      }
    },
    onError: () => setError(t("login.error_google")),
  });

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

        {/* Heading */}
        <div className="mb-6">
          <h1 className={`text-2xl font-bold tracking-tight ${dark ? "text-white" : "text-slate-900"}`}>
            {t("login.welcome")}
          </h1>
          <p className={`text-sm mt-1 ${dark ? "text-slate-400" : "text-slate-500"}`}>
            {t("login.subtitle")}
          </p>
        </div>

        {/* CTA registro */}
        <div className={`mb-6 rounded-xl border px-4 py-3 flex items-center justify-between gap-3 ${
          dark ? "border-indigo-500/30 bg-indigo-500/10" : "border-indigo-300/60 bg-indigo-50"
        }`}>
          <p className={`text-xs ${dark ? "text-indigo-300" : "text-indigo-700"}`}>
            {t("login.no_account")}
          </p>
          <Link
            href="/registro"
            className="shrink-0 rounded-lg bg-indigo-600 hover:bg-indigo-500 px-3 py-1.5 text-xs font-semibold text-white transition-colors"
          >
            {t("login.register_cta")}
          </Link>
        </div>

        {/* Google button */}
        {GOOGLE_CLIENT_ID && (
          <div className="mb-4">
            <button
              type="button"
              onClick={() => googleLogin()}
              disabled={googleLoading}
              className={`w-full flex items-center justify-center gap-3 rounded-xl border px-4 py-2.5 text-sm font-medium transition-all duration-200 disabled:opacity-60 disabled:cursor-not-allowed ${
                dark
                  ? "border-slate-700 bg-slate-800/60 text-slate-200 hover:bg-slate-700/80 hover:border-slate-600"
                  : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50 hover:border-slate-400"
              }`}
            >
              {googleLoading ? (
                <svg className="w-4 h-4 animate-spin shrink-0" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
              ) : (
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"/>
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
                </svg>
              )}
              {googleLoading ? t("login.connecting") : t("login.google")}
            </button>
            <div className={`flex items-center gap-3 mt-4 ${dark ? "text-slate-600" : "text-slate-300"}`}>
              <div className="flex-1 h-px bg-current opacity-40" />
              <span className={`text-xs ${dark ? "text-slate-500" : "text-slate-400"}`}>{t("login.or_email")}</span>
              <div className="flex-1 h-px bg-current opacity-40" />
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">

          {/* Email */}
          <div>
            <label className={`block text-xs font-medium mb-1.5 ${dark ? "text-slate-300" : "text-slate-700"}`}>
              {t("common.email")}
            </label>
            <input
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={t("login.email_placeholder")}
              className={`w-full rounded-xl border px-4 py-2.5 text-sm outline-none transition-all duration-150 ${
                dark
                  ? "bg-slate-800/80 border-slate-700 text-white placeholder-slate-500 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
                  : "bg-slate-50 border-slate-200 text-slate-900 placeholder-slate-400 focus:border-indigo-400 focus:ring-2 focus:ring-indigo-400/20"
              }`}
            />
          </div>

          {/* Contraseña */}
          <div>
            <label className={`block text-xs font-medium mb-1.5 ${dark ? "text-slate-300" : "text-slate-700"}`}>
              {t("common.password")}
            </label>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={t("login.password_placeholder")}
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

          {/* Error */}
          {error && (
            <div className="flex items-start gap-2.5 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-3 text-sm text-red-400">
              <svg className="w-4 h-4 mt-0.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
              {error}
            </div>
          )}

          {/* ¿Olvidaste tu contraseña? */}
          <div className="text-right -mt-1">
            <Link
              href="/forgot-password"
              className={`text-xs transition-colors ${
                dark ? "text-slate-500 hover:text-slate-300" : "text-slate-400 hover:text-slate-600"
              }`}
            >
              {t("login.forgot_password")}
            </Link>
          </div>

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
                {t("login.signing_in")}
              </span>
            ) : t("login.submit")}
          </button>

        </form>

      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID}>
      <GoogleReCaptchaProvider reCaptchaKey={RECAPTCHA_KEY}>
        <LoginContent />
      </GoogleReCaptchaProvider>
    </GoogleOAuthProvider>
  );
}
