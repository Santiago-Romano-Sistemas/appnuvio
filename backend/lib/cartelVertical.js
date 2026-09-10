// lib/cartelVertical.js — cartel de reseñas en formato VERTICAL (8×13, 9×14 cm).
//
// Replica el diseño del cartel apaisado en una hoja parada. El arte original
// (google_review.png) no se puede rotar ni reencuadrar: es un bitmap con el
// texto quemado adentro. Pero tampoco hace falta redibujarlo, y NO conviene:
// el logo de Google usa una tipografía propia (Product Sans) que no está en
// ninguna imprenta, así que un "Google" escrito en Arial se nota al toque.
//
// Solución: se recortan las piezas del PNG original con <svg viewBox> y se
// vuelven a componer en vertical. El logo, el ícono NFC, los textos y las
// estrellas quedan idénticos al arte aprobado; lo único dibujado en código es
// la decoración de color (geometría simple) y el código del cartel, que es
// dinámico. El PNG se embebe UNA vez en <defs> y cada pieza lo referencia.

import QRCode from "qrcode";

const AZUL = "#4285F4";
const ROJO = "#EA4335";
const AMARILLO = "#FBBC05";
const VERDE = "#34A853";
const GRIS_TEXTO = "#5F6368";

const FUENTE = "Arial, Helvetica, 'Helvetica Neue', sans-serif";

// Recortes del arte original (1506×1045), medidos sobre el propio PNG.
// Si alguna vez se cambia el arte, esto es lo único que hay que recalibrar.
export const ARTE = { w: 1506, h: 1045 };
const PIEZAS = {
  logoGoogle: { x: 435, y: 62, w: 655, h: 172 },
  resenas: { x: 505, y: 245, w: 485, h: 112 },
  estrellas: { x: 538, y: 356, w: 384, h: 50 },
  opinion: { x: 445, y: 412, w: 615, h: 64 },
  iconoNfc: { x: 362, y: 488, w: 298, h: 248 },
  leyendaNfc: { x: 383, y: 742, w: 262, h: 52 },
  leyendaQr: { x: 826, y: 752, w: 266, h: 46 },
  instruccion: { x: 376, y: 822, w: 752, h: 76 },
  estrellasPie: { x: 506, y: 900, w: 452, h: 70 },
};

const r2 = (n) => Math.round(n * 100) / 100;
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/**
 * Coloca una pieza del arte original en el lienzo.
 *
 * El <svg> anidado recorta con su viewBox la región pedida del PNG y la escala
 * al rect destino. preserveAspectRatio la centra sin deformarla, así que basta
 * con dar el alto y un ancho holgado.
 */
function pieza(nombre, cx, y, alto) {
  const p = PIEZAS[nombre];
  const ancho = (p.w / p.h) * alto;
  return `<svg x="${r2(cx - ancho / 2)}" y="${r2(y)}" width="${r2(ancho)}" height="${r2(alto)}" viewBox="${p.x} ${p.y} ${p.w} ${p.h}"><use href="#arte" /></svg>`;
}

/** Alto que ocupa una pieza si se la escala a un ancho dado. */
function altoPara(nombre, ancho) {
  const p = PIEZAS[nombre];
  return (p.h / p.w) * ancho;
}

/**
 * Decoración de color de las esquinas, como el arte apaisado: una banda
 * superior partida en azul y amarillo, cuñas verde y roja en los laterales, y
 * un óvalo blanco enorme que las recorta y deja el arco cóncavo del centro.
 * Abajo, dos cuartos de disco chicos en las esquinas.
 */
function decoracion(W, H) {
  // Banda de color arriba (azul+verde a la izquierda, amarillo+rojo a la
  // derecha) y, encima, una curva blanca que se la come por el centro. La
  // curva es una Bézier cuadrática y no un óvalo porque hace falta control
  // fino: el blanco tiene que subir casi hasta el borde en el medio (para que
  // el logo respire) y a la vez dejar bastante color pegado a los laterales.
  //
  // La curva es CÚBICA y no cuadrática: con los dos controles adentro (en 0.3W
  // y 0.7W) el arco queda plano en el centro y cae rápido contra los bordes.
  // Una cuadrática, con un solo control, daba una carpa puntiaguda que dejaba
  // el logo pegado al color.
  // Los valores están calculados, no elegidos a ojo: con tope = -0.22H la
  // curva pasa por y≈0.07H a la altura del borde del logo, que arranca en
  // 0.10H. Subirla menos dejaba la "G" metida adentro del azul.
  const bordeIzq = H * 0.38;
  const bordeDer = H * 0.42;
  const tope = -H * 0.22;

  return `
  <g clip-path="url(#marco)">
    <rect x="0" y="0" width="${r2(W / 2)}" height="${r2(H * 0.22)}" fill="${AZUL}" />
    <rect x="${r2(W / 2)}" y="0" width="${r2(W / 2)}" height="${r2(H * 0.24)}" fill="${AMARILLO}" />
    <rect x="0" y="${r2(H * 0.22)}" width="${r2(W * 0.45)}" height="${r2(H * 0.17)}" fill="${VERDE}" />
    <rect x="${r2(W * 0.55)}" y="${r2(H * 0.24)}" width="${r2(W * 0.45)}" height="${r2(H * 0.19)}" fill="${ROJO}" />

    <path d="M 0 ${r2(H)} L 0 ${r2(bordeIzq)} C ${r2(W * 0.3)} ${r2(tope)} ${r2(W * 0.7)} ${r2(tope)} ${r2(W)} ${r2(bordeDer)} L ${r2(W)} ${r2(H)} Z" fill="#ffffff" />

    <circle cx="0" cy="${r2(H)}" r="${r2(W * 0.15)}" fill="${ROJO}" />
    <circle cx="${r2(W)}" cy="${r2(H)}" r="${r2(W * 0.15)}" fill="${AZUL}" />
  </g>`;
}

/**
 * Compone el cartel vertical completo.
 *
 * @param {string} codigo
 * @param {string} baseUrl        dominio grabado en el QR/NFC
 * @param {{ w: number, h: number }} mm  medida física de la hoja (vertical)
 * @param {string} arteBase64     el PNG del arte original, ya en base64
 */
export async function svgVerticalDeUnCartel(codigo, baseUrl, mm, arteBase64) {
  // 10 px por mm: números redondos y un QR con módulos bien definidos.
  const W = mm.w * 10;
  const H = mm.h * 10;

  // Mayúsculas en todo el contenido del QR: en modo alfanumérico el símbolo
  // entra más denso, baja de versión y escanea mejor de lejos. Mismo criterio
  // que el cartel apaisado (ver cartelPrint.js).
  const url = `${baseUrl.toUpperCase().replace(/\/+$/, "")}/R/${codigo}`;
  const qrSvg = await QRCode.toString(url, { type: "svg", errorCorrectionLevel: "H", margin: 0 });

  const margen = W * 0.03;
  const radioMarco = W * 0.06;
  const cx = W / 2;

  // ── Bloque de arriba, apilado hacia abajo ──
  let y = H * 0.1;

  const altoLogo = altoPara("logoGoogle", W * 0.58);
  y += altoLogo;
  const yLogo = y - altoLogo;

  const altoResenas = altoPara("resenas", W * 0.46);
  const yResenas = y + H * 0.008;
  y = yResenas + altoResenas;

  const altoEstrellas = altoPara("estrellas", W * 0.36);
  const yEstrellas = y + H * 0.006;
  y = yEstrellas + altoEstrellas;

  const altoOpinion = altoPara("opinion", W * 0.62);
  const yOpinion = y + H * 0.012;
  y = yOpinion + altoOpinion;

  // ── Bloque de abajo, apilado hacia arriba desde el pie ──
  const altoEstrellasPie = altoPara("estrellasPie", W * 0.42);
  const yEstrellasPie = H - H * 0.055 - altoEstrellasPie;

  const altoInstruccion = altoPara("instruccion", W * 0.76);
  const yInstruccion = yEstrellasPie - H * 0.012 - altoInstruccion;

  const tamCodigo = W * 0.042;

  // ── Fila del medio: ícono NFC a la izquierda, QR a la derecha ──
  // Es el corazón del cartel, así que se queda con todo el espacio que sobra
  // entre los dos bloques. Se calcula contra el hueco real, para que nunca
  // pise nada por más que cambie la proporción de la hoja.
  const altoLeyenda = altoPara("leyendaQr", W * 0.34);
  const huecoArriba = yOpinion + altoOpinion + H * 0.02;
  const huecoAbajo = yInstruccion - H * 0.015;

  const altoBloqueFila = altoLeyenda + H * 0.01 + tamCodigo + H * 0.014;
  const ladoFila = Math.min(W * 0.4, huecoAbajo - huecoArriba - altoBloqueFila);
  // El sobrante se reparte arriba y abajo: el bloque queda ópticamente
  // centrado en su hueco en vez de dejar un vacío suelto contra el pie.
  const yFila = huecoArriba + (huecoAbajo - huecoArriba - ladoFila - altoBloqueFila) / 2;

  const cxIzq = W * 0.275;
  const cxDer = W * 0.725;
  const yLeyendas = yFila + ladoFila + H * 0.01;
  const baseCodigo = yLeyendas + altoLeyenda + H * 0.014 + tamCodigo * 0.8;

  // El ícono lleva un poco menos de alto que el QR: en el arte original el
  // marco de escaneo es más alto que ancho y si se igualan se ve desbalanceado.
  const ladoIcono = ladoFila * 0.94;

  const qrSize = ladoFila;
  const qrX = cxDer - qrSize / 2;

  const qrEmbebido = qrSvg
    .replace(/^<\?xml[^>]*\?>\s*/, "")
    .replace(
      /<svg[^>]*viewBox="([^"]+)"[^>]*>/,
      (_m, viewBox) =>
        `<svg x="${r2(qrX)}" y="${r2(yFila)}" width="${r2(qrSize)}" height="${r2(qrSize)}" viewBox="${viewBox}" shape-rendering="crispEdges">`
    );

  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${W} ${H}" width="${mm.w}mm" height="${mm.h}mm">
  <defs>
    <image id="arte" href="data:image/png;base64,${arteBase64}" x="0" y="0" width="${ARTE.w}" height="${ARTE.h}" />
    <clipPath id="marco">
      <rect x="${r2(margen)}" y="${r2(margen)}" width="${r2(W - margen * 2)}" height="${r2(H - margen * 2)}" rx="${r2(radioMarco)}" />
    </clipPath>
  </defs>

  <rect x="0" y="0" width="${W}" height="${H}" fill="#ffffff" />
${decoracion(W, H)}

  <rect x="${r2(margen)}" y="${r2(margen)}" width="${r2(W - margen * 2)}" height="${r2(H - margen * 2)}" rx="${r2(radioMarco)}"
        fill="none" stroke="${AZUL}" stroke-width="${r2(W * 0.007)}" />

  ${pieza("logoGoogle", cx, yLogo, altoLogo)}
  ${pieza("resenas", cx, yResenas, altoResenas)}
  ${pieza("estrellas", cx, yEstrellas, altoEstrellas)}
  ${pieza("opinion", cx, yOpinion, altoOpinion)}

  ${pieza("iconoNfc", cxIzq, yFila + (ladoFila - ladoIcono) / 2, ladoIcono)}

  <rect x="${r2(qrX - W * 0.018)}" y="${r2(yFila - W * 0.018)}" width="${r2(qrSize + W * 0.036)}" height="${r2(qrSize + W * 0.036)}" rx="${r2(W * 0.016)}" fill="#ffffff" />
  ${qrEmbebido}

  ${pieza("leyendaNfc", cxIzq, yLeyendas, altoLeyenda)}
  ${pieza("leyendaQr", cxDer, yLeyendas, altoLeyenda)}

  <text x="${cx}" y="${r2(baseCodigo)}" text-anchor="middle" font-family="${FUENTE}" font-size="${r2(tamCodigo)}" fill="${GRIS_TEXTO}" letter-spacing="${r2(W * 0.008)}">${esc(codigo)}</text>

  ${pieza("instruccion", cx, yInstruccion, altoInstruccion)}
  ${pieza("estrellasPie", cx, yEstrellasPie, altoEstrellasPie)}
</svg>`;
}
