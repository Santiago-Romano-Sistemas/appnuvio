// lib/contraste.ts — elegir texto claro u oscuro según el color de fondo.
//
// El dueño elige los colores de su menú y pueden ser un amarillo o un lima: con
// texto blanco fijo, un botón o una cinta quedan ilegibles.

/**
 * Devuelve el color de texto legible sobre `colorHex`.
 * Usa luminancia percibida: el ojo ve el verde mucho más brillante que el azul.
 */
export function textoSobre(colorHex: string, claro = "#ffffff", oscuro = "#0b1220"): string {
  const hex = (colorHex || "").replace("#", "");
  const full = hex.length === 3 ? hex.split("").map((c) => c + c).join("") : hex;
  if (full.length !== 6 || /[^0-9a-f]/i.test(full)) return claro;
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16));
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.62 ? oscuro : claro;
}
