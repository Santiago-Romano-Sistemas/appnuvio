// lib/cartelPrint.js — composición del cartel imprimible (template + QR
// vectorial + código legible). Usado tanto por el script de CLI
// (scripts/print-carteles.js) como por el endpoint de descarga individual
// del panel admin, para no duplicar la lógica en dos lugares.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import QRCode from "qrcode";
import { svgVerticalDeUnCartel } from "./cartelVertical.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Coordenadas del recuadro del QR de muestra en el template (px, sobre una
// imagen de 1506×1045) y dónde va el código legible. Es lo único que hay que
// retocar si se cambia de diseño — todo lo demás es genérico.
export const TEMPLATES = {
  google_review: {
    // El backend se despliega solo (Dockerfile: COPY . . desde backend/), asi
    // que la copia canonica del arte vive DENTRO del backend. La ruta al
    // frontend queda como fallback para el checkout de desarrollo, donde
    // historicamente el png estaba unicamente ahi.
    files: [
      path.join(__dirname, "..", "assets", "carteles", "google_review.png"),
      path.join(__dirname, "..", "..", "nuvio-frontend", "img", "google_review.png"),
    ],
    width: 1506,
    height: 1045,
    qr: { x: 820, y: 505, size: 270 },
    code: { x: 955, y: 820, size: 26, color: "#5f6368" },
  },
};

function resolverArchivo(template) {
  const encontrado = template.files.find((f) => fs.existsSync(f));
  if (!encontrado) {
    throw new Error(`No se encuentra el arte del cartel. Buscado en: ${template.files.join(" | ")}`);
  }
  return encontrado;
}

// ── Medidas de impresión ────────────────────────────────────────────────────
// Hay dos familias de cartel, y la clave dice cuál es porque el orden de los
// lados no es decorativo: "8x13" es una hoja PARADA y "13x8" una acostada.
//
//  · vertical  → se dibuja entero en SVG (lib/cartelVertical.js). El arte
//    apaisado es un bitmap con el texto quemado adentro: rotarlo dejaría el
//    título de costado, así que un cartel parado necesita su propio diseño.
//  · apaisado  → usa el PNG de siempre. Como las hojas pedidas son un poco
//    más alargadas que el arte (1.44:1), este NO se estira ni se recorta:
//    entra completo y centrado, con margen blanco a los lados. Un QR estirado
//    escanea peor y un recorte se comería el marco azul.
export const MEDIDAS = {
  original: { label: "Tamaño original del arte", mm: null, orientacion: "apaisado" },
  "8x13": { label: "8 × 13 cm (vertical)", mm: { w: 80, h: 130 }, orientacion: "vertical" },
  "9x14": { label: "9 × 14 cm (vertical)", mm: { w: 90, h: 140 }, orientacion: "vertical" },
  "13x8": { label: "13 × 8 cm (apaisado)", mm: { w: 130, h: 80 }, orientacion: "apaisado" },
  "14x9": { label: "14 × 9 cm (apaisado)", mm: { w: 140, h: 90 }, orientacion: "apaisado" },
};

export function normalizarMedida(valor) {
  if (!valor) return "original";
  const k = String(valor).trim().toLowerCase().replace(/\s|cm/g, "").replace("×", "x");
  return MEDIDAS[k] ? k : null; // null = pidió una medida que no existe
}

// Calcula el lienzo final en px y dónde cae el arte dentro de él.
// Sin medida física, el lienzo ES el arte (comportamiento histórico).
const round = (n) => Math.round(n * 100) / 100;

function calcularLienzo(template, mm) {
  if (!mm) {
    return { w: template.width, h: template.height, dx: 0, dy: 0, mm: null };
  }
  const ratioHoja = mm.w / mm.h;
  const ratioArte = template.width / template.height;

  // Hoja más alargada que el arte → el alto es el límite, sobra ancho (y al
  // revés). Es el clásico "contain", resuelto sobre el lado que se satura.
  const [w, h] = ratioHoja > ratioArte
    ? [template.height * ratioHoja, template.height]
    : [template.width, template.width / ratioHoja];

  return { w, h, dx: (w - template.width) / 2, dy: (h - template.height) / 2, mm };
}

// El template no cambia entre requests: se lee y cachea una sola vez.
const templateCache = new Map();
function templateBase64(template) {
  const file = resolverArchivo(template);
  if (!templateCache.has(file)) {
    templateCache.set(file, fs.readFileSync(file).toString("base64"));
  }
  return templateCache.get(file);
}

/**
 * Compone el SVG final de un cartel: template + QR vectorial + código legible.
 * @param {string} codigo
 * @param {string} baseUrl - dominio grabado en el QR/NFC (CARTELES_PUBLIC_BASE_URL)
 * @param {{ template?: string, qr?: {x,y,size}, codeY?: number, medida?: string }} [opts]
 *   medida: clave de MEDIDAS ("13x8", "14x9") para que el SVG salga con el
 *   tamaño físico de impresión. Sin medida sale al tamaño del arte.
 */
export async function svgDeUnCartel(codigo, baseUrl, opts = {}) {
  const template = TEMPLATES[opts.template] || TEMPLATES.google_review;
  const claveMedida = normalizarMedida(opts.medida) || "original";
  const medida = MEDIDAS[claveMedida];

  // Las hojas paradas son otro cartel, no el mismo reencuadrado. Recompone las
  // piezas del MISMO arte (logo, ícono, textos) en vertical, así que necesita
  // el PNG: se lo pasamos ya cacheado en base64.
  if (medida.orientacion === "vertical") {
    return svgVerticalDeUnCartel(codigo, baseUrl, medida.mm, templateBase64(template));
  }

  const lienzo = calcularLienzo(template, medida.mm);

  const qr = { ...template.qr, ...(opts.qr || {}) };
  const codeY = opts.codeY ?? template.code.y;

  // Mayúsculas en TODO el contenido del QR (esquema, host y path): con URLs
  // en minúsculas el QR usa modo "byte"; en mayúsculas puede usar modo
  // "alfanumérico", que entra ~45% más denso — con ECC alto eso baja la
  // versión del símbolo, y con menos módulos escanea mejor de lejos.
  // Funciona porque esquema/host son case-insensitive por norma y Express
  // rutea sin distinguir mayúsculas por default (verificado con curl).
  const url = `${baseUrl.toUpperCase()}/R/${codigo}`;

  const qrSvg = await QRCode.toString(url, { type: "svg", errorCorrectionLevel: "H", margin: 2 });

  // El QR real puede tener otra cantidad de módulos que el placeholder del
  // template — sin un rect blanco de fondo, asoman restos del QR de muestra
  // por los bordes y el símbolo real no escanea bien. El template además
  // trae su propio texto "Escaneá el código" pegado abajo del QR de
  // muestra: el margen inferior es más grande a propósito para taparlo
  // entero (si no, queda un texto viejo compitiendo con el código nuevo).
  const margen = 10;
  const margenAbajo = 45;
  const qrEmbebido = qrSvg.replace(
    /^<svg[^>]*viewBox="([^"]+)"[^>]*>/,
    (_m, viewBox) => `<svg x="${qr.x}" y="${qr.y}" width="${qr.size}" height="${qr.size}" viewBox="${viewBox}" shape-rendering="crispEdges">`
  );

  // Con medida física el SVG lleva width/height en mm: así la imprenta (o
  // Illustrator/Canva) lo abre ya en centímetros y no hay que adivinar DPI.
  // El viewBox sigue en px, que es lo que usan todas las coordenadas de abajo.
  const dims = lienzo.mm
    ? `width="${lienzo.mm.w}mm" height="${lienzo.mm.h}mm"`
    : `width="${lienzo.w}" height="${lienzo.h}"`;

  // El arte va dentro de un <g> desplazado: si el lienzo es más grande que el
  // arte, ese corrimiento es el que lo deja centrado sobre el fondo blanco.
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${round(lienzo.w)} ${round(lienzo.h)}" ${dims}>
  <rect x="0" y="0" width="${round(lienzo.w)}" height="${round(lienzo.h)}" fill="#ffffff" />
  <g transform="translate(${round(lienzo.dx)}, ${round(lienzo.dy)})">
    <image href="data:image/png;base64,${templateBase64(template)}" x="0" y="0" width="${template.width}" height="${template.height}" />
    <rect x="${qr.x - margen}" y="${qr.y - margen}" width="${qr.size + margen * 2}" height="${qr.size + margen + margenAbajo}" fill="#ffffff" />
    ${qrEmbebido}
    <text x="${qr.x + qr.size / 2}" y="${codeY}" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="${template.code.size}" fill="${template.code.color}" letter-spacing="2">${codigo}</text>
  </g>
</svg>`;
}

/** QR suelto en PNG (≥1000px), mismo contenido que el del SVG compuesto. */
export async function qrPngDeUnCartel(codigo, baseUrl) {
  const url = `${baseUrl}/r/${codigo}`;
  return QRCode.toBuffer(url.toUpperCase(), { errorCorrectionLevel: "H", margin: 2, width: 1000 });
}
