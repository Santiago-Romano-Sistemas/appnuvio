// controllers/flavor.controller.js
import prisma from "../prismaClient.js";

async function getOwnBusiness(userId) {
  return prisma.business.findFirst({ where: { ownerId: userId } });
}

// GET /api/flavors
export const listFlavors = async (req, res) => {
  try {
    const business = await getOwnBusiness(req.user.id);
    if (!business) return res.status(404).json({ message: "Negocio no encontrado" });

    const flavors = await prisma.flavor.findMany({
      where: { businessId: business.id },
      orderBy: [{ category: "asc" }, { sortOrder: "asc" }, { id: "asc" }],
    });
    return res.json({ flavors });
  } catch (e) {
    console.error("listFlavors error:", e);
    return res.status(500).json({ message: "Error listando sabores" });
  }
};

// POST /api/flavors
export const createFlavor = async (req, res) => {
  try {
    const business = await getOwnBusiness(req.user.id);
    if (!business) return res.status(404).json({ message: "Negocio no encontrado" });

    const { name, category, isActive } = req.body || {};
    if (!name || String(name).trim().length < 1) {
      return res.status(400).json({ message: "El nombre es obligatorio" });
    }

    const maxOrder = await prisma.flavor.aggregate({
      where: { businessId: business.id },
      _max: { sortOrder: true },
    });

    const flavor = await prisma.flavor.create({
      data: {
        businessId: business.id,
        name: String(name).trim().slice(0, 80),
        category: category ? String(category).trim().toLowerCase().slice(0, 40) : null,
        isActive: isActive === false ? false : true,
        sortOrder: (maxOrder._max.sortOrder ?? 0) + 1,
      },
    });

    return res.status(201).json({ flavor });
  } catch (e) {
    console.error("createFlavor error:", e);
    return res.status(500).json({ message: "Error creando sabor" });
  }
};

// PUT /api/flavors/:id
export const updateFlavor = async (req, res) => {
  try {
    const business = await getOwnBusiness(req.user.id);
    if (!business) return res.status(404).json({ message: "Negocio no encontrado" });

    const id = Number(req.params.id);
    if (!id) return res.status(400).json({ message: "ID inválido" });

    const owned = await prisma.flavor.findFirst({ where: { id, businessId: business.id } });
    if (!owned) return res.status(404).json({ message: "Sabor no encontrado" });

    const { name, category, isActive, sortOrder } = req.body || {};
    const data = {};
    if (name !== undefined) data.name = String(name).trim().slice(0, 80);
    if (category !== undefined) data.category = category ? String(category).trim().toLowerCase().slice(0, 40) : null;
    if (isActive !== undefined) data.isActive = !!isActive;
    if (sortOrder !== undefined && Number.isFinite(Number(sortOrder))) data.sortOrder = Number(sortOrder);

    const flavor = await prisma.flavor.update({ where: { id }, data });
    return res.json({ flavor });
  } catch (e) {
    console.error("updateFlavor error:", e);
    return res.status(500).json({ message: "Error actualizando sabor" });
  }
};

// DELETE /api/flavors/:id
export const deleteFlavor = async (req, res) => {
  try {
    const business = await getOwnBusiness(req.user.id);
    if (!business) return res.status(404).json({ message: "Negocio no encontrado" });

    const id = Number(req.params.id);
    if (!id) return res.status(400).json({ message: "ID inválido" });

    const owned = await prisma.flavor.findFirst({ where: { id, businessId: business.id } });
    if (!owned) return res.status(404).json({ message: "Sabor no encontrado" });

    await prisma.flavor.delete({ where: { id } });
    return res.json({ ok: true });
  } catch (e) {
    console.error("deleteFlavor error:", e);
    return res.status(500).json({ message: "Error eliminando sabor" });
  }
};

// POST /api/flavors/reorder  — body: { ids: [3,1,2] }
export const reorderFlavors = async (req, res) => {
  try {
    const business = await getOwnBusiness(req.user.id);
    if (!business) return res.status(404).json({ message: "Negocio no encontrado" });

    const { ids } = req.body || {};
    if (!Array.isArray(ids)) return res.status(400).json({ message: "ids debe ser array" });

    // Validar ownership
    const owned = await prisma.flavor.findMany({
      where: { businessId: business.id },
      select: { id: true },
    });
    const ownedSet = new Set(owned.map(f => f.id));
    for (const id of ids) {
      if (!ownedSet.has(Number(id))) return res.status(400).json({ message: "Uno o más sabores no te pertenecen" });
    }

    await prisma.$transaction(
      ids.map((id, idx) =>
        prisma.flavor.update({ where: { id: Number(id) }, data: { sortOrder: idx } }),
      ),
    );

    return res.json({ ok: true });
  } catch (e) {
    console.error("reorderFlavors error:", e);
    return res.status(500).json({ message: "Error reordenando sabores" });
  }
};
