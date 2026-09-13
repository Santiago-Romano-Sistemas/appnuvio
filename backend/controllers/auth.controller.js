// controllers/auth.controller.js
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import crypto from "crypto";
import { Resend } from "resend";
import { sendWelcomeEmail, sendEmailChangeCode, sendEmailChangedNotice } from "../services/email.service.js";
import prisma from "../prismaClient.js";
import { t } from "../lib/i18n.js";

const resend = new Resend(process.env.RESEND_API_KEY);

const JWT_SECRET = process.env.JWT_SECRET;
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || "7d";

// ── reCAPTCHA v3 verification ──────────────────────────────────────────────
async function verifyRecaptcha(token) {
  const secret = process.env.RECAPTCHA_SECRET_KEY;
  // Si no hay secret configurado (dev), seguimos permitiendo.
  if (!secret) return true;
  // Si hay secret pero no vino token del cliente → fallar cerrado.
  if (!token) return false;
  try {
    const res = await fetch(
      `https://www.google.com/recaptcha/api/siteverify?secret=${secret}&response=${token}`,
      { method: "POST" }
    );
    const data = await res.json();
    return data.success && data.score >= 0.5;
  } catch (e) {
    console.error("[recaptcha] error de verificación:", e);
    return false; // fail-closed: si el servicio falla, no dejamos pasar
  }
}

function generateToken(user) {
  return jwt.sign(
    {
      id: user.id,
      email: user.email,
      role: user.role,
      status: user.status, // ✅ importante si lo querés usar en front o middleware
    },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRES_IN }
  );
}

// Genera un slug único a partir del nombre del negocio
async function generateUniqueSlug(baseName) {
  const base = baseName
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "") // quitar acentos
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .slice(0, 40);

  let slug = base;
  let attempt = 0;
  while (await prisma.business.findUnique({ where: { slug } })) {
    attempt++;
    slug = `${base}-${attempt}`;
  }
  return slug;
}

// POST /api/auth/register (público)
export async function register(req, res) {
  try {
    const { name, email, password, businessName, recaptchaToken } = req.body;

    if (!name || !email || !password || !businessName) {
      return res.status(400).json({ message: "Completá todos los campos" });
    }

    const captchaOk = await verifyRecaptcha(recaptchaToken);
    if (!captchaOk) return res.status(400).json({ message: "Verificación de seguridad fallida. Intentá de nuevo." });
    if (password.length < 6) {
      return res.status(400).json({ message: "La contraseña debe tener al menos 6 caracteres" });
    }

    const normalizedEmail = email.toLowerCase().trim();

    const existing = await prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (existing) {
      return res.status(409).json({ message: "Ya existe una cuenta con ese email" });
    }

    const hashed = await bcrypt.hash(password, 10);
    const slug = await generateUniqueSlug(businessName);

    const { user, business } = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          name: name.trim(),
          email: normalizedEmail,
          password: hashed,
          role: "CLIENT_OWNER",
          status: "ACTIVE",
        },
      });
      const business = await tx.business.create({
        data: {
          ownerId: user.id,
          name: businessName.trim(),
          slug,
          plan: "BASICO",
          subscriptionStatus: "PENDING",
          isActive: false,
        },
      });
      return { user, business };
    });

    const token = generateToken(user);

    // Email de bienvenida — fire and forget
    sendWelcomeEmail({ to: user.email, name: user.name, businessName: business.name, plan: business.plan }).catch(() => {});

    return res.status(201).json({
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        status: user.status,
      },
      business: {
        id: business.id,
        name: business.name,
        slug: business.slug,
      },
    });
  } catch (error) {
    console.error("Error en register:", error);
    return res.status(500).json({ message: "Error al crear la cuenta" });
  }
}

export async function login(req, res) {
  try {
    const { email, password, recaptchaToken } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: "Email y contraseña son obligatorios" });
    }

    const captchaOk = await verifyRecaptcha(recaptchaToken);
    if (!captchaOk) return res.status(400).json({ message: "Verificación de seguridad fallida. Intentá de nuevo." });

    const normalizedEmail = email.toLowerCase().trim();
    const user = await prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (!user) return res.status(401).json({ message: t("auth.invalid_credentials", undefined, req) });

    // ✅ si está dado de baja, no lo dejás loguear
    if (user.status !== "ACTIVE") {
      return res.status(403).json({ message: t("auth.user_inactive", undefined, req) });
    }

    if (!user.password) {
      return res.status(401).json({ message: "Esta cuenta usa Google. Iniciá sesión con Google." });
    }

    const ok = await bcrypt.compare(password, user.password);
    if (!ok) return res.status(401).json({ message: t("auth.invalid_credentials", undefined, req) });

    const token = generateToken(user);

    // Obtener plan del negocio (solo para CLIENT_OWNER)
    let plan = null;
    let planExpiresAt = null;
    let paymentAlertEnabled = false;
    let paymentDueDate = null;
    if (user.role === "CLIENT_OWNER") {
      const business = await prisma.business.findFirst({
        where: { ownerId: user.id },
        select: { plan: true, planExpiresAt: true, paymentAlertEnabled: true, paymentDueDate: true },
      });
      if (business) {
        plan = business.plan;
        planExpiresAt = business.planExpiresAt;
        paymentAlertEnabled = business.paymentAlertEnabled;
        paymentDueDate = business.paymentDueDate;
      }
    }

    return res.json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        status: user.status,
        hasPassword: true,
        plan,
        planExpiresAt,
        paymentAlertEnabled,
        paymentDueDate,
      },
      token,
    });
  } catch (error) {
    console.error("Error en login:", error);
    return res.status(500).json({ message: "Error al iniciar sesión" });
  }
}

// ✅ esto es lo que te falta para que no explote auth.routes.js
export async function me(req, res) {
  // viene del middleware: req.user = payload del token
  return res.json({ user: req.user });
}

// POST /api/auth/forgot-password
export async function forgotPassword(req, res) {
  try {
    const { email } = req.body;
    if (!email) return res.status(400).json({ message: t("auth.email_required", undefined, req) });

    const user = await prisma.user.findFirst({
      where: { email: { equals: email.toLowerCase(), mode: "insensitive" } },
    });

    // No revelar si el usuario existe
    if (!user) {
      return res.json({ message: t("auth.forgot_sent", undefined, req) });
    }

    // Eliminar tokens previos de este usuario
    await prisma.passwordResetToken.deleteMany({ where: { userId: user.id } });

    // Generar token aleatorio
    const token = crypto.randomBytes(32).toString("hex");
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hora

    await prisma.passwordResetToken.create({
      data: { token, userId: user.id, expiresAt },
    });

    const resetLink = `https://app.nuviostudio.com/reset-password?token=${token}`;

    await resend.emails.send({
      from: "Nuvio Studio <noreply@nuviostudio.com>",
      to: user.email,
      subject: "Recuperá tu contraseña — Nuvio Studio",
      html: `
<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Recuperar contraseña</title>
</head>
<body style="margin:0;padding:0;background-color:#0f172a;font-family:system-ui,-apple-system,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#0f172a;padding:40px 16px;">
    <tr>
      <td align="center">
        <table width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background-color:#1e293b;border-radius:16px;border:1px solid #334155;overflow:hidden;">
          <!-- Header -->
          <tr>
            <td style="padding:32px 40px 24px;border-bottom:1px solid #334155;">
              <table cellpadding="0" cellspacing="0">
                <tr>
                  <td>
                    <span style="font-size:20px;font-weight:700;color:#f8fafc;letter-spacing:-0.5px;">Nuvio Studio</span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <!-- Body -->
          <tr>
            <td style="padding:32px 40px;">
              <p style="margin:0 0 8px;font-size:22px;font-weight:700;color:#f8fafc;">Recuperá tu contraseña</p>
              <p style="margin:0 0 24px;font-size:15px;color:#94a3b8;line-height:1.6;">
                Recibimos una solicitud para restablecer la contraseña de tu cuenta. Hacé clic en el botón de abajo para crear una nueva contraseña.
              </p>
              <table cellpadding="0" cellspacing="0" style="margin-bottom:24px;">
                <tr>
                  <td>
                    <a href="${resetLink}" style="display:inline-block;background:linear-gradient(to right,#4f46e5,#7c3aed);color:#ffffff;text-decoration:none;font-size:15px;font-weight:600;padding:14px 28px;border-radius:12px;">
                      Restablecer contraseña
                    </a>
                  </td>
                </tr>
              </table>
              <p style="margin:0 0 8px;font-size:13px;color:#64748b;line-height:1.6;">
                Si el botón no funciona, copiá y pegá este enlace en tu navegador:
              </p>
              <p style="margin:0 0 24px;font-size:12px;color:#475569;word-break:break-all;">
                <a href="${resetLink}" style="color:#6366f1;">${resetLink}</a>
              </p>
              <div style="background-color:#0f172a;border-radius:10px;padding:14px 18px;border:1px solid #334155;">
                <p style="margin:0;font-size:13px;color:#64748b;">
                  Este enlace expira en <strong style="color:#94a3b8;">1 hora</strong>. Si no solicitaste este cambio, podés ignorar este correo — tu contraseña no será modificada.
                </p>
              </div>
            </td>
          </tr>
          <!-- Footer -->
          <tr>
            <td style="padding:20px 40px;border-top:1px solid #334155;">
              <p style="margin:0;font-size:12px;color:#475569;text-align:center;">
                © ${new Date().getFullYear()} Nuvio Studio · Este es un correo automático, por favor no respondas.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
      `.trim(),
    });

    return res.json({ message: t("auth.forgot_sent", undefined, req) });
  } catch (error) {
    console.error("Error en forgotPassword:", error);
    return res.status(500).json({ message: "Error al procesar la solicitud." });
  }
}

// POST /api/auth/reset-password
export async function resetPassword(req, res) {
  try {
    const { token, password } = req.body;

    if (!token || !password) {
      return res.status(400).json({ message: "Token y contraseña son obligatorios." });
    }

    if (password.length < 6) {
      return res.status(400).json({ message: "La contraseña debe tener al menos 6 caracteres." });
    }

    const record = await prisma.passwordResetToken.findUnique({
      where: { token },
      include: { user: true },
    });

    if (!record || record.expiresAt < new Date()) {
      return res.status(400).json({ message: t("auth.reset_invalid", undefined, req) });
    }

    const hashed = await bcrypt.hash(password, 10);

    await prisma.user.update({
      where: { id: record.userId },
      data: { password: hashed },
    });

    await prisma.passwordResetToken.delete({ where: { token } });

    return res.json({ message: t("auth.reset_success", undefined, req) });
  } catch (error) {
    console.error("Error en resetPassword:", error);
    return res.status(500).json({ message: "Error al restablecer la contraseña." });
  }
}

// PATCH /api/auth/change-password (autenticado)
// ── Cambio de email ──────────────────────────────────────────────────────────
// Dos pasos: se pide con la contraseña actual (si la cuenta tiene) y se manda un
// código a la dirección nueva; el email cambia recién al confirmar el código.
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const EMAIL_CODE_TTL_MS = 15 * 60 * 1000;
const EMAIL_CODE_MAX_INTENTOS = 5;

// POST /api/auth/change-email/request  { newEmail, currentPassword? }
export async function requestEmailChange(req, res) {
  try {
    const newEmail = String(req.body?.newEmail || "").trim().toLowerCase();
    const { currentPassword } = req.body ?? {};

    if (!EMAIL_RE.test(newEmail) || newEmail.length > 255) {
      return res.status(400).json({ message: "Ese email no es válido." });
    }

    const user = await prisma.user.findUnique({ where: { id: req.user.id } });
    if (!user) return res.status(404).json({ message: "Usuario no encontrado" });

    if (newEmail === user.email) {
      return res.status(400).json({ message: "Ese ya es tu email actual." });
    }

    // Con contraseña, se pide: una sesión abierta en una compu ajena no alcanza
    // para quedarse con la cuenta cambiándole el email. Las cuentas de Google no
    // tienen contraseña; ahí la protección es el código + el aviso al email viejo.
    if (user.password) {
      if (!currentPassword) return res.status(400).json({ message: "Ingresá tu contraseña actual." });
      const ok = await bcrypt.compare(currentPassword, user.password);
      if (!ok) return res.status(401).json({ message: "La contraseña actual es incorrecta." });
    }

    const enUso = await prisma.user.findUnique({ where: { email: newEmail }, select: { id: true } });
    if (enUso) return res.status(409).json({ message: "Ese email ya está en uso en otra cuenta." });

    const code = String(crypto.randomInt(0, 1_000_000)).padStart(6, "0");
    await prisma.user.update({
      where: { id: user.id },
      data: {
        pendingEmail: newEmail,
        pendingEmailCodeHash: await bcrypt.hash(code, 10),
        pendingEmailExpiresAt: new Date(Date.now() + EMAIL_CODE_TTL_MS),
        pendingEmailAttempts: 0,
      },
    });

    try {
      await sendEmailChangeCode({ to: newEmail, name: user.name, code });
    } catch (e) {
      console.error("requestEmailChange: no se pudo mandar el código:", e?.message);
      return res.status(502).json({ message: "No pudimos mandar el código a ese email. Revisá que esté bien escrito." });
    }

    return res.json({ message: `Te mandamos un código a ${newEmail}.`, pendingEmail: newEmail });
  } catch (error) {
    console.error("requestEmailChange:", error);
    return res.status(500).json({ message: "Error pidiendo el cambio de email." });
  }
}

// POST /api/auth/change-email/confirm  { code }
export async function confirmEmailChange(req, res) {
  try {
    const code = String(req.body?.code || "").trim();
    if (!/^\d{6}$/.test(code)) return res.status(400).json({ message: "El código tiene 6 números." });

    const user = await prisma.user.findUnique({ where: { id: req.user.id } });
    if (!user) return res.status(404).json({ message: "Usuario no encontrado" });

    const limpiar = { pendingEmail: null, pendingEmailCodeHash: null, pendingEmailExpiresAt: null, pendingEmailAttempts: 0 };

    if (!user.pendingEmail || !user.pendingEmailCodeHash || !user.pendingEmailExpiresAt) {
      return res.status(400).json({ message: "No hay ningún cambio de email pendiente." });
    }
    if (user.pendingEmailExpiresAt.getTime() < Date.now()) {
      await prisma.user.update({ where: { id: user.id }, data: limpiar });
      return res.status(400).json({ message: "El código venció. Pedí uno nuevo." });
    }
    // Tope de intentos: un código de 6 dígitos sin límite se adivina.
    if (user.pendingEmailAttempts >= EMAIL_CODE_MAX_INTENTOS) {
      await prisma.user.update({ where: { id: user.id }, data: limpiar });
      return res.status(429).json({ message: "Demasiados intentos. Pedí un código nuevo." });
    }

    const ok = await bcrypt.compare(code, user.pendingEmailCodeHash);
    if (!ok) {
      await prisma.user.update({ where: { id: user.id }, data: { pendingEmailAttempts: { increment: 1 } } });
      return res.status(401).json({ message: "El código no es correcto." });
    }

    const oldEmail = user.email;
    const newEmail = user.pendingEmail;

    // Otra cuenta pudo registrarse con ese email mientras tanto: el unique de la
    // base igual lo frenaría, pero así el mensaje es claro y no un 500.
    const enUso = await prisma.user.findUnique({ where: { email: newEmail }, select: { id: true } });
    if (enUso && enUso.id !== user.id) {
      await prisma.user.update({ where: { id: user.id }, data: limpiar });
      return res.status(409).json({ message: "Ese email ya está en uso en otra cuenta." });
    }

    const actualizado = await prisma.user.update({
      where: { id: user.id },
      data: { email: newEmail, ...limpiar },
      select: { id: true, name: true, email: true, role: true },
    });

    sendEmailChangedNotice({ to: oldEmail, name: user.name, newEmail }).catch((e) =>
      console.error("confirmEmailChange: no se pudo avisar al email viejo:", e?.message)
    );

    return res.json({ message: "Email actualizado.", user: actualizado });
  } catch (error) {
    console.error("confirmEmailChange:", error);
    return res.status(500).json({ message: "Error confirmando el cambio de email." });
  }
}

export async function changePassword(req, res) {
  try {
    const { currentPassword, newPassword, confirmPassword } = req.body;

    if (!currentPassword || !newPassword || !confirmPassword) {
      return res.status(400).json({ message: "Todos los campos son obligatorios" });
    }

    if (newPassword !== confirmPassword) {
      return res.status(400).json({ message: "Las contraseñas nuevas no coinciden" });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({ message: "La nueva contraseña debe tener al menos 6 caracteres" });
    }

    if (newPassword === currentPassword) {
      return res.status(400).json({ message: "La nueva contraseña debe ser diferente a la actual" });
    }

    const user = await prisma.user.findUnique({ where: { id: req.user.id } });
    if (!user) return res.status(404).json({ message: "Usuario no encontrado" });

    if (!user.password) {
      return res.status(400).json({ message: "Esta cuenta usa Google. No tiene contraseña para cambiar." });
    }

    const ok = await bcrypt.compare(currentPassword, user.password);
    if (!ok) return res.status(401).json({ message: "La contraseña actual es incorrecta" });

    const hashed = await bcrypt.hash(newPassword, 10);
    await prisma.user.update({
      where: { id: user.id },
      data: { password: hashed },
    });

    return res.json({ message: "Contraseña actualizada correctamente" });
  } catch (error) {
    console.error("Error cambiando contraseña:", error);
    return res.status(500).json({ message: "Error al cambiar la contraseña" });
  }
}

// POST /api/auth/google (público)
export async function googleAuth(req, res) {
  try {
    const { credential, accessToken } = req.body;
    if (!credential && !accessToken) return res.status(400).json({ message: "Token de Google requerido" });

    let payload;
    if (credential) {
      // ID token flow (GoogleLogin component)
      const googleRes = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${credential}`);
      payload = await googleRes.json();
      if (payload.error || !payload.email) return res.status(401).json({ message: "Token de Google inválido" });
      if (payload.aud !== process.env.GOOGLE_CLIENT_ID) return res.status(401).json({ message: "Token de Google inválido" });
    } else {
      // Access token flow (useGoogleLogin hook)
      const googleRes = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      payload = await googleRes.json();
      if (!payload.email) return res.status(401).json({ message: "Token de Google inválido" });
    }

    // Google devuelve email_verified como string "true"/"false" en tokeninfo
    // y como boolean en userinfo. Normalizamos y rechazamos si no está verificado.
    const emailVerified =
      payload.email_verified === true || payload.email_verified === "true";
    if (!emailVerified) {
      return res.status(401).json({ message: "El email de Google no está verificado" });
    }

    const normalizedEmail = payload.email.toLowerCase();

    // Primero por la cuenta de Google y recién después por email: el usuario
    // puede haber cambiado el email de su cuenta de Nuvio, y buscar sólo por
    // email le crearía una cuenta nueva y vacía en vez de dejarlo entrar a la suya.
    let user = await prisma.user.findUnique({ where: { googleId: payload.sub } });
    if (!user) user = await prisma.user.findUnique({ where: { email: normalizedEmail } });
    let isNewUser = false;

    // El email coincide pero la cuenta ya está vinculada a OTRA cuenta de Google:
    // no se entra ni se re-vincula.
    if (user && user.googleId && user.googleId !== payload.sub) {
      return res.status(409).json({ message: "Ese email ya está vinculado a otra cuenta de Google." });
    }

    if (user) {
      // Vincular googleId si no lo tiene aún
      if (!user.googleId) {
        user = await prisma.user.update({
          where: { id: user.id },
          data: { googleId: payload.sub },
        });
      }
    } else {
      // Crear usuario + negocio nuevo
      const slug = await generateUniqueSlug(payload.name || normalizedEmail.split("@")[0]);
      const result = await prisma.$transaction(async (tx) => {
        const newUser = await tx.user.create({
          data: {
            email: normalizedEmail,
            name: payload.name || normalizedEmail.split("@")[0],
            googleId: payload.sub,
            role: "CLIENT_OWNER",
            status: "ACTIVE",
          },
        });
        const newBusiness = await tx.business.create({
          data: {
            ownerId: newUser.id,
            name: payload.name || normalizedEmail.split("@")[0],
            slug,
            plan: "BASICO",
            subscriptionStatus: "PENDING",
            isActive: false,
          },
        });
        return { user: newUser, business: newBusiness };
      });
      user = result.user;
      isNewUser = true;
      sendWelcomeEmail({ to: user.email, name: user.name, businessName: result.business.name, plan: "BASICO" }).catch(() => {});
    }

    if (user.status !== "ACTIVE") {
      return res.status(403).json({ message: t("auth.user_inactive", undefined, req) });
    }

    const token = generateToken(user);

    let plan = null;
    let planExpiresAt = null;
    let paymentAlertEnabled = false;
    let paymentDueDate = null;
    if (user.role === "CLIENT_OWNER") {
      const business = await prisma.business.findFirst({
        where: { ownerId: user.id },
        select: { plan: true, planExpiresAt: true, paymentAlertEnabled: true, paymentDueDate: true },
      });
      if (business) {
        plan = business.plan;
        planExpiresAt = business.planExpiresAt;
        paymentAlertEnabled = business.paymentAlertEnabled;
        paymentDueDate = business.paymentDueDate;
      }
    }

    return res.json({
      token,
      user: { id: user.id, name: user.name, email: user.email, role: user.role, status: user.status, hasPassword: false, plan, planExpiresAt, paymentAlertEnabled, paymentDueDate },
      isNewUser,
    });
  } catch (error) {
    console.error("googleAuth error:", error);
    return res.status(500).json({ message: t("auth.google_error", undefined, req) });
  }
}
