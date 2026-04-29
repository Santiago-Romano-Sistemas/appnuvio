-- CreateEnum
CREATE TYPE "BusinessType" AS ENUM ('GASTRO', 'PANADERIA', 'CARNICERIA', 'VERDULERIA', 'FIAMBRERIA', 'HELADERIA');

-- AlterTable
ALTER TABLE "Business" ADD COLUMN     "businessType" "BusinessType" NOT NULL DEFAULT 'GASTRO';
