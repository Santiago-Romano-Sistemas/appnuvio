"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { LinksPageShell } from "@/components/layout/LinksPageShell";
import { notify } from "@/lib/notify";
import {
  getLinksSubscription,
  subscribeLinks,
  cancelLinksSubscription,
  type LinksSubscriptionInfo,
  type LinksPlan,
} from "@/lib/linksApi";
import { destinoDeCobro } from "@/lib/api";
import { confirmAction } from "@/lib/confirm";

const PLANS: Array<{
  key: LinksPlan;
  name: string;
  icon: string;
  highlight: boolean;
  features: string[];
  payable: boolean;
}> = [
  { key: "FREE",     name: "Free",     icon: "⚡", highlight: false, payable: false, features: ["Hasta 5 bloques", "Analytics básicos", "Marca Nuvio Links"] },
  { key: "PRO",      name: "Pro",      icon: "🚀", highlight: true,  payable: true,  features: ["Bloques ilimitados", "Temas y colores custom", "Analytics completos", "Embeds de YouTube / Spotify / Instagram"] },
  { key: "BUSINESS", name: "Business", icon: "👑", highlight: false, payable: true,  features: ["Todo lo de PRO", "Sin marca Nuvio", "Soporte prioritario", "Acceso anticipado a nuevas funciones"] },
];

function formatMoney(n: number) { return `$${n.toLocaleString("es-AR")}`; }
function formatDate(iso: string | null) {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("es-AR", { day: "numeric", month: "long", year: "numeric" });
}

const STATUS_MAP: Record<string, { label: string; color: string; dot: string }> = {
  ACTIVE:    { label: "Activa",    color: "text-emerald-400 bg-emerald-950/50 border-emerald-800", dot: "bg-emerald-400" },
  PENDING:   { label: "Pendiente", color: "text-amber-400 bg-amber-950/50 border-amber-800",        dot: "bg-amber-400" },
  PAUSED:    { label: "Pausada",   color: "text-slate-300 bg-slate-800/60 border-slate-600",        dot: "bg-slate-400" },
  CANCELLED: { label: "Cancelada", color: "text-red-400 bg-red-950/50 border-red-800",              dot: "bg-red-400" },
};

export default function LinksSubscriptionPage() {
  const router = useRouter();
  const [hydrated, setHydrated] = useState(false);
  const [sub, setSub] = useState<LinksSubscriptionInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [changingPlan, setChangingPlan] = useState<string | null>(null);
  const [cycle, setCycle] = useState<"monthly" | "annual">("monthly");

  useEffect(() => setHydrated(true), []);

  useEffect(() => {
    if (!hydrated) return;
    const token = localStorage.getItem("nuvio_token");
    if (!token) { router.replace("/login?next=/links/subscription"); return; }
    (async () => {
      try {
        const s = await getLinksSubscription();
        setSub(s);
        if (s.cycle) setCycle(s.cycle as "monthly" | "annual");
      } catch (e: any) {
        // Sin LinkPage aún → mandamos al onboarding
        if (String(e?.message || "").includes("Links no encontrada") || String(e?.message || "").includes("404")) {
          router.replace("/links");
          return;
        }
        notify.error(e?.message || "Error cargando suscripción");
      } finally {
        setLoading(false);
      }
    })();
  }, [hydrated, router]);

  async function handleChangePlan(planKey: LinksPlan) {
    if (planKey === "FREE") {
      notify.info("El plan Free se activa automáticamente al crear tu página.");
      return;
    }
    setChangingPlan(planKey);
    try {
      const res = await subscribeLinks(planKey as "PRO" | "BUSINESS", cycle);
      // Sin cobro automático, el alta se cierra por WhatsApp.
      window.location.href = destinoDeCobro(res);
    } catch (e: any) {
      notify.error(e?.message || "Error iniciando suscripción");
      setChangingPlan(null);
    }
  }

  async function handleCancel() {
    if (!(await confirmAction({ title: "¿Cancelar tu suscripción de Nuvio Links?", text: "El acceso se mantiene hasta el fin del período pagado.", confirmText: "Sí, cancelar", cancelText: "Volver" }))) return;
    try {
      await cancelLinksSubscription();
      notify.success("Suscripción cancelada");
      const s = await getLinksSubscription();
      setSub(s);
    } catch (e: any) {
      notify.error(e?.message || "Error cancelando");
    }
  }

  if (!hydrated) return null;

  const currentPlan = sub?.plan ?? "FREE";
  const statusInfo = STATUS_MAP[sub?.status ?? "PENDING"] ?? STATUS_MAP.PENDING;
  const isActive = sub?.status === "ACTIVE";
  const isCancelled = sub?.status === "CANCELLED";
  const prices = sub?.prices ?? { PRO: { monthly: 5000, annual: 45000 }, BUSINESS: { monthly: 12000, annual: 108000 } };

  return (
    <LinksPageShell>
      {loading ? (
        <div className="animate-pulse space-y-4">
          <div className="h-8 w-64 rounded bg-slate-800" />
          <div className="h-48 rounded bg-slate-800/60" />
        </div>
      ) : (
        <>
          {/* Banner estado actual */}
          <div className={`relative rounded-2xl border overflow-hidden ${
            isActive ? "border-violet-500/40 bg-linear-to-br from-violet-950/60 to-slate-900"
            : isCancelled ? "border-red-800/40 bg-linear-to-br from-red-950/40 to-slate-900"
            : "border-slate-700 bg-slate-900/60"
          }`}>
            <div className="relative px-6 py-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-2xl bg-violet-600/30 border border-violet-500/50 flex items-center justify-center text-2xl">🔗</div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-xl font-bold text-white">Plan {currentPlan}</h2>
                    <span className={`inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full border font-medium ${statusInfo.color}`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${statusInfo.dot}`} />
                      {statusInfo.label}
                    </span>
                  </div>
                  {sub?.nextPaymentDate && isActive && (
                    <p className="mt-1 text-xs text-slate-500">Próximo cobro: <span className="text-slate-300">{formatDate(sub.nextPaymentDate)}</span></p>
                  )}
                  {sub?.planExpiresAt && isCancelled && (
                    <p className="mt-1 text-xs text-red-400">Acceso hasta: <span className="font-medium">{formatDate(sub.planExpiresAt)}</span></p>
                  )}
                </div>
              </div>
              {isActive && currentPlan !== "FREE" && (
                <button
                  onClick={handleCancel}
                  className="rounded-xl border border-red-900/60 bg-red-950/30 hover:bg-red-950/60 px-5 py-2.5 text-sm font-medium text-red-400 transition"
                >
                  Cancelar suscripción
                </button>
              )}
            </div>
          </div>

          {/* Toggle ciclo */}
          <div className="flex justify-end">
            <div className="flex rounded-xl border border-slate-700 bg-slate-800/60 p-1 gap-1">
              <button
                onClick={() => setCycle("monthly")}
                className={`rounded-lg px-4 py-1.5 text-xs font-medium transition-all ${cycle === "monthly" ? "bg-violet-600 text-white" : "text-slate-400 hover:text-slate-200"}`}
              >Mensual</button>
              <button
                onClick={() => setCycle("annual")}
                className={`rounded-lg px-4 py-1.5 text-xs font-medium transition-all ${cycle === "annual" ? "bg-violet-600 text-white" : "text-slate-400 hover:text-slate-200"}`}
              >Anual <span className="text-emerald-400 font-semibold">−25%</span></button>
            </div>
          </div>

          {/* Planes */}
          <div className="grid md:grid-cols-3 gap-4">
            {PLANS.map((p) => {
              const price = p.payable ? (prices as any)[p.key]?.[cycle] ?? 0 : 0;
              const isCurrent = p.key === currentPlan;

              return (
                <div
                  key={p.key}
                  className={`relative rounded-2xl border p-5 transition-all flex flex-col ${
                    isCurrent ? "ring-2 ring-violet-500/40 border-violet-600 bg-slate-900/80" : "border-slate-700/60 bg-slate-900/40 hover:border-slate-600"
                  }`}
                >
                  {isCurrent && (
                    <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                      <span className="text-xs px-3 py-1 rounded-full font-semibold bg-violet-600 text-white">Plan actual</span>
                    </div>
                  )}
                  {p.highlight && !isCurrent && (
                    <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                      <span className="text-xs px-3 py-1 rounded-full font-semibold bg-violet-600 text-white">Recomendado</span>
                    </div>
                  )}

                  <div className="flex items-center gap-2 mb-3">
                    <span className="text-xl">{p.icon}</span>
                    <span className="font-semibold text-slate-100">{p.name}</span>
                  </div>

                  <div className="mb-4">
                    {p.payable ? (
                      <>
                        <div className="text-2xl font-bold text-white tabular-nums">
                          {formatMoney(cycle === "annual" ? Math.round(price / 12) : price)}
                          <span className="text-sm font-normal text-slate-400">/mes</span>
                        </div>
                        {cycle === "annual" && (
                          <div className="text-xs text-slate-500 mt-0.5">
                            {formatMoney(price)}/año · <span className="text-emerald-400">3 meses gratis</span>
                          </div>
                        )}
                      </>
                    ) : (
                      <div className="text-2xl font-bold text-white">Gratis<span className="text-sm font-normal text-slate-400">, para siempre</span></div>
                    )}
                  </div>

                  <ul className="space-y-1.5 mb-5 flex-1">
                    {p.features.map((f) => (
                      <li key={f} className="flex items-start gap-1.5 text-xs text-slate-300">
                        <span className="text-emerald-500 mt-0.5 shrink-0">✓</span>
                        {f}
                      </li>
                    ))}
                  </ul>

                  {isCurrent ? (
                    <div className="rounded-xl border border-slate-700 bg-slate-800/40 px-4 py-2.5 text-center text-xs font-medium text-slate-400">Tu plan actual</div>
                  ) : (
                    <button
                      onClick={() => handleChangePlan(p.key)}
                      disabled={changingPlan !== null || !p.payable}
                      className="w-full rounded-xl px-4 py-2.5 text-xs font-semibold transition disabled:opacity-60 bg-violet-600 hover:bg-violet-500 text-white"
                    >
                      {changingPlan === p.key ? "Redirigiendo..." : p.payable ? `Cambiar a ${p.name} →` : "Downgrade manual"}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}
    </LinksPageShell>
  );
}
