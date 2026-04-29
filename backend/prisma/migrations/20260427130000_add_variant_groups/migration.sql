-- CreateTable: VariantGroup
CREATE TABLE "VariantGroup" (
    "id"          SERIAL          NOT NULL,
    "businessId"  INTEGER         NOT NULL,
    "name"        VARCHAR(100)    NOT NULL,
    "required"    BOOLEAN         NOT NULL DEFAULT true,
    "multiSelect" BOOLEAN         NOT NULL DEFAULT false,
    "sortOrder"   INTEGER         NOT NULL DEFAULT 0,
    "isActive"    BOOLEAN         NOT NULL DEFAULT true,
    "createdAt"   TIMESTAMP(3)    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "VariantGroup_pkey" PRIMARY KEY ("id")
);

-- CreateTable: VariantOption
CREATE TABLE "VariantOption" (
    "id"             SERIAL       NOT NULL,
    "variantGroupId" INTEGER      NOT NULL,
    "name"           VARCHAR(100) NOT NULL,
    "priceAdjust"    INTEGER      NOT NULL DEFAULT 0,
    "sortOrder"      INTEGER      NOT NULL DEFAULT 0,
    "isActive"       BOOLEAN      NOT NULL DEFAULT true,
    CONSTRAINT "VariantOption_pkey" PRIMARY KEY ("id")
);

-- CreateTable: ProductVariantGroup (join)
CREATE TABLE "ProductVariantGroup" (
    "productId"      INTEGER NOT NULL,
    "variantGroupId" INTEGER NOT NULL,
    CONSTRAINT "ProductVariantGroup_pkey" PRIMARY KEY ("productId","variantGroupId")
);

-- AddForeignKey: VariantGroup → Business
ALTER TABLE "VariantGroup"
    ADD CONSTRAINT "VariantGroup_businessId_fkey"
    FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey: VariantOption → VariantGroup
ALTER TABLE "VariantOption"
    ADD CONSTRAINT "VariantOption_variantGroupId_fkey"
    FOREIGN KEY ("variantGroupId") REFERENCES "VariantGroup"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey: ProductVariantGroup → Product
ALTER TABLE "ProductVariantGroup"
    ADD CONSTRAINT "ProductVariantGroup_productId_fkey"
    FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey: ProductVariantGroup → VariantGroup
ALTER TABLE "ProductVariantGroup"
    ADD CONSTRAINT "ProductVariantGroup_variantGroupId_fkey"
    FOREIGN KEY ("variantGroupId") REFERENCES "VariantGroup"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- CreateIndex
CREATE INDEX "VariantGroup_businessId_idx" ON "VariantGroup"("businessId");
CREATE INDEX "VariantOption_variantGroupId_idx" ON "VariantOption"("variantGroupId");
CREATE INDEX "ProductVariantGroup_productId_idx" ON "ProductVariantGroup"("productId");
CREATE INDEX "ProductVariantGroup_variantGroupId_idx" ON "ProductVariantGroup"("variantGroupId");
