"use client";

import Link from "next/link";
import { useTranslation } from "@/context/LanguageContext";

export function LegalShell({
  titleKey,
  subtitleKey,
  children,
}: {
  titleKey: string;
  subtitleKey?: string;
  children: React.ReactNode;
}) {
  const { t } = useTranslation();
  const title = t(titleKey);
  const subtitle = subtitleKey ? t(subtitleKey) : undefined;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-200">
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div className="absolute -top-48 -right-48 w-96 h-96 rounded-full blur-3xl bg-indigo-600/10" />
        <div className="absolute -bottom-48 -left-48 w-96 h-96 rounded-full blur-3xl bg-violet-600/10" />
      </div>

      <div className="relative max-w-3xl mx-auto px-4 sm:px-6 py-10">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-slate-200 transition mb-8"
        >
          ← {t("legal.back_home")}
        </Link>

        <header className="mb-8 pb-6 border-b border-slate-800">
          <div className="flex items-center gap-3 mb-3">
            <div className="h-10 w-10 rounded-xl overflow-hidden bg-white shadow-md shadow-indigo-500/30">
              <img src="/nuvio-icon.png" alt="Nuvio" className="h-full w-full object-contain" />
            </div>
            <span className="text-xs font-semibold tracking-widest uppercase text-indigo-400">
              Nuvio Studio
            </span>
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-white mb-2">{title}</h1>
          {subtitle && <p className="text-sm text-slate-400">{subtitle}</p>}
        </header>

        <article className="prose prose-invert prose-sm max-w-none prose-headings:text-white prose-headings:font-semibold prose-p:text-slate-300 prose-p:leading-relaxed prose-li:text-slate-300 prose-strong:text-white prose-a:text-indigo-400 prose-a:no-underline hover:prose-a:underline">
          {children}
        </article>

        <footer className="mt-12 pt-6 border-t border-slate-800">
          <div className="flex flex-wrap gap-4 text-xs text-slate-500">
            <Link href="/terminos" className="hover:text-slate-300 transition">{t("legal.footer_terms")}</Link>
            <Link href="/privacidad" className="hover:text-slate-300 transition">{t("legal.footer_privacy")}</Link>
            <Link href="/arrepentimiento" className="hover:text-slate-300 transition">{t("legal.footer_withdrawal")}</Link>
            <span className="text-slate-700">© {new Date().getFullYear()} Nuvio Studio</span>
          </div>
        </footer>
      </div>
    </div>
  );
}
