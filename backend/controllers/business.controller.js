// controllers/business.controller.js - ACTUALIZADO CON MÓDULO 4
import { prisma } from "../prismaClient.js";
import { isValidBusinessType } from "../config/businessType.js";

/**
 * Crea un negocio para el usuario logueado
 * (por ahora asumimos 1 negocio por dueño)
 */
export const createBusiness = async (req, res) => {
  try {
    const userId = req.user.id;
    const { name, slug, whatsapp, address } = req.body;

    if (!name || !slug) {
      return res.status(400).json({ message: "name y slug son obligatorios" });
    }

    // slug único
    const existing = await prisma.business.findUnique({
      where: { slug },
    });
    if (existing) {
      return res
        .status(409)
        .json({ message: "Ya existe un negocio con ese slug" });
    }

    const { businessType } = req.body;
    const safeBusinessType = isValidBusinessType(businessType) ? businessType : "GASTRO";

    const business = await prisma.business.create({
      data: {
        name,
        slug,
        whatsapp,
        address,
        ownerId: userId,
        businessType: safeBusinessType,
      },
    });

    res.status(201).json(business);
  } catch (error) {
    console.error("Error creando negocio:", error);
    res.status(500).json({ message: "Error creando negocio" });
  }
};

/**
 * Devuelve el negocio del usuario logueado
 */
export const getMyBusiness = async (req, res) => {
  try {
    // ✅ superadmin no tiene negocio
    if (req.user.role === "SUPERADMIN") {
      return res
        .status(403)
        .json({ message: "SUPERADMIN no tiene negocio asociado" });
    }

    const userId = req.user.id;

    const business = await prisma.business.findFirst({
      where: { ownerId: userId },
      select: {
        id: true,
        name: true,
        slug: true,
        address: true,
        whatsapp: true,
        isActive: true,
        businessType: true,
        // ✨ Campos nuevos del Módulo 4
        description: true,
        logo: true,
        instagram: true,
        facebook: true,
        website: true,
        telegram: true,
        twitterX: true,
        contactEmail: true,
        hours: true,
        menuConfig: true,
        // Datos de transferencia bancaria
        cbu: true,
        alias: true,
        // Mapa
        mapEmbed: true,
        googlePlaceId: true,
        googlePlaceName: true,
        googleRating: true,
        googleRatingCount: true,
      },
    });

    if (!business) {
      return res
        .status(404)
        .json({ message: "Este usuario todavía no tiene negocio" });
    }

    return res.json(business);
  } catch (error) {
    console.error("Error obteniendo negocio:", error);
    return res.status(500).json({ message: "Error obteniendo negocio" });
  }
};

/**
 * Actualiza datos del negocio del usuario
 */
export const updateMyBusiness = async (req, res) => {
  try {
    if (req.user.role === "SUPERADMIN") {
      return res
        .status(403)
        .json({ message: "SUPERADMIN no tiene negocio asociado" });
    }

    const userId = req.user.id;
    const {
      name,
      whatsapp,
      address,
      slug,
      businessType,
      // ✨ Campos nuevos del Módulo 4
      description,
      logo,
      instagram,
      facebook,
      website,
      telegram,
      twitterX,
      contactEmail,
      hours,
      menuConfig,
      // Datos de transferencia bancaria
      cbu,
      alias,
      // Mapa
      mapEmbed,
      // Reseñas de Google
      googlePlaceId,
      googlePlaceName,
    } = req.body;

    const business = await prisma.business.findFirst({
      where: { ownerId: userId },
    });

    if (!business) {
      return res
        .status(404)
        .json({ message: "Este usuario no tiene negocio para actualizar" });
    }

    // ✅ si cambia slug, validamos único
    let nextSlug = business.slug;
    if (typeof slug === "string" && slug.trim() && slug.trim() !== business.slug) {
      const candidate = slug.trim();

      const existing = await prisma.business.findUnique({
        where: { slug: candidate },
      });

      if (existing && existing.id !== business.id) {
        return res.status(409).json({ message: "Ya existe un negocio con ese slug" });
      }

      nextSlug = candidate;
    }

    // ✅ Preparar datos para actualizar
    const updateData = {
      name: typeof name === "string" && name.trim() ? name.trim() : business.name,
      whatsapp: whatsapp !== undefined ? whatsapp : business.whatsapp,
      address: address !== undefined ? address : business.address,
      slug: nextSlug,
      isActive: business.isActive,
    };

    // Rubro: sólo actualizamos si llega un valor válido del enum
    if (businessType !== undefined && isValidBusinessType(businessType)) {
      updateData.businessType = businessType;
    }

    // ✨ Agregar campos nuevos si están presentes
    if (description !== undefined) {
      updateData.description = description;
    }

    if (logo !== undefined) {
      updateData.logo = logo;
    }

    if (instagram !== undefined) {
      updateData.instagram = instagram;
    }

    if (facebook !== undefined) {
      updateData.facebook = facebook;
    }

    if (website !== undefined) {
      updateData.website = website;
    }

    if (telegram !== undefined) {
      updateData.telegram = telegram;
    }

    if (twitterX !== undefined) {
      updateData.twitterX = twitterX;
    }

    if (contactEmail !== undefined) {
      updateData.contactEmail = contactEmail;
    }

    if (hours !== undefined) {
      // Validar que sea un objeto válido
      if (typeof hours === "object" && hours !== null) {
        updateData.hours = hours;
      }
    }

    if (menuConfig !== undefined) {
      // Validar que sea un objeto válido
      if (typeof menuConfig === "object" && menuConfig !== null) {
        // La URL de la música la abre el navegador de cada comensal: sólo se
        // acepta https (nada de http mixto, data: ni esquemas raros).
        if (menuConfig.music && !/^https:\/\//i.test(String(menuConfig.music.url || ""))) {
          menuConfig.music = null;
        }
        // El link de Spotify termina en un iframe del menú público: sólo se
        // guarda si es realmente de Spotify. Cualquier otra cosa se descarta
        // y el reproductor queda apagado.
        // Cinta de anuncios: se guarda texto plano, recortado y acotado. El
        // menú lo renderiza como texto (no como HTML), pero igual no conviene
        // dejar entrar cualquier cosa ni listas infinitas.
        if (menuConfig.announcements) {
          const items = Array.isArray(menuConfig.announcements.items) ? menuConfig.announcements.items : [];
          // La imagen la sube el propio panel: se acepta una URL http(s) o una
          // ruta relativa de /uploads, y nada más. Cualquier otra cosa se cae.
          const imagenValida = (u) => /^https?:\/\//i.test(u) || u.startsWith("/");
          const limpios = items
            // Formato viejo: strings sueltos.
            .map((x) => (typeof x === "string" ? { texto: x } : x))
            .filter((x) => x && typeof x === "object")
            .map((x) => {
              const texto = typeof x.texto === "string"
                ? x.texto.trim().replace(/[\r\n\t]+/g, " ").slice(0, 140)
                : "";
              const imagenRaw = typeof x.imagen === "string" ? x.imagen.trim().slice(0, 500) : "";
              return { texto, imagen: imagenValida(imagenRaw) ? imagenRaw : "" };
            })
            // Sin texto ni imagen no hay aviso.
            .filter((x) => x.texto || x.imagen)
            .slice(0, 5);
          const size = ["sm", "md", "lg"].includes(menuConfig.announcements.size) ? menuConfig.announcements.size : "md";
          // El color va a un style inline del menú: sólo hex. Vacío = hereda el
          // color principal del menú.
          const colorRaw = typeof menuConfig.announcements.color === "string" ? menuConfig.announcements.color.trim() : "";
          const color = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(colorRaw) ? colorRaw : "";
          const popup = ["entrada", "mitad", "final"].includes(menuConfig.announcements.popup)
            ? menuConfig.announcements.popup
            : "off";
          menuConfig.announcements = {
            enabled: menuConfig.announcements.enabled === true && limpios.length > 0,
            size,
            color,
            popup,
            items: limpios,
          };
        }

        if (menuConfig.spotify) {
          const url = String(menuConfig.spotify.url || "").trim();
          const esSpotify = /^(https:\/\/open\.spotify\.com\/|spotify:)/i.test(url);
          menuConfig.spotify = { enabled: menuConfig.spotify.enabled === true && esSpotify, url: esSpotify ? url.slice(0, 500) : "" };
        }
        // Formulario de datos del pedido: campos fijos (nombre, celular…) más
        // hasta 5 propios con el texto que escriba el negocio.
        if (menuConfig.checkoutForm) {
          const PRESETS = ["fullName", "phone", "province", "dni", "postalCode", "address"];
          const raw = Array.isArray(menuConfig.checkoutForm.fields) ? menuConfig.checkoutForm.fields : [];
          const seen = new Set();
          let customs = 0;
          const fields = [];
          for (const f of raw) {
            if (!f || typeof f !== "object") continue;
            const id = String(f.id ?? "").slice(0, 40);
            if (!id || seen.has(id)) continue;
            const preset = PRESETS.includes(id);
            if (!preset && !/^custom_[a-z0-9]+$/i.test(id)) continue;
            const label = String(f.label ?? "").replace(/\s+/g, " ").trim().slice(0, 60);
            if (!preset && (!label || ++customs > 5)) continue;
            seen.add(id);
            fields.push({ id, label: preset ? "" : label, enabled: f.enabled !== false, required: f.required === true });
          }
          menuConfig.checkoutForm = { enabled: menuConfig.checkoutForm.enabled === true, fields };
        }
        updateData.menuConfig = menuConfig;
      }
    }

    if (cbu !== undefined) {
      updateData.cbu = cbu;
    }

    if (alias !== undefined) {
      updateData.alias = alias;
    }

    if (mapEmbed !== undefined) {
      updateData.mapEmbed = mapEmbed;
    }

    if (googlePlaceId !== undefined) {
      const nuevo = googlePlaceId ? String(googlePlaceId).trim().slice(0, 255) : null;
      updateData.googlePlaceId = nuevo;
      updateData.googlePlaceName = nuevo && googlePlaceName ? String(googlePlaceName).trim().slice(0, 255) : null;
      // Cambió el lugar: el puntaje cacheado es de OTRO negocio. Se borra para
      // que el menú lo pida de nuevo en la próxima visita en vez de mostrar
      // durante horas el rating del lugar anterior.
      if (nuevo !== business.googlePlaceId) {
        updateData.googleRating = null;
        updateData.googleRatingCount = null;
        updateData.googleRatingAt = null;
      }
    }

    const updated = await prisma.business.update({
      where: { id: business.id },
      data: updateData,
      select: {
        id: true,
        name: true,
        slug: true,
        address: true,
        whatsapp: true,
        isActive: true,
        businessType: true,
        // ✨ Incluir campos nuevos en la respuesta
        description: true,
        logo: true,
        instagram: true,
        facebook: true,
        website: true,
        telegram: true,
        twitterX: true,
        contactEmail: true,
        hours: true,
        menuConfig: true,
        cbu: true,
        alias: true,
        mapEmbed: true,
        googlePlaceId: true,
        googlePlaceName: true,
        googleRating: true,
        googleRatingCount: true,
      },
    });

    return res.json(updated);
  } catch (error) {
    console.error("Error actualizando negocio:", error);
    return res.status(500).json({ message: "Error actualizando negocio" });
  }
};