"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { PageShell } from "@/components/layout/PageShell";
import { PageHeader } from "@/components/layout/PageHeader";
import { Card } from "@/components/ui/Card";

import { ensureBusinessCtx, getMyBusiness, updateMyBusiness, changePassword } from "@/lib/api";
import { notify } from "@/lib/notify";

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

type StoredUser = { name: string; email: string; role?: string };

export default function AccountSettingsPage() {
  const router = useRouter();

  const [hydrated, setHydrated] = useState(false);
  const [user, setUser] = useState<StoredUser | null>(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Account-level settings (stored in menuConfig)
  const [currency, setCurrency] = useState<string>("PESOS ARGENTINOS ($)");
  const [reviewsEnabled, setReviewsEnabled] = useState(true);
  // Keep track of other menuConfig fields so we don't overwrite them
  const [menuConfigRest, setMenuConfigRest] = useState<Record<string, any>>({});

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
      setUser({ name: u.name, email: u.email, role: u.role });
    } catch {
      router.replace("/login");
    }
  }, [hydrated, router]);

  useEffect(() => {
    if (!user) return;
    (async () => {
      try {
        setLoading(true);
        await ensureBusinessCtx();
        const b = await getMyBusiness();
        const mc = (b as any).menuConfig ?? {};
        setCurrency(mc.currency || "PESOS ARGENTINOS ($)");
        setReviewsEnabled(mc.reviewsEnabled !== false);
        // Store the rest of menuConfig so we preserve it on save
        const { currency: _c, reviewsEnabled: _r, ...rest } = mc;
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
    sessionStorage.removeItem("nuvio_payment_alert_shown");
    router.replace("/login");
  };

  async function onSaveAccount() {
    try {
      setSaving(true);
      await updateMyBusiness({
        menuConfig: { ...menuConfigRest, currency, reviewsEnabled },
      } as any);
      notify.success("Guardado ✅");
    } catch (e: any) {
      notify.error(e?.message || "Error guardando");
    } finally {
      setSaving(false);
    }
  }

  async function handleChangePassword() {
    if (!currentPassword || !newPassword || !confirmPassword) {
      notify.error("Completá todos los campos");
      return;
    }
    if (newPassword !== confirmPassword) {
      notify.error("Las contraseñas nuevas no coinciden");
      return;
    }
    if (newPassword.length < 6) {
      notify.error("La nueva contraseña debe tener al menos 6 caracteres");
      return;
    }
    setSavingPassword(true);
    try {
      const res = await changePassword(currentPassword, newPassword, confirmPassword);
      notify.success(res.message);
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
        title="Configuración de Cuenta"
        subtitle="Datos de tu cuenta, preferencias y seguridad"
        user={user}
        onLogout={handleLogout}
      />

      <main className="space-y-6">
        <div className="flex items-center justify-between gap-3">
          <Link href="/dashboard" className="inline-flex items-center gap-2 rounded-xl border border-slate-700/60 bg-slate-900/60 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800 hover:border-slate-500 hover:text-slate-100 transition-all">
            🏠 Volver al Dashboard
          </Link>
          <Link href="/dashboard/settings/menu" className="inline-flex items-center gap-2 rounded-xl border border-slate-700/60 bg-slate-900/60 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800 hover:border-slate-500 hover:text-slate-100 transition-all">
            🎨 Ir a Configurar el Menú
          </Link>
        </div>

        {/* Info de la cuenta */}
        <Card>
          <h2 className="text-sm font-semibold text-slate-100 mb-4">Información de la Cuenta</h2>
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Nombre</label>
              <div className="rounded-lg bg-slate-800/50 border border-slate-700 px-3 py-2 text-sm text-slate-200">
                {user.name}
              </div>
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Email</label>
              <div className="rounded-lg bg-slate-800/50 border border-slate-700 px-3 py-2 text-sm text-slate-200">
                {user.email}
              </div>
            </div>
          </div>
          <p className="mt-2 text-xs text-slate-500">
            Usás tu email para iniciar sesión. La clave por defecto es <span className="font-mono">123456</span> si nunca la cambiaste.
          </p>
        </Card>

        {/* Preferencias */}
        {!loading && (
          <Card>
            <h2 className="text-sm font-semibold text-slate-100 mb-4">Preferencias</h2>

            <div className="space-y-5">
              <div>
                <label className="block text-sm text-slate-300 mb-1">Moneda de referencia</label>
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
                  Símbolo que aparece en los precios del menú público.
                </p>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-slate-700 bg-slate-800/40 px-4 py-3">
                <div>
                  <div className="text-sm font-medium text-slate-100">Reseñas en el menú</div>
                  <div className="text-xs text-slate-400 mt-0.5">
                    Permitir que los clientes dejen reseñas en tu menú público.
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
            </div>

            <div className="mt-5 flex justify-end">
              <button
                onClick={onSaveAccount}
                disabled={saving}
                className="rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 px-6 py-2 text-sm font-medium text-white"
              >
                {saving ? "Guardando..." : "Guardar preferencias"}
              </button>
            </div>
          </Card>
        )}

        {/* Cambiar contraseña */}
        <Card>
          <h2 className="text-sm font-semibold text-slate-100 mb-1">Cambiar contraseña</h2>
          <p className="text-xs text-slate-400 mb-4">
            Ingresá tu contraseña actual y luego la nueva dos veces para confirmar.
          </p>

          <div className="space-y-3">
            {(
              [
                { label: "Contraseña actual", value: currentPassword, setter: setCurrentPassword, show: showCurrent, toggle: () => setShowCurrent((v) => !v), placeholder: "••••••••" },
                { label: "Nueva contraseña", value: newPassword, setter: setNewPassword, show: showNew, toggle: () => setShowNew((v) => !v), placeholder: "Mínimo 6 caracteres" },
                { label: "Confirmar nueva contraseña", value: confirmPassword, setter: setConfirmPassword, show: showConfirm, toggle: () => setShowConfirm((v) => !v), placeholder: "Repetí la nueva contraseña" },
              ] as const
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
              {savingPassword ? "Guardando..." : "Cambiar contraseña"}
            </button>
          </div>
        </Card>
      </main>
    </PageShell>
  );
}
