// backend/schemas/cartel.schema.js
import { z } from "zod";
import { TIPOS_VALIDOS } from "../lib/carteles.js";

const tipoEnum = z.enum([...TIPOS_VALIDOS]);

export const cartelBatchSchema = z.object({
  cantidad: z.coerce.number().int().min(1).max(500),
  lote: z.string().trim().min(1, "El lote es obligatorio").max(80),
  tipo: tipoEnum,
});

export const cartelUpdateSchema = z.object({
  tipo: tipoEnum.optional(),
  valorRaw: z.string().trim().max(255).optional(),
  mensajeRaw: z.preprocess((v) => (v === "" ? null : v), z.string().trim().max(300).nullable().optional()),
  negocio: z.preprocess((v) => (v === "" ? null : v), z.string().trim().max(160).nullable().optional()),
  businessId: z.preprocess((v) => (v === "" || v === null ? null : v), z.coerce.number().int().positive().nullable().optional()),
  destino: z.preprocess((v) => (v === "" ? null : v), z.string().trim().url().nullable().optional()),
  activado: z.boolean().optional(),
  revisar: z.boolean().optional(),
});

// ── Autogestión (público, sin cuenta Nuvio) ────────────────────────────────

const emailField = z.string().trim().toLowerCase().email("Ese email no parece válido.").max(160);

export const cartelActivarSchema = z.object({
  valorRaw: z.string().trim().min(1, "Completá el dato de tu cartel.").max(255),
  mensajeRaw: z.preprocess((v) => (v === "" ? undefined : v), z.string().trim().max(300).optional()),
  negocio: z.string().trim().min(1, "Contanos el nombre de tu negocio.").max(160),
  email: emailField,
});

export const cartelAccesoSchema = z.object({
  pin: z.string().trim().regex(/^\d{6}$/, "El PIN tiene 6 números."),
});

export const cartelEditarDestinoSchema = z.object({
  valorRaw: z.string().trim().min(1, "Completá el dato de tu cartel.").max(255),
  mensajeRaw: z.preprocess((v) => (v === "" ? undefined : v), z.string().trim().max(300).optional()),
  negocio: z.string().trim().min(1, "Contanos el nombre de tu negocio.").max(160),
});

export const cartelRecuperoPinSchema = z.object({
  email: emailField,
});
