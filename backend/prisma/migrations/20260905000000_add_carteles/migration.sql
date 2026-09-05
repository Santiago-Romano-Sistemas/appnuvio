-- CreateEnum
CREATE TYPE "CartelTipo" AS ENUM ('GOOGLE', 'WHATSAPP', 'INSTAGRAM', 'FACEBOOK', 'MENU', 'LINK');

-- CreateTable
CREATE TABLE "carteles" (
    "codigo" VARCHAR(6) NOT NULL,
    "tipo" "CartelTipo",
    "valorRaw" VARCHAR(255),
    "mensajeRaw" VARCHAR(300),
    "destino" TEXT,
    "negocio" VARCHAR(160),
    "revisar" BOOLEAN NOT NULL DEFAULT false,
    "businessId" INTEGER,
    "email" VARCHAR(160),
    "pinHash" VARCHAR(72),
    "pinIntentos" INTEGER NOT NULL DEFAULT 0,
    "pinBloqueadoAt" TIMESTAMP(3),
    "activado" BOOLEAN NOT NULL DEFAULT false,
    "activadoAt" TIMESTAMP(3),
    "activadoIp" VARCHAR(45),
    "editadoAt" TIMESTAMP(3),
    "escaneos" INTEGER NOT NULL DEFAULT 0,
    "lote" VARCHAR(80),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "carteles_pkey" PRIMARY KEY ("codigo")
);

-- CreateIndex
CREATE INDEX "carteles_lote_idx" ON "carteles"("lote");

-- CreateIndex
CREATE INDEX "carteles_activado_idx" ON "carteles"("activado");

-- CreateIndex
CREATE INDEX "carteles_businessId_idx" ON "carteles"("businessId");

-- CreateIndex
CREATE INDEX "carteles_email_idx" ON "carteles"("email");

-- AddForeignKey
ALTER TABLE "carteles" ADD CONSTRAINT "carteles_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE SET NULL ON UPDATE CASCADE;
