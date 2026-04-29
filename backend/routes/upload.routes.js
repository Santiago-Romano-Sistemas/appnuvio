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
      return res.status(500).json({ message: "Error al subir la imagen." });
    }

    const { data } = supabaseAdmin.storage.from(BUCKET).getPublicUrl(filename);

    return res.status(201).json({ url: data.publicUrl });
  } catch (e) {
    console.error("Upload error:", e);
    return res.status(500).json({ message: "Error interno al subir la imagen." });
  }
});

export default router;
