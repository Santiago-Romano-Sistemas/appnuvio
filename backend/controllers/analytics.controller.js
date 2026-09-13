// backend/controllers/analytics.controller.js
import { prisma } from "../prismaClient.js";
import { tieneFuncion } from "../lib/plans.js";

// POST /api/analytics/menu-view/:slug (público)
export async function trackMenuView(req, res) {
  try {
    const { slug } = req.params;

    const business = await prisma.business.findUnique({
      where: { slug },
      select: { id: true },
    });

    if (!business) {
      return res.status(404).json({ message: "Negocio no encontrado" });
    }

    // Extraer metadata
    const userAgent = req.headers["user-agent"] || null;
    const ipAddress = req.ip || req.connection.remoteAddress || null;
    const referer = req.headers.referer || req.headers.referrer || null;

    // El menu publico manda source: "QR" cuando la URL traia ?src=qr, que es
    // lo que codifica el QR impreso. Cualquier otro valor cae en DIRECT: el
    // parametro viene del cliente y no se puede confiar a ciegas.
    const source = String(req.body?.source || "").toUpperCase() === "QR" ? "QR" : "DIRECT";

    await prisma.menuView.create({
      data: {
        businessId: business.id,
        userAgent,
        ipAddress,
        referer,
        source,
      },
    });

    return res.status(201).json({ message: "Vista registrada" });
  } catch (error) {
    console.error("Error registrando vista:", error);
    return res.status(500).json({ message: "Error registrando vista" });
  }
}

// POST /api/analytics/product-click (público)
export async function trackProductClick(req, res) {
  try {
    const { productId, businessId } = req.body;

    if (!businessId) {
      return res.status(400).json({ message: "businessId requerido" });
    }

    // BUG-03: verificar que productId pertenece al negocio
    const numProductId = productId ? Number(productId) : null;
    if (numProductId) {
      const product = await prisma.product.findFirst({
        where: { id: numProductId, businessId: Number(businessId) },
        select: { id: true },
      });
      if (!product) return res.status(400).json({ message: "Producto no encontrado" });
    }

    // Extraer metadata
    const userAgent = req.headers["user-agent"] || null;
    const ipAddress = req.ip || req.connection.remoteAddress || null;

    await prisma.productClick.create({
      data: {
        businessId: Number(businessId),
        productId: numProductId,
        userAgent,
        ipAddress,
      },
    });

    return res.status(201).json({ message: "Click registrado" });
  } catch (error) {
    console.error("Error registrando click:", error);
    return res.status(500).json({ message: "Error registrando click" });
  }
}

// GET /api/business/:businessId/analytics/summary (autenticado)
//
// Los contadores (visitas, clicks, escaneos) son para todos los planes: los usa
// el dashboard inicial. El detalle —productos más clickeados y la curva de
// visitas por día— es el panel de estadísticas, que es de Premium.
export async function getAnalyticsSummary(req, res) {
  try {
    const businessId = Number(req.params.businessId);

    // Verificar permisos (agregar middleware requireAuth antes)
    const business = await prisma.business.findUnique({
      where: { id: businessId },
      select: { ownerId: true, plan: true },
    });

    if (!business || (req.user.role !== "SUPERADMIN" && business.ownerId !== req.user.id)) {
      return res.status(403).json({ message: "No autorizado" });
    }

    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const last7Days = new Date(today);
    last7Days.setDate(last7Days.getDate() - 7);
    const last30Days = new Date(today);
    last30Days.setDate(last30Days.getDate() - 30);

    // Total de vistas
    const totalViews = await prisma.menuView.count({
      where: { businessId },
    });

    // Vistas últimos 7 días
    const viewsLast7Days = await prisma.menuView.count({
      where: {
        businessId,
        viewedAt: { gte: last7Days },
      },
    });

    // Vistas últimos 30 días
    const viewsLast30Days = await prisma.menuView.count({
      where: {
        businessId,
        viewedAt: { gte: last30Days },
      },
    });

    // Vistas hoy
    const viewsToday = await prisma.menuView.count({
      where: {
        businessId,
        viewedAt: { gte: today },
      },
    });

    // Total de clicks en productos
    const totalClicks = await prisma.productClick.count({
      where: { businessId },
    });

    // Clicks últimos 7 días
    const clicksLast7Days = await prisma.productClick.count({
      where: {
        businessId,
        clickedAt: { gte: last7Days },
      },
    });

    // Productos más clickeados (top 10)
    const topProducts = await prisma.productClick.groupBy({
      by: ["productId"],
      where: {
        businessId,
        productId: { not: null },
      },
      _count: { productId: true },
      orderBy: { _count: { productId: "desc" } },
      take: 10,
    });

    // Obtener info de los productos
    const productIds = topProducts.map((p) => p.productId).filter(Boolean);
    const products = await prisma.product.findMany({
      where: { id: { in: productIds } },
      select: { id: true, name: true },
    });

    const topProductsWithNames = topProducts.map((p) => {
      const product = products.find((pr) => pr.id === p.productId);
      return {
        productId: p.productId,
        productName: product?.name || "Producto eliminado",
        clicks: p._count.productId,
      };
    });

    // Vistas por día (últimos 30 días)
    const viewsByDayRaw = await prisma.$queryRaw`
      SELECT
        "viewedAt"::date as date,
        COUNT(*)::int as count
      FROM menu_views
      WHERE "businessId" = ${businessId}
        AND "viewedAt" >= ${last30Days}
      GROUP BY "viewedAt"::date
      ORDER BY date ASC
    `;

    const viewsByDay = viewsByDayRaw.map((row) => ({
      date: row.date instanceof Date ? row.date.toISOString().split("T")[0] : String(row.date),
      count: Number(row.count),
    }));

    // Escaneos del QR: el subconjunto de vistas que entraron por el codigo
    // impreso (?src=qr). Se cuentan aparte para poder responder "¿el cartel
    // sirve?" sin que las visitas por link contaminen el numero.
    const [qrScansTotal, qrScansToday, qrScansLast7Days, qrScansLast30Days] = await Promise.all([
      prisma.menuView.count({ where: { businessId, source: "QR" } }),
      prisma.menuView.count({ where: { businessId, source: "QR", viewedAt: { gte: today } } }),
      prisma.menuView.count({ where: { businessId, source: "QR", viewedAt: { gte: last7Days } } }),
      prisma.menuView.count({ where: { businessId, source: "QR", viewedAt: { gte: last30Days } } }),
    ]);

    const conDetalle = req.user.role === "SUPERADMIN" || tieneFuncion(business.plan, "estadisticas");

    return res.json({
      // El frontend usa esto para decidir entre el panel y el upsell, sin tener
      // que adivinar el plan desde el localStorage.
      detalleDisponible: conDetalle,
      summary: {
        totalViews,
        viewsToday,
        viewsLast7Days,
        viewsLast30Days,
        totalClicks,
        clicksLast7Days,
        qrScansTotal,
        qrScansToday,
        qrScansLast7Days,
        qrScansLast30Days,
      },
      topProducts: conDetalle ? topProductsWithNames : [],
      viewsByDay: conDetalle ? viewsByDay : [],
    });
  } catch (error) {
    console.error("Error obteniendo analytics:", error);
    return res.status(500).json({ message: "Error obteniendo estadísticas" });
  }
}

// GET /api/analytics/business/:businessId/premium — solo PREMIUM
export async function getPremiumAnalytics(req, res) {
  try {
    const businessId = Number(req.params.businessId);

    const business = await prisma.business.findUnique({
      where: { id: businessId },
      select: { ownerId: true, plan: true },
    });

    if (!business || (req.user.role !== "SUPERADMIN" && business.ownerId !== req.user.id)) {
      return res.status(403).json({ message: "No autorizado" });
    }
    if (req.user.role !== "SUPERADMIN" && !tieneFuncion(business.plan, "estadisticas")) {
      return res.status(403).json({ message: "Disponible solo en plan Premium", code: "PREMIUM_REQUIRED" });
    }

    const now = new Date();
    const last30Days = new Date(now);
    last30Days.setDate(last30Days.getDate() - 30);

    const startOfThisWeek = new Date(now);
    startOfThisWeek.setDate(now.getDate() - now.getDay());
    startOfThisWeek.setHours(0, 0, 0, 0);
    const startOfLastWeek = new Date(startOfThisWeek);
    startOfLastWeek.setDate(startOfLastWeek.getDate() - 7);

    const [hourlyRaw, thisWeekViews, lastWeekViews, thisWeekClicks, lastWeekClicks, categoryClicksRaw] = await Promise.all([
      prisma.$queryRaw`
        SELECT EXTRACT(HOUR FROM "viewedAt")::int AS hour, COUNT(*)::int AS count
        FROM menu_views
        WHERE "businessId" = ${businessId} AND "viewedAt" >= ${last30Days}
        GROUP BY hour ORDER BY hour ASC
      `,
      prisma.menuView.count({ where: { businessId, viewedAt: { gte: startOfThisWeek } } }),
      prisma.menuView.count({ where: { businessId, viewedAt: { gte: startOfLastWeek, lt: startOfThisWeek } } }),
      prisma.productClick.count({ where: { businessId, clickedAt: { gte: startOfThisWeek } } }),
      prisma.productClick.count({ where: { businessId, clickedAt: { gte: startOfLastWeek, lt: startOfThisWeek } } }),
      prisma.$queryRaw`
        SELECT COALESCE(c.name, 'Sin categoría') AS name, COUNT(pc.id)::int AS clicks
        FROM product_clicks pc
        JOIN "Product" p ON p.id = pc."productId"
        LEFT JOIN "Category" c ON c.id = p."categoryId"
        WHERE pc."businessId" = ${businessId} AND pc."clickedAt" >= ${last30Days}
        GROUP BY c.name ORDER BY clicks DESC LIMIT 10
      `,
    ]);

    return res.json({
      hourlyVisits: hourlyRaw.map(r => ({ hour: Number(r.hour), count: Number(r.count) })),
      weeklyTrend: { thisWeekViews, lastWeekViews, thisWeekClicks, lastWeekClicks },
      categoryClicks: categoryClicksRaw.map(r => ({ name: r.name, clicks: Number(r.clicks) })),
    });
  } catch (error) {
    console.error("Error obteniendo analytics premium:", error);
    return res.status(500).json({ message: "Error obteniendo estadísticas premium" });
  }
}