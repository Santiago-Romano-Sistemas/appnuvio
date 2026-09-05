// lib/cartelPrint.js — composición del cartel imprimible (template + QR
// vectorial + código legible). Usado tanto por el script de CLI
// (scripts/print-carteles.js) como por el endpoint de descarga individual
// del panel admin, para no duplicar la lógica en dos lugares.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import QRCode from "qrcode";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Coordenadas del recuadro del QR de muestra en el template (px, sobre una
// imagen de 1506×1045) y dónde va el código legible. Es lo único que hay que
// retocar si se cambia de diseño — todo lo demás es genérico.
export const TEMPLATES = {
  google_review: {
    file: path.join(__dirname, "..", "..", "nuvio-frontend", "img", "google_review.png"),
    width: 1506,
    height: 1045,
    qr: { x: 820, y: 505, size: 270 },
    code: { x: 955, y: 820, size: 26, color: "#5f6368" },
  },
};

// El template no cambia entre requests: se lee y cachea una sola vez.
const templateCache = new Map();
function templateBase64(template) {
  if (!templateCache.has(template.file)) {
    templateCache.set(template.file, fs.readFileSync(template.file).toString("base64"));
  }
  return templateCache.get(template.file);
}

/**
 * Compone el SVG final de un cartel: template + QR vectorial + código legible.
 * @param {string} codigo
 * @param {string} baseUrl - dominio grabado en el QR/NFC (CARTELES_PUBLIC_BASE_URL)
 * @param {{ template?: string, qr?: {x,y,size}, codeY?: number }} [opts]
 */
export async function svgDeUnCartel(codigo, baseUrl, opts = {}) {
  const template = TEMPLATES[opts.template] || TEMPLATES.google_review;
  if (!fs.existsSync(template.file)) throw new Error(`No se encuentra el template en ${template.file}`);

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

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${template.width} ${template.height}" width="${template.width}" height="${template.height}">
  <image href="data:image/png;base64,${templateBase64(template)}" x="0" y="0" width="${template.width}" height="${template.height}" />
  <rect x="${qr.x - margen}" y="${qr.y - margen}" width="${qr.size + margen * 2}" height="${qr.size + margen + margenAbajo}" fill="#ffffff" />
  ${qrEmbebido}
  <text x="${qr.x + qr.size / 2}" y="${codeY}" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="${template.code.size}" fill="${template.code.color}" letter-spacing="2">${codigo}</text>
</svg>`;
}

/** QR suelto en PNG (≥1000px), mismo contenido que el del SVG compuesto. */
export async function qrPngDeUnCartel(codigo, baseUrl) {
  const url = `${baseUrl}/r/${codigo}`;
  return QRCode.toBuffer(url.toUpperCase(), { errorCorrectionLevel: "H", margin: 2, width: 1000 });
}
