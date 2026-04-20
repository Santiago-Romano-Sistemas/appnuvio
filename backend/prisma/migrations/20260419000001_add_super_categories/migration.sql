-- CreateTable SuperCategory
CREATE TABLE "SuperCategory" (
  "id"         SERIAL PRIMARY KEY,
  "businessId" INTEGER NOT NULL,
  "name"       TEXT NOT NULL,
  "sortOrder"  INTEGER NOT NULL DEFAULT 0,
  "isActive"   BOOLEAN NOT NULL DEFAULT true,
  "createdAt"  TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"  TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SuperCategory_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "SuperCategory_businessId_idx" ON "SuperCategory"("businessId");

-- AlterTable Category: add superCategoryId FK (nullable, SET NULL on delete)
ALTER TABLE "Category" ADD COLUMN "superCategoryId" INTEGER;

ALTER TABLE "Category"
  ADD CONSTRAINT "Category_superCategoryId_fkey"
  FOREIGN KEY ("superCategoryId") REFERENCES "SuperCategory"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "Category_superCategoryId_idx" ON "Category"("superCategoryId");
