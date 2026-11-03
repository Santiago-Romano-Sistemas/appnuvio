// app/dashboard/page.tsx
"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useTheme } from "@/context/ThemeContext";
import { useTranslation } from "@/context/LanguageContext";

import { PageShell } from "@/components/layout/PageShell";
import { PageHeader } from "@/components/layout/PageHeader";
import { Card } from "@/components/ui/Card";

import {
  getMyBusiness,
  getMenuBySlug,
  getMyShareInfo,
  updateMyBusiness,
  getSubscription,
  getAnalyticsSummary,
  type ShareInfo,
  type AnalyticsSummaryData,
} from "@/lib/api";
import {
  ALL_BUSINESS_TYPES,
  BUSINESS_TYPE_LABELS,
  BUSINESS_TYPE_EMOJI,
  type BusinessType,
} from "@/lib/businessType";

import { publicMenuUrl } from "@/lib/share";
import { notify } from "@/lib/notify";

import { ShareMenuCard } from "@/components/share/ShareMenuCard";
import { QrMenuCard } from "@/components/share/QrMenuCard";
import { CartelStatusCard } from "@/components/share/CartelStatusCard";

const ADMIN_ACTION_DEFS = [
  { key: "dashboard.action_products",      icon: "📦", href: "/dashboard/products" },
  { key: "dashboard.action_categories",    icon: "🏷️", href: "/dashboard/categories" },
  { key: "dashboard.action_bulk",          icon: "📝", href: "/dashboard/products/bulk" },
  { key: "dashboard.action_analytics",     icon: "📊", href: "/dashboard/analytics" },
  { key: "dashboard.action_qr",            icon: "📱", href: "/dashboard/qr" },
  { key: "dashboard.action_menu_settings", icon: "🎨", href: "/dashboard/settings/menu" },
  { key: "dashboard.action_account",       icon: "⚙️", href: "/dashboard/settings" },
  { key: "dashboard.action_subscription",  icon: "💳", href: "/dashboard/subscription" },
] as const;

interface StoredUser {
  id: number;
  name: string;
  email: string;
  role: string;
  status?: string;
}

type Business = {
  id: number;
  name: string;
  slug: string;
  address: string | null;
  whatsapp?: string | null;
  isActive?: boolean;
  businessType?: BusinessType;
  menuConfig?: Record<string, any>;
  logo?: string | null;
};

function ShareAndQrSection({
  business,
  share,
}: {
  business: Business | null;
  share: ShareInfo | null;
}) {
  if (!business?.slug) return null;

  const message = share?.message;
  const whatsapp = share?.whatsapp ?? business.whatsapp ?? null;
  // Misma preferencia que se elige en /dashboard/qr — así el logo del centro
  // del QR no queda distinto según desde qué pantalla lo mires o descargues.
  const qrLogoChoice: "client" | "nuvio" = business.menuConfig?.qrLogo === "nuvio" ? "nuvio" : "client";

  return (
    <>
      <ShareMenuCard
        businessName={business.name}
        slug={business.slug}
        whatsapp={whatsapp}
        message={message}
      />
      <QrMenuCard
        businessName={business.name}
        slug={business.slug}
        clientLogo={business.logo ?? ""}
        logoChoice={qrLogoChoice}
      />
    </>
  );
}

export default function DashboardPage() {
  const router = useRouter();
  const { theme } = useTheme();
  const { t } = useTranslation();
  const isLight = theme === "light";

  const [hydrated, setHydrated] = useState(false);
  const [showPaymentAlert, setShowPaymentAlert] = useState(false);
  const [paymentDaysLeft, setPaymentDaysLeft] = useState(0);
  const [subscriptionPending, setSubscriptionPending] = useState(false);

  const [user, setUser] = useState<StoredUser | null>(null);
  const [business, setBusiness] = useState<Business | null>(null);
  const [menu, setMenu] = useState<any>(null);
  const [share, setShare] = useState<ShareInfo | null>(null);
  const [analytics, setAnalytics] = useState<AnalyticsSummaryData | null>(null);

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // ✅ editor B.3
  const [editMode, setEditMode] = useState(false);
  const [editName, setEditName] = useState("");
  const [editSlug, setEditSlug] = useState("");
  const [editAddress, setEditAddress] = useState("");
  const [editWhatsapp, setEditWhatsapp] = useState("");
  const [editBusinessType, setEditBusinessType] = useState<BusinessType>("GASTRO");
  const publicUrl = useMemo(() => {
    return business?.slug ? publicMenuUrl(business.slug) : null;
  }, [business?.slug]);

  useEffect(() => {
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;

    const raw = window.localStorage.getItem("nuvio_user");
    if (!raw) {
      router.replace("/login");
      return;
    }

    try {
      const u = JSON.parse(raw) as StoredUser;
      setUser(u);
      // Chequear alerta de pago (solo una vez por sesión)
      if ((u as any).paymentAlertEnabled && (u as any).paymentDueDate) {
        const days = Math.ceil((new Date((u as any).paymentDueDate).getTime() - Date.now()) / 86400000);
        if (days > 0) {
          setPaymentDaysLeft(days);
          if (!sessionStorage.getItem("nuvio_payment_alert_shown")) {
            setShowPaymentAlert(true);
            sessionStorage.setItem("nuvio_payment_alert_shown", "1");
          }
        }
      }
    } catch (e) {
      console.error("Error leyendo nuvio_user:", e);
      router.replace("/login");
    }
  }, [hydrated, router]);

  async function loadAll() {
    try {
      setLoading(true);
      setError(null);

      const b = await getMyBusiness();
      setBusiness(b);

      // cache
      window.localStorage.setItem("nuvio_business_slug", b.slug);
      window.localStorage.setItem("nuvio_business_id", String(b.id));
      window.localStorage.setItem("nuvio_business_name", b.name);

      const m = await getMenuBySlug(b.slug);
      setMenu(m);

      try {
        const s = await getMyShareInfo();
        setShare(s);
      } catch (e) {
        console.warn("No se pudo cargar share info:", e);
        setShare(null);
      }

      try {
        const sub = await getSubscription();
        setSubscriptionPending(sub.status === "PENDING");
      } catch {
        // silencioso — no bloqueamos el dashboard si falla
      }

      try {
        setAnalytics(await getAnalyticsSummary(b.id));
      } catch (e) {
        // Mismo criterio que share info: el contador es informativo, si falla
        // el dashboard tiene que seguir cargando igual.
        console.warn("No se pudieron cargar los escaneos del QR:", e);
        setAnalytics(null);
      }

      // ✅ inicializar editor
      setEditName(b.name ?? "");
      setEditSlug(b.slug ?? "");
      setEditAddress(b.address ?? "");
      setEditWhatsapp(b.whatsapp ?? "");
      setEditBusinessType((b.businessType as BusinessType) ?? "GASTRO");
    } catch (e) {
      console.error(e);
      setError("No se pudo cargar el negocio o el menú.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!hydrated) return;
    if (!user) return;

    // si es superadmin, mandalo al panel admin
    if (user.role === "SUPERADMIN") {
      router.replace("/admin");
      return;
    }

    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, user, router]);

  const handleLogout = () => {
    sessionStorage.removeItem("nuvio_payment_alert_shown");
    window.localStorage.removeItem("nuvio_user");
    window.localStorage.removeItem("nuvio_token");
    window.localStorage.removeItem("nuvio_business_slug");
    window.localStorage.removeItem("nuvio_business_id");
    window.localStorage.removeItem("nuvio_business_name");
    window.localStorage.removeItem("nuvio_business_logo");
    window.localStorage.removeItem("nuvio_ai_chat");
    router.replace("/login");
  };

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      notify.success(t("common.copied"));
    } catch {
      notify.error(t("common.copy_failed"));
    }
  }

  async function onSaveBusiness() {
    if (!business) return;

    const name = editName.trim();
    const slug = editSlug.trim();

    if (!name) return notify.error(t("menu_settings.name_empty_error"));
    if (!slug) return notify.error(t("menu_settings.slug_empty_error"));

    try {
      setSaving(true);
      setError(null);

      const payload: any = {
        name,
        slug,
        businessType: editBusinessType,
        address: editAddress.trim() ? editAddress.trim() : null,
        whatsapp: editWhatsapp.trim() ? editWhatsapp.trim() : null,
      };

      await updateMyBusiness(payload);

      notify.success(t("dashboard.business_updated"));
      setEditMode(false);
      await loadAll();
    } catch (e: any) {
      console.error(e);
      const msg = e?.message || "No se pudo guardar.";
      setError(msg);
      notify.error(msg);
    } finally {
      setSaving(false);
    }
  }

  if (!hydrated) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950 text-slate-100">
        <p className="text-sm text-slate-300">{t("dashboard.loading")}</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950 text-slate-100">
        <div className="space-y-3 text-center">
          <p className="text-sm text-slate-300">{t("dashboard.redirecting")}</p>
          <Link href="/login" className="text-indigo-400 underline hover:text-indigo-300">
            {t("dashboard.go_login")}
          </Link>
        </div>
      </div>
    );
  }

  const activeBadge =
    (business?.isActive ?? true)
      ? "border-emerald-800 bg-emerald-950/40 text-emerald-200"
      : "border-red-800 bg-red-950/40 text-red-200";

  return (
    <PageShell>
      <PageHeader
        title={t("dashboard.title")}
        subtitle={t("dashboard.subtitle")}
        user={{ name: user.name, email: user.email }}
        onLogout={handleLogout}
      />

      <main className="space-y-6">
        {loading && (
          <Card>
            <p className="text-sm text-slate-300">{t("common.loading")}</p>
          </Card>
        )}

        {error && (
          <Card>
            <p className="text-sm text-red-400">{error}</p>
          </Card>
        )}

        {/* ── Banner suscripción pendiente ── */}
        {subscriptionPending && (
          <Link
            href="/dashboard/subscription"
            className="flex items-center gap-4 rounded-2xl border border-amber-500/40 bg-amber-950/30 px-5 py-4 hover:bg-amber-950/50 transition-all group"
          >
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-500/30 flex items-center justify-center text-xl shrink-0">
              ⏳
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-amber-300">{t("dashboard.pending_activation_title")}</p>
              <p className="text-xs text-amber-400/70 mt-0.5">
                {t("dashboard.pending_activation_msg")}
              </p>
            </div>
            <svg className="w-4 h-4 text-amber-400 shrink-0 group-hover:translate-x-1 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
            </svg>
          </Link>
        )}

        {/* ── Panel de administración — PRIMERO y más prominente ── */}
        <div>
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">
            {t("dashboard.admin_panel")}
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {ADMIN_ACTION_DEFS.map(({ key, icon, href }) => (
              <Link
                key={href}
                href={href as string}
                className={`group flex flex-col items-center justify-center gap-3 rounded-2xl border px-3 py-7 transition-all text-center ${
                  isLight
                    ? "border-slate-200 bg-white hover:border-indigo-400 hover:bg-indigo-50 shadow-sm hover:shadow-md hover:shadow-indigo-100"
                    : "border-slate-800 bg-slate-900/70 hover:border-indigo-500/60 hover:bg-slate-800"
                }`}
              >
                <span className="text-4xl leading-none">{icon}</span>
                <span className={`text-xs font-semibold uppercase tracking-wide leading-tight transition-colors ${
                  isLight
                    ? "text-slate-500 group-hover:text-indigo-700"
                    : "text-slate-400 group-hover:text-white"
                }`}>
                  {t(key)}
                </span>
              </Link>
            ))}
          </div>
        </div>

        {/* ── Info del negocio ── */}
        <Card>
          <div className="flex flex-col gap-4">
            <div className="flex items-start justify-between gap-4 flex-wrap">

              {/* Izquierda: icono + info */}
              <div className="flex items-start gap-3 min-w-0">
                <div className="h-11 w-11 rounded-xl bg-slate-800 border border-slate-700/60 flex items-center justify-center text-xl shrink-0">
                  🏪
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-base font-bold text-white truncate">
                      {business?.name ?? t("dashboard.no_business")}
                    </h2>
                    <span className={`inline-flex items-center gap-1 text-xs px-2.5 py-0.5 rounded-full border font-medium ${activeBadge}`}>
                      <span className="inline-block h-1.5 w-1.5 rounded-full bg-current" />
                      {business?.isActive ?? true ? t("dashboard.status_active") : t("dashboard.status_inactive")}
                    </span>
                  </div>

                  <div className="mt-1.5 flex items-center gap-1.5 text-xs text-slate-400 flex-wrap">
                    <span className="text-slate-600">Slug:</span>
                    <span className="font-mono bg-slate-800 border border-slate-700/50 px-1.5 py-0.5 rounded-md text-slate-300">
                      {business?.slug ?? "-"}
                    </span>
                  </div>

                  {publicUrl && (
                    <div className="mt-1.5 flex items-center gap-1.5 text-xs">
                      <span className="text-slate-600">🔗</span>
                      <a
                        href={publicUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-indigo-400 hover:text-indigo-300 hover:underline truncate max-w-55"
                      >
                        {publicUrl}
                      </a>
                    </div>
                  )}
                </div>
              </div>

              {/* Derecha: acciones */}
              <div className="flex flex-wrap gap-2">
                {publicUrl && (
                  <>
                    <button
                      onClick={() => copy(publicUrl)}
                      className="rounded-xl bg-indigo-600 hover:bg-indigo-500 px-4 py-2 text-sm font-semibold text-white transition-colors inline-flex items-center gap-1.5"
                    >
                      {t("dashboard.copy_link")}
                    </button>
                    <a
                      href={publicUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded-xl border border-slate-700 bg-slate-900 hover:bg-slate-800 px-4 py-2 text-sm text-slate-300 transition-colors inline-flex items-center gap-1.5"
                    >
                      {t("dashboard.view_menu")}
                    </a>
                  </>
                )}

                <button
                  onClick={() => setEditMode((v) => !v)}
                  disabled={saving}
                  className="rounded-xl border border-slate-700 bg-slate-900 hover:bg-slate-800 px-4 py-2 text-sm text-slate-300 disabled:opacity-60 transition-colors inline-flex items-center gap-1.5"
                >
                  {editMode ? t("dashboard.close_edit") : t("dashboard.edit_business")}
                </button>

                <button
                  onClick={loadAll}
                  disabled={loading || saving}
                  className="rounded-xl border border-slate-700 bg-slate-900 hover:bg-slate-800 px-4 py-2 text-sm text-slate-500 hover:text-slate-300 disabled:opacity-60 transition-colors inline-flex items-center gap-1.5"
                >
                  {t("common.refresh")}
                </button>
              </div>
            </div>

            {editMode && (
              <div className="grid gap-3 md:grid-cols-12 pt-1 border-t border-slate-800">
                <div className="md:col-span-4">
                  <label className="block text-xs text-slate-400 mb-1">{t("dashboard.business_name_label")}</label>
                  <input
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="w-full rounded-xl bg-slate-800 border border-slate-700 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500"
                  />
                </div>

                <div className="md:col-span-4">
                  <label className="block text-xs text-slate-400 mb-1">{t("dashboard.slug_label")}</label>
                  <input
                    value={editSlug}
                    onChange={(e) => setEditSlug(e.target.value)}
                    className="w-full rounded-xl bg-slate-800 border border-slate-700 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500"
                  />
                </div>

                <div className="md:col-span-4">
                  <label className="block text-xs text-slate-400 mb-1">{t("dashboard.whatsapp_label")}</label>
                  <input
                    value={editWhatsapp}
                    onChange={(e) => setEditWhatsapp(e.target.value)}
                    placeholder={t("dashboard.whatsapp_placeholder")}
                    className="w-full rounded-xl bg-slate-800 border border-slate-700 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500"
                  />
                </div>

                <div className="md:col-span-8">
                  <label className="block text-xs text-slate-400 mb-1">{t("dashboard.address_label")}</label>
                  <input
                    value={editAddress}
                    onChange={(e) => setEditAddress(e.target.value)}
                    className="w-full rounded-xl bg-slate-800 border border-slate-700 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500"
                  />
                </div>

                <div className="md:col-span-12">
                  <label className="block text-xs text-slate-400 mb-1">{t("dashboard.business_type_label")}</label>
                  <select
                    value={editBusinessType}
                    onChange={(e) => setEditBusinessType(e.target.value as BusinessType)}
                    className="w-full rounded-xl bg-slate-800 border border-slate-700 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500"
                  >
                    {ALL_BUSINESS_TYPES.map((t) => (
                      <option key={t} value={t}>{BUSINESS_TYPE_EMOJI[t]} {BUSINESS_TYPE_LABELS[t]}</option>
                    ))}
                  </select>
                  <p className="mt-1 text-xs text-slate-500">{t("dashboard.business_type_hint")}</p>
                </div>

                <div className="md:col-span-4 flex items-end gap-2">
                  <div className="text-xs text-slate-500">
                    Estado:{" "}
                    <span className="font-mono text-slate-300">
                      {(business?.isActive ?? true) ? "ACTIVO" : "INACTIVO"}
                    </span>
                  </div>

                  <button
                    onClick={onSaveBusiness}
                    disabled={saving}
                    className="ml-auto rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 px-4 py-2 text-sm font-medium text-white"
                  >
                    {saving ? t("common.saving") : t("common.save")}
                  </button>
                </div>
              </div>
            )}
          </div>
        </Card>

        <ShareAndQrSection business={business} share={share} />

        <CartelStatusCard businessName={business?.name ?? ""} />

        {/* ── Escaneos del QR ── */}
        {analytics && (
          <Card>
            <div className="flex items-center gap-2.5 mb-4">
              <div className="h-9 w-9 rounded-xl bg-slate-800 border border-slate-700/60 flex items-center justify-center text-lg shrink-0">
                📱
              </div>
              <div className="min-w-0">
                <h2 className="text-base font-semibold text-slate-100">{t("dashboard.qr_scans_title")}</h2>
                <p className="text-sm text-slate-500">{t("dashboard.qr_scans_subtitle")}</p>
              </div>
              <Link
                href="/dashboard/analytics"
                className="ml-auto shrink-0 text-sm text-indigo-400 hover:text-indigo-300 hover:underline"
              >
                {t("dashboard.qr_scans_link")} →
              </Link>
            </div>

            {/* El numero grande cuenta TODA entrada al menu: el QR escaneado, el
                NFC apoyado y el link compartido. El cartel graba la misma URL
                en el QR y en el chip, asi que un escaneo y un tap son la misma
                cosa a nivel HTTP y no tiene sentido separarlos. */}
            <div className="grid grid-cols-3 gap-3">
              {[
                { valor: analytics.viewsToday, label: t("dashboard.qr_scans_today") },
                { valor: analytics.viewsLast7Days, label: t("dashboard.qr_scans_7d") },
                { valor: analytics.totalViews, label: t("dashboard.qr_scans_total") },
              ].map((item) => (
                <div key={item.label} className="rounded-xl bg-slate-950/60 border border-slate-700/50 px-3 py-5 text-center">
                  <div className="text-4xl font-bold text-white mb-1">{item.valor.toLocaleString("es-AR")}</div>
                  <div className="text-sm text-slate-400">{item.label}</div>
                </div>
              ))}
            </div>

            {/* Un cero total no es un error: es un menu que todavia no circulo.
                Decirlo evita que parezca que el contador no anda. */}
            {analytics.totalViews === 0 ? (
              <p className="mt-3 text-sm text-slate-500">{t("dashboard.qr_scans_empty")}</p>
            ) : (
              analytics.qrScansTotal > 0 && (
                <p className="mt-3 text-sm text-slate-500">
                  {t("dashboard.qr_scans_breakdown", { qr: analytics.qrScansTotal.toLocaleString("es-AR") })}
                </p>
              )
            )}
          </Card>
        )}

        {/* ── Estado del menú ── */}
        <Card>
          <div className="flex items-center gap-2.5 mb-4">
            <div className="h-9 w-9 rounded-xl bg-slate-800 border border-slate-700/60 flex items-center justify-center text-lg shrink-0">
              📊
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-100">{t("dashboard.menu_status")}</h2>
              <p className="text-sm text-slate-500">{t("dashboard.menu_summary")}</p>
            </div>
          </div>
          {(() => {
            // Sumamos categorías sueltas + anidadas dentro de supercategorías
            // (el endpoint separa superCategories[].categories de las top-level).
            const totalCategories =
              (menu?.categories?.length ?? 0) +
              (Array.isArray(menu?.superCategories)
                ? menu.superCategories.reduce(
                    (acc: number, sc: any) => acc + (sc?.categories?.length ?? 0),
                    0,
                  )
                : 0);
            return (
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-slate-950/60 border border-slate-700/50 px-4 py-5 text-center">
                  <div className="text-4xl font-bold text-white mb-1">{totalCategories}</div>
                  <div className="text-sm text-slate-400">🏷️ {t("dashboard.stat_categories")}</div>
                </div>
                <div className="rounded-xl bg-slate-950/60 border border-slate-700/50 px-4 py-5 text-center">
                  <div className="text-4xl font-bold text-white mb-1">{menu?.ungroupedProducts?.length ?? 0}</div>
                  <div className="text-sm text-slate-400">📦 {t("dashboard.stat_no_category")}</div>
                </div>
              </div>
            );
          })()}
        </Card>
      </main>

      {/* ── Popup alerta de pago pendiente ── */}
      {showPaymentAlert && (
        <div className="anim-modal fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm px-4">
          <div className="relative w-full max-w-sm rounded-2xl overflow-hidden shadow-2xl">
            {/* Header rojo */}
            <div className="bg-red-600 px-6 pt-6 pb-4 text-center">
              <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-white/20 mb-3">
                <span className="text-2xl">⚠️</span>
              </div>
              <h2 className="text-white text-lg font-bold uppercase tracking-wide">
                {t("dashboard.payment_pending_title")}
              </h2>
            </div>

            {/* Cuerpo blanco */}
            <div className="bg-white px-6 py-5 text-center">
              <p className="text-slate-700 text-sm leading-relaxed">
                {t("dashboard.payment_pending_msg", { days: `${paymentDaysLeft} día${paymentDaysLeft !== 1 ? "s" : ""}` })}
              </p>
            </div>

            {/* Footer */}
            <div className="bg-white px-6 pb-6 flex justify-center">
              <button
                onClick={() => setShowPaymentAlert(false)}
                className="rounded-xl border border-slate-200 bg-slate-100 hover:bg-slate-200 px-6 py-2.5 text-sm font-semibold text-slate-700 transition-colors"
              >
                {t("dashboard.understood")}
              </button>
            </div>
          </div>
        </div>
      )}
    </PageShell>
  );
}
