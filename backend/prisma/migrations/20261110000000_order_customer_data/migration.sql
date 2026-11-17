-- Datos del cliente cargados en el formulario del pedido.
ALTER TABLE "Order" ADD COLUMN "customerData" JSONB;
