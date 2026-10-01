"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

import { PageShell } from "@/components/layout/PageShell";
import { PageHeader } from "@/components/layout/PageHeader";
import { Card } from "@/components/ui/Card";
import { notify } from "@/lib/notify";
import { useTranslation } from "@/context/LanguageContext";

import {
  getSubscription,
  cancelSubscription,
  createSubscription,
  listProducts,
  getFiscalInfo,
  updateFiscalInfo,
  type SubscriptionInfo,
  type PlanType,
  type FiscalInfo,
  type FiscalDocType,
  type FiscalCondition,
} from "@/lib/api";

/* ─── Constantes de planes ─────────────────────────────────── */

const PLAN_LIMITS: Record<string, number> = {
  BASICO: 100,
  PROFESIONAL: 300,
  PREMIUM: 1000,
};

const PLANS = [
  {
    key: "BASICO" as PlanType,
    name: "Básico",
    icon: "⚡",
    color: "slate",
    ring: "ring-slate-500/30 border-slate-600",
    badge: "bg-slate-700 text-slate-200",
    highlight: false,
    features: [
      "Menú digital publicado",
      "Link web + código QR",
      "Reseñas de Google",
      "Hasta 100 productos",
    ],
    missingFrom: ["Imágenes por producto", "Editor masivo", "Asistente IA", "Panel de estadísticas", "Soporte prioritario"],
  },
  {
    key: "PROFESIONAL" as PlanType,
    name: "Profesional",
    icon: "🚀",
    color: "indigo",
    ring: "ring-indigo-500/40 border-indigo-500",
    badge: "bg-indigo-600 text-white",
    highlight: true,
    features: [
      "Todo lo del Básico",
      "Hasta 300 productos",
      "Imágenes por producto",
      "Editor masivo de precios",
    ],
    missingFrom: ["Asistente IA", "Mozo Virtual con IA", "Panel de estadísticas", "Soporte prioritario"],
  },
  {
    key: "PREMIUM" as PlanType,
    name: "Premium",
    icon: "👑",
    color: "amber",
    ring: "ring-amber-500/30 border-amber-500/70",
    badge: "bg-amber-500 text-slate-900",
    highlight: false,
    features: [
      "Todo lo del Profesional",
      "Hasta 1.000 productos",
      "Asistente IA integrado",
      "Mozo Virtual con IA",
      "Panel de estadísticas",
      "Chip NFC incluido",
      "Soporte prioritario",
      "Acceso anticipado a nuevas funciones",
    ],
    missingFrom: [],
  },
];

/* ─── Status helpers ────────────────────────────────────────── */

function getStatusMap(t: (key: string) => string): Record<string, { label: string; color: string; dot: string }> {
  return {
    ACTIVE:    { label: t("subscription.status_active"),    color: "text-emerald-400 bg-emerald-950/50 border-emerald-800",  dot: "bg-emerald-400" },
    PENDING:   { label: t("subscription.status_pending"),   color: "text-amber-400 bg-amber-950/50 border-amber-800",  dot: "bg-amber-400" },
    PAUSED:    { label: t("subscription.status_paused"),    color: "text-slate-300 bg-slate-800/60 border-slate-600",  dot: "bg-slate-400" },
    CANCELLED: { label: t("subscription.status_cancelled"), color: "text-red-400 bg-red-950/50 border-red-800",  dot: "bg-red-400" },
  };
}

function formatDate(iso: string | null) {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("es-AR", { day: "numeric", month: "long", year: "numeric" });
}

function formatMoney(n: number) {
  return `$${n.toLocaleString("es-AR")}`;
}

/* ─── Barra de uso ─────────────────────────────────────────── */

function UsageBar({ used, limit, plan, t }: { used: number; limit: number; plan: string; t: (key: string) => string }) {
  const pct = Math.min(100, Math.round((used / limit) * 100));
  const isWarning = pct >= 80;
  const isCritical = pct >= 95;
  const barColor = isCritical
    ? "bg-red-500"
    : isWarning
    ? "bg-amber-400"
    : "bg-indigo-500";

  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <span className="text-sm font-medium text-slate-200">{t("subscription.products_published")}</span>
        <span className={`text-sm font-semibold tabular-nums ${isCritical ? "text-red-400" : isWarning ? "text-amber-400" : "text-slate-300"}`}>
          {used} / {limit}
        </span>
      </div>
      <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-700 ${barColor}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      {isWarning && (
        <p className={`mt-1.5 text-xs ${isCritical ? "text-red-400" : "text-amber-400"}`}>
          {isCritical
            ? t("subscription.limit_warning")
            : t("subscription.capacity_pct").replace("{pct}", String(pct))}
        </p>
      )}
    </div>
  );
}

/* ─── Modal de cancelación ──────────────────────────────────── */

function CancelModal({
  onConfirm,
  onClose,
  loading,
  t,
}: {
  onConfirm: () => void;
  onClose: () => void;
  loading: boolean;
  t: (key: string) => string;
}) {
  const [typed, setTyped] = useState("");
  const CONFIRM_WORD = "CANCELAR";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm px-4">
      <div className="w-full max-w-md rounded-2xl bg-slate-900 border border-red-800/60 shadow-2xl overflow-hidden">
        <div className="bg-red-950/60 px-6 pt-6 pb-4 border-b border-red-800/40">
          <div className="flex items-center gap-3 mb-1">
            <div className="w-10 h-10 rounded-xl bg-red-500/20 border border-red-500/40 flex items-center justify-center text-xl">
              ⚠️
            </div>
            <h2 className="text-base font-bold text-red-300">{t("subscription.cancel_title")}</h2>
          </div>
          <p className="text-xs text-red-400/80">{t("subscription.cancel_warning")}</p>
        </div>

        <div className="px-6 py-5 space-y-4">
          <p className="text-sm text-slate-300 leading-relaxed">
            {t("subscription.cancel_msg")}
          </p>

          <div className="rounded-xl bg-slate-800/60 border border-slate-700/60 px-4 py-3 space-y-1">
            <p className="text-xs text-slate-400">{t("subscription.cancel_loses")}</p>
            <ul className="text-xs text-slate-500 space-y-0.5 list-disc list-inside">
              <li>{t("subscription.cancel_lose_1")}</li>
              <li>{t("subscription.cancel_lose_2")}</li>
              <li>{t("subscription.cancel_lose_3")}</li>
            </ul>
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1.5">
              {t("subscription.cancel_confirm_label").replace("{word}", CONFIRM_WORD).split(CONFIRM_WORD)[0]}
              <span className="font-mono font-bold text-red-400">{CONFIRM_WORD}</span>
              {t("subscription.cancel_confirm_label").replace("{word}", CONFIRM_WORD).split(CONFIRM_WORD)[1]}
            </label>
            <input
              type="text"
              value={typed}
              onChange={(e) => setTyped(e.target.value.toUpperCase())}
              placeholder={CONFIRM_WORD}
              className="w-full rounded-xl bg-slate-800 border border-slate-700 px-3 py-2.5 text-sm text-white font-mono outline-none focus:border-red-500 transition"
            />
          </div>
        </div>

        <div className="px-6 pb-6 flex gap-3">
          <button
            onClick={onClose}
            className="flex-1 rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 px-4 py-2.5 text-sm font-medium text-slate-300 transition"
          >
            {t("subscription.cancel_back")}
          </button>
          <button
            onClick={onConfirm}
            disabled={typed !== CONFIRM_WORD || loading}
            className="flex-1 rounded-xl bg-red-600 hover:bg-red-500 disabled:opacity-40 disabled:cursor-not-allowed px-4 py-2.5 text-sm font-semibold text-white transition"
          >
            {loading ? t("subscription.cancelling") : t("subscription.cancel_submit")}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ─── Datos fiscales (para facturación electrónica) ─────────── */

function FiscalInfoCard() {
  const { t } = useTranslation();
  const [data, setData] = useState<FiscalInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(false);

  const [form, setForm] = useState({
    fiscalDocType: "CUIT" as FiscalDocType,
    fiscalDocNumber: "",
    fiscalName: "",
    fiscalCondition: "MONOTRIBUTO" as FiscalCondition,
    fiscalAddress: "",
  });

  useEffect(() => {
    (async () => {
      try {
        const d = await getFiscalInfo();
        setData(d);
        if (d.fiscalDocNumber) {
          setForm({
            fiscalDocType: (d.fiscalDocType ?? "CUIT") as FiscalDocType,
            fiscalDocNumber: d.fiscalDocNumber ?? "",
            fiscalName: d.fiscalName ?? "",
            fiscalCondition: (d.fiscalCondition ?? "MONOTRIBUTO") as FiscalCondition,
            fiscalAddress: d.fiscalAddress ?? "",
          });
        }
      } catch (e: any) {
        notify.error(e?.message || "Error cargando datos fiscales");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  async function handleSave() {
    if (!form.fiscalDocNumber.trim()) {
      notify.error("Ingresá el número de documento");
      return;
    }
    if (!form.fiscalName.trim()) {
      notify.error("Ingresá el nombre o razón social");
      return;
    }
    setSaving(true);
    try {
      const updated = await updateFiscalInfo({
        fiscalDocType: form.fiscalDocType,
        fiscalDocNumber: form.fiscalDocNumber.replace(/\D/g, ""),
        fiscalName: form.fiscalName.trim(),
        fiscalCondition: form.fiscalCondition,
        fiscalAddress: form.fiscalAddress.trim() || null,
      });
      setData(updated);
      setEditing(false);
      notify.success("Datos fiscales guardados");
    } catch (e: any) {
      notify.error(e?.message || "Error guardando datos fiscales");
    } finally {
      setSaving(false);
    }
  }

  const CONDITION_LABEL: Record<FiscalCondition, string> = {
    CF: "Consumidor Final",
    MONOTRIBUTO: "Monotributo",
    RI: "Responsable Inscripto",
    EXENTO: "Exento",
  };

  const hasData = !!data?.fiscalDocNumber;

  return (
    <Card>
      <div className="flex items-start justify-between gap-3 mb-5">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-slate-800 border border-slate-700/60 flex items-center justify-center text-base">📄</div>
          <div>
            <h3 className="text-sm font-semibold text-slate-100">{t("subscription.billing_title")}</h3>
            <p className="text-xs text-slate-500">Para emitir tu Factura C electrónica AFIP</p>
          </div>
        </div>
        {hasData && !editing && (
          <button
            onClick={() => setEditing(true)}
            className="text-xs rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 px-3 py-1.5 text-slate-300 transition"
          >
            Editar
          </button>
        )}
      </div>

      {loading ? (
        <div className="space-y-3 animate-pulse">
          <div className="h-4 w-64 rounded bg-slate-800" />
          <div className="h-4 w-48 rounded bg-slate-800/60" />
        </div>
      ) : !editing && hasData ? (
        <div className="space-y-2.5">
          {[
            { label: "Condición IVA", value: CONDITION_LABEL[data!.fiscalCondition as FiscalCondition] ?? "—" },
            { label: data!.fiscalDocType, value: data!.fiscalDocNumber ?? "—" },
            { label: "Nombre / Razón social", value: data!.fiscalName ?? "—" },
            { label: "Domicilio fiscal", value: data!.fiscalAddress || "—" },
          ].map(({ label, value }) => (
            <div key={label} className="flex items-center justify-between py-2 border-b border-slate-800/60 last:border-0">
              <span className="text-sm text-slate-400">{label}</span>
              <span className="text-sm font-medium text-slate-100 text-right">{value}</span>
            </div>
          ))}
        </div>
      ) : !editing && !hasData ? (
        <div className="rounded-xl bg-slate-800/40 border border-slate-700/40 px-4 py-3 flex items-center justify-between gap-3 flex-wrap">
          <p className="text-xs text-slate-400 leading-relaxed max-w-md">
            Tomamos automáticamente los datos del pagador que registra Mercado Pago en el primer cobro (DNI o CUIT + nombre). Si preferís facturar con un CUIT distinto (ej: monotributo), cargalos vos.
          </p>
          <button
            onClick={() => setEditing(true)}
            className="text-xs rounded-lg border border-indigo-700/60 bg-indigo-950/30 hover:bg-indigo-900/40 px-3 py-1.5 text-indigo-300 transition whitespace-nowrap"
          >
            Cargar manualmente
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-400 mb-1.5">Condición frente al IVA</label>
              <select
                value={form.fiscalCondition}
                onChange={(e) => {
                  const cond = e.target.value as FiscalCondition;
                  setForm((f) => ({
                    ...f,
                    fiscalCondition: cond,
                    fiscalDocType: cond === "MONOTRIBUTO" || cond === "RI" ? "CUIT" : f.fiscalDocType,
                  }));
                }}
                className="w-full rounded-xl bg-slate-800 border border-slate-700 px-3 py-2.5 text-sm text-white outline-none focus:border-indigo-500 transition"
              >
                <option value="MONOTRIBUTO">Monotributo</option>
                <option value="RI">Responsable Inscripto</option>
                <option value="EXENTO">Exento</option>
                <option value="CF">Consumidor Final</option>
              </select>
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1.5">Tipo de documento</label>
              <select
                value={form.fiscalDocType}
                onChange={(e) => setForm((f) => ({ ...f, fiscalDocType: e.target.value as FiscalDocType }))}
                disabled={form.fiscalCondition === "MONOTRIBUTO" || form.fiscalCondition === "RI"}
                className="w-full rounded-xl bg-slate-800 border border-slate-700 px-3 py-2.5 text-sm text-white outline-none focus:border-indigo-500 transition disabled:opacity-60"
              >
                <option value="CUIT">CUIT</option>
                <option value="CUIL">CUIL</option>
                <option value="DNI">DNI</option>
                <option value="CF">Sin identificar</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1.5">Número</label>
            <input
              type="text"
              value={form.fiscalDocNumber}
              onChange={(e) => setForm((f) => ({ ...f, fiscalDocNumber: e.target.value.replace(/\D/g, "") }))}
              placeholder={form.fiscalDocType === "DNI" ? "12345678" : "20123456789"}
              className="w-full rounded-xl bg-slate-800 border border-slate-700 px-3 py-2.5 text-sm text-white font-mono outline-none focus:border-indigo-500 transition"
            />
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1.5">Nombre / Razón social</label>
            <input
              type="text"
              value={form.fiscalName}
              onChange={(e) => setForm((f) => ({ ...f, fiscalName: e.target.value }))}
              placeholder="Pérez Juan"
              className="w-full rounded-xl bg-slate-800 border border-slate-700 px-3 py-2.5 text-sm text-white outline-none focus:border-indigo-500 transition"
              maxLength={255}
            />
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1.5">Domicilio fiscal <span className="text-slate-600">(opcional)</span></label>
            <input
              type="text"
              value={form.fiscalAddress}
              onChange={(e) => setForm((f) => ({ ...f, fiscalAddress: e.target.value }))}
              placeholder="Av. Siempre Viva 123, CABA"
              className="w-full rounded-xl bg-slate-800 border border-slate-700 px-3 py-2.5 text-sm text-white outline-none focus:border-indigo-500 transition"
              maxLength={500}
            />
          </div>

          <div className="flex gap-2 pt-1">
            <button
              onClick={() => {
                setEditing(false);
                if (data && data.fiscalDocNumber) {
                  setForm({
                    fiscalDocType: (data.fiscalDocType ?? "CUIT") as FiscalDocType,
                    fiscalDocNumber: data.fiscalDocNumber ?? "",
                    fiscalName: data.fiscalName ?? "",
                    fiscalCondition: (data.fiscalCondition ?? "MONOTRIBUTO") as FiscalCondition,
                    fiscalAddress: data.fiscalAddress ?? "",
                  });
                }
              }}
              className="rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 px-4 py-2.5 text-sm font-medium text-slate-300 transition"
            >
              Cancelar
            </button>
            <button
              onClick={handleSave}
              disabled={saving}
              className="flex-1 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 px-4 py-2.5 text-sm font-semibold text-white transition"
            >
              {saving ? "Guardando…" : "Guardar datos fiscales"}
            </button>
          </div>
        </div>
      )}
    </Card>
  );
}

/* ─── Página principal ─────────────────────────────────────── */

type StoredUser = { name: string; email: string; role?: string };

export default function SubscriptionPage() {
  const router = useRouter();
  const { t } = useTranslation();

  const [hydrated, setHydrated] = useState(false);
  const [user, setUser] = useState<StoredUser | null>(null);

  const [sub, setSub] = useState<SubscriptionInfo | null>(null);
  const [productCount, setProductCount] = useState<number>(0);
  const [loading, setLoading] = useState(true);

  const [showCancelModal, setShowCancelModal] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  const [changeCycle, setChangeCycle] = useState<"monthly" | "annual">("monthly");
  const [changingPlan, setChangingPlan] = useState<string | null>(null);

  useEffect(() => setHydrated(true), []);

  useEffect(() => {
    if (!hydrated) return;
    const raw = localStorage.getItem("nuvio_user");
    const token = localStorage.getItem("nuvio_token");
    if (!raw || !token) { router.replace("/login"); return; }
    try {
      const u = JSON.parse(raw) as StoredUser;
      if (u?.role === "SUPERADMIN") { router.replace("/admin"); return; }
      setUser(u);
    } catch {
      router.replace("/login");
    }
  }, [hydrated, router]);

  useEffect(() => {
    if (!user) return;
    (async () => {
      try {
        setLoading(true);
        const [subData, productsRes] = await Promise.all([
          getSubscription(),
          listProducts(),
        ]);
        setSub(subData);
        setProductCount(Array.isArray(productsRes?.products) ? productsRes.products.length : 0);
        setChangeCycle((subData.cycle as "monthly" | "annual") ?? "monthly");
      } catch (e: any) {
        notify.error(e?.message || "Error cargando suscripción");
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
    router.replace("/login");
  };

  async function handleCancel() {
    setCancelling(true);
    try {
      const res = await cancelSubscription();
      notify.success(res.message);
      setShowCancelModal(false);
      const updated = await getSubscription();
      setSub(updated);
    } catch (e: any) {
      notify.error(e?.message || "Error cancelando suscripción");
    } finally {
      setCancelling(false);
    }
  }

  async function handleChangePlan(planKey: string) {
    setChangingPlan(planKey);
    try {
      const res = await createSubscription(planKey, changeCycle);
      // Sin cobro automático, el alta se cierra por WhatsApp.
      window.location.href = res.modo === "whatsapp" ? res.url : res.init_point!;
    } catch (e: any) {
      notify.error(e?.message || "Error iniciando cambio de plan");
      setChangingPlan(null);
    }
  }

  if (!hydrated) return (
    <div className="min-h-screen flex items-center justify-center bg-slate-950">
      <p className="text-sm text-slate-400">Cargando…</p>
    </div>
  );
  if (!user) return null;

  const STATUS_MAP = getStatusMap(t);

  const currentPlanKey = sub?.plan ?? "BASICO";
  const currentPlanDef = PLANS.find((p) => p.key === currentPlanKey) ?? PLANS[0];
  const statusInfo = STATUS_MAP[sub?.status ?? "PENDING"] ?? STATUS_MAP.PENDING;
  const productLimit = PLAN_LIMITS[currentPlanKey] ?? 100;

  const prices = sub?.prices ?? {
    BASICO:      { monthly: 25000, annual: 225000 },
    PROFESIONAL: { monthly: 35000, annual: 315000 },
    PREMIUM:     { monthly: 40000, annual: 360000 },
  };

  const currentPrice = prices[currentPlanKey as keyof typeof prices]?.[sub?.cycle ?? "monthly"] ?? 0;
  const isActive = sub?.status === "ACTIVE";
  const isCancelled = sub?.status === "CANCELLED";
  const isPending = !sub?.status || sub?.status === "PENDING";

  return (
    <PageShell>
      <PageHeader
        title={t("subscription.title")}
        subtitle="Gestioná tu plan, facturación y límites"
        user={user}
        onLogout={handleLogout}
      />

      <main className="space-y-6">

        {/* ── Nav de regreso ── */}
        <div className="flex items-center gap-3 flex-wrap">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-700/60 bg-slate-900/60 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800 hover:border-slate-500 hover:text-slate-100 transition-all"
          >
            {t("common.back_dashboard")}
          </Link>
          <Link
            href="/dashboard/invoices"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-700/60 bg-slate-900/60 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800 hover:border-slate-500 hover:text-slate-100 transition-all"
          >
            🧾 Mis facturas
          </Link>
        </div>

        {loading ? (
          <Card>
            <div className="space-y-3 animate-pulse">
              <div className="h-5 w-48 rounded-lg bg-slate-800" />
              <div className="h-4 w-72 rounded-lg bg-slate-800/60" />
              <div className="h-2 w-full rounded-full bg-slate-800/60 mt-4" />
            </div>
          </Card>
        ) : (
          <>
            {/* ═══════════════════════════════════════════
                BANNER: plan activo / estado actual
            ═══════════════════════════════════════════ */}
            <div className={`relative rounded-2xl border overflow-hidden ${
              isActive
                ? "border-indigo-500/40 bg-linear-to-br from-indigo-950/60 to-slate-900"
                : isCancelled
                ? "border-red-800/40 bg-linear-to-br from-red-950/40 to-slate-900"
                : "border-amber-800/40 bg-linear-to-br from-amber-950/40 to-slate-900"
            }`}>
              {/* Glow decorativo */}
              <div className={`absolute -top-10 -right-10 w-40 h-40 rounded-full blur-3xl opacity-20 pointer-events-none ${
                isActive ? "bg-indigo-500" : isCancelled ? "bg-red-500" : "bg-amber-500"
              }`} />

              <div className="relative px-6 py-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5">
                <div className="flex items-center gap-4">
                  {/* Icono del plan */}
                  <div className={`w-14 h-14 rounded-2xl border flex items-center justify-center text-2xl shrink-0 ${
                    currentPlanDef.key === "PROFESIONAL"
                      ? "bg-indigo-600/30 border-indigo-500/50"
                      : currentPlanDef.key === "PREMIUM"
                      ? "bg-amber-500/20 border-amber-500/40"
                      : "bg-slate-800/60 border-slate-600/60"
                  }`}>
                    {currentPlanDef.icon}
                  </div>

                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-xl font-bold text-white">Plan {currentPlanDef.name}</h2>
                      <span className={`inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full border font-medium ${statusInfo.color}`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${statusInfo.dot}`} />
                        {statusInfo.label}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center gap-3 flex-wrap">
                      <span className="text-2xl font-bold text-white tabular-nums">
                        {formatMoney(currentPrice)}
                      </span>
                      <span className="text-sm text-slate-400">
                        / {sub?.cycle === "annual" ? "año" : "mes"}
                        {sub?.cycle === "annual" && (
                          <span className="ml-1 text-xs text-emerald-400 font-semibold">(3 meses gratis)</span>
                        )}
                      </span>
                    </div>
                    {sub?.nextPaymentDate && isActive && (
                      <p className="mt-1 text-xs text-slate-500">
                        Próximo cobro: <span className="text-slate-300">{formatDate(sub.nextPaymentDate)}</span>
                      </p>
                    )}
                    {sub?.planExpiresAt && isCancelled && (
                      <p className="mt-1 text-xs text-red-400">
                        Acceso hasta: <span className="font-medium">{formatDate(sub.planExpiresAt)}</span>
                      </p>
                    )}
                  </div>
                </div>

                {/* Acciones rápidas */}
                <div className="flex flex-col gap-2 shrink-0 w-full sm:w-auto">
                  {isPending && (
                    <div className="rounded-xl bg-amber-950/60 border border-amber-800/60 px-4 py-3 text-center">
                      <p className="text-xs text-amber-300 font-medium">
                        Pago pendiente de confirmación por Mercado Pago
                      </p>
                      <p className="text-xs text-amber-400/70 mt-0.5">
                        Puede tardar unos minutos en activarse.
                      </p>
                    </div>
                  )}
                  {isCancelled && (
                    <button
                      onClick={() => handleChangePlan(currentPlanKey)}
                      disabled={changingPlan !== null}
                      className="rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 px-5 py-2.5 text-sm font-semibold text-white transition inline-flex items-center justify-center gap-2"
                    >
                      {changingPlan ? "Redirigiendo..." : "🔄 Reactivar suscripción"}
                    </button>
                  )}
                  {isActive && (
                    <button
                      onClick={() => setShowCancelModal(true)}
                      className="rounded-xl border border-red-900/60 bg-red-950/30 hover:bg-red-950/60 px-5 py-2.5 text-sm font-medium text-red-400 hover:text-red-300 transition"
                    >
                      Cancelar suscripción
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* ═══════════════════════════════════════════
                USO DE PRODUCTOS
            ═══════════════════════════════════════════ */}
            <Card>
              <div className="flex items-center gap-2.5 mb-5">
                <div className="w-9 h-9 rounded-xl bg-slate-800 border border-slate-700/60 flex items-center justify-center text-base">📦</div>
                <div>
                  <h3 className="text-sm font-semibold text-slate-100">Uso del plan</h3>
                  <p className="text-xs text-slate-500">Capacidad actual de tu plan</p>
                </div>
              </div>
              <UsageBar used={productCount} limit={productLimit} plan={currentPlanKey} t={t} />

              <div className="mt-4 grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-slate-800/40 border border-slate-700/40 px-4 py-3 text-center">
                  <div className="text-2xl font-bold text-white tabular-nums">{productCount}</div>
                  <div className="text-xs text-slate-400 mt-0.5">Productos activos</div>
                </div>
                <div className="rounded-xl bg-slate-800/40 border border-slate-700/40 px-4 py-3 text-center">
                  <div className="text-2xl font-bold text-slate-300 tabular-nums">{productLimit - productCount}</div>
                  <div className="text-xs text-slate-400 mt-0.5">Disponibles</div>
                </div>
              </div>
            </Card>

            {/* ═══════════════════════════════════════════
                PLANES — COMPARACIÓN / UPGRADE
            ═══════════════════════════════════════════ */}
            <Card>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                <div>
                  <h3 className="text-sm font-semibold text-slate-100">Planes disponibles</h3>
                  <p className="text-xs text-slate-500 mt-0.5">Actualizá o cambiá tu plan en cualquier momento</p>
                </div>

                {/* Toggle ciclo */}
                <div className="flex rounded-xl border border-slate-700 bg-slate-800/60 p-1 gap-1 self-start">
                  <button
                    onClick={() => setChangeCycle("monthly")}
                    className={`rounded-lg px-4 py-1.5 text-xs font-medium transition-all ${
                      changeCycle === "monthly"
                        ? "bg-indigo-600 text-white shadow"
                        : "text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    Mensual
                  </button>
                  <button
                    onClick={() => setChangeCycle("annual")}
                    className={`rounded-lg px-4 py-1.5 text-xs font-medium transition-all ${
                      changeCycle === "annual"
                        ? "bg-indigo-600 text-white shadow"
                        : "text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    Anual <span className="text-emerald-400 font-semibold">−25%</span>
                  </button>
                </div>
              </div>

              <div className="grid md:grid-cols-3 gap-4">
                {PLANS.map((plan) => {
                  const planPrice = prices[plan.key as keyof typeof prices]?.[changeCycle] ?? 0;
                  const monthlyEquiv = changeCycle === "annual" ? Math.round(planPrice / 12) : planPrice;
                  const isCurrent = plan.key === currentPlanKey;
                  const isUpgrade = PLANS.findIndex((p) => p.key === plan.key) > PLANS.findIndex((p) => p.key === currentPlanKey);
                  const isDowngrade = PLANS.findIndex((p) => p.key === plan.key) < PLANS.findIndex((p) => p.key === currentPlanKey);

                  return (
                    <div
                      key={plan.key}
                      className={`relative rounded-2xl border p-5 transition-all flex flex-col ${
                        isCurrent
                          ? `ring-2 ${plan.ring} bg-slate-900/80`
                          : "border-slate-700/60 bg-slate-900/40 hover:border-slate-600"
                      }`}
                    >
                      {isCurrent && (
                        <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                          <span className={`text-xs px-3 py-1 rounded-full font-semibold ${plan.badge}`}>
                            Plan actual
                          </span>
                        </div>
                      )}
                      {plan.highlight && !isCurrent && (
                        <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                          <span className="text-xs px-3 py-1 rounded-full font-semibold bg-indigo-600 text-white">
                            Recomendado
                          </span>
                        </div>
                      )}

                      <div className="flex items-center gap-2 mb-3">
                        <span className="text-xl">{plan.icon}</span>
                        <span className="font-semibold text-slate-100">{plan.name}</span>
                      </div>

                      <div className="mb-4">
                        <div className="text-2xl font-bold text-white tabular-nums">
                          {formatMoney(changeCycle === "annual" ? monthlyEquiv : planPrice)}
                          <span className="text-sm font-normal text-slate-400">/mes</span>
                        </div>
                        {changeCycle === "annual" && (
                          <div className="text-xs text-slate-500 mt-0.5">
                            {formatMoney(planPrice)}/año · <span className="text-emerald-400">3 meses gratis</span>
                          </div>
                        )}
                      </div>

                      <ul className="space-y-1.5 mb-5 flex-1">
                        {plan.features.map((f) => (
                          <li key={f} className="flex items-start gap-1.5 text-xs text-slate-300">
                            <span className="text-emerald-500 mt-0.5 shrink-0">✓</span>
                            {f}
                          </li>
                        ))}
                        {plan.missingFrom.map((f) => (
                          <li key={f} className="flex items-start gap-1.5 text-xs text-slate-600">
                            <span className="mt-0.5 shrink-0">✗</span>
                            {f}
                          </li>
                        ))}
                      </ul>

                      {isCurrent && isPending ? (
                        <button
                          onClick={() => handleChangePlan(plan.key)}
                          disabled={changingPlan !== null}
                          className="w-full rounded-xl px-4 py-2.5 text-xs font-semibold transition disabled:opacity-60 bg-amber-500 hover:bg-amber-400 text-white"
                        >
                          {changingPlan === plan.key ? "Redirigiendo..." : "Completar pago →"}
                        </button>
                      ) : isCurrent ? (
                        <div className="rounded-xl border border-slate-700 bg-slate-800/40 px-4 py-2.5 text-center text-xs font-medium text-slate-400">
                          Tu plan actual
                        </div>
                      ) : (
                        <button
                          onClick={() => handleChangePlan(plan.key)}
                          disabled={changingPlan !== null}
                          className={`w-full rounded-xl px-4 py-2.5 text-xs font-semibold transition disabled:opacity-60 ${
                            isUpgrade
                              ? "bg-indigo-600 hover:bg-indigo-500 text-white"
                              : "border border-slate-600 bg-slate-800 hover:bg-slate-700 text-slate-300"
                          }`}
                        >
                          {changingPlan === plan.key
                            ? "Redirigiendo..."
                            : isUpgrade
                            ? `Actualizar a ${plan.name} →`
                            : `Cambiar a ${plan.name}`}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              <p className="mt-4 text-xs text-slate-600 text-center">
                Los cambios de plan se procesan a través de Mercado Pago de forma segura.
              </p>
            </Card>

            {/* ═══════════════════════════════════════════
                DETALLE DE FACTURACIÓN
            ═══════════════════════════════════════════ */}
            <Card>
              <div className="flex items-center gap-2.5 mb-5">
                <div className="w-9 h-9 rounded-xl bg-slate-800 border border-slate-700/60 flex items-center justify-center text-base">🧾</div>
                <div>
                  <h3 className="text-sm font-semibold text-slate-100">Detalle de facturación</h3>
                  <p className="text-xs text-slate-500">Resumen de tu suscripción actual</p>
                </div>
              </div>

              <div className="space-y-3">
                {[
                  { label: "Plan",           value: currentPlanDef.name },
                  { label: "Ciclo",          value: sub?.cycle === "annual" ? "Anual" : "Mensual" },
                  { label: "Estado",         value: statusInfo.label, colored: statusInfo.color },
                  { label: "Monto",          value: formatMoney(currentPrice) + (sub?.cycle === "annual" ? "/año" : "/mes") },
                  { label: "Próximo cobro",  value: isActive && sub?.nextPaymentDate ? formatDate(sub.nextPaymentDate) : "—" },
                  { label: "Pago por setup", value: sub?.setupFeePaid ? "✅ Pagado" : "—" },
                  {
                    label: "Actualización semanal",
                    value: sub?.weeklyUpdates
                      ? `✅ Sólo los lunes · ${formatMoney(sub.weeklyUpdatesPrice ?? 20000)}/mes`
                      : "—",
                  },
                ].map(({ label, value, colored }) => (
                  <div key={label} className="flex items-center justify-between py-2.5 border-b border-slate-800/60 last:border-0">
                    <span className="text-sm text-slate-400">{label}</span>
                    <span className={`text-sm font-medium ${colored ? "text-emerald-400" : "text-slate-100"}`}>
                      {value}
                    </span>
                  </div>
                ))}
              </div>
            </Card>

            {/* ═══════════════════════════════════════════
                DATOS FISCALES
            ═══════════════════════════════════════════ */}
            <FiscalInfoCard />

            {/* ═══════════════════════════════════════════
                ZONA DE PELIGRO
            ═══════════════════════════════════════════ */}
            {isActive && (
              <div className="rounded-2xl border border-red-900/40 bg-red-950/10 p-5">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                  <div>
                    <h3 className="text-sm font-semibold text-red-300">Zona peligrosa</h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Al cancelar seguís activo hasta el fin del período ya pagado. Podés reactivar cuando quieras.
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                      Si contrataste hace menos de 10 días hábiles, usá el{" "}
                      <Link href="/arrepentimiento" className="text-indigo-400 hover:underline">
                        botón de arrepentimiento
                      </Link>{" "}
                      para recibir el reintegro íntegro.
                    </p>
                  </div>
                  <button
                    onClick={() => setShowCancelModal(true)}
                    className="shrink-0 rounded-xl border border-red-800/60 bg-transparent hover:bg-red-950/40 px-5 py-2.5 text-sm font-medium text-red-400 hover:text-red-300 transition"
                  >
                    Cancelar suscripción
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </main>

      {showCancelModal && (
        <CancelModal
          onConfirm={handleCancel}
          onClose={() => setShowCancelModal(false)}
          loading={cancelling}
          t={t}
        />
      )}
    </PageShell>
  );
}
