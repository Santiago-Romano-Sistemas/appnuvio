-- AlterTable
ALTER TABLE "Business" ADD COLUMN     "paymentAlertEnabled" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "paymentDueDate" TIMESTAMP(3);
