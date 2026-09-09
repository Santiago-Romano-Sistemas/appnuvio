// lib/carteles.js — helpers puros del módulo Carteles (sin Prisma ni I/O).
import { randomInt } from "node:crypto";

// Sin vocales (AEIOU) para que un código nunca forme una palabra, y sin
// caracteres ambiguos (0/O, 1/I/L) para que se pueda dictar por teléfono.
export const ALFABETO = "BCDFGHJKMNPQRSTVWXYZ23456789"; // 20 letras + 8 dígitos
export const CODIGO_LEN = 6;
export const CODIGO_RE = /^[A-Z0-9]{6}$/;

export const PIN_LEN = 6;
export const MAX_INTENTOS_PIN = 5;
export const BLOQUEO_PIN_MS = 60 * 60 * 1000;

/** Normaliza lo que venga de la URL o de un input a la forma canónica del código. */
export function normalizarCodigo(raw) {
  return String(raw || "").trim().toUpperCase();
}

export function esCodigoValido(codigo) {
  return CODIGO_RE.test(codigo);
}

// randomInt (y no randomBytes % n) porque 256 no es múltiplo de 28: el módulo
// introduciría sesgo y haría los códigos parcialmente predecibles.
export function generarCodigo() {
  let out = "";
  for (let i = 0; i < CODIGO_LEN; i++) out += ALFABETO[randomInt(0, ALFABETO.length)];
  return out;
}

/** Genera N códigos únicos entre sí (la unicidad contra la base la resuelve el controller). */
export function generarCodigos(cantidad) {
  const set = new Set();
  // Tope de vueltas por si el alfabeto se agotara: nunca pasa con 28^6, pero
  // evita un while infinito ante un bug.
  let vueltas = 0;
  while (set.size < cantidad && vueltas < cantidad * 50) {
    set.add(generarCodigo());
    vueltas++;
  }
  return [...set];
}

export function generarPin() {
  let out = "";
  for (let i = 0; i < PIN_LEN; i++) out += String(randomInt(0, 10));
  return out;
}

// ── Constructor de destinos ───────────────────────────────────────────────────

export const TIPOS_VALIDOS = new Set(["GOOGLE", "WHATSAPP", "INSTAGRAM", "FACEBOOK", "MENU", "LINK"]);

const ok = (destino, revisar = false) => ({ ok: true, destino, revisar });
const error = (message) => ({ ok: false, message });

function esUrl(valor) {
  return /^https?:\/\//i.test(valor) || /^[a-z0-9.-]+\.[a-z]{2,}\//i.test(valor);
}

function conProtocolo(valor) {
  return /^https?:\/\//i.test(valor) ? valor : `https://${valor}`;
}

/** Compara contra el hostname real y no contra la URL entera, para que
 *  "https://facebook.com/x" y "https://m.facebook.com/x" pasen igual. */
function esDominio(url, dominios) {
  let host;
  try {
    host = new URL(conProtocolo(url)).hostname.toLowerCase();
  } catch {
    return false;
  }
  return dominios.some((d) => host === d || host.endsWith(`.${d}`));
}

/** Saca el @, el protocolo y el dominio, para quedarse solo con el usuario. */
function soloUsuario(valor, dominio) {
  return valor
    .replace(/^@/, "")
    .replace(/^https?:\/\//i, "")
    .replace(new RegExp(`^(www\\.)?${dominio}/`, "i"), "")
    .replace(/[/?#].*$/, "")
    .trim();
}

function destinoGoogle(valor) {
  if (esUrl(valor)) {
    const url = conProtocolo(valor);

    // Si ya trae el place_id adentro lo reusamos y armamos la URL canónica de reseña.
    const conPlaceId = url.match(/[?&]placeid=([A-Za-z0-9_-]+)/i);
    if (conPlaceId) return ok(`https://search.google.com/local/writereview?placeid=${conPlaceId[1]}`);

    // Cualquier otro link de Google (maps.app.goo.gl, g.page, /maps/place/…) sirve
    // para que el comercio no se trabe, pero abre la ficha en vez del formulario
    // de reseña: queda marcado para que lo afinemos desde el panel.
    if (esDominio(url, ["google.com", "google.com.ar", "goo.gl", "g.page", "maps.app.goo.gl"])) {
      return ok(url, true);
    }

    return error("Ese link no parece de Google. Pegá el link de tu negocio en Google Maps.");
  }

  if (!/^[A-Za-z0-9_-]{10,}$/.test(valor)) {
    return error("Pegá el link de tu negocio en Google Maps o tu Place ID.");
  }
  return ok(`https://search.google.com/local/writereview?placeid=${valor}`);
}

function destinoWhatsapp(valor, mensaje) {
  const tel = valor.replace(/\D/g, "");
  if (tel.length < 8 || tel.length > 15) {
    return error("Revisá el número: tiene que ir con código de país y sin el 0 ni el 15. Ej: 5491122223333");
  }
  const texto = String(mensaje || "").trim();
  return ok(`https://wa.me/${tel}${texto ? `?text=${encodeURIComponent(texto)}` : ""}`);
}

function destinoInstagram(valor) {
  const usuario = soloUsuario(valor, "instagram\\.com");
  if (!/^[A-Za-z0-9._]{1,30}$/.test(usuario)) {
    return error("Revisá tu usuario de Instagram. Ej: minegocio");
  }
  return ok(`https://instagram.com/${usuario}`);
}

function destinoFacebook(valor) {
  // Las páginas de Facebook tienen formas muy distintas (/profile.php?id=…,
  // /pages/Nombre/123…), así que si pegan un link lo respetamos tal cual.
  if (esUrl(valor)) {
    const url = conProtocolo(valor);
    if (!esDominio(url, ["facebook.com", "fb.me", "fb.com"])) {
      return error("Ese link no parece de Facebook.");
    }
    return ok(url);
  }
  const pagina = soloUsuario(valor, "facebook\\.com");
  if (!/^[A-Za-z0-9.-]{3,60}$/.test(pagina)) {
    return error("Revisá el nombre de tu página de Facebook.");
  }
  return ok(`https://facebook.com/${pagina}`);
}

function destinoLink(valor) {
  const url = conProtocolo(valor);
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") throw new Error();
    return ok(parsed.toString());
  } catch {
    return error("Revisá el link: tiene que empezar con https://");
  }
}

/**
 * Arma la URL final a la que redirige el cartel.
 * @returns {{ok: true, destino: string, revisar: boolean} | {ok: false, message: string}}
 */
export function construirDestino({ tipo, valorRaw, mensajeRaw, businessSlug, baseUrl }) {
  const valor = String(valorRaw || "").trim();

  if (!TIPOS_VALIDOS.has(tipo)) return error("Tipo de cartel inválido.");

  if (tipo === "MENU") {
    if (!businessSlug) return error("Elegí el negocio de Nuvio al que apunta el cartel.");
    if (!baseUrl) return error("Falta configurar la URL pública del menú.");
    // ?src=qr marca la entrada como "vino del cartel". El QR y el chip NFC
    // llevan la MISMA URL, asi que un escaneo y un tap son indistinguibles a
    // nivel HTTP: los dos caen en este mismo contador, que es justamente lo
    // que interesa medir (cuanta gente uso el cartel).
    return ok(`${String(baseUrl).replace(/\/+$/, "")}/m/${businessSlug}?src=qr`);
  }

  if (!valor) return error("Completá el dato de tu cartel.");

  switch (tipo) {
    case "GOOGLE": return destinoGoogle(valor);
    case "WHATSAPP": return destinoWhatsapp(valor, mensajeRaw);
    case "INSTAGRAM": return destinoInstagram(valor);
    case "FACEBOOK": return destinoFacebook(valor);
    case "LINK": return destinoLink(valor);
    default: return error("Tipo de cartel inválido.");
  }
}
