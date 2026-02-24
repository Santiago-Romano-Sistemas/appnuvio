-- AlterTable
ALTER TABLE "Product" ADD COLUMN     "deliveryModes" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "isOnSale" BOOLEAN NOT NULL DEFAULT false;
