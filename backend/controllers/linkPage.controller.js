// controllers/linkPage.controller.js
import prisma from "../prismaClient.js";
import { sendLinksWelcomeEmail } from "../services/email.service.js";

const RESERVED_SLUGS = new Set([
  "admin", "api", "app", "login", "logout", "register", "registro",
  "dashboard", "me", "settings", "links", "link", "l", "m", "menu",
  "static", "_next", "favicon.ico", "robots.txt", "sitemap.xml",
  "bienvenido", "terminos", "privacidad", "arrepentimiento",
  "forgot-password", "reset-password", "manual",
  // Módulo Carteles (QR + NFC)
  "r", "activar", "mi-cartel", "carteles",
]);

const SLUG_RE = /^[a-z0-9](?:[a-z0-9-]{1,58}[a-z0-9])?$/;

function normalizeSlug(raw) {
  return String(raw || "")
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
}

function isValidSlug(slug) {
  if (!SLUG_RE.test(slug)) return false;
  if (RESERVED_SLUGS.has(slug)) return false;
  return true;
}

const VALID_BLOCK_TYPES = new Set(["LINK", "YOUTUBE", "INSTAGRAM", "SPOTIFY"]);

// Asegura que el user es dueño de la LinkPage y la devuelve.
async function requireOwnLinkPage(userId) {
  return prisma.linkPage.findFirst({
    where: { ownerId: userId },
    orderBy: { id: "asc" },
  });
}

// GET /api/link-pages/me
export const getMyLinkPage = async (req, res) => {
  try {
    const page = await prisma.linkPage.findFirst({
      where: { ownerId: req.user.id },
      orderBy: { id: "asc" },
      include: {
        blocks: {
          orderBy: { sortOrder: "asc" },
        },
      },
    });
    if (!page) return res.json({ linkPage: null });
    return res.json({ linkPage: page });
  } catch (e) {
    console.error("getMyLinkPage error:", e);
    return res.status(500).json({ message: "Error obteniendo tu página de Links" });
  }
};

// PUT /api/link-pages/me  — upsert (crea si no existe)
export const upsertMyLinkPage = async (req, res) => {
  try {
    const { slug, title, bio, avatarUrl, theme } = req.body || {};

    if (!title || String(title).trim().length < 1) {
      return res.status(400).json({ message: "El título es obligatorio" });
    }

    const existing = await requireOwnLinkPage(req.user.id);

    // Slug: obligatorio al crear, opcional al actualizar (si viene distinto, lo cambiamos)
    let finalSlug = existing?.slug;
    if (!existing || (slug && slug !== existing.slug)) {
      const normalized = normalizeSlug(slug || title);
      if (!isValidSlug(normalized)) {
        return res.status(400).json({
          message: "Slug inválido. Usá 3-60 caracteres: letras minúsculas, números y guiones.",
        });
      }
      // Chequear disponibilidad
      const taken = await prisma.linkPage.findUnique({ where: { slug: normalized }, select: { id: true } });
      if (taken && (!existing || taken.id !== existing.id)) {
        return res.status(409).json({ message: `El slug "${normalized}" ya está en uso` });
      }
      finalSlug = normalized;
    }

    const data = {
      slug: finalSlug,
      title: String(title).trim().slice(0, 120),
      bio: bio ? String(bio).slice(0, 500) : null,
      avatarUrl: avatarUrl || null,
      theme: theme ?? null,
    };

    let page;
    let wasCreated = false;
    if (existing) {
      page = await prisma.linkPage.update({
        where: { id: existing.id },
        data,
        include: { blocks: { orderBy: { sortOrder: "asc" } } },
      });
    } else {
      page = await prisma.linkPage.create({
        data: { ...data, ownerId: req.user.id, plan: "FREE" },
        include: { blocks: { orderBy: { sortOrder: "asc" } } },
      });
      wasCreated = true;
    }

    // Welcome email solo en la primera creación — fire and forget
    if (wasCreated) {
      const user = await prisma.user.findUnique({
        where: { id: req.user.id },
        select: { email: true, name: true },
      });
      if (user?.email) {
        sendLinksWelcomeEmail({ to: user.email, name: user.name || "", linkPageSlug: page.slug })
          .catch((e) => console.error("[linkPage] welcome email fail:", e?.message || e));
      }
    }

    return res.json({ linkPage: page });
  } catch (e) {
    console.error("upsertMyLinkPage error:", e);
    return res.status(500).json({ message: "Error guardando tu página de Links" });
  }
};

// POST /api/link-pages/me/blocks
export const createBlock = async (req, res) => {
  try {
    const page = await requireOwnLinkPage(req.user.id);
    if (!page) return res.status(404).json({ message: "Creá tu página de Links primero" });

    const { type, title, url, icon, config } = req.body || {};

    const typeUp = String(type || "LINK").toUpperCase();
    if (!VALID_BLOCK_TYPES.has(typeUp)) {
      return res.status(400).json({ message: "Tipo de bloque inválido" });
    }
    if (!title || String(title).trim().length < 1) {
      return res.status(400).json({ message: "El título del bloque es obligatorio" });
    }
    if (typeUp === "LINK" && !url) {
      return res.status(400).json({ message: "Los bloques de tipo LINK necesitan URL" });
    }

    // sortOrder: al final
    const maxOrder = await prisma.linkBlock.aggregate({
      where: { linkPageId: page.id },
      _max: { sortOrder: true },
    });

    const block = await prisma.linkBlock.create({
      data: {
        linkPageId: page.id,
        type: typeUp,
        title: String(title).trim().slice(0, 200),
        url: url ? String(url).slice(0, 2000) : null,
        icon: icon ? String(icon).slice(0, 60) : null,
        config: config ?? null,
        sortOrder: (maxOrder._max.sortOrder ?? 0) + 1,
      },
    });

    return res.status(201).json({ block });
  } catch (e) {
    console.error("createBlock error:", e);
    return res.status(500).json({ message: "Error creando el bloque" });
  }
};

// PUT /api/link-pages/me/blocks/:id
export const updateBlock = async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!id || isNaN(id)) return res.status(400).json({ message: "ID inválido" });

    const page = await requireOwnLinkPage(req.user.id);
    if (!page) return res.status(404).json({ message: "Página de Links no encontrada" });

    const block = await prisma.linkBlock.findFirst({
      where: { id, linkPageId: page.id },
    });
    if (!block) return res.status(404).json({ message: "Bloque no encontrado" });

    const { type, title, url, icon, config, isActive } = req.body || {};
    const updateData = {};
    if (type !== undefined) {
      const typeUp = String(type).toUpperCase();
      if (!VALID_BLOCK_TYPES.has(typeUp)) return res.status(400).json({ message: "Tipo inválido" });
      updateData.type = typeUp;
    }
    if (title !== undefined) updateData.title = String(title).trim().slice(0, 200);
    if (url !== undefined) updateData.url = url ? String(url).slice(0, 2000) : null;
    if (icon !== undefined) updateData.icon = icon ? String(icon).slice(0, 60) : null;
    if (config !== undefined) updateData.config = config ?? null;
    if (isActive !== undefined) updateData.isActive = !!isActive;

    const updated = await prisma.linkBlock.update({
      where: { id },
      data: updateData,
    });
    return res.json({ block: updated });
  } catch (e) {
    console.error("updateBlock error:", e);
    return res.status(500).json({ message: "Error actualizando el bloque" });
  }
};

// DELETE /api/link-pages/me/blocks/:id
export const deleteBlock = async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!id || isNaN(id)) return res.status(400).json({ message: "ID inválido" });

    const page = await requireOwnLinkPage(req.user.id);
    if (!page) return res.status(404).json({ message: "Página de Links no encontrada" });

    const block = await prisma.linkBlock.findFirst({ where: { id, linkPageId: page.id } });
    if (!block) return res.status(404).json({ message: "Bloque no encontrado" });

    await prisma.linkBlock.delete({ where: { id } });
    return res.json({ ok: true });
  } catch (e) {
    console.error("deleteBlock error:", e);
    return res.status(500).json({ message: "Error eliminando el bloque" });
  }
};

// POST /api/link-pages/me/blocks/reorder  body: { ids: [3,1,2] }
export const reorderBlocks = async (req, res) => {
  try {
    const page = await requireOwnLinkPage(req.user.id);
    if (!page) return res.status(404).json({ message: "Página de Links no encontrada" });

    const { ids } = req.body || {};
    if (!Array.isArray(ids)) return res.status(400).json({ message: "ids debe ser un array" });

    // Validar que todos los ids pertenecen a esta page
    const blocks = await prisma.linkBlock.findMany({
      where: { linkPageId: page.id },
      select: { id: true },
    });
    const owned = new Set(blocks.map(b => b.id));
    for (const id of ids) {
      if (!owned.has(Number(id))) {
        return res.status(400).json({ message: "Uno o más bloques no pertenecen a tu página" });
      }
    }

    // Reordenar en una transacción
    await prisma.$transaction(
      ids.map((id, idx) =>
        prisma.linkBlock.update({
          where: { id: Number(id) },
          data: { sortOrder: idx },
        }),
      ),
    );

    return res.json({ ok: true });
  } catch (e) {
    console.error("reorderBlocks error:", e);
    return res.status(500).json({ message: "Error reordenando bloques" });
  }
};

// GET /api/link-pages/:slug  — público
export const getPublicLinkPage = async (req, res) => {
  try {
    const { slug } = req.params;
    const page = await prisma.linkPage.findUnique({
      where: { slug },
      include: {
        blocks: {
          where: { isActive: true },
          orderBy: { sortOrder: "asc" },
        },
      },
    });

    if (!page || !page.isActive) return res.status(404).json({ message: "Página no disponible" });

    // No exponemos datos sensibles (email, fiscal, MP, ownerId)
    return res.json({
      linkPage: {
        id: page.id,
        slug: page.slug,
        title: page.title,
        bio: page.bio,
        avatarUrl: page.avatarUrl,
        theme: page.theme,
        blocks: page.blocks.map(b => ({
          id: b.id,
          type: b.type,
          title: b.title,
          url: b.url,
          icon: b.icon,
          config: b.config,
          sortOrder: b.sortOrder,
        })),
      },
    });
  } catch (e) {
    console.error("getPublicLinkPage error:", e);
    return res.status(500).json({ message: "Error obteniendo página" });
  }
};

// POST /api/link-pages/:slug/view
export const trackView = async (req, res) => {
  try {
    const { slug } = req.params;
    const page = await prisma.linkPage.findUnique({ where: { slug }, select: { id: true, isActive: true } });
    if (!page || !page.isActive) return res.status(404).json({ message: "Página no disponible" });

    await prisma.linkPageView.create({
      data: {
        linkPageId: page.id,
        userAgent: (req.headers["user-agent"] || "").toString().slice(0, 500) || null,
        ipAddress: (req.ip || "").slice(0, 45) || null,
        referer: (req.headers["referer"] || req.headers["referrer"] || "").toString().slice(0, 500) || null,
      },
    });
    return res.json({ ok: true });
  } catch (e) {
    console.error("trackView error:", e);
    return res.status(200).json({ ok: false }); // no rompemos UX por analytics
  }
};

// POST /api/link-pages/:slug/click/:blockId
export const trackClick = async (req, res) => {
  try {
    const { slug } = req.params;
    const blockId = Number(req.params.blockId);
    if (!blockId || isNaN(blockId)) return res.status(400).json({ message: "blockId inválido" });

    const page = await prisma.linkPage.findUnique({ where: { slug }, select: { id: true, isActive: true } });
    if (!page || !page.isActive) return res.status(404).json({ message: "Página no disponible" });

    // Validar que el block pertenece al slug
    const block = await prisma.linkBlock.findFirst({
      where: { id: blockId, linkPageId: page.id },
      select: { id: true },
    });
    if (!block) return res.status(400).json({ message: "El bloque no pertenece a esta página" });

    await prisma.linkBlockClick.create({
      data: {
        linkPageId: page.id,
        blockId: block.id,
        userAgent: (req.headers["user-agent"] || "").toString().slice(0, 500) || null,
        ipAddress: (req.ip || "").slice(0, 45) || null,
      },
    });
    return res.json({ ok: true });
  } catch (e) {
    console.error("trackClick error:", e);
    return res.status(200).json({ ok: false });
  }
};

// GET /api/link-pages/me/analytics
export const getLinkPageAnalytics = async (req, res) => {
  try {
    const page = await requireOwnLinkPage(req.user.id);
    if (!page) return res.status(404).json({ message: "Página de Links no encontrada" });

    const daysBack = Math.min(90, Math.max(1, Number(req.query.days) || 30));
    const since = new Date(Date.now() - daysBack * 86400_000);

    const [totalViews, totalClicks, clicksByBlock, viewsByDay] = await Promise.all([
      prisma.linkPageView.count({ where: { linkPageId: page.id, viewedAt: { gte: since } } }),
      prisma.linkBlockClick.count({ where: { linkPageId: page.id, clickedAt: { gte: since } } }),
      prisma.linkBlockClick.groupBy({
        by: ["blockId"],
        where: { linkPageId: page.id, clickedAt: { gte: since }, blockId: { not: null } },
        _count: { _all: true },
      }),
      // Vistas por día — usamos raw para date_trunc
      prisma.$queryRaw`
        SELECT DATE_TRUNC('day', "viewedAt")::date AS day, COUNT(*)::int AS views
        FROM link_page_views
        WHERE "linkPageId" = ${page.id} AND "viewedAt" >= ${since}
        GROUP BY 1
        ORDER BY 1 ASC
      `,
    ]);

    const blockTitles = await prisma.linkBlock.findMany({
      where: { linkPageId: page.id },
      select: { id: true, title: true, type: true },
    });
    const titleById = new Map(blockTitles.map(b => [b.id, b]));

    return res.json({
      totalViews,
      totalClicks,
      clicksByBlock: clicksByBlock
        .map(c => ({
          blockId: c.blockId,
          title: titleById.get(c.blockId)?.title ?? "(eliminado)",
          type: titleById.get(c.blockId)?.type ?? null,
          clicks: c._count._all,
        }))
        .sort((a, b) => b.clicks - a.clicks),
      viewsByDay,
      days: daysBack,
    });
  } catch (e) {
    console.error("getLinkPageAnalytics error:", e);
    return res.status(500).json({ message: "Error obteniendo analíticas" });
  }
};
