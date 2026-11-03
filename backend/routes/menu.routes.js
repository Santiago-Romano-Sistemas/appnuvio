// routes/menu.routes.js - CON MÓDULO 5 (PRODUCTOS DESTACADOS)
import { Router } from "express";
import { prisma } from "../prismaClient.js";
import QRCode from "qrcode";
import { tieneFuncion } from "../lib/plans.js";
import rateLimit from "express-rate-limit";
import { obtenerRatingCacheado, urlDejarResena, urlVerResenas } from "../lib/googlePlaces.js";

const router = Router();

// ✅ QR público (no auth): /api/menu/:slug/qr
// Sin extension como ruta principal (el CDN se queda con las URLs .png antes
// de que lleguen a Express); .png sigue respondiendo por compatibilidad.
const qrDeMenu = async (req, res) => {
  try {
    const { slug } = req.params;

    const business = await prisma.business.findUnique({
      where: { slug },
      select: { id: true, name: true, slug: true, isActive: true },
    });

    if (!business || !business.isActive) {
      return res.status(404).json({ message: "Menú no disponible para este negocio" });
    }

    const FRONTEND_PUBLIC_URL = process.env.FRONTEND_PUBLIC_URL ?? "http://localhost:3000";
    // ?src=qr es lo que despues permite separar "escaneos del QR" de las
    // visitas que llegan por link o redes. Va en el QR impreso, asi que el
    // parametro no se puede cambiar sin reimprimir: tratarlo como estable.
    const publicUrl = `${FRONTEND_PUBLIC_URL}/m/${business.slug}?src=qr`;

    const pngBuffer = await QRCode.toBuffer(publicUrl, {
      type: "png",
      errorCorrectionLevel: "H",
      margin: 2,
      scale: 8,
    });

    res.setHeader("Content-Type", "image/png");
    res.setHeader("Cache-Control", "public, max-age=3600");
    return res.send(pngBuffer);
  } catch (e) {
    console.error("Error generando QR:", e);
    return res.status(500).json({ message: "Error generando QR" });
  }
};

router.get("/:slug/qr", qrDeMenu);
router.get("/:slug/qr.png", qrDeMenu);

// ⭐ Puntaje de Google del negocio (público): reemplaza al sistema de reseñas
// propio. Va aparte del GET /:slug a propósito: si Google tarda o falla, el
// menú tiene que cargar igual, y el puntaje aparece cuando llega.
//
// El rating se lee de un cache en la base (lib/googlePlaces.js), así que la
// mayoría de las visitas no le pegan a la Places API. El limiter es por si
// alguien lo llama en loop justo cuando el cache está vencido.
const googleRatingLimiter = rateLimit({
  windowMs: 60 * 1000, max: 60, standardHeaders: true, legacyHeaders: false,
});

router.get("/:slug/google-rating", googleRatingLimiter, async (req, res) => {
  try {
    const business = await prisma.business.findUnique({
      where: { slug: req.params.slug },
      select: {
        id: true, isActive: true,
        googlePlaceId: true, googleRating: true, googleRatingCount: true, googleRatingAt: true,
      },
    });
    if (!business || !business.isActive) {
      return res.status(404).json({ message: "Menú no disponible para este negocio" });
    }

    // Sin lugar vinculado no es un error: el dueño todavía no lo configuró.
    if (!business.googlePlaceId) return res.json({ disponible: false });

    const urls = {
      urlResena: urlDejarResena(business.googlePlaceId),
      urlVerResenas: urlVerResenas(business.googlePlaceId),
    };

    try {
      const { rating, total } = await obtenerRatingCacheado(business);
      // El puntaje cambia poco: que el navegador lo reuse un rato evita pedirlo
      // de nuevo cada vez que el comensal vuelve a la pestaña.
      res.setHeader("Cache-Control", "public, max-age=600");
      return res.json({ disponible: true, rating, total, ...urls });
    } catch {
      // Google no respondió y no hay cache: igual se ofrece el botón para
      // dejar la reseña, que no depende de la API.
      return res.json({ disponible: true, rating: null, total: 0, ...urls });
    }
  } catch (error) {
    console.error("Error obteniendo rating de Google:", error);
    return res.status(500).json({ message: "Error obteniendo el puntaje de Google" });
  }
});


// ✨ Endpoint público: menú por slug de negocio (CON MÓDULO 5)
router.get("/:slug", async (req, res) => {
  try {
    const { slug } = req.params;

    const business = await prisma.business.findUnique({
      where: { slug },
      select: {
        id: true,
        name: true,
        slug: true,
        whatsapp: true,
        address: true,
        isActive: true,
        businessType: true,
        // MÓDULO 4: Campos adicionales
        description: true,
        logo: true,
        instagram: true,
        facebook: true,
        website: true,
        telegram: true,
        twitterX: true,
        contactEmail: true,
        hours: true,
        menuConfig: true,
        cbu: true,
        alias: true,
        mapEmbed: true,
        plan: true,
      },
    });

    if (!business || !business.isActive) {
      return res
        .status(404)
        .json({ message: "Menú no disponible para este negocio" });
    }

    const productFilter = { status: "ACTIVE", isAvailable: true };
    const productOrder = [{ isFeatured: "desc" }, { sortOrder: "asc" }];

    // variantLinks solo si la migración ya fue aplicada
    const hasVariantLinks = !!prisma.productVariantGroup?.findMany;
    const productInclude = hasVariantLinks
      ? { variantLinks: { select: { variantGroupId: true } } }
      : {};

    const categoryInclude = {
      sections: {
        where: { isActive: true },
        orderBy: { sortOrder: "asc" },
        include: { products: { where: productFilter, orderBy: productOrder, include: productInclude } },
      },
      products: { where: { ...productFilter, sectionId: null }, orderBy: productOrder, include: productInclude },
    };

    function flattenProduct(p) {
      if (!hasVariantLinks) return p;
      const { variantLinks, ...rest } = p;
      return { ...rest, variantGroupIds: (variantLinks ?? []).map((l) => l.variantGroupId) };
    }

    function formatCategory(cat) {
      return {
        id: cat.id,
        name: cat.name,
        imageUrl: cat.imageUrl,
        sortOrder: cat.sortOrder,
        superCategoryId: cat.superCategoryId ?? null,
        sections: cat.sections.map((s) => ({
          id: s.id, name: s.name, sortOrder: s.sortOrder,
          products: s.products.map(flattenProduct),
        })),
        products: cat.products.map(flattenProduct),
      };
    }

    function hasContent(cat) {
      return cat.sections.some((s) => s.products.length > 0) || cat.products.length > 0;
    }

    // Super categorías activas con sus categorías anidadas
    const rawSuperCategories = await prisma.superCategory.findMany({
      where: { businessId: business.id, isActive: true },
      orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
      include: {
        categories: {
          where: { isActive: true },
          orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
          include: categoryInclude,
        },
      },
    });

    // Categorías sin super categoría
    const rawCategories = await prisma.category.findMany({
      where: { businessId: business.id, isActive: true, superCategoryId: null },
      orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
      include: categoryInclude,
    });

    const rawUngrouped = await prisma.product.findMany({
      where: { businessId: business.id, ...productFilter, categoryId: null },
      orderBy: productOrder,
      include: productInclude,
    });
    const ungroupedProducts = rawUngrouped.map(flattenProduct);

    // Grupos de variantes activos del negocio
    let variantGroups = [];
    try {
      if (prisma.variantGroup?.findMany) {
        const rawGroups = await prisma.variantGroup.findMany({
          where: { businessId: business.id, isActive: true },
          include: { options: { where: { isActive: true } } },
          orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
        });
        variantGroups = rawGroups.map((g) => ({
          id: g.id,
          name: g.name,
          required: g.required,
          multiSelect: g.multiSelect,
          sortOrder: g.sortOrder,
          options: (g.options ?? [])
            .slice()
            .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0) || a.id - b.id)
            .map((o) => ({
              id: o.id,
              name: o.name,
              priceAdjust: o.priceAdjust ?? 0,
              sortOrder: o.sortOrder ?? 0,
            })),
        }));
      }
    } catch (err) {
      console.error("[menu] variantGroups query error:", err?.message || err);
    }

    // Sabores activos del negocio (típico heladería). Si no hay tabla todavía
    // (deploy donde la migración aún no corrió), devolvemos [] sin romper.
    let flavors = [];
    try {
      if (prisma.flavor?.findMany) {
        flavors = await prisma.flavor.findMany({
          where: { businessId: business.id, isActive: true },
          orderBy: [{ category: "asc" }, { sortOrder: "asc" }, { id: "asc" }],
          select: { id: true, name: true, category: true },
        });
      }
    } catch { /* tabla aún no migrada — el menú público sigue funcionando sin sabores */ }

    // Promociones activas (dentro del rango de fechas y con isActive=true)
    let promotions = [];
    try {
      const now = new Date();
      promotions = await prisma.promotion.findMany({
        where: {
          businessId: business.id,
          isActive: true,
          startDate: { lte: now },
          endDate: { gte: now },
        },
        select: { id: true, productId: true, productIds: true, categoryIds: true, name: true, discountType: true, discountValue: true },
      });
      // Las promos viejas tenían un solo productId: se pasan al formato nuevo.
      promotions = promotions.map((p) => ({
        id: p.id,
        name: p.name,
        discountType: p.discountType,
        discountValue: Number(p.discountValue),
        productIds: p.productIds?.length ? p.productIds : p.productId ? [p.productId] : [],
        categoryIds: p.categoryIds ?? [],
      }));
    } catch { /* por si la migración aún no corrió en algún deploy */ }

    const superCategories = rawSuperCategories
      .map((sc) => ({
        id: sc.id, name: sc.name, sortOrder: sc.sortOrder,
        categories: sc.categories.map(formatCategory).filter(hasContent),
      }))
      .filter((sc) => sc.categories.length > 0);

    const categories = rawCategories.map(formatCategory).filter(hasContent);

    res.json({
      business: {
        id: business.id,
        name: business.name,
        slug: business.slug,
        businessType: business.businessType,
        whatsapp: business.whatsapp,
        address: business.address,
        description: business.description,
        logo: business.logo,
        instagram: business.instagram,
        facebook: business.facebook,
        website: business.website,
        telegram: business.telegram,
        twitterX: business.twitterX,
        contactEmail: business.contactEmail,
        hours: business.hours,
        menuConfig: business.menuConfig,
        cbu: business.cbu,
        alias: business.alias,
        mapEmbed: business.mapEmbed,
        // Se publica qué funciones están habilitadas y no el plan en sí: al
        // comensal no le importa cuánto paga el negocio, y así no queda
        // expuesto en una respuesta pública.
        features: {
          mozoVirtual: tieneFuncion(business.plan, "mozoVirtual"),
        },
      },
      superCategories,
      categories,
      ungroupedProducts,
      flavors,
      promotions,
      variantGroups,
    });
  } catch (error) {
    console.error("Error obteniendo menú público:", error);
    res.status(500).json({ message: "Error obteniendo menú" });
  }
});

export default router;