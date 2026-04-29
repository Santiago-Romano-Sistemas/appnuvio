-- CreateEnum
CREATE TYPE "SaleUnit" AS ENUM ('UNIT', 'KG', 'G100', 'DOCENA');

-- AlterTable
ALTER TABLE "Product" ADD COLUMN     "allowFlavorSelection" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "flavorCategories" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "maxFlavors" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN     "saleUnit" "SaleUnit" NOT NULL DEFAULT 'UNIT';

-- CreateTable
CREATE TABLE "flavors" (
    "id" SERIAL NOT NULL,
    "businessId" INTEGER NOT NULL,
    "name" VARCHAR(80) NOT NULL,
    "category" VARCHAR(40),
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "flavors_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "flavors_businessId_idx" ON "flavors"("businessId");

-- CreateIndex
CREATE INDEX "flavors_businessId_category_idx" ON "flavors"("businessId", "category");

-- AddForeignKey
ALTER TABLE "flavors" ADD CONSTRAINT "flavors_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;
