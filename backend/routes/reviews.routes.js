// routes/reviews.routes.js — Reseñas públicas del menú
import { Router } from "express";
import { prisma } from "../prismaClient.js";

const router = Router();

/** GET /api/reviews/:slug — Todas las reseñas de un negocio (público) */
router.get("/:slug", async (req, res) => {
  try {
    const { slug } = req.params;

    const business = await prisma.business.findUnique({
      where: { slug },
      select: { id: true, isActive: true, menuConfig: true },
    });

    if (!business || !business.isActive) {
      return res.status(404).json({ message: "Negocio no encontrado" });
    }

    if (business.menuConfig?.reviewsEnabled === false) {
      return res.status(403).json({ message: "Las reseñas están deshabilitadas para este negocio" });
    }

    const reviews = await prisma.review.findMany({
      where: { businessId: business.id },
      orderBy: { createdAt: "desc" },
      select: { id: true, author: true, rating: true, text: true, createdAt: true },
    });

    const average =
      reviews.length
        ? Math.round((reviews.reduce((s, r) => s + r.rating, 0) / reviews.length) * 10) / 10
        : null;

    return res.json({ reviews, average, count: reviews.length });
  } catch (error) {
    console.error("Error obteniendo reseñas:", error);
    return res.status(500).json({ message: "Error obteniendo reseñas" });
  }
});

/** POST /api/reviews/:slug — Crear nueva reseña (público, 1 por IP) */
router.post("/:slug", async (req, res) => {
  try {
    const { slug } = req.params;
    const { author, rating, text } = req.body;

    // Validar campos
    if (!author?.trim() || rating == null || !text?.trim()) {
      return res.status(400).json({ message: "Faltan campos requeridos" });
    }

    const numRating = Number(rating);
    if (isNaN(numRating) || numRating < 0.5 || numRating > 5) {
      return res.status(400).json({ message: "Calificación inválida (0.5 a 5)" });
    }

    // Redondear al 0.5 más cercano
    const normalizedRating = Math.round(numRating * 2) / 2;

    const business = await prisma.business.findUnique({
      where: { slug },
      select: { id: true, isActive: true, menuConfig: true },
    });

    if (!business || !business.isActive) {
      return res.status(404).json({ message: "Negocio no encontrado" });
    }

    if (business.menuConfig?.reviewsEnabled === false) {
      return res.status(403).json({ message: "Las reseñas están deshabilitadas para este negocio" });
    }

    // Obtener IP real (proxy-aware)
    const ip =
      String(req.headers["x-forwarded-for"] ?? "").split(",")[0].trim() ||
      req.ip ||
      "unknown";

    // 1 reseña por IP por negocio
    const existing = await prisma.review.findFirst({
      where: { businessId: business.id, ipAddress: ip },
    });

    if (existing) {
      return res.status(409).json({
        message: "Ya publicaste una reseña desde este dispositivo",
      });
    }

    const review = await prisma.review.create({
      data: {
        businessId: business.id,
        author: author.trim().slice(0, 100),
        rating: normalizedRating,
        text: text.trim().slice(0, 1000),
        ipAddress: ip,
      },
      select: { id: true, author: true, rating: true, text: true, createdAt: true },
    });

    return res.status(201).json(review);
  } catch (error) {
    console.error("Error creando reseña:", error);
    return res.status(500).json({ message: "Error al publicar la reseña" });
  }
});

export default router;
