// routes/cartel.routes.js — panel admin + autogestión pública del módulo Carteles (QR + NFC)
import { Router } from "express";
import rateLimit from "express-rate-limit";
import { requireAuth } from "../middlewares/auth.middleware.js";
import { requireRole } from "../middlewares/role.middleware.js";
import { validateBody } from "../middlewares/validate.middleware.js";
import {
  cartelBatchSchema, cartelUpdateSchema,
  cartelActivarSchema, cartelAccesoSchema, cartelEditarDestinoSchema, cartelRecuperoPinSchema,
} from "../schemas/cartel.schema.js";
import {
  generarLote,
  listarLotes,
  exportarCsv,
  listarCarteles,
  buscarNegocios,
  actualizarCartel,
  eliminarCartel,
  resetearCartel,
  accionesEnLote,
  regenerarPinAdmin,
  descargarCartelSvg,
  descargarCartelQr,
  miCartel,
  estadoCartel,
  activarCartel,
  accederCartel,
  requireCartelSession,
  editarCartelPropio,
  recuperarPin,
  buscarGoogleLugar,
} from "../controllers/cartel.controller.js";

const router = Router();

// ── Panel admin (SUPERADMIN) ────────────────────────────────────────────────
// ⚠️ estáticas ANTES de :codigo (mismo criterio que product.routes.js:24)
router.post("/carteles/generar", requireAuth, requireRole("SUPERADMIN"), validateBody(cartelBatchSchema), generarLote);
router.get("/carteles/lotes", requireAuth, requireRole("SUPERADMIN"), listarLotes);
router.get("/carteles/export", requireAuth, requireRole("SUPERADMIN"), exportarCsv);
router.get("/carteles/negocios", requireAuth, requireRole("SUPERADMIN"), buscarNegocios);
router.get("/carteles", requireAuth, requireRole("SUPERADMIN"), listarCarteles);
router.post("/carteles/acciones-lote", requireAuth, requireRole("SUPERADMIN"), accionesEnLote);
router.patch("/carteles/:codigo", requireAuth, requireRole("SUPERADMIN"), validateBody(cartelUpdateSchema), actualizarCartel);
router.delete("/carteles/:codigo", requireAuth, requireRole("SUPERADMIN"), eliminarCartel);
router.post("/carteles/:codigo/resetear", requireAuth, requireRole("SUPERADMIN"), resetearCartel);
router.post("/carteles/:codigo/pin/regenerar", requireAuth, requireRole("SUPERADMIN"), regenerarPinAdmin);
router.get("/carteles/:codigo/svg", requireAuth, requireRole("SUPERADMIN"), descargarCartelSvg);
// ⚠️ SIN extension: el CDN de Hostinger intercepta toda URL que termina en
// .png, la trata como archivo estatico y responde el preflight por su cuenta
// (sin Access-Control-Allow-Headers), asi que el navegador rechazaba el
// fetch con Authorization. Con la URL sin extension el request llega a
// Express. La ruta con .png queda como alias para no romper links viejos.
router.get("/carteles/:codigo/qr", requireAuth, requireRole("SUPERADMIN"), descargarCartelQr);
router.get("/carteles/:codigo/qr.png", requireAuth, requireRole("SUPERADMIN"), descargarCartelQr);

// ── Dashboard del comercio (cualquier usuario logueado, no solo admin) ─────
router.get("/carteles/mio", requireAuth, miCartel);

// ── Autogestión pública (sin cuenta Nuvio) ─────────────────────────────────
// Con 481.890.304 códigos posibles (28^6) y unos pocos miles de carteles
// vivos, el riesgo real de estos endpoints no es el volumen sino que alguien
// intente adivinar códigos o PINes por fuerza bruta. Cada limiter está
// calibrado contra ESE riesgo puntual, no contra tráfico normal.

// /estado es el oráculo más barato de enumeración de códigos (dice "libre" o
// "inexistente" sin escribir nada) — igual de estricto que el rate limit de
// misses de /r/:codigo.
const estadoLimiter = rateLimit({
  windowMs: 60 * 1000, max: 15, standardHeaders: true, legacyHeaders: false,
  message: { message: "Demasiadas consultas. Probá de nuevo en un minuto." },
});

// Un comercio real activa 1-3 carteles. 10/hora deja margen de sobra para
// errores de tipeo sin abrir la puerta a recorrer el keyspace de a poco.
const activarLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, max: 10, standardHeaders: true, legacyHeaders: false,
  message: { message: "Demasiados intentos. Probá de nuevo en una hora." },
});

// El PIN tiene 1.000.000 de combinaciones; el lockout real está en la base
// (por código, tras 5 fallos), este límite por IP es una segunda capa contra
// alguien probando PINes contra muchos códigos distintos desde la misma IP.
const pinLimiter = rateLimit({
  windowMs: 60 * 1000, max: 20, standardHeaders: true, legacyHeaders: false,
  message: { message: "Demasiados intentos. Esperá un minuto." },
});

// El recupero manda un mail real: acotado fuerte para no usarlo como spam.
const recuperoLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, max: 5, standardHeaders: true, legacyHeaders: false,
  message: { message: "Demasiados pedidos de PIN. Probá de nuevo en una hora." },
});

// Autocompletar mientras se escribe: más permisivo, pero la Places API
// cobra por request así que tampoco puede quedar abierto del todo.
const googleBuscarLimiter = rateLimit({
  windowMs: 60 * 1000, max: 30, standardHeaders: true, legacyHeaders: false,
  message: { message: "Demasiadas búsquedas. Esperá un minuto." },
});

router.get("/carteles/:codigo/estado", estadoLimiter, estadoCartel);
router.get("/carteles/:codigo/google-buscar", googleBuscarLimiter, buscarGoogleLugar);
router.post("/carteles/:codigo/activar", activarLimiter, validateBody(cartelActivarSchema), activarCartel);
router.post("/carteles/:codigo/acceso", pinLimiter, validateBody(cartelAccesoSchema), accederCartel);
router.patch("/carteles/:codigo/destino", pinLimiter, requireCartelSession, validateBody(cartelEditarDestinoSchema), editarCartelPropio);
router.post("/carteles/:codigo/pin", recuperoLimiter, validateBody(cartelRecuperoPinSchema), recuperarPin);

export default router;
