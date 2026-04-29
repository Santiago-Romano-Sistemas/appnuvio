// controllers/variantGroup.controller.js
import prisma from "../prismaClient.js";

async function getOwnBusiness(userId) {
  return prisma.business.findFirst({ where: { ownerId: userId } });
}

const groupInclude = {
  options: {
    where: { isActive: true },
    orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
  },
  productLinks: { select: { productId: true } },
};

// GET /api/variant-groups
export const listVariantGroups = async (req, res) => {
  try {
    const business = await getOwnBusiness(req.user.id);
    if (!business) return res.status(404).json({ message: "Negocio no encontrado" });

    const groups = await prisma.variantGroup.findMany({
      where: { businessId: business.id },
      include: groupInclude,
      orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
    });
    return res.json({ variantGroups: groups });
  } catch (e) {
    console.error("listVariantGroups error:", e);
    return res.status(500).json({ message: "Error listando grupos" });
  }
};

// POST /api/variant-groups
export const createVariantGroup = async (req, res) => {
  try {
    const business = await getOwnBusiness(req.user.id);
    if (!business) return res.status(404).json({ message: "Negocio no encontrado" });

    const { name, required = true, multiSelect = false, sortOrder = 0 } = req.body || {};
    if (!name?.trim()) return res.status(400).json({ message: "El nombre es obligatorio" });

    const group = await prisma.variantGroup.create({
      data: {
        businessId: business.id,
        name: name.trim().slice(0, 100),
        required: !!required,
        multiSelect: !!multiSelect,
        sortOrder: Number(sortOrder) || 0,
      },
      include: groupInclude,
    });
    return res.status(201).json({ variantGroup: group });
  } catch (e) {
    console.error("createVariantGroup error:", e);
    return res.status(500).json({ message: "Error creando grupo" });
  }
};

// PATCH /api/variant-groups/:id
export const updateVariantGroup = async (req, res) => {
  try {
    const business = await getOwnBusiness(req.user.id);
    if (!business) return res.status(404).json({ message: "Negocio no encontrado" });

    const id = Number(req.params.id);
    const owned = await prisma.variantGroup.findFirst({ where: { id, businessId: business.id } });
    if (!owned) return res.status(404).json({ message: "Grupo no encontrado" });

    const { name, required, multiSelect, sortOrder, isActive } = req.body || {};
    const data = {};
    if (name !== undefined) data.name = String(name).trim().slice(0, 100);
    if (required !== undefined) data.required = !!required;
    if (multiSelect !== undefined) data.multiSelect = !!multiSelect;
    if (sortOrder !== undefined) data.sortOrder = Number(sortOrder) || 0;
    if (isActive !== undefined) data.isActive = !!isActive;

    const group = await prisma.variantGroup.update({ where: { id }, data, include: groupInclude });
    return res.json({ variantGroup: group });
  } catch (e) {
    console.error("updateVariantGroup error:", e);
    return res.status(500).json({ message: "Error actualizando grupo" });
  }
};

// DELETE /api/variant-groups/:id
export const deleteVariantGroup = async (req, res) => {
  try {
    const business = await getOwnBusiness(req.user.id);
    if (!business) return res.status(404).json({ message: "Negocio no encontrado" });

    const id = Number(req.params.id);
    const owned = await prisma.variantGroup.findFirst({ where: { id, businessId: business.id } });
    if (!owned) return res.status(404).json({ message: "Grupo no encontrado" });

    await prisma.variantGroup.delete({ where: { id } });
    return res.json({ ok: true });
  } catch (e) {
    console.error("deleteVariantGroup error:", e);
    return res.status(500).json({ message: "Error eliminando grupo" });
  }
};

// POST /api/variant-groups/:id/options
export const addOption = async (req, res) => {
  try {
    const business = await getOwnBusiness(req.user.id);
    if (!business) return res.status(404).json({ message: "Negocio no encontrado" });

    const groupId = Number(req.params.id);
    const owned = await prisma.variantGroup.findFirst({ where: { id: groupId, businessId: business.id } });
    if (!owned) return res.status(404).json({ message: "Grupo no encontrado" });

    const { name, priceAdjust = 0, sortOrder = 0 } = req.body || {};
    if (!name?.trim()) return res.status(400).json({ message: "El nombre es obligatorio" });

    const option = await prisma.variantOption.create({
      data: {
        variantGroupId: groupId,
        name: name.trim().slice(0, 100),
        priceAdjust: Number(priceAdjust) || 0,
        sortOrder: Number(sortOrder) || 0,
      },
    });
    return res.status(201).json({ option });
  } catch (e) {
    console.error("addOption error:", e);
    return res.status(500).json({ message: "Error agregando opción" });
  }
};

// PATCH /api/variant-groups/:id/options/:optId
export const updateOption = async (req, res) => {
  try {
    const business = await getOwnBusiness(req.user.id);
    if (!business) return res.status(404).json({ message: "Negocio no encontrado" });

    const groupId = Number(req.params.id);
    const optId = Number(req.params.optId);
    const owned = await prisma.variantGroup.findFirst({ where: { id: groupId, businessId: business.id } });
    if (!owned) return res.status(404).json({ message: "Grupo no encontrado" });

    const { name, priceAdjust, sortOrder, isActive } = req.body || {};
    const data = {};
    if (name !== undefined) data.name = String(name).trim().slice(0, 100);
    if (priceAdjust !== undefined) data.priceAdjust = Number(priceAdjust) || 0;
    if (sortOrder !== undefined) data.sortOrder = Number(sortOrder) || 0;
    if (isActive !== undefined) data.isActive = !!isActive;

    const option = await prisma.variantOption.update({ where: { id: optId }, data });
    return res.json({ option });
  } catch (e) {
    console.error("updateOption error:", e);
    return res.status(500).json({ message: "Error actualizando opción" });
  }
};

// DELETE /api/variant-groups/:id/options/:optId
export const deleteOption = async (req, res) => {
  try {
    const business = await getOwnBusiness(req.user.id);
    if (!business) return res.status(404).json({ message: "Negocio no encontrado" });

    const groupId = Number(req.params.id);
    const optId = Number(req.params.optId);
    const owned = await prisma.variantGroup.findFirst({ where: { id: groupId, businessId: business.id } });
    if (!owned) return res.status(404).json({ message: "Grupo no encontrado" });

    await prisma.variantOption.delete({ where: { id: optId } });
    return res.json({ ok: true });
  } catch (e) {
    console.error("deleteOption error:", e);
    return res.status(500).json({ message: "Error eliminando opción" });
  }
};

// PUT /api/variant-groups/:id/products  — reemplaza qué productos usan este grupo
export const setGroupProducts = async (req, res) => {
  try {
    const business = await getOwnBusiness(req.user.id);
    if (!business) return res.status(404).json({ message: "Negocio no encontrado" });

    const groupId = Number(req.params.id);
    const owned = await prisma.variantGroup.findFirst({ where: { id: groupId, businessId: business.id } });
    if (!owned) return res.status(404).json({ message: "Grupo no encontrado" });

    const { productIds = [] } = req.body || {};
    // Validar que los productos sean del negocio
    const validProducts = await prisma.product.findMany({
      where: { id: { in: productIds.map(Number) }, businessId: business.id },
      select: { id: true },
    });
    const validIds = validProducts.map((p) => p.id);

    await prisma.$transaction([
      prisma.productVariantGroup.deleteMany({ where: { variantGroupId: groupId } }),
      ...validIds.map((productId) =>
        prisma.productVariantGroup.create({ data: { productId, variantGroupId: groupId } })
      ),
    ]);

    return res.json({ ok: true, productIds: validIds });
  } catch (e) {
    console.error("setGroupProducts error:", e);
    return res.status(500).json({ message: "Error asignando productos" });
  }
};
