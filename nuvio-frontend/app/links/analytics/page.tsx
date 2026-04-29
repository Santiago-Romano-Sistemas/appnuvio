"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { LinksPageShell } from "@/components/layout/LinksPageShell";
import { notify } from "@/lib/notify";
import { getLinksAnalytics, type LinksAnalytics } from "@/lib/linksApi";

const RANGE_OPTIONS: Array<{ days: number; label: string }> = [
  { days: 7,  label: "7 días" },
  { days: 30, label: "30 días" },
  { days: 90, label: "90 días" },
];

function fmt(n: number) {
  return new Intl.NumberFormat("es-AR").format(n);
}

export default function LinksAnalyticsPage() {
  const router = useRouter();
  const [hydrated, setHydrated] = useState(false);
  const [days, setDays] = useState(30);
  const [data, setData] = useState<LinksAnalytics | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => setHydrated(true), []);

  useEffect(() => {
    if (!hydrated) return;
    const token = localStorage.getItem("nuvio_token");
    if (!token) { router.replace("/login?next=/links/analytics"); return; }
    (async () => {
      setLoading(true);
      try {
        const d = await getLinksAnalytics(days);
        setData(d);
      } catch (e: any) {
        notify.error(e?.message || "Error cargando analíticas");
      } finally {
        setLoading(false);
      }
    })();
  }, [hydrated, days, router]);

  const maxViews = data?.viewsByDay?.reduce((m, d) => Math.max(m, d.views), 0) ?? 0;
  const ctr = data && data.totalViews > 0 ? Math.round((data.totalClicks / data.totalViews) * 100) : 0;

  if (!hydrated) return null;

  return (
    <LinksPageShell>
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-bold text-white">Analítica de tu página</h1>
          <p className="text-sm text-slate-500 mt-0.5">Visitas y clicks en los últimos {days} días</p>
        </div>
        <div className="flex rounded-xl border border-slate-700 bg-slate-800/60 p-1 gap-1">
          {RANGE_OPTIONS.map((r) => (
            <button
              key={r.days}
              onClick={() => setDays(r.days)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-all ${
                days === r.days ? "bg-violet-600 text-white" : "text-slate-400 hover:text-slate-200"
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="animate-pulse space-y-4 mt-6">
          <div className="grid grid-cols-3 gap-3">
            <div className="h-24 rounded-xl bg-slate-800" />
            <div className="h-24 rounded-xl bg-slate-800" />
            <div className="h-24 rounded-xl bg-slate-800" />
          </div>
          <div className="h-48 rounded-xl bg-slate-800" />
        </div>
      ) : data ? (
        <>
          {/* KPIs */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-5">
              <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Visitas</div>
              <div className="text-3xl font-bold text-white mt-1 tabular-nums">{fmt(data.totalViews)}</div>
            </div>
            <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-5">
              <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Clicks</div>
              <div className="text-3xl font-bold text-white mt-1 tabular-nums">{fmt(data.totalClicks)}</div>
            </div>
            <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-5">
              <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Tasa de click</div>
              <div className="text-3xl font-bold text-violet-400 mt-1 tabular-nums">{ctr}%</div>
            </div>
          </div>

          {/* Visitas por día (barras CSS) */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-5">
            <h2 className="text-sm font-semibold text-slate-100 mb-4">Visitas por día</h2>
            {data.viewsByDay.length === 0 ? (
              <p className="text-sm text-slate-500 py-6 text-center">Sin visitas en este rango.</p>
            ) : (
              <div className="flex items-end gap-1 h-32 border-b border-slate-800 pt-4">
                {data.viewsByDay.map((d) => {
                  const pct = maxViews > 0 ? (d.views / maxViews) * 100 : 0;
                  const label = new Date(d.day).toLocaleDateString("es-AR", { day: "2-digit", month: "2-digit" });
                  return (
                    <div key={d.day} className="flex-1 flex flex-col items-center gap-1 group">
                      <div
                        className="w-full rounded-t bg-linear-to-t from-violet-600 to-violet-400 hover:from-violet-500 hover:to-violet-300 transition-all"
                        style={{ height: `${pct}%`, minHeight: d.views > 0 ? "2px" : "0" }}
                        title={`${label}: ${d.views} visitas`}
                      />
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Top bloques */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-5">
            <h2 className="text-sm font-semibold text-slate-100 mb-4">Top bloques (clicks)</h2>
            {data.clicksByBlock.length === 0 ? (
              <p className="text-sm text-slate-500 py-6 text-center">Ningún click todavía.</p>
            ) : (
              <ul className="space-y-2">
                {data.clicksByBlock.slice(0, 10).map((b, idx) => {
                  const maxClicks = data.clicksByBlock[0]?.clicks || 1;
                  const pct = (b.clicks / maxClicks) * 100;
                  return (
                    <li key={b.blockId} className="relative rounded-xl border border-slate-800 bg-slate-950/60 overflow-hidden">
                      <div className="absolute inset-y-0 left-0 bg-violet-600/20" style={{ width: `${pct}%` }} />
                      <div className="relative px-4 py-3 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="text-xs text-slate-500 font-mono w-6">#{idx + 1}</span>
                          <span className="text-sm font-medium text-slate-100 truncate">{b.title}</span>
                          {b.type && b.type !== "LINK" && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-400 uppercase tracking-wider">{b.type}</span>
                          )}
                        </div>
                        <div className="text-sm font-bold text-white tabular-nums shrink-0">{fmt(b.clicks)}</div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </>
      ) : null}
    </LinksPageShell>
  );
}
