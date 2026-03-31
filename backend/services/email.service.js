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
<body style="${baseStyle}">
  <div style="max-width:560px;margin:0 auto;padding:32px 16px;">
    <!-- Logo -->
    <div style="text-align:center;margin-bottom:32px;">
      <div style="display:inline-flex;align-items:center;gap:10px;">
        <div style="width:36px;height:36px;background:#4f46e5;border-radius:10px;display:flex;align-items:center;justify-content:center;">
          <span style="color:#fff;font-weight:800;font-size:18px;">N</span>
        </div>
        <span style="font-weight:700;font-size:18px;color:#fff;letter-spacing:-0.02em;">Nuvio Studio</span>
      </div>
    </div>
    <!-- Card -->
    <div style="background:#1e293b;border-radius:16px;border:1px solid #334155;padding:32px;">
      ${content}
    </div>
    <!-- Footer -->
    <p style="text-align:center;font-size:12px;color:#475569;margin-top:24px;">
      © ${new Date().getFullYear()} Nuvio Studio · <a href="https://nuviostudio.com" style="color:#6366f1;text-decoration:none;">nuviostudio.com</a>
    </p>
  </div>
</body>
</html>`;
}

const planLabel = { BASICO: "Básico", PROFESIONAL: "Profesional", PREMIUM: "Premium" };

// ── Bienvenida (al registrarse) ────────────────────────────────────────────
export async function sendWelcomeEmail({ to, name, businessName, plan }) {
  const html = emailWrapper(`
    <h1 style="font-size:22px;font-weight:800;color:#fff;margin:0 0 8px;">
      ¡Bienvenido a Nuvio Studio, ${name}! 🎉
    </h1>
    <p style="color:#94a3b8;font-size:14px;margin:0 0 24px;line-height:1.6;">
      Tu cuenta para <strong style="color:#e2e8f0;">${businessName}</strong> fue creada correctamente.
      Completá el pago para activar tu plan y empezar a recibir pedidos.
    </p>
    <div style="background:#0f172a;border-radius:12px;border:1px solid #334155;padding:16px 20px;margin-bottom:24px;">
      <p style="font-size:12px;color:#64748b;text-transform:uppercase;letter-spacing:0.08em;margin:0 0 6px;">Plan seleccionado</p>
      <p style="font-size:18px;font-weight:700;color:#818cf8;margin:0;">${planLabel[plan] || plan}</p>
    </div>
    <a href="https://app.nuviostudio.com/dashboard/subscription"
       style="display:block;text-align:center;background:#4f46e5;color:#fff;font-weight:700;font-size:14px;padding:14px;border-radius:12px;text-decoration:none;">
      Completar pago →
    </a>
    <p style="font-size:12px;color:#475569;text-align:center;margin-top:16px;">
      Si tenés algún problema, respondé este email o escribinos por WhatsApp.
    </p>
  `);

  await resend.emails.send({ from: FROM, to, subject: "¡Bienvenido a Nuvio Studio!", html });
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
