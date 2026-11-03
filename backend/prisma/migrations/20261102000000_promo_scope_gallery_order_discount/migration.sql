-- Galería de fotos por producto
ALTER TABLE "Product" ADD COLUMN "images" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- Promociones por varios productos / categorías / toda la tienda
ALTER TABLE "promotions" ADD COLUMN "productIds" INTEGER[] DEFAULT ARRAY[]::INTEGER[];
ALTER TABLE "promotions" ADD COLUMN "categoryIds" INTEGER[] DEFAULT ARRAY[]::INTEGER[];
UPDATE "promotions" SET "productIds" = ARRAY["productId"] WHERE "productId" IS NOT NULL;

-- Descuento aplicado al total del pedido
ALTER TABLE "Order" ADD COLUMN "discount" INTEGER;
ALTER TABLE "Order" ADD COLUMN "discountLabel" TEXT;
