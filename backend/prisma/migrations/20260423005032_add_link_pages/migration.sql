-- CreateEnum
CREATE TYPE "ProductType" AS ENUM ('MENU', 'LINKS');

-- CreateEnum
CREATE TYPE "LinksPlan" AS ENUM ('FREE', 'PRO', 'BUSINESS');

-- CreateEnum
CREATE TYPE "LinkBlockType" AS ENUM ('LINK', 'YOUTUBE', 'INSTAGRAM', 'SPOTIFY');

-- AlterTable
ALTER TABLE "invoices" ADD COLUMN     "linkPageId" INTEGER,
ADD COLUMN     "productType" "ProductType" NOT NULL DEFAULT 'MENU',
ALTER COLUMN "businessId" DROP NOT NULL;

-- CreateTable
CREATE TABLE "link_pages" (
    "id" SERIAL NOT NULL,
    "ownerId" INTEGER NOT NULL,
    "slug" VARCHAR(60) NOT NULL,
    "title" VARCHAR(120) NOT NULL,
    "bio" TEXT,
    "avatarUrl" TEXT,
    "theme" JSONB,
    "plan" "LinksPlan" NOT NULL DEFAULT 'FREE',
    "planExpiresAt" TIMESTAMP(3),
    "mpSubscriptionId" VARCHAR(100),
    "subscriptionStatus" "SubscriptionStatus" NOT NULL DEFAULT 'PENDING',
    "subscriptionCycle" VARCHAR(10),
    "setupFeePaid" BOOLEAN NOT NULL DEFAULT false,
    "fiscalDocType" "FiscalDocType",
    "fiscalDocNumber" VARCHAR(20),
    "fiscalName" VARCHAR(255),
    "fiscalCondition" "FiscalCondition",
    "fiscalAddress" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "link_pages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "link_blocks" (
    "id" SERIAL NOT NULL,
    "linkPageId" INTEGER NOT NULL,
    "type" "LinkBlockType" NOT NULL DEFAULT 'LINK',
    "title" VARCHAR(200) NOT NULL,
    "url" TEXT,
    "icon" VARCHAR(60),
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "config" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "link_blocks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "link_page_views" (
    "id" SERIAL NOT NULL,
    "linkPageId" INTEGER NOT NULL,
    "userAgent" TEXT,
    "ipAddress" VARCHAR(45),
    "referer" TEXT,
    "viewedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "link_page_views_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "link_block_clicks" (
    "id" SERIAL NOT NULL,
    "linkPageId" INTEGER NOT NULL,
    "blockId" INTEGER,
    "userAgent" TEXT,
    "ipAddress" VARCHAR(45),
    "clickedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "link_block_clicks_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "link_pages_slug_key" ON "link_pages"("slug");

-- CreateIndex
CREATE INDEX "link_pages_ownerId_idx" ON "link_pages"("ownerId");

-- CreateIndex
CREATE INDEX "link_blocks_linkPageId_idx" ON "link_blocks"("linkPageId");

-- CreateIndex
CREATE INDEX "link_blocks_linkPageId_sortOrder_idx" ON "link_blocks"("linkPageId", "sortOrder");

-- CreateIndex
CREATE INDEX "link_page_views_linkPageId_idx" ON "link_page_views"("linkPageId");

-- CreateIndex
CREATE INDEX "link_page_views_viewedAt_idx" ON "link_page_views"("viewedAt");

-- CreateIndex
CREATE INDEX "link_block_clicks_linkPageId_idx" ON "link_block_clicks"("linkPageId");

-- CreateIndex
CREATE INDEX "link_block_clicks_blockId_idx" ON "link_block_clicks"("blockId");

-- CreateIndex
CREATE INDEX "link_block_clicks_clickedAt_idx" ON "link_block_clicks"("clickedAt");

-- CreateIndex
CREATE INDEX "invoices_linkPageId_idx" ON "invoices"("linkPageId");

-- CreateIndex
CREATE INDEX "invoices_productType_createdAt_idx" ON "invoices"("productType", "createdAt");

-- AddForeignKey
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_linkPageId_fkey" FOREIGN KEY ("linkPageId") REFERENCES "link_pages"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "link_pages" ADD CONSTRAINT "link_pages_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "link_blocks" ADD CONSTRAINT "link_blocks_linkPageId_fkey" FOREIGN KEY ("linkPageId") REFERENCES "link_pages"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "link_page_views" ADD CONSTRAINT "link_page_views_linkPageId_fkey" FOREIGN KEY ("linkPageId") REFERENCES "link_pages"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "link_block_clicks" ADD CONSTRAINT "link_block_clicks_linkPageId_fkey" FOREIGN KEY ("linkPageId") REFERENCES "link_pages"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "link_block_clicks" ADD CONSTRAINT "link_block_clicks_blockId_fkey" FOREIGN KEY ("blockId") REFERENCES "link_blocks"("id") ON DELETE SET NULL ON UPDATE CASCADE;
