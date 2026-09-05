"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useTranslation } from "@/context/LanguageContext";

export default function BienvenidoPage() {
  const router = useRouter();
  const { t } = useTranslation();
  const [businessName, setBusinessName] = useState("");

  useEffect(() => {
    const name = localStorage.getItem("nuvio_business_name");
    if (name) setBusinessName(name);
    // Redirigir al dashboard después de 5 segundos
    const t = setTimeout(() => router.push("/dashboard"), 5000);
    return () => clearTimeout(t);
  }, [router]);

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center px-4">
      <div className="max-w-md w-full text-center space-y-6">
        <div className="mx-auto w-20 h-20 rounded-full bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center">
          <svg className="w-10 h-10 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg> 
        </div>

        <div>
          <h1 className="text-2xl font-bold text-white">{t("welcome.title")}</h1>
          {businessName && (
            <p className="mt-1 text-slate-400 text-sm">{t("welcome.account_active", { name: businessName })}</p>
          )}
        </div>

        <div className="rounded-2xl border border-slate-700 bg-slate-900 p-5 text-left space-y-3">
          <p className="text-sm font-semibold text-slate-300">{t("welcome.what_now")}</p>
          {(["welcome.step_1","welcome.step_2","welcome.step_3","welcome.step_4"] as const).map(key => (
            <div key={key} className="flex items-center gap-2 text-sm text-slate-400">
              <span className="text-emerald-500">✓</span> {t(key)}
            </div>
          ))}
        </div>

        <div className="space-y-2">
          <Link
            href="/dashboard"
            className="block w-full rounded-xl bg-indigo-600 hover:bg-indigo-500 px-4 py-3 text-sm font-semibold text-white transition-all"
          >
            {t("welcome.go_dashboard")}
          </Link>
          <p className="text-xs text-slate-500">{t("welcome.redirect_hint")}</p>
        </div>
      </div>
    </div>
  );
}
