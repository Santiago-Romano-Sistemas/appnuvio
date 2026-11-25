// services/email.service.js
import { Resend } from "resend";

const resend = new Resend(process.env.RESEND_API_KEY);
const FROM = "Nuvio Studio <noreply@nuviostudio.com>";

const baseStyle = `
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  background: #0f172a;
  color: #e2e8f0;
  margin: 0;
  padding: 0;
`;

function emailWrapper(content) {
  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8"/>
  <meta name="viewport" content="width=device-width,initial-scale=1.0"/>
</head>
<body style="margin:0;padding:0;background-color:#060d1a;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#060d1a;padding:40px 16px;">
    <tr><td align="center">
      <table width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;">

        <!-- Header / Logo -->
        <tr>
          <td style="padding-bottom:28px;" align="center">
            <table cellpadding="0" cellspacing="0">
              <tr>
                <td style="padding-right:10px;vertical-align:middle;">
                  <img src="https://app.nuviostudio.com/nuvio-icon.png" alt="Nuvio" width="36" height="36"
                    style="border-radius:10px;display:block;" />
                </td>
                <td style="vertical-align:middle;">
                  <span style="font-size:18px;font-weight:700;color:#f8fafc;letter-spacing:-0.03em;">Nuvio Studio</span>
                </td>
              </tr>
            </table>
          </td>
        </tr>

        <!-- Card -->
        <tr>
          <td style="background:#0f1c2e;border-radius:20px;border:1px solid #1e3a5f;overflow:hidden;">
            <!-- Top accent bar -->
            <div style="height:4px;background:linear-gradient(to right,#4f46e5,#7c3aed,#a855f7);"></div>
            <table width="100%" cellpadding="0" cellspacing="0">
              <tr><td style="padding:36px 40px;">
                ${content}
              </td></tr>
            </table>
          </td>
        </tr>

        <!-- Footer -->
        <tr>
          <td style="padding-top:24px;" align="center">
            <p style="margin:0;font-size:12px;color:#334155;">
              © ${new Date().getFullYear()} Nuvio Studio &nbsp;·&nbsp;
              <a href="https://nuviostudio.com" style="color:#4f46e5;text-decoration:none;">nuviostudio.com</a>
            </p>
            <p style="margin:6px 0 0;font-size:11px;color:#1e3a5f;">Este es un correo automático, por favor no respondas.</p>
          </td>
        </tr>

      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

const planLabel = { BASICO: "Básico", PROFESIONAL: "Profesional", PREMIUM: "Premium" };

// ── Bienvenida (al registrarse) ────────────────────────────────────────────
export async function sendWelcomeEmail({ to, name, businessName, plan }) {
  const html = emailWrapper(`
    <!-- Greeting -->
    <p style="margin:0 0 4px;font-size:13px;color:#4f46e5;font-weight:600;text-transform:uppercase;letter-spacing:0.08em;">Bienvenido</p>
    <h1 style="margin:0 0 12px;font-size:26px;font-weight:800;color:#f8fafc;letter-spacing:-0.03em;line-height:1.2;">
      ¡Hola, ${name}! 🎉
    </h1>
    <p style="margin:0 0 28px;font-size:15px;color:#94a3b8;line-height:1.7;">
      Tu cuenta en <strong style="color:#e2e8f0;">Nuvio Studio</strong> fue creada correctamente.
      Solo falta un paso: completar el pago para activar tu menú digital y empezar a recibir pedidos.
    </p>

    <!-- Business + Plan info -->
    <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:28px;">
      <tr>
        <td width="50%" style="padding-right:8px;">
          <div style="background:#0a1628;border-radius:12px;border:1px solid #1e3a5f;padding:16px 18px;">
            <p style="margin:0 0 4px;font-size:11px;color:#475569;text-transform:uppercase;letter-spacing:0.08em;">Negocio</p>
            <p style="margin:0;font-size:15px;font-weight:700;color:#e2e8f0;">${businessName}</p>
          </div>
        </td>
        <td width="50%" style="padding-left:8px;">
          <div style="background:#0a1628;border-radius:12px;border:1px solid #1e3a5f;padding:16px 18px;">
            <p style="margin:0 0 4px;font-size:11px;color:#475569;text-transform:uppercase;letter-spacing:0.08em;">Plan</p>
            <p style="margin:0;font-size:15px;font-weight:700;color:#818cf8;">${planLabel[plan] || plan}</p>
          </div>
        </td>
      </tr>
    </table>

    <!-- CTA -->
    <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:24px;">
      <tr>
        <td align="center">
          <a href="https://app.nuviostudio.com/dashboard/subscription"
             style="display:inline-block;background:linear-gradient(135deg,#4f46e5 0%,#7c3aed 100%);color:#ffffff;font-weight:700;font-size:15px;padding:15px 36px;border-radius:12px;text-decoration:none;letter-spacing:-0.01em;">
            Activar mi plan →
          </a>
        </td>
      </tr>
    </table>

    <!-- Divider -->
    <div style="height:1px;background:#1e3a5f;margin-bottom:20px;"></div>

    <!-- Features -->
    <p style="margin:0 0 12px;font-size:13px;color:#64748b;">Con tu plan tenés acceso a:</p>
    <table width="100%" cellpadding="0" cellspacing="0">
      <tr>
        <td style="padding-bottom:8px;">
          <span style="color:#4f46e5;font-weight:700;font-size:14px;">✓</span>
          <span style="font-size:13px;color:#94a3b8;margin-left:8px;">Menú digital con link y código QR</span>
        </td>
      </tr>
      <tr>
        <td style="padding-bottom:8px;">
          <span style="color:#4f46e5;font-weight:700;font-size:14px;">✓</span>
          <span style="font-size:13px;color:#94a3b8;margin-left:8px;">Reseñas de clientes</span>
        </td>
      </tr>
      <tr>
        <td>
          <span style="color:#4f46e5;font-weight:700;font-size:14px;">✓</span>
          <span style="font-size:13px;color:#94a3b8;margin-left:8px;">Panel de administración completo</span>
        </td>
      </tr>
    </table>
  `);

  await resend.emails.send({ from: FROM, to, subject: `¡Bienvenido a Nuvio Studio, ${name}!`, html });
}

// ── Suscripción activada (webhook MP) ──────────────────────────────────────
export async function sendSubscriptionActiveEmail({ to, name, plan, cycle }) {
  const cycleLabel = cycle === "annual" ? "Anual" : "Mensual";
  const html = emailWrapper(`
    <div style="text-align:center;margin-bottom:24px;">
      <div style="display:inline-flex;align-items:center;justify-content:center;width:56px;height:56px;background:rgba(16,185,129,0.15);border-radius:50%;border:2px solid rgba(16,185,129,0.3);">
        <span style="font-size:26px;">✅</span>
      </div>
    </div>
    <h1 style="font-size:22px;font-weight:800;color:#fff;margin:0 0 8px;text-align:center;">
      ¡Tu suscripción está activa!
    </h1>
    <p style="color:#94a3b8;font-size:14px;margin:0 0 24px;line-height:1.6;text-align:center;">
      Hola ${name}, tu pago fue procesado correctamente. Ya podés usar todas las funciones de tu plan.
    </p>
    <div style="background:#0f172a;border-radius:12px;border:1px solid #334155;padding:16px 20px;margin-bottom:24px;">
      <div style="display:flex;justify-content:space-between;margin-bottom:8px;">
        <span style="font-size:13px;color:#64748b;">Plan</span>
        <span style="font-size:13px;font-weight:600;color:#e2e8f0;">${planLabel[plan] || plan}</span>
      </div>
      <div style="display:flex;justify-content:space-between;">
        <span style="font-size:13px;color:#64748b;">Ciclo</span>
        <span style="font-size:13px;font-weight:600;color:#e2e8f0;">${cycleLabel}</span>
      </div>
    </div>
    <a href="https://app.nuviostudio.com/dashboard"
       style="display:block;text-align:center;background:#059669;color:#fff;font-weight:700;font-size:14px;padding:14px;border-radius:12px;text-decoration:none;">
      Ir al Dashboard →
    </a>
  `);

  await resend.emails.send({ from: FROM, to, subject: "Tu suscripción de Nuvio Studio está activa ✅", html });
}

// ── Nuvio Links: bienvenida (al crear la LinkPage) ────────────────────────
export async function sendLinksWelcomeEmail({ to, name, linkPageSlug }) {
  const publicUrl = `https://app.nuviostudio.com/l/${linkPageSlug}`;
  const html = emailWrapper(`
    <p style="margin:0 0 4px;font-size:13px;color:#8b5cf6;font-weight:600;text-transform:uppercase;letter-spacing:0.08em;">Nuvio Links</p>
    <h1 style="margin:0 0 12px;font-size:26px;font-weight:800;color:#f8fafc;letter-spacing:-0.03em;line-height:1.2;">
      ¡Tu página está online, ${name}! 🔗
    </h1>
    <p style="margin:0 0 24px;font-size:14px;color:#94a3b8;line-height:1.7;">
      Tu página tipo Linktree ya se puede compartir. Ahora agregale tus bloques: links, videos de YouTube, reels de Instagram y playlists de Spotify.
    </p>

    <div style="background:#0a1628;border-radius:12px;border:1px solid #1e3a5f;padding:16px 20px;margin-bottom:24px;text-align:center;">
      <p style="margin:0 0 6px;font-size:11px;color:#475569;text-transform:uppercase;letter-spacing:0.08em;">Tu link público</p>
      <p style="margin:0;font-size:14px;font-weight:700;color:#a78bfa;font-family:ui-monospace,monospace;word-break:break-all;">${publicUrl}</p>
    </div>

    <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:8px;">
      <tr><td align="center">
        <a href="https://app.nuviostudio.com/links/dashboard"
           style="display:inline-block;background:linear-gradient(135deg,#8b5cf6 0%,#a855f7 100%);color:#ffffff;font-weight:700;font-size:14px;padding:13px 32px;border-radius:12px;text-decoration:none;">
          Editar mi página →
        </a>
      </td></tr>
    </table>

    <p style="margin:14px 0 0;font-size:11px;color:#64748b;text-align:center;">
      Arrancás en el plan FREE. Cuando quieras más bloques o funciones premium, upgradeás sin perder nada.
    </p>
  `);

  await resend.emails.send({ from: FROM, to, subject: "¡Tu Nuvio Links está online! 🔗", html });
}

// ── Nuvio Links: suscripción activada ──────────────────────────────────────
export async function sendLinksSubscriptionActiveEmail({ to, name, plan, cycle }) {
  const cycleLabel = cycle === "annual" ? "Anual" : "Mensual";
  const planLabel = { FREE: "Free", PRO: "Pro", BUSINESS: "Business" }[plan] || plan;
  const html = emailWrapper(`
    <div style="text-align:center;margin-bottom:24px;">
      <div style="display:inline-flex;align-items:center;justify-content:center;width:56px;height:56px;background:rgba(139,92,246,0.15);border-radius:50%;border:2px solid rgba(139,92,246,0.3);">
        <span style="font-size:26px;">🚀</span>
      </div>
    </div>
    <h1 style="font-size:22px;font-weight:800;color:#fff;margin:0 0 8px;text-align:center;">
      Plan ${planLabel} activado
    </h1>
    <p style="color:#94a3b8;font-size:14px;margin:0 0 24px;line-height:1.6;text-align:center;">
      Hola ${name}, tu suscripción de Nuvio Links ya está activa. Podés usar todas las funciones del plan.
    </p>
    <div style="background:#0f172a;border-radius:12px;border:1px solid #334155;padding:16px 20px;margin-bottom:24px;">
      <div style="display:flex;justify-content:space-between;margin-bottom:8px;">
        <span style="font-size:13px;color:#64748b;">Plan</span>
        <span style="font-size:13px;font-weight:600;color:#a78bfa;">${planLabel}</span>
      </div>
      <div style="display:flex;justify-content:space-between;">
        <span style="font-size:13px;color:#64748b;">Ciclo</span>
        <span style="font-size:13px;font-weight:600;color:#e2e8f0;">${cycleLabel}</span>
      </div>
    </div>
    <a href="https://app.nuviostudio.com/links/dashboard"
       style="display:block;text-align:center;background:#8b5cf6;color:#fff;font-weight:700;font-size:14px;padding:14px;border-radius:12px;text-decoration:none;">
      Ir al editor →
    </a>
  `);

  await resend.emails.send({ from: FROM, to, subject: `Nuvio Links — Plan ${planLabel} activado ✅`, html });
}

// ── Nuvio Links: suscripción cancelada ─────────────────────────────────────
export async function sendLinksSubscriptionCancelledEmail({ to, name, plan }) {
  const planLabel = { FREE: "Free", PRO: "Pro", BUSINESS: "Business" }[plan] || plan;
  const html = emailWrapper(`
    <div style="text-align:center;margin-bottom:24px;">
      <div style="display:inline-flex;align-items:center;justify-content:center;width:56px;height:56px;background:rgba(239,68,68,0.12);border-radius:50%;border:2px solid rgba(239,68,68,0.25);">
        <span style="font-size:26px;">⚠️</span>
      </div>
    </div>
    <h1 style="font-size:22px;font-weight:800;color:#fff;margin:0 0 8px;text-align:center;">
      Nuvio Links cancelada
    </h1>
    <p style="color:#94a3b8;font-size:14px;margin:0 0 24px;line-height:1.6;text-align:center;">
      Hola ${name}, tu plan <strong style="color:#e2e8f0;">${planLabel}</strong> fue cancelado.
      Tu acceso se mantiene hasta el final del período abonado.
    </p>
    <a href="https://app.nuviostudio.com/links/subscription"
       style="display:block;text-align:center;background:#8b5cf6;color:#fff;font-weight:700;font-size:14px;padding:14px;border-radius:12px;text-decoration:none;">
      Reactivar →
    </a>
  `);

  await resend.emails.send({ from: FROM, to, subject: "Tu Nuvio Links fue cancelada", html });
}

// ── Factura electrónica emitida (Factura C) ───────────────────────────────
export async function sendInvoiceEmittedEmail({ to, name, invoice, viewUrl, productName = "Nuvio Studio" }) {
  const numeroFmt = `${String(invoice.puntoVenta ?? 0).padStart(5, "0")}-${String(invoice.numeroComprobante ?? 0).padStart(8, "0")}`;
  const amountFmt = new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: invoice.currency || "ARS",
    minimumFractionDigits: 2,
  }).format(Number(invoice.amount));
  const dateFmt = new Date(invoice.emittedAt || Date.now()).toLocaleDateString("es-AR", {
    day: "2-digit", month: "long", year: "numeric",
  });

  const html = emailWrapper(`
    <p style="margin:0 0 4px;font-size:13px;color:#4f46e5;font-weight:600;text-transform:uppercase;letter-spacing:0.08em;">Factura emitida</p>
    <h1 style="margin:0 0 12px;font-size:24px;font-weight:800;color:#f8fafc;letter-spacing:-0.03em;line-height:1.2;">
      Tu Factura C está lista 🧾
    </h1>
    <p style="margin:0 0 24px;font-size:14px;color:#94a3b8;line-height:1.7;">
      Hola ${name}, emitimos la factura correspondiente al cobro de tu suscripción de ${productName}.
    </p>

    <table width="100%" cellpadding="0" cellspacing="0" style="background:#0a1628;border-radius:12px;border:1px solid #1e3a5f;margin-bottom:24px;">
      <tr><td style="padding:18px 20px;">
        <table width="100%" cellpadding="0" cellspacing="0">
          <tr>
            <td style="padding:6px 0;font-size:12px;color:#64748b;">Comprobante</td>
            <td style="padding:6px 0;font-size:13px;font-weight:700;color:#e2e8f0;text-align:right;font-family:ui-monospace,monospace;">Factura C ${numeroFmt}</td>
          </tr>
          <tr>
            <td style="padding:6px 0;font-size:12px;color:#64748b;">Fecha</td>
            <td style="padding:6px 0;font-size:13px;color:#e2e8f0;text-align:right;">${dateFmt}</td>
          </tr>
          <tr>
            <td style="padding:6px 0;font-size:12px;color:#64748b;">Importe</td>
            <td style="padding:6px 0;font-size:15px;font-weight:700;color:#818cf8;text-align:right;">${amountFmt}</td>
          </tr>
          ${invoice.cae ? `
          <tr>
            <td style="padding:6px 0;font-size:12px;color:#64748b;">CAE</td>
            <td style="padding:6px 0;font-size:12px;color:#e2e8f0;text-align:right;font-family:ui-monospace,monospace;">${invoice.cae}</td>
          </tr>` : ""}
        </table>
      </td></tr>
    </table>

    <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:8px;">
      <tr><td align="center">
        <a href="${viewUrl}"
           style="display:inline-block;background:linear-gradient(135deg,#4f46e5 0%,#7c3aed 100%);color:#ffffff;font-weight:700;font-size:14px;padding:13px 30px;border-radius:12px;text-decoration:none;">
          Ver / Descargar factura →
        </a>
      </td></tr>
    </table>

    <p style="margin:16px 0 0;font-size:11px;color:#64748b;text-align:center;line-height:1.6;">
      Desde ese enlace podés imprimir o guardar como PDF. Conservala 10 años según la normativa AFIP.
    </p>
  `);

  await resend.emails.send({ from: FROM, to, subject: `Factura C ${numeroFmt} — ${productName}`, html });
}

// ── Suscripción cancelada ──────────────────────────────────────────────────
export async function sendSubscriptionCancelledEmail({ to, name, plan }) {
  const html = emailWrapper(`
    <div style="text-align:center;margin-bottom:24px;">
      <div style="display:inline-flex;align-items:center;justify-content:center;width:56px;height:56px;background:rgba(239,68,68,0.12);border-radius:50%;border:2px solid rgba(239,68,68,0.25);">
        <span style="font-size:26px;">⚠️</span>
      </div>
    </div>
    <h1 style="font-size:22px;font-weight:800;color:#fff;margin:0 0 8px;text-align:center;">
      Tu suscripción fue cancelada
    </h1>
    <p style="color:#94a3b8;font-size:14px;margin:0 0 24px;line-height:1.6;text-align:center;">
      Hola ${name}, tu plan <strong style="color:#e2e8f0;">${planLabel[plan] || plan}</strong> fue cancelado.
      Tu acceso se mantiene hasta el final del período abonado.
    </p>
    <a href="https://app.nuviostudio.com/dashboard/subscription"
       style="display:block;text-align:center;background:#4f46e5;color:#fff;font-weight:700;font-size:14px;padding:14px;border-radius:12px;text-decoration:none;">
      Reactivar suscripción →
    </a>
    <p style="font-size:12px;color:#475569;text-align:center;margin-top:16px;">
      Si cancelaste por error, podés volver a suscribirte en cualquier momento.
    </p>
  `);

  await resend.emails.send({ from: FROM, to, subject: "Tu suscripción de Nuvio Studio fue cancelada", html });
}

// ── Módulo Carteles (QR + NFC): PIN de activación / recupero ──────────────
export async function sendCartelPinEmail({ to, codigo, pin, negocio }) {
  const front = process.env.FRONTEND_PUBLIC_URL || "https://app.nuviostudio.com";
  const html = emailWrapper(`
    <p style="margin:0 0 4px;font-size:13px;color:#4f46e5;font-weight:600;text-transform:uppercase;letter-spacing:0.08em;">Tu cartel</p>
    <h1 style="margin:0 0 12px;font-size:24px;font-weight:800;color:#f8fafc;letter-spacing:-0.03em;line-height:1.2;">
      Este es tu PIN de acceso 🔑
    </h1>
    <p style="margin:0 0 24px;font-size:15px;color:#94a3b8;line-height:1.7;">
      Guardalo: lo vas a necesitar para volver a cambiar el link de tu cartel${negocio ? ` de <strong style="color:#e2e8f0;">${negocio}</strong>` : ""} cuando quieras.
    </p>

    <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:24px;">
      <tr>
        <td style="background:#0a1628;border-radius:12px;border:1px solid #1e3a5f;padding:20px;text-align:center;">
          <p style="margin:0 0 6px;font-size:11px;color:#475569;text-transform:uppercase;letter-spacing:0.08em;">Código de tu cartel</p>
          <p style="margin:0 0 16px;font-size:18px;font-weight:700;color:#94a3b8;font-family:monospace;letter-spacing:0.1em;">${codigo}</p>
          <p style="margin:0 0 6px;font-size:11px;color:#475569;text-transform:uppercase;letter-spacing:0.08em;">Tu PIN</p>
          <p style="margin:0;font-size:32px;font-weight:800;color:#818cf8;letter-spacing:0.15em;font-family:monospace;">${pin}</p>
        </td>
      </tr>
    </table>

    <table width="100%" cellpadding="0" cellspacing="0">
      <tr>
        <td align="center">
          <a href="${front}/mi-cartel?c=${codigo}"
             style="display:inline-block;background:linear-gradient(135deg,#4f46e5 0%,#7c3aed 100%);color:#ffffff;font-weight:700;font-size:15px;padding:15px 36px;border-radius:12px;text-decoration:none;letter-spacing:-0.01em;">
            Cambiar mi link →
          </a>
        </td>
      </tr>
    </table>
  `);

  await resend.emails.send({ from: FROM, to, subject: `Tu PIN para el cartel ${codigo}`, html });
}


// ── Pedido nuevo: aviso al negocio ──────────────────────────────────────────
// El contenido del pedido lo escribe el cliente en el menú público: todo se
// escapa antes de meterlo en el HTML.
const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

export async function sendNewOrderEmail({ to, businessName, number, items, total, symbol = "$", mode, note, customer }) {
  const money = (n) => `${esc(symbol)} ${new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 }).format(n)}`;
  const qtyFmt = (q) => { const v = q / 100; return v === Math.floor(v) ? String(v) : v.toLocaleString("es-AR", { maximumFractionDigits: 2 }); };
  const row = (left, right, strong = false) => `
    <tr>
      <td style="padding:6px 0;font-size:13px;color:#cbd5e1;">${left}</td>
      <td style="padding:6px 0;font-size:13px;color:${strong ? "#818cf8" : "#e2e8f0"};font-weight:${strong ? 700 : 500};text-align:right;white-space:nowrap;">${right}</td>
    </tr>`;

  const itemsHtml = items
    .map((i) => row(`${qtyFmt(i.qty)} × ${esc(i.nameSnapshot)}`, i.priceSnapshot == null ? "" : money((i.qty / 100) * i.priceSnapshot)))
    .join("");
  const customerHtml = (customer || [])
    .map((f) => row(`<span style="color:#64748b;">${esc(f.label)}</span>`, esc(f.value)))
    .join("");

  const html = emailWrapper(`
    <p style="margin:0 0 4px;font-size:13px;color:#4f46e5;font-weight:600;text-transform:uppercase;letter-spacing:0.08em;">${esc(businessName)}</p>
    <h1 style="margin:0 0 20px;font-size:24px;font-weight:800;color:#f8fafc;letter-spacing:-0.03em;line-height:1.2;">
      Nuevo pedido #${number} 🛎️
    </h1>

    <table width="100%" cellpadding="0" cellspacing="0" style="background:#0a1628;border-radius:12px;border:1px solid #1e3a5f;margin-bottom:20px;">
      <tr><td style="padding:16px 20px;">
        <table width="100%" cellpadding="0" cellspacing="0">
          ${itemsHtml}
          <tr><td colspan="2" style="border-top:1px solid #1e3a5f;padding-top:6px;"></td></tr>
          ${row("<strong>Total</strong>", money(total), true)}
        </table>
      </td></tr>
    </table>

    ${mode || note || customerHtml ? `
    <table width="100%" cellpadding="0" cellspacing="0" style="background:#0a1628;border-radius:12px;border:1px solid #1e3a5f;margin-bottom:24px;">
      <tr><td style="padding:16px 20px;">
        <table width="100%" cellpadding="0" cellspacing="0">
          ${mode ? row('<span style="color:#64748b;">Modalidad</span>', esc(mode)) : ""}
          ${customerHtml}
        </table>
        ${note ? `<p style="margin:10px 0 0;font-size:13px;color:#cbd5e1;line-height:1.5;"><span style="color:#64748b;">Nota:</span> ${esc(note)}</p>` : ""}
      </td></tr>
    </table>` : ""}

    <table width="100%" cellpadding="0" cellspacing="0">
      <tr><td align="center">
        <a href="https://app.nuviostudio.com/dashboard/orders"
           style="display:inline-block;background:linear-gradient(135deg,#4f46e5 0%,#7c3aed 100%);color:#ffffff;font-weight:700;font-size:14px;padding:13px 30px;border-radius:12px;text-decoration:none;">
          Ver pedidos →
        </a>
      </td></tr>
    </table>
  `);

  await resend.emails.send({ from: FROM, to, subject: `🛎️ Nuevo pedido #${number} — ${String(businessName).slice(0, 80)}`, html });
}

// ── Cambio de email: código a la dirección NUEVA ─────────────────────────────
export async function sendEmailChangeCode({ to, name, code }) {
  const html = emailWrapper(`
    <p style="margin:0 0 4px;font-size:13px;color:#4f46e5;font-weight:600;text-transform:uppercase;letter-spacing:0.08em;">Tu cuenta</p>
    <h1 style="margin:0 0 12px;font-size:24px;font-weight:800;color:#f8fafc;letter-spacing:-0.03em;line-height:1.2;">
      Confirmá tu nuevo email
    </h1>
    <p style="margin:0 0 24px;font-size:15px;color:#94a3b8;line-height:1.7;">
      Hola${name ? ` ${name}` : ""}, pediste usar esta dirección en tu cuenta de Nuvio. Ingresá este código para confirmarlo:
    </p>

    <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:24px;">
      <tr>
        <td style="background:#0a1628;border-radius:12px;border:1px solid #1e3a5f;padding:22px;text-align:center;">
          <p style="margin:0;font-size:34px;font-weight:800;color:#818cf8;letter-spacing:0.2em;font-family:monospace;">${code}</p>
          <p style="margin:10px 0 0;font-size:12px;color:#475569;">Vence en 15 minutos</p>
        </td>
      </tr>
    </table>

    <p style="margin:0;font-size:13px;color:#64748b;line-height:1.6;">
      Si no fuiste vos, ignorá este correo: tu email no va a cambiar sin este código.
    </p>
  `);

  await resend.emails.send({ from: FROM, to, subject: `${code} es tu código para cambiar el email`, html });
}

// ── Cambio de email: aviso a la dirección VIEJA ──────────────────────────────
// Si alguien con la sesión abierta cambia el email, el dueño real se entera por
// el único canal que todavía controla.
export async function sendEmailChangedNotice({ to, name, newEmail }) {
  const html = emailWrapper(`
    <p style="margin:0 0 4px;font-size:13px;color:#4f46e5;font-weight:600;text-transform:uppercase;letter-spacing:0.08em;">Tu cuenta</p>
    <h1 style="margin:0 0 12px;font-size:24px;font-weight:800;color:#f8fafc;letter-spacing:-0.03em;line-height:1.2;">
      Tu email fue cambiado
    </h1>
    <p style="margin:0 0 16px;font-size:15px;color:#94a3b8;line-height:1.7;">
      Hola${name ? ` ${name}` : ""}, el email de tu cuenta de Nuvio ahora es
      <strong style="color:#e2e8f0;">${newEmail}</strong>. A partir de ahora, los avisos y el recupero de contraseña van a esa dirección.
    </p>
    <p style="margin:0;font-size:14px;color:#fca5a5;line-height:1.6;">
      Si no fuiste vos, escribinos cuanto antes respondiendo a soporte por WhatsApp.
    </p>
  `);

  await resend.emails.send({ from: FROM, to, subject: "Tu email de Nuvio fue cambiado", html });
}
