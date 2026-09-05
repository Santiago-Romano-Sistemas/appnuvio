"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { LegalShell } from "@/components/layout/LegalShell";
import { cancelSubscription, getSubscription, type SubscriptionInfo } from "@/lib/api";
import { notify } from "@/lib/notify";
import { useTranslation } from "@/context/LanguageContext";

export default function ArrepentimientoPage() {
  const { t } = useTranslation();
  const [hydrated, setHydrated] = useState(false);
  const [loggedIn, setLoggedIn] = useState(false);
  const [sub, setSub] = useState<SubscriptionInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [accepted, setAccepted] = useState(false);

  useEffect(() => setHydrated(true), []);

  useEffect(() => {
    if (!hydrated) return;
    const token = typeof window !== "undefined" ? localStorage.getItem("nuvio_token") : null;
    setLoggedIn(!!token);
    if (!token) {
      setLoading(false);
      return;
    }
    (async () => {
      try {
        const s = await getSubscription();
        setSub(s);
      } catch {
        // silencioso: si falla seguimos mostrando la página
      } finally {
        setLoading(false);
      }
    })();
  }, [hydrated]);

  async function handleCancel() {
    if (!accepted) {
      notify.error(t("withdrawal.confirm_required"));
      return;
    }
    setSubmitting(true);
    try {
      const res = await cancelSubscription();
      notify.success(res.message);
      setSub((prev) => (prev ? { ...prev, status: "CANCELLED" } : prev));
    } catch (e: any) {
      notify.error(e?.message || t("withdrawal.request_error"));
    } finally {
      setSubmitting(false);
    }
  }

  const canCancel = sub?.status === "ACTIVE" || sub?.status === "PENDING";

  return (
    <LegalShell
      titleKey="legal.withdrawal_title"
      subtitleKey="legal.withdrawal_subtitle"
    >
      <div className="not-prose mb-6 rounded-2xl border border-indigo-500/30 bg-indigo-950/30 px-5 py-4">
        <p className="text-sm text-slate-200 leading-relaxed">
          {t("withdrawal.banner_1")} <strong className="text-white">{t("withdrawal.banner_bold1")}</strong>{" "}
          {t("withdrawal.banner_2")} <strong className="text-white">{t("withdrawal.banner_bold2")}</strong>{" "}
          {t("withdrawal.banner_3")} <strong className="text-white">{t("withdrawal.banner_bold3")}</strong>.
        </p>
      </div>

      <h2>{t("withdrawal.how_title")}</h2>
      <p>
        {t("withdrawal.how_intro")}
      </p>
      <ul>
        <li>
          <strong>{t("withdrawal.how_item1_bold")}</strong>, {t("withdrawal.how_item1_body")}
        </li>
        <li>
          <strong>{t("withdrawal.how_item2_bold")}</strong>, {t("withdrawal.how_item2_body_1")}{" "}
          <a href="mailto:leandrogromano@gmail.com">leandrogromano@gmail.com</a> {t("withdrawal.how_item2_body_2")}{" "}
          <em>&ldquo;{t("withdrawal.how_item2_subject")}&rdquo;</em>. {t("withdrawal.how_item2_body_3")}
        </li>
      </ul>

      {/* ─── Acción ─── */}
      <div className="not-prose mt-8 rounded-2xl border border-slate-700/60 bg-slate-900/60 p-5 sm:p-6">
        {!hydrated || loading ? (
          <p className="text-sm text-slate-400">{t("withdrawal.loading")}</p>
        ) : !loggedIn ? (
          <div className="space-y-4">
            <p className="text-sm text-slate-300">
              {t("withdrawal.login_required")}
            </p>
            <div className="flex flex-wrap gap-2">
              <Link
                href="/login"
                className="rounded-xl bg-indigo-600 hover:bg-indigo-500 px-5 py-2.5 text-sm font-semibold text-white transition"
              >
                {t("withdrawal.login_cta")}
              </Link>
              <a
                href="mailto:leandrogromano@gmail.com?subject=Arrepentimiento"
                className="rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 px-5 py-2.5 text-sm font-medium text-slate-200 transition"
              >
                {t("withdrawal.send_email_cta")}
              </a>
            </div>
          </div>
        ) : !sub || sub.status === "CANCELLED" ? (
          <div className="space-y-3">
            <p className="text-sm text-slate-300">
              {t("withdrawal.already_cancelled_1")} <strong className="text-white">{t("withdrawal.already_cancelled_bold")}</strong>. {t("withdrawal.already_cancelled_2")}{" "}
              <a href="mailto:leandrogromano@gmail.com" className="text-indigo-400 hover:underline">
                leandrogromano@gmail.com
              </a>.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            <label className="flex items-start gap-3 cursor-pointer group">
              <input
                type="checkbox"
                checked={accepted}
                onChange={(e) => setAccepted(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-600 bg-slate-800 text-indigo-500 focus:ring-indigo-500"
              />
              <span className="text-sm text-slate-300 leading-relaxed group-hover:text-slate-200 transition">
                {t("withdrawal.declaration")}
              </span>
            </label>

            <button
              onClick={handleCancel}
              disabled={!accepted || submitting || !canCancel}
              className="w-full sm:w-auto rounded-xl bg-red-600 hover:bg-red-500 disabled:opacity-40 disabled:cursor-not-allowed px-6 py-3 text-sm font-semibold text-white transition"
            >
              {submitting ? t("withdrawal.processing") : t("withdrawal.confirm_cta")}
            </button>

            <p className="text-xs text-slate-500 leading-relaxed">
              {t("withdrawal.access_note")}
            </p>
          </div>
        )}
      </div>

      <h2 className="mt-10">{t("withdrawal.faq_title")}</h2>
      <h3>{t("withdrawal.faq1_q")}</h3>
      <p>
        {t("withdrawal.faq1_a")}
      </p>

      <h3>{t("withdrawal.faq2_q")}</h3>
      <p>
        {t("withdrawal.faq2_a")}
      </p>

      <h3>{t("withdrawal.faq3_q")}</h3>
      <p>
        {t("withdrawal.faq3_a")}
      </p>
    </LegalShell>
  );
}
