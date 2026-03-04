"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { PageShell } from "@/components/layout/PageShell";
import { PageHeader } from "@/components/layout/PageHeader";
import { Card } from "@/components/ui/Card";
import { notify } from "@/lib/notify";
import QRCode from "qrcode";

type StoredUser = { name: string; email: string };
type QRSize = "small" | "medium" | "large" | "xlarge";

const QR_SIZES = {
  small:  { px: 256,  label: "Pequeño (256px)"      },
  medium: { px: 512,  label: "Mediano (512px)"       },
  large:  { px: 768,  label: "Grande (768px)"        },
  xlarge: { px: 1024, label: "Extra Grande (1024px)" },
};

// ── Helpers ───────────────────────────────────────────────────────────────────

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

/** Compone el QR con el logo Nuvio centrado usando canvas */
async function composeWithLogo(
  qrDataUrl: string,
  size: number,
  bgColor: string,
): Promise<string> {
  return new Promise((resolve) => {
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d")!;

    const qrImg = new Image();
    qrImg.onload = () => {
      ctx.drawImage(qrImg, 0, 0, size, size);

      const logo = new Image();
      logo.onload = () => {
        const logoSize = size * 0.13;         // logo = 13% del QR (compacto como competencia)
        const pad      = logoSize * 0.35;     // padding mínimo
        const r        = logoSize / 2 + pad;  // radio del círculo
        const cx = size / 2;
        const cy = size / 2;

        // Círculo de fondo pequeño y ajustado
        ctx.fillStyle = bgColor;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();

        // Logo centrado
        ctx.drawImage(logo, cx - logoSize / 2, cy - logoSize / 2, logoSize, logoSize);
        resolve(canvas.toDataURL("image/png"));
      };
      logo.onerror = () => resolve(qrDataUrl); // fallback sin logo
      logo.src = "/nuvio-icon-100.png";
    };
    qrImg.src = qrDataUrl;
  });
}

// ── Componente principal ──────────────────────────────────────────────────────

export default function QRPage() {
  const router = useRouter();

  const [user, setUser]                 = useState<StoredUser | null>(null);
  const [slug, setSlug]                 = useState("");
  const [businessName, setBusinessName] = useState("");

  const [color,   setColor]   = useState("#000000");
  const [bgColor, setBgColor] = useState("#FFFFFF");
  const [size,    setSize]    = useState<QRSize>("medium");

  const [rawQrUrl,   setRawQrUrl]   = useState(""); // QR puro
  const [finalQrUrl, setFinalQrUrl] = useState(""); // QR con logo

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
    } catch {
      router.replace("/login");
    }
  }, [router]);

  const handleLogout = () => {
    ["nuvio_user","nuvio_token","nuvio_business_slug","nuvio_business_id","nuvio_business_name"]
      .forEach((k) => localStorage.removeItem(k));
    router.push("/login");
  };

  // ── Generar QR + composición con logo ────────────────────────────────────
  useEffect(() => {
    if (!slug) return;
    const publicUrl = `${window.location.origin}/m/${slug}`;
    const px = QR_SIZES[size].px;

    generateRawQR(publicUrl, px, color, bgColor)
      .then(async (raw) => {
        setRawQrUrl(raw);
        const composed = await composeWithLogo(raw, px, bgColor);
        setFinalQrUrl(composed);
      })
      .catch(console.error);
  }, [slug, color, bgColor, size]);

  // ── Acciones ─────────────────────────────────────────────────────────────
  const handleDownloadPNG = () => {
    if (!finalQrUrl) return;
    const a = document.createElement("a");
    a.href = finalQrUrl;
    a.download = `qr-${slug}-${QR_SIZES[size].px}px.png`;
    a.click();
    notify.success("QR descargado ✅");
  };

  const handleDownloadSVG = async () => {
    if (!slug) return;
    try {
      const publicUrl = `${window.location.origin}/m/${slug}`;
      const svg = await QRCode.toString(publicUrl, {
        type: "svg", errorCorrectionLevel: "H", margin: 2,
        width: QR_SIZES[size].px, color: { dark: color, light: bgColor },
      });
      const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
      const a = document.createElement("a");
      a.href = url; a.download = `qr-${slug}.svg`; a.click();
      URL.revokeObjectURL(url);
      notify.success("SVG descargado ✅");
    } catch { notify.error("Error descargando SVG"); }
  };

  const handlePrint = () => {
    if (!finalQrUrl) return;
    const w = window.open("", "_blank");
    if (!w) { notify.error("No se pudo abrir ventana de impresión"); return; }

    const publicUrl = `${window.location.origin}/m/${slug}`;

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
      background:${color}; color:#fff;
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
      background:${bgColor}; padding:1.125rem;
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
    <div class="scan-label">Escaneá el código QR</div>
    <div class="qr-wrap"><img src="${finalQrUrl}" alt="QR" /></div>
    <div class="divider"></div>
    <div class="info">
      Ingresá a nuestro Menú Digital<br/>
      visitando<br/>
      <span class="url">${publicUrl}</span><br/>
      o escaneando el código desde tu celular
    </div>
  </div>
  <script>window.onload = () => setTimeout(() => window.print(), 500);</script>
</body>
</html>`);
    w.document.close();
  };

  const handleCopyLink = async () => {
    const url = `${window.location.origin}/m/${slug}`;
    try { await navigator.clipboard.writeText(url); notify.success("Link copiado ✅"); }
    catch { notify.error("No se pudo copiar el link"); }
  };

  if (!user || !slug) return null;

  const publicUrl = typeof window !== "undefined" ? `${window.location.origin}/m/${slug}` : "";

  return (
    <PageShell>
      <PageHeader
        title="QR del Menú"
        subtitle="Generá, personalizá y descargá el código QR de tu menú digital"
        user={user}
        onLogout={handleLogout}
      />

      <main className="space-y-8">
        <div className="pb-2 border-b border-slate-700/40">
          <Link href="/dashboard" className="inline-flex items-center gap-2 rounded-xl border border-slate-700/60 bg-slate-900/60 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800 hover:border-slate-500 hover:text-slate-100 transition-all">
            🏠 Volver al Dashboard
          </Link>
        </div>

        <div className="grid gap-6 md:grid-cols-2">

          {/* ── Izquierda: Personalización + Info ── */}
          <div className="space-y-6">
            <Card>
              <h2 className="text-sm font-semibold text-slate-100 mb-4">Personalización</h2>
              <div className="space-y-4">

                <div>
                  <label className="block text-sm text-slate-300 mb-2">Tamaño de exportación</label>
                  <select
                    value={size}
                    onChange={(e) => setSize(e.target.value as QRSize)}
                    className="w-full rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500"
                  >
                    {Object.entries(QR_SIZES).map(([k, { label }]) => (
                      <option key={k} value={k}>{label}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm text-slate-300 mb-2">Color del QR</label>
                  <div className="flex items-center gap-3">
                    <input type="color" value={color} onChange={(e) => setColor(e.target.value)}
                      className="h-10 w-20 rounded border border-slate-700 bg-slate-800 cursor-pointer" />
                    <input type="text" value={color} onChange={(e) => setColor(e.target.value)}
                      className="flex-1 rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500 font-mono" />
                  </div>
                </div>

                <div>
                  <label className="block text-sm text-slate-300 mb-2">Color de fondo</label>
                  <div className="flex items-center gap-3">
                    <input type="color" value={bgColor} onChange={(e) => setBgColor(e.target.value)}
                      className="h-10 w-20 rounded border border-slate-700 bg-slate-800 cursor-pointer" />
                    <input type="text" value={bgColor} onChange={(e) => setBgColor(e.target.value)}
                      className="flex-1 rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500 font-mono" />
                  </div>
                </div>

                <div>
                  <label className="block text-sm text-slate-300 mb-2">Presets rápidos</label>
                  <div className="flex flex-wrap gap-2">
                    {[
                      { label: "Clásico", c: "#000000", bg: "#FFFFFF" },
                      { label: "Índigo",  c: "#4F46E5", bg: "#FFFFFF" },
                      { label: "Verde",   c: "#059669", bg: "#FFFFFF" },
                      { label: "Ámbar",   c: "#92400E", bg: "#FFFBEB" },
                      { label: "Marino",  c: "#0F2D52", bg: "#FFFFFF" },
                    ].map(({ label, c, bg }) => (
                      <button key={label} onClick={() => { setColor(c); setBgColor(bg); }}
                        className="px-3 py-1.5 text-xs rounded border border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800">
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </Card>

            <Card>
              <h2 className="text-sm font-semibold text-slate-100 mb-3">Información</h2>
              <div className="space-y-2 text-sm">
                <div>
                  <span className="text-slate-400">Negocio:</span>{" "}
                  <span className="text-slate-100 font-medium">{businessName}</span>
                </div>
                <div>
                  <span className="text-slate-400">Slug:</span>{" "}
                  <span className="text-slate-100 font-mono">/m/{slug}</span>
                </div>
                <div>
                  <span className="text-slate-400">URL completa:</span>
                  <div className="mt-1 rounded-lg bg-slate-800 px-3 py-2 text-xs text-slate-300 font-mono break-all">
                    {publicUrl}
                  </div>
                </div>
              </div>
            </Card>
          </div>

          {/* ── Derecha: Vista previa de tarjeta + Acciones ── */}
          <div className="space-y-6">
            <Card>
              <h2 className="text-sm font-semibold text-slate-100 mb-5">Vista previa de impresión</h2>

              {/* Tarjeta estilo competencia */}
              <div className="flex justify-center">
                <div
                  className="rounded-2xl text-white text-center shadow-2xl w-full max-w-85"
                  style={{ background: color, padding: "2.5rem 2.25rem 2.25rem" }}
                >
                  <p
                    className="font-black uppercase tracking-wide leading-tight"
                    style={{ fontSize: 22, marginBottom: 4 }}
                  >
                    {businessName}
                  </p>
                  <p style={{ fontSize: 10, letterSpacing: "0.22em", opacity: 0.45, textTransform: "uppercase", marginBottom: 20 }}>
                    Escaneá el código QR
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
                        <span style={{ fontSize: 12, opacity: 0.3, color: color }}>Generando...</span>
                      </div>
                    )}
                  </div>

                  {/* Divisor */}
                  <div style={{ width: 36, height: 1.5, background: "rgba(255,255,255,0.18)", margin: "0 auto 14px", borderRadius: 2 }} />

                  {/* Texto con la URL */}
                  <p style={{ fontSize: 12, opacity: 0.7, lineHeight: 1.75 }}>
                    Ingresá a nuestro Menú Digital<br />
                    visitando
                  </p>
                  <p style={{ fontSize: 11, fontWeight: 800, margin: "5px 0 4px", wordBreak: "break-all", opacity: 0.92 }}>
                    {publicUrl}
                  </p>
                  <p style={{ fontSize: 11, opacity: 0.45 }}>
                    o escaneando el código desde tu celular
                  </p>
                </div>
              </div>

              <p className="text-center text-xs text-slate-500 mt-4">
                Exportación: {QR_SIZES[size].px}×{QR_SIZES[size].px}px
              </p>
            </Card>

            <Card>
              <h2 className="text-sm font-semibold text-slate-100 mb-4">Acciones</h2>
              <div className="space-y-2">
                <button onClick={handleDownloadPNG} disabled={!finalQrUrl}
                  className="w-full rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 px-4 py-2.5 text-sm font-medium text-white">
                  📥 Descargar PNG
                </button>
                <button onClick={handleDownloadSVG} disabled={!rawQrUrl}
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-4 py-2.5 text-sm text-slate-200 hover:bg-slate-800 disabled:opacity-50">
                  📥 Descargar SVG
                </button>
                <button onClick={handlePrint} disabled={!finalQrUrl}
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-4 py-2.5 text-sm text-slate-200 hover:bg-slate-800 disabled:opacity-50">
                  🖨️ Imprimir QR
                </button>
                <button onClick={handleCopyLink}
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-4 py-2.5 text-sm text-slate-200 hover:bg-slate-800">
                  🔗 Copiar link del menú
                </button>
              </div>
            </Card>

            <Card>
              <h2 className="text-sm font-semibold text-slate-100 mb-3">💡 Tips</h2>
              <ul className="space-y-2 text-xs text-slate-400">
                <li>• El logo Nuvio se incrusta automáticamente en el centro del QR</li>
                <li>• El QR clásico negro/blanco tiene mejor compatibilidad de escaneo</li>
                <li>• El SVG es ideal para impresiones grandes sin pérdida de calidad</li>
                <li>• Probá el QR con varios celulares antes de imprimir en cantidad</li>
              </ul>
            </Card>
          </div>
        </div>
      </main>
    </PageShell>
  );
}
