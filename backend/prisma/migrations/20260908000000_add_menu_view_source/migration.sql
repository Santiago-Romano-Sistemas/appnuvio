-- CreateEnum
CREATE TYPE "MenuViewSource" AS ENUM ('DIRECT', 'QR');

-- AlterTable
-- Las filas existentes quedan en DIRECT: antes de esta columna no se
-- distinguia el origen de la visita, y contarlas como escaneos de QR
-- inflaria el contador desde el dia uno.
ALTER TABLE "menu_views" ADD COLUMN "source" "MenuViewSource" NOT NULL DEFAULT 'DIRECT';

-- CreateIndex
CREATE INDEX "menu_views_businessId_source_idx" ON "menu_views"("businessId", "source");
