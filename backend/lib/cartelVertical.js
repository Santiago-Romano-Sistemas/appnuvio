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
 * Un cuarto de disco en una esquina, partido en dos colores por un radio.
 * Es la forma de las manchas del arte original, pero acotada a la esquina:
 * así decora sin comerse el espacio del logo ni de las estrellas.
 *
 * @param {number} cx,cy   centro (la esquina del lienzo)
 * @param {number} r       radio
 * @param {1|-1} dirX      hacia dónde abre en horizontal
 * @param {1|-1} dirY      hacia dónde abre en vertical
 * @param {string} colorA  el sector pegado al lado horizontal
 * @param {string} colorB  el sector pegado al lado vertical (null = un solo color)
 */
function cuartoDeDisco(cx, cy, r, dirX, dirY, colorA, colorB = null) {
  const px = (a) => r2(cx + dirX * r * Math.cos(a));
  const py = (a) => r2(cy + dirY * r * Math.sin(a));
  // barrido: el sentido del arco depende de hacia dónde abre el cuarto.
  const sweep = dirX * dirY > 0 ? 1 : 0;

  if (!colorB) {
    return `<path d="M ${r2(cx)} ${r2(cy)} L ${px(0)} ${py(0)} A ${r2(r)} ${r2(r)} 0 0 ${sweep} ${px(Math.PI / 2)} ${py(Math.PI / 2)} Z" fill="${colorA}" />`;
  }

  // 60° para el color principal y 30° para el secundario: la misma proporción
  // que tienen el azul y el verde en el arte apaisado.
  const corte = (Math.PI / 180) * 60;
  return `<path d="M ${r2(cx)} ${r2(cy)} L ${px(0)} ${py(0)} A ${r2(r)} ${r2(r)} 0 0 ${sweep} ${px(corte)} ${py(corte)} Z" fill="${colorA}" />
    <path d="M ${r2(cx)} ${r2(cy)} L ${px(corte)} ${py(corte)} A ${r2(r)} ${r2(r)} 0 0 ${sweep} ${px(Math.PI / 2)} ${py(Math.PI / 2)} Z" fill="${colorB}" />`;
}

/**
 * Decoración de color: cuatro manchas en las esquinas y nada más. Antes era una
 * banda de color a todo el ancho recortada por una curva, y por más que se
 * ajustara la curva el color terminaba corriendo al logo y a las estrellas.
 * Acotarla a las esquinas deja el centro entero libre para el contenido.
 */
function decoracion(W, H) {
  // r está calculado contra el ancho del logo: con 0.23W el color llega a
  // y≈0.04H a la altura del borde del logo, que arranca en 0.08H.
  const rArriba = W * 0.23;
  const rAbajo = W * 0.13;

  return `
  <g clip-path="url(#marco)">
    ${cuartoDeDisco(0, 0, rArriba, 1, 1, AZUL, VERDE)}
    ${cuartoDeDisco(W, 0, rArriba, -1, 1, AMARILLO, ROJO)}
    ${cuartoDeDisco(0, H, rAbajo, 1, -1, ROJO)}
    ${cuartoDeDisco(W, H, rAbajo, -1, -1, AZUL)}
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
  let y = H * 0.08;

  const altoLogo = altoPara("logoGoogle", W * 0.56);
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
  const ladoFila = Math.min(W * 0.43, huecoAbajo - huecoArriba - altoBloqueFila);
  // El sobrante se reparte arriba y abajo: el bloque queda ópticamente
  // centrado en su hueco en vez de dejar un vacío suelto contra el pie.
  const yFila = huecoArriba + (huecoAbajo - huecoArriba - ladoFila - altoBloqueFila) / 2;

  const cxIzq = W * 0.285;
  const cxDer = W * 0.715;
  const yLeyendas = yFila + ladoFila + H * 0.01;
  const baseCodigo = yLeyendas + altoLeyenda + H * 0.014 + tamCodigo * 0.8;

  // El ícono se acota por ANCHO, no por alto: en el arte original es más ancho
  // que alto (298×248), así que igualarlo al lado del QR lo hacía desbordar el
  // marco por la izquierda. Se limita a la mitad de columna y se centra
  // verticalmente contra el QR.
  const anchoMaxIcono = W * 0.4;
  const altoIcono = Math.min(ladoFila, anchoMaxIcono * (PIEZAS.iconoNfc.h / PIEZAS.iconoNfc.w));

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

  ${pieza("iconoNfc", cxIzq, yFila + (ladoFila - altoIcono) / 2, altoIcono)}

  <rect x="${r2(qrX - W * 0.018)}" y="${r2(yFila - W * 0.018)}" width="${r2(qrSize + W * 0.036)}" height="${r2(qrSize + W * 0.036)}" rx="${r2(W * 0.016)}" fill="#ffffff" />
  ${qrEmbebido}

  ${pieza("leyendaNfc", cxIzq, yLeyendas, altoLeyenda)}
  ${pieza("leyendaQr", cxDer, yLeyendas, altoLeyenda)}

  <text x="${cx}" y="${r2(baseCodigo)}" text-anchor="middle" font-family="${FUENTE}" font-size="${r2(tamCodigo)}" fill="${GRIS_TEXTO}" letter-spacing="${r2(W * 0.008)}">${esc(codigo)}</text>

  ${pieza("instruccion", cx, yInstruccion, altoInstruccion)}
  ${pieza("estrellasPie", cx, yEstrellasPie, altoEstrellasPie)}
</svg>`;
}
