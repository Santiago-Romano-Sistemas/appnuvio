-- AlterTable
-- Servicio opcional de actualización semanal de productos (sólo lunes).
-- Default false: ningún negocio existente lo tiene contratado.
ALTER TABLE "Business" ADD COLUMN "weeklyUpdates" BOOLEAN NOT NULL DEFAULT false;
