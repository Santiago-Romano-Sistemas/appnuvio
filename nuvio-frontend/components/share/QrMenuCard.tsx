"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Card } from "@/components/ui/Card";
import QRCode from "qrcode";
import { useTranslation } from "@/context/LanguageContext";

type Props = {
  slug: string;
  businessName: string;
  /** Logo propio del negocio (si tiene uno cargado). */
  clientLogo?: string;
  /** Qué logo va en el centro del QR — misma preferencia que /dashboard/qr. */
  logoChoice?: "client" | "nuvio";
};

async function buildQrWithLogo(url: string, logoSrc: string): Promise<string> {
  const size = 512;
  const raw = await QRCode.toDataURL(url, {
    errorCorrectionLevel: "H",
    margin: 2,
    width: size,
    color: { dark: "#000000", light: "#FFFFFF" },
  });

  return new Promise((resolve) => {
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d")!;

    const qrImg = new Image();
    qrImg.onload = () => {
      ctx.drawImage(qrImg, 0, 0, size, size);

      const drawLogo = (logo: HTMLImageElement) => {
        const logoSize = size * 0.13;
        const pad      = logoSize * 0.35;
        const r        = logoSize / 2 + pad;
        const cx = size / 2;
        const cy = size / 2;

        ctx.fillStyle = "#FFFFFF";
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();

        try {
          ctx.drawImage(logo, cx - logoSize / 2, cy - logoSize / 2, logoSize, logoSize);
          resolve(canvas.toDataURL("image/png"));
        } catch {
          // Canvas contaminado por un logo cross-origin sin headers CORS: caemos al logo de Nuvio.
          const fallback = new Image();
          fallback.onload = () => {
            ctx.drawImage(fallback, cx - logoSize / 2, cy - logoSize / 2, logoSize, logoSize);
            resolve(canvas.toDataURL("image/png"));
          };
          fallback.onerror = () => resolve(raw);
          fallback.src = "/nuvio-icon-100.png";
        }
      };

      const logo = new Image();
      logo.crossOrigin = "anonymous";
      logo.onload = () => drawLogo(logo);
      logo.onerror = () => {
        if (logoSrc !== "/nuvio-icon-100.png") {
          const fallback = new Image();
          fallback.onload = () => drawLogo(fallback);
          fallback.onerror = () => resolve(raw);
          fallback.src = "/nuvio-icon-100.png";
        } else {
          resolve(raw);
        }
      };
      logo.src = logoSrc;
    };
    qrImg.src = raw;
  });
}

export function QrMenuCard({ slug, businessName, clientLogo, logoChoice = "client" }: Props) {
  const { t } = useTranslation();
  const [qrUrl, setQrUrl] = useState("");

  useEffect(() => {
    if (!slug || typeof window === "undefined") return;
    // ?src=qr viaja dentro del código: separa los escaneos de las visitas por link.
    const publicUrl = `${window.location.origin}/m/${slug}?src=qr`;
    const logoSrc = logoChoice === "client" && clientLogo ? clientLogo : "/nuvio-icon-100.png";
    buildQrWithLogo(publicUrl, logoSrc).then(setQrUrl).catch(console.error);
  }, [slug, clientLogo, logoChoice]);

  const handlePrint = () => {
    if (!qrUrl) return;
    const w = window.open("", "_blank");
    if (!w) return;

    const publicUrl = `${window.location.origin}/m/${slug}`;

    w.document.write(`<!DOCTYPE html>
<html>
<head>
  <title>${t("qr_menu_card.print_title", { name: businessName })}</title>
  <style>
    * { margin:0; padding:0; box-sizing:border-box; }
    body {
      font-family: system-ui, -apple-system, sans-serif;
      display:flex; align-items:center; justify-content:center;
      min-height:100vh; background:#f0ece4;
    }
    .card {
      background:#000; color:#fff;
      padding:2.75rem 2.25rem 2.5rem;
      border-radius:1.5rem; text-align:center;
      max-width:420px; width:100%;
      box-shadow:0 24px 64px rgba(0,0,0,0.3);
    }
    .biz-name {
      font-size:1.875rem; font-weight:900;
      letter-spacing:0.05em; text-transform:uppercase;
      line-height:1.15; margin-bottom:0.3rem;
    }
    .scan-label {
      font-size:0.7rem; letter-spacing:0.22em;
      text-transform:uppercase; opacity:0.5;
      margin-bottom:1.875rem;
    }
    .qr-wrap {
      background:#fff; padding:1.125rem;
      border-radius:1rem; display:inline-block; margin-bottom:1.875rem;
    }
    .qr-wrap img { display:block; width:260px; height:260px; }
    .divider {
      width:2.5rem; height:1.5px;
      background:rgba(255,255,255,0.2);
      margin:0 auto 1.25rem; border-radius:2px;
    }
    .info { font-size:0.8125rem; line-height:1.8; opacity:0.75; }
    .url  { font-weight:800; font-size:0.875rem; opacity:1; word-break:break-all; }
    @media print { body { background:white; } .card { box-shadow:none; } }
  </style>
</head>
<body>
  <div class="card">
    <div class="biz-name">${businessName}</div>
    <div class="scan-label">${t("qr.scan_label")}</div>
    <div class="qr-wrap"><img src="${qrUrl}" alt="QR" /></div>
    <div class="divider"></div>
    <div class="info">
      ${t("qr.scan_instructions").split("\n").join("<br/>\n      ")}<br/>
      <span class="url">${publicUrl}</span><br/>
      ${t("qr.scan_or")}
    </div>
  </div>
  <script>window.onload = () => setTimeout(() => window.print(), 500);</script>
</body>
</html>`);
    w.document.close();
  };

  const handleDownload = () => {
    if (!qrUrl) return;
    const a = document.createElement("a");
    a.href = qrUrl;
    a.download = `qr-${slug}.png`;
    a.click();
  };

  return (
    <Card>
      {/* Header */}
      <div className="flex items-center gap-3 mb-5">
        <div className="h-9 w-9 rounded-xl bg-violet-500/10 border border-violet-500/20 flex items-center justify-center text-lg shrink-0">
          📱
        </div>
        <div>
          <h2 className="text-base font-semibold text-slate-100">{t("qr_menu_card.title")}</h2>
          <p className="text-xs text-slate-500">
            {t("qr_menu_card.redirects_to")} <span className="font-mono text-slate-400">/m/{slug}</span>
          </p>
        </div>
      </div>

      {/* QR centrado */}
      <div className="flex justify-center mb-5">
        <div className="rounded-2xl border border-slate-700/60 bg-white p-3 shadow-xl shadow-black/30">
          {qrUrl ? (
            <img
              src={qrUrl}
              alt={t("qr_menu_card.alt", { name: businessName })}
              className="h-48 w-48 rounded-xl block"
            />
          ) : (
            <div className="h-48 w-48 rounded-xl bg-slate-100 flex items-center justify-center">
              <span className="text-xs text-slate-400">{t("qr_menu_card.generating")}</span>
            </div>
          )}
        </div>
      </div>

      {/* Botones en fila */}
      <div className="grid grid-cols-3 gap-2">
        <button
          onClick={handlePrint}
          disabled={!qrUrl}
          className="rounded-xl border border-slate-700 bg-slate-900 hover:bg-slate-800 px-3 py-2.5 text-sm text-slate-200 disabled:opacity-50 transition-colors flex flex-col items-center gap-1.5"
        >
          <span className="text-lg leading-none">🖨️</span>
          <span className="text-xs font-medium">{t("qr_menu_card.print")}</span>
        </button>

        <button
          onClick={handleDownload}
          disabled={!qrUrl}
          className="rounded-xl border border-slate-700 bg-slate-900 hover:bg-slate-800 px-3 py-2.5 text-sm text-slate-200 disabled:opacity-50 transition-colors flex flex-col items-center gap-1.5"
        >
          <span className="text-lg leading-none">⬇️</span>
          <span className="text-xs font-medium">{t("qr_menu_card.download")}</span>
        </button>

        <Link
          href="/dashboard/qr"
          className="rounded-xl border border-indigo-700/50 bg-indigo-950/40 hover:bg-indigo-900/50 px-3 py-2.5 text-sm text-indigo-300 hover:text-indigo-200 transition-colors flex flex-col items-center gap-1.5"
        >
          <span className="text-lg leading-none">✨</span>
          <span className="text-xs font-medium">{t("qr_menu_card.customize")}</span>
        </Link>
      </div>
    </Card>
  );
}
