-- CreateEnum
CREATE TYPE "Plan" AS ENUM ('BASICO', 'PROFESIONAL', 'PREMIUM');

-- AlterTable
ALTER TABLE "Business" ADD COLUMN     "plan" "Plan" NOT NULL DEFAULT 'BASICO',
ADD COLUMN     "planExpiresAt" TIMESTAMP(3);
