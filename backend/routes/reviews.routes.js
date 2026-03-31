// routes/reviews.routes.js — Reseñas públicas del menú
import { Router } from "express";
import rateLimit from "express-rate-limit";
import { prisma } from "../prismaClient.js";

const reviewsLimiter = rateLimit({
  windowMs: 60_000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Demasiadas solicitudes. Esperá un momento." },
});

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
router.post("/:slug", reviewsLimiter, async (req, res) => {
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

/** GET /api/reviews/:slug/mine — Obtener reseña propia por IP (migración) */
router.get("/:slug/mine", async (req, res) => {
  try {
    const { slug } = req.params;
    const business = await prisma.business.findUnique({
      where: { slug },
      select: { id: true, isActive: true },
    });
    if (!business || !business.isActive) return res.status(404).json({ message: "Negocio no encontrado" });

    const ip =
      String(req.headers["x-forwarded-for"] ?? "").split(",")[0].trim() ||
      req.ip ||
      "unknown";

    const review = await prisma.review.findFirst({
      where: { businessId: business.id, ipAddress: ip },
      select: { id: true, author: true, rating: true, text: true, createdAt: true },
    });

    if (!review) return res.status(404).json({ message: "Sin reseña" });
    return res.json(review);
  } catch (error) {
    console.error("Error buscando reseña propia:", error);
    return res.status(500).json({ message: "Error" });
  }
});

/** PUT /api/reviews/:slug/:id — Editar reseña propia (por IP) */
router.put("/:slug/:id", reviewsLimiter, async (req, res) => {
  try {
    const { slug, id } = req.params;
    const { rating, text } = req.body;

    if (rating == null || !text?.trim()) {
      return res.status(400).json({ message: "Faltan campos requeridos" });
    }

    const numRating = Number(rating);
    if (isNaN(numRating) || numRating < 0.5 || numRating > 5) {
      return res.status(400).json({ message: "Calificación inválida" });
    }

    const business = await prisma.business.findUnique({
      where: { slug },
      select: { id: true, isActive: true },
    });
    if (!business || !business.isActive) {
      return res.status(404).json({ message: "Negocio no encontrado" });
    }

    const ip =
      String(req.headers["x-forwarded-for"] ?? "").split(",")[0].trim() ||
      req.ip ||
      "unknown";

    const review = await prisma.review.findFirst({
      where: { id: Number(id), businessId: business.id },
    });

    if (!review) return res.status(404).json({ message: "Reseña no encontrada" });
    if (review.ipAddress !== ip) return res.status(403).json({ message: "No podés editar esta reseña" });

    const normalizedRating = Math.round(numRating * 2) / 2;
    const updated = await prisma.review.update({
      where: { id: review.id },
      data: { rating: normalizedRating, text: text.trim().slice(0, 1000) },
      select: { id: true, author: true, rating: true, text: true, createdAt: true },
    });

    return res.json(updated);
  } catch (error) {
    console.error("Error editando reseña:", error);
    return res.status(500).json({ message: "Error al editar la reseña" });
  }
});

/** DELETE /api/reviews/:slug/:id — Eliminar reseña propia (por IP) */
router.delete("/:slug/:id", reviewsLimiter, async (req, res) => {
  try {
    const { slug, id } = req.params;

    const business = await prisma.business.findUnique({
      where: { slug },
      select: { id: true, isActive: true },
    });
    if (!business || !business.isActive) {
      return res.status(404).json({ message: "Negocio no encontrado" });
    }

    const ip =
      String(req.headers["x-forwarded-for"] ?? "").split(",")[0].trim() ||
      req.ip ||
      "unknown";

    const review = await prisma.review.findFirst({
      where: { id: Number(id), businessId: business.id },
    });

    if (!review) return res.status(404).json({ message: "Reseña no encontrada" });
    if (review.ipAddress !== ip) return res.status(403).json({ message: "No podés eliminar esta reseña" });

    await prisma.review.delete({ where: { id: review.id } });
    return res.json({ message: "Reseña eliminada" });
  } catch (error) {
    console.error("Error eliminando reseña:", error);
    return res.status(500).json({ message: "Error al eliminar la reseña" });
  }
});

export default router;
