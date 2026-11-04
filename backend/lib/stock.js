// lib/stock.js
// Stock de productos: null = ilimitado; un número = unidades disponibles en la
// unidad de venta del producto (unidades, kg, docenas…, admite decimales).
//
// Cada ítem de pedido guarda en `stockTaken` (centésimas, igual que `qty`) lo
// que realmente se descontó. Así, al cancelar o eliminar el pedido se devuelve
// exactamente eso, aunque en el medio alguien haya cambiado el stock a mano.

/**
 * Descuenta stock por cada ítem que tenga producto con stock limitado.
 * Nunca deja el stock en negativo: si pidieron más de lo que había, descuenta
 * lo que quedaba. Devuelve un Map itemId → centésimas descontadas.
 * Debe correr dentro de una transacción (tx).
 */
export async function takeStock(tx, items) {
  const taken = new Map();
  for (const item of items) {
    if (!item.productId || !(item.qty > 0)) continue;
    // Lectura con bloqueo de fila + actualización en un solo paso: dos pedidos
    // simultáneos del mismo producto no pueden descontar el mismo stock.
    const rows = await tx.$queryRaw`
      WITH cur AS (
        SELECT id, stock FROM "Product"
        WHERE id = ${item.productId} AND stock IS NOT NULL
        FOR UPDATE
      )
      UPDATE "Product" p
      SET stock = cur.stock - LEAST(cur.stock, ${item.qty}::numeric / 100)
      FROM cur
      WHERE p.id = cur.id
      RETURNING ROUND(LEAST(cur.stock, ${item.qty}::numeric / 100) * 100)::int AS taken`;
    const amount = rows[0]?.taken ?? 0;
    if (amount > 0) {
      await tx.orderItem.update({ where: { id: item.id }, data: { stockTaken: amount } });
      taken.set(item.id, amount);
    }
  }
  return taken;
}

/**
 * Devuelve al producto lo que cada ítem había descontado y pone el contador
 * del ítem en 0 (así no se devuelve dos veces). Si el producto ahora es
 * ilimitado (stock null) o ya no existe, no hay nada que devolver.
 */
export async function returnStock(tx, items) {
  for (const item of items) {
    if (!item.productId || !(item.stockTaken > 0)) continue;
    await tx.$executeRaw`
      UPDATE "Product" SET stock = stock + ${item.stockTaken}::numeric / 100
      WHERE id = ${item.productId} AND stock IS NOT NULL`;
    await tx.orderItem.update({ where: { id: item.id }, data: { stockTaken: 0 } });
  }
}
