// middlewares/subscription.middleware.js
import prisma from "../prismaClient.js";

/**
 * Bloquea el acceso si el negocio del usuario no está activo (isActive = false).
 * Usar después de requireAuth en rutas que requieren suscripción paga.
 */
export const requireActiveSubscription = async (req, res, next) => {
  try {
    // Superadmin siempre pasa
    if (req.user?.role === "SUPERADMIN") return next();

    const business = await prisma.business.findFirst({
      where: { ownerId: req.user.id },
      select: { isActive: true, subscriptionStatus: true },
    });

    if (!business) {
      return res.status(404).json({ message: "Negocio no encontrado" });
    }

    if (!business.isActive) {
      return res.status(403).json({
        message: "Suscripción inactiva. Completá tu pago para continuar.",
        code: "SUBSCRIPTION_INACTIVE",
      });
    }

    next();
  } catch (e) {
    console.error("requireActiveSubscription error:", e);
    return res.status(500).json({ message: "Error verificando suscripción" });
  }
};
