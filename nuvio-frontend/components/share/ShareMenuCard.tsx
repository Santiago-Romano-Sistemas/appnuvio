"use client";

import { useMemo, useState } from "react";
import { Card } from "@/components/ui/Card";
import { notify } from "@/lib/notify";
import { copyToClipboard, publicMenuUrl, waLink } from "@/lib/share";
import { useTranslation } from "@/context/LanguageContext";

type Props = {
  businessName?: string;
  slug: string;
  whatsapp?: string | null;
  message?: string;
  baseUrl?: string;
};

function WhatsAppIcon() {
  return (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="currentColor">
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
    </svg>
  );
}

export function ShareMenuCard({
  businessName,
  slug,
  whatsapp,
  message,
  baseUrl,
}: Props) {
  const { t } = useTranslation();
  const [copying, setCopying] = useState(false);

  const url = useMemo(() => publicMenuUrl(slug, baseUrl), [slug, baseUrl]);

  const waMessage = useMemo(() => {
    if (message?.trim()) return message;
    const name = businessName?.trim() || t("share.default_business_name");
    return t("share.whatsapp_message", { name, url });
  }, [message, businessName, url, t]);

  async function onCopy() {
    try {
      setCopying(true);
      await copyToClipboard(url);
      notify.success(t("qr.copy_link_success"));
    } catch (e: any) {
      notify.error(e?.message || t("share.copy_error"));
    } finally {
      setCopying(false);
    }
  }

  function onWhatsapp() {
    const link = waLink(whatsapp, waMessage);
    window.open(link, "_blank", "noopener,noreferrer");
  }

  return (
    <Card>
      <div className="space-y-4">

        {/* Header */}
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-xl shrink-0">
            📤
          </div>
          <div>
            <div className="text-base font-semibold text-slate-100">{t("share.title")}</div>
            <div className="text-sm text-slate-500">{t("share.subtitle")}</div>
          </div>
        </div>

        {/* URL display */}
        <div className="rounded-xl border border-slate-700/50 bg-slate-950/60 px-4 py-3">
          <div className="text-xs text-slate-600 mb-1.5">{t("share.public_link_label")}</div>
          <div className="text-sm text-slate-200 break-all font-mono leading-relaxed">{url}</div>
        </div>

        {/* Botones lado a lado */}
        <div className="grid grid-cols-2 gap-3">
          <button
            onClick={onCopy}
            disabled={copying}
            className="flex items-center justify-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 px-4 py-3 text-sm font-semibold text-white transition-colors"
          >
            📋 {copying ? t("share.copying") : t("share.copy_link")}
          </button>

          <button
            onClick={onWhatsapp}
            className="flex items-center justify-center gap-2 rounded-xl border border-emerald-800/60 bg-emerald-950/50 hover:bg-emerald-900/60 px-4 py-3 text-sm font-medium text-emerald-400 hover:text-emerald-300 transition-all duration-150"
          >
            <WhatsAppIcon /> {t("share.whatsapp_btn")}
          </button>
        </div>

        {!whatsapp && (
          <div className="flex items-start gap-2.5 rounded-xl bg-amber-500/5 border border-amber-500/15 px-4 py-3">
            <span className="text-base shrink-0">💡</span>
            <p className="text-sm text-amber-300/80 leading-relaxed">
              {t("share.no_whatsapp_hint")}
            </p>
          </div>
        )}
      </div>
    </Card>
  );
}
