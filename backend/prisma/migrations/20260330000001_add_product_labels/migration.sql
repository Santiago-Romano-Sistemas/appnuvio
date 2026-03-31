-- AlterTable: add labels array to Product
ALTER TABLE "Product" ADD COLUMN "labels" TEXT[] DEFAULT ARRAY[]::TEXT[];
