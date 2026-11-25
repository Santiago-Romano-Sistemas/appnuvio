-- Avisos de pedido nuevo: mail al negocio y notificaciones push por dispositivo.
ALTER TABLE "Business" ADD COLUMN "notifyOrdersEmail" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Business" ADD COLUMN "notifyOrdersEmailTo" VARCHAR(255);

CREATE TABLE "PushSubscription" (
    "id" SERIAL NOT NULL,
    "businessId" INTEGER NOT NULL,
    "endpoint" TEXT NOT NULL,
    "p256dh" TEXT NOT NULL,
    "auth" TEXT NOT NULL,
    "userAgent" VARCHAR(255),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PushSubscription_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "PushSubscription_endpoint_key" ON "PushSubscription"("endpoint");
CREATE INDEX "PushSubscription_businessId_idx" ON "PushSubscription"("businessId");

ALTER TABLE "PushSubscription" ADD CONSTRAINT "PushSubscription_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;
