// controllers/order.controller.js
import prisma from "../prismaClient.js";
import { takeStock, returnStock } from "../lib/stock.js";

// Cada ítem trae la foto del producto para mostrarla en el panel.
const orderInclude = {
  items: {
    orderBy: { id: "asc" },
    include: { product: { select: { id: true, imageUrl: true, images: true } } },
  },
};

// Cantidad guardada en centésimas (1 unidad → 100, 0,25 kg → 25).
// El menú actual manda `qtyUnits` con la cantidad real. Los menús viejos
// (cacheados en algún celular) mandan solo `qty`, ya multiplicada por 100:
// esa se guarda tal cual. Antes se volvía a multiplicar y quedaba ×100.
function storedQty(item) {
  if (item.qtyUnits != null && Number.isFinite(Number(item.qtyUnits))) {
    return Math.max(1, Math.round(Number(item.qtyUnits) * 100));
  }
  const legacy = Number(item.qty ?? 100);
  return Number.isFinite(legacy) ? Math.max(1, Math.round(legacy)) : 100;
}

// Pedidos sin productId (los anteriores a guardarlo): se busca el producto por
// nombre dentro del negocio para poder mostrar su foto en el panel.
async function attachProductsByName(orders, businessId) {
  const names = new Set();
  for (const o of orders) for (const i of o.items) if (!i.product) names.add(i.nameSnapshot.trim().toLowerCase());
  if (names.size === 0) return orders;

  const products = await prisma.product.findMany({
    where: { businessId, name: { in: [...names], mode: "insensitive" } },
    select: { id: true, name: true, imageUrl: true, images: true },
    orderBy: { id: "desc" },
  });
  const byName = new Map();
  for (const p of products) {
    const key = p.name.trim().toLowerCase();
    if (!byName.has(key)) byName.set(key, { id: p.id, imageUrl: p.imageUrl, images: p.images });
  }
  for (const o of orders) {
    for (const i of o.items) {
      if (!i.product) i.product = byName.get(i.nameSnapshot.trim().toLowerCase()) ?? null;
    }
  }
  return orders;
}

// Datos del formulario del pedido: llegan de un endpoint público, así que se
// guardan como texto plano, recortado y acotado. Los vacíos se descartan.
function cleanCustomerData(raw) {
  if (!Array.isArray(raw)) return null;
  const clean = raw
    .filter((f) => f && typeof f === "object")
    .map((f) => ({
      label: String(f.label ?? "").replace(/\s+/g, " ").trim().slice(0, 80),
      value: String(f.value ?? "").replace(/[\r\t]+/g, " ").trim().slice(0, 500),
    }))
    .filter((f) => f.label && f.value)
    .slice(0, 20);
  return clean.length ? clean : null;
}

async function getOwnBusiness(userId) {
  return prisma.business.findFirst({ where: { ownerId: userId } });
}

// POST /api/orders  (público, sin auth — lo llama el menú al confirmar pedido)
export const createOrder = async (req, res) => {
  try {
    const { businessSlug, items, note, orderMode, discount, discountLabel, customer } = req.body || {};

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
      (s, i) => s + (Number(i.priceSnapshot) || 0) * (storedQty(i) / 100),
      0
    );
    const discountValue = Math.round(Number(discount));
    const safeDiscount = Number.isFinite(discountValue) && discountValue > 0 ? Math.min(discountValue, Math.round(subtotal)) : null;

    // Número propio del negocio: un contador que se incrementa de forma atómica
    // (dos pedidos simultáneos nunca reciben el mismo, y borrar el último no
    // hace que se repita). Va en la misma transacción que el pedido.
    const order = await prisma.$transaction(async (tx) => {
      const { lastOrderNumber } = await tx.business.update({
        where: { id: business.id },
        data: { lastOrderNumber: { increment: 1 } },
        select: { lastOrderNumber: true },
      });
      const created = await tx.order.create({
        data: {
          number: lastOrderNumber,
          businessId: business.id,
          note: fullNote,
          status: "NEW",
          discount: safeDiscount,
          discountLabel: safeDiscount ? String(discountLabel || "Descuento").slice(0, 200) : null,
          customerData: cleanCustomerData(customer) ?? undefined,
          items: {
            create: lineItems.map((item) => ({
              productId: validIds.has(Number(item.productId)) ? Number(item.productId) : null,
              nameSnapshot: String(item.nameSnapshot || item.name || "Producto").slice(0, 500),
              // priceSnapshot: precio unitario efectivo (entero, en moneda local)
              priceSnapshot: item.priceSnapshot != null ? Math.round(Number(item.priceSnapshot)) : null,
              qty: storedQty(item),
            })),
          },
        },
        include: { items: true },
      });

      // Descuenta el stock de los productos con stock limitado.
      const taken = await takeStock(tx, created.items);
      created.items = created.items.map((i) => ({ ...i, stockTaken: taken.get(i.id) ?? 0 }));
      return created;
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

    return res.json({ orders: await attachProductsByName(orders, business.id) });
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

    // Cancelar devuelve el stock; sacar un pedido de "cancelado" lo vuelve a
    // descontar. El pedido se bloquea para que dos clics seguidos no
    // devuelvan el stock dos veces.
    const order = await prisma.$transaction(async (tx) => {
      const [{ status: prev }] = await tx.$queryRaw`SELECT status FROM "Order" WHERE id = ${id} FOR UPDATE`;
      if (prev !== status) {
        const items = await tx.orderItem.findMany({ where: { orderId: id } });
        if (status === "CANCELLED") await returnStock(tx, items);
        else if (prev === "CANCELLED") await takeStock(tx, items);
      }
      return tx.order.update({ where: { id }, data: { status }, include: orderInclude });
    });

    const [withProducts] = await attachProductsByName([order], business.id);
    return res.json({ order: withProducts });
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

    // Si el pedido seguía vigente, su stock vuelve a los productos.
    await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "Order" WHERE id = ${id} FOR UPDATE`;
      const items = await tx.orderItem.findMany({ where: { orderId: id } });
      await returnStock(tx, items);
      await tx.order.delete({ where: { id } });
    });
    return res.json({ ok: true });
  } catch (e) {
    console.error("deleteOrder error:", e);
    return res.status(500).json({ message: "Error eliminando pedido" });
  }
};
