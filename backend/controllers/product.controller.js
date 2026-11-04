// controllers/product.controller.js
import prisma from "../prismaClient.js";
import { Prisma } from "@prisma/client";
import xlsx from "xlsx";
import { validateExcelSafety } from "../middlewares/excelValidator.js";
import { t } from "../lib/i18n.js";


async function assertCanAccessBusiness(req, businessId) {
  const role = req.user?.role;
  if (role === "SUPERADMIN") return;

  const business = await prisma.business.findUnique({
    where: { id: businessId },
    select: { ownerId: true },
  });

  if (!business) {
    const err = new Error("BUSINESS_NOT_FOUND");
    err.status = 404;
    throw err;
  }

  if (business.ownerId !== req.user?.id) {
    const err = new Error("FORBIDDEN");
    err.status = 403;
    throw err;
  }
}

// Evitar IDOR cross-business: categoría/sección deben pertenecer al mismo negocio.
async function assertCategoryBelongsToBusiness(categoryId, businessId) {
  if (categoryId == null) return;
  const cat = await prisma.category.findUnique({
    where: { id: categoryId },
    select: { businessId: true },
  });
  if (!cat || cat.businessId !== businessId) {
    const err = new Error("CATEGORY_NOT_IN_BUSINESS");
    err.status = 400;
    throw err;
  }
}

async function assertSectionBelongsToBusiness(sectionId, businessId) {
  if (sectionId == null) return;
  const sec = await prisma.section.findUnique({
    where: { id: sectionId },
    select: { businessId: true },
  });
  if (!sec || sec.businessId !== businessId) {
    const err = new Error("SECTION_NOT_IN_BUSINESS");
    err.status = 400;
    throw err;
  }
}

function toDecimal(val) {
  if (val === null || val === undefined || val === "") return null;
  // Prisma Decimal: aceptar string o Decimal.
  // Si viene number, lo convertimos a string para evitar problemas de precisión.
  if (typeof val === "number") return new Prisma.Decimal(String(val));
  if (typeof val === "string") return new Prisma.Decimal(val);
  return val; // por si ya viene Decimal
}

// POST /api/business/:businessId/products
const VALID_SALE_UNITS = new Set(["UNIT", "KG", "G100", "DOCENA"]);

function normalizeSaleUnit(raw) {
  if (!raw) return "UNIT";
  const up = String(raw).toUpperCase();
  return VALID_SALE_UNITS.has(up) ? up : "UNIT";
}

// Stock: undefined = no tocar; null/"" = ilimitado; número ≥ 0 con 2 decimales.
function normalizeStock(stock) {
  if (stock === undefined) return undefined;
  if (stock === null || stock === "") return null;
  const n = Number(stock);
  if (!Number.isFinite(n) || n < 0) return null;
  return new Prisma.Decimal(n.toFixed(2));
}

// Galería: lista de URLs sin vacíos ni repetidas, máximo 10.
function normalizeImages(images) {
  if (images === undefined) return undefined;
  if (!Array.isArray(images)) return [];
  return [...new Set(images.map((u) => String(u).trim()).filter(Boolean))].slice(0, 10);
}

export async function createProduct(req, res) {
  try {
    const businessId = Number(req.params.businessId);
    const {
      name,
      price,
      cost,
      description,
      stock,
      sortOrder,
      status,
      categoryId,
      sectionId,
      imageUrl,
      images,
      deliveryModes,
      isOnSale,
      isFeatured,
      isAvailable,
      labels,
      saleUnit,
      allowFlavorSelection,
      maxFlavors,
      flavorCategories,
      variantGroupIds,
    } = req.body;

    if (!businessId) return res.status(400).json({ message: "businessId inválido" });
    if (!name) return res.status(400).json({ message: "El nombre es obligatorio" });
    if (price === undefined || price === null || price === "") {
      return res.status(400).json({ message: "El precio es obligatorio" });
    }

    await assertCanAccessBusiness(req, businessId);

    // Verificar límite de plan
    if (req.user.role !== "SUPERADMIN") {
      const business = await prisma.business.findUnique({
        where: { id: businessId },
        select: { plan: true },
      });
      const PLAN_LIMITS = { BASICO: 100, PROFESIONAL: 300, PREMIUM: 1000 };
      const limit = PLAN_LIMITS[business?.plan ?? "BASICO"] ?? 100;
      if (limit !== null) {
        const currentCount = await prisma.product.count({ where: { businessId } });
        if (currentCount >= limit) {
          return res.status(403).json({
            message: `Tu plan ${business?.plan ?? "BASICO"} permite hasta ${limit} productos. Ya tenés ${currentCount}.`,
          });
        }
      }
    }

    const normalizedCategoryId = categoryId ? Number(categoryId) : null;
    const normalizedSectionId = sectionId ? Number(sectionId) : null;
    await assertCategoryBelongsToBusiness(normalizedCategoryId, businessId);
    await assertSectionBelongsToBusiness(normalizedSectionId, businessId);

    const product = await prisma.product.create({
      data: {
        businessId,
        name,
        price: toDecimal(price),
        cost: toDecimal(cost),
        description: description ?? null,
        stock: normalizeStock(stock) ?? null,
        sortOrder: typeof sortOrder === "number" ? sortOrder : 0,
        status: status ?? "ACTIVE",
        categoryId: normalizedCategoryId,
        sectionId: normalizedSectionId,
        imageUrl: imageUrl ?? null,
        images: normalizeImages(images) ?? [],
        deliveryModes: Array.isArray(deliveryModes) ? deliveryModes : [],
        isOnSale: isOnSale ?? false,
        isFeatured: isFeatured ?? false,
        isAvailable: isAvailable ?? true,
        labels: Array.isArray(labels) ? labels : [],
        saleUnit: normalizeSaleUnit(saleUnit),
        allowFlavorSelection: !!allowFlavorSelection,
        maxFlavors: Number.isFinite(Number(maxFlavors)) ? Math.max(1, Math.min(20, Number(maxFlavors))) : 1,
        flavorCategories: Array.isArray(flavorCategories)
          ? flavorCategories.map((s) => String(s).trim().toLowerCase()).filter(Boolean)
          : [],
      },
    });

    if (Array.isArray(variantGroupIds) && variantGroupIds.length > 0) {
      const validGroups = await prisma.variantGroup.findMany({
        where: { id: { in: variantGroupIds.map(Number) }, businessId },
        select: { id: true },
      });
      if (validGroups.length > 0) {
        await prisma.productVariantGroup.createMany({
          data: validGroups.map((g) => ({ productId: product.id, variantGroupId: g.id })),
        });
      }
    }

    return res.status(201).json({ product });
  } catch (e) {
    if (e?.status) {
      if (e.message === "BUSINESS_NOT_FOUND") return res.status(404).json({ message: "Negocio no encontrado" });
      if (e.message === "FORBIDDEN") return res.status(403).json({ message: "No tenés permisos sobre este negocio" });
      if (e.message === "CATEGORY_NOT_IN_BUSINESS") return res.status(400).json({ message: "La categoría no pertenece a este negocio" });
      if (e.message === "SECTION_NOT_IN_BUSINESS") return res.status(400).json({ message: "La sección no pertenece a este negocio" });
    }
    console.error("createProduct:", e);
    return res.status(500).json({ message: t("product.create_error", undefined, req) });
  }
}

// GET /api/business/:businessId/products
export async function listProducts(req, res) {
  try {
    const businessId = Number(req.params.businessId);
    if (!businessId) return res.status(400).json({ message: "businessId inválido" });

    await assertCanAccessBusiness(req, businessId);

    const hasVariantLinks = !!prisma.productVariantGroup?.findMany;
    const products = await prisma.product.findMany({
      where: { businessId },
      ...(hasVariantLinks ? { include: { variantLinks: { select: { variantGroupId: true } } } } : {}),
      orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
    });

    return res.json({ products });
  } catch (e) {
    if (e?.status) {
      if (e.message === "BUSINESS_NOT_FOUND") return res.status(404).json({ message: "Negocio no encontrado" });
      if (e.message === "FORBIDDEN") return res.status(403).json({ message: "No tenés permisos sobre este negocio" });
    }
    console.error("listProducts:", e);
    return res.status(500).json({ message: "Error listando productos" });
  }
}

// PATCH /api/products/:id
export async function updateProduct(req, res) {
  try {
    const id = Number(req.params.id);
    const {
      name,
      price,
      cost,
      description,
      stock,
      sortOrder,
      status,
      categoryId,
      sectionId,
      imageUrl,
      images,
      isFeatured,
      isAvailable,
      deliveryModes,
      isOnSale,
      labels,
      saleUnit,
      allowFlavorSelection,
      maxFlavors,
      flavorCategories,
      variantGroupIds,
    } = req.body;

    if (Number.isNaN(id)) return res.status(400).json({ message: "ID inválido" });

    const existing = await prisma.product.findUnique({
      where: { id },
      select: { id: true, businessId: true },
    });
    if (!existing) return res.status(404).json({ message: t("product.not_found", undefined, req) });

    await assertCanAccessBusiness(req, existing.businessId);

    const parsedCategoryId =
      categoryId === undefined
        ? undefined
        : categoryId === null || categoryId === ""
          ? null
          : Number(categoryId);

    if (parsedCategoryId !== undefined && parsedCategoryId !== null && Number.isNaN(parsedCategoryId)) {
      return res.status(400).json({ message: "categoryId inválido" });
    }

    const parsedSectionId =
      sectionId === undefined
        ? undefined
        : sectionId === null || sectionId === ""
          ? null
          : Number(sectionId);

    if (parsedSectionId !== undefined && parsedSectionId !== null && Number.isNaN(parsedSectionId)) {
      return res.status(400).json({ message: "sectionId inválido" });
    }

    // Si vienen category/section, deben pertenecer al mismo business que el producto.
    if (parsedCategoryId !== undefined && parsedCategoryId !== null) {
      await assertCategoryBelongsToBusiness(parsedCategoryId, existing.businessId);
    }
    if (parsedSectionId !== undefined && parsedSectionId !== null) {
      await assertSectionBelongsToBusiness(parsedSectionId, existing.businessId);
    }

    const product = await prisma.product.update({
      where: { id },
      data: {
        name: name === undefined ? undefined : (typeof name === "string" ? name.trim() : name),

        price: price === undefined ? undefined : toDecimal(price),
        cost: cost === undefined ? undefined : toDecimal(cost),

        description: description === undefined ? undefined : (description ?? null),

        stock: normalizeStock(stock),

        sortOrder:
          sortOrder === undefined
            ? undefined
            : (Number.isFinite(Number(sortOrder)) ? Number(sortOrder) : 0),

        status: status === undefined ? undefined : status,

        categoryId: parsedCategoryId,

        sectionId: parsedSectionId,

        imageUrl:
          imageUrl === undefined
            ? undefined
            : imageUrl === null
              ? null
              : (String(imageUrl).trim() || null),

        images: normalizeImages(images),

        isFeatured: isFeatured === undefined ? undefined : isFeatured,
        isAvailable: isAvailable === undefined ? undefined : isAvailable,

        deliveryModes: deliveryModes === undefined ? undefined : (Array.isArray(deliveryModes) ? deliveryModes : []),
        isOnSale: isOnSale === undefined ? undefined : isOnSale,
        labels: labels === undefined ? undefined : (Array.isArray(labels) ? labels : []),
        saleUnit: saleUnit === undefined ? undefined : normalizeSaleUnit(saleUnit),
        allowFlavorSelection: allowFlavorSelection === undefined ? undefined : !!allowFlavorSelection,
        maxFlavors:
          maxFlavors === undefined
            ? undefined
            : Number.isFinite(Number(maxFlavors))
              ? Math.max(1, Math.min(20, Number(maxFlavors)))
              : 1,
        flavorCategories:
          flavorCategories === undefined
            ? undefined
            : Array.isArray(flavorCategories)
              ? flavorCategories.map((s) => String(s).trim().toLowerCase()).filter(Boolean)
              : [],
      },
    });

    if (variantGroupIds !== undefined) {
      const variantIds = Array.isArray(variantGroupIds)
        ? variantGroupIds.map(Number).filter(Number.isFinite)
        : [];
      const validGroups = await prisma.variantGroup.findMany({
        where: { id: { in: variantIds }, businessId: existing.businessId },
        select: { id: true },
      });
      const validIds = validGroups.map((g) => g.id);
      await prisma.$transaction([
        prisma.productVariantGroup.deleteMany({ where: { productId: id } }),
        ...validIds.map((variantGroupId) =>
          prisma.productVariantGroup.create({ data: { productId: id, variantGroupId } })
        ),
      ]);
    }

    return res.json({ product });
  } catch (e) {
    if (e?.status) {
      if (e.message === "BUSINESS_NOT_FOUND") return res.status(404).json({ message: "Negocio no encontrado" });
      if (e.message === "FORBIDDEN") return res.status(403).json({ message: "No tenés permisos sobre este negocio" });
      if (e.message === "CATEGORY_NOT_IN_BUSINESS") return res.status(400).json({ message: "La categoría no pertenece a este negocio" });
      if (e.message === "SECTION_NOT_IN_BUSINESS") return res.status(400).json({ message: "La sección no pertenece a este negocio" });
    }
    console.error("updateProduct:", e);
    return res.status(500).json({ message: t("product.update_error", undefined, req) });
  }
}


// DELETE /api/products/:id  -> HARD DELETE seguro
export const deleteProduct = async (req, res) => {
  try {
    const productId = Number(req.params.id);

    if (Number.isNaN(productId)) {
      return res.status(400).json({ message: "id inválido" });
    }

    const product = await prisma.product.findUnique({
      where: { id: productId },
      include: { business: true },
    });

    if (!product) {
      return res
        .status(404)
        .json({ message: t("product.not_found", undefined, req) });
    }

    await assertCanAccessBusiness(req, product.business.id);

    const tx = [];

    // ✅ si existe OrderItem en tu client, nullificamos referencias
    if (prisma.orderItem?.updateMany) {
      tx.push(
        prisma.orderItem.updateMany({
          where: { productId },
          data: { productId: null },
        })
      );
    }

    tx.push(prisma.product.delete({ where: { id: productId } }));

    await prisma.$transaction(tx);

    return res.status(204).send();
  } catch (error) {
    console.error("Error eliminando producto:", error);
    return res.status(500).json({ message: t("product.delete_error", undefined, req) });
  }
};


// GET /api/business/:businessId/products/labels
export async function getProductLabels(req, res) {
  try {
    const businessId = Number(req.params.businessId);
    await assertCanAccessBusiness(req, businessId);
    const products = await prisma.product.findMany({
      where: { businessId },
      select: { labels: true },
    });
    const unique = [...new Set(products.flatMap((p) => p.labels))].sort();
    return res.json({ labels: unique });
  } catch (e) {
    console.error("getProductLabels:", e);
    return res.status(500).json({ message: "Error obteniendo etiquetas" });
  }
}

// ✨ GET /api/business/:businessId/products/bulk
export async function listProductsBulk(req, res) {
  try {
    const businessId = Number(req.params.businessId);
    if (!businessId) return res.status(400).json({ message: "businessId inválido" });

    await assertCanAccessBusiness(req, businessId);

    const {
      categoryId,
      search,
      status,
      sortBy = "sortOrder",
      sortOrder = "asc",
    } = req.query;

    const where = { businessId };

    if (categoryId) {
      const catId = Number(categoryId);
      if (!Number.isNaN(catId)) where.categoryId = catId;
    }

    if (search) {
      where.name = {
        contains: search,
        mode: "insensitive",
      };
    }

    if (status && (status === "ACTIVE" || status === "INACTIVE")) {
      where.status = status;
    }

    const validSortFields = ["name", "price", "createdAt", "sortOrder", "stock"];
    const sortField = validSortFields.includes(sortBy) ? sortBy : "sortOrder";
    const order = sortOrder === "desc" ? "desc" : "asc";

    const products = await prisma.product.findMany({
      where,
      orderBy: { [sortField]: order },
      include: {
        category: {
          select: { id: true, name: true },
        },
      },
    });

    const total = products.length;
    const activeCount = products.filter((p) => p.status === "ACTIVE").length;
    const inactiveCount = total - activeCount;

    return res.json({
      products,
      meta: {
        total,
        active: activeCount,
        inactive: inactiveCount,
      },
    });
  } catch (e) {
    if (e?.status) {
      if (e.message === "BUSINESS_NOT_FOUND")
        return res.status(404).json({ message: "Negocio no encontrado" });
      if (e.message === "FORBIDDEN")
        return res.status(403).json({ message: "No tenés permisos sobre este negocio" });
    }
    console.error("listProductsBulk:", e);
    return res.status(500).json({ message: "Error listando productos" });
  }
}

// ✨ PATCH /api/products/bulk
export async function updateProductsBulk(req, res) {
  try {
    const { updates } = req.body;

    if (!Array.isArray(updates) || updates.length === 0) {
      return res.status(400).json({ message: "updates debe ser un array no vacío" });
    }

    const productIds = updates.map((u) => u.id);

    const existingProducts = await prisma.product.findMany({
      where: { id: { in: productIds } },
      select: { id: true, businessId: true },
    });

    if (existingProducts.length !== productIds.length) {
      return res.status(404).json({ message: "Uno o más productos no existen" });
    }

    const businessIds = [...new Set(existingProducts.map((p) => p.businessId))];
    for (const businessId of businessIds) {
      await assertCanAccessBusiness(req, businessId);
    }

    const updatePromises = updates.map((update) => {
      const { id, ...data } = update;

      const processedData = {};
      for (const [key, value] of Object.entries(data)) {
        if (key === "price" || key === "cost") {
          processedData[key] = value !== undefined ? toDecimal(value) : undefined;
        } else if (key === "categoryId" && value === "") {
          processedData[key] = null;
        } else if (key === "stock") {
          processedData[key] = normalizeStock(value);
        } else if (key === "images") {
          processedData[key] = normalizeImages(value);
        } else {
          processedData[key] = value;
        }
      }

      return prisma.product.update({
        where: { id },
        data: processedData,
      });
    });

    const updatedProducts = await prisma.$transaction(updatePromises);

    return res.json({
      message: `${updatedProducts.length} productos actualizados exitosamente`,
      products: updatedProducts,
    });
  } catch (e) {
    if (e?.status) {
      if (e.message === "BUSINESS_NOT_FOUND")
        return res.status(404).json({ message: "Negocio no encontrado" });
      if (e.message === "FORBIDDEN")
        return res.status(403).json({ message: "No tenés permisos sobre este negocio" });
    }
    console.error("updateProductsBulk:", e);
    return res.status(500).json({ message: "Error actualizando productos" });
  }
}

// ✨ POST /api/business/:businessId/products/import - CON SEGURIDAD
export async function importProductsFromExcel(req, res) {
  try {
    const businessId = Number(req.params.businessId);
    if (!businessId) return res.status(400).json({ message: "businessId inválido" });

    await assertCanAccessBusiness(req, businessId);

    // Verificar que se subió un archivo
    if (!req.file) {
      return res.status(400).json({ message: "No se subió ningún archivo" });
    }

    // ✅ VALIDAR SEGURIDAD DEL EXCEL
    const { workbook } = validateExcelSafety(req.file.buffer);

    const sheetName = workbook.SheetNames[0];
    const sheet = workbook.Sheets[sheetName];

    // Convertir a JSON
    const rows = xlsx.utils.sheet_to_json(sheet, { defval: null });

    if (rows.length === 0) {
      return res.status(400).json({ message: "El archivo está vacío" });
    }

    // ✅ LÍMITE DE FILAS EN PREVIEW
    const MAX_PREVIEW_ROWS = 1000;
    if (rows.length > MAX_PREVIEW_ROWS) {
      return res.status(400).json({ 
        message: `Demasiadas filas. Máximo ${MAX_PREVIEW_ROWS} productos por importación` 
      });
    }

    // Validar y procesar filas
    const validRows = [];
    const errors = [];

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const rowNumber = i + 2; // +2 porque Excel empieza en 1 y hay header

      // Saltar filas completamente vacías
      const isEmpty = Object.values(row).every(v => v === null || v === undefined || String(v).trim() === "");
      if (isEmpty) continue;

      // Validar campos obligatorios
      if (!row.categoria || String(row.categoria).trim() === "") {
        errors.push(`Fila ${rowNumber}: Categoría es obligatoria`);
        continue;
      }

      if (!row.producto || String(row.producto).trim() === "") {
        errors.push(`Fila ${rowNumber}: Nombre del producto es obligatorio`);
        continue;
      }

      // Validar precio (opcional pero si viene debe ser válido)
      let price = null;
      if (row.precio !== null && row.precio !== undefined && row.precio !== "") {
        const priceNum = Number(row.precio);
        if (isNaN(priceNum) || priceNum < 0) {
          errors.push(`Fila ${rowNumber}: Precio inválido`);
          continue;
        }
        price = priceNum;
      }

      validRows.push({
        categoryName: String(row.categoria).trim(),
        sectionName: row.seccion ? String(row.seccion).trim() : null,
        productName: String(row.producto).trim(),
        price: price,
        description: row.descripcion ? String(row.descripcion).trim() : null,
      });
    }

    // Si hay errores críticos, retornar
    if (errors.length > 0 && validRows.length === 0) {
      return res.status(400).json({
        message: "Errores en el archivo",
        errors,
      });
    }

    // Agrupar por categoría
    const categoriesMap = new Map();

    for (const row of validRows) {
      if (!categoriesMap.has(row.categoryName)) {
        categoriesMap.set(row.categoryName, []);
      }
      categoriesMap.get(row.categoryName).push(row);
    }

    // Obtener categorías existentes del negocio
    const existingCategories = await prisma.category.findMany({
      where: { businessId },
      select: { id: true, name: true },
    });

    const categoryNameToId = new Map(
      existingCategories.map((cat) => [cat.name.toLowerCase(), cat.id])
    );

    // Preparar resumen
    const summary = {
      totalRows: rows.length,
      validRows: validRows.length,
      errors: errors,
      categoriesToCreate: [],
      categoriesToUpdate: [],
      productsToCreate: [],
      productsToUpdate: [],
    };

    // Por cada categoría
    for (const [categoryName, products] of categoriesMap) {
      const categoryNameLower = categoryName.toLowerCase();
      let categoryId = categoryNameToId.get(categoryNameLower);

      if (!categoryId) {
        // Categoría nueva
        summary.categoriesToCreate.push(categoryName);
      } else {
        summary.categoriesToUpdate.push(categoryName);
      }

      // Por cada producto
      for (const prod of products) {
        summary.productsToCreate.push(prod.productName);
      }
    }

    // Retornar preview
    return res.json({
      message: "Archivo procesado exitosamente",
      summary,
      preview: validRows.slice(0, 10),
      rows: validRows,
    });
  } catch (e) {
    console.error("importProductsFromExcel:", e);
    return res.status(500).json({ 
      message: e.message || "Error procesando archivo Excel" 
    });
  }
}

// ✨ POST /api/business/:businessId/products/import/confirm - CON LÍMITE
export async function confirmImportProducts(req, res) {
  try {
    const businessId = Number(req.params.businessId);
    const { rows } = req.body; // Array de filas validadas

    if (!businessId) return res.status(400).json({ message: "businessId inválido" });
    if (!Array.isArray(rows) || rows.length === 0) {
      return res.status(400).json({ message: "No hay filas para importar" });
    }

    // ✅ VALIDAR CANTIDAD DE PRODUCTOS
    if (rows.length > 1000) {
      return res.status(400).json({ 
        message: "No se pueden importar más de 1000 productos a la vez" 
      });
    }

    await assertCanAccessBusiness(req, businessId);

    // Verificar límite de plan
    const business = await prisma.business.findUnique({
      where: { id: businessId },
      select: { plan: true },
    });
    const PLAN_LIMITS = { BASICO: 100, PROFESIONAL: 300, PREMIUM: 1000 };
    const planLimit = PLAN_LIMITS[business?.plan ?? "BASICO"] ?? 100;
    const currentCount = await prisma.product.count({ where: { businessId } });
    if (planLimit !== null && currentCount + rows.length > planLimit) {
      return res.status(400).json({
        message: `Tu plan ${business?.plan ?? "BASICO"} permite hasta ${planLimit} productos en total. Actualmente tenés ${currentCount} y estás intentando importar ${rows.length} más (total: ${currentCount + rows.length}).`,
      });
    }

    // Agrupar por categoría
    const categoriesMap = new Map();
    for (const row of rows) {
      if (!categoriesMap.has(row.categoryName)) {
        categoriesMap.set(row.categoryName, []);
      }
      categoriesMap.get(row.categoryName).push(row);
    }

    // Pre-cargar datos existentes FUERA de la transacción (evita timeout)
    const [existingCategories, existingSections, existingProducts] = await Promise.all([
      prisma.category.findMany({ where: { businessId }, select: { id: true, name: true } }),
      prisma.section.findMany({ where: { businessId }, select: { id: true, name: true, categoryId: true } }),
      prisma.product.findMany({ where: { businessId }, select: { id: true, name: true, categoryId: true, description: true } }),
    ]);

    // Mapas para lookup O(1)
    const categoryNameToId = new Map(
      existingCategories.map((c) => [c.name.toLowerCase(), c.id])
    );
    const sectionKeyToId = new Map(
      existingSections.map((s) => [`${s.categoryId}-${s.name.toLowerCase()}`, s.id])
    );
    const productKeyToData = new Map(
      existingProducts.map((p) => [`${p.categoryId}-${p.name.toLowerCase()}`, { id: p.id, description: p.description }])
    );

    const results = {
      categoriesCreated: 0,
      sectionsCreated: 0,
      productsCreated: 0,
      productsUpdated: 0,
    };

    // Paso 1: crear categorías y secciones faltantes (secuencial, sin tx)
    for (const [categoryName] of categoriesMap) {
      const categoryNameLower = categoryName.toLowerCase();
      if (!categoryNameToId.has(categoryNameLower)) {
        const newCat = await prisma.category.create({
          data: { businessId, name: categoryName, sortOrder: 0, isActive: true },
        });
        categoryNameToId.set(categoryNameLower, newCat.id);
        results.categoriesCreated++;
      }
    }

    for (const [categoryName, products] of categoriesMap) {
      const categoryId = categoryNameToId.get(categoryName.toLowerCase());
      for (const prod of products) {
        if (!prod.sectionName || !prod.sectionName.trim()) continue;
        const sectionKey = `${categoryId}-${prod.sectionName.toLowerCase()}`;
        if (!sectionKeyToId.has(sectionKey)) {
          const newSection = await prisma.section.create({
            data: { businessId, categoryId, name: prod.sectionName, sortOrder: 0, isActive: true },
          });
          sectionKeyToId.set(sectionKey, newSection.id);
          results.sectionsCreated++;
        }
      }
    }

    // Paso 2: separar productos en creates y updates
    const toCreate = [];
    const toUpdate = [];

    for (const [categoryName, products] of categoriesMap) {
      const categoryId = categoryNameToId.get(categoryName.toLowerCase());
      for (const prod of products) {
        let sectionId = null;
        if (prod.sectionName && prod.sectionName.trim()) {
          sectionId = sectionKeyToId.get(`${categoryId}-${prod.sectionName.toLowerCase()}`) ?? null;
        }
        const productKey = `${categoryId}-${prod.productName.toLowerCase()}`;
        const existingProd = productKeyToData.get(productKey);

        if (existingProd && existingProd.id !== null) {
          const updateData = { description: prod.description || existingProd.description };
          if (prod.price !== null) updateData.price = toDecimal(prod.price);
          if (sectionId !== null) updateData.sectionId = sectionId;
          toUpdate.push({ id: existingProd.id, data: updateData });
        } else if (existingProd && existingProd.id === null) {
          // Duplicado dentro del mismo Excel (ya está en toCreate): saltar.
          continue;
        } else {
          toCreate.push({
            businessId, categoryId, sectionId,
            name: prod.productName,
            price: prod.price !== null ? toDecimal(prod.price) : toDecimal(0),
            description: prod.description,
            status: "ACTIVE",
            sortOrder: 0,
          });
          productKeyToData.set(productKey, { id: null, description: prod.description });
        }
      }
    }

    // Paso 3: createMany para nuevos (una sola query)
    if (toCreate.length > 0) {
      await prisma.product.createMany({ data: toCreate, skipDuplicates: true });
      results.productsCreated = toCreate.length;
    }

    // Paso 4: updates en paralelo (Promise.all por lotes de 20)
    const BATCH = 20;
    for (let i = 0; i < toUpdate.length; i += BATCH) {
      await Promise.all(
        toUpdate.slice(i, i + BATCH).map(({ id, data }) =>
          prisma.product.update({ where: { id }, data })
        )
      );
    }
    results.productsUpdated = toUpdate.length;

    return res.json({
      message: "Importación completada exitosamente",
      results,
    });
  } catch (e) {
    console.error("confirmImportProducts:", e);
    return res.status(500).json({
      message: e.message || "Error confirmando importación"
    });
  }
}

// GET /api/business/:businessId/products/export
export async function exportProductsToExcel(req, res) {
  try {
    const businessId = Number(req.params.businessId);
    if (!businessId) return res.status(400).json({ message: "businessId inválido" });

    await assertCanAccessBusiness(req, businessId);

    const [products, categories, sections] = await Promise.all([
      prisma.product.findMany({
        where: { businessId },
        orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
      }),
      prisma.category.findMany({
        where: { businessId },
        select: { id: true, name: true },
      }),
      prisma.section.findMany({
        where: { businessId },
        select: { id: true, name: true },
      }),
    ]);

    const catMap = new Map(categories.map((c) => [c.id, c.name]));
    const secMap = new Map(sections.map((s) => [s.id, s.name]));

    const rows = products.map((p) => ({
      "categoria":   p.categoryId ? (catMap.get(p.categoryId) ?? "") : "",
      "seccion":     p.sectionId  ? (secMap.get(p.sectionId)  ?? "") : "",
      "producto":    p.name,
      "precio":      p.price !== null ? Number(p.price) : "",
      "costo":       p.cost  !== null ? Number(p.cost)  : "",
      "descripcion": p.description ?? "",
    }));

    const wb = xlsx.utils.book_new();
    const ws = xlsx.utils.json_to_sheet(rows);
    ws["!cols"] = [
      { wch: 22 }, { wch: 22 }, { wch: 32 }, { wch: 12 }, { wch: 12 }, { wch: 45 },
    ];
    xlsx.utils.book_append_sheet(wb, ws, "Productos");

    const buffer = xlsx.write(wb, { type: "buffer", bookType: "xlsx" });
    const fecha  = new Date().toISOString().slice(0, 10);

    res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    res.setHeader("Content-Disposition", `attachment; filename="productos-${fecha}.xlsx"`);
    res.send(buffer);
  } catch (e) {
    if (e?.status) {
      if (e.message === "BUSINESS_NOT_FOUND") return res.status(404).json({ message: "Negocio no encontrado" });
      if (e.message === "FORBIDDEN")          return res.status(403).json({ message: "No tenés permisos" });
    }
    console.error("exportProductsToExcel:", e);
    return res.status(500).json({ message: "Error exportando productos" });
  }
}

// GET /api/products/template (público)
export function downloadProductTemplate(_req, res) {
  const wb = xlsx.utils.book_new();

  const data = [
    ["categoria", "seccion", "producto", "precio", "descripcion"],
    ["Pizzas", "Clásicas", "Pizza Muzzarella", 2500, "Pizza con muzzarella y salsa de tomate"],
    ["Pizzas", "Clásicas", "Pizza Napolitana", 2800, "Pizza con tomate ajo y albahaca"],
    ["Pizzas", "Especiales", "Pizza Calabresa", 3200, "Pizza con salame picante"],
    ["Bebidas", "", "Coca Cola 500ml", 800, "Bebida gaseosa"],
    ["Bebidas", "", "Agua Mineral", 500, "Agua sin gas 500ml"],
    ["Postres", "", "Flan Casero", 1200, "Flan con dulce de leche"],
    ["Hamburguesas", "Clásicas", "Hamburguesa Simple", 3500, "Pan, carne y lechuga"],
    ["Hamburguesas", "Especiales", "Hamburguesa Doble", 4800, "Doble carne con queso cheddar"],
  ];

  const ws = xlsx.utils.aoa_to_sheet(data);

  // Ancho de columnas
  ws["!cols"] = [
    { wch: 20 }, // Categoria
    { wch: 18 }, // Seccion
    { wch: 30 }, // Producto
    { wch: 12 }, // Precio
    { wch: 45 }, // Descripcion
  ];

  xlsx.utils.book_append_sheet(wb, ws, "Productos");

  const buffer = xlsx.write(wb, { type: "buffer", bookType: "xlsx" });

  res.setHeader(
    "Content-Type",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  );
  res.setHeader(
    "Content-Disposition",
    'attachment; filename="plantilla-productos-nuvio.xlsx"'
  );
  res.send(buffer);
}