// lib/cartelVertical.js — cartel de reseñas en formato VERTICAL (8×13, 9×14 cm),
// dibujado enteramente en SVG.
//
// Por qué no se reusa el arte apaisado: google_review.png es un bitmap
// horizontal (1506×1045) con el texto quemado adentro. Rotarlo dejaría el
// título de costado y encajarlo en una hoja parada deja media hoja en blanco.
// Un cartel vertical de verdad necesita otro diseño, y hacerlo en SVG lo deja
// vectorial: escala a cualquier medida sin perder nitidez en imprenta.
//
// Todo el layout se calcula sobre proporciones del lienzo (W, H), así el mismo
// código sirve para 8×13 y para 9×14 sin bandas blancas ni recortes.

import QRCode from "qrcode";

// Paleta oficial de Google, en el orden de las letras del logo.
const AZUL = "#4285F4";
const ROJO = "#EA4335";
const AMARILLO = "#FBBC05";
const VERDE = "#34A853";
const GRIS_TEXTO = "#5F6368";
const NEGRO = "#202124";

const LETRAS_GOOGLE = [
  { c: "G", color: AZUL },
  { c: "o", color: ROJO },
  { c: "o", color: AMARILLO },
  { c: "g", color: AZUL },
  { c: "l", color: VERDE },
  { c: "e", color: ROJO },
];

const FUENTE = "Arial, Helvetica, 'Helvetica Neue', sans-serif";

const r2 = (n) => Math.round(n * 100) / 100;

/** Escapa lo que va dentro de un nodo de texto SVG. */
function esc(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/**
 * Una estrella de 5 puntas centrada en (cx, cy).
 * Se dibuja con path en vez de usar el carácter ★: el glifo depende de la
 * fuente que tenga la imprenta y puede no existir; un path siempre se ve igual.
 */
function estrella(cx, cy, radio, color) {
  const puntos = [];
  for (let i = 0; i < 10; i++) {
    // Arranca en la punta de arriba (-90°) y alterna radio externo/interno.
    const ang = (Math.PI / 5) * i - Math.PI / 2;
    const rad = i % 2 === 0 ? radio : radio * 0.42;
    puntos.push(`${r2(cx + rad * Math.cos(ang))},${r2(cy + rad * Math.sin(ang))}`);
  }
  return `<polygon points="${puntos.join(" ")}" fill="${color}" />`;
}

/** Fila de 5 estrellas centrada horizontalmente en cx. */
function filaDeEstrellas(cx, cy, radio, color = AMARILLO) {
  const paso = radio * 2.5;
  const inicio = cx - paso * 2;
  return Array.from({ length: 5 }, (_, i) => estrella(inicio + paso * i, cy, radio, color)).join("\n  ");
}

/**
 * "Google" con cada letra en su color. Se posiciona letra por letra en vez de
 * usar <tspan> sobre un texto centrado: así el ancho no depende de cómo la
 * imprenta resuelva el kerning y el bloque queda siempre centrado.
 */
function logoGoogle(cx, y, tamano) {
  // Anchos relativos medidos sobre Arial bold: las redondas son más anchas
  // que la "l", y sin esto el conjunto se ve desbalanceado.
  const anchos = { G: 0.78, o: 0.62, g: 0.62, l: 0.24, e: 0.58 };
  const total = LETRAS_GOOGLE.reduce((acc, { c }) => acc + anchos[c] * tamano, 0);

  let x = cx - total / 2;
  const nodos = LETRAS_GOOGLE.map(({ c, color }) => {
    const ancho = anchos[c] * tamano;
    const nodo = `<text x="${r2(x + ancho / 2)}" y="${r2(y)}" text-anchor="middle" font-family="${FUENTE}" font-size="${r2(tamano)}" font-weight="bold" fill="${color}">${c}</text>`;
    x += ancho;
    return nodo;
  });
  return nodos.join("\n  ");
}

/**
 * Manchas de color en las esquinas, como el arte apaisado. Son cuartos de
 * círculo recortados contra el marco, para que el cartel se reconozca como
 * "el de Google" de lejos.
 */
function esquinas(W, H, margen, radio) {
  const r = radio;
  return `
  <g clip-path="url(#marco)">
    <path d="M ${margen} ${margen + r} A ${r} ${r} 0 0 1 ${margen + r} ${margen} L ${margen} ${margen} Z" fill="${AZUL}" />
    <path d="M ${W - margen - r} ${margen} A ${r} ${r} 0 0 1 ${W - margen} ${margen + r} L ${W - margen} ${margen} Z" fill="${AMARILLO}" />
    <path d="M ${margen} ${H - margen - r} A ${r} ${r} 0 0 0 ${margen + r} ${H - margen} L ${margen} ${H - margen} Z" fill="${ROJO}" />
    <path d="M ${W - margen - r} ${H - margen} A ${r} ${r} 0 0 0 ${W - margen} ${H - margen - r} L ${W - margen} ${H - margen} Z" fill="${VERDE}" />
  </g>`;
}

/**
 * Compone el cartel vertical completo.
 *
 * @param {string} codigo
 * @param {string} baseUrl  dominio grabado en el QR/NFC
 * @param {{ w: number, h: number }} mm  medida física de la hoja (vertical)
 */
export async function svgVerticalDeUnCartel(codigo, baseUrl, mm) {
  // Lienzo en px proporcional a la hoja: 10 px por mm deja números redondos
  // y un QR con módulos bien definidos.
  const W = mm.w * 10;
  const H = mm.h * 10;

  // Mayúsculas en todo el contenido del QR: en modo alfanumérico el símbolo
  // entra más denso, baja de versión y escanea mejor de lejos. Mismo criterio
  // que el cartel apaisado (ver cartelPrint.js).
  const url = `${baseUrl.toUpperCase().replace(/\/+$/, "")}/R/${codigo}`;
  const qrSvg = await QRCode.toString(url, { type: "svg", errorCorrectionLevel: "H", margin: 0 });

  const margen = W * 0.035;
  const radioMarco = W * 0.07;
  const radioEstrella = W * 0.04;

  // Los cuerpos de texto salen de cuánto ancho ocupa cada frase: con Arial
  // bold un carácter mide ~0.55 em, así que el cuerpo máximo para que una
  // línea entre en el ancho útil es (ancho útil) / (0.55 · nº de caracteres).
  // Sin esto, "Apoyá tu móvil o escaneá" se sale del marco en 8×13.
  const anchoUtil = W * 0.82;
  const cuerpoQueEntra = (texto, maximo) => Math.min(maximo, anchoUtil / (texto.length * 0.55));

  const tamGoogle = W * 0.19;
  const tamResenas = cuerpoQueEntra("Reseñas", W * 0.15);
  const tamOpinion = cuerpoQueEntra("Tu opinión nos importa", W * 0.058);
  const tamCodigo = W * 0.045;
  const tamInstruccion = cuerpoQueEntra("Apoyá tu móvil o escaneá", W * 0.062);

  // ── Bloque de arriba: se apila hacia abajo desde el margen ──
  let y = H * 0.058;

  const baseGoogle = y + tamGoogle * 0.75;
  y = baseGoogle + tamGoogle * 0.22;

  const baseResenas = y + tamResenas * 0.78;
  y = baseResenas + tamResenas * 0.2;

  const cyEstrellasArriba = y + H * 0.012 + radioEstrella;
  y = cyEstrellasArriba + radioEstrella;

  const baseOpinion = y + H * 0.02 + tamOpinion * 0.8;
  y = baseOpinion + tamOpinion * 0.25;

  // ── Bloque de abajo: se apila hacia arriba desde el pie ──
  const cyEstrellasAbajo = H - H * 0.055 - radioEstrella;

  const baseInstruccion = cyEstrellasAbajo - radioEstrella - H * 0.02;
  const baseCodigo = baseInstruccion - tamInstruccion * 0.8 - H * 0.025;

  // ── El QR se queda con todo el espacio libre que queda en el medio ──
  // Se calcula último, contra el hueco real, para que nunca pise ni el texto
  // de arriba ni el código de abajo por más que cambie la proporción de la hoja.
  const huecoArriba = y + H * 0.022;
  const huecoAbajo = baseCodigo - tamCodigo - H * 0.022;
  const qrSize = Math.min(W * 0.62, huecoAbajo - huecoArriba);
  const qrX = (W - qrSize) / 2;
  const qrY = huecoArriba + (huecoAbajo - huecoArriba - qrSize) / 2;

  // El QR sale con su propio viewBox: se reescribe el nodo raíz para
  // incrustarlo como <svg> anidado en la posición y el tamaño calculados.
  const qrEmbebido = qrSvg
    .replace(/^<\?xml[^>]*\?>\s*/, "")
    .replace(
      /<svg[^>]*viewBox="([^"]+)"[^>]*>/,
      (_m, viewBox) =>
        `<svg x="${r2(qrX)}" y="${r2(qrY)}" width="${r2(qrSize)}" height="${r2(qrSize)}" viewBox="${viewBox}" shape-rendering="crispEdges">`
    );

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${mm.w}mm" height="${mm.h}mm">
  <defs>
    <clipPath id="marco">
      <rect x="${r2(margen)}" y="${r2(margen)}" width="${r2(W - margen * 2)}" height="${r2(H - margen * 2)}" rx="${r2(radioMarco)}" />
    </clipPath>
  </defs>

  <rect x="0" y="0" width="${W}" height="${H}" fill="#ffffff" />
${esquinas(W, H, margen, W * 0.2)}

  <rect x="${r2(margen)}" y="${r2(margen)}" width="${r2(W - margen * 2)}" height="${r2(H - margen * 2)}" rx="${r2(radioMarco)}"
        fill="none" stroke="${AZUL}" stroke-width="${r2(W * 0.008)}" />

  ${logoGoogle(W / 2, baseGoogle, tamGoogle)}

  <text x="${W / 2}" y="${r2(baseResenas)}" text-anchor="middle" font-family="${FUENTE}" font-size="${r2(tamResenas)}" font-weight="bold" fill="${NEGRO}">Reseñas</text>

  ${filaDeEstrellas(W / 2, cyEstrellasArriba, radioEstrella)}

  <text x="${W / 2}" y="${r2(baseOpinion)}" text-anchor="middle" font-family="${FUENTE}" font-size="${r2(tamOpinion)}" font-weight="bold" fill="${NEGRO}">Tu opinión nos importa</text>

  <rect x="${r2(qrX - W * 0.022)}" y="${r2(qrY - W * 0.022)}" width="${r2(qrSize + W * 0.044)}" height="${r2(qrSize + W * 0.044)}" rx="${r2(W * 0.02)}" fill="#ffffff" />
  ${qrEmbebido}

  <text x="${W / 2}" y="${r2(baseCodigo)}" text-anchor="middle" font-family="${FUENTE}" font-size="${r2(tamCodigo)}" fill="${GRIS_TEXTO}" letter-spacing="${r2(W * 0.008)}">${esc(codigo)}</text>

  <text x="${W / 2}" y="${r2(baseInstruccion)}" text-anchor="middle" font-family="${FUENTE}" font-size="${r2(tamInstruccion)}" font-weight="bold" fill="${NEGRO}">Apoyá tu móvil o escaneá</text>

  ${filaDeEstrellas(W / 2, cyEstrellasAbajo, radioEstrella)}
</svg>`;
}
