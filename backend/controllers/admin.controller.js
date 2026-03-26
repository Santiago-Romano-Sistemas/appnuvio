import bcrypt from "bcryptjs";
import prisma from "../prismaClient.js";

export async function listUsers(req, res) {
  try {
    const users = await prisma.user.findMany({
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        status: true,
        createdAt: true,
        businesses: {
          select: {
            id: true,
            name: true,
            slug: true,
            plan: true,
            planExpiresAt: true,
            isActive: true,
          },
        },
      },
      orderBy: { id: "asc" },
    });

    res.json({ users });
  } catch (e) {
    console.error("listUsers:", e);
    return res.status(500).json({ message: "Error listando usuarios" });
  }
}

// helpers simples
function slugify(str) {
  return str
    .toLowerCase()
    .trim()
    .replace(/\s+/g, "-")
    .replace(/[^\w-]+/g, "")
    .replace(/--+/g, "-");
}

export async function createUser(req, res) {
  try {
    const { name, email, password, role } = req.body;

    if (!name || !email || !password) {
      return res
        .status(400)
        .json({ message: "name, email, password son obligatorios" });
    }

    const normalizedEmail = email.toLowerCase().trim();

    const existing = await prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (existing) return res.status(409).json({ message: "El email ya existe" });

    const hashed = await bcrypt.hash(password, 10);

    const user = await prisma.user.create({
      data: {
        name,
        email: normalizedEmail,
        password: hashed,
        role: role ?? "CLIENT_OWNER",
        status: "ACTIVE",
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        status: true,
        createdAt: true,
      },
    });

    // ✅ si es CLIENT_OWNER, creamos negocio automáticamente
    if (user.role === "CLIENT_OWNER") {
      const baseSlug = slugify(name || email.split("@")[0]);
      const slug = `${baseSlug}-${user.id}`;

      await prisma.business.create({
        data: {
          name: `${name} (Mi negocio)`,
          slug,
          ownerId: user.id,
          whatsapp: null,
          address: null,
          isActive: true,
          plan: "BASICO",
        },
      });
    }

    return res.status(201).json({ user });
  } catch (e) {
    console.error("createUser:", e);
    return res.status(500).json({ message: "Error creando usuario" });
  }
}

export async function setUserStatus(req, res) {
  try {
    const id = Number(req.params.id);
    const { status } = req.body; // "ACTIVE" | "INACTIVE"

    if (!id) return res.status(400).json({ message: "ID inválido" });
    if (status !== "ACTIVE" && status !== "INACTIVE") {
      return res.status(400).json({ message: "status debe ser ACTIVE o INACTIVE" });
    }

    if (req.user?.id === id) {
      return res.status(400).json({ message: "No podés cambiar tu propio estado" });
    }

    const user = await prisma.user.update({
      where: { id },
      data: { status },
      select: { id: true, name: true, email: true, role: true, status: true },
    });

    return res.json({ user });
  } catch (e) {
    console.error("setUserStatus:", e);
    return res.status(500).json({ message: "Error actualizando estado" });
  }
}

export async function setUserPassword(req, res) {
  try {
    const id = Number(req.params.id);
    const { password } = req.body;

    if (!id) return res.status(400).json({ message: "ID inválido" });
    if (!password || password.length < 6) {
      return res.status(400).json({ message: "La contraseña debe tener al menos 6 caracteres" });
    }

    const hashed = await bcrypt.hash(password, 10);

    await prisma.user.update({
      where: { id },
      data: { password: hashed },
    });

    return res.json({ message: "Contraseña actualizada correctamente" });
  } catch (e) {
    console.error("setUserPassword:", e);
    return res.status(500).json({ message: "Error actualizando contraseña" });
  }
}

export async function setPaymentAlert(req, res) {
  try {
    const userId = Number(req.params.id);
    const { enabled, paymentDueDate } = req.body;

    if (!userId) return res.status(400).json({ message: "ID inválido" });

    const business = await prisma.business.findFirst({ where: { ownerId: userId } });
    if (!business) return res.status(404).json({ message: "El usuario no tiene un negocio asociado" });

    const updated = await prisma.business.update({
      where: { id: business.id },
      data: {
        paymentAlertEnabled: !!enabled,
        paymentDueDate: paymentDueDate ? new Date(paymentDueDate) : null,
      },
      select: { paymentAlertEnabled: true, paymentDueDate: true },
    });

    return res.json({ business: updated });
  } catch (e) {
    console.error("setPaymentAlert:", e);
    return res.status(500).json({ message: "Error actualizando alerta de pago" });
  }
}

export async function setBusinessActive(req, res) {
  try {
    const userId = Number(req.params.id);
    const { isActive } = req.body;

    if (!userId) return res.status(400).json({ message: "ID inválido" });
    if (typeof isActive !== "boolean") {
      return res.status(400).json({ message: "isActive debe ser true o false" });
    }

    const business = await prisma.business.findFirst({ where: { ownerId: userId } });
    if (!business) return res.status(404).json({ message: "El usuario no tiene un negocio asociado" });

    const updated = await prisma.business.update({
      where: { id: business.id },
      data: { isActive },
      select: { id: true, isActive: true },
    });

    return res.json({ business: updated });
  } catch (e) {
    console.error("setBusinessActive:", e);
    return res.status(500).json({ message: "Error actualizando estado del negocio" });
  }
}

export async function adminUpdateUserEmail(req, res) {
  try {
    const { id } = req.params;
    const { email } = req.body;

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ message: "Email inválido." });
    }

    const existing = await prisma.user.findFirst({
      where: { email: email.toLowerCase(), NOT: { id: Number(id) } },
    });
    if (existing) return res.status(409).json({ message: "Ese email ya está en uso." });

    const user = await prisma.user.update({
      where: { id: Number(id) },
      data: { email: email.toLowerCase() },
      select: { id: true, name: true, email: true, role: true, status: true },
    });

    return res.json({ message: "Email actualizado.", user });
  } catch (e) {
    console.error("adminUpdateUserEmail:", e);
    return res.status(500).json({ message: "Error actualizando email." });
  }
}

export async function setUserPlan(req, res) {
  try {
    const userId = Number(req.params.id);
    const { plan, planExpiresAt } = req.body;

    if (!userId) return res.status(400).json({ message: "ID inválido" });

    const validPlans = ["BASICO", "PROFESIONAL", "PREMIUM"];
    if (!validPlans.includes(plan)) {
      return res.status(400).json({ message: "Plan inválido. Debe ser BASICO, PROFESIONAL o PREMIUM" });
    }

    // El plan se actualiza en el negocio del usuario
    const business = await prisma.business.findFirst({
      where: { ownerId: userId },
    });

    if (!business) {
      return res.status(404).json({ message: "El usuario no tiene un negocio asociado" });
    }

    const updated = await prisma.business.update({
      where: { id: business.id },
      data: {
        plan,
        planExpiresAt: planExpiresAt ? new Date(planExpiresAt) : null,
      },
      select: {
        id: true,
        plan: true,
        planExpiresAt: true,
      },
    });

    return res.json({ business: updated });
  } catch (e) {
    console.error("setUserPlan:", e);
    return res.status(500).json({ message: "Error actualizando plan" });
  }
}
