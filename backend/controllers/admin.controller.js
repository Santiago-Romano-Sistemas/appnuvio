import bcrypt from "bcryptjs";
import prisma from "../prismaClient.js";
import { isValidBusinessType } from "../config/businessType.js";

export async function listUsers(req, res) {
  try {
    // Auto-eliminar demos expirados
    const expiredDemos = await prisma.business.findMany({
      where: { isDemo: true, planExpiresAt: { lt: new Date() } },
      select: { id: true, ownerId: true },
    });
    for (const demo of expiredDemos) {
      try {
        await prisma.$transaction(async (tx) => {
          await tx.orderItem.deleteMany({ where: { order: { businessId: demo.id } } });
          await tx.order.deleteMany({ where: { businessId: demo.id } });
          await tx.product.deleteMany({ where: { businessId: demo.id } });
          await tx.section.deleteMany({ where: { businessId: demo.id } });
          await tx.category.deleteMany({ where: { businessId: demo.id } });
          await tx.business.delete({ where: { id: demo.id } });
          await tx.linkPage.deleteMany({ where: { ownerId: demo.ownerId } });
          await tx.user.delete({ where: { id: demo.ownerId } });
        });
      } catch (cleanupErr) {
        console.error("cleanup demo:", demo.ownerId, cleanupErr);
      }
    }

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
            subscriptionStatus: true,
            setupFeePaid: true,
            weeklyUpdates: true,
            businessType: true,
          },
        },
        linkPages: {
          select: {
            id: true,
            slug: true,
            title: true,
            plan: true,
            planExpiresAt: true,
            isActive: true,
            subscriptionStatus: true,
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
      data: {
        isActive,
        subscriptionStatus: isActive ? "ACTIVE" : "PAUSED",
      },
      select: { id: true, isActive: true, subscriptionStatus: true },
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

// DELETE /api/admin/users/:id
export async function deleteUser(req, res) {
  try {
    const userId = Number(req.params.id);
    if (!userId) return res.status(400).json({ message: "ID inválido" });

    // No se puede borrar a sí mismo
    if (req.user?.id === userId) {
      return res.status(400).json({ message: "No podés eliminarte a vos mismo" });
    }

    const target = await prisma.user.findUnique({ where: { id: userId } });
    if (!target) return res.status(404).json({ message: "Usuario no encontrado" });

    // No borrar otros superadmins
    if (target.role === "SUPERADMIN") {
      return res.status(403).json({ message: "No se puede eliminar un Superadmin" });
    }

    // Eliminar en orden correcto para respetar FK constraints
    await prisma.$transaction(async (tx) => {
      const business = await tx.business.findFirst({ where: { ownerId: userId } });
      if (business) {
        // 1. OrderItems → Orders (OrderItem no tiene cascade en Order)
        await tx.orderItem.deleteMany({
          where: { order: { businessId: business.id } },
        });
        await tx.order.deleteMany({ where: { businessId: business.id } });

        // 2. Products (Promotion y ProductClick tienen cascade o setNull)
        await tx.product.deleteMany({ where: { businessId: business.id } });

        // 3. Sections y Categories
        await tx.section.deleteMany({ where: { businessId: business.id } });
        await tx.category.deleteMany({ where: { businessId: business.id } });

        // 4. Business (MenuView, Review, ProductClick, Promotion, Invoice hacen cascade)
        await tx.business.delete({ where: { id: business.id } });
      }

      // 5. LinkPages del user (blocks, views, clicks, invoices hacen cascade)
      await tx.linkPage.deleteMany({ where: { ownerId: userId } });

      // 6. User (PasswordResetToken hace cascade)
      await tx.user.delete({ where: { id: userId } });
    });

    return res.json({ message: "Usuario eliminado correctamente" });
  } catch (e) {
    console.error("deleteUser:", e);
    return res.status(500).json({ message: "Error eliminando usuario" });
  }
}

// PATCH /api/admin/users/:id/weekly-updates  { enabled: boolean }
// Alta o baja del servicio de actualización semanal (sólo lunes). Como no pasa
// por Mercado Pago, dar de baja es sólo apagar el flag.
export async function setWeeklyUpdates(req, res) {
  try {
    const userId = Number(req.params.id);
    if (!userId) return res.status(400).json({ message: "ID inválido" });
    if (typeof req.body?.enabled !== "boolean") {
      return res.status(400).json({ message: "Falta 'enabled' (true o false)." });
    }

    const business = await prisma.business.findFirst({ where: { ownerId: userId } });
    if (!business) return res.status(404).json({ message: "Negocio no encontrado" });

    await prisma.business.update({
      where: { id: business.id },
      data: { weeklyUpdates: req.body.enabled },
    });

    return res.json({ message: req.body.enabled ? "Actualización semanal activada" : "Actualización semanal desactivada" });
  } catch (e) {
    console.error("setWeeklyUpdates:", e);
    return res.status(500).json({ message: "Error actualizando la actualización semanal" });
  }
}

export async function markSetupFeePaid(req, res) {
  try {
    const userId = Number(req.params.id);
    if (!userId) return res.status(400).json({ message: "ID inválido" });

    const business = await prisma.business.findFirst({ where: { ownerId: userId } });
    if (!business) return res.status(404).json({ message: "Negocio no encontrado" });

    await prisma.business.update({
      where: { id: business.id },
      data: { setupFeePaid: true },
    });

    return res.json({ message: "Setup fee marcado como cobrado" });
  } catch (e) {
    console.error("markSetupFeePaid:", e);
    return res.status(500).json({ message: "Error actualizando setup fee" });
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

// PATCH /api/admin/users/:id/links-plan
export async function setUserLinksPlan(req, res) {
  try {
    const userId = Number(req.params.id);
    const { plan, planExpiresAt } = req.body;

    if (!userId) return res.status(400).json({ message: "ID inválido" });

    const validPlans = ["FREE", "PRO", "BUSINESS"];
    if (!validPlans.includes(plan)) {
      return res.status(400).json({ message: "Plan inválido. Debe ser FREE, PRO o BUSINESS" });
    }

    const page = await prisma.linkPage.findFirst({
      where: { ownerId: userId },
      orderBy: { id: "asc" },
    });
    if (!page) {
      return res.status(404).json({ message: "El usuario no tiene una LinkPage" });
    }

    // Admin override: sea FREE, PRO o BUSINESS, cuando el admin asigna un plan
    // se trata como un "pago manual" → se activa al instante, igual que en
    // Nuvio Menús (setUserPlan no bloquea). Si el user cancela después, se
    // marca CANCELLED desde el flujo normal.
    const updated = await prisma.linkPage.update({
      where: { id: page.id },
      data: {
        plan,
        planExpiresAt: planExpiresAt ? new Date(planExpiresAt) : null,
        subscriptionStatus: "ACTIVE",
        isActive: true,
      },
      select: { id: true, plan: true, planExpiresAt: true, slug: true },
    });

    return res.json({ linkPage: updated });
  } catch (e) {
    console.error("setUserLinksPlan:", e);
    return res.status(500).json({ message: "Error actualizando plan de Links" });
  }
}

// PATCH /api/admin/users/:id/business-type
export async function setUserBusinessType(req, res) {
  try {
    const userId = Number(req.params.id);
    const { businessType } = req.body;
    if (!userId) return res.status(400).json({ message: "ID inválido" });
    if (!isValidBusinessType(businessType)) {
      return res.status(400).json({ message: "Rubro inválido" });
    }

    const business = await prisma.business.findFirst({ where: { ownerId: userId } });
    if (!business) return res.status(404).json({ message: "El usuario no tiene un negocio" });

    const updated = await prisma.business.update({
      where: { id: business.id },
      data: { businessType },
      select: { id: true, slug: true, businessType: true },
    });

    return res.json({ business: updated });
  } catch (e) {
    console.error("setUserBusinessType:", e);
    return res.status(500).json({ message: "Error actualizando rubro" });
  }
}

// POST /api/admin/users/demo
export async function createDemoUser(req, res) {
  try {
    const { name, email, password } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ message: "name, email, password son obligatorios" });
    }
    if (password.length < 6) {
      return res.status(400).json({ message: "La contraseña debe tener al menos 6 caracteres" });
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
        role: "CLIENT_OWNER",
        status: "ACTIVE",
      },
      select: { id: true, name: true, email: true, role: true, status: true, createdAt: true },
    });

    const baseSlug = slugify(name || email.split("@")[0]);
    const slug = `${baseSlug}-${user.id}`;

    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 10);

    await prisma.business.create({
      data: {
        name: `${name} (Demo)`,
        slug,
        ownerId: user.id,
        whatsapp: null,
        address: null,
        isActive: true,
        isDemo: true,
        plan: "PREMIUM",
        planExpiresAt: expiresAt,
        subscriptionStatus: "ACTIVE",
        setupFeePaid: true,
      },
    });

    return res.status(201).json({ user });
  } catch (e) {
    console.error("createDemoUser:", e);
    return res.status(500).json({ message: "Error creando cuenta demo" });
  }
}
