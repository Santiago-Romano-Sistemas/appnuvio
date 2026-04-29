// controllers/order.controller.js
import prisma from "../prismaClient.js";

async function getOwnBusiness(userId) {
  return prisma.business.findFirst({ where: { ownerId: userId } });
}

// POST /api/orders  (público, sin auth — lo llama el menú al confirmar pedido)
export const createOrder = async (req, res) => {
  try {
    const { businessSlug, items, note, orderMode } = req.body || {};

    if (!businessSlug) return res.status(400).json({ message: "businessSlug requerido" });

    const business = await prisma.business.findUnique({
      where: { slug: businessSlug },
      select: { id: true, isActive: true },
    });
    if (!business || !business.isActive) {
      return res.status(404).json({ message: "Negocio no encontrado" });
    }

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: "El pedido debe tener al menos un ítem" });
    }

    // Construir nota completa: modo + nota del cliente
    const parts = [];
    if (orderMode) parts.push(`Modalidad: ${orderMode}`);
    if (note?.trim()) parts.push(note.trim());
    const fullNote = parts.join(" | ") || null;

    const order = await prisma.order.create({
      data: {
        businessId: business.id,
        note: fullNote,
        status: "NEW",
        items: {
          create: items.slice(0, 100).map((item) => ({
            nameSnapshot: String(item.nameSnapshot || item.name || "Producto").slice(0, 500),
            // priceSnapshot: precio unitario efectivo (entero, en moneda local)
            priceSnapshot: item.priceSnapshot != null ? Math.round(Number(item.priceSnapshot)) : null,
            // qty almacenada en centésimas para preservar fracciones (0.25 kg → 25)
            qty: Math.round(Math.max(1, Number(item.qty ?? 1) * 100)),
          })),
        },
      },
      include: { items: true },
    });

    return res.status(201).json({ order });
  } catch (e) {
    console.error("createOrder error:", e);
    return res.status(500).json({ message: "Error registrando pedido" });
  }
};

// GET /api/orders  (auth — lista los pedidos del negocio)
export const listOrders = async (req, res) => {
  try {
    const business = await getOwnBusiness(req.user.id);
    if (!business) return res.status(404).json({ message: "Negocio no encontrado" });

    const { status, limit = 50 } = req.query;
    const where = { businessId: business.id };
    if (status && ["NEW", "DONE", "CANCELLED"].includes(status)) where.status = status;

    const orders = await prisma.order.findMany({
      where,
      include: { items: { orderBy: { id: "asc" } } },
      orderBy: { createdAt: "desc" },
      take: Math.min(Number(limit) || 50, 200),
    });

    return res.json({ orders });
  } catch (e) {
    console.error("listOrders error:", e);
    return res.status(500).json({ message: "Error listando pedidos" });
  }
};

// PATCH /api/orders/:id/status  (auth — cambia estado del pedido)
export const updateOrderStatus = async (req, res) => {
  try {
    const business = await getOwnBusiness(req.user.id);
    if (!business) return res.status(404).json({ message: "Negocio no encontrado" });

    const id = Number(req.params.id);
    if (!id) return res.status(400).json({ message: "ID inválido" });

    const { status } = req.body || {};
    if (!["NEW", "DONE", "CANCELLED"].includes(status)) {
      return res.status(400).json({ message: "Estado inválido (NEW, DONE o CANCELLED)" });
    }

    const owned = await prisma.order.findFirst({ where: { id, businessId: business.id } });
    if (!owned) return res.status(404).json({ message: "Pedido no encontrado" });

    const order = await prisma.order.update({
      where: { id },
      data: { status },
      include: { items: { orderBy: { id: "asc" } } },
    });

    return res.json({ order });
  } catch (e) {
    console.error("updateOrderStatus error:", e);
    return res.status(500).json({ message: "Error actualizando estado" });
  }
};

// DELETE /api/orders/:id  (auth — elimina un pedido)
export const deleteOrder = async (req, res) => {
  try {
    const business = await getOwnBusiness(req.user.id);
    if (!business) return res.status(404).json({ message: "Negocio no encontrado" });

    const id = Number(req.params.id);
    if (!id) return res.status(400).json({ message: "ID inválido" });

    const owned = await prisma.order.findFirst({ where: { id, businessId: business.id } });
    if (!owned) return res.status(404).json({ message: "Pedido no encontrado" });

    await prisma.order.delete({ where: { id } });
    return res.json({ ok: true });
  } catch (e) {
    console.error("deleteOrder error:", e);
    return res.status(500).json({ message: "Error eliminando pedido" });
  }
};
