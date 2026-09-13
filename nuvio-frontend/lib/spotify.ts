// lib/spotify.ts — links de Spotify → URL del reproductor embebido.
//
// Lo usan los bloques de Spotify de Nuvio Links y el reproductor opcional del
// menú. Vive acá para que los dos acepten exactamente los mismos formatos.

export type SpotifyTipo = "track" | "album" | "playlist" | "episode" | "show";

export type SpotifyRef = { tipo: SpotifyTipo; id: string };

// Acepta lo que la gente realmente pega:
//  - https://open.spotify.com/track/ID?si=...
//  - https://open.spotify.com/intl-es/track/ID   ← "Copiar enlace" con Spotify
//    en español agrega el segmento de idioma; sin contemplarlo, el link que
//    copia cualquier usuario de habla hispana se rechazaba como inválido.
//  - spotify:track:ID                              ← URI de la app de escritorio
const WEB_RE = /open\.spotify\.com\/(?:intl-[a-z]{2}(?:-[a-z]{2})?\/)?(track|album|playlist|episode|show)\/([A-Za-z0-9]+)/i;
const URI_RE = /^spotify:(track|album|playlist|episode|show):([A-Za-z0-9]+)$/i;

export function parseSpotify(raw: string | null | undefined): SpotifyRef | null {
  const texto = (raw ?? "").trim();
  if (!texto) return null;
  const m = texto.match(WEB_RE) ?? texto.match(URI_RE);
  if (!m) return null;
  return { tipo: m[1].toLowerCase() as SpotifyTipo, id: m[2] };
}

/** URL del reproductor embebido, o null si el link no es de Spotify. */
export function spotifyEmbedUrl(raw: string | null | undefined, opciones: { oscuro?: boolean } = {}): string | null {
  const ref = parseSpotify(raw);
  if (!ref) return null;
  // theme=0 fuerza el reproductor oscuro; sin el parámetro, Spotify toma el
  // color de la portada, que puede chocar con un menú de fondo oscuro.
  const tema = opciones.oscuro ? "?theme=0" : "";
  return `https://open.spotify.com/embed/${ref.tipo}/${ref.id}${tema}`;
}
