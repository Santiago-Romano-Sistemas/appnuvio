-- Las cantidades de los pedidos se guardaban multiplicadas por 100 dos veces
-- (1 unidad quedaba como 10000 en vez de 100). Todas las filas existentes
-- vienen de ese camino: se dividen por 100. Desde este deploy el backend ya
-- no vuelve a multiplicar.
UPDATE "OrderItem" SET "qty" = GREATEST(1, "qty" / 100) WHERE "qty" >= 100 AND "qty" % 100 = 0;
