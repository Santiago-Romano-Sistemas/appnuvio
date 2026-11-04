// backend/schemas/product.schema.js
import { z } from "zod";

const withMinMax = (schema, min, max) => {
  let s = schema;
  if (Number.isFinite(min)) s = s.min(min);
  if (Number.isFinite(max)) s = s.max(max);
  return s;
};

export const intField = (min, max) =>
  z.preprocess((v) => {
    if (v === "" || v === null || v === undefined) return undefined;
    const n = typeof v === "string" ? Number(v) : v;
    if (!Number.isFinite(n)) return v;
    return Math.trunc(n);
  }, withMinMax(z.number().int(), min, max));

export const numberField = (min, max) =>
  z.preprocess((v) => {
    if (v === "" || v === null || v === undefined) return undefined;
    const n = typeof v === "string" ? Number(v) : v;
    if (!Number.isFinite(n)) return v;
    return n;
  }, withMinMax(z.number(), min, max));

const deliveryModesField = z
  .array(z.enum(["DELIVERY", "PICKUP", "DINE_IN"]))
  .optional();

const labelsField = z.array(z.string().trim().max(50)).max(20).optional();

// Galería: hasta 10 fotos extra además de la portada (imageUrl).
const imagesField = z.array(z.string().trim().url().max(1000)).max(10).optional();

// Stock: null = ilimitado; si no, unidades disponibles (hasta 2 decimales).
const stockField = z.preprocess(
  (v) => (v === "" ? null : v),
  z.union([z.null(), numberField(0, 10_000_000)]).optional()
);

const saleUnitField = z.enum(["UNIT", "KG", "G100", "DOCENA"]).optional();

const flavorCategoriesField = z
  .array(z.string().trim().max(40))
  .max(20)
  .optional();

export const productCreateSchema = z.object({
  name: z.string().trim().min(1, "name es obligatorio").max(120),
  price: numberField(0, 1_000_000_000).nullable(),
  cost: numberField(0, 1_000_000_000).nullable().optional(),
  status: z.enum(["ACTIVE", "INACTIVE"]).optional(),
  categoryId: intField(1, 1_000_000_000).nullable().optional(),
  sectionId: intField(1, 1_000_000_000).nullable().optional(),
  description: z.string().trim().max(1000).nullable().optional(),
  imageUrl: z.preprocess(v => (v === "" ? null : v), z.string().trim().url().nullable().optional()),
  images: imagesField,
  stock: stockField,
  sortOrder: intField(0, 10000).optional(),
  isFeatured: z.boolean().optional(),
  isAvailable: z.boolean().optional(),
  deliveryModes: deliveryModesField,
  isOnSale: z.boolean().optional(),
  labels: labelsField,
  saleUnit: saleUnitField,
  allowFlavorSelection: z.boolean().optional(),
  maxFlavors: intField(1, 20).optional(),
  flavorCategories: flavorCategoriesField,
  variantGroupIds: z.array(intField(1, 1_000_000_000)).optional(),
});

export const productUpdateSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  price: numberField(0, 1_000_000_000).nullable().optional(),
  cost: numberField(0, 1_000_000_000).nullable().optional(),
  status: z.enum(["ACTIVE", "INACTIVE"]).optional(),
  categoryId: intField(1, 1_000_000_000).nullable().optional(),
  sectionId: intField(1, 1_000_000_000).nullable().optional(),
  description: z.string().trim().max(1000).nullable().optional(),
  imageUrl: z.preprocess(v => (v === "" ? null : v), z.string().trim().url().nullable().optional()),
  images: imagesField,
  stock: stockField,
  sortOrder: intField(0, 10000).optional(),
  isFeatured: z.boolean().optional(),
  isAvailable: z.boolean().optional(),
  deliveryModes: deliveryModesField,
  isOnSale: z.boolean().optional(),
  labels: labelsField,
  saleUnit: saleUnitField,
  allowFlavorSelection: z.boolean().optional(),
  maxFlavors: intField(1, 20).optional(),
  flavorCategories: flavorCategoriesField,
  variantGroupIds: z.array(intField(1, 1_000_000_000)).optional(),
});

// ✨ NUEVO: Schema para bulk update
export const productBulkUpdateSchema = z.object({
  updates: z.array(
    z.object({
      id: intField(1, 1_000_000_000),
      name: z.string().trim().min(1).max(120).optional(),
      price: numberField(0, 1_000_000_000).nullable().optional(),
      cost: numberField(0, 1_000_000_000).nullable().optional(),
      status: z.enum(["ACTIVE", "INACTIVE"]).optional(),
      categoryId: intField(1, 1_000_000_000).nullable().optional(),
      description: z.string().trim().max(1000).nullable().optional(),
      imageUrl: z.preprocess(v => (v === "" ? null : v), z.string().trim().url().nullable().optional()),
      images: imagesField,
      stock: stockField,
      sortOrder: intField(0, 10000).optional(),
      isFeatured: z.boolean().optional(),
      isAvailable: z.boolean().optional(),
      deliveryModes: deliveryModesField,
      isOnSale: z.boolean().optional(),
      labels: labelsField,
    })
  ).min(1, "Debe incluir al menos un producto para actualizar"),
});