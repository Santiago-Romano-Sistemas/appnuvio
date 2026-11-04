"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { PageShell } from "@/components/layout/PageShell";
import { PageHeader } from "@/components/layout/PageHeader";
import { Card } from "@/components/ui/Card";
import { notify } from "@/lib/notify";
import { useTheme } from "@/context/ThemeContext";
import { useTranslation } from "@/context/LanguageContext";
import { updateMyBusiness, getMyBusiness } from "@/lib/api";
import { uploadImage } from "@/lib/upload";
import QRCode from "qrcode";

type StoredUser = { name: string; email: string };
type QRSize = "small" | "medium" | "large" | "xlarge";

const QR_SIZE_PX = {
  small:  256,
  medium: 512,
  large:  768,
  xlarge: 1024,
};

// ── Helpers ───────────────────────────────────────────────────────────────────

/** Returns true if a hex color is perceptually light (use dark text on it) */
function isLightHex(hex: string): boolean {
  const h = hex.replace("#", "").padEnd(6, "0");
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 > 128;
}

async function generateRawQR(
  url: string, size: number, dark: string, light: string,
): Promise<string> {
  return QRCode.toDataURL(url, {
    errorCorrectionLevel: "H",
    margin: 2,
    width: size,
    color: { dark, light },
  });
}

/** Compone el QR con un logo centrado usando canvas (logo del cliente o de Nuvio) */
async function composeWithLogo(
  qrDataUrl: string,
  size: number,
  bgColor: string,
  logoSrc: string,
): Promise<string> {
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

        ctx.fillStyle = bgColor;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();

        try {
          ctx.drawImage(logo, cx - logoSize / 2, cy - logoSize / 2, logoSize, logoSize);
          resolve(canvas.toDataURL("image/png"));
        } catch {
          // Canvas tainted by a cross-origin logo without CORS headers: fall back to Nuvio's logo
          const fallback = new Image();
          fallback.onload = () => {
            ctx.drawImage(fallback, cx - logoSize / 2, cy - logoSize / 2, logoSize, logoSize);
            resolve(canvas.toDataURL("image/png"));
          };
          fallback.onerror = () => resolve(qrDataUrl);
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
          fallback.onerror = () => resolve(qrDataUrl);
          fallback.src = "/nuvio-icon-100.png";
        } else {
          resolve(qrDataUrl);
        }
      };
      logo.src = logoSrc;
    };
    qrImg.src = qrDataUrl;
  });
}

// ── Componente principal ──────────────────────────────────────────────────────

export default function QRPage() {
  const router = useRouter();
  const { theme } = useTheme();
  const { t } = useTranslation();
  const isLight = theme === "light";

  const QR_SIZES = {
    small:  { px: QR_SIZE_PX.small,  label: t("qr.size_small")  },
    medium: { px: QR_SIZE_PX.medium, label: t("qr.size_medium") },
    large:  { px: QR_SIZE_PX.large,  label: t("qr.size_large")  },
    xlarge: { px: QR_SIZE_PX.xlarge, label: t("qr.size_xlarge") },
  };

  const [user, setUser]                 = useState<StoredUser | null>(null);
  const [slug, setSlug]                 = useState("");
  const [businessName, setBusinessName] = useState("");
  const [clientLogo, setClientLogo]     = useState("");

  const [color,   setColor]   = useState("#000000");
  const [bgColor, setBgColor] = useState("#FFFFFF");
  const [size,    setSize]    = useState<QRSize>("medium");
  const [logoChoice, setLogoChoice] = useState<"client" | "nuvio">("client");
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [menuConfig, setMenuConfig] = useState<Record<string, any>>({});

  const [rawQrUrl,   setRawQrUrl]   = useState("");
  const [finalQrUrl, setFinalQrUrl] = useState("");

  const defaultsSet = useRef(false);

  // ── Auth ──────────────────────────────────────────────────────────────────
  useEffect(() => {
    if (typeof window === "undefined") return;
    const raw = localStorage.getItem("nuvio_user");
    if (!raw) return router.replace("/login");
    try {
      const u = JSON.parse(raw);
      setUser({ name: u.name, email: u.email });
      setSlug(localStorage.getItem("nuvio_business_slug") ?? "");
      setBusinessName(localStorage.getItem("nuvio_business_name") ?? "Mi Negocio");
      const logo = localStorage.getItem("nuvio_business_logo") ?? "";
      setClientLogo(logo);
      setLogoChoice(logo ? "client" : "nuvio");
    } catch {
      router.replace("/login");
    }
  }, [router]);

  // ── Traer la preferencia de logo ya guardada (si el negocio la eligió antes) ──
  useEffect(() => {
    if (!user) return;
    getMyBusiness()
      .then((b) => {
        const mc = (b as any).menuConfig || {};
        setMenuConfig(mc);
        // El logo sale del negocio (como en la tarjeta QR del dashboard): el
        // localStorage puede no tenerlo si se cargó en otra pantalla o equipo.
        const serverLogo = b.logo?.trim() || "";
        if (serverLogo) {
          setClientLogo(serverLogo);
          try { localStorage.setItem("nuvio_business_logo", serverLogo); } catch {}
          if (mc.qrLogo !== "nuvio") setLogoChoice("client");
        }
        // Solo pisamos el default si hay una preferencia guardada Y el negocio
        // sigue teniendo un logo propio cargado — si lo borró después, no
        // tiene sentido insistir en mostrar un logo que ya no existe.
        if (mc.qrLogo === "nuvio" || mc.qrLogo === "client") {
          setLogoChoice(mc.qrLogo);
        }
      })
      .catch(() => {}); // silencioso: el QR igual funciona con el default local
  }, [user]);

  async function persistLogoChoice(choice: "client" | "nuvio") {
    setLogoChoice(choice);
    try {
      const nextConfig = { ...menuConfig, qrLogo: choice };
      await updateMyBusiness({ menuConfig: nextConfig });
      setMenuConfig(nextConfig);
    } catch {
      // No molestamos con un toast de error acá: la elección ya se ve
      // reflejada en el QR de esta pantalla, solo no quedó guardada para
      // otras pantallas (ej. la tarjeta de QR del dashboard).
    }
  }

  // ── Theme-aware default QR colors (set once when theme is known) ──────────
  useEffect(() => {
    if (!defaultsSet.current && theme) {
      defaultsSet.current = true;
      if (theme === "light") {
        // Light mode: classic black QR on white (card preview shows as white card)
        setColor("#000000");
        setBgColor("#FFFFFF");
      }
      // Dark mode: keep defaults (#000000 / #FFFFFF — dark card preview is fine)
    }
  }, [theme]);

  const handleLogout = () => {
    ["nuvio_user","nuvio_token","nuvio_business_slug","nuvio_business_id","nuvio_business_name","nuvio_business_logo","nuvio_ai_chat"]
      .forEach((k) => localStorage.removeItem(k));
    sessionStorage.removeItem("nuvio_payment_alert_shown");
    router.replace("/login");
  };

  // ── Generar QR + composición con logo ────────────────────────────────────
  useEffect(() => {
    if (!slug) return;
    // ?src=qr viaja dentro del código impreso: es lo que después deja contar
    // los escaneos aparte de las visitas que llegan por link o redes.
    const publicUrl = `${window.location.origin}/m/${slug}?src=qr`;
    const px = QR_SIZES[size].px;

    const logoSrc = logoChoice === "client" && clientLogo ? clientLogo : "/nuvio-icon-100.png";

    generateRawQR(publicUrl, px, color, bgColor)
      .then(async (raw) => {
        setRawQrUrl(raw);
        const composed = await composeWithLogo(raw, px, bgColor, logoSrc);
        setFinalQrUrl(composed);
      })
      .catch(console.error);
  }, [slug, color, bgColor, size, logoChoice, clientLogo]);

  // ── Acciones ─────────────────────────────────────────────────────────────
  const handleDownloadPNG = () => {
    if (!finalQrUrl) return;
    const a = document.createElement("a");
    a.href = finalQrUrl;
    a.download = `qr-${slug}-${QR_SIZES[size].px}px.png`;
    a.click();
    notify.success(t("qr.downloaded_png"));
  };

  const handleDownloadSVG = async () => {
    if (!slug) return;
    try {
      // ?src=qr viaja dentro del código impreso: es lo que después deja contar
    // los escaneos aparte de las visitas que llegan por link o redes.
    const publicUrl = `${window.location.origin}/m/${slug}?src=qr`;
      const svg = await QRCode.toString(publicUrl, {
        type: "svg", errorCorrectionLevel: "H", margin: 2,
        width: QR_SIZES[size].px, color: { dark: color, light: bgColor },
      });
      const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
      const a = document.createElement("a");
      a.href = url; a.download = `qr-${slug}.svg`; a.click();
      URL.revokeObjectURL(url);
      notify.success(t("qr.downloaded_svg"));
    } catch { notify.error(t("qr.svg_error")); }
  };

  const handlePrint = () => {
    if (!finalQrUrl) return;
    const w = window.open("", "_blank");
    if (!w) { notify.error(t("qr.print_error")); return; }

    // ?src=qr viaja dentro del código impreso: es lo que después deja contar
    // los escaneos aparte de las visitas que llegan por link o redes.
    const publicUrl = `${window.location.origin}/m/${slug}?src=qr`;
    // Debajo del QR va la URL sin el parámetro: es la que alguien puede llegar
    // a tipear a mano, y ?src=qr ahí solo ensucia el cartel.
    const urlVisible = `${window.location.origin}/m/${slug}`;
    // Compute text colors based on card background (= color)
    const cardIsLight = isLightHex(color);
    const textColor = cardIsLight ? "#1e293b" : "#ffffff";
    const subTextColor = cardIsLight ? "rgba(30,41,59,0.6)" : "rgba(255,255,255,0.45)";
    const dividerColor = cardIsLight ? "rgba(0,0,0,0.12)" : "rgba(255,255,255,0.2)";

    w.document.write(`<!DOCTYPE html>
<html>
<head>
  <title>QR - ${businessName}</title>
  <style>
    * { margin:0; padding:0; box-sizing:border-box; }
    body {
      font-family: system-ui, -apple-system, sans-serif;
      display:flex; align-items:center; justify-content:center;
      min-height:100vh; background:#f0ece4;
    }
    .card {
      background:${color}; color:${textColor};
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
      text-transform:uppercase; color:${subTextColor};
      margin-bottom:1.875rem;
    }
    .qr-wrap {
      background:${bgColor}; padding:1.125rem;
      border-radius:1rem; display:inline-block; margin-bottom:1.875rem;
    }
    .qr-wrap img { display:block; width:260px; height:260px; }
    .divider {
      width:2.5rem; height:1.5px;
      background:${dividerColor};
      margin:0 auto 1.25rem; border-radius:2px;
    }
    .info { font-size:0.8125rem; line-height:1.8; color:${subTextColor}; }
    .url  { font-weight:800; font-size:0.875rem; color:${textColor}; word-break:break-all; }
    @media print { body { background:white; } .card { box-shadow:none; } }
  </style>
</head>
<body>
  <div class="card">
    <div class="biz-name">${businessName}</div>
    <div class="scan-label">${t("qr.scan_label")}</div>
    <div class="qr-wrap"><img src="${finalQrUrl}" alt="QR" /></div>
    <div class="divider"></div>
    <div class="info">
      ${t("qr.scan_instructions").replace("\n", "<br/>")}<br/>
      <span class="url">${urlVisible}</span><br/>
      ${t("qr.scan_or")}
    </div>
  </div>
  <script>window.onload = () => setTimeout(() => window.print(), 500);</script>
</body>
</html>`);
    w.document.close();
  };

  const handleCopyLink = async () => {
    const url = `${window.location.origin}/m/${slug}`;
    try { await navigator.clipboard.writeText(url); notify.success(t("qr.copy_link_success")); }
    catch { notify.error(t("qr.copy_link_error")); }
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    try {
      setUploadingLogo(true);
      const url = await uploadImage(file);

      await updateMyBusiness({ logo: url });
      localStorage.setItem("nuvio_business_logo", url);
      setClientLogo(url);
      persistLogoChoice("client");
      notify.success(t("qr.logo_upload_success"));
    } catch {
      notify.error(t("qr.logo_upload_error"));
    } finally {
      setUploadingLogo(false);
    }
  };

  if (!user || !slug) return null;

  const publicUrl = typeof window !== "undefined" ? `${window.location.origin}/m/${slug}` : "";

  // ── Computed styles for preview card ─────────────────────────────────────
  const cardIsLight = isLightHex(color);
  const cardTextColor = cardIsLight ? "#1e293b" : "#ffffff";
  const cardSubColor  = cardIsLight ? "rgba(30,41,59,0.55)" : "rgba(255,255,255,0.45)";
  const cardDivColor  = cardIsLight ? "rgba(0,0,0,0.12)" : "rgba(255,255,255,0.18)";

  // ── Theme-conditional classes ─────────────────────────────────────────────
  const backLinkClass = isLight
    ? "inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 shadow-sm transition-all"
    : "inline-flex items-center gap-2 rounded-xl border border-slate-700/60 bg-slate-900/60 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800 hover:border-slate-500 hover:text-slate-100 transition-all";

  const labelClass = isLight ? "block text-sm text-slate-600 mb-2" : "block text-sm text-slate-300 mb-2";

  const selectClass = isLight
    ? "w-full rounded-lg bg-white border border-slate-200 px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 shadow-sm"
    : "w-full rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500";

  const inputClass = isLight
    ? "h-10 w-20 rounded border border-slate-200 bg-white cursor-pointer"
    : "h-10 w-20 rounded border border-slate-700 bg-slate-800 cursor-pointer";

  const monoInputClass = isLight
    ? "flex-1 rounded-lg bg-white border border-slate-200 px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 font-mono shadow-sm"
    : "flex-1 rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500 font-mono";

  const presetBtnClass = isLight
    ? "px-3 py-1.5 text-xs rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:border-slate-300 shadow-sm transition-colors"
    : "px-3 py-1.5 text-xs rounded border border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800";

  const actionBtnSecondaryClass = isLight
    ? "w-full rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-50 shadow-sm transition-colors"
    : "w-full rounded-lg border border-slate-700 bg-slate-900 px-4 py-2.5 text-sm text-slate-200 hover:bg-slate-800 disabled:opacity-50";

  const infoLabelClass = isLight ? "text-slate-500" : "text-slate-400";
  const infoValueClass = isLight ? "text-slate-800 font-medium" : "text-slate-100 font-medium";
  const infoMonoClass  = isLight ? "mt-1 rounded-lg bg-slate-100 px-3 py-2 text-xs text-slate-700 font-mono break-all border border-slate-200" : "mt-1 rounded-lg bg-slate-800 px-3 py-2 text-xs text-slate-300 font-mono break-all";
  const tipsClass      = isLight ? "space-y-2 text-xs text-slate-500" : "space-y-2 text-xs text-slate-400";
  const sectionBorderClass = isLight ? "pb-2 border-b border-slate-200" : "pb-2 border-b border-slate-700/40";
  const exportSizeClass = isLight ? "text-center text-xs text-slate-400 mt-4" : "text-center text-xs text-slate-500 mt-4";

  return (
    <PageShell>
      <PageHeader
        title={t("qr.title")}
        subtitle={t("qr.subtitle")}
        user={user}
        onLogout={handleLogout}
      />

      <main className="space-y-8">
        <div className={sectionBorderClass}>
          <Link href="/dashboard" className={backLinkClass}>
            {t("common.back_dashboard")}
          </Link>
        </div>

        <div className="grid gap-6 md:grid-cols-2">

          {/* ── Izquierda: Personalización + Info ── */}
          <div className="space-y-6">
            <Card>
              <h2 className={`text-sm font-semibold mb-4 ${isLight ? "text-slate-800" : "text-slate-100"}`}>{t("qr.customization")}</h2>
              <div className="space-y-4">

                <div>
                  <label className={labelClass}>{t("qr.export_size")}</label>
                  <select
                    value={size}
                    onChange={(e) => setSize(e.target.value as QRSize)}
                    className={selectClass}
                  >
                    {Object.entries(QR_SIZES).map(([k, { label }]) => (
                      <option key={k} value={k}>{label}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className={labelClass}>{t("qr.color_label")}</label>
                  <div className="flex items-center gap-3">
                    <input type="color" value={color} onChange={(e) => setColor(e.target.value)}
                      className={inputClass} />
                    <input type="text" value={color} onChange={(e) => setColor(e.target.value)}
                      className={monoInputClass} />
                  </div>
                </div>

                <div>
                  <label className={labelClass}>{t("qr.bg_label")}</label>
                  <div className="flex items-center gap-3">
                    <input type="color" value={bgColor} onChange={(e) => setBgColor(e.target.value)}
                      className={inputClass} />
                    <input type="text" value={bgColor} onChange={(e) => setBgColor(e.target.value)}
                      className={monoInputClass} />
                  </div>
                </div>

                <div>
                  <label className={labelClass}>{t("qr.logo_label")}</label>

                  {clientLogo && (
                    <div className="flex gap-2 mb-2">
                      <button
                        type="button"
                        onClick={() => persistLogoChoice("client")}
                        className={`flex-1 flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-sm transition-colors ${
                          logoChoice === "client"
                            ? "border-indigo-500 bg-indigo-500/10 text-indigo-400"
                            : presetBtnClass
                        }`}
                      >
                        <img src={clientLogo} alt="" className="h-4 w-4 rounded object-cover" />
                        {t("qr.logo_client")}
                      </button>
                      <button
                        type="button"
                        onClick={() => persistLogoChoice("nuvio")}
                        className={`flex-1 flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-sm transition-colors ${
                          logoChoice === "nuvio"
                            ? "border-indigo-500 bg-indigo-500/10 text-indigo-400"
                            : presetBtnClass
                        }`}
                      >
                        <img src="/nuvio-icon-100.png" alt="" className="h-4 w-4 rounded object-cover" />
                        {t("qr.logo_nuvio")}
                      </button>
                    </div>
                  )}

                  <label className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-sm cursor-pointer transition-colors ${presetBtnClass} ${uploadingLogo ? "opacity-50 pointer-events-none" : ""}`}>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={handleLogoUpload}
                      disabled={uploadingLogo}
                    />
                    {uploadingLogo ? t("qr.logo_uploading") : clientLogo ? t("qr.logo_change") : t("qr.logo_upload")}
                  </label>
                  <p className={`mt-1.5 text-xs ${isLight ? "text-slate-400" : "text-slate-500"}`}>
                    {t("qr.logo_size_hint")}
                  </p>
                </div>

                <div>
                  <label className={labelClass}>{t("qr.presets")}</label>
                  <div className="flex flex-wrap gap-2">
                    {[
                      { label: t("qr.preset_classic"), c: "#000000", bg: "#FFFFFF" },
                      { label: t("qr.preset_indigo"),  c: "#4F46E5", bg: "#FFFFFF" },
                      { label: t("qr.preset_green"),   c: "#059669", bg: "#FFFFFF" },
                      { label: t("qr.preset_amber"),   c: "#92400E", bg: "#FFFBEB" },
                      { label: t("qr.preset_navy"),    c: "#0F2D52", bg: "#FFFFFF" },
                    ].map(({ label, c, bg }) => (
                      <button key={label} onClick={() => { setColor(c); setBgColor(bg); }}
                        className={presetBtnClass}>
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </Card>

            <Card>
              <h2 className={`text-sm font-semibold mb-3 ${isLight ? "text-slate-800" : "text-slate-100"}`}>{t("qr.info_title")}</h2>
              <div className="space-y-2 text-sm">
                <div>
                  <span className={infoLabelClass}>{t("qr.business_label")}</span>{" "}
                  <span className={infoValueClass}>{businessName}</span>
                </div>
                <div>
                  <span className={infoLabelClass}>{t("qr.slug_label")}</span>{" "}
                  <span className={`font-mono ${isLight ? "text-slate-800" : "text-slate-100"}`}>/m/{slug}</span>
                </div>
                <div>
                  <span className={infoLabelClass}>{t("qr.full_url_label")}</span>
                  <div className={infoMonoClass}>
                    {publicUrl}
                  </div>
                </div>
              </div>
            </Card>
          </div>

          {/* ── Derecha: Vista previa de tarjeta + Acciones ── */}
          <div className="space-y-6">
            <Card>
              <h2 className={`text-sm font-semibold mb-5 ${isLight ? "text-slate-800" : "text-slate-100"}`}>{t("qr.print_preview")}</h2>

              {/* Tarjeta estilo competencia */}
              <div className="flex justify-center">
                <div
                  className="rounded-2xl text-center shadow-2xl w-full max-w-85"
                  style={{ background: color, padding: "2.5rem 2.25rem 2.25rem", color: cardTextColor }}
                >
                  <p
                    className="font-black uppercase tracking-wide leading-tight"
                    style={{ fontSize: 22, marginBottom: 4 }}
                  >
                    {businessName}
                  </p>
                  <p style={{ fontSize: 10, letterSpacing: "0.22em", color: cardSubColor, textTransform: "uppercase", marginBottom: 20 }}>
                    {t("qr.scan_label")}
                  </p>

                  {/* QR con logo Nuvio */}
                  <div
                    className="inline-block rounded-xl"
                    style={{ background: bgColor, padding: 16, marginBottom: 20 }}
                  >
                    {finalQrUrl ? (
                      <img src={finalQrUrl} alt="QR" style={{ width: 232, height: 232, display: "block" }} />
                    ) : (
                      <div style={{ width: 232, height: 232, display: "flex", alignItems: "center", justifyContent: "center" }}>
                        <span style={{ fontSize: 12, opacity: 0.3, color: cardTextColor }}>{t("qr.generating")}</span>
                      </div>
                    )}
                  </div>

                  {/* Divisor */}
                  <div style={{ width: 36, height: 1.5, background: cardDivColor, margin: "0 auto 14px", borderRadius: 2 }} />

                  {/* Texto con la URL */}
                  <p style={{ fontSize: 12, color: cardSubColor, lineHeight: 1.75 }}>
                    {t("qr.scan_instructions").split("\n").map((line, i) => <span key={i}>{line}<br /></span>)}
                  </p>
                  <p style={{ fontSize: 11, fontWeight: 800, margin: "5px 0 4px", wordBreak: "break-all", color: cardTextColor }}>
                    {publicUrl}
                  </p>
                  <p style={{ fontSize: 11, color: cardSubColor }}>
                    {t("qr.scan_or")}
                  </p>
                </div>
              </div>

              <p className={exportSizeClass}>
                {t("qr.export_size_label")} {QR_SIZES[size].px}×{QR_SIZES[size].px}px
              </p>
            </Card>

            <Card>
              <h2 className={`text-sm font-semibold mb-4 ${isLight ? "text-slate-800" : "text-slate-100"}`}>{t("qr.actions_title")}</h2>
              <div className="space-y-2">
                <button onClick={handleDownloadPNG} disabled={!finalQrUrl}
                  className="w-full rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 px-4 py-2.5 text-sm font-medium text-white transition-colors">
                  {t("qr.download_png")}
                </button>
                <button onClick={handleDownloadSVG} disabled={!rawQrUrl}
                  className={actionBtnSecondaryClass}>
                  {t("qr.download_svg")}
                </button>
                <button onClick={handlePrint} disabled={!finalQrUrl}
                  className={actionBtnSecondaryClass}>
                  {t("qr.print")}
                </button>
                <button onClick={handleCopyLink}
                  className={actionBtnSecondaryClass}>
                  {t("qr.copy_link")}
                </button>
              </div>
            </Card>

            <Card>
              <h2 className={`text-sm font-semibold mb-3 ${isLight ? "text-slate-800" : "text-slate-100"}`}>{t("qr.tips_title")}</h2>
              <ul className={tipsClass}>
                <li>{t("qr.tip_1")}</li>
                <li>{t("qr.tip_2")}</li>
                <li>{t("qr.tip_3")}</li>
                <li>{t("qr.tip_4")}</li>
              </ul>
            </Card>
          </div>
        </div>
      </main>
    </PageShell>
  );
}
