-- AlterTable
-- Cambio de email verificado por código. Los usuarios existentes no tienen
-- ningún cambio pendiente.
ALTER TABLE "User" ADD COLUMN "pendingEmail" VARCHAR(255),
ADD COLUMN "pendingEmailCodeHash" VARCHAR(72),
ADD COLUMN "pendingEmailExpiresAt" TIMESTAMP(3),
ADD COLUMN "pendingEmailAttempts" INTEGER NOT NULL DEFAULT 0;
