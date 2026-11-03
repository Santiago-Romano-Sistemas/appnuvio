// controllers/promotion.controller.js
import prisma from "../prismaClient.js";

async function getOwnBusiness(userId) {
  return prisma.business.findFirst({ where: { ownerId: userId } });
}

// Normaliza el alcance de una promo. Acepta el formato nuevo (productIds /
// categoryIds) y el viejo (productId). Ambas listas vacías = toda la tienda.
// Devuelve { productIds, categoryIds } o lanza { status, message }.
async function resolveScope(body, businessId) {
  const toIds = (v) =>
    Array.isArray(v)
      ? [...new Set(v.map(Number).filter((n) => Number.isInteger(n) && n > 0))].slice(0, 500)
      : [];

  let productIds = toIds(body.productIds);
  const categoryIds = toIds(body.categoryIds);
  if (body.productIds === undefined && body.productId) productIds = toIds([body.productId]);

  if (productIds.length) {
    const count = await prisma.product.count({ where: { id: { in: productIds }, businessId } });
    if (count !== productIds.length) throw { status: 404, message: "Algún producto no existe en tu negocio" };
  }
  if (categoryIds.length) {
    const count = await prisma.category.count({ where: { id: { in: categoryIds }, businessId } });
    if (count !== categoryIds.length) throw { status: 404, message: "Alguna categoría no existe en tu negocio" };
  }
  return { productIds, categoryIds };
}

const promoInclude = { product: { select: { id: true, name: true } } };

// Las promos viejas guardaban un solo productId: se exponen con el formato nuevo.
function serialize(p) {
  const productIds = p.productIds?.length ? p.productIds : p.productId ? [p.productId] : [];
  return { ...p, productIds, categoryIds: p.categoryIds ?? [] };
}

function validateDiscount(discountType, discountValue) {
  if (!["PERCENTAGE", "FIXED"].includes(discountType)) return "Tipo de descuento inválido (PERCENTAGE o FIXED)";
  if (!Number.isFinite(Number(discountValue)) || Number(discountValue) <= 0) return "El valor del descuento debe ser mayor a 0";
  if (discountType === "PERCENTAGE" && Number(discountValue) > 100) return "El porcentaje no puede superar 100";
  return null;
}

// GET /api/promotions
export const listPromotions = async (req, res) => {
  try {
    const business = await getOwnBusiness(req.user.id);
    if (!business) return res.status(404).json({ message: "Negocio no encontrado" });

    const promotions = await prisma.promotion.findMany({
      where: { businessId: business.id },
      include: promoInclude,
      orderBy: [{ startDate: "desc" }, { id: "desc" }],
    });
    return res.json({ promotions: promotions.map(serialize) });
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

    const { name, description, discountType, discountValue, startDate, endDate, isActive } = req.body || {};

    if (!name?.trim()) return res.status(400).json({ message: "El nombre es obligatorio" });
    const discountError = validateDiscount(discountType, discountValue);
    if (discountError) return res.status(400).json({ message: discountError });
    if (!startDate || !endDate) return res.status(400).json({ message: "Las fechas de inicio y fin son obligatorias" });
    if (new Date(startDate) >= new Date(endDate)) return res.status(400).json({ message: "La fecha de fin debe ser posterior a la de inicio" });

    const scope = await resolveScope(req.body || {}, business.id);

    const promotion = await prisma.promotion.create({
      data: {
        businessId: business.id,
        productId: null,
        productIds: scope.productIds,
        categoryIds: scope.categoryIds,
        name: name.trim().slice(0, 255),
        description: description?.trim().slice(0, 1000) || null,
        discountType,
        discountValue: Number(discountValue),
        startDate: new Date(startDate),
        endDate: new Date(endDate),
        isActive: isActive !== false,
      },
      include: promoInclude,
    });

    return res.status(201).json({ promotion: serialize(promotion) });
  } catch (e) {
    if (e?.status) return res.status(e.status).json({ message: e.message });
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

    const body = req.body || {};
    const { name, description, discountType, discountValue, startDate, endDate, isActive } = body;
    const data = {};

    if (name !== undefined) data.name = String(name).trim().slice(0, 255);
    if (description !== undefined) data.description = description?.trim().slice(0, 1000) || null;
    if (discountType !== undefined || discountValue !== undefined) {
      const type = discountType ?? owned.discountType;
      const value = discountValue ?? Number(owned.discountValue);
      const discountError = validateDiscount(type, value);
      if (discountError) return res.status(400).json({ message: discountError });
      data.discountType = type;
      data.discountValue = Number(value);
    }
    if (startDate !== undefined) data.startDate = new Date(startDate);
    if (endDate !== undefined) data.endDate = new Date(endDate);
    if (isActive !== undefined) data.isActive = !!isActive;

    if (body.productIds !== undefined || body.categoryIds !== undefined || body.productId !== undefined) {
      const scope = await resolveScope(body, business.id);
      data.productId = null;
      data.productIds = scope.productIds;
      data.categoryIds = scope.categoryIds;
    }

    const promotion = await prisma.promotion.update({ where: { id }, data, include: promoInclude });
    return res.json({ promotion: serialize(promotion) });
  } catch (e) {
    if (e?.status) return res.status(e.status).json({ message: e.message });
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
