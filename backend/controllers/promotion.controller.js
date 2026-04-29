// controllers/promotion.controller.js
import prisma from "../prismaClient.js";

async function getOwnBusiness(userId) {
  return prisma.business.findFirst({ where: { ownerId: userId } });
}

// GET /api/promotions
export const listPromotions = async (req, res) => {
  try {
    const business = await getOwnBusiness(req.user.id);
    if (!business) return res.status(404).json({ message: "Negocio no encontrado" });

    const promotions = await prisma.promotion.findMany({
      where: { businessId: business.id },
      include: { product: { select: { id: true, name: true } } },
      orderBy: [{ startDate: "desc" }, { id: "desc" }],
    });
    return res.json({ promotions });
  } catch (e) {
    console.error("listPromotions error:", e);
    return res.status(500).json({ message: "Error listando promociones" });
  }
};

// POST /api/promotions
export const createPromotion = async (req, res) => {
  try {
    const business = await getOwnBusiness(req.user.id);
    if (!business) return res.status(404).json({ message: "Negocio no encontrado" });

    const { name, description, discountType, discountValue, startDate, endDate, productId, isActive } = req.body || {};

    if (!name?.trim()) return res.status(400).json({ message: "El nombre es obligatorio" });
    if (!["PERCENTAGE", "FIXED"].includes(discountType)) return res.status(400).json({ message: "Tipo de descuento inválido (PERCENTAGE o FIXED)" });
    if (!Number.isFinite(Number(discountValue)) || Number(discountValue) <= 0) return res.status(400).json({ message: "El valor del descuento debe ser mayor a 0" });
    if (discountType === "PERCENTAGE" && Number(discountValue) > 100) return res.status(400).json({ message: "El porcentaje no puede superar 100" });
    if (!startDate || !endDate) return res.status(400).json({ message: "Las fechas de inicio y fin son obligatorias" });
    if (new Date(startDate) >= new Date(endDate)) return res.status(400).json({ message: "La fecha de fin debe ser posterior a la de inicio" });

    if (productId) {
      const product = await prisma.product.findFirst({ where: { id: Number(productId), businessId: business.id } });
      if (!product) return res.status(404).json({ message: "Producto no encontrado" });
    }

    const promotion = await prisma.promotion.create({
      data: {
        businessId: business.id,
        productId: productId ? Number(productId) : null,
        name: name.trim().slice(0, 255),
        description: description?.trim().slice(0, 1000) || null,
        discountType,
        discountValue: Number(discountValue),
        startDate: new Date(startDate),
        endDate: new Date(endDate),
        isActive: isActive !== false,
      },
      include: { product: { select: { id: true, name: true } } },
    });

    return res.status(201).json({ promotion });
  } catch (e) {
    console.error("createPromotion error:", e);
    return res.status(500).json({ message: "Error creando promoción" });
  }
};

// PATCH /api/promotions/:id
export const updatePromotion = async (req, res) => {
  try {
    const business = await getOwnBusiness(req.user.id);
    if (!business) return res.status(404).json({ message: "Negocio no encontrado" });

    const id = Number(req.params.id);
    if (!id) return res.status(400).json({ message: "ID inválido" });

    const owned = await prisma.promotion.findFirst({ where: { id, businessId: business.id } });
    if (!owned) return res.status(404).json({ message: "Promoción no encontrada" });

    const { name, description, discountType, discountValue, startDate, endDate, productId, isActive } = req.body || {};
    const data = {};

    if (name !== undefined) data.name = String(name).trim().slice(0, 255);
    if (description !== undefined) data.description = description?.trim().slice(0, 1000) || null;
    if (discountType !== undefined) {
      if (!["PERCENTAGE", "FIXED"].includes(discountType)) return res.status(400).json({ message: "Tipo de descuento inválido" });
      data.discountType = discountType;
    }
    if (discountValue !== undefined) {
      if (!Number.isFinite(Number(discountValue)) || Number(discountValue) <= 0) return res.status(400).json({ message: "El valor del descuento debe ser mayor a 0" });
      data.discountValue = Number(discountValue);
    }
    if (startDate !== undefined) data.startDate = new Date(startDate);
    if (endDate !== undefined) data.endDate = new Date(endDate);
    if (isActive !== undefined) data.isActive = !!isActive;
    if (productId !== undefined) {
      if (productId) {
        const product = await prisma.product.findFirst({ where: { id: Number(productId), businessId: business.id } });
        if (!product) return res.status(404).json({ message: "Producto no encontrado" });
        data.productId = Number(productId);
      } else {
        data.productId = null;
      }
    }

    const promotion = await prisma.promotion.update({
      where: { id },
      data,
      include: { product: { select: { id: true, name: true } } },
    });
    return res.json({ promotion });
  } catch (e) {
    console.error("updatePromotion error:", e);
    return res.status(500).json({ message: "Error actualizando promoción" });
  }
};

// DELETE /api/promotions/:id
export const deletePromotion = async (req, res) => {
  try {
    const business = await getOwnBusiness(req.user.id);
    if (!business) return res.status(404).json({ message: "Negocio no encontrado" });

    const id = Number(req.params.id);
    if (!id) return res.status(400).json({ message: "ID inválido" });

    const owned = await prisma.promotion.findFirst({ where: { id, businessId: business.id } });
    if (!owned) return res.status(404).json({ message: "Promoción no encontrada" });

    await prisma.promotion.delete({ where: { id } });
    return res.json({ ok: true });
  } catch (e) {
    console.error("deletePromotion error:", e);
    return res.status(500).json({ message: "Error eliminando promoción" });
  }
};
