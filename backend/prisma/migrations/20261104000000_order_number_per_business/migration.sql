-- Cada negocio numera sus pedidos desde 1 (antes se mostraba el id global).
ALTER TABLE "Order" ADD COLUMN "number" INTEGER;

-- Pedidos existentes: se numeran por negocio en orden de llegada.
UPDATE "Order" o
SET "number" = s.rn
FROM (
  SELECT id, ROW_NUMBER() OVER (PARTITION BY "businessId" ORDER BY "createdAt", id) AS rn
  FROM "Order"
) s
WHERE o.id = s.id;

CREATE UNIQUE INDEX "Order_businessId_number_key" ON "Order"("businessId", "number");

-- Contador por negocio: sigue desde el último número asignado.
ALTER TABLE "Business" ADD COLUMN "lastOrderNumber" INTEGER NOT NULL DEFAULT 0;
UPDATE "Business" b
SET "lastOrderNumber" = s.max_number
FROM (SELECT "businessId", MAX("number") AS max_number FROM "Order" GROUP BY "businessId") s
WHERE b.id = s."businessId";
