"use client";

import { useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { GoogleOAuthProvider, useGoogleLogin } from "@react-oauth/google";
import { GoogleReCaptchaProvider, useGoogleReCaptcha } from "react-google-recaptcha-v3";
import { useTheme } from "@/context/ThemeContext";
import { googleAuthRequest } from "@/lib/api";
import { useTranslation } from "@/context/LanguageContext";

const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? "";
const RECAPTCHA_KEY = process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY ?? "";

const PLANS = [
  {
    key: "BASICO",
    name: "Básico",
    monthly: 25000,
    annual: 225000,
    features: ["Menú digital", "Link web + QR", "Reseñas de Google", "Hasta 100 productos"],
    color: "slate",
  },
  {
    key: "PROFESIONAL",
    name: "Profesional",
    monthly: 35000,
    annual: 315000,
    features: ["Todo lo del Básico", "Hasta 300 productos", "Imágenes por producto", "Editor masivo"],
    color: "indigo",
    recommended: true,
  },
  {
    key: "PREMIUM",
    name: "Premium",
    monthly: 40000,
    annual: 360000,
    features: ["Todo lo del Profesional", "Hasta 1000 productos", "Asistente IA", "Mozo Virtual con IA", "Panel de estadísticas", "Chip NFC incluido", "Soporte prioritario"],
    color: "amber",
  },
];

const API = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:3001";

function RegistroContent() {
  const router = useRouter();
  const params = useSearchParams();
  const { theme } = useTheme();
  const isLight = theme === "light";
  const { executeRecaptcha } = useGoogleReCaptcha();
  const { t, locale, setLocale } = useTranslation();

  const [step, setStep] = useState<1 | 2>(1);
  const [selectedPlan, setSelectedPlan] = useState(params.get("plan")?.toUpperCase() || "PROFESIONAL");
  const [cycle, setCycle] = useState<"monthly" | "annual">(
    params.get("ciclo") === "anual" ? "annual" : "monthly"
  );
  const [setupTier, setSetupTier] = useState<"none" | "small" | "large">("none");
  const includeSetup = setupTier !== "none";
  const setupPrice = setupTier === "small" ? 40000 : setupTier === "large" ? 70000 : 0;
  // Servicio mensual aparte del plan: como el armado, no pasa por Mercado Pago
  // y se cobra por fuera (ver ACTUALIZACION_SEMANAL_PRECIO en el backend).
  const WEEKLY_UPDATES_PRICE = 20000;
  const [weeklyUpdates, setWeeklyUpdates] = useState(false);

  // Datos del formulario
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [businessName, setBusinessName] = useState("");
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState("");

  const plan = PLANS.find(p => p.key === selectedPlan) || PLANS[1];
  const price = cycle === "annual" ? plan.annual : plan.monthly;
  const monthlyEquiv = cycle === "annual" ? Math.round(plan.annual / 12) : plan.monthly;
  const saving = cycle === "annual" ? plan.monthly * 3 : 0;

  const bg = isLight ? "bg-slate-50" : "bg-slate-950";
  const card = isLight ? "bg-white border-slate-200" : "bg-slate-900 border-slate-700";
  const text = isLight ? "text-slate-900" : "text-slate-100";
  const muted = isLight ? "text-slate-500" : "text-slate-400";
  const inputCls = isLight
    ? "bg-white border-slate-300 text-slate-900 placeholder:text-slate-400 focus:ring-indigo-500"
    : "bg-slate-800 border-slate-600 text-slate-100 placeholder:text-slate-500 focus:ring-indigo-400";

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    if (!name || !email || !password || !businessName) {
      setError("Completá todos los campos");
      return;
    }
    if (password.length < 6) {
      setError("La contraseña debe tener al menos 6 caracteres");
      return;
    }

    setLoading(true);
    setError("");

    try {
      let recaptchaToken: string | undefined;
      if (executeRecaptcha) {
        recaptchaToken = await executeRecaptcha("register");
      }

      // 1. Registrar usuario
      const regRes = await fetch(`${API}/api/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password, businessName, recaptchaToken }),
      });

      const regData = await regRes.json();
      if (!regRes.ok) {
        // Email ya existe → sugerir login
        if (regRes.status === 409) {
          setError("Ya existe una cuenta con ese email. ¿Querés iniciar sesión?");
        } else {
          throw new Error(regData.message || "Error al registrarse");
        }
        return;
      }

      // Guardar token
      localStorage.setItem("nuvio_token", regData.token);
      localStorage.setItem("nuvio_user", JSON.stringify(regData.user));
      localStorage.setItem("nuvio_business_id", String(regData.business.id));
      localStorage.setItem("nuvio_business_name", regData.business.name);
      localStorage.setItem("nuvio_business_slug", regData.business.slug);

      // 2. Crear suscripción en MP
      const subRes = await fetch(`${API}/api/payments/subscribe`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${regData.token}`,
        },
        body: JSON.stringify({ plan: selectedPlan, cycle, includeSetup, setupTier, setupPrice, includeWeeklyUpdates: weeklyUpdates }),
      });

      const subData = await subRes.json();

      if (!subRes.ok) {
        // Si el pago falla, el usuario ya está creado y logueado → ir al dashboard
        router.push("/dashboard/subscription");
        return;
      }

      // 3. Al pago: Mercado Pago, o WhatsApp mientras el cobro sea a mano.
      window.location.href = subData.modo === "whatsapp" ? subData.url : subData.init_point;
    } catch (err: any) {
      setError(err.message || "Ocurrió un error");
    } finally {
      setLoading(false);
    }
  }

  const googleLogin = useGoogleLogin({
    onSuccess: async ({ access_token }) => {
      setError("");
      setGoogleLoading(true);
      try {
        const data = await googleAuthRequest(access_token, "accessToken");
        const bizRes = await fetch(`${API}/api/business/me`, {
          headers: { Authorization: `Bearer ${data.token}` },
        });
        if (bizRes.ok) {
          const biz = await bizRes.json();
          localStorage.setItem("nuvio_business_id", String(biz.id));
          localStorage.setItem("nuvio_business_slug", biz.slug);
          localStorage.setItem("nuvio_business_name", biz.name);
        }
        router.push(data.isNewUser ? "/dashboard/subscription" : "/dashboard");
      } catch (err: any) {
        setError(err?.message || "Error al registrarse con Google");
      } finally {
        setGoogleLoading(false);
      }
    },
    onError: () => setError("No se pudo registrar con Google"),
  });

  return (
    <div className={`min-h-screen ${bg} ${text}`}>
      {/* Header */}
      <header className={`border-b ${isLight ? "border-slate-200 bg-white" : "border-slate-800 bg-slate-900"} px-6 py-4 flex items-center justify-between`}>
        <Link href="/" className="flex items-center gap-2">
          <span className="font-bold text-lg">nuvio</span>
          <span className={`text-xs px-2 py-0.5 rounded-full ${isLight ? "bg-indigo-100 text-indigo-700" : "bg-indigo-900/40 text-indigo-300"}`}>studio</span>
        </Link>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setLocale(locale === "es" ? "en" : "es")}
            className={`text-xs px-2.5 py-1 rounded-lg border font-medium transition ${isLight ? "border-slate-300 bg-white text-slate-600 hover:bg-slate-50" : "border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700"}`}
          >
            {locale === "es" ? "EN" : "ES"}
          </button>
          <Link href="/login" className={`text-sm ${muted} hover:underline`}>{t("registro.already_account")}</Link>
        </div>
      </header>

      <div className="max-w-5xl mx-auto px-4 py-10">
        <div className="text-center mb-8">
          <h1 className="text-2xl font-bold">{t("registro.title")}</h1>
          <p className={`mt-1 text-sm ${muted}`}>{t("registro.subtitle")}</p>
        </div>

        <div className="grid lg:grid-cols-2 gap-8 items-start">

          {/* ── Columna izquierda: selección de plan ── */}
          <div className="space-y-4">
            {/* Toggle mensual / anual */}
            <div className={`flex rounded-xl border p-1 gap-1 ${isLight ? "border-slate-200 bg-slate-100" : "border-slate-700 bg-slate-800"}`}>
              <button
                onClick={() => setCycle("monthly")}
                className={`flex-1 rounded-lg py-2 text-sm font-medium transition-all ${cycle === "monthly" ? "bg-indigo-600 text-white shadow" : `${muted} hover:text-current`}`}
              >
                {t("registro.monthly")}
              </button>
              <button
                onClick={() => setCycle("annual")}
                className={`flex-1 rounded-lg py-2 text-sm font-medium transition-all ${cycle === "annual" ? "bg-indigo-600 text-white shadow" : `${muted} hover:text-current`}`}
              >
                {t("registro.annual")} <span className="ml-1 text-xs text-emerald-400 font-semibold">{t("registro.months_free")}</span>
              </button>
            </div>

            {/* Cards de plan */}
            {PLANS.map(p => {
              const isSelected = selectedPlan === p.key;
              const pPrice = cycle === "annual" ? p.annual : p.monthly;
              return (
                <button
                  key={p.key}
                  onClick={() => setSelectedPlan(p.key)}
                  className={`w-full text-left rounded-2xl border p-4 transition-all ${
                    isSelected
                      ? "border-indigo-500 ring-2 ring-indigo-500/30"
                      : isLight ? "border-slate-200 hover:border-slate-300" : "border-slate-700 hover:border-slate-600"
                  } ${card}`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold">{p.name}</span>
                      {p.recommended && (
                        <span className="text-xs px-2 py-0.5 rounded-full bg-indigo-600 text-white">{t("registro.recommended")}</span>
                      )}
                    </div>
                    <div className="text-right">
                      <div className="font-bold">${pPrice.toLocaleString("es-AR")}</div>
                      <div className={`text-xs ${muted}`}>{cycle === "annual" ? "/año" : "/mes"}</div>
                    </div>
                  </div>
                  <ul className={`space-y-1 text-xs ${muted}`}>
                    {p.features.map(f => (
                      <li key={f} className="flex items-center gap-1.5">
                        <span className="text-emerald-500">✓</span> {f}
                      </li>
                    ))}
                  </ul>
                </button>
              );
            })}

            {/* Armado del menú */}
            <div className={`rounded-2xl border p-4 ${card}`}>
              <div className="flex items-center gap-2 mb-1">
                <span className="font-semibold text-sm">🛟 {t("registro.menu_setup_title")}</span>
                <span className={`text-[10px] px-1.5 py-0.5 rounded ${isLight ? "bg-amber-100 text-amber-700" : "bg-amber-900/30 text-amber-400"}`}>{t("registro.menu_setup_optional")}</span>
              </div>
              <p className={`text-xs ${muted} mb-3`}>
                {t("registro.menu_setup_desc")}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {[
                  { id: "none" as const, title: t("registro.setup_no_thanks"), price: "—", desc: t("registro.setup_self") },
                  { id: "small" as const, title: t("registro.setup_up_to_100"), price: "+$40.000", desc: t("registro.setup_one_time") },
                  { id: "large" as const, title: t("registro.setup_up_to_250"), price: "+$70.000", desc: t("registro.setup_one_time") },
                ].map((opt) => {
                  const active = setupTier === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setSetupTier(opt.id)}
                      className={`text-left rounded-xl border p-3 transition-all ${
                        active
                          ? "border-amber-500 ring-2 ring-amber-500/30 bg-amber-500/5"
                          : isLight ? "border-slate-200 hover:border-slate-300" : "border-slate-700 hover:border-slate-600"
                      }`}
                    >
                      <p className="text-xs font-semibold mb-1">{opt.title}</p>
                      <p className={`text-sm font-bold ${active ? "text-amber-500" : ""}`}>{opt.price}</p>
                      <p className={`text-[10px] ${muted} mt-0.5`}>{opt.desc}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Actualización semanal de productos */}
            <button
              type="button"
              onClick={() => setWeeklyUpdates((v) => !v)}
              aria-pressed={weeklyUpdates}
              className={`w-full text-left rounded-2xl border p-4 transition-all ${
                weeklyUpdates
                  ? "border-amber-500 ring-2 ring-amber-500/30 bg-amber-500/5"
                  : card
              }`}
            >
              <div className="flex items-start gap-3">
                <span
                  className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border text-xs font-bold ${
                    weeklyUpdates ? "border-amber-500 bg-amber-500 text-white" : isLight ? "border-slate-300" : "border-slate-600"
                  }`}
                  aria-hidden
                >
                  {weeklyUpdates ? "✓" : ""}
                </span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="font-semibold text-sm">🗓️ {t("registro.weekly_title")}</span>
                    <span className={`text-sm font-bold ${weeklyUpdates ? "text-amber-500" : ""}`}>+$20.000/mes</span>
                  </div>
                  <p className={`text-xs ${muted}`}>{t("registro.weekly_desc")}</p>
                  <p className={`mt-1.5 text-xs font-semibold ${isLight ? "text-amber-700" : "text-amber-400"}`}>
                    {t("registro.weekly_only_mondays")}
                  </p>
                </div>
              </div>
            </button>

            {/* Resumen de precio */}
            <div className={`rounded-2xl border p-4 space-y-2 ${card}`}>
              <div className={`flex justify-between text-sm ${muted}`}>
                <span>Plan {plan.name} ({cycle === "annual" ? "anual" : "mensual"})</span>
                <span>${price.toLocaleString("es-AR")}</span>
              </div>
              {includeSetup && (
                <div className={`flex justify-between text-sm ${muted}`}>
                  <span>Armado del menú ({setupTier === "small" ? "100 productos" : "250 productos"}) — único</span>
                  <span>${setupPrice.toLocaleString("es-AR")}</span>
                </div>
              )}
              {weeklyUpdates && (
                <div className={`flex justify-between text-sm ${muted}`}>
                  <span>Actualización semanal (sólo lunes) — mensual</span>
                  <span>${WEEKLY_UPDATES_PRICE.toLocaleString("es-AR")}</span>
                </div>
              )}
              {cycle === "annual" && (
                <div className="flex justify-between text-sm text-emerald-500">
                  <span>Ahorro vs mensual</span>
                  <span>-${saving.toLocaleString("es-AR")}</span>
                </div>
              )}
              <div className={`border-t pt-2 flex justify-between font-semibold ${isLight ? "border-slate-200" : "border-slate-700"}`}>
                <span>Total primer pago</span>
                <span>${(price + setupPrice + (weeklyUpdates ? WEEKLY_UPDATES_PRICE : 0)).toLocaleString("es-AR")}</span>
              </div>
              {cycle === "annual" && (
                <p className={`text-xs ${muted}`}>Equivalente a ${monthlyEquiv.toLocaleString("es-AR")}/mes</p>
              )}
            </div>
          </div>

          {/* ── Columna derecha: formulario ── */}
          <div className={`rounded-2xl border p-6 ${card}`}>
            <h2 className="font-semibold text-lg mb-4">{t("registro.your_data")}</h2>

            {/* Google sign-up */}
            {GOOGLE_CLIENT_ID && (
              <div className="mb-4">
                <button
                  type="button"
                  onClick={() => googleLogin()}
                  disabled={googleLoading}
                  className={`w-full flex items-center justify-center gap-3 rounded-xl border px-4 py-2.5 text-sm font-medium transition-all duration-200 disabled:opacity-60 disabled:cursor-not-allowed ${
                    isLight
                      ? "border-slate-300 bg-white text-slate-700 hover:bg-slate-50 hover:border-slate-400"
                      : "border-slate-700 bg-slate-800/60 text-slate-200 hover:bg-slate-700/80 hover:border-slate-600"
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
                  {googleLoading ? "Conectando..." : "Continuar con Google"}
                </button>
                <div className={`flex items-center gap-3 mt-4 ${isLight ? "text-slate-300" : "text-slate-600"}`}>
                  <div className="flex-1 h-px bg-current opacity-40" />
                  <span className={`text-xs ${muted}`}>o registrate con email</span>
                  <div className="flex-1 h-px bg-current opacity-40" />
                </div>
              </div>
            )}

            {error && (
              <div className="mb-4 rounded-xl bg-red-500/10 border border-red-500/30 px-4 py-3 text-sm text-red-400">
                {error}
                {error.includes("iniciar sesión") && (
                  <Link href="/login" className="block mt-1 underline font-medium">Ir al login →</Link>
                )}
              </div>
            )}

            <form onSubmit={handleRegister} className="space-y-4">
              <div>
                <label className={`block text-sm font-medium mb-1.5 ${muted}`}>{t("registro.your_name")}</label>
                <input
                  type="text"
                  value={name}
                  onChange={e => setName(e.target.value)}
                  placeholder={t("registro.name_placeholder")}
                  className={`w-full rounded-xl border px-4 py-2.5 text-sm outline-none focus:ring-2 transition-all ${inputCls}`}
                />
              </div>

              <div>
                <label className={`block text-sm font-medium mb-1.5 ${muted}`}>{t("registro.business_name")}</label>
                <input
                  type="text"
                  value={businessName}
                  onChange={e => setBusinessName(e.target.value)}
                  placeholder={t("registro.business_placeholder")}
                  className={`w-full rounded-xl border px-4 py-2.5 text-sm outline-none focus:ring-2 transition-all ${inputCls}`}
                />
              </div>

              <div>
                <label className={`block text-sm font-medium mb-1.5 ${muted}`}>{t("common.email")}</label>
                <input
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder={t("registro.email_placeholder")}
                  className={`w-full rounded-xl border px-4 py-2.5 text-sm outline-none focus:ring-2 transition-all ${inputCls}`}
                />
              </div>

              <div>
                <label className={`block text-sm font-medium mb-1.5 ${muted}`}>{t("common.password")}</label>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    placeholder={t("registro.password_hint")}
                    className={`w-full rounded-xl border px-4 py-2.5 pr-11 text-sm outline-none focus:ring-2 transition-all ${inputCls}`}
                  />
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={() => setShowPassword(v => !v)}
                    className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 hover:text-slate-200 transition-colors"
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

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 px-4 py-3 text-sm font-semibold text-white transition-all"
              >
                {loading ? t("registro.processing") : t("registro.continue_payment")}
              </button>

              <p className={`text-xs text-center ${muted}`}>
                {t("registro.disclaimer")}
              </p>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function RegistroPage() {
  return (
    <GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID}>
      <GoogleReCaptchaProvider reCaptchaKey={RECAPTCHA_KEY}>
        <Suspense fallback={<div className="min-h-screen bg-slate-950" />}>
          <RegistroContent />
        </Suspense>
      </GoogleReCaptchaProvider>
    </GoogleOAuthProvider>
  );
}
