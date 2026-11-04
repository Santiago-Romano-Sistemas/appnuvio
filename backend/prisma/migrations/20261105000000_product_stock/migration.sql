-- Stock: null = ilimitado. Antes la columna era INTEGER con default 0 y no se
-- usaba en ninguna pantalla (ningún producto tenía stock > 0): todos pasan a
-- ilimitado para que nada aparezca agotado de golpe.
ALTER TABLE "Product" ALTER COLUMN "stock" DROP DEFAULT;
ALTER TABLE "Product" ALTER COLUMN "stock" TYPE DECIMAL(12,2) USING NULL;

-- Lo que cada ítem de pedido descontó, para devolverlo si se cancela/elimina.
ALTER TABLE "OrderItem" ADD COLUMN "stockTaken" INTEGER NOT NULL DEFAULT 0;
