// controllers/auth.controller.js
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import prisma from "../prismaClient.js";

const JWT_SECRET = process.env.JWT_SECRET;
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || "7d";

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

export async function login(req, res) {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res
        .status(400)
        .json({ message: "Email y contraseña son obligatorios" });
    }

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) return res.status(401).json({ message: "Credenciales inválidas" });

    // ✅ si está dado de baja, no lo dejás loguear
    if (user.status !== "ACTIVE") {
      return res.status(403).json({ message: "Usuario inactivo" });
    }

    const ok = await bcrypt.compare(password, user.password);
    if (!ok) return res.status(401).json({ message: "Credenciales inválidas" });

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

// PATCH /api/auth/change-password (autenticado)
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
