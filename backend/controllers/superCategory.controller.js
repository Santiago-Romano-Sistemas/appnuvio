// controllers/superCategory.controller.js
import prisma from "../prismaClient.js";

async function assertCanAccessBusiness(req, businessId) {
  if (req.user?.role === "SUPERADMIN") return;
  const business = await prisma.business.findUnique({
    where: { id: businessId },
    select: { ownerId: true },
  });
  if (!business) { const e = new Error("BUSINESS_NOT_FOUND"); e.status = 404; throw e; }
  if (business.ownerId !== req.user?.id) { const e = new Error("FORBIDDEN"); e.status = 403; throw e; }
}

function handleError(e, res, action) {
  if (e?.status) {
    if (e.message === "BUSINESS_NOT_FOUND") return res.status(404).json({ message: "Negocio no encontrado" });
    if (e.message === "FORBIDDEN") return res.status(403).json({ message: "No tenés permisos sobre este negocio" });
  }
  console.error(`${action}:`, e);
  return res.status(500).json({ message: `Error en ${action}` });
}

// GET /api/business/:businessId/super-categories
export const listSuperCategories = async (req, res) => {
  try {
    const businessId = Number(req.params.businessId);
    if (!businessId) return res.status(400).json({ message: "businessId inválido" });
    await assertCanAccessBusiness(req, businessId);

    const superCategories = await prisma.superCategory.findMany({
      where: { businessId },
      orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
      include: {
        categories: {
          orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
        },
      },
    });

    return res.json({ superCategories });
  } catch (e) { return handleError(e, res, "listSuperCategories"); }
};

// POST /api/business/:businessId/super-categories
export const createSuperCategory = async (req, res) => {
  try {
    const businessId = Number(req.params.businessId);
    if (!businessId) return res.status(400).json({ message: "businessId inválido" });
    await assertCanAccessBusiness(req, businessId);

    const { name, sortOrder } = req.body;
    if (!name?.trim()) return res.status(400).json({ message: "name es obligatorio" });

    const superCategory = await prisma.superCategory.create({
      data: {
        businessId,
        name: String(name).trim(),
        sortOrder: typeof sortOrder === "number" ? sortOrder : 0,
        isActive: true,
      },
    });

    return res.status(201).json({ superCategory });
  } catch (e) { return handleError(e, res, "createSuperCategory"); }
};

// PATCH /api/super-categories/:id
export const updateSuperCategory = async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!id) return res.status(400).json({ message: "id inválido" });

    const existing = await prisma.superCategory.findUnique({ where: { id }, select: { businessId: true } });
    if (!existing) return res.status(404).json({ message: "Categoría superior no encontrada" });
    await assertCanAccessBusiness(req, existing.businessId);

    const { name, sortOrder, isActive } = req.body;

    const superCategory = await prisma.superCategory.update({
      where: { id },
      data: {
        name: name === undefined ? undefined : String(name).trim(),
        sortOrder: sortOrder === undefined ? undefined : Number(sortOrder),
        isActive: typeof isActive === "boolean" ? isActive : undefined,
      },
    });

    return res.json({ superCategory });
  } catch (e) { return handleError(e, res, "updateSuperCategory"); }
};

// DELETE /api/super-categories/:id
export const deleteSuperCategory = async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!id) return res.status(400).json({ message: "id inválido" });

    const existing = await prisma.superCategory.findUnique({ where: { id }, select: { businessId: true } });
    if (!existing) return res.status(404).json({ message: "Categoría superior no encontrada" });
    await assertCanAccessBusiness(req, existing.businessId);

    // Desasignar categorías hijas (SET NULL via FK, pero lo hacemos explícito)
    await prisma.category.updateMany({
      where: { superCategoryId: id },
      data: { superCategoryId: null },
    });

    await prisma.superCategory.delete({ where: { id } });

    return res.status(204).end();
  } catch (e) { return handleError(e, res, "deleteSuperCategory"); }
};
