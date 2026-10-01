// lib/googlePlaces.js — acceso a Google Places API (New).
//
// Lo usan los carteles (buscar el negocio para armar el link de reseñas) y el
// menú público (mostrar el puntaje de Google del negocio). La Places API se
// cobra por request y la de detalles con rating es de las caras, así que el
// puntaje NO se consulta en cada visita al menú: se guarda en Business y se
// refresca como mucho cada RATING_TTL_MS (ver obtenerRatingCacheado).

import prisma from "../prismaClient.js";

const BASE = "https://places.googleapis.com/v1";

// El puntaje de Google se mueve lento: con refrescarlo dos veces por día alcanza
// y el costo queda acotado a ~2 requests diarias por negocio con tráfico.
export const RATING_TTL_MS = 12 * 60 * 60 * 1000;

export class PlacesNoDisponible extends Error {}

function apiKey() {
  const key = process.env.GOOGLE_PLACES_API_KEY;
  if (!key) throw new PlacesNoDisponible("Falta GOOGLE_PLACES_API_KEY");
  return key;
}

/** Link para dejar una reseña, que abre directo el formulario de Google. */
export function urlDejarResena(placeId) {
  return `https://search.google.com/local/writereview?placeid=${encodeURIComponent(placeId)}`;
}

/**
 * Link a las reseñas del lugar.
 *
 * NO se usa google.com/maps: en el celular, esa URL abre una pantalla
 * intermedia de Google empujando a instalar la app de Maps, que además sale
 * cortada y sin las reseñas a la vista. Esta, en cambio, abre directo la lista
 * de opiniones en el navegador; es la misma familia que urlDejarResena.
 */
export function urlVerResenas(placeId) {
  return `https://search.google.com/local/reviews?placeid=${encodeURIComponent(placeId)}`;
}

/**
 * Autocompletar de negocios por texto.
 * @returns {Promise<Array<{ placeId: string, nombre: string, direccion: string }>>}
 */
export async function buscarLugares(texto) {
  const r = await fetch(`${BASE}/places:searchText`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": apiKey(),
      "X-Goog-FieldMask": "places.id,places.displayName,places.formattedAddress",
    },
    body: JSON.stringify({ textQuery: texto, languageCode: "es", regionCode: "AR" }),
  });

  if (!r.ok) {
    throw new Error(`Places searchText respondió ${r.status}: ${await r.text().catch(() => "")}`);
  }

  const data = await r.json();
  return (data.places || []).slice(0, 8).map((p) => ({
    placeId: p.id,
    nombre: p.displayName?.text || "",
    direccion: p.formattedAddress || "",
  }));
}

/**
 * Puntaje actual del lugar en Google.
 * @returns {Promise<{ rating: number|null, total: number }>}
 */
export async function obtenerRating(placeId) {
  const r = await fetch(`${BASE}/places/${encodeURIComponent(placeId)}`, {
    headers: {
      "X-Goog-Api-Key": apiKey(),
      // Sólo lo que se muestra: el FieldMask define la SKU que se cobra, y pedir
      // campos de más la encarece.
      "X-Goog-FieldMask": "rating,userRatingCount",
    },
  });

  if (!r.ok) {
    throw new Error(`Places details respondió ${r.status}: ${await r.text().catch(() => "")}`);
  }

  const data = await r.json();
  return {
    // Un lugar sin reseñas no trae `rating`: es null, no cero. Mostrar "0,0"
    // haría parecer que el negocio está pésimo cuando en realidad es nuevo.
    rating: typeof data.rating === "number" ? data.rating : null,
    total: typeof data.userRatingCount === "number" ? data.userRatingCount : 0,
  };
}

/**
 * Puntaje de un negocio, cacheado en la base.
 *
 * Si el dato guardado es reciente se devuelve tal cual, sin llamar a Google.
 * Si está vencido se refresca; y si Google falla, se devuelve el último valor
 * conocido en vez de dejar el menú sin puntaje por un problema transitorio.
 */
export async function obtenerRatingCacheado(business) {
  const { id, googlePlaceId, googleRating, googleRatingCount, googleRatingAt } = business;
  if (!googlePlaceId) return null;

  const vigente = googleRatingAt && Date.now() - new Date(googleRatingAt).getTime() < RATING_TTL_MS;
  if (vigente) {
    return { rating: googleRating, total: googleRatingCount ?? 0 };
  }

  try {
    const fresco = await obtenerRating(googlePlaceId);
    await prisma.business.update({
      where: { id },
      data: { googleRating: fresco.rating, googleRatingCount: fresco.total, googleRatingAt: new Date() },
    });
    return fresco;
  } catch (e) {
    console.error(`obtenerRatingCacheado(${id}):`, e.message);
    if (googleRatingAt) return { rating: googleRating, total: googleRatingCount ?? 0 };
    throw e;
  }
}
