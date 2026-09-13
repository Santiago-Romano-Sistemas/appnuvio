// controllers/ai.controller.js
import prisma from "../prismaClient.js";
import { buildSystemPrompt, callGemini, buildWaiterSystemPrompt } from "../services/gemini.service.js";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { tieneFuncion } from "../lib/plans.js";

const MAX_TOOL_ITERATIONS = 6;

// ─── Ejecutor de herramientas ─────────────────────────────────────────────────
async function executeTool(name, args, businessId, business = null) {
  switch (name) {
    case "listar_productos": {
      const products = await prisma.product.findMany({
        where: { businessId },
        include: { category: { select: { id: true, name: true } } },
        orderBy: [{ categoryId: "asc" }, { name: "asc" }],
      });
      return {
        products: products.map(p => ({
          id: p.id, name: p.name,
          price: p.price ? Number(p.price) : null,
          description: p.description,
          category: p.category?.name ?? null,
          categoryId: p.categoryId,
          status: p.status,
          labels: Array.isArray(p.labels) ? p.labels : [],
          isOnSale: !!p.isOnSale,
          isFeatured: !!p.isFeatured,
          isAvailable: p.isAvailable !== false,
        })),
      };
    }

    case "listar_categorias": {
      const categories = await prisma.category.findMany({
        where: { businessId },
        orderBy: { sortOrder: "asc" },
      });
      return {
        categories: categories.map(c => ({
          id: c.id, name: c.name, isActive: c.isActive,
        })),
      };
    }

    case "crear_producto": {
      const { name, price, description, categoryName, status } = args;
      if (!name) return { success: false, error: "El nombre es obligatorio" };

      // AI-BUG-04: verificar límite de plan antes de crear
      if (business) {
        const PLAN_LIMITS = { BASICO: 100, PROFESIONAL: 300, PREMIUM: 1000 };
        const limit = PLAN_LIMITS[business.plan ?? "BASICO"] ?? 100;
        if (limit !== null) {
          const currentCount = await prisma.product.count({ where: { businessId } });
          if (currentCount >= limit) {
            return { success: false, error: `Tu plan ${business.plan ?? "BASICO"} permite hasta ${limit} productos. Ya tenés ${currentCount}.` };
          }
        }
      }

      let categoryId = null;
      if (categoryName) {
        const cat = await prisma.category.findFirst({
          where: { businessId, name: { contains: categoryName, mode: "insensitive" } },
        });
        if (cat) categoryId = cat.id;
      }

      const product = await prisma.product.create({
        data: {
          businessId,
          name: String(name).trim(),
          price: price != null ? price : null,
          description: description ?? null,
          categoryId,
          status: status === "INACTIVE" ? "INACTIVE" : "ACTIVE",
        },
      });

      return { success: true, product: { id: product.id, name: product.name, price: product.price } };
    }

    case "crear_categoria": {
      const { name } = args;
      if (!name) return { success: false, error: "El nombre es obligatorio" };

      // Verificar duplicado
      const existing = await prisma.category.findFirst({
        where: { businessId, name: { equals: name, mode: "insensitive" } },
      });
      if (existing) return { success: false, error: `Ya existe la categoría "${existing.name}"` };

      const maxOrder = await prisma.category.aggregate({
        where: { businessId },
        _max: { sortOrder: true },
      });

      const category = await prisma.category.create({
        data: {
          businessId,
          name: String(name).trim(),
          isActive: true,
          sortOrder: (maxOrder._max.sortOrder ?? 0) + 1,
        },
      });

      return { success: true, category: { id: category.id, name: category.name } };
    }

    case "actualizar_producto": {
      const { id, searchName, name, price, description, status, categoryName, labels, addLabels, removeLabels } = args;

      let productId = id;
      if (!productId && searchName) {
        const p = await prisma.product.findFirst({
          where: { businessId, name: { contains: searchName, mode: "insensitive" } },
        });
        if (!p) return { success: false, error: `No encontré ningún producto con el nombre "${searchName}"` };
        productId = p.id;
      }
      if (!productId) return { success: false, error: "Necesito el ID o el nombre del producto" };

      // AI-BUG-01: verificar que el producto pertenece al negocio antes de actualizar
      const owned = await prisma.product.findFirst({ where: { id: productId, businessId } });
      if (!owned) return { success: false, error: "Producto no encontrado o no te pertenece" };

      const updateData = {};
      if (name !== undefined) updateData.name = String(name).trim();
      if (price !== undefined) updateData.price = price;
      if (description !== undefined) updateData.description = description;
      if (status !== undefined) updateData.status = status;
      if (categoryName !== undefined) {
        const cat = await prisma.category.findFirst({
          where: { businessId, name: { contains: categoryName, mode: "insensitive" } },
        });
        updateData.categoryId = cat ? cat.id : null;
      }

      // Gestión de etiquetas: `labels` reemplaza, `addLabels`/`removeLabels` son deltas.
      // Normalizamos a minúsculas + sin espacios para consistencia con el sistema.
      const normalize = (s) => String(s ?? "").trim().toLowerCase().replace(/\s+/g, "_");
      if (Array.isArray(labels)) {
        updateData.labels = Array.from(new Set(labels.map(normalize).filter(Boolean)));
      } else if (Array.isArray(addLabels) || Array.isArray(removeLabels)) {
        const current = Array.isArray(owned.labels) ? owned.labels : [];
        const toAdd = Array.isArray(addLabels) ? addLabels.map(normalize).filter(Boolean) : [];
        const toRemove = new Set(Array.isArray(removeLabels) ? removeLabels.map(normalize).filter(Boolean) : []);
        updateData.labels = Array.from(new Set([...current, ...toAdd])).filter(l => !toRemove.has(l));
      }

      const product = await prisma.product.update({
        where: { id: productId },
        data: updateData,
      });

      return {
        success: true,
        product: { id: product.id, name: product.name, labels: product.labels ?? [] },
      };
    }

    case "actualizar_categoria": {
      const { id, searchName, name, isActive } = args;

      let categoryId = id;
      if (!categoryId && searchName) {
        const c = await prisma.category.findFirst({
          where: { businessId, name: { contains: searchName, mode: "insensitive" } },
        });
        if (!c) return { success: false, error: `No encontré la categoría "${searchName}"` };
        categoryId = c.id;
      }
      if (!categoryId) return { success: false, error: "Necesito el ID o el nombre de la categoría" };

      // AI-BUG-01: verificar ownership antes de actualizar
      const ownedCat = await prisma.category.findFirst({ where: { id: categoryId, businessId } });
      if (!ownedCat) return { success: false, error: "Categoría no encontrada o no te pertenece" };

      const updateData = {};
      if (name !== undefined) updateData.name = String(name).trim();
      if (isActive !== undefined) updateData.isActive = isActive;

      const category = await prisma.category.update({
        where: { id: categoryId },
        data: updateData,
      });

      return { success: true, category: { id: category.id, name: category.name } };
    }

    case "eliminar_producto": {
      const { id, searchName } = args;

      let productId = id;
      if (!productId && searchName) {
        const p = await prisma.product.findFirst({
          where: { businessId, name: { contains: searchName, mode: "insensitive" } },
        });
        if (!p) return { success: false, error: `No encontré el producto "${searchName}"` };
        productId = p.id;
      }
      if (!productId) return { success: false, error: "Necesito el ID o el nombre del producto" };

      const product = await prisma.product.findUnique({ where: { id: productId } });
      if (!product || product.businessId !== businessId) {
        return { success: false, error: "Producto no encontrado o no te pertenece" };
      }

      // AI-BUG-03: usar transacción igual que deleteProduct controller
      const tx = [];
      if (prisma.orderItem?.updateMany) {
        tx.push(prisma.orderItem.updateMany({ where: { productId }, data: { productId: null } }));
      }
      tx.push(prisma.product.delete({ where: { id: productId } }));
      await prisma.$transaction(tx);
      return { success: true, deleted: product.name };
    }

    case "eliminar_categoria": {
      const { id, searchName } = args;

      let categoryId = id;
      if (!categoryId && searchName) {
        const c = await prisma.category.findFirst({
          where: { businessId, name: { contains: searchName, mode: "insensitive" } },
        });
        if (!c) return { success: false, error: `No encontré la categoría "${searchName}"` };
        categoryId = c.id;
      }
      if (!categoryId) return { success: false, error: "Necesito el ID o el nombre de la categoría" };

      const category = await prisma.category.findUnique({ where: { id: categoryId } });
      if (!category || category.businessId !== businessId) {
        return { success: false, error: "Categoría no encontrada o no te pertenece" };
      }

      await prisma.$transaction([
        prisma.product.updateMany({ where: { categoryId }, data: { categoryId: null } }),
        prisma.category.delete({ where: { id: categoryId } }),
      ]);

      return { success: true, deleted: category.name };
    }

    case "listar_categorias_superiores": {
      try {
        const superCategories = await prisma.superCategory.findMany({
          where: { businessId },
          orderBy: { sortOrder: "asc" },
          include: { categories: { select: { id: true, name: true } } },
        });
        return {
          superCategories: superCategories.map(sc => ({
            id: sc.id,
            name: sc.name,
            categories: sc.categories.map(c => ({ id: c.id, name: c.name })),
          })),
        };
      } catch {
        return { superCategories: [], note: "Función aún no disponible en este entorno" };
      }
    }

    case "crear_categoria_superior": {
      const { name } = args;
      if (!name) return { success: false, error: "El nombre es obligatorio" };
      if (!prisma.superCategory) return { success: false, error: "Función aún no disponible. Contactá al soporte." };

      try {
        const existing = await prisma.superCategory.findFirst({
          where: { businessId, name: { equals: name, mode: "insensitive" } },
        });
        if (existing) return { success: false, error: `Ya existe la categoría superior "${existing.name}"` };

        const maxOrder = await prisma.superCategory.aggregate({
          where: { businessId },
          _max: { sortOrder: true },
        });

        const sc = await prisma.superCategory.create({
          data: {
            businessId,
            name: String(name).trim(),
            sortOrder: (maxOrder._max.sortOrder ?? 0) + 1,
            isActive: true,
          },
        });

        return { success: true, superCategory: { id: sc.id, name: sc.name } };
      } catch {
        return { success: false, error: "Función aún no disponible en este entorno. Contactá al soporte." };
      }
    }

    case "asignar_categoria_a_superior": {
      const { categoryName, superCategoryName } = args;
      if (!categoryName || !superCategoryName) {
        return { success: false, error: "Necesito el nombre de la categoría y de la categoría superior" };
      }
      if (!prisma.superCategory) return { success: false, error: "Función aún no disponible. Contactá al soporte." };

      try {
        const cat = await prisma.category.findFirst({
          where: { businessId, name: { contains: categoryName, mode: "insensitive" } },
        });
        if (!cat) return { success: false, error: `No encontré la categoría "${categoryName}"` };

        const sc = await prisma.superCategory.findFirst({
          where: { businessId, name: { contains: superCategoryName, mode: "insensitive" } },
        });
        if (!sc) return { success: false, error: `No encontré la categoría superior "${superCategoryName}". Creála primero con crear_categoria_superior.` };

        await prisma.category.update({
          where: { id: cat.id },
          data: { superCategoryId: sc.id },
        });

        return { success: true, message: `"${cat.name}" asignada a la categoría superior "${sc.name}"` };
      } catch {
        return { success: false, error: "Función aún no disponible en este entorno. Contactá al soporte." };
      }
    }

    default:
      return { error: `Herramienta desconocida: ${name}` };
  }
}

// ─── Controlador principal ────────────────────────────────────────────────────
// POST /api/ai/chat
export const chat = async (req, res) => {
  try {
    const userId = req.user?.id;
    const { message, history } = req.body;
    const safeHistory = Array.isArray(history) ? history.slice(-20) : [];

    if (!message?.trim()) {
      return res.status(400).json({ message: "El mensaje no puede estar vacío" });
    }
    if (message.trim().length > 2000) {
      return res.status(400).json({ message: "El mensaje es demasiado largo (máximo 2000 caracteres)." });
    }

    // Obtener negocio del usuario
    const business = await prisma.business.findUnique({
      where: { ownerId: userId },
      select: { id: true, name: true, slug: true, plan: true, businessType: true },
    });

    if (!business) {
      return res.status(404).json({ message: "Negocio no encontrado" });
    }

    // Obtener catálogo completo
    const [products, categories] = await Promise.all([
      prisma.product.findMany({
        where: { businessId: business.id },
        include: { category: { select: { id: true, name: true } } },
        orderBy: [{ categoryId: "asc" }, { name: "asc" }],
      }),
      prisma.category.findMany({
        where: { businessId: business.id },
        orderBy: { sortOrder: "asc" },
      }),
    ]);

    // SuperCategorías: opcional hasta que la migración esté en producción
    let superCategories = [];
    try {
      superCategories = await prisma.superCategory.findMany({
        where: { businessId: business.id },
        orderBy: { sortOrder: "asc" },
        include: { categories: { select: { id: true, name: true } } },
      });
    } catch { /* tabla aún no existe en este entorno */ }

    // Armar system prompt + llamada a Gemini
    const systemPrompt = buildSystemPrompt(business, products, categories, superCategories);
    const { model, contents } = await callGemini(systemPrompt, safeHistory, message.trim());

    // Loop de tool calling
    const allContents = [...contents];
    const actions = [];
    let finalText = "";
    let iterations = 0;

    while (iterations < MAX_TOOL_ITERATIONS) {
      iterations++;

      let timeoutId;
      let result;
      try {
        result = await Promise.race([
          model.generateContent({ contents: allContents }),
          new Promise((_, reject) => {
            timeoutId = setTimeout(() => reject(new Error("Gemini timeout")), 25000);
          }),
        ]);
      } finally {
        clearTimeout(timeoutId);
      }
      const candidate = result.response.candidates?.[0];
      const parts = candidate?.content?.parts || [];

      const functionCallParts = parts.filter(p => p.functionCall);

      if (functionCallParts.length === 0) {
        // Sin más herramientas → respuesta final
        finalText = result.response.text();
        break;
      }

      // Agregar respuesta del modelo (con los tool calls) al historial
      allContents.push({ role: "model", parts });

      // Ejecutar todas las herramientas en paralelo
      const toolResults = await Promise.all(
        functionCallParts.map(async (p) => {
          const toolResult = await executeTool(
            p.functionCall.name,
            p.functionCall.args,
            business.id,
            business
          );
          actions.push({
            tool: p.functionCall.name,
            args: p.functionCall.args,
            result: toolResult,
          });
          return {
            functionResponse: {
              name: p.functionCall.name,
              response: toolResult,
            },
          };
        })
      );

      // Agregar resultados al historial y continuar
      allContents.push({ role: "user", parts: toolResults });
    }

    return res.json({ message: finalText, actions });
  } catch (e) {
    console.error("AI chat error:", e);
    return res.status(500).json({ message: "Error al procesar tu consulta con IA" });
  }
};

// ─── Mesero virtual (público, sin auth) ──────────────────────────────────────
// POST /api/ai/menu-chat/:slug
export const menuChat = async (req, res) => {
  try {
    const { slug } = req.params;
    const { message, history = [] } = req.body;

    if (!message?.trim()) {
      return res.status(400).json({ message: "Mensaje vacío" });
    }
    if (message.trim().length > 2000) {
      return res.status(400).json({ message: "Mensaje demasiado largo (máximo 2000 caracteres)." });
    }

    const business = await prisma.business.findUnique({
      where: { slug },
      select: {
        id: true, name: true, slug: true, whatsapp: true,
        address: true, hours: true, cbu: true, alias: true,
        description: true, isActive: true, businessType: true, plan: true,
      },
    });

    if (!business || !business.isActive) {
      return res.status(404).json({ message: "Negocio no disponible" });
    }

    // El mozo virtual es de Premium. El menú público ya no lo muestra en los
    // otros planes, pero la ruta es pública y cada llamada consume IA: el gate
    // real tiene que estar acá.
    if (!tieneFuncion(business.plan, "mozoVirtual")) {
      return res.status(403).json({ message: "El mozo virtual no está disponible para este negocio.", code: "PLAN_REQUIRED" });
    }

    // Traer categorías con productos activos
    const categories = await prisma.category.findMany({
      where: { businessId: business.id, isActive: true },
      orderBy: { sortOrder: "asc" },
      include: {
        sections: {
          where: { isActive: true },
          orderBy: { sortOrder: "asc" },
          include: {
            products: {
              where: { status: "ACTIVE", isAvailable: true },
              orderBy: { sortOrder: "asc" },
            },
          },
        },
        products: {
          where: { status: "ACTIVE", isAvailable: true, sectionId: null },
          orderBy: { sortOrder: "asc" },
        },
      },
    });

    const ungroupedProducts = await prisma.product.findMany({
      where: { businessId: business.id, status: "ACTIVE", isAvailable: true, categoryId: null },
      orderBy: { sortOrder: "asc" },
    });

    const systemPrompt = buildWaiterSystemPrompt(business, categories, ungroupedProducts);

    const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
    const model = genAI.getGenerativeModel({
      model: "gemini-flash-lite-latest",
      systemInstruction: systemPrompt,
    });

    const safeHistory = Array.isArray(history) ? history.slice(-20) : [];
    const contents = [
      ...safeHistory.map(m => ({
        role: m.role === "assistant" ? "model" : "user",
        parts: [{ text: m.content }],
      })),
      { role: "user", parts: [{ text: message.trim() }] },
    ];

    const result = await model.generateContent({ contents });
    return res.json({ message: result.response.text() });
  } catch (e) {
    console.error("Menu chat error:", e);
    return res.status(500).json({ message: "No pude procesar tu consulta. Intentá de nuevo." });
  }
};
