-- CreateEnum
CREATE TYPE "SubscriptionStatus" AS ENUM ('PENDING', 'ACTIVE', 'PAUSED', 'CANCELLED');

-- AlterTable
ALTER TABLE "Business" ADD COLUMN     "mpSubscriptionId" VARCHAR(100),
ADD COLUMN     "setupFeePaid" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "subscriptionCycle" VARCHAR(10),
ADD COLUMN     "subscriptionStatus" "SubscriptionStatus" NOT NULL DEFAULT 'PENDING';
