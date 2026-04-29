// nuvio-frontend/lib/businessType.ts
// Espejo de backend/config/businessType.js. Mantener sincronizado manualmente.

export type BusinessType =
  | "GASTRO"
  | "PANADERIA"
  | "CARNICERIA"
  | "VERDULERIA"
  | "FIAMBRERIA"
  | "HELADERIA";

export const BUSINESS_TYPE_LABELS: Record<BusinessType, string> = {
  GASTRO:      "Bar / Restaurante / Pastelería",
  PANADERIA:   "Panadería",
  CARNICERIA:  "Carnicería",
  VERDULERIA:  "Verdulería",
  FIAMBRERIA:  "Fiambrería",
  HELADERIA:   "Heladería",
};

export const BUSINESS_TYPE_EMOJI: Record<BusinessType, string> = {
  GASTRO:      "🍽️",
  PANADERIA:   "🥖",
  CARNICERIA:  "🥩",
  VERDULERIA:  "🥬",
  FIAMBRERIA:  "🧀",
  HELADERIA:   "🍦",
};

export const ALL_BUSINESS_TYPES: BusinessType[] = [
  "GASTRO", "PANADERIA", "CARNICERIA", "VERDULERIA", "FIAMBRERIA", "HELADERIA",
];

export type Copy = {
  catalog: string;        // ej. "menú" o "catálogo"
  catalogShort: string;   // ej. "carta"
  assistant: string;      // ej. "mozo virtual" o "asistente"
  assistantShort: string; // ej. "mozo" o "asistente"
};

export const COPY: Record<BusinessType, Copy> = {
  GASTRO:      { catalog: "menú",     catalogShort: "carta",    assistant: "mozo virtual", assistantShort: "mozo" },
  PANADERIA:   { catalog: "catálogo", catalogShort: "catálogo", assistant: "asistente",    assistantShort: "asistente" },
  CARNICERIA:  { catalog: "catálogo", catalogShort: "catálogo", assistant: "asistente",    assistantShort: "asistente" },
  VERDULERIA:  { catalog: "catálogo", catalogShort: "catálogo", assistant: "asistente",    assistantShort: "asistente" },
  FIAMBRERIA:  { catalog: "catálogo", catalogShort: "catálogo", assistant: "asistente",    assistantShort: "asistente" },
  HELADERIA:   { catalog: "catálogo", catalogShort: "carta",    assistant: "asistente",    assistantShort: "asistente" },
};

export type LabelPreset = { value: string; label: string; emoji: string };

export const LABEL_PRESETS: Record<BusinessType, LabelPreset[]> = {
  GASTRO: [
    { value: "vegetariano",  label: "Vegetariano",  emoji: "🥦" },
    { value: "vegano",       label: "Vegano",       emoji: "🌱" },
    { value: "sin_tacc",     label: "Sin TACC",     emoji: "🌾" },
    { value: "sin_lactosa",  label: "Sin lactosa",  emoji: "🥛" },
    { value: "picante",      label: "Picante",      emoji: "🌶️" },
    { value: "nuevo",        label: "Nuevo",        emoji: "✨" },
  ],
  PANADERIA: [
    { value: "sin_tacc",     label: "Sin TACC",     emoji: "🌾" },
    { value: "integral",     label: "Integral",     emoji: "🌰" },
    { value: "dulce",        label: "Dulce",        emoji: "🍯" },
    { value: "salado",       label: "Salado",       emoji: "🧂" },
    { value: "del_dia",      label: "Del día",      emoji: "🥖" },
    { value: "con_semillas", label: "Con semillas", emoji: "🌻" },
    { value: "artesanal",    label: "Artesanal",    emoji: "🤲" },
  ],
  CARNICERIA: [
    { value: "premium",      label: "Premium",        emoji: "👑" },
    { value: "parrilla",     label: "Para parrilla",  emoji: "🔥" },
    { value: "guiso",        label: "Para guiso",     emoji: "🍲" },
    { value: "fresco",       label: "Fresco",         emoji: "❄️" },
    { value: "congelado",    label: "Congelado",      emoji: "🧊" },
    { value: "por_kg",       label: "Por kilo",       emoji: "⚖️" },
  ],
  VERDULERIA: [
    { value: "organico",       label: "Orgánico",        emoji: "🌿" },
    { value: "de_estacion",    label: "De estación",     emoji: "🍂" },
    { value: "por_kg",         label: "Por kilo",        emoji: "⚖️" },
    { value: "por_atado",      label: "Por atado",       emoji: "🌾" },
    { value: "oferta_del_dia", label: "Oferta del día",  emoji: "🔖" },
    { value: "fresco",         label: "Fresco",          emoji: "🥬" },
  ],
  FIAMBRERIA: [
    { value: "importado",    label: "Importado",     emoji: "🌍" },
    { value: "artesanal",    label: "Artesanal",     emoji: "🤲" },
    { value: "light",        label: "Light",         emoji: "🪶" },
    { value: "sin_tacc",     label: "Sin TACC",      emoji: "🌾" },
    { value: "sin_lactosa",  label: "Sin lactosa",   emoji: "🥛" },
    { value: "por_100g",     label: "Por 100g",      emoji: "⚖️" },
  ],
  HELADERIA: [
    { value: "sin_tacc",         label: "Sin TACC",         emoji: "🌾" },
    { value: "sin_lactosa",      label: "Sin lactosa",      emoji: "🥛" },
    { value: "sin_azucar",       label: "Sin azúcar",       emoji: "🚫🍬" },
    { value: "cremoso",          label: "Cremoso",          emoji: "🍦" },
    { value: "frutal",           label: "Frutal",           emoji: "🍓" },
    { value: "al_agua",          label: "Al agua",          emoji: "💧" },
  ],
};

/** Helper UX: copy del rubro con fallback seguro a GASTRO. */
export function copyOf(type: BusinessType | null | undefined): Copy {
  if (!type || !COPY[type]) return COPY.GASTRO;
  return COPY[type];
}

export function labelsOf(type: BusinessType | null | undefined): LabelPreset[] {
  if (!type || !LABEL_PRESETS[type]) return LABEL_PRESETS.GASTRO;
  return LABEL_PRESETS[type];
}

/** Lookup label preset dado un value "vegano" → { value, label, emoji } o null.
 * Busca primero en el rubro actual, después en todos los rubros (útil para mostrar
 * labels de otros rubros si el user cambió de rubro después de crear los productos).
 */
export function findLabelPreset(value: string, type?: BusinessType | null): LabelPreset | null {
  if (type && LABEL_PRESETS[type]) {
    const hit = LABEL_PRESETS[type].find(l => l.value === value);
    if (hit) return hit;
  }
  for (const presets of Object.values(LABEL_PRESETS)) {
    const hit = presets.find(l => l.value === value);
    if (hit) return hit;
  }
  return null;
}
