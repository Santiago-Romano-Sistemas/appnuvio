// routes/menu.routes.js - CON MÓDULO 5 (PRODUCTOS DESTACADOS)
import { Router } from "express";
import { prisma } from "../prismaClient.js";
import QRCode from "qrcode"; 

const router = Router();

// ✅ QR público (no auth): /api/menu/:slug/qr.png
router.get("/:slug/qr.png", async (req, res) => {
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
    const publicUrl = `${FRONTEND_PUBLIC_URL}/m/${business.slug}`;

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
      },
    });

    if (!business || !business.isActive) {
      return res
        .status(404)
        .json({ message: "Menú no disponible para este negocio" });
    }

    const productFilter = { status: "ACTIVE", isAvailable: true };
    const productOrder = [{ isFeatured: "desc" }, { sortOrder: "asc" }];
    const categoryInclude = {
      sections: {
        where: { isActive: true },
        orderBy: { sortOrder: "asc" },
        include: { products: { where: productFilter, orderBy: productOrder } },
      },
      products: { where: { ...productFilter, sectionId: null }, orderBy: productOrder },
    };

    function formatCategory(cat) {
      return {
        id: cat.id,
        name: cat.name,
        imageUrl: cat.imageUrl,
        sortOrder: cat.sortOrder,
        superCategoryId: cat.superCategoryId ?? null,
        sections: cat.sections.map((s) => ({
          id: s.id, name: s.name, sortOrder: s.sortOrder, products: s.products,
        })),
        products: cat.products,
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

    const ungroupedProducts = await prisma.product.findMany({
      where: { businessId: business.id, ...productFilter, categoryId: null },
      orderBy: productOrder,
    });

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
      },
      superCategories,
      categories,
      ungroupedProducts,
    });
  } catch (error) {
    console.error("Error obteniendo menú público:", error);
    res.status(500).json({ message: "Error obteniendo menú" });
  }
});

export default router;