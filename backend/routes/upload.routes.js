// routes/upload.routes.js
import { Router } from "express";
import multer from "multer";
import { requireAuth } from "../middlewares/auth.middleware.js";
import { requireAnyActiveSubscription } from "../middlewares/linkPageSubscription.middleware.js";
import { supabaseAdmin } from "../lib/supabaseAdmin.js";

const router = Router();

const BUCKET = process.env.SUPABASE_STORAGE_BUCKET || "menu-images";

// Whitelist de mimetypes: evitamos SVG (XSS si se sirve inline) y formatos raros.
const ALLOWED_MIME = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/avif",
]);
const MIME_TO_EXT = {
  "image/jpeg": ".jpg",
  "image/jpg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
  "image/avif": ".avif",
};

// Memoria — no toca el disco, el archivo va directo a Supabase
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 6 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIME.has(file.mimetype)) {
      return cb(new Error("Formato no permitido. Usá JPG, PNG, WEBP, GIF o AVIF."));
    }
    cb(null, true);
  },
});

// POST /api/uploads
router.post("/uploads", requireAuth, requireAnyActiveSubscription, upload.single("file"), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({
      error: "ValidationError",
      message: 'No se recibió archivo. El campo debe llamarse "file".',
    });
  }

  try {
    // Derivamos la extensión del mimetype validado, NO del originalname del cliente.
    const ext = MIME_TO_EXT[req.file.mimetype] || ".jpg";
    const filename = `${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`;

    const { error } = await supabaseAdmin.storage
      .from(BUCKET)
      .upload(filename, req.file.buffer, {
        contentType: req.file.mimetype,
        upsert: false,
      });

    if (error) {
      console.error("Supabase upload error:", error);
      // El bucket tiene su propia lista de formatos y su tope de tamaño. Si
      // rechaza el archivo, el motivo va al cliente: un "Error al subir" a secas
      // dejaba al comercio sin saber que su GIF no entraba.
      const detalle = String(error.message || "");
      if (/mime|content type/i.test(detalle)) {
        return res.status(400).json({ message: `Ese formato de imagen no está permitido (${req.file.mimetype}). Usá JPG, PNG, WEBP, GIF o AVIF.` });
      }
      if (/size|too large|exceeded/i.test(detalle)) {
        return res.status(400).json({ message: "La imagen pesa más de lo permitido. Probá con una más liviana." });
      }
      return res.status(500).json({ message: "Error al subir la imagen." });
    }

    const { data } = supabaseAdmin.storage.from(BUCKET).getPublicUrl(filename);

    return res.status(201).json({ url: data.publicUrl });
  } catch (e) {
    console.error("Upload error:", e);
    return res.status(500).json({ message: "Error interno al subir la imagen." });
  }
});

// ── Audio: música de fondo del menú ──────────────────────────────────────────
// Bucket aparte a propósito: el de imágenes está restringido en Supabase a
// jpeg/png/webp y 2 MB, así que un MP3 ahí lo rechazaría. Crearlo con
// scripts/crear-bucket-audio.js.
const AUDIO_BUCKET = process.env.SUPABASE_AUDIO_BUCKET || "menu-audio";

// 10 MB alcanzan para ~10 minutos de MP3 a 128 kbps. Más que eso es peso que
// el comensal descarga por datos móviles para escuchar de fondo.
const AUDIO_MAX_BYTES = 10 * 1024 * 1024;

const AUDIO_MIME_TO_EXT = {
  "audio/mpeg": ".mp3",
  "audio/mp3": ".mp3",
  "audio/mp4": ".m4a",
  "audio/x-m4a": ".m4a",
  "audio/aac": ".aac",
  "audio/ogg": ".ogg",
};

const uploadAudio = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: AUDIO_MAX_BYTES },
  fileFilter: (_req, file, cb) => {
    if (!AUDIO_MIME_TO_EXT[file.mimetype]) {
      return cb(new Error("Formato no permitido. Usá MP3, M4A, AAC u OGG."));
    }
    cb(null, true);
  },
});

// POST /api/uploads/audio
router.post("/uploads/audio", requireAuth, requireAnyActiveSubscription, (req, res, next) => {
  // multer tira los errores de validación como excepción: acá se traducen a
  // un 400 con mensaje claro en vez de un 500 genérico.
  uploadAudio.single("file")(req, res, (err) => {
    if (!err) return next();
    const message = err.code === "LIMIT_FILE_SIZE"
      ? "El audio pesa más de 10 MB. Probá con un MP3 más liviano."
      : err.message;
    return res.status(400).json({ error: "ValidationError", message });
  });
}, async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: "ValidationError", message: 'No se recibió archivo. El campo debe llamarse "file".' });
  }

  try {
    const ext = AUDIO_MIME_TO_EXT[req.file.mimetype];
    const filename = `${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`;

    const { error } = await supabaseAdmin.storage
      .from(AUDIO_BUCKET)
      .upload(filename, req.file.buffer, { contentType: req.file.mimetype, upsert: false });

    if (error) {
      console.error("Supabase audio upload error:", error);
      return res.status(500).json({ message: "Error al subir el audio." });
    }

    const { data } = supabaseAdmin.storage.from(AUDIO_BUCKET).getPublicUrl(filename);
    return res.status(201).json({ url: data.publicUrl });
  } catch (e) {
    console.error("Audio upload error:", e);
    return res.status(500).json({ message: "Error interno al subir el audio." });
  }
});

export default router;
