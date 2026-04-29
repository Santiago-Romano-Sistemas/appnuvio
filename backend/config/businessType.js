// backend/config/businessType.js
// Fuente de verdad para todo lo que cambia por rubro:
//   - Label presets (chips predefinidos en el editor de productos)
//   - Copy (menú vs catálogo, mozo virtual vs asistente)
//   - AI hint (texto inyectado al system prompt de Gemini)
//
// IMPORTANTE: si tocás este archivo, espejá los cambios en
// nuvio-frontend/lib/businessType.ts (mantener manual por ahora).

/** @typedef {"GASTRO"|"PANADERIA"|"CARNICERIA"|"VERDULERIA"|"FIAMBRERIA"|"HELADERIA"} BusinessType */

export const BUSINESS_TYPE_LABELS = {
  GASTRO:      "Bar / Restaurante / Pastelería",
  PANADERIA:   "Panadería",
  CARNICERIA:  "Carnicería",
  VERDULERIA:  "Verdulería",
  FIAMBRERIA:  "Fiambrería",
  HELADERIA:   "Heladería",
};

/**
 * Copy que cambia por rubro. Cuando sea GASTRO se mantiene el de siempre
 * (cero impacto en los clientes productivos actuales).
 */
export const COPY = {
  GASTRO:      { catalog: "menú",     catalogShort: "carta",     assistant: "mozo virtual", assistantShort: "mozo" },
  PANADERIA:   { catalog: "catálogo", catalogShort: "catálogo",  assistant: "asistente",    assistantShort: "asistente" },
  CARNICERIA:  { catalog: "catálogo", catalogShort: "catálogo",  assistant: "asistente",    assistantShort: "asistente" },
  VERDULERIA:  { catalog: "catálogo", catalogShort: "catálogo",  assistant: "asistente",    assistantShort: "asistente" },
  FIAMBRERIA:  { catalog: "catálogo", catalogShort: "catálogo",  assistant: "asistente",    assistantShort: "asistente" },
  HELADERIA:   { catalog: "catálogo", catalogShort: "carta",     assistant: "asistente",    assistantShort: "asistente" },
};

/**
 * Etiquetas predefinidas por rubro. El user siempre puede agregar custom
 * por encima. value es el identificador normalizado (snake_case, en minúsculas)
 * que va a Product.labels[]; label es el texto visible.
 */
export const LABEL_PRESETS = {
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

/**
 * Hint de contexto inyectado al system prompt de Gemini. 2-3 frases para
 * que el AI entienda el vocabulario esperado por cada rubro.
 */
export const AI_RUBRO_HINT = {
  GASTRO: `Sos asistente de un restaurante, bar o pastelería. Los clientes consultan por platos, combos, precios y dietas (vegano, sin TACC, etc.). Hablá en términos de "carta", "platos", "bebidas".`,
  PANADERIA: `Sos asistente de una panadería. Los clientes consultan por productos horneados (pan, facturas, tortas, sanguches), si algo es sin TACC, dulce o salado, del día o de receta integral. NO hablés de "platos", "carta" ni "combos de restaurante". Decí "productos" o "artículos".`,
  CARNICERIA: `Sos asistente de una carnicería. Los clientes consultan por cortes (bife, asado, matambre, vacío), si son premium o para guiso, fresco o congelado, el precio por kilo. NO hablés de "platos" ni "combos". Usá "cortes" y "productos". Si el cliente pide un corte que no está, ofrecé similares.`,
  VERDULERIA: `Sos asistente de una verdulería / frutería. Los clientes consultan por frutas y verduras, si son orgánicas, de estación, por kilo o atado, y ofertas del día. NO hablés de "platos" ni "carta". Usá "productos" o "frutas y verduras".`,
  FIAMBRERIA: `Sos asistente de una fiambrería. Los clientes consultan por fiambres, quesos, picadas, si son artesanales, importados, light. Precio por 100g es común. NO hablés de "platos" ni "combos". Usá "productos" o "fiambres".`,
  HELADERIA: `Sos asistente de una heladería. Los clientes consultan por sabores de helado, si son cremosos, frutales, al agua, sin azúcar, sin TACC o sin lactosa. También por tamaños (cuarto, medio, kilo). NO hablés de "platos" ni "combos de restaurante". Usá "sabores" y "productos".`,
};

export const ALL_BUSINESS_TYPES = Object.keys(BUSINESS_TYPE_LABELS);

export function isValidBusinessType(v) {
  return ALL_BUSINESS_TYPES.includes(v);
}

/**
 * Devuelve los valores de etiqueta (sin metadata) para un rubro.
 * Útil cuando el AI quiere saber el vocabulario esperado.
 */
export function getLabelValues(businessType) {
  const preset = LABEL_PRESETS[businessType] || LABEL_PRESETS.GASTRO;
  return preset.map(l => l.value);
}
