// middlewares/plan.middleware.js
import prisma from "../prismaClient.js";

// Orden de los planes: cada uno incluye lo del anterior, así una feature se
// pide por su piso mínimo (requirePlan("PREMIUM")) y no enumerando planes.
const ORDEN_PLANES = ["BASICO", "PROFESIONAL", "PREMIUM"];

const ETIQUETA_PLAN = {
  BASICO: "Básico",
  PROFESIONAL: "Profesional",
  PREMIUM: "Premium",
};

/**
 * Bloquea el acceso si el negocio del usuario está por debajo del plan pedido.
 * Usar después de requireAuth.
 *
 * Responde 403 con code PLAN_REQUIRED para que el frontend pueda distinguirlo
 * de un "no autorizado" común y mostrar el upsell en vez de un error.
 */
export const requirePlan = (planMinimo) => async (req, res, next) => {
  try {
    // Superadmin siempre pasa: es la cuenta con la que se da soporte.
    if (req.user?.role === "SUPERADMIN") return next();

    const business = await prisma.business.findFirst({
      where: { ownerId: req.user.id },
      select: { plan: true },
    });

    if (!business) {
      return res.status(404).json({ message: "Negocio no encontrado" });
    }

    const actual = ORDEN_PLANES.indexOf(business.plan);
    const requerido = ORDEN_PLANES.indexOf(planMinimo);

    if (actual < requerido) {
      return res.status(403).json({
        message: `Esta función es exclusiva del plan ${ETIQUETA_PLAN[planMinimo] ?? planMinimo}.`,
        code: "PLAN_REQUIRED",
        planRequerido: planMinimo,
        planActual: business.plan,
      });
    }

    next();
  } catch (e) {
    console.error("requirePlan error:", e);
    return res.status(500).json({ message: "Error verificando el plan" });
  }
};
