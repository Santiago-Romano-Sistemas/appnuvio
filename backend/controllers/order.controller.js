// controllers/order.controller.js
import prisma from "../prismaClient.js";

// Cada ítem trae la foto del producto para mostrarla en el panel.
const orderInclude = {
  items: {
    orderBy: { id: "asc" },
    include: { product: { select: { id: true, imageUrl: true, images: true } } },
  },
};

async function getOwnBusiness(userId) {
  return prisma.business.findFirst({ where: { ownerId: userId } });
}

// POST /api/orders  (público, sin auth — lo llama el menú al confirmar pedido)
export const createOrder = async (req, res) => {
  try {
    const { businessSlug, items, note, orderMode, discount, discountLabel } = req.body || {};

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

    const lineItems = items.slice(0, 100);

    // Solo se vinculan productos que existan y sean de este negocio: el pedido
    // llega de un endpoint público, así que el productId no se toma a ciegas.
    const askedIds = [...new Set(lineItems.map((i) => Number(i.productId)).filter((n) => Number.isInteger(n) && n > 0))];
    const validIds = new Set(
      askedIds.length
        ? (await prisma.product.findMany({ where: { id: { in: askedIds }, businessId: business.id }, select: { id: true } })).map((p) => p.id)
        : []
    );

    const subtotal = lineItems.reduce(
      (s, i) => s + (Number(i.priceSnapshot) || 0) * Math.max(0.01, Number(i.qty ?? 1)),
      0
    );
    const discountValue = Math.round(Number(discount));
    const safeDiscount = Number.isFinite(discountValue) && discountValue > 0 ? Math.min(discountValue, Math.round(subtotal)) : null;

    const order = await prisma.order.create({
      data: {
        businessId: business.id,
        note: fullNote,
        status: "NEW",
        discount: safeDiscount,
        discountLabel: safeDiscount ? String(discountLabel || "Descuento").slice(0, 200) : null,
        items: {
          create: lineItems.map((item) => ({
            productId: validIds.has(Number(item.productId)) ? Number(item.productId) : null,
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
      include: orderInclude,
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
      include: orderInclude,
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
