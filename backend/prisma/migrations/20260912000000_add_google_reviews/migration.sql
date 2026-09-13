-- AlterTable
-- Todas nullable: los negocios existentes quedan sin lugar vinculado hasta que
-- el dueño lo elija, y mientras tanto el menú simplemente no muestra puntaje.
ALTER TABLE "Business" ADD COLUMN "googlePlaceId" VARCHAR(255),
ADD COLUMN "googlePlaceName" VARCHAR(255),
ADD COLUMN "googleRating" DOUBLE PRECISION,
ADD COLUMN "googleRatingCount" INTEGER,
ADD COLUMN "googleRatingAt" TIMESTAMP(3);
