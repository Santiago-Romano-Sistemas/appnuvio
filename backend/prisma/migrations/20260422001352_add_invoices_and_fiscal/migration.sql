-- CreateEnum
CREATE TYPE "FiscalCondition" AS ENUM ('CF', 'MONOTRIBUTO', 'RI', 'EXENTO');

-- CreateEnum
CREATE TYPE "FiscalDocType" AS ENUM ('DNI', 'CUIT', 'CUIL', 'CF');

-- CreateEnum
CREATE TYPE "InvoiceStatus" AS ENUM ('PENDING_INVOICE', 'EMITTED', 'FAILED', 'CANCELLED');

-- DropForeignKey
ALTER TABLE "SuperCategory" DROP CONSTRAINT "SuperCategory_businessId_fkey";

-- AlterTable
ALTER TABLE "Business" ADD COLUMN     "fiscalAddress" TEXT,
ADD COLUMN     "fiscalCondition" "FiscalCondition",
ADD COLUMN     "fiscalDocNumber" VARCHAR(20),
ADD COLUMN     "fiscalDocType" "FiscalDocType",
ADD COLUMN     "fiscalName" VARCHAR(255);

-- CreateTable
CREATE TABLE "invoices" (
    "id" SERIAL NOT NULL,
    "businessId" INTEGER NOT NULL,
    "mpPaymentId" VARCHAR(50),
    "mpPreapprovalId" VARCHAR(100),
    "amount" DECIMAL(12,2) NOT NULL,
    "currency" VARCHAR(3) NOT NULL DEFAULT 'ARS',
    "docType" "FiscalDocType" NOT NULL,
    "docNumber" VARCHAR(20) NOT NULL,
    "receiverName" VARCHAR(255) NOT NULL,
    "fiscalCondition" "FiscalCondition" NOT NULL,
    "cae" VARCHAR(20),
    "caeVtoDate" TIMESTAMP(3),
    "puntoVenta" INTEGER,
    "numeroComprobante" INTEGER,
    "tipoComprobante" INTEGER,
    "pdfUrl" TEXT,
    "status" "InvoiceStatus" NOT NULL DEFAULT 'PENDING_INVOICE',
    "errorMessage" TEXT,
    "emittedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "invoices_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "invoices_mpPaymentId_key" ON "invoices"("mpPaymentId");

-- CreateIndex
CREATE INDEX "invoices_businessId_idx" ON "invoices"("businessId");

-- CreateIndex
CREATE INDEX "invoices_status_idx" ON "invoices"("status");

-- CreateIndex
CREATE INDEX "invoices_createdAt_idx" ON "invoices"("createdAt");

-- AddForeignKey
ALTER TABLE "SuperCategory" ADD CONSTRAINT "SuperCategory_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;
