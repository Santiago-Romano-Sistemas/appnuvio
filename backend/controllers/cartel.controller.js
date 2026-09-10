// controllers/cartel.controller.js
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import prisma from "../prismaClient.js";
import {
  normalizarCodigo, esCodigoValido, generarCodigos, generarPin, construirDestino,
  MAX_INTENTOS_PIN, BLOQUEO_PIN_MS,
} from "../lib/carteles.js";
import { sendCartelPinEmail } from "../services/email.service.js";
import { svgDeUnCartel, qrPngDeUnCartel, normalizarMedida, MEDIDAS } from "../lib/cartelPrint.js";

const FRONT = () => process.env.FRONTEND_PUBLIC_URL ?? "http://localhost:3000";

// Los previews de redes sociales y crawlers pegan a toda URL que se comparte:
// contarlos como "escaneo" le mostraría al comercio un número mentiroso.
const BOT_UA_RE = /bot|crawl|spider|preview|facebookexternalhit|whatsapp|slackbot|telegrambot|discordbot/i;

// Middleware previo al rate limiter: hace la ÚNICA consulta a la base para
// /r/:codigo y la deja en req.cartel para que la reuse tanto el limiter
// (¿existe? → nunca lo bloqueo) como el handler final (evita 2 queries).
//
// Un código que EXISTE (aunque todavía no esté activado) nunca cuenta contra
// el límite: es tráfico legítimo, alguien con el cartel físico en la mano.
// Solo los códigos malformados o inexistentes se consideran "miss".
export const cargarCartelParaRedirect = async (req, _res, next) => {
  const codigo = normalizarCodigo(req.params.codigo);
  req.codigoCartel = codigo;
  req.codigoValido = esCodigoValido(codigo);

  if (!req.codigoValido) {
    req.cartelExiste = false; // malformado: cuenta como miss, no vale la pena ni consultar
    return next();
  }

  try {
    req.cartel = await prisma.cartel.findUnique({
      where: { codigo },
      select: { destino: true, activado: true },
    });
    req.cartelExiste = !!req.cartel;
  } catch (e) {
    console.error("cargarCartelParaRedirect error:", e);
    // Fail-open: un hiccup transitorio de la base no puede convertirse en
    // motivo para arriesgar el bloqueo de un escaneo real. El handler tiene
    // su propio catch y cae a /activar de todos modos.
    req.cartelExiste = true;
    req.errorConsulta = true;
  }

  next();
};

// Los carteles que apuntan al menú de Nuvio suman al contador de entradas del
// menú, pero eso depende de que la URL final lleve ?src=qr. Los carteles
// activados ANTES de que existiera ese parámetro tienen el destino viejo
// guardado en la base, así que se lo agregamos acá al vuelo: es una
// comparación de strings, no agrega ninguna consulta al camino caliente.
//
// Vale igual para el QR y para el NFC: los dos llevan la misma URL.
function marcarOrigenCartel(destino) {
  const front = FRONT().replace(/\/+$/, "");
  if (!destino.startsWith(`${front}/m/`)) return destino; // no es un menú propio
  if (/[?&]src=/.test(destino)) return destino; // ya viene marcado
  return destino + (destino.includes("?") ? "&" : "?") + "src=qr";
}

// GET /r/:codigo — pública, sin auth, camino caliente del producto físico.
export const redirigirCartel = async (req, res) => {
  try {
    const codigo = req.codigoCartel;

    // Nunca cachear: el destino puede cambiar en cualquier momento y el cartel
    // físico no se reimprime. Un 301 (o un proxy cacheando el 302) rompería eso.
    res.setHeader("Cache-Control", "no-store, max-age=0");
    res.setHeader("CDN-Cache-Control", "no-store");

    // Código malformado: no hay nada útil que precargar en /activar.
    if (!req.codigoValido) {
      return res.redirect(302, `${FRONT()}/activar`);
    }

    const cartel = req.cartel;

    // No existe, o la consulta falló (fail-open): igual precargamos el código
    // tipeado/escaneado para que el comercio no tenga que volver a escribirlo.
    if (!cartel) {
      return res.redirect(302, `${FRONT()}/activar?c=${codigo}`);
    }

    const userAgent = req.headers["user-agent"] || "";
    if (!BOT_UA_RE.test(userAgent)) {
      // Fire-and-forget: el redirect no puede esperar al UPDATE.
      prisma.cartel
        .update({ where: { codigo }, data: { escaneos: { increment: 1 } } })
        .catch(() => {});
    }

    if (!cartel.activado || !cartel.destino) {
      return res.redirect(302, `${FRONT()}/activar?c=${codigo}`);
    }
    return res.redirect(302, marcarOrigenCartel(cartel.destino));
  } catch (e) {
    console.error("redirigirCartel error:", e);
    // Nunca un JSON de error acá: del otro lado hay un cliente esperando que
    // el cartel de mostrador funcione, no una consola de desarrollador.
    return res.redirect(302, `${FRONT()}/activar`);
  }
};

// ══════════════════════════════════════════════════════════════════════════
// Panel admin (SUPERADMIN)
// ══════════════════════════════════════════════════════════════════════════

// POST /api/carteles/generar
export const generarLote = async (req, res) => {
  try {
    const { cantidad, lote, tipo } = req.body;

    const nuevos = [];
    let faltan = cantidad;
    let vueltas = 0;

    // Nunca N queries: se generan candidatos de más, se descartan los que ya
    // existen con UNA consulta, y createMany + skipDuplicates cierra la
    // carrera contra un lote concurrente. Con 481M de códigos posibles y
    // miles de filas en la tabla, esto casi siempre resuelve en 1-2 vueltas.
    while (faltan > 0 && vueltas < 8) {
      const candidatos = generarCodigos(Math.ceil(faltan * 1.2) + 5);
      const existentes = await prisma.cartel.findMany({
        where: { codigo: { in: candidatos } },
        select: { codigo: true },
      });
      const existentesSet = new Set(existentes.map((c) => c.codigo));
      const disponibles = candidatos.filter((c) => !existentesSet.has(c)).slice(0, faltan);

      if (disponibles.length > 0) {
        await prisma.cartel.createMany({
          data: disponibles.map((codigo) => ({ codigo, tipo, lote })),
          skipDuplicates: true,
        });
        // skipDuplicates puede haber descartado alguno si otro proceso lo
        // tomó justo entre el findMany y el createMany: verificamos qué
        // quedó realmente insertado antes de darlo por hecho.
        const confirmados = await prisma.cartel.findMany({
          where: { codigo: { in: disponibles }, lote },
          select: { codigo: true },
        });
        nuevos.push(...confirmados.map((c) => c.codigo));
        faltan = cantidad - nuevos.length;
      }
      vueltas++;
    }

    return res.status(201).json({ carteles: nuevos, lote, tipo, cantidad: nuevos.length });
  } catch (e) {
    console.error("generarLote error:", e);
    return res.status(500).json({ message: "Error generando el lote de carteles." });
  }
};

// GET /api/carteles/lotes
export const listarLotes = async (_req, res) => {
  try {
    const lotes = await prisma.cartel.groupBy({
      by: ["lote"],
      where: { lote: { not: null } },
      _count: { _all: true },
      orderBy: { lote: "desc" },
    });
    return res.json({ lotes: lotes.map((l) => ({ lote: l.lote, cantidad: l._count._all })) });
  } catch (e) {
    console.error("listarLotes error:", e);
    return res.status(500).json({ message: "Error listando lotes." });
  }
};

// GET /api/carteles?lote&estado=libres|activados&tipo&q&page&limit
export const listarCarteles = async (req, res) => {
  try {
    const { lote, estado, tipo, q, revisar } = req.query;
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 50));

    const where = {};
    if (lote) where.lote = lote;
    if (tipo) where.tipo = tipo;
    if (estado === "libres") where.activado = false;
    if (estado === "activados") where.activado = true;
    if (revisar === "true") where.revisar = true;
    if (q) {
      where.OR = [
        { codigo: { contains: String(q).toUpperCase() } },
        { negocio: { contains: String(q), mode: "insensitive" } },
        { email: { contains: String(q), mode: "insensitive" } },
      ];
    }

    const [carteles, total] = await Promise.all([
      prisma.cartel.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
        // Selección explícita: pinHash nunca debe salir del backend, ni
        // siquiera hasheado — no hay ninguna razón para que el admin lo vea.
        select: {
          codigo: true, tipo: true, valorRaw: true, mensajeRaw: true, destino: true,
          negocio: true, revisar: true, businessId: true, email: true,
          activado: true, activadoAt: true, editadoAt: true,
          escaneos: true, lote: true, createdAt: true,
          business: { select: { id: true, name: true, slug: true } },
        },
      }),
      prisma.cartel.count({ where }),
    ]);

    return res.json({ carteles, total, page, limit });
  } catch (e) {
    console.error("listarCarteles error:", e);
    return res.status(500).json({ message: "Error listando carteles." });
  }
};

// GET /api/carteles/export?lote=...
export const exportarCsv = async (req, res) => {
  try {
    const { lote } = req.query;
    if (!lote) return res.status(400).json({ message: "Falta el lote a exportar." });

    const carteles = await prisma.cartel.findMany({
      where: { lote },
      orderBy: { codigo: "asc" },
      select: { codigo: true },
    });
    if (carteles.length === 0) return res.status(404).json({ message: "Ese lote no tiene carteles." });

    const base = (process.env.CARTELES_PUBLIC_BASE_URL || process.env.FRONTEND_PUBLIC_URL || "http://localhost:3000").replace(/\/+$/, "");
    const filas = carteles.map((c) => `${c.codigo},${base}/r/${c.codigo}`);
    // BOM UTF-8: sin esto, Excel en español rompe los acentos del archivo.
    const csv = "﻿" + "codigo,url\n" + filas.join("\n") + "\n";

    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="carteles-${lote}.csv"`);
    return res.send(csv);
  } catch (e) {
    console.error("exportarCsv error:", e);
    return res.status(500).json({ message: "Error exportando el CSV." });
  }
};

function requireBaseUrl(res) {
  const base = process.env.CARTELES_PUBLIC_BASE_URL;
  if (!base) {
    res.status(500).json({ message: "Falta configurar CARTELES_PUBLIC_BASE_URL en el servidor." });
    return null;
  }
  return base;
}

// GET /api/carteles/:codigo/svg — el cartel individual, listo para imprenta:
// mismo template + QR vectorial + código legible que genera el script de
// impresión por lote, pero al toque desde el panel, sin usar la terminal.
export const descargarCartelSvg = async (req, res) => {
  try {
    const codigo = normalizarCodigo(req.params.codigo);
    if (!esCodigoValido(codigo)) return res.status(400).json({ message: "Código inválido." });
    const base = requireBaseUrl(res);
    if (!base) return;

    // La medida de impresión es opcional: sin ella sale al tamaño del arte,
    // que es como venía funcionando antes de que existiera el selector.
    const medida = normalizarMedida(req.query.medida);
    if (!medida) {
      return res.status(400).json({
        message: `Medida no soportada. Opciones: ${Object.keys(MEDIDAS).join(", ")}.`,
      });
    }

    const existe = await prisma.cartel.findUnique({ where: { codigo }, select: { codigo: true } });
    if (!existe) return res.status(404).json({ message: "Cartel no encontrado." });

    const svg = await svgDeUnCartel(codigo, base, { medida });
    const sufijo = medida === "original" ? "" : `-${medida}cm`;
    res.setHeader("Content-Type", "image/svg+xml");
    res.setHeader("Content-Disposition", `attachment; filename="${codigo}${sufijo}.svg"`);
    return res.send(svg);
  } catch (e) {
    console.error("descargarCartelSvg error:", e);
    return res.status(500).json({ message: "Error generando el cartel." });
  }
};

// GET /api/carteles/:codigo/qr.png — el QR suelto, por si prefieren pegarlo
// a mano sobre su propio diseño (ej. en Canva) en vez de usar el SVG compuesto.
export const descargarCartelQr = async (req, res) => {
  try {
    const codigo = normalizarCodigo(req.params.codigo);
    if (!esCodigoValido(codigo)) return res.status(400).json({ message: "Código inválido." });
    const base = requireBaseUrl(res);
    if (!base) return;

    const existe = await prisma.cartel.findUnique({ where: { codigo }, select: { codigo: true } });
    if (!existe) return res.status(404).json({ message: "Cartel no encontrado." });

    const png = await qrPngDeUnCartel(codigo, base);
    res.setHeader("Content-Type", "image/png");
    res.setHeader("Content-Disposition", `attachment; filename="${codigo}-qr.png"`);
    return res.send(png);
  } catch (e) {
    console.error("descargarCartelQr error:", e);
    return res.status(500).json({ message: "Error generando el QR." });
  }
};

// GET /api/carteles/negocios?q=... — buscador acotado para vincular tipo MENU
export const buscarNegocios = async (req, res) => {
  try {
    const q = String(req.query.q || "").trim();
    if (q.length < 2) return res.json({ negocios: [] });

    const negocios = await prisma.business.findMany({
      where: {
        OR: [
          { name: { contains: q, mode: "insensitive" } },
          { slug: { contains: q, mode: "insensitive" } },
        ],
      },
      select: { id: true, name: true, slug: true },
      take: 20,
      orderBy: { name: "asc" },
    });
    return res.json({ negocios });
  } catch (e) {
    console.error("buscarNegocios error:", e);
    return res.status(500).json({ message: "Error buscando negocios." });
  }
};

// PATCH /api/carteles/:codigo
export const actualizarCartel = async (req, res) => {
  try {
    const codigo = normalizarCodigo(req.params.codigo);
    if (!esCodigoValido(codigo)) return res.status(400).json({ message: "Código inválido." });

    const existente = await prisma.cartel.findUnique({ where: { codigo } });
    if (!existente) return res.status(404).json({ message: "Cartel no encontrado." });

    const { tipo, valorRaw, mensajeRaw, negocio, businessId, destino, activado, revisar } = req.body;

    const data = {};
    if (negocio !== undefined) data.negocio = negocio;
    if (businessId !== undefined) data.businessId = businessId;
    if (activado !== undefined) data.activado = activado;
    if (revisar !== undefined) data.revisar = revisar;

    const tipoFinal = tipo ?? existente.tipo;
    const valorFinal = valorRaw !== undefined ? valorRaw : existente.valorRaw;
    const mensajeFinal = mensajeRaw !== undefined ? mensajeRaw : existente.mensajeRaw;
    const businessIdFinal = businessId !== undefined ? businessId : existente.businessId;

    if (tipo !== undefined) data.tipo = tipo;
    if (valorRaw !== undefined) data.valorRaw = valorRaw;
    if (mensajeRaw !== undefined) data.mensajeRaw = mensajeRaw;

    // Si mandaron un destino a mano, pisa todo (vía de escape para casos raros).
    // Si no, y hay tipo + dato, lo re-armamos con la misma lógica que /activar.
    if (destino !== undefined) {
      data.destino = destino;
    } else if (tipoFinal && (valorFinal || tipoFinal === "MENU")) {
      let businessSlug;
      if (tipoFinal === "MENU" && businessIdFinal) {
        const negocioDb = await prisma.business.findUnique({ where: { id: businessIdFinal }, select: { slug: true } });
        businessSlug = negocioDb?.slug;
      }
      const resultado = construirDestino({
        tipo: tipoFinal,
        valorRaw: valorFinal,
        mensajeRaw: mensajeFinal,
        businessSlug,
        baseUrl: FRONT(),
      });
      if (!resultado.ok) return res.status(400).json({ message: resultado.message });
      data.destino = resultado.destino;
      if (revisar === undefined) data.revisar = resultado.revisar;
    }

    const cartel = await prisma.cartel.update({
      where: { codigo },
      data,
      select: {
        codigo: true, tipo: true, valorRaw: true, mensajeRaw: true, destino: true,
        negocio: true, revisar: true, businessId: true, email: true,
        activado: true, activadoAt: true, editadoAt: true,
        escaneos: true, lote: true, createdAt: true,
      },
    });
    return res.json({ cartel });
  } catch (e) {
    console.error("actualizarCartel error:", e);
    return res.status(500).json({ message: "Error actualizando el cartel." });
  }
};

// DELETE /api/carteles/:codigo — borra el cartel de la base.
//
// El código está impreso en un acrílico y grabado en un chip NFC: si el
// cartel ya salió a la calle, borrarlo deja ese objeto físico apuntando a la
// nada (/r/:codigo cae en /activar). Por eso el endpoint devuelve el estado
// que tenía y el panel avisa antes de confirmar. Sirve sobre todo para
// limpiar los códigos de prueba.
export const eliminarCartel = async (req, res) => {
  try {
    const codigo = normalizarCodigo(req.params.codigo);
    if (!esCodigoValido(codigo)) return res.status(400).json({ message: "Código inválido." });

    const cartel = await prisma.cartel.findUnique({
      where: { codigo },
      select: { codigo: true, negocio: true, activado: true, escaneos: true, lote: true },
    });
    if (!cartel) return res.status(404).json({ message: "Cartel no encontrado." });

    await prisma.cartel.delete({ where: { codigo } });

    // Queda en el log del servidor: es una accion destructiva y sin papeles
    // no hay forma de reconstruir que codigo se dio de baja ni cuando.
    console.warn(
      `cartel eliminado: ${codigo} (lote=${cartel.lote ?? "-"}, activado=${cartel.activado}, escaneos=${cartel.escaneos}) por userId=${req.user?.id ?? "?"}`
    );

    return res.json({ ok: true, cartel });
  } catch (e) {
    console.error("eliminarCartel error:", e);
    return res.status(500).json({ message: "Error eliminando el cartel." });
  }
};

// Todo lo que carga el comercio al activar. Resetear = volver el cartel al
// estado de recién salido del lote, conservando lo único que no se puede
// cambiar porque está impreso: el código, su lote y el tipo.
const CAMPOS_RESET = {
  valorRaw: null,
  mensajeRaw: null,
  destino: null,
  negocio: null,
  businessId: null,
  revisar: false,
  email: null,
  pinHash: null,
  pinIntentos: 0,
  pinBloqueadoAt: null,
  activado: false,
  activadoAt: null,
  activadoIp: null,
  editadoAt: null,
  escaneos: 0,
};

// POST /api/carteles/:codigo/resetear — deja el cartel como si nunca se hubiera
// activado, para poder reutilizar el acrílico después de una prueba.
//
// No se borra el cartel: el código sigue impreso en el objeto físico, así que
// tiene que seguir existiendo (si no, /r/:codigo cae en "no encontrado" en vez
// de ofrecer activarlo).
export const resetearCartel = async (req, res) => {
  try {
    const codigo = normalizarCodigo(req.params.codigo);
    if (!esCodigoValido(codigo)) return res.status(400).json({ message: "Código inválido." });

    const existe = await prisma.cartel.findUnique({
      where: { codigo },
      select: { codigo: true, activado: true, escaneos: true },
    });
    if (!existe) return res.status(404).json({ message: "Cartel no encontrado." });

    const cartel = await prisma.cartel.update({
      where: { codigo },
      data: CAMPOS_RESET,
      select: {
        codigo: true, tipo: true, valorRaw: true, mensajeRaw: true, destino: true,
        negocio: true, revisar: true, businessId: true, email: true,
        activado: true, activadoAt: true, editadoAt: true,
        escaneos: true, lote: true, createdAt: true,
      },
    });

    console.warn(
      `cartel reseteado: ${codigo} (venia activado=${existe.activado}, escaneos=${existe.escaneos}) por userId=${req.user?.id ?? "?"}`
    );

    return res.json({ cartel });
  } catch (e) {
    console.error("resetearCartel error:", e);
    return res.status(500).json({ message: "Error reseteando el cartel." });
  }
};

// POST /api/carteles/acciones-lote — eliminar o resetear varios de una.
//
// Va por POST y no por DELETE porque manda una lista en el body, y los proxies
// tratan mal el body en DELETE. El tope de 200 evita que un click accidental
// se lleve puesto medio lote.
const MAX_ACCION_LOTE = 200;

export const accionesEnLote = async (req, res) => {
  try {
    const { accion, codigos } = req.body ?? {};

    if (accion !== "eliminar" && accion !== "resetear") {
      return res.status(400).json({ message: "Acción inválida. Usá 'eliminar' o 'resetear'." });
    }
    if (!Array.isArray(codigos) || codigos.length === 0) {
      return res.status(400).json({ message: "Elegí al menos un cartel." });
    }
    if (codigos.length > MAX_ACCION_LOTE) {
      return res.status(400).json({ message: `De a ${MAX_ACCION_LOTE} como máximo.` });
    }

    // Normalizamos y descartamos duplicados y basura antes de tocar la base.
    const validos = [...new Set(codigos.map(normalizarCodigo))].filter(esCodigoValido);
    if (validos.length === 0) {
      return res.status(400).json({ message: "Ninguno de los códigos es válido." });
    }

    const where = { codigo: { in: validos } };
    const { count } = accion === "eliminar"
      ? await prisma.cartel.deleteMany({ where })
      : await prisma.cartel.updateMany({ where, data: CAMPOS_RESET });

    console.warn(
      `carteles ${accion} en lote: ${count} de ${validos.length} pedidos (${validos.join(",")}) por userId=${req.user?.id ?? "?"}`
    );

    return res.json({ ok: true, accion, afectados: count, pedidos: validos.length });
  } catch (e) {
    console.error("accionesEnLote error:", e);
    return res.status(500).json({ message: "Error aplicando la acción en lote." });
  }
};

// POST /api/carteles/:codigo/pin/regenerar — soporte: reemite el PIN a mano
export const regenerarPinAdmin = async (req, res) => {
  try {
    const codigo = normalizarCodigo(req.params.codigo);
    const cartel = await prisma.cartel.findUnique({ where: { codigo } });
    if (!cartel) return res.status(404).json({ message: "Cartel no encontrado." });

    const pin = generarPin();
    const pinHash = await bcrypt.hash(pin, 10);
    await prisma.cartel.update({
      where: { codigo },
      data: { pinHash, pinIntentos: 0, pinBloqueadoAt: null },
    });

    if (cartel.email) {
      sendCartelPinEmail({ to: cartel.email, codigo, pin, negocio: cartel.negocio }).catch(() => {});
    }

    return res.json({ pin, email: cartel.email });
  } catch (e) {
    console.error("regenerarPinAdmin error:", e);
    return res.status(500).json({ message: "Error regenerando el PIN." });
  }
};

// ══════════════════════════════════════════════════════════════════════════
// Dashboard del comercio (sesión Nuvio normal, no la del PIN)
// ══════════════════════════════════════════════════════════════════════════

// GET /api/carteles/mio — para la tarjeta chica del dashboard: ¿este negocio
// ya tiene un cartel vinculado? Nunca devuelve el destino completo ni nada
// del PIN, solo lo justo para decidir qué mostrar (link a /mi-cartel o CTA
// de WhatsApp para pedir uno).
export const miCartel = async (req, res) => {
  try {
    const business = await prisma.business.findFirst({ where: { ownerId: req.user.id } });
    if (!business) return res.json({ cartel: null });

    const cartel = await prisma.cartel.findFirst({
      where: { businessId: business.id },
      select: { codigo: true, tipo: true, activado: true },
      orderBy: { createdAt: "asc" },
    });
    return res.json({ cartel: cartel ?? null });
  } catch (e) {
    console.error("miCartel error:", e);
    return res.status(500).json({ message: "Error consultando tu cartel." });
  }
};

// ══════════════════════════════════════════════════════════════════════════
// Autogestión pública (sin cuenta Nuvio)
// ══════════════════════════════════════════════════════════════════════════

// GET /api/carteles/:codigo/estado — nunca devuelve destino, email ni nada
// del PIN: solo lo mínimo para que /activar y /mi-cartel sepan qué mostrar.
export const estadoCartel = async (req, res) => {
  try {
    const codigo = normalizarCodigo(req.params.codigo);
    if (!esCodigoValido(codigo)) return res.json({ estado: "inexistente" });

    const cartel = await prisma.cartel.findUnique({
      where: { codigo },
      select: { tipo: true, activado: true, negocio: true },
    });
    if (!cartel) return res.json({ estado: "inexistente" });
    if (!cartel.activado) return res.json({ estado: "libre", tipo: cartel.tipo });
    return res.json({ estado: "activado", tipo: cartel.tipo, negocio: cartel.negocio });
  } catch (e) {
    console.error("estadoCartel error:", e);
    return res.status(500).json({ message: "Error consultando el cartel." });
  }
};

// Auth "blanda": si viene un Bearer de una sesión Nuvio válida lo decodifica
// y busca el negocio del usuario, pero JAMÁS bloquea el request si no hay
// token, es inválido, o el usuario no tiene negocio — /activar tiene que
// seguir funcionando igual para alguien sin cuenta.
async function intentarIdentificarNegocio(req) {
  try {
    const authHeader = req.headers.authorization || "";
    const [scheme, token] = authHeader.split(" ");
    if (scheme !== "Bearer" || !token) return null;
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    return await prisma.business.findFirst({ where: { ownerId: payload.id }, select: { id: true } });
  } catch {
    return null;
  }
}

// POST /api/carteles/:codigo/activar
export const activarCartel = async (req, res) => {
  try {
    const codigo = normalizarCodigo(req.params.codigo);
    if (!esCodigoValido(codigo)) return res.status(400).json({ message: "Código inválido." });

    const cartel = await prisma.cartel.findUnique({ where: { codigo } });
    if (!cartel) return res.status(404).json({ message: "Ese código no existe. Revisá que esté bien escrito." });
    if (cartel.activado) return res.status(409).json({ message: "Este cartel ya fue activado." });
    if (!cartel.tipo) return res.status(400).json({ message: "Este cartel todavía no está listo para activarse. Escribinos por soporte." });

    const { valorRaw, mensajeRaw, negocio, email } = req.body;

    const resultado = construirDestino({ tipo: cartel.tipo, valorRaw, mensajeRaw, baseUrl: FRONT() });
    if (!resultado.ok) return res.status(400).json({ message: resultado.message });

    // Si quien activa ya tiene una cuenta Nuvio logueada en el mismo
    // navegador, vinculamos el cartel a su negocio de una — así la tarjeta
    // del dashboard deja de mostrar "sin cartel" apenas termina este paso,
    // sin que tenga que pasar por el panel admin para que alguien se lo cargue.
    const negocioPropio = await intentarIdentificarNegocio(req);

    const pin = generarPin();
    const pinHash = await bcrypt.hash(pin, 10);

    // Update condicional atómico: si otra request activó el cartel entre el
    // findUnique de arriba y este update, count queda en 0 y avisamos en vez
    // de pisar la activación ajena.
    const actualizado = await prisma.cartel.updateMany({
      where: { codigo, activado: false },
      data: {
        valorRaw, mensajeRaw: mensajeRaw || null, negocio, email,
        destino: resultado.destino, revisar: resultado.revisar,
        pinHash, pinIntentos: 0, pinBloqueadoAt: null,
        activado: true, activadoAt: new Date(), activadoIp: req.ip,
        ...(negocioPropio ? { businessId: negocioPropio.id } : {}),
      },
    });
    if (actualizado.count === 0) return res.status(409).json({ message: "Este cartel ya fue activado." });

    // El mail nunca puede tumbar la activación: el PIN ya se muestra en pantalla.
    sendCartelPinEmail({ to: email, codigo, pin, negocio }).catch(() => {});

    return res.status(201).json({ pin, destino: resultado.destino });
  } catch (e) {
    console.error("activarCartel error:", e);
    return res.status(500).json({ message: "Error activando el cartel." });
  }
};

const CARTEL_SESSION_TTL = "15m";

// POST /api/carteles/:codigo/acceso — body { pin }
export const accederCartel = async (req, res) => {
  try {
    const codigo = normalizarCodigo(req.params.codigo);
    if (!esCodigoValido(codigo)) return res.status(400).json({ message: "Código inválido." });

    const cartel = await prisma.cartel.findUnique({ where: { codigo } });
    if (!cartel || !cartel.activado || !cartel.pinHash) {
      return res.status(404).json({ message: "Ese cartel no existe o todavía no fue activado." });
    }

    if (cartel.pinBloqueadoAt && cartel.pinBloqueadoAt > new Date()) {
      const minutos = Math.max(1, Math.ceil((cartel.pinBloqueadoAt.getTime() - Date.now()) / 60000));
      return res.status(429).json({ message: `Demasiados intentos. Probá de nuevo en ${minutos} minuto(s), o pedí un PIN nuevo.` });
    }

    const coincide = await bcrypt.compare(req.body.pin, cartel.pinHash);
    if (!coincide) {
      const intentos = cartel.pinIntentos + 1;
      if (intentos >= MAX_INTENTOS_PIN) {
        await prisma.cartel.update({
          where: { codigo },
          data: { pinIntentos: 0, pinBloqueadoAt: new Date(Date.now() + BLOQUEO_PIN_MS) },
        });
        return res.status(429).json({ message: "Demasiados intentos. Probá de nuevo en 1 hora, o pedí un PIN nuevo." });
      }
      await prisma.cartel.update({ where: { codigo }, data: { pinIntentos: intentos } });
      return res.status(401).json({ message: "PIN incorrecto." });
    }

    await prisma.cartel.update({ where: { codigo }, data: { pinIntentos: 0, pinBloqueadoAt: null } });

    const token = jwt.sign({ codigo, scope: "cartel-edit" }, process.env.JWT_SECRET, { expiresIn: CARTEL_SESSION_TTL });

    return res.json({
      token,
      cartel: {
        codigo: cartel.codigo, tipo: cartel.tipo, valorRaw: cartel.valorRaw, mensajeRaw: cartel.mensajeRaw,
        negocio: cartel.negocio, destino: cartel.destino, escaneos: cartel.escaneos, email: cartel.email,
      },
    });
  } catch (e) {
    console.error("accederCartel error:", e);
    return res.status(500).json({ message: "Error accediendo al cartel." });
  }
};

// Middleware: exige el token de sesión que emite accederCartel, y que sea
// justo para ESTE código — no alcanza con cualquier sesión de cualquier cartel.
export const requireCartelSession = (req, res, next) => {
  const codigo = normalizarCodigo(req.params.codigo);
  const authHeader = req.headers.authorization || "";
  const [scheme, token] = authHeader.split(" ");
  if (scheme !== "Bearer" || !token) return res.status(401).json({ message: "Sesión inválida. Volvé a ingresar tu PIN." });

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    if (payload.scope !== "cartel-edit" || payload.codigo !== codigo) {
      return res.status(401).json({ message: "Sesión inválida. Volvé a ingresar tu PIN." });
    }
    next();
  } catch {
    return res.status(401).json({ message: "Tu sesión expiró. Volvé a ingresar tu PIN." });
  }
};

// PATCH /api/carteles/:codigo/destino — requiere requireCartelSession
export const editarCartelPropio = async (req, res) => {
  try {
    const codigo = normalizarCodigo(req.params.codigo);
    const cartel = await prisma.cartel.findUnique({ where: { codigo } });
    if (!cartel || !cartel.activado) return res.status(404).json({ message: "Cartel no encontrado." });

    if (cartel.tipo === "MENU") {
      return res.status(400).json({ message: "Este cartel muestra tu menú de Nuvio. Para cambiarlo, entrá a tu cuenta." });
    }

    const { valorRaw, mensajeRaw, negocio } = req.body;
    const resultado = construirDestino({ tipo: cartel.tipo, valorRaw, mensajeRaw, baseUrl: FRONT() });
    if (!resultado.ok) return res.status(400).json({ message: resultado.message });

    const actualizado = await prisma.cartel.update({
      where: { codigo },
      data: {
        valorRaw, mensajeRaw: mensajeRaw || null, negocio,
        destino: resultado.destino, revisar: resultado.revisar,
        editadoAt: new Date(),
      },
      select: { codigo: true, tipo: true, valorRaw: true, mensajeRaw: true, negocio: true, destino: true, escaneos: true },
    });

    return res.json({ cartel: actualizado });
  } catch (e) {
    console.error("editarCartelPropio error:", e);
    return res.status(500).json({ message: "Error guardando los cambios." });
  }
};

// POST /api/carteles/:codigo/pin — body { email }. Recupero: SIEMPRE la misma
// respuesta, coincida o no el mail, para no filtrarle a un tercero cuál es
// el mail dueño de un cartel (mismo criterio que auth.forgot_sent).
export const recuperarPin = async (req, res) => {
  const RESPUESTA_GENERICA = { message: "Si el mail es el correcto, te mandamos un PIN nuevo. Revisá tu casilla." };
  try {
    const codigo = normalizarCodigo(req.params.codigo);
    if (!esCodigoValido(codigo)) return res.json(RESPUESTA_GENERICA);

    const cartel = await prisma.cartel.findUnique({
      where: { codigo },
      select: { email: true, activado: true, negocio: true },
    });

    if (cartel?.activado && cartel.email && cartel.email.toLowerCase() === req.body.email.toLowerCase()) {
      const pin = generarPin();
      const pinHash = await bcrypt.hash(pin, 10);
      await prisma.cartel.update({ where: { codigo }, data: { pinHash, pinIntentos: 0, pinBloqueadoAt: null } });
      sendCartelPinEmail({ to: cartel.email, codigo, pin, negocio: cartel.negocio }).catch(() => {});
    }

    return res.json(RESPUESTA_GENERICA);
  } catch (e) {
    console.error("recuperarPin error:", e);
    return res.json(RESPUESTA_GENERICA); // ni los errores internos deben filtrar info acá
  }
};

// GET /api/carteles/:codigo/google-buscar?q=... — autocompletar de negocios
// de Google para que el comercio no tenga que saber qué es un place_id.
// Gateado por GOOGLE_PLACES_API_KEY: si todavía no está configurada, el
// frontend cae al flujo de "pegá el link de tu Google Maps".
export const buscarGoogleLugar = async (req, res) => {
  try {
    const apiKey = process.env.GOOGLE_PLACES_API_KEY;
    if (!apiKey) return res.status(503).json({ message: "Búsqueda no disponible por ahora." });

    const q = String(req.query.q || "").trim();
    if (q.length < 2) return res.json({ resultados: [] });

    const r = await fetch("https://places.googleapis.com/v1/places:searchText", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": apiKey,
        "X-Goog-FieldMask": "places.id,places.displayName,places.formattedAddress",
      },
      body: JSON.stringify({ textQuery: q, languageCode: "es", regionCode: "AR" }),
    });

    if (!r.ok) {
      console.error("buscarGoogleLugar: Places API respondió", r.status, await r.text().catch(() => ""));
      return res.status(502).json({ message: "No pudimos buscar en Google ahora. Probá pegar el link de tu Google Maps." });
    }

    const data = await r.json();
    const resultados = (data.places || []).slice(0, 8).map((p) => ({
      placeId: p.id,
      nombre: p.displayName?.text || "",
      direccion: p.formattedAddress || "",
    }));
    return res.json({ resultados });
  } catch (e) {
    console.error("buscarGoogleLugar error:", e);
    return res.status(502).json({ message: "No pudimos buscar en Google ahora. Probá pegar el link de tu Google Maps." });
  }
};
