"use client";

import { useEffect, useState } from "react";
import { Card } from "@/components/ui/Card";
import { getMiCartel, type MiCartelResumen } from "@/lib/api";
import { useTranslation } from "@/context/LanguageContext";

type Props = { businessName: string };

export function CartelStatusCard({ businessName }: Props) {
  const { t } = useTranslation();
  const [cargando, setCargando] = useState(true);
  const [cartel, setCartel] = useState<MiCartelResumen>(null);

  useEffect(() => {
    getMiCartel()
      .then((r) => setCartel(r.cartel))
      .catch(() => setCartel(null))
      .finally(() => setCargando(false));
  }, []);

  if (cargando) return null; // evita el parpadeo de un estado que se resuelve casi al toque

  const mensajePedido = t("cartel_card.whatsapp_message", { name: businessName || t("share.default_business_name") });
  const whatsappHref = `https://wa.me/5491173713810?text=${encodeURIComponent(mensajePedido)}`;

  return (
    <Card>
      <div className="flex items-center gap-3">
        <div className="h-9 w-9 rounded-xl bg-violet-500/10 border border-violet-500/20 flex items-center justify-center text-lg shrink-0">
          🪧
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="text-base font-semibold text-slate-100">{t("cartel_card.title")}</h2>
          <p className="text-xs text-slate-500 truncate">
            {cartel
              ? t("cartel_card.subtitle_tiene", {
                  codigo: cartel.codigo,
                  estado: cartel.activado ? t("cartel_card.estado_activado") : t("cartel_card.estado_pendiente"),
                })
              : t("cartel_card.subtitle_no_tiene")}
          </p>
        </div>

        {cartel ? (
          <a
            href={`/mi-cartel?c=${cartel.codigo}`}
            target="_blank"
            rel="noreferrer"
            className="shrink-0 rounded-xl border border-indigo-700/50 bg-indigo-950/40 hover:bg-indigo-900/50 px-3 py-2 text-xs font-medium text-indigo-300 hover:text-indigo-200 transition-colors whitespace-nowrap"
          >
            {t("cartel_card.manage_btn")}
          </a>
        ) : (
          <div className="shrink-0 flex items-center gap-2">
            {/* Para quien ya compró el cartel físico y solo le falta cargarlo */}
            <a
              href="/activar"
              target="_blank"
              rel="noreferrer"
              className="rounded-xl border border-indigo-700/50 bg-indigo-950/40 hover:bg-indigo-900/50 px-3 py-2 text-xs font-medium text-indigo-300 hover:text-indigo-200 transition-colors whitespace-nowrap"
            >
              {t("cartel_card.activate_btn")}
            </a>
            {/* Para quien todavía no tiene ninguno */}
            <a
              href={whatsappHref}
              target="_blank"
              rel="noreferrer"
              className="rounded-xl border border-emerald-700/50 bg-emerald-950/30 hover:bg-emerald-900/40 px-3 py-2 text-xs font-medium text-emerald-300 hover:text-emerald-200 transition-colors whitespace-nowrap"
            >
              💬 {t("cartel_card.request_btn")}
            </a>
          </div>
        )}
      </div>
    </Card>
  );
}
