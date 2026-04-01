// routes/upload.routes.js
import { Router } from "express";
import multer from "multer";
import path from "path";
import { requireAuth } from "../middlewares/auth.middleware.js";
import { requireActiveSubscription } from "../middlewares/subscription.middleware.js";
import { supabaseAdmin } from "../lib/supabaseAdmin.js";

const router = Router();

const BUCKET = process.env.SUPABASE_STORAGE_BUCKET || "menu-images";

// Memoria — no toca el disco, el archivo va directo a Supabase
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 6 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!file.mimetype?.startsWith("image/")) {
      return cb(new Error("Solo se permiten imágenes (image/*)."));
    }
    cb(null, true);
  },
});

// POST /api/uploads
router.post("/uploads", requireAuth, requireActiveSubscription, upload.single("file"), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({
      error: "ValidationError",
      message: 'No se recibió archivo. El campo debe llamarse "file".',
    });
  }

  try {
    const ext = path.extname(req.file.originalname || "").toLowerCase() || ".jpg";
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
