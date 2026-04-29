// middlewares/linkPageSubscription.middleware.js
import prisma from "../prismaClient.js";

/**
 * Bloquea el acceso si el user no tiene una LinkPage activa.
 * Excepción: el plan FREE se considera activo sin pasar por MP.
 * Usar después de requireAuth en rutas de Nuvio Links que requieran suscripción.
 */
export const requireActiveLinkPage = async (req, res, next) => {
  try {
    if (req.user?.role === "SUPERADMIN") return next();

    const page = await prisma.linkPage.findFirst({
      where: { ownerId: req.user.id },
      select: { id: true, isActive: true, plan: true, subscriptionStatus: true },
      orderBy: { id: "asc" },
    });

    if (!page) {
      return res.status(404).json({ message: "Todavía no creaste tu página de Links" });
    }

    if (!page.isActive) {
      return res.status(403).json({
        message: "Tu página de Links está inactiva.",
        code: "LINKPAGE_INACTIVE",
      });
    }

    // FREE se considera activa sin cobro MP
    const needsPaid = page.plan !== "FREE";
    if (needsPaid && page.subscriptionStatus !== "ACTIVE") {
      return res.status(403).json({
        message: "Suscripción de Links inactiva. Completá tu pago para continuar.",
        code: "LINKS_SUBSCRIPTION_INACTIVE",
      });
    }

    req.linkPage = page;
    next();
  } catch (e) {
    console.error("requireActiveLinkPage error:", e);
    return res.status(500).json({ message: "Error verificando suscripción Links" });
  }
};

/**
 * Acepta si el user tiene cualquiera de los dos productos activo:
 * Business activo con suscripción OK, o LinkPage activa con plan OK.
 * Pensado para endpoints compartidos como /api/uploads.
 */
export const requireAnyActiveSubscription = async (req, res, next) => {
  try {
    if (req.user?.role === "SUPERADMIN") return next();

    const [business, page] = await Promise.all([
      prisma.business.findFirst({
        where: { ownerId: req.user.id },
        select: { isActive: true, subscriptionStatus: true },
      }),
      prisma.linkPage.findFirst({
        where: { ownerId: req.user.id },
        select: { isActive: true, plan: true, subscriptionStatus: true },
        orderBy: { id: "asc" },
      }),
    ]);

    const businessOk = !!business?.isActive;
    const linksNeedsPaid = page?.plan && page.plan !== "FREE";
    const linksOk = !!page?.isActive && (!linksNeedsPaid || page?.subscriptionStatus === "ACTIVE");

    if (!businessOk && !linksOk) {
      return res.status(403).json({
        message: "Necesitás una suscripción activa en alguno de los productos.",
        code: "NO_ACTIVE_SUBSCRIPTION",
      });
    }

    next();
  } catch (e) {
    console.error("requireAnyActiveSubscription error:", e);
    return res.status(500).json({ message: "Error verificando suscripción" });
  }
};
