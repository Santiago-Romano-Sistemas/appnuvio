"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { PageShell } from "@/components/layout/PageShell";
import { PageHeader } from "@/components/layout/PageHeader";
import { Card } from "@/components/ui/Card";

import { getMyBusiness, updateMyBusiness, changePassword, buscarGoogleLugarDueno, requestEmailChange, confirmEmailChange } from "@/lib/api";
import { BuscadorGoogle } from "@/components/carteles/BuscadorGoogle";
import { parseSpotify } from "@/lib/spotify";
import { notify } from "@/lib/notify";
import { useTranslation } from "@/context/LanguageContext";

// ── Monedas ──────────────────────────────────────────────────────────────────
export const CURRENCIES = [
  "PESOS INTERNACIONAL ($)",
  "PESOS ARGENTINOS ($)",
  "PESOS COLOMBIANOS (COP$)",
  "PESOS MEXICANOS ($)",
  "PESOS CHILENOS (CLP$)",
  "PESOS URUGUAYOS ($UY)",
  "DOLARES AMERICANOS OPCION A (US$)",
  "DOLARES AMERICANOS OPCION B ($USD)",
  "DOLARES AMERICANOS OPCION C (USD)",
  "DOLARES AMERICANOS OPCION D ($US)",
  "EUROS (€)",
  "REALES (R$)",
  "GUARANIES (Gs.)",
  "LIBRA ESTERLINA (£)",
  "DOLAR AUSTRALIANO (A$)",
  "DOLAR CANADIENSE (C$)",
  "DOLAR TAIWANES (NT$)",
  "DOLAR SINGAPUR (S$)",
  "SOL PERUANO (S/)",
  "BOLIVAR (Bs.)",
] as const;

type StoredUser = { name: string; email: string; role?: string; hasPassword?: boolean };

export default function AccountSettingsPage() {
  const router = useRouter();
  const { t } = useTranslation();

  const [hydrated, setHydrated] = useState(false);
  const [user, setUser] = useState<StoredUser | null>(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Account-level settings (stored in menuConfig)
  const [currency, setCurrency] = useState<string>("PESOS ARGENTINOS ($)");
  const [reviewsEnabled, setReviewsEnabled] = useState(true);
  // Reproductor de Spotify en el menú: apagado por defecto. No es música de
  // fondo (Spotify no lo permite): es un reproductor visible que el comensal
  // toca si quiere. Vive en menuConfig.spotify.
  const [spotifyEnabled, setSpotifyEnabled] = useState(false);
  const [spotifyUrl, setSpotifyUrl] = useState("");
  // Lugar de Google vinculado: de acá salen el puntaje que muestra el menú y
  // el botón para dejar la reseña. Sin lugar vinculado el menú no muestra nada.
  const [googlePlace, setGooglePlace] = useState<{ placeId: string; nombre: string } | null>(null);
  const [cambiandoGoogle, setCambiandoGoogle] = useState(false);
  // Lo último guardado, para avisar sólo cuando hay un cambio pendiente.
  const [googlePlaceGuardado, setGooglePlaceGuardado] = useState<string | null>(null);
  // Keep track of other menuConfig fields so we don't overwrite them
  const [menuConfigRest, setMenuConfigRest] = useState<Record<string, any>>({});

  // Cambio de email en dos pasos: pedir (manda código al email nuevo) y confirmar.
  const [emailPaso, setEmailPaso] = useState<"cerrado" | "pedir" | "confirmar">("cerrado");
  const [nuevoEmail, setNuevoEmail] = useState("");
  const [emailPassword, setEmailPassword] = useState("");
  const [emailCodigo, setEmailCodigo] = useState("");
  const [emailEnviando, setEmailEnviando] = useState(false);

  // Change password
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  useEffect(() => setHydrated(true), []);

  useEffect(() => {
    if (!hydrated) return;
    const raw = localStorage.getItem("nuvio_user");
    const token = localStorage.getItem("nuvio_token");
    if (!raw || !token) { router.replace("/login"); return; }
    try {
      const u = JSON.parse(raw) as StoredUser;
      if (u?.role === "SUPERADMIN") { router.replace("/admin"); return; }
      setUser({ name: u.name, email: u.email, role: u.role, hasPassword: (u as any).hasPassword !== false });
    } catch {
      router.replace("/login");
    }
  }, [hydrated, router]);

  useEffect(() => {
    if (!user) return;
    (async () => {
      try {
        setLoading(true);
        const b = await getMyBusiness();
        const mc = (b as any).menuConfig ?? {};
        setCurrency(mc.currency || "PESOS ARGENTINOS ($)");
        setReviewsEnabled(mc.reviewsEnabled !== false);
        // Estricto a true: sin el dato guardado, queda apagado.
        setSpotifyEnabled(mc.spotify?.enabled === true);
        setSpotifyUrl(mc.spotify?.url ?? "");
        const bb = b as any;
        setGooglePlace(bb.googlePlaceId ? { placeId: bb.googlePlaceId, nombre: bb.googlePlaceName || bb.googlePlaceId } : null);
        setGooglePlaceGuardado(bb.googlePlaceId ?? null);
        // Store the rest of menuConfig so we preserve it on save
        const { currency: _c, reviewsEnabled: _r, spotify: _sp, ...rest } = mc;
        setMenuConfigRest(rest);
      } catch {
        // silently fail — user can still change password
      } finally {
        setLoading(false);
      }
    })();
  }, [user]);

  const handleLogout = () => {
    localStorage.removeItem("nuvio_user");
    localStorage.removeItem("nuvio_token");
    localStorage.removeItem("nuvio_business_slug");
    localStorage.removeItem("nuvio_business_id");
    localStorage.removeItem("nuvio_business_name");
    localStorage.removeItem("nuvio_business_logo");
    localStorage.removeItem("nuvio_ai_chat");
    sessionStorage.removeItem("nuvio_payment_alert_shown");
    router.replace("/login");
  };

  async function onSaveAccount() {
    // Prendido sin un link válido no tiene sentido: el menú no mostraría nada y
    // el dueño creería que está andando.
    if (spotifyEnabled && !parseSpotify(spotifyUrl)) {
      notify.error(t("account.spotify_invalid"));
      return;
    }
    try {
      setSaving(true);
      await updateMyBusiness({
        menuConfig: {
          ...menuConfigRest,
          currency,
          reviewsEnabled,
          spotify: { enabled: spotifyEnabled, url: spotifyUrl.trim() },
        },
        googlePlaceId: googlePlace?.placeId ?? null,
        googlePlaceName: googlePlace?.nombre ?? null,
      } as any);
      setCambiandoGoogle(false);
      setGooglePlaceGuardado(googlePlace?.placeId ?? null);
      notify.success(t("common.save") + " ✅");
    } catch (e: any) {
      notify.error(e?.message || t("common.error"));
    } finally {
      setSaving(false);
    }
  }

  function cerrarCambioEmail() {
    setEmailPaso("cerrado");
    setNuevoEmail("");
    setEmailPassword("");
    setEmailCodigo("");
  }

  async function handlePedirCambioEmail() {
    const destino = nuevoEmail.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(destino)) {
      notify.error(t("account.email_invalid"));
      return;
    }
    if (user?.hasPassword !== false && !emailPassword) {
      notify.error(t("account.email_password_required"));
      return;
    }
    try {
      setEmailEnviando(true);
      await requestEmailChange(destino, user?.hasPassword !== false ? emailPassword : undefined);
      setNuevoEmail(destino);
      setEmailPassword("");
      setEmailPaso("confirmar");
      notify.success(t("account.email_code_sent", { email: destino }));
    } catch (e: any) {
      notify.error(e?.message || t("common.error"));
    } finally {
      setEmailEnviando(false);
    }
  }

  async function handleConfirmarCambioEmail() {
    if (!/^\d{6}$/.test(emailCodigo)) {
      notify.error(t("account.email_code_invalid"));
      return;
    }
    try {
      setEmailEnviando(true);
      const r = await confirmEmailChange(emailCodigo);
      // El resto de la app lee el usuario del localStorage: sin actualizarlo, el
      // header y esta misma pantalla seguirían mostrando el email viejo.
      try {
        const raw = localStorage.getItem("nuvio_user");
        if (raw) localStorage.setItem("nuvio_user", JSON.stringify({ ...JSON.parse(raw), email: r.user.email }));
      } catch {}
      setUser((u) => (u ? { ...u, email: r.user.email } : u));
      cerrarCambioEmail();
      notify.success(t("account.email_changed"));
    } catch (e: any) {
      notify.error(e?.message || t("common.error"));
    } finally {
      setEmailEnviando(false);
    }
  }

  async function handleChangePassword() {
    if (!currentPassword || !newPassword || !confirmPassword) {
      notify.error(t("account.complete_fields"));
      return;
    }
    if (newPassword !== confirmPassword) {
      notify.error(t("account.passwords_not_match"));
      return;
    }
    if (newPassword.length < 6) {
      notify.error(t("account.password_min_6"));
      return;
    }
    setSavingPassword(true);
    try {
      const res = await changePassword(currentPassword, newPassword, confirmPassword);
      notify.success(res.message || t("common.success"));
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err: any) {
      notify.error(err?.message?.replace(/^HTTP \d+ - /, "") || "Error al cambiar la contraseña");
    } finally {
      setSavingPassword(false);
    }
  }

  if (!hydrated) return (
    <div className="min-h-screen flex items-center justify-center bg-slate-950">
      <p className="text-sm text-slate-300">Cargando…</p>
    </div>
  );
  if (!user) return null;

  return (
    <PageShell>
      <PageHeader
        title={t("account.title")}
        subtitle={t("account.subtitle")}
        user={user}
        onLogout={handleLogout}
      />

      <main className="space-y-6">
        <div className="flex items-center justify-between gap-3">
          <Link href="/dashboard" className="inline-flex items-center gap-2 rounded-xl border border-slate-700/60 bg-slate-900/60 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800 hover:border-slate-500 hover:text-slate-100 transition-all">
            {t("common.back_dashboard")}
          </Link>
          <Link href="/dashboard/settings/menu" className="inline-flex items-center gap-2 rounded-xl border border-slate-700/60 bg-slate-900/60 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800 hover:border-slate-500 hover:text-slate-100 transition-all">
            {t("account.go_menu_settings")}
          </Link>
        </div>

        {/* Info de la cuenta */}
        <Card>
          <h2 className="text-sm font-semibold text-slate-100 mb-4">{t("account.info_title")}</h2>
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className="block text-xs text-slate-400 mb-1">{t("account.name_label")}</label>
              <div className="rounded-lg bg-slate-800/50 border border-slate-700 px-3 py-2 text-sm text-slate-200">
                {user.name}
              </div>
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">{t("account.email_label")}</label>
              <div className="flex items-center justify-between gap-2 rounded-lg bg-slate-800/50 border border-slate-700 px-3 py-2">
                <span className="text-sm text-slate-200 truncate">{user.email}</span>
                {emailPaso === "cerrado" && (
                  <button type="button" onClick={() => setEmailPaso("pedir")} className="shrink-0 text-xs text-indigo-400 hover:underline">
                    {t("account.email_change")}
                  </button>
                )}
              </div>
            </div>
          </div>

          {emailPaso === "pedir" && (
            <div className="mt-4 rounded-xl border border-slate-700 bg-slate-800/40 p-4 space-y-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1">{t("account.email_new_label")}</label>
                <input
                  type="email"
                  name="nuevo-email"
                  autoComplete="off"
                  data-1p-ignore
                  data-lpignore="true"
                  value={nuevoEmail}
                  onChange={(e) => setNuevoEmail(e.target.value)}
                  placeholder={t("account.email_new_placeholder")}
                  className="w-full rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500"
                />
              </div>
              {user.hasPassword !== false && (
                <div>
                  <label className="block text-xs text-slate-400 mb-1">{t("account.email_password_label")}</label>
                  <input
                    type="password"
                    name="password-confirmar-email"
                    autoComplete="current-password"
                    value={emailPassword}
                    onChange={(e) => setEmailPassword(e.target.value)}
                    className="w-full rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500"
                  />
                </div>
              )}
              <p className="text-xs text-slate-500">{t("account.email_code_hint")}</p>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={cerrarCambioEmail} disabled={emailEnviando} className="rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-300 hover:bg-slate-800">
                  {t("common.cancel")}
                </button>
                <button type="button" onClick={handlePedirCambioEmail} disabled={emailEnviando} className="rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 px-4 py-2 text-sm font-medium text-white">
                  {emailEnviando ? t("account.email_sending") : t("account.email_send_code")}
                </button>
              </div>
            </div>
          )}

          {emailPaso === "confirmar" && (
            <div className="mt-4 rounded-xl border border-indigo-700/40 bg-indigo-950/20 p-4 space-y-3">
              <p className="text-sm text-slate-200">
                {t("account.email_code_sent", { email: nuevoEmail })}
              </p>
              <input
                inputMode="numeric"
                autoComplete="one-time-code"
                name="codigo-email"
                maxLength={6}
                value={emailCodigo}
                onChange={(e) => setEmailCodigo(e.target.value.replace(/\D/g, "").slice(0, 6))}
                placeholder="000000"
                className="w-full rounded-lg bg-slate-800 border border-slate-700 px-3 py-2.5 text-center font-mono text-xl tracking-[0.4em] text-white outline-none focus:border-indigo-500"
              />
              <p className="text-xs text-slate-500">{t("account.email_code_expires")}</p>
              <div className="flex flex-wrap justify-between gap-2">
                <button type="button" onClick={() => { setEmailCodigo(""); setEmailPaso("pedir"); }} disabled={emailEnviando} className="text-xs text-indigo-400 hover:underline">
                  {t("account.email_resend")}
                </button>
                <div className="flex gap-2">
                  <button type="button" onClick={cerrarCambioEmail} disabled={emailEnviando} className="rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-300 hover:bg-slate-800">
                    {t("common.cancel")}
                  </button>
                  <button type="button" onClick={handleConfirmarCambioEmail} disabled={emailEnviando || emailCodigo.length !== 6} className="rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 px-4 py-2 text-sm font-medium text-white">
                    {emailEnviando ? t("account.email_confirming") : t("account.email_confirm")}
                  </button>
                </div>
              </div>
            </div>
          )}
          <p className="mt-2 text-xs text-slate-500">
            {t("account.login_hint", { code: "123456" })}
          </p>
        </Card>

        {/* Preferencias */}
        {!loading && (
          <Card>
            <h2 className="text-sm font-semibold text-slate-100 mb-4">{t("account.preferences_title")}</h2>

            <div className="space-y-5">
              <div>
                <label className="block text-sm text-slate-300 mb-1">{t("account.currency_label")}</label>
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  className="w-full rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500"
                >
                  {CURRENCIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                <p className="mt-1 text-xs text-slate-500">
                  {t("account.currency_hint")}
                </p>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-slate-700 bg-slate-800/40 px-4 py-3">
                <div>
                  <div className="text-sm font-medium text-slate-100">{t("account.reviews_label")}</div>
                  <div className="text-xs text-slate-400 mt-0.5">
                    {t("account.reviews_hint")}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setReviewsEnabled((v) => !v)}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                    reviewsEnabled ? "bg-indigo-600" : "bg-slate-600"
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                      reviewsEnabled ? "translate-x-6" : "translate-x-1"
                    }`}
                  />
                </button>
              </div>

              {/* Reproductor de Spotify */}
              <div className="rounded-xl border border-slate-700 bg-slate-800/40 px-4 py-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-medium text-slate-100">{t("account.spotify_label")}</div>
                    <div className="text-xs text-slate-400 mt-0.5">{t("account.spotify_hint")}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSpotifyEnabled((v) => !v)}
                    aria-pressed={spotifyEnabled}
                    aria-label={t("account.spotify_label")}
                    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                      spotifyEnabled ? "bg-indigo-600" : "bg-slate-600"
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                        spotifyEnabled ? "translate-x-6" : "translate-x-1"
                      }`}
                    />
                  </button>
                </div>

                {spotifyEnabled && (
                  <div className="mt-3">
                    <input
                      type="url"
                      name="link-spotify"
                      autoComplete="off"
                      data-1p-ignore
                      data-lpignore="true"
                      value={spotifyUrl}
                      onChange={(e) => setSpotifyUrl(e.target.value)}
                      placeholder="Ej: https://open.spotify.com/playlist/..."
                      className="w-full rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500"
                    />
                    {spotifyUrl.trim() && (
                      parseSpotify(spotifyUrl) ? (
                        <p className="mt-1.5 text-xs text-emerald-400">
                          ✓ {t("account.spotify_valid", { tipo: t(`account.spotify_tipo_${parseSpotify(spotifyUrl)!.tipo}`) })}
                        </p>
                      ) : (
                        <p className="mt-1.5 text-xs text-red-400">{t("account.spotify_invalid")}</p>
                      )
                    )}
                    <p className="mt-2 text-xs text-slate-500">{t("account.spotify_note")}</p>
                  </div>
                )}
              </div>

              {reviewsEnabled && (
                <div className="rounded-xl border border-slate-700 bg-slate-800/40 px-4 py-3">
                  <div className="text-sm font-medium text-slate-100">{t("account.google_place_label")}</div>
                  <div className="text-xs text-slate-400 mt-0.5 mb-3">{t("account.google_place_hint")}</div>

                  {googlePlace && !cambiandoGoogle ? (
                    <div className="flex items-center justify-between rounded-lg border border-emerald-700/50 bg-emerald-950/30 px-3 py-2.5">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-emerald-300 truncate">⭐ {googlePlace.nombre}</p>
                        <p className="text-xs text-slate-400 mt-0.5">
                          {googlePlace.placeId === googlePlaceGuardado ? t("account.google_place_linked") : t("account.google_place_pending")}
                        </p>
                      </div>
                      <div className="flex gap-3 shrink-0 ml-2">
                        <button type="button" onClick={() => setCambiandoGoogle(true)} className="text-xs text-indigo-400 hover:underline">
                          {t("account.google_place_change")}
                        </button>
                        <button type="button" onClick={() => setGooglePlace(null)} className="text-xs text-red-400 hover:underline">
                          {t("account.google_place_unlink")}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <BuscadorGoogle
                      buscar={buscarGoogleLugarDueno}
                      sinLinkPegado
                      label=""
                      onChange={() => {}}
                      onSeleccionar={(l) => { if (l) { setGooglePlace({ placeId: l.placeId, nombre: l.nombre }); setCambiandoGoogle(false); } }}
                      dark
                      inputCls="w-full rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500"
                      labelCls="hidden"
                      hintCls="mt-1.5 text-xs text-slate-500"
                    />
                  )}

                  {!googlePlace && googlePlaceGuardado && (
                    <p className="mt-2 text-xs text-amber-400/90">{t("account.google_place_pending")}</p>
                  )}
                  {!googlePlace && (
                    <p className="mt-2 text-xs text-amber-400/90">{t("account.google_place_missing")}</p>
                  )}
                </div>
              )}
            </div>

            <div className="mt-5 flex justify-end">
              <button
                onClick={onSaveAccount}
                disabled={saving}
                className="rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 px-6 py-2 text-sm font-medium text-white"
              >
                {saving ? t("common.saving") : t("account.save_preferences")}
              </button>
            </div>
          </Card>
        )}

        {/* Cambiar contraseña */}
        <Card>
          <h2 className="text-sm font-semibold text-slate-100 mb-1">{t("account.password_title")}</h2>
          {user?.hasPassword === false ? (
            <div className="flex items-center gap-2.5 rounded-xl border border-slate-700 bg-slate-800/60 px-4 py-3 text-sm text-slate-400">
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"/>
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
              </svg>
              {t("account.google_account")}
            </div>
          ) : (
          <>
          <p className="text-xs text-slate-400 mb-4">
            {t("account.password_hint")}
          </p>

          <div className="space-y-3">
            {(
              [
                { label: t("account.current_password"), value: currentPassword, setter: setCurrentPassword, show: showCurrent, toggle: () => setShowCurrent((v) => !v), placeholder: "••••••••" },
                { label: t("account.new_password"), value: newPassword, setter: setNewPassword, show: showNew, toggle: () => setShowNew((v) => !v), placeholder: t("reset.min_6") },
                { label: t("account.confirm_new_password"), value: confirmPassword, setter: setConfirmPassword, show: showConfirm, toggle: () => setShowConfirm((v) => !v), placeholder: t("account.repeat_password") },
              ]
            ).map(({ label, value, setter, show, toggle, placeholder }) => (
              <div key={label}>
                <label className="block text-sm text-slate-300 mb-1">{label}</label>
                <div className="relative">
                  <input
                    type={show ? "text" : "password"}
                    value={value}
                    onChange={(e) => setter(e.target.value)}
                    placeholder={placeholder}
                    className="w-full rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 pr-10 text-sm text-white outline-none focus:border-indigo-500"
                  />
                  <button
                    type="button"
                    onClick={toggle}
                    className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 hover:text-slate-200"
                    tabIndex={-1}
                  >
                    {show ? (
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
                      </svg>
                    ) : (
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                      </svg>
                    )}
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-4 flex justify-end">
            <button
              onClick={handleChangePassword}
              disabled={savingPassword}
              className="rounded-lg bg-slate-700 hover:bg-slate-600 disabled:opacity-60 px-5 py-2 text-sm font-medium text-white border border-slate-600"
            >
              {savingPassword ? t("common.saving") : t("account.change_password_btn")}
            </button>
          </div>
        </>
        )}
      </Card>
      </main>
    </PageShell>
  );
}
