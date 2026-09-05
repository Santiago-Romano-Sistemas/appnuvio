"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

import { PageShell } from "@/components/layout/PageShell";
import { PageHeader } from "@/components/layout/PageHeader";
import { Card } from "@/components/ui/Card";
import { notify } from "@/lib/notify";
import { listInvoices, type Invoice } from "@/lib/api";
import { useTranslation } from "@/context/LanguageContext";

type StoredUser = { name: string; email: string; role?: string };

const STATUS_KEY: Record<Invoice["status"], { key: string; color: string; dot: string }> = {
  EMITTED: { key: "invoices.status_emitted", color: "text-emerald-400 bg-emerald-950/40 border-emerald-800/60", dot: "bg-emerald-400" },
  PENDING_INVOICE: { key: "invoices.status_pending", color: "text-amber-400 bg-amber-950/40 border-amber-800/60", dot: "bg-amber-400" },
  FAILED: { key: "invoices.status_failed", color: "text-red-400 bg-red-950/40 border-red-800/60", dot: "bg-red-400" },
  CANCELLED: { key: "invoices.status_cancelled", color: "text-slate-400 bg-slate-800/60 border-slate-700", dot: "bg-slate-500" },
};

function formatMoney(n: string | number, currency = "ARS") {
  const num = typeof n === "string" ? parseFloat(n) : n;
  if (isNaN(num)) return "—";
  return new Intl.NumberFormat("es-AR", { style: "currency", currency, minimumFractionDigits: 2 }).format(num);
}

function formatDate(iso: string | null) {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("es-AR", { day: "2-digit", month: "2-digit", year: "numeric" });
}

function formatNumero(pv: number | null, nro: number | null) {
  if (!pv || !nro) return "—";
  return `${String(pv).padStart(5, "0")}-${String(nro).padStart(8, "0")}`;
}

export default function InvoicesPage() {
  const { t } = useTranslation();
  const router = useRouter();
  const [hydrated, setHydrated] = useState(false);
  const [user, setUser] = useState<StoredUser | null>(null);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => setHydrated(true), []);

  useEffect(() => {
    if (!hydrated) return;
    const raw = localStorage.getItem("nuvio_user");
    const token = localStorage.getItem("nuvio_token");
    if (!raw || !token) { router.replace("/login"); return; }
    try {
      setUser(JSON.parse(raw));
    } catch {
      router.replace("/login");
    }
  }, [hydrated, router]);

  useEffect(() => {
    if (!user) return;
    (async () => {
      try {
        const { invoices } = await listInvoices();
        setInvoices(invoices);
      } catch (e: any) {
        notify.error(e?.message || t("invoices.load_error"));
      } finally {
        setLoading(false);
      }
    })();
  }, [user]);

  function handleLogout() {
    localStorage.clear();
    router.replace("/login");
  }

  if (!hydrated || !user) return null;

  return (
    <PageShell>
      <PageHeader
        title={t("invoices.title")}
        subtitle={t("invoices.subtitle")}
        user={user}
        onLogout={handleLogout}
      />

      <main className="space-y-6">
        <div className="flex items-center gap-3">
          <Link
            href="/dashboard/subscription"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-700/60 bg-slate-900/60 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800 hover:border-slate-500 hover:text-slate-100 transition-all"
          >
            {t("invoices.back_to_subscription")}
          </Link>
        </div>

        <Card>
          {loading ? (
            <div className="space-y-3 animate-pulse">
              <div className="h-5 w-64 rounded bg-slate-800" />
              <div className="h-4 w-48 rounded bg-slate-800/60" />
            </div>
          ) : invoices.length === 0 ? (
            <div className="py-10 text-center">
              <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-slate-800 border border-slate-700 mb-3 text-xl">🧾</div>
              <p className="text-sm font-medium text-slate-200">{t("invoices.empty_title")}</p>
              <p className="text-xs text-slate-500 mt-1">{t("invoices.empty_hint")}</p>
            </div>
          ) : (
            <div className="overflow-x-auto -mx-5 sm:-mx-6">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-800 text-left text-xs uppercase tracking-wider text-slate-500">
                    <th className="px-5 sm:px-6 py-3">{t("invoices.col_number")}</th>
                    <th className="py-3">{t("invoices.col_date")}</th>
                    <th className="py-3">{t("invoices.col_amount")}</th>
                    <th className="py-3">{t("invoices.col_status")}</th>
                    <th className="px-5 sm:px-6 py-3 text-right">{t("invoices.col_actions")}</th>
                  </tr>
                </thead>
                <tbody>
                  {invoices.map((inv) => {
                    const status = STATUS_KEY[inv.status];
                    return (
                      <tr key={inv.id} className="border-b border-slate-800/60 last:border-0 hover:bg-slate-800/20 transition">
                        <td className="px-5 sm:px-6 py-4 font-mono text-xs text-slate-200">
                          {formatNumero(inv.puntoVenta, inv.numeroComprobante)}
                        </td>
                        <td className="py-4 text-slate-400">
                          {formatDate(inv.emittedAt || inv.createdAt)}
                        </td>
                        <td className="py-4 font-semibold text-slate-100 tabular-nums">
                          {formatMoney(inv.amount, inv.currency)}
                        </td>
                        <td className="py-4">
                          <span className={`inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full border font-medium ${status.color}`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${status.dot}`} />
                            {t(status.key)}
                          </span>
                        </td>
                        <td className="px-5 sm:px-6 py-4 text-right">
                          {inv.status === "EMITTED" ? (
                            <Link
                              href={`/dashboard/invoices/${inv.id}`}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-700/60 bg-indigo-950/30 hover:bg-indigo-900/40 px-3 py-1.5 text-xs font-medium text-indigo-300 transition"
                            >
                              {t("invoices.view_pdf")}
                            </Link>
                          ) : (
                            <span className="text-xs text-slate-600">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </main>
    </PageShell>
  );
}
