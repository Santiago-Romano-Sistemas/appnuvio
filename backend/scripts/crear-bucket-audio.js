// scripts/crear-bucket-audio.js — crea (una sola vez) el bucket de Supabase para
// la música de fondo del menú.
//
// Uso: node --env-file=.env scripts/crear-bucket-audio.js
//
// Es idempotente: si el bucket ya existe, sólo informa su configuración.
import { supabaseAdmin } from "../lib/supabaseAdmin.js";

const BUCKET = process.env.SUPABASE_AUDIO_BUCKET || "menu-audio";

const config = {
  // Público: el <audio> del menú lo lee sin sesión, igual que las imágenes.
  public: true,
  allowedMimeTypes: ["audio/mpeg", "audio/mp3", "audio/mp4", "audio/x-m4a", "audio/aac", "audio/ogg"],
  fileSizeLimit: 10 * 1024 * 1024, // mismo tope que valida upload.routes.js
};

const { data: existente } = await supabaseAdmin.storage.getBucket(BUCKET);
if (existente) {
  console.log(`El bucket "${BUCKET}" ya existe:`, {
    publico: existente.public,
    mimes: existente.allowed_mime_types,
    limite: existente.file_size_limit,
  });
  process.exit(0);
}

const { error } = await supabaseAdmin.storage.createBucket(BUCKET, config);
if (error) {
  console.error(`No se pudo crear "${BUCKET}":`, error.message);
  process.exit(1);
}
console.log(`Bucket "${BUCKET}" creado.`, config);
